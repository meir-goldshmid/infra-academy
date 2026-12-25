// Everyday Infra Math, part 5: durability math, retries/timeouts/rate limits by the numbers
window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };

/* ============================== DURABILITY MATH ============================== */
INFRA.lessons.push({
  id: "math-durability",
  track: "math",
  order: 12,
  icon: "🧱",
  level: 3,
  minutes: 14,
  title: {
    en: "Durability math: replicas, erasure coding and '11 nines'",
    he: "מתמטיקה של durability: replicas, erasure coding ו-'11 nines'"
  },
  tldr: {
    en: "You lose data when enough copies die inside one repair window, so durability depends on copies AND rebuild speed (with 3 replicas, halving the rebuild time makes loss 4x rarer), erasure coding like 10+4 survives 4 failures at 1.4x storage instead of 3x but pays in repair traffic, and correlated failures and your own deletes dominate in practice, which is why 11 nines never replaces versioning and backups.",
    he: "מידע אובד כשמספיק עותקים מתים בתוך אותו חלון תיקון, אז ה-durability תלוי גם במספר העותקים וגם במהירות ה-rebuild (עם 3 replicas, חצי זמן rebuild זה פי 4 פחות אובדן). Erasure coding של 10+4 שורד 4 כשלים בנפח של פי 1.4 במקום פי 3, אבל משלם בתעבורת תיקון. בפועל כשלים מתואמים ומחיקות שלך הם מה ששולט, ולכן 11 nines אף פעם לא מחליפים versioning וגיבויים."
  },
  intro: {
    en: `<p>In an architecture review somebody asks: "do we back up this bucket?" The answer comes quickly: "it's S3, it has eleven nines, we don't need to". The room moves on. Three months later a cleanup job runs with the wrong prefix, and forty thousand files are gone.</p>
<p>The eleven nines kept their promise. The job asked to delete, and the delete succeeded. To know what such a number covers, you have to know what it's made of. By the end you'll be able to compute durability from disks, copies and rebuild time, compare replication with erasure coding, and explain in that meeting what the nines protect and what they don't.</p>`,
    he: `<p>ב-review של ארכיטקטורה מישהו שואל: "אנחנו מגבים את ה-bucket הזה?" התשובה מגיעה מהר: "זה S3, יש לו אחת-עשרה תשיעיות, לא צריך". ממשיכים הלאה. אחרי שלושה חודשים job של ניקיון רץ עם prefix שגוי, וארבעים אלף קבצים נעלמים.</p>
<p>אחת-עשרה התשיעיות עמדו בהבטחה. ה-job ביקש למחוק, והמחיקה הצליחה. כדי לדעת מה מספר כזה מכסה, צריך לדעת ממה הוא עשוי. בסוף השיעור תדע לחשב durability מדיסקים, מעותקים ומזמן rebuild, להשוות בין replication ל-erasure coding, ולהסביר באותה ישיבה על מה התשיעיות מגינות ועל מה לא.</p>`
  },
  analogy: {
    en: "Three people each memorize the same phone number. The number is lost only if all three forget it before anyone has a chance to teach a new person. If you replace a forgetful person within a day, losing all three is astronomically unlikely; if you take a month to find a replacement, the odds grow fast. And if all three went to the same party and drank the same punch, the count of people stops mattering.",
    he: "שלושה אנשים זוכרים בעל פה את אותו מספר טלפון. המספר אובד רק אם שלושתם שוכחים אותו לפני שמישהו הספיק ללמד אדם חדש. אם מחליפים את מי ששכח תוך יום, הסיכוי לאבד את שלושתם אסטרונומי. אם לוקח חודש למצוא מחליף, הסיכוי עולה מהר. ואם שלושתם היו באותה מסיבה ושתו מאותו פונץ', מספר האנשים כבר לא משנה."
  },
  sections: [
    {
      h: { en: "Durability is not availability", he: "Durability זה לא availability" },
      body: {
        en: `<p>The first confusion is between two words. <strong>Availability</strong> is "can I read it right now" (see <a href="#/lesson/math-availability-nines">availability math</a>). <strong>Durability</strong> is "does the data still exist at all". The same service has very different numbers for them:</p>
<table><tr><th></th><th>Availability</th><th>Durability</th></tr>
<tr><td>S3 Standard (design target)</td><td>99.99%</td><td>99.999999999% (11 nines)</td></tr>
<tr><td>Failure looks like</td><td>503, timeouts, retry later</td><td>the object is gone forever</td></tr>
<tr><td>Recovers by</td><td>waiting, failover</td><td>only from another copy: replica, backup, version</td></tr></table>
<p>If a whole AZ is down, a store that spans 3 AZs has at most an availability problem: the data is still on disk in the other two. If a disk dies, and the last disk with the same data dies before the copy is rebuilt, that's a durability event, and waiting won't help.</p>
<p>Durability is usually quoted per object per year, so it's easy to turn into a chance of loss:</p>
<pre>P(lose a given object in a year) = 1 − durability
11 nines:  1 − 0.99999999999 = 1e-11</pre>
<p>Where could such a tiny number come from? It isn't measured, it's calculated, and the calculation starts with the disk's <strong>annual failure rate (AFR)</strong>. Published fleet statistics for HDDs usually land around <strong>1-2% per year</strong>, and vary a lot by model, age and temperature. SSDs are not magically zero. For planning, 2% is a reasonable pessimistic number.</p>
<p>A disk loses data with a chance of 1 in 50 a year, and the service promises 1 in 100 billion. What closes the gap?</p>`,
        he: `<p>הבלבול הראשון הוא בין שתי מילים. <strong>Availability</strong> היא "האם אני יכול לקרוא את זה עכשיו" (ראה <a href="#/lesson/math-availability-nines">החשבון של availability</a>). <strong>Durability</strong> היא "האם המידע בכלל עוד קיים". לאותו שירות יש בשתיהן מספרים שונים מאוד:</p>
<table><tr><th></th><th>Availability</th><th>Durability</th></tr>
<tr><td>S3 Standard (יעד תכנון)</td><td>99.99%</td><td>99.999999999% (11 nines)</td></tr>
<tr><td>איך נראה כשל</td><td>503, timeouts, לנסות שוב אחר כך</td><td>האובייקט נעלם לתמיד</td></tr>
<tr><td>איך מתאוששים</td><td>מחכים, failover</td><td>רק מעותק אחר: replica, גיבוי, version</td></tr></table>
<p>אם AZ שלם נפל, ל-storage שפרוס על 3 AZs יש לכל היותר בעיית availability: המידע עדיין נמצא על הדיסקים בשניים האחרים. אם דיסק מת, והדיסק האחרון עם אותו מידע מת לפני שהעותק נבנה מחדש, זה אירוע durability, ולחכות לא יעזור.</p>
<p>את ה-durability מציגים בדרך כלל לכל אובייקט לשנה, אז קל להפוך אותה לסיכוי לאובדן:</p>
<pre>P(lose a given object in a year) = 1 − durability
11 nines:  1 − 0.99999999999 = 1e-11</pre>
<p>מאיפה מגיע מספר זעיר כזה? לא מודדים אותו אלא מחשבים, והחישוב מתחיל מ<strong>שיעור הכשל השנתי</strong> של הדיסק (AFR). סטטיסטיקות שפורסמו על ציי HDD נותנות בדרך כלל <strong>1-2% בשנה</strong>, עם הבדלים גדולים לפי דגם, גיל וטמפרטורה. גם אצל SSDs זה לא אפס. לתכנון, 2% הוא מספר פסימי סביר.</p>
<p>דיסק מאבד מידע בסיכוי של 1 ל-50 בשנה, והשירות מבטיח 1 ל-100 מיליארד. מה סוגר את הפער?</p>`
      }
    },
    {
      h: { en: "Data dies inside the repair window", he: "מידע מת בתוך חלון התיקון" },
      body: {
        en: `<p>Copies, but only together with speed. One copy dying is routine. Data is lost only when the <em>other</em> copies die too, before the system has rebuilt the missing one. So the number that matters is the chance that a disk fails during the rebuild window T, out of the 8,766 hours in a year:</p>
<pre>p_window = AFR × T / 8,766 h
AFR 2%, T = 24 h:  0.02 × 24 / 8,766 = 5.48e-5</pre>
<p>Now take <strong>3 replicas, AFR 2%, 24 h rebuild</strong> and tell the story of a loss. One of the three disks fails, at a rate of 3 × 0.02 per year. Then one of the two survivors fails inside the window. Then the last one fails before either rebuild completes. Multiply the three steps, and compare the result with the variants below it:</p>
<pre>P(loss/yr) ≈ 3·AFR × (2·p_window) × p_window
           = 0.06 × 1.10e-4 × 5.48e-5
           ≈ 3.6e-10      →  ~9.4 nines per replica set

same math, different inputs:
  2 replicas, 24 h rebuild:      2·AFR × p          = 2.2e-6   (~5.7 nines)
  3 replicas, 72 h rebuild:                         = 3.2e-9   (~8.5 nines)
  3 replicas, 12 h rebuild:                         = 9.0e-11  (~10 nines)
  3 replicas,  1 h rebuild:                         = 6.3e-13  (~12 nines)</pre>
<p>Look at what the third replica gives, and then at what the rebuild time gives. With 3 copies the window appears <strong>squared</strong>, because two disks have to fail inside it. Halving the rebuild time makes loss 4x rarer, and cutting it from 24 h to 1 h is worth almost 3 nines.</p>
<p>That is why distributed stores spread a dead disk's data over the whole cluster and rebuild it in parallel, from hundreds of disks. A 12 TB disk at 100 MB/s takes about 33 h to refill alone, but 12 TB spread over 200 disks is minutes of work for each. RAID 5/6 does the opposite: it rebuilds onto one spare and reads every surviving disk. That's the long, risky rebuild described in <a href="#/lesson/raid-levels-deep">RAID levels</a> (with its URE math).</p>
<blockquote>⚠️ Production tip: the model above is per replica set. A cluster with millions of objects scattered over many disk combinations has many replica sets, so "some object lost somewhere" is far more likely than "this object lost". Placement schemes that limit the number of distinct disk combinations (copysets, Ceph placement groups) trade a rarer loss event for a bigger one.</blockquote>
<p>Three copies work well, but you pay for three times the disks. Can we get the nines for less?</p>`,
        he: `<p>עותקים, אבל רק יחד עם מהירות. עותק אחד שמת זה עניין שגרתי. המידע אובד רק כשגם העותקים <em>האחרים</em> מתים, לפני שהמערכת בנתה מחדש את החסר. לכן המספר החשוב הוא הסיכוי שדיסק ייכשל בתוך חלון ה-rebuild, שמסומן ב-T, מתוך 8,766 השעות שיש בשנה:</p>
<pre>p_window = AFR × T / 8,766 h
AFR 2%, T = 24 h:  0.02 × 24 / 8,766 = 5.48e-5</pre>
<p>עכשיו ניקח <strong>3 replicas, עם AFR של 2% ו-rebuild של 24 שעות</strong>, ונספר איך קורה אובדן. אחד משלושת הדיסקים נכשל, בקצב של <code>3 × 0.02</code> בשנה. אחר כך אחד משני הנותרים נכשל בתוך החלון. ואז האחרון נכשל לפני שאחד משני ה-rebuilds הסתיים. כופלים את שלושת השלבים, ומשווים את התוצאה לגרסאות שמתחתיה:</p>
<pre>P(loss/yr) ≈ 3·AFR × (2·p_window) × p_window
           = 0.06 × 1.10e-4 × 5.48e-5
           ≈ 3.6e-10      →  ~9.4 nines per replica set

same math, different inputs:
  2 replicas, 24 h rebuild:      2·AFR × p          = 2.2e-6   (~5.7 nines)
  3 replicas, 72 h rebuild:                         = 3.2e-9   (~8.5 nines)
  3 replicas, 12 h rebuild:                         = 9.0e-11  (~10 nines)
  3 replicas,  1 h rebuild:                         = 6.3e-13  (~12 nines)</pre>
<p>הסתכל מה נותן ה-replica השלישי, ואז מה נותן זמן ה-rebuild. עם 3 עותקים החלון מופיע <strong>בריבוע</strong>, כי שני דיסקים צריכים להיכשל בתוכו. חצי מזמן ה-rebuild הופך אובדן לנדיר פי 4, וקיצור מ-24 שעות לשעה אחת שווה כמעט 3 nines.</p>
<p>בגלל זה מערכות storage מבוזרות מפזרות את המידע של דיסק מת על כל ה-cluster, ובונות אותו מחדש במקביל, ממאות דיסקים. דיסק של 12 TB ב-100 MB/s מתמלא לבד בערך ב-33 שעות, אבל 12 TB שמפוזרים על 200 דיסקים הם דקות עבודה לכל אחד. RAID 5/6 עושה את ההפך: הוא בונה מחדש אל דיסק spare אחד וקורא את כל הדיסקים ששרדו. זה ה-rebuild הארוך והמסוכן שמתואר בשיעור על <a href="#/lesson/raid-levels-deep">רמות RAID</a> (כולל החשבון של URE).</p>
<blockquote>⚠️ טיפ לפרודקשן: המודל כאן הוא לכל replica set. ב-cluster עם מיליוני אובייקטים שמפוזרים על הרבה צירופי דיסקים יש הרבה replica sets, אז "אובייקט כלשהו אבד איפשהו" סביר בהרבה מ"האובייקט הזה אבד". שיטות placement שמגבילות את מספר הצירופים השונים של דיסקים (copysets, או placement groups ב-Ceph) מחליפות אירוע נדיר יותר באירוע גדול יותר.</blockquote>
<p>שלושה עותקים עובדים טוב, אבל משלמים על פי שלושה דיסקים. אפשר לקבל את התשיעיות בפחות?</p>`
      }
    },
    {
      h: { en: "Erasure coding: k+m, overhead and repair traffic", he: "Erasure coding: k+m, overhead ותעבורת תיקון" },
      body: {
        en: `<p>Yes, with <strong>erasure coding</strong> (EC). It cuts an object into <strong>k</strong> data fragments and adds <strong>m</strong> parity fragments, and any k of the k+m are enough to rebuild the object. It survives m failures, and it stores (k+m)/k bytes for each byte of yours. Compare the schemes, and notice the last column:</p>
<table><tr><th>Scheme</th><th>Raw per usable byte</th><th>Survives</th><th>Repair reads per lost fragment</th></tr>
<tr><td>3 replicas</td><td>3.0x</td><td>2 failures</td><td>1 copy (1x)</td></tr>
<tr><td>EC 4+2</td><td>1.5x</td><td>2 failures</td><td>4 fragments</td></tr>
<tr><td>EC 10+4</td><td>1.4x</td><td>4 failures</td><td>10 fragments</td></tr></table>
<p>What does it do to durability? It's the same model as before, but now a loss needs 5 of 14 fragments dead inside the window:</p>
<pre>P(loss/yr) ≈ 14·AFR × (13·p) × (12·p) × (11·p) × (10·p)
EC 10+4, 24 h rebuild:  4.3e-14   (~13.4 nines)
EC 10+4, 72 h rebuild:  3.5e-12   (~11.5 nines)</pre>
<p>With the same 24 h window, that's four more nines than 3x replication, on less than half the disks. So why doesn't everybody use it for everything?</p>
<p>The price is <strong>repair traffic</strong>, the last column. To rebuild one lost fragment, the cluster reads k fragments over the network. Lose a 12 TB disk in a 10+4 pool, and it reads about 120 TB to recreate 12 TB, versus 12 TB with replicas. That traffic competes with clients, so EC rebuilds are often slower and the window longer. That's why the 72 h line matters.</p>
<p>EC also costs CPU and small-write latency, because a small write becomes a read-modify-write across k+m nodes. The common split is therefore replicas for block volumes and hot small objects, and EC for large objects and backups (<a href="#/lesson/distributed-storage-ceph">Ceph and distributed storage</a> has the pool settings).</p>
<blockquote>💡 Real world: the failure domain matters as much as k+m. A 10+4 pool with <code>crush-failure-domain=host</code> needs at least 14 hosts (more to heal after one dies). Put two fragments on the same host and one host failure costs you two of your four spares.</blockquote>
<p>That tip hints at a crack in all the calculations so far.</p>`,
        he: `<p>כן, עם <strong>erasure coding</strong> (בקיצור EC). הוא חותך אובייקט ל-<strong>k</strong> חלקי מידע ומוסיף <strong>m</strong> חלקי parity, וכל k חלקים מתוך <code>k+m</code> מספיקים כדי לבנות אותו מחדש. הוא שורד m כשלים, ושומר <code>(k+m)/k</code> bytes על כל byte שלך. השווה בין השיטות, ושים לב לעמודה האחרונה:</p>
<table><tr><th>שיטה</th><th>נפח גולמי לכל byte שמיש</th><th>שורד</th><th>קריאות לתיקון של חלק שאבד</th></tr>
<tr><td>3 replicas</td><td>3.0x</td><td>2 כשלים</td><td>עותק אחד (1x)</td></tr>
<tr><td>EC 4+2</td><td>1.5x</td><td>2 כשלים</td><td>4 חלקים</td></tr>
<tr><td>EC 10+4</td><td>1.4x</td><td>4 כשלים</td><td>10 חלקים</td></tr></table>
<p>מה זה עושה ל-durability? זה אותו מודל כמו קודם, אבל עכשיו אובדן דורש ש-5 מתוך 14 חלקים ימותו בתוך החלון:</p>
<pre>P(loss/yr) ≈ 14·AFR × (13·p) × (12·p) × (11·p) × (10·p)
EC 10+4, 24 h rebuild:  4.3e-14   (~13.4 nines)
EC 10+4, 72 h rebuild:  3.5e-12   (~11.5 nines)</pre>
<p>עם אותו חלון של 24 שעות, אלה עוד ארבע nines לעומת replication פי 3, על פחות מחצי מהדיסקים. אז למה לא כולם משתמשים בזה לכל דבר?</p>
<p>המחיר הוא <strong>תעבורת תיקון</strong>, העמודה האחרונה. כדי לבנות מחדש חלק אחד שאבד, ה-cluster קורא k חלקים דרך הרשת. אם מת דיסק של 12 TB ב-pool של 10+4, קוראים בערך 120 TB כדי ליצור מחדש 12 TB, לעומת 12 TB עם replicas. התעבורה הזאת מתחרה עם ה-clients, ולכן ה-rebuild ב-EC איטי יותר לא פעם, והחלון ארוך יותר. לכן השורה של 72 שעות חשובה.</p>
<p>EC עולה גם ב-CPU וב-latency של כתיבות קטנות, כי כתיבה קטנה הופכת ל-read-modify-write על פני <code>k+m</code> nodes. לכן החלוקה הנפוצה היא replicas ל-block volumes ולאובייקטים קטנים וחמים, ו-EC לאובייקטים גדולים ולגיבויים (הגדרות ה-pool נמצאות בשיעור על <a href="#/lesson/distributed-storage-ceph">Ceph ו-storage מבוזר</a>).</p>
<blockquote>💡 מהשטח: ה-failure domain חשוב לא פחות מ-<code>k+m</code>. pool של 10+4 עם <code>crush-failure-domain=host</code> צריך לפחות 14 hosts (ויותר, כדי להתאושש אחרי שאחד מת). אם שמים שני חלקים על אותו host, כשל של host אחד עולה לך בשניים מתוך ארבעת הרזרביים.</blockquote>
<p>הטיפ הזה רומז על סדק בכל החישובים שעשינו עד עכשיו.</p>`
      }
    },
    {
      h: { en: "Correlated failures eat the nines", he: "כשלים מתואמים אוכלים את ה-nines" },
      body: {
        en: `<p>Every number above assumed that disks fail independently. They don't. Real loss events come from shared causes:</p>
<ul><li><strong>Same batch</strong>: drives bought together, with the same model and firmware, fail together at the same age.</li>
<li><strong>Same place</strong>: a rack, PDU, chassis or top-of-rack switch; a whole AZ in a flood or fire.</li>
<li><strong>Same software</strong>: a storage-node bug or a bad rollout corrupts data, and replication then faithfully copies the corruption.</li>
<li><strong>Same operator</strong>: a wrong <code>rm</code>, a bad lifecycle rule, a script pointed at prod.</li></ul>
<p>How much does one shared cause cost? Add a single event per 5 years that kills two copies of a replica set together (same chassis, same bad firmware). Now a loss only needs the third disk to fail inside the window:</p>
<pre>independent only:   3.6e-10              (~9.4 nines)
shared event:       0.2/yr × 5.48e-5 = 1.1e-5   (~5 nines)</pre>
<p>More than four nines vanish, although nothing changed in the disks or in the number of copies. It's the same lesson as in <a href="#/lesson/math-probability-for-ops">probability for on-call</a>: the shared term wins. Google's OSDI 2010 study of its storage fleet measured it. Failures arrive in correlated bursts, and models that ignore the correlation overestimate the availability of data by at least two orders of magnitude.</p>
<p>The defense is separation, not more copies. Spread copies across failure domains (hosts, racks, AZs), mix drive batches, and roll out storage software zone by zone.</p>
<p>A big provider does all of this for you. So is your data safe there?</p>`,
        he: `<p>כל מספר למעלה הניח שדיסקים נכשלים באופן בלתי תלוי. זה לא נכון. אירועי אובדן אמיתיים מגיעים מסיבות משותפות:</p>
<ul><li><strong>אותה סדרה</strong>: דיסקים שנקנו יחד, עם אותו דגם ואותו firmware, נכשלים יחד באותו גיל.</li>
<li><strong>אותו מקום</strong>: rack, PDU, chassis או switch של ה-rack. לפעמים AZ שלם, בהצפה או בשריפה.</li>
<li><strong>אותה תוכנה</strong>: באג ב-node של storage או rollout גרוע משחיתים מידע, וה-replication מעתיק את ההשחתה בנאמנות.</li>
<li><strong>אותו מפעיל</strong>: <code>rm</code> שגוי, lifecycle rule גרוע, סקריפט שהופנה לפרודקשן.</li></ul>
<p>כמה עולה סיבה משותפת אחת? נוסיף אירוע אחד ב-5 שנים שהורג שני עותקים של replica set יחד (אותו chassis, אותו firmware גרוע). עכשיו אובדן דורש רק שהדיסק השלישי ייכשל בתוך החלון:</p>
<pre>independent only:   3.6e-10              (~9.4 nines)
shared event:       0.2/yr × 5.48e-5 = 1.1e-5   (~5 nines)</pre>
<p>יותר מארבע nines נעלמו, אף ששום דבר לא השתנה בדיסקים או במספר העותקים. זה אותו לקח כמו בשיעור על <a href="#/lesson/math-probability-for-ops">הסתברות ל-on-call</a>: האיבר המשותף מנצח. מחקר של Google מ-OSDI 2010 מדד את זה בצי ה-storage שלה. הכשלים מגיעים בפרצים מתואמים, ומודלים שמתעלמים מהמתאם מעריכים את הזמינות של המידע גבוה מדי, לפחות בשני סדרי גודל.</p>
<p>ההגנה היא הפרדה, לא עוד עותקים. פזר עותקים בין failure domains (כלומר hosts, racks ו-AZs), ערבב סדרות של דיסקים, ועשה rollout לתוכנת ה-storage אזור אחרי אזור.</p>
<p>ספק גדול עושה את כל זה בשבילך. אז המידע שלך בטוח שם?</p>`
      }
    },
    {
      h: { en: "What 11 nines means for you, and what it doesn't", he: "מה 11 nines אומר לך, ומה לא" },
      body: {
        en: `<p>From the provider's hardware, yes. Turn the per-object number into the expected losses of your own bucket:</p>
<pre>expected objects lost per year = objects × (1 − durability)
10,000,000 objects × 1e-11 = 1e-4 per year   →  one object every ~10,000 years
10 billion objects × 1e-11 = 0.1 per year    →  one object every ~10 years</pre>
<p>With 10 million objects you'd wait about 10,000 years for the first loss. But notice two things. First, 11 nines is a <strong>design target</strong> ("designed to provide" in the docs), not an SLA with credits; the S3 SLA covers availability. Second, it protects you from the <em>provider's</em> hardware, not from <em>you</em>. A <code>DeleteObject</code> from a buggy job, a lifecycle rule with the wrong prefix, or an attacker with your keys is a successful, durable, 11-nines delete.</p>
<p>So the probability that matters for most teams isn't 1e-11. It's "how often does someone or something with write access delete or overwrite data by mistake", and that is closer to once a year in a large organization. It takes a different set of tools:</p>
<ul><li><strong>Versioning</strong>: a delete becomes a delete marker, and an overwrite keeps the old version. You pay for storing old versions, so add a lifecycle rule that expires noncurrent versions after N days.</li>
<li><strong>Object Lock / WORM</strong>: retention that even admins can't shorten (in compliance mode). This is the answer to ransomware.</li>
<li><strong>Replication or backup to another account</strong>: the credentials are different, so one compromised identity can't reach both.</li></ul>
<blockquote>💡 Real world: when a team says "the cloud lost our data", the cause is usually an automated job or a human that deleted it while versioning was off. Spend the first hour on versioning plus lifecycle, not on comparing 11 nines with 12.</blockquote>
<p>Back in the review, the better answer to "do we back up this bucket?" is: "the eleven nines cover the disks. For our own mistakes we have versioning, and a locked copy in another account". With versioning on, those forty thousand files come back the same day.</p>
<p>Keep three words: copies, speed, separation. And keep in mind that none of them stops your own delete. The full plan (3-2-1-1-0, restore drills) is in <a href="#/lesson/pr-backups-strategy">backup strategy</a>, and how long a restore takes is in <a href="#/lesson/math-storage-bandwidth">storage and bandwidth math</a>.</p>`,
        he: `<p>מפני החומרה של הספק, כן. נהפוך את המספר לכל אובייקט לכמות האובדנים הצפויה ב-bucket שלך:</p>
<pre>expected objects lost per year = objects × (1 − durability)
10,000,000 objects × 1e-11 = 1e-4 per year   →  one object every ~10,000 years
10 billion objects × 1e-11 = 0.1 per year    →  one object every ~10 years</pre>
<p>עם 10 מיליון אובייקטים תחכה בערך 10,000 שנה לאובדן הראשון. אבל שים לב לשני דברים. הראשון: 11 nines הוא <strong>יעד תכנון</strong> (בתיעוד כתוב "designed to provide"), ולא SLA עם זיכוי כספי. ה-SLA של S3 מכסה availability. השני: הוא מגן עליך מהחומרה של <em>הספק</em>, לא <em>ממך</em>. <code>DeleteObject</code> מ-job עם באג, lifecycle rule עם prefix שגוי, או תוקף עם ה-keys שלך, כולם מחיקה מוצלחת, עמידה, של 11 nines.</p>
<p>לכן ההסתברות שחשובה לרוב הצוותים היא לא <code>1e-11</code>. היא "כל כמה זמן מישהו או משהו עם הרשאת כתיבה מוחק או דורס מידע בטעות", וזה קרוב יותר לפעם בשנה בארגון גדול. בשביל זה צריך כלים אחרים:</p>
<ul><li><strong>Versioning</strong>: מחיקה הופכת ל-delete marker, ודריסה שומרת את הגרסה הישנה. משלמים על אחסון הגרסאות הישנות, אז הוסף lifecycle rule שמוחק noncurrent versions אחרי N ימים.</li>
<li><strong>Object Lock (או WORM)</strong>: תקופת שמירה שאפילו admins לא יכולים לקצר (ב-compliance mode). זו התשובה ל-ransomware.</li>
<li><strong>Replication או גיבוי ל-account אחר</strong>: ה-credentials שונים, אז זהות אחת שנפרצה לא מגיעה לשניהם.</li></ul>
<blockquote>💡 מהשטח: כשצוות אומר "הענן איבד לנו את המידע", הסיבה היא בדרך כלל job אוטומטי או אדם שמחקו אותו כש-versioning היה כבוי. השקע את השעה הראשונה ב-versioning ו-lifecycle, לא בהשוואה בין 11 nines ל-12.</blockquote>
<p>בחזרה ל-review: התשובה הטובה יותר ל"אנחנו מגבים את ה-bucket הזה?" היא "אחת-עשרה התשיעיות מכסות את הדיסקים. לטעויות שלנו יש versioning, ועותק נעול ב-account אחר". עם versioning פעיל, ארבעים אלף הקבצים האלה חוזרים באותו יום.</p>
<p>זכור שלוש מילים: עותקים, מהירות, הפרדה. וזכור שאף אחת מהן לא עוצרת את המחיקה שלך. התוכנית המלאה (כלל 3-2-1-1-0 ותרגולי שחזור) נמצאת בשיעור על <a href="#/lesson/pr-backups-strategy">אסטרטגיית גיבוי</a>, וכמה זמן לוקח שחזור מחשבים בשיעור על <a href="#/lesson/math-storage-bandwidth">storage ורוחב פס</a>.</p>`
      }
    }
  ],
  diagram: `p = AFR × T / 8766 h            (chance a disk dies inside the rebuild window T)

3 replicas:  loss ≈ 3·AFR × 2p × p          2%, 24 h → 3.6e-10   (~9.4 nines)
             halve T → 4x fewer losses       2%,  1 h → 6.3e-13   (~12 nines)
EC 10+4:     loss needs 5 of 14 in window    2%, 24 h → 4.3e-14   storage 1.4x, repair reads 10x
shared cause (2 copies at once, 0.2/yr):     0.2 × p  → 1.1e-5    (~5 nines)   separation wins

expected losses = objects × (1 − durability)      1e7 × 1e-11 = 1e-4 / year
11 nines protects you from disks, not from DeleteObject → versioning + Object Lock + backups`,
  handsOn: [
    {
      cmd: `python3 -c "afr=0.02; H=8766; [print(f'T={T:>3} h  3 replicas: {3*afr*2*(afr*T/H)**2:.1e}   EC 10+4: {14*afr*13*12*11*10*(afr*T/H)**4:.1e}') for T in (1, 12, 24, 72)]"`,
      what: { en: "Annual loss probability per replica set and per EC stripe for different rebuild windows. Put in your AFR and your measured rebuild time.", he: "ההסתברות השנתית לאובדן לכל replica set ולכל stripe של EC, לחלונות rebuild שונים. תכניס את ה-AFR שלך ואת זמן ה-rebuild שמדדת." }
    },
    {
      cmd: `ceph osd erasure-code-profile set ec-10-4 k=10 m=4 crush-failure-domain=host && ceph osd erasure-code-profile get ec-10-4`,
      what: { en: "Define a 10+4 erasure-code profile with one fragment per host (needs 14+ hosts). Then check recovery speed with ceph -s during a test OSD failure.", he: "מגדיר profile של erasure code בתצורת 10+4 עם חלק אחד לכל host (צריך לפחות 14 hosts). אחר כך תבדוק את מהירות ה-recovery עם ceph -s בזמן כשל OSD מתורגל." }
    },
    {
      cmd: `aws s3api get-bucket-versioning --bucket my-bucket && aws s3api get-object-lock-configuration --bucket my-bucket`,
      what: { en: "The two questions that matter more than 11 nines: is versioning on, and is there a lock that even an admin can't bypass?", he: "שתי השאלות שחשובות יותר מ-11 nines: האם versioning פעיל, והאם יש lock שאפילו admin לא יכול לעקוף?" }
    },
    {
      cmd: `sudo smartctl -A /dev/sda | grep -Ei 'Reallocated_Sector|Pending_Sector|Offline_Uncorrectable|Power_On_Hours'`,
      what: { en: "SMART counters that predict a dying disk. Rising reallocated or pending sectors means replace it before it becomes the first failure of a window.", he: "מוני SMART שמנבאים דיסק גוסס. עלייה ב-reallocated או ב-pending sectors אומרת להחליף אותו לפני שהוא יהיה הכשל הראשון של חלון." }
    }
  ],
  mnemonic: {
    en: "\"Copies times speed, apart.\" Durability = how many copies × how fast you rebuild × how far apart they live. And: 11 nines doesn't stop your own delete.",
    he: "\"עותקים, מהירות, הפרדה.\" Durability זה כמה עותקים, כמה מהר בונים מחדש, וכמה רחוק הם אחד מהשני. ועוד: 11 nines לא עוצרים את המחיקה שלך."
  },
  pitfalls: [
    { en: "Adding a fourth replica while rebuilds take 3 days. With 3 copies the window is squared, so speeding up recovery (parallel rebuild, more network for recovery) usually buys more nines per dollar.", he: "להוסיף replica רביעי כשה-rebuild לוקח 3 ימים. עם 3 עותקים החלון בריבוע, אז להאיץ את ה-recovery (rebuild מקבילי, יותר רשת ל-recovery) בדרך כלל קונה יותר nines לכל דולר." },
    { en: "Choosing EC for everything because 1.4x looks cheap: small objects and random writes pay in latency and CPU, and every rebuild reads k times the lost data over the network.", he: "לבחור EC לכל דבר כי 1.4x נראה זול: אובייקטים קטנים וכתיבות אקראיות משלמים ב-latency וב-CPU, וכל rebuild קורא ברשת פי k מהמידע שאבד." },
    { en: "Trusting the independent-failure math while all copies share a rack, a drive batch or a software rollout. The shared event sets your real durability.", he: "לסמוך על החשבון של כשלים בלתי תלויים כשכל העותקים חולקים rack, סדרת דיסקים או rollout של תוכנה. האירוע המשותף קובע את ה-durability האמיתי." },
    { en: "Treating 11 nines as a backup. It covers hardware loss, not deletes, overwrites, bad lifecycle rules or stolen credentials. Turn on versioning and keep a locked copy in another account.", he: "להתייחס ל-11 nines כגיבוי. זה מכסה אובדן חומרה, לא מחיקות, דריסות, lifecycle rules גרועים או credentials שנגנבו. תפעיל versioning ותשמור עותק נעול ב-account אחר." }
  ],
  interview: [
    {
      q: { en: "Your object store uses 3 replicas and rebuilds a dead disk in 72 hours. Management wants better durability. Add a replica or speed up rebuilds?", he: "ה-object store שלך משתמש ב-3 replicas ובונה מחדש דיסק מת תוך 72 שעות. ההנהלה רוצה durability טוב יותר. להוסיף replica או להאיץ את ה-rebuild?" },
      a: { en: "Loss needs the other two copies to die inside the window, so with 3 replicas P(loss) scales with T². Going from 72 h to 24 h is 9x fewer losses (about 8.5 to 9.4 nines at 2% AFR) without buying 33% more disks; parallel rebuild across many disks and dedicated recovery bandwidth get there. Then I'd check correlation: if copies share racks or a drive batch, fixing placement is worth more than either.", he: "אובדן דורש ששני העותקים האחרים ימותו בתוך החלון, אז עם 3 replicas הסיכוי לאובדן גדל כמו T בריבוע. מעבר מ-72 שעות ל-24 זה פי 9 פחות אובדנים (בערך מ-8.5 ל-9.4 nines ב-AFR של 2%) בלי לקנות עוד 33% דיסקים, ו-rebuild מקבילי על הרבה דיסקים עם רוחב פס ייעודי ל-recovery מביאים לשם. אחר כך הייתי בודק תלות: אם העותקים חולקים racks או סדרת דיסקים, לתקן את ה-placement שווה יותר משתי האפשרויות." }
    },
    {
      q: { en: "Compare 3x replication with a 10+4 erasure code for a 1 PB archive.", he: "תשווה בין replication פי 3 ל-erasure code של 10+4 עבור ארכיון של 1 PB." },
      a: { en: "Replication needs 3 PB raw and survives 2 failures; 10+4 needs 1.4 PB and survives 4, so it is both cheaper and more durable on paper. The costs: every lost fragment is rebuilt by reading 10 fragments (a dead 12 TB disk means ~120 TB of repair reads), writes need CPU and touch 14 nodes, and you need 14+ failure domains. For a cold archive of large objects that is a good trade; for hot small objects or VM disks, replicas win.", he: "Replication צריך 3 PB גולמי ושורד 2 כשלים. 10+4 צריך 1.4 PB ושורד 4, כך שעל הנייר הוא גם זול יותר וגם durable יותר. העלויות: כל חלק שאבד נבנה מחדש מקריאה של 10 חלקים (דיסק מת של 12 TB זה בערך 120 TB של קריאות תיקון), כתיבות צורכות CPU ונוגעות ב-14 nodes, וצריך לפחות 14 failure domains. לארכיון קר של אובייקטים גדולים זו עסקה טובה, ולאובייקטים קטנים וחמים או לדיסקים של VMs, replicas מנצחים." }
    },
    {
      q: { en: "S3 offers 11 nines. Why do you still need backups?", he: "S3 מציע 11 nines. למה עדיין צריך גיבויים?" },
      a: { en: "11 nines is a design target against hardware and infrastructure loss: 10 million objects lose about 1e-4 objects per year. It says nothing about a delete or overwrite that S3 executes correctly on my behalf, from a bug, a bad lifecycle rule or stolen keys, which is far more likely. Versioning with noncurrent-version expiry, Object Lock for critical data, and a copy in a separate account with separate credentials cover those.", he: "11 nines הוא יעד תכנון נגד אובדן של חומרה ותשתית: 10 מיליון אובייקטים מאבדים בערך 1e-4 אובייקטים בשנה. זה לא אומר כלום על מחיקה או דריסה ש-S3 מבצע נכון בשמי, מבאג, מ-lifecycle rule גרוע או מ-keys שנגנבו, וזה הרבה יותר סביר. Versioning עם מחיקה של noncurrent versions, Object Lock למידע קריטי, ועותק ב-account נפרד עם credentials נפרדים מכסים את זה." }
    }
  ],
  quiz: [
    {
      q: { en: "With 3 replicas and independent failures, you cut the rebuild window from 24 h to 12 h. How does the annual loss probability change?", he: "עם 3 replicas וכשלים בלתי תלויים, אתה מקצר את חלון ה-rebuild מ-24 שעות ל-12. איך משתנה ההסתברות השנתית לאובדן?" },
      options: [
        { en: "Halves", he: "יורדת בחצי" },
        { en: "No change, only the copy count matters", he: "לא משתנה, רק מספר העותקים חשוב" },
        { en: "Drops 4x", he: "יורדת פי 4" },
        { en: "Drops 8x", he: "יורדת פי 8" }
      ],
      answer: 2,
      explain: { en: "Loss needs two more failures inside the window, so the window appears squared: (1/2)² = 1/4. 3.6e-10 becomes 9.0e-11.", he: "אובדן דורש עוד שני כשלים בתוך החלון, אז החלון מופיע בריבוע: חצי בריבוע זה רבע. 3.6e-10 הופך ל-9.0e-11." }
    },
    {
      q: { en: "What is the raw storage overhead of a 10+4 erasure code, and how many fragment losses does it survive?", he: "מה ה-overhead של נפח גולמי ב-erasure code של 10+4, וכמה חלקים שאבדו הוא שורד?" },
      options: [
        { en: "1.4x, survives 4", he: "1.4x, שורד 4" },
        { en: "1.4x, survives 10", he: "1.4x, שורד 10" },
        { en: "4x, survives 4", he: "4x, שורד 4" },
        { en: "1.1x, survives 1", he: "1.1x, שורד 1" }
      ],
      answer: 0,
      explain: { en: "(k+m)/k = 14/10 = 1.4x, and any 10 of the 14 fragments rebuild the data, so it survives m = 4 losses. The cost is repair traffic: each lost fragment is rebuilt from 10 others.", he: "<code>(k+m)/k = 14/10 = 1.4x</code>, וכל 10 מתוך 14 חלקים משחזרים את המידע, אז הוא שורד m = 4 אובדנים. המחיר הוא תעבורת תיקון: כל חלק שאבד נבנה מחדש מ-10 אחרים." }
    },
    {
      q: { en: "You store 10 million objects at 11 nines durability. How many objects do you expect to lose per year to infrastructure failures?", he: "אתה שומר 10 מיליון אובייקטים ב-durability של 11 nines. כמה אובייקטים צפוי שתאבד בשנה בגלל כשלי תשתית?" },
      options: [
        { en: "About 1", he: "בערך 1" },
        { en: "About 100", he: "בערך 100" },
        { en: "Exactly 0, it is guaranteed", he: "בדיוק 0, זה מובטח" },
        { en: "About 0.0001, one every ~10,000 years", he: "בערך 0.0001, אחד כל ~10,000 שנה" }
      ],
      answer: 3,
      explain: { en: "1e7 × 1e-11 = 1e-4 per year. It is a design target, not a guarantee, and it does not cover deletes you make yourself.", he: "<code>1e7 × 1e-11 = 1e-4</code> בשנה. זה יעד תכנון, לא הבטחה, וזה לא מכסה מחיקות שאתה עושה בעצמך." }
    },
    {
      q: { en: "Which change most improves the real durability of a 3-replica store whose copies often share a chassis?", he: "איזה שינוי הכי משפר את ה-durability האמיתי של store עם 3 replicas שהעותקים שלו חולקים לעתים קרובות chassis?" },
      options: [
        { en: "Buying disks with a 10% lower AFR", he: "לקנות דיסקים עם AFR נמוך ב-10%" },
        { en: "Placing each copy in a different failure domain", he: "לשים כל עותק ב-failure domain אחר" },
        { en: "Adding a fourth replica in the same chassis", he: "להוסיף replica רביעי באותו chassis" },
        { en: "Running SMART checks weekly instead of daily", he: "להריץ בדיקות SMART פעם בשבוע במקום כל יום" }
      ],
      answer: 1,
      explain: { en: "A shared event that kills two copies at once leaves only one failure needed, dropping durability by several nines. Separation removes that term; a fourth copy in the same chassis dies in the same event.", he: "אירוע משותף שהורג שני עותקים ביחד משאיר צורך בכשל אחד בלבד, ומוריד כמה nines. הפרדה מוחקת את האיבר הזה, ועותק רביעי באותו chassis ימות באותו אירוע." }
    }
  ],
  related: ["raid-levels-deep", "math-availability-nines", "math-probability-for-ops", "pr-backups-strategy", "distributed-storage-ceph", "math-storage-bandwidth"]
});

