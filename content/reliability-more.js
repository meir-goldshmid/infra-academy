window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };

/* =========================================================
   Track: reliability (more) + observability
   DR drills, certificate operations, incident comms,
   dependency analysis / SPOFs, profiling & synthetics
   ========================================================= */

INFRA.lessons.push({
  id: "rel-dr-drills",
  track: "reliability",
  order: 30,
  icon: "🧯",
  level: 3,
  minutes: 16,
  title: { en: "DR Drills & Game Days", he: "DR Drills ו-Game Days – לתרגל את היום הגרוע" },
  tldr: {
    en: "A DR plan you have never executed is a hypothesis, not a plan: drills turn RPO/RTO from slideware into measured numbers and surface the missing IAM role, the exhausted quota and the hardcoded endpoint before a real disaster does.",
    he: "תוכנית DR שאף פעם לא הרצת היא השערה, לא תוכנית: drill-ים הופכים את ה-RPO/RTO משקף במצגת למספר מדוד, ומוציאים לאור את ה-IAM role החסר, ה-quota שנגמרה וה-endpoint הקשיח לפני שאסון אמיתי עושה את זה."
  },
  intro: {
    en: `<p>An auditor asks how long it would take you to move checkout to another region. "Thirty minutes," you say, because that's the number in the DR document. "And when did you last do it?" The room goes quiet. The document was written two years ago, and nobody has ever run it.</p>
<p>Until you've executed it, a DR plan is a guess, and so are its RTO (how long you may be down) and RPO (how much data you may lose). A drill replaces the guess with a measurement. In this lesson we'll plan one, run a region failover step by step, measure both numbers, and go over the surprises that drills almost always uncover. By the end you'll be able to write a one-page drill plan and a report that answers the auditor.</p>`,
    he: `<p>מבקר שואל כמה זמן ייקח לכם להעביר את ה-checkout ל-region אחר. "שלושים דקות," אתה עונה, כי זה המספר במסמך ה-DR. "ומתי עשיתם את זה בפעם האחרונה?" שקט בחדר. המסמך נכתב לפני שנתיים, ואף אחד מעולם לא הריץ אותו.</p>
<p>עד שמבצעים אותה, תוכנית DR היא ניחוש, וכך גם ה-RTO שלה (כמה זמן מותר להיות למטה) וה-RPO (כמה מידע מותר לאבד). drill מחליף את הניחוש במדידה. בשיעור הזה נתכנן אחד, נריץ region failover צעד אחר צעד, נמדוד את שני המספרים, ונעבור על ההפתעות ש-drill-ים חושפים כמעט תמיד. בסוף תדע לכתוב תוכנית drill בעמוד אחד, ודו"ח שעונה למבקר.</p>`
  },
  analogy: {
    en: "A fire drill in an office building. Everyone 'knows' where the stairs are, until the drill reveals the emergency door is locked, the assembly point is a construction site and nobody knows who counts heads. Nobody blames the people; you fix the door. The drill is cheap; discovering the locked door during a real fire is not.",
    he: "תרגיל כיבוי אש בבניין משרדים. כולם 'יודעים' איפה המדרגות, עד שהתרגיל מגלה שדלת החירום נעולה, נקודת הכינוס היא אתר בנייה ואף אחד לא יודע מי סופר את האנשים. לא מאשימים אף אחד; מתקנים את הדלת. התרגיל זול; לגלות את הדלת הנעולה בשריפה אמיתית — לא."
  },
  sections: [
    {
      h: { en: "Write it down like an experiment", he: "כותבים את זה כמו ניסוי" },
      body: {
        en: `<p>A drill is an experiment, so plan it like one: what you believe, how you'll measure it, and when you'll stop. One page is enough. Get it reviewed a week before.</p>
<table><tr><th>Field</th><th>Example</th></tr>
<tr><td>Scope</td><td>checkout + payments + their Aurora cluster, eu-west-1 → eu-central-1. Out of scope: analytics, internal tools.</td></tr>
<tr><td>Hypothesis</td><td>"We can serve checkout from eu-central-1 within RTO 30 min with RPO ≤ 5 s, using only the runbook."</td></tr>
<tr><td>Success metrics</td><td>RTO measured from T0 (declare) to SLO-good traffic in DR; RPO from heartbeat table; # runbook deviations.</td></tr>
<tr><td>Abort criteria</td><td>checkout success rate &lt; 97% for 5 min, or p99 &gt; 2 s for 10 min, or any data integrity alarm → roll back immediately.</td></tr>
<tr><td>Roles</td><td>Drill lead (IC), operator(s), scribe with timestamps, observer from another team, comms owner.</td></tr>
<tr><td>Comms</td><td>Announce in #eng + status page "scheduled maintenance" for customer-visible drills; tell support; tell the cloud TAM for big ones.</td></tr>
<tr><td>Rollback plan</td><td>Tested fail-back path. If you can't fail back, it's not a drill, it's a migration.</td></tr></table>
<p>The abort criteria are what makes it safe to try this at all. They are numbers agreed in a calm meeting, so nobody has to argue about them while customers are failing to pay.</p>
<p>During the drill there is one golden rule: <strong>operators follow only the written runbook</strong>. Every time someone says "oh, you also need to...", the scribe writes a finding. That kind of tribal knowledge is exactly what you won't have in a real disaster at 03:00.</p>
<blockquote>⚠️ Production tip: pick an operator who did <em>not</em> write the runbook, ideally the newest person on the rotation. If they can do it, the runbook works.</blockquote>
<p>The page is approved. What happens on the day itself?</p>`,
        he: `<p>Drill הוא ניסוי, ולכן מתכננים אותו כמו ניסוי: מה אתה מאמין שיקרה, איך תמדוד, ומתי תעצור. עמוד אחד מספיק. העבר אותו review שבוע לפני.</p>
<table><tr><th>שדה</th><th>דוגמה</th></tr>
<tr><td>Scope</td><td>checkout ו-payments עם ה-Aurora cluster שלהם, מ-eu-west-1 ל-eu-central-1. מחוץ ל-scope: analytics, כלים פנימיים.</td></tr>
<tr><td>השערה</td><td>"אנחנו יכולים להגיש checkout מ-eu-central-1 תוך RTO של 30 דקות עם RPO של עד 5 שניות, רק לפי ה-runbook."</td></tr>
<tr><td>מדדי הצלחה</td><td>RTO נמדד מ-T0 (הכרזה) ועד traffic תקין לפי ה-SLO ב-DR; RPO מטבלת heartbeat; מספר הסטיות מה-runbook.</td></tr>
<tr><td>תנאי עצירה</td><td>success rate של checkout מתחת ל-97% במשך 5 דקות, או p99 מעל 2 שניות במשך 10 דקות, או כל alarm של שלמות נתונים — חוזרים אחורה מיד.</td></tr>
<tr><td>תפקידים</td><td>מוביל ה-drill (IC), operators, scribe שרושם זמנים, observer מצוות אחר, אחראי תקשורת.</td></tr>
<tr><td>תקשורת</td><td>הודעה ב-#eng ו-"scheduled maintenance" ב-status page כשהלקוחות עלולים להרגיש; עדכון ל-support; ל-drill-ים גדולים גם ל-TAM של ספק הענן.</td></tr>
<tr><td>תוכנית חזרה</td><td>מסלול fail-back שנבדק. אם אי אפשר לחזור, זה לא drill — זו מיגרציה.</td></tr></table>
<p>תנאי העצירה הם מה שהופך את הניסיון לבטוח. אלה מספרים שסוכמו בישיבה רגועה, כדי שאף אחד לא יצטרך להתווכח עליהם בזמן שלקוחות לא מצליחים לשלם.</p>
<p>בזמן ה-drill יש חוק זהב אחד: <strong>ה-operators עובדים רק לפי ה-runbook הכתוב</strong>. בכל פעם שמישהו אומר "אה, צריך גם...", ה-scribe רושם finding. ידע שבטי כזה הוא בדיוק מה שלא יהיה לך באסון אמיתי ב-03:00.</p>
<blockquote>⚠️ טיפ לפרודקשן: בחר operator שלא כתב את ה-runbook, ועדיף האדם הכי חדש ברוטציה. אם הוא מצליח, ה-runbook עובד.</blockquote>
<p>העמוד אושר. מה קורה ביום עצמו?</p>`
      }
    },
    {
      h: { en: "The day itself: failing over a region", he: "היום עצמו: failover ל-region שלם" },
      body: {
        en: `<p>This is a typical warm-standby drill on AWS. On GCP and Azure the shape is the same and the CLI is different.</p>
<ol>
<li><strong>T-60 min: pre-checks.</strong> The DR replication lag is healthy, DR capacity and quotas are OK, on-call and the DB owner are present, and the abort dashboard is open.</li>
<li><strong>T0: declare.</strong> The scribe writes the timestamp. RTO starts here, not when the first command runs.</li>
<li><strong>Freeze writes in the primary</strong> (feature flag / maintenance mode). In a planned drill this lets you measure a clean RPO.</li>
<li><strong>Promote the database.</strong> A planned drill uses a switchover, with no data loss. To simulate a real disaster, use a failover with data loss allowed.</li>
<li><strong>Scale the DR compute</strong> from pilot size to production size. This is where quotas bite.</li>
<li><strong>Shift traffic</strong> with DNS weights, Route 53 ARC routing control, or a backend change in the global LB.</li>
<li><strong>Verify</strong> with synthetic checks and SLIs of real traffic. "The pods are Running" is not verification.</li>
<li><strong>Soak</strong> for 30-60 min in DR. This catches problems with cron jobs, batch, cache warmup, certs and secrets.</li>
<li><strong>Fail back</strong> with the same discipline. It's often harder than the failover, because the old primary must resync.</li>
</ol>
<p>In commands, the database and traffic steps look like this. Compare the first two: apart from the verb, the difference is <code>--allow-data-loss</code>, and it's a decision for a person, not for a script:</p>
<pre># Aurora Global Database
# planned drill: no data loss, waits for replicas to catch up
aws rds switchover-global-cluster \\
  --global-cluster-identifier shop-global \\
  --target-db-cluster-identifier arn:aws:rds:eu-central-1:111122223333:cluster:shop-dr

# simulating a real regional loss: accept the replication lag as data loss
aws rds failover-global-cluster \\
  --global-cluster-identifier shop-global \\
  --target-db-cluster-identifier arn:aws:rds:eu-central-1:111122223333:cluster:shop-dr \\
  --allow-data-loss

# flip traffic with Route 53 Application Recovery Controller
aws route53-recovery-cluster update-routing-control-state \\
  --routing-control-arn arn:aws:route53-recovery-control::111122223333:controlpanel/abc/routingcontrol/eu-west-1 \\
  --routing-control-state Off --endpoint-url https://&lt;cluster-endpoint&gt;/v1 --region eu-central-1</pre>
<p>Look at the <code>--region</code> in the last command too. It talks to the healthy region, because you can't count on the failed one to help you leave it.</p>
<blockquote>💡 Real world: Route 53 ARC's data plane is spread over five regional endpoints precisely so you can flip traffic while the Route 53 control plane (homed in us-east-1) is impaired. Keep the cluster endpoints in the runbook, because you won't be able to look them up in a console that's down.</blockquote>
<p>The traffic has moved and the shop works. Did you meet the thirty minutes?</p>`,
        he: `<p>זה drill טיפוסי של warm standby ב-AWS. ב-GCP וב-Azure המבנה זהה וה-CLI אחר.</p>
<ol>
<li><strong>T-60 דקות: בדיקות מקדימות.</strong> ה-replication lag ל-DR תקין, ה-capacity וה-quotas ב-DR בסדר, ה-on-call ובעל ה-DB זמינים, ו-dashboard העצירה פתוח.</li>
<li><strong>T0: הכרזה.</strong> ה-scribe רושם את השעה. ה-RTO מתחיל כאן, לא בפקודה הראשונה.</li>
<li><strong>הקפאת כתיבות ב-primary</strong> (feature flag או maintenance mode). ב-drill מתוכנן זה מאפשר למדוד RPO נקי.</li>
<li><strong>Promote ל-DB.</strong> ב-drill מתוכנן עושים switchover, בלי איבוד מידע. כדי לדמות אסון אמיתי עושים failover עם איבוד מידע מותר.</li>
<li><strong>Scale ל-compute ב-DR</strong> מגודל pilot לגודל production. פה ה-quotas נושכים.</li>
<li><strong>העברת traffic</strong> עם משקלי DNS, routing control של Route 53 ARC, או שינוי backend ב-global LB.</li>
<li><strong>אימות</strong> עם synthetic checks ו-SLI-ים של traffic אמיתי. "ה-Pods ב-Running" זה לא אימות.</li>
<li><strong>Soak</strong> של 30-60 דקות ב-DR. ככה תופסים בעיות ב-cron jobs, ב-batch, בחימום cache, ב-certs וב-secrets.</li>
<li><strong>Fail back</strong> באותה משמעת. לרוב זה קשה יותר מה-failover, כי ה-primary הישן צריך להסתנכרן מחדש.</li>
</ol>
<p>כך נראים בפקודות השלבים של ה-DB ושל ה-traffic. השווה בין השתיים הראשונות: ההבדל המרכזי הוא <code>--allow-data-loss</code>, וזאת החלטה של אדם, לא של סקריפט:</p>
<pre># Aurora Global Database
# planned drill: no data loss, waits for replicas to catch up
aws rds switchover-global-cluster \\
  --global-cluster-identifier shop-global \\
  --target-db-cluster-identifier arn:aws:rds:eu-central-1:111122223333:cluster:shop-dr

# simulating a real regional loss: accept the replication lag as data loss
aws rds failover-global-cluster \\
  --global-cluster-identifier shop-global \\
  --target-db-cluster-identifier arn:aws:rds:eu-central-1:111122223333:cluster:shop-dr \\
  --allow-data-loss

# flip traffic with Route 53 Application Recovery Controller
aws route53-recovery-cluster update-routing-control-state \\
  --routing-control-arn arn:aws:route53-recovery-control::111122223333:controlpanel/abc/routingcontrol/eu-west-1 \\
  --routing-control-state Off --endpoint-url https://&lt;cluster-endpoint&gt;/v1 --region eu-central-1</pre>
<p>הסתכל גם על ה-<code>--region</code> בפקודה האחרונה. היא פונה ל-region הבריא, כי אי אפשר לסמוך על זה שנפל שיעזור לך לצאת ממנו.</p>
<blockquote>💡 מהשטח: ה-data plane של Route 53 ARC פרוס על חמישה endpoints אזוריים בדיוק כדי שתוכל להעביר traffic גם כשה-control plane של Route 53 (שיושב ב-us-east-1) בבעיה. שמור את ה-cluster endpoints בתוך ה-runbook, כי לא תוכל לחפש אותם בקונסולה שלא עובדת.</blockquote>
<p>ה-traffic עבר והחנות עובדת. האם עמדת בשלושים הדקות?</p>`
      }
    },
    {
      h: { en: "Measuring your own RPO and RTO", he: "מודדים את ה-RPO וה-RTO שלך" },
      body: {
        en: `<p>"Aurora Global lag is usually under a second" is a vendor's number. Your RPO is what <em>your</em> data shows after the drill. A simple trick measures it, a <strong>heartbeat writer</strong>: a tiny job that writes a row every second in the primary. After the failover, you look for the last row that arrived:</p>
<pre>-- primary: a tiny job writes one row per second
CREATE TABLE dr_heartbeat (id bigserial PRIMARY KEY, ts timestamptz NOT NULL DEFAULT now());
-- every 1s:  INSERT INTO dr_heartbeat DEFAULT VALUES;

-- after failover, in the promoted DR database:
SELECT max(ts) AS last_replicated FROM dr_heartbeat;
-- RPO = (time primary was cut off) - last_replicated</pre>
<p>If the primary was cut off at 14:00:05 and the last row says 14:00:03, you lost two seconds of data.</p>
<p>RTO comes from the scribe's log. Break it into phases, so you know what to improve. Here are two drills of the same team:</p>
<table><tr><th>Phase</th><th>Drill #1</th><th>Drill #3</th></tr>
<tr><td>Detect + decide to fail over</td><td>18 min</td><td>6 min</td></tr>
<tr><td>DB promotion</td><td>2 min</td><td>1.5 min</td></tr>
<tr><td>Scale compute (pilot → full)</td><td>21 min (quota request!)</td><td>7 min</td></tr>
<tr><td>Traffic shift + DNS convergence</td><td>14 min</td><td>4 min</td></tr>
<tr><td>Verification to SLO-good</td><td>9 min</td><td>5 min</td></tr>
<tr><td><strong>Total RTO</strong></td><td><strong>64 min</strong> (target 30)</td><td><strong>23.5 min</strong></td></tr></table>
<p>In the first drill the longest phase was a quota request, and right behind it 18 minutes of deciding. That second one is typical: in many drills the biggest chunk is <strong>the human decision</strong>, not the technology. Criteria agreed in advance cut it dramatically ("if region X has &gt; 50% errors for 15 min and AWS Health confirms, the IC may fail over without VP approval").</p>
<blockquote>💡 Real world: measure <em>RPO for every data store</em>, not only the main DB: S3 Cross-Region Replication, Redis, Kafka MirrorMaker offsets, search indexes. (In S3, without RTC most objects replicate in seconds but there is no SLA; with Replication Time Control it's 99.99% within 15 min.) The store nobody measured is the one that's 6 hours behind.</blockquote>
<p>Drill #1 took 64 minutes, twice the promise. Where do such surprises come from?</p>`,
        he: `<p>"ה-lag של Aurora Global הוא בדרך כלל מתחת לשנייה" זה מספר של הספק. ה-RPO שלך הוא מה שהנתונים <em>שלך</em> מראים אחרי ה-drill. מודדים אותו בטריק פשוט, <strong>heartbeat writer</strong>: job קטנטן שכותב שורה בכל שנייה ב-primary. אחרי ה-failover מחפשים את השורה האחרונה שהגיעה:</p>
<pre>-- primary: a tiny job writes one row per second
CREATE TABLE dr_heartbeat (id bigserial PRIMARY KEY, ts timestamptz NOT NULL DEFAULT now());
-- every 1s:  INSERT INTO dr_heartbeat DEFAULT VALUES;

-- after failover, in the promoted DR database:
SELECT max(ts) AS last_replicated FROM dr_heartbeat;
-- RPO = (time primary was cut off) - last_replicated</pre>
<p>אם ה-primary נותק ב-14:00:05 והשורה האחרונה היא מ-14:00:03, איבדת שתי שניות של מידע.</p>
<p>ה-RTO מגיע מהלוג של ה-scribe. פרק אותו לשלבים, כדי שתדע מה לשפר. הנה שני drill-ים של אותו צוות:</p>
<table><tr><th>שלב</th><th>Drill #1</th><th>Drill #3</th></tr>
<tr><td>זיהוי + החלטה לעשות failover</td><td>18 דק'</td><td>6 דק'</td></tr>
<tr><td>Promotion של ה-DB</td><td>2 דק'</td><td>1.5 דק'</td></tr>
<tr><td>Scale ל-compute (מ-pilot למלא)</td><td>21 דק' (בקשת quota!)</td><td>7 דק'</td></tr>
<tr><td>העברת traffic והתכנסות DNS</td><td>14 דק'</td><td>4 דק'</td></tr>
<tr><td>אימות עד מצב תקין לפי SLO</td><td>9 דק'</td><td>5 דק'</td></tr>
<tr><td><strong>RTO כולל</strong></td><td><strong>64 דק'</strong> (יעד 30)</td><td><strong>23.5 דק'</strong></td></tr></table>
<p>ב-drill הראשון השלב הארוך ביותר היה בקשת quota, ומיד אחריו 18 דקות של החלטה. השני טיפוסי: בהרבה drill-ים החתיכה הכי גדולה היא <strong>ההחלטה האנושית</strong>, לא הטכנולוגיה. קריטריונים שסוכמו מראש מקצרים אותה דרמטית ("אם ב-region X יש מעל 50% שגיאות במשך 15 דקות ו-AWS Health מאשר, ה-IC רשאי לעשות failover בלי אישור VP").</p>
<blockquote>💡 מהשטח: מדוד <em>RPO לכל data store</em>, לא רק ל-DB הראשי: S3 Cross-Region Replication, Redis, offsets של Kafka MirrorMaker, אינדקסים של search. (ב-S3, בלי RTC רוב האובייקטים משוכפלים תוך שניות אבל אין SLA, ועם Replication Time Control מקבלים 99.99% תוך 15 דקות.) ה-store שאף אחד לא מדד הוא זה שמפגר ב-6 שעות.</blockquote>
<p>ה-drill הראשון לקח 64 דקות, פי שניים מההבטחה. מאיפה מגיעות הפתעות כאלה?</p>`
      }
    },
    {
      h: { en: "What drills always find", he: "מה drill-ים מגלים תמיד" },
      body: {
        en: `<p>You don't have to move production to find problems. There are three kinds of drill, and each one finds more and costs more than the one before:</p>
<table><tr><th></th><th>Tabletop</th><th>Live (component)</th><th>Live (full region)</th></tr>
<tr><td>What</td><td>Walk through the runbook in a room: "region is gone, what do you do?"</td><td>Fail over one service or DB for real</td><td>Move production traffic to the DR region</td></tr>
<tr><td>Cost / risk</td><td>2 hours, zero risk</td><td>Low-medium</td><td>High, needs exec sign-off</td></tr>
<tr><td>Finds</td><td>Missing roles, unclear decisions, comms gaps</td><td>Technical gaps in one path</td><td>Everything, including the unknown unknowns</td></tr></table>
<p>Start with the tabletop, because two hours in a room already expose missing roles and unclear decisions. The live drills are where the classic discoveries appear, and every company finds at least three of these the first time:</p>
<ul>
<li><strong>IAM in the DR region.</strong> The role, KMS key policy or secret exists only in the primary region. KMS keys are regional, so a snapshot encrypted with a primary-region key can't be restored without a multi-Region key or re-encryption.</li>
<li><strong>Quotas.</strong> The DR account has the default vCPU quota (e.g., a few hundred vCPUs for On-Demand Standard instances) while production needs 2,000. An increase can take hours to days.</li>
<li><strong>DNS TTL.</strong> The record's TTL is 300 s, but clients cache longer. JVMs with a security manager cache forever by default, some SDKs pin connections, and connection pools keep talking to the old IPs until they're recycled.</li>
<li><strong>Hardcoded endpoints.</strong> There is an <code>eu-west-1</code> in a config map, an S3 bucket name, or a third-party allow-list with only the primary NAT IPs.</li>
<li><strong>Stale images and AMIs.</strong> The DR region's ECR replica or AMI copy is three months old.</li>
<li><strong>Certificates.</strong> The ACM certificate was issued only in the primary region (ACM certs are regional).</li>
<li><strong>Runbook rot.</strong> The commands use a tool that was replaced a year ago.</li>
</ul>
<p>None of these shows up in an architecture review, because on the diagram everything is there.</p>
<blockquote>⚠️ Production tip: a finding without an owner and a date is a wish. Every drill ends with tickets, and the next drill's first checklist item is "verify all previous findings are closed".</blockquote>`,
        he: `<p>לא חייבים להזיז את production כדי למצוא בעיות. יש שלושה סוגי drill, וכל אחד מגלה יותר ועולה יותר מהקודם:</p>
<table><tr><th></th><th>Tabletop</th><th>Live (רכיב)</th><th>Live (region מלא)</th></tr>
<tr><td>מה</td><td>עוברים על ה-runbook בחדר: "ה-region נעלם, מה אתה עושה?"</td><td>failover אמיתי לשירות או DB אחד</td><td>מעבירים traffic של production ל-region ה-DR</td></tr>
<tr><td>עלות / סיכון</td><td>שעתיים, אפס סיכון</td><td>נמוך-בינוני</td><td>גבוה, צריך אישור הנהלה</td></tr>
<tr><td>מגלה</td><td>תפקידים חסרים, החלטות לא ברורות, חורים בתקשורת</td><td>פערים טכניים במסלול אחד</td><td>הכל, כולל ה-unknown unknowns</td></tr></table>
<p>התחל ב-tabletop, כי שעתיים בחדר כבר חושפות תפקידים חסרים והחלטות לא ברורות. ב-drill-ים ה-live מופיעים הממצאים הקלאסיים, וכל חברה מוצאת לפחות שלושה מהם בפעם הראשונה:</p>
<ul>
<li><strong>IAM ב-region של ה-DR.</strong> ה-role, ה-key policy של KMS או ה-secret קיימים רק ב-region הראשי. מפתחות KMS הם אזוריים, ולכן snapshot שהוצפן במפתח של ה-region הראשי לא ישוחזר בלי multi-Region key או הצפנה מחדש.</li>
<li><strong>Quotas.</strong> לחשבון ה-DR יש quota ברירת מחדל של vCPU (למשל כמה מאות vCPU ל-On-Demand Standard), ו-production צריך 2,000. הגדלה יכולה לקחת שעות עד ימים.</li>
<li><strong>DNS TTL.</strong> ה-TTL של הרשומה הוא 300 שניות, אבל לקוחות שומרים אותה יותר. JVM עם security manager שומר לנצח כברירת מחדל, חלק מה-SDK-ים מצמידים connections, ו-connection pools ממשיכים לדבר עם ה-IP-ים הישנים עד שממחזרים אותם.</li>
<li><strong>Endpoints קשיחים.</strong> יש <code>eu-west-1</code> בתוך config map, שם של S3 bucket, או allow-list אצל צד שלישי עם כתובות ה-NAT של ה-primary בלבד.</li>
<li><strong>Images ו-AMI-ים ישנים.</strong> ה-replica של ECR או העותק של ה-AMI ב-region של ה-DR בני שלושה חודשים.</li>
<li><strong>Certificates.</strong> ה-certificate של ACM הונפק רק ב-region הראשי (certificates של ACM הם אזוריים).</li>
<li><strong>Runbook rot.</strong> הפקודות משתמשות בכלי שהוחלף לפני שנה.</li>
</ul>
<p>אף אחד מאלה לא עולה ב-architecture review, כי בדיאגרמה הכול נמצא.</p>
<blockquote>⚠️ טיפ לפרודקשן: finding בלי owner ותאריך הוא משאלה. כל drill נגמר עם tickets, והסעיף הראשון ב-checklist של ה-drill הבא הוא "לוודא שכל הממצאים הקודמים נסגרו".</blockquote>`
      }
    },
    {
      h: { en: "Making it routine, and answering the auditor", he: "הופכים את זה לשגרה, ועונים למבקר" },
      body: {
        en: `<p>One heroic drill proves that things worked that day. To stay ready you need a rhythm. This one is sustainable for a mid-size company:</p>
<ul>
<li><strong>Monthly</strong>: one component drill. Restore a DB backup to a scratch instance and checksum it, fail over one Redis, or rotate one secret.</li>
<li><strong>Quarterly</strong>: a tabletop with a new scenario (ransomware, cloud account compromise, SaaS auth provider down) and one live service-level failover.</li>
<li><strong>Once or twice a year</strong>: a full region failover, ideally staying in DR for a day or more.</li>
<li><strong>After every major architecture change</strong>: drill the affected path again.</li>
</ul>
<p>Each drill ends with a one-page report. It goes to engineering leadership and, for SOC 2 / ISO 27001 / DORA, to the auditors:</p>
<pre>DR Drill 2026-Q4 — checkout, eu-west-1 → eu-central-1
Hypothesis: RTO ≤ 30 min, RPO ≤ 5 s            Result: PARTIAL
Measured:  RTO 41 min (target 30)   RPO 1.8 s
Aborted:   no
Findings:
  F1 [P1] DR vCPU quota 512, needed 1,800 → requested, owner: platform, due 11-28
  F2 [P1] payments-worker reads hardcoded sqs.eu-west-1 URL → owner: payments, due 12-05
  F3 [P2] runbook step 7 references retired 'flipper' CLI → owner: SRE, due 11-21
  F4 [P3] status page template missing for 'regional failover' → owner: support
Next drill: 2027-Q1 (re-verify F1-F3, add fail-back under load)</pre>
<p>The result here is PARTIAL, and that's a good report. It gives measured numbers next to the targets, and every finding has a priority, an owner and a date. An honest 41 minutes is worth more than an untested 30.</p>
<blockquote>💡 Real world: Netflix's region evacuation exercises and Google's annual DiRT (Disaster Recovery Testing) program made drills routine rather than heroic. The goal is a culture where a failover is boring.</blockquote>
<p>So the next time the auditor asks when you last did it, you give a date, a number and a list of what you fixed since.</p>
<p>What to remember: start the clock at the declaration, let the newest person run the runbook, measure RPO with your own data, and don't fail over without a tested way back. To choose the DR strategy that you'll be drilling, read <a href="#/lesson/rel-bcdr">business continuity and DR</a>. To break smaller things more often, continue with <a href="#/lesson/rel-chaos-engineering">chaos engineering</a>.</p>`,
        he: `<p>drill הרואי אחד מוכיח שבאותו יום הדברים עבדו. כדי להישאר מוכנים צריך קצב קבוע. בקצב הזה חברה בגודל בינוני יכולה לעמוד לאורך זמן:</p>
<ul>
<li><strong>כל חודש</strong>: drill לרכיב אחד. לשחזר backup של DB ל-instance זמני ולבדוק checksum, לעשות failover ל-Redis אחד, או רוטציה ל-secret אחד.</li>
<li><strong>כל רבעון</strong>: tabletop עם תרחיש חדש (ransomware, פריצה לחשבון ענן, ספק ה-auth ב-SaaS נפל), ועוד failover אמיתי אחד ברמת שירות.</li>
<li><strong>פעם-פעמיים בשנה</strong>: failover מלא ל-region, ועדיף להישאר ב-DR יום או יותר.</li>
<li><strong>אחרי כל שינוי ארכיטקטורה משמעותי</strong>: לתרגל שוב את המסלול שהשתנה.</li>
</ul>
<p>כל drill נגמר בדו"ח של עמוד אחד. הוא הולך להנהלת ההנדסה, ובשביל SOC 2, ISO 27001 או DORA גם לאודיטורים:</p>
<pre>DR Drill 2026-Q4 — checkout, eu-west-1 → eu-central-1
Hypothesis: RTO ≤ 30 min, RPO ≤ 5 s            Result: PARTIAL
Measured:  RTO 41 min (target 30)   RPO 1.8 s
Aborted:   no
Findings:
  F1 [P1] DR vCPU quota 512, needed 1,800 → requested, owner: platform, due 11-28
  F2 [P1] payments-worker reads hardcoded sqs.eu-west-1 URL → owner: payments, due 12-05
  F3 [P2] runbook step 7 references retired 'flipper' CLI → owner: SRE, due 11-21
  F4 [P3] status page template missing for 'regional failover' → owner: support
Next drill: 2027-Q1 (re-verify F1-F3, add fail-back under load)</pre>
<p>התוצאה כאן היא PARTIAL, וזה דו"ח טוב. יש בו מספרים שנמדדו ליד היעדים, ולכל ממצא יש עדיפות, owner ותאריך. 41 דקות כנות שוות יותר מ-30 שאף אחד לא בדק.</p>
<blockquote>💡 מהשטח: תרגילי ה-region evacuation של Netflix ותוכנית ה-DiRT (Disaster Recovery Testing) השנתית של Google הפכו drill-ים לשגרה ולא למבצע הרואי. המטרה היא תרבות שבה failover הוא משעמם.</blockquote>
<p>כך, בפעם הבאה שהמבקר ישאל מתי עשיתם את זה, תענה בתאריך, במספר וברשימה של מה שתיקנתם מאז.</p>
<p>מה לזכור: הפעל את השעון ברגע ההכרזה, תן לאדם הכי חדש להריץ את ה-runbook, מדוד RPO על הנתונים שלך, ואל תעשה failover בלי דרך חזרה שנבדקה. כדי לבחור את אסטרטגיית ה-DR שתתרגל, קרא את השיעור על <a href="#/lesson/rel-bcdr">המשכיות עסקית ו-DR</a>. כדי לשבור דברים קטנים יותר ולעתים קרובות יותר, המשך אל <a href="#/lesson/rel-chaos-engineering">chaos engineering</a>.</p>`
      }
    }
  ],
  diagram: "plan (scope, hypothesis, abort) -> T0 declare -> freeze writes -> promote DB -> scale DR -> shift traffic -> verify SLIs -> soak -> fail back -> report + tickets",
  handsOn: [
    { cmd: "aws service-quotas get-service-quota --service-code ec2 --quota-code L-1216C47A --region eu-central-1", what: { en: "Check the Running On-Demand Standard instances vCPU quota in the DR region before the drill, not during it.", he: "לבדוק את ה-quota של vCPU ל-Running On-Demand Standard instances ב-region ה-DR לפני ה-drill, לא באמצעו." } },
    { cmd: "aws rds describe-global-clusters --global-cluster-identifier shop-global --query 'GlobalClusters[0].GlobalClusterMembers'", what: { en: "See which cluster is the writer and which are secondaries before you switch over.", he: "לראות איזה cluster הוא ה-writer ואילו secondaries לפני ה-switchover." } },
    { cmd: "grep -rnE 'eu-west-1|us-east-1' k8s/ helm/ config/ | grep -v test", what: { en: "Hunt for hardcoded region names — the cheapest drill finding you can get without a drill.", he: "לחפש שמות region קשיחים — ה-finding הכי זול שאפשר להשיג בלי drill בכלל." } },
    { cmd: "dig +noall +answer checkout.example.com; dig +noall +answer checkout.example.com @1.1.1.1", what: { en: "Watch the remaining TTL and the answer from different resolvers while traffic shifts.", he: "לעקוב אחרי ה-TTL שנשאר והתשובה מ-resolvers שונים בזמן העברת ה-traffic." } }
  ],
  mnemonic: {
    en: "\"Untested DR = no DR.\" Drill = Declare, Run the runbook only, Instrument RPO/RTO, Log findings, Loop back to fix.",
    he: "\"DR שלא נבדק = אין DR.\" DRILL: Declare, Run רק לפי ה-runbook, Instrument ל-RPO/RTO, Log ממצאים, Loop לתיקון."
  },
  pitfalls: [
    { en: "Starting the RTO clock at the first command instead of at detection/declaration — the decision time is often the biggest chunk.", he: "להתחיל את שעון ה-RTO מהפקודה הראשונה ולא מרגע הזיהוי או ההכרזה — זמן ההחלטה הוא לרוב החתיכה הכי גדולה." },
    { en: "Letting the runbook author run the drill: tribal knowledge fills every gap and the runbook looks perfect.", he: "לתת לכותב ה-runbook להריץ את ה-drill: ידע שבטי ממלא כל חור וה-runbook נראה מושלם." },
    { en: "Failing over without a tested fail-back path, then being stuck in a half-provisioned DR region for weeks.", he: "לעשות failover בלי מסלול fail-back שנבדק, ואז להיתקע שבועות ב-region DR שלא הוקם עד הסוף." },
    { en: "Only drilling in quiet hours with no load: capacity, cache warmup and connection limits only show up under real traffic.", he: "לתרגל רק בשעות שקטות בלי עומס: capacity, חימום cache ומגבלות connections מתגלים רק תחת traffic אמיתי." }
  ],
  interview: [
    { q: { en: "How would you prove to an auditor that your RTO of 1 hour is real?", he: "איך תוכיח לאודיטור שה-RTO של שעה שלך אמיתי?" },
      a: { en: "Show drill reports with measured, timestamped phases from declaration to SLO-good traffic in the DR site, run by an on-call engineer using only the runbook, repeated on a schedule, with findings tracked to closure. A design doc saying 'warm standby' proves nothing.", he: "להראות דו\"חות drill עם שלבים מדודים וחתומי זמן, מההכרזה ועד traffic תקין לפי SLO באתר ה-DR, שהריץ מהנדס on-call רק לפי ה-runbook, שחוזרים לפי לוח זמנים, עם ממצאים שנסגרו. design doc שכתוב בו 'warm standby' לא מוכיח כלום." } },
    { q: { en: "Your DNS TTL is 60 s, but after a failover 20% of traffic still hits the old region for 30 minutes. Why?", he: "ה-DNS TTL שלך הוא 60 שניות, אבל אחרי failover עדיין 20% מה-traffic מגיע ל-region הישן במשך 30 דקות. למה?" },
      a: { en: "Clients that ignore or extend TTL (JVM DNS cache, some resolvers), long-lived keep-alive / HTTP/2 / gRPC connections that never re-resolve, connection pools, and hardcoded IPs or regional endpoints in partner integrations. Fixes: max connection age on servers, client-side re-resolution, and actively draining the old region.", he: "לקוחות שמתעלמים מה-TTL או מאריכים אותו (DNS cache של JVM, חלק מה-resolvers), connections ארוכים של keep-alive, HTTP/2 או gRPC שלא עושים resolve מחדש, connection pools, ו-IP-ים או endpoints אזוריים קשיחים אצל שותפים. תיקונים: max connection age בשרתים, resolve מחדש בצד הלקוח, ו-drain אקטיבי של ה-region הישן." } }
  ],
  quiz: [
    { q: { en: "When does the RTO clock start in a drill?", he: "מתי מתחיל שעון ה-RTO ב-drill?" },
      options: [
        { en: "When the first failover command runs", he: "כשפקודת ה-failover הראשונה רצה" },
        { en: "At the moment of declaration/detection (T0)", he: "ברגע ההכרזה או הזיהוי (T0)" },
        { en: "When DNS has fully converged", he: "כשה-DNS התכנס לגמרי" },
        { en: "When the DB promotion completes", he: "כשה-promotion של ה-DB מסתיים" }
      ], answer: 1,
      explain: { en: "RTO is what the business experiences. Detection and the decision to fail over are part of it, and are often the largest phase.", he: "RTO הוא מה שהעסק חווה. הזיהוי וההחלטה לעשות failover הם חלק ממנו, ולרוב השלב הכי ארוך." } },
    { q: { en: "What is the most reliable way to measure the RPO you actually achieved?", he: "מה הדרך הכי אמינה למדוד את ה-RPO שהשגת בפועל?" },
      options: [
        { en: "Read the replication lag metric from the vendor dashboard before the drill", he: "לקרוא את מטריקת ה-replication lag בדשבורד של הספק לפני ה-drill" },
        { en: "Ask the DBA", he: "לשאול את ה-DBA" },
        { en: "Compare the last heartbeat row present in the promoted DR database with the time the primary was cut off", he: "להשוות את שורת ה-heartbeat האחרונה שקיימת ב-DB ה-DR אחרי promotion לזמן שבו ה-primary נותק" },
        { en: "Count rows in both databases a day later", he: "לספור שורות בשני ה-DB-ים יום אחרי" }
      ], answer: 2,
      explain: { en: "A heartbeat writer gives a precise, data-based answer per data store. Vendor lag metrics are averages from before the event.", he: "heartbeat writer נותן תשובה מדויקת ומבוססת data לכל data store. מטריקות lag של הספק הן ממוצעים מלפני האירוע." } },
    { q: { en: "A restore in the DR region fails with AccessDenied on a KMS key. What's the likely cause?", he: "שחזור ב-region ה-DR נכשל עם AccessDenied על מפתח KMS. מה הסיבה הסבירה?" },
      options: [
        { en: "KMS is a global service and was down", he: "KMS הוא שירות גלובלי והוא היה למטה" },
        { en: "The snapshot was encrypted with a primary-region key; KMS keys are regional, so DR needs a multi-Region key or re-encryption with a DR key", he: "ה-snapshot הוצפן עם מפתח של ה-region הראשי; מפתחות KMS אזוריים, אז ב-DR צריך multi-Region key או הצפנה מחדש עם מפתח DR" },
        { en: "The DNS TTL was too high", he: "ה-DNS TTL היה גבוה מדי" },
        { en: "The quota for snapshots was exceeded", he: "ה-quota של snapshots נגמרה" }
      ], answer: 1,
      explain: { en: "This is one of the most common first-drill findings: crypto and IAM dependencies that exist only in the primary region.", he: "זה אחד הממצאים הכי נפוצים ב-drill הראשון: תלויות הצפנה ו-IAM שקיימות רק ב-region הראשי." } },
    { q: { en: "What distinguishes a tabletop exercise from a live drill?", he: "מה מבדיל tabletop exercise מ-live drill?" },
      options: [
        { en: "Tabletops are only for executives", he: "tabletop מיועד רק להנהלה" },
        { en: "Tabletops walk through decisions and the runbook without touching systems — cheap and safe, but they can't find technical gaps like quotas", he: "tabletop עובר על ההחלטות וה-runbook בלי לגעת במערכות — זול ובטוח, אבל לא יכול למצוא פערים טכניים כמו quotas" },
        { en: "Live drills don't need a rollback plan", he: "live drill לא צריך תוכנית חזרה" },
        { en: "There is no difference", he: "אין הבדל" }
      ], answer: 1,
      explain: { en: "Use both: tabletops for decision-making and comms, live drills to prove the technology and the numbers.", he: "משתמשים בשניהם: tabletop לקבלת החלטות ותקשורת, live drill כדי להוכיח את הטכנולוגיה והמספרים." } }
  ],
  playground: "dr",
  related: ["rel-bcdr", "rel-chaos-engineering", "rel-incident-management", "rel-runbooks-oncall", "net-dns"]
});

