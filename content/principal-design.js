window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };

/* Principal Engineer Playbook — part 1: thinking, requirements, sizing, network, tests, validation, observability, capstone */

INFRA.lessons.push({
  id: "pr-architect-questions",
  track: "principal",
  order: 1,
  icon: "❓",
  level: 3,
  minutes: 18,
  title: { en: "The Questions a Principal Asks Before Drawing a Box", he: "השאלות ש-Principal שואל לפני שמציירים קופסה אחת" },
  tldr: {
    en: "Architecture starts with questions, not boxes: who uses it, how much, how fast, how correct, how available, what it may cost — and, just as important, what we are explicitly NOT building.",
    he: "ארכיטקטורה מתחילה בשאלות, לא בקופסאות: מי משתמש, כמה, כמה מהר, כמה נכון, כמה זמין, כמה מותר לזה לעלות — ולא פחות חשוב, מה אנחנו במפורש לא בונים."
  },
  intro: {
    en: `<p>A ticket arrives with one line in it: "Build us a notification service." Two good engineers read it. One comes back with a cron job, the other with Kafka and four new services. Both could be right, because each engineer quietly answered questions that nobody had asked.</p>
<p>In this lesson we'll go through them in order: what the system does, which numbers it must meet, what we are deliberately leaving out, and which decisions we can't take back. At the end there is a checklist of 15 questions, and we'll use it on that one-line ticket.</p>`,
    he: `<p>מגיע טיקט עם שורה אחת: "תבנו לנו notification service." שני מהנדסים טובים קוראים אותו. אחד חוזר עם cron job, והשני עם Kafka וארבעה שירותים חדשים. שניהם יכולים לצדוק, כי כל מהנדס ענה בשקט על שאלות שאף אחד לא שאל.</p>
<p>בשיעור הזה נעבור עליהן לפי הסדר: מה המערכת עושה, באילו מספרים היא צריכה לעמוד, מה אנחנו משאירים בחוץ בכוונה, ואילו החלטות אי אפשר לקחת בחזרה. בסוף יש צ'קליסט של 15 שאלות, ונפעיל אותו על הטיקט הזה בדיוק.</p>`
  },
  analogy: {
    en: "A good architect of houses doesn't start by drawing walls. They ask: how many people live here, do you work from home, are you planning kids, what's the budget, is this a flood zone, do you want to sell in 5 years? Two families asking for 'a house' can need a studio apartment or a 6-bedroom villa. Software is the same: 'build a notification service' could mean 100 emails a day or 2 billion pushes — and the right design differs by orders of magnitude.",
    he: "אדריכל טוב לא מתחיל לצייר קירות. הוא שואל: כמה אנשים יגורו פה, אתם עובדים מהבית, מתכננים ילדים, מה התקציב, זה אזור הצפות, אתם רוצים למכור בעוד 5 שנים? שתי משפחות שמבקשות 'בית' יכולות להצטרך דירת סטודיו או וילה עם 6 חדרים. בתוכנה זה אותו דבר: 'תבנה notification service' יכול להיות 100 מיילים ביום או 2 מיליארד pushes — והתכנון הנכון שונה בסדרי גודל."
  },
  sections: [
    {
      h: { en: "Who uses it, and for what?", he: "מי משתמש בזה, ובשביל מה?" },
      body: {
        en: `<p>Start with the <strong>actors</strong> (whoever or whatever calls the system) and the <strong>use cases</strong>. Write each flow as one sentence that somebody could test: "A <em>customer</em> places an order and receives a confirmation within 2 seconds." Then ask the uncomfortable questions:</p>
<ul>
<li><strong>Who are the users?</strong> They may be end users, internal operators, other services, partners who use an API, or batch jobs. Each one is a different entry point, with its own auth, rate limits and SLOs.</li>
<li><strong>What are the 3 most important flows?</strong> Not 30. You design for the top 3, and the rest only have to avoid breaking them.</li>
<li><strong>What's the read/write ratio?</strong> A feed is 100:1 in favour of reads, and a metrics ingester is 1:100.This alone decides caching, replicas and the storage engine.</li>
<li><strong>What's the data?</strong> Ask about its shape (relational, documents, blobs, time series), the size of one item, how long it lives, who owns it, and whether it can be deleted when GDPR requires it.</li>
<li><strong>What already exists?</strong> There may already be auth, Postgres, Kafka and an on-call team. Reusing boring infrastructure beats introducing something new and shiny.</li>
<li><strong>What are the integrations?</strong> A payment provider, an email or SMS vendor, a legacy ERP and partner webhooks are each a contract to respect, and each one is also a way to fail.</li>
</ul>
<blockquote>💡 Real world: At Amazon, many teams start with a "PR/FAQ": the press release of the finished product, together with the questions a customer would ask. If you can't write the press release, you don't understand the functional requirements yet.</blockquote>
<p>Two systems that do the same thing can still need completely different designs. The difference is in the numbers.</p>`,
        he: `<p>מתחילים ב-<strong>actors</strong> (מי או מה שקורא למערכת) וב-<strong>use cases</strong>. כתוב כל זרימה במשפט אחד שאפשר לבדוק: "<em>לקוח</em> מבצע הזמנה ומקבל אישור תוך 2 שניות." אחר כך שאל את השאלות הלא נוחות:</p>
<ul>
<li><strong>מי המשתמשים?</strong> אלה יכולים להיות משתמשי קצה, אופרטורים פנימיים, שירותים אחרים, שותפים שמשתמשים ב-API, או batch jobs. כל אחד מהם הוא נקודת כניסה אחרת, עם auth, rate limits ו-SLOs משלו.</li>
<li><strong>מהן 3 הזרימות הכי חשובות?</strong> לא 30. מתכננים בשביל 3 הראשונות, והשאר רק צריכות לא לשבור אותן.</li>
<li><strong>מה היחס בין קריאות לכתיבות?</strong> ב-feed היחס הוא 100:1 לטובת הקריאות, ובמערכת שקולטת metrics הוא 1:100. התשובה הזאת לבדה כבר מכריעה הרבה לגבי caching, replicas ומנוע האחסון.</li>
<li><strong>מה הדאטה?</strong> שאל על הצורה שלו (רלציוני, documents, blobs, time series), על הגודל של פריט אחד, כמה זמן הוא חי, מי הבעלים שלו, ואם אפשר למחוק אותו כש-GDPR דורש.</li>
<li><strong>מה כבר קיים?</strong> אולי כבר יש auth, Postgres, Kafka וצוות on-call. שימוש חוזר בתשתית משעממת עדיף על להכניס משהו חדש ונוצץ.</li>
<li><strong>מה האינטגרציות?</strong> ספק תשלומים, ספק מייל או SMS, מערכת ERP ישנה ו-webhooks של שותפים: כל אחד מהם הוא חוזה שצריך לכבד, וגם עוד דרך להיכשל.</li>
</ul>
<blockquote>💡 מהשטח: ב-Amazon הרבה צוותים מתחילים ב-"PR/FAQ": ההודעה לעיתונות על המוצר הגמור, יחד עם השאלות שלקוח היה שואל. אם אתה לא מצליח לכתוב את ההודעה לעיתונות, עוד לא הבנת את הדרישות הפונקציונליות.</blockquote>
<p>שתי מערכות שעושות את אותו הדבר עדיין יכולות להצטרך תכנונים שונים לגמרי. ההבדל נמצא במספרים.</p>`
      }
    },
    {
      h: { en: "The numbers that shape everything", he: "המספרים שמעצבים הכול" },
      body: {
        en: `<p>Requirements such as speed, availability and cost are called <strong>non-functional requirements</strong>, or NFRs, and they decide most of the architecture. The rule is simple: always leave the room with a <strong>number</strong>, never with an adjective such as "fast", "scalable" or "secure".Here are the questions, with useful answers:</p>
<table>
<tr><th>NFR</th><th>Question to ask</th><th>Example answer</th></tr>
<tr><td>Scale</td><td>DAU, peak QPS, growth in 12/36 months?</td><td>2M DAU, 3k QPS peak, x3 in 2 years</td></tr>
<tr><td>Latency</td><td>p50 / p99 for which call, measured where?</td><td>p99 &lt; 300 ms at the LB for GET /feed</td></tr>
<tr><td>Availability</td><td>What SLO? What's the cost of 1 hour down?</td><td>99.95% (~22 min/month); 1h = $40k</td></tr>
<tr><td>Durability</td><td>Can we ever lose acknowledged data?</td><td>Orders: never (RPO 0). Analytics: 1h ok</td></tr>
<tr><td>Consistency</td><td>Must a read see the latest write? Where?</td><td>Balance: strong. Like counter: eventual</td></tr>
<tr><td>Security / compliance</td><td>PII? PCI? HIPAA? SOC2? Who may see what?</td><td>PII + PCI scope only in payments service</td></tr>
<tr><td>Data residency</td><td>Must data stay in a country/region?</td><td>EU users' data stays in eu-west-1</td></tr>
<tr><td>Cost</td><td>Monthly budget? Cost per request/user?</td><td>&lt; $25k/month, &lt; $0.01 per order</td></tr>
<tr><td>Operability</td><td>Who is on-call? What's their skill set?</td><td>4 backend devs, no dedicated SRE</td></tr>
</table>
<p>Every answer in the right column can be tested, and every one rules out some designs.</p>
<p>Two more NFRs hide in plain sight. One is <strong>time-to-market</strong>: a 6-week deadline kills any design that needs a new database. The other is <strong>team size</strong>: 5 engineers can't operate 30 microservices. Conway's law says a system ends up looking like the organization that builds it, and it will punish you if you ignore it.</p>
<blockquote>⚠️ Production tip: People say "99.99%" casually. Translate it immediately: it is 4.3 minutes of downtime per month, which means no manual failover, multi-AZ everything and zero-downtime deploys. Then ask: "Are you willing to pay ~3x for that last nine?" Most stakeholders move down to 99.9% on the spot.</blockquote>
<p>With numbers on the table, everybody starts adding wishes. That is the moment to decide what you won't do.</p>`,
        he: `<p>דרישות כמו מהירות, זמינות ועלות נקראות <strong>דרישות לא-פונקציונליות</strong>, או NFRs, והן קובעות את רוב הארכיטקטורה. הכלל פשוט: תמיד צא מהחדר עם <strong>מספר</strong>, אף פעם לא עם תואר כמו "מהיר", "scalable" או "מאובטח".אלה השאלות, עם תשובות שימושיות:</p>
<table>
<tr><th>NFR</th><th>שאלה לשאול</th><th>תשובה לדוגמה</th></tr>
<tr><td>סקייל</td><td>DAU, QPS בשיא, צמיחה ב-12/36 חודשים?</td><td>2M DAU, 3k QPS בשיא, x3 בשנתיים</td></tr>
<tr><td>Latency</td><td>p50 / p99 לאיזו קריאה, נמדד איפה?</td><td>p99 &lt; 300 ms ב-LB עבור GET /feed</td></tr>
<tr><td>זמינות</td><td>איזה SLO? כמה עולה שעת השבתה?</td><td>99.95% (~22 דק' בחודש); שעה = $40k</td></tr>
<tr><td>Durability</td><td>מותר אי פעם לאבד דאטה שאושר?</td><td>הזמנות: אף פעם (RPO 0). אנליטיקס: שעה בסדר</td></tr>
<tr><td>עקביות</td><td>קריאה חייבת לראות את הכתיבה האחרונה? איפה?</td><td>יתרה: strong. מונה לייקים: eventual</td></tr>
<tr><td>אבטחה / רגולציה</td><td>PII? PCI? HIPAA? SOC2? מי רשאי לראות מה?</td><td>PII + PCI רק בשירות התשלומים</td></tr>
<tr><td>Data residency</td><td>הדאטה חייב להישאר במדינה/אזור?</td><td>דאטה של משתמשי EU נשאר ב-eu-west-1</td></tr>
<tr><td>עלות</td><td>תקציב חודשי? עלות לבקשה/משתמש?</td><td>&lt; $25k לחודש, &lt; $0.01 להזמנה</td></tr>
<tr><td>תפעול</td><td>מי ב-on-call? מה הסקילים שלהם?</td><td>4 מפתחי backend, אין SRE ייעודי</td></tr>
</table>
<p>כל תשובה בעמודה האחרונה ניתנת לבדיקה, וכל אחת פוסלת חלק מהתכנונים.</p>
<p>יש עוד שתי NFRs שמסתתרות מול העיניים. אחת היא <strong>time-to-market</strong>: דדליין של 6 שבועות הורג כל תכנון שדורש database חדש. השנייה היא <strong>גודל הצוות</strong>: 5 מהנדסים לא יכולים לתפעל 30 microservices. חוק Conway אומר שהמערכת נראית בסוף כמו הארגון שבונה אותה, ומי שמתעלם ממנו משלם על זה.</p>
<blockquote>⚠️ טיפ לפרודקשן: אנשים זורקים "99.99%" בקלות. תרגם את זה מיד: מדובר ב-4.3 דקות השבתה בחודש, כלומר אין failover ידני, הכול multi-AZ, וכל deploy הוא בלי downtime. אחר כך שאל: "אתם מוכנים לשלם בערך פי 3 על התשעה האחרונה?" רוב בעלי העניין יורדים ל-99.9% במקום.</blockquote>
<p>ברגע שיש מספרים על השולחן, כולם מתחילים להוסיף משאלות. זה הרגע להחליט מה לא תעשה.</p>`
      }
    },
    {
      h: { en: "What are we not building?", he: "מה אנחנו לא בונים?" },
      body: {
        en: `<p>The most powerful section of a design doc is <strong>Non-goals</strong>. It lists reasonable things that a reader might expect, and that you are deliberately not doing. It stops scope creep, ends arguments early, and tells reviewers what not to criticize:</p>
<pre>## Goals
- Customers can place an order and get a confirmation in &lt; 2 s (p99).
- No acknowledged order is ever lost (RPO = 0 for orders).
- Support 3k orders/min at peak (Black Friday x5 of normal).

## Non-goals
- Multi-currency pricing (v2, Q3).            &lt;- reasonable, but not now
- Active-active multi-region (single region, multi-AZ is enough for 99.95%).
- Replacing the legacy invoicing system (we integrate via its existing API).
- Real-time analytics dashboards (nightly export to the warehouse is fine).</pre>
<p>Notice that none of the non-goals is silly. Each one is a good idea that somebody will ask for, and the line only says "not now".</p>
<p>For the features that stay inside, <strong>MoSCoW</strong> gives a simple order of priority:</p>
<ul>
<li><strong>Must</strong>: without it the launch is pointless or illegal (checkout, payment, an audit log for PCI).</li>
<li><strong>Should</strong>: it is important and painful to skip, but there is a workaround (cancelling an order through a support ticket).</li>
<li><strong>Could</strong>: a nice-to-have, which ships only if it's cheap (saved carts, dark mode).</li>
<li><strong>Won't (this time)</strong>: explicitly out, so it becomes a non-goal.</li>
</ul>
<p>How do you tell an <em>important</em> feature from a <em>nice-to-have</em>? Ask: "If we launch without it, what breaks, who complains, and how much does it cost?" If the answer is "a few people are mildly annoyed", it's a nice-to-have.</p>
<p>Then ask a second question: "Is it hard to add later?" The data model, IDs, auth, multi-tenancy and audit trails are all hard to retrofit, so they move up the list even when no user asks for them.</p>
<blockquote>💡 Real world: Many principals use a rule of thumb that the "Must" items should be ≤ 60% of the estimated effort. If everything is a Must, nothing is, and the deadline will choose for you in the worst possible way.</blockquote>
<p>So some decisions are much more expensive to change than others, and they deserve different treatment.</p>`,
        he: `<p>הסעיף הכי חזק ב-design doc הוא <strong>Non-goals</strong>. יש בו רשימה של דברים סבירים שקורא יכול לצפות להם, ושאתה בכוונה לא עושה. הוא עוצר זחילת scope, סוגר ויכוחים מוקדם, ואומר ל-reviewers על מה לא להעיר. למשל:</p>
<pre>## Goals
- Customers can place an order and get a confirmation in &lt; 2 s (p99).
- No acknowledged order is ever lost (RPO = 0 for orders).
- Support 3k orders/min at peak (Black Friday x5 of normal).

## Non-goals
- Multi-currency pricing (v2, Q3).            &lt;- reasonable, but not now
- Active-active multi-region (single region, multi-AZ is enough for 99.95%).
- Replacing the legacy invoicing system (we integrate via its existing API).
- Real-time analytics dashboards (nightly export to the warehouse is fine).</pre>
<p>שים לב שאף אחד מה-non-goals לא טיפשי. כל אחד מהם הוא רעיון טוב שמישהו עוד יבקש, והשורה רק אומרת "לא עכשיו".</p>
<p>לפיצ'רים שנשארים בפנים, <strong>MoSCoW</strong> נותן סדר עדיפויות פשוט:</p>
<ul>
<li><strong>Must</strong>: בלעדיו ההשקה חסרת טעם או לא חוקית (checkout, תשלום, audit log בשביל PCI).</li>
<li><strong>Should</strong>: חשוב וכואב לוותר עליו, אבל יש workaround (ביטול הזמנה דרך פנייה לתמיכה).</li>
<li><strong>Could</strong>: פיצ'ר מסוג nice-to-have, שיוצא רק אם הוא זול (עגלות שמורות, dark mode).</li>
<li><strong>Won't (הפעם)</strong>: בחוץ במפורש, ולכן הופך ל-non-goal.</li>
</ul>
<p>איך מבדילים בין פיצ'ר <em>חשוב</em> לבין <em>nice-to-have</em>? שאל: "אם נשיק בלי זה, מה נשבר, מי מתלונן, וכמה זה עולה?" אם התשובה היא "כמה אנשים קצת מתעצבנים", זה nice-to-have.</p>
<p>אחר כך שאל שאלה שנייה: "קשה להוסיף את זה בהמשך?" מודל הדאטה, IDs, auth, multi-tenancy ו-audit trails קשים להוספה בדיעבד, ולכן הם עולים ברשימה גם כשאף משתמש לא ביקש אותם.</p>
<blockquote>💡 מהשטח: הרבה principals עובדים לפי כלל אצבע שלפיו פריטי ה-Must צריכים להיות ≤ 60% מהמאמץ המוערך. אם הכול Must, אז כלום לא Must, והדדליין יבחר בשבילך בדרך הכי גרועה.</blockquote>
<p>כלומר, יש החלטות שהרבה יותר יקר לשנות מאחרות, ומגיע להן יחס אחר.</p>`
      }
    },
    {
      h: { en: "Which decisions can't we take back?", he: "אילו החלטות אי אפשר לקחת בחזרה?" },
      body: {
        en: `<p>Jeff Bezos describes decisions as doors. A <strong>two-way door</strong> is a decision you can reverse cheaply, such as a library inside one service, a cache TTL or an instance type. Decide fast, or delegate it.</p>
<p>A <strong>one-way door</strong> is expensive or impossible to reverse. The primary database, the public API contract, the ID format, the tenancy model, the cloud provider and the event schemas that other teams consume are all like that. Here you slow down, write the decision down, and get a review. Some examples:</p>
<table>
<tr><th>Usually one-way</th><th>Usually two-way</th></tr>
<tr><td>Public API shape &amp; auth model</td><td>Internal function signatures</td></tr>
<tr><td>Primary data store &amp; partition key</td><td>Cache technology</td></tr>
<tr><td>ID format (UUIDv7 vs int), tenancy model</td><td>Log format, dashboard layout</td></tr>
<tr><td>Event schemas consumed by other teams</td><td>Instance sizes, autoscaling thresholds</td></tr>
<tr><td>Data residency / region choice</td><td>CI pipeline steps</td></tr>
</table>
<p>The pattern is simple: once other people or stored data depend on a choice, the door closes behind you.</p>
<p>Then be pessimistic, and go over the design with the <strong>failure questions</strong>:</p>
<ul>
<li>What happens when each dependency is slow? Not down, just slow.</li>
<li>What happens at 10x the traffic? And at 0.1x, are we paying for idle machines?</li>
<li>What happens if a message is delivered twice, out of order, or never?</li>
<li>What happens if an AZ or a region disappears, or the DB fails over in the middle of a transaction?</li>
<li>What happens when a bad deploy goes out at 3 a.m.? Who notices, how fast, and how do we roll back?</li>
<li>What happens when the main engineer leaves? Is the system documented and boring enough for somebody else?</li>
</ul>
<blockquote>⚠️ Production tip: Before the design is approved, ask "who gets paged, and what will they see?" If the answer is "uh, the dev team, and logs maybe", the design is not done.</blockquote>
<p>That's a lot to keep in your head, so let's put it all on one page.</p>`,
        he: `<p>Jeff Bezos מתאר החלטות כדלתות. <strong>דלת דו-כיוונית</strong> היא החלטה שאפשר להפוך בזול, כמו ספרייה בתוך service אחד, TTL של cache או סוג instance. החלט מהר, או האצל אותה למישהו אחר.</p>
<p><strong>דלת חד-כיוונית</strong> היא החלטה שיקר או בלתי אפשרי להפוך. כאלה הם ה-database הראשי, חוזה ה-API הציבורי, פורמט ה-ID, מודל ה-tenancy, ספק הענן, וה-schemas של events שצוותים אחרים צורכים. כאן מאטים, כותבים את ההחלטה ומבקשים review. כמה דוגמאות:</p>
<table>
<tr><th>בדרך כלל חד-כיוונית</th><th>בדרך כלל דו-כיוונית</th></tr>
<tr><td>צורת ה-API הציבורי ומודל ה-auth</td><td>חתימות של פונקציות פנימיות</td></tr>
<tr><td>Data store ראשי ו-partition key</td><td>טכנולוגיית ה-cache</td></tr>
<tr><td>פורמט ID (UUIDv7 מול int), מודל tenancy</td><td>פורמט לוגים, layout של דשבורד</td></tr>
<tr><td>Schemas של events שצוותים אחרים צורכים</td><td>גדלי instances, ספי autoscaling</td></tr>
<tr><td>Data residency / בחירת region</td><td>שלבים ב-CI pipeline</td></tr>
</table>
<p>הדפוס פשוט: ברגע שאנשים אחרים או דאטה שמור תלויים בבחירה, הדלת נסגרת מאחוריך.</p>
<p>אחר כך תהיה פסימי, ועבור על התכנון עם <strong>שאלות הכישלון</strong>:</p>
<ul>
<li>מה קורה כשכל dependency איטי? לא נפל, רק איטי.</li>
<li>מה קורה כשהתנועה גדלה פי 10 (x10)? וכשהיא יורדת ל-x0.1, אנחנו משלמים על מכונות שעומדות idle?</li>
<li>מה קורה אם הודעה נמסרת פעמיים, לא לפי הסדר, או אף פעם?</li>
<li>מה קורה אם AZ או region נעלם, או אם ה-DB עושה failover באמצע טרנזקציה?</li>
<li>מה קורה כש-deploy רע יוצא ב-3 בלילה? מי שם לב, כמה מהר, ואיך עושים rollback?</li>
<li>מה קורה כשהמהנדס המרכזי עוזב? האם המערכת מתועדת ומשעממת מספיק בשביל מישהו אחר?</li>
</ul>
<blockquote>⚠️ טיפ לפרודקשן: לפני שהתכנון מאושר, שאל "מי מקבל page, ומה הוא יראה?" אם התשובה היא "אה, צוות הפיתוח, ואולי לוגים", התכנון עוד לא גמור.</blockquote>
<p>אלה הרבה שאלות להחזיק בראש, אז בוא נרכז הכול בעמוד אחד.</p>`
      }
    },
    {
      h: { en: "The checklist, and back to the one-line ticket", he: "הצ'קליסט, ובחזרה לטיקט של שורה אחת" },
      body: {
        en: `<p>Print this table, or paste it at the top of your next design doc. A row you can't fill is a question to ask, not a line to delete.</p>
<table>
<tr><th>#</th><th>Area</th><th>Must-answer question</th></tr>
<tr><td>1</td><td>Problem</td><td>What problem, for whom, and how do we measure success?</td></tr>
<tr><td>2</td><td>Actors</td><td>Who/what calls us? Who do we call?</td></tr>
<tr><td>3</td><td>Top flows</td><td>The 3 critical flows, each in one sentence</td></tr>
<tr><td>4</td><td>Scale</td><td>DAU, avg &amp; peak QPS, data growth/year, 3-year horizon</td></tr>
<tr><td>5</td><td>Latency</td><td>p50/p99 per critical call</td></tr>
<tr><td>6</td><td>Availability</td><td>SLO, cost of downtime, maintenance windows allowed?</td></tr>
<tr><td>7</td><td>Data</td><td>Shape, size, retention, RPO/RTO, consistency needs</td></tr>
<tr><td>8</td><td>Security</td><td>PII/PCI, authn/authz, tenancy, encryption, audit</td></tr>
<tr><td>9</td><td>Compliance</td><td>Residency, GDPR delete, SOC2/ISO evidence</td></tr>
<tr><td>10</td><td>Constraints</td><td>Deadline, team, budget, mandated stack</td></tr>
<tr><td>11</td><td>Integrations</td><td>3rd parties, their SLAs, limits, sandboxes</td></tr>
<tr><td>12</td><td>Failure</td><td>Slow deps, duplicates, AZ loss, bad deploy, 10x spike</td></tr>
<tr><td>13</td><td>Operations</td><td>On-call owner, runbooks, dashboards, alerts</td></tr>
<tr><td>14</td><td>Scope</td><td>Goals, non-goals, MoSCoW</td></tr>
<tr><td>15</td><td>Doors</td><td>Which decisions are one-way?</td></tr>
</table>
<p>Now back to the ticket, "Build us a notification service." Five of these questions are enough to flip the design:</p>
<ul>
<li><strong>How many?</strong> With 500 notifications a day, a cron job and a call to SendGrid will do. With 50M a day you need a queue, fan-out workers and rate limiting per provider.</li>
<li><strong>Which channels?</strong> Email alone needs nothing special. Email, SMS and push together need a layer that hides the differences between the providers.</li>
<li><strong>How fast?</strong> OTP codes must arrive in &lt; 10 s, while marketing digests can wait for hours. That means two queues with different priorities.</li>
<li><strong>Are duplicates OK?</strong> Getting "your order shipped" twice is annoying. Paying twice for the same SMS costs money, so you need idempotency keys.</li>
<li><strong>Preferences, quiet hours and unsubscribe?</strong> This one is a legal requirement (CAN-SPAM, GDPR), so it is a Must.</li>
</ul>
<p>Both engineers from the beginning could have been right. The first answered the ticket for 500 messages a day and the second for 50M, and one question would have told them which system they were building.</p>
<blockquote>💡 What to remember: ask who, how much, how fast, how correct, how available and at what cost, and then write down what you are not doing. Prefer numbers to adjectives, and slow down in front of one-way doors.</blockquote>
<p>The next step is to turn the answers into servers and money. Continue to <a href="#/lesson/pr-sizing">sizing a system on a napkin</a>.To see how the answers become a document, read about <a href="#/lesson/staff-design-docs">design docs</a>.</p>`,
        he: `<p>הדפס את הטבלה הזאת, או הדבק אותה בראש ה-design doc הבא שלך. שורה שאתה לא יודע למלא היא שאלה שצריך לשאול, לא שורה שצריך למחוק.</p>
<table>
<tr><th>#</th><th>תחום</th><th>שאלה שחייבים לענות עליה</th></tr>
<tr><td>1</td><td>הבעיה</td><td>איזו בעיה, למי, ואיך מודדים הצלחה?</td></tr>
<tr><td>2</td><td>Actors</td><td>מי/מה קורא לנו? למי אנחנו קוראים?</td></tr>
<tr><td>3</td><td>זרימות מרכזיות</td><td>3 הזרימות הקריטיות, כל אחת במשפט</td></tr>
<tr><td>4</td><td>סקייל</td><td>DAU, QPS ממוצע ובשיא, צמיחת דאטה בשנה, אופק 3 שנים</td></tr>
<tr><td>5</td><td>Latency</td><td>p50/p99 לכל קריאה קריטית</td></tr>
<tr><td>6</td><td>זמינות</td><td>SLO, עלות השבתה, חלונות תחזוקה מותרים?</td></tr>
<tr><td>7</td><td>דאטה</td><td>צורה, גודל, retention, RPO/RTO, צרכי עקביות</td></tr>
<tr><td>8</td><td>אבטחה</td><td>PII/PCI, authn/authz, tenancy, הצפנה, audit</td></tr>
<tr><td>9</td><td>רגולציה</td><td>Residency, מחיקה לפי GDPR, ראיות ל-SOC2/ISO</td></tr>
<tr><td>10</td><td>אילוצים</td><td>דדליין, צוות, תקציב, stack מחייב</td></tr>
<tr><td>11</td><td>אינטגרציות</td><td>צד שלישי, ה-SLAs שלהם, limits, sandboxes</td></tr>
<tr><td>12</td><td>כישלון</td><td>Deps איטיים, כפילויות, אובדן AZ, deploy רע, קפיצה של x10</td></tr>
<tr><td>13</td><td>תפעול</td><td>בעלים של on-call, runbooks, דשבורדים, התראות</td></tr>
<tr><td>14</td><td>Scope</td><td>Goals, non-goals, MoSCoW</td></tr>
<tr><td>15</td><td>דלתות</td><td>אילו החלטות הן חד-כיווניות?</td></tr>
</table>
<p>עכשיו נחזור לטיקט מהפתיחה, "תבנו לנו notification service." חמש מהשאלות האלה מספיקות כדי להפוך את התכנון:</p>
<ul>
<li><strong>כמה הודעות?</strong> עם 500 הודעות ביום מספיקים cron job וקריאה ל-SendGrid. עם 50M ביום צריך תור, workers שעושים fan-out, ו-rate limiting לכל ספק.</li>
<li><strong>אילו ערוצים?</strong> מייל לבדו לא דורש משהו מיוחד. מייל, SMS ו-push ביחד דורשים שכבה שמסתירה את ההבדלים בין הספקים.</li>
<li><strong>כמה מהר?</strong> קודי OTP חייבים להגיע תוך &lt; 10 שניות, וסיכומי שיווק יכולים לחכות שעות. לכן צריך שני תורים עם עדיפויות שונות.</li>
<li><strong>כפילויות בסדר?</strong> לקבל "ההזמנה נשלחה" פעמיים זה מעצבן. לשלם פעמיים על אותו SMS זה כסף, ולכן צריך idempotency keys.</li>
<li><strong>העדפות, שעות שקט והסרה מרשימה?</strong> זו דרישה חוקית (CAN-SPAM, GDPR), ולכן היא Must.</li>
</ul>
<p>שני המהנדסים מההתחלה יכלו להיות צודקים. הראשון ענה על הטיקט בשביל 500 הודעות ביום והשני בשביל 50M, ושאלה אחת הייתה מגלה להם איזו מערכת הם בונים.</p>
<blockquote>💡 מה לזכור: שאל מי, כמה, כמה מהר, כמה נכון, כמה זמין ובאיזו עלות, ואז כתוב מה אתה לא עושה. העדף מספרים על תארים, והאט מול דלתות חד-כיווניות.</blockquote>
<p>השלב הבא הוא להפוך את התשובות לשרתים ולכסף. המשך אל <a href="#/lesson/pr-sizing">sizing על מפית</a>.כדי לראות איך התשובות הופכות למסמך, קרא על <a href="#/lesson/staff-design-docs">design docs</a>.</p>`
      }
    }
  ],
  diagram: `   vague ask: "build X"
          |
          v
 +------------------+     +------------------------+
 | FUNCTIONAL       |     | NON-FUNCTIONAL (numbers)|
 | actors, top-3    |     | QPS, p99, SLO, RPO/RTO, |
 | flows, data,     |     | consistency, security,  |
 | integrations     |     | cost, residency, team   |
 +--------+---------+     +-----------+------------+
          \\                         /
           v                       v
        +------------------------------+
        | SCOPE: goals / NON-goals     |
        | MoSCoW: Must Should Could Won't|
        +--------------+---------------+
                       v
        +------------------------------+
        | DOORS: one-way? slow down    |
        | FAILURE: slow dep, dupes,    |
        | AZ loss, 10x, bad deploy     |
        +--------------+---------------+
                       v
                 now draw boxes`,
  handsOn: [
    { cmd: "printf '## Goals\\n- \\n\\n## Non-goals\\n- \\n\\n## NFRs\\n| NFR | Target |\\n|---|---|\\n| p99 latency | |\\n| SLO | |\\n| RPO/RTO | |\\n' > design-scope.md", what: { en: "Create a scope skeleton for your current project and fill in at least 3 non-goals. If you can't name any, the scope isn't understood yet.", he: "צור שלד scope לפרויקט הנוכחי שלך ומלא לפחות 3 non-goals. אם אתה לא מצליח לחשוב על אף אחד — עוד לא הבנת את ה-scope." } },
    { cmd: "python -c \"slo=0.9995; print(round((1-slo)*30*24*60,1),'min/month')\"", what: { en: "Translate any availability target into minutes of downtime per month before you agree to it (99.95% = 21.6 min).", he: "תרגם כל יעד זמינות לדקות השבתה בחודש לפני שאתה מסכים לו (99.95% = 21.6 דקות)." } },
    { cmd: "grep -iE 'fast|scalable|secure|real-?time|robust' design-doc.md", what: { en: "Hunt adjectives in a design doc. Every hit should be replaced by a number (ms, QPS, SLO, RPO).", he: "חפש תארים ב-design doc. כל התאמה צריכה להיות מוחלפת במספר (ms, QPS, SLO, RPO)." } }
  ],
  mnemonic: {
    en: "\"Who, How much, How fast, How right, How up, How much $ — and What NOT.\" Numbers over adjectives; non-goals over wishlists.",
    he: "\"מי, כמה, כמה מהר, כמה נכון, כמה זמין, כמה $ — ומה לא.\" מספרים במקום תארים; non-goals במקום רשימת משאלות."
  },
  pitfalls: [
    { en: "Jumping to technology ('let's use Kafka') before knowing volumes and consistency needs — you end up defending a tool instead of solving a problem.", he: "לקפוץ לטכנולוגיה ('בואו נשים Kafka') לפני שיודעים נפחים וצרכי עקביות — בסוף מגינים על כלי במקום לפתור בעיה." },
    { en: "Accepting adjectives as requirements. 'Fast' and 'highly available' are not testable; p99 &lt; 300 ms and 99.95% are.", he: "לקבל תארים כדרישות. 'מהיר' ו-'זמין מאוד' לא ניתנים לבדיקה; p99 &lt; 300 ms ו-99.95% כן." },
    { en: "No non-goals section — every reviewer adds 'what about multi-region?' and scope silently doubles.", he: "אין סעיף non-goals — כל reviewer מוסיף 'ומה עם multi-region?' וה-scope מוכפל בשקט." },
    { en: "Treating one-way doors (public API, partition key, ID format) as casually as two-way ones.", he: "להתייחס לדלתות חד-כיווניות (API ציבורי, partition key, פורמט ID) באותה קלות כמו לדו-כיווניות." }
  ],
  interview: [
    { q: { en: "The interviewer says 'Design a URL shortener.' What do you do in the first 5 minutes?", he: "המראיין אומר 'תתכנן URL shortener'. מה עושים ב-5 הדקות הראשונות?" },
      a: { en: "Clarify: users and flows (create, redirect, analytics?, custom aliases?, expiry?), scale (new URLs/day, redirects/day → read/write ratio ~100:1), latency for redirect (p99 &lt; 50 ms), availability (redirects are critical, creation less), consistency (a new link must work immediately for its creator), retention, abuse/security (malware links, rate limits). State non-goals out loud (no user accounts UI, no real-time analytics). Then estimate and only then draw.", he: "מבהירים: משתמשים וזרימות (יצירה, redirect, אנליטיקס?, aliases מותאמים?, תפוגה?), סקייל (URLs חדשים ביום, redirects ביום ← יחס קריאה/כתיבה ~100:1), latency ל-redirect (p99 &lt; 50 ms), זמינות (redirects קריטיים, יצירה פחות), עקביות (קישור חדש חייב לעבוד מיד למי שיצר אותו), retention, abuse/אבטחה (קישורי malware, rate limits). אומרים non-goals בקול (אין UI לחשבונות, אין אנליטיקס real-time). אחר כך מעריכים, ורק אז מציירים." } },
    { q: { en: "How do you decide whether a feature is a Must or a Could?", he: "איך מחליטים אם פיצ'ר הוא Must או Could?" },
      a: { en: "Ask what breaks without it, who complains, what it costs, and whether it's legally required. Then ask how hard it is to add later: things baked into the data model, IDs, auth or tenancy are expensive to retrofit and get promoted; UI conveniences can wait. Keep Musts under ~60% of capacity so the plan survives surprises.", he: "שואלים מה נשבר בלעדיו, מי מתלונן, כמה זה עולה, והאם זו דרישה חוקית. אחר כך שואלים כמה קשה להוסיף בהמשך: דברים שאפויים במודל הדאטה, IDs, auth או tenancy יקרים להוספה בדיעבד ועולים בעדיפות; נוחויות UI יכולות לחכות. שומרים את ה-Musts מתחת ל-~60% מהקיבולת כדי שהתוכנית תשרוד הפתעות." } },
    { q: { en: "What's a one-way door you've seen handled badly?", he: "מה דלת חד-כיוונית שראית שטופלה רע?" },
      a: { en: "A typical answer: choosing an auto-increment int as a public order ID — it leaked business volume, collided when sharding, and changing it required migrating every partner integration. A good answer explains the cost of reversal and what review/process would have caught it (an ADR + review for anything in a public contract).", he: "תשובה טיפוסית: לבחור int עם auto-increment כ-ID ציבורי להזמנה — זה הדליף נפח עסקי, התנגש כשעשו sharding, ושינוי דרש מיגרציה של כל אינטגרציה של שותף. תשובה טובה מסבירה את עלות ההפיכה ואיזה review/תהליך היה תופס את זה (ADR + review לכל דבר שנמצא בחוזה ציבורי)." } }
  ],
  quiz: [
    { q: { en: "Which is a well-formed non-functional requirement?", he: "איזו מהבאות היא דרישה לא-פונקציונלית מנוסחת היטב?" },
      options: [ { en: "The system must be fast", he: "המערכת חייבת להיות מהירה" }, { en: "p99 latency of POST /orders &lt; 400 ms at the load balancer", he: "p99 latency של POST /orders &lt; 400 ms ב-load balancer" }, { en: "Use Kafka for scalability", he: "להשתמש ב-Kafka בשביל scalability" }, { en: "Highly available and secure", he: "זמינה מאוד ומאובטחת" } ],
      answer: 1, explain: { en: "Measurable, scoped to a call, with a percentile and a measurement point.", he: "מדידה, ממוקדת בקריאה, עם percentile ונקודת מדידה." } },
    { q: { en: "What is the main purpose of a Non-goals section?", he: "מה המטרה העיקרית של סעיף Non-goals?" },
      options: [ { en: "List bugs we won't fix", he: "לרשום באגים שלא נתקן" }, { en: "Explicitly exclude reasonable expectations to control scope and focus review", he: "להוציא במפורש ציפיות סבירות כדי לשלוט ב-scope ולמקד את ה-review" }, { en: "Describe the team's weaknesses", he: "לתאר את החולשות של הצוות" }, { en: "Satisfy compliance auditors", he: "לרצות מבקרי רגולציה" } ],
      answer: 1, explain: { en: "Non-goals are reasonable things a reader might assume we're doing — written down so we don't.", he: "Non-goals הם דברים סבירים שקורא עשוי להניח שאנחנו עושים — כתובים כדי שלא נעשה אותם." } },
    { q: { en: "Which decision is most likely a one-way door?", he: "איזו החלטה היא כנראה דלת חד-כיוונית?" },
      options: [ { en: "Cache TTL of 60 s vs 120 s", he: "TTL של cache של 60 מול 120 שניות" }, { en: "Dashboard colors", he: "צבעי הדשבורד" }, { en: "The partition key of the primary database", he: "ה-partition key של ה-database הראשי" }, { en: "Autoscaling CPU threshold", he: "סף CPU ל-autoscaling" } ],
      answer: 2, explain: { en: "Changing a partition key means re-sharding all data — very expensive to reverse.", he: "שינוי partition key פירושו re-sharding של כל הדאטה — יקר מאוד להפוך." } },
    { q: { en: "A stakeholder asks for 99.99% availability. What's the best first response?", he: "בעל עניין מבקש 99.99% זמינות. מה התגובה הראשונה הכי טובה?" },
      options: [ { en: "Agree; it's the industry standard", he: "להסכים; זה הסטנדרט בתעשייה" }, { en: "Translate it (~4.3 min/month), explain what it requires and costs, and ask the cost of downtime", he: "לתרגם (~4.3 דק' בחודש), להסביר מה זה דורש וכמה עולה, ולשאול כמה עולה השבתה" }, { en: "Refuse; it's impossible", he: "לסרב; זה בלתי אפשרי" }, { en: "Promise 100%", he: "להבטיח 100%" } ],
      answer: 1, explain: { en: "Make the trade-off visible: each nine multiplies cost and complexity; the business decides with numbers.", he: "הופכים את ה-trade-off לגלוי: כל תשעה מכפילה עלות ומורכבות; הביזנס מחליט עם מספרים." } }
  ],
  related: ["pr-sizing", "pr-validate-yourself", "pr-principal-playbook", "staff-design-docs", "staff-interview-loop", "rel-sli-slo-sla"]
});

