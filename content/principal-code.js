window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };

/* Principal Engineer Playbook — code design: SOLID, GoF patterns, singletons, cloud patterns */

INFRA.lessons.push({
  id: "pr-solid",
  track: "principal",
  order: 30,
  icon: "🧱",
  level: 2,
  minutes: 16,
  title: { en: "SOLID (and Friends): Code That Survives Change", he: "SOLID (והחברים): קוד ששורד שינויים" },
  tldr: {
    en: "SOLID is five rules for keeping the cost of change low: one reason to change, extend without editing, honest substitutes, small interfaces, depend on abstractions — and the same five rules scale up to services and whole platforms.",
    he: "SOLID הם חמישה כללים שמחזיקים את מחיר השינוי נמוך: סיבה אחת לשינוי, להרחיב בלי לערוך, תחליפים ישרים, interfaces קטנים, תלות באבסטרקציות — ואותם חמישה כללים עובדים גם ברמת services ופלטפורמות שלמות."
  },
  intro: {
    en: `<p>You're asked to add a payment provider. It sounds like a day of work. You open the charging function and find a <code>switch</code> that all the providers share. You change it, and a test of another provider fails. You fix that, and the test suite asks for a real SMS account, because placing an order sends a message. By the end of the week the pull request touches everything except what you came to do.</p>
<p>The code isn't wrong, it is expensive to change. SOLID is five rules that keep that price low, and they work on classes, on services and on whole platforms. We'll go through them with before-and-after code, meet a few neighbours like DRY and YAGNI, and finish with the question that matters most in a review: when to leave the rules alone.</p>`,
    he: `<p>מבקשים ממך להוסיף ספק תשלומים. זה נשמע כמו יום עבודה. אתה פותח את פונקציית החיוב ומוצא <code>switch</code> שכל הספקים חולקים. אתה משנה אותו, וטסט של ספק אחר נכשל. אתה מתקן, ואז הטסטים מבקשים חשבון SMS אמיתי, כי הזמנה שולחת הודעה. בסוף השבוע ה-pull request נוגע בכול חוץ ממה שבאת לעשות.</p>
<p>הקוד לא שגוי, הוא יקר לשינוי. SOLID הם חמישה כללים ששומרים על המחיר הזה נמוך, והם עובדים על classes, על services ועל פלטפורמות שלמות. נעבור עליהם עם קוד של לפני ואחרי, נכיר כמה שכנים כמו DRY ו-YAGNI, ונסיים בשאלה הכי חשובה ב-review: מתי לעזוב את הכללים בשקט.</p>`
  },
  analogy: {
    en: "Think of a well-run restaurant kitchen. Each cook owns one station (S). You add a new dish by adding a recipe card, not by rebuilding the stove (O). Any certified sous-chef can cover a shift without the head chef noticing (L). The dishwasher gets a dishwasher's checklist, not the 40-page kitchen manual (I). And the head chef orders 'a fridge that keeps 4°C', not 'the Samsung RT38 in aisle 3' — so the fridge can be swapped (D).",
    he: "תחשוב על מטבח מסעדה שמתנהל טוב. כל טבח אחראי על עמדה אחת (S). מוסיפים מנה חדשה ע\"י כרטיס מתכון חדש, לא בונים מחדש את הכיריים (O). כל סו-שף מוסמך יכול להחליף משמרת בלי שהשף הראשי ירגיש (L). שוטף הכלים מקבל צ'קליסט של שוטף כלים, לא את המדריך של 40 עמודים (I). והשף הראשי מזמין 'מקרר ששומר על 4°C', לא 'ה-Samsung RT38 במעבר 3' — כך שאפשר להחליף מקרר (D)."
  },
  sections: [
    {
      h: { en: "S, Single Responsibility: who asks for the change?", he: "S, Single Responsibility: מי מבקש את השינוי?" },
      body: {
        en: `<p>The rule says that a module should have one, and only one, <em>reason to change</em>. People often hear "do one thing", but the point is who asks. A module should answer to one actor: finance, ops or the UI team. When two of them share a file, their changes collide in it.</p>
<p>Look at the comments in the first class. How many departments can break it?</p>
<pre>// ❌ Before: 3 reasons to change in one class (pricing rules, persistence, email copy)
class InvoiceService {
  calculateTotal(inv: Invoice): number { /* tax rules - finance */ }
  saveToPostgres(inv: Invoice): void   { /* SQL - DBA / infra */ }
  emailCustomer(inv: Invoice): void    { /* HTML template - marketing */ }
}

// ✅ After: each class answers to one actor
class InvoiceCalculator { total(inv: Invoice): Money { /* ... */ } }
class InvoiceRepository { save(inv: Invoice): Promise&lt;void&gt; { /* ... */ } }
class InvoiceMailer     { send(inv: Invoice): Promise&lt;void&gt; { /* ... */ } }</pre>
<p>Three. A new tax rule, a new column and a new email design all meet in <code>InvoiceService</code>. After the split, each class has one owner, and a change to the email can't break the tax calculation.</p>
<p><strong>At service scale</strong> it reads the same: a microservice owns one business capability and belongs to one team. A "users and billing and notifications" service means three teams that fight over merges and deploy together. That is Conway's law at work, so draw the boundaries along ownership.</p>
<blockquote>💡 Real world: describe the class or service in one sentence without the word "and". And look at the git log: if unrelated teams touch the same file every week, SRP is broken.</blockquote>
<p>That separates the owners. Our payment <code>switch</code> has only one owner, though, and it still hurts.</p>`,
        he: `<p>הכלל אומר שלמודול צריכה להיות סיבה אחת, ורק אחת, <em>להשתנות</em>. הרבה אנשים שומעים "תעשה דבר אחד", אבל העניין הוא מי מבקש. מודול צריך לענות לגורם אחד: כספים, ops או צוות ה-UI. כששניים מהם חולקים קובץ, השינויים שלהם מתנגשים בו.</p>
<p>הסתכל על ההערות ב-class הראשון. כמה מחלקות בחברה יכולות לשבור אותו?</p>
<pre>// ❌ Before: 3 reasons to change in one class (pricing rules, persistence, email copy)
class InvoiceService {
  calculateTotal(inv: Invoice): number { /* tax rules - finance */ }
  saveToPostgres(inv: Invoice): void   { /* SQL - DBA / infra */ }
  emailCustomer(inv: Invoice): void    { /* HTML template - marketing */ }
}

// ✅ After: each class answers to one actor
class InvoiceCalculator { total(inv: Invoice): Money { /* ... */ } }
class InvoiceRepository { save(inv: Invoice): Promise&lt;void&gt; { /* ... */ } }
class InvoiceMailer     { send(inv: Invoice): Promise&lt;void&gt; { /* ... */ } }</pre>
<p>שלוש. כלל מס חדש, עמודה חדשה ועיצוב חדש למייל נפגשים כולם ב-<code>InvoiceService</code>. אחרי הפיצול יש לכל class בעלים אחד, ושינוי במייל לא יכול לשבור את חישוב המס.</p>
<p><strong>ברמת ה-service</strong> זה אותו דבר: microservice מחזיק יכולת עסקית אחת ושייך לצוות אחד. service של "משתמשים וגם billing וגם notifications" אומר שלושה צוותים שרבים על merges ועושים deploy ביחד. זה חוק Conway בפעולה, אז שרטט את הגבולות לפי הבעלות.</p>
<blockquote>💡 מהשטח: תאר את ה-class או את ה-service במשפט אחד בלי המילה "וגם". והסתכל ב-git log: אם צוותים לא קשורים נוגעים באותו קובץ כל שבוע, SRP שבור.</blockquote>
<p>זה מפריד בין הבעלים. אבל ל-<code>switch</code> של התשלומים שלנו יש בעלים אחד בלבד, והוא עדיין כואב.</p>`
      }
    },
    {
      h: { en: "O and L: add without editing, replace without surprises", he: "O ו-L: להוסיף בלי לערוך, להחליף בלי הפתעות" },
      body: {
        en: `<p><strong>Open/Closed</strong> means open for extension, closed for modification. A new payment provider should be a new class, not an edit in a 300-line <code>switch</code> that every provider depends on. Compare what "add Adyen" costs in each version:</p>
<pre># ❌ Before: every new provider edits this function
def charge(provider, amount):
    if provider == "stripe":   ...
    elif provider == "paypal": ...
    elif provider == "adyen":  ...   # edit #3, regression risk for #1 and #2

# ✅ After: a registry of strategies — add, don't edit
class PaymentProvider(Protocol):
    def charge(self, amount: int) -&gt; str: ...

PROVIDERS: dict[str, PaymentProvider] = {"stripe": Stripe(), "paypal": PayPal()}
PROVIDERS["adyen"] = Adyen()          # new file + one registration line

def charge(provider: str, amount: int) -&gt; str:
    return PROVIDERS[provider].charge(amount)</pre>
<p>In the first version, every addition puts the existing providers at risk. In the second, <code>charge</code> never changes again. The new provider is a new file and one line of registration.</p>
<p>Kubernetes is built the same way. You extend it with CRDs, admission webhooks, CSI/CNI plugins and operators, and never by forking the API server. Filters in nginx and Envoy and providers in Terraform follow the same idea.</p>
<p>This works only if every provider in the registry behaves as promised. That is <strong>Liskov Substitution</strong>: a subtype must work anywhere its base type does, <em>without surprises</em>. It may not demand more from the caller, promise less, or throw new exceptions. The classic violation is <code>Square extends Rectangle</code>, where setting the width silently changes the height. Here is one you're more likely to meet:</p>
<pre>// ❌ LSP violation: a "read-only" storage that throws on write
class S3Storage implements Storage { put(k, v) {...}; get(k) {...} }
class ReadOnlyArchive implements Storage {
  put(k, v) { throw new Error("not supported"); }   // callers explode at runtime
  get(k) {...}
}
// ✅ Split the contract: Reader { get } and Writer { put }; Archive implements only Reader</pre>
<p><code>ReadOnlyArchive</code> compiles, and explodes at runtime in the hands of a caller who trusted <code>Storage</code>. The fix is an honest contract: a type that only reads implements only <code>Reader</code>.</p>
<blockquote>💡 Real world: at the service level, LSP is <strong>API compatibility</strong>. A v2 that accepts v1 requests but returns a 500 for a field that v1 clients always send is an LSP break. Every S3-compatible store (MinIO, R2, Ceph) is judged by how well it replaces S3, and it's the edge cases that fail: listing consistency, multipart limits, error codes.</blockquote>
<p>Notice that we fixed the archive by splitting an interface. That is the next rule.</p>`,
        he: `<p><strong>Open/Closed</strong> אומר פתוח להרחבה, סגור לשינוי. ספק תשלומים חדש צריך להיות class חדש, ולא עריכה ב-<code>switch</code> של 300 שורות שכל הספקים תלויים בו. השווה כמה עולה "להוסיף את Adyen" בכל גרסה:</p>
<pre># ❌ Before: every new provider edits this function
def charge(provider, amount):
    if provider == "stripe":   ...
    elif provider == "paypal": ...
    elif provider == "adyen":  ...   # edit #3, regression risk for #1 and #2

# ✅ After: a registry of strategies — add, don't edit
class PaymentProvider(Protocol):
    def charge(self, amount: int) -&gt; str: ...

PROVIDERS: dict[str, PaymentProvider] = {"stripe": Stripe(), "paypal": PayPal()}
PROVIDERS["adyen"] = Adyen()          # new file + one registration line

def charge(provider: str, amount: int) -&gt; str:
    return PROVIDERS[provider].charge(amount)</pre>
<p>בגרסה הראשונה, כל תוספת מסכנת את הספקים הקיימים. בשנייה, <code>charge</code> לא משתנה יותר. הספק החדש הוא קובץ חדש ושורת רישום אחת.</p>
<p>Kubernetes בנוי באותה צורה. מרחיבים אותו עם CRDs, עם admission webhooks, עם plugins של CSI/CNI ועם operators, ואף פעם לא על ידי fork ל-API server. אותו רעיון נמצא ב-filters של nginx ושל Envoy וב-providers של Terraform.</p>
<p>זה עובד רק אם כל ספק ברשימה מתנהג כמו שהבטיח. זה <strong>Liskov Substitution</strong>: תת-טיפוס חייב לעבוד בכל מקום שבו טיפוס הבסיס עובד, <em>בלי הפתעות</em>. אסור לו לדרוש יותר מהקורא, להבטיח פחות או לזרוק exceptions חדשים. ההפרה הקלאסית היא <code>Square extends Rectangle</code>, שבה קביעת הרוחב משנה בשקט את הגובה. הנה אחת שסביר יותר שתפגוש:</p>
<pre>// ❌ LSP violation: a "read-only" storage that throws on write
class S3Storage implements Storage { put(k, v) {...}; get(k) {...} }
class ReadOnlyArchive implements Storage {
  put(k, v) { throw new Error("not supported"); }   // callers explode at runtime
  get(k) {...}
}
// ✅ Split the contract: Reader { get } and Writer { put }; Archive implements only Reader</pre>
<p>ה-class <code>ReadOnlyArchive</code> עובר קומפילציה, ומתפוצץ ב-runtime אצל מי שסמך על <code>Storage</code>. התיקון הוא חוזה ישר: טיפוס שרק קורא מממש רק <code>Reader</code>.</p>
<blockquote>💡 מהשטח: ברמת ה-service, LSP הוא <strong>תאימות API</strong>. גרסת v2 שמקבלת בקשות של v1 אבל מחזירה 500 על שדה שלקוחות v1 תמיד שולחים היא הפרה של LSP. כל storage שתואם S3 (MinIO, R2, Ceph) נמדד לפי כמה טוב הוא מחליף את S3, ומקרי הקצה הם שנכשלים: עקביות של listing, מגבלות multipart, קודי שגיאה.</blockquote>
<p>שים לב שתיקנו את הארכיון על ידי פיצול של interface. זה הכלל הבא.</p>`
      }
    },
    {
      h: { en: "I and D: small interfaces, owned by the right side", he: "I ו-D: interfaces קטנים, בבעלות הצד הנכון" },
      body: {
        en: `<p><strong>Interface Segregation</strong>: a client shouldn't depend on methods it doesn't use. With a fat <code>IRepository</code> of 25 methods, every fake in every test has to stub 25 methods, and every change touches every consumer. In the second version, look at what <code>ReportJob</code> is able to do:</p>
<pre>// ❌ Fat interface
interface IUserStore { Get(id); Find(q); Create(u); Update(u); Delete(id); Export(); Import(); Audit(); }
// ✅ Role interfaces — consumers pick what they need
interface IUserReader { User Get(string id); IEnumerable&lt;User&gt; Find(Query q); }
interface IUserWriter { void Create(User u); void Update(User u); }
class ReportJob(IUserReader users) { ... }   // can't accidentally write</pre>
<p>It asks only for a reader, so it can't write by accident. On a platform the same rule says: don't expose one giant "platform API", expose focused ones (or a BFF per client). In IAM you know it as least privilege, a role per need and not <code>*:*</code>.</p>
<p>The last rule solves the SMS account from the opening. <strong>Dependency Inversion</strong> says that business rules must not depend on details such as Postgres, Kafka or Twilio. Both sides depend on an abstraction, and the abstraction is <em>owned by the business side</em>. See who imports whom here:</p>
<pre># Port (owned by the domain)
class Notifier(Protocol):
    def notify(self, user_id: str, text: str) -&gt; None: ...

# Domain logic depends only on the port
class OrderService:
    def __init__(self, notifier: Notifier): self.notifier = notifier
    def place(self, order):
        ...  # business rules
        self.notifier.notify(order.user_id, "Order placed")

# Adapters (details) plug in at the edge — composition root
OrderService(TwilioSmsNotifier(api_key))      # prod
OrderService(FakeNotifier())                  # unit test, no network</pre>
<p><code>OrderService</code> knows only <code>Notifier</code>, an interface written in its own words. This interface is called a <strong>port</strong>, and Twilio is an <strong>adapter</strong> that plugs into it. Production gets the real one, a unit test gets a fake, and neither changes a line of business code. Do this for all the I/O of a service, and you have what is called <strong>Hexagonal, Ports &amp; Adapters or Clean Architecture</strong>.</p>
<blockquote>⚠️ Production tip: DIP is what makes migrations cheap. Teams that kept their queue behind a <code>MessagePublisher</code> port moved from RabbitMQ to Kafka by writing one adapter. Teams that sprinkled <code>pika.basic_publish</code> across 200 files rewrote 200 files.</blockquote>
<p>These are the five. In reviews you'll hear another set of names just as often.</p>`,
        he: `<p><strong>Interface Segregation</strong>: לקוח לא צריך להיות תלוי במתודות שהוא לא משתמש בהן. עם <code>IRepository</code> שמן של 25 מתודות, כל fake בכל טסט צריך לממש 25 מתודות, וכל שינוי נוגע בכל הצרכנים. בגרסה השנייה, הסתכל מה <code>ReportJob</code> מסוגל לעשות:</p>
<pre>// ❌ Fat interface
interface IUserStore { Get(id); Find(q); Create(u); Update(u); Delete(id); Export(); Import(); Audit(); }
// ✅ Role interfaces — consumers pick what they need
interface IUserReader { User Get(string id); IEnumerable&lt;User&gt; Find(Query q); }
interface IUserWriter { void Create(User u); void Update(User u); }
class ReportJob(IUserReader users) { ... }   // can't accidentally write</pre>
<p>הוא מבקש רק reader, ולכן לא יכול לכתוב בטעות. בפלטפורמה אותו כלל אומר: אל תחשוף "platform API" ענק אחד, חשוף APIs ממוקדים (או BFF לכל סוג לקוח). ב-IAM אתה מכיר את זה בשם least privilege: role לכל צורך, ולא <code>*:*</code>.</p>
<p>הכלל האחרון פותר את חשבון ה-SMS מההתחלה. <strong>Dependency Inversion</strong> אומר שחוקים עסקיים לא יהיו תלויים בפרטים כמו Postgres, Kafka או Twilio. שני הצדדים תלויים באבסטרקציה, והאבסטרקציה <em>שייכת לצד העסקי</em>. ראה כאן מי מכיר את מי:</p>
<pre># Port (owned by the domain)
class Notifier(Protocol):
    def notify(self, user_id: str, text: str) -&gt; None: ...

# Domain logic depends only on the port
class OrderService:
    def __init__(self, notifier: Notifier): self.notifier = notifier
    def place(self, order):
        ...  # business rules
        self.notifier.notify(order.user_id, "Order placed")

# Adapters (details) plug in at the edge — composition root
OrderService(TwilioSmsNotifier(api_key))      # prod
OrderService(FakeNotifier())                  # unit test, no network</pre>
<p>ה-class <code>OrderService</code> מכיר רק את <code>Notifier</code>, interface שכתוב במילים שלו. ל-interface כזה קוראים <strong>port</strong>, ו-Twilio הוא <strong>adapter</strong> שמתחבר אליו. פרודקשן מקבל את האמיתי, unit test מקבל fake, ואף אחד מהם לא משנה שורה בקוד העסקי. עשה את זה לכל ה-I/O של service, וקיבלת את מה שנקרא <strong>Hexagonal, Ports &amp; Adapters או Clean Architecture</strong>.</p>
<blockquote>⚠️ טיפ לפרודקשן: DIP הוא מה שהופך מיגרציות לזולות. צוותים ששמרו את ה-queue מאחורי port בשם <code>MessagePublisher</code> עברו מ-RabbitMQ ל-Kafka עם כתיבה של adapter אחד. צוותים שפיזרו <code>pika.basic_publish</code> ב-200 קבצים שכתבו 200 קבצים.</blockquote>
<p>אלה החמישה. ב-reviews תשמע עוד קבוצה של שמות, באותה תדירות.</p>`
      }
    },
    {
      h: { en: "The neighbours: DRY, KISS, YAGNI and friends", he: "השכנים: DRY, KISS, YAGNI וחברים" },
      body: {
        en: `<p>These principles are older than SOLID or grew next to it, and each one can be overdone. That's why the last column is the one to read twice:</p>
<table>
<tr><th>Principle</th><th>Means</th><th>Analogy</th><th>Trap</th></tr>
<tr><td><strong>DRY</strong></td><td>Every piece of <em>knowledge</em> has one authoritative place</td><td>One master copy of the recipe</td><td>Merging code that only <em>looks</em> alike → wrong abstraction. Rule of three: abstract on the 3rd copy.</td></tr>
<tr><td><strong>KISS</strong></td><td>Simplest thing that meets the requirement</td><td>A hammer, not a Swiss army knife</td><td>"Simple" ≠ "easy for me today"</td></tr>
<tr><td><strong>YAGNI</strong></td><td>Don't build for imagined futures</td><td>Don't buy a 10-seat van "in case"</td><td>Still design seams (DIP) so the future is cheap</td></tr>
<tr><td><strong>Composition over inheritance</strong></td><td>Build behavior by holding parts, not by deep class trees</td><td>LEGO vs a carved statue</td><td>Inheritance is fine for true is-a with stable bases</td></tr>
<tr><td><strong>High cohesion, low coupling</strong></td><td>Things that change together live together; modules know little about each other</td><td>A team that sits together; teams talk via APIs</td><td>Microservices with chatty sync calls = distributed monolith</td></tr>
<tr><td><strong>Law of Demeter</strong></td><td>Talk to friends, not friends of friends</td><td>Ask the waiter, don't reach into the kitchen</td><td><code>order.getCustomer().getAddress().getCity()</code></td></tr>
</table>
<p>The DRY trap is the most common. Two pieces of code can look the same today and belong to different owners. Merge them, and the next change for one breaks the other. "Duplication is far cheaper than the wrong abstraction", as Sandi Metz put it.</p>
<p>Coupling and cohesion are the pair that matters most <strong>at system scale</strong>. The worst coupling is a database shared between services. After it come chains of synchronous calls, shared libraries with business logic, and services that must be deployed together. Cohesion at this scale is a bounded context, a term from DDD (domain-driven design): one model, one language, one team.</p>
<blockquote>💡 Real world: two services with similar validation code are fine. A shared "common-utils" library that 40 services pin to different versions is the coupling that blocks every upgrade.</blockquote>
<p>Every rule here has a price: more files, more names, one more jump to follow. So when is it not worth paying?</p>`,
        he: `<p>העקרונות האלה ותיקים מ-SOLID או גדלו לידו, ובכל אחד מהם אפשר להגזים. לכן העמודה האחרונה היא זו שכדאי לקרוא פעמיים:</p>
<table>
<tr><th>עיקרון</th><th>משמעות</th><th>אנלוגיה</th><th>מלכודת</th></tr>
<tr><td><strong>DRY</strong></td><td>לכל פיסת <em>ידע</em> יש מקום סמכותי אחד</td><td>עותק מאסטר אחד של המתכון</td><td>איחוד קוד שרק <em>נראה</em> דומה ← אבסטרקציה שגויה. כלל השלוש: מפשטים בעותק השלישי.</td></tr>
<tr><td><strong>KISS</strong></td><td>הדבר הכי פשוט שעונה על הדרישה</td><td>פטיש, לא אולר שוויצרי</td><td>"פשוט" ≠ "קל לי היום"</td></tr>
<tr><td><strong>YAGNI</strong></td><td>לא בונים לעתיד דמיוני</td><td>לא קונים ואן של 10 מקומות "ליתר ביטחון"</td><td>עדיין משאירים תפרים (DIP) כדי שהעתיד יהיה זול</td></tr>
<tr><td><strong>Composition over inheritance</strong></td><td>בונים התנהגות ע"י הרכבת חלקים, לא עצי ירושה עמוקים</td><td>LEGO מול פסל מגולף</td><td>ירושה בסדר ל-is-a אמיתי עם בסיס יציב</td></tr>
<tr><td><strong>High cohesion, low coupling</strong></td><td>מה שמשתנה ביחד גר ביחד; מודולים יודעים מעט אחד על השני</td><td>צוות שיושב יחד; צוותים מדברים דרך APIs</td><td>Microservices עם קריאות sync פטפטניות = distributed monolith</td></tr>
<tr><td><strong>Law of Demeter</strong></td><td>מדברים עם חברים, לא עם חברים של חברים</td><td>שואלים את המלצר, לא נכנסים למטבח</td><td><code>order.getCustomer().getAddress().getCity()</code></td></tr>
</table>
<p>המלכודת של DRY היא הנפוצה ביותר. שני קטעי קוד יכולים להיראות זהים היום ולהיות שייכים לבעלים שונים. אחד אותם, והשינוי הבא באחד ישבור את השני. "שכפול זול בהרבה מאבסטרקציה שגויה", כמו שניסחה את זה Sandi Metz.</p>
<p>Coupling ו-cohesion הם הזוג שהכי חשוב <strong>ברמת המערכת</strong>. ה-coupling הגרוע ביותר הוא DB משותף בין services. אחריו באות שרשראות של קריאות סינכרוניות, ספריות משותפות עם לוגיקה עסקית, ו-services שחייבים לצאת ב-deploy ביחד. Cohesion ברמה הזאת הוא bounded context, מונח מ-DDD (קיצור של domain-driven design): מודל אחד, שפה אחת, צוות אחד.</p>
<blockquote>💡 מהשטח: שני services עם קוד ולידציה דומה זה בסדר. ספריית "common-utils" משותפת, ש-40 services נועלים על גרסאות שונות שלה, היא ה-coupling שחוסם כל שדרוג.</blockquote>
<p>לכל כלל כאן יש מחיר: עוד קבצים, עוד שמות, עוד קפיצה אחת כשקוראים את הקוד. אז מתי לא שווה לשלם?</p>`
      }
    },
    {
      h: { en: "When to leave the rules alone", he: "מתי לעזוב את הכללים בשקט" },
      body: {
        en: `<p>SOLID manages <em>change</em>. Where little will change, it is only ceremony. Three places where I would hold back:</p>
<ul>
<li><strong>Scripts, one-off migrations, spikes:</strong> a 200-line procedural script is the right design. An interface with one implementation, that will never have a second, is noise.</li>
<li><strong>Early product discovery:</strong> you don't know yet what will vary, so an abstraction today is a guess. Keep it simple and tested, and refactor when the second use case appears.</li>
<li><strong>Hot paths:</strong> virtual dispatch, small allocations and indirection can matter in an inner loop of 1M ops/sec. Measure first.</li>
</ul>
<p>It pays off most in the opposite places: core domains that live for years, platforms with many consumers, code that many teams touch, and anything that talks to an external system such as payments, messaging or a cloud provider. In a review, four questions are enough to decide:</p>
<pre>Decision heuristic
  Will this change for different reasons/actors?     -&gt; split (S)
  Do we add variants regularly (providers, formats)? -&gt; strategy/registry (O)
  Is there an external system behind it?             -&gt; port + adapter (D)
  Only one impl, no tests need a fake, short-lived?  -&gt; keep it concrete (YAGNI)</pre>
<blockquote>⚠️ Production tip: in design reviews, ask "what change are we protecting against?" If nobody can name a likely one, the abstraction is speculative. If the answer is "swapping the vendor" or "testing without the network", it earns its keep.</blockquote>
<p>Now run the payment provider again. Providers get added regularly, so a registry (O). Each must honor the same contract (L). SMS is an external system, so a port with a fake for tests (I and D). The new provider really is a day of work, and the pull request shows only that. Remember the question behind all five: who will ask for the next change, and how many files will it touch? The registry you saw here has a name, Strategy, and you'll find it with its relatives in <a href="#/lesson/pr-design-patterns">design patterns</a>. For the same thinking between services, continue to <a href="#/lesson/arch-monolith-vs-microservices">monolith or microservices</a>.</p>`,
        he: `<p>SOLID מנהל <em>שינוי</em>. איפה שמעט ישתנה, הוא רק טקס. בשלושה מקומות הייתי מתאפק:</p>
<ul>
<li><strong>סקריפטים, מיגרציות חד-פעמיות, spikes:</strong> סקריפט פרוצדורלי של 200 שורות הוא העיצוב הנכון. interface עם מימוש אחד, שלעולם לא יהיה לו שני, הוא רעש.</li>
<li><strong>גילוי מוקדם של מוצר:</strong> עוד לא יודעים מה ישתנה, ולכן אבסטרקציה היום היא ניחוש. שמור על קוד פשוט עם טסטים, ועשה refactor כשמגיע ה-use case השני.</li>
<li><strong>Hot paths:</strong> virtual dispatch, הקצאות קטנות ו-indirection יכולים להשפיע בלולאה פנימית של 1M פעולות בשנייה. קודם מדוד.</li>
</ul>
<p>הוא משתלם הכי הרבה במקומות ההפוכים: core domains שחיים שנים, פלטפורמות עם הרבה צרכנים, קוד שהרבה צוותים נוגעים בו, וכל מה שמדבר עם מערכת חיצונית כמו תשלומים, הודעות או ספק ענן. ב-review מספיקות ארבע שאלות כדי להחליט:</p>
<pre>Decision heuristic
  Will this change for different reasons/actors?     -&gt; split (S)
  Do we add variants regularly (providers, formats)? -&gt; strategy/registry (O)
  Is there an external system behind it?             -&gt; port + adapter (D)
  Only one impl, no tests need a fake, short-lived?  -&gt; keep it concrete (YAGNI)</pre>
<blockquote>⚠️ טיפ לפרודקשן: ב-design reviews שאל "מאיזה שינוי אנחנו מתגוננים?" אם אף אחד לא יכול לנקוב בשינוי סביר, האבסטרקציה ספקולטיבית. אם התשובה היא "החלפת ספק" או "טסטים בלי רשת", היא מצדיקה את עצמה.</blockquote>
<p>עכשיו הרץ שוב את ספק התשלומים. ספקים מתווספים באופן קבוע, אז registry (O). כל אחד חייב לקיים את אותו חוזה (L). SMS הוא מערכת חיצונית, אז port עם fake לטסטים (I ו-D). הספק החדש הוא באמת יום עבודה, וה-pull request מראה רק אותו. זכור את השאלה שמאחורי כל החמישה: מי יבקש את השינוי הבא, ובכמה קבצים הוא ייגע? ל-registry שראית כאן יש שם, Strategy, ותמצא אותו עם הקרובים שלו בשיעור על <a href="#/lesson/pr-design-patterns">design patterns</a>. לאותה חשיבה בין services, המשך לשיעור על <a href="#/lesson/arch-monolith-vs-microservices">monolith מול microservices</a>.</p>`
      }
    }
  ],
  diagram: `Hexagonal (Ports & Adapters) = DIP applied to a whole service

   [REST controller]  [Kafka consumer]   <- driving adapters
            \\             /
             v           v
        +---------------------+
        |   DOMAIN / USE CASES |   depends ONLY on ports
        |   OrderService       |
        |  port: Notifier      |---> [TwilioSmsAdapter] [FakeNotifier]
        |  port: OrderRepo     |---> [PostgresRepo]     [InMemoryRepo]
        +---------------------+      driven adapters (swap freely)

 S: one actor per module   O: add adapters, don't edit domain
 L: every adapter honors the port contract
 I: small ports            D: arrows point INTO the domain`,
  handsOn: [
    { cmd: "git log --format='%an' -- src/services/InvoiceService.ts | sort | uniq -c | sort -rn", what: { en: "SRP smell test: how many different people/teams change this one file? Many unrelated authors = multiple reasons to change.", he: "מבחן ריח ל-SRP: כמה אנשים/צוותים שונים משנים את הקובץ הזה? הרבה כותבים לא קשורים = כמה סיבות לשינוי." } },
    { cmd: "grep -rn \"elif provider ==\\|case \\\"\" src/ | wc -l", what: { en: "Find OCP violations: long if/elif/switch chains on a type code are candidates for a strategy registry.", he: "מוצאים הפרות OCP: שרשראות if/elif/switch ארוכות על קוד סוג הן מועמדות ל-strategy registry." } },
    { cmd: "python -c \"from typing import Protocol\nclass N(Protocol):\n  def notify(self,u:str,t:str)->None: ...\nclass Fake:\n  def __init__(s): s.sent=[]\n  def notify(s,u,t): s.sent.append((u,t))\nf=Fake(); f.notify('u1','hi'); print(f.sent)\"", what: { en: "DIP in 6 lines: a port (Protocol) and a fake adapter you can assert on in a unit test — no network, no mocks library.", he: "DIP ב-6 שורות: port (Protocol) ו-fake adapter שאפשר לבדוק עליו ב-unit test — בלי רשת, בלי ספריית mocks." } },
    { cmd: "npx madge --circular --extensions ts src/", what: { en: "Detect circular dependencies between modules — a sure sign of high coupling / broken layering.", he: "מזהים תלויות מעגליות בין מודולים — סימן בטוח ל-coupling גבוה / שכבות שבורות." } }
  ],
  mnemonic: {
    en: "SOLID = 'Single chef, Open menu, Loyal substitutes, Individual checklists, Depend on the fridge spec.' And DIP's arrows always point INTO the domain.",
    he: "SOLID = 'שף אחד לעמדה, תפריט פתוח, מחליפים נאמנים, צ'קליסט אישי, תלות במפרט המקרר.' והחצים של DIP תמיד מצביעים פנימה לדומיין."
  },
  pitfalls: [
    { en: "Interface-per-class ritual: IUserService with exactly one UserService and no fake in any test. That's indirection, not DIP — DIP is about who OWNS the abstraction and why.", he: "טקס interface-לכל-class: IUserService עם UserService אחד בדיוק ואף fake באף טסט. זה indirection, לא DIP — DIP עוסק במי שמחזיק את האבסטרקציה ולמה." },
    { en: "Over-DRYing: merging two similar-looking functions owned by different domains couples them forever; the next change for one breaks the other.", he: "Over-DRY: איחוד שתי פונקציות שנראות דומות אבל שייכות לדומיינים שונים מצמיד אותן לנצח; השינוי הבא באחת שובר את השנייה." },
    { en: "Reading SRP as 'one method per class' — leads to anemic, scattered code. It's about one actor / reason to change, not one function.", he: "לקרוא SRP כ'מתודה אחת ל-class' — מוביל לקוד מפוזר ואנמי. זה על גורם אחד / סיבה אחת לשינוי, לא פונקציה אחת." },
    { en: "Leaking adapter types through ports (returning a pgx.Row or a Stripe SDK object from the repository) — the domain is now coupled to the vendor anyway.", he: "דליפת טיפוסים של ה-adapter דרך ה-port (להחזיר pgx.Row או אובייקט של Stripe SDK מה-repository) — הדומיין שוב צמוד לספק." }
  ],
  interview: [
    { q: { en: "Explain Dependency Inversion and how it differs from Dependency Injection.", he: "תסביר Dependency Inversion ואיך הוא שונה מ-Dependency Injection." },
      a: { en: "Inversion is the design principle: high-level policy defines an abstraction (port) and low-level details implement it, so source-code dependencies point toward the domain. Injection is a technique for supplying the concrete implementation from outside (constructor params, a DI container). You can inject without inverting (injecting a concrete PostgresClient) and invert without a container (manual wiring in main). The payoff: swap vendors, test without infrastructure, isolate business rules.", he: "Inversion הוא עיקרון התכנון: המדיניות ברמה הגבוהה מגדירה אבסטרקציה (port) והפרטים ברמה הנמוכה מממשים אותה, כך שתלויות קוד המקור מצביעות לכיוון הדומיין. Injection היא טכניקה לספק את המימוש הקונקרטי מבחוץ (פרמטרים ב-constructor, DI container). אפשר להזריק בלי להפוך (להזריק PostgresClient קונקרטי) ולהפוך בלי container (חיווט ידני ב-main). הרווח: החלפת ספקים, טסטים בלי תשתית, בידוד חוקים עסקיים." } },
    { q: { en: "How do SOLID principles map to microservice architecture?", he: "איך עקרונות SOLID ממופים לארכיטקטורת microservices?" },
      a: { en: "S: one service per business capability/team. O: extend via events, plugins and new consumers rather than editing a central service. L: backward-compatible API versions — new versions must accept old clients. I: small focused APIs / BFFs instead of one giant API; least-privilege IAM. D: services depend on contracts (OpenAPI, protobuf, event schemas), not each other's databases or internals; anti-corruption layers at vendor boundaries.", he: "S: service אחד ליכולת עסקית/צוות. O: מרחיבים דרך events, plugins ו-consumers חדשים ולא ע\"י עריכת service מרכזי. L: גרסאות API תואמות לאחור — גרסה חדשה חייבת לקבל לקוחות ישנים. I: APIs קטנים וממוקדים / BFFs במקום API ענק; IAM עם least privilege. D: services תלויים בחוזים (OpenAPI, protobuf, event schemas), לא ב-DB או בפנים של השני; anti-corruption layers בגבול מול ספקים." } },
    { q: { en: "When would you deliberately NOT apply SOLID?", he: "מתי תבחר בכוונה לא להחיל SOLID?" },
      a: { en: "Short-lived or one-off code (scripts, migrations, spikes), early discovery when change axes are unknown, and measured hot paths where indirection costs. I'd still keep tests and a clear seam at external I/O, because that's the cheapest insurance; everything else waits for the rule of three.", he: "קוד קצר-חיים או חד-פעמי (סקריפטים, מיגרציות, spikes), שלב גילוי מוקדם כשצירי השינוי לא ידועים, ו-hot paths שמדדנו בהם שה-indirection עולה. עדיין הייתי שומר טסטים ותפר ברור ב-I/O חיצוני, כי זה הביטוח הכי זול; כל השאר מחכה לכלל השלוש." } }
  ],
  quiz: [
    { q: { en: "A class calculates tax, writes to Postgres and renders the email. Which principle is violated most directly?", he: "Class מחשב מס, כותב ל-Postgres ומרנדר את המייל. איזה עיקרון מופר הכי ישירות?" },
      options: [ { en: "Liskov Substitution", he: "Liskov Substitution" }, { en: "Single Responsibility", he: "Single Responsibility" }, { en: "Interface Segregation", he: "Interface Segregation" }, { en: "Law of Demeter", he: "Law of Demeter" } ],
      answer: 1, explain: { en: "Three different actors (finance, DBAs, marketing) have reasons to change it — classic SRP violation.", he: "לשלושה גורמים שונים (כספים, DBAs, שיווק) יש סיבות לשנות אותו — הפרת SRP קלאסית." } },
    { q: { en: "ReadOnlyArchive implements Storage but throws on put(). What breaks?", he: "ReadOnlyArchive מממש Storage אבל זורק ב-put(). מה נשבר?" },
      options: [ { en: "Open/Closed", he: "Open/Closed" }, { en: "DRY", he: "DRY" }, { en: "Liskov Substitution — it can't stand in for Storage", he: "Liskov Substitution — הוא לא יכול להחליף Storage" }, { en: "Nothing, throwing is fine", he: "כלום, לזרוק זה בסדר" } ],
      answer: 2, explain: { en: "Callers of Storage expect put() to work; a subtype that throws violates the contract. Split into Reader/Writer interfaces (also ISP).", he: "מי שקורא ל-Storage מצפה ש-put() יעבוד; תת-טיפוס שזורק מפר את החוזה. מפצלים ל-Reader/Writer (וגם ISP)." } },
    { q: { en: "In Dependency Inversion, who owns the Notifier interface?", he: "ב-Dependency Inversion, למי שייך ה-interface של Notifier?" },
      options: [ { en: "The Twilio SDK", he: "ה-SDK של Twilio" }, { en: "The domain/high-level module that uses it", he: "הדומיין/המודול ברמה הגבוהה שמשתמש בו" }, { en: "A shared common-utils library", he: "ספריית common-utils משותפת" }, { en: "The DI container", he: "ה-DI container" } ],
      answer: 1, explain: { en: "The high-level policy defines the port in its own terms; adapters implement it. That's what makes the arrow point inward.", he: "המדיניות ברמה הגבוהה מגדירה את ה-port במונחים שלה; adapters מממשים אותו. זה מה שגורם לחץ להצביע פנימה." } },
    { q: { en: "Two services have similar 10-line validation functions. Best default?", he: "לשני services יש פונקציית ולידציה דומה של 10 שורות. ברירת המחדל הכי טובה?" },
      options: [ { en: "Extract a shared library immediately (DRY)", he: "לחלץ מיד ספרייה משותפת (DRY)" }, { en: "Keep the duplication until a clear shared concept emerges (rule of three)", he: "להשאיר את השכפול עד שמתגבש מושג משותף ברור (כלל השלוש)" }, { en: "Merge the two services", he: "לאחד את שני ה-services" }, { en: "Move validation into the database", he: "להעביר ולידציה ל-database" } ],
      answer: 1, explain: { en: "Cross-service shared libraries create version coupling. Duplication is cheaper than the wrong abstraction.", he: "ספריות משותפות בין services יוצרות coupling של גרסאות. שכפול זול יותר מאבסטרקציה שגויה." } }
  ],
  related: ["pr-design-patterns", "pr-cloud-patterns", "pr-test-strategy", "arch-monolith-vs-microservices"]
});

