window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };

/* Delivery quality: regressions, compatibility, zero-downtime migrations in CD,
   fast and trustworthy CI, and the same pipeline on four CI platforms. */
(function () {
  const T = (en, he) => ({ en, he });

  // ------------------------------------------------------------------ regression-prevention
  INFRA.lessons.push({
    id: "regression-prevention",
    track: "reliability",
    order: 190,
    icon: "🛡️",
    level: 2,
    minutes: 16,
    title: T("Avoiding Regressions: Functional, Performance, Config, Dependency and Production Gates", "למנוע רגרסיות: פונקציונליות, ביצועים, config, תלויות ורשתות ביטחון בפרודקשן"),
    tldr: T(
      "A regression is something that used to work and stopped. Each kind (behavior, speed, config, dependency) has a cheapest gate that catches it: a test written from every fixed bug, a benchmark compared to a baseline, a reviewed plan diff, a lockfile, and in production a canary that rolls back on SLO burn. When one slips through anyway, git bisect run finds the commit in log2(N) steps.",
      "רגרסיה היא משהו שעבד ונשבר. לכל סוג (התנהגות, מהירות, config, תלות) יש שער זול שתופס אותו: בדיקה שנכתבת מכל באג שתוקן, benchmark שמושווה ל-baseline, diff של plan שעובר review, lockfile, ובפרודקשן canary שעושה rollback כשה-SLO נשרף. וכשמשהו בכל זאת עובר, git bisect run מוצא את ה-commit ב-log2(N) צעדים."
    ),
    intro: T(
      `<p>A teammate cleans up the cart code on Tuesday. The pull request is tidy, the tests are green, and it's merged before lunch. On Wednesday support reports that the discount is applied twice. The same bug was reported and fixed half a year ago. The fix was correct, but nothing in the pipeline remembered it.</p>
<p>That is a <strong>regression</strong>: something that used to work and stopped. Review alone won't stop regressions, because the person who breaks a behavior usually doesn't know it exists.</p>
<p>In this lesson we'll build that memory into the pipeline, piece by piece. By the end you'll be able to look at a change and name the cheapest check that would catch what it could break. You'll also know how to find the guilty commit when every check misses.</p>`,
      `<p>ביום שלישי מישהו מהצוות מסדר את הקוד של עגלת הקניות. ה-PR נקי, הבדיקות ירוקות, והוא נכנס לפני הצהריים. ביום רביעי התמיכה מדווחת שההנחה מוחלת פעמיים. חיפוש בטיקטים מגלה את אותו באג בדיוק, שדווח ותוקן לפני חצי שנה. התיקון היה נכון, אבל שום דבר ב-pipeline לא זכר אותו.</p>
<p>לזה קוראים <strong>רגרסיה</strong>: משהו שעבד ונשבר. אי אפשר לסמוך על code review שימנע רגרסיות, כי מי ששובר התנהגות בדרך כלל לא יודע שהיא קיימת.</p>
<p>בשיעור הזה נבנה את הזיכרון הזה לתוך ה-pipeline, חלק אחרי חלק. בסוף תוכל להסתכל על שינוי, להגיד מה הוא עלול לשבור, ולנקוב בבדיקה הזולה ביותר שתתפוס את זה. תדע גם איך מוצאים את ה-commit האשם כשכל הבדיקות האלה פספסו.</p>`
    ),
    analogy: T(
      "Think of an aircraft maintenance hangar. Every past accident became a line on the pre-flight checklist (regression tests). The engine is run on a test stand and its numbers are compared to the last run, not to a guess (performance baselines). Every part has a serial number and comes only from approved suppliers (lockfiles). And the first flight after maintenance is a short test flight with an instructor who can abort (canary with auto-rollback). Nobody relies on one check; each catches a different kind of failure cheaply.",
      "תחשוב על האנגר תחזוקה של מטוסים. כל תאונה בעבר הפכה לשורה ב-checklist שלפני הטיסה (בדיקות רגרסיה). המנוע מורץ על מתקן ניסוי והמספרים שלו מושווים לריצה הקודמת, לא לניחוש (baseline של ביצועים). לכל חלק יש מספר סידורי והוא מגיע רק מספקים מאושרים (lockfiles). והטיסה הראשונה אחרי תחזוקה היא טיסת מבחן קצרה עם מדריך שיכול לבטל (canary עם rollback אוטומטי). אף אחד לא סומך על בדיקה אחת; כל אחת תופסת סוג אחר של תקלה, בזול."
    ),
    sections: [
      {
        h: T("What could this change break, and where is it cheapest to notice?", "מה השינוי הזה עלול לשבור, ואיפה הכי זול לגלות את זה?"),
        body: T(
          `<p>Many teams answer regressions with one big suite of end-to-end (E2E) tests, which drive the whole system like a user. It's more useful to ask about each change: <strong>what kind of regression could this cause, and where is the cheapest place to catch it?</strong></p>
<p>Cheap nearly always means early. A failing unit test costs a minute. A rollback costs an incident. So for each kind of regression we want a <strong>gate</strong>, an automatic check that stops the change early, and a second gate behind it.</p>
<p>Read the third column first, and notice how rarely the answer is "an E2E test":</p>
<table>
<tr><th>Regression type</th><th>Example</th><th>Cheapest gate</th><th>Backup gate</th></tr>
<tr><td>Functional (logic)</td><td>Discount applied twice after a refactor</td><td>Unit test written from the original bug</td><td>Contract / E2E test on the PR</td></tr>
<tr><td>Output shape</td><td>Invoice PDF or API JSON changes silently</td><td>Golden / snapshot test</td><td>Consumer contract test</td></tr>
<tr><td>Performance</td><td>p99 from 180 ms to 420 ms</td><td>Benchmark vs baseline in CI</td><td>Canary latency analysis</td></tr>
<tr><td>Config / infra</td><td>Terraform replaces the prod DB</td><td>Plan diff review + policy test</td><td>Deletion protection on the resource</td></tr>
<tr><td>Dependency</td><td>Minor bump of a JSON library changes date parsing</td><td>Lockfile + grouped, tested update PRs</td><td>Canary</td></tr>
<tr><td>Compatibility</td><td>Renamed field breaks old clients</td><td>Schema / breaking-change check (see <a href="#/lesson/backward-compat-deep"><code>backward-compat-deep</code></a>)</td><td>Contract tests</td></tr>
<tr><td>Data / schema</td><td>Migration locks a hot table</td><td>Migration linter (see <a href="#/lesson/db-migrations-zero-downtime"><code>db-migrations-zero-downtime</code></a>)</td><td>Run on a prod-sized clone</td></tr>
<tr><td>Anything that escaped</td><td>Error rate 0.1% to 2% on 5% of traffic</td><td>Canary + SLO burn-rate auto rollback</td><td>Feature-flag kill switch</td></tr>
</table>
<p>The double discount from our story is the first row. A unit test written when the bug was first fixed would have failed on Tuesday morning, on the author's own laptop.</p>
<blockquote>💡 Real world: in postmortems, "we had a test for that" is rare, and "we had a test for the neighbor of that" is common. The single highest-value habit is the rule <strong>no bug fix merges without a test that failed before the fix</strong>.</blockquote>
<p>So let's start with that test. What does it look like, and which other tests belong around it?</p>`,
          `<p>הרבה צוותים מתמודדים עם רגרסיות בעזרת suite אחד גדול של בדיקות end-to-end (או E2E), שמפעילות את כל המערכת כמו משתמש, ומקווים שהוא יתפוס הכול. מועיל יותר לשאול שתי שאלות על כל שינוי: <strong>איזה סוג רגרסיה הוא יכול לגרום, ואיפה המקום הכי זול לתפוס אותה?</strong></p>
<p>"הכי זול" הוא כמעט תמיד "הכי מוקדם". Unit test שנכשל עולה דקה. Rollback עולה תקלה. לכן לכל סוג של רגרסיה נרצה <strong>שער</strong>, בדיקה אוטומטית שעוצרת את השינוי, מוקדם ככל האפשר, ומאחוריו שער שני.</p>
<p>הטבלה היא המפה להמשך השיעור. קרא קודם את העמודה השלישית, ושים לב כמה נדיר שהתשובה היא "בדיקת E2E":</p>
<table>
<tr><th>סוג הרגרסיה</th><th>דוגמה</th><th>השער הכי זול</th><th>שער גיבוי</th></tr>
<tr><td>פונקציונלית (לוגיקה)</td><td>הנחה שמוחלת פעמיים אחרי refactor</td><td>Unit test שנכתב מהבאג המקורי</td><td>Contract או E2E על ה-PR</td></tr>
<tr><td>צורת הפלט</td><td>PDF של חשבונית או JSON של API משתנים בשקט</td><td>Golden / snapshot test</td><td>Contract test של הצרכן</td></tr>
<tr><td>ביצועים</td><td>p99 קופץ מ-180 ms ל-420 ms</td><td>Benchmark מול baseline ב-CI</td><td>ניתוח latency ב-canary</td></tr>
<tr><td>Config ותשתית</td><td>Terraform מחליף את ה-DB של prod</td><td>Review ל-diff של ה-plan ו-policy test</td><td>Deletion protection על המשאב</td></tr>
<tr><td>תלות</td><td>Minor bump לספריית JSON משנה פענוח תאריכים</td><td>Lockfile ו-PRs מקובצים ונבדקים לעדכונים</td><td>Canary</td></tr>
<tr><td>תאימות</td><td>שם שדה ששונה שובר לקוחות ישנים</td><td>בדיקת schema ושינויים שוברים (ראה <a href="#/lesson/backward-compat-deep"><code>backward-compat-deep</code></a>)</td><td>Contract tests</td></tr>
<tr><td>Data ו-schema</td><td>Migration שנועל טבלה חמה</td><td>Linter למיגרציות (ראה <a href="#/lesson/db-migrations-zero-downtime"><code>db-migrations-zero-downtime</code></a>)</td><td>הרצה על עותק בגודל prod</td></tr>
<tr><td>כל מה שברח</td><td>Error rate עולה מ-0.1% ל-2% על 5% מהתעבורה</td><td>Canary ו-rollback אוטומטי לפי burn rate של ה-SLO</td><td>Kill switch ב-feature flag</td></tr>
</table>
<p>ההנחה הכפולה מהסיפור שלנו היא השורה הראשונה. Unit test שהיה נכתב כשהבאג תוקן בפעם הראשונה היה נכשל כבר ביום שלישי בבוקר, על הלפטופ של מי שכתב את השינוי.</p>
<blockquote>💡 מהשטח: ב-postmortems כמעט אף פעם לא שומעים "הייתה לנו בדיקה לזה". הרבה יותר שומעים "הייתה לנו בדיקה למשהו ליד". ההרגל הכי משתלם הוא הכלל: <strong>שום תיקון באג לא נכנס בלי בדיקה שנכשלה לפני התיקון</strong>.</blockquote>
<p>אז נתחיל מהבדיקה הזאת. איך היא נראית, ואילו בדיקות אחרות צריכות להיות סביבה?</p>`
        )
      },
      {
        h: T("The bug that can't come back: tests from bugs, and golden files", "הבאג שלא יכול לחזור: בדיקות מבאגים ו-golden files"),
        body: T(
          `<p>The simplest way to stop a bug from returning is to turn it into a test. Every incident or bug ticket ends with a test that reproduces it, named after the behavior, with the ticket number in a comment. Here is the one for our discount. Notice that it calls <code>recalculate()</code> twice, which is what the refactor broke:</p>
<pre>def test_discount_not_applied_twice_when_cart_is_recalculated():
    # BUG-4182: refactor of recalc() re-applied coupon on every call
    cart = Cart(items=[Item(price=100)], coupon="TEN")
    cart.recalculate()
    cart.recalculate()
    assert cart.total == 90</pre>
<p>This way <strong>the regression suite grows from real bugs</strong>, not from guesses.</p>
<p>How should these tests be divided between levels? The <strong>test pyramid</strong> says many unit tests, fewer integration tests, very few E2E. The <strong>testing trophy</strong>, popular in frontend, puts most of the weight on integration tests, because many real regressions hide in the wiring, the serialization and the queries. Both agree about the expensive tip: E2E tests are slow and flaky (they sometimes fail for no real reason), so keep only the critical journeys there. The <a href="#/lesson/pr-test-strategy">test strategy lesson</a> goes deeper.</p>
<p>Some outputs are too big to check field by field: rendered HTML, a CLI's help text, a generated Kubernetes manifest, an API response. For them there are <strong>golden (snapshot) tests</strong>, which save the whole output in a file and fail on any difference. They catch "I didn't mean to change that". When the change is intended, you regenerate the file with one flag, and that flag is also the danger:</p>
<pre>go test ./render/... -update      # project convention: rewrite testdata/*.golden
npx jest -u                       # rewrite all failing snapshots</pre>
<p>Both commands accept whatever the code produces now, right or wrong. So a golden-file diff must appear in the PR and be read like code. A PR that regenerates 40 snapshots with no explanation is a regression with a stamp of approval.</p>
<blockquote>⚠️ Production tip: keep golden files small and deterministic. Strip timestamps, random IDs and map ordering before comparing, or the test becomes flaky and people learn to run <code>-u</code> blindly.</blockquote>
<p>All of these tests ask whether the answer is right. None of them notices that the right answer now takes twice as long.</p>`,
          `<p>הדרך הפשוטה ביותר למנוע מבאג לחזור היא להפוך אותו לבדיקה. כל תקלה או טיקט באג נגמרים בבדיקה שמשחזרת אותם, עם שם שמתאר את ההתנהגות ומספר הטיקט בהערה. הנה הבדיקה של ההנחה שלנו. שים לב שהיא קוראת ל-<code>recalculate()</code> פעמיים, וזה בדיוק מה שה-refactor שבר:</p>
<pre>def test_discount_not_applied_twice_when_cart_is_recalculated():
    # BUG-4182: refactor of recalc() re-applied coupon on every call
    cart = Cart(items=[Item(price=100)], coupon="TEN")
    cart.recalculate()
    cart.recalculate()
    assert cart.total == 90</pre>
<p>אחרי כמה שנים <strong>ה-suite של הרגרסיה גדל מבאגים אמיתיים</strong>, ולא מניחושים על מה שאולי ייכשל.</p>
<p>איך מחלקים את הבדיקות בין הרמות? <strong>פירמידת הבדיקות</strong> אומרת: הרבה unit tests, פחות integration, ומעט מאוד E2E. <strong>ה-testing trophy</strong>, שפופולרי ב-frontend, שם את רוב המשקל על integration tests, כי הרבה רגרסיות אמיתיות מסתתרות בחיווט, ב-serialization וב-queries. שתי הגישות מסכימות על הקצה היקר: בדיקות E2E איטיות ו-flaky (נכשלות לפעמים בלי סיבה אמיתית), ולכן משאירים שם רק את המסלולים הקריטיים. אפשר להעמיק <a href="#/lesson/pr-test-strategy">בשיעור על אסטרטגיית בדיקות</a>.</p>
<p>יש פלטים גדולים מכדי לבדוק שדה אחרי שדה: HTML מרונדר, טקסט העזרה של CLI, manifest של Kubernetes שנוצר מתבנית, תשובת API. בשבילם יש בדיקות <strong>golden (snapshot)</strong>, ששומרות את כל הפלט בקובץ ונכשלות על כל הבדל. הן תופסות את ה"לא התכוונתי לשנות את זה". כשהשינוי מכוון, מייצרים את הקובץ מחדש עם דגל אחד, והדגל הזה הוא גם הסכנה:</p>
<pre>go test ./render/... -update      # project convention: rewrite testdata/*.golden
npx jest -u                       # rewrite all failing snapshots</pre>
<p>שתי הפקודות מקבלות את מה שהקוד מייצר עכשיו, נכון או שגוי. לכן מתייחסים ל-diff של golden file כמו לקוד: הוא חייב להופיע ב-PR, ומישהו חייב לקרוא אותו. PR שמייצר מחדש 40 snapshots בלי הסבר הוא רגרסיה עם חותמת אישור.</p>
<blockquote>⚠️ טיפ לפרודקשן: שמור על golden files קטנים ודטרמיניסטיים. הסר timestamps, מזהים אקראיים וסדר של maps לפני ההשוואה, אחרת הבדיקה הופכת ל-flaky ואנשים לומדים להריץ <code>-u</code> בעיניים עצומות.</blockquote>
<p>כל הבדיקות האלה שואלות אם התשובה נכונה. אף אחת מהן לא שמה לב שהתשובה הנכונה לוקחת עכשיו פי שניים זמן.</p>`
        )
      },
      {
        h: T("Right answer, twice as slow: catching performance regressions", "תשובה נכונה, פי שניים לאט: לתפוס רגרסיות ביצועים"),
        body: T(
          `<p>Performance regressions are the ones nobody notices in review: one extra query in a loop, a regex compiled on every request, a JSON payload that grew. Two kinds of CI gates catch them.</p>
<p>The first asks "is the service still fast enough?". It's a <strong>load test with hard thresholds</strong> against a staging or ephemeral environment. In this k6 script, look at <code>thresholds</code>, where the limits are written as part of the test:</p>
<pre>// perf/checkout.js
import http from "k6/http";
export const options = {
  vus: 50, duration: "3m",
  thresholds: {
    http_req_failed:   ["rate&lt;0.01"],                 // under 1% errors
    http_req_duration: ["p(95)&lt;300", "p(99)&lt;600"],    // ms
    "http_req_duration{name:checkout}": [
      { threshold: "p(95)&lt;400", abortOnFail: true, delayAbortEval: "30s" }
    ],
  },
};
export default function () {
  http.post(\`\${__ENV.BASE_URL}/api/checkout\`, JSON.stringify({ cart: 42 }),
            { headers: { "Content-Type": "application/json" }, tags: { name: "checkout" } });
}</pre>
<p>Fifty virtual users run for three minutes. If more than 1% of the requests fail, or p95 passes 300 ms, the threshold fails and <code>k6 run</code> exits with a non-zero code, so the pipeline fails too. The checkout request has its own limit, and <code>abortOnFail</code> stops the run early instead of finishing a test that has already failed.</p>
<p>The second gate asks "did this commit make the code slower?". That's a <strong>micro-benchmark compared to a baseline</strong>, not to an absolute number. Shared CI runners are noisy, and 5-15% variance between runs is normal, so a single run proves nothing. Run several times on both versions and compare statistically. Look at the last two values of the output:</p>
<pre>git stash; go test -bench=. -count=10 ./pricing &gt; old.txt; git stash pop
go test -bench=. -count=10 ./pricing &gt; new.txt
benchstat old.txt new.txt
# name        old time/op  new time/op  delta
# Quote-8     41.2µs ± 2%  57.9µs ± 3%  +40.53%  (p=0.000 n=10+10)</pre>
<p><code>git stash</code> puts your change aside so the first run measures the old code. The delta says the new code is about 40% slower, and the p-value says it's very unlikely to be noise. Fail the build on "slower by more than X% with p &lt; 0.05", where X is above your noise floor (often 10%).</p>
<p>To keep the noise low, use dedicated or larger runners for performance jobs, and pin the CPU frequency if you host them yourself. Store the results over time as well. A creep of 2% per week passes every single gate and is visible only on a graph.</p>
<blockquote>💡 Real world: the cheapest performance gate is often not timing at all but counting: assert the number of SQL queries per request (N+1 detectors), allocations per operation, or bundle size in KB. Counts are deterministic, so they never flake.</blockquote>
<p>So far every gate watched our own code. But the change that takes the site down may be one line of YAML, or a library somebody else released.</p>`,
          `<p>רגרסיות ביצועים הן אלה שאף אחד לא רואה ב-review: עוד query בתוך לולאה, regex שמתקמפל בכל בקשה, payload של JSON שגדל. שני סוגים של שערים ב-CI תופסים אותן.</p>
<p>הראשון שואל "האם השירות עדיין מהיר מספיק?". זו <strong>בדיקת עומס עם thresholds קשיחים</strong> מול סביבת staging או סביבה זמנית. בסקריפט הבא של k6, הסתכל על <code>thresholds</code>, שם המגבלות כתובות כחלק מהבדיקה:</p>
<pre>// perf/checkout.js
import http from "k6/http";
export const options = {
  vus: 50, duration: "3m",
  thresholds: {
    http_req_failed:   ["rate&lt;0.01"],                 // under 1% errors
    http_req_duration: ["p(95)&lt;300", "p(99)&lt;600"],    // ms
    "http_req_duration{name:checkout}": [
      { threshold: "p(95)&lt;400", abortOnFail: true, delayAbortEval: "30s" }
    ],
  },
};
export default function () {
  http.post(\`\${__ENV.BASE_URL}/api/checkout\`, JSON.stringify({ cart: 42 }),
            { headers: { "Content-Type": "application/json" }, tags: { name: "checkout" } });
}</pre>
<p>חמישים משתמשים וירטואליים רצים שלוש דקות. אם יותר מ-1% מהבקשות נכשלות, או שה-p95 עובר 300 ms, ה-threshold נכשל והפקודה <code>k6 run</code> יוצאת עם קוד שגיאה, ולכן גם ה-pipeline נכשל. לבקשת ה-checkout יש מגבלה משלה, ו-<code>abortOnFail</code> עוצר את הריצה מוקדם במקום לסיים בדיקה שכבר נכשלה.</p>
<p>השער השני שואל "האם ה-commit הזה האט את הקוד?". זה <strong>micro-benchmark שמושווה ל-baseline</strong>, ולא למספר מוחלט. Runners משותפים ב-CI רועשים, ושונות של 5-15% בין ריצות היא נורמלית, אז ריצה אחת לא מוכיחה כלום. מריצים כמה פעמים על שתי הגרסאות ומשווים סטטיסטית. בפלט, הסתכל על שני הערכים האחרונים:</p>
<pre>git stash; go test -bench=. -count=10 ./pricing &gt; old.txt; git stash pop
go test -bench=. -count=10 ./pricing &gt; new.txt
benchstat old.txt new.txt
# name        old time/op  new time/op  delta
# Quote-8     41.2µs ± 2%  57.9µs ± 3%  +40.53%  (p=0.000 n=10+10)</pre>
<p>הפקודה <code>git stash</code> שמה את השינוי שלך בצד, כדי שהריצה הראשונה תמדוד את הקוד הישן. ההפרש אומר שהקוד החדש איטי בערך ב-40%, וה-p-value אומר שמאוד לא סביר שזה רעש. שער הגיוני מכשיל את ה-build על "איטי ביותר מ-X% עם p &lt; 0.05", כש-X נמצא מעל רצפת הרעש שלך (לרוב 10%).</p>
<p>כדי להוריד את הרעש, השתמש ב-runners ייעודיים או גדולים יותר ל-jobs של ביצועים, וקבע את תדר ה-CPU אם אתה מארח אותם בעצמך. שמור גם את התוצאות לאורך זמן. זחילה של 2% בשבוע עוברת כל שער בנפרד, ורואים אותה רק בגרף.</p>
<blockquote>💡 מהשטח: שער הביצועים הכי זול הוא לפעמים בכלל לא מדידת זמן אלא ספירה: assert על מספר שאילתות SQL לבקשה (גלאי N+1), הקצאות זיכרון לפעולה, או גודל ה-bundle ב-KB. ספירות הן דטרמיניסטיות, אז הן אף פעם לא flaky.</blockquote>
<p>עד כאן כל השערים שמרו על הקוד שלנו. אבל השינוי שמפיל את האתר יכול להיות שורת YAML אחת, או ספרייה שמישהו אחר שחרר.</p>`
        )
      },
      {
        h: T("The change that isn't code: config, infrastructure and dependencies", "השינוי שהוא לא קוד: config, תשתית ותלויות"),
        body: T(
          `<p>A large share of production incidents start with a config or infrastructure change. Unit tests never see those changes, so they need gates of their own.</p>
<p>For Terraform the gate is the <strong>plan</strong>: the list of what will change, before anything changes. Save it as an artifact, have a person read it, and let a policy test read it too. The dangerous words are <code>must be replaced</code> and <code>destroy</code>. This example turns the plan into JSON and runs a rule against it:</p>
<pre>terraform plan -out=tf.plan
terraform show -json tf.plan &gt; plan.json
conftest test plan.json -p policy/        # OPA/Rego rules

# policy/deny_destroy.rego
package main
deny contains msg if {
  rc := input.resource_changes[_]
  rc.change.actions[_] == "delete"
  startswith(rc.type, "aws_db_")
  msg := sprintf("refusing to delete database %s", [rc.address])
}</pre>
<p>The rule looks at every planned change, and if one of them deletes a resource whose type starts with <code>aws_db_</code>, the pipeline stops with a clear message. "Must be replaced" is caught as well, because a replacement contains a delete.</p>
<p>The same idea works for every other config file: <strong>validate it in CI with the tool that will load it</strong>. Use <code>kubeconform</code> for manifests (or <code>helm template | kubeconform</code> for a chart), <code>promtool check rules</code> for alerts, <code>nginx -t</code> for nginx, and JSON Schema for your application's config. A typo in an alert rule silently disables the alert, which is a regression in your safety net itself.</p>
<p>Dependencies are changes that other people make. First make the installation <strong>reproducible</strong>: commit lockfiles, and install only from them (<code>npm ci</code>, <code>pnpm install --frozen-lockfile</code>, <code>pip install --require-hashes -r requirements.txt</code>, <code>uv sync --locked</code>). Then make the updates <strong>deliberate</strong>, with a bot such as Renovate that opens small, grouped, tested PRs:</p>
<pre>// renovate.json
{
  "extends": ["config:recommended"],
  "minimumReleaseAge": "3 days",
  "packageRules": [
    { "matchUpdateTypes": ["minor", "patch"], "groupName": "non-major deps",
      "schedule": ["before 6am on monday"] },
    { "matchUpdateTypes": ["major"], "dependencyDashboardApproval": true }
  ]
}</pre>
<p>Minor and patch updates arrive together, once a week. Major versions wait until somebody approves them. And nothing is proposed before it's three days old, which gives the ecosystem time to find broken or malicious releases before you do.</p>
<blockquote>⚠️ Production tip: one weekly grouped PR that passes the full suite is something a person can review. Thirty separate PRs get auto-merged without reading.</blockquote>
<p>Some regressions will still get through to production. What catches them there?</p>`,
          `<p>חלק גדול מתקלות הפרודקשן מתחיל בשינוי של config או תשתית. Unit tests אף פעם לא רואים את השינויים האלה, ולכן הם צריכים שערים משלהם.</p>
<p>ב-Terraform השער הוא ה-<strong>plan</strong>: הרשימה של מה שישתנה, לפני שמשהו משתנה. שומרים אותו כ-artifact, נותנים לאדם לקרוא אותו, ונותנים גם ל-policy test לקרוא אותו. המילים המסוכנות הן <code>must be replaced</code> ו-<code>destroy</code>. הדוגמה הבאה הופכת את ה-plan ל-JSON ומריצה עליו חוק:</p>
<pre>terraform plan -out=tf.plan
terraform show -json tf.plan &gt; plan.json
conftest test plan.json -p policy/        # OPA/Rego rules

# policy/deny_destroy.rego
package main
deny contains msg if {
  rc := input.resource_changes[_]
  rc.change.actions[_] == "delete"
  startswith(rc.type, "aws_db_")
  msg := sprintf("refusing to delete database %s", [rc.address])
}</pre>
<p>החוק עובר על כל שינוי מתוכנן, ואם אחד מהם מוחק משאב שהסוג שלו מתחיל ב-<code>aws_db_</code>, ה-pipeline נעצר עם הודעה ברורה. גם "must be replaced" נתפס, כי החלפה כוללת מחיקה.</p>
<p>אותו רעיון עובד לכל קובץ config אחר: <strong>בודקים אותו ב-CI עם הכלי שיטען אותו</strong>. משתמשים ב-<code>kubeconform</code> ל-manifests (או ב-<code>helm template | kubeconform</code> ל-chart), ב-<code>promtool check rules</code> להתראות, ב-<code>nginx -t</code> ל-nginx, וב-JSON Schema ל-config של האפליקציה שלך. שגיאת הקלדה ב-alert rule מכבה את ההתראה בשקט, וזו רגרסיה ברשת הביטחון עצמה.</p>
<p>תלויות הן שינויים שאנשים אחרים עושים. קודם דואגים שההתקנה תהיה <strong>ניתנת לשחזור</strong>: עושים commit ל-lockfiles ומתקינים רק מהם (<code>npm ci</code>, <code>pnpm install --frozen-lockfile</code>, <code>pip install --require-hashes -r requirements.txt</code>, <code>uv sync --locked</code>). אחר כך דואגים שהעדכונים יהיו <strong>מכוונים</strong>, ונותנים לבוט כמו Renovate לפתוח PRs קטנים ומקובצים שמריצים את הבדיקות:</p>
<pre>// renovate.json
{
  "extends": ["config:recommended"],
  "minimumReleaseAge": "3 days",
  "packageRules": [
    { "matchUpdateTypes": ["minor", "patch"], "groupName": "non-major deps",
      "schedule": ["before 6am on monday"] },
    { "matchUpdateTypes": ["major"], "dependencyDashboardApproval": true }
  ]
}</pre>
<p>עדכוני minor ו-patch מגיעים יחד, פעם בשבוע. גרסאות major מחכות עד שמישהו מאשר אותן. ושום גרסה לא מוצעת לפני שמלאו לה שלושה ימים, מה שנותן לאקוסיסטם זמן למצוא גרסאות שבורות או זדוניות לפניך.</p>
<blockquote>⚠️ טיפ לפרודקשן: PR שבועי אחד מקובץ שעובר את כל ה-suite הוא משהו שאדם יכול באמת לקרוא. שלושים PRs נפרדים נכנסים ב-auto-merge בלי שאף אחד מסתכל.</blockquote>
<p>עכשיו השינוי עבר את כל מה שאפשר לבדוק לפני פרודקשן. חלק מהרגרסיות יעברו בכל זאת, אז מה תופס אותן שם?</p>`
        )
      },
      {
        h: T("The last gate: a small slice of real traffic", "השער האחרון: פרוסה קטנה של תעבורה אמיתית"),
        body: T(
          `<p>Some regressions appear only with real traffic, real data and real scale. The last gate is therefore to <strong>expose the change to a small slice and let metrics, not people, decide</strong> whether it continues.</p>
<p>This is a <strong>canary</strong>: send 5% of the traffic to the new version, and compare its error rate and latency to the stable version over the same window (not to yesterday, when the traffic was different). Argo Rollouts, Flagger and Kayenta automate the comparison (see <a href="#/lesson/k8s-argo-rollouts">the Argo Rollouts lesson</a>).</p>
<p>How bad is bad enough to roll back? The SLO can answer. If you promise 99.9% success, you're allowed 0.1% errors, and that allowance is the <strong>error budget</strong>. The <strong>burn rate</strong> says how many times faster than allowed you're spending it. This query computes the canary's burn rate and compares it to 14.4:</p>
<pre># canary error ratio divided by the error budget (0.001) = burn rate
(
  sum(rate(http_requests_total{app="checkout",track="canary",code=~"5.."}[5m]))
  /
  sum(rate(http_requests_total{app="checkout",track="canary"}[5m]))
) / 0.001 &gt; 14.4</pre>
<p>The top is the canary's share of failed requests, and dividing by 0.001 turns it into a burn rate. At 14.4, 2% of the monthly budget is gone in one hour. When the query returns a result during the bake period (the wait before the next step), the rollout stops and goes back by itself.</p>
<p>Two habits make this gate much stronger. Add <strong>deploy markers</strong> to the dashboards, for every deploy and every flag flip, because half of debugging a regression is asking "what changed at 14:32?". And put risky code paths behind a feature flag with a <strong>kill switch</strong>, so the fix is a toggle that takes seconds, not a rebuild (see <a href="#/lesson/arch-feature-flags">feature flags</a>).</p>
<blockquote>⚠️ Production tip: a canary on 5% of traffic with 20 requests per minute cannot detect a 1% error increase in 10 minutes. There is not enough data. Size the canary window by traffic volume, or use a larger slice for low-traffic services.</blockquote>
<p>Suppose a regression got past even this, and you discover it weeks later, hundreds of commits later. How do you find where it came in?</p>`,
          `<p>חלק מהרגרסיות מופיעות רק עם תעבורה אמיתית, data אמיתי וקנה מידה אמיתי. לכן השער האחרון הוא <strong>לחשוף את השינוי לפרוסה קטנה ולתת למטריקות, לא לאנשים, להחליט</strong> אם הוא ממשיך.</p>
<p>זה נקרא <strong>canary</strong>: שולחים 5% מהתעבורה לגרסה החדשה, ומשווים את ה-error rate וה-latency שלה לגרסה היציבה באותו חלון זמן. לא משווים לאתמול, כי אתמול הייתה תעבורה אחרת. הכלים Argo Rollouts, Flagger ו-Kayenta עושים את ההשוואה אוטומטית (פרטים <a href="#/lesson/k8s-argo-rollouts">בשיעור על Argo Rollouts</a>).</p>
<p>כמה גרוע זה צריך להיות כדי שנעשה rollback? תשובה טובה מגיעה מה-SLO. אם הבטחת 99.9% הצלחה, מותר לך 0.1% שגיאות, והמכסה הזאת היא ה-<strong>error budget</strong>. ה-<strong>burn rate</strong> אומר פי כמה מהר מהמותר אתה מבזבז אותה. השאילתה הבאה מחשבת את ה-burn rate של ה-canary ומשווה אותו ל-14.4:</p>
<pre># canary error ratio divided by the error budget (0.001) = burn rate
(
  sum(rate(http_requests_total{app="checkout",track="canary",code=~"5.."}[5m]))
  /
  sum(rate(http_requests_total{app="checkout",track="canary"}[5m]))
) / 0.001 &gt; 14.4</pre>
<p>החלק העליון הוא שיעור הבקשות שנכשלו ב-canary, והחלוקה ב-0.001 הופכת אותו ל-burn rate. בקצב של 14.4, בשעה אחת נעלמים 2% מהתקציב החודשי. אם השאילתה מחזירה תוצאה בזמן ה-bake (ההמתנה לפני השלב הבא), ה-rollout נעצר וחוזר אחורה לבד.</p>
<p>שני הרגלים מחזקים מאוד את השער הזה. הוסף ל-dashboards <strong>סימוני deploy</strong>, לכל deploy ולכל שינוי flag, כי חצי מהדיבאג של רגרסיה הוא השאלה "מה השתנה ב-14:32?". ושים מסלולי קוד מסוכנים מאחורי feature flag עם <strong>kill switch</strong>, כך שהתיקון הוא toggle של שניות ולא build מחדש (ראה <a href="#/lesson/arch-feature-flags">feature flags</a>).</p>
<blockquote>⚠️ טיפ לפרודקשן: canary על 5% מהתעבורה עם 20 בקשות בדקה לא יכול לזהות עלייה של 1% בשגיאות תוך 10 דקות. פשוט אין מספיק data. קבע את חלון ה-canary לפי נפח התעבורה, או השתמש בפרוסה גדולה יותר לשירותים עם מעט תעבורה.</blockquote>
<p>נניח שרגרסיה עברה אפילו את זה, ואתה מגלה אותה שבועות אחר כך, אחרי מאות commits. איך מוצאים איפה היא נכנסה?</p>`
        )
      },
      {
        h: T("Which of 600 commits did it? Let git bisect answer", "מי מ-600 ה-commits אשם? תן ל-git bisect לענות"),
        body: T(
          `<p>Version v2.14.0 was fine and today's code isn't, with 600 commits between them. That calls for a binary search: test the middle commit, throw away half, and repeat. <code>git bisect</code> does this, and needs only about log2(600) = 10 tests.</p>
<p>With <code>git bisect run</code> you don't even test by hand. You give it a script, and the exit code is the verdict: <strong>0 = good, 1-127 = bad, 125 = skip</strong> (this commit can't be tested, for example because it doesn't build). The script below turns a performance regression into such a verdict:</p>
<pre>git bisect start HEAD v2.14.0        # bad, then good
git bisect run ./bisect-perf.sh
# ...
# 3f9c2e1a is the first bad commit
git bisect reset

# bisect-perf.sh: a performance regression as a pass/fail test
#!/usr/bin/env bash
go build -o /tmp/svc ./cmd/svc || exit 125     # can't build: skip
go test -run=^$ -bench=BenchmarkQuote -count=5 ./pricing \\
  | awk '/BenchmarkQuote/ {sum+=$3; n++} END {exit (sum/n &gt; 50000) ? 1 : 0}'   # ns/op</pre>
<p>Git checks out a commit, the script builds it, runs the benchmark five times and averages. Above 50,000 ns per operation the exit code is 1, which means "bad". At the end Git prints the first bad commit, and <code>git bisect reset</code> takes you back.</p>
<p>There is one condition: bisect works well only if <strong>every commit builds and passes tests</strong>. That's a strong argument for squash-merging PRs or keeping each commit green, and for merge queues (see <a href="#/lesson/cicd-fast-reliable">fast and reliable CI</a>). More tricks for searching history are in <a href="#/lesson/git-debugging">debugging with Git</a>.</p>
<blockquote>💡 Real world: the method works on more than commits. Bisect deploys (which release first showed the error in the dashboards), feature flags (turn half off), and config (revert half the keys). Split, test, repeat.</blockquote>
<p>Back to the double discount. The team fixes it again, but this time the PR contains the test that failed before the fix, so the third time won't come. After every regression, ask which row of the first table should have caught it, and add that gate.</p>`,
          `<p>אתה יודע שגרסה v2.14.0 הייתה תקינה ושהקוד של היום לא, וביניהם יש 600 commits. כאן מתאים חיפוש בינארי: בודקים את ה-commit האמצעי, זורקים חצי, וחוזרים. זה מה ש-<code>git bisect</code> עושה, ומספיקות לו בערך log2(600) = 10 בדיקות.</p>
<p>עם <code>git bisect run</code> אתה אפילו לא בודק ידנית. נותנים לו סקריפט, וקוד היציאה הוא פסק הדין: <strong>0 = טוב, 1-127 = רע, 125 = דלג</strong> (את ה-commit הזה אי אפשר לבדוק, למשל כי הוא לא מתקמפל). הסקריפט הבא הופך רגרסיית ביצועים לפסק דין כזה:</p>
<pre>git bisect start HEAD v2.14.0        # bad, then good
git bisect run ./bisect-perf.sh
# ...
# 3f9c2e1a is the first bad commit
git bisect reset

# bisect-perf.sh: a performance regression as a pass/fail test
#!/usr/bin/env bash
go build -o /tmp/svc ./cmd/svc || exit 125     # can't build: skip
go test -run=^$ -bench=BenchmarkQuote -count=5 ./pricing \\
  | awk '/BenchmarkQuote/ {sum+=$3; n++} END {exit (sum/n &gt; 50000) ? 1 : 0}'   # ns/op</pre>
<p>ה-Git עושה checkout ל-commit, והסקריפט בונה אותו, מריץ את ה-benchmark חמש פעמים ומחשב ממוצע. מעל 50,000 ns לפעולה קוד היציאה הוא 1, כלומר "רע". אחרי בערך עשרה סיבובים Git מדפיס את ה-commit הרע הראשון, ו-<code>git bisect reset</code> מחזיר אותך למקום שממנו התחלת.</p>
<p>יש תנאי אחד: bisect עובד טוב רק אם <strong>כל commit מתקמפל ועובר בדיקות</strong>. זה טיעון חזק ל-squash merge של PRs או לשמירה על כל commit ירוק, וגם ל-merge queues (ראה <a href="#/lesson/cicd-fast-reliable">CI מהיר ואמין</a>). עוד טריקים לחיפוש בהיסטוריה נמצאים <a href="#/lesson/git-debugging">בשיעור על דיבאג עם Git</a>.</p>
<blockquote>💡 מהשטח: השיטה עובדת על יותר מ-commits. אפשר לעשות bisect ל-deploys (איזה release הראה לראשונה את השגיאה ב-dashboards), ל-feature flags (מכבים חצי), ול-config (מחזירים חצי מהמפתחות). מחלקים, בודקים, חוזרים.</blockquote>
<p>ובחזרה להנחה הכפולה. הצוות מתקן אותה שוב, אבל הפעם ה-PR כולל את הבדיקה שנכשלה לפני התיקון, כך שפעם שלישית כבר לא תהיה. עשה את זה אחרי כל רגרסיה: כשמצאת אותה, שאל איזו שורה בטבלה הראשונה הייתה אמורה לתפוס אותה, והוסף את השער הזה.</p>`
        )
      }
    ],
    diagram: "commit ──► unit + bug-regression tests ──► golden/contract ──► perf vs baseline\n   │                                                          │\n   └─ lockfile / renovate        terraform plan + conftest ───┤\n                                                              ▼\n                     merge queue ──► staging ──► canary 5% ──► SLO burn gate ──► 100%\n                                                    │ burn > 14.4\n                                                    ▼\n                                              auto rollback ──► git bisect run",
    handsOn: [
      { cmd: "git bisect start HEAD v2.14.0 && git bisect run ./repro.sh && git bisect reset", what: T("Find the first bad commit automatically; repro.sh exits 0 for good, 1 for bad, 125 to skip.", "מוצא את ה-commit הרע הראשון אוטומטית; repro.sh יוצא עם 0 לטוב, 1 לרע ו-125 לדילוג.") },
      { cmd: "k6 run -e BASE_URL=https://staging.internal perf/checkout.js; echo \"exit=$?\"", what: T("Run a load test with thresholds; a breached threshold gives a non-zero exit code that fails CI.", "מריץ בדיקת עומס עם thresholds; threshold שנפרץ נותן קוד יציאה שאינו אפס ומכשיל את ה-CI.") },
      { cmd: "go test -bench=. -count=10 ./... > new.txt && benchstat old.txt new.txt", what: T("Compare benchmarks statistically against a baseline run instead of trusting one noisy run.", "משווה benchmarks סטטיסטית מול ריצת baseline במקום לסמוך על ריצה רועשת אחת.") },
      { cmd: "terraform plan -out=tf.plan && terraform show -json tf.plan | conftest test -p policy/ -", what: T("Turn the plan into JSON and fail the pipeline if a policy (e.g. no DB deletes) is violated.", "הופך את ה-plan ל-JSON ומכשיל את ה-pipeline אם policy (למשל אין מחיקת DB) מופרת.") },
      { cmd: "npm ci && npm ls --all | head -30", what: T("Install exactly what the lockfile says (fails if package.json and the lockfile disagree) and inspect the tree.", "מתקין בדיוק את מה שכתוב ב-lockfile (נכשל אם package.json וה-lockfile לא מסכימים) ומציג את עץ התלויות.") }
    ],
    mnemonic: T(
      "Every bug leaves a test, every number has a baseline, every plan gets read, every version is locked, and the canary gets the last word.",
      "כל באג משאיר בדיקה, לכל מספר יש baseline, כל plan נקרא, כל גרסה נעולה, וה-canary אומר את המילה האחרונה."
    ),
    pitfalls: [
      T("Comparing a benchmark to an absolute number on shared runners. Noise of 10% makes the gate either flaky or useless; compare to a baseline from the same runner, with several runs.", "להשוות benchmark למספר מוחלט על runners משותפים. רעש של 10% הופך את השער ל-flaky או לחסר תועלת; משווים ל-baseline מאותו runner, עם כמה ריצות."),
      T("Running snapshot update (-u) to make CI green. The diff was the regression; regenerated snapshots must be reviewed like code.", "להריץ עדכון snapshots (-u) רק כדי שה-CI יהיה ירוק. ה-diff היה הרגרסיה; snapshots שנוצרו מחדש חייבים review כמו קוד."),
      T("Fixing a bug without a test that failed before the fix. The same bug returns at the next refactor, often months later.", "לתקן באג בלי בדיקה שנכשלה לפני התיקון. אותו באג חוזר ב-refactor הבא, הרבה פעמים אחרי חודשים."),
      T("Trusting a canary on a low-traffic service. With too few requests the analysis passes by default; size the window or the slice by traffic.", "לסמוך על canary בשירות עם מעט תעבורה. כשיש מעט בקשות הניתוח עובר כברירת מחדל; קובעים את החלון או את הפרוסה לפי התעבורה.")
    ],
    interview: [
      {
        q: T("A release made checkout p99 go from 200 ms to 450 ms and nobody noticed for two weeks. How do you prevent the next one?", "Release העלה את ה-p99 של ה-checkout מ-200 ms ל-450 ms ואף אחד לא שם לב שבועיים. איך מונעים את הבא?"),
        a: T("Three layers. In CI: a k6 test on an ephemeral environment with p95/p99 thresholds on the checkout endpoint, plus benchmarks compared to main with benchstat and a 10% gate; and deterministic counts like queries per request. In rollout: canary analysis comparing canary vs stable latency, with auto rollback. In production: a latency SLO with burn-rate alerts so a 2x regression pages within an hour, and deploy markers on dashboards. Then git bisect run with a perf script to find this commit, and add its scenario to the perf suite.", "שלוש שכבות. ב-CI: בדיקת k6 על סביבה זמנית עם thresholds של p95/p99 על ה-endpoint של ה-checkout, ובנוסף benchmarks שמושווים ל-main עם benchstat ושער של 10%; וספירות דטרמיניסטיות כמו queries לבקשה. ב-rollout: ניתוח canary שמשווה latency בין canary ל-stable, עם rollback אוטומטי. בפרודקשן: SLO על latency עם התראות burn rate, כך שרגרסיה פי 2 מעירה מישהו תוך שעה, וסימוני deploy על ה-dashboards. ואז git bisect run עם סקריפט ביצועים כדי למצוא את ה-commit הזה, ומוסיפים את התרחיש שלו ל-suite של הביצועים.")
      },
      {
        q: T("How do you stop dependency updates from causing regressions without freezing dependencies forever?", "איך מונעים מעדכוני תלויות לגרום לרגרסיות בלי להקפיא תלויות לנצח?"),
        a: T("Make installs reproducible (committed lockfile, frozen installs, hashes), then update continuously in small batches: Renovate or Dependabot with grouped minor/patch PRs on a schedule, a minimum release age of a few days, majors behind manual approval. Every update PR runs the full suite, and update PRs go through the same canary as code. Small frequent updates are easy to bisect; a two-year jump is not.", "קודם הופכים התקנות לשחזוריות (lockfile ב-commit, התקנות frozen, hashes), ואז מעדכנים כל הזמן במנות קטנות: Renovate או Dependabot עם PRs מקובצים ל-minor/patch לפי לוח זמנים, גיל מינימלי של כמה ימים לגרסה, ו-majors רק באישור ידני. כל PR של עדכון מריץ את כל ה-suite ועובר את אותו canary כמו קוד. עדכונים קטנים ותכופים קל לעשות להם bisect; קפיצה של שנתיים לא.")
      }
    ],
    quiz: [
      {
        q: T("In a script used with `git bisect run`, what does exit code 125 mean?", "בסקריפט שרץ עם `git bisect run`, מה המשמעות של קוד יציאה 125?"),
        options: [T("The commit is bad", "ה-commit רע"), T("The commit is good", "ה-commit טוב"), T("This commit can't be tested, skip it", "אי אפשר לבדוק את ה-commit הזה, דלג עליו"), T("Abort the bisect session", "בטל את ה-bisect")],
        answer: 2,
        explain: T("0 is good, 1-127 (except 125) is bad, and 125 tells bisect to skip the commit, e.g. when it doesn't build.", "0 זה טוב, 1-127 (חוץ מ-125) זה רע, ו-125 אומר ל-bisect לדלג על ה-commit, למשל כשהוא לא מתקמפל.")
      },
      {
        q: T("What is the cheapest reliable gate for a Terraform change that would replace a production database?", "מה השער הזול והאמין ביותר לשינוי Terraform שיחליף database של פרודקשן?"),
        options: [T("Reviewing the saved plan diff and running a policy test that denies deletes", "Review ל-diff של ה-plan השמור והרצת policy test שאוסר מחיקות"), T("An E2E test after apply", "בדיקת E2E אחרי ה-apply"), T("A canary deployment", "Deployment של canary"), T("A unit test of the module", "Unit test למודול")],
        answer: 0,
        explain: T("The plan shows 'must be replaced' before anything happens; a conftest/OPA rule on the plan JSON makes it a hard gate. Everything after apply is too late.", "ה-plan מראה 'must be replaced' לפני שמשהו קורה; חוק conftest/OPA על ה-JSON של ה-plan הופך את זה לשער קשיח. כל מה שאחרי ה-apply מאוחר מדי.")
      },
      {
        q: T("Why compare benchmarks to a baseline with several runs instead of to a fixed number?", "למה משווים benchmarks ל-baseline עם כמה ריצות ולא למספר קבוע?"),
        options: [T("Fixed numbers are not allowed in CI", "אסור מספרים קבועים ב-CI"), T("It makes the pipeline faster", "זה מאיץ את ה-pipeline"), T("Baselines are required by k6", "k6 מחייב baseline"), T("Shared runners have 5-15% noise, so only a statistical comparison on the same hardware is meaningful", "ל-runners משותפים יש רעש של 5-15%, אז רק השוואה סטטיסטית על אותה חומרה משמעותית")],
        answer: 3,
        explain: T("Run-to-run variance on CI hardware swamps small regressions. benchstat with -count=10 on both commits tells you if a delta is real (p-value).", "השונות בין ריצות על חומרת CI מטביעה רגרסיות קטנות. benchstat עם count=10 על שני ה-commits אומר לך אם ההפרש אמיתי (p-value).")
      },
      {
        q: T("For a 99.9% SLO, what does a canary burn rate of 14.4 mean?", "ל-SLO של 99.9%, מה המשמעות של burn rate של 14.4 ב-canary?"),
        options: [T("14.4% of requests fail", "14.4% מהבקשות נכשלות"), T("The canary consumes error budget 14.4 times faster than allowed, about 2% of the monthly budget per hour", "ה-canary צורך error budget פי 14.4 מהר יותר מהמותר, בערך 2% מהתקציב החודשי בשעה"), T("Latency grew 14.4 ms", "ה-latency עלה ב-14.4 ms"), T("The canary has 14.4% of traffic", "ל-canary יש 14.4% מהתעבורה")],
        answer: 1,
        explain: T("Burn rate = observed error ratio / allowed error ratio (0.1%). 14.4 is the classic fast-burn threshold: 14.4 x 1h / 720h = 2% of a 30-day budget.", "Burn rate = יחס השגיאות בפועל חלקי היחס המותר (0.1%). 14.4 הוא סף ה-fast burn הקלאסי: 14.4 כפול שעה חלקי 720 שעות = 2% מתקציב של 30 יום.")
      }
    ],
    related: ["pr-test-strategy", "pr-integration-testing", "k8s-argo-rollouts", "git-debugging", "terraform-production-workflow", "arch-feature-flags", "rel-deployments"]
  });

  // ------------------------------------------------------------------ backward-compat-deep
  INFRA.lessons.push({
    id: "backward-compat-deep",
    track: "cloud",
    order: 150,
    icon: "🔁",
    level: 3,
    minutes: 18,
    title: T("Backward and Forward Compatibility for Real: Version Skew, APIs, Protobuf, Events, Config", "תאימות לאחור ולפנים באמת: version skew, APIs, Protobuf, events ו-config"),
    tldr: T(
      "Backward compatible = the new reader handles old data (new server, old clients). Forward compatible = the old reader handles new data (old pods, old consumers, rollbacks). Because N and N-1 always run together, sometimes for years, every change must be additive, every reader tolerant, field identities (names, protobuf numbers) never reused, and removals done only after measuring that nobody depends on them.",
      "תאימות לאחור = הקורא החדש מסתדר עם data ישן (שרת חדש, לקוחות ישנים). תאימות לפנים = הקורא הישן מסתדר עם data חדש (Pod-ים ישנים, צרכנים ישנים, rollbacks). כיוון ש-N ו-N-1 תמיד רצות יחד, לפעמים במשך שנים, כל שינוי חייב להיות תוספתי, כל קורא סובלני, זהות של שדות (שמות, מספרים ב-protobuf) לא ממוחזרת אף פעם, ומחיקות קורות רק אחרי שמדדת שאף אחד לא תלוי בהן."
    ),
    intro: T(
      `<p>You release version 2 of the orders service, which adds a new status, <code>REFUNDED</code>. Ten minutes later something unrelated looks wrong, so you do the safe thing and roll back. Now version 1 is running again, and it starts to crash: the database already holds rows that say <code>REFUNDED</code>, and version 1 has never heard of that value.</p>
<p>The code review asked "is this backward compatible?", and the honest answer was yes. It was the wrong question, or rather half of the question.</p>
<p>In this lesson we'll make the question precise, see how long old and new versions really live side by side, and then apply the same few rules to JSON APIs, protobuf, events, config and libraries. By the end you'll have a checklist you can paste into a pull request.</p>`,
      `<p>אתה משחרר את גרסה 2 של שירות ההזמנות, שמוסיפה סטטוס חדש בשם <code>REFUNDED</code>. עשר דקות אחר כך משהו אחר נראה לא תקין, אז אתה עושה את הדבר הבטוח: rollback. עכשיו גרסה 1 רצה שוב, ומתחילה לקרוס: ב-database כבר יש שורות עם <code>REFUNDED</code>, וגרסה 1 לא מכירה את הערך הזה.</p>
<p>ב-code review שאלו "זה תואם לאחור?", והתשובה הכנה הייתה כן. זו פשוט הייתה רק חצי מהשאלה.</p>
<p>בשיעור הזה נדייק את השאלה, נראה כמה זמן גרסאות ישנות וחדשות באמת חיות זו לצד זו, ואז ניישם את אותם כללים על JSON APIs, על protobuf, על events, על config ועל ספריות. בסוף יהיה לך checklist שאפשר להדביק ב-PR.</p>`
    ),
    analogy: T(
      "Electrical sockets. A new appliance that still fits the old wall socket is backward compatible. An old appliance that still works in a new socket design is forward compatible. Countries that changed plug shapes had years of adapters, because you cannot replace every appliance in every home on the same night. Your clients, pods and Kafka messages are those appliances: they upgrade on their own schedule, and some never do.",
      "שקעי חשמל. מכשיר חדש שעדיין נכנס לשקע הישן בקיר הוא תואם לאחור. מכשיר ישן שעדיין עובד בשקע בעיצוב החדש הוא תואם לפנים. מדינות ששינו את צורת התקע חיו שנים עם מתאמים, כי אי אפשר להחליף כל מכשיר בכל בית באותו לילה. הלקוחות, ה-Pod-ים וההודעות ב-Kafka שלך הם המכשירים האלה: הם מתעדכנים בקצב שלהם, וחלקם אף פעם לא."
    ),
    sections: [
      {
        h: T("Who writes, and who reads?", "מי כותב ומי קורא?"),
        body: T(
          `<p>"Is it backward compatible?" has no clear answer until you name <strong>who writes the data and who reads it</strong>. Then two questions appear. <strong>Backward compatible</strong> means the new reader can handle old data. <strong>Forward compatible</strong> means the old reader can handle new data.</p>
<p>The same pair hides in places that don't look like an API at all. In the table, compare the last two columns, and look for the row that describes our failed rollback:</p>
<table>
<tr><th>Writer</th><th>Reader</th><th>Backward compatible means</th><th>Forward compatible means</th></tr>
<tr><td>API client</td><td>API server</td><td>New server accepts old requests</td><td>Old server tolerates requests from a newer client</td></tr>
<tr><td>API server (response)</td><td>API client</td><td>New client parses old responses</td><td>Old client parses new responses (extra fields, new enum values)</td></tr>
<tr><td>Producer</td><td>Consumer</td><td>New consumer reads old events</td><td>Old consumer reads new events</td></tr>
<tr><td>App writes rows</td><td>App reads rows</td><td>New code reads rows written by old code</td><td>Old code (after rollback) reads rows written by new code</td></tr>
<tr><td>Config file</td><td>Binary</td><td>New binary loads old config</td><td>Old binary loads new config</td></tr>
<tr><td>Library</td><td>Caller</td><td>New library version works with old calling code (SemVer minor)</td><td>Rarely promised</td></tr>
</table>
<p>It's the fourth row: old code, running again after a rollback, reads rows written by new code. The change was backward compatible, and forward compatibility was missing.</p>
<p>The pair also tells you the order of work. <strong>Backward compatibility lets you upgrade readers first, and forward compatibility lets you upgrade writers first.</strong> When you can't control the order you need both, and in distributed systems that's almost always. During a rolling deploy some pods write new data that old pods read, and a rollback turns your new data into input for old code.</p>
<blockquote>💡 Real world: "rollback is safe" is a forward-compatibility claim. If release N writes a value that N-1 can't parse, rolling back to N-1 doesn't restore service; it moves the crash.</blockquote>
<p>So the previous version (N-1) and the new one (N) overlap. For how long?</p>`,
          `<p>לשאלה "זה תואם לאחור?" אין תשובה ברורה עד שאומרים <strong>מי כותב את ה-data ומי קורא אותו</strong>. ואז מתגלות שתי שאלות. <strong>תאימות לאחור</strong> אומרת שהקורא החדש מסתדר עם data ישן. <strong>תאימות לפנים</strong> אומרת שהקורא הישן מסתדר עם data חדש.</p>
<p>אותו זוג מסתתר גם במקומות שלא נראים בכלל כמו API. בטבלה, השווה בין שתי העמודות האחרונות, וחפש את השורה שמתארת את ה-rollback שנכשל לנו:</p>
<table>
<tr><th>כותב</th><th>קורא</th><th>תואם לאחור אומר</th><th>תואם לפנים אומר</th></tr>
<tr><td>לקוח API</td><td>שרת API</td><td>שרת חדש מקבל בקשות ישנות</td><td>שרת ישן סובל בקשות מלקוח חדש יותר</td></tr>
<tr><td>שרת API (תשובה)</td><td>לקוח API</td><td>לקוח חדש מפענח תשובות ישנות</td><td>לקוח ישן מפענח תשובות חדשות (שדות נוספים, ערכי enum חדשים)</td></tr>
<tr><td>Producer</td><td>Consumer</td><td>צרכן חדש קורא events ישנים</td><td>צרכן ישן קורא events חדשים</td></tr>
<tr><td>האפליקציה כותבת שורות</td><td>האפליקציה קוראת שורות</td><td>קוד חדש קורא שורות שקוד ישן כתב</td><td>קוד ישן (אחרי rollback) קורא שורות שקוד חדש כתב</td></tr>
<tr><td>קובץ config</td><td>Binary</td><td>Binary חדש טוען config ישן</td><td>Binary ישן טוען config חדש</td></tr>
<tr><td>ספרייה</td><td>הקוד שקורא לה</td><td>גרסה חדשה של הספרייה עובדת עם קוד קורא ישן (minor ב-SemVer)</td><td>כמעט אף פעם לא מובטח</td></tr>
</table>
<p>זו השורה הרביעית: קוד ישן, שרץ שוב אחרי rollback, קורא שורות שקוד חדש כתב. השינוי היה תואם לאחור, ומה שחסר היה תאימות לפנים.</p>
<p>הזוג הזה גם קובע את סדר העבודה. <strong>תאימות לאחור מאפשרת לשדרג קודם את הקוראים, ותאימות לפנים מאפשרת לשדרג קודם את הכותבים.</strong> כשאתה לא שולט בסדר צריך את שתיהן, ובמערכות מבוזרות זה כמעט תמיד. במהלך rolling deploy חלק מה-Pod-ים כותבים data חדש ש-Pod-ים ישנים קוראים, ו-rollback הופך את ה-data החדש שלך לקלט של קוד ישן.</p>
<blockquote>💡 מהשטח: "ה-rollback בטוח" היא טענה על תאימות לפנים. אם release N כותב ערך ש-N-1 לא יודע לפענח, rollback ל-N-1 לא מחזיר את השירות; הוא רק מזיז את הקריסה.</blockquote>
<p>אז הגרסה הקודמת (N-1) והגרסה החדשה (N) חיות במקביל. לכמה זמן?</p>`
        )
      },
      {
        h: T("How long do old and new really live together?", "כמה זמן הישן והחדש באמת חיים יחד?"),
        body: T(
          `<p>The period in which several versions of a writer or a reader exist together is called <strong>version skew</strong>. It's tempting to think of it as the few minutes of a deploy. Before you read the table, try to guess the longest one in your own system:</p>
<table>
<tr><th>Source of skew</th><th>Typical window</th></tr>
<tr><td>Rolling deploy of 40 pods</td><td>2-10 minutes</td></tr>
<tr><td>Canary with analysis, then progressive steps</td><td>1-24 hours</td></tr>
<tr><td>Multi-region rollout, one region per day</td><td>Days</td></tr>
<tr><td>Rollback</td><td>Reverse skew: new data, old code</td></tr>
<tr><td>Single-page app open in a browser tab</td><td>Days (until refresh)</td></tr>
<tr><td>Queued jobs with retries (e.g. Sidekiq retries for about 3 weeks by default)</td><td>Weeks</td></tr>
<tr><td>Cached serialized objects (Redis sessions, HTTP caches)</td><td>The TTL, often days</td></tr>
<tr><td>Kafka events (default retention 7 days; compacted topics and replays: forever)</td><td>Weeks to years</td></tr>
<tr><td>Mobile apps, IoT firmware, partner integrations</td><td>Years</td></tr>
</table>
<p>The deploy is the shortest window of all. Your promise has to cover the <strong>longest</strong> window that applies to your data, not the typical one.</p>
<p>Two things follow. First, a change is finished only when the oldest reader that can still see the data is gone, and that is something you <strong>measure</strong>, not assume. Good sources are the client version in a header, the versions of your consumer groups, or the app store's version share. This query asks who still sends an old field:</p>
<pre># measure the long tail before removing anything: who still sends the old field?
sum by (client_version) (rate(api_requests_total{route="/v1/orders",uses_field="customerName"}[1d]))</pre>
<p>The result is one line per client version. Until every line is at zero, somebody depends on <code>customerName</code>.</p>
<p>Second, rollbacks limit how fast you can remove things. If you might return to N-1, then N must not write anything N-1 can't read. That one sentence would have saved our release: first ship a version that understands <code>REFUNDED</code>, and only in the next one start writing it.</p>
<blockquote>⚠️ Production tip: a forced upgrade (a minimum supported app version) is the only way to put a limit on mobile skew. Build the "please update" screen into version 1, because you can't add it to clients that are already out there.</blockquote>
<p>Now that we know old readers will be around, which changes can we make to an API without hurting them?</p>`,
          `<p>התקופה שבה כמה גרסאות של כותב או קורא קיימות יחד נקראת <strong>version skew</strong>. מפתה לחשוב שאלה רק הדקות הבודדות של ה-deploy. לפני שאתה קורא את הטבלה, נסה לנחש מה החלון הארוך ביותר במערכת שלך:</p>
<table>
<tr><th>מקור ה-skew</th><th>חלון טיפוסי</th></tr>
<tr><td>Rolling deploy של 40 Pod-ים</td><td>2-10 דקות</td></tr>
<tr><td>Canary עם ניתוח, ואחריו שלבים הדרגתיים</td><td>שעה עד 24 שעות</td></tr>
<tr><td>Rollout על כמה regions, region אחד ביום</td><td>ימים</td></tr>
<tr><td>Rollback</td><td>Skew הפוך: data חדש, קוד ישן</td></tr>
<tr><td>Single-page app פתוחה בטאב בדפדפן</td><td>ימים (עד רענון)</td></tr>
<tr><td>Jobs בתור עם retries (למשל ב-Sidekiq ה-retries נמשכים כ-3 שבועות כברירת מחדל)</td><td>שבועות</td></tr>
<tr><td>אובייקטים מסורלזים ב-cache (sessions ב-Redis, HTTP caches)</td><td>ה-TTL, הרבה פעמים ימים</td></tr>
<tr><td>Events ב-Kafka (retention של 7 ימים כברירת מחדל; compacted topics ו-replays: לתמיד)</td><td>שבועות עד שנים</td></tr>
<tr><td>אפליקציות מובייל, firmware של IoT, אינטגרציות של שותפים</td><td>שנים</td></tr>
</table>
<p>ה-deploy הוא מהחלונות הקצרים ביותר. ההבטחה שלך צריכה לכסות את החלון <strong>הארוך ביותר</strong> שרלוונטי ל-data שלך, ולא את הטיפוסי.</p>
<p>מזה יוצאים שני דברים. ראשית, שינוי גמור רק כשהקורא הכי ישן שעדיין יכול לראות את ה-data נעלם, ואת זה <strong>מודדים</strong>, לא מניחים. מקורות טובים הם גרסת הלקוח ב-header, הגרסאות של ה-consumer groups שלך, או פילוח הגרסאות בחנות האפליקציות. השאילתה הבאה שואלת מי עדיין שולח שדה ישן:</p>
<pre># measure the long tail before removing anything: who still sends the old field?
sum by (client_version) (rate(api_requests_total{route="/v1/orders",uses_field="customerName"}[1d]))</pre>
<p>התוצאה היא שורה לכל גרסת לקוח. כל עוד לא כל השורות על אפס, מישהו תלוי ב-<code>customerName</code>.</p>
<p>שנית, rollbacks מגבילים כמה מהר אפשר למחוק דברים. אם ייתכן שתחזור ל-N-1, אסור ש-N יכתוב משהו ש-N-1 לא יודע לקרוא. המשפט הזה לבדו היה מציל את ה-release שלנו: קודם משחררים גרסה שמבינה את <code>REFUNDED</code>, ורק בגרסה שאחריה מתחילים לכתוב אותו.</p>
<blockquote>⚠️ טיפ לפרודקשן: שדרוג כפוי (גרסת אפליקציה מינימלית נתמכת) הוא הדרך היחידה להגביל את ה-skew במובייל. בנה את מסך ה"עדכן בבקשה" כבר בגרסה 1, כי אי אפשר להוסיף אותו ללקוחות שכבר בחוץ.</blockquote>
<p>עכשיו ברור שקוראים ישנים יישארו איתנו. אילו שינויים אפשר לעשות ב-API בלי לפגוע בהם?</p>`
        )
      },
      {
        h: T("JSON APIs: add, never repurpose, and ignore what you don't know", "JSON APIs: מוסיפים, לא משנים משמעות, ומתעלמים ממה שלא מכירים"),
        body: T(
          `<p>The set of safe changes is small and worth remembering. (How to design the API itself is in <a href="#/lesson/pr-api-design">API design</a>; here we care about what happens when it changes.) Notice in the table that the same change can be safe in one direction and breaking in the other:</p>
<table>
<tr><th>Change</th><th>Responses (server writes)</th><th>Requests (client writes)</th></tr>
<tr><td>Add optional field</td><td>Safe if clients ignore unknowns</td><td>Safe (server defaults it)</td></tr>
<tr><td>Add required request field</td><td>n/a</td><td><strong>Breaking</strong> for old clients</td></tr>
<tr><td>Rename field</td><td><strong>Breaking</strong> (it's delete + add)</td><td><strong>Breaking</strong></td></tr>
<tr><td>Repurpose field (same name, new meaning or unit)</td><td><strong>Breaking, and silent</strong></td><td><strong>Breaking, and silent</strong></td></tr>
<tr><td>Add enum value</td><td>Breaks clients with exhaustive switch</td><td>Safe</td></tr>
<tr><td>Widen type (int to string id)</td><td><strong>Breaking</strong></td><td>Breaking for strict servers</td></tr>
</table>
<p>In short, <strong>additive only</strong>. The nastiest row is the repurposed field. If <code>amount</code> switches from dollars to cents, every schema check passes, nothing crashes, and the data is silently wrong. A new meaning always gets a new name, such as <code>amount_cents</code>.</p>
<p>The first row says "safe if clients ignore unknowns". A client that does this is called a <strong>tolerant reader</strong>, and it's a setting in the code, not an attitude. The defaults differ between libraries, so check yours:</p>
<pre>// Jackson 2.x (plain ObjectMapper): unknown fields FAIL by default (3.x: ignored)
mapper.configure(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES, false);
// (Spring Boot's auto-configured mapper already disables it)

// Go encoding/json: ignores unknown fields by default...
dec := json.NewDecoder(r.Body)
dec.DisallowUnknownFields()   // ...this makes old servers reject newer clients

# Pydantic v2: extra="ignore" by default; extra="forbid" is strict
class Order(BaseModel):
    model_config = ConfigDict(extra="ignore")</pre>
<p>Jackson 2 rejects a new field unless you tell it otherwise, while Jackson 3, Go and Pydantic ignore it unless you ask them to be strict. Enums need the same care: map any unknown value to <code>UNKNOWN</code> and handle that case, instead of crashing the way our version 1 did.</p>
<blockquote>⚠️ Production tip: strict validation of input (forbidding unknown fields) is fine on a public edge, where it catches typos. But then the server must be deployed before any client starts sending the new field. Write down which side is strict.</blockquote>
<p>JSON identifies a field by its name. Binary formats don't, and that changes which mistakes are possible.</p>`,
          `<p>קבוצת השינויים הבטוחים קטנה, ושווה לזכור אותה. (איך מעצבים את ה-API עצמו לומדים <a href="#/lesson/pr-api-design">בשיעור על עיצוב API</a>; כאן מעניין אותנו מה קורה כשהוא משתנה.) שים לב בטבלה שאותו שינוי יכול להיות בטוח בכיוון אחד ושובר בכיוון השני:</p>
<table>
<tr><th>שינוי</th><th>תשובות (השרת כותב)</th><th>בקשות (הלקוח כותב)</th></tr>
<tr><td>הוספת שדה אופציונלי</td><td>בטוח אם הלקוחות מתעלמים משדות לא מוכרים</td><td>בטוח (השרת נותן default)</td></tr>
<tr><td>הוספת שדה חובה בבקשה</td><td>לא רלוונטי</td><td><strong>שובר</strong> ללקוחות ישנים</td></tr>
<tr><td>שינוי שם של שדה</td><td><strong>שובר</strong> (זו מחיקה והוספה)</td><td><strong>שובר</strong></td></tr>
<tr><td>שינוי משמעות (אותו שם, משמעות או יחידה חדשה)</td><td><strong>שובר, ובשקט</strong></td><td><strong>שובר, ובשקט</strong></td></tr>
<tr><td>הוספת ערך ל-enum</td><td>שובר לקוחות עם switch ממצה</td><td>בטוח</td></tr>
<tr><td>הרחבת טיפוס (id מ-int ל-string)</td><td><strong>שובר</strong></td><td>שובר לשרתים קשוחים</td></tr>
</table>
<p>בקיצור, <strong>רק מוסיפים</strong>. השורה הכי מסוכנת היא שינוי המשמעות. אם <code>amount</code> עובר מדולרים לסנטים, כל בדיקת schema עוברת, שום דבר לא קורס, וה-data שגוי בשקט. משמעות חדשה תמיד מקבלת שם חדש, למשל <code>amount_cents</code>.</p>
<p>בשורה הראשונה כתוב "בטוח אם הלקוחות מתעלמים משדות לא מוכרים". לקוח כזה נקרא <strong>tolerant reader</strong>, וזו הגדרה בקוד, לא סיסמה. ברירות המחדל שונות מספרייה לספרייה, אז בדוק את שלך:</p>
<pre>// Jackson 2.x (plain ObjectMapper): unknown fields FAIL by default (3.x: ignored)
mapper.configure(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES, false);
// (Spring Boot's auto-configured mapper already disables it)

// Go encoding/json: ignores unknown fields by default...
dec := json.NewDecoder(r.Body)
dec.DisallowUnknownFields()   // ...this makes old servers reject newer clients

# Pydantic v2: extra="ignore" by default; extra="forbid" is strict
class Order(BaseModel):
    model_config = ConfigDict(extra="ignore")</pre>
<p>ספריית Jackson 2 דוחה שדה חדש אלא אם אמרת לה אחרת, ואילו Jackson 3, וגם Go ו-Pydantic, מתעלמים ממנו אלא אם ביקשת מהם להיות קשוחים. גם enums דורשים תשומת לב: ממפים כל ערך לא מוכר ל-<code>UNKNOWN</code> ומטפלים במקרה הזה, במקום לקרוס כמו גרסה 1 שלנו.</p>
<blockquote>⚠️ טיפ לפרודקשן: ולידציה קשוחה על קלט (איסור שדות לא מוכרים) היא בסדר ב-edge ציבורי, כי היא תופסת שגיאות הקלדה. אבל אז חייבים לעשות deploy לשרת לפני שלקוח כלשהו מתחיל לשלוח את השדה החדש. כתוב איפשהו איזה צד קשוח.</blockquote>
<p>ב-JSON השם הוא הזהות של השדה. בפורמטים בינאריים זה לא כך, וזה משנה אילו טעויות אפשר לעשות.</p>`
        )
      },
      {
        h: T("Protobuf, and events that outlive the code that wrote them", "Protobuf, ו-events שחיים יותר מהקוד שכתב אותם"),
        body: T(
          `<p>In protobuf the message on the wire carries a <strong>field number</strong>, not a name. The name is used only by code and by JSON. In this message two things protect old readers: the <code>reserved</code> lines and the zero value of the enum.</p>
<pre>message Order {
  reserved 3, 7 to 9;              // numbers of deleted fields: never reuse
  reserved "customer_name";        // and their names (protects ProtoJSON)
  string id = 1;
  int64 amount_cents = 2;
  Status status = 4;
  string customer_display_name = 5; // new field = new number
}
enum Status {
  STATUS_UNSPECIFIED = 0;          // proto3: zero value first, means "unknown"
  STATUS_PAID = 1;
  STATUS_REFUNDED = 2;             // adding values is wire-safe; old code must handle unknowns
}</pre>
<p>The most important rule is to <strong>never change or reuse a field number</strong>. If you delete field 3 and later give the number to something else, an old reader decodes the new bytes as the old field, and the data is corrupted silently. <code>reserved</code> makes the compiler refuse such a reuse.</p>
<p><strong>Renaming</strong> a field is safe on the wire but breaks JSON. If anyone uses ProtoJSON (gRPC-Gateway, logs, REST transcoding), the JSON key changes for them. Some type changes are also compatible on the wire, since int32, uint32, int64, uint64 and bool share the same varint encoding, but they can cut values short. Treat them as breaking. You don't have to remember all this in review, because <code>buf breaking --against '.git#branch=main'</code> fails the PR on any of it.</p>
<p>Events add one more difficulty: they are <strong>data at rest</strong>. An event written today may be read by a consumer that is deployed next year, in a replay or by a new service that starts from the beginning of the topic. A schema registry can check this, but look at its mode. <code>BACKWARD</code> compares the new schema only with the previous one. <code>BACKWARD_TRANSITIVE</code> compares it with <em>every</em> registered version. If your retention is long or infinite, you need a <code>_TRANSITIVE</code> mode (details in <a href="#/lesson/data-contracts-schema-registry">data contracts and the schema registry</a>).</p>
<blockquote>💡 Real world: for a truly incompatible change to an event, don't fight the registry. Publish a new event type or a new topic (<code>orders.v2</code>), publish to both for a while, move the consumers, and retire the old topic after its retention has passed.</blockquote>
<p>APIs and events at least look like contracts. The next three don't, and break people just as often.</p>`,
          `<p>ב-protobuf ההודעה על הקו נושאת <strong>מספר שדה</strong>, לא שם. השם משמש רק את הקוד ואת ה-JSON. בהודעה הבאה שני דברים מגינים על קוראים ישנים: שורות ה-<code>reserved</code>, וערך האפס של ה-enum.</p>
<pre>message Order {
  reserved 3, 7 to 9;              // numbers of deleted fields: never reuse
  reserved "customer_name";        // and their names (protects ProtoJSON)
  string id = 1;
  int64 amount_cents = 2;
  Status status = 4;
  string customer_display_name = 5; // new field = new number
}
enum Status {
  STATUS_UNSPECIFIED = 0;          // proto3: zero value first, means "unknown"
  STATUS_PAID = 1;
  STATUS_REFUNDED = 2;             // adding values is wire-safe; old code must handle unknowns
}</pre>
<p>הכלל החשוב ביותר: <strong>אף פעם לא משנים או ממחזרים מספר שדה</strong>. אם מחקת את שדה 3 ואחר כך נתת את המספר למשהו אחר, קורא ישן יפענח את ה-bytes החדשים כאילו הם השדה הישן, וה-data יושחת בשקט. המילה <code>reserved</code> גורמת לקומפיילר לסרב למחזור כזה.</p>
<p><strong>שינוי שם</strong> של שדה בטוח על הקו אבל שובר JSON. אם מישהו משתמש ב-ProtoJSON (למשל דרך gRPC-Gateway, לוגים או REST transcoding), המפתח ב-JSON משתנה אצלו. גם חלק משינויי הטיפוס תואמים על הקו, כי int32, uint32, int64, uint64 ו-bool חולקים את אותו קידוד varint, אבל הם יכולים לחתוך ערכים. התייחס אליהם כשוברים. לא צריך לזכור את כל זה ב-review, כי <code>buf breaking --against '.git#branch=main'</code> מכשיל את ה-PR על כל אחד מאלה.</p>
<p>ל-events יש קושי נוסף: הם <strong>data במנוחה</strong>. Event שנכתב היום יכול להיקרא על ידי צרכן שיעלה בשנה הבאה, ב-replay או בשירות חדש שמתחיל מתחילת ה-topic. ה-schema registry יכול לבדוק את זה, אבל שים לב למצב שלו. <code>BACKWARD</code> משווה את הסכמה החדשה רק לקודמת. <code>BACKWARD_TRANSITIVE</code> משווה אותה <em>לכל</em> הגרסאות הרשומות. אם ה-retention שלך ארוך או אינסופי, אתה צריך מצב <code>_TRANSITIVE</code> (פירוט <a href="#/lesson/data-contracts-schema-registry">בשיעור על data contracts ו-schema registry</a>).</p>
<blockquote>💡 מהשטח: כשהשינוי ב-event באמת לא תואם, לא נלחמים ב-registry. מפרסמים סוג event חדש או topic חדש (<code>orders.v2</code>), מפרסמים לשניהם תקופה, מעבירים את הצרכנים, ומוחקים את ה-topic הישן אחרי שה-retention שלו עבר.</blockquote>
<p>ממשקי API ו-events לפחות נראים כמו חוזים. שלושת הדברים הבאים לא נראים כך, ושוברים אנשים באותה תדירות.</p>`
        )
      },
      {
        h: T("The contracts nobody calls contracts: config, flags and libraries", "החוזים שאף אחד לא קורא להם חוזים: config, flags וספריות"),
        body: T(
          `<p><strong>Config is a contract between a file and a binary.</strong> A ConfigMap that's updated before the rollout is read by old pods, and after a rollback old pods run with the new ConfigMap. So the rules we already have apply here too:</p>
<ul>
<li>New keys always have a default in the code, and old binaries ignore keys they don't know. They log a warning, and don't crash.</li>
<li>The meaning or unit of an existing key never changes. If <code>timeout: 30</code> should move from seconds to milliseconds, add <code>timeout_ms</code> and deprecate <code>timeout</code>.</li>
<li>Config is versioned with its code: the same commit, or a ConfigMap name that contains a hash of the content, so a rollback brings the old config back too.</li>
</ul>
<p><strong>Feature flags</strong> are read by every running version, so the order of removal matters. First make the flag permanent in the code (100% on). Deploy, and wait until the skew has passed. Then delete the old code path, and only then the flag itself. If you delete the flag first, old pods fall back to the default, which is usually <em>off</em>, and you've silently rolled back the feature.</p>
<p><strong>Libraries</strong> make their promise with SemVer: MAJOR for a breaking change, MINOR for an addition, PATCH for a fix. The hard part is knowing what counts as breaking. Try to answer each row before you look at the right column:</p>
<table>
<tr><th>Change in a library</th><th>Breaking?</th></tr>
<tr><td>Add a method to a Go interface / Java interface without a default</td><td>Yes: every implementer stops compiling</td></tr>
<tr><td>Add a required parameter</td><td>Yes</td></tr>
<tr><td>Change a default (timeout 30 s to 5 s)</td><td>Behaviorally yes, even if it compiles</td></tr>
<tr><td>Raise the minimum runtime (Python 3.9 to 3.11)</td><td>Yes for some users: usually a major</td></tr>
<tr><td>Add a new function</td><td>No (minor)</td></tr>
</table>
<p>The third row surprises people most. The code compiles, and yet calls that used to take 10 seconds now fail. In Go, a new major version also changes the import path (<code>example.org/lib/v2</code>). That lets v1 and v2 live in one binary, which helps when two of your dependencies need different versions of the same library (a diamond dependency).</p>
<p>Everything so far was about adding. Sooner or later the old thing has to go, so how do you remove it safely?</p>`,
          `<p><strong>Config הוא חוזה בין קובץ ל-binary.</strong> ConfigMap שעודכן לפני ה-rollout נקרא על ידי Pod-ים ישנים, ואחרי rollback אותם Pod-ים ישנים רצים עם ה-ConfigMap החדש. לכן הכללים שכבר יש לנו תקפים גם כאן:</p>
<ul>
<li>למפתח חדש תמיד יש default בקוד, ו-binaries ישנים מתעלמים ממפתחות שהם לא מכירים. הם כותבים warning ללוג, ולא קורסים.</li>
<li>המשמעות או היחידה של מפתח קיים לא משתנות אף פעם. אם <code>timeout: 30</code> צריך לעבור משניות למילישניות, מוסיפים <code>timeout_ms</code> ומסמנים את <code>timeout</code> כ-deprecated.</li>
<li>גרסת ה-config מנוהלת יחד עם הקוד שלו: אותו commit, או שם ConfigMap שכולל hash של התוכן, כך ש-rollback מחזיר גם את ה-config הישן.</li>
</ul>
<p>את ה-<strong>feature flags</strong> קוראות כל הגרסאות שרצות, ולכן סדר המחיקה חשוב. קודם הופכים את ה-flag לקבוע בקוד (100% דלוק). עושים deploy, ומחכים שה-skew יעבור. אחר כך מוחקים את מסלול הקוד הישן, ורק אז את ה-flag עצמו. אם מוחקים את ה-flag קודם, Pod-ים ישנים חוזרים לברירת המחדל, שהיא בדרך כלל <em>כבוי</em>, ועשית rollback שקט לפיצ'ר.</p>
<p><strong>ספריות</strong> מבטיחות תאימות בעזרת SemVer: ב-MAJOR יש שינוי שובר, ב-MINOR תוספת, וב-PATCH תיקון. החלק הקשה הוא לדעת מה נחשב שובר. נסה לענות על כל שורה לפני שאתה מסתכל בעמודה השנייה:</p>
<table>
<tr><th>שינוי בספרייה</th><th>שובר?</th></tr>
<tr><td>הוספת method ל-interface ב-Go או ב-Java בלי default</td><td>כן: כל מי שמממש מפסיק להתקמפל</td></tr>
<tr><td>הוספת פרמטר חובה</td><td>כן</td></tr>
<tr><td>שינוי default (timeout מ-30 s ל-5 s)</td><td>התנהגותית כן, גם אם זה מתקמפל</td></tr>
<tr><td>העלאת גרסת ה-runtime המינימלית (Python 3.9 ל-3.11)</td><td>כן לחלק מהמשתמשים: בדרך כלל major</td></tr>
<tr><td>הוספת פונקציה חדשה</td><td>לא (minor)</td></tr>
</table>
<p>השורה השלישית היא המפתיעה ביותר. הקוד מתקמפל, ובכל זאת קריאות שלקחו 10 שניות נכשלות עכשיו. ב-Go, גרסת major חדשה גם משנה את נתיב ה-import (<code>example.org/lib/v2</code>). כך v1 ו-v2 יכולות לחיות באותו binary, וזה עוזר כששתי תלויות שלך צריכות גרסאות שונות של אותה ספרייה (diamond dependency).</p>
<p>עד עכשיו רק הוספנו. במוקדם או במאוחר הישן צריך ללכת, אז איך מוחקים אותו בבטחה?</p>`
        )
      },
      {
        h: T("Removing the old thing, and a checklist for your next PR", "למחוק את הישן, ו-checklist ל-PR הבא שלך"),
        body: T(
          `<p><strong>Removal is a process with a clock</strong>: announce, signal, measure, contact the people who are left, and only then remove. The signal travels inside the API's own responses, in standard HTTP headers. Look for two dates here, one for "please stop" and one for "it's gone":</p>
<pre>HTTP/1.1 200 OK
Deprecation: @1798761600                    # RFC 9745: deprecated since (Unix time)
Sunset: Fri, 31 Dec 2027 23:59:59 GMT       # RFC 8594: will stop working after
Link: &lt;https://docs.shop.internal/migrate/orders-v2&gt;; rel="deprecation"</pre>
<p><code>Deprecation</code> says since when the endpoint is deprecated, <code>Sunset</code> says after which date it will stop working, and the link leads to the migration guide.</p>
<p>For consumers inside your organization there's a stronger tool. In <strong>consumer-driven contract tests</strong>, each consumer publishes the interactions it relies on, and the provider verifies all of them on every build. The question "who depends on this field?" becomes a CI answer, and one command checks it before a deploy:</p>
<pre>pact-broker can-i-deploy --pacticipant orders-api --version $GIT_SHA --to-environment production
# Computer says no ¯\\_(ツ)_/¯
# CONSUMER       | C.VERSION | PROVIDER   | P.VERSION | SUCCESS?
# mobile-ios     | 7.42.0    | orders-api | 3f9c2e1   | false</pre>
<p>The answer here is no: version 7.42.0 of the iOS app relies on something that this build of <code>orders-api</code> no longer provides. The deploy stops before a customer notices.</p>
<p>Now we can go back to the review that let <code>REFUNDED</code> through. Instead of "is it backward compatible?", use this list whenever a PR touches an API, an event, a schema or config. The third question is the one that would have caught it:</p>
<ul>
<li>Who writes this and who reads it, and which side deploys first?</li>
<li>Is every change additive? No rename, no repurpose, no new required input, no tightened validation?</li>
<li>Can N-1 read what N writes (rollback)? Can N read what N-1 wrote (data at rest, queues, caches)?</li>
<li>Protobuf: no changed or reused numbers, deleted ones <code>reserved</code>, <code>buf breaking</code> green?</li>
<li>Events: did the registry check pass in the right mode (transitive if retention is long)?</li>
<li>New enum values: do all clients have an UNKNOWN fallback?</li>
<li>Config and flags: defaults for new keys, removal order respected?</li>
<li>Contract tests and <code>can-i-deploy</code> green for every consumer version still in use?</li>
<li>Anything removed: usage measured at zero, and the Deprecation and Sunset headers live long enough?</li>
</ul>
<p>The same thinking applied to a live database, step by step, is in <a href="#/lesson/db-migrations-zero-downtime">zero-downtime migrations</a>.</p>`,
          `<p><strong>מחיקה היא תהליך עם שעון</strong>: מכריזים, מאותתים, מודדים, פונים למי שנשאר, ורק אז מוחקים. האיתות עובר בתוך התשובות של ה-API עצמו, ב-HTTP headers סטנדרטיים. חפש כאן שני תאריכים, אחד של "בבקשה תפסיקו" ואחד של "זה כבר לא קיים":</p>
<pre>HTTP/1.1 200 OK
Deprecation: @1798761600                    # RFC 9745: deprecated since (Unix time)
Sunset: Fri, 31 Dec 2027 23:59:59 GMT       # RFC 8594: will stop working after
Link: &lt;https://docs.shop.internal/migrate/orders-v2&gt;; rel="deprecation"</pre>
<p>ה-header בשם <code>Deprecation</code> אומר ממתי ה-endpoint הוא deprecated, <code>Sunset</code> אומר אחרי איזה תאריך הוא יפסיק לעבוד, והקישור מוביל למדריך המעבר.</p>
<p>לצרכנים בתוך הארגון שלך יש כלי חזק יותר. ב-<strong>consumer-driven contract tests</strong> כל צרכן מפרסם את האינטראקציות שהוא סומך עליהן, וה-provider מאמת את כולן בכל build. השאלה "מי תלוי בשדה הזה?" מקבלת תשובה ב-CI, ופקודה אחת בודקת אותה לפני deploy:</p>
<pre>pact-broker can-i-deploy --pacticipant orders-api --version $GIT_SHA --to-environment production
# Computer says no ¯\\_(ツ)_/¯
# CONSUMER       | C.VERSION | PROVIDER   | P.VERSION | SUCCESS?
# mobile-ios     | 7.42.0    | orders-api | 3f9c2e1   | false</pre>
<p>התשובה כאן היא לא: גרסה 7.42.0 של אפליקציית ה-iOS סומכת על משהו שה-build הזה של <code>orders-api</code> כבר לא מספק. ה-deploy נעצר לפני שלקוח מרגיש.</p>
<p>עכשיו אפשר לחזור ל-review שהעביר את <code>REFUNDED</code>. במקום לשאול "זה תואם לאחור?", השתמש ברשימה הזאת בכל פעם ש-PR נוגע ב-API, ב-event, ב-schema או ב-config. השאלה השלישית היא זו שהייתה תופסת אותו:</p>
<ul>
<li>מי כותב ומי קורא, ואיזה צד עושה deploy קודם?</li>
<li>כל שינוי הוא תוספת? אין שינוי שם, אין שינוי משמעות, אין קלט חובה חדש, אין ולידציה שהוחמרה?</li>
<li>האם N-1 יכול לקרוא את מה ש-N כותב (rollback)? האם N יכול לקרוא את מה ש-N-1 כתב (data במנוחה, תורים, caches)?</li>
<li>ב-Protobuf: אין מספרים ששונו או מוחזרו, המחוקים מסומנים <code>reserved</code>, ו-<code>buf breaking</code> ירוק?</li>
<li>ב-events: בדיקת ה-registry עברה במצב הנכון (transitive אם ה-retention ארוך)?</li>
<li>ערכי enum חדשים: לכל הלקוחות יש fallback של UNKNOWN?</li>
<li>ב-config וב-flags: יש defaults למפתחות חדשים, וסדר המחיקה נשמר?</li>
<li>ה-contract tests ו-<code>can-i-deploy</code> ירוקים לכל גרסת צרכן שעדיין בשימוש?</li>
<li>משהו נמחק: השימוש נמדד כאפס, וה-headers של Deprecation ו-Sunset היו באוויר מספיק זמן?</li>
</ul>
<p>את אותה דרך חשיבה על database חי, צעד אחר צעד, תמצא <a href="#/lesson/db-migrations-zero-downtime">בשיעור על מיגרציות בלי downtime</a>.</p>`
        )
      }
    ],
    diagram: "time ─────────────────────────────────────────────────────────►\n v1 pods   ████████████▒▒▒▒                  ▒▒▒▒ (rollback!)\n v2 pods               ▒▒▒▒████████████████\n mobile 7.x ████████████████████████████████████████████ (years)\n kafka     [ events written by v1 ...... read by v2 consumers ]\n\n backward: v2 reads v1 data   forward: v1 reads v2 data\n => every step must satisfy BOTH while the skew window is open",
    handsOn: [
      { cmd: "buf breaking --against '.git#branch=main'", what: T("Compare your .proto files with main and fail on changed or reused field numbers, removed fields, type changes.", "משווה את קבצי ה-proto שלך מול main ונכשל על מספרי שדות ששונו או מוחזרו, שדות שנמחקו ושינויי טיפוס.") },
      { cmd: "curl -s -X POST -H 'Content-Type: application/vnd.schemaregistry.v1+json' --data @new-schema.json http://localhost:8081/compatibility/subjects/orders-value/versions/latest", what: T("Ask a Confluent-compatible schema registry whether a new schema is compatible with the latest version under the subject's mode.", "שואל schema registry תואם Confluent אם סכמה חדשה תואמת לגרסה האחרונה לפי המצב שמוגדר ל-subject.") },
      { cmd: "curl -sI https://api.github.com/ | grep -i -E 'deprecation|sunset|x-github-api-version'", what: T("Inspect real response headers; look for Deprecation/Sunset on endpoints you call so you know what is going away.", "מסתכל על headers אמיתיים בתשובה; מחפש Deprecation ו-Sunset ב-endpoints שאתה קורא להם כדי לדעת מה עומד להיעלם.") },
      { cmd: "pact-broker can-i-deploy --pacticipant orders-api --version $(git rev-parse HEAD) --to-environment production", what: T("Check that this provider version satisfies every consumer version currently deployed in production.", "בודק שגרסת ה-provider הזו עונה על כל גרסת צרכן שרצה כרגע בפרודקשן.") }
    ],
    mnemonic: T(
      "Add, don't rename. Reserve, don't reuse. Tolerate, don't reject. Measure, then remove.",
      "מוסיפים, לא משנים שם. שומרים, לא ממחזרים. סובלים, לא דוחים. מודדים, ורק אז מוחקים."
    ),
    pitfalls: [
      T("Checking only backward compatibility. A rollback or a rolling deploy makes old code read new data; if that breaks, you have no safe rollback.", "לבדוק רק תאימות לאחור. Rollback או rolling deploy גורמים לקוד ישן לקרוא data חדש; אם זה נשבר, אין לך rollback בטוח."),
      T("Reusing a protobuf field number after deleting a field. Old readers decode the new bytes as the old field, silently corrupting data.", "למחזר מספר שדה ב-protobuf אחרי מחיקת שדה. קוראים ישנים מפענחים את ה-bytes החדשים כשדה הישן ומשחיתים data בשקט."),
      T("Strict deserializers (Jackson 2 default, DisallowUnknownFields, extra='forbid') on the reading side: any new field from a newer writer crashes the old reader.", "Deserializers קשוחים (ברירת המחדל של Jackson 2, DisallowUnknownFields, extra='forbid') בצד הקורא: כל שדה חדש מכותב חדש יותר מפיל את הקורא הישן."),
      T("Using non-transitive registry modes on topics with long retention. A consumer replaying from offset 0 meets schemas the check never compared against.", "להשתמש במצבי registry לא transitive על topics עם retention ארוך. צרכן שעושה replay מ-offset 0 פוגש סכמות שהבדיקה אף פעם לא השוותה מולן.")
    ],
    interview: [
      {
        q: T("Explain backward vs forward compatibility and give a case where you need forward compatibility.", "תסביר תאימות לאחור מול תאימות לפנים ותן מקרה שבו צריך תאימות לפנים."),
        a: T("Backward: the new reader handles data written by the old writer, which lets you upgrade readers first. Forward: the old reader handles data from the new writer, which lets writers go first. Forward compatibility is needed during every rolling deploy (old pods read rows and messages the new pods wrote) and for every rollback. Concretely: if v2 starts writing status=REFUNDED and v1 throws on unknown enum values, rolling back to v1 crashes on rows v2 already wrote.", "לאחור: הקורא החדש מסתדר עם data שהכותב הישן כתב, וזה מאפשר לשדרג קודם את הקוראים. לפנים: הקורא הישן מסתדר עם data מהכותב החדש, וזה מאפשר לכותבים ללכת קודם. תאימות לפנים נדרשת בכל rolling deploy (Pod-ים ישנים קוראים שורות והודעות שה-Pod-ים החדשים כתבו) ובכל rollback. בפועל: אם v2 מתחיל לכתוב status=REFUNDED ו-v1 זורק שגיאה על ערכי enum לא מוכרים, rollback ל-v1 קורס על שורות ש-v2 כבר כתב.")
      },
      {
        q: T("How do you rename a field in a public JSON API used by mobile apps?", "איך משנים שם של שדה ב-JSON API ציבורי שאפליקציות מובייל משתמשות בו?"),
        a: T("You don't rename; you expand and contract. Add the new field and return both with the same value; accept both in requests. Mark the old one deprecated in OpenAPI and send Deprecation/Sunset headers. Ship clients that use the new field, raise the minimum supported app version over time, and measure old-field usage per client version. When usage is effectively zero and the sunset date passed, stop sending the old field, ideally in a new API version if contracts promise stability.", "לא משנים שם; עושים expand ו-contract. מוסיפים את השדה החדש ומחזירים את שניהם עם אותו ערך; מקבלים את שניהם בבקשות. מסמנים את הישן כ-deprecated ב-OpenAPI ושולחים headers של Deprecation ו-Sunset. משחררים לקוחות שמשתמשים בשדה החדש, מעלים עם הזמן את גרסת האפליקציה המינימלית, ומודדים שימוש בשדה הישן לפי גרסת לקוח. כשהשימוש בפועל אפס ותאריך ה-sunset עבר, מפסיקים לשלוח את השדה הישן, ועדיף בגרסת API חדשה אם החוזה מבטיח יציבות.")
      }
    ],
    quiz: [
      {
        q: T("During a rolling deploy, old pods read messages that new pods wrote. Which property is required?", "במהלך rolling deploy, Pod-ים ישנים קוראים הודעות ש-Pod-ים חדשים כתבו. איזו תכונה נדרשת?"),
        options: [T("Backward compatibility", "תאימות לאחור"), T("Forward compatibility", "תאימות לפנים"), T("Idempotency", "אידמפוטנטיות"), T("Strong consistency", "Strong consistency")],
        answer: 1,
        explain: T("Old reader, new data is forward compatibility. Backward is new reader, old data.", "קורא ישן ו-data חדש זו תאימות לפנים. לאחור זה קורא חדש ו-data ישן.")
      },
      {
        q: T("You delete field `customer_name = 3` from a protobuf message. What should you do?", "אתה מוחק את השדה `customer_name = 3` מ-message של protobuf. מה צריך לעשות?"),
        options: [T("Reuse number 3 for the next new field", "למחזר את מספר 3 לשדה החדש הבא"), T("Renumber the remaining fields", "למספר מחדש את שאר השדות"), T("Add `reserved 3;` and `reserved \"customer_name\";`", "להוסיף `reserved 3;` ו-`reserved \"customer_name\";`"), T("Nothing, protobuf ignores deleted fields", "כלום, protobuf מתעלם משדות שנמחקו")],
        answer: 2,
        explain: T("Reserving the number prevents reuse that old readers would misdecode; reserving the name protects JSON mappings.", "שמירת המספר מונעת מיחזור שקוראים ישנים יפענחו לא נכון; שמירת השם מגינה על מיפויי JSON.")
      },
      {
        q: T("A Kafka topic has infinite retention and new consumers replay from the beginning. Which registry mode fits?", "ל-topic ב-Kafka יש retention אינסופי וצרכנים חדשים עושים replay מההתחלה. איזה מצב registry מתאים?"),
        options: [T("BACKWARD_TRANSITIVE (or FULL_TRANSITIVE)", "BACKWARD_TRANSITIVE (או FULL_TRANSITIVE)"), T("BACKWARD", "BACKWARD"), T("NONE", "NONE"), T("FORWARD", "FORWARD")],
        answer: 0,
        explain: T("Non-transitive modes compare only with the previous version; a replaying consumer must read every version still in the topic.", "מצבים לא transitive משווים רק לגרסה הקודמת; צרכן שעושה replay חייב לקרוא כל גרסה שעדיין ב-topic.")
      },
      {
        q: T("What is the safe order to retire a feature flag that is 100% on?", "מה הסדר הבטוח להוריד feature flag שדלוק ב-100%?"),
        options: [T("Delete the flag, then the code", "למחוק את ה-flag, ואז את הקוד"), T("Delete both in the same release", "למחוק את שניהם באותו release"), T("Set it to 0% first", "להעביר אותו קודם ל-0%"), T("Hard-code it on, deploy and wait out the skew, delete the old path, then delete the flag", "לקבע אותו כדלוק בקוד, לעשות deploy ולחכות שה-skew יעבור, למחוק את המסלול הישן, ואז למחוק את ה-flag")],
        answer: 3,
        explain: T("If the flag disappears while old pods still read it, they fall back to the default (often off) and silently disable the feature.", "אם ה-flag נעלם כש-Pod-ים ישנים עדיין קוראים אותו, הם חוזרים לברירת המחדל (בדרך כלל כבוי) ומכבים את הפיצ'ר בשקט.")
      }
    ],
    related: ["pr-api-design", "pr-integration-styles", "data-contracts-schema-registry", "pr-integration-testing", "release-engineering", "arch-feature-flags", "regression-prevention"]
  });

  // ------------------------------------------------------------------ db-migrations-zero-downtime
  INFRA.lessons.push({
    id: "db-migrations-zero-downtime",
    track: "cloud",
    order: 151,
    icon: "🗄️",
    level: 3,
    minutes: 18,
    title: T("Zero-Downtime Schema Changes Inside CD: Where Migrations Run, Locks, Real SQL, Tools", "שינויי schema בלי downtime בתוך CD: איפה מיגרציות רצות, locks, SQL אמיתי וכלים"),
    tldr: T(
      "Run migrations once per release as a separate pipeline step or Kubernetes Job, never on app start in N replicas. Spread one breaking change across several releases (expand, backfill, switch, contract), guard every DDL with lock_timeout, use CONCURRENTLY and NOT VALID tricks so Postgres never holds ACCESS EXCLUSIVE for long, and roll back by deploying the previous app, not by running down migrations.",
      "מריצים מיגרציות פעם אחת לכל release, כשלב נפרד ב-pipeline או כ-Job ב-Kubernetes, אף פעם לא בעליית האפליקציה ב-N replicas. מפזרים שינוי שובר אחד על כמה releases (expand, backfill, החלפה, contract), שמים lock_timeout על כל DDL, ומשתמשים ב-CONCURRENTLY ובטריק של NOT VALID כדי ש-Postgres אף פעם לא יחזיק ACCESS EXCLUSIVE הרבה זמן. ו-rollback עושים עם deploy של האפליקציה הקודמת, לא עם down migrations."
    ),
    intro: T(
      `<p>Your task looks tiny: the column <code>users.fullname</code> should be called <code>users.display_name</code>. On your laptop it's one line of SQL, and the application runs it by itself when it starts. You open a pull request, and a senior engineer writes a single comment: "What do the old pods do while this runs?"</p>
<p>It's a good question. In production there are twenty copies of the application, they're replaced a few at a time, and customers keep using the table the whole time. A rename breaks every pod that still asks for the old name.</p>
<p>In this lesson we'll take that rename to production without a single error. We'll decide where the migration runs, split it into safe steps, and keep the database from blocking everyone while a step waits. By the end you'll also know what to do when a release has to be rolled back.</p>`,
      `<p>המשימה נראית זעירה: העמודה <code>users.fullname</code> צריכה להיקרא <code>users.display_name</code>. על הלפטופ זו שורת SQL אחת, והאפליקציה מריצה אותה לבד כשהיא עולה. אתה פותח PR, ומהנדס ותיק משאיר הערה אחת: "מה עושים ה-Pod-ים הישנים בזמן שזה רץ?"</p>
<p>זו שאלה טובה. בפרודקשן יש עשרים עותקים של האפליקציה, הם מתחלפים כמה בכל פעם, והלקוחות ממשיכים להשתמש בטבלה כל הזמן. שינוי שם שובר כל Pod שעדיין מבקש את השם הישן.</p>
<p>בשיעור הזה ניקח את שינוי השם הזה לפרודקשן בלי שגיאה אחת. נחליט איפה המיגרציה רצה, נחלק אותה לצעדים בטוחים, ונדאג שה-database לא יחסום את כולם בזמן שצעד מחכה. בסוף תדע גם מה עושים כשצריך להחזיר release אחורה.</p>`
    ),
    analogy: T(
      "Renovating a restaurant kitchen while it serves dinner. You don't let every cook who arrives start knocking down walls (migrations on app start); one contractor works from a plan, once (a migration job). You add the new stove before removing the old one (expand), move recipes over one by one (backfill and switch), and remove the old stove only after nobody has cooked on it for a week (contract). And no single job may block the kitchen door for more than a few seconds (lock_timeout).",
      "שיפוץ מטבח של מסעדה בזמן שהיא מגישה ארוחת ערב. לא נותנים לכל טבח שמגיע להתחיל להפיל קירות (מיגרציות בעליית האפליקציה); קבלן אחד עובד לפי תוכנית, פעם אחת (Job של מיגרציה). מוסיפים את הכיריים החדשות לפני שמוציאים את הישנות (expand), מעבירים מתכונים אחד אחד (backfill והחלפה), ומוציאים את הכיריים הישנות רק אחרי שבוע שאף אחד לא בישל עליהן (contract). ואף עבודה לא חוסמת את דלת המטבח יותר מכמה שניות (lock_timeout)."
    ),
    sections: [
      {
        h: T("Who should run the migration?", "מי צריך להריץ את המיגרציה?"),
        body: T(
          `<p>"Run migrations on startup" works with one replica on a laptop. With 20 replicas in a rolling deploy it fails in three specific ways. The replicas race, and the tool's lock makes 19 of them wait. A 6-minute migration takes longer than the startup or liveness probe allows, so Kubernetes kills the pod in the middle of the DDL (the statements that change the schema). And the application's database user needs DDL rights that it should never have.</p>
<p>What we want is something that runs <strong>once per release</strong>. Compare the options by the middle column:</p>
<table>
<tr><th>Where</th><th>Runs</th><th>Verdict</th></tr>
<tr><td>App startup / init container</td><td>Once per pod, concurrently</td><td>Avoid in production</td></tr>
<tr><td>CI/CD step before deploy</td><td>Once per release, logs in the pipeline</td><td>Good; runner needs network path to the DB</td></tr>
<tr><td>Kubernetes Job as Argo CD <code>PreSync</code> / Helm <code>pre-upgrade</code> hook</td><td>Once per sync, inside the cluster network</td><td>Good for GitOps</td></tr>
</table>
<p>Here is the third option, a Kubernetes Job that Argo CD runs before it applies the new version. Look at the <code>PreSync</code> annotation and at <code>backoffLimit</code>:</p>
<pre>apiVersion: batch/v1
kind: Job
metadata:
  name: orders-migrate
  annotations:
    argocd.argoproj.io/hook: PreSync                  # runs before the new Deployment is applied
    argocd.argoproj.io/hook-delete-policy: BeforeHookCreation
    # Helm equivalent: "helm.sh/hook": pre-install,pre-upgrade
spec:
  backoffLimit: 0                 # never auto-retry DDL blindly
  activeDeadlineSeconds: 900
  template:
    spec:
      restartPolicy: Never
      serviceAccountName: orders-migrator
      containers:
        - name: flyway
          image: registry.internal/orders-migrations@sha256:4be1...   # same commit as the app
          args: ["migrate"]
          env:
            - { name: FLYWAY_URL, value: "jdbc:postgresql://orders-db:5432/orders" }
            - { name: FLYWAY_USER, valueFrom: { secretKeyRef: { name: orders-migrator, key: user } } }
            - { name: FLYWAY_PASSWORD, valueFrom: { secretKeyRef: { name: orders-migrator, key: password } } }</pre>
<p>If the Job fails, the sync fails, and the old Deployment keeps running. That's exactly what we want. <code>backoffLimit: 0</code> means that Kubernetes doesn't blindly retry a half-finished schema change. The image is built from the same commit as the application, so the two can't drift apart.</p>
<p>The Job also has its own database role. <code>orders_migrator</code> has DDL rights, while the pods use <code>orders_app</code>, which can only read and write data (DML).</p>
<blockquote>⚠️ Production tip: the migration must be compatible with the version that is running <em>now</em>, because during the whole rollout old pods work with the new schema. That single rule is what forces the pattern in the next section (the full version is in <a href="#/lesson/staff-zero-downtime-migrations">zero-downtime migrations at scale</a>).</blockquote>
<p>So a plain rename is out: the moment it runs, all the old pods break. What do we do instead?</p>`,
          `<p>הגישה של "מריצים מיגרציות בעלייה" עובדת עם replica אחד על לפטופ. עם 20 replicas ב-rolling deploy היא נכשלת בשלוש דרכים מוכרות. ה-replicas מתחרים, וה-lock של הכלי גורם ל-19 מהם לחכות. מיגרציה של 6 דקות נמשכת יותר ממה שה-startup probe או ה-liveness probe מרשים, ולכן Kubernetes הורג את ה-Pod באמצע ה-DDL (הפקודות שמשנות את הסכמה). ולמשתמש של האפליקציה ב-database צריך לתת הרשאות DDL שאסור שיהיו לו.</p>
<p>אנחנו רוצים משהו שרץ <strong>פעם אחת לכל release</strong>. השווה בין האפשרויות לפי העמודה האמצעית:</p>
<table>
<tr><th>איפה</th><th>כמה פעמים רץ</th><th>שורה תחתונה</th></tr>
<tr><td>עליית האפליקציה / init container</td><td>פעם לכל Pod, במקביל</td><td>להימנע בפרודקשן</td></tr>
<tr><td>שלב ב-CI/CD לפני ה-deploy</td><td>פעם לכל release, לוגים ב-pipeline</td><td>טוב; ה-runner צריך גישת רשת ל-DB</td></tr>
<tr><td>Job ב-Kubernetes כ-hook של <code>PreSync</code> ב-Argo CD או <code>pre-upgrade</code> ב-Helm</td><td>פעם לכל sync, בתוך רשת ה-cluster</td><td>טוב ל-GitOps</td></tr>
</table>
<p>הנה האפשרות השלישית, Job של Kubernetes ש-Argo CD מריץ לפני שהוא מחיל את הגרסה החדשה. הסתכל על ה-annotation בשם <code>PreSync</code> ועל <code>backoffLimit</code>:</p>
<pre>apiVersion: batch/v1
kind: Job
metadata:
  name: orders-migrate
  annotations:
    argocd.argoproj.io/hook: PreSync                  # runs before the new Deployment is applied
    argocd.argoproj.io/hook-delete-policy: BeforeHookCreation
    # Helm equivalent: "helm.sh/hook": pre-install,pre-upgrade
spec:
  backoffLimit: 0                 # never auto-retry DDL blindly
  activeDeadlineSeconds: 900
  template:
    spec:
      restartPolicy: Never
      serviceAccountName: orders-migrator
      containers:
        - name: flyway
          image: registry.internal/orders-migrations@sha256:4be1...   # same commit as the app
          args: ["migrate"]
          env:
            - { name: FLYWAY_URL, value: "jdbc:postgresql://orders-db:5432/orders" }
            - { name: FLYWAY_USER, valueFrom: { secretKeyRef: { name: orders-migrator, key: user } } }
            - { name: FLYWAY_PASSWORD, valueFrom: { secretKeyRef: { name: orders-migrator, key: password } } }</pre>
<p>אם ה-Job נכשל, ה-sync נכשל וה-Deployment הישן ממשיך לרוץ. זה בדיוק מה שרצינו. ההגדרה <code>backoffLimit: 0</code> אומרת ש-Kubernetes לא ינסה שוב בעיוורון שינוי סכמה שנעצר באמצע. ה-image נבנה מאותו commit כמו האפליקציה, ולכן השניים לא יכולים להתרחק זה מזה.</p>
<p>ל-Job יש גם role משלו ב-database. ל-<code>orders_migrator</code> יש הרשאות DDL, ואילו ה-Pod-ים משתמשים ב-<code>orders_app</code>, שיכול רק לקרוא ולכתוב נתונים (DML).</p>
<blockquote>⚠️ טיפ לפרודקשן: המיגרציה חייבת להיות תואמת לגרסה שרצה <em>עכשיו</em>, כי לאורך כל ה-rollout Pod-ים ישנים עובדים מול הסכמה החדשה. הכלל הזה לבדו הוא מה שמכריח את התבנית של הסעיף הבא (הגרסה המלאה <a href="#/lesson/staff-zero-downtime-migrations">בשיעור על מיגרציות בקנה מידה גדול</a>).</blockquote>
<p>אז שינוי שם פשוט לא בא בחשבון: ברגע שהוא רץ, כל ה-Pod-ים הישנים נשברים. מה עושים במקום?</p>`
        )
      },
      {
        h: T("One rename, five releases", "שינוי שם אחד, חמישה releases"),
        body: T(
          `<p>We never rename. We <strong>expand</strong> the schema with a new column, move everybody over to it, and only at the end <strong>contract</strong> by removing the old one. Each step below (R1 to R5) is a separate release, and each must work together with the release before it. As you read, keep asking the reviewer's question: what do the old pods do now?</p>
<pre>-- R1 EXPAND (migration job) ---------------------------------------
SET lock_timeout = '3s';
ALTER TABLE users ADD COLUMN display_name text;          -- metadata only, instant

-- keep the new column in sync while old pods still write only fullname
CREATE FUNCTION users_sync_name() RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'INSERT' OR NEW.fullname IS DISTINCT FROM OLD.fullname THEN
    NEW.display_name := NEW.fullname;
  END IF;
  RETURN NEW;
END $$ LANGUAGE plpgsql;
CREATE TRIGGER users_sync_name BEFORE INSERT OR UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION users_sync_name();
-- app R1: writes both columns, still reads fullname

-- R2 BACKFILL (a separate, throttled job; repeat until 0 rows) ------
UPDATE users SET display_name = fullname
WHERE id IN (SELECT id FROM users
             WHERE display_name IS NULL AND fullname IS NOT NULL
             ORDER BY id LIMIT 5000);
-- sleep 200 ms between batches; watch replica lag

-- R3 SWITCH READS (app only): read display_name, still write both

-- R4 STOP OLD WRITES: first, in the migration job (all pods already write both):
DROP TRIGGER users_sync_name ON users;
DROP FUNCTION users_sync_name();
-- then app R4: reads and writes only display_name

-- R5 CONTRACT, after the rollback window (e.g. 2 weeks) -------------
SET lock_timeout = '3s';
ALTER TABLE users DROP COLUMN fullname;                  -- metadata only</pre>
<p>During R1, old pods still write only <code>fullname</code>, and the trigger copies the value for them. R2 fills in the rows that existed before, in small batches, so no single transaction is long. From R3 the application reads the new column, and since both are still written, going back to R2 is safe. In R4 the trigger has to go <em>before</em> the new pods start. They no longer send <code>fullname</code>, and the trigger would overwrite the name of every new user with NULL. R5 removes the old column, after enough time that nobody will want to return.</p>
<p>At every step you can roll the application back by one release, because the schema still contains what that release needs. This is what you buy with five boring releases instead of one exciting one.</p>
<blockquote>💡 Real world: put the plan in the PR description as a table (release, schema change, application change, safe rollback target). Reviewers then check the plan and not just the SQL. Give the R5 step a ticket with a date, so it isn't forgotten for a year.</blockquote>
<p>Every statement here takes milliseconds or runs in small batches. And yet the first <code>ALTER TABLE</code> can still take the site down. Why?</p>`,
          `<p>אף פעם לא משנים שם. <strong>מרחיבים</strong> את הסכמה עם עמודה חדשה (expand), מעבירים אליה את כולם, ורק בסוף <strong>מכווצים</strong> ומוחקים את הישנה (contract). כל צעד למטה, מ-R1 עד R5, הוא release נפרד, וכל אחד חייב לעבוד יחד עם ה-release שלפניו. בזמן הקריאה המשך לשאול את השאלה מה-review: מה עושים עכשיו ה-Pod-ים הישנים?</p>
<pre>-- R1 EXPAND (migration job) ---------------------------------------
SET lock_timeout = '3s';
ALTER TABLE users ADD COLUMN display_name text;          -- metadata only, instant

-- keep the new column in sync while old pods still write only fullname
CREATE FUNCTION users_sync_name() RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'INSERT' OR NEW.fullname IS DISTINCT FROM OLD.fullname THEN
    NEW.display_name := NEW.fullname;
  END IF;
  RETURN NEW;
END $$ LANGUAGE plpgsql;
CREATE TRIGGER users_sync_name BEFORE INSERT OR UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION users_sync_name();
-- app R1: writes both columns, still reads fullname

-- R2 BACKFILL (a separate, throttled job; repeat until 0 rows) ------
UPDATE users SET display_name = fullname
WHERE id IN (SELECT id FROM users
             WHERE display_name IS NULL AND fullname IS NOT NULL
             ORDER BY id LIMIT 5000);
-- sleep 200 ms between batches; watch replica lag

-- R3 SWITCH READS (app only): read display_name, still write both

-- R4 STOP OLD WRITES: first, in the migration job (all pods already write both):
DROP TRIGGER users_sync_name ON users;
DROP FUNCTION users_sync_name();
-- then app R4: reads and writes only display_name

-- R5 CONTRACT, after the rollback window (e.g. 2 weeks) -------------
SET lock_timeout = '3s';
ALTER TABLE users DROP COLUMN fullname;                  -- metadata only</pre>
<p>בזמן R1, Pod-ים ישנים עדיין כותבים רק את <code>fullname</code>, וה-trigger מעתיק את הערך בשבילם. ב-R2 ממלאים את השורות שכבר היו שם, במנות קטנות, כך שאין אף טרנזקציה ארוכה. מ-R3 האפליקציה קוראת את העמודה החדשה, וכיוון ששתיהן עדיין נכתבות, בטוח לחזור ל-R2. ב-R4 ה-trigger חייב להימחק <em>לפני</em> שה-Pod-ים החדשים עולים. הם כבר לא שולחים את <code>fullname</code>, וה-trigger היה דורס את השם של כל משתמש חדש ב-NULL. ב-R5 מוחקים את העמודה הישנה, אחרי שעבר מספיק זמן ואף אחד כבר לא ירצה לחזור.</p>
<p>בכל צעד אפשר להחזיר את האפליקציה release אחד אחורה, כי הסכמה עדיין מכילה את מה שאותו release צריך. את זה קונים עם חמישה releases משעממים במקום אחד מרגש.</p>
<blockquote>💡 מהשטח: שים את התוכנית בתיאור ה-PR כטבלה (release, שינוי בסכמה, שינוי באפליקציה, יעד rollback בטוח). ככה ה-reviewers בודקים את התוכנית ולא רק את ה-SQL. תן לשלב R5 טיקט עם תאריך, כדי שלא יישכח לשנה.</blockquote>
<p>כל פקודה כאן לוקחת מילישניות או רצה במנות קטנות. ובכל זאת, ה-<code>ALTER TABLE</code> הראשון עדיין יכול להפיל את האתר. למה?</p>`
        )
      },
      {
        h: T("PostgreSQL: the queue is the outage", "ב-PostgreSQL התור הוא ה-outage"),
        body: T(
          `<p>Most DDL is fast. The outage comes from <strong>waiting</strong>. An <code>ALTER TABLE</code> usually needs the lock called <code>ACCESS EXCLUSIVE</code>, which conflicts with every other lock, even the one taken by a plain <code>SELECT</code>.</p>
<p>Now suppose that a report has a long transaction open on the table. The ALTER waits for the report, and every new query waits <em>behind the ALTER</em>. A DDL statement of 1 ms has become an outage of 5 minutes. You can practise this one in the on-call scenario <a href="#/oncall/migration-lock-outage">migration-lock-outage</a>.</p>
<p>So for every statement there are two things to know: what it blocks, and for how long. In the table, look for the pairs that reach the same goal with very different costs:</p>
<table>
<tr><th>Statement</th><th>Lock</th><th>Blocks</th><th>Duration on 200M rows</th></tr>
<tr><td><code>ADD COLUMN x text</code> / with constant <code>DEFAULT</code> (PG 11+)</td><td>ACCESS EXCLUSIVE</td><td>everything</td><td>milliseconds (catalog only)</td></tr>
<tr><td><code>ADD COLUMN id2 uuid DEFAULT gen_random_uuid()</code></td><td>ACCESS EXCLUSIVE</td><td>everything</td><td>full rewrite: minutes to hours</td></tr>
<tr><td><code>ALTER COLUMN TYPE</code> (most changes)</td><td>ACCESS EXCLUSIVE</td><td>everything</td><td>rewrite + index rebuild</td></tr>
<tr><td><code>SET NOT NULL</code></td><td>ACCESS EXCLUSIVE</td><td>everything</td><td>full scan (skipped if a valid CHECK proves it, PG 12+)</td></tr>
<tr><td><code>CREATE INDEX</code></td><td>SHARE</td><td>all writes</td><td>the whole build</td></tr>
<tr><td><code>CREATE INDEX CONCURRENTLY</code></td><td>SHARE UPDATE EXCLUSIVE</td><td>other DDL only</td><td>slower, but online</td></tr>
<tr><td><code>VALIDATE CONSTRAINT</code></td><td>SHARE UPDATE EXCLUSIVE</td><td>other DDL only</td><td>a scan, online</td></tr>
</table>
<p>A constant default is instant, and a random one rewrites the table. A plain index blocks all writes, and a concurrent one doesn't. But even the "milliseconds" row needs the lock first, so every migration starts with a fuse, and the pipeline tries again with growing pauses:</p>
<pre>-- top of every migration file
SET lock_timeout = '3s';          -- give up waiting for the lock: fail fast, nobody queues
SET statement_timeout = '60s';    -- for DDL that should be instant; raise for VALIDATE

# pipeline step: retry a lock-timeout failure a few times
for i in 1 2 3 4 5; do
  flyway migrate &amp;&amp; break
  echo "lock timeout, retry $i"; sleep $((i * 15))
done

-- who is holding things up right now?
SELECT pid, state, now() - xact_start AS xact_age, left(query, 60)
FROM pg_stat_activity WHERE xact_start IS NOT NULL ORDER BY xact_age DESC LIMIT 5;</pre>
<p>With <code>lock_timeout</code>, an ALTER that can't get the lock within 3 seconds gives up, and the queue behind it clears. The loop waits longer each time and tries again. The last query is for when you want to know who is holding the table.</p>
<blockquote>⚠️ Production tip: lock_timeout protects your traffic, not your schedule. If an analytics job holds a transaction for 2 hours, every retry fails. Find and fix long transactions (<code>idle_in_transaction_session_timeout</code> ends the forgotten ones) before deploy day.</blockquote>
<p>The table marks two common operations as expensive on a big table: <code>SET NOT NULL</code> and creating an index. How do we do them on a live system?</p>`,
          `<p>רוב ה-DDL מהיר. ה-outage מגיע מה<strong>המתנה</strong>. הפקודה <code>ALTER TABLE</code> צריכה בדרך כלל lock בשם <code>ACCESS EXCLUSIVE</code>, שמתנגש עם כל lock אחר, אפילו עם זה ש-<code>SELECT</code> פשוט לוקח.</p>
<p>נניח שלדוח כלשהו יש טרנזקציה ארוכה פתוחה על הטבלה. ה-ALTER מחכה לדוח, וכל query חדש מחכה <em>מאחורי ה-ALTER</em>. כך DDL של 1 ms הפך ל-outage של 5 דקות. אפשר לתרגל את זה בתרחיש ה-on-call בשם <a href="#/oncall/migration-lock-outage">migration-lock-outage</a>.</p>
<p>לכן על כל פקודה צריך לדעת שני דברים: מה היא חוסמת, ולכמה זמן. בטבלה, חפש זוגות שמגיעים לאותה מטרה במחיר שונה מאוד:</p>
<table>
<tr><th>פקודה</th><th>Lock</th><th>חוסם</th><th>משך על 200 מיליון שורות</th></tr>
<tr><td><code>ADD COLUMN x text</code> / עם <code>DEFAULT</code> קבוע (PG 11 ומעלה)</td><td>ACCESS EXCLUSIVE</td><td>הכול</td><td>מילישניות (רק catalog)</td></tr>
<tr><td><code>ADD COLUMN id2 uuid DEFAULT gen_random_uuid()</code></td><td>ACCESS EXCLUSIVE</td><td>הכול</td><td>כתיבה מחדש מלאה: דקות עד שעות</td></tr>
<tr><td><code>ALTER COLUMN TYPE</code> (רוב השינויים)</td><td>ACCESS EXCLUSIVE</td><td>הכול</td><td>כתיבה מחדש ובניית אינדקסים</td></tr>
<tr><td><code>SET NOT NULL</code></td><td>ACCESS EXCLUSIVE</td><td>הכול</td><td>סריקה מלאה (מדלגים עליה אם CHECK תקף מוכיח את זה, PG 12 ומעלה)</td></tr>
<tr><td><code>CREATE INDEX</code></td><td>SHARE</td><td>כל הכתיבות</td><td>כל זמן הבנייה</td></tr>
<tr><td><code>CREATE INDEX CONCURRENTLY</code></td><td>SHARE UPDATE EXCLUSIVE</td><td>רק DDL אחר</td><td>איטי יותר, אבל online</td></tr>
<tr><td><code>VALIDATE CONSTRAINT</code></td><td>SHARE UPDATE EXCLUSIVE</td><td>רק DDL אחר</td><td>סריקה, online</td></tr>
</table>
<p>ערך default קבוע הוא מיידי, וערך אקראי כותב את כל הטבלה מחדש. אינדקס רגיל חוסם את כל הכתיבות, ואינדקס concurrent לא. אבל גם השורה של ה"מילישניות" צריכה קודם את ה-lock, ולכן כל מיגרציה מתחילה עם נתיך, וה-pipeline מנסה שוב בהפסקות הולכות וגדלות:</p>
<pre>-- top of every migration file
SET lock_timeout = '3s';          -- give up waiting for the lock: fail fast, nobody queues
SET statement_timeout = '60s';    -- for DDL that should be instant; raise for VALIDATE

# pipeline step: retry a lock-timeout failure a few times
for i in 1 2 3 4 5; do
  flyway migrate &amp;&amp; break
  echo "lock timeout, retry $i"; sleep $((i * 15))
done

-- who is holding things up right now?
SELECT pid, state, now() - xact_start AS xact_age, left(query, 60)
FROM pg_stat_activity WHERE xact_start IS NOT NULL ORDER BY xact_age DESC LIMIT 5;</pre>
<p>עם <code>lock_timeout</code>, פקודת ALTER שלא מקבלת את ה-lock תוך 3 שניות מוותרת, והתור מאחוריה משתחרר. הלולאה מחכה בכל פעם יותר ומנסה שוב. השאילתה האחרונה היא למקרה שתרצה לדעת מי מחזיק את הטבלה.</p>
<blockquote>⚠️ טיפ לפרודקשן: ההגדרה lock_timeout מגינה על התעבורה, לא על לוח הזמנים שלך. אם job של אנליטיקה מחזיק טרנזקציה של שעתיים, כל ניסיון חוזר ייכשל. מצא ותקן טרנזקציות ארוכות לפני יום ה-deploy (את אלה שנשכחו פתוחות סוגר <code>idle_in_transaction_session_timeout</code>).</blockquote>
<p>הטבלה מסמנת שתי פעולות נפוצות כיקרות על טבלה גדולה: <code>SET NOT NULL</code> ויצירת אינדקס. איך עושים אותן על מערכת חיה?</p>`
        )
      },
      {
        h: T("NOT NULL and indexes on 200 million rows", "NOT NULL ואינדקסים על 200 מיליון שורות"),
        body: T(
          `<p>Suppose <code>orders.currency</code> must never be empty. A direct <code>SET NOT NULL</code> scans the whole table while it blocks everything. The trick is to separate the short lock from the long scan. Follow the four numbered steps, and notice which one is slow:</p>
<pre>-- 0. app already always writes currency; backfill remaining NULLs in batches first
-- 1. brief lock, no scan: constraint applies to new writes only
ALTER TABLE orders ADD CONSTRAINT orders_currency_nn
  CHECK (currency IS NOT NULL) NOT VALID;
-- 2. scans the table under SHARE UPDATE EXCLUSIVE: reads and writes continue
SET statement_timeout = '2h';
ALTER TABLE orders VALIDATE CONSTRAINT orders_currency_nn;
-- 3. PG 12+: sees the valid CHECK and skips the full scan
ALTER TABLE orders ALTER COLUMN currency SET NOT NULL;
-- 4. the CHECK is now redundant
ALTER TABLE orders DROP CONSTRAINT orders_currency_nn;

-- a NEW column with NOT NULL is easy since PG 11 (constant default, no rewrite):
ALTER TABLE orders ADD COLUMN source text NOT NULL DEFAULT 'web';</pre>
<p>Step 1 creates the rule for new writes only, so it's instant. Step 2 is the slow one, but reads and writes continue while it scans. In step 3 PostgreSQL sees that the rule has already been proven and skips its own scan. The same pair, <code>NOT VALID</code> and then <code>VALIDATE</code>, works for foreign keys.</p>
<p>For <strong>indexes</strong> on live tables, always use <code>CREATE INDEX CONCURRENTLY</code>. It has one condition that surprises people: it <strong>cannot run inside a transaction block</strong>, and most migration tools wrap every file in one. The first run fails with an error, and the tempting fix, to remove <code>CONCURRENTLY</code>, blocks all writes. Tell the tool to leave this one file outside a transaction instead:</p>
<table>
<tr><th>Tool</th><th>How to run a file outside a transaction</th></tr>
<tr><td>Flyway</td><td>script config file <code>V43__orders_idx.sql.conf</code> with <code>executeInTransaction=false</code></td></tr>
<tr><td>Liquibase</td><td>changeset attribute <code>runInTransaction:false</code></td></tr>
<tr><td>Atlas</td><td>directive <code>-- atlas:txmode none</code> at the top of the file</td></tr>
<tr><td>Alembic</td><td><code>with op.get_context().autocommit_block():</code> around <code>op.create_index(..., postgresql_concurrently=True)</code></td></tr>
</table>
<blockquote>⚠️ Production tip: a failed <code>CREATE INDEX CONCURRENTLY</code> leaves behind an <strong>INVALID</strong> index that still slows down writes. Run <code>DROP INDEX CONCURRENTLY IF EXISTS</code> before retrying, so the migration can safely run twice, and alert on <code>pg_index.indisvalid = false</code>.</blockquote>
<p>All of this was PostgreSQL. If your database is MySQL, the danger is the same and the tools are different.</p>`,
          `<p>נניח ש-<code>orders.currency</code> לא יכולה להיות ריקה אף פעם. הפקודה <code>SET NOT NULL</code> לבדה סורקת את כל הטבלה בזמן שהיא חוסמת הכול. הטריק הוא להפריד בין ה-lock הקצר לסריקה הארוכה. עקוב אחרי ארבעת הצעדים הממוספרים, ושים לב איזה מהם איטי:</p>
<pre>-- 0. app already always writes currency; backfill remaining NULLs in batches first
-- 1. brief lock, no scan: constraint applies to new writes only
ALTER TABLE orders ADD CONSTRAINT orders_currency_nn
  CHECK (currency IS NOT NULL) NOT VALID;
-- 2. scans the table under SHARE UPDATE EXCLUSIVE: reads and writes continue
SET statement_timeout = '2h';
ALTER TABLE orders VALIDATE CONSTRAINT orders_currency_nn;
-- 3. PG 12+: sees the valid CHECK and skips the full scan
ALTER TABLE orders ALTER COLUMN currency SET NOT NULL;
-- 4. the CHECK is now redundant
ALTER TABLE orders DROP CONSTRAINT orders_currency_nn;

-- a NEW column with NOT NULL is easy since PG 11 (constant default, no rewrite):
ALTER TABLE orders ADD COLUMN source text NOT NULL DEFAULT 'web';</pre>
<p>צעד 1 יוצר את הכלל רק לכתיבות חדשות, ולכן הוא מיידי. צעד 2 הוא האיטי, אבל קריאות וכתיבות ממשיכות בזמן הסריקה. בצעד 3 PostgreSQL רואה שהכלל כבר הוכח ומדלג על הסריקה שלו. אותו זוג, <code>NOT VALID</code> ואחריו <code>VALIDATE</code>, עובד גם ל-foreign keys.</p>
<p>בשביל <strong>אינדקסים</strong> על טבלאות חיות, השתמש תמיד ב-<code>CREATE INDEX CONCURRENTLY</code>. יש לה תנאי אחד שמפתיע אנשים: היא <strong>לא יכולה לרוץ בתוך transaction block</strong>, ורוב כלי המיגרציה עוטפים כל קובץ בטרנזקציה. הריצה הראשונה נכשלת עם שגיאה, והתיקון המפתה, למחוק את המילה <code>CONCURRENTLY</code>, חוסם את כל הכתיבות. במקום זה, אומרים לכלי להשאיר את הקובץ הזה מחוץ לטרנזקציה:</p>
<table>
<tr><th>כלי</th><th>איך מריצים קובץ מחוץ לטרנזקציה</th></tr>
<tr><td>Flyway</td><td>קובץ script config בשם <code>V43__orders_idx.sql.conf</code> עם <code>executeInTransaction=false</code></td></tr>
<tr><td>Liquibase</td><td>המאפיין <code>runInTransaction:false</code> על ה-changeset</td></tr>
<tr><td>Atlas</td><td>ההנחיה <code>-- atlas:txmode none</code> בראש הקובץ</td></tr>
<tr><td>Alembic</td><td><code>with op.get_context().autocommit_block():</code> מסביב ל-<code>op.create_index(..., postgresql_concurrently=True)</code></td></tr>
</table>
<blockquote>⚠️ טיפ לפרודקשן: פקודת <code>CREATE INDEX CONCURRENTLY</code> שנכשלה משאירה אחריה אינדקס <strong>INVALID</strong> שעדיין מאט כתיבות. הרץ <code>DROP INDEX CONCURRENTLY IF EXISTS</code> לפני ניסיון חוזר, כדי שאפשר יהיה להריץ את המיגרציה פעמיים בבטחה, והגדר התראה על <code>pg_index.indisvalid = false</code>.</blockquote>
<p>כל זה היה PostgreSQL. אם ה-database שלך הוא MySQL, הסכנה זהה והכלים שונים.</p>`
        )
      },
      {
        h: T("MySQL: say which algorithm you expect", "ב-MySQL אומרים לאיזה אלגוריתם אתה מצפה"),
        body: T(
          `<p>MySQL (InnoDB, 8.0 and later) can change a table in several ways, from an instant metadata change to a copy of the whole table. If you don't say anything, it picks one. If you name the algorithm you expect and it isn't possible, you get an error instead of a silent copy of a 300 GB table. The last statement here shows that error:</p>
<pre>SET SESSION lock_wait_timeout = 5;   -- default is 31536000 s (one year!) for metadata locks

ALTER TABLE orders ADD COLUMN source VARCHAR(16) NULL, ALGORITHM=INSTANT;     -- 8.0.29+: any position
ALTER TABLE orders ADD INDEX ix_customer (customer_id), ALGORITHM=INPLACE, LOCK=NONE;
ALTER TABLE orders MODIFY amount DECIMAL(12,2) NOT NULL, ALGORITHM=INPLACE, LOCK=NONE;
-- ERROR 1846 (0A000): ALGORITHM=INPLACE is not supported. Reason: ... Try ALGORITHM=COPY.</pre>
<p>Adding a column is instant, adding an index is done in place while writes continue, and changing a type isn't possible without a copy. The error is good news: you found out in a second, not after an hour.</p>
<p>The first line is the fuse. MySQL's version of the lock queue is the <strong>metadata lock (MDL)</strong>: an ALTER that waits for it behind a long transaction blocks all new queries on the table, and by default it's willing to wait for a year.</p>
<p>What if the change does need a copy? Then an <strong>online schema change</strong> tool makes the copy next to the live table. gh-ost copies rows into a shadow table, replays the changes that happen meanwhile from the binlog, and slows itself down when the load or the replica lag grows. Look for those limits, and for the postpone flag:</p>
<pre>gh-ost --host=orders-replica-1 --database=shop --table=orders \\
  --alter="MODIFY amount DECIMAL(12,2) NOT NULL" \\
  --chunk-size=1000 --max-lag-millis=1500 \\
  --max-load=Threads_running=25 --critical-load=Threads_running=80 \\
  --postpone-cut-over-flag-file=/tmp/ghost.postpone \\
  --execute</pre>
<p>The copy can run for hours during the day. The cut-over, a short atomic rename of the tables, waits until you delete the postpone file in a quiet window. pt-online-schema-change does the same with triggers. It's simpler, but adds write load on the primary.</p>
<blockquote>💡 Real world: PostgreSQL has no built-in equivalent of gh-ost. For the rare type change on a huge table, teams use the pattern from this lesson (new column, backfill, switch), or tools such as pg-osc or pgroll. Check how mature they are for your version before relying on them.</blockquote>
<p>We can now change a big table safely in either database. What's left is to make sure that every migration in the team works this way, and to know the way back.</p>`,
          `<p>MySQL (עם InnoDB, מגרסה 8.0) יכול לשנות טבלה בכמה דרכים, משינוי metadata מיידי ועד העתקה של כל הטבלה. אם לא אומרים כלום, הוא בוחר לבד. אם נוקבים בשם האלגוריתם והוא לא אפשרי, מקבלים שגיאה במקום העתקה שקטה של טבלה בגודל 300 GB. הפקודה האחרונה כאן מראה את השגיאה הזאת:</p>
<pre>SET SESSION lock_wait_timeout = 5;   -- default is 31536000 s (one year!) for metadata locks

ALTER TABLE orders ADD COLUMN source VARCHAR(16) NULL, ALGORITHM=INSTANT;     -- 8.0.29+: any position
ALTER TABLE orders ADD INDEX ix_customer (customer_id), ALGORITHM=INPLACE, LOCK=NONE;
ALTER TABLE orders MODIFY amount DECIMAL(12,2) NOT NULL, ALGORITHM=INPLACE, LOCK=NONE;
-- ERROR 1846 (0A000): ALGORITHM=INPLACE is not supported. Reason: ... Try ALGORITHM=COPY.</pre>
<p>הוספת עמודה היא מיידית, הוספת אינדקס נעשית במקום בזמן שהכתיבות ממשיכות, ושינוי טיפוס לא אפשרי בלי העתקה. השגיאה היא חדשות טובות: גילית את זה תוך שנייה, ולא אחרי שעה.</p>
<p>השורה הראשונה היא הנתיך. הגרסה של MySQL לתור ה-locks היא ה-<strong>metadata lock (MDL)</strong>: פקודת ALTER שמחכה לו מאחורי טרנזקציה ארוכה חוסמת את כל ה-queries החדשים על הטבלה, וכברירת מחדל היא מוכנה לחכות שנה.</p>
<p>ומה אם השינוי באמת דורש העתקה? אז כלי <strong>online schema change</strong> יוצר את העותק ליד הטבלה החיה. הכלי gh-ost מעתיק שורות לטבלת צל, משחזר מה-binlog את השינויים שקורים בינתיים, ומאט את עצמו כשהעומס או ה-replica lag גדלים. חפש את המגבלות האלה, ואת דגל ה-postpone:</p>
<pre>gh-ost --host=orders-replica-1 --database=shop --table=orders \\
  --alter="MODIFY amount DECIMAL(12,2) NOT NULL" \\
  --chunk-size=1000 --max-lag-millis=1500 \\
  --max-load=Threads_running=25 --critical-load=Threads_running=80 \\
  --postpone-cut-over-flag-file=/tmp/ghost.postpone \\
  --execute</pre>
<p>ההעתקה יכולה לרוץ שעות במהלך היום. ה-cut-over, שהוא rename אטומי וקצר של הטבלאות, מחכה עד שתמחק את קובץ ה-postpone בחלון שקט. הכלי pt-online-schema-change עושה אותו דבר עם triggers. הוא פשוט יותר, אבל מוסיף עומס כתיבה על ה-primary.</p>
<blockquote>💡 מהשטח: ל-PostgreSQL אין מקבילה מובנית ל-gh-ost. לשינוי טיפוס נדיר על טבלה ענקית, צוותים משתמשים בתבנית מהשיעור הזה (עמודה חדשה, backfill והחלפה), או בכלים כמו pg-osc או pgroll. בדוק כמה הם בשלים לגרסה שלך לפני שאתה סומך עליהם.</blockquote>
<p>עכשיו אפשר לשנות טבלה גדולה בבטחה בשני ה-databases. נשאר לוודא שכל מיגרציה בצוות עובדת כך, ולהכיר את הדרך חזרה.</p>`
        )
      },
      {
        h: T("Tools, CI checks, and the way back", "כלים, בדיקות ב-CI והדרך חזרה"),
        body: T(
          `<p>Nobody runs these files by hand. A migration tool remembers which ones have already run and applies the rest. If you're choosing one, compare how each prevents two runs at the same time, and what it offers as an "undo":</p>
<table>
<tr><th>Tool</th><th>Model</th><th>Guard against concurrent runs</th><th>Down / undo</th></tr>
<tr><td>Flyway</td><td>Versioned SQL files (<code>V42__add_display_name.sql</code>), checksums in <code>flyway_schema_history</code></td><td>Database lock during migrate</td><td>Undo scripts only in paid editions</td></tr>
<tr><td>Liquibase</td><td>Changelogs of changesets (SQL, YAML, XML)</td><td><code>DATABASECHANGELOGLOCK</code> row (stuck after a kill: <code>liquibase release-locks</code>)</td><td>Rollback blocks per changeset</td></tr>
<tr><td>Atlas</td><td>Declarative (desired schema, Atlas plans the diff) or versioned, with an <code>atlas.sum</code> integrity file</td><td>Lock during apply</td><td>Plans a down migration from the diff</td></tr>
<tr><td>Alembic</td><td>Python revisions with <code>upgrade()</code> / <code>downgrade()</code>, autogenerate from SQLAlchemy models</td><td>None built in: run it once</td><td><code>downgrade()</code> you write</td></tr>
</table>
<p>Whichever you use, a machine should read each migration before a person does. These three checks run on every pull request:</p>
<pre>squawk migrations/V42__*.sql        # flags: renaming-column, adding-not-nullable-field,
                                    # require-concurrent-index-creation, ban-drop-column ...
flyway -url=$TEST_DB_URL migrate     # apply to a fresh DB from zero
flyway -url=$TEST_DB_URL validate    # checksums: nobody edited an applied migration</pre>
<p><code>squawk</code> is a linter that knows the dangerous patterns from this lesson, and it would have flagged our original rename. The second command proves that all the migrations work from an empty database, and the third that nobody edited one that had already run. For big tables add a fourth check: run the migration on a restored snapshot of production size, and write in the PR how long it took.</p>
<p>The last column of the table, "undo", is the one to be careful with. Down migrations sound safe, but they are usually the most dangerous code you own. A down that drops <code>display_name</code> deletes every value written since R1, and nobody has ever tested it on production data. The better strategy is to <strong>roll back the application and fix the schema forward</strong>:</p>
<ul>
<li>If the application misbehaves, redeploy the previous image. Every step so far only expanded, so the schema already supports it.</li>
<li>If the migration itself was wrong, write a new one that fixes it (<code>V43__fix_...</code>). Never edit a file that has already run; the checksums will (rightly) fail.</li>
<li>Steps that destroy data (contract) run late and alone, after a backup or a PITR checkpoint that you have checked you can restore.</li>
</ul>
<p>So here is your answer to the comment on the pull request: the old pods keep working, because at no moment does the schema lose something they need. The same rule for APIs and events is in <a href="#/lesson/backward-compat-deep">compatibility in depth</a>.</p>`,
          `<p>אף אחד לא מריץ את הקבצים האלה ידנית. כלי מיגרציה זוכר אילו מהם כבר רצו ומריץ את השאר. אם אתה בוחר כלי, השווה איך כל אחד מונע שתי ריצות במקביל, ומה הוא מציע בתור "undo":</p>
<table>
<tr><th>כלי</th><th>מודל</th><th>הגנה מפני ריצות במקביל</th><th>Down / undo</th></tr>
<tr><td>Flyway</td><td>קבצי SQL עם גרסה (<code>V42__add_display_name.sql</code>), checksums בטבלה <code>flyway_schema_history</code></td><td>Lock ב-DB בזמן ה-migrate</td><td>Undo scripts רק במהדורות בתשלום</td></tr>
<tr><td>Liquibase</td><td>Changelogs של changesets (SQL, YAML, XML)</td><td>שורה בטבלה <code>DATABASECHANGELOGLOCK</code> (נתקעת אחרי kill: <code>liquibase release-locks</code>)</td><td>בלוקי rollback לכל changeset</td></tr>
<tr><td>Atlas</td><td>הצהרתי (הסכמה הרצויה, ו-Atlas מתכנן את ה-diff) או עם גרסאות, עם קובץ שלמות <code>atlas.sum</code></td><td>Lock בזמן ה-apply</td><td>מתכנן down migration מה-diff</td></tr>
<tr><td>Alembic</td><td>Revisions ב-Python עם <code>upgrade()</code> ו-<code>downgrade()</code>, autogenerate ממודלים של SQLAlchemy</td><td>אין מובנה: מריצים פעם אחת</td><td><code>downgrade()</code> שאתה כותב</td></tr>
</table>
<p>בכל כלי שתבחר, כדאי שמכונה תקרא כל מיגרציה לפני אדם. שלוש הבדיקות האלה רצות על כל PR:</p>
<pre>squawk migrations/V42__*.sql        # flags: renaming-column, adding-not-nullable-field,
                                    # require-concurrent-index-creation, ban-drop-column ...
flyway -url=$TEST_DB_URL migrate     # apply to a fresh DB from zero
flyway -url=$TEST_DB_URL validate    # checksums: nobody edited an applied migration</pre>
<p>הכלי <code>squawk</code> הוא linter שמכיר את התבניות המסוכנות מהשיעור הזה, והוא היה מתריע על שינוי השם המקורי שלנו. הפקודה השנייה מוכיחה שכל המיגרציות עובדות מ-database ריק, והשלישית שאף אחד לא ערך קובץ שכבר רץ. לטבלאות גדולות מוסיפים בדיקה רביעית: מריצים את המיגרציה על snapshot משוחזר בגודל פרודקשן, וכותבים ב-PR כמה זמן היא לקחה.</p>
<p>העמודה האחרונה בטבלה, ה-"undo", היא זו שצריך להיזהר בה. Down migrations נשמעות בטוחות, אבל הן בדרך כלל הקוד הכי מסוכן שיש לך. Down שמוחק את <code>display_name</code> מוחק כל ערך שנכתב מאז R1, ואף אחד אף פעם לא בדק אותו על data של פרודקשן. האסטרטגיה הטובה יותר היא <strong>להחזיר אחורה את האפליקציה, ולתקן קדימה את הסכמה</strong>:</p>
<ul>
<li>אם האפליקציה מתנהגת לא טוב, עושים deploy מחדש ל-image הקודם. כל הצעדים עד כה רק הרחיבו, ולכן הסכמה כבר תומכת בו.</li>
<li>אם המיגרציה עצמה הייתה שגויה, כותבים מיגרציה חדשה שמתקנת אותה (<code>V43__fix_...</code>). אף פעם לא עורכים קובץ שכבר רץ; ה-checksums ייכשלו (ובצדק).</li>
<li>צעדים שהורסים data (ה-contract) רצים מאוחר ולבד, אחרי גיבוי או נקודת PITR שבדקת שאפשר לשחזר ממנה.</li>
</ul>
<p>אז זו התשובה שלך להערה ב-PR: ה-Pod-ים הישנים ממשיכים לעבוד, כי בשום רגע הסכמה לא מאבדת משהו שהם צריכים. את אותו כלל ל-APIs ול-events תמצא <a href="#/lesson/backward-compat-deep">בשיעור על תאימות לעומק</a>.</p>`
        )
      }
    ],
    diagram: "release:   R1 expand      R2 backfill     R3 switch reads   R4 stop old writes   R5 contract\nschema:    +display_name  (data copied)   -                 -trigger             -fullname\n           +sync trigger\napp:       write both     write both      read new          write new only       -\nrollback:  -> R0 ok       -> R1 ok        -> R2 ok          -> R3 ok             (after window)\n\npipeline:  build ─► migrate Job (PreSync, lock_timeout=3s, retries) ─► rollout ─► backfill Job",
    handsOn: [
      { cmd: "psql -c \"SELECT pid, wait_event_type, now()-xact_start AS age, left(query,60) FROM pg_stat_activity WHERE xact_start IS NOT NULL ORDER BY age DESC LIMIT 5;\"", what: T("Find long transactions that would make your DDL wait (and queue everyone behind it).", "מוצא טרנזקציות ארוכות שיגרמו ל-DDL שלך לחכות (ולכל השאר להיעמד בתור מאחוריו).") },
      { cmd: "psql -c \"SELECT relation::regclass, mode, granted, pid FROM pg_locks WHERE relation = 'orders'::regclass;\"", what: T("See who holds or waits for locks on a table right now; granted=false rows are the queue.", "רואה מי מחזיק או מחכה ל-locks על טבלה כרגע; שורות עם granted=false הן התור.") },
      { cmd: "squawk migrations/*.sql", what: T("Lint raw SQL migrations for locking and breaking patterns before review.", "מריץ lint על מיגרציות SQL ומחפש דפוסים שנועלים או שוברים, לפני ה-review.") },
      { cmd: "docker run --rm --network host -v $PWD/sql:/flyway/sql flyway/flyway -url=jdbc:postgresql://localhost:5432/app -user=app -password=app migrate", what: T("Apply versioned migrations from a container, the same way a pipeline step or Job would.", "מריץ מיגרציות עם גרסאות מתוך קונטיינר, באותה דרך ששלב ב-pipeline או Job יריצו.") },
      { cmd: "kubectl -n orders logs job/orders-migrate --follow", what: T("Follow the migration Job created by the PreSync hook; if it fails, the sync stops before the rollout.", "עוקב אחרי ה-Job של המיגרציה שה-hook של PreSync יצר; אם הוא נכשל, ה-sync נעצר לפני ה-rollout.") }
    ],
    mnemonic: T(
      "Once, not on boot. Expand before contract. A fuse on every lock. Concurrently, not valid, validate. Roll the app back, fix the schema forward.",
      "פעם אחת, לא בעלייה. Expand לפני contract. נתיך על כל lock. Concurrently, אחר כך NOT VALID ו-VALIDATE. את האפליקציה מחזירים, את הסכמה מתקנים קדימה."
    ),
    pitfalls: [
      T("Running migrations on app start with many replicas: races, pods killed mid-DDL by probes, and an app role with DDL rights.", "להריץ מיגרציות בעליית האפליקציה עם הרבה replicas: מרוצים, Pod-ים שנהרגים באמצע DDL בגלל probes, ו-role של האפליקציה עם הרשאות DDL."),
      T("DDL without lock_timeout. A fast ALTER that waits behind one long transaction blocks every query on the table for as long as it waits.", "DDL בלי lock_timeout. ALTER מהיר שמחכה מאחורי טרנזקציה ארוכה אחת חוסם כל query על הטבלה כל עוד הוא מחכה."),
      T("CREATE INDEX CONCURRENTLY inside the tool's transaction: it fails immediately, or someone removes CONCURRENTLY to make it pass and blocks writes for the whole build.", "CREATE INDEX CONCURRENTLY בתוך הטרנזקציה של הכלי: הוא נכשל מיד, או שמישהו מוריד את CONCURRENTLY כדי שזה יעבור וחוסם כתיבות לכל זמן הבנייה."),
      T("Relying on down migrations as the rollback plan. They delete data written since the up and are rarely tested; redeploy the previous app instead.", "לסמוך על down migrations כתוכנית rollback. הן מוחקות data שנכתב מאז ה-up וכמעט אף פעם לא נבדקות; במקום זה עושים deploy מחדש לאפליקציה הקודמת.")
    ],
    interview: [
      {
        q: T("Where should database migrations run in a Kubernetes CD pipeline, and why?", "איפה צריכות לרוץ מיגרציות של database ב-pipeline של CD ל-Kubernetes, ולמה?"),
        a: T("Once per release, before the rollout: either a pipeline step or a Job run as an Argo CD PreSync / Helm pre-upgrade hook, built from the same commit as the app, with its own DDL-capable DB role, backoffLimit 0 and a deadline. Not on app start: N replicas race, long DDL trips probes and kills pods mid-migration, and the app gets DDL privileges. If the Job fails, the sync stops and the old version keeps serving. The migration must be compatible with the currently running version, which means expand-only.", "פעם אחת לכל release, לפני ה-rollout: או שלב ב-pipeline או Job שרץ כ-hook של PreSync ב-Argo CD או pre-upgrade ב-Helm, שנבנה מאותו commit כמו האפליקציה, עם role ב-DB שיש לו הרשאות DDL, backoffLimit 0 ו-deadline. לא בעליית האפליקציה: N replicas מתחרים, DDL ארוך מפיל probes והורג Pod-ים באמצע מיגרציה, והאפליקציה מקבלת הרשאות DDL. אם ה-Job נכשל, ה-sync נעצר והגרסה הישנה ממשיכה לשרת. המיגרציה חייבת להיות תואמת לגרסה שרצה כרגע, כלומר רק הרחבה.")
      },
      {
        q: T("How do you add NOT NULL to a column in a 500M-row Postgres table without downtime?", "איך מוסיפים NOT NULL לעמודה בטבלת Postgres של 500 מיליון שורות בלי downtime?"),
        a: T("Make the app always write the column, backfill NULLs in small batches. Then ADD CONSTRAINT ... CHECK (col IS NOT NULL) NOT VALID (instant, brief lock), VALIDATE CONSTRAINT (scans under SHARE UPDATE EXCLUSIVE, reads and writes continue), then SET NOT NULL, which on PG 12+ uses the valid check and skips the scan, and finally drop the redundant check. Every statement runs with lock_timeout and the job retries on timeout.", "גורמים לאפליקציה תמיד לכתוב את העמודה ועושים backfill ל-NULLs ב-batches קטנים. אחר כך ADD CONSTRAINT ... CHECK (col IS NOT NULL) NOT VALID (מיידי, lock קצר), VALIDATE CONSTRAINT (סורק תחת SHARE UPDATE EXCLUSIVE, קריאות וכתיבות ממשיכות), ואז SET NOT NULL, שב-PG 12 ומעלה משתמש ב-check התקף ומדלג על הסריקה, ולבסוף מוחקים את ה-check המיותר. כל פקודה רצה עם lock_timeout וה-job מנסה שוב כשיש timeout.")
      }
    ],
    quiz: [
      {
        q: T("Why does a 1 ms `ALTER TABLE ... ADD COLUMN` sometimes cause a multi-minute outage?", "למה `ALTER TABLE ... ADD COLUMN` של 1 ms גורם לפעמים ל-outage של כמה דקות?"),
        options: [T("ADD COLUMN always rewrites the table", "ADD COLUMN תמיד כותב את הטבלה מחדש"), T("It waits for ACCESS EXCLUSIVE behind a long transaction, and every new query queues behind it", "הוא מחכה ל-ACCESS EXCLUSIVE מאחורי טרנזקציה ארוכה, וכל query חדש נעמד בתור מאחוריו"), T("It disables autovacuum", "הוא מכבה את ה-autovacuum"), T("It drops all indexes", "הוא מוחק את כל האינדקסים")],
        answer: 1,
        explain: T("The lock queue is FIFO: the waiting ALTER blocks even SELECTs that arrive after it. lock_timeout makes it give up instead.", "תור ה-locks הוא FIFO: ה-ALTER שמחכה חוסם אפילו SELECTs שמגיעים אחריו. lock_timeout גורם לו לוותר במקום זה.")
      },
      {
        q: T("Your Flyway migration with `CREATE INDEX CONCURRENTLY` fails with 'cannot run inside a transaction block'. Fix?", "המיגרציה שלך ב-Flyway עם `CREATE INDEX CONCURRENTLY` נכשלת עם 'cannot run inside a transaction block'. מה התיקון?"),
        options: [T("Remove CONCURRENTLY", "להוריד את CONCURRENTLY"), T("Run it from the app on startup", "להריץ אותה מהאפליקציה בעלייה"), T("Add a script config with executeInTransaction=false for that file", "להוסיף script config עם executeInTransaction=false לקובץ הזה"), T("Increase lock_timeout", "להגדיל את lock_timeout")],
        answer: 2,
        explain: T("CONCURRENTLY can't run in a transaction; tell the tool to run that one file outside it. Removing CONCURRENTLY blocks writes for the whole build.", "CONCURRENTLY לא יכול לרוץ בטרנזקציה; אומרים לכלי להריץ את הקובץ הזה מחוצה לה. הורדת CONCURRENTLY חוסמת כתיבות לכל זמן הבנייה.")
      },
      {
        q: T("Since which PostgreSQL version is `ADD COLUMN ... DEFAULT 'web'` (constant default) a metadata-only change?", "מאיזו גרסה של PostgreSQL הפקודה `ADD COLUMN ... DEFAULT 'web'` (default קבוע) היא שינוי של metadata בלבד?"),
        options: [T("PostgreSQL 11", "PostgreSQL 11"), T("PostgreSQL 9.6", "PostgreSQL 9.6"), T("PostgreSQL 15", "PostgreSQL 15"), T("It always rewrites", "זה תמיד כותב מחדש")],
        answer: 0,
        explain: T("PG 11 stores non-volatile defaults in the catalog. A volatile default like gen_random_uuid() still rewrites the table.", "PG 11 שומר defaults שאינם volatile ב-catalog. Default מסוג volatile כמו gen_random_uuid() עדיין כותב את הטבלה מחדש.")
      },
      {
        q: T("A release with an expand-only migration misbehaves. What is the preferred rollback?", "Release עם מיגרציה של הרחבה בלבד מתנהג לא טוב. מה ה-rollback המועדף?"),
        options: [T("Run the down migration, then redeploy", "להריץ את ה-down migration ואז deploy מחדש"), T("Restore the database from last night's backup", "לשחזר את ה-database מהגיבוי של אתמול בלילה"), T("Edit the applied migration file and re-run it", "לערוך את קובץ המיגרציה שרץ ולהריץ שוב"), T("Redeploy the previous app image; the expanded schema still supports it", "Deploy מחדש ל-image הקודם של האפליקציה; הסכמה המורחבת עדיין תומכת בו")],
        answer: 3,
        explain: T("Expand-only schemas are compatible with N-1, so app rollback is enough. Down migrations lose data; editing applied files breaks checksums.", "סכמה שרק הורחבה תואמת ל-N-1, אז rollback של האפליקציה מספיק. Down migrations מאבדות data; עריכת קבצים שכבר רצו שוברת את ה-checksums.")
      }
    ],
    related: ["staff-zero-downtime-migrations", "backward-compat-deep", "flow-commit-to-prod", "cloud-cicd", "rel-deployments", "regression-prevention"]
  });

  // ------------------------------------------------------------------ cicd-fast-reliable
  INFRA.lessons.push({
    id: "cicd-fast-reliable",
    track: "cloud",
    order: 152,
    icon: "⏱️",
    level: 2,
    minutes: 16,
    title: T("Fast and Trustworthy CI: Measure, Cache, Shard, Run Only What Changed, Kill Flakes, Merge Queues", "CI מהיר ואמין: למדוד, cache, sharding, להריץ רק מה שהשתנה, להעלים flakes ו-merge queues"),
    tldr: T(
      "Treat CI as a product with an SLO: measure PR-to-green p50/p90, then attack the critical path with caches (dependencies, Docker layers, remote build cache), sharding, and running only affected tests. Keep it trustworthy: flake rate as a tracked metric with quarantine, a merge queue so main never breaks from two green PRs, and per-PR preview environments that clean themselves up.",
      "מתייחסים ל-CI כמו למוצר עם SLO: מודדים p50 ו-p90 של הזמן מ-PR עד ירוק, ואז תוקפים את ה-critical path עם caches (תלויות, שכבות Docker, remote build cache), sharding, והרצה רק של בדיקות מושפעות. שומרים על אמינות: flake rate כמטריקה במעקב עם quarantine, merge queue כדי ש-main לא יישבר משני PRs ירוקים, וסביבות preview לכל PR שמנקות את עצמן."
    ),
    intro: T(
      `<p>You fix a typo in an error message and push. Then you wait. After eleven minutes the build is red, because of a login test that has nothing to do with your change. You press "re-run", go to make coffee, and come back to find it green. You merge, and ten minutes later somebody writes in the team channel that main is broken.</p>
<p>In that one hour CI failed in two different ways. It was <strong>slow</strong>, and it <strong>couldn't be trusted</strong>: a red build didn't mean that your code was bad, and a green one didn't mean that it was good.</p>
<p>In this lesson we'll fix both. We'll measure where the time goes, cut it with caches and parallel work, and then deal with the random failures and the broken main. By the end you'll know which of these to do first in your own pipeline, and roughly what each one costs.</p>`,
      `<p>אתה מתקן שגיאת כתיב בהודעת שגיאה ועושה push. ואז מחכה. אחרי אחת-עשרה דקות ה-build אדום, בגלל בדיקת login שאין לה שום קשר לשינוי שלך. אתה לוחץ על "re-run", הולך להכין קפה, וכשאתה חוזר הוא ירוק. אתה עושה merge, ועשר דקות אחר כך מישהו כותב בערוץ של הצוות ש-main שבור.</p>
<p>בשעה הזאת ה-CI נכשל בשתי דרכים שונות. הוא היה <strong>איטי</strong>, ואי אפשר היה <strong>לסמוך עליו</strong>: אדום לא אמר שהקוד שלך רע, וירוק לא אמר שהוא טוב.</p>
<p>בשיעור הזה נתקן את שני הדברים. נמדוד לאן הולך הזמן, נקצר אותו עם caches ועבודה במקביל, ואז נטפל בכישלונות האקראיים וב-main השבור. בסוף תדע במה להתחיל ב-pipeline שלך, ובערך כמה כל דבר עולה.</p>`
    ),
    analogy: T(
      "A busy airport security line. You first measure how long passengers wait (p90, not the best case). Then you add lanes (sharding), let frequent flyers skip checks that were already done (caching), only search the bags that changed since the last scan (affected tests), fix the scanner that beeps randomly instead of making everyone walk through twice (flaky tests), and send passengers to the gate in an orderly queue so two groups don't collide at the door (merge queue).",
      "תור בדיקות ביטחון בשדה תעופה עמוס. קודם מודדים כמה זמן נוסעים מחכים (p90, לא המקרה הטוב). אחר כך פותחים עוד עמדות (sharding), נותנים לנוסעים קבועים לדלג על בדיקות שכבר נעשו (caching), בודקים רק את התיקים שהשתנו מאז הסריקה האחרונה (affected tests), מתקנים את הסורק שמצפצף באקראי במקום להעביר את כולם פעמיים (flaky tests), ושולחים נוסעים לשער בתור מסודר כדי ששתי קבוצות לא יתנגשו בדלת (merge queue)."
    ),
    sections: [
      {
        h: T("Where do the minutes go?", "לאן הולכות הדקות?"),
        body: T(
          `<p>"CI is slow" isn't something you can work on. Three numbers are:</p>
<ul>
<li><strong>PR-to-green, p50 and p90</strong>: the time from push until all required checks pass. The p90 (nine runs out of ten are faster) is what developers feel. A good target is p90 under 10 minutes.</li>
<li><strong>Queue time</strong>: how long jobs wait for a runner, the machine that executes them. If it's 4 of your 12 minutes, you need more runners, not faster tests.</li>
<li><strong>Critical path</strong>: the longest chain of jobs that wait for each other (<code>needs</code>). Speeding up a job that isn't on it changes nothing.</li>
</ul>
<p>You can get a first estimate now, from data GitHub already has. This command takes the last 200 runs, keeps the successful ones, and prints the two percentiles:</p>
<pre># p50 / p90 duration (minutes) of the last 200 successful CI runs on GitHub
gh run list --workflow ci.yml --limit 200 --json createdAt,updatedAt,conclusion \\
 | jq -r '.[] | select(.conclusion=="success")
          | ((.updatedAt|fromdate) - (.createdAt|fromdate)) / 60' \\
 | sort -n | awk '{a[NR]=$1} END {printf "p50 %.1f  p90 %.1f\\n", a[int(NR*0.5)], a[int(NR*0.9)]}'
# p50 11.4  p90 23.8</pre>
<p>The gap between the numbers is the interesting part. Half of the runs finish in about 11 minutes, but one in ten takes 24 or more, so look for what's different in the slow ones.</p>
<p>Open the timeline of one slow run. You'll usually find three things: 2-3 minutes of checkout and dependency install repeated in every job, an image build that downloads the same base layers each time, and one test job that's 3 times longer than the others.</p>
<blockquote>💡 Real world: CI time is part of lead time, one of the <a href="#/lesson/dora-metrics">DORA metrics</a>. Above roughly 15 minutes behavior changes: people stack changes into bigger PRs, switch to another task while waiting, and re-run red builds without reading them. Speed is a quality feature.</blockquote>
<p>The first two findings are the same problem: work that was already done, and is being done again.</p>`,
          `<p>"ה-CI איטי" זה לא משהו שאפשר לעבוד איתו. שלושה מספרים כן:</p>
<ul>
<li><strong>p50 ו-p90 של PR עד ירוק</strong>: הזמן מה-push ועד שכל ה-checks הנדרשים עברו. ה-p90 (תשע ריצות מתוך עשר מהירות ממנו) הוא מה שהמפתחים מרגישים. יעד טוב הוא p90 מתחת ל-10 דקות.</li>
<li><strong>זמן המתנה בתור</strong>: כמה זמן jobs מחכים ל-runner, המכונה שמריצה אותם. אם אלה 4 מתוך 12 הדקות שלך, אתה צריך יותר runners, לא בדיקות מהירות יותר.</li>
<li><strong>Critical path</strong>: השרשרת הארוכה ביותר של jobs שמחכים זה לזה (<code>needs</code>). להאיץ job שלא נמצא עליה לא משנה כלום.</li>
</ul>
<p>הערכה ראשונה אפשר לקבל כבר עכשיו, מנתונים שכבר יש ל-GitHub. הפקודה הבאה לוקחת את 200 הריצות האחרונות, משאירה את המוצלחות, ומדפיסה את שני האחוזונים:</p>
<pre># p50 / p90 duration (minutes) of the last 200 successful CI runs on GitHub
gh run list --workflow ci.yml --limit 200 --json createdAt,updatedAt,conclusion \\
 | jq -r '.[] | select(.conclusion=="success")
          | ((.updatedAt|fromdate) - (.createdAt|fromdate)) / 60' \\
 | sort -n | awk '{a[NR]=$1} END {printf "p50 %.1f  p90 %.1f\\n", a[int(NR*0.5)], a[int(NR*0.9)]}'
# p50 11.4  p90 23.8</pre>
<p>החלק המעניין הוא הפער בין המספרים. חצי מהריצות מסתיימות בכ-11 דקות, אבל אחת מכל עשר לוקחת 24 דקות ומעלה, אז חפש מה שונה באיטיות.</p>
<p>פתח את ציר הזמן של ריצה איטית אחת. בדרך כלל תמצא שם שלושה דברים: 2-3 דקות של checkout והתקנת תלויות שחוזרות בכל job, build של image שמוריד בכל פעם את אותן שכבות בסיס, ו-job בדיקות אחד שארוך פי 3 מהאחרים.</p>
<blockquote>💡 מהשטח: זמן ה-CI הוא חלק מה-lead time, אחד <a href="#/lesson/dora-metrics">ממדדי DORA</a>. מעל 15 דקות בערך ההתנהגות משתנה: אנשים מערימים שינויים ל-PRs גדולים יותר, עוברים למשימה אחרת בזמן ההמתנה, ומריצים שוב builds אדומים בלי לקרוא אותם. מהירות היא פיצ'ר של איכות.</blockquote>
<p>שני הממצאים הראשונים הם אותה בעיה: עבודה שכבר נעשתה, ונעשית שוב.</p>`
        )
      },
      {
        h: T("Don't do the same work twice: three layers of cache", "לא לעשות את אותה עבודה פעמיים: שלוש שכבות של cache"),
        body: T(
          `<p>A cache stores a result under a key, and gives it back when the same key appears. One rule covers all three caches below: <strong>the key must include every input</strong>. If it misses one, you get builds that are fast and wrong.</p>
<p>The easiest is the <strong>dependency cache</strong>. Its key is a hash of the lockfile, so it changes exactly when the dependencies do. Use <code>actions/setup-node</code> with <code>cache: pnpm</code>, or <code>actions/cache</code> with <code>key: deps-\${{ hashFiles('**/pnpm-lock.yaml') }}</code>. On GitHub the cache is limited per repository (10 GB by default), and entries that nobody used for 7 days are evicted.</p>
<p>The second is the <strong>Docker layer cache</strong>. Docker rebuilds everything after the first layer that changed, so put what changes least at the top. In the example, notice that the lockfile is copied and installed before the source code, and that the last two lines keep the cache in a registry, because each runner starts empty:</p>
<pre># Dockerfile
COPY package.json pnpm-lock.yaml ./
RUN --mount=type=cache,target=/root/.local/share/pnpm/store pnpm install --frozen-lockfile
COPY . .                                   # source changes don't invalidate the install layer
RUN pnpm build

# workflow step
- uses: docker/build-push-action@v7
  with:
    push: true
    tags: registry.internal/shop/api:\${{ github.sha }}
    cache-from: type=registry,ref=registry.internal/shop/api:buildcache
    cache-to:   type=registry,ref=registry.internal/shop/api:buildcache,mode=max</pre>
<p>Now a change in the source code reuses the install layer. <code>mode=max</code> also stores the intermediate stages of a multi-stage build. If you'd rather not use a registry, <code>type=gha</code> keeps the layers in the Actions cache.</p>
<p>The most powerful is a <strong>remote build cache</strong> (Bazel, Gradle, Nx, Turborepo). The output of every build step is stored under a hash of that step's inputs, and is shared by all CI runs and all laptops. If nobody changed <code>libs/pricing</code>, its compiled code and test results are downloaded, not recomputed:</p>
<pre>bazel test //... --remote_cache=grpcs://cache.internal:443     # unchanged targets: "cached"
# //libs/pricing:test   (cached) PASSED in 2.1s</pre>
<p>The word <code>cached</code> means that the test didn't run at all. The result came from an earlier run with identical inputs.</p>
<blockquote>⚠️ Production tip: track the cache hit rate like any other metric. A tool upgrade, a timestamp that gets into a build, or an environment variable in the key can silently drop it from 90% to 0% and double the CI time, without anyone touching a test.</blockquote>
<p>Caches remove repeated work. The third finding, one very long test job, is new work, so it needs a different approach.</p>`,
          `<p>ה-cache שומר תוצאה תחת מפתח, ומחזיר אותה כשאותו מפתח מופיע שוב. כלל אחד תקף לכל שלושת ה-caches הבאים: <strong>המפתח חייב לכלול כל קלט</strong>. אם חסר בו אחד, מקבלים builds מהירים ושגויים.</p>
<p>הקל ביותר הוא <strong>cache לתלויות</strong>. המפתח שלו הוא hash של ה-lockfile, ולכן הוא משתנה בדיוק כשהתלויות משתנות. משתמשים ב-<code>actions/setup-node</code> עם <code>cache: pnpm</code>, או ב-<code>actions/cache</code> עם <code>key: deps-\${{ hashFiles('**/pnpm-lock.yaml') }}</code>. ב-GitHub ה-cache מוגבל לכל repository (10 GB כברירת מחדל), ורשומות שאף אחד לא השתמש בהן 7 ימים נמחקות.</p>
<p>השני הוא <strong>cache לשכבות Docker</strong>. Docker בונה מחדש את כל מה שבא אחרי השכבה הראשונה שהשתנתה, ולכן מה שמשתנה הכי מעט צריך להיות למעלה. בדוגמה, שים לב שה-lockfile מועתק ומותקן לפני קוד המקור, וששתי השורות האחרונות שומרות את ה-cache ב-registry, כי כל runner מתחיל ריק:</p>
<pre># Dockerfile
COPY package.json pnpm-lock.yaml ./
RUN --mount=type=cache,target=/root/.local/share/pnpm/store pnpm install --frozen-lockfile
COPY . .                                   # source changes don't invalidate the install layer
RUN pnpm build

# workflow step
- uses: docker/build-push-action@v7
  with:
    push: true
    tags: registry.internal/shop/api:\${{ github.sha }}
    cache-from: type=registry,ref=registry.internal/shop/api:buildcache
    cache-to:   type=registry,ref=registry.internal/shop/api:buildcache,mode=max</pre>
<p>עכשיו שינוי בקוד המקור משתמש שוב בשכבת ההתקנה. האפשרות <code>mode=max</code> שומרת גם את שלבי הביניים של build מסוג multi-stage. אם אתה מעדיף בלי registry, האפשרות <code>type=gha</code> שומרת את השכבות ב-cache של Actions.</p>
<p>החזק ביותר הוא <strong>remote build cache</strong> (בכלים כמו Bazel, Gradle, Nx ו-Turborepo). הפלט של כל שלב build נשמר לפי hash של הקלטים שלו, ומשותף לכל ריצות ה-CI ולכל הלפטופים. אם אף אחד לא שינה את <code>libs/pricing</code>, הקוד המקומפל ותוצאות הבדיקות שלו יורדים מה-cache ולא מחושבים מחדש:</p>
<pre>bazel test //... --remote_cache=grpcs://cache.internal:443     # unchanged targets: "cached"
# //libs/pricing:test   (cached) PASSED in 2.1s</pre>
<p>המילה <code>cached</code> אומרת שהבדיקה בכלל לא רצה. התוצאה הגיעה מריצה קודמת עם קלטים זהים.</p>
<blockquote>⚠️ טיפ לפרודקשן: עקוב אחרי ה-cache hit rate כמו אחרי כל מטריקה אחרת. שדרוג של כלי, timestamp שנכנס לתוך ה-build, או משתנה סביבה במפתח יכולים להוריד אותו בשקט מ-90% ל-0% ולהכפיל את זמן ה-CI, בלי שאף אחד נגע בבדיקה.</blockquote>
<p>ה-caches מסלקים עבודה שחוזרת על עצמה. הממצא השלישי, job בדיקות אחד ארוך מאוד, הוא עבודה חדשה, ולכן צריך גישה אחרת.</p>`
        )
      },
      {
        h: T("Split the tests, and skip the ones that can't be affected", "לפצל את הבדיקות, ולדלג על מה שלא יכול להיות מושפע"),
        body: T(
          `<p>There are two ways to finish tests sooner: run them in parallel, or run fewer of them. The first is called <strong>sharding</strong>. This matrix creates four jobs, and each one runs a quarter of the suite:</p>
<pre>e2e:
  runs-on: ubuntu-latest
  strategy:
    fail-fast: false
    matrix: { shard: [1, 2, 3, 4] }
  steps:
    - uses: actions/checkout@v7
    - run: npm ci
    - run: npx playwright test --shard=\${{ matrix.shard }}/4</pre>
<p>Four shards don't make it four times faster, because every shard pays a fixed cost for starting the runner, checkout and install, often 1-3 minutes. With 20 minutes of tests and 2 minutes of setup you get 7 minutes on 4 shards and 4.5 on 8, and the 8-shard version uses more minutes in total. This is Amdahl's law: the part you can't split limits the gain. Balance the shards by <em>recorded duration</em>, not by number of files, or the one shard with the slow tests sets the time for all.</p>
<p>The second way is to skip tests that the change cannot affect, which is called <strong>test impact analysis</strong> or affected builds. In a monorepo (many packages in one repository) the build tool already knows who depends on whom. Here is the same idea in three tools:</p>
<pre>npx nx affected -t lint test build --base=origin/main --head=HEAD
npx turbo run test --filter='...[origin/main]'   # changed packages and everything depending on them
bazel test //...                                 # with a remote cache, unaffected tests are "cached"</pre>
<p>Each command compares your branch with main and selects the changed packages and everything that depends on them. In a repository with one language, finer tools connect each test to the code it executes, for example <code>pytest-testmon</code>.</p>
<p>Such a graph can miss a hidden dependency, so keep a safety net. Run <strong>everything</strong> when a global input changes: the lockfile, the CI config, the build tooling or shared test fixtures. And run the full suite on main or in the merge queue, and every night. Affected-only runs are for fast feedback, not for the final word.</p>
<blockquote>💡 Real world: in large monorepos, affected builds usually matter more than raw speed. A typical PR touches 2 of 150 packages, and running 3% of the tests is a bigger win than making all of them 30% faster.</blockquote>
<p>CI is fast now. But remember the login test from the beginning: a fast red build that means nothing is still a problem.</p>`,
          `<p>יש שתי דרכים לסיים בדיקות מהר יותר: להריץ אותן במקביל, או להריץ פחות. הדרך הראשונה נקראת <strong>sharding</strong>. ה-matrix הזה יוצר ארבעה jobs, וכל אחד מריץ רבע מה-suite:</p>
<pre>e2e:
  runs-on: ubuntu-latest
  strategy:
    fail-fast: false
    matrix: { shard: [1, 2, 3, 4] }
  steps:
    - uses: actions/checkout@v7
    - run: npm ci
    - run: npx playwright test --shard=\${{ matrix.shard }}/4</pre>
<p>ארבעה shards לא מאיצים פי ארבעה, כי כל shard משלם מחיר קבוע על עליית ה-runner, על checkout ועל התקנה, הרבה פעמים 1-3 דקות. עם 20 דקות של בדיקות ו-2 דקות הכנה מקבלים 7 דקות על 4 shards ו-4.5 על 8, והגרסה עם 8 צורכת יותר דקות בסך הכול. זה חוק Amdahl: החלק שאי אפשר לפצל מגביל את הרווח. אזן את ה-shards לפי <em>משך שנמדד</em>, לא לפי מספר קבצים, אחרת ה-shard עם הבדיקות האיטיות קובע את הזמן לכולם.</p>
<p>הדרך השנייה היא לדלג על בדיקות שהשינוי לא יכול להשפיע עליהן, מה שנקרא <strong>test impact analysis</strong> או affected builds. ב-monorepo (הרבה packages ב-repository אחד) כלי ה-build כבר יודע מי תלוי במי. הנה אותו רעיון בשלושה כלים:</p>
<pre>npx nx affected -t lint test build --base=origin/main --head=HEAD
npx turbo run test --filter='...[origin/main]'   # changed packages and everything depending on them
bazel test //...                                 # with a remote cache, unaffected tests are "cached"</pre>
<p>כל פקודה משווה את ה-branch שלך ל-main ובוחרת את ה-packages שהשתנו ואת כל מה שתלוי בהם. ב-repository עם שפה אחת יש כלים עדינים יותר, שמחברים כל בדיקה לקוד שהיא מריצה, למשל <code>pytest-testmon</code>.</p>
<p>גרף כזה יכול לפספס תלות נסתרת, ולכן שומרים רשת ביטחון. מריצים <strong>הכול</strong> כשקלט גלובלי משתנה: ה-lockfile, קונפיגורציית ה-CI, כלי ה-build או fixtures משותפים של בדיקות. ומריצים את כל ה-suite על main או ב-merge queue, וגם בכל לילה. ריצות affected-only נועדו לפידבק מהיר, לא למילה האחרונה.</p>
<blockquote>💡 מהשטח: ב-monorepos גדולים, affected builds בדרך כלל חשובים יותר ממהירות גולמית. PR טיפוסי נוגע ב-2 מתוך 150 packages, ולהריץ 3% מהבדיקות זה רווח גדול יותר מלהאיץ את כולן ב-30%.</blockquote>
<p>ה-CI מהיר עכשיו. אבל זכור את בדיקת ה-login מההתחלה: build אדום ומהיר שלא אומר כלום הוא עדיין בעיה.</p>`
        )
      },
      {
        h: T("The red build that means nothing: flaky tests", "ה-build האדום שלא אומר כלום: בדיקות flaky"),
        body: T(
          `<p>A <strong>flaky</strong> test fails and passes on the same commit. Why it happens and how to repair a single test is in <a href="#/lesson/pr-integration-testing">integration testing</a>. Here we need a way of working that keeps CI trustworthy while such tests exist. It has three parts.</p>
<p>First, <strong>measure</strong>. The flake rate of a test is the number of runs in which it failed and then passed on a retry of the same commit, divided by all its runs. Watch the overall rate too. If 2% of the tests in a suite of 500 are flaky, the suite almost never passes completely on the first try.</p>
<p>Second, <strong>retry, but never silently</strong>. A retry should keep the build green <em>and</em> record that the test was flaky. In these three configurations, look at where the retry is reported:</p>
<pre>// playwright.config.ts: passing on retry is reported as "flaky", not "passed"
export default defineConfig({ retries: process.env.CI ? 2 : 0, reporter: [["junit", { outputFile: "results.xml" }]] });

# pytest with pytest-rerunfailures; the JUnit report records each rerun
pytest --reruns 2 --reruns-delay 1 --junitxml=results.xml

# GitLab: retry a job only for infrastructure failures, not for test failures
test:
  retry: { max: 2, when: [runner_system_failure, stuck_or_timeout_failure] }</pre>
<p>Playwright and pytest retry a single test and write it in the report. The GitLab job is different: it repeats the whole job, so it's limited to infrastructure failures, and a test that really fails stays red.</p>
<p>Third, <strong>quarantine with an owner</strong>. A test that passes your flake threshold gets a tag and moves to a job that doesn't block merges. It also gets a ticket with an owner and a deadline, for example "fix or delete within 2 weeks". Two commands are enough:</p>
<pre>pytest -m "not quarantine"        # blocking job
pytest -m quarantine || true      # informational job, results still collected</pre>
<p>The second job still runs the quarantined tests, so you can see when one has been repaired.</p>
<blockquote>⚠️ Production tip: put a cap on the quarantine. When it grows past a few dozen tests, it's a graveyard of coverage that nobody notices is gone. Report its size every week, like a bug count.</blockquote>
<p>Now red means something. The last surprise in our story was the opposite one: everything was green, and main broke anyway.</p>`,
          `<p>בדיקה <strong>flaky</strong> נכשלת ועוברת על אותו commit. למה זה קורה ואיך מתקנים בדיקה אחת לומדים <a href="#/lesson/pr-integration-testing">בשיעור על integration testing</a>. כאן אנחנו צריכים שיטת עבודה ששומרת על אמון ב-CI כל עוד יש בדיקות כאלה. יש בה שלושה חלקים.</p>
<p>ראשית, <strong>מודדים</strong>. ה-flake rate של בדיקה הוא מספר הריצות שבהן היא נכשלה ואז עברה ב-retry על אותו commit, חלקי כל הריצות שלה. עקוב גם אחרי השיעור הכולל. אם 2% מהבדיקות ב-suite של 500 הן flaky, ה-suite כמעט אף פעם לא עובר במלואו בניסיון הראשון.</p>
<p>שנית, <strong>עושים retry, אבל אף פעם לא בשקט</strong>. Retry צריך להשאיר את ה-build ירוק <em>וגם</em> לרשום שהבדיקה הייתה flaky. בשלוש ההגדרות הבאות, חפש איפה ה-retry מדווח:</p>
<pre>// playwright.config.ts: passing on retry is reported as "flaky", not "passed"
export default defineConfig({ retries: process.env.CI ? 2 : 0, reporter: [["junit", { outputFile: "results.xml" }]] });

# pytest with pytest-rerunfailures; the JUnit report records each rerun
pytest --reruns 2 --reruns-delay 1 --junitxml=results.xml

# GitLab: retry a job only for infrastructure failures, not for test failures
test:
  retry: { max: 2, when: [runner_system_failure, stuck_or_timeout_failure] }</pre>
<p>הכלים Playwright ו-pytest מריצים שוב בדיקה אחת וכותבים את זה בדוח. ה-job של GitLab שונה: הוא חוזר על כל ה-job, ולכן הוא מוגבל לכישלונות של תשתית, ובדיקה שבאמת נכשלת נשארת אדומה.</p>
<p>שלישית, <strong>quarantine עם בעלים</strong>. בדיקה שעוברת את סף ה-flake שקבעת מקבלת תג ועוברת ל-job שלא חוסם merges. היא מקבלת גם טיקט עם בעלים ותאריך יעד, למשל "לתקן או למחוק תוך שבועיים". שתי פקודות מספיקות:</p>
<pre>pytest -m "not quarantine"        # blocking job
pytest -m quarantine || true      # informational job, results still collected</pre>
<p>ה-job השני עדיין מריץ את הבדיקות שב-quarantine, כך שרואים מתי אחת מהן תוקנה.</p>
<blockquote>⚠️ טיפ לפרודקשן: הגבל את גודל ה-quarantine. כשהוא גדל מעבר לכמה עשרות בדיקות, הוא בית קברות של כיסוי שאף אחד לא שם לב שנעלם. דווח על הגודל שלו כל שבוע, כמו על מספר באגים.</blockquote>
<p>עכשיו אדום אומר משהו. ההפתעה האחרונה בסיפור שלנו הייתה הפוכה: הכול היה ירוק, ו-main נשבר בכל זאת.</p>`
        )
      },
      {
        h: T("Two green PRs, one red main: the merge queue", "שני PRs ירוקים ו-main אחד אדום: ה-merge queue"),
        body: T(
          `<p>PR A renames <code>getPrice()</code> to <code>quote()</code>. PR B, which was branched yesterday, adds a new call to <code>getPrice()</code>. Each is green against its own base. Merge both, and main doesn't compile. Nobody did anything wrong: the combination was simply never tested.</p>
<p>The setting "Require branches to be up to date" solves this, but every PR then has to rebase and run again, one after another. A <strong>merge queue</strong> does it automatically. Each PR in the queue is tested on top of main <em>plus every PR ahead of it</em>, and it merges only if that combination is green.</p>
<p>On GitHub the queue tests on temporary branches, so the workflow has to agree to run there. One line is easy to forget:</p>
<pre># GitHub: the workflow must also run for the queue's temporary branches
on:
  pull_request:
  merge_group:            # without this, required checks never report and the queue stalls</pre>
<p>GitHub creates branches named <code>gh-readonly-queue/main/...</code>, and settings for build concurrency and group size let it test several PRs as one batch. If a group fails, the failing PR is removed and the rest are tested again. GitLab calls its version <strong>merge trains</strong>: every merge request runs a pipeline on the merged result with everything ahead of it, and if one fails, it leaves the train and the pipelines behind it restart.</p>
<p>Batching is what lets the queue keep up. With 40 merges a day and a 15-minute pipeline, a queue that handles one PR at a time backs up. Groups of 4 shorten it by about 4 times, and the price is extra runs to find the guilty PR when a group fails.</p>
<blockquote>💡 Real world: the queue is also the right place for the slow, full suite. PR pipelines run only the fast affected checks, and the merge group runs everything once, on the exact code that will land on main.</blockquote>
<p>What remains is something no automatic test can do, letting a person try the change, and a bill for all these machines.</p>`,
          `<p>PR A משנה את השם של <code>getPrice()</code> ל-<code>quote()</code>. PR B, שנפתח מ-branch של אתמול, מוסיף קריאה חדשה ל-<code>getPrice()</code>. כל אחד מהם ירוק מול ה-base שלו. ממזגים את שניהם, ו-main לא מתקמפל. אף אחד לא טעה: פשוט אף פעם לא בדקו את השילוב.</p>
<p>ההגדרה "Require branches to be up to date" פותרת את זה, אבל אז כל PR צריך לעשות rebase ולרוץ שוב, אחד אחרי השני. <strong>Merge queue</strong> עושה את זה אוטומטית. כל PR בתור נבדק על גבי main <em>ועוד כל ה-PRs שלפניו</em>, ונכנס רק אם השילוב הזה ירוק.</p>
<p>ב-GitHub התור בודק על branches זמניים, ולכן ה-workflow צריך להסכים לרוץ שם. יש שורה אחת שקל לשכוח:</p>
<pre># GitHub: the workflow must also run for the queue's temporary branches
on:
  pull_request:
  merge_group:            # without this, required checks never report and the queue stalls</pre>
<p>ה-branches שנוצרים נקראים <code>gh-readonly-queue/main/...</code>, והגדרות של build concurrency וגודל קבוצה מאפשרות לבדוק כמה PRs כ-batch אחד. אם קבוצה נכשלת, ה-PR שנכשל מוצא והשאר נבדקים שוב. ב-GitLab הגרסה של זה נקראת <strong>merge trains</strong>: כל merge request מריץ pipeline על התוצאה הממוזגת עם כל מה שלפניו, ואם אחד נכשל, הוא יוצא מה-train וה-pipelines שאחריו מתחילים מחדש.</p>
<p>ה-batching הוא מה שמאפשר לתור לעמוד בקצב. עם 40 merges ביום ו-pipeline של 15 דקות, תור שמטפל ב-PR אחד בכל פעם נערם. קבוצות של 4 מקצרות אותו פי 4 בערך, והמחיר הוא ריצות נוספות כדי למצוא את ה-PR האשם כשקבוצה נכשלת.</p>
<blockquote>💡 מהשטח: התור הוא גם המקום הנכון ל-suite המלא והאיטי. ה-pipelines של ה-PR מריצים רק את בדיקות ה-affected המהירות, וה-merge group מריץ הכול פעם אחת, על הקוד המדויק שינחת על main.</blockquote>
<p>נשארו שני דברים: מה ששום בדיקה אוטומטית לא יכולה לעשות, לתת לאדם לנסות את השינוי, והחשבון על כל המכונות האלה.</p>`
        )
      },
      {
        h: T("A live copy of every PR, and the bill", "עותק חי של כל PR, והחשבון"),
        body: T(
          `<p>An <strong>ephemeral preview environment</strong> is a real deployment of exactly one PR. Reviewers, designers and E2E tests can open it, and it disappears when the PR closes. With Argo CD, an ApplicationSet creates one for each PR that has a certain label. Look at the generator, and at where <code>{{number}}</code> and <code>{{head_sha}}</code> are used:</p>
<pre>apiVersion: argoproj.io/v1alpha1
kind: ApplicationSet
metadata: { name: shop-previews, namespace: argocd }
spec:
  generators:
    - pullRequest:
        github: { owner: my-org, repo: shop, labels: [preview] }
        requeueAfterSeconds: 300
  template:
    metadata: { name: 'shop-pr-{{number}}' }
    spec:
      project: previews
      source:
        repoURL: https://github.com/my-org/shop.git
        targetRevision: '{{head_sha}}'
        path: deploy/chart
        helm: { parameters: [ { name: image.tag, value: '{{head_sha}}' } ] }
      destination: { server: https://kubernetes.default.svc, namespace: 'pr-{{number}}' }
      syncPolicy: { automated: { prune: true }, syncOptions: [CreateNamespace=true] }</pre>
<p>Each PR gets its own namespace and an image built from its last commit. The YAML is the easy part. The hard parts are the data (a seeded database per PR, or a shared staging database that's reset every night) and the cleanup: TTLs, scale-to-zero after hours, spot nodes, and a weekly job that deletes orphaned namespaces.</p>
<p>All of this runs on minutes that somebody pays for. Here is a rough calculation. Take 50 engineers, 8 pushes a day each, 20 runner-minutes per push (all jobs together) and 22 working days: that's 176,000 minutes a month. At an illustrative $0.006-0.008 per minute for a small hosted Linux runner, it comes to about $1,000-1,400 a month. Larger runners, Windows and macOS multiply it. Check the current prices, because they change.</p>
<p>These are the ways to lower the bill, in the order I'd try them:</p>
<ul>
<li>Cancel runs that a newer push has replaced (<code>concurrency</code> with <code>cancel-in-progress</code>, see <a href="#/lesson/cicd-github-actions">GitHub Actions</a>).</li>
<li>Affected-only builds and caches. They save minutes, not just time.</li>
<li>Runners of the right size. A 4x larger runner that finishes 4x faster costs about the same and saves engineers' time.</li>
<li>Self-hosted runners with autoscaling on spot instances, for heavy and steady load.</li>
</ul>
<p>Back to that hour with the typo. Caches and affected tests make it a short wait, the quarantine takes the login test out of the way, and the merge queue keeps main green. If you do only one thing this week, measure the p90 and the queue time, because they tell you which of the others to do first. To see the same pipeline on four different platforms, continue to <a href="#/lesson/cicd-platforms-compare">CI platforms compared</a>.</p>`,
          `<p><strong>סביבת preview זמנית</strong> היא deployment אמיתי של PR אחד בדיוק. Reviewers, מעצבים ובדיקות E2E יכולים לפתוח אותה, והיא נעלמת כשה-PR נסגר. עם Argo CD, ה-ApplicationSet יוצר סביבה כזאת לכל PR שיש לו label מסוים. הסתכל על ה-generator, ועל המקומות שבהם מופיעים <code>{{number}}</code> ו-<code>{{head_sha}}</code>:</p>
<pre>apiVersion: argoproj.io/v1alpha1
kind: ApplicationSet
metadata: { name: shop-previews, namespace: argocd }
spec:
  generators:
    - pullRequest:
        github: { owner: my-org, repo: shop, labels: [preview] }
        requeueAfterSeconds: 300
  template:
    metadata: { name: 'shop-pr-{{number}}' }
    spec:
      project: previews
      source:
        repoURL: https://github.com/my-org/shop.git
        targetRevision: '{{head_sha}}'
        path: deploy/chart
        helm: { parameters: [ { name: image.tag, value: '{{head_sha}}' } ] }
      destination: { server: https://kubernetes.default.svc, namespace: 'pr-{{number}}' }
      syncPolicy: { automated: { prune: true }, syncOptions: [CreateNamespace=true] }</pre>
<p>כל PR מקבל namespace משלו ו-image שנבנה מה-commit האחרון שלו. ה-YAML הוא החלק הקל. החלקים הקשים הם ה-data (database עם seed לכל PR, או database משותף של staging שמתאפס כל לילה) והניקוי: TTLs, scale-to-zero אחרי שעות העבודה, spot nodes, ו-job שבועי שמוחק namespaces יתומים.</p>
<p>כל זה רץ על דקות שמישהו משלם עליהן. הנה חישוב גס. קח 50 מהנדסים, 8 pushes ביום לכל אחד, 20 דקות runner לכל push (כל ה-jobs ביחד) ו-22 ימי עבודה: אלה 176,000 דקות בחודש. במחיר להמחשה של $0.006-0.008 לדקה ל-runner לינוקס קטן ומנוהל, זה יוצא בערך $1,000-1,400 בחודש. כשעוברים ל-runners גדולים יותר, ל-Windows או ל-macOS, זה מוכפל. בדוק את המחירון העדכני, כי הוא משתנה.</p>
<p>אלה הדרכים להוריד את החשבון, בסדר שבו הייתי מנסה אותן:</p>
<ul>
<li>לבטל ריצות ש-push חדש יותר החליף (<code>concurrency</code> עם <code>cancel-in-progress</code>, ראה <a href="#/lesson/cicd-github-actions">GitHub Actions</a>).</li>
<li>להשתמש ב-builds של affected בלבד וב-caches. הם חוסכים דקות, לא רק זמן.</li>
<li>לבחור runners בגודל נכון. Runner גדול פי 4 שמסיים פי 4 מהר עולה בערך אותו דבר, וחוסך זמן של מהנדסים.</li>
<li>להריץ runners בניהול עצמי עם autoscaling על spot instances, לעומס כבד וקבוע.</li>
</ul>
<p>ובחזרה לשעה ההיא עם שגיאת הכתיב. ה-caches ובדיקות ה-affected הופכים אותה להמתנה קצרה, ה-quarantine מפנה את בדיקת ה-login מהדרך, וה-merge queue שומר על main ירוק. אם תעשה רק דבר אחד השבוע, מדוד את ה-p90 ואת זמן ההמתנה בתור, כי הם יגידו לך במה להתחיל. כדי לראות את אותו pipeline על ארבע פלטפורמות שונות, המשך <a href="#/lesson/cicd-platforms-compare">להשוואה בין פלטפורמות CI</a>.</p>`
        )
      }
    ],
    diagram: "push ─► [ queue time ] ─► checkout + deps (cache) ─┬─ lint ─────────────┐\n                                                  ├─ unit (affected) ──┤\n                                                  ├─ e2e shard 1..4 ───┼─► PR green (p90 < 10 min)\n                                                  └─ image (layer cache)┘\n                                                                       │\nmerge queue: main + PRs ahead ─► full suite once ─► merge ─► preview env deleted",
    handsOn: [
      { cmd: "gh run list --workflow ci.yml --limit 50 --json databaseId,createdAt,updatedAt,conclusion", what: T("Pull recent run timings as JSON to compute PR-to-green p50/p90 (pipe to jq).", "מושך זמני ריצות אחרונות כ-JSON כדי לחשב p50 ו-p90 של PR עד ירוק (להעביר ל-jq).") },
      { cmd: "docker buildx build --cache-from type=registry,ref=registry.internal/app:buildcache --cache-to type=registry,ref=registry.internal/app:buildcache,mode=max -t app:dev .", what: T("Build with a registry-backed layer cache shared between runners; run twice and compare the 'CACHED' lines.", "בונה עם cache של שכבות ששמור ב-registry ומשותף בין runners; תריץ פעמיים ותשווה את שורות ה-'CACHED'.") },
      { cmd: "npx nx show projects --affected --base=origin/main", what: T("List only the monorepo projects affected by your branch; these are the ones CI needs to test.", "מציג רק את הפרויקטים ב-monorepo שה-branch שלך משפיע עליהם; אותם ה-CI צריך לבדוק.") },
      { cmd: "npx playwright test --shard=1/4 --retries=2", what: T("Run one quarter of the E2E suite with retries; tests that pass only on retry are reported as flaky.", "מריץ רבע מה-suite של E2E עם retries; בדיקות שעוברות רק ב-retry מדווחות כ-flaky.") }
    ],
    mnemonic: T(
      "Measure the p90, cache every input, shard the slow, test the affected, quarantine the flaky, queue the merge.",
      "מודדים את ה-p90, עושים cache לכל קלט, מפצלים את האיטי, בודקים את המושפע, שמים את ה-flaky ב-quarantine, ומכניסים את ה-merge לתור."
    ),
    pitfalls: [
      T("Optimizing a job that is not on the critical path, or test speed when the real problem is runner queue time.", "לייעל job שלא נמצא על ה-critical path, או את מהירות הבדיקות כשהבעיה האמיתית היא זמן ההמתנה ל-runner."),
      T("Cache keys that miss an input (tool version, env var, generated file): builds become fast and wrong, and failures can't be reproduced.", "מפתחות cache שחסר בהם קלט (גרסת כלי, משתנה סביבה, קובץ שנוצר): ה-builds נעשים מהירים ושגויים, ואי אפשר לשחזר כשלים."),
      T("Silent retries that turn every flaky test green. The flake rate climbs until real failures are retried away too.", "Retries שקטים שהופכים כל בדיקה flaky לירוקה. ה-flake rate מטפס עד שגם כשלים אמיתיים נעלמים ב-retry."),
      T("Enabling a GitHub merge queue without adding the merge_group trigger: required checks never run for the queue and nothing merges.", "להפעיל merge queue ב-GitHub בלי להוסיף את הטריגר merge_group: ה-checks הנדרשים אף פעם לא רצים בתור ושום דבר לא נכנס.")
    ],
    interview: [
      {
        q: T("CI p90 is 35 minutes in a monorepo. Walk me through how you'd bring it under 10.", "ה-p90 של ה-CI הוא 35 דקות ב-monorepo. תסביר איך תוריד אותו מתחת ל-10."),
        a: T("Measure: split queue time vs run time and find the critical path. If queue time is big, add autoscaling runners. Then: dependency and Docker layer caches keyed on lockfiles; a remote build cache so unchanged targets are downloaded; affected-only lint/test/build on PRs with a full run in the merge queue and nightly; shard the remaining long suites by recorded timing; move slow, low-signal suites out of the PR path. Track flake rate and quarantine flaky tests so retries don't inflate the tail. Re-measure p90 weekly and watch cache hit rate.", "קודם מודדים: מפרידים בין זמן המתנה לזמן ריצה ומוצאים את ה-critical path. אם זמן ההמתנה גדול, מוסיפים runners עם autoscaling. אחר כך: caches לתלויות ולשכבות Docker עם מפתח לפי lockfiles; remote build cache כך ש-targets שלא השתנו יורדים מה-cache; lint, test ו-build של affected בלבד ב-PRs, עם ריצה מלאה ב-merge queue ובלילה; sharding ל-suites הארוכים שנשארו לפי זמנים שנמדדו; והוצאה של suites איטיים עם מעט ערך מהמסלול של ה-PR. עוקבים אחרי ה-flake rate ושמים בדיקות flaky ב-quarantine כדי ש-retries לא ינפחו את הזנב. מודדים את ה-p90 מחדש כל שבוע ועוקבים אחרי ה-cache hit rate.")
      },
      {
        q: T("Why do teams need a merge queue if every PR must pass CI anyway?", "למה צוותים צריכים merge queue אם כל PR ממילא חייב לעבור CI?"),
        a: T("Because CI tested each PR against an old base. Two PRs can each be green and still break main together (semantic conflicts). Requiring up-to-date branches serializes merges and wastes time. A merge queue tests each PR on top of main plus the PRs ahead of it, can batch several together, and only merges green combinations, so main stays green at high merge rates.", "כי ה-CI בדק כל PR מול base ישן. שני PRs יכולים להיות ירוקים כל אחד לחוד ועדיין לשבור את main ביחד (קונפליקטים סמנטיים). חובת branches מעודכנים הופכת את ה-merges לסדרתיים ומבזבזת זמן. Merge queue בודק כל PR על גבי main ועוד ה-PRs שלפניו, יכול לקבץ כמה ביחד, וממזג רק שילובים ירוקים, כך ש-main נשאר ירוק גם בקצב merges גבוה.")
      }
    ],
    quiz: [
      {
        q: T("Your pipeline takes 12 minutes, 5 of which jobs spend waiting for a runner. What helps most?", "ה-pipeline שלך לוקח 12 דקות, ו-5 מהן ה-jobs מחכים ל-runner. מה יעזור הכי הרבה?"),
        options: [T("Sharding the tests", "Sharding לבדיקות"), T("A bigger dependency cache", "Cache גדול יותר לתלויות"), T("More runner capacity or autoscaling runners", "יותר קיבולת runners או runners עם autoscaling"), T("Test impact analysis", "Test impact analysis")],
        answer: 2,
        explain: T("Queue time is a capacity problem. Sharding would even make it worse by requesting more runners at once.", "זמן המתנה בתור הוא בעיית קיבולת. Sharding אפילו יחמיר את המצב כי הוא מבקש יותר runners בבת אחת.")
      },
      {
        q: T("What must a GitHub Actions workflow include to work with a merge queue?", "מה workflow של GitHub Actions חייב לכלול כדי לעבוד עם merge queue?"),
        options: [T("The merge_group trigger", "הטריגר merge_group"), T("workflow_dispatch", "workflow_dispatch"), T("A schedule trigger", "טריגר schedule"), T("pull_request_target", "pull_request_target")],
        answer: 0,
        explain: T("The queue creates temporary branches and fires merge_group events; required checks must run on them or the queue stalls.", "התור יוצר branches זמניים ומפעיל אירועי merge_group; ה-checks הנדרשים חייבים לרוץ עליהם, אחרת התור נתקע.")
      },
      {
        q: T("What is the correct role of retries for flaky tests?", "מה התפקיד הנכון של retries לבדיקות flaky?"),
        options: [T("Hide flakes so developers aren't disturbed", "להסתיר flakes כדי לא להפריע למפתחים"), T("Replace quarantine", "להחליף את ה-quarantine"), T("Retry until the whole pipeline passes", "לנסות שוב עד שכל ה-pipeline עובר"), T("Keep the build moving while recording the test as flaky for the flake-rate metric and quarantine", "להמשיך את ה-build ובמקביל לרשום את הבדיקה כ-flaky בשביל מטריקת ה-flake rate וה-quarantine")],
        answer: 3,
        explain: T("Retries are a reporting tool. Silent retries let flakiness grow until real failures are masked.", "Retries הם כלי דיווח. Retries שקטים נותנים ל-flakiness לגדול עד שכשלים אמיתיים מוסתרים.")
      },
      {
        q: T("Affected-only test runs on PRs are safe when...", "הרצת בדיקות affected בלבד ב-PRs בטוחה כש..."),
        options: [T("The repo has fewer than 10 packages", "ב-repo יש פחות מ-10 packages"), T("A full run also happens on main or in the merge queue, and global inputs (lockfile, CI config) trigger everything", "ריצה מלאה קורית גם על main או ב-merge queue, וקלטים גלובליים (lockfile, קונפיגורציית CI) מפעילים הכול"), T("Tests are written in one language", "הבדיקות כתובות בשפה אחת"), T("Caching is disabled", "ה-caching כבוי")],
        answer: 1,
        explain: T("The dependency graph can miss implicit dependencies; a full run on the merged code and on global changes is the safety net.", "גרף התלויות יכול לפספס תלויות סמויות; ריצה מלאה על הקוד הממוזג ועל שינויים גלובליים היא רשת הביטחון.")
      }
    ],
    related: ["cicd-github-actions", "pr-integration-testing", "flow-commit-to-prod", "git-large-repos", "dora-metrics", "regression-prevention"]
  });

  // ------------------------------------------------------------------ cicd-platforms-compare
  INFRA.lessons.push({
    id: "cicd-platforms-compare",
    track: "cloud",
    order: 153,
    icon: "🔀",
    level: 2,
    minutes: 17,
    title: T("One Pipeline, Four Platforms: GitHub Actions vs GitLab CI vs Azure Pipelines vs Jenkins", "Pipeline אחד, ארבע פלטפורמות: GitHub Actions מול GitLab CI מול Azure Pipelines מול Jenkins"),
    tldr: T(
      "The same delivery pipeline (test, build image, deploy to staging, manual approval, deploy to prod) looks different in each tool but maps one-to-one: workflow/pipeline, job/stage, runner/agent, environment with approvals, secrets, OIDC to the cloud, reusable templates. Pick by where your code and identity live and who will operate the CI, not by YAML taste.",
      "אותו pipeline של delivery (בדיקות, build ל-image, deploy ל-staging, אישור ידני, deploy ל-prod) נראה אחרת בכל כלי, אבל ממופה אחד לאחד: workflow או pipeline, job או stage, runner או agent, environment עם אישורים, secrets, OIDC לענן ו-templates לשימוש חוזר. בוחרים לפי איפה הקוד והזהויות שלך חיים ומי יתפעל את ה-CI, לא לפי טעם ב-YAML."
    ),
    intro: T(
      `<p>You join a new team. At your last job every pipeline was a GitHub Actions workflow and you knew it well. Here the main product is built by a Jenkinsfile, a second team uses Azure Pipelines, and in your first week somebody asks you to add a manual approval before production. You open the files and recognize almost nothing.</p>
<p>The good news is that you know more than you think. All of these tools do the same things and give them different names. A person who understands the pipeline once needs only a dictionary for the rest.</p>
<p>In this lesson we'll write one pipeline four times, on GitHub Actions, GitLab CI, Azure Pipelines and Jenkins. By the end you'll be able to find your way in any of them, put an approval where it really protects something, and say which platform fits which team.</p>`,
      `<p>אתה מצטרף לצוות חדש. בעבודה הקודמת כל pipeline היה workflow של GitHub Actions, והכרת את זה היטב. כאן המוצר הראשי נבנה עם Jenkinsfile, צוות אחר משתמש ב-Azure Pipelines, ובשבוע הראשון מבקשים ממך להוסיף אישור ידני לפני פרודקשן. אתה פותח את הקבצים ולא מזהה כמעט כלום.</p>
<p>החדשות הטובות: אתה יודע יותר ממה שנדמה לך. כל הכלים האלה עושים את אותם דברים ונותנים להם שמות אחרים. מי שהבין את ה-pipeline פעם אחת צריך רק מילון בשביל השאר.</p>
<p>בשיעור הזה נכתוב pipeline אחד ארבע פעמים: ב-GitHub Actions, ב-GitLab CI, ב-Azure Pipelines וב-Jenkins. בסוף תוכל להתמצא בכל אחד מהם, לשים אישור במקום שבו הוא באמת מגן על משהו, ולהגיד איזו פלטפורמה מתאימה לאיזה צוות.</p>`
    ),
    analogy: T(
      "Four kitchens cooking the same recipe. The steps are identical (prep, cook, taste, plate, serve), but one kitchen is a rented, fully equipped one where you only bring ingredients (GitHub Actions), one is a full restaurant that also grows its own vegetables (GitLab), one belongs to a big hotel chain with strict sign-offs at each station (Azure Pipelines), and one is your own kitchen that you built and must also clean, repair and secure (Jenkins). Learn the recipe once; then learn each kitchen's names for the same tools.",
      "ארבעה מטבחים שמבשלים את אותו מתכון. השלבים זהים (הכנה, בישול, טעימה, הגשה לצלחת, הגשה לשולחן), אבל מטבח אחד שכור ומאובזר ואתה רק מביא חומרי גלם (GitHub Actions), אחד הוא מסעדה מלאה שגם מגדלת את הירקות שלה (GitLab), אחד שייך לרשת מלונות גדולה עם חתימות מחמירות בכל עמדה (Azure Pipelines), ואחד הוא המטבח שבנית בעצמך וגם צריך לנקות, לתקן ולאבטח (Jenkins). לומדים את המתכון פעם אחת, ואחר כך את השמות שכל מטבח נותן לאותם כלים."
    ),
    sections: [
      {
        h: T("One pipeline, and a dictionary for four tools", "Pipeline אחד, ומילון לארבעה כלים"),
        body: T(
          `<p>First, the pipeline itself. On every pull request it runs the tests. On <code>main</code> it also builds an image, tags it with the commit SHA and pushes it, deploys it to staging, waits for a person to approve, and then deploys the <em>same image</em> to production. The word "same" matters: if you rebuild for production, you ship something that nobody tested.</p>
<p>Here is the dictionary. Find the column of the tool you already know, and read each row from there to the others:</p>
<table>
<tr><th>Concept</th><th>GitHub Actions</th><th>GitLab CI</th><th>Azure Pipelines</th><th>Jenkins</th></tr>
<tr><td>File</td><td><code>.github/workflows/*.yml</code> (many)</td><td><code>.gitlab-ci.yml</code> (+ <code>include</code>)</td><td><code>azure-pipelines.yml</code></td><td><code>Jenkinsfile</code> (Groovy DSL)</td></tr>
<tr><td>Structure</td><td>workflow → jobs → steps</td><td>pipeline → stages → jobs → script</td><td>pipeline → stages → jobs → steps</td><td>pipeline → stages → steps</td></tr>
<tr><td>Ordering</td><td><code>needs</code></td><td>stage order, or <code>needs</code> (DAG)</td><td><code>dependsOn</code></td><td>stage order, <code>parallel</code></td></tr>
<tr><td>Conditions</td><td><code>if:</code> expressions</td><td><code>rules:</code></td><td><code>condition:</code></td><td><code>when { }</code></td></tr>
<tr><td>Compute</td><td>GitHub-hosted or self-hosted runners, ARC on Kubernetes</td><td>SaaS or self-managed runners (Docker, Kubernetes executors)</td><td>Microsoft-hosted or self-hosted agents, scale-set agents, Managed DevOps Pools</td><td>Controller + agents (static, cloud, Kubernetes pods)</td></tr>
<tr><td>Environments & approvals</td><td>Environments with required reviewers, wait timers, branch rules</td><td>Environments; protected environments and deployment approvals (paid tiers); <code>when: manual</code></td><td>Environments with approvals and checks (business hours, Azure Monitor, REST)</td><td><code>input</code> step / directive</td></tr>
<tr><td>Secrets</td><td>Repo/org/environment secrets</td><td>CI/CD variables (masked, protected), external secrets integrations</td><td>Variable groups, Key Vault link, secure files</td><td>Credentials store + <code>withCredentials</code></td></tr>
<tr><td>OIDC to clouds</td><td><code>id-token: write</code></td><td><code>id_tokens:</code></td><td>Workload identity federation service connections</td><td>Plugins, or cloud identity on agent pods</td></tr>
<tr><td>Reuse</td><td>Reusable workflows, composite actions</td><td><code>include</code>, <code>extends</code>, CI/CD components + catalog</td><td>Templates (stage/job/step/variables), <code>extends</code> templates</td><td>Shared Libraries</td></tr>
</table>
<p>Most rows are only a change of name. Two of them hide a real difference. In "Compute", Jenkins is the only one where you always run the central server yourself. In "Environments & approvals", the approval lives in a different place in each tool, and we'll look for it in every example.</p>
<p>Let's start with the one many readers already know. (For one pipeline from end to end see <a href="#/lesson/cicd-aws-eks-pipeline">the AWS and EKS pipeline</a>, and for the hosting side <a href="#/lesson/git-hosting-compare">Git hosting compared</a>.)</p>`,
          `<p>קודם כול, ה-pipeline עצמו. בכל pull request הוא מריץ את הבדיקות. על <code>main</code> הוא גם בונה image, נותן לו tag לפי ה-SHA של ה-commit ודוחף אותו, עושה deploy ל-staging, מחכה שאדם יאשר, ואז עושה deploy של <em>אותו image</em> לפרודקשן. המילה "אותו" חשובה: אם בונים מחדש בשביל פרודקשן, שולחים משהו שאף אחד לא בדק.</p>
<p>הנה המילון. מצא את העמודה של הכלי שאתה כבר מכיר, וקרא כל שורה ממנה אל האחרות:</p>
<table>
<tr><th>מושג</th><th>GitHub Actions</th><th>GitLab CI</th><th>Azure Pipelines</th><th>Jenkins</th></tr>
<tr><td>קובץ</td><td><code>.github/workflows/*.yml</code> (הרבה)</td><td><code>.gitlab-ci.yml</code> (ועוד <code>include</code>)</td><td><code>azure-pipelines.yml</code></td><td><code>Jenkinsfile</code> (Groovy DSL)</td></tr>
<tr><td>מבנה</td><td>workflow → jobs → steps</td><td>pipeline → stages → jobs → script</td><td>pipeline → stages → jobs → steps</td><td>pipeline → stages → steps</td></tr>
<tr><td>סדר</td><td><code>needs</code></td><td>סדר ה-stages, או <code>needs</code> (DAG)</td><td><code>dependsOn</code></td><td>סדר ה-stages, <code>parallel</code></td></tr>
<tr><td>תנאים</td><td>ביטויי <code>if:</code></td><td><code>rules:</code></td><td><code>condition:</code></td><td><code>when { }</code></td></tr>
<tr><td>Compute</td><td>Runners של GitHub או בניהול עצמי, ARC על Kubernetes</td><td>Runners של SaaS או בניהול עצמי (executors של Docker ו-Kubernetes)</td><td>Agents של Microsoft או בניהול עצמי, scale-set agents, Managed DevOps Pools</td><td>Controller ו-agents (קבועים, בענן, Pod-ים ב-Kubernetes)</td></tr>
<tr><td>Environments ואישורים</td><td>Environments עם required reviewers, wait timers וחוקי branch</td><td>Environments; protected environments ו-deployment approvals (בתוכניות בתשלום); <code>when: manual</code></td><td>Environments עם approvals ו-checks (שעות עבודה, Azure Monitor, REST)</td><td>ה-step או ה-directive של <code>input</code></td></tr>
<tr><td>Secrets</td><td>Secrets ברמת repo, org או environment</td><td>CI/CD variables (masked, protected), אינטגרציות ל-secrets חיצוניים</td><td>Variable groups, קישור ל-Key Vault, secure files</td><td>Credentials store ו-<code>withCredentials</code></td></tr>
<tr><td>OIDC לענן</td><td><code>id-token: write</code></td><td><code>id_tokens:</code></td><td>Service connections עם workload identity federation</td><td>Plugins, או זהות ענן על ה-Pod-ים של ה-agents</td></tr>
<tr><td>שימוש חוזר</td><td>Reusable workflows, composite actions</td><td><code>include</code>, <code>extends</code>, CI/CD components וה-catalog</td><td>Templates (stage/job/step/variables), templates של <code>extends</code></td><td>Shared Libraries</td></tr>
</table>
<p>רוב השורות הן רק החלפת שם. בשתיים מהן מסתתר הבדל אמיתי. בשורת ה-Compute, רק ב-Jenkins אתה תמיד מריץ את השרת המרכזי בעצמך. ובשורת ה-Environments והאישורים, האישור נמצא במקום אחר בכל כלי, ונחפש אותו בכל דוגמה.</p>
<p>נתחיל בכלי שהרבה קוראים כבר מכירים. (ל-pipeline אחד מקצה לקצה ראה <a href="#/lesson/cicd-aws-eks-pipeline">את ה-pipeline של AWS ו-EKS</a>, ולצד של ה-hosting ראה <a href="#/lesson/git-hosting-compare">את ההשוואה בין שירותי Git</a>.)</p>`
        )
      },
      {
        h: T("GitHub Actions: the approval that isn't in the file", "GitHub Actions: האישור שלא נמצא בקובץ"),
        body: T(
          `<p>The file has four jobs, and <code>needs</code> connects them into a chain. As you read, look for the line that makes production wait for a person:</p>
<pre># .github/workflows/deliver.yml
name: deliver
on:
  push: { branches: [main] }
  pull_request:
permissions: { contents: read, id-token: write }    # id-token: OIDC to AWS, no stored keys
env:
  IMAGE: 111122223333.dkr.ecr.eu-west-1.amazonaws.com/shop-api
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7                    # pin to a commit SHA in real repos
      - uses: actions/setup-node@v7
        with: { node-version: 22, cache: npm }
      - run: npm ci &amp;&amp; npm test

  build-image:
    needs: test
    if: github.ref == 'refs/heads/main'
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
      - uses: aws-actions/configure-aws-credentials@v4
        with: { role-to-assume: "arn:aws:iam::111122223333:role/gha-ecr-push", aws-region: eu-west-1 }
      - uses: aws-actions/amazon-ecr-login@v2
      - uses: docker/build-push-action@v7
        with: { push: true, tags: "\${{ env.IMAGE }}:\${{ github.sha }}" }

  deploy-staging:
    needs: build-image
    runs-on: ubuntu-latest
    environment: staging
    steps:
      - uses: actions/checkout@v7
      - uses: aws-actions/configure-aws-credentials@v4
        with: { role-to-assume: "arn:aws:iam::111122223333:role/gha-deploy-staging", aws-region: eu-west-1 }
      - run: aws eks update-kubeconfig --name shop-staging
      - run: helm upgrade --install api ./chart -n shop --set image.tag=\${{ github.sha }} --wait

  deploy-prod:
    needs: deploy-staging
    runs-on: ubuntu-latest
    environment: production        # required reviewers on this environment = the approval gate
    steps:
      - uses: actions/checkout@v7
      - uses: aws-actions/configure-aws-credentials@v4
        with: { role-to-assume: "arn:aws:iam::111122223333:role/gha-deploy-prod", aws-region: eu-west-1 }
      - run: aws eks update-kubeconfig --name shop-prod
      - run: helm upgrade --install api ./chart -n shop --set image.tag=\${{ github.sha }} --wait</pre>
<p>You probably stopped at <code>environment: production</code>, and that's as close as the file gets. The approval itself is the <strong>required reviewers</strong> rule on that environment, in Settings → Environments. The job names the environment, GitHub sees the rule, and the job waits. For private repositories, some of these protection rules depend on your plan.</p>
<p>The other thing to notice is what's missing: there are no AWS keys. <code>id-token: write</code> lets a job ask GitHub for a short-lived signed token (OIDC), and AWS exchanges it for a role. The role should be picky about whom it trusts. For production, accept only tokens whose <code>sub</code> field is <code>repo:my-org/shop:environment:production</code>, so no other workflow can use the role. In repositories created, renamed or transferred after 15 July 2026, <code>sub</code> also contains numeric IDs: <code>repo:my-org@123456/shop@456789:environment:production</code>. More hardening is in <a href="#/lesson/cicd-github-actions">the GitHub Actions lesson</a>.</p>
<p>Now the same pipeline in GitLab. Where did the approval go?</p>`,
          `<p>בקובץ יש ארבעה jobs, ו-<code>needs</code> מחבר אותם לשרשרת. בזמן הקריאה, חפש את השורה שגורמת לפרודקשן לחכות לאדם:</p>
<pre># .github/workflows/deliver.yml
name: deliver
on:
  push: { branches: [main] }
  pull_request:
permissions: { contents: read, id-token: write }    # id-token: OIDC to AWS, no stored keys
env:
  IMAGE: 111122223333.dkr.ecr.eu-west-1.amazonaws.com/shop-api
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7                    # pin to a commit SHA in real repos
      - uses: actions/setup-node@v7
        with: { node-version: 22, cache: npm }
      - run: npm ci &amp;&amp; npm test

  build-image:
    needs: test
    if: github.ref == 'refs/heads/main'
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
      - uses: aws-actions/configure-aws-credentials@v4
        with: { role-to-assume: "arn:aws:iam::111122223333:role/gha-ecr-push", aws-region: eu-west-1 }
      - uses: aws-actions/amazon-ecr-login@v2
      - uses: docker/build-push-action@v7
        with: { push: true, tags: "\${{ env.IMAGE }}:\${{ github.sha }}" }

  deploy-staging:
    needs: build-image
    runs-on: ubuntu-latest
    environment: staging
    steps:
      - uses: actions/checkout@v7
      - uses: aws-actions/configure-aws-credentials@v4
        with: { role-to-assume: "arn:aws:iam::111122223333:role/gha-deploy-staging", aws-region: eu-west-1 }
      - run: aws eks update-kubeconfig --name shop-staging
      - run: helm upgrade --install api ./chart -n shop --set image.tag=\${{ github.sha }} --wait

  deploy-prod:
    needs: deploy-staging
    runs-on: ubuntu-latest
    environment: production        # required reviewers on this environment = the approval gate
    steps:
      - uses: actions/checkout@v7
      - uses: aws-actions/configure-aws-credentials@v4
        with: { role-to-assume: "arn:aws:iam::111122223333:role/gha-deploy-prod", aws-region: eu-west-1 }
      - run: aws eks update-kubeconfig --name shop-prod
      - run: helm upgrade --install api ./chart -n shop --set image.tag=\${{ github.sha }} --wait</pre>
<p>כנראה עצרת ב-<code>environment: production</code>, וזה הכי קרוב שהקובץ מגיע. האישור עצמו הוא חוק ה-<strong>required reviewers</strong> על ה-environment הזה, בהגדרות ה-repository תחת Environments. ה-job נוקב בשם ה-environment, מערכת GitHub רואה את החוק, וה-job מחכה. ב-repositories פרטיים, חלק מחוקי ההגנה האלה תלויים בתוכנית שלך.</p>
<p>הדבר השני ששווה לשים לב אליו הוא מה שחסר: אין כאן מפתחות של AWS. ההרשאה <code>id-token: write</code> מאפשרת ל-job לבקש מ-GitHub token חתום וקצר מועד (OIDC), ו-AWS מחליפה אותו ב-role. ה-role צריך להיות בררן במי שהוא סומך עליו. לפרודקשן, קבל רק tokens שהשדה <code>sub</code> שלהם הוא <code>repo:my-org/shop:environment:production</code>, כך ששום workflow אחר לא יוכל להשתמש ב-role. ב-repositories שנוצרו, שינו שם או הועברו אחרי 15 ביולי 2026, השדה <code>sub</code> כולל גם מזהים מספריים: <code>repo:my-org@123456/shop@456789:environment:production</code>. עוד על הקשחה <a href="#/lesson/cicd-github-actions">בשיעור על GitHub Actions</a>.</p>
<p>עכשיו אותו pipeline ב-GitLab. לאן נעלם האישור?</p>`
        )
      },
      {
        h: T("GitLab CI: a button is not an approval", "GitLab CI: כפתור הוא לא אישור"),
        body: T(
          `<p>GitLab runs the jobs by <code>stages</code>, in the order of the list. Two parts are worth a look before you read: the <code>include</code> at the top, which brings the test job from another project, and <code>.deploy</code>, a hidden template (its name starts with a dot) that both deploy jobs extend:</p>
<pre># .gitlab-ci.yml
include:
  - component: $CI_SERVER_FQDN/platform/ci-components/node-test@2.1.0   # versioned, from the CI/CD catalog
    inputs: { node_version: "22", stage: test }

stages: [test, build, staging, production]

variables:
  IMAGE: $CI_REGISTRY_IMAGE/api:$CI_COMMIT_SHA

build-image:
  stage: build
  image: docker:27
  services: [docker:27-dind]
  rules: [{ if: $CI_COMMIT_BRANCH == $CI_DEFAULT_BRANCH }]
  script:
    - echo "$CI_REGISTRY_PASSWORD" | docker login -u "$CI_REGISTRY_USER" --password-stdin "$CI_REGISTRY"
    - docker build -t "$IMAGE" . &amp;&amp; docker push "$IMAGE"

.deploy:
  image: registry.internal/tools/aws-helm:1.4
  id_tokens:
    AWS_ID_TOKEN: { aud: sts.amazonaws.com }       # OIDC token, exchanged for an AWS role
  script:
    - echo "$AWS_ID_TOKEN" &gt; /tmp/web-identity-token
    - export AWS_WEB_IDENTITY_TOKEN_FILE=/tmp/web-identity-token AWS_ROLE_ARN="$DEPLOY_ROLE_ARN"
    - aws eks update-kubeconfig --name "$CLUSTER"
    - helm upgrade --install api ./chart -n shop --set image.tag="$CI_COMMIT_SHA" --wait

deploy-staging:
  extends: .deploy
  stage: staging
  environment: { name: staging, url: https://staging.shop.internal }
  variables: { CLUSTER: shop-staging, DEPLOY_ROLE_ARN: "arn:aws:iam::111122223333:role/gl-deploy-staging" }
  rules: [{ if: $CI_COMMIT_BRANCH == $CI_DEFAULT_BRANCH }]

deploy-production:
  extends: .deploy
  stage: production
  environment: { name: production, url: https://shop.internal }
  variables: { CLUSTER: shop-prod, DEPLOY_ROLE_ARN: "arn:aws:iam::111122223333:role/gl-deploy-prod" }
  rules:
    - if: $CI_COMMIT_BRANCH == $CI_DEFAULT_BRANCH
      when: manual            # a "play" button; inside rules it blocks the pipeline until run</pre>
<p>The production job has <code>when: manual</code>, so the pipeline stops and shows a "play" button. It looks like an approval, but anybody with Developer access can press it. For a real gate, make <code>production</code> a <strong>protected environment</strong>, which decides who may deploy, and add <strong>deployment approvals</strong>, which decide who must approve. Both are features of the paid tiers.</p>
<p>The <code>include</code> line uses a <strong>CI/CD component</strong>: a building block with a version and inputs, published in GitLab's CI/CD Catalog. Teams used to copy the same YAML from project to project. A component can be pinned and upgraded like a library.</p>
<p>The AWS part should look familiar. <code>id_tokens</code> is GitLab's name for the same OIDC idea, so again no key is stored.</p>
<p>Next, a platform that treats the environment as a first-class object with its own list of checks.</p>`,
          `<p>ב-GitLab ה-jobs רצים לפי <code>stages</code>, בסדר של הרשימה. שני חלקים שווים מבט לפני הקריאה: ה-<code>include</code> למעלה, שמביא את job הבדיקות מפרויקט אחר, ו-<code>.deploy</code>, תבנית נסתרת (השם שלה מתחיל בנקודה) ששני ה-jobs של ה-deploy מרחיבים:</p>
<pre># .gitlab-ci.yml
include:
  - component: $CI_SERVER_FQDN/platform/ci-components/node-test@2.1.0   # versioned, from the CI/CD catalog
    inputs: { node_version: "22", stage: test }

stages: [test, build, staging, production]

variables:
  IMAGE: $CI_REGISTRY_IMAGE/api:$CI_COMMIT_SHA

build-image:
  stage: build
  image: docker:27
  services: [docker:27-dind]
  rules: [{ if: $CI_COMMIT_BRANCH == $CI_DEFAULT_BRANCH }]
  script:
    - echo "$CI_REGISTRY_PASSWORD" | docker login -u "$CI_REGISTRY_USER" --password-stdin "$CI_REGISTRY"
    - docker build -t "$IMAGE" . &amp;&amp; docker push "$IMAGE"

.deploy:
  image: registry.internal/tools/aws-helm:1.4
  id_tokens:
    AWS_ID_TOKEN: { aud: sts.amazonaws.com }       # OIDC token, exchanged for an AWS role
  script:
    - echo "$AWS_ID_TOKEN" &gt; /tmp/web-identity-token
    - export AWS_WEB_IDENTITY_TOKEN_FILE=/tmp/web-identity-token AWS_ROLE_ARN="$DEPLOY_ROLE_ARN"
    - aws eks update-kubeconfig --name "$CLUSTER"
    - helm upgrade --install api ./chart -n shop --set image.tag="$CI_COMMIT_SHA" --wait

deploy-staging:
  extends: .deploy
  stage: staging
  environment: { name: staging, url: https://staging.shop.internal }
  variables: { CLUSTER: shop-staging, DEPLOY_ROLE_ARN: "arn:aws:iam::111122223333:role/gl-deploy-staging" }
  rules: [{ if: $CI_COMMIT_BRANCH == $CI_DEFAULT_BRANCH }]

deploy-production:
  extends: .deploy
  stage: production
  environment: { name: production, url: https://shop.internal }
  variables: { CLUSTER: shop-prod, DEPLOY_ROLE_ARN: "arn:aws:iam::111122223333:role/gl-deploy-prod" }
  rules:
    - if: $CI_COMMIT_BRANCH == $CI_DEFAULT_BRANCH
      when: manual            # a "play" button; inside rules it blocks the pipeline until run</pre>
<p>ל-job של פרודקשן יש <code>when: manual</code>, ולכן ה-pipeline נעצר ומציג כפתור "play". זה נראה כמו אישור, אבל כל מי שיש לו הרשאת Developer יכול ללחוץ עליו. בשביל שער אמיתי, הפוך את <code>production</code> ל-<strong>protected environment</strong>, שקובע מי מורשה לעשות deploy, והוסף <strong>deployment approvals</strong>, שקובעים מי חייב לאשר. שתי היכולות נמצאות בתוכניות בתשלום.</p>
<p>שורת ה-<code>include</code> משתמשת ב-<strong>CI/CD component</strong>: אבן בניין עם גרסה ו-inputs, שמפורסמת ב-CI/CD Catalog של GitLab. פעם צוותים העתיקו את אותו YAML מפרויקט לפרויקט. Component אפשר לנעול לגרסה ולשדרג כמו ספרייה.</p>
<p>החלק של AWS אמור להיראות מוכר. <code>id_tokens</code> הוא השם של GitLab לאותו רעיון של OIDC, אז גם כאן לא שומרים שום מפתח.</p>
<p>הפלטפורמה הבאה מתייחסת ל-environment כאובייקט בפני עצמו, עם רשימת בדיקות משלו.</p>`
        )
      },
      {
        h: T("Azure Pipelines: checks that belong to the environment", "Azure Pipelines: בדיקות ששייכות ל-environment"),
        body: T(
          `<p>This is the longest file of the four, but the structure is the one you know: stages that depend on each other. Look for two things: jobs that say <code>deployment</code> instead of <code>job</code>, and the line <code>checkout: self</code> inside them:</p>
<pre># azure-pipelines.yml
trigger: { branches: { include: [main] } }
pr: { branches: { include: [main] } }
pool: { vmImage: ubuntu-latest }

stages:
- stage: Test
  jobs:
  - job: unit
    steps:
    - task: NodeTool@0
      inputs: { versionSpec: '22.x' }
    - script: npm ci &amp;&amp; npm test
    - task: PublishTestResults@2
      inputs: { testResultsFiles: 'junit.xml' }

- stage: Build
  dependsOn: Test
  condition: and(succeeded(), eq(variables['Build.SourceBranch'], 'refs/heads/main'))
  jobs:
  - job: image
    steps:
    - task: Docker@2
      inputs:
        command: buildAndPush
        containerRegistry: acr-shop               # service connection to ACR
        repository: shop/api
        tags: $(Build.SourceVersion)

- stage: Staging
  dependsOn: Build
  jobs:
  - deployment: deploy
    environment: shop-staging
    strategy:
      runOnce:
        deploy:
          steps:
          - checkout: self                        # deployment jobs skip checkout by default
          - task: AzureCLI@2
            inputs:
              azureSubscription: aks-staging-wif  # workload identity federation, no secret
              scriptType: bash
              scriptLocation: inlineScript
              inlineScript: |
                az aks get-credentials -g rg-shop-stg -n aks-shop-stg
                helm upgrade --install api ./chart -n shop --set image.tag=$(Build.SourceVersion) --wait

- stage: Production
  dependsOn: Staging
  jobs:
  - deployment: deploy
    environment: shop-production                  # approvals and checks are configured on this environment
    strategy:
      runOnce:
        deploy:
          steps:
          - checkout: self
          - task: AzureCLI@2
            inputs:
              azureSubscription: aks-prod-wif
              scriptType: bash
              scriptLocation: inlineScript
              inlineScript: |
                az aks get-credentials -g rg-shop-prd -n aks-shop-prd
                helm upgrade --install api ./chart -n shop --set image.tag=$(Build.SourceVersion) --wait</pre>
<p>A <code>deployment</code> job is tied to an environment and records the deployment history there. It also doesn't check out your repository by default. Forget <code>checkout: self</code>, and Helm complains that the chart is missing.</p>
<p>As in GitHub, the approval isn't in the YAML. On the <code>shop-production</code> <strong>environment</strong> you add <strong>approvals and checks</strong>: named approvers, business hours, a query for Azure Monitor alerts, a call to a REST API or a function. When the stage reaches the environment, it pauses until every check passes.</p>
<p>Shared logic goes into <strong>templates</strong> in a central repository (<code>resources.repositories</code>, and then <code>- template: deploy.yml@templates</code>). One of the checks is called "required template". With it, only a pipeline that <code>extends</code> your approved template can deploy to production, so a team can't skip the scanning steps by writing its own file.</p>
<p>In all three platforms so far, somebody else ran the central server. In the last one it's yours.</p>`,
          `<p>זה הקובץ הארוך מבין הארבעה, אבל המבנה הוא זה שאתה מכיר: stages שתלויים זה בזה. חפש שני דברים: jobs שכתוב בהם <code>deployment</code> במקום <code>job</code>, והשורה <code>checkout: self</code> בתוכם:</p>
<pre># azure-pipelines.yml
trigger: { branches: { include: [main] } }
pr: { branches: { include: [main] } }
pool: { vmImage: ubuntu-latest }

stages:
- stage: Test
  jobs:
  - job: unit
    steps:
    - task: NodeTool@0
      inputs: { versionSpec: '22.x' }
    - script: npm ci &amp;&amp; npm test
    - task: PublishTestResults@2
      inputs: { testResultsFiles: 'junit.xml' }

- stage: Build
  dependsOn: Test
  condition: and(succeeded(), eq(variables['Build.SourceBranch'], 'refs/heads/main'))
  jobs:
  - job: image
    steps:
    - task: Docker@2
      inputs:
        command: buildAndPush
        containerRegistry: acr-shop               # service connection to ACR
        repository: shop/api
        tags: $(Build.SourceVersion)

- stage: Staging
  dependsOn: Build
  jobs:
  - deployment: deploy
    environment: shop-staging
    strategy:
      runOnce:
        deploy:
          steps:
          - checkout: self                        # deployment jobs skip checkout by default
          - task: AzureCLI@2
            inputs:
              azureSubscription: aks-staging-wif  # workload identity federation, no secret
              scriptType: bash
              scriptLocation: inlineScript
              inlineScript: |
                az aks get-credentials -g rg-shop-stg -n aks-shop-stg
                helm upgrade --install api ./chart -n shop --set image.tag=$(Build.SourceVersion) --wait

- stage: Production
  dependsOn: Staging
  jobs:
  - deployment: deploy
    environment: shop-production                  # approvals and checks are configured on this environment
    strategy:
      runOnce:
        deploy:
          steps:
          - checkout: self
          - task: AzureCLI@2
            inputs:
              azureSubscription: aks-prod-wif
              scriptType: bash
              scriptLocation: inlineScript
              inlineScript: |
                az aks get-credentials -g rg-shop-prd -n aks-shop-prd
                helm upgrade --install api ./chart -n shop --set image.tag=$(Build.SourceVersion) --wait</pre>
<p>ה-job מסוג <code>deployment</code> קשור ל-environment, ורושם שם את היסטוריית ה-deployments. הוא גם לא עושה checkout ל-repository שלך כברירת מחדל. אם תשכח את <code>checkout: self</code>, ה-Helm יתלונן שה-chart חסר.</p>
<p>כמו ב-GitHub, האישור לא נמצא ב-YAML. על ה-<strong>environment</strong> בשם <code>shop-production</code> מוסיפים <strong>approvals and checks</strong>: מאשרים לפי שם, שעות עבודה, בדיקת התראות ב-Azure Monitor, קריאה ל-REST API או לפונקציה. כשה-stage מגיע ל-environment, הוא נעצר עד שכל הבדיקות עוברות.</p>
<p>לוגיקה משותפת שמים ב-<strong>templates</strong> ב-repository מרכזי (<code>resources.repositories</code>, ואחר כך <code>- template: deploy.yml@templates</code>). אחת הבדיקות נקראת "required template". איתה, רק pipeline שעושה <code>extends</code> ל-template המאושר שלך יכול לעשות deploy לפרודקשן, ולכן צוות לא יכול לדלג על שלבי הסריקה בכך שיכתוב קובץ משלו.</p>
<p>בשלוש הפלטפורמות עד כה מישהו אחר הפעיל בדרך כלל את השרת המרכזי. באחרונה הוא שלך.</p>`
        )
      },
      {
        h: T("Jenkins: your own server, your own rules", "Jenkins: שרת משלך וכללים משלך"),
        body: T(
          `<p>A Jenkinsfile is written in a language based on Groovy, not in YAML, and this time the approval is in the file. Find the <code>input</code> line, and then look at the first line inside <code>pipeline</code>, because the two are connected:</p>
<pre>// Jenkinsfile
pipeline {
  agent none                                   // allocate pods per stage, not while waiting for approval
  options {
    timeout(time: 45, unit: 'MINUTES')
    disableConcurrentBuilds()
    buildDiscarder(logRotator(numToKeepStr: '50'))
  }
  stages {
    stage('Test') {
      agent { kubernetes { yamlFile 'ci/pod.yaml'; defaultContainer 'node' } }
      steps { sh 'npm ci &amp;&amp; npm test' }
      post { always { junit 'junit.xml' } }
    }
    stage('Build image') {
      when { branch 'main' }
      agent { kubernetes { yamlFile 'ci/pod.yaml' } }
      steps {
        container('buildkit') {                // moby/buildkit:rootless, no Docker daemon needed
          sh 'buildctl-daemonless.sh build --frontend dockerfile.v0 --local context=. --local dockerfile=. --output type=image,name=registry.internal/shop/api:$GIT_COMMIT,push=true'
        }
      }
    }
    stage('Deploy staging') {
      when { branch 'main' }
      agent { kubernetes { yamlFile 'ci/pod.yaml'; defaultContainer 'helm' } }
      steps {
        withCredentials([file(credentialsId: 'kubeconfig-staging', variable: 'KUBECONFIG')]) {
          sh 'helm upgrade --install api ./chart -n shop --set image.tag=$GIT_COMMIT --wait'
        }
      }
    }
    stage('Deploy production') {
      when {
        branch 'main'
        beforeInput true                       // evaluate the branch before asking anyone
      }
      input { message 'Deploy to production?'; ok 'Deploy'; submitter 'release-managers' }
      agent { kubernetes { yamlFile 'ci/pod.yaml'; defaultContainer 'helm' } }
      steps {
        withCredentials([file(credentialsId: 'kubeconfig-prod', variable: 'KUBECONFIG')]) {
          sh 'helm upgrade --install api ./chart -n shop --set image.tag=$GIT_COMMIT --wait'
        }
      }
    }
  }
}</pre>
<p>The connection is <strong><code>agent none</code></strong>. Each stage asks for its own agent, and the <code>input</code> of a stage runs before that agent is allocated. If you declared one agent for the whole pipeline, it would sit and hold an executor or a Kubernetes pod for as long as the approver is at lunch.</p>
<p>The quotes matter too. In <code>sh '...'</code> with single quotes, the <em>shell</em> expands <code>$GIT_COMMIT</code>. With double quotes Groovy does it first, and when the value is a secret it can leak into the logs. Jenkins shows a warning about this.</p>
<p>The kubeconfig credential is a long-lived secret, which the other three examples avoided. Prefer a cloud identity on the agent pods (IRSA or EKS Pod Identity, or workload identity in AKS and GKE), or an OIDC plugin, so that Jenkins stores no cloud keys. For reuse, Jenkins has <strong>Shared Libraries</strong> (<code>@Library('pipeline-lib@v3') _</code>), with versions like any other code.</p>
<p>So the four files do the same job. Then how do you choose?</p>`,
          `<p>Jenkinsfile נכתב בשפה שמבוססת על Groovy, לא ב-YAML, והפעם האישור נמצא בקובץ. מצא את שורת ה-<code>input</code>, ואז הסתכל על השורה הראשונה בתוך <code>pipeline</code>, כי יש ביניהן קשר:</p>
<pre>// Jenkinsfile
pipeline {
  agent none                                   // allocate pods per stage, not while waiting for approval
  options {
    timeout(time: 45, unit: 'MINUTES')
    disableConcurrentBuilds()
    buildDiscarder(logRotator(numToKeepStr: '50'))
  }
  stages {
    stage('Test') {
      agent { kubernetes { yamlFile 'ci/pod.yaml'; defaultContainer 'node' } }
      steps { sh 'npm ci &amp;&amp; npm test' }
      post { always { junit 'junit.xml' } }
    }
    stage('Build image') {
      when { branch 'main' }
      agent { kubernetes { yamlFile 'ci/pod.yaml' } }
      steps {
        container('buildkit') {                // moby/buildkit:rootless, no Docker daemon needed
          sh 'buildctl-daemonless.sh build --frontend dockerfile.v0 --local context=. --local dockerfile=. --output type=image,name=registry.internal/shop/api:$GIT_COMMIT,push=true'
        }
      }
    }
    stage('Deploy staging') {
      when { branch 'main' }
      agent { kubernetes { yamlFile 'ci/pod.yaml'; defaultContainer 'helm' } }
      steps {
        withCredentials([file(credentialsId: 'kubeconfig-staging', variable: 'KUBECONFIG')]) {
          sh 'helm upgrade --install api ./chart -n shop --set image.tag=$GIT_COMMIT --wait'
        }
      }
    }
    stage('Deploy production') {
      when {
        branch 'main'
        beforeInput true                       // evaluate the branch before asking anyone
      }
      input { message 'Deploy to production?'; ok 'Deploy'; submitter 'release-managers' }
      agent { kubernetes { yamlFile 'ci/pod.yaml'; defaultContainer 'helm' } }
      steps {
        withCredentials([file(credentialsId: 'kubeconfig-prod', variable: 'KUBECONFIG')]) {
          sh 'helm upgrade --install api ./chart -n shop --set image.tag=$GIT_COMMIT --wait'
        }
      }
    }
  }
}</pre>
<p>הקשר הוא <strong><code>agent none</code></strong>. כל stage מבקש agent משלו, וה-<code>input</code> של stage רץ לפני שה-agent הזה מוקצה. אם היית מגדיר agent אחד לכל ה-pipeline, הוא היה יושב ומחזיק executor או Pod של Kubernetes כל עוד מי שצריך לאשר נמצא בארוחת צהריים.</p>
<p>גם הגרשיים חשובים. ב-<code>sh '...'</code> עם גרש בודד, ה-<em>shell</em> מרחיב את <code>$GIT_COMMIT</code>. עם גרשיים כפולים Groovy עושה את זה קודם, וכשהערך הוא secret הוא עלול לדלוף ללוגים. Jenkins מציג על זה אזהרה.</p>
<p>ה-credential של ה-kubeconfig הוא secret ארוך טווח, משהו ששלוש הדוגמאות האחרות נמנעו ממנו. עדיף לתת זהות ענן ל-Pod-ים של ה-agents (IRSA או EKS Pod Identity, או workload identity ב-AKS וב-GKE), או להשתמש ב-plugin של OIDC, כך ש-Jenkins לא ישמור מפתחות ענן. לשימוש חוזר יש ב-Jenkins את ה-<strong>Shared Libraries</strong> (<code>@Library('pipeline-lib@v3') _</code>), עם גרסאות כמו כל קוד אחר.</p>
<p>אז ארבעת הקבצים עושים את אותה עבודה. איך בוחרים?</p>`
        )
      },
      {
        h: T("Which one fits your team?", "מה מתאים לצוות שלך?"),
        body: T(
          `<p>You've seen that any of them can run the pipeline, so the YAML isn't a reason to choose. What differs is what each asks of you around it. Read the last column carefully, because it's the part people discover late:</p>
<table>
<tr><th>Choose</th><th>When</th><th>Watch out for</th></tr>
<tr><td><strong>GitHub Actions</strong></td><td>Code is on GitHub; you want zero CI servers to run, the biggest marketplace and first-class OIDC</td><td>Third-party actions are supply-chain risk (pin by SHA); hosted-minute costs at scale; protection-rule availability by plan</td></tr>
<tr><td><strong>GitLab CI</strong></td><td>You want one platform for SCM, CI, registry, security scanning and environments; or self-managed / air-gapped installs</td><td>Approvals and many security features are in paid tiers; one big YAML needs <code>include</code>/components discipline</td></tr>
<tr><td><strong>Azure Pipelines</strong></td><td>Azure DevOps shop (Boards, Repos, Artifacts); rich environment checks; Windows and .NET heavy builds; strong Entra ID integration</td><td>New features increasingly land in GitHub first; check the roadmap before starting greenfield work</td></tr>
<tr><td><strong>Jenkins</strong></td><td>Existing large investment, unusual on-prem hardware or network needs, full control over everything</td><td>You operate it: controller HA, backups, plugin upgrades, frequent security advisories, Groovy sandbox; the hidden cost is people</td></tr>
</table>
<p>Two rules matter more than any table of features. The first is to <strong>put CI next to your code and your identities</strong>. OIDC, required checks, the status on the PR and permissions work most smoothly when the CI and the repository host are the same product.</p>
<p>The second is to <strong>keep the logic portable</strong>. Make each step a script or a Make target (<code>make test</code>, <code>make image</code>, <code>./deploy.sh staging</code>) that the YAML only calls. Then moving to another platform means translating 80 lines of YAML, not rewriting your delivery process. Developers also gain, because they can run the same steps on their laptops.</p>
<blockquote>💡 Real world: a migration between CI platforms usually goes repository by repository, with both systems running in parallel for a while. The old one stays the required check until the new one has been green for a few weeks. GitHub's Actions Importer can translate Azure DevOps, GitLab and Jenkins pipelines as a starting point. Expect to repair secrets, approvals and custom plugins by hand.</blockquote>
<p>And the approval they asked you for in your first week? You now know the question to ask before writing any YAML: which environment does this job deploy to, and who is allowed to approve there? In Azure Pipelines and GitHub it's a setting on the environment, in GitLab it's a protected environment, and in Jenkins it's an <code>input</code> with a list of submitters. Once the pipeline works, <a href="#/lesson/cicd-fast-reliable">fast and reliable CI</a> shows how to make people happy to wait for it.</p>`,
          `<p>ראית שכל אחד מהם יכול להריץ את ה-pipeline, אז ה-YAML הוא לא סיבה לבחור. ההבדל הוא במה שכל אחד דורש ממך מסביב. קרא בעיון את העמודה האחרונה, כי זה החלק שמגלים מאוחר:</p>
<table>
<tr><th>בוחרים</th><th>מתי</th><th>להיזהר מ</th></tr>
<tr><td><strong>GitHub Actions</strong></td><td>הקוד ב-GitHub; רוצים אפס שרתי CI לתפעל, את ה-marketplace הכי גדול ו-OIDC מהשורה הראשונה</td><td>Actions של צד שלישי הן סיכון supply chain (נועלים לפי SHA); עלות דקות מנוהלות בקנה מידה; זמינות חוקי ההגנה לפי תוכנית</td></tr>
<tr><td><strong>GitLab CI</strong></td><td>רוצים פלטפורמה אחת ל-SCM, CI, registry, סריקות אבטחה ו-environments; או התקנה בניהול עצמי או מנותקת מהרשת</td><td>אישורים והרבה יכולות אבטחה נמצאים בתוכניות בתשלום; YAML אחד גדול דורש משמעת של <code>include</code> ו-components</td></tr>
<tr><td><strong>Azure Pipelines</strong></td><td>ארגון שעובד עם Azure DevOps (Boards, Repos, Artifacts); בדיקות עשירות על environments; builds כבדים של Windows ו-.NET; אינטגרציה חזקה עם Entra ID</td><td>פיצ'רים חדשים נוחתים יותר ויותר קודם ב-GitHub; תבדוק את ה-roadmap לפני שמתחילים פרויקט חדש</td></tr>
<tr><td><strong>Jenkins</strong></td><td>השקעה קיימת גדולה, צרכי חומרה או רשת חריגים ב-on-prem, שליטה מלאה בהכול</td><td>אתה מתפעל אותו: HA ל-controller, גיבויים, שדרוגי plugins, הודעות אבטחה תכופות, Groovy sandbox; העלות הנסתרת היא אנשים</td></tr>
</table>
<p>שני כללים חשובים יותר מכל טבלת פיצ'רים. הראשון הוא <strong>לשים את ה-CI ליד הקוד והזהויות</strong>. OIDC, required checks, הסטטוס על ה-PR וההרשאות עובדים הכי חלק כשה-CI ושירות ה-repository הם אותו מוצר.</p>
<p>השני הוא <strong>לשמור את הלוגיקה ניידת</strong>. הפוך כל שלב לסקריפט או ל-target של Make (<code>make test</code>, <code>make image</code>, <code>./deploy.sh staging</code>) שה-YAML רק קורא לו. ככה מעבר לפלטפורמה אחרת הוא תרגום של 80 שורות YAML, ולא כתיבה מחדש של תהליך ה-delivery. גם המפתחים מרוויחים, כי הם יכולים להריץ את אותם שלבים על הלפטופ.</p>
<blockquote>💡 מהשטח: מעבר בין פלטפורמות CI נעשה בדרך כלל repository אחרי repository, כששתי המערכות רצות במקביל תקופה. הישנה נשארת ה-check הנדרש עד שהחדשה ירוקה כמה שבועות. הכלי Actions Importer של GitHub יכול לתרגם pipelines של Azure DevOps, GitLab ו-Jenkins כנקודת התחלה. צפה לתקן ידנית secrets, אישורים ו-plugins מותאמים.</blockquote>
<p>ומה עם האישור שביקשו ממך בשבוע הראשון? עכשיו אתה יודע מה לשאול לפני שכותבים שורת YAML: לאיזה environment ה-job הזה עושה deploy, ומי מורשה לאשר שם? ב-Azure Pipelines וב-GitHub זו הגדרה על ה-environment, ב-GitLab זה protected environment, וב-Jenkins זה <code>input</code> עם רשימה של מאשרים. אחרי שה-pipeline עובד, השיעור על <a href="#/lesson/cicd-fast-reliable">CI מהיר ואמין</a> מראה איך לגרום לאנשים לא לסבול כשהם מחכים לו.</p>`
        )
      }
    ],
    diagram: "            test ──► build image ──► deploy staging ──► [ approval ] ──► deploy prod\nGitHub:     job      job (needs)      job + environment   env reviewers    job + environment\nGitLab:     job      job (stage)      job + environment   protected env /  when: manual\n                                                          approvals\nAzure:      job      stage            deployment job      environment      deployment job\n                                      + environment       approvals/checks\nJenkins:    stage    stage            stage               input            stage",
    handsOn: [
      { cmd: "actionlint .github/workflows/deliver.yml", what: T("Lint a GitHub Actions workflow for syntax errors, bad expressions and shell issues before pushing.", "מריץ lint על workflow של GitHub Actions ומוצא שגיאות תחביר, ביטויים שגויים ובעיות shell לפני ה-push.") },
      { cmd: "glab ci lint .gitlab-ci.yml", what: T("Validate a .gitlab-ci.yml against your GitLab instance (includes and components resolved) with the GitLab CLI.", "מאמת קובץ gitlab-ci.yml מול ה-instance של GitLab (כולל פתרון של includes ו-components) עם ה-CLI של GitLab.") },
      { cmd: "az pipelines run --name shop-deliver --branch main && az pipelines runs list --top 5 -o table", what: T("Queue an Azure Pipelines run from the CLI (azure-devops extension) and list recent runs.", "מפעיל ריצה של Azure Pipelines מה-CLI (עם ה-extension של azure-devops) ומציג ריצות אחרונות.") },
      { cmd: "curl -s -X POST -u \"$JENKINS_USER:$JENKINS_TOKEN\" -F \"jenkinsfile=<Jenkinsfile\" \"$JENKINS_URL/pipeline-model-converter/validate\"", what: T("Validate a declarative Jenkinsfile against your Jenkins controller before committing it.", "מאמת Jenkinsfile הצהרתי מול ה-controller של Jenkins לפני שעושים לו commit.") }
    ],
    mnemonic: T(
      "Same recipe, four kitchens: steps become jobs or stages, the approval lives on the environment (or in input), and the logic lives in your scripts.",
      "אותו מתכון, ארבעה מטבחים: שלבים הופכים ל-jobs או stages, האישור יושב על ה-environment (או ב-input), והלוגיקה יושבת בסקריפטים שלך."
    ),
    pitfalls: [
      T("Thinking `when: manual` in GitLab is an approval. Anyone with deploy rights can press it; use protected environments and deployment approvals.", "לחשוב ש-`when: manual` ב-GitLab הוא אישור. כל מי שיש לו הרשאות deploy יכול ללחוץ; משתמשים ב-protected environments וב-deployment approvals."),
      T("Azure deployment jobs don't check out the repo by default; the Helm chart 'is missing' until you add `checkout: self`.", "Deployment jobs ב-Azure לא עושים checkout ל-repo כברירת מחדל; ה-chart של Helm 'חסר' עד שמוסיפים `checkout: self`."),
      T("A Jenkins input step inside a stage that holds an agent: the pod or executor is blocked for as long as the approval waits.", "Input ב-Jenkins בתוך stage שמחזיק agent: ה-Pod או ה-executor תקועים כל עוד האישור מחכה."),
      T("Rebuilding the image in the prod job instead of promoting the staging artifact by SHA or digest: what you tested is not what you ship.", "לבנות מחדש את ה-image ב-job של prod במקום לקדם את ה-artifact של staging לפי SHA או digest: מה שבדקת זה לא מה שאתה משחרר.")
    ],
    interview: [
      {
        q: T("How would you implement a manual production approval in GitHub Actions, GitLab and Azure Pipelines?", "איך היית מממש אישור ידני לפרודקשן ב-GitHub Actions, ב-GitLab וב-Azure Pipelines?"),
        a: T("In all three the approval belongs to the environment, not the YAML. GitHub: the prod job declares `environment: production`, and the environment has required reviewers (plus branch rules), and the cloud role trusts only that environment's OIDC subject. GitLab: the job targets a protected `production` environment with deployment approvals; `when: manual` alone is just a button. Azure: a deployment job targets the `production` environment, which has approvals and checks (approvers, business hours, monitor gates, required template). Jenkins would use an `input` with a submitter group.", "בשלושתם האישור שייך ל-environment, לא ל-YAML. GitHub: ה-job של prod מצהיר `environment: production`, ול-environment יש required reviewers (וחוקי branch), וה-role בענן סומך רק על ה-subject של OIDC של ה-environment הזה. GitLab: ה-job מכוון ל-environment מוגן בשם `production` עם deployment approvals; `when: manual` לבד הוא רק כפתור. Azure: deployment job מכוון ל-environment בשם `production` שיש עליו approvals ו-checks (מאשרים, שעות עבודה, שערי ניטור, template חובה). ב-Jenkins משתמשים ב-`input` עם קבוצת submitters.")
      },
      {
        q: T("Your company runs Jenkins and is moving code to GitHub. Do you migrate CI too, and how?", "החברה שלך מריצה Jenkins ומעבירה את הקוד ל-GitHub. מעבירים גם את ה-CI, ואיך?"),
        a: T("Usually yes, because operating Jenkins (HA, plugins, security patches) is a real cost and GitHub gives OIDC, environments and PR integration natively. But do it gradually: first pull pipeline logic into scripts so the YAML is thin; translate pipelines repo by repo (Actions Importer as a draft), run both in parallel with Jenkins still the required check, then flip after a few green weeks. Replace Jenkins credentials with OIDC roles, map shared libraries to reusable workflows or composite actions, and keep self-hosted runners only where hardware or network demands it.", "בדרך כלל כן, כי תפעול Jenkins (HA, plugins, טלאי אבטחה) הוא עלות אמיתית ו-GitHub נותן OIDC, environments ואינטגרציה ל-PR באופן מובנה. אבל עושים את זה בהדרגה: קודם מוציאים את הלוגיקה של ה-pipeline לסקריפטים כך שה-YAML דק; מתרגמים pipelines repo אחרי repo (Actions Importer כטיוטה), מריצים את שניהם במקביל כש-Jenkins עדיין ה-check הנדרש, ומחליפים אחרי כמה שבועות ירוקים. מחליפים credentials של Jenkins ב-roles של OIDC, ממפים shared libraries ל-reusable workflows או composite actions, ומשאירים runners בניהול עצמי רק איפה שחומרה או רשת מחייבות.")
      }
    ],
    quiz: [
      {
        q: T("In Azure Pipelines, where do you configure who must approve a production deployment?", "ב-Azure Pipelines, איפה מגדירים מי חייב לאשר deployment לפרודקשן?"),
        options: [T("In a `manual: true` key in the YAML", "במפתח `manual: true` ב-YAML"), T("As approvals and checks on the environment the deployment job targets", "כ-approvals ו-checks על ה-environment שה-deployment job מכוון אליו"), T("In the agent pool settings", "בהגדרות ה-agent pool"), T("In a variable group", "ב-variable group")],
        answer: 1,
        explain: T("Approvals and checks are resources on the environment; any pipeline stage that deploys to it pauses until they pass.", "Approvals ו-checks הם משאבים על ה-environment; כל stage שעושה אליו deploy נעצר עד שהם עוברים.")
      },
      {
        q: T("What is the GitLab equivalent of GitHub's reusable workflows, versioned and published to a catalog?", "מה המקבילה ב-GitLab ל-reusable workflows של GitHub, עם גרסאות ופרסום ב-catalog?"),
        options: [T("Runners", "Runners"), T("Protected variables", "Protected variables"), T("Merge trains", "Merge trains"), T("CI/CD components", "CI/CD components")],
        answer: 3,
        explain: T("CI/CD components are input-driven, versioned building blocks included with `include: component:` and discoverable in the CI/CD Catalog.", "CI/CD components הן אבני בניין עם inputs וגרסאות שנכללות עם `include: component:` ואפשר למצוא אותן ב-CI/CD Catalog.")
      },
      {
        q: T("Why use `agent none` at the top of a Jenkinsfile that has an approval stage?", "למה להשתמש ב-`agent none` בראש Jenkinsfile שיש בו stage של אישור?"),
        options: [T("So the approval wait doesn't hold an executor or pod", "כדי שההמתנה לאישור לא תחזיק executor או Pod"), T("It's required for declarative syntax", "זה חובה בתחביר ההצהרתי"), T("It makes builds run on the controller", "זה מריץ builds על ה-controller"), T("It disables credentials", "זה מכבה credentials")],
        answer: 0,
        explain: T("With a global agent, the whole pipeline keeps its agent while waiting on input. Per-stage agents are allocated only after the input is approved.", "עם agent גלובלי, כל ה-pipeline מחזיק את ה-agent שלו בזמן ההמתנה ל-input. Agents לכל stage מוקצים רק אחרי שה-input אושר.")
      },
      {
        q: T("What lets a GitHub Actions job deploy to AWS without any stored AWS keys?", "מה מאפשר ל-job ב-GitHub Actions לעשות deploy ל-AWS בלי שום מפתח AWS שמור?"),
        options: [T("Environment secrets", "Environment secrets"), T("A self-hosted runner", "Runner בניהול עצמי"), T("`permissions: id-token: write` plus an IAM role that trusts GitHub's OIDC provider", "`permissions: id-token: write` ו-IAM role שסומך על ה-OIDC provider של GitHub"), T("The GITHUB_TOKEN", "ה-GITHUB_TOKEN")],
        answer: 2,
        explain: T("The job requests a short-lived OIDC token; AWS STS exchanges it for role credentials if the trust policy matches the repo/environment subject.", "ה-job מבקש OIDC token קצר-חיים; AWS STS מחליף אותו ב-credentials של role אם ה-trust policy תואמת ל-subject של ה-repo או ה-environment.")
      }
    ],
    related: ["cicd-aws-eks-pipeline", "git-hosting-compare", "cicd-github-actions", "cloud-cicd", "release-engineering", "cicd-fast-reliable"]
  });

  // ------------------------------------------------------------------ glossary
  INFRA.glossary.push(
    { term: "Tolerant reader", track: "cloud", def: T("A consumer that ignores unknown fields and maps unknown enum values to a fallback instead of failing, so writers can add data without breaking it.", "צרכן שמתעלם משדות לא מוכרים וממפה ערכי enum לא מוכרים ל-fallback במקום להיכשל, כך שכותבים יכולים להוסיף data בלי לשבור אותו."), lesson: "backward-compat-deep" },
    { term: "Forward compatibility", track: "cloud", def: T("Old readers can handle data written by newer writers (old pods reading new rows or events, rollbacks); lets writers upgrade first.", "קוראים ישנים מסתדרים עם data שכותבים חדשים יותר כתבו (Pod-ים ישנים שקוראים שורות או events חדשים, rollbacks); מאפשר לשדרג קודם את הכותבים."), lesson: "backward-compat-deep" },
    { term: "Golden file test", track: "reliability", aliases: ["snapshot test", "golden test"], def: T("A test that compares output (HTML, JSON, manifests, CLI text) with a stored expected file and fails on any difference; updates must be reviewed like code.", "בדיקה שמשווה פלט (HTML, JSON, manifests, טקסט של CLI) לקובץ צפוי שמור ונכשלת על כל הבדל; עדכונים חייבים review כמו קוד."), lesson: "regression-prevention" },
    { term: "Online schema change", track: "cloud", def: T("Changing a large table's schema without blocking traffic, by copying rows into a shadow table and swapping it in (gh-ost, pt-online-schema-change).", "שינוי schema של טבלה גדולה בלי לחסום תעבורה, על ידי העתקת שורות לטבלת צל והחלפה שלה בסוף (gh-ost, pt-online-schema-change)."), lesson: "db-migrations-zero-downtime" },
    { term: "Test impact analysis", track: "cloud", aliases: ["affected builds"], def: T("Running only the tests that a change can affect, using the build graph or coverage maps (nx affected, turbo --filter, Bazel), with full runs as a safety net.", "הרצה רק של הבדיקות ששינוי יכול להשפיע עליהן, לפי גרף ה-build או מפות כיסוי (nx affected, turbo --filter, Bazel), עם ריצות מלאות כרשת ביטחון."), lesson: "cicd-fast-reliable" },
    { term: "Merge train", track: "cloud", def: T("GitLab's merge queue: each merge request is tested on the merged result with everything ahead of it in the train, and merges only if green.", "ה-merge queue של GitLab: כל merge request נבדק על התוצאה הממוזגת עם כל מה שלפניו ב-train, ונכנס רק אם הוא ירוק."), lesson: "cicd-fast-reliable" },
    { term: "Preview environment", track: "cloud", aliases: ["ephemeral environment"], def: T("A short-lived deployment of one pull request (own namespace, URL and data) created automatically and deleted when the PR closes.", "Deployment קצר-חיים של pull request אחד (namespace, URL ו-data משלו) שנוצר אוטומטית ונמחק כשה-PR נסגר."), lesson: "cicd-fast-reliable" },
    { term: "Remote build cache", track: "cloud", def: T("A shared store of build and test outputs keyed by a hash of their inputs (Bazel, Gradle, Nx, Turborepo), so unchanged targets are downloaded instead of rebuilt.", "מאגר משותף של תוצרי build ובדיקות לפי hash של הקלטים שלהם (Bazel, Gradle, Nx, Turborepo), כך ש-targets שלא השתנו יורדים מה-cache במקום להיבנות מחדש."), lesson: "cicd-fast-reliable" }
  );

  // ------------------------------------------------------------------ scenario
  INFRA.scenarios.push({
    id: "breaking-api-change-rollout",
    icon: "💥",
    title: T("A renamed JSON field breaks clients mid-rollout", "שם של שדה JSON שהשתנה שובר לקוחות באמצע rollout"),
    start: "s1",
    steps: {
      s1: {
        text: T(
          "14:07. Alert: orders-api error rate 0.2% to 9%. A rolling deploy of v4.18 started 6 minutes ago and is at 60%. Mobile crash reports are spiking on iOS 7.x, and the order-projector consumer is logging errors. What first?",
          "14:07. התראה: ה-error rate של orders-api עלה מ-0.2% ל-9%. Rolling deploy של v4.18 התחיל לפני 6 דקות והוא ב-60%. דיווחי הקריסה במובייל קופצים ב-iOS 7.x, וה-consumer בשם order-projector כותב שגיאות ללוג. מה קודם?"
        ),
        data: "$ kubectl -n shop rollout status deploy/orders-api\nWaiting for deployment \"orders-api\" rollout to finish: 12 of 20 updated replicas are available...\n\n$ kubectl -n shop get pods -l app=orders-api -L version | awk '{print $NF}' | sort | uniq -c\n      8 v4.17\n     12 v4.18\n\nhttp_requests_total{route=\"/v2/orders\",code=~\"5..\"}  rate 5m: 41/s (baseline 1/s)\ncrashlytics: ios 7.39-7.44  DecodingError.keyNotFound(\"customerName\")  3,112 users / 10 min",
        choices: [
          { label: T("Pause the rollout and diff v4.17 vs v4.18 for API and event changes", "לעצור את ה-rollout ולהשוות בין v4.17 ל-v4.18 בחיפוש אחרי שינויים ב-API וב-events"), next: "s2", score: 10, feedback: T("Right: stop the blast radius growing, then find what changed. The crash message already names a field.", "נכון: עוצרים את התרחבות ה-blast radius ואז מוצאים מה השתנה. הודעת הקריסה כבר נותנת שם של שדה.") },
          { label: T("Scale orders-api from 20 to 40 replicas", "להגדיל את orders-api מ-20 ל-40 replicas"), next: "s2", score: 0, feedback: T("Errors are decode failures, not load. More replicas, mostly new ones, makes it worse.", "השגיאות הן כשלי פענוח, לא עומס. יותר replicas, ורובם חדשים, רק מחמירים את המצב.") },
          { label: T("Let the rollout finish; mixed versions are probably the cause", "לתת ל-rollout להסתיים; כנראה הגרסאות המעורבות הן הסיבה"), next: "s2", score: 2, feedback: T("Mixed versions expose the problem, but mobile clients will keep crashing at 100% too. Finishing the rollout grows the blast radius.", "הגרסאות המעורבות חושפות את הבעיה, אבל לקוחות המובייל ימשיכו לקרוס גם ב-100%. סיום ה-rollout מגדיל את ה-blast radius.") }
        ]
      },
      s2: {
        text: T(
          "The diff shows a 'cleanup' PR: the response field customerName became customer.displayName, and the same rename went into the OrderPlaced event. iOS 7.x decodes strictly; old v4.17 pods in the projector consumer group can't read events from v4.18 producers. How do you stop the bleeding?",
          "ה-diff מראה PR של 'ניקיון': השדה customerName בתשובה הפך ל-customer.displayName, ואותו שינוי שם נכנס גם ל-event בשם OrderPlaced. iOS 7.x מפענח בצורה קשוחה; Pod-ים ישנים של v4.17 ב-consumer group של ה-projector לא מצליחים לקרוא events מה-producers של v4.18. איך עוצרים את הדימום?"
        ),
        data: "- \"customerName\": order.customer.name,\n+ \"customer\": { \"displayName\": order.customer.name },\n\norder-projector (v4.17) ERROR deserialize OrderPlaced offset=88123411: required field 'customerName' missing\norder-projector consumer lag: 0 -> 48,200 (rising)",
        choices: [
          { label: T("Roll back to v4.17 now (rollout undo), then plan a proper fix", "לעשות rollback ל-v4.17 עכשיו (rollout undo), ואז לתכנן תיקון נכון"), next: "s3", score: 10, feedback: T("Fastest way to stop new damage: v4.17 is known-good and there was no schema migration. Mobile errors stop within 2 minutes.", "הדרך הכי מהירה לעצור נזק חדש: v4.17 ידועה כתקינה ולא הייתה מיגרציית schema. שגיאות המובייל נעצרות תוך 2 דקות.") },
          { label: T("Hotfix forward: revert the rename in a new build and roll it out", "Hotfix קדימה: להחזיר את שינוי השם ב-build חדש ולעשות לו rollout"), next: "s3", score: 4, feedback: T("It works eventually, but build, CI and rollout take about 25 minutes of continued crashes. Roll back first when the previous version is known-good.", "זה יעבוד בסוף, אבל build, CI ו-rollout לוקחים כ-25 דקות של קריסות נוספות. כשהגרסה הקודמת ידועה כתקינה, קודם עושים rollback.") },
          { label: T("Add a gateway response transform that re-adds customerName", "להוסיף transform בתשובה ב-gateway שמחזיר את customerName"), next: "s3", score: 5, feedback: T("A clever shim for HTTP clients, but it doesn't touch the Kafka events, and it's untested config changed under pressure.", "Shim חכם ללקוחות HTTP, אבל הוא לא נוגע ב-events ב-Kafka, וזה config לא בדוק שמשתנה תחת לחץ.") }
        ]
      },
      s3: {
        text: T(
          "API errors are back to baseline. But during the 9 minutes v4.18 ran, it published about 51,000 OrderPlaced events without customerName. The v4.17 projector keeps failing on them and lag is stuck. What do you do with those events?",
          "שגיאות ה-API חזרו ל-baseline. אבל ב-9 הדקות ש-v4.18 רצה, היא פרסמה בערך 51,000 events מסוג OrderPlaced בלי customerName. ה-projector של v4.17 ממשיך להיכשל עליהם וה-lag תקוע. מה עושים עם ה-events האלה?"
        ),
        data: "kafka-consumer-groups --describe --group order-projector\nTOPIC          PARTITION  CURRENT-OFFSET  LOG-END-OFFSET  LAG\norders.events  0          88123411        88140380        16969\norders.events  1          87990102        88007411        17309\norders.events  2          88301877        88318640        16763",
        choices: [
          { label: T("Route failing events to a DLQ so the consumer moves on, then replay them after a tolerant fix", "לנתב events שנכשלים ל-DLQ כדי שה-consumer ימשיך, ואז לעשות להם replay אחרי תיקון סובלני"), next: "s4", score: 10, feedback: T("Nothing is lost, the projector catches up on new events, and the 51k are replayed once a reader can handle both shapes.", "שום דבר לא הולך לאיבוד, ה-projector משלים events חדשים, ואת ה-51 אלף עושים replay ברגע שיש קורא שמסתדר עם שתי הצורות.") },
          { label: T("Reset the consumer group offsets to latest to skip the bad events", "לאפס את ה-offsets של ה-consumer group ל-latest כדי לדלג על ה-events הרעים"), next: "lose", score: 0, feedback: T("You just deleted 51,000 orders from the read model. Finance will notice before you do.", "הרגע מחקת 51,000 הזמנות מה-read model. מחלקת הכספים תשים לב לפני שאתה תשים לב.") },
          { label: T("Set the schema registry subject to NONE and redeploy v4.18", "להעביר את ה-subject ב-schema registry ל-NONE ולעשות deploy מחדש ל-v4.18"), next: "lose", score: 0, feedback: T("Turning off the compatibility check and redeploying the breaking version repeats the outage, now without a safety net.", "לכבות את בדיקת התאימות ולעשות deploy מחדש לגרסה השוברת זה לחזור על ה-outage, הפעם בלי רשת ביטחון.") }
        ]
      },
      s4: {
        text: T(
          "Service is stable. The team still wants the new nested customer object. What is the plan for v4.19?",
          "השירות יציב. הצוות עדיין רוצה את האובייקט המקונן החדש customer. מה התוכנית ל-v4.19?"
        ),
        data: "client versions on /v2/orders (last 24h):\n  ios 7.39-7.44   31%   strict decoder, reads customerName\n  ios 7.45+       12%\n  android 5.x     44%   tolerant\n  web (SPA)       13%\nmin supported ios version: 7.30",
        choices: [
          { label: T("Expand/contract: return and publish both fields, make the projector tolerant, add a CI breaking-change check, deprecate customerName with headers, remove it only when usage is near zero", "Expand/contract: להחזיר ולפרסם את שני השדות, להפוך את ה-projector לסובלני, להוסיף בדיקת שינויים שוברים ב-CI, לסמן את customerName כ-deprecated עם headers, ולמחוק אותו רק כשהשימוש קרוב לאפס"), next: "win", score: 10, feedback: T("Every step is compatible with N-1 and with the oldest client still in use, and CI now catches the next rename before it ships.", "כל שלב תואם ל-N-1 וללקוח הכי ישן שעדיין בשימוש, וה-CI תופס עכשיו את שינוי השם הבא לפני שהוא יוצא.") },
          { label: T("Ship the rename again next week with a forced app update for iOS", "לשחרר שוב את שינוי השם בשבוע הבא עם עדכון אפליקציה מאולץ ל-iOS"), next: "lose", score: 0, feedback: T("31% of iOS users can't use the app until they update, the Kafka consumers still break, and rollbacks are still unsafe.", "31% ממשתמשי iOS לא יכולים להשתמש באפליקציה עד שהם מעדכנים, ה-consumers של Kafka עדיין נשברים, ו-rollbacks עדיין לא בטוחים.") },
          { label: T("Keep customerName forever and drop the nested object idea", "להשאיר את customerName לתמיד ולוותר על הרעיון של האובייקט המקונן"), next: "win", score: 5, feedback: T("Safe, but it avoids the real lesson: without a compatibility process, the next change will break things the same way.", "בטוח, אבל זה עוקף את הלקח האמיתי: בלי תהליך תאימות, השינוי הבא ישבור דברים באותה דרך.") }
        ]
      },
      win: {
        text: T(
          "Resolved. v4.19 ships both shapes, the DLQ replay restores the 51k orders, and buf/registry checks plus a consumer contract test now block renames in CI. The postmortem action items: 'additive only' in the API guidelines, tolerant decoders in every client, and the field removal scheduled for when iOS 7.44 and older drop below 1%.",
          "נפתר. v4.19 משחררת את שתי הצורות, ה-replay מה-DLQ מחזיר את 51 אלף ההזמנות, ובדיקות של buf ושל ה-registry ועוד contract test של צרכן חוסמים עכשיו שינויי שם ב-CI. ה-action items מה-postmortem: 'רק תוספות' בהנחיות ה-API, decoders סובלניים בכל לקוח, ומחיקת השדה מתוזמנת לרגע ש-iOS 7.44 ומטה ירדו מתחת ל-1%."
        ),
        end: "win"
      },
      lose: {
        text: T(
          "The incident gets worse: either data is gone from the read model or users are locked out. The root cause was never the deploy tool; it was a breaking change shipped in one step. See the lessons on compatibility and regression gates.",
          "התקלה מחמירה: או שנעלם data מה-read model או שמשתמשים ננעלו בחוץ. סיבת השורש אף פעם לא הייתה כלי ה-deploy; היא הייתה שינוי שובר שיצא בצעד אחד. תעבור על השיעורים על תאימות ועל שערי רגרסיה."
        ),
        end: "lose"
      }
    },
    lessons: ["backward-compat-deep", "regression-prevention"]
  });
})();