INFRA.lessons.push({
  id: "pr-sizing",
  track: "principal",
  order: 2,
  icon: "🧮",
  level: 3,
  minutes: 20,
  title: { en: "Sizing a System on a Napkin: QPS, Storage, Servers, Cost", he: "Sizing על מפית: QPS, אחסון, שרתים ועלות" },
  tldr: {
    en: "Turn users into requests/second, requests into cores, data into terabytes and all of it into dollars — with peak factors, replication and headroom — before anyone buys a single server.",
    he: "הופכים משתמשים לבקשות לשנייה, בקשות ל-cores, דאטה לטרהבייטים, והכול לדולרים — עם מקדם שיא, replication ו-headroom — לפני שמישהו קונה שרת אחד."
  },
  intro: {
    en: `<p>You present a design for a new photo-sharing app. The reviewers nod, and then somebody from finance asks two short questions: "How many servers is that? And how much will it cost per month?" The room goes quiet, because nobody has done the arithmetic.</p>
<p>The arithmetic fits on a napkin. In this lesson we'll take that app and go from users to requests per second, storage, servers, and finally dollars. You won't get an exact answer. You will know whether this is one Postgres or a sharded cluster, and which line of the bill is worth your time.</p>`,
    he: `<p>אתה מציג תכנון לאפליקציה חדשה לשיתוף תמונות. ה-reviewers מהנהנים, ואז מישהו מהכספים שואל שתי שאלות קצרות: "כמה שרתים זה? וכמה זה יעלה בחודש?" החדר משתתק, כי אף אחד לא עשה את החשבון.</p>
<p>החשבון נכנס על מפית. בשיעור הזה ניקח את האפליקציה הזאת ונתקדם ממשתמשים לבקשות לשנייה, לאחסון, לשרתים ולבסוף לדולרים. לא תקבל תשובה מדויקת, אבל תדע אם מדובר ב-Postgres אחד או ב-cluster עם sharding, ואיזו שורה בחשבון שווה את הזמן שלך.</p>`
  },
  analogy: {
    en: "Planning a wedding: 400 guests (DAU), but they don't all arrive at once — 70% show up in the first 30 minutes (peak factor). Each eats ~600 g of food (payload), the caterer needs a cook per 50 guests (per-server throughput), you book a hall for 450 just in case (headroom), and you multiply it all by the price per plate (cost). Nobody plans a wedding by 'let's see how many people come and buy food then'. Sizing is that arithmetic for systems.",
    he: "מתכננים חתונה: 400 אורחים (DAU), אבל הם לא מגיעים כולם ביחד — 70% מגיעים בחצי השעה הראשונה (מקדם שיא). כל אחד אוכל ~600 גרם (payload), הקייטרינג צריך טבח לכל 50 אורחים (throughput לשרת), מזמינים אולם ל-450 ליתר ביטחון (headroom), ומכפילים הכול במחיר למנה (עלות). אף אחד לא מתכנן חתונה ב'נראה כמה יבואו ואז נקנה אוכל'. Sizing זה החשבון הזה למערכות."
  },
  sections: [
    {
      h: { en: "A few numbers to keep in your head", he: "כמה מספרים שכדאי להחזיק בראש" },
      body: {
        en: `<p>Napkin math works because the same few numbers keep coming back. Read the first three rows now, and return for the others as we use them:</p>
<table>
<tr><th>Quantity</th><th>Value</th><th>Use it for</th></tr>
<tr><td>Seconds per day</td><td>86,400 ≈ <strong>10^5</strong></td><td>daily → per second (divide by 100k)</td></tr>
<tr><td>Seconds per month</td><td>~2.6M ≈ 2.5 × 10^6</td><td>monthly volumes, SLO budgets</td></tr>
<tr><td>1M req/day</td><td>≈ 12 req/s avg</td><td>quick conversion</td></tr>
<tr><td>2^10 / 2^20 / 2^30 / 2^40</td><td>KB / MB / GB / TB (≈10^3,10^6,10^9,10^12)</td><td>storage math</td></tr>
<tr><td>L1 / RAM / SSD read / same-DC RTT / cross-continent</td><td>1 ns / 100 ns / 100 µs / 0.5 ms / 150 ms</td><td>latency budgets</td></tr>
<tr><td>1 Gbps</td><td>≈ 125 MB/s</td><td>bandwidth</td></tr>
<tr><td>Simple API on 1 core</td><td>~500–2,000 req/s (Go/Java), ~100–300 (Python/Ruby)</td><td>server count</td></tr>
<tr><td>Postgres on a 16-vCPU box</td><td>~10–20k simple queries/s, ~2–5k writes/s</td><td>DB sizing</td></tr>
<tr><td>Redis single shard</td><td>~100k ops/s</td><td>cache sizing</td></tr>
<tr><td>Kafka partition</td><td>~5–10 MB/s write per partition</td><td>partition count</td></tr>
</table>
<p>The first row is the most useful: round a day to 10^5 seconds, and you can turn "per day" into "per second" without a calculator.</p>
<blockquote>⚠️ Production tip: These numbers show the order of magnitude. They are not benchmarks. The goal is to be within 2–3x of the truth, which is enough to tell "one Postgres" from "a sharded cluster". Before you commit money, check them with a load test (see <a href="#/lesson/pr-validate-yourself">validating your own design</a>).</blockquote>`,
        he: `<p>חשבון על מפית עובד כי אותם מספרים חוזרים שוב ושוב. קרא עכשיו את שלוש השורות הראשונות, וחזור לאחרות כשנשתמש בהן:</p>
<table>
<tr><th>גודל</th><th>ערך</th><th>משתמשים בו ל-</th></tr>
<tr><td>שניות ביום</td><td>86,400 ≈ <strong>10^5</strong></td><td>מיומי לשנייה (מחלקים ב-100k)</td></tr>
<tr><td>שניות בחודש</td><td>~2.6M ≈ 2.5 × 10^6</td><td>נפחים חודשיים, תקציבי SLO</td></tr>
<tr><td>1M בקשות ביום</td><td>≈ 12 בקשות לשנייה בממוצע</td><td>המרה מהירה</td></tr>
<tr><td>2^10 / 2^20 / 2^30 / 2^40</td><td>KB / MB / GB / TB (≈10^3,10^6,10^9,10^12)</td><td>חישובי אחסון</td></tr>
<tr><td>L1 / RAM / קריאת SSD / RTT באותו DC / בין יבשות</td><td>1 ns / 100 ns / 100 µs / 0.5 ms / 150 ms</td><td>תקציבי latency</td></tr>
<tr><td>1 Gbps</td><td>≈ 125 MB/s</td><td>רוחב פס</td></tr>
<tr><td>API פשוט על core אחד</td><td>~500–2,000 req/s (Go/Java), ~100–300 (Python/Ruby)</td><td>מספר שרתים</td></tr>
<tr><td>Postgres על מכונה של 16 vCPU</td><td>~10–20k queries פשוטות/s, ~2–5k כתיבות/s</td><td>sizing ל-DB</td></tr>
<tr><td>Redis shard יחיד</td><td>~100k ops/s</td><td>sizing ל-cache</td></tr>
<tr><td>Kafka partition</td><td>~5–10 MB/s כתיבה לכל partition</td><td>מספר partitions</td></tr>
</table>
<p>השורה הראשונה היא הכי שימושית: אם מעגלים יום ל-10^5 שניות, אפשר להפוך "ליום" ל"לשנייה" בלי מחשבון.</p>
<blockquote>⚠️ טיפ לפרודקשן: המספרים האלה מראים סדר גודל. הם לא benchmarks. המטרה היא להיות בטווח של פי 2–3 מהאמת, וזה מספיק כדי להבדיל בין "Postgres אחד" לבין "cluster עם sharding". לפני שאתה מתחייב לכסף, בדוק אותם עם load test (ראה <a href="#/lesson/pr-validate-yourself">לאמת את התכנון של עצמך</a>).</blockquote>`
      }
    },
    {
      h: { en: "From users to requests per second (steps 1–3)", he: "ממשתמשים לבקשות לשנייה (שלבים 1–3)" },
      body: {
        en: `<p>Three small steps take you from a user count to the load on your servers:</p>
<ol>
<li><strong>Count actions per user per day.</strong> DAU (daily active users) times actions gives daily requests. Keep reads and writes apart, because they are solved differently.</li>
<li><strong>Compute the average QPS.</strong> Divide the daily requests by 86,400, or roughly by 10^5.</li>
<li><strong>Multiply by a peak factor</strong>, because nobody's traffic is flat. It is typically 2–3x for global consumer apps, which follow the daily cycle, and 5–10x for an app in a single time zone. Flash sales, ticket drops and push notifications can cause spikes of 10–50x.</li>
</ol>
<p>For our app, try to guess the read peak before you reach the last line:</p>
<pre>Example: "Snapshot" photo-sharing app
DAU                 = 10M
uploads/user/day    = 2      -&gt; 20M uploads/day
feed views/user/day = 50     -&gt; 500M feed reads/day   (read:write = 25:1)

avg write QPS = 20M  / 86,400 ≈   230/s
avg read  QPS = 500M / 86,400 ≈ 5,800/s
peak factor   = 3 (evening in one main region)
peak write    ≈   700/s
peak read     ≈ 17,500/s</pre>
<p>So "10 million users" became about 17,500 reads and 700 writes per second.</p>
<p>One more formula turns them into <strong>concurrency</strong>, meaning how many requests are inside the system at the same moment. It is called <strong>Little's Law</strong>: <code>L = λ × W</code>, the arrival rate times the time each request stays. At 17,500 req/s and 80 ms of average latency, about <strong>1,400 requests are in flight</strong> at once. That is the number you need when you size thread pools and connection pools.</p>
<blockquote>💡 Real world: The peak factor is the number people guess wrong most often. If there is history, take the real p99 of per-minute traffic over the last 90 days and divide it by the daily average. If there is a marketing team, ask when the push notification goes out. A push to 5M users can create 50x for 2 minutes.</blockquote>
<p>Next: how much data do all these people leave behind?</p>`,
        he: `<p>שלושה שלבים קטנים מובילים ממספר המשתמשים אל העומס על השרתים:</p>
<ol>
<li><strong>ספור פעולות למשתמש ביום.</strong> DAU (משתמשים פעילים ביום) כפול מספר הפעולות נותן את הבקשות ביום. הפרד בין קריאות לכתיבות, כי פותרים אותן אחרת.</li>
<li><strong>חשב QPS ממוצע.</strong> חלק את הבקשות ביום ב-86,400, או בערך ב-10^5.</li>
<li><strong>הכפל במקדם שיא</strong>, כי אף תנועה לא שטוחה. הוא בדרך כלל 2–3x באפליקציות צרכניות גלובליות, שעוקבות אחרי המחזור היומי, ו-5–10x באפליקציה שחיה באזור זמן אחד. מבצעי flash sale, פתיחת מכירת כרטיסים ו-push notification יכולים לגרום לקפיצות של 10–50x.</li>
</ol>
<p>באפליקציה שלנו, נסה לנחש את שיא הקריאות לפני שתגיע לשורה האחרונה:</p>
<pre>Example: "Snapshot" photo-sharing app
DAU                 = 10M
uploads/user/day    = 2      -&gt; 20M uploads/day
feed views/user/day = 50     -&gt; 500M feed reads/day   (read:write = 25:1)

avg write QPS = 20M  / 86,400 ≈   230/s
avg read  QPS = 500M / 86,400 ≈ 5,800/s
peak factor   = 3 (evening in one main region)
peak write    ≈   700/s
peak read     ≈ 17,500/s</pre>
<p>כלומר "10 מיליון משתמשים" הפכו לבערך 17,500 קריאות ו-700 כתיבות לשנייה.</p>
<p>נוסחה אחת נוספת הופכת אותם ל-<strong>concurrency</strong>, כלומר כמה בקשות נמצאות בתוך המערכת באותו רגע. היא נקראת <strong>Little's Law</strong>: <code>L = λ × W</code>, קצב ההגעה כפול הזמן שכל בקשה נשארת. ב-17,500 בקשות לשנייה ועם latency ממוצע של 80 ms, בערך <strong>1,400 בקשות נמצאות באוויר</strong> בו-זמנית. זה המספר שצריך כשקובעים גודל של thread pool ושל connection pool.</p>
<blockquote>💡 מהשטח: מקדם השיא הוא המספר שהכי הרבה טועים בו. אם יש היסטוריה, קח את ה-p99 האמיתי של התנועה לדקה ב-90 הימים האחרונים וחלק בממוצע היומי. אם יש צוות שיווק, שאל מתי יוצא ה-push. הודעת push ל-5M משתמשים יכולה לייצר x50 במשך 2 דקות.</blockquote>
<p>השאלה הבאה היא כמה דאטה כל האנשים האלה משאירים אחריהם.</p>`
      }
    },
    {
      h: { en: "How much data, and how much bandwidth? (steps 4–5)", he: "כמה דאטה, וכמה רוחב פס? (שלבים 4–5)" },
      body: {
        en: `<p>Storage is the size of one item times the number of items, multiplied by the days you keep it. We separate the photos from the <strong>metadata</strong> (the small row that describes each photo), because they will live in different places:</p>
<pre>Photo: original 2 MB + 3 thumbnails (200 KB total) ≈ 2.2 MB
Metadata row: id, owner, caption, geo, timestamps ≈ 1 KB

Blob storage/day  = 20M × 2.2 MB  = 44 TB/day
Blob storage/year = 44 TB × 365   ≈ 16 PB/year   (object storage, not a DB!)
Metadata/day      = 20M × 1 KB    = 20 GB/day
Metadata/year     ≈ 7.3 TB raw
 × indexes (~1.5x) × replication (3 copies) ≈ 33 TB/year  -&gt; plan sharding by year 2

Bandwidth (egress, reads): each feed view loads ~10 thumbnails × 60 KB = 600 KB
peak egress = 17,500 × 600 KB ≈ 10.5 GB/s ≈ 84 Gbps  -&gt; this MUST come from a CDN
ingress (uploads) peak = 700 × 2.2 MB ≈ 1.5 GB/s ≈ 12 Gbps</pre>
<p>Two results stand out. The photos reach about 16 PB a year, so they belong in object storage and nowhere else. The metadata starts at a harmless 7.3 TB and becomes 33 TB once you count indexes and copies.</p>
<p>The raw size is never what you pay for. These are the usual multipliers:</p>
<ul>
<li><strong>Replication</strong> adds ×3 in most databases and object stores. Object stores hide it in the price.</li>
<li><strong>Indexes</strong> add 30–100% of the table size in OLTP databases.</li>
<li><strong>Free space</strong> matters too, so keep disks &lt; 70% full. Postgres needs room for VACUUM, Kafka for spikes in retained data, and Elasticsearch stops writing at 95% (the flood stage).</li>
<li><strong>Backups</strong>, full and incremental together, take about 1.5–2x the size of the DB, and often sit in another region.</li>
</ul>
<p>The bandwidth line decides something too: at 84 Gbps, a CDN is part of the design before anybody argues about it.</p>
<blockquote>💡 Real world: The storage number often decides the architecture more than QPS does. With 16 PB of photos a year you need lifecycle tiers (hot → infrequent → archive). Moving photos to an archive tier after 1 year can cut that line of the bill 4–5x.</blockquote>
<p>What's left is the machinery that serves the requests.</p>`,
        he: `<p>אחסון הוא הגודל של פריט אחד כפול מספר הפריטים, כפול מספר הימים ששומרים אותם. אנחנו מפרידים בין התמונות לבין ה-<strong>metadata</strong> (השורה הקטנה שמתארת כל תמונה), כי הם יגורו במקומות שונים:</p>
<pre>Photo: original 2 MB + 3 thumbnails (200 KB total) ≈ 2.2 MB
Metadata row: id, owner, caption, geo, timestamps ≈ 1 KB

Blob storage/day  = 20M × 2.2 MB  = 44 TB/day
Blob storage/year = 44 TB × 365   ≈ 16 PB/year   (object storage, not a DB!)
Metadata/day      = 20M × 1 KB    = 20 GB/day
Metadata/year     ≈ 7.3 TB raw
 × indexes (~1.5x) × replication (3 copies) ≈ 33 TB/year  -&gt; plan sharding by year 2

Bandwidth (egress, reads): each feed view loads ~10 thumbnails × 60 KB = 600 KB
peak egress = 17,500 × 600 KB ≈ 10.5 GB/s ≈ 84 Gbps  -&gt; this MUST come from a CDN
ingress (uploads) peak = 700 × 2.2 MB ≈ 1.5 GB/s ≈ 12 Gbps</pre>
<p>שתי תוצאות בולטות כאן. התמונות מגיעות לבערך 16 PB בשנה, ולכן מקומן ב-object storage ורק שם. ה-metadata מתחיל ב-7.3 TB תמימים, והופך ל-33 TB אחרי שסופרים אינדקסים ועותקים.</p>
<p>הגודל הגולמי הוא אף פעם לא מה שמשלמים עליו. אלה המכפילים הרגילים:</p>
<ul>
<li><strong>Replication</strong> מוסיף ×3 ברוב ה-databases וה-object stores. ב-object stores הוא מוחבא במחיר.</li>
<li><strong>אינדקסים</strong> מוסיפים 30–100% מגודל הטבלה ב-databases של OLTP.</li>
<li><strong>מקום פנוי</strong> נחשב גם הוא, ולכן שומרים את הדיסקים &lt; 70% מלאים. ל-Postgres צריך להשאיר מקום בשביל VACUUM, ל-Kafka בשביל קפיצות בדאטה השמור, ו-Elasticsearch מפסיק לכתוב ב-95% (שלב שנקרא flood stage).</li>
<li><strong>גיבויים</strong>, מלאים ואינקרמנטליים ביחד, תופסים בערך פי 1.5–2 מגודל ה-DB, ולרוב יושבים ב-region אחר.</li>
</ul>
<p>גם שורת רוחב הפס מכריעה משהו: ב-84 Gbps, ה-CDN הוא חלק מהתכנון עוד לפני שמישהו מתווכח עליו.</p>
<blockquote>💡 מהשטח: מספר האחסון קובע הרבה פעמים את הארכיטקטורה יותר מה-QPS. עם 16 PB של תמונות בשנה צריך lifecycle tiers (hot ← infrequent ← archive). העברת תמונות ל-archive אחרי שנה יכולה להוריד את השורה הזאת בחשבון פי 4–5.</blockquote>
<p>נשארו הרכיבים שמשרתים את הבקשות עצמן.</p>`
      }
    },
    {
      h: { en: "Cache, servers, connections and partitions (steps 6–8)", he: "Cache, שרתים, connections ו-partitions (שלבים 6–8)" },
      body: {
        en: `<p>Start with the <strong>cache</strong>. The usual assumption is the 80/20 rule: 20% of the items get 80% of the reads. We cache the hot feed entries and the metadata, and leave the photos to the CDN.</p>
<pre>hot metadata = 20% × (~50M distinct items read/day) × 1 KB ≈ 10 GB
+ precomputed feeds: 10M DAU × 200 ids × 8 B ≈ 16 GB
=&gt; ~30 GB working set -&gt; 3 Redis shards × 16 GB (+ replicas) = room to grow
cache ops at peak ≈ 17,500 × ~3 lookups ≈ 52k ops/s -&gt; fine for 3 shards</pre>
<p>The working set is only about 30 GB, so three Redis shards hold it comfortably. Next come the <strong>app servers</strong>. Divide the peak QPS by what one core can handle, and then add headroom:</p>
<pre>feed API in Go: ~800 req/s per core (measured, includes cache + JSON)
17,500 / 800 ≈ 22 cores
target 60% CPU at peak (spikes + one AZ loss) -&gt; 22 / 0.6 ≈ 37 cores
=&gt; 10 × 4-vCPU pods over 3 AZs (losing one AZ still leaves ~27 cores)</pre>
<p>We don't stop at 22 cores, because the service must survive a traffic spike or the loss of a whole AZ.</p>
<p>For <strong>DB connections</strong>, Little's Law helps again. If 700 writes/s take 5 ms of DB time each, only ~3.5 connections are busy on average, so a pool of 20 per service is plenty. The classic mistake is 200 pods × 50 connections = 10,000 connections, against a Postgres that is happy at ~300–500. The usual fix is to put PgBouncer in front.</p>
<p>The same formula sizes the <strong>queue partitions</strong>. Thumbnail jobs arrive at 700/s at peak and take 300 ms each, so 700 × 0.3 = 210 jobs run at the same time. If one consumer runs 10 of them in parallel, you need ~21 consumers. In a consumer group, each partition is read by at most one consumer, so the number of partitions limits the parallelism. Take ≥ 24–32 partitions.</p>
<blockquote>⚠️ Production tip: Size for <em>N+1</em>, which means the system must survive peak load with one AZ (or one node) gone. With 3 AZs, each AZ must be able to carry 50% of the peak, not 33%.</blockquote>
<p>Every box now has a size, so we can answer the question from finance.</p>`,
        he: `<p>נתחיל ב-<strong>cache</strong>. ההנחה הרגילה היא כלל 80/20: 20% מהפריטים מקבלים 80% מהקריאות. שומרים ב-cache את רשומות ה-feed החמות ואת ה-metadata. התמונות עצמן הן העבודה של ה-CDN.</p>
<pre>hot metadata = 20% × (~50M distinct items read/day) × 1 KB ≈ 10 GB
+ precomputed feeds: 10M DAU × 200 ids × 8 B ≈ 16 GB
=&gt; ~30 GB working set -&gt; 3 Redis shards × 16 GB (+ replicas) = room to grow
cache ops at peak ≈ 17,500 × ~3 lookups ≈ 52k ops/s -&gt; fine for 3 shards</pre>
<p>כל הדאטה החם הוא רק בערך 30 GB, ולכן שלושה shards של Redis מחזיקים אותו בנוחות. אחר כך מגיעים <strong>שרתי האפליקציה</strong>. חלק את ה-QPS בשיא במה ש-core אחד מסוגל לשרת, ואז הוסף headroom:</p>
<pre>feed API in Go: ~800 req/s per core (measured, includes cache + JSON)
17,500 / 800 ≈ 22 cores
target 60% CPU at peak (spikes + one AZ loss) -&gt; 22 / 0.6 ≈ 37 cores
=&gt; 10 × 4-vCPU pods over 3 AZs (losing one AZ still leaves ~27 cores)</pre>
<p>לא עוצרים ב-22 cores, כי השירות חייב לשרוד קפיצה בתנועה או נפילה של AZ שלם.</p>
<p>בשביל <strong>connections ל-DB</strong>, הנוסחה של Little עוזרת שוב. אם 700 כתיבות לשנייה לוקחות 5 ms של זמן DB כל אחת, רק ~3.5 connections עסוקים בממוצע, ולכן pool של 20 לכל service מספיק ויותר. הטעות הקלאסית היא 200 pods × 50 connections = 10,000 connections, מול Postgres שמרגיש טוב ב-~300–500. הפתרון המקובל הוא לשים לפניו PgBouncer.</p>
<p>אותה נוסחה קובעת גם את מספר ה-<strong>partitions בתור</strong>. בשיא מגיעים 700 jobs של thumbnails בשנייה, וכל אחד לוקח 300 ms, כלומר 700 × 0.3 = 210 jobs רצים בו-זמנית. אם consumer אחד מריץ 10 כאלה במקביל, צריך ~21 consumers. בתוך consumer group, כל partition נקרא על ידי consumer אחד לכל היותר, ולכן מספר ה-partitions מגביל את המקביליות. קח ≥ 24–32 partitions.</p>
<blockquote>⚠️ טיפ לפרודקשן: תכנן ל-<em>N+1</em>, כלומר המערכת חייבת לשרוד עומס שיא גם כש-AZ אחד (או node אחד) נעלם. עם 3 AZs, כל AZ חייב להיות מסוגל לשאת 50% מהשיא, לא 33%.</blockquote>
<p>לכל קופסה יש עכשיו גודל, אז אפשר לענות על השאלה מהכספים.</p>`
      }
    },
    {
      h: { en: "How much will it cost? (step 9)", he: "כמה זה יעלה? (שלב 9)" },
      body: {
        en: `<p>Multiply each size by a unit price. List prices are good enough, because we're looking for the biggest lines:</p>
<pre>Monthly cost sketch (list prices, order of magnitude)
compute: ~70 vCPU (app + workers) × ~$30/vCPU-month            ≈   $2,100
database: primary + replica, 16 vCPU each                       ≈   $3,000
redis: 3 shards + replicas                                      ≈   $1,500
object storage: avg ~8 PB in year 1 × ~$0.02/GB-month           ≈ $160,000
CDN egress: ~10 PB/month × ~$0.02/GB                            ≈ $200,000
-------------------------------------------------------------------------
total ≈ $370k/month; compute &lt; 2% -&gt; optimize STORAGE &amp; EGRESS, not pods</pre>
<p>The answer is about $370k a month, and almost none of it is servers. This is the real value of sizing: it tells you <strong>where to spend engineering time</strong>. Shrinking thumbnails from 60 KB to 30 KB (with WebP or AVIF) saves ~$100k a month. Tuning the Go code saves ~$500.</p>
<p>Present the result as a table with the assumptions written next to it. Then a reviewer can attack an assumption ("50 feed views a day is too high") and not the conclusion.</p>
<blockquote>💡 Real world: Executives understand cost per unit: "$0.037 per DAU per month", or "$0.002 per order". Keep tracking it after launch. If it grows faster than usage, something is wrong, and often it is logs, egress or idle overprovisioning.</blockquote>
<p>So the next time the room goes quiet, you have a path: users, seconds, peak, bytes, cores, dollars. The numbers will be off by some factor, and that's fine, as long as you wrote down what you assumed.</p>
<p>To find out how far off they are, read about <a href="#/lesson/pr-validate-yourself">validating your own design</a>. For headroom and growth in a live system, continue to <a href="#/lesson/rel-capacity-planning">capacity planning</a>.</p>`,
        he: `<p>הכפל כל גודל במחיר ליחידה. מחירי מחירון מספיקים כאן, כי אנחנו מחפשים את השורות הגדולות ולא מוציאים חשבונית:</p>
<pre>Monthly cost sketch (list prices, order of magnitude)
compute: ~70 vCPU (app + workers) × ~$30/vCPU-month            ≈   $2,100
database: primary + replica, 16 vCPU each                       ≈   $3,000
redis: 3 shards + replicas                                      ≈   $1,500
object storage: avg ~8 PB in year 1 × ~$0.02/GB-month           ≈ $160,000
CDN egress: ~10 PB/month × ~$0.02/GB                            ≈ $200,000
-------------------------------------------------------------------------
total ≈ $370k/month; compute &lt; 2% -&gt; optimize STORAGE &amp; EGRESS, not pods</pre>
<p>התשובה היא בערך $370k בחודש, וכמעט כלום מזה לא הולך לשרתים. זה הערך האמיתי של sizing: הוא אומר לך <strong>איפה להשקיע את זמן ההנדסה</strong>. הקטנת thumbnails מ-60 KB ל-30 KB (עם WebP או AVIF) חוסכת ~$100k בחודש. כיוונון של קוד ה-Go חוסך ~$500.</p>
<p>הצג את התוצאה כטבלה, עם ההנחות כתובות לידה. ככה reviewer יכול לתקוף הנחה ("50 צפיות ב-feed ביום זה יותר מדי")ולא את המסקנה.</p>
<blockquote>💡 מהשטח: מנהלים מבינים עלות ליחידה: "$0.037 ל-DAU לחודש", או "$0.002 להזמנה". המשך לעקוב אחריה גם אחרי ההשקה. אם היא גדלה מהר יותר מהשימוש, משהו לא בסדר, והרבה פעמים אלה לוגים, egress או משאבים מיותרים שעומדים idle (overprovisioning).</blockquote>
<p>אז בפעם הבאה שהחדר משתתק, יש לך מסלול: משתמשים, שניות, שיא, בייטים, cores, דולרים. המספרים יטעו בפקטור כלשהו, וזה בסדר, כל עוד כתבת מה הנחת.</p>
<p>כדי לגלות בכמה הם טועים, קרא איך <a href="#/lesson/pr-validate-yourself">לאמת את התכנון של עצמך</a>.על headroom וצמיחה במערכת חיה, המשך אל <a href="#/lesson/rel-capacity-planning">תכנון קיבולת</a>.</p>`
      }
    }
  ],
  diagram: `DAU x actions/day -> req/day -(/86,400)-> avg QPS -(x peak factor)-> PEAK QPS
                                                                     |
      +---------------------+--------------------+-------------------+
      v                     v                    v                   v
 cores = peak /       Little: L = lambda*W   cache = 20% hot    partitions >=
 per-core / 0.6       -> pools, DB conns     x item size        peak x job_time
                                                                / per-consumer
item size x writes/day -> storage/day x 365 x replication x indexes x free space
peak reads x response size -> egress Gbps -> CDN?
          everything x unit prices -> $/month -> $/user (track after launch)`,
  handsOn: [
    { cmd: "python -c \"dau=10e6; r=dau*50/86400; print('avg',round(r),'peak',round(r*3))\"", what: { en: "Compute average and peak read QPS for the worked example. Change DAU and peak factor and watch what moves.", he: "חשב QPS ממוצע ובשיא לקריאות בדוגמה. שנה DAU ומקדם שיא ותראה מה זז." } },
    { cmd: "python -c \"print('in-flight =', 17500*0.080)\"", what: { en: "Little's Law: requests in flight = arrival rate × latency. Use it to size thread pools and DB connection pools.", he: "Little's Law: בקשות באוויר = קצב הגעה × latency. משתמשים בזה כדי לקבוע גודל של thread pools ו-connection pools ל-DB." } },
    { cmd: "psql -c \"SELECT pg_size_pretty(pg_total_relation_size('orders')) AS total, pg_size_pretty(pg_relation_size('orders')) AS heap;\"", what: { en: "Measure the real index overhead on an existing table (total vs heap) to calibrate your multipliers.", he: "מדוד את ה-overhead האמיתי של אינדקסים בטבלה קיימת (total מול heap) כדי לכייל את המכפילים." } },
    { cmd: "k6 run --vus 200 --duration 2m load.js", what: { en: "Measure the real per-core throughput of your service instead of trusting the cheat sheet; divide RPS by cores used.", he: "מדוד throughput אמיתי ל-core של השירות שלך במקום לסמוך על השליף; מחלקים RPS במספר ה-cores שנוצלו." } }
  ],
  mnemonic: {
    en: "\"Users → Seconds → Peak → Bytes → Cores → Dollars.\" One day ≈ 10^5 seconds; 1M/day ≈ 12/s.",
    he: "\"משתמשים ← שניות ← שיא ← בייטים ← cores ← דולרים.\" יום ≈ 10^5 שניות; 1M ביום ≈ 12 לשנייה."
  },
  pitfalls: [
    { en: "Sizing for average traffic. Systems die at peak; always apply a peak factor and N+1 (survive one AZ down).", he: "לעשות sizing לפי תנועה ממוצעת. מערכות מתות בשיא; תמיד מפעילים מקדם שיא ו-N+1 (לשרוד AZ אחד למטה)." },
    { en: "Forgetting replication, index and free-space multipliers — the 'raw' number can be 4–6x smaller than what you actually provision.", he: "לשכוח מכפילים של replication, אינדקסים ומקום פנוי — המספר ה'גולמי' יכול להיות קטן פי 4–6 ממה שבאמת צריך להקצות." },
    { en: "Optimizing compute when egress/storage dominate the bill. Always compute the cost breakdown before optimizing.", he: "לעשות אופטימיזציה ל-compute כש-egress/אחסון שולטים בחשבון. תמיד מחשבים את פירוק העלות לפני אופטימיזציה." },
    { en: "Hiding assumptions. Write 'assume 50 views/user/day' explicitly so it can be challenged and later checked against reality.", he: "להסתיר הנחות. כותבים במפורש 'נניח 50 צפיות למשתמש ביום' כדי שאפשר יהיה לערער עליה ולבדוק אותה מול המציאות." }
  ],
  interview: [
    { q: { en: "Estimate storage for a chat app with 50M DAU sending 40 messages/day.", he: "תעריך אחסון לאפליקציית צ'אט עם 50M DAU ששולחים 40 הודעות ביום." },
      a: { en: "2B messages/day ≈ 23k writes/s avg, ~70k peak. ~200 B per message with metadata → 400 GB/day raw ≈ 146 TB/year; ×3 replication ≈ 440 TB/year, plus indexes → ~0.6 PB/year. Conclusion: a horizontally scalable wide-column/KV store partitioned by conversation_id (Cassandra/ScyllaDB/DynamoDB), recent data cached, old data tiered; media stored separately in object storage. State the assumptions and which one matters most.", he: "2B הודעות ביום ≈ 23k כתיבות/s בממוצע, ~70k בשיא. ~200 B להודעה עם metadata ← 400 GB ביום גולמי ≈ 146 TB בשנה; ×3 replication ≈ 440 TB בשנה, ועם אינדקסים ← ~0.6 PB בשנה. מסקנה: store מסוג wide-column/KV שמתרחב אופקית עם partition לפי conversation_id (Cassandra/ScyllaDB/DynamoDB), דאטה עדכני ב-cache, ישן ב-tiering; מדיה נשמרת בנפרד ב-object storage. אומרים את ההנחות ואיזו מהן הכי משפיעה." } },
    { q: { en: "Why does Little's Law matter for a principal?", he: "למה Little's Law חשוב ל-Principal?" },
      a: { en: "It links throughput, latency and concurrency: L = λW. It sizes pools (threads, DB connections, workers) and explains incidents: when a dependency's latency doubles, in-flight requests double at the same QPS, pools exhaust and the service falls over even though traffic didn't change.", he: "הוא מקשר throughput, latency ו-concurrency: L = λW. הוא קובע גודל של pools (threads, connections ל-DB, workers) ומסביר תקלות: כש-latency של dependency מוכפל, הבקשות באוויר מוכפלות באותו QPS, ה-pools נגמרים והשירות קורס למרות שהתנועה לא השתנתה." } }
  ],
  quiz: [
    { q: { en: "100M requests/day is roughly how many requests per second on average?", he: "100M בקשות ביום זה בערך כמה בקשות לשנייה בממוצע?" },
      options: [ { en: "~100", he: "~100" }, { en: "~1,200", he: "~1,200" }, { en: "~12,000", he: "~12,000" }, { en: "~100,000", he: "~100,000" } ],
      answer: 1, explain: { en: "100M / 86,400 ≈ 1,157. Shortcut: divide by 10^5.", he: "100M / 86,400 ≈ 1,157. קיצור: מחלקים ב-10^5." } },
    { q: { en: "A service handles 2,000 req/s at 50 ms average latency. How many requests are in flight?", he: "שירות מטפל ב-2,000 req/s עם latency ממוצע של 50 ms. כמה בקשות באוויר?" },
      options: [ { en: "40", he: "40" }, { en: "100", he: "100" }, { en: "400", he: "400" }, { en: "2,000", he: "2,000" } ],
      answer: 1, explain: { en: "Little's Law: 2,000 × 0.05 = 100.", he: "Little's Law: 2,000 × 0.05 = 100." } },
    { q: { en: "You run in 3 AZs and must survive losing one at peak. Each AZ must be able to carry at least…", he: "אתה רץ ב-3 AZs וחייב לשרוד אובדן של אחד בשיא. כל AZ צריך להיות מסוגל להחזיק לפחות…" },
      options: [ { en: "33% of peak", he: "33% מהשיא" }, { en: "50% of peak", he: "50% מהשיא" }, { en: "66% of peak", he: "66% מהשיא" }, { en: "100% of peak", he: "100% מהשיא" } ],
      answer: 1, explain: { en: "After losing one AZ, the remaining two share 100%, i.e. 50% each.", he: "אחרי אובדן AZ אחד, השניים הנותרים מתחלקים ב-100%, כלומר 50% כל אחד." } },
    { q: { en: "In the photo-app estimate, what dominated the monthly cost?", he: "בהערכה של אפליקציית התמונות, מה שלט בעלות החודשית?" },
      options: [ { en: "App servers", he: "שרתי אפליקציה" }, { en: "Redis", he: "Redis" }, { en: "Object storage and CDN egress", he: "Object storage ו-egress של CDN" }, { en: "The database", he: "ה-database" } ],
      answer: 2, explain: { en: "Blob storage and egress were ~98% of the bill — that's where optimization pays off.", he: "אחסון blobs ו-egress היו ~98% מהחשבון — שם אופטימיזציה משתלמת." } }
  ],
  playground: "scaling",
  related: ["pr-architect-questions", "rel-capacity-planning", "latency-numbers", "staff-queueing-tail-latency", "cloud-finops", "pr-scaling-kinds"]
});

