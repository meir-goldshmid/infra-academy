/* Principal track: Domain-Driven Design and the architecture styles catalog. */
window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };

INFRA.lessons.push({
  id: "pr-ddd",
  track: "principal",
  order: 120,
  icon: "🧩",
  level: 3,
  minutes: 18,
  title: { en: "Domain-Driven Design: Drawing Service Boundaries That Last", he: "Domain-Driven Design: לצייר גבולות שירות שמחזיקים מעמד" },
  tldr: {
    en: "Split the system where the language and the rules change, not where the database tables are: bounded contexts become modules or services, aggregates guard invariants in one transaction, and everything else talks through events and explicit contracts.",
    he: "מפצלים את המערכת איפה שהשפה והחוקים משתנים, לא איפה שהטבלאות נגמרות: bounded contexts הופכים למודולים או שירותים, aggregates שומרים על invariants בטרנזקציה אחת, וכל השאר מדבר דרך events וחוזים מפורשים."
  },
  intro: {
    en: `<p>An online travel company split its monolith into services, and the split looked obvious: one service for each main table. Now <code>customer-service</code>, <code>order-service</code> and <code>product-service</code> call each other on every request. Showing one booking needs all three, and a change to a cancellation rule needs three deploys in the right order.</p>
<p>The company cut the system where the tables end, but the business doesn't work in tables. <strong>Domain-Driven Design</strong> (DDD) is a way to find better lines. In this lesson we'll redraw this company's boundaries step by step: from the words people use, to the rules that must never break, to a workshop that finds the borders, and finally to the decision of what becomes a service at all.</p>`,
    he: `<p>אתר תיירות פיצל את המונוליט שלו לשירותים, והחלוקה נראתה מובנת מאליה: שירות לכל טבלה ראשית. עכשיו <code>customer-service</code>, <code>order-service</code> ו-<code>product-service</code> קוראים אחד לשני בכל בקשה. כדי להציג הזמנה אחת צריך את שלושתם, ושינוי בחוק ביטולים דורש שלושה deploys בסדר הנכון.</p>
<p>החברה חתכה את המערכת במקום שבו הטבלאות נגמרות, אבל העסק לא עובד בטבלאות. <strong>Domain-Driven Design</strong>, או DDD, הוא דרך למצוא קווים טובים יותר. בשיעור הזה נצייר מחדש את הגבולות של החברה הזאת צעד אחרי צעד: מהמילים שאנשים משתמשים בהן, דרך החוקים שאסור שיישברו, דרך סדנה שמוצאת את הגבולות, ועד ההחלטה מה בכלל הופך לשירות.</p>`
  },
  analogy: {
    en: "A hospital uses the word 'patient' everywhere, but it means different things: at reception it's a name, ID and insurance; in surgery it's blood type, allergies and a procedure; in billing it's a payer and a list of charges. If you build one giant Patient object for all three, every department fights over it. DDD says: let each department (bounded context) own its own model of 'patient', translate at the doors, and agree on a few announcements ('patient admitted', 'patient discharged') that everyone can react to.",
    he: "בבית חולים משתמשים במילה 'מטופל' בכל מקום, אבל היא אומרת דברים שונים: בקבלה זה שם, ת.ז וביטוח; בחדר ניתוח זה סוג דם, אלרגיות ופרוצדורה; בהנהלת חשבונות זה משלם ורשימת חיובים. אם בונים אובייקט Patient ענק אחד לשלושתם, כל מחלקה נלחמת עליו. DDD אומר: תן לכל מחלקה (bounded context) מודל משלה של 'מטופל', תתרגם בדלתות, ותסכים על כמה הודעות ('מטופל התקבל', 'מטופל שוחרר') שכולם יכולים להגיב אליהן."
  },
  sections: [
    {
      h: { en: "Start with the words, then ask what's worth your effort", he: "מתחילים מהמילים, ואז שואלים במה שווה להשקיע" },
      body: {
        en: `<p>DDD starts with a simple agreement. Inside one area of the business, developers and domain experts use the <em>same</em> words, and those words appear in the code. This is the <strong>ubiquitous language</strong>. If the business says "a booking is <em>confirmed</em> once the deposit clears", the code has <code>booking.confirm()</code> and a <code>BookingConfirmed</code> event, not <code>updateStatus(3)</code>. A rule that's written in the words of the business can be checked by the people who know the business.</p>
<p>Next, divide the business itself into parts, called <strong>subdomains</strong>. They don't all deserve the same investment. Look at the last column and compare it with where your best engineers spend their time today:</p>
<table>
<tr><th>Subdomain</th><th>What it is</th><th>Example (online travel)</th><th>Strategy</th></tr>
<tr><td><strong>Core</strong></td><td>What makes you win</td><td>Pricing &amp; availability engine</td><td>Best engineers, rich model, build in-house</td></tr>
<tr><td><strong>Supporting</strong></td><td>Needed, specific to you, not a differentiator</td><td>Partner onboarding, reviews moderation</td><td>Build simply, CRUD is fine</td></tr>
<tr><td><strong>Generic</strong></td><td>Solved problem</td><td>Auth, payments, email, invoicing</td><td>Buy / SaaS (Auth0, Stripe, SES)</td></tr>
</table>
<p>For the travel company, customers come because of the prices and the available rooms, so that's the core. Login and invoices must work, but nobody books a hotel because of them.</p>
<blockquote>💡 Real world: the most common principal-level mistake is gold-plating a generic subdomain (a home-grown auth system) while the core domain is a pile of CRUD endpoints. DDD's first gift is telling you where <em>not</em> to spend effort.</blockquote>
<p>The words also give us the first hint about boundaries. What happens when two teams use the same word and mean different things?</p>`,
        he: `<p>DDD מתחיל מהסכמה פשוטה. בתוך תחום אחד של העסק, המפתחים ואנשי הדומיין משתמשים <em>באותן</em> מילים, והמילים האלה מופיעות בקוד. זאת ה-<strong>ubiquitous language</strong>. אם בעסק אומרים "הזמנה <em>מאושרת</em> ברגע שהמקדמה עוברת", בקוד יש <code>booking.confirm()</code> ו-event בשם <code>BookingConfirmed</code>, ולא <code>updateStatus(3)</code>. חוק שכתוב במילים של העסק יכול להיבדק על ידי מי שמכיר את העסק.</p>
<p>אחר כך מחלקים את העסק עצמו לחלקים, שנקראים <strong>subdomains</strong>. לא כולם מצדיקים אותה השקעה. הסתכל על העמודה האחרונה והשווה אותה למקום שבו המהנדסים הכי טובים שלך עובדים היום:</p>
<table>
<tr><th>Subdomain</th><th>מה זה</th><th>דוגמה (אתר תיירות)</th><th>אסטרטגיה</th></tr>
<tr><td><strong>Core</strong></td><td>מה שגורם לך לנצח</td><td>מנוע תמחור וזמינות</td><td>המהנדסים הכי טובים, מודל עשיר, בונים בבית</td></tr>
<tr><td><strong>Supporting</strong></td><td>נחוץ וייחודי לך, אבל לא מבדל</td><td>קליטת שותפים, מודרציה של ביקורות</td><td>לבנות פשוט, CRUD זה בסדר</td></tr>
<tr><td><strong>Generic</strong></td><td>בעיה פתורה</td><td>Auth, תשלומים, מייל, חשבוניות</td><td>לקנות / SaaS (Auth0, Stripe, SES)</td></tr>
</table>
<p>באתר התיירות, הלקוחות באים בגלל המחירים והחדרים הפנויים, אז זה ה-core. ה-login והחשבוניות חייבים לעבוד, אבל אף אחד לא מזמין מלון בגללם.</p>
<blockquote>💡 מהשטח: הטעות הכי נפוצה ברמת Principal היא להשקיע בטירוף ב-subdomain גנרי (מערכת auth שבנית לבד) בזמן שה-core domain הוא ערימה של CRUD endpoints. המתנה הראשונה של DDD היא להגיד לך איפה <em>לא</em> להשקיע.</blockquote>
<p>המילים נותנות לנו גם את הרמז הראשון לגבולות. מה קורה כששני צוותים משתמשים באותה מילה ומתכוונים לדברים שונים?</p>`
      }
    },
    {
      h: { en: "Bounded contexts: one word, three models", he: "Bounded contexts: מילה אחת, שלושה מודלים" },
      body: {
        en: `<p>Ask what a "product" is. In <em>Catalog</em> it's a title, images and SEO. In <em>Inventory</em> it's a SKU, a warehouse and a quantity. In <em>Pricing</em> it's a base price and rules. The usual reaction is to build one Product that holds everything, and then all three teams have to agree on each change to it.</p>
<p>DDD accepts the difference. Each area gets its own model with the same ID, and that's correct. The border inside which a model and its language stay consistent is called a <strong>bounded context</strong>.</p>
<p>Contexts still need each other, so the next thing to draw is a <strong>context map</strong>, which shows how they relate. The relations have formal names, but they're really about <em>team power and coupling</em>. For each row, ask who has to adapt to whom:</p>
<table>
<tr><th>Pattern</th><th>Meaning</th><th>Use when</th></tr>
<tr><td>Shared kernel</td><td>Two teams share a small model/library</td><td>Tight collaboration, same release rhythm</td></tr>
<tr><td>Customer–supplier</td><td>Downstream's needs shape upstream's API</td><td>Upstream team will prioritize you</td></tr>
<tr><td>Conformist</td><td>Downstream just accepts upstream's model</td><td>No leverage (big vendor, other org)</td></tr>
<tr><td>Anti-corruption layer</td><td>Translate the foreign model at the border</td><td>Legacy or messy upstream must not leak in</td></tr>
<tr><td>Open host + published language</td><td>A stable public API/schema for many consumers</td><td>One upstream, many downstreams</td></tr>
<tr><td>Separate ways</td><td>No integration at all</td><td>Cost of integration &gt; value</td></tr>
</table>
<p>Here is a map that uses four of these patterns, with the name of the relation on each arrow:</p>
<pre>[Catalog] --published language (ProductPublished v2)--&gt; [Search]
[Ordering] --customer/supplier--&gt; [Pricing]
[Ordering] --ACL--&gt; [Legacy ERP]   (translate SAP IDocs -&gt; Order)
[Billing]  --conformist--&gt; [Stripe]</pre>
<p>Look at the last two lines. Both face a foreign model that we can't change, and they answer differently. The ERP's model is messy, so an anti-corruption layer (ACL) translates it at the door. Stripe's model is good enough, so Billing simply accepts it and saves the translation.</p>
<blockquote>⚠️ Production tip: draw the context map before drawing services. If two contexts need a synchronous call for every request and share half their fields, they are probably one context split too early.</blockquote>
<p>We have borders between the areas. Now let's go inside one of them, where the rules live.</p>`,
        he: `<p>שאל מה זה "מוצר". ב-<em>Catalog</em> זה כותרת, תמונות ו-SEO. ב-<em>Inventory</em> זה SKU, מחסן וכמות. ב-<em>Pricing</em> זה מחיר בסיס וחוקים. התגובה הרגילה היא לבנות Product אחד שמחזיק הכול, ואז שלושת הצוותים צריכים להסכים על כל שינוי בו.</p>
<p>DDD מקבל את ההבדל. כל תחום מקבל מודל משלו עם אותו ID, וזה נכון. הגבול שבתוכו המודל והשפה נשארים עקביים נקרא <strong>bounded context</strong>.</p>
<p>ה-contexts עדיין צריכים אחד את השני, אז הדבר הבא לצייר הוא <strong>context map</strong>, שמראה איך הם קשורים. לקשרים יש שמות רשמיים, אבל בעצם מדובר ב<em>כוח בין צוותים ובצימוד</em>. בכל שורה, שאל מי צריך להתאים את עצמו למי:</p>
<table>
<tr><th>דפוס</th><th>משמעות</th><th>מתי</th></tr>
<tr><td>Shared kernel</td><td>שני צוותים חולקים מודל/ספרייה קטנים</td><td>שיתוף פעולה הדוק, אותו קצב releases</td></tr>
<tr><td>Customer–supplier</td><td>הצרכים של ה-downstream מעצבים את ה-API של ה-upstream</td><td>צוות ה-upstream ייתן לך עדיפות</td></tr>
<tr><td>Conformist</td><td>ה-downstream פשוט מקבל את המודל של ה-upstream</td><td>אין לך מנוף (vendor גדול, ארגון אחר)</td></tr>
<tr><td>Anti-corruption layer</td><td>מתרגמים את המודל הזר בגבול</td><td>Legacy או upstream מבולגן שאסור שיחלחל פנימה</td></tr>
<tr><td>Open host + published language</td><td>API/schema ציבורי ויציב להרבה צרכנים</td><td>Upstream אחד, הרבה downstreams</td></tr>
<tr><td>Separate ways</td><td>בלי אינטגרציה בכלל</td><td>העלות של אינטגרציה גדולה מהערך</td></tr>
</table>
<p>הנה מפה שמשתמשת בארבעה מהדפוסים האלה, עם שם הקשר על כל חץ:</p>
<pre>[Catalog] --published language (ProductPublished v2)--&gt; [Search]
[Ordering] --customer/supplier--&gt; [Pricing]
[Ordering] --ACL--&gt; [Legacy ERP]   (translate SAP IDocs -&gt; Order)
[Billing]  --conformist--&gt; [Stripe]</pre>
<p>הסתכל על שתי השורות האחרונות. בשתיהן יש מודל זר שאנחנו לא יכולים לשנות, והתשובה שונה. המודל של ה-ERP מבולגן, ולכן anti-corruption layer (בקיצור ACL) מתרגם אותו בדלת. המודל של Stripe טוב מספיק, ולכן Billing פשוט מקבל אותו וחוסך את התרגום.</p>
<blockquote>⚠️ טיפ לפרודקשן: צייר את ה-context map לפני שאתה מצייר שירותים. אם שני contexts צריכים קריאה סינכרונית בכל בקשה וחולקים חצי מהשדות, כנראה שזה context אחד שפוצל מוקדם מדי.</blockquote>
<p>יש לנו גבולות בין התחומים. עכשיו ניכנס לתוך אחד מהם, למקום שבו גרים החוקים.</p>`
      }
    },
    {
      h: { en: "Who guards the rules? Aggregates", he: "מי שומר על החוקים? Aggregates" },
      body: {
        en: `<p>Take a rule: an order has between 1 and 50 lines, and nobody adds a line after it was placed. A rule that must always be true is called an <strong>invariant</strong>. If any piece of code can write to the order lines, sooner or later one of them will break it.</p>
<p>An <strong>aggregate</strong> prevents that. It's a cluster of objects that change together in <em>one transaction</em>, with one <strong>root</strong> that enforces the invariants. Code outside may hold a reference only to the root, by ID, and never to the parts inside. In the example, look for the places where the order refuses:</p>
<pre>class Order {                       // aggregate root
  private lines: OrderLine[] = [];
  private status: "DRAFT" | "PLACED" = "DRAFT";
  constructor(readonly id: OrderId,
              readonly customerId: CustomerId) {}

  addLine(sku: Sku, qty: number, price: Money) {
    if (this.status !== "DRAFT")
      throw new DomainError("order already placed");
    if (qty &lt;= 0) throw new DomainError("qty must be &gt; 0");
    this.lines.push(new OrderLine(sku, qty, price));
  }

  place(): OrderPlaced {             // invariant: 1..50 lines
    if (this.lines.length === 0 || this.lines.length &gt; 50)
      throw new DomainError("order must have 1..50 lines");
    this.status = "PLACED";
    return new OrderPlaced(this.id, this.total());
  }

  total(): Money {
    return this.lines.reduce((s, l) =&gt; s.add(l.subtotal()),
                             Money.zero("ILS"));
  }
}</pre>
<p>The lines are private, so the only way in is through <code>addLine</code> and <code>place</code>, and both check first. It's impossible to reach an order with 51 lines and the status PLACED. Note also that <code>place</code> returns an event, <code>OrderPlaced</code>, which we'll need in a moment.</p>
<p>There are two kinds of objects inside. An <strong>entity</strong> has an identity that survives change: <code>Order#o-81</code> is the same order after you add a line. A <strong>value object</strong> is defined only by its values. It's immutable and compared by value, like <code>Money(129.00, "ILS")</code>, <code>Address</code> or <code>DateRange</code>. Put behaviour and validation in value objects, and you'll stop passing bare numbers and strings around, a habit known as primitive obsession.</p>
<p>How big should an aggregate be? As small as you can. Refer to other aggregates by ID, change one aggregate per transaction, and let consistency between aggregates be <em>eventual</em>, through domain events.</p>
<blockquote>💡 Real world: "the customer's credit limit must not be exceeded across all their open orders" is a rule spanning many Order aggregates. Don't make a giant Customer aggregate that holds all the orders. Use a Credit context that reserves credit on <code>OrderPlaced</code> and rejects with a compensating event.</blockquote>
<p>This works well once you know where the borders are. In a real company, how do you find them?</p>`,
        he: `<p>קח חוק: בהזמנה יש בין 1 ל-50 שורות, ואף אחד לא מוסיף שורה אחרי שהיא בוצעה. חוק שחייב להיות נכון תמיד נקרא <strong>invariant</strong>. אם כל קטע קוד יכול לכתוב לשורות ההזמנה, במוקדם או במאוחר אחד מהם ישבור אותו.</p>
<p><strong>Aggregate</strong> מונע את זה. הוא אשכול של אובייקטים שמשתנים יחד ב<em>טרנזקציה אחת</em>, עם <strong>root</strong> אחד שאוכף את ה-invariants. קוד מבחוץ מחזיק reference רק ל-root, לפי ID, ואף פעם לא לחלקים שבפנים. בדוגמה, חפש את המקומות שבהם ההזמנה מסרבת:</p>
<pre>class Order {                       // aggregate root
  private lines: OrderLine[] = [];
  private status: "DRAFT" | "PLACED" = "DRAFT";
  constructor(readonly id: OrderId,
              readonly customerId: CustomerId) {}

  addLine(sku: Sku, qty: number, price: Money) {
    if (this.status !== "DRAFT")
      throw new DomainError("order already placed");
    if (qty &lt;= 0) throw new DomainError("qty must be &gt; 0");
    this.lines.push(new OrderLine(sku, qty, price));
  }

  place(): OrderPlaced {             // invariant: 1..50 lines
    if (this.lines.length === 0 || this.lines.length &gt; 50)
      throw new DomainError("order must have 1..50 lines");
    this.status = "PLACED";
    return new OrderPlaced(this.id, this.total());
  }

  total(): Money {
    return this.lines.reduce((s, l) =&gt; s.add(l.subtotal()),
                             Money.zero("ILS"));
  }
}</pre>
<p>השורות הן private, ולכן הדרך היחידה פנימה היא דרך <code>addLine</code> ו-<code>place</code>, ושתיהן בודקות קודם. אי אפשר להגיע להזמנה עם 51 שורות ובסטטוס PLACED. שים לב גם ש-<code>place</code> מחזירה event בשם <code>OrderPlaced</code>, ועוד רגע נצטרך אותו.</p>
<p>יש שני סוגי אובייקטים בפנים. ל-<strong>entity</strong> יש זהות ששורדת שינויים: <code>Order#o-81</code> היא אותה הזמנה גם אחרי שהוספת שורה. <strong>Value object</strong> מוגדר רק לפי הערכים שלו. הוא immutable ומשווים אותו לפי ערך, כמו <code>Money(129.00, "ILS")</code>, <code>Address</code> או <code>DateRange</code>. שים התנהגות ו-validation ב-value objects, ותפסיק להעביר ממקום למקום מספרים ומחרוזות חשופים, הרגל שנקרא primitive obsession.</p>
<p>כמה גדול צריך להיות aggregate? קטן ככל האפשר. הפנה ל-aggregates אחרים לפי ID, שנה aggregate אחד בכל טרנזקציה, ותן לעקביות בין aggregates להיות <em>eventual</em>, דרך domain events.</p>
<blockquote>💡 מהשטח: "אסור לחרוג ממסגרת האשראי של הלקוח על פני כל ההזמנות הפתוחות שלו" הוא חוק שחוצה הרבה Order aggregates. אל תבנה Customer aggregate ענק שמחזיק את כל ההזמנות. השתמש ב-Credit context ששומר אשראי על <code>OrderPlaced</code> ודוחה עם event מפצה.</blockquote>
<p>זה עובד טוב כשכבר יודעים איפה הגבולות. בחברה אמיתית, איך מוצאים אותם?</p>`
      }
    },
    {
      h: { en: "Event storming: finding the borders in one room", he: "Event storming: למצוא את הגבולות בחדר אחד" },
      body: {
        en: `<p>You put the people who know the business in front of a very long wall. <strong>Event storming</strong> is a 2–4 hour workshop for engineers and domain experts with a lot of sticky notes. It has five steps:</p>
<ol>
<li><strong>Chaotic exploration.</strong> Everyone writes domain events, in the past tense, on orange stickies: <em>Cart Checked Out, Payment Authorized, Room Released</em>.</li>
<li><strong>Timeline.</strong> Order them from left to right. Duplicates and arguments reveal hidden complexity, and you mark those hot spots in red or pink.</li>
<li><strong>Commands &amp; actors.</strong> Blue stickies show what triggers each event (<em>Place Order</em>), and yellow ones show who does it (<em>Guest, Hotel Manager</em>). Purple is for policies: "whenever <em>Payment Failed</em>, then <em>Cancel Reservation</em>".</li>
<li><strong>Aggregates.</strong> Group the commands and events around the thing that enforces the rule.</li>
<li><strong>Boundaries.</strong> Draw lines where the language shifts and where few events cross. These are your candidate bounded contexts.</li>
</ol>
<p>Written as text, a small part of the wall looks like this. Round brackets are commands, curly ones are aggregates. Look at what crosses the border at the bottom:</p>
<pre>[Guest] -&gt; (Place Order) -&gt; {Order} -&gt; OrderPlaced
   policy: whenever OrderPlaced -&gt; (Authorize Payment)
(Authorize Payment) -&gt; {Payment} -&gt; PaymentAuthorized
   policy: whenever PaymentFailed -&gt; (Cancel Order)
   ------------------ boundary: Ordering | Payments ---</pre>
<p>Only a few events pass between Ordering and Payments, and neither side needs the other's tables. That's a good border. If you had to draw dozens of arrows across the line, it would be in the wrong place.</p>
<blockquote>💡 Real world: the output that matters is not the wall photo but three artifacts: a glossary per context, a context map, and a short list of hot spots that become design-doc questions.</blockquote>
<p>You leave the room with a list of contexts. Should each of them become a service?</p>`,
        he: `<p>מעמידים את מי שמכיר את העסק מול קיר ארוך מאוד. <strong>Event storming</strong> היא סדנה של 2–4 שעות למהנדסים ולאנשי דומיין, עם הרבה פתקים. יש בה חמישה שלבים:</p>
<ol>
<li><strong>חקירה כאוטית.</strong> כל אחד כותב domain events, בזמן עבר, על פתקים כתומים: <em>Cart Checked Out, Payment Authorized, Room Released</em>.</li>
<li><strong>ציר זמן.</strong> מסדרים אותם משמאל לימין. כפילויות וויכוחים חושפים מורכבות נסתרת, ואת ה-hot spots האלה מסמנים באדום או בוורוד.</li>
<li><strong>Commands ושחקנים.</strong> פתקים כחולים מראים מה מפעיל כל event (<em>Place Order</em>), וצהובים מראים מי עושה את זה (<em>אורח, מנהל מלון</em>). סגול הוא ל-policies: "בכל פעם ש-<em>Payment Failed</em>, אז <em>Cancel Reservation</em>".</li>
<li><strong>Aggregates.</strong> מקבצים את ה-commands וה-events סביב הדבר שאוכף את החוק.</li>
<li><strong>גבולות.</strong> מותחים קווים במקום שבו השפה משתנה ובמקום שמעט events חוצים אותו. אלה המועמדים ל-bounded contexts.</li>
</ol>
<p>כשכותבים אותו כטקסט, חלק קטן מהקיר נראה ככה. סוגריים עגולים הם commands, ומסולסלים הם aggregates. הסתכל מה חוצה את הגבול שלמטה:</p>
<pre>[Guest] -&gt; (Place Order) -&gt; {Order} -&gt; OrderPlaced
   policy: whenever OrderPlaced -&gt; (Authorize Payment)
(Authorize Payment) -&gt; {Payment} -&gt; PaymentAuthorized
   policy: whenever PaymentFailed -&gt; (Cancel Order)
   ------------------ boundary: Ordering | Payments ---</pre>
<p>רק מעט events עוברים בין Ordering ל-Payments, ואף צד לא צריך את הטבלאות של השני. זה גבול טוב. אם היית צריך למתוח עשרות חצים מעבר לקו, הוא היה במקום הלא נכון.</p>
<blockquote>💡 מהשטח: התוצר שחשוב הוא לא התמונה של הקיר אלא שלושה דברים: מילון לכל context, context map, ורשימה קצרה של hot spots שהופכים לשאלות ב-design doc.</blockquote>
<p>יצאת מהחדר עם רשימה של contexts. האם כל אחד מהם צריך להפוך לשירות?</p>`
      }
    },
    {
      h: { en: "Should every context become a service?", he: "האם כל context צריך להיות שירות?" },
      body: {
        en: `<p>No. A bounded context is a <em>logical</em> border. You can deploy it as a module in a modular monolith, as one service, or (rarely) as a few services. The choice depends on team ownership, on load and on how often things change. When most of your answers fall in the middle column, stay with a module:</p>
<table>
<tr><th>Signal</th><th>Keep as module</th><th>Extract as service</th></tr>
<tr><td>Team</td><td>Same team owns neighbors</td><td>Separate team, separate on-call</td></tr>
<tr><td>Scale</td><td>Similar load profile</td><td>10x different load or hardware (GPU)</td></tr>
<tr><td>Change rate</td><td>Changes ship together</td><td>Independent release cadence</td></tr>
<tr><td>Data</td><td>Shares transactions with neighbors</td><td>Own data, async integration OK</td></tr>
<tr><td>Compliance</td><td>Same rules</td><td>PCI/PHI scope to isolate</td></tr>
</table>
<p>Notice that "the code is big" isn't in the table. You pay for a service with network calls and with separate data, so it should buy you something specific in return.</p>
<p>Now we can say what went wrong at the travel company, because it made the most classic mistake of all. Four mistakes are worth recognising:</p>
<ul>
<li><strong>Entity-per-service.</strong> A <code>customer-service</code>, <code>order-service</code> and <code>product-service</code> are split by nouns. Every use case becomes a distributed join and a chain of sync calls. Split by <em>capability</em> (Ordering, Fulfillment, Pricing), not by table.</li>
<li><strong>Anemic domain model.</strong> The classes have only getters and setters, and all the rules sit in 2,000-line "service" classes. Invariants get duplicated and then broken. Put the behaviour on the aggregate.</li>
<li><strong>A shared database between contexts.</strong> It kills the border silently: one team's migration breaks another team's reports.</li>
<li><strong>DDD everywhere.</strong> In a generic subdomain, the tactical patterns (aggregates, repositories, events) are only ceremony. Use them in the core.</li>
</ul>
<blockquote>⚠️ Production tip: enforce module borders in a monolith with tooling: ArchUnit (Java), Packwerk (Ruby), dependency-cruiser (TS), import-linter (Python). A border that isn't checked in CI erodes within months.</blockquote>
<p>With lines drawn by capability, the travel company shows a booking from Ordering alone, and the cancellation rule lives in one place and ships in one deploy. Payments hears about it through an event. If you remember one sentence, take this one: the language draws the line, the aggregate guards the rule, and events cross the border. To choose the shape that holds these contexts, continue to the <a href="#/lesson/pr-architecture-styles">catalog of architecture styles</a>. For the events between them, see <a href="#/lesson/arch-event-driven">event-driven architecture</a>.</p>`,
        he: `<p>לא. Bounded context הוא גבול <em>לוגי</em>. אפשר לפרוס אותו כמודול ב-modular monolith, כשירות אחד, או (לעתים רחוקות) ככמה שירותים. הבחירה תלויה בבעלות של הצוותים, בעומס ובקצב השינויים. כשרוב התשובות שלך נופלות בעמודה האמצעית, הישאר עם מודול:</p>
<table>
<tr><th>סימן</th><th>להשאיר כמודול</th><th>לחלץ לשירות</th></tr>
<tr><td>צוות</td><td>אותו צוות אחראי על השכנים</td><td>צוות נפרד, on-call נפרד</td></tr>
<tr><td>סקייל</td><td>פרופיל עומס דומה</td><td>עומס שונה פי 10 או חומרה אחרת (GPU)</td></tr>
<tr><td>קצב שינוי</td><td>השינויים יוצאים יחד</td><td>קצב releases עצמאי</td></tr>
<tr><td>Data</td><td>חולק טרנזקציות עם השכנים</td><td>Data משלו, אינטגרציה אסינכרונית מספיקה</td></tr>
<tr><td>Compliance</td><td>אותם חוקים</td><td>Scope של PCI/PHI שצריך לבודד</td></tr>
</table>
<p>שים לב ש"הקוד גדול" לא מופיע בטבלה. על שירות משלמים בקריאות רשת וב-data נפרד, ולכן הוא צריך לתת לך משהו מסוים בתמורה.</p>
<p>עכשיו אפשר להגיד מה השתבש באתר התיירות, כי הוא עשה את הטעות הכי קלאסית שיש. ארבע טעויות כדאי לזהות:</p>
<ul>
<li><strong>Entity-per-service.</strong> השירותים <code>customer-service</code>, <code>order-service</code> ו-<code>product-service</code> מפוצלים לפי שמות עצם. כל use case הופך ל-join מבוזר ולשרשרת של קריאות סינכרוניות. פצל לפי <em>יכולת</em> (Ordering, Fulfillment, Pricing), לא לפי טבלה.</li>
<li><strong>Anemic domain model.</strong> במחלקות יש רק getters ו-setters, וכל החוקים יושבים במחלקות "service" של 2,000 שורות. ה-invariants משוכפלים ואז נשברים. שים את ההתנהגות על ה-aggregate.</li>
<li><strong>Database משותף בין contexts.</strong> הוא הורג את הגבול בשקט: מיגרציה של צוות אחד שוברת את הדוחות של צוות אחר.</li>
<li><strong>DDD בכל מקום.</strong> ב-subdomain גנרי, הדפוסים הטקטיים (aggregates, repositories, events) הם רק טקס. השתמש בהם ב-core.</li>
</ul>
<blockquote>⚠️ טיפ לפרודקשן: אכוף גבולות בין מודולים במונוליט עם כלים: ArchUnit (Java), Packwerk (Ruby), dependency-cruiser (TS), import-linter (Python). גבול שלא נבדק ב-CI נשחק תוך כמה חודשים.</blockquote>
<p>כשהקווים עוברים לפי יכולות, אתר התיירות מציג הזמנה מתוך Ordering לבדו, וחוק הביטולים גר במקום אחד ויוצא ב-deploy אחד. Payments שומע על זה דרך event. אם תזכור משפט אחד, קח את זה: השפה מותחת את הקו, ה-aggregate שומר על החוק, ו-events חוצים את הגבול. כדי לבחור את הצורה שתחזיק את ה-contexts האלה, המשך אל <a href="#/lesson/pr-architecture-styles">קטלוג סגנונות הארכיטקטורה</a>. על ה-events שביניהם, קרא על <a href="#/lesson/arch-event-driven">ארכיטקטורת event-driven</a>.</p>`
      }
    }
  ],
  diagram: `            Online travel company
 +-------------+  OrderPlaced   +-------------+
 |  Ordering   |--------------->|  Payments   |
 | {Order}     |<---------------| {Payment}   |
 +-------------+ PaymentFailed  +-------------+
      | customer/supplier             | conformist
      v                               v
 +-------------+                 [ Stripe ]
 |  Pricing    |  (core domain)
 +-------------+
      ^ ACL (translate IDocs)
 [ Legacy ERP ]
 Each box = bounded context: own model, own data, own language`,
  handsOn: [
    { cmd: "npx depcruise src --include-only '^src' --output-type err", what: { en: "Check that modules (bounded contexts) in a TS monolith don't import each other's internals; add forbidden rules to .dependency-cruiser.js.", he: "לבדוק שמודולים (bounded contexts) במונוליט TS לא מייבאים את הפנים אחד של השני; מוסיפים חוקי forbidden ל-.dependency-cruiser.js." } },
    { cmd: "pip install import-linter && lint-imports", what: { en: "Same for Python: define 'independence' and 'layers' contracts between packages in .importlinter and fail CI on violations.", he: "אותו דבר ב-Python: מגדירים חוזי 'independence' ו-'layers' בין packages ב-.importlinter ומכשילים את ה-CI על הפרות." } },
    { cmd: "grep -rhoE 'class [A-Z][a-zA-Z]+(Service|Manager|Helper)' src | sort | uniq -c | sort -rn | head", what: { en: "Smell test for an anemic model: many *Service/*Manager classes holding the rules instead of the domain objects.", he: "בדיקת ריח למודל anemic: הרבה מחלקות *Service/*Manager שמחזיקות את החוקים במקום אובייקטי הדומיין." } },
    { cmd: "git log --since=6.months --name-only --format='' | cut -d/ -f2 | sort | uniq -c | sort -rn", what: { en: "Change-coupling hint: folders that always change together are probably one bounded context.", he: "רמז לצימוד שינויים: תיקיות שתמיד משתנות יחד הן כנראה bounded context אחד." } }
  ],
  mnemonic: {
    en: "Language draws the line, the aggregate guards the rule, events cross the border.",
    he: "השפה מותחת את הקו, ה-aggregate שומר על החוק, ה-events חוצים את הגבול."
  },
  pitfalls: [
    { en: "Splitting services by nouns (entity-per-service). You get chatty sync calls and distributed transactions for every use case. Split by business capability and bounded context instead.", he: "לפצל שירותים לפי שמות עצם (entity-per-service). מקבלים קריאות סינכרוניות פטפטניות וטרנזקציות מבוזרות בכל use case. מפצלים לפי יכולת עסקית ו-bounded context." },
    { en: "Huge aggregates ('Customer' holding all orders, addresses and tickets). Every write locks everything, contention explodes. Keep aggregates small and reference others by ID.", he: "Aggregates ענקיים ('Customer' שמחזיק את כל ההזמנות, הכתובות והטיקטים). כל כתיבה נועלת הכול וה-contention מתפוצץ. שומרים aggregates קטנים ומפנים לאחרים לפי ID." },
    { en: "Applying full tactical DDD to generic subdomains. Repositories and domain events around a settings page are ceremony; save the rich model for the core domain.", he: "להפעיל DDD טקטי מלא על subdomains גנריים. Repositories ו-domain events סביב עמוד הגדרות הם טקס; שומרים את המודל העשיר ל-core domain." }
  ],
  interview: [
    {
      q: { en: "How would you decide the service boundaries for a new marketplace platform?", he: "איך היית מחליט על גבולות השירותים לפלטפורמת marketplace חדשה?" },
      a: { en: "Start from the domain, not the database: run event storming with domain experts, classify subdomains (core: matching/pricing; supporting: seller onboarding; generic: payments, auth), and draw bounded contexts where the language changes. Produce a context map with relationship patterns (ACL to the legacy ERP, conformist to Stripe). Then map contexts to deployables by team ownership, scaling and change cadence — often a modular monolith first, with 1–2 contexts extracted where load or compliance differs. Enforce module boundaries in CI and integrate via domain events with an outbox.", he: "מתחילים מהדומיין, לא מה-database: מריצים event storming עם אנשי הדומיין, מסווגים subdomains (core: matching/תמחור; supporting: קליטת מוכרים; generic: תשלומים, auth), ומותחים bounded contexts איפה שהשפה משתנה. מוציאים context map עם דפוסי קשר (ACL ל-ERP הישן, conformist ל-Stripe). אחר כך ממפים contexts ליחידות deploy לפי בעלות צוותית, סקייל וקצב שינוי — הרבה פעמים modular monolith קודם, עם 1–2 contexts שמחולצים איפה שהעומס או ה-compliance שונים. אוכפים גבולות מודולים ב-CI ומתחברים דרך domain events עם outbox." }
    },
    {
      q: { en: "What is an aggregate and how big should it be?", he: "מה זה aggregate וכמה גדול הוא צריך להיות?" },
      a: { en: "A consistency boundary: the set of objects that must change atomically to keep an invariant, accessed only through its root. It should be as small as the true invariants allow — usually one root plus a few value objects/child entities. Rules spanning aggregates are handled with eventual consistency (domain events, sagas), because big aggregates cause lock contention and slow writes.", he: "גבול עקביות: קבוצת האובייקטים שחייבים להשתנות באופן אטומי כדי לשמור על invariant, ונגישים רק דרך ה-root. הוא צריך להיות קטן ככל שה-invariants האמיתיים מאפשרים — בדרך כלל root אחד ועוד כמה value objects או ישויות בנות. חוקים שחוצים aggregates מטופלים ב-eventual consistency (domain events, sagas), כי aggregates גדולים גורמים ל-lock contention וכתיבות איטיות." }
    }
  ],
  quiz: [
    {
      q: { en: "'Product' means different things in Catalog, Inventory and Pricing. What does DDD recommend?", he: "'מוצר' אומר דברים שונים ב-Catalog, Inventory ו-Pricing. מה DDD ממליץ?" },
      options: [
        { en: "One canonical Product model shared by all services", he: "מודל Product קנוני אחד שכל השירותים חולקים" },
        { en: "Each bounded context owns its own Product model, linked by ID and translated at the borders", he: "לכל bounded context מודל Product משלו, מקושרים לפי ID ומתורגמים בגבולות" },
        { en: "Put Product in a shared database table", he: "לשים את Product בטבלה משותפת ב-database" },
        { en: "Rename them to avoid confusion", he: "לשנות להם שמות כדי למנוע בלבול" }
      ],
      answer: 1,
      explain: { en: "A single shared model couples every team to every other. Separate models per context, connected by IDs and events, keep each context free to evolve.", he: "מודל משותף אחד מצמיד כל צוות לכל צוות אחר. מודלים נפרדים לכל context, מחוברים לפי IDs ו-events, משאירים לכל context חופש להתפתח." }
    },
    {
      q: { en: "Which rule belongs inside one aggregate?", he: "איזה חוק שייך לתוך aggregate אחד?" },
      options: [
        { en: "An order must have between 1 and 50 lines", he: "להזמנה חייבות להיות בין 1 ל-50 שורות" },
        { en: "Total open orders of a customer must not exceed their credit limit", he: "סך ההזמנות הפתוחות של לקוח לא יחרוג ממסגרת האשראי" },
        { en: "A product must be in stock in some warehouse", he: "מוצר חייב להיות במלאי באיזשהו מחסן" },
        { en: "Every order must eventually be shipped", he: "כל הזמנה חייבת להישלח בסופו של דבר" }
      ],
      answer: 0,
      explain: { en: "The line-count rule only needs the Order's own data, so the Order root enforces it in one transaction. The others span many aggregates or contexts and are handled with eventual consistency.", he: "חוק מספר השורות צריך רק את ה-data של ה-Order עצמו, אז ה-root אוכף אותו בטרנזקציה אחת. האחרים חוצים הרבה aggregates או contexts ומטופלים ב-eventual consistency." }
    },
    {
      q: { en: "Your team must integrate with a messy 20-year-old ERP. Which context-map pattern protects your model?", he: "הצוות שלך צריך להתחבר ל-ERP מבולגן בן 20. איזה דפוס context map מגן על המודל שלך?" },
      options: [
        { en: "Shared kernel", he: "Shared kernel" },
        { en: "Conformist", he: "Conformist" },
        { en: "Anti-corruption layer", he: "Anti-corruption layer" },
        { en: "Separate ways", he: "Separate ways" }
      ],
      answer: 2,
      explain: { en: "An ACL translates the ERP's concepts into your language at the border so its model doesn't leak in. Conformist would adopt the mess.", he: "ACL מתרגם את המושגים של ה-ERP לשפה שלך בגבול כדי שהמודל שלו לא יחלחל פנימה. Conformist היה מאמץ את הבלגן." }
    },
    {
      q: { en: "Services named customer-service, order-service and product-service call each other synchronously for every request. What's the likely root cause?", he: "שירותים בשם customer-service, order-service ו-product-service קוראים אחד לשני סינכרונית בכל בקשה. מה כנראה שורש הבעיה?" },
      options: [
        { en: "Not enough caching", he: "אין מספיק caching" },
        { en: "Entity-per-service split instead of capability-based bounded contexts", he: "פיצול entity-per-service במקום bounded contexts לפי יכולת" },
        { en: "Wrong programming language", he: "שפת תכנות לא נכונה" },
        { en: "Too few replicas", he: "מעט מדי replicas" }
      ],
      answer: 1,
      explain: { en: "Splitting by nouns forces every use case to assemble data across services. Boundaries drawn around capabilities keep most use cases inside one context.", he: "פיצול לפי שמות עצם מכריח כל use case להרכיב data מכמה שירותים. גבולות סביב יכולות משאירים את רוב ה-use cases בתוך context אחד." }
    }
  ],
  related: ["pr-architecture-styles", "arch-monolith-vs-microservices", "arch-event-driven", "pr-cloud-patterns", "pr-integration-styles", "pr-solid"]
});

