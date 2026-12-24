window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };

// =====================================================================
// Track: architecture
// =====================================================================

INFRA.lessons.push({
  id: "arch-monolith-vs-microservices",
  track: "architecture",
  order: 1,
  icon: "🧱",
  level: 1,
  minutes: 13,
  title: { en: "Monolith vs Microservices", he: "Monolith מול Microservices" },
  tldr: {
    en: "Microservices trade code complexity for operational complexity — buy them only when team scale, not hype, forces you to.",
    he: "Microservices מחליפים סיבוכיות בקוד בסיבוכיות תפעולית — קונים אותם רק כשגודל הצוותים מכריח, לא כשההייפ קורא."
  },
  intro: {
    en: `<p>The team is eight people, the product works, and releases have become painful. In the planning meeting somebody goes to the whiteboard, erases the one big box called "app" and draws nine small ones: orders, billing, catalog and so on. Everyone nods, because the drawing looks tidy.</p>
<p>Before you nod too, it's worth asking what each of those new lines between the boxes will cost, and whether they fix the pain you actually have. In this lesson we'll compare the two designs honestly, meet a third one in the middle that many teams skip, and finish with the signs that tell you when to split and when to leave the one box alone.</p>`,
    he: `<p>הצוות מונה שמונה אנשים, המוצר עובד, וה-releases נהיו כואבים. בישיבת התכנון מישהו ניגש ללוח, מוחק את הקופסה הגדולה שכתוב עליה "app" ומצייר במקומה תשע קטנות: orders, billing, catalog וכן הלאה. כולם מהנהנים, כי הציור נראה מסודר.</p>
<p>לפני שגם אתה מהנהן, כדאי לשאול כמה יעלה כל אחד מהקווים החדשים בין הקופסאות, והאם הם בכלל פותרים את מה שכואב. בשיעור הזה נשווה בין שתי הגישות ביושר, נכיר גישה שלישית באמצע שהרבה צוותים מדלגים עליה, ונסיים בסימנים שאומרים מתי לפצל ומתי להשאיר את הקופסה האחת במקומה.</p>`
  },
  analogy: {
    en: "A monolith is a big family kitchen: one fridge, one stove, everyone bumps elbows but passing the salt takes a second. Microservices are a food court: each stall has its own fridge, staff and opening hours — great when 40 cooks would otherwise trip over each other, absurd if you're three people making a sandwich. And a 'distributed monolith' is a food court where every stall must open and close at the same time and shares one fridge down the hall.",
    he: "Monolith זה מטבח משפחתי גדול: מקרר אחד, כיריים אחד, כולם נתקעים אחד בשני — אבל להעביר את המלח לוקח שנייה. Microservices זה מתחם מזון בקניון: לכל דוכן מקרר, צוות ושעות פתיחה משלו — מעולה כשיש 40 טבחים שאחרת היו דורכים אחד על השני, מגוחך אם הצוות שלך הוא שלושה אנשים שמכינים סנדוויץ'. ו-'distributed monolith'? זה מתחם מזון שבו כל הדוכנים חייבים לפתוח ולסגור ביחד וחולקים מקרר אחד בסוף המסדרון."
  },
  sections: [
    {
      h: { en: "What each line on the whiteboard costs", he: "כמה עולה כל קו על הלוח" },
      body: {
        en: `<p>Start with the box you already have. A <strong>monolith</strong> is one deployable unit: one process, usually one repo, and one database. When the orders code needs something from billing, it calls a function. That takes nanoseconds, the compiler checks the types, and both sides can take part in the same database transaction.</p>
<p><strong>Microservices</strong> cut that box into services that are deployed separately. Each one owns its data, and they talk to each other over the network. The cut buys you some real things:</p>
<ul>
<li><strong>Independent deploys.</strong> Each team releases when it is ready.</li>
<li><strong>Independent scaling.</strong> You can grow only the image-resizer, not the whole app.</li>
<li><strong>Fault isolation.</strong> One service can crash while the others keep working.</li>
<li><strong>Freedom of technology.</strong> Each service can use the language and database that suit it.</li>
</ul>
<p>Now look at the bill. A call that took ~50 ns inside the process takes ~0.5–5 ms over the network, and unlike a function call it can fail halfway. This is called a partial failure: billing charged the card, but orders never got the answer. You can't wrap the two in one ACID transaction any more, so you have to handle that case in code.</p>
<p>The bill also has an operations part. To follow one request you need distributed tracing. The interfaces between services become versioned APIs. And everything you had one of, you now have N of: CI pipelines, dashboards and on-call runbooks.</p>
<p>So microservices don't remove complexity. They <em>move</em> it, from the code into the network and the org chart. Sometimes that is a good trade, and sometimes teams trade it back:</p>
<blockquote>💡 Real world: Amazon Prime Video's monitoring team famously moved a distributed (serverless/Step Functions) pipeline back into a single process in 2023 and cut cost by ~90%. Shopify runs one of the largest Rails monoliths on earth — modularized, not split.</blockquote>
<p>Look at Shopify again: one deployable, yet divided on the inside. That is the option missing from the whiteboard.</p>`,
        he: `<p>נתחיל מהקופסה שכבר יש לך. <strong>Monolith</strong> הוא יחידת deploy אחת: process אחד, בדרך כלל repo אחד, ו-database אחד. כשהקוד של orders צריך משהו מ-billing, הוא קורא לפונקציה. זה לוקח ננו-שניות, הקומפיילר בודק את הטיפוסים, ושני הצדדים יכולים להשתתף באותה טרנזקציה.</p>
<p><strong>Microservices</strong> חותכים את הקופסה לשירותים שכל אחד מהם עושה deploy בנפרד. כל שירות מחזיק את הדאטה שלו, והם מדברים ביניהם ברשת. החיתוך הזה נותן לך כמה דברים אמיתיים:</p>
<ul>
<li><strong>Deploy עצמאי.</strong> כל צוות משחרר כשהוא מוכן.</li>
<li><strong>Scaling עצמאי.</strong> אפשר להגדיל רק את ה-image-resizer, בלי כל האפליקציה.</li>
<li><strong>בידוד תקלות.</strong> שירות אחד קורס, והאחרים ממשיכים לעבוד.</li>
<li><strong>חופש טכנולוגי.</strong> כל service בוחר את השפה ואת ה-database שמתאימים לו.</li>
</ul>
<p>עכשיו החשבון. קריאה שלקחה ~50 ns בתוך ה-process לוקחת ~0.5–5 ms ברשת, ובניגוד לקריאה לפונקציה היא יכולה להיכשל באמצע. לזה קוראים partial failure: ה-billing חייב את הכרטיס, אבל ה-orders לא קיבל את התשובה. כבר אי אפשר לעטוף את שניהם בטרנזקציית ACID אחת, ולכן צריך לטפל במקרה הזה בקוד.</p>
<p>לחשבון יש גם חלק תפעולי. כדי לעקוב אחרי בקשה אחת צריך distributed tracing. הממשקים בין השירותים הופכים ל-APIs עם גרסאות. וכל מה שהיה לך ממנו אחד, יש לך עכשיו N: ה-pipelines של CI, הדשבורדים וה-runbooks ל-on-call.</p>
<p>כלומר microservices לא מעלימים סיבוכיות. הם <em>מזיזים</em> אותה, מהקוד אל הרשת ואל המבנה הארגוני. לפעמים זו עסקה טובה, ולפעמים צוותים מחזירים את הסחורה:</p>
<blockquote>💡 מהשטח: הצוות של Prime Video באמזון החזיר ב-2023 pipeline מבוזר (serverless/Step Functions) לתוך process אחד וחתך ~90% מהעלות. Shopify מריצים את אחד ה-monoliths הכי גדולים בעולם ב-Rails — מחולק למודולים, לא מפורק לשירותים.</blockquote>
<p>הסתכל שוב על Shopify: יחידת deploy אחת, ובכל זאת מחולקת מבפנים. זו בדיוק האפשרות שחסרה על הלוח.</p>`
      }
    },
    {
      h: { en: "The option missing from the drawing: a modular monolith", he: "האפשרות שחסרה בציור: modular monolith" },
      body: {
        en: `<p>A <strong>modular monolith</strong> is still one deployable, but inside it is split into modules with hard borders. Each module owns its tables and shows the others one public interface. Nobody is allowed to reach past that interface into the module's internals.</p>
<p>On disk it can look like this. Every module has a public file and a private folder:</p>
<pre>src/
  billing/   api.ts   (public)   internal/ ...   tables: invoices, payments
  catalog/   api.ts   (public)   internal/ ...   tables: products, prices
  orders/    api.ts   (public)   internal/ ...   tables: orders, order_items
# rule: orders may import billing/api.ts, never billing/internal/*</pre>
<p>The comment at the bottom is the whole design. Orders can ask billing for something through <code>billing/api.ts</code>, exactly as it would ask a separate service, but the call is still a function call. You get about 80% of the design benefits of microservices without paying the network tax.</p>
<p>A rule that lives only in people's heads won't survive the first tight deadline, so let a tool enforce it and fail the build. There is one for every ecosystem: ArchUnit (Java), Packwerk (Ruby), dependency-cruiser or Nx module boundaries (TS) and import-linter (Python).</p>
<p>The nice part comes later. When a module really does need its own scaling or its own team, you take it out. Because the seam already exists, that is a weekend of work and not a quarter.</p>
<blockquote>⚠️ Production tip: "No foreign keys across module boundaries" is the rule that makes later extraction possible. Shared tables are the glue that turns microservices into a distributed monolith.</blockquote>
<p>So if the design benefits are available without the network, why do large companies still split? The answer has more to do with people than with code.</p>`,
        he: `<p><strong>Modular monolith</strong> הוא עדיין deployable אחד, אבל מבפנים הוא מחולק למודולים עם גבולות קשיחים. כל מודול מחזיק את הטבלאות שלו ומציג לאחרים interface ציבורי אחד. אסור לאף אחד לעקוף את ה-interface הזה ולהיכנס למודול לקרביים.</p>
<p>כך זה יכול להיראות בדיסק. לכל מודול יש קובץ ציבורי ותיקייה פרטית:</p>
<pre>src/
  billing/   api.ts   (public)   internal/ ...   tables: invoices, payments
  catalog/   api.ts   (public)   internal/ ...   tables: products, prices
  orders/    api.ts   (public)   internal/ ...   tables: orders, order_items
# rule: orders may import billing/api.ts, never billing/internal/*</pre>
<p>ההערה בשורה האחרונה היא כל הרעיון. ה-orders יכול לבקש משהו מ-billing דרך <code>billing/api.ts</code>, בדיוק כמו שהיה מבקש משירות נפרד, אבל הקריאה נשארת קריאה לפונקציה. מקבלים בערך 80% מהיתרונות העיצוביים של microservices, בלי לשלם את מס הרשת.</p>
<p>כלל שקיים רק בראש של אנשים לא ישרוד את הדדליין הלחוץ הראשון, ולכן נותנים לכלי לאכוף אותו ולהפיל את ה-build. יש כלי כזה לכל עולם: ArchUnit (Java), Packwerk (Ruby), dependency-cruiser או module boundaries של Nx (TS), ו-import-linter (Python).</p>
<p>החלק היפה מגיע בהמשך. כשמודול באמת צריך scaling משלו או צוות משלו, מוציאים אותו החוצה. התפר כבר קיים, ולכן זו עבודה של סופ"ש ולא של רבעון.</p>
<blockquote>⚠️ טיפ לפרודקשן: "אין foreign keys בין מודולים" — זה הכלל שמאפשר לחלץ אחר כך. טבלאות משותפות הן הדבק שהופך microservices ל-distributed monolith.</blockquote>
<p>אז אם אפשר לקבל את היתרונות העיצוביים בלי הרשת, למה חברות גדולות בכל זאת מפצלות? התשובה קשורה לאנשים יותר מאשר לקוד.</p>`
      }
    },
    {
      h: { en: "Conway's law: the boxes follow the teams", he: "החוק של Conway: הקופסאות הולכות אחרי הצוותים" },
      body: {
        en: `<p>In 1968 Melvin Conway noticed something that is still true: <em>"Organizations design systems that mirror their own communication structure."</em> If four teams build a compiler, you'll get a four-pass compiler. This is <strong>Conway's law</strong>.</p>
<p>It explains why microservices exist at all: they are a <strong>tool for scaling an organization</strong>. Picture 80 engineers sharing one deploy pipeline. The merge queue becomes the bottleneck, every release turns into a negotiation, and a bug from one team blocks everyone else's Friday.</p>
<p>You can also use the law on purpose. The <strong>Inverse Conway Maneuver</strong> says: shape the teams like the architecture you want, and the architecture will follow. If you want an independent payments service, create a payments team that owns it from end to end, meaning the code, the database and the on-call.</p>
<blockquote>💡 Real world: Team Topologies' "stream-aligned team" is Conway applied on purpose — each team owns a business capability and the services behind it, minimizing cross-team handoffs.</blockquote>
<p>This gives us a simple rule of thumb: one service per team, or a handful, and not ten services per developer. A 6-person startup with 25 microservices doesn't have an architecture, it has a ratio problem.</p>
<p>With that in mind, back to the whiteboard.</p>`,
        he: `<p>ב-1968 Melvin Conway שם לב למשהו שנכון עד היום: <em>"ארגונים מתכננים מערכות שמשקפות את מבנה התקשורת שלהם."</em> אם ארבעה צוותים בונים קומפיילר, יוצא קומפיילר עם ארבעה שלבים. זה <strong>החוק של Conway</strong>.</p>
<p>הוא מסביר למה microservices קיימים בכלל: הם <strong>כלי לסקיילינג של ארגון</strong>. דמיין 80 מפתחים שחולקים pipeline אחד ל-deploy. ה-merge queue הופך לצוואר בקבוק, כל release הוא משא ומתן, ובאג של צוות אחד תוקע לכולם את יום שישי.</p>
<p>אפשר גם להשתמש בחוק בכוונה. ה-<strong>Inverse Conway Maneuver</strong> אומר: בנה את הצוותים בצורה של הארכיטקטורה שאתה רוצה, והיא תבוא אחריהם. אם אתה רוצה payments service עצמאי, הקם צוות payments שמחזיק אותו מקצה לקצה, כלומר את הקוד, את ה-DB ואת ה-on-call.</p>
<blockquote>💡 מהשטח: ה-"stream-aligned team" של Team Topologies זה Conway בכוונה תחילה — כל צוות מחזיק יכולת עסקית ואת השירותים שמאחוריה, ומצמצם handoffs בין צוותים.</blockquote>
<p>מכאן יוצא כלל אצבע פשוט: service אחד לצוות, או קומץ, ולא עשרה services למפתח. לסטארטאפ של 6 אנשים עם 25 microservices אין ארכיטקטורה, יש לו בעיית יחס.</p>
<p>עם זה בראש, נחזור ללוח.</p>`
      }
    },
    {
      h: { en: "Back to the whiteboard: when not to split", he: "חזרה ללוח: מתי לא לפצל" },
      body: {
        en: `<p>Remember the eight people and the nine boxes? Here are the questions to ask before anyone opens a new repo. If one of these describes you, stay with one box for now:</p>
<ul>
<li>The team has fewer than ~15–20 engineers, so nobody is really waiting in line to deploy.</li>
<li>You are still discovering the domain. The borders will move, and moving a border between services is about 10x harder than moving one between modules.</li>
<li>You don't have CI/CD, centralized logs, tracing and some on-call experience yet.</li>
<li>Most of your operations need strong consistency, so they belong in one transaction.</li>
</ul>
<p>What happens to teams that split anyway? Often they end up with a <strong>distributed monolith</strong>, which has all the costs of microservices and none of the benefits. You can recognize it by its smells:</p>
<ul>
<li>You can't deploy service A without deploying B and C "in the right order".</li>
<li>Several services read and write the <strong>same database tables</strong>.</li>
<li>One user request turns into a synchronous chain of 6+ services.</li>
<li>A new version of a shared "common" library forces every service to redeploy.</li>
<li>The integration tests need the whole fleet to be running.</li>
</ul>
<p>All five say the same thing: the services were separated, but the decisions weren't.</p>
<blockquote>⚠️ Production tip: Start monolith-first (Martin Fowler's "MonolithFirst"), modularize hard, extract services along seams that are proven stable and that have a clear owner and a real scaling or deploy-cadence reason.</blockquote>
<p>So the advice to our eight people is to find out what really hurts in a release and fix that, then draw borders <em>inside</em> the box. To see what the network does to a call once you do split, continue to <a href="#/lesson/arch-sync-vs-async">sync vs async communication</a>. If you already have several services and clients calling all of them, go to <a href="#/lesson/arch-api-gateway">API gateway, BFF and service mesh</a>.</p>`,
        he: `<p>זוכר את שמונת האנשים ותשע הקופסאות? אלה השאלות שכדאי לשאול לפני שמישהו פותח repo חדש. אם אחד מהתיאורים האלה מתאים לך, הישאר בינתיים עם קופסה אחת:</p>
<ul>
<li>בצוות יש פחות מ-~15–20 מפתחים, ולכן אף אחד לא באמת מחכה בתור ל-deploy.</li>
<li>אתם עדיין מגלים את הדומיין. הגבולות יזוזו, ולהזיז גבול בין services קשה בערך פי 10 מלהזיז אותו בין מודולים.</li>
<li>עדיין אין לכם CI/CD, לוגים מרוכזים, tracing וקצת ניסיון ב-on-call.</li>
<li>רוב הפעולות דורשות strong consistency, ולכן מקומן בטרנזקציה אחת.</li>
</ul>
<p>ומה קורה לצוותים שמפצלים בכל זאת? הרבה פעמים הם מגיעים ל-<strong>distributed monolith</strong>, שיש בו את כל העלויות של microservices ואף אחד מהיתרונות. מזהים אותו לפי הריח:</p>
<ul>
<li>אי אפשר לעשות deploy ל-service A בלי B ו-C "בסדר הנכון".</li>
<li>כמה services קוראים וכותבים <strong>לאותן טבלאות</strong>.</li>
<li>בקשה אחת של משתמש הופכת לשרשרת סינכרונית של 6+ services.</li>
<li>גרסה חדשה של library "common" משותפת מכריחה deploy לכל השירותים.</li>
<li>טסטי האינטגרציה דורשים שכל הצי יהיה למעלה.</li>
</ul>
<p>כל החמישה אומרים אותו דבר: הפרידו את השירותים, אבל לא את ההחלטות.</p>
<blockquote>⚠️ טיפ לפרודקשן: מתחילים monolith-first (ה-"MonolithFirst" של Martin Fowler), מחלקים למודולים בנוקשות, ומוציאים services רק לאורך תפרים שהוכחו כיציבים, שיש להם בעלים ברור וסיבה אמיתית של scaling או קצב deploy.</blockquote>
<p>לכן העצה לשמונת האנשים שלנו היא לברר מה באמת כואב ב-release ולתקן את זה, ואז לצייר גבולות <em>בתוך</em> הקופסה. כדי לראות מה הרשת עושה לקריאה אחרי שכבר פיצלת, המשך אל <a href="#/lesson/arch-sync-vs-async">תקשורת סינכרונית מול אסינכרונית</a>. אם כבר יש לך כמה services ולקוחות שקוראים לכולם, עבור אל <a href="#/lesson/arch-api-gateway">השיעור על API gateway, BFF ו-service mesh</a>.</p>`
      }
    }
  ],
  diagram:
`  MONOLITH                      MICROSERVICES
 +-----------------+           +-------+   +--------+   +---------+
 | orders          |           |orders |-->|billing |   |catalog  |
 | billing  (calls)|           +---+---+   +---+----+   +----+----+
 | catalog  ~50ns  |               |  HTTP/gRPC ~1-5ms      |
 +--------+--------+           +---v---+   +---v----+   +----v----+
          |                    | DB-o  |   | DB-b   |   | DB-c    |
      +---v---+                +-------+   +--------+   +---------+
      |  DB   |
      +-------+        DISTRIBUTED MONOLITH = the right side,
                       but all three services share ONE DB  :(`,
  handsOn: [
    { cmd: "npx dependency-cruiser --validate .dependency-cruiser.js src", what: { en: "Enforce module boundaries in a TS/JS modular monolith — fail CI when orders/ imports billing/internal.", he: "אוכפים גבולות מודולים ב-modular monolith של TS/JS — CI נכשל כש-orders/ מייבא מ-billing/internal." } },
    { cmd: "git log --since=3.months --name-only --format='' | cut -d/ -f1-2 | sort | uniq -c | sort -rn | head", what: { en: "Find which directories change most often — modules that always change together are bad candidates to split apart.", he: "מוצאים אילו תיקיות משתנות הכי הרבה — מודולים שמשתנים תמיד ביחד הם מועמדים גרועים לפיצול." } },
    { cmd: "psql -c \"SELECT usename, count(*) FROM pg_stat_activity GROUP BY usename;\"", what: { en: "See which services (DB users) hit the same database — multiple service users on one schema smells like a distributed monolith.", he: "רואים אילו services (משתמשי DB) מתחברים לאותו database — כמה services על אותה schema מריח כמו distributed monolith." } }
  ],
  mnemonic: {
    en: "\"Split teams, then split code\" — Conway first, Kubernetes later. And remember MONO: Modules, Ownership, No shared tables, Only then extract.",
    he: "\"קודם מפצלים צוותים, אחר כך קוד\" — Conway קודם, Kubernetes אחר כך. וזכור MONO: Modules, Ownership, No shared tables, Only then extract."
  },
  pitfalls: [
    { en: "Splitting by technical layer (a 'database service', a 'validation service') instead of by business capability — every feature now touches every service.", he: "פיצול לפי שכבה טכנית ('database service', 'validation service') במקום לפי יכולת עסקית — עכשיו כל פיצ'ר נוגע בכל השירותים." },
    { en: "Sharing a database between services 'temporarily'. Temporary schemas are forever, and now no one can change a column.", he: "לחלוק database בין services 'זמנית'. schemas זמניות הן לנצח, ועכשיו אף אחד לא יכול לשנות עמודה." },
    { en: "Going microservices before having observability: without tracing and correlation IDs, debugging a cross-service bug is archaeology.", he: "ללכת על microservices לפני שיש observability: בלי tracing ו-correlation IDs, דיבאג של באג חוצה-שירותים הוא ארכיאולוגיה." },
    { en: "Nano-services: one service per function. You pay network latency and ops overhead for code that should be a method.", he: "Nano-services: service לכל פונקציה. משלמים latency רשת ותקורת תפעול על קוד שהיה צריך להיות method." }
  ],
  interview: [
    {
      q: { en: "Your 8-person startup wants to rewrite its monolith into microservices. What do you advise?", he: "סטארטאפ של 8 אנשים רוצה לשכתב את ה-monolith ל-microservices. מה תמליץ?" },
      a: { en: "Usually don't. Identify the actual pain (slow deploys? one hot component? test suite?) and fix it directly. Modularize the monolith with enforced boundaries and per-module tables. Extract a service only for a concrete reason — independent scaling, a separate team, a different runtime — and invest in CI/CD and tracing first.", he: "בדרך כלל לא. מזהים מה הכאב האמיתי (deploy איטי? רכיב אחד חם? test suite?) ומטפלים בו ישירות. מחלקים את ה-monolith למודולים עם גבולות אכופים וטבלאות לכל מודול. מוציאים service רק מסיבה קונקרטית — scaling עצמאי, צוות נפרד, runtime שונה — ומשקיעים קודם ב-CI/CD וב-tracing." }
    },
    {
      q: { en: "What is a distributed monolith and how do you detect one?", he: "מה זה distributed monolith ואיך מזהים אחד?" },
      a: { en: "Services that are deployed separately but are tightly coupled: lockstep deploys, shared DB tables, long synchronous call chains, shared libraries forcing coordinated releases. Detect it via deploy logs (services always released together), DB access audits, and trace waterfalls showing deep sync chains.", he: "שירותים שעושים deploy בנפרד אבל צמודים זה לזה: deploys בצעד אחיד, טבלאות DB משותפות, שרשראות קריאה סינכרוניות ארוכות, libraries משותפות שמכריחות releases מתואמים. מזהים דרך לוגים של deploys (שירותים שתמיד יוצאים ביחד), ביקורת גישה ל-DB, ו-trace waterfalls שמראים שרשראות סינכרוניות עמוקות." }
    }
  ],
  quiz: [
    {
      q: { en: "According to Conway's law, the main driver for adopting microservices should be:", he: "לפי החוק של Conway, המניע העיקרי לאמץ microservices צריך להיות:" },
      options: [
        { en: "Better raw performance, since services run in parallel", he: "ביצועים טובים יותר, כי השירותים רצים במקביל" },
        { en: "Letting many teams develop and deploy independently", he: "לאפשר לצוותים רבים לפתח ולעשות deploy באופן עצמאי" },
        { en: "Making it possible to use Kubernetes", he: "לאפשר שימוש ב-Kubernetes" },
        { en: "Reducing the total amount of code", he: "להקטין את כמות הקוד הכוללת" }
      ],
      answer: 1,
      explain: { en: "Microservices are an organizational scaling tool. Performance usually gets worse (network hops), and total code grows.", he: "Microservices הם כלי לסקיילינג ארגוני. ביצועים בדרך כלל דווקא נפגעים (hops ברשת), וכמות הקוד גדלה." }
    },
    {
      q: { en: "Which is the strongest sign of a distributed monolith?", he: "מה הסימן הכי חזק ל-distributed monolith?" },
      options: [
        { en: "Services are written in different languages", he: "השירותים כתובים בשפות שונות" },
        { en: "Each service has its own CI pipeline", he: "לכל service יש CI pipeline משלו" },
        { en: "Three services must be deployed together in a specific order", he: "שלושה services חייבים לעלות ביחד בסדר מסוים" },
        { en: "Services communicate through a message broker", he: "השירותים מתקשרים דרך message broker" }
      ],
      answer: 2,
      explain: { en: "Lockstep deploys mean the services aren't independent — you have the coupling of a monolith plus the network.", he: "deploys בצעד אחיד אומרים שהשירותים לא עצמאיים — יש לך את הצימוד של monolith פלוס הרשת." }
    },
    {
      q: { en: "What makes a modular monolith easy to split later?", he: "מה הופך modular monolith לקל לפיצול בהמשך?" },
      options: [
        { en: "Each module owns its own tables and exposes only a public interface", he: "כל מודול מחזיק את הטבלאות שלו וחושף רק interface ציבורי" },
        { en: "All modules share one ORM model for consistency", he: "כל המודולים חולקים מודל ORM אחד לשם עקביות" },
        { en: "Modules call each other via HTTP on localhost", he: "המודולים קוראים זה לזה ב-HTTP על localhost" },
        { en: "Using a single global transaction for every request", he: "שימוש בטרנזקציה גלובלית אחת לכל בקשה" }
      ],
      answer: 0,
      explain: { en: "Data ownership + narrow interfaces create the seam. Shared ORM models and cross-module transactions are exactly what makes extraction painful.", he: "בעלות על הדאטה + interfaces צרים יוצרים את התפר. מודל ORM משותף וטרנזקציות חוצות-מודולים הם בדיוק מה שהופך חילוץ לכואב." }
    }
  ],
  related: ["arch-api-gateway", "arch-sync-vs-async", "arch-event-driven"]
});