INFRA.lessons.push({
  id: "pr-design-patterns",
  track: "principal",
  order: 31,
  icon: "🧩",
  level: 2,
  minutes: 20,
  title: { en: "Design Patterns That Matter (GoF + DI, Repository, Unit of Work)", he: "Design Patterns שבאמת חשובים (GoF + DI, Repository, Unit of Work)" },
  tldr: {
    en: "Patterns are named solutions to recurring problems: creational patterns control HOW objects are made, structural patterns control how they're WRAPPED and connected, behavioral patterns control who DOES what — and every one of them is already hiding in your infrastructure.",
    he: "Patterns הם פתרונות עם שם לבעיות חוזרות: creational קובעים איך אובייקטים נוצרים, structural איך עוטפים ומחברים אותם, behavioral מי עושה מה. וכל אחד מהם כבר מסתתר בתשתית שלך."
  },
  intro: {
    en: `<p>You're in a design review. The payment client fails now and then, and somebody has drawn a plan with retry code in eleven different places. An engineer at the end of the table says: "Just put a Decorator around the client". Half the room nods and moves on. The other half is quietly wondering what was decided.</p>
<p>That is what design patterns are for: one word that stands for a whole structure. You already use most of them, in Kubernetes, in Terraform, in every HTTP framework. In this lesson we'll give them their names, in three families, with something you know from infrastructure for each. By the end you'll recognize them in a drawing, and also know when a pattern is more trouble than the problem.</p>`,
    he: `<p>אתה ב-design review. ה-client של התשלומים נכשל מדי פעם, ומישהו צייר תוכנית עם קוד של retry באחד עשר מקומות שונים. מהנדסת בקצה השולחן אומרת: "פשוט שימו Decorator סביב ה-client". חצי מהחדר מהנהן וממשיך הלאה. החצי השני תוהה בשקט מה הוחלט.</p>
<p>בשביל זה יש design patterns: מילה אחת שמחליפה מבנה שלם. ברובם אתה כבר משתמש, ב-Kubernetes, ב-Terraform ובכל framework של HTTP. בשיעור הזה ניתן להם שמות, בשלוש משפחות, ולכל אחד משהו שאתה מכיר מהתשתית. בסוף תזהה אותם בשרטוט, ותדע גם מתי pattern הוא צרה גדולה יותר מהבעיה.</p>`
  },
  analogy: {
    en: "Patterns are like chess openings. Nobody invents the Sicilian Defense at the board — you recognize the position and reach for a known, battle-tested response, and you can say 'Sicilian' to another player and they instantly understand five moves of intent. Saying 'put a Decorator around the client for retries' in a design review does the same thing: one word, a whole structure, shared understanding.",
    he: "Patterns הם כמו פתיחות בשחמט. אף אחד לא ממציא את ההגנה הסיציליאנית ליד הלוח — מזהים את העמדה ומושיטים יד לתגובה מוכרת שנבדקה בקרב, ואפשר להגיד 'סיציליאנית' לשחקן אחר והוא מבין מיד חמישה מהלכים של כוונה. להגיד ב-design review 'שים Decorator סביב ה-client בשביל retries' עושה בדיוק את זה: מילה אחת, מבנה שלם, הבנה משותפת."
  },
  sections: [
    {
      h: { en: "Creational: how an object is born", he: "Creational: איך אובייקט נולד" },
      body: {
        en: `<p>The classic catalogue is the book of four authors known as the Gang of Four (GoF), and it has three families. The first deals with creation. The problem is always the same: code that writes <code>new S3Storage(...)</code> is tied to S3 forever. These patterns move the decision elsewhere:</p>
<ul>
<li><strong>Factory Method:</strong> a function or a subclass decides which concrete class to create. You order "a coffee" and the barista picks the machine. <code>boto3.client("s3")</code> and <code>sql.Open("postgres", dsn)</code> work this way: a registry picks the implementation.</li>
<li><strong>Abstract Factory:</strong> creates a <em>family</em> of objects that must match, like an IKEA collection. For example, a cloud factory that returns Storage, Queue and Secrets that are all AWS or all GCP, or fixtures for test and for prod.</li>
<li><strong>Builder:</strong> builds a complex object step by step, like a sandwich line where you name each topping. You know it from HTTP request builders, fluent k8s clients and protobuf.</li>
<li><strong>Prototype:</strong> clones an instance that is already configured. You photocopy a filled-in form and change the name. AMIs and golden images are prototypes, and so are the Pod template in a Deployment and <code>copy.deepcopy(base_config)</code>.</li>
<li><strong>Singleton:</strong> exactly one instance. It is the most famous and the most abused, so it has <a href="#/lesson/pr-singletons">a lesson of its own</a>.</li>
</ul>
<p>Here are the two you'll write most. In the first, read the calling code aloud. In the second, notice what the caller doesn't know:</p>
<pre>// Builder (TypeScript) — no 9-argument constructor, no "null, null, true" at call sites
const req = new HttpRequestBuilder("https://api.pay.example/charges")
  .method("POST")
  .header("Idempotency-Key", key)
  .timeoutMs(2000)
  .retries(3)
  .json({ amountCents: 1290, currency: "ILS" })
  .build();

# Factory Method (Python) — callers never import the concrete class
def make_storage(url: str) -&gt; Storage:
    scheme = url.split("://")[0]
    return {"s3": S3Storage, "gs": GcsStorage, "file": LocalStorage}[scheme](url)</pre>
<p>The builder replaces a constructor with nine arguments, where nobody remembers what the third <code>null</code> means. The factory lets the caller pass a URL and get a <code>Storage</code>, so moving from <code>file://</code> in a test to <code>s3://</code> in production changes only a string.</p>
<p>The object exists. Now we want to add something to it without opening it, which is where our payment client comes in.</p>`,
        he: `<p>הקטלוג הקלאסי הוא הספר של ארבעת המחברים שמכונים Gang of Four (בקיצור GoF), ויש בו שלוש משפחות. הראשונה עוסקת ביצירה. הבעיה היא תמיד אותה בעיה: קוד שכותב <code>new S3Storage(...)</code> קשור ל-S3 לנצח. ה-patterns האלה מעבירים את ההחלטה למקום אחר:</p>
<ul>
<li><strong>Factory Method:</strong> פונקציה או subclass מחליטים איזה class קונקרטי ליצור. אתה מזמין "קפה", והבריסטה בוחר את המכונה. ככה עובדים <code>boto3.client("s3")</code> ו-<code>sql.Open("postgres", dsn)</code>: ה-registry בוחר את המימוש.</li>
<li><strong>Abstract Factory:</strong> יוצר <em>משפחה</em> של אובייקטים שחייבים להתאים, כמו קולקציה של IKEA. למשל factory לענן שמחזיר Storage, Queue ו-Secrets שכולם של AWS או כולם של GCP, או fixtures לטסט ולפרוד.</li>
<li><strong>Builder:</strong> בונה אובייקט מורכב צעד אחר צעד, כמו דוכן סנדוויצ'ים שבו אתה נוקב בכל תוספת. אתה מכיר אותו מ-builders של בקשות HTTP, מ-clients של k8s בסגנון fluent ומ-protobuf.</li>
<li><strong>Prototype:</strong> משכפל מופע שכבר הוגדר. אתה מצלם טופס ממולא ומשנה את השם. AMIs ו-golden images הם prototypes, וגם ה-Pod template ב-Deployment ו-<code>copy.deepcopy(base_config)</code>.</li>
<li><strong>Singleton:</strong> מופע אחד בדיוק. הוא המפורסם ביותר וזה שהכי מנצלים לרעה, ולכן יש לו <a href="#/lesson/pr-singletons">שיעור משלו</a>.</li>
</ul>
<p>הנה השניים שתכתוב הכי הרבה. בראשון, קרא בקול את הקוד שקורא ל-builder. בשני, שים לב מה הקורא לא יודע:</p>
<pre>// Builder (TypeScript) — no 9-argument constructor, no "null, null, true" at call sites
const req = new HttpRequestBuilder("https://api.pay.example/charges")
  .method("POST")
  .header("Idempotency-Key", key)
  .timeoutMs(2000)
  .retries(3)
  .json({ amountCents: 1290, currency: "ILS" })
  .build();

# Factory Method (Python) — callers never import the concrete class
def make_storage(url: str) -&gt; Storage:
    scheme = url.split("://")[0]
    return {"s3": S3Storage, "gs": GcsStorage, "file": LocalStorage}[scheme](url)</pre>
<p>ה-builder מחליף constructor עם תשעה ארגומנטים, שבו אף אחד לא זוכר מה אומר ה-<code>null</code> השלישי. ה-factory מאפשר לקורא להעביר URL ולקבל <code>Storage</code>, ולכן מעבר מ-<code>file://</code> בטסט ל-<code>s3://</code> בפרודקשן משנה רק מחרוזת.</p>
<p>האובייקט קיים. עכשיו אנחנו רוצים להוסיף לו משהו בלי לפתוח אותו, וכאן נכנס ה-client של התשלומים.</p>`
      }
    },
    {
      h: { en: "Structural: wrapping without touching", he: "Structural: לעטוף בלי לגעת" },
      body: {
        en: `<p>Structural patterns are about how objects are connected, and most of them put one object in front of another:</p>
<ul>
<li><strong>Adapter:</strong> turns one interface into the one the client expects, like a travel plug. A Prometheus exporter adapts an old app's statistics to <code>/metrics</code>. So do S3-compatible gateways and the adapters of hexagonal architecture.</li>
<li><strong>Decorator:</strong> wraps an object and adds behavior behind the same interface. A phone in a case is still a phone. Retry, timeout, metrics and caching wrappers, Python's <code>@retry</code> and <code>@lru_cache</code>, and chains of Go's <code>http.RoundTripper</code> are all decorators.</li>
<li><strong>Facade:</strong> one simple door to a complex system, like a hotel concierge. An API gateway is one, and so is an internal CLI where <code>platform deploy</code> hides Helm, Argo and Vault.</li>
<li><strong>Proxy:</strong> a stand-in that controls access to the real object, like a lawyer who speaks for you. gRPC client stubs, ORM lazy loading (Hibernate, SQLAlchemy), Envoy sidecars and CDNs.</li>
<li><strong>Composite:</strong> a tree that you treat like a single item, as a folder can hold files and folders. Terraform modules of modules, aggregated health checks, React component trees.</li>
</ul>
<p>And here is what the engineer in the review meant. Look at the last line, the only one that touches the client:</p>
<pre># Decorator (Python) — retries without touching the client
def with_retries(fn, attempts=3, base=0.1):
    def wrapper(*a, **kw):
        for i in range(attempts):
            try:
                return fn(*a, **kw)
            except TransientError:
                if i == attempts - 1: raise
                time.sleep(base * 2 ** i + random.random() * base)   # backoff + jitter
    return wrapper

client.get = with_retries(with_metrics(client.get, "inventory_get"))</pre>
<p>The retry logic is in one place, the client doesn't know about it, and every caller gets it. Decorators also stack: here each attempt is measured, because the metrics wrapper is inside the retry wrapper. Swap them, and you'd measure the whole loop once.</p>
<blockquote>💡 Real world: Adapter, Decorator and Proxy all wrap, and the difference is the intent. Adapter <em>changes</em> the interface. Decorator keeps it and <em>adds behavior</em>. Proxy keeps it and <em>controls access</em>.</blockquote>
<p>Objects are created and connected. The last family decides who does what when a request arrives.</p>`,
        he: `<p>ה-patterns המבניים עוסקים באיך אובייקטים מתחברים, ורובם שמים אובייקט אחד לפני אחר:</p>
<ul>
<li><strong>Adapter:</strong> הופך interface אחד לזה שהלקוח מצפה לו, כמו מתאם שקע לחו"ל. Prometheus exporter מתאים סטטיסטיקות של אפליקציה ישנה ל-<code>/metrics</code>. כאלה הם גם gateways שתואמים S3 וה-adapters של ארכיטקטורה הקסגונלית.</li>
<li><strong>Decorator:</strong> עוטף אובייקט ומוסיף התנהגות מאחורי אותו interface. טלפון בתוך כיסוי הוא עדיין טלפון. כל אלה הם decorators: מעטפות של retry, של timeout, של metrics ושל caching, <code>@retry</code> ו-<code>@lru_cache</code> בפייתון, ושרשראות של <code>http.RoundTripper</code> ב-Go.</li>
<li><strong>Facade:</strong> דלת אחת פשוטה למערכת מורכבת, כמו קונסיירז' במלון. כזה הוא API gateway, וכזה הוא CLI פנימי שבו <code>platform deploy</code> מסתיר את Helm, את Argo ואת Vault.</li>
<li><strong>Proxy:</strong> ממלא מקום ששולט בגישה לאובייקט האמיתי, כמו עורך דין שמדבר בשמך. למשל stubs של gRPC, lazy loading ב-ORM (Hibernate, SQLAlchemy), sidecars של Envoy ו-CDNs.</li>
<li><strong>Composite:</strong> עץ שמתייחסים אליו כמו לפריט בודד, כמו שתיקייה יכולה להכיל קבצים ותיקיות. למשל modules בתוך modules ב-Terraform, health checks מאוגדים ועצי components ב-React.</li>
</ul>
<p>והנה מה שהמהנדסת ב-review התכוונה אליו. הסתכל על השורה האחרונה, היחידה שנוגעת ב-client:</p>
<pre># Decorator (Python) — retries without touching the client
def with_retries(fn, attempts=3, base=0.1):
    def wrapper(*a, **kw):
        for i in range(attempts):
            try:
                return fn(*a, **kw)
            except TransientError:
                if i == attempts - 1: raise
                time.sleep(base * 2 ** i + random.random() * base)   # backoff + jitter
    return wrapper

client.get = with_retries(with_metrics(client.get, "inventory_get"))</pre>
<p>הלוגיקה של ה-retry נמצאת במקום אחד, ה-client לא יודע עליה, וכל מי שקורא לו מקבל אותה. אפשר גם לערום decorators זה על זה: כאן כל ניסיון נמדד בנפרד, כי המעטפת של ה-metrics נמצאת בתוך המעטפת של ה-retry. החלף ביניהן, ותמדוד את כל הלולאה פעם אחת.</p>
<blockquote>💡 מהשטח: Adapter, Decorator ו-Proxy כולם עוטפים, וההבדל הוא בכוונה. Adapter <em>משנה</em> את ה-interface. Decorator שומר עליו ו<em>מוסיף התנהגות</em>. Proxy שומר עליו ו<em>שולט בגישה</em>.</blockquote>
<p>האובייקטים נוצרו והתחברו. המשפחה האחרונה מחליטה מי עושה מה כשמגיעה בקשה.</p>`
      }
    },
    {
      h: { en: "Behavioral: who does the work, and when", he: "Behavioral: מי עושה את העבודה, ומתי" },
      body: {
        en: `<p>This is the largest family, and the one closest to operations. As you read, look for the two that together make a circuit breaker and a middleware pipeline, because the code below shows them:</p>
<ul>
<li><strong>Strategy:</strong> swaps an algorithm behind one interface, like fastest, shortest or no tolls in Waze. Load-balancing algorithms (round robin, least-conn, P2C), cache eviction (LRU/LFU), compression codecs, retry policies.</li>
<li><strong>Observer (pub/sub):</strong> subscribers are told when something changes, like the bell on YouTube. Kubernetes watches and informers that feed controllers, webhooks, and Kafka consumers at system scale.</li>
<li><strong>Command:</strong> turns a request into an object you can queue, log, retry or undo, like an order ticket in a kitchen. Job-queue messages, Celery tasks, DB migrations (up/down).</li>
<li><strong>Template Method:</strong> the base fixes the order of the steps and you fill them in, like a wedding where you choose only the music. Test frameworks (<code>setUp/test/tearDown</code>), CI templates, and controller-runtime calling your <code>Reconcile</code>.</li>
<li><strong>Chain of Responsibility:</strong> each handler deals with the request or passes it on, like support tiers. HTTP middleware, Envoy filter chains, iptables chains.</li>
<li><strong>State:</strong> the behavior depends on the current state, like a traffic light. Circuit breakers, TCP connection states, order and payment state machines.</li>
<li><strong>Iterator:</strong> walks through items without exposing how they are stored, like "next channel" on a remote. Cursor pagination in APIs, DB cursors, Kafka offsets, a generator that streams a 50 GB file.</li>
</ul>
<pre>// Chain of Responsibility = HTTP middleware (Express)
app.use(requestId);                // tag request
app.use(accessLog);                // log
app.use(rateLimit({ rps: 100 }));  // may stop the chain with 429
app.use(authenticate);             // may stop with 401
app.use(router);                   // business handler

// State = circuit breaker
CLOSED --(failures &gt; 50% in 10s)--&gt; OPEN --(after 30s)--&gt; HALF_OPEN
HALF_OPEN --(probe ok)--&gt; CLOSED      HALF_OPEN --(probe fails)--&gt; OPEN</pre>
<p>In the chain, the order of the lines is the design: the rate limiter comes before authentication, so a flood is stopped with a cheap 429. In the breaker, the same call gets a different answer in each state. OPEN rejects at once, and HALF_OPEN lets one probe through to find out if the service is back.</p>
<blockquote>💡 Real world: a Kubernetes controller is Observer, State and Command together. It <em>watches</em> resources, compares the desired state with the actual one, and issues <em>commands</em> until they match. That is the reconcile loop.</blockquote>
<p>The GoF book describes objects in memory. Business applications also have a database, and three more patterns grew around it.</p>`,
        he: `<p>זו המשפחה הגדולה ביותר, והקרובה ביותר ל-operations. בזמן הקריאה חפש את השניים שמסבירים circuit breaker ו-pipeline של middleware, כי הקוד שבהמשך מראה אותם:</p>
<ul>
<li><strong>Strategy:</strong> מחליף אלגוריתם מאחורי interface אחד, כמו הכי מהיר, הכי קצר או בלי אגרה ב-Waze. למשל אלגוריתמים של load balancing (round robin, least-conn, P2C), eviction של cache (LRU/LFU), codecs של דחיסה ומדיניות retry.</li>
<li><strong>Observer (pub/sub):</strong> מנויים מקבלים הודעה כשמשהו משתנה, כמו הפעמון ב-YouTube. למשל watches ו-informers של Kubernetes שמזינים controllers, webhooks, ו-consumers של Kafka ברמת המערכת.</li>
<li><strong>Command:</strong> הופך בקשה לאובייקט שאפשר לשים בתור, לתעד, לנסות שוב או לבטל, כמו פתק הזמנה במטבח. למשל הודעות ב-job queue, tasks של Celery ומיגרציות DB (up/down).</li>
<li><strong>Template Method:</strong> הבסיס קובע את סדר הצעדים ואתה ממלא אותם, כמו חתונה שבה אתה בוחר רק את המוזיקה. למשל frameworks של טסטים (<code>setUp/test/tearDown</code>), תבניות CI, ו-controller-runtime שקורא ל-<code>Reconcile</code> שלך.</li>
<li><strong>Chain of Responsibility:</strong> כל handler מטפל בבקשה או מעביר אותה הלאה, כמו דרגים בתמיכה. למשל HTTP middleware, filter chains של Envoy ו-chains של iptables.</li>
<li><strong>State:</strong> ההתנהגות תלויה במצב הנוכחי, כמו ברמזור. למשל circuit breakers, מצבי חיבור של TCP, ו-state machines של הזמנה או של תשלום.</li>
<li><strong>Iterator:</strong> עובר על פריטים בלי לחשוף איך הם שמורים, כמו "ערוץ הבא" בשלט. למשל pagination עם cursor ב-API, cursors ב-DB, offsets ב-Kafka, ו-generator שמזרים קובץ של 50 GB.</li>
</ul>
<pre>// Chain of Responsibility = HTTP middleware (Express)
app.use(requestId);                // tag request
app.use(accessLog);                // log
app.use(rateLimit({ rps: 100 }));  // may stop the chain with 429
app.use(authenticate);             // may stop with 401
app.use(router);                   // business handler

// State = circuit breaker
CLOSED --(failures &gt; 50% in 10s)--&gt; OPEN --(after 30s)--&gt; HALF_OPEN
HALF_OPEN --(probe ok)--&gt; CLOSED      HALF_OPEN --(probe fails)--&gt; OPEN</pre>
<p>בשרשרת, סדר השורות הוא העיצוב: ה-rate limiter בא לפני ה-authentication, ולכן הצפה נעצרת עם 429 זול. ב-breaker, אותה קריאה מקבלת תשובה אחרת בכל מצב. במצב OPEN היא נדחית מיד, ובמצב HALF_OPEN עוברת בקשת ניסיון אחת כדי לגלות אם השירות חזר.</p>
<blockquote>💡 מהשטח: controller של Kubernetes הוא Observer, State ו-Command ביחד. הוא <em>צופה</em> במשאבים, משווה את המצב הרצוי למצב בפועל, ומוציא <em>commands</em> עד שהם זהים. זה ה-reconcile loop.</blockquote>
<p>הספר של GoF מתאר אובייקטים בזיכרון. לאפליקציות עסקיות יש גם database, ומסביבו צמחו עוד שלושה patterns.</p>`
      }
    },
    {
      h: { en: "Around the database: DI, Repository, Unit of Work", he: "סביב ה-database: DI, Repository, Unit of Work" },
      body: {
        en: `<p><strong>Dependency Injection</strong>: an object receives its collaborators and doesn't create them. Actors don't build their props, the prop department hands them over. Pass them in the constructor by default. A container (Spring, ASP.NET Core, NestJS, Guice) automates the wiring and decides how long each object lives.</p>
<p><strong>Repository</strong>: an interface over storage that looks like a collection, <code>orders.get(id)</code> and <code>orders.add(o)</code>. It's a library desk: you ask for a book and never walk the shelves. The business code doesn't know if there is Postgres, DynamoDB or a dict behind it.</p>
<p><strong>Unit of Work</strong>: collects all the changes of one business operation and commits them once, atomically, like a shopping cart you pay for once. ORMs already implement it: <code>DbContext.SaveChanges()</code> in EF Core, <code>Session.commit()</code> in SQLAlchemy.</p>
<p>All three appear in this handler. Count how many times it talks to the database:</p>
<pre>// C# — DI + Repository + Unit of Work (ASP.NET Core)
builder.Services.AddDbContext&lt;ShopDb&gt;();                            // UoW, scoped per request
builder.Services.AddScoped&lt;IOrderRepository, EfOrderRepository&gt;();
builder.Services.AddScoped&lt;PlaceOrderHandler&gt;();

public class PlaceOrderHandler(IOrderRepository orders, ShopDb uow) {
  public async Task Handle(PlaceOrder cmd) {
    var order = Order.Create(cmd.CustomerId, cmd.Items);   // domain rules
    orders.Add(order);
    uow.Outbox.Add(OutboxMessage.From(new OrderPlaced(order.Id)));
    await uow.SaveChangesAsync();                           // one transaction: order + outbox
  }
}</pre>
<p>Once, at the end. The container hands over <code>orders</code> and <code>uow</code>, and <code>SaveChangesAsync</code> writes the order and the outbox message in one transaction, so there can't be an order without its event.</p>
<blockquote>⚠️ Production tip: a Repository that returns <code>IQueryable</code> leaks the ORM into every caller, and invites N+1 queries. Return domain objects that are already loaded, or write query methods for the purpose.</blockquote>
<p>That's a lot of names. The last section puts them on one page.</p>`,
        he: `<p><strong>Dependency Injection</strong>: אובייקט מקבל את השותפים שלו ולא יוצר אותם. שחקנים לא בונים את האביזרים שלהם, מחלקת האביזרים מגישה להם. כברירת מחדל העבר אותם ב-constructor. ה-container (Spring, ASP.NET Core, NestJS, Guice) ממכן את החיווט ומחליט כמה זמן כל אובייקט חי.</p>
<p><strong>Repository</strong>: interface מעל האחסון שנראה כמו אוסף, עם <code>orders.get(id)</code> ו-<code>orders.add(o)</code>. זה דלפק בספרייה: מבקשים ספר, ולא מסתובבים בין המדפים. הקוד העסקי לא יודע אם מאחוריו יש Postgres, DynamoDB או dict.</p>
<p><strong>Unit of Work</strong>: אוסף את כל השינויים של פעולה עסקית אחת ועושה להם commit אטומי פעם אחת, כמו עגלת קניות שמשלמים עליה פעם אחת. ה-ORMs כבר מממשים אותו: <code>DbContext.SaveChanges()</code> ב-EF Core, ו-<code>Session.commit()</code> ב-SQLAlchemy.</p>
<p>שלושתם מופיעים ב-handler הזה. ספור כמה פעמים הוא מדבר עם ה-database:</p>
<pre>// C# — DI + Repository + Unit of Work (ASP.NET Core)
builder.Services.AddDbContext&lt;ShopDb&gt;();                            // UoW, scoped per request
builder.Services.AddScoped&lt;IOrderRepository, EfOrderRepository&gt;();
builder.Services.AddScoped&lt;PlaceOrderHandler&gt;();

public class PlaceOrderHandler(IOrderRepository orders, ShopDb uow) {
  public async Task Handle(PlaceOrder cmd) {
    var order = Order.Create(cmd.CustomerId, cmd.Items);   // domain rules
    orders.Add(order);
    uow.Outbox.Add(OutboxMessage.From(new OrderPlaced(order.Id)));
    await uow.SaveChangesAsync();                           // one transaction: order + outbox
  }
}</pre>
<p>פעם אחת, בסוף. ה-container מגיש את <code>orders</code> ואת <code>uow</code>, ו-<code>SaveChangesAsync</code> כותב את ההזמנה ואת הודעת ה-outbox בטרנזקציה אחת, ולכן לא יכולה להיות הזמנה בלי ה-event שלה.</p>
<blockquote>⚠️ טיפ לפרודקשן: Repository שמחזיר <code>IQueryable</code> מדליף את ה-ORM לכל מי שקורא לו, ומזמין N+1 queries. החזר אובייקטי דומיין שכבר נטענו, או כתוב מתודות query ייעודיות.</blockquote>
<p>אלה הרבה שמות. החלק האחרון שם אותם בעמוד אחד.</p>`
      }
    },
    {
      h: { en: "One page of names, and when not to use them", he: "עמוד אחד של שמות, ומתי לא להשתמש בהם" },
      body: {
        en: `<p>Use this table the way you'd meet patterns at work: cover the first column, read what lives in your infrastructure, and try to name it.</p>
<table>
<tr><th>Pattern</th><th>Family</th><th>Intent</th><th>Lives in infra as…</th></tr>
<tr><td>Factory Method</td><td>Creational</td><td>Decide which class to instantiate</td><td><code>boto3.client("sqs")</code>, DB driver registry</td></tr>
<tr><td>Abstract Factory</td><td>Creational</td><td>Matching families of objects</td><td>Per-cloud provider kits, test fixtures</td></tr>
<tr><td>Builder</td><td>Creational</td><td>Step-by-step construction</td><td>Request builders, protobuf builders</td></tr>
<tr><td>Prototype</td><td>Creational</td><td>Clone a configured instance</td><td>AMIs, Pod templates</td></tr>
<tr><td>Adapter</td><td>Structural</td><td>Translate interfaces</td><td>Exporters, ports &amp; adapters</td></tr>
<tr><td>Decorator</td><td>Structural</td><td>Add behavior, same interface</td><td>Retry/metrics wrappers, <code>@lru_cache</code></td></tr>
<tr><td>Facade</td><td>Structural</td><td>Simple front for a complex subsystem</td><td>Platform CLI, API gateway</td></tr>
<tr><td>Proxy</td><td>Structural</td><td>Control access to the real thing</td><td>ORM lazy load, Envoy, CDN, gRPC stub</td></tr>
<tr><td>Composite</td><td>Structural</td><td>Tree treated like a leaf</td><td>Terraform modules, aggregated health</td></tr>
<tr><td>Strategy</td><td>Behavioral</td><td>Swappable algorithm</td><td>LB algorithms, eviction policies</td></tr>
<tr><td>Observer</td><td>Behavioral</td><td>Notify subscribers</td><td>k8s watches, webhooks, pub/sub</td></tr>
<tr><td>Command</td><td>Behavioral</td><td>Request as an object</td><td>Queue messages, migrations, jobs</td></tr>
<tr><td>Template Method</td><td>Behavioral</td><td>Fixed skeleton, custom steps</td><td>Test frameworks, CI templates</td></tr>
<tr><td>Chain of Responsibility</td><td>Behavioral</td><td>Pass along a chain</td><td>HTTP middleware, Envoy filters, iptables</td></tr>
<tr><td>State</td><td>Behavioral</td><td>Behavior per state</td><td>Circuit breaker, TCP, workflows</td></tr>
<tr><td>Iterator</td><td>Behavioral</td><td>Traverse without exposing</td><td>Cursor pagination, Kafka offsets</td></tr>
</table>
<p>Back in the review, "put a Decorator around the client" now has a precise meaning: the same interface, retries added from outside, in one place instead of eleven. You can also ask the next question, in which order the wrappers go.</p>
<blockquote>💡 Real world: in interviews, don't recite the GoF book. Show that you recognize a pattern in a real system and know its cost: "Decorator gives us retries without touching the SDK, but order matters. The per-attempt timeout goes inside the retry, plus an overall deadline outside."</blockquote>
<p>Patterns have a price: another layer to read through and another jump in the debugger. Reach for one when you feel the pain it solves, not to show that you know it. To see which pains are worth it, read <a href="#/lesson/pr-solid">SOLID</a>. To see the same ideas between services, such as the sidecar, the circuit breaker and the saga, continue to <a href="#/lesson/pr-cloud-patterns">cloud patterns</a>.</p>`,
        he: `<p>השתמש בטבלה הזאת כמו שפוגשים patterns בעבודה: כסה את העמודה הראשונה, קרא מה חי בתשתית שלך, ונסה לתת לו שם.</p>
<table>
<tr><th>Pattern</th><th>משפחה</th><th>כוונה</th><th>חי בתשתית בתור…</th></tr>
<tr><td>Factory Method</td><td>Creational</td><td>להחליט איזה class ליצור</td><td><code>boto3.client("sqs")</code>, registry של drivers</td></tr>
<tr><td>Abstract Factory</td><td>Creational</td><td>משפחות תואמות של אובייקטים</td><td>ערכות לכל ספק ענן, fixtures לטסט</td></tr>
<tr><td>Builder</td><td>Creational</td><td>בנייה צעד אחר צעד</td><td>builders של בקשות, protobuf</td></tr>
<tr><td>Prototype</td><td>Creational</td><td>שכפול מופע מוגדר</td><td>AMIs, Pod templates</td></tr>
<tr><td>Adapter</td><td>Structural</td><td>תרגום בין interfaces</td><td>Exporters, ports &amp; adapters</td></tr>
<tr><td>Decorator</td><td>Structural</td><td>הוספת התנהגות, אותו interface</td><td>wrappers של retry/metrics, <code>@lru_cache</code></td></tr>
<tr><td>Facade</td><td>Structural</td><td>חזית פשוטה למערכת מורכבת</td><td>CLI של הפלטפורמה, API gateway</td></tr>
<tr><td>Proxy</td><td>Structural</td><td>שליטה בגישה לדבר האמיתי</td><td>lazy load ב-ORM, Envoy, CDN, stub של gRPC</td></tr>
<tr><td>Composite</td><td>Structural</td><td>עץ שמתנהג כמו עלה</td><td>modules ב-Terraform, health מאוגד</td></tr>
<tr><td>Strategy</td><td>Behavioral</td><td>אלגוריתם בר-החלפה</td><td>אלגוריתמי LB, מדיניות eviction</td></tr>
<tr><td>Observer</td><td>Behavioral</td><td>להודיע למנויים</td><td>watches ב-k8s, webhooks, pub/sub</td></tr>
<tr><td>Command</td><td>Behavioral</td><td>בקשה כאובייקט</td><td>הודעות בתור, מיגרציות, jobs</td></tr>
<tr><td>Template Method</td><td>Behavioral</td><td>שלד קבוע, צעדים מותאמים</td><td>frameworks של טסטים, תבניות CI</td></tr>
<tr><td>Chain of Responsibility</td><td>Behavioral</td><td>מעבירים בשרשרת</td><td>HTTP middleware, filters של Envoy, iptables</td></tr>
<tr><td>State</td><td>Behavioral</td><td>התנהגות לפי מצב</td><td>Circuit breaker, TCP, workflows</td></tr>
<tr><td>Iterator</td><td>Behavioral</td><td>מעבר בלי לחשוף</td><td>Cursor pagination, offsets ב-Kafka</td></tr>
</table>
<p>נחזור ל-review. למשפט "שימו Decorator סביב ה-client" יש עכשיו משמעות מדויקת: אותו interface, retries שנוספים מבחוץ, במקום אחד במקום באחד עשר. אתה יכול גם לשאול את השאלה הבאה, באיזה סדר שמים את המעטפות.</p>
<blockquote>💡 מהשטח: בראיונות אל תדקלם את הספר של GoF. הראה שאתה מזהה pattern במערכת אמיתית ויודע מה הוא עולה: "Decorator נותן לנו retries בלי לגעת ב-SDK, אבל הסדר חשוב. ה-timeout לכל ניסיון נמצא בתוך ה-retry, ו-deadline כולל נמצא מבחוץ."</blockquote>
<p>ל-patterns יש מחיר: עוד שכבה לקרוא ועוד קפיצה ב-debugger. קח אחד כשאתה מרגיש את הכאב שהוא פותר, לא כדי להראות שאתה מכיר אותו. כדי לדעת על אילו כאבים שווה לשלם, קרא את השיעור על <a href="#/lesson/pr-solid">SOLID</a>. כדי לראות את אותם רעיונות בין services, למשל sidecar, circuit breaker ו-saga, המשך לשיעור על <a href="#/lesson/pr-cloud-patterns">cloud patterns</a>.</p>`
      }
    }
  ],
  diagram: `Same interface, different intent:

   caller --> [ Adapter ]   --> LegacySoapClient    (CHANGES the interface)
   caller --> [ Decorator ] --> HttpClient          (ADDS retries/metrics)
   caller --> [ Proxy ]     --> RealObject          (CONTROLS access / lazy / remote)
   caller --> [ Facade ]    --> {Helm, Argo, Vault} (SIMPLIFIES many)

Chain of Responsibility (HTTP middleware):
   req -> requestId -> log -> rateLimit --x 429
                                  |
                                  v
                               auth --x 401 -> router -> handler

Observer + State + Command = k8s controller:
   watch(Deployment) -> diff(desired, actual) -> create/delete Pods -> repeat`,
  handsOn: [
    { cmd: "python -c \"import functools,time\n@functools.lru_cache(maxsize=128)\ndef slow(x):\n  time.sleep(1); return x*2\nt=time.time(); slow(2); slow(2); print(round(time.time()-t,2), slow.cache_info())\"", what: { en: "Decorator in the standard library: lru_cache wraps a function with caching without changing its signature. The second call is instant.", he: "Decorator בספרייה הסטנדרטית: lru_cache עוטף פונקציה ב-caching בלי לשנות את החתימה. הקריאה השנייה מיידית." } },
    { cmd: "kubectl get deploy web -o jsonpath='{.spec.template}' | head -c 400", what: { en: "Prototype in Kubernetes: the Pod template every replica is cloned from.", he: "Prototype ב-Kubernetes: ה-Pod template שממנו משוכפלת כל replica." } },
    { cmd: "kubectl get events -w", what: { en: "Observer live: watch the event stream that controllers react to while you scale a deployment in another terminal.", he: "Observer בלייב: צופים ב-stream שה-controllers מגיבים אליו בזמן שעושים scale ל-deployment בטרמינל אחר." } },
    { cmd: "curl -sI 'https://api.github.com/repos/kubernetes/kubernetes/issues?per_page=2' | grep -i '^link'", what: { en: "Iterator over HTTP: the Link header gives next/last page cursors — clients iterate without knowing the storage layout.", he: "Iterator מעל HTTP: ה-Link header נותן cursors לעמוד הבא/האחרון — הלקוחות עוברים בלי לדעת את מבנה האחסון." } }
  ],
  mnemonic: {
    en: "Creational = HOW it's born, Structural = WHAT it wears, Behavioral = WHO does the work. Adapter swaps the plug, Decorator adds a case, Proxy is your lawyer, Facade is the concierge.",
    he: "Creational = איך הוא נולד, Structural = מה הוא לובש, Behavioral = מי עושה את העבודה. Adapter מחליף תקע, Decorator מוסיף כיסוי, Proxy הוא עורך הדין, Facade הוא הקונסיירז'."
  },
  pitfalls: [
    { en: "Pattern-itis: AbstractSingletonProxyFactoryBean. Apply a pattern when you feel the pain it solves, not to show you know it.", he: "Pattern-itis: AbstractSingletonProxyFactoryBean. משתמשים ב-pattern כשמרגישים את הכאב שהוא פותר, לא כדי להראות שמכירים אותו." },
    { en: "Wrong decorator order: wrapping retry inside one timeout gives the whole retry loop a single budget; usually you want a per-attempt timeout inside the retry plus an overall deadline.", he: "סדר decorators שגוי: לעטוף את כל ה-retry ב-timeout אחד נותן תקציב יחיד לכל הלולאה; בדרך כלל רוצים timeout לכל ניסיון בתוך ה-retry ועוד deadline כולל." },
    { en: "ORM proxies + lazy loading in a loop = N+1 queries; one page render fires 500 SELECTs. Eager-load or write explicit queries.", he: "Proxies של ORM עם lazy loading בתוך לולאה = N+1 queries; רינדור עמוד אחד יורה 500 SELECTs. עושים eager load או queries מפורשים." },
    { en: "Observers without unsubscribe or backpressure leak memory and create fan-out storms — the in-process version of a retry storm.", he: "Observers בלי unsubscribe או backpressure מדליפים זיכרון ויוצרים סערות fan-out — הגרסה בתוך-התהליך של retry storm." }
  ],
  interview: [
    { q: { en: "Decorator vs Proxy vs Adapter — what's the difference?", he: "Decorator מול Proxy מול Adapter — מה ההבדל?" },
      a: { en: "All three wrap an object. Adapter exposes a DIFFERENT interface to make an incompatible thing fit (a SOAP client behind a REST-like port). Decorator keeps the SAME interface and adds behavior (retries, metrics, caching) and is stackable. Proxy keeps the SAME interface and controls access to the real subject (lazy creation, remote call, auth) — the caller may not know the real object doesn't exist yet.", he: "שלושתם עוטפים אובייקט. Adapter חושף interface שונה כדי להתאים משהו לא תואם (client של SOAP מאחורי port דמוי REST). Decorator שומר על אותו interface ומוסיף התנהגות (retries, metrics, caching) ואפשר לשרשר. Proxy שומר על אותו interface ושולט בגישה לאובייקט האמיתי (יצירה עצלה, קריאה מרוחקת, auth) — ה-caller אולי לא יודע שהאובייקט האמיתי עוד לא קיים." } },
    { q: { en: "Which patterns do you see inside a Kubernetes controller?", he: "אילו patterns רואים בתוך controller של Kubernetes?" },
      a: { en: "Observer (informers watch the API server and push keys to a work queue), Command (work items to reconcile, retried with backoff), State (desired vs observed status drives actions), Template Method (controller-runtime runs your Reconcile inside a fixed loop), and Iterator semantics via resourceVersion for list+watch.", he: "Observer (informers צופים ב-API server ודוחפים מפתחות ל-work queue), Command (פריטי עבודה ל-reconcile, עם retries ו-backoff), State (desired מול observed מניע פעולות), Template Method (controller-runtime מריץ את ה-Reconcile שלך בתוך לולאה קבועה), וסמנטיקה של Iterator דרך resourceVersion ב-list+watch." } },
    { q: { en: "Why use a Repository and Unit of Work if you already have an ORM?", he: "למה Repository ו-Unit of Work אם כבר יש ORM?" },
      a: { en: "The ORM IS a Unit of Work, but exposing it everywhere couples the domain to the ORM and lets anyone build arbitrary queries. A Repository gives a narrow, domain-shaped API that's testable with an in-memory fake; the UoW boundary makes 'one business operation = one transaction' explicit — which is also where the outbox row is written.", he: "ה-ORM הוא כבר Unit of Work, אבל לחשוף אותו בכל מקום מצמיד את הדומיין ל-ORM ומאפשר לכל אחד לבנות queries שרירותיים. Repository נותן API צר בצורת הדומיין, בר-בדיקה עם fake בזיכרון; גבול ה-UoW הופך את 'פעולה עסקית אחת = טרנזקציה אחת' למפורש — וזה גם המקום שבו נכתבת שורת ה-outbox." } }
  ],
  quiz: [
    { q: { en: "Express/ASP.NET middleware pipelines are an example of…", he: "pipelines של middleware ב-Express/ASP.NET הם דוגמה ל…" },
      options: [ { en: "Composite", he: "Composite" }, { en: "Chain of Responsibility", he: "Chain of Responsibility" }, { en: "Abstract Factory", he: "Abstract Factory" }, { en: "Prototype", he: "Prototype" } ],
      answer: 1, explain: { en: "Each middleware handles the request or passes it on — and can stop the chain (401, 429).", he: "כל middleware מטפל בבקשה או מעביר הלאה — ויכול לעצור את השרשרת (401, 429)." } },
    { q: { en: "A circuit breaker moving CLOSED → OPEN → HALF_OPEN is best modeled with…", he: "Circuit breaker שעובר CLOSED ← OPEN ← HALF_OPEN ממודל הכי טוב עם…" },
      options: [ { en: "State", he: "State" }, { en: "Builder", he: "Builder" }, { en: "Facade", he: "Facade" }, { en: "Iterator", he: "Iterator" } ],
      answer: 0, explain: { en: "Behavior (allow, reject, probe) depends on the current state, with explicit transitions.", he: "ההתנהגות (לאפשר, לדחות, לבדוק) תלויה במצב הנוכחי, עם מעברים מפורשים." } },
    { q: { en: "You add retries and metrics around an HTTP client without changing its interface. Pattern?", he: "מוסיפים retries ו-metrics סביב HTTP client בלי לשנות את ה-interface. איזה pattern?" },
      options: [ { en: "Adapter", he: "Adapter" }, { en: "Decorator", he: "Decorator" }, { en: "Singleton", he: "Singleton" }, { en: "Template Method", he: "Template Method" } ],
      answer: 1, explain: { en: "Same interface, added behavior, stackable — Decorator.", he: "אותו interface, התנהגות נוספת, אפשר לשרשר — Decorator." } },
    { q: { en: "An ORM entity whose related collection loads only on first access uses…", he: "Entity של ORM שהאוסף הקשור אליו נטען רק בגישה הראשונה משתמש ב…" },
      options: [ { en: "Observer", he: "Observer" }, { en: "Command", he: "Command" }, { en: "Proxy (lazy loading)", he: "Proxy (lazy loading)" }, { en: "Strategy", he: "Strategy" } ],
      answer: 2, explain: { en: "A proxy stands in for the real collection and hits the DB on first access — convenient, and the source of N+1 queries.", he: "Proxy ממלא את מקום האוסף האמיתי ופונה ל-DB בגישה הראשונה — נוח, ומקור ה-N+1 queries." } }
  ],
  related: ["pr-solid", "pr-singletons", "pr-cloud-patterns", "arch-resilience", "k8s-operators-crds"]
});