INFRA.lessons.push({
  id: "pr-architecture-styles",
  track: "principal",
  order: 121,
  icon: "🏛️",
  level: 3,
  minutes: 20,
  title: { en: "Architecture Styles Catalog: Which Shape, When and Why", he: "קטלוג סגנונות ארכיטקטורה: איזו צורה, מתי ולמה" },
  tldr: {
    en: "There is no best architecture, only the best fit for your top 3 architecture characteristics, your team shape and your stage: start with the simplest style that meets them, keep boundaries clean, and evolve deliberately.",
    he: "אין ארכיטקטורה הכי טובה, יש רק את ההתאמה הכי טובה ל-3 מאפייני הארכיטקטורה החשובים לך, למבנה הצוותים ולשלב שבו אתה נמצא: מתחילים בסגנון הכי פשוט שעונה עליהם, שומרים על גבולות נקיים, ומתפתחים בכוונה."
  },
  intro: {
    en: `<p>A new product, eight engineers, and a first architecture meeting. One person wants microservices, "because that's how Netflix does it". Another wants serverless, a third says that a monolith is good enough, and after an hour the discussion is about taste.</p>
<p>All three may be right, for some company. In this lesson we'll turn the argument into a decision. First we'll choose what matters, then walk through the main architecture styles with the price of each one, compare them in one table, and finish with how a system moves from one style to the next as the company grows.</p>`,
    he: `<p>מוצר חדש, שמונה מהנדסים, ופגישת ארכיטקטורה ראשונה. אחד רוצה microservices, "כי ככה Netflix עושים". אחר רוצה serverless, שלישי אומר שמונוליט מספיק טוב, ואחרי שעה הדיון הוא על טעם.</p>
<p>שלושתם יכולים להיות צודקים, בחברה מסוימת. בשיעור הזה נהפוך את הוויכוח להחלטה. קודם נבחר מה חשוב, אחר כך נעבור על סגנונות הארכיטקטורה המרכזיים ועל המחיר של כל אחד, נשווה ביניהם בטבלה אחת, ונסיים בשאלה איך מערכת עוברת מסגנון לסגנון כשהחברה גדלה.</p>`
  },
  analogy: {
    en: "Architecture styles are building types. A studio apartment (monolith) is cheap and everything is one step away, but you can't renovate the kitchen while someone sleeps. An apartment building with separate units (modular monolith) shares plumbing but has walls. A neighborhood of houses (microservices) lets each family renovate freely, but now you need roads, mail delivery and a municipality. A food truck (serverless) appears only when customers come. You don't pick the 'best building' — you pick based on how many people live there and how often they renovate.",
    he: "סגנונות ארכיטקטורה הם סוגי מבנים. דירת סטודיו (monolith) זולה והכול במרחק צעד, אבל אי אפשר לשפץ את המטבח כשמישהו ישן. בניין עם דירות נפרדות (modular monolith) חולק צנרת אבל יש קירות. שכונה של בתים (microservices) נותנת לכל משפחה לשפץ בחופשיות, אבל עכשיו צריך כבישים, דואר ועירייה. Food truck (serverless) מופיע רק כשיש לקוחות. לא בוחרים 'בניין הכי טוב' — בוחרים לפי כמה אנשים גרים שם וכמה פעמים הם משפצים."
  },
  sections: [
    {
      h: { en: "What are we optimizing for?", he: "למה אנחנו מבצעים אופטימיזציה?" },
      body: {
        en: `<p>Before anyone says the name of a style, agree on the <strong>top 3 architecture characteristics</strong> that the business really needs. These are the words that often end in "-ility": scalability, deployability and so on. Everyone will want all of them, and choosing all of them is choosing none.</p>
<p>The middle column holds the question to ask in the meeting. The answer pushes you toward the styles on the right, whose names we'll explain in the next sections:</p>
<table>
<tr><th>Characteristic</th><th>Question to ask</th><th>Pushes you toward</th></tr>
<tr><td>Deployability</td><td>How often, how independently?</td><td>Modular monolith → services</td></tr>
<tr><td>Elasticity</td><td>Spiky load (10x in minutes)?</td><td>Serverless, event-driven, space-based</td></tr>
<tr><td>Scalability</td><td>Steady growth to 100x?</td><td>Stateless services, partitioning, cells</td></tr>
<tr><td>Fault isolation</td><td>Can one feature take down all?</td><td>Services, cells, bulkheads</td></tr>
<tr><td>Simplicity / cost</td><td>Team of 6, tight budget?</td><td>Layered or modular monolith</td></tr>
<tr><td>Extensibility</td><td>Customers add plugins?</td><td>Microkernel</td></tr>
<tr><td>Auditability</td><td>Must replay history?</td><td>Event-driven + event sourcing</td></tr>
</table>
<p>The rows pull in different directions. Simplicity asks for one deployable, and fault isolation asks for many. That's why the order of your three matters as much as the choice.</p>
<blockquote>💡 Real world: write the top 3 in the design doc as the decision criteria ("we optimize for deployability, fault isolation and cost, in that order"). Every later debate becomes "which option scores better on these three", not taste.</blockquote>
<p>With the criteria in hand, let's look at the shapes, starting with those that are deployed as one unit.</p>`,
        he: `<p>לפני שמישהו אומר שם של סגנון, הסכימו על <strong>3 מאפייני הארכיטקטורה</strong> שהעסק באמת צריך. אלה המילים שנגמרות הרבה פעמים ב-"ility": scalability, deployability וכן הלאה. כולם ירצו את כולם, ומי שבוחר את כולם לא בוחר אף אחד.</p>
<p>בעמודה האמצעית נמצאת השאלה שצריך לשאול בפגישה. התשובה דוחפת אותך לסגנונות שבעמודה האחרונה, ואת השמות שלהם נסביר בסעיפים הבאים:</p>
<table>
<tr><th>מאפיין</th><th>השאלה לשאול</th><th>דוחף לכיוון</th></tr>
<tr><td>Deployability</td><td>כמה פעמים, כמה עצמאי?</td><td>Modular monolith → services</td></tr>
<tr><td>Elasticity</td><td>עומס קופצני (פי 10 בדקות)?</td><td>Serverless, event-driven, space-based</td></tr>
<tr><td>Scalability</td><td>צמיחה יציבה עד פי 100?</td><td>שירותים stateless, partitioning, cells</td></tr>
<tr><td>Fault isolation</td><td>פיצ'ר אחד יכול להפיל הכול?</td><td>Services, cells, bulkheads</td></tr>
<tr><td>פשטות / עלות</td><td>צוות של 6, תקציב צפוף?</td><td>Layered או modular monolith</td></tr>
<tr><td>Extensibility</td><td>לקוחות מוסיפים plugins?</td><td>Microkernel</td></tr>
<tr><td>Auditability</td><td>חייבים לשחזר היסטוריה?</td><td>Event-driven + event sourcing</td></tr>
</table>
<p>השורות מושכות לכיוונים שונים. פשטות מבקשת יחידת deploy אחת, ו-fault isolation מבקש הרבה. לכן הסדר בין השלושה חשוב לא פחות מהבחירה עצמה.</p>
<blockquote>💡 מהשטח: כתוב את ה-3 ב-design doc כקריטריוני ההחלטה ("אנחנו מבצעים אופטימיזציה ל-deployability, ל-fault isolation ולעלות, בסדר הזה"). כל ויכוח אחר כך הופך ל"איזו אופציה מקבלת ציון טוב יותר על השלושה", ולא לעניין של טעם.</blockquote>
<p>יש לנו קריטריונים. עכשיו נסתכל על הצורות, ונתחיל מאלה שעולות כיחידה אחת.</p>`
      }
    },
    {
      h: { en: "Styles that live in one deployable", he: "סגנונות שחיים ביחידת deploy אחת" },
      body: {
        en: `<p>The style most people start with is <strong>layered (n-tier)</strong>: <code>UI → Service → Repository → DB</code>, like a layer cake. It's familiar and fast to start. The trouble comes later. One change cuts through all the layers, business logic leaks into every one of them, and some layers become a "sinkhole" that only passes calls on. It suits small CRUD apps and internal tools.</p>
<p>When the rules of the business are the hard part, protect them. In <strong>hexagonal</strong> architecture, also called <strong>ports &amp; adapters</strong>, the domain sits in the middle. On its edge are <em>ports</em>, which are interfaces, and <em>adapters</em> plug into them the way devices plug into the USB-C ports of a laptop: HTTP, Kafka, Postgres, or a fake for tests. In the drawing, notice that the domain itself does no I/O:</p>
<pre>          +---------------------------+
 HTTP --&gt; | adapter | port |          |
 Kafka -&gt; | adapter | port |  DOMAIN  |
          |         | port | (no I/O) | -- port --&gt; Postgres adapter
          +---------------------------+ -- port --&gt; FakeRepo (tests)</pre>
<p>The two lines on the right are the benefit. Postgres and the fake repository plug into the same kind of port, so you can test the domain without any infrastructure, and replace the DB or the broker later. The cost is more interfaces and mapping code, so keep it for core domains with rich rules. <strong>Clean / onion</strong> is the same idea with explicit rings (entities → use cases → interface adapters → frameworks), where dependencies point <em>inward only</em>.</p>
<p>A <strong>modular monolith</strong> is one deployable with many modules, each with an enforced border and its own schema, like an apartment building. You get one deploy, in-process calls, easy refactors, and transactions when you need them. You also share one runtime: a memory leak in one module hurts everybody, and you scale everything or nothing. It fits most new products and teams under ~30–50 engineers.</p>
<p>The last one is <strong>microkernel / plugin</strong>: a minimal core, with plugins that connect through a stable extension API, like a browser and its extensions. VS Code, Jenkins, Kubernetes (CRDs + controllers) and Envoy filters all work this way. Pick it for products that customers extend.</p>
<p>All of these share one limit: a single unit to deploy. What do you get, and what do you pay, when you split it?</p>`,
        he: `<p>הסגנון שרוב האנשים מתחילים ממנו הוא <strong>layered (n-tier)</strong>: <code>UI → Service → Repository → DB</code>, כמו עוגת שכבות. הוא מוכר ומהיר להתחלה. הצרות מגיעות אחר כך. שינוי אחד חוצה את כל השכבות, לוגיקה עסקית דולפת לכל אחת מהן, ויש שכבות שהופכות ל"בור" שרק מעביר קריאות הלאה. הוא מתאים לאפליקציות CRUD קטנות ולכלים פנימיים.</p>
<p>כשהחוקים של העסק הם החלק הקשה, הגן עליהם. בארכיטקטורת <strong>hexagonal</strong>, שנקראת גם <strong>ports &amp; adapters</strong>, ה-domain נמצא במרכז. בקצה שלו יש <em>ports</em>, שהם interfaces, ואליהם מתחברים <em>adapters</em> כמו שמכשירים מתחברים לחיבורי USB-C של לפטופ: HTTP, Kafka, Postgres, או fake לבדיקות. בציור, שים לב שה-domain עצמו לא עושה שום I/O:</p>
<pre>          +---------------------------+
 HTTP --&gt; | adapter | port |          |
 Kafka -&gt; | adapter | port |  DOMAIN  |
          |         | port | (no I/O) | -- port --&gt; Postgres adapter
          +---------------------------+ -- port --&gt; FakeRepo (tests)</pre>
<p>שתי השורות מימין הן התועלת. Postgres וה-repository המזויף מתחברים לאותו סוג של port, ולכן אפשר לבדוק את ה-domain בלי שום תשתית, ולהחליף בהמשך את ה-DB או את ה-broker. המחיר הוא יותר interfaces וקוד מיפוי, אז שמור את זה ל-core domains עם הרבה חוקים. <strong>Clean / onion</strong> הוא אותו רעיון עם טבעות מפורשות (entities ← use cases ← interface adapters ← frameworks), שבו התלויות מצביעות <em>רק פנימה</em>.</p>
<p><strong>Modular monolith</strong> הוא יחידת deploy אחת עם הרבה מודולים, לכל אחד גבול נאכף ו-schema משלו, כמו בניין דירות. מקבלים deploy אחד, קריאות in-process, refactor קל, וטרנזקציות כשצריך. מקבלים גם runtime אחד משותף: memory leak במודול אחד פוגע בכולם, והסקייל הוא הכול או כלום. הוא מתאים לרוב המוצרים החדשים ולצוותים של עד ~30–50 מהנדסים.</p>
<p>האחרון הוא <strong>microkernel / plugin</strong>: core מינימלי, ו-plugins שמתחברים דרך extension API יציב, כמו דפדפן וה-extensions שלו. ככה עובדים VS Code, Jenkins, Kubernetes (עם CRDs ו-controllers) וגם Envoy filters. בחר בו למוצרים שהלקוחות מרחיבים.</p>
<p>לכל אלה יש מגבלה משותפת: יחידה אחת שעולה בבת אחת. מה מקבלים, ומה משלמים, כשמפצלים אותה?</p>`
      }
    },
    {
      h: { en: "Styles that split the system", he: "סגנונות שמפצלים את המערכת" },
      body: {
        en: `<p>The smallest step is <strong>service-based</strong>: 4–12 coarse-grained domain services, often with one shared database, like a few departments in one building. It's the pragmatic middle ground, and an underrated one.</p>
<p><strong>Microservices</strong> go all the way: many small services, each one owning its data and deployed on its own, like a neighborhood of houses. You gain independent deploys and scaling, fault isolation and team autonomy. You pay with network calls, distributed data, and the cost of observability and a platform, and you need mature CI/CD, tracing and on-call.</p>
<p>In <strong>event-driven</strong> systems, components react to events instead of calling each other. The events pass through a broker, or a central mediator (orchestrator) directs the flow. Coupling is loose, scaling is elastic, and you get an audit trail for free. The cost is eventual consistency, harder debugging, and event schemas that have to evolve carefully.</p>
<p><strong>Serverless</strong> gives the machines to the provider: functions and managed services such as Lambda, Cloud Run, Step Functions and DynamoDB. Like a food truck, it's there only when customers come, so it scales to zero and you pay per use. In return you accept cold starts, execution limits, vendor lock-in, and a high cost when the load is high and steady.</p>
<p>The last three are for special needs:</p>
<ul>
<li><strong>Space-based:</strong> processing units with in-memory data grids (Hazelcast, Apache Ignite) that write to the DB later (async write-behind). It handles extreme spikes such as ticket sales and auctions, and it's complex, expensive and hard to test.</li>
<li><strong>Cell-based:</strong> the whole stack is copied into independent cells behind a thin router, and each cell serves a slice of the customers. A failure hurts one cell only. You pay with duplication, routing, and tooling to move customers between cells.</li>
<li><strong>Pipeline (pipes &amp; filters):</strong> stages that transform a stream, as in ETL, CI/CD, media transcoding and Unix pipes.</li>
</ul>
<blockquote>⚠️ Production tip: "microservices" is an <em>organizational</em> scaling tool first. If you don't have multiple teams blocked on each other's releases, you're paying the distributed-systems tax without the benefit.</blockquote>
<p>That's a lot of options for one meeting. Let's put them side by side.</p>`,
        he: `<p>הצעד הכי קטן הוא <strong>service-based</strong>: 4–12 שירותי דומיין גסים, הרבה פעמים עם database אחד משותף, כמו כמה מחלקות באותו בניין. זו דרך האמצע הפרגמטית, והיא מוערכת פחות ממה שמגיע לה.</p>
<p><strong>Microservices</strong> הולכים עד הסוף: הרבה שירותים קטנים, כל אחד מחזיק את ה-data שלו ועולה לבד, כמו שכונה של בתים. מרוויחים deploy וסקייל עצמאיים, fault isolation ואוטונומיה לצוותים. משלמים בקריאות רשת, ב-data מבוזר, ובעלות של observability ופלטפורמה, וצריך CI/CD בוגר, tracing ו-on-call.</p>
<p>במערכות <strong>event-driven</strong> הרכיבים מגיבים ל-events במקום לקרוא אחד לשני. ה-events עוברים דרך broker, או ש-mediator מרכזי (orchestrator) מנהל את הזרימה. הצימוד רופף, הסקייל אלסטי, ומקבלים audit trail בחינם. המחיר הוא eventual consistency, דיבאג קשה יותר, ו-schemas של events שצריך לשנות בזהירות.</p>
<p><strong>Serverless</strong> משאיר את המכונות אצל הספק: פונקציות ושירותים מנוהלים כמו Lambda, Cloud Run, Step Functions ו-DynamoDB. כמו food truck, הוא שם רק כשבאים לקוחות, אז הוא יורד לאפס ומשלמים לפי שימוש. בתמורה מקבלים cold starts, מגבלות ריצה, vendor lock-in, ועלות גבוהה כשהעומס גבוה וקבוע.</p>
<p>שלושת האחרונים הם לצרכים מיוחדים:</p>
<ul>
<li><strong>Space-based:</strong> יחידות עיבוד עם in-memory data grids (Hazelcast, Apache Ignite), שכותבות ל-DB מאוחר יותר (write-behind אסינכרוני). מתאים לקפיצות קיצוניות כמו מכירת כרטיסים ומכירות פומביות, והוא מורכב, יקר וקשה לבדיקה.</li>
<li><strong>Cell-based:</strong> כל ה-stack משוכפל ל-cells עצמאיים מאחורי router דק, וכל cell משרת פרוסה של הלקוחות. כשל פוגע ב-cell אחד בלבד. משלמים בשכפול, ב-routing ובכלים להעברת לקוחות בין cells.</li>
<li><strong>Pipeline (pipes &amp; filters):</strong> שלבים שמעבדים זרם, כמו ב-ETL, ב-CI/CD, ב-transcoding של מדיה וב-Unix pipes.</li>
</ul>
<blockquote>⚠️ טיפ לפרודקשן: "microservices" הוא קודם כל כלי לסקייל <em>ארגוני</em>. אם אין לך כמה צוותים שחוסמים אחד את ה-releases של השני, אתה משלם את מס המערכות המבוזרות בלי לקבל את התועלת.</blockquote>
<p>אלה הרבה אופציות לפגישה אחת. בוא נשים אותן זו ליד זו.</p>`
      }
    },
    {
      h: { en: "All of them in one table", he: "כולם בטבלה אחת" },
      body: {
        en: `<p>The stars are relative: 1 is poor and 5 is great. For cost and simplicity, more stars mean cheaper and simpler. Don't look for the row with the most stars. Take the three characteristics you chose, read only those columns, and then check the last one against your number of teams:</p>
<table>
<tr><th>Style</th><th>Deploy</th><th>Scale</th><th>Fault iso.</th><th>Cost</th><th>Simplicity</th><th>Team fit</th></tr>
<tr><td>Layered</td><td>★</td><td>★</td><td>★</td><td>★★★★★</td><td>★★★★★</td><td>1 team</td></tr>
<tr><td>Modular monolith</td><td>★★</td><td>★★</td><td>★★</td><td>★★★★★</td><td>★★★★</td><td>1–6 teams</td></tr>
<tr><td>Microkernel</td><td>★★★</td><td>★</td><td>★★</td><td>★★★★</td><td>★★★</td><td>core + plugin teams</td></tr>
<tr><td>Service-based</td><td>★★★</td><td>★★★</td><td>★★★</td><td>★★★★</td><td>★★★</td><td>3–10 teams</td></tr>
<tr><td>Event-driven</td><td>★★★</td><td>★★★★★</td><td>★★★★</td><td>★★★</td><td>★★</td><td>many teams</td></tr>
<tr><td>Microservices</td><td>★★★★★</td><td>★★★★★</td><td>★★★★</td><td>★</td><td>★</td><td>10+ teams</td></tr>
<tr><td>Serverless</td><td>★★★★★</td><td>★★★★</td><td>★★★★</td><td>★★★ (spiky) / ★ (steady)</td><td>★★★</td><td>small teams</td></tr>
<tr><td>Space-based</td><td>★★★</td><td>★★★★★</td><td>★★★</td><td>★</td><td>★</td><td>specialists</td></tr>
<tr><td>Cell-based</td><td>★★★★</td><td>★★★★★</td><td>★★★★★</td><td>★★</td><td>★★</td><td>platform + product teams</td></tr>
</table>
<p>Two things stand out. No row is good at everything, and the styles that win on deploys and scaling lose on cost and simplicity. The "Team fit" column often decides before the stars do. Eight engineers are one or two teams, so microservices, with 10+ teams next to them, are out for now.</p>
<blockquote>💡 Real world: Shopify runs one of the world's largest Rails apps as a modular monolith with enforced components; Amazon and Netflix run thousands of services; Slack and AWS use cells for blast radius. All are right for their characteristics and org size.</blockquote>
<p>"For now" is the important part of that sentence. What happens when eight engineers become eighty?</p>`,
        he: `<p>הכוכבים יחסיים: 1 הוא חלש ו-5 הוא מצוין. בעלות ובפשטות, יותר כוכבים אומר זול יותר ופשוט יותר. אל תחפש את השורה עם הכי הרבה כוכבים. קח את שלושת המאפיינים שבחרת, קרא רק את העמודות שלהם, ואז בדוק את העמודה האחרונה מול מספר הצוותים שלך:</p>
<table>
<tr><th>סגנון</th><th>Deploy</th><th>סקייל</th><th>Fault iso.</th><th>עלות</th><th>פשטות</th><th>מתאים ל</th></tr>
<tr><td>Layered</td><td>★</td><td>★</td><td>★</td><td>★★★★★</td><td>★★★★★</td><td>צוות אחד</td></tr>
<tr><td>Modular monolith</td><td>★★</td><td>★★</td><td>★★</td><td>★★★★★</td><td>★★★★</td><td>1–6 צוותים</td></tr>
<tr><td>Microkernel</td><td>★★★</td><td>★</td><td>★★</td><td>★★★★</td><td>★★★</td><td>צוות core + צוותי plugins</td></tr>
<tr><td>Service-based</td><td>★★★</td><td>★★★</td><td>★★★</td><td>★★★★</td><td>★★★</td><td>3–10 צוותים</td></tr>
<tr><td>Event-driven</td><td>★★★</td><td>★★★★★</td><td>★★★★</td><td>★★★</td><td>★★</td><td>הרבה צוותים</td></tr>
<tr><td>Microservices</td><td>★★★★★</td><td>★★★★★</td><td>★★★★</td><td>★</td><td>★</td><td>10+ צוותים</td></tr>
<tr><td>Serverless</td><td>★★★★★</td><td>★★★★</td><td>★★★★</td><td>★★★ (קופצני) / ★ (קבוע)</td><td>★★★</td><td>צוותים קטנים</td></tr>
<tr><td>Space-based</td><td>★★★</td><td>★★★★★</td><td>★★★</td><td>★</td><td>★</td><td>מומחים</td></tr>
<tr><td>Cell-based</td><td>★★★★</td><td>★★★★★</td><td>★★★★★</td><td>★★</td><td>★★</td><td>צוות פלטפורמה + צוותי מוצר</td></tr>
</table>
<p>שני דברים בולטים. אין שורה שטובה בהכול, והסגנונות שמנצחים ב-deploy ובסקייל מפסידים בעלות ובפשטות. העמודה "מתאים ל" מכריעה הרבה פעמים עוד לפני הכוכבים. שמונה מהנדסים הם צוות אחד או שניים, ולכן microservices, שלידם כתוב 10+ צוותים, לא באים בחשבון בינתיים.</p>
<blockquote>💡 מהשטח: Shopify מריצים את אחת מאפליקציות ה-Rails הכי גדולות בעולם כ-modular monolith עם components נאכפים; Amazon ו-Netflix מריצים אלפי שירותים; Slack ו-AWS משתמשים ב-cells בשביל blast radius. כולם צודקים לפי המאפיינים וגודל הארגון שלהם.</blockquote>
<p>"בינתיים" היא המילה החשובה כאן. מה קורה כששמונה מהנדסים הופכים לשמונים?</p>`
      }
    },
    {
      h: { en: "How a system moves from one style to the next", he: "איך מערכת עוברת מסגנון לסגנון" },
      body: {
        en: `<p>An architecture is a path, not a photo. Here is a typical healthy one. Look for the reason next to each step, since the years are only an example:</p>
<pre>Year 0  Monolith (1 team)  -- ship, learn the domain
Year 1  Modular monolith   -- modules per bounded context,
                              own schemas, lint boundaries
Year 2  + 1-3 extracted     -- only where scale/team/compliance
        services               differs (e.g. search, payments)
Year 3+ Service-based or    -- when many teams block each other;
        microservices          platform (CI/CD, mesh, tracing) first
        + cells             -- when blast radius becomes the risk</pre>
<p>Nothing on this path happens because of a date. A service is extracted when its load, its team or its compliance rules are different, and cells come when the blast radius becomes the main risk. Year 1 prepares all of this. If the modules have clean borders, extracting one later is a small step.</p>
<p>The path of the system also follows the people. <strong>Conway's law</strong> says that systems mirror the communication structure of the organisation that builds them. You can use it on purpose, in what's called the <em>inverse Conway maneuver</em>: shape the teams around the architecture you want.</p>
<p>The book <strong>Team Topologies</strong> gives names to such teams. <em>Stream-aligned</em> teams own a bounded context from end to end. A <em>platform</em> team provides paved roads. <em>Enabling</em> teams coach the others, and <em>complicated-subsystem</em> teams own deep specialties such as a pricing engine or a video codec.</p>
<blockquote>⚠️ Production tip: never extract a service you can't name an owning team for. An ownerless service becomes the one nobody dares to deploy, the opposite of why you extracted it.</blockquote>
<p>So what do the eight engineers decide? They write down three characteristics, probably simplicity, cost and deployability, and choose a modular monolith with clean borders. They also write down what would make them extract a service. That's a decision, and nobody had to win an argument. To find the borders of those modules, continue to <a href="#/lesson/pr-ddd">Domain-Driven Design</a>. For the first extraction, read <a href="#/lesson/arch-monolith-vs-microservices">monolith vs microservices</a>.</p>`,
        he: `<p>ארכיטקטורה היא מסלול, לא תמונה. הנה מסלול בריא טיפוסי. חפש את הסיבה שליד כל צעד, כי השנים הן רק דוגמה:</p>
<pre>Year 0  Monolith (1 team)  -- ship, learn the domain
Year 1  Modular monolith   -- modules per bounded context,
                              own schemas, lint boundaries
Year 2  + 1-3 extracted     -- only where scale/team/compliance
        services               differs (e.g. search, payments)
Year 3+ Service-based or    -- when many teams block each other;
        microservices          platform (CI/CD, mesh, tracing) first
        + cells             -- when blast radius becomes the risk</pre>
<p>שום דבר במסלול הזה לא קורה בגלל תאריך. מחלצים שירות כשהעומס שלו, הצוות שלו או דרישות ה-compliance שלו שונים, ו-cells מגיעים כשה-blast radius הופך לסיכון המרכזי. שנה 1 מכינה את כל זה. אם למודולים יש גבולות נקיים, לחלץ אחד מהם בהמשך זה צעד קטן.</p>
<p>המסלול של המערכת הולך גם אחרי האנשים. <strong>Conway's law</strong> אומר שמערכות משקפות את מבנה התקשורת של הארגון שבונה אותן. אפשר להשתמש בזה בכוונה, במה שנקרא <em>inverse Conway maneuver</em>: לעצב את הצוותים סביב הארכיטקטורה שאתה רוצה.</p>
<p>הספר <strong>Team Topologies</strong> נותן שמות לצוותים כאלה. צוותי <em>stream-aligned</em> מחזיקים bounded context מקצה לקצה. צוות <em>platform</em> נותן paved roads. צוותי <em>enabling</em> מלווים את האחרים, וצוותי <em>complicated-subsystem</em> מחזיקים התמחויות עמוקות כמו מנוע תמחור או codec וידאו.</p>
<blockquote>⚠️ טיפ לפרודקשן: אף פעם אל תחלץ שירות שאתה לא יכול לנקוב בשם הצוות שאחראי עליו. שירות בלי בעלים הופך לזה שאף אחד לא מעז לעשות לו deploy, ההפך ממה שבשבילו חילצת אותו.</blockquote>
<p>אז מה שמונת המהנדסים מחליטים? הם כותבים שלושה מאפיינים, כנראה פשטות, עלות ו-deployability, ובוחרים ב-modular monolith עם גבולות נקיים. הם כותבים גם מה יגרום להם לחלץ שירות. זו החלטה, ואף אחד לא היה צריך לנצח בוויכוח. כדי למצוא את הגבולות של המודולים האלה, המשך אל <a href="#/lesson/pr-ddd">Domain-Driven Design</a>. לפני החילוץ הראשון, קרא על <a href="#/lesson/arch-monolith-vs-microservices">מונוליט מול microservices</a>.</p>`
      }
    }
  ],
  diagram: `Pick by top-3 characteristics, team size and stage:

 simplicity/cost ---------------------------> independence/scale
 [Layered] [Modular monolith] [Service-based] [Microservices]
                 |                  |               |
            [Microkernel]     [Event-driven]    [Cells]
                                   |
                       [Serverless] [Space-based]
 Evolve left -> right only when a real pain forces you.`,
  handsOn: [
    { cmd: "npx arkit src -o arch.svg", what: { en: "Generate a dependency diagram of a JS/TS codebase to see the architecture you actually have (often not the one on the slide).", he: "לייצר דיאגרמת תלויות של codebase ב-JS/TS כדי לראות את הארכיטקטורה שבאמת יש לך (הרבה פעמים לא זו שבמצגת)." } },
    { cmd: "kubectl get deploy -A --no-headers | wc -l", what: { en: "Count deployables. Compare with the number of teams: far more services than teams is a smell of premature microservices.", he: "לספור יחידות deploy. להשוות למספר הצוותים: הרבה יותר שירותים מצוותים זה סימן ל-microservices מוקדמים מדי." } },
    { cmd: "git shortlog -sn --since=90.days -- services/payments | head", what: { en: "Who actually changes a service? If 5 teams commit to it, the boundary doesn't match the org (Conway's law).", he: "מי באמת משנה שירות? אם 5 צוותים עושים לו commit, הגבול לא מתאים לארגון (Conway's law)." } },
    { cmd: "mvn test -Dtest=ArchitectureTest", what: { en: "Run ArchUnit rules (e.g. 'domain must not depend on adapters') to keep a hexagonal or layered structure honest in CI.", he: "להריץ חוקי ArchUnit (למשל 'ה-domain לא תלוי ב-adapters') כדי לשמור על מבנה hexagonal או layered כן ב-CI." } }
  ],
  mnemonic: {
    en: "Top-3 -ilities, team size, stage — then the simplest shape that fits.",
    he: "3 ה-ilities, גודל הצוות, השלב — ואז הצורה הכי פשוטה שמתאימה."
  },
  pitfalls: [
    { en: "Choosing microservices for a 6-person team to 'be ready for scale'. You get the platform, tracing and on-call cost of a big company with none of the org benefits. Start with a modular monolith.", he: "לבחור microservices לצוות של 6 אנשים כדי 'להיות מוכנים לסקייל'. מקבלים את עלות הפלטפורמה, ה-tracing וה-on-call של חברה גדולה בלי אף אחת מהתועלות הארגוניות. מתחילים ב-modular monolith." },
    { en: "A 'distributed monolith': services that must deploy together and share a database. All the network pain, none of the independence. Fix boundaries or merge the services back.", he: "'Distributed monolith': שירותים שחייבים לעלות יחד וחולקים database. כל הכאב של הרשת, בלי אף עצמאות. מתקנים את הגבולות או מאחדים את השירותים בחזרה." },
    { en: "Picking a style from a conference talk instead of from your characteristics. Write the top 3 -ilities in the design doc and score options against them.", he: "לבחור סגנון מהרצאה בכנס במקום מהמאפיינים שלך. כותבים את 3 ה-ilities ב-design doc ונותנים ציון לאופציות מולם." }
  ],
  interview: [
    {
      q: { en: "A startup with 8 engineers asks you to design their architecture for 'massive scale'. What do you recommend?", he: "סטארט-אפ עם 8 מהנדסים מבקש ממך לתכנן ארכיטקטורה ל'סקייל עצום'. מה אתה ממליץ?" },
      a: { en: "Clarify the real top-3 characteristics and numbers first — usually time-to-market, cost and reasonable scalability. Then a modular monolith with modules per bounded context, hexagonal core for the main domain, stateless app tier behind a load balancer, managed Postgres with read replicas and a queue for async work. That scales to millions of users. Enforce module boundaries in CI so that extracting a service later is a mechanical step, and define the triggers for extraction (separate team, 10x different load, compliance scope).", he: "קודם מבררים את 3 המאפיינים והמספרים האמיתיים — בדרך כלל time-to-market, עלות וסקייל סביר. אחר כך modular monolith עם מודולים לפי bounded context, core ב-hexagonal לדומיין המרכזי, שכבת אפליקציה stateless מאחורי load balancer, Postgres מנוהל עם read replicas ותור לעבודה אסינכרונית. זה מגיע למיליוני משתמשים. אוכפים גבולות מודולים ב-CI כדי שחילוץ שירות בהמשך יהיה צעד מכני, ומגדירים מראש מתי מחלצים (צוות נפרד, עומס שונה פי 10, scope של compliance)." }
    },
    {
      q: { en: "When would you choose cell-based architecture over plain microservices?", he: "מתי היית בוחר ארכיטקטורת cells על פני microservices רגילים?" },
      a: { en: "When blast radius is the dominant risk: a bad deploy, poison message or noisy tenant must not take down all customers, and you already run at a scale where regional/AZ redundancy isn't enough. Cells add a routing layer, duplication and cell-migration tooling, so they fit mature platform teams with many large tenants — not early-stage products.", he: "כש-blast radius הוא הסיכון הדומיננטי: deploy רע, poison message או tenant רועש אסור שיפילו את כל הלקוחות, ואתה כבר בסקייל שבו redundancy של region/AZ לא מספיק. Cells מוסיפים שכבת routing, שכפול וכלים להעברת לקוחות בין cells, אז הם מתאימים לצוותי פלטפורמה בוגרים עם הרבה tenants גדולים — לא למוצרים בשלב מוקדם." }
    }
  ],
  quiz: [
    {
      q: { en: "What should you decide BEFORE choosing an architecture style?", he: "מה צריך להחליט לפני שבוחרים סגנון ארכיטקטורה?" },
      options: [
        { en: "The programming language", he: "את שפת התכנות" },
        { en: "The top 3 architecture characteristics the business needs", he: "את 3 מאפייני הארכיטקטורה שהביזנס צריך" },
        { en: "The cloud provider", he: "את ספק הענן" },
        { en: "The number of microservices", he: "את מספר ה-microservices" }
      ],
      answer: 1,
      explain: { en: "Styles are trade-offs between characteristics. Without knowing which ones matter most, any choice is taste.", he: "סגנונות הם trade-offs בין מאפיינים. בלי לדעת מה הכי חשוב, כל בחירה היא עניין של טעם." }
    },
    {
      q: { en: "In hexagonal architecture, which way do dependencies point?", he: "בארכיטקטורת hexagonal, לאיזה כיוון מצביעות התלויות?" },
      options: [
        { en: "From the domain out to the database and frameworks", he: "מה-domain החוצה ל-database ול-frameworks" },
        { en: "From adapters inward to the domain through ports", he: "מה-adapters פנימה ל-domain דרך ports" },
        { en: "Both ways, as needed", he: "לשני הכיוונים, לפי הצורך" },
        { en: "Only between adapters", he: "רק בין adapters" }
      ],
      answer: 1,
      explain: { en: "The domain defines ports (interfaces) and knows nothing about Postgres or HTTP; adapters depend on the domain and implement those ports.", he: "ה-domain מגדיר ports (interfaces) ולא יודע כלום על Postgres או HTTP; ה-adapters תלויים ב-domain ומממשים את ה-ports." }
    },
    {
      q: { en: "Services that must always be deployed together and share one database are called…", he: "שירותים שחייבים תמיד לעלות יחד וחולקים database אחד נקראים…" },
      options: [
        { en: "A modular monolith", he: "Modular monolith" },
        { en: "A distributed monolith", he: "Distributed monolith" },
        { en: "Cell-based architecture", he: "ארכיטקטורת cells" },
        { en: "Service mesh", he: "Service mesh" }
      ],
      answer: 1,
      explain: { en: "A distributed monolith has the coupling of a monolith plus the network costs of services — the worst of both.", he: "Distributed monolith הוא הצימוד של מונוליט ועוד עלויות הרשת של שירותים — הגרוע משני העולמות." }
    },
    {
      q: { en: "Which style fits a product where customers install their own extensions (like an IDE)?", he: "איזה סגנון מתאים למוצר שבו הלקוחות מתקינים הרחבות משלהם (כמו IDE)?" },
      options: [
        { en: "Space-based", he: "Space-based" },
        { en: "Pipeline", he: "Pipeline" },
        { en: "Microkernel / plugin", he: "Microkernel / plugin" },
        { en: "Layered", he: "Layered" }
      ],
      answer: 2,
      explain: { en: "A microkernel keeps a small stable core and a plugin API — VS Code, Jenkins and Kubernetes CRDs work this way.", he: "Microkernel שומר core קטן ויציב ו-plugin API — כך עובדים VS Code, Jenkins ו-CRDs ב-Kubernetes." }
    }
  ],
  related: ["pr-ddd", "arch-monolith-vs-microservices", "staff-cells-blast-radius", "cloud-serverless", "arch-event-driven", "pr-scaling-kinds", "staff-design-docs"]
});