INFRA.lessons.push({
  id: "arch-api-gateway",
  track: "architecture",
  order: 2,
  icon: "🚪",
  level: 2,
  minutes: 15,
  title: { en: "API Gateway, BFF & Service Mesh", he: "API Gateway, BFF ו-Service Mesh" },
  tldr: {
    en: "The gateway guards the front door (north-south traffic); the service mesh polices the hallways between services (east-west traffic).",
    he: "ה-Gateway שומר על הדלת הראשית (תעבורת north-south); ה-service mesh שוטר במסדרונות בין השירותים (תעבורת east-west)."
  },
  intro: {
    en: `<p>A mobile developer sends you a message: "To show the home screen I call three of your services. Each one has a different address, one of them checks the login token differently from the others, and on a train the screen takes forever." The next day the security team asks a separate question: is the traffic between your services encrypted?</p>
<p>Both questions are about traffic, but in two different directions. One is traffic that comes in from outside, and the other moves between the services themselves. By the end of this lesson you'll know which tool takes care of each direction, how services find each other in the first place, and which of these tools you can live without.</p>`,
    he: `<p>מפתח מובייל שולח לך הודעה: "כדי להציג את מסך הבית אני קורא לשלושה שירותים שלכם. לכל אחד יש כתובת אחרת, אחד מהם בודק את ה-token של הלוגין אחרת מהאחרים, וברכבת המסך לוקח נצח". למחרת צוות האבטחה שואל שאלה אחרת לגמרי: התעבורה בין השירותים שלכם מוצפנת?</p>
<p>שתי השאלות עוסקות בתעבורה, אבל בשני כיוונים שונים. האחת היא תעבורה שנכנסת מבחוץ, והשנייה זזה בין השירותים עצמם. בסוף השיעור תדע איזה כלי מטפל בכל כיוון, איך שירותים בכלל מוצאים זה את זה, ובלי אילו מהכלים האלה אפשר להסתדר.</p>`
  },
  analogy: {
    en: "An API gateway is the hotel reception: it checks your ID, tells you which room to go to, and refuses you if you've asked for 500 towels this minute. A BFF is a personal concierge per guest type — one for families, one for business travelers. The service mesh is the hotel's internal phone system with a security guard on every floor: staff calls between rooms are encrypted, retried if the line drops, and logged.",
    he: "API gateway זה דלפק הקבלה במלון: בודק תעודה, אומר לך לאיזה חדר ללכת, ומסרב אם ביקשת 500 מגבות בדקה האחרונה. BFF זה קונסיירז' אישי לכל סוג אורח — אחד למשפחות, אחד לאנשי עסקים. ה-service mesh זה מערכת הטלפונים הפנימית של המלון עם מאבטח בכל קומה: שיחות בין חדרים מוצפנות, מנסים שוב אם הקו נפל, והכול מתועד."
  },
  sections: [
    {
      h: { en: "One front door: the API gateway", he: "דלת כניסה אחת: ה-API gateway" },
      body: {
        en: `<p>Let's start with the traffic from outside. Without a front door, every client has to know the address of every service, and every service has to check tokens, limit abusers and handle TLS on its own.</p>
<p>An <strong>API gateway</strong> is a reverse proxy at the edge of the system. Clients get one address, and the work that every service needs is done once, in one place:</p>
<ul>
<li><strong>Routing.</strong> <code>/api/orders/*</code> goes to orders-svc and <code>/api/users/*</code> goes to users-svc. Versions such as <code>/v1</code> and <code>/v2</code> are handled here too.</li>
<li><strong>Authentication.</strong> The gateway validates the JWT, OAuth2 token or API key once, and passes the identity on to the services in headers.</li>
<li><strong>Rate limits and quotas.</strong> For example 100 req/s per API key, and a 429 for whoever goes over.</li>
<li><strong>Aggregation.</strong> One call from the client goes out to 3 services and comes back as one merged answer.</li>
</ul>
<p>The same place is also convenient for TLS termination, CORS, changing requests and responses, caching, a WAF and logging.</p>
<p>Here is a small part of such a configuration, in Kong's declarative format. Look at which path it catches, and what happens on the way to the service:</p>
<pre># Kong declarative config
services:
- name: orders
  url: http://orders.svc.cluster.local:8080
  routes: [{ paths: ["/api/orders"] }]
  plugins:
  - name: jwt
  - name: rate-limiting
    config: { second: 100, policy: redis }</pre>
<p>Anything under <code>/api/orders</code> reaches the orders service only after two plugins have run. The first checks the JWT and the second allows 100 requests per second. The counters are kept in Redis (<code>policy: redis</code>), so several gateway instances share one count.</p>
<p>Kong is only one choice. AWS API Gateway, Azure API Management, Apigee, Envoy Gateway, Traefik and NGINX do similar work, and Kubernetes has a standard way to describe it, the Kubernetes Gateway API.</p>
<blockquote>⚠️ Production tip: Keep business logic OUT of the gateway. Once it starts knowing about discount rules, it's a bottleneck monolith every team must change.</blockquote>
<p>The gateway solves the three addresses and the token. The slow screen on the train is still there, because the phone still makes three calls.</p>`,
        he: `<p>נתחיל בתעבורה שמגיעה מבחוץ. בלי דלת כניסה, כל לקוח צריך להכיר את הכתובת של כל service, וכל service צריך לבדוק tokens, להגביל מתעללים ולטפל ב-TLS בעצמו.</p>
<p><strong>API gateway</strong> הוא reverse proxy בקצה המערכת. הלקוחות מקבלים כתובת אחת, והעבודה שכל service צריך נעשית פעם אחת, במקום אחד:</p>
<ul>
<li><strong>Routing.</strong> הנתיב <code>/api/orders/*</code> מגיע ל-orders-svc, והנתיב <code>/api/users/*</code> מגיע ל-users-svc. גם גרסאות כמו <code>/v1</code> ו-<code>/v2</code> מטופלות כאן.</li>
<li><strong>Auth.</strong> ה-gateway מאמת את ה-JWT, את ה-OAuth2 token או את ה-API key פעם אחת, ומעביר את הזהות לשירותים ב-headers.</li>
<li><strong>Rate limits ו-quotas.</strong> למשל 100 req/s לכל API key, ו-429 למי שחורג.</li>
<li><strong>Aggregation.</strong> קריאה אחת של הלקוח יוצאת ל-3 services וחוזרת כתשובה אחת מאוחדת.</li>
</ul>
<p>זה גם מקום נוח ל-TLS termination, ל-CORS, לטרנספורמציה של request ו-response, ל-caching, ל-WAF וללוגים.</p>
<p>הנה חלק קטן מקונפיגורציה כזו, בפורמט הדקלרטיבי של Kong. שים לב איזה נתיב היא תופסת, ומה קורה בדרך ל-service:</p>
<pre># Kong declarative config
services:
- name: orders
  url: http://orders.svc.cluster.local:8080
  routes: [{ paths: ["/api/orders"] }]
  plugins:
  - name: jwt
  - name: rate-limiting
    config: { second: 100, policy: redis }</pre>
<p>כל מה שמתחת ל-<code>/api/orders</code> מגיע לשירות ההזמנות רק אחרי ששני plugins רצו. הראשון בודק את ה-JWT והשני מאפשר 100 בקשות בשנייה. המונים נשמרים ב-Redis (<code>policy: redis</code>), ולכן כמה instances של ה-gateway חולקים ספירה אחת.</p>
<p>Kong הוא רק אפשרות אחת. גם AWS API Gateway, Azure API Management, Apigee, Envoy Gateway, Traefik ו-NGINX עושים עבודה דומה, ול-Kubernetes יש דרך סטנדרטית לתאר אותה, ה-Kubernetes Gateway API.</p>
<blockquote>⚠️ טיפ לפרודקשן: לוגיקה עסקית לא נכנסת ל-gateway. ברגע שהוא מתחיל לדעת על חוקי הנחות — הוא הופך ל-monolith צוואר בקבוק שכל צוות צריך לשנות.</blockquote>
<p>ה-gateway פתר את שלוש הכתובות ואת ה-token. המסך האיטי ברכבת עדיין כאן, כי הטלפון עדיין עושה שלוש קריאות.</p>`
      }
    },
    {
      h: { en: "The slow screen: a backend for each frontend", he: "המסך האיטי: backend לכל frontend" },
      body: {
        en: `<p>Why not simply build one API that is good for everybody? Because the clients want opposite things. A phone on 4G wants small answers and few round-trips. The web dashboard wants rich data. Partners want a stable, versioned contract that never surprises them. One generic API for web, iOS, Android and partners serves nobody well.</p>
<p>The <strong>BFF pattern</strong>, short for Backend for Frontend, gives each kind of client a thin backend of its own. The team that owns the frontend owns its BFF as well.</p>
<p>Back to our home screen. The mobile BFF calls orders, users and recommendations in parallel and returns one compact JSON, cut to the size of that screen. On a mobile network with a round-trip time (RTT) of 150 ms, one round-trip instead of three saves about 300 ms that the user can feel. The three calls still happen, but inside the datacenter, where the distance is short.</p>
<p>A GraphQL server is often used as a BFF, because it lets the client choose the shape of the answer.</p>
<blockquote>💡 Real world: SoundCloud popularized BFF; Netflix ran per-device adapter layers for years. A common layout is: edge gateway (auth, rate limit, TLS) → BFF per client (aggregation, shaping) → domain services.</blockquote>
<p>One warning sign to watch for: business rules that appear in two BFFs. If both of them know how to calculate a discount, push that logic down into a domain service.</p>
<p>So far we've looked at everything that enters from outside. The security team, however, asked about what happens between the services.</p>`,
        he: `<p>למה לא לבנות פשוט API אחד שטוב לכולם? כי הלקוחות רוצים דברים הפוכים. טלפון על 4G רוצה תשובות קטנות ומעט round-trips. הדשבורד ב-web רוצה דאטה עשיר. שותפים רוצים חוזה יציב עם גרסאות, שלא מפתיע אותם אף פעם. API גנרי אחד ל-web, iOS, Android ולשותפים לא משרת בסוף אף אחד טוב.</p>
<p><strong>תבנית BFF</strong>, קיצור של Backend for Frontend, נותנת לכל סוג לקוח backend דק משלו. הצוות שמחזיק את ה-frontend מחזיק גם את ה-BFF שלו.</p>
<p>בחזרה למסך הבית שלנו. ה-BFF של המובייל קורא ל-orders, ל-users ול-recommendations במקביל, ומחזיר JSON קומפקטי אחד שתפור למסך הזה. ברשת סלולרית עם RTT (זמן הלוך ושוב) של 150 ms, סיבוב אחד במקום שלושה חוסך בערך 300 ms שהמשתמש מרגיש. שלוש הקריאות עדיין קורות, אבל עכשיו הן רצות בתוך ה-datacenter, שם המרחק קצר.</p>
<p>הרבה פעמים משתמשים ב-GraphQL server כ-BFF, כי הוא נותן ללקוח לבחור את צורת התשובה.</p>
<blockquote>💡 מהשטח: SoundCloud הפכו את BFF לפופולרי; Netflix הריצו שכבות adapter לכל סוג מכשיר במשך שנים. מבנה נפוץ: edge gateway (auth, rate limit, TLS) ← BFF לכל לקוח (aggregation, עיצוב התשובה) ← domain services.</blockquote>
<p>יש סימן אזהרה אחד שכדאי לחפש: חוקים עסקיים שמופיעים בשני BFFs. אם שניהם יודעים לחשב הנחה, הורד את הלוגיקה הזו ל-domain service.</p>
<p>עד כאן הסתכלנו על כל מה שנכנס מבחוץ. אבל צוות האבטחה שאל מה קורה בין השירותים עצמם.</p>`
      }
    },
    {
      h: { en: "Traffic in the hallways: the service mesh", he: "התעבורה במסדרונות: ה-service mesh" },
      body: {
        en: `<p>Traffic that comes from outside is often called north-south, and traffic between services is called east-west. You could add TLS, retries and timeouts to the code of every service. A <strong>service mesh</strong> does it without touching the code. Istio, Linkerd, Consul Connect and Cilium are the well-known ones.</p>
<p>In the classic design, a small <strong>sidecar proxy</strong> is injected next to every pod: Envoy in Istio, linkerd2-proxy in Linkerd. All the pod's traffic passes through it. The proxies, which do the work, are called the <em>data plane</em>, and the component that tells them what to do is the <em>control plane</em>. Newer modes, such as Istio ambient and Cilium, replace the proxy in every pod with one per node.</p>
<p>Because every call passes through a proxy, every service gets the same things:</p>
<ul>
<li><strong>mTLS</strong> everywhere, with certificates that rotate on their own and no application code.</li>
<li><strong>Retries, timeouts and circuit breaking</strong> that are written as policy.</li>
<li><strong>Traffic splitting</strong> for a canary release, for example 95% to v1 and 5% to v2.</li>
<li>The same golden-signal metrics and trace spans for every hop.</li>
</ul>
<p>This is what the canary looks like in Istio. Look at the two weights, and then at the last two lines:</p>
<pre>apiVersion: networking.istio.io/v1
kind: VirtualService
metadata: { name: reviews }
spec:
  hosts: [reviews]
  http:
  - route:
    - { destination: { host: reviews, subset: v1 }, weight: 95 }
    - { destination: { host: reviews, subset: v2 }, weight: 5 }
    retries: { attempts: 2, perTryTimeout: 300ms, retryOn: "5xx,reset" }
    timeout: 1s</pre>
<p>Five requests out of a hundred reach v2, and nobody changed the calling service. A request that ends in a 5xx or a broken connection is tried again, twice at most and 300 ms per try, and the whole thing has to finish within one second.</p>
<blockquote>⚠️ Production tip: A mesh costs ~1–3 ms p99 per hop and real memory per sidecar. With 5 services you probably don't need one; with 150 and a compliance requirement for mTLS, you probably do.</blockquote>
<p>One question is left. The gateway, the BFF and the mesh all send traffic "to the orders service". How do they know where it is?</p>`,
        he: `<p>לתעבורה שמגיעה מבחוץ קוראים בדרך כלל north-south, ולתעבורה בין שירותים קוראים east-west. אפשר להוסיף TLS, retries ו-timeouts לקוד של כל service. <strong>Service mesh</strong> עושה את זה בלי לגעת בקוד. המוכרים הם Istio, Linkerd, Consul Connect ו-Cilium.</p>
<p>במבנה הקלאסי מוזרק <strong>sidecar proxy</strong> קטן ליד כל pod: Envoy ב-Istio, ו-linkerd2-proxy ב-Linkerd. כל התעבורה של ה-pod עוברת דרכו. ל-proxies, שעושים את העבודה, קוראים <em>data plane</em>, ולרכיב שאומר להם מה לעשות קוראים <em>control plane</em>. מצבים חדשים יותר, כמו Istio ambient ו-Cilium, מחליפים את ה-proxy שבכל pod ב-proxy אחד לכל node.</p>
<p>כל קריאה עוברת דרך proxy, ולכן כל השירותים מקבלים את אותם דברים:</p>
<ul>
<li><strong>mTLS</strong> בכל מקום, עם תעודות שמתחלפות לבד ובלי קוד באפליקציה.</li>
<li><strong>Retries, timeouts ו-circuit breaking</strong> שכתובים כ-policy.</li>
<li><strong>Traffic splitting</strong> בשביל canary, למשל 95% ל-v1 ו-5% ל-v2.</li>
<li>אותן מטריקות של golden signals ואותם trace spans לכל hop.</li>
</ul>
<p>כך נראה ה-canary ב-Istio. הסתכל על שני ה-weights, ואחר כך על שתי השורות האחרונות:</p>
<pre>apiVersion: networking.istio.io/v1
kind: VirtualService
metadata: { name: reviews }
spec:
  hosts: [reviews]
  http:
  - route:
    - { destination: { host: reviews, subset: v1 }, weight: 95 }
    - { destination: { host: reviews, subset: v2 }, weight: 5 }
    retries: { attempts: 2, perTryTimeout: 300ms, retryOn: "5xx,reset" }
    timeout: 1s</pre>
<p>חמש בקשות מתוך מאה מגיעות ל-v2, ואף אחד לא שינה את השירות שקורא. בקשה שנגמרת ב-5xx או בחיבור שנשבר מקבלת ניסיון חוזר, לכל היותר פעמיים ועם 300 ms לכל ניסיון, והכול חייב להסתיים בתוך שנייה אחת.</p>
<blockquote>⚠️ טיפ לפרודקשן: mesh עולה ~1–3 ms ב-p99 לכל hop וזיכרון אמיתי לכל sidecar. עם 5 services כנראה לא צריך; עם 150 ודרישת compliance ל-mTLS — כנראה שכן.</blockquote>
<p>נשארה שאלה אחת. ה-gateway, ה-BFF וה-mesh שולחים כולם תעבורה "לשירות ההזמנות". איך הם יודעים איפה הוא נמצא?</p>`
      }
    },
    {
      h: { en: "Where is orders-svc right now?", he: "איפה orders-svc נמצא עכשיו?" },
      body: {
        en: `<p>In a dynamic environment, pods come and go every few minutes, and each new one gets a new IP. <strong>Service discovery</strong> is the mechanism that answers the question "where is it right now?", and there are two common ways to do it.</p>
<p>The first is <strong>DNS</strong>, and it is what Kubernetes uses. The name <code>orders.prod.svc.cluster.local</code> resolves to a stable ClusterIP. Behind it, kube-proxy or eBPF spreads the connections between the healthy pod IPs, which are listed in objects called EndpointSlices. The second is a <strong>registry</strong>: services register themselves in Consul, Eureka or etcd, together with health checks, and clients or proxies ask the registry.</p>
<p>Then someone has to pick the instance. In <strong>client-side</strong> discovery the caller chooses, as in gRPC with xDS or Netflix Ribbon. In <strong>server-side</strong> discovery a load balancer chooses for it, as in a Kubernetes Service or an AWS ALB. The difference sounds academic until you meet this one:</p>
<blockquote>💡 Real world: gRPC uses long-lived HTTP/2 connections, so a plain K8s ClusterIP balances <em>connections</em>, not requests — one pod can get all the traffic. Fix: a mesh, a headless Service with client-side balancing, or an L7 proxy.</blockquote>
<p>Whichever way you choose, health checks matter as much as the list itself. An instance that is registered but sick is worse than one that is missing, because traffic keeps going to it.</p>
<p>Now we can answer both messages from the beginning. The mobile developer gets one address from the gateway and one call from a BFF. The security team gets mTLS from a mesh, if the number of services justifies one. What to remember: the gateway guards the front door, the mesh looks after the hallways, and discovery is the list of room numbers. From here you can compare products in <a href="#/lesson/api-gateways-compare">the lesson on API gateways</a>, or see how to choose sane retries and timeouts in <a href="#/lesson/arch-resilience">resilience patterns</a>.</p>`,
        he: `<p>בסביבה דינמית, pods עולים ויורדים כל כמה דקות, וכל אחד חדש מקבל IP חדש. <strong>Service discovery</strong> הוא המנגנון שעונה על השאלה "איפה הוא עכשיו?", ויש שתי דרכים נפוצות לעשות את זה.</p>
<p>הראשונה היא <strong>DNS</strong>, וזו הדרך של Kubernetes. השם <code>orders.prod.svc.cluster.local</code> מתורגם ל-ClusterIP יציב. מאחוריו kube-proxy או eBPF מפזרים את החיבורים בין ה-IPs של ה-pods הבריאים, שרשומים ב-objects בשם EndpointSlices. השנייה היא <strong>registry</strong>: השירותים נרשמים ב-Consul, ב-Eureka או ב-etcd, יחד עם health checks, והלקוחות או ה-proxies שואלים את ה-registry.</p>
<p>אחר כך מישהו צריך לבחור instance. ב-discovery מסוג <strong>client-side</strong> הקורא בוחר, כמו ב-gRPC עם xDS או ב-Netflix Ribbon. ב-discovery מסוג <strong>server-side</strong> יש load balancer שבוחר בשבילו, כמו Service ב-Kubernetes או AWS ALB. ההבדל נשמע אקדמי, עד שפוגשים את המקרה הזה:</p>
<blockquote>💡 מהשטח: gRPC משתמש בחיבורי HTTP/2 ארוכים, אז ClusterIP רגיל ב-K8s מאזן <em>חיבורים</em>, לא בקשות — pod אחד יכול לחטוף את כל התעבורה. הפתרון: mesh, headless Service עם איזון בצד הלקוח, או proxy ב-L7.</blockquote>
<p>בכל דרך שתבחר, ה-health checks חשובים כמו הרשימה עצמה. instance שרשום אבל חולה גרוע יותר מ-instance שחסר, כי התעבורה ממשיכה להגיע אליו.</p>
<p>עכשיו אפשר לענות על שתי ההודעות מההתחלה. מפתח המובייל מקבל כתובת אחת מה-gateway וקריאה אחת מ-BFF. צוות האבטחה מקבל mTLS מ-mesh, אם מספר השירותים מצדיק אותו. מה לזכור: ה-gateway שומר על דלת הכניסה, ה-mesh מטפל במסדרונות, וה-discovery הוא רשימת מספרי החדרים. מכאן אפשר להשוות בין מוצרים ב<a href="#/lesson/api-gateways-compare">שיעור על API gateways</a>, או לראות איך בוחרים retries ו-timeouts הגיוניים ב<a href="#/lesson/arch-resilience">שיעור על תבניות resilience</a>.</p>`
      }
    }
  ],
  diagram:
`            NORTH-SOUTH                         EAST-WEST (mesh)
  [web] [mobile] [partner]
     |      |        |
  +--v------v--------v--+      +-----------------+    +-----------------+
  |    API GATEWAY      |      | orders | envoy  |<-->| billing | envoy |
  | TLS auth ratelimit  |----->+-----------------+mTLS+-----------------+
  +--+-----------+------+              ^  control plane (istiod) pushes
     |           |                     |  routes, certs, retry policy
  [web BFF]  [mobile BFF] ---> domain services`,
  handsOn: [
    { cmd: "for i in $(seq 1 120); do curl -s -o /dev/null -w '%{http_code}\\n' -H 'apikey: demo' https://api.example.com/orders; done | sort | uniq -c", what: { en: "Hammer a rate-limited endpoint and count 200s vs 429s to see the gateway's limiter kick in.", he: "מפציצים endpoint עם rate limit וסופרים 200 מול 429 כדי לראות את ה-limiter של ה-gateway נכנס לפעולה." } },
    { cmd: "kubectl get endpointslices -l kubernetes.io/service-name=orders -o wide", what: { en: "See the actual pod IPs behind a Service — this is Kubernetes service discovery.", he: "רואים את ה-IPs האמיתיים של ה-pods מאחורי Service — זה ה-service discovery של Kubernetes." } },
    { cmd: "istioctl proxy-config routes deploy/orders -o json | head -50", what: { en: "Inspect the routes, retries and timeouts that Istio pushed into the Envoy sidecar.", he: "בודקים את ה-routes, retries ו-timeouts ש-Istio דחף ל-Envoy sidecar." } },
    { cmd: "linkerd viz stat deploy -n prod", what: { en: "Per-deployment success rate, RPS and p50/p95/p99 latency — for free from the mesh.", he: "Success rate, RPS ו-latency של p50/p95/p99 לכל deployment — במתנה מה-mesh." } }
  ],
  mnemonic: {
    en: "Gateway = \"RARA\": Route, Authenticate, Rate-limit, Aggregate. Mesh = \"Mesh handles the Mess between services\" (mTLS, retries, splits).",
    he: "Gateway = \"RARA\": Route, Authenticate, Rate-limit, Aggregate. Mesh = \"ה-Mesh מסדר את הבלגן בין השירותים\" (mTLS, retries, splits)."
  },
  pitfalls: [
    { en: "Retries configured both in the app and in the mesh (and the gateway): 3 x 3 x 3 = 27 attempts against a struggling service — a self-inflicted DDoS.", he: "Retries מוגדרים גם באפליקציה וגם ב-mesh (וגם ב-gateway): 3 x 3 x 3 = 27 ניסיונות מול service שכבר מתקשה — DDoS עצמי." },
    { en: "The gateway as a single point of failure: run it with multiple replicas across zones and give it its own capacity plan.", he: "ה-gateway כ-single point of failure: מריצים כמה replicas על כמה zones ונותנים לו capacity plan משלו." },
    { en: "Trusting identity headers (X-User-Id) from anywhere — internal services must only accept them from the gateway/mesh, or anyone inside the network can impersonate users.", he: "לסמוך על headers של זהות (X-User-Id) מכל מקום — שירותים פנימיים חייבים לקבל אותם רק מה-gateway/mesh, אחרת כל מי שבתוך הרשת יכול להתחזות למשתמשים." }
  ],
  interview: [
    {
      q: { en: "API gateway vs service mesh — do you need both?", he: "API gateway מול service mesh — צריך את שניהם?" },
      a: { en: "They solve different directions. The gateway handles north-south: external clients, auth, rate limits, API products. The mesh handles east-west: mTLS, retries, traffic shifting and telemetry between internal services. Small systems need only a gateway; large ones often run both, sometimes with the same Envoy technology underneath.", he: "הם פותרים כיוונים שונים. ה-gateway מטפל ב-north-south: לקוחות חיצוניים, auth, rate limits, מוצרי API. ה-mesh מטפל ב-east-west: mTLS, retries, traffic shifting ו-telemetry בין שירותים פנימיים. מערכות קטנות צריכות רק gateway; גדולות מריצות לעתים קרובות את שניהם, לפעמים עם אותו Envoy מתחת." }
    },
    {
      q: { en: "Why might a gRPC service behind a Kubernetes ClusterIP have one hot pod?", he: "למה service של gRPC מאחורי ClusterIP ב-Kubernetes יכול לקבל pod אחד חם?" },
      a: { en: "ClusterIP balances at L4 per connection. gRPC multiplexes all requests over one long-lived HTTP/2 connection, so all of a client's requests stick to one pod. Use L7 balancing: a service mesh, a headless Service with gRPC client-side load balancing, or periodic connection recycling (MaxConnectionAge).", he: "ClusterIP מאזן ב-L4 לפי חיבור. gRPC מרכז את כל הבקשות על חיבור HTTP/2 אחד ארוך, כך שכל הבקשות של לקוח נדבקות ל-pod אחד. הפתרון: איזון ב-L7 — service mesh, headless Service עם load balancing בצד הלקוח של gRPC, או מחזור חיבורים תקופתי (MaxConnectionAge)." }
    }
  ],
  quiz: [
    {
      q: { en: "Which responsibility does NOT belong in an API gateway?", he: "איזו אחריות לא שייכת ל-API gateway?" },
      options: [
        { en: "Validating JWTs", he: "אימות JWTs" },
        { en: "Per-API-key rate limiting", he: "Rate limiting לכל API key" },
        { en: "Calculating order discounts based on customer tier", he: "חישוב הנחות להזמנה לפי דרגת לקוח" },
        { en: "Routing /v2 paths to a new service version", he: "ניתוב נתיבי /v2 לגרסה חדשה של service" }
      ],
      answer: 2,
      explain: { en: "Discount rules are business logic and belong in a domain service. Auth, rate limiting and routing are classic cross-cutting gateway concerns.", he: "חוקי הנחות הם לוגיקה עסקית ושייכים ל-domain service. Auth, rate limiting ו-routing הם cross-cutting concerns קלאסיים של gateway." }
    },
    {
      q: { en: "In Istio's classic mode, what actually enforces mTLS between two pods?", he: "ב-Istio במצב הקלאסי, מה בפועל אוכף mTLS בין שני pods?" },
      options: [
        { en: "The application code using a TLS library", he: "קוד האפליקציה עם ספריית TLS" },
        { en: "The Envoy sidecar proxies in each pod", he: "ה-Envoy sidecar proxies בכל pod" },
        { en: "The Kubernetes API server", he: "ה-API server של Kubernetes" },
        { en: "The cloud load balancer", he: "ה-load balancer של הענן" }
      ],
      answer: 1,
      explain: { en: "The data-plane sidecars terminate and originate mTLS; istiod (control plane) only issues certificates and pushes config.", he: "ה-sidecars ב-data plane מבצעים את ה-mTLS בשני הצדדים; istiod (ה-control plane) רק מנפיק תעודות ודוחף קונפיגורציה." }
    },
    {
      q: { en: "Your mobile app makes 3 sequential API calls on launch over a 150 ms RTT network. What pattern most directly helps?", he: "אפליקציית המובייל עושה 3 קריאות API רצופות בעלייה, על רשת עם RTT של 150 ms. איזו תבנית עוזרת הכי ישירות?" },
      options: [
        { en: "A service mesh with mTLS", he: "Service mesh עם mTLS" },
        { en: "A Backend-for-Frontend that aggregates the calls server-side", he: "Backend-for-Frontend שמאחד את הקריאות בצד השרת" },
        { en: "Client-side service discovery", he: "Service discovery בצד הלקוח" },
        { en: "Increasing the gateway rate limit", he: "העלאת ה-rate limit ב-gateway" }
      ],
      answer: 1,
      explain: { en: "A BFF turns 3 slow mobile round-trips into 1, doing the fan-out over the fast datacenter network (~1 ms hops).", he: "BFF הופך 3 round-trips איטיים מהמובייל לאחד, ועושה את ה-fan-out ברשת המהירה של ה-datacenter (hops של ~1 ms)." }
    }
  ],
  related: ["net-load-balancing", "arch-resilience", "arch-monolith-vs-microservices", "obs-traces", "api-gateways-compare"]
});


INFRA.lessons.push({
  id: "arch-sync-vs-async",
  track: "architecture",
  order: 3,
  icon: "🔀",
  level: 2,
  minutes: 13,
  title: { en: "Sync vs Async Communication", he: "תקשורת סינכרונית מול אסינכרונית" },
  tldr: {
    en: "Sync calls couple services in time: if anyone in the chain is slow or down, you are too. Async decouples time at the cost of immediacy and simplicity.",
    he: "קריאות סינכרוניות מצמידות שירותים בזמן: אם מישהו בשרשרת איטי או נפל — גם אתה. אסינכרוני משחרר את הצימוד בזמן, במחיר של מיידיות ופשטות."
  },
  intro: {
    en: `<p>On the busiest evening of the year, checkout stops working. The payment provider is fine and so is the database. After twenty minutes you find the reason: the loyalty points service is down.</p>
<p>How did such a small service get the power to stop the whole shop? Checkout called it and waited for an answer. In this lesson we'll look at what waiting really costs, first in availability and then in speed, and finish with a short guide for deciding which calls deserve a wait.</p>`,
    he: `<p>בערב הכי עמוס בשנה ה-checkout מפסיק לעבוד. ספק התשלומים תקין, וגם ה-database. אחרי עשרים דקות אתה מוצא את הסיבה: שירות נקודות המועדון נפל.</p>
<p>איך שירות כל כך קטן קיבל כוח לעצור את כל החנות? ה-checkout קרא לו וחיכה לתשובה. בשיעור הזה נראה כמה באמת עולה לחכות, קודם בזמינות ואחר כך במהירות, ונסיים במדריך קצר שעוזר להחליט אילו קריאות מצדיקות המתנה.</p>`
  },
  analogy: {
    en: "A sync call is a phone call: instant answers, but both people must be available right now, and if you're on hold you can't do anything else. Async messaging is WhatsApp: you send and move on, they reply when they can — but you don't know exactly when, and you'd better handle 'seen but no reply'.",
    he: "קריאה סינכרונית היא שיחת טלפון: תשובה מיידית, אבל שני הצדדים חייבים להיות זמינים עכשיו, ואם אתה בהמתנה — אתה לא עושה שום דבר אחר. הודעות אסינכרוניות הן וואטסאפ: שולחים וממשיכים הלאה, הצד השני עונה כשהוא יכול — אבל אתה לא יודע בדיוק מתי, וכדאי שתדע להתמודד עם 'וי כחול בלי תשובה'."
  },
  sections: [
    {
      h: { en: "When you ask and wait", he: "כששואלים ומחכים" },
      body: {
        en: `<p>In <strong>synchronous request-response</strong>, the caller sends a request and waits until an answer arrives or a timeout expires. Whether the code blocks a thread or uses <code>await</code>, the operation can't move on without the answer.</p>
<p>There are two common ways to do it. <strong>REST with JSON over HTTP</strong> works everywhere. People can read it, GET answers can be cached with an ETag, and you can test it with curl. The price is CPU time for parsing text, and a schema that is optional, although OpenAPI helps.</p>
<p><strong>gRPC</strong> sends Protobuf over HTTP/2. The messages are binary and typically 3–10x smaller than JSON, many calls share one connection (multiplexing), and both sides can stream. The contract is a file, and the client code is generated from it:</p>
<pre>// billing.proto
service Billing {
  rpc Charge(ChargeRequest) returns (ChargeReply);
}
message ChargeRequest { string order_id = 1; int64 amount_cents = 2; }</pre>
<p>This file says that <code>Charge</code> takes an order ID and an amount in cents, and returns a reply. If someone renames a field, the compiler complains before production does. In return you give up some comfort: you can't read the traffic by eye, you need grpcurl instead of curl, and browsers need gRPC-Web.</p>
<blockquote>💡 Real world: A common split is REST at the edge (public APIs, browsers) and gRPC internally (service-to-service), with Kafka or a queue for everything that doesn't need an immediate answer.</blockquote>
<p>In both styles, waiting is right when the caller <em>really needs the answer to continue</em>. "Is this password correct?", "what's the price?" and "show me the cart" are good examples. The user is already waiting, and a queue in the middle won't make them wait less.</p>
<p>Loyalty points are not on that list. Let's see what it costs to treat them as if they were.</p>`,
        he: `<p>ב-<strong>request-response סינכרוני</strong> הקורא שולח בקשה ומחכה עד שמגיעה תשובה או עד שה-timeout נגמר. בין שהקוד חוסם thread ובין שהוא משתמש ב-<code>await</code>, הפעולה לא יכולה להתקדם בלי התשובה.</p>
<p>יש שתי דרכים נפוצות לעשות את זה. <strong>REST עם JSON מעל HTTP</strong> עובד בכל מקום. אנשים יכולים לקרוא אותו, תשובות של GET אפשר לשמור ב-cache עם ETag, ואפשר לבדוק אותו עם curl. המחיר הוא זמן CPU לפענוח הטקסט, ו-schema שהיא רק אופציונלית, אם כי OpenAPI עוזר.</p>
<p><strong>gRPC</strong> שולח Protobuf מעל HTTP/2. ההודעות בינאריות ובדרך כלל קטנות פי 3–10 מ-JSON, הרבה קריאות חולקות חיבור אחד (multiplexing), ושני הצדדים יכולים לעשות streaming. החוזה הוא קובץ, וקוד הלקוח נוצר ממנו:</p>
<pre>// billing.proto
service Billing {
  rpc Charge(ChargeRequest) returns (ChargeReply);
}
message ChargeRequest { string order_id = 1; int64 amount_cents = 2; }</pre>
<p>הקובץ הזה אומר ש-<code>Charge</code> מקבל מזהה הזמנה וסכום בסנטים, ומחזיר תשובה. אם מישהו משנה שם של שדה, הקומפיילר מתלונן לפני שהפרודקשן מתלונן. בתמורה מוותרים על קצת נוחות: אי אפשר לקרוא את התעבורה בעין, צריך grpcurl במקום curl, ובדפדפן צריך gRPC-Web.</p>
<blockquote>💡 מהשטח: חלוקה נפוצה היא REST בקצה (APIs ציבוריים, דפדפנים) ו-gRPC בפנים (service-to-service), עם Kafka או queue לכל מה שלא צריך תשובה מיידית.</blockquote>
<p>בשני הסגנונות, נכון לחכות כשהקורא <em>באמת צריך את התשובה כדי להמשיך</em>. "הסיסמה נכונה?", "מה המחיר?" ו-"תראה לי את העגלה" הן דוגמאות טובות. המשתמש כבר מחכה, ו-queue באמצע לא יגרום לו לחכות פחות.</p>
<p>נקודות מועדון לא נמצאות ברשימה הזו. בוא נראה כמה עולה להתייחס אליהן כאילו הן שם.</p>`
      }
    },
    {
      h: { en: "Everybody has to be up at the same moment", he: "כולם חייבים להיות למעלה באותו רגע" },
      body: {
        en: `<p>When A waits for B, both have to be up <em>at the same moment</em>. This is called <strong>temporal coupling</strong>. In a chain of such calls, every service adds its own chance of being down, so the availabilities multiply:</p>
<pre>checkout -&gt; orders -&gt; inventory -&gt; pricing -&gt; billing
each 99.9% available
chain availability = 0.999^5 = 0.995  (99.5%)
99.9% = 43 min downtime/month   99.5% = 3.6 hours/month</pre>
<p>Each service here is respectable, with "three nines" and 43 minutes of downtime a month. Five of them in a row give the user 3.6 hours a month. With ten you are at 99.0%, which is 7.3 hours. The chain itself is the problem.</p>
<p><strong>Async messaging</strong> breaks the chain. Checkout writes an <code>OrderPlaced</code> message to a durable broker and answers "order received". If billing is down for 10 minutes, the messages wait in the queue, and billing handles them when it comes back.</p>
<p>This has a price too. The user sees "we're processing your order" instead of an instant confirmation. And if the payment fails later, you have to deal with it after the fact, with a "payment failed" email and steps that undo what was already done (compensations).</p>
<blockquote>⚠️ Production tip: Ask for each dependency: "If this is down for 5 minutes, should my request fail?" If the answer is no, it shouldn't be a synchronous call.</blockquote>
<p>For our loyalty service the answer is obvious. But failure is only half of the cost. What if every service is up, and one of them is just slow?</p>`,
        he: `<p>כש-A מחכה ל-B, שניהם חייבים להיות למעלה <em>באותו רגע</em>. לזה קוראים <strong>צימוד בזמן (temporal coupling)</strong>. בשרשרת של קריאות כאלה כל service מוסיף את הסיכוי שלו ליפול, ולכן הזמינויות מוכפלות:</p>
<pre>checkout -&gt; orders -&gt; inventory -&gt; pricing -&gt; billing
each 99.9% available
chain availability = 0.999^5 = 0.995  (99.5%)
99.9% = 43 min downtime/month   99.5% = 3.6 hours/month</pre>
<p>כל service כאן מכובד, עם "שלוש תשיעיות" ו-43 דקות של downtime בחודש. חמישה כאלה בשורה נותנים למשתמש 3.6 שעות בחודש. עם עשרה אתה כבר ב-99.0%, שהם 7.3 שעות. השרשרת עצמה היא הבעיה.</p>
<p><strong>הודעות אסינכרוניות</strong> שוברות את השרשרת. ה-checkout כותב הודעת <code>OrderPlaced</code> ל-broker עמיד ועונה "ההזמנה התקבלה". אם billing נופל ל-10 דקות, ההודעות מחכות ב-queue, והוא מטפל בהן כשהוא חוזר.</p>
<p>גם לזה יש מחיר. המשתמש רואה "אנחנו מעבדים את ההזמנה" במקום אישור מיידי. ואם התשלום נכשל אחר כך, צריך לטפל בזה בדיעבד, עם מייל "התשלום נכשל" ועם פעולות שמבטלות את מה שכבר נעשה (compensations).</p>
<blockquote>⚠️ טיפ לפרודקשן: שאל על כל תלות: "אם זה למטה ל-5 דקות, הבקשה שלי צריכה להיכשל?" אם התשובה לא — זה לא צריך להיות קריאה סינכרונית.</blockquote>
<p>לשירות הנקודות שלנו התשובה ברורה. אבל נפילה היא רק חצי מהמחיר. מה קורה אם כל השירותים למעלה, ואחד מהם פשוט איטי?</p>`
      }
    },
    {
      h: { en: "Why one slow call spoils the whole page", he: "למה קריאה איטית אחת מקלקלת את כל הדף" },
      body: {
        en: `<p>Along a synchronous chain the latencies add up, and that part is no surprise. The surprising part is the <strong>tail</strong>, the few requests that are much slower than the rest. We usually measure it with p99: 99% of the calls are faster than this number and 1% are slower.</p>
<p>A request that touches N services gets N chances to be unlucky, so it meets at least one slow call with probability <code>1 - 0.99^N</code>. For a few values of N it looks like this:</p>
<table>
<tr><th>Hops / fan-out</th><th>Chance of hitting a p99-slow call</th></tr>
<tr><td>1</td><td>1%</td></tr>
<tr><td>5</td><td>4.9%</td></tr>
<tr><td>10</td><td>9.6%</td></tr>
<tr><td>100 (fan-out)</td><td>63%</td></tr>
</table>
<p>With ten calls, almost one request in ten is slow. With a fan-out of 100 parallel calls, most of them are. In other words, the <em>p95</em> that your users feel is made more or less of the <em>p99s</em> of your dependencies. Google described this in a 2013 paper by Dean and Barroso called "The Tail at Scale".</p>
<p>What can you do about it? The best fix is fewer hops. After that, make calls in parallel and not one after the other, give each one a tight timeout, cache what you can, and move work that isn't essential to async. There is also a trick called a hedged request: if no answer has arrived by the time p95 has passed, send a second copy and use whichever returns first.</p>
<blockquote>💡 Real world: Open a trace waterfall in Jaeger/Tempo. A staircase of sequential spans is a latency chain screaming to be parallelized or made async.</blockquote>
<p>So now we know both costs, and we can decide call by call.</p>`,
        he: `<p>לאורך שרשרת סינכרונית ה-latency מצטבר, וזה לא מפתיע אף אחד. החלק המפתיע הוא ה-<strong>tail</strong>, אותן בקשות מעטות שאיטיות בהרבה מכל השאר. בדרך כלל מודדים אותו עם p99: 99% מהקריאות מהירות מהמספר הזה, ו-1% איטיות ממנו.</p>
<p>בקשה שנוגעת ב-N שירותים מקבלת N הזדמנויות לחוסר מזל, ולכן היא פוגשת לפחות קריאה איטית אחת בהסתברות <code>1 - 0.99^N</code>. כך זה נראה לכמה ערכים של N:</p>
<table>
<tr><th>Hops / fan-out</th><th>סיכוי לפגוש קריאה איטית ברמת p99</th></tr>
<tr><td>1</td><td>1%</td></tr>
<tr><td>5</td><td>4.9%</td></tr>
<tr><td>10</td><td>9.6%</td></tr>
<tr><td>100 (fan-out)</td><td>63%</td></tr>
</table>
<p>עם עשר קריאות, כמעט בקשה אחת מתוך עשר איטית. עם fan-out של 100 קריאות במקביל, רובן איטיות. במילים אחרות, ה-<em>p95</em> שהמשתמשים שלך מרגישים בנוי פחות או יותר מה-<em>p99</em> של התלויות שלך. Google תיארה את זה ב-2013, במאמר של Dean ו-Barroso בשם "The Tail at Scale".</p>
<p>מה אפשר לעשות? התיקון הטוב ביותר הוא פחות hops. אחר כך, לבצע קריאות במקביל ולא בזו אחר זו, לתת לכל אחת timeout הדוק, לשמור ב-cache מה שאפשר, ולהעביר עבודה לא הכרחית לאסינכרוני. יש גם טריק בשם hedged request: אם לא הגיעה תשובה אחרי זמן ה-p95, שולחים עותק שני ולוקחים את מי שחוזר ראשון.</p>
<blockquote>💡 מהשטח: פתח trace waterfall ב-Jaeger/Tempo. מדרגות של spans רצופים זו שרשרת latency שצועקת שיעשו אותה במקביל או אסינכרונית.</blockquote>
<p>עכשיו אנחנו מכירים את שני המחירים, ואפשר להחליט קריאה אחרי קריאה.</p>`
      }
    },
    {
      h: { en: "Which calls deserve a wait?", he: "אילו קריאות מצדיקות המתנה?" },
      body: {
        en: `<p>Go through your calls and ask what the user needs right now. Almost every call falls into one of four groups:</p>
<ul>
<li><strong>A question</strong> that only reads data: make it sync, and cache it if you can.</li>
<li><strong>An action whose result the user must see now</strong>, such as a login or a payment authorization: sync, with a timeout, a retry and a fallback.</li>
<li><strong>Something others want to know about</strong>, such as an email to send, a search index to update, analytics or loyalty points: publish an event and move on.</li>
<li><strong>Long work</strong>, such as video transcoding, a report or a batch of ML inference: put it in a queue, return <code>202 Accepted</code> with a job ID, and let the client poll or receive a webhook or WebSocket push.</li>
</ul>
<p>In the last group the user does want the result, only later. The conversation looks like this:</p>
<pre>POST /reports        -&gt; 202 Accepted  { "jobId": "r-8f2", "status": "queued" }
GET  /reports/r-8f2  -&gt; 200 { "status": "done", "url": "https://..." }</pre>
<p>The first answer arrives immediately and promises nothing except a number to ask about. The client comes back later with that number and finds the link.</p>
<p>Async isn't free, of course. You now run a broker, and you have message schemas with versions, consumers that must handle the same message twice (idempotent), a dead-letter queue (DLQ) for messages that keep failing, and tracing that has to pass its context through the messages. And "why didn't this happen?" is harder to debug than "why did this return 500?".</p>
<blockquote>⚠️ Production tip: Don't fake sync over async (send a message, then block waiting for a reply message) on the user's request path unless you really must — you get the latency of sync plus the moving parts of async.</blockquote>
<p>Back to that busy evening. The points belong in the third group: checkout publishes <code>OrderPlaced</code> and finishes, and the loyalty service catches up when it wakes up. What to remember: sync multiplies the chance of failure, async absorbs it, and you should wait only for answers you need. Next, see how the messages are kept safe in <a href="#/lesson/arch-queues">the lesson on queues</a>, and how to protect the calls that stay synchronous in <a href="#/lesson/arch-resilience">resilience patterns</a>.</p>`,
        he: `<p>עבור על הקריאות שלך ושאל מה המשתמש צריך ממש עכשיו. כמעט כל קריאה שייכת לאחת מארבע קבוצות:</p>
<ul>
<li><strong>שאלה</strong> שרק קוראת דאטה: סינכרוני, ועם cache אם אפשר.</li>
<li><strong>פעולה שהמשתמש חייב לראות את התוצאה שלה עכשיו</strong>, כמו login או אישור תשלום: סינכרוני, עם timeout, retry ו-fallback.</li>
<li><strong>משהו שאחרים רוצים לדעת עליו</strong>, כמו מייל שצריך לשלוח, search index שצריך לעדכן, analytics או נקודות מועדון: מפרסמים event וממשיכים הלאה.</li>
<li><strong>עבודה ארוכה</strong>, כמו transcoding של וידאו, הפקת דוח או batch של ML inference: שמים ב-queue, מחזירים <code>202 Accepted</code> עם job ID, והלקוח עושה polling או מקבל webhook או הודעה ב-WebSocket.</li>
</ul>
<p>בקבוצה האחרונה המשתמש כן רוצה את התוצאה, רק אחר כך. השיחה נראית כך:</p>
<pre>POST /reports        -&gt; 202 Accepted  { "jobId": "r-8f2", "status": "queued" }
GET  /reports/r-8f2  -&gt; 200 { "status": "done", "url": "https://..." }</pre>
<p>התשובה הראשונה מגיעה מיד ולא מבטיחה כלום חוץ ממספר שאפשר לשאול עליו. הלקוח חוזר אחר כך עם המספר הזה ומוצא את הקישור.</p>
<p>אסינכרוני הוא כמובן לא בחינם. עכשיו אתה מריץ broker, ויש לך schemas של הודעות עם גרסאות, consumers שחייבים להסתדר עם אותה הודעה פעמיים (אידמפוטנטיים), dead-letter queue (DLQ) להודעות שנכשלות שוב ושוב, ו-tracing שצריך להעביר את ה-context דרך ההודעות. גם השאלה "למה זה לא קרה?" קשה יותר לדיבוג מהשאלה "למה זה החזיר 500?".</p>
<blockquote>⚠️ טיפ לפרודקשן: אל תזייף סינכרוני מעל אסינכרוני (שולחים הודעה ואז חוסמים עד שמגיעה הודעת תשובה) בנתיב של בקשת משתמש, אלא אם באמת חייבים — מקבלים את ה-latency של סינכרוני ואת כל החלקים הנעים של אסינכרוני.</blockquote>
<p>נחזור לערב העמוס. הנקודות שייכות לקבוצה השלישית: ה-checkout מפרסם <code>OrderPlaced</code> ומסיים, ושירות הנקודות משלים את הפער כשהוא מתעורר. מה לזכור: סינכרוני מכפיל את הסיכוי לתקלה, אסינכרוני סופג אותה, ומחכים רק לתשובות שבאמת צריך. בהמשך תראה איך שומרים על ההודעות ב<a href="#/lesson/arch-queues">שיעור על queues</a>, ואיך מגינים על הקריאות שנשארות סינכרוניות ב<a href="#/lesson/arch-resilience">שיעור על תבניות resilience</a>.</p>`
      }
    }
  ],
  diagram:
`SYNC (coupled in time)                       ASYNC (decoupled)
client -> A --> B --> C --> D               client -> A --publish--> [ broker ]
          |<----|<----|<----|                          |                |   |
  latency = A+B+C+D                        202 Accepted            B   C  (consume
  avail   = a*b*c*d                        (fast!)                       when ready)
  any down => request fails                B down => messages wait, retry later`,
  handsOn: [
    { cmd: "curl -w 'dns=%{time_namelookup} connect=%{time_connect} ttfb=%{time_starttransfer} total=%{time_total}\\n' -o /dev/null -s https://httpbin.org/delay/1", what: { en: "Break a sync call into its phases — see how much of 'latency' is just waiting for the server.", he: "מפרקים קריאה סינכרונית לשלבים — רואים כמה מה-'latency' הוא פשוט המתנה לשרת." } },
    { cmd: "grpcurl -plaintext -d '{\"order_id\":\"o-1\",\"amount_cents\":4200}' localhost:50051 billing.Billing/Charge", what: { en: "Call a gRPC method from the terminal (requires server reflection) — curl for gRPC.", he: "קוראים ל-method של gRPC מהטרמינל (דורש server reflection) — ה-curl של gRPC." } },
    { cmd: "python3 -c \"[print(n, round(1-0.99**n,3)) for n in (1,5,10,20,50,100)]\"", what: { en: "Compute the tail-latency amplification table yourself for any number of hops.", he: "חשב בעצמך את טבלת הגברת ה-tail latency לכל מספר hops." } }
  ],
  mnemonic: {
    en: "\"Sync multiplies, async buffers.\" Sync chains multiply availability (down) and tail latency (up); a queue is a shock absorber.",
    he: "\"סינכרוני מכפיל, אסינכרוני בולם.\" שרשראות סינכרוניות מכפילות זמינות (למטה) ו-tail latency (למעלה); queue הוא בולם זעזועים."
  },
  pitfalls: [
    { en: "Calling dependencies sequentially when they're independent — use Promise.all / goroutines / asyncio.gather to make latency max() instead of sum().", he: "לקרוא לתלויות ברצף כשהן בלתי תלויות — Promise.all / goroutines / asyncio.gather הופכים את ה-latency מ-sum() ל-max()." },
    { en: "No timeout on sync calls. Default HTTP clients often wait forever (or 60s+), so one slow dependency exhausts your thread pool.", he: "אין timeout על קריאות סינכרוניות. HTTP clients ברירת מחדל מחכים לנצח (או 60 שניות+), ו-dependency איטי אחד מרוקן את ה-thread pool." },
    { en: "Making everything async 'for decoupling', then building request-reply over queues for reads — slower, harder to debug, same coupling.", he: "להפוך הכול לאסינכרוני 'בשביל decoupling', ואז לבנות request-reply מעל queues לקריאות — יותר איטי, יותר קשה לדבג, אותו צימוד." }
  ],
  interview: [
    {
      q: { en: "Each of 6 downstream services has p99 = 200 ms. Your endpoint calls them sequentially. What happens to your tail latency, and how do you fix it?", he: "ל-6 שירותים downstream יש p99 של 200 ms. ה-endpoint שלך קורא להם ברצף. מה קורה ל-tail latency, ואיך מתקנים?" },
      a: { en: "Latencies sum, and ~5.9% of requests (1-0.99^6) hit at least one p99-slow call, so your p95 is already dominated by dependency tails. Fixes: parallelize independent calls, set per-call timeouts within a total budget, cache stable data, hedge requests to replicated backends, and move non-essential calls (analytics, notifications) to async events.", he: "ה-latencies מצטברים, ו-~5.9% מהבקשות (1-0.99^6) פוגשות לפחות קריאה איטית אחת ברמת p99, כך שה-p95 שלך כבר נשלט על ידי ה-tails של התלויות. תיקונים: לבצע קריאות בלתי תלויות במקביל, timeouts לכל קריאה בתוך תקציב זמן כולל, cache לדאטה יציב, hedged requests ל-backends משוכפלים, והעברת קריאות לא-הכרחיות (analytics, התראות) ל-events אסינכרוניים." }
    },
    {
      q: { en: "When would you choose gRPC over REST?", he: "מתי תבחר ב-gRPC על פני REST?" },
      a: { en: "Internal, high-throughput service-to-service calls where you control both sides: you get typed contracts with codegen, smaller binary payloads, HTTP/2 multiplexing and streaming. REST stays better for public/browser APIs, HTTP caching and ease of debugging.", he: "קריאות פנימיות עם throughput גבוה בין שירותים כששולטים בשני הצדדים: מקבלים חוזים מוקלדים עם codegen, payloads בינאריים קטנים, multiplexing ו-streaming של HTTP/2. REST נשאר עדיף ל-APIs ציבוריים ולדפדפנים, ל-HTTP caching ולנוחות דיבאג." }
    }
  ],
  quiz: [
    {
      q: { en: "Four services in a synchronous chain each have 99.9% availability. The chain's availability is about:", he: "ארבעה שירותים בשרשרת סינכרונית, לכל אחד 99.9% זמינות. הזמינות של השרשרת היא בערך:" },
      options: [
        { en: "99.9% — the chain is as good as its parts", he: "99.9% — השרשרת טובה כמו החלקים שלה" },
        { en: "99.6%", he: "99.6%" },
        { en: "99.99% — more services means more redundancy", he: "99.99% — יותר שירותים זה יותר יתירות" },
        { en: "96%", he: "96%" }
      ],
      answer: 1,
      explain: { en: "0.999^4 ≈ 0.996. Serial dependencies multiply; there's no redundancy in a chain.", he: "0.999^4 ≈ 0.996. תלויות טוריות מוכפלות; אין שום יתירות בשרשרת." }
    },
    {
      q: { en: "A request fans out to 100 backends in parallel and waits for all. Each has a 1% chance of a slow response. Roughly how often is the whole request slow?", he: "בקשה מתפצלת ל-100 backends במקביל ומחכה לכולם. לכל אחד 1% סיכוי לתשובה איטית. בערך כמה פעמים הבקשה כולה איטית?" },
      options: [
        { en: "1% of the time", he: "1% מהזמן" },
        { en: "10% of the time", he: "10% מהזמן" },
        { en: "About 63% of the time", he: "בערך 63% מהזמן" },
        { en: "Never — parallel calls hide slowness", he: "אף פעם — קריאות במקביל מסתירות איטיות" }
      ],
      answer: 2,
      explain: { en: "1 - 0.99^100 ≈ 0.63. Waiting for all = you're as slow as the slowest; that's why hedging and partial results matter at fan-out.", he: "1 - 0.99^100 ≈ 0.63. לחכות לכולם = אתה איטי כמו האיטי ביותר; לכן hedging ותוצאות חלקיות קריטיים ב-fan-out." }
    },
    {
      q: { en: "Which operation is the best candidate for async messaging?", he: "איזו פעולה היא המועמדת הכי טובה להודעות אסינכרוניות?" },
      options: [
        { en: "Checking a user's password at login", he: "בדיקת סיסמה בזמן login" },
        { en: "Fetching the cart to render the checkout page", he: "שליפת העגלה כדי לרנדר את דף ה-checkout" },
        { en: "Sending the order confirmation email", he: "שליחת מייל אישור הזמנה" },
        { en: "Reading the current product price", he: "קריאת המחיר הנוכחי של מוצר" }
      ],
      answer: 2,
      explain: { en: "The user doesn't need the email to be sent before seeing 'order placed'. The others are queries/commands whose result is needed immediately.", he: "המשתמש לא צריך שהמייל יישלח לפני שהוא רואה 'ההזמנה בוצעה'. השאר הן queries/commands שהתוצאה שלהן נדרשת מיד." }
    }
  ],
  related: ["arch-queues", "arch-resilience", "obs-traces", "rel-sli-slo-sla"]
});