INFRA.lessons.push({
  id: "pr-network-plan",
  track: "principal",
  order: 3,
  icon: "🗺️",
  level: 3,
  minutes: 17,
  title: { en: "Planning the Network for a New System", he: "תכנון הרשת למערכת חדשה" },
  tldr: {
    en: "Plan IP space for 5 years and every environment up front (no overlaps, ever), split public/private/data subnets per AZ, control egress, keep service traffic private, and choose peering vs transit hub before the third VPC exists.",
    he: "מתכננים מרחב IP ל-5 שנים ולכל הסביבות מראש (בלי חפיפות, אף פעם), מפרידים subnets ציבוריים/פרטיים/דאטה לכל AZ, שולטים ב-egress, שומרים תנועה בין שירותים פרטית, ובוחרים בין peering ל-transit hub לפני שקיים ה-VPC השלישי."
  },
  intro: {
    en: `<p>Your company buys a smaller one, and the first joint task looks easy: connect the two networks so that their billing service can call yours. Then somebody compares the address ranges. Both companies built their production VPC on <code>10.0.0.0/16</code>, so the two networks can't be connected at all until one of them moves every server to new addresses.</p>
<p>Nobody made a mistake on that day. The mistake was made years earlier, when a default was accepted without a plan. In this lesson we'll plan the network of a new system: its address space, the subnets inside a VPC, the ways in and out, and the links to other networks. At the end we'll write it all as one page of a design doc.</p>`,
    he: `<p>החברה שלך קונה חברה קטנה יותר, והמשימה המשותפת הראשונה נראית קלה: לחבר בין שתי הרשתות, כדי ששירות החיובים שלהם יוכל לקרוא לשלך. ואז מישהו משווה את טווחי הכתובות. שתי החברות בנו את ה-VPC של הפרודקשן על <code>10.0.0.0/16</code>, ולכן אי אפשר לחבר בין הרשתות עד שאחת מהן תעביר את כל השרתים לכתובות חדשות.</p>
<p>אף אחד לא טעה באותו יום. הטעות נעשתה שנים קודם, כשמישהו קיבל ברירת מחדל בלי תוכנית. בשיעור הזה נתכנן את הרשת של מערכת חדשה: מרחב הכתובות, ה-subnets בתוך ה-VPC, הדרכים פנימה והחוצה, והחיבורים לרשתות אחרות. בסוף נכתוב את הכול כעמוד אחד ב-design doc.</p>`
  },
  analogy: {
    en: "Planning a new city. You reserve land for future neighborhoods before anyone builds (CIDR plan); residential streets don't open directly onto the highway (private subnets); the bank vault is in a building with no street entrance at all (data subnets); there's one guarded city gate for trucks leaving (NAT/egress proxy); and you decide early whether cities connect by private roads between every pair (peering) or via one central interchange (transit gateway). Re-zoning a built city is ten times harder than planning it.",
    he: "מתכננים עיר חדשה. שומרים קרקע לשכונות עתידיות לפני שמישהו בונה (תכנון CIDR); רחובות המגורים לא נפתחים ישר לכביש המהיר (subnets פרטיים); הכספת של הבנק נמצאת בבניין בלי כניסה מהרחוב בכלל (subnets של דאטה); יש שער עיר אחד עם שומר למשאיות שיוצאות (NAT/egress proxy); ומחליטים מוקדם אם ערים מתחברות בכבישים פרטיים בין כל זוג (peering) או דרך מחלף מרכזי אחד (transit gateway). לשנות ייעוד של עיר בנויה קשה פי עשרה מלתכנן אותה."
  },
  sections: [
    {
      h: { en: "The address plan: a one-way door", he: "תוכנית הכתובות: דלת חד-כיוונית" },
      body: {
        en: `<p>Overlapping CIDRs are the #1 regret in networking. Two VPCs with <code>10.0.0.0/16</code> can never be peered or routed together, and one day an acquisition or a VPN to on-prem will need exactly that. Four habits prevent it:</p>
<ul>
<li>Reserve one big block for the whole <strong>organization</strong> (for example <code>10.0.0.0/8</code>) and divide it hierarchically: region → environment → VPC.</li>
<li>Ask the on-prem or IT team which ranges are already taken. Think of offices, VPN pools, Docker's default <code>172.17.0.0/16</code> and the Kubernetes service CIDRs.</li>
<li>Be generous. A <code>/16</code> per VPC (65k IPs) is cheap, while running out of IPs in an EKS cluster is painful, because with the AWS VPC CNI each pod takes an IP from the VPC.</li>
<li>Keep the plan in a single source of truth, called an IPAM (IP address management). It can be AWS VPC IPAM, NetBox or a Terraform module, but not a wiki page.</li>
</ul>
<p>Here is what such a plan looks like. Notice how much of it is reserved for things that don't exist yet:</p>
<pre>10.0.0.0/8  company
 ├─ 10.0.0.0/12   eu-west-1          (10.0.0.0 - 10.15.255.255)
 │   ├─ 10.0.0.0/16   prod-core
 │   ├─ 10.1.0.0/16   prod-data
 │   ├─ 10.4.0.0/16   staging
 │   └─ 10.8.0.0/16   dev
 ├─ 10.16.0.0/12  us-east-1          (same layout, +16)
 ├─ 10.32.0.0/12  reserved: future region
 └─ 10.200.0.0/14 on-prem + office + VPN pools (owned by IT)
k8s pod CIDR (overlay or secondary range): 100.64.0.0/10 (CGNAT space, non-routable outside)</pre>
<p>Every region gets the same layout, so an engineer who sees <code>10.1.x.x</code> knows immediately that it is production data in eu-west-1.</p>
<blockquote>💡 Real world: Many companies use <code>100.64.0.0/10</code> (CGNAT) as a secondary VPC CIDR only for Kubernetes pods, so that pods don't burn the routable <code>10.x</code> space. EKS supports this with "custom networking".</blockquote>
<p>We have a range for our VPC. Now let's divide it.</p>`,
        he: `<p>CIDRs חופפים הם החרטה מספר 1 ברשתות. שני VPCs עם <code>10.0.0.0/16</code> לעולם לא יוכלו לעשות ביניהם peering או routing, ויום אחד רכישה של חברה או VPN ל-on-prem יצטרכו בדיוק את זה. ארבעה הרגלים מונעים את הבעיה:</p>
<ul>
<li>שמור בלוק אחד גדול לכל <strong>הארגון</strong> (למשל <code>10.0.0.0/8</code>) וחלק אותו היררכית: region ← סביבה ← VPC.</li>
<li>שאל את צוות ה-on-prem או ה-IT אילו טווחים כבר תפוסים. חשוב על משרדים, pools של VPN, ברירת המחדל של Docker <code>172.17.0.0/16</code> וה-CIDRs של services ב-Kubernetes.</li>
<li>היה נדיב. טווח <code>/16</code> לכל VPC (65k כתובות) הוא זול, ולהישאר בלי IPs ב-cluster של EKS זה כואב, כי עם AWS VPC CNI כל pod לוקח IP מה-VPC.</li>
<li>החזק את התוכנית במקור אמת אחד, שנקרא IPAM (ניהול כתובות IP). הוא יכול להיות AWS VPC IPAM, NetBox או מודול Terraform, אבל לא עמוד בוויקי.</li>
</ul>
<p>ככה נראית תוכנית כזאת. שים לב כמה ממנה שמור לדברים שעוד לא קיימים:</p>
<pre>10.0.0.0/8  company
 ├─ 10.0.0.0/12   eu-west-1          (10.0.0.0 - 10.15.255.255)
 │   ├─ 10.0.0.0/16   prod-core
 │   ├─ 10.1.0.0/16   prod-data
 │   ├─ 10.4.0.0/16   staging
 │   └─ 10.8.0.0/16   dev
 ├─ 10.16.0.0/12  us-east-1          (same layout, +16)
 ├─ 10.32.0.0/12  reserved: future region
 └─ 10.200.0.0/14 on-prem + office + VPN pools (owned by IT)
k8s pod CIDR (overlay or secondary range): 100.64.0.0/10 (CGNAT space, non-routable outside)</pre>
<p>כל region מקבל את אותו מבנה, ולכן מהנדס שרואה <code>10.1.x.x</code> יודע מיד שזה דאטה של פרודקשן ב-eu-west-1.</p>
<blockquote>💡 מהשטח: הרבה חברות משתמשות ב-<code>100.64.0.0/10</code> (CGNAT) כ-CIDR משני ל-VPC רק בשביל pods של Kubernetes, כדי שה-pods לא ישרפו את מרחב ה-<code>10.x</code> שאפשר לנתב. EKS תומך בזה עם "custom networking".</blockquote>
<p>יש לנו טווח ל-VPC שלנו. עכשיו נחלק אותו.</p>`
      }
    },
    {
      h: { en: "Inside one VPC: three tiers × three AZs", he: "בתוך VPC אחד: שלוש שכבות × שלושה AZs" },
      body: {
        en: `<p>The idea is that each part of the system gets exactly the internet access it needs. A load balancer must be reachable from outside, an application only needs to call out, and a database needs neither. So we create one tier of subnets for each, and repeat it in three AZs:</p>
<table>
<tr><th>Tier</th><th>What lives here</th><th>Route to internet</th><th>Example /20 per AZ (a, b, c)</th></tr>
<tr><td>Public</td><td>Load balancers, NAT gateways, bastion (ideally none)</td><td>Internet Gateway</td><td>10.0.0.0/22, 10.0.4.0/22, 10.0.8.0/22</td></tr>
<tr><td>Private (app)</td><td>K8s nodes/pods, VMs, Lambdas in VPC</td><td>via NAT (egress only)</td><td>10.0.16.0/20, 10.0.32.0/20, 10.0.48.0/20</td></tr>
<tr><td>Data</td><td>RDS, ElastiCache, Kafka, OpenSearch</td><td>none</td><td>10.0.64.0/22, 10.0.68.0/22, 10.0.72.0/22</td></tr>
<tr><td>Spare</td><td>Future tiers (e.g. firewall, endpoints)</td><td>—</td><td>10.0.128.0/17 left unallocated</td></tr>
</table>
<p>The sizes follow from who lives there. Public subnets are small, because load balancers need few IPs. App subnets are big because of the pods, and data subnets are in the middle.</p>
<p>Security groups then allow only the traffic between neighbouring tiers: <code>LB-sg → app-sg:8080</code>, <code>app-sg → db-sg:5432</code>, and nothing else. The DB has no route to the internet or from it, so even a wrong firewall rule doesn't expose it.</p>
<p>Use one VPC per environment, and ideally one <strong>account, subscription or project per environment</strong> too. It is the strongest boundary for blast radius and IAM that you get for free. Dev must never be able to reach prod data by routing.</p>
<blockquote>⚠️ Production tip: NAT gateways are per-AZ resources. One NAT for all AZs means cross-AZ data charges and a single point of failure. One per AZ costs ~$32/month each, plus $0.045 per GB processed. With high egress that per-GB line can reach thousands per month, so send S3 and DynamoDB traffic through the free gateway endpoints.</blockquote>
<p>That tip already touches the next question: how traffic enters and leaves.</p>`,
        he: `<p>הרעיון הוא שכל חלק במערכת מקבל בדיוק את הגישה לאינטרנט שהוא צריך. load balancer חייב להיות נגיש מבחוץ, אפליקציה צריכה רק לקרוא החוצה, ו-database לא צריך אף אחד מהם. לכן יוצרים שכבת subnets לכל אחד, וחוזרים עליה בשלושה AZs:</p>
<table>
<tr><th>שכבה</th><th>מה גר כאן</th><th>נתיב לאינטרנט</th><th>דוגמה ל-AZ (a, b, c)</th></tr>
<tr><td>Public</td><td>Load balancers, NAT gateways, bastion (עדיף שאין)</td><td>Internet Gateway</td><td>10.0.0.0/22, 10.0.4.0/22, 10.0.8.0/22</td></tr>
<tr><td>Private (app)</td><td>Nodes/pods של K8s, VMs, Lambdas בתוך VPC</td><td>דרך NAT (רק יציאה)</td><td>10.0.16.0/20, 10.0.32.0/20, 10.0.48.0/20</td></tr>
<tr><td>Data</td><td>RDS, ElastiCache, Kafka, OpenSearch</td><td>אין</td><td>10.0.64.0/22, 10.0.68.0/22, 10.0.72.0/22</td></tr>
<tr><td>Spare</td><td>שכבות עתידיות (firewall, endpoints)</td><td>—</td><td>10.0.128.0/17 לא מוקצה</td></tr>
</table>
<p>הגדלים נגזרים ממי שגר שם. ה-subnets הציבוריים קטנים, כי load balancers צריכים מעט IPs. ה-subnets של האפליקציה גדולים בגלל ה-pods, ואלה של הדאטה באמצע.</p>
<p>אחר כך ה-security groups מאשרים רק תנועה בין שכבות שכנות: <code>LB-sg → app-sg:8080</code>, <code>app-sg → db-sg:5432</code>, ותו לא. ל-DB אין שום נתיב לאינטרנט או ממנו, ולכן גם חוק firewall שגוי לא חושף אותו.</p>
<p>הקם VPC אחד לכל סביבה, ועדיף גם <strong>account, subscription או project לכל סביבה</strong>. זה הגבול הכי חזק ל-blast radius ול-IAM שמקבלים בחינם. אסור שמ-dev אפשר יהיה להגיע לדאטה של prod דרך routing.</p>
<blockquote>⚠️ טיפ לפרודקשן: NAT gateway הוא משאב ברמת AZ. NAT אחד לכל ה-AZs אומר חיובי תעבורה בין AZs ו-single point of failure. NAT לכל AZ עולה ~$32 לחודש כל אחד, ועוד $0.045 לכל GB שעובר. ב-egress גבוה השורה הזאת יכולה להגיע לאלפי דולרים בחודש, ולכן העבר את התנועה ל-S3 ול-DynamoDB דרך ה-gateway endpoints החינמיים.</blockquote>
<p>הטיפ הזה כבר נוגע בשאלה הבאה: איך תנועה נכנסת ויוצאת.</p>`
      }
    },
    {
      h: { en: "One way in, one guarded way out", he: "דרך אחת פנימה, ודרך שמורה אחת החוצה" },
      body: {
        en: `<p>The <strong>ingress path</strong> of a public system passes through several layers, and each one filters something: <code>DNS → CDN (cache, DDoS absorb) → WAF (OWASP rules, rate limits, bot control) → L7 load balancer (TLS termination) → service</code>. Only the load balancer sits in a public subnet. Put internal admin tools behind an identity-aware proxy (Cloudflare Access, IAP, Pomerium), and not behind a public IP with a password.</p>
<p><strong>Egress</strong> is where most designs get lazy. The default, "allow all outbound via NAT", means that a compromised pod can send your data anywhere. Three things make it better:</p>
<ul>
<li>Send egress through a proxy or firewall with an <strong>allowlist of domains</strong> (Stripe, SendGrid, your registry). AWS Network Firewall, Squid and Cilium FQDN policies can all do it.</li>
<li>Keep stable egress IPs (the EIPs of the NAT), so that partners can put you in their allowlist. Ask them whether they need it.</li>
<li>Use <strong>private endpoints</strong> for cloud APIs and SaaS (AWS PrivateLink and VPC endpoints, Azure Private Link, GCP Private Service Connect). Traffic to S3, KMS, ECR or Snowflake then stays off the internet and off the NAT bill.</li>
</ul>
<p>The last piece is <strong>DNS</strong>. Private hosted zones hold internal names such as <code>orders.internal.example.com</code>. Split-horizon DNS lets the same name resolve differently inside and outside, and Route 53 Resolver or conditional forwarders connect you to the names of on-prem. Decide on the internal naming convention now, for example <code>&lt;service&gt;.&lt;env&gt;.&lt;region&gt;.internal</code>, because names are hard to change later.</p>
<blockquote>💡 Real world: The Capital One breach of 2019 combined an SSRF in a WAF with broad outbound access and a permissive IAM role. An egress allowlist, IMDSv2 and least-privilege roles would each have broken the chain.</blockquote>
<p>One VPC is now complete. Very few companies stop at one.</p>`,
        he: `<p><strong>מסלול ה-ingress</strong> של מערכת ציבורית עובר בכמה שכבות, וכל אחת מסננת משהו: <code>DNS → CDN (cache, ספיגת DDoS) → WAF (חוקי OWASP, rate limits, bot control) → L7 load balancer (סיום TLS) → service</code>. רק ה-load balancer יושב ב-subnet ציבורי. שים כלי אדמין פנימיים מאחורי identity-aware proxy (Cloudflare Access, IAP, Pomerium), ולא מאחורי IP ציבורי עם סיסמה.</p>
<p><strong>ה-egress</strong> הוא המקום שבו רוב התכנונים מתעצלים. ברירת המחדל, "הכול מותר החוצה דרך NAT", אומרת ש-pod שנפרץ יכול לשלוח את הדאטה שלך לכל מקום. שלושה דברים משפרים את המצב:</p>
<ul>
<li>העבר את ה-egress דרך proxy או firewall עם <strong>allowlist של דומיינים</strong> (Stripe, SendGrid, ה-registry שלך). AWS Network Firewall, Squid ו-policies של FQDN ב-Cilium יודעים לעשות את זה.</li>
<li>שמור על כתובות יציאה יציבות (ה-EIPs של ה-NAT), כדי ששותפים יוכלו להכניס אותך ל-allowlist שלהם. שאל אותם אם הם צריכים את זה.</li>
<li>השתמש ב-<strong>private endpoints</strong> ל-APIs של הענן ול-SaaS (AWS PrivateLink ו-VPC endpoints, Azure Private Link, GCP Private Service Connect). התנועה ל-S3, KMS, ECR או Snowflake נשארת אז מחוץ לאינטרנט ומחוץ לחשבון ה-NAT.</li>
</ul>
<p>החלק האחרון הוא <strong>DNS</strong>. ה-private hosted zones מחזיקים שמות פנימיים כמו <code>orders.internal.example.com</code>. בזכות split-horizon אותו שם יכול להיפתר אחרת בפנים ובחוץ, ו-Route 53 Resolver או conditional forwarders מחברים אותך לשמות של ה-on-prem. קבע כבר עכשיו מוסכמה לשמות פנימיים, למשל <code>&lt;service&gt;.&lt;env&gt;.&lt;region&gt;.internal</code>, כי קשה לשנות שמות אחר כך.</p>
<blockquote>💡 מהשטח: הפריצה ל-Capital One ב-2019 שילבה SSRF ב-WAF עם גישה רחבה החוצה ו-IAM role מתירני. allowlist ל-egress, או IMDSv2, או roles עם least privilege: כל אחד מהם לבדו היה שובר את השרשרת.</blockquote>
<p>VPC אחד כבר שלם. מעט מאוד חברות נשארות עם אחד.</p>`
      }
    },
    {
      h: { en: "Connecting VPCs, regions and on-prem", he: "חיבור VPCs, regions ו-on-prem" },
      body: {
        en: `<p>There are several ways to join networks, and they differ mostly in how many networks they can handle and in what they expose:</p>
<table>
<tr><th>Option</th><th>Good for</th><th>Watch out</th></tr>
<tr><td>VPC peering</td><td>2–3 VPCs, simple, no extra hop</td><td>Not transitive; N VPCs need N(N-1)/2 peerings (10 VPCs = 45)</td></tr>
<tr><td>Transit Gateway / Virtual WAN / NCC hub</td><td>Many VPCs + on-prem, central routing &amp; inspection</td><td>~$0.02/GB processing + attachment fees; a shared critical component</td></tr>
<tr><td>PrivateLink (service endpoint)</td><td>Expose ONE service to other VPCs/tenants, even with overlapping CIDRs</td><td>One-directional, per-service; TCP, and UDP since October 2024</td></tr>
<tr><td>Site-to-site VPN</td><td>Hybrid start, backup link</td><td>~1.25 Gbps per standard tunnel (AWS also has large ones, up to 5 Gbps), internet jitter</td></tr>
<tr><td>Direct Connect / ExpressRoute / Interconnect</td><td>Steady high-volume hybrid, predictable latency</td><td>Weeks to provision; buy two in different locations</td></tr>
</table>
<p>The word to notice in the first row is "transitive". If A is peered with B, and B with C, then A still can't reach C. That is why a mesh of peerings stops being fun after a few VPCs, and a central hub takes over.</p>
<p><strong>Service-to-service</strong> traffic inside the platform needs an early decision too. You can use plain SG and NetworkPolicy rules, or a <strong>service mesh with mTLS</strong> (Istio, Linkerd, Cilium), which decides by identity: <code>orders</code> may call <code>payments</code>, and nobody else may. For a system of 5 services, NetworkPolicies and TLS are often enough. At 50 services, identity-based policy pays off.</p>
<p>Decide about <strong>IPv6</strong> on day 1 as well, at least for your edge. Dual-stack is now cheap on all clouds, and it avoids running out of IPv4 in huge k8s clusters. AWS also charges for every public IPv4 address, ~$3.6/month each since 2024.</p>
<blockquote>⚠️ Production tip: Draw the expected <em>traffic matrix</em>: who talks to whom, at how many Gbps, and whether it stays in the same AZ or region. Cross-AZ traffic costs ~$0.01–0.02/GB in each direction, so one chatty pair of services at 1 Gbps across AZs is ~$6k/month.</blockquote>`,
        he: `<p>יש כמה דרכים לחבר בין רשתות, וההבדלים ביניהן הם בעיקר כמה רשתות הן מסוגלות לחבר ומה הן חושפות:</p>
<table>
<tr><th>אפשרות</th><th>טובה ל-</th><th>לשים לב</th></tr>
<tr><td>VPC peering</td><td>2–3 VPCs, פשוט, בלי hop נוסף</td><td>לא טרנזיטיבי; N VPCs צריכים N(N-1)/2 peerings (10 VPCs = 45)</td></tr>
<tr><td>Transit Gateway / Virtual WAN / NCC hub</td><td>הרבה VPCs + on-prem, routing ו-inspection מרכזיים</td><td>~$0.02 ל-GB + עמלות attachment; רכיב קריטי משותף</td></tr>
<tr><td>PrivateLink (service endpoint)</td><td>לחשוף service <strong>אחד</strong> ל-VPCs/לקוחות אחרים, גם עם CIDRs חופפים</td><td>חד-כיווני, לכל service; TCP, ומאז אוקטובר 2024 גם UDP</td></tr>
<tr><td>Site-to-site VPN</td><td>התחלה היברידית, קו גיבוי</td><td>~1.25 Gbps ל-tunnel רגיל (ב-AWS יש גם גדולים, עד 5 Gbps), jitter של אינטרנט</td></tr>
<tr><td>Direct Connect / ExpressRoute / Interconnect</td><td>היברידי יציב בנפח גבוה, latency צפוי</td><td>שבועות להקמה; קונים שניים במיקומים שונים</td></tr>
</table>
<p>המילה שכדאי לשים לב אליה בשורה הראשונה היא "טרנזיטיבי". אם יש peering בין A ל-B ובין B ל-C, עדיין אין דרך להגיע מ-A ל-C. לכן רשת של peerings מפסיקה להיות נוחה אחרי כמה VPCs, ואז עוברים ל-hub מרכזי.</p>
<p>גם תנועת <strong>service-to-service</strong> בתוך הפלטפורמה דורשת החלטה מוקדמת. אפשר להשתמש בחוקי SG ו-NetworkPolicy פשוטים, או ב-<strong>service mesh עם mTLS</strong> (Istio, Linkerd, Cilium), שמחליט לפי זהות: ל-<code>orders</code> מותר לקרוא ל-<code>payments</code>, ולאף אחד אחר לא. במערכת של 5 שירותים, NetworkPolicies ו-TLS מספיקים הרבה פעמים. ב-50 שירותים, policy לפי זהות כבר משתלם.</p>
<p>החלט גם על <strong>IPv6</strong> ביום הראשון, לפחות עבור ה-edge. היום dual-stack זול בכל העננים, והוא מונע מצב שבו נגמרות כתובות IPv4 ב-clusters ענקיים של k8s. AWS גם גובה על כל כתובת IPv4 ציבורית, ~$3.6 לחודש לכל אחת מאז 2024.</p>
<blockquote>⚠️ טיפ לפרודקשן: צייר את <em>מטריצת התנועה</em> הצפויה: מי מדבר עם מי, בכמה Gbps, והאם זה נשאר באותו AZ או region. תנועה בין AZs עולה ~$0.01–0.02 ל-GB בכל כיוון, ולכן זוג אחד של שירותים פטפטניים ב-1 Gbps בין AZs הוא ~$6k בחודש.</blockquote>`
      }
    },
    {
      h: { en: "The whole plan on one page", he: "כל התוכנית בעמוד אחד" },
      body: {
        en: `<p>All these decisions fit in one section of a design doc. Here it is for an orders platform. As you read, try to match each line to a part of this lesson:</p>
<pre>Network — "Orders platform", eu-west-1, prod
- Account: orders-prod (separate from orders-staging, shared-network)
- VPC: 10.0.0.0/16 (from IPAM pool eu-west-1/prod), secondary 100.64.0.0/16 for pods
- Subnets: public /22 ×3, app /20 ×3, data /22 ×3; 50% of space unallocated
- Ingress: CloudFront -&gt; WAF (managed rules + 2k req/5min/IP) -&gt; ALB (public) -&gt; EKS
- Egress: NAT GW per AZ -&gt; AWS Network Firewall allowlist:
          api.stripe.com, api.sendgrid.com, *.ecr.eu-west-1.amazonaws.com
- Endpoints: S3 + DynamoDB (gateway), ECR, KMS, STS, Secrets Manager (interface)
- DNS: private zone orders.prod.internal; Resolver rules -&gt; on-prem corp.local
- Connectivity: TGW attachment to shared-network (on-prem via 2× Direct Connect 10G)
- East-west: Cilium NetworkPolicies default-deny; mTLS via Linkerd for payments path
- Traffic matrix: app&lt;-&gt;db ~200 Mbps (same-AZ preferred), egress to Stripe &lt; 5 Mbps
- Non-goals: multi-region active-active; IPv6 internally (edge is dual-stack)</pre>
<p>A reviewer can now answer the important questions without a meeting: where the IPs come from, what can reach what, how data leaves, how the cost is controlled, and what is explicitly out.</p>
<p>The first two lines would also have saved the companies from the opening. An account and a range taken from a central pool take five minutes to write down on the first day, and months to change later.</p>
<blockquote>💡 What to remember: plan big and never overlap. The load balancer is public, the app is private and the data is hidden. Give traffic one guarded gate out, and use private roads to everything else.</blockquote>
<p>If the CIDR arithmetic is still slow for you, practise it in <a href="#/lesson/net-ip-cidr">IP addresses and CIDR</a>. For the service-to-service side, continue to <a href="#/lesson/staff-service-mesh">service mesh</a>.</p>`,
        he: `<p>כל ההחלטות האלה נכנסות לסעיף אחד ב-design doc. הנה הוא עבור פלטפורמת הזמנות. תוך כדי קריאה, נסה להתאים כל שורה לחלק אחר בשיעור:</p>
<pre>Network — "Orders platform", eu-west-1, prod
- Account: orders-prod (separate from orders-staging, shared-network)
- VPC: 10.0.0.0/16 (from IPAM pool eu-west-1/prod), secondary 100.64.0.0/16 for pods
- Subnets: public /22 ×3, app /20 ×3, data /22 ×3; 50% of space unallocated
- Ingress: CloudFront -&gt; WAF (managed rules + 2k req/5min/IP) -&gt; ALB (public) -&gt; EKS
- Egress: NAT GW per AZ -&gt; AWS Network Firewall allowlist:
          api.stripe.com, api.sendgrid.com, *.ecr.eu-west-1.amazonaws.com
- Endpoints: S3 + DynamoDB (gateway), ECR, KMS, STS, Secrets Manager (interface)
- DNS: private zone orders.prod.internal; Resolver rules -&gt; on-prem corp.local
- Connectivity: TGW attachment to shared-network (on-prem via 2× Direct Connect 10G)
- East-west: Cilium NetworkPolicies default-deny; mTLS via Linkerd for payments path
- Traffic matrix: app&lt;-&gt;db ~200 Mbps (same-AZ preferred), egress to Stripe &lt; 5 Mbps
- Non-goals: multi-region active-active; IPv6 internally (edge is dual-stack)</pre>
<p>עכשיו reviewer יכול לענות על השאלות החשובות בלי פגישה: מאיפה מגיעים ה-IPs, מה יכול להגיע למה, איך דאטה יוצא, איך שולטים בעלות, ומה נשאר במפורש בחוץ.</p>
<p>שתי השורות הראשונות היו חוסכות את כל הבעיה גם לחברות מהפתיחה. לרשום account וטווח שנלקח ממאגר מרכזי לוקח חמש דקות ביום הראשון, וחודשים אם מתקנים אחר כך.</p>
<blockquote>💡 מה לזכור: תכנן גדול ואף פעם אל תחפוף. ה-load balancer ציבורי, האפליקציה פרטית והדאטה מוסתר. תן לתנועה שער יציאה אחד עם שומר, ולכל השאר כבישים פרטיים.</blockquote>
<p>אם חשבון ה-CIDR עדיין איטי אצלך, תרגל אותו בשיעור <a href="#/lesson/net-ip-cidr">כתובות IP ו-CIDR</a>. לצד של service-to-service, המשך אל <a href="#/lesson/staff-service-mesh">service mesh</a>.</p>`
      }
    }
  ],
  diagram: `             Internet
                |
        DNS -> CDN -> WAF
                |
 +--------------VPC 10.0.0.0/16 (prod account)-------------------+
 |  AZ-a            AZ-b            AZ-c                          |
 | [public]        [public]        [public]   ALB, NAT-GW per AZ  |
 |    |               |               |                           |
 | [app /20]       [app /20]       [app /20]  k8s nodes / pods    |
 |    |  SG: app->db:5432 only        |                           |
 | [data /22]      [data /22]      [data /22] RDS, Redis, Kafka   |
 |  (no internet route)                                          |
 |  VPC endpoints: S3, ECR, KMS  ---- egress firewall allowlist ->|-> Stripe, SendGrid
 +-----------------------------+----------------------------------+
                               | TGW
          +--------------------+-------------------+
       staging VPC        shared-services       on-prem (2x DX)`,
  handsOn: [
    { cmd: "python -c \"import ipaddress as i; print(list(i.ip_network('10.0.0.0/16').subnets(new_prefix=20))[:4])\"", what: { en: "Carve a /16 into /20 app subnets and check there's no overlap with your other ranges.", he: "חלק /16 ל-subnets של /20 לאפליקציה ובדוק שאין חפיפה עם הטווחים האחרים שלך." } },
    { cmd: "python -c \"import ipaddress as i; print(i.ip_network('10.0.0.0/16').overlaps(i.ip_network('10.0.128.0/17')))\"", what: { en: "Overlap check — run it for every new range against the IPAM list before creating a VPC.", he: "בדיקת חפיפה — מריצים לכל טווח חדש מול רשימת ה-IPAM לפני שיוצרים VPC." } },
    { cmd: "aws ec2 describe-subnets --query 'Subnets[].{AZ:AvailabilityZone,CIDR:CidrBlock,Free:AvailableIpAddressCount}' --output table", what: { en: "See free IPs per subnet — watch app subnets in EKS clusters before they run out.", he: "רואים IPs פנויים לכל subnet — עוקבים אחרי subnets של אפליקציה ב-clusters של EKS לפני שהם נגמרים." } },
    { cmd: "dig +short orders.prod.internal @169.254.169.253", what: { en: "Verify private DNS resolves from inside the VPC (AWS resolver address); from outside it should not.", he: "מוודאים ש-DNS פרטי נפתר מתוך ה-VPC (כתובת ה-resolver של AWS); מבחוץ זה לא אמור לעבוד." } }
  ],
  mnemonic: {
    en: "\"Plan big, never overlap; LB public, app private, data hidden; one gate out, private roads in.\"",
    he: "\"מתכננים גדול, אף פעם לא חופפים; LB ציבורי, אפליקציה פרטית, דאטה מוסתר; שער אחד החוצה, כבישים פרטיים פנימה.\""
  },
  pitfalls: [
    { en: "Every team picks 10.0.0.0/16 — later peering, VPN to on-prem or a merger becomes impossible without re-IPing.", he: "כל צוות בוחר 10.0.0.0/16 — אחר כך peering, VPN ל-on-prem או מיזוג הופכים לבלתי אפשריים בלי להחליף כתובות." },
    { en: "Tiny app subnets in EKS with the VPC CNI — pods take VPC IPs and the cluster stops scheduling at 3 a.m.", he: "Subnets קטנים לאפליקציה ב-EKS עם VPC CNI — pods לוקחים IPs מה-VPC וה-cluster מפסיק לתזמן ב-3 בלילה." },
    { en: "Unrestricted egress through NAT: a security hole and often the surprise line on the bill (S3 traffic via NAT instead of a free gateway endpoint).", he: "Egress בלי הגבלה דרך NAT: חור אבטחה והרבה פעמים השורה המפתיעה בחשבון (תנועה ל-S3 דרך NAT במקום gateway endpoint חינמי)." },
    { en: "Full-mesh VPC peering past ~5 VPCs — non-transitive routes become unmanageable; move to a transit hub.", he: "Full-mesh של VPC peering מעבר ל-~5 VPCs — נתיבים לא טרנזיטיביים הופכים לבלתי ניתנים לניהול; עוברים ל-transit hub." }
  ],
  interview: [
    { q: { en: "How would you lay out the network for a new production service on AWS?", he: "איך היית פורש את הרשת לשירות פרודקשן חדש ב-AWS?" },
      a: { en: "Dedicated prod account; VPC CIDR from a central IPAM, non-overlapping, /16 with room; three tiers (public/app/data) across 3 AZs; ALB in public, workloads in private, data with no internet route; SG chaining; NAT per AZ with egress allowlist; VPC endpoints for S3/ECR/KMS; private DNS zone; TGW to shared services/on-prem; CDN+WAF in front. Then mention cost (NAT, cross-AZ) and what you'd monitor (flow logs, free IPs).", he: "Account ייעודי ל-prod; CIDR ל-VPC מ-IPAM מרכזי, בלי חפיפה, /16 עם מקום; שלוש שכבות (public/app/data) על 3 AZs; ALB ב-public, workloads ב-private, דאטה בלי נתיב לאינטרנט; שרשור SGs; NAT לכל AZ עם allowlist ל-egress; VPC endpoints ל-S3/ECR/KMS; private DNS zone; TGW ל-shared services/on-prem; CDN+WAF מלפנים. אחר כך מזכירים עלות (NAT, cross-AZ) ומה מנטרים (flow logs, IPs פנויים)." } },
    { q: { en: "Peering vs Transit Gateway vs PrivateLink — when each?", he: "Peering מול Transit Gateway מול PrivateLink — מתי כל אחד?" },
      a: { en: "Peering for a few VPCs with full mutual reachability and lowest cost per GB. Transit Gateway when many VPCs and on-prem need routing and central inspection. PrivateLink when you want to expose one service (not a whole network), possibly to other tenants, even with overlapping CIDRs.", he: "Peering לכמה VPCs עם נגישות הדדית מלאה ועלות הכי נמוכה ל-GB. Transit Gateway כשהרבה VPCs ו-on-prem צריכים routing ו-inspection מרכזי. PrivateLink כשרוצים לחשוף service אחד (לא רשת שלמה), אולי ללקוחות אחרים, גם עם CIDRs חופפים." } }
  ],
  quiz: [
    { q: { en: "Why reserve non-overlapping CIDRs across all environments and on-prem from day 1?", he: "למה שומרים CIDRs לא חופפים בכל הסביבות וב-on-prem מהיום הראשון?" },
      options: [ { en: "Overlapping ranges are slower", he: "טווחים חופפים איטיים יותר" }, { en: "Overlapping networks can't be routed/peered together later without re-IPing", he: "רשתות חופפות לא יכולות לעבור routing/peering ביניהן בהמשך בלי החלפת כתובות" }, { en: "Clouds charge more for overlaps", he: "העננים גובים יותר על חפיפות" }, { en: "DNS requires it", he: "DNS דורש את זה" } ],
      answer: 1, explain: { en: "Routing needs unique destinations; re-IPing live systems is a huge migration.", he: "Routing צריך יעדים ייחודיים; החלפת כתובות למערכות חיות היא מיגרציה ענקית." } },
    { q: { en: "Where should the primary database live?", he: "איפה ה-database הראשי צריך לשבת?" },
      options: [ { en: "Public subnet with a strong password", he: "Subnet ציבורי עם סיסמה חזקה" }, { en: "Data subnet with no internet route, reachable only from the app security group", he: "Subnet של דאטה בלי נתיב לאינטרנט, נגיש רק מה-security group של האפליקציה" }, { en: "Same subnet as the load balancer", he: "אותו subnet כמו ה-load balancer" }, { en: "Any subnet; security groups don't matter", he: "כל subnet; security groups לא משנים" } ],
      answer: 1, explain: { en: "Defense in depth: no route plus SG chaining.", he: "Defense in depth: אין נתיב, ועוד שרשור SGs." } },
    { q: { en: "What's a cheap way to cut NAT gateway cost for heavy S3 traffic?", he: "מה דרך זולה להוריד עלות NAT gateway לתנועת S3 כבדה?" },
      options: [ { en: "Bigger NAT instance", he: "NAT instance גדול יותר" }, { en: "S3 gateway VPC endpoint", he: "S3 gateway VPC endpoint" }, { en: "Move S3 to a public subnet", he: "להעביר את S3 ל-subnet ציבורי" }, { en: "Use IPv4 only", he: "להשתמש רק ב-IPv4" } ],
      answer: 1, explain: { en: "Gateway endpoints for S3/DynamoDB are free and bypass NAT processing charges.", he: "Gateway endpoints ל-S3/DynamoDB בחינם ועוקפים את חיובי העיבוד של NAT." } },
    { q: { en: "You have 12 VPCs plus on-prem that all need connectivity. Best fit?", he: "יש 12 VPCs ועוד on-prem שכולם צריכים קישוריות. מה מתאים?" },
      options: [ { en: "Full-mesh VPC peering", he: "Full-mesh של VPC peering" }, { en: "A transit hub (Transit Gateway / Virtual WAN)", he: "Transit hub (Transit Gateway / Virtual WAN)" }, { en: "Public IPs everywhere", he: "IPs ציבוריים בכל מקום" }, { en: "One giant VPC for everything", he: "VPC ענק אחד לכול" } ],
      answer: 1, explain: { en: "12 VPCs would need 66 peerings and still no transitive routing to on-prem; a hub scales.", he: "12 VPCs היו צריכים 66 peerings ועדיין בלי routing טרנזיטיבי ל-on-prem; hub מתרחב." } }
  ],
  playground: "cidr",
  related: ["net-vpc", "net-ip-cidr", "net-firewalls", "net-isolation", "net-dns", "staff-service-mesh", "cloud-airgapped"]
});