INFRA.lessons.push({
  id: "rel-cert-operations",
  track: "reliability",
  order: 31,
  icon: "📜",
  level: 3,
  minutes: 16,
  title: { en: "Certificate Operations: Never Get Paged for Expiry Again", he: "Certificate Operations – לא לקבל עוד page על תפוגה" },
  tldr: {
    en: "Certificate expiry is a 100% predictable outage that still takes down big companies, because certs are scattered, owned by nobody and renewed by hand. Inventory everything, alert at 30/14/7 days, automate issuance (ACME, cert-manager) — and get ready for public certs that live only 47 days by 2029.",
    he: "תפוגת certificate היא תקלה צפויה ב-100% שעדיין מפילה חברות גדולות, כי ה-certs מפוזרים, אין להם owner ומחדשים אותם ידנית. עושים inventory לכל דבר, alert ב-30/14/7 ימים, אוטומציה להנפקה (ACME, cert-manager) — ומתכוננים ל-certs ציבוריים שחיים רק 47 יום עד 2029."
  },
  intro: {
    en: `<p>On Saturday morning every service in the cluster stops talking to every other service. Nothing was deployed. The logs repeat one line, <code>x509: certificate has expired or is not yet valid</code>, and after an hour somebody finds the cause: a certificate that was created by hand during the installation, exactly one year ago, by a person who has since left.</p>
<p>What hurts most is that the date was known from the first day. Of all outages, this is the one you can see coming a year ahead. In this lesson we'll look at why it still happens to big companies, then find all your certificates, watch them, and renew them without people. By the end you'll be able to rotate even a root CA without downtime, and you'll have a runbook for the day a certificate slips through.</p>`,
    he: `<p>בשבת בבוקר כל השירותים ב-cluster מפסיקים לדבר זה עם זה. שום דבר לא עלה לאוויר. הלוגים חוזרים על שורה אחת, <code>x509: certificate has expired or is not yet valid</code>, ואחרי שעה מישהו מוצא את הסיבה: certificate שנוצר ידנית בזמן ההתקנה, לפני שנה בדיוק, על ידי אדם שבינתיים עזב.</p>
<p>הכי כואב שהתאריך היה ידוע מהיום הראשון. מכל התקלות, את זאת אפשר לראות שנה מראש. בשיעור הזה נבין למה היא עדיין קורית לחברות גדולות, ואז נמצא את כל ה-certificates שלך, ננטר אותם ונחדש אותם בלי אנשים. בסוף תדע לעשות רוטציה אפילו ל-root CA בלי downtime, ויהיה לך runbook ליום שבו certificate אחד בכל זאת חמק.</p>`
  },
  analogy: {
    en: "Certificates are like passports for your services. Everyone knows passports expire, the date is printed right on them, yet people still get turned away at the airport. Now imagine a family of 400 passports, each issued by a different office, kept in different drawers, with nobody responsible for checking dates. That's certificate sprawl. The fix isn't remembering harder; it's an automatic renewal office plus a calendar that nags.",
    he: "Certificates הם כמו דרכונים לשירותים שלך. כולם יודעים שדרכון פג, התאריך מודפס עליו, ובכל זאת אנשים נתקעים בשדה התעופה. עכשיו תדמיין משפחה עם 400 דרכונים, כל אחד הונפק במשרד אחר, שמורים במגירות שונות, ואף אחד לא אחראי לבדוק תאריכים. זה certificate sprawl. הפתרון הוא לא לזכור חזק יותר; הוא משרד שמחדש אוטומטית ויומן שמנדנד."
  },
  sections: [
    {
      h: { en: "Why does an outage with a known date keep happening?", he: "למה תקלה עם תאריך ידוע ממשיכה לקרות?" },
      body: {
        en: `<p>You'd be in good company. A few famous cases:</p>
<ul>
<li><strong>Ericsson / O2 (Dec 2018)</strong>: an expired certificate in Ericsson's SGSN-MME software knocked out data for ~32 million O2 customers in the UK (plus networks in other countries) for most of a day.</li>
<li><strong>Microsoft Teams (Feb 2020)</strong>: an authentication certificate expired, and Teams was down for hours.</li>
<li><strong>Equifax (2017)</strong>: because of an expired certificate on a traffic-inspection device, data was being stolen for ~76 days without anyone noticing. Expired certs break <em>security monitoring</em>, not just availability.</li>
<li><strong>Starlink (Apr 2023)</strong>: a global outage was attributed to an expired ground-station certificate.</li>
</ul>
<p>The root causes are always the same four:</p>
<ol>
<li><strong>Long lifetimes.</strong> A 1-year cert is renewed so rarely that the person who did it last time has left.</li>
<li><strong>No inventory.</strong> Certs live in load balancers, Kubernetes Secrets, JKS keystores, IoT firmware, SaaS consoles, CDN configs, VPN appliances and SAML IdP metadata.</li>
<li><strong>Alerts go to a person, not a rotation.</strong> The CA's reminders reach an ex-employee's mailbox. (Let's Encrypt stopped sending expiry emails altogether in 2025, so you must monitor yourself.)</li>
<li><strong>Renewal ≠ deployment.</strong> The new cert was issued, but the process that holds the old one in memory was never reloaded.</li>
</ol>
<blockquote>💡 Real world: internal certs are worse than public ones. Public certs appear in Certificate Transparency logs, where every scanner sees them. The internal mTLS cert that someone created with <code>openssl req</code> and a 365-day lifetime is invisible until it breaks.</blockquote>
<p>You can't renew what you don't know about, so we start by looking.</p>`,
        he: `<p>אתה בחברה טובה. כמה מקרים מפורסמים:</p>
<ul>
<li><strong>Ericsson / O2 (דצמבר 2018)</strong>: certificate שפג בתוכנת ה-SGSN-MME של Ericsson הפיל את ה-data לכ-32 מיליון לקוחות של O2 בבריטניה (ועוד רשתות במדינות אחרות) לרוב היום.</li>
<li><strong>Microsoft Teams (פברואר 2020)</strong>: certificate של authentication פג, ו-Teams היה למטה שעות.</li>
<li><strong>Equifax (2017)</strong>: בגלל certificate שפג על מכשיר traffic inspection, מידע נגנב במשך כ-76 יום בלי שאף אחד שם לב. certs שפגו שוברים <em>ניטור אבטחה</em>, לא רק זמינות.</li>
<li><strong>Starlink (אפריל 2023)</strong>: תקלה עולמית שיוחסה ל-certificate שפג בתחנת קרקע.</li>
</ul>
<p>הסיבות הן תמיד אותן ארבע:</p>
<ol>
<li><strong>תוקף ארוך.</strong> cert לשנה מתחדש כל כך לעתים רחוקות, שמי שעשה את זה בפעם הקודמת כבר עזב.</li>
<li><strong>אין inventory.</strong> ה-certs יושבים ב-load balancers, ב-Secrets של Kubernetes, ב-JKS keystores, בקושחת IoT, בקונסולות SaaS, בהגדרות CDN, ב-VPN appliances וב-metadata של SAML IdP.</li>
<li><strong>ה-alerts הולכים לאדם, לא לרוטציה.</strong> התזכורות של ה-CA מגיעות לתיבה של עובד לשעבר. (Let's Encrypt הפסיקו לגמרי לשלוח מיילי תפוגה ב-2025, אז אתה חייב לנטר בעצמך.)</li>
<li><strong>חידוש ≠ פריסה.</strong> ה-cert החדש הונפק, אבל התהליך שמחזיק את הישן בזיכרון אף פעם לא עשה reload.</li>
</ol>
<blockquote>💡 מהשטח: certs פנימיים גרועים יותר מציבוריים. certs ציבוריים מופיעים ב-Certificate Transparency logs, וכל סורק רואה אותם. ה-cert הפנימי של mTLS שמישהו יצר עם <code>openssl req</code> ותוקף של 365 יום בלתי נראה עד שהוא נשבר.</blockquote>
<p>אי אפשר לחדש את מה שלא מכירים, אז מתחילים בחיפוש.</p>`
      }
    },
    {
      h: { en: "Finding every certificate and watching its date", he: "מוצאים כל certificate ועוקבים אחרי התאריך שלו" },
      body: {
        en: `<p>Begin with a single endpoint. The command below asks a server for its certificate and prints the dates. Don't skip <code>-servername</code>: it sends the name (SNI), and without it you may get the server's default cert instead of yours.</p>
<pre>$ openssl s_client -connect api.example.com:443 -servername api.example.com &lt;/dev/null 2&gt;/dev/null \\
    | openssl x509 -noout -subject -issuer -dates
subject=CN = api.example.com
issuer=C = US, O = Let's Encrypt, CN = R11
notBefore=Oct 20 08:12:03 2026 GMT
notAfter=Jan 18 08:12:02 2027 GMT

# exit code 1 if the cert expires within 14 days (1209600 s) — perfect for scripts
$ openssl x509 -in tls.crt -noout -checkend 1209600 || echo "RENEW NOW"</pre>
<p>The last command is made for scripts, because its exit code already answers the question "does this expire within 14 days?".</p>
<p>You can't do that by hand for 400 certificates. At scale, use the Prometheus <strong>blackbox exporter</strong> for endpoints, and <strong>x509-certificate-exporter</strong> (or cert-manager's own metrics) for files and Kubernetes Secrets. With those in place, four alerts cover most of the risk:</p>
<pre>groups:
- name: certificates
  rules:
  - alert: TLSCertExpiringSoon
    expr: (probe_ssl_earliest_cert_expiry - time()) / 86400 &lt; 14
    for: 1h
    labels: { severity: ticket }
    annotations:
      summary: "{{ $labels.instance }} cert expires in {{ $value | humanize }} days"
  - alert: TLSCertExpiringCritical
    expr: (probe_ssl_earliest_cert_expiry - time()) / 86400 &lt; 3
    labels: { severity: page }
  - alert: CertManagerCertNotReady
    expr: certmanager_certificate_ready_status{condition="False"} == 1
    for: 15m
    labels: { severity: ticket }
  - alert: SecretCertExpiring          # x509-certificate-exporter
    expr: (x509_cert_not_after - time()) / 86400 &lt; 14</pre>
<p><code>probe_ssl_earliest_cert_expiry</code> is the earliest <code>notAfter</code> in the <em>whole presented chain</em>, so it also catches an intermediate that is about to expire. Choose the thresholds relative to the lifetime. If a 90-day cert is renewed at day 60, then "less than 14 days left" means the automation has already been broken for two weeks.</p>
<blockquote>⚠️ Production tip: also alert on "the cert being served is older than expected". If cert-manager renewed at day 60 but the endpoint still serves the old cert, renewal works and <em>reload</em> is broken, which is a common silent failure.</blockquote>
<p>Now you know about an expiry in advance. The better goal is to have nothing to do about it.</p>`,
        he: `<p>התחל מ-endpoint אחד. הפקודה הבאה מבקשת מהשרת את ה-certificate שלו ומדפיסה את התאריכים. אל תוותר על <code>-servername</code>: הוא שולח את השם (SNI), ובלעדיו אתה עלול לקבל את ה-cert הדיפולטי של השרת במקום את שלך.</p>
<pre>$ openssl s_client -connect api.example.com:443 -servername api.example.com &lt;/dev/null 2&gt;/dev/null \\
    | openssl x509 -noout -subject -issuer -dates
subject=CN = api.example.com
issuer=C = US, O = Let's Encrypt, CN = R11
notBefore=Oct 20 08:12:03 2026 GMT
notAfter=Jan 18 08:12:02 2027 GMT

# exit code 1 if the cert expires within 14 days (1209600 s) — perfect for scripts
$ openssl x509 -in tls.crt -noout -checkend 1209600 || echo "RENEW NOW"</pre>
<p>הפקודה האחרונה נוחה לסקריפטים, כי ה-exit code שלה כבר עונה על השאלה "האם זה פג בתוך 14 יום?".</p>
<p>אי אפשר לעשות את זה ביד ל-400 certificates. בקנה מידה גדול משתמשים ב-<strong>blackbox exporter</strong> של Prometheus בשביל endpoints, וב-<strong>x509-certificate-exporter</strong> (או ב-metrics של cert-manager עצמו) בשביל קבצים ו-Secrets של Kubernetes. כשהם במקום, ארבעה alerts מכסים את רוב הסיכון:</p>
<pre>groups:
- name: certificates
  rules:
  - alert: TLSCertExpiringSoon
    expr: (probe_ssl_earliest_cert_expiry - time()) / 86400 &lt; 14
    for: 1h
    labels: { severity: ticket }
    annotations:
      summary: "{{ $labels.instance }} cert expires in {{ $value | humanize }} days"
  - alert: TLSCertExpiringCritical
    expr: (probe_ssl_earliest_cert_expiry - time()) / 86400 &lt; 3
    labels: { severity: page }
  - alert: CertManagerCertNotReady
    expr: certmanager_certificate_ready_status{condition="False"} == 1
    for: 15m
    labels: { severity: ticket }
  - alert: SecretCertExpiring          # x509-certificate-exporter
    expr: (x509_cert_not_after - time()) / 86400 &lt; 14</pre>
<p><code>probe_ssl_earliest_cert_expiry</code> הוא ה-<code>notAfter</code> המוקדם ביותר <em>בכל ה-chain שהוצג</em>, ולכן הוא תופס גם intermediate שעומד לפוג. בחר את הספים ביחס לתוקף. אם cert של 90 יום מתחדש ביום 60, אז "נשארו פחות מ-14 יום" אומר שהאוטומציה שבורה כבר שבועיים.</p>
<blockquote>⚠️ טיפ לפרודקשן: הוסף alert גם על "ה-cert שמוגש ישן מהצפוי". אם cert-manager חידש ביום 60 וה-endpoint עדיין מגיש את הישן, החידוש עובד וה-<em>reload</em> שבור. זה כשל שקט ונפוץ.</blockquote>
<p>עכשיו אתה יודע על תפוגה מראש. מטרה טובה יותר היא שלא תצטרך לעשות שום דבר בעניין.</p>`
      }
    },
    {
      h: { en: "Letting machines renew: ACME and cert-manager", he: "נותנים למכונות לחדש: ACME ו-cert-manager" },
      body: {
        en: `<p>Automation used to be nice to have. The CA/Browser Forum changed that with ballot SC-081, adopted in April 2025, which shortens the lifetime of publicly trusted TLS certificates in steps:</p>
<table><tr><th>Issued on/after</th><th>Max validity</th><th>Domain validation reuse</th></tr>
<tr><td>before 15 Mar 2026</td><td>398 days</td><td>398 days</td></tr>
<tr><td>15 Mar 2026</td><td>200 days</td><td>200 days</td></tr>
<tr><td>15 Mar 2027</td><td>100 days</td><td>100 days</td></tr>
<tr><td>15 Mar 2029</td><td>47 days</td><td>10 days</td></tr></table>
<p>As of late 2026 the 200-day cap is already in force. Let's Encrypt issues 90-day certs by default, offers an opt-in 6-day "short-lived" profile, and has announced a gradual move to 45-day certs. Imagine doing by hand, every six weeks, what your team forgets to do once a year. <strong>Manual renewal is dead</strong>, and anything that can't speak ACME (the protocol for requesting certificates automatically) or a similar API will generate outages.</p>
<p>In Kubernetes the standard tool is <strong>cert-manager</strong>. By default a cert gets a <code>duration</code> of 90 days (2160h) and is renewed at 2/3 of its lifetime, unless you set <code>renewBefore</code>. You describe the certificate you want:</p>
<pre>apiVersion: cert-manager.io/v1
kind: Certificate
metadata: { name: api-tls, namespace: shop }
spec:
  secretName: api-tls
  dnsNames: [api.example.com]
  duration: 2160h      # 90d
  renewBefore: 720h    # renew 30d before expiry
  privateKey: { algorithm: ECDSA, size: 256, rotationPolicy: Always }
  issuerRef: { kind: ClusterIssuer, name: letsencrypt-prod }</pre>
<p>cert-manager then requests it, stores it in the Secret <code>api-tls</code>, and keeps renewing it. To check that this really happens, and to force a renewal:</p>
<pre>$ kubectl get certificate -A
NAMESPACE  NAME      READY  SECRET    AGE
shop       api-tls   True   api-tls   41d
$ cmctl status certificate api-tls -n shop      # renewal time, last failure, Order/Challenge state
$ cmctl renew api-tls -n shop                   # force renewal now</pre>
<blockquote>💡 Real world: with ACME, the risk moves from "a human remembering" to "the ACME path working". DNS-01 needs credentials for the DNS API, and HTTP-01 needs <code>/.well-known/acme-challenge/</code> to be reachable through your WAF and redirects. A change to a WAF rule can silently break renewals 60 days before the outage.</blockquote>
<p>That covers the certificates the world sees. The one from our Saturday morning was internal.</p>`,
        he: `<p>פעם אוטומציה הייתה תוספת נחמדה. ה-CA/Browser Forum שינה את זה עם ballot SC-081, שאושר באפריל 2025 ומקצר בשלבים את התוקף של TLS certificates ציבוריים:</p>
<table><tr><th>הונפק מתאריך</th><th>תוקף מקסימלי</th><th>שימוש חוזר ב-domain validation</th></tr>
<tr><td>לפני 15 במרץ 2026</td><td>398 יום</td><td>398 יום</td></tr>
<tr><td>15 במרץ 2026</td><td>200 יום</td><td>200 יום</td></tr>
<tr><td>15 במרץ 2027</td><td>100 יום</td><td>100 יום</td></tr>
<tr><td>15 במרץ 2029</td><td>47 יום</td><td>10 ימים</td></tr></table>
<p>נכון לסוף 2026, תקרת ה-200 יום כבר בתוקף. Let's Encrypt מנפיקים certs של 90 יום כברירת מחדל, מציעים profile אופציונלי "short-lived" של 6 ימים, והודיעו על מעבר הדרגתי ל-certs של 45 יום. דמיין שאתה עושה ידנית, כל שישה שבועות, את מה שהצוות שוכח לעשות פעם בשנה. <strong>חידוש ידני מת</strong>, וכל דבר שלא יודע לדבר ACME (הפרוטוקול לבקשת certificates אוטומטית) או API דומה יהפוך למחולל תקלות.</p>
<p>ב-Kubernetes הכלי הסטנדרטי הוא <strong>cert-manager</strong>. כברירת מחדל cert מקבל <code>duration</code> של 90 יום (2160h) ומתחדש ב-2/3 מהתוקף, אלא אם הגדרת <code>renewBefore</code>. אתה מתאר את ה-certificate שאתה רוצה:</p>
<pre>apiVersion: cert-manager.io/v1
kind: Certificate
metadata: { name: api-tls, namespace: shop }
spec:
  secretName: api-tls
  dnsNames: [api.example.com]
  duration: 2160h      # 90d
  renewBefore: 720h    # renew 30d before expiry
  privateKey: { algorithm: ECDSA, size: 256, rotationPolicy: Always }
  issuerRef: { kind: ClusterIssuer, name: letsencrypt-prod }</pre>
<p>ה-cert-manager מבקש אותו, שומר אותו ב-Secret בשם <code>api-tls</code> וממשיך לחדש אותו. כדי לבדוק שזה באמת קורה, וכדי לכפות חידוש:</p>
<pre>$ kubectl get certificate -A
NAMESPACE  NAME      READY  SECRET    AGE
shop       api-tls   True   api-tls   41d
$ cmctl status certificate api-tls -n shop      # renewal time, last failure, Order/Challenge state
$ cmctl renew api-tls -n shop                   # force renewal now</pre>
<blockquote>💡 מהשטח: עם ACME הסיכון עובר מ"אדם שזוכר" ל"מסלול ה-ACME עובד". DNS-01 צריך credentials ל-API של ה-DNS, ו-HTTP-01 צריך ש-<code>/.well-known/acme-challenge/</code> יהיה נגיש דרך ה-WAF וה-redirects. שינוי בחוק WAF יכול לשבור חידושים בשקט 60 יום לפני התקלה.</blockquote>
<p>זה מכסה את ה-certificates שהעולם רואה. זה מהשבת בבוקר שלנו היה פנימי.</p>`
      }
    },
    {
      h: { en: "The internal CA: rotating the thing everyone trusts", he: "ה-CA הפנימי: להחליף את מה שכולם סומכים עליו" },
      body: {
        en: `<p>An internal PKI has three layers, and each one is replaced at a different pace:</p>
<table><tr><th>Layer</th><th>Typical lifetime</th><th>Rotation</th></tr>
<tr><td>Root CA (trust anchor)</td><td>5-20 years, key offline/HSM</td><td>Rare, planned, needs <em>trust bundle overlap</em></td></tr>
<tr><td>Intermediate / issuing CA</td><td>1-3 years (mesh issuer often 1 year)</td><td>Yearly, the one teams forget</td></tr>
<tr><td>Workload (leaf) certs</td><td>Hours to days (Istio and Linkerd default ~24h)</td><td>Fully automatic</td></tr></table>
<p>Short-lived leaf certs are great, because a stolen one is soon worthless. But they make you <em>totally dependent</em> on the issuer. If the mesh's issuing CA expires, every renewal of a workload cert fails, and within ~24h every service-to-service call breaks at once. This is what happened to our cluster: the certificate that expired was the issuer's.</p>
<p>Replacing a CA sounds dangerous, because every client has to trust the new one before any server uses it. The solution is a <strong>trust-bundle overlap</strong>, a period in which clients trust both:</p>
<ol>
<li>Create the new CA. Distribute a bundle with the <strong>old + new</strong> roots to every client (trust-manager <code>Bundle</code>, mesh root config, OS trust store).</li>
<li>Wait until every workload has picked up the bundle. Verify it: check that pods restarted or files were reloaded.</li>
<li>Switch the issuer to sign with the new CA. The leaves rotate gradually.</li>
<li>After the longest leaf lifetime has passed, remove the old root from the bundle.</li>
</ol>
<p>To see where a pod stands in this process, ask the mesh which cert it presents and until when it's valid:</p>
<pre># who signed the cert this pod presents, and when does it expire?
$ istioctl proxy-config secret deploy/payments -n shop
RESOURCE NAME   TYPE         STATUS   VALID CERT   SERIAL NUMBER   NOT AFTER              NOT BEFORE
default         Cert Chain   ACTIVE   true         7c1e...         2026-11-15T09:02:11Z   2026-11-14T09:00:11Z
ROOTCA          CA           ACTIVE   true         a913...         2035-03-02T11:20:45Z   2025-03-04T11:20:45Z

$ linkerd check --proxy      # warns when the identity issuer / trust anchor nears expiry</pre>
<p>In this output the pod's own cert lives for one day, while the root has almost ten years. The number to look for in your cluster is the one in the middle, the issuer.</p>
<blockquote>⚠️ Production tip: in Linkerd and Istio setups with "bring your own CA", the issuer cert is a plain Secret that someone created during installation with a 1-year lifetime. Put it under cert-manager (and monitor it) on day one.</blockquote>
<p>Sometimes nothing has expired, and clients still refuse the certificate.</p>`,
        he: `<p>ל-PKI פנימי יש שלוש שכבות, וכל אחת מתחלפת בקצב אחר:</p>
<table><tr><th>שכבה</th><th>תוקף טיפוסי</th><th>רוטציה</th></tr>
<tr><td>Root CA (trust anchor)</td><td>5-20 שנה, המפתח offline או ב-HSM</td><td>נדירה, מתוכננת, צריכה <em>חפיפה ב-trust bundle</em></td></tr>
<tr><td>Intermediate / issuing CA</td><td>1-3 שנים (ה-issuer של mesh לרוב שנה)</td><td>שנתית, זו שצוותים שוכחים</td></tr>
<tr><td>Workload (leaf) certs</td><td>שעות עד ימים (ב-Istio וב-Linkerd ברירת המחדל בערך 24 שעות)</td><td>אוטומטית לגמרי</td></tr></table>
<p>leaf certs קצרי תוקף הם דבר מצוין, כי אחד שנגנב מאבד מהר את ערכו. אבל הם הופכים אותך <em>תלוי לגמרי</em> ב-issuer. אם ה-issuing CA של ה-mesh פג, כל חידוש של workload cert נכשל, ותוך כ-24 שעות כל הקריאות בין השירותים נשברות בבת אחת. זה מה שקרה ל-cluster שלנו: ה-certificate שפג היה של ה-issuer.</p>
<p>החלפת CA נשמעת מסוכנת, כי כל לקוח חייב לסמוך על החדש לפני שאיזשהו שרת משתמש בו. הפתרון הוא <strong>חפיפה ב-trust bundle</strong>, תקופה שבה הלקוחות סומכים על שניהם:</p>
<ol>
<li>יוצרים את ה-CA החדש ומפיצים bundle עם ה-roots <strong>ישן + חדש</strong> לכל הלקוחות (<code>Bundle</code> של trust-manager, הגדרת ה-root של ה-mesh, ה-trust store של מערכת ההפעלה).</li>
<li>מחכים שכל ה-workloads יקלטו את ה-bundle. מוודאים את זה: בודקים שה-Pods עלו מחדש או שהקבצים נטענו.</li>
<li>מעבירים את ה-issuer לחתום עם ה-CA החדש. ה-leafs מתחלפים בהדרגה.</li>
<li>אחרי שעבר התוקף של ה-leaf הארוך ביותר, מוציאים את ה-root הישן מה-bundle.</li>
</ol>
<p>כדי לראות איפה Pod נמצא בתהליך הזה, שאל את ה-mesh איזה cert הוא מציג ועד מתי הוא תקף:</p>
<pre># who signed the cert this pod presents, and when does it expire?
$ istioctl proxy-config secret deploy/payments -n shop
RESOURCE NAME   TYPE         STATUS   VALID CERT   SERIAL NUMBER   NOT AFTER              NOT BEFORE
default         Cert Chain   ACTIVE   true         7c1e...         2026-11-15T09:02:11Z   2026-11-14T09:00:11Z
ROOTCA          CA           ACTIVE   true         a913...         2035-03-02T11:20:45Z   2025-03-04T11:20:45Z

$ linkerd check --proxy      # warns when the identity issuer / trust anchor nears expiry</pre>
<p>בפלט הזה ה-cert של ה-Pod עצמו חי יום אחד, ול-root יש כמעט עשר שנים. המספר שכדאי לחפש ב-cluster שלך הוא זה שבאמצע, של ה-issuer.</p>
<blockquote>⚠️ טיפ לפרודקשן: בהתקנות של Linkerd ו-Istio עם "bring your own CA", ה-issuer cert הוא Secret רגיל שמישהו יצר בזמן ההתקנה עם תוקף של שנה. הכנס אותו ל-cert-manager (ונטר אותו) מהיום הראשון.</blockquote>
<p>לפעמים שום דבר לא פג, והלקוחות עדיין מסרבים ל-certificate.</p>`
      }
    },
    {
      h: { en: "\"It works in my browser\": chains and old roots", he: "\"אצלי בדפדפן זה עובד\": chains ו-roots ישנים" },
      body: {
        en: `<p>A <strong>missing intermediate</strong> gives the classic bug that works in the browser and fails in curl, Java or Python. A client trusts root CAs, and your leaf cert was signed by an intermediate, so somebody has to supply the link between them. Browsers can fetch it through the AIA extension or have it cached, and most TLS libraries can't. That's why the server must send <code>leaf + intermediate(s)</code> (never the root). Count the certificates in this output:</p>
<pre>$ openssl s_client -connect api.example.com:443 -servername api.example.com -showcerts &lt;/dev/null | grep -E '^ [0-9] s:|i:'
 0 s:CN = api.example.com
   i:C = US, O = Let's Encrypt, CN = R11
# only depth 0 → the intermediate is missing! Expect "1 s:... CN = R11"

$ curl https://api.example.com
curl: (60) SSL certificate problem: unable to get local issuer certificate

# fix for nginx: ssl_certificate must point to the FULL chain file
ssl_certificate     /etc/ssl/api/fullchain.pem;   # leaf first, then intermediate
ssl_certificate_key /etc/ssl/api/privkey.pem;</pre>
<p>There is only a depth 0 line, so the chain stops at the leaf, and curl says it can't find the issuer. The fix is one line in nginx, a file that contains the full chain.</p>
<p><strong>Root expiry events</strong> are a different story. They break <em>clients</em>, not servers, and especially old clients:</p>
<ul>
<li><strong>AddTrust External CA Root (30 May 2020)</strong>: Sectigo's old cross-sign root expired. Servers that still sent the expired cross-signed intermediate broke old OpenSSL/GnuTLS clients (Roku devices, payment integrations, curl on old distros), even though a valid path existed.</li>
<li><strong>Let's Encrypt DST Root CA X3 (30 Sep 2021)</strong>: the IdenTrust cross-sign expired. Clients with old trust stores, or with the path-building bug of OpenSSL 1.0.2, failed. Let's Encrypt kept old Android working with a cross-sign trick, but many IoT devices and old Java/Python containers broke.</li>
</ul>
<blockquote>💡 Real world: your container base image <em>is</em> a trust store (the <code>ca-certificates</code> package). A distroless image built in 2019 and never rebuilt will fail against servers that moved to new roots. Rebuild images regularly, and treat distrust announcements of root programs (e.g., Chrome distrusting a CA) as change notices for your clients.</blockquote>
<p>You're now prepared for almost everything. What's left is the morning when it happens anyway.</p>`,
        he: `<p><strong>Intermediate חסר</strong> יוצר את הבאג הקלאסי שעובד בדפדפן ונכשל ב-curl, ב-Java או ב-Python. הלקוח סומך על root CAs, וה-leaf cert שלך נחתם על ידי intermediate, ולכן מישהו צריך לספק את החוליה שביניהם. דפדפנים יודעים להביא אותה דרך ה-extension של AIA, או שהיא כבר שמורה אצלם, ורוב ספריות ה-TLS לא. לכן השרת חייב לשלוח <code>leaf + intermediate(s)</code> (אף פעם לא את ה-root). ספור את ה-certificates בפלט הזה:</p>
<pre>$ openssl s_client -connect api.example.com:443 -servername api.example.com -showcerts &lt;/dev/null | grep -E '^ [0-9] s:|i:'
 0 s:CN = api.example.com
   i:C = US, O = Let's Encrypt, CN = R11
# only depth 0 → the intermediate is missing! Expect "1 s:... CN = R11"

$ curl https://api.example.com
curl: (60) SSL certificate problem: unable to get local issuer certificate

# fix for nginx: ssl_certificate must point to the FULL chain file
ssl_certificate     /etc/ssl/api/fullchain.pem;   # leaf first, then intermediate
ssl_certificate_key /etc/ssl/api/privkey.pem;</pre>
<p>יש רק שורה של depth 0, כלומר ה-chain נעצר ב-leaf, ו-curl אומר שהוא לא מוצא את מי שהנפיק. התיקון הוא שורה אחת ב-nginx, קובץ שמכיל את ה-chain המלא.</p>
<p><strong>אירועי תפוגה של root</strong> הם סיפור אחר. הם שוברים <em>לקוחות</em>, לא שרתים, ובמיוחד לקוחות ישנים:</p>
<ul>
<li><strong>AddTrust External CA Root (30 במאי 2020)</strong>: ה-root הישן של Sectigo ל-cross-sign פג. שרתים שעדיין שלחו את ה-intermediate שנחתם ב-cross-sign ופג שברו לקוחות OpenSSL/GnuTLS ישנים (מכשירי Roku, אינטגרציות תשלומים, curl בהפצות ישנות), למרות שהיה מסלול תקין.</li>
<li><strong>DST Root CA X3 של Let's Encrypt (30 בספטמבר 2021)</strong>: ה-cross-sign של IdenTrust פג. לקוחות עם trust store ישן, או עם הבאג בבניית המסלול של OpenSSL 1.0.2, נכשלו. Let's Encrypt השאירו Android ישן עובד בעזרת טריק של cross-sign, אבל הרבה מכשירי IoT וקונטיינרים ישנים של Java/Python נשברו.</li>
</ul>
<blockquote>💡 מהשטח: ה-base image של הקונטיינר שלך <em>הוא</em> trust store (החבילה <code>ca-certificates</code>). image של distroless שנבנה ב-2019 ולא נבנה מחדש ייכשל מול שרתים שעברו ל-roots חדשים. בנה images מחדש באופן קבוע, והתייחס להודעות distrust של root programs (למשל Chrome שמפסיק לסמוך על CA) כהודעות שינוי ללקוחות שלך.</blockquote>
<p>אתה מוכן עכשיו כמעט לכול. מה שנשאר הוא הבוקר שבו זה קורה בכל זאת.</p>`
      }
    },
    {
      h: { en: "The runbook for the morning it happens", he: "ה-runbook לבוקר שבו זה קורה" },
      body: {
        en: `<p>Keep this one next to your alerts. Step 1 is there because the first guess is often wrong: the certificate that expired may be the intermediate or the client's, and sometimes the cert is fine and the clock is not.</p>
<pre>1. CONFIRM   openssl s_client ... | openssl x509 -noout -dates -issuer
             Errors look like: "x509: certificate has expired or is not yet valid",
             "CERT_HAS_EXPIRED", "PKIX path validation failed", "SSL routines::certificate expired"
             Check WHICH cert: leaf? intermediate? client cert (mTLS)? And check the clock (NTP)!
2. FIND      Where is it stored and who issues it? (cert-manager Certificate, ACM, Secret, keystore, LB)
3. RENEW     cert-manager:   cmctl renew &lt;cert&gt; -n &lt;ns&gt;
             ACM imported:   re-import; ACM-issued renews itself (if validation records still exist)
             internal CA:    issue from the CA with the same SANs, correct chain
4. DEPLOY    Make the process load it: rollout restart, nginx -s reload, envoy SDS, LB listener update
5. VERIFY    From a CLIENT's point of view (curl -v, openssl s_client), and SLIs recover
6. SWEEP     Query inventory for anything else expiring in the next 30 days — expiries cluster
             (everything created by the same person on the same day expires on the same day)
7. FOLLOW-UP Automate this cert, add it to monitoring, postmortem</pre>
<p>Two steps are easy to forget under pressure. DEPLOY, because a renewed cert does nothing until the process loads it. And SWEEP, because certificates that were created on the same day also expire on the same day, so another one may be due this week.</p>
<blockquote>⚠️ Production tip: never "fix" an expired internal cert by disabling verification (<code>InsecureSkipVerify</code>, <code>verify=False</code>, <code>-k</code>). The workaround always outlives the incident, and it turns mTLS into encryption without authentication.</blockquote>
<p>Our Saturday could have been an ordinary one. An inventory would have listed the issuer cert, an alert would have opened a ticket weeks earlier, and with cert-manager even the ticket would have been unnecessary.</p>
<p>What to remember: list everything, alert relative to the lifetime, let ACME do the renewing, and check from the client's side that the new cert is really being served. For how ingress, DNS and certificates fit together in a cluster, continue with <a href="#/lesson/k8s-ingress-certs-dns">Ingress, certificates and DNS</a>. For the cryptography behind the chain, see <a href="#/lesson/pr-applied-crypto-pki">applied crypto and PKI</a>.</p>`,
        he: `<p>שמור את זה ליד ה-alerts שלך. צעד 1 נמצא שם כי הניחוש הראשון שגוי לא פעם: ייתכן שמה שפג הוא ה-intermediate או ה-cert של הלקוח, ולפעמים ה-cert בסדר והשעון לא.</p>
<pre>1. CONFIRM   openssl s_client ... | openssl x509 -noout -dates -issuer
             Errors look like: "x509: certificate has expired or is not yet valid",
             "CERT_HAS_EXPIRED", "PKIX path validation failed", "SSL routines::certificate expired"
             Check WHICH cert: leaf? intermediate? client cert (mTLS)? And check the clock (NTP)!
2. FIND      Where is it stored and who issues it? (cert-manager Certificate, ACM, Secret, keystore, LB)
3. RENEW     cert-manager:   cmctl renew &lt;cert&gt; -n &lt;ns&gt;
             ACM imported:   re-import; ACM-issued renews itself (if validation records still exist)
             internal CA:    issue from the CA with the same SANs, correct chain
4. DEPLOY    Make the process load it: rollout restart, nginx -s reload, envoy SDS, LB listener update
5. VERIFY    From a CLIENT's point of view (curl -v, openssl s_client), and SLIs recover
6. SWEEP     Query inventory for anything else expiring in the next 30 days — expiries cluster
             (everything created by the same person on the same day expires on the same day)
7. FOLLOW-UP Automate this cert, add it to monitoring, postmortem</pre>
<p>שני צעדים קל לשכוח תחת לחץ. DEPLOY, כי cert שחודש לא עושה כלום עד שהתהליך טוען אותו. ו-SWEEP, כי certificates שנוצרו באותו יום גם פגים באותו יום, אז אולי עוד אחד עומד לפוג השבוע.</p>
<blockquote>⚠️ טיפ לפרודקשן: אף פעם אל "תתקן" cert פנימי שפג על ידי ביטול האימות (<code>InsecureSkipVerify</code>, <code>verify=False</code>, <code>-k</code>). המעקף הזה תמיד שורד את האינסידנט, והוא הופך mTLS להצפנה בלי אימות זהות.</blockquote>
<p>השבת שלנו הייתה יכולה להיות שבת רגילה. ב-inventory היה מופיע ה-cert של ה-issuer, alert היה פותח ticket שבועות קודם, ועם cert-manager גם ה-ticket היה מיותר.</p>
<p>מה לזכור: רשום הכול, הגדר alerts ביחס לתוקף, תן ל-ACME לחדש, ובדוק מהצד של הלקוח שה-cert החדש באמת מוגש. כדי לראות איך ingress, DNS ו-certificates מתחברים בתוך cluster, המשך אל השיעור על <a href="#/lesson/k8s-ingress-certs-dns">Ingress, certificates ו-DNS</a>. על הקריפטוגרפיה שמאחורי ה-chain קרא בשיעור על <a href="#/lesson/pr-applied-crypto-pki">קריפטו יישומי ו-PKI</a>.</p>`
      }
    }
  ],
  diagram: "inventory (CT logs, scanners, k8s Secrets, LBs) -> monitor (blackbox probe_ssl_earliest_cert_expiry, x509 exporter) -> automate (ACME / cert-manager / internal CA) -> reload (restart, SDS) -> verify from client",
  handsOn: [
    { cmd: "echo | openssl s_client -connect github.com:443 -servername github.com 2>/dev/null | openssl x509 -noout -dates -issuer -subject", what: { en: "Read a real cert's validity window and issuer.", he: "לקרוא את חלון התוקף וה-issuer של cert אמיתי." } },
    { cmd: "echo | openssl s_client -connect github.com:443 -servername github.com -showcerts 2>/dev/null | grep -E '^ [0-9] s:'", what: { en: "Count the certs the server sends: you should see the leaf (0) and at least one intermediate (1).", he: "לספור את ה-certs שהשרת שולח: אתה אמור לראות את ה-leaf (0) ולפחות intermediate אחד (1)." } },
    { cmd: "kubectl get secrets -A --field-selector type=kubernetes.io/tls -o json | jq -r '.items[] | .metadata.namespace + \"/\" + .metadata.name' | head", what: { en: "Start an inventory: list every TLS Secret in the cluster, then check each with openssl x509 -enddate.", he: "להתחיל inventory: לרשום כל TLS Secret ב-cluster, ואז לבדוק כל אחד עם openssl x509 -enddate." } },
    { cmd: "curl -s 'https://crt.sh/?q=example.com&output=json' | jq -r '.[].not_after' | sort | head", what: { en: "Use Certificate Transparency logs to find public certs for your domain you didn't know existed.", he: "להשתמש ב-Certificate Transparency logs כדי למצוא certs ציבוריים לדומיין שלך שלא ידעת שקיימים." } }
  ],
  mnemonic: {
    en: "\"Find it, watch it, automate it, reload it.\" A renewed cert nobody loaded is still an expired cert.",
    he: "\"למצוא, לנטר, לאטמט, לטעון מחדש.\" cert שחודש ואף אחד לא טען אותו הוא עדיין cert שפג."
  },
  pitfalls: [
    { en: "Alerting only on the leaf: an expiring intermediate or mesh issuing CA takes everything down at once.", he: "alert רק על ה-leaf: intermediate או issuing CA של ה-mesh שפג מפיל הכל בבת אחת." },
    { en: "Renewing the cert but not reloading the process (Java keystores, nginx without reload, apps reading certs once at startup).", he: "לחדש את ה-cert אבל לא לטעון מחדש את התהליך (Java keystores, nginx בלי reload, אפליקציות שקוראות certs פעם אחת ב-startup)." },
    { en: "Serving only the leaf certificate: browsers cope via AIA, but curl, Java, Go and mobile clients fail.", he: "להגיש רק את ה-leaf: דפדפנים מסתדרים דרך AIA, אבל curl, Java, Go ולקוחות mobile נכשלים." },
    { en: "Disabling TLS verification as a 'temporary' fix — it's never temporary.", he: "לבטל אימות TLS כפתרון 'זמני' — זה אף פעם לא זמני." }
  ],
  interview: [
    { q: { en: "Public cert lifetimes drop to 47 days by 2029. What changes for an ops team?", he: "תוקף ה-certs הציבוריים יורד ל-47 יום עד 2029. מה משתנה לצוות ops?" },
      a: { en: "Renewals become roughly monthly, so every cert must be issued and deployed via automation (ACME, cloud-managed certs like ACM, cert-manager). Inventory and monitoring become mandatory, appliances and SaaS that need manual upload must be replaced or fronted by something automatable, and the ACME path itself (DNS API credentials, HTTP-01 reachability) becomes a monitored production dependency.", he: "חידושים הופכים לבערך חודשיים, אז כל cert חייב להיות מונפק ונפרס דרך אוטומציה (ACME, certs מנוהלים בענן כמו ACM, cert-manager). inventory וניטור הופכים לחובה, appliances ו-SaaS שדורשים העלאה ידנית צריך להחליף או לשים לפניהם משהו שאפשר לאטמט, ומסלול ה-ACME עצמו (credentials ל-API של ה-DNS, נגישות HTTP-01) הופך לתלות production שמנוטרת." } },
    { q: { en: "How do you rotate an internal root CA used for mTLS without downtime?", he: "איך מחליפים root CA פנימי של mTLS בלי downtime?" },
      a: { en: "Trust-bundle overlap: distribute old+new roots to all clients first, verify every workload loaded it, then switch issuance to the new CA, wait for the longest leaf lifetime so all leaves are re-signed, and only then remove the old root.", he: "חפיפה ב-trust bundle: קודם מפיצים root ישן + חדש לכל הלקוחות, מוודאים שכל workload טען אותו, ואז מעבירים את ההנפקה ל-CA החדש, מחכים את התוקף של ה-leaf הכי ארוך כדי שכל ה-leafs ייחתמו מחדש, ורק אז מוציאים את ה-root הישן." } }
  ],
  quiz: [
    { q: { en: "Your site works in Chrome but curl says 'unable to get local issuer certificate'. Most likely cause?", he: "האתר עובד ב-Chrome אבל curl אומר 'unable to get local issuer certificate'. מה הסיבה הסבירה?" },
      options: [
        { en: "The certificate has expired", he: "ה-certificate פג" },
        { en: "The server isn't sending the intermediate certificate; Chrome fetches it via AIA, curl doesn't", he: "השרת לא שולח את ה-intermediate; Chrome מביא אותו דרך AIA, ו-curl לא" },
        { en: "curl doesn't support TLS 1.3", he: "curl לא תומך ב-TLS 1.3" },
        { en: "DNS is misconfigured", he: "ה-DNS מוגדר לא נכון" }
      ], answer: 1,
      explain: { en: "Serve the full chain (leaf + intermediates). Check with openssl s_client -showcerts.", he: "מגישים את כל ה-chain (leaf + intermediates). בודקים עם openssl s_client -showcerts." } },
    { q: { en: "What does blackbox exporter's probe_ssl_earliest_cert_expiry report?", he: "מה מדווח probe_ssl_earliest_cert_expiry של blackbox exporter?" },
      options: [
        { en: "Days until the leaf expires", he: "ימים עד שה-leaf פג" },
        { en: "The Unix timestamp of the earliest notAfter among the certs in the presented chain", he: "ה-Unix timestamp של ה-notAfter המוקדם ביותר מבין ה-certs ב-chain שהוצג" },
        { en: "Whether OCSP stapling is enabled", he: "האם OCSP stapling מופעל" },
        { en: "The issue date of the root CA", he: "תאריך ההנפקה של ה-root CA" }
      ], answer: 1,
      explain: { en: "It's a timestamp in seconds, so you alert on (probe_ssl_earliest_cert_expiry - time()) / 86400 &lt; N days. It covers intermediates too.", he: "זה timestamp בשניות, אז עושים alert על (probe_ssl_earliest_cert_expiry - time()) / 86400 &lt; N ימים. זה מכסה גם intermediates." } },
    { q: { en: "Under CA/B Forum ballot SC-081, what is the maximum lifetime of a public TLS certificate issued after 15 March 2029?", he: "לפי ballot SC-081 של ה-CA/B Forum, מה התוקף המקסימלי של certificate ציבורי שהונפק אחרי 15 במרץ 2029?" },
      options: [
        { en: "398 days", he: "398 יום" },
        { en: "200 days", he: "200 יום" },
        { en: "90 days", he: "90 יום" },
        { en: "47 days", he: "47 יום" }
      ], answer: 3,
      explain: { en: "The schedule is 200 days (Mar 2026), 100 days (Mar 2027), 47 days (Mar 2029).", he: "לוח הזמנים: 200 יום (מרץ 2026), 100 יום (מרץ 2027), 47 יום (מרץ 2029)." } },
    { q: { en: "cert-manager shows the Certificate as Ready with a new expiry date, but clients still see the old cert. What's broken?", he: "cert-manager מראה שה-Certificate הוא Ready עם תאריך תפוגה חדש, אבל לקוחות עדיין רואים את ה-cert הישן. מה שבור?" },
      options: [
        { en: "The ACME challenge", he: "ה-ACME challenge" },
        { en: "The workload never reloaded the updated Secret (reads it once at startup, or a stale keystore copy)", he: "ה-workload אף פעם לא טען מחדש את ה-Secret המעודכן (קורא אותו פעם אחת ב-startup, או עותק ישן של keystore)" },
        { en: "The root CA expired", he: "ה-root CA פג" },
        { en: "Certificate Transparency rejected it", he: "Certificate Transparency דחה אותו" }
      ], answer: 1,
      explain: { en: "Renewal and deployment are separate steps. Use hot reload, Reloader-style restarts, or SDS, and monitor the cert actually being served.", he: "חידוש ופריסה הם שני שלבים נפרדים. משתמשים ב-hot reload, ב-restart בסגנון Reloader, או ב-SDS, ומנטרים את ה-cert שבאמת מוגש." } }
  ],
  related: ["pr-applied-crypto-pki", "k8s-ingress-certs-dns", "net-http-tls", "staff-service-mesh", "obs-alerting"]
});