INFRA.lessons.push({
  id: "arch-queues",
  track: "architecture",
  order: 4,
  icon: "📬",
  level: 2,
  minutes: 16,
  title: { en: "Queues: Delivery, Acks & DLQs", he: "Queues: מסירה, Acks ו-DLQs" },
  tldr: {
    en: "A queue buffers work between producers and consumers; assume every message can arrive twice, so make consumers idempotent and park poison in a DLQ.",
    he: "Queue הוא באפר של עבודה בין producers ל-consumers; הנח שכל הודעה יכולה להגיע פעמיים, אז בנה consumers אידמפוטנטיים ושים הודעות רעל ב-DLQ."
  },
  intro: {
    en: `<p>A customer forwards two identical emails to support and asks, "Did you charge me twice?" You open the logs. The order went through a queue, a worker picked it up, charged the card and sent the receipt. Two minutes later another worker did exactly the same thing. No error was written anywhere.</p>
<p>Nothing was broken. The queue did what queues do, and the code didn't expect it. In this lesson we'll follow one message from the moment it is sent until the moment it is done, see where the second copy comes from, and build a consumer that doesn't care how many copies arrive.</p>`,
    he: `<p>לקוחה מעבירה לתמיכה שני מיילים זהים ושואלת: "חייבתם אותי פעמיים?" אתה פותח את הלוגים. ההזמנה עברה דרך queue, אחד ה-workers לקח אותה, חייב את הכרטיס ושלח קבלה. שתי דקות אחר כך worker אחר עשה בדיוק אותו דבר. בשום מקום לא נכתבה שגיאה.</p>
<p>שום דבר לא התקלקל. ה-queue עשה מה ש-queues עושים, והקוד לא ציפה לזה. בשיעור הזה נלווה הודעה אחת מהרגע שהיא נשלחת ועד שהטיפול בה מסתיים, נראה מאיפה מגיע העותק השני, ונבנה consumer שלא אכפת לו כמה עותקים הגיעו.</p>`
  },
  analogy: {
    en: "A queue is the ticket rail in a busy restaurant kitchen. Waiters (producers) clip orders on the rail; cooks (consumers) pull them off. When the dinner rush comes, the rail gets long (backlog) but nobody's turned away. If a cook grabs a ticket and faints, the ticket goes back on the rail after a while (visibility timeout). And the order for 'a pizza with ketchup and sushi' that makes every cook cry? It goes to the manager's desk (dead-letter queue) instead of being retried forever.",
    he: "Queue זה המתלה של הפתקים במטבח של מסעדה עמוסה. המלצרים (producers) תולים הזמנות; הטבחים (consumers) מורידים אותן. כשמגיע העומס של ערב שישי, המתלה מתארך (backlog) — אבל אף אחד לא נשלח הביתה. אם טבח לקח פתק והתעלף, הפתק חוזר למתלה אחרי זמן מה (visibility timeout). וההזמנה של 'פיצה עם קטשופ וסושי' שגורמת לכל טבח לבכות? היא הולכת לשולחן של המנהל (dead-letter queue) במקום לנסות אותה שוב לנצח."
  },
  sections: [
    {
      h: { en: "A line of work, and how long it gets", he: "תור של עבודה, וכמה הוא מתארך" },
      body: {
        en: `<p>A <strong>message queue</strong> separates the side that creates work, the <strong>producers</strong>, from the side that does it, the <strong>consumers</strong>. Each message goes to <em>one</em> consumer out of a pool. These are called <strong>competing consumers</strong>, and the nice property is that adding workers adds throughput.</p>
<p>When work arrives faster than it is done, the line grows. That line is the <strong>backlog</strong>, or queue depth. Suppose producers send 500 msg/s, and you have 10 consumers that handle 40 msg/s each, 400 msg/s together. The backlog grows by 100 msg/s, which is 360,000 messages in an hour.</p>
<p>Getting rid of those 360k takes more than catching up, because new messages keep coming at 500/s. With 15 consumers you handle 600/s, so the line shrinks by only 100/s, and it takes another hour to empty it.</p>
<p>Two metrics tell you how the queue feels. <strong>Queue depth</strong> tells you the volume, and the <strong>age of the oldest message</strong> tells you how late your users' work is. A depth of 10,000 is fine if the consumers do 5,000/s. A message that has been waiting for 45 minutes is bad news at any depth.</p>
<blockquote>💡 Real world: KEDA autoscales Kubernetes consumers on queue depth (SQS ApproximateNumberOfMessages, RabbitMQ queue length, Kafka consumer lag) — the right signal, much better than CPU for workers.</blockquote>
<p>So work waits in line until a worker takes it. But when may the queue forget the message? That is where our second receipt begins.</p>`,
        he: `<p><strong>Message queue</strong> מפריד בין מי שיוצר עבודה, ה-<strong>producers</strong>, לבין מי שמבצע אותה, ה-<strong>consumers</strong>. כל הודעה מגיעה ל-consumer <em>אחד</em> מתוך מאגר. לזה קוראים <strong>competing consumers</strong>, והתכונה היפה כאן היא שכשמוסיפים workers מקבלים יותר throughput.</p>
<p>כשהעבודה מגיעה מהר יותר ממה שמבצעים אותה, התור מתארך. לתור הזה קוראים <strong>backlog</strong>, או עומק התור. נניח ש-producers שולחים 500 הודעות לשנייה, ויש לך 10 consumers שכל אחד מטפל ב-40 לשנייה, כלומר 400 ביחד. ה-backlog גדל ב-100 לשנייה, שהם 360,000 הודעות בשעה.</p>
<p>כדי להיפטר מה-360k האלה לא מספיק להדביק את הקצב, כי הודעות חדשות ממשיכות להגיע ב-500 לשנייה. עם 15 consumers מטפלים ב-600 לשנייה, כך שהתור מתקצר רק ב-100 לשנייה, ולוקח עוד שעה לרוקן אותו.</p>
<p>שתי מטריקות מספרות מה מצב התור. ה-<strong>queue depth</strong> מספר על הנפח, ו<strong>גיל ההודעה הכי ישנה</strong> מספר כמה העבודה של המשתמשים מאחרת. עומק של 10,000 הוא בסדר גמור אם ה-consumers עושים 5,000 לשנייה. הודעה שמחכה כבר 45 דקות היא חדשות רעות בכל עומק.</p>
<blockquote>💡 מהשטח: KEDA עושה autoscaling ל-consumers ב-Kubernetes לפי עומק התור (ApproximateNumberOfMessages של SQS, אורך תור ב-RabbitMQ, consumer lag ב-Kafka) — הסיגנל הנכון, הרבה יותר טוב מ-CPU ל-workers.</blockquote>
<p>אז העבודה מחכה בתור עד ש-worker לוקח אותה. אבל מתי מותר ל-queue לשכוח את ההודעה? כאן מתחילה הקבלה השנייה שלנו.</p>`
      }
    },
    {
      h: { en: "When may the queue forget a message?", he: "מתי מותר ל-queue לשכוח הודעה?" },
      body: {
        en: `<p>If the queue deleted a message the moment it was handed out, a crash of the worker would lose it. So the queue waits for a confirmation. The consumer sends an <strong>ack</strong> (acknowledgement) <em>after</em> it has done the work, and until then the message is "in flight". The two popular systems handle the waiting differently.</p>
<p>In <strong>SQS</strong>, a message that was received becomes invisible to the others for the length of the <strong>visibility timeout</strong>, 30 s by default. The ack is a call to <code>DeleteMessage</code>. If it doesn't arrive in time, because the worker crashed or was simply slow, the message shows up again for another consumer.</p>
<p>In <strong>RabbitMQ</strong>, there is no clock like that. The consumer sends <code>basic.ack</code>, and if its channel or connection dies first, the unacked messages return to the queue. To reject a message for good and send it to a dead-letter exchange, it calls <code>basic.nack(requeue=false)</code>.</p>
<p>Here is a worker for SQS. Pay attention to the order of the last two lines:</p>
<pre># Python + boto3 (SQS)
msgs = sqs.receive_message(QueueUrl=Q, MaxNumberOfMessages=10,
                           WaitTimeSeconds=20,          # long polling
                           VisibilityTimeout=120)
for m in msgs.get("Messages", []):
    process(m["Body"])                                  # do the work FIRST
    sqs.delete_message(QueueUrl=Q, ReceiptHandle=m["ReceiptHandle"])  # then ack</pre>
<p>First the work, then the ack. Now imagine that <code>process</code> charges the card, and one line later the machine is turned off. The delete never happens. After 120 seconds the message becomes visible, another worker takes it and charges the card again. That is our customer's second email.</p>
<blockquote>⚠️ Production tip: Set the visibility timeout comfortably above your worst-case processing time (AWS recommends 6x the function timeout for Lambda triggers). Too short and slow jobs get processed twice in parallel; too long and crashed work sits invisible for ages. For long jobs, extend it with ChangeMessageVisibility as a heartbeat.</blockquote>
<p>Could we avoid the whole problem by sending the ack first? Let's check.</p>`,
        he: `<p>אם ה-queue היה מוחק הודעה ברגע שהוא מסר אותה, קריסה של ה-worker הייתה מאבדת אותה. לכן ה-queue מחכה לאישור. ה-consumer שולח <strong>ack</strong> <em>אחרי</em> שסיים את העבודה, ועד אז ההודעה נמצאת במצב "in flight". שתי המערכות הנפוצות מטפלות בהמתנה הזו אחרת.</p>
<p>ב-<strong>SQS</strong>, הודעה שהתקבלה הופכת לבלתי נראית לאחרים למשך ה-<strong>visibility timeout</strong>, שהוא 30 שניות כברירת מחדל. ה-ack הוא קריאה ל-<code>DeleteMessage</code>. אם היא לא מגיעה בזמן, כי ה-worker קרס או סתם היה איטי, ההודעה מופיעה שוב אצל consumer אחר.</p>
<p>ב-<strong>RabbitMQ</strong> אין שעון כזה. ה-consumer שולח <code>basic.ack</code>, ואם ה-channel או ה-connection שלו מתים קודם, ההודעות שלא קיבלו ack חוזרות לתור. כדי לדחות הודעה סופית ולשלוח אותה ל-dead-letter exchange, הוא קורא ל-<code>basic.nack(requeue=false)</code>.</p>
<p>הנה worker ל-SQS. שים לב לסדר של שתי השורות האחרונות:</p>
<pre># Python + boto3 (SQS)
msgs = sqs.receive_message(QueueUrl=Q, MaxNumberOfMessages=10,
                           WaitTimeSeconds=20,          # long polling
                           VisibilityTimeout=120)
for m in msgs.get("Messages", []):
    process(m["Body"])                                  # do the work FIRST
    sqs.delete_message(QueueUrl=Q, ReceiptHandle=m["ReceiptHandle"])  # then ack</pre>
<p>קודם העבודה, אחר כך ה-ack. עכשיו דמיין ש-<code>process</code> מחייב את הכרטיס, ושורה אחת אחר כך המכונה נכבית. המחיקה לא קורית. אחרי 120 שניות ההודעה שוב נראית, worker אחר לוקח אותה ומחייב את הכרטיס שוב. זה המייל השני של הלקוחה.</p>
<blockquote>⚠️ טיפ לפרודקשן: הגדר visibility timeout עם מרווח נוח מעל זמן העיבוד הגרוע ביותר (AWS ממליצים על פי 6 מה-timeout של הפונקציה כשמחברים ל-Lambda). קצר מדי — jobs איטיים יעובדו פעמיים במקביל; ארוך מדי — עבודה שקרסה תשב בלתי נראית המון זמן. ל-jobs ארוכים, מאריכים עם ChangeMessageVisibility בתור heartbeat.</blockquote>
<p>אולי אפשר להימנע מכל הבעיה אם שולחים את ה-ack קודם? בוא נבדוק.</p>`
      }
    },
    {
      h: { en: "Lost once or done twice: pick one", he: "לאבד פעם אחת או לבצע פעמיים: צריך לבחור" },
      body: {
        en: `<p>Suppose the worker sends the ack <em>before</em> it starts. If it crashes in the middle, the queue has already forgotten the message, and the work is lost. This is <strong>at-most-once</strong> delivery. It's fine for a sample of a metric and terrible for a payment.</p>
<p>With the ack <em>after</em> the work, a crash in between brings the message back, and it is processed twice. This is <strong>at-least-once</strong>, and it is what you get from SQS standard, from RabbitMQ with manual acks, from Kafka when you commit after processing, and from Pub/Sub.</p>
<p>What everybody really wants is <strong>exactly-once</strong>. Across any side effect, such as sending an email or charging a card, that is impossible in general. The worker and the queue can never be completely sure that they agree about what happened, a puzzle known as the Two Generals problem. What some systems do offer is exactly-once processing <em>inside their own borders</em>. Kafka transactions read, process and write back to Kafka as one atomic step, and SQS FIFO drops duplicates within a 5-minute window.</p>
<p>Since losing work is usually worse than repeating it, almost everyone arrives at the same recipe: <strong>at-least-once delivery + an idempotent consumer = effectively-once</strong>.</p>
<blockquote>💡 Real world: When a vendor says "exactly-once", read the fine print: it's almost always "within our system" or "within a dedup window". Your Stripe call or email send still needs an idempotency key.</blockquote>
<p>The first half of the recipe comes with the queue. The second half is ours to write.</p>`,
        he: `<p>נניח שה-worker שולח את ה-ack <em>לפני</em> שהוא מתחיל. אם הוא קורס באמצע, ה-queue כבר שכח את ההודעה, והעבודה אבדה. זה <strong>at-most-once</strong>. לדגימה של מטריקה זה בסדר, לתשלום זה נורא.</p>
<p>כשה-ack נשלח <em>אחרי</em> העבודה, קריסה באמצע מחזירה את ההודעה, והיא מעובדת פעמיים. זה <strong>at-least-once</strong>, וזה מה שמקבלים מ-SQS standard, מ-RabbitMQ עם manual acks, מ-Kafka כשעושים commit אחרי העיבוד, ומ-Pub/Sub.</p>
<p>מה שכולם רוצים באמת הוא <strong>exactly-once</strong>. כשיש side effects כלשהם, כמו שליחת מייל או חיוב כרטיס, זה בלתי אפשרי באופן כללי. ה-worker וה-queue אף פעם לא יכולים להיות בטוחים לגמרי שהם מסכימים על מה שקרה, חידה שמוכרת בשם "בעיית שני הגנרלים". מה שחלק מהמערכות כן מציעות הוא exactly-once processing <em>בתוך הגבולות שלהן</em>. Kafka transactions קוראות, מעבדות וכותבות בחזרה ל-Kafka כצעד אטומי אחד, ו-SQS FIFO מסנן כפילויות בתוך חלון של 5 דקות.</p>
<p>לאבד עבודה גרוע בדרך כלל מלחזור עליה, ולכן כמעט כולם מגיעים לאותו מתכון: <strong>at-least-once delivery + consumer אידמפוטנטי = effectively-once</strong>.</p>
<blockquote>💡 מהשטח: כשספק אומר "exactly-once", קרא את האותיות הקטנות: כמעט תמיד זה "בתוך המערכת שלנו" או "בתוך חלון dedup". הקריאה ל-Stripe או שליחת המייל שלך עדיין צריכים idempotency key.</blockquote>
<p>החצי הראשון של המתכון מגיע עם ה-queue. את החצי השני אנחנו צריכים לכתוב.</p>`
      }
    },
    {
      h: { en: "A consumer that doesn't mind duplicates", he: "consumer שלא מתרגש מכפילויות" },
      body: {
        en: `<p>An operation is <strong>idempotent</strong> if doing it twice leaves the world as if you did it once. <code>SET balance = 100</code> is idempotent. <code>balance = balance + 10</code> is not, and that small difference is the whole story of the double charge.</p>
<p>Sometimes the operation can be written in an idempotent way from the start. An upsert is one example, and so is a conditional update, "set status = SHIPPED where status = PAID". The second copy finds that the status is already SHIPPED and changes nothing. PUT in HTTP follows the same idea.</p>
<p>When that isn't possible, remember what you've done. Keep a table of processed messages, and insert the message ID in the same transaction as the business change:</p>
<pre>BEGIN;
INSERT INTO processed_messages(message_id) VALUES ('evt-91c2');  -- PK: dupes fail here
UPDATE accounts SET balance = balance + 10 WHERE id = 42;
COMMIT;
-- duplicate delivery -&gt; unique violation -&gt; rollback -&gt; just ack it</pre>
<p>The first delivery inserts the ID and updates the balance. The second fails on the primary key, the transaction rolls back, and the consumer simply acks the message, because the work was done long ago.</p>
<p>And what about work that happens outside your database, such as a charge at Stripe? There you pass a stable key, for example the message ID, as an <strong>idempotency key</strong>. The provider recognizes the second request and returns the result of the first instead of charging again.</p>
<blockquote>⚠️ Production tip: The dedup check and the side effect must be atomic. "Check Redis, then process, then write Redis" has a race window where two consumers both pass the check.</blockquote>
<p>Our customer would now get one charge. There is still one kind of message that this consumer can't handle: the kind that nobody can.</p>`,
        he: `<p>פעולה היא <strong>אידמפוטנטית</strong> אם לבצע אותה פעמיים משאיר את העולם כאילו ביצעת אותה פעם אחת. <code>SET balance = 100</code> היא אידמפוטנטית. <code>balance = balance + 10</code> לא, וההבדל הקטן הזה הוא כל הסיפור של החיוב הכפול.</p>
<p>לפעמים אפשר לכתוב את הפעולה כאידמפוטנטית מלכתחילה. upsert הוא דוגמה אחת, וגם עדכון מותנה, "set status = SHIPPED where status = PAID". העותק השני מגלה שהסטטוס כבר SHIPPED ולא משנה כלום. גם PUT ב-HTTP בנוי על אותו רעיון.</p>
<p>כשזה לא אפשרי, זוכרים מה כבר עשינו. מחזיקים טבלה של הודעות שעובדו, ומכניסים אליה את ה-message ID באותה טרנזקציה של השינוי העסקי:</p>
<pre>BEGIN;
INSERT INTO processed_messages(message_id) VALUES ('evt-91c2');  -- PK: dupes fail here
UPDATE accounts SET balance = balance + 10 WHERE id = 42;
COMMIT;
-- duplicate delivery -&gt; unique violation -&gt; rollback -&gt; just ack it</pre>
<p>המסירה הראשונה מכניסה את ה-ID ומעדכנת את היתרה. השנייה נכשלת על ה-primary key, הטרנזקציה מתבטלת, וה-consumer פשוט שולח ack, כי העבודה נעשתה מזמן.</p>
<p>ומה עם עבודה שקורית מחוץ ל-database שלך, כמו חיוב ב-Stripe? שם מעבירים מפתח יציב, למשל ה-message ID, בתור <strong>idempotency key</strong>. הספק מזהה את הבקשה השנייה ומחזיר את התוצאה של הראשונה במקום לחייב שוב.</p>
<blockquote>⚠️ טיפ לפרודקשן: הבדיקה של ה-dedup וה-side effect חייבים להיות אטומיים. "בודקים ב-Redis, מעבדים, כותבים ל-Redis" משאיר חלון של race שבו שני consumers עוברים את הבדיקה.</blockquote>
<p>הלקוחה שלנו הייתה מקבלת עכשיו חיוב אחד. נשאר סוג אחד של הודעות שה-consumer הזה לא יודע לטפל בו: הודעות שאף אחד לא יכול לטפל בהן.</p>`
      }
    },
    {
      h: { en: "Messages that always fail, and queues that never end", he: "הודעות שתמיד נכשלות, ותורים שלא נגמרים" },
      body: {
        en: `<p>A <strong>poison message</strong> fails every time. Its JSON is malformed, it refers to a user who was deleted, or it triggers a bug. With at-least-once delivery it comes back forever, burning CPU, and in an ordered queue it also blocks everything behind it.</p>
<p>The way out is a <strong>dead-letter queue (DLQ)</strong>: after N failed attempts, the message is moved aside. In SQS it's one setting on the main queue:</p>
<pre># SQS redrive policy: after 5 receives, move to DLQ
aws sqs set-queue-attributes --queue-url $Q --attributes '{
  "RedrivePolicy": "{\\"deadLetterTargetArn\\":\\"arn:aws:sqs:eu-west-1:123456789012:orders-dlq\\",\\"maxReceiveCount\\":\\"5\\"}"}'</pre>
<p>After 5 receives without a delete, the message goes to <code>orders-dlq</code> and the rest of the traffic flows again. But a DLQ without an alarm is a black hole, so alert when its depth is above 0. Inspect the message, fix the bug, and then <em>redrive</em> the messages back to the main queue.</p>
<p>The opposite problem is too much healthy work. A queue absorbs a burst nicely, and the producers don't feel it. If the burst never ends, an unbounded queue only moves the problem to memory or disk. <strong>Backpressure</strong> is a system's way of saying "slow down" before it falls over. You can limit the length of the queue, so that producers are rejected or blocked (<code>x-max-length</code> in RabbitMQ, or flow control). You can limit how many messages a consumer holds at once (<code>basic.qos prefetch=20</code>), and you can rate-limit the producers themselves.</p>
<blockquote>⚠️ Production tip: Retry transient errors with backoff (or a delay queue) but send non-retryable errors (validation failures) straight to the DLQ — retrying a 400 five times just delays the inevitable.</blockquote>
<p>Back to the customer with two receipts. The queue was right to deliver the message again, and it will do so in the future too. What to remember: do the work and then ack, expect every message twice, and give the hopeless ones a DLQ with an alarm. The next question is which queue to use, and <a href="#/lesson/arch-brokers">the lesson on message brokers</a> compares them. For retries with backoff, continue to <a href="#/lesson/arch-resilience">resilience patterns</a>.</p>`,
        he: `<p><strong>Poison message</strong> היא הודעה שנכשלת בכל פעם. ה-JSON שלה פגום, היא מפנה למשתמש שנמחק, או שהיא מפעילה באג. עם at-least-once היא חוזרת לנצח ושורפת CPU, ובתור עם סדר היא גם חוסמת את כל מה שמאחוריה.</p>
<p>הפתרון הוא <strong>dead-letter queue (DLQ)</strong>: אחרי N ניסיונות כושלים מזיזים את ההודעה הצידה. ב-SQS זו הגדרה אחת על התור הראשי:</p>
<pre># SQS redrive policy: after 5 receives, move to DLQ
aws sqs set-queue-attributes --queue-url $Q --attributes '{
  "RedrivePolicy": "{\\"deadLetterTargetArn\\":\\"arn:aws:sqs:eu-west-1:123456789012:orders-dlq\\",\\"maxReceiveCount\\":\\"5\\"}"}'</pre>
<p>אחרי 5 קבלות בלי מחיקה ההודעה עוברת ל-<code>orders-dlq</code>, ושאר התעבורה שוב זורמת. אבל DLQ בלי התראה הוא חור שחור, ולכן מתריעים כשהעומק שלו מעל 0. בודקים את ההודעה, מתקנים את הבאג, ואז עושים <em>redrive</em> ומחזירים את ההודעות לתור הראשי.</p>
<p>הבעיה ההפוכה היא יותר מדי עבודה תקינה. queue סופג פרץ של עומס יפה, וה-producers לא מרגישים אותו. אבל אם הפרץ לא נגמר, תור בלי גבול רק מזיז את הבעיה לזיכרון או לדיסק. <strong>Backpressure</strong> היא הדרך של מערכת להגיד "תאטו" לפני שהיא קורסת. אפשר להגביל את אורך התור, כך ש-producers נדחים או נחסמים (<code>x-max-length</code> ב-RabbitMQ, או flow control). אפשר להגביל כמה הודעות consumer מחזיק בבת אחת (<code>basic.qos prefetch=20</code>), ואפשר לשים rate limit על ה-producers עצמם.</p>
<blockquote>⚠️ טיפ לפרודקשן: retry לשגיאות זמניות עם backoff (או delay queue), אבל שגיאות שלא שווה לנסות שוב (validation) — ישר ל-DLQ. לנסות 400 חמש פעמים רק דוחה את הבלתי נמנע.</blockquote>
<p>נחזור ללקוחה עם שתי הקבלות. ה-queue צדק כשהוא מסר את ההודעה שוב, והוא יעשה את זה גם בעתיד. מה לזכור: קודם עובדים ואחר כך שולחים ack, מצפים לכל הודעה פעמיים, ולהודעות חסרות התקווה נותנים DLQ עם התראה. השאלה הבאה היא באיזה queue לבחור, ו<a href="#/lesson/arch-brokers">השיעור על message brokers</a> משווה ביניהם. על retries עם backoff תקרא ב<a href="#/lesson/arch-resilience">שיעור על תבניות resilience</a>.</p>`
      }
    }
  ],
  diagram:
`producers                QUEUE (backlog)                    consumers (competing)
 [api] --send-->  | m7 | m6 | m5 | m4 | m3 |  --receive-->  [worker A]  process -> ack(delete)
 [cron]-send-->   +---------------------------+  --receive-->  [worker B]  crash! no ack
                        ^                                            |
                        |  visibility timeout expires: m3 reappears  |
                        +--------------------------------------------+
                  receiveCount > maxReceiveCount(5) ?  --> [ DLQ ] --> alarm, inspect, redrive`,
  handsOn: [
    { cmd: "docker run -d --name rmq -p 5672:5672 -p 15672:15672 rabbitmq:3-management", what: { en: "Run RabbitMQ locally with its management UI at http://localhost:15672 (guest/guest) — watch Ready vs Unacked counts.", he: "מריצים RabbitMQ מקומית עם ממשק ניהול ב-http://localhost:15672 (guest/guest) — שים לב ל-Ready מול Unacked." } },
    { cmd: "aws sqs get-queue-attributes --queue-url $Q --attribute-names ApproximateNumberOfMessages ApproximateNumberOfMessagesNotVisible", what: { en: "Backlog vs in-flight. For 'how late is the oldest work', check the ApproximateAgeOfOldestMessage metric in CloudWatch.", he: "Backlog מול in-flight. בשביל 'כמה מאחרת העבודה הכי ישנה' — בודקים את המטריקה ApproximateAgeOfOldestMessage ב-CloudWatch." } },
    { cmd: "aws sqs start-message-move-task --source-arn arn:aws:sqs:eu-west-1:123456789012:orders-dlq", what: { en: "Redrive messages from a DLQ back to their source queue after you've fixed the bug.", he: "מחזירים הודעות מה-DLQ לתור המקור אחרי שתיקנת את הבאג." } },
    { cmd: "rabbitmqctl list_queues name messages_ready messages_unacknowledged consumers", what: { en: "Spot a stuck consumer: messages_unacknowledged high and not moving = someone grabbed work and isn't finishing it.", he: "מזהים consumer תקוע: messages_unacknowledged גבוה ולא זז = מישהו לקח עבודה ולא מסיים אותה." } }
  ],
  mnemonic: {
    en: "\"Work, THEN ack. Twice is nice (if idempotent). Five strikes, DLQ.\"",
    he: "\"קודם עובדים, אחר כך ack. פעמיים זה בסדר (אם אידמפוטנטי). חמש פסילות — DLQ.\""
  },
  pitfalls: [
    { en: "Acking before processing 'for speed' — silently converts your system to at-most-once and loses messages on every crash or deploy.", he: "ack לפני העיבוד 'בשביל מהירות' — הופך בשקט את המערכת ל-at-most-once ומאבד הודעות בכל קריסה או deploy." },
    { en: "Visibility timeout shorter than processing time: the message reappears while still being processed, so two workers do it in parallel.", he: "Visibility timeout קצר מזמן העיבוד: ההודעה חוזרת בזמן שעדיין מעובדת, ושני workers עושים אותה במקביל." },
    { en: "A DLQ nobody watches. Weeks later you discover 40,000 failed orders sitting there — alert on depth > 0.", he: "DLQ שאף אחד לא מסתכל עליו. אחרי שבועות מגלים 40,000 הזמנות שנכשלו ויושבות שם — התראה על עומק > 0." },
    { en: "Autoscaling queue workers on CPU: I/O-bound workers sit at 10% CPU while the backlog explodes. Scale on depth or lag.", he: "Autoscaling ל-workers לפי CPU: workers שתלויים ב-I/O יושבים על 10% CPU בזמן שה-backlog מתפוצץ. עושים scale לפי עומק או lag." }
  ],
  interview: [
    {
      q: { en: "How do you guarantee a payment is charged exactly once when consuming from a queue?", he: "איך מבטיחים שתשלום יחויב בדיוק פעם אחת כשצורכים מ-queue?" },
      a: { en: "You can't get exactly-once delivery, so combine at-least-once delivery with idempotency: use a stable idempotency key (the message or order ID) when calling the payment provider, record processed IDs atomically with the state change (unique constraint), and use conditional state transitions (only charge if status = PENDING). Duplicates then become no-ops.", he: "אי אפשר לקבל exactly-once delivery, אז משלבים at-least-once עם אידמפוטנטיות: משתמשים ב-idempotency key יציב (ה-ID של ההודעה או ההזמנה) בקריאה לספק התשלום, רושמים IDs שעובדו באופן אטומי עם שינוי המצב (unique constraint), ומשתמשים במעברי מצב מותנים (מחייבים רק אם status = PENDING). כפילויות הופכות ל-no-op." }
    },
    {
      q: { en: "Your queue backlog is growing steadily. Walk through your investigation.", he: "ה-backlog בתור גדל בהתמדה. עבור על החקירה." },
      a: { en: "Compare incoming rate vs processing rate. Did producers spike (campaign, retry storm upstream)? Did per-message processing time rise (slow DB, downstream latency)? Are consumers failing and redelivering (receive count, error logs, DLQ)? Are consumers actually running (crashloop, scaled to zero)? Short-term: scale consumers if the downstream can take it; long-term: fix the slow dependency or batch work.", he: "משווים קצב נכנס מול קצב עיבוד. ה-producers קפצו (קמפיין, retry storm מלמעלה)? זמן העיבוד להודעה עלה (DB איטי, latency של downstream)? consumers נכשלים ומקבלים שוב (receive count, לוגים של שגיאות, DLQ)? ה-consumers בכלל רצים (crashloop, scaled to zero)? בטווח הקצר: מוסיפים consumers אם ה-downstream עומד בזה; בטווח הארוך: מתקנים את התלות האיטית או עושים batching." }
    }
  ],
  quiz: [
    {
      q: { en: "A consumer processes a message, then crashes before acking. With at-least-once delivery, what happens?", he: "Consumer מעבד הודעה ואז קורס לפני ה-ack. עם at-least-once delivery, מה קורה?" },
      options: [
        { en: "The message is lost", he: "ההודעה אובדת" },
        { en: "The message is redelivered and processed again", he: "ההודעה נמסרת שוב ומעובדת שוב" },
        { en: "The broker detects the work was done and skips it", he: "ה-broker מזהה שהעבודה בוצעה ומדלג" },
        { en: "The message goes straight to the DLQ", he: "ההודעה עוברת ישר ל-DLQ" }
      ],
      answer: 1,
      explain: { en: "The broker only knows about acks. No ack = redelivery = duplicate processing, which is why consumers must be idempotent.", he: "ה-broker יודע רק על acks. אין ack = מסירה חוזרת = עיבוד כפול, ולכן consumers חייבים להיות אידמפוטנטיים." }
    },
    {
      q: { en: "Producers send 1,000 msg/s. You have 8 consumers at 100 msg/s each. After 10 minutes, the backlog is about:", he: "Producers שולחים 1,000 הודעות לשנייה. יש 8 consumers של 100 לשנייה כל אחד. אחרי 10 דקות ה-backlog הוא בערך:" },
      options: [
        { en: "0 — consumers keep up", he: "0 — ה-consumers עומדים בקצב" },
        { en: "12,000", he: "12,000" },
        { en: "120,000", he: "120,000" },
        { en: "600,000", he: "600,000" }
      ],
      answer: 2,
      explain: { en: "Net growth = 1000 - 800 = 200 msg/s x 600 s = 120,000 messages.", he: "גידול נטו = 1000 - 800 = 200 לשנייה x 600 שניות = 120,000 הודעות." }
    },
    {
      q: { en: "Which consumer operation is naturally idempotent?", he: "איזו פעולת consumer אידמפוטנטית באופן טבעי?" },
      options: [
        { en: "UPDATE stock SET qty = qty - 1 WHERE sku = 'A1'", he: "UPDATE stock SET qty = qty - 1 WHERE sku = 'A1'" },
        { en: "INSERT INTO emails_sent (...) with an auto-increment id", he: "INSERT INTO emails_sent (...) עם id של auto-increment" },
        { en: "UPDATE orders SET status = 'SHIPPED' WHERE id = 7 AND status = 'PAID'", he: "UPDATE orders SET status = 'SHIPPED' WHERE id = 7 AND status = 'PAID'" },
        { en: "Calling the payment API without any key", he: "קריאה ל-API של תשלומים בלי שום key" }
      ],
      answer: 2,
      explain: { en: "The conditional transition only succeeds once; a duplicate finds status already SHIPPED and changes nothing. Decrements and auto-ID inserts double-apply.", he: "המעבר המותנה מצליח רק פעם אחת; כפילות תמצא status שכבר SHIPPED ולא תשנה כלום. הפחתות ו-inserts עם auto-ID מתבצעים פעמיים." }
    },
    {
      q: { en: "What is the main purpose of a dead-letter queue?", he: "מה המטרה העיקרית של dead-letter queue?" },
      options: [
        { en: "Store messages that expired their TTL for billing purposes", he: "לשמור הודעות שה-TTL שלהן פג לצורכי חיוב" },
        { en: "Isolate messages that repeatedly fail so they stop blocking and burning resources", he: "לבודד הודעות שנכשלות שוב ושוב כדי שיפסיקו לחסום ולשרוף משאבים" },
        { en: "Guarantee exactly-once delivery", he: "להבטיח exactly-once delivery" },
        { en: "Speed up consumers by caching messages", he: "להאיץ consumers באמצעות cache של הודעות" }
      ],
      answer: 1,
      explain: { en: "DLQs park poison messages after N attempts so healthy traffic flows; you alert, debug and redrive them.", he: "DLQs מחנים הודעות רעל אחרי N ניסיונות כדי שהתעבורה הבריאה תזרום; מתריעים, מדבגים ועושים להן redrive." }
    }
  ],
  playground: "queue",
  related: ["arch-brokers", "arch-resilience", "arch-event-driven", "k8s-autoscaling"]
});


