// Staff track — the Staff/Principal skills that are not pure tech:
// design docs, tech strategy, production readiness, large incidents, migrations at scale, influence, the interview loop.
window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };

// ---------------------------------------------------------------------------
// 20. Design docs, RFCs and ADRs
// ---------------------------------------------------------------------------
window.INFRA.lessons.push({
  id: "staff-design-docs",
  track: "staff",
  order: 20,
  icon: "📝",
  level: 3,
  minutes: 14,
  title: {
    en: "Design Docs, RFCs & ADRs: Deciding in Writing",
    he: "Design Docs, RFCs ו-ADRs: לקבל החלטות בכתב"
  },
  tldr: {
    en: "A design doc is not paperwork — it is the cheapest place to find the mistake: write context, goals and non-goals, at least two real options, the decision, risks, rollout and rollback, get the right reviewers early, and freeze the outcome into a one-page ADR.",
    he: "Design doc זה לא בירוקרטיה — זה המקום הכי זול למצוא את הטעות: כותבים context, goals ו-non-goals, לפחות שתי אופציות אמיתיות, את ההחלטה, סיכונים, rollout ו-rollback, מביאים את ה-reviewers הנכונים מוקדם, ומקפיאים את התוצאה ב-ADR של עמוד אחד."
  },
  intro: {
    en: `<p>Your team decided to move its events from RabbitMQ to Kafka. The decision was made in a meeting, everyone nodded, and work began. Three weeks later the payments tech lead asks two questions: what happens to messages during the cutover, and why not simply fix RabbitMQ? Nobody has a written answer, and the people in the room remember the meeting differently.</p>
<p>A few pages written before the first line of code would have raised both questions while the answers were still cheap to change. In this lesson we'll write those pages for exactly this migration. By the end you'll know which kind of document a change needs, what goes into each section, how to get useful review, and how to leave a one-page record that still explains the decision in five years.</p>`,
    he: `<p>הצוות שלך החליט להעביר את ה-events שלו מ-RabbitMQ ל-Kafka. ההחלטה התקבלה בפגישה, כולם הנהנו, והעבודה התחילה. אחרי שלושה שבועות ה-tech lead של payments שואל שתי שאלות: מה קורה להודעות בזמן ה-cutover, ולמה לא פשוט לתקן את RabbitMQ? לאף אחד אין תשובה כתובה, וכל מי שהיה בחדר זוכר את הפגישה אחרת.</p>
<p>כמה עמודים שהיו נכתבים לפני שורת הקוד הראשונה היו מעלים את שתי השאלות כשעוד היה זול לשנות את התשובות. בשיעור הזה נכתוב את העמודים האלה, בדיוק עבור המיגרציה הזאת. בסוף תדע איזה סוג מסמך כל שינוי צריך, מה נכנס לכל סעיף, איך מקבלים review מועיל, ואיך משאירים רשומה של עמוד אחד שתסביר את ההחלטה גם בעוד חמש שנים.</p>`
  },
  analogy: {
    en: "An architect draws blueprints before anyone pours concrete. Moving a wall on paper costs an eraser; moving it after the concrete set costs a jackhammer and a month. The design doc is your blueprint, and the ADR is the stamped permit filed at city hall so that in five years someone knows why the wall is exactly there.",
    he: "אדריכל משרטט תוכניות לפני שמישהו יוצק בטון. להזיז קיר על הנייר עולה מחק; להזיז אותו אחרי שהבטון התייבש עולה פטיש אוויר וחודש עבודה. ה-design doc הוא השרטוט שלך, וה-ADR הוא ההיתר החתום שמתויק בעירייה — כדי שבעוד חמש שנים מישהו ידע למה הקיר נמצא בדיוק שם."
  },
  sections: [
    {
      h: { en: "Design doc, RFC or ADR: which one, and when?", he: "Design doc, RFC או ADR: מה כותבים ומתי?" },
      body: {
        en: `<p>People use these three names as if they were the same thing, but each one has its own job. Look at the last column first: how long a document has to live explains most of the other differences.</p>
<table><tr><th></th><th>Purpose</th><th>Length</th><th>Lifetime</th></tr>
<tr><td><strong>Design doc</strong></td><td>Think through a non-trivial change: problem, options, plan</td><td>3-10 pages</td><td>Living during design, then archived</td></tr>
<tr><td><strong>RFC</strong> (Request For Comments)</td><td>A design doc opened to a wide audience for formal review, usually cross-team or org-wide (e.g. "all services move to OpenTelemetry")</td><td>3-15 pages</td><td>Has a review window and an explicit accept/reject</td></tr>
<tr><td><strong>ADR</strong> (Architecture Decision Record)</td><td>Record <em>one</em> decision and its reasoning, immutable, next to the code</td><td>1 page</td><td>Forever; superseded by a newer ADR, never edited</td></tr></table>
<p>So the first two are for thinking, and the third is for remembering. A design doc and an RFC are nearly the same text with a different audience, and an ADR is written when the thinking is over.</p>
<p>Not every change deserves a document. As a rule of thumb, write one when the change does at least one of these:</p>
<ul>
<li>takes more than ~2 engineer-weeks;</li>
<li>touches more than one team;</li>
<li>changes a data model or an external API;</li>
<li>adds a new technology to the stack;</li>
<li>is hard to reverse.</li>
</ul>
<p>Upgrading a minor version of a Helm chart needs no doc. Moving 40 services from self-hosted RabbitMQ to Kafka definitely needs one, and probably as an RFC, because so many teams are involved.</p>
<blockquote>💡 Real world: the doc's main value is to the <em>author</em>. Half the time, writing the "Options considered" section makes you realise that your favourite option has a hole. That is a win, not a waste.</blockquote>
<p>Our migration needs a doc, then. What should be in it?</p>`,
        he: `<p>משתמשים בשלושת השמות האלה כאילו הם אותו דבר, אבל לכל אחד יש תפקיד משלו. התחל מהעמודה האחרונה: כמה זמן המסמך צריך לחיות מסביר את רוב ההבדלים האחרים.</p>
<table><tr><th></th><th>מטרה</th><th>אורך</th><th>אורך חיים</th></tr>
<tr><td><strong>Design doc</strong></td><td>לחשוב לעומק על שינוי לא טריוויאלי: בעיה, אופציות, תוכנית</td><td>3-10 עמודים</td><td>חי בזמן התכנון, אחר כך נכנס לארכיון</td></tr>
<tr><td><strong>RFC</strong> (Request For Comments)</td><td>Design doc שנפתח לקהל רחב ל-review פורמלי, בדרך כלל cross-team או ברמת הארגון (למשל "כל השירותים עוברים ל-OpenTelemetry")</td><td>3-15 עמודים</td><td>יש לו חלון review ו-accept/reject מפורש</td></tr>
<tr><td><strong>ADR</strong> (Architecture Decision Record)</td><td>מתעד החלטה <em>אחת</em> והנימוק שלה, immutable, ליד הקוד</td><td>עמוד אחד</td><td>לנצח; מוחלף ב-ADR חדש (superseded), לא עורכים אותו</td></tr></table>
<p>שני הראשונים נועדו לחשיבה, והשלישי נועד לזיכרון. Design doc ו-RFC הם כמעט אותו טקסט לקהל אחר, ואת ה-ADR כותבים כשהחשיבה נגמרה.</p>
<p>לא כל שינוי מצדיק מסמך. כלל אצבע: כתוב אחד כשהשינוי עושה לפחות אחד מאלה:</p>
<ul>
<li>לוקח יותר מ-2 שבועות-מהנדס בערך;</li>
<li>נוגע ביותר מצוות אחד;</li>
<li>משנה data model או API חיצוני;</li>
<li>מכניס טכנולוגיה חדשה ל-stack;</li>
<li>קשה להחזיר אותו אחורה.</li>
</ul>
<p>לשדרוג minor של Helm chart לא צריך מסמך. להעברה של 40 שירותים מ-RabbitMQ שמתחזקים לבד אל Kafka בטוח צריך, וכנראה כ-RFC, כי הרבה צוותים מעורבים.</p>
<blockquote>💡 מהשטח: הערך העיקרי של ה-doc הוא ל<em>כותב</em>. בחצי מהמקרים, כשאתה כותב את הסעיף "Options considered" אתה מגלה שבאופציה האהובה עליך יש חור. זה ניצחון, לא בזבוז זמן.</blockquote>
<p>אז המיגרציה שלנו צריכה doc. מה צריך להיות בו?</p>`
      }
    },
    {
      h: { en: "Nine sections, and the question each one answers", he: "תשעה סעיפים, והשאלה שכל אחד מהם עונה עליה" },
      body: {
        en: `<p>A design doc is a chain of answers. Each section answers the question a careful reader asks after the previous one. Here it is, with examples from our migration:</p>
<ol>
<li><strong>Context / problem.</strong> What hurts today, in numbers? "Our self-managed RabbitMQ cluster had 4 SEV2s in Q3; consumers can't replay; ops cost ~0.5 FTE."</li>
<li><strong>Goals.</strong> Which measurable outcomes do we want? "Replay up to 7 days of events. p99 publish latency &lt; 20 ms. Zero message loss on single-broker failure."</li>
<li><strong>Non-goals.</strong> What will we deliberately <em>not</em> do? "Not migrating the billing queue this quarter. Not introducing exactly-once semantics."</li>
<li><strong>Options considered.</strong> What else could we do? Give at least two real options plus "do nothing", and compare them in a table: cost, effort, risk, operational load and fit to the goals.</li>
<li><strong>Decision / proposed design.</strong> What did we choose? Describe it in enough detail to build it: diagrams, APIs, data flow, capacity math.</li>
<li><strong>Risks &amp; mitigations.</strong> What could go wrong, and what will we do about it? Include failure modes such as "broker loses a disk" and "consumer lag explodes".</li>
<li><strong>Rollout plan.</strong> In which phases, who goes first, how do we measure success in each phase, and how long do both systems run together (dual-run)?</li>
<li><strong>Rollback plan.</strong> How do we undo each phase, and until when is undoing still cheap?</li>
<li><strong>Open questions.</strong> What do we still not know? Reviewers love closing these.</li>
</ol>
<p>Two of these are skipped most often, and they are the two that save you. Non-goals prevent scope creep, where a project keeps growing, and they also cut short endless review threads. The rollback plan is what separates a plan from a bet.</p>
<p>Some additions are optional but valuable: a security and privacy review, a monthly cost estimate in dollars, the SLIs and dashboards that will prove it works, and an appendix called "Alternatives rejected and why".</p>
<p>That sounds long. Let's see how short it can be.</p>`,
        he: `<p>Design doc הוא שרשרת של תשובות. כל סעיף עונה על השאלה שקורא קפדן שואל אחרי הסעיף הקודם. הנה היא, עם דוגמאות מהמיגרציה שלנו:</p>
<ol>
<li><strong>Context / problem.</strong> מה כואב היום, במספרים? "ה-RabbitMQ שאנחנו מנהלים בעצמנו גרם ל-4 תקלות SEV2 ב-Q3; ה-consumers לא יכולים לעשות replay; התפעול עולה בערך חצי FTE."</li>
<li><strong>Goals.</strong> אילו תוצאות מדידות אנחנו רוצים? "Replay של עד 7 ימים של events. ה-p99 של ה-publish מתחת ל-20 ms. אפס איבוד הודעות בנפילה של broker בודד."</li>
<li><strong>Non-goals.</strong> מה אנחנו בכוונה <em>לא</em> עושים? "לא מעבירים את תור ה-billing ברבעון הזה. לא מכניסים exactly-once."</li>
<li><strong>Options considered.</strong> מה עוד אפשר לעשות? הצג לפחות שתי אופציות אמיתיות ועוד "לא לעשות כלום", והשווה ביניהן בטבלה: עלות, מאמץ, סיכון, עומס תפעולי והתאמה ל-goals.</li>
<li><strong>Decision / proposed design.</strong> במה בחרנו? תאר את זה ברמת פירוט שאפשר לבנות ממנה: דיאגרמות, APIs, data flow, חישובי capacity.</li>
<li><strong>Risks &amp; mitigations.</strong> מה יכול להשתבש, ומה נעשה עם זה? כולל failure modes כמו "broker מאבד דיסק" ו"ה-consumer lag מתפוצץ".</li>
<li><strong>Rollout plan.</strong> באילו שלבים, מי ראשון, איך מודדים הצלחה בכל שלב, וכמה זמן שתי המערכות רצות יחד (dual-run)?</li>
<li><strong>Rollback plan.</strong> איך מבטלים כל שלב, ועד מתי זה עדיין זול?</li>
<li><strong>Open questions.</strong> מה אנחנו עוד לא יודעים? Reviewers אוהבים לסגור את אלה.</li>
</ol>
<p>על שניים מהסעיפים מדלגים הכי הרבה, ודווקא הם אלה שמצילים אותך. ה-Non-goals מונעים scope creep, מצב שבו הפרויקט רק הולך וגדל, וגם מקצרים ויכוחים אינסופיים ב-review. ה-Rollback plan הוא ההבדל בין תוכנית להימור.</p>
<p>יש תוספות שהן אופציונליות אבל שוות: בדיקת security ו-privacy, הערכת עלות בדולרים לחודש, ה-SLIs והדשבורדים שיוכיחו שזה עובד, ונספח בשם "Alternatives rejected and why".</p>
<p>זה נשמע ארוך. בוא נראה כמה קצר זה יכול להיות.</p>`
      }
    },
    {
      h: { en: "The same doc on one screen, and the ADR that freezes it", he: "אותו מסמך במסך אחד, וה-ADR שמקפיא אותו" },
      body: {
        en: `<p>This is the skeleton of our RFC. Before you read the Decision line, look at the options table and try to choose for yourself. Then check that every risk has an answer, and that the rollback line says when it stops working:</p>
<pre># RFC-042: Move async events from RabbitMQ to Kafka (MSK)
Author: @dana   Reviewers: @platform-leads @payments-tl @sre-oncall
Status: In review (closes 2026-03-14)   Approver: Director, Infra

## Context          what hurts, with numbers + links to incidents
## Goals            measurable: replay 7d, p99 publish &lt; 20ms, RPO=0 on 1 broker loss
## Non-goals        billing queue, exactly-once, multi-region
## Options
| Option                  | Cost/mo | Eng effort | Ops load | Risk |
| Keep RabbitMQ + fix     | $3k     | 1 mo       | high     | med  |
| Self-hosted Kafka on K8s| $6k     | 4 mo       | high     | high |
| Amazon MSK              | $9k     | 2 mo       | low      | low  |
## Decision         MSK, 3 AZs, RF=3, min.insync.replicas=2
## Risks            consumer lag during cutover -&gt; dual-publish + lag alert
## Rollout          1) shadow publish  2) 2 low-risk consumers  3) rest  4) decommission
## Rollback         flip feature flag publish_target=rabbit (until phase 4)
## Open questions   schema registry: Glue vs Confluent?</pre>
<p>MSK is the most expensive line on the bill, and it still wins, because it needs half the effort of self-hosted Kafka and carries the lowest load and risk. A reader who disagrees can point at a cell instead of arguing about taste. The payments lead gets an answer too: during the cutover messages are published to both systems, and until phase 4 one feature flag brings RabbitMQ back.</p>
<p>When the RFC is accepted, the outcome is frozen in an ADR. It's stored in <code>docs/adr/</code> in the repo, next to the code. Notice how little it says, and that it's open about the price:</p>
<pre># ADR-0007: Use Amazon MSK for async events
Status: Accepted (supersedes ADR-0002)   Date: 2026-03-15
Context: see RFC-042. Decision: MSK over self-hosted Kafka.
Consequences: +$6k/mo vs today; no broker on-call; vendor lock-in
on MSK-specific IAM auth (accepted, reversible within ~1 quarter).</pre>
<p>The context is a link, the decision is one sentence, and the consequences include the bad ones. If this decision changes one day, you write a new ADR that supersedes 0007, just as this one supersedes 0002, and leave the old text as it is.</p>
<p>The document is ready. Now thirty people have opinions about it.</p>`,
        he: `<p>זה השלד של ה-RFC שלנו. לפני שאתה קורא את שורת ה-Decision, הסתכל על טבלת האופציות ונסה לבחור בעצמך. אחר כך בדוק שלכל סיכון יש מענה, ושבשורת ה-Rollback כתוב מתי היא מפסיקה לעבוד:</p>
<pre># RFC-042: Move async events from RabbitMQ to Kafka (MSK)
Author: @dana   Reviewers: @platform-leads @payments-tl @sre-oncall
Status: In review (closes 2026-03-14)   Approver: Director, Infra

## Context          what hurts, with numbers + links to incidents
## Goals            measurable: replay 7d, p99 publish &lt; 20ms, RPO=0 on 1 broker loss
## Non-goals        billing queue, exactly-once, multi-region
## Options
| Option                  | Cost/mo | Eng effort | Ops load | Risk |
| Keep RabbitMQ + fix     | $3k     | 1 mo       | high     | med  |
| Self-hosted Kafka on K8s| $6k     | 4 mo       | high     | high |
| Amazon MSK              | $9k     | 2 mo       | low      | low  |
## Decision         MSK, 3 AZs, RF=3, min.insync.replicas=2
## Risks            consumer lag during cutover -&gt; dual-publish + lag alert
## Rollout          1) shadow publish  2) 2 low-risk consumers  3) rest  4) decommission
## Rollback         flip feature flag publish_target=rabbit (until phase 4)
## Open questions   schema registry: Glue vs Confluent?</pre>
<p>MSK היא השורה הכי יקרה בחשבון, ובכל זאת היא מנצחת, כי היא דורשת חצי מהמאמץ של Kafka שמתחזקים לבד, והעומס והסיכון בה הם הנמוכים ביותר. מי שלא מסכים יכול להצביע על תא מסוים במקום להתווכח על טעם. גם payments מקבלים תשובה: בזמן ה-cutover ההודעות מתפרסמות בשתי המערכות, ועד שלב 4 מספיק feature flag אחד כדי לחזור ל-RabbitMQ.</p>
<p>כשה-RFC מתקבל, מקפיאים את התוצאה ב-ADR. הוא נשמר בתיקייה <code>docs/adr/</code> בתוך ה-repo, ליד הקוד. שים לב כמה מעט כתוב בו, ושהוא לא מסתיר את המחיר:</p>
<pre># ADR-0007: Use Amazon MSK for async events
Status: Accepted (supersedes ADR-0002)   Date: 2026-03-15
Context: see RFC-042. Decision: MSK over self-hosted Kafka.
Consequences: +$6k/mo vs today; no broker on-call; vendor lock-in
on MSK-specific IAM auth (accepted, reversible within ~1 quarter).</pre>
<p>ההקשר הוא לינק, ההחלטה היא משפט אחד, וההשלכות כוללות גם את הרעות. אם יום אחד ההחלטה הזאת תשתנה, כותבים ADR חדש שמחליף את 0007, בדיוק כמו שהוא החליף את 0002, ומשאירים את הטקסט הישן כמו שהוא.</p>
<p>שים לב שהתבנית עצמה באנגלית. ככה זה נראה ברוב החברות בארץ, גם כשהדיון סביבה בעברית.</p>
<p>המסמך מוכן. עכשיו לשלושים אנשים יש דעה עליו.</p>`
      }
    },
    {
      h: { en: "Getting review without drowning in it", he: "לקבל review בלי לטבוע בו" },
      body: {
        en: `<p>The most important part of a review happens before you publish. It's called <strong>pre-wiring</strong>: walk the 2-3 people with veto power through a rough draft, one at a time. In our case these are the payments tech lead, the SRE who will carry the pager, and security. A doc that surprises one of them in a 30-person thread gets torn apart. The same doc, discussed beforehand, gets "+1, one comment".</p>
<p>When you do publish, <strong>say who should review what</strong>: "@sre-oncall, please focus on rollback and alerting; @security, IAM section only". A general "PTAL everyone" (please take a look) gets no reviews. Then <strong>time-box</strong> it. Set a review window, for example 5 working days, and name an approver who makes the call if there's no consensus.</p>
<p>Some discussions won't fit into comments. When a thread passes ~5 replies, it's really a 30-minute conversation, so have that conversation and write the outcome back into the doc.</p>
<p>Finally, <strong>close the loop</strong>. Mark the doc Accepted or Rejected, write the ADR, and link it from the repo README and the ticket. A doc that nobody closed slowly turns into "we never really decided".</p>
<blockquote>⚠️ Production tip: a design review is not a vote. Seek consent ("can you live with this?"), not unanimity. Disagreements that remain go into the doc as "Dissent noted: @x prefers option B because...". That's honest, and it lets the approver decide.</blockquote>
<p>Go back to the meeting from the beginning, the one everybody remembers differently. With an RFC, the payments lead would have asked about the cutover in the first week, and "why not fix RabbitMQ?" would have been a row in a table. If you remember one thing, let it be this: write the non-goals and the rollback, and freeze the result in an ADR. Next, see <a href="#/lesson/staff-tech-strategy">how to compare options like MSK and self-hosting</a>, and <a href="#/lesson/staff-influence">how to win support when nobody reports to you</a>.</p>`,
        he: `<p>החלק הכי חשוב ב-review קורה לפני שמפרסמים. קוראים לו <strong>pre-wiring</strong>: עוברים על טיוטה גסה עם 2 או 3 האנשים שיש להם veto, אחד על אחד. אצלנו אלה ה-tech lead של payments, ה-SRE שיחזיק את הפייג'ר, ו-security. Doc שמפתיע אחד מהם ב-thread של 30 איש נקרע לגזרים. אותו doc, אחרי שיחה מוקדמת, מקבל "+1, הערה אחת".</p>
<p>כשאתה מפרסם, <strong>כתוב מי בודק מה</strong>: "@sre-oncall, תתמקדו ב-rollback וב-alerting; @security, רק סעיף ה-IAM". בקשה כללית כמו "PTAL כולם" (קיצור של please take a look) לא מקבלת אף review. אחר כך <strong>הגבל את הזמן</strong>. קבע חלון review, למשל 5 ימי עבודה, ו-approver עם שם שמחליט כשאין הסכמה.</p>
<p>יש דיונים שלא נכנסים להערות. כש-thread עובר בערך 5 תגובות, זו בעצם שיחה של 30 דקות, אז קיים את השיחה וכתוב את התוצאה בחזרה ב-doc.</p>
<p>ולבסוף, <strong>סגור את המעגל</strong>. סמן את ה-doc כ-Accepted או כ-Rejected, כתוב את ה-ADR, וקשר אליו מה-README של ה-repo ומהטיקט. Doc שאף אחד לא סגר הופך לאט ל"אף פעם לא באמת החלטנו".</p>
<blockquote>⚠️ טיפ לפרודקשן: design review הוא לא הצבעה. מחפשים consent ("אתה יכול לחיות עם זה?"), לא פה אחד. מחלוקות שנשארות נכנסות ל-doc בנוסח "Dissent noted: @x מעדיף את אופציה B כי...". זה הוגן, וזה מאפשר ל-approver להחליט.</blockquote>
<p>חזור לפגישה מההתחלה, זאת שכל אחד זוכר אחרת. עם RFC, השאלה של payments על ה-cutover הייתה עולה כבר בשבוע הראשון, ו"למה לא לתקן את RabbitMQ?" היה שורה בטבלה. אם תזכור דבר אחד, שיהיה זה: כתוב את ה-Non-goals ואת ה-Rollback, והקפא את התוצאה ב-ADR. המשך מכאן אל <a href="#/lesson/staff-tech-strategy">איך משווים אופציות כמו MSK מול תחזוקה עצמית</a>, ואל <a href="#/lesson/staff-influence">איך מגייסים תמיכה כשאף אחד לא כפוף אליך</a>.</p>`
      }
    }
  ],
  diagram: "draft -> pre-wire (1:1 with veto holders) -> RFC review window (5d) -> decision meeting\n   -> Accepted -> ADR-0007 in docs/adr/ -> build -> rollout phases\n   -> Rejected -> ADR records 'why not' (still valuable)",
  handsOn: [
    { cmd: "cp docs/templates/adr.md docs/adr/0007-use-msk-for-events.md", what: { en: "Start an ADR from the team template, numbered sequentially and stored next to the code so it is reviewed in a PR like any other change.", he: "מתחילים ADR מתבנית הצוות, ממוספר ברצף ושמור ליד הקוד — כך שהוא עובר review ב-PR כמו כל שינוי אחר." } },
    { cmd: "gh pr create --title \"ADR-0007: Use MSK for async events\" --reviewer platform-leads,sre-oncall --label adr", what: { en: "Open the ADR as a pull request with explicit reviewers; the merge is the moment of decision and git history is the audit trail.", he: "פותחים את ה-ADR כ-pull request עם reviewers מפורשים; ה-merge הוא רגע ההחלטה, וה-git history הוא ה-audit trail." } },
    { cmd: "grep -l \"Status: Accepted\" docs/adr/*.md | xargs grep -h \"^# ADR\"", what: { en: "List every accepted decision — the first thing a new Staff engineer should read when joining a team.", he: "רשימה של כל ההחלטות שהתקבלו — הדבר הראשון ש-Staff engineer חדש צריך לקרוא כשהוא מצטרף לצוות." } }
  ],
  mnemonic: {
    en: "CG-NO-DRRR: Context, Goals, Non-goals, Options, Decision, Risks, Rollout, Rollback. If a doc has no Non-goals and no Rollback, it is not ready.",
    he: "CG-NO-DRRR: Context, Goals, Non-goals, Options, Decision, Risks, Rollout, Rollback. אם אין ב-doc Non-goals ואין Rollback — הוא לא מוכן."
  },
  pitfalls: [
    { en: "Writing the doc after the decision is made (a 'design doc' that is really a justification). Reviewers smell it, and you lose the main value: finding the flaw while it's cheap.", he: "לכתוב את ה-doc אחרי שההחלטה כבר התקבלה (design doc שהוא בעצם הצדקה). ה-reviewers מריחים את זה, ואתה מפסיד את הערך העיקרי: למצוא את הפגם כשזה עוד זול." },
    { en: "Strawman options — listing two obviously bad alternatives next to your favourite. Real options with honest trade-offs build trust; fake ones destroy it.", he: "אופציות קש — לשים שתי חלופות גרועות בעליל ליד האופציה האהובה עליך. אופציות אמיתיות עם trade-offs כנים בונות אמון; מזויפות הורסות אותו." },
    { en: "Editing an accepted ADR when you change your mind. ADRs are immutable: write ADR-0012 that supersedes ADR-0007, so the history of 'why' stays intact.", he: "לערוך ADR שהתקבל כשמשנים דעה. ADRs הם immutable: כותבים ADR-0012 שמחליף את ADR-0007, כדי שההיסטוריה של ה'למה' תישאר שלמה." },
    { en: "A 25-page doc nobody reads. Put a one-paragraph summary at the top and push details to appendices.", he: "Doc של 25 עמודים שאף אחד לא קורא. שים סיכום של פסקה אחת למעלה ותדחוף פרטים לנספחים." }
  ],
  interview: [
    {
      q: { en: "Tell me how you drive a design decision that spans several teams.", he: "ספר איך אתה מוביל החלטת design שחוצה כמה צוותים." },
      a: { en: "I start with a short problem statement and goals/non-goals and validate it with the affected leads 1:1 before writing the full doc. Then I write options with an honest comparison table, including 'do nothing', and propose one. I pre-wire the veto holders, publish an RFC with named reviewers and a 5-day window, move long threads to a meeting, and have a named approver break ties. The outcome is recorded as an ADR next to the code, dissent included. Example: our RabbitMQ to MSK RFC — the SRE review added a dual-publish phase that saved us during cutover.", he: "אני מתחיל מ-problem statement קצר ו-goals/non-goals, ומוודא אותו אחד על אחד עם ה-leads שמושפעים לפני שאני כותב את ה-doc המלא. אחר כך אני כותב אופציות עם טבלת השוואה כנה, כולל 'לא לעשות כלום', וממליץ על אחת. עושה pre-wire ל-veto holders, מפרסם RFC עם reviewers בשם וחלון של 5 ימים, מעביר threads ארוכים לפגישה, ויש approver עם שם שמכריע. התוצאה נרשמת כ-ADR ליד הקוד, כולל ה-dissent. דוגמה: ה-RFC של RabbitMQ ל-MSK — ה-review של ה-SRE הוסיף שלב dual-publish שהציל אותנו ב-cutover." }
    },
    {
      q: { en: "What's the difference between a design doc and an ADR, and why keep both?", he: "מה ההבדל בין design doc ל-ADR, ולמה צריך את שניהם?" },
      a: { en: "The design doc is the long thinking process — options, debate, rollout. It's living while you design and then goes stale. The ADR is a one-page immutable record of the final decision, its context and consequences, stored in the repo. Five years later nobody reads the 12-page doc, but 'why is it MSK and not self-hosted Kafka?' is answered in 30 seconds by ADR-0007.", he: "ה-design doc הוא תהליך החשיבה הארוך — אופציות, דיון, rollout. הוא חי בזמן התכנון ואחר כך מתיישן. ה-ADR הוא רשומה immutable בעמוד אחד של ההחלטה הסופית, ההקשר וההשלכות, שנשמרת ב-repo. בעוד חמש שנים אף אחד לא יקרא doc של 12 עמודים, אבל על 'למה MSK ולא Kafka self-hosted?' עונה ADR-0007 תוך 30 שניות." }
    }
  ],
  quiz: [
    {
      q: { en: "Which section most directly prevents scope creep during review?", he: "איזה סעיף הכי ישירות מונע scope creep בזמן ה-review?" },
      options: [
        { en: "Context", he: "Context" },
        { en: "Non-goals", he: "Non-goals" },
        { en: "Open questions", he: "Open questions" },
        { en: "Appendix", he: "נספח" }
      ],
      answer: 1,
      explain: { en: "Non-goals state explicitly what you will not do, so reviewers don't pull the project into adjacent problems ('while you're at it, also do multi-region').", he: "ה-Non-goals אומרים במפורש מה לא תעשה, כך ש-reviewers לא מושכים את הפרויקט לבעיות סמוכות ('כבר שאתם שם, תעשו גם multi-region')." }
    },
    {
      q: { en: "You changed your mind about an accepted decision. What do you do with ADR-0007?", he: "שינית דעה לגבי החלטה שהתקבלה. מה עושים עם ADR-0007?" },
      options: [
        { en: "Edit it in place with the new decision", he: "עורכים אותו עם ההחלטה החדשה" },
        { en: "Delete it from the repo", he: "מוחקים אותו מה-repo" },
        { en: "Write a new ADR that supersedes it and mark 0007 as Superseded", he: "כותבים ADR חדש שמחליף אותו ומסמנים את 0007 כ-Superseded" },
        { en: "Nothing, Slack is enough", he: "כלום, Slack מספיק" }
      ],
      answer: 2,
      explain: { en: "ADRs are append-only. The old record explains why the original decision made sense at the time; the new one explains what changed.", he: "ADRs הם append-only. הרשומה הישנה מסבירה למה ההחלטה המקורית הייתה הגיונית אז; החדשה מסבירה מה השתנה." }
    },
    {
      q: { en: "A comment thread on your RFC hits 14 replies between two senior engineers. Best move?", he: "Thread הערות על ה-RFC שלך הגיע ל-14 תגובות בין שני מהנדסים בכירים. מה הכי נכון?" },
      options: [
        { en: "Wait until they get tired", he: "לחכות שיתעייפו" },
        { en: "Resolve the thread silently", he: "לסגור את ה-thread בשקט" },
        { en: "Schedule a 30-minute discussion, then record the outcome in the doc", he: "לקבוע דיון של 30 דקות ואז לרשום את התוצאה ב-doc" },
        { en: "Escalate to the VP immediately", he: "להסלים מיד ל-VP" }
      ],
      answer: 2,
      explain: { en: "Long async threads rarely converge. A short synchronous conversation resolves it faster, and writing the outcome back keeps the doc the source of truth.", he: "Threads אסינכרוניים ארוכים כמעט אף פעם לא מתכנסים. שיחה קצרה סינכרונית פותרת מהר יותר, וכתיבת התוצאה בחזרה שומרת על ה-doc כ-source of truth." }
    },
    {
      q: { en: "What makes a rollout plan incomplete?", he: "מה הופך rollout plan ללא שלם?" },
      options: [
        { en: "It has more than three phases", he: "יש בו יותר משלושה שלבים" },
        { en: "It has no rollback path and no point after which rollback becomes expensive", he: "אין בו מסלול rollback ואין נקודה שאחריה rollback נהיה יקר" },
        { en: "It mentions feature flags", he: "הוא מזכיר feature flags" },
        { en: "It names the first team to migrate", he: "הוא מציין איזה צוות עובר ראשון" }
      ],
      answer: 1,
      explain: { en: "Every phase needs an undo, and the doc should say when the door closes (e.g. after decommissioning RabbitMQ). Without that, you are betting rather than planning.", he: "לכל שלב צריך undo, וה-doc צריך להגיד מתי הדלת נסגרת (למשל אחרי decommission של RabbitMQ). בלי זה אתה מהמר, לא מתכנן." }
    }
  ],
  related: ["staff-tech-strategy", "staff-influence", "arch-brokers", "rel-deployments"]
});