INFRA.lessons.push({
  id: "rel-incident-comms",
  track: "reliability",
  order: 32,
  icon: "📣",
  level: 2,
  minutes: 14,
  title: { en: "Incident Communication", he: "תקשורת בזמן אינסידנט" },
  tldr: {
    en: "During an incident, silence is interpreted as incompetence: publish early, say what users experience (not your guesses about causes), commit to the next update time and keep it — and give communication its own owner so the people fixing things can keep fixing.",
    he: "בזמן אינסידנט, שתיקה נתפסת כחוסר שליטה: מפרסמים מוקדם, אומרים מה המשתמשים חווים (לא ניחושים על הסיבה), מתחייבים לשעת העדכון הבא ועומדים בה — ונותנים לתקשורת owner משלה כדי שמי שמתקן ימשיך לתקן."
  },
  intro: {
    en: `<p>Card payments in Europe have been failing for forty minutes. Five engineers are on a call and are close to finding the reason. Meanwhile support has dozens of open tickets and no answer to give, a customer has posted a screenshot on social media, and the CEO joins the call to ask when it will be fixed. The technical work is going well, and from the outside it looks as if nobody noticed the outage.</p>
<p>People can live with bad news. What they can't stand is not knowing. In this lesson we'll replay that incident with the messages it should have had: who writes, to whom, how often, and in which words. By the end you'll have templates for a status page, an internal update and an executive summary, and you'll know which sentences to keep out of all three.</p>`,
    he: `<p>תשלומים בכרטיס אשראי באירופה נכשלים כבר ארבעים דקות. חמישה מהנדסים בשיחה, והם קרובים למצוא את הסיבה. בינתיים ל-support יש עשרות פניות פתוחות ואין להם מה לענות, לקוח פרסם צילום מסך ברשת חברתית, וה-CEO מצטרף לשיחה כדי לשאול מתי זה יתוקן. העבודה הטכנית מתקדמת יפה, ומבחוץ זה נראה כאילו אף אחד לא שם לב להשבתה.</p>
<p>אנשים יכולים לחיות עם חדשות רעות. מה שהם לא סובלים זה לא לדעת. בשיעור הזה נריץ מחדש את אותו אינסידנט, עם ההודעות שהיו צריכות לצאת בו: מי כותב, למי, כל כמה זמן ובאילו מילים. בסוף יהיו לך תבניות ל-status page, לעדכון פנימי ולסיכום להנהלה, ותדע אילו משפטים להשאיר מחוץ לשלושתם.</p>`
  },
  analogy: {
    en: "A flight delay. The airline that announces 'technical issue, we'll update you at 14:30' and actually updates at 14:30 keeps passengers calm even if the delay grows to three hours. The airline that says nothing for 90 minutes has a riot at the gate, even if the delay ends up shorter. Passengers can tolerate bad news; they can't tolerate not knowing.",
    he: "עיכוב בטיסה. חברת התעופה שמודיעה 'תקלה טכנית, נעדכן ב-14:30' ובאמת מעדכנת ב-14:30 שומרת על הנוסעים רגועים גם אם העיכוב מתארך לשלוש שעות. חברה ששותקת 90 דקות מקבלת מהומה בשער, גם אם העיכוב בסוף קצר יותר. נוסעים יכולים לסבול חדשות רעות; הם לא יכולים לסבול לא לדעת."
  },
  sections: [
    {
      h: { en: "Who writes, and to whom?", he: "מי כותב, ולמי?" },
      body: {
        en: `<p>Not the person who is fixing it. The Incident Commander owns the response, and a separate <strong>Communications Lead</strong> owns the updates, because nobody can debug and write customer-safe text at the same time.</p>
<p>How much to say depends on the severity. Agree on a table like this one before you need it:</p>
<table><tr><th>Severity</th><th>Internal</th><th>Customers</th><th>Execs</th><th>Cadence</th></tr>
<tr><td>SEV1 (major outage, data risk)</td><td>#inc channel + eng-wide announce, support leads</td><td>Status page within 10-15 min, proactive email to affected enterprise accounts</td><td>Page the exec on-call; CEO informed within 30 min</td><td>Every 30 min (even "no change")</td></tr>
<tr><td>SEV2 (partial degradation)</td><td>#inc channel, owning teams, support</td><td>Status page if customer-visible</td><td>Summary to VP Eng</td><td>Every 60 min</td></tr>
<tr><td>SEV3 (minor, workaround exists)</td><td>Team channel</td><td>Usually none, support macro if asked</td><td>None</td><td>At resolution</td></tr></table>
<p>Notice the cadence for SEV1: every 30 minutes, even when the message is "no change". An update without news still says that somebody is on it.</p>
<p>At three in the morning nobody will remember this table, so wire it into your incident tooling (incident.io, FireHydrant, PagerDuty, Rootly). Declaring a SEV1 should automatically create the channel, page the Comms Lead and open a status-page draft.</p>
<blockquote>💡 Real world: when in doubt, post. A status-page notice about something that turns out to be minor costs almost nothing. A wave of customers who discover an outage on social media before you acknowledge it costs trust that takes months to rebuild.</blockquote>
<p>The Comms Lead opens the draft. What goes in it?</p>`,
        he: `<p>לא מי שמתקן. ה-Incident Commander אחראי על הטיפול, ו-<strong>Communications Lead</strong> נפרד אחראי על העדכונים, כי אף אחד לא יכול לדבג ובאותו זמן לכתוב טקסט שבטוח לשלוח ללקוחות.</p>
<p>כמה לספר תלוי בחומרה. הסכימו על טבלה כזאת לפני שצריך אותה:</p>
<table><tr><th>חומרה</th><th>פנימי</th><th>לקוחות</th><th>הנהלה</th><th>תדירות</th></tr>
<tr><td>SEV1 (השבתה, סיכון ל-data)</td><td>ערוץ #inc והודעה לכל ההנדסה, ראשי ה-support</td><td>Status page תוך 10-15 דקות, מייל יזום ללקוחות enterprise שנפגעו</td><td>page ל-exec on-call; ה-CEO מעודכן תוך 30 דקות</td><td>כל 30 דקות (גם "אין שינוי")</td></tr>
<tr><td>SEV2 (פגיעה חלקית)</td><td>ערוץ #inc, הצוותים הרלוונטיים, support</td><td>Status page אם הלקוחות מרגישים</td><td>סיכום ל-VP Eng</td><td>כל 60 דקות</td></tr>
<tr><td>SEV3 (קטן, יש workaround)</td><td>ערוץ הצוות</td><td>בדרך כלל כלום, macro ל-support אם שואלים</td><td>אין</td><td>בסגירה</td></tr></table>
<p>שים לב לתדירות ב-SEV1: כל 30 דקות, גם כשההודעה היא "אין שינוי". עדכון בלי חדשות עדיין אומר שמישהו מטפל בזה.</p>
<p>בשלוש לפנות בוקר אף אחד לא יזכור את הטבלה, אז חווט אותה לתוך כלי האינסידנטים (incident.io, FireHydrant, PagerDuty, Rootly). הכרזה על SEV1 צריכה ליצור אוטומטית את הערוץ, לשלוח page ל-Comms Lead ולפתוח טיוטה ב-status page.</p>
<blockquote>💡 מהשטח: בספק, מפרסמים. הודעה ב-status page על משהו שהתברר כקטן עולה כמעט כלום. גל של לקוחות שמגלים השבתה ברשתות החברתיות לפני שהודית בה עולה אמון, ואותו בונים מחדש חודשים.</blockquote>
<p>ה-Comms Lead פותח את הטיוטה. מה כותבים בה?</p>`
      }
    },
    {
      h: { en: "The status page: four answers and a time", he: "ה-status page: ארבע תשובות ושעה" },
      body: {
        en: `<p>Most status pages (Atlassian Statuspage, instatus, Better Stack) use the same lifecycle: <strong>Investigating → Identified → Monitoring → Resolved</strong>. Next to it, each component has a state: <em>Operational / Degraded performance / Partial outage / Major outage</em>.</p>
<p>A good update answers four questions: <strong>what's affected, who's affected, what we're doing, and when the next update is</strong>. Here is our incident from start to finish. Read it as a customer, and look for the four answers in each message:</p>
<pre>[Investigating] 14:07 UTC
We're seeing elevated errors when checking out with credit cards in Europe.
Some payments may fail; no charges are made for failed attempts.
PayPal and existing subscriptions are not affected.
Next update by 14:40 UTC.

[Identified] 14:38 UTC
We've identified the issue in a component that connects to our payment provider
and are rolling out a fix. About 30% of card checkouts in Europe are failing.
Next update by 15:10 UTC.

[Monitoring] 15:02 UTC
A fix has been deployed and card checkouts are succeeding again.
We're monitoring closely. If a payment failed between 13:52 and 14:58 UTC,
you can safely retry it.

[Resolved] 15:45 UTC
This incident is resolved. Card checkouts in Europe were degraded from
13:52 to 14:58 UTC. We'll publish a summary of what happened within 5 business days.</pre>
<p>You never learn from it what broke inside, and as a customer you don't miss it. You do learn whether you were charged, whether PayPal works, and when to come back. These are the rules behind the text:</p>
<ul>
<li>Describe <strong>symptoms in the user's terms</strong> ("payments may fail"), not internals ("pgbouncer pool exhausted on shard 3").</li>
<li><strong>Always state the time of the next update</strong>, and beat it. Missing your own deadline is worse than a long gap that you announced.</li>
<li>Say what is <strong>not</strong> affected. It takes load off support.</li>
<li>Tell people what to <strong>do</strong>: retry, wait, or use a workaround.</li>
<li>Use UTC (or show the user's local time). "3pm" means nothing to customers around the world.</li>
</ul>
<blockquote>⚠️ Production tip: host the status page on infrastructure that doesn't share your failure domain. The classic lesson is from 2017, when AWS's own status dashboard couldn't show the S3 outage properly because it depended on S3.</blockquote>
<p>Customers know what they need. Your colleagues need something else.</p>`,
        he: `<p>רוב ה-status pages (Atlassian Statuspage, instatus, Better Stack) משתמשים באותו מחזור חיים: <strong>Investigating → Identified → Monitoring → Resolved</strong>. לידו, לכל רכיב יש מצב: <em>Operational / Degraded performance / Partial outage / Major outage</em>.</p>
<p>עדכון טוב עונה על ארבע שאלות: <strong>מה נפגע, מי נפגע, מה אנחנו עושים, ומתי העדכון הבא</strong>. הנה האינסידנט שלנו מהתחלה ועד הסוף. קרא אותו כמו לקוח, וחפש בכל הודעה את ארבע התשובות:</p>
<pre>[Investigating] 14:07 UTC
We're seeing elevated errors when checking out with credit cards in Europe.
Some payments may fail; no charges are made for failed attempts.
PayPal and existing subscriptions are not affected.
Next update by 14:40 UTC.

[Identified] 14:38 UTC
We've identified the issue in a component that connects to our payment provider
and are rolling out a fix. About 30% of card checkouts in Europe are failing.
Next update by 15:10 UTC.

[Monitoring] 15:02 UTC
A fix has been deployed and card checkouts are succeeding again.
We're monitoring closely. If a payment failed between 13:52 and 14:58 UTC,
you can safely retry it.

[Resolved] 15:45 UTC
This incident is resolved. Card checkouts in Europe were degraded from
13:52 to 14:58 UTC. We'll publish a summary of what happened within 5 business days.</pre>
<p>אי אפשר ללמוד מזה מה נשבר בפנים, וכלקוח זה לא חסר לך. אתה כן לומד אם חויבת, אם PayPal עובד, ומתי לחזור. אלה החוקים שמאחורי הטקסט:</p>
<ul>
<li>מתארים <strong>סימפטומים במונחים של המשתמש</strong> ("תשלומים עלולים להיכשל"), לא פרטים פנימיים ("ה-pool של pgbouncer נגמר ב-shard 3").</li>
<li><strong>תמיד מציינים את שעת העדכון הבא</strong>, ומקדימים אותה. לפספס דדליין שקבעת בעצמך גרוע יותר מפער ארוך שהודעת עליו.</li>
<li>אומרים מה <strong>לא</strong> נפגע. זה מוריד עומס מה-support.</li>
<li>אומרים לאנשים מה <strong>לעשות</strong>: לנסות שוב, לחכות, או להשתמש ב-workaround.</li>
<li>משתמשים ב-UTC (או מציגים את השעה המקומית של המשתמש). "בשלוש" לא אומר כלום ללקוחות בכל העולם.</li>
</ul>
<blockquote>⚠️ טיפ לפרודקשן: ארח את ה-status page על תשתית שלא חולקת איתך failure domain. השיעור הקלאסי הוא מ-2017, כשדשבורד הסטטוס של AWS עצמה לא הצליח להציג כמו שצריך את השבתת S3, כי הוא היה תלוי ב-S3.</blockquote>
<p>הלקוחות יודעים מה שהם צריכים. הקולגות שלך צריכים משהו אחר.</p>`
      }
    },
    {
      h: { en: "Updates for colleagues and for management", he: "עדכונים לקולגות ולהנהלה" },
      body: {
        en: `<p>Internal updates can be technical, but they still need a fixed structure, so that someone who joins late can catch up without asking "what's going on?" in the channel. This is the same incident at 14:40:</p>
<pre>:rotating_light: SEV1 — EU card checkout failures — update #3 (14:40 UTC)
IC: @dana   Comms: @yossi   Ops: @avi, @maya   Bridge: meet.example/inc-4821
Impact:   ~30% of EU card checkouts failing since 13:52 (≈ 1,900 failed orders, ~€140k GMV at risk)
Status:   IDENTIFIED — payments-gateway connection pool to PSP exhausted after 13:45 deploy
Doing:    rollback of payments-gateway v2.31 → v2.30 in progress (ETA 14:50)
Next:     verify success rate &gt; 99%, then decide on retry job for failed orders
Need:     nobody else deploy payments-* until all-clear
Next update: 15:10 UTC</pre>
<p>The most useful line for the rest of the company is <code>Need</code>: it tells everybody what not to do.</p>
<p>Executives read the same event with other questions: <strong>what's the business impact, how exposed are the customers, how sure are we about the ETA, and do they need to do something</strong> (call a big customer, approve a decision). Three to five lines without jargon are enough:</p>
<pre>Checkout for card payments in Europe is partly down since 13:52 (about 1 in 3 fail).
Cause found (today's release), rollback underway, expect recovery by ~15:00.
Money: ~€140k in orders delayed; customers can retry, nothing is double-charged.
No action needed from you. Two enterprise accounts informed by their CSMs.</pre>
<p>The pool, the version number and the rollback details are gone. What stayed is money, time and "No action needed from you".</p>
<blockquote>💡 Real world: a common anti-pattern is executives who join the war-room bridge and ask for an ETA every five minutes. The best defense is a reliable update cadence. Give them a predictable channel, and they stay out of the responders' way.</blockquote>
<p>All these messages were careful with words. Which words, exactly, are dangerous?</p>`,
        he: `<p>עדכונים פנימיים יכולים להיות טכניים, אבל גם הם צריכים מבנה קבוע, כדי שמי שמצטרף מאוחר יוכל להשלים פערים בלי לשאול בערוץ "מה קורה?". זה אותו אינסידנט ב-14:40:</p>
<pre>:rotating_light: SEV1 — EU card checkout failures — update #3 (14:40 UTC)
IC: @dana   Comms: @yossi   Ops: @avi, @maya   Bridge: meet.example/inc-4821
Impact:   ~30% of EU card checkouts failing since 13:52 (≈ 1,900 failed orders, ~€140k GMV at risk)
Status:   IDENTIFIED — payments-gateway connection pool to PSP exhausted after 13:45 deploy
Doing:    rollback of payments-gateway v2.31 → v2.30 in progress (ETA 14:50)
Next:     verify success rate &gt; 99%, then decide on retry job for failed orders
Need:     nobody else deploy payments-* until all-clear
Next update: 15:10 UTC</pre>
<p>השורה הכי שימושית לשאר החברה היא <code>Need</code>: היא אומרת לכולם מה לא לעשות.</p>
<p>מנהלים קוראים את אותו אירוע עם שאלות אחרות: <strong>מה ההשפעה העסקית, כמה הלקוחות חשופים, כמה אנחנו בטוחים ב-ETA, והאם הם צריכים לעשות משהו</strong> (להתקשר ללקוח גדול, לאשר החלטה). מספיקות שלוש עד חמש שורות בלי ז'רגון:</p>
<pre>Checkout for card payments in Europe is partly down since 13:52 (about 1 in 3 fail).
Cause found (today's release), rollback underway, expect recovery by ~15:00.
Money: ~€140k in orders delayed; customers can retry, nothing is double-charged.
No action needed from you. Two enterprise accounts informed by their CSMs.</pre>
<p>ה-pool, מספר הגרסה ופרטי ה-rollback נעלמו. נשארו כסף, זמן ו"אתם לא צריכים לעשות כלום".</p>
<blockquote>💡 מהשטח: anti-pattern נפוץ הוא מנהלים שמצטרפים ל-bridge של ה-war room ושואלים על ETA כל חמש דקות. ההגנה הכי טובה היא תדירות עדכונים קבועה ואמינה. תן להם ערוץ צפוי, והם לא יפריעו למי שמטפל.</blockquote>
<p>כל ההודעות האלה נזהרו במילים. אילו מילים, בעצם, מסוכנות?</p>`
      }
    },
    {
      h: { en: "Sentences you'll regret", he: "משפטים שתתחרט עליהם" },
      body: {
        en: `<p>Under pressure it's tempting to name a culprit, a cause or a time. Each row below is a sentence that somebody really wants to write at that moment, and a version that will still be true tomorrow:</p>
<table><tr><th>Don't write</th><th>Write instead</th><th>Why</th></tr>
<tr><td>"An engineer pushed a bad config"</td><td>"A configuration change caused..."</td><td>Blameless externally <em>and</em> internally; systems allowed it</td></tr>
<tr><td>"AWS is down"</td><td>"We're seeing errors from an upstream provider and are working with them"</td><td>Until the provider confirms, you might be wrong — and it reads as deflection</td></tr>
<tr><td>"Root cause: DNS"</td><td>"We've identified a likely cause and are applying a fix"</td><td>Early root-cause claims get retracted; retractions destroy credibility</td></tr>
<tr><td>"Fixed in 10 minutes"</td><td>"Next update by 14:40"</td><td>Commit to updates, not to ETAs you don't control</td></tr>
<tr><td>"No data was affected"</td><td>"We have no indication that data was accessed; investigation is ongoing"</td><td>Absolute statements become legal liabilities if later proven wrong</td></tr>
<tr><td>"We apologize for any inconvenience"</td><td>"We're sorry — we know checkout is critical for your business"</td><td>Specific, sincere, owns the impact</td></tr></table>
<p>What the left column has in common is certainty that you don't have yet. A retracted root cause or a missed ETA costs more trust than admitting that you're still checking. The same goes for blame: write what changed, not who changed it, inside the company as well.</p>
<blockquote>⚠️ Production tip: anything that might be a <strong>security incident</strong> (unauthorized access, data exposure) goes through security and legal before a single public word. In availability incidents speed matters most. In security incidents, accuracy and legal privilege matter most.</blockquote>
<p>At 15:45 the incident is resolved, and one message is still missing.</p>`,
        he: `<p>תחת לחץ מפתה לנקוב באשם, בסיבה או בשעה. כל שורה כאן היא משפט שמישהו באמת רוצה לכתוב ברגע כזה, ולידו גרסה שתהיה נכונה גם מחר:</p>
<table><tr><th>לא לכתוב</th><th>לכתוב במקום</th><th>למה</th></tr>
<tr><td>"מהנדס דחף config שבור"</td><td>"שינוי configuration גרם ל..."</td><td>blameless גם החוצה <em>וגם</em> פנימה; המערכת אפשרה את זה</td></tr>
<tr><td>"AWS נפל"</td><td>"אנחנו רואים שגיאות מספק upstream ועובדים מולו"</td><td>עד שהספק מאשר, אתה עלול לטעות — וזה נשמע כמו התחמקות</td></tr>
<tr><td><bdi dir="ltr">"Root cause: DNS"</bdi></td><td>"זיהינו סיבה סבירה ומיישמים תיקון"</td><td>חוזרים בהם מטענות root cause מוקדמות, וזה הורס אמינות</td></tr>
<tr><td>"יתוקן תוך 10 דקות"</td><td>"העדכון הבא עד 14:40"</td><td>מתחייבים לעדכונים, לא ל-ETA שאתה לא שולט בו</td></tr>
<tr><td>"שום data לא נפגע"</td><td>"אין לנו אינדיקציה שהייתה גישה ל-data; החקירה נמשכת"</td><td>הצהרות מוחלטות הופכות לחבות משפטית אם יתברר שטעית</td></tr>
<tr><td>"אנו מתנצלים על אי הנוחות"</td><td>"אנחנו מצטערים — אנחנו יודעים ש-checkout קריטי לעסק שלך"</td><td>ספציפי, כן, לוקח אחריות על ההשפעה</td></tr></table>
<p>מה שמשותף לעמודה הראשונה הוא ודאות שעדיין אין לך. root cause שחזרת בך ממנו או ETA שפספסת עולים יותר אמון מאשר להודות שאתם עדיין בודקים. כך גם עם אשמה: כתוב מה השתנה, לא מי שינה, גם בתוך החברה.</p>
<blockquote>⚠️ טיפ לפרודקשן: כל דבר שעלול להיות <strong>אירוע אבטחה</strong> (גישה לא מורשית, חשיפת data) עובר דרך security ו-legal לפני מילה אחת בפומבי. באינסידנטים של זמינות המהירות הכי חשובה. באירועי אבטחה הדיוק וה-legal privilege הכי חשובים.</blockquote>
<p>ב-15:45 האינסידנט נסגר, והודעה אחת עדיין חסרה.</p>`
      }
    },
    {
      h: { en: "After it's over: the public report and the regulator", he: "אחרי שנגמר: הדו\"ח הפומבי והרגולטור" },
      body: {
        en: `<p>We promised customers a summary. This public report, also called an RFO ("Reason for Outage"), is <em>not</em> your internal postmortem. It's shorter, it's written for customers, and legal reviews it. It has five parts:</p>
<ol>
<li><strong>Summary</strong>: what happened, when (start and end in UTC) and who was affected, in 3 sentences.</li>
<li><strong>Impact</strong>: concrete numbers, such as duration, % of requests, regions, and data impact (or explicitly none).</li>
<li><strong>What happened</strong>: a factual timeline at the right altitude ("a configuration change to our load balancing layer...").</li>
<li><strong>What we're doing</strong>: specific commitments that can be verified ("we will stage this class of change by region, completed by Q1"), not "we'll be more careful".</li>
<li><strong>Apology</strong>: once, sincere, without hedging.</li>
</ol>
<p>A common target is to publish within 3-7 business days. Enterprise customers often have an RFO deadline in the contract, and a process for SLA credits.</p>
<p>Some incidents also have to be reported by law. Legal always runs these <strong>regulated disclosures</strong>, but the engineers must know that the clocks exist, because they start at awareness or determination and are short:</p>
<table><tr><th>Regime</th><th>Trigger</th><th>Deadline</th></tr>
<tr><td>GDPR Art. 33</td><td>Personal data breach</td><td>Supervisory authority within 72 h of awareness; data subjects "without undue delay" if high risk</td></tr>
<tr><td>NIS2 (EU)</td><td>Significant incident at essential/important entities</td><td>Early warning 24 h, notification 72 h, final report within 1 month</td></tr>
<tr><td>DORA (EU financial)</td><td>Major ICT-related incident</td><td>Initial notification within hours of classification (4 h, max 24 h from awareness), intermediate and final reports follow</td></tr>
<tr><td>SEC Form 8-K Item 1.05 (US public cos.)</td><td>Material cybersecurity incident</td><td>4 business days after determining materiality</td></tr></table>
<p>An on-call engineer who writes "looks like someone accessed the table" may have just started a 72-hour clock, so legal needs to hear about it that same hour.</p>
<blockquote>💡 Real world: the best public RFOs (Cloudflare's blog posts are the reference) are detailed enough for engineers to trust them and plain enough for customers to understand them. Being open after an outage often <em>increases</em> customer trust.</blockquote>
<p>Go back to those forty silent minutes. The engineers would have worked in exactly the same way, but with one more person writing, support would have had an answer, the screenshot would have met a status page, and the CEO would have had five lines to read.</p>
<p>What to remember: publish early, describe what users feel, promise a time for the next update and keep it. Next, read about the roles around the Comms Lead in <a href="#/lesson/rel-incident-management">incident management</a>, or follow one incident all the way in <a href="#/lesson/flow-alert-to-postmortem">from alert to postmortem</a>.</p>`,
        he: `<p>הבטחנו ללקוחות סיכום. הדו"ח הפומבי הזה, שנקרא גם RFO ("Reason for Outage"), הוא <em>לא</em> ה-postmortem הפנימי שלך. הוא קצר יותר, כתוב ללקוחות, ועובר review של legal. יש בו חמישה חלקים:</p>
<ol>
<li><strong>סיכום</strong>: מה קרה, מתי (התחלה וסוף ב-UTC) ומי נפגע, ב-3 משפטים.</li>
<li><strong>השפעה</strong>: מספרים קונקרטיים, כמו משך, אחוז בקשות, regions, והשפעה על data (או במפורש שלא הייתה).</li>
<li><strong>מה קרה</strong>: timeline עובדתי בגובה הנכון ("שינוי configuration בשכבת ה-load balancing שלנו...").</li>
<li><strong>מה אנחנו עושים</strong>: התחייבויות ספציפיות שאפשר לבדוק ("נפרוס סוג שינויים כזה region אחרי region, עד Q1"), לא "נהיה זהירים יותר".</li>
<li><strong>התנצלות</strong>: פעם אחת, כנה, בלי הסתייגויות.</li>
</ol>
<p>יעד נפוץ הוא לפרסם תוך 3-7 ימי עסקים. ללקוחות enterprise יש לרוב דדליין ל-RFO בחוזה, ותהליך של SLA credits.</p>
<p>יש אינסידנטים שחייבים לדווח עליהם גם לפי חוק. את <strong>הדיווחים הרגולטוריים</strong> תמיד מוביל legal, אבל המהנדסים צריכים לדעת שהשעונים האלה קיימים, כי הם מתחילים ברגע המודעות או הקביעה, והם קצרים:</p>
<table><tr><th>משטר</th><th>טריגר</th><th>דדליין</th></tr>
<tr><td>GDPR סעיף 33</td><td>דליפת מידע אישי</td><td>לרשות הפיקוח תוך 72 שעות מרגע המודעות; לנושאי המידע "ללא דיחוי מיותר" אם הסיכון גבוה</td></tr>
<tr><td>NIS2 (EU)</td><td>אירוע משמעותי בגופים חיוניים או חשובים</td><td>התרעה מוקדמת תוך 24 שעות, הודעה תוך 72 שעות, דו"ח סופי תוך חודש</td></tr>
<tr><td>DORA (פיננסים ב-EU)</td><td>אירוע ICT מהותי</td><td>הודעה ראשונית תוך שעות מהסיווג (4 שעות, ולכל היותר 24 מרגע המודעות), אחריה דו"ח ביניים וסופי</td></tr>
<tr><td>SEC Form 8-K Item 1.05 (חברות ציבוריות בארה"ב)</td><td>אירוע סייבר מהותי</td><td>4 ימי עסקים אחרי הקביעה שהוא מהותי</td></tr></table>
<p>מהנדס on-call שכותב "נראה שמישהו ניגש לטבלה" אולי הפעיל הרגע שעון של 72 שעות, ולכן legal צריכים לשמוע על זה באותה שעה.</p>
<blockquote>💡 מהשטח: ה-RFO-ים הפומביים הכי טובים (הפוסטים בבלוג של Cloudflare הם הרפרנס) מפורטים מספיק כדי שמהנדסים יסמכו עליהם, ופשוטים מספיק כדי שלקוחות יבינו. שקיפות אחרי השבתה לרוב <em>מגדילה</em> את אמון הלקוחות.</blockquote>
<p>חזור לאותן ארבעים דקות של שקט. המהנדסים היו עובדים בדיוק באותה צורה, אבל עם עוד אדם אחד שכותב, ל-support הייתה תשובה, צילום המסך היה פוגש status page, ול-CEO היו חמש שורות לקרוא.</p>
<p>מה לזכור: פרסם מוקדם, תאר מה המשתמשים מרגישים, הבטח שעה לעדכון הבא ועמוד בה. בהמשך קרא על התפקידים שמסביב ל-Comms Lead בשיעור על <a href="#/lesson/rel-incident-management">ניהול אינסידנטים</a>, או עקוב אחרי אינסידנט אחד לכל אורכו בשיעור <a href="#/lesson/flow-alert-to-postmortem">מ-alert ועד postmortem</a>.</p>`
      }
    }
  ],
  diagram: "declare SEV -> IC + Comms Lead -> status page (Investigating, next update time) -> internal update every 30m -> exec summary -> Identified -> Monitoring -> Resolved -> customer RFO (3-7 days) [+ legal: GDPR 72h / NIS2 24h / SEC 4 business days]",
  handsOn: [
    { cmd: "curl -s https://www.githubstatus.com/api/v2/summary.json | jq '.status, [.components[] | {name, status}][:5]'", what: { en: "Statuspage-hosted pages expose a public JSON API. See the component states real companies use.", he: "דפים שמתארחים ב-Statuspage חושפים API ציבורי ב-JSON. תראה את מצבי הרכיבים שחברות אמיתיות משתמשות בהם." } },
    { cmd: "curl -s https://www.githubstatus.com/api/v2/incidents.json | jq -r '.incidents[0].incident_updates[] | .status + \": \" + .body' | head -20", what: { en: "Read a real incident's update sequence and study the wording and cadence.", he: "לקרוא רצף עדכונים של אינסידנט אמיתי וללמוד את הניסוח והתדירות." } },
    { cmd: "date -u +'%H:%M UTC'; date -u -d '+30 min' +'Next update by %H:%M UTC'", what: { en: "Generate the timestamp and next-update line for your template — always in UTC.", he: "לייצר את השעה ואת שורת העדכון הבא לתבנית — תמיד ב-UTC." } }
  ],
  mnemonic: {
    en: "\"What, who, doing, next.\" Every update: what's affected, who's affected, what we're doing, when you'll hear from us again.",
    he: "\"מה, מי, עושים, הבא.\" כל עדכון: מה נפגע, מי נפגע, מה אנחנו עושים, ומתי תשמעו מאיתנו שוב."
  },
  pitfalls: [
    { en: "The IC writing the status page while also running the incident: both suffer.", he: "ה-IC כותב את ה-status page ובמקביל מנהל את האינסידנט: שניהם נפגעים." },
    { en: "Promising an ETA ('back in 10 minutes') instead of a next-update time, then missing it.", he: "להבטיח ETA ('חוזרים תוך 10 דקות') במקום שעת עדכון הבא, ואז לפספס אותו." },
    { en: "Naming a root cause or blaming a vendor publicly before it's confirmed.", he: "לציין root cause או להאשים ספק בפומבי לפני שזה אושר." },
    { en: "Hosting the status page on the same infrastructure that's down.", he: "לארח את ה-status page על אותה תשתית שנפלה." }
  ],
  interview: [
    { q: { en: "It's 20 minutes into an outage and you still don't know the cause. What do you post?", he: "עברו 20 דקות מתחילת השבתה ועדיין לא יודעים מה הסיבה. מה מפרסמים?" },
      a: { en: "Post anyway: the user-visible symptom and scope, that we're investigating, any workaround, and a specific next-update time (e.g., 30 minutes). Not knowing the cause is fine; silence is not.", he: "מפרסמים בכל זאת: הסימפטום שהמשתמשים רואים וההיקף, שאנחנו חוקרים, workaround אם יש, ושעה ספציפית לעדכון הבא (למשל 30 דקות). לא לדעת את הסיבה זה בסדר; שתיקה — לא." } },
    { q: { en: "How does a customer-facing RFO differ from an internal postmortem?", he: "במה RFO ללקוחות שונה מ-postmortem פנימי?" },
      a: { en: "The RFO is shorter, uses customer language, focuses on impact, high-level cause and concrete commitments, and is legally reviewed. The internal postmortem has full technical detail, contributing factors, timelines with names of systems (not people), and all action items.", he: "ה-RFO קצר יותר, בשפה של הלקוח, מתמקד בהשפעה, בסיבה ברמה גבוהה ובהתחייבויות קונקרטיות, ועובר review משפטי. ה-postmortem הפנימי כולל את כל הפירוט הטכני, הגורמים התורמים, timeline עם שמות מערכות (לא אנשים), וכל ה-action items." } }
  ],
  quiz: [
    { q: { en: "Which element is MOST important to include in every status page update?", he: "איזה רכיב הכי חשוב לכלול בכל עדכון ב-status page?" },
      options: [
        { en: "The internal root cause", he: "ה-root cause הפנימי" },
        { en: "The name of the on-call engineer", he: "השם של מהנדס ה-on-call" },
        { en: "When the next update will be posted", he: "מתי יפורסם העדכון הבא" },
        { en: "A guaranteed resolution ETA", he: "ETA מובטח לפתרון" }
      ], answer: 2,
      explain: { en: "A committed next-update time (that you keep) is what builds trust. ETAs and root causes are often wrong early on.", he: "שעת עדכון הבא שהתחייבת אליה (ועמדת בה) היא מה שבונה אמון. ETA ו-root cause לרוב שגויים בשלבים המוקדמים." } },
    { q: { en: "You suspect your cloud provider. What should the first public update say?", he: "אתה חושד בספק הענן. מה העדכון הפומבי הראשון צריך להגיד?" },
      options: [
        { en: "\"AWS is down, not our fault\"", he: "\"AWS נפל, זה לא אצלנו\"" },
        { en: "\"We're seeing errors from an upstream provider and are working to mitigate\"", he: "\"אנחנו רואים שגיאות מספק upstream ועובדים על mitigation\"" },
        { en: "Nothing until the provider confirms", he: "כלום עד שהספק מאשר" },
        { en: "\"Root cause: provider outage\"", he: "\"Root cause: השבתה אצל הספק\"" }
      ], answer: 1,
      explain: { en: "Acknowledge impact quickly without unconfirmed blame. Your customers' contract is with you, not your provider.", he: "מודים בהשפעה מהר בלי האשמה לא מאומתת. החוזה של הלקוחות הוא איתך, לא עם הספק שלך." } },
    { q: { en: "Under GDPR Article 33, how long do you have to notify the supervisory authority of a personal data breach?", he: "לפי סעיף 33 של GDPR, כמה זמן יש לך להודיע לרשות הפיקוח על דליפת מידע אישי?" },
      options: [
        { en: "24 hours from the incident start", he: "24 שעות מתחילת האירוע" },
        { en: "72 hours from becoming aware of it", he: "72 שעות מרגע שנודע לך" },
        { en: "4 business days", he: "4 ימי עסקים" },
        { en: "30 days", he: "30 יום" }
      ], answer: 1,
      explain: { en: "72 hours from awareness (with a documented reason if late). 4 business days is the SEC 8-K rule; 24 h is NIS2's early warning.", he: "72 שעות מרגע המודעות (עם נימוק מתועד אם מאחרים). 4 ימי עסקים זה כלל ה-8-K של ה-SEC; 24 שעות זו ההתרעה המוקדמת של NIS2." } }
  ],
  related: ["rel-incident-management", "rel-runbooks-oncall", "flow-alert-to-postmortem", "rel-sli-slo-sla"]
});

