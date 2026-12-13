// Everyday Infra Math, part 2: availability math, probability for on-call, statistics for dashboards
window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };

/* ============================== AVAILABILITY MATH ============================== */
INFRA.lessons.push({
  id: "math-availability-nines",
  track: "math",
  order: 4,
  icon: "🧮",
  level: 2,
  minutes: 13,
  title: {
    en: "Availability math: nines, chains and redundancy",
    he: "מתמטיקה של זמינות: nines, שרשראות ו-redundancy"
  },
  tldr: {
    en: "Serial dependencies multiply (five services at 99.9% give ~99.5%), parallel replicas give 1 − (1 − a)^n only if they fail independently, capacity must survive losing a whole AZ, and A = MTBF / (MTBF + MTTR) says the cheapest nine is usually a faster recovery, not fewer failures.",
    he: "תלויות בטור מוכפלות (חמישה שירותים של 99.9% נותנים ~99.5%), replicas במקביל עוזרים רק אם הם נופלים באופן בלתי תלוי, ה-capacity חייב לשרוד נפילה של AZ שלם, והיחס בין MTBF ל-MTTR מראה שה-nine הזול ביותר הוא בדרך כלל התאוששות מהירה יותר, לא פחות תקלות."
  },
  analogy: {
    en: "A relay race where every runner has a 0.1% chance of dropping the baton: the more runners in the chain, the more likely the race is lost, even though each runner is excellent. Redundancy is giving each leg two runners, which only helps if they didn't eat the same bad sandwich the night before. And MTTR is how fast a dropped baton gets picked up: a team that picks it up in two seconds barely loses time, whatever its drop rate.",
    he: "מרוץ שליחים שבו לכל רץ יש סיכוי של 0.1% להפיל את המקל: ככל שיש יותר רצים בשרשרת, גדל הסיכוי להפסיד, גם אם כל רץ בנפרד מצוין. Redundancy זה לשים שני רצים על כל מקטע, וזה עוזר רק אם הם לא אכלו את אותו כריך מקולקל בערב הקודם. ו-MTTR זה כמה מהר מרימים מקל שנפל: קבוצה שמרימה אותו תוך שתי שניות כמעט לא מפסידה זמן, לא משנה כמה פעמים הוא נופל."
  },
  sections: [
    {
      h: { en: "Nines to minutes: say which month you mean", he: "מ-nines לדקות: תגיד לאיזה חודש אתה מתכוון" },
      body: {
        en: `<p>Downtime allowed = <code>(1 − A) × window</code>. The only trap is the window. A year here is 365.25 days (8,766 h). "A month" is either <strong>30 days</strong> (43,200 min, what most SLO tools use as a rolling window) or <strong>730 h</strong> (43,800 min, one twelfth of a year, what many reference tables use):</p>
<table><tr><th>A</th><th>Per year</th><th>Per 30-day month</th><th>Per 730 h month</th><th>Per week</th></tr>
<tr><td>99%</td><td>87.7 h</td><td>7.2 h</td><td>7.3 h</td><td>1.68 h</td></tr>
<tr><td>99.5%</td><td>43.8 h</td><td>3.6 h</td><td>3.65 h</td><td>50.4 min</td></tr>
<tr><td>99.9%</td><td>8.77 h</td><td>43.2 min</td><td>43.8 min</td><td>10.1 min</td></tr>
<tr><td>99.95%</td><td>4.38 h</td><td>21.6 min</td><td>21.9 min</td><td>5.04 min</td></tr>
<tr><td>99.99%</td><td>52.6 min</td><td>4.32 min</td><td>4.38 min</td><td>1.01 min</td></tr>
<tr><td>99.999%</td><td>5.26 min</td><td>25.9 s</td><td>26.3 s</td><td>6.05 s</td></tr></table>
<pre>99.9%, 30 days : 0.001 × 30 × 24 × 60 = 0.001 × 43,200 = 43.2 min
99.9%, 730 h   : 0.001 × 730 × 60     = 0.001 × 43,800 = 43.8 min</pre>
<p>The 0.6-minute gap doesn't matter for engineering, but it matters in a contract: cloud SLAs are measured per <em>calendar</em> month (28-31 days), your SLO tool usually over a rolling 28 or 30 days. Write the window next to the number. The basic table and how to choose an SLO live in <strong>rel-sli-slo-sla</strong>; here we do the arithmetic that sits on top of it.</p>`,
        he: `<p>ה-downtime המותר שווה ל-<code>(1 − A) × window</code>. המלכודת היחידה היא החלון. שנה כאן היא 365.25 ימים (8,766 שעות). "חודש" הוא או <strong>30 יום</strong> (43,200 דקות, מה שרוב כלי ה-SLO משתמשים בו כחלון מתגלגל) או <strong>730 שעות</strong> (43,800 דקות, שנים-עשר של שנה, מה שהרבה טבלאות מפורסמות משתמשות בו):</p>
<table><tr><th>A</th><th>בשנה</th><th>בחודש של 30 יום</th><th>בחודש של 730 שעות</th><th>בשבוע</th></tr>
<tr><td>99%</td><td>87.7 h</td><td>7.2 h</td><td>7.3 h</td><td>1.68 h</td></tr>
<tr><td>99.5%</td><td>43.8 h</td><td>3.6 h</td><td>3.65 h</td><td>50.4 min</td></tr>
<tr><td>99.9%</td><td>8.77 h</td><td>43.2 min</td><td>43.8 min</td><td>10.1 min</td></tr>
<tr><td>99.95%</td><td>4.38 h</td><td>21.6 min</td><td>21.9 min</td><td>5.04 min</td></tr>
<tr><td>99.99%</td><td>52.6 min</td><td>4.32 min</td><td>4.38 min</td><td>1.01 min</td></tr>
<tr><td>99.999%</td><td>5.26 min</td><td>25.9 s</td><td>26.3 s</td><td>6.05 s</td></tr></table>
<pre>99.9%, 30 days : 0.001 × 30 × 24 × 60 = 0.001 × 43,200 = 43.2 min
99.9%, 730 h   : 0.001 × 730 × 60     = 0.001 × 43,800 = 43.8 min</pre>
<p>הפער של 0.6 דקות לא משנה הנדסית, אבל הוא משנה בחוזה: SLA של ענן נמדד לפי חודש <em>קלנדרי</em> (28 עד 31 יום), וכלי ה-SLO שלך בדרך כלל על חלון מתגלגל של 28 או 30 יום. תכתוב את החלון ליד המספר. הטבלה הבסיסית ואיך בוחרים SLO נמצאות ב-<strong>rel-sli-slo-sla</strong>, וכאן אנחנו עושים את החשבון שבא מעליהן.</p>`
      }
    },
    {
      h: { en: "Serial chains multiply, and your SLO can't beat them", he: "שרשרת בטור מוכפלת, וה-SLO שלך לא יכול לנצח אותה" },
      body: {
        en: `<p>If a request needs <em>every</em> component to work (a hard dependency), availabilities multiply:</p>
<pre>A_chain = A1 × A2 × ... × An

5 services at 99.9%:  0.999^5 = 0.99501  →  ~99.5%
downtime (30 days):   (1 − 0.99501) × 43,200 = 215.6 min   (vs 43.2 min for one)</pre>
<p>Five "three nines" services make one "two and a half nines" product: five times the downtime. Quick estimate: for small failure rates, the <em>unavailabilities add</em> (5 × 0.1% ≈ 0.5%).</p>
<p>The same rule caps your own promise. Say checkout hard-depends on a cloud load balancer (99.99% SLA), a managed database (99.95%) and an internal auth service (99.9%):</p>
<pre>0.9999 × 0.9995 × 0.999 = 0.99840   →  ~99.84%  (69 min / 30 days)
add your own code at 99.95%:  0.99840 × 0.9995 = 0.99790  →  ~99.79%</pre>
<p>A 99.9% SLO on top of that is wishful thinking. You have three honest options: lower the SLO, remove a dependency from the critical path, or turn a hard dependency into a <strong>soft</strong> one. A soft dependency has a fallback (cached auth tokens, a stale price list, "recommendations unavailable"), so its failure doesn't fail the request and it drops out of the product.</p>
<blockquote>💡 Real world: vendors usually beat their SLA, so the product above is a pessimistic bound. But the SLA is the number you can defend in a review; plan with it, and measure the real dependency availability from your own client-side metrics.</blockquote>`,
        he: `<p>אם בקשה צריכה ש<em>כל</em> רכיב יעבוד (hard dependency), הזמינויות מוכפלות:</p>
<pre>A_chain = A1 × A2 × ... × An

5 services at 99.9%:  0.999^5 = 0.99501  →  ~99.5%
downtime (30 days):   (1 − 0.99501) × 43,200 = 215.6 min   (vs 43.2 min for one)</pre>
<p>חמישה שירותים של "שלוש תשיעיות" יוצרים מוצר אחד של "שתיים וחצי": פי חמישה downtime. הערכה מהירה: כשאחוזי הכשל קטנים, <em>אי-הזמינויות מתחברות</em> (<code>5 × 0.1% ≈ 0.5%</code>).</p>
<p>אותו כלל שם תקרה על ההבטחה שלך. נניח ש-checkout תלוי באופן קשיח ב-load balancer של הענן (SLA של 99.99%), ב-database מנוהל (99.95%) ובשירות auth פנימי (99.9%):</p>
<pre>0.9999 × 0.9995 × 0.999 = 0.99840   →  ~99.84%  (69 min / 30 days)
add your own code at 99.95%:  0.99840 × 0.9995 = 0.99790  →  ~99.79%</pre>
<p>SLO של 99.9% מעל זה הוא משאלת לב. יש לך שלוש אפשרויות כנות: להוריד את ה-SLO, להוציא תלות מהנתיב הקריטי, או להפוך hard dependency ל-<strong>soft</strong>. ל-soft dependency יש fallback (tokens של auth ב-cache, מחירון ישן, "המלצות לא זמינות כרגע"), כך שהנפילה שלה לא מפילה את הבקשה והיא יוצאת מהמכפלה.</p>
<blockquote>💡 מהשטח: ספקים בדרך כלל עומדים ביותר מה-SLA שלהם, אז המכפלה למעלה היא חסם פסימי. אבל ה-SLA הוא המספר שאתה יכול להגן עליו בדיון, אז תתכנן לפיו ותמדוד את הזמינות האמיתית של כל תלות מה-metrics בצד הלקוח שלך.</blockquote>`
      }
    },
    {
      h: { en: "Parallel redundancy, and the word \"independent\"", he: "Redundancy במקביל, והמילה \"בלתי תלוי\"" },
      body: {
        en: `<p>If any one of n replicas can serve the request, the system is down only when <em>all</em> are down:</p>
<pre>A_parallel = 1 − (1 − a)^n

2 replicas at 99.5%:  1 − 0.005² = 1 − 0.000025 = 99.9975%</pre>
<p>That formula assumes the replicas fail <strong>independently</strong>. Real outages are full of common causes: the same config push, the same bad image, the same AZ, the same expired certificate. Model it by splitting each replica's downtime into a shared part and an independent part. Say 0.1% of the 0.5% is shared (one in five failures hits both):</p>
<pre>A = (1 − shared) × (1 − independent²)
  = (1 − 0.001) × (1 − 0.004²)
  = 0.999 × 0.999984 = 0.99898   →  ~99.90%   (not 99.9975%)</pre>
<p>The common-mode term dominates: adding a third replica changes almost nothing, removing the shared cause changes everything. That is why the redundancy checklist is about <em>separation</em>: spread across AZs, stage deploys and config changes replica by replica, automated certificate renewal, no single shared dependency behind "redundant" copies.</p>`,
        he: `<p>אם כל אחד מ-n replicas יכול לשרת את הבקשה, המערכת למטה רק כש<em>כולם</em> למטה:</p>
<pre>A_parallel = 1 − (1 − a)^n

2 replicas at 99.5%:  1 − 0.005² = 1 − 0.000025 = 99.9975%</pre>
<p>הנוסחה מניחה שה-replicas נופלים <strong>באופן בלתי תלוי</strong>. תקלות אמיתיות מלאות בסיבות משותפות: אותו config push, אותו image גרוע, אותו AZ, אותו certificate שפג תוקפו. אפשר למדל את זה כשמפצלים את ה-downtime של כל replica לחלק משותף ולחלק בלתי תלוי. נניח ש-0.1% מתוך ה-0.5% משותפים (אחת מכל חמש תקלות פוגעת בשניהם):</p>
<pre>A = (1 − shared) × (1 − independent²)
  = (1 − 0.001) × (1 − 0.004²)
  = 0.999 × 0.999984 = 0.99898   →  ~99.90%   (not 99.9975%)</pre>
<p>הרכיב המשותף שולט: replica שלישי כמעט לא משנה, והסרת הסיבה המשותפת משנה הכל. לכן ה-checklist של redundancy עוסק ב<em>הפרדה</em>: פיזור בין AZs, deploy ושינויי config בהדרגה replica אחרי replica, חידוש אוטומטי של certificates, ואף תלות משותפת אחת מאחורי עותקים "redundant".</p>`
      }
    },
    {
      h: { en: "N+1, N+2 and surviving an AZ", he: "N+1, N+2 ולשרוד נפילה של AZ" },
      body: {
        en: `<p>Redundancy is also a capacity question: after the failure, the survivors must carry the whole load. If peak needs N units, <strong>N+1</strong> survives one unit failing, <strong>N+2</strong> survives one failure while another unit is down for a deploy or maintenance.</p>
<p>For zones, the unit is a whole AZ. With load spread evenly over Z zones and k of them lost:</p>
<pre>max steady utilization = (Z − k) / Z × u_after

3 AZs, lose 1, survivors may hit 100%:  2/3 × 100% = 66.7%
3 AZs, lose 1, survivors stay ≤ 75%:    2/3 × 75%  = 50%
2 AZs, lose 1, survivors stay ≤ 75%:    1/2 × 75%  = 37.5%</pre>
<p>66.7% is the hard ceiling; 50% per AZ is the usual target because nobody wants to run at 100% CPU during an incident (latency climbs steeply long before that, see <strong>staff-queueing-tail-latency</strong>). In node terms: if peak needs 10 nodes, 3 AZs need 5 per AZ (15 total), so that any 2 AZs still hold 10.</p>
<blockquote>⚠️ Production tip: the HPA will try to add Pods after an AZ dies, but new nodes in the remaining zones take minutes and every other tenant is asking for them too. Pre-provisioned headroom is the part that works in the first 5 minutes. Check that Pods are really spread: a Deployment with 6 replicas and no <code>topologySpreadConstraints</code> can land 4 in one zone.</blockquote>`,
        he: `<p>Redundancy היא גם שאלה של capacity: אחרי הנפילה, מי שנשאר צריך לשאת את כל העומס. אם ה-peak צריך N יחידות, <strong>N+1</strong> שורד נפילה של יחידה אחת, ו-<strong>N+2</strong> שורד נפילה אחת בזמן שיחידה אחרת למטה בגלל deploy או תחזוקה.</p>
<p>ב-zones, היחידה היא AZ שלם. כשהעומס מפוזר שווה על Z zones ומאבדים k מהם:</p>
<pre>max steady utilization = (Z − k) / Z × u_after

3 AZs, lose 1, survivors may hit 100%:  2/3 × 100% = 66.7%
3 AZs, lose 1, survivors stay ≤ 75%:    2/3 × 75%  = 50%
2 AZs, lose 1, survivors stay ≤ 75%:    1/2 × 75%  = 37.5%</pre>
<p>66.7% זו התקרה הקשיחה, ו-50% לכל AZ זה היעד המקובל, כי אף אחד לא רוצה לרוץ על 100% CPU באמצע תקלה (ה-latency מטפס חזק הרבה לפני כן, ראה <strong>staff-queueing-tail-latency</strong>). במונחים של nodes: אם ה-peak צריך 10 nodes, עם 3 AZs צריך 5 בכל AZ (15 בסך הכל), כך שכל שני AZs עדיין מחזיקים 10.</p>
<blockquote>⚠️ טיפ לפרודקשן: ה-HPA ינסה להוסיף Pods אחרי שה-AZ נפל, אבל nodes חדשים ב-zones שנשארו לוקחים דקות, וכל שאר הלקוחות מבקשים אותם באותו רגע. Headroom שכבר קיים הוא מה שעובד ב-5 הדקות הראשונות. תבדוק שה-Pods באמת מפוזרים: Deployment עם 6 replicas בלי <code>topologySpreadConstraints</code> יכול להנחית 4 מהם באותו zone.</blockquote>`
      }
    },
    {
      h: { en: "MTBF and MTTR: the cheapest nine", he: "MTBF ו-MTTR: ה-nine הכי זול" },
      body: {
        en: `<pre>A = MTBF / (MTBF + MTTR)</pre>
<p>A service with an incident every 2 weeks (MTBF = 336 h) and 45 minutes to recover:</p>
<pre>baseline:            336 / (336 + 0.75)   = 99.777%
half as many failures: 672 / (672 + 0.75) = 99.889%
recover in 10 min:   336 / (336 + 0.167)  = 99.950%</pre>
<p>Halving the failure rate (a quarter's worth of hardening work, more tests, more reviews) buys less than cutting recovery from 45 to 10 minutes. And MTTR is made of steps you control directly:</p>
<pre>MTTR = detect + acknowledge + diagnose + mitigate
45 min = 10 (alert window) + 5 (page ack) + 20 (find the bad deploy) + 10 (manual rollback)
10 min =  2 (burn-rate alert) + 3 (ack)  +  2 (deploy marker on graph) +  3 (one-click rollback)</pre>
<p>Each line maps to a tool: fast burn-rate alerts, a reachable on-call, deploy annotations on dashboards, automated rollback and feature-flag kill switches. Failure prevention still matters, but the first nine is usually bought on the right-hand side of that sum.</p>`,
        he: `<pre>A = MTBF / (MTBF + MTTR)</pre>
<p>שירות עם תקלה כל שבועיים (MTBF = 336 h) ו-45 דקות להתאוששות:</p>
<pre>baseline:            336 / (336 + 0.75)   = 99.777%
half as many failures: 672 / (672 + 0.75) = 99.889%
recover in 10 min:   336 / (336 + 0.167)  = 99.950%</pre>
<p>להוריד את קצב התקלות בחצי (רבעון של עבודת hardening, עוד בדיקות, עוד reviews) קונה פחות מלקצר את ההתאוששות מ-45 ל-10 דקות. ו-MTTR בנוי משלבים שאתה שולט בהם ישירות:</p>
<pre>MTTR = detect + acknowledge + diagnose + mitigate
45 min = 10 (alert window) + 5 (page ack) + 20 (find the bad deploy) + 10 (manual rollback)
10 min =  2 (burn-rate alert) + 3 (ack)  +  2 (deploy marker on graph) +  3 (one-click rollback)</pre>
<p>כל שורה ממופה לכלי: התראות burn-rate מהירות, on-call זמין, סימון של deploys על ה-dashboards, rollback אוטומטי ו-kill switch ב-feature flags. מניעת תקלות עדיין חשובה, אבל את ה-nine הראשון בדרך כלל קונים בצד הימני של הסכום הזה.</p>`
      }
    },
    {
      h: { en: "Burn rate: where 14.4 comes from", he: "Burn rate: מאיפה מגיע ה-14.4" },
      body: {
        en: `<p>Burn rate = observed error ratio / allowed error ratio (1 − SLO). At burn rate b, a fraction of the budget disappears in a window:</p>
<pre>budget consumed = b × window / SLO period
time to empty   = SLO period / b

14.4 × 1 h / 720 h  = 2%    (empty in 30 / 14.4 = 2.1 days)  → page
 6   × 6 h / 720 h  = 5%                                    → page
 1   × 72 h / 720 h = 10%   (exactly on pace)               → ticket</pre>
<p>Work backwards: "page me if 2% of the month's budget burns within an hour" gives 0.02 × 720 / 1 = 14.4. That is why the numbers in the SRE workbook look odd; they are budget fractions, not magic. Each long window is paired with a short one (1 h with 5 min, 6 h with 30 min) so the alert stops firing a few minutes after recovery. The full alert rules are in <strong>rel-error-budgets</strong> and <strong>obs-slo-as-code</strong>; use the <em>slo</em> simulator to watch a budget drain.</p>
<blockquote>💡 Real world: with a 99.9% SLO, burn rate 14.4 means a 1.44% error ratio. A low-traffic service doing 2 requests/s has 600 requests in 5 minutes, so 9 failures cross 14.4 on the short window alone. Requiring the 1-hour window too (7,200 requests, ~104 failures) is what keeps a handful of unlucky requests from paging you.</blockquote>`,
        he: `<p>Burn rate = יחס השגיאות שנמדד חלקי יחס השגיאות המותר (<code>1 − SLO</code>). ב-burn rate של b, חלק מה-budget נעלם בכל חלון:</p>
<pre>budget consumed = b × window / SLO period
time to empty   = SLO period / b

14.4 × 1 h / 720 h  = 2%    (empty in 30 / 14.4 = 2.1 days)  → page
 6   × 6 h / 720 h  = 5%                                    → page
 1   × 72 h / 720 h = 10%   (exactly on pace)               → ticket</pre>
<p>תעבוד אחורה: "תעיר אותי אם 2% מה-budget החודשי נשרפים תוך שעה" נותן <code>0.02 × 720 / 1 = 14.4</code>. לכן המספרים ב-SRE workbook נראים מוזרים: הם חלקים מה-budget, לא קסם. כל חלון ארוך מוצמד לחלון קצר (שעה עם 5 דקות, 6 שעות עם 30 דקות), כך שההתראה נכבית כמה דקות אחרי ההתאוששות. חוקי ההתראה המלאים נמצאים ב-<strong>rel-error-budgets</strong> וב-<strong>obs-slo-as-code</strong>, ובסימולטור <em>slo</em> אפשר לראות budget מתרוקן.</p>
<blockquote>💡 מהשטח: עם SLO של 99.9%, burn rate של 14.4 פירושו יחס שגיאות של 1.44%. בשירות עם תעבורה נמוכה של 2 בקשות לשנייה יש 600 בקשות ב-5 דקות, אז 9 כישלונות מספיקים כדי לעבור את 14.4 בחלון הקצר לבדו. הדרישה שגם החלון של שעה יעבור את הסף (7,200 בקשות, ~104 כישלונות) היא מה שמונע page בגלל קומץ בקשות חסרות מזל.</blockquote>`
      }
    }
  ],
  diagram: `SERIAL (all must work)          PARALLEL (any one is enough)
client → LB → api → db         client → [replica A | replica B]
A = 0.9999 × 0.999 × 0.9995    A = 1 − (1 − a)^2   (independent only!)
  = 99.84%                     shared cause s:  A ≈ (1 − s) × (1 − i^2)

3 AZs, one lost:  each AZ ≤ 2/3 × u_after   →  ~50% steady at u_after = 75%
A = MTBF / (MTBF + MTTR)       burn b over window w:  b × w / period of budget`,
  handsOn: [
    {
      cmd: `python3 -c "for a in (99, 99.5, 99.9, 99.95, 99.99): u = 1 - a/100; print(f'{a}%  30d={u*43200:.1f} min  730h={u*43800:.1f} min  year={u*8766:.2f} h')"`,
      what: { en: "Print the downtime table for both month definitions; change the list to your own SLOs.", he: "מדפיס את טבלת ה-downtime לשתי ההגדרות של חודש. תחליף את הרשימה ב-SLOs שלך." }
    },
    {
      cmd: `python3 -c "import math; deps = [0.9999, 0.9995, 0.999]; a = math.prod(deps); print(f'chain {a:.5f}  = {(1-a)*43200:.0f} min/30d')"`,
      what: { en: "The ceiling your hard dependencies put on your SLO. Put in the SLAs of everything on your critical path.", he: "התקרה שה-hard dependencies שמים על ה-SLO שלך. תכניס את ה-SLA של כל מה שנמצא בנתיב הקריטי שלך." }
    },
    {
      cmd: `kubectl get pods -l app=checkout -o jsonpath='{range .items[*]}{.spec.nodeName}{"\\n"}{end}' | xargs -I{} kubectl get node {} -L topology.kubernetes.io/zone --no-headers | awk '{print $NF}' | sort | uniq -c`,
      what: { en: "Count a Deployment's Pods per zone. If one zone holds more than its share, losing it takes more than 1/3 of your capacity.", he: "סופר את ה-Pods של Deployment לפי zone. אם zone אחד מחזיק יותר מהחלק שלו, הנפילה שלו לוקחת יותר משליש מה-capacity." }
    },
    {
      cmd: `awk -F, 'NR > 1 { d += $3; n++ } END { printf "incidents=%d  MTTR=%.1f min\\n", n, d/n }' incidents.csv`,
      what: { en: "MTTR from an incident export (column 3 = minutes from start to mitigation). Track it per quarter, next to MTBF.", he: "MTTR מתוך ייצוא של תקלות (עמודה 3 = דקות מההתחלה ועד המיטיגציה). תעקוב אחריו כל רבעון, לצד ה-MTBF." }
    },
    {
      cmd: `(sum(rate(http_requests_total{code=~"5.."}[1h])) / sum(rate(http_requests_total[1h]))) / (1 - 0.999)`,
      what: { en: "PromQL: the current 1-hour burn rate for a 99.9% SLO. Above 14.4 means 2% of the monthly budget per hour.", he: "PromQL: ה-burn rate הנוכחי על חלון של שעה, ל-SLO של 99.9%. מעל 14.4 זה 2% מה-budget החודשי בכל שעה." }
    }
  ],
  mnemonic: {
    en: "\"Chains multiply, copies only help apart, recovery is the cheap nine.\" And: burn × window ÷ period = budget gone.",
    he: "\"שרשרת מוכפלת, עותקים עוזרים רק כשהם נפרדים, והתאוששות היא ה-nine הזול.\" ועוד: burn כפול חלון חלקי תקופה = כמה budget הלך."
  },
  pitfalls: [
    { en: "Promising an SLO higher than the product of your hard dependencies' SLAs. You will miss it every month unless you add fallbacks.", he: "להבטיח SLO גבוה מהמכפלה של ה-SLAs של ה-hard dependencies. תפספס אותו כל חודש, אלא אם תוסיף fallbacks." },
    { en: "Using <code>1 − (1 − a)^n</code> for replicas that share an AZ, a config pipeline or a certificate. The shared cause sets the real availability.", he: "להשתמש בנוסחה <code>1 − (1 − a)^n</code> ל-replicas שחולקים AZ, pipeline של config או certificate. הסיבה המשותפת היא שקובעת את הזמינות האמיתית." },
    { en: "Sizing for average load, or for peak with no AZ headroom: when a zone dies, the survivors hit 100% and the outage spreads to every zone.", he: "לתכנן לפי עומס ממוצע, או לפי peak בלי headroom ל-AZ: כש-zone נופל, מי שנשאר מגיע ל-100% והתקלה מתפשטת לכל ה-zones." },
    { en: "Mixing windows: comparing a 30-day SLO report with a calendar-month SLA, or a 43.8 min table with a 43.2 min budget, and arguing over the difference.", he: "לערבב חלונות: להשוות דוח SLO של 30 יום ל-SLA לפי חודש קלנדרי, או טבלה של 43.8 דקות ל-budget של 43.2 דקות, ולהתווכח על ההפרש." }
  ],
  interview: [
    {
      q: { en: "Your service calls 4 internal services in sequence, each with a 99.9% SLO. Product wants 99.95%. What do you say?", he: "השירות שלך קורא ל-4 שירותים פנימיים בטור, לכל אחד SLO של 99.9%. ה-Product רוצה 99.95%. מה אתה עונה?" },
      a: { en: "The chain alone gives 0.999^4 ≈ 99.6%, before my own code fails at all, so 99.95% is impossible as built. Options: make some calls soft with fallbacks or cached results, call them in parallel with timeouts and degrade instead of failing, ask the dependencies for a higher SLO where it is justified, or agree on 99.5% and spend the effort elsewhere.", he: "השרשרת לבדה נותנת <code>0.999^4 ≈ 99.6%</code>, עוד לפני שהקוד שלי נכשל בכלל, אז 99.95% בלתי אפשרי במבנה הזה. אפשרויות: להפוך חלק מהקריאות ל-soft עם fallbacks או תוצאות מה-cache, לקרוא להן במקביל עם timeouts ולהתדרדר בחן במקום להיכשל, לבקש SLO גבוה יותר מהתלויות כשזה מוצדק, או להסכים על 99.5% ולהשקיע את המאמץ במקום אחר." }
    },
    {
      q: { en: "How many nodes do you need per AZ if peak needs 12 nodes and you must survive one AZ out of 3?", he: "כמה nodes צריך בכל AZ אם ה-peak צריך 12 nodes וצריך לשרוד נפילה של AZ אחד מתוך 3?" },
      a: { en: "After losing an AZ, 2 zones must hold 12 nodes, so 6 per zone, 18 total, which is 12/18 = 66.7% at peak. If I also want the survivors at no more than ~75% during the incident, I need 12 / 0.75 = 16 nodes in 2 zones, so 8 per zone, 24 total, about 50% at peak.", he: "אחרי נפילה של AZ, שני zones צריכים להחזיק 12 nodes, כלומר 6 בכל zone ו-18 בסך הכל, וניצולת של <code>12/18 = 66.7%</code> ב-peak. אם אני רוצה גם שמי שנשאר לא יעבור ~75% בזמן התקלה, צריך 16 nodes בשני zones (<code>12 / 0.75 = 16</code>), כלומר 8 בכל zone ו-24 בסך הכל, בערך 50% ב-peak." }
    },
    {
      q: { en: "Why do SRE teams say MTTR is a better investment than MTBF?", he: "למה צוותי SRE אומרים ש-MTTR הוא השקעה טובה יותר מ-MTBF?" },
      a: { en: "<code>A = MTBF / (MTBF + MTTR)</code>. Failures come from many causes you can't all predict, but recovery runs through the same few steps every time: detect, ack, diagnose, mitigate. Fast alerts, deploy markers and one-click rollback cut every future incident. Going from 45 to 10 minutes at one incident per two weeks moves 99.78% to 99.95%; halving failures only reaches 99.89%.", he: "<code>A = MTBF / (MTBF + MTTR)</code>. תקלות מגיעות מהמון סיבות שאי אפשר לחזות את כולן, אבל התאוששות עוברת כל פעם באותם שלבים: detect, ack, diagnose, mitigate. התראות מהירות, סימון deploys ו-rollback בלחיצה מקצרים כל תקלה עתידית. מעבר מ-45 ל-10 דקות, בתקלה אחת לשבועיים, מזיז מ-99.78% ל-99.95%, וחצי מהתקלות מגיע רק ל-99.89%." }
    }
  ],
  quiz: [
    {
      q: { en: "A request passes through 5 hard dependencies, each 99.9% available. Roughly what is the end-to-end availability?", he: "בקשה עוברת דרך 5 hard dependencies, כל אחת זמינה ב-99.9%. מה הזמינות מקצה לקצה, בערך?" },
      options: [
        { en: "99.9%", he: "99.9%" },
        { en: "99.5%", he: "99.5%" },
        { en: "99.99%", he: "99.99%" },
        { en: "95%", he: "95%" }
      ],
      answer: 1,
      explain: { en: "0.999^5 = 0.99501. Small unavailabilities roughly add: 5 × 0.1% = 0.5%, so about 215 minutes of downtime per 30 days instead of 43.", he: "<code>0.999^5 = 0.99501</code>. אי-זמינויות קטנות בערך מתחברות (<code>5 × 0.1% = 0.5%</code>), כלומר בערך 215 דקות downtime ב-30 יום במקום 43." }
    },
    {
      q: { en: "Two replicas at 99.5% each, but 1 in 5 failures hits both (same config push). What is the availability closest to?", he: "שני replicas של 99.5% כל אחד, אבל תקלה אחת מכל חמש פוגעת בשניהם (אותו config push). לאיזה ערך הזמינות הכי קרובה?" },
      options: [
        { en: "99.9975%", he: "99.9975%" },
        { en: "99.5%", he: "99.5%" },
        { en: "99.9%", he: "99.9%" },
        { en: "99.999%", he: "99.999%" }
      ],
      answer: 2,
      explain: { en: "Shared downtime 0.1%, independent 0.4% each: 0.999 × (1 − 0.004²) ≈ 0.99898. The shared cause caps you near 99.9%; 99.9975% is the independent-failures fantasy.", he: "Downtime משותף של 0.1% ובלתי תלוי של 0.4% לכל אחד: <code>0.999 × (1 − 0.004²) ≈ 0.99898</code>. הסיבה המשותפת עוצרת אותך ליד 99.9%, ו-99.9975% זו הפנטזיה של כשלים בלתי תלויים." }
    },
    {
      q: { en: "Load is spread over 3 AZs. To survive losing one AZ with the survivors at 100% at most, what is the maximum steady utilization per AZ?", he: "העומס מפוזר על 3 AZs. כדי לשרוד נפילה של AZ אחד כשמי שנשאר מגיע לכל היותר ל-100%, מה הניצולת המקסימלית בשגרה בכל AZ?" },
      options: [
        { en: "33%", he: "33%" },
        { en: "50%", he: "50%" },
        { en: "90%", he: "90%" },
        { en: "66.7%", he: "66.7%" }
      ],
      answer: 3,
      explain: { en: "Each AZ carries 1/3 of the load and must be able to carry 1/2 of it: (1/3) / (1/2) = 2/3. 50% is the common target when you also want the survivors at ≤ 75%: 2/3 × 75% = 50%.", he: "כל AZ נושא שליש מהעומס וצריך להיות מסוגל לשאת חצי: <code>(1/3) / (1/2) = 2/3</code>. היעד המקובל הוא 50%, כשרוצים גם שמי שנשאר יהיה עד 75%: <code>2/3 × 75% = 50%</code>." }
    },
    {
      q: { en: "With a 30-day SLO, a burn rate of 6 sustained over 6 hours consumes what share of the error budget?", he: "עם SLO של 30 יום, burn rate של 6 לאורך 6 שעות צורך איזה חלק מה-error budget?" },
      options: [
        { en: "2%", he: "2%" },
        { en: "5%", he: "5%" },
        { en: "10%", he: "10%" },
        { en: "36%", he: "36%" }
      ],
      answer: 1,
      explain: { en: "6 × 6 h / 720 h = 36 / 720 = 5%. That is the second page-level alert in the SRE workbook's multiwindow table.", he: "<code>6 × 6 h / 720 h = 36 / 720 = 5%</code>. זו התראת ה-page השנייה בטבלת ה-multiwindow של ה-SRE workbook." }
    }
  ],
  playground: "slo",
  related: ["rel-sli-slo-sla", "rel-error-budgets", "plan-failure-sla", "obs-slo-as-code", "math-probability-for-ops"]
});