// ---------------------------------------------------------------------------
// 21. Technical strategy: build vs buy, TCO, one-way doors
// ---------------------------------------------------------------------------
window.INFRA.lessons.push({
  id: "staff-tech-strategy",
  track: "staff",
  order: 21,
  icon: "🧭",
  level: 3,
  minutes: 15,
  title: {
    en: "Technical Strategy: Build vs Buy, TCO & One-Way Doors",
    he: "אסטרטגיה טכנית: Build vs Buy, TCO ו-One-Way Doors"
  },
  tldr: {
    en: "Strategy is choosing what not to do: compare total cost of ownership (people, on-call, upgrades — not just the invoice), buy what isn't your differentiator, keep a tech radar so choices are deliberate, move fast on two-way doors and slow down only on one-way doors.",
    he: "אסטרטגיה זה לבחור מה לא לעשות: משווים total cost of ownership (אנשים, on-call, שדרוגים — לא רק החשבונית), קונים את מה שלא מבדל אותך, מחזיקים tech radar כדי שהבחירות יהיו מכוונות, זזים מהר על two-way doors ומאטים רק על one-way doors."
  },
  intro: {
    en: `<p>The planning meeting is almost over when somebody shows a slide: "MSK costs $9k a month. Three EC2 brokers cost $2.5k. Let's run Kafka ourselves." The numbers on the slide are correct, people start to nod, and you have a feeling that something is missing.</p>
<p>What's missing is most of the cost. In this lesson we'll fill in the rest of that slide, and then build the other tools you need for decisions of this kind: when to build and when to buy, which decisions deserve weeks and which deserve an hour, and how to say no to a new technology without a fight.</p>`,
    he: `<p>פגישת התכנון כמעט נגמרת, ואז מישהו מציג שקף: "MSK עולה $9k לחודש. שלושה brokers על EC2 עולים $2.5k. בואו נריץ Kafka לבד." המספרים בשקף נכונים, אנשים מתחילים להנהן, ולך יש תחושה שמשהו חסר.</p>
<p>מה שחסר הוא רוב העלות. בשיעור הזה נשלים את השקף, ואז נבנה את שאר הכלים להחלטות מהסוג הזה: מתי לבנות ומתי לקנות, אילו החלטות מצדיקות שבועות ואילו מצדיקות שעה, ואיך אומרים לא לטכנולוגיה חדשה בלי מלחמה.</p>`
  },
  analogy: {
    en: "Do you buy a car or build one in your garage? Building looks cheaper if you only count the steel. Then you add your weekends, the tools, the mechanic you have to become, and the night it breaks down on the highway with nobody to call. Unless you are a racing team whose whole edge is the engine, you buy the car and spend your weekends on what makes you special.",
    he: "קונים רכב או בונים אחד במוסך? לבנות נראה זול יותר אם סופרים רק את הפלדה. ואז מוסיפים את סופי השבוע שלך, הכלים, המכונאי שתצטרך להפוך להיות, והלילה שהוא נתקע באיילון ואין למי להתקשר. אלא אם כן אתה צוות מרוצים שכל היתרון שלו זה המנוע — קונים את הרכב ומשקיעים את סופי השבוע במה שעושה אותך מיוחד."
  },
  sections: [
    {
      h: { en: "The invoice is the smallest line", he: "החשבונית היא השורה הכי קטנה" },
      body: {
        en: `<p>The slide compares two invoices. What we really want to compare is the <strong>total cost of ownership</strong> (TCO): everything we'll pay over 3 years to have a working Kafka, including the people. Before you read the last row, try to guess which column wins:</p>
<table><tr><th>Cost line (per year)</th><th>Self-hosted Kafka on EC2/K8s</th><th>Amazon MSK / Confluent Cloud</th></tr>
<tr><td>Infrastructure</td><td>$30k (brokers, EBS, cross-AZ traffic)</td><td>$110k</td></tr>
<tr><td>Engineers to run it</td><td>1.5 FTE × $200k = $300k</td><td>0.3 FTE = $60k</td></tr>
<tr><td>On-call burden</td><td>Broker pages, disk full, ISR shrinks, 24/7 rotation of Kafka experts</td><td>Vendor handles brokers; you watch consumer lag</td></tr>
<tr><td>Upgrades / ZooKeeper→KRaft migration</td><td>A quarter-long project</td><td>A maintenance window</td></tr>
<tr><td>Hiring / bus factor</td><td>Need people who know Kafka internals</td><td>Need people who know Kafka clients</td></tr>
<tr><td><strong>3-year TCO (approx.)</strong></td><td><strong>~$1M + risk</strong></td><td><strong>~$510k</strong></td></tr></table>
<p>On infrastructure alone, self-hosting really is much cheaper: $30k a year against $110k. One row below, the picture turns over. An engineer costs far more than a broker, and 1.5 FTE (full-time positions) come to $300k a year. Over three years the "cheap" option costs about twice as much, and it also carries the risk.</p>
<p>One cost doesn't appear in the table at all, the <strong>opportunity cost</strong>. The 1.5 engineers who run Kafka are not building the internal developer platform.</p>
<p>The answer isn't always "managed". Self-hosting starts to win at very large scale, with hundreds of brokers, where the vendor's margin is millions a year and you can afford a dedicated team. It also wins when you need something the vendor doesn't support.</p>
<blockquote>💡 Real world: an honest TCO also includes the <em>exit cost</em>, meaning how hard it is to leave. MSK speaks the plain Kafka protocol, so the exit is moderate. A proprietary queue with its own SDK baked into 200 services is a much bigger lock-in.</blockquote>
<p>You can't do a calculation like this for every idea. Is there a faster first filter?</p>`,
        he: `<p>השקף משווה בין שתי חשבוניות. מה שבאמת צריך להשוות הוא ה-<strong>total cost of ownership</strong> (בקיצור TCO): כל מה שנשלם במשך 3 שנים כדי שתהיה לנו Kafka עובדת, כולל האנשים. לפני שאתה קורא את השורה האחרונה, נסה לנחש איזו עמודה מנצחת:</p>
<table><tr><th>שורת עלות (לשנה)</th><th>Kafka self-hosted על EC2/K8s</th><th>Amazon MSK / Confluent Cloud</th></tr>
<tr><td>תשתית</td><td>$30k (brokers, EBS, cross-AZ traffic)</td><td>$110k</td></tr>
<tr><td>מהנדסים שמתפעלים</td><td>1.5 FTE × $200k = $300k</td><td>0.3 FTE = $60k</td></tr>
<tr><td>עומס on-call</td><td>פייג'רים על brokers, דיסק מלא, ISR מתכווץ, רוטציה 24/7 של מומחי Kafka</td><td>הספק מטפל ב-brokers; אתה מסתכל על consumer lag</td></tr>
<tr><td>שדרוגים / מעבר מ-ZooKeeper ל-KRaft</td><td>פרויקט של רבעון</td><td>maintenance window</td></tr>
<tr><td>גיוס / bus factor</td><td>צריך אנשים שמכירים Kafka internals</td><td>צריך אנשים שמכירים Kafka clients</td></tr>
<tr><td><strong>TCO ל-3 שנים (בערך)</strong></td><td><strong>~$1M + סיכון</strong></td><td><strong>~$510k</strong></td></tr></table>
<p>בתשתית לבדה, לתחזק לבד באמת זול בהרבה: $30k לשנה מול $110k. שורה אחת מתחת, התמונה מתהפכת. מהנדס עולה הרבה יותר מ-broker, ו-1.5 משרות (FTE) הן $300k לשנה. על פני שלוש שנים האופציה "הזולה" עולה בערך פי שניים, וגם הסיכון נשאר אצלך.</p>
<p>עלות אחת בכלל לא מופיעה בטבלה, ה-<strong>opportunity cost</strong>. מי שמתפעל את Kafka באותן 1.5 משרות לא בונה את ה-internal developer platform.</p>
<p>התשובה היא לא תמיד "מנוהל". תחזוקה עצמית מתחילה לנצח בסקייל גדול מאוד, עם מאות brokers, כשהמרווח של הספק הוא מיליונים בשנה ויש לך תקציב לצוות ייעודי. היא מנצחת גם כשאתה צריך משהו שהספק לא תומך בו.</p>
<blockquote>💡 מהשטח: TCO כן כולל גם <em>exit cost</em>, כלומר כמה קשה לעזוב. MSK מדבר בפרוטוקול הרגיל של Kafka, ולכן היציאה ממנו ברמת קושי בינונית. תור proprietary עם SDK משלו שמוטמע ב-200 שירותים הוא lock-in הרבה יותר גדול.</blockquote>
<p>אי אפשר לעשות חישוב כזה לכל רעיון. יש מסנן ראשון מהיר יותר?</p>`
      }
    },
    {
      h: { en: "Build or buy? Three questions", he: "לבנות או לקנות? שלוש שאלות" },
      body: {
        en: `<p>Three questions settle most build-versus-buy debates before anyone opens a spreadsheet. Ask them in this order:</p>
<ol>
<li><strong>Is this our differentiator?</strong> Does a customer pick us because of it? For your payments risk engine the answer may be yes, so maybe build it. For a log pipeline, CI runners, a secrets manager or Kafka brokers it's almost never yes.</li>
<li><strong>Is the market mature?</strong> If five vendors and two CNCF-graduated projects already solve the problem, building means reinventing the wheel. If nothing fits your scale or your constraints, building may be justified.</li>
<li><strong>Can we staff it for 5 years?</strong> What you build, you keep: security patches, upgrades, docs, on-call, and the day the author leaves.</li>
</ol>
<p>In practice the answer is usually in the middle: <strong>adopt the engine and build only the thin glue around it</strong>. For example, adopt Backstage, Argo CD and Crossplane, and build just your golden-path templates (the ready-made route for a new service) and your own defaults. In the same way, use managed EKS with a thin platform layer on top, instead of running your own control plane with kubeadm.</p>
<blockquote>⚠️ Production tip: "We'll build it, it's just a small service" is how most companies end up with an unmaintained in-house deploy tool that one person understands. Before you build, write down who owns it in year 3.</blockquote>
<p>Now we know what to ask. But how long should we spend on the answer?</p>`,
        he: `<p>שלוש שאלות סוגרות את רוב הוויכוחים על build vs buy עוד לפני שמישהו פותח גיליון. שאל אותן בסדר הזה:</p>
<ol>
<li><strong>זה ה-differentiator שלנו?</strong> האם לקוח בוחר בנו בגלל זה? במנוע הסיכונים של payments התשובה יכולה להיות כן, אז אולי כדאי לבנות. ב-log pipeline, ב-CI runners, ב-secrets manager או ב-Kafka brokers היא כמעט אף פעם לא.</li>
<li><strong>השוק בשל?</strong> אם חמישה ספקים ושני פרויקטים בדרגת graduated ב-CNCF כבר פותרים את הבעיה, לבנות זה להמציא את הגלגל. אם שום דבר לא מתאים לסקייל או לאילוצים שלך, אולי מוצדק לבנות.</li>
<li><strong>יש לנו אנשים לתחזק את זה 5 שנים?</strong> מה שבנית נשאר אצלך: security patches, שדרוגים, דוקומנטציה, on-call, והיום שבו מי שכתב את זה עוזב.</li>
</ol>
<p>בפועל התשובה היא בדרך כלל באמצע: <strong>מאמצים את המנוע ובונים רק את הדבק הדק שמסביבו</strong>. למשל, מאמצים את Backstage, את Argo CD ואת Crossplane, ובונים רק את תבניות ה-golden path (המסלול המוכן לשירות חדש) ואת ברירות המחדל שלכם. באותה דרך, משתמשים ב-EKS המנוהל עם שכבת platform דקה מעליו, במקום להריץ control plane לבד עם kubeadm.</p>
<blockquote>⚠️ טיפ לפרודקשן: "נבנה את זה, זה סתם service קטן". ככה רוב החברות מסיימות עם כלי deploy פנימי שאף אחד לא מתחזק ורק בן אדם אחד מבין. לפני שאתה בונה, כתוב מי הבעלים שלו בשנה 3.</blockquote>
<p>עכשיו אנחנו יודעים מה לשאול. אבל כמה זמן להשקיע בתשובה?</p>`
      }
    },
    {
      h: { en: "One-way and two-way doors: how slow should a decision be?", he: "דלת חד-כיוונית או דו-כיוונית: כמה לאט צריך להחליט?" },
      body: {
        en: `<p>It depends on what it costs to change your mind. The names come from Amazon's shareholder letters. A <strong>two-way door</strong> is a decision that's cheap to reverse: you walk through, look around, and walk back if you don't like it. A <strong>one-way door</strong> is expensive or impossible to undo.</p>
<p>Most decisions are of the first kind, and they should be made fast, by one person or a small team, with a short ADR. Slow down only for the second kind: a full design doc, a broad review, a prototype, maybe a bake-off between the candidates. As you compare the columns, ask about each row "what would it take to go back?":</p>
<table><tr><th>Two-way door (move fast)</th><th>One-way door (slow down)</th></tr>
<tr><td>Which Helm chart for an internal tool</td><td>Primary database engine for the core product</td></tr>
<tr><td>Grafana dashboard layout</td><td>Public API shape that customers integrate against</td></tr>
<tr><td>Karpenter vs Cluster Autoscaler on one cluster</td><td>Multi-year committed-use / Savings Plan of $2M</td></tr>
<tr><td>Trying OpenTelemetry Collector in staging</td><td>Event schema/partition key that 60 consumers will depend on</td></tr>
<tr><td>Alert thresholds</td><td>Deleting the old data after a migration</td></tr></table>
<p>The size of the topic doesn't decide the column. A partition key looks like a small technical detail until 60 consumers depend on it.</p>
<p>The best move, and a key Staff skill, is <strong>turning a one-way door into a two-way door</strong>. Put an abstraction in front of the vendor. Dual-write before you cut over. Keep the old system read-only for 30 days before you delete it. In the first round, sign a 1-year commitment instead of a 3-year one.</p>
<p>In an organisation with many teams, the same questions return every week. How do you avoid having the same argument again and again?</p>`,
        he: `<p>זה תלוי כמה יעלה לך לשנות את דעתך. המונחים מגיעים ממכתבי בעלי המניות של Amazon. <strong>Two-way door</strong> היא החלטה שזול להחזיר אחורה: נכנסים, מסתכלים, ויוצאים אם לא מצא חן. <strong>One-way door</strong> היא החלטה שיקר או בלתי אפשרי לבטל.</p>
<p>רוב ההחלטות הן מהסוג הראשון, וצריך לקבל אותן מהר: אדם אחד או צוות קטן, עם ADR קצר. מאטים רק עבור הסוג השני: design doc מלא, review רחב, prototype, ואולי bake-off בין המועמדים. כשאתה משווה בין העמודות, שאל על כל שורה "מה יידרש כדי לחזור אחורה?":</p>
<table><tr><th>Two-way door (זזים מהר)</th><th>One-way door (מאטים)</th></tr>
<tr><td>איזה Helm chart לכלי פנימי</td><td>ה-database engine הראשי של מוצר הליבה</td></tr>
<tr><td>Layout של דשבורד ב-Grafana</td><td>מבנה ה-API הציבורי שלקוחות מתממשקים אליו</td></tr>
<tr><td>Karpenter מול Cluster Autoscaler על cluster אחד</td><td>Committed-use / Savings Plan רב-שנתי של $2M</td></tr>
<tr><td>לנסות OpenTelemetry Collector ב-staging</td><td>Event schema/partition key ש-60 consumers יהיו תלויים בו</td></tr>
<tr><td>ספי alerts</td><td>למחוק את הדאטה הישן אחרי מיגרציה</td></tr></table>
<p>לא גודל הנושא קובע את העמודה. גם partition key נראה כמו פרט טכני קטן, עד ש-60 consumers תלויים בו.</p>
<p>המהלך הכי טוב, ומיומנות Staff מרכזית, הוא <strong>להפוך one-way door ל-two-way door</strong>. שים abstraction מול הספק. עשה dual-write לפני ה-cutover. השאר את המערכת הישנה read-only למשך 30 יום לפני שאתה מוחק אותה. בסבב הראשון, חתום על התחייבות לשנה במקום לשלוש.</p>
<p>בארגון עם הרבה צוותים, אותן שאלות חוזרות כל שבוע. איך נמנעים מלנהל את אותו ויכוח שוב ושוב?</p>`
      }
    },
    {
      h: { en: "Tech radar and the art of saying no", he: "Tech radar והאומנות של להגיד לא" },
      body: {
        en: `<p>You write the answers down in one public place. A <strong>tech radar</strong>, a format made popular by Thoughtworks, is a list of the technologies in the organisation, split into quadrants (languages, platforms, tools, techniques). Each technology sits in one of four rings, and the ring tells a team what it may do:</p>
<ul>
<li><strong>Adopt:</strong> the default. A paved road, supported by the platform team (e.g. Go, PostgreSQL on RDS, Kafka/MSK, Argo CD).</li>
<li><strong>Trial:</strong> approved for real projects that have an owner, while we evaluate it (e.g. Karpenter on two clusters).</li>
<li><strong>Assess:</strong> worth exploring in a spike, a short experiment, but not in production yet.</li>
<li><strong>Hold:</strong> don't start new things with it (e.g. self-hosted RabbitMQ, Jenkins freestyle jobs). Thoughtworks now calls this ring Caution in its own radar.</li>
</ul>
<p>With a radar, "no" becomes cheap and impersonal: "MongoDB for this new service? It's on Hold. Use Postgres JSONB, or write a one-page exception request." And strategy is mostly saying no, because every new technology adds on-call knowledge, security patching and hiring constraints <em>forever</em>. A healthy organisation has a small number of boring, well-supported choices.</p>
<p>There's still a good way and a bad way to say it. Say what you're saying yes to: "we're investing in making Postgres excellent". Offer a path: "trial it in one service, with an owner and an exit plan". And promise to look again on a fixed date, for example when the radar is refreshed every 6 months.</p>
<p>Back to the slide. You don't need to call it wrong. You can ask for the people row, ask whether customers choose us for our Kafka brokers, and suggest MSK with clients that speak plain Kafka, so the door stays two-way. Remember the order: count everything, buy what doesn't make you special, and slow down only where there's no way back. To write such a decision down, see <a href="#/lesson/staff-design-docs">design docs and ADRs</a>. When the decision means moving hundreds of services, continue with <a href="#/lesson/staff-migrations-at-scale">migrations at scale</a>.</p>`,
        he: `<p>כותבים את התשובות במקום ציבורי אחד. <strong>Tech radar</strong>, פורמט שנהיה פופולרי בזכות Thoughtworks, הוא רשימה של הטכנולוגיות בארגון, מחולקת לרביעים (languages, platforms, tools, techniques). כל טכנולוגיה נמצאת באחת מארבע טבעות, והטבעת אומרת לצוות מה מותר לו לעשות:</p>
<ul>
<li><strong>Adopt:</strong> ברירת המחדל. Paved road שצוות ה-platform תומך בו (למשל Go, PostgreSQL על RDS, Kafka/MSK, Argo CD).</li>
<li><strong>Trial:</strong> מאושר לפרויקטים אמיתיים שיש להם owner, בזמן שאנחנו מעריכים אותו (למשל Karpenter על שני clusters).</li>
<li><strong>Assess:</strong> שווה לבדוק ב-spike, ניסוי קצר, אבל עוד לא בפרודקשן.</li>
<li><strong>Hold:</strong> לא מתחילים איתו דברים חדשים (למשל RabbitMQ שמתחזקים לבד, או Jenkins freestyle jobs). ברדאר של Thoughtworks עצמם הטבעת הזאת נקראת היום Caution.</li>
</ul>
<p>עם רדאר, ה"לא" נהיה זול ולא אישי: "MongoDB לשירות החדש? הוא ב-Hold. תשתמש ב-Postgres JSONB, או תכתוב בקשת חריגה של עמוד אחד." ואסטרטגיה היא בעיקר להגיד לא, כי כל טכנולוגיה חדשה מוסיפה ידע on-call, security patching ואילוצי גיוס, <em>לתמיד</em>. בארגון בריא יש מספר קטן של בחירות משעממות ונתמכות היטב.</p>
<p>עדיין יש דרך טובה ודרך רעה להגיד את זה. אמור למה אתה אומר כן: "אנחנו משקיעים בלהפוך את Postgres למצוין". הצע מסלול: "תעשו trial בשירות אחד, עם owner ועם exit plan". והבטח להסתכל שוב בתאריך קבוע, למשל ברענון של הרדאר כל 6 חודשים.</p>
<p>בחזרה לשקף. אתה לא צריך להגיד שהוא שגוי. אפשר לבקש את שורת האנשים, לשאול אם לקוחות בוחרים בנו בגלל ה-Kafka brokers שלנו, ולהציע MSK עם clients שמדברים בפרוטוקול הרגיל של Kafka, כדי שהדלת תישאר דו-כיוונית. זכור את הסדר: ספור הכול, קנה את מה שלא מייחד אותך, והאט רק במקום שאין ממנו דרך חזרה. כדי לתעד החלטה כזאת, קרא על <a href="#/lesson/staff-design-docs">design docs ו-ADRs</a>. כשההחלטה דורשת להזיז מאות שירותים, המשך אל <a href="#/lesson/staff-migrations-at-scale">מיגרציות בסקייל</a>.</p>`
      }
    }
  ],
  diagram: "                 differentiator?\n                 /            \\\n               yes             no\n               |               |\n      mature market?       BUY / managed (MSK, RDS, EKS)\n        /       \\              + build thin glue\n      yes        no\n      |          |\n  adopt+extend   BUILD (with a 5-year owner)",
  handsOn: [
    { cmd: "aws kafka list-clusters-v2 --query 'ClusterInfoList[].{name:ClusterName,type:ClusterType,state:State}'", what: { en: "Inventory managed Kafka clusters before a build-vs-buy review — you can't compute TCO for things you haven't counted.", he: "מלאי של ה-Kafka clusters המנוהלים לפני review של build-vs-buy — אי אפשר לחשב TCO על דברים שלא ספרת." } },
    { cmd: "gh search code \"amqp://\" --owner my-org --limit 200 | cut -d: -f1 | sort -u | wc -l", what: { en: "Measure blast radius of a 'Hold' technology: how many repos still connect to RabbitMQ? This number goes into the strategy doc.", he: "מודדים blast radius של טכנולוגיה ב-Hold: כמה repos עדיין מתחברים ל-RabbitMQ? המספר הזה נכנס ל-strategy doc." } },
    { cmd: "cp docs/templates/tech-radar-entry.md docs/radar/2026-h1/karpenter-trial.md", what: { en: "Propose a radar move (Assess → Trial) with owner, success criteria and exit plan, reviewed as a PR by the architecture group.", he: "מציעים תזוזה ברדאר (Assess ל-Trial) עם owner, קריטריוני הצלחה ו-exit plan, שעוברת review כ-PR בקבוצת הארכיטקטורה." } }
  ],
  mnemonic: {
    en: "\"Buy the commodity, build the edge, and only slow down at one-way doors.\"",
    he: "\"קונים את ה-commodity, בונים את היתרון, ומאטים רק מול one-way doors.\""
  },
  pitfalls: [
    { en: "Comparing only infrastructure invoices. People, on-call and upgrades usually dominate TCO — 1 FTE costs more than most managed services.", he: "להשוות רק חשבוניות תשתית. אנשים, on-call ושדרוגים בדרך כלל שולטים ב-TCO — FTE אחד עולה יותר מרוב השירותים המנוהלים." },
    { en: "Treating every decision as a one-way door. Six weeks of debate over a dashboard tool is a failure of judgment; the slowness itself is a cost.", he: "להתייחס לכל החלטה כ-one-way door. שישה שבועות דיון על כלי דשבורדים זה כישלון שיקול דעת; האיטיות עצמה היא עלות." },
    { en: "Résumé-driven development — adopting a shiny technology because engineers want to learn it. Route that energy to Assess/Trial with an owner, not straight to production.", he: "Résumé-driven development — לאמץ טכנולוגיה נוצצת כי מהנדסים רוצים ללמוד אותה. תנתב את האנרגיה הזאת ל-Assess/Trial עם owner, לא ישר לפרודקשן." },
    { en: "A strategy doc that is a list of wishes. Real strategy names the trade-off: what you will stop doing to fund what you start.", he: "Strategy doc שהוא רשימת משאלות. אסטרטגיה אמיתית מציינת את ה-trade-off: מה מפסיקים לעשות כדי לממן את מה שמתחילים." }
  ],
  interview: [
    {
      q: { en: "Would you run Kafka yourself or use MSK/Confluent? Walk me through it.", he: "היית מריץ Kafka בעצמך או משתמש ב-MSK/Confluent? תסביר איך אתה חושב." },
      a: { en: "It depends on scale, team and differentiation, so I'd compute 3-year TCO: infra, the FTEs to run and upgrade it, on-call load, hiring, and exit cost. For most companies under ~50 brokers, managed wins because people dominate cost and Kafka brokers are not the differentiator. I'd self-host only at large scale with a dedicated streaming team, or for a hard requirement the vendor lacks. Either way I'd keep clients on the plain Kafka protocol to keep the door two-way.", he: "זה תלוי בסקייל, בצוות ובבידול, אז הייתי מחשב TCO ל-3 שנים: תשתית, ה-FTEs שמתפעלים ומשדרגים, עומס on-call, גיוס ו-exit cost. לרוב החברות מתחת ל-~50 brokers, managed מנצח כי אנשים הם רוב העלות ו-Kafka brokers זה לא ה-differentiator. הייתי עושה self-host רק בסקייל גדול עם צוות streaming ייעודי, או בגלל דרישה קשיחה שאין אצל הספק. בכל מקרה הייתי משאיר את ה-clients על Kafka protocol רגיל כדי שהדלת תישאר two-way." }
    },
    {
      q: { en: "A team wants to introduce a new database into the stack. How do you respond?", he: "צוות רוצה להכניס database חדש ל-stack. איך אתה מגיב?" },
      a: { en: "I ask what problem the existing 'Adopt' options fail to solve, with data. If there's a real gap, I propose a Trial: one service, a named owner, backup/restore and on-call plan, success criteria, and an exit plan, reviewed in 6 months. If there isn't, I say no clearly and help them make the paved road work — often Postgres with the right index or partitioning covers it.", he: "אני שואל איזו בעיה אופציות ה-Adopt הקיימות לא פותרות, עם דאטה. אם יש פער אמיתי, אני מציע Trial: שירות אחד, owner עם שם, תוכנית backup/restore ו-on-call, קריטריוני הצלחה ו-exit plan, עם בדיקה חוזרת בעוד 6 חודשים. אם אין, אני אומר לא בצורה ברורה ועוזר להם לגרום ל-paved road לעבוד — הרבה פעמים Postgres עם האינדקס או ה-partitioning הנכון מכסה את זה." }
    }
  ],
  quiz: [
    {
      q: { en: "Which item usually dominates the TCO of self-hosting Kafka at mid scale?", he: "איזה רכיב בדרך כלל שולט ב-TCO של Kafka self-hosted בסקייל בינוני?" },
      options: [
        { en: "EC2 instance cost", he: "עלות ה-EC2 instances" },
        { en: "Engineering time: operations, upgrades, on-call", he: "זמן הנדסי: תפעול, שדרוגים, on-call" },
        { en: "Software licence", he: "רישיון תוכנה" },
        { en: "DNS queries", he: "שאילתות DNS" }
      ],
      answer: 1,
      explain: { en: "A single FTE costs more per year than most mid-size managed clusters. People are the hidden majority of TCO.", he: "FTE אחד עולה בשנה יותר מרוב ה-clusters המנוהלים בגודל בינוני. אנשים הם הרוב הנסתר של ה-TCO." }
    },
    {
      q: { en: "Which is a one-way door?", he: "מה מהבאים הוא one-way door?" },
      options: [
        { en: "Changing an alert threshold", he: "לשנות סף של alert" },
        { en: "Trying a new Helm chart in staging", he: "לנסות Helm chart חדש ב-staging" },
        { en: "Choosing the partition key for an event stream 60 consumers will depend on", he: "לבחור partition key ל-event stream ש-60 consumers יהיו תלויים בו" },
        { en: "Reorganising a Grafana folder", he: "לסדר מחדש תיקייה ב-Grafana" }
      ],
      answer: 2,
      explain: { en: "Once dozens of consumers rely on a key's ordering semantics, changing it means a coordinated migration — expensive and slow to reverse.", he: "ברגע שעשרות consumers מסתמכים על סמנטיקת ה-ordering של ה-key, לשנות אותו זו מיגרציה מתואמת — יקר ואיטי להחזיר." }
    },
    {
      q: { en: "On a tech radar, a technology in 'Hold' means:", he: "בטכנולוגיה שנמצאת ב-'Hold' ב-tech radar, המשמעות היא:" },
      options: [
        { en: "Rip it out of production this week", he: "לעקור אותה מפרודקשן השבוע" },
        { en: "Don't start new work with it; existing usage migrates over time", he: "לא מתחילים איתה עבודה חדשה; שימוש קיים עובר בהדרגה" },
        { en: "It's under evaluation", he: "היא בהערכה" },
        { en: "It's the default choice", he: "זו בחירת ה-default" }
      ],
      answer: 1,
      explain: { en: "Hold stops the bleeding (no new adoption) without forcing a big-bang removal. Evaluation is Assess/Trial; default is Adopt.", he: "Hold עוצר את הדימום (אין אימוץ חדש) בלי לכפות הסרה ב-big bang. הערכה זה Assess/Trial; default זה Adopt." }
    }
  ],
  related: ["staff-design-docs", "cloud-finops", "arch-brokers", "staff-migrations-at-scale"]
});