INFRA.lessons.push({
  id: "rel-dependency-analysis",
  track: "reliability",
  order: 33,
  icon: "🕸️",
  level: 3,
  minutes: 16,
  title: { en: "Finding SPOFs: Dependency Analysis & FMEA", he: "למצוא SPOF-ים: ניתוח תלויות ו-FMEA" },
  tldr: {
    en: "Your availability is capped by the product of everything you depend on in series — including the boring stuff nobody draws (DNS, IAM/STS, the auth provider, the container registry, NTP). Map dependencies, score failure modes with FMEA, and design each dependency's degrade mode so the data plane keeps working when the control plane doesn't.",
    he: "הזמינות שלך מוגבלת למכפלה של כל מה שאתה תלוי בו בטור — כולל הדברים המשעממים שאף אחד לא מצייר (DNS, IAM/STS, ספק ה-auth, ה-container registry, NTP). ממפים תלויות, מדרגים failure modes עם FMEA, ומתכננים degrade mode לכל תלות כך שה-data plane ימשיך לעבוד גם כשה-control plane לא."
  },
  intro: {
    en: `<p>The design review is going well. Three availability zones, two database replicas, autoscaling, and "99.99%" on the last slide. Then someone asks: "What happens if the login provider is down?" After a long silence, a second question: "And if we can't pull images?" Nobody had drawn those boxes.</p>
<p>Single points of failure (SPOFs) are rarely the parts you thought about. They are the assumptions behind them. In this lesson we'll calculate what availability a design can really promise, discover the dependencies that aren't on the diagram, rank them, and decide what the product does when each one disappears. By the end you'll be able to walk into that review with a list instead of a silence.</p>`,
    he: `<p>ה-design review מתקדם יפה. שלושה availability zones, שתי רפליקות של ה-DB, autoscaling, ו-"99.99%" בשקף האחרון. ואז מישהו שואל: "מה קורה אם ספק ה-login למטה?" אחרי שתיקה ארוכה מגיעה שאלה שנייה: "ואם אי אפשר למשוך images?" את הקופסאות האלה אף אחד לא צייר.</p>
<p>נקודות כשל יחידות (SPOFs) הן רק לעתים רחוקות החלקים שחשבת עליהם. הן ההנחות שמאחוריהם. בשיעור הזה נחשב איזו זמינות תכנון באמת יכול להבטיח, נגלה את התלויות שלא מופיעות בדיאגרמה, נדרג אותן, ונחליט מה המוצר עושה כשכל אחת מהן נעלמת. בסוף תוכל להגיע ל-review כזה עם רשימה במקום עם שתיקה.</p>`
  },
  analogy: {
    en: "A wedding. You planned two caterers and backup generators, but the whole thing still collapses because the only road to the venue is closed, or the one person with the hall keys is stuck abroad. SPOFs are rarely the things you thought about; they're the assumptions you didn't know you were making.",
    he: "חתונה. תכננת שני קייטרינגים וגנרטורים לגיבוי, אבל הכל עדיין קורס כי הכביש היחיד לאולם חסום, או שהבן אדם היחיד עם המפתחות לאולם תקוע בחו\"ל. SPOF-ים הם כמעט אף פעם לא הדברים שחשבת עליהם; הם ההנחות שלא ידעת שאתה מניח."
  },
  sections: [
    {
      h: { en: "What can the design promise? Serial and parallel", he: "מה התכנון יכול להבטיח? בטור ובמקביל" },
      body: {
        en: `<p>Start with that 99.99%. When a request needs A <em>and</em> B <em>and</em> C, the parts are in <strong>series</strong>, and you multiply their availabilities:</p>
<pre>A_total = A1 × A2 × ... × An

checkout → API GW (99.99) → auth (99.95) → payments (99.9) → Postgres (99.95) → PSP (99.9)
= 0.9999 × 0.9995 × 0.999 × 0.9995 × 0.999 ≈ 0.9969  → 99.69%  (~27 h downtime/year)
Five "three-nines-ish" hops ≈ two and a half nines.</pre>
<p>Each hop looks fine alone, and together they give about 27 hours of downtime a year. The result is always worse than the weakest link.</p>
<p>Redundancy works in the other direction. If <em>any</em> replica is enough, the parts are in <strong>parallel</strong>, and you multiply the unavailabilities:</p>
<pre>A_total = 1 − (1 − A)^n

two independent replicas at 99%:   1 − 0.01²  = 99.99%
three AZs at 99.9% each:           1 − 0.001³ = 99.9999999%  (on paper!)</pre>
<p>Nine nines from three ordinary zones sounds too good, and it is. The parallel formula assumes <strong>independent failures</strong>. Replicas that share a deploy pipeline, a config push, a DNS name, a region, a kernel bug or a certificate fail <em>together</em>. In practice the common-mode failure limits your redundancy, not the number of replicas.</p>
<p>To get a feeling for the numbers, translate them into time:</p>
<table><tr><th>Availability</th><th>Downtime / year</th><th>Downtime / 30 days</th></tr>
<tr><td>99%</td><td>3.65 days</td><td>7.2 h</td></tr>
<tr><td>99.9%</td><td>8.76 h</td><td>43.2 min</td></tr>
<tr><td>99.95%</td><td>4.38 h</td><td>21.6 min</td></tr>
<tr><td>99.99%</td><td>52.6 min</td><td>4.3 min</td></tr></table>
<blockquote>💡 Real world: a service can't promise a higher SLO than its critical serial dependencies allow. If your auth provider's SLA is 99.9%, a 99.99% SLO for login is fiction, unless you design login to survive the provider being down (cached sessions, offline token validation).</blockquote>
<p>The formula is only as good as the list of parts you put in it. Is your list complete?</p>`,
        he: `<p>נתחיל מה-99.99% הזה. כשבקשה צריכה את A <em>וגם</em> B <em>וגם</em> C, החלקים מחוברים <strong>בטור</strong>, ומכפילים את הזמינויות שלהם:</p>
<pre>A_total = A1 × A2 × ... × An

checkout → API GW (99.99) → auth (99.95) → payments (99.9) → Postgres (99.95) → PSP (99.9)
= 0.9999 × 0.9995 × 0.999 × 0.9995 × 0.999 ≈ 0.9969  → 99.69%  (~27 h downtime/year)
Five "three-nines-ish" hops ≈ two and a half nines.</pre>
<p>כל תחנה נראית בסדר לבד, וביחד הן נותנות בערך 27 שעות downtime בשנה. התוצאה תמיד גרועה מהחוליה החלשה ביותר.</p>
<p>redundancy עובד בכיוון ההפוך. אם מספיקה רפליקה <em>אחת כלשהי</em>, החלקים מחוברים <strong>במקביל</strong>, ומכפילים את אי-הזמינויות:</p>
<pre>A_total = 1 − (1 − A)^n

two independent replicas at 99%:   1 − 0.01²  = 99.99%
three AZs at 99.9% each:           1 − 0.001³ = 99.9999999%  (on paper!)</pre>
<p>תשע תשיעיות משלושה zones רגילים נשמע טוב מדי, ובצדק. הנוסחה של "במקביל" מניחה <strong>כשלים בלתי תלויים</strong>. רפליקות שחולקות deploy pipeline, דחיפת config, שם DNS, region, באג ב-kernel או certificate נופלות <em>ביחד</em>. בפועל, מה שמגביל את ה-redundancy הוא ה-common-mode failure, ולא מספר הרפליקות.</p>
<p>כדי לקבל תחושה של המספרים, תרגם אותם לזמן:</p>
<table><tr><th>זמינות</th><th>Downtime בשנה</th><th>Downtime ב-30 יום</th></tr>
<tr><td>99%</td><td>3.65 ימים</td><td>7.2 שעות</td></tr>
<tr><td>99.9%</td><td>8.76 שעות</td><td>43.2 דקות</td></tr>
<tr><td>99.95%</td><td>4.38 שעות</td><td>21.6 דקות</td></tr>
<tr><td>99.99%</td><td>52.6 דקות</td><td>4.3 דקות</td></tr></table>
<blockquote>💡 מהשטח: שירות לא יכול להבטיח SLO גבוה ממה שהתלויות הקריטיות שלו בטור מאפשרות. אם ה-SLA של ספק ה-auth שלך הוא 99.9%, SLO של 99.99% ל-login הוא פנטזיה, אלא אם תכננת את ה-login לשרוד נפילה של הספק (sessions ב-cache, אימות token בלי לפנות לספק).</blockquote>
<p>הנוסחה טובה רק כמו רשימת החלקים שהכנסת אליה. האם הרשימה שלך מלאה?</p>`
      }
    },
    {
      h: { en: "Drawing the graph that really exists", he: "לצייר את הגרף שבאמת קיים" },
      body: {
        en: `<p>Architecture diagrams show what people <em>intended</em>. The real graph has to be built from evidence, and there are several sources for it:</p>
<ul>
<li><strong>Traces</strong> show the actual call edges and their error rates: the service graphs of Jaeger/Tempo, or the <code>servicegraph</code> connector in the OTel Collector.</li>
<li><strong>Network flows</strong> catch the calls that aren't traced, such as legacy code and third-party SDKs. Look at VPC Flow Logs, Cilium Hubble or Istio/Kiali.</li>
<li><strong>DNS query logs</strong> (Route 53 Resolver query logs or CoreDNS logs) list every hostname you resolve. This is the best way to find external dependencies that nobody declared.</li>
<li><strong>The startup path</strong> is what must be reachable for a pod to <em>start</em>: registry, secrets manager, config service, IAM/STS, license server. It's often different from the request path.</li>
<li><strong>Humans and processes</strong> depend on things too. Deploys need CI, a registry and a Git host, and incident response needs Slack, PagerDuty, SSO and VPN.</li>
</ul>
<p>The DNS logs are a good first step, because one pipeline of commands gives you a ranked list. See if anything here surprises you:</p>
<pre>$ dig +short @169.254.169.253 ... # or, better, analyze resolver logs:
$ zcat resolver-query-logs/*.gz | jq -r '.query_name' | sort | uniq -c | sort -rn | head
 812331 payments-db.internal.example.
 402119 sts.eu-west-1.amazonaws.com.
 233871 secretsmanager.eu-west-1.amazonaws.com.
  91002 api.stripe.com.
  40511 hooks.slack.com.            ← in the request path?! (sync alert on every refund)
  12090 sts.amazonaws.com.          ← global STS endpoint: can still mean us-east-1</pre>
<p>Two lines should. <code>hooks.slack.com</code> means that a chat tool sits in the path of every refund. And <code>sts.amazonaws.com</code> is the global STS endpoint. AWS now answers it from the caller's own Region when that Region is enabled by default, but opt-in Regions and lookups that don't go through the Amazon DNS server still reach us-east-1.</p>
<p>Once you have the edges, classify each one: <strong>hard</strong> (the request fails without it), <strong>soft</strong> (degraded but works), <strong>async</strong> (a queue absorbs outages), <strong>startup-only</strong> or <strong>control-plane only</strong>. Only the hard ones belong in the multiplication from before.</p>
<blockquote>💡 Real world: in Facebook's outage of 4 October 2021, a BGP withdrawal made their DNS unreachable. The internal tools, the remote access and even the badge systems that engineers needed for the fix depended on the same network. The recovery path shared the failure domain.</blockquote>
<p>You now have thirty edges and time to fix three. Which three?</p>`,
        he: `<p>דיאגרמות ארכיטקטורה מראות למה אנשים <em>התכוונו</em>. את הגרף האמיתי בונים מראיות, ויש לו כמה מקורות:</p>
<ul>
<li><strong>Traces</strong> מראים את הקריאות שקורות בפועל ואת שיעורי השגיאות שלהן: ה-service graphs של Jaeger/Tempo, או ה-connector <code>servicegraph</code> ב-OTel Collector.</li>
<li><strong>Network flows</strong> תופסים קריאות שאין להן traces, כמו קוד legacy ו-SDK-ים של צד שלישי. הסתכל ב-VPC Flow Logs, ב-Cilium Hubble או ב-Istio/Kiali.</li>
<li><strong>לוגים של שאילתות DNS</strong> (ה-query logs של Route 53 Resolver או הלוגים של CoreDNS) מראים כל hostname שאתה עושה לו resolve. זאת הדרך הכי טובה למצוא תלויות חיצוניות שאף אחד לא הצהיר עליהן.</li>
<li><strong>מסלול ה-startup</strong> הוא מה שחייב להיות נגיש כדי ש-Pod <em>יעלה</em>: registry, secrets manager, שירות config, IAM/STS, שרת רישוי. לרוב הוא שונה ממסלול הבקשה.</li>
<li><strong>גם אנשים ותהליכים</strong> תלויים בדברים. deploy צריך CI, registry ו-Git host, וטיפול באינסידנט צריך Slack, PagerDuty, SSO ו-VPN.</li>
</ul>
<p>הלוגים של ה-DNS הם צעד ראשון טוב, כי שורת פקודות אחת נותנת רשימה מדורגת. בדוק אם משהו כאן מפתיע אותך:</p>
<pre>$ dig +short @169.254.169.253 ... # or, better, analyze resolver logs:
$ zcat resolver-query-logs/*.gz | jq -r '.query_name' | sort | uniq -c | sort -rn | head
 812331 payments-db.internal.example.
 402119 sts.eu-west-1.amazonaws.com.
 233871 secretsmanager.eu-west-1.amazonaws.com.
  91002 api.stripe.com.
  40511 hooks.slack.com.            ← in the request path?! (sync alert on every refund)
  12090 sts.amazonaws.com.          ← global STS endpoint: can still mean us-east-1</pre>
<p>שתי שורות אמורות להפתיע. <code>hooks.slack.com</code> אומר שכלי צ'אט יושב במסלול של כל זיכוי. ו-<code>sts.amazonaws.com</code> הוא ה-endpoint הגלובלי של STS. היום AWS עונה לו מתוך ה-Region של מי שקרא, אם ה-Region הזה מופעל כברירת מחדל, אבל Regions שהם opt-in ופניות שלא עוברות דרך שרת ה-DNS של Amazon עדיין מגיעות ל-us-east-1.</p>
<p>אחרי שיש לך את הקשתות, סווג כל אחת: <strong>hard</strong> (הבקשה נכשלת בלעדיה), <strong>soft</strong> (פגיעה, אבל עובד), <strong>async</strong> (תור סופג השבתות), <strong>startup-only</strong> או <strong>control-plane only</strong>. רק ה-hard שייכות למכפלה שעשינו קודם.</p>
<blockquote>💡 מהשטח: בהשבתה של Facebook ב-4 באוקטובר 2021 היה withdrawal של BGP, שהפך את ה-DNS שלהם לבלתי נגיש. הכלים הפנימיים, הגישה מרחוק ואפילו מערכות הכרטיסים שהמהנדסים היו צריכים בשביל התיקון היו תלויים באותה רשת. מסלול ההתאוששות חלק את אותו failure domain.</blockquote>
<p>יש לך עכשיו שלושים קשתות וזמן לתקן שלוש. אילו שלוש?</p>`
      }
    },
    {
      h: { en: "Deciding what to fix first: FMEA", he: "מחליטים מה לתקן קודם: FMEA" },
      body: {
        en: `<p>Aerospace and car engineers had this problem long before us, and their method is <strong>Failure Mode and Effects Analysis</strong>. For each component you write how it can fail and what the effect is. Then you give three scores from 1 to 10: <strong>Severity (S)</strong>, <strong>Occurrence (O)</strong>, meaning how likely it is, and <strong>Detection (D)</strong>, where 10 means "we'd never notice". The product, <strong>RPN = S × O × D</strong>, ranks the work. Here is a worked example:</p>
<table><tr><th>Component</th><th>Failure mode</th><th>Effect</th><th>S</th><th>O</th><th>D</th><th>RPN</th><th>Mitigation</th></tr>
<tr><td>Internal mTLS CA</td><td>Issuer cert expires</td><td>All service-to-service calls fail within 24 h</td><td>10</td><td>3</td><td>8</td><td><strong>240</strong></td><td>cert-manager + expiry alert, yearly rotation drill</td></tr>
<tr><td>Container registry</td><td>Unavailable / rate-limited</td><td>No scale-out, no new nodes, deploys blocked</td><td>7</td><td>4</td><td>6</td><td><strong>168</strong></td><td>Pull-through cache in-region, pre-pulled images</td></tr>
<tr><td>Auth provider (SaaS IdP)</td><td>Outage</td><td>New logins fail; existing sessions OK</td><td>8</td><td>3</td><td>3</td><td>72</td><td>Longer session TTL, local JWKS cache</td></tr>
<tr><td>Postgres primary</td><td>Instance failure</td><td>~60 s writes fail during failover</td><td>8</td><td>3</td><td>2</td><td>48</td><td>Multi-AZ, client retries with backoff</td></tr>
<tr><td>Feature flag service</td><td>Timeout</td><td>Every request waits 2 s for flags</td><td>6</td><td>4</td><td>5</td><td>120</td><td>Local cache + defaults, 50 ms timeout</td></tr>
<tr><td>NTP</td><td>Clock drift on nodes</td><td>TLS "not yet valid", JWT rejects, SigV4 skew errors</td><td>7</td><td>2</td><td>8</td><td>112</td><td>chrony + Amazon Time Sync, alert on offset</td></tr></table>
<p>Look at what <strong>Detection</strong> does to the order. The Postgres failover is severe, but it's well detected and well rehearsed, so it ends up last. The expiry of the CA is rare, but it's invisible until it detonates, and it comes out first.</p>
<blockquote>⚠️ Production tip: don't argue over 6 vs 7. The value of FMEA is the conversation, because it forces a team to list the failure modes of every dependency. Run it again in design reviews for new dependencies and after every incident ("was this failure mode on our list?").</blockquote>
<p>Of course, a table like this can only rank what somebody remembered to add.</p>`,
        he: `<p>למהנדסי תעופה ורכב הייתה הבעיה הזאת הרבה לפנינו, והשיטה שלהם היא <strong>Failure Mode and Effects Analysis</strong>. לכל רכיב כותבים איך הוא יכול להיכשל ומה ההשפעה. אחר כך נותנים שלושה ציונים מ-1 עד 10: <strong>Severity (S)</strong> לחומרה, <strong>Occurrence (O)</strong> לסבירות, ו-<strong>Detection (D)</strong> לזיהוי, כש-10 אומר "לא היינו שמים לב". המכפלה, <strong>RPN = S × O × D</strong>, מדרגת את העבודה. הנה דוגמה מלאה:</p>
<table><tr><th>רכיב</th><th>Failure mode</th><th>השפעה</th><th>S</th><th>O</th><th>D</th><th>RPN</th><th>Mitigation</th></tr>
<tr><td>CA פנימי ל-mTLS</td><td>ה-issuer cert פג</td><td>כל הקריאות בין שירותים נכשלות תוך 24 שעות</td><td>10</td><td>3</td><td>8</td><td><strong>240</strong></td><td>cert-manager ו-alert על תפוגה, drill רוטציה שנתי</td></tr>
<tr><td>Container registry</td><td>לא זמין או rate-limited</td><td>אין scale-out, אין nodes חדשים, deploys חסומים</td><td>7</td><td>4</td><td>6</td><td><strong>168</strong></td><td>pull-through cache באותו region, images שנמשכו מראש</td></tr>
<tr><td>ספק auth (IdP ב-SaaS)</td><td>השבתה</td><td>logins חדשים נכשלים; sessions קיימים בסדר</td><td>8</td><td>3</td><td>3</td><td>72</td><td>TTL ארוך יותר ל-session, cache מקומי ל-JWKS</td></tr>
<tr><td>Postgres primary</td><td>כשל instance</td><td>כ-60 שניות של כתיבות שנכשלות בזמן failover</td><td>8</td><td>3</td><td>2</td><td>48</td><td>Multi-AZ, retries עם backoff בצד הלקוח</td></tr>
<tr><td>שירות feature flags</td><td>Timeout</td><td>כל בקשה מחכה 2 שניות ל-flags</td><td>6</td><td>4</td><td>5</td><td>120</td><td>cache מקומי וברירות מחדל, timeout של 50ms</td></tr>
<tr><td>NTP</td><td>סטיית שעון ב-nodes</td><td>TLS "not yet valid", דחיות JWT, שגיאות skew של SigV4</td><td>7</td><td>2</td><td>8</td><td>112</td><td>chrony ו-Amazon Time Sync, alert על offset</td></tr></table>
<p>הסתכל מה ה-<strong>Detection</strong> עושה לסדר. ה-failover של Postgres חמור, אבל הוא מזוהה היטב ומתורגל, ולכן הוא אחרון. התפוגה של ה-CA נדירה, אבל היא בלתי נראית עד שהיא מתפוצצת, ולכן היא ראשונה.</p>
<blockquote>⚠️ טיפ לפרודקשן: אל תתווכח על 6 מול 7. הערך של FMEA הוא השיחה, כי היא מכריחה צוות למנות את ה-failure modes של כל תלות. הרץ את זה שוב ב-design reviews לתלויות חדשות ואחרי כל אינסידנט ("האם ה-failure mode הזה היה ברשימה שלנו?").</blockquote>
<p>כמובן, טבלה כזאת יכולה לדרג רק את מה שמישהו זכר להכניס.</p>`
      }
    },
    {
      h: { en: "The dependencies everyone forgets", he: "התלויות שכולם שוכחים" },
      body: {
        en: `<p>These are the ones that people usually don't remember. They have something in common: they work so well that they stopped looking like dependencies. Go over the table with your own system in mind, and mark every row you have no defense for:</p>
<table><tr><th>Dependency</th><th>How it bites</th><th>Defense</th></tr>
<tr><td><strong>DNS</strong></td><td>Resolver overload, CoreDNS crash, provider outage; the October 2025 us-east-1 incident started with a DNS automation bug that emptied DynamoDB's regional endpoint record, and cascaded through services built on it</td><td>NodeLocal DNSCache, sane ndots, multiple providers for public zones, serve-stale</td></tr>
<tr><td><strong>IAM / STS</strong></td><td>Global endpoint <code>sts.amazonaws.com</code> can still be served from us-east-1 (opt-in Regions, or when the query doesn't use the Amazon DNS server); IAM <em>control plane</em> (create/modify roles) lives in us-east-1; credential refresh failing = pods lose access after token expiry</td><td>Regional STS endpoints (<code>AWS_STS_REGIONAL_ENDPOINTS=regional</code>, default in new SDKs), no IAM changes in the recovery path</td></tr>
<tr><td><strong>Auth provider</strong></td><td>Okta/Auth0/Entra outage blocks logins for customers <em>and</em> your engineers (SSO to AWS console, Grafana, Slack)</td><td>Cached JWKS, longer sessions, break-glass accounts outside SSO</td></tr>
<tr><td><strong>CI/CD + Git host</strong></td><td>GitHub Actions down = you can't ship the fix</td><td>Documented manual deploy path, tested quarterly</td></tr>
<tr><td><strong>Container registry</strong></td><td>Docker Hub rate limits, ECR regional issue — autoscaling launches nodes that can't pull images</td><td>Pull-through cache / mirror in-region, <code>imagePullPolicy: IfNotPresent</code>, pinned digests</td></tr>
<tr><td><strong>NTP / time</strong></td><td>Skew breaks TLS validity, JWT <code>exp</code>/<code>nbf</code>, Kerberos (5 min default tolerance), AWS SigV4 (requests rejected beyond ~15 min skew)</td><td>chrony with a reliable source (169.254.169.123 on AWS), alert on offset &gt; 100 ms</td></tr>
<tr><td><strong>Secrets manager / KMS</strong></td><td>Pods fetch secrets at startup: KMS throttling or outage = nothing new starts</td><td>Cache secrets, stagger restarts, quota headroom</td></tr></table>
<p>The two questions from the design review are here, the login provider and the registry. The registry is a nasty one, because it fails you when you scale out, which is exactly when you're already under load.</p>
<blockquote>💡 Real world: after big us-east-1 events, many teams discovered that they were "multi-region" for their own services, but single-region for the control planes, consoles, SSO and CI that their failover runbook needed.</blockquote>
<p>Some of these you can't remove. You can decide in advance what happens without them.</p>`,
        he: `<p>אלה התלויות שבדרך כלל לא זוכרים. יש להן משהו משותף: הן עובדות כל כך טוב, שהן הפסיקו להיראות כמו תלויות. עבור על הטבלה עם המערכת שלך בראש, וסמן כל שורה שאין לך הגנה בשבילה:</p>
<table><tr><th>תלות</th><th>איך זה נושך</th><th>הגנה</th></tr>
<tr><td><strong>DNS</strong></td><td>עומס על ה-resolver, CoreDNS קורס, השבתה אצל הספק; האירוע ב-us-east-1 באוקטובר 2025 התחיל בבאג באוטומציה של DNS שרוקן את הרשומה של ה-endpoint האזורי של DynamoDB, ומשם התגלגל לשירותים שבנויים עליו</td><td>NodeLocal DNSCache, ndots שפוי, כמה ספקים ל-zones ציבוריים, serve-stale</td></tr>
<tr><td><strong>IAM / STS</strong></td><td>ה-endpoint הגלובלי <code>sts.amazonaws.com</code> עדיין יכול להיות מוגש מ-us-east-1 (ב-Regions שהם opt-in, או כשהשאילתה לא עוברת דרך שרת ה-DNS של Amazon); ה-<em>control plane</em> של IAM (יצירה ושינוי של roles) יושב ב-us-east-1; כשל ברענון credentials = Pod-ים מאבדים גישה כשה-token פג</td><td>STS endpoints אזוריים (<code>AWS_STS_REGIONAL_ENDPOINTS=regional</code>, ברירת מחדל ב-SDK-ים חדשים), בלי שינויי IAM במסלול ההתאוששות</td></tr>
<tr><td><strong>ספק auth</strong></td><td>השבתה של Okta, Auth0 או Entra חוסמת logins ללקוחות <em>וגם</em> למהנדסים שלך (SSO לקונסולת AWS, ל-Grafana, ל-Slack)</td><td>JWKS ב-cache, sessions ארוכים יותר, חשבונות break-glass מחוץ ל-SSO</td></tr>
<tr><td><strong>CI/CD ו-Git host</strong></td><td>GitHub Actions למטה = אתה לא יכול לשחרר את התיקון</td><td>מסלול deploy ידני מתועד שנבדק כל רבעון</td></tr>
<tr><td><strong>Container registry</strong></td><td>rate limits של Docker Hub, בעיה אזורית ב-ECR — ה-autoscaling מעלה nodes שלא מצליחים למשוך images</td><td>pull-through cache או mirror באותו region, <code>imagePullPolicy: IfNotPresent</code>, digests נעוצים</td></tr>
<tr><td><strong>NTP / זמן</strong></td><td>skew שובר תוקף TLS, את <code>exp</code> ו-<code>nbf</code> של JWT, את Kerberos (סבילות ברירת מחדל של 5 דקות), את AWS SigV4 (בקשות נדחות מעבר ל-skew של כ-15 דקות)</td><td>chrony עם מקור אמין (169.254.169.123 ב-AWS), alert על offset מעל 100ms</td></tr>
<tr><td><strong>Secrets manager / KMS</strong></td><td>Pod-ים מושכים secrets ב-startup: throttling או השבתה של KMS = שום דבר חדש לא עולה</td><td>cache ל-secrets, restarts מדורגים, מרווח ב-quota</td></tr></table>
<p>שתי השאלות מה-design review נמצאות כאן, ספק ה-login וה-registry. ה-registry מרגיז במיוחד, כי הוא מכשיל אותך כשאתה עושה scale-out, בדיוק כשאתה כבר תחת עומס.</p>
<blockquote>💡 מהשטח: אחרי אירועים גדולים ב-us-east-1, הרבה צוותים גילו שהם "multi-region" בשירותים של עצמם, אבל single-region ב-control planes, בקונסולות, ב-SSO וב-CI שה-runbook של ה-failover שלהם היה צריך.</blockquote>
<p>על חלק מהתלויות האלה אי אפשר לוותר. אפשר להחליט מראש מה קורה בלעדיהן.</p>`
      }
    },
    {
      h: { en: "Staying up without them: static stability and degrade modes", he: "להישאר למעלה בלעדיהן: static stability ו-degrade modes" },
      body: {
        en: `<p>The AWS Builders' Library has a name for the goal: <strong>static stability</strong>. A system is statically stable if it keeps working, <em>without making changes</em>, when a dependency fails. In practice this means three habits:</p>
<ul>
<li><strong>Provision in advance instead of reacting.</strong> Run 3 AZs with enough capacity that losing one needs no scaling (150% of peak spread over 3 AZs → 100% with 2 left). Autoscaling during an outage depends on the very control planes that are struggling.</li>
<li><strong>Keep the data plane independent of the control plane.</strong> EC2 instances keep running when the EC2 API is down. In the same way, your service mesh should keep routing with the last-known config when istiod is down, and pods should keep serving when the API server is unreachable.</li>
<li><strong>Push, don't pull at request time.</strong> Config, flags and secrets are cached locally, with a fallback to the last-known-good version.</li>
</ul>
<p>For the dependencies that can still hurt a request, write a <strong>degrade-mode table</strong>. For each one it says what the product does when the dependency is gone:</p>
<table><tr><th>Dependency down</th><th>Degrade mode</th><th>Mechanism</th></tr>
<tr><td>Recommendations</td><td>Show bestsellers list</td><td>Timeout 150 ms → static fallback</td></tr>
<tr><td>Feature flags</td><td>Last-known flags, else safe defaults</td><td>Local cache, SDK bootstrap file</td></tr>
<tr><td>Fraud scoring</td><td>Allow orders &lt; €100, queue the rest for review</td><td>Circuit breaker + policy</td></tr>
<tr><td>Email provider</td><td>Queue and send later</td><td>Async outbox</td></tr>
<tr><td>Search cluster</td><td>Category browsing only</td><td>UI hides search box via flag</td></tr>
<tr><td>Payment provider A</td><td>Fail over to provider B for card payments</td><td>Routing in payment gateway</td></tr></table>
<p>Many of these rows are product decisions, not technical ones. Whether to accept an order of under €100 without a fraud check is a question for the business, and it's better to ask it now than during the outage.</p>
<blockquote>⚠️ Production tip: a degrade mode that's never exercised doesn't work. Test each one in staging with fault injection (block the dependency with a NetworkPolicy or a Toxiproxy toxic) and, once you're confident, in production game days.</blockquote>
<p>Now replay the design review. "What if the login provider is down?" Existing sessions keep working, new logins fail, and the break-glass account doesn't use SSO. "And if we can't pull images?" There's a pull-through cache in the region. The 99.99% on the last slide has probably become a lower number, and one you can defend.</p>
<p>What to remember: serial parts multiply, replicas help only if they fail independently, and the dangerous dependency is the one nobody drew. To test your degrade modes for real, continue with <a href="#/lesson/rel-chaos-engineering">chaos engineering</a>. To limit how far one failure spreads, see <a href="#/lesson/staff-cells-blast-radius">cells and blast radius</a>.</p>`,
        he: `<p>ב-Builders' Library של AWS יש שם למטרה: <strong>static stability</strong>. מערכת היא statically stable אם היא ממשיכה לעבוד, <em>בלי לבצע שינויים</em>, כשתלות נכשלת. בפועל אלה שלושה הרגלים:</p>
<ul>
<li><strong>להקצות מראש במקום להגיב.</strong> להריץ 3 AZs עם מספיק capacity כך שאיבוד של אחד לא דורש scaling (150% מה-peak על פני 3 AZs ← 100% כשנשארו 2). autoscaling בזמן השבתה תלוי בדיוק ב-control planes שמתקשים.</li>
<li><strong>להשאיר את ה-data plane בלתי תלוי ב-control plane.</strong> instances של EC2 ממשיכים לרוץ כשה-API של EC2 למטה. באותה צורה, ה-service mesh צריך להמשיך לנתב עם ה-config האחרון הידוע כש-istiod למטה, ו-Pods צריכים להמשיך לשרת כשה-API server לא נגיש.</li>
<li><strong>לדחוף, לא למשוך בזמן הבקשה.</strong> config, flags ו-secrets שמורים מקומית, עם fallback לגרסה האחרונה שעבדה (last-known-good).</li>
</ul>
<p>לתלויות שעדיין יכולות לפגוע בבקשה, כתוב <strong>טבלת degrade modes</strong>. לכל תלות היא אומרת מה המוצר עושה כשהיא נעלמת:</p>
<table><tr><th>תלות למטה</th><th>Degrade mode</th><th>מנגנון</th></tr>
<tr><td>Recommendations</td><td>מציגים רשימת רבי-מכר</td><td>timeout של 150ms ואז fallback סטטי</td></tr>
<tr><td>Feature flags</td><td>ה-flags האחרונים הידועים, אחרת ברירות מחדל בטוחות</td><td>cache מקומי, קובץ bootstrap ל-SDK</td></tr>
<tr><td>Fraud scoring</td><td>מאשרים הזמנות מתחת ל-€100, את השאר שמים בתור לבדיקה</td><td>circuit breaker ומדיניות</td></tr>
<tr><td>ספק מיילים</td><td>שמים בתור ושולחים אחר כך</td><td>async outbox</td></tr>
<tr><td>Search cluster</td><td>רק דפדוף בקטגוריות</td><td>ה-UI מסתיר את תיבת החיפוש דרך flag</td></tr>
<tr><td>ספק תשלומים A</td><td>failover לספק B לתשלומי כרטיס</td><td>ניתוב ב-payment gateway</td></tr></table>
<p>הרבה מהשורות האלה הן החלטות של מוצר, לא של טכנולוגיה. האם לקבל הזמנה מתחת ל-€100 בלי בדיקת fraud זאת שאלה עסקית, ועדיף לשאול אותה עכשיו מאשר בזמן ההשבתה.</p>
<blockquote>⚠️ טיפ לפרודקשן: degrade mode שאף פעם לא הופעל לא עובד. בדוק כל אחד ב-staging עם fault injection (לחסום את התלות עם NetworkPolicy או toxic של Toxiproxy), וכשאתה בטוח, גם ב-game days ב-production.</blockquote>
<p>עכשיו נריץ מחדש את ה-design review. "מה אם ספק ה-login למטה?" ה-sessions הקיימים ממשיכים לעבוד, logins חדשים נכשלים, וחשבון ה-break-glass לא עובר דרך SSO. "ואם אי אפשר למשוך images?" יש pull-through cache באותו region. ה-99.99% מהשקף האחרון כנראה הפך למספר נמוך יותר, אבל כזה שאפשר להגן עליו.</p>
<p>מה לזכור: חלקים בטור מוכפלים, רפליקות עוזרות רק אם הן נכשלות באופן בלתי תלוי, והתלות המסוכנת היא זאת שאף אחד לא צייר. כדי לבדוק באמת את ה-degrade modes שלך, המשך אל <a href="#/lesson/rel-chaos-engineering">chaos engineering</a>. כדי להגביל עד כמה כשל אחד מתפשט, קרא את השיעור על <a href="#/lesson/staff-cells-blast-radius">cells ו-blast radius</a>.</p>`
      }
    }
  ],
  diagram: "user -> CDN -> LB -> API -> [auth*, payments -> PSP*, flags (soft), recs (soft)] -> Postgres\n  hidden: DNS, STS/IAM, registry (startup), secrets/KMS (startup), NTP, CI (deploy path)\n  serial A = product; parallel A = 1 - (1-A)^n (only if independent)",
  handsOn: [
    { cmd: "python3 -c \"import math; deps=[0.9999,0.9995,0.999,0.9995,0.999]; a=math.prod(deps); print(f'{a:.5f} -> {(1-a)*8760:.1f} h/yr')\"", what: { en: "Compute the serial availability of a request path and the yearly downtime it implies.", he: "לחשב את הזמינות בטור של מסלול בקשה ואת ה-downtime השנתי שנגזר ממנה." } },
    { cmd: "kubectl get pods -A -o jsonpath='{range .items[*]}{.spec.containers[*].image}{\"\\n\"}{end}' | cut -d/ -f1 | sort | uniq -c | sort -rn", what: { en: "List the registries your cluster pulls from — each one is a startup dependency.", he: "לרשום את ה-registries שה-cluster מושך מהם — כל אחד מהם הוא תלות של startup." } },
    { cmd: "chronyc tracking | grep -E 'Reference|System time|Leap'", what: { en: "Check the node's time source and current offset; alert if it drifts beyond ~100 ms.", he: "לבדוק את מקור הזמן של ה-node ואת ה-offset הנוכחי; alert אם הוא סוטה מעבר לכ-100ms." } },
    { cmd: "kubectl exec deploy/api -- env | grep -i AWS_STS_REGIONAL_ENDPOINTS", what: { en: "Verify workloads use regional STS endpoints rather than the global one, which can still be served from us-east-1.", he: "לוודא שה-workloads משתמשים ב-STS endpoints אזוריים ולא ב-endpoint הגלובלי, שעדיין יכול להיות מוגש מ-us-east-1." } }
  ],
  mnemonic: {
    en: "\"Series multiplies the risk, parallel divides it — only if they don't fail together.\" And: \"If recovery needs it, it's a dependency.\"",
    he: "\"בטור — הסיכון מוכפל, במקביל — הוא מתחלק, רק אם הם לא נופלים ביחד.\" ועוד: \"אם ההתאוששות צריכה את זה, זו תלות.\""
  },
  pitfalls: [
    { en: "Computing parallel availability as if replicas were independent while they share config, deploys, region or certificates.", he: "לחשב זמינות במקביל כאילו ה-replicas בלתי תלויות, כשהן חולקות config, deploys, region או certificates." },
    { en: "Mapping only the request path and forgetting the startup and deploy paths (registry, secrets, CI).", he: "למפות רק את מסלול הבקשה ולשכוח את מסלולי ה-startup וה-deploy (registry, secrets, CI)." },
    { en: "Relying on autoscaling or IAM changes to recover from an outage — those control planes are often impaired at the same time.", he: "לסמוך על autoscaling או שינויי IAM כדי להתאושש מהשבתה — ה-control planes האלה הרבה פעמים פגועים באותו זמן." },
    { en: "Defining degrade modes on paper and never injecting the failure to test them.", he: "להגדיר degrade modes על הנייר ואף פעם לא להזריק את הכשל כדי לבדוק אותם." }
  ],
  interview: [
    { q: { en: "Your service has 6 hard dependencies, each 99.95%. What's the best SLO you can honestly offer, and how would you raise it?", he: "לשירות שלך יש 6 תלויות hard, כל אחת 99.95%. מה ה-SLO הכי טוב שאפשר להציע ביושר, ואיך תעלה אותו?" },
      a: { en: "0.9995^6 ≈ 99.70% before counting your own failures, so ~99.7% at best. Raise it by turning hard dependencies into soft ones (caching, fallbacks, async queues), adding truly independent redundancy (multi-provider, multi-region) and removing dependencies from the request path.", he: "0.9995^6 ≈ 99.70% עוד לפני הכשלים של עצמך, אז בערך 99.7% במקרה הטוב. מעלים על ידי הפיכת תלויות hard ל-soft (caching, fallbacks, תורים אסינכרוניים), הוספת redundancy בלתי תלויה באמת (כמה ספקים, כמה regions) והוצאת תלויות ממסלול הבקשה." } },
    { q: { en: "What is static stability? Give an example.", he: "מה זה static stability? תן דוגמה." },
      a: { en: "The ability to keep operating through a dependency failure without needing to make changes. Example: provisioning 3 AZs at 150% so losing an AZ needs no scaling, or a service mesh data plane that keeps routing with last-known config when the control plane is down.", he: "היכולת להמשיך לפעול בזמן כשל של תלות בלי צורך לבצע שינויים. דוגמה: להקצות 3 AZs ב-150% כך שאיבוד AZ לא דורש scaling, או data plane של service mesh שממשיך לנתב עם ה-config האחרון הידוע כשה-control plane למטה." } }
  ],
  quiz: [
    { q: { en: "A request path has three serial dependencies at 99.9% each. What's the combined availability?", he: "למסלול בקשה יש שלוש תלויות בטור של 99.9% כל אחת. מה הזמינות המשולבת?" },
      options: [
        { en: "99.9%", he: "99.9%" },
        { en: "About 99.7%", he: "בערך 99.7%" },
        { en: "99.999%", he: "99.999%" },
        { en: "About 97%", he: "בערך 97%" }
      ], answer: 1,
      explain: { en: "0.999³ ≈ 0.997. Serial dependencies multiply, so each added hop lowers availability.", he: "0.999³ ≈ 0.997. תלויות בטור מוכפלות, אז כל hop נוסף מוריד את הזמינות." } },
    { q: { en: "In FMEA, what does a high Detection score mean?", he: "ב-FMEA, מה המשמעות של ציון Detection גבוה?" },
      options: [
        { en: "The failure is easy to detect", he: "קל לזהות את הכשל" },
        { en: "The failure is hard to detect before it causes impact", he: "קשה לזהות את הכשל לפני שהוא גורם נזק" },
        { en: "The failure happens often", he: "הכשל קורה הרבה" },
        { en: "The failure is severe", he: "הכשל חמור" }
      ], answer: 1,
      explain: { en: "Detection is scored so 10 = we'd never notice in time. That's why silent failures (like an expiring CA) rank high in RPN = S × O × D.", he: "Detection מדורג כך ש-10 = לא היינו שמים לב בזמן. בגלל זה כשלים שקטים (כמו CA שעומד לפוג) מדורגים גבוה ב-RPN = S × O × D." } },
    { q: { en: "Why can two replicas at 99% each fail to deliver the theoretical 99.99%?", he: "למה שתי replicas של 99% כל אחת עלולות לא לספק את ה-99.99% התיאורטי?" },
      options: [
        { en: "Because the formula is 99% + 99%", he: "כי הנוסחה היא 99% + 99%" },
        { en: "Because they share common-mode failures (same config push, region, certificate, deploy), so failures aren't independent", he: "כי הן חולקות common-mode failures (אותה דחיפת config, region, certificate, deploy), אז הכשלים לא בלתי תלויים" },
        { en: "Because load balancers add latency", he: "כי load balancers מוסיפים latency" },
        { en: "They always deliver 99.99%", he: "הן תמיד מספקות 99.99%" }
      ], answer: 1,
      explain: { en: "1 − (1 − A)^n holds only for independent failures. Correlated failures cap real-world redundancy.", he: "1 − (1 − A)^n נכון רק לכשלים בלתי תלויים. כשלים מתואמים מגבילים את ה-redundancy בעולם האמיתי." } },
    { q: { en: "Which design is statically stable when the AWS STS global endpoint is impaired?", he: "איזה תכנון הוא statically stable כשה-endpoint הגלובלי של AWS STS פגוע?" },
      options: [
        { en: "Workloads configured to use regional STS endpoints", he: "workloads שמוגדרים להשתמש ב-STS endpoints אזוריים" },
        { en: "Creating new IAM roles during the incident", he: "ליצור IAM roles חדשים בזמן האינסידנט" },
        { en: "Restarting all pods to refresh credentials", he: "לעשות restart לכל ה-Pod-ים כדי לרענן credentials" },
        { en: "Switching to long-lived IAM user access keys mid-incident", he: "לעבור באמצע האינסידנט ל-access keys ארוכי טווח של IAM user" }
      ], answer: 0,
      explain: { en: "Regional STS endpoints remove any dependency on us-east-1 in advance. The other options need changes or the impaired control plane during the incident.", he: "STS endpoints אזוריים מסירים מראש כל תלות ב-us-east-1. שאר האפשרויות דורשות שינויים או את ה-control plane הפגוע בזמן האינסידנט." } }
  ],
  related: ["rel-ha", "rel-bcdr", "rel-chaos-engineering", "staff-cells-blast-radius", "rel-sli-slo-sla", "net-dns"]
});