/* ============================== RETRIES, TIMEOUTS, RATE LIMITS ============================== */
INFRA.lessons.push({
  id: "math-retries-timeouts-limits",
  track: "math",
  order: 13,
  icon: "⏱️",
  level: 2,
  minutes: 13,
  title: {
    en: "Retries, backoff, timeouts and rate limits by the numbers",
    he: "Retries, backoff, timeouts ו-rate limits במספרים"
  },
  tldr: {
    en: "Backoff delays form a geometric sum (100 ms doubling five times is 3.1 s of waiting), full jitter halves the expected wait and spreads a herd over the whole window, every hop's timeout must fit inside its caller's minus its own work and retries must fit inside the deadline, timeouts come from measured p99.9, and a token bucket admits at most b + r·T in any window T.",
    he: "השהיות של backoff הן סכום הנדסי (100 ms שמוכפל חמש פעמים זה 3.1 שניות של המתנה), full jitter מוריד את ההמתנה הצפויה בחצי ומפזר עדר על כל החלון, ה-timeout של כל hop חייב להיכנס בזמן של מי שקורא לו פחות העבודה שלו, וה-retries חייבים להיכנס ב-deadline. את ה-timeouts גוזרים מ-p99.9 שנמדד, ו-token bucket מכניס לכל היותר b + r·T בכל חלון T."
  },
  intro: {
    en: `<p>The database failed over, and it was back within seconds. Your API stayed down for twenty more minutes. In the logs you see why: each time the database came up, it received several times its normal traffic, all in the same instant, and fell again. Much of that traffic was answers nobody was waiting for any more.</p>
<p>Every service in the chain had a sensible setting: "3 attempts, 5 seconds timeout, exponential backoff". The settings just didn't add up together, because nobody added them. By the end you'll be able to do that addition: how long a retry policy really waits, how much load it can create, which timeouts fit inside the user's patience, and how big a rate-limit bucket has to be.</p>`,
    he: `<p>ה-database עשה failover, וחזר תוך שניות. ה-API שלך נשאר למטה עוד עשרים דקות. בלוגים רואים למה: בכל פעם שה-database עלה, הוא קיבל פי כמה מהתעבורה הרגילה, הכל באותו רגע, ונפל שוב. חלק גדול מהתעבורה הזאת היה תשובות שאף אחד כבר לא חיכה להן.</p>
<p>לכל שירות בשרשרת הייתה הגדרה הגיונית: "3 ניסיונות, timeout של 5 שניות, exponential backoff". ההגדרות פשוט לא הסתדרו יחד, כי אף אחד לא חיבר אותן. בסוף השיעור תדע לעשות את החיבור הזה: כמה זמן מדיניות retry באמת מחכה, כמה עומס היא יכולה לייצר, אילו timeouts נכנסים בסבלנות של המשתמש, וכמה גדול צריך להיות ה-bucket של rate limit.</p>`
  },
  analogy: {
    en: "A crowd locked out of a stadium gate. If everyone is told \"come back in exactly 1 minute\", the gate is crushed again at minute one. If everyone draws a random number between 0 and 60 seconds, people trickle in. The ticket counter inside lets a few people per second through, plus a small group that has been waiting (the burst). And the whole evening has a fixed end time: there is no point re-queuing if the match ends before you reach the front.",
    he: "קהל שננעל מחוץ לשער של אצטדיון. אם אומרים לכולם \"תחזרו בדיוק בעוד דקה\", השער נמחץ שוב אחרי דקה. אם כל אחד מגריל מספר בין 0 ל-60 שניות, אנשים מגיעים בטפטוף. הקופה בפנים מכניסה כמה אנשים בשנייה, ועוד קבוצה קטנה שחיכתה (ה-burst). ולכל הערב יש שעת סיום קבועה: אין טעם לחזור לתור אם המשחק נגמר לפני שתגיע לראש התור."
  },
  sections: [
    {
      h: { en: "Exponential backoff is a geometric sum", he: "Exponential backoff הוא סכום הנדסי" },
      body: {
        en: `<p>Start with one client and its retries. Exponential backoff doubles the delay after each failure, up to a cap. The delays form a geometric sum, so there is a short formula for the total:</p>
<pre>delay(attempt) = min(cap, base × 2^attempt)
total wait (n retries, below the cap) = base × (2^n − 1)</pre>
<p>Here it is with a base of 100 ms and a cap of 2 s. Compare the last delay with the sum of all the ones before it:</p>
<pre>attempt:   0     1     2     3     4      5
delay:   100   200   400   800   1600   2000 (capped)

5 retries:  100 + 200 + 400 + 800 + 1600 = 3,100 ms = 100 × (2^5 − 1)
6 retries:  3,100 + 2,000                = 5,100 ms</pre>
<p>Two practical facts fall out. Each retry waits about as long as all the previous ones combined, so the last retry is about half of the bill. And once you hit the cap, the sum grows linearly: 10 retries at a 2 s cap wait 3.1 + 5 × 2 = 13.1 s. Before you set <code>maxAttempts</code>, add up the delays and ask whether anyone is still waiting for the answer.</p>
<p>The base matters just as much. Doubling it doubles every term, so a base of 200 ms gives 6.2 s for 5 retries. Most libraries call the knobs <code>initialBackoff</code>, <code>maxBackoff</code> and <code>multiplier</code>. With a multiplier of 1.5 the sum is <code>base × (1.5^n − 1) / 0.5</code>.</p>
<p>That's the wait of one client. After a failover there are thousands of them, and they all failed at the same moment.</p>`,
        he: `<p>נתחיל מלקוח אחד וה-retries שלו. ב-exponential backoff ההשהיה מוכפלת אחרי כל כשל, עד cap. ההשהיות הן סדרה הנדסית, ולכן יש נוסחה קצרה לסכום:</p>
<pre>delay(attempt) = min(cap, base × 2^attempt)
total wait (n retries, below the cap) = base × (2^n − 1)</pre>
<p>הנה היא עם base של 100 ms ו-cap של 2 שניות. השווה בין ההשהיה האחרונה לסכום של כל אלה שלפניה:</p>
<pre>attempt:   0     1     2     3     4      5
delay:   100   200   400   800   1600   2000 (capped)

5 retries:  100 + 200 + 400 + 800 + 1600 = 3,100 ms = 100 × (2^5 − 1)
6 retries:  3,100 + 2,000                = 5,100 ms</pre>
<p>יוצאות מזה שתי עובדות שימושיות. כל retry מחכה בערך כמו כל הקודמים יחד, ולכן האחרון הוא בערך חצי מהחשבון. ואחרי שמגיעים ל-cap הסכום גדל לינארית: 10 retries עם cap של 2 שניות מחכים <code>3.1 + 5 × 2 = 13.1</code> שניות. לפני שאתה קובע <code>maxAttempts</code>, חבר את ההשהיות ושאל אם מישהו עוד מחכה לתשובה.</p>
<p>גם ה-base חשוב באותה מידה. אם מכפילים אותו, כל איבר מוכפל, ולכן base של 200 ms נותן 6.2 שניות ל-5 retries. ברוב הספריות הכפתורים נקראים <code>initialBackoff</code>, <code>maxBackoff</code> ו-<code>multiplier</code>. עם multiplier של 1.5 הסכום הוא <code>base × (1.5^n − 1) / 0.5</code>.</p>
<p>זו ההמתנה של לקוח אחד. אחרי failover יש אלפים כאלה, וכולם נכשלו באותו רגע.</p>`
      }
    },
    {
      h: { en: "Full jitter: half the wait, a fraction of the peak", he: "Full jitter: חצי המתנה, ושבריר מה-peak" },
      body: {
        en: `<p>Clients that failed together also retry together, because they all compute the same delays. The solution is to add randomness, called jitter. <strong>Full jitter</strong> draws the delay uniformly between 0 and the backoff value:</p>
<pre>sleep = random(0, min(cap, base × 2^attempt))
E[sleep] = min(cap, base × 2^attempt) / 2</pre>
<p>The expected wait is halved: the 5-retry example drops from 3.1 s to about 1.55 s on average. The bigger gain is on the other side, at the server. Let 1,000 clients fail at the same instant, and count how many come back in the same millisecond:</p>
<pre>no jitter, attempt 0:   all 1,000 retry at t = 100 ms           → 1,000 in one ms
full jitter, attempt 0: spread over 0..100 ms  → avg 10 per ms   (simulated max ~21)
full jitter, attempt 3: spread over 0..800 ms  → avg 1.25 per ms (simulated max ~6)</pre>
<p>A wave of 1,000 became about 10 per millisecond, and later about one. The peak falls by roughly the window divided by the time a request takes to serve. That is what lets a recovering dependency actually recover, instead of being knocked over by synchronized waves.</p>
<p>The AWS Builders' Library compares the variants (full, equal, decorrelated), and full jitter is the simple default. Two related subjects have their own lessons: the retry-everywhere amplification (3 tries × 4 layers) is in <a href="#/lesson/math-probability-for-ops">probability for on-call</a>, and the failure that keeps itself alive is in <a href="#/lesson/staff-overload-metastable">overload and metastable failures</a>.</p>
<p>Jitter spreads the retries out, but it doesn't make them fewer. What limits the total?</p>`,
        he: `<p>לקוחות שנכשלו יחד גם חוזרים יחד, כי כולם מחשבים את אותן השהיות. הפתרון הוא להוסיף אקראיות, שנקראת jitter. <strong>Full jitter</strong> מגריל את ההשהיה באופן אחיד בין 0 לערך של ה-backoff:</p>
<pre>sleep = random(0, min(cap, base × 2^attempt))
E[sleep] = min(cap, base × 2^attempt) / 2</pre>
<p>ההמתנה הצפויה יורדת בחצי: הדוגמה עם 5 retries יורדת מ-3.1 שניות לבערך 1.55 שניות בממוצע. הרווח הגדול יותר הוא בצד השני, אצל השרת. ניתן ל-1,000 לקוחות להיכשל באותו רגע, ונספור כמה חוזרים באותה אלפית שנייה:</p>
<pre>no jitter, attempt 0:   all 1,000 retry at t = 100 ms           → 1,000 in one ms
full jitter, attempt 0: spread over 0..100 ms  → avg 10 per ms   (simulated max ~21)
full jitter, attempt 3: spread over 0..800 ms  → avg 1.25 per ms (simulated max ~6)</pre>
<p>גל של 1,000 הפך לבערך 10 בכל אלפית שנייה, ואחר כך לבערך אחד. ה-peak יורד בערך פי אורך החלון חלקי הזמן שלוקח לשרת בקשה אחת. זה מה שמאפשר ל-dependency שמתאושש באמת להתאושש, במקום ליפול שוב מגלים מסונכרנים.</p>
<p>ה-Builders' Library של AWS משווה בין הווריאנטים (full, equal, decorrelated), ו-full jitter הוא ברירת המחדל הפשוטה. לשני נושאים קרובים יש שיעורים משלהם: ההגברה של "retry בכל מקום" (3 ניסיונות כפול 4 שכבות) בשיעור על <a href="#/lesson/math-probability-for-ops">הסתברות ל-on-call</a>, והכשל שמחזיק את עצמו בחיים בשיעור על <a href="#/lesson/staff-overload-metastable">עומס יתר ו-metastable failures</a>.</p>
<p>ה-jitter מפזר את ה-retries, אבל לא מקטין את מספרם. מה מגביל את הסכום?</p>`
      }
    },
    {
      h: { en: "Retry budgets: a ratio, not a count", he: "Retry budget: יחס, לא מספר" },
      body: {
        en: `<p>Not "up to 3 attempts". That limit is per request, and it says nothing about the total load: when the dependency is fully down, every request uses all 3 attempts, and the load triples. A <strong>retry budget</strong> caps retries as a share of the traffic, so the worst case is known in advance:</p>
<pre>max load = requests × (1 + budget)
budget 10%:  10,000 rps → at most 11,000 rps on the dependency, however bad it gets</pre>
<p>gRPC has a neat way to do it, called retry throttling. Each client keeps a token count that starts at <code>maxTokens</code>. A failed call subtracts 1, a successful one adds <code>tokenRatio</code>, and retries stop while the count is at or below half of <code>maxTokens</code>. So at what failure rate f do the retries switch off? It's the point where the count stops moving:</p>
<pre>drift per call = (1 − f) × tokenRatio − f = 0
f = tokenRatio / (1 + tokenRatio)
tokenRatio 0.1:  f = 0.1 / 1.1 ≈ 9.1%</pre>
<p>Below about 9% failures the bucket refills and retries flow. Above it the bucket drains, and the retries switch off after a few failures, exactly when the dependency needs relief. Envoy reaches the same goal with <code>retry_budget.budget_percent</code> (retries as a percentage of active requests), plus a small <code>min_retry_concurrency</code> floor for low traffic.</p>
<p>The system is protected now. But the user is still waiting, and the retries have to fit in that wait.</p>`,
        he: `<p>לא "עד 3 ניסיונות". המגבלה הזאת היא לכל בקשה, והיא לא אומרת כלום על העומס הכולל: כשה-dependency למטה לגמרי, כל בקשה משתמשת בכל ה-3, והעומס משתלש. <strong>Retry budget</strong> מגביל את ה-retries כחלק מהתעבורה, ולכן המקרה הגרוע ידוע מראש:</p>
<pre>max load = requests × (1 + budget)
budget 10%:  10,000 rps → at most 11,000 rps on the dependency, however bad it gets</pre>
<p>ל-gRPC יש דרך יפה לעשות את זה, שנקראת retry throttling. כל לקוח מחזיק מונה של tokens שמתחיל ב-<code>maxTokens</code>. קריאה שנכשלה מורידה 1, קריאה שהצליחה מוסיפה <code>tokenRatio</code>, וה-retries נעצרים כל עוד המונה הוא חצי מ-<code>maxTokens</code> או פחות. אז באיזה שיעור כשלים f ה-retries נכבים? בנקודה שבה המונה מפסיק לזוז:</p>
<pre>drift per call = (1 − f) × tokenRatio − f = 0
f = tokenRatio / (1 + tokenRatio)
tokenRatio 0.1:  f = 0.1 / 1.1 ≈ 9.1%</pre>
<p>מתחת לבערך 9% כשלים ה-bucket מתמלא וה-retries זורמים. מעל זה הוא מתרוקן, וה-retries נכבים אחרי כמה כשלים, בדיוק כשה-dependency צריך הקלה. Envoy מגיע לאותה מטרה עם <code>retry_budget.budget_percent</code> (כלומר retries כאחוז מהבקשות הפעילות), ועוד רצפה קטנה של <code>min_retry_concurrency</code> לתעבורה נמוכה.</p>
<p>המערכת מוגנת עכשיו. אבל המשתמש עדיין מחכה, וה-retries צריכים להיכנס בתוך ההמתנה הזאת.</p>`
      }
    },
    {
      h: { en: "Deadline budgets down a call chain", he: "תקציב deadline לאורך שרשרת קריאות" },
      body: {
        en: `<p>The user waits a fixed time, say 2 seconds. Every hop must finish inside what its caller still has, minus its own work. So the timeouts get shorter as you go down the chain:</p>
<pre>client 2.0 s → gateway 1.8 s → service 1.5 s → DB call 500 ms

rule per hop:   timeout(hop) ≤ timeout(caller) − own work − network margin
retries:        attempts × per-try timeout + Σ backoff ≤ time left</pre>
<p>Let's check the service. It has 1.5 s and spends about 200 ms on its own work, so 1.3 s is left for the DB. Which of these three policies fits?</p>
<pre>2 tries × 500 ms + 100 ms backoff          = 1.1 s   ≤ 1.3 s  ✓
3 tries × 500 ms + 100 + 200 ms backoff     = 1.8 s   > 1.3 s  ✗ (3rd try answers nobody)
3 tries × 200 ms + 50 + 100 ms backoff      = 0.75 s  ≤ 1.3 s  ✓ (shorter per-try timeout)</pre>
<p>The second one is the interesting failure. Its third attempt starts, holds a connection, and answers nobody. If you want more tries, shrink the per-try timeout and not the deadline, as the third line does.</p>
<p>Better still, <strong>propagate the deadline</strong> instead of hard-coding each hop. gRPC sends the remaining time with the call (<code>grpc-timeout</code>). A service that receives 300 ms won't start a 500 ms query, and work for a caller that already gave up is cancelled. The general rule, "outer timeouts longer than inner ones", is in <a href="#/lesson/arch-resilience">resilience patterns</a>; here you see how to size them.</p>
<blockquote>⚠️ Production tip: load balancers and proxies have timeouts too (idle timeouts, upstream timeouts, often 60 s by default). A 2 s client deadline in front of a gateway with a 30 s upstream timeout means the backend can keep working for a client that left 28 s ago.</blockquote>
<p>We used 500 ms and 200 ms per try as if they were given. Where should such a number come from?</p>`,
        he: `<p>המשתמש מחכה זמן קבוע, נניח 2 שניות. כל hop חייב לסיים בתוך מה שנשאר למי שקרא לו, פחות העבודה שלו עצמו. לכן ה-timeouts מתקצרים ככל שיורדים בשרשרת:</p>
<pre>client 2.0 s → gateway 1.8 s → service 1.5 s → DB call 500 ms

rule per hop:   timeout(hop) ≤ timeout(caller) − own work − network margin
retries:        attempts × per-try timeout + Σ backoff ≤ time left</pre>
<p>נבדוק את השירות. יש לו 1.5 שניות, והוא משקיע בערך 200 ms בעבודה שלו, אז ל-DB נשארות 1.3 שניות. איזו משלוש המדיניות האלה נכנסת?</p>
<pre>2 tries × 500 ms + 100 ms backoff          = 1.1 s   ≤ 1.3 s  ✓
3 tries × 500 ms + 100 + 200 ms backoff     = 1.8 s   > 1.3 s  ✗ (3rd try answers nobody)
3 tries × 200 ms + 50 + 100 ms backoff      = 0.75 s  ≤ 1.3 s  ✓ (shorter per-try timeout)</pre>
<p>השנייה היא הכשל המעניין. הניסיון השלישי שלה מתחיל, מחזיק connection, ולא עונה לאף אחד. אם אתה רוצה יותר ניסיונות, קצר את ה-timeout לכל ניסיון ולא את ה-deadline, כמו בשורה השלישית.</p>
<p>עוד יותר טוב <strong>להעביר את ה-deadline הלאה</strong> במקום לכתוב מספר קבוע בכל hop. gRPC שולח עם הקריאה את הזמן שנשאר (<code>grpc-timeout</code>). שירות שמקבל 300 ms לא יתחיל שאילתה של 500 ms, ועבודה בשביל מי שכבר ויתר מתבטלת. הכלל הכללי, "timeouts חיצוניים ארוכים מהפנימיים", נמצא בשיעור על <a href="#/lesson/arch-resilience">דפוסי resilience</a>, וכאן רואים איך קובעים את הגודל שלהם.</p>
<blockquote>⚠️ טיפ לפרודקשן: גם ל-load balancers ול-proxies יש timeouts (idle timeout, upstream timeout, לרוב 60 שניות כברירת מחדל). deadline של 2 שניות בצד הלקוח, מול gateway עם upstream timeout של 30 שניות, אומר שה-backend יכול להמשיך לעבוד בשביל לקוח שהלך לפני 28 שניות.</blockquote>
<p>השתמשנו ב-500 ms וב-200 ms לכל ניסיון כאילו הם נתונים. מאיפה צריך להגיע מספר כזה?</p>`
      }
    },
    {
      h: { en: "Setting a timeout from percentiles", he: "לקבוע timeout מ-percentiles" },
      body: {
        en: `<p>From measurement. A timeout is a bet on how often a healthy call is slower than X, and percentiles are exactly the answer to that question. A timeout at p99 kills 1% of the <em>healthy</em> calls, and if you retry them it adds 1% load all the time. At p50 it kills half. A practical starting point is a little above p99.9:</p>
<pre>timeout = measured p99.9 × 1.5   (rounded up)
p99.9 = 280 ms  →  420 ms  →  set 450 ms
false timeouts on healthy traffic ≤ 0.1%</pre>
<p>This query gives you the p99.9 of one dependency. Notice the metric name: it's an HTTP <em>client</em> metric.</p>
<pre>histogram_quantile(0.999,
  sum by (le) (rate(http_client_request_duration_seconds_bucket{upstream="orders-db"}[1h])))</pre>
<p>Measure from the <strong>client side</strong>, over a busy period that includes the daily peak, GC pauses and cold caches. The server's own histogram misses connection setup and queueing, so it looks better than what the caller feels. Check the bucket boundaries too. If the last buckets are 250 ms and 500 ms, "p99.9 = 280 ms" is an interpolation inside that bucket (see <a href="#/lesson/math-statistics-for-metrics">statistics for metrics</a>).</p>
<p>And measure again when the dependency changes. A timeout that was set two years ago against a smaller table is how healthy but slower queries start to fail.</p>
<p>All of this was about being a polite caller. What if the callers aren't yours, and aren't polite?</p>`,
        he: `<p>ממדידה. timeout הוא הימור על השאלה באיזו תדירות קריאה בריאה איטית מ-X, ו-percentiles הם בדיוק התשובה לשאלה הזאת. timeout ב-p99 הורג 1% מהקריאות <em>הבריאות</em>, ואם עושים להן retry הוא מוסיף 1% עומס כל הזמן. ב-p50 הוא הורג חצי. נקודת התחלה מעשית היא קצת מעל p99.9:</p>
<pre>timeout = measured p99.9 × 1.5   (rounded up)
p99.9 = 280 ms  →  420 ms  →  set 450 ms
false timeouts on healthy traffic ≤ 0.1%</pre>
<p>השאילתה הזאת נותנת את ה-p99.9 של dependency אחד. שים לב לשם של המטריקה: היא נמדדת בצד <em>הלקוח</em> של ה-HTTP.</p>
<pre>histogram_quantile(0.999,
  sum by (le) (rate(http_client_request_duration_seconds_bucket{upstream="orders-db"}[1h])))</pre>
<p>מדוד <strong>מצד הלקוח</strong>, על פני תקופה עמוסה שכוללת את ה-peak היומי, GC pauses ו-caches קרים. ה-histogram של השרת עצמו מפספס את פתיחת החיבור ואת ההמתנה בתור, ולכן הוא נראה טוב יותר ממה שמי שקורא מרגיש. בדוק גם את גבולות ה-buckets. אם האחרונים הם 250 ms ו-500 ms, אז "p99.9 של 280 ms" הוא אינטרפולציה בתוך ה-bucket הזה (ראה <a href="#/lesson/math-statistics-for-metrics">סטטיסטיקה למטריקות</a>).</p>
<p>ומדוד שוב כשה-dependency משתנה. timeout שנקבע לפני שנתיים מול טבלה קטנה יותר הוא הדרך שבה שאילתות בריאות, רק איטיות יותר, מתחילות להיכשל.</p>
<p>כל זה היה על איך להיות מי שקורא בנימוס. ומה אם מי שקורא לא שלך, וגם לא מנומס?</p>`
      }
    },
    {
      h: { en: "Token bucket math, window error and the 429 loop", he: "החשבון של token bucket, שגיאת החלון ולולאת ה-429" },
      body: {
        en: `<p>Then you protect yourself with a rate limit. The common kind is a token bucket: it refills at rate <strong>r</strong>, holds at most <strong>b</strong> tokens, and each request takes one. How much can it let through?</p>
<pre>max admitted in any window T = b + r × T
r = 100/s, b = 200:  in 10 s → 200 + 1,000 = 1,200;  long run → 100/s</pre>
<p>In the long run r decides, and in a short window b does. So choose b from the burst you must absorb. If a client legitimately sends at a peak rate P for d seconds (a page load, the start of a batch job), the bucket has to cover the gap between P and r:</p>
<pre>b ≥ (P − r) × d
P = 400/s for 1 s, r = 100/s:  b ≥ 300 × 1 = 300</pre>
<p>Other algorithms pay in other ways. A <strong>leaky bucket</strong> (NGINX <code>limit_req</code> without <code>nodelay</code>) queues the burst instead of passing it, so it adds latency: a queue of q at drain rate r waits up to q / r (50 queued at 10 r/s = 5 s). A <strong>sliding window counter</strong> estimates the last window from two fixed ones. It's nearly exact on smooth traffic, but a burst at the edge of the previous window can let in close to 2x the limit in the worst case. They are compared in <a href="#/lesson/pr-rate-limiters">rate limiters</a>.</p>
<p>Also check <strong>per-client against global</strong>. 1,000 clients × 10 r/s each allows 10,000 r/s. If the backend holds 3,000 r/s, you need a global limit too, or load shedding. A limit enforced locally on N gateway nodes is <code>global / N</code> per node, and it drifts when the load balancer is uneven.</p>
<p>Finally, tell the clients when to come back, with <strong>429 + Retry-After</strong>, and make them add jitter. 10,000 clients that all get <code>Retry-After: 30</code> and return at exactly t + 30 s are a scheduled thundering herd. Wait <code>Retry-After + random(0, 0.25 × Retry-After)</code>, and count the wait against your deadline.</p>
<p>Now the opening incident can be repaired one number at a time. Jitter breaks the simultaneous wave. A 10% budget turns "several times the traffic" into 1.1x. Timeouts from p99.9, and a deadline passed down the chain, stop the work for users who already left. A rate limit covers the clients you don't control.</p>
<p>Before you approve the next "3 attempts, 5 seconds", add it up: attempts × timeout + backoff, and compare with the time the caller has. To see how such an incident keeps itself alive, and how to break out of it, read <a href="#/lesson/staff-overload-metastable">overload and metastable failures</a>.</p>`,
        he: `<p>אז אתה מגן על עצמך עם rate limit. הסוג הנפוץ הוא token bucket: הוא מתמלא בקצב <strong>r</strong>, מחזיק לכל היותר <strong>b</strong> tokens, וכל בקשה לוקחת אחד. כמה הוא יכול להכניס?</p>
<pre>max admitted in any window T = b + r × T
r = 100/s, b = 200:  in 10 s → 200 + 1,000 = 1,200;  long run → 100/s</pre>
<p>בטווח הארוך r קובע, ובחלון קצר b קובע. לכן בחר את b לפי ה-burst שאתה חייב לספוג. אם לקוח שולח באופן לגיטימי בקצב שיא P במשך d שניות (טעינת דף, התחלה של batch job), ה-bucket צריך לכסות את הפער בין P ל-r:</p>
<pre>b ≥ (P − r) × d
P = 400/s for 1 s, r = 100/s:  b ≥ 300 × 1 = 300</pre>
<p>אלגוריתמים אחרים משלמים במקום אחר. <strong>Leaky bucket</strong> (ב-NGINX זה <code>limit_req</code> בלי <code>nodelay</code>) מכניס את ה-burst לתור במקום להעביר אותו, ולכן מוסיף latency: תור באורך q שמתרוקן בקצב r מחכה עד <code>q / r</code> (למשל 50 בקשות בתור בקצב 10 לשנייה הן 5 שניות). <strong>Sliding window counter</strong> מעריך את החלון האחרון משני חלונות קבועים. הוא כמעט מדויק על תעבורה חלקה, אבל burst בקצה החלון הקודם יכול להכניס במקרה הגרוע קרוב לפי 2 מהמגבלה. ההשוואה ביניהם בשיעור על <a href="#/lesson/pr-rate-limiters">rate limiters</a>.</p>
<p>בדוק גם <strong>מגבלה לכל לקוח מול מגבלה גלובלית</strong>. 1,000 לקוחות עם 10 בקשות בשנייה לכל אחד הם 10,000 בקשות בשנייה. אם ה-backend מחזיק 3,000, צריך גם מגבלה גלובלית, או load shedding. מגבלה שנאכפת מקומית על N nodes של gateway היא <code>global / N</code> לכל node, והיא סוטה כשה-load balancer לא מאוזן.</p>
<p>ולבסוף, אמור ללקוחות מתי לחזור, עם <strong>429 ו-Retry-After</strong>, ודאג שהם יוסיפו jitter. 10,000 לקוחות שכולם קיבלו <code>Retry-After: 30</code> וחוזרים בדיוק אחרי 30 שניות הם thundering herd מתוזמן. חכה <code>Retry-After + random(0, 0.25 × Retry-After)</code>, וספור את ההמתנה הזאת מול ה-deadline שלך.</p>
<p>עכשיו אפשר לתקן את התקלה מהפתיחה, מספר אחרי מספר. jitter שובר את הגל שמגיע בבת אחת. budget של 10% הופך "פי כמה מהתעבורה" לפי 1.1. timeouts שנגזרו מ-p99.9, יחד עם deadline שעובר לאורך השרשרת, עוצרים את העבודה בשביל משתמשים שכבר הלכו. rate limit מכסה את הלקוחות שאין לך שליטה עליהם.</p>
<p>לפני שאתה מאשר את ה"3 ניסיונות, 5 שניות" הבא, חבר: מספר הניסיונות כפול ה-timeout, ועוד ה-backoff, והשווה לזמן שיש למי שקורא. כדי לראות איך תקלה כזאת מחזיקה את עצמה בחיים ואיך יוצאים ממנה, קרא את השיעור על <a href="#/lesson/staff-overload-metastable">עומס יתר ו-metastable failures</a>.</p>`
      }
    }
  ],
  diagram: `backoff:   delay = min(cap, base·2^n)      100,200,400,800,1600 → Σ = 3.1 s = base·(2^5 − 1)
jitter:    sleep = random(0, delay)        E = delay/2; 1,000 clients over 800 ms → ~1.25/ms
budget:    load ≤ requests × (1 + 10%)     gRPC throttling stops retries above f = ratio/(1+ratio) ≈ 9.1%

deadline:  client 2.0s → gateway 1.8s → service 1.5s (work 0.2s) → DB 1.3s left
           attempts × per-try + Σ backoff ≤ 1.3 s     2×500+100 ✓   3×500+300 ✗   3×200+150 ✓
timeout:   p99.9 × 1.5                     280 ms → 450 ms
bucket:    admitted(T) ≤ b + r·T            b ≥ (P − r)·d          429 + Retry-After + jitter`,
  handsOn: [
    {
      cmd: `python3 -c "import random; base, cap = 0.1, 2.0; d = [min(cap, base*2**a) for a in range(6)]; print('delays', d, 'sum', round(sum(d), 2)); print('one jittered run', round(sum(random.uniform(0, x) for x in d), 2))"`,
      what: { en: "Print a backoff schedule, its worst-case total and one full-jitter run. Compare the total with your deadline before choosing maxAttempts.", he: "מדפיס לוח backoff, את הסכום במקרה הגרוע וריצה אחת עם full jitter. תשווה את הסכום ל-deadline שלך לפני שאתה בוחר maxAttempts." }
    },
    {
      cmd: `curl -sS -o /dev/null -w '%{http_code} %{time_total}s\\n' --connect-timeout 1 --max-time 2 --retry 3 --retry-delay 0 --retry-max-time 2 https://example.internal/health`,
      what: { en: "curl with a 2 s overall deadline: per-try max-time, up to 3 retries, and --retry-max-time so the retries can't outlive the deadline (with --retry-delay 0 curl uses its own doubling backoff).", he: "curl עם deadline כולל של 2 שניות: max-time לכל ניסיון, עד 3 retries, ו-retry-max-time כדי שה-retries לא יחיו יותר מה-deadline (עם retry-delay 0, curl משתמש ב-backoff מכפיל משלו)." }
    },
    {
      cmd: `histogram_quantile(0.999, sum by (le) (rate(http_client_request_duration_seconds_bucket{upstream="orders-db"}[1h])))`,
      what: { en: "PromQL: client-side p99.9 to a dependency over the last hour. Run it at the daily peak, multiply by 1.5, round up: that's your starting timeout.", he: "PromQL: ה-p99.9 מצד הלקוח ל-dependency בשעה האחרונה. תריץ את זה ב-peak היומי, תכפיל ב-1.5 ותעגל למעלה, וזה ה-timeout ההתחלתי שלך." }
    },
    {
      cmd: `for i in $(seq 1 30); do curl -s -o /dev/null -w '%{http_code} ' http://localhost:8080/api; done; echo; curl -sI http://localhost:8080/api | grep -i '^retry-after'`,
      what: { en: "Hit a rate-limited endpoint 30 times and count 200s before the first 429: that's your effective burst b. Then check the Retry-After header your clients must honor.", he: "פוגע 30 פעם ב-endpoint עם rate limit וסופר כמה 200 יש לפני ה-429 הראשון: זה ה-burst האפקטיבי, b. אחר כך בודק את ה-header של Retry-After שהלקוחות שלך חייבים לכבד." }
    }
  ],
  mnemonic: {
    en: "\"Double, jitter, budget, fit.\" Delays double (and sum to the last one ×2), jitter halves and spreads them, retries live in a 10% budget, and everything fits inside the deadline. Buckets: b + rT.",
    he: "\"מכפילים, מפזרים, מתקצבים, מכניסים.\" ההשהיות מוכפלות (והסכום שלהן בערך פי 2 מהאחרונה), jitter מוריד אותן בחצי ומפזר, retries חיים בתוך budget של 10%, והכל נכנס ב-deadline. ול-buckets: b + rT."
  },
  pitfalls: [
    { en: "Retry counts that don't fit the deadline: 3 tries of a 1 s timeout inside a 2 s client deadline. The last try runs for nobody and holds a connection the whole time.", he: "מספר retries שלא נכנס ב-deadline: 3 ניסיונות עם timeout של שנייה בתוך deadline של 2 שניות בצד הלקוח. הניסיון האחרון רץ בשביל אף אחד ומחזיק חיבור כל הזמן הזה." },
    { en: "Backoff without jitter, or Retry-After obeyed to the second: thousands of clients return in synchronized waves and knock the recovering service over again.", he: "Backoff בלי jitter, או Retry-After שמכבדים עד השנייה: אלפי לקוחות חוזרים בגלים מסונכרנים ומפילים שוב את השירות שמתאושש." },
    { en: "Setting timeouts by gut (\"5 seconds sounds safe\") or from the server's own histogram. Use client-side p99.9 at peak, and re-measure when the dependency changes.", he: "לקבוע timeouts לפי תחושת בטן (\"5 שניות נשמע בטוח\") או לפי ה-histogram של השרת עצמו. תשתמש ב-p99.9 מצד הלקוח ב-peak, ותמדוד מחדש כשה-dependency משתנה." },
    { en: "A per-client rate limit with no global limit: each client is within its quota while the sum is 3x what the backend can serve.", he: "Rate limit לכל לקוח בלי מגבלה גלובלית: כל לקוח בתוך המכסה שלו, והסכום הוא פי 3 ממה שה-backend יכול לשרת." }
  ],
  interview: [
    {
      q: { en: "Your API has a 2 s client deadline. The service calls a DB with p99.9 = 120 ms and spends 200 ms on its own work. Design the DB timeout and retry policy.", he: "ל-API שלך יש deadline של 2 שניות בצד הלקוח. השירות קורא ל-DB עם p99.9 של 120 ms ומבזבז 200 ms על העבודה שלו. תתכנן את ה-timeout וה-retries ל-DB." },
      a: { en: "Per-try timeout ≈ 1.5 × 120 = 180 ms, round to 200 ms. Give the service ~1.5 s after gateway overhead, minus 200 ms of work leaves 1.3 s. Three tries with jittered backoff of up to 50 and 100 ms is at most 3 × 200 + 150 = 750 ms, which fits with margin. I'd propagate the deadline so a late request skips tries it can't finish, and put retries under a budget (about 10%) so a DB outage adds at most 10% load.", he: "Timeout לכל ניסיון בערך <code>1.5 × 120 = 180 ms</code>, מעוגל ל-200 ms. אחרי ה-overhead של ה-gateway לשירות יש בערך 1.5 שניות, ופחות 200 ms עבודה נשארות 1.3. שלושה ניסיונות עם backoff עם jitter של עד 50 ו-100 ms זה לכל היותר <code>3 × 200 + 150 = 750 ms</code>, וזה נכנס עם מרווח. הייתי מעביר את ה-deadline הלאה כדי שבקשה מאוחרת תדלג על ניסיונות שהיא לא תספיק לסיים, ושם את ה-retries תחת budget (בערך 10%), כך שנפילה של ה-DB מוסיפה לכל היותר 10% עומס." }
    },
    {
      q: { en: "A partner needs to send 500 requests in a 2-second burst every few minutes; their sustained rate is 50/s. How do you configure the token bucket?", he: "שותף צריך לשלוח 500 בקשות ב-burst של 2 שניות כל כמה דקות, והקצב הקבוע שלו הוא 50 לשנייה. איך אתה מגדיר את ה-token bucket?" },
      a: { en: "r = 50/s covers the steady rate. During the burst the bucket must cover the gap: b ≥ 500 − 50 × 2 = 400, so b = 400 with some margin, say 450. Check: b + r × 2 = 450 + 100 = 550 ≥ 500. The bucket refills 450 tokens in 9 s, well inside 'every few minutes'. Then make sure the backend can absorb 550 requests in 2 s from this client on top of everyone else, or add a global limit.", he: "<code>r = 50/s</code> מכסה את הקצב הקבוע. בזמן ה-burst ה-bucket צריך לכסות את הפער: <code>b ≥ 500 − 50 × 2 = 400</code>, אז b של 400 עם קצת מרווח, נגיד 450. בדיקה: <code>b + r × 2 = 450 + 100 = 550 ≥ 500</code>. ה-bucket ממלא 450 tokens תוך 9 שניות, הרבה בתוך \"כל כמה דקות\". אחר כך לוודא שה-backend יכול לספוג 550 בקשות ב-2 שניות מהלקוח הזה בנוסף לכל השאר, או להוסיף מגבלה גלובלית." }
    },
    {
      q: { en: "Why is a retry budget safer than 'max 3 attempts'?", he: "למה retry budget בטוח יותר מ-'מקסימום 3 ניסיונות'?" },
      a: { en: "Max attempts bounds one request, not the system: when the dependency is down every request uses all 3, so load triples exactly when it hurts. A budget bounds the ratio, so total load stays at most 1.1x with a 10% budget. gRPC's retry throttling shows the threshold: with tokenRatio 0.1 retries stop once failures exceed about 9.1%.", he: "Max attempts מגביל בקשה אחת, לא את המערכת: כשה-dependency למטה כל בקשה משתמשת בכל ה-3, והעומס משתלש בדיוק כשזה כואב. Budget מגביל את היחס, כך שהעומס הכולל נשאר לכל היותר פי 1.1 עם budget של 10%. ה-retry throttling של gRPC מראה את הסף: עם tokenRatio של 0.1, ה-retries נעצרים כשהכשלים עוברים בערך 9.1%." }
    }
  ],
  quiz: [
    {
      q: { en: "Backoff base 100 ms, multiplier 2, no cap reached. What is the worst-case total wait for 5 retries?", he: "Backoff עם base של 100 ms, multiplier של 2, בלי להגיע ל-cap. מה סך ההמתנה במקרה הגרוע ל-5 retries?" },
      options: [
        { en: "500 ms", he: "500 ms" },
        { en: "3.1 s", he: "3.1 s" },
        { en: "1.6 s", he: "1.6 s" },
        { en: "6.4 s", he: "6.4 s" }
      ],
      answer: 1,
      explain: { en: "100 + 200 + 400 + 800 + 1600 = 3,100 ms = 100 × (2^5 − 1). With full jitter the expected wait is half: ~1.55 s.", he: "<code>100 + 200 + 400 + 800 + 1600 = 3,100 ms</code>, כלומר <code>100 × (2^5 − 1)</code>. עם full jitter ההמתנה הצפויה היא חצי, בערך 1.55 שניות." }
    },
    {
      q: { en: "A service has 1.3 s left for its DB calls. Which retry policy fits?", he: "לשירות נשארו 1.3 שניות לקריאות ל-DB. איזו מדיניות retries נכנסת?" },
      options: [
        { en: "3 tries × 500 ms timeout, backoff 100 + 200 ms", he: "3 ניסיונות של 500 ms, עם backoff של 100 ועוד 200 ms" },
        { en: "4 tries × 400 ms timeout, no backoff", he: "4 ניסיונות של 400 ms, בלי backoff" },
        { en: "2 tries × 1 s timeout, backoff 100 ms", he: "2 ניסיונות של שנייה, עם backoff של 100 ms" },
        { en: "3 tries × 200 ms timeout, backoff 50 + 100 ms", he: "3 ניסיונות של 200 ms, עם backoff של 50 ועוד 100 ms" }
      ],
      answer: 3,
      explain: { en: "3 × 200 + 150 = 750 ms ≤ 1.3 s. The others need 1.8 s, 1.6 s and 2.1 s, so their last try runs after the caller gave up.", he: "<code>3 × 200 + 150 = 750 ms</code>, פחות מ-1.3 שניות. האחרות צריכות 1.8, 1.6 ו-2.1 שניות, כך שהניסיון האחרון שלהן רץ אחרי שמי שקרא כבר ויתר." }
    },
    {
      q: { en: "A token bucket has r = 100/s and b = 200. What is the most it can admit in any 5-second window?", he: "ל-token bucket יש r של 100 לשנייה ו-b של 200. מה המקסימום שהוא יכול להכניס בכל חלון של 5 שניות?" },
      options: [
        { en: "700", he: "700" },
        { en: "500", he: "500" },
        { en: "200", he: "200" },
        { en: "1,000", he: "1,000" }
      ],
      answer: 0,
      explain: { en: "b + r × T = 200 + 100 × 5 = 700: a full bucket spent at once plus everything refilled during the window.", he: "<code>b + r × T = 200 + 100 × 5 = 700</code>: bucket מלא שמתרוקן בבת אחת, ועוד כל מה שהתמלא במהלך החלון." }
    },
    {
      q: { en: "Client p99.9 latency to a dependency is 280 ms at peak. Which timeout is the sensible starting point?", he: "ה-p99.9 מצד הלקוח ל-dependency הוא 280 ms ב-peak. איזה timeout הוא נקודת התחלה הגיונית?" },
      options: [
        { en: "100 ms, to fail fast", he: "100 ms, כדי להיכשל מהר" },
        { en: "30 s, to be safe", he: "30 שניות, ליתר ביטחון" },
        { en: "About 450 ms (p99.9 × 1.5, rounded up)", he: "בערך 450 ms (p99.9 כפול 1.5, מעוגל למעלה)" },
        { en: "280 ms exactly", he: "בדיוק 280 ms" }
      ],
      answer: 2,
      explain: { en: "280 × 1.5 = 420 → 450 ms keeps false timeouts on healthy calls under 0.1%. 100 ms would kill a large share of healthy calls; 30 s holds connections hostage when the dependency hangs; exactly p99.9 times out 0.1% of healthy calls with no margin for a busier day.", he: "<code>280 × 1.5 = 420</code>, מעוגל ל-450 ms, שומר על timeouts שגויים בקריאות בריאות מתחת ל-0.1%. 100 ms יהרוג חלק גדול מהקריאות הבריאות, 30 שניות מחזיק חיבורים כבני ערובה כשה-dependency תקוע, ובדיוק p99.9 עושה timeout ל-0.1% מהקריאות הבריאות בלי מרווח ליום עמוס יותר." }
    }
  ],
  related: ["arch-resilience", "math-probability-for-ops", "staff-overload-metastable", "pr-rate-limiters", "math-statistics-for-metrics"]
});