// ---------------------------------------------------------------------------
// 22. Production readiness, toil and on-call health
// ---------------------------------------------------------------------------
window.INFRA.lessons.push({
  id: "staff-production-readiness",
  track: "staff",
  order: 22,
  icon: "✅",
  level: 3,
  minutes: 15,
  title: {
    en: "Production Readiness, Toil & On-Call Health",
    he: "Production Readiness, Toil ובריאות ה-On-Call"
  },
  tldr: {
    en: "A Production Readiness Review (PRR) is the gate where a service proves it can be operated — SLOs, alerts, runbooks, capacity, rollback, dependencies — and after launch you keep it healthy by capping toil at 50%, measuring pages per shift, and rehearsing failure in game days.",
    he: "Production Readiness Review (PRR) זה השער שבו שירות מוכיח שאפשר לתפעל אותו — SLOs, alerts, runbooks, capacity, rollback, תלויות — ואחרי ה-launch שומרים עליו בריא: toil מוגבל ל-50%, מודדים pages per shift, ומתרגלים כשלים ב-game days."
  },
  intro: {
    en: `<p>The new checkout service launches on Monday. The code is reviewed, the tests are green, and the product manager has already written the announcement. Then you ask the team what happens if the payment provider is down for 20 minutes, and nobody answers.</p>
<p>Working code and a service that can be operated are two different things. In this lesson we'll build the check that closes this gap before launch, and then look at what happens to the people afterwards: how to keep repetitive work from eating the team, how to measure whether on-call is healthy, and how to practise failure while everyone is awake.</p>`,
    he: `<p>שירות ה-checkout החדש עולה ביום שני. הקוד עבר review, הטסטים ירוקים, ומנהל המוצר כבר כתב את ההודעה. ואז אתה שואל את הצוות מה קורה אם ספק התשלומים למטה ל-20 דקות, ואף אחד לא עונה.</p>
<p>קוד שעובד ושירות שאפשר לתפעל הם שני דברים שונים. בשיעור הזה נבנה את הבדיקה שסוגרת את הפער הזה לפני ה-launch, ואז נראה מה קורה לאנשים אחריו: איך מונעים מעבודה חוזרת לבלוע את הצוות, איך מודדים אם ה-on-call בריא, ואיך מתרגלים כשלים כשכולם ערים.</p>`
  },
  analogy: {
    en: "Before a plane takes off, the pilots run a checklist — not because they're bad pilots, but because great pilots forget things under pressure. A PRR is the pre-flight checklist for a service. On-call health metrics are the pilots' duty-hour rules: an exhausted crew will eventually crash a perfectly good plane.",
    he: "לפני שמטוס ממריא, הטייסים עוברים על צ'קליסט — לא כי הם טייסים גרועים, אלא כי גם טייסים מעולים שוכחים דברים תחת לחץ. PRR הוא הצ'קליסט לפני הטיסה של שירות. מדדי בריאות ה-on-call הם חוקי שעות הטיסה של הצוות: צוות מותש יפיל בסוף גם מטוס תקין לגמרי."
  },
  sections: [
    {
      h: { en: "Can we operate it? The PRR checklist", he: "אפשר לתפעל את זה? הצ'קליסט של PRR" },
      body: {
        en: `<p>That check is called a <strong>Production Readiness Review</strong> (PRR). Google's SRE teams made it popular as the condition for taking over a service's pager. Most companies use it as a launch gate for every tier-1 service, meaning one that the business can't live without.</p>
<p>Here is a practical checklist. Read it with the checkout service in mind, and notice that nearly every row asks for something that was <em>tried</em>, not only configured:</p>
<table><tr><th>Area</th><th>Must have before launch</th></tr>
<tr><td>SLOs</td><td>Defined SLIs (availability, latency) with SLO targets and an error-budget policy</td></tr>
<tr><td>Alerting</td><td>Burn-rate alerts on SLOs, routed to a real rotation; no alert without a runbook link</td></tr>
<tr><td>Observability</td><td>Golden-signal dashboard, structured logs, traces with request IDs</td></tr>
<tr><td>Capacity</td><td>Load test at 2× expected peak; HPA/limits set; known bottleneck documented</td></tr>
<tr><td>Deploy &amp; rollback</td><td>Automated CI/CD, canary or progressive rollout, rollback tested in the last 30 days</td></tr>
<tr><td>Dependencies</td><td>Listed with their SLOs; timeouts, retries with backoff, circuit breakers; graceful degradation</td></tr>
<tr><td>Data</td><td>Backups with a <em>tested</em> restore, RPO/RTO stated, migrations reversible</td></tr>
<tr><td>Security</td><td>Least-privilege IAM, secrets in a manager, image scanning, threat model for public endpoints</td></tr>
<tr><td>Ownership</td><td>Owning team in the service catalog, on-call rotation of ≥ 6 people, escalation path</td></tr></table>
<p>A rollback nobody has run lately and a backup nobody has restored are only hopes. That's why the table asks for a rollback tested in the last 30 days and for a tested restore. The Dependencies row is the one that our team couldn't answer.</p>
<blockquote>💡 Real world: make the PRR a <em>conversation</em>, not a form. The most valuable question in any PRR is "walk me through what happens when your primary dependency is down for 20 minutes". Teams that haven't thought about it find out in the meeting, not at 3 AM.</blockquote>
<p>Say the service passes and launches. From now on somebody has to take care of it every week. How much of their time will that take?</p>`,
        he: `<p>הבדיקה הזאת נקראת <strong>Production Readiness Review</strong>, או PRR. צוותי ה-SRE של Google הפכו אותה לפופולרית כתנאי לכך שהם לוקחים את הפייג'ר של שירות. רוב החברות משתמשות בה כשער לפני launch של כל שירות tier-1, כלומר שירות שהעסק לא יכול בלעדיו.</p>
<p>הנה צ'קליסט פרקטי. קרא אותו כשאתה חושב על שירות ה-checkout, ושים לב שכמעט כל שורה דורשת משהו ש<em>ניסו</em>, לא רק הגדירו:</p>
<table><tr><th>תחום</th><th>חובה לפני launch</th></tr>
<tr><td>SLOs</td><td>SLIs מוגדרים (availability, latency) עם יעדי SLO ו-error-budget policy</td></tr>
<tr><td>Alerting</td><td>Burn-rate alerts על ה-SLOs, מנותבים לרוטציה אמיתית; אין alert בלי לינק ל-runbook</td></tr>
<tr><td>Observability</td><td>דשבורד golden signals, לוגים מובנים, traces עם request IDs</td></tr>
<tr><td>Capacity</td><td>Load test על פי 2 מה-peak הצפוי; HPA/limits מוגדרים; צוואר הבקבוק הידוע מתועד</td></tr>
<tr><td>Deploy ו-rollback</td><td>CI/CD אוטומטי, canary או progressive rollout, rollback שנבדק ב-30 הימים האחרונים</td></tr>
<tr><td>תלויות</td><td>רשימה עם ה-SLOs שלהן; timeouts, retries עם backoff, circuit breakers; graceful degradation</td></tr>
<tr><td>Data</td><td>Backups עם restore <em>שנבדק</em>, RPO/RTO מוגדרים, migrations הפיכות</td></tr>
<tr><td>Security</td><td>IAM עם least privilege, secrets ב-secret manager, סריקת images, threat model ל-endpoints ציבוריים</td></tr>
<tr><td>Ownership</td><td>צוות בעלים ב-service catalog, רוטציית on-call של 6 אנשים לפחות, מסלול escalation</td></tr></table>
<p>Rollback שאף אחד לא הריץ לאחרונה ו-backup שאף אחד לא שחזר ממנו הם רק תקווה. לכן הטבלה דורשת rollback שנבדק ב-30 הימים האחרונים ו-restore שנבדק. שורת התלויות היא זו שהצוות שלנו לא ידע לענות עליה.</p>
<blockquote>💡 מהשטח: הפוך את ה-PRR ל<em>שיחה</em>, לא לטופס. השאלה הכי שווה בכל PRR היא "תעבור איתי על מה שקורה כשה-dependency הראשי שלכם למטה ל-20 דקות". צוותים שלא חשבו על זה מגלים את זה בפגישה, ולא ב-3 בלילה.</blockquote>
<p>נניח שהשירות עבר ועלה. מעכשיו מישהו צריך לטפל בו כל שבוע. כמה מהזמן שלו זה ייקח?</p>`
      }
    },
    {
      h: { en: "Toil, and why it has to stop at 50%", he: "Toil, ולמה הוא חייב לעצור ב-50%" },
      body: {
        en: `<p>The Google SRE book has a name for the part of this work that worries us. <strong>Toil</strong> is work that is manual, repetitive, automatable and tactical, that has no enduring value, and that grows linearly with the service. Think of changing the retention of a Kafka topic by hand every week, approving the same IAM request, restarting a stuck consumer, or rotating certificates manually.</p>
<p>The last property is the dangerous one. If the work grows with every new service, the team will drown sooner or later. So the rule is that <strong>an SRE or platform team spends at most 50% of its time on toil and ops work</strong>, and the rest goes to engineering that removes future toil. Above 50%, the team turns into a ticket-processing department, and the load keeps growing until people burn out.</p>
<p>A rule like this works only if you measure it. Tag tickets and interrupts as toil, or run a 2-week time survey every quarter. Then rank what you found by <code>frequency × minutes × people</code>, and automate the top 3 each quarter.</p>
<p>Decide in advance what happens when toil goes over 50%: push work back to the service owners, pause the onboarding of new services, or get headcount. Write it down before you need it, as you would with an error-budget policy.</p>
<blockquote>⚠️ Production tip: not all ops work is toil. Debugging a novel incident or writing a postmortem has enduring value. Toil is the <em>same</em> thing again and again.</blockquote>
<p>Toil eats the working day. What about the nights?</p>`,
        he: `<p>בספר של Google SRE יש שם לחלק המדאיג בעבודה הזאת. <strong>Toil</strong> הוא עבודה ידנית, חוזרת, טקטית ושאפשר לאטמט, שאין לה ערך מתמשך ושגדלה לינארית עם השירות. חשוב על שינוי ידני של ה-retention ב-topic של Kafka כל שבוע, על אישור של אותה בקשת IAM, על restart ל-consumer תקוע, או על החלפת certificates ביד.</p>
<p>התכונה האחרונה היא המסוכנת. אם העבודה גדלה עם כל שירות חדש, הצוות יטבע במוקדם או במאוחר. לכן הכלל אומר ש<strong>צוות SRE או platform משקיע לכל היותר 50% מהזמן ב-toil ובעבודת ops</strong>, והשאר הולך להנדסה שמורידה toil עתידי. מעל 50% הצוות הופך למחלקה לטיפול בטיקטים, והעומס ממשיך לגדול עד שאנשים נשחקים.</p>
<p>כלל כזה עובד רק אם מודדים. תייג טיקטים והפרעות כ-toil, או הרץ סקר זמנים של שבועיים כל רבעון. אחר כך דרג את מה שמצאת לפי <code>frequency × minutes × people</code>, ואטמט את 3 הפריטים העליונים בכל רבעון.</p>
<p>החלט מראש מה קורה כשה-toil עובר 50%: מחזירים עבודה לבעלי השירותים, עוצרים onboarding של שירותים חדשים, או מקבלים headcount. כתוב את זה לפני שתצטרך את זה, כמו error-budget policy.</p>
<blockquote>⚠️ טיפ לפרודקשן: לא כל עבודת ops היא toil. לדיבאג של incident חדש או לכתיבת postmortem יש ערך מתמשך. Toil הוא <em>אותו</em> דבר שוב ושוב.</blockquote>
<p>Toil אוכל את יום העבודה. ומה עם הלילות?</p>`
      }
    },
    {
      h: { en: "Is our on-call healthy? Six numbers", he: "ה-on-call שלנו בריא? שישה מספרים" },
      body: {
        en: `<p>If you ask "how do you feel?", tired people often answer "fine". So once a month, track numbers for each rotation. As you read the table, compare the first row with the third, because together they tell you what to fix:</p>
<table><tr><th>Metric</th><th>Healthy target</th><th>Red flag</th></tr>
<tr><td>Pages per 12h shift</td><td>≤ 2 (Google SRE guidance)</td><td>&gt; 5, nobody can do follow-up work</td></tr>
<tr><td>After-hours pages per week</td><td>0-1</td><td>Several nights a week woken up</td></tr>
<tr><td>Actionable pages %</td><td>&gt; 90%</td><td>&lt; 50%, noise trains people to ignore pages</td></tr>
<tr><td>Time to acknowledge (p50)</td><td>&lt; 5 min</td><td>Rising, fatigue signal</td></tr>
<tr><td>Rotation size</td><td>6-8 people (a week on every 6-8 weeks)</td><td>3 people, on-call every third week</td></tr>
<tr><td>Repeat pages (same alert)</td><td>Rare</td><td>Same alert fires weekly with no fix</td></tr></table>
<p>Many pages that are all actionable mean the service itself is sick. Many pages with a low actionable percentage mean the alerts are sick, and that's a cheaper problem. It's also a dangerous one, because noise trains people to ignore pages, including the real one.</p>
<p>Turn the numbers into a habit with a monthly <strong>on-call review</strong>. List every page, tag each one as actionable, noise or duplicate, and give each noisy alert an owner who tunes it or deletes it.</p>
<p>Also compensate people for pages outside working hours, with time off or pay. It's fair, and it's a forcing function: when nights cost money, management starts to care.</p>
<p>These numbers tell you about pages that fired. They say nothing about the alert that will stay silent, or the runbook that no longer works.</p>`,
        he: `<p>אם תשאל "איך אתם מרגישים?", אנשים עייפים יענו הרבה פעמים "בסדר". לכן פעם בחודש עקוב אחרי מספרים לכל רוטציה. כשאתה קורא את הטבלה, השווה בין השורה הראשונה לשלישית, כי יחד הן אומרות מה לתקן:</p>
<table><tr><th>מדד</th><th>יעד בריא</th><th>דגל אדום</th></tr>
<tr><td>Pages per 12h shift</td><td>עד 2 (ההנחיה של Google SRE)</td><td>מעל 5, אף אחד לא מספיק follow-up</td></tr>
<tr><td>Pages מחוץ לשעות העבודה בשבוע</td><td>0-1</td><td>מתעוררים כמה לילות בשבוע</td></tr>
<tr><td>% pages שדורשים פעולה (actionable)</td><td>מעל 90%</td><td>מתחת ל-50%, רעש מלמד אנשים להתעלם מפייג'רים</td></tr>
<tr><td>Time to acknowledge (p50)</td><td>מתחת ל-5 דקות</td><td>עולה, סימן לעייפות</td></tr>
<tr><td>גודל רוטציה</td><td>6-8 אנשים (שבוע on-call כל 6-8 שבועות)</td><td>3 אנשים, on-call כל שבוע שלישי</td></tr>
<tr><td>Pages חוזרים (אותו alert)</td><td>נדיר</td><td>אותו alert קופץ כל שבוע בלי תיקון</td></tr></table>
<p>הרבה pages שכולם דורשים פעולה אומרים שהשירות עצמו חולה. הרבה pages עם אחוז actionable נמוך אומרים שה-alerts חולים, וזו בעיה זולה יותר. היא גם מסוכנת, כי רעש מלמד אנשים להתעלם מפייג'רים, כולל האמיתי.</p>
<p>הפוך את המספרים להרגל עם <strong>on-call review</strong> חודשי. רשום כל page, תייג כל אחד כ-actionable, כ-noise או כ-duplicate, ותן לכל alert רועש owner שמכוונן אותו או מוחק אותו.</p>
<p>בנוסף, פצה אנשים על pages מחוץ לשעות העבודה, בחופש או בכסף. זה הוגן, וזה גם forcing function: כשלילות עולים כסף, ההנהלה מתחילה לשים לב.</p>
<p>המספרים האלה מספרים על pages שקפצו. הם לא אומרים כלום על ה-alert שיישאר שקט, או על ה-runbook שכבר לא עובד.</p>`
      }
    },
    {
      h: { en: "Break it on purpose: runbooks, game days, maturity", he: "לשבור בכוונה: runbooks, game days ורמות בשלות" },
      body: {
        en: `<p>To find those, you have to practise. Start with the text that a tired person will read at 3 AM. A good <strong>runbook</strong> is linked from the alert and opens with "what this alert means and what users feel". Then come diagnosis commands that can be copied and pasted, the mitigation steps with the safe first move (roll back, fail over, scale out), and when to escalate. Test it by giving it to a new team member.</p>
<p>A <strong>game day</strong> rehearses a failure on purpose. Kill a Kafka broker in staging (and later, carefully, in production), block a dependency with a NetworkPolicy, or fail over the database. Measure the time to detect and the time to mitigate, then fix what broke. Usually it's an alert that didn't fire or a runbook that was wrong.</p>
<p>With many services you'll also want to see where each one stands. A simple <strong>operational maturity</strong> ladder is enough:</p>
<ol>
<li><strong>Ad hoc:</strong> no SLOs, the author is the on-call, deploys by hand.</li>
<li><strong>Repeatable:</strong> CI/CD, basic alerts, a rotation exists.</li>
<li><strong>Defined:</strong> SLOs with burn-rate alerts, runbooks, PRR passed.</li>
<li><strong>Measured:</strong> on-call metrics reviewed monthly, toil tracked, postmortem actions closed.</li>
<li><strong>Optimised:</strong> regular game days, automated remediation, error budgets drive the roadmap.</li>
</ol>
<p>As a Staff engineer, publish it as a scorecard for each service, in Backstage scorecards, Cortex, OpsLevel or a plain spreadsheet. Levels that everybody can see move teams more than mandates do.</p>
<p>And the checkout launch on Monday? You don't have to cancel it. Block the payment provider in staging this week, watch what the service does, and write the runbook from what you saw. Remember the rhythm: check before launch, count pages and toil every month, and break things on purpose. Next, read about <a href="#/lesson/rel-chaos-engineering">chaos engineering</a> for running experiments safely, and <a href="#/lesson/staff-large-incidents">large incidents</a> for the day when practice wasn't enough.</p>`,
        he: `<p>כדי למצוא אותם צריך להתאמן. התחל מהטקסט שאדם עייף יקרא ב-3 בלילה. <strong>Runbook</strong> טוב מקושר מה-alert ונפתח ב"מה ה-alert הזה אומר ומה המשתמשים מרגישים". אחר כך באות פקודות אבחון שאפשר להעתיק ולהדביק, צעדי mitigation עם הצעד הראשון הבטוח (rollback, failover או scale out), ומתי להסלים. בדוק אותו: תן אותו לחבר צוות חדש.</p>
<p><strong>Game day</strong> הוא חזרה על כשל, בכוונה. הרוג Kafka broker ב-staging (ואחר כך, בזהירות, גם בפרודקשן), חסום dependency עם NetworkPolicy, או עשה failover ל-database. מדוד כמה זמן לקח לזהות וכמה זמן לקח לעשות mitigation, ותקן את מה שנשבר. בדרך כלל זה alert שלא קפץ או runbook שהיה שגוי.</p>
<p>כשיש הרבה שירותים, תרצה גם לראות איפה כל אחד עומד. מספיק סולם פשוט של <strong>operational maturity</strong>:</p>
<ol>
<li><strong>Ad hoc:</strong> אין SLOs, מי שכתב הוא ה-on-call, עושים deploy ביד.</li>
<li><strong>Repeatable:</strong> יש CI/CD, alerts בסיסיים ורוטציה.</li>
<li><strong>Defined:</strong> יש SLOs עם burn-rate alerts, יש runbooks, והשירות עבר PRR.</li>
<li><strong>Measured:</strong> מדדי on-call נבדקים כל חודש, toil נמדד, ו-action items מ-postmortems נסגרים.</li>
<li><strong>Optimised:</strong> game days קבועים, remediation אוטומטי, ו-error budgets שמכתיבים את ה-roadmap.</li>
</ol>
<p>כ-Staff engineer, פרסם את זה כ-scorecard לכל שירות, ב-Backstage scorecards, ב-Cortex, ב-OpsLevel או בסתם גיליון. רמות שכולם רואים מזיזות צוותים יותר מהוראות מלמעלה.</p>
<p>ומה עם ה-launch של ה-checkout ביום שני? לא חייבים לבטל אותו. חסום השבוע את ספק התשלומים ב-staging, ראה מה השירות עושה, וכתוב את ה-runbook לפי מה שראית. זכור את הקצב: בודקים לפני launch, סופרים pages ו-toil כל חודש, ושוברים דברים בכוונה. המשך מכאן אל <a href="#/lesson/rel-chaos-engineering">chaos engineering</a>, על ניסויים בטוחים, ואל <a href="#/lesson/staff-large-incidents">incidents גדולים</a>, ליום שבו האימונים לא הספיקו.</p>`
      }
    }
  ],
  diagram: "design doc -> build -> PRR gate (SLOs, alerts+runbooks, load test, rollback, deps, backups, owner)\n                        |  pass\n                        v\n                    launch -> monthly on-call review (pages/shift, actionable %, toil %)\n                        ^                                   |\n                        +-------- game days / fixes <-------+",
  handsOn: [
    { cmd: "kubectl get prometheusrules -A -o json | jq -r '.items[].spec.groups[].rules[] | select(.alert) | select(.annotations.runbook_url == null) | .alert'", what: { en: "PRR check: find every alert that has no runbook_url annotation. Each one is a 3 AM page with no instructions.", he: "בדיקת PRR: מוצאים כל alert שאין לו annotation של runbook_url. כל אחד כזה הוא page של 3 בלילה בלי הוראות." } },
    { cmd: "pd incident list --since=2026-10-01 --until=2026-11-01 --services=checkout --statuses=open --statuses=closed --json | jq 'length'", what: { en: "Pull last month's incident/page count for a service (PagerDuty CLI) to compute pages per shift for the on-call review.", he: "מושכים את מספר ה-incidents/pages של החודש שעבר לשירות (PagerDuty CLI) כדי לחשב pages per shift ל-on-call review." } },
    { cmd: "cp docs/templates/prr-checklist.md services/checkout/PRR.md && gh pr create --title \"PRR: checkout v2\" --reviewer sre-leads", what: { en: "Run the PRR as a reviewed PR: the team fills the checklist, SRE leads comment, merge = launch approval.", he: "מריצים את ה-PRR כ-PR עם review: הצוות ממלא את הצ'קליסט, ה-SRE leads מעירים, merge = אישור launch." } },
    { cmd: "kubectl -n kafka delete pod kafka-broker-1 --wait=false   # game day, staging first", what: { en: "Simplest game day: kill one broker and watch — did under-replicated-partitions alert fire? Did producers retry cleanly? Did the runbook match reality?", he: "ה-game day הכי פשוט: להרוג broker אחד ולצפות — האם קפץ alert על under-replicated partitions? האם ה-producers עשו retry נקי? האם ה-runbook תאם את המציאות?" } }
  ],
  mnemonic: {
    en: "\"Checklist before launch, ≤2 pages per shift, ≤50% toil, and break it on purpose before it breaks on its own.\"",
    he: "\"צ'קליסט לפני launch, עד 2 pages למשמרת, עד 50% toil, ותשבור את זה בכוונה לפני שזה יישבר לבד.\""
  },
  pitfalls: [
    { en: "Turning the PRR into a 120-question bureaucratic form. Teams game it or avoid it. Keep 10-15 high-signal items and make the review a conversation.", he: "להפוך את ה-PRR לטופס בירוקרטי של 120 שאלות. צוותים יעקפו או ישחקו אותו. תשאיר 10-15 סעיפים עם signal גבוה ותעשה מה-review שיחה." },
    { en: "Measuring only MTTR and ignoring on-call load. A team can have great MTTR while being woken up four nights a week — and then quit.", he: "למדוד רק MTTR ולהתעלם מעומס ה-on-call. צוות יכול להיות עם MTTR מצוין ובמקביל להתעורר ארבעה לילות בשבוע — ואז להתפטר." },
    { en: "Writing runbooks once and never testing them. Commands rot with every refactor; game days are how you find out.", he: "לכתוב runbooks פעם אחת ולא לבדוק אותם אף פעם. פקודות נרקבות עם כל refactor; game days זו הדרך לגלות." }
  ],
  interview: [
    {
      q: { en: "What would you put in a production readiness review for a new tier-1 service?", he: "מה היית שם ב-production readiness review לשירות tier-1 חדש?" },
      a: { en: "SLOs with burn-rate alerts that link to runbooks; golden-signal dashboards and tracing; a load test at 2× peak; automated deploy with canary and a recently tested rollback; a dependency list with timeouts, retries and degradation behaviour; backups with a tested restore and stated RPO/RTO; least-privilege IAM and secrets management; and a named owning team with a 6+ person rotation. I'd run it as a conversation centred on failure scenarios, not a form.", he: "SLOs עם burn-rate alerts שמקושרים ל-runbooks; דשבורדים של golden signals ו-tracing; load test על פי 2 מה-peak; deploy אוטומטי עם canary ו-rollback שנבדק לאחרונה; רשימת תלויות עם timeouts, retries והתנהגות degradation; backups עם restore שנבדק ו-RPO/RTO מוגדרים; IAM עם least privilege וניהול secrets; וצוות בעלים עם שם ורוטציה של 6+ אנשים. הייתי מריץ את זה כשיחה סביב תרחישי כשל, לא כטופס." }
    },
    {
      q: { en: "Your platform team says they're drowning. How do you diagnose and fix it?", he: "צוות ה-platform שלך אומר שהם טובעים. איך מאבחנים ומתקנים?" },
      a: { en: "Measure first: a two-week interrupt log tagged by type, plus on-call metrics — pages per shift, after-hours pages, actionable %. If toil is above 50%, rank items by frequency × time and automate the top three (self-service IAM, cert rotation via cert-manager, auto-remediation of stuck consumers). Delete or tune noisy alerts in a monthly review. Then apply a policy: pause onboarding or hand work back to service owners until toil drops — agreed with management in writing.", he: "קודם מודדים: interrupt log של שבועיים מתויג לפי סוג, ועוד מדדי on-call — pages per shift, pages מחוץ לשעות, % actionable. אם toil מעל 50%, מדרגים לפי frequency × time ומאטמטים את ה-3 העליונים (IAM בשירות עצמי, סיבוב certs עם cert-manager, auto-remediation ל-consumers תקועים). מוחקים או מכווננים alerts רועשים ב-review חודשי. ואז מפעילים policy: עוצרים onboarding או מחזירים עבודה לבעלי השירותים עד שה-toil יורד — מוסכם בכתב עם ההנהלה." }
    }
  ],
  quiz: [
    {
      q: { en: "Which of these is toil?", he: "מה מהבאים הוא toil?" },
      options: [
        { en: "Writing a postmortem for a novel outage", he: "לכתוב postmortem ל-outage חדש" },
        { en: "Manually restarting the same stuck consumer every few days", he: "לעשות restart ידני לאותו consumer תקוע כל כמה ימים" },
        { en: "Designing a new autoscaling policy", he: "לתכנן autoscaling policy חדשה" },
        { en: "Running a game day", he: "להריץ game day" }
      ],
      answer: 1,
      explain: { en: "Manual, repetitive, automatable, no lasting value, and it scales with the number of consumers — textbook toil.", he: "ידני, חוזר, ניתן לאוטומציה, בלי ערך מתמשך, וגדל עם מספר ה-consumers — toil קלאסי." }
    },
    {
      q: { en: "A rotation averages 7 pages per 12h shift, 40% actionable. First move?", he: "רוטציה עם ממוצע של 7 pages למשמרת של 12 שעות, 40% actionable. מה הצעד הראשון?" },
      options: [
        { en: "Hire more on-call engineers", he: "לגייס עוד מהנדסי on-call" },
        { en: "Review every alert: delete or tune the noisy 60%, add runbooks to the rest", he: "לעבור על כל alert: למחוק או לכוונן את ה-60% הרועשים, להוסיף runbooks לשאר" },
        { en: "Lower the SLO", he: "להוריד את ה-SLO" },
        { en: "Move the rotation to follow-the-sun", he: "להעביר את הרוטציה ל-follow-the-sun" }
      ],
      answer: 1,
      explain: { en: "Most of the load is noise. Fixing alert quality cuts pages by more than half without adding people.", he: "רוב העומס הוא רעש. תיקון איכות ה-alerts מוריד pages ביותר מחצי בלי להוסיף אנשים." }
    },
    {
      q: { en: "What is the Google SRE cap on time spent on ops/toil?", he: "מה התקרה של Google SRE לזמן על ops/toil?" },
      options: [
        { en: "10%", he: "10%" },
        { en: "25%", he: "25%" },
        { en: "50%", he: "50%" },
        { en: "80%", he: "80%" }
      ],
      answer: 2,
      explain: { en: "At most 50% ops work; the remaining time must go to engineering that reduces future toil.", he: "לכל היותר 50% עבודת ops; שאר הזמן חייב ללכת להנדסה שמקטינה toil עתידי." }
    }
  ],
  related: ["rel-error-budgets", "obs-alerting", "rel-chaos-engineering", "rel-incident-management"]
});