INFRA.lessons.push({
  id: "obs-profiling-synthetics",
  track: "observability",
  order: 30,
  icon: "🔬",
  level: 3,
  minutes: 16,
  title: { en: "Continuous Profiling, Synthetic Monitoring & RUM", he: "Continuous Profiling, Synthetic Monitoring ו-RUM" },
  tldr: {
    en: "Metrics, logs and traces tell you THAT something is slow; continuous profiling tells you WHICH line of code burns the CPU. Synthetics tell you the site is broken before users do (even at 3 a.m. with zero traffic), and RUM tells you what real users on real phones actually experienced.",
    he: "מטריקות, לוגים ו-traces אומרים לך ש-משהו איטי; continuous profiling אומר לך איזו שורת קוד שורפת את ה-CPU. Synthetics אומרים לך שהאתר שבור לפני שהמשתמשים מגלים (גם ב-3 בלילה בלי traffic), ו-RUM אומר לך מה משתמשים אמיתיים על טלפונים אמיתיים חוו בפועל."
  },
  intro: {
    en: `<p>The dashboards are green. Server p99 is a flat 120 ms, the error rate is close to zero, and nobody has been paged. In the same hour a support engineer forwards three complaints: the site is slow on phones, the checkout button does nothing in Safari, and one customer couldn't reach the site at all last night. And the compute bill went up again, with no explanation.</p>
<p>Metrics, logs and traces look at your system from the server's side, and at the level of requests. Three other tools look from different places. Profiling looks inside the code, synthetic monitoring looks from outside on a schedule, and RUM looks from the user's own device. By the end of this lesson you'll be able to read a flame graph, set up a probe that doesn't page you for nothing, and match each of these complaints to the tool that would have caught it.</p>`,
    he: `<p>ה-dashboards ירוקים. ה-p99 בשרת הוא 120 ms יציב, שיעור השגיאות קרוב לאפס, ואף אחד לא קיבל page. באותה שעה מישהו מה-support מעביר שלוש תלונות: האתר איטי בטלפונים, כפתור ה-checkout לא עושה כלום ב-Safari, ולקוח אחד לא הצליח אתמול בלילה להגיע לאתר בכלל. וחשבון ה-compute שוב עלה, בלי הסבר.</p>
<p>metrics, לוגים ו-traces מסתכלים על המערכת מהצד של השרת, וברמה של בקשות. שלושה כלים אחרים מסתכלים ממקומות אחרים. ה-profiling מסתכל אל תוך הקוד, ה-synthetic monitoring מסתכל מבחוץ לפי לוח זמנים, וה-RUM מסתכל מהמכשיר של המשתמש. בסוף השיעור תדע לקרוא flame graph, להגדיר probe שלא יעיר אותך לחינם, ולהתאים לכל אחת מהתלונות האלה את הכלי שהיה תופס אותה.</p>`
  },
  analogy: {
    en: "Running a restaurant. Synthetic monitoring is a mystery shopper who orders the same dish every 5 minutes from three different branches: you know immediately if the kitchen is closed. RUM is reading every real customer's receipt timestamps: slow on Fridays, slow for delivery to the far suburbs. Profiling is a camera in the kitchen showing that 40% of the chef's time goes to peeling garlic by hand.",
    he: "מנהל מסעדה. Synthetic monitoring הוא לקוח סמוי שמזמין את אותה מנה כל 5 דקות משלושה סניפים שונים: אתה יודע מיד אם המטבח סגור. RUM זה לקרוא את חותמות הזמן על כל קבלה של לקוח אמיתי: איטי בימי שישי, איטי במשלוחים לפרברים הרחוקים. Profiling זו מצלמה במטבח שמראה ש-40% מהזמן של השף הולך על קילוף שום ביד."
  },
  sections: [
    {
      h: { en: "Which code burns the CPU? Continuous profiling", he: "איזה קוד שורף את ה-CPU? continuous profiling" },
      body: {
        en: `<p>Start with the bill. A trace can tell you that a request spent most of its time inside your service, but not in which function. A <strong>profiler</strong> can. It samples stack traces (typically ~100 times per second per CPU, for CPU profiles) and adds them up, so the functions that run most appear most.</p>
<p><strong>Continuous</strong> profiling does this all the time, in production, at ~1-3% overhead, and stores the profiles like time series. You can then ask "what was the API doing at 14:05 when p99 spiked?", or compare the hour before a deploy with the hour after it.</p>
<p>The tool depends on your language and on how much you want to touch the code:</p>
<table><tr><th>Tool</th><th>How</th><th>Notes</th></tr>
<tr><td><strong>Go pprof</strong></td><td>Built-in; <code>net/http/pprof</code> exposes <code>/debug/pprof/</code></td><td>CPU, heap, goroutine, mutex, block profiles</td></tr>
<tr><td><strong>async-profiler</strong> (JVM)</td><td>Uses <code>perf_events</code> + AsyncGetCallTrace, no safepoint bias</td><td>CPU, alloc, lock, wall-clock; outputs HTML flame graphs / JFR</td></tr>
<tr><td><strong>py-spy</strong> (Python)</td><td>Reads process memory from outside, no code changes</td><td><code>py-spy top</code> / <code>record</code>; works on a live PID</td></tr>
<tr><td><strong>Grafana Pyroscope</strong></td><td>SDK push or Alloy agent (incl. eBPF); stores and queries profiles</td><td>Integrates with Grafana, trace-to-profile links</td></tr>
<tr><td><strong>Parca</strong></td><td>eBPF agent, whole-node, zero instrumentation</td><td>Samples at 19 Hz by default to keep overhead tiny</td></tr>
<tr><td><strong>OpenTelemetry eBPF profiler</strong></td><td>Donated by Elastic (2024); feeds OTel's new profiles signal</td><td>Profiles signal still maturing — check its status before relying on it</td></tr></table>
<p>You don't need a platform to try it. Each of these commands takes a profile from a process that is already running:</p>
<pre># Go: grab a 30 s CPU profile from a running service and open the web UI
$ go tool pprof -http=:8080 'http://payments:6060/debug/pprof/profile?seconds=30'
$ go tool pprof -top 'http://payments:6060/debug/pprof/heap'     # who holds memory now

# JVM: 30 s CPU flame graph of PID 4242 (async-profiler 3.x)
$ asprof -d 30 -e cpu -f /tmp/cpu.html 4242
$ asprof -d 30 -e alloc -f /tmp/alloc.html 4242               # allocation hot spots → GC pressure

# Python: live top-like view, then a flame graph
$ py-spy top --pid 1234
$ py-spy record -o profile.svg --pid 1234 --duration 30</pre>
<blockquote>⚠️ Production tip: eBPF profilers need to unwind stacks. Binaries compiled without frame pointers (common for C/C++ and older runtimes) give broken stacks, unless the profiler supports DWARF-based unwinding, and interpreted/JIT languages need runtime-specific support for symbols. And never expose <code>/debug/pprof</code> on a public port: it leaks internals and can be used to burn CPU.</blockquote>
<p>The result usually opens as a colourful picture that few people were ever taught to read.</p>`,
        he: `<p>נתחיל מהחשבון. trace יכול להגיד לך שבקשה בילתה את רוב הזמן בתוך השירות שלך, אבל לא באיזו פונקציה. <strong>profiler</strong> יכול. הוא דוגם stack traces (בדרך כלל בערך 100 פעמים בשנייה לכל CPU, בפרופיל CPU) ומסכם אותם, כך שהפונקציות שרצות הכי הרבה מופיעות הכי הרבה.</p>
<p><strong>Continuous</strong> profiling עושה את זה כל הזמן, ב-production, ב-overhead של בערך 1-3%, ושומר את הפרופילים כמו time series. אז אפשר לשאול "מה ה-API עשה ב-14:05 כשה-p99 קפץ?", או להשוות את השעה שלפני deploy לשעה שאחריו.</p>
<p>הכלי תלוי בשפה שלך ובכמה אתה רוצה לגעת בקוד:</p>
<table><tr><th>כלי</th><th>איך</th><th>הערות</th></tr>
<tr><td><strong>Go pprof</strong></td><td>מובנה; <code>net/http/pprof</code> חושף את <code>/debug/pprof/</code></td><td>פרופילים של CPU, heap, goroutine, mutex, block</td></tr>
<tr><td><strong>async-profiler</strong> (JVM)</td><td>משתמש ב-<code>perf_events</code> וב-AsyncGetCallTrace, בלי safepoint bias</td><td>CPU, alloc, lock, wall-clock; מוציא flame graphs ב-HTML או JFR</td></tr>
<tr><td><strong>py-spy</strong> (Python)</td><td>קורא את זיכרון התהליך מבחוץ, בלי לשנות קוד</td><td><code>py-spy top</code> או <code>record</code>; עובד על PID חי</td></tr>
<tr><td><strong>Grafana Pyroscope</strong></td><td>push מ-SDK או agent של Alloy (כולל eBPF); שומר ומתשאל פרופילים</td><td>משתלב ב-Grafana, קישורים מ-trace לפרופיל</td></tr>
<tr><td><strong>Parca</strong></td><td>agent מבוסס eBPF, על כל ה-node, בלי אינסטרומנטציה</td><td>דוגם ב-19 Hz כברירת מחדל כדי לשמור על overhead זעיר</td></tr>
<tr><td><strong>OpenTelemetry eBPF profiler</strong></td><td>נתרם על ידי Elastic (2024); מזין את ה-profiles signal החדש של OTel</td><td>ה-profiles signal עדיין מתבגר — תבדוק את הסטטוס שלו לפני שאתה נשען עליו</td></tr></table>
<p>לא צריך פלטפורמה כדי לנסות. כל אחת מהפקודות האלה לוקחת פרופיל מתהליך שכבר רץ:</p>
<pre># Go: grab a 30 s CPU profile from a running service and open the web UI
$ go tool pprof -http=:8080 'http://payments:6060/debug/pprof/profile?seconds=30'
$ go tool pprof -top 'http://payments:6060/debug/pprof/heap'     # who holds memory now

# JVM: 30 s CPU flame graph of PID 4242 (async-profiler 3.x)
$ asprof -d 30 -e cpu -f /tmp/cpu.html 4242
$ asprof -d 30 -e alloc -f /tmp/alloc.html 4242               # allocation hot spots → GC pressure

# Python: live top-like view, then a flame graph
$ py-spy top --pid 1234
$ py-spy record -o profile.svg --pid 1234 --duration 30</pre>
<blockquote>⚠️ טיפ לפרודקשן: profilers מבוססי eBPF צריכים לפרוש את ה-stack. בינאריים שקומפלו בלי frame pointers (נפוץ ב-C/C++ וב-runtimes ישנים) נותנים stacks שבורים, אלא אם ה-profiler תומך ב-unwinding מבוסס DWARF, ושפות interpreted/JIT צריכות תמיכה ספציפית ל-runtime בשביל symbols. ואף פעם אל תחשוף את <code>/debug/pprof</code> על port ציבורי: זה מדליף פרטים פנימיים, ואפשר לנצל את זה כדי לשרוף CPU.</blockquote>
<p>התוצאה נפתחת בדרך כלל כתמונה צבעונית שמעט אנשים למדו אי פעם לקרוא.</p>`
      }
    },
    {
      h: { en: "Reading a flame graph", he: "איך קוראים flame graph" },
      body: {
        en: `<p>Here is a small one, drawn in text. Before you read the explanation, try to guess which box you would fix first:</p>
<pre>|                    main.handleCheckout (100%)                               |
|   json.Marshal (38%)          |  db.Query (22%)   | tax.Calculate (31%) |gc|
| reflect.Value (29%) |encode..|  pgx.read..        | regexp.Compile (27%)|  |</pre>
<p>The <strong>Y axis is stack depth</strong>, with callers below and callees above. (Icicle graphs, like this drawing, are flipped, with the caller on top.) The <strong>X axis is NOT time</strong>. The frames are sorted alphabetically and merged, and the <strong>width is the share of samples</strong>: time on CPU in a CPU profile, bytes in an alloc profile.</p>
<p>So you look for <strong>wide plateaus at the far end of the stack</strong>, functions that burn CPU themselves ("self time"). The one to fix here is <code>regexp.Compile</code>, at 27% inside <code>tax.Calculate</code>. Somebody compiles a regex on every request. Move it to a package-level variable, and you save a quarter of the CPU. The next candidate is <code>json.Marshal</code>, which spends 29% in <code>reflect</code>. That's serialization based on reflection, so consider a code-generated encoder or smaller payloads.</p>
<p>When you compare two versions, use a <strong>differential flame graph</strong> (the "diff" view in Pyroscope): red grew after the deploy, green shrank. It's the fastest way to answer "why did CPU go up 20% after v2.31?".</p>
<p>One warning before you profile everything as CPU. A function that waits for a lock doesn't use the CPU, so it won't appear there. Choose the profile by the symptom:</p>
<table><tr><th>Symptom</th><th>Profile</th></tr>
<tr><td>High CPU, throttling</td><td>CPU (on-CPU)</td></tr>
<tr><td>High latency but low CPU</td><td>Off-CPU / wall-clock (waiting on locks, I/O, network)</td></tr>
<tr><td>GC pauses, memory growth</td><td>Allocation + heap (in-use)</td></tr>
<tr><td>Goroutine/thread pileup</td><td>Goroutine dump / lock (mutex, block) profile</td></tr></table>
<blockquote>💡 Real world: teams routinely cut 20-40% of their compute bill after turning on continuous profiling fleet-wide. The top hot spots (JSON, regex, logging, compression, TLS handshakes without session reuse) are similar everywhere, and they were invisible in metrics.</blockquote>
<p>That explains the bill. The customer who couldn't reach the site left no trace at all, because the request never arrived.</p>`,
        he: `<p>הנה אחד קטן, מצויר בטקסט. לפני שתקרא את ההסבר, נסה לנחש איזו קופסה היית מתקן קודם:</p>
<pre>|                    main.handleCheckout (100%)                               |
|   json.Marshal (38%)          |  db.Query (22%)   | tax.Calculate (31%) |gc|
| reflect.Value (29%) |encode..|  pgx.read..        | regexp.Compile (27%)|  |</pre>
<p><strong>ציר Y הוא עומק ה-stack</strong>, הקוראים למטה והנקראים למעלה. (ב-icicle graphs, כמו בציור הזה, זה הפוך, והקורא למעלה.) <strong>ציר X הוא לא זמן</strong>. ה-frames ממוינים לפי א"ב וממוזגים, ו<strong>הרוחב הוא החלק מה-samples</strong>: זמן על ה-CPU בפרופיל CPU, bytes בפרופיל alloc.</p>
<p>לכן מחפשים <strong>רמות רחבות בקצה הרחוק של ה-stack</strong>, פונקציות ששורפות CPU בעצמן ("self time"). מה שכדאי לתקן כאן הוא <code>regexp.Compile</code>, ב-27% בתוך <code>tax.Calculate</code>. מישהו מקמפל regex בכל בקשה. העבר אותו למשתנה ברמת ה-package, וחסכת רבע מה-CPU. המועמד הבא הוא <code>json.Marshal</code>, שמבלה 29% ב-<code>reflect</code>. זה serialization שנשען על reflection, אז שקול encoder שנוצר מראש כקוד או payloads קטנים יותר.</p>
<p>כשמשווים שתי גרסאות, משתמשים ב-<strong>differential flame graph</strong> (תצוגת ה-"diff" ב-Pyroscope): אדום גדל אחרי ה-deploy, ירוק קטן. זאת הדרך הכי מהירה לענות על "למה ה-CPU עלה ב-20% אחרי v2.31?".</p>
<p>אזהרה אחת לפני שתעשה לכול פרופיל CPU. פונקציה שמחכה ל-lock לא משתמשת ב-CPU, ולכן היא לא תופיע שם. בחר את הפרופיל לפי הסימפטום:</p>
<table><tr><th>סימפטום</th><th>פרופיל</th></tr>
<tr><td>CPU גבוה, throttling</td><td>CPU (on-CPU)</td></tr>
<tr><td>latency גבוה אבל CPU נמוך</td><td>Off-CPU או wall-clock (המתנה ל-locks, I/O, רשת)</td></tr>
<tr><td>GC pauses, זיכרון שגדל</td><td>Allocation ו-heap (in-use)</td></tr>
<tr><td>הצטברות goroutines או threads</td><td>goroutine dump או פרופיל lock (mutex, block)</td></tr></table>
<blockquote>💡 מהשטח: צוותים מורידים באופן קבוע 20-40% מחשבון ה-compute אחרי שהם מדליקים continuous profiling על כל הצי. ה-hot spots המובילים (JSON, regex, logging, דחיסה, TLS handshakes בלי session reuse) דומים בכל מקום, ובמטריקות הם היו בלתי נראים.</blockquote>
<p>זה מסביר את החשבון. הלקוח שלא הצליח להגיע לאתר לא השאיר שום עקבה, כי הבקשה שלו אף פעם לא הגיעה.</p>`
      }
    },
    {
      h: { en: "Asking from outside, on a schedule: synthetic monitoring", he: "לשאול מבחוץ, לפי לוח זמנים: synthetic monitoring" },
      body: {
        en: `<p>When a DNS record breaks, users are sent nowhere and your server-side metrics just go quiet. At night, or in a new region without users, quiet looks normal. <strong>Synthetic monitoring</strong> fills the silence: it runs scripted checks from outside, on a schedule, from several locations, so there is always at least one "user".</p>
<p><strong>Level 1 is a protocol probe.</strong> The Prometheus blackbox exporter sends a request and checks the answer. The config has three parts, what a good answer is, whom to ask, and when to alert:</p>
<pre># blackbox.yml
modules:
  http_2xx_json:
    prober: http
    timeout: 5s
    http:
      valid_status_codes: [200]
      fail_if_body_not_matches_regexp: ['"status":"ok"']
      preferred_ip_protocol: ip4

# prometheus.yml scrape job (multi-target pattern)
- job_name: blackbox
  metrics_path: /probe
  params: { module: [http_2xx_json] }
  static_configs: [{ targets: ['https://api.example.com/healthz'] }]
  relabel_configs:
    - { source_labels: [__address__], target_label: __param_target }
    - { source_labels: [__param_target], target_label: instance }
    - { target_label: __address__, replacement: blackbox-exporter:9115 }

# alert: failing from at least 2 probe locations for 3 min (avoid one flaky location paging you)
- alert: EndpointDown
  expr: count by (instance) (probe_success == 0) &gt;= 2
  for: 3m</pre>
<p>The relabeling in the middle looks strange at first. Prometheus really scrapes the exporter, and passes the site's address as a parameter. The alert at the end waits for failures from at least 2 locations, so one flaky probe region won't wake you up.</p>
<p>The probe also gives you useful series: <code>probe_success</code>, <code>probe_duration_seconds</code>, <code>probe_http_status_code</code>, <code>probe_ssl_earliest_cert_expiry</code>, and <code>probe_http_duration_seconds{phase="resolve|connect|tls|processing|transfer"}</code>, which breaks the latency down by phase.</p>
<p><strong>Level 2 is a browser journey.</strong> A health endpoint can return 200 while the checkout is broken, so a real headless browser walks through what a user does: login → search → add to cart → checkout with a test card. Checkly (Playwright), Datadog Synthetics, Grafana Synthetic Monitoring (k6 browser), AWS CloudWatch Synthetics canaries and New Relic all do it, with scripts that look like this:</p>
<pre>// Playwright-style journey (Checkly / k6 browser are very similar)
test('checkout journey', async ({ page }) =&gt; {
  await page.goto('https://shop.example.com');
  await page.getByRole('searchbox').fill('coffee');
  await page.getByRole('button', { name: 'Search' }).click();
  await page.getByText('Espresso Beans 1kg').click();
  await page.getByRole('button', { name: 'Add to cart' }).click();
  await page.goto('https://shop.example.com/checkout');
  await expect(page.getByText('Order summary')).toBeVisible({ timeout: 5000 });
});</pre>
<blockquote>⚠️ Production tip: synthetic users need care. Tag their traffic (header or test accounts), so it's excluded from business analytics and fraud models. Use a sandbox payment method. And don't let a 1-minute browser check from 10 locations quietly become your most expensive monitoring line item.</blockquote>
<p>A script runs from a clean data center on a fast network. Your customers don't.</p>`,
        he: `<p>כשרשומת DNS נשברת, המשתמשים נשלחים לשום מקום והמטריקות בצד השרת פשוט משתתקות. בלילה, או ב-region חדש בלי משתמשים, שקט נראה נורמלי. <strong>Synthetic monitoring</strong> ממלא את השקט: הוא מריץ בדיקות מתוסרטות מבחוץ, לפי לוח זמנים ומכמה מיקומים, כך שתמיד יש לפחות "משתמש" אחד.</p>
<p><strong>רמה 1 היא probe ברמת הפרוטוקול.</strong> ה-blackbox exporter של Prometheus שולח בקשה ובודק את התשובה. בקונפיגורציה יש שלושה חלקים, מהי תשובה טובה, את מי שואלים, ומתי שולחים alert:</p>
<pre># blackbox.yml
modules:
  http_2xx_json:
    prober: http
    timeout: 5s
    http:
      valid_status_codes: [200]
      fail_if_body_not_matches_regexp: ['"status":"ok"']
      preferred_ip_protocol: ip4

# prometheus.yml scrape job (multi-target pattern)
- job_name: blackbox
  metrics_path: /probe
  params: { module: [http_2xx_json] }
  static_configs: [{ targets: ['https://api.example.com/healthz'] }]
  relabel_configs:
    - { source_labels: [__address__], target_label: __param_target }
    - { source_labels: [__param_target], target_label: instance }
    - { target_label: __address__, replacement: blackbox-exporter:9115 }

# alert: failing from at least 2 probe locations for 3 min (avoid one flaky location paging you)
- alert: EndpointDown
  expr: count by (instance) (probe_success == 0) &gt;= 2
  for: 3m</pre>
<p>ה-relabeling שבאמצע נראה מוזר בהתחלה. בפועל Prometheus עושה scrape ל-exporter, ומעביר לו את כתובת האתר כפרמטר. ה-alert שבסוף מחכה לכשל מ-2 מיקומים לפחות, כך ש-region אחד לא יציב של probes לא יעיר אותך.</p>
<p>ה-probe נותן גם series שימושיים: <code>probe_success</code>, <code>probe_duration_seconds</code>, <code>probe_http_status_code</code>, <code>probe_ssl_earliest_cert_expiry</code>, ו-<code>probe_http_duration_seconds{phase="resolve|connect|tls|processing|transfer"}</code>, שמפרק את ה-latency לפי שלבים.</p>
<p><strong>רמה 2 היא מסע בדפדפן.</strong> endpoint של health יכול להחזיר 200 בזמן שה-checkout שבור, ולכן דפדפן headless אמיתי עובר על מה שמשתמש עושה: login ← חיפוש ← הוספה לעגלה ← checkout עם כרטיס בדיקה. Checkly (Playwright), Datadog Synthetics, Grafana Synthetic Monitoring (k6 browser), canaries של AWS CloudWatch Synthetics ו-New Relic עושים את זה, עם סקריפטים שנראים ככה:</p>
<pre>// Playwright-style journey (Checkly / k6 browser are very similar)
test('checkout journey', async ({ page }) =&gt; {
  await page.goto('https://shop.example.com');
  await page.getByRole('searchbox').fill('coffee');
  await page.getByRole('button', { name: 'Search' }).click();
  await page.getByText('Espresso Beans 1kg').click();
  await page.getByRole('button', { name: 'Add to cart' }).click();
  await page.goto('https://shop.example.com/checkout');
  await expect(page.getByText('Order summary')).toBeVisible({ timeout: 5000 });
});</pre>
<blockquote>⚠️ טיפ לפרודקשן: משתמשים סינתטיים צריכים טיפול. תייג את ה-traffic שלהם (header או חשבונות בדיקה), כדי שלא ייכנס ל-analytics העסקי ולמודלים של fraud. השתמש באמצעי תשלום של sandbox. ואל תיתן לבדיקת דפדפן כל דקה מ-10 מיקומים להפוך בשקט לשורה הכי יקרה בחשבון ה-monitoring.</blockquote>
<p>סקריפט רץ מ-data center נקי על רשת מהירה. הלקוחות שלך לא.</p>`
      }
    },
    {
      h: { en: "What real users feel: RUM and Core Web Vitals", he: "מה משתמשים אמיתיים מרגישים: RUM ו-Core Web Vitals" },
      body: {
        en: `<p><strong>Real User Monitoring</strong> is a piece of JavaScript (or a mobile SDK) in the real client that reports what each user experienced: page loads, errors, long tasks and slow API calls. You can slice it by country, device, browser, connection type and release.</p>
<p>What should it measure? Google's <strong>Core Web Vitals</strong> are a good default. They are assessed at the <strong>75th percentile</strong> of page loads, separately for mobile and desktop:</p>
<table><tr><th>Metric</th><th>Measures</th><th>Good</th><th>Poor</th></tr>
<tr><td><strong>LCP</strong> Largest Contentful Paint</td><td>Loading: when the main content appears</td><td>≤ 2.5 s</td><td>&gt; 4 s</td></tr>
<tr><td><strong>INP</strong> Interaction to Next Paint</td><td>Responsiveness to clicks/taps/keys (replaced FID in March 2024)</td><td>≤ 200 ms</td><td>&gt; 500 ms</td></tr>
<tr><td><strong>CLS</strong> Cumulative Layout Shift</td><td>Visual stability: content jumping around</td><td>≤ 0.1</td><td>&gt; 0.25</td></tr></table>
<p>In code, collecting them takes a few lines. Look at how <code>send</code> leaves the browser:</p>
<pre>import { onLCP, onINP, onCLS, onTTFB } from 'web-vitals';

function send(metric) {
  const body = JSON.stringify({
    name: metric.name, value: metric.value, rating: metric.rating,   // 'good' | 'needs-improvement' | 'poor'
    id: metric.id, page: location.pathname, release: window.APP_VERSION,
  });
  navigator.sendBeacon('/rum', body);   // survives page unload, unlike fetch() without keepalive
}
onLCP(send); onINP(send); onCLS(send); onTTFB(send);</pre>
<p>Many measurements are final only when the user leaves the page, and that is why the code uses <code>sendBeacon</code>: the request survives the page being closed.</p>
<p>RUM can also connect the front end to the back end. If the browser sends a <code>traceparent</code> header, a slow click becomes a distributed trace through your API. OpenTelemetry has browser instrumentation, and commercial RUM (Datadog, Sentry, New Relic, Grafana Faro, Elastic) does this out of the box.</p>
<blockquote>💡 Real world: your server p99 can be a flat 120 ms while users in India on mid-range Android phones see an LCP of 5 s. The problem is a 2 MB JavaScript bundle and a hero image without <code>fetchpriority="high"</code>, which no server-side signal can see. Only RUM shows it.</blockquote>
<p>We now have all the tools. Let's go back to the complaints.</p>`,
        he: `<p><strong>Real User Monitoring</strong> הוא קטע JavaScript (או SDK במובייל) בתוך הלקוח האמיתי, שמדווח מה כל משתמש חווה: טעינות עמוד, שגיאות, long tasks וקריאות API איטיות. אפשר לפלח את זה לפי מדינה, מכשיר, דפדפן, סוג חיבור וגרסה.</p>
<p>מה כדאי למדוד? ה-<strong>Core Web Vitals</strong> של Google הם ברירת מחדל טובה. הם נבחנים ב<strong>אחוזון 75</strong> של טעינות העמוד, בנפרד ל-mobile ול-desktop:</p>
<table><tr><th>מטריקה</th><th>מודדת</th><th>טוב</th><th>גרוע</th></tr>
<tr><td><strong>LCP</strong> Largest Contentful Paint</td><td>טעינה: מתי התוכן המרכזי מופיע</td><td>≤ 2.5 s</td><td>&gt; 4 s</td></tr>
<tr><td><strong>INP</strong> Interaction to Next Paint</td><td>תגובתיות ללחיצות, נגיעות ומקשים (החליף את FID במרץ 2024)</td><td>≤ 200 ms</td><td>&gt; 500 ms</td></tr>
<tr><td><strong>CLS</strong> Cumulative Layout Shift</td><td>יציבות ויזואלית: תוכן שקופץ</td><td>≤ 0.1</td><td>&gt; 0.25</td></tr></table>
<p>בקוד, האיסוף שלהם הוא כמה שורות. הסתכל איך <code>send</code> יוצא מהדפדפן:</p>
<pre>import { onLCP, onINP, onCLS, onTTFB } from 'web-vitals';

function send(metric) {
  const body = JSON.stringify({
    name: metric.name, value: metric.value, rating: metric.rating,   // 'good' | 'needs-improvement' | 'poor'
    id: metric.id, page: location.pathname, release: window.APP_VERSION,
  });
  navigator.sendBeacon('/rum', body);   // survives page unload, unlike fetch() without keepalive
}
onLCP(send); onINP(send); onCLS(send); onTTFB(send);</pre>
<p>הרבה מהמדידות סופיות רק כשהמשתמש עוזב את העמוד, ולכן הקוד משתמש ב-<code>sendBeacon</code>: הבקשה שורדת גם כשהעמוד נסגר.</p>
<p>ה-RUM גם יכול לחבר את ה-front end ל-back end. אם הדפדפן שולח header של <code>traceparent</code>, לחיצה איטית הופכת ל-distributed trace שעובר דרך ה-API שלך. ל-OpenTelemetry יש instrumentation לדפדפן, ו-RUM מסחרי (Datadog, Sentry, New Relic, Grafana Faro, Elastic) עושה את זה מהקופסה.</p>
<blockquote>💡 מהשטח: ה-p99 בשרת שלך יכול להיות 120ms יציב בזמן שמשתמשים בהודו עם טלפוני Android בינוניים רואים LCP של 5 שניות. הבעיה היא bundle של JavaScript במשקל 2MB ותמונת hero בלי <code>fetchpriority="high"</code>, ושום סיגנל בצד השרת לא רואה את זה. רק RUM מראה את זה.</blockquote>
<p>יש לנו עכשיו את כל הכלים. נחזור לתלונות.</p>`
      }
    },
    {
      h: { en: "Which tool would have caught it?", he: "איזה כלי היה תופס את זה?" },
      body: {
        en: `<p>Find our complaints in this table: the slow phones, the Safari button, the site that was unreachable at night, and the bill. Read each row from left to right, and see how few failures one tool covers alone:</p>
<table><tr><th>Failure</th><th>Server metrics/traces</th><th>Synthetics</th><th>RUM</th><th>Profiling</th></tr>
<tr><td>DNS record deleted / CDN misrouted</td><td>❌ (traffic just drops)</td><td>✅ immediately</td><td>⚠️ only if beacons reach you</td><td>❌</td></tr>
<tr><td>Site down at 03:00, zero traffic</td><td>❌</td><td>✅</td><td>❌</td><td>❌</td></tr>
<tr><td>Expiring cert, broken login flow</td><td>⚠️</td><td>✅</td><td>⚠️ after users hit it</td><td>❌</td></tr>
<tr><td>Slow for mobile users in one country</td><td>❌</td><td>⚠️ if you probe from there</td><td>✅</td><td>❌</td></tr>
<tr><td>JS error breaking checkout button on Safari</td><td>❌</td><td>⚠️ if you test Safari</td><td>✅</td><td>❌</td></tr>
<tr><td>CPU up 30% after deploy, cost spike</td><td>✅ that it happened</td><td>❌</td><td>❌</td><td>✅ which function</td></tr>
<tr><td>p99 latency from lock contention</td><td>✅ trace shows the slow span</td><td>⚠️</td><td>⚠️</td><td>✅ off-CPU / mutex profile shows why</td></tr></table>
<p>None of the four appears as a clear ✅ in the server column, except that you'd know the CPU went up. That's how the dashboards could be green and the customers unhappy at the same time.</p>
<p>You don't have to add everything at once. A practical order is:</p>
<ol>
<li>Blackbox probes for every public endpoint, plus cert expiry.</li>
<li>3-5 browser journeys for the flows that bring in money (login, checkout, signup).</li>
<li>RUM with Core Web Vitals per release.</li>
<li>Continuous profiling on the services that cost the most compute, and then fleet-wide.</li>
</ol>
<blockquote>💡 Real world: synthetics are your <em>availability SLI from the outside</em>, and RUM is your <em>experience SLI</em>. They often disagree, and both are right. Synthetics show the best case, from clean data centers on fast networks, and RUM shows the real long tail.</blockquote>
<p>What to remember: metrics tell you that something is slow, a profile tells you which code, a synthetic check speaks up when nobody is there, and RUM tells you what it felt like. Next, see how to turn these signals into alerts that deserve attention in <a href="#/lesson/obs-alerting">alerting</a>, or follow one slow request through many services in <a href="#/lesson/obs-traces">distributed tracing</a>.</p>`,
        he: `<p>חפש בטבלה את התלונות שלנו: הטלפונים האיטיים, הכפתור ב-Safari, האתר שלא היה נגיש בלילה, והחשבון. קרא כל שורה מתחילתה ועד סופה, וראה כמה מעט כשלים כלי אחד מכסה לבדו:</p>
<table><tr><th>כשל</th><th>מטריקות/traces בשרת</th><th>Synthetics</th><th>RUM</th><th>Profiling</th></tr>
<tr><td>רשומת DNS נמחקה / CDN מנתב לא נכון</td><td>❌ (ה-traffic פשוט יורד)</td><td>✅ מיד</td><td>⚠️ רק אם ה-beacons מגיעים אליך</td><td>❌</td></tr>
<tr><td>האתר למטה ב-03:00, אפס traffic</td><td>❌</td><td>✅</td><td>❌</td><td>❌</td></tr>
<tr><td>cert שעומד לפוג, login flow שבור</td><td>⚠️</td><td>✅</td><td>⚠️ אחרי שמשתמשים נתקלים</td><td>❌</td></tr>
<tr><td>איטי למשתמשי mobile במדינה אחת</td><td>❌</td><td>⚠️ אם יש probe משם</td><td>✅</td><td>❌</td></tr>
<tr><td>שגיאת JS ששוברת את כפתור ה-checkout ב-Safari</td><td>❌</td><td>⚠️ אם בודקים ב-Safari</td><td>✅</td><td>❌</td></tr>
<tr><td>CPU עלה ב-30% אחרי deploy, קפיצה בעלות</td><td>✅ שזה קרה</td><td>❌</td><td>❌</td><td>✅ איזו פונקציה</td></tr>
<tr><td>p99 latency בגלל lock contention</td><td>✅ ה-trace מראה את ה-span האיטי</td><td>⚠️</td><td>⚠️</td><td>✅ פרופיל off-CPU או mutex מראה למה</td></tr></table>
<p>לאף אחת מהארבע אין ✅ ברור בעמודה של השרת, חוץ מזה שהיית יודע שה-CPU עלה. כך ה-dashboards יכלו להיות ירוקים והלקוחות לא מרוצים, באותו זמן.</p>
<p>לא חייבים להוסיף הכול בבת אחת. סדר מעשי הוא:</p>
<ol>
<li>blackbox probes לכל endpoint ציבורי, ועל תפוגת certs.</li>
<li>3-5 מסעות דפדפן ל-flows שמכניסים כסף (login, checkout, signup).</li>
<li>RUM עם Core Web Vitals לכל release.</li>
<li>continuous profiling על השירותים שעולים הכי הרבה compute, ואז על כל הצי.</li>
</ol>
<blockquote>💡 מהשטח: synthetics הם ה-<em>availability SLI מבחוץ</em>, ו-RUM הוא ה-<em>experience SLI</em>. לעתים קרובות הם לא מסכימים, ושניהם צודקים. synthetics מראים את המקרה הטוב, מ-data centers נקיים על רשתות מהירות, ו-RUM מראה את ה-long tail האמיתי.</blockquote>
<p>מה לזכור: metrics אומרים לך שמשהו איטי, פרופיל אומר איזה קוד, בדיקה סינתטית מדברת גם כשאף אחד לא נמצא, ו-RUM אומר איך זה הרגיש. בהמשך תוכל לראות איך הופכים את הסיגנלים האלה ל-alerts שראויים לתשומת לב בשיעור על <a href="#/lesson/obs-alerting">alerting</a>, או לעקוב אחרי בקשה איטית אחת דרך הרבה שירותים בשיעור על <a href="#/lesson/obs-traces">distributed tracing</a>.</p>`
      }
    }
  ],
  diagram: "outside-in:  synthetics (probes, browser journeys) -> CDN -> app   [works with zero traffic]\nclient-side: RUM (web-vitals: LCP/INP/CLS, JS errors) -> beacon -> collector\ninside:      metrics/logs/traces -> WHAT is slow;  profiles (pprof, async-profiler, eBPF) -> WHICH code",
  handsOn: [
    { cmd: "curl -s 'http://localhost:9115/probe?target=https://example.com&module=http_2xx' | grep -E '^probe_(success|duration_seconds|http_status_code|ssl_earliest_cert_expiry)'", what: { en: "Run a blackbox exporter probe by hand and read the key series it produces.", he: "להריץ probe של blackbox exporter ידנית ולקרוא את ה-series המרכזיים שהוא מייצר." } },
    { cmd: "curl -s -o /dev/null -w 'dns=%{time_namelookup} connect=%{time_connect} tls=%{time_appconnect} ttfb=%{time_starttransfer} total=%{time_total}\\n' https://example.com", what: { en: "A one-line synthetic check that breaks latency into DNS, TCP, TLS and TTFB phases.", he: "בדיקה סינתטית בשורה אחת שמפרקת את ה-latency לשלבי DNS, TCP, TLS ו-TTFB." } },
    { cmd: "go tool pprof -top -nodecount=15 'http://localhost:6060/debug/pprof/profile?seconds=15'", what: { en: "Profile a Go service for 15 s and print the hottest functions (needs net/http/pprof imported).", he: "לעשות profile לשירות Go במשך 15 שניות ולהדפיס את הפונקציות הכי חמות (צריך import של net/http/pprof)." } },
    { cmd: "py-spy dump --pid $(pgrep -f gunicorn | head -1)", what: { en: "Dump the current stack of every thread in a live Python process — great for 'it's stuck'.", he: "להדפיס את ה-stack הנוכחי של כל thread בתהליך Python חי — מעולה למקרה של 'זה תקוע'." } }
  ],
  mnemonic: {
    en: "\"Synthetics: is it up? RUM: is it good? Profiling: why is it slow?\" Outside, client, inside.",
    he: "\"Synthetics: זה עובד? RUM: זה טוב? Profiling: למה זה איטי?\" מבחוץ, אצל הלקוח, מבפנים."
  },
  pitfalls: [
    { en: "Reading a flame graph's x-axis as time — it's alphabetical; width is what matters.", he: "לקרוא את ציר ה-X של flame graph כזמן — הוא לפי א\"ב; מה שחשוב זה הרוחב." },
    { en: "Paging on a single synthetic location failing — one flaky probe region will wake you up for nothing; require 2+ locations.", he: "page על כשל ממיקום סינתטי אחד — אזור probe לא יציב אחד יעיר אותך סתם; דורשים 2 מיקומים או יותר." },
    { en: "Using CPU profiles to debug latency that's actually waiting on locks or I/O — you need off-CPU/wall-clock profiles.", he: "להשתמש בפרופילי CPU כדי לדבג latency שבעצם הוא המתנה ל-locks או I/O — צריך פרופילי off-CPU או wall-clock." },
    { en: "Averaging Web Vitals instead of using p75 per device class — the average hides your slow mobile users.", he: "לעשות ממוצע ל-Web Vitals במקום p75 לכל סוג מכשיר — הממוצע מסתיר את משתמשי ה-mobile האיטיים." }
  ],
  interview: [
    { q: { en: "Your dashboards are green but customers say the site is slow. How do you investigate?", he: "הדשבורדים ירוקים אבל לקוחות אומרים שהאתר איטי. איך תחקור?" },
      a: { en: "Server metrics only cover the server. Check RUM: LCP/INP at p75 by country, device and release; look for front-end causes (bundle size, images, third-party scripts, long tasks) and CDN/DNS issues. Add synthetics from affected regions. If RUM points back to slow API calls, follow traceparent into traces, then profiles for the slow service.", he: "מטריקות בשרת מכסות רק את השרת. בודקים RUM: LCP ו-INP ב-p75 לפי מדינה, מכשיר ו-release; מחפשים סיבות ב-front end (גודל bundle, תמונות, סקריפטים של צד שלישי, long tasks) ובעיות CDN או DNS. מוסיפים synthetics מהאזורים שנפגעו. אם RUM מצביע על קריאות API איטיות, הולכים אחרי ה-traceparent ל-traces, ואז לפרופילים של השירות האיטי." } },
    { q: { en: "Why is continuous profiling safe to run in production, and what makes eBPF profilers attractive?", he: "למה זה בטוח להריץ continuous profiling ב-production, ומה מושך ב-profilers מבוססי eBPF?" },
      a: { en: "Sampling (e.g., 19-100 Hz) keeps overhead around 1-3%, with stacks aggregated before shipping. eBPF profilers run as one agent per node and profile every process without code changes or restarts, though they need frame pointers or DWARF unwinding and runtime-specific symbol support.", he: "דגימה (למשל 19-100 Hz) שומרת על overhead של בערך 1-3%, וה-stacks מצורפים לפני שליחה. profilers מבוססי eBPF רצים כ-agent אחד לכל node ועושים profile לכל תהליך בלי שינויי קוד או restarts, אבל הם צריכים frame pointers או DWARF unwinding ותמיכה ספציפית ל-runtime בשביל symbols." } }
  ],
  quiz: [
    { q: { en: "In a CPU flame graph, what does the width of a frame represent?", he: "ב-flame graph של CPU, מה מייצג הרוחב של frame?" },
      options: [
        { en: "The time at which the function ran", he: "הזמן שבו הפונקציה רצה" },
        { en: "The proportion of samples in which that function (and its callees) was on the stack", he: "החלק מה-samples שבהם הפונקציה (והפונקציות שהיא קוראת להן) הייתה על ה-stack" },
        { en: "The number of lines of code in the function", he: "מספר שורות הקוד בפונקציה" },
        { en: "Memory used by the function", he: "הזיכרון שהפונקציה משתמשת בו" }
      ], answer: 1,
      explain: { en: "The x-axis is sorted alphabetically, not by time; width = share of samples. Wide plateaus at the top are where CPU is actually spent.", he: "ציר ה-X ממוין לפי א\"ב, לא לפי זמן; רוחב = החלק מה-samples. רמות רחבות בחלק העליון הן איפה שה-CPU באמת נשרף." } },
    { q: { en: "Which tool detects that your site is unreachable at 03:00 when there is no user traffic?", he: "איזה כלי מזהה שהאתר לא נגיש ב-03:00 כשאין traffic של משתמשים?" },
      options: [
        { en: "RUM", he: "RUM" },
        { en: "Continuous profiling", he: "Continuous profiling" },
        { en: "Synthetic monitoring", he: "Synthetic monitoring" },
        { en: "Server-side error-rate alerts", he: "alerts על error rate בצד השרת" }
      ], answer: 2,
      explain: { en: "Synthetics generate their own traffic on a schedule. RUM and server-side error rates need real requests to exist.", he: "Synthetics מייצרים traffic משלהם לפי לוח זמנים. RUM ו-error rate בצד השרת צריכים שיהיו בקשות אמיתיות." } },
    { q: { en: "What is the 'good' threshold for INP, the Core Web Vital that replaced FID?", he: "מה הסף ה'טוב' ל-INP, ה-Core Web Vital שהחליף את FID?" },
      options: [
        { en: "≤ 100 ms", he: "≤ 100 ms" },
        { en: "≤ 200 ms at the 75th percentile", he: "≤ 200 ms באחוזון 75" },
        { en: "≤ 2.5 s", he: "≤ 2.5 s" },
        { en: "≤ 0.1", he: "≤ 0.1" }
      ], answer: 1,
      explain: { en: "INP good ≤ 200 ms, poor > 500 ms, assessed at p75. 2.5 s is LCP's threshold, 0.1 is CLS's.", he: "INP טוב ≤ 200 ms, גרוע מעל 500 ms, נמדד ב-p75. 2.5 s זה הסף של LCP, ו-0.1 של CLS." } },
    { q: { en: "p99 latency doubled but CPU usage is flat. Which profile is most likely to explain it?", he: "ה-p99 latency הוכפל אבל צריכת ה-CPU שטוחה. איזה פרופיל הכי סביר שיסביר את זה?" },
      options: [
        { en: "CPU (on-CPU) profile", he: "פרופיל CPU (on-CPU)" },
        { en: "Off-CPU / wall-clock or mutex/block profile", he: "פרופיל off-CPU או wall-clock, או פרופיל mutex/block" },
        { en: "Heap in-use profile", he: "פרופיל heap in-use" },
        { en: "No profile can help; only logs", he: "שום פרופיל לא יעזור; רק לוגים" }
      ], answer: 1,
      explain: { en: "Flat CPU with higher latency means threads are waiting (locks, I/O, network, pool exhaustion). On-CPU profiles don't see waiting time.", he: "CPU שטוח עם latency גבוה יותר אומר שה-threads מחכים (locks, I/O, רשת, pool שנגמר). פרופילי on-CPU לא רואים זמן המתנה." } }
  ],
  related: ["obs-traces", "obs-golden-signals", "obs-metrics", "obs-prometheus-deep", "staff-ebpf-cilium", "obs-alerting"]
});