INFRA.glossary.push(
  { term: "Bounded context", track: "principal", def: { en: "A boundary inside which one domain model and its language are consistent; the natural unit for a module or service.", he: "גבול שבתוכו מודל דומיין אחד והשפה שלו עקביים; היחידה הטבעית למודול או שירות." }, lesson: "pr-ddd" },
  { term: "Ubiquitous language", track: "principal", def: { en: "The shared vocabulary of developers and domain experts within a bounded context, used directly in the code.", he: "אוצר המילים המשותף של מפתחים ואנשי דומיין בתוך bounded context, שמופיע ישירות בקוד." }, lesson: "pr-ddd" },
  { term: "Aggregate", track: "principal", def: { en: "A cluster of domain objects changed together in one transaction, accessed only through its root, which enforces the invariants.", he: "אשכול של אובייקטי דומיין שמשתנים יחד בטרנזקציה אחת, נגישים רק דרך ה-root שאוכף את ה-invariants." }, lesson: "pr-ddd" },
  { term: "Value object", track: "principal", def: { en: "An immutable domain object defined only by its values (Money, Address), compared by value, with no identity.", he: "אובייקט דומיין immutable שמוגדר רק לפי הערכים שלו (Money, Address), משווים לפי ערך, בלי זהות." }, lesson: "pr-ddd" },
  { term: "Event storming", track: "principal", def: { en: "A workshop where engineers and domain experts map domain events on a timeline to discover aggregates and bounded contexts.", he: "סדנה שבה מהנדסים ואנשי דומיין ממפים domain events על ציר זמן כדי לגלות aggregates ו-bounded contexts." }, lesson: "pr-ddd" },
  { term: "Context map", track: "principal", def: { en: "A diagram of bounded contexts and their relationships (customer-supplier, conformist, ACL, shared kernel).", he: "תרשים של bounded contexts והקשרים ביניהם (customer-supplier, conformist, ACL, shared kernel)." }, lesson: "pr-ddd" },
  { term: "Hexagonal architecture", track: "principal", def: { en: "Ports & adapters: the domain core defines interfaces (ports) and infrastructure plugs in through adapters; dependencies point inward.", he: "Ports & adapters: ה-domain מגדיר interfaces (ports) והתשתית מתחברת דרך adapters; התלויות מצביעות פנימה." }, lesson: "pr-architecture-styles" },
  { term: "Architecture characteristics", track: "principal", def: { en: "The '-ilities' a system must optimize for (deployability, elasticity, fault isolation, cost…); pick the top 3 before choosing a style.", he: "ה-'ilities' שהמערכת צריכה לבצע להם אופטימיזציה (deployability, elasticity, fault isolation, עלות…); בוחרים את 3 החשובים לפני שבוחרים סגנון." }, lesson: "pr-architecture-styles" }
);