INFRA.lessons.push({
  id: "pr-singletons",
  track: "principal",
  order: 32,
  icon: "☝️",
  level: 3,
  minutes: 18,
  title: { en: "Kinds of Singletons: From a Lazy Field to a Cluster-Wide Leader", he: "סוגי Singletons: משדה עצל ועד Leader ברמת ה-cluster" },
  tldr: {
    en: "\"Exactly one\" always has a scope — per class loader, per process, per DI container, per request, per pod, per cluster — and the further out the scope, the more you need locks, leases and fencing tokens instead of a static field.",
    he: "ל\"בדיוק אחד\" תמיד יש scope — לכל class loader, לכל process, לכל DI container, לכל request, לכל pod, לכל cluster — וככל שה-scope רחב יותר, צריך יותר locks, leases ו-fencing tokens במקום שדה static."
  },
  intro: {
    en: `<p>Customers write in: each of them got three copies of the same invoice email. The code is clear, though. The scheduler is a <strong>singleton</strong>, a class written so that only one instance can exist. There is a test that proves it. What the test doesn't know is that yesterday somebody scaled the service to three pods.</p>
<p>There was exactly one scheduler, in each process. That is the idea to take from this lesson: "exactly one" always has a scope, and you should be able to say which. We'll start with one per class, go out through module, request, process and pod to a whole cluster, and see at each step which mechanism keeps the promise and what breaks it.</p>`,
    he: `<p>לקוחות כותבים: כל אחד מהם קיבל שלושה עותקים של אותו מייל חשבונית. אבל הקוד ברור. ה-scheduler הוא <strong>singleton</strong>, class שכתוב כך שיכול להיות לו רק מופע אחד. יש אפילו טסט שמוכיח את זה. מה שהטסט לא יודע הוא שאתמול מישהו הגדיל את השירות לשלושה pods.</p>
<p>היה scheduler אחד בדיוק, בכל process. זה הרעיון שכדאי לקחת מהשיעור: ל"בדיוק אחד" תמיד יש scope, ואתה צריך לדעת להגיד איזה. נתחיל מאחד לכל class, נצא החוצה דרך מודול, request, process ו-pod עד cluster שלם, ובכל צעד נראה איזה מנגנון מקיים את ההבטחה ומה שובר אותה.</p>`
  },
  analogy: {
    en: "A singleton is 'the one TV remote in the house'. Eager: the remote is on the table before anyone wakes up. Lazy: whoever wants TV first goes and finds it — fine alone, but if two kids search at the same time you end up buying two remotes (race). Double-checked locking: glance at the table, and only if it's empty lock the door and look properly. A cluster-wide singleton is 'only one person holds the car keys this weekend' — you need a key box with a sign-out sheet (a lease), and if someone's lease expired while they were still driving, the garage must reject their old key (fencing token).",
    he: "Singleton זה 'השלט היחיד בבית'. Eager: השלט כבר על השולחן לפני שמישהו קם. Lazy: מי שרוצה טלוויזיה ראשון הולך למצוא אותו — בסדר כשאתה לבד, אבל אם שני ילדים מחפשים באותו זמן קונים שני שלטים (race). Double-checked locking: מציצים על השולחן, ורק אם הוא ריק נועלים את הדלת ומחפשים ברצינות. Singleton ברמת cluster זה 'רק אחד מחזיק את מפתחות האוטו בסופ\"ש' — צריך קופסת מפתחות עם דף חתימה (lease), ואם ה-lease של מישהו פג בזמן שהוא עוד נוהג, המוסך חייב לדחות את המפתח הישן שלו (fencing token)."
  },
  sections: [
    {
      h: { en: "One per class: the classic versions in Java and C#", he: "אחד לכל class: הגרסאות הקלאסיות ב-Java וב-C#" },
      body: {
        en: `<p>Inside one process, the enemy is a second thread. Two threads ask for the instance at the same moment, both see <code>null</code>, and both create one. The known versions differ in how they prevent this, and in whether they create the object only when it's needed (lazy):</p>
<table>
<tr><th>Kind</th><th>Thread-safe?</th><th>Lazy?</th><th>Notes</th></tr>
<tr><td>Eager (static final field)</td><td>✅ (class init is locked by JVM/CLR)</td><td>❌</td><td>Simplest. Cost paid at class load even if unused.</td></tr>
<tr><td>Lazy, unsynchronized</td><td>❌</td><td>✅</td><td>Two threads can both see null → two instances.</td></tr>
<tr><td>Synchronized getter</td><td>✅</td><td>✅</td><td>Every call takes a lock — contention on hot paths.</td></tr>
<tr><td>Double-checked locking</td><td>✅ only with <code>volatile</code></td><td>✅</td><td>Lock only on first creation.</td></tr>
<tr><td>Holder idiom (init-on-demand)</td><td>✅</td><td>✅</td><td>Uses JVM class-init guarantees. Idiomatic Java.</td></tr>
<tr><td>Enum singleton</td><td>✅</td><td>❌ (on enum load)</td><td>Serialization- and reflection-proof (Effective Java).</td></tr>
<tr><td>C# <code>Lazy&lt;T&gt;</code></td><td>✅ (default mode)</td><td>✅</td><td>Idiomatic .NET.</td></tr>
</table>
<p>Here is the code of the four that are safe. The first is the one people get wrong, so read its comment before the rest:</p>
<pre>// Java — double-checked locking. WITHOUT volatile this is broken:
// another thread can see a non-null reference to a partially constructed object
// because the JIT/CPU may reorder "write fields" and "publish reference".
public final class Config {
  private static volatile Config instance;
  private Config() { /* load file */ }
  public static Config get() {
    Config c = instance;                 // 1st check, no lock (fast path)
    if (c == null) {
      synchronized (Config.class) {
        c = instance;
        if (c == null) instance = c = new Config();   // 2nd check, under lock
      }
    }
    return c;
  }
}

// Java — holder idiom: lazy + thread-safe with zero locking code
public final class Registry {
  private Registry() {}
  private static class Holder { static final Registry INSTANCE = new Registry(); }
  public static Registry get() { return Holder.INSTANCE; }   // Holder loads on first call
}

// Java — enum singleton
public enum Metrics { INSTANCE; public void inc(String k) { /* ... */ } }

// C#
public sealed class Clock {
  private static readonly Lazy&lt;Clock&gt; _i = new(() =&gt; new Clock());
  public static Clock Instance =&gt; _i.Value;
  private Clock() {}
}</pre>
<p>Why does the first need <code>volatile</code>? Building an object is not one step. The JIT or the CPU may publish the reference before the fields are written, and then a thread on the fast path gets an object that is half built. <code>volatile</code> forbids that order.</p>
<p>The other three have no such trap, because the runtime does the locking. In new code, use the holder idiom or an enum in Java, and <code>Lazy&lt;T&gt;</code> in C#. In Python and Node you often don't need a class at all.</p>`,
        he: `<p>בתוך process אחד, האויב הוא thread שני. שני threads מבקשים את המופע באותו רגע, שניהם רואים <code>null</code>, ושניהם יוצרים אחד. הגרסאות המוכרות נבדלות באיך הן מונעות את זה, ובשאלה אם האובייקט נוצר רק כשצריך אותו (lazy):</p>
<table>
<tr><th>סוג</th><th>Thread-safe?</th><th>Lazy?</th><th>הערות</th></tr>
<tr><td>Eager (שדה static final)</td><td>✅ (אתחול class נעול ע"י ה-JVM/CLR)</td><td>❌</td><td>הכי פשוט. משלמים בטעינת ה-class גם אם לא משתמשים.</td></tr>
<tr><td>Lazy בלי סנכרון</td><td>❌</td><td>✅</td><td>שני threads יכולים לראות null ← שני מופעים.</td></tr>
<tr><td>Getter מסונכרן</td><td>✅</td><td>✅</td><td>כל קריאה לוקחת lock — contention ב-hot paths.</td></tr>
<tr><td>Double-checked locking</td><td>✅ רק עם <code>volatile</code></td><td>✅</td><td>lock רק ביצירה הראשונה.</td></tr>
<tr><td>Holder idiom (init-on-demand)</td><td>✅</td><td>✅</td><td>משתמש בהבטחות אתחול ה-class של ה-JVM. Java אידיומטי.</td></tr>
<tr><td>Enum singleton</td><td>✅</td><td>❌ (בטעינת ה-enum)</td><td>חסין serialization ו-reflection (Effective Java).</td></tr>
<tr><td><code>Lazy&lt;T&gt;</code> ב-C#</td><td>✅ (במצב ברירת מחדל)</td><td>✅</td><td>.NET אידיומטי.</td></tr>
</table>
<p>הנה הקוד של ארבע הגרסאות הבטוחות. בראשונה אנשים טועים, אז קרא את ההערה שלה לפני השאר:</p>
<pre>// Java — double-checked locking. WITHOUT volatile this is broken:
// another thread can see a non-null reference to a partially constructed object
// because the JIT/CPU may reorder "write fields" and "publish reference".
public final class Config {
  private static volatile Config instance;
  private Config() { /* load file */ }
  public static Config get() {
    Config c = instance;                 // 1st check, no lock (fast path)
    if (c == null) {
      synchronized (Config.class) {
        c = instance;
        if (c == null) instance = c = new Config();   // 2nd check, under lock
      }
    }
    return c;
  }
}

// Java — holder idiom: lazy + thread-safe with zero locking code
public final class Registry {
  private Registry() {}
  private static class Holder { static final Registry INSTANCE = new Registry(); }
  public static Registry get() { return Holder.INSTANCE; }   // Holder loads on first call
}

// Java — enum singleton
public enum Metrics { INSTANCE; public void inc(String k) { /* ... */ } }

// C#
public sealed class Clock {
  private static readonly Lazy&lt;Clock&gt; _i = new(() =&gt; new Clock());
  public static Clock Instance =&gt; _i.Value;
  private Clock() {}
}</pre>
<p>למה הראשונה צריכה <code>volatile</code>? בנייה של אובייקט היא לא צעד אחד. ה-JIT או ה-CPU רשאים לפרסם את ה-reference לפני שהשדות נכתבו, ואז thread במסלול המהיר מקבל אובייקט שנבנה רק עד החצי. <code>volatile</code> אוסר על הסדר הזה.</p>
<p>בשלוש האחרות אין מלכודת כזאת, כי ה-runtime הוא שנועל. בקוד חדש השתמש ב-holder idiom או ב-enum ב-Java, וב-<code>Lazy&lt;T&gt;</code> ב-C#. ב-Python וב-Node הרבה פעמים לא צריך class בכלל.</p>`
      }
    },
    {
      h: { en: "One per module: Python and Node.js", he: "אחד לכל מודול: Python ו-Node.js" },
      body: {
        en: `<p><strong>Python</strong> runs a module once and keeps it in <code>sys.modules</code>. An object defined at the top of a module is therefore already a singleton for the process. Of the four versions here, start with the first two:</p>
<pre># db.py — module-level singleton (Pythonic)
engine = create_engine(os.environ["DATABASE_URL"], pool_size=10)

# functools.cache — lazy singleton factory
@functools.cache
def get_settings() -&gt; Settings:
    return Settings()            # built once, on first call (FastAPI's recommended style)

# __new__ — classic, rarely needed
class Registry:
    _inst = None
    def __new__(cls):
        if cls._inst is None:
            cls._inst = super().__new__(cls)
        return cls._inst

# metaclass — one instance per class that uses it
class SingletonMeta(type):
    _instances = {}
    _lock = threading.Lock()
    def __call__(cls, *a, **kw):
        with cls._lock:
            if cls not in cls._instances:
                cls._instances[cls] = super().__call__(*a, **kw)
        return cls._instances[cls]</pre>
<p>The first is simply a variable. The second creates the object on the first call and remembers it. The <code>__new__</code> and metaclass versions exist, and you'll meet them in old code, but you rarely need them.</p>
<p>The trap is <strong>fork</strong>. Gunicorn and uWSGI copy the process into workers, so each worker has its own "singleton". Worse, a DB pool created <em>before</em> the fork shares its sockets between processes, and they corrupt each other's traffic. Create pools after the fork. Multiprocessing and Celery workers have the same problem.</p>
<p><strong>Node.js</strong> also caches modules, by the <em>resolved file path</em> (<code>require.cache</code> in CommonJS, and ES modules have a cache of their own). So <code>export const pool = new Pool()</code> is a singleton, unless one of these happens:</p>
<ul>
<li><code>node_modules</code> holds two copies of a package. Different versions mean different paths, and so two "singletons". This is behind the well-known duplicate React and duplicate <code>graphql</code> errors.</li>
<li>A bundler or a micro-frontend builds separate bundles, each with its own copy.</li>
<li>Next.js reloads modules in dev mode, and creates a new Prisma client on every edit, until the database says "too many connections".</li>
<li>You run several processes (cluster module, PM2, k8s replicas). You get one per process, never one for all.</li>
</ul>
<p>The hot-reload case has a standard fix, which is to keep the client in a place that a reload doesn't touch:</p>
<pre>// Next.js / hot reload safe singleton
const g = globalThis as unknown as { prisma?: PrismaClient };
export const prisma = g.prisma ?? new PrismaClient();
if (process.env.NODE_ENV !== "production") g.prisma = prisma;</pre>
<p><code>globalThis</code> survives the reload, so the next version of the module finds the client that already exists.</p>
<p>So far the code itself made sure there is only one. In a framework, somebody else can do it for you.</p>`,
        he: `<p><strong>Python</strong> מריץ מודול פעם אחת ושומר אותו ב-<code>sys.modules</code>. לכן אובייקט שמוגדר בראש המודול הוא כבר singleton של ה-process. מבין ארבע הגרסאות כאן, התחל מהשתיים הראשונות:</p>
<pre># db.py — module-level singleton (Pythonic)
engine = create_engine(os.environ["DATABASE_URL"], pool_size=10)

# functools.cache — lazy singleton factory
@functools.cache
def get_settings() -&gt; Settings:
    return Settings()            # built once, on first call (FastAPI's recommended style)

# __new__ — classic, rarely needed
class Registry:
    _inst = None
    def __new__(cls):
        if cls._inst is None:
            cls._inst = super().__new__(cls)
        return cls._inst

# metaclass — one instance per class that uses it
class SingletonMeta(type):
    _instances = {}
    _lock = threading.Lock()
    def __call__(cls, *a, **kw):
        with cls._lock:
            if cls not in cls._instances:
                cls._instances[cls] = super().__call__(*a, **kw)
        return cls._instances[cls]</pre>
<p>הראשונה היא פשוט משתנה. השנייה יוצרת את האובייקט בקריאה הראשונה וזוכרת אותו. הגרסאות עם <code>__new__</code> ועם metaclass קיימות, ותפגוש אותן בקוד ישן, אבל כמעט אף פעם לא צריך אותן.</p>
<p>המלכודת היא <strong>fork</strong>. Gunicorn ו-uWSGI מעתיקים את ה-process ל-workers, ולכן לכל worker יש "singleton" משלו. גרוע מזה, pool של DB שנוצר <em>לפני</em> ה-fork חולק את ה-sockets שלו בין processes, והם משחיתים זה לזה את התעבורה. צור pools אחרי ה-fork. אותה בעיה קיימת ב-multiprocessing וב-workers של Celery.</p>
<p>גם <strong>Node.js</strong> שומר מודולים ב-cache, לפי <em>נתיב הקובץ שנפתר</em> (<code>require.cache</code> ב-CommonJS, ול-ES modules יש cache משלהם). לכן <code>export const pool = new Pool()</code> הוא singleton, אלא אם קורה אחד מאלה:</p>
<ul>
<li>ב-<code>node_modules</code> יש שני עותקים של חבילה. גרסאות שונות אומרות נתיבים שונים, ולכן שני "singletons". זה מה שעומד מאחורי השגיאות המוכרות של React כפול ושל <code>graphql</code> כפול.</li>
<li>bundler או micro-frontend בונים bundles נפרדים, וכל אחד עם עותק משלו.</li>
<li>Next.js טוען מודולים מחדש ב-dev, ויוצר Prisma client חדש בכל שמירה, עד שה-database אומר "too many connections".</li>
<li>אתה מריץ כמה processes (cluster module, PM2, או replicas ב-k8s). תקבל אחד לכל process, ואף פעם לא אחד לכולם.</li>
</ul>
<p>למקרה של hot reload יש פתרון מקובל: לשמור את ה-client במקום שהטעינה מחדש לא נוגעת בו:</p>
<pre>// Next.js / hot reload safe singleton
const g = globalThis as unknown as { prisma?: PrismaClient };
export const prisma = g.prisma ?? new PrismaClient();
if (process.env.NODE_ENV !== "production") g.prisma = prisma;</pre>
<p>האובייקט <code>globalThis</code> שורד את הטעינה מחדש, ולכן הגרסה הבאה של המודול מוצאת את ה-client שכבר קיים.</p>
<p>עד כאן הקוד עצמו דאג שיהיה רק אחד. ב-framework, מישהו אחר יכול לעשות את זה בשבילך.</p>`
      }
    },
    {
      h: { en: "One per request: lifetimes in a DI container", he: "אחד לכל request: ה-lifetimes ב-DI container" },
      body: {
        en: `<p>Modern code rarely writes <code>getInstance()</code>. It tells the DI container how long an object should live, and the container keeps the promise. The second column is the whole idea, "one per what":</p>
<table>
<tr><th>Lifetime</th><th>One instance per…</th><th>Use for</th><th>ASP.NET Core / NestJS</th></tr>
<tr><td>Singleton</td><td>container (≈ process)</td><td>HttpClient handlers, connection pools, caches, config, loggers</td><td><code>AddSingleton</code> / <code>Scope.DEFAULT</code></td></tr>
<tr><td>Scoped</td><td>request (or unit of work)</td><td>DbContext, current user, transaction, per-request cache</td><td><code>AddScoped</code> / <code>Scope.REQUEST</code></td></tr>
<tr><td>Transient</td><td>every resolution</td><td>Lightweight stateless helpers</td><td><code>AddTransient</code> / <code>Scope.TRANSIENT</code></td></tr>
</table>
<p>Lifetimes cause trouble when they mix. In this example a cache that lives forever asks for a <code>DbContext</code> that should live for one request. What happens to that context after the first request ends?</p>
<pre>// ❌ Captive dependency: a singleton holding a scoped DbContext
builder.Services.AddSingleton&lt;PriceCache&gt;();       // lives forever
public class PriceCache(ShopDb db) { ... }           // ShopDb is scoped -&gt; one DbContext shared by
                                                    // all requests/threads: not thread-safe, stale
// ✅ Inject IServiceScopeFactory / IDbContextFactory&lt;ShopDb&gt; and create a scope per operation.
// ASP.NET Core catches this in Development with ValidateScopes = true.</pre>
<p>It never ends. The singleton keeps it, so all the requests share one <code>DbContext</code>, which isn't thread-safe and holds old data. This is called a <strong>captive dependency</strong>. The rule that prevents it: a service may depend only on services with an <em>equal or longer</em> lifetime.</p>
<blockquote>⚠️ Production tip: the opposite mistake is also common. A <code>new HttpClient()</code> per request exhausts the sockets, because closed connections wait in TIME_WAIT. Use <code>IHttpClientFactory</code>, which keeps a shared pool of handlers.</blockquote>
<p>A container covers one process. Our invoice emails need something wider.</p>`,
        he: `<p>קוד מודרני כמעט לא כותב <code>getInstance()</code>. הוא אומר ל-DI container כמה זמן אובייקט צריך לחיות, וה-container מקיים. העמודה השנייה היא כל הרעיון, "אחד לכל מה":</p>
<table>
<tr><th>Lifetime</th><th>מופע אחד לכל…</th><th>מתאים ל</th><th>ASP.NET Core / NestJS</th></tr>
<tr><td>Singleton</td><td>container (≈ process)</td><td>HttpClient handlers, connection pools, caches, config, loggers</td><td><code>AddSingleton</code> / <code>Scope.DEFAULT</code></td></tr>
<tr><td>Scoped</td><td>request (או unit of work)</td><td>DbContext, המשתמש הנוכחי, טרנזקציה, cache לכל request</td><td><code>AddScoped</code> / <code>Scope.REQUEST</code></td></tr>
<tr><td>Transient</td><td>כל resolve</td><td>helpers קלים וחסרי state</td><td><code>AddTransient</code> / <code>Scope.TRANSIENT</code></td></tr>
</table>
<p>הצרות מתחילות כשמערבבים lifetimes. בדוגמה הזאת, cache שחי לנצח מבקש <code>DbContext</code> שאמור לחיות לאורך request אחד. מה קורה ל-context הזה אחרי שה-request הראשון נגמר?</p>
<pre>// ❌ Captive dependency: a singleton holding a scoped DbContext
builder.Services.AddSingleton&lt;PriceCache&gt;();       // lives forever
public class PriceCache(ShopDb db) { ... }           // ShopDb is scoped -&gt; one DbContext shared by
                                                    // all requests/threads: not thread-safe, stale
// ✅ Inject IServiceScopeFactory / IDbContextFactory&lt;ShopDb&gt; and create a scope per operation.
// ASP.NET Core catches this in Development with ValidateScopes = true.</pre>
<p>הוא לא נגמר אף פעם. ה-singleton מחזיק אותו, ולכן כל ה-requests חולקים <code>DbContext</code> אחד, שהוא לא thread-safe ומחזיק נתונים ישנים. לזה קוראים <strong>captive dependency</strong>. הכלל שמונע את זה: service יכול להיות תלוי רק ב-services עם lifetime <em>שווה או ארוך יותר</em>.</p>
<blockquote>⚠️ טיפ לפרודקשן: גם הטעות ההפוכה נפוצה. <code>new HttpClient()</code> בכל request מכלה את ה-sockets, כי חיבורים שנסגרו מחכים במצב TIME_WAIT. השתמש ב-<code>IHttpClientFactory</code>, ששומר pool משותף של handlers.</blockquote>
<p>container מכסה process אחד. מיילי החשבוניות שלנו צריכים משהו רחב יותר.</p>`
      }
    },
    {
      h: { en: "One per cluster: leases, locks and fencing tokens", he: "אחד לכל cluster: leases, locks ו-fencing tokens" },
      body: {
        en: `<p>With 3 replicas, the "singleton" scheduler runs three times. No static field can fix that, because the pods share no memory. There are four ways out, from the simplest:</p>
<ul>
<li><strong>Take it out of the replicas.</strong> Use a k8s <code>CronJob</code> with <code>concurrencyPolicy: Forbid</code>, so runs don't overlap, or a separate Deployment with <code>replicas: 1</code> and <code>strategy: Recreate</code>. Even <code>replicas: 1</code> is <em>not</em> a guarantee: when a node is cut off from the network, its pod may still run while a new one starts.</li>
<li><strong>Elect a leader.</strong> All the replicas run, one holds a lease and works, and the others wait. Kubernetes has a <code>Lease</code> object in <code>coordination.k8s.io/v1</code>, used by kube-controller-manager and by operators built on controller-runtime. etcd and Consul sessions and ZooKeeper ephemeral nodes do the same.</li>
<li><strong>Lock each job.</strong> Redis <code>SET lock:report &lt;token&gt; NX PX 30000</code>, Postgres advisory locks (<code>pg_try_advisory_lock</code>), or DynamoDB conditional writes.</li>
<li><strong>Make the work idempotent</strong>, so that a duplicate does no harm. Do this in any case.</li>
</ul>
<p>For nightly invoices the first way is enough. The line that matters is <code>concurrencyPolicy</code>:</p>
<pre>apiVersion: batch/v1
kind: CronJob
metadata: { name: nightly-invoices }
spec:
  schedule: "0 2 * * *"
  concurrencyPolicy: Forbid        # skip a run if the previous one is still going
  startingDeadlineSeconds: 300
  jobTemplate:
    spec:
      backoffLimit: 2
      template:
        spec:
          restartPolicy: OnFailure
          containers: [{ name: job, image: billing:1.42, args: ["invoices", "--date=yesterday"] }]</pre>
<p>For a leader there is one more danger, and it surprises people. A lease has an expiry. The holder can freeze past it, because of a long GC pause or a frozen VM. A new leader takes over, and then the old one wakes up, still sure that it's in charge. A lock alone can't prevent this. The answer is a <strong>fencing token</strong>, a number that grows with every lease. Follow the numbers:</p>
<pre>leader A gets lease, token=33 ... GC pause 40s ... lease expires
leader B gets lease, token=34 -&gt; writes(token=34) OK
A wakes up               -&gt; writes(token=33) REJECTED (33 &lt; 34)</pre>
<p>The storage remembers the highest token it has seen, 34, and refuses 33. Notice who enforces it: the system that receives the write, not the leader.</p>
<blockquote>💡 Real world: this is Martin Kleppmann's critique of Redlock. A Redis lock without fencing is fine for <em>efficiency</em> (not doing the work twice), but not for <em>correctness</em> (never corrupting data). For correctness use a consensus store (etcd or ZooKeeper) with fencing, or make the write itself conditional (<code>UPDATE ... WHERE version = 7</code>).</blockquote>
<p>We can build "one" at any scope now. Should we?</p>`,
        he: `<p>עם 3 replicas, ה-scheduler שהוא "singleton" רץ שלוש פעמים. שום שדה static לא יתקן את זה, כי ל-pods אין זיכרון משותף. יש ארבע דרכים החוצה, מהפשוטה ביותר:</p>
<ul>
<li><strong>הוצא את זה מה-replicas.</strong> השתמש ב-<code>CronJob</code> של k8s עם <code>concurrencyPolicy: Forbid</code>, כדי שריצות לא יחפפו, או ב-Deployment נפרד עם <code>replicas: 1</code> ו-<code>strategy: Recreate</code>. גם <code>replicas: 1</code> הוא <em>לא</em> הבטחה: כש-node מנותק מהרשת, ה-pod שלו אולי עדיין רץ בזמן שחדש עולה.</li>
<li><strong>בחר leader.</strong> כל ה-replicas רצים, אחד מחזיק lease ועובד, והאחרים מחכים. ב-Kubernetes יש אובייקט <code>Lease</code> ב-<code>coordination.k8s.io/v1</code>, שבו משתמשים kube-controller-manager ו-operators שבנויים על controller-runtime. אותו דבר עושים sessions של etcd ושל Consul ו-ephemeral nodes של ZooKeeper.</li>
<li><strong>נעל כל job.</strong> אפשר עם <code>SET lock:report &lt;token&gt; NX PX 30000</code> ב-Redis, עם advisory locks ב-Postgres (<code>pg_try_advisory_lock</code>), או עם conditional writes ב-DynamoDB.</li>
<li><strong>הפוך את העבודה לאידמפוטנטית</strong>, כך שכפילות לא מזיקה. את זה עשה בכל מקרה.</li>
</ul>
<p>לחשבוניות ליליות מספיקה הדרך הראשונה. השורה החשובה היא <code>concurrencyPolicy</code>:</p>
<pre>apiVersion: batch/v1
kind: CronJob
metadata: { name: nightly-invoices }
spec:
  schedule: "0 2 * * *"
  concurrencyPolicy: Forbid        # skip a run if the previous one is still going
  startingDeadlineSeconds: 300
  jobTemplate:
    spec:
      backoffLimit: 2
      template:
        spec:
          restartPolicy: OnFailure
          containers: [{ name: job, image: billing:1.42, args: ["invoices", "--date=yesterday"] }]</pre>
<p>ל-leader יש סכנה נוספת, והיא מפתיעה אנשים. ל-lease יש תפוגה. המחזיק יכול לקפוא מעבר אליה, בגלל GC pause ארוך או VM שהוקפא. leader חדש לוקח פיקוד, ואז הישן מתעורר, עדיין בטוח שהוא האחראי. lock לבדו לא יכול למנוע את זה. התשובה היא <strong>fencing token</strong>, מספר שגדל עם כל lease. עקוב אחרי המספרים:</p>
<pre>leader A gets lease, token=33 ... GC pause 40s ... lease expires
leader B gets lease, token=34 -&gt; writes(token=34) OK
A wakes up               -&gt; writes(token=33) REJECTED (33 &lt; 34)</pre>
<p>האחסון זוכר את ה-token הגבוה ביותר שראה, 34, ומסרב ל-33. שים לב מי אוכף: המערכת שמקבלת את הכתיבה, ולא ה-leader.</p>
<blockquote>💡 מהשטח: זו הביקורת של Martin Kleppmann על Redlock. lock ב-Redis בלי fencing מספיק בשביל <em>יעילות</em> (לא לעשות את העבודה פעמיים), אבל לא בשביל <em>נכונות</em> (לעולם לא להשחית נתונים). בשביל נכונות השתמש ב-consensus store (etcd או ZooKeeper) עם fencing, או הפוך את הכתיבה עצמה למותנית (<code>UPDATE ... WHERE version = 7</code>).</blockquote>
<p>עכשיו אנחנו יודעים לבנות "אחד" בכל scope. האם כדאי?</p>`
      }
    },
    {
      h: { en: "One instance is fine, a global is the problem", he: "מופע אחד זה בסדר, הבעיה היא הגישה הגלובלית" },
      body: {
        en: `<p>Singletons have a bad name, and there are four reasons for it:</p>
<ul>
<li><strong>Hidden dependencies:</strong> a <code>Config.get()</code> deep inside a function doesn't appear in its signature.</li>
<li><strong>Painful tests:</strong> tests share state, fail depending on their order, can't run in parallel, and can't swap in a fake without monkey-patching.</li>
<li><strong>Concurrency:</strong> a singleton that can change is a variable shared by every thread.</li>
<li><strong>Lifecycle:</strong> it's hard to reset, to reload its config, or to close cleanly on shutdown.</li>
</ul>
<p>Still, sometimes one instance is exactly right: a <strong>connection pool</strong> (one per process per DB), <strong>HTTP client handlers</strong>, <strong>loggers and metrics registries</strong>, <strong>immutable config</strong>, and <strong>expensive caches</strong> such as compiled regexes or an ML model. A model takes 4 GB, and you don't want two.</p>
<p>Look again at the four reasons. None is about the number of instances. They are all about reaching the instance through a global. So create it once in the <strong>composition root</strong> (<code>main</code> or the DI container) and pass it in. Compare the two signatures:</p>
<pre># ❌ Hidden global
def send_invoice(inv):
    Mailer.instance().send(inv.email, render(inv))

# ✅ Same single instance, made explicit
def send_invoice(inv, mailer: Mailer):
    mailer.send(inv.email, render(inv))

# main.py (composition root)
mailer = SmtpMailer(host=cfg.smtp_host)      # created once
app = build_app(mailer=mailer)</pre>
<p>There is still one mailer. But now the function says that it needs one, and a test can pass a fake.</p>
<p>Back to the customers with three invoices. The class kept its promise, one per process, and nobody had asked for one per cluster. Move the job to a CronJob, and add a unique constraint so a duplicate run sends nothing. The question to take into every review is "one per <em>what</em>?" To go deeper into work that is safe to repeat, read <a href="#/lesson/pr-idempotency">idempotency</a>. To see how a cluster agrees on a single leader, read <a href="#/lesson/staff-consensus-consistency">consensus and consistency</a>.</p>`,
        he: `<p>ל-singletons יש שם רע, ויש לזה ארבע סיבות:</p>
<ul>
<li><strong>תלויות מוסתרות:</strong> <code>Config.get()</code> עמוק בתוך פונקציה לא מופיע בחתימה שלה.</li>
<li><strong>טסטים כואבים:</strong> הטסטים חולקים state, נכשלים לפי הסדר שבו הם רצים, לא יכולים לרוץ במקביל, ואי אפשר להחליף ל-fake בלי monkey-patching.</li>
<li><strong>מקביליות:</strong> singleton שיכול להשתנות הוא משתנה שכל ה-threads חולקים.</li>
<li><strong>מחזור חיים:</strong> קשה לאפס אותו, לטעון לו config מחדש או לסגור אותו נקי ב-shutdown.</li>
</ul>
<p>ובכל זאת, לפעמים מופע אחד הוא בדיוק הדבר הנכון: <strong>connection pool</strong> (אחד לכל process לכל DB), <strong>HTTP client handlers</strong>, <strong>loggers ו-registries של metrics</strong>, <strong>config שלא משתנה</strong>, ו-<strong>caches יקרים</strong> כמו regexes מקומפלים או מודל ML. מודל תופס 4 GB, ואתה לא רוצה שניים.</p>
<p>הסתכל שוב על ארבע הסיבות. אף אחת מהן לא עוסקת במספר המופעים. כולן עוסקות בזה שמגיעים למופע דרך משהו גלובלי. לכן צור אותו פעם אחת ב-<strong>composition root</strong> (<code>main</code> או ה-DI container) והעבר אותו פנימה. השווה בין שתי החתימות:</p>
<pre># ❌ Hidden global
def send_invoice(inv):
    Mailer.instance().send(inv.email, render(inv))

# ✅ Same single instance, made explicit
def send_invoice(inv, mailer: Mailer):
    mailer.send(inv.email, render(inv))

# main.py (composition root)
mailer = SmtpMailer(host=cfg.smtp_host)      # created once
app = build_app(mailer=mailer)</pre>
<p>עדיין יש mailer אחד. אבל עכשיו הפונקציה אומרת שהיא צריכה אותו, וטסט יכול להעביר fake.</p>
<p>נחזור ללקוחות עם שלוש החשבוניות. ה-class קיים את ההבטחה שלו, אחד לכל process, ואף אחד לא ביקש אחד לכל cluster. העבר את ה-job ל-CronJob, והוסף unique constraint כדי שריצה כפולה לא תשלח כלום. השאלה שכדאי לקחת לכל review היא "אחד לכל <em>מה</em>?" כדי להעמיק בעבודה שבטוח לחזור עליה, קרא את השיעור על <a href="#/lesson/pr-idempotency">אידמפוטנטיות</a>. כדי לראות איך cluster מסכים על leader אחד, קרא את השיעור על <a href="#/lesson/staff-consensus-consistency">consensus ו-consistency</a>.</p>`
      }
    }
  ],
  diagram: `"Exactly one" — per WHAT?

  scope                      mechanism                         breaks when...
  -------------------------  --------------------------------  ---------------------------------
  class loader / module      static field, holder, enum,       2 copies of the package,
                             sys.modules, require.cache        hot reload, multiple bundles
  DI container               AddSingleton / Scope.DEFAULT      captive scoped dependency
  request                    AddScoped / Scope.REQUEST         background threads outliving req
  process                    module global                     fork (gunicorn), cluster module
  pod / deployment           replicas: 1 + Recreate            node partition -> 2 running
  cluster                    Lease / etcd / ZK + fencing token GC pause past lease w/o fencing

  Lease timeline:  A[token 33]----pause----X     B[token 34]---- writes OK
                                          A wakes: write(33) -> REJECTED`,
  handsOn: [
    { cmd: "kubectl get lease -n kube-system", what: { en: "See real cluster-wide singletons: kube-controller-manager and kube-scheduler hold Leases; HOLDER shows the current leader.", he: "רואים singletons אמיתיים ברמת cluster: kube-controller-manager ו-kube-scheduler מחזיקים Leases; HOLDER מראה את ה-leader הנוכחי." } },
    { cmd: "python -c \"import threading,time\nclass S:\n  inst=None\n  @classmethod\n  def get(c):\n    if c.inst is None:\n      time.sleep(0.01); c.inst=object()\n    return c.inst\nr=set()\nts=[threading.Thread(target=lambda: r.add(id(S.get()))) for _ in range(8)]\n[t.start() for t in ts]; [t.join() for t in ts]; print('instances:', len(r))\"", what: { en: "Reproduce the lazy-singleton race: 8 threads, no lock → you'll usually get several 'singletons'. Add a threading.Lock and it drops to 1.", he: "משחזרים את ה-race של lazy singleton: 8 threads בלי lock ← בדרך כלל יוצאים כמה 'singletons'. מוסיפים threading.Lock ויורד ל-1." } },
    { cmd: "redis-cli SET lock:nightly-report $(hostname) NX PX 30000", what: { en: "Acquire a simple distributed lock: OK means you got it, (nil) means someone else holds it. Expires after 30 s if the holder dies.", he: "תופסים distributed lock פשוט: OK — הוא שלך, (nil) — מישהו אחר מחזיק. פג אחרי 30 שניות אם המחזיק מת." } },
    { cmd: "npm ls react", what: { en: "Find duplicate package copies — each copy is its own module-cache 'singleton' (the root cause of 'Invalid hook call' and instanceof bugs).", he: "מוצאים עותקים כפולים של חבילה — כל עותק הוא 'singleton' נפרד ב-module cache (שורש הבעיה של 'Invalid hook call' ובאגים של instanceof)." } }
  ],
  mnemonic: {
    en: "Always ask 'one per WHAT?' — class, container, request, process, pod, cluster. Volatile for DCL, holder for Java, Lazy&lt;T&gt; for C#, module for Python, globalThis for hot reload, Lease + fencing for the cluster.",
    he: "תמיד לשאול 'אחד לכל מה?' — class, container, request, process, pod, cluster. volatile ל-DCL, holder ל-Java, Lazy&lt;T&gt; ל-C#, מודול לפייתון, globalThis ל-hot reload, Lease + fencing ל-cluster."
  },
  pitfalls: [
    { en: "Double-checked locking without volatile (Java) — compiles, passes tests, and very rarely hands out a half-built object in production.", he: "Double-checked locking בלי volatile (Java) — מתקמפל, עובר טסטים, ולעתים נדירות מאוד מחלק אובייקט חצי-בנוי בפרודקשן." },
    { en: "Assuming replicas: 1 means 'exactly one' — rolling updates (maxSurge) and node partitions both create overlap. Use Recreate, leader election or idempotency.", he: "להניח ש-replicas: 1 אומר 'בדיוק אחד' — rolling updates (maxSurge) ו-partitions של nodes יוצרים חפיפה. משתמשים ב-Recreate, leader election או אידמפוטנטיות." },
    { en: "Creating DB pools at import time in a pre-fork server (gunicorn --preload): workers share sockets and corrupt each other's protocol streams.", he: "ליצור pools של DB בזמן import בשרת pre-fork (gunicorn --preload): ה-workers חולקים sockets ומשחיתים אחד לשני את ה-protocol." },
    { en: "Captive dependency: a singleton capturing a scoped DbContext → cross-request data leaks and threading exceptions.", he: "Captive dependency: singleton שתופס DbContext שהוא scoped ← דליפת נתונים בין requests ו-exceptions של threading." }
  ],
  interview: [
    { q: { en: "Why does double-checked locking need volatile in Java?", he: "למה double-checked locking צריך volatile ב-Java?" },
      a: { en: "Object construction isn't atomic: allocate, initialize fields, publish the reference. Without a happens-before edge, the JIT/CPU may publish the reference before the fields are written, so a thread on the fast path (no lock) sees non-null and uses a partially constructed object. volatile (Java 5+ memory model) forbids that reordering and makes the write visible. Simpler alternatives: holder idiom or enum.", he: "בניית אובייקט אינה אטומית: הקצאה, אתחול שדות, פרסום ה-reference. בלי קשר happens-before, ה-JIT/CPU יכולים לפרסם את ה-reference לפני שהשדות נכתבו, ו-thread במסלול המהיר (בלי lock) רואה non-null ומשתמש באובייקט חצי-בנוי. volatile (מודל הזיכרון של Java 5+) אוסר את הסידור מחדש הזה ומבטיח נראות. חלופות פשוטות: holder idiom או enum." } },
    { q: { en: "How do you ensure a scheduled job runs exactly once across 5 replicas?", he: "איך מבטיחים ש-job מתוזמן ירוץ פעם אחת בדיוק על פני 5 replicas?" },
      a: { en: "You can't get true exactly-once execution; you get at-most-one-at-a-time plus idempotent effects. Options: move it to a k8s CronJob with concurrencyPolicy Forbid; or leader election via a Lease so only the leader schedules; or a per-run lock (Postgres advisory lock / Redis SET NX PX) keyed by job+date. Then make the job idempotent (unique constraint on invoice_date+customer, upserts) so a duplicate run after a lease expiry is harmless; use fencing tokens if a stale leader could corrupt data.", he: "אי אפשר לקבל exactly-once אמיתי בביצוע; מקבלים לכל היותר אחד בכל רגע + השפעות אידמפוטנטיות. אפשרויות: להעביר ל-CronJob ב-k8s עם concurrencyPolicy Forbid; או leader election דרך Lease כך שרק ה-leader מתזמן; או lock לכל ריצה (advisory lock ב-Postgres / SET NX PX ב-Redis) לפי job+תאריך. ואז להפוך את ה-job לאידמפוטנטי (unique constraint על invoice_date+customer, upserts) כך שריצה כפולה אחרי פקיעת lease לא מזיקה; fencing tokens אם leader ישן יכול להשחית נתונים." } },
    { q: { en: "Are singletons an anti-pattern?", he: "האם singletons הם anti-pattern?" },
      a: { en: "The global access point is; the single instance often isn't. One pool, one logger, one loaded model per process are correct. The problem is reaching them via static getters — hidden dependencies, shared mutable state, untestable. Create the one instance in the composition root and inject it (or use the DI container's singleton lifetime).", he: "נקודת הגישה הגלובלית — כן; המופע היחיד — לרוב לא. pool אחד, logger אחד, מודל טעון אחד לכל process — זה נכון. הבעיה היא להגיע אליהם דרך getters סטטיים — תלויות מוסתרות, state משותף שניתן לשינוי, לא בר-בדיקה. יוצרים את המופע היחיד ב-composition root ומזריקים אותו (או משתמשים ב-singleton lifetime של ה-DI container)." } }
  ],
  quiz: [
    { q: { en: "Which Java singleton is lazy AND thread-safe without any explicit locking code?", he: "איזה singleton ב-Java הוא גם lazy וגם thread-safe בלי שום קוד נעילה מפורש?" },
      options: [ { en: "Unsynchronized lazy getter", he: "Getter עצל בלי סנכרון" }, { en: "Initialization-on-demand holder", he: "Initialization-on-demand holder" }, { en: "Double-checked locking without volatile", he: "Double-checked locking בלי volatile" }, { en: "Public static mutable field", he: "שדה static ציבורי שניתן לשינוי" } ],
      answer: 1, explain: { en: "The nested Holder class is loaded on first access, and the JVM guarantees class initialization is thread-safe.", he: "ה-class המקונן Holder נטען בגישה הראשונה, וה-JVM מבטיח שאתחול class הוא thread-safe." } },
    { q: { en: "An ASP.NET Core singleton takes a scoped DbContext in its constructor. Result?", he: "Singleton ב-ASP.NET Core מקבל DbContext שהוא scoped ב-constructor. התוצאה?" },
      options: [ { en: "Works fine, DI handles it", he: "עובד מצוין, ה-DI מטפל בזה" }, { en: "Captive dependency: one DbContext shared across all requests and threads", he: "Captive dependency: DbContext אחד משותף לכל ה-requests וה-threads" }, { en: "A new DbContext per request", he: "DbContext חדש לכל request" }, { en: "Compile error", he: "שגיאת קומפילציה" } ],
      answer: 1, explain: { en: "The singleton lives forever, so the scoped object it captured does too — not thread-safe, stale tracking. Use a scope/context factory.", he: "ה-singleton חי לנצח, אז גם האובייקט ה-scoped שהוא תפס — לא thread-safe, tracking מעופש. משתמשים ב-scope/context factory." } },
    { q: { en: "What does a fencing token protect against?", he: "מפני מה fencing token מגן?" },
      options: [ { en: "Two threads creating two instances", he: "שני threads שיוצרים שני מופעים" }, { en: "A stale leader (paused past its lease) writing after a new leader took over", he: "Leader ישן (שנעצר מעבר ל-lease) שכותב אחרי ש-leader חדש לקח פיקוד" }, { en: "Network packet loss", he: "אובדן packets ברשת" }, { en: "Memory leaks", he: "דליפות זיכרון" } ],
      answer: 1, explain: { en: "The storage rejects writes with a token lower than the highest seen, so the old leader's late writes are refused.", he: "האחסון דוחה כתיבות עם token נמוך מהגבוה ביותר שנראה, אז הכתיבות המאוחרות של ה-leader הישן נדחות." } },
    { q: { en: "Your Node app has two versions of the same library in node_modules, each exporting a singleton client. You get…", he: "באפליקציית Node יש שתי גרסאות של אותה ספרייה ב-node_modules, כל אחת מייצאת client singleton. מקבלים…" },
      options: [ { en: "One shared instance", he: "מופע משותף אחד" }, { en: "Two separate instances — module cache is keyed by resolved path", he: "שני מופעים נפרדים — ה-module cache ממופתח לפי הנתיב שנפתר" }, { en: "A startup crash", he: "קריסה בעלייה" }, { en: "Node merges them automatically", he: "Node מאחד אותם אוטומטית" } ],
      answer: 1, explain: { en: "Different paths → different cache entries → two 'singletons'. Dedupe dependencies (npm dedupe, peerDependencies).", he: "נתיבים שונים ← רשומות cache שונות ← שני 'singletons'. עושים dedupe לתלויות (npm dedupe, peerDependencies)." } }
  ],
  related: ["pr-design-patterns", "pr-concurrency-parallelism", "pr-clusters", "pr-idempotency", "staff-consensus-consistency"]
});