INFRA.lessons.push({
  id: "pr-test-strategy",
  track: "principal",
  order: 4,
  icon: "🧪",
  level: 3,
  minutes: 18,
  title: { en: "Test Strategy: From Unit Tests to Testing in Production", he: "אסטרטגיית בדיקות: מ-Unit Tests ועד בדיקות בפרודקשן" },
  tldr: {
    en: "Tests are a portfolio: many fast unit tests for logic, real-dependency integration tests for wiring, contract tests between teams, few end-to-end tests for critical journeys, load tests for the numbers you promised, and canaries for everything you couldn't predict.",
    he: "בדיקות הן תיק השקעות: הרבה unit tests מהירים ללוגיקה, integration tests מול dependencies אמיתיים לחיווט, contract tests בין צוותים, מעט end-to-end לזרימות קריטיות, load tests למספרים שהבטחת, ו-canaries לכל מה שלא יכולת לחזות."
  },
  intro: {
    en: `<p>The pull request is green. Coverage is 94%, hundreds of tests passed in a few seconds, and the release goes out. Ten minutes later every order fails, because a migration renamed a column and the tests never talked to a real database. They talked to a mock, and the mock was happy.</p>
<p>The number of tests was not the problem. They were all of one kind, and no single kind can catch everything. In this lesson we'll see what each kind of test is good at, how to choose fakes that don't lie, and how load tests and canaries cover what the others can't. At the end we'll write a test plan for that orders service.</p>`,
    he: `<p>ה-pull request ירוק. ה-coverage הוא 94%, מאות בדיקות עברו תוך כמה שניות, והגרסה יוצאת. אחרי עשר דקות כל ההזמנות נכשלות, כי migration שינה שם של עמודה והבדיקות אף פעם לא דיברו עם database אמיתי. הן דיברו עם mock, וה-mock היה מרוצה.</p>
<p>הבעיה לא הייתה מספר הבדיקות. כולן היו מאותו סוג, ואין סוג אחד שתופס הכול. בשיעור הזה נראה במה כל סוג של בדיקה טוב, איך לבחור fakes שלא משקרים, ואיך load tests ו-canaries מכסים את מה שהאחרות לא יכולות. בסוף נכתוב תוכנית בדיקות לשירות ההזמנות הזה.</p>`
  },
  analogy: {
    en: "Building a car. You test each bolt and each spark plug on the bench (unit). You test that the engine starts when bolted to the real gearbox (integration). You check the tire matches the rim spec the supplier promised (contract). You do a few full test drives on a track (end-to-end). You put it on a dyno at 200 km/h for 10 hours (load/soak). You crash it into a wall on purpose (chaos). And after it ships, you still collect telemetry from the first 1,000 cars before shipping a million (canary). Skipping any layer doesn't save time — it moves the discovery to the customer.",
    he: "בונים מכונית. בודקים כל בורג וכל מצת על השולחן (unit). בודקים שהמנוע מניע כשהוא מחובר לתיבת ההילוכים האמיתית (integration). בודקים שהצמיג מתאים למפרט החישוק שהספק הבטיח (contract). עושים כמה נסיעות מבחן מלאות במסלול (end-to-end). שמים אותה על דינמומטר ב-200 קמ\"ש ל-10 שעות (load/soak). מתנגשים בקיר בכוונה (chaos). ואחרי שהיא יוצאת, עדיין אוספים טלמטריה מ-1,000 המכוניות הראשונות לפני ששולחים מיליון (canary). לדלג על שכבה לא חוסך זמן — זה רק מעביר את הגילוי ללקוח."
  },
  sections: [
    {
      h: { en: "What does each kind of test catch?", he: "מה כל סוג של בדיקה תופס?" },
      body: {
        en: `<p>Think of tests as layers. The lower ones are fast and see a small piece of code, and the higher ones are slow and see more of the system. Look at the "Catches" column, and find the row that would have stopped our bad release:</p>
<table>
<tr><th>Layer</th><th>Scope</th><th>Speed</th><th>Catches</th><th>Typical share</th></tr>
<tr><td>Static (types, lint, SAST)</td><td>source</td><td>seconds</td><td>typos, nulls, injection patterns</td><td>always on</td></tr>
<tr><td>Unit</td><td>one function/class, no I/O</td><td>ms</td><td>logic, edge cases</td><td>~60–70%</td></tr>
<tr><td>Integration</td><td>service + real DB/queue (containers)</td><td>seconds</td><td>SQL, serialization, config, migrations</td><td>~20–30%</td></tr>
<tr><td>Contract</td><td>consumer ↔ provider API shape</td><td>seconds</td><td>breaking API changes across teams</td><td>per integration</td></tr>
<tr><td>End-to-end</td><td>whole system via UI/API</td><td>minutes</td><td>wiring of critical journeys</td><td>~5–10 tests</td></tr>
<tr><td>Non-functional</td><td>load, stress, soak, spike, chaos, security</td><td>minutes–hours</td><td>capacity, leaks, resilience</td><td>before launch + regularly</td></tr>
</table>
<p>It's the integration row. A unit test doesn't touch SQL, so it can't notice a renamed column.</p>
<p>How many of each do you need? Two pictures compete here. The <strong>pyramid</strong> (Mike Cohn) says: many cheap tests at the bottom, few expensive ones at the top. The <strong>testing trophy</strong> (Kent C. Dodds) argues that in modern services the integration tests give the most confidence per minute, because most bugs live in the seams (SQL, JSON, config) and not in pure logic.</p>
<p>In practice you use both. <em>Pure logic</em> gets unit tests, and <em>glue code with a lot of I/O</em> gets integration tests. The shape to avoid is the <strong>ice-cream cone</strong>: mostly manual and E2E tests, with few units under them.</p>
<blockquote>💡 Real world: Google's guidance is ~70/20/10 for small, medium and large tests. It classifies a test by the <em>resources</em> it uses (small means a single process and no network) and not by its name, which is easier to enforce in CI.</blockquote>
<p>A small test must replace the database, the email provider and everything else outside the process. The question is with what.</p>`,
        he: `<p>חשוב על בדיקות כשכבות. התחתונות מהירות ורואות חתיכת קוד קטנה, והעליונות איטיות ורואות יותר מהמערכת. הסתכל על העמודה "תופסת", ומצא את השורה שהייתה עוצרת את הגרסה הרעה שלנו:</p>
<table>
<tr><th>שכבה</th><th>היקף</th><th>מהירות</th><th>תופסת</th><th>חלק טיפוסי</th></tr>
<tr><td>Static (types, lint, SAST)</td><td>קוד מקור</td><td>שניות</td><td>טעויות הקלדה, nulls, דפוסי injection</td><td>תמיד פועל</td></tr>
<tr><td>Unit</td><td>פונקציה/מחלקה אחת, בלי I/O</td><td>ms</td><td>לוגיקה, edge cases</td><td>~60–70%</td></tr>
<tr><td>Integration</td><td>service + DB/תור אמיתי (containers)</td><td>שניות</td><td>SQL, סריאליזציה, קונפיג, migrations</td><td>~20–30%</td></tr>
<tr><td>Contract</td><td>צורת ה-API בין consumer ל-provider</td><td>שניות</td><td>שינויים שוברים ב-API בין צוותים</td><td>לכל אינטגרציה</td></tr>
<tr><td>End-to-end</td><td>כל המערכת דרך UI/API</td><td>דקות</td><td>חיווט של זרימות קריטיות</td><td>~5–10 בדיקות</td></tr>
<tr><td>Non-functional</td><td>load, stress, soak, spike, chaos, אבטחה</td><td>דקות–שעות</td><td>קיבולת, דליפות, חוסן</td><td>לפני השקה + באופן קבוע</td></tr>
</table>
<p>זו השורה של integration. בדיקת unit לא נוגעת ב-SQL, ולכן היא לא יכולה לשים לב שעמודה שינתה שם.</p>
<p>כמה צריך מכל סוג? שתי תמונות מתחרות כאן. ה-<strong>פירמידה</strong> (Mike Cohn) אומרת: הרבה בדיקות זולות למטה, מעט יקרות למעלה. ה-<strong>testing trophy</strong> (Kent C. Dodds) טוען שבשירותים מודרניים ה-integration tests נותנים הכי הרבה ביטחון לדקה, כי רוב הבאגים חיים בתפרים (SQL, JSON, קונפיג) ולא בלוגיקה טהורה.</p>
<p>בפועל משתמשים בשניהם. <em>לוגיקה טהורה</em> מקבלת unit tests, ו<em>קוד דבק עם הרבה I/O</em> מקבל integration tests. הצורה שצריך להימנע ממנה היא <strong>גביע הגלידה</strong>: בעיקר בדיקות ידניות ו-E2E, ומעט units מתחתיהן.</p>
<blockquote>💡 מהשטח: ההנחיה של Google היא ~70/20/10 לבדיקות small, medium ו-large. הם מסווגים בדיקה לפי <em>המשאבים</em> שהיא משתמשת בהם (small אומר process יחיד, בלי רשת) ולא לפי השם שלה, וככה קל יותר לאכוף את זה ב-CI.</blockquote>
<p>בדיקה קטנה חייבת להחליף את ה-database, את ספק המיילים ואת כל מה שמחוץ ל-process. השאלה היא במה.</p>`
      }
    },
    {
      h: { en: "Five kinds of stand-ins", he: "חמישה סוגים של מחליפים" },
      body: {
        en: `<p>Many people call every replacement a "mock". There are really five kinds of <strong>test doubles</strong>, and the differences matter:</p>
<table>
<tr><th>Double</th><th>What it is</th><th>Example</th></tr>
<tr><td>Dummy</td><td>Passed but never used</td><td><code>new OrderService(null_logger)</code></td></tr>
<tr><td>Stub</td><td>Returns canned answers</td><td>FX rate client that always returns 3.7</td></tr>
<tr><td>Fake</td><td>A working lightweight implementation</td><td>In-memory repository, SQLite instead of Postgres, LocalStack</td></tr>
<tr><td>Spy</td><td>Stub that records how it was called</td><td>Email sender that stores sent messages for assertions</td></tr>
<tr><td>Mock</td><td>Pre-programmed with expectations; fails if not called as expected</td><td><code>payment.expect(charge(42, 1000)).once()</code></td></tr>
</table>
<p>Here are two of them in one test. The email sender is a spy, the exchange rate is a stub, and the test places the same order twice on purpose:</p>
<pre># Python: unit test with a stub + spy, no network
class FakeEmail:                     # spy
    def __init__(self): self.sent = []
    def send(self, to, subject): self.sent.append((to, subject))

def test_order_confirmation_sent_once():
    email = FakeEmail()
    svc = OrderService(repo=InMemoryRepo(), email=email,
                       fx=lambda cur: 3.7)          # stub
    svc.place(order_id="o-1", user="dana@x.com", total=100)
    svc.place(order_id="o-1", user="dana@x.com", total=100)   # retry
    assert email.sent == [("dana@x.com", "Order o-1 confirmed")]  # idempotent!</pre>
<p>The assertion compares the list of sent emails with exactly one email. So the test doesn't care how <code>OrderService</code> avoids the duplicate, only that a retry doesn't bother the customer again.</p>
<p>That is the idea behind the rule <strong>mock what you own, fake what you don't</strong>. Prefer fakes and assertions about state to mocks and assertions about calls. Tests with too many mocks check the implementation and not the behavior: they break on every refactor, and the bugs still pass.</p>
<blockquote>⚠️ Production tip: Don't mock the database when you test repository code. <strong>Testcontainers</strong> starts a real Postgres, Kafka or Redis in Docker for each test suite in ~2–5 s. SQLite in place of Postgres hides real differences such as JSONB, locking and isolation levels.</blockquote>
<p>Both of these tests use examples that somebody thought of. The next three techniques find what nobody thought of.</p>`,
        he: `<p>הרבה אנשים קוראים לכל תחליף "mock". בעצם יש חמישה סוגים של <strong>test doubles</strong>, וההבדלים ביניהם חשובים:</p>
<table>
<tr><th>Double</th><th>מה זה</th><th>דוגמה</th></tr>
<tr><td>Dummy</td><td>מועבר אבל אף פעם לא בשימוש</td><td><code>new OrderService(null_logger)</code></td></tr>
<tr><td>Stub</td><td>מחזיר תשובות קבועות</td><td>Client של שערי מטבע שתמיד מחזיר 3.7</td></tr>
<tr><td>Fake</td><td>מימוש עובד וקליל</td><td>Repository בזיכרון, SQLite במקום Postgres, LocalStack</td></tr>
<tr><td>Spy</td><td>Stub שרושם איך קראו לו</td><td>שולח מיילים ששומר את ההודעות שנשלחו בשביל assertions</td></tr>
<tr><td>Mock</td><td>מתוכנת מראש עם ציפיות; נכשל אם לא קראו לו כמצופה</td><td><code>payment.expect(charge(42, 1000)).once()</code></td></tr>
</table>
<p>הנה שניים מהם בבדיקה אחת. שולח המיילים הוא spy, שער המטבע הוא stub, והבדיקה מבצעת את אותה הזמנה פעמיים בכוונה:</p>
<pre># Python: unit test with a stub + spy, no network
class FakeEmail:                     # spy
    def __init__(self): self.sent = []
    def send(self, to, subject): self.sent.append((to, subject))

def test_order_confirmation_sent_once():
    email = FakeEmail()
    svc = OrderService(repo=InMemoryRepo(), email=email,
                       fx=lambda cur: 3.7)          # stub
    svc.place(order_id="o-1", user="dana@x.com", total=100)
    svc.place(order_id="o-1", user="dana@x.com", total=100)   # retry
    assert email.sent == [("dana@x.com", "Order o-1 confirmed")]  # idempotent!</pre>
<p>ה-assertion משווה את רשימת המיילים שנשלחו למייל אחד בדיוק. כלומר לבדיקה לא אכפת איך <code>OrderService</code> נמנע מהכפילות, רק ש-retry לא מטריד את הלקוח שוב.</p>
<p>זה הרעיון מאחורי הכלל <strong>עושים mock למה שבבעלותך, ו-fake למה שלא</strong>. העדף fakes ובדיקה של ה-state על פני mocks ובדיקה של הקריאות. בדיקות עם יותר מדי mocks בודקות את המימוש ולא את ההתנהגות: הן נשברות בכל refactor, והבאגים עדיין עוברים.</p>
<blockquote>⚠️ טיפ לפרודקשן: אל תעשה mock ל-database כשאתה בודק קוד של repository. <strong>Testcontainers</strong> מרים Postgres, Kafka או Redis אמיתיים ב-Docker לכל test suite תוך ~2–5 שניות. SQLite במקום Postgres מסתיר הבדלים אמיתיים כמו JSONB, נעילות ו-isolation levels.</blockquote>
<p>הבדיקות האלה משתמשות בדוגמאות שמישהו חשב עליהן. שלוש הטכניקות הבאות מוצאות את מה שאף אחד לא חשב עליו.</p>`
      }
    },
    {
      h: { en: "Catching what nobody thought of", he: "לתפוס את מה שאף אחד לא חשב עליו" },
      body: {
        en: `<p><strong>Contract tests</strong> protect the border between two teams. The common style is consumer-driven, for example with Pact. The consumer writes down what it needs from the provider ("GET /users/42 returns <code>id</code> and <code>email</code> as strings"), and the provider's CI replays these contracts against its real code.</p>
<p>A provider can then remove a field only when no consumer's contract uses it. For APIs between teams, this replaces the slow and flaky habit of deploying everything to staging and running E2E tests.</p>
<p><strong>Property-based testing</strong> (Hypothesis, fast-check, QuickCheck) replaces 5 hand-picked examples with a rule that must always hold. The tool generates thousands of inputs, and when one fails it shrinks it to the smallest failing case. Here are three rules about a sort function:</p>
<pre>from hypothesis import given, strategies as st
@given(st.lists(st.integers()))
def test_sort_properties(xs):
    out = my_sort(xs)
    assert len(out) == len(xs)                       # nothing lost
    assert all(a &lt;= b for a, b in zip(out, out[1:]))  # ordered
    assert sorted(xs) == out                          # same as oracle</pre>
<p>There isn't a single example list in this test. The style fits serializers (<code>decode(encode(x)) == x</code>), parsers, money calculations and idempotency (<code>f(f(x)) == f(x)</code>).</p>
<p><strong>Mutation testing</strong> (Stryker, PIT, mutmut) tests the tests. The tool changes your code, for example turning <code>&gt;</code> into <code>&gt;=</code> or removing a line, and checks whether any test fails. A mutant that survives shows you code that the tests run without checking.</p>
<p>This is the honest answer to "is 85% coverage good?" Coverage measures which lines <em>ran</em>, not which behavior was <em>checked</em>.</p>
<p>So far we asked whether the code is correct. We still don't know whether it is fast enough.</p>`,
        he: `<p><strong>Contract tests</strong> שומרים על הגבול בין שני צוותים. הסגנון הנפוץ הוא consumer-driven, למשל עם Pact. ה-consumer כותב מה הוא צריך מה-provider ("GET /users/42 מחזיר <code>id</code> ו-<code>email</code> כמחרוזות"), וה-CI של ה-provider מריץ את החוזים האלה מול הקוד האמיתי שלו.</p>
<p>ככה ה-provider יכול להסיר שדה רק כשאף חוזה של consumer לא משתמש בו. ב-APIs בין צוותים, זה מחליף את ההרגל האיטי וה-flaky של לעשות deploy להכול ב-staging ולהריץ E2E.</p>
<p><strong>Property-based testing</strong> (Hypothesis, fast-check, QuickCheck) מחליף 5 דוגמאות שנבחרו ביד בכלל שחייב להתקיים תמיד. הכלי מייצר אלפי inputs, וכשאחד מהם נכשל הוא מכווץ אותו למקרה הקטן ביותר שנכשל. הנה שלושה כללים על פונקציית מיון:</p>
<pre>from hypothesis import given, strategies as st
@given(st.lists(st.integers()))
def test_sort_properties(xs):
    out = my_sort(xs)
    assert len(out) == len(xs)                       # nothing lost
    assert all(a &lt;= b for a, b in zip(out, out[1:]))  # ordered
    assert sorted(xs) == out                          # same as oracle</pre>
<p>אין בבדיקה הזאת אפילו רשימה אחת לדוגמה. הסגנון מתאים ל-serializers (<code>decode(encode(x)) == x</code>), ל-parsers, לחישובי כסף ולאידמפוטנטיות (<code>f(f(x)) == f(x)</code>).</p>
<p><strong>Mutation testing</strong> (Stryker, PIT, mutmut) בודק את הבדיקות עצמן. הכלי משנה את הקוד שלך, למשל הופך <code>&gt;</code> ל-<code>&gt;=</code> או מוחק שורה, ובודק אם בדיקה כלשהי נכשלת. mutant ששורד מראה לך קוד שהבדיקות מריצות בלי לבדוק.</p>
<p>זו התשובה הכנה לשאלה "85% coverage זה טוב?" ה-coverage מודד אילו שורות <em>רצו</em>, לא איזו התנהגות <em>נבדקה</em>.</p>
<p>עד כאן שאלנו אם הקוד נכון. עדיין לא ברור אם הוא מהיר מספיק.</p>`
      }
    },
    {
      h: { en: "Will it hold the load?", he: "זה יחזיק את העומס?" },
      body: {
        en: `<p>Performance tests come in four shapes, and each one answers a different question:</p>
<table>
<tr><th>Type</th><th>Question</th><th>Shape</th></tr>
<tr><td>Load</td><td>Do we meet the SLO at expected peak?</td><td>ramp to 1x peak, hold 15–30 min</td></tr>
<tr><td>Stress</td><td>Where and how do we break? Gracefully?</td><td>ramp beyond peak until errors</td></tr>
<tr><td>Soak</td><td>Leaks, GC creep, connection exhaustion?</td><td>~70% peak for 8–24 h</td></tr>
<tr><td>Spike</td><td>Does autoscaling/queueing absorb a burst?</td><td>0 → 10x in 30 s</td></tr>
</table>
<p>Here is a load test written for k6. The part to read is <code>thresholds</code>, where the SLO becomes a rule that a machine can check:</p>
<pre>// k6: load test with SLO thresholds (CI fails if violated)
import http from 'k6/http';
import { check } from 'k6';
export const options = {
  stages: [ { duration: '2m', target: 300 },    // ramp
            { duration: '20m', target: 300 },   // hold at expected peak
            { duration: '2m', target: 0 } ],
  thresholds: {
    http_req_duration: ['p(99)&lt;400'],          // our SLO
    http_req_failed:   ['rate&lt;0.001'],
  },
};
export default function () {
  const r = http.post('https://staging.api/orders',
    JSON.stringify({ sku: 'MUG-1', qty: 1 }),
    { headers: { 'Content-Type': 'application/json',
                 'Idempotency-Key': crypto.randomUUID() } });
  check(r, { '201': (x) =&gt; x.status === 201 });
}</pre>
<p>The load ramps up for 2 minutes, holds the expected peak for 20, and ramps down. If the p99 goes over 400 ms, or if 0.1% of the requests or more fail, k6 exits with an error and CI fails. Nobody has to stare at a graph.</p>
<p>Two conditions make the numbers honest. Use a data volume similar to production, because a table with 10 rows is always fast, and send the load from outside the cluster. Watch the <em>dependencies</em> too, since the DB usually breaks before your pods do.</p>
<blockquote>⚠️ Production tip: <strong>Chaos experiments</strong> test your <em>claims</em> about resilience: kill a pod, add 300 ms of latency to the DB, drop an AZ. Run them in staging first, and then in prod during business hours with a stop button (Gremlin, Litmus, AWS FIS, Chaos Mesh).</blockquote>
<p>The word "prod" in that tip may have surprised you. It's the last layer.</p>`,
        he: `<p>בדיקות ביצועים מגיעות בארבע צורות, וכל אחת עונה על שאלה אחרת:</p>
<table>
<tr><th>סוג</th><th>שאלה</th><th>צורה</th></tr>
<tr><td>Load</td><td>עומדים ב-SLO בשיא הצפוי?</td><td>ramp ל-1x שיא, להחזיק 15–30 דק'</td></tr>
<tr><td>Stress</td><td>איפה ואיך נשברים? בחן?</td><td>ramp מעבר לשיא עד שגיאות</td></tr>
<tr><td>Soak</td><td>דליפות, זחילת GC, מיצוי connections?</td><td>~70% מהשיא ל-8–24 שעות</td></tr>
<tr><td>Spike</td><td>Autoscaling/תורים סופגים פרץ?</td><td>0 ← x10 תוך 30 שניות</td></tr>
</table>
<p>הנה load test שכתוב ל-k6. החלק שכדאי לקרוא הוא <code>thresholds</code>, שבו ה-SLO הופך לכלל שמכונה יכולה לבדוק:</p>
<pre>// k6: load test with SLO thresholds (CI fails if violated)
import http from 'k6/http';
import { check } from 'k6';
export const options = {
  stages: [ { duration: '2m', target: 300 },    // ramp
            { duration: '20m', target: 300 },   // hold at expected peak
            { duration: '2m', target: 0 } ],
  thresholds: {
    http_req_duration: ['p(99)&lt;400'],          // our SLO
    http_req_failed:   ['rate&lt;0.001'],
  },
};
export default function () {
  const r = http.post('https://staging.api/orders',
    JSON.stringify({ sku: 'MUG-1', qty: 1 }),
    { headers: { 'Content-Type': 'application/json',
                 'Idempotency-Key': crypto.randomUUID() } });
  check(r, { '201': (x) =&gt; x.status === 201 });
}</pre>
<p>העומס עולה במשך 2 דקות, מחזיק את השיא הצפוי 20 דקות, ויורד. אם ה-p99 עובר 400 ms, או אם 0.1% מהבקשות או יותר נכשלות, k6 יוצא עם שגיאה וה-CI נכשל. אף אחד לא צריך לבהות בגרף.</p>
<p>שני תנאים הופכים את המספרים לכנים. השתמש בנפח דאטה שדומה לפרודקשן, כי טבלה עם 10 שורות תמיד מהירה, ושלח את העומס מחוץ ל-cluster. עקוב גם אחרי ה-<em>dependencies</em>, כי ה-DB בדרך כלל נשבר לפני ה-pods שלך.</p>
<blockquote>⚠️ טיפ לפרודקשן: <strong>ניסויי Chaos</strong> בודקים את <em>הטענות</em> שלך על חוסן: להרוג pod, להוסיף 300 ms של latency ל-DB, להפיל AZ. הרץ אותם קודם ב-staging, ואחר כך ב-prod בשעות העבודה ועם כפתור עצירה (Gremlin, Litmus, AWS FIS, Chaos Mesh).</blockquote>
<p>אולי המילה "prod" בטיפ הזה הפתיעה אותך. זו השכבה האחרונה.</p>`
      }
    },
    {
      h: { en: "Testing in production, and a plan for the orders service", he: "בדיקות בפרודקשן, ותוכנית לשירות ההזמנות" },
      body: {
        en: `<p>Staging never equals production: the data, the shape of the traffic, the scale and the neighbours are all different. So the last layer of testing happens in prod, <em>safely</em>:</p>
<ul>
<li>A <strong>canary</strong> sends 1% → 5% → 25% → 100% of the traffic to the new version, while a tool compares its error rate and latency with the baseline (Argo Rollouts, Flagger).</li>
<li><strong>Shadow (dark) traffic</strong> copies real requests to the new version, throws its responses away and compares the results. It's perfect for rewrites.</li>
<li><strong>Feature flags</strong> let you deploy the code turned off, enable it for employees and then for 1% of the users, and turn it off again in seconds.</li>
<li><strong>Synthetic probes</strong> are bots that place a real test order every minute from 3 regions.</li>
</ul>
<p>All of this is worth something only if people trust a red build, and <strong>flaky tests</strong> destroy that trust. Once people learn to "just re-run", they ignore real failures too. Quarantine a flaky test within a day, with a tag, a ticket and an owner. Then fix the cause (time, ordering, shared state, sleeps in place of waits, port collisions), and track the flake rate.</p>
<p>Now we can write the <strong>test plan for the orders service</strong>, the way it would appear in a design doc:</p>
<pre>Unit:        pricing, discounts, state machine transitions, idempotency logic (+ property tests for money)
Integration: repository vs Postgres (Testcontainers), outbox -&gt; Kafka, migrations up/down
Contract:    Pact with web/mobile consumers; provider verification vs payments API sandbox
E2E (5):     browse -&gt; cart -&gt; pay -&gt; confirm; refund; out-of-stock; 3DS challenge; retry-after-timeout
Load:        300 orders/s for 20 min, p99 &lt; 400 ms, DB CPU &lt; 60%
Soak:        12 h at 200/s, no memory growth &gt; 5%
Chaos:       kill 1 of 3 pods; payments +2 s latency -&gt; circuit opens, orders queue
Security:    SAST + dependency scan in CI, DAST weekly, authz tests per role
Prod:        canary 5% for 30 min with auto-rollback; synthetic order every 60 s</pre>
<p>Look at the second line. "Repository vs Postgres" and "migrations up/down" are the two checks that were missing on the day of the bad release. If something still slips through, the last line limits the damage to 5% of the customers.</p>
<blockquote>💡 What to remember: units for logic, containers for the seams, contracts between teams, a few E2E tests for the critical journeys, load tests for what you promised, and canaries for surprises.</blockquote>
<p>To see how canaries and rollbacks work in detail, continue to <a href="#/lesson/rel-deployments">deployment strategies</a>. For the experiments that break things on purpose, read about <a href="#/lesson/rel-chaos-engineering">chaos engineering</a>.</p>`,
        he: `<p>סביבת staging אף פעם לא שווה לפרודקשן: הדאטה, צורת התנועה, הסקייל והשכנים שונים. לכן שכבת הבדיקות האחרונה קורית ב-prod, <em>בבטחה</em>:</p>
<ul>
<li><strong>Canary</strong> שולח 1% ← 5% ← 25% ← 100% מהתנועה לגרסה החדשה, וכלי אוטומטי משווה את ה-error rate וה-latency שלה ל-baseline (Argo Rollouts, Flagger).</li>
<li><strong>Shadow (dark) traffic</strong> מעתיק בקשות אמיתיות לגרסה החדשה, זורק את התשובות שלה ומשווה את התוצאות. הוא מושלם ל-rewrites.</li>
<li><strong>Feature flags</strong> מאפשרים לעשות deploy לקוד כבוי, להפעיל אותו לעובדים ואחר כך ל-1% מהמשתמשים, ולכבות אותו שוב תוך שניות.</li>
<li><strong>Synthetic probes</strong> הם בוטים שמבצעים הזמנת בדיקה אמיתית כל דקה מ-3 regions.</li>
</ul>
<p>כל זה שווה משהו רק אם אנשים מאמינים ל-build אדום, ו-<strong>בדיקות flaky</strong> הורסות את האמון הזה. ברגע שאנשים לומדים "פשוט להריץ שוב", הם מתעלמים גם מכישלונות אמיתיים. הכנס בדיקה כזאת להסגר תוך יום, עם tag, טיקט ובעלים. אחר כך תקן את הסיבה (זמן, סדר, state משותף, sleeps במקום waits, התנגשויות פורטים), ועקוב אחרי ה-flake rate.</p>
<p>עכשיו אפשר לכתוב את <strong>תוכנית הבדיקות לשירות ההזמנות</strong>, כמו שהיא תופיע ב-design doc:</p>
<pre>Unit:        pricing, discounts, state machine transitions, idempotency logic (+ property tests for money)
Integration: repository vs Postgres (Testcontainers), outbox -&gt; Kafka, migrations up/down
Contract:    Pact with web/mobile consumers; provider verification vs payments API sandbox
E2E (5):     browse -&gt; cart -&gt; pay -&gt; confirm; refund; out-of-stock; 3DS challenge; retry-after-timeout
Load:        300 orders/s for 20 min, p99 &lt; 400 ms, DB CPU &lt; 60%
Soak:        12 h at 200/s, no memory growth &gt; 5%
Chaos:       kill 1 of 3 pods; payments +2 s latency -&gt; circuit opens, orders queue
Security:    SAST + dependency scan in CI, DAST weekly, authz tests per role
Prod:        canary 5% for 30 min with auto-rollback; synthetic order every 60 s</pre>
<p>הסתכל על השורה השנייה. "Repository vs Postgres" ו-"migrations up/down" הן שתי הבדיקות שחסרו ביום של הגרסה הרעה. אם משהו בכל זאת יחמוק, השורה האחרונה מגבילה את הנזק ל-5% מהלקוחות.</p>
<blockquote>💡 מה לזכור: units ללוגיקה, containers לתפרים, contracts בין צוותים, מעט בדיקות E2E למסעות הקריטיים, load tests למה שהבטחת, ו-canaries להפתעות.</blockquote>
<p>כדי לראות איך canary ו-rollback עובדים לפרטים, המשך אל <a href="#/lesson/rel-deployments">אסטרטגיות deployment</a>. על ניסויים ששוברים דברים בכוונה, קרא בשיעור <a href="#/lesson/rel-chaos-engineering">chaos engineering</a>.</p>`
      }
    }
  ],
  diagram: `                 /\\        canary / shadow / flags   (prod)
                /  \\       chaos, load, soak, spike  (pre-prod)
               / E2E\\      5-10 critical journeys     minutes, flaky-prone
              /------\\
             /contract\\    consumer <-> provider shape (Pact)
            /----------\\
           / integration\\  real Postgres/Kafka via Testcontainers   seconds
          /--------------\\
         /      unit      \\  pure logic, property-based, mutation   ms
        /------------------\\
       static: types, lint, SAST, dependency scan          always on
  cost & slowness grows upward; confidence per test grows upward`,
  handsOn: [
    { cmd: "pytest -q -m 'not integration' --durations=10", what: { en: "Run only fast tests and list the 10 slowest — a 'unit' test taking 2 s is secretly an integration test.", he: "מריצים רק בדיקות מהירות ומציגים את 10 האיטיות — 'unit test' שלוקח 2 שניות הוא בסתר integration test." } },
    { cmd: "docker run --rm -d -p 5432:5432 -e POSTGRES_PASSWORD=test postgres:16", what: { en: "What Testcontainers does under the hood: a real throwaway Postgres for integration tests.", he: "מה ש-Testcontainers עושה מתחת למכסה: Postgres אמיתי וחד-פעמי ל-integration tests." } },
    { cmd: "k6 run --summary-trend-stats='p(50),p(99),max' load.js", what: { en: "Run a load test with SLO thresholds; the exit code fails CI when the p99 threshold is broken.", he: "מריצים load test עם ספי SLO; ה-exit code מכשיל את ה-CI כשסף ה-p99 נשבר." } },
    { cmd: "mutmut run && mutmut results", what: { en: "Mutation testing in Python: surviving mutants show code that is executed but not really verified.", he: "Mutation testing ב-Python: mutants ששרדו מראים קוד שרץ אבל לא באמת נבדק." } }
  ],
  mnemonic: {
    en: "\"Units for logic, containers for seams, contracts for teams, E2E for journeys, load for promises, canaries for surprises.\"",
    he: "\"Units ללוגיקה, containers לתפרים, contracts לצוותים, E2E למסעות, load להבטחות, canaries להפתעות.\""
  },
  pitfalls: [
    { en: "Chasing a coverage number. 100% coverage with weak assertions catches nothing; mutation score tells the truth.", he: "לרדוף אחרי מספר coverage. 100% coverage עם assertions חלשים לא תופס כלום; mutation score אומר את האמת." },
    { en: "Mocking everything, including the database — tests pass, prod fails on SQL, locking or serialization.", he: "לעשות mock להכול, כולל ה-database — הבדיקות עוברות, prod נכשל על SQL, נעילות או סריאליזציה." },
    { en: "Hundreds of E2E tests as the main safety net: slow, flaky, and they point at 'something broke somewhere'.", he: "מאות בדיקות E2E כרשת הביטחון העיקרית: איטיות, flaky, ומצביעות על 'משהו נשבר איפשהו'." },
    { en: "Load testing with an empty database or from inside the same node — numbers look great and mean nothing.", he: "Load test עם database ריק או מתוך אותו node — המספרים נראים מעולה ולא אומרים כלום." }
  ],
  interview: [
    { q: { en: "How do you decide what to test with unit vs integration tests?", he: "איך מחליטים מה לבדוק ב-unit ומה ב-integration?" },
      a: { en: "Pure decision logic (pricing, state machines, parsing) → unit tests, many cases, property-based where possible. Code whose risk is in the interaction with something external (SQL, ORM mappings, Kafka serialization, HTTP clients, config) → integration tests against real dependencies via containers. If a unit test needs five mocks, the code is glue and belongs in an integration test — or needs refactoring to separate logic from I/O (functional core, imperative shell).", he: "לוגיקת החלטה טהורה (תמחור, state machines, parsing) ← unit tests, הרבה מקרים, property-based כשאפשר. קוד שהסיכון שלו באינטראקציה עם משהו חיצוני (SQL, מיפויי ORM, סריאליזציה ל-Kafka, HTTP clients, קונפיג) ← integration tests מול dependencies אמיתיים ב-containers. אם unit test צריך חמישה mocks, הקוד הוא דבק ושייך ל-integration test — או שצריך refactor שיפריד לוגיקה מ-I/O (functional core, imperative shell)." } },
    { q: { en: "Two teams keep breaking each other's APIs in staging. What do you introduce?", he: "שני צוותים שוברים אחד לשני את ה-APIs ב-staging כל הזמן. מה מכניסים?" },
      a: { en: "Consumer-driven contract tests (Pact + a broker): consumers publish expectations, the provider verifies them in CI before merge, and 'can-i-deploy' gates releases. Plus API versioning rules (additive changes only, deprecation window) and schema registry for events.", he: "Consumer-driven contract tests (Pact + broker): ה-consumers מפרסמים ציפיות, ה-provider מאמת אותן ב-CI לפני merge, ו-'can-i-deploy' חוסם releases. ובנוסף כללי versioning ל-API (רק שינויים מוסיפים, חלון deprecation) ו-schema registry ל-events." } }
  ],
  quiz: [
    { q: { en: "Which test double is a working lightweight implementation (e.g. an in-memory repository)?", he: "איזה test double הוא מימוש עובד וקליל (למשל repository בזיכרון)?" },
      options: [ { en: "Dummy", he: "Dummy" }, { en: "Stub", he: "Stub" }, { en: "Fake", he: "Fake" }, { en: "Mock", he: "Mock" } ],
      answer: 2, explain: { en: "Fakes really work, just not production-grade; stubs return canned values; mocks verify interactions.", he: "Fakes באמת עובדים, רק לא ברמת פרודקשן; stubs מחזירים ערכים קבועים; mocks מאמתים אינטראקציות." } },
    { q: { en: "Which test finds a memory leak that appears after 6 hours?", he: "איזו בדיקה תמצא דליפת זיכרון שמופיעה אחרי 6 שעות?" },
      options: [ { en: "Spike test", he: "Spike test" }, { en: "Soak test", he: "Soak test" }, { en: "Contract test", he: "Contract test" }, { en: "Unit test", he: "Unit test" } ],
      answer: 1, explain: { en: "Soak = sustained load for many hours to expose leaks and slow degradation.", he: "Soak = עומס מתמשך לשעות רבות כדי לחשוף דליפות והידרדרות איטית." } },
    { q: { en: "What does mutation testing measure that line coverage doesn't?", he: "מה mutation testing מודד ש-line coverage לא?" },
      options: [ { en: "Execution speed", he: "מהירות ריצה" }, { en: "Whether tests actually fail when the code's behavior changes", he: "האם הבדיקות באמת נכשלות כשהתנהגות הקוד משתנה" }, { en: "Number of tests", he: "מספר הבדיקות" }, { en: "Code style", he: "סגנון קוד" } ],
      answer: 1, explain: { en: "Coverage says code ran; surviving mutants show it wasn't checked.", he: "Coverage אומר שהקוד רץ; mutants ששרדו מראים שהוא לא נבדק." } },
    { q: { en: "Best way to validate a rewrite of a read API against real traffic with zero user impact?", he: "הדרך הכי טובה לאמת rewrite של API קריאה מול תנועה אמיתית בלי השפעה על משתמשים?" },
      options: [ { en: "Big-bang deploy on Friday", he: "Deploy בבת אחת ביום שישי" }, { en: "Shadow traffic with response diffing", he: "Shadow traffic עם השוואת תשובות" }, { en: "More unit tests", he: "יותר unit tests" }, { en: "Manual QA in staging", he: "QA ידני ב-staging" } ],
      answer: 1, explain: { en: "Mirror real requests to the new version, discard its output, compare — real coverage, no risk (for reads).", he: "משכפלים בקשות אמיתיות לגרסה החדשה, זורקים את הפלט, משווים — כיסוי אמיתי בלי סיכון (לקריאות)." } }
  ],
  related: ["pr-validate-yourself", "rel-deployments", "rel-chaos-engineering", "k8s-argo-rollouts", "cloud-cicd", "pr-idempotency"]
});