INFRA.lessons.push({
  id: "arch-brokers",
  track: "architecture",
  order: 5,
  icon: "📡",
  level: 3,
  minutes: 16,
  title: { en: "Message Brokers: RabbitMQ, Kafka & Cloud", he: "Message Brokers: RabbitMQ, Kafka והענן" },
  tldr: {
    en: "RabbitMQ is a smart post office that routes and deletes messages; Kafka is an append-only log you replay by offset; cloud services (SQS/SNS, Pub/Sub, Service Bus) trade knobs for zero ops.",
    he: "RabbitMQ הוא סניף דואר חכם שמנתב ומוחק הודעות; Kafka הוא log של append-only שמנגנים מחדש לפי offset; שירותי הענן (SQS/SNS, Pub/Sub, Service Bus) מוותרים על כפתורים בתמורה לאפס תפעול."
  },
  intro: {
    en: `<p>A new analytics team joins the company and asks for something small: "We'd like all the order events from last week, so we can test our model." You go to look for them. The events passed through RabbitMQ, the billing service read them, and they are gone. Nobody deleted them by mistake. That's how it works.</p>
<p>A colleague says, "If we had used Kafka, they'd still be there." Is that a reason to move everything to Kafka? In this lesson we'll look at the three basic shapes of messaging, see how RabbitMQ and Kafka work inside, and end with a table that helps you choose, including the cloud services that you don't have to run.</p>`,
    he: `<p>צוות analytics חדש מצטרף לחברה ומבקש משהו קטן: "אפשר לקבל את כל ה-events של ההזמנות מהשבוע שעבר, כדי לבדוק את המודל שלנו?" אתה הולך לחפש אותם. ה-events עברו דרך RabbitMQ, שירות ה-billing קרא אותם, והם אינם. אף אחד לא מחק אותם בטעות. ככה זה עובד.</p>
<p>קולגה אומר: "אם היינו משתמשים ב-Kafka, הם עדיין היו שם". זו סיבה להעביר את הכול ל-Kafka? בשיעור הזה נכיר את שלוש הצורות הבסיסיות של messaging, נראה איך RabbitMQ ו-Kafka בנויים מבפנים, ונסיים בטבלה שעוזרת לבחור, כולל שירותי הענן שלא צריך להריץ לבד.</p>`
  },
  analogy: {
    en: "RabbitMQ is a post office: letters arrive, sorting clerks (exchanges) route them into mailboxes (queues) by address rules, and once you pick up your letter it's gone. Kafka is a newspaper archive: every edition is printed once and kept for weeks; each reader keeps a bookmark (offset) and can re-read from any day. SQS is a self-service locker you rent from Amazon — you don't care who runs the building.",
    he: "RabbitMQ זה סניף דואר: מכתבים מגיעים, פקידי מיון (exchanges) מנתבים אותם לתיבות (queues) לפי חוקי כתובת, וברגע שאספת את המכתב — הוא נעלם. Kafka זה ארכיון עיתונים: כל גיליון מודפס פעם אחת ונשמר שבועות; כל קורא מחזיק סימנייה (offset) ויכול לקרוא שוב מכל יום. SQS זה לוקר בשירות עצמי שאתה שוכר מאמזון — לא מעניין אותך מי מתחזק את הבניין."
  },
  sections: [
    {
      h: { en: "A to-do list, an announcement and a history book", he: "רשימת משימות, הכרזה וספר היסטוריה" },
      body: {
        en: `<p>The word "messaging" covers three different needs, so let's separate them first.</p>
<p>A <strong>queue</strong> (point-to-point) is for handing out work. "Resize this image" should be done by <em>one</em> worker, and then the message is deleted. SQS, a RabbitMQ queue and a Service Bus queue all work this way.</p>
<p><strong>Pub/Sub</strong> (fan-out) is for announcing something. When <code>OrderPlaced</code> happens, email, analytics and inventory all want to know, so each message goes to <em>every</em> subscriber. Here you'll meet SNS, the fanout and topic exchanges of RabbitMQ, Google Pub/Sub and Service Bus topics.</p>
<p>A <strong>stream</strong> is a durable, ordered log. Messages are appended to it and <em>stay</em>, whether somebody has read them or not. Each group of consumers remembers its own position and can go back. That suits an event backbone, replay, change data capture (CDC) and analytics pipelines. Kafka, Kinesis, Event Hubs, Redpanda and Pulsar belong to this family.</p>
<p>The difference to remember: a queue is a <strong>to-do list</strong>, where finished items disappear. A log is a <strong>history book</strong>, where nothing disappears until its retention expires. Our analytics team is asking a to-do list for its history.</p>
<p>The shapes can also be combined:</p>
<blockquote>💡 Real world: The classic AWS combo is SNS topic → multiple SQS queues ("fan-out"). Each service gets its own durable queue with its own retries and DLQ, while the publisher sends once.</blockquote>
<p>Let's open the two best-known brokers, starting with the to-do list.</p>`,
        he: `<p>המילה "messaging" מכסה שלושה צרכים שונים, אז קודם נפריד ביניהם.</p>
<p><strong>Queue</strong> (point-to-point) נועד לחלק עבודה. את "תעשה resize לתמונה הזו" צריך לבצע worker <em>אחד</em>, ואז ההודעה נמחקת. כך עובדים SQS, queue ב-RabbitMQ ו-queue ב-Service Bus.</p>
<p><strong>Pub/Sub</strong> (fan-out) נועד להכריז על משהו. כשקורה <code>OrderPlaced</code>, גם המייל, גם ה-analytics וגם המלאי רוצים לדעת, ולכן כל הודעה מגיעה <em>לכל</em> המנויים. כאן תפגוש את SNS, את fanout exchange ואת topic exchange של RabbitMQ, את Google Pub/Sub ואת ה-topics של Service Bus.</p>
<p><strong>Stream</strong> הוא log עמיד ומסודר. הודעות נוספות לסופו ו<em>נשארות</em>, בין שמישהו קרא אותן ובין שלא. כל קבוצת consumers זוכרת את המיקום שלה ויכולה לחזור אחורה. זה מתאים לשדרת events, ל-replay, ל-CDC (מעקב אחרי שינויים ב-database) ול-pipelines של analytics. למשפחה הזו שייכים Kafka, Kinesis, Event Hubs, Redpanda ו-Pulsar.</p>
<p>ההבדל שכדאי לזכור: queue הוא <strong>רשימת משימות</strong>, ומה שבוצע נעלם ממנה. log הוא <strong>ספר היסטוריה</strong>, ושום דבר לא נעלם ממנו עד שה-retention נגמר. צוות ה-analytics שלנו מבקש מרשימת משימות את ההיסטוריה שלה.</p>
<p>אפשר גם לשלב בין הצורות:</p>
<blockquote>💡 מהשטח: הקומבו הקלאסי ב-AWS הוא SNS topic ← כמה SQS queues ("fan-out"). כל service מקבל queue עמיד משלו עם retries ו-DLQ משלו, וה-publisher שולח פעם אחת.</blockquote>
<p>בוא נפתח את שני ה-brokers המוכרים ביותר, ונתחיל ברשימת המשימות.</p>`
      }
    },
    {
      h: { en: "RabbitMQ: a post office with sorting clerks", he: "RabbitMQ: סניף דואר עם פקידי מיון" },
      body: {
        en: `<p>In RabbitMQ, which speaks AMQP 0-9-1, a producer never puts a message straight into a queue. It hands the message to an <strong>exchange</strong>, together with a <strong>routing key</strong> that works like an address on an envelope. Rules called <strong>bindings</strong> connect exchanges to queues and decide who gets a copy. The type of the exchange decides how the address is read:</p>
<ul>
<li><strong>direct</strong>: the routing key must be equal to the binding key, for example <code>pdf.render</code>.</li>
<li><strong>topic</strong>: the binding is a pattern, where <code>*</code> stands for one word and <code>#</code> for zero or more. The binding <code>order.*.eu</code> catches <code>order.created.eu</code>.</li>
<li><strong>fanout</strong>: the key is ignored, and every bound queue gets a copy.</li>
<li><strong>headers</strong>: the match is done on message headers instead of the key.</li>
</ul>
<p>In the following example, the EU billing team wants every order event from Europe and nothing else. Three commands create the exchange, the queue and the rule between them:</p>
<pre># bind a queue to all EU order events
rabbitmqadmin declare exchange name=orders type=topic durable=true
rabbitmqadmin declare queue name=eu-billing durable=true \\
  arguments='{"x-queue-type":"quorum","x-dead-letter-exchange":"dlx"}'
rabbitmqadmin declare binding source=orders destination=eu-billing routing_key="order.*.eu"</pre>
<p>From now on <code>order.created.eu</code> and <code>order.cancelled.eu</code> land in <code>eu-billing</code>, and an American order doesn't. The queue's arguments also ask for a replicated queue (<code>quorum</code>) and for a place to send failed messages (<code>dlx</code>).</p>
<p>This flexibility is RabbitMQ's strength, together with an ack for each message, priorities, TTLs and low latency. It is great for task queues. The weaknesses come from the same design. A message is deleted when it is acked, so there is no replay, although RabbitMQ Streams add a log mode. And one queue handles tens of thousands of messages per second, not millions.</p>
<blockquote>⚠️ Production tip: Use <strong>quorum queues</strong> (Raft-replicated) for anything you care about; classic mirrored queues were removed in RabbitMQ 4.0. And keep queues short — RabbitMQ is happiest when queues are near-empty.</blockquote>
<p>That explains why last week's orders are gone. What would the history book have done?</p>`,
        he: `<p>ב-RabbitMQ, שמדבר AMQP 0-9-1, ה-producer אף פעם לא שם הודעה ישר בתוך queue. הוא מוסר אותה ל-<strong>exchange</strong>, יחד עם <strong>routing key</strong> שעובד כמו כתובת על מעטפה. חוקים שנקראים <strong>bindings</strong> מחברים בין exchanges ל-queues וקובעים מי מקבל עותק. סוג ה-exchange קובע איך קוראים את הכתובת:</p>
<ul>
<li><strong>direct</strong>: ה-routing key חייב להיות זהה ל-binding key, למשל <code>pdf.render</code>.</li>
<li><strong>topic</strong>: ה-binding הוא תבנית, שבה <code>*</code> מייצג מילה אחת ו-<code>#</code> מייצג אפס מילים או יותר. ה-binding <code>order.*.eu</code> תופס את <code>order.created.eu</code>.</li>
<li><strong>fanout</strong>: מתעלמים מה-key, וכל queue מחובר מקבל עותק.</li>
<li><strong>headers</strong>: ההתאמה נעשית לפי ה-headers של ההודעה ולא לפי ה-key.</li>
</ul>
<p>בדוגמה הבאה צוות ה-billing של EU רוצה את כל ה-events של הזמנות מאירופה, ושום דבר אחר. שלוש פקודות יוצרות את ה-exchange, את ה-queue ואת החוק שביניהם:</p>
<pre># bind a queue to all EU order events
rabbitmqadmin declare exchange name=orders type=topic durable=true
rabbitmqadmin declare queue name=eu-billing durable=true \\
  arguments='{"x-queue-type":"quorum","x-dead-letter-exchange":"dlx"}'
rabbitmqadmin declare binding source=orders destination=eu-billing routing_key="order.*.eu"</pre>
<p>מעכשיו <code>order.created.eu</code> ו-<code>order.cancelled.eu</code> נוחתים ב-<code>eu-billing</code>, והזמנה מאמריקה לא. ה-arguments של ה-queue מבקשים גם תור משוכפל (<code>quorum</code>) וגם מקום לשלוח אליו הודעות שנכשלו (<code>dlx</code>).</p>
<p>הגמישות הזו היא החוזקה של RabbitMQ, יחד עם ack לכל הודעה, priorities, TTLs ו-latency נמוך. הוא מצוין ל-task queues. החולשות באות מאותו מבנה. הודעה נמחקת ברגע שהיא מקבלת ack, ולכן אין replay, אם כי RabbitMQ Streams מוסיפים מצב של log. ו-queue אחד מטפל בעשרות אלפי הודעות בשנייה, לא במיליונים.</p>
<blockquote>⚠️ טיפ לפרודקשן: השתמש ב-<strong>quorum queues</strong> (משוכפלים עם Raft) לכל דבר שחשוב לך; classic mirrored queues הוסרו ב-RabbitMQ 4.0. ושמור על queues קצרים — RabbitMQ הכי מאושר כשהתורים כמעט ריקים.</blockquote>
<p>זה מסביר למה ההזמנות מהשבוע שעבר אינן. מה ספר ההיסטוריה היה עושה?</p>`
      }
    },
    {
      h: { en: "Kafka: a log with bookmarks", he: "Kafka: log עם סימניות" },
      body: {
        en: `<p>A Kafka <strong>topic</strong> is split into <strong>partitions</strong>, and each partition is an append-only log. Every record gets the next number in its partition, its <strong>offset</strong>. To survive the loss of a machine, partitions are copied to several brokers. A typical setup is <code>replication.factor=3</code>, <code>min.insync.replicas=2</code> and <code>acks=all</code> in the producer.</p>
<p>Which partition does a record go to? The key decides, by <code>hash(key) % partitions</code>. All records with the same key, for example one <code>customerId</code>, land in the same partition. This matters because <strong>order is guaranteed only inside a partition</strong>, never across the whole topic.</p>
<p>Readers work in <strong>consumer groups</strong>. Inside a group, each partition belongs to exactly one consumer. With 12 partitions, at most 12 consumers in the group are busy, and the 13th sits idle. A different group doesn't compete with this one at all, so billing and analytics each get everything.</p>
<p>A consumer marks its place by committing the offset it has processed, like a bookmark. If it commits after the work, you get at-least-once. If you move the bookmark back, you get a <strong>replay</strong> of history.</p>
<p>How far back? As far as the retention allows, by size or by time (<code>retention.ms</code>, 7 days by default). There is also <strong>log compaction</strong>, which keeps the latest value of each key forever. The commands put these ideas together:</p>
<pre>kafka-topics.sh --create --topic orders --partitions 12 --replication-factor 3 \\
  --config min.insync.replicas=2 --config retention.ms=604800000
kafka-consumer-groups.sh --describe --group billing   # shows LAG per partition</pre>
<p>The number 604800000 is 7 days in milliseconds. The second command describes the billing group, and its most important column is LAG:</p>
<blockquote>💡 Real world: Consumer <strong>lag</strong> (latest offset minus committed offset) is THE Kafka health metric. LinkedIn, where Kafka was born, pushes trillions of messages per day through it.</blockquote>
<p>Our analytics team would create a new group, start it at the earliest offset, and read the whole week without bothering anyone. So, Kafka for everything? Not so fast.</p>`,
        he: `<p><strong>Topic</strong> ב-Kafka מחולק ל-<strong>partitions</strong>, וכל partition הוא log של append-only. כל רשומה מקבלת את המספר הבא ב-partition שלה, ה-<strong>offset</strong>. כדי לשרוד אובדן של מכונה, מעתיקים כל partition לכמה brokers. הגדרה טיפוסית היא <code>replication.factor=3</code>, <code>min.insync.replicas=2</code>, ו-<code>acks=all</code> ב-producer.</p>
<p>לאיזה partition רשומה מגיעה? ה-key קובע, לפי <code>hash(key) % partitions</code>. כל הרשומות עם אותו key, למשל <code>customerId</code> אחד, נוחתות באותו partition. זה חשוב כי <strong>הסדר מובטח רק בתוך partition</strong>, ואף פעם לא על פני כל ה-topic.</p>
<p>הקוראים עובדים ב-<strong>consumer groups</strong>. בתוך group, כל partition שייך ל-consumer אחד בדיוק. עם 12 partitions, לכל היותר 12 consumers ב-group עסוקים, וה-13 יושב בטל. group אחר לא מתחרה בזה בכלל, ולכן billing ו-analytics מקבלים כל אחד את הכול.</p>
<p>ה-consumer מסמן את המקום שלו כשהוא עושה commit ל-offset שעיבד, כמו סימנייה. אם ה-commit נעשה אחרי העבודה, מקבלים at-least-once. אם מזיזים את הסימנייה אחורה, מקבלים <strong>replay</strong> של ההיסטוריה.</p>
<p>כמה אחורה? כמה שה-retention מאפשר, לפי גודל או לפי זמן (<code>retention.ms</code>, שהוא 7 ימים כברירת מחדל). יש גם <strong>log compaction</strong>, ששומר לנצח את הערך האחרון של כל key. הפקודות האלה מחברות את הכול:</p>
<pre>kafka-topics.sh --create --topic orders --partitions 12 --replication-factor 3 \\
  --config min.insync.replicas=2 --config retention.ms=604800000
kafka-consumer-groups.sh --describe --group billing   # shows LAG per partition</pre>
<p>המספר 604800000 הוא 7 ימים במילישניות. הפקודה השנייה מתארת את ה-group של billing, והעמודה הכי חשובה שלה היא LAG:</p>
<blockquote>💡 מהשטח: <strong>Lag</strong> של consumer (ה-offset האחרון פחות ה-offset שעשו לו commit) הוא מטריקת הבריאות של Kafka. ב-LinkedIn, שם Kafka נולד, עוברים דרכו טריליוני הודעות ביום.</blockquote>
<p>צוות ה-analytics שלנו היה יוצר group חדש, מתחיל אותו מה-offset המוקדם ביותר, וקורא את כל השבוע בלי להפריע לאף אחד. אז Kafka לכל דבר? לא כל כך מהר.</p>`
      }
    },
    {
      h: { en: "So which one do we pick?", he: "אז במה בוחרים?" },
      body: {
        en: `<p>Kafka gives you history, but somebody has to run it, choose partition counts and watch rebalances. If all you need is to resize images, that is a lot of machine for a small job. Here are the main options side by side. Start with the second row, "after consume", because it answers most of the questions:</p>
<table>
<tr><th></th><th>RabbitMQ</th><th>Kafka</th><th>SQS / SNS</th><th>GCP Pub/Sub</th><th>Azure Service Bus</th></tr>
<tr><td>Model</td><td>Queue + routing</td><td>Partitioned log</td><td>Queue / fan-out topic</td><td>Pub/sub</td><td>Queue + topics</td></tr>
<tr><td>After consume</td><td>Deleted on ack</td><td>Retained (replay)</td><td>Deleted</td><td>Deleted (seek/snapshots possible)</td><td>Deleted</td></tr>
<tr><td>Ordering</td><td>Per queue (1 consumer)</td><td>Per partition</td><td>FIFO queues per group ID</td><td>With ordering keys</td><td>Sessions</td></tr>
<tr><td>Throughput</td><td>~10k–100k/s</td><td>Millions/s</td><td>Near-unlimited (standard)</td><td>Very high</td><td>High (Premium)</td></tr>
<tr><td>Ops burden</td><td>You run it</td><td>You run it (or MSK/Confluent)</td><td>Zero</td><td>Zero</td><td>Zero</td></tr>
</table>
<p>If you want Kafka without running it, there are managed versions, such as MSK and Confluent.</p>
<p>From the table we get a few rules of thumb:</p>
<ul>
<li><strong>A task queue or complex routing</strong>: RabbitMQ or SQS.</li>
<li><strong>An event backbone with replay, many independent readers and high volume</strong>: Kafka, or Kinesis or Event Hubs.</li>
<li><strong>You're on AWS and want something boring that works</strong>: SNS+SQS.</li>
<li><strong>Enterprise .NET with sessions, transactions and scheduled messages</strong>: Service Bus.</li>
</ul>
<blockquote>⚠️ Production tip: SQS FIFO is limited (300 msg/s per API action without batching, much more with high-throughput mode) and orders only within a MessageGroupId — choose group IDs like Kafka keys.</blockquote>
<p>Back to the analytics request. If last week's orders are something the company will ask for again, order events belong in a log, and the image resizing can stay happily in its queue. Many companies run both. What to remember: Rabbit routes and deletes, Kafka keeps and replays. Next, see what you can build on top of events in <a href="#/lesson/arch-event-driven">the lesson on event-driven architecture</a>. If acks and duplicates are still new to you, go back to <a href="#/lesson/arch-queues">the lesson on queues</a>.</p>`,
        he: `<p>Kafka נותן לך היסטוריה, אבל מישהו צריך להריץ אותו, לבחור מספר partitions ולעקוב אחרי rebalances. אם כל מה שצריך הוא resize לתמונות, זו הרבה מכונה בשביל עבודה קטנה. הנה האפשרויות העיקריות זו לצד זו. התחל מהשורה השנייה, "אחרי צריכה", כי היא עונה על רוב השאלות:</p>
<table>
<tr><th></th><th>RabbitMQ</th><th>Kafka</th><th>SQS / SNS</th><th>GCP Pub/Sub</th><th>Azure Service Bus</th></tr>
<tr><td>מודל</td><td>Queue + routing</td><td>Log מחולק ל-partitions</td><td>Queue / topic ל-fan-out</td><td>Pub/sub</td><td>Queue + topics</td></tr>
<tr><td>אחרי צריכה</td><td>נמחק ב-ack</td><td>נשמר (replay)</td><td>נמחק</td><td>נמחק (אפשר seek/snapshots)</td><td>נמחק</td></tr>
<tr><td>סדר</td><td>לפי queue (consumer אחד)</td><td>לפי partition</td><td>FIFO queues לפי group ID</td><td>עם ordering keys</td><td>Sessions</td></tr>
<tr><td>Throughput</td><td>~10k–100k לשנייה</td><td>מיליונים לשנייה</td><td>כמעט בלי גבול (standard)</td><td>גבוה מאוד</td><td>גבוה (Premium)</td></tr>
<tr><td>עומס תפעולי</td><td>אתה מריץ</td><td>אתה מריץ (או MSK/Confluent)</td><td>אפס</td><td>אפס</td><td>אפס</td></tr>
</table>
<p>מי שרוצה Kafka בלי להריץ אותו יכול לקחת גרסה מנוהלת, כמו MSK או Confluent.</p>
<p>מהטבלה יוצאים כמה כללי אצבע:</p>
<ul>
<li><strong>Task queue או routing מורכב</strong>: בוחרים RabbitMQ או SQS.</li>
<li><strong>שדרת events עם replay, הרבה קוראים עצמאיים ונפח גבוה</strong>: בוחרים Kafka, או Kinesis או Event Hubs.</li>
<li><strong>אתה על AWS ורוצה משהו משעמם שעובד</strong>: בוחרים SNS+SQS.</li>
<li><strong>Enterprise ב-.NET עם sessions, טרנזקציות ו-scheduled messages</strong>: בוחרים Service Bus.</li>
</ul>
<blockquote>⚠️ טיפ לפרודקשן: SQS FIFO מוגבל (300 הודעות לשנייה לכל API action בלי batching, הרבה יותר במצב high-throughput) ושומר על סדר רק בתוך MessageGroupId — בחר group IDs כמו שבוחרים keys ב-Kafka.</blockquote>
<p>נחזור לבקשה של צוות ה-analytics. אם החברה תבקש שוב את ההזמנות של השבוע שעבר, המקום של events כאלה הוא ב-log, וה-resize של התמונות יכול להישאר בשמחה ב-queue שלו. הרבה חברות מריצות את שניהם. מה לזכור: Rabbit מנתב ומוחק, Kafka שומר ומנגן מחדש. בהמשך תראה מה אפשר לבנות מעל events ב<a href="#/lesson/arch-event-driven">שיעור על ארכיטקטורה מונחית events</a>. אם acks וכפילויות עדיין חדשים לך, חזור אל <a href="#/lesson/arch-queues">השיעור על queues</a>.</p>`
      }
    }
  ],
  diagram:
`RabbitMQ:  producer --(key: order.created.eu)--> [topic exchange]
                                  |  binding "order.*.eu"   | binding "#"
                                  v                         v
                             [eu-billing q]            [audit q]   -> consumed & DELETED

Kafka topic "orders" (3 partitions), key = customerId
  P0: |0|1|2|3|4|5|6|7|   <- group "billing"   consumer A @ offset 6
  P1: |0|1|2|3|4|         <- group "billing"   consumer B @ offset 4
  P2: |0|1|2|3|4|5|       <- group "billing"   consumer C @ offset 2  (lag 3)
       group "analytics" reads the SAME partitions with its OWN offsets`,
  handsOn: [
    { cmd: "docker run -d --name kafka -p 9092:9092 apache/kafka:3.8.0", what: { en: "Start a single-node Kafka (KRaft mode, no ZooKeeper) for experiments.", he: "מרימים Kafka עם node אחד (מצב KRaft, בלי ZooKeeper) לניסויים." } },
    { cmd: "docker exec -it kafka /opt/kafka/bin/kafka-console-producer.sh --bootstrap-server localhost:9092 --topic orders --property parse.key=true --property key.separator=:", what: { en: "Produce keyed messages (type cust1:hello). Same key always lands in the same partition.", he: "שולחים הודעות עם key (הקלד cust1:hello). אותו key תמיד נוחת באותו partition." } },
    { cmd: "docker exec -it kafka /opt/kafka/bin/kafka-consumer-groups.sh --bootstrap-server localhost:9092 --group billing --reset-offsets --to-earliest --topic orders --execute", what: { en: "Replay: rewind a consumer group to the beginning (group must be stopped). Impossible with a classic queue.", he: "Replay: מחזירים consumer group להתחלה (ה-group חייב להיות עצור). בלתי אפשרי עם queue קלאסי." } },
    { cmd: "aws sns subscribe --topic-arn $TOPIC --protocol sqs --notification-endpoint $QUEUE_ARN", what: { en: "Wire the SNS→SQS fan-out: every message published to the topic lands in this queue too (queue policy must allow SNS).", he: "מחברים fan-out של SNS←SQS: כל הודעה שמתפרסמת ל-topic נוחתת גם ב-queue הזה (ה-queue policy צריך לאשר ל-SNS)." } }
  ],
  mnemonic: {
    en: "\"Rabbit Routes, Kafka Keeps.\" Rabbit is a post office (route, deliver, delete); Kafka is a library (append, keep, re-read by bookmark).",
    he: "\"Rabbit מנתב, Kafka שומר.\" Rabbit זה סניף דואר (מנתב, מוסר, מוחק); Kafka זה ספרייה (מוסיף, שומר, קורא שוב לפי סימנייה)."
  },
  pitfalls: [
    { en: "Expecting global ordering in Kafka. You only get order within a partition — key by the entity whose events must be ordered (orderId, accountId).", he: "לצפות לסדר גלובלי ב-Kafka. יש סדר רק בתוך partition — בוחרים key לפי הישות שה-events שלה חייבים להיות מסודרים (orderId, accountId)." },
    { en: "Too few partitions: they cap consumer parallelism per group, and increasing them later changes key→partition mapping, breaking ordering for existing keys.", he: "מעט מדי partitions: הם מגבילים את המקביליות של consumers בכל group, והגדלה בהמשך משנה את המיפוי key←partition ושוברת סדר ל-keys קיימים." },
    { en: "A hot key (one huge customer) pins one partition at 100% while others idle — consider compound keys or splitting that tenant.", he: "Hot key (לקוח ענק אחד) מקבע partition אחד על 100% בזמן שהשאר בטלים — שקלו keys מורכבים או פיצול של אותו tenant." },
    { en: "Using Kafka as a task queue with per-message retries: a single slow/poison record blocks its whole partition. You need retry topics + DLQ topics.", he: "להשתמש ב-Kafka כ-task queue עם retries לכל הודעה: רשומה איטית/רעילה אחת חוסמת את כל ה-partition. צריך retry topics ו-DLQ topics." }
  ],
  interview: [
    {
      q: { en: "You need all events for an order processed in order, but want high parallelism. How do you design the Kafka topic?", he: "צריך שכל ה-events של הזמנה יעובדו לפי הסדר, אבל רוצים מקביליות גבוהה. איך מתכננים את ה-topic ב-Kafka?" },
      a: { en: "Use orderId as the message key so all events of one order go to the same partition (ordered), while different orders spread across many partitions. Size partitions for peak parallelism (e.g. 24–48), run up to that many consumers per group, set acks=all with idempotent producers so retries don't reorder or duplicate.", he: "משתמשים ב-orderId בתור key, כך שכל ה-events של הזמנה אחת הולכים לאותו partition (מסודרים), והזמנות שונות מתפזרות על הרבה partitions. קובעים מספר partitions לפי המקביליות בשיא (למשל 24–48), מריצים עד כמה consumers כאלה לכל group, ומגדירים acks=all עם idempotent producer כדי ש-retries לא ישבשו סדר או ייצרו כפילויות." }
    },
    {
      q: { en: "Kafka vs RabbitMQ — how do you choose?", he: "Kafka מול RabbitMQ — איך בוחרים?" },
      a: { en: "RabbitMQ for task distribution, complex routing, per-message acks/priorities/TTLs and low-latency work queues where messages are done once consumed. Kafka for high-volume event streams that multiple independent consumers read, need replay or long retention, stream processing, or CDC. If you need both patterns, many companies run both.", he: "RabbitMQ לחלוקת משימות, routing מורכב, ack/priorities/TTL לכל הודעה ו-work queues עם latency נמוך, שבהן הודעה גמורה ברגע שנצרכה. Kafka ל-streams של events בנפח גבוה שהרבה consumers עצמאיים קוראים, שצריכים replay או retention ארוך, stream processing או CDC. אם צריך את שני הדפוסים — הרבה חברות מריצות את שניהם." }
    }
  ],
  quiz: [
    {
      q: { en: "A Kafka topic has 6 partitions. A consumer group has 10 consumers. How many actively consume?", he: "ל-topic ב-Kafka יש 6 partitions. ב-consumer group יש 10 consumers. כמה צורכים בפועל?" },
      options: [
        { en: "10 — Kafka splits partitions between them", he: "10 — Kafka מפצל partitions ביניהם" },
        { en: "6 — one per partition, 4 sit idle", he: "6 — אחד לכל partition, 4 יושבים בטלים" },
        { en: "1 — only the group leader consumes", he: "1 — רק ה-leader של ה-group צורך" },
        { en: "60 — each consumer reads every partition", he: "60 — כל consumer קורא כל partition" }
      ],
      answer: 1,
      explain: { en: "Within a group, a partition is owned by exactly one consumer. Extra consumers are standby until a rebalance.", he: "בתוך group, partition שייך ל-consumer אחד בדיוק. consumers עודפים הם standby עד rebalance." }
    },
    {
      q: { en: "Which RabbitMQ exchange type delivers a copy to every bound queue regardless of routing key?", he: "איזה סוג exchange ב-RabbitMQ מעביר עותק לכל queue מחובר בלי קשר ל-routing key?" },
      options: [
        { en: "direct", he: "direct" },
        { en: "topic with binding key '*'", he: "topic עם binding key '*'" },
        { en: "fanout", he: "fanout" },
        { en: "headers", he: "headers" }
      ],
      answer: 2,
      explain: { en: "fanout ignores the key. A topic binding of '*' only matches single-word keys; '#' would match all.", he: "fanout מתעלם מה-key. binding של '*' ב-topic תופס רק keys של מילה אחת; '#' היה תופס הכול." }
    },
    {
      q: { en: "A new analytics team wants to process the last 5 days of order events. Which system makes this trivial?", he: "צוות analytics חדש רוצה לעבד את ה-events של ההזמנות מ-5 הימים האחרונים. איזו מערכת הופכת את זה לטריוויאלי?" },
      options: [
        { en: "RabbitMQ classic queue", he: "Classic queue ב-RabbitMQ" },
        { en: "SQS standard queue", he: "SQS standard queue" },
        { en: "Kafka with 7-day retention", he: "Kafka עם retention של 7 ימים" },
        { en: "SNS topic", he: "SNS topic" }
      ],
      answer: 2,
      explain: { en: "Kafka retains records independent of consumption; a new consumer group can start from an offset 5 days back. Queues delete on consume; SNS doesn't store.", he: "Kafka שומר רשומות בלי קשר לצריכה; consumer group חדש יכול להתחיל מ-offset של לפני 5 ימים. queues מוחקים בצריכה; SNS לא שומר בכלל." }
    },
    {
      q: { en: "Where does Kafka guarantee message ordering?", he: "איפה Kafka מבטיח סדר הודעות?" },
      options: [
        { en: "Across the entire topic", he: "על כל ה-topic" },
        { en: "Within a single partition", he: "בתוך partition בודד" },
        { en: "Within a consumer group", he: "בתוך consumer group" },
        { en: "Nowhere — Kafka is unordered", he: "בשום מקום — Kafka לא מסודר" }
      ],
      answer: 1,
      explain: { en: "Offsets are per partition. Route related messages to the same partition via the key.", he: "Offsets הם לכל partition. מנתבים הודעות קשורות לאותו partition דרך ה-key." }
    }
  ],
  related: ["arch-queues", "arch-event-driven", "arch-sync-vs-async"]
});