// ---------------------------------------------------------------------------
// 23. Large incidents: command at scale, comms, postmortems that change things
// ---------------------------------------------------------------------------
window.INFRA.lessons.push({
  id: "staff-large-incidents",
  track: "staff",
  order: 23,
  icon: "🚨",
  level: 3,
  minutes: 16,
  title: {
    en: "Large Incidents: Command at Scale & Postmortems That Change Things",
    he: "Incidents גדולים: פיקוד בסקייל ו-Postmortems שבאמת משנים משהו"
  },
  tldr: {
    en: "In a multi-team outage the bottleneck is coordination, not debugging: declare a SEV early, split roles (IC, ops lead, comms lead, scribe), communicate on a fixed cadence, mitigate before you diagnose, and afterwards run a blameless postmortem whose action items have owners, due dates and someone who chases them.",
    he: "ב-outage שחוצה כמה צוותים צוואר הבקבוק הוא תיאום, לא debug: מכריזים SEV מוקדם, מפצלים תפקידים (IC, ops lead, comms lead, scribe), מתקשרים בקצב קבוע, עושים mitigation לפני אבחון, ואחר כך מריצים blameless postmortem שה-action items שלו עם owner, תאריך יעד ומישהו שרודף אחריהם."
  },
  intro: {
    en: `<p>You join the video call and count 35 people. Three teams are reading the same logs, customers haven't had an update for 50 minutes, and somebody asks for the third time whether anyone has rolled back yesterday's change. Every person on the call is good at their job, and checkout is still down.</p>
<p>In an outage of this size debugging is rarely the slow part. Coordination is. In this lesson we'll organise that call: how to say how bad things are, who does what, what to tell customers and executives, and how to make sure that the same outage doesn't come back next quarter.</p>`,
    he: `<p>אתה מצטרף לשיחת הווידאו וסופר 35 אנשים. שלושה צוותים קוראים את אותם לוגים, הלקוחות לא קיבלו עדכון כבר 50 דקות, ומישהו שואל בפעם השלישית אם מישהו עשה rollback לשינוי של אתמול. כל אחד בשיחה טוב בעבודה שלו, וה-checkout עדיין למטה.</p>
<p>ב-outage בגודל כזה, הדיבאג הוא כמעט אף פעם לא החלק האיטי. התיאום הוא החלק האיטי. בשיעור הזה נארגן את השיחה הזאת: איך אומרים כמה המצב רע, מי עושה מה, מה מספרים ללקוחות ולהנהלה, ואיך מוודאים שאותו outage לא חוזר ברבעון הבא.</p>`
  },
  analogy: {
    en: "A big fire: the incident commander doesn't hold a hose. They stand back, see the whole building, assign crews to floors, tell the press what's happening every 30 minutes, and someone writes everything down. When the IC grabs a hose, nobody is watching the building — and that's when the second floor collapses unnoticed.",
    he: "שריפה גדולה: מפקד האירוע לא מחזיק זרנוק. הוא עומד מאחור, רואה את כל הבניין, משבץ צוותים לקומות, מעדכן את התקשורת כל 30 דקות, ומישהו כותב הכל. כשהמפקד תופס זרנוק, אף אחד לא מסתכל על הבניין — ובדיוק אז הקומה השנייה קורסת בלי שאף אחד שם לב."
  },
  sections: [
    {
      h: { en: "How bad is it? SEV levels as a shared language", he: "כמה זה רע? רמות SEV כשפה משותפת" },
      body: {
        en: `<p>The first thing a big incident needs is one word that tells everybody how serious it is. That's the severity, or <strong>SEV</strong>. Define the levels in advance, and base them on <em>user impact</em>, not on how scary the graph looks. Notice in the example below that the level also decides who gets woken up:</p>
<table><tr><th>SEV</th><th>Definition (example)</th><th>Response</th></tr>
<tr><td>SEV1</td><td>Core flow down for many customers (checkout, login, API &gt; 5% errors), data loss, security breach</td><td>Page IC + all relevant on-calls now, status page within 15 min, exec notified, 24/7 until mitigated</td></tr>
<tr><td>SEV2</td><td>Significant degradation or a major feature down; workaround exists</td><td>Page owning team + IC, status page if customer-visible, business hours escalation</td></tr>
<tr><td>SEV3</td><td>Minor impact, single customer, internal tooling</td><td>Owning team handles during working hours</td></tr>
<tr><td>SEV4</td><td>No impact yet; near miss</td><td>Ticket, maybe a lightweight review</td></tr></table>
<p>With such a table, nobody has to argue at 2 AM about whether to call the exec or open the status page. The word SEV1 already answers it.</p>
<p>Two rules matter more than the exact definitions. <strong>Declare early and downgrade later:</strong> a false SEV1 costs an hour of attention, and a late SEV1 costs customers. And <strong>anyone can declare</strong>. The junior engineer who sees 30% errors on checkout must not need permission.</p>
<p>So somebody declared a SEV1, and 35 people arrived. Who does what?</p>`,
        he: `<p>הדבר הראשון ש-incident גדול צריך הוא מילה אחת שאומרת לכולם כמה זה רציני. זאת רמת החומרה, או <strong>SEV</strong>. הגדר את הרמות מראש, לפי <em>impact על המשתמשים</em> ולא לפי כמה הגרף נראה מפחיד. שים לב בדוגמה שהרמה קובעת גם את מי מעירים:</p>
<table><tr><th>SEV</th><th>הגדרה (דוגמה)</th><th>תגובה</th></tr>
<tr><td>SEV1</td><td>Flow מרכזי למטה להרבה לקוחות (checkout, login, API מעל 5% שגיאות), איבוד דאטה, פריצת אבטחה</td><td>Page ל-IC ולכל ה-on-calls הרלוונטיים עכשיו, status page תוך 15 דקות, עדכון הנהלה, 24/7 עד mitigation</td></tr>
<tr><td>SEV2</td><td>Degradation משמעותי או פיצ'ר מרכזי למטה; יש workaround</td><td>Page לצוות הבעלים + IC, status page אם הלקוחות רואים, escalation בשעות העבודה</td></tr>
<tr><td>SEV3</td><td>Impact קטן, לקוח בודד, tooling פנימי</td><td>הצוות הבעלים מטפל בשעות העבודה</td></tr>
<tr><td>SEV4</td><td>אין impact עדיין; near miss</td><td>טיקט, אולי review קליל</td></tr></table>
<p>עם טבלה כזאת, אף אחד לא צריך להתווכח ב-2 בלילה אם להתקשר להנהלה או לפתוח status page. המילה SEV1 כבר עונה על זה.</p>
<p>שני כללים חשובים יותר מההגדרות המדויקות. <strong>מכריזים מוקדם ומורידים אחר כך:</strong> SEV1 מיותר עולה שעה של תשומת לב, ו-SEV1 מאוחר עולה לקוחות. ו<strong>כל אחד יכול להכריז</strong>. מהנדס ג'וניור שרואה 30% שגיאות ב-checkout לא צריך לבקש רשות.</p>
<p>אז מישהו הכריז SEV1, ו-35 אנשים הגיעו. מי עושה מה?</p>`
      }
    },
    {
      h: { en: "One commander, and nobody does two jobs", he: "מפקד אחד, ואף אחד לא עושה שני תפקידים" },
      body: {
        en: `<p>Firefighters solved this problem long ago with the Incident Command System, and Google, PagerDuty and others adapted it for software. The idea is to split the incident into roles, so that each person has one job:</p>
<ul>
<li><strong>Incident Commander (IC):</strong> owns the incident, not the fix. Sets priorities ("mitigate first: roll back the Kafka client upgrade"), assigns work, decides, and keeps things moving. Does <em>not</em> type commands. At Staff level you'll often be the IC for cross-team SEV1s.</li>
<li><strong>Operations lead:</strong> coordinates the people with their hands on the system. With many teams, there's one ops lead per workstream (e.g. "database", "Kafka", "edge").</li>
<li><strong>Communications lead:</strong> updates the status page, customer support and the executives on a fixed cadence. For a SEV1 that means every 30 min, even if the update is "no change".</li>
<li><strong>Scribe:</strong> writes the timeline in the incident channel or doc: what was seen, what was tried, which decisions were made and when. It becomes the backbone of the postmortem.</li>
<li><strong>Subject-matter experts:</strong> the ops lead brings them in, and releases them when they're no longer needed. Don't keep 40 people on a bridge.</li>
</ul>
<p>The roles need a place to work in. Open one Slack channel per incident (<code>#inc-2026-11-03-checkout</code>) and one video bridge, and pin a "current status" message. When the IC changes, say it out loud: "I am handing IC to @maya at 02:10". If the incident runs longer than ~4 hours, plan shifts.</p>
<blockquote>💡 Real world: the most common failure in big incidents is not a wrong hypothesis. It's three teams investigating the same thing while nobody owns the rollback. Explicit assignments fix this: "@dana: roll back payment-gateway. @lior: check MSK broker metrics. Report back in 10 minutes".</blockquote>
<p>Inside the call there's now order. Outside it, customers and executives still see only silence.</p>`,
        he: `<p>כבאים פתרו את הבעיה הזאת מזמן עם ה-Incident Command System, ו-Google, PagerDuty ואחרים התאימו אותו לתוכנה. הרעיון הוא לפצל את ה-incident לתפקידים, כך שלכל אדם יש עבודה אחת:</p>
<ul>
<li><strong>Incident Commander (IC):</strong> הבעלים של ה-incident, לא של התיקון. קובע עדיפויות ("קודם mitigation: תעשו rollback לשדרוג של ה-Kafka client"), מחלק עבודה, מחליט ומקדם את העניינים. <em>לא</em> מקליד פקודות. ברמת Staff תהיה הרבה פעמים ה-IC ב-SEV1 שחוצה צוותים.</li>
<li><strong>Operations lead:</strong> מתאם את האנשים שעובדים על המערכת בידיים. כשיש הרבה צוותים, יש ops lead אחד לכל workstream (למשל "database", "Kafka", "edge").</li>
<li><strong>Communications lead:</strong> מעדכן את ה-status page, את התמיכה ואת ההנהלה בקצב קבוע. ב-SEV1 זה אומר כל 30 דקות, גם אם העדכון הוא "אין שינוי".</li>
<li><strong>Scribe:</strong> כותב את ה-timeline בערוץ או במסמך של ה-incident: מה ראינו, מה ניסינו, אילו החלטות התקבלו ומתי. זה הופך לשלד של ה-postmortem.</li>
<li><strong>Subject-matter experts:</strong> ה-ops lead מביא אותם, ומשחרר אותם כשכבר לא צריך. לא מחזיקים 40 איש על ה-bridge.</li>
</ul>
<p>התפקידים צריכים מקום לעבוד בו. פתח ערוץ Slack אחד לכל incident (<code>#inc-2026-11-03-checkout</code>) ו-bridge וידאו אחד, ונעץ הודעת "current status". כשה-IC מתחלף, אומרים את זה בקול: "אני מעביר את ה-IC ל-@maya בשעה 02:10". אם זה נמשך יותר מ-4 שעות בערך, מתכננים משמרות.</p>
<blockquote>💡 מהשטח: הכשל הכי נפוץ ב-incidents גדולים הוא לא השערה שגויה. הוא שלושה צוותים שחוקרים את אותו דבר בזמן שאף אחד לא אחראי על ה-rollback. חלוקת עבודה מפורשת פותרת את זה: "@dana: ה-rollback של payment-gateway עליך. @lior: ה-metrics של ה-MSK brokers עליך. עדכון בעוד 10 דקות".</blockquote>
<p>בתוך השיחה כבר יש סדר. מחוץ לה, הלקוחות וההנהלה עדיין רואים רק שקט.</p>`
      }
    },
    {
      h: { en: "What do we tell customers, and what do we tell the VP?", he: "מה אומרים ללקוחות, ומה אומרים ל-VP?" },
      body: {
        en: `<p>For customers, every status page update answers the same four questions: <strong>what's affected, since when, what we're doing, and when the next update is</strong>. Leave out guesses about the root cause and internal names. Here are three updates from one incident. Look for the four answers in the first one:</p>
<pre>[Investigating] 14:07 UTC — Some customers are seeing failed payments
in EU checkout. We have identified elevated errors and are working on
mitigation. Next update by 14:40 UTC.

[Monitoring] 14:52 UTC — We rolled back a recent change and payment
success rates have returned to normal. We are monitoring.

[Resolved] 15:30 UTC — From 13:41 to 14:49 UTC, ~8% of EU payments
failed. Affected payments were not charged. A full report will follow.</pre>
<p>The first update admits that something is wrong and promises a time, 14:40, without promising a fix. The last one gives the full picture in numbers, and answers the question customers care about most, whether they were charged.</p>
<p>Executives need a different message, in the BLUF style (bottom line up front). Start with the impact in business terms: % of orders, $/hour, which customers. Then give the current state and how confident you are in the ETA. End with what you need from them, e.g. "approve failover to us-east-1, cost ~$20k". Execs hate silence more than bad news.</p>
<p>The incident is resolved and everyone goes to sleep. If the work ends here, it will happen again.</p>`,
        he: `<p>ללקוחות, כל עדכון ב-status page עונה על אותן ארבע שאלות: <strong>מה מושפע, ממתי, מה אנחנו עושים, ומתי העדכון הבא</strong>. בלי ניחושים על ה-root cause ובלי שמות פנימיים. הנה שלושה עדכונים מ-incident אחד. חפש את ארבע התשובות בראשון:</p>
<pre>[Investigating] 14:07 UTC — Some customers are seeing failed payments
in EU checkout. We have identified elevated errors and are working on
mitigation. Next update by 14:40 UTC.

[Monitoring] 14:52 UTC — We rolled back a recent change and payment
success rates have returned to normal. We are monitoring.

[Resolved] 15:30 UTC — From 13:41 to 14:49 UTC, ~8% of EU payments
failed. Affected payments were not charged. A full report will follow.</pre>
<p>העדכון הראשון מודה שמשהו לא תקין ומתחייב לשעה, 14:40, בלי להתחייב לתיקון. האחרון נותן את התמונה המלאה במספרים, ועונה על השאלה הכי חשובה ללקוחות: האם חייבו אותם.</p>
<p>ההנהלה צריכה הודעה אחרת, בסגנון BLUF (ראשי תיבות של bottom line up front, השורה התחתונה קודם). התחל ב-impact במונחים עסקיים: כמה אחוזים מההזמנות, כמה דולרים לשעה, אילו לקוחות. אחר כך המצב הנוכחי, וכמה אתה בטוח ב-ETA. סיים במה שאתה צריך מהם, למשל "אשרו failover ל-us-east-1, בעלות של כ-$20k". הנהלה שונאת שקט יותר מחדשות רעות.</p>
<p>ה-incident נפתר וכולם הולכים לישון. אם העבודה נגמרת כאן, זה יקרה שוב.</p>`
      }
    },
    {
      h: { en: "Postmortems that actually change things", he: "Postmortems שבאמת משנים משהו" },
      body: {
        en: `<p>What prevents the next one is a <strong>blameless postmortem</strong>. Blameless means that we assume people acted reasonably given what they knew, and ask <em>why the system allowed it</em>. "Dana ran the wrong command" becomes "Why did a production-wide command have no confirmation and no dry-run? Why did the same CLI target staging and prod by default?" There's a practical reason for this. Blame makes people hide information, and hidden information means repeat incidents.</p>
<p>A useful postmortem has four parts:</p>
<ul>
<li>A factual <strong>timeline</strong>, taken from the scribe, with the times of detection, escalation and mitigation.</li>
<li><strong>Contributing factors</strong>, in the plural, because complex systems rarely have one root cause. Ask also "why did detection take 25 minutes?", not only what the trigger was.</li>
<li><strong>What went well</strong>, so that you keep doing it.</li>
<li><strong>Few, strong action items</strong>: 3-7, each with an owner, a due date, a ticket and a type (prevent / detect / mitigate). Prefer fixes to the system ("CI blocks deploys during freeze") over "be more careful" or "add training".</li>
</ul>
<p>Most organisations write this document and fail at the next step, the <strong>follow-through</strong>. Here a Staff engineer can help. Put all action items in one query or dashboard, go over the late ones in a weekly reliability meeting, and report the closure rate to leadership (target: &gt; 80% of P1 items closed within 30 days). Make it a policy that SEV1 actions come before feature work.</p>
<p>Then help the <strong>whole organisation learn</strong>. Once a month, present one interesting postmortem to all of engineering. Tag every postmortem by contributing factor (config change, dependency, capacity, expired cert) and look for clusters each quarter. A sentence like "40% of our SEV2s in H1 were config changes without canary" is no longer a fact about incidents. It's an input for your strategy.</p>
<p>Now return to the call with 35 people. Ask who the IC is. If nobody answers, say "I'm taking IC", name a comms lead and a scribe, give one person the rollback, and let the rest go. That's the whole lesson in one minute: command, mitigate, update, and later fix the system. To prepare before the next one, read about <a href="#/lesson/staff-production-readiness">production readiness</a>. To get those action items done by teams that don't report to you, read about <a href="#/lesson/staff-influence">leading without authority</a>.</p>`,
        he: `<p>מה שמונע את הפעם הבאה הוא <strong>blameless postmortem</strong>. Blameless אומר שאנחנו מניחים שאנשים פעלו באופן סביר לפי מה שידעו, ושואלים <em>למה המערכת אפשרה את זה</em>. "דנה הריצה פקודה לא נכונה" הופך ל"למה פקודה שמשפיעה על כל הפרודקשן לא דרשה אישור ולא היה לה dry-run? למה אותו CLI פונה כברירת מחדל גם ל-staging וגם ל-prod?". יש לזה סיבה מעשית. האשמה גורמת לאנשים להסתיר מידע, ומידע מוסתר אומר incidents חוזרים.</p>
<p>ב-postmortem מועיל יש ארבעה חלקים:</p>
<ul>
<li><strong>Timeline</strong> עובדתי, מה-scribe, עם הזמנים של detection, escalation ו-mitigation.</li>
<li><strong>Contributing factors</strong>, ברבים, כי במערכות מורכבות כמעט אף פעם אין root cause אחד. שאל גם "למה ה-detection לקח 25 דקות?", ולא רק מה היה הטריגר.</li>
<li><strong>מה עבד טוב</strong>, כדי להמשיך לעשות את זה.</li>
<li><strong>מעט action items, חזקים</strong>: בין 3 ל-7, לכל אחד owner, תאריך יעד, טיקט וסוג (prevent, detect או mitigate). העדף תיקונים למערכת ("CI חוסם deploys בזמן freeze") על פני "להיות יותר זהירים" או "להוסיף הדרכה".</li>
</ul>
<p>רוב הארגונים כותבים את המסמך הזה ונכשלים בשלב הבא, ה-<strong>follow-through</strong>. כאן Staff engineer יכול לעזור. רכז את כל ה-action items בשאילתה או בדשבורד אחד, עבור על אלה שמאחרים בפגישת reliability שבועית, ודווח להנהלה על אחוז הסגירה (יעד: מעל 80% מפריטי P1 נסגרים תוך 30 יום). קבע policy שלפיה actions של SEV1 באים לפני פיצ'רים.</p>
<p>אחר כך עזור ל<strong>ארגון כולו ללמוד</strong>. פעם בחודש, הצג postmortem מעניין אחד לכל ה-engineering. תייג כל postmortem לפי contributing factor (שינוי config, dependency, capacity, cert שפג) וחפש אשכולות בכל רבעון. משפט כמו "40% מה-SEV2 שלנו ב-H1 היו שינויי config בלי canary" הוא כבר לא עובדה על incidents. הוא קלט לאסטרטגיה שלך.</p>
<p>עכשיו חזור לשיחה עם 35 האנשים. שאל מי ה-IC. אם אף אחד לא עונה, אמור "אני לוקח IC", מנה comms lead ו-scribe, תן לאדם אחד את ה-rollback, ושחרר את השאר. זה כל השיעור בדקה אחת: לפקד, לעשות mitigation, לעדכן, ואחר כך לתקן את המערכת. כדי להתכונן לפעם הבאה, קרא על <a href="#/lesson/staff-production-readiness">production readiness</a>. כדי שה-action items ייעשו גם אצל צוותים שלא כפופים אליך, קרא על <a href="#/lesson/staff-influence">להוביל בלי סמכות</a>.</p>`
      }
    }
  ],
  diagram: "detect -> declare SEV (anyone) -> IC assigned\n   IC --+-- ops lead(s) --> SMEs per workstream (DB / Kafka / edge)\n        +-- comms lead --> status page (every 30m) + exec BLUF\n        +-- scribe --> timeline\n mitigate (rollback/failover) -> resolve -> postmortem (blameless)\n   -> 3-7 action items (owner+date) -> weekly follow-up -> monthly org review",
  handsOn: [
    { cmd: "gh issue list --label postmortem-action --state open --search \"created:<2026-10-13\" --json number,title,assignees", what: { en: "Find postmortem action items open for more than 30 days — the list you bring to the weekly reliability review.", he: "מוצאים action items מ-postmortems שפתוחים יותר מ-30 יום — הרשימה שמביאים ל-reliability review השבועי." } },
    { cmd: "cp docs/templates/postmortem.md postmortems/2026-11-03-eu-checkout-sev1.md", what: { en: "Start the postmortem from a standard template (summary, impact, timeline, contributing factors, what went well, action items) within 48 hours while memory is fresh.", he: "מתחילים את ה-postmortem מתבנית סטנדרטית (סיכום, impact, timeline, contributing factors, מה עבד טוב, action items) תוך 48 שעות, כשהזיכרון עוד טרי." } },
    { cmd: "kubectl rollout undo deployment/payment-gateway -n payments && kubectl rollout status deployment/payment-gateway -n payments", what: { en: "The IC's favourite instruction: mitigate first. Roll back the suspect change, confirm it's healthy, and only then dig into root cause.", he: "ההוראה האהובה על ה-IC: mitigation קודם. Rollback לשינוי החשוד, מוודאים שהוא בריא, ורק אז חופרים ב-root cause." } }
  ],
  mnemonic: {
    en: "\"IC commands, doesn't type. Mitigate, then diagnose. Update every 30 minutes. Fix systems, not people. Chase the action items.\"",
    he: "\"ה-IC מפקד, לא מקליד. קודם mitigation, אחר כך אבחון. עדכון כל 30 דקות. מתקנים מערכות, לא אנשים. רודפים אחרי ה-action items.\""
  },
  pitfalls: [
    { en: "The most senior engineer becomes IC and also debugs. Nobody coordinates, comms stop, and parallel work collides. Split the roles even if it feels slower.", he: "המהנדס הכי בכיר הופך ל-IC וגם עושה debug. אף אחד לא מתאם, התקשורת נעצרת, ועבודה מקבילה מתנגשת. מפצלים תפקידים גם אם זה מרגיש איטי יותר." },
    { en: "Hunting root cause while customers are still down. If a rollback or failover is likely to help, do it first; the evidence (logs, heap dumps) can usually be captured in parallel.", he: "לחפש root cause כשהלקוחות עדיין למטה. אם rollback או failover כנראה יעזרו, עושים אותם קודם; את הראיות (לוגים, heap dumps) בדרך כלל אפשר לאסוף במקביל." },
    { en: "Postmortems with 25 action items. None get done. Prioritise to 3-7 high-leverage items and track them like product work.", he: "Postmortems עם 25 action items. אף אחד מהם לא נעשה. מתעדפים ל-3-7 פריטים עם leverage גבוה ועוקבים אחריהם כמו אחרי עבודת מוצר." },
    { en: "'Human error' as the root cause. It ends the investigation exactly where it should start: why did the system make the error easy and its impact large?", he: "'Human error' כ-root cause. זה סוגר את החקירה בדיוק איפה שהיא צריכה להתחיל: למה המערכת הפכה את הטעות לקלה ואת ה-impact לגדול?" }
  ],
  interview: [
    {
      q: { en: "You join a SEV1 bridge with 35 people, three teams debugging in parallel and no status page update for 50 minutes. What do you do?", he: "אתה מצטרף ל-bridge של SEV1 עם 35 איש, שלושה צוותים עושים debug במקביל ואין עדכון status page כבר 50 דקות. מה אתה עושה?" },
      a: { en: "Ask who the IC is; if nobody, take IC explicitly and announce it. Get a 2-minute summary, name a comms lead to update the status page immediately and then every 30 minutes, and a scribe. Split work into workstreams with one ops lead each, release people who aren't needed, and push for the fastest mitigation available (rollback of the last change, failover) while diagnosis continues. Set a 10-minute check-in rhythm.", he: "שואל מי ה-IC; אם אין, לוקח IC במפורש ומכריז על זה. מבקש סיכום של 2 דקות, ממנה comms lead שיעדכן את ה-status page מיד ואחר כך כל 30 דקות, וממנה scribe. מפצל את העבודה ל-workstreams עם ops lead לכל אחד, משחרר אנשים שלא נחוצים, ודוחף ל-mitigation הכי מהיר שיש (rollback לשינוי האחרון, failover) בזמן שהאבחון ממשיך. קובע קצב check-in של 10 דקות." }
    },
    {
      q: { en: "How do you make sure postmortems lead to real change across the org?", he: "איך אתה מוודא ש-postmortems מובילים לשינוי אמיתי בארגון?" },
      a: { en: "Few, system-level action items with owners and dates, tracked in one place; weekly review of overdue items; closure rate reported to leadership; SEV1 actions prioritised over features by policy. Then aggregate: tag contributing factors and look for patterns quarterly — if config changes cause 40% of incidents, the fix is an org-wide investment like progressive config delivery, which I'd turn into a design doc and roadmap item.", he: "מעט action items ברמת המערכת עם owners ותאריכים, במקום אחד; review שבועי של מה שבאיחור; אחוז סגירה שמדווח להנהלה; actions של SEV1 מקבלים עדיפות על פיצ'רים לפי policy. ואז אגרגציה: מתייגים contributing factors ומחפשים דפוסים כל רבעון — אם שינויי config גורמים ל-40% מה-incidents, התיקון הוא השקעה ארגונית כמו progressive config delivery, שאותה הייתי הופך ל-design doc ולפריט ב-roadmap." }
    }
  ],
  quiz: [
    {
      q: { en: "What is the Incident Commander's main job?", he: "מה התפקיד העיקרי של ה-Incident Commander?" },
      options: [
        { en: "Find the root cause personally", he: "למצוא את ה-root cause בעצמו" },
        { en: "Coordinate: set priorities, assign work, make decisions, keep comms flowing", he: "לתאם: לקבוע עדיפויות, לשבץ עבודה, לקבל החלטות, לשמור על זרימת תקשורת" },
        { en: "Write the status page", he: "לכתוב את ה-status page" },
        { en: "Assign blame", he: "למצוא אשמים" }
      ],
      answer: 1,
      explain: { en: "The IC owns the incident, not the fix. Hands-on debugging belongs to ops lead and SMEs; comms belong to the comms lead.", he: "ה-IC הוא הבעלים של ה-incident, לא של התיקון. Debug hands-on שייך ל-ops lead ול-SMEs; תקשורת שייכת ל-comms lead." }
    },
    {
      q: { en: "Which action item is strongest?", he: "איזה action item הכי חזק?" },
      options: [
        { en: "Engineers should be more careful with kubectl", he: "המהנדסים צריכים להיות יותר זהירים עם kubectl" },
        { en: "Add a training session on Kafka", he: "להוסיף הדרכה על Kafka" },
        { en: "Admission policy blocks deleting namespaces labelled tier=1; owner @lior; due Dec 1", he: "Admission policy שחוסמת מחיקת namespaces עם label tier=1; owner @lior; עד 1 בדצמבר" },
        { en: "Investigate further", he: "לחקור עוד" }
      ],
      answer: 2,
      explain: { en: "It's a system fix that prevents recurrence regardless of who's at the keyboard, with an owner and a date.", he: "זה תיקון מערכתי שמונע הישנות בלי קשר למי שליד המקלדת, עם owner ותאריך." }
    },
    {
      q: { en: "A junior engineer sees 25% checkout errors but isn't sure it's 'bad enough'. What should your process say?", he: "מהנדס ג'וניור רואה 25% שגיאות ב-checkout אבל לא בטוח שזה 'מספיק רע'. מה התהליך שלך צריך להגיד?" },
      options: [
        { en: "Wait 30 minutes to be sure", he: "לחכות 30 דקות כדי להיות בטוח" },
        { en: "Ask their manager for permission", he: "לבקש רשות מהמנהל" },
        { en: "Declare a SEV now; it can be downgraded later", he: "להכריז SEV עכשיו; אפשר להוריד אחר כך" },
        { en: "Post in a random channel", he: "לכתוב באיזה ערוץ כלשהו" }
      ],
      answer: 2,
      explain: { en: "Declare early, downgrade later. Anyone can declare; the cost of a false alarm is far lower than a late response.", he: "מכריזים מוקדם, מורידים אחר כך. כל אחד יכול להכריז; המחיר של אזעקת שווא נמוך בהרבה מתגובה מאוחרת." }
    }
  ],
  related: ["rel-incident-management", "staff-production-readiness", "rel-error-budgets", "staff-influence"]
});