INFRA.lessons.push({
  id: "pr-validate-yourself",
  track: "principal",
  order: 5,
  icon: "🔍",
  level: 3,
  minutes: 19,
  title: { en: "Validating Your Own Design (Before Production Does It for You)", he: "לאמת את התכנון של עצמך (לפני שהפרודקשן יעשה את זה בשבילך)" },
  tldr: {
    en: "A principal assumes their design is wrong somewhere and goes hunting: write it down, run a pre-mortem, threat-model it, list failure modes, prototype the riskiest part, load-test the estimates, invite skeptics — and after launch, compare reality to the prediction.",
    he: "Principal מניח שהתכנון שלו שגוי איפשהו ויוצא לצוד: כותבים אותו, עושים pre-mortem, threat model, רשימת failure modes, prototype לחלק הכי מסוכן, load test להערכות, מזמינים ספקנים — ואחרי ההשקה משווים את המציאות לתחזית."
  },
  intro: {
    en: `<p>You finished the design for the new orders service and sent it to three colleagues you like working with. Ten minutes later all three have answered "LGTM". It feels great, and it should worry you: nobody reads a design in ten minutes, so nobody has checked it yet.</p>
<p>If the design has a mistake, somebody will find it. It can be you, this week, with a one-page document and a cheap experiment, or it can be production, in three months. By the end of this lesson you'll have six ways to look for the mistake yourself, and you'll know which one to use first.</p>`,
    he: `<p>סיימת את התכנון של שירות ההזמנות החדש ושלחת אותו לשלושה קולגות שאתה אוהב לעבוד איתם. אחרי עשר דקות שלושתם ענו "LGTM". זאת הרגשה נהדרת, והיא צריכה להדאיג אותך: אף אחד לא קורא design בעשר דקות, כלומר אף אחד עוד לא בדק אותו.</p>
<p>אם יש בתכנון טעות, מישהו ימצא אותה. זה יכול להיות אתה, השבוע, עם מסמך של עמוד אחד וניסוי זול, וזה יכול להיות הפרודקשן, בעוד שלושה חודשים. בסוף השיעור יהיו לך שש דרכים לחפש את הטעות בעצמך, ותדע באיזו להתחיל.</p>`
  },
  analogy: {
    en: "A pilot doesn't trust their memory or their confidence — they run a checklist before every takeoff, brief 'what we'll do if an engine fails on the runway' before it happens, practice failures in a simulator, and after landing, the flight data is reviewed. Experienced pilots use checklists more, not less. Self-validation is the engineer's pre-flight checklist and simulator.",
    he: "טייס לא סומך על הזיכרון או על הביטחון העצמי — עוברים צ'קליסט לפני כל המראה, עושים תדריך 'מה נעשה אם מנוע ייכשל על המסלול' לפני שזה קורה, מתרגלים תקלות בסימולטור, ואחרי הנחיתה מנתחים את נתוני הטיסה. טייסים מנוסים משתמשים יותר בצ'קליסטים, לא פחות. אימות עצמי הוא הצ'קליסט והסימולטור של המהנדס."
  },
  sections: [
    {
      h: { en: "Write it down: design doc and ADRs", he: "לכתוב: design doc ו-ADRs" },
      body: {
        en: `<p>The first check costs nothing but time: write the design down. A vague idea can feel complete in your head, but it doesn't survive being written precisely. Somewhere in the middle of a paragraph you stop and ask "wait, what happens on retry?", and it's much better to ask that before the code exists.</p>
<p>The design doc describes the whole system. For each significant decision inside it, also write an <strong>ADR</strong> (Architecture Decision Record): one page, numbered, and never edited after it's accepted. If you change your mind, you write a new one. Here is the ADR for the database of our orders service. As you read, look for the line that will still be useful in three years:</p>
<pre># ADR-014: Use Postgres (not DynamoDB) for the orders store
Status: Accepted (2026-11-10)   Deciders: orders team, platform, data
Context:
  Orders need multi-row transactions (order + items + outbox), ad-hoc
  queries from support, ~700 writes/s peak, 2 TB in 3 years.
Options:
  A) Postgres (Aurora) — ACID, SQL, team knows it; vertical limit ~20k w/s
  B) DynamoDB — infinite scale, single-digit ms; no ad-hoc queries,
     transactions limited to 100 items, team has no experience
Decision: A. Re-evaluate if sustained writes &gt; 5k/s or data &gt; 10 TB.
Consequences:
  + simple outbox in same transaction; + support can query read replica
  - must plan partitioning (by created_at) at ~2 TB
  - single-writer; failover ~30 s (acceptable per SLO 99.95%)</pre>
<p>The line is the one that starts with "Decision", and specifically its second half, the <strong>re-evaluation trigger</strong>. It turns "we might outgrow it" into an alarm you can measure. The rest of the page tells future readers <em>why</em> and not only <em>what</em>, which stops the familiar cycle of "let's rewrite it, nobody knows why it's like this".</p>
<p>Now the design is on paper, and it looks convincing. That's a good moment to assume it failed.</p>`,
        he: `<p>הבדיקה הראשונה עולה רק זמן: לכתוב את התכנון. רעיון מעורפל יכול להרגיש שלם בראש, אבל הוא לא שורד כתיבה מדויקת. באמצע פסקה אתה עוצר ושואל "רגע, מה קורה ב-retry?", והרבה יותר טוב לשאול את זה לפני שיש קוד.</p>
<p>ה-design doc מתאר את המערכת כולה. לכל החלטה משמעותית בתוכו כותבים גם <strong>ADR</strong> (קיצור של Architecture Decision Record): עמוד אחד, ממוספר, שלא עורכים אחרי שהתקבל. אם שינית את דעתך, אתה כותב ADR חדש. זה ה-ADR על ה-database של שירות ההזמנות שלנו. בזמן הקריאה, חפש את השורה שתהיה שימושית גם בעוד שלוש שנים:</p>
<pre># ADR-014: Use Postgres (not DynamoDB) for the orders store
Status: Accepted (2026-11-10)   Deciders: orders team, platform, data
Context:
  Orders need multi-row transactions (order + items + outbox), ad-hoc
  queries from support, ~700 writes/s peak, 2 TB in 3 years.
Options:
  A) Postgres (Aurora) — ACID, SQL, team knows it; vertical limit ~20k w/s
  B) DynamoDB — infinite scale, single-digit ms; no ad-hoc queries,
     transactions limited to 100 items, team has no experience
Decision: A. Re-evaluate if sustained writes &gt; 5k/s or data &gt; 10 TB.
Consequences:
  + simple outbox in same transaction; + support can query read replica
  - must plan partitioning (by created_at) at ~2 TB
  - single-writer; failover ~30 s (acceptable per SLO 99.95%)</pre>
<p>זאת השורה שמתחילה ב-"Decision", ובעיקר החצי השני שלה, <strong>ה-trigger להערכה מחדש</strong>. הוא הופך את "אולי נגדל מעבר לזה" לאזעקה שאפשר למדוד. שאר העמוד מספר לקוראים עתידיים <em>למה</em> ולא רק <em>מה</em>, וזה עוצר את המעגל המוכר של "בואו נשכתב, אף אחד לא יודע למה זה ככה".</p>
<p>עכשיו התכנון כתוב, והוא נראה משכנע. זה רגע טוב להניח שהוא נכשל.</p>`
      }
    },
    {
      h: { en: "Pre-mortem, threat model, failure modes", he: "Pre-mortem, threat model, failure modes" },
      body: {
        en: `<p>Ask a team "do you see any risks?" and you'll get polite silence. Psychologist Gary Klein suggested a different question, called a <strong>pre-mortem</strong>. Gather the team and say: "It's 6 months from now. This project failed badly. Write down why."</p>
<p>When the failure is a given, people say what they were too polite to raise in a normal review. Typical answers are "the vendor's rate limit was 10x lower than we assumed", "the migration took 4 months, not 4 weeks" and "nobody owned on-call". Each one is a task you can start today.</p>
<p>A pre-mortem finds what people already suspect. To find what nobody thought about, you need a checklist. For security, that is a <strong>threat model</strong>, and <strong>STRIDE</strong> is a common one. Take each data flow in your diagram and ask these six questions about it:</p>
<table>
<tr><th>Threat</th><th>Question</th><th>Typical mitigation</th></tr>
<tr><td><strong>S</strong>poofing</td><td>Can someone pretend to be a user/service?</td><td>OIDC, mTLS, signed webhooks</td></tr>
<tr><td><strong>T</strong>ampering</td><td>Can data be modified in transit/at rest?</td><td>TLS, checksums, immutable logs</td></tr>
<tr><td><strong>R</strong>epudiation</td><td>Can someone deny an action?</td><td>Audit log with actor + time</td></tr>
<tr><td><strong>I</strong>nfo disclosure</td><td>Can data leak?</td><td>Least privilege, encryption, PII redaction</td></tr>
<tr><td><strong>D</strong>enial of service</td><td>Can it be overwhelmed?</td><td>Rate limits, quotas, WAF, autoscaling caps</td></tr>
<tr><td><strong>E</strong>levation of privilege</td><td>Can a user become admin?</td><td>Authz checks server-side, tenant isolation tests</td></tr>
</table>
<p>For the orders service, one flow is the payment provider calling your webhook. The first row alone gives you a question to answer: how do you know that the call really came from the provider?</p>
<p>Attackers are not the only thing that breaks systems. Parts also fail by themselves, and for that there is <strong>FMEA-lite</strong> (failure mode and effects analysis). For each component, write how it fails, what the effect is, how you would detect it and what reduces the damage. The last column is a score, Severity × Likelihood, and you fix the highest ones first:</p>
<pre>Component     Failure            Effect                 Detect              Mitigation             S×L
Payments API  +2 s latency       threads exhausted      p99, pool usage     timeout 800ms + breaker  9
Postgres      primary failover   30 s write errors      error rate          retry w/ idempotency     6
Kafka         consumer lag 1h    emails late            lag alert           scale consumers, DLQ     4
Redis         evicts hot keys    DB load x5             hit ratio drop      size +30%, TTL jitter    6
Deploy        bad config         100% errors            canary analysis     auto-rollback            8</pre>
<p>In this table the first thing to fix is a payments API that becomes slow, not one that goes down, and right after it comes your own deploy. Many people would have started with the database failover, and that's exactly why you write the scores.</p>
<p>You now have a list of worries. You can't test them all, so which one comes first?</p>`,
        he: `<p>תשאל צוות "אתם רואים סיכונים?" ותקבל שתיקה מנומסת. הפסיכולוג Gary Klein הציע שאלה אחרת, שנקראת <strong>pre-mortem</strong>. אוספים את הצוות ואומרים: "אנחנו 6 חודשים קדימה. הפרויקט נכשל בגדול. תכתבו למה."</p>
<p>כשהכישלון הוא עובדה, אנשים אומרים את מה שהיו מנומסים מכדי להעלות ב-review רגיל. תשובות טיפוסיות הן "ה-rate limit של הספק היה נמוך פי 10 ממה שהנחנו", "המיגרציה לקחה 4 חודשים, לא 4 שבועות" ו"לאף אחד לא היה ownership על ה-on-call". כל תשובה כזאת היא משימה שאפשר להתחיל היום.</p>
<p>ה-pre-mortem מוצא את מה שאנשים כבר חושדים בו. כדי למצוא את מה שאף אחד לא חשב עליו צריך צ'קליסט. באבטחה זה <strong>threat model</strong>, ואחד הנפוצים הוא <strong>STRIDE</strong>. קח כל זרימת דאטה בדיאגרמה שלך ושאל עליה את שש השאלות האלה:</p>
<table>
<tr><th>איום</th><th>שאלה</th><th>מיטיגציה טיפוסית</th></tr>
<tr><td><strong>S</strong>poofing</td><td>מישהו יכול להתחזות למשתמש/שירות?</td><td>OIDC, mTLS, webhooks חתומים</td></tr>
<tr><td><strong>T</strong>ampering</td><td>אפשר לשנות דאטה בתעבורה/באחסון?</td><td>TLS, checksums, לוגים בלתי ניתנים לשינוי</td></tr>
<tr><td><strong>R</strong>epudiation</td><td>מישהו יכול להכחיש פעולה?</td><td>Audit log עם actor + זמן</td></tr>
<tr><td><strong>I</strong>nfo disclosure</td><td>דאטה יכול לדלוף?</td><td>Least privilege, הצפנה, השחרת PII</td></tr>
<tr><td><strong>D</strong>enial of service</td><td>אפשר להציף את זה?</td><td>Rate limits, quotas, WAF, תקרות ל-autoscaling</td></tr>
<tr><td><strong>E</strong>levation of privilege</td><td>משתמש יכול להפוך לאדמין?</td><td>בדיקות authz בצד השרת, בדיקות בידוד tenants</td></tr>
</table>
<p>בשירות ההזמנות, אחת הזרימות היא ספק התשלומים שקורא ל-webhook שלך. כבר השורה הראשונה נותנת לך שאלה לענות עליה: איך אתה יודע שהקריאה באמת הגיעה מהספק?</p>
<p>לא רק תוקפים שוברים מערכות. רכיבים נכשלים גם לבד, ובשביל זה יש <strong>FMEA-lite</strong> (קיצור של failure mode and effects analysis). לכל רכיב רושמים איך הוא נכשל, מה ההשפעה, איך תזהה את זה ומה מקטין את הנזק. העמודה האחרונה היא ציון, חומרה × סבירות, ומתקנים קודם את הציונים הגבוהים:</p>
<pre>Component     Failure            Effect                 Detect              Mitigation             S×L
Payments API  +2 s latency       threads exhausted      p99, pool usage     timeout 800ms + breaker  9
Postgres      primary failover   30 s write errors      error rate          retry w/ idempotency     6
Kafka         consumer lag 1h    emails late            lag alert           scale consumers, DLQ     4
Redis         evicts hot keys    DB load x5             hit ratio drop      size +30%, TTL jitter    6
Deploy        bad config         100% errors            canary analysis     auto-rollback            8</pre>
<p>בטבלה הזאת הדבר הראשון לתקן הוא API של תשלומים שנהיה איטי, לא כזה שנופל, ומיד אחריו ה-deploy שלך עצמך. הרבה אנשים היו מתחילים מה-failover של ה-database, ובדיוק בגלל זה כותבים את הציונים.</p>
<p>עכשיו יש לך רשימת דאגות. אי אפשר לבדוק את כולן, אז מה קודם?</p>`
      }
    },
    {
      h: { en: "Prove the riskiest assumption first: spikes, prototypes, load tests", he: "להוכיח קודם את ההנחה הכי מסוכנת: spikes, prototypes, load tests" },
      body: {
        en: `<p>Rank your assumptions by <em>(probability it's wrong) × (cost if wrong)</em>. The one at the top gets a <strong>spike</strong>: a throwaway experiment, limited to 1–5 days, that answers one question. Not "is the design good?", but something a measurement can answer:</p>
<ul>
<li>"Can Postgres handle 3k inserts/s with our 4 indexes?" → pgbench with a realistic schema, 30 min.</li>
<li>"Does the vendor's API really support 50 req/s?" → call their sandbox and read the rate-limit headers.</li>
<li>"Will p99 stay &lt; 300 ms with 3 sequential service calls?" → stub the services with realistic latency distributions, and measure.</li>
<li>"Can we migrate 2 TB online?" → a dry run of the backfill on a snapshot, then extrapolate the time.</li>
</ul>
<p>Then put <strong>measured next to estimated</strong>. If your napkin said 800 req/s per core and the prototype gives 150, the design changes now, while a change is cheap. A principal is rarely right about every number. They know which numbers matter, and they check those early.</p>
<p>A spike proves that the design is valid today. A year from now, somebody will add a quick import that breaks it. <strong>Architecture fitness functions</strong> are automated checks in CI that keep it valid: "p99 of the checkout benchmark &lt; 300 ms", "no service imports another service's DB package" (ArchUnit, dependency-cruiser), "container image &lt; 300 MB", "no public S3 buckets" (OPA/Conftest).</p>
<blockquote>💡 Real world: Amazon's "working backwards" and Google's design review both expect you to name the riskiest assumption explicitly. A reviewer's favourite question is "what's the part you're least sure about, and how did you test it?"</blockquote>
<p>All of this you can do alone, and that is also the weakness. You can't test an assumption that you don't know you made.</p>`,
        he: `<p>דרג את ההנחות שלך לפי <em>(הסיכוי שהיא שגויה) × (המחיר אם היא שגויה)</em>. ההנחה שבראש הרשימה מקבלת <strong>spike</strong>: ניסוי שזורקים בסופו, מוגבל ל-1-5 ימים, שעונה על שאלה אחת. לא "האם התכנון טוב?", אלא משהו שמדידה יכולה לענות עליו:</p>
<ul>
<li>"Postgres יחזיק 3k inserts/s עם 4 האינדקסים שלנו?" ← pgbench עם schema מציאותי, 30 דקות.</li>
<li>"ה-API של הספק באמת תומך ב-50 req/s?" ← קוראים ל-sandbox שלו ומסתכלים ב-headers של ה-rate limit.</li>
<li>"ה-p99 יישאר מתחת ל-300 ms עם 3 קריאות סדרתיות לשירותים?" ← עושים stubs לשירותים עם התפלגויות latency מציאותיות, ומודדים.</li>
<li>"אפשר להעביר 2 TB online?" ← עושים dry run של ה-backfill על snapshot, ומחשבים ממנו את הזמן המלא.</li>
</ul>
<p>אחר כך שים את <strong>מה שנמדד ליד מה שהוערך</strong>. אם המפית אמרה 800 req/s ל-core וה-prototype נותן 150, התכנון משתנה עכשיו, כשהשינוי עוד זול. principal כמעט אף פעם לא צודק בכל המספרים. הוא יודע אילו מספרים חשובים, ובודק אותם מוקדם.</p>
<p>ה-spike מוכיח שהתכנון תקף היום. בעוד שנה מישהו יוסיף import מהיר ששובר אותו. <strong>Architecture fitness functions</strong> הן בדיקות אוטומטיות ב-CI ששומרות עליו: "p99 של ה-benchmark של checkout &lt; 300 ms", "אף service לא מייבא את חבילת ה-DB של service אחר" (ArchUnit, dependency-cruiser), "image של container &lt; 300 MB", "אין S3 buckets ציבוריים" (OPA/Conftest).</p>
<blockquote>💡 מהשטח: גם ה-"working backwards" של Amazon וגם ה-design review של Google מצפים שתגיד במפורש מה ההנחה הכי מסוכנת. השאלה האהובה על reviewers: "מה החלק שאתה הכי פחות בטוח בו, ואיך בדקת אותו?"</blockquote>
<p>את כל זה אפשר לעשות לבד, וזאת גם החולשה. אי אפשר לבדוק הנחה שאתה לא יודע שהנחת.</p>`
      }
    },
    {
      h: { en: "Invite skeptics: review, red team, explain it to a junior", he: "להזמין ספקנים: review, red team, להסביר לג'וניור" },
      body: {
        en: `<p>This is where the three "LGTM" answers failed you. Friendly reviewers give friendly reviews, so <strong>pick people who will disagree</strong>: the SRE who will be paged, the security engineer, the DBA, a principal from another org.</p>
<p>Then <strong>ask for a specific attack</strong>. "Please try to break the consistency story in section 4" gets better feedback than "LGTM?", because it gives the reader a place to start and permission to be critical. You can go further and <strong>red team the design</strong>: for one hour, one person's job is to argue for the option you rejected. If they win, you learned something while it was still cheap.</p>
<p>The opposite audience is just as useful. <strong>Explain the design to a junior in 5 minutes</strong> on a whiteboard. If you can't, either you don't understand it yet or it's too complex, and a system you can't explain will be operated badly at 3 a.m.</p>
<p>Reviewers won't always agree in the end, and they don't have to. <strong>Disagree and commit</strong>: decide, and record the objection in the doc ("X preferred DynamoDB because..."). If the re-evaluation trigger fires one day, that sentence is where you start.</p>
<p>Before you send the doc to anybody, go over it with this list of <strong>design smells</strong>. None of them proves a mistake, but each deserves a second look:</p>
<table>
<tr><th>Smell</th><th>Usually means</th></tr>
<tr><td>Two services write the same table</td><td>Hidden coupling; unclear ownership</td></tr>
<tr><td>Synchronous chain of 5+ calls in a user request</td><td>Availability = product of all; latency adds up</td></tr>
<tr><td>"We'll add retries" without idempotency</td><td>Duplicate charges/emails</td></tr>
<tr><td>No timeout mentioned anywhere</td><td>One slow dependency takes everything down</td></tr>
<tr><td>A new technology nobody on the team has run</td><td>Operational risk &gt; benefit, unless that IS the bet</td></tr>
<tr><td>"Exactly once" claimed casually</td><td>Misunderstanding of delivery semantics</td></tr>
<tr><td>No rollback plan for the migration</td><td>One-way door taken blindly</td></tr>
<tr><td>Cost not estimated</td><td>Surprise bill in month 2</td></tr>
</table>
<p>Try the list on the last design you approved. Most people find at least one row, and very often it's the timeout.</p>
<p>The design is now written, attacked, tested and reviewed. You build it, it goes live, and most teams stop here.</p>`,
        he: `<p>כאן שלושת ה-"LGTM" אכזבו אותך. reviewers ידידותיים נותנים reviews ידידותיים, ולכן <strong>בחר אנשים שיחלקו עליך</strong>: ה-SRE שיקבל את ה-page, מהנדס האבטחה, ה-DBA ו-principal מארגון אחר.</p>
<p>אחר כך <strong>בקש התקפה ספציפית</strong>. "בבקשה תנסה לשבור את סיפור ה-consistency בסעיף 4" מקבל פידבק טוב יותר מ-"LGTM?", כי הוא נותן לקורא מקום להתחיל ממנו ורשות להיות ביקורתי. אפשר ללכת רחוק יותר ולעשות <strong>red team לתכנון</strong>: במשך שעה, התפקיד של אדם אחד הוא לטעון בעד האופציה שדחית. אם הוא ניצח, למדת משהו כשזה עוד היה זול.</p>
<p>הקהל ההפוך שימושי לא פחות. <strong>הסבר את התכנון לג'וניור ב-5 דקות</strong> על לוח. אם אתה לא מצליח, או שאתה עוד לא מבין אותו או שהוא מורכב מדי, ומערכת שאי אפשר להסביר יתפעלו רע ב-3 בלילה.</p>
<p>בסוף ה-reviewers לא תמיד יסכימו, והם גם לא חייבים. <strong>Disagree and commit</strong>: מחליטים, ורושמים את ההתנגדות במסמך ("X העדיף DynamoDB כי..."). אם יום אחד ה-trigger להערכה מחדש יופעל, מהמשפט הזה מתחילים.</p>
<p>לפני שאתה שולח את המסמך למישהו, עבור עליו עם הרשימה הזאת של <strong>design smells</strong>. אף אחד מהם לא מוכיח שיש טעות, אבל כל אחד מצדיק מבט נוסף:</p>
<table>
<tr><th>Smell</th><th>בדרך כלל אומר</th></tr>
<tr><td>שני שירותים כותבים לאותה טבלה</td><td>צימוד נסתר; ownership לא ברור</td></tr>
<tr><td>שרשרת סינכרונית של 5+ קריאות בבקשת משתמש</td><td>זמינות = מכפלה של כולם; latency מצטבר</td></tr>
<tr><td>"נוסיף retries" בלי אידמפוטנטיות</td><td>חיובים/מיילים כפולים</td></tr>
<tr><td>אין timeout מוזכר בשום מקום</td><td>dependency איטי אחד מפיל הכול</td></tr>
<tr><td>טכנולוגיה חדשה שאף אחד בצוות לא הריץ</td><td>סיכון תפעולי &gt; תועלת, אלא אם זה בדיוק ההימור</td></tr>
<tr><td>"Exactly once" נטען בקלות</td><td>אי-הבנה של סמנטיקת מסירה</td></tr>
<tr><td>אין תוכנית rollback למיגרציה</td><td>דלת חד-כיוונית שנלקחה בעיניים עצומות</td></tr>
<tr><td>עלות לא הוערכה</td><td>חשבון מפתיע בחודש 2</td></tr>
</table>
<p>נסה את הרשימה על התכנון האחרון שאישרת. רוב האנשים מוצאים לפחות שורה אחת, ולעתים קרובות זה ה-timeout.</p>
<p>עכשיו התכנון כתוב, הותקף, נבדק ועבר review. בונים אותו, הוא עולה לאוויר, ורוב הצוותים עוצרים כאן.</p>`
      }
    },
    {
      h: { en: "After launch: did reality match the prediction?", he: "אחרי ההשקה: המציאות התאימה לתחזית?" },
      body: {
        en: `<p>One check is left, and it's the one most engineers skip: was the prediction right? 30 and 90 days after launch, add a table to the design doc with what you predicted next to what happened. This is day 30 of the orders service:</p>
<pre>Metric               Predicted        Actual (day 30)   Delta  Action
peak QPS             3,000            4,100             +37%   peak factor was 4, not 3
p99 POST /orders     &lt; 400 ms         310 ms            ok
DB CPU at peak       &lt; 60%            72%               +12pt  add read replica for support queries
cost / month         $28k             $41k              +46%   NAT egress to vendor; add PrivateLink
pages / week         &lt; 2              6                 x3     4 were noisy lag alerts -&gt; burn-rate</pre>
<p>Only one row out of five came out as planned, and that's a normal result. Traffic was higher than expected because the peak factor was 4 and not 3. The cost was 46% higher because nobody had thought about NAT egress to the vendor. Every miss has an action next to it.</p>
<p>The table does two things for you. It calibrates your estimates, because you learn your own systematic errors; most people underestimate the peak factor and the cost. It also teaches the organization to trust your numbers, since they can see that you check them. While you're there, go over the re-evaluation triggers in your ADRs and see if any of them fired.</p>
<blockquote>⚠️ Production tip: Make "prediction vs actual" a standard section of your design-doc template. It costs 30 minutes per project and is one of the strongest signals of principal-level ownership.</blockquote>
<p>So, back to the three "LGTM" answers. Next time, send the same document to the SRE and the DBA, tell them which assumption scares you and what the spike measured, and ask them to break section 4. You'll get fewer compliments and a better design.</p>
<p>If you remember one thing: assume you're wrong somewhere, and look first where being wrong is both likely and expensive. To write a document that invites this kind of review, continue with <a href="#/lesson/staff-design-docs">design docs</a>. For the last checks before launch, read <a href="#/lesson/staff-production-readiness">production readiness</a>.</p>`,
        he: `<p>נשארה בדיקה אחת, וזאת הבדיקה שרוב המהנדסים מדלגים עליה: האם התחזית הייתה נכונה? 30 ו-90 יום אחרי ההשקה, הוסף ל-design doc טבלה עם מה שחזית ליד מה שקרה. זה היום ה-30 של שירות ההזמנות:</p>
<pre>Metric               Predicted        Actual (day 30)   Delta  Action
peak QPS             3,000            4,100             +37%   peak factor was 4, not 3
p99 POST /orders     &lt; 400 ms         310 ms            ok
DB CPU at peak       &lt; 60%            72%               +12pt  add read replica for support queries
cost / month         $28k             $41k              +46%   NAT egress to vendor; add PrivateLink
pages / week         &lt; 2              6                 x3     4 were noisy lag alerts -&gt; burn-rate</pre>
<p>רק שורה אחת מתוך חמש יצאה לפי התכנון, וזאת תוצאה רגילה. ה-traffic היה גבוה מהצפוי כי מקדם השיא היה 4 ולא 3. העלות הייתה גבוהה ב-46% כי אף אחד לא חשב על NAT egress אל הספק. ליד כל פספוס כתובה פעולה.</p>
<p>הטבלה עושה בשבילך שני דברים. היא מכיילת את ההערכות שלך, כי אתה לומד מה הטעויות הקבועות שלך; רוב האנשים מעריכים בחסר את מקדם השיא ואת העלות. היא גם מלמדת את הארגון לסמוך על המספרים שלך, כי רואים שאתה בודק אותם. באותה הזדמנות, עבור על ה-triggers להערכה מחדש שב-ADRs ובדוק אם אחד מהם הופעל.</p>
<blockquote>⚠️ טיפ לפרודקשן: הפוך את "תחזית מול בפועל" לסעיף קבוע בתבנית ה-design doc. זה עולה 30 דקות לפרויקט, וזה אחד הסימנים הכי חזקים ל-ownership ברמת principal.</blockquote>
<p>נחזור לשלושת ה-"LGTM". בפעם הבאה שלח את אותו מסמך ל-SRE ול-DBA, ספר להם איזו הנחה מפחידה אותך ומה ה-spike מדד, ובקש מהם לשבור את סעיף 4. תקבל פחות מחמאות ותכנון טוב יותר.</p>
<p>אם תזכור דבר אחד: הנח שאתה טועה איפשהו, וחפש קודם במקום שבו הטעות גם סבירה וגם יקרה. כדי לכתוב מסמך שמזמין review כזה, המשך אל השיעור על <a href="#/lesson/staff-design-docs">design docs</a>. על הבדיקות האחרונות לפני ההשקה, קרא את השיעור על <a href="#/lesson/staff-production-readiness">production readiness</a>.</p>`
      }
    }
  ],
  diagram: `  idea
   |
   v
 WRITE IT ---> design doc + ADRs (with re-evaluation triggers)
   |
   v
 ATTACK IT --> pre-mortem | STRIDE | FMEA table | design-smell checklist
   |
   v
 PROVE IT ---> spike the riskiest assumption -> measured vs estimated
   |              (load test, vendor sandbox, migration dry-run)
   v
 REVIEW IT --> skeptics, red team, explain to a junior, record dissent
   |
   v
 GUARD IT ---> fitness functions in CI (latency budget, deps, policy)
   |
   v
 CHECK IT ---> day 30/90: predicted vs actual -> calibrate yourself
   \\______________________ feedback into next design ___________/`,
  handsOn: [
    { cmd: "mkdir -p docs/adr && printf '# ADR-001: <title>\\nStatus: Proposed\\nContext:\\nOptions:\\nDecision:\\nRe-evaluate if:\\nConsequences:\\n' > docs/adr/0001-template.md", what: { en: "Start an ADR log in your repo with a 're-evaluate if' line in the template.", he: "פותחים ADR log ב-repo עם שורת 're-evaluate if' בתבנית." } },
    { cmd: "pgbench -i -s 50 && pgbench -c 32 -j 8 -T 300 -P 30", what: { en: "A 5-minute spike to check a DB throughput assumption before committing to the design.", he: "Spike של 5 דקות לבדוק הנחה על throughput של DB לפני שמתחייבים לתכנון." } },
    { cmd: "npx depcruise src --validate .dependency-cruiser.js", what: { en: "A fitness function: fail CI when a module imports something the architecture forbids.", he: "Fitness function: מכשילים את ה-CI כשמודול מייבא משהו שהארכיטקטורה אוסרת." } }
  ],
  mnemonic: {
    en: "\"Write it, Attack it, Prove it, Review it, Guard it, Check it.\" (WAPRGC — 'We Always Prove, Review, Guard, Check.')",
    he: "\"לכתוב, לתקוף, להוכיח, לעבור review, לשמור, לבדוק.\" — מניחים שאתה טועה איפשהו, ויוצאים לחפש איפה."
  },
  pitfalls: [
    { en: "Choosing friendly reviewers and asking 'any comments?' — you get approval, not validation.", he: "לבחור reviewers ידידותיים ולשאול 'יש הערות?' — מקבלים אישור, לא אימות." },
    { en: "Prototyping the easy parts (the UI, the happy path) instead of the riskiest assumption.", he: "לעשות prototype לחלקים הקלים (UI, ה-happy path) במקום להנחה הכי מסוכנת." },
    { en: "ADRs without context or rejected options — a decision without its 'why' gets reversed by the next person.", he: "ADRs בלי הקשר או בלי האופציות שנדחו — החלטה בלי ה'למה' שלה תתהפך ע\"י הבא בתור." },
    { en: "Never comparing launch metrics to the estimate — you never learn your biases and repeat them.", he: "אף פעם לא להשוות מדדי השקה להערכה — לא לומדים את ההטיות וחוזרים עליהן." }
  ],
  interview: [
    { q: { en: "How do you know your design is right before building it?", he: "איך יודעים שהתכנון נכון לפני שבונים אותו?" },
      a: { en: "You never fully know; you reduce risk systematically: write it down with explicit assumptions, identify the riskiest ones and spike them with measurements, run a pre-mortem and threat model, list failure modes with detection/mitigation, get adversarial review from the people who'll operate and secure it, add fitness functions so it stays valid, and after launch compare predictions to actuals.", he: "אף פעם לא יודעים לגמרי; מקטינים סיכון באופן שיטתי: כותבים עם הנחות מפורשות, מזהים את המסוכנות ועושים להן spike עם מדידות, מריצים pre-mortem ו-threat model, רושמים failure modes עם זיהוי/מיטיגציה, מקבלים review עוין מאלה שיתפעלו ויאבטחו, מוסיפים fitness functions כדי שהתכנון יישאר תקף, ואחרי ההשקה משווים תחזיות לבפועל." } },
    { q: { en: "Tell me about a time your estimate was wrong.", he: "ספר על פעם שההערכה שלך הייתה שגויה." },
      a: { en: "Strong answers own the miss, show detection ('our day-30 review showed peak was 4x not 3x'), the fix, and the systemic change ('we now derive peak factor from p99-per-minute history, not intuition'). The interviewer is testing calibration and learning, not perfection.", he: "תשובות חזקות לוקחות אחריות על הפספוס, מראות איך זוהה ('ה-review של יום 30 הראה שהשיא היה x4 ולא x3'), את התיקון, ואת השינוי המערכתי ('היום אנחנו גוזרים מקדם שיא מהיסטוריית p99 לדקה, לא מאינטואיציה'). המראיין בודק כיול ולמידה, לא שלמות." } }
  ],
  quiz: [
    { q: { en: "What's the purpose of a pre-mortem?", he: "מה המטרה של pre-mortem?" },
      options: [ { en: "Assign blame after an outage", he: "להאשים מישהו אחרי השבתה" }, { en: "Imagine the project already failed and list why, to surface hidden risks", he: "לדמיין שהפרויקט כבר נכשל ולרשום למה, כדי לחשוף סיכונים נסתרים" }, { en: "Estimate cost", he: "להעריך עלות" }, { en: "Write unit tests", he: "לכתוב unit tests" } ],
      answer: 1, explain: { en: "Treating failure as a given unlocks concerns people otherwise keep to themselves.", he: "להתייחס לכישלון כעובדה משחרר חששות שאנשים אחרת שומרים לעצמם." } },
    { q: { en: "In STRIDE, an audit log mainly mitigates…", he: "ב-STRIDE, audit log בעיקר מטפל ב-…" },
      options: [ { en: "Spoofing", he: "Spoofing" }, { en: "Repudiation", he: "Repudiation" }, { en: "Denial of service", he: "Denial of service" }, { en: "Tampering", he: "Tampering" } ],
      answer: 1, explain: { en: "Repudiation = denying you did something; an audit trail with actor and time proves it.", he: "Repudiation = להכחיש שעשית משהו; audit trail עם actor וזמן מוכיח את זה." } },
    { q: { en: "Which assumption should get the first spike/prototype?", he: "איזו הנחה צריכה לקבל את ה-spike הראשון?" },
      options: [ { en: "The easiest to test", he: "הכי קלה לבדיקה" }, { en: "The one with the highest (probability wrong × cost if wrong)", he: "זו עם (הסיכוי שהיא שגויה × המחיר אם שגויה) הכי גבוה" }, { en: "The UI layout", he: "ה-layout של ה-UI" }, { en: "Whatever the manager likes", he: "מה שהמנהל אוהב" } ],
      answer: 1, explain: { en: "Spend validation effort where being wrong is both likely and expensive.", he: "משקיעים מאמץ אימות איפה שלטעות זה גם סביר וגם יקר." } },
    { q: { en: "What makes an ADR especially useful years later?", he: "מה הופך ADR לשימושי במיוחד שנים אחר כך?" },
      options: [ { en: "Its length", he: "האורך שלו" }, { en: "Context, rejected options and an explicit re-evaluation trigger", he: "הקשר, אופציות שנדחו, ו-trigger מפורש להערכה מחדש" }, { en: "A nice diagram only", he: "רק דיאגרמה יפה" }, { en: "Being editable by anyone at any time", he: "שכל אחד יכול לערוך אותו בכל זמן" } ],
      answer: 1, explain: { en: "The 'why' and 'when to revisit' are what future engineers need.", he: "ה'למה' וה'מתי לחזור לזה' הם מה שמהנדסים עתידיים צריכים." } }
  ],
  related: ["pr-architect-questions", "pr-sizing", "pr-test-strategy", "staff-design-docs", "staff-production-readiness", "pr-principal-playbook"]
});