INFRA.lessons.push({
  id: "arch-caching",
  track: "architecture",
  order: 6,
  icon: "⚡",
  level: 2,
  minutes: 16,
  title: { en: "Caching: Patterns, Eviction & Stampedes", he: "Caching: תבניות, Eviction ו-Stampedes" },
  tldr: {
    en: "A cache trades freshness for speed; the math of hit ratio decides if it's worth it, and invalidation decides if it's correct.",
    he: "Cache מחליף טריות במהירות; המתמטיקה של hit ratio קובעת אם זה משתלם, וה-invalidation קובע אם זה נכון."
  },
  intro: {
    en: `<p>Somebody notices that a few product pages show an old price, and does the obvious thing: <code>FLUSHALL</code> on Redis. The prices are correct now. Two minutes later the database is at 100% CPU, the site is timing out, and the person who typed the command is looking at a graph that goes straight up.</p>
<p>Why would clearing a cache take down a database that worked perfectly this morning? The answer is in a bit of arithmetic, and we'll start with it. Then we'll see how to read and write through a cache, how to keep old prices out of it without a flush, and what happens when one popular key expires at a bad moment.</p>`,
    he: `<p>מישהו שם לב שכמה דפי מוצר מציגים מחיר ישן, ועושה את הדבר המתבקש: <code>FLUSHALL</code> על Redis. עכשיו המחירים נכונים. שתי דקות אחר כך ה-database על 100% CPU, האתר מחזיר timeouts, ומי שהקליד את הפקודה מסתכל על גרף שעולה ישר למעלה.</p>
<p>למה ניקוי של cache מפיל database שעבד מצוין הבוקר? התשובה נמצאת בקצת חשבון, וממנו נתחיל. אחר כך נראה איך קוראים וכותבים דרך cache, איך שומרים שלא יהיו בו מחירים ישנים גם בלי flush, ומה קורה כש-key פופולרי אחד פג ברגע לא טוב.</p>`
  },
  analogy: {
    en: "A cache is the snack drawer in your desk. The supermarket (database) has everything but is a 20-minute trip; the drawer has a few things and takes 2 seconds. You restock it when it's empty (cache-aside), throw out what you haven't touched in ages (LRU), and check expiry dates (TTL). Cache stampede? That's the whole office discovering the drawer is empty at the same moment and all driving to the supermarket together.",
    he: "Cache זה מגירת החטיפים בשולחן. הסופר (database) יש בו הכול, אבל זה 20 דקות נסיעה; במגירה יש כמה דברים וזה 2 שניות. ממלאים אותה כשהיא מתרוקנת (cache-aside), זורקים את מה שלא נגעת בו מלא זמן (LRU), ובודקים תאריכי תפוגה (TTL). Cache stampede? זה כל המשרד מגלה באותו רגע שהמגירה ריקה וכולם נוסעים ביחד לסופר."
  },
  sections: [
    {
      h: { en: "The arithmetic behind the outage", he: "החשבון שמאחורי התקלה" },
      body: {
        en: `<p>Every read first checks the cache. If the data is there, it's a hit. If not, it's a miss, and you pay for the database as well. So the average latency is <code>hit_ratio × cache_latency + (1 − hit_ratio) × (cache_latency + db_latency)</code>. Say Redis answers in 1 ms and a database query takes 50 ms:</p>
<table>
<tr><th>Hit ratio</th><th>Avg latency</th><th>DB load (of 10k req/s)</th></tr>
<tr><td>0%</td><td>51 ms</td><td>10,000 q/s</td></tr>
<tr><td>80%</td><td>11 ms</td><td>2,000 q/s</td></tr>
<tr><td>95%</td><td>3.5 ms</td><td>500 q/s</td></tr>
<tr><td>99%</td><td>1.5 ms</td><td>100 q/s</td></tr>
</table>
<p>Look at the last column and not at the latency. From 95% to 99% the average improves by two milliseconds, which nobody will notice. But the database gets <strong>5x</strong> less traffic. The last few percent of hit ratio are worth far more than they look.</p>
<p>Now read the table from bottom to top, and you have our outage. The database was sized for 100 or 500 queries per second, because that's all it ever saw. After the flush it got the full 10,000. A cold start or a restart of the cache does the same thing.</p>
<p>When does a cache pay off? When the data is <strong>read much more than it is written</strong>, when <strong>a few items are very popular</strong> (say, the top 1% of products get 50% of the views), and when it is <strong>expensive to compute</strong>. Caching something that will be read once only adds latency.</p>
<blockquote>💡 Real world: Monitor <code>keyspace_hits / (keyspace_hits + keyspace_misses)</code> from Redis INFO. A sudden hit-ratio drop after a deploy usually means a changed cache key format.</blockquote>
<p>So the cache is worth having, and it carries more weight than we thought. How do we put data into it?</p>`,
        he: `<p>כל קריאה בודקת קודם את ה-cache. אם הדאטה שם, זה hit. אם לא, זה miss, ומשלמים גם על ה-database. לכן ה-latency הממוצע הוא <code>hit_ratio × cache_latency + (1 − hit_ratio) × (cache_latency + db_latency)</code>. נניח ש-Redis עונה ב-1 ms ושאילתת DB לוקחת 50 ms:</p>
<table>
<tr><th>Hit ratio</th><th>Latency ממוצע</th><th>עומס על ה-DB (מתוך 10k req/s)</th></tr>
<tr><td>0%</td><td>51 ms</td><td>10,000 q/s</td></tr>
<tr><td>80%</td><td>11 ms</td><td>2,000 q/s</td></tr>
<tr><td>95%</td><td>3.5 ms</td><td>500 q/s</td></tr>
<tr><td>99%</td><td>1.5 ms</td><td>100 q/s</td></tr>
</table>
<p>הסתכל על העמודה האחרונה ולא על ה-latency. מ-95% ל-99% הממוצע משתפר בשתי מילישניות, ואף אחד לא ירגיש בזה. אבל ה-database מקבל <strong>פי 5</strong> פחות תעבורה. האחוזים האחרונים של ה-hit ratio שווים הרבה יותר ממה שנראה.</p>
<p>עכשיו קרא את הטבלה מלמטה למעלה, והנה התקלה שלנו. ה-database תוכנן ל-100 או ל-500 שאילתות בשנייה, כי זה כל מה שהוא ראה אי פעם. אחרי ה-flush הוא קיבל את כל ה-10,000. גם cold start או restart של ה-cache עושים את אותו דבר.</p>
<p>מתי cache משתלם? כשהדאטה <strong>נקרא הרבה יותר משהוא נכתב</strong>, כש<strong>מעט פריטים פופולריים במיוחד</strong> (למשל, 1% מהמוצרים מקבלים 50% מהצפיות), וכשהוא <strong>יקר לחישוב</strong>. לשמור ב-cache משהו שייקרא פעם אחת רק מוסיף latency.</p>
<blockquote>💡 מהשטח: עוקבים אחרי <code>keyspace_hits / (keyspace_hits + keyspace_misses)</code> מתוך INFO של Redis. ירידה פתאומית ב-hit ratio אחרי deploy בדרך כלל אומרת שפורמט ה-cache key השתנה.</blockquote>
<p>אז ה-cache משתלם, והוא נושא יותר משקל ממה שחשבנו. איך מכניסים אליו דאטה?</p>`
      }
    },
    {
      h: { en: "Reading and writing through a cache", he: "לקרוא ולכתוב דרך cache" },
      body: {
        en: `<p>The default pattern is <strong>cache-aside</strong>, also called lazy loading. The application reads the cache, and on a miss it reads the database and fills the cache for the next reader. When the data changes, it updates the database and <em>deletes</em> the key. Here are both directions:</p>
<pre>def get_product(pid):
    key = f"product:v2:{pid}"
    cached = redis.get(key)
    if cached:
        return json.loads(cached)                 # hit
    row = db.query("SELECT ... WHERE id=%s", pid) # miss
    redis.set(key, json.dumps(row), ex=300 + random.randint(0, 60))  # TTL + jitter
    return row

def update_product(pid, data):
    db.update(pid, data)
    redis.delete(f"product:v2:{pid}")              # invalidate, don't set</pre>
<p>The first reader of a product pays the full price, and the ones after it get the copy for about five minutes. Two small details here will help us later: the random seconds added to the TTL, and the <code>v2</code> inside the key.</p>
<blockquote>⚠️ Production tip: On write, <em>delete</em> the key instead of setting the new value. Two concurrent writers that both "set" can race and leave the older value in cache forever (until TTL).</blockquote>
<p>There are three relatives of this pattern, and you'll meet them in libraries and documentation. In <strong>read-through</strong>, the cache library loads from the database by itself, and the rest is the same.</p>
<p>In <strong>write-through</strong>, every write goes to the cache and the database together. The cache is always warm and fresh, but writes are slower, and you store data that perhaps nobody will read.</p>
<p>In <strong>write-back</strong> (or write-behind), you write only to the cache, and it is saved to the database later, in batches. Writes are very fast, and a crash of the cache loses data. That's acceptable for counters and metrics, and rarely for money.</p>
<p>Deleting the key on every write sounds simple. So how did an old price get into our cache?</p>`,
        he: `<p>תבנית ברירת המחדל היא <strong>cache-aside</strong>, שנקראת גם lazy loading. האפליקציה קוראת מה-cache, וב-miss היא קוראת מה-database וממלאת את ה-cache בשביל הקורא הבא. כשהדאטה משתנה, היא מעדכנת את ה-database ו<em>מוחקת</em> את ה-key. הנה שני הכיוונים:</p>
<pre>def get_product(pid):
    key = f"product:v2:{pid}"
    cached = redis.get(key)
    if cached:
        return json.loads(cached)                 # hit
    row = db.query("SELECT ... WHERE id=%s", pid) # miss
    redis.set(key, json.dumps(row), ex=300 + random.randint(0, 60))  # TTL + jitter
    return row

def update_product(pid, data):
    db.update(pid, data)
    redis.delete(f"product:v2:{pid}")              # invalidate, don't set</pre>
<p>הקורא הראשון של מוצר משלם את המחיר המלא, והבאים אחריו מקבלים את העותק במשך כחמש דקות. שני פרטים קטנים כאן יעזרו לנו בהמשך: השניות האקראיות שנוספות ל-TTL, וה-<code>v2</code> שבתוך ה-key.</p>
<blockquote>⚠️ טיפ לפרודקשן: בכתיבה — <em>מוחקים</em> את ה-key במקום לכתוב את הערך החדש. שני writers במקביל שעושים "set" יכולים להיכנס ל-race ולהשאיר את הערך הישן ב-cache לנצח (עד ה-TTL).</blockquote>
<p>לתבנית הזו יש שלוש קרובות משפחה שתפגוש בספריות ובתיעוד. ב-<strong>read-through</strong> ספריית ה-cache טוענת מה-database בעצמה, וכל השאר זהה.</p>
<p>ב-<strong>write-through</strong> כל כתיבה הולכת גם ל-cache וגם ל-database ביחד. ה-cache תמיד חם וטרי, אבל הכתיבות איטיות יותר, ושומרים דאטה שאולי אף אחד לא יקרא.</p>
<p>ב-<strong>write-back</strong> (או write-behind) כותבים רק ל-cache, והוא נשמר ב-database אחר כך, ב-batches. הכתיבות מהירות מאוד, וקריסה של ה-cache מאבדת דאטה. זה מתקבל על הדעת ל-counters ולמטריקות, וכמעט אף פעם לא לכסף.</p>
<p>למחוק את ה-key בכל כתיבה נשמע פשוט. אז איך נכנס מחיר ישן ל-cache שלנו?</p>`
      }
    },
    {
      h: { en: "How old may the data be?", he: "כמה ישן מותר לדאטה להיות?" },
      body: {
        en: `<p>Usually somebody forgot one of the paths. The admin screen deletes the key, but the nightly price import writes straight to the database. Phil Karlton is quoted for a reason: <em>"There are only two hard things in Computer Science: cache invalidation and naming things."</em> You have three tools, from the simple one to the hard one.</p>
<p>The first is a <strong>TTL</strong>. The data may be stale for at most that many seconds, so let the business choose the number: a product description can live for 1 h, a price for 60 s, and a stock count perhaps shouldn't be cached at all. A TTL is also the safety net for every path you forgot.</p>
<p>The second is <strong>explicit invalidation</strong>: delete the key on write, as we did, or publish a change event (from CDC or Kafka) that everyone who holds a cache listens to. The third is a <strong>versioned key</strong>, such as <code>product:v2:42</code> or <code>user:42:ver17</code>. You change the version, nobody asks for the old entry any more, and it ages out quietly. Mind the scope, though: a new number per user or product replaces one entry, and going from <code>v2</code> to <code>v3</code> for all products is a flush under another name.</p>
<p>Data also leaves the cache for another reason: memory runs out, and <strong>eviction</strong> begins. In Redis the setting is <code>maxmemory-policy</code>:</p>
<ul>
<li><code>allkeys-lru</code> evicts what hasn't been used for the longest time. It's the usual choice for a pure cache.</li>
<li><code>allkeys-lfu</code> evicts what is used least often, which is better when the popular items stay popular.</li>
<li><code>volatile-ttl</code> looks only at keys with a TTL and evicts those closest to expiring.</li>
<li><code>noeviction</code> makes writes fail. That's right when Redis is your database, and wrong when it's a cache.</li>
</ul>
<pre>redis-cli CONFIG SET maxmemory 2gb
redis-cli CONFIG SET maxmemory-policy allkeys-lru
redis-cli INFO stats | grep -E "keyspace_(hits|misses)|evicted_keys"</pre>
<p>The last command prints the counters that tell you if it works.</p>
<blockquote>⚠️ Production tip: Rising <code>evicted_keys</code> with falling hit ratio = your working set no longer fits. Add memory or shrink values before blaming the DB.</blockquote>
<p>So a TTL protects us from old data. But it also creates a precise moment at which a popular key disappears.</p>`,
        he: `<p>בדרך כלל מישהו שכח אחד מהמסלולים. מסך הניהול מוחק את ה-key, אבל ייבוא המחירים הלילי כותב ישר ל-database. לא סתם מצטטים את Phil Karlton: <em>"יש רק שני דברים קשים במדעי המחשב: cache invalidation ומתן שמות לדברים."</em> יש לך שלושה כלים, מהפשוט לקשה.</p>
<p>הראשון הוא <strong>TTL</strong>. הדאטה יכול להיות לא עדכני לכל היותר במספר השניות הזה, ולכן כדאי שהביזנס יבחר אותו: תיאור מוצר יכול לחיות שעה, מחיר 60 שניות, ואת הכמות במלאי אולי לא כדאי לשמור בכלל. TTL הוא גם רשת הביטחון לכל המסלולים ששכחת.</p>
<p>השני הוא <strong>invalidation מפורש</strong>: מוחקים את ה-key בכתיבה, כמו שעשינו, או מפרסמים event של שינוי (מ-CDC או מ-Kafka) שכל מי שמחזיק cache מקשיב לו. השלישי הוא <strong>key עם גרסה</strong>, כמו <code>product:v2:42</code> או <code>user:42:ver17</code>. משנים את הגרסה, אף אחד כבר לא מבקש את הרשומה הישנה, והיא מזדקנת ויוצאת בשקט. רק שים לב להיקף: מספר חדש לכל משתמש או מוצר מחליף רשומה אחת, ומעבר מ-<code>v2</code> ל-<code>v3</code> לכל המוצרים הוא flush בשם אחר.</p>
<p>דאטה יוצא מה-cache גם מסיבה אחרת: הזיכרון נגמר, ומתחיל <strong>eviction</strong>. ב-Redis ההגדרה היא <code>maxmemory-policy</code>:</p>
<ul>
<li><code>allkeys-lru</code> מוציא את מה שלא השתמשו בו הכי הרבה זמן. זו הבחירה הרגילה ל-cache טהור.</li>
<li><code>allkeys-lfu</code> מוציא את מה שמשתמשים בו הכי פחות, וזה עדיף כשהפריטים הפופולריים נשארים פופולריים.</li>
<li><code>volatile-ttl</code> מסתכל רק על keys עם TTL ומוציא את אלה שהכי קרובים לפוג.</li>
<li><code>noeviction</code> גורם לכתיבות להיכשל. זה נכון כש-Redis הוא ה-database שלך, ולא נכון כשהוא cache.</li>
</ul>
<pre>redis-cli CONFIG SET maxmemory 2gb
redis-cli CONFIG SET maxmemory-policy allkeys-lru
redis-cli INFO stats | grep -E "keyspace_(hits|misses)|evicted_keys"</pre>
<p>הפקודה האחרונה מדפיסה את המונים שאומרים לך אם זה עובד.</p>
<blockquote>⚠️ טיפ לפרודקשן: <code>evicted_keys</code> עולה ו-hit ratio יורד = ה-working set כבר לא נכנס. הוסף זיכרון או הקטן ערכים לפני שמאשימים את ה-DB.</blockquote>
<p>אז TTL מגן עלינו מדאטה ישן. אבל הוא גם יוצר רגע מדויק שבו key פופולרי נעלם.</p>`
      }
    },
    {
      h: { en: "When a popular key disappears", he: "כש-key פופולרי נעלם" },
      body: {
        en: `<p>Imagine that the homepage lives under one key and gets 5,000 req/s. The key expires, and recomputing it takes ~200 ms. During that time, <strong>~1,000 requests miss at the same moment</strong>, and all of them send the same expensive query to the database. The database slows down, the recompute takes longer, and more requests pile up.</p>
<p>This is a <strong>cache stampede</strong>, also known as a <strong>thundering herd</strong>. It has a bigger version too. If a deploy fills the whole cache with TTL=3600, everything expires together an hour later. There are four ways to calm the herd:</p>
<ul>
<li><strong>Let only one caller do the work.</strong> The first takes a lock (<code>SET lock:key 1 NX EX 10</code>), and the others wait a moment or get the old value. Go's <code>singleflight</code> does this inside one process, and the idea is called request coalescing.</li>
<li><strong>Serve the old value while you refresh.</strong> One worker recomputes in the background and nobody waits. CDNs support it with <code>Cache-Control: stale-while-revalidate=60</code>.</li>
<li><strong>Refresh a little early, by chance.</strong> With probabilistic early expiration (XFetch), each reader has a small chance to refresh the key, and it grows as the TTL gets closer to its end.</li>
<li><strong>Spread the expiry times.</strong> That is what the random seconds in our code are for: <code>ttl = 300 + rand(0..60)</code>. This is called TTL jitter.</li>
</ul>
<blockquote>💡 Real world: Facebook's memcache paper (2013) describes "leases" exactly for this: a miss hands out a lease token so only one client refills a key, and others wait a few ms and retry.</blockquote>
<p>One decision is left: where the cache should live, and in which product.</p>`,
        he: `<p>דמיין שדף הבית יושב תחת key אחד ומקבל 5,000 req/s. ה-key פג, ולחשב אותו מחדש לוקח ~200 ms. בזמן הזה <strong>~1,000 בקשות מפספסות באותו רגע</strong>, וכולן שולחות ל-database את אותה שאילתה יקרה. ה-database מאט, החישוב לוקח יותר זמן, ועוד בקשות נערמות.</p>
<p>זה <strong>cache stampede</strong>, שנקרא גם <strong>thundering herd</strong>. יש לו גם גרסה גדולה יותר. אם deploy ממלא את כל ה-cache עם TTL=3600, הכול פג ביחד שעה אחר כך. יש ארבע דרכים להרגיע את העדר:</p>
<ul>
<li><strong>לתת רק לקורא אחד לעשות את העבודה.</strong> הראשון לוקח lock (<code>SET lock:key 1 NX EX 10</code>), והאחרים מחכים רגע או מקבלים את הערך הישן. <code>singleflight</code> של Go עושה את זה בתוך process אחד, ולרעיון קוראים request coalescing.</li>
<li><strong>להגיש את הערך הישן בזמן שמרעננים.</strong> worker אחד מחשב מחדש ברקע ואף אחד לא מחכה. CDNs תומכים בזה עם <code>Cache-Control: stale-while-revalidate=60</code>.</li>
<li><strong>לרענן קצת מוקדם, לפי הגרלה.</strong> ב-probabilistic early expiration (XFetch) לכל קורא יש סיכוי קטן לרענן את ה-key, והוא גדל ככל שה-TTL מתקרב לסופו.</li>
<li><strong>לפזר את זמני התפוגה.</strong> בשביל זה יש בקוד שלנו שניות אקראיות: <code>ttl = 300 + rand(0..60)</code>. לזה קוראים TTL jitter.</li>
</ul>
<blockquote>💡 מהשטח: המאמר של Facebook על memcache (2013) מתאר "leases" בדיוק בשביל זה: miss מחלק lease token כך שרק לקוח אחד ממלא את ה-key, והשאר מחכים כמה ms ומנסים שוב.</blockquote>
<p>נשארה החלטה אחת: איפה ה-cache צריך לשבת, ובאיזה מוצר.</p>`
      }
    },
    {
      h: { en: "Redis or Memcached, and back to the flush", he: "Redis או Memcached, וחזרה ל-flush" },
      body: {
        en: `<p>Two products come up in every discussion, and the difference between them is easy to see side by side:</p>
<table>
<tr><th></th><th>Redis / Valkey</th><th>Memcached</th></tr>
<tr><td>Data types</td><td>Strings, hashes, lists, sets, sorted sets, streams, HyperLogLog</td><td>Strings (blobs) only</td></tr>
<tr><td>Threads</td><td>Command execution single-threaded (I/O threads optional)</td><td>Multi-threaded</td></tr>
<tr><td>Persistence / replication</td><td>RDB/AOF, replicas, Sentinel, Cluster</td><td>None — pure cache</td></tr>
<tr><td>Extras</td><td>Pub/sub, Lua, locks, rate limiters, leaderboards</td><td>Simple, predictable, great for huge flat caches</td></tr>
</table>
<p>Pick <strong>Redis</strong> by default, or <strong>Valkey</strong>, the fork maintained under the Linux Foundation. Sooner or later you'll want a sorted set or a rate limiter, and it will be there. Pick <strong>Memcached</strong> when you need a giant and simple cache of blobs that uses many threads.</p>
<p>Your data can also be cached in several places on the way to the user. From the closest to the farthest: the browser, the CDN (CloudFront, Cloudflare), the API gateway or reverse proxy, the memory of the process, a distributed cache, and finally the buffer pool of the database itself.</p>
<p>The two in the middle are the ones you'll choose between most often. An in-process cache (Caffeine, or a Map with LRU) answers in ~100 ns, but every pod has its own copy and they don't agree with each other. Redis takes ~0.5–1 ms over the network, and everyone sees the same value.</p>
<blockquote>⚠️ Production tip: Never make the cache a hard dependency. If Redis is down, fall back to the DB with a circuit breaker and rate limit — or you've turned a performance optimization into a single point of failure.</blockquote>
<p>Now, what should our colleague have done about the old prices? Deleted only the keys of the products whose price was wrong, and left the rest of the cache to do its job. What to remember: the database is sized for the misses, delete on write, always set a TTL and add jitter to it. To go deeper into the product, continue to <a href="#/lesson/redis-deep">Redis in depth</a>. When the cache isn't enough and the system still has to grow, go to <a href="#/lesson/arch-scaling">the lesson on scaling</a>.</p>`,
        he: `<p>שני מוצרים עולים בכל דיון, וקל לראות את ההבדל כשמציבים אותם זה לצד זה:</p>
<table>
<tr><th></th><th>Redis / Valkey</th><th>Memcached</th></tr>
<tr><td>טיפוסי דאטה</td><td>Strings, hashes, lists, sets, sorted sets, streams, HyperLogLog</td><td>רק Strings (blobs)</td></tr>
<tr><td>Threads</td><td>הרצת פקודות single-threaded (I/O threads אופציונליים)</td><td>Multi-threaded</td></tr>
<tr><td>Persistence / replication</td><td>RDB/AOF, replicas, Sentinel, Cluster</td><td>אין — cache טהור</td></tr>
<tr><td>תוספות</td><td>Pub/sub, Lua, locks, rate limiters, leaderboards</td><td>פשוט, צפוי, מעולה ל-caches ענקיים ושטוחים</td></tr>
</table>
<p>ברירת המחדל היא <strong>Redis</strong>, או <strong>Valkey</strong>, ה-fork שמתוחזק תחת Linux Foundation. במוקדם או במאוחר תרצה sorted set או rate limiter, והם יהיו שם. ב-<strong>Memcached</strong> בוחרים כשצריך cache ענק ופשוט של blobs שמנצל הרבה threads.</p>
<p>הדאטה יכול להישמר ב-cache גם בכמה תחנות בדרך למשתמש. מהקרובה לרחוקה: הדפדפן, ה-CDN (CloudFront, Cloudflare), ה-API gateway או ה-reverse proxy, הזיכרון של ה-process, cache מבוזר, ולבסוף ה-buffer pool של ה-database עצמו.</p>
<p>בין שתי התחנות שבאמצע תבחר הכי הרבה. cache בתוך ה-process (Caffeine, או Map עם LRU) עונה ב-~100 ns, אבל לכל pod יש עותק משלו והעותקים לא מסכימים ביניהם. Redis לוקח ~0.5–1 ms ברשת, וכולם רואים את אותו ערך.</p>
<blockquote>⚠️ טיפ לפרודקשן: לעולם אל תהפוך את ה-cache לתלות קשיחה. אם Redis נפל — fallback ל-DB עם circuit breaker ו-rate limit. אחרת הפכת אופטימיזציית ביצועים ל-single point of failure.</blockquote>
<p>אז מה הקולגה שלנו היה צריך לעשות עם המחירים הישנים? למחוק רק את ה-keys של המוצרים שהמחיר שלהם שגוי, ולתת לשאר ה-cache להמשיך לעבוד. מה לזכור: ה-database מתוכנן רק ל-misses, בכתיבה מוחקים, ותמיד מגדירים TTL ומוסיפים לו jitter. כדי להעמיק במוצר עצמו, המשך אל <a href="#/lesson/redis-deep">השיעור על Redis לעומק</a>. כשה-cache לא מספיק והמערכת עדיין צריכה לגדול, עבור אל <a href="#/lesson/arch-scaling">השיעור על scaling</a>.</p>`
      }
    }
  ],
  diagram:
`CACHE-ASIDE                                 STAMPEDE (hot key expires)
 app --GET k--> [Redis]  hit? -> return       t=0  key expires
  |   miss                                    t+1ms   req1 miss -> DB
  +--SELECT--> [DB] --row--> app              t+2ms   req2 miss -> DB
  +--SET k EX 300+jitter--> [Redis]           ...     req1000 miss -> DB  (DB on fire)
 write: UPDATE DB, then DEL k                 fix: lock/singleflight, stale-while-revalidate`,
  handsOn: [
    { cmd: "docker run -d --name redis -p 6379:6379 redis:7 --maxmemory 50mb --maxmemory-policy allkeys-lru", what: { en: "Run Redis as a capped LRU cache — fill it past 50 MB and watch evicted_keys climb.", he: "מריצים Redis כ-cache מוגבל עם LRU — ממלאים מעבר ל-50 MB ורואים את evicted_keys מטפס." } },
    { cmd: "redis-cli SET product:v2:42 '{\"name\":\"mug\"}' EX 300 && redis-cli TTL product:v2:42", what: { en: "Set a key with a 5-minute TTL and check how long it has left.", he: "שומרים key עם TTL של 5 דקות ובודקים כמה זמן נשאר לו." } },
    { cmd: "redis-cli INFO stats | grep -E 'keyspace_hits|keyspace_misses|evicted_keys'", what: { en: "Compute your real hit ratio = hits / (hits + misses).", he: "מחשבים את ה-hit ratio האמיתי = hits / (hits + misses)." } },
    { cmd: "redis-cli --hotkeys", what: { en: "Find the hottest keys (requires an LFU maxmemory-policy) — your stampede candidates.", he: "מוצאים את ה-keys הכי חמים (דורש maxmemory-policy של LFU) — המועמדים ל-stampede." } }
  ],
  mnemonic: {
    en: "\"Read aside, write delete, jitter the expiry, one cook per miss.\"",
    he: "\"קוראים מהצד, בכתיבה מוחקים, מוסיפים jitter לתפוגה, טבח אחד לכל miss.\""
  },
  pitfalls: [
    { en: "Caching without a TTL 'because we invalidate on write' — one missed invalidation path and stale data lives forever.", he: "Cache בלי TTL 'כי אנחנו עושים invalidation בכתיבה' — מסלול invalidation אחד שנשכח ודאטה ישן חי לנצח." },
    { en: "Caching per-user or highly unique keys (search queries with timestamps) — near-0% hit ratio, pure overhead and memory churn.", he: "Cache ל-keys ייחודיים מאוד (חיפושים עם timestamps) — hit ratio קרוב ל-0%, תקורה טהורה ותחלופת זיכרון." },
    { en: "Flushing the whole cache during a deploy at peak traffic: the DB suddenly gets 10–100x its usual load. Warm up gradually or version keys.", he: "Flush לכל ה-cache בזמן deploy בשעת שיא: ה-DB פתאום מקבל פי 10–100 מהעומס הרגיל. מחממים בהדרגה או משתמשים ב-keys עם גרסה." },
    { en: "Caching negative results forgotten: repeated lookups for non-existent IDs always miss and hit the DB (cache penetration). Cache 'not found' briefly too.", he: "שוכחים לשמור תוצאות שליליות: חיפושים חוזרים ל-IDs שלא קיימים תמיד מפספסים ופוגעים ב-DB (cache penetration). שומרים גם 'לא נמצא' לזמן קצר." }
  ],
  interview: [
    {
      q: { en: "Your DB handles 10k QPS fine with a 95% cache hit ratio. What happens if the hit ratio drops to 80%?", he: "ה-DB שלך מחזיק טוב 10k QPS עם cache hit ratio של 95%. מה קורה אם ה-hit ratio יורד ל-80%?" },
      a: { en: "DB load goes from 500 to 2,000 QPS — 4x — even though the hit ratio 'only' dropped 15 points. If the DB was sized for ~500 QPS, it saturates, latency climbs, and you may cascade into timeouts. Hence: alert on hit ratio, capacity-plan the DB for realistic miss rates, and protect it with rate limits and stampede protection.", he: "העומס על ה-DB עולה מ-500 ל-2,000 QPS — פי 4 — למרות שה-hit ratio ירד 'רק' ב-15 נקודות. אם ה-DB תוכנן ל-~500 QPS, הוא נחנק, ה-latency מטפס, ואפשר להתגלגל ל-timeouts בשרשרת. לכן: התראה על hit ratio, תכנון capacity ל-DB לפי שיעורי miss ריאליים, והגנה עליו עם rate limits והגנה מ-stampede." }
    },
    {
      q: { en: "Why delete the cache key on update instead of writing the new value?", he: "למה מוחקים את ה-key בעדכון במקום לכתוב את הערך החדש?" },
      a: { en: "Concurrent writers can interleave: A writes DB=1, B writes DB=2, B sets cache=2, A sets cache=1 — cache is now stale until TTL. Deleting makes the next reader load the current DB value. Small races remain (a reader can repopulate with an old read), which TTLs, versioning or delayed double-delete further reduce.", he: "Writers במקביל יכולים להשתלב: A כותב DB=1, B כותב DB=2, B שם cache=2, A שם cache=1 — ה-cache עכשיו ישן עד ה-TTL. מחיקה גורמת לקורא הבא לטעון את הערך הנוכחי מה-DB. נשארים races קטנים (קורא יכול למלא מחדש עם קריאה ישנה), ש-TTL, גרסאות או delayed double-delete מצמצמים עוד." }
    }
  ],
  quiz: [
    {
      q: { en: "Cache latency 1 ms, DB 50 ms, hit ratio 90%. Average read latency is roughly:", he: "Latency של cache הוא 1 ms, של DB הוא 50 ms, hit ratio של 90%. ה-latency הממוצע לקריאה הוא בערך:" },
      options: [
        { en: "1 ms", he: "1 ms" },
        { en: "6 ms", he: "6 ms" },
        { en: "25 ms", he: "25 ms" },
        { en: "45 ms", he: "45 ms" }
      ],
      answer: 1,
      explain: { en: "1 ms (always check cache) + 10% × 50 ms = 6 ms.", he: "1 ms (תמיד בודקים cache) + 10% × 50 ms = 6 ms." }
    },
    {
      q: { en: "Which Redis maxmemory-policy fits a pure cache best?", he: "איזה maxmemory-policy ב-Redis הכי מתאים ל-cache טהור?" },
      options: [
        { en: "noeviction", he: "noeviction" },
        { en: "allkeys-lru", he: "allkeys-lru" },
        { en: "volatile-lru with no TTLs set", he: "volatile-lru בלי TTLs מוגדרים" },
        { en: "Disable maxmemory entirely", he: "לבטל את maxmemory לגמרי" }
      ],
      answer: 1,
      explain: { en: "allkeys-lru evicts any key by recency. noeviction makes writes fail; volatile-* only evicts keys with TTLs; no maxmemory risks OOM.", he: "allkeys-lru מוציא כל key לפי זמן שימוש אחרון. noeviction גורם לכתיבות להיכשל; volatile-* מוציא רק keys עם TTL; בלי maxmemory מסתכנים ב-OOM." }
    },
    {
      q: { en: "A hot key expires and 2,000 requests hit the DB at once. Which fix targets this directly?", he: "Key חם פג ו-2,000 בקשות פוגעות ב-DB בבת אחת. איזה תיקון מטפל בזה ישירות?" },
      options: [
        { en: "Increase the DB connection pool", he: "להגדיל את ה-connection pool של ה-DB" },
        { en: "Switch from Redis to Memcached", he: "לעבור מ-Redis ל-Memcached" },
        { en: "Request coalescing / a recompute lock with stale-while-revalidate", he: "Request coalescing / lock לחישוב מחדש עם stale-while-revalidate" },
        { en: "Lower the TTL so data is fresher", he: "להוריד את ה-TTL כדי שהדאטה יהיה טרי יותר" }
      ],
      answer: 2,
      explain: { en: "Only one caller should recompute while others wait or get the stale value. A bigger pool just lets more duplicate queries hurt the DB; a lower TTL makes it happen more often.", he: "רק קורא אחד צריך לחשב מחדש בזמן שהשאר מחכים או מקבלים ערך ישן. pool גדול יותר רק מאפשר ליותר שאילתות כפולות לפגוע ב-DB; TTL נמוך יותר גורם לזה לקרות יותר." }
    }
  ],
  playground: "cache",
  related: ["arch-resilience", "arch-scaling", "db-replication"]
});

