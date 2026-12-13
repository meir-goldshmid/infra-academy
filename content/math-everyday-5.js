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
  analogy: {
    en: "Three people each memorize the same phone number. The number is lost only if all three forget it before anyone has a chance to teach a new person. If you replace a forgetful person within a day, losing all three is astronomically unlikely; if you take a month to find a replacement, the odds grow fast. And if all three went to the same party and drank the same punch, the count of people stops mattering.",
    he: "שלושה אנשים זוכרים בעל פה את אותו מספר טלפון. המספר אובד רק אם שלושתם שוכחים אותו לפני שמישהו הספיק ללמד אדם חדש. אם מחליפים את מי ששכח תוך יום, הסיכוי לאבד את שלושתם אסטרונומי. אם לוקח חודש למצוא מחליף, הסיכוי עולה מהר. ואם שלושתם היו באותה מסיבה ושתו מאותו פונץ', מספר האנשים כבר לא משנה."
  },
  sections: [
    {
      h: { en: "Durability is not availability", he: "Durability זה לא availability" },
      body: {
        en: `<p><strong>Availability</strong> is "can I read it right now" (see <a href="#/lesson/math-availability-nines">availability math</a>). <strong>Durability</strong> is "does the data still exist at all". They have very different numbers:</p>
<table><tr><th></th><th>Availability</th><th>Durability</th></tr>
<tr><td>S3 Standard (design target)</td><td>99.99%</td><td>99.999999999% (11 nines)</td></tr>
<tr><td>Failure looks like</td><td>503, timeouts, retry later</td><td>the object is gone forever</td></tr>
<tr><td>Recovers by</td><td>waiting, failover</td><td>only from another copy: replica, backup, version</td></tr></table>
<p>A whole AZ being down is an availability event for a 3-AZ store: the data is still on disk in the other two. A disk dying and its last sibling dying before re-replication finishes is a durability event. Durability is usually quoted per object per year:</p>
<pre>P(lose a given object in a year) = 1 − durability
11 nines:  1 − 0.99999999999 = 1e-11</pre>
<p>And the input you start from is the disk's <strong>annual failure rate (AFR)</strong>. Published fleet statistics for HDDs usually land around <strong>1-2% per year</strong>, varying a lot by model, age and temperature (and SSDs are not magically zero). For planning, 2% is a reasonable pessimistic number.</p>`,
        he: `<p><strong>Availability</strong> זה "אני יכול לקרוא את זה עכשיו" (ראה <a href="#/lesson/math-availability-nines">מתמטיקה של זמינות</a>). <strong>Durability</strong> זה "המידע עדיין קיים בכלל". המספרים שונים מאוד:</p>
<table><tr><th></th><th>Availability</th><th>Durability</th></tr>
<tr><td>S3 Standard (יעד תכנון)</td><td>99.99%</td><td>99.999999999% (11 nines)</td></tr>
<tr><td>איך נראה כשל</td><td>503, timeouts, לנסות שוב אחר כך</td><td>האובייקט נעלם לתמיד</td></tr>
<tr><td>איך מתאוששים</td><td>מחכים, failover</td><td>רק מעותק אחר: replica, גיבוי, version</td></tr></table>
<p>AZ שלם שנופל הוא אירוע availability ב-store של 3 AZs: המידע עדיין על הדיסקים בשניים האחרים. דיסק שמת, והעותק האחרון שלו מת לפני שה-re-replication הסתיים, זה אירוע durability. בדרך כלל מצטטים durability לכל אובייקט לשנה:</p>
<pre>P(lose a given object in a year) = 1 − durability
11 nines:  1 − 0.99999999999 = 1e-11</pre>
<p>ונקודת ההתחלה היא <strong>annual failure rate (AFR)</strong> של הדיסק. סטטיסטיקות שמתפרסמות מצי דיסקים גדולים נותנות ל-HDD בדרך כלל <strong>1-2% בשנה</strong>, עם הבדלים גדולים לפי דגם, גיל וטמפרטורה (וגם SSD לא מגיע לאפס). לתכנון, 2% זה מספר פסימי סביר.</p>`
      }
    },
    {
      h: { en: "Data dies inside the repair window", he: "מידע מת בתוך חלון התיקון" },
      body: {
        en: `<p>One copy dying is routine. Data is lost only when the <em>other</em> copies die before the system has rebuilt the missing one. So the number that matters is the chance a disk fails during the rebuild window T:</p>
<pre>p_window = AFR × T / 8,766 h
AFR 2%, T = 24 h:  0.02 × 24 / 8,766 = 5.48e-5</pre>
<p>Worked example, <strong>3 replicas, AFR 2%, 24 h rebuild</strong>. Some disk of the three fails (rate 3 × 0.02 per year), then one of the two survivors fails inside the window, then the last one fails before either rebuild completes:</p>
<pre>P(loss/yr) ≈ 3·AFR × (2·p_window) × p_window
           = 0.06 × 1.10e-4 × 5.48e-5
           ≈ 3.6e-10      →  ~9.4 nines per replica set

same math, different inputs:
  2 replicas, 24 h rebuild:      2·AFR × p          = 2.2e-6   (~5.7 nines)
  3 replicas, 72 h rebuild:                         = 3.2e-9   (~8.5 nines)
  3 replicas, 12 h rebuild:                         = 9.0e-11  (~10 nines)
  3 replicas,  1 h rebuild:                         = 6.3e-13  (~12 nines)</pre>
<p>With 3 copies the window appears <strong>squared</strong>: halving the rebuild time makes loss 4x rarer, cutting it from 24 h to 1 h is worth almost 3 nines. That is why distributed stores spread a dead disk's data over the whole cluster and rebuild it in parallel from hundreds of disks: a 12 TB disk at 100 MB/s takes ~33 h to refill alone, but 12 TB spread over 200 disks is minutes of work each. RAID 5/6 rebuilds onto one spare and read every surviving disk, which is the long, risky rebuild described in <a href="#/lesson/raid-levels-deep">RAID levels</a> (with its URE math).</p>
<blockquote>⚠️ Production tip: the model above is per replica set. A cluster with millions of objects scattered over many disk combinations has many replica sets, so "some object lost somewhere" is far more likely than "this object lost". Placement schemes that limit the number of distinct disk combinations (copysets, Ceph placement groups) trade a rarer loss event for a bigger one.</blockquote>`,
        he: `<p>עותק אחד שמת זה שגרה. מידע אובד רק כשה<em>עותקים האחרים</em> מתים לפני שהמערכת בנתה מחדש את החסר. אז המספר שחשוב הוא הסיכוי שדיסק ייפול בתוך חלון ה-rebuild, שנסמן T:</p>
<pre>p_window = AFR × T / 8,766 h
AFR 2%, T = 24 h:  0.02 × 24 / 8,766 = 5.48e-5</pre>
<p>דוגמה מחושבת, <strong>3 replicas, AFR של 2%, rebuild של 24 שעות</strong>. אחד משלושת הדיסקים נופל (קצב של <code>3 × 0.02</code> לשנה), אחר כך אחד משני השורדים נופל בתוך החלון, ואחר כך האחרון נופל לפני שאחד מה-rebuilds הסתיים:</p>
<pre>P(loss/yr) ≈ 3·AFR × (2·p_window) × p_window
           = 0.06 × 1.10e-4 × 5.48e-5
           ≈ 3.6e-10      →  ~9.4 nines per replica set

same math, different inputs:
  2 replicas, 24 h rebuild:      2·AFR × p          = 2.2e-6   (~5.7 nines)
  3 replicas, 72 h rebuild:                         = 3.2e-9   (~8.5 nines)
  3 replicas, 12 h rebuild:                         = 9.0e-11  (~10 nines)
  3 replicas,  1 h rebuild:                         = 6.3e-13  (~12 nines)</pre>
<p>עם 3 עותקים החלון מופיע <strong>בריבוע</strong>: חצי זמן rebuild זה פי 4 פחות אובדן, ולקצר מ-24 שעות לשעה אחת שווה כמעט 3 nines. בגלל זה stores מבוזרים מפזרים את המידע של דיסק מת על כל ה-cluster ובונים אותו מחדש במקביל ממאות דיסקים: דיסק של 12 TB ב-100 MB/s לוקח לבד בערך 33 שעות למילוי, אבל 12 TB שמפוזרים על 200 דיסקים הם כמה דקות עבודה לכל אחד. RAID 5/6 בונה מחדש על spare אחד וקורא כל דיסק ששרד, וזה ה-rebuild הארוך והמסוכן שמתואר ב-<a href="#/lesson/raid-levels-deep">רמות RAID</a> (עם חשבון ה-URE שלו).</p>
<blockquote>⚠️ טיפ לפרודקשן: המודל למעלה הוא לכל replica set. ב-cluster עם מיליוני אובייקטים שמפוזרים על הרבה צירופים של דיסקים יש הרבה replica sets, כך ש"אובייקט כלשהו אבד איפשהו" סביר הרבה יותר מ"האובייקט הזה אבד". שיטות placement שמגבילות את מספר הצירופים השונים של דיסקים (copysets, ה-placement groups של Ceph) מחליפות אירוע אובדן נדיר יותר באירוע גדול יותר.</blockquote>`
      }
    },
    {
      h: { en: "Erasure coding: k+m, overhead and repair traffic", he: "Erasure coding: k+m, overhead ותעבורת תיקון" },
      body: {
        en: `<p>Erasure coding cuts an object into <strong>k</strong> data fragments and adds <strong>m</strong> parity fragments; any k of the k+m rebuild the object. It survives m failures at a storage cost of (k+m)/k:</p>
<table><tr><th>Scheme</th><th>Raw per usable byte</th><th>Survives</th><th>Repair reads per lost fragment</th></tr>
<tr><td>3 replicas</td><td>3.0x</td><td>2 failures</td><td>1 copy (1x)</td></tr>
<tr><td>EC 4+2</td><td>1.5x</td><td>2 failures</td><td>4 fragments</td></tr>
<tr><td>EC 10+4</td><td>1.4x</td><td>4 failures</td><td>10 fragments</td></tr></table>
<p>Same model as before, but now loss needs 5 of 14 fragments dead inside the window:</p>
<pre>P(loss/yr) ≈ 14·AFR × (13·p) × (12·p) × (11·p) × (10·p)
EC 10+4, 24 h rebuild:  4.3e-14   (~13.4 nines)
EC 10+4, 72 h rebuild:  3.5e-12   (~11.5 nines)</pre>
<p>More nines at less than half the disks of 3x replication. The price is <strong>repair traffic</strong>: rebuilding one lost fragment means reading k fragments over the network. Lose a 12 TB disk in a 10+4 pool and the cluster reads ~120 TB to recreate 12 TB, versus 12 TB for replicas. That traffic competes with clients, which is why EC rebuilds are often slower (longer window) and why the 72 h line matters. EC also costs CPU and small-write latency (read-modify-write across k+m nodes), so the common split is replicas for block volumes and hot small objects, EC for large objects and backups (<a href="#/lesson/distributed-storage-ceph">Ceph and distributed storage</a> has the pool settings).</p>
<blockquote>💡 Real world: the failure domain matters as much as k+m. A 10+4 pool with <code>crush-failure-domain=host</code> needs at least 14 hosts (more to heal after one dies). Put two fragments on the same host and one host failure costs you two of your four spares.</blockquote>`,
        he: `<p>Erasure coding חותך אובייקט ל-<strong>k</strong> חלקי מידע ומוסיף <strong>m</strong> חלקי parity, וכל k מתוך <code>k+m</code> מספיקים כדי לשחזר את האובייקט. הוא שורד m כשלים בעלות נפח של <code>(k+m)/k</code>:</p>
<table><tr><th>שיטה</th><th>נפח גולמי לכל byte שמיש</th><th>שורד</th><th>קריאות לתיקון של חלק שאבד</th></tr>
<tr><td>3 replicas</td><td>3.0x</td><td>2 כשלים</td><td>עותק אחד (1x)</td></tr>
<tr><td>EC 4+2</td><td>1.5x</td><td>2 כשלים</td><td>4 חלקים</td></tr>
<tr><td>EC 10+4</td><td>1.4x</td><td>4 כשלים</td><td>10 חלקים</td></tr></table>
<p>אותו מודל כמו קודם, אבל עכשיו אובדן דורש ש-5 מתוך 14 חלקים ימותו בתוך החלון:</p>
<pre>P(loss/yr) ≈ 14·AFR × (13·p) × (12·p) × (11·p) × (10·p)
EC 10+4, 24 h rebuild:  4.3e-14   (~13.4 nines)
EC 10+4, 72 h rebuild:  3.5e-12   (~11.5 nines)</pre>
<p>יותר nines בפחות מחצי מהדיסקים של replication פי 3. המחיר הוא <strong>תעבורת תיקון</strong>: כדי לבנות מחדש חלק אחד שאבד צריך לקרוא k חלקים ברשת. מאבדים דיסק של 12 TB ב-pool של 10+4, וה-cluster קורא בערך 120 TB כדי לשחזר 12 TB, לעומת 12 TB עם replicas. התעבורה הזו מתחרה בלקוחות, ולכן rebuild של EC הוא לעתים קרובות איטי יותר (חלון ארוך יותר), ולכן השורה של 72 שעות חשובה. EC עולה גם ב-CPU וב-latency של כתיבות קטנות (read-modify-write על פני <code>k+m</code> nodes), אז החלוקה המקובלת היא replicas ל-block volumes ולאובייקטים קטנים וחמים, ו-EC לאובייקטים גדולים ולגיבויים (ההגדרות של ה-pools נמצאות ב-<a href="#/lesson/distributed-storage-ceph">Ceph ו-storage מבוזר</a>).</p>
<blockquote>💡 מהשטח: ה-failure domain חשוב כמו k+m. Pool של 10+4 עם <code>crush-failure-domain=host</code> צריך לפחות 14 hosts (ויותר כדי להתאושש אחרי שאחד מת). אם שני חלקים יושבים על אותו host, נפילה של host אחד לוקחת שניים מארבעת ה-spares שלך.</blockquote>`
      }
    },
    {
      h: { en: "Correlated failures eat the nines", he: "כשלים מתואמים אוכלים את ה-nines" },
      body: {
        en: `<p>Every number above assumes disks fail independently. They don't. Real loss events come from shared causes:</p>
<ul><li><strong>Same batch</strong>: drives bought together, same model and firmware, failing together at the same age.</li>
<li><strong>Same place</strong>: a rack, PDU, chassis or top-of-rack switch; a whole AZ in a flood or fire.</li>
<li><strong>Same software</strong>: a storage-node bug or a bad rollout that corrupts every replica, which replication then faithfully copies.</li>
<li><strong>Same operator</strong>: a wrong <code>rm</code>, a bad lifecycle rule, a script pointed at prod.</li></ul>
<p>Add one shared event per 5 years that kills two copies of a replica set together (same chassis, same bad firmware). Now loss only needs the third disk to fail inside the window:</p>
<pre>independent only:   3.6e-10              (~9.4 nines)
shared event:       0.2/yr × 5.48e-5 = 1.1e-5   (~5 nines)</pre>
<p>Four nines vanish, and it's the same lesson as in <a href="#/lesson/math-probability-for-ops">probability for on-call</a>: the shared term wins. Google's OSDI 2010 study of its storage fleet found exactly this: failures arrive in correlated bursts, and models that ignore correlation overestimate durability by orders of magnitude. The defense is separation, not more copies: spread copies across failure domains (hosts, racks, AZs), mix drive batches, roll out storage software zone by zone.</p>`,
        he: `<p>כל המספרים למעלה מניחים שדיסקים נופלים באופן בלתי תלוי. הם לא. אירועי אובדן אמיתיים מגיעים מסיבות משותפות:</p>
<ul><li><strong>אותה סדרה</strong>: דיסקים שנקנו יחד, אותו דגם ו-firmware, שנופלים יחד באותו גיל.</li>
<li><strong>אותו מקום</strong>: rack, PDU, chassis או top-of-rack switch, או AZ שלם בהצפה או בשריפה.</li>
<li><strong>אותה תוכנה</strong>: באג ב-storage node או rollout גרוע שמשחית כל replica, וה-replication מעתיק את זה בנאמנות.</li>
<li><strong>אותו operator</strong>: פקודת <code>rm</code> שגויה, lifecycle rule גרוע, script שמכוון ל-prod.</li></ul>
<p>נוסיף אירוע משותף אחד לכל 5 שנים שהורג שני עותקים של replica set ביחד (אותו chassis, אותו firmware גרוע). עכשיו אובדן דורש רק שהדיסק השלישי ייפול בתוך החלון:</p>
<pre>independent only:   3.6e-10              (~9.4 nines)
shared event:       0.2/yr × 5.48e-5 = 1.1e-5   (~5 nines)</pre>
<p>ארבעה nines נעלמו, וזה אותו לקח כמו ב-<a href="#/lesson/math-probability-for-ops">הסתברות ל-on-call</a>: האיבר המשותף מנצח. המחקר של Google מ-OSDI 2010 על צי ה-storage שלה מצא בדיוק את זה: כשלים מגיעים בגלים מתואמים, ומודלים שמתעלמים מהתלות מעריכים את ה-durability ביתר בכמה סדרי גודל. ההגנה היא הפרדה, לא עוד עותקים: לפזר עותקים בין failure domains (hosts, racks, AZs), לערבב סדרות של דיסקים, ולעשות rollout לתוכנת ה-storage zone אחרי zone.</p>`
      }
    },
    {
      h: { en: "What 11 nines means for you, and what it doesn't", he: "מה 11 nines אומר לך, ומה לא" },
      body: {
        en: `<p>Turn the per-object number into expected losses for your bucket:</p>
<pre>expected objects lost per year = objects × (1 − durability)
10,000,000 objects × 1e-11 = 1e-4 per year   →  one object every ~10,000 years
10 billion objects × 1e-11 = 0.1 per year    →  one object every ~10 years</pre>
<p>Two things to notice. First, 11 nines is a <strong>design target</strong> ("designed to provide" in the docs), not an SLA with credits; the S3 SLA covers availability. Second, it protects you from the <em>provider's</em> hardware, not from <em>you</em>. A <code>DeleteObject</code> from a buggy job, a lifecycle rule with the wrong prefix, or an attacker with your keys is a successful, durable, 11-nines delete.</p>
<p>The probability that matters for most teams is therefore not 1e-11; it is "how often does someone or something with write access delete or overwrite data by mistake", which is closer to once a year per large org. Covering that takes a different set of tools:</p>
<ul><li><strong>Versioning</strong>: a delete becomes a delete marker, an overwrite keeps the old version (cost: storage of old versions, so add a lifecycle rule that expires noncurrent versions after N days).</li>
<li><strong>Object Lock / WORM</strong>: retention that even admins can't shorten, the ransomware answer.</li>
<li><strong>Replication or backup to another account</strong>: different credentials, so one compromised identity can't reach both.</li></ul>
<p>The full strategy (3-2-1-1-0, restore drills) is in <a href="#/lesson/pr-backups-strategy">backup strategy</a>.</p>
<blockquote>💡 Real world: almost every "the cloud lost our data" post-mortem ends with the same root cause: an automated job or a human deleted it, and versioning was off. Spend the first hour on versioning plus lifecycle, not on comparing 11 nines with 12.</blockquote>`,
        he: `<p>נהפוך את המספר לאובייקט לאובדן צפוי ב-bucket שלך:</p>
<pre>expected objects lost per year = objects × (1 − durability)
10,000,000 objects × 1e-11 = 1e-4 per year   →  one object every ~10,000 years
10 billion objects × 1e-11 = 0.1 per year    →  one object every ~10 years</pre>
<p>שני דברים לשים לב אליהם. ראשית, 11 nines זה <strong>יעד תכנון</strong> (בתיעוד כתוב "designed to provide"), לא SLA עם זיכויים, וה-SLA של S3 מכסה availability. שנית, זה מגן עליך מהחומרה של <em>הספק</em>, לא <em>ממך</em>. קריאת <code>DeleteObject</code> מ-job עם באג, lifecycle rule עם prefix שגוי, או תוקף עם ה-keys שלך, הם מחיקה מוצלחת, durable, של 11 nines.</p>
<p>לכן ההסתברות שחשובה לרוב הצוותים היא לא 1e-11, אלא "כמה פעם מישהו או משהו עם הרשאת כתיבה מוחק או דורס מידע בטעות", וזה קרוב יותר לפעם בשנה בארגון גדול. כדי לכסות את זה צריך כלים אחרים:</p>
<ul><li><strong>Versioning</strong>: מחיקה הופכת ל-delete marker, ודריסה שומרת את הגרסה הקודמת (העלות: נפח של גרסאות ישנות, אז מוסיפים lifecycle rule שמוחק noncurrent versions אחרי N ימים).</li>
<li><strong>Object Lock / WORM</strong>: retention שאפילו admins לא יכולים לקצר, התשובה ל-ransomware.</li>
<li><strong>Replication או גיבוי ל-account אחר</strong>: credentials אחרים, כך שזהות אחת שנפרצה לא מגיעה לשניהם.</li></ul>
<p>האסטרטגיה המלאה (3-2-1-1-0, תרגולי שחזור) נמצאת ב-<a href="#/lesson/pr-backups-strategy">אסטרטגיית גיבוי</a>.</p>
<blockquote>💡 מהשטח: כמעט כל post-mortem של "הענן איבד לנו מידע" נגמר באותו root cause: job אוטומטי או בן אדם מחק את המידע, ו-versioning היה כבוי. תשקיע את השעה הראשונה ב-versioning וב-lifecycle, לא בהשוואה בין 11 nines ל-12.</blockquote>`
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
  analogy: {
    en: "A crowd locked out of a stadium gate. If everyone is told \"come back in exactly 1 minute\", the gate is crushed again at minute one. If everyone draws a random number between 0 and 60 seconds, people trickle in. The ticket counter inside lets a few people per second through, plus a small group that has been waiting (the burst). And the whole evening has a fixed end time: there is no point re-queuing if the match ends before you reach the front.",
    he: "קהל שננעל מחוץ לשער של אצטדיון. אם אומרים לכולם \"תחזרו בדיוק בעוד דקה\", השער נמחץ שוב אחרי דקה. אם כל אחד מגריל מספר בין 0 ל-60 שניות, אנשים מגיעים בטפטוף. הקופה בפנים מכניסה כמה אנשים בשנייה, ועוד קבוצה קטנה שחיכתה (ה-burst). ולכל הערב יש שעת סיום קבועה: אין טעם לחזור לתור אם המשחק נגמר לפני שתגיע לראש התור."
  },
  sections: [
    {
      h: { en: "Exponential backoff is a geometric sum", he: "Exponential backoff הוא סכום הנדסי" },
      body: {
        en: `<pre>delay(attempt) = min(cap, base × 2^attempt)
total wait (n retries, below the cap) = base × (2^n − 1)</pre>
<p>With base 100 ms and cap 2 s:</p>
<pre>attempt:   0     1     2     3     4      5
delay:   100   200   400   800   1600   2000 (capped)

5 retries:  100 + 200 + 400 + 800 + 1600 = 3,100 ms = 100 × (2^5 − 1)
6 retries:  3,100 + 2,000                = 5,100 ms</pre>
<p>Two practical facts fall out. Each retry waits about as long as all the previous ones combined, so the last retry is most of the bill. And once you hit the cap, the sum grows linearly: 10 retries at a 2 s cap wait 3.1 + 5 × 2 = 13.1 s. Before you set <code>maxAttempts</code>, add up the delays and ask if anyone is still waiting for the answer.</p>
<p>Doubling the base doubles every term, so base 200 ms gives 6.2 s for 5 retries. Most libraries name the knobs <code>initialBackoff</code>, <code>maxBackoff</code> and <code>multiplier</code>; with a multiplier of 1.5 the sum is <code>base × (1.5^n − 1) / 0.5</code>.</p>`,
        he: `<pre>delay(attempt) = min(cap, base × 2^attempt)
total wait (n retries, below the cap) = base × (2^n − 1)</pre>
<p>עם base של 100 ms ו-cap של 2 שניות:</p>
<pre>attempt:   0     1     2     3     4      5
delay:   100   200   400   800   1600   2000 (capped)

5 retries:  100 + 200 + 400 + 800 + 1600 = 3,100 ms = 100 × (2^5 − 1)
6 retries:  3,100 + 2,000                = 5,100 ms</pre>
<p>יוצאות מזה שתי עובדות מעשיות. כל retry מחכה בערך כמו כל הקודמים ביחד, אז ה-retry האחרון הוא רוב החשבון. וברגע שמגיעים ל-cap, הסכום גדל באופן ליניארי: 10 retries עם cap של 2 שניות מחכים <code>3.1 + 5 × 2 = 13.1 s</code>. לפני שאתה קובע <code>maxAttempts</code>, תחבר את ההשהיות ותשאל אם מישהו עדיין מחכה לתשובה.</p>
<p>הכפלה של ה-base מכפילה כל איבר, אז base של 200 ms נותן 6.2 שניות ל-5 retries. ברוב הספריות הכפתורים נקראים <code>initialBackoff</code>, <code>maxBackoff</code> ו-<code>multiplier</code>, ועם multiplier של 1.5 הסכום הוא <code>base × (1.5^n − 1) / 0.5</code>.</p>`
      }
    },
    {
      h: { en: "Full jitter: half the wait, a fraction of the peak", he: "Full jitter: חצי המתנה, ושבריר מה-peak" },
      body: {
        en: `<p>Without jitter, every client that failed together retries together. Full jitter draws the delay uniformly between 0 and the backoff value:</p>
<pre>sleep = random(0, min(cap, base × 2^attempt))
E[sleep] = min(cap, base × 2^attempt) / 2</pre>
<p>Expected wait halves: the 5-retry example drops from 3.1 s to about 1.55 s on average. And the herd spreads out. 1,000 clients fail at the same instant (a DB failover):</p>
<pre>no jitter, attempt 0:   all 1,000 retry at t = 100 ms           → 1,000 in one ms
full jitter, attempt 0: spread over 0..100 ms  → avg 10 per ms   (simulated max ~21)
full jitter, attempt 3: spread over 0..800 ms  → avg 1.25 per ms (simulated max ~6)</pre>
<p>The peak falls by roughly the window divided by the time a request takes to serve, which is what lets a recovering dependency actually recover instead of being knocked over by synchronized waves. The AWS Builders' Library compares the variants (full, equal, decorrelated); full jitter is the simple default. The retry-everywhere amplification math (3 tries × 4 layers) lives in <a href="#/lesson/math-probability-for-ops">probability for on-call</a>, and the metastable failure it causes in <a href="#/lesson/staff-overload-metastable">overload and metastable failures</a>.</p>`,
        he: `<p>בלי jitter, כל הלקוחות שנכשלו ביחד עושים retry ביחד. Full jitter מגריל את ההשהיה באופן אחיד בין 0 לערך ה-backoff:</p>
<pre>sleep = random(0, min(cap, base × 2^attempt))
E[sleep] = min(cap, base × 2^attempt) / 2</pre>
<p>ההמתנה הצפויה יורדת בחצי: הדוגמה של 5 retries יורדת מ-3.1 שניות לבערך 1.55 בממוצע. והעדר מתפזר. 1,000 לקוחות נכשלים באותו רגע (failover של DB):</p>
<pre>no jitter, attempt 0:   all 1,000 retry at t = 100 ms           → 1,000 in one ms
full jitter, attempt 0: spread over 0..100 ms  → avg 10 per ms   (simulated max ~21)
full jitter, attempt 3: spread over 0..800 ms  → avg 1.25 per ms (simulated max ~6)</pre>
<p>ה-peak יורד בערך פי גודל החלון חלקי הזמן שלוקח לשרת בקשה, וזה מה שמאפשר ל-dependency שמתאושש באמת להתאושש במקום להיות מופל שוב בגלים מסונכרנים. ה-AWS Builders' Library משווה בין הגרסאות (full, equal, decorrelated), ו-full jitter הוא ברירת המחדל הפשוטה. החשבון של amplification כשעושים retry בכל שכבה (3 ניסיונות בכל אחת מ-4 שכבות) נמצא ב-<a href="#/lesson/math-probability-for-ops">הסתברות ל-on-call</a>, וה-metastable failure שהוא גורם נמצא ב-<a href="#/lesson/staff-overload-metastable">עומס יתר ו-metastable failures</a>.</p>`
      }
    },
    {
      h: { en: "Retry budgets: a ratio, not a count", he: "Retry budget: יחס, לא מספר" },
      body: {
        en: `<p>A per-request limit ("up to 3 attempts") says nothing about total load: when the dependency is fully down, every request takes all 3 and load triples. A <strong>retry budget</strong> caps retries as a share of traffic, so the worst case is fixed:</p>
<pre>max load = requests × (1 + budget)
budget 10%:  10,000 rps → at most 11,000 rps on the dependency, however bad it gets</pre>
<p>gRPC's retry throttling is a neat example of the arithmetic. Each client keeps a token count starting at <code>maxTokens</code>; a failed call subtracts 1, a successful one adds <code>tokenRatio</code>, and retries stop while the count is below half of <code>maxTokens</code>. Find the failure rate f where the count stops moving:</p>
<pre>drift per call = (1 − f) × tokenRatio − f = 0
f = tokenRatio / (1 + tokenRatio)
tokenRatio 0.1:  f = 0.1 / 1.1 ≈ 9.1%</pre>
<p>Below ~9% failures, the bucket refills and retries flow; above it, the bucket drains and retries switch off within a few failures, exactly when the dependency needs relief. Envoy does the same with <code>retry_budget.budget_percent</code> (retries as a percentage of active requests) plus a small <code>min_retry_concurrency</code> floor for low traffic.</p>`,
        he: `<p>מגבלה לכל בקשה ("עד 3 ניסיונות") לא אומרת כלום על העומס הכולל: כשה-dependency למטה לגמרי, כל בקשה לוקחת את כל ה-3 והעומס משתלש. <strong>Retry budget</strong> מגביל את ה-retries כחלק מהתנועה, כך שהמקרה הגרוע קבוע:</p>
<pre>max load = requests × (1 + budget)
budget 10%:  10,000 rps → at most 11,000 rps on the dependency, however bad it gets</pre>
<p>ה-retry throttling של gRPC הוא דוגמה יפה לחשבון. כל לקוח מחזיק מונה tokens שמתחיל ב-<code>maxTokens</code>, קריאה שנכשלה מורידה 1, קריאה שהצליחה מוסיפה <code>tokenRatio</code>, וה-retries נעצרים כל עוד המונה מתחת לחצי מ-<code>maxTokens</code>. נמצא את קצב הכשלים f שבו המונה מפסיק לזוז:</p>
<pre>drift per call = (1 − f) × tokenRatio − f = 0
f = tokenRatio / (1 + tokenRatio)
tokenRatio 0.1:  f = 0.1 / 1.1 ≈ 9.1%</pre>
<p>מתחת לבערך 9% כשלים, ה-bucket מתמלא וה-retries זורמים. מעל זה, ה-bucket מתרוקן וה-retries נכבים אחרי כמה כשלים, בדיוק כשה-dependency צריך הקלה. Envoy עושה אותו דבר עם <code>retry_budget.budget_percent</code> (retries כאחוז מהבקשות הפעילות), ועוד רצפה קטנה של <code>min_retry_concurrency</code> לתנועה נמוכה.</p>`
      }
    },
    {
      h: { en: "Deadline budgets down a call chain", he: "תקציב deadline לאורך שרשרת קריאות" },
      body: {
        en: `<p>The user waits a fixed time. Every hop must finish inside what its caller still has, minus its own work:</p>
<pre>client 2.0 s → gateway 1.8 s → service 1.5 s → DB call 500 ms

rule per hop:   timeout(hop) ≤ timeout(caller) − own work − network margin
retries:        attempts × per-try timeout + Σ backoff ≤ time left</pre>
<p>Check the service: it has 1.5 s and spends ~200 ms on its own work, so 1.3 s is left for the DB.</p>
<pre>2 tries × 500 ms + 100 ms backoff          = 1.1 s   ≤ 1.3 s  ✓
3 tries × 500 ms + 100 + 200 ms backoff     = 1.8 s   > 1.3 s  ✗ (3rd try answers nobody)
3 tries × 200 ms + 50 + 100 ms backoff      = 0.75 s  ≤ 1.3 s  ✓ (shorter per-try timeout)</pre>
<p>If you want more tries, shrink the per-try timeout, not the deadline. Better still, <strong>propagate the deadline</strong> instead of hard-coding each hop: gRPC sends the remaining time with the call (<code>grpc-timeout</code>), so a service that receives 300 ms left won't start a 500 ms query, and work for a caller that already gave up gets cancelled. The general rule "outer timeouts longer than inner ones" is in <a href="#/lesson/arch-resilience">resilience patterns</a>; here is how to size them.</p>
<blockquote>⚠️ Production tip: load balancers and proxies have timeouts too (idle timeouts, upstream timeouts, often 60 s by default). A 2 s client deadline behind a gateway that retries a 30 s upstream timeout means the backend keeps working for a client gone 28 s ago.</blockquote>`,
        he: `<p>המשתמש מחכה זמן קבוע. כל hop חייב לסיים בתוך מה שנשאר למי שקרא לו, פחות העבודה שלו עצמו:</p>
<pre>client 2.0 s → gateway 1.8 s → service 1.5 s → DB call 500 ms

rule per hop:   timeout(hop) ≤ timeout(caller) − own work − network margin
retries:        attempts × per-try timeout + Σ backoff ≤ time left</pre>
<p>בשפה פשוטה: client של 2 שניות ← gateway של 1.8 ← service של 1.5 ← קריאה ל-DB של 500 ms. נבדוק את ה-service: יש לו 1.5 שניות והוא מבזבז בערך 200 ms על העבודה שלו, אז נשארות 1.3 שניות ל-DB.</p>
<pre>2 tries × 500 ms + 100 ms backoff          = 1.1 s   ≤ 1.3 s  ✓
3 tries × 500 ms + 100 + 200 ms backoff     = 1.8 s   > 1.3 s  ✗ (3rd try answers nobody)
3 tries × 200 ms + 50 + 100 ms backoff      = 0.75 s  ≤ 1.3 s  ✓ (shorter per-try timeout)</pre>
<p>אם אתה רוצה יותר ניסיונות, תקצר את ה-timeout לכל ניסיון, לא את ה-deadline. ועדיף <strong>להעביר את ה-deadline הלאה</strong> במקום לקבע אותו בכל hop: gRPC שולח עם הקריאה את הזמן שנשאר (<code>grpc-timeout</code>), כך ש-service שמקבל 300 ms לא יתחיל query של 500 ms, ועבודה בשביל caller שכבר ויתר מבוטלת. הכלל הכללי, ש-timeouts חיצוניים ארוכים מהפנימיים, נמצא ב-<a href="#/lesson/arch-resilience">תבניות resilience</a>, וכאן רואים איך קובעים את הגדלים.</p>
<blockquote>⚠️ טיפ לפרודקשן: גם ל-load balancers ול-proxies יש timeouts (idle timeouts, upstream timeouts, הרבה פעמים 60 שניות כברירת מחדל). Deadline של 2 שניות בצד הלקוח, מאחורי gateway שעושה retry על upstream timeout של 30 שניות, אומר שה-backend ממשיך לעבוד בשביל לקוח שהלך לפני 28 שניות.</blockquote>`
      }
    },
    {
      h: { en: "Setting a timeout from percentiles", he: "לקבוע timeout מ-percentiles" },
      body: {
        en: `<p>A timeout is a bet on how often a healthy call is slower than X. Put it at a percentile and you know the answer: a timeout at p99 kills 1% of <em>healthy</em> calls (and if you retry them, adds 1% load all the time); at p50 it kills half. A practical starting point:</p>
<pre>timeout = measured p99.9 × 1.5   (rounded up)
p99.9 = 280 ms  →  420 ms  →  set 450 ms
false timeouts on healthy traffic ≤ 0.1%</pre>
<pre>histogram_quantile(0.999,
  sum by (le) (rate(http_client_request_duration_seconds_bucket{upstream="orders-db"}[1h])))</pre>
<p>Measure it from the <strong>client side</strong> over a busy period (include the daily peak, GC pauses, cold caches), not from the server's own histogram, which misses connection setup and queueing. Check the bucket boundaries too: if the histogram's last buckets are 250 ms and 500 ms, "p99.9 = 280 ms" is an interpolation inside that bucket (see <a href="#/lesson/math-statistics-for-metrics">statistics for metrics</a>). Re-measure when the dependency changes; a timeout set two years ago against a smaller table is how healthy-but-slower queries start failing.</p>`,
        he: `<p>Timeout הוא הימור על כמה פעמים קריאה בריאה איטית מ-X. אם שמים אותו על percentile, יודעים את התשובה: timeout על p99 הורג 1% מהקריאות <em>הבריאות</em> (ואם עושים להן retry, מוסיף 1% עומס כל הזמן), ועל p50 הוא הורג חצי. נקודת התחלה מעשית:</p>
<pre>timeout = measured p99.9 × 1.5   (rounded up)
p99.9 = 280 ms  →  420 ms  →  set 450 ms
false timeouts on healthy traffic ≤ 0.1%</pre>
<pre>histogram_quantile(0.999,
  sum by (le) (rate(http_client_request_duration_seconds_bucket{upstream="orders-db"}[1h])))</pre>
<p>תמדוד את זה <strong>מצד הלקוח</strong> לאורך תקופה עמוסה (כולל ה-peak היומי, עצירות GC ו-caches קרים), לא מה-histogram של השרת עצמו, שמפספס הקמת חיבור והמתנה בתור. תבדוק גם את גבולות ה-buckets: אם ה-buckets האחרונים הם 250 ms ו-500 ms, אז "p99.9 = 280 ms" הוא אינטרפולציה בתוך ה-bucket (ראה <a href="#/lesson/math-statistics-for-metrics">סטטיסטיקה ל-metrics</a>). תמדוד מחדש כשה-dependency משתנה, כי timeout שנקבע לפני שנתיים מול טבלה קטנה יותר הוא בדיוק איך queries בריאים אבל איטיים יותר מתחילים להיכשל.</p>`
      }
    },
    {
      h: { en: "Token bucket math, window error and the 429 loop", he: "החשבון של token bucket, שגיאת החלון ולולאת ה-429" },
      body: {
        en: `<p>A token bucket with refill rate <strong>r</strong> and capacity <strong>b</strong> admits at most:</p>
<pre>max admitted in any window T = b + r × T
r = 100/s, b = 200:  in 10 s → 200 + 1,000 = 1,200;  long run → 100/s</pre>
<p>Choose b from the burst you must absorb. If a client legitimately sends at peak rate P for d seconds (a page load, a batch job start), the bucket must cover the gap between P and r:</p>
<pre>b ≥ (P − r) × d
P = 400/s for 1 s, r = 100/s:  b ≥ 300 × 1 = 300</pre>
<p>A <strong>leaky bucket</strong> (NGINX <code>limit_req</code> without <code>nodelay</code>) queues the burst instead of passing it, so it adds latency: a queue of q at drain rate r waits up to q / r (50 queued at 10 r/s = 5 s). A <strong>sliding window counter</strong> estimates the last window from two fixed windows and is nearly exact on smooth traffic; its error comes from bursts at the edge of the previous window and in a worst case can admit close to 2x the limit. The algorithms themselves are compared in <a href="#/lesson/pr-rate-limiters">rate limiters</a>.</p>
<p><strong>Per-client vs global</strong>: 1,000 clients × 10 r/s each allows 10,000 r/s, but if the backend holds 3,000 r/s you also need a global limit (or load shedding). A limit enforced locally on N gateway nodes is <code>global / N</code> per node and drifts when the load balancer is uneven.</p>
<p>Close the loop with <strong>429 + Retry-After</strong>, and make clients honor it with jitter: 10,000 clients that all get <code>Retry-After: 30</code> and come back at exactly t + 30 s are a scheduled thundering herd. Wait <code>Retry-After + random(0, 0.25 × Retry-After)</code>, and count the wait against your deadline.</p>`,
        he: `<p>Token bucket עם קצב מילוי <strong>r</strong> וקיבולת <strong>b</strong> מכניס לכל היותר:</p>
<pre>max admitted in any window T = b + r × T
r = 100/s, b = 200:  in 10 s → 200 + 1,000 = 1,200;  long run → 100/s</pre>
<p>את b בוחרים לפי ה-burst שאתה חייב לספוג. אם לקוח שולח באופן לגיטימי בקצב peak שנסמן P במשך d שניות (טעינת עמוד, התחלה של batch job), ה-bucket צריך לכסות את הפער בין P ל-r:</p>
<pre>b ≥ (P − r) × d
P = 400/s for 1 s, r = 100/s:  b ≥ 300 × 1 = 300</pre>
<p><strong>Leaky bucket</strong> (ה-<code>limit_req</code> של NGINX בלי <code>nodelay</code>) מכניס את ה-burst לתור במקום להעביר אותו, ולכן מוסיף latency: תור של q בקצב ריקון r מחכה עד <code>q / r</code> (50 בתור ב-10 בקשות לשנייה זה 5 שניות). <strong>Sliding window counter</strong> מעריך את החלון האחרון משני חלונות קבועים, והוא כמעט מדויק על תנועה חלקה. השגיאה שלו נובעת מ-bursts בקצה של החלון הקודם, ובמקרה הכי גרוע הוא יכול להכניס קרוב לפי 2 מהמגבלה. השוואת האלגוריתמים עצמם נמצאת ב-<a href="#/lesson/pr-rate-limiters">rate limiters</a>.</p>
<p><strong>לכל לקוח מול גלובלי</strong>: 1,000 לקוחות של 10 בקשות לשנייה כל אחד מאפשרים 10,000 בקשות לשנייה, אבל אם ה-backend מחזיק 3,000 צריך גם מגבלה גלובלית (או load shedding). מגבלה שנאכפת מקומית על N nodes של gateway היא <code>global / N</code> לכל node, והיא זזה כשה-load balancer לא מאוזן.</p>
<p>סוגרים את הלולאה עם <strong>429 + Retry-After</strong>, ודואגים שהלקוחות יכבדו אותו עם jitter: 10,000 לקוחות שכולם מקבלים <code>Retry-After: 30</code> וחוזרים בדיוק אחרי 30 שניות הם thundering herd מתוזמן. תחכה <code>Retry-After + random(0, 0.25 × Retry-After)</code>, ותספור את ההמתנה הזו מול ה-deadline שלך.</p>`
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