INFRA.lessons.push({
  id: "pr-observability-plan",
  track: "principal",
  order: 6,
  icon: "📡",
  level: 3,
  minutes: 20,
  title: { en: "The Day-1 Monitoring & Logging Plan for a New System", he: "תוכנית ה-Monitoring וה-Logging של היום הראשון למערכת חדשה" },
  tldr: {
    en: "Decide what 'healthy' means (SLIs/SLOs) before you instrument; then give every component its RED/USE metrics, emit structured logs with a trace ID, propagate context everywhere with OpenTelemetry, alert on user-facing symptoms via burn rate, and budget for cardinality and retention.",
    he: "מחליטים מה זה 'בריא' (SLIs/SLOs) לפני שמכשירים; אחר כך נותנים לכל רכיב metrics של RED/USE, מוציאים לוגים מובנים עם trace ID, מעבירים context לכל מקום עם OpenTelemetry, מתריעים על סימפטומים שהמשתמש מרגיש לפי burn rate, ומתקצבים cardinality ו-retention."
  },
  intro: {
    en: `<p>On Friday, support asks a simple question: why haven't customers received order confirmation emails since Tuesday? You open the dashboard. It has 40 panels and every one of them is green. CPU is fine, memory is fine, no alert fired all week.</p>
<p>The team didn't forget monitoring. They installed a tool, turned on everything it offers, and never decided what "working" means for a customer. In this lesson we'll build the plan in the other order: first what healthy means, then which metrics, logs and traces prove it, and only then who gets woken up. At the end you'll have a plan you can put in a design doc.</p>`,
    he: `<p>ביום שישי ה-support שואל שאלה פשוטה: למה לקוחות לא מקבלים מיילים של אישור הזמנה מאז יום שלישי? אתה פותח את ה-dashboard. יש בו 40 פאנלים, וכולם ירוקים. ה-CPU בסדר, הזיכרון בסדר, ואף alert לא יצא כל השבוע.</p>
<p>הצוות לא שכח monitoring. הוא התקין כלי, הדליק את כל מה שיש בו, ואף פעם לא החליט מה זה "עובד" בשביל לקוח. בשיעור הזה נבנה את התוכנית בסדר ההפוך: קודם מה זה בריא, אחר כך אילו metrics, לוגים ו-traces מוכיחים את זה, ורק בסוף את מי מעירים. בסיום תהיה לך תוכנית שאפשר לשים ב-design doc.</p>`
  },
  analogy: {
    en: "A hospital ward. Vital signs on a monitor for every bed (metrics: heart rate, blood pressure — cheap, continuous, numeric). The nurse's chart with timestamped notes (logs: detailed, per event). The patient's wristband ID that follows them from ER to X-ray to surgery so every department's notes can be joined (trace ID). And alarms that ring only for things that need a human now — 'heart stopped', not 'patient turned over' (symptom-based alerting). A ward with monitors but no wristbands can't tell you why a patient got worse.",
    he: "מחלקה בבית חולים. סימנים חיוניים על מוניטור לכל מיטה (metrics: דופק, לחץ דם — זול, רציף, מספרי). הגיליון של האחות עם הערות עם חותמת זמן (logs: מפורט, לכל אירוע). הצמיד עם ה-ID של המטופל שעובר איתו ממיון לרנטגן לניתוח כדי שאפשר לחבר את ההערות של כל מחלקה (trace ID). ואזעקות שמצלצלות רק על דברים שדורשים אדם עכשיו — 'הלב נעצר', לא 'המטופל הסתובב' (התראות מבוססות סימפטום). מחלקה עם מוניטורים אבל בלי צמידים לא יכולה להגיד למה מטופל הידרדר."
  },
  sections: [
    {
      h: { en: "Start from SLIs and SLOs, not from tools", he: "מתחילים מ-SLIs ו-SLOs, לא מכלים" },
      body: {
        en: `<p>Before you choose Prometheus or Datadog, write down what users experience and what "good" means. An <strong>SLI</strong> (service level indicator) is the measurement, and an <strong>SLO</strong> (service level objective) is the target you set for it. Do it for each critical journey. Our shop has two, and the second one is the email that nobody was watching:</p>
<pre>Journey: place order
SLI  availability = good requests / valid requests
       good = HTTP status &lt; 500 AND not timed out, measured at the load balancer
SLI  latency      = requests with duration &lt; 400 ms / valid requests
SLO  99.9% availability, 99% under 400 ms, over a rolling 28 days
Error budget = 0.1% × ~26M requests/28d ≈ 26,000 failed orders allowed

Journey: order confirmation email
SLI  freshness = emails sent within 60 s of order / orders
SLO  99% within 60 s</pre>
<p>The <strong>error budget</strong> is what the SLO leaves you: 0.1% of the requests may fail, which is about 26,000 orders in 28 days. It gives you a number to compare an incident with.</p>
<p>These few lines also tell you what to instrument. You need request counts by status at the load balancer, latency histograms (not averages!), and the time between "order created" and "email sent". Everything else is supporting detail for debugging. With the last SLI in place, Tuesday's problem would have been visible on Tuesday.</p>
<blockquote>💡 Real world: Measure SLIs as close to the user as possible (LB or edge, plus synthetic probes), because a service can report itself healthy while the LB in front of it returns 502s.</blockquote>
<p>The SLI tells you that something is wrong. Which component is it?</p>`,
        he: `<p>לפני שאתה בוחר Prometheus או Datadog, כתוב מה המשתמשים חווים ומה זה "טוב". ה-<strong>SLI</strong> (קיצור של service level indicator) הוא המדידה, וה-<strong>SLO</strong> (קיצור של service level objective) הוא היעד שקבעת לה. עושים את זה לכל מסע קריטי. בחנות שלנו יש שניים, והשני הוא המייל שאף אחד לא הסתכל עליו:</p>
<pre>Journey: place order
SLI  availability = good requests / valid requests
       good = HTTP status &lt; 500 AND not timed out, measured at the load balancer
SLI  latency      = requests with duration &lt; 400 ms / valid requests
SLO  99.9% availability, 99% under 400 ms, over a rolling 28 days
Error budget = 0.1% × ~26M requests/28d ≈ 26,000 failed orders allowed

Journey: order confirmation email
SLI  freshness = emails sent within 60 s of order / orders
SLO  99% within 60 s</pre>
<p>ה-<strong>error budget</strong> הוא מה שה-SLO משאיר לך: מותר ש-0.1% מהבקשות ייכשלו, כלומר בערך 26,000 הזמנות ב-28 יום. זה מספר שאפשר להשוות אליו אירוע.</p>
<p>השורות המעטות האלה גם אומרות לך מה למדוד. צריך ספירת בקשות לפי status ב-load balancer, היסטוגרמות של latency (לא ממוצעים!), ואת הזמן שעבר בין "ההזמנה נוצרה" לבין "המייל נשלח". כל השאר הוא פירוט שעוזר לדבג. עם ה-SLI האחרון, את הבעיה של יום שלישי היו רואים ביום שלישי.</p>
<blockquote>💡 מהשטח: מדוד SLIs הכי קרוב למשתמש שאפשר (LB או edge, ועוד synthetic probes), כי service יכול לדווח על עצמו שהוא בריא בזמן שה-LB שלפניו מחזיר 502.</blockquote>
<p>ה-SLI אומר לך שמשהו לא בסדר. באיזה רכיב?</p>`
      }
    },
    {
      h: { en: "Metrics per component: RED, USE and the specials", he: "Metrics לכל רכיב: RED, USE והמיוחדים" },
      body: {
        en: `<p>Two short recipes cover most components. For anything that serves requests, use <strong>RED</strong>: Rate, Errors, Duration. For a resource such as a disk or a CPU, use <strong>USE</strong>: Utilization, Saturation, Errors.</p>
<p>They are a good start, but every kind of component also has its own metric that predicts incidents, and it's usually the one nobody added. Read the last column first and count how many of these you have today:</p>
<table>
<tr><th>Component</th><th>Must-have metrics</th><th>The one people forget</th></tr>
<tr><td>Load balancer</td><td>RPS, 4xx/5xx by target, latency histogram</td><td>Healthy host count; rejected connections</td></tr>
<tr><td>App service</td><td>RED per endpoint, in-flight requests, pool usage</td><td>Dependency call latency/errors per downstream</td></tr>
<tr><td>Runtime</td><td>CPU, memory, GC pause, threads/goroutines</td><td>CPU throttling (cgroup), event-loop lag (Node)</td></tr>
<tr><td>Database</td><td>QPS, latency, connections, replication lag</td><td>Lock waits, long transactions, disk free %, autovacuum</td></tr>
<tr><td>Queue/stream</td><td>Publish/consume rate, consumer lag</td><td>Age of oldest message; DLQ depth</td></tr>
<tr><td>Cache</td><td>Hit ratio, ops/s, latency</td><td>Evictions, memory fragmentation</td></tr>
<tr><td>Third-party</td><td>Call rate, errors, latency per vendor</td><td>Rate-limit headers remaining; circuit-breaker state</td></tr>
<tr><td>Business</td><td>Orders/min, payment success rate</td><td>Compare to same time last week (catches silent failures)</td></tr>
</table>
<p>Look at the queue row. The email worker may consume messages at a normal rate while the oldest message is three days old, and only the age shows it. That's one way to get a green dashboard and no emails.</p>
<p>In Prometheus, the building blocks for these metrics are short. The first query is the p99 latency per route, the second is the error ratio, and the third is the consumer lag:</p>
<pre># Prometheus: latency SLI and burn-rate building blocks
histogram_quantile(0.99, sum by (le, route) (rate(http_server_duration_seconds_bucket[5m])))
sum(rate(http_requests_total{code=~"5.."}[5m])) / sum(rate(http_requests_total[5m]))
max by (consumergroup) (kafka_consumergroup_lag)</pre>
<p>All three look at the system. The business row in the table looks at the result, and it's worth a separate comment.</p>
<blockquote>⚠️ Production tip: Business metrics are your best detector of silent failures. "Orders/min dropped 60% vs last Tuesday" catches the bug where every request returns 200 but the checkout button is broken.</blockquote>
<p>A metric says "812 payments failed". When a customer asks about their own payment, you need something with more detail.</p>`,
        he: `<p>שני מתכונים קצרים מכסים את רוב הרכיבים. לכל דבר שמשרת בקשות משתמשים ב-<strong>RED</strong> <bdi dir="ltr">(Rate, Errors, Duration)</bdi>. למשאב כמו דיסק או CPU משתמשים ב-<strong>USE</strong> <bdi dir="ltr">(Utilization, Saturation, Errors)</bdi>.</p>
<p>זאת התחלה טובה, אבל לכל סוג רכיב יש גם metric משלו שחוזה תקלות, ובדרך כלל זה בדיוק ה-metric שאף אחד לא הוסיף. קרא קודם את העמודה האחרונה, וספור כמה מאלה יש לך היום:</p>
<table>
<tr><th>רכיב</th><th>Metrics חובה</th><th>זה ששוכחים</th></tr>
<tr><td>Load balancer</td><td>RPS, 4xx/5xx לפי target, היסטוגרמת latency</td><td>מספר hosts בריאים; connections שנדחו</td></tr>
<tr><td>App service</td><td>RED לכל endpoint, בקשות באוויר, ניצול pools</td><td>latency ושגיאות לכל downstream</td></tr>
<tr><td>Runtime</td><td>CPU, זיכרון, GC pause, threads/goroutines</td><td>CPU throttling (cgroup), event-loop lag (Node)</td></tr>
<tr><td>Database</td><td>QPS, latency, connections, replication lag</td><td>המתנות לנעילות, טרנזקציות ארוכות, % דיסק פנוי, autovacuum</td></tr>
<tr><td>תור/stream</td><td>קצב publish/consume, consumer lag</td><td>הגיל של ההודעה הכי ישנה; עומק DLQ</td></tr>
<tr><td>Cache</td><td>Hit ratio, ops/s, latency</td><td>Evictions, פרגמנטציה של זיכרון</td></tr>
<tr><td>צד שלישי</td><td>קצב קריאות, שגיאות, latency לכל ספק</td><td>Headers של rate-limit שנשאר; מצב ה-circuit breaker</td></tr>
<tr><td>ביזנס</td><td>הזמנות לדקה, אחוז הצלחת תשלום</td><td>השוואה לאותה שעה בשבוע שעבר (תופס כישלונות שקטים)</td></tr>
</table>
<p>הסתכל על השורה של התור. ה-worker של המיילים יכול לצרוך הודעות בקצב רגיל בזמן שההודעה הכי ישנה בת שלושה ימים, ורק הגיל מראה את זה. זאת דרך אחת להגיע ל-dashboard ירוק בלי מיילים.</p>
<p>ב-Prometheus אבני הבניין של ה-metrics האלה קצרות. השאילתה הראשונה היא ה-p99 של ה-latency לכל route, השנייה היא יחס השגיאות, והשלישית היא ה-consumer lag:</p>
<pre># Prometheus: latency SLI and burn-rate building blocks
histogram_quantile(0.99, sum by (le, route) (rate(http_server_duration_seconds_bucket[5m])))
sum(rate(http_requests_total{code=~"5.."}[5m])) / sum(rate(http_requests_total[5m]))
max by (consumergroup) (kafka_consumergroup_lag)</pre>
<p>שלושתן מסתכלות על המערכת. השורה של הביזנס בטבלה מסתכלת על התוצאה, והיא ראויה להערה נפרדת.</p>
<blockquote>⚠️ טיפ לפרודקשן: metrics עסקיים הם הגלאי הכי טוב לכישלונות שקטים. "הזמנות לדקה ירדו ב-60% לעומת שלישי שעבר" תופס את הבאג שבו כל בקשה מחזירה 200 אבל כפתור ה-checkout שבור.</blockquote>
<p>ה-metric אומר "812 תשלומים נכשלו". כשלקוח שואל על התשלום שלו, צריך משהו עם יותר פירוט.</p>`
      }
    },
    {
      h: { en: "Logs: structured, correlated, leveled, redacted", he: "לוגים: מובנים, מקושרים, עם רמות, מושחרים" },
      body: {
        en: `<p>That something is a log, if you can find it. Free text such as "payment failed for user" can't be filtered or joined with anything. Write logs as <strong>JSON events</strong> with a fixed schema instead. In this one, look for the fields that would let you find it among millions of others:</p>
<pre>{
  "ts": "2026-11-13T09:41:07.123Z", "level": "error",
  "service": "orders", "version": "1.42.0", "env": "prod", "region": "eu-west-1",
  "trace_id": "4bf92f3577b34da6a3ce929d0e0e4736", "span_id": "00f067aa0ba902b7",
  "request_id": "req-77a", "tenant_id": "t-19", "user_id": "u-8812",
  "event": "payment_failed", "order_id": "o-81",
  "provider": "stripe", "provider_code": "card_declined", "duration_ms": 812,
  "msg": "payment declined by provider"
}</pre>
<p>With <code>order_id</code> support can answer the customer, and with <code>trace_id</code> you can jump from this line to the full trace of the request, and back.</p>
<p>Next, agree on what each <strong>level</strong> means. Without a written policy, one team's ERROR is another team's INFO, and nobody trusts either. Write it down and enforce it in review:</p>
<ul>
<li><code>ERROR</code>: a request or a job failed and someone may need to act. It's not for expected business outcomes (a declined card is <code>INFO</code>/<code>WARN</code>).</li>
<li><code>WARN</code>: degraded but handled. A retry succeeded, a fallback was used, a circuit opened.</li>
<li><code>INFO</code>: business events and state transitions (order placed, deploy started). One or two per request, max.</li>
<li><code>DEBUG</code>: off in prod by default. Enable it dynamically per service or tenant for 15 minutes.</li>
</ul>
<p>By this policy the event above is logged one level too high: a declined card is expected, so its <code>"level": "error"</code> should be <code>INFO</code> or <code>WARN</code>. It's a very common mistake, and a review is the place to catch it.</p>
<p>Some things must never reach a log: tokens, passwords, card numbers, full emails and phones. Redact <strong>PII and secrets</strong> in the logger, with an allowlist of fields, and again in the collector (the OpenTelemetry Collector has <code>transform</code> and <code>redaction</code> processors). Keep <strong>audit logs</strong> (who did what, immutable, retained for years) separate from operational logs, which you keep for days.</p>
<blockquote>💡 Real world: Logs are usually the biggest observability cost. At 3k req/s × 5 lines × 1 KB ≈ 1.3 TB/day; at ~$0.50/GB ingested that's ~$20k/month. Sample the DEBUG/INFO lines of successful requests, keep all errors, and move high-volume data into metrics instead.</blockquote>
<p>We used <code>trace_id</code> as if it simply exists in every service. Somebody has to carry it there.</p>`,
        he: `<p>המשהו הזה הוא לוג, אם תצליח למצוא אותו. טקסט חופשי כמו "payment failed for user" אי אפשר לסנן, ואי אפשר לחבר אותו לשום דבר. לכן כתוב לוגים כ-<strong>events ב-JSON</strong> עם schema קבוע. בלוג הזה, חפש את השדות שיעזרו לך למצוא אותו בין מיליונים אחרים:</p>
<pre>{
  "ts": "2026-11-13T09:41:07.123Z", "level": "error",
  "service": "orders", "version": "1.42.0", "env": "prod", "region": "eu-west-1",
  "trace_id": "4bf92f3577b34da6a3ce929d0e0e4736", "span_id": "00f067aa0ba902b7",
  "request_id": "req-77a", "tenant_id": "t-19", "user_id": "u-8812",
  "event": "payment_failed", "order_id": "o-81",
  "provider": "stripe", "provider_code": "card_declined", "duration_ms": 812,
  "msg": "payment declined by provider"
}</pre>
<p>עם <code>order_id</code> ה-support יכול לענות ללקוח, ועם <code>trace_id</code> אתה קופץ מהשורה הזאת ל-trace המלא של הבקשה, ובחזרה.</p>
<p>אחר כך מסכימים מה אומרת כל <strong>רמה</strong>. בלי מדיניות כתובה, ה-ERROR של צוות אחד הוא ה-INFO של צוות אחר, ואף אחד לא סומך על שניהם. כתוב אותה ואכוף אותה ב-review:</p>
<ul>
<li><code>ERROR</code>: בקשה או job נכשלו, ואולי מישהו צריך לפעול. לא לתוצאות עסקיות צפויות (כרטיס שנדחה הוא <code>INFO</code>/<code>WARN</code>).</li>
<li><code>WARN</code>: ירידה בתפקוד שטופלה. ה-retry הצליח, נעשה fallback, נפתח circuit.</li>
<li><code>INFO</code>: אירועים עסקיים ומעברי מצב (הזמנה בוצעה, deploy התחיל). אחד או שניים לבקשה, מקסימום.</li>
<li><code>DEBUG</code>: כבוי ב-prod כברירת מחדל. מפעילים אותו דינמית לכל service או tenant, ל-15 דקות.</li>
</ul>
<p>לפי המדיניות הזאת, ה-event שלמעלה נכתב ברמה גבוהה מדי: כרטיס שנדחה הוא דבר צפוי, ולכן במקום <code>"level": "error"</code> היה צריך להיות שם <code>INFO</code> או <code>WARN</code>. זאת טעות נפוצה מאוד, וה-review הוא המקום לתפוס אותה.</p>
<p>יש דברים שאסור להם להגיע ללוג: tokens, סיסמאות, מספרי כרטיס, מיילים וטלפונים מלאים. השחר <strong>PII וסודות</strong> כבר ב-logger, עם allowlist של שדות, ושוב ב-collector (ל-OpenTelemetry Collector יש processors בשם <code>transform</code> ו-<code>redaction</code>). הפרד בין <strong>audit logs</strong> (מי עשה מה, אי אפשר לשנות אותם, נשמרים שנים) לבין לוגים תפעוליים, שנשמרים ימים.</p>
<blockquote>💡 מהשטח: לוגים הם בדרך כלל העלות הכי גדולה ב-observability. החשבון: <bdi dir="ltr">3k req/s × 5 lines × 1 KB ≈ 1.3 TB</bdi> ביום. במחיר של בערך $0.50 ל-GB שנקלט, זה בערך $20k בחודש. עשה sampling לשורות DEBUG/INFO של בקשות מוצלחות, שמור את כל השגיאות, והעבר דאטה בנפח גבוה ל-metrics.</blockquote>
<p>השתמשנו ב-<code>trace_id</code> כאילו הוא פשוט קיים בכל service. מישהו צריך להעביר אותו לשם.</p>`
      }
    },
    {
      h: { en: "Traces and context propagation with OpenTelemetry", he: "Traces והעברת context עם OpenTelemetry" },
      body: {
        en: `<p>A trace follows one request across all the services it touches. It works because of <strong>context propagation</strong>: every hop forwards the W3C <code>traceparent</code> header to the next one. Queues are where this usually breaks, because the header has to be copied into the message headers. Follow the trace ID here from the load balancer to the email worker:</p>
<pre>traceparent: 00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01
             ver  trace-id (16 bytes)              parent span-id   flags (sampled)

LB -&gt; orders (span) -&gt; payments (span) -&gt; Stripe (client span)
                    -&gt; Kafka publish (span, header carries traceparent)
                         -&gt; email-worker consume (span, same trace)</pre>
<p>The email worker's span belongs to the same trace as the order, even though it ran later and in another process. In our Friday story, one trace of a customer's order would show the Kafka publish and then nothing after it.</p>
<p>To get there, use <strong>OpenTelemetry</strong> SDKs or auto-instrumentation in every service, and send everything to an <strong>OTel Collector</strong>. The Collector batches, redacts, samples and exports to your backends (Prometheus/Mimir, Loki/Elastic, Tempo/Jaeger, or a vendor). Your services don't know which backend you chose, so replacing it is a config change in the Collector.</p>
<p>Keeping every trace is expensive, so you <strong>sample</strong>. Head sampling decides at the start, for example 5% of requests. It's cheap, but it misses rare errors, because at the start nobody knows that the request will fail. <strong>Tail sampling</strong> in the Collector waits for the end and keeps 100% of errors and slow traces plus a small % of normal ones. It's the usual production choice.</p>
<p>Once you have IDs everywhere, it's tempting to add them to metrics too. Don't, because of the <strong>cardinality trap</strong>: every unique combination of labels is a separate time series. <code>http_requests_total{route="/orders/{id}"}</code> is fine. <code>{path="/orders/o-81"}</code> or <code>{user_id=...}</code> creates millions of series, and can take down Prometheus or make your bill 10x bigger. IDs belong in logs and traces, not in metric labels.</p>
<p>All the data is there now. On Tuesday, though, nobody was looking at it.</p>`,
        he: `<p>ה-trace עוקב אחרי בקשה אחת בכל השירותים שהיא עוברת בהם. זה עובד בזכות <strong>context propagation</strong>: כל hop מעביר לבא אחריו את ה-header של W3C בשם <code>traceparent</code>. בתורים זה בדרך כלל נשבר, כי שם צריך להעתיק את ה-header ל-headers של ההודעה. עקוב כאן אחרי ה-trace ID מה-load balancer ועד ה-worker של המיילים:</p>
<pre>traceparent: 00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01
             ver  trace-id (16 bytes)              parent span-id   flags (sampled)

LB -&gt; orders (span) -&gt; payments (span) -&gt; Stripe (client span)
                    -&gt; Kafka publish (span, header carries traceparent)
                         -&gt; email-worker consume (span, same trace)</pre>
<p>ה-span של ה-worker שייך לאותו trace של ההזמנה, אף על פי שהוא רץ מאוחר יותר וב-process אחר. בסיפור שלנו מיום שישי, trace אחד של הזמנה היה מראה את הפרסום ל-Kafka, ואחריו כלום.</p>
<p>כדי להגיע לזה, השתמש ב-SDKs או ב-auto-instrumentation של <strong>OpenTelemetry</strong> בכל service, ושלח הכול ל-<strong>OTel Collector</strong>. ה-Collector עושה batching, השחרה ו-sampling, ומייצא ל-backends שלך (Prometheus/Mimir, Loki/Elastic, Tempo/Jaeger, או ספק). השירותים לא יודעים באיזה backend בחרת, ולכן להחליף אותו זה שינוי קונפיגורציה ב-Collector.</p>
<p>לשמור כל trace זה יקר, ולכן עושים <strong>sampling</strong>. ב-head sampling מחליטים בהתחלה, למשל לשמור 5% מהבקשות. זה זול, אבל מפספס שגיאות נדירות, כי בהתחלה אף אחד לא יודע שהבקשה תיכשל. <strong>tail sampling</strong> ב-Collector מחכה לסוף ושומר 100% מהשגיאות ומה-traces האיטיים, ועוד אחוז קטן מהרגילים. זאת הבחירה הרגילה בפרודקשן.</p>
<p>כשיש IDs בכל מקום, מפתה להוסיף אותם גם ל-metrics. אל תעשה את זה, בגלל <strong>מלכודת ה-cardinality</strong>: כל צירוף ייחודי של labels הוא time series נפרד. <code>http_requests_total{route="/orders/{id}"}</code> זה בסדר. <code>{path="/orders/o-81"}</code> או <code>{user_id=...}</code> יוצרים מיליוני series, ויכולים להפיל את Prometheus או להגדיל את החשבון פי 10. המקום של IDs הוא בלוגים וב-traces, לא ב-labels של metrics.</p>
<p>עכשיו כל הדאטה קיים. אבל ביום שלישי אף אחד לא הסתכל עליו.</p>`
      }
    },
    {
      h: { en: "Alerts, dashboards, runbooks: the operational contract", he: "התראות, דשבורדים, runbooks: החוזה התפעולי" },
      body: {
        en: `<p>Somebody has to be told, and the rule is <strong>page on symptoms, ticket on causes</strong>. Users feel errors and latency, not "CPU 85%". So a page comes from the SLO, and cause-level signals (disk 80%, a cert that expires in 14 days, consumer lag rising) go to a ticket queue.</p>
<p>A good page asks how fast the error budget is burning. This is a <strong>multi-window burn-rate</strong> alert. Notice that the same condition appears twice, with two different windows:</p>
<pre># Page: burning 2% of the 28-day budget in 1 hour (14.4x burn), confirmed by 5m window
- alert: OrdersAvailabilityFastBurn
  expr: |
    (sum(rate(lb_requests_total{svc="orders",code=~"5.."}[1h])) / sum(rate(lb_requests_total{svc="orders"}[1h]))) &gt; (14.4 * 0.001)
    and
    (sum(rate(lb_requests_total{svc="orders",code=~"5.."}[5m])) / sum(rate(lb_requests_total{svc="orders"}[5m]))) &gt; (14.4 * 0.001)
  labels: { severity: page }
  annotations:
    runbook: https://runbooks.internal/orders/availability
    dashboard: https://grafana.internal/d/orders-overview</pre>
<p>The one-hour window proves that the problem is real and not one bad minute. The five-minute window proves that it's still happening, so the alert stops soon after you fix it. 14.4 is the burn rate: the budget disappears 14.4 times faster than the SLO allows.</p>
<p>The person who wakes up opens the <strong>dashboard</strong> from the annotation, so arrange it in the order you debug, from top to bottom:</p>
<ol>
<li>SLO status and the error budget left</li>
<li>RED at the edge</li>
<li>RED per endpoint</li>
<li>Dependencies (DB, cache, queue, vendors)</li>
<li>Resources (USE, pods, GC)</li>
<li>Recent deploys and flag changes, as annotations</li>
</ol>
<p>One overview dashboard per service is enough. Forty panels are what we had on Friday.</p>
<p>The second annotation is the <strong>runbook</strong>, and every alert needs one: what it means, how to verify it, the first 3 mitigation steps (roll back, shed load, fail over), and who to escalate to. If an alert fired and nobody needed to act, delete it or demote it. Alert fatigue is how real pages get missed.</p>
<blockquote>⚠️ Production tip: Retention budget is a design decision: metrics 13 months (year-over-year), traces 7–14 days, operational logs 14–30 days hot then archive, audit logs per compliance (often 1–7 years) in cheap immutable storage (S3 Object Lock).</blockquote>
<p>Let's run that week again with the plan. On Tuesday the email worker stops, and within the hour the share of emails sent in 60 seconds falls far below 99%. The page links to a runbook, the age of the oldest message shows where it stopped, and one trace shows the last step that worked. Support never has to ask.</p>
<p>What to remember: decide what a customer calls "working", measure that first, and let everything else explain it. To go deeper on the alerts, continue with <a href="#/lesson/obs-alerting">alerting</a>. For what to do when the budget runs out, read <a href="#/lesson/rel-error-budgets">error budgets</a>.</p>`,
        he: `<p>מישהו צריך לקבל הודעה, והכלל הוא <strong>page על סימפטומים, ticket על סיבות</strong>. משתמשים מרגישים שגיאות ו-latency, לא "CPU 85%". לכן ה-page מגיע מה-SLO, ואותות ברמת הסיבה (דיסק ב-80%, או cert שפג בעוד 14 יום, או consumer lag שעולה) הולכים לתור של tickets.</p>
<p>page טוב שואל כמה מהר ה-error budget נשרף. זה alert מסוג <strong>multi-window burn-rate</strong>. שים לב שאותו תנאי מופיע פעמיים, עם שני חלונות זמן שונים:</p>
<pre># Page: burning 2% of the 28-day budget in 1 hour (14.4x burn), confirmed by 5m window
- alert: OrdersAvailabilityFastBurn
  expr: |
    (sum(rate(lb_requests_total{svc="orders",code=~"5.."}[1h])) / sum(rate(lb_requests_total{svc="orders"}[1h]))) &gt; (14.4 * 0.001)
    and
    (sum(rate(lb_requests_total{svc="orders",code=~"5.."}[5m])) / sum(rate(lb_requests_total{svc="orders"}[5m]))) &gt; (14.4 * 0.001)
  labels: { severity: page }
  annotations:
    runbook: https://runbooks.internal/orders/availability
    dashboard: https://grafana.internal/d/orders-overview</pre>
<p>החלון של שעה מוכיח שהבעיה אמיתית ולא דקה אחת גרועה. החלון של חמש דקות מוכיח שהיא עדיין קורית, ולכן ה-alert נעצר זמן קצר אחרי התיקון. המספר 14.4 הוא ה-burn rate: התקציב נגמר פי 14.4 יותר מהר ממה שה-SLO מרשה.</p>
<p>מי שהתעורר פותח את ה-<strong>dashboard</strong> מתוך ה-annotation, ולכן סדר אותו לפי סדר הדיבאג, מלמעלה למטה:</p>
<ol>
<li>מצב ה-SLO וה-error budget שנשאר</li>
<li>RED ב-edge</li>
<li>RED לכל endpoint</li>
<li>תלויות: ה-DB, ה-cache, התור והספקים</li>
<li>משאבים (USE, pods, GC)</li>
<li>שינויי flags ו-deploys אחרונים, כ-annotations</li>
</ol>
<p>מספיק dashboard אחד של overview לכל service. ארבעים פאנלים זה מה שהיה לנו ביום שישי.</p>
<p>ה-annotation השני הוא ה-<strong>runbook</strong>, וכל alert צריך אחד: מה הוא אומר, איך מאמתים אותו, 3 צעדי ה-mitigation הראשונים (rollback, הורדת עומס, failover), ולמי מסלימים. אם alert יצא ואף אחד לא היה צריך לפעול, מחק אותו או הורד לו דרגה. עייפות מהתראות היא הדרך שבה מפספסים pages אמיתיים.</p>
<blockquote>⚠️ טיפ לפרודקשן: תקציב retention הוא החלטת תכנון: metrics ל-13 חודשים (השוואה שנה מול שנה), traces ל-7-14 יום, לוגים תפעוליים 14-30 יום חמים ואז ארכיון, audit logs לפי הרגולציה (לרוב 1-7 שנים) באחסון זול שאי אפשר לשנות (S3 Object Lock).</blockquote>
<p>בוא נריץ שוב את אותו שבוע עם התוכנית. ביום שלישי ה-worker של המיילים נעצר, ותוך שעה החלק של המיילים שנשלחו ב-60 שניות יורד הרבה מתחת ל-99%. ב-page יש קישור ל-runbook, הגיל של ההודעה הכי ישנה מראה איפה זה נתקע, ו-trace אחד מראה את הצעד האחרון שעבד. ה-support כבר לא צריך לשאול.</p>
<p>מה לזכור: החלט מה לקוח קורא "עובד", מדוד קודם את זה, ותן לכל השאר להסביר. כדי להעמיק ב-alerts, המשך אל השיעור על <a href="#/lesson/obs-alerting">alerting</a>. על מה עושים כשהתקציב נגמר, קרא את השיעור על <a href="#/lesson/rel-error-budgets">error budgets</a>.</p>`
      }
    }
  ],
  diagram: `  users --> [synthetic probes]                SLO: 99.9% / p99 < 400ms
    |                                              ^
    v                                              | burn-rate alerts -> PAGE + runbook
  CDN/LB --(RED, 5xx, latency hist)-------+        |
    |  traceparent                        |        |
    v                                     v        |
  orders --(RED, pools, deps)--> OTel SDK --> OTel Collector --+--> metrics (Prometheus/Mimir) 13mo
    |  \\--(JSON logs w/ trace_id)----------^   (batch, redact,  +--> logs (Loki/Elastic) 14-30d
    v   traceparent in msg headers             tail-sample)    +--> traces (Tempo/Jaeger) 7-14d
  Kafka --(lag, oldest msg age, DLQ)                           +--> audit (immutable) years
    v
  email-worker (same trace)            dashboards: SLO -> edge RED -> endpoints -> deps -> USE`,
  handsOn: [
    { cmd: "curl -s localhost:9090/api/v1/status/tsdb | jq '.data.seriesCountByMetricName[:5]'", what: { en: "Find your top-cardinality metrics in Prometheus before they find your bill.", he: "מוצאים את ה-metrics עם ה-cardinality הכי גבוה ב-Prometheus לפני שהם מוצאים את החשבון שלך." } },
    { cmd: "curl -s -H 'traceparent: 00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01' https://staging.api/orders/o-81 -o /dev/null -w '%{http_code}\\n'", what: { en: "Send a request with a known trace ID, then search it in logs and the tracing UI to verify propagation end to end.", he: "שולחים בקשה עם trace ID ידוע, ואז מחפשים אותו בלוגים וב-UI של ה-tracing כדי לאמת propagation מקצה לקצה." } },
    { cmd: "kubectl logs deploy/orders --since=10m | jq -r 'select(.level==\"error\") | [.ts,.trace_id,.event] | @tsv' | head", what: { en: "Structured logs pay off: filter errors and pull trace IDs in one line.", he: "לוגים מובנים משתלמים: מסננים שגיאות ושולפים trace IDs בשורה אחת." } },
    { cmd: "promtool check rules alerts.yml", what: { en: "Validate alert rules in CI like any other code.", he: "מאמתים חוקי התראות ב-CI כמו כל קוד אחר." } }
  ],
  mnemonic: {
    en: "\"SLO first, RED/USE second, trace ID everywhere, page on pain, ticket on causes, runbook for every bell.\"",
    he: "\"SLO קודם, RED/USE אחר כך, trace ID בכל מקום, page על כאב, טיקט על סיבות, runbook לכל פעמון.\""
  },
  pitfalls: [
    { en: "Alerting on causes (CPU 80%, one pod restarted) → hundreds of pages, fatigue, and the real outage gets ignored.", he: "התראות על סיבות (CPU 80%, pod אחד עשה restart) ← מאות pages, עייפות, וההשבתה האמיתית מתפספסת." },
    { en: "User IDs or raw URLs as metric labels — cardinality explosion that kills the metrics backend.", he: "User IDs או URLs גולמיים כ-labels של metrics — פיצוץ cardinality שהורג את ה-backend של ה-metrics." },
    { en: "Free-text logs without trace IDs: you can't join events across services during an incident.", he: "לוגים בטקסט חופשי בלי trace IDs: אי אפשר לחבר אירועים בין שירותים בזמן תקלה." },
    { en: "Logging PII/tokens 'temporarily for debugging' — now it's in 3 systems with 30-day retention and a compliance incident.", he: "לכתוב PII/tokens ללוג 'זמנית בשביל דיבאג' — עכשיו זה ב-3 מערכות עם retention של 30 יום ואירוע רגולציה." }
  ],
  interview: [
    { q: { en: "You're launching a new service next month. What observability do you require before launch?", he: "אתה משיק service חדש בחודש הבא. איזה observability אתה דורש לפני ההשקה?" },
      a: { en: "SLIs/SLOs for the top journeys measured at the edge; RED per endpoint and per dependency; USE and runtime metrics; structured JSON logs with trace_id and a level policy; OpenTelemetry tracing with propagation through queues; burn-rate paging alerts each with a runbook; one overview dashboard; business KPIs with week-over-week comparison; synthetic probes; PII redaction; retention and cost estimate. Verified in a game day before launch.", he: "SLIs/SLOs למסעות המרכזיים שנמדדים ב-edge; RED לכל endpoint ולכל dependency; USE ו-metrics של runtime; לוגי JSON מובנים עם trace_id ומדיניות רמות; tracing עם OpenTelemetry כולל propagation דרך תורים; התראות page לפי burn rate, כל אחת עם runbook; דשבורד overview אחד; KPIs עסקיים עם השוואה לשבוע שעבר; synthetic probes; השחרת PII; הערכת retention ועלות. מאומת ב-game day לפני ההשקה." } },
    { q: { en: "Why alert on burn rate instead of 'error rate > 1% for 5 minutes'?", he: "למה להתריע על burn rate במקום 'error rate > 1% במשך 5 דקות'?" },
      a: { en: "A fixed threshold ignores the SLO: it pages on short blips that don't threaten the budget and misses slow burns that do. Burn rate ties the alert to how fast you're consuming the error budget; multi-window (1h + 5m) gives fast detection for big outages and fast reset when they end, while a slower window pair (6h/30m) catches slow leaks as tickets.", he: "סף קבוע מתעלם מה-SLO: הוא מקפיץ על הבהובים קצרים שלא מאיימים על התקציב ומפספס שריפות איטיות שכן. Burn rate קושר את ההתראה לקצב שבו צורכים את ה-error budget; רב-חלונות (1h + 5m) נותן זיהוי מהיר להשבתות גדולות ואיפוס מהיר כשהן נגמרות, וזוג חלונות איטי (6h/30m) תופס דליפות איטיות כטיקטים." } }
  ],
  quiz: [
    { q: { en: "Which belongs in a metric label?", he: "מה שייך ל-label של metric?" },
      options: [ { en: "user_id", he: "user_id" }, { en: "Full request URL with IDs", he: "URL מלא של בקשה עם IDs" }, { en: "Route template like /orders/{id}", he: "תבנית route כמו /orders/{id}" }, { en: "trace_id", he: "trace_id" } ],
      answer: 2, explain: { en: "Bounded cardinality. IDs go to logs and traces.", he: "Cardinality חסום. IDs הולכים ללוגים ול-traces." } },
    { q: { en: "What should page a human at 3 a.m.?", he: "מה צריך להקפיץ בן אדם ב-3 בלילה?" },
      options: [ { en: "CPU at 85% on one node", he: "CPU ב-85% על node אחד" }, { en: "A fast burn of the availability error budget", he: "שריפה מהירה של ה-error budget של הזמינות" }, { en: "A pod restarted once", he: "Pod עשה restart פעם אחת" }, { en: "Disk at 60%", he: "דיסק ב-60%" } ],
      answer: 1, explain: { en: "Page on user-facing symptoms tied to the SLO; causes go to tickets.", he: "Page על סימפטומים שהמשתמש מרגיש וקשורים ל-SLO; סיבות הולכות לטיקטים." } },
    { q: { en: "How does a trace survive a hop through Kafka?", he: "איך trace שורד מעבר דרך Kafka?" },
      options: [ { en: "It can't; traces stop at queues", he: "הוא לא יכול; traces נעצרים בתורים" }, { en: "The producer puts traceparent in message headers and the consumer continues the trace", he: "ה-producer שם traceparent ב-headers של ההודעה וה-consumer ממשיך את ה-trace" }, { en: "Kafka generates trace IDs", he: "Kafka מייצר trace IDs" }, { en: "Through the DNS", he: "דרך ה-DNS" } ],
      answer: 1, explain: { en: "Context propagation via message headers; OTel instrumentations for Kafka do this.", he: "Context propagation דרך headers של ההודעה; ה-instrumentations של OTel ל-Kafka עושים את זה." } },
    { q: { en: "Which sampling keeps all error traces while storing only a few normal ones?", he: "איזה sampling שומר את כל ה-traces עם שגיאות ורק מעט רגילים?" },
      options: [ { en: "Head sampling at 1%", he: "Head sampling ב-1%" }, { en: "Tail sampling in the collector", he: "Tail sampling ב-collector" }, { en: "No sampling", he: "בלי sampling" }, { en: "Random log sampling", he: "Sampling אקראי של לוגים" } ],
      answer: 1, explain: { en: "Tail sampling decides after the trace completes, so it can keep errors/slow ones.", he: "Tail sampling מחליט אחרי שה-trace הסתיים, אז הוא יכול לשמור שגיאות/איטיים." } }
  ],
  playground: "slo",
  related: ["obs-golden-signals", "obs-alerting", "obs-traces", "obs-logs", "rel-error-budgets", "staff-production-readiness", "pr-validate-yourself"]
});