INFRA.lessons.push({
  id: "arch-resilience",
  track: "architecture",
  order: 7,
  icon: "🛡️",
  level: 3,
  minutes: 17,
  title: { en: "Resilience Patterns", he: "תבניות Resilience" },
  tldr: {
    en: "Fail fast (timeouts), retry politely (backoff + jitter), stop hammering the sick (circuit breaker), contain the blast (bulkheads), and degrade gracefully.",
    he: "נכשלים מהר (timeouts), מנסים שוב בנימוס (backoff + jitter), מפסיקים להכות את החולה (circuit breaker), מגבילים את רדיוס הפיצוץ (bulkheads), ומתדרדרים בחן."
  },
  intro: {
    en: `<p>There is a small carousel at the bottom of the product page: "people also bought". Its service has a bad afternoon and starts answering in 40 seconds instead of 40 milliseconds. Ten minutes later nobody can pay. The checkout code never calls the recommendations service, and it is down all the same.</p>
<p>How does a decoration take down the cash register? Step by step we'll follow the failure as it spreads, and at each step add the pattern that would have stopped it. At the end you'll be able to look at a list of dependencies and say what should happen when each one of them breaks.</p>`,
    he: `<p>בתחתית של דף המוצר יש קרוסלה קטנה: "אנשים קנו גם". לשירות שמאחוריה יש אחר צהריים רע, והוא מתחיל לענות אחרי 40 שניות במקום אחרי 40 מילישניות. עשר דקות אחר כך אף אחד לא יכול לשלם. הקוד של ה-checkout בכלל לא קורא לשירות ההמלצות, ובכל זאת הוא למטה.</p>
<p>איך קישוט מפיל את הקופה? נעקוב אחרי התקלה צעד אחרי צעד, ובכל צעד נוסיף את התבנית שהייתה עוצרת אותה. בסוף תוכל להסתכל על רשימת תלויות ולהגיד מה צריך לקרות כשכל אחת מהן נשברת.</p>`
  },
  analogy: {
    en: "Your house's electrical panel: each room has its own breaker (bulkhead) so a shorted toaster doesn't kill the fridge. The breaker trips when something's wrong (circuit breaker) instead of letting the wires melt, and you don't flip it back on 50 times per second — you wait, then try once (half-open). Timeouts are hanging up on a call that's just ringing; backoff with jitter is not having the entire neighborhood call the electric company at the exact same second after the outage.",
    he: "לוח החשמל בבית: לכל חדר יש מפסק משלו (bulkhead) כדי שטוסטר עם קצר לא יפיל את המקרר. המפסק קופץ כשמשהו לא בסדר (circuit breaker) במקום לתת לחוטים להימס, ואתה לא מרים אותו בחזרה 50 פעם בשנייה — מחכים, ואז מנסים פעם אחת (half-open). Timeout זה לנתק שיחה שרק מצלצלת; backoff עם jitter זה שכל השכונה לא מתקשרת לחברת החשמל באותה שנייה בדיוק אחרי ההפסקה."
  },
  sections: [
    {
      h: { en: "Stop waiting: timeouts", he: "להפסיק לחכות: timeouts" },
      body: {
        en: `<p>Each request to the product page waited for the carousel, and while it waited it held a thread and a connection. After a while all of them were held by requests that were waiting. New requests found nothing free, including the ones that wanted to pay. This is a <strong>cascading failure</strong>: a slow dependency made <em>our</em> service unavailable.</p>
<p>The first defence is one parameter, a timeout on every network call. Don't trust the defaults. Python's <code>requests</code> has no timeout at all unless you set one, and Java's HttpURLConnection waits forever.</p>
<pre>requests.get(url, timeout=(0.5, 2.0))           # (connect, read) seconds
ctx, cancel := context.WithTimeout(ctx, 400*time.Millisecond)  // Go
await fetch(url, { signal: AbortSignal.timeout(400) })        // JS</pre>
<p>The Python call has two numbers. The <strong>connect</strong> timeout can be short, ~100 ms–1 s inside a datacenter, because connecting is either fast or hopeless. The <strong>request</strong> timeout should come from measurement: take the p99.9 of the dependency and add a margin. If p99.9 is 250 ms, 400 ms is reasonable.</p>
<p>In a chain of calls, the time has to be shared. If the user's request has a budget of 2 s and 1.5 s are gone, the next call should get 500 ms and not a fresh 2 s of its own. This is called <strong>deadline propagation</strong>, and gRPC does it for you with deadlines.</p>
<blockquote>⚠️ Production tip: Outer timeouts must be longer than inner ones. Gateway 30 s → service 10 s → DB 5 s. If the gateway gives up at 5 s while the service still waits 10 s for the DB, you burn resources on answers nobody will receive.</blockquote>
<p>With a 400 ms timeout, the carousel stops holding threads for 40 seconds. Now the call fails quickly. Should we try again?</p>`,
        he: `<p>כל בקשה לדף המוצר חיכתה לקרוסלה, ובזמן ההמתנה החזיקה thread ו-connection. אחרי זמן מה כולם היו תפוסים בידי בקשות שמחכות. בקשות חדשות לא מצאו כלום פנוי, כולל אלה שרצו לשלם. זה <strong>cascading failure</strong>: תלות איטית הפכה את <em>השירות שלנו</em> ללא זמין.</p>
<p>ההגנה הראשונה היא פרמטר אחד, timeout על כל קריאת רשת. אל תסמוך על ברירות המחדל. ל-<code>requests</code> של Python אין timeout בכלל אם לא הגדרת אותו, ו-HttpURLConnection של Java מחכה לנצח.</p>
<pre>requests.get(url, timeout=(0.5, 2.0))           # (connect, read) seconds
ctx, cancel := context.WithTimeout(ctx, 400*time.Millisecond)  // Go
await fetch(url, { signal: AbortSignal.timeout(400) })        // JS</pre>
<p>בקריאה של Python יש שני מספרים. ה-<strong>connect</strong> timeout יכול להיות קצר, ~100 ms–1 s בתוך datacenter, כי חיבור הוא או מהיר או חסר סיכוי. את ה-<strong>request</strong> timeout קובעים לפי מדידה: לוקחים את ה-p99.9 של התלות ומוסיפים מרווח. אם ה-p99.9 הוא 250 ms, אז 400 ms הוא ערך הגיוני.</p>
<p>בשרשרת של קריאות צריך לחלק את הזמן. אם לבקשה של המשתמש יש תקציב של 2 שניות ו-1.5 כבר נגמרו, הקריאה הבאה צריכה לקבל 500 ms ולא 2 שניות חדשות משלה. לזה קוראים <strong>deadline propagation</strong>, ו-gRPC עושה את זה בשבילך עם deadlines.</p>
<blockquote>⚠️ טיפ לפרודקשן: timeouts חיצוניים חייבים להיות ארוכים מהפנימיים. Gateway 30 שניות ← service 10 ← DB 5. אם ה-gateway מוותר אחרי 5 שניות בזמן שה-service עדיין מחכה 10 ל-DB — שורפים משאבים על תשובות שאף אחד לא יקבל.</blockquote>
<p>עם timeout של 400 ms, הקרוסלה כבר לא מחזיקה threads במשך 40 שניות. עכשיו הקריאה נכשלת מהר. כדאי לנסות שוב?</p>`
      }
    },
    {
      h: { en: "Trying again without making it worse", he: "לנסות שוב בלי להחמיר את המצב" },
      body: {
        en: `<p>Often, yes. A connection reset, a 503, a 429 or a timeout may pass on its own, and errors like these are called <em>transient</em>. But imagine that the service is failing because it is overloaded, and every client immediately tries 3 more times. The load becomes four times bigger at the worst possible moment. This is a <strong>retry storm</strong>.</p>
<p>A polite retry waits, and waits longer each time: 100 ms, then 200, 400, 800 and so on, up to a cap (for example 10 s, and 3–5 attempts in total). This is <strong>exponential backoff</strong>. It also adds <strong>jitter</strong>, a random part, so that clients that failed together won't come back together. AWS calls the simplest form "full jitter": <code>sleep = random(0, min(cap, base × 2^attempt))</code>. In code:</p>
<pre>def call_with_retry(fn, attempts=4, base=0.1, cap=5.0):
    for i in range(attempts):
        try:
            return fn()
        except TransientError:
            if i == attempts - 1:
                raise
            time.sleep(random.uniform(0, min(cap, base * 2 ** i)))  # full jitter</pre>
<p>Notice what is caught: only <code>TransientError</code>. A 400, 401, 403, 404 or 422 will give the same answer next time, so there's no point in asking again. The last attempt raises the error instead of swallowing it.</p>
<p>Three more rules keep retries from becoming the problem:</p>
<ul>
<li>Retry only <strong>idempotent</strong> operations, or use an idempotency key (we'll get to it at the end).</li>
<li>Respect the <code>Retry-After</code> header, and set a <strong>retry budget</strong>, for example retries ≤ 10% of the requests.</li>
<li>Retry at <strong>one layer</strong> only. Three attempts at each of 3 layers aren't 9 calls, they are 27x the load.</li>
</ul>
<blockquote>💡 Real world: Many big outages are retry storms: a short blip, then synchronized clients hammer the recovering service until it falls again. Jitter and budgets turn a cliff into a slope.</blockquote>
<p>But our recommendations service won't recover in 800 ms. It has been sick for ten minutes, and we're still knocking on its door.</p>`,
        he: `<p>הרבה פעמים כן. connection reset, 503, 429 או timeout יכולים לעבור לבד, ולשגיאות כאלה קוראים <em>זמניות</em> (transient). אבל דמיין שהשירות נכשל בגלל עומס, וכל לקוח מנסה מיד עוד 3 פעמים. העומס גדל פי ארבעה ברגע הכי גרוע שאפשר. זה <strong>retry storm</strong>.</p>
<p>retry מנומס מחכה, ובכל פעם מחכה יותר: 100 ms, אחר כך 200, 400, 800 וכן הלאה, עד תקרה (למשל 10 שניות, ו-3–5 ניסיונות בסך הכול). זה <strong>exponential backoff</strong>. הוא גם מוסיף <strong>jitter</strong>, חלק אקראי, כדי שלקוחות שנכשלו ביחד לא יחזרו ביחד. ב-AWS קוראים לצורה הפשוטה ביותר "full jitter": <code>sleep = random(0, min(cap, base × 2^attempt))</code>. בקוד זה נראה כך:</p>
<pre>def call_with_retry(fn, attempts=4, base=0.1, cap=5.0):
    for i in range(attempts):
        try:
            return fn()
        except TransientError:
            if i == attempts - 1:
                raise
            time.sleep(random.uniform(0, min(cap, base * 2 ** i)))  # full jitter</pre>
<p>שים לב מה נתפס: רק <code>TransientError</code>. שגיאות 400, 401, 403, 404 או 422 יחזירו את אותה תשובה גם בפעם הבאה, ולכן אין טעם לשאול שוב. הניסיון האחרון זורק את השגיאה ולא בולע אותה.</p>
<p>עוד שלושה כללים שומרים שה-retries לא יהפכו לבעיה בעצמם:</p>
<ul>
<li>עושים retry רק לפעולות <strong>אידמפוטנטיות</strong>, או משתמשים ב-idempotency key (נגיע אליו בסוף).</li>
<li>מכבדים את ה-header <code>Retry-After</code>, ומגדירים <strong>retry budget</strong>, למשל retries ≤ 10% מהבקשות.</li>
<li>עושים retry רק ב<strong>שכבה אחת</strong>. שלושה ניסיונות בכל אחת מ-3 שכבות הם לא 9 קריאות, אלא הגברה של העומס פי 27.</li>
</ul>
<blockquote>💡 מהשטח: הרבה תקלות גדולות הן retry storms: תקלה קצרה, ואז לקוחות מסונכרנים מפציצים את השירות שמתאושש עד שהוא נופל שוב. Jitter ו-budgets הופכים צוק למדרון.</blockquote>
<p>אבל שירות ההמלצות שלנו לא יתאושש תוך 800 ms. הוא חולה כבר עשר דקות, ואנחנו עדיין דופקים לו בדלת.</p>`
      }
    },
    {
      h: { en: "Leave the sick service alone: the circuit breaker", he: "להניח לשירות החולה: ה-circuit breaker" },
      body: {
        en: `<p>A <strong>circuit breaker</strong> wraps the calls to a dependency and counts failures, much like the breaker in your electrical panel. It is always in one of three states:</p>
<ul>
<li><strong>Closed</strong> is the normal state, and calls pass through. If too many fail, for example 50% of the last 20 calls, or if calls take more than 2 s, the breaker opens.</li>
<li><strong>Open</strong> means that calls fail <em>immediately</em>, without touching the dependency. You return an error or a fallback. After a wait, for example 30 s, it moves to the third state.</li>
<li><strong>Half-Open</strong> lets a few trial calls through. If they succeed it closes, and if they fail it opens again.</li>
</ul>
<p>The open state helps both sides. Your threads don't wait for an answer that isn't coming, and the sick service gets some quiet time to recover. The same numbers in Resilience4j look like this:</p>
<pre># Resilience4j (Spring Boot application.yml)
resilience4j.circuitbreaker.instances.pricing:
  slidingWindowSize: 20
  failureRateThreshold: 50
  slowCallDurationThreshold: 2s
  waitDurationInOpenState: 30s
  permittedNumberOfCallsInHalfOpenState: 3</pre>
<p>You don't have to write one yourself. There is Resilience4j for Java, Polly for .NET, opossum for Node and gobreaker for Go. A service mesh can do something similar from the outside: Istio's outlier detection removes bad hosts from the pool.</p>
<blockquote>⚠️ Production tip: Export breaker state as a metric and alert on it. A breaker that's been Open for an hour is an outage you're quietly hiding behind fallbacks.</blockquote>
<p>The breaker needs a few failures before it opens. What protects the checkout during those first moments?</p>`,
        he: `<p><strong>Circuit breaker</strong> עוטף את הקריאות לתלות וסופר כשלונות, בדומה למפסק בלוח החשמל שלך. הוא תמיד באחד משלושה מצבים:</p>
<ul>
<li><strong>Closed</strong> הוא המצב הרגיל, והקריאות עוברות. אם יותר מדי מהן נכשלות, למשל 50% מ-20 הקריאות האחרונות, או אם הן לוקחות יותר מ-2 שניות, ה-breaker נפתח.</li>
<li><strong>Open</strong> אומר שקריאות נכשלות <em>מיד</em>, בלי לגעת בתלות. מחזירים שגיאה או fallback. אחרי המתנה, למשל 30 שניות, עוברים למצב השלישי.</li>
<li><strong>Half-Open</strong> נותן לכמה קריאות ניסיון לעבור. אם הן מצליחות הוא נסגר, ואם הן נכשלות הוא נפתח שוב.</li>
</ul>
<p>המצב הפתוח עוזר לשני הצדדים. ה-threads שלך לא מחכים לתשובה שלא תגיע, והשירות החולה מקבל קצת שקט כדי להתאושש. אותם מספרים ב-Resilience4j נראים כך:</p>
<pre># Resilience4j (Spring Boot application.yml)
resilience4j.circuitbreaker.instances.pricing:
  slidingWindowSize: 20
  failureRateThreshold: 50
  slowCallDurationThreshold: 2s
  waitDurationInOpenState: 30s
  permittedNumberOfCallsInHalfOpenState: 3</pre>
<p>לא צריך לכתוב אחד כזה לבד. יש Resilience4j ל-Java, Polly ל-.NET, opossum ל-Node ו-gobreaker ל-Go. גם service mesh יכול לעשות משהו דומה מבחוץ: ה-outlier detection של Istio מוציא hosts בעייתיים מה-pool.</p>
<blockquote>⚠️ טיפ לפרודקשן: ייצא את מצב ה-breaker כמטריקה והגדר עליו התראה. breaker שנמצא ב-Open כבר שעה זו תקלה שאתה מסתיר בשקט מאחורי fallbacks.</blockquote>
<p>ה-breaker צריך כמה כשלונות לפני שהוא נפתח. מה מגן על ה-checkout ברגעים הראשונים האלה?</p>`
      }
    },
    {
      h: { en: "Walls and queues at the door: bulkheads and rate limits", he: "קירות ותור בכניסה: bulkheads ו-rate limits" },
      body: {
        en: `<p>Ships are divided into sealed compartments called <strong>bulkheads</strong>, so that one hole doesn't sink the ship. In software you do the same with resources. Give pricing 20 threads of its own and recommendations another 20. When recommendations hangs, it can use up only its own 20, and pricing and checkout don't notice. The same idea works at other sizes: separate node pools or clusters for critical and batch work, or a quota for each tenant.</p>
<p>Bulkheads protect you from the services you call. <strong>Rate limiting</strong> protects you from the ones that call you, including your own clients with bugs. The classic algorithm is the <strong>token bucket</strong>.</p>
<p>Picture a bucket that holds up to <strong>B</strong> tokens and is refilled at <strong>R</strong> tokens per second. Each request takes one token. If the bucket is empty, the answer is <code>429 Too Many Requests</code> with a <code>Retry-After</code> header. With R=10/s and B=50, a client can send 50 requests at once, and after that 10 per second. NGINX has a limiter of this kind built in:</p>
<pre># NGINX: 10 r/s per client IP, burst of 20 served without delay
limit_req_zone $binary_remote_addr zone=api:10m rate=10r/s;
location /api/ { limit_req zone=api burst=20 nodelay; limit_req_status 429; }</pre>
<p>Each client IP gets 10 requests per second, and a burst of 20 more is served without delay. Anything beyond that gets a 429.</p>
<p>There are other algorithms too. A leaky bucket lets requests out at a constant rate. A fixed window is the simplest, but allows a double burst around the edge of the window. A sliding window is accurate and keeps a little more state. When several servers share one limit, the counters usually live in Redis.</p>
<blockquote>💡 Real world: Stripe's API publicly documents its use of token-bucket rate limiters plus a separate "load shedder" that drops low-priority traffic first when the whole fleet is under stress.</blockquote>
<p>Now the failure stays in its own compartment. One question is still open: what does the user see?</p>`,
        he: `<p>אוניות מחולקות לתאים אטומים שנקראים <strong>bulkheads</strong>, כדי שחור אחד לא יטביע את כל האונייה. בתוכנה עושים אותו דבר עם משאבים. תן ל-pricing 20 threads משלו ול-recommendations עוד 20. כש-recommendations נתקע, הוא יכול לגמור רק את ה-20 שלו, ו-pricing וה-checkout לא מרגישים. אותו רעיון עובד גם בגדלים אחרים: node pools או clusters נפרדים לעבודה קריטית ולעבודת batch, או quota לכל tenant.</p>
<p>ה-bulkheads מגינים עליך מהשירותים שאתה קורא להם. <strong>Rate limiting</strong> מגן עליך ממי שקורא לך, כולל הלקוחות שלך עם הבאגים. האלגוריתם הקלאסי הוא <strong>token bucket</strong>.</p>
<p>דמיין דלי שמחזיק עד <strong>B</strong> tokens ומתמלא בקצב של <strong>R</strong> tokens לשנייה. כל בקשה לוקחת token אחד. אם הדלי ריק, התשובה היא <code>429 Too Many Requests</code> עם header של <code>Retry-After</code>. עם R=10/s ו-B=50, לקוח יכול לשלוח 50 בקשות בבת אחת, ואחר כך 10 בשנייה. ב-NGINX יש limiter כזה מובנה:</p>
<pre># NGINX: 10 r/s per client IP, burst of 20 served without delay
limit_req_zone $binary_remote_addr zone=api:10m rate=10r/s;
location /api/ { limit_req zone=api burst=20 nodelay; limit_req_status 429; }</pre>
<p>כל IP של לקוח מקבל 10 בקשות בשנייה, ופרץ של עוד 20 מקבל שירות בלי השהיה. כל מה שמעבר לזה מקבל 429.</p>
<p>יש גם אלגוריתמים אחרים. leaky bucket מוציא בקשות בקצב קבוע. fixed window הוא הפשוט ביותר, אבל מאפשר פרץ כפול סביב הקצה של החלון. sliding window מדויק ושומר קצת יותר state. כשכמה שרתים חולקים מגבלה אחת, המונים יושבים בדרך כלל ב-Redis.</p>
<blockquote>💡 מהשטח: Stripe מתעדים בפומבי שימוש ב-rate limiters מסוג token bucket ובנוסף "load shedder" שזורק קודם תעבורה בעדיפות נמוכה כשכל הצי בלחץ.</blockquote>
<p>עכשיו התקלה נשארת בתא שלה. שאלה אחת עדיין פתוחה: מה המשתמש רואה?</p>`
      }
    },
    {
      h: { en: "Losing the carousel and keeping the checkout", he: "לוותר על הקרוסלה ולשמור על ה-checkout" },
      body: {
        en: `<p>Decide in advance, and calmly, what the product does without each dependency. This is <strong>graceful degradation</strong>. When recommendations is down, show bestsellers from a static list. When reviews is down, hide the widget. When personal pricing is down, show the list price. Mark every dependency as <em>critical</em> or <em>optional</em>, and give the optional ones tight timeouts and a fallback.</p>
<p>When you yourself are overloaded, use <strong>load shedding</strong>: refuse some of the requests early with a cheap 503, instead of accepting all of them and timing out on all of them. It's better to serve 80% of the users well than 100% badly.</p>
<p>One dependency stays critical whatever you do, and that's the payment. If a payment times out, did it go through? You can't know, so you need a retry that is safe even if the first attempt worked. That is the job of an <strong>idempotency key</strong>. The client creates a unique key for the operation and sends it with every attempt. The server stores the result under that key, and returns the stored result when it sees the key again:</p>
<pre>curl https://api.stripe.com/v1/payment_intents \\
  -u sk_test_xxx: \\
  -H "Idempotency-Key: 8e03978e-40d5-43e8-bc93-6894a57f9324" \\
  -d amount=2000 -d currency=usd
# retrying with the same key returns the SAME PaymentIntent, no double charge</pre>
<blockquote>⚠️ Production tip: Generate the idempotency key once, <em>before</em> the first attempt, and persist it with the pending operation — generating a fresh UUID inside the retry loop defeats the purpose.</blockquote>
<p>Let's replay that afternoon with everything in place. The carousel becomes slow, and the call gives up after 400 ms. A few failures later the breaker opens, and the page shows bestsellers. Even in the first seconds, only the carousel's own pool was busy. Nobody at the checkout noticed anything.</p>
<p>What to remember: fail fast, retry politely, leave the sick alone, keep the damage in one compartment, and always know what you'll show instead. To make sure all this really works before the bad afternoon, continue to <a href="#/lesson/rel-chaos-engineering">chaos engineering</a>. To take a dependency out of the request path completely, see <a href="#/lesson/arch-queues">the lesson on queues</a>.</p>`,
        he: `<p>כדאי להחליט מראש ובנחת מה המוצר עושה בלי כל אחת מהתלויות. זה <strong>graceful degradation</strong>. כש-recommendations למטה, מציגים רבי-מכר מרשימה סטטית. כש-reviews למטה, מסתירים את הווידג'ט. כשהתמחור האישי למטה, מציגים מחיר מחירון. מסמנים כל תלות כ-<em>critical</em> או כ-<em>optional</em>, ולאלה שהן optional נותנים timeouts הדוקים ו-fallback.</p>
<p>כשאתה עצמך בעומס יתר, משתמשים ב-<strong>load shedding</strong>: מסרבים מוקדם לחלק מהבקשות עם 503 זול, במקום לקבל את כולן ולהגיע ל-timeout בכולן. עדיף לשרת טוב 80% מהמשתמשים מאשר לשרת רע 100% מהם.</p>
<p>יש תלות אחת שנשארת קריטית בכל מקרה, והיא התשלום. אם תשלום הגיע ל-timeout, הוא עבר או לא? אי אפשר לדעת, ולכן צריך retry שבטוח גם אם הניסיון הראשון הצליח. זה התפקיד של <strong>idempotency key</strong>. הלקוח מייצר מפתח ייחודי לפעולה ושולח אותו עם כל ניסיון. השרת שומר את התוצאה תחת המפתח, ומחזיר את התוצאה השמורה כשהוא רואה אותו שוב:</p>
<pre>curl https://api.stripe.com/v1/payment_intents \\
  -u sk_test_xxx: \\
  -H "Idempotency-Key: 8e03978e-40d5-43e8-bc93-6894a57f9324" \\
  -d amount=2000 -d currency=usd
# retrying with the same key returns the SAME PaymentIntent, no double charge</pre>
<blockquote>⚠️ טיפ לפרודקשן: מייצרים את ה-idempotency key פעם אחת, <em>לפני</em> הניסיון הראשון, ושומרים אותו עם הפעולה הממתינה — לייצר UUID חדש בתוך לולאת ה-retry מפספס את כל העניין.</blockquote>
<p>בוא נריץ שוב את אותו אחר צהריים, כשהכול במקום. הקרוסלה נהיית איטית, והקריאה מוותרת אחרי 400 ms. אחרי כמה כשלונות ה-breaker נפתח, והדף מציג רבי-מכר. גם בשניות הראשונות, רק ה-pool של הקרוסלה עצמה היה תפוס. ב-checkout אף אחד לא הרגיש כלום.</p>
<p>מה לזכור: נכשלים מהר, מנסים שוב בנימוס, מניחים לשירות החולה, שומרים את הנזק בתא אחד, ותמיד יודעים מה מציגים במקום. כדי לוודא שכל זה באמת עובד לפני אחר הצהריים הרע, המשך אל <a href="#/lesson/rel-chaos-engineering">השיעור על chaos engineering</a>. כדי להוציא תלות לגמרי מנתיב הבקשה, עבור אל <a href="#/lesson/arch-queues">השיעור על queues</a>.</p>`
      }
    }
  ],
  diagram:
`CIRCUIT BREAKER
            failure rate > 50%
  +--------+ ----------------> +------+
  | CLOSED |                   | OPEN |  calls fail fast (fallback)
  +--------+ <--+              +------+
      ^         | trial ok        | wait 30s
      |     +-----------+ <-------+
      +-----| HALF-OPEN |--- trial fails ---> back to OPEN
            +-----------+

BACKOFF + FULL JITTER (base 100ms)       TOKEN BUCKET (R=10/s, B=50)
 try1 x  sleep rand(0..100ms)             [oooooooooo...] tokens
 try2 x  sleep rand(0..200ms)              +10/s refill -> bucket -> 1 token/request
 try3 x  sleep rand(0..400ms)              empty -> 429 + Retry-After
 try4 ok`,
  handsOn: [
    { cmd: "for i in $(seq 1 30); do curl -s -o /dev/null -w '%{http_code} ' http://localhost:8080/api/; done; echo", what: { en: "Fire a burst at an NGINX limit_req endpoint: the first ~burst+1 succeed, then 429s appear.", he: "יורים burst על endpoint עם limit_req של NGINX: בערך burst+1 הראשונות מצליחות ואז מופיעים 429." } },
    { cmd: "python3 -c \"import random;[print(i, round(random.uniform(0,min(5,0.1*2**i)),3)) for i in range(8)]\"", what: { en: "Print full-jitter backoff delays per attempt — see how they spread out instead of syncing.", he: "מדפיסים את זמני ה-backoff עם full jitter לכל ניסיון — רואים איך הם מתפזרים במקום להסתנכרן." } },
    { cmd: "curl -s localhost:8080/actuator/circuitbreakers | jq", what: { en: "Inspect Resilience4j breaker states (CLOSED/OPEN/HALF_OPEN) and failure rates in a Spring Boot app.", he: "בודקים את מצבי ה-breaker של Resilience4j (CLOSED/OPEN/HALF_OPEN) ואת שיעורי הכשלון באפליקציית Spring Boot." } },
    { cmd: "toxiproxy-cli toxic add -t latency -a latency=3000 redis_proxy", what: { en: "Inject 3 s latency between your app and Redis with Toxiproxy — then verify your timeouts and fallbacks actually fire.", he: "מזריקים latency של 3 שניות בין האפליקציה ל-Redis עם Toxiproxy — ומוודאים שה-timeouts וה-fallbacks באמת עובדים." } }
  ],
  mnemonic: {
    en: "\"TRaCe BuLGe\": Timeouts, Retries (with jitter), Circuit breakers, Bulkheads, Limits (rate), Graceful degradation — plus idempotency keys to make it all safe.",
    he: "\"TRaCe BuLGe\": Timeouts, Retries (עם jitter), Circuit breakers, Bulkheads, Limits (rate), Graceful degradation — ועוד idempotency keys כדי שכל זה יהיה בטוח."
  },
  pitfalls: [
    { en: "Retrying non-idempotent POSTs without an idempotency key — the 'timeout' may have succeeded server-side, and now you've charged twice.", he: "Retry ל-POST לא-אידמפוטנטי בלי idempotency key — ה-'timeout' אולי הצליח בצד השרת, ועכשיו חייבת פעמיים." },
    { en: "Exponential backoff without jitter: thousands of clients still retry at exactly 100, 200, 400 ms — synchronized waves.", he: "Exponential backoff בלי jitter: אלפי לקוחות עדיין מנסים שוב בדיוק ב-100, 200, 400 ms — גלים מסונכרנים." },
    { en: "A fallback that calls another fragile dependency (or the same DB) — your safety net has the same hole.", he: "Fallback שקורא ל-dependency שביר אחר (או לאותו DB) — לרשת הביטחון יש את אותו חור." },
    { en: "Never testing failure paths. Fallbacks and breakers that never ran in production often don't work — use chaos/fault injection in staging.", he: "אף פעם לא לבדוק מסלולי כשלון. fallbacks ו-breakers שמעולם לא רצו בפרודקשן בדרך כלל לא עובדים — chaos/fault injection ב-staging." }
  ],
  interview: [
    {
      q: { en: "A downstream service starts timing out. Walk through what each resilience pattern does to protect your service.", he: "service ב-downstream מתחיל לעשות timeouts. הסבר מה כל תבנית resilience עושה כדי להגן על השירות שלך." },
      a: { en: "Timeouts cap how long each call holds a thread. Retries with jittered backoff absorb brief blips without synchronized storms, within a retry budget. The circuit breaker sees the failure rate climb, opens, and fails fast so threads aren't wasted and the dependency can recover; half-open probes later. Bulkheads ensure only that dependency's pool is affected. Graceful degradation serves a fallback, and rate limiting/load shedding keep the remaining capacity for critical traffic.", he: "Timeouts מגבילים כמה זמן כל קריאה מחזיקה thread. Retries עם backoff ו-jitter סופגים תקלות קצרות בלי סערות מסונכרנות, בתוך retry budget. ה-circuit breaker רואה את שיעור הכשלונות עולה, נפתח ונכשל מהר כדי ש-threads לא יתבזבזו וה-dependency יוכל להתאושש; אחר כך half-open בודק. Bulkheads מבטיחים שרק ה-pool של אותו dependency נפגע. Graceful degradation מגיש fallback, ו-rate limiting/load shedding שומרים את הקיבולת שנשארה לתעבורה קריטית." }
    },
    {
      q: { en: "Explain the token bucket. How would you implement a limit of 100 req/min per API key across 20 gateway instances?", he: "הסבר token bucket. איך תממש מגבלה של 100 בקשות לדקה לכל API key על פני 20 instances של gateway?" },
      a: { en: "A bucket of capacity B refills at rate R; each request consumes a token or is rejected with 429. Across 20 instances, local buckets would allow 20x the limit, so keep state centrally — e.g. a Redis key per API key updated atomically with a Lua script (or INCR with EXPIRE for a fixed window), accepting a ~1 ms Redis hop. Alternatively, split the budget per instance if approximate limits are fine.", he: "דלי בקיבולת B מתמלא בקצב R; כל בקשה צורכת token או נדחית עם 429. עם 20 instances, דליים מקומיים יאפשרו פי 20 מהמגבלה, אז מחזיקים state מרכזי — למשל key ב-Redis לכל API key שמתעדכן אטומית עם סקריפט Lua (או INCR עם EXPIRE ל-fixed window), ומקבלים hop של ~1 ms ל-Redis. לחלופין, מחלקים את התקציב בין ה-instances אם מגבלה מקורבת מספיקה." }
    }
  ],
  quiz: [
    {
      q: { en: "A circuit breaker is OPEN. What happens to a new call?", he: "Circuit breaker נמצא ב-OPEN. מה קורה לקריאה חדשה?" },
      options: [
        { en: "It is queued until the dependency recovers", he: "היא נכנסת לתור עד שה-dependency מתאושש" },
        { en: "It fails immediately (or returns a fallback) without calling the dependency", he: "היא נכשלת מיד (או מחזירה fallback) בלי לקרוא ל-dependency" },
        { en: "It is retried with exponential backoff", he: "מנסים אותה שוב עם exponential backoff" },
        { en: "It goes through as a trial call", he: "היא עוברת כקריאת ניסיון" }
      ],
      answer: 1,
      explain: { en: "Open = fail fast. Trial calls only happen in HALF-OPEN after the wait duration.", he: "Open = נכשלים מהר. קריאות ניסיון קורות רק ב-HALF-OPEN אחרי זמן ההמתנה." }
    },
    {
      q: { en: "Why add jitter to exponential backoff?", he: "למה מוסיפים jitter ל-exponential backoff?" },
      options: [
        { en: "To make retries faster on average", he: "כדי ש-retries יהיו מהירים יותר בממוצע" },
        { en: "To prevent many clients from retrying in synchronized waves", he: "כדי למנוע מהרבה לקוחות לנסות שוב בגלים מסונכרנים" },
        { en: "To make non-idempotent operations safe to retry", he: "כדי להפוך פעולות לא-אידמפוטנטיות לבטוחות ל-retry" },
        { en: "To bypass the server's rate limiter", he: "כדי לעקוף את ה-rate limiter של השרת" }
      ],
      answer: 1,
      explain: { en: "Without jitter, clients that failed together retry together. Idempotency needs keys, not jitter.", he: "בלי jitter, לקוחות שנכשלו ביחד מנסים שוב ביחד. אידמפוטנטיות דורשת keys, לא jitter." }
    },
    {
      q: { en: "Token bucket with refill 5 tokens/s and capacity 20, initially full. A client sends 30 requests instantly. How many succeed?", he: "Token bucket עם מילוי של 5 tokens לשנייה וקיבולת 20, מלא בהתחלה. לקוח שולח 30 בקשות בבת אחת. כמה מצליחות?" },
      options: [
        { en: "5", he: "5" },
        { en: "20", he: "20" },
        { en: "25", he: "25" },
        { en: "30", he: "30" }
      ],
      answer: 1,
      explain: { en: "The burst is limited by the bucket capacity (20); the remaining 10 get 429 until tokens refill at 5/s.", he: "ה-burst מוגבל לקיבולת הדלי (20); 10 הנותרות מקבלות 429 עד שה-tokens מתמלאים בקצב 5 לשנייה." }
    },
    {
      q: { en: "Recommendations service hangs and exhausts a shared thread pool, taking down checkout. Which pattern would have prevented this most directly?", he: "שירות ה-recommendations נתקע ומרוקן thread pool משותף, ומפיל את ה-checkout. איזו תבנית הייתה מונעת את זה הכי ישירות?" },
      options: [
        { en: "Bulkheads — separate pools per dependency", he: "Bulkheads — pools נפרדים לכל dependency" },
        { en: "More retries on the recommendations call", he: "יותר retries על הקריאה ל-recommendations" },
        { en: "A longer timeout on recommendations", he: "Timeout ארוך יותר ל-recommendations" },
        { en: "Write-back caching", he: "Write-back caching" }
      ],
      answer: 0,
      explain: { en: "Bulkheads isolate the blast radius. More retries and longer timeouts make thread exhaustion worse.", he: "Bulkheads מבודדים את רדיוס הפיצוץ. יותר retries ו-timeouts ארוכים יותר רק מחמירים את ריקון ה-threads." }
    }
  ],
  related: ["arch-api-gateway", "arch-sync-vs-async", "arch-queues", "rel-sli-slo-sla"]
});