/* ---------------------------------------------------------
   Glossary
   --------------------------------------------------------- */
INFRA.glossary.push(
  { term: "Abort criteria", track: "reliability", lesson: "rel-dr-drills",
    def: { en: "Pre-agreed, measurable conditions (e.g., success rate below 97% for 5 min) that immediately stop a drill or experiment and trigger rollback, decided before it starts.", he: "תנאים מדידים שהוסכמו מראש (למשל success rate מתחת ל-97% במשך 5 דקות) שעוצרים מיד drill או ניסוי ומפעילים rollback, ונקבעים לפני שמתחילים." } },
  { term: "Tabletop exercise", track: "reliability", lesson: "rel-dr-drills",
    def: { en: "A discussion-based drill: the team walks through a disaster scenario and the runbook without touching systems, to find gaps in decisions, roles and communication.", he: "Drill מבוסס דיון: הצוות עובר על תרחיש אסון ועל ה-runbook בלי לגעת במערכות, כדי למצוא פערים בהחלטות, בתפקידים ובתקשורת." } },
  { term: "Failback", track: "reliability", lesson: "rel-dr-drills",
    def: { en: "Returning production from the DR site to the original primary after a failover; often harder than the failover because the old primary must resync first.", he: "החזרת ה-production מאתר ה-DR ל-primary המקורי אחרי failover; לרוב קשה יותר מה-failover כי ה-primary הישן צריך קודם להסתנכרן מחדש." } },
  { term: "Trust bundle", track: "networking", lesson: "rel-cert-operations",
    def: { en: "The set of CA certificates a client trusts. Rotating a CA safely means shipping old + new roots in the bundle first, switching issuance, and removing the old root only after all leaves are re-signed.", he: "אוסף ה-certificates של CA-ים שלקוח סומך עליהם. רוטציה בטוחה של CA אומרת להפיץ קודם root ישן + חדש ב-bundle, להעביר את ההנפקה, ולהוציא את ה-root הישן רק אחרי שכל ה-leafs נחתמו מחדש." } },
  { term: "Intermediate certificate", track: "networking", lesson: "rel-cert-operations",
    def: { en: "A CA certificate between the root and the leaf. Servers must send it with the leaf; when it's missing, browsers often still work (AIA fetching) but curl, Java and Go clients fail.", he: "Certificate של CA שנמצא בין ה-root ל-leaf. השרת חייב לשלוח אותו יחד עם ה-leaf; כשהוא חסר, דפדפנים לרוב עדיין עובדים (AIA fetching) אבל לקוחות curl, Java ו-Go נכשלים." } },
  { term: "Certificate Transparency", track: "networking", lesson: "rel-cert-operations",
    def: { en: "Public append-only logs of every publicly trusted TLS certificate issued; searchable (e.g., crt.sh) to inventory your domains' certs and spot mis-issuance.", he: "לוגים ציבוריים מסוג append-only של כל certificate ציבורי שהונפק; אפשר לחפש בהם (למשל crt.sh) כדי לעשות inventory ל-certs של הדומיינים שלך ולזהות הנפקה לא מורשית." } },
  { term: "Status page", track: "reliability", lesson: "rel-incident-comms",
    def: { en: "A public page showing component health and incident updates (Investigating → Identified → Monitoring → Resolved); must be hosted outside your own failure domain.", he: "דף ציבורי שמציג את מצב הרכיבים ועדכוני אינסידנט (Investigating ← Identified ← Monitoring ← Resolved); חייב להתארח מחוץ ל-failure domain שלך." } },
  { term: "Communications Lead", track: "reliability", lesson: "rel-incident-comms",
    def: { en: "The incident role that owns status page, customer, internal and exec updates on a fixed cadence, so the Incident Commander and responders can focus on mitigation.", he: "התפקיד באינסידנט שאחראי על ה-status page ועל עדכונים ללקוחות, פנימה ולהנהלה בתדירות קבועה, כדי שה-Incident Commander והמטפלים יתמקדו ב-mitigation." } },
  { term: "RFO (Reason for Outage)", track: "reliability", lesson: "rel-incident-comms",
    def: { en: "A customer-facing post-incident report: summary, impact, high-level cause, concrete commitments and an apology; shorter and legally reviewed, unlike the internal postmortem.", he: "דו\"ח אחרי אינסידנט שמיועד ללקוחות: סיכום, השפעה, סיבה ברמה גבוהה, התחייבויות קונקרטיות והתנצלות; קצר יותר ועובר review משפטי, בניגוד ל-postmortem הפנימי." } },
  { term: "RPN (Risk Priority Number)", track: "reliability", lesson: "rel-dependency-analysis",
    def: { en: "FMEA score = Severity × Occurrence × Detection (each 1-10); ranks failure modes so silent, likely, severe ones get fixed first.", he: "הציון ב-FMEA = Severity × Occurrence × Detection (כל אחד 1-10); מדרג failure modes כך שכשלים שקטים, סבירים וחמורים מתוקנים קודם." } },
  { term: "FMEA", track: "reliability", lesson: "rel-dependency-analysis",
    def: { en: "Failure Mode and Effects Analysis: list each component's failure modes and score Severity × Occurrence × Detection (RPN) to prioritize mitigations.", he: "Failure Mode and Effects Analysis: רושמים את ה-failure modes של כל רכיב ומדרגים Severity × Occurrence × Detection (RPN) כדי לתעדף mitigations." } },
  { term: "Common-mode failure", track: "reliability", lesson: "rel-dependency-analysis",
    def: { en: "A single cause that takes down several 'redundant' components at once (shared config push, region, certificate, deploy pipeline), breaking the independence that parallel availability math assumes.", he: "סיבה אחת שמפילה כמה רכיבים 'redundant' בבת אחת (דחיפת config משותפת, region, certificate, deploy pipeline), ושוברת את חוסר התלות שהמתמטיקה של זמינות במקביל מניחה." } },
  { term: "Off-CPU profiling", track: "observability", lesson: "obs-profiling-synthetics",
    def: { en: "Profiling where threads spend time NOT running on a CPU (blocked on locks, I/O, network, sleeps); explains latency that CPU profiles can't see.", he: "Profiling של הזמן שבו threads לא רצים על CPU (חסומים על locks, I/O, רשת, sleep); מסביר latency שפרופילי CPU לא רואים." } },
  { term: "Synthetic monitoring", track: "observability", lesson: "obs-profiling-synthetics",
    def: { en: "Scripted checks (HTTP probes or headless-browser journeys) run on a schedule from multiple locations; detects outages even with zero real traffic.", he: "בדיקות מתוסרטות (HTTP probes או מסעות בדפדפן headless) שרצות לפי לוח זמנים מכמה מיקומים; מזהות השבתות גם כשאין traffic אמיתי." } },
  { term: "RUM (Real User Monitoring)", track: "observability", lesson: "obs-profiling-synthetics",
    def: { en: "Client-side instrumentation (browser JS or mobile SDK) that reports what real users experienced: Core Web Vitals, errors and slow requests, sliced by device, country and release.", he: "אינסטרומנטציה בצד הלקוח (JS בדפדפן או SDK במובייל) שמדווחת מה משתמשים אמיתיים חוו: Core Web Vitals, שגיאות ובקשות איטיות, מפולח לפי מכשיר, מדינה ו-release." } },
  { term: "INP (Interaction to Next Paint)", track: "observability", lesson: "obs-profiling-synthetics",
    def: { en: "Core Web Vital for responsiveness (replaced FID in March 2024): latency from a user interaction to the next frame; good ≤ 200 ms, poor > 500 ms at p75.", he: "Core Web Vital של תגובתיות (החליף את FID במרץ 2024): ה-latency מאינטראקציה של המשתמש ועד ה-frame הבא; טוב ≤ 200 ms, גרוע מעל 500 ms ב-p75." } }
);