// ---------------------------------------------------------------------------
// 24. Migrations at scale
// ---------------------------------------------------------------------------
window.INFRA.lessons.push({
  id: "staff-migrations-at-scale",
  track: "staff",
  order: 24,
  icon: "🚚",
  level: 3,
  minutes: 16,
  title: {
    en: "Migrations at Scale: Moving 200 Services Without Stopping the Company",
    he: "מיגרציות בסקייל: להעביר 200 שירותים בלי לעצור את החברה"
  },
  tldr: {
    en: "Big migrations fail on the long tail, not the first service: strangle the old system incrementally, dual-run with a fast rollback, automate the change (codemods, bots, PRs you open for teams), make the new path cheaper than the old (carrots before sticks), publish progress as a burndown, and set a deprecation date you actually enforce.",
    he: "מיגרציות גדולות נכשלות ב-long tail, לא בשירות הראשון: חונקים את המערכת הישנה בהדרגה, מריצים במקביל עם rollback מהיר, מאטמטים את השינוי (codemods, בוטים, PRs שאתה פותח לצוותים), הופכים את הדרך החדשה לזולה מהישנה (קודם גזר, אחר כך מקל), מפרסמים התקדמות כ-burndown, וקובעים תאריך deprecation שבאמת אוכפים."
  },
  intro: {
    en: `<p>The first service moved to EKS in one afternoon, and the demo got applause. A year and a half later 85% of the services have moved, the old cluster is still running, and two people are still on call for it. Nobody can say who owns the batch job that keeps it alive.</p>
<p>Migrations rarely fail on the first service. They fail on the last thirty. In this lesson we'll plan a move of about 200 services so that it reaches the end: how to move in small steps that can be undone, how to know what's left, how to get teams to come along, and how to deal with the long tail.</p>`,
    he: `<p>השירות הראשון עבר ל-EKS בצהריים אחד, והדמו קיבל מחיאות כפיים. שנה וחצי אחר כך 85% מהשירותים עברו, ה-cluster הישן עדיין רץ, ושני אנשים עדיין on-call עליו. אף אחד לא יודע להגיד של מי ה-batch job שמחזיק אותו בחיים.</p>
<p>מיגרציות נכשלות לעתים רחוקות בשירות הראשון. הן נכשלות בשלושים האחרונים. בשיעור הזה נתכנן מעבר של כ-200 שירותים כך שיגיע עד הסוף: איך זזים בצעדים קטנים שאפשר לבטל, איך יודעים מה נשאר, איך גורמים לצוותים להצטרף, ומה עושים עם ה-long tail.</p>`
  },
  analogy: {
    en: "A strangler fig tree grows around an old tree, branch by branch, until one day the old trunk has rotted away and the fig stands on its own. Nobody chopped the old tree down in one go — and the forest never noticed a gap. Migrating 200 services is the same: wrap, redirect, grow, and only at the very end remove what's left inside.",
    he: "עץ התאנה החונקת (strangler fig) גדל סביב עץ ישן, ענף אחרי ענף, עד שיום אחד הגזע הישן נרקב והתאנה עומדת לבד. אף אחד לא כרת את העץ הישן במכה אחת — והיער אף פעם לא הרגיש חור. להעביר 200 שירותים זה אותו דבר: עוטפים, מסיטים, מגדלים, ורק בסוף מסירים את מה שנשאר בפנים."
  },
  sections: [
    {
      h: { en: "Grow the new system around the old one", he: "לגדל את המערכת החדשה סביב הישנה" },
      body: {
        en: `<p>The tempting plan is a big-bang weekend: stop everything, switch, start again. One unknown consumer is enough to ruin it. The safer way is the <strong>strangler fig pattern</strong>, named by Martin Fowler. Put a routing layer in front of the old system, move one slice at a time to the new one, and let the old one keep serving everything that hasn't moved.</p>
<p>What the "routing layer" is depends on what you migrate. Look for it in each of these examples:</p>
<ul>
<li><strong>Self-hosted K8s (kops) → EKS:</strong> it's weighted DNS or a global LB. New clusters sit behind the same ingress/DNS, namespaces move one by one (10% → 50% → 100% of the traffic), and the old cluster keeps the rest.</li>
<li><strong>RabbitMQ → Kafka:</strong> it's the producers, which <em>dual-publish</em> to both. Consumers move to Kafka one at a time while you compare counts and checksums. Publishing to RabbitMQ stops only after the last consumer has moved.</li>
<li><strong>Datadog → OpenTelemetry + Grafana stack:</strong> it's the OTel Collector, which exports to both backends for a quarter. Teams switch dashboards and alerts at their own pace, and then the old exporter stops.</li>
</ul>
<p>In all three, both systems run together for a while. This <strong>dual-running</strong> costs money, sometimes for months, but it buys the most valuable thing in a migration: a rollback that is a config flip, not a project. Put it in the budget of the design doc, with an end date.</p>
<p>Two hundred services that move one by one, each at its own pace. How will you know where you stand?</p>`,
        he: `<p>התוכנית המפתה היא סוף שבוע של big bang: עוצרים הכול, מחליפים, מדליקים מחדש. מספיק consumer לא ידוע אחד כדי להרוס אותה. הדרך הבטוחה יותר היא ה-<strong>strangler fig pattern</strong>, שם שנתן Martin Fowler. שמים routing layer מול המערכת הישנה, מעבירים לחדשה פרוסה אחת בכל פעם, והישנה ממשיכה לשרת את כל מה שעוד לא עבר.</p>
<p>מה בדיוק ה-routing layer? זה תלוי במה שמעבירים. חפש אותו בכל אחת מהדוגמאות האלה:</p>
<ul>
<li><strong>מ-K8s שמתחזקים לבד (kops) ל-EKS:</strong> כאן זה weighted DNS או global LB. ה-clusters החדשים עומדים מאחורי אותו ingress/DNS, מעבירים namespaces אחד אחד (10% ← 50% ← 100% מהתעבורה), וה-cluster הישן ממשיך עם השאר.</li>
<li><strong>מ-RabbitMQ ל-Kafka:</strong> כאן אלה ה-producers, שעושים <em>dual-publish</em> לשתי המערכות. ה-consumers עוברים ל-Kafka אחד אחד, ובינתיים משווים counts ו-checksums. מפסיקים לפרסם ל-RabbitMQ רק אחרי שה-consumer האחרון עבר.</li>
<li><strong>מ-Datadog ל-OpenTelemetry + Grafana stack:</strong> כאן זה ה-OTel Collector, שמייצא לשני ה-backends במשך רבעון. צוותים מעבירים דשבורדים ו-alerts בקצב שלהם, ואז עוצרים את ה-exporter הישן.</li>
</ul>
<p>בשלוש הדוגמאות שתי המערכות רצות יחד לתקופה. ה-<strong>dual-running</strong> הזה עולה כסף, לפעמים במשך חודשים, אבל הוא קונה את הדבר הכי שווה במיגרציה: rollback שהוא שינוי config ולא פרויקט. הכנס אותו לתקציב ב-design doc, עם תאריך סיום.</p>
<p>מאתיים שירותים שעוברים אחד אחד, כל אחד בקצב שלו. איך תדע איפה אתה עומד?</p>`
      }
    },
    {
      h: { en: "Where do we stand? Count it automatically", he: "איפה אנחנו עומדים? סופרים אוטומטית" },
      body: {
        en: `<p>Build the tracker <em>before</em> you move anything. The usual first attempt is a spreadsheet that teams are asked to update, and it's wrong within weeks. An <strong>automated inventory</strong> asks the systems themselves: which repos still import the old client, which namespaces still run on the old cluster, who still publishes to RabbitMQ according to the metrics.</p>
<p>Give every service one of four states: not started, in progress, migrated, old path removed. The last one matters, because "migrated but still dual-writing" isn't done.</p>
<p>Then share the result every week with all engineering leads, as a <strong>burndown chart</strong> of the remaining services with the target date drawn on it. Here is the kind of snapshot that feeds it. Which team would you call today?</p>
<pre># weekly snapshot, generated by CI from code search + cluster API
team         total  migrated  in-progress  not-started
payments        18        12            4            2
search          11        11            0            0
data-platform   26         9            3           14   &lt;- talk to their lead
---
TOTAL          203       131           22           50   (65%)  target: 100% by 2027-03-31</pre>
<p>The total, 65%, looks healthy. The row that matters is data-platform, where 14 of 26 services haven't started, so that's the lead to talk to. A single number would have hidden this, and that's why you <strong>segment</strong> the list by team, by tier and by complexity. Start with the easy ones to prove that the path works, but open the conversations about the hardest 10% early.</p>
<p>The tracker tells you who hasn't moved. It doesn't give them a reason to.</p>`,
        he: `<p>בנה את ה-tracker <em>לפני</em> שאתה מעביר משהו. הניסיון הראשון הוא בדרך כלל גיליון שמבקשים מצוותים לעדכן, ותוך כמה שבועות הוא כבר שגוי. <strong>Inventory אוטומטי</strong> שואל את המערכות עצמן: אילו repos עדיין עושים import ל-client הישן, אילו namespaces עדיין רצים על ה-cluster הישן, ומי עדיין מפרסם ל-RabbitMQ לפי המטריקות.</p>
<p>תן לכל שירות אחד מארבעה מצבים: <code>not started</code>, <code>in progress</code>, <code>migrated</code> או <code>old path removed</code>. האחרון חשוב, כי "migrated אבל עדיין עושה dual-write" זה לא done.</p>
<p>אחר כך שתף את התוצאה כל שבוע עם כל ה-engineering leads, כ-<strong>burndown chart</strong> של השירותים שנשארו, עם תאריך היעד מסומן עליו. הנה סוג ה-snapshot שמזין אותו. לאיזה צוות היית מתקשר היום?</p>
<pre># weekly snapshot, generated by CI from code search + cluster API
team         total  migrated  in-progress  not-started
payments        18        12            4            2
search          11        11            0            0
data-platform   26         9            3           14   &lt;- talk to their lead
---
TOTAL          203       131           22           50   (65%)  target: 100% by 2027-03-31</pre>
<p>הסך הכול, 65%, נראה בריא. השורה החשובה היא data-platform, שבה 14 מתוך 26 שירותים עוד לא התחילו, ולכן צריך לדבר עם ה-lead שלהם. מספר אחד היה מסתיר את זה, ובגלל זה עושים <strong>סגמנטציה</strong> לפי צוות, לפי tier ולפי מורכבות. התחל מהקלים כדי להוכיח שהדרך עובדת, אבל פתח מוקדם את השיחות על ה-10% הכי קשים.</p>
<p>ה-tracker אומר לך מי עוד לא עבר. הוא לא נותן להם סיבה לעבור.</p>`
      }
    },
    {
      h: { en: "Open the pull request for them", he: "לפתוח להם את ה-pull request" },
      body: {
        en: `<p>Teams don't refuse migrations out of spite. They're busy, and one hour that you ask of 200 teams is 200 hours. So the biggest lever is to <strong>make the migration nearly free for them</strong>.</p>
<p>Write a <strong>codemod</strong>, a script that changes code: it rewrites the Helm values, swaps the client library, updates the CI template, and opens the PR for the team. You can run <code>gh pr create</code> in a loop, or use tools like Sourcegraph Batch Changes, Renovate or OpenRewrite. The team only reviews and merges. For cases that a script can't handle, offer office hours, a dedicated Slack channel, and a "migration buddy" from the platform team.</p>
<p>Next come the <strong>carrots</strong>. The new path must be better for the team: faster deploys, free dashboards, a smaller infra bill, fewer pages. "Teams on the new EKS platform get Karpenter and their node costs drop 30%" moves people more than a mandate.</p>
<p>The <strong>sticks</strong> come later, but announce them early. First no new services on the old path (Hold, on the tech radar). Then the old path is read-only, then its cost is charged to the teams that remain, and finally it's shut down. Communicate each step months in advance.</p>
<blockquote>💡 Real world: the same pattern repeats in many companies. A central team that does most of the migration work itself, with automation, finishes. A central team that sends "please migrate" emails gets stuck in the long tail.</blockquote>
<p>Even with all this, the curve will flatten near the end. That part needs its own plan.</p>`,
        he: `<p>צוותים לא מסרבים למיגרציה מתוך רוע. הם עסוקים, ושעה אחת שאתה מבקש מ-200 צוותים היא 200 שעות. לכן המנוף הכי גדול הוא <strong>להפוך את המיגרציה לכמעט חינמית עבורם</strong>.</p>
<p>כתוב <strong>codemod</strong>, סקריפט שמשנה קוד: הוא משכתב את ה-Helm values, מחליף את ספריית ה-client, מעדכן את ה-CI template, ופותח את ה-PR בשביל הצוות. אפשר להריץ <code>gh pr create</code> בלולאה, או להשתמש בכלים כמו Sourcegraph Batch Changes, Renovate או OpenRewrite. הצוות רק עושה review ו-merge. למקרים שסקריפט לא פותר, הצע office hours, ערוץ Slack ייעודי ו-"migration buddy" מצוות ה-platform.</p>
<p>אחר כך בא ה<strong>גזר</strong>. הדרך החדשה חייבת להיות טובה יותר לצוות: deploys מהירים יותר, דשבורדים בחינם, חשבון תשתית קטן יותר, פחות pages. "צוותים על פלטפורמת ה-EKS החדשה מקבלים Karpenter, ועלויות ה-nodes שלהם יורדות ב-30%" מזיז אנשים יותר מהוראה מלמעלה.</p>
<p>ה<strong>מקל</strong> מגיע מאוחר יותר, אבל מכריזים עליו מוקדם. קודם אין שירותים חדשים על הדרך הישנה (Hold ב-tech radar). אחר כך היא read-only, אחר כך העלות שלה מחויבת לצוותים שנשארו, ולבסוף מכבים אותה. על כל שלב מודיעים חודשים מראש.</p>
<blockquote>💡 מהשטח: אותו דפוס חוזר בהרבה חברות. צוות מרכזי שעושה את רוב עבודת המיגרציה בעצמו, עם אוטומציה, מסיים. צוות מרכזי ששולח מיילים של "נא לעבור" נתקע בזנב הארוך.</blockquote>
<p>גם עם כל זה, העקומה תשתטח לקראת הסוף. החלק הזה צריך תוכנית משלו.</p>`
      }
    },
    {
      h: { en: "The last 10%, and why done means deleted", he: "ה-10% האחרונים, ולמה סיום פירושו מחיקה" },
      body: {
        en: `<p>The first 70% takes 30% of the time, and the last 10% takes most of the rest. This is the <strong>long tail</strong>: the service nobody owns, the one with a weird protocol, the team in the middle of a reorg, the batch job that runs once a quarter. You know in advance that it will come, so prepare for it.</p>
<p>Start with a <strong>written deprecation policy</strong>, agreed with engineering leadership. Announce at least 2 quarters ahead, and set dates for "no new usage", "read-only" and "shutdown". Add a process for exceptions, where each one needs a VP sponsor and an end date.</p>
<p>For orphans, <strong>find an owner</strong> through the service catalog, git blame or cost tags. If there really isn't one, the platform team migrates the service or proposes to delete it: "this cron has not succeeded since March, delete?" And <strong>do the hard ones yourself</strong>. When the Staff engineer personally migrates the 3 gnarliest services, the plan carries less risk and the engineer earns credibility.</p>
<p>Some users you'll never find by searching. Before the shutdown, run <strong>brownouts</strong>: turn the old system off for 1 hour, announced, and see who complains. Then for 1 day. Then for good.</p>
<p>And finish means <strong>deleted</strong>: the old cluster destroyed, the old client library out of the dependency tree, the old IAM roles gone, the old docs archived. Celebrate the deletion, not the 90% mark.</p>
<p>The migration from the beginning, the one stuck at 85%, needs exactly this list: an owner for the batch job, a published date, a brownout, and somebody who deletes the cluster. If you're starting a new one, write the steps, the dual-run and the deprecation dates into a <a href="#/lesson/staff-design-docs">design doc</a> first. For moving traffic safely in each single step, see <a href="#/lesson/rel-deployments">deployment strategies</a>.</p>`,
        he: `<p>ה-70% הראשונים לוקחים 30% מהזמן, וה-10% האחרונים לוקחים את רוב מה שנשאר. זה ה-<strong>long tail</strong>: השירות שאין לו בעלים, זה עם ה-protocol המוזר, הצוות שנמצא באמצע reorg, וה-batch job שרץ פעם ברבעון. אתה יודע מראש שזה יגיע, אז התכונן.</p>
<p>התחל מ-<strong>deprecation policy כתובה</strong>, מוסכמת עם הנהלת ה-engineering. הודע לפחות 2 רבעונים מראש, וקבע תאריכים ל"אין שימוש חדש", ל-"read-only" ול-"shutdown". הוסף תהליך לחריגות, שבו כל חריגה צריכה VP sponsor ותאריך סיום.</p>
<p>ליתומים <strong>מוצאים בעלים</strong> דרך ה-service catalog, git blame או cost tags. אם באמת אין, צוות ה-platform מעביר את השירות או מציע למחוק אותו: "ה-cron הזה לא הצליח מאז מרץ, למחוק?". ו<strong>את הקשים עשה בעצמך</strong>. כש-Staff engineer מעביר בעצמו את 3 השירותים הכי מסובכים, הסיכון בתוכנית יורד והאמינות שלו עולה.</p>
<p>יש משתמשים שלא תמצא בשום חיפוש. לפני הכיבוי, הרץ <strong>brownouts</strong>: כבה את המערכת הישנה לשעה, בהודעה מראש, וראה מי מתלונן. אחר כך ליום. אחר כך לתמיד.</p>
<p>וסיום פירושו <strong>מחיקה</strong>: ה-cluster הישן הושמד, ספריית ה-client הישנה יצאה מעץ התלויות, ה-IAM roles הישנים נמחקו, והדוקומנטציה הישנה בארכיון. חוגגים את המחיקה, לא את ה-90%.</p>
<p>המיגרציה מההתחלה, זו שתקועה על 85%, צריכה בדיוק את הרשימה הזאת: בעלים ל-batch job, תאריך מפורסם, brownout, ומישהו שמוחק את ה-cluster. אם אתה מתחיל אחת חדשה, כתוב קודם את השלבים, את ה-dual-run ואת תאריכי ה-deprecation ב-<a href="#/lesson/staff-design-docs">design doc</a>. על הזזה בטוחה של תעבורה בכל צעד בודד, קרא ב<a href="#/lesson/rel-deployments">אסטרטגיות deployment</a>.</p>`
      }
    }
  ],
  diagram: "clients -> routing layer (DNS weights / ingress / dual-publish)\n               |                      |\n           OLD system  <-- shrinking   NEW system  <-- growing\n progress: 0% ==== 70% (30% of time) ======= 90% ======== 100% (deleted)\n                                    ^ long tail: orphans, weird protocols, brownouts",
  handsOn: [
    { cmd: "gh search code \"github.com/streadway/amqp\" --owner my-org --json repository --jq '.[].repository.nameWithOwner' | sort -u > remaining.txt && wc -l remaining.txt", what: { en: "Automated inventory: every repo still importing the old RabbitMQ client. Run it in CI weekly to feed the burndown.", he: "Inventory אוטומטי: כל repo שעדיין עושה import ל-client הישן של RabbitMQ. מריצים את זה ב-CI כל שבוע כדי להזין את ה-burndown." } },
    { cmd: "kubectl --context old-kops-prod get deploy -A --no-headers | awk '{print $1}' | sort | uniq -c | sort -rn", what: { en: "Which namespaces (and how many Deployments each) still live on the old cluster — the per-team view of what's left.", he: "אילו namespaces (וכמה Deployments בכל אחד) עדיין חיים על ה-cluster הישן — התצוגה לפי צוות של מה שנשאר." } },
    { cmd: "for r in $(cat remaining.txt); do gh workflow run codemod.yml -f repo=$r -f change=amqp-to-kafka; done", what: { en: "Run the codemod per repo: a workflow that rewrites the client, runs tests and opens a PR for the owning team to review.", he: "מריצים את ה-codemod לכל repo: workflow שמשכתב את ה-client, מריץ טסטים ופותח PR שהצוות הבעלים עושה לו review." } }
  ],
  mnemonic: {
    en: "\"Strangle, don't chop. Count it automatically. Open the PRs for them. Carrots, then sticks. Done means deleted.\"",
    he: "\"חונקים, לא כורתים. סופרים אוטומטית. פותחים להם את ה-PRs. קודם גזר, אחר כך מקל. Done זה מחוק.\""
  },
  pitfalls: [
    { en: "Big-bang cutover weekend. One unknown consumer and you're rolling back 200 services at 4 AM. Incremental moves with dual-run make each step reversible.", he: "סוף שבוע של cutover ב-big bang. Consumer לא ידוע אחד ואתה עושה rollback ל-200 שירותים ב-4 בבוקר. מעברים הדרגתיים עם dual-run הופכים כל שלב להפיך." },
    { en: "Asking every team to 'please migrate by Q3' with a wiki page. Without automation and incentives the migration stalls at 60-70% and both systems run forever.", he: "לבקש מכל צוות 'נא לעבור עד Q3' עם עמוד wiki. בלי אוטומציה ותמריצים המיגרציה נתקעת על 60-70% ושתי המערכות רצות לנצח." },
    { en: "Declaring victory at 95%. The last 5% keeps the old system's on-call, cost and security surface alive — it's not done until the old system is deleted.", he: "להכריז על ניצחון ב-95%. ה-5% האחרונים משאירים בחיים את ה-on-call, העלות ומשטח האבטחה של המערכת הישנה — זה לא נגמר עד שהמערכת הישנה נמחקה." },
    { en: "Starting migrations faster than you finish them. Two half-done migrations are worse than one done: three systems to run. Limit concurrent org-wide migrations.", he: "להתחיל מיגרציות מהר יותר מאשר מסיימים אותן. שתי מיגרציות חצי-גמורות גרועות מאחת גמורה: שלוש מערכות לתפעל. מגבילים מיגרציות ארגוניות במקביל." }
  ],
  interview: [
    {
      q: { en: "You need to move 200 services from a self-managed K8s cluster to EKS in a year. How do you run it?", he: "אתה צריך להעביר 200 שירותים מ-cluster K8s מנוהל עצמית ל-EKS תוך שנה. איך אתה מריץ את זה?" },
      a: { en: "Design doc first with goals, non-goals and rollback. Build the target platform and an automated inventory/burndown before migrating anything. Move 3-5 friendly services to prove the path, then automate: codemods for manifests/CI and PRs opened for teams, traffic shifted via weighted DNS so each move is reversible. Make EKS better (Karpenter savings, faster deploys), set a deprecation policy with dates and an exception process, run brownouts, personally take the hardest services, report the burndown weekly to leadership, and finish by destroying the old cluster.", he: "קודם design doc עם goals, non-goals ו-rollback. בונים את פלטפורמת היעד ו-inventory/burndown אוטומטי לפני שמעבירים משהו. מעבירים 3-5 שירותים ידידותיים כדי להוכיח את הדרך, ואז מאטמטים: codemods ל-manifests/CI ו-PRs שנפתחים לצוותים, תעבורה שמוסטת עם weighted DNS כך שכל מעבר הפיך. הופכים את EKS לטוב יותר (חיסכון מ-Karpenter, deploys מהירים), קובעים deprecation policy עם תאריכים ותהליך חריגות, מריצים brownouts, לוקח בעצמי את השירותים הכי קשים, מדווח burndown כל שבוע להנהלה, ומסיימים בהשמדת ה-cluster הישן." }
    },
    {
      q: { en: "The migration is stuck at 85% for two months. What do you do?", he: "המיגרציה תקועה על 85% כבר חודשיים. מה אתה עושה?" },
      a: { en: "Segment the remaining 15%: orphans, technically blocked, deprioritised by their team. Orphans get an owner or a deletion proposal; technical blockers get platform engineers or a feature in the new system; deprioritised teams get a conversation with their lead plus a stick on the published timeline (read-only date, chargeback of the old platform's cost). Then brownouts to flush out surprises.", he: "מפלח את ה-15% שנשארו: יתומים, חסומים טכנית, ומה שהצוות לא תיעדף. ליתומים מוצאים owner או מציעים מחיקה; לחסימות טכניות מביאים מהנדסי platform או פיצ'ר במערכת החדשה; לצוותים שלא תיעדפו יש שיחה עם ה-lead שלהם ועוד מקל לפי ה-timeline שפורסם (תאריך read-only, chargeback של עלות הפלטפורמה הישנה). ואז brownouts כדי לחשוף הפתעות." }
    }
  ],
  quiz: [
    {
      q: { en: "Why dual-run old and new systems during a migration?", he: "למה להריץ את המערכת הישנה והחדשה במקביל בזמן מיגרציה?" },
      options: [
        { en: "To double capacity permanently", he: "כדי להכפיל capacity לתמיד" },
        { en: "So rollback is a config flip and results can be compared", he: "כדי ש-rollback יהיה שינוי config ואפשר יהיה להשוות תוצאות" },
        { en: "Because vendors require it", he: "כי הספקים דורשים את זה" },
        { en: "To avoid writing a design doc", he: "כדי לא לכתוב design doc" }
      ],
      answer: 1,
      explain: { en: "Dual-running costs money but makes every step reversible and lets you verify parity (counts, checksums, latency) before switching.", he: "Dual-running עולה כסף אבל הופך כל שלב להפיך ומאפשר לוודא parity (counts, checksums, latency) לפני המעבר." }
    },
    {
      q: { en: "Most effective way to get 200 teams to migrate a client library?", he: "הדרך הכי אפקטיבית לגרום ל-200 צוותים להחליף ספריית client?" },
      options: [
        { en: "An email from the CTO", he: "מייל מה-CTO" },
        { en: "A wiki page with instructions", he: "עמוד wiki עם הוראות" },
        { en: "Automated PRs (codemods) opened for each team, plus a better new path", he: "PRs אוטומטיים (codemods) שנפתחים לכל צוות, ועוד דרך חדשה שהיא טובה יותר" },
        { en: "Blocking all their deploys immediately", he: "לחסום מיד את כל ה-deploys שלהם" }
      ],
      answer: 2,
      explain: { en: "Making it nearly free for teams removes the main objection (time). Incentives make them want it; sticks come later and are announced early.", he: "להפוך את זה לכמעט חינם לצוותים מוריד את ההתנגדות העיקרית (זמן). תמריצים גורמים להם לרצות; מקלות מגיעים אחר כך ומוכרזים מוקדם." }
    },
    {
      q: { en: "What is a 'brownout' in a deprecation?", he: "מה זה 'brownout' ב-deprecation?" },
      options: [
        { en: "A partial power outage in the data center", he: "הפסקת חשמל חלקית ב-data center" },
        { en: "A planned, announced temporary shutdown of the old system to discover unknown users", he: "כיבוי זמני מתוכנן ומוכרז של המערכת הישנה כדי לגלות משתמשים לא ידועים" },
        { en: "Reducing log verbosity", he: "הורדת רמת הלוגים" },
        { en: "A canary deployment", he: "Canary deployment" }
      ],
      answer: 1,
      explain: { en: "Short scheduled outages (1 hour, then 1 day) surface hidden consumers while you can still turn it back on — far better than discovering them at final shutdown.", he: "השבתות קצרות מתוכננות (שעה, אחר כך יום) חושפות consumers נסתרים כל עוד אפשר להדליק בחזרה — הרבה יותר טוב מלגלות אותם בכיבוי הסופי." }
    },
    {
      q: { en: "When is a migration 'done'?", he: "מתי מיגרציה 'גמורה'?" },
      options: [
        { en: "When 90% of services moved", he: "כש-90% מהשירותים עברו" },
        { en: "When the new system is launched", he: "כשהמערכת החדשה עלתה" },
        { en: "When the old system and its code paths, roles and costs are deleted", he: "כשהמערכת הישנה, ה-code paths, ה-roles והעלויות שלה נמחקו" },
        { en: "When the design doc is approved", he: "כשה-design doc אושר" }
      ],
      answer: 2,
      explain: { en: "Until deletion you still pay on-call, cost and security surface for the old system. Celebrate the deletion.", he: "עד המחיקה אתה עדיין משלם on-call, עלות ומשטח אבטחה על המערכת הישנה. חוגגים את המחיקה." }
    }
  ],
  related: ["staff-design-docs", "staff-tech-strategy", "rel-deployments", "k8s-day2-upgrades"]
});