INFRA.lessons.push({
  id: "pr-principal-playbook",
  track: "principal",
  order: 7,
  icon: "👑",
  level: 3,
  minutes: 21,
  title: { en: "The Principal Playbook: From Idea to Production (Capstone)", he: "ה-Playbook של Principal: מרעיון לפרודקשן (פרק מסכם)" },
  tldr: {
    en: "A principal runs the same loop every time — discover, require, estimate, compare options, write, review, build with tests, instrument, roll out safely, operate, learn — and at every step thinks in trade-offs, blast radius, reversibility, simplicity, cost and people.",
    he: "Principal מריץ את אותה לולאה בכל פעם — לגלות, לדרוש, להעריך, להשוות אופציות, לכתוב, לעבור review, לבנות עם בדיקות, להכשיר, להשיק בבטחה, לתפעל, ללמוד — ובכל שלב חושב ב-trade-offs, blast radius, הפיכות, פשטות, עלות ואנשים."
  },
  intro: {
    en: `<p>Your manager stops by with a problem. The nightly batch that sends 3 million invoice emails takes 9 hours, and sometimes a customer gets the same invoice twice. One engineer has already opened a pull request that adds threads. Another says it's time for Kafka. Both look at you.</p>
<p>What a principal does in the next hour looks unremarkable: they ask a few questions, write a few numbers and compare a few options. The skill is in doing it in the same order every time, without skipping a step because the answer seems obvious. This lesson puts that order on one page, takes the invoice batch through its hardest step, and gives you a map of what to learn next.</p>`,
    he: `<p>המנהל שלך ניגש אליך עם בעיה. ה-batch הלילי ששולח 3 מיליון מיילים של חשבוניות לוקח 9 שעות, ולפעמים לקוח מקבל את אותה חשבונית פעמיים. מהנדס אחד כבר פתח pull request שמוסיף threads. מהנדס אחר אומר שהגיע הזמן ל-Kafka. שניהם מסתכלים עליך.</p>
<p>מה ש-principal עושה בשעה הקרובה לא נראה מרשים: הוא שואל כמה שאלות, כותב כמה מספרים ומשווה בין כמה אופציות. המיומנות היא לעשות את זה באותו סדר בכל פעם, בלי לדלג על צעד כי התשובה נראית ברורה. השיעור הזה שם את הסדר הזה על עמוד אחד, מעביר את ה-batch של החשבוניות דרך הצעד הכי קשה, ונותן לך מפה של מה ללמוד הלאה.</p>`
  },
  analogy: {
    en: "A head chef opening a new restaurant doesn't just cook well. They ask who the diners are and what they'll pay (requirements), size the kitchen for Friday night (sizing), choose between a wood oven and a convection oven knowing what each costs and breaks (trade-offs), write the recipes so any cook can repeat them (design doc), taste every dish before service (tests), watch ticket times on the pass (observability), open with a soft launch for friends (canary), and change the menu based on what came back uneaten (retro). Great principals are head chefs: the cooking is necessary but the system is the job.",
    he: "שף ראשי שפותח מסעדה חדשה לא רק מבשל טוב. הוא שואל מי הסועדים וכמה ישלמו (דרישות), מתכנן מטבח לשישי בערב (sizing), בוחר בין תנור עצים לתנור הסעה כשהוא יודע כמה כל אחד עולה ואיך הוא מתקלקל (trade-offs), כותב מתכונים כך שכל טבח יוכל לחזור עליהם (design doc), טועם כל מנה לפני השירות (בדיקות), מסתכל על זמני ההזמנות בפס (observability), פותח ב-soft launch לחברים (canary), ומשנה את התפריט לפי מה שחזר לא אכול (retro). Principals מעולים הם שפים ראשיים: הבישול הכרחי, אבל המערכת היא העבודה."
  },
  sections: [
    {
      h: { en: "The loop: 11 steps from idea to production", he: "הלולאה: 11 צעדים מרעיון לפרודקשן" },
      body: {
        en: `<p>Every project goes through the same loop, whether it takes a week or a year. Each step has an output, something you can show to another person, and that's how you know the step is done. The last column is the lesson that covers it. Read down the "Output" column first and ask which of these exist for your current project:</p>
<table>
<tr><th>#</th><th>Step</th><th>Output</th><th>Deep dive</th></tr>
<tr><td>1</td><td><strong>Discover</strong> — the problem, the users, why now</td><td>Problem statement + success metric</td><td>pr-architect-questions</td></tr>
<tr><td>2</td><td><strong>Require</strong> — functional + NFRs with numbers; goals/non-goals; MoSCoW</td><td>Requirements section</td><td>pr-architect-questions</td></tr>
<tr><td>3</td><td><strong>Estimate</strong> — QPS, storage, servers, cost</td><td>Sizing table with assumptions</td><td>pr-sizing</td></tr>
<tr><td>4</td><td><strong>Options</strong> — 2–3 real alternatives incl. "do nothing / buy"</td><td>Trade-off matrix</td><td>pr-db-landscape, pr-scaling-kinds, pr-cap-pacelc</td></tr>
<tr><td>5</td><td><strong>Design</strong> — data model, APIs, integration, failure handling, network, security</td><td>Design doc + ADRs</td><td>pr-integration-styles, pr-idempotency, pr-queue-kinds, pr-network-plan</td></tr>
<tr><td>6</td><td><strong>Validate</strong> — pre-mortem, STRIDE, FMEA, spike the riskiest assumption, skeptic review</td><td>Risk list, spike results</td><td>pr-validate-yourself</td></tr>
<tr><td>7</td><td><strong>Build</strong> — clean code, tests at every layer</td><td>Code + test plan</td><td>pr-solid, pr-design-patterns, pr-test-strategy</td></tr>
<tr><td>8</td><td><strong>Instrument</strong> — SLOs, RED/USE, logs, traces, alerts, runbooks</td><td>Dashboards + alerts + runbooks</td><td>pr-observability-plan</td></tr>
<tr><td>9</td><td><strong>Roll out</strong> — flags, canary, migration with rollback, load test, game day</td><td>Launch plan + PRR checklist</td><td>rel-deployments, staff-production-readiness</td></tr>
<tr><td>10</td><td><strong>Operate</strong> — on-call, error budgets, capacity, cost per unit</td><td>SLO reports, cost reports</td><td>rel-error-budgets, cloud-finops</td></tr>
<tr><td>11</td><td><strong>Learn</strong> — predicted vs actual, postmortems, ADR triggers</td><td>Day-30/90 review</td><td>pr-validate-yourself</td></tr>
</table>
<p>Now look at where people enter the loop. Junior engineers often start at step 7, like the pull request with the threads. Senior engineers start at step 4 and compare tools. Principals start at step 1, and frequently the best outcome of step 1 is "we don't need a new system; we need a config change and a dashboard".</p>
<p>The steps tell you what to do. They don't tell you what to look at while you do it.</p>`,
        he: `<p>כל פרויקט עובר באותה לולאה, בין שהוא לוקח שבוע ובין שהוא לוקח שנה. לכל צעד יש תוצר, משהו שאפשר להראות לאדם אחר, וככה יודעים שהצעד הסתיים. בעמודה האחרונה כתוב איזה שיעור מכסה אותו. קרא קודם את עמודת "תוצר" מלמעלה למטה, ושאל אילו מהתוצרים קיימים בפרויקט הנוכחי שלך:</p>
<table>
<tr><th>#</th><th>צעד</th><th>תוצר</th><th>העמקה</th></tr>
<tr><td>1</td><td><strong>לגלות</strong> — הבעיה, המשתמשים, למה עכשיו</td><td>הגדרת בעיה + מדד הצלחה</td><td>pr-architect-questions</td></tr>
<tr><td>2</td><td><strong>לדרוש</strong> — פונקציונלי + NFRs עם מספרים; goals/non-goals; MoSCoW</td><td>סעיף דרישות</td><td>pr-architect-questions</td></tr>
<tr><td>3</td><td><strong>להעריך</strong> — QPS, אחסון, שרתים, עלות</td><td>טבלת sizing עם הנחות</td><td>pr-sizing</td></tr>
<tr><td>4</td><td><strong>אופציות</strong> — 2-3 חלופות אמיתיות כולל "לא לעשות כלום / לקנות"</td><td>מטריצת trade-offs</td><td>pr-db-landscape, pr-scaling-kinds, pr-cap-pacelc</td></tr>
<tr><td>5</td><td><strong>לתכנן</strong> — מודל דאטה, APIs, אינטגרציה, טיפול בכשלים, רשת, אבטחה</td><td>Design doc + ADRs</td><td>pr-integration-styles, pr-idempotency, pr-queue-kinds, pr-network-plan</td></tr>
<tr><td>6</td><td><strong>לאמת</strong> — pre-mortem, STRIDE, FMEA, spike להנחה המסוכנת, review של ספקנים</td><td>רשימת סיכונים, תוצאות spike</td><td>pr-validate-yourself</td></tr>
<tr><td>7</td><td><strong>לבנות</strong> — קוד נקי, בדיקות בכל שכבה</td><td>קוד + תוכנית בדיקות</td><td>pr-solid, pr-design-patterns, pr-test-strategy</td></tr>
<tr><td>8</td><td><strong>להכשיר</strong> — SLOs, RED/USE, לוגים, traces, התראות, runbooks</td><td>דשבורדים + התראות + runbooks</td><td>pr-observability-plan</td></tr>
<tr><td>9</td><td><strong>להשיק</strong> — flags, canary, מיגרציה עם rollback, load test, game day</td><td>תוכנית השקה + צ'קליסט PRR</td><td>rel-deployments, staff-production-readiness</td></tr>
<tr><td>10</td><td><strong>לתפעל</strong> — on-call, error budgets, קיבולת, עלות ליחידה</td><td>דוחות SLO, דוחות עלות</td><td>rel-error-budgets, cloud-finops</td></tr>
<tr><td>11</td><td><strong>ללמוד</strong> — תחזית מול בפועל, postmortems, triggers של ADRs</td><td>Review של יום 30/90</td><td>pr-validate-yourself</td></tr>
</table>
<p>עכשיו שים לב באיזה צעד אנשים נכנסים ללולאה. מהנדסים ג'וניורים מתחילים הרבה פעמים בצעד 7, כמו ה-pull request עם ה-threads. סניורים מתחילים בצעד 4 ומשווים כלים. Principals מתחילים בצעד 1, והרבה פעמים התוצאה הכי טובה שלו היא "אנחנו לא צריכים מערכת חדשה; אנחנו צריכים שינוי קונפיג ו-dashboard".</p>
<p>הצעדים אומרים לך מה לעשות. הם לא אומרים על מה להסתכל בזמן שאתה עושה את זה.</p>`
      }
    },
    {
      h: { en: "The principal mindset: eight lenses", he: "ה-mindset של Principal: שמונה עדשות" },
      body: {
        en: `<p>Experienced principals look at every design through the same few lenses. There are eight here. You won't need all of them in every meeting, but a design that was never seen through one of them usually has its problem right there.</p>
<ol>
<li><strong>Trade-offs, not answers.</strong> Every choice buys something and costs something. "Kafka gives replay and fan-out; it costs operational complexity and eventual consistency." If you can't name the cost, you don't understand the choice yet.</li>
<li><strong>Blast radius.</strong> When (not if) this fails, how many users, tenants or regions are hit? Cells, bulkheads, per-tenant limits and staged rollouts make the number smaller.</li>
<li><strong>Reversibility.</strong> A one-way door deserves a slow, written, reviewed decision. A two-way door deserves a fast, delegated one. When you can, turn a door into a two-way one, with feature flags, expand/contract migrations or an abstraction at the integration seam.</li>
<li><strong>Simplicity is a feature.</strong> The best design is the simplest one that meets the NFRs: boring technology, fewer moving parts, fewer services. A requirement has to pay for every bit of complexity.</li>
<li><strong>Cost awareness.</strong> Know the cost per unit (per order, per user, per GB) and the biggest line items. A design that meets the SLO at 3x the budget is wrong.</li>
<li><strong>Operability.</strong> Who's paged, what do they see, and what do they do? Design for the tired engineer at 3 a.m.</li>
<li><strong>Data outlives code.</strong> Schemas, IDs, events and contracts last for a decade, while services are rewritten every 3–5 years. Spend your design effort accordingly.</li>
<li><strong>People and org.</strong> By Conway's law, the architecture will mirror the team structure. Ownership, skills, hiring and the migration path for other teams are part of the design.</li>
</ol>
<p>Try the first lens on our two engineers. "Let's use Kafka" and "let's add threads" are both answers. Neither says what it costs, so nobody can compare them yet.</p>
<blockquote>💡 Real world: When principals disagree, the productive move is to make the disagreement concrete: "We differ on whether peak will exceed 5k writes/s within 18 months. If it will, DynamoDB wins; if not, Postgres wins. Let's look at the growth data." Arguments about tools become arguments about numbers.</blockquote>
<p>So let's do that for the invoices.</p>`,
        he: `<p>principals מנוסים מסתכלים על כל תכנון דרך אותן כמה עדשות. כאן יש שמונה. לא תצטרך את כולן בכל פגישה, אבל כשתכנון אף פעם לא נבחן דרך אחת מהן, הבעיה שלו נמצאת בדרך כלל בדיוק שם.</p>
<ol>
<li><strong>Trade-offs, לא תשובות.</strong> כל בחירה קונה משהו ועולה משהו. "Kafka נותן replay ו-fan-out; הוא עולה במורכבות תפעולית וב-eventual consistency." אם אתה לא יודע לומר מה המחיר, עוד לא הבנת את הבחירה.</li>
<li><strong>Blast radius.</strong> כשזה ייכשל (לא אם), כמה משתמשים, tenants או regions ייפגעו? Cells, bulkheads, limits לכל tenant ו-rollouts מדורגים מקטינים את המספר.</li>
<li><strong>הפיכות.</strong> דלת חד-כיוונית מצדיקה החלטה איטית, כתובה, עם review. דלת דו-כיוונית מצדיקה החלטה מהירה, שאפשר להאציל. כשאפשר, הפוך דלת לדו-כיוונית, עם feature flags, מיגרציות expand/contract או אבסטרקציה בתפר של האינטגרציה.</li>
<li><strong>פשטות היא פיצ'ר.</strong> התכנון הכי טוב הוא הפשוט ביותר שעומד ב-NFRs: טכנולוגיה משעממת, פחות חלקים נעים, פחות שירותים. על כל טיפת מורכבות צריכה לשלם דרישה.</li>
<li><strong>מודעות לעלות.</strong> דע מה העלות ליחידה (להזמנה, למשתמש, ל-GB) ומה השורות הכי גדולות בחשבון. תכנון שעומד ב-SLO בפי 3 מהתקציב הוא תכנון שגוי.</li>
<li><strong>תפעוליות.</strong> מי מקבל page, מה הוא רואה, ומה הוא עושה? תכנן בשביל המהנדס העייף ב-3 בלילה.</li>
<li><strong>דאטה חי יותר מקוד.</strong> Schemas, IDs, events וחוזים חיים עשור, ושירותים נכתבים מחדש כל 3-5 שנים. חלק את מאמץ התכנון בהתאם.</li>
<li><strong>אנשים וארגון.</strong> לפי חוק Conway, הארכיטקטורה תשקף את מבנה הצוותים. ownership, סקילים, גיוס ומסלול המיגרציה של צוותים אחרים הם חלק מהתכנון.</li>
</ol>
<p>נסה את העדשה הראשונה על שני המהנדסים שלנו. "בוא נשתמש ב-Kafka" ו"בוא נוסיף threads" הן שתי תשובות. אף אחת מהן לא אומרת כמה היא עולה, ולכן עוד אי אפשר להשוות ביניהן.</p>
<blockquote>💡 מהשטח: כש-principals חלוקים, המהלך הפרודוקטיבי הוא להפוך את המחלוקת לקונקרטית: "אנחנו חלוקים בשאלה אם השיא יעבור 5k כתיבות לשנייה תוך 18 חודשים. אם כן, DynamoDB מנצח; אם לא, Postgres מנצח. בוא נסתכל על נתוני הצמיחה." ויכוחים על כלים הופכים לוויכוחים על מספרים.</blockquote>
<p>אז בוא נעשה את זה לחשבוניות.</p>`
      }
    },
    {
      h: { en: "Options and trade-off matrix: a worked example", he: "אופציות ומטריצת trade-offs: דוגמה מלאה" },
      body: {
        en: `<p>The questions of steps 1 and 2 gave us two hard requirements: all the emails go out within a 2-hour window, and no customer gets an invoice twice. In step 4 we put real alternatives side by side. The number next to each criterion is its weight, and it comes from the requirements, so the two Musts weigh the most. Before you read the last row, try to choose:</p>
<table>
<tr><th>Criterion (weight)</th><th>A: Tune the batch (parallel threads + dedupe table)</th><th>B: Queue + workers (SQS, idempotency keys, rate limiter)</th><th>C: Buy (vendor bulk API)</th></tr>
<tr><td>Meets 2-hour window (5)</td><td>⚠️ maybe, 4–5 h</td><td>✅ ~1 h with 40 workers</td><td>✅ vendor does it</td></tr>
<tr><td>No duplicates (5)</td><td>✅ dedupe table</td><td>✅ idempotency key per invoice</td><td>⚠️ depends on vendor API</td></tr>
<tr><td>Effort (3)</td><td>✅ 1 week</td><td>⚠️ 4 weeks</td><td>⚠️ 3 weeks + procurement</td></tr>
<tr><td>Operability (3)</td><td>⚠️ still one big job, all-or-nothing</td><td>✅ retries, DLQ, per-message visibility</td><td>✅ vendor dashboards</td></tr>
<tr><td>Cost/month (2)</td><td>✅ ~$0</td><td>✅ ~$300</td><td>❌ ~$4,500</td></tr>
<tr><td>Reversibility (2)</td><td>✅</td><td>✅</td><td>⚠️ lock-in to template format</td></tr>
<tr><td><strong>Decision</strong></td><td colspan="3">B — meets both Musts, operable, cheap; A as a stop-gap this week (dedupe table) because double-sends hurt now.</td></tr>
</table>
<p>The thread pull request is option A, and the table is fair to it: it's cheap, it takes a week, and it can stop the duplicates. It just doesn't fit in the window. Option C fits the window but costs about 15 times more per month than B, and nobody can promise there won't be duplicates.</p>
<p>There are four moves here that you can copy. There is a <strong>"do something small now"</strong> option next to the real fix. The <strong>buy</strong> option was considered seriously. The weights are tied to the requirements. And the decision is explained in one sentence. This table, together with the sizing, is often 80% of a successful design review.</p>
<p>To fill in option B, somebody had to know about queues, idempotency keys and rate limiters. How much does a principal need to know?</p>`,
        he: `<p>השאלות של צעדים 1 ו-2 נתנו לנו שתי דרישות קשיחות: כל המיילים יוצאים בתוך חלון של שעתיים, ואף לקוח לא מקבל חשבונית פעמיים. בצעד 4 שמים חלופות אמיתיות זו ליד זו. המספר שליד כל קריטריון הוא המשקל שלו, והוא נגזר מהדרישות, ולכן שני ה-Musts שוקלים הכי הרבה. לפני שאתה קורא את השורה האחרונה, נסה לבחור:</p>
<table>
<tr><th>קריטריון (משקל)</th><th>A: לכוונן את ה-batch (threads במקביל + טבלת dedupe)</th><th>B: תור + workers (SQS, idempotency keys, rate limiter)</th><th>C: לקנות (bulk API של ספק)</th></tr>
<tr><td>עומד בחלון של שעתיים (5)</td><td>⚠️ אולי, 4-5 שעות</td><td>✅ ~שעה עם 40 workers</td><td>✅ הספק עושה את זה</td></tr>
<tr><td>בלי כפילויות (5)</td><td>✅ טבלת dedupe</td><td>✅ idempotency key לכל חשבונית</td><td>⚠️ תלוי ב-API של הספק</td></tr>
<tr><td>מאמץ (3)</td><td>✅ שבוע</td><td>⚠️ 4 שבועות</td><td>⚠️ 3 שבועות + רכש</td></tr>
<tr><td>תפעוליות (3)</td><td>⚠️ עדיין job אחד גדול, הכול או כלום</td><td>✅ retries, DLQ, נראות לכל הודעה</td><td>✅ דשבורדים של הספק</td></tr>
<tr><td>עלות לחודש (2)</td><td>✅ ~$0</td><td>✅ ~$300</td><td>❌ ~$4,500</td></tr>
<tr><td>הפיכות (2)</td><td>✅</td><td>✅</td><td>⚠️ lock-in לפורמט התבניות</td></tr>
<tr><td><strong>החלטה</strong></td><td colspan="3">B — עומד בשני ה-Musts, תפעולי, זול; A כפתרון ביניים השבוע (טבלת dedupe) כי השליחות הכפולות כואבות עכשיו.</td></tr>
</table>
<p>ה-pull request עם ה-threads הוא אופציה A, והטבלה הוגנת כלפיו: הוא זול, לוקח שבוע, ויכול לעצור את הכפילויות. הוא פשוט לא נכנס בחלון. אופציה C נכנסת בחלון, אבל עולה בחודש בערך פי 15 מאופציה B, ואף אחד לא יכול להבטיח שלא יהיו כפילויות.</p>
<p>יש כאן ארבעה מהלכים שאפשר להעתיק. ליד התיקון האמיתי יש אופציה של <strong>"משהו קטן עכשיו"</strong>. אופציית <strong>הקנייה</strong> נשקלה ברצינות. המשקלים קשורים לדרישות. וההחלטה מוסברת במשפט אחד. הטבלה הזאת, יחד עם ה-sizing, היא הרבה פעמים 80% מ-design review מוצלח.</p>
<p>כדי למלא את אופציה B, מישהו היה צריך להכיר תורים, idempotency keys ו-rate limiters. כמה principal צריך לדעת?</p>`
      }
    },
    {
      h: { en: "The mega-checklist (the principal's head knowledge map)", he: "הצ'קליסט הגדול (מפת הידע שבראש של Principal)" },
      body: {
        en: `<p>Wide, and deep enough to explain. The test for each area below isn't "have I heard of it?" but "can I explain it with an example from a real system?". This is the whole map, with the lessons for each area:</p>
<table>
<tr><th>Area</th><th>You should be able to explain, with an example…</th><th>Lessons</th></tr>
<tr><td>Requirements</td><td>Questions to ask, NFR numbers, goals/non-goals, MoSCoW, one-way doors</td><td>pr-architect-questions</td></tr>
<tr><td>Estimation</td><td>QPS, peak, storage, Little's Law, servers, cost per unit</td><td>pr-sizing</td></tr>
<tr><td>Data</td><td>Relational/KV/document/wide-column/graph/time-series/search/vector/OLAP; CAP &amp; PACELC; replication, sharding</td><td>pr-db-landscape, pr-cap-pacelc, db-replication, db-sharding</td></tr>
<tr><td>Scale</td><td>Vertical/horizontal, scale cube, caching, read replicas, partitioning, cells, clusters</td><td>pr-scaling-kinds, pr-clusters, staff-cells-blast-radius</td></tr>
<tr><td>Integration</td><td>REST/gRPC/GraphQL/webhooks/events/CDC; idempotency; queues; rate limiters; 3rd-party deps</td><td>pr-integration-styles, pr-idempotency, pr-queue-kinds, pr-rate-limiters, pr-third-party-deps</td></tr>
<tr><td>Code</td><td>SOLID, GoF patterns, singleton variants, cloud patterns (sidecar, strangler, saga, outbox)</td><td>pr-solid, pr-design-patterns, pr-singletons, pr-cloud-patterns</td></tr>
<tr><td>Runtime</td><td>Concurrency vs parallelism vs multiprocessing, event loop, async/await, garbage collection</td><td>pr-concurrency-parallelism, pr-event-loop, pr-async-await, pr-garbage-collection</td></tr>
<tr><td>Protocols</td><td>HTTP/1.1 vs 2 vs 3, TLS, email (SMTP, SPF/DKIM/DMARC), SMS, push, WebSockets/SSE/MQTT</td><td>pr-http-versions, pr-email-sms, pr-realtime-protocols</td></tr>
<tr><td>Network</td><td>CIDR plan, subnets, egress, endpoints, DNS, hybrid</td><td>pr-network-plan</td></tr>
<tr><td>Quality</td><td>Test pyramid, doubles, contract/load/chaos, testing in prod</td><td>pr-test-strategy</td></tr>
<tr><td>Self-validation</td><td>ADRs, pre-mortem, STRIDE, FMEA, spikes, predicted vs actual</td><td>pr-validate-yourself</td></tr>
<tr><td>Operations</td><td>SLOs, RED/USE, logs, traces, burn-rate alerts, runbooks</td><td>pr-observability-plan, rel-sli-slo-sla</td></tr>
<tr><td>Leadership</td><td>Design docs, strategy, influence, migrations</td><td>staff-design-docs, staff-tech-strategy, staff-influence</td></tr>
</table>
<p>Don't try to study it from top to bottom. Pick a system you know, ideally the one from your current job, and for each row write two sentences about how <em>that</em> system handles it. Every row you can't fill is your next study topic, and probably a risk in that system too.</p>
<p>The invoice batch would have left the Integration row empty, because nobody had asked what happens when a send is repeated.</p>
<p>Knowledge like this fades if you don't use it, so the last part is about what you do every week.</p>`,
        he: `<p>רחב, ומספיק עמוק כדי להסביר. המבחן לכל תחום כאן הוא לא "שמעתי על זה?" אלא "אני יכול להסביר את זה עם דוגמה ממערכת אמיתית?". זאת המפה המלאה, עם השיעורים של כל תחום:</p>
<table>
<tr><th>תחום</th><th>צריך לדעת להסביר, עם דוגמה…</th><th>שיעורים</th></tr>
<tr><td>דרישות</td><td>אילו שאלות לשאול, מספרי NFR, goals/non-goals, MoSCoW, דלתות חד-כיווניות</td><td>pr-architect-questions</td></tr>
<tr><td>הערכה</td><td>QPS, שיא, אחסון, Little's Law, שרתים, עלות ליחידה</td><td>pr-sizing</td></tr>
<tr><td>דאטה</td><td>רלציוני/KV/document/wide-column/graph/time-series/search/vector/OLAP; CAP ו-PACELC; replication, sharding</td><td>pr-db-landscape, pr-cap-pacelc, db-replication, db-sharding</td></tr>
<tr><td>סקייל</td><td>אנכי/אופקי, scale cube, caching, read replicas, partitioning, cells, clusters</td><td>pr-scaling-kinds, pr-clusters, staff-cells-blast-radius</td></tr>
<tr><td>אינטגרציה</td><td>REST/gRPC/GraphQL/webhooks/events/CDC; אידמפוטנטיות; תורים; rate limiters; תלות בצד שלישי</td><td>pr-integration-styles, pr-idempotency, pr-queue-kinds, pr-rate-limiters, pr-third-party-deps</td></tr>
<tr><td>קוד</td><td>SOLID, patterns של GoF, וריאציות של singleton, cloud patterns (sidecar, strangler, saga, outbox)</td><td>pr-solid, pr-design-patterns, pr-singletons, pr-cloud-patterns</td></tr>
<tr><td>Runtime</td><td>Concurrency מול parallelism מול multiprocessing, event loop, async/await, garbage collection</td><td>pr-concurrency-parallelism, pr-event-loop, pr-async-await, pr-garbage-collection</td></tr>
<tr><td>פרוטוקולים</td><td>HTTP/1.1 מול 2 מול 3, TLS, מייל (SMTP, SPF/DKIM/DMARC), SMS, push, WebSockets/SSE/MQTT</td><td>pr-http-versions, pr-email-sms, pr-realtime-protocols</td></tr>
<tr><td>רשת</td><td>תוכנית CIDR, subnets, egress, endpoints, DNS, היברידי</td><td>pr-network-plan</td></tr>
<tr><td>איכות</td><td>פירמידת בדיקות, doubles, contract/load/chaos, בדיקות בפרודקשן</td><td>pr-test-strategy</td></tr>
<tr><td>אימות עצמי</td><td>ADRs, pre-mortem, STRIDE, FMEA, spikes, תחזית מול בפועל</td><td>pr-validate-yourself</td></tr>
<tr><td>תפעול</td><td>SLOs, RED/USE, לוגים, traces, התראות burn-rate, runbooks</td><td>pr-observability-plan, rel-sli-slo-sla</td></tr>
<tr><td>מנהיגות</td><td>Design docs, אסטרטגיה, השפעה, מיגרציות</td><td>staff-design-docs, staff-tech-strategy, staff-influence</td></tr>
</table>
<p>אל תנסה ללמוד אותה מלמעלה למטה. בחר מערכת שאתה מכיר, הכי טוב זו של העבודה הנוכחית, ולכל שורה כתוב שני משפטים על איך <em>המערכת הזאת</em> מטפלת בזה. כל שורה שאתה לא מצליח למלא היא נושא הלימוד הבא שלך, וכנראה גם סיכון במערכת הזאת.</p>
<p>ה-batch של החשבוניות היה משאיר את השורה של אינטגרציה ריקה, כי אף אחד לא שאל מה קורה כששליחה חוזרת על עצמה.</p>
<p>ידע כזה דוהה אם לא משתמשים בו, ולכן החלק האחרון הוא על מה שעושים בכל שבוע.</p>`
      }
    },
    {
      h: { en: "Habits that make the difference", he: "ההרגלים שעושים את ההבדל" },
      body: {
        en: `<p>None of these habits is difficult, and most take less than an hour a week. What makes the difference is that they add up over years.</p>
<ul>
<li><strong>Read postmortems weekly</strong>, yours and public ones (Cloudflare, GitHub, AWS, Google). Most "new" failures are old ones in new clothes.</li>
<li><strong>Keep a numbers notebook</strong> with real throughput, latency and cost figures from your systems. Your estimates become sharp because they're based on something you measured.</li>
<li><strong>Write more than you talk.</strong> A 2-page doc carries your thinking to 50 people; a meeting reaches 8.</li>
<li><strong>Delete things.</strong> A principal's best PRs often remove a service, a queue, a dashboard or an alert.</li>
<li><strong>Do on-call occasionally.</strong> Nothing calibrates design judgment like being paged by your own design.</li>
<li><strong>Grow others.</strong> Review designs by asking questions, not by dictating answers. Your leverage is the quality of the decisions you're not in the room for.</li>
</ul>
<blockquote>⚠️ Production tip: The fastest way to lose principal-level trust is a confident wrong answer. "I don't know — here's how I'd find out in a day" builds more trust than a guess dressed as certainty.</blockquote>
<p>Back to the two engineers who are looking at you. You don't pick a winner. You ask what the window is and what a duplicate costs, write three options in a table, and the answer turns out to be both small and large: a dedupe table this week, and a queue with workers in a month. The thread PR gets a kind review and is closed.</p>
<p>What to remember is the order: problem, numbers, options, and only then tools. If you want to practise the first step, go to <a href="#/lesson/pr-architect-questions">the questions an architect asks</a>. If you already have a design in hand, continue with <a href="#/lesson/pr-validate-yourself">validating your own design</a>.</p>`,
        he: `<p>אף אחד מההרגלים האלה לא קשה, ורובם לוקחים פחות משעה בשבוע. ההבדל נוצר כי הם מצטברים לאורך שנים.</p>
<ul>
<li><strong>קרא postmortems כל שבוע</strong>, שלך וציבוריים (Cloudflare, GitHub, AWS, Google). רוב הכישלונות ה"חדשים" הם ישנים בבגדים חדשים.</li>
<li><strong>החזק מחברת מספרים</strong> עם נתוני throughput, latency ועלות אמיתיים מהמערכות שלך. ההערכות שלך נהיות חדות כי הן מבוססות על משהו שמדדת.</li>
<li><strong>כתוב יותר משאתה מדבר.</strong> מסמך של 2 עמודים מביא את החשיבה שלך ל-50 אנשים; פגישה מגיעה ל-8.</li>
<li><strong>מחק דברים.</strong> ה-PRs הכי טובים של principal מוחקים הרבה פעמים service, תור, dashboard או alert.</li>
<li><strong>עשה on-call מדי פעם.</strong> שום דבר לא מכייל שיקול דעת תכנוני כמו לקבל page מהתכנון של עצמך.</li>
<li><strong>הצמח אחרים.</strong> עשה review לתכנונים בעזרת שאלות, לא בהכתבת תשובות. המינוף שלך הוא איכות ההחלטות שמתקבלות כשאתה לא בחדר.</li>
</ul>
<blockquote>⚠️ טיפ לפרודקשן: הדרך הכי מהירה לאבד אמון ברמת principal היא תשובה שגויה בביטחון. "אני לא יודע, וככה הייתי בודק את זה תוך יום" בונה יותר אמון מניחוש שמחופש לוודאות.</blockquote>
<p>נחזור לשני המהנדסים שמסתכלים עליך. אתה לא בוחר מנצח. אתה שואל מה החלון וכמה עולה כפילות, כותב שלוש אופציות בטבלה, ומתברר שהתשובה היא גם קטנה וגם גדולה: טבלת dedupe השבוע, ותור עם workers בעוד חודש. ה-PR עם ה-threads מקבל review אדיב ונסגר.</p>
<p>מה שצריך לזכור הוא הסדר: בעיה, מספרים, אופציות, ורק אז כלים. כדי לתרגל את הצעד הראשון, עבור אל <a href="#/lesson/pr-architect-questions">השאלות שארכיטקט שואל</a>. אם כבר יש לך תכנון ביד, המשך אל השיעור על <a href="#/lesson/pr-validate-yourself">אימות התכנון של עצמך</a>.</p>`
      }
    }
  ],
  diagram: `   1 DISCOVER -> 2 REQUIRE -> 3 ESTIMATE -> 4 OPTIONS -> 5 DESIGN
        ^                                                    |
        |                                                    v
  11 LEARN                                              6 VALIDATE
  (predicted vs actual,                                     |
   postmortems, ADR triggers)                               v
        ^                                               7 BUILD (+tests)
        |                                                    |
   10 OPERATE <- 9 ROLL OUT (flags, canary) <- 8 INSTRUMENT <-+

  lenses at every step:
  [trade-offs] [blast radius] [reversibility] [simplicity]
  [cost/unit]  [operability]  [data outlives code] [people/Conway]`,
  handsOn: [
    { cmd: "printf '| Area | How does OUR system handle it? |\\n|---|---|\\n| Requirements | |\\n| Sizing | |\\n| Data/CAP | |\\n| Scaling | |\\n| Integration/idempotency | |\\n| Observability | |\\n| Rollout | |\\n' > my-system-map.md", what: { en: "Fill the mega-checklist for the system you work on today. Empty rows = study topics and probably risks.", he: "מלא את הצ'קליסט הגדול עבור המערכת שאתה עובד עליה היום. שורות ריקות = נושאי לימוד וכנראה סיכונים." } },
    { cmd: "curl -s https://api.github.com/repos/danluu/post-mortems | jq '.description'", what: { en: "A curated list of public postmortems — read one a week and write down the failure pattern.", he: "רשימה אוצרת של postmortems ציבוריים — קוראים אחד בשבוע ורושמים את דפוס הכישלון." } },
    { cmd: "printf 'Option | Must1 | Must2 | Effort | Ops | Cost | Reversible\\n' > tradeoffs.csv", what: { en: "Start a weighted trade-off matrix for your next decision, including a 'do something small now' and a 'buy' option.", he: "מתחילים מטריצת trade-offs ממושקלת להחלטה הבאה, כולל אופציית 'משהו קטן עכשיו' ואופציית 'לקנות'." } }
  ],
  mnemonic: {
    en: "\"Discover, Require, Estimate, Options, Design, Validate, Build, Instrument, Roll out, Operate, Learn\" — and the 8 lenses: Trade-off, Blast, Reverse, Simple, Cost, Operate, Data, People.",
    he: "\"לגלות, לדרוש, להעריך, אופציות, לתכנן, לאמת, לבנות, להכשיר, להשיק, לתפעל, ללמוד\" — ו-8 העדשות: Trade-off, Blast, הפיכות, פשטות, עלות, תפעול, דאטה, אנשים."
  },
  pitfalls: [
    { en: "Starting at 'build' because coding feels productive — the most expensive bugs are in requirements and estimates.", he: "להתחיל ב'לבנות' כי קוד מרגיש פרודוקטיבי — הבאגים הכי יקרים נמצאים בדרישות ובהערכות." },
    { en: "Presenting one option. Without alternatives (including 'buy' and 'do less'), reviewers can't see the trade-offs and won't trust the choice.", he: "להציג אופציה אחת. בלי חלופות (כולל 'לקנות' ו'לעשות פחות'), reviewers לא רואים את ה-trade-offs ולא יסמכו על הבחירה." },
    { en: "Optimizing for elegance over operability — a clever design that only its author can debug is a liability.", he: "לבצע אופטימיזציה לאלגנטיות על פני תפעוליות — תכנון מתוחכם שרק הכותב שלו יכול לדבג הוא נטל." },
    { en: "Ignoring the org: a design needing 3 teams to change in lockstep will stall regardless of its technical merit.", he: "להתעלם מהארגון: תכנון שדורש מ-3 צוותים לשנות בתיאום מלא ייתקע בלי קשר לאיכות הטכנית שלו." }
  ],
  interview: [
    { q: { en: "What distinguishes a principal engineer's design approach from a senior engineer's?", he: "מה מבדיל את גישת התכנון של Principal מזו של Senior?" },
      a: { en: "Scope and starting point: a senior designs a good solution to a given problem; a principal questions the problem, frames goals/non-goals, compares options including buying or not building, quantifies trade-offs (cost, risk, reversibility, blast radius), designs for operations and org structure, validates assumptions early, and closes the loop by comparing predictions to reality — and makes many other engineers' decisions better through docs and reviews.", he: "היקף ונקודת התחלה: Senior מתכנן פתרון טוב לבעיה נתונה; Principal מערער על הבעיה, ממסגר goals/non-goals, משווה אופציות כולל לקנות או לא לבנות, מכמת trade-offs (עלות, סיכון, הפיכות, blast radius), מתכנן לתפעול ולמבנה הארגוני, מאמת הנחות מוקדם, וסוגר את הלולאה בהשוואת תחזיות למציאות — ומשפר את ההחלטות של הרבה מהנדסים אחרים דרך מסמכים ו-reviews." } },
    { q: { en: "Walk me through how you'd approach 'our system is too slow' as a principal.", he: "תעביר אותי איך היית ניגש ל'המערכת שלנו איטית מדי' כ-Principal." },
      a: { en: "Discover: slow for whom, which journey, since when, measured how (p50 vs p99)? Require: what target, what's the business cost? Measure: traces of slow requests, RED per dependency, USE on resources. Options: fix the hot query/index, add caching, remove a sync hop, scale a dependency, or accept and set expectations — with cost and risk for each. Validate with a spike/load test, roll out behind a flag/canary, add an SLO so regressions alert, and review predicted vs actual improvement.", he: "לגלות: איטי למי, איזה מסע, ממתי, נמדד איך (p50 מול p99)? לדרוש: מה היעד, מה העלות העסקית? למדוד: traces של בקשות איטיות, RED לכל dependency, USE על משאבים. אופציות: לתקן query/index חם, להוסיף caching, להוריד hop סינכרוני, להגדיל dependency, או לקבל ולתאם ציפיות — עם עלות וסיכון לכל אחת. לאמת עם spike/load test, להשיק מאחורי flag/canary, להוסיף SLO כדי שרגרסיות יתריעו, ולעשות review של שיפור צפוי מול בפועל." } },
    { q: { en: "How do you decide between building and buying?", he: "איך מחליטים בין לבנות ללקנות?" },
      a: { en: "Is it core to our differentiation? If not, lean buy. Compare total cost of ownership over 3 years (engineers × time + on-call + infra) vs license; check vendor SLA, limits, data residency, exit cost/lock-in, and whether integration is a two-way door (keep an abstraction at the seam). Often: buy now, abstract the interface, revisit when scale or needs change.", he: "זה ליבת הבידול שלנו? אם לא, נוטים לקנות. משווים עלות בעלות כוללת ל-3 שנים (מהנדסים × זמן + on-call + תשתית) מול רישיון; בודקים SLA של הספק, limits, data residency, עלות יציאה/lock-in, והאם האינטגרציה היא דלת דו-כיוונית (שומרים אבסטרקציה בתפר). הרבה פעמים: קונים עכשיו, עוטפים את הממשק, וחוזרים לזה כשהסקייל או הצרכים משתנים." } }
  ],
  quiz: [
    { q: { en: "Where does a principal typically start?", he: "איפה Principal בדרך כלל מתחיל?" },
      options: [ { en: "Choosing the database", he: "בחירת ה-database" }, { en: "Writing code", he: "כתיבת קוד" }, { en: "Understanding the problem, users and success metric", he: "הבנת הבעיה, המשתמשים ומדד ההצלחה" }, { en: "Drawing the architecture diagram", he: "ציור דיאגרמת ארכיטקטורה" } ],
      answer: 2, explain: { en: "Step 1 is discovery — sometimes it shows no new system is needed.", he: "צעד 1 הוא גילוי — לפעמים הוא מראה שלא צריך מערכת חדשה." } },
    { q: { en: "Why include a 'buy' and a 'do something small now' option in a trade-off matrix?", he: "למה לכלול אופציית 'לקנות' ו'משהו קטן עכשיו' במטריצת trade-offs?" },
      options: [ { en: "To make the doc longer", he: "כדי להאריך את המסמך" }, { en: "They are often the cheapest way to meet the Musts and reveal what the real fix must justify", he: "הן הרבה פעמים הדרך הזולה ביותר לעמוד ב-Musts ומראות מה התיקון האמיתי צריך להצדיק" }, { en: "Vendors require it", he: "ספקים דורשים את זה" }, { en: "To avoid deciding", he: "כדי להימנע מהחלטה" } ],
      answer: 1, explain: { en: "Honest alternatives anchor the cost/benefit of the ambitious option.", he: "חלופות כנות מעגנות את העלות/תועלת של האופציה השאפתנית." } },
    { q: { en: "'Data outlives code' implies you should invest most design care in…", he: "'דאטה חי יותר מקוד' אומר שצריך להשקיע הכי הרבה תשומת לב ב-…" },
      options: [ { en: "Variable names", he: "שמות משתנים" }, { en: "Schemas, IDs, event formats and public contracts", he: "Schemas, IDs, פורמטים של events וחוזים ציבוריים" }, { en: "CI pipeline speed", he: "מהירות ה-CI pipeline" }, { en: "Dashboard colors", he: "צבעי דשבורד" } ],
      answer: 1, explain: { en: "They're the one-way doors that persist across rewrites.", he: "הן הדלתות החד-כיווניות ששורדות rewrites." } },
    { q: { en: "Conway's law says…", he: "חוק Conway אומר…" },
      options: [ { en: "Latency doubles every year", he: "Latency מוכפל כל שנה" }, { en: "Systems mirror the communication structure of the organization that builds them", he: "מערכות משקפות את מבנה התקשורת של הארגון שבונה אותן" }, { en: "Every system needs a cache", he: "כל מערכת צריכה cache" }, { en: "Tests should be 70% unit", he: "בדיקות צריכות להיות 70% unit" } ],
      answer: 1, explain: { en: "So team boundaries and ownership are architecture decisions too.", he: "לכן גבולות צוותים ו-ownership הם גם החלטות ארכיטקטורה." } }
  ],
  related: ["pr-architect-questions", "pr-sizing", "pr-validate-yourself", "pr-observability-plan", "staff-design-docs", "staff-tech-strategy", "staff-production-readiness", "staff-interview-loop"]
});