/* ============================== PROBABILITY FOR ON-CALL ============================== */
INFRA.lessons.push({
  id: "math-probability-for-ops",
  track: "math",
  order: 5,
  icon: "🎲",
  level: 2,
  minutes: 13,
  title: {
    en: "Probability for on-call: fan-out, retries, collisions and correlated failures",
    he: "הסתברות ל-on-call: fan-out, retries, התנגשויות וכשלים מתואמים"
  },
  tldr: {
    en: "Rare per item becomes common at scale: P(at least one) = 1 − (1 − p)^n, retries multiply per layer (3 tries × 4 layers = 81x), random IDs collide near 1.18√N, replicas only protect you from failures that are independent, and a 1% trace sample will often show you zero of a 0.1% error.",
    he: "נדיר לכל פריט הופך לשכיח בסקייל: אלף nodes עם סיכוי של 0.1% כל אחד נותנים 63% שמשהו ייפול היום. Retries מוכפלים בכל שכבה (3 ניסיונות בכל אחת מ-4 שכבות זה פי 81), מזהים אקראיים של 32 bits מתנגשים כבר סביב 77,000, replicas מגינים רק מכשלים בלתי תלויים, ו-sample של 1% מה-traces לעתים קרובות יראה לך אפס מקרים של שגיאה של 0.1%."
  },
  analogy: {
    en: "One lottery ticket almost never wins, but someone wins the lottery every week. Your fleet is the whole population of ticket holders: one disk failing today is unlikely, one of 2,000 disks failing today is Tuesday. On-call probability is learning to think about the population, not the ticket.",
    he: "כרטיס לוטו אחד כמעט אף פעם לא זוכה, אבל מישהו זוכה בלוטו כל שבוע. ה-fleet שלך הוא כל אוכלוסיית מחזיקי הכרטיסים: שדיסק מסוים ייפול היום זה לא סביר, שאחד מ-2,000 דיסקים ייפול היום זה סתם יום שלישי. הסתברות של on-call היא ללמוד לחשוב על האוכלוסייה, לא על הכרטיס."
  },
  sections: [
    {
      h: { en: "The complement rule: \"at least one\" at scale", he: "כלל המשלים: \"לפחות אחד\" בסקייל" },
      body: {
        en: `<p>"At least one fails" is hard to count directly; "none fails" is easy. So:</p>
<pre>P(at least one) = 1 − (1 − p)^n

1,000 nodes, each 0.1% chance to fail today:  1 − 0.999^1000 = 63.2%
daily cron that fails 1% of runs, 30 days:      1 − 0.99^30    = 26.0%</pre>
<p>The shortcut <code>n × p</code> is the <em>expected count</em> (1,000 × 0.001 = 1 failure per day on average), and it is a good approximation of the probability only while n × p is small (under ~0.1). At n × p = 1 the real chance is 63%, not 100%; at 0.5 it is 39%, not 50%.</p>
<p>Operational meaning: at fleet scale, "rare" failures are a daily event, so the response must be automated (auto-replace the node, auto-retry the job) rather than a page. Count your fleet before deciding whether a failure mode deserves a human.</p>`,
        he: `<p>את "לפחות אחד נכשל" קשה לספור ישירות, ואת "אף אחד לא נכשל" קל. לכן:</p>
<pre>P(at least one) = 1 − (1 − p)^n

1,000 nodes, each 0.1% chance to fail today:  1 − 0.999^1000 = 63.2%
daily cron that fails 1% of runs, 30 days:      1 − 0.99^30    = 26.0%</pre>
<p>הקיצור <code>n × p</code> הוא <em>המספר הצפוי</em> (1,000 × 0.001 = תקלה אחת ביום בממוצע), והוא קירוב טוב להסתברות רק כל עוד n × p קטן (מתחת ל-~0.1). כש-n × p = 1 הסיכוי האמיתי הוא 63% ולא 100%, וב-0.5 הוא 39% ולא 50%.</p>
<p>המשמעות התפעולית: בגודל של fleet, תקלות "נדירות" קורות כל יום, אז התגובה צריכה להיות אוטומטית (להחליף node, להריץ שוב את ה-job) ולא page. תספור את ה-fleet לפני שאתה מחליט אם מצב כשל מצדיק בן אדם.</p>`
      }
    },
    {
      h: { en: "Fan-out and retry amplification", he: "Fan-out ו-retry amplification" },
      body: {
        en: `<p><strong>Fan-out</strong> is the same rule applied to latency: a request that waits for 100 backends, each slow 1% of the time, is slow 1 − 0.99^100 = 63% of the time. The backend's p99 becomes the user's median. The full treatment (and hedged requests) is in <strong>staff-queueing-tail-latency</strong>.</p>
<p><strong>Retries</strong> multiply per layer. If every layer tries up to 3 times and the bottom dependency is down:</p>
<pre>attempts at the bottom = tries_per_layer ^ layers = 3^4 = 81   (for 1 user request)

healthy dependency, failure p = 1%, up to 3 tries:
  expected attempts = 1 + p + p² = 1 + 0.01 + 0.0001 = 1.0101   (+1% load)
dependency down, p = 100%:
  expected attempts = 3 per layer                                (+200% load)</pre>
<p>That is the trap: retries are almost free when you don't need them and triple the load at the exact moment the dependency is struggling. Retrying also assumes the failures are independent; when the database is down, try 2 fails for the same reason as try 1.</p>
<p>The fixes are arithmetic too: retry at <strong>one layer only</strong> (usually the one closest to the failure), cap retries with a <strong>retry budget</strong> (retries ≤ 10% of requests means at most 1.1× load per layer; across 4 layers 1.1^4 ≈ 1.46×, not 81×), and use exponential backoff with jitter. Envoy's retry budget and the per-client 10% budget in the SRE book's overload chapter both implement this. The "retry storm" on-call scenario shows what happens without it.</p>`,
        he: `<p><strong>Fan-out</strong> זה אותו כלל, רק על latency: בקשה שמחכה ל-100 backends, שכל אחד איטי ב-1% מהזמן, איטית ב-63% מהמקרים (<code>1 − 0.99^100</code>). ה-p99 של ה-backend הופך לחציון של המשתמש. ההסבר המלא (כולל hedged requests) נמצא ב-<strong>staff-queueing-tail-latency</strong>.</p>
<p><strong>Retries</strong> מוכפלים בכל שכבה. אם כל שכבה מנסה עד 3 פעמים וה-dependency בתחתית למטה:</p>
<pre>attempts at the bottom = tries_per_layer ^ layers = 3^4 = 81   (for 1 user request)

healthy dependency, failure p = 1%, up to 3 tries:
  expected attempts = 1 + p + p² = 1 + 0.01 + 0.0001 = 1.0101   (+1% load)
dependency down, p = 100%:
  expected attempts = 3 per layer                                (+200% load)</pre>
<p>זו המלכודת: retries כמעט בחינם כשלא צריך אותם, ומשלשים את העומס בדיוק ברגע שה-dependency מתקשה. Retry גם מניח שהכשלים בלתי תלויים, וכשה-database למטה, הניסיון השני נכשל מאותה סיבה כמו הראשון.</p>
<p>גם התיקונים הם חשבון: retry <strong>בשכבה אחת בלבד</strong> (בדרך כלל הקרובה ביותר לכשל), הגבלה עם <strong>retry budget</strong> (אם retries הם עד 10% מהבקשות, יש לכל היותר פי 1.1 עומס בכל שכבה, ועל 4 שכבות <code>1.1^4 ≈ 1.46</code> ולא 81), ו-exponential backoff עם jitter. ה-retry budget של Envoy וה-budget של 10% לכל client בפרק על overload בספר ה-SRE מממשים בדיוק את זה. תרחיש ה-on-call על "סערת retries" מראה מה קורה בלי זה.</p>`
      }
    },
    {
      h: { en: "Birthday math for IDs and hashes", he: "פרדוקס יום ההולדת למזהים ול-hashes" },
      body: {
        en: `<p>With N possible values and n random items, collisions arrive much earlier than N:</p>
<pre>P(any collision)        ≈ n² / 2N            (while small)
expected colliding pairs ≈ n(n − 1) / 2N
50% chance at           n ≈ 1.18 × √N

32-bit IDs:  1.18 × √(2^32) = 1.18 × 65,536 ≈ 77,000 items
1M items, 32-bit hash:   10^6 × (10^6 − 1) / (2 × 4.29 × 10^9) ≈ 116 colliding pairs
1B items, 64-bit hash:   (10^9)² / (2 × 1.84 × 10^19)          ≈ 0.027  → ~2.7%</pre>
<p>Where this bites in ops: request or job IDs "shortened" to 8 hex chars, a 32-bit hash used as a dedupe or cache key, random suffixes on resource names (Kubernetes-style 5-character suffixes are fine for a few Pods, not as global keys), sampling decisions keyed on a short hash. Rule: for anything that must be unique across a system, use 64 bits only if you can tolerate the odd collision, 122 random bits (UUID v4) or a coordinated ID otherwise. The derivation and the UUID numbers are in <strong>uuid-guid-deep</strong>, and the math only holds if the bits come from a good random source (<strong>random-numbers</strong>).</p>`,
        he: `<p>עם N ערכים אפשריים ו-n פריטים אקראיים, התנגשויות מגיעות הרבה לפני N:</p>
<pre>P(any collision)        ≈ n² / 2N            (while small)
expected colliding pairs ≈ n(n − 1) / 2N
50% chance at           n ≈ 1.18 × √N

32-bit IDs:  1.18 × √(2^32) = 1.18 × 65,536 ≈ 77,000 items
1M items, 32-bit hash:   10^6 × (10^6 − 1) / (2 × 4.29 × 10^9) ≈ 116 colliding pairs
1B items, 64-bit hash:   (10^9)² / (2 × 1.84 × 10^19)          ≈ 0.027  → ~2.7%</pre>
<p>איפה זה נושך בתפעול: מזהי בקשה או job ש"קוצרו" ל-8 תווי hex, hash של 32 bits כמפתח dedupe או cache, סיומות אקראיות לשמות משאבים (סיומת של 5 תווים בסגנון Kubernetes מספיקה לכמה Pods, לא כמפתח גלובלי), והחלטות sampling לפי hash קצר. הכלל: לכל דבר שחייב להיות ייחודי בכל המערכת, 64 bits רק אם אתה יכול לחיות עם התנגשות פה ושם, ואחרת 122 bits אקראיים (UUID v4) או מזהה מתואם. הגזירה והמספרים של UUID נמצאים ב-<strong>uuid-guid-deep</strong>, והחשבון נכון רק אם ה-bits מגיעים ממקור אקראי טוב (<strong>random-numbers</strong>).</p>`
      }
    },
    {
      h: { en: "Replicas: independent vs correlated failures", he: "Replicas: כשלים בלתי תלויים מול מתואמים" },
      body: {
        en: `<p>A 3-replica quorum system (etcd, ZooKeeper, a Raft database) loses quorum when 2 of 3 are down. If each replica is down 1% of the time, independently:</p>
<pre>P(≥ 2 of 3 down) = 3 × p² × (1 − p) + p³
                 = 3 × 0.0001 × 0.99 + 0.000001
                 = 0.000297 + 0.000001 = 0.000298   → ~0.03%</pre>
<p>Now put all three on nodes in the same AZ, and say that AZ is impaired 0.1% of the time. Quorum loss is now at least 0.1%, more than 3× the independent number, and adding replicas in the same AZ doesn't help at all. Correlation sources to look for:</p>
<ul><li><strong>Placement:</strong> same rack, host, AZ, power or network switch. Fix with anti-affinity and <code>topologySpreadConstraints</code>.</li>
<li><strong>Change:</strong> the same deploy, config push or kernel update hitting all replicas at once. Fix with one-at-a-time rollouts and a pause between them.</li>
<li><strong>Load:</strong> when one replica dies, the others get its traffic; if they were near their limit, they fall like dominoes.</li>
<li><strong>Age and batch:</strong> disks from the same batch, installed the same day, wear out together; certificates issued together expire together.</li></ul>
<p>The model to keep in mind: <code>P(loss) ≈ P(shared cause) + P(independent coincidence)</code>. Past two or three replicas, the second term is negligible and all the work is on the first.</p>`,
        he: `<p>מערכת quorum עם 3 replicas (etcd, ZooKeeper, database מבוסס Raft) מאבדת quorum כש-2 מתוך 3 למטה. אם כל replica למטה ב-1% מהזמן, באופן בלתי תלוי:</p>
<pre>P(≥ 2 of 3 down) = 3 × p² × (1 − p) + p³
                 = 3 × 0.0001 × 0.99 + 0.000001
                 = 0.000297 + 0.000001 = 0.000298   → ~0.03%</pre>
<p>עכשיו תשים את שלושתם על nodes באותו AZ, ונניח שה-AZ פגוע ב-0.1% מהזמן. אובדן quorum הוא עכשיו לפחות 0.1%, יותר מפי 3 מהמספר הבלתי תלוי, והוספת replicas באותו AZ לא עוזרת בכלל. מקורות מתאם שכדאי לחפש:</p>
<ul><li><strong>מיקום:</strong> אותו rack, host, AZ, חשמל או switch. פותרים עם anti-affinity ו-<code>topologySpreadConstraints</code>.</li>
<li><strong>שינוי:</strong> אותו deploy, config push או עדכון kernel שפוגע בכל ה-replicas בבת אחת. פותרים עם rollout אחד-אחד והמתנה ביניהם.</li>
<li><strong>עומס:</strong> כש-replica אחד נופל, האחרים מקבלים את התעבורה שלו, ואם הם היו קרובים לגבול, הם נופלים כמו דומינו.</li>
<li><strong>גיל ו-batch:</strong> דיסקים מאותו batch שהותקנו באותו יום נשחקים יחד, ו-certificates שהונפקו יחד פגים יחד.</li></ul>
<p>המודל שכדאי לזכור: <code>P(loss) ≈ P(shared cause) + P(independent coincidence)</code>. אחרי שניים או שלושה replicas, האיבר השני זניח וכל העבודה היא על הראשון.</p>`
      }
    },
    {
      h: { en: "Sampling: will you even see it?", he: "Sampling: האם בכלל תראה את זה?" },
      body: {
        en: `<p>You keep 1% of traces (head sampling). A bug hits 0.1% of requests. Traffic is 100 req/s. Each request has a 0.001 × 0.01 = 1 in 100,000 chance of being a <em>sampled error</em>:</p>
<pre>10 minutes = 60,000 requests
  expected error traces = 60,000 × 0.00001 = 0.6
  P(zero error traces)  = (1 − 0.00001)^60,000 ≈ e^−0.6 = 55%

1 hour = 360,000 requests
  expected = 3.6,   P(zero) ≈ e^−3.6 = 2.7%</pre>
<p>More than half the time, a 10-minute look at the traces shows you nothing, and the bug is real. Useful rules:</p>
<ul><li><strong>Expected count = n × p.</strong> If it's below ~3, "I didn't see any" is not evidence.</li>
<li><strong>Rule of three:</strong> 0 events in n independent trials means the true rate is below about 3/n with 95% confidence. Zero errors in 1,000 test requests only proves the error rate is under ~0.3%.</li>
<li>Count errors from <strong>metrics</strong> (every request), use traces for <strong>examples</strong>. Tail-based sampling (keep every error and slow trace, sample the rest) fixes this for traces.</li></ul>`,
        he: `<p>אתה שומר 1% מה-traces (head sampling). באג פוגע ב-0.1% מהבקשות. התעבורה היא 100 בקשות לשנייה. לכל בקשה יש סיכוי של 1 ל-100,000 להיות <em>שגיאה שנדגמה</em> (<code>0.001 × 0.01 = 0.00001</code>):</p>
<pre>10 minutes = 60,000 requests
  expected error traces = 60,000 × 0.00001 = 0.6
  P(zero error traces)  = (1 − 0.00001)^60,000 ≈ e^−0.6 = 55%

1 hour = 360,000 requests
  expected = 3.6,   P(zero) ≈ e^−3.6 = 2.7%</pre>
<p>ביותר מחצי מהמקרים, מבט של 10 דקות על ה-traces לא יראה לך כלום, והבאג אמיתי. כללים שימושיים:</p>
<ul><li><strong>המספר הצפוי = n × p.</strong> אם הוא מתחת ל-~3, "לא ראיתי אף אחד" זו לא ראיה.</li>
<li><strong>Rule of three:</strong> אפס אירועים ב-n ניסיונות בלתי תלויים אומר שהשיעור האמיתי נמוך מבערך 3/n, ברמת ביטחון של 95%. אפס שגיאות ב-1,000 בקשות בדיקה מוכיח רק ששיעור השגיאות מתחת ל-~0.3%.</li>
<li>סופרים שגיאות מ-<strong>metrics</strong> (כל הבקשות), ומשתמשים ב-traces בשביל <strong>דוגמאות</strong>. Tail-based sampling (לשמור כל trace עם שגיאה או איטי, ולדגום את השאר) פותר את זה ל-traces.</li></ul>`
      }
    },
    {
      h: { en: "Expected value for runbook decisions", he: "תוחלת להחלטות בזמן תקלה" },
      body: {
        en: `<p>Risk = probability × impact. It turns "should I?" arguments in an incident into a quick comparison. Example: 10% of checkout requests are failing (cost ≈ $100/min, a full outage costs ≈ $1,000/min). You have a hotfix you are 90% sure about.</p>
<pre>A) ship the hotfix to 100% now
   10% chance it's wrong → full outage for ~30 min until rollback
   E[cost] = 0.10 × 30 × $1,000 = $3,000

B) canary to 5% for 15 min, then 100%
   keep bleeding during the canary:  15 × $100           = $1,500
   10% chance it's wrong, on 5%:     0.10 × 15 × 0.05 × $1,000 = $75
   E[cost] = $1,575</pre>
<p>The canary wins by about half, even though it is "slower". Change the numbers (a 99% sure fix, a $1,000/min current loss) and A can win; the point is to do the multiplication instead of arguing.</p>
<p>Two limits. Expected value hides <strong>variance</strong>: a 1% chance of losing customer data is not "fine because the average is low"; for irreversible outcomes, you buy insurance (backups, delayed deletes) instead of averaging. And the same arithmetic prioritizes the backlog: a 5%-per-year chance of a $2M regional outage is $100,000/year of expected loss, which tells you roughly what a DR project is worth.</p>`,
        he: `<p>סיכון = הסתברות × השפעה. זה הופך ויכוחים של "לעשות או לא?" באמצע תקלה להשוואה מהירה. דוגמה: 10% מבקשות ה-checkout נכשלות (עלות של בערך $100 לדקה, ו-outage מלא עולה בערך $1,000 לדקה). יש לך hotfix שאתה בטוח בו ב-90%.</p>
<pre>A) ship the hotfix to 100% now
   10% chance it's wrong → full outage for ~30 min until rollback
   E[cost] = 0.10 × 30 × $1,000 = $3,000

B) canary to 5% for 15 min, then 100%
   keep bleeding during the canary:  15 × $100           = $1,500
   10% chance it's wrong, on 5%:     0.10 × 15 × 0.05 × $1,000 = $75
   E[cost] = $1,575</pre>
<p>ה-canary מנצח בערך בחצי, למרות שהוא "איטי יותר". תשנה את המספרים (תיקון שאתה בטוח בו ב-99%, הפסד נוכחי של $1,000 לדקה) ו-A יכול לנצח. העיקר הוא לעשות את הכפל במקום להתווכח.</p>
<p>שתי מגבלות. תוחלת מסתירה <strong>שונות</strong>: סיכוי של 1% לאבד דאטה של לקוחות הוא לא "בסדר כי הממוצע נמוך", ולתוצאות בלתי הפיכות קונים ביטוח (backups, מחיקה מושהית) במקום לעשות ממוצע. ואותו חשבון מתעדף את ה-backlog: סיכוי של 5% בשנה ל-outage אזורי שעולה $2M הוא הפסד צפוי של $100,000 בשנה, וזה אומר לך בערך כמה שווה פרויקט DR.</p>`
      }
    }
  ],
  diagram: `P(at least one of n) = 1 − (1 − p)^n         n·p small → ≈ n·p

retries:   user → gw(3) → api(3) → svc(3) → db-client(3) → db
           worst case 3^4 = 81 attempts per user request
           retry budget 10%/layer → 1.1^4 ≈ 1.46x

birthday:  50% collision at n ≈ 1.18 √N     32-bit → ~77,000

replicas:  P(loss) ≈ P(shared cause) + P(independent coincidence)
sampling:  expected = n·p ;  P(see none) = (1 − p)^n ≈ e^(−n·p)`,
  handsOn: [
    {
      cmd: `python3 -c "n, p = 1000, 0.001; print('P(>=1) =', 1 - (1 - p)**n, ' expected =', n * p)"`,
      what: { en: "The complement rule vs the n·p shortcut. Try n·p = 0.05 and n·p = 3 to see where the shortcut breaks.", he: "כלל המשלים מול הקיצור n·p. תנסה n·p = 0.05 ו-n·p = 3 כדי לראות איפה הקיצור נשבר." }
    },
    {
      cmd: `python3 -c "import math; N = 2**32; print('50% at', round(1.1774 * math.sqrt(N))); n = 10**6; print('pairs at 1M:', round(n * (n - 1) / (2 * N)))"`,
      what: { en: "Birthday bound for a 32-bit ID or hash. Change N to 2**64 or 2**122 for your own ID scheme.", he: "חסם יום ההולדת למזהה או hash של 32 bits. תחליף את N ל-2**64 או 2**122 לפי סכמת המזהים שלך." }
    },
    {
      cmd: `cut -c1-8 request_ids.txt | sort | uniq -d | wc -l`,
      what: { en: "Count real collisions if you truncated IDs to 8 characters. Compare with n² / 2N for your n.", he: "סופר התנגשויות אמיתיות אם קיצרת מזהים ל-8 תווים. תשווה ל-n² / 2N עבור ה-n שלך." }
    },
    {
      cmd: `sum(rate(envoy_cluster_upstream_rq_retry[5m])) by (envoy_cluster_name) / sum(rate(envoy_cluster_upstream_rq_total[5m])) by (envoy_cluster_name)`,
      what: { en: "PromQL: retry ratio per upstream cluster in an Envoy-based mesh. A ratio that jumps from ~1% to 50%+ during an incident is retry amplification in progress.", he: "PromQL: יחס ה-retries לכל upstream cluster ב-mesh מבוסס Envoy. יחס שקופץ מ-~1% ל-50% ומעלה בזמן תקלה הוא retry amplification בפעולה." }
    },
    {
      cmd: `python3 -c "n = 100 * 600; p = 0.001 * 0.01; print('expected', n * p, ' P(zero) =', round((1 - p)**n, 3))"`,
      what: { en: "Will a 1% trace sample show a 0.1% error in 10 minutes at 100 req/s? Plug in your own traffic and sampling rate.", he: "האם sample של 1% מה-traces יראה שגיאה של 0.1% תוך 10 דקות ב-100 בקשות לשנייה? תכניס את התעבורה וה-sampling שלך." }
    }
  ],
  mnemonic: {
    en: "\"One minus none\" for at least one; \"three to the layers\" for retries; \"root N\" for collisions; \"shared cause wins\" for replicas.",
    he: "\"אחד פחות אף אחד\" ללפחות אחד, \"שלוש בחזקת השכבות\" ל-retries, \"שורש N\" להתנגשויות, ו\"הסיבה המשותפת מנצחת\" ל-replicas."
  },
  pitfalls: [
    { en: "Using n × p as a probability when n × p is near or above 1: \"1,000 nodes × 0.1% = 100% chance\" is wrong; it is 63%, and the expected count is 1.", he: "להשתמש ב-n × p כהסתברות כשהוא קרוב ל-1 או מעליו: \"1,000 nodes × 0.1% = סיכוי של 100%\" זה לא נכון. זה 63%, והמספר הצפוי הוא 1." },
    { en: "Retries at every layer of the stack \"for resilience\": a dependency outage becomes 3^layers load on the thing that is already down.", he: "Retries בכל שכבה של ה-stack \"בשביל עמידות\": תקלה בתלות הופכת לעומס של 3 בחזקת מספר השכבות על הדבר שכבר למטה." },
    { en: "Counting replicas instead of failure domains: three replicas behind one config pipeline are one replica as far as a bad push is concerned.", he: "לספור replicas במקום failure domains: שלושה replicas מאחורי pipeline אחד של config הם replica אחד מבחינת push גרוע." },
    { en: "Concluding \"no errors\" from sampled traces or a short test. Compute the expected count first; below ~3, absence means nothing.", he: "להסיק \"אין שגיאות\" מ-traces דגומים או מבדיקה קצרה. קודם תחשב את המספר הצפוי, ומתחת ל-~3 העדר לא אומר כלום." }
  ],
  interview: [
    {
      q: { en: "Your gateway, API, service and DB client each retry 3 times. What happens when the DB goes down, and what do you change?", he: "ה-gateway, ה-API, השירות וה-DB client עושים כל אחד 3 retries. מה קורה כשה-DB נופל, ומה אתה משנה?" },
      a: { en: "Each user request becomes up to 3^4 = 81 DB attempts, so the DB that is trying to recover gets roughly 81x load and can't come back (a metastable failure). I'd retry in one layer only, add a retry budget (e.g. retries ≤ 10% of requests), use exponential backoff with jitter, and add circuit breaking so callers fail fast while the DB recovers.", he: "כל בקשת משתמש הופכת לעד 81 ניסיונות מול ה-DB (<code>3^4</code>), אז ה-DB שמנסה להתאושש מקבל בערך פי 81 עומס ולא מצליח לחזור (metastable failure). הייתי עושה retry בשכבה אחת בלבד, מוסיף retry budget (למשל retries עד 10% מהבקשות), משתמש ב-exponential backoff עם jitter, ומוסיף circuit breaker כדי שהקוראים ייכשלו מהר בזמן שה-DB מתאושש." }
    },
    {
      q: { en: "A teammate wants 32-bit random IDs for job runs to save space. You run ~500,000 jobs a month. Comment.", he: "חבר צוות רוצה מזהים אקראיים של 32 bits ל-job runs כדי לחסוך מקום. אתם מריצים ~500,000 jobs בחודש. מה דעתך?" },
      a: { en: "The birthday bound puts a 50% collision chance at ~77,000 IDs, so in one month we'd expect about <code>500,000² / (2 × 4.29 × 10^9) ≈ 29</code> colliding pairs. Use 64 bits at least (about <code>7 × 10^-9</code> chance at that volume), or a UUID v7 if we also want time ordering. The 4 extra bytes are nothing next to a debugging session on two jobs sharing an ID.", he: "חסם יום ההולדת שם סיכוי של 50% להתנגשות סביב 77,000 מזהים, אז בחודש אחד היינו מצפים לבערך 29 זוגות מתנגשים (<code>500,000² / (2 × 4.29 × 10^9)</code>). צריך לפחות 64 bits (סיכוי של בערך <code>7 × 10^-9</code> בנפח הזה), או UUID v7 אם רוצים גם סדר לפי זמן. 4 bytes נוספים הם כלום לעומת debugging של שני jobs עם אותו מזהה." }
    },
    {
      q: { en: "Why might adding a fourth replica not improve your availability at all?", he: "למה הוספת replica רביעי עשויה לא לשפר את הזמינות בכלל?" },
      a: { en: "Because the residual risk is no longer independent coincidence (p^k shrinks fast) but shared causes: same AZ, same deploy, same config, same overload cascade. <code>P(loss)</code> ≈ <code>P(shared)</code> + <code>P(coincidence)</code>; once the second term is tiny, only reducing the first helps: spread failure domains, stage changes, keep headroom.", he: "כי הסיכון שנשאר הוא כבר לא צירוף מקרים בלתי תלוי (<code>p^k</code> קטן מהר), אלא סיבות משותפות: אותו AZ, אותו deploy, אותו config, אותו מפל עומס. <code>P(loss) ≈ P(shared) + P(coincidence)</code>, וכשהאיבר השני זעיר, רק הקטנת הראשון עוזרת: לפזר failure domains, לעשות שינויים בהדרגה, ולשמור headroom." }
    }
  ],
  quiz: [
    {
      q: { en: "You run 1,000 nodes; each has a 0.1% chance of failing on a given day, independently. What is the chance at least one fails today?", he: "יש לך 1,000 nodes, ולכל אחד סיכוי של 0.1% ליפול ביום נתון, באופן בלתי תלוי. מה הסיכוי שלפחות אחד ייפול היום?" },
      options: [
        { en: "0.1%", he: "0.1%" },
        { en: "About 63%", he: "בערך 63%" },
        { en: "About 10%", he: "בערך 10%" },
        { en: "100%", he: "100%" }
      ],
      answer: 1,
      explain: { en: "1 − 0.999^1000 ≈ 0.632. The expected count is 1 per day, but the probability of at least one is 63%, not 100%.", he: "<code>1 − 0.999^1000 ≈ 0.632</code>. המספר הצפוי הוא אחד ביום, אבל ההסתברות ללפחות אחד היא 63% ולא 100%." }
    },
    {
      q: { en: "Four layers each retry up to 3 total attempts. The bottom dependency is fully down. How many attempts can one user request cause at the bottom?", he: "ארבע שכבות, כל אחת מנסה עד 3 פעמים בסך הכל. ה-dependency בתחתית למטה לגמרי. כמה ניסיונות בקשת משתמש אחת יכולה לגרום בתחתית?" },
      options: [
        { en: "12", he: "12" },
        { en: "64", he: "64" },
        { en: "81", he: "81" },
        { en: "3", he: "3" }
      ],
      answer: 2,
      explain: { en: "Attempts multiply per layer: 3 × 3 × 3 × 3 = 81. 12 would be the additive intuition; 64 is 4^3 (4 tries, 3 layers).", he: "הניסיונות מוכפלים בכל שכבה: <code>3 × 3 × 3 × 3 = 81</code>. התשובה 12 היא האינטואיציה החיבורית, והתשובה 64 היא <code>4^3</code> (4 ניסיונות, 3 שכבות)." }
    },
    {
      q: { en: "You generate random 32-bit IDs. Around how many IDs give a 50% chance that some two are equal?", he: "אתה מייצר מזהים אקראיים של 32 bits. בערך אחרי כמה מזהים יש סיכוי של 50% ששניים מהם זהים?" },
      options: [
        { en: "About 77,000", he: "בערך 77,000" },
        { en: "About 2.1 billion", he: "בערך 2.1 מיליארד" },
        { en: "About 4.3 billion", he: "בערך 4.3 מיליארד" },
        { en: "About 65", he: "בערך 65" }
      ],
      answer: 0,
      explain: { en: "n ≈ 1.18 × √(2^32) = 1.18 × 65,536 ≈ 77,000. 2.1 billion is half the space, which is the wrong intuition; collisions scale with the square root.", he: "<code>n ≈ 1.18 × √(2^32) = 1.18 × 65,536 ≈ 77,000</code>. 2.1 מיליארד זה חצי מהמרחב, וזו האינטואיציה השגויה: התנגשויות גדלות לפי השורש." }
    },
    {
      q: { en: "You sample 1% of traces; a bug affects 0.1% of requests; you look at 60,000 requests' worth of traces. What is the chance you see zero error traces?", he: "אתה דוגם 1% מה-traces, באג פוגע ב-0.1% מהבקשות, ואתה מסתכל על traces של 60,000 בקשות. מה הסיכוי שלא תראה אף trace עם שגיאה?" },
      options: [
        { en: "Practically 0%", he: "כמעט 0%" },
        { en: "About 5%", he: "בערך 5%" },
        { en: "About 99%", he: "בערך 99%" },
        { en: "About 55%", he: "בערך 55%" }
      ],
      answer: 3,
      explain: { en: "Expected sampled errors = 60,000 × 0.001 × 0.01 = 0.6. <code>P(zero)</code> ≈ e^−0.6 ≈ 0.55. Count errors in metrics, not in sampled traces.", he: "מספר השגיאות הדגומות הצפוי הוא 0.6 (<code>60,000 × 0.001 × 0.01</code>), והסיכוי לאפס הוא <code>e^−0.6 ≈ 0.55</code>. סופרים שגיאות ב-metrics, לא ב-traces דגומים." }
    }
  ],
  related: ["staff-queueing-tail-latency", "uuid-guid-deep", "random-numbers", "math-availability-nines", "math-statistics-for-metrics"]
});