// ---------------------------------------------------------------------------
// 25. Influence without authority
// ---------------------------------------------------------------------------
window.INFRA.lessons.push({
  id: "staff-influence",
  track: "staff",
  order: 25,
  icon: "🤝",
  level: 3,
  minutes: 15,
  title: {
    en: "Leading Without Authority: Influence, Alignment & Managing Up",
    he: "להוביל בלי סמכות: השפעה, יישור קו וניהול כלפי מעלה"
  },
  tldr: {
    en: "Staff engineers have no direct reports and still need ten teams to change course: earn trust by solving real problems, align stakeholders 1:1 before the big meeting, write for executives bottom-line-first, disagree openly then commit fully, grow others through mentoring and sponsorship, and know which Staff archetype you're playing.",
    he: "ל-Staff engineers אין כפופים, ועדיין הם צריכים שעשרה צוותים ישנו כיוון: בונים אמון בכך שפותרים בעיות אמיתיות, מיישרים stakeholders אחד על אחד לפני הפגישה הגדולה, כותבים להנהלה עם השורה התחתונה קודם, חולקים בגלוי ואז מתחייבים עד הסוף, מצמיחים אחרים דרך mentoring ו-sponsorship, ויודעים איזה Staff archetype אתה משחק."
  },
  intro: {
    en: `<p>You know exactly what's wrong. Thirty services have no SLOs, on-call people get woken up by noise, and you've already designed the fix. There's one problem: the fix has to be done by ten teams, and not a single person in them reports to you. You present it in a big meeting, two product leads object, and the idea quietly dies.</p>
<p>The design was fine. What was missing is the other half of a Staff engineer's work. In this lesson we'll run the same program again, properly: understand which role you're playing, get people on your side before the meeting, write to executives so that they answer, and keep the trust you've earned.</p>`,
    he: `<p>אתה יודע בדיוק מה לא בסדר. לשלושים שירותים אין SLOs, אנשי ה-on-call מתעוררים בלילה מרעש, וכבר תכננת את הפתרון. יש רק בעיה אחת: מי שצריך לבצע אותו הם עשרה צוותים, ואף אדם בהם לא כפוף אליך. אתה מציג אותו בפגישה גדולה, שני product leads מתנגדים, והרעיון מת בשקט.</p>
<p>ה-design היה בסדר. מה שחסר הוא החצי השני של העבודה של Staff engineer. בשיעור הזה נריץ את אותה תוכנית שוב, כמו שצריך: נבין איזה תפקיד אתה ממלא, נגייס אנשים לצידך לפני הפגישה, נכתוב להנהלה כך שתענה, ונשמור על האמון שהרווחת.</p>`
  },
  analogy: {
    en: "A Staff engineer is like the navigator on a ship, not the captain. The navigator can't order anyone to turn the wheel, but if they have been right about the reefs for two years, the captain turns when they speak. Influence is a bank account: every accurate call, every favour, every problem solved for another team is a deposit; every mandate you push is a withdrawal.",
    he: "Staff engineer הוא כמו הנווט בספינה, לא הקברניט. הנווט לא יכול לפקוד על אף אחד לסובב את ההגה, אבל אם הוא צדק לגבי השוניות שנתיים ברציפות, הקברניט מסובב כשהוא מדבר. השפעה היא חשבון בנק: כל הערכה מדויקת, כל טובה, כל בעיה שפתרת לצוות אחר זו הפקדה; כל הוראה שאתה דוחף זו משיכה."
  },
  sections: [
    {
      h: { en: "Which Staff job are you doing?", he: "איזו עבודת Staff אתה עושה?" },
      body: {
        en: `<p>"Staff engineer" is one title for several different jobs. In his book <em>Staff Engineer</em>, Will Larson describes four common shapes, called archetypes. Most people lean on one or two of them, so while you read, look for yours:</p>
<table><tr><th>Archetype</th><th>What they do</th><th>Infra example</th></tr>
<tr><td><strong>Tech Lead</strong></td><td>Guides the approach and execution of one team or a cluster of teams</td><td>Leads the 3-team platform group building the internal EKS platform</td></tr>
<tr><td><strong>Architect</strong></td><td>Owns direction and quality across a critical area</td><td>Owns the org's data-streaming architecture: Kafka standards, schemas, multi-region strategy</td></tr>
<tr><td><strong>Solver</strong></td><td>Parachutes into the hardest, most ambiguous problems</td><td>Fixes the p99 latency regression nobody could crack, then moves on to the cost explosion</td></tr>
<tr><td><strong>Right Hand</strong></td><td>Extends an executive's attention; operates org-wide on their behalf</td><td>Works with the VP Infra on the reliability program across all of engineering</td></tr></table>
<p>Your archetype tells you what "good" looks like, and also what to say no to. A Tech Lead who keeps parachuting into unrelated fires starves their own team. A Solver who tries to own every architecture decision becomes a bottleneck.</p>
<p>An SLO program across thirty services is closest to the work of a Right Hand: it covers the whole organisation, and it needs an executive's support. All four roles have one thing in common, though. The people who do the work don't report to you, so how do you bring them along?</p>`,
        he: `<p>"Staff engineer" הוא תואר אחד לכמה עבודות שונות. בספר <em>Staff Engineer</em>, הסופר Will Larson מתאר ארבע צורות נפוצות, שהוא קורא להן archetypes. רוב האנשים נשענים על אחת או שתיים, אז תוך כדי קריאה חפש את שלך:</p>
<table><tr><th>Archetype</th><th>מה עושים</th><th>דוגמה מהתשתית</th></tr>
<tr><td><strong>Tech Lead</strong></td><td>מכוון את הגישה והביצוע של צוות אחד או קבוצת צוותים</td><td>מוביל את קבוצת ה-platform של 3 צוותים שבונה את פלטפורמת ה-EKS הפנימית</td></tr>
<tr><td><strong>Architect</strong></td><td>אחראי על כיוון ואיכות בתחום קריטי</td><td>אחראי על ארכיטקטורת ה-data streaming של הארגון: סטנדרטים ל-Kafka, schemas, אסטרטגיית multi-region</td></tr>
<tr><td><strong>Solver</strong></td><td>צונח לבעיות הכי קשות ועמומות</td><td>מתקן את רגרסיית ה-p99 latency שאף אחד לא הצליח לפצח, ואז עובר לפיצוץ העלויות</td></tr>
<tr><td><strong>Right Hand</strong></td><td>מרחיב את תשומת הלב של מנהל בכיר; פועל ברמת הארגון בשמו</td><td>עובד עם ה-VP Infra על תוכנית ה-reliability של כל ה-engineering</td></tr></table>
<p>ה-archetype שלך אומר לך איך נראה "טוב", וגם למה להגיד לא. Tech Lead שכל הזמן צונח לשריפות לא קשורות מרעיב את הצוות שלו. Solver שמנסה להחזיק בכל החלטת ארכיטקטורה הופך לצוואר בקבוק.</p>
<p>תוכנית SLO על שלושים שירותים הכי קרובה לעבודה של Right Hand: היא נוגעת לכל הארגון, והיא צריכה גיבוי של מנהל בכיר. אבל לכל ארבעת התפקידים יש דבר משותף. מי שעושה את העבודה לא כפוף אליך, אז איך מביאים אותו איתך?</p>`
      }
    },
    {
      h: { en: "Win the meeting before it starts", he: "לנצח בפגישה לפני שהיא מתחילה" },
      body: {
        en: `<p>Let's define the goal: every tier-1 service gets SLOs, burn-rate alerts and an error-budget policy. This time we work in five steps, and the big meeting comes only after the third:</p>
<ol>
<li><strong>Map the stakeholders.</strong> Who decides (the VP Eng), who does the work (the service teams), who can block (product leads who fear feature freezes), and who benefits (SRE, support)?</li>
<li><strong>Find out what each one wants.</strong> Product wants fewer customer escalations, team leads want fewer pages, and the VP wants a reliability number for the board. Describe the program in <em>their</em> terms.</li>
<li><strong>Talk 1:1 before the group meeting.</strong> This is called pre-wiring, or "nemawashi" in Japanese. By the time you present there should be no surprises, and the meeting only ratifies what was agreed.</li>
<li><strong>Start with the teams that want it.</strong> Take 3 of them, make them visibly successful, and use them as the case study.</li>
<li><strong>Make it easy.</strong> Prepare an SLO template, a Terraform module for burn-rate alerts, and a dashboard that's generated automatically. The less you ask of others, the further your influence reaches.</li>
</ol>
<p>In the failed meeting, the two product leads heard about "error budgets" for the first time in front of everybody, and what they heard was "feature freeze". A short talk with each of them beforehand, about fewer customer escalations, would have changed the room.</p>
<blockquote>💡 Real world: "Don't make it about you being right." The goal is the outcome. If a team lead proposes a slightly worse version that they'll actually own, it often beats your perfect version that they'll resist.</blockquote>
<p>One person on the map is different from the rest. The VP won't give you 45 minutes, only the time it takes to read an email.</p>`,
        he: `<p>נגדיר את המטרה: לכל שירות tier-1 יהיו SLOs, burn-rate alerts ו-error-budget policy. הפעם נעבוד בחמישה צעדים, והפגישה הגדולה מגיעה רק אחרי השלישי:</p>
<ol>
<li><strong>מפה את ה-stakeholders.</strong> מי מחליט (ה-VP Eng), מי עושה את העבודה (צוותי השירותים), מי יכול לחסום (product leads שחוששים מהקפאת פיצ'רים), ומי מרוויח (SRE, support)?</li>
<li><strong>גלה מה כל אחד רוצה.</strong> ב-product רוצים פחות escalations מלקוחות, ראשי צוותים רוצים פחות pages, וה-VP רוצה מספר reliability לבורד. תאר את התוכנית במונחים <em>שלהם</em>.</li>
<li><strong>דבר אחד על אחד לפני הפגישה הקבוצתית.</strong> קוראים לזה pre-wiring, או "nemawashi" ביפנית. כשאתה מציג כבר לא אמורות להיות הפתעות, והפגישה רק מאשררת את מה שסוכם.</li>
<li><strong>התחל מהצוותים שרוצים את זה.</strong> קח 3 כאלה, הפוך אותם להצלחה גלויה, והשתמש בהם כ-case study.</li>
<li><strong>עשה את זה קל.</strong> הכן SLO template, Terraform module ל-burn-rate alerts, ודשבורד שנוצר אוטומטית. ככל שאתה מבקש פחות מאחרים, ההשפעה שלך מגיעה רחוק יותר.</li>
</ol>
<p>בפגישה שנכשלה, שני ה-product leads שמעו על "error budgets" לראשונה מול כולם, ומה שהם שמעו היה "הקפאת פיצ'רים". שיחה קצרה עם כל אחד מהם לפני כן, על פחות escalations מלקוחות, הייתה משנה את האווירה בחדר.</p>
<blockquote>💡 מהשטח: "זה לא עניין של מי צודק." המטרה היא התוצאה. אם ראש צוות מציע גרסה קצת פחות טובה שהוא באמת ייקח עליה בעלות, היא הרבה פעמים מנצחת את הגרסה המושלמת שלך שהוא יתנגד לה.</blockquote>
<p>אדם אחד במפה שונה מהשאר. ה-VP לא ייתן לך 45 דקות, רק את הזמן שלוקח לקרוא מייל.</p>`
      }
    },
    {
      h: { en: "Writing to executives: the bottom line comes first", he: "לכתוב להנהלה: השורה התחתונה קודם" },
      body: {
        en: `<p>Executives read the first three lines, so that's where the important part goes. The style is called <strong>BLUF, Bottom Line Up Front</strong>, and it comes from military writing: first the decision or the request, then the reason, then details for those who want them.</p>
<p>Here's an example from another project, a move from RabbitMQ to MSK. Read only the first three lines and check: do you know what's being asked, and what it costs?</p>
<pre>Subject: Decision needed by Fri: move event bus to MSK (+$6k/mo)

BLUF: I recommend we replace RabbitMQ with Amazon MSK in Q2.
Ask: approve +$6k/month infra and 2 engineers for one quarter.

Why: RabbitMQ caused 4 SEV2s in Q3 (~11h customer-facing impact)
and costs ~0.5 FTE in toil. MSK removes broker on-call and gives
7-day replay, which unblocks the fraud team's backfill project.

Risk: cutover. Mitigated by dual-publish; rollback = flag flip.
If we don't: expect ~1 SEV2/month to continue; fraud project slips.

Details: RFC-042 (link)</pre>
<p>You do. Everything below is there for a reader who hesitates. The reasons are numbers and not adjectives: "4 SEV2s, 11 hours" says more than "very unstable". The technical benefit, 7-day replay, is explained by what the business gets from it. And there's a line about the cost of doing nothing, because "no" also has a price.</p>
<p>Keep to one request per message. When you need a decision, offer options and say which one you prefer: "A: full migration in Q2, B: payments only, C: defer. I recommend A because...".</p>
<p>Say the VP reads it, thinks about it, and chooses B. What do you do now?</p>`,
        he: `<p>הנהלה קוראת את שלוש השורות הראשונות, ולכן שם שמים את מה שחשוב. לסגנון הזה קוראים <strong>BLUF, קיצור של Bottom Line Up Front</strong>, והוא מגיע מהכתיבה הצבאית: קודם ההחלטה או הבקשה, אחר כך הסיבה, ואחר כך פרטים למי שרוצה.</p>
<p>הנה דוגמה מפרויקט אחר, מעבר מ-RabbitMQ ל-MSK. קרא רק את שלוש השורות הראשונות ובדוק: אתה יודע מה מבקשים, וכמה זה עולה?</p>
<pre>Subject: Decision needed by Fri: move event bus to MSK (+$6k/mo)

BLUF: I recommend we replace RabbitMQ with Amazon MSK in Q2.
Ask: approve +$6k/month infra and 2 engineers for one quarter.

Why: RabbitMQ caused 4 SEV2s in Q3 (~11h customer-facing impact)
and costs ~0.5 FTE in toil. MSK removes broker on-call and gives
7-day replay, which unblocks the fraud team's backfill project.

Risk: cutover. Mitigated by dual-publish; rollback = flag flip.
If we don't: expect ~1 SEV2/month to continue; fraud project slips.

Details: RFC-042 (link)</pre>
<p>אתה יודע. כל מה שמתחת נועד לקורא שמהסס. הסיבות הן מספרים ולא שמות תואר: "4 תקלות SEV2, 11 שעות" אומר יותר מ"מאוד לא יציב". היתרון הטכני, replay של 7 ימים, מוסבר דרך מה שהעסק מקבל ממנו. ויש שורה על המחיר של לא לעשות כלום, כי גם ל"לא" יש מחיר.</p>
<p>שמור על בקשה אחת בכל הודעה. כשאתה צריך החלטה, הצע אופציות ואמור מה אתה מעדיף: "A: מיגרציה מלאה ב-Q2, B: רק payments, C: לדחות. אני ממליץ על A כי...".</p>
<p>נניח שה-VP קורא, חושב, ובוחר ב-B. מה אתה עושה עכשיו?</p>`
      }
    },
    {
      h: { en: "After the decision: commit, sponsor, manage up", he: "אחרי ההחלטה: להתחייב, לקדם אחרים, לנהל כלפי מעלה" },
      body: {
        en: `<p>You <strong>disagree and commit</strong>. While a decision is open, argue your position clearly and with data. Once it's made, commit fully, with no quiet sabotage and no "I told you so" in the postmortem. If new data appears, reopen the question explicitly. A Staff engineer who keeps going back to closed decisions loses influence fast.</p>
<p>Influence also grows through other people. <strong>Mentoring</strong> means giving advice: "here's how I'd structure that design doc". <strong>Sponsoring</strong> means spending your own credibility on someone. You propose them to lead the Kafka migration, give them the stage in the architecture review, and say "Noa should own this" in a room where Noa isn't present. You're expected to do both, but sponsorship is what actually grows the next Staff engineers.</p>
<p>The last direction is up. <strong>Managing up</strong> comes down to four habits:</p>
<ul>
<li>Know the top 3 priorities of your manager and your director, and connect your work to them.</li>
<li>No surprises. Bring bad news early, with a plan: "the EKS migration will slip 3 weeks; here's why and what I'm doing".</li>
<li>Bring options, not just problems.</li>
<li>Keep a brag doc, a log of your impact: what you did, the outcome, the numbers. It feeds promotion packets and performance reviews, and your manager will thank you.</li>
</ul>
<p>So let's run the SLO program again. You talk to the product leads first, start with three teams that want it, send the VP a three-line request, and let someone else present the success. The design didn't change, only the way it travelled through the organisation. If you want the details of the program itself, start with <a href="#/lesson/rel-error-budgets">error budgets</a>. To see how this kind of work is judged in interviews, continue to <a href="#/lesson/staff-interview-loop">the Staff+ interview loop</a>.</p>`,
        he: `<p>אתה עושה <strong>disagree and commit</strong>. כל עוד ההחלטה פתוחה, הצג את העמדה שלך בבהירות ועם דאטה. אחרי שהתקבלה, התחייב עד הסוף, בלי סבוטאז' שקט ובלי "אמרתי לכם" ב-postmortem. אם מגיע דאטה חדש, פתח את השאלה מחדש במפורש. Staff engineer שחוזר שוב ושוב להחלטות סגורות מאבד השפעה מהר.</p>
<p>השפעה גדלה גם דרך אנשים אחרים. <strong>Mentoring</strong> זה לתת עצות: "ככה הייתי בונה את ה-design doc הזה". <strong>Sponsoring</strong> זה להוציא על מישהו מהאמינות שלך. אתה מציע אותו להוביל את מיגרציית ה-Kafka, נותן לו את הבמה ב-architecture review, ואומר "נועה צריכה להחזיק את זה" בחדר שנועה לא נמצאת בו. מצפים ממך לשניהם, אבל sponsorship הוא מה שבאמת מצמיח את ה-Staff engineers הבאים.</p>
<p>הכיוון האחרון הוא למעלה. <strong>ניהול כלפי מעלה</strong> מסתכם בארבעה הרגלים:</p>
<ul>
<li>הכר את 3 העדיפויות העליונות של המנהל ושל ה-director שלך, וחבר אליהן את העבודה שלך.</li>
<li>בלי הפתעות. הבא חדשות רעות מוקדם, עם תוכנית: "מיגרציית ה-EKS תתעכב ב-3 שבועות; הנה למה ומה אני עושה".</li>
<li>הבא אופציות, לא רק בעיות.</li>
<li>נהל brag doc, יומן של ה-impact שלך: מה עשית, מה הייתה התוצאה, מה המספרים. הוא מזין את חבילות הקידום ואת ה-performance reviews, והמנהל שלך יודה לך.</li>
</ul>
<p>אז בוא נריץ שוב את תוכנית ה-SLO. אתה מדבר קודם עם ה-product leads, מתחיל עם שלושה צוותים שרוצים, שולח ל-VP בקשה של שלוש שורות, ונותן למישהו אחר להציג את ההצלחה. ה-design לא השתנה, רק הדרך שהוא עבר בארגון. לפרטים על התוכנית עצמה, התחל מ-<a href="#/lesson/rel-error-budgets">error budgets</a>. כדי לראות איך שופטים עבודה כזאת בראיונות, המשך אל <a href="#/lesson/staff-interview-loop">לופ הראיונות של Staff+</a>.</p>`
      }
    }
  ],
  diagram: "trust bank:  solve real problems (+)  accurate calls (+)  help other teams (+)\n             mandates (-)  surprises (-)  relitigating decisions (-)\n\nalignment:   map stakeholders -> 1:1 pre-wire -> pilot w/ 3 willing teams -> group decision -> scale with templates",
  handsOn: [
    { cmd: "cp docs/templates/exec-brief.md briefs/2026-11-msk-decision.md", what: { en: "Draft the exec brief in BLUF form: decision/ask in the first two lines, cost of doing nothing, options, link to the RFC.", he: "מנסחים את ה-exec brief בפורמט BLUF: ההחלטה/הבקשה בשתי השורות הראשונות, המחיר של לא לעשות כלום, אופציות, לינק ל-RFC." } },
    { cmd: "gh search prs --reviewed-by @me --owner my-org --merged-at \">=2026-07-01\" --json repository --jq '.[].repository.name' | sort | uniq -c | sort -rn", what: { en: "Measure your cross-team footprint for the impact log: which repos and teams did you review for this half?", he: "מודדים את טביעת הרגל חוצת-הצוותים שלך ל-impact log: לאילו repos וצוותים עשית review בחצי הזה?" } },
    { cmd: "echo \"$(date +%F) | SLO program | 12/30 tier-1 services with burn-rate alerts | pages -38% for pilot teams\" >> ~/brag-doc.md", what: { en: "Keep a dated impact log with outcomes and numbers — five seconds a week, priceless at promotion time.", he: "מחזיקים impact log עם תאריכים, תוצאות ומספרים — חמש שניות בשבוע, לא יסולא בפז בזמן קידום." } }
  ],
  mnemonic: {
    en: "\"Pre-wire, BLUF, disagree-then-commit, sponsor someone.\"",
    he: "\"Pre-wire, BLUF, לחלוק ואז להתחייב, לעשות sponsor למישהו.\""
  },
  pitfalls: [
    { en: "Trying to win by being the smartest in the room. Being right without bringing people along produces a correct design nobody implements.", he: "לנסות לנצח בזה שאתה הכי חכם בחדר. לצדוק בלי להביא אנשים איתך מייצר design נכון שאף אחד לא מממש." },
    { en: "Surprising a stakeholder in a big meeting. Even a good proposal gets blocked when someone with veto power hears it first in public.", he: "להפתיע stakeholder בפגישה גדולה. גם הצעה טובה נחסמת כשמישהו עם veto שומע עליה לראשונה בפומבי." },
    { en: "Writing exec updates as a chronological story ('first we looked at..., then...'). Executives stop reading before the ask.", he: "לכתוב עדכוני הנהלה כסיפור כרונולוגי ('קודם בדקנו..., ואז...'). המנהלים מפסיקים לקרוא לפני שהגיעו לבקשה." },
    { en: "Doing only invisible glue work. Coordination is essential, but pair it with visible, measurable outcomes or it won't be recognised at Staff level.", he: "לעשות רק glue work שקוף. תיאום הוא קריטי, אבל צריך לשלב אותו עם תוצאות גלויות ומדידות, אחרת זה לא יוכר ברמת Staff." }
  ],
  interview: [
    {
      q: { en: "Tell me about a time you drove a change across teams you had no authority over.", he: "ספר על פעם שהובלת שינוי בין צוותים שלא הייתה לך סמכות עליהם." },
      a: { en: "STAR with scope: 'Our 30 tier-1 services had no SLOs and pages were mostly noise (Situation). I owned getting SLOs adopted org-wide (Task). I mapped stakeholders, pre-wired product leads by framing it as fewer escalations, piloted with 3 willing teams, built a Terraform module and dashboard generator so adoption took an hour, and got the VP to add SLO coverage to quarterly goals (Action). In two quarters 26/30 services had SLOs, pilot teams' pages dropped 38%, and error budgets now drive the reliability roadmap (Result).'", he: "STAR עם scope: 'ל-30 שירותי ה-tier-1 שלנו לא היו SLOs ורוב ה-pages היו רעש (Situation). לקחתי בעלות על אימוץ SLOs בכל הארגון (Task). מיפיתי stakeholders, עשיתי pre-wire ל-product leads כשמסגרתי את זה כפחות escalations, עשיתי pilot עם 3 צוותים שרצו, בניתי Terraform module ומחולל דשבורדים כך שאימוץ לקח שעה, ושכנעתי את ה-VP להכניס כיסוי SLO ליעדים הרבעוניים (Action). תוך שני רבעונים ל-26 מתוך 30 שירותים היו SLOs, ה-pages של צוותי ה-pilot ירדו ב-38%, ו-error budgets מכתיבים היום את ה-roadmap של ה-reliability (Result).'" }
    },
    {
      q: { en: "Tell me about a time you disagreed with a technical decision that went the other way.", he: "ספר על פעם שלא הסכמת עם החלטה טכנית שהלכה לכיוון השני." },
      a: { en: "Show disagree-and-commit: you argued with data during the open window, the decision-maker chose differently, you committed fully and made it succeed (e.g. helped harden the self-hosted Kafka they chose), and you set up a measurable checkpoint to revisit. Never tell a story where you were proven right and gloated, or quietly worked around the decision.", he: "מראים disagree-and-commit: טענת עם דאטה בזמן שההחלטה הייתה פתוחה, מקבל ההחלטה בחר אחרת, התחייבת עד הסוף ועזרת לזה להצליח (למשל עזרת לחזק את ה-Kafka ה-self-hosted שבחרו), וקבעת checkpoint מדיד לבחינה מחדש. אף פעם לא לספר סיפור שבו הוכחת שצדקת והתרברבת, או עקפת את ההחלטה בשקט." }
    }
  ],
  quiz: [
    {
      q: { en: "What's the difference between mentoring and sponsoring?", he: "מה ההבדל בין mentoring ל-sponsoring?" },
      options: [
        { en: "There is none", he: "אין הבדל" },
        { en: "Mentors give advice; sponsors spend their own credibility to create opportunities for someone", he: "Mentor נותן עצות; sponsor מוציא מהאמינות שלו כדי ליצור הזדמנויות למישהו" },
        { en: "Sponsors only work with executives", he: "Sponsors עובדים רק עם הנהלה" },
        { en: "Mentoring is paid, sponsoring is not", he: "Mentoring בתשלום, sponsoring לא" }
      ],
      answer: 1,
      explain: { en: "Sponsorship means advocating for someone in rooms they're not in and handing them high-visibility work — it's what accelerates careers.", he: "Sponsorship זה לקדם מישהו בחדרים שהוא לא נמצא בהם ולתת לו עבודה עם נראות גבוהה — זה מה שמאיץ קריירות." }
    },
    {
      q: { en: "Which opening line follows BLUF?", he: "איזו שורת פתיחה עומדת ב-BLUF?" },
      options: [
        { en: "Over the past quarter we have been investigating several queueing options...", he: "ברבעון האחרון בדקנו כמה אופציות של queueing..." },
        { en: "Kafka is a distributed log originally developed at LinkedIn...", he: "Kafka הוא distributed log שפותח במקור ב-LinkedIn..." },
        { en: "Recommend moving to MSK in Q2; need approval for +$6k/month and 2 engineers by Friday.", he: "ממליץ לעבור ל-MSK ב-Q2; צריך אישור ל-+$6k לחודש ו-2 מהנדסים עד שישי." },
        { en: "Hi all, hope you're well!", he: "היי לכולם, מקווה שאתם בטוב!" }
      ],
      answer: 2,
      explain: { en: "The recommendation and the ask come first, with numbers and a deadline. Background goes below.", he: "ההמלצה והבקשה באות קודם, עם מספרים ו-deadline. הרקע הולך למטה." }
    },
    {
      q: { en: "Your proposal was rejected; the team chose another approach. 'Disagree and commit' means:", he: "ההצעה שלך נדחתה; הצוות בחר גישה אחרת. 'Disagree and commit' אומר:" },
      options: [
        { en: "Keep raising it in every meeting until they agree", he: "להעלות את זה בכל פגישה עד שיסכימו" },
        { en: "Help the chosen approach succeed; reopen only with new data", he: "לעזור לגישה שנבחרה להצליח; לפתוח מחדש רק עם דאטה חדש" },
        { en: "Build your version quietly as a backup", he: "לבנות בשקט את הגרסה שלך כגיבוי" },
        { en: "Step away from the project", he: "לפרוש מהפרויקט" }
      ],
      answer: 1,
      explain: { en: "You voiced the dissent while it mattered; now the org needs one direction executed well.", he: "השמעת את ההתנגדות כשזה היה רלוונטי; עכשיו הארגון צריך כיוון אחד שמבוצע טוב." }
    }
  ],
  related: ["staff-design-docs", "staff-interview-loop", "rel-error-budgets", "rel-sli-slo-sla"]
});