/* Glossary — principal track, part 1 */
INFRA.glossary.push({ term: "Non-goals", track: "principal", def: { en: "Reasonable expectations a design explicitly will NOT address, written down to control scope and focus reviews.", he: "ציפיות סבירות שהתכנון במפורש לא יטפל בהן, כתובות כדי לשלוט ב-scope ולמקד reviews." }, lesson: "pr-architect-questions" });
INFRA.glossary.push({ term: "One-way door", track: "principal", def: { en: "A decision that is expensive or impossible to reverse (public API, partition key, ID format) — decide slowly, in writing, with review.", he: "החלטה שיקר או בלתי אפשרי להפוך (API ציבורי, partition key, פורמט ID) — מחליטים לאט, בכתב, עם review." }, lesson: "pr-architect-questions" });
INFRA.glossary.push({ term: "Little's Law", track: "principal", def: { en: "L = λ × W: items in the system equal arrival rate times time in system; sizes pools and explains latency-driven overload.", he: "L = λ × W: מספר הפריטים במערכת שווה לקצב ההגעה כפול הזמן במערכת; קובע גודל pools ומסביר עומס שנגרם מ-latency." }, lesson: "pr-sizing" });
INFRA.glossary.push({ term: "IPAM", track: "principal", def: { en: "IP Address Management: the single source of truth that allocates non-overlapping CIDRs across VPCs, regions and on-prem.", he: "IP Address Management: מקור האמת היחיד שמקצה CIDRs לא חופפים בין VPCs, regions ו-on-prem." }, lesson: "pr-network-plan" });
INFRA.glossary.push({ term: "Contract test", track: "principal", def: { en: "A test where the consumer's expectations of an API are verified against the provider's real code (e.g. Pact), replacing fragile cross-team E2E tests.", he: "בדיקה שבה הציפיות של ה-consumer מ-API מאומתות מול הקוד האמיתי של ה-provider (למשל Pact), במקום E2E שבירים בין צוותים." }, lesson: "pr-test-strategy" });
INFRA.glossary.push({ term: "ADR", track: "principal", def: { en: "Architecture Decision Record: a short, immutable document of one decision — context, options, decision, consequences, re-evaluation trigger.", he: "Architecture Decision Record: מסמך קצר ובלתי משתנה של החלטה אחת — הקשר, אופציות, החלטה, השלכות, trigger להערכה מחדש." }, lesson: "pr-validate-yourself" });
INFRA.glossary.push({ term: "Pre-mortem", track: "principal", def: { en: "A review where the team assumes the project has already failed and lists why, to surface hidden risks early.", he: "Review שבו הצוות מניח שהפרויקט כבר נכשל ומפרט למה, כדי לחשוף סיכונים נסתרים מוקדם." }, lesson: "pr-validate-yourself" });
INFRA.glossary.push({ term: "traceparent", track: "principal", def: { en: "W3C Trace Context header (version-traceid-spanid-flags) that propagates a trace across services and message queues.", he: "Header של W3C Trace Context (version-traceid-spanid-flags) שמעביר trace בין שירותים ותורי הודעות." }, lesson: "pr-observability-plan" });