INFRA.lessons.push({
  id: "pr-cloud-patterns",
  track: "principal",
  order: 33,
  icon: "🏛️",
  level: 3,
  minutes: 22,
  title: { en: "Cloud & Architecture Design Patterns: The Distributed-Systems Toolbox", he: "Design Patterns של ענן וארכיטקטורה: ארגז הכלים של מערכות מבוזרות" },
  tldr: {
    en: "GoF patterns organize classes; cloud patterns organize services: sidecars and ambassadors for cross-cutting concerns, strangler fig and anti-corruption layers for migrations, CQRS/sagas/outbox for data across services, and retry/circuit breaker/bulkhead/throttling for surviving failure.",
    he: "Patterns של GoF מארגנים classes; patterns של ענן מארגנים services: sidecars ו-ambassadors ל-cross-cutting concerns, strangler fig ו-anti-corruption layers למיגרציות, CQRS/sagas/outbox לנתונים בין services, ו-retry/circuit breaker/bulkhead/throttling כדי לשרוד כשלים."
  },
  intro: {
    en: `<p>You inherit an online shop. Its heart is a ten-year-old monolith that nobody dares to touch, with a few new services around it, and a list of complaints. Every team writes its own retry code. Video uploads choke the API servers. Orders are sometimes saved without the event that should follow them. And when the recommendations service is slow, payments go down with it.</p>
<p>None of these problems is new, and each has a known answer with a name. Design patterns for classes were collected in the nineties. This lesson is about their relatives, the patterns that connect <em>services</em>. We'll walk through the shop in five steps, from the edge to the migration, the data, the messages and the failures, and end with a table that takes you from a problem to a pattern.</p>`,
    he: `<p>קיבלת בירושה חנות אונליין. בלב שלה נמצא מונוליט בן עשר שאף אחד לא מעז לגעת בו, מסביבו כמה services חדשים, ורשימה של תלונות. כל צוות כותב קוד retry משלו. העלאות וידאו חונקות את שרתי ה-API. לפעמים הזמנה נשמרת בלי ה-event שאמור לבוא אחריה. וכשה-service של ההמלצות איטי, התשלומים נופלים איתו.</p>
<p>אף אחת מהבעיות האלה לא חדשה, ולכל אחת יש תשובה מוכרת עם שם. ה-design patterns של classes נאספו בשנות התשעים. השיעור הזה עוסק בקרובים שלהם, ה-patterns שמחברים <em>services</em>. נעבור על החנות בחמישה צעדים, מהקצה אל המיגרציה, הנתונים, ההודעות והכשלים, ונסיים בטבלה שלוקחת אותך מבעיה ל-pattern.</p>`
  },
  analogy: {
    en: "Think of a city. A sidecar is the motorcycle sidecar: a passenger bolted onto every vehicle doing the navigation and radio. A strangler fig is building a new highway next to the old road, moving traffic lane by lane, and only then demolishing the old road. A bulkhead is a ship's watertight compartments: one flooded room doesn't sink the ship. A valet key is the car key that only opens the door and starts the engine — not the trunk or glovebox — and only for tonight.",
    he: "תחשוב על עיר. Sidecar זה סירת צד של אופנוע: נוסע שמוברג לכל רכב ועושה ניווט וקשר. Strangler fig זה לבנות כביש מהיר חדש ליד הכביש הישן, להעביר תנועה נתיב אחרי נתיב, ורק אז להרוס את הישן. Bulkhead זה תאים אטומים במים בספינה: חדר אחד שמוצף לא מטביע את הספינה. Valet key זה מפתח הוולט שפותח רק את הדלת ומניע — לא את תא המטען ולא את תא הכפפות — ורק להערב."
  },
  sections: [
    {
      h: { en: "At the edge: sidecar, ambassador, gateway", he: "בקצה: sidecar, ambassador, gateway" },
      body: {
        en: `<p>The first complaint is repeated work. Every service needs TLS, metrics, log shipping and retries, in every language the company uses. The answer is to move that work out of the application, either next to it or in front of it:</p>
<ul>
<li><strong>Sidecar:</strong> a helper container in the same Pod, which shares its network and volumes. Envoy (in Istio), Fluent Bit, the Vault Agent injector and the Cloud SQL Auth Proxy work this way.</li>
<li><strong>Ambassador:</strong> a sidecar for <em>outbound</em> traffic, like a diplomat who speaks the foreign language for you. The app calls <code>localhost:6379</code>, and the ambassador (twemproxy or Envoy for Redis) deals with sharding, retries, TLS and finding the real backend.</li>
<li><strong>Adapter:</strong> a sidecar that turns the app's <em>output</em> into a standard, such as a Prometheus exporter beside a legacy app, or a log-format converter.</li>
<li><strong>Gateway:</strong> stands in front of all the services and does three jobs. <em>Offloading</em> takes TLS, auth, rate limits and WAF. <em>Routing</em> sends <code>/api/orders</code> to service A. <em>Aggregation</em> turns one client call into 3 and merges the answers. Kong, Envoy Gateway, AWS API Gateway, Apigee.</li>
<li><strong>Backends for Frontends (BFF):</strong> one backend per client type (mobile, web, partner) that shapes the data for that UI. Netflix and SoundCloud have such APIs per device, and a GraphQL layer for the web app is another example.</li>
</ul>
<p>Here is a Pod with two sidecars. Notice how little the <code>app</code> container has to know:</p>
<pre>apiVersion: v1
kind: Pod
metadata: { name: orders }
spec:
  containers:
  - name: app                     # business logic only, talks to localhost
    image: orders:3.1
    volumeMounts: [{ name: logs, mountPath: /var/log/app }]
  - name: envoy                   # sidecar: mTLS, retries, metrics (ambassador for outbound)
    image: envoyproxy/envoy:v1.31
  - name: log-shipper             # sidecar: tails /var/log/app, ships to Loki
    image: fluent/fluent-bit:3.1
    volumeMounts: [{ name: logs, mountPath: /var/log/app }]
  volumes: [{ name: logs, emptyDir: {} }]</pre>
<p>The app talks to <code>localhost</code> and writes to a file. Envoy adds mTLS, retries and metrics, and Fluent Bit reads the shared volume and ships the logs. The platform team can upgrade both without touching the application code.</p>
<blockquote>⚠️ Production tip: sidecars cost CPU and RAM in every Pod (×1000 pods), add a hop of latency, and complicate the order of startup and shutdown. Use native sidecars for the last one: <code>initContainers</code> with <code>restartPolicy: Always</code>, k8s 1.29+. Ambient and eBPF meshes exist precisely to remove the per-pod sidecar.</blockquote>
<p>The new services are tidy now. What about the monolith?</p>`,
        he: `<p>התלונה הראשונה היא עבודה כפולה. כל service צריך TLS, metrics, שליחת logs ו-retries, בכל שפה שיש בחברה. התשובה היא להוציא את העבודה הזאת מהאפליקציה, או לידה או לפניה:</p>
<ul>
<li><strong>Sidecar:</strong> container עזר באותו Pod, שחולק איתו רשת ו-volumes. ככה עובדים Envoy (ב-Istio), Fluent Bit, ה-Vault Agent injector ו-Cloud SQL Auth Proxy.</li>
<li><strong>Ambassador:</strong> sidecar לתעבורה <em>יוצאת</em>, כמו דיפלומט שמדבר בשבילך את השפה הזרה. האפליקציה קוראת ל-<code>localhost:6379</code>, וה-ambassador (למשל twemproxy או Envoy מול Redis) מטפל ב-sharding, ב-retries, ב-TLS ובמציאת ה-backend האמיתי.</li>
<li><strong>Adapter:</strong> sidecar שהופך את <em>הפלט</em> של האפליקציה לפורמט תקני, למשל Prometheus exporter ליד אפליקציה ישנה, או ממיר של פורמט logs.</li>
<li><strong>Gateway:</strong> עומד לפני כל ה-services ועושה שלוש עבודות. <em>Offloading</em> לוקח על עצמו TLS, auth, rate limits ו-WAF. <em>Routing</em> שולח את <code>/api/orders</code> ל-service A. <em>Aggregation</em> הופך קריאה אחת של הלקוח ל-3 וממזג את התשובות. כאלה הם Kong, Envoy Gateway, AWS API Gateway ו-Apigee.</li>
<li><strong>Backends for Frontends (BFF):</strong> backend לכל סוג לקוח (מובייל, ווב, שותפים) שמעצב את הנתונים ל-UI הזה. ל-Netflix ול-SoundCloud יש APIs כאלה לכל מכשיר, ושכבת GraphQL לאפליקציית הווב היא דוגמה נוספת.</li>
</ul>
<p>הנה Pod עם שני sidecars. שים לב כמה מעט ה-container בשם <code>app</code> צריך לדעת:</p>
<pre>apiVersion: v1
kind: Pod
metadata: { name: orders }
spec:
  containers:
  - name: app                     # business logic only, talks to localhost
    image: orders:3.1
    volumeMounts: [{ name: logs, mountPath: /var/log/app }]
  - name: envoy                   # sidecar: mTLS, retries, metrics (ambassador for outbound)
    image: envoyproxy/envoy:v1.31
  - name: log-shipper             # sidecar: tails /var/log/app, ships to Loki
    image: fluent/fluent-bit:3.1
    volumeMounts: [{ name: logs, mountPath: /var/log/app }]
  volumes: [{ name: logs, emptyDir: {} }]</pre>
<p>האפליקציה מדברת עם <code>localhost</code> וכותבת לקובץ. Envoy מוסיף mTLS, retries ו-metrics, ו-Fluent Bit קורא את ה-volume המשותף ושולח את ה-logs. צוות הפלטפורמה יכול לשדרג את שניהם בלי לגעת בקוד האפליקציה.</p>
<blockquote>⚠️ טיפ לפרודקשן: sidecars עולים CPU ו-RAM בכל Pod (×1000 pods), מוסיפים hop של latency, ומסבכים את סדר העלייה והכיבוי. לבעיה האחרונה השתמש ב-native sidecars: <code>initContainers</code> עם <code>restartPolicy: Always</code>, החל מ-k8s 1.29. ה-meshes מסוג ambient ו-eBPF קיימים בדיוק כדי להיפטר מה-sidecar שבכל pod.</blockquote>
<p>ה-services החדשים מסודרים. ומה עם המונוליט?</p>`
      }
    },
    {
      h: { en: "Replacing the monolith, one route at a time", he: "להחליף את המונוליט, נתיב אחרי נתיב" },
      body: {
        en: `<p>The tempting plan is to rewrite everything and switch over in one night. The classic big-bang rewrite takes 2 years and fails. The <strong>strangler fig</strong> pattern is named after a vine that grows around a tree until it replaces it. Put a router in front of the monolith, move one capability at a time to a new service, and send that path to the new code. Here is the router, with two paths already moved:</p>
<pre># nginx as the strangler facade
location /api/invoices/ { proxy_pass http://invoices-svc; }   # migrated (step 3)
location /api/users/    { proxy_pass http://users-svc; }      # migrated (step 1)
location /              { proxy_pass http://legacy-monolith; } # everything else, shrinking</pre>
<p>Every migrated path is one more line, and rolling back is deleting it. To be safer, send copies of real requests to the new service and compare the responses (shadow traffic), and use feature flags to move tenant by tenant.</p>
<p>The new service still has to read data from the old world, where a VIP customer is <code>CUST_FLG_3 = 'Y'</code>. If you let such names in, the mess spreads into your clean model. An <strong>anti-corruption layer</strong> (ACL) is customs at the border: one place that translates their model into yours. Look at the left side and the right side of each line:</p>
<pre># ACL: the domain never sees SAP field names
class SapCustomerTranslator:
    def to_domain(self, raw: dict) -&gt; Customer:
        return Customer(
            id=raw["KUNNR"].lstrip("0"),
            name=raw["NAME1"].strip(),
            is_vip=raw.get("CUST_FLG_3") == "Y",
            country=ISO_FROM_SAP[raw["LAND1"]],
        )</pre>
<p>SAP names stay on the right, your names are on the left, and no other file has to know what <code>KUNNR</code> is. When the vendor changes, you replace the translator.</p>
<blockquote>💡 Real world: most successful moves away from a big monolith (Amazon, Shopify's path to a modular monolith, countless banks) are done in this style. Martin Fowler named it in 2004. The key insight is that the facade makes every step reversible.</blockquote>
<p>Splitting the code was the easy part. The monolith had one database and one transaction, and now there are several.</p>`,
        he: `<p>התוכנית המפתה היא לשכתב הכול ולעבור בלילה אחד. שכתוב ה-big-bang הקלאסי לוקח שנתיים ונכשל. ה-pattern שנקרא <strong>strangler fig</strong> קרוי על שם צמח מטפס שגדל סביב עץ עד שהוא מחליף אותו. שים router לפני המונוליט, העבר יכולת אחת בכל פעם ל-service חדש, ושלח את הנתיב הזה לקוד החדש. הנה ה-router, אחרי שכבר הועברו שני נתיבים:</p>
<pre># nginx as the strangler facade
location /api/invoices/ { proxy_pass http://invoices-svc; }   # migrated (step 3)
location /api/users/    { proxy_pass http://users-svc; }      # migrated (step 1)
location /              { proxy_pass http://legacy-monolith; } # everything else, shrinking</pre>
<p>כל נתיב שעבר הוא עוד שורה, ו-rollback הוא מחיקה שלה. כדי להיות בטוח יותר, שלח עותקים של בקשות אמיתיות ל-service החדש והשווה את התשובות (shadow traffic), והשתמש ב-feature flags כדי להעביר tenant אחרי tenant.</p>
<p>ה-service החדש עדיין צריך לקרוא נתונים מהעולם הישן, שבו לקוח VIP הוא <code>CUST_FLG_3 = 'Y'</code>. אם תכניס שמות כאלה פנימה, הבלגן יתפשט למודל הנקי שלך. <strong>Anti-corruption layer</strong> (בקיצור ACL) הוא המכס בגבול: מקום אחד שמתרגם את המודל שלהם לשלך. הסתכל על צד שמאל ועל צד ימין של כל שורה:</p>
<pre># ACL: the domain never sees SAP field names
class SapCustomerTranslator:
    def to_domain(self, raw: dict) -&gt; Customer:
        return Customer(
            id=raw["KUNNR"].lstrip("0"),
            name=raw["NAME1"].strip(),
            is_vip=raw.get("CUST_FLG_3") == "Y",
            country=ISO_FROM_SAP[raw["LAND1"]],
        )</pre>
<p>השמות של SAP נשארים בצד ימין, השמות שלך בצד שמאל, ואף קובץ אחר לא צריך לדעת מה זה <code>KUNNR</code>. כשהספק מתחלף, מחליפים את המתרגם.</p>
<blockquote>💡 מהשטח: רוב המעברים המוצלחים ממונוליט גדול (Amazon, המסלול של Shopify ל-modular monolith, אינספור בנקים) נעשו בסגנון הזה. Martin Fowler נתן לו שם ב-2004. התובנה המרכזית היא שה-facade הופך כל צעד להפיך.</blockquote>
<p>לפצל את הקוד היה החלק הקל. למונוליט היו database אחד וטרנזקציה אחת, ועכשיו יש כמה.</p>`
      }
    },
    {
      h: { en: "Data without one big transaction", he: "נתונים בלי טרנזקציה אחת גדולה" },
      body: {
        en: `<p>In the shop, an order touches payments, stock and shipping, each with its own database. These patterns replace what one database used to give you:</p>
<ul>
<li><strong>Saga:</strong> a business transaction made of local transactions, each with a compensating action such as a refund or a stock release. It is orchestrated by one component (Temporal, Step Functions) or choreographed with events.</li>
<li><strong>Transactional outbox:</strong> the event is written to an outbox table in the same DB transaction as the order, and a relay such as Debezium passes it to the broker. This is the fix for our orders without events.</li>
<li><strong>CQRS and event sourcing:</strong> separate models for writing and for reading, with the events stored as the source of truth. They have <a href="#/lesson/arch-event-driven">a full lesson</a>.</li>
<li><strong>Materialized view:</strong> a result computed in advance from data in several places, like a printed menu that saves asking the kitchen. It can be a <code>customer_order_summary</code> table that a consumer updates, a Postgres <code>MATERIALIZED VIEW</code> refreshed every 5 min, or an Elasticsearch index fed by CDC.</li>
<li><strong>Sharding:</strong> splitting the data by a key (customer_id hash, region, tenant) when one node can't hold it or can't take the writes. Watch for hot shards, cross-shard queries and resharding, all covered in <a href="#/lesson/db-sharding">sharding</a>.</li>
</ul>
<p>Before any of these, most systems add a cache. There are four ways to connect one to the database, and they differ in who writes where:</p>
<table>
<tr><th>Pattern</th><th>Read</th><th>Write</th><th>Trade-off</th></tr>
<tr><td>Cache-aside</td><td>App checks cache, on miss reads DB and fills</td><td>App writes DB, deletes key</td><td>Most common; stale window, stampede risk</td></tr>
<tr><td>Read-through</td><td>Cache loads from DB itself on miss</td><td>—</td><td>Simpler app; cache needs DB access</td></tr>
<tr><td>Write-through</td><td>—</td><td>Write cache + DB synchronously</td><td>Always fresh; slower writes</td></tr>
<tr><td>Write-behind (back)</td><td>—</td><td>Write cache, flush to DB async</td><td>Fast writes; data loss if cache dies</td></tr>
</table>
<p>Cache-aside is the usual choice, and its weak moment is a popular key that expires: a thousand requests miss together and all go to the DB. That is a <strong>stampede</strong>. This version allows only one of them to rebuild the value. Find the lock and the random TTL:</p>
<pre># cache-aside with stampede protection (Python + Redis)
def get_product(pid):
    key = f"product:{pid}"
    if (hit := r.get(key)) is not None:
        return json.loads(hit)
    if r.set(f"lock:{key}", 1, nx=True, ex=5):            # only one rebuilds
        row = db.fetch_product(pid)
        r.set(key, json.dumps(row), ex=300 + random.randint(0, 60))  # jittered TTL
        r.delete(f"lock:{key}")
        return row
    time.sleep(0.05); return get_product(pid)              # others wait briefly</pre>
<p>One request takes the lock and reads the DB, and the others wait 50 ms and try the cache again. The random part of the TTL keeps keys that were created together from expiring together.</p>
<p>Services also pass work to one another. That brings us to the queue, and to the videos.</p>`,
        he: `<p>בחנות, הזמנה נוגעת בתשלומים, במלאי ובמשלוחים, ולכל אחד database משלו. ה-patterns האלה מחליפים את מה ש-database אחד נתן לך:</p>
<ul>
<li><strong>Saga:</strong> טרנזקציה עסקית שבנויה מטרנזקציות מקומיות, ולכל אחת פעולה מפצה כמו החזר כספי או שחרור מלאי. מנהל אותה רכיב אחד (orchestration, למשל Temporal או Step Functions), או שהיא מתקדמת דרך events (choreography).</li>
<li><strong>Transactional outbox:</strong> ה-event נכתב לטבלת outbox באותה טרנזקציית DB של ההזמנה, ו-relay כמו Debezium מעביר אותו ל-broker. זה התיקון להזמנות שלנו בלי events.</li>
<li><strong>CQRS ו-event sourcing:</strong> מודלים נפרדים לכתיבה ולקריאה, כשה-events נשמרים בתור מקור האמת. יש להם <a href="#/lesson/arch-event-driven">שיעור מלא</a>.</li>
<li><strong>Materialized view:</strong> תוצאה שמחושבת מראש מנתונים שנמצאים בכמה מקומות, כמו תפריט מודפס שחוסך שאלות למטבח. זה יכול להיות טבלת <code>customer_order_summary</code> ש-consumer מעדכן, <code>MATERIALIZED VIEW</code> ב-Postgres שמתרענן כל 5 דקות, או אינדקס ב-Elasticsearch שמוזן מ-CDC.</li>
<li><strong>Sharding:</strong> פיצול הנתונים לפי מפתח (hash של customer_id, אזור או tenant) כש-node אחד לא יכול להכיל אותם או לא עומד בכתיבות. שים לב ל-hot shards, ל-queries חוצי-shards ול-resharding, שעליהם יש <a href="#/lesson/db-sharding">שיעור על sharding</a>.</li>
</ul>
<p>לפני כל אלה, רוב המערכות מוסיפות cache. יש ארבע דרכים לחבר אותו ל-database, והן נבדלות במי כותב לאן:</p>
<table>
<tr><th>Pattern</th><th>קריאה</th><th>כתיבה</th><th>Trade-off</th></tr>
<tr><td>Cache-aside</td><td>האפליקציה בודקת cache, ב-miss קוראת מה-DB וממלאת</td><td>האפליקציה כותבת ל-DB, מוחקת key</td><td>הכי נפוץ; חלון של stale, סיכון ל-stampede</td></tr>
<tr><td>Read-through</td><td>ה-cache עצמו טוען מה-DB ב-miss</td><td>—</td><td>אפליקציה פשוטה יותר; ה-cache צריך גישה ל-DB</td></tr>
<tr><td>Write-through</td><td>—</td><td>כותבים ל-cache ול-DB סינכרונית</td><td>תמיד טרי; כתיבות איטיות יותר</td></tr>
<tr><td>Write-behind (back)</td><td>—</td><td>כותבים ל-cache, flush ל-DB אסינכרוני</td><td>כתיבות מהירות; אובדן נתונים אם ה-cache מת</td></tr>
</table>
<p>הבחירה הרגילה היא cache-aside, והרגע החלש שלה הוא key פופולרי שפג תוקפו: אלף בקשות מקבלות miss ביחד, וכולן הולכות ל-DB. זה <strong>stampede</strong>. הגרסה הזאת נותנת רק לאחת מהן לבנות את הערך מחדש. מצא את ה-lock ואת ה-TTL האקראי:</p>
<pre># cache-aside with stampede protection (Python + Redis)
def get_product(pid):
    key = f"product:{pid}"
    if (hit := r.get(key)) is not None:
        return json.loads(hit)
    if r.set(f"lock:{key}", 1, nx=True, ex=5):            # only one rebuilds
        row = db.fetch_product(pid)
        r.set(key, json.dumps(row), ex=300 + random.randint(0, 60))  # jittered TTL
        r.delete(f"lock:{key}")
        return row
    time.sleep(0.05); return get_product(pid)              # others wait briefly</pre>
<p>בקשה אחת תופסת את ה-lock וקוראת מה-DB, והאחרות מחכות 50 ms ומנסות שוב את ה-cache. החלק האקראי ב-TTL מונע מ-keys שנוצרו יחד לפוג יחד.</p>
<p>ה-services גם מעבירים עבודה אחד לשני. זה מביא אותנו לתור, ולסרטוני הווידאו.</p>`
      }
    },
    {
      h: { en: "Messages: queues, tickets and keys", he: "הודעות: תורים, פתקים ומפתחות" },
      body: {
        en: `<p>A queue between two services lets each work at its own pace. Five patterns come up around it:</p>
<ul>
<li><strong>Competing consumers:</strong> many workers pull from one queue, and each message goes to one of them, like one line at the bank with many tellers. For example SQS with a worker Deployment that KEDA scales by queue depth. A message can be delivered twice, so the handlers must be idempotent.</li>
<li><strong>Queue-based load leveling:</strong> the queue absorbs a burst, so the backend sees a steady rate. Its relatives are a <strong>priority queue</strong> (a separate queue per priority) and the <strong>scheduler-agent-supervisor</strong>, where a supervisor retries or compensates work that got stuck.</li>
<li><strong>Claim check:</strong> a 40 MB video doesn't fit in a message (SQS max 1 MiB, Kafka default 1 MB). Store it in blob storage, and send a small message with a reference to it. In a coat check you also carry the ticket, not the coat.</li>
<li><strong>Valet key:</strong> uploads of 2 GB through the API servers waste bandwidth and CPU. The API issues a short-lived token for one object (S3 pre-signed URL, Azure SAS, GCS signed URL), and the client talks to the storage directly.</li>
<li><strong>Leader election:</strong> one instance coordinates and the others stand by, with a k8s Lease, etcd or ZooKeeper. For correctness it always needs fencing, explained in <a href="#/lesson/pr-singletons">kinds of singletons</a>.</li>
</ul>
<p>The valet key and the claim check together solve our video problem. Follow the file: which machine carries its bytes?</p>
<pre># Valet key: pre-signed upload URL, valid 10 minutes, one object only
url = s3.generate_presigned_url(
    "put_object",
    Params={"Bucket": "uploads-prod", "Key": f"user/{uid}/{uuid4()}.mp4",
            "ContentType": "video/mp4"},
    ExpiresIn=600)
# client: curl -X PUT -H "Content-Type: video/mp4" --upload-file clip.mp4 "$url"

# Claim check: message carries a pointer, not the payload
{ "type": "VideoUploaded", "videoId": "v-91", "blob": "s3://uploads-prod/user/42/ab12.mp4", "sizeBytes": 41943040 }</pre>
<p>Only the client and S3. The API creates a URL that is valid for 10 minutes and one object, and the queue carries a message of a few hundred bytes. The API servers never see the video.</p>
<p>One complaint is left, the worst one: a slow recommendations service that takes payments down.</p>`,
        he: `<p>תור בין שני services מאפשר לכל אחד לעבוד בקצב שלו. חמישה patterns עולים סביבו:</p>
<ul>
<li><strong>Competing consumers:</strong> הרבה workers מושכים מתור אחד, וכל הודעה הולכת לאחד מהם, כמו תור אחד בבנק עם הרבה פקידים. למשל SQS עם Deployment של workers ש-KEDA מגדיל לפי עומק התור. הודעה יכולה להימסר פעמיים, ולכן ה-handlers חייבים להיות אידמפוטנטיים.</li>
<li><strong>Queue-based load leveling:</strong> התור סופג קפיצה, וה-backend רואה קצב יציב. הקרובים שלו הם <strong>priority queue</strong> (תור נפרד לכל עדיפות) ו-<strong>scheduler-agent-supervisor</strong>, שבו supervisor מנסה שוב עבודה שנתקעה או מפצה עליה.</li>
<li><strong>Claim check:</strong> וידאו של 40 MB לא נכנס להודעה (המקסימום ב-SQS הוא 1 MiB, וברירת המחדל ב-Kafka היא 1 MB). שומרים אותו ב-blob storage, ושולחים הודעה קטנה עם הפניה אליו. גם במלתחה מחזיקים את הפתק, לא את המעיל.</li>
<li><strong>Valet key:</strong> העלאות של 2 GB דרך שרתי ה-API מבזבזות רוחב פס ו-CPU. ה-API מנפיק token קצר-חיים לאובייקט אחד (pre-signed URL ב-S3, SAS ב-Azure, signed URL ב-GCS), והלקוח מדבר ישירות עם האחסון.</li>
<li><strong>Leader election:</strong> מופע אחד מתאם והאחרים בהמתנה, עם Lease ב-k8s, עם etcd או עם ZooKeeper. בשביל נכונות הוא תמיד צריך fencing, שמוסבר בשיעור על <a href="#/lesson/pr-singletons">סוגי singletons</a>.</li>
</ul>
<p>ה-valet key וה-claim check פותרים יחד את בעיית הווידאו שלנו. עקוב אחרי הקובץ: איזו מכונה נושאת את הבייטים שלו?</p>
<pre># Valet key: pre-signed upload URL, valid 10 minutes, one object only
url = s3.generate_presigned_url(
    "put_object",
    Params={"Bucket": "uploads-prod", "Key": f"user/{uid}/{uuid4()}.mp4",
            "ContentType": "video/mp4"},
    ExpiresIn=600)
# client: curl -X PUT -H "Content-Type: video/mp4" --upload-file clip.mp4 "$url"

# Claim check: message carries a pointer, not the payload
{ "type": "VideoUploaded", "videoId": "v-91", "blob": "s3://uploads-prod/user/42/ab12.mp4", "sizeBytes": 41943040 }</pre>
<p>רק הלקוח ו-S3. ה-API יוצר URL שתקף ל-10 דקות ולאובייקט אחד, והתור נושא הודעה של כמה מאות בייטים. שרתי ה-API לא רואים את הווידאו בכלל.</p>
<p>נשארה תלונה אחת, הגרועה מכולן: service המלצות איטי שמפיל את התשלומים.</p>`
      }
    },
    {
      h: { en: "Surviving a slow neighbour", he: "לשרוד שכן איטי" },
      body: {
        en: `<p>A slow dependency is worse than a dead one. Requests wait for it, hold threads and connections, and soon nothing is left for payments. Each pattern here cuts that chain at another point. Which row would have saved us?</p>
<table>
<tr><th>Pattern</th><th>Problem</th><th>Analogy</th><th>Example / config</th></tr>
<tr><td><strong>Retry</strong> (backoff + jitter)</td><td>Transient failures (blip, 503, timeout)</td><td>Redial a busy line, but wait a bit longer each time</td><td>3 attempts, 100ms·2ⁿ + jitter, only idempotent ops, retry budget ≤10%</td></tr>
<tr><td><strong>Circuit Breaker</strong></td><td>Hammering a dead dependency; threads pile up</td><td>The fuse in your electrical panel</td><td>Open at 50% errors/10 s, half-open after 30 s (Resilience4j, Polly, Envoy outlier detection)</td></tr>
<tr><td><strong>Bulkhead</strong></td><td>One slow dependency consumes all threads/connections</td><td>Ship compartments</td><td>Separate pools: 20 conns for payments, 10 for recommendations; per-tenant concurrency caps</td></tr>
<tr><td><strong>Timeout + deadline propagation</strong></td><td>Requests wait forever</td><td>"If the bus isn't here in 10 min, take a taxi"</td><td>gRPC deadlines passed downstream; every hop gets remaining budget</td></tr>
<tr><td><strong>Throttling / rate limiting</strong></td><td>One client or a spike exhausts capacity</td><td>A nightclub bouncer</td><td>Token bucket per API key, 429 + Retry-After</td></tr>
<tr><td><strong>Load shedding / graceful degradation</strong></td><td>Overload causes total collapse</td><td>Restaurant serves a short menu on a packed night</td><td>Drop low-priority traffic first, serve cached/static fallbacks</td></tr>
<tr><td><strong>Health Endpoint Monitoring</strong></td><td>LB/orchestrator can't tell if an instance works</td><td>A nurse checking vitals</td><td><code>/livez</code> (process alive), <code>/readyz</code> (can take traffic now), synthetic probes from outside</td></tr>
</table>
<p>The <strong>bulkhead</strong>: with a pool of 10 connections for recommendations, a slow answer can exhaust only those 10. For the limits on clients, see <a href="#/lesson/pr-rate-limiters">rate limiters</a>.</p>
<p>In practice you combine several of them, and the order decides what they mean. In this C# pipeline the first line is the outermost layer:</p>
<pre>// C# (Polly v8) — the standard resilience pipeline, ordered outer to inner
builder.Services.AddHttpClient("payments")
  .AddResilienceHandler("pay", p =&gt; p
    .AddTimeout(TimeSpan.FromSeconds(10))                 // overall deadline
    .AddRetry(new HttpRetryStrategyOptions {          // knows 5xx, 408, 429
        MaxRetryAttempts = 3, BackoffType = DelayBackoffType.Exponential, UseJitter = true })
    .AddCircuitBreaker(new HttpCircuitBreakerStrategyOptions {
        FailureRatio = 0.5, SamplingDuration = TimeSpan.FromSeconds(10),
        BreakDuration = TimeSpan.FromSeconds(30) })
    .AddTimeout(TimeSpan.FromSeconds(2)));                // per-attempt timeout</pre>
<p>Read it from the inside out. A single attempt gets 2 seconds. The circuit breaker watches the attempts, and stops calling when half of them fail. The retry tries again with growing, random pauses. The outer timeout promises the user an answer within 10 seconds, whatever happens inside.</p>
<blockquote>⚠️ Production tip: retries without a budget turn a 1-minute blip into a metastable outage, one that keeps itself alive (3 attempts at each of 3 layers = 27× load). Retry at ONE layer, add jitter, and cap it with a retry budget. And never make <code>/readyz</code> depend on something shared like the DB, or every pod goes unready at once and the LB has nowhere to send traffic.</blockquote>
<p>That's the whole shop. Now let's turn it around and start from the problem.</p>`,
        he: `<p>תלות איטית גרועה מתלות מתה. בקשות מחכות לה, מחזיקות threads ו-connections, ומהר מאוד לא נשאר כלום לתשלומים. כל pattern כאן חותך את השרשרת הזאת בנקודה אחרת. איזו שורה הייתה מצילה אותנו?</p>
<table>
<tr><th>Pattern</th><th>בעיה</th><th>אנלוגיה</th><th>דוגמה / קונפיג</th></tr>
<tr><td><strong>Retry</strong> (backoff + jitter)</td><td>כשלים חולפים (blip, 503, timeout)</td><td>לחייג שוב לקו תפוס, ולחכות קצת יותר בכל פעם</td><td>3 ניסיונות, 100ms·2ⁿ + jitter, רק פעולות אידמפוטנטיות, retry budget ≤10%</td></tr>
<tr><td><strong>Circuit Breaker</strong></td><td>להפציץ תלות מתה; threads נערמים</td><td>הפיוז בלוח החשמל</td><td>נפתח ב-50% שגיאות/10 שניות, half-open אחרי 30 שניות (Resilience4j, Polly, outlier detection ב-Envoy)</td></tr>
<tr><td><strong>Bulkhead</strong></td><td>תלות איטית אחת אוכלת את כל ה-threads/connections</td><td>תאים בספינה</td><td>pools נפרדים: 20 connections ל-payments, 10 ל-recommendations; מגבלת concurrency לכל tenant</td></tr>
<tr><td><strong>Timeout + deadline propagation</strong></td><td>בקשות מחכות לנצח</td><td>"אם האוטובוס לא מגיע תוך 10 דקות, לוקחים מונית"</td><td>deadlines של gRPC שעוברים הלאה; כל hop מקבל את התקציב שנשאר</td></tr>
<tr><td><strong>Throttling / rate limiting</strong></td><td>לקוח אחד או קפיצה מכלים את הקיבולת</td><td>סלקטור במועדון</td><td>Token bucket לכל API key, 429 + Retry-After</td></tr>
<tr><td><strong>Load shedding / graceful degradation</strong></td><td>עומס יתר גורם לקריסה טוטאלית</td><td>מסעדה שמגישה תפריט מצומצם בערב עמוס</td><td>זורקים קודם תנועה בעדיפות נמוכה, מגישים fallbacks מ-cache/סטטיים</td></tr>
<tr><td><strong>Health Endpoint Monitoring</strong></td><td>ה-LB/orchestrator לא יודע אם מופע עובד</td><td>אחות שבודקת סימנים חיוניים</td><td><code>/livez</code> (התהליך חי), <code>/readyz</code> (יכול לקבל תנועה עכשיו), probes סינתטיים מבחוץ</td></tr>
</table>
<p>ה-<strong>bulkhead</strong>: עם pool של 10 connections להמלצות, תשובה איטית יכולה לכלות רק את ה-10 האלה. על הגבלות ללקוחות תוכל לקרוא בשיעור על <a href="#/lesson/pr-rate-limiters">rate limiters</a>.</p>
<p>בפועל משלבים כמה מהם, והסדר קובע את המשמעות. ב-pipeline הזה ב-C#, השורה הראשונה היא השכבה החיצונית ביותר:</p>
<pre>// C# (Polly v8) — the standard resilience pipeline, ordered outer to inner
builder.Services.AddHttpClient("payments")
  .AddResilienceHandler("pay", p =&gt; p
    .AddTimeout(TimeSpan.FromSeconds(10))                 // overall deadline
    .AddRetry(new HttpRetryStrategyOptions {          // knows 5xx, 408, 429
        MaxRetryAttempts = 3, BackoffType = DelayBackoffType.Exponential, UseJitter = true })
    .AddCircuitBreaker(new HttpCircuitBreakerStrategyOptions {
        FailureRatio = 0.5, SamplingDuration = TimeSpan.FromSeconds(10),
        BreakDuration = TimeSpan.FromSeconds(30) })
    .AddTimeout(TimeSpan.FromSeconds(2)));                // per-attempt timeout</pre>
<p>קרא אותו מבפנים החוצה. ניסיון בודד מקבל 2 שניות. ה-circuit breaker עוקב אחרי הניסיונות, ומפסיק לקרוא כשחצי מהם נכשלים. ה-retry מנסה שוב עם הפסקות אקראיות שהולכות וגדלות. ה-timeout החיצוני מבטיח למשתמש תשובה תוך 10 שניות, לא משנה מה קורה בפנים.</p>
<blockquote>⚠️ טיפ לפרודקשן: retries בלי budget הופכים blip של דקה לתקלה metastable, כזאת שמחזיקה את עצמה בחיים (3 ניסיונות בכל אחת מ-3 שכבות = פי 27 עומס). עשה retry בשכבה אחת, הוסף jitter, והגבל עם retry budget. ולעולם אל תגרום ל-<code>/readyz</code> להיות תלוי במשהו משותף כמו ה-DB, אחרת כל ה-pods הופכים unready בבת אחת ול-LB אין לאן לשלוח תנועה.</blockquote>
<p>זו כל החנות. עכשיו נהפוך את הכיוון ונתחיל מהבעיה.</p>`
      }
    },
    {
      h: { en: "From a problem to a pattern", he: "מבעיה ל-pattern" },
      body: {
        en: `<p>In a design review nobody asks "where can we use a claim check?". They describe a pain. So read this table from left to right, and try to guess the right column before you look:</p>
<table>
<tr><th>If your problem is…</th><th>Reach for</th></tr>
<tr><td>Same cross-cutting concern in every service/language</td><td>Sidecar / service mesh</td></tr>
<tr><td>Complex outbound connectivity (sharded Redis, DB auth)</td><td>Ambassador</td></tr>
<tr><td>Each client type wants different data shapes</td><td>BFF / gateway aggregation</td></tr>
<tr><td>Replacing a legacy system without a big bang</td><td>Strangler fig + shadow traffic</td></tr>
<tr><td>Vendor/legacy model leaking into your domain</td><td>Anti-corruption layer</td></tr>
<tr><td>Read load and write load have different shapes</td><td>CQRS + materialized views</td></tr>
<tr><td>Business transaction spans services</td><td>Saga + compensating transactions</td></tr>
<tr><td>Must update DB and publish event atomically</td><td>Transactional outbox</td></tr>
<tr><td>Bursty async work</td><td>Queue-based load leveling + competing consumers</td></tr>
<tr><td>Huge payloads through a broker</td><td>Claim check</td></tr>
<tr><td>Large uploads/downloads through your API</td><td>Valet key (pre-signed URLs)</td></tr>
<tr><td>Exactly one instance must coordinate</td><td>Leader election + fencing</td></tr>
<tr><td>Slow reads of hot data</td><td>Cache-aside (or read/write-through)</td></tr>
<tr><td>Data or write throughput too big for one node</td><td>Sharding</td></tr>
<tr><td>Flaky/slow dependencies</td><td>Timeout + retry w/ jitter + circuit breaker + bulkhead</td></tr>
<tr><td>Overload / noisy neighbors</td><td>Throttling, load shedding, per-tenant quotas</td></tr>
</table>
<p>Run the shop's complaints through it. Repeated retry code goes to a sidecar, uploads to a valet key, orders without events to an outbox, the monolith to a strangler fig, and the slow neighbour to a timeout with a bulkhead. Each pattern also brings a cost, another component to run or a delay in the data, so add one when you have its problem and not before.</p>
<blockquote>💡 Real world: Microsoft's "Cloud Design Patterns" catalog (Azure Architecture Center) and AWS Prescriptive Guidance describe ~40 of these with diagrams. They are neutral enough to be the shared vocabulary of most design reviews.</blockquote>
<p>What should stay with you is the path, not the list: edge, migration, data, messages, survival. Go deeper into the last step in <a href="#/lesson/arch-resilience">resilience</a>, or into the operation that every retry depends on in <a href="#/lesson/pr-idempotency">idempotency</a>.</p>`,
        he: `<p>ב-design review אף אחד לא שואל "איפה אפשר להשתמש ב-claim check?". מתארים כאב. לכן קרא את הטבלה מהבעיה אל ה-pattern, ונסה לנחש את העמודה השנייה לפני שאתה מסתכל:</p>
<table>
<tr><th>אם הבעיה שלך היא…</th><th>מושיטים יד ל</th></tr>
<tr><td>אותו cross-cutting concern בכל service/שפה</td><td>Sidecar / service mesh</td></tr>
<tr><td>קישוריות יוצאת מורכבת (Redis עם shards, auth ל-DB)</td><td>Ambassador</td></tr>
<tr><td>כל סוג לקוח רוצה צורת נתונים אחרת</td><td>BFF / gateway aggregation</td></tr>
<tr><td>החלפת מערכת legacy בלי big bang</td><td>Strangler fig + shadow traffic</td></tr>
<tr><td>מודל של ספק/legacy דולף לדומיין שלך</td><td>Anti-corruption layer</td></tr>
<tr><td>לעומס הקריאה ולעומס הכתיבה יש צורות שונות</td><td>CQRS + materialized views</td></tr>
<tr><td>טרנזקציה עסקית שחוצה services</td><td>Saga + compensating transactions</td></tr>
<tr><td>חייבים לעדכן DB ולפרסם event באופן אטומי</td><td>Transactional outbox</td></tr>
<tr><td>עבודה אסינכרונית עם קפיצות</td><td>Queue-based load leveling + competing consumers</td></tr>
<tr><td>payloads ענקיים דרך broker</td><td>Claim check</td></tr>
<tr><td>העלאות/הורדות גדולות דרך ה-API</td><td>Valet key (pre-signed URLs)</td></tr>
<tr><td>מופע אחד בדיוק חייב לתאם</td><td>Leader election + fencing</td></tr>
<tr><td>קריאות איטיות של נתונים חמים</td><td>Cache-aside (או read/write-through)</td></tr>
<tr><td>נתונים או throughput כתיבה גדולים מדי ל-node אחד</td><td>Sharding</td></tr>
<tr><td>תלויות לא יציבות/איטיות</td><td>Timeout + retry עם jitter + circuit breaker + bulkhead</td></tr>
<tr><td>עומס יתר / noisy neighbors</td><td>Throttling, load shedding, quotas לכל tenant</td></tr>
</table>
<p>העבר דרכה את התלונות של החנות. קוד retry כפול הולך ל-sidecar, העלאות ל-valet key, הזמנות בלי events ל-outbox, המונוליט ל-strangler fig, והשכן האיטי ל-timeout עם bulkhead. כל pattern מביא גם מחיר, עוד רכיב להפעיל או עיכוב בנתונים, אז הוסף אחד כשיש לך את הבעיה שלו ולא לפני כן.</p>
<blockquote>💡 מהשטח: הקטלוג "Cloud Design Patterns" של Microsoft (ב-Azure Architecture Center) ו-AWS Prescriptive Guidance מתארים ~40 כאלה עם דיאגרמות. הם ניטרליים מספיק כדי להיות אוצר המילים המשותף ברוב ה-design reviews.</blockquote>
<p>מה שכדאי שיישאר איתך הוא המסלול, לא הרשימה: קצה, מיגרציה, נתונים, הודעות, הישרדות. אפשר להעמיק בצעד האחרון בשיעור על <a href="#/lesson/arch-resilience">resilience</a>, או בתכונה שכל retry תלוי בה בשיעור על <a href="#/lesson/pr-idempotency">אידמפוטנטיות</a>.</p>`
      }
    }
  ],
  diagram: `                 clients (web / mobile / partner)
                     |        |          |
                  [BFF-web] [BFF-mobile] [partner API]      <- BFF
                        \\       |        /
                     [ API gateway: TLS, auth, 429 ]        <- offloading + throttling
                        /        |         \\
   strangler:  /users->[users]  /orders->[orders]   / -> [legacy monolith]
                                   |  pod = app + envoy sidecar (retry, CB, mTLS)
                                   |
                      DB tx: orders + outbox  --Debezium-->  Kafka
                                                             |
                              competing consumers  [w1][w2][w3]  (idempotent)
                                                             |
                         materialized view / search index (CQRS read side)

  uploads: client --(pre-signed URL = valet key)--> S3 ; msg {blob: s3://...} = claim check`,
  handsOn: [
    { cmd: "aws s3 presign s3://my-bucket/report.pdf --expires-in 600", what: { en: "Valet key in one command: a URL that grants read access to exactly one object for 10 minutes.", he: "Valet key בפקודה אחת: URL שנותן גישת קריאה לאובייקט אחד בדיוק ל-10 דקות." } },
    { cmd: "kubectl get pod <pod> -o jsonpath='{.spec.containers[*].name}{\"\\n\"}{.spec.initContainers[*].name}'", what: { en: "Spot sidecars: list every container (and native-sidecar init containers) in a Pod — istio-proxy, vault-agent, fluent-bit…", he: "מזהים sidecars: מציגים את כל ה-containers (ו-init containers שהם native sidecars) ב-Pod — istio-proxy, vault-agent, fluent-bit…" } },
    { cmd: "curl -s -o /dev/null -w '%{http_code}\\n' localhost:8080/readyz; curl -s -o /dev/null -w '%{http_code}\\n' localhost:8080/livez", what: { en: "Health endpoint monitoring: check readiness (can serve) and liveness (process alive) separately — they must mean different things.", he: "Health endpoint monitoring: בודקים readiness (יכול לשרת) ו-liveness (התהליך חי) בנפרד — הם חייבים לסמן דברים שונים." } },
    { cmd: "for i in $(seq 1 30); do curl -s -o /dev/null -w '%{http_code} ' https://api.example.com/v1/ping; done; echo", what: { en: "Hit a rate-limited endpoint in a loop and watch 200s turn into 429s — throttling in action. Check the Retry-After header with -I.", he: "פונים בלולאה ל-endpoint עם rate limit ורואים 200 הופכים ל-429 — throttling בפעולה. בודקים את ה-header של Retry-After עם -I." } }
  ],
  mnemonic: {
    en: "Edge → Migrate → Data → Messaging → Survive: 'Sidecar & Gateway guard the door, Strangler & ACL replace the floor, CQRS-Saga-Outbox keep data true, Queues & Claim-checks carry the load through, Retry-Breaker-Bulkhead see you through.'",
    he: "קצה ← מיגרציה ← נתונים ← הודעות ← הישרדות: 'Sidecar ו-Gateway שומרים על הדלת, Strangler ו-ACL מחליפים את הרצפה, CQRS-Saga-Outbox שומרים על אמת, תורים ו-Claim-check סוחבים את העומס, Retry-Breaker-Bulkhead מעבירים את הסערה.'"
  },
  pitfalls: [
    { en: "Retrying non-idempotent operations (POST /charge) without an idempotency key — every retry is a double charge.", he: "לעשות retry לפעולות לא אידמפוטנטיות (POST /charge) בלי idempotency key — כל retry הוא חיוב כפול." },
    { en: "Readiness probes that check the shared database: a DB blip marks every pod unready simultaneously and turns a slowdown into a full outage.", he: "Readiness probes שבודקים את ה-DB המשותף: blip ב-DB מסמן את כל ה-pods כ-unready בבת אחת והופך האטה ל-outage מלא." },
    { en: "A strangler migration with no end date: the 'temporary' facade and dual systems live for 5 years and double operational cost. Set milestones and decommission.", he: "מיגרציית strangler בלי תאריך סיום: ה-facade ה'זמני' והמערכות הכפולות חיים 5 שנים ומכפילים את העלות התפעולית. קובעים אבני דרך ומפרקים." },
    { en: "Write-behind caching for data you can't afford to lose (payments, inventory) — a cache node crash silently drops acknowledged writes.", he: "Write-behind caching לנתונים שאסור לאבד (תשלומים, מלאי) — קריסה של node ב-cache מפילה בשקט כתיבות שכבר אושרו." }
  ],
  interview: [
    { q: { en: "You must migrate a 10-year-old monolith to services without downtime. Walk me through the patterns.", he: "צריך להעביר מונוליט בן 10 ל-services בלי downtime. תעביר אותי דרך ה-patterns." },
      a: { en: "Strangler fig: put a routing facade (gateway/nginx) in front first — no behavior change. Pick a capability with clear boundaries and low coupling; build the new service behind an anti-corruption layer so the legacy model doesn't leak. Sync data via CDC/outbox, run shadow traffic and compare responses, cut over per tenant with flags, keep rollback as a route change. Repeat, and decommission the monolith paths as they empty. Measure progress by % of traffic and code removed.", he: "Strangler fig: קודם שמים facade של ניתוב (gateway/nginx) מלפנים — בלי שינוי התנהגות. בוחרים יכולת עם גבולות ברורים ו-coupling נמוך; בונים את ה-service החדש מאחורי anti-corruption layer כדי שהמודל הישן לא ידלוף. מסנכרנים נתונים דרך CDC/outbox, מריצים shadow traffic ומשווים תשובות, עוברים לפי tenant עם flags, וה-rollback נשאר שינוי ניתוב. חוזרים על זה, ומפרקים את נתיבי המונוליט כשהם מתרוקנים. מודדים התקדמות לפי % תנועה וקוד שהוסר." } },
    { q: { en: "Sidecar vs library — when would you choose each for cross-cutting concerns?", he: "Sidecar מול ספרייה — מתי תבחר כל אחד ל-cross-cutting concerns?" },
      a: { en: "Library: lowest latency and resource cost, richest app context, but must be implemented and upgraded per language and per service (slow fleet-wide rollouts). Sidecar: language-agnostic, upgraded by the platform team independently, uniform policy (mTLS, retries, telemetry); costs per-pod CPU/RAM, an extra hop, and lifecycle complexity. Polyglot fleets with strong platform teams favor sidecars (or sidecarless eBPF/ambient meshes); a single-language shop with few services often does fine with a good shared library.", he: "ספרייה: latency ועלות משאבים הכי נמוכים, הכי הרבה הקשר מהאפליקציה, אבל צריך לממש ולשדרג לכל שפה ולכל service (rollouts איטיים לכל הצי). Sidecar: לא תלוי שפה, צוות הפלטפורמה משדרג בנפרד, מדיניות אחידה (mTLS, retries, telemetry); עולה CPU/RAM לכל pod, hop נוסף, ומורכבות מחזור חיים. צי רב-שפתי עם צוות פלטפורמה חזק מעדיף sidecars (או mesh בלי sidecar עם eBPF/ambient); חברה עם שפה אחת ומעט services מסתדרת לרוב עם ספרייה משותפת טובה." } },
    { q: { en: "How do retry, circuit breaker and bulkhead work together?", he: "איך retry, circuit breaker ו-bulkhead עובדים ביחד?" },
      a: { en: "Bulkhead limits blast radius: each dependency gets its own bounded pool, so a slow one can't starve the rest. Inside it, per-attempt timeouts bound each call; retry with exponential backoff + jitter handles transient errors, only for idempotent ops and within a retry budget; the circuit breaker watches the error rate and, when the dependency is clearly down, fails fast (optionally to a fallback) instead of retrying, then probes in half-open. Overall deadline on the outside caps total time.", he: "Bulkhead מגביל את רדיוס הפגיעה: לכל תלות pool חסום משלה, אז תלות איטית לא מרעיבה את השאר. בפנים, timeouts לכל ניסיון חוסמים כל קריאה; retry עם exponential backoff + jitter מטפל בשגיאות חולפות, רק לפעולות אידמפוטנטיות ובתוך retry budget; ה-circuit breaker עוקב אחרי שיעור השגיאות, וכשהתלות בבירור למטה הוא נכשל מהר (אולי ל-fallback) במקום לנסות שוב, ואז בודק ב-half-open. Deadline כולל מבחוץ חוסם את הזמן הכולל." } }
  ],
  quiz: [
    { q: { en: "Users upload 2 GB videos and your API servers are saturated on network. Best pattern?", he: "משתמשים מעלים סרטונים של 2 GB ושרתי ה-API רוויים ברשת. ה-pattern הכי מתאים?" },
      options: [ { en: "Bulkhead", he: "Bulkhead" }, { en: "Valet key (pre-signed URLs) so clients upload directly to storage", he: "Valet key (pre-signed URLs) כדי שלקוחות יעלו ישירות לאחסון" }, { en: "Strangler fig", he: "Strangler fig" }, { en: "Write-through cache", he: "Write-through cache" } ],
      answer: 1, explain: { en: "The API only issues a short-lived scoped token; the bytes go client → S3/Blob directly.", he: "ה-API רק מנפיק token קצר-חיים ומוגבל; הבייטים עוברים ישירות מהלקוח ל-S3/Blob." } },
    { q: { en: "A 30 MB document must be passed through SQS (1 MiB limit). Pattern?", he: "מסמך של 30 MB צריך לעבור דרך SQS (מגבלה של 1 MiB). איזה pattern?" },
      options: [ { en: "Claim check", he: "Claim check" }, { en: "Sharding", he: "Sharding" }, { en: "BFF", he: "BFF" }, { en: "Ambassador", he: "Ambassador" } ],
      answer: 0, explain: { en: "Store the payload in blob storage and send a small message with the reference.", he: "שומרים את ה-payload ב-blob storage ושולחים הודעה קטנה עם ההפניה." } },
    { q: { en: "Your new service must consume a legacy ERP API with cryptic field names without polluting your domain model. Pattern?", he: "ה-service החדש צריך לצרוך API של ERP ישן עם שמות שדות מוצפנים בלי לזהם את מודל הדומיין. איזה pattern?" },
      options: [ { en: "Sidecar", he: "Sidecar" }, { en: "Anti-corruption layer", he: "Anti-corruption layer" }, { en: "Competing consumers", he: "Competing consumers" }, { en: "Leader election", he: "Leader election" } ],
      answer: 1, explain: { en: "An ACL translates the foreign model to your domain model at the boundary.", he: "ACL מתרגם את המודל הזר למודל הדומיין שלך בגבול." } },
    { q: { en: "Which cache pattern risks losing acknowledged writes if the cache node crashes?", he: "איזה pattern של cache מסתכן באובדן כתיבות שאושרו אם ה-node של ה-cache קורס?" },
      options: [ { en: "Cache-aside", he: "Cache-aside" }, { en: "Read-through", he: "Read-through" }, { en: "Write-through", he: "Write-through" }, { en: "Write-behind", he: "Write-behind" } ],
      answer: 3, explain: { en: "Write-behind acknowledges after writing the cache and flushes to the DB later — a crash before flush loses data.", he: "Write-behind מאשר אחרי כתיבה ל-cache ועושה flush ל-DB מאוחר יותר — קריסה לפני ה-flush מאבדת נתונים." } }
  ],
  related: ["arch-event-driven", "arch-resilience", "arch-caching", "pr-design-patterns", "pr-idempotency", "pr-rate-limiters", "staff-service-mesh", "staff-migrations-at-scale"]
});