// ---------------------------------------------------------------------------
// 26. The Senior / Staff / Principal interview loop
// ---------------------------------------------------------------------------
window.INFRA.lessons.push({
  id: "staff-interview-loop",
  track: "staff",
  order: 26,
  icon: "🎤",
  level: 3,
  minutes: 17,
  title: {
    en: "The Staff+ Interview Loop: How Senior, Staff & Principal Are Scored",
    he: "לופ הראיונות של Staff+: איך מדרגים Senior, Staff ו-Principal"
  },
  tldr: {
    en: "The questions look the same at every level — what changes is the expected scope: Senior solves the problem given, Staff defines the right problem and drives trade-offs, failure modes, cost and migration across teams, Principal shapes multi-year direction for the org. Show scope explicitly or you get levelled down.",
    he: "השאלות נראות אותו דבר בכל רמה — מה שמשתנה זה ה-scope הצפוי: Senior פותר את הבעיה שנתנו לו, Staff מגדיר את הבעיה הנכונה ומוביל trade-offs, failure modes, עלות ומיגרציה בין צוותים, Principal מעצב כיוון רב-שנתי לארגון. תראה scope במפורש, אחרת תקבל level נמוך יותר."
  },
  intro: {
    en: `<p>The email from the recruiter sounds good and then disappoints: "The team was very impressed. We'd like to make you an offer, at the Senior level." You interviewed for Staff. You answered every question, the design worked, and the code ran. So what did they not see?</p>
<p>Interviewers at every level ask nearly the same questions, and they listen for different things. In this lesson we'll look at the loop from their side of the table: what separates Senior, Staff and Principal, what a Staff answer contains that a Senior one leaves out, and how to prepare your own projects and stories in two weeks.</p>`,
    he: `<p>המייל מה-recruiter מתחיל טוב ואז מאכזב: "הצוות התרשם מאוד. נשמח להציע לך תפקיד, ברמת Senior." התראיינת ל-Staff. ענית על כל שאלה, ה-design עבד, והקוד רץ. אז מה הם לא ראו?</p>
<p>מראיינים שואלים בכל הרמות כמעט אותן שאלות, ומקשיבים לדברים שונים. בשיעור הזה נסתכל על הלופ מהצד שלהם של השולחן: מה מבדיל בין Senior ל-Staff ול-Principal, מה יש בתשובת Staff שחסר בתשובת Senior, ואיך להכין את הפרויקטים והסיפורים שלך בשבועיים.</p>`
  },
  analogy: {
    en: "Three chefs get the same request: 'dinner for 200'. The senior chef cooks an excellent meal. The staff chef first asks about allergies, budget, and the venue's kitchen, designs a menu the team can execute in parallel, and has a backup if the oven fails. The principal chef designs how the restaurant group runs catering at all, so every future event goes well. Same request — the interviewers are listening for which chef you are.",
    he: "שלושה שפים מקבלים את אותה בקשה: 'ארוחת ערב ל-200'. השף ה-senior מבשל ארוחה מצוינת. השף ה-staff קודם שואל על אלרגיות, תקציב והמטבח באולם, מתכנן תפריט שהצוות יכול לבצע במקביל, ויש לו גיבוי אם התנור מת. השף ה-principal מתכנן איך רשת המסעדות עושה קייטרינג בכלל, כך שכל אירוע עתידי יצליח. אותה בקשה — המראיינים מקשיבים איזה שף אתה."
  },
  sections: [
    {
      h: { en: "Same question, different scope", he: "אותה שאלה, scope אחר" },
      body: {
        en: `<p>What changes between the levels is mostly <strong>scope</strong>: how large a problem you can take responsibility for, and how vague it can be when you receive it. Read the table row by row, and in the last row ask which of the three sentences sounds like you:</p>
<table><tr><th>Signal</th><th>Senior</th><th>Staff</th><th>Principal</th></tr>
<tr><td>Scope</td><td>Own team / service</td><td>Several teams, an org-wide area (e.g. the K8s platform)</td><td>The whole engineering org or company, multi-year</td></tr>
<tr><td>Ambiguity</td><td>Clear problem, finds a good solution</td><td>Vague problem; finds the right problem and frames it</td><td>Identifies problems nobody has named yet</td></tr>
<tr><td>Technical depth</td><td>Deep in their stack</td><td>Deep in one area + broad across infra; knows where depth matters</td><td>Industry-level authority in an area; sets standards</td></tr>
<tr><td>Influence</td><td>Leads within the team</td><td>Aligns multiple teams without authority</td><td>Aligns executives; shapes org strategy</td></tr>
<tr><td>Typical story</td><td>"I built the autoscaling for our service"</td><td>"I led the migration of 200 services to EKS"</td><td>"I set the 3-year compute strategy and the build/buy calls behind it"</td></tr></table>
<p>All three people in the last row may be equally good engineers. The Staff sentence isn't more technical, it only includes more teams and more unknowns.</p>
<p>A typical Staff infra loop takes 4-6 hours. It has 1-2 <strong>system design</strong> rounds, a <strong>past project deep dive</strong> (sometimes called "architecture review" or "technical retrospective") and 1-2 <strong>leadership/behavioral</strong> rounds. Often there's also a <strong>coding</strong> or practical round (troubleshooting, scripting, infra-as-code), with the same bar as for Senior, and a conversation with the hiring manager.</p>
<p>The interviewers write their feedback against a rubric, and a hiring committee decides the level, not only hire or no-hire. So a good answer without visible scope can end exactly like the email above. Let's see how scope looks in the round where it's easiest to miss.</p>`,
        he: `<p>מה שמשתנה בין הרמות הוא בעיקר ה-<strong>scope</strong>: על כמה גדולה הבעיה שאתה יכול לקחת עליה אחריות, וכמה עמומה היא יכולה להיות כשהיא מגיעה אליך. קרא את הטבלה שורה אחרי שורה, ובשורה האחרונה שאל איזה משלושת המשפטים נשמע כמוך:</p>
<table><tr><th>Signal</th><th>Senior</th><th>Staff</th><th>Principal</th></tr>
<tr><td>Scope</td><td>הצוות / השירות שלו</td><td>כמה צוותים, תחום ברמת הארגון (למשל פלטפורמת ה-K8s)</td><td>כל ה-engineering או החברה, רב-שנתי</td></tr>
<tr><td>עמימות</td><td>בעיה ברורה, מוצא פתרון טוב</td><td>בעיה עמומה; מוצא את הבעיה הנכונה וממסגר אותה</td><td>מזהה בעיות שאף אחד עוד לא קרא להן בשם</td></tr>
<tr><td>עומק טכני</td><td>עמוק ב-stack שלו</td><td>עמוק בתחום אחד + רחב על פני התשתית; יודע איפה עומק חשוב</td><td>סמכות ברמת התעשייה בתחום; קובע סטנדרטים</td></tr>
<tr><td>השפעה</td><td>מוביל בתוך הצוות</td><td>מיישר כמה צוותים בלי סמכות</td><td>מיישר הנהלה; מעצב אסטרטגיה ארגונית</td></tr>
<tr><td>סיפור טיפוסי</td><td>"בניתי את ה-autoscaling לשירות שלנו"</td><td>"הובלתי את המיגרציה של 200 שירותים ל-EKS"</td><td>"קבעתי את אסטרטגיית ה-compute ל-3 שנים ואת החלטות ה-build/buy מאחוריה"</td></tr></table>
<p>שלושת האנשים בשורה האחרונה יכולים להיות מהנדסים טובים באותה מידה. המשפט של Staff לא טכני יותר, הוא פשוט כולל יותר צוותים ויותר נעלמים.</p>
<p>לופ Staff טיפוסי בתשתית לוקח בין 4 ל-6 שעות. יש בו סבב או שניים של <strong>system design</strong>, <strong>past project deep dive</strong> (לפעמים קוראים לו "architecture review" או "technical retrospective"), וסבב או שניים של <strong>leadership/behavioral</strong>. הרבה פעמים יש גם סבב <strong>coding</strong> או סבב מעשי (troubleshooting, scripting, infra-as-code) עם אותו רף כמו ל-Senior, ושיחה עם ה-hiring manager.</p>
<p>המראיינים כותבים feedback מול rubric, ו-hiring committee מחליטה על ה-level, לא רק על hire או no-hire. לכן תשובה טובה בלי scope גלוי יכולה להיגמר בדיוק כמו המייל למעלה. בוא נראה איך scope נראה בסבב שבו הכי קל לפספס אותו.</p>`
      }
    },
    {
      h: { en: "System design: what a Staff answer adds", he: "System design: מה תשובת Staff מוסיפה" },
      body: {
        en: `<p>Take the prompt "design a multi-region metrics platform". A Senior and a Staff candidate may draw the same boxes. The Staff answer also does these eight things, and does them out loud:</p>
<ol>
<li><strong>Drives the ambiguity.</strong> You ask who the users are, and about scale (series count, ingest rate), retention, query patterns, budget and team size. Then you <em>state assumptions</em> and move on. You lead and the interviewer follows.</li>
<li><strong>Sets priorities.</strong> Functional and non-functional requirements (availability, latency, cost), and explicit non-goals.</li>
<li><strong>Starts with a simple end-to-end design</strong>, and only then dives into the risky parts: ingest hot spots, high cardinality, cross-region replication.</li>
<li><strong>Names the trade-offs and decides.</strong> "Mimir vs a managed service: managed wins below X series because of on-call cost; I'd choose...", and never "it depends" without a decision.</li>
<li><strong>Covers failure modes.</strong> Losing a region, a noisy tenant, a bad deploy of the ingester, and the metrics system itself being down during an incident (who monitors the monitor?).</li>
<li><strong>Talks about cost.</strong> Rough dollars per month, the main cost driver, and one lever to cut it.</li>
<li><strong>Gives a migration path</strong> from today's Prometheus-per-cluster to the new platform, in phases, with dual-running.</li>
<li><strong>Considers the organisation.</strong> Who operates it, what teams have to change, and how you'd roll it out and drive adoption.</li>
</ol>
<blockquote>⚠️ Production tip: points 6-8 are where Senior and Staff answers differ most. Many strong engineers design a beautiful target system and never mention cost, migration or who runs it, and that reads as Senior. Practise with the cases in <code>#/interview</code> and add these three sections to every one.</blockquote>
<p>In this round the problem is invented. In the next one it's yours.</p>`,
        he: `<p>קח את השאלה "תכנן metrics platform רב-אזורי". מועמד Senior ומועמד Staff עשויים לצייר את אותן קופסאות. תשובת Staff עושה גם את שמונת הדברים האלה, ועושה אותם בקול:</p>
<ol>
<li><strong>מובילה את העמימות.</strong> אתה שואל מי המשתמשים, ושואל על סקייל (מספר ה-series, קצב ה-ingest), retention, דפוסי query, תקציב וגודל צוות. אחר כך אתה <em>מצהיר על הנחות</em> וממשיך. אתה מוביל והמראיין עוקב.</li>
<li><strong>קובעת עדיפויות.</strong> דרישות functional ו-non-functional (availability, latency, עלות), ו-non-goals מפורשים.</li>
<li><strong>מתחילה מ-design פשוט מקצה לקצה</strong>, ורק אז צוללת לחלקים המסוכנים: hot spots ב-ingest, high cardinality, replication בין regions.</li>
<li><strong>קוראת ל-trade-offs בשם ומחליטה.</strong> "Mimir מול שירות מנוהל: מתחת ל-X series המנוהל מנצח בגלל עלות ה-on-call; הייתי בוחר...", ואף פעם לא "it depends" בלי החלטה.</li>
<li><strong>מכסה failure modes.</strong> נפילת region, tenant רועש, deploy גרוע של ה-ingester, ומערכת המטריקות עצמה למטה בזמן incident (מי מנטר את המנטר?).</li>
<li><strong>מדברת על עלות.</strong> דולרים לחודש בחישוב גס, מה מניע את רוב העלות, ומנוף אחד להוריד אותה.</li>
<li><strong>נותנת migration path</strong> מה-Prometheus של היום, אחד לכל cluster, לפלטפורמה החדשה, בשלבים ועם dual-running.</li>
<li><strong>חושבת על הארגון.</strong> מי מתפעל, מה צוותים צריכים לשנות, ואיך מגלגלים את זה ומניעים אימוץ.</li>
</ol>
<blockquote>⚠️ טיפ: סעיפים 6-8 הם המקום שבו תשובות Senior ו-Staff הכי שונות. הרבה מהנדסים חזקים מתכננים מערכת יעד יפהפייה ולא מזכירים עלות, מיגרציה או מי מתפעל אותה, וזה נקרא כ-Senior. תרגל עם ה-cases ב-<code>#/interview</code> והוסף את שלושת הסעיפים האלה לכל אחד.</blockquote>
<p>בסבב הזה הבעיה מומצאת. בסבב הבא היא שלך.</p>`
      }
    },
    {
      h: { en: "Your project and your stories", he: "הפרויקט שלך והסיפורים שלך" },
      body: {
        en: `<p>In the <strong>past project deep dive</strong> you present one project for ~45 minutes, and the interviewers drill into it. Don't pick the most impressive technology. Pick the project that shows Staff scope: several teams, a vague start, real trade-offs and a measurable result. Then prepare five things:</p>
<ul>
<li>A 2-minute summary: the problem, why it mattered (in numbers), your role, the outcome.</li>
<li>A diagram that you can draw from memory, before and after.</li>
<li>The 2-3 hardest decisions, with the options you rejected and why.</li>
<li>What went wrong, and what you'd do differently.</li>
<li>Your own contribution next to the team's. Say "we" for the team's work and "I" for your decisions, and be precise.</li>
</ul>
<p>Expect the questions to continue until they reach the edge of your knowledge. That's their job, not a sign that you're failing. "I don't know, here's how I'd find out" is a fine answer.</p>
<p>In the <strong>behavioral or leadership</strong> rounds, answer in <strong>STAR</strong>: Situation, Task, Action, Result. For Staff, add <strong>scope signals</strong>: how many teams, how much money or traffic, how long it took, who you had to convince, and what changed in the organisation afterwards.</p>
<p>Prepare 6-8 stories, so that together they cover conflict with a peer, influencing without authority, a failure or incident you owned, a hard trade-off, mentoring or sponsoring, saying no, driving a long project to completion, and changing your mind.</p>
<p>So you know what to show. It's just as useful to know what makes interviewers write "Senior" on the form.</p>`,
        he: `<p>ב-<strong>past project deep dive</strong> אתה מציג פרויקט אחד במשך כ-45 דקות, והמראיינים חופרים בו. אל תבחר את הטכנולוגיה הכי מרשימה. בחר את הפרויקט שמראה scope של Staff: כמה צוותים, התחלה עמומה, trade-offs אמיתיים ותוצאה מדידה. אחר כך הכן חמישה דברים:</p>
<ul>
<li>סיכום של 2 דקות: הבעיה, למה היא הייתה חשובה (במספרים), התפקיד שלך, התוצאה.</li>
<li>דיאגרמה שאתה יכול לצייר מהזיכרון, לפני ואחרי.</li>
<li>שתיים או שלוש ההחלטות הכי קשות, עם האופציות שדחית ולמה.</li>
<li>מה השתבש, ומה היית עושה אחרת.</li>
<li>התרומה שלך ליד זו של הצוות. אמור "אנחנו" על עבודת הצוות ו"אני" על ההחלטות שלך, והיה מדויק.</li>
</ul>
<p>השאלות ימשיכו עד שהן יגיעו לקצה הידע שלך. זו העבודה של המראיינים, לא סימן שאתה נכשל. "אני לא יודע, ככה הייתי בודק" היא תשובה טובה לגמרי.</p>
<p>בסבבי <strong>behavioral</strong> או leadership ענה לפי <strong>STAR</strong>, כלומר Situation, Task, Action, Result. ל-Staff הוסף <strong>scope signals</strong>: כמה צוותים, כמה כסף או תעבורה, כמה זמן זה לקח, את מי היית צריך לשכנע, ומה השתנה בארגון אחר כך.</p>
<p>הכן בין 6 ל-8 סיפורים, כך שיחד הם יכסו קונפליקט עם peer, השפעה בלי סמכות, כישלון או incident שלקחת עליו בעלות, trade-off קשה, mentoring או sponsoring, להגיד לא, להוביל פרויקט ארוך עד הסוף, ולשנות את דעתך.</p>
<p>אז אתה יודע מה להראות. מועיל לא פחות לדעת מה גורם למראיינים לכתוב "Senior" בטופס.</p>`
      }
    },
    {
      h: { en: "Why strong candidates get levelled down, and a 2-week plan", he: "למה מועמדים חזקים מקבלים level נמוך יותר, ותוכנית לשבועיים" },
      body: {
        en: `<p>These are the usual reasons. None of them means that the candidate is weak. In most cases the scope existed and stayed invisible:</p>
<ul>
<li><strong>Waiting to be led.</strong> Asking "what should I do next?" in system design instead of driving the agenda.</li>
<li><strong>No decisions.</strong> Listing options and saying "it depends", without choosing and explaining why.</li>
<li><strong>Target state only.</strong> No cost, no migration path, nothing about operations.</li>
<li><strong>Team-sized stories.</strong> Every example stays inside one team, with no influence on others and no result at the level of the organisation.</li>
<li><strong>"We" everywhere.</strong> The interviewer can't find what <em>you</em> did.</li>
<li><strong>No failure stories</strong>, or failures that were somebody else's fault. Staff candidates are expected to own mistakes and show what they changed.</li>
<li><strong>Gaps in depth.</strong> Hand-waving at "what exactly happens when the Kafka leader for that partition dies?"</li>
</ul>
<p>All of these can be fixed with practice. Here is a <strong>2-week plan</strong> that uses this app. The days alternate between collecting material and saying it out loud, because an answer that you've only read tends to fall apart when you speak:</p>
<table><tr><th>Days</th><th>Focus</th><th>Where</th></tr>
<tr><td>1-2</td><td>Re-read the Staff track; write your 8 STAR stories with scope numbers</td><td><code>#/track/staff</code></td></tr>
<tr><td>3-6</td><td>One system design case per day out loud, 45 min, adding cost + migration + org impact sections</td><td><code>#/interview</code></td></tr>
<tr><td>7</td><td>Prepare the past-project deep dive: summary, diagram, 3 decisions, what went wrong</td><td>this lesson + <code>#/lesson/staff-design-docs</code></td></tr>
<tr><td>8-9</td><td>Depth refresh on your claimed areas (K8s, networking, data, reliability)</td><td>Kubernetes, Networking, Data, Reliability tracks</td></tr>
<tr><td>10-11</td><td>Mock interviews with a peer: one design, one behavioral, one deep dive</td><td><code>#/interview</code></td></tr>
<tr><td>12</td><td>Coding/practical warm-up (keep the Senior bar)</td><td><code>#/interview</code> coding problems</td></tr>
<tr><td>13-14</td><td>Review notes, sleep, prepare questions for them (team scope, Staff expectations, on-call)</td><td>—</td></tr></table>
<p>Let's return to the email. That candidate designed a working system and told good stories, but nobody heard about cost, migration, other teams, or the candidate's own decisions. If you do only one exercise today, take your best project and write one line about each of these. For the stories themselves, <a href="#/lesson/staff-influence">leading without authority</a> and <a href="#/lesson/staff-migrations-at-scale">migrations at scale</a> show what Staff scope looks like in real work.</p>`,
        he: `<p>אלה הסיבות הרגילות. אף אחת מהן לא אומרת שהמועמד חלש. ברוב המקרים ה-scope היה קיים ונשאר בלתי נראה:</p>
<ul>
<li><strong>מחכים שיובילו אותך.</strong> שואלים "מה לעשות עכשיו?" ב-system design במקום להוביל את סדר היום.</li>
<li><strong>אין החלטות.</strong> מונים אופציות ואומרים "it depends", בלי לבחור ולהסביר למה.</li>
<li><strong>רק מצב יעד.</strong> בלי עלות, בלי migration path, ובלי מילה על תפעול.</li>
<li><strong>סיפורים בגודל צוות.</strong> כל דוגמה נשארת בתוך צוות אחד, בלי השפעה על אחרים ובלי תוצאה ברמת הארגון.</li>
<li><strong>"אנחנו" בכל מקום.</strong> המראיין לא מצליח למצוא מה <em>אתה</em> עשית.</li>
<li><strong>אין סיפורי כישלון</strong>, או שיש רק כישלונות שמישהו אחר אשם בהם. ממועמדי Staff מצפים לקחת בעלות על טעויות ולהראות מה שינו.</li>
<li><strong>פערי עומק.</strong> נפנופי ידיים מול השאלה "מה בדיוק קורה כשה-Kafka leader של ה-partition הזה מת?"</li>
</ul>
<p>את כל אלה אפשר לתקן בתרגול. הנה <strong>תוכנית לשבועיים</strong> שמשתמשת באפליקציה הזאת. הימים מתחלפים בין איסוף חומר לבין לומר אותו בקול, כי תשובה שרק קראת נוטה להתפרק כשמדברים:</p>
<table><tr><th>ימים</th><th>פוקוס</th><th>איפה</th></tr>
<tr><td>1-2</td><td>לקרוא שוב את מסלול ה-Staff; לכתוב את 8 סיפורי ה-STAR שלך עם מספרי scope</td><td><code>#/track/staff</code></td></tr>
<tr><td>3-6</td><td>Case אחד של system design ביום בקול רם, 45 דקות, עם סעיפי עלות + מיגרציה + org impact</td><td><code>#/interview</code></td></tr>
<tr><td>7</td><td>להכין את ה-past-project deep dive: סיכום, דיאגרמה, 3 החלטות, מה השתבש</td><td>השיעור הזה + <code>#/lesson/staff-design-docs</code></td></tr>
<tr><td>8-9</td><td>רענון עומק בתחומים שאתה טוען שאתה חזק בהם (K8s, networking, data, reliability)</td><td>מסלולי Kubernetes, Networking, Data, Reliability</td></tr>
<tr><td>10-11</td><td>Mock interviews עם חבר: design אחד, behavioral אחד, deep dive אחד</td><td><code>#/interview</code></td></tr>
<tr><td>12</td><td>חימום coding/פרקטי (שומרים על הרף של Senior)</td><td>בעיות ה-coding ב-<code>#/interview</code></td></tr>
<tr><td>13-14</td><td>לעבור על הסיכומים, לישון, להכין שאלות אליהם (scope של הצוות, ציפיות מ-Staff, on-call)</td><td>—</td></tr></table>
<p>בחזרה למייל. המועמד הזה תכנן מערכת שעובדת וסיפר סיפורים טובים, אבל אף אחד לא שמע על עלות, על מיגרציה, על צוותים אחרים, או על ההחלטות שלו עצמו. אם תעשה היום רק תרגיל אחד, קח את הפרויקט הכי טוב שלך וכתוב שורה אחת על כל אחד מאלה. לסיפורים עצמם, השיעורים <a href="#/lesson/staff-influence">להוביל בלי סמכות</a> וגם <a href="#/lesson/staff-migrations-at-scale">מיגרציות בסקייל</a> מראים איך scope של Staff נראה בעבודה אמיתית.</p>`
      }
    }
  ],
  diagram: "Staff system design, 45 min:\n 0-7   clarify + state assumptions (YOU drive)\n 7-12  requirements + non-goals + rough numbers\n12-22  simple end-to-end design\n22-35  deep dives on the riskiest parts + trade-offs DECIDED\n35-42  failure modes, cost/month, migration path, who operates it\n42-45  what you'd do next / open risks",
  handsOn: [
    { cmd: "cp docs/templates/star-story.md interview-prep/stories/03-slo-program.md", what: { en: "Write each STAR story in a file with a 'Scope' line (teams, $, traffic, duration) and a 'Result' line with numbers — then practise saying it in under 3 minutes.", he: "כותבים כל סיפור STAR בקובץ עם שורת 'Scope' (צוותים, דולרים, תעבורה, משך) ושורת 'Result' עם מספרים — ואז מתרגלים להגיד אותו בפחות מ-3 דקות." } },
    { cmd: "git log --author=\"$(git config user.email)\" --since=\"2 years ago\" --pretty=format:'%ad %s' --date=short | grep -iE 'migrat|rfc|adr|slo|postmortem' | head -40", what: { en: "Mine your own history for Staff-scope evidence (migrations, RFCs, ADRs, SLO work) to pick the best deep-dive project and recall real dates and numbers.", he: "כורים את ההיסטוריה שלך כדי למצוא ראיות ל-scope של Staff (מיגרציות, RFCs, ADRs, עבודת SLO) — כדי לבחור את פרויקט ה-deep dive הכי טוב ולזכור תאריכים ומספרים אמיתיים." } },
    { cmd: "kubectl get ns --no-headers | wc -l; kubectl get deploy -A --no-headers | wc -l", what: { en: "Collect real scale numbers from a cluster you ran (namespaces, Deployments) so your stories say '140 services across 9 teams', not 'a lot of services'.", he: "אוספים מספרי סקייל אמיתיים מ-cluster שהרצת (namespaces, Deployments) כדי שהסיפורים שלך יגידו '140 שירותים ב-9 צוותים' ולא 'הרבה שירותים'." } }
  ],
  mnemonic: {
    en: "\"Drive, Decide, Fail, Cost, Migrate, Org\" — the six things a Staff system design must show. For stories: STAR + Scope.",
    he: "\"Drive, Decide, Fail, Cost, Migrate, Org\" — ששת הדברים ש-system design ברמת Staff חייב להראות. לסיפורים: STAR + Scope."
  },
  pitfalls: [
    { en: "Preparing only system design and coding. At Staff level the deep dive and behavioral rounds often decide the level.", he: "להתכונן רק ל-system design ו-coding. ברמת Staff ה-deep dive וסבבי ה-behavioral הרבה פעמים מכריעים את ה-level." },
    { en: "Choosing the most technically impressive project for the deep dive instead of the one with the widest scope and clearest personal role.", he: "לבחור ל-deep dive את הפרויקט הכי מרשים טכנית במקום את זה עם ה-scope הכי רחב והתפקיד האישי הכי ברור." },
    { en: "Over-rotating to leadership and getting soft on depth. Staff loops still drill into internals; 'my team handled that part' loses points.", he: "להגזים בצד ה-leadership ולהתרכך בעומק. לופים של Staff עדיין חופרים ב-internals; 'הצוות שלי טיפל בחלק הזה' מוריד נקודות." }
  ],
  interview: [
    {
      q: { en: "Design an internal Kubernetes platform for 150 service teams. (What would a Staff-level answer include that a Senior one might not?)", he: "תתכנן פלטפורמת Kubernetes פנימית ל-150 צוותי שירות. (מה תשובה ברמת Staff תכלול שתשובת Senior אולי לא?)" },
      a: { en: "Beyond clusters, networking, GitOps and autoscaling: clarifying the real problem (deploy speed? cost? reliability?), multi-tenancy model and its trade-offs, golden paths and what's self-service vs paved, failure modes (control-plane outage, bad platform release hitting 150 teams — so progressive platform rollouts), cost model and chargeback, a migration plan from today's state with dual-running, the platform team's size and on-call, adoption strategy (carrots first), and the success metrics (lead time, pages per team, cost per service).", he: "מעבר ל-clusters, networking, GitOps ו-autoscaling: הבהרת הבעיה האמיתית (מהירות deploy? עלות? reliability?), מודל multi-tenancy וה-trade-offs שלו, golden paths ומה self-service מול paved, failure modes (נפילת control plane, release גרוע של הפלטפורמה שפוגע ב-150 צוותים — ולכן progressive rollout לפלטפורמה), מודל עלויות ו-chargeback, תוכנית מיגרציה מהמצב הנוכחי עם dual-running, גודל צוות ה-platform וה-on-call שלו, אסטרטגיית אימוץ (קודם גזר), ומדדי הצלחה (lead time, pages per team, עלות לשירות)." }
    },
    {
      q: { en: "What's the biggest technical mistake you made, and what changed because of it?", he: "מה הטעות הטכנית הכי גדולה שעשית, ומה השתנה בעקבותיה?" },
      a: { en: "Pick a real, meaningful mistake with impact (e.g. approving a Kafka partition-key design that caused hot partitions at 10× scale). Own it without blaming others, explain how you detected and mitigated it, and — the Staff signal — the systemic change you drove afterwards (a schema/partition review step in the RFC template, a load-test gate in PRR) that prevented the class of problem for other teams.", he: "בוחרים טעות אמיתית ומשמעותית עם impact (למשל אישרת design של partition key ב-Kafka שגרם ל-hot partitions בסקייל פי 10). לוקחים בעלות בלי להאשים אחרים, מסבירים איך זיהית ועשית mitigation, ו — ה-signal של Staff — השינוי המערכתי שהובלת אחר כך (שלב review ל-schema/partition בתבנית ה-RFC, שער load-test ב-PRR) שמנע את סוג הבעיה הזה גם מצוותים אחרים." }
    }
  ],
  quiz: [
    {
      q: { en: "Which behaviour in a system design round most often signals Senior rather than Staff?", he: "איזו התנהגות בסבב system design הכי הרבה פעמים משדרת Senior ולא Staff?" },
      options: [
        { en: "Stating assumptions and moving on", he: "להצהיר על הנחות ולהמשיך" },
        { en: "Designing only the target state with no cost, migration or ownership story", he: "לתכנן רק את מצב היעד בלי עלות, מיגרציה או סיפור בעלות" },
        { en: "Choosing between trade-offs and justifying it", he: "לבחור בין trade-offs ולנמק" },
        { en: "Discussing failure modes", he: "לדון ב-failure modes" }
      ],
      answer: 1,
      explain: { en: "Cost, migration path and who operates it are the org-level dimensions that distinguish Staff answers.", he: "עלות, migration path ומי מתפעל הם הממדים הארגוניים שמבדילים תשובות Staff." }
    },
    {
      q: { en: "In a STAR answer for a Staff role, what should you add?", he: "מה כדאי להוסיף לתשובת STAR לתפקיד Staff?" },
      options: [
        { en: "More technical jargon", he: "יותר ז'רגון טכני" },
        { en: "Scope signals: number of teams, money/traffic, duration, who you influenced, what changed org-wide", he: "Scope signals: מספר צוותים, כסף/תעבורה, משך, את מי השפעת, מה השתנה בארגון" },
        { en: "Your full CV", he: "את קורות החיים המלאים" },
        { en: "Only the Result", he: "רק את ה-Result" }
      ],
      answer: 1,
      explain: { en: "Level is judged by scope and impact; make them explicit and quantified.", he: "ה-level נקבע לפי scope ו-impact; תהפוך אותם למפורשים ומכומתים." }
    },
    {
      q: { en: "What is the past project deep dive mainly testing?", he: "מה בעיקר בודק ה-past project deep dive?" },
      options: [
        { en: "Presentation design skills", he: "כישורי עיצוב מצגות" },
        { en: "Whether you can recite documentation", he: "אם אתה יכול לדקלם דוקומנטציה" },
        { en: "Real scope, your personal decisions and trade-offs, and depth under drilling", he: "Scope אמיתי, ההחלטות וה-trade-offs האישיים שלך, ועומק תחת חקירה" },
        { en: "How many tools you've used", he: "בכמה כלים השתמשת" }
      ],
      answer: 2,
      explain: { en: "Interviewers drill until they find the edge of your knowledge and separate your role from the team's.", he: "המראיינים חופרים עד שהם מוצאים את קצה הידע שלך ומפרידים בין התפקיד שלך לשל הצוות." }
    }
  ],
  related: ["staff-influence", "staff-design-docs", "staff-migrations-at-scale", "staff-large-incidents"]
});

