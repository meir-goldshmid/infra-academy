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
    analogy: T(
      "Think of an aircraft maintenance hangar. Every past accident became a line on the pre-flight checklist (regression tests). The engine is run on a test stand and its numbers are compared to the last run, not to a guess (performance baselines). Every part has a serial number and comes only from approved suppliers (lockfiles). And the first flight after maintenance is a short test flight with an instructor who can abort (canary with auto-rollback). Nobody relies on one check; each catches a different kind of failure cheaply.",
      "תחשוב על האנגר תחזוקה של מטוסים. כל תאונה בעבר הפכה לשורה ב-checklist שלפני הטיסה (בדיקות רגרסיה). המנוע מורץ על מתקן ניסוי והמספרים שלו מושווים לריצה הקודמת, לא לניחוש (baseline של ביצועים). לכל חלק יש מספר סידורי והוא מגיע רק מספקים מאושרים (lockfiles). והטיסה הראשונה אחרי תחזוקה היא טיסת מבחן קצרה עם מדריך שיכול לבטל (canary עם rollback אוטומטי). אף אחד לא סומך על בדיקה אחת; כל אחת תופסת סוג אחר של תקלה, בזול."
    ),
    sections: [
      {
        h: T("The map: regression type and the cheapest gate that catches it", "המפה: סוג הרגרסיה והשער הכי זול שתופס אותה"),
        body: T(
          `<p>Most teams have one big E2E suite and hope. A better question per change: <strong>what kind of regression could this cause, and where is the cheapest place to catch it?</strong> The earlier the gate, the cheaper the fix: a failing unit test costs a minute, a rollback costs an incident.</p>
<table>
<tr><th>Regression type</th><th>Example</th><th>Cheapest gate</th><th>Backup gate</th></tr>
<tr><td>Functional (logic)</td><td>Discount applied twice after a refactor</td><td>Unit test written from the original bug</td><td>Contract / E2E test on the PR</td></tr>
<tr><td>Output shape</td><td>Invoice PDF or API JSON changes silently</td><td>Golden / snapshot test</td><td>Consumer contract test</td></tr>
<tr><td>Performance</td><td>p99 from 180 ms to 420 ms</td><td>Benchmark vs baseline in CI</td><td>Canary latency analysis</td></tr>
<tr><td>Config / infra</td><td>Terraform replaces the prod DB</td><td>Plan diff review + policy test</td><td>Deletion protection on the resource</td></tr>
<tr><td>Dependency</td><td>Minor bump of a JSON library changes date parsing</td><td>Lockfile + grouped, tested update PRs</td><td>Canary</td></tr>
<tr><td>Compatibility</td><td>Renamed field breaks old clients</td><td>Schema / breaking-change check (see <code>backward-compat-deep</code>)</td><td>Contract tests</td></tr>
<tr><td>Data / schema</td><td>Migration locks a hot table</td><td>Migration linter (see <code>db-migrations-zero-downtime</code>)</td><td>Run on a prod-sized clone</td></tr>
<tr><td>Anything that escaped</td><td>Error rate 0.1% to 2% on 5% of traffic</td><td>Canary + SLO burn-rate auto rollback</td><td>Feature-flag kill switch</td></tr>
</table>
<blockquote>💡 Real world: in postmortems, "we had a test for that" is rare; "we had a test for the neighbor of that" is common. The single highest-value habit is the rule <strong>no bug fix merges without a test that failed before the fix</strong>.</blockquote>`,
          `<p>רוב הצוותים מחזיקים suite גדול של E2E ומקווים לטוב. שאלה טובה יותר לכל שינוי: <strong>איזה סוג רגרסיה השינוי הזה יכול לגרום, ואיפה המקום הכי זול לתפוס אותה?</strong> ככל שהשער מוקדם יותר, התיקון זול יותר: unit test שנכשל עולה דקה, rollback עולה תקלה.</p>
<table>
<tr><th>סוג הרגרסיה</th><th>דוגמה</th><th>השער הכי זול</th><th>שער גיבוי</th></tr>
<tr><td>פונקציונלית (לוגיקה)</td><td>הנחה שמוחלת פעמיים אחרי refactor</td><td>Unit test שנכתב מהבאג המקורי</td><td>Contract או E2E על ה-PR</td></tr>
<tr><td>צורת הפלט</td><td>PDF של חשבונית או JSON של API משתנים בשקט</td><td>Golden / snapshot test</td><td>Contract test של הצרכן</td></tr>
<tr><td>ביצועים</td><td>p99 קופץ מ-180 ms ל-420 ms</td><td>Benchmark מול baseline ב-CI</td><td>ניתוח latency ב-canary</td></tr>
<tr><td>Config ותשתית</td><td>Terraform מחליף את ה-DB של prod</td><td>Review ל-diff של ה-plan ו-policy test</td><td>Deletion protection על המשאב</td></tr>
<tr><td>תלות</td><td>Minor bump לספריית JSON משנה פענוח תאריכים</td><td>Lockfile ו-PRs מקובצים ונבדקים לעדכונים</td><td>Canary</td></tr>
<tr><td>תאימות</td><td>שם שדה ששונה שובר לקוחות ישנים</td><td>בדיקת schema ושינויים שוברים (ראה <code>backward-compat-deep</code>)</td><td>Contract tests</td></tr>
<tr><td>Data ו-schema</td><td>Migration שנועל טבלה חמה</td><td>Linter למיגרציות (ראה <code>db-migrations-zero-downtime</code>)</td><td>הרצה על עותק בגודל prod</td></tr>
<tr><td>כל מה שברח</td><td>Error rate עולה מ-0.1% ל-2% על 5% מהתעבורה</td><td>Canary ו-rollback אוטומטי לפי burn rate של ה-SLO</td><td>Kill switch ב-feature flag</td></tr>
</table>
<blockquote>💡 מהשטח: ב-postmortems כמעט אף פעם לא שומעים "הייתה לנו בדיקה לזה". הרבה יותר שומעים "הייתה לנו בדיקה למשהו ליד". ההרגל הכי משתלם הוא הכלל: <strong>שום תיקון באג לא נכנס בלי בדיקה שנכשלה לפני התיקון</strong>.</blockquote>`
        )
      },
      {
        h: T("Functional regressions: pyramid vs trophy, bug-driven tests, golden files", "רגרסיות פונקציונליות: פירמידה מול גביע, בדיקות מבאגים, golden files"),
        body: T(
          `<p>The <strong>test pyramid</strong> says many unit tests, fewer integration, very few E2E. The <strong>testing trophy</strong> (popular in frontend) puts the bulk in integration tests, because that is where most real regressions hide: wiring, serialization, queries. Both agree on the expensive tip: E2E tests are slow and flaky, keep only the critical journeys there (see <code>pr-test-strategy</code>).</p>
<p><strong>The regression suite grows from bugs.</strong> Every incident or bug ticket ends with a test that reproduces it, named after the behavior, with the ticket in a comment:</p>
<pre>def test_discount_not_applied_twice_when_cart_is_recalculated():
    # BUG-4182: refactor of recalc() re-applied coupon on every call
    cart = Cart(items=[Item(price=100)], coupon="TEN")
    cart.recalculate()
    cart.recalculate()
    assert cart.total == 90</pre>
<p><strong>Golden (snapshot) tests</strong> freeze an output (rendered HTML, a CLI's help text, a generated Kubernetes manifest, an API response) and fail on any difference. They catch "I didn't mean to change that". The danger is the update flag:</p>
<pre>go test ./render/... -update      # project convention: rewrite testdata/*.golden
npx jest -u                       # rewrite all failing snapshots</pre>
<p>Treat a golden-file diff like code: it must appear in the PR and a reviewer must read it. A PR that regenerates 40 snapshots with no explanation is a regression with a stamp on it.</p>
<blockquote>⚠️ Production tip: keep golden files small and deterministic. Strip timestamps, random IDs and map ordering before comparing, or the test becomes flaky and people learn to run <code>-u</code> blindly.</blockquote>`,
          `<p><strong>פירמידת הבדיקות</strong> אומרת: הרבה unit tests, פחות integration, ומעט מאוד E2E. <strong>ה-testing trophy</strong> (פופולרי ב-frontend) שם את רוב המשקל על integration tests, כי שם מסתתרות רוב הרגרסיות האמיתיות: חיווט, serialization, queries. שתי הגישות מסכימות על הקצה היקר: בדיקות E2E איטיות ו-flaky, אז משאירים שם רק את המסלולים הקריטיים (ראה <code>pr-test-strategy</code>).</p>
<p><strong>ה-suite של הרגרסיה גדל מבאגים.</strong> כל תקלה או טיקט באג נגמרים בבדיקה שמשחזרת אותם, עם שם שמתאר את ההתנהגות ומספר הטיקט בהערה:</p>
<pre>def test_discount_not_applied_twice_when_cart_is_recalculated():
    # BUG-4182: refactor of recalc() re-applied coupon on every call
    cart = Cart(items=[Item(price=100)], coupon="TEN")
    cart.recalculate()
    cart.recalculate()
    assert cart.total == 90</pre>
<p>בדיקות <strong>golden (snapshot)</strong> מקפיאות פלט (HTML מרונדר, טקסט העזרה של CLI, manifest של Kubernetes שנוצר, תשובת API) ונכשלות על כל הבדל. הן תופסות את ה"לא התכוונתי לשנות את זה". הסכנה היא דגל העדכון:</p>
<pre>go test ./render/... -update      # project convention: rewrite testdata/*.golden
npx jest -u                       # rewrite all failing snapshots</pre>
<p>מתייחסים ל-diff של golden file כמו לקוד: הוא חייב להופיע ב-PR ומישהו חייב לקרוא אותו. PR שמייצר מחדש 40 snapshots בלי הסבר הוא רגרסיה עם חותמת.</p>
<blockquote>⚠️ טיפ לפרודקשן: תשמור על golden files קטנים ודטרמיניסטיים. מורידים timestamps, מזהים אקראיים וסדר של maps לפני ההשוואה, אחרת הבדיקה הופכת ל-flaky ואנשים לומדים להריץ <code>-u</code> בעיניים עצומות.</blockquote>`
        )
      },
      {
        h: T("Performance regressions: thresholds, noise and baselines", "רגרסיות ביצועים: thresholds, רעש ו-baselines"),
        body: T(
          `<p>Performance regressions are the ones nobody notices in review: one extra query in a loop, a regex compiled per request, a bigger JSON payload. Catch them with two kinds of CI gates.</p>
<p><strong>1. Load test with hard thresholds</strong> against a staging or ephemeral environment. In k6 a failed threshold makes <code>k6 run</code> exit non-zero, so the pipeline fails:</p>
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
<p><strong>2. Micro-benchmarks compared to a baseline</strong>, not to an absolute number. Shared CI runners are noisy (5-15% run-to-run variance is normal), so a single run proves nothing. Run several times on both commits and compare statistically:</p>
<pre>git stash; go test -bench=. -count=10 ./pricing &gt; old.txt; git stash pop
go test -bench=. -count=10 ./pricing &gt; new.txt
benchstat old.txt new.txt
# name        old time/op  new time/op  delta
# Quote-8     41.2µs ± 2%  57.9µs ± 3%  +40.53%  (p=0.000 n=10+10)</pre>
<p>Fail the build on "slower by more than X% with p &lt; 0.05", where X is above your noise floor (often 10%). Use dedicated or larger runners for perf jobs, pin CPU frequency if self-hosted, and store results over time so slow creep (2% per week) is visible.</p>
<blockquote>💡 Real world: the cheapest performance gate is often not timing at all but counting: assert the number of SQL queries per request (N+1 detectors), allocations per op, or bundle size in KB. Counts are deterministic, so they never flake.</blockquote>`,
          `<p>רגרסיות ביצועים הן אלה שאף אחד לא רואה ב-review: עוד query בתוך לולאה, regex שמתקמפל בכל בקשה, payload של JSON שגדל. תופסים אותן עם שני סוגים של שערים ב-CI.</p>
<p><strong>1. בדיקת עומס עם thresholds קשיחים</strong> מול סביבת staging או סביבה זמנית. ב-k6, threshold שנכשל גורם ל-<code>k6 run</code> לצאת עם קוד שגיאה, וה-pipeline נכשל:</p>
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
<p><strong>2. Micro-benchmarks שמושווים ל-baseline</strong>, לא למספר מוחלט. Runners משותפים ב-CI רועשים (שונות של 5-15% בין ריצות זה נורמלי), אז ריצה אחת לא מוכיחה כלום. מריצים כמה פעמים על שני ה-commits ומשווים סטטיסטית:</p>
<pre>git stash; go test -bench=. -count=10 ./pricing &gt; old.txt; git stash pop
go test -bench=. -count=10 ./pricing &gt; new.txt
benchstat old.txt new.txt
# name        old time/op  new time/op  delta
# Quote-8     41.2µs ± 2%  57.9µs ± 3%  +40.53%  (p=0.000 n=10+10)</pre>
<p>מכשילים את ה-build על "איטי ביותר מ-X% עם p &lt; 0.05", כש-X מעל רצפת הרעש שלך (לרוב 10%). משתמשים ב-runners ייעודיים או גדולים יותר ל-jobs של ביצועים, מקבעים תדר CPU אם ה-runner שלך, ושומרים תוצאות לאורך זמן כדי שזחילה איטית (2% בשבוע) תהיה גלויה.</p>
<blockquote>💡 מהשטח: שער הביצועים הכי זול הוא לפעמים בכלל לא מדידת זמן אלא ספירה: assert על מספר שאילתות SQL לבקשה (גלאי N+1), הקצאות זיכרון לפעולה, או גודל ה-bundle ב-KB. ספירות דטרמיניסטיות, אז הן אף פעם לא flaky.</blockquote>`
        )
      },
      {
        h: T("Config, infra and dependency regressions", "רגרסיות של config, תשתית ותלויות"),
        body: T(
          `<p>A large share of production incidents start with a config or infra change, not code. They need their own gates, because unit tests never see them.</p>
<p><strong>Terraform plan as an artifact, reviewed and policy-tested.</strong> The dangerous words in a plan are <code>must be replaced</code> and <code>destroy</code>:</p>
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
<p><strong>Validate every config file in CI</strong> with the tool that will load it: <code>kubeconform</code> for manifests, <code>promtool check rules</code> for alerts, <code>nginx -t</code>, <code>helm template | kubeconform</code>, JSON Schema for app config. A typo in an alert rule silently disables the alert, which is a regression in your safety net.</p>
<p><strong>Dependencies: reproducible, then deliberate.</strong> Commit lockfiles and install from them only (<code>npm ci</code>, <code>pnpm install --frozen-lockfile</code>, <code>pip install --require-hashes -r requirements.txt</code>, <code>uv sync --locked</code>). Then let a bot open small, grouped, tested update PRs:</p>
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
<blockquote>⚠️ Production tip: one weekly grouped PR that passes the full suite is reviewable; 30 separate PRs get auto-merged without reading. And waiting a few days after a release (<code>minimumReleaseAge</code>) lets the ecosystem find broken or malicious versions before you do.</blockquote>`,
          `<p>חלק גדול מתקלות הפרודקשן מתחיל בשינוי config או תשתית, לא בקוד. הם צריכים שערים משלהם, כי unit tests אף פעם לא רואים אותם.</p>
<p><strong>ה-plan של Terraform כ-artifact שעובר review ו-policy tests.</strong> המילים המסוכנות ב-plan הן <code>must be replaced</code> ו-<code>destroy</code>:</p>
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
<p><strong>מוודאים כל קובץ config ב-CI</strong> עם הכלי שיטען אותו: <code>kubeconform</code> ל-manifests, <code>promtool check rules</code> להתראות, <code>nginx -t</code>, <code>helm template | kubeconform</code>, ו-JSON Schema ל-config של האפליקציה. שגיאת הקלדה ב-alert rule מכבה את ההתראה בשקט, וזו רגרסיה ברשת הביטחון עצמה.</p>
<p><strong>תלויות: קודם שחזור מדויק, אחר כך עדכון מכוון.</strong> עושים commit ל-lockfiles ומתקינים רק מהם (<code>npm ci</code>, <code>pnpm install --frozen-lockfile</code>, <code>pip install --require-hashes -r requirements.txt</code>, <code>uv sync --locked</code>). אחר כך נותנים לבוט לפתוח PRs קטנים, מקובצים ונבדקים:</p>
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
<blockquote>⚠️ טיפ לפרודקשן: PR שבועי אחד מקובץ שעובר את כל ה-suite אפשר באמת לקרוא; 30 PRs נפרדים נכנסים ב-auto-merge בלי שאף אחד מסתכל. והמתנה של כמה ימים אחרי release (<code>minimumReleaseAge</code>) נותנת לאקוסיסטם למצוא גרסאות שבורות או זדוניות לפניך.</blockquote>`
        )
      },
      {
        h: T("Production safety nets: canary analysis and SLO-based rollback", "רשתות ביטחון בפרודקשן: ניתוח canary ו-rollback לפי SLO"),
        body: T(
          `<p>Some regressions only appear with real traffic, real data and real scale. The last gate is to <strong>expose the change to a small slice and let metrics, not people, decide</strong>.</p>
<ul>
<li><strong>Canary analysis</strong>: send 5% to the new version, compare its error rate and latency to the stable version over the same window (not to yesterday). Argo Rollouts, Flagger and Kayenta automate this (details in <code>k8s-argo-rollouts</code>).</li>
<li><strong>SLO burn-rate gate</strong>: during the bake period, stop and roll back if the canary burns error budget much faster than allowed. For a 99.9% SLO, a burn rate of 14.4 means 2% of the monthly budget gone in one hour:</li>
</ul>
<pre># canary error ratio divided by the error budget (0.001) = burn rate
(
  sum(rate(http_requests_total{app="checkout",track="canary",code=~"5.."}[5m]))
  /
  sum(rate(http_requests_total{app="checkout",track="canary"}[5m]))
) / 0.001 &gt; 14.4</pre>
<ul>
<li><strong>Deploy markers</strong>: annotate dashboards with every deploy and flag flip. Half of regression debugging is "what changed at 14:32?".</li>
<li><strong>Kill switches</strong>: risky code paths behind a feature flag, so the fix for a regression is a toggle in seconds rather than a rebuild (see <code>arch-feature-flags</code>).</li>
</ul>
<blockquote>⚠️ Production tip: a canary on 5% of traffic with 20 requests per minute cannot detect a 1% error increase in 10 minutes; there is not enough data. Size the canary window by traffic volume, or use a larger slice for low-traffic services.</blockquote>`,
          `<p>חלק מהרגרסיות מופיעות רק עם תעבורה אמיתית, data אמיתי וקנה מידה אמיתי. השער האחרון הוא <strong>לחשוף את השינוי לפרוסה קטנה ולתת למטריקות, לא לאנשים, להחליט</strong>.</p>
<ul>
<li><strong>ניתוח canary</strong>: שולחים 5% לגרסה החדשה ומשווים את ה-error rate וה-latency שלה לגרסה היציבה באותו חלון זמן (לא לאתמול). Argo Rollouts, Flagger ו-Kayenta עושים את זה אוטומטית (פרטים ב-<code>k8s-argo-rollouts</code>).</li>
<li><strong>שער לפי burn rate של ה-SLO</strong>: בזמן ה-bake, עוצרים ועושים rollback אם ה-canary שורף error budget הרבה יותר מהר מהמותר. ל-SLO של 99.9%, burn rate של 14.4 אומר ש-2% מהתקציב החודשי נעלמו בשעה אחת:</li>
</ul>
<pre># canary error ratio divided by the error budget (0.001) = burn rate
(
  sum(rate(http_requests_total{app="checkout",track="canary",code=~"5.."}[5m]))
  /
  sum(rate(http_requests_total{app="checkout",track="canary"}[5m]))
) / 0.001 &gt; 14.4</pre>
<ul>
<li><strong>סימוני deploy</strong>: מסמנים על ה-dashboards כל deploy וכל שינוי flag. חצי מהדיבאג של רגרסיה הוא השאלה "מה השתנה ב-14:32?".</li>
<li><strong>Kill switches</strong>: מסלולי קוד מסוכנים מאחורי feature flag, כך שהתיקון לרגרסיה הוא toggle של שניות ולא build מחדש (ראה <code>arch-feature-flags</code>).</li>
</ul>
<blockquote>⚠️ טיפ לפרודקשן: canary על 5% מהתעבורה עם 20 בקשות בדקה לא יכול לזהות עלייה של 1% בשגיאות תוך 10 דקות; פשוט אין מספיק data. קובעים את חלון ה-canary לפי נפח התעבורה, או משתמשים בפרוסה גדולה יותר לשירותים עם מעט תעבורה.</blockquote>`
        )
      },
      {
        h: T("Finding the culprit: git bisect run", "למצוא את האשם: git bisect run"),
        body: T(
          `<p>When a regression escaped and you don't know which of the last 600 commits caused it, binary search: <code>git bisect</code> needs about log2(600) = 10 tests. With <code>git bisect run</code> it is fully automatic, driven by your script's exit code: <strong>0 = good, 1-127 = bad, 125 = skip</strong> (this commit can't be tested, e.g. it doesn't build).</p>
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
<p>Bisect only works if <strong>every commit builds and passes tests</strong>. That is the real argument for squash-merging PRs or keeping each commit green, and for merge queues (see <code>cicd-fast-reliable</code>). For history and tricks see <code>git-debugging</code>.</p>
<blockquote>💡 Real world: bisect works on more than commits. Bisect deploys (which release first showed the error in the dashboards), feature flags (turn half off), and config (revert half the keys). The method is the same: split, test, repeat.</blockquote>`,
          `<p>כשרגרסיה ברחה ואתה לא יודע איזה מ-600 ה-commits האחרונים גרם לה, עושים חיפוש בינארי: ל-<code>git bisect</code> מספיקות בערך log2(600) = 10 בדיקות. עם <code>git bisect run</code> זה אוטומטי לגמרי, לפי קוד היציאה של הסקריפט שלך: <strong>0 = טוב, 1-127 = רע, 125 = דלג</strong> (את ה-commit הזה אי אפשר לבדוק, למשל הוא לא מתקמפל).</p>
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
<p>Bisect עובד רק אם <strong>כל commit מתקמפל ועובר בדיקות</strong>. זה הטיעון האמיתי ל-squash merge של PRs או לשמירה על כל commit ירוק, ול-merge queues (ראה <code>cicd-fast-reliable</code>). להיסטוריה וטריקים נוספים ראה <code>git-debugging</code>.</p>
<blockquote>💡 מהשטח: bisect עובד על יותר מ-commits. עושים bisect ל-deploys (איזה release הראה לראשונה את השגיאה ב-dashboards), ל-feature flags (מכבים חצי), ול-config (מחזירים חצי מהמפתחות). השיטה זהה: מחלקים, בודקים, חוזרים.</blockquote>`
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
    analogy: T(
      "Electrical sockets. A new appliance that still fits the old wall socket is backward compatible. An old appliance that still works in a new socket design is forward compatible. Countries that changed plug shapes had years of adapters, because you cannot replace every appliance in every home on the same night. Your clients, pods and Kafka messages are those appliances: they upgrade on their own schedule, and some never do.",
      "שקעי חשמל. מכשיר חדש שעדיין נכנס לשקע הישן בקיר הוא תואם לאחור. מכשיר ישן שעדיין עובד בשקע בעיצוב החדש הוא תואם לפנים. מדינות ששינו את צורת התקע חיו שנים עם מתאמים, כי אי אפשר להחליף כל מכשיר בכל בית באותו לילה. הלקוחות, ה-Pod-ים וההודעות ב-Kafka שלך הם המכשירים האלה: הם מתעדכנים בקצב שלהם, וחלקם אף פעם לא."
    ),
    sections: [
      {
        h: T("Definitions by reader and writer, not by feeling", "הגדרות לפי קורא וכותב, לא לפי תחושה"),
        body: T(
          `<p>"Is it backward compatible?" is ambiguous until you name <strong>who writes and who reads</strong>. Every compatibility question is a pair:</p>
<table>
<tr><th>Writer</th><th>Reader</th><th>Backward compatible means</th><th>Forward compatible means</th></tr>
<tr><td>API client</td><td>API server</td><td>New server accepts old requests</td><td>Old server tolerates requests from a newer client</td></tr>
<tr><td>API server (response)</td><td>API client</td><td>New client parses old responses</td><td>Old client parses new responses (extra fields, new enum values)</td></tr>
<tr><td>Producer</td><td>Consumer</td><td>New consumer reads old events</td><td>Old consumer reads new events</td></tr>
<tr><td>App writes rows</td><td>App reads rows</td><td>New code reads rows written by old code</td><td>Old code (after rollback) reads rows written by new code</td></tr>
<tr><td>Config file</td><td>Binary</td><td>New binary loads old config</td><td>Old binary loads new config</td></tr>
<tr><td>Library</td><td>Caller</td><td>New library version works with old calling code (SemVer minor)</td><td>Rarely promised</td></tr>
</table>
<p>The rule that falls out: <strong>backward compatibility lets you upgrade readers first; forward compatibility lets you upgrade writers first.</strong> You need both whenever you can't control the order, which in distributed systems is almost always: during a rolling deploy some pods write new data that old pods read, and a rollback turns your new data into input for old code.</p>
<blockquote>💡 Real world: "rollback is safe" is a forward-compatibility claim. If release N writes a value that N-1 can't parse, rolling back to N-1 doesn't restore service; it moves the crash.</blockquote>`,
          `<p>"זה תואם לאחור?" היא שאלה עמומה עד שאומרים <strong>מי כותב ומי קורא</strong>. כל שאלת תאימות היא זוג:</p>
<table>
<tr><th>כותב</th><th>קורא</th><th>תואם לאחור אומר</th><th>תואם לפנים אומר</th></tr>
<tr><td>לקוח API</td><td>שרת API</td><td>שרת חדש מקבל בקשות ישנות</td><td>שרת ישן סובל בקשות מלקוח חדש יותר</td></tr>
<tr><td>שרת API (תשובה)</td><td>לקוח API</td><td>לקוח חדש מפענח תשובות ישנות</td><td>לקוח ישן מפענח תשובות חדשות (שדות נוספים, ערכי enum חדשים)</td></tr>
<tr><td>Producer</td><td>Consumer</td><td>צרכן חדש קורא events ישנים</td><td>צרכן ישן קורא events חדשים</td></tr>
<tr><td>האפליקציה כותבת שורות</td><td>האפליקציה קוראת שורות</td><td>קוד חדש קורא שורות שקוד ישן כתב</td><td>קוד ישן (אחרי rollback) קורא שורות שקוד חדש כתב</td></tr>
<tr><td>קובץ config</td><td>Binary</td><td>Binary חדש טוען config ישן</td><td>Binary ישן טוען config חדש</td></tr>
<tr><td>ספרייה</td><td>הקוד שקורא לה</td><td>גרסה חדשה של הספרייה עובדת עם קוד קורא ישן (minor ב-SemVer)</td><td>כמעט אף פעם לא מובטח</td></tr>
</table>
<p>הכלל שיוצא מזה: <strong>תאימות לאחור מאפשרת לשדרג קודם את הקוראים; תאימות לפנים מאפשרת לשדרג קודם את הכותבים.</strong> צריך את שתיהן בכל פעם שאתה לא שולט בסדר, ובמערכות מבוזרות זה כמעט תמיד: במהלך rolling deploy חלק מה-Pod-ים כותבים data חדש ש-Pod-ים ישנים קוראים, ו-rollback הופך את ה-data החדש שלך לקלט של קוד ישן.</p>
<blockquote>💡 מהשטח: "ה-rollback בטוח" היא טענה על תאימות לפנים. אם release N כותב ערך ש-N-1 לא יודע לפענח, rollback ל-N-1 לא מחזיר את השירות; הוא רק מזיז את הקריסה.</blockquote>`
        )
      },
      {
        h: T("Version skew: how long N and N-1 really live together", "Version skew: כמה זמן N ו-N-1 באמת חיות יחד"),
        body: T(
          `<p><strong>Version skew</strong> is the window in which several versions of a writer or reader coexist. Your compatibility promise must cover the longest window, not the typical one:</p>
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
<p>Two consequences. First, a change is "done" only when the oldest reader that can still see the data is gone, which you <strong>measure</strong> (client version in a header, consumer group versions, app-store version share), not assume. Second, rollbacks bound how fast you can contract: if you might roll back to N-1, then N must not write anything N-1 can't read.</p>
<pre># measure the long tail before removing anything: who still sends the old field?
sum by (client_version) (rate(api_requests_total{route="/v1/orders",uses_field="customerName"}[1d]))</pre>
<blockquote>⚠️ Production tip: force-upgrade (a minimum supported app version) is the only way to bound mobile skew. Build the "please update" screen into version 1, because you can't add it to clients that are already out there.</blockquote>`,
          `<p><strong>Version skew</strong> הוא החלון שבו כמה גרסאות של כותב או קורא חיות יחד. הבטחת התאימות שלך צריכה לכסות את החלון הארוך ביותר, לא את הטיפוסי:</p>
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
<p>שתי השלכות. ראשית, שינוי "גמור" רק כשהקורא הכי ישן שעדיין יכול לראות את ה-data נעלם, ואת זה <strong>מודדים</strong> (גרסת לקוח ב-header, גרסאות של consumer groups, פילוח גרסאות בחנות האפליקציות), לא מניחים. שנית, rollbacks מגבילים כמה מהר אפשר לכווץ: אם ייתכן שתחזור ל-N-1, אסור ש-N יכתוב משהו ש-N-1 לא יודע לקרוא.</p>
<pre># measure the long tail before removing anything: who still sends the old field?
sum by (client_version) (rate(api_requests_total{route="/v1/orders",uses_field="customerName"}[1d]))</pre>
<blockquote>⚠️ טיפ לפרודקשן: force-upgrade (גרסת אפליקציה מינימלית נתמכת) היא הדרך היחידה להגביל skew במובייל. בונים את מסך ה"עדכן בבקשה" כבר בגרסה 1, כי אי אפשר להוסיף אותו ללקוחות שכבר בחוץ.</blockquote>`
        )
      },
      {
        h: T("JSON APIs: additive only, never repurpose, readers tolerate", "JSON APIs: רק תוספות, אף פעם לא לשנות משמעות, קוראים סובלניים"),
        body: T(
          `<p>The safe set of changes is small and worth memorizing (the API-design view is in <code>pr-api-design</code>; here is the mechanics):</p>
<table>
<tr><th>Change</th><th>Responses (server writes)</th><th>Requests (client writes)</th></tr>
<tr><td>Add optional field</td><td>Safe if clients ignore unknowns</td><td>Safe (server defaults it)</td></tr>
<tr><td>Add required request field</td><td>n/a</td><td><strong>Breaking</strong> for old clients</td></tr>
<tr><td>Rename field</td><td><strong>Breaking</strong> (it's delete + add)</td><td><strong>Breaking</strong></td></tr>
<tr><td>Repurpose field (same name, new meaning or unit)</td><td><strong>Breaking, and silent</strong></td><td><strong>Breaking, and silent</strong></td></tr>
<tr><td>Add enum value</td><td>Breaks clients with exhaustive switch</td><td>Safe</td></tr>
<tr><td>Widen type (int to string id)</td><td><strong>Breaking</strong></td><td>Breaking for strict servers</td></tr>
</table>
<p><strong>Tolerant reader</strong> is a code setting, not a slogan. Check your defaults:</p>
<pre>// Jackson (plain ObjectMapper): unknown fields FAIL by default
mapper.configure(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES, false);
// (Spring Boot's auto-configured mapper already disables it)

// Go encoding/json: ignores unknown fields by default...
dec := json.NewDecoder(r.Body)
dec.DisallowUnknownFields()   // ...this makes old servers reject newer clients

# Pydantic v2: extra="ignore" by default; extra="forbid" is strict
class Order(BaseModel):
    model_config = ConfigDict(extra="ignore")</pre>
<p>Enums need a fallback in every client: map unknown values to <code>UNKNOWN</code> and handle it, instead of crashing. And a <strong>repurposed</strong> field is the worst case: <code>amount</code> switching from dollars to cents passes every schema check and corrupts data. A new meaning always gets a new name (<code>amount_cents</code>).</p>
<blockquote>⚠️ Production tip: strict validation on input (forbid unknown fields) is fine on a public edge to catch typos, but then the server must be deployed before any client starts sending the new field. Write down which side is strict.</blockquote>`,
          `<p>קבוצת השינויים הבטוחים קטנה ושווה לשנן אותה (הזווית של עיצוב API נמצאת ב-<code>pr-api-design</code>; כאן המכניקה):</p>
<table>
<tr><th>שינוי</th><th>תשובות (השרת כותב)</th><th>בקשות (הלקוח כותב)</th></tr>
<tr><td>הוספת שדה אופציונלי</td><td>בטוח אם הלקוחות מתעלמים משדות לא מוכרים</td><td>בטוח (השרת נותן default)</td></tr>
<tr><td>הוספת שדה חובה בבקשה</td><td>לא רלוונטי</td><td><strong>שובר</strong> ללקוחות ישנים</td></tr>
<tr><td>שינוי שם של שדה</td><td><strong>שובר</strong> (זו מחיקה והוספה)</td><td><strong>שובר</strong></td></tr>
<tr><td>שינוי משמעות (אותו שם, משמעות או יחידה חדשה)</td><td><strong>שובר, ובשקט</strong></td><td><strong>שובר, ובשקט</strong></td></tr>
<tr><td>הוספת ערך ל-enum</td><td>שובר לקוחות עם switch ממצה</td><td>בטוח</td></tr>
<tr><td>הרחבת טיפוס (id מ-int ל-string)</td><td><strong>שובר</strong></td><td>שובר לשרתים קשוחים</td></tr>
</table>
<p><strong>Tolerant reader</strong> זו הגדרה בקוד, לא סיסמה. תבדוק את ברירות המחדל שלך:</p>
<pre>// Jackson (plain ObjectMapper): unknown fields FAIL by default
mapper.configure(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES, false);
// (Spring Boot's auto-configured mapper already disables it)

// Go encoding/json: ignores unknown fields by default...
dec := json.NewDecoder(r.Body)
dec.DisallowUnknownFields()   // ...this makes old servers reject newer clients

# Pydantic v2: extra="ignore" by default; extra="forbid" is strict
class Order(BaseModel):
    model_config = ConfigDict(extra="ignore")</pre>
<p>ל-enums צריך fallback בכל לקוח: ממפים ערכים לא מוכרים ל-<code>UNKNOWN</code> ומטפלים בו, במקום לקרוס. ושדה <strong>שמשמעותו שונתה</strong> הוא המקרה הגרוע ביותר: <code>amount</code> שעובר מדולרים לסנטים עובר כל בדיקת schema ומשחית data. משמעות חדשה תמיד מקבלת שם חדש (<code>amount_cents</code>).</p>
<blockquote>⚠️ טיפ לפרודקשן: ולידציה קשוחה על קלט (איסור שדות לא מוכרים) בסדר ב-edge ציבורי כדי לתפוס שגיאות הקלדה, אבל אז חייבים לעשות deploy לשרת לפני שלקוח כלשהו מתחיל לשלוח את השדה החדש. תכתוב איפה שהוא איזה צד קשוח.</blockquote>`
        )
      },
      {
        h: T("Protobuf and long-lived events", "Protobuf ו-events שחיים הרבה זמן"),
        body: T(
          `<p>In protobuf the <strong>field number</strong> is the identity on the wire; the name is only used by code and by JSON. That gives precise rules:</p>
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
<ul>
<li><strong>Never change or reuse a field number.</strong> An old reader will decode the new field's bytes as the old field, a silent corruption.</li>
<li><strong>Renaming is wire-safe but JSON-breaking.</strong> If anyone uses ProtoJSON (gRPC-Gateway, logs, REST transcoding), the JSON key changes.</li>
<li>Some type changes are wire-compatible (int32, uint32, int64, uint64 and bool share the varint encoding) but can truncate values. Treat them as breaking.</li>
<li>Gate it in CI: <code>buf breaking --against '.git#branch=main'</code> fails the PR on any of the above.</li>
</ul>
<p><strong>Events are data at rest.</strong> An event written today may be read by a consumer deployed next year (replay, a new service backfilling from the beginning of a topic). That's why registry modes have <code>_TRANSITIVE</code> variants: <code>BACKWARD</code> checks the new schema against the previous one only; <code>BACKWARD_TRANSITIVE</code> against <em>every</em> version still in the topic. If your retention is long or infinite, transitive is the honest setting (mode details in <code>data-contracts-schema-registry</code>).</p>
<blockquote>💡 Real world: for a truly incompatible change to an event, don't fight the registry. Publish a new event type or a new topic (<code>orders.v2</code>), dual-publish for a while, migrate consumers, and retire the old topic after its retention has passed.</blockquote>`,
          `<p>ב-protobuf <strong>מספר השדה</strong> הוא הזהות על הקו; השם משמש רק את הקוד ואת ה-JSON. מזה יוצאים חוקים מדויקים:</p>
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
<ul>
<li><strong>אף פעם לא משנים או ממחזרים מספר שדה.</strong> קורא ישן יפענח את ה-bytes של השדה החדש כאילו הם השדה הישן, וזו השחתה שקטה.</li>
<li><strong>שינוי שם בטוח על הקו אבל שובר JSON.</strong> אם מישהו משתמש ב-ProtoJSON (gRPC-Gateway, לוגים, REST transcoding), המפתח ב-JSON משתנה.</li>
<li>חלק משינויי הטיפוס תואמים על הקו (int32, uint32, int64, uint64 ו-bool חולקים את קידוד ה-varint) אבל יכולים לחתוך ערכים. תתייחס אליהם כשוברים.</li>
<li>שער ב-CI: <code>buf breaking --against '.git#branch=main'</code> מכשיל את ה-PR על כל אחד מאלה.</li>
</ul>
<p><strong>Events הם data במנוחה.</strong> Event שנכתב היום יכול להיקרא על ידי צרכן שיעלה בשנה הבאה (replay, שירות חדש שעושה backfill מתחילת ה-topic). בגלל זה למצבי ה-registry יש גרסאות <code>_TRANSITIVE</code>: <code>BACKWARD</code> בודק את הסכמה החדשה רק מול הקודמת; <code>BACKWARD_TRANSITIVE</code> מול <em>כל</em> גרסה שעדיין נמצאת ב-topic. אם ה-retention שלך ארוך או אינסופי, transitive היא ההגדרה הכנה (פירוט המצבים ב-<code>data-contracts-schema-registry</code>).</p>
<blockquote>💡 מהשטח: לשינוי באמת לא תואם ב-event, לא נלחמים ב-registry. מפרסמים סוג event חדש או topic חדש (<code>orders.v2</code>), מפרסמים לשניהם לתקופה, מעבירים את הצרכנים, ומוחקים את ה-topic הישן אחרי שה-retention שלו עבר.</blockquote>`
        )
      },
      {
        h: T("Config, feature flags and libraries", "Config, feature flags וספריות"),
        body: T(
          `<p><strong>Config is a contract between a file and a binary.</strong> A ConfigMap updated before the rollout is read by old pods; a rollback runs old pods with the new ConfigMap. So:</p>
<ul>
<li>New keys always have defaults in code; old binaries ignore unknown keys (log a warning, don't crash).</li>
<li>Never change the meaning or unit of an existing key (<code>timeout: 30</code> from seconds to ms). Add <code>timeout_ms</code> and deprecate <code>timeout</code>.</li>
<li>Version config with the code it belongs to (same commit, or a content-hashed ConfigMap name so a rollback brings the old config back too).</li>
</ul>
<p><strong>Feature flags have compatibility too.</strong> Flag values are read by every running version. Remove in this order: make the flag permanent in code (100% on), deploy and wait out the skew, delete the code path, and only then delete the flag. Deleting the flag first makes old pods fall back to the default, which is usually <em>off</em>: a silent rollback of the feature.</p>
<p><strong>Libraries follow SemVer</strong>: MAJOR for breaking, MINOR for additive, PATCH for fixes. What counts as breaking is wider than people think:</p>
<table>
<tr><th>Change in a library</th><th>Breaking?</th></tr>
<tr><td>Add a method to a Go interface / Java interface without a default</td><td>Yes: every implementer stops compiling</td></tr>
<tr><td>Add a required parameter</td><td>Yes</td></tr>
<tr><td>Change a default (timeout 30 s to 5 s)</td><td>Behaviorally yes, even if it compiles</td></tr>
<tr><td>Raise the minimum runtime (Python 3.9 to 3.11)</td><td>Yes for some users: usually a major</td></tr>
<tr><td>Add a new function</td><td>No (minor)</td></tr>
</table>
<p>In Go, a new major version changes the import path (<code>example.org/lib/v2</code>), which lets v1 and v2 coexist in one binary, a built-in answer to diamond dependencies.</p>`,
          `<p><strong>Config הוא חוזה בין קובץ ל-binary.</strong> ConfigMap שעודכן לפני ה-rollout נקרא על ידי Pod-ים ישנים; rollback מריץ Pod-ים ישנים עם ה-ConfigMap החדש. לכן:</p>
<ul>
<li>למפתחות חדשים תמיד יש default בקוד; binaries ישנים מתעלמים ממפתחות לא מוכרים (כותבים warning ללוג, לא קורסים).</li>
<li>אף פעם לא משנים משמעות או יחידה של מפתח קיים (<code>timeout: 30</code> משניות למילישניות). מוסיפים <code>timeout_ms</code> ומסמנים את <code>timeout</code> כ-deprecated.</li>
<li>מנהלים את גרסת ה-config יחד עם הקוד שלו (אותו commit, או שם ConfigMap עם hash של התוכן, כך ש-rollback מחזיר גם את ה-config הישן).</li>
</ul>
<p><strong>גם ל-feature flags יש תאימות.</strong> את ערכי ה-flag קוראות כל הגרסאות שרצות. מוחקים בסדר הזה: הופכים את ה-flag לקבוע בקוד (100% דלוק), עושים deploy ומחכים שה-skew יעבור, מוחקים את מסלול הקוד, ורק אז מוחקים את ה-flag. אם מוחקים את ה-flag קודם, Pod-ים ישנים חוזרים לברירת המחדל, שהיא בדרך כלל <em>כבוי</em>: rollback שקט של הפיצ'ר.</p>
<p><strong>ספריות עובדות לפי SemVer</strong>: MAJOR לשינוי שובר, MINOR לתוספת, PATCH לתיקון. מה שנחשב שובר רחב יותר ממה שאנשים חושבים:</p>
<table>
<tr><th>שינוי בספרייה</th><th>שובר?</th></tr>
<tr><td>הוספת method ל-interface ב-Go או ב-Java בלי default</td><td>כן: כל מי שמממש מפסיק להתקמפל</td></tr>
<tr><td>הוספת פרמטר חובה</td><td>כן</td></tr>
<tr><td>שינוי default (timeout מ-30 s ל-5 s)</td><td>התנהגותית כן, גם אם זה מתקמפל</td></tr>
<tr><td>העלאת גרסת ה-runtime המינימלית (Python 3.9 ל-3.11)</td><td>כן לחלק מהמשתמשים: בדרך כלל major</td></tr>
<tr><td>הוספת פונקציה חדשה</td><td>לא (minor)</td></tr>
</table>
<p>ב-Go, גרסת major חדשה משנה את נתיב ה-import (<code>example.org/lib/v2</code>), מה שמאפשר ל-v1 ול-v2 לחיות באותו binary. זו תשובה מובנית ל-diamond dependencies.</p>`
        )
      },
      {
        h: T("Deprecation, contract tests and the PR checklist", "Deprecation, contract tests ו-checklist ל-PR"),
        body: T(
          `<p><strong>Removing is a process with a clock.</strong> Announce, signal in-band, measure, contact, remove. The in-band signals are standard HTTP headers:</p>
<pre>HTTP/1.1 200 OK
Deprecation: @1798761600                    # RFC 9745: deprecated since (Unix time)
Sunset: Fri, 31 Dec 2027 23:59:59 GMT       # RFC 8594: will stop working after
Link: &lt;https://docs.shop.internal/migrate/orders-v2&gt;; rel="deprecation"</pre>
<p><strong>Consumer-driven contract tests</strong> turn "who depends on this field?" into a CI answer. Each consumer publishes the interactions it relies on; the provider verifies all of them on every build; and before deploying, one command checks the matrix:</p>
<pre>pact-broker can-i-deploy --pacticipant orders-api --version $GIT_SHA --to-environment production
# Computer says no ¯\\_(ツ)_/¯
# CONSUMER       | C.VERSION | PROVIDER   | P.VERSION | SUCCESS?
# mobile-ios     | 7.42.0    | orders-api | 3f9c2e1   | false</pre>
<p><strong>Compatibility checklist for a PR</strong> that touches an API, event, schema or config:</p>
<ul>
<li>Who writes and who reads this, and which side deploys first?</li>
<li>Is every change additive? No rename, no repurpose, no new required input, no tightened validation?</li>
<li>Can N-1 read what N writes (rollback)? Can N read what N-1 wrote (data at rest, queues, caches)?</li>
<li>Protobuf: no changed or reused numbers, deleted ones <code>reserved</code>; <code>buf breaking</code> green?</li>
<li>Events: registry compatibility check passed in the right mode (transitive if retention is long)?</li>
<li>New enum values: do all clients have an UNKNOWN fallback?</li>
<li>Config and flags: defaults for new keys, removal order respected?</li>
<li>Contract tests and <code>can-i-deploy</code> green for every consumer version still in use?</li>
<li>Anything removed: usage measured at zero, Deprecation/Sunset headers were live long enough?</li>
</ul>`,
          `<p><strong>מחיקה היא תהליך עם שעון.</strong> מכריזים, מאותתים בתוך התשובה, מודדים, יוצרים קשר, מוחקים. האיתות בתוך התשובה נעשה עם HTTP headers סטנדרטיים:</p>
<pre>HTTP/1.1 200 OK
Deprecation: @1798761600                    # RFC 9745: deprecated since (Unix time)
Sunset: Fri, 31 Dec 2027 23:59:59 GMT       # RFC 8594: will stop working after
Link: &lt;https://docs.shop.internal/migrate/orders-v2&gt;; rel="deprecation"</pre>
<p>בעזרת <strong>consumer-driven contract tests</strong> השאלה "מי תלוי בשדה הזה?" הופכת לתשובה ב-CI. כל צרכן מפרסם את האינטראקציות שהוא סומך עליהן; ה-provider מאמת את כולן בכל build; ולפני deploy פקודה אחת בודקת את המטריצה:</p>
<pre>pact-broker can-i-deploy --pacticipant orders-api --version $GIT_SHA --to-environment production
# Computer says no ¯\\_(ツ)_/¯
# CONSUMER       | C.VERSION | PROVIDER   | P.VERSION | SUCCESS?
# mobile-ios     | 7.42.0    | orders-api | 3f9c2e1   | false</pre>
<p><strong>Checklist תאימות ל-PR</strong> שנוגע ב-API, event, schema או config:</p>
<ul>
<li>מי כותב ומי קורא, ואיזה צד עושה deploy קודם?</li>
<li>כל שינוי הוא תוספת? אין שינוי שם, אין שינוי משמעות, אין קלט חובה חדש, אין ולידציה שהוחמרה?</li>
<li>האם N-1 יכול לקרוא את מה ש-N כותב (rollback)? האם N יכול לקרוא את מה ש-N-1 כתב (data במנוחה, תורים, caches)?</li>
<li>Protobuf: אין מספרים ששונו או מוחזרו, והמחוקים מסומנים <code>reserved</code>; <code>buf breaking</code> ירוק?</li>
<li>Events: בדיקת התאימות ב-registry עברה במצב הנכון (transitive אם ה-retention ארוך)?</li>
<li>ערכי enum חדשים: לכל הלקוחות יש fallback של UNKNOWN?</li>
<li>Config ו-flags: יש defaults למפתחות חדשים, וסדר המחיקה נשמר?</li>
<li>Contract tests ו-<code>can-i-deploy</code> ירוקים לכל גרסת צרכן שעדיין בשימוש?</li>
<li>משהו נמחק: השימוש נמדד כאפס, וה-headers של Deprecation ו-Sunset היו באוויר מספיק זמן?</li>
</ul>`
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
      T("Strict deserializers (Jackson default, DisallowUnknownFields, extra='forbid') on the reading side: any new field from a newer writer crashes the old reader.", "Deserializers קשוחים (ברירת המחדל של Jackson, DisallowUnknownFields, extra='forbid') בצד הקורא: כל שדה חדש מכותב חדש יותר מפיל את הקורא הישן."),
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
    analogy: T(
      "Renovating a restaurant kitchen while it serves dinner. You don't let every cook who arrives start knocking down walls (migrations on app start); one contractor works from a plan, once (a migration job). You add the new stove before removing the old one (expand), move recipes over one by one (backfill and switch), and remove the old stove only after nobody has cooked on it for a week (contract). And no single job may block the kitchen door for more than a few seconds (lock_timeout).",
      "שיפוץ מטבח של מסעדה בזמן שהיא מגישה ארוחת ערב. לא נותנים לכל טבח שמגיע להתחיל להפיל קירות (מיגרציות בעליית האפליקציה); קבלן אחד עובד לפי תוכנית, פעם אחת (Job של מיגרציה). מוסיפים את הכיריים החדשות לפני שמוציאים את הישנות (expand), מעבירים מתכונים אחד אחד (backfill והחלפה), ומוציאים את הכיריים הישנות רק אחרי שבוע שאף אחד לא בישל עליהן (contract). ואף עבודה לא חוסמת את דלת המטבח יותר מכמה שניות (lock_timeout)."
    ),
    sections: [
      {
        h: T("Where migrations run in CD (and why not on app start)", "איפה מיגרציות רצות ב-CD (ולמה לא בעליית האפליקציה)"),
        body: T(
          `<p>"Run migrations on startup" works with one replica on a laptop. With 20 replicas in a rolling deploy it fails in specific ways: replicas race (a tool lock makes 19 of them wait), a 6-minute migration exceeds the startup/liveness probe and the pod gets killed mid-DDL, and the app role needs DDL privileges it should never have.</p>
<table>
<tr><th>Where</th><th>Runs</th><th>Verdict</th></tr>
<tr><td>App startup / init container</td><td>Once per pod, concurrently</td><td>Avoid in production</td></tr>
<tr><td>CI/CD step before deploy</td><td>Once per release, logs in the pipeline</td><td>Good; runner needs network path to the DB</td></tr>
<tr><td>Kubernetes Job as Argo CD <code>PreSync</code> / Helm <code>pre-upgrade</code> hook</td><td>Once per sync, inside the cluster network</td><td>Good for GitOps</td></tr>
</table>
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
<p>If the Job fails, the sync fails and the old Deployment keeps running: exactly what you want. Use two DB roles: <code>orders_migrator</code> with DDL rights for the Job, <code>orders_app</code> with DML only for the pods.</p>
<blockquote>⚠️ Production tip: the migration must be compatible with the version that is <em>currently</em> running, because for the whole rollout old pods use the new schema. That single rule is what forces expand/contract (the full pattern is in <code>staff-zero-downtime-migrations</code>).</blockquote>`,
          `<p>"מריצים מיגרציות בעלייה" עובד עם replica אחד על לפטופ. עם 20 replicas ב-rolling deploy זה נכשל בדרכים מוכרות: ה-replicas מתחרים (ה-lock של הכלי גורם ל-19 מהם לחכות), מיגרציה של 6 דקות עוברת את ה-startup probe או ה-liveness probe וה-Pod נהרג באמצע DDL, וה-role של האפליקציה צריך הרשאות DDL שאסור שיהיו לו.</p>
<table>
<tr><th>איפה</th><th>כמה פעמים רץ</th><th>שורה תחתונה</th></tr>
<tr><td>עליית האפליקציה / init container</td><td>פעם לכל Pod, במקביל</td><td>להימנע בפרודקשן</td></tr>
<tr><td>שלב ב-CI/CD לפני ה-deploy</td><td>פעם לכל release, לוגים ב-pipeline</td><td>טוב; ה-runner צריך גישת רשת ל-DB</td></tr>
<tr><td>Job ב-Kubernetes כ-hook של <code>PreSync</code> ב-Argo CD או <code>pre-upgrade</code> ב-Helm</td><td>פעם לכל sync, בתוך רשת ה-cluster</td><td>טוב ל-GitOps</td></tr>
</table>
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
<p>אם ה-Job נכשל, ה-sync נכשל וה-Deployment הישן ממשיך לרוץ: בדיוק מה שרוצים. משתמשים בשני roles ב-DB: <code>orders_migrator</code> עם הרשאות DDL בשביל ה-Job, ו-<code>orders_app</code> עם DML בלבד בשביל ה-Pod-ים.</p>
<blockquote>⚠️ טיפ לפרודקשן: המיגרציה חייבת להיות תואמת לגרסה שרצה <em>עכשיו</em>, כי לאורך כל ה-rollout Pod-ים ישנים עובדים מול הסכמה החדשה. הכלל הזה לבדו הוא מה שמכריח expand/contract (התבנית המלאה ב-<code>staff-zero-downtime-migrations</code>).</blockquote>`
        )
      },
      {
        h: T("One rename, five releases: the choreography with real SQL", "שינוי שם אחד, חמישה releases: הכוריאוגרפיה עם SQL אמיתי"),
        body: T(
          `<p>Goal: rename <code>users.fullname</code> to <code>users.display_name</code> with zero errors. Each row below is a separate release; each must work with the release before it.</p>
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

-- R4 STOP OLD WRITES (app only), then in the migration job:
DROP TRIGGER users_sync_name ON users;
DROP FUNCTION users_sync_name();

-- R5 CONTRACT, after the rollback window (e.g. 2 weeks) -------------
SET lock_timeout = '3s';
ALTER TABLE users DROP COLUMN fullname;                  -- metadata only</pre>
<p>At every step, rolling the app back by one release is safe, because the schema still contains what the previous release needs. That is the property you are buying with five boring releases instead of one exciting one.</p>
<blockquote>💡 Real world: put the release plan in the PR description as a table (release, schema change, app change, safe rollback target). Reviewers then check the plan, not just the SQL, and the R5 contract step gets a ticket with a date so it isn't forgotten for a year.</blockquote>`,
          `<p>המטרה: לשנות את <code>users.fullname</code> ל-<code>users.display_name</code> בלי שגיאה אחת. כל שורה למטה היא release נפרד; כל אחד חייב לעבוד עם ה-release שלפניו.</p>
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

-- R4 STOP OLD WRITES (app only), then in the migration job:
DROP TRIGGER users_sync_name ON users;
DROP FUNCTION users_sync_name();

-- R5 CONTRACT, after the rollback window (e.g. 2 weeks) -------------
SET lock_timeout = '3s';
ALTER TABLE users DROP COLUMN fullname;                  -- metadata only</pre>
<p>בכל שלב, rollback של האפליקציה ב-release אחד אחורה בטוח, כי הסכמה עדיין מכילה את מה שה-release הקודם צריך. זו התכונה שקונים עם חמישה releases משעממים במקום אחד מרגש.</p>
<blockquote>💡 מהשטח: שמים את תוכנית ה-release בתיאור ה-PR כטבלה (release, שינוי schema, שינוי באפליקציה, יעד rollback בטוח). ככה ה-reviewers בודקים את התוכנית ולא רק את ה-SQL, ושלב ה-contract של R5 מקבל טיקט עם תאריך כדי שלא יישכח לשנה.</blockquote>`
        )
      },
      {
        h: T("PostgreSQL locks: the queue is the outage", "Locks ב-PostgreSQL: התור הוא ה-outage"),
        body: T(
          `<p>Most DDL is fast. The outage comes from <strong>waiting</strong>: an <code>ALTER TABLE</code> needs <code>ACCESS EXCLUSIVE</code>, which conflicts with every lock including plain <code>SELECT</code>. If one long transaction holds the table, the ALTER waits, and every new query queues <em>behind the ALTER</em>. A 1 ms DDL becomes a 5-minute outage (this is the scenario <code>migration-lock-outage</code>).</p>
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
<p>So every migration starts with a fuse, and the pipeline retries with backoff:</p>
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
<blockquote>⚠️ Production tip: lock_timeout protects traffic but not your schedule. If an analytics job holds a 2-hour transaction, every retry fails. Find and fix long transactions (<code>idle_in_transaction_session_timeout</code>) before deploy day.</blockquote>`,
          `<p>רוב ה-DDL מהיר. ה-outage מגיע מ<strong>ההמתנה</strong>: <code>ALTER TABLE</code> צריך <code>ACCESS EXCLUSIVE</code>, שמתנגש עם כל lock, כולל <code>SELECT</code> פשוט. אם טרנזקציה ארוכה אחת מחזיקה את הטבלה, ה-ALTER מחכה, וכל query חדש נעמד בתור <em>מאחורי ה-ALTER</em>. DDL של 1 ms הופך ל-outage של 5 דקות (זה בדיוק התרחיש <code>migration-lock-outage</code>).</p>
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
<p>אז כל מיגרציה מתחילה עם נתיך, וה-pipeline מנסה שוב עם backoff:</p>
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
<blockquote>⚠️ טיפ לפרודקשן: lock_timeout מגן על התעבורה אבל לא על לוח הזמנים שלך. אם job של אנליטיקה מחזיק טרנזקציה של שעתיים, כל ניסיון חוזר ייכשל. מוצאים ומתקנים טרנזקציות ארוכות (<code>idle_in_transaction_session_timeout</code>) לפני יום ה-deploy.</blockquote>`
        )
      },
      {
        h: T("NOT NULL and indexes on a big table, and the transaction trap in tools", "NOT NULL ואינדקסים על טבלה גדולה, והמלכודת של טרנזקציות בכלים"),
        body: T(
          `<p><strong>Adding NOT NULL to an existing column</strong> on 200M rows without an ACCESS EXCLUSIVE scan:</p>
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
<p>The same <code>NOT VALID</code> then <code>VALIDATE</code> trick works for foreign keys.</p>
<p><strong>Indexes</strong>: always <code>CREATE INDEX CONCURRENTLY</code> on live tables. It <strong>cannot run inside a transaction block</strong>, and most migration tools wrap each file in one. Tell the tool:</p>
<table>
<tr><th>Tool</th><th>How to run a file outside a transaction</th></tr>
<tr><td>Flyway</td><td>script config file <code>V43__orders_idx.sql.conf</code> with <code>executeInTransaction=false</code></td></tr>
<tr><td>Liquibase</td><td>changeset attribute <code>runInTransaction:false</code></td></tr>
<tr><td>Atlas</td><td>directive <code>-- atlas:txmode none</code> at the top of the file</td></tr>
<tr><td>Alembic</td><td><code>with op.get_context().autocommit_block():</code> around <code>op.create_index(..., postgresql_concurrently=True)</code></td></tr>
</table>
<blockquote>⚠️ Production tip: a failed <code>CREATE INDEX CONCURRENTLY</code> leaves an <strong>INVALID</strong> index that still slows writes. Make the migration idempotent: <code>DROP INDEX CONCURRENTLY IF EXISTS</code> before retrying, and alert on <code>pg_index.indisvalid = false</code>.</blockquote>`,
          `<p><strong>הוספת NOT NULL לעמודה קיימת</strong> על 200 מיליון שורות בלי סריקה תחת ACCESS EXCLUSIVE:</p>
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
<p>אותו טריק של <code>NOT VALID</code> ואחריו <code>VALIDATE</code> עובד גם ל-foreign keys.</p>
<p><strong>אינדקסים</strong>: על טבלאות חיות תמיד <code>CREATE INDEX CONCURRENTLY</code>. הפקודה <strong>לא יכולה לרוץ בתוך transaction block</strong>, ורוב כלי המיגרציה עוטפים כל קובץ בטרנזקציה. צריך להגיד לכלי:</p>
<table>
<tr><th>כלי</th><th>איך מריצים קובץ מחוץ לטרנזקציה</th></tr>
<tr><td>Flyway</td><td>קובץ script config בשם <code>V43__orders_idx.sql.conf</code> עם <code>executeInTransaction=false</code></td></tr>
<tr><td>Liquibase</td><td>המאפיין <code>runInTransaction:false</code> על ה-changeset</td></tr>
<tr><td>Atlas</td><td>ההנחיה <code>-- atlas:txmode none</code> בראש הקובץ</td></tr>
<tr><td>Alembic</td><td><code>with op.get_context().autocommit_block():</code> מסביב ל-<code>op.create_index(..., postgresql_concurrently=True)</code></td></tr>
</table>
<blockquote>⚠️ טיפ לפרודקשן: <code>CREATE INDEX CONCURRENTLY</code> שנכשל משאיר אינדקס <strong>INVALID</strong> שעדיין מאט כתיבות. תהפוך את המיגרציה לאידמפוטנטית: <code>DROP INDEX CONCURRENTLY IF EXISTS</code> לפני ניסיון חוזר, ותגדיר התראה על <code>pg_index.indisvalid = false</code>.</blockquote>`
        )
      },
      {
        h: T("MySQL: INSTANT, INPLACE, metadata locks and gh-ost", "MySQL: INSTANT, INPLACE, metadata locks ו-gh-ost"),
        body: T(
          `<p>In MySQL 8.0 (InnoDB), say the algorithm you expect. If it isn't possible, MySQL returns an error instead of silently copying a 300 GB table:</p>
<pre>SET SESSION lock_wait_timeout = 5;   -- default is 31536000 s (one year!) for metadata locks

ALTER TABLE orders ADD COLUMN source VARCHAR(16) NULL, ALGORITHM=INSTANT;     -- 8.0.29+: any position
ALTER TABLE orders ADD INDEX ix_customer (customer_id), ALGORITHM=INPLACE, LOCK=NONE;
ALTER TABLE orders MODIFY amount DECIMAL(12,2) NOT NULL, ALGORITHM=INPLACE, LOCK=NONE;
-- ERROR 1846 (0A000): ALGORITHM=INPLACE is not supported. Reason: ... Try ALGORITHM=COPY.</pre>
<p>The MySQL equivalent of the Postgres lock queue is the <strong>metadata lock (MDL)</strong>: an ALTER waiting for MDL behind a long transaction blocks all new queries on the table. <code>lock_wait_timeout</code> is your fuse.</p>
<p>When the change needs a table copy (type changes, some constraints), use an <strong>online schema change</strong> tool from the pipeline. gh-ost copies rows into a shadow table and replays changes from the binlog, throttling itself on load and replica lag:</p>
<pre>gh-ost --host=orders-replica-1 --database=shop --table=orders \\
  --alter="MODIFY amount DECIMAL(12,2) NOT NULL" \\
  --chunk-size=1000 --max-lag-millis=1500 \\
  --max-load=Threads_running=25 --critical-load=Threads_running=80 \\
  --postpone-cut-over-flag-file=/tmp/ghost.postpone \\
  --execute</pre>
<p>The postpone flag lets the copy run for hours during the day while the brief cut-over (atomic table rename) happens when you remove the file, in a quiet window. pt-online-schema-change does the same with triggers; it's simpler but adds write load on the primary.</p>
<blockquote>💡 Real world: Postgres has no built-in equivalent of gh-ost; for the rare type change on a huge Postgres table, teams use the add-new-column, backfill, switch pattern from the previous sections, or tools such as pg-osc or pgroll. Check their maturity for your version before relying on them.</blockquote>`,
          `<p>ב-MySQL 8.0 (InnoDB), אומרים במפורש איזה אלגוריתם אתה מצפה לו. אם הוא לא אפשרי, MySQL מחזיר שגיאה במקום להעתיק בשקט טבלה של 300 GB:</p>
<pre>SET SESSION lock_wait_timeout = 5;   -- default is 31536000 s (one year!) for metadata locks

ALTER TABLE orders ADD COLUMN source VARCHAR(16) NULL, ALGORITHM=INSTANT;     -- 8.0.29+: any position
ALTER TABLE orders ADD INDEX ix_customer (customer_id), ALGORITHM=INPLACE, LOCK=NONE;
ALTER TABLE orders MODIFY amount DECIMAL(12,2) NOT NULL, ALGORITHM=INPLACE, LOCK=NONE;
-- ERROR 1846 (0A000): ALGORITHM=INPLACE is not supported. Reason: ... Try ALGORITHM=COPY.</pre>
<p>המקבילה ב-MySQL לתור ה-locks של Postgres היא ה-<strong>metadata lock (MDL)</strong>: ALTER שמחכה ל-MDL מאחורי טרנזקציה ארוכה חוסם את כל ה-queries החדשים על הטבלה. <code>lock_wait_timeout</code> הוא הנתיך שלך.</p>
<p>כשהשינוי דורש העתקה של הטבלה (שינויי טיפוס, חלק מה-constraints), משתמשים בכלי <strong>online schema change</strong> שרץ מתוך ה-pipeline. הכלי gh-ost מעתיק שורות לטבלת צל ומשחזר שינויים מה-binlog, ומאט את עצמו לפי עומס ו-replica lag:</p>
<pre>gh-ost --host=orders-replica-1 --database=shop --table=orders \\
  --alter="MODIFY amount DECIMAL(12,2) NOT NULL" \\
  --chunk-size=1000 --max-lag-millis=1500 \\
  --max-load=Threads_running=25 --critical-load=Threads_running=80 \\
  --postpone-cut-over-flag-file=/tmp/ghost.postpone \\
  --execute</pre>
<p>קובץ ה-postpone נותן להעתקה לרוץ שעות במהלך היום, וה-cut-over הקצר (rename אטומי של הטבלאות) קורה כשאתה מוחק את הקובץ, בחלון שקט. pt-online-schema-change עושה אותו דבר עם triggers; הוא פשוט יותר אבל מוסיף עומס כתיבה על ה-primary.</p>
<blockquote>💡 מהשטח: ל-Postgres אין מקבילה מובנית ל-gh-ost. לשינוי טיפוס נדיר על טבלת Postgres ענקית, צוותים משתמשים בתבנית של עמודה חדשה, backfill והחלפה מהסעיפים הקודמים, או בכלים כמו pg-osc או pgroll. תבדוק את הבשלות שלהם לגרסה שלך לפני שאתה סומך עליהם.</blockquote>`
        )
      },
      {
        h: T("Tools, CI gates and the rollback strategy", "כלים, שערים ב-CI ואסטרטגיית ה-rollback"),
        body: T(
          `<table>
<tr><th>Tool</th><th>Model</th><th>Guard against concurrent runs</th><th>Down / undo</th></tr>
<tr><td>Flyway</td><td>Versioned SQL files (<code>V42__add_display_name.sql</code>), checksums in <code>flyway_schema_history</code></td><td>Database lock during migrate</td><td>Undo scripts only in paid editions</td></tr>
<tr><td>Liquibase</td><td>Changelogs of changesets (SQL, YAML, XML)</td><td><code>DATABASECHANGELOGLOCK</code> row (stuck after a kill: <code>liquibase release-locks</code>)</td><td>Rollback blocks per changeset</td></tr>
<tr><td>Atlas</td><td>Declarative (desired schema, Atlas plans the diff) or versioned, with an <code>atlas.sum</code> integrity file</td><td>Lock during apply</td><td>Plans a down migration from the diff</td></tr>
<tr><td>Alembic</td><td>Python revisions with <code>upgrade()</code> / <code>downgrade()</code>, autogenerate from SQLAlchemy models</td><td>None built in: run it once</td><td><code>downgrade()</code> you write</td></tr>
</table>
<p><strong>CI gates for every migration PR:</strong></p>
<pre>squawk migrations/V42__*.sql        # flags: renaming-column, adding-not-nullable-field,
                                    # require-concurrent-index-creation, ban-drop-column ...
flyway -url=$TEST_DB_URL migrate     # apply to a fresh DB from zero
flyway -url=$TEST_DB_URL validate    # checksums: nobody edited an applied migration</pre>
<p>Plus, for big tables: run the migration against a restored production-size snapshot and record its duration in the PR.</p>
<p><strong>Rollback strategy: forward-fix the schema, roll back the app.</strong> Down migrations sound safe but are usually the most dangerous code you own: a down that drops <code>display_name</code> deletes every value written since R1, and nobody has ever tested it on production data. Instead:</p>
<ul>
<li>Because every step was expand-only, rolling back is just redeploying the previous image; the schema already supports it.</li>
<li>If a migration itself was wrong, write a new forward migration that fixes it (<code>V43__fix_...</code>). Never edit an applied file; checksums will (rightly) fail.</li>
<li>Destructive steps (contract) run late, alone, and after a backup or PITR checkpoint you have verified you can restore.</li>
</ul>`,
          `<table>
<tr><th>כלי</th><th>מודל</th><th>הגנה מפני ריצות במקביל</th><th>Down / undo</th></tr>
<tr><td>Flyway</td><td>קבצי SQL עם גרסה (<code>V42__add_display_name.sql</code>), checksums בטבלה <code>flyway_schema_history</code></td><td>Lock ב-DB בזמן ה-migrate</td><td>Undo scripts רק במהדורות בתשלום</td></tr>
<tr><td>Liquibase</td><td>Changelogs של changesets (SQL, YAML, XML)</td><td>שורה בטבלה <code>DATABASECHANGELOGLOCK</code> (נתקעת אחרי kill: <code>liquibase release-locks</code>)</td><td>בלוקי rollback לכל changeset</td></tr>
<tr><td>Atlas</td><td>הצהרתי (הסכמה הרצויה, ו-Atlas מתכנן את ה-diff) או עם גרסאות, עם קובץ שלמות <code>atlas.sum</code></td><td>Lock בזמן ה-apply</td><td>מתכנן down migration מה-diff</td></tr>
<tr><td>Alembic</td><td>Revisions ב-Python עם <code>upgrade()</code> ו-<code>downgrade()</code>, autogenerate ממודלים של SQLAlchemy</td><td>אין מובנה: מריצים פעם אחת</td><td><code>downgrade()</code> שאתה כותב</td></tr>
</table>
<p><strong>שערים ב-CI לכל PR של מיגרציה:</strong></p>
<pre>squawk migrations/V42__*.sql        # flags: renaming-column, adding-not-nullable-field,
                                    # require-concurrent-index-creation, ban-drop-column ...
flyway -url=$TEST_DB_URL migrate     # apply to a fresh DB from zero
flyway -url=$TEST_DB_URL validate    # checksums: nobody edited an applied migration</pre>
<p>ובנוסף, לטבלאות גדולות: מריצים את המיגרציה על snapshot משוחזר בגודל פרודקשן ורושמים ב-PR כמה זמן היא לקחה.</p>
<p><strong>אסטרטגיית rollback: את הסכמה מתקנים קדימה, את האפליקציה מחזירים אחורה.</strong> Down migrations נשמעות בטוחות, אבל הן בדרך כלל הקוד הכי מסוכן שיש לך: down שמוחק את <code>display_name</code> מוחק כל ערך שנכתב מאז R1, ואף אחד אף פעם לא בדק אותו על data של פרודקשן. במקום זה:</p>
<ul>
<li>כיוון שכל שלב היה רק הרחבה, rollback הוא פשוט deploy מחדש של ה-image הקודם; הסכמה כבר תומכת בו.</li>
<li>אם המיגרציה עצמה הייתה שגויה, כותבים מיגרציה חדשה קדימה שמתקנת אותה (<code>V43__fix_...</code>). אף פעם לא עורכים קובץ שכבר רץ; ה-checksums ייכשלו (ובצדק).</li>
<li>שלבים הרסניים (contract) רצים מאוחר, לבד, ואחרי גיבוי או נקודת PITR שבדקת שאפשר לשחזר ממנה.</li>
</ul>`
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
    analogy: T(
      "A busy airport security line. You first measure how long passengers wait (p90, not the best case). Then you add lanes (sharding), let frequent flyers skip checks that were already done (caching), only search the bags that changed since the last scan (affected tests), fix the scanner that beeps randomly instead of making everyone walk through twice (flaky tests), and send passengers to the gate in an orderly queue so two groups don't collide at the door (merge queue).",
      "תור בדיקות ביטחון בשדה תעופה עמוס. קודם מודדים כמה זמן נוסעים מחכים (p90, לא המקרה הטוב). אחר כך פותחים עוד עמדות (sharding), נותנים לנוסעים קבועים לדלג על בדיקות שכבר נעשו (caching), בודקים רק את התיקים שהשתנו מאז הסריקה האחרונה (affected tests), מתקנים את הסורק שמצפצף באקראי במקום להעביר את כולם פעמיים (flaky tests), ושולחים נוסעים לשער בתור מסודר כדי ששתי קבוצות לא יתנגשו בדלת (merge queue)."
    ),
    sections: [
      {
        h: T("Measure first: PR-to-green, queue time and the critical path", "קודם מודדים: PR עד ירוק, זמן המתנה וה-critical path"),
        body: T(
          `<p>"CI is slow" is not actionable. Three numbers are:</p>
<ul>
<li><strong>PR-to-green p50 and p90</strong>: from push to all required checks passing. p90 is what developers feel; a good target is p90 under 10 minutes.</li>
<li><strong>Queue time</strong>: how long jobs wait for a runner. If it's 4 of your 12 minutes, the fix is runner capacity, not test speed.</li>
<li><strong>Critical path</strong>: the longest chain of dependent jobs (<code>needs</code>). Speeding up a job that is not on it changes nothing.</li>
</ul>
<pre># p50 / p90 duration (minutes) of the last 200 successful CI runs on GitHub
gh run list --workflow ci.yml --limit 200 --json createdAt,updatedAt,conclusion \\
 | jq -r '.[] | select(.conclusion=="success")
          | ((.updatedAt|fromdate) - (.createdAt|fromdate)) / 60' \\
 | sort -n | awk '{a[NR]=$1} END {printf "p50 %.1f  p90 %.1f\\n", a[int(NR*0.5)], a[int(NR*0.9)]}'
# p50 11.4  p90 23.8</pre>
<p>Then look at one slow run's timeline: typically 2-3 minutes are checkout and dependency install repeated in every job, one test job is 3x longer than the others, and the image build re-downloads the same base layers each time. Those are the three levers in the next sections.</p>
<blockquote>💡 Real world: CI time is a DORA lead-time input (see <code>dora-metrics</code>). Above roughly 15 minutes, behavior changes: people stack changes into bigger PRs, context-switch while waiting and re-run red builds without reading them. Speed is a quality feature.</blockquote>`,
          `<p>"ה-CI איטי" זה לא משהו שאפשר לעבוד איתו. שלושה מספרים כן:</p>
<ul>
<li><strong>p50 ו-p90 של PR עד ירוק</strong>: מה-push ועד שכל ה-checks הנדרשים עברו. p90 הוא מה שהמפתחים מרגישים; יעד טוב הוא p90 מתחת ל-10 דקות.</li>
<li><strong>זמן המתנה בתור</strong>: כמה זמן jobs מחכים ל-runner. אם זה 4 מתוך 12 הדקות שלך, התיקון הוא קיבולת של runners, לא מהירות של בדיקות.</li>
<li><strong>Critical path</strong>: השרשרת הארוכה ביותר של jobs תלויים (<code>needs</code>). להאיץ job שלא נמצא עליה לא משנה כלום.</li>
</ul>
<pre># p50 / p90 duration (minutes) of the last 200 successful CI runs on GitHub
gh run list --workflow ci.yml --limit 200 --json createdAt,updatedAt,conclusion \\
 | jq -r '.[] | select(.conclusion=="success")
          | ((.updatedAt|fromdate) - (.createdAt|fromdate)) / 60' \\
 | sort -n | awk '{a[NR]=$1} END {printf "p50 %.1f  p90 %.1f\\n", a[int(NR*0.5)], a[int(NR*0.9)]}'
# p50 11.4  p90 23.8</pre>
<p>אחר כך מסתכלים על ציר הזמן של ריצה איטית אחת: בדרך כלל 2-3 דקות הן checkout והתקנת תלויות שחוזרות בכל job, job בדיקות אחד ארוך פי 3 מהאחרים, וה-build של ה-image מוריד שוב את אותן שכבות בסיס בכל פעם. אלה שלושת המנופים בסעיפים הבאים.</p>
<blockquote>💡 מהשטח: זמן ה-CI הוא חלק מה-lead time של DORA (ראה <code>dora-metrics</code>). מעל 15 דקות בערך, ההתנהגות משתנה: אנשים מערימים שינויים ל-PRs גדולים יותר, עוברים למשימה אחרת בזמן ההמתנה ומריצים שוב builds אדומים בלי לקרוא אותם. מהירות היא פיצ'ר של איכות.</blockquote>`
        )
      },
      {
        h: T("Caching, layer by layer", "Caching, שכבה אחר שכבה"),
        body: T(
          `<p>Three caches, from cheapest to most powerful. The rule for all of them: <strong>the cache key must include every input</strong>, or you get fast wrong builds.</p>
<p><strong>1. Dependency cache</strong>, keyed on the lockfile hash: <code>actions/setup-node</code> with <code>cache: pnpm</code>, or <code>actions/cache</code> with <code>key: deps-\${{ hashFiles('**/pnpm-lock.yaml') }}</code>. On GitHub the cache is limited per repository (10 GB by default) and entries unused for 7 days are evicted.</p>
<p><strong>2. Docker layer cache.</strong> Order the Dockerfile from least to most frequently changed, use BuildKit cache mounts, and persist the cache between runners:</p>
<pre># Dockerfile
COPY package.json pnpm-lock.yaml ./
RUN --mount=type=cache,target=/root/.local/share/pnpm/store pnpm install --frozen-lockfile
COPY . .                                   # source changes don't invalidate the install layer
RUN pnpm build

# workflow step
- uses: docker/build-push-action@v6
  with:
    push: true
    tags: registry.internal/shop/api:\${{ github.sha }}
    cache-from: type=registry,ref=registry.internal/shop/api:buildcache
    cache-to:   type=registry,ref=registry.internal/shop/api:buildcache,mode=max</pre>
<p><code>type=gha</code> uses the Actions cache instead of a registry; <code>mode=max</code> also caches intermediate stages of multi-stage builds.</p>
<p><strong>3. Remote build cache</strong> (Bazel, Gradle, Nx, Turborepo): every build step's output is stored by a hash of its inputs, shared by all CI runs and laptops. If nobody changed <code>libs/pricing</code>, its compile and test results are downloaded, not recomputed.</p>
<pre>bazel test //... --remote_cache=grpcs://cache.internal:443     # unchanged targets: "cached"
# //libs/pricing:test   (cached) PASSED in 2.1s</pre>
<blockquote>⚠️ Production tip: track cache hit rate like any other metric. A tool upgrade, a timestamp baked into a build, or an env var in the key can silently drop it from 90% to 0% and double CI time without anyone changing tests.</blockquote>`,
          `<p>שלושה caches, מהזול לחזק ביותר. הכלל לכולם: <strong>מפתח ה-cache חייב לכלול כל קלט</strong>, אחרת מקבלים builds מהירים ושגויים.</p>
<p><strong>1. Cache לתלויות</strong>, עם מפתח לפי ה-hash של ה-lockfile: <code>actions/setup-node</code> עם <code>cache: pnpm</code>, או <code>actions/cache</code> עם <code>key: deps-\${{ hashFiles('**/pnpm-lock.yaml') }}</code>. ב-GitHub ה-cache מוגבל לכל repository (10 GB כברירת מחדל), ורשומות שלא נגעו בהן 7 ימים נמחקות.</p>
<p><strong>2. Cache לשכבות Docker.</strong> מסדרים את ה-Dockerfile ממה שמשתנה הכי מעט למה שמשתנה הכי הרבה, משתמשים ב-cache mounts של BuildKit, ושומרים את ה-cache בין runners:</p>
<pre># Dockerfile
COPY package.json pnpm-lock.yaml ./
RUN --mount=type=cache,target=/root/.local/share/pnpm/store pnpm install --frozen-lockfile
COPY . .                                   # source changes don't invalidate the install layer
RUN pnpm build

# workflow step
- uses: docker/build-push-action@v6
  with:
    push: true
    tags: registry.internal/shop/api:\${{ github.sha }}
    cache-from: type=registry,ref=registry.internal/shop/api:buildcache
    cache-to:   type=registry,ref=registry.internal/shop/api:buildcache,mode=max</pre>
<p>האפשרות <code>type=gha</code> משתמשת ב-cache של Actions במקום ב-registry, והאפשרות <code>mode=max</code> שומרת גם את שלבי הביניים ב-builds מסוג multi-stage.</p>
<p><strong>3. Remote build cache</strong> (Bazel, Gradle, Nx, Turborepo): הפלט של כל שלב build נשמר לפי hash של הקלטים שלו, ומשותף לכל ריצות ה-CI והלפטופים. אם אף אחד לא שינה את <code>libs/pricing</code>, תוצאות הקומפילציה והבדיקות שלו יורדות מה-cache ולא מחושבות מחדש.</p>
<pre>bazel test //... --remote_cache=grpcs://cache.internal:443     # unchanged targets: "cached"
# //libs/pricing:test   (cached) PASSED in 2.1s</pre>
<blockquote>⚠️ טיפ לפרודקשן: עוקבים אחרי ה-cache hit rate כמו אחרי כל מטריקה אחרת. שדרוג של כלי, timestamp שנאפה לתוך ה-build, או משתנה סביבה במפתח יכולים להוריד אותו בשקט מ-90% ל-0% ולהכפיל את זמן ה-CI בלי שאף אחד שינה בדיקות.</blockquote>`
        )
      },
      {
        h: T("Sharding and running only what changed", "Sharding והרצה רק של מה שהשתנה"),
        body: T(
          `<p><strong>Sharding</strong> splits one long test job into N parallel ones:</p>
<pre>e2e:
  runs-on: ubuntu-latest
  strategy:
    fail-fast: false
    matrix: { shard: [1, 2, 3, 4] }
  steps:
    - uses: actions/checkout@v5
    - run: npm ci
    - run: npx playwright test --shard=\${{ matrix.shard }}/4</pre>
<p>It has a fixed overhead per shard (runner start, checkout, install: often 1-3 minutes), so it follows Amdahl's law: 20 minutes of tests plus 2 minutes setup gives 7 minutes on 4 shards, 4.5 on 8, and the 8-shard version costs more total minutes. Balance shards by <em>recorded duration</em>, not file count, or one shard with the slow tests sets the time for all.</p>
<p><strong>Test impact analysis (affected builds)</strong> skips tests that cannot be affected by the change. In a monorepo the build graph tells you exactly that:</p>
<pre>npx nx affected -t lint test build --base=origin/main --head=HEAD
npx turbo run test --filter='...[origin/main]'   # changed packages and everything depending on them
bazel test //...                                 # with a remote cache, unaffected tests are "cached"</pre>
<p>For a single-language repo there are finer-grained tools that map tests to the code they execute (for example <code>pytest-testmon</code>). Whatever the tool, keep a safety net:</p>
<ul>
<li>Run <strong>everything</strong> when global inputs change: lockfile, CI config, build tooling, shared test fixtures.</li>
<li>Run the full suite on main or in the merge queue, and nightly. Affected-only is for fast feedback, not the final word.</li>
</ul>
<blockquote>💡 Real world: in large monorepos, affected builds usually matter more than raw speed-ups. A typical PR touches 2 of 150 packages; running 3% of the tests is a bigger win than making all of them 30% faster.</blockquote>`,
          `<p><strong>Sharding</strong> מפצל job בדיקות ארוך אחד ל-N jobs במקביל:</p>
<pre>e2e:
  runs-on: ubuntu-latest
  strategy:
    fail-fast: false
    matrix: { shard: [1, 2, 3, 4] }
  steps:
    - uses: actions/checkout@v5
    - run: npm ci
    - run: npx playwright test --shard=\${{ matrix.shard }}/4</pre>
<p>יש לו תקורה קבועה לכל shard (עליית runner, checkout, התקנה: הרבה פעמים 1-3 דקות), אז הוא מתנהג לפי חוק Amdahl: 20 דקות בדיקות ועוד 2 דקות הכנה נותנים 7 דקות על 4 shards ו-4.5 על 8, והגרסה עם 8 shards עולה יותר דקות בסך הכול. מאזנים shards לפי <em>משך שנמדד</em>, לא לפי מספר קבצים, אחרת shard אחד עם הבדיקות האיטיות קובע את הזמן לכולם.</p>
<p>בעזרת <strong>test impact analysis</strong> (affected builds) מדלגים על בדיקות שהשינוי לא יכול להשפיע עליהן. ב-monorepo גרף ה-build אומר בדיוק את זה:</p>
<pre>npx nx affected -t lint test build --base=origin/main --head=HEAD
npx turbo run test --filter='...[origin/main]'   # changed packages and everything depending on them
bazel test //...                                 # with a remote cache, unaffected tests are "cached"</pre>
<p>ל-repo בשפה אחת יש כלים עדינים יותר שממפים בדיקות לקוד שהן מריצות (למשל <code>pytest-testmon</code>). לא משנה איזה כלי, שומרים רשת ביטחון:</p>
<ul>
<li>מריצים <strong>הכול</strong> כשקלטים גלובליים משתנים: lockfile, קונפיגורציית ה-CI, כלי ה-build, fixtures משותפים של בדיקות.</li>
<li>מריצים את כל ה-suite על main או ב-merge queue, ובלילה. Affected-only נועד לפידבק מהיר, לא למילה האחרונה.</li>
</ul>
<blockquote>💡 מהשטח: ב-monorepos גדולים, affected builds בדרך כלל חשובים יותר מהאצה גולמית. PR טיפוסי נוגע ב-2 מתוך 150 packages; להריץ 3% מהבדיקות זה רווח גדול יותר מלהאיץ את כולן ב-30%.</blockquote>`
        )
      },
      {
        h: T("Flaky tests: a metric, a quarantine and retries that report", "בדיקות flaky: מטריקה, quarantine ו-retries שמדווחים"),
        body: T(
          `<p>A flaky test fails and passes on the same commit. The root causes and fixes are in <code>pr-integration-testing</code>; here is the operating model that keeps CI trusted.</p>
<p><strong>1. Measure it.</strong> Flake rate per test = runs where it failed and then passed on retry, on the same commit, divided by its runs. Track the overall rate too: if 2% of tests are flaky, a 500-test suite almost never runs fully green on the first try.</p>
<p><strong>2. Retry with reporting, never silently.</strong> A retry should keep the build green <em>and</em> mark the test as flaky:</p>
<pre>// playwright.config.ts: passing on retry is reported as "flaky", not "passed"
export default defineConfig({ retries: process.env.CI ? 2 : 0, reporter: [["junit", { outputFile: "results.xml" }]] });

# pytest with pytest-rerunfailures; the JUnit report records each rerun
pytest --reruns 2 --reruns-delay 1 --junitxml=results.xml

# GitLab: retry a job only for infrastructure failures, not for test failures
test:
  retry: { max: 2, when: [runner_system_failure, stuck_or_timeout_failure] }</pre>
<p><strong>3. Quarantine with an owner.</strong> A test over the flake threshold is tagged and moved to a non-blocking job, gets a ticket with an owner and a deadline (for example: fix or delete within 2 weeks). The non-blocking job still runs it, so you see when it's fixed.</p>
<pre>pytest -m "not quarantine"        # blocking job
pytest -m quarantine || true      # informational job, results still collected</pre>
<blockquote>⚠️ Production tip: cap the quarantine. If it grows past a few dozen tests, it becomes a graveyard of coverage nobody notices is gone. Report its size weekly, like a bug count.</blockquote>`,
          `<p>בדיקה flaky נכשלת ועוברת על אותו commit. סיבות השורש והתיקונים נמצאים ב-<code>pr-integration-testing</code>; כאן מודל העבודה ששומר על אמון ב-CI.</p>
<p><strong>1. מודדים.</strong> Flake rate לבדיקה = ריצות שבהן היא נכשלה ואז עברה ב-retry על אותו commit, חלקי מספר הריצות שלה. עוקבים גם אחרי השיעור הכולל: אם 2% מהבדיקות flaky, suite של 500 בדיקות כמעט אף פעם לא עובר ירוק מלא בניסיון הראשון.</p>
<p><strong>2. Retry עם דיווח, אף פעם לא בשקט.</strong> Retry צריך להשאיר את ה-build ירוק <em>וגם</em> לסמן את הבדיקה כ-flaky:</p>
<pre>// playwright.config.ts: passing on retry is reported as "flaky", not "passed"
export default defineConfig({ retries: process.env.CI ? 2 : 0, reporter: [["junit", { outputFile: "results.xml" }]] });

# pytest with pytest-rerunfailures; the JUnit report records each rerun
pytest --reruns 2 --reruns-delay 1 --junitxml=results.xml

# GitLab: retry a job only for infrastructure failures, not for test failures
test:
  retry: { max: 2, when: [runner_system_failure, stuck_or_timeout_failure] }</pre>
<p><strong>3. Quarantine עם בעלים.</strong> בדיקה שעוברת את סף ה-flake מקבלת תג ועוברת ל-job שלא חוסם, מקבלת טיקט עם בעלים ותאריך יעד (למשל: לתקן או למחוק תוך שבועיים). ה-job הלא חוסם עדיין מריץ אותה, כך שרואים מתי היא תוקנה.</p>
<pre>pytest -m "not quarantine"        # blocking job
pytest -m quarantine || true      # informational job, results still collected</pre>
<blockquote>⚠️ טיפ לפרודקשן: תגביל את גודל ה-quarantine. אם הוא גדל מעבר לכמה עשרות בדיקות, הוא הופך לבית קברות של כיסוי שאף אחד לא שם לב שנעלם. מדווחים על הגודל שלו כל שבוע, כמו על מספר באגים.</blockquote>`
        )
      },
      {
        h: T("Merge queues: two green PRs can make a red main", "Merge queues: שני PRs ירוקים יכולים לייצר main אדום"),
        body: T(
          `<p>PR A renames <code>getPrice()</code> to <code>quote()</code>. PR B, branched yesterday, adds a new call to <code>getPrice()</code>. Both are green against their own base; merged together, main doesn't compile. "Require branches to be up to date" fixes it but forces every PR to rebase and re-run serially. A <strong>merge queue</strong> automates it: each queued PR is tested on top of main <em>plus every PR ahead of it</em>, and merges only if that combination is green.</p>
<pre># GitHub: the workflow must also run for the queue's temporary branches
on:
  pull_request:
  merge_group:            # without this, required checks never report and the queue stalls</pre>
<ul>
<li><strong>GitHub merge queue</strong>: creates temporary <code>gh-readonly-queue/main/...</code> branches; settings for build concurrency and group size let it test several PRs as one batch. If a group fails, the failing PR is removed and the rest are re-tested.</li>
<li><strong>GitLab merge trains</strong>: each merge request in the train runs a pipeline on the merged result with everything ahead of it; if one fails, it drops out and the pipelines behind it restart.</li>
</ul>
<p>Batching is the throughput lever: with 40 merges a day and a 15-minute pipeline, one-at-a-time queues back up; testing groups of 4 cuts the queue by about 4x, at the cost of a bisect-like retry when a group fails.</p>
<blockquote>💡 Real world: the queue is also the right place for the slow, full suite. PR pipelines run fast affected-only checks; the merge group runs everything once, on the exact code that will land on main.</blockquote>`,
          `<p>PR A משנה את השם של <code>getPrice()</code> ל-<code>quote()</code>. PR B, שנפתח מ-branch של אתמול, מוסיף קריאה חדשה ל-<code>getPrice()</code>. שניהם ירוקים מול ה-base שלהם; כשממזגים את שניהם, main לא מתקמפל. ההגדרה "Require branches to be up to date" פותרת את זה, אבל מכריחה כל PR לעשות rebase ולרוץ מחדש אחד אחרי השני. <strong>Merge queue</strong> עושה את זה אוטומטית: כל PR בתור נבדק על גבי main <em>ועוד כל ה-PRs שלפניו</em>, ונכנס רק אם השילוב הזה ירוק.</p>
<pre># GitHub: the workflow must also run for the queue's temporary branches
on:
  pull_request:
  merge_group:            # without this, required checks never report and the queue stalls</pre>
<ul>
<li><strong>Merge queue של GitHub</strong>: יוצר branches זמניים בשם <code>gh-readonly-queue/main/...</code>; הגדרות של build concurrency וגודל קבוצה נותנות לו לבדוק כמה PRs כ-batch אחד. אם קבוצה נכשלת, ה-PR שנכשל מוצא והשאר נבדקים מחדש.</li>
<li><strong>Merge trains של GitLab</strong>: כל merge request ב-train מריץ pipeline על התוצאה הממוזגת עם כל מה שלפניו; אם אחד נכשל, הוא יוצא וה-pipelines שאחריו מתחילים מחדש.</li>
</ul>
<p>Batching הוא מנוף התפוקה: עם 40 merges ביום ו-pipeline של 15 דקות, תור של אחד-אחד נערם; בדיקה בקבוצות של 4 מקצרת את התור פי 4 בערך, במחיר של ניסיון חוזר בסגנון bisect כשקבוצה נכשלת.</p>
<blockquote>💡 מהשטח: התור הוא גם המקום הנכון ל-suite המלא והאיטי. ה-pipelines של ה-PR מריצים בדיקות מהירות של affected בלבד; ה-merge group מריץ הכול פעם אחת, על הקוד המדויק שינחת על main.</blockquote>`
        )
      },
      {
        h: T("Preview environments and the cost of CI minutes", "סביבות preview והעלות של דקות CI"),
        body: T(
          `<p>An <strong>ephemeral preview environment</strong> per PR lets reviewers, designers and E2E tests hit a real deployment of exactly that commit. With Argo CD, an ApplicationSet with the pull-request generator creates one per labeled PR and deletes it when the PR closes:</p>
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
<p>The hard parts are data (seeded per-PR databases or a shared, reset-nightly staging DB) and cleanup (TTLs, scale-to-zero after hours, spot nodes, a weekly job that deletes orphaned namespaces).</p>
<p><strong>CI minutes are a real bill.</strong> Rough math: 50 engineers x 8 pushes a day x 20 runner-minutes per push (all jobs summed) x 22 working days = 176,000 minutes a month. At an illustrative $0.006-0.008 per minute for a small hosted Linux runner, that's about $1,000-1,400 a month, and larger runners, Windows and macOS multiply it. Check current pricing; it changes. The levers, in order:</p>
<ul>
<li>Cancel superseded runs (<code>concurrency</code> with <code>cancel-in-progress</code>, see <code>cicd-github-actions</code>).</li>
<li>Affected-only builds and caches: fewer minutes, not just faster ones.</li>
<li>Right-size runners: a 4x larger runner that finishes 4x faster costs the same and saves engineer time.</li>
<li>Self-hosted autoscaling runners on spot instances for heavy, steady load.</li>
</ul>`,
          `<p><strong>סביבת preview זמנית</strong> לכל PR נותנת ל-reviewers, למעצבים ולבדיקות E2E לפגוש deployment אמיתי של בדיוק ה-commit הזה. עם Argo CD, ApplicationSet עם ה-generator של pull requests יוצר סביבה לכל PR שמסומן ב-label, ומוחק אותה כשה-PR נסגר:</p>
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
<p>החלקים הקשים הם ה-data (databases עם seed לכל PR, או DB משותף של staging שמתאפס כל לילה) והניקוי (TTLs, scale-to-zero אחרי שעות העבודה, spot nodes, ו-job שבועי שמוחק namespaces יתומים).</p>
<p><strong>דקות CI הן חשבון אמיתי.</strong> חישוב גס: 50 מהנדסים, 8 pushes ביום, 20 דקות runner לכל push (כל ה-jobs ביחד), 22 ימי עבודה: 176,000 דקות בחודש. במחיר להמחשה של $0.006-0.008 לדקה ל-runner לינוקס קטן מנוהל, זה בערך $1,000-1,400 בחודש, ו-runners גדולים יותר, Windows ו-macOS מכפילים את זה. תבדוק את המחירון העדכני; הוא משתנה. המנופים, לפי הסדר:</p>
<ul>
<li>לבטל ריצות שהוחלפו (<code>concurrency</code> עם <code>cancel-in-progress</code>, ראה <code>cicd-github-actions</code>).</li>
<li>Builds של affected בלבד ו-caches: פחות דקות, לא רק דקות מהירות יותר.</li>
<li>Runners בגודל נכון: runner גדול פי 4 שמסיים פי 4 מהר עולה אותו דבר וחוסך זמן של מהנדסים.</li>
<li>Runners בניהול עצמי עם autoscaling על spot instances לעומס כבד וקבוע.</li>
</ul>`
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
    analogy: T(
      "Four kitchens cooking the same recipe. The steps are identical (prep, cook, taste, plate, serve), but one kitchen is a rented, fully equipped one where you only bring ingredients (GitHub Actions), one is a full restaurant that also grows its own vegetables (GitLab), one belongs to a big hotel chain with strict sign-offs at each station (Azure Pipelines), and one is your own kitchen that you built and must also clean, repair and secure (Jenkins). Learn the recipe once; then learn each kitchen's names for the same tools.",
      "ארבעה מטבחים שמבשלים את אותו מתכון. השלבים זהים (הכנה, בישול, טעימה, הגשה לצלחת, הגשה לשולחן), אבל מטבח אחד שכור ומאובזר ואתה רק מביא חומרי גלם (GitHub Actions), אחד הוא מסעדה מלאה שגם מגדלת את הירקות שלה (GitLab), אחד שייך לרשת מלונות גדולה עם חתימות מחמירות בכל עמדה (Azure Pipelines), ואחד הוא המטבח שבנית בעצמך וגם צריך לנקות, לתקן ולאבטח (Jenkins). לומדים את המתכון פעם אחת, ואחר כך את השמות שכל מטבח נותן לאותם כלים."
    ),
    sections: [
      {
        h: T("The pipeline and the concept map", "ה-pipeline ומפת המושגים"),
        body: T(
          `<p>The target pipeline: on every PR run tests; on <code>main</code> also build and push an image tagged with the commit SHA, deploy it to staging, wait for a human approval, then deploy the <em>same image</em> to production. (For a deep dive on one of them end to end, see <code>cicd-aws-eks-pipeline</code>; for the hosting side, <code>git-hosting-compare</code>.)</p>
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
</table>`,
          `<p>ה-pipeline שאנחנו בונים: בכל PR מריצים בדיקות; על <code>main</code> גם בונים ודוחפים image עם tag של ה-SHA של ה-commit, עושים deploy ל-staging, מחכים לאישור של בן אדם, ואז עושים deploy של <em>אותו image</em> לפרודקשן. (לצלילה מקצה לקצה באחד מהם ראה <code>cicd-aws-eks-pipeline</code>; לצד של ה-hosting ראה <code>git-hosting-compare</code>.)</p>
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
</table>`
        )
      },
      {
        h: T("GitHub Actions", "GitHub Actions"),
        body: T(
          `<pre># .github/workflows/deliver.yml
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
      - uses: actions/checkout@v5                    # pin to a commit SHA in real repos
      - uses: actions/setup-node@v5
        with: { node-version: 22, cache: npm }
      - run: npm ci &amp;&amp; npm test

  build-image:
    needs: test
    if: github.ref == 'refs/heads/main'
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v5
      - uses: aws-actions/configure-aws-credentials@v4
        with: { role-to-assume: "arn:aws:iam::111122223333:role/gha-ecr-push", aws-region: eu-west-1 }
      - uses: aws-actions/amazon-ecr-login@v2
      - uses: docker/build-push-action@v6
        with: { push: true, tags: "\${{ env.IMAGE }}:\${{ github.sha }}" }

  deploy-staging:
    needs: build-image
    runs-on: ubuntu-latest
    environment: staging
    steps:
      - uses: actions/checkout@v5
      - uses: aws-actions/configure-aws-credentials@v4
        with: { role-to-assume: "arn:aws:iam::111122223333:role/gha-deploy-staging", aws-region: eu-west-1 }
      - run: aws eks update-kubeconfig --name shop-staging
      - run: helm upgrade --install api ./chart -n shop --set image.tag=\${{ github.sha }} --wait

  deploy-prod:
    needs: deploy-staging
    runs-on: ubuntu-latest
    environment: production        # required reviewers on this environment = the approval gate
    steps:
      - uses: actions/checkout@v5
      - uses: aws-actions/configure-aws-credentials@v4
        with: { role-to-assume: "arn:aws:iam::111122223333:role/gha-deploy-prod", aws-region: eu-west-1 }
      - run: aws eks update-kubeconfig --name shop-prod
      - run: helm upgrade --install api ./chart -n shop --set image.tag=\${{ github.sha }} --wait</pre>
<p>The approval is not in the YAML: it's the <strong>required reviewers</strong> rule on the <code>production</code> environment (Settings → Environments). The AWS role's trust policy should accept only tokens whose <code>sub</code> is <code>repo:my-org/shop:environment:production</code>, so no other workflow can assume the prod role. Availability of environment protection rules for private repos depends on your plan. Deeper hardening is in <code>cicd-github-actions</code>.</p>`,
          `<pre># .github/workflows/deliver.yml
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
      - uses: actions/checkout@v5                    # pin to a commit SHA in real repos
      - uses: actions/setup-node@v5
        with: { node-version: 22, cache: npm }
      - run: npm ci &amp;&amp; npm test

  build-image:
    needs: test
    if: github.ref == 'refs/heads/main'
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v5
      - uses: aws-actions/configure-aws-credentials@v4
        with: { role-to-assume: "arn:aws:iam::111122223333:role/gha-ecr-push", aws-region: eu-west-1 }
      - uses: aws-actions/amazon-ecr-login@v2
      - uses: docker/build-push-action@v6
        with: { push: true, tags: "\${{ env.IMAGE }}:\${{ github.sha }}" }

  deploy-staging:
    needs: build-image
    runs-on: ubuntu-latest
    environment: staging
    steps:
      - uses: actions/checkout@v5
      - uses: aws-actions/configure-aws-credentials@v4
        with: { role-to-assume: "arn:aws:iam::111122223333:role/gha-deploy-staging", aws-region: eu-west-1 }
      - run: aws eks update-kubeconfig --name shop-staging
      - run: helm upgrade --install api ./chart -n shop --set image.tag=\${{ github.sha }} --wait

  deploy-prod:
    needs: deploy-staging
    runs-on: ubuntu-latest
    environment: production        # required reviewers on this environment = the approval gate
    steps:
      - uses: actions/checkout@v5
      - uses: aws-actions/configure-aws-credentials@v4
        with: { role-to-assume: "arn:aws:iam::111122223333:role/gha-deploy-prod", aws-region: eu-west-1 }
      - run: aws eks update-kubeconfig --name shop-prod
      - run: helm upgrade --install api ./chart -n shop --set image.tag=\${{ github.sha }} --wait</pre>
<p>האישור לא נמצא ב-YAML: הוא חוק ה-<strong>required reviewers</strong> על ה-environment בשם <code>production</code> (בהגדרות, תחת Environments). ה-trust policy של ה-role ב-AWS צריכה לקבל רק tokens שה-<code>sub</code> שלהם הוא <code>repo:my-org/shop:environment:production</code>, כך ששום workflow אחר לא יכול לקבל את ה-role של prod. הזמינות של חוקי הגנה על environments ב-repos פרטיים תלויה בתוכנית שלך. הקשחה לעומק נמצאת ב-<code>cicd-github-actions</code>.</p>`
        )
      },
      {
        h: T("GitLab CI (with a CI/CD component)", "GitLab CI (עם CI/CD component)"),
        body: T(
          `<pre># .gitlab-ci.yml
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
<p><code>when: manual</code> alone lets anyone with Developer access press the button. For a real approval gate, make <code>production</code> a <strong>protected environment</strong> (who may deploy) and add <strong>deployment approvals</strong> (who must approve), both paid-tier features. <strong>CI/CD components</strong> are versioned, input-driven pipeline building blocks published to the CI/CD Catalog; they replace copy-pasted <code>include</code> files with something you can pin and upgrade like a library.</p>`,
          `<pre># .gitlab-ci.yml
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
<p><code>when: manual</code> לבד נותן לכל מי שיש לו הרשאת Developer ללחוץ על הכפתור. בשביל שער אישור אמיתי, הופכים את <code>production</code> ל-<strong>protected environment</strong> (מי מורשה לעשות deploy) ומוסיפים <strong>deployment approvals</strong> (מי חייב לאשר); שתי היכולות בתוכניות בתשלום. <strong>CI/CD components</strong> הם אבני בניין של pipeline עם גרסאות ו-inputs, שמפורסמות ב-CI/CD Catalog; הן מחליפות קבצי <code>include</code> מועתקים במשהו שאפשר לנעול לגרסה ולשדרג כמו ספרייה.</p>`
        )
      },
      {
        h: T("Azure Pipelines (stages, deployment jobs, environments)", "Azure Pipelines (stages, deployment jobs, environments)"),
        body: T(
          `<pre># azure-pipelines.yml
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
<p>As in GitHub, the approval lives outside the YAML: on the <code>shop-production</code> <strong>environment</strong> you add <strong>approvals and checks</strong> (named approvers, business hours, query Azure Monitor alerts, invoke a REST API or function, required template). When the stage reaches the environment, it pauses until every check passes. The <code>deployment</code> job also records deployment history per environment. To share logic, put stages or jobs in <strong>templates</strong> in a central repo (<code>resources.repositories</code> + <code>- template: deploy.yml@templates</code>), and use a "required template" check so prod can only be deployed by pipelines that <code>extends</code> your approved template.</p>`,
          `<pre># azure-pipelines.yml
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
<p>כמו ב-GitHub, האישור חי מחוץ ל-YAML: על ה-<strong>environment</strong> בשם <code>shop-production</code> מוסיפים <strong>approvals and checks</strong> (מאשרים לפי שם, שעות עבודה, בדיקת התראות ב-Azure Monitor, קריאה ל-REST API או לפונקציה, template חובה). כשה-stage מגיע ל-environment, הוא נעצר עד שכל הבדיקות עוברות. ה-job מסוג <code>deployment</code> גם רושם היסטוריית deployments לכל environment. כדי לשתף לוגיקה, שמים stages או jobs ב-<strong>templates</strong> ב-repo מרכזי (<code>resources.repositories</code> ואז <code>- template: deploy.yml@templates</code>), ומוסיפים check של "required template" כך שאל prod אפשר לעשות deploy רק מ-pipelines שעושים <code>extends</code> ל-template המאושר שלך.</p>`
        )
      },
      {
        h: T("Jenkins (declarative Jenkinsfile)", "Jenkins (Jenkinsfile הצהרתי)"),
        body: T(
          `<pre>// Jenkinsfile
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
        container('kaniko') {
          sh '/kaniko/executor --context . --destination registry.internal/shop/api:$GIT_COMMIT'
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
<p>Notes that bite in practice:</p>
<ul>
<li><strong><code>agent none</code> at the top</strong>, agents per stage: otherwise the approval wait holds an executor or a Kubernetes pod for hours. The stage-level <code>input</code> runs before the stage's agent is allocated.</li>
<li>Use single-quoted <code>sh '...'</code> so the <em>shell</em> expands <code>$GIT_COMMIT</code>; Groovy string interpolation of secrets leaks them into logs and is flagged by Jenkins.</li>
<li>The kubeconfig credential is a long-lived secret. Prefer cloud identity on the agent pods (IRSA / EKS Pod Identity, AKS or GKE workload identity) or an OIDC plugin, so Jenkins stores no cloud keys.</li>
<li>Reuse goes into <strong>Shared Libraries</strong> (<code>@Library('pipeline-lib@v3') _</code>), versioned like code.</li>
</ul>`,
          `<pre>// Jenkinsfile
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
        container('kaniko') {
          sh '/kaniko/executor --context . --destination registry.internal/shop/api:$GIT_COMMIT'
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
<p>דברים שנושכים בפועל:</p>
<ul>
<li><strong><code>agent none</code> למעלה</strong> ו-agents לכל stage: אחרת ההמתנה לאישור מחזיקה executor או Pod של Kubernetes לשעות. ה-<code>input</code> ברמת ה-stage רץ לפני שה-agent של ה-stage מוקצה.</li>
<li>משתמשים ב-<code>sh '...'</code> עם גרשיים בודדים כדי שה-<em>shell</em> ירחיב את <code>$GIT_COMMIT</code>; אינטרפולציה של secrets במחרוזות Groovy מדליפה אותם ללוגים, ו-Jenkins מתריע על זה.</li>
<li>ה-credential של ה-kubeconfig הוא secret ארוך טווח. עדיף זהות ענן על ה-Pod-ים של ה-agents (IRSA או EKS Pod Identity, workload identity ב-AKS או ב-GKE) או plugin של OIDC, כך ש-Jenkins לא שומר מפתחות ענן.</li>
<li>שימוש חוזר נכנס ל-<strong>Shared Libraries</strong> (<code>@Library('pipeline-lib@v3') _</code>), עם גרסאות כמו קוד.</li>
</ul>`
        )
      },
      {
        h: T("When to choose which", "מתי לבחור מה"),
        body: T(
          `<table>
<tr><th>Choose</th><th>When</th><th>Watch out for</th></tr>
<tr><td><strong>GitHub Actions</strong></td><td>Code is on GitHub; you want zero CI servers to run, the biggest marketplace and first-class OIDC</td><td>Third-party actions are supply-chain risk (pin by SHA); hosted-minute costs at scale; protection-rule availability by plan</td></tr>
<tr><td><strong>GitLab CI</strong></td><td>You want one platform for SCM, CI, registry, security scanning and environments; or self-managed / air-gapped installs</td><td>Approvals and many security features are in paid tiers; one big YAML needs <code>include</code>/components discipline</td></tr>
<tr><td><strong>Azure Pipelines</strong></td><td>Azure DevOps shop (Boards, Repos, Artifacts); rich environment checks; Windows and .NET heavy builds; strong Entra ID integration</td><td>New features increasingly land in GitHub first; check the roadmap before starting greenfield work</td></tr>
<tr><td><strong>Jenkins</strong></td><td>Existing large investment, unusual on-prem hardware or network needs, full control over everything</td><td>You operate it: controller HA, backups, plugin upgrades, frequent security advisories, Groovy sandbox; the hidden cost is people</td></tr>
</table>
<p>Two rules beat any feature table:</p>
<ul>
<li><strong>Put CI next to your code and identity.</strong> OIDC, required checks, PR status and permissions are smoothest when the CI and the repo host are the same product.</li>
<li><strong>Keep the logic portable.</strong> Make each step a script or Make target (<code>make test</code>, <code>make image</code>, <code>./deploy.sh staging</code>) that the YAML only calls. Then a platform migration is translating 80 lines of YAML, not rewriting your delivery process, and developers can run the same steps locally.</li>
</ul>
<blockquote>💡 Real world: migrations between CI platforms usually go repo by repo, running both systems in parallel for a while (the old one stays the required check until the new one has been green for a few weeks). GitHub's Actions Importer can translate Azure DevOps, GitLab and Jenkins pipelines as a starting point; expect to hand-fix secrets, approvals and custom plugins.</blockquote>`,
          `<table>
<tr><th>בוחרים</th><th>מתי</th><th>להיזהר מ</th></tr>
<tr><td><strong>GitHub Actions</strong></td><td>הקוד ב-GitHub; רוצים אפס שרתי CI לתפעל, את ה-marketplace הכי גדול ו-OIDC מהשורה הראשונה</td><td>Actions של צד שלישי הן סיכון supply chain (נועלים לפי SHA); עלות דקות מנוהלות בקנה מידה; זמינות חוקי ההגנה לפי תוכנית</td></tr>
<tr><td><strong>GitLab CI</strong></td><td>רוצים פלטפורמה אחת ל-SCM, CI, registry, סריקות אבטחה ו-environments; או התקנה בניהול עצמי או מנותקת מהרשת</td><td>אישורים והרבה יכולות אבטחה נמצאים בתוכניות בתשלום; YAML אחד גדול דורש משמעת של <code>include</code> ו-components</td></tr>
<tr><td><strong>Azure Pipelines</strong></td><td>ארגון שעובד עם Azure DevOps (Boards, Repos, Artifacts); בדיקות עשירות על environments; builds כבדים של Windows ו-.NET; אינטגרציה חזקה עם Entra ID</td><td>פיצ'רים חדשים נוחתים יותר ויותר קודם ב-GitHub; תבדוק את ה-roadmap לפני שמתחילים פרויקט חדש</td></tr>
<tr><td><strong>Jenkins</strong></td><td>השקעה קיימת גדולה, צרכי חומרה או רשת חריגים ב-on-prem, שליטה מלאה בהכול</td><td>אתה מתפעל אותו: HA ל-controller, גיבויים, שדרוגי plugins, הודעות אבטחה תכופות, Groovy sandbox; העלות הנסתרת היא אנשים</td></tr>
</table>
<p>שני כללים חשובים יותר מכל טבלת פיצ'רים:</p>
<ul>
<li><strong>שמים את ה-CI ליד הקוד והזהויות.</strong> OIDC, required checks, סטטוס על ה-PR והרשאות עובדים הכי חלק כשה-CI וה-repo הם אותו מוצר.</li>
<li><strong>שומרים את הלוגיקה ניידת.</strong> הופכים כל שלב לסקריפט או ל-target של Make (<code>make test</code>, <code>make image</code>, <code>./deploy.sh staging</code>) שה-YAML רק קורא לו. ככה מיגרציה בין פלטפורמות היא תרגום של 80 שורות YAML, לא כתיבה מחדש של תהליך ה-delivery, ומפתחים יכולים להריץ את אותם שלבים מקומית.</li>
</ul>
<blockquote>💡 מהשטח: מיגרציות בין פלטפורמות CI בדרך כלל עוברות repo אחרי repo, עם שתי המערכות רצות במקביל לתקופה (הישנה נשארת ה-check הנדרש עד שהחדשה ירוקה כמה שבועות). ה-Actions Importer של GitHub יכול לתרגם pipelines של Azure DevOps, GitLab ו-Jenkins כנקודת התחלה; תצפה לתקן ידנית secrets, אישורים ו-plugins מותאמים.</blockquote>`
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