INFRA.lessons.push({
  id: "arch-scaling",
  track: "architecture",
  order: 8,
  icon: "📈",
  level: 2,
  minutes: 16,
  title: { en: "Scaling: Up, Out and the Scale Cube", he: "Scaling: למעלה, לרוחב וה-Scale Cube" },
  tldr: {
    en: "Scale up until it hurts, then scale out — which only works if your services are stateless and your data layer can keep up.",
    he: "עושים scale up עד שזה כואב, ואז scale out — וזה עובד רק אם השירותים stateless ושכבת הדאטה עומדת בקצב."
  },
  intro: {
    en: `<p>Traffic is climbing and the API is getting slow. Somebody changes one number in the deployment, from 10 pods to 20, and waits for the graph to come down. It doesn't. Latency goes <em>up</em>, and a new error appears in the logs: the database refuses connections.</p>
<p>Adding machines is supposed to help. When does it, and when does it make things worse? In this lesson we'll go through the two ways to grow, the condition that makes the second one possible, and the part of the system that doesn't grow by changing a number. In the end we'll return to those 20 pods and you'll know what to check first.</p>`,
    he: `<p>התעבורה עולה וה-API נהיה איטי. מישהו משנה מספר אחד ב-deployment, מ-10 pods ל-20, ומחכה שהגרף ירד. הוא לא יורד. ה-latency דווקא <em>עולה</em>, ובלוגים מופיעה שגיאה חדשה: ה-database מסרב לקבל חיבורים.</p>
<p>להוסיף מכונות אמור לעזור. מתי זה עוזר, ומתי זה מחמיר את המצב? בשיעור הזה נעבור על שתי הדרכים לגדול, על התנאי שמאפשר את השנייה, ועל החלק במערכת שלא גדל כשמשנים מספר. בסוף נחזור ל-20 ה-pods האלה, ותדע מה לבדוק קודם.</p>`
  },
  analogy: {
    en: "A popular falafel stand. Vertical scaling: hire a faster, more expensive cook with a bigger fryer — easy, but there's a limit to how fast one human can roll balls. Horizontal scaling: open five identical stands — but it only works if any stand can serve any customer (stateless), which means nobody's half-eaten order lives in a specific cook's head. And no matter how many stands you open, if they all share one pita supplier (the database), the pita truck is your new bottleneck.",
    he: "דוכן פלאפל פופולרי. Vertical scaling: מגייסים טבח מהיר ויקר יותר עם מטגנת גדולה יותר — קל, אבל יש גבול לכמה מהר בן אדם אחד יכול לגלגל כדורים. Horizontal scaling: פותחים חמישה דוכנים זהים — אבל זה עובד רק אם כל דוכן יכול לשרת כל לקוח (stateless), כלומר שום הזמנה חצי-גמורה לא יושבת בראש של טבח מסוים. וכמה דוכנים שלא תפתח, אם כולם חולקים ספק פיתות אחד (ה-database) — משאית הפיתות היא צוואר הבקבוק החדש."
  },
  sections: [
    {
      h: { en: "A bigger machine, or more machines", he: "מכונה גדולה יותר, או יותר מכונות" },
      body: {
        en: `<p><strong>Vertical scaling</strong>, or scaling up, means a bigger machine. On AWS, going from 4 vCPU/16 GB to 96 vCPU/768 GB takes a few clicks and a little downtime. You don't change any code, and you get no distributed-systems problems. The limits are clear too: there is a biggest instance, the price at the top grows faster than the size, and one machine is still a single point of failure.</p>
<p><strong>Horizontal scaling</strong>, or scaling out, means more machines behind a load balancer. Capacity grows almost linearly, cheap instances are good enough, and losing 1 pod of 10 costs you 10% of the capacity and not 100%. In return you need load balancing, an application that is stateless, and a plan for the data layer, which becomes the hard part.</p>
<p>Engineers like the second option so much that they forget how far the first one goes:</p>
<blockquote>💡 Real world: Don't underestimate scale-up. Stack Overflow famously served billions of page views a month from a handful of big SQL Server and web boxes. A single modern Postgres on a large instance with NVMe handles tens of thousands of simple queries per second — profile before you shard.</blockquote>
<p>The typical path combines them. Scale the database up, scale the application out, add caching and read replicas, and only then start to partition the data.</p>
<p>We said that scaling out needs a stateless application. What exactly does that ask of your code?</p>`,
        he: `<p><strong>Vertical scaling</strong>, או scale up, אומר מכונה גדולה יותר. ב-AWS, לעבור מ-4 vCPU/16 GB ל-96 vCPU/768 GB זה כמה קליקים וקצת downtime. לא משנים קוד, ולא מקבלים בעיות של מערכות מבוזרות. גם המגבלות ברורות: יש instance שהוא הכי גדול, המחיר בקצה העליון גדל מהר יותר מהגודל, ומכונה אחת היא עדיין single point of failure.</p>
<p><strong>Horizontal scaling</strong>, או scale out, אומר יותר מכונות מאחורי load balancer. הקיבולת גדלה כמעט ליניארית, instances זולים מספיקים, ואובדן של pod אחד מתוך 10 עולה לך 10% מהקיבולת ולא 100%. בתמורה צריך load balancing, אפליקציה שהיא stateless, ותוכנית לשכבת הדאטה, שהופכת לחלק הקשה.</p>
<p>מהנדסים כל כך אוהבים את האפשרות השנייה, שהם שוכחים כמה רחוק אפשר להגיע עם הראשונה:</p>
<blockquote>💡 מהשטח: אל תזלזל ב-scale up. Stack Overflow הגישו מיליארדי צפיות בחודש מקומץ שרתי SQL Server ו-web גדולים. Postgres מודרני אחד על instance גדול עם NVMe מחזיק עשרות אלפי שאילתות פשוטות לשנייה — עשה profiling לפני sharding.</blockquote>
<p>המסלול הטיפוסי משלב ביניהן. עושים scale up ל-database, scale out לאפליקציה, מוסיפים caching ו-read replicas, ורק אז מתחילים לחלק את הדאטה.</p>
<p>אמרנו ש-scale out דורש אפליקציה stateless. מה זה בעצם דורש מהקוד שלך?</p>`
      }
    },
    {
      h: { en: "Any pod can serve any user", he: "כל pod יכול לשרת כל משתמש" },
      body: {
        en: `<p>Suppose the login session is kept in the memory of the process. With one pod everything works. With three, the next click reaches a pod that has never heard of this user, and the user is logged out at random.</p>
<p>A <strong>stateless</strong> service doesn't keep anything about a specific client in memory or on the local disk between requests. Any instance can serve any request, so you can add, kill and replace instances freely. Autoscaling, rolling deploys and spot instances all depend on this.</p>
<p>The state doesn't disappear, it moves to a shared place:</p>
<ul>
<li><strong>Sessions</strong> go to Redis or Memcached (<code>connect-redis</code>, Spring Session), or into a signed or encrypted token (JWT) that the client carries.</li>
<li><strong>Uploaded files</strong> go to object storage (S3, GCS, Azure Blob) and not to <code>/tmp</code> on the pod.</li>
<li><strong>Scheduled jobs and locks</strong> go to a lock in the database or Redis, or to a separate singleton worker, and not to "the cron that runs on instance #1".</li>
<li><strong>In-memory caches</strong> may stay, as an optimization and never as the source of truth.</li>
</ul>
<p>In Express, moving the sessions out is one change, the <code>store</code> line:</p>
<pre>// Express: sessions in Redis instead of process memory
app.use(session({
  store: new RedisStore({ client: redisClient }),
  secret: process.env.SESSION_SECRET,
  resave: false, saveUninitialized: false,
  cookie: { secure: true, httpOnly: true, maxAge: 3600000 }
}));</pre>
<p>The browser holds only a cookie with an ID, and every pod can find the session behind it in Redis.</p>
<blockquote>⚠️ Production tip: Sticky sessions (LB affinity) are a crutch: they create uneven load, and when that pod dies or scales in, its users are logged out. Use them only as a temporary bridge while you move state out.</blockquote>
<p>Now the pods are interchangeable, and we can have 20 of them. They all still talk to one database.</p>`,
        he: `<p>נניח שה-session של הלוגין נשמר בזיכרון של ה-process. עם pod אחד הכול עובד. עם שלושה, הקליק הבא מגיע ל-pod שמעולם לא שמע על המשתמש הזה, והמשתמש מתנתק באקראי.</p>
<p>Service <strong>stateless</strong> לא שומר בין בקשות שום דבר על לקוח מסוים, לא בזיכרון ולא בדיסק המקומי. כל instance יכול לשרת כל בקשה, ולכן אפשר להוסיף, להרוג ולהחליף instances בחופשיות. Autoscaling, rolling deploys ו-spot instances כולם נשענים על זה.</p>
<p>ה-state לא נעלם, הוא עובר למקום משותף:</p>
<ul>
<li><strong>Sessions</strong> עוברים ל-Redis או ל-Memcached (<code>connect-redis</code>, Spring Session), או לתוך token חתום או מוצפן (JWT) שהלקוח מחזיק.</li>
<li><strong>קבצים שהועלו</strong> עוברים ל-object storage (S3, GCS, Azure Blob), ולא ל-<code>/tmp</code> על ה-pod.</li>
<li><strong>Scheduled jobs ו-locks</strong> עוברים ל-lock ב-database או ב-Redis, או ל-worker יחיד נפרד, ולא ל-"cron שרץ על instance מספר 1".</li>
<li><strong>Caches בזיכרון</strong> יכולים להישאר, כאופטימיזציה ואף פעם לא כמקור האמת.</li>
</ul>
<p>ב-Express, הוצאה של ה-sessions החוצה היא שינוי אחד, השורה של <code>store</code>:</p>
<pre>// Express: sessions in Redis instead of process memory
app.use(session({
  store: new RedisStore({ client: redisClient }),
  secret: process.env.SESSION_SECRET,
  resave: false, saveUninitialized: false,
  cookie: { secure: true, httpOnly: true, maxAge: 3600000 }
}));</pre>
<p>הדפדפן מחזיק רק cookie עם מזהה, וכל pod יכול למצוא ב-Redis את ה-session שמאחוריו.</p>
<blockquote>⚠️ טיפ לפרודקשן: Sticky sessions (affinity ב-LB) הם קביים: הם יוצרים עומס לא אחיד, וכשה-pod הזה מת או יורד ב-scale in — המשתמשים שלו מתנתקים. משתמשים בהם רק כגשר זמני בזמן שמוציאים את ה-state החוצה.</blockquote>
<p>עכשיו ה-pods ניתנים להחלפה, ואפשר להחזיק 20 כאלה. כולם עדיין מדברים עם database אחד.</p>`
      }
    },
    {
      h: { en: "The part that doesn't grow with a number", he: "החלק שלא גדל כשמשנים מספר" },
      body: {
        en: `<p>The first thing to run out is often connections. 200 pods × 20 connections each are 4,000 connections, far more than one Postgres handles well. A <strong>connection pooler</strong> such as PgBouncer or RDS Proxy sits in between and lets many clients share a small number of real connections.</p>
<p>Next come the reads. In a typical web application they are 80–95% of the work. <strong>Read replicas</strong> help here: the primary streams its WAL or binlog to copies of the database, and you send reads to the copies. But a copy is always a little behind, from milliseconds to seconds, and this is called <strong>replication lag</strong>. A user updates their profile, the page reads from a replica, and the old name is back. The usual fix is "read-your-writes": for a few seconds after a write, send that user's reads to the primary.</p>
<p>Replicas don't help with writes, because every write still goes to the primary. For that there is <strong>partitioning or sharding</strong>: splitting the data by a key such as <code>tenant_id</code> or <code>user_id</code> between independent databases, so that each has its own write capacity. The price is high. You have to choose the key well, live with queries and transactions that cross shards, move data when shards get uneven, and deal with one hot shard that gets most of the traffic.</p>
<p>That's why sharding comes last:</p>
<blockquote>💡 Real world: Before sharding, exhaust the cheap options in order: indexes and query fixes → caching → read replicas → bigger instance → archive old data → functional split (move one domain's tables to its own DB) → shard.</blockquote>
<p>We've now cloned the app, split the data and mentioned moving a domain to its own database. These are three different directions, and there is a picture that puts them in order.</p>`,
        he: `<p>הדבר הראשון שנגמר הוא הרבה פעמים החיבורים. 200 pods × 20 connections לכל אחד הם 4,000 חיבורים, הרבה מעבר למה ש-Postgres אחד מחזיק טוב. <strong>Connection pooler</strong> כמו PgBouncer או RDS Proxy יושב באמצע ונותן להרבה לקוחות לחלוק מעט חיבורים אמיתיים.</p>
<p>אחר כך מגיעות הקריאות. באפליקציית web טיפוסית הן 80–95% מהעבודה. כאן עוזרים <strong>read replicas</strong>: ה-primary מזרים את ה-WAL או ה-binlog שלו לעותקים של ה-database, ואתה שולח את הקריאות לעותקים. אבל עותק תמיד מפגר קצת, ממילישניות ועד שניות, ולזה קוראים <strong>replication lag</strong>. משתמש מעדכן פרופיל, הדף קורא מ-replica, והשם הישן חוזר. הפתרון המקובל הוא "read-your-writes": כמה שניות אחרי כתיבה שולחים את הקריאות של אותו משתמש ל-primary.</p>
<p>לכתיבות ה-replicas לא עוזרים, כי כל כתיבה עדיין הולכת ל-primary. בשביל זה יש <strong>partitioning או sharding</strong>: מחלקים את הדאטה לפי key כמו <code>tenant_id</code> או <code>user_id</code> בין databases עצמאיים, וכך לכל אחד יש קיבולת כתיבה משלו. המחיר גבוה. צריך לבחור את ה-key היטב, לחיות עם שאילתות וטרנזקציות שחוצות shards, להעביר דאטה כשה-shards לא מאוזנים (rebalancing), ולטפל ב-shard חם אחד שמקבל את רוב התעבורה.</p>
<p>בגלל זה sharding מגיע אחרון:</p>
<blockquote>💡 מהשטח: לפני sharding, ממצים את האופציות הזולות לפי הסדר: indexes ותיקוני שאילתות ← caching ← read replicas ← instance גדול יותר ← ארכוב דאטה ישן ← פיצול פונקציונלי (מעבירים את הטבלאות של דומיין אחד ל-DB משלו) ← sharding.</blockquote>
<p>עד עכשיו שכפלנו את האפליקציה, חילקנו את הדאטה והזכרנו העברה של דומיין ל-database משלו. אלה שלושה כיוונים שונים, ויש תמונה שעושה בהם סדר.</p>`
      }
    },
    {
      h: { en: "Three directions to grow, and one hard limit", he: "שלושה כיוונים לגדול, ומגבלה אחת קשה" },
      body: {
        en: `<p>The <strong>Scale Cube</strong>, from the book "The Art of Scalability" by Abbott and Fisher, has three axes:</p>
<ul>
<li><strong>X, clone</strong>: N identical copies behind a load balancer. It's easy, but every copy needs all the data.</li>
<li><strong>Y, split by function</strong>: different services for different jobs, such as orders, search and billing. In other words, microservices.</li>
<li><strong>Z, split by data</strong>: the same code, where each instance handles only some of the customers or regions. It also limits the blast radius of a failure, and then it's called a "cell-based architecture".</li>
</ul>
<p>Whichever direction you choose, there is a limit, and <strong>Amdahl's law</strong> describes it. If a fraction <em>s</em> of the work has to be done one at a time, then N machines speed you up by at most <code>1 / (s + (1−s)/N)</code>. When 5% of the work is serial, even an infinite number of servers gives you only <strong>20x</strong>.</p>
<p>In a real system, the serial part is whatever everybody waits for: one database primary, a global lock, a single Kafka partition, or one hot row such as <code>UPDATE counters SET n = n + 1 WHERE id = 1</code>. It can be worse than a limit. The Universal Scalability Law adds the cost of coordination, and beyond some point every new node makes the throughput <em>go down</em>. That is what happened to our 20 pods.</p>
<blockquote>⚠️ Production tip: Before adding pods, find the shared bottleneck. If p99 rises while pod CPU is at 30%, more pods will just queue harder on the DB pool or the lock.</blockquote>
<p>Once the shared bottleneck is out of the way, adding pods works again. Then you can let a machine do it.</p>`,
        he: `<p>ה-<strong>Scale Cube</strong>, מהספר "The Art of Scalability" של Abbott ו-Fisher, מציג שלושה צירים:</p>
<ul>
<li><strong>ציר X, שכפול</strong>: N עותקים זהים מאחורי load balancer. זה קל, אבל כל עותק צריך את כל הדאטה.</li>
<li><strong>ציר Y, פיצול לפי פונקציה</strong>: שירותים שונים לעבודות שונות, כמו orders, search ו-billing. במילים אחרות, microservices.</li>
<li><strong>ציר Z, פיצול לפי דאטה</strong>: אותו קוד, כשכל instance מטפל רק בחלק מהלקוחות או מהאזורים. זה גם מגביל את רדיוס הפיצוץ של תקלה, ואז קוראים לזה "cell-based architecture".</li>
</ul>
<p>בכל כיוון שתבחר יש גבול, ו<strong>חוק Amdahl</strong> מתאר אותו. אם חלק <em>s</em> מהעבודה חייב להיעשות אחד אחד, אז N מכונות מאיצות אותך לכל היותר פי <code>1 / (s + (1−s)/N)</code>. כש-5% מהעבודה סדרתית, גם אינסוף שרתים נותנים לך רק <strong>פי 20</strong>.</p>
<p>במערכת אמיתית החלק הסדרתי הוא מה שכולם מחכים לו: primary אחד של database, lock גלובלי, partition בודד ב-Kafka, או שורה חמה אחת כמו <code>UPDATE counters SET n = n + 1 WHERE id = 1</code>. זה יכול להיות גרוע יותר מגבול. ה-Universal Scalability Law מוסיף את מחיר התיאום, ומעבר לנקודה מסוימת כל node חדש גורם ל-throughput <em>לרדת</em>. זה מה שקרה ל-20 ה-pods שלנו.</p>
<blockquote>⚠️ טיפ לפרודקשן: לפני שמוסיפים pods, מוצאים את צוואר הבקבוק המשותף. אם ה-p99 עולה בזמן שה-CPU של ה-pods על 30%, עוד pods רק יעמדו בתור צפוף יותר על ה-DB pool או על ה-lock.</blockquote>
<p>אחרי שצוואר הבקבוק המשותף ירד מהדרך, הוספת pods שוב עובדת. ואז אפשר לתת למכונה לעשות את זה.</p>`
      }
    },
    {
      h: { en: "Letting the system change the number", he: "לתת למערכת לשנות את המספר" },
      body: {
        en: `<p>Autoscaling adds and removes instances according to a signal, and everything depends on choosing a signal that follows the <em>load</em>. CPU is right for services that calculate. Requests per second per pod is right for many APIs, queue depth or lag is right for workers, and p95 latency is a good guardrail. The usual tools are the Kubernetes HPA, AWS Auto Scaling groups, and KEDA when the source is a queue or a stream of events.</p>
<p>This HPA keeps the average CPU around 60%, with at least 3 pods and at most 40:</p>
<pre>apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata: { name: api }
spec:
  scaleTargetRef: { apiVersion: apps/v1, kind: Deployment, name: api }
  minReplicas: 3
  maxReplicas: 40
  metrics:
  - type: Resource
    resource: { name: cpu, target: { type: Utilization, averageUtilization: 60 } }</pre>
<p>Why 60 and not 90? Because autoscaling is slow. Collecting the metric takes 15–30 s, the HPA loop runs every 15 s, and then the pod has to be scheduled, pull its image, start and become ready. Together that is often 1–3 minutes, and more if a new node is needed. Traffic that doubles in 30 seconds will hurt you before the help arrives.</p>
<p>So leave headroom, set a sensible <code>minReplicas</code>, make the startup fast, and scale in advance before events you know about, such as a marketing campaign or Black Friday.</p>
<blockquote>⚠️ Production tip: Always set <code>maxReplicas</code> with the database in mind. Autoscaling the app from 10 to 100 pods during a spike can exhaust DB connections and turn a slowdown into an outage.</blockquote>
<p>Which brings us back to the beginning. Going from 10 pods to 20 doubled the connections to a database that was already the bottleneck. The first thing to check was not the number of pods but what they were all waiting for. What to remember: up is easy, out needs a stateless app, and the data layer decides how far you get. Continue with <a href="#/lesson/db-replication">replication</a> and <a href="#/lesson/db-sharding">sharding</a> for the hard part, or see the HPA from close up in <a href="#/lesson/k8s-autoscaling">autoscaling in Kubernetes</a>.</p>`,
        he: `<p>Autoscaling מוסיף ומוריד instances לפי סיגנל, והכול תלוי בבחירה של סיגנל שעוקב אחרי <em>העומס</em>. CPU מתאים לשירותים שמחשבים. בקשות לשנייה לכל pod מתאימות להרבה APIs, עומק תור או lag מתאימים ל-workers, ו-p95 latency הוא מעקה בטיחות טוב. הכלים הרגילים הם ה-HPA של Kubernetes, ה-Auto Scaling groups של AWS, ו-KEDA כשהמקור הוא תור או זרם של events.</p>
<p>ה-HPA הזה שומר על CPU ממוצע של בערך 60%, עם לפחות 3 pods ולכל היותר 40:</p>
<pre>apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata: { name: api }
spec:
  scaleTargetRef: { apiVersion: apps/v1, kind: Deployment, name: api }
  minReplicas: 3
  maxReplicas: 40
  metrics:
  - type: Resource
    resource: { name: cpu, target: { type: Utilization, averageUtilization: 60 } }</pre>
<p>למה 60 ולא 90? כי autoscaling הוא איטי. איסוף המטריקה לוקח 15–30 שניות, הלולאה של ה-HPA רצה כל 15 שניות, ואז ה-pod צריך לעבור scheduling, למשוך את ה-image, לעלות ולהגיע ל-readiness. ביחד זה בדרך כלל 1–3 דקות, ויותר אם צריך node חדש. תעבורה שמכפילה את עצמה תוך 30 שניות תכאיב לך לפני שהעזרה מגיעה.</p>
<p>לכן משאירים מרווח, קובעים <code>minReplicas</code> הגיוני, דואגים שהאפליקציה תעלה מהר, ומגדילים מראש לפני אירועים ידועים, כמו קמפיין שיווקי או Black Friday.</p>
<blockquote>⚠️ טיפ לפרודקשן: תמיד מגדירים <code>maxReplicas</code> עם ה-database בראש. autoscaling של האפליקציה מ-10 ל-100 pods בזמן spike יכול לגמור את ה-connections של ה-DB ולהפוך האטה ל-outage.</blockquote>
<p>וזה מחזיר אותנו להתחלה. המעבר מ-10 pods ל-20 הכפיל את החיבורים ל-database שכבר היה צוואר הבקבוק. הדבר הראשון שהיה צריך לבדוק הוא לא מספר ה-pods, אלא למה כולם מחכים. מה לזכור: scale up זה קל, scale out דורש אפליקציה stateless, ושכבת הדאטה קובעת כמה רחוק תגיע. המשך אל <a href="#/lesson/db-replication">replication</a> ואל <a href="#/lesson/db-sharding">sharding</a> בשביל החלק הקשה, או ראה את ה-HPA מקרוב ב<a href="#/lesson/k8s-autoscaling">שיעור על autoscaling ב-Kubernetes</a>.</p>`
      }
    }
  ],
  diagram:
`              THE SCALE CUBE
        Y: split by function (services)
        ^
        |   orders / search / billing
        |
        +------------> X: clone (N identical copies behind LB)
       /
      v
     Z: split by data (shard by customer / region / cell)

 AMDAHL: speedup(N) = 1 / (s + (1-s)/N)      s = 5% serial
   N=10 -> 6.9x   N=100 -> 16.8x   N=inf -> 20x   (the DB primary is your 's')`,
  handsOn: [
    { cmd: "kubectl get hpa -w", what: { en: "Watch the HPA's current vs target metric and replica count change live during a load test.", he: "צופים ב-HPA — המטריקה הנוכחית מול ה-target ומספר ה-replicas משתנים בזמן אמת בזמן load test." } },
    { cmd: "hey -z 60s -c 200 http://localhost:8080/api/products", what: { en: "Generate 60 s of load with 200 concurrent clients — find the point where adding pods stops helping.", he: "מייצרים 60 שניות של עומס עם 200 לקוחות במקביל — מוצאים את הנקודה שבה עוד pods כבר לא עוזרים." } },
    { cmd: "psql -c \"SELECT client_addr, state, count(*) FROM pg_stat_activity GROUP BY 1,2 ORDER BY 3 DESC;\"", what: { en: "Count DB connections per client/state — the hidden ceiling when the app tier scales out.", he: "סופרים חיבורי DB לפי לקוח/מצב — התקרה הנסתרת כששכבת האפליקציה עושה scale out." } },
    { cmd: "python3 -c \"s=0.05;[print(n, round(1/(s+(1-s)/n),1)) for n in (1,2,4,10,50,100,1000)]\"", what: { en: "Compute Amdahl speedups for 5% serial work — see the curve flatten toward 20x.", he: "מחשבים speedup לפי Amdahl עם 5% עבודה סדרתית — רואים את העקומה משתטחת לכיוון פי 20." } }
  ],
  mnemonic: {
    en: "\"Up is easy, Out needs Stateless, Data is the Dragon.\" And the cube: X = clone, Y = why (by function), Z = zone (by data).",
    he: "\"Up זה קל, Out דורש Stateless, הדאטה הוא הדרקון.\" וה-cube: X = שכפול, Y = לפי פונקציה, Z = לפי דאטה (zone)."
  },
  pitfalls: [
    { en: "Storing sessions or uploads in pod memory/disk — works with 1 replica, randomly logs users out or loses files with 3.", he: "לשמור sessions או uploads בזיכרון/דיסק של ה-pod — עובד עם replica אחד, ועם 3 מנתק משתמשים באקראי או מאבד קבצים." },
    { en: "Scaling the app tier while the DB is the bottleneck: more pods = more connections = more lock contention = slower.", he: "Scaling לשכבת האפליקציה כשה-DB הוא צוואר הבקבוק: יותר pods = יותר connections = יותר lock contention = יותר איטי." },
    { en: "Reading from replicas right after writing without considering replication lag — 'I saved it but it's gone!' bug reports.", he: "קריאה מ-replicas מיד אחרי כתיבה בלי לחשוב על replication lag — דיווחי באג של 'שמרתי והוא נעלם!'." },
    { en: "Autoscaling on CPU for an I/O-bound or queue-driven workload — CPU never rises, so nothing scales while latency or backlog explodes.", he: "Autoscaling לפי CPU לעומס שתלוי ב-I/O או בתור — ה-CPU אף פעם לא עולה, אז שום דבר לא גדל בזמן שה-latency או ה-backlog מתפוצצים." }
  ],
  interview: [
    {
      q: { en: "Your stateless API is at 30% CPU on 20 pods, but p99 latency doubles at peak. Adding pods doesn't help. What's going on?", he: "ה-API ה-stateless שלך על 30% CPU ב-20 pods, אבל ה-p99 latency מוכפל בשיא. הוספת pods לא עוזרת. מה קורה?" },
      a: { en: "A shared bottleneck downstream — Amdahl's serial fraction. Likely suspects: DB connection pool exhaustion, lock contention on hot rows, a slow downstream dependency, or a single partition/queue. Check pool wait time, DB CPU and locks, trace waterfalls. Fix the bottleneck (pooler, query/index fixes, caching, read replicas, removing the hot row) rather than adding more pods.", he: "צוואר בקבוק משותף ב-downstream — החלק הסדרתי של Amdahl. חשודים סבירים: connection pool של ה-DB שנגמר, lock contention על שורות חמות, dependency איטי, או partition/queue בודד. בודקים זמן המתנה ל-pool, CPU ו-locks ב-DB, trace waterfalls. מתקנים את צוואר הבקבוק (pooler, תיקוני שאילתות/indexes, caching, read replicas, הורדת השורה החמה) במקום להוסיף pods." }
    },
    {
      q: { en: "Explain the three axes of the scale cube with an example.", he: "הסבר את שלושת הצירים של ה-scale cube עם דוגמה." },
      a: { en: "X: run 10 identical copies of the e-commerce app behind an LB. Y: split it into catalog, cart and payment services that scale independently. Z: shard customers so EU customers live on cell A and US customers on cell B, each running the full stack on a subset of data. Real systems combine all three.", he: "X: מריצים 10 עותקים זהים של אפליקציית ה-e-commerce מאחורי LB. Y: מפצלים אותה ל-catalog, cart ו-payment שגדלים כל אחד בנפרד. Z: עושים sharding ללקוחות כך שלקוחות EU יושבים על cell A ולקוחות US על cell B, כל אחד מריץ את כל ה-stack על תת-קבוצה של הדאטה. מערכות אמיתיות משלבות את שלושתם." }
    }
  ],
  quiz: [
    {
      q: { en: "What makes a service horizontally scalable?", he: "מה הופך service לניתן ל-horizontal scaling?" },
      options: [
        { en: "It runs on the largest available instance type", he: "הוא רץ על ה-instance הכי גדול שיש" },
        { en: "Any instance can serve any request because no client state lives in-process", he: "כל instance יכול לשרת כל בקשה כי שום state של לקוח לא נמצא בתוך ה-process" },
        { en: "It uses sticky sessions on the load balancer", he: "הוא משתמש ב-sticky sessions ב-load balancer" },
        { en: "It caches everything in local memory", he: "הוא שומר הכול ב-cache בזיכרון המקומי" }
      ],
      answer: 1,
      explain: { en: "Statelessness is the prerequisite. Sticky sessions and local state are workarounds that limit scaling and failover.", he: "Stateless הוא תנאי הבסיס. sticky sessions ו-state מקומי הם מעקפים שמגבילים scaling ו-failover." }
    },
    {
      q: { en: "10% of request work is serialized on a single DB primary. Per Amdahl, the max speedup from adding app servers is:", he: "10% מהעבודה של כל בקשה עוברת באופן סדרתי דרך primary יחיד של DB. לפי Amdahl, ה-speedup המקסימלי מהוספת שרתי אפליקציה הוא:" },
      options: [
        { en: "Unlimited — just add servers", he: "בלי גבול — פשוט מוסיפים שרתים" },
        { en: "10x", he: "פי 10" },
        { en: "90x", he: "פי 90" },
        { en: "2x", he: "פי 2" }
      ],
      answer: 1,
      explain: { en: "1 / s = 1 / 0.10 = 10x as N → ∞.", he: "1 / s = 1 / 0.10 = פי 10 כש-N שואף לאינסוף." }
    },
    {
      q: { en: "Sharding customers across databases by customer_id is which axis of the scale cube?", he: "Sharding של לקוחות על פני databases לפי customer_id הוא איזה ציר של ה-scale cube?" },
      options: [
        { en: "X-axis (cloning)", he: "ציר X (שכפול)" },
        { en: "Y-axis (functional split)", he: "ציר Y (פיצול פונקציונלי)" },
        { en: "Z-axis (data partitioning)", he: "ציר Z (חלוקת דאטה)" },
        { en: "Vertical scaling", he: "Vertical scaling" }
      ],
      answer: 2,
      explain: { en: "Z = same code, different subset of data per instance.", he: "Z = אותו קוד, תת-קבוצה אחרת של דאטה לכל instance." }
    }
  ],
  playground: "scaling",
  related: ["net-load-balancing", "k8s-autoscaling", "db-replication", "db-sharding", "arch-caching"]
});