/* ---------------- Glossary ---------------- */
[
  ["Design doc / RFC", "A written proposal for a non-trivial change (context, goals, non-goals, options, decision, risks, rollout, rollback); an RFC is one opened for broad formal review.", "הצעה כתובה לשינוי לא טריוויאלי (context, goals, non-goals, אופציות, החלטה, סיכונים, rollout, rollback); RFC הוא כזה שנפתח ל-review פורמלי רחב.", "staff-design-docs"],
  ["ADR", "Architecture Decision Record: a one-page, immutable record of one decision, its context and consequences, stored next to the code; superseded, never edited.", "Architecture Decision Record: רשומה של עמוד אחד, immutable, של החלטה אחת, ההקשר וההשלכות שלה, שנשמרת ליד הקוד; מחליפים אותה, לא עורכים.", "staff-design-docs"],
  ["TCO", "Total Cost of Ownership: infrastructure plus the people, on-call, upgrades, hiring and exit cost of running something over its lifetime.", "Total Cost of Ownership: תשתית ועוד האנשים, ה-on-call, השדרוגים, הגיוס וה-exit cost של להריץ משהו לאורך כל חייו.", "staff-tech-strategy"],
  ["One-way door", "A decision that is expensive or impossible to reverse (core database, public API, multi-year commit); deserves slow, broad review. Most decisions are two-way doors.", "החלטה שיקר או בלתי אפשרי להחזיר (database ליבה, API ציבורי, commit רב-שנתי); מגיע לה review איטי ורחב. רוב ההחלטות הן two-way doors.", "staff-tech-strategy"],
  ["Tech radar", "A map of technologies in rings Adopt / Trial / Assess / Hold that makes technology choices deliberate and makes saying no impersonal.", "מפה של טכנולוגיות בטבעות Adopt / Trial / Assess / Hold שהופכת בחירות טכנולוגיות למכוונות ואת ה'לא' ללא-אישי.", "staff-tech-strategy"],
  ["PRR", "Production Readiness Review: a launch gate verifying a service can be operated — SLOs, alerts with runbooks, capacity, rollback, dependencies, backups, ownership.", "Production Readiness Review: שער launch שמוודא שאפשר לתפעל שירות — SLOs, alerts עם runbooks, capacity, rollback, תלויות, backups, בעלות.", "staff-production-readiness"],
  ["Toil", "Manual, repetitive, automatable operational work with no enduring value that grows with the service; SRE practice caps it at 50% of a team's time.", "עבודה תפעולית ידנית, חוזרת, שאפשר לאטמט, בלי ערך מתמשך, שגדלה עם השירות; בפרקטיקת SRE מגבילים אותה ל-50% מזמן הצוות.", "staff-production-readiness"],
  ["SEV level", "A predefined incident severity (SEV1 = core flow down for many customers … SEV4 = near miss) based on user impact, which sets who is paged and how comms run.", "חומרת incident מוגדרת מראש (SEV1 = flow מרכזי למטה להרבה לקוחות … SEV4 = near miss) לפי impact על משתמשים, שקובעת את מי מעירים ואיך מתנהלת התקשורת.", "staff-large-incidents"],
  ["Strangler fig", "Migration pattern: route traffic through a layer in front of the old system and move functionality to the new one slice by slice until the old one can be deleted.", "דפוס מיגרציה: מנתבים תעבורה דרך שכבה מול המערכת הישנה ומעבירים פונקציונליות לחדשה פרוסה אחרי פרוסה, עד שאפשר למחוק את הישנה.", "staff-migrations-at-scale"],
  ["Codemod", "An automated code transformation (often opened as PRs for each team) used to migrate many repos at once — e.g. swapping a client library.", "טרנספורמציית קוד אוטומטית (לרוב נפתחת כ-PRs לכל צוות) שמשמשת להעביר הרבה repos בבת אחת — למשל החלפת ספריית client.", "staff-migrations-at-scale"],
  ["BLUF", "Bottom Line Up Front: writing style that puts the decision or ask in the first lines, then the why, then details — the default for executive communication.", "Bottom Line Up Front: סגנון כתיבה שבו ההחלטה או הבקשה בשורות הראשונות, אחר כך הלמה ואז הפרטים — ברירת המחדל לתקשורת עם הנהלה.", "staff-influence"],
  ["Disagree and commit", "Argue openly while a decision is open; once made, support it fully and reopen only with new data.", "חולקים בגלוי כל עוד ההחלטה פתוחה; ברגע שהתקבלה, תומכים בה עד הסוף ופותחים מחדש רק עם דאטה חדש.", "staff-influence"]
].forEach(([term, en, he, lesson]) => window.INFRA.glossary.push({ term, track: "staff", def: { en, he }, lesson }));