/* ---------------------------------------------------------
   Scenario: internal mTLS cert expires on a Friday
   --------------------------------------------------------- */
INFRA.scenarios.push({
  id: "cert-expired-friday",
  icon: "📜",
  title: { en: "Friday 16:40: service-to-service calls start failing", he: "שישי 16:40: הקריאות בין השירותים מתחילות להיכשל" },
  start: "s1",
  steps: {
    s1: {
      text: { en: "Friday, 16:40. PagerDuty: 'checkout-api 5xx rate 64%'. No deploys since Wednesday. Grafana shows errors jumped from 0.1% to 64% in under a minute at 16:32 — a cliff, not a ramp.",
              he: "שישי, 16:40. PagerDuty: 'checkout-api 5xx rate 64%'. אין deploys מאז רביעי. ב-Grafana רואים שהשגיאות קפצו מ-0.1% ל-64% בפחות מדקה ב-16:32 — צוק, לא שיפוע." },
      data: "checkout-api   5xx: 64.2%   p99: 41ms   rps: 1,840\nupstream errors by target (last 5m):\n  ledger-svc        100.0%\n  inventory-svc       0.0%\n  pricing-svc         0.0%",
      choices: [
        { label: { en: "Check checkout-api logs for the calls to ledger-svc", he: "לבדוק בלוגים של checkout-api את הקריאות ל-ledger-svc" }, next: "s2", score: 15,
          feedback: { en: "Good: a sharp cliff, no deploy, one upstream at 100% — go straight to the error message on that edge.", he: "טוב: צוק חד, בלי deploy, upstream אחד ב-100% — הולכים ישר להודעת השגיאה על הקשת הזאת." } },
        { label: { en: "Roll back checkout-api to the previous release", he: "לעשות rollback ל-checkout-api לגרסה הקודמת" }, next: "s1b", score: -5,
          feedback: { en: "Nothing was deployed since Wednesday, and errors are concentrated on one upstream. A rollback burns 10 minutes and changes nothing.", he: "לא היה deploy מאז רביעי, והשגיאות מרוכזות ב-upstream אחד. rollback שורף 10 דקות ולא משנה כלום." } },
        { label: { en: "Scale ledger-svc from 6 to 20 replicas", he: "להגדיל את ledger-svc מ-6 ל-20 replicas" }, next: "s1b", score: -5,
          feedback: { en: "p99 is 41 ms and errors are instant — this isn't overload. More replicas will fail the same way.", he: "ה-p99 הוא 41ms והשגיאות מיידיות — זה לא עומס. עוד replicas ייכשלו באותה צורה." } }
      ]
    },
    s1b: {
      text: { en: "17:00. Nothing improved. The 5xx rate is still 64%, and support reports customers can't complete orders. Time to look at the actual error.",
              he: "17:00. שום דבר לא השתפר. ה-5xx עדיין 64%, וה-support מדווח שלקוחות לא מצליחים לסיים הזמנות. הגיע הזמן להסתכל על השגיאה עצמה." },
      choices: [
        { label: { en: "Read the checkout-api logs for ledger-svc calls", he: "לקרוא את הלוגים של checkout-api על הקריאות ל-ledger-svc" }, next: "s2", score: 5,
          feedback: { en: "Better late than never. Always read the error before acting on it.", he: "עדיף מאוחר מאשר אף פעם. תמיד קוראים את השגיאה לפני שפועלים." } }
      ]
    },
    s2: {
      text: { en: "The logs are unambiguous. The TLS handshake to ledger-svc fails during certificate verification.",
              he: "הלוגים חד משמעיים. ה-TLS handshake ל-ledger-svc נכשל באימות ה-certificate." },
      data: "level=error msg=\"ledger call failed\" err=\"Post https://ledger-svc.payments.svc:8443/v1/entries:\n  tls: failed to verify certificate: x509: certificate has expired or is not yet valid:\n  current time 2026-11-13T16:41:07Z is after 2026-11-13T16:32:00Z\"",
      choices: [
        { label: { en: "Check which cert expired: inspect what ledger-svc presents, and check node clocks", he: "לבדוק איזה cert פג: לבחון מה ledger-svc מציג, ולבדוק את השעון ב-nodes" }, next: "s3", score: 15,
          feedback: { en: "Exactly. Confirm which cert (leaf? CA? client?) and rule out clock skew before fixing anything.", he: "בדיוק. מוודאים איזה cert (leaf? CA? client?) ושוללים clock skew לפני שמתקנים משהו." } },
        { label: { en: "Set InsecureSkipVerify in checkout-api to restore service now", he: "להגדיר InsecureSkipVerify ב-checkout-api כדי להחזיר את השירות עכשיו" }, next: "s2b", score: -15,
          feedback: { en: "This turns mTLS into encryption without authentication on the payments path, needs a deploy anyway, and will never be reverted. Security will find it in the postmortem.", he: "זה הופך את ה-mTLS להצפנה בלי אימות זהות במסלול התשלומים, דורש deploy בכל מקרה, ואף פעם לא יוחזר. ה-security ימצאו את זה ב-postmortem." } }
      ]
    },
    s2b: {
      text: { en: "You open a PR to skip verification. Your team lead blocks it: 'This is the ledger. We're not sending money to an unauthenticated endpoint.' Back to finding the real cert.",
              he: "פתחת PR לדלג על האימות. ה-team lead חוסם: 'זה ה-ledger. אנחנו לא שולחים כסף ל-endpoint שלא אומת.' חוזרים למצוא את ה-cert האמיתי." },
      choices: [
        { label: { en: "Inspect the cert ledger-svc presents", he: "לבחון את ה-cert ש-ledger-svc מציג" }, next: "s3", score: 0,
          feedback: { en: "Right path — you lost 15 minutes and some credibility.", he: "המסלול הנכון — הפסדת 15 דקות וקצת אמינות." } }
      ]
    },
    s3: {
      text: { en: "Clocks are fine (chrony offset 0.4 ms). The leaf cert ledger-svc serves expired at 16:32. It lives in a Secret named ledger-tls that nobody manages: it was created by hand a year ago, signed by the internal CA. There's no cert-manager Certificate for it.",
              he: "השעונים בסדר (offset של chrony הוא 0.4ms). ה-leaf cert ש-ledger-svc מגיש פג ב-16:32. הוא יושב ב-Secret בשם ledger-tls שאף אחד לא מנהל: הוא נוצר ידנית לפני שנה, חתום על ידי ה-CA הפנימי. אין לו Certificate של cert-manager." },
      data: "$ kubectl -n payments get secret ledger-tls -o jsonpath='{.data.tls\\.crt}' | base64 -d \\\n    | openssl x509 -noout -subject -issuer -enddate\nsubject=CN = ledger-svc.payments.svc\nissuer=CN = Acme Internal Issuing CA 2025\nnotAfter=Nov 13 16:32:00 2026 GMT\n\n$ kubectl -n payments get secret ledger-tls -o jsonpath='{.metadata.creationTimestamp}'\n2025-11-13T16:32:41Z\n\n$ kubectl get clusterissuer\nNAME               READY   AGE\ninternal-ca        True    210d",
      choices: [
        { label: { en: "Create a cert-manager Certificate for ledger-svc (same SANs, internal-ca ClusterIssuer, secretName ledger-tls)", he: "ליצור Certificate של cert-manager ל-ledger-svc (אותם SANs, ה-ClusterIssuer internal-ca, secretName ledger-tls)" }, next: "s4", score: 15,
          feedback: { en: "Fixes it now and permanently: the same Secret gets a fresh cert, and from now on it renews itself.", he: "מתקן גם עכשיו וגם לתמיד: אותו Secret מקבל cert חדש, ומעכשיו הוא מתחדש לבד." } },
        { label: { en: "Generate a new cert by hand with openssl from the CA key on your laptop, valid for 1 year", he: "לייצר cert חדש ידנית עם openssl מהמפתח של ה-CA שעל הלפטופ שלך, בתוקף לשנה" }, next: "s4", score: 0,
          feedback: { en: "It works tonight, but you just reset the same time bomb for Nov 2027 — and the CA private key on a laptop is its own incident.", he: "זה עובד הלילה, אבל בדיוק כיוונת מחדש את אותה פצצה לנובמבר 2027 — ומפתח פרטי של CA על לפטופ הוא אינסידנט בפני עצמו." } }
      ]
    },
    s4: {
      text: { en: "17:12. cert-manager issued a fresh cert into ledger-tls (READY=True, valid 90 days). But errors are still 64%. The ledger-svc pods still present the old cert.",
              he: "17:12. cert-manager הנפיק cert חדש לתוך ledger-tls (READY=True, בתוקף ל-90 יום). אבל השגיאות עדיין 64%. ה-Pod-ים של ledger-svc עדיין מציגים את ה-cert הישן." },
      data: "$ kubectl -n payments get certificate ledger-svc\nNAME         READY   SECRET       AGE\nledger-svc   True    ledger-tls   48s\n\n$ kubectl -n payments exec deploy/checkout-api -- sh -c \\\n  'echo | openssl s_client -connect ledger-svc.payments.svc:8443 2>/dev/null | openssl x509 -noout -enddate'\nnotAfter=Nov 13 16:32:00 2026 GMT",
      choices: [
        { label: { en: "kubectl rollout restart deploy/ledger-svc — the app reads its cert only at startup", he: "kubectl rollout restart deploy/ledger-svc — האפליקציה קוראת את ה-cert רק ב-startup" }, next: "s5", score: 15,
          feedback: { en: "Correct. Renewal and reload are separate steps. The rolling restart picks up the new Secret without downtime.", he: "נכון. חידוש ו-reload הם שני שלבים נפרדים. ה-rolling restart קולט את ה-Secret החדש בלי downtime." } },
        { label: { en: "Wait — the kubelet will sync the Secret into the pods soon", he: "לחכות — ה-kubelet יסנכרן את ה-Secret לתוך ה-Pod-ים בקרוב" }, next: "s4b", score: -5,
          feedback: { en: "The file on disk does update within a minute or two (unless mounted with subPath), but the process already loaded the old cert into memory and never re-reads it.", he: "הקובץ בדיסק אכן מתעדכן תוך דקה-שתיים (אלא אם הוא mounted עם subPath), אבל התהליך כבר טען את ה-cert הישן לזיכרון ולא קורא אותו מחדש." } }
      ]
    },
    s4b: {
      text: { en: "17:25. Still 64%. The mounted file has the new cert, but the process doesn't care.",
              he: "17:25. עדיין 64%. בקובץ ה-mounted יש את ה-cert החדש, אבל לתהליך זה לא משנה." },
      choices: [
        { label: { en: "Rollout restart ledger-svc", he: "לעשות rollout restart ל-ledger-svc" }, next: "s5", score: 5,
          feedback: { en: "There it is. Note for the postmortem: add hot reload or a Reloader annotation.", he: "הנה זה. הערה ל-postmortem: להוסיף hot reload או annotation של Reloader." } }
      ]
    },
    s5: {
      text: { en: "Errors drop to 0.1% within two minutes. The status page goes to Monitoring. It's 17:20 on a Friday and everyone wants to go home. One more question: was ledger-tls the only one?",
              he: "השגיאות יורדות ל-0.1% תוך שתי דקות. ה-status page עובר ל-Monitoring. השעה 17:20 ביום שישי וכולם רוצים הביתה. עוד שאלה אחת: האם ledger-tls היה היחיד?" },
      data: "$ x509 exporter query: (x509_cert_not_after - time()) / 86400 < 7\nNAMESPACE   SECRET            DAYS_LEFT   ISSUER\npayments    refunds-tls       0.9         Acme Internal Issuing CA 2025\npayments    settlement-tls    2.3         Acme Internal Issuing CA 2025",
      choices: [
        { label: { en: "Put refunds-tls and settlement-tls under cert-manager now, add an expiry alert, then hand over and write the postmortem Monday", he: "להכניס עכשיו את refunds-tls ו-settlement-tls ל-cert-manager, להוסיף alert על תפוגה, ואז handover ו-postmortem ביום שני" }, next: "win", score: 15,
          feedback: { en: "Expiries cluster: whoever created one cert by hand created its siblings the same day. Ten more minutes now saves you Saturday morning and Sunday.", he: "תפוגות מגיעות באשכולות: מי שיצר cert אחד ידנית יצר את האחים שלו באותו יום. עוד עשר דקות עכשיו חוסכות לך את שבת בבוקר ואת ראשון." } },
        { label: { en: "Close the incident and go home — it's resolved", he: "לסגור את האינסידנט וללכת הביתה — זה נפתר" }, next: "lose", score: -10,
          feedback: { en: "refunds-tls expires in 22 hours. Tomorrow afternoon, refunds will break the same way.", he: "refunds-tls פג בעוד 22 שעות. מחר אחר הצהריים ה-refunds יישברו בדיוק באותה צורה." } }
      ]
    },
    win: {
      text: { en: "Weekend saved. Postmortem actions: every TLS Secret managed by cert-manager, an x509 exporter alert at 14 days (ticket) and 3 days (page), Reloader on cert-consuming deployments, and a yearly drill for the internal issuing CA itself. Customer impact: 48 minutes of failed checkouts, communicated on the status page.",
              he: "סוף השבוע ניצל. Action items מה-postmortem: כל TLS Secret מנוהל על ידי cert-manager, alert של x509 exporter ב-14 יום (ticket) וב-3 ימים (page), Reloader על deployments שצורכים certs, ו-drill שנתי ל-issuing CA הפנימי עצמו. השפעה על לקוחות: 48 דקות של checkouts שנכשלו, עם עדכונים ב-status page." },
      end: "win"
    },
    lose: {
      text: { en: "Saturday, 15:10. PagerDuty again: refunds-svc 100% errors, same x509 message. Sunday, settlement batch fails. Three incidents with one root cause — and the postmortem's first question is 'why didn't we check for others on Friday?'",
              he: "שבת, 15:10. שוב PagerDuty: refunds-svc ב-100% שגיאות, אותה הודעת x509. ביום ראשון ה-batch של settlement נכשל. שלושה אינסידנטים עם root cause אחד — והשאלה הראשונה ב-postmortem היא 'למה לא בדקנו אם יש עוד ביום שישי?'" },
      end: "lose"
    }
  },
  lessons: ["rel-cert-operations", "pr-applied-crypto-pki", "k8s-ingress-certs-dns", "rel-incident-comms"]
});