/* ============================== STATISTICS FOR DASHBOARDS ============================== */
INFRA.lessons.push({
  id: "math-statistics-for-metrics",
  track: "math",
  order: 6,
  icon: "📊",
  level: 2,
  minutes: 14,
  title: {
    en: "Statistics for dashboards: averages lie, percentiles don't add",
    he: "סטטיסטיקה ל-dashboards: ממוצעים משקרים, percentiles לא מתחברים"
  },
  tldr: {
    en: "Latency is heavy-tailed, so read median and p99, not mean ± std dev; never average percentiles across pods or windows (sum histogram buckets, then take the quantile); your buckets and your sample count limit how precise a p99 can be; and before you blame a deploy, rule out noise and a change in the traffic mix.",
    he: "Latency הוא בעל זנב כבד, אז קוראים חציון ו-p99 ולא ממוצע ± סטיית תקן. אף פעם לא עושים ממוצע של percentiles בין Pods או חלונות זמן (סוכמים buckets של histogram ורק אז מחשבים quantile). ה-buckets ומספר הדגימות מגבילים כמה מדויק p99 יכול להיות, ולפני שמאשימים deploy צריך לשלול רעש ושינוי בתמהיל התעבורה."
  },
  analogy: {
    en: "Ten people sit in a bar and a billionaire walks in: the average net worth in the room is now over $100 million, and nobody got richer. Latency dashboards are the same bar: two 3-second requests drag the mean far from what 98% of users felt. Percentiles ask a better question: \"how bad was it for the unlucky 1%?\".",
    he: "עשרה אנשים יושבים בבר ונכנס מיליארדר: השווי הממוצע בחדר עכשיו מעל 100 מיליון דולר, ואף אחד לא התעשר. Dashboards של latency הם אותו בר: שתי בקשות של 3 שניות מושכות את הממוצע רחוק ממה ש-98% מהמשתמשים הרגישו. Percentiles שואלים שאלה טובה יותר: \"כמה רע היה ל-1% חסרי המזל?\"."
  },
  sections: [
    {
      h: { en: "Mean, median, p95, p99 on one example", he: "ממוצע, חציון, p95 ו-p99 על דוגמה אחת" },
      body: {
        en: `<p>100 requests: 90 took 50 ms, 8 took 200 ms, 2 took 3,000 ms (a lock wait).</p>
<pre>mean   = (90×50 + 8×200 + 2×3000) / 100 = (4,500 + 1,600 + 6,000) / 100 = 121 ms
median = 50 ms                    (the 50th and 51st values are both 50)
p95    = 200 ms                   (nearest rank: 95th of 100 sorted values)
p99    = 3,000 ms                 (99th value)
std dev ≈ 413 ms   →  "mean ± 2σ" = 121 ± 827 ms = −706 ms ... 948 ms</pre>
<p>The mean (121 ms) describes no request that happened. The standard deviation suggests negative latencies and still misses the 3-second requests. That is what heavy tails do: a few huge values dominate both the mean and σ. Mean ± σ is for roughly symmetric data (temperatures, heights), not latency.</p>
<p>What to put on a latency panel: <strong>median</strong> (the typical user), <strong>p95/p99</strong> (the unlucky ones; at 1M requests a day, p99 is 10,000 people), and for SLOs the <strong>fraction of requests under a threshold</strong>, which is a count and therefore adds up cleanly. The mean still has one honest use: mean × request count = total time spent, useful for capacity (Little's law).</p>`,
        he: `<p>100 בקשות: 90 לקחו 50 ms, שמונה לקחו 200 ms, ושתיים לקחו 3,000 ms (המתנה ל-lock).</p>
<pre>mean   = (90×50 + 8×200 + 2×3000) / 100 = (4,500 + 1,600 + 6,000) / 100 = 121 ms
median = 50 ms                    (the 50th and 51st values are both 50)
p95    = 200 ms                   (nearest rank: 95th of 100 sorted values)
p99    = 3,000 ms                 (99th value)
std dev ≈ 413 ms   →  "mean ± 2σ" = 121 ± 827 ms = −706 ms ... 948 ms</pre>
<p>הממוצע (121 ms) לא מתאר אף בקשה שקרתה. סטיית התקן מרמזת על latency שלילי, ועדיין מפספסת את הבקשות של 3 שניות. זה מה שזנב כבד עושה: כמה ערכים ענקיים שולטים גם בממוצע וגם ב-σ. ממוצע ± σ מתאים לנתונים סימטריים בערך (טמפרטורות, גבהים), לא ל-latency.</p>
<p>מה שמים בפאנל של latency: <strong>חציון</strong> (המשתמש הטיפוסי), <strong>p95/p99</strong> (חסרי המזל: במיליון בקשות ביום, p99 זה 10,000 אנשים), ול-SLOs את <strong>החלק של הבקשות שמתחת לסף</strong>, שהוא ספירה ולכן מתחבר נקי. לממוצע עדיין יש שימוש כן אחד: ממוצע × מספר בקשות = סך הזמן שהושקע, וזה שימושי ל-capacity (חוק Little).</p>`
      }
    },
    {
      h: { en: "Percentiles don't add: aggregate the histogram", he: "Percentiles לא מתחברים: מאחדים את ה-histogram" },
      body: {
        en: `<p>Two pods behind one Service. Pod A served 9,900 requests (9,800 at 40 ms, 100 at 80 ms). Pod B, on a sick node, served 100 (50 at 40 ms, 50 at 4,000 ms).</p>
<pre>pod A p99 = 80 ms        pod B p99 = 4,000 ms
average of the two p99s  = (80 + 4,000) / 2 = 2,040 ms
true p99 of all 10,000   = 100th slowest = 80 ms   (only 50 requests took 4 s)</pre>
<p>The average of p99s is off by 25×. It can just as easily be too low: average sixty 1-minute p99s and a 5-minute incident becomes a small bump. Percentiles of different groups can't be averaged, summed or "max'd" into the right answer; you need the underlying distribution. In Prometheus that is the histogram's <code>_bucket</code> counters, which <em>can</em> be summed:</p>
<pre># right: add the buckets of every pod, then compute one quantile
histogram_quantile(0.99,
  sum by (le) (rate(http_request_duration_seconds_bucket[5m])))

# right, per endpoint: keep le plus the labels you group by
histogram_quantile(0.99,
  sum by (le, route) (rate(http_request_duration_seconds_bucket[5m])))

# wrong: per-pod quantiles, then averaged
avg(histogram_quantile(0.99, rate(http_request_duration_seconds_bucket[5m])))</pre>
<p>The same rule makes the Prometheus <em>summary</em> type a poor fit for fleet-wide dashboards: its quantiles are computed inside each pod and can't be aggregated. Use histograms when you need a p99 across instances.</p>`,
        he: `<p>שני Pods מאחורי Service אחד. Pod A שירת 9,900 בקשות (9,800 של 40 ms ו-100 של 80 ms). Pod B, על node חולה, שירת 100 (50 של 40 ms ו-50 של 4,000 ms).</p>
<pre>pod A p99 = 80 ms        pod B p99 = 4,000 ms
average of the two p99s  = (80 + 4,000) / 2 = 2,040 ms
true p99 of all 10,000   = 100th slowest = 80 ms   (only 50 requests took 4 s)</pre>
<p>הממוצע של ה-p99 טועה פי 25. הוא יכול באותה קלות לצאת נמוך מדי: ממוצע של שישים p99 של דקה הופך תקלה של 5 דקות לגבשושית קטנה. Percentiles של קבוצות שונות אי אפשר למצע, לסכום או לקחת מהם max ולקבל את התשובה הנכונה, צריך את ההתפלגות עצמה. ב-Prometheus אלה מוני ה-<code>_bucket</code> של ה-histogram, ואותם <em>אפשר</em> לסכום:</p>
<pre># right: add the buckets of every pod, then compute one quantile
histogram_quantile(0.99,
  sum by (le) (rate(http_request_duration_seconds_bucket[5m])))

# right, per endpoint: keep le plus the labels you group by
histogram_quantile(0.99,
  sum by (le, route) (rate(http_request_duration_seconds_bucket[5m])))

# wrong: per-pod quantiles, then averaged
avg(histogram_quantile(0.99, rate(http_request_duration_seconds_bucket[5m])))</pre>
<p>מאותה סיבה, סוג ה-<em>summary</em> של Prometheus לא מתאים ל-dashboards של כל ה-fleet: ה-quantiles שלו מחושבים בתוך כל Pod ואי אפשר לאחד אותם. כשצריך p99 על פני כמה instances, משתמשים ב-histograms.</p>`
      }
    },
    {
      h: { en: "Buckets set your accuracy", he: "ה-buckets קובעים את הדיוק" },
      body: {
        en: `<p>A histogram doesn't store latencies, only how many fell under each boundary (<code>le</code>). <code>histogram_quantile</code> finds the bucket that holds the target rank and <strong>interpolates linearly</strong> inside it. Example over 5 minutes, 10,000 requests:</p>
<pre>le="0.1"   9,000
le="0.25"  9,700
le="0.5"   9,950
le="1"     9,990
le="+Inf" 10,000

p99 rank = 0.99 × 10,000 = 9,900   → falls in (0.25, 0.5], which holds 9,950 − 9,700 = 250
position = (9,900 − 9,700) / 250 = 0.8
p99      = 0.25 + 0.8 × (0.5 − 0.25) = 0.45 s</pre>
<p>The dashboard says 450 ms, but the truth is "somewhere between 250 and 500 ms". If your SLO threshold is 300 ms, this histogram can't tell you whether you're meeting it. Practical rules:</p>
<ul><li>Put a bucket boundary <strong>exactly at each SLO threshold</strong>; then "fraction under 300 ms" is exact (<code>le="0.3"</code> / count), no interpolation.</li>
<li>Make buckets denser where you care (around the p99), sparse elsewhere. Every bucket is a time series per label combination, so 30 buckets × 200 routes × 50 pods is a cardinality problem (<strong>prometheus-cardinality-oom</strong>).</li>
<li>If the quantile lands in the last bucket (above your highest finite <code>le</code>), Prometheus returns that highest finite boundary: a flat line at "1 s" may mean "1 s or 40 s".</li>
<li>Native histograms (exponential buckets with automatic resolution) shrink this error when your Prometheus and client libraries support them.</li></ul>`,
        he: `<p>Histogram לא שומר latencies, רק כמה בקשות נפלו מתחת לכל גבול (<code>le</code>). <code>histogram_quantile</code> מוצא את ה-bucket שמכיל את הדירוג המבוקש ועושה <strong>אינטרפולציה לינארית</strong> בתוכו. דוגמה על 5 דקות ו-10,000 בקשות:</p>
<pre>le="0.1"   9,000
le="0.25"  9,700
le="0.5"   9,950
le="1"     9,990
le="+Inf" 10,000

p99 rank = 0.99 × 10,000 = 9,900   → falls in (0.25, 0.5], which holds 9,950 − 9,700 = 250
position = (9,900 − 9,700) / 250 = 0.8
p99      = 0.25 + 0.8 × (0.5 − 0.25) = 0.45 s</pre>
<p>ה-dashboard אומר 450 ms, אבל האמת היא "איפשהו בין 250 ל-500 ms". אם סף ה-SLO שלך הוא 300 ms, ה-histogram הזה לא יכול להגיד לך אם אתה עומד בו. כללים מעשיים:</p>
<ul><li>שים גבול של bucket <strong>בדיוק על כל סף SLO</strong>, ואז "החלק שמתחת ל-300 ms" מדויק (<code>le="0.3"</code> חלקי ה-count), בלי אינטרפולציה.</li>
<li>תעשה buckets צפופים איפה שחשוב לך (סביב ה-p99) ודלילים בשאר. כל bucket הוא time series לכל צירוף של labels, אז 30 buckets × 200 routes × 50 Pods זו בעיית cardinality (<strong>prometheus-cardinality-oom</strong>).</li>
<li>אם ה-quantile נופל ב-bucket האחרון (מעל ה-<code>le</code> הסופי הגבוה ביותר), Prometheus מחזיר את הגבול הסופי הגבוה ביותר: קו שטוח על "1 s" יכול להיות "שנייה אחת או 40 שניות".</li>
<li>Native histograms (buckets אקספוננציאליים עם רזולוציה אוטומטית) מקטינים את השגיאה הזו, כשה-Prometheus וה-client libraries שלך תומכים בהם.</li></ul>`
      }
    },
    {
      h: { en: "Enough samples, and the right <code>rate()</code> window", he: "מספיק דגימות, וחלון ה-rate() הנכון" },
      body: {
        en: `<p>A p99 is decided by the slowest 1% of samples. At 10 req/s, a 1-minute window has 600 requests, so the p99 rests on <strong>6 tail samples</strong>. The rank of the p99 sample itself is noisy (binomial):</p>
<pre>tail samples ~ n × 0.01,  std dev ≈ √(n × 0.01 × 0.99)

n = 600     → 6 ± 2.4     the "p99" is anywhere from the ~2nd to ~11th slowest
n = 10,000  → 100 ± 10    stable to a few percent</pre>
<p>Rule of thumb: a few hundred samples for p90, a thousand or more for a usable p99, ten thousand or more for p99.9. On low-traffic services, widen the window (<code>[5m]</code> or <code>[15m]</code>), aggregate across pods, or alert on the SLO bucket ratio instead of a raw p99. Check how many requests are behind the number:</p>
<pre>sum(increase(http_request_duration_seconds_count[1m]))</pre>
<p>The window also <strong>smooths</strong>. A 30-second burst of 100% errors shows as:</p>
<pre>rate(...[5m]):  30 s / 300 s  = 10% errors
rate(...[1h]):  30 s / 3600 s = 0.83% errors</pre>
<p>Short windows catch spikes but are noisy; long windows are calm but late. That is the reason SLO alerts pair a long and a short window. Keep the range at least 4× the scrape interval so <code>rate()</code> always has enough points (Grafana's <code>$__rate_interval</code> does this for you).</p>`,
        he: `<p>את ה-p99 קובע ה-1% האיטי ביותר של הדגימות. ב-10 בקשות לשנייה, בחלון של דקה יש 600 בקשות, אז ה-p99 נשען על <strong>6 דגימות זנב</strong>. גם הדירוג של דגימת ה-p99 עצמה רועש (התפלגות בינומית):</p>
<pre>tail samples ~ n × 0.01,  std dev ≈ √(n × 0.01 × 0.99)

n = 600     → 6 ± 2.4     the "p99" is anywhere from the ~2nd to ~11th slowest
n = 10,000  → 100 ± 10    stable to a few percent</pre>
<p>כלל אצבע: כמה מאות דגימות ל-p90, אלף ומעלה ל-p99 שאפשר לעבוד איתו, ועשרת אלפים ומעלה ל-p99.9. בשירותים עם תעבורה נמוכה, תרחיב את החלון (<code>[5m]</code> או <code>[15m]</code>), תאחד בין Pods, או תתריע על יחס ה-bucket של ה-SLO במקום על p99 גולמי. כך בודקים כמה בקשות עומדות מאחורי המספר:</p>
<pre>sum(increase(http_request_duration_seconds_count[1m]))</pre>
<p>החלון גם <strong>מחליק</strong>. פרץ של 30 שניות עם 100% שגיאות נראה כך:</p>
<pre>rate(...[5m]):  30 s / 300 s  = 10% errors
rate(...[1h]):  30 s / 3600 s = 0.83% errors</pre>
<p>חלונות קצרים תופסים spikes אבל רועשים, וחלונות ארוכים רגועים אבל מאחרים. זו הסיבה שהתראות SLO מצמידות חלון ארוך לחלון קצר. תשמור על טווח של לפחות פי 4 מה-scrape interval, כדי של-<code>rate()</code> תמיד יהיו מספיק נקודות (ה-<code>$__rate_interval</code> של Grafana עושה את זה בשבילך).</p>`
      }
    },
    {
      h: { en: "Before vs after a deploy: is it real?", he: "לפני ואחרי deploy: זה אמיתי?" },
      body: {
        en: `<p>You load-test the same endpoint 5 times before and 5 times after a change (p99 in ms):</p>
<pre>before: 212 198 231 205 219   mean 213   sample std dev 12.7
after:  226 240 215 233 221   mean 227   sample std dev  9.8

difference = 14 ms (+6.6%)
std error  = √(12.7²/5 + 9.8²/5) = √(32.5 + 19.3) ≈ 7.2 ms
t          = 14 / 7.2 ≈ 1.9      (Welch, ~7.5 degrees of freedom: need ~2.3 for 95%)</pre>
<p>The ranges overlap (198-231 vs 215-240) and t is below the bar: this <em>might</em> be a regression and it might be noise. Single runs would have let you "prove" anything between −16 ms and +42 ms. How to compare honestly:</p>
<ul><li><strong>Several runs</strong> per side, <strong>interleaved</strong> (A B A B ...) so a noisy neighbour or a warming cache doesn't land on one side only.</li>
<li>Compare <strong>distributions</strong> (histograms, several percentiles), not one number.</li>
<li>In production, prefer a <strong>canary</strong> over before/after: same minute, same traffic, so time-of-day and mix effects cancel. Automated canary analysis compares the two groups with rank-based tests (such as Mann-Whitney U) rather than one averaged number.</li>
<li>Decide the threshold before you look ("we care about +10% p99"), or you will find the effect you hoped for.</li></ul>`,
        he: `<p>אתה מריץ load test על אותו endpoint חמש פעמים לפני שינוי וחמש פעמים אחריו (p99 ב-ms):</p>
<pre>before: 212 198 231 205 219   mean 213   sample std dev 12.7
after:  226 240 215 233 221   mean 227   sample std dev  9.8

difference = 14 ms (+6.6%)
std error  = √(12.7²/5 + 9.8²/5) = √(32.5 + 19.3) ≈ 7.2 ms
t          = 14 / 7.2 ≈ 1.9      (Welch, ~7.5 degrees of freedom: need ~2.3 for 95%)</pre>
<p>הטווחים חופפים (198 עד 231 מול 215 עד 240) ו-t מתחת לרף: זו <em>אולי</em> רגרסיה ואולי רעש. עם הרצה אחת בכל צד יכולת "להוכיח" כל דבר, מירידה של 16 ms ועד עלייה של 42 ms. איך משווים ביושר:</p>
<ul><li><strong>כמה הרצות</strong> בכל צד, <strong>לסירוגין</strong> (A B A B ...), כדי ששכן רועש או cache שמתחמם לא ייפלו רק על צד אחד.</li>
<li>משווים <strong>התפלגויות</strong> (histograms, כמה percentiles), לא מספר אחד.</li>
<li>בפרודקשן, עדיף <strong>canary</strong> על לפני-ואחרי: אותה דקה ואותה תעבורה, כך שהשפעות של שעה ביום ושל תמהיל מתבטלות. ניתוח canary אוטומטי משווה את שתי הקבוצות עם מבחנים מבוססי דירוג (כמו Mann-Whitney U) ולא עם מספר ממוצע אחד.</li>
<li>תחליט על הסף לפני שאתה מסתכל ("אכפת לנו מ-+10% ב-p99"), אחרת תמצא את האפקט שקיווית לו.</li></ul>`
      }
    },
    {
      h: { en: "Mix shift: everything got faster, the average got slower", he: "שינוי תמהיל: הכל נהיה מהיר יותר, והממוצע נהיה איטי יותר" },
      body: {
        en: `<p>An origin serves two kinds of requests. Then a CDN rule starts caching most cheap item reads at the edge:</p>
<table><tr><th></th><th>GET /items</th><th>GET /search</th><th>Overall mean</th></tr>
<tr><td>Before</td><td>9,000 × 20 ms</td><td>1,000 × 300 ms</td><td><code>(180,000 + 300,000) / 10,000 = 48 ms</code></td></tr>
<tr><td>After</td><td>6,000 × 18 ms</td><td>4,000 × 280 ms</td><td><code>(108,000 + 1,120,000) / 10,000 = 122.8 ms</code></td></tr></table>
<p>Both endpoints got <em>faster</em> (20 → 18 ms, 300 → 280 ms), and the overall average went up 2.6×, because the share of slow search requests went from 10% to 40%. This is Simpson's paradox in its ops form: an aggregate can move opposite to every one of its parts when the mix changes. Same pattern: "error rate doubled" after a bot started hammering a 404 path; "p99 improved" because a big customer churned.</p>
<p>The defence is cheap: before you react to an aggregate, <strong>split it by the dimensions that make up the mix</strong> (route, status code, customer tier, region, client version) and check the request counts per group, not only the latencies. In PromQL that is just another label in <code>sum by (le, route)</code>.</p>`,
        he: `<p>Origin משרת שני סוגי בקשות. ואז חוק ב-CDN מתחיל לשמור ב-cache ב-edge את רוב קריאות ה-items הזולות:</p>
<table><tr><th></th><th>GET /items</th><th>GET /search</th><th>ממוצע כולל</th></tr>
<tr><td>לפני</td><td>9,000 × 20 ms</td><td>1,000 × 300 ms</td><td><code>(180,000 + 300,000) / 10,000 = 48 ms</code></td></tr>
<tr><td>אחרי</td><td>6,000 × 18 ms</td><td>4,000 × 280 ms</td><td><code>(108,000 + 1,120,000) / 10,000 = 122.8 ms</code></td></tr></table>
<p>שני ה-endpoints נהיו <em>מהירים יותר</em> (מ-20 ל-18 ms, ומ-300 ל-280 ms), והממוצע הכולל עלה פי 2.6, כי החלק של בקשות ה-search האיטיות עלה מ-10% ל-40%. זה הפרדוקס של Simpson בגרסה התפעולית: מספר מצרפי יכול לזוז בכיוון ההפוך לכל אחד מהחלקים שלו כשהתמהיל משתנה. אותו דפוס: "שיעור השגיאות הוכפל" אחרי ש-bot התחיל להפציץ נתיב של 404, או "ה-p99 השתפר" כי לקוח גדול עזב.</p>
<p>ההגנה זולה: לפני שאתה מגיב למספר מצרפי, <strong>תפרק אותו לפי המימדים שמרכיבים את התמהיל</strong> (route, status code, רמת לקוח, region, גרסת client) ותבדוק את מספר הבקשות בכל קבוצה, לא רק את ה-latency. ב-PromQL זה פשוט עוד label בתוך <code>sum by (le, route)</code>.</p>`
      }
    }
  ],
  diagram: `pods:     [A buckets] + [B buckets] + [C buckets]  --sum by (le)-->  one histogram  -->  p99   (right)
          p99(A), p99(B), p99(C)  --avg-->  a number nobody experienced                       (wrong)

bucket:   |--0.1--|--0.25--|------0.5------|-------1-------|  +Inf
                           ^ p99 is "somewhere in here"; interpolation guesses 0.45

samples:  600 req/min  → p99 rests on ~6 requests      10,000 → ~100 requests
mix:      route A faster + route B faster + more of B  → overall mean slower`,
  handsOn: [
    {
      cmd: `sort -n latencies_ms.txt | awk '{ a[NR] = $1; s += $1 } END { r = NR * 0.99; i = int(r); if (i < r) i++; print "n=" NR, "mean=" s/NR, "median=" a[int((NR + 1) / 2)], "p99=" a[i] }'`,
      what: { en: "Nearest-rank mean, median and p99 from a file with one latency per line (e.g. extracted from an access log). Compare the mean with the median.", he: "ממוצע, חציון ו-p99 בשיטת nearest rank, מקובץ עם latency אחד בכל שורה (למשל שנשלף מ-access log). תשווה את הממוצע לחציון." }
    },
    {
      cmd: `python3 -c "import statistics as s; d = [50]*90 + [200]*8 + [3000]*2; q = s.quantiles(d, n=100); print('mean', s.mean(d), 'median', s.median(d), 'p95', q[94], 'p99', q[98], 'stdev', round(s.pstdev(d)))"`,
      what: { en: "The worked example from this lesson. Note that Python's default quantile method interpolates between ranks, so its p95/p99 differ slightly from nearest rank; every tool has its own method.", he: "הדוגמה מהשיעור. שים לב ששיטת ה-quantile ברירת המחדל של Python עושה אינטרפולציה בין דירוגים, אז ה-p95 וה-p99 שלה שונים קצת מ-nearest rank. לכל כלי יש שיטה משלו." }
    },
    {
      cmd: `histogram_quantile(0.99, sum by (le) (rate(http_request_duration_seconds_bucket[5m])))`,
      what: { en: "PromQL: the correct fleet-wide p99. Put it next to avg(<code>histogram_quantile(0.99, rate(...))</code>) on the same panel and watch them disagree during a single-pod problem.", he: "PromQL: ה-p99 הנכון לכל ה-fleet. תשים אותו ליד avg(<code>histogram_quantile(0.99, rate(...))</code>) באותו פאנל ותראה אותם חלוקים בזמן בעיה ב-Pod אחד." }
    },
    {
      cmd: `sum by (le) (rate(http_request_duration_seconds_bucket[5m]))`,
      what: { en: "PromQL, table view: see the raw cumulative bucket counts behind your p99. Find which bucket the 99% rank falls into and how wide it is.", he: "PromQL בתצוגת טבלה: רואים את ספירות ה-buckets המצטברות שמאחורי ה-p99. תמצא באיזה bucket נופל הדירוג של 99% וכמה הוא רחב." }
    },
    {
      cmd: `sum(rate(http_request_duration_seconds_bucket{le="0.3"}[5m])) / sum(rate(http_request_duration_seconds_count[5m]))`,
      what: { en: "PromQL: the exact fraction of requests under 300 ms (requires a bucket at 0.3). This is the SLI to alert on, not an interpolated p99.", he: "PromQL: החלק המדויק של הבקשות שמתחת ל-300 ms (דורש bucket על 0.3). זה ה-SLI שכדאי להתריע עליו, לא p99 עם אינטרפולציה." }
    }
  ],
  mnemonic: {
    en: "\"Sum the buckets, then the quantile.\" Means lie, sigmas lie more, p99 needs a hundred tail samples, and always split by the mix.",
    he: "\"קודם סוכמים buckets, אחר כך quantile.\" ממוצעים משקרים, σ משקר עוד יותר, p99 צריך מאה דגימות זנב, ותמיד מפרקים לפי התמהיל."
  },
  pitfalls: [
    { en: "Averaging p99 across pods, regions or time windows (in PromQL, Grafana transforms or a spreadsheet). The result is a number no request experienced, too high or too low.", he: "ממוצע של p99 בין Pods, regions או חלונות זמן (ב-PromQL, ב-transforms של Grafana או בגיליון). התוצאה היא מספר שאף בקשה לא חוותה, גבוה מדי או נמוך מדי." },
    { en: "Alerting on p99 of a service doing 2 req/s with a 1-minute window: the \"p99\" is the single slowest request, and the alert flaps.", he: "להתריע על p99 של שירות עם 2 בקשות לשנייה בחלון של דקה: ה-\"p99\" הוא פשוט הבקשה הכי איטית, וההתראה מהבהבת." },
    { en: "Histogram buckets that don't include your SLO threshold, so \"are we under 300 ms?\" is answered by interpolation between 250 and 500 ms.", he: "Buckets של histogram שלא כוללים את סף ה-SLO, אז על השאלה \"אנחנו מתחת ל-300 ms?\" עונה אינטרפולציה בין 250 ל-500 ms." },
    { en: "Declaring a regression (or a win) from one before run and one after run, at different times of day, without checking whether the traffic mix changed.", he: "להכריז על רגרסיה (או ניצחון) מהרצה אחת לפני והרצה אחת אחרי, בשעות שונות ביום, בלי לבדוק אם תמהיל התעבורה השתנה." }
  ],
  interview: [
    {
      q: { en: "You have per-pod p99 latency for 40 pods. How do you get the service-wide p99?", he: "יש לך p99 של latency לכל אחד מ-40 Pods. איך מקבלים את ה-p99 של כל השירות?" },
      a: { en: "You can't from the per-pod p99s; percentiles don't aggregate. You need the distributions: sum the histogram bucket rates across pods by le, then run histogram_quantile once. If the pods only expose summaries, you can't get a correct fleet p99; switch them to histograms (with a bucket at the SLO threshold).", he: "אי אפשר מה-p99 של כל Pod, כי percentiles לא מתאחדים. צריך את ההתפלגויות: לסכום את ה-rate של ה-buckets מכל ה-Pods לפי le, ואז להריץ histogram_quantile פעם אחת. אם ה-Pods חושפים רק summaries, אי אפשר לקבל p99 נכון לכל ה-fleet, וצריך לעבור ל-histograms (עם bucket על סף ה-SLO)." }
    },
    {
      q: { en: "Average latency rose 2.5× after a release but every endpoint's latency went down. What happened?", he: "ה-latency הממוצע עלה פי 2.5 אחרי release, אבל ה-latency של כל endpoint ירד. מה קרה?" },
      a: { en: "A mix shift (Simpson's paradox): the share of slow endpoints grew, for example because a cache or CDN now absorbs the cheap requests, or the new client calls an expensive endpoint more often. I'd break the metric down by route and look at request counts per route before and after; per-route latency and SLOs are what matter.", he: "שינוי תמהיל (הפרדוקס של Simpson): החלק של ה-endpoints האיטיים גדל, למשל כי cache או CDN סופגים עכשיו את הבקשות הזולות, או שה-client החדש קורא יותר ל-endpoint יקר. הייתי מפרק את ה-metric לפי route ובודק את מספר הבקשות לכל route לפני ואחרי. ה-latency וה-SLOs לכל route הם מה שחשוב." }
    }
  ],
  quiz: [
    {
      q: { en: "Pod A's p99 is 80 ms over 9,900 requests; pod B's p99 is 4,000 ms over 100 requests. What is the service-wide p99?", he: "ה-p99 של Pod A הוא 80 ms על 9,900 בקשות, וה-p99 של Pod B הוא 4,000 ms על 100 בקשות. מה ה-p99 של כל השירות?" },
      options: [
        { en: "2,040 ms, the average of the two", he: "2,040 ms, הממוצע של שניהם" },
        { en: "4,000 ms, the worst pod", he: "4,000 ms, ה-Pod הגרוע" },
        { en: "Can't be computed from these two numbers; you need the bucket counts", he: "אי אפשר לחשב משני המספרים האלה, צריך את ספירות ה-buckets" },
        { en: "A weighted average: <code>(80 × 9,900 + 4,000 × 100) / 10,000</code>", he: "ממוצע משוקלל: <code>(80 × 9,900 + 4,000 × 100) / 10,000</code>" }
      ],
      answer: 2,
      explain: { en: "Percentiles don't combine by any average. In the lesson's example the true p99 is 80 ms (only 50 requests took 4 s), but other distributions with the same two p99s give other answers. Sum the histograms, then compute the quantile.", he: "Percentiles לא מתחברים באף סוג של ממוצע. בדוגמה מהשיעור ה-p99 האמיתי הוא 80 ms (רק 50 בקשות לקחו 4 שניות), אבל התפלגויות אחרות עם אותם שני p99 נותנות תשובות אחרות. סוכמים את ה-histograms ורק אז מחשבים quantile." }
    },
    {
      q: { en: "Buckets: le=0.25 has 9,700, le=0.5 has 9,950 of 10,000 requests. What does <code>histogram_quantile(0.99, ...)</code> return?", he: "Buckets: ב-le=0.25 יש 9,700, וב-le=0.5 יש 9,950 מתוך 10,000 בקשות. מה <code>histogram_quantile(0.99, ...)</code> מחזיר?" },
      options: [
        { en: "0.25 s", he: "0.25 s" },
        { en: "0.45 s", he: "0.45 s" },
        { en: "0.5 s", he: "0.5 s" },
        { en: "0.375 s", he: "0.375 s" }
      ],
      answer: 1,
      explain: { en: "Rank 9,900 is 200 into a bucket of 250: 0.8 of the way. 0.25 + 0.8 × 0.25 = 0.45 s. The real p99 could be anywhere from 0.25 to 0.5 s.", he: "הדירוג 9,900 נמצא 200 בקשות בתוך bucket של 250, כלומר 0.8 מהדרך: <code>0.25 + 0.8 × 0.25 = 0.45 s</code>. ה-p99 האמיתי יכול להיות כל דבר בין 0.25 ל-0.5 שניות." }
    },
    {
      q: { en: "A service does 10 req/s. On how many requests does a 1-minute p99 rest?", he: "שירות מקבל 10 בקשות לשנייה. על כמה בקשות נשען p99 של דקה?" },
      options: [
        { en: "About 6", he: "בערך 6" },
        { en: "About 60", he: "בערך 60" },
        { en: "About 594", he: "בערך 594" },
        { en: "All 600 equally", he: "על כל ה-600 באותה מידה" }
      ],
      answer: 0,
      explain: { en: "10 × 60 = 600 requests; the slowest 1% is 6 requests, and that count itself varies by about ±2.4. Widen the window or aggregate before trusting it.", he: "<code>10 × 60 = 600</code> בקשות, וה-1% האיטי ביותר הוא 6 בקשות, וגם המספר הזה זז בערך 2.4 לכל כיוון. תרחיב את החלון או תאחד לפני שאתה סומך עליו." }
    },
    {
      q: { en: "After a CDN change, /items got faster (20 → 18 ms) and /search got faster (300 → 280 ms), but the origin's average latency went from 48 to 122.8 ms. Why?", he: "אחרי שינוי ב-CDN, ה-/items נהיה מהיר יותר (מ-20 ל-18 ms) וגם ה-/search (מ-300 ל-280 ms), אבל ה-latency הממוצע של ה-origin עלה מ-48 ל-122.8 ms. למה?" },
      options: [
        { en: "The CDN adds latency to every request", he: "ה-CDN מוסיף latency לכל בקשה" },
        { en: "The share of slow /search requests at the origin rose from 10% to 40%", he: "החלק של בקשות /search האיטיות ב-origin עלה מ-10% ל-40%" },
        { en: "The histogram buckets are too wide", he: "ה-buckets של ה-histogram רחבים מדי" },
        { en: "A measurement error; averages can't move opposite to all their parts", he: "טעות מדידה, ממוצע לא יכול לזוז הפוך לכל החלקים שלו" }
      ],
      answer: 1,
      explain: { en: "Mix shift: (6,000 × 18 + 4,000 × 280) / 10,000 = 122.8 ms vs (9,000 × 20 + 1,000 × 300) / 10,000 = 48 ms. An aggregate can move opposite to every part when the weights change (Simpson's paradox).", he: "שינוי תמהיל: <code>(6,000 × 18 + 4,000 × 280) / 10,000 = 122.8 ms</code> מול <code>(9,000 × 20 + 1,000 × 300) / 10,000 = 48 ms</code>. מספר מצרפי יכול לזוז הפוך לכל החלקים כשהמשקלות משתנים (הפרדוקס של Simpson)." }
    }
  ],
  related: ["staff-queueing-tail-latency", "load-testing-deep", "obs-slo-as-code", "math-probability-for-ops"]
});