INFRA.lessons.push({
  id: "arch-event-driven",
  track: "architecture",
  order: 9,
  icon: "🎯",
  level: 3,
  minutes: 18,
  title: { en: "Event-Driven Architecture: Sourcing, CQRS, Sagas & Outbox", he: "ארכיטקטורה מונחית events: Sourcing, CQRS, Sagas ו-Outbox" },
  tldr: {
    en: "Events announce facts that already happened; build workflows from them with sagas, publish them reliably with an outbox, and accept that the world becomes eventually consistent.",
    he: "Events מכריזים על עובדות שכבר קרו; בונים מהם תהליכים עם sagas, מפרסמים אותם באמינות עם outbox, ומקבלים שהעולם הופך ל-eventually consistent."
  },
  intro: {
    en: `<p>A support ticket arrives: "I paid three days ago. Where is my package?" The order is in the database, and its status is PLACED. The payment went through. But the warehouse has never heard of order 81. You look for the moment when it was told, and find that at that exact second the orders service was being deployed.</p>
<p>The order was saved, and the event that should have announced it was never sent. This lesson is about building with events without losing any. We'll begin with what an event is, see how a process that spans several services can go forward and also go back, and then fix the bug that lost order 81.</p>`,
    he: `<p>מגיעה פנייה לתמיכה: "שילמתי לפני שלושה ימים. איפה החבילה שלי?" ההזמנה נמצאת ב-database, והסטטוס שלה הוא PLACED. התשלום עבר. אבל המחסן מעולם לא שמע על הזמנה 81. אתה מחפש את הרגע שבו סיפרו לו, ומגלה שבדיוק באותה שנייה רץ deploy של שירות ההזמנות.</p>
<p>ההזמנה נשמרה, וה-event שהיה אמור להכריז עליה לא נשלח מעולם. השיעור הזה עוסק בבנייה עם events בלי לאבד אף אחד מהם. נתחיל במה זה event, נראה איך תהליך שעובר בכמה שירותים יכול להתקדם וגם לחזור אחורה, ואז נתקן את הבאג שאיבד את הזמנה 81.</p>`
  },
  analogy: {
    en: "A command is your boss saying 'Book the flight' — one recipient, it can be refused. An event is the company-wide announcement 'Dana got promoted!' — it already happened, and HR, payroll and the office party planner each react in their own way without the announcer knowing who's listening. Event sourcing is your bank statement: the balance isn't stored as truth, it's the sum of every transaction ever. A saga is planning a wedding with separate vendors: if the venue cancels, you don't 'rollback the universe' — you call the caterer and the band and cancel them (compensations).",
    he: "Command זה הבוס שאומר 'תזמין את הטיסה' — נמען אחד, ואפשר לסרב. Event זה ההודעה לכל החברה 'דנה קודמה!' — זה כבר קרה, ו-HR, שכר ומי שמארגן את המסיבה כל אחד מגיב בדרך שלו, בלי שמי שהודיע יודע מי מקשיב. Event sourcing זה דף חשבון הבנק: היתרה לא נשמרת כאמת, היא הסכום של כל הפעולות אי פעם. Saga זה לתכנן חתונה עם ספקים נפרדים: אם האולם מבטל, לא עושים 'rollback ליקום' — מתקשרים לקייטרינג וללהקה ומבטלים אותם (compensations)."
  },
  sections: [
    {
      h: { en: "Telling someone what to do, or saying what happened", he: "להגיד למישהו מה לעשות, או לספר מה קרה" },
      body: {
        en: `<p>Two kinds of messages look alike in code and mean very different things.</p>
<p>A <strong>command</strong> is a request: <code>ChargeCard</code>, <code>ReserveStock</code>. It is written in the imperative, it has one addressee, and it can be refused. The sender depends on the receiver.</p>
<p>An <strong>event</strong> is a fact: <code>OrderPlaced</code>, <code>PaymentFailed</code>. It is written in the past tense, it's meant for anyone who is interested, and it can't be refused, because it already happened. The publisher doesn't know who is listening. That is where the decoupling comes from: you can add a fifth listener without touching the publisher.</p>
<p>How much should an event say? A thin one, called <strong>event notification</strong>, carries only an ID: <code>{ "type": "OrderPlaced", "orderId": "o-81" }</code>. Every listener then calls back to ask for the details, which brings back some of the coupling and the load. A fat one, called <strong>event-carried state transfer</strong>, includes what the listeners need, such as items, totals or the customer's tier:</p>
<pre>{
  "eventId": "6f1c...", "type": "OrderPlaced", "version": 2,
  "occurredAt": "2026-11-12T09:41:07Z", "correlationId": "req-77a",
  "data": { "orderId": "o-81", "customerId": "c-9", "totalCents": 12900,
            "items": [{ "sku": "MUG-1", "qty": 2 }] }
}</pre>
<p>Look at the fields around <code>data</code>. The <code>eventId</code> will let a consumer recognize a duplicate, the <code>version</code> tells it which shape to expect, and the <code>correlationId</code> connects this event to the request that caused it. We'll use the first one soon.</p>
<blockquote>💡 Real world: Treat event schemas as public APIs: use a schema registry (Confluent, Apicurio, Glue) with Avro/Protobuf/JSON Schema, only make backward-compatible changes (add optional fields), and version breaking changes as new event types. The CloudEvents spec standardizes the envelope.</blockquote>
<p>So an event is a small record of something that happened. What if we kept all of them?</p>`,
        he: `<p>יש שני סוגים של הודעות שנראים דומה בקוד ואומרים דברים שונים מאוד.</p>
<p><strong>Command</strong> הוא בקשה: <code>ChargeCard</code>, <code>ReserveStock</code>. הוא כתוב בציווי, יש לו נמען אחד, ואפשר לסרב לו. השולח תלוי במקבל.</p>
<p><strong>Event</strong> הוא עובדה: <code>OrderPlaced</code>, <code>PaymentFailed</code>. הוא כתוב בזמן עבר, הוא מיועד לכל מי שמתעניין, ואי אפשר לסרב לו, כי זה כבר קרה. ה-publisher לא יודע מי מקשיב. מכאן מגיע ה-decoupling: אפשר להוסיף מאזין חמישי בלי לגעת ב-publisher.</p>
<p>כמה event צריך לספר? event רזה, שנקרא <strong>event notification</strong>, נושא רק מזהה: <code>{ "type": "OrderPlaced", "orderId": "o-81" }</code>. כל מאזין קורא אז בחזרה כדי לקבל פרטים, וזה מחזיר חלק מהצימוד ומהעומס. event שמן, שנקרא <strong>event-carried state transfer</strong>, כולל את מה שהמאזינים צריכים, כמו פריטים, סכומים או דרגת הלקוח:</p>
<pre>{
  "eventId": "6f1c...", "type": "OrderPlaced", "version": 2,
  "occurredAt": "2026-11-12T09:41:07Z", "correlationId": "req-77a",
  "data": { "orderId": "o-81", "customerId": "c-9", "totalCents": 12900,
            "items": [{ "sku": "MUG-1", "qty": 2 }] }
}</pre>
<p>הסתכל על השדות שמסביב ל-<code>data</code>. ה-<code>eventId</code> יאפשר ל-consumer לזהות כפילות, ה-<code>version</code> אומר לו לאיזה מבנה לצפות, וה-<code>correlationId</code> מחבר את ה-event לבקשה שגרמה לו. בראשון נשתמש עוד מעט.</p>
<blockquote>💡 מהשטח: התייחס ל-schemas של events כמו ל-APIs ציבוריים: schema registry (Confluent, Apicurio, Glue) עם Avro/Protobuf/JSON Schema, רק שינויים תואמים לאחור (מוסיפים שדות אופציונליים), ושינויים שוברים — כ-event type חדש. ה-spec של CloudEvents מתקנן את המעטפה.</blockquote>
<p>אז event הוא רישום קטן של משהו שקרה. ומה אם נשמור את כולם?</p>`
      }
    },
    {
      h: { en: "Keeping the whole story, and separating reads from writes", he: "לשמור את כל הסיפור, ולהפריד קריאות מכתיבות" },
      body: {
        en: `<p>Most systems store the current state: <code>balance = 70</code>. With <strong>event sourcing</strong> you store what happened, <code>Opened, Deposited 100, Withdrew 30</code>, in a sequence that only grows. The balance is calculated by replaying it, exactly like a bank statement.</p>
<p>You get a perfect audit log, answers to questions like "what was the state on March 3?", debugging by replay, and the freedom to build new views from old history. You also get real costs. Events from years ago must stay readable forever, long streams need snapshots, and the learning curve is steep. Deletion under GDPR is hard too, and is usually solved by encrypting personal data and throwing away the key (crypto-shredding).</p>
<p><strong>CQRS</strong>, Command Query Responsibility Segregation, is a separate idea that often comes along. The write side validates commands and protects the rules. The read side holds one or more copies of the data, each arranged for a particular question. For example, writes go to Postgres, and a small program called a projector feeds an Elasticsearch search index and a leaderboard in Redis. Follow one withdrawal through the three steps:</p>
<pre>write side:  POST /accounts/42/withdraw  -&gt; validate -&gt; append MoneyWithdrawn(42, 30)
projector:   on MoneyWithdrawn -&gt; UPDATE account_summary SET balance = balance - 30
read side:   GET /accounts/42  -&gt; SELECT * FROM account_summary  (may lag by ~100 ms)</pre>
<p>The last comment is important. The reader may see the old balance for a moment, ~100 ms in this example. We'll come back to that.</p>
<blockquote>⚠️ Production tip: CQRS and event sourcing are independent — you can do CQRS without event sourcing (very common), and you rarely want event sourcing for a whole system. Use it where the history IS the business: ledgers, bookings, workflows, audit-heavy domains.</blockquote>
<p>Both ideas live mostly inside one service. Order 81 passed through several: payment, stock and shipping. What holds a process like that together?</p>`,
        he: `<p>רוב המערכות שומרות את המצב הנוכחי: <code>balance = 70</code>. ב-<strong>event sourcing</strong> שומרים את מה שקרה, <code>Opened, Deposited 100, Withdrew 30</code>, ברצף שרק גדל (append-only). את היתרה מחשבים ב-replay, בדיוק כמו בדף חשבון של בנק.</p>
<p>מקבלים audit log מושלם, תשובות לשאלות כמו "מה היה המצב ב-3 במרץ?", דיבוג בעזרת replay, וחופש לבנות read models חדשים מההיסטוריה. מקבלים גם עלויות אמיתיות. events מלפני שנים חייבים להישאר קריאים לנצח, streams ארוכים צריכים snapshots, ועקומת הלמידה תלולה. גם מחיקה לפי GDPR קשה, ובדרך כלל פותרים אותה בהצפנה של המידע האישי ובזריקה של המפתח (crypto-shredding).</p>
<p><strong>CQRS</strong>, קיצור של Command Query Responsibility Segregation, הוא רעיון נפרד שמגיע הרבה פעמים יחד איתו. צד הכתיבה מאמת commands ושומר על החוקים (invariants). צד הקריאה מחזיק עותק אחד או יותר של הדאטה, כל אחד מסודר בשביל שאלה מסוימת. למשל, הכתיבות הולכות ל-Postgres, ותוכנית קטנה שנקראת projector מזינה search index ב-Elasticsearch ו-leaderboard ב-Redis. עקוב אחרי משיכה אחת בשלושת הצעדים:</p>
<pre>write side:  POST /accounts/42/withdraw  -&gt; validate -&gt; append MoneyWithdrawn(42, 30)
projector:   on MoneyWithdrawn -&gt; UPDATE account_summary SET balance = balance - 30
read side:   GET /accounts/42  -&gt; SELECT * FROM account_summary  (may lag by ~100 ms)</pre>
<p>ההערה האחרונה חשובה. מי שקורא עלול לראות לרגע את היתרה הישנה, ~100 ms בדוגמה הזו. נחזור לזה.</p>
<blockquote>⚠️ טיפ לפרודקשן: CQRS ו-event sourcing בלתי תלויים — אפשר CQRS בלי event sourcing (נפוץ מאוד), ולעתים רחוקות רוצים event sourcing לכל המערכת. משתמשים בו איפה שההיסטוריה <em>היא</em> הביזנס: ledgers, הזמנות מקום, workflows, דומיינים עם הרבה audit.</blockquote>
<p>שני הרעיונות חיים בעיקר בתוך service אחד. הזמנה 81 עברה בכמה: תשלום, מלאי ומשלוח. מה מחזיק תהליך כזה ביחד?</p>`
      }
    },
    {
      h: { en: "A process that can also go back: sagas", he: "תהליך שיודע גם לחזור אחורה: sagas" },
      body: {
        en: `<p>When each service has its own database, there is no transaction that covers all of them. A two-phase commit (2PC) between services exists, but it is fragile, and everyone waits for everyone.</p>
<p>A <strong>saga</strong> is a different solution. The process is a sequence of local transactions, one per service. If step N fails, you run a <strong>compensating action</strong> for each step that has already succeeded: refund the payment, release the stock. It isn't a rollback, because the charge really happened. It is an apology with a refund.</p>
<p>Who decides what comes next? In <strong>choreography</strong>, nobody does. Each service reacts to events and publishes its own: <code>OrderPlaced</code> makes payments charge the card and publish <code>PaymentCompleted</code>, inventory reserves the items and publishes <code>StockReserved</code>, and shipping takes it from there. For 2–4 steps this is simple and loosely coupled. With more, the flow isn't written down anywhere, and circular dependencies creep in.</p>
<p>In <strong>orchestration</strong>, one component, usually a state machine, sends commands and handles the replies. The whole flow is in one place, so you can test it and watch it:</p>
<pre>Orchestrated order saga
 1. payments.Charge        -- compensate: payments.Refund
 2. inventory.Reserve      -- compensate: inventory.Release
 3. shipping.Schedule      -- (last step: pivot, no compensation)
 failure at 3 -&gt; Release(2) -&gt; Refund(1) -&gt; order = CANCELLED</pre>
<p>Read the last line from left to right. Shipping fails, so the stock is released, the payment is refunded, and the order is cancelled, in the reverse order of what was done. The cost of an orchestrator is one more thing to run, and it can grow into a service that knows too much. Temporal, AWS Step Functions, Camunda/Zeebe and Azure Durable Functions are common choices.</p>
<blockquote>💡 Real world: Uber built Cadence to run long workflows across many services, and Temporal began as a fork of it by the same creators. Rule of thumb: choreography for simple fan-out reactions, orchestration for business-critical multi-step workflows.</blockquote>
<p>Every arrow in a saga is an event or a command that must arrive. So let's return to the second in which ours didn't.</p>`,
        he: `<p>כשלכל service יש database משלו, אין טרנזקציה שמכסה את כולם. two-phase commit (2PC) בין שירותים קיים, אבל הוא שביר, וכולם מחכים לכולם.</p>
<p><strong>Saga</strong> היא פתרון אחר. התהליך הוא רצף של טרנזקציות מקומיות, אחת לכל service. אם שלב N נכשל, מריצים <strong>compensating action</strong> לכל שלב שכבר הצליח: מחזירים את התשלום, משחררים את המלאי. זה לא rollback, כי החיוב באמת קרה. זו התנצלות עם החזר כספי.</p>
<p>מי מחליט מה השלב הבא? ב-<strong>choreography</strong> אף אחד. כל service מגיב ל-events ומפרסם משלו: <code>OrderPlaced</code> גורם ל-payments לחייב את הכרטיס ולפרסם <code>PaymentCompleted</code>, ה-inventory שומר את הפריטים ומפרסם <code>StockReserved</code>, ומשם shipping ממשיך. ל-2–4 שלבים זה פשוט והצימוד רופף. כשיש יותר, הזרימה לא כתובה בשום מקום, ותלויות מעגליות מתגנבות פנימה.</p>
<p>ב-<strong>orchestration</strong> רכיב אחד, בדרך כלל state machine, שולח commands ומטפל בתשובות. כל הזרימה נמצאת במקום אחד, ולכן אפשר לבדוק אותה ולצפות בה:</p>
<pre>Orchestrated order saga
 1. payments.Charge        -- compensate: payments.Refund
 2. inventory.Reserve      -- compensate: inventory.Release
 3. shipping.Schedule      -- (last step: pivot, no compensation)
 failure at 3 -&gt; Release(2) -&gt; Refund(1) -&gt; order = CANCELLED</pre>
<p>קרא את השורה האחרונה משמאל לימין. ה-shipping נכשל, ולכן המלאי משתחרר, התשלום מוחזר וההזמנה מתבטלת, בסדר הפוך ממה שבוצע. המחיר של orchestrator הוא עוד משהו להריץ, והוא עלול לגדול ל-service שיודע יותר מדי. בחירות נפוצות הן Temporal, AWS Step Functions, Camunda/Zeebe ו-Azure Durable Functions.</p>
<blockquote>💡 מהשטח: Uber בנתה את Cadence כדי להריץ workflows ארוכים על פני הרבה שירותים, ו-Temporal התחיל כ-fork שלו, מאותם יוצרים. כלל אצבע: choreography לתגובות fan-out פשוטות, orchestration ל-workflows עסקיים קריטיים עם הרבה שלבים.</blockquote>
<p>כל חץ ב-saga הוא event או command שחייב להגיע. אז בוא נחזור לשנייה שבה שלנו לא הגיע.</p>`
      }
    },
    {
      h: { en: "How order 81 got lost: the dual write", he: "איך הזמנה 81 הלכה לאיבוד: ה-dual write" },
      body: {
        en: `<p>The code looked innocent: <code>db.save(order); kafka.publish(OrderPlaced)</code>. The deploy stopped the process between the two calls. The order was saved, and nobody heard about it. Would it help to publish first? Then a failed save would leave an event about an order that doesn't exist. Two systems can't be updated in one atomic step, and this is known as the <strong>dual-write problem</strong>.</p>
<p>The way out is to write to only one system. In a <strong>transactional outbox</strong>, the event is saved to an <code>outbox</code> table <em>in the same local transaction</em> as the order. A separate process, the relay, reads the table and publishes the rows to the broker:</p>
<pre>BEGIN;
INSERT INTO orders (id, customer_id, total_cents, status) VALUES ('o-81','c-9',12900,'PLACED');
INSERT INTO outbox (id, aggregate_id, type, payload)
  VALUES (gen_random_uuid(), 'o-81', 'OrderPlaced', '{"orderId":"o-81",...}');
COMMIT;   -- both or neither

-- relay: poll "SELECT ... FROM outbox WHERE sent_at IS NULL ORDER BY id LIMIT 100"
--        or tail the WAL with Debezium CDC (outbox event router) -&gt; Kafka</pre>
<p>Now there are only two possible outcomes: both rows exist, or neither does. If the process dies right after the COMMIT, the row is still waiting, and the relay will find it. The relay can poll the table every so often, or read the database's own log (the WAL) with a change data capture tool such as Debezium.</p>
<p>There's one catch. The relay may publish a row and crash before it marks it as sent, and then it will publish it again. Delivery is at-least-once, so the consumers must be idempotent, and this is where <code>eventId</code> earns its place. A consumer can use the mirror pattern, an <strong>inbox</strong>: it records the IDs it has processed in the same transaction as its own change.</p>
<blockquote>⚠️ Production tip: Debezium + the outbox pattern is the de facto standard on Postgres/MySQL + Kafka. Clean up published outbox rows (or partition the table by day) or it will become your biggest table.</blockquote>
<p>The event will arrive now. But it will arrive a little later, and we should talk about that gap.</p>`,
        he: `<p>הקוד נראה תמים: <code>db.save(order); kafka.publish(OrderPlaced)</code>. ה-deploy עצר את ה-process בין שתי הקריאות. ההזמנה נשמרה, ואף אחד לא שמע עליה. אולי עדיף לפרסם קודם? אז שמירה שנכשלת תשאיר event על הזמנה שלא קיימת. אי אפשר לעדכן שתי מערכות בצעד אטומי אחד, וזה מוכר בשם <strong>בעיית ה-dual-write</strong>.</p>
<p>הפתרון הוא לכתוב רק למערכת אחת. ב-<strong>transactional outbox</strong> שומרים את ה-event בטבלת <code>outbox</code> <em>באותה טרנזקציה מקומית</em> של ההזמנה. תהליך נפרד, ה-relay, קורא את הטבלה ומפרסם את השורות ל-broker:</p>
<pre>BEGIN;
INSERT INTO orders (id, customer_id, total_cents, status) VALUES ('o-81','c-9',12900,'PLACED');
INSERT INTO outbox (id, aggregate_id, type, payload)
  VALUES (gen_random_uuid(), 'o-81', 'OrderPlaced', '{"orderId":"o-81",...}');
COMMIT;   -- both or neither

-- relay: poll "SELECT ... FROM outbox WHERE sent_at IS NULL ORDER BY id LIMIT 100"
--        or tail the WAL with Debezium CDC (outbox event router) -&gt; Kafka</pre>
<p>עכשיו יש רק שתי תוצאות אפשריות: או ששתי השורות קיימות, או שאף אחת מהן לא. אם ה-process מת מיד אחרי ה-COMMIT, השורה עדיין מחכה, וה-relay ימצא אותה. ה-relay יכול לעשות polling לטבלה מדי פעם, או לקרוא את הלוג של ה-database עצמו (ה-WAL) עם כלי CDC כמו Debezium.</p>
<p>יש מלכודת אחת. ה-relay עלול לפרסם שורה ולקרוס לפני שסימן אותה כנשלחה, ואז הוא יפרסם אותה שוב. המסירה היא at-least-once, ולכן ה-consumers חייבים להיות אידמפוטנטיים, וכאן ה-<code>eventId</code> מצדיק את מקומו. ה-consumer יכול להשתמש בתבנית המקבילה, <strong>inbox</strong>: הוא רושם את ה-IDs שעיבד באותה טרנזקציה של השינוי שלו.</p>
<blockquote>⚠️ טיפ לפרודקשן: Debezium + תבנית ה-outbox הם הסטנדרט דה-פקטו על Postgres/MySQL + Kafka. נקה שורות outbox שפורסמו (או עשה partitioning לטבלה לפי יום), אחרת היא תהפוך לטבלה הכי גדולה שלך.</blockquote>
<p>עכשיו ה-event יגיע. אבל הוא יגיע קצת אחר כך, וכדאי לדבר על הפער הזה.</p>`
      }
    },
    {
      h: { en: "Living with \"a moment later\"", he: "לחיות עם \"עוד רגע\"" },
      body: {
        en: `<p>The orders service says PLACED, the search index doesn't know the order yet, and the email hasn't gone out. This is <strong>eventual consistency</strong>: if nothing new happens, all the copies will reach the same value <em>eventually</em>, usually within milliseconds to seconds. It is normal and not a bug, as long as you designed for it. Four things need your attention.</p>
<p><strong>The screen.</strong> Tell the truth with a state such as "Order received — confirming payment", or update the UI optimistically. Don't send the user to a page that reads from a copy that lags without handling "not found yet".</p>
<p><strong>The order of events.</strong> Events from different partitions can arrive out of order. Give each aggregate (one order, one account) a version or sequence number, and ignore updates that are older than what you have.</p>
<p><strong>Visibility.</strong> Pass the <code>correlationId</code> or trace context in the message headers, so that one trace covers the whole saga. Alert on projection lag and on sagas that are stuck, for example orders in PENDING for more than 10 minutes.</p>
<p><strong>Reconciliation.</strong> Run a periodic job that compares the sources of truth and fixes the differences. Every mature event-driven system has one.</p>
<blockquote>💡 Real world: Your bank is eventually consistent: card authorizations appear instantly as "pending", settle a day or two later, and nightly reconciliation catches mismatches. Event-driven systems borrowed the playbook from finance, not the other way around.</blockquote>
<p>Think about order 81 again. The outbox would have delivered its event a few seconds after the deploy. And if something else had failed, the alert or the nightly reconciliation would have found it before the customer did. What to remember: events are facts, sagas undo by compensating, and the event is saved together with the change or not at all. To let a tool manage the long processes, continue to <a href="#/lesson/arch-durable-execution">durable execution</a>. For the brokers underneath, see <a href="#/lesson/arch-brokers">the lesson on message brokers</a>.</p>`,
        he: `<p>שירות ההזמנות אומר PLACED, ה-search index עוד לא מכיר את ההזמנה, והמייל עוד לא יצא. זה <strong>eventual consistency</strong>: אם לא קורה שום דבר חדש, כל העותקים יגיעו <em>בסוף</em> לאותו ערך, בדרך כלל תוך מילישניות עד שניות. זה נורמלי ולא באג, כל עוד תכננת לזה. ארבעה דברים דורשים תשומת לב.</p>
<p><strong>המסך (UX).</strong> ספר את האמת עם מצב כמו "ההזמנה התקבלה — מאשרים תשלום", או עדכן את ה-UI בצורה אופטימית. אל תשלח את המשתמש לדף שקורא מעותק מפגר בלי לטפל ב-"עדיין לא נמצא".</p>
<p><strong>הסדר.</strong> events מ-partitions שונים יכולים להגיע לא לפי הסדר. תן לכל aggregate (הזמנה אחת, חשבון אחד) מספר גרסה או sequence, והתעלם מעדכונים שישנים יותר ממה שיש לך.</p>
<p><strong>Observability.</strong> העבר את ה-<code>correlationId</code> או את ה-trace context ב-headers של ההודעה, כך ש-trace אחד יכסה את כל ה-saga. הגדר התראות על lag של projections ועל sagas תקועות, למשל הזמנות שנמצאות ב-PENDING יותר מ-10 דקות.</p>
<p><strong>Reconciliation.</strong> הרץ job תקופתי שמשווה בין מקורות האמת ומתקן את ההבדלים. בכל מערכת event-driven בוגרת יש אחד כזה.</p>
<blockquote>💡 מהשטח: הבנק שלך הוא eventually consistent: אישורי כרטיס מופיעים מיד כ-"ממתין", נסלקים יום-יומיים אחר כך, ו-reconciliation לילי תופס אי-התאמות. מערכות event-driven העתיקו את ה-playbook מעולם הפיננסים, לא להפך.</blockquote>
<p>חשוב שוב על הזמנה 81. ה-outbox היה מוסר את ה-event שלה כמה שניות אחרי ה-deploy. ואם משהו אחר היה נכשל, ההתראה או ה-reconciliation הלילי היו מוצאים את זה לפני הלקוח. מה לזכור: events הם עובדות, saga מבטלת בעזרת פיצוי, וה-event נשמר יחד עם השינוי או שלא נשמר בכלל. כדי לתת לכלי לנהל את התהליכים הארוכים, המשך אל <a href="#/lesson/arch-durable-execution">השיעור על durable execution</a>. על ה-brokers שמתחת תקרא ב<a href="#/lesson/arch-brokers">שיעור על message brokers</a>.</p>`
      }
    }
  ],
  diagram:
`TRANSACTIONAL OUTBOX                              CHOREOGRAPHED SAGA
 order-svc                                         OrderPlaced --> [payments] --PaymentCompleted-->
 +-----------------------------+                                                    |
 | BEGIN                       |                   [inventory] <--------------------+
 |  INSERT orders  ...         |                       | StockReserved      | OutOfStock
 |  INSERT outbox  OrderPlaced |                       v                    v
 | COMMIT  (atomic)            |                   [shipping]          [payments] Refund
 +--------------+--------------+                                       (compensation)
                | Debezium / poller (at-least-once)
                v
            [ Kafka ] --> consumers (idempotent by eventId)`,
  handsOn: [
    { cmd: "docker run -d --name temporal -p 7233:7233 -p 8233:8233 temporalio/temporal:latest server start-dev --ip 0.0.0.0", what: { en: "Run a local Temporal dev server (UI on :8233) to try orchestrated sagas with durable state and retries.", he: "מריצים Temporal מקומי למפתחים (UI על 8233) כדי לנסות sagas עם orchestration, state עמיד ו-retries." } },
    { cmd: "psql -c \"SELECT type, count(*), min(created_at) FROM outbox WHERE sent_at IS NULL GROUP BY type;\"", what: { en: "Check outbox health: unsent rows piling up or an old min(created_at) means your relay is stuck.", he: "בודקים את בריאות ה-outbox: שורות שלא נשלחו שנערמות או min(created_at) ישן אומרים שה-relay תקוע." } },
    { cmd: "curl -s localhost:8083/connectors/orders-outbox/status | jq", what: { en: "Check a Debezium (Kafka Connect) outbox connector — RUNNING vs FAILED tasks.", he: "בודקים connector של Debezium (Kafka Connect) ל-outbox — tasks במצב RUNNING מול FAILED." } }
  ],
  mnemonic: {
    en: "\"Commands ask, events tell. Sagas undo by apology, not by rollback. Outbox: one transaction, two facts.\"",
    he: "\"Commands מבקשים, events מספרים. Sagas מבטלים בהתנצלות, לא ב-rollback. Outbox: טרנזקציה אחת, שתי עובדות.\""
  },
  pitfalls: [
    { en: "Dual writes (DB save then broker publish) without an outbox — events silently go missing on crashes and deploys.", he: "Dual writes (שמירה ב-DB ואז publish ל-broker) בלי outbox — events נעלמים בשקט בקריסות וב-deploys." },
    { en: "Commands disguised as events ('SendWelcomeEmail' published as an event) — the publisher still depends on a specific consumer; name events as past-tense facts.", he: "Commands שמתחפשים ל-events ('SendWelcomeEmail' שמתפרסם כ-event) — ה-publisher עדיין תלוי ב-consumer ספציפי; קוראים ל-events בשמות של עובדות בזמן עבר." },
    { en: "Sagas without compensations for every step, or compensations that aren't idempotent — a retry of 'Refund' refunds twice.", he: "Sagas בלי compensations לכל שלב, או compensations שאינם אידמפוטנטיים — retry של 'Refund' מחזיר כסף פעמיים." },
    { en: "Adopting event sourcing for CRUD-ish domains 'for the audit log' — an audit table or CDC gives you that at 5% of the complexity.", he: "לאמץ event sourcing לדומיינים שהם בעצם CRUD 'בשביל ה-audit log' — טבלת audit או CDC נותנים את זה ב-5% מהסיבוכיות." }
  ],
  interview: [
    {
      q: { en: "How do you reliably publish an event when an order is saved, without distributed transactions?", he: "איך מפרסמים event באמינות כשהזמנה נשמרת, בלי טרנזקציות מבוזרות?" },
      a: { en: "Transactional outbox: insert the order and an outbox row in one local transaction. A relay (poller or Debezium CDC reading the WAL) publishes outbox rows to Kafka and marks them sent. It's at-least-once, so events carry a unique eventId and consumers dedupe (inbox table or idempotent updates). Monitor outbox backlog and age.", he: "Transactional outbox: מכניסים את ההזמנה ושורת outbox בטרנזקציה מקומית אחת. relay (poller או Debezium CDC שקורא את ה-WAL) מפרסם את השורות ל-Kafka ומסמן אותן כנשלחו. זה at-least-once, אז ל-events יש eventId ייחודי וה-consumers עושים dedupe (טבלת inbox או עדכונים אידמפוטנטיים). מנטרים את ה-backlog והגיל של ה-outbox." }
    },
    {
      q: { en: "Choreography or orchestration for a 6-step order fulfillment flow with payments? Why?", he: "Choreography או orchestration לזרימת מילוי הזמנה של 6 שלבים עם תשלומים? למה?" },
      a: { en: "Orchestration. With 6 steps and money involved you want the flow explicit and versioned in one place, clear compensation logic, timeouts per step, and a dashboard showing where each order is stuck. Temporal or Step Functions give durable state and retries. Choreography would scatter the logic across 6 services and make 'where is order 81?' a log-grepping exercise. Domain events can still be published for other interested parties.", he: "Orchestration. עם 6 שלבים וכסף בתמונה, רוצים שהזרימה תהיה מפורשת ומגורסת במקום אחד, לוגיקת compensation ברורה, timeouts לכל שלב, ודשבורד שמראה איפה כל הזמנה תקועה. Temporal או Step Functions נותנים state עמיד ו-retries. Choreography הייתה מפזרת את הלוגיקה על 6 שירותים והופכת את 'איפה הזמנה 81?' לתרגיל grep בלוגים. עדיין אפשר לפרסם domain events לגורמים אחרים שמתעניינים." }
    }
  ],
  quiz: [
    {
      q: { en: "Which of these is an event (not a command)?", he: "איזה מהבאים הוא event (ולא command)?" },
      options: [
        { en: "ReserveInventory", he: "ReserveInventory" },
        { en: "SendInvoiceEmail", he: "SendInvoiceEmail" },
        { en: "PaymentCaptured", he: "PaymentCaptured" },
        { en: "CancelOrder", he: "CancelOrder" }
      ],
      answer: 2,
      explain: { en: "Events are past-tense facts that can't be rejected. The others are imperative requests to a specific handler.", he: "Events הם עובדות בזמן עבר שאי אפשר לדחות. האחרים הם בקשות בציווי ל-handler ספציפי." }
    },
    {
      q: { en: "What problem does the transactional outbox solve?", he: "איזו בעיה ה-transactional outbox פותר?" },
      options: [
        { en: "Slow consumers falling behind", he: "Consumers איטיים שמפגרים" },
        { en: "Atomically updating the DB and publishing an event (dual write)", he: "עדכון ה-DB ופרסום event באופן אטומי (dual write)" },
        { en: "Guaranteeing global ordering across partitions", he: "הבטחת סדר גלובלי בין partitions" },
        { en: "Exactly-once delivery to consumers", he: "מסירה exactly-once ל-consumers" }
      ],
      answer: 1,
      explain: { en: "The outbox row commits with the business data, so an event is published if and only if the change happened. Delivery is still at-least-once.", he: "שורת ה-outbox נכנסת ב-commit יחד עם הדאטה העסקי, אז event מתפרסם אם ורק אם השינוי קרה. המסירה עדיין at-least-once." }
    },
    {
      q: { en: "In a saga, step 3 (shipping) fails after payment and stock reservation succeeded. What happens?", he: "ב-saga, שלב 3 (shipping) נכשל אחרי שהתשלום ושמירת המלאי הצליחו. מה קורה?" },
      options: [
        { en: "A distributed rollback undoes all three databases atomically", he: "Rollback מבוזר מבטל את שלושת ה-databases באופן אטומי" },
        { en: "Compensating actions run: release stock, then refund payment", he: "רצות פעולות מפצות: שחרור מלאי, ואז החזר כספי" },
        { en: "Nothing — eventual consistency will fix it", he: "כלום — ה-eventual consistency יסדר את זה" },
        { en: "The saga retries step 1 from scratch", he: "ה-saga מנסה שוב את שלב 1 מההתחלה" }
      ],
      answer: 1,
      explain: { en: "Sagas have no global rollback; each completed step is undone semantically by its compensating action, in reverse order.", he: "ל-sagas אין rollback גלובלי; כל שלב שהושלם מבוטל סמנטית ע\"י הפעולה המפצה שלו, בסדר הפוך." }
    },
    {
      q: { en: "Which statement about CQRS is true?", he: "איזו טענה על CQRS נכונה?" },
      options: [
        { en: "CQRS requires event sourcing", he: "CQRS מחייב event sourcing" },
        { en: "CQRS separates the write model from read models, which may lag behind", he: "CQRS מפריד בין מודל הכתיבה למודלי הקריאה, שעלולים לפגר" },
        { en: "CQRS guarantees strong consistency between reads and writes", he: "CQRS מבטיח strong consistency בין קריאות לכתיבות" },
        { en: "CQRS means using two different programming languages", he: "CQRS אומר להשתמש בשתי שפות תכנות שונות" }
      ],
      answer: 1,
      explain: { en: "Read models are updated from the write side (often via events), so they're typically eventually consistent. Event sourcing is optional.", he: "Read models מתעדכנים מצד הכתיבה (בדרך כלל דרך events), ולכן הם בדרך כלל eventually consistent. Event sourcing אופציונלי." }
    }
  ],
  related: ["arch-brokers", "arch-queues", "arch-monolith-vs-microservices", "obs-traces"]
});

// =====================================================================
// Glossary — architecture
// =====================================================================
[
  ["Modular monolith", "One deployable with strictly enforced internal module boundaries and per-module data ownership — the easy path to later extraction.", "Deployable אחד עם גבולות מודולים פנימיים אכופים ובעלות על דאטה לכל מודול — המסלול הקל לחילוץ שירותים בהמשך.", "arch-monolith-vs-microservices"],
  ["Distributed monolith", "Separately deployed services that are so coupled (shared DB, lockstep deploys, long sync chains) they have microservice costs without the benefits.", "שירותים שעולים בנפרד אבל צמודים כל כך (DB משותף, deploys בצעד אחיד, שרשראות סינכרוניות ארוכות) שיש להם את העלויות של microservices בלי היתרונות.", "arch-monolith-vs-microservices"],
  ["Conway's law", "Organizations design systems that mirror their communication structure — architecture follows the org chart.", "ארגונים מתכננים מערכות שמשקפות את מבנה התקשורת שלהם — הארכיטקטורה הולכת אחרי המבנה הארגוני.", "arch-monolith-vs-microservices"],
  ["API gateway", "Edge reverse proxy giving clients one entry point and handling routing, auth, rate limiting, aggregation and TLS.", "Reverse proxy בקצה שנותן ללקוחות נקודת כניסה אחת ומטפל ב-routing, auth, rate limiting, aggregation ו-TLS.", "arch-api-gateway"],
  ["BFF (Backend for Frontend)", "A thin backend per client type (web, mobile) that aggregates and shapes data for that specific UI.", "Backend דק לכל סוג לקוח (web, מובייל) שמאחד ומעצב דאטה עבור ה-UI הספציפי הזה.", "arch-api-gateway"],
  ["Service mesh", "Infrastructure layer (Istio, Linkerd) of proxies handling service-to-service traffic: mTLS, retries, timeouts, traffic splitting, telemetry.", "שכבת תשתית (Istio, Linkerd) של proxies שמטפלת בתעבורה בין שירותים: mTLS, retries, timeouts, traffic splitting, telemetry.", "arch-api-gateway"],
  ["Service discovery", "Mechanism for finding the current network locations of service instances — DNS (Kubernetes Services) or a registry (Consul, Eureka).", "מנגנון למציאת המיקום הנוכחי ברשת של instances — DNS (Services ב-Kubernetes) או registry (Consul, Eureka).", "arch-api-gateway"],
  ["Temporal coupling", "When two services must both be available at the same moment for an operation to succeed — the core cost of synchronous calls.", "מצב שבו שני שירותים חייבים להיות זמינים באותו רגע כדי שפעולה תצליח — המחיר המרכזי של קריאות סינכרוניות.", "arch-sync-vs-async"],
  ["Visibility timeout", "In SQS, how long a received message stays hidden from other consumers; if not deleted (acked) in time, it reappears.", "ב-SQS, כמה זמן הודעה שהתקבלה מוסתרת מ-consumers אחרים; אם לא נמחקה (ack) בזמן — היא חוזרת.", "arch-queues"],
  ["At-least-once delivery", "Every message is delivered one or more times; duplicates are possible, so consumers must be idempotent.", "כל הודעה נמסרת פעם אחת או יותר; כפילויות אפשריות, ולכן consumers חייבים להיות אידמפוטנטיים.", "arch-queues"],
  ["Dead-letter queue (DLQ)", "A side queue where messages are moved after repeatedly failing processing, so they stop blocking and can be inspected and redriven.", "Queue צדדי שאליו מועברות הודעות אחרי שנכשלו שוב ושוב בעיבוד, כדי שיפסיקו לחסום ואפשר יהיה לבדוק אותן ולעשות redrive.", "arch-queues"],
  ["Idempotency", "Property of an operation where applying it multiple times has the same effect as applying it once.", "תכונה של פעולה שבה ביצוע כמה פעמים זהה בהשפעתו לביצוע אחד.", "arch-queues"],
  ["Consumer group (Kafka)", "A set of consumers sharing a topic's partitions — each partition is read by exactly one member; each group has independent offsets.", "קבוצת consumers שחולקים את ה-partitions של topic — כל partition נקרא ע\"י חבר אחד בדיוק; לכל group יש offsets עצמאיים.", "arch-brokers"],
  ["Partition (Kafka)", "An ordered, append-only log shard of a topic; the unit of parallelism and of ordering guarantees.", "Shard של topic שהוא log ממוין ו-append-only; יחידת המקביליות ויחידת הבטחת הסדר.", "arch-brokers"],
  ["Consumer lag", "How far a consumer group is behind the newest message (latest offset minus committed offset) — Kafka's key health metric.", "כמה consumer group מפגר אחרי ההודעה החדשה ביותר (ה-offset האחרון פחות ה-offset שעשו לו commit) — מטריקת הבריאות המרכזית של Kafka.", "arch-brokers"],
  ["Cache-aside", "Caching pattern where the app reads the cache, loads from the DB on a miss and populates the cache, and invalidates on writes.", "תבנית caching שבה האפליקציה קוראת מה-cache, טוענת מה-DB ב-miss וממלאת את ה-cache, ועושה invalidation בכתיבה.", "arch-caching"],
  ["Cache stampede", "Many concurrent requests missing the same expired hot key and hammering the backend at once (a.k.a. thundering herd / dogpile).", "הרבה בקשות במקביל שמפספסות את אותו key חם שפג ופוגעות ב-backend בבת אחת (נקרא גם thundering herd / dogpile).", "arch-caching"],
  ["Hit ratio", "Fraction of cache lookups served from the cache: hits / (hits + misses). Small changes at the top end change backend load dramatically.", "החלק של בקשות ה-cache שנענו מה-cache: hits / (hits + misses). שינויים קטנים בקצה העליון משנים דרמטית את העומס על ה-backend.", "arch-caching"],
  ["Circuit breaker", "Wrapper that stops calling a failing dependency (Open), fails fast, and periodically probes recovery (Half-Open) before resuming (Closed).", "עטיפה שמפסיקה לקרוא ל-dependency שנכשל (Open), נכשלת מהר, ובודקת מדי פעם התאוששות (Half-Open) לפני חזרה לשגרה (Closed).", "arch-resilience"],
  ["Exponential backoff with jitter", "Retry delays that double each attempt (capped) and are randomized, so clients don't retry in synchronized waves.", "זמני המתנה ל-retry שמוכפלים בכל ניסיון (עם תקרה) ומוגרלים, כדי שלקוחות לא ינסו שוב בגלים מסונכרנים.", "arch-resilience"],
  ["Bulkhead", "Isolating resources (thread pools, connection pools, clusters) per dependency or tenant so one failure can't exhaust everything.", "בידוד משאבים (thread pools, connection pools, clusters) לכל dependency או tenant כך שכשל אחד לא ירוקן את הכול.", "arch-resilience"],
  ["Token bucket", "Rate-limiting algorithm: a bucket of capacity B refills at R tokens/s; each request spends a token or is rejected (429).", "אלגוריתם rate limiting: דלי בקיבולת B מתמלא בקצב R tokens לשנייה; כל בקשה מוציאה token או נדחית (429).", "arch-resilience"],
  ["Idempotency key", "A client-generated unique key sent with a request so the server can recognize retries and return the original result instead of repeating the action.", "מפתח ייחודי שהלקוח מייצר ושולח עם הבקשה, כך שהשרת מזהה retries ומחזיר את התוצאה המקורית במקום לבצע שוב.", "arch-resilience"],
  ["Scale cube", "Three scaling axes: X = clone behind a load balancer, Y = split by function (services), Z = split by data (sharding/cells).", "שלושה צירי scaling: X = שכפול מאחורי load balancer, Y = פיצול לפי פונקציה (שירותים), Z = פיצול לפי דאטה (sharding/cells).", "arch-scaling"],
  ["Event sourcing", "Storing state as an append-only sequence of events and deriving current state by replaying them.", "שמירת state כרצף append-only של events וגזירת המצב הנוכחי ע\"י replay שלהם.", "arch-event-driven"],
  ["CQRS", "Command Query Responsibility Segregation — separate models for writes (commands) and reads (queries), with read models often eventually consistent.", "Command Query Responsibility Segregation — מודלים נפרדים לכתיבות (commands) ולקריאות (queries), כשמודלי הקריאה בדרך כלל eventually consistent.", "arch-event-driven"],
  ["Saga", "A long-running business transaction made of local transactions, with compensating actions to undo completed steps on failure.", "טרנזקציה עסקית ארוכה שבנויה מטרנזקציות מקומיות, עם פעולות מפצות לביטול שלבים שהושלמו במקרה של כשלון.", "arch-event-driven"],
  ["Transactional outbox", "Writing outgoing events to an outbox table in the same DB transaction as the business change, then relaying them to the broker.", "כתיבת events יוצאים לטבלת outbox באותה טרנזקציה של השינוי העסקי, ואז העברתם ל-broker.", "arch-event-driven"],
  ["Eventual consistency", "Guarantee that, absent new updates, all copies converge to the same value — but reads may be stale for a while.", "הבטחה שבהיעדר עדכונים חדשים כל העותקים יתכנסו לאותו ערך — אבל קריאות עלולות להיות לא עדכניות לזמן מה.", "arch-event-driven"]
].forEach(([term, en, he, lesson]) =>
  INFRA.glossary.push({ term, track: "architecture", def: { en, he }, lesson })
);