INFRA.glossary.push(
  { term: "SOLID", track: "principal", def: { en: "Five OO design principles: Single responsibility, Open/closed, Liskov substitution, Interface segregation, Dependency inversion.", he: "חמישה עקרונות תכנון OO: Single responsibility, Open/closed, Liskov substitution, Interface segregation, Dependency inversion." }, lesson: "pr-solid" },
  { term: "Dependency Inversion", track: "principal", def: { en: "High-level policy defines abstractions (ports) that low-level details implement, so dependencies point toward the domain.", he: "המדיניות ברמה הגבוהה מגדירה אבסטרקציות (ports) שהפרטים ברמה הנמוכה מממשים, כך שהתלויות מצביעות לכיוון הדומיין." }, lesson: "pr-solid" },
  { term: "Decorator pattern", track: "principal", def: { en: "Wrap an object to add behavior (retries, metrics, caching) while keeping the same interface.", he: "עוטפים אובייקט כדי להוסיף התנהגות (retries, metrics, caching) תוך שמירה על אותו interface." }, lesson: "pr-design-patterns" },
  { term: "Chain of Responsibility", track: "principal", def: { en: "A request passes through a chain of handlers, each of which handles it or forwards it — e.g. HTTP middleware.", he: "בקשה עוברת בשרשרת handlers, שכל אחד מטפל בה או מעביר הלאה — למשל HTTP middleware." }, lesson: "pr-design-patterns" },
  { term: "Double-checked locking", track: "principal", def: { en: "Lazy singleton init that locks only when the instance is null; in Java it requires volatile to be correct.", he: "אתחול singleton עצל שנועל רק כשהמופע null; ב-Java דורש volatile כדי להיות נכון." }, lesson: "pr-singletons" },
  { term: "Captive dependency", track: "principal", def: { en: "A longer-lived service (singleton) holding a shorter-lived one (scoped), keeping it alive and shared incorrectly.", he: "Service עם חיים ארוכים (singleton) שמחזיק service קצר-חיים (scoped), ומשאיר אותו חי ומשותף באופן שגוי." }, lesson: "pr-singletons" },
  { term: "Fencing token", track: "principal", def: { en: "Monotonic number issued with each lock/lease; storage rejects writes with an older token, blocking stale leaders.", he: "מספר מונוטוני שמונפק עם כל lock/lease; האחסון דוחה כתיבות עם token ישן יותר וחוסם leaders מעופשים." }, lesson: "pr-singletons" },
  { term: "Strangler fig", track: "principal", def: { en: "Incrementally replace a legacy system by routing one capability at a time to new code behind a facade.", he: "מחליפים מערכת legacy בהדרגה ע\"י ניתוב יכולת אחת בכל פעם לקוד חדש מאחורי facade." }, lesson: "pr-cloud-patterns" },
  { term: "Anti-corruption layer", track: "principal", def: { en: "A translation layer at the boundary with a legacy/vendor system so its model doesn't leak into your domain.", he: "שכבת תרגום בגבול מול מערכת legacy/ספק כדי שהמודל שלה לא ידלוף לדומיין שלך." }, lesson: "pr-cloud-patterns" },
  { term: "Valet key", track: "principal", def: { en: "A short-lived, narrowly scoped token (pre-signed URL, SAS) letting clients access storage directly.", he: "Token קצר-חיים ומוגבל (pre-signed URL, SAS) שמאפשר ללקוחות לגשת לאחסון ישירות." }, lesson: "pr-cloud-patterns" }
);
