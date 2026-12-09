/* Expert Mindset (track "mastery"): how experienced engineers debug, monitor, run Kubernetes and think.
   Meta level: method and judgment, linking to the hands-on lessons in other tracks. */
window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };
INFRA.paths = INFRA.paths || [];

// ------------------------------------------------------------------ 1. A debugging method that converges
INFRA.lessons.push({
  id: "mind-debugging-method",
  track: "mastery",
  order: 1,
  icon: "🧭",
  level: 2,
  minutes: 16,
  title: { en: "A Debugging Method That Always Converges", he: "שיטת דיבאג שתמיד מתכנסת" },
  tldr: {
    en: "Reproduce, observe before you touch, ask what changed, write a hypothesis that a single check can kill, then binary-search the system (time, layers, hosts, versions) changing one thing at a time and writing every step down. Guessing feels fast; the method is faster.",
    he: "משחזרים, מסתכלים לפני שנוגעים, שואלים מה השתנה, כותבים השערה שבדיקה אחת יכולה להפיל, ואז עושים חיפוש בינארי על המערכת (זמן, שכבות, שרתים, גרסאות), משנים דבר אחד בכל פעם ורושמים כל צעד. ניחושים מרגישים מהירים; השיטה מהירה יותר."
  },
  analogy: {
    en: "A good detective doesn't arrest the first suspect who looks nervous. She secures the crime scene before anyone moves the furniture (observe before touching), asks who came and went that night (what changed), and eliminates suspects with alibis one by one (falsifiable hypotheses). The junior detective who 'has a feeling' sometimes gets lucky; the method closes every case, including the weird ones.",
    he: "בלש טוב לא עוצר את החשוד הראשון שנראה לחוץ. הוא סוגר את זירת הפשע לפני שמישהו מזיז רהיטים (מסתכלים לפני שנוגעים), שואל מי נכנס ויצא באותו לילה (מה השתנה), ומוריד חשודים עם אליבי אחד אחרי השני (השערות שאפשר להפריך). הבלש הצעיר שיש לו 'תחושה' לפעמים מצליח במזל; השיטה סוגרת כל תיק, כולל המוזרים."
  },
  sections: [
    {
      h: { en: "Step 0: reproduce, scope, and observe before you touch", he: "שלב 0: לשחזר, לתחום, ולהסתכל לפני שנוגעים" },
      body: {
        en: `<p>The first instinct under pressure is to <em>do</em> something: restart the Pod, scale up, roll back. Experts spend the first 2-5 minutes doing the opposite: they <strong>look</strong>. A restart destroys evidence: heap state, stuck threads, open connections, the exact log lines before the crash.</p>
<p>Three questions define the problem before anyone types a fix:</p>
<ul>
<li><strong>What exactly is wrong?</strong> "Checkout is slow" is not a symptom. "p99 of <code>POST /checkout</code> went from 180 ms to 2.4 s, error rate flat" is.</li>
<li><strong>Who is affected?</strong> All users or one tenant? One region, one AZ, one Pod, one browser? Scope cuts the search space more than any tool.</li>
<li><strong>Since when?</strong> An exact start time (14:05, not "this afternoon") is the key that unlocks "what changed?".</li>
</ul>
<p>Then capture evidence <em>before</em> mitigating, as long as it costs seconds and not user pain:</p>
<pre>kubectl get pods -o wide -l app=checkout &gt; /tmp/inc/pods.txt
kubectl logs deploy/checkout --since=30m --all-containers &gt; /tmp/inc/logs.txt
kubectl top pods -l app=checkout &gt; /tmp/inc/top.txt
# one stuck process? grab its stacks first (Python / JVM / Go)
py-spy dump --pid 1            # or: jcmd 1 Thread.print / curl :6060/debug/pprof/goroutine?debug=2</pre>
<p>Can you reproduce it on demand? A single <code>curl</code> that shows the slow response is worth more than ten graphs, because you can now test every hypothesis in seconds.</p>
<blockquote>⚠️ Production tip: "observe first" never means "let users bleed while you investigate". If the impact is big and a safe mitigation exists (rollback, failover, drain one bad node), grab 60 seconds of evidence and mitigate. Root cause can wait; customers can't.</blockquote>`,
        he: `<p>האינסטינקט הראשון תחת לחץ הוא <em>לעשות</em> משהו: restart ל-Pod, להגדיל replicas, rollback. מומחים מבלים את 2-5 הדקות הראשונות בדיוק בהפך: הם <strong>מסתכלים</strong>. restart מוחק ראיות: מצב ה-heap, threads תקועים, חיבורים פתוחים, שורות הלוג המדויקות לפני הקריסה.</p>
<p>שלוש שאלות מגדירות את הבעיה לפני שמישהו מקליד תיקון:</p>
<ul>
<li><strong>מה בדיוק שבור?</strong> "ה-checkout איטי" זה לא סימפטום. "ה-p99 של <code>POST /checkout</code> עלה מ-180 ms ל-2.4 s, שיעור השגיאות לא זז" זה כן.</li>
<li><strong>מי מושפע?</strong> כל המשתמשים או tenant אחד? region אחד, AZ אחד, Pod אחד, דפדפן אחד? תיחום מקטין את מרחב החיפוש יותר מכל כלי.</li>
<li><strong>ממתי?</strong> שעת התחלה מדויקת (14:05, לא "אחר הצהריים") היא המפתח שפותח את השאלה "מה השתנה?".</li>
</ul>
<p>ואז אוספים ראיות <em>לפני</em> שמתקנים, כל עוד זה עולה שניות ולא כאב למשתמשים:</p>
<pre>kubectl get pods -o wide -l app=checkout &gt; /tmp/inc/pods.txt
kubectl logs deploy/checkout --since=30m --all-containers &gt; /tmp/inc/logs.txt
kubectl top pods -l app=checkout &gt; /tmp/inc/top.txt
# one stuck process? grab its stacks first (Python / JVM / Go)
py-spy dump --pid 1            # or: jcmd 1 Thread.print / curl :6060/debug/pprof/goroutine?debug=2</pre>
<p>אפשר לשחזר את זה לפי דרישה? <code>curl</code> אחד שמראה את התגובה האיטית שווה יותר מעשרה גרפים, כי עכשיו אפשר לבדוק כל השערה תוך שניות.</p>
<blockquote>⚠️ טיפ לפרודקשן: "להסתכל קודם" אף פעם לא אומר לתת למשתמשים לדמם בזמן שאתה חוקר. אם ההשפעה גדולה ויש mitigation בטוח (rollback, failover, להוציא node אחד רע), תאסוף 60 שניות של ראיות ותעצור את הדימום. ה-root cause יכול לחכות; הלקוחות לא.</blockquote>`
      }
    },
    {
      h: { en: "\"What changed?\": the question that solves most incidents", he: "\"מה השתנה?\": השאלה שפותרת את רוב התקלות" },
      body: {
        en: `<p>Google's SRE book puts it bluntly: roughly <strong>70% of outages are caused by changes to a live system</strong>. A system that worked yesterday and is broken today almost always had something change in between. Experts ask "what changed at 14:05?" before they ask "what's wrong with the code?".</p>
<p>Changes hide in more places than the deploy log. Walk the list:</p>
<table>
<tr><th>Kind of change</th><th>Where to look</th></tr>
<tr><td>Code deploys</td><td><code>kubectl rollout history deploy/checkout</code>, <code>helm history checkout</code>, Argo CD app history, CI pipeline log</td></tr>
<tr><td>Config & feature flags</td><td>ConfigMap/Secret diffs in Git, the flag service's audit log</td></tr>
<tr><td>Infrastructure</td><td>Node pool upgrades, Kubernetes version, CNI/mesh upgrades, cloud audit log (<code>aws cloudtrail lookup-events --start-time ...</code>)</td></tr>
<tr><td>Dependencies</td><td>A downstream service deployed, a vendor API degraded (check their status page), a library pulled in by a rebuild</td></tr>
<tr><td>Traffic & data</td><td>A marketing push, one big customer importing 2 M rows, a bot, a new query shape</td></tr>
<tr><td>Time itself</td><td>A cert expired, a cron job started, a cache TTL expired everywhere at once, DST, end of month batch, disk finally filled</td></tr>
</table>
<p>The quickest trick: put deploy annotations on every dashboard. When the latency line jumps exactly on a vertical "deploy checkout v412" marker, you have your first suspect in two seconds.</p>
<blockquote>💡 Real world: "nothing changed" is the most common false statement in incidents. Someone rotated a secret, a dependency rolled out, a node pool auto-upgraded overnight. If the timeline shows nothing, widen the search to the teams you depend on, not just your own repo.</blockquote>`,
        he: `<p>ספר ה-SRE של Google אומר את זה ישר: בערך <strong>70% מההשבתות נגרמות משינויים במערכת חיה</strong>. מערכת שעבדה אתמול ושבורה היום כמעט תמיד עברה שינוי באמצע. מומחים שואלים "מה השתנה ב-14:05?" לפני שהם שואלים "מה לא בסדר בקוד?".</p>
<p>שינויים מסתתרים ביותר מקומות מאשר ה-deploy log. עוברים על הרשימה:</p>
<table>
<tr><th>סוג שינוי</th><th>איפה מחפשים</th></tr>
<tr><td>Deploy של קוד</td><td><code>kubectl rollout history deploy/checkout</code>, <code>helm history checkout</code>, ה-history של Argo CD, הלוג של ה-CI</td></tr>
<tr><td>Config ו-feature flags</td><td>diff של ConfigMap/Secret ב-Git, ה-audit log של שירות ה-flags</td></tr>
<tr><td>תשתית</td><td>שדרוג node pool, גרסת Kubernetes, שדרוג CNI או mesh, ה-audit log של הענן (<code>aws cloudtrail lookup-events --start-time ...</code>)</td></tr>
<tr><td>תלויות</td><td>שירות downstream שעשה deploy, API של ספק שנפגע (בודקים את ה-status page שלו), ספרייה שנכנסה ב-rebuild</td></tr>
<tr><td>Traffic ונתונים</td><td>קמפיין שיווקי, לקוח גדול שמייבא 2 מיליון שורות, bot, צורת query חדשה</td></tr>
<tr><td>הזמן עצמו</td><td>תעודה שפגה, cron שהתחיל, TTL של cache שפג בכל המקומות בבת אחת, מעבר שעון, batch של סוף חודש, דיסק שסוף סוף התמלא</td></tr>
</table>
<p>הטריק הכי מהיר: annotations של deploy על כל דשבורד. כשקו ה-latency קופץ בדיוק על הסימון האנכי של "deploy checkout v412", יש לך חשוד ראשון תוך שתי שניות.</p>
<blockquote>💡 מהשטח: "שום דבר לא השתנה" הוא המשפט השגוי הנפוץ ביותר בתקלות. מישהו החליף secret, תלות עשתה rollout, node pool התעדכן אוטומטית בלילה. אם ציר הזמן שלך ריק, תרחיב את החיפוש לצוותים שאתה תלוי בהם, לא רק ל-repo שלך.</blockquote>`
      }
    },
    {
      h: { en: "Hypotheses you can kill, one change at a time, all written down", he: "השערות שאפשר להפיל, שינוי אחד בכל פעם, והכול כתוב" },
      body: {
        en: `<p>A hypothesis is only useful if a single check can prove it <strong>wrong</strong>. "Something's off with the database" can never be disproved. Compare:</p>
<pre>H1: The connection pool is exhausted.
    Predicts: pool_active == pool_max (20) and pool_waiting &gt; 0 since 14:05.
    Check:    the hikaricp_connections_pending metric, or the app's /metrics.
    Kill if:  pending == 0 during the spike.

H2: A slow query from the new release.
    Predicts: pg_stat_statements shows a query whose mean_exec_time jumped at 14:05.
    Kill if:  top queries look the same as yesterday.</pre>
<p>Experts keep <strong>two or three hypotheses alive</strong> at once (like a doctor's differential diagnosis) and look for the check that splits them. Pool waiting high + DB queries fast = the pool is too small or connections are leaking. Pool waiting high + one query 40x slower = the query holds connections longer. One check, two hypotheses resolved.</p>
<p>Then the discipline rules:</p>
<ul>
<li><strong>Change one thing at a time.</strong> Bumping the pool size and rolling back and adding replicas together means you'll never know what helped, and you can't safely undo.</li>
<li><strong>Predict before you act.</strong> "If I roll back, p99 should drop below 300 ms within 3 minutes." If it doesn't, your model of the system is wrong: that's information.</li>
<li><strong>Write it down</strong> in the incident channel with timestamps: <code>14:22 H1 killed: pending=0. 14:26 H2: query X mean 12ms → 480ms since 14:05.</code> This stops the team from re-checking the same thing, lets new people join in 30 seconds, and writes your postmortem timeline for free.</li>
</ul>
<blockquote>💡 Real world: when you're stuck for 20+ minutes, list your assumptions out loud ("the config is what Git says", "all Pods run the same image", "DNS returns the new IP"). Verify each with a command. The bug usually lives inside the assumption nobody checked.</blockquote>`,
        he: `<p>השערה שווה משהו רק אם בדיקה אחת יכולה להוכיח שהיא <strong>שגויה</strong>. את "משהו לא בסדר עם ה-DB" אי אפשר להפריך אף פעם. תשווה:</p>
<pre>H1: The connection pool is exhausted.
    Predicts: pool_active == pool_max (20) and pool_waiting &gt; 0 since 14:05.
    Check:    the hikaricp_connections_pending metric, or the app's /metrics.
    Kill if:  pending == 0 during the spike.

H2: A slow query from the new release.
    Predicts: pg_stat_statements shows a query whose mean_exec_time jumped at 14:05.
    Kill if:  top queries look the same as yesterday.</pre>
<p>מומחים מחזיקים <strong>שתיים או שלוש השערות בחיים</strong> בו זמנית (כמו אבחנה מבדלת של רופא) ומחפשים את הבדיקה שמפרידה ביניהן. הרבה ממתינים ב-pool ו-queries מהירים ב-DB? ה-pool קטן מדי או שיש דליפת חיבורים. הרבה ממתינים ו-query אחד איטי פי 40? ה-query מחזיק חיבורים יותר זמן. בדיקה אחת, שתי השערות הוכרעו.</p>
<p>ואז כללי המשמעת:</p>
<ul>
<li><strong>משנים דבר אחד בכל פעם.</strong> להגדיל את ה-pool, לעשות rollback ולהוסיף replicas ביחד אומר שלעולם לא תדע מה עזר, ושאי אפשר לבטל בבטחה.</li>
<li><strong>מנבאים לפני שפועלים.</strong> "אם אעשה rollback, ה-p99 אמור לרדת מתחת ל-300 ms תוך 3 דקות." אם זה לא קורה, המודל שלך של המערכת שגוי: גם זה מידע.</li>
<li><strong>כותבים הכול</strong> בערוץ התקלה עם שעות: <code>14:22 H1 killed: pending=0. 14:26 H2: query X mean 12ms → 480ms since 14:05.</code> זה מונע מהצוות לבדוק את אותו דבר פעמיים, מאפשר לאנשים חדשים להצטרף תוך 30 שניות, וכותב לך את ה-timeline של ה-postmortem בחינם.</li>
</ul>
<blockquote>💡 מהשטח: כשאתה תקוע יותר מ-20 דקות, תגיד בקול את ההנחות שלך ("ה-config הוא מה שכתוב ב-Git", "כל ה-Pods מריצים את אותו image", "ה-DNS מחזיר את ה-IP החדש"). תאמת כל אחת עם פקודה. הבאג בדרך כלל גר בתוך ההנחה שאף אחד לא בדק.</blockquote>`
      }
    },
    {
      h: { en: "Binary search the system: time, layers, hosts, versions", he: "חיפוש בינארי על המערכת: זמן, שכבות, שרתים, גרסאות" },
      body: {
        en: `<p>When you have no idea where the bug is, don't read everything: <strong>cut the space in half</strong> and ask which half is broken. 1,000 commits take 10 halvings; 64 Pods take 6. Every axis of the system can be bisected:</p>
<table>
<tr><th>Axis</th><th>The halving question</th><th>Tool</th></tr>
<tr><td>Time / commits</td><td>Was it good at commit A and bad at B?</td><td><code>git bisect run ./repro.sh</code></td></tr>
<tr><td>Layers</td><td>Does it fail below or above TLS?</td><td>the layer walk below</td></tr>
<tr><td>Hosts</td><td>All Pods or one? One node? One AZ?</td><td><code>sum by (pod)</code> / <code>by (zone)</code> in PromQL</td></tr>
<tr><td>Versions</td><td>Canary bad, stable good?</td><td>split metrics by <code>version</code> label</td></tr>
<tr><td>Inputs</td><td>One tenant, one endpoint, one payload size?</td><td>group logs by field with <code>jq</code></td></tr>
</table>
<p><strong>The layer walk.</strong> For "the service is broken", walk the request path from the bottom, one command per layer. The first layer that fails is where you dig:</p>
<pre># 1. DNS: does the name resolve, to the IP you expect?
dig +short api.shop.com
# 2. TCP: does the port accept connections?
nc -vz -w 3 10.0.4.17 443
# 3. TLS: valid cert, right name, not expired?
openssl s_client -connect api.shop.com:443 -servername api.shop.com &lt;/dev/null 2&gt;/dev/null | openssl x509 -noout -subject -enddate
# 4. HTTP: status code and where the time goes
curl -s -o /dev/null -w 'dns=%{time_namelookup} tcp=%{time_connect} tls=%{time_appconnect} ttfb=%{time_starttransfer} total=%{time_total} code=%{http_code}\\n' https://api.shop.com/health
# 5. App: logs and metrics of the handler
# 6. DB: the slow query itself (pg_stat_statements, EXPLAIN ANALYZE)</pre>
<p>Read step 4 carefully: if <code>ttfb</code> is 2.3 s but <code>tls</code> is 0.04 s, the network is fine and the time is spent inside the app or below it. One line of <code>curl</code> just eliminated three layers.</p>
<blockquote>💡 Real world: "one Pod out of 30 is bad" is the most valuable finding in an incident. It means the code is fine (the other 29 run it) and the problem is local: that node, that AZ, that Pod's warm cache, or that Pod's stuck connection. Compare the bad one with a good one, field by field.</blockquote>`,
        he: `<p>כשאין לך מושג איפה הבאג, לא קוראים הכול: <strong>חוצים את המרחב לשניים</strong> ושואלים איזה חצי שבור. 1,000 commits נגמרים ב-10 חציות; 64 Pods ב-6. כל ציר של המערכת אפשר לחצות:</p>
<table>
<tr><th>ציר</th><th>שאלת החצייה</th><th>כלי</th></tr>
<tr><td>זמן / commits</td><td>זה היה טוב ב-commit A ורע ב-B?</td><td><code>git bisect run ./repro.sh</code></td></tr>
<tr><td>שכבות</td><td>זה נכשל מתחת ל-TLS או מעליו?</td><td>ה-layer walk למטה</td></tr>
<tr><td>שרתים</td><td>כל ה-Pods או אחד? node אחד? AZ אחד?</td><td><code>sum by (pod)</code> / <code>by (zone)</code> ב-PromQL</td></tr>
<tr><td>גרסאות</td><td>ה-canary רע וה-stable טוב?</td><td>פיצול מטריקות לפי label של <code>version</code></td></tr>
<tr><td>קלטים</td><td>tenant אחד, endpoint אחד, גודל payload אחד?</td><td>קיבוץ לוגים לפי שדה עם <code>jq</code></td></tr>
</table>
<p><strong>ה-layer walk.</strong> כשאומרים "השירות שבור", הולכים במסלול הבקשה מלמטה, פקודה אחת לכל שכבה. השכבה הראשונה שנכשלת היא המקום לחפור בו:</p>
<pre># 1. DNS: does the name resolve, to the IP you expect?
dig +short api.shop.com
# 2. TCP: does the port accept connections?
nc -vz -w 3 10.0.4.17 443
# 3. TLS: valid cert, right name, not expired?
openssl s_client -connect api.shop.com:443 -servername api.shop.com &lt;/dev/null 2&gt;/dev/null | openssl x509 -noout -subject -enddate
# 4. HTTP: status code and where the time goes
curl -s -o /dev/null -w 'dns=%{time_namelookup} tcp=%{time_connect} tls=%{time_appconnect} ttfb=%{time_starttransfer} total=%{time_total} code=%{http_code}\\n' https://api.shop.com/health
# 5. App: logs and metrics of the handler
# 6. DB: the slow query itself (pg_stat_statements, EXPLAIN ANALYZE)</pre>
<p>תקרא את שלב 4 בעיון: אם ה-<code>ttfb</code> הוא 2.3 s אבל ה-<code>tls</code> הוא 0.04 s, הרשת בסדר והזמן הולך בתוך האפליקציה או מתחתיה. שורה אחת של <code>curl</code> בדיוק פסלה שלוש שכבות.</p>
<blockquote>💡 מהשטח: "Pod אחד מתוך 30 רע" הוא הממצא הכי שווה בתקלה. זה אומר שהקוד בסדר (29 האחרים מריצים אותו) והבעיה מקומית: ה-node הזה, ה-AZ הזה, ה-cache החם של ה-Pod הזה, או חיבור תקוע שלו. משווים את הרע לטוב, שדה אחרי שדה.</blockquote>`
      }
    },
    {
      h: { en: "A worked example: checkout p99 from 180 ms to 2.4 s", he: "דוגמה מלאה: ה-p99 של checkout מ-180 ms ל-2.4 s" },
      body: {
        en: `<p><strong>14:09</strong> page: checkout SLO burn rate 14x. Error rate is flat, latency isn't. Scope: all regions? Only <code>eu-west-1</code>. All Pods? Let's look:</p>
<pre>sum by (pod) (rate(http_server_duration_seconds_bucket{route="/checkout",le="1"}[5m]))
  / sum by (pod) (rate(http_server_duration_seconds_count{route="/checkout"}[5m]))
# result: every Pod is slow, not just one  -&gt; not a node problem</pre>
<p><strong>14:12</strong> What changed? <code>kubectl rollout history</code>: last checkout deploy was yesterday. Argo CD: nothing. But the payments team's channel shows "payments-api v88 rolled out 14:03 in eu-west-1". Suspect.</p>
<p><strong>14:14</strong> Layer walk from inside a checkout Pod, toward payments:</p>
<pre>$ kubectl debug -it checkout-6c8f-x2 --image=nicolaka/netshoot --target=app -- \\
    curl -s -o /dev/null -w 'tcp=%{time_connect} tls=%{time_appconnect} ttfb=%{time_starttransfer}\\n' \\
    https://payments-api.payments.svc.cluster.local/v1/health
tcp=0.001 tls=0.009 ttfb=2.210</pre>
<p>Network and TLS are fast; payments takes 2.2 s to answer. Hypothesis H3: "payments v88 is slow". Prediction: payments' own p99 jumped at 14:03 and rolling back v88 fixes checkout within 5 minutes. Kill if: payments' p99 was flat.</p>
<p><strong>14:17</strong> Payments' dashboard: p99 from 90 ms to 2.1 s at 14:04. Confirmed. Payments team rolls back. <strong>14:22</strong> checkout p99 back to 190 ms. Written in the channel with timestamps; root cause (a missing index in v88's new query) is found the next morning, calmly.</p>
<blockquote>💡 Real world: notice what didn't happen. Nobody restarted checkout, nobody scaled it to 60 replicas (which would have <em>added</em> load on the slow payments service), and nobody spent an hour reading checkout's code. Scope, "what changed", one layer walk and one falsifiable prediction: 13 minutes.</blockquote>`,
        he: `<p><strong>14:09</strong> page: burn rate של 14x על ה-SLO של checkout. שיעור השגיאות לא זז, ה-latency כן. תיחום: כל ה-regions? רק <code>eu-west-1</code>. כל ה-Pods? בודקים:</p>
<pre>sum by (pod) (rate(http_server_duration_seconds_bucket{route="/checkout",le="1"}[5m]))
  / sum by (pod) (rate(http_server_duration_seconds_count{route="/checkout"}[5m]))
# result: every Pod is slow, not just one  -&gt; not a node problem</pre>
<p><strong>14:12</strong> מה השתנה? <code>kubectl rollout history</code>: ה-deploy האחרון של checkout היה אתמול. Argo CD: כלום. אבל בערוץ של צוות התשלומים כתוב "payments-api v88 rolled out 14:03 in eu-west-1". חשוד.</p>
<p><strong>14:14</strong> layer walk מתוך Pod של checkout לכיוון payments:</p>
<pre>$ kubectl debug -it checkout-6c8f-x2 --image=nicolaka/netshoot --target=app -- \\
    curl -s -o /dev/null -w 'tcp=%{time_connect} tls=%{time_appconnect} ttfb=%{time_starttransfer}\\n' \\
    https://payments-api.payments.svc.cluster.local/v1/health
tcp=0.001 tls=0.009 ttfb=2.210</pre>
<p>הרשת וה-TLS מהירים; payments לוקח 2.2 s לענות. השערה H3: "גרסה v88 של payments איטית". ניבוי: ה-p99 של payments עצמו קפץ ב-14:03, ו-rollback של v88 יתקן את checkout תוך 5 דקות. מפילים אם: ה-p99 של payments היה שטוח.</p>
<p><strong>14:17</strong> הדשבורד של payments: ה-p99 עלה מ-90 ms ל-2.1 s ב-14:04. מאומת. צוות התשלומים עושה rollback. <strong>14:22</strong> ה-p99 של checkout חזר ל-190 ms. הכול כתוב בערוץ עם שעות; ה-root cause (index חסר ל-query חדש ב-v88) נמצא למחרת בבוקר, בנחת.</p>
<blockquote>💡 מהשטח: שים לב מה לא קרה. אף אחד לא עשה restart ל-checkout, אף אחד לא הגדיל אותו ל-60 replicas (מה שהיה <em>מוסיף</em> עומס על payments האיטי), ואף אחד לא בילה שעה בקריאת הקוד של checkout. תיחום, "מה השתנה", layer walk אחד וניבוי אחד שאפשר להפריך: 13 דקות.</blockquote>`
      }
    }
  ],
  diagram: "symptom -> scope (who / where / since when) -> what changed? -> hypotheses H1 H2 H3\n                                                         |\n           one check that kills one  <-----------------------+\n                     |\n        bisect: time | layers (DNS > TCP > TLS > HTTP > app > DB) | hosts | versions\n                     |\n        change ONE thing -> predicted result? -> write it down -> repeat",
  handsOn: [
    { cmd: "curl -s -o /dev/null -w 'dns=%{time_namelookup} tcp=%{time_connect} tls=%{time_appconnect} ttfb=%{time_starttransfer} total=%{time_total}\\n' https://example.org/",
      what: { en: "Split one request's time across DNS, TCP, TLS and server think-time. The biggest jump tells you which layer to dig into.", he: "מפרקים את הזמן של בקשה אחת ל-DNS, TCP, TLS וזמן החשיבה של השרת. הקפיצה הכי גדולה אומרת לך באיזו שכבה לחפור." } },
    { cmd: "git bisect start HEAD v1.4.0 && git bisect run ./repro.sh",
      what: { en: "Let git find the commit that broke things: repro.sh exits 0 when good and 1 when bad; 1,000 commits take about 10 runs.", he: "נותנים ל-git למצוא את ה-commit ששבר: repro.sh יוצא עם 0 כשטוב ועם 1 כשרע; 1,000 commits לוקחים בערך 10 הרצות." } },
    { cmd: "kubectl rollout history deploy/checkout && kubectl get events -A --sort-by=.lastTimestamp | tail -30",
      what: { en: "The 30-second 'what changed?' check: recent revisions and the latest cluster events.", he: "בדיקת 'מה השתנה?' של 30 שניות: ה-revisions האחרונים וה-events האחרונים בקלאסטר." } },
    { cmd: "kubectl logs deploy/checkout --since=15m | jq -r 'select(.status>=500) | .pod' | sort | uniq -c | sort -rn",
      what: { en: "Bisect by host: are the 5xx spread across all Pods or concentrated in one?", he: "חצייה לפי שרת: ה-5xx מפוזרים על כל ה-Pods או מרוכזים באחד?" } }
  ],
  mnemonic: {
    en: "\"Look, Change?, Kill, Halve, One, Write\": look before touching, ask what changed, write a hypothesis you can kill, halve the search space, change one thing, write it down.",
    he: "\"מסתכלים, מה השתנה, מפילים, חוצים, אחד, כותבים\": מסתכלים לפני שנוגעים, שואלים מה השתנה, השערה שאפשר להפיל, חוצים את המרחב, משנים דבר אחד, כותבים הכול."
  },
  pitfalls: [
    { en: "Restarting first. The Pod comes back healthy, the incident 'resolves', the evidence is gone, and the bug returns at 3 AM. Grab logs --previous and a stack dump before the restart.", he: "restart קודם כל. ה-Pod חוזר בריא, התקלה 'נפתרת', הראיות נעלמו, והבאג חוזר ב-3 בלילה. תשמור logs --previous ו-stack dump לפני ה-restart." },
    { en: "Changing three things at once. Even if it helps, you don't know which change did it, so you can't write a real fix or safely undo the other two.", he: "לשנות שלושה דברים בבת אחת. גם אם זה עוזר, אתה לא יודע איזה שינוי עשה את זה, אז אי אפשר לכתוב תיקון אמיתי או לבטל בבטחה את השניים האחרים." },
    { en: "Hypotheses that can't fail ('the network is flaky'). If no result of a check would make you drop it, it's a mood, not a hypothesis.", he: "השערות שלא יכולות להיכשל ('הרשת לא יציבה'). אם אין תוצאה של בדיקה שתגרום לך לוותר עליה, זה מצב רוח, לא השערה." },
    { en: "Scaling up a slow service by reflex. If the bottleneck is downstream (a DB, a payments API), more replicas send more load to the thing that's already drowning.", he: "להגדיל replicas לשירות איטי מתוך רפלקס. אם צוואר הבקבוק נמצא downstream (DB, API של תשלומים), עוד replicas שולחים עוד עומס למי שכבר טובע." }
  ],
  interview: [
    { q: { en: "Walk me through how you debug an issue you've never seen before.", he: "תסביר לי איך אתה מדבג תקלה שלא ראית אף פעם." },
      a: { en: "First I define and scope the symptom: what exactly, who's affected, since when. If impact is high I capture a minute of evidence and mitigate. Then I ask what changed around the start time: deploys, config, infra, dependencies, traffic, time-based events. I form two or three falsifiable hypotheses and pick the check that separates them. If I have no lead, I bisect: one Pod or all, one zone or all, which layer fails first in a DNS-TCP-TLS-HTTP-app-DB walk, and git bisect across commits. I change one thing at a time, predict the result before acting, and write every step with timestamps in the incident channel.", he: "קודם מגדיר ותוחם את הסימפטום: מה בדיוק, מי מושפע, ממתי. אם ההשפעה גבוהה, אוסף דקה של ראיות ועוצר את הדימום. אחר כך שואל מה השתנה סביב שעת ההתחלה: deploys, config, תשתית, תלויות, traffic, אירועים שתלויים בזמן. בונה שתיים-שלוש השערות שאפשר להפריך ובוחר את הבדיקה שמפרידה ביניהן. אם אין כיוון, עושה חיפוש בינארי: Pod אחד או כולם, zone אחד או כולם, איזו שכבה נכשלת ראשונה במעבר DNS, TCP, TLS, HTTP, אפליקציה, DB, ו-git bisect על ה-commits. משנה דבר אחד בכל פעם, מנבא את התוצאה לפני שפועל, וכותב כל צעד עם שעה בערוץ התקלה." } },
    { q: { en: "Only one of 30 Pods returns errors. What does that tell you, and what do you do?", he: "רק Pod אחד מתוך 30 מחזיר שגיאות. מה זה אומר לך ומה אתה עושה?" },
      a: { en: "The code and config are probably fine, since 29 Pods run them successfully, so the problem is local to that Pod's environment: its node (disk, kernel, noisy neighbor), its zone, a stuck connection or pool, a corrupted local cache, or a different image digest if a tag moved. I capture its logs, describe and node, compare it field by field with a healthy Pod (image digest, node, env, start time), then remove it from traffic by deleting it or cordoning the node, keeping the evidence.", he: "הקוד וה-config כנראה בסדר, כי 29 Pods מריצים אותם בהצלחה, אז הבעיה מקומית לסביבה של ה-Pod הזה: ה-node שלו (דיסק, kernel, noisy neighbor), ה-zone, חיבור או pool תקוע, cache מקומי שהשתבש, או digest אחר של image אם tag זז. אוסף את הלוגים שלו, describe וה-node, משווה שדה מול שדה ל-Pod בריא (image digest, node, env, שעת עלייה), ואז מוציא אותו מהתעבורה במחיקה או cordon ל-node, ושומר את הראיות." } }
  ],
  quiz: [
    { q: { en: "Which hypothesis is the most useful during an incident?", he: "איזו השערה הכי שימושית בזמן תקלה?" },
      options: [
        { en: "\"The database is acting weird today.\"", he: "\"ה-DB מתנהג מוזר היום.\"" },
        { en: "\"Connection pool exhausted: pending connections > 0 since 14:05; drop it if pending stayed 0.\"", he: "\"ה-connection pool מוצה: יש pending connections מאז 14:05; מוותרים עליה אם ה-pending נשאר 0.\"" },
        { en: "\"It's probably the network, it's always the network.\"", he: "\"זה כנראה הרשת, זה תמיד הרשת.\"" },
        { en: "\"Something in the last month of commits broke it.\"", he: "\"משהו ב-commits של החודש האחרון שבר את זה.\"" }
      ], answer: 1,
      explain: { en: "It names a mechanism, a measurable prediction with a start time, and a result that would kill it. The others can't be proven wrong by any single check.", he: "היא נוקבת במנגנון, בניבוי מדיד עם שעת התחלה, ובתוצאה שתפיל אותה. את האחרות אי אפשר להפריך בשום בדיקה בודדת." } },
    { q: { en: "curl -w shows dns=0.002 tcp=0.004 tls=0.030 ttfb=2.300. Where do you dig next?", he: "ה-curl -w מראה dns=0.002 tcp=0.004 tls=0.030 ttfb=2.300. איפה חופרים עכשיו?" },
      options: [
        { en: "DNS resolution", he: "פענוח DNS" },
        { en: "The TCP handshake and packet loss", he: "ה-TCP handshake ואיבוד פקטות" },
        { en: "The TLS certificate chain", he: "שרשרת התעודות של TLS" },
        { en: "Inside the server: the app and what it calls (DB, downstream APIs)", he: "בתוך השרת: האפליקציה ומה שהיא קוראת לו (DB, APIs ב-downstream)" }
      ], answer: 3,
      explain: { en: "Everything up to the end of the TLS handshake took 30 ms; the 2.27 s gap until the first byte is server think-time. Network layers are eliminated.", he: "כל מה שעד סוף ה-TLS handshake לקח 30 ms; הפער של 2.27 s עד הבייט הראשון הוא זמן החשיבה של השרת. שכבות הרשת נפסלו." } },
    { q: { en: "You know version v1.4.0 was good and HEAD (about 1,000 commits later) is bad. Roughly how many test runs does git bisect need?", he: "אתה יודע שגרסה v1.4.0 הייתה טובה ו-HEAD (כ-1,000 commits אחריה) רעה. בערך כמה הרצות בדיקה git bisect צריך?" },
      options: [ { en: "About 10", he: "בערך 10" }, { en: "About 100", he: "בערך 100" }, { en: "About 500", he: "בערך 500" }, { en: "1,000", he: "1,000" } ], answer: 0,
      explain: { en: "Each run halves the range: log2(1000) is about 10. That's why bisecting beats reading diffs.", he: "כל הרצה חוצה את הטווח: log2(1000) זה בערך 10. בגלל זה חיפוש בינארי מנצח קריאת diffs." } },
    { q: { en: "Latency spikes and you're 'pretty sure' it's load. Why is adding 3x replicas risky before checking?", he: "ה-latency קופץ ואתה 'די בטוח' שזה עומס. למה להכפיל פי 3 את ה-replicas לפני בדיקה זה מסוכן?" },
      options: [
        { en: "Kubernetes can't scale that fast", he: "Kubernetes לא יכול להגדיל כל כך מהר" },
        { en: "If the bottleneck is downstream, more replicas push more load onto it, and you also lose the clean signal of what fixed it", he: "אם צוואר הבקבוק downstream, עוד replicas דוחפים אליו עוד עומס, וגם מאבדים את הסיגנל הנקי של מה תיקן" },
        { en: "Replicas always cost too much", he: "replicas תמיד עולים יותר מדי" },
        { en: "It resets the error budget", he: "זה מאפס את ה-error budget" }
      ], answer: 1,
      explain: { en: "Scaling is a change like any other: it needs a hypothesis. If the DB or a dependency is the slow part, extra callers make it worse.", he: "הגדלה היא שינוי כמו כל שינוי: צריך לה השערה. אם ה-DB או תלות הם החלק האיטי, עוד קוראים רק מחמירים." } }
  ],
  related: ["k8s-debugging", "net-troubleshooting", "linux-performance-60s", "git-debugging", "db-query-debugging", "rel-incident-management", "mind-debugging-toolbox"]
});

// ------------------------------------------------------------------ 2. The toolbox, per layer
INFRA.lessons.push({
  id: "mind-debugging-toolbox",
  track: "mastery",
  order: 2,
  icon: "🧰",
  level: 2,
  minutes: 15,
  title: { en: "The Expert's Debugging Toolbox, Layer by Layer", he: "ארגז הכלים של המומחה לדיבאג, שכבה אחרי שכבה" },
  tldr: {
    en: "Experts don't know more tools, they know which question each tool answers: dig for names, ss for sockets, curl -w for where the time goes, openssl s_client for certs, tcpdump for what's really on the wire, strace and lsof for what a process is doing, perf for where CPU goes, kubectl debug to bring all of these into a distroless Pod, and jq plus trace ids to read logs as data.",
    he: "מומחים לא מכירים יותר כלים, הם יודעים על איזו שאלה כל כלי עונה: dig לשמות, ss ל-sockets, curl -w כדי לראות לאן הולך הזמן, openssl s_client לתעודות, tcpdump למה שבאמת עובר על החוט, strace ו-lsof למה שתהליך עושה, perf ללאן הולך ה-CPU, kubectl debug כדי להכניס את כל אלה ל-Pod מסוג distroless, ו-jq עם trace ids כדי לקרוא לוגים כמו נתונים."
  },
  analogy: {
    en: "A mechanic's toolbox isn't impressive because it's big; it's useful because each tool answers one question fast. The tire gauge answers 'pressure?', the multimeter answers 'is current reaching the starter?', the stethoscope answers 'is that knock in the engine or the gearbox?'. A junior grabs the biggest wrench for everything. An expert asks the question first, then reaches for the one tool that answers it.",
    he: "ארגז כלים של מכונאי לא מרשים בגלל שהוא גדול; הוא שימושי כי כל כלי עונה מהר על שאלה אחת. מד הלחץ עונה על 'כמה לחץ באוויר?', המולטימטר על 'הזרם מגיע למתנע?', הסטטוסקופ על 'הדפיקה הזו מהמנוע או מתיבת ההילוכים?'. ג'וניור תופס את המפתח הכי גדול לכל דבר. מומחה שואל קודם את השאלה, ואז שולף את הכלי האחד שעונה עליה."
  },
  sections: [
    {
      h: { en: "Which tool answers which question", he: "איזה כלי עונה על איזו שאלה" },
      body: {
        en: `<p>Start from the question, not from the tool. This is the map most senior SREs carry in their head:</p>
<table>
<tr><th>Question</th><th>Layer</th><th>Tool</th></tr>
<tr><td>Does the name resolve, to what, from where?</td><td>DNS</td><td><code>dig</code>, <code>dig @10.96.0.10</code>, <code>dig +trace</code></td></tr>
<tr><td>Is anything listening? How many connections, in which state?</td><td>TCP</td><td><code>ss -tlnp</code>, <code>ss -s</code>, <code>ss -tni</code></td></tr>
<tr><td>Is the port reachable from here?</td><td>TCP</td><td><code>nc -vz host port</code></td></tr>
<tr><td>Which cert does the server present, for which name, until when?</td><td>TLS</td><td><code>openssl s_client</code></td></tr>
<tr><td>Where does one request spend its time?</td><td>HTTP</td><td><code>curl -v</code>, <code>curl -w</code></td></tr>
<tr><td>Is it the LB or the backend? Does the new IP work before DNS moves?</td><td>HTTP</td><td><code>curl --resolve</code></td></tr>
<tr><td>What actually goes over the wire (resets, retransmits, who closes)?</td><td>Packets</td><td><code>tcpdump</code></td></tr>
<tr><td>What is this process waiting on? Which files and sockets does it hold?</td><td>Process</td><td><code>strace</code>, <code>lsof</code>, <code>/proc/PID/</code></td></tr>
<tr><td>Where does CPU time go?</td><td>Process</td><td><code>perf top</code>, <code>perf record</code>, py-spy, async-profiler, pprof</td></tr>
<tr><td>How do I run all this inside a distroless Pod or on a node?</td><td>Kubernetes</td><td><code>kubectl debug</code></td></tr>
<tr><td>Which requests failed, for whom, along which path?</td><td>App</td><td>logs + <code>jq</code>, traces by trace id</td></tr>
</table>
<p>Two rules make the table work. First, <strong>run the tool from where the problem is</strong>: <code>dig</code> on your laptop tells you nothing about what a Pod resolves. Second, <strong>prefer the cheap, read-only tool first</strong>: <code>ss</code> before <code>tcpdump</code>, <code>perf</code> before <code>strace</code>, metrics before attaching anything to a production process.</p>`,
        he: `<p>מתחילים מהשאלה, לא מהכלי. זו המפה שרוב ה-SRE-ים הבכירים מחזיקים בראש:</p>
<table>
<tr><th>שאלה</th><th>שכבה</th><th>כלי</th></tr>
<tr><td>השם מתפענח? לאיזו כתובת? ממקום הזה?</td><td>DNS</td><td><code>dig</code>, <code>dig @10.96.0.10</code>, <code>dig +trace</code></td></tr>
<tr><td>משהו מאזין? כמה חיבורים, ובאיזה מצב?</td><td>TCP</td><td><code>ss -tlnp</code>, <code>ss -s</code>, <code>ss -tni</code></td></tr>
<tr><td>הפורט נגיש מכאן?</td><td>TCP</td><td><code>nc -vz host port</code></td></tr>
<tr><td>איזו תעודה השרת מציג, לאיזה שם, ועד מתי?</td><td>TLS</td><td><code>openssl s_client</code></td></tr>
<tr><td>איפה בקשה אחת מבלה את הזמן שלה?</td><td>HTTP</td><td><code>curl -v</code>, <code>curl -w</code></td></tr>
<tr><td>זה ה-LB או ה-backend? ה-IP החדש עובד לפני שמזיזים DNS?</td><td>HTTP</td><td><code>curl --resolve</code></td></tr>
<tr><td>מה באמת עובר על החוט (resets, retransmits, מי סוגר)?</td><td>פקטות</td><td><code>tcpdump</code></td></tr>
<tr><td>על מה התהליך הזה מחכה? אילו קבצים ו-sockets הוא מחזיק?</td><td>תהליך</td><td><code>strace</code>, <code>lsof</code>, <code>/proc/PID/</code></td></tr>
<tr><td>לאן הולך זמן ה-CPU?</td><td>תהליך</td><td><code>perf top</code>, <code>perf record</code>, py-spy, async-profiler, pprof</td></tr>
<tr><td>איך מריצים את כל זה בתוך Pod מסוג distroless או על node?</td><td>Kubernetes</td><td><code>kubectl debug</code></td></tr>
<tr><td>אילו בקשות נכשלו, למי, ובאיזה מסלול?</td><td>אפליקציה</td><td>לוגים עם <code>jq</code>, traces לפי trace id</td></tr>
</table>
<p>שני כללים גורמים לטבלה לעבוד. ראשון, <strong>מריצים את הכלי מהמקום שבו הבעיה נמצאת</strong>: <code>dig</code> מהלפטופ לא אומר כלום על מה ש-Pod מפענח. שני, <strong>מעדיפים קודם את הכלי הזול שרק קורא</strong>: <code>ss</code> לפני <code>tcpdump</code>, <code>perf</code> לפני <code>strace</code>, מטריקות לפני שמחברים משהו לתהליך בפרודקשן.</p>`
      }
    },
    {
      h: { en: "Network and HTTP: dig, ss, curl, openssl", he: "רשת ו-HTTP: dig, ss, curl, openssl" },
      body: {
        en: `<p><strong>curl is the Swiss army knife.</strong> Three flags do most of the work:</p>
<pre># -v: see the resolved IP, TLS version, cert subject, request and response headers
curl -v https://api.shop.com/health

# --resolve: send the request to a specific IP while keeping the Host header and SNI correct
# (test one backend behind the LB, or the new cluster before you switch DNS)
curl --resolve api.shop.com:443:10.0.4.17 https://api.shop.com/health

# -w: a timing breakdown (all values are cumulative seconds from the start)
curl -s -o /dev/null -w 'dns=%{time_namelookup} tcp=%{time_connect} tls=%{time_appconnect} ttfb=%{time_starttransfer} total=%{time_total} code=%{http_code} ip=%{remote_ip}\\n' https://api.shop.com/
dns=0.012 tcp=0.031 tls=0.074 ttfb=0.412 total=0.415 code=200 ip=203.0.113.20</pre>
<p><strong>dig</strong> answers DNS questions precisely: <code>dig +short api.shop.com</code> for the answer, <code>dig @10.96.0.10 payments.payments.svc.cluster.local</code> to ask CoreDNS directly, <code>dig +trace</code> to walk from the root and find which server lies. Look at the TTL in the answer section: it tells you how long the old record will keep being served after a change.</p>
<p><strong>ss</strong> is the modern <code>netstat</code>:</p>
<pre>ss -tlnp                 # who listens on which port (is the app bound to 127.0.0.1 instead of 0.0.0.0?)
ss -s                    # summary: thousands of TIME-WAIT or CLOSE-WAIT is a story by itself
ss -tni dst 10.0.7.12    # per-connection rtt, cwnd and retrans counters to one peer</pre>
<p>A pile of <code>CLOSE-WAIT</code> means <em>your</em> app isn't closing connections the peer already closed (a leak). Lots of <code>SYN-SENT</code> means the other side isn't answering (firewall, dead backend).</p>
<p><strong>openssl s_client</strong> shows exactly what the server presents:</p>
<pre>openssl s_client -connect api.shop.com:443 -servername api.shop.com &lt;/dev/null 2&gt;/dev/null \\
  | openssl x509 -noout -subject -issuer -enddate -ext subjectAltName
subject=CN=api.shop.com
issuer=C=US, O=Let's Encrypt, CN=R11
notAfter=Feb 14 09:12:03 2027 GMT
X509v3 Subject Alternative Name:
    DNS:api.shop.com, DNS:www.shop.com</pre>
<blockquote>⚠️ Production tip: always pass <code>-servername</code>. Without SNI many load balancers serve a default certificate, and you'll "prove" the cert is wrong when it isn't.</blockquote>`,
        he: `<p><strong>curl הוא האולר השוויצרי.</strong> שלושה flags עושים את רוב העבודה:</p>
<pre># -v: see the resolved IP, TLS version, cert subject, request and response headers
curl -v https://api.shop.com/health

# --resolve: send the request to a specific IP while keeping the Host header and SNI correct
# (test one backend behind the LB, or the new cluster before you switch DNS)
curl --resolve api.shop.com:443:10.0.4.17 https://api.shop.com/health

# -w: a timing breakdown (all values are cumulative seconds from the start)
curl -s -o /dev/null -w 'dns=%{time_namelookup} tcp=%{time_connect} tls=%{time_appconnect} ttfb=%{time_starttransfer} total=%{time_total} code=%{http_code} ip=%{remote_ip}\\n' https://api.shop.com/
dns=0.012 tcp=0.031 tls=0.074 ttfb=0.412 total=0.415 code=200 ip=203.0.113.20</pre>
<p><strong>dig</strong> עונה על שאלות DNS בדיוק: <code>dig +short api.shop.com</code> בשביל התשובה, <code>dig @10.96.0.10 payments.payments.svc.cluster.local</code> כדי לשאול את CoreDNS ישירות, ו-<code>dig +trace</code> כדי ללכת מה-root ולמצוא איזה שרת משקר. תסתכל על ה-TTL בתשובה: הוא אומר לך כמה זמן הרשומה הישנה תמשיך להיות מוגשת אחרי שינוי.</p>
<p><strong>ss</strong> הוא ה-<code>netstat</code> המודרני:</p>
<pre>ss -tlnp                 # who listens on which port (is the app bound to 127.0.0.1 instead of 0.0.0.0?)
ss -s                    # summary: thousands of TIME-WAIT or CLOSE-WAIT is a story by itself
ss -tni dst 10.0.7.12    # per-connection rtt, cwnd and retrans counters to one peer</pre>
<p>ערימה של <code>CLOSE-WAIT</code> אומרת שה-app <em>שלך</em> לא סוגר חיבורים שהצד השני כבר סגר (דליפה). הרבה <code>SYN-SENT</code> אומר שהצד השני לא עונה (firewall, backend מת).</p>
<p><strong>openssl s_client</strong> מראה בדיוק מה השרת מציג:</p>
<pre>openssl s_client -connect api.shop.com:443 -servername api.shop.com &lt;/dev/null 2&gt;/dev/null \\
  | openssl x509 -noout -subject -issuer -enddate -ext subjectAltName
subject=CN=api.shop.com
issuer=C=US, O=Let's Encrypt, CN=R11
notAfter=Feb 14 09:12:03 2027 GMT
X509v3 Subject Alternative Name:
    DNS:api.shop.com, DNS:www.shop.com</pre>
<blockquote>⚠️ טיפ לפרודקשן: תמיד תעביר <code>-servername</code>. בלי SNI הרבה load balancers מגישים תעודת ברירת מחדל, ואתה "תוכיח" שהתעודה שגויה כשהיא בכלל לא.</blockquote>`
      }
    },
    {
      h: { en: "On the wire and inside the process: tcpdump, strace, lsof, perf", he: "על החוט ובתוך התהליך: tcpdump, strace, lsof, perf" },
      body: {
        en: `<p>When logs and metrics disagree, <strong>packets don't lie</strong>. Capture narrowly, to a file, for a bounded time:</p>
<pre>tcpdump -i any -nn -s 0 -c 2000 -w /tmp/pg.pcap 'host 10.0.7.12 and port 5432'
tcpdump -nn -r /tmp/pg.pcap 'tcp[tcpflags] &amp; (tcp-rst) != 0'   # who sends the resets?</pre>
<p>Classic findings: a <code>RST</code> from an LB that idles connections out after 350 s while your pool keeps them for 10 minutes; SYNs with no SYN-ACK (security group); the 3-way handshake is fast but the first response byte takes 2 s (server think-time, not network).</p>
<p><strong>Inside a process</strong>, ask "what is it waiting on?":</p>
<pre>strace -f -tt -T -p 4123 -e trace=network,read,write -o /tmp/st.txt   # each syscall with its duration
strace -c -f -p 4123            # Ctrl-C after 10 s: a table of which syscalls ate the time
lsof -p 4123 | wc -l            # file descriptor count: climbing forever = fd leak
lsof -iTCP:8080 -sTCP:LISTEN    # who holds port 8080
cat /proc/4123/status | grep -E 'Threads|VmRSS'
perf top -p 4123                # live: which functions burn CPU (sampling, low overhead)</pre>
<p>Typical "aha" moments: <code>strace</code> shows a <code>connect()</code> to an IP taking 3.0 s (a SYN retry: something dropped the first SYN); every request does a <code>stat()</code> on 400 files (a misconfigured template cache); a <code>futex</code> wait dominating <code>strace -c</code> (lock contention, go to the profiler).</p>
<blockquote>⚠️ Production tip: <code>strace</code> uses ptrace and can slow a busy process 10x or more, enough to trigger its own timeouts. On a hot production service prefer <code>perf</code>, eBPF tools (<code>bpftrace</code>, <code>opensnoop</code>, <code>tcpretrans</code>) or the language profiler, and limit strace to seconds with <code>-e</code> filters.</blockquote>`,
        he: `<p>כשהלוגים והמטריקות לא מסכימים, <strong>הפקטות לא משקרות</strong>. מקליטים בצמצום, לקובץ, לזמן מוגבל:</p>
<pre>tcpdump -i any -nn -s 0 -c 2000 -w /tmp/pg.pcap 'host 10.0.7.12 and port 5432'
tcpdump -nn -r /tmp/pg.pcap 'tcp[tcpflags] &amp; (tcp-rst) != 0'   # who sends the resets?</pre>
<p>ממצאים קלאסיים: <code>RST</code> מ-LB שסוגר חיבורים שקטים אחרי 350 שניות בזמן שה-pool שלך מחזיק אותם 10 דקות; SYN-ים בלי SYN-ACK (security group); ה-handshake מהיר אבל הבייט הראשון של התגובה לוקח 2 שניות (זמן חשיבה של השרת, לא רשת).</p>
<p><strong>בתוך תהליך</strong> שואלים "על מה הוא מחכה?":</p>
<pre>strace -f -tt -T -p 4123 -e trace=network,read,write -o /tmp/st.txt   # each syscall with its duration
strace -c -f -p 4123            # Ctrl-C after 10 s: a table of which syscalls ate the time
lsof -p 4123 | wc -l            # file descriptor count: climbing forever = fd leak
lsof -iTCP:8080 -sTCP:LISTEN    # who holds port 8080
cat /proc/4123/status | grep -E 'Threads|VmRSS'
perf top -p 4123                # live: which functions burn CPU (sampling, low overhead)</pre>
<p>רגעי "אהה" טיפוסיים: <code>strace</code> מראה <code>connect()</code> ל-IP שלוקח 3.0 שניות (ניסיון חוזר של SYN: משהו זרק את ה-SYN הראשון); כל בקשה עושה <code>stat()</code> על 400 קבצים (cache של templates שמוגדר לא נכון); המתנת <code>futex</code> ששולטת ב-<code>strace -c</code> (תחרות על lock, עוברים ל-profiler).</p>
<blockquote>⚠️ טיפ לפרודקשן: <code>strace</code> עובד עם ptrace ויכול להאט תהליך עמוס פי 10 ויותר, מספיק כדי להפעיל לו timeouts משלו. על שירות חם בפרודקשן עדיף <code>perf</code>, כלי eBPF (<code>bpftrace</code>, <code>opensnoop</code>, <code>tcpretrans</code>) או ה-profiler של השפה, ואם כבר strace, אז לשניות ספורות עם פילטרים של <code>-e</code>.</blockquote>`
      }
    },
    {
      h: { en: "Kubernetes: kubectl debug, ephemeral containers and node shells", he: "Kubernetes: kubectl debug, ephemeral containers ו-shell על ה-node" },
      body: {
        en: `<p>Modern images are distroless: no shell, no curl, no dig. Experts don't rebuild the image to debug; they <strong>attach a toolbox next to the process</strong>:</p>
<pre># Ephemeral container in the running Pod, sharing the app container's process namespace
kubectl debug -it checkout-6c8f-x2 --image=nicolaka/netshoot --target=app -- bash
  # now: ps aux shows the app's processes; ss, dig, curl, tcpdump see the Pod's network
  # the app's filesystem is reachable at /proc/1/root/ (when targeting the app container)

# A copy of the Pod with a different command, for containers that crash too fast
kubectl debug checkout-6c8f-x2 -it --copy-to=checkout-dbg --container=app -- sh

# A shell on the node itself (host filesystem mounted at /host)
kubectl debug node/ip-10-0-3-41.eu-west-1.compute.internal -it --image=busybox:1.36
  chroot /host            # now you're effectively on the node: journalctl -u kubelet, crictl ps</pre>
<p>Ephemeral containers live as long as the Pod and can't be removed, so they're for debugging, not for adding sidecars. They also bypass nothing: if your PodSecurity level is <code>restricted</code>, a debug container asking for <code>NET_ADMIN</code> (for tcpdump) may be rejected; <code>kubectl debug</code> has <code>--profile=netadmin</code> / <code>sysadmin</code> for exactly that.</p>
<p>From the node, <code>nsenter</code> enters only the Pod's network namespace while you keep the node's tools:</p>
<pre>PID=$(crictl inspect --output go-template --template '{{.info.pid}}' CONTAINER_ID)
nsenter -t "$PID" -n tcpdump -i eth0 -nn port 5432</pre>
<blockquote>💡 Real world: teams that pre-approve a debug image (netshoot or an internal one) and a <code>kubectl debug</code> RBAC role for on-call cut minutes from every incident. Doing it at 3 AM while the security team is asleep is the wrong time to discover the policy blocks it.</blockquote>`,
        he: `<p>images מודרניים הם distroless: אין shell, אין curl, אין dig. מומחים לא בונים image מחדש כדי לדבג; הם <strong>מצמידים ארגז כלים ליד התהליך</strong>:</p>
<pre># Ephemeral container in the running Pod, sharing the app container's process namespace
kubectl debug -it checkout-6c8f-x2 --image=nicolaka/netshoot --target=app -- bash
  # now: ps aux shows the app's processes; ss, dig, curl, tcpdump see the Pod's network
  # the app's filesystem is reachable at /proc/1/root/ (when targeting the app container)

# A copy of the Pod with a different command, for containers that crash too fast
kubectl debug checkout-6c8f-x2 -it --copy-to=checkout-dbg --container=app -- sh

# A shell on the node itself (host filesystem mounted at /host)
kubectl debug node/ip-10-0-3-41.eu-west-1.compute.internal -it --image=busybox:1.36
  chroot /host            # now you're effectively on the node: journalctl -u kubelet, crictl ps</pre>
<p>Ephemeral containers חיים כל עוד ה-Pod חי ואי אפשר להסיר אותם, אז הם לדיבאג, לא להוספת sidecars. הם גם לא עוקפים כלום: אם רמת ה-PodSecurity שלך היא <code>restricted</code>, קונטיינר דיבאג שמבקש <code>NET_ADMIN</code> (בשביל tcpdump) עלול להידחות; ל-<code>kubectl debug</code> יש <code>--profile=netadmin</code> ו-<code>sysadmin</code> בדיוק בשביל זה.</p>
<p>מה-node עצמו, <code>nsenter</code> נכנס רק ל-network namespace של ה-Pod בזמן שאתה נשאר עם הכלים של ה-node:</p>
<pre>PID=$(crictl inspect --output go-template --template '{{.info.pid}}' CONTAINER_ID)
nsenter -t "$PID" -n tcpdump -i eth0 -nn port 5432</pre>
<blockquote>💡 מהשטח: צוותים שמאשרים מראש image לדיבאג (netshoot או פנימי) ותפקיד RBAC של <code>kubectl debug</code> ל-on-call חוסכים דקות בכל תקלה. ב-3 בלילה, כשצוות האבטחה ישן, זה הזמן הלא נכון לגלות שה-policy חוסם את זה.</blockquote>`
      }
    },
    {
      h: { en: "Logs as data, traces as a map", he: "לוגים כנתונים, traces כמפה" },
      body: {
        en: `<p>Experts don't scroll logs; they <strong>query them</strong>. With structured JSON logs, <code>jq</code> turns <code>kubectl logs</code> into a tiny database:</p>
<pre># only 5xx, only the fields that matter
kubectl logs deploy/checkout --since=15m | jq -c 'select(.status &gt;= 500) | {ts, route, status, dur_ms, trace_id}'

# group: which routes fail most?
kubectl logs deploy/checkout --since=15m \\
  | jq -s 'map(select(.status &gt;= 500)) | group_by(.route) | map({route: .[0].route, n: length}) | sort_by(-.n)'

# slowest 5 requests with their trace ids
kubectl logs deploy/checkout --since=15m | jq -s 'sort_by(-.dur_ms) | .[:5] | .[] | {route, dur_ms, trace_id}'</pre>
<p>Note that <code>kubectl logs deploy/X</code> reads <em>one</em> Pod; for all of them use a label selector (<code>-l app=checkout --prefix</code>) or, better, your log backend.</p>
<p><strong>Traces answer "where in the chain?"</strong> Take the <code>trace_id</code> of a slow request and open it: the waterfall shows checkout 2.3 s, of which payments 2.2 s, of which one SQL span 2.1 s. That's three layers of bisection in one click. Good habits that make this possible:</p>
<ul>
<li>Every log line carries <code>trace_id</code>; every error response returns it in a header so support can paste it to you.</li>
<li>Latency histograms with <strong>exemplars</strong>: click the p99 spike on the graph and land on an actual slow trace.</li>
<li>Sample all errors and slow requests (tail sampling), not just a random 1%.</li>
</ul>
<blockquote>💡 Real world: the fastest path in most incidents is metrics (is something wrong, since when, where?) then traces (which hop?) then logs (what exactly did that hop say?). Starting from logs is reading a book from a random page.</blockquote>`,
        he: `<p>מומחים לא גוללים לוגים; הם <strong>מתשאלים אותם</strong>. עם לוגים מובנים ב-JSON, <code>jq</code> הופך את <code>kubectl logs</code> למסד נתונים קטן:</p>
<pre># only 5xx, only the fields that matter
kubectl logs deploy/checkout --since=15m | jq -c 'select(.status &gt;= 500) | {ts, route, status, dur_ms, trace_id}'

# group: which routes fail most?
kubectl logs deploy/checkout --since=15m \\
  | jq -s 'map(select(.status &gt;= 500)) | group_by(.route) | map({route: .[0].route, n: length}) | sort_by(-.n)'

# slowest 5 requests with their trace ids
kubectl logs deploy/checkout --since=15m | jq -s 'sort_by(-.dur_ms) | .[:5] | .[] | {route, dur_ms, trace_id}'</pre>
<p>שים לב ש-<code>kubectl logs deploy/X</code> קורא מ-Pod <em>אחד</em>; בשביל כולם משתמשים ב-label selector (<code>-l app=checkout --prefix</code>) או, עדיף, במערכת הלוגים שלך.</p>
<p><strong>Traces עונים על "איפה בשרשרת?"</strong> לוקחים את ה-<code>trace_id</code> של בקשה איטית ופותחים: ה-waterfall מראה checkout עם 2.3 s, מתוכם payments עם 2.2 s, מתוכם span של SQL אחד עם 2.1 s. שלוש שכבות של חיפוש בינארי בקליק אחד. הרגלים שמאפשרים את זה:</p>
<ul>
<li>כל שורת לוג נושאת <code>trace_id</code>; כל תגובת שגיאה מחזירה אותו ב-header כדי שהתמיכה תוכל להדביק לך אותו.</li>
<li>היסטוגרמות של latency עם <strong>exemplars</strong>: לוחצים על ה-spike של ה-p99 בגרף ונוחתים על trace איטי אמיתי.</li>
<li>דוגמים את כל השגיאות והבקשות האיטיות (tail sampling), לא רק 1% אקראי.</li>
</ul>
<blockquote>💡 מהשטח: המסלול הכי מהיר ברוב התקלות הוא מטריקות (יש בעיה? ממתי? איפה?), אחר כך traces (איזה hop?), ורק אז לוגים (מה בדיוק ה-hop הזה אמר?). להתחיל מהלוגים זה כמו לקרוא ספר מעמוד אקראי.</blockquote>`
      }
    }
  ],
  diagram: "question                      -> tool\nname resolves?                -> dig (from the Pod!)\nport open? sockets?           -> nc -vz, ss -tlnp / ss -s\ncert ok?                      -> openssl s_client -servername\nwhere does time go?           -> curl -w   (dns tcp tls ttfb)\nwhat's on the wire?           -> tcpdump -w file\nwhat is the process doing?    -> strace -c, lsof, perf top\ndistroless Pod / node?        -> kubectl debug --target / node/\nwhich requests, which hop?    -> jq on logs, trace_id",
  handsOn: [
    { cmd: "curl -v --resolve example.org:443:$(dig +short example.org | head -1) https://example.org/ -o /dev/null",
      what: { en: "Pin the request to one IP while keeping SNI and Host correct; -v shows the IP, TLS version and certificate.", he: "מצמידים את הבקשה ל-IP אחד ושומרים על SNI ו-Host נכונים; ה-flag -v מראה את ה-IP, גרסת ה-TLS והתעודה." } },
    { cmd: "ss -s && ss -tanp state close-wait | head",
      what: { en: "Socket summary, then the CLOSE-WAIT sockets and the process holding them (a classic connection leak).", he: "סיכום sockets, ואז ה-sockets במצב CLOSE-WAIT והתהליך שמחזיק אותם (דליפת חיבורים קלאסית)." } },
    { cmd: "strace -c -f -p $(pgrep -n nginx) -o /tmp/strace-summary.txt",
      what: { en: "Let it run a few seconds, Ctrl-C, read the table: which syscalls ate the time and how many errors they returned.", he: "נותנים לזה לרוץ כמה שניות, Ctrl-C, וקוראים את הטבלה: אילו syscalls אכלו את הזמן וכמה שגיאות הם החזירו." } },
    { cmd: "kubectl debug -it POD --image=nicolaka/netshoot --target=CONTAINER -- bash",
      what: { en: "Attach an ephemeral toolbox container to a running distroless Pod, sharing its process and network view.", he: "מצמידים ephemeral container עם כלים ל-Pod מסוג distroless שרץ, עם אותה תמונה של תהליכים ורשת." } }
  ],
  mnemonic: {
    en: "\"Question first, tool second, from where it hurts, cheapest first.\"",
    he: "\"קודם השאלה, אחר כך הכלי, מהמקום שכואב, הזול קודם.\""
  },
  pitfalls: [
    { en: "Running dig or curl from your laptop to debug what a Pod sees. Different resolver, different network path, different answer. Run it inside the Pod's network namespace.", he: "להריץ dig או curl מהלפטופ כדי לדבג מה ש-Pod רואה. resolver אחר, מסלול רשת אחר, תשובה אחרת. מריצים מתוך ה-network namespace של ה-Pod." },
    { en: "Attaching strace to a hot production process for minutes. ptrace overhead can trigger the very timeouts you're chasing. Use perf or eBPF, or strace with filters for seconds.", he: "לחבר strace לתהליך חם בפרודקשן לכמה דקות. התקורה של ptrace יכולה להפעיל בדיוק את ה-timeouts שאתה רודף אחריהם. משתמשים ב-perf או eBPF, או strace עם פילטרים לשניות." },
    { en: "openssl s_client without -servername. You'll see the LB's default certificate and chase a cert problem that doesn't exist.", he: "openssl s_client בלי -servername. תראה את תעודת ברירת המחדל של ה-LB ותרדוף אחרי בעיית תעודה שלא קיימת." },
    { en: "Unbounded tcpdump on a busy node: no filter, no -c, no -w. It fills the disk and drops packets. Always filter by host/port, limit the count and write to a file.", he: "tcpdump בלי גבולות על node עמוס: בלי פילטר, בלי -c, בלי -w. הוא ממלא את הדיסק ומפיל פקטות. תמיד מסננים לפי host/port, מגבילים כמות וכותבים לקובץ." }
  ],
  interview: [
    { q: { en: "A service returns intermittent 502s through the load balancer. Which tools do you use, in which order?", he: "שירות מחזיר 502 לסירוגין דרך ה-load balancer. באילו כלים אתה משתמש ובאיזה סדר?" },
      a: { en: "First metrics: 502 rate over time, by backend and by zone, and whether it lines up with deploys. Then curl --resolve straight at individual backends to see if one is bad. Then the LB's access logs for the backend status and timings. If 502s look like connection resets, I compare idle timeouts (LB versus app keep-alive) and confirm with a narrow tcpdump that shows who sends the RST. Inside the backend, ss -s for CLOSE-WAIT or connection exhaustion. Common root cause: the app's keep-alive timeout is shorter than the LB's, so the app closes a connection the LB is about to reuse.", he: "קודם מטריקות: קצב ה-502 לאורך זמן, לפי backend ולפי zone, והאם זה מתיישר עם deploys. אחר כך curl --resolve ישירות ל-backends בודדים כדי לראות אם אחד רע. אחר כך ה-access logs של ה-LB בשביל הסטטוס והזמנים של ה-backend. אם ה-502 נראים כמו connection resets, משווה idle timeouts (ה-LB מול keep-alive של האפליקציה) ומאמת עם tcpdump מצומצם שמראה מי שולח את ה-RST. בתוך ה-backend, ss -s בשביל CLOSE-WAIT או מיצוי חיבורים. root cause נפוץ: ה-keep-alive timeout של האפליקציה קצר משל ה-LB, אז האפליקציה סוגרת חיבור שה-LB עומד להשתמש בו שוב." } },
    { q: { en: "How do you debug networking from inside a distroless Pod?", he: "איך מדבגים רשת מתוך Pod מסוג distroless?" },
      a: { en: "kubectl debug with an ephemeral container (netshoot or an approved internal image) and --target pointing at the app container, so I share its process namespace and the Pod's network. From there dig against CoreDNS, curl -w to the dependency, ss for sockets and a filtered tcpdump if the profile allows NET_ADMIN. If the container crashes too fast, kubectl debug --copy-to with an overridden command. If I need node-level tools, kubectl debug node/NAME and nsenter -n into the Pod's network namespace.", he: "kubectl debug עם ephemeral container (netshoot או image פנימי מאושר) ו-flag של --target שמצביע על קונטיינר האפליקציה, כך שאני חולק את ה-process namespace שלו ואת הרשת של ה-Pod. משם dig מול CoreDNS, curl -w לתלות, ss ל-sockets, ו-tcpdump מסונן אם ה-profile מרשה NET_ADMIN. אם הקונטיינר קורס מהר מדי, kubectl debug --copy-to עם command אחר. אם צריך כלים של ה-node, kubectl debug node/NAME ו-nsenter -n לתוך ה-network namespace של ה-Pod." } }
  ],
  quiz: [
    { q: { en: "ss -s on an API server shows 9,000 sockets in CLOSE-WAIT and climbing. What does it most likely mean?", he: "ss -s על שרת API מראה 9,000 sockets במצב CLOSE-WAIT, והמספר עולה. מה זה כנראה אומר?" },
      options: [
        { en: "The clients are too slow to read responses", he: "הלקוחות איטיים מדי בקריאת התגובות" },
        { en: "Your application isn't closing connections that the remote side already closed (a leak)", he: "האפליקציה שלך לא סוגרת חיבורים שהצד השני כבר סגר (דליפה)" },
        { en: "Normal TCP behavior after a busy hour", he: "התנהגות TCP רגילה אחרי שעה עמוסה" },
        { en: "The firewall is dropping SYN packets", he: "ה-firewall זורק פקטות SYN" }
      ], answer: 1,
      explain: { en: "CLOSE-WAIT means the peer sent FIN and the local app hasn't called close(). It's almost always a missing close or a stuck handler in your code. TIME-WAIT would be the normal, harmless one.", he: "CLOSE-WAIT אומר שהצד השני שלח FIN וה-app המקומי לא קרא ל-close(). זה כמעט תמיד close חסר או handler תקוע בקוד שלך. TIME-WAIT הוא המצב הרגיל והלא מזיק." } },
    { q: { en: "You want to test the new cluster's ingress for api.shop.com before switching DNS. Which command?", he: "אתה רוצה לבדוק את ה-ingress של הקלאסטר החדש עבור api.shop.com לפני שמזיזים DNS. איזו פקודה?" },
      options: [
        { en: "curl https://NEW_IP/ (TLS will just work)", he: "curl https://NEW_IP/ (ה-TLS פשוט יעבוד)" },
        { en: "curl --resolve api.shop.com:443:NEW_IP https://api.shop.com/", he: "curl --resolve api.shop.com:443:NEW_IP https://api.shop.com/" },
        { en: "dig api.shop.com @NEW_IP", he: "dig api.shop.com @NEW_IP" },
        { en: "Edit /etc/resolv.conf on the laptop", he: "לערוך את /etc/resolv.conf בלפטופ" }
      ], answer: 1,
      explain: { en: "--resolve sends the connection to the new IP while keeping the hostname for SNI, certificate validation and the Host header, exactly as real clients will after the switch.", he: "ה-flag --resolve שולח את החיבור ל-IP החדש ושומר על שם ה-host בשביל SNI, אימות התעודה וה-Host header, בדיוק כמו שלקוחות אמיתיים יעשו אחרי ההחלפה." } },
    { q: { en: "Which tool is the safest first choice to see where a hot production process spends CPU?", he: "איזה כלי הוא הבחירה הראשונה הכי בטוחה כדי לראות לאן תהליך חם בפרודקשן מוציא CPU?" },
      options: [
        { en: "strace -f on the process for 10 minutes", he: "strace -f על התהליך ל-10 דקות" },
        { en: "A sampling profiler such as perf top or the language's profiler", he: "profiler שדוגם, כמו perf top או ה-profiler של השפה" },
        { en: "tcpdump on all interfaces", he: "tcpdump על כל הממשקים" },
        { en: "Restarting with debug logging", he: "restart עם debug logging" }
      ], answer: 1,
      explain: { en: "Sampling profilers look at the stack many times per second with low overhead. strace intercepts every syscall and can slow the process dramatically; it answers 'what is it waiting on', not 'where does CPU go'.", he: "profilers שדוגמים מסתכלים על ה-stack הרבה פעמים בשנייה עם תקורה נמוכה. strace מיירט כל syscall ויכול להאט את התהליך מאוד; הוא עונה על 'על מה הוא מחכה', לא על 'לאן הולך ה-CPU'." } }
  ],
  related: ["mind-debugging-method", "net-troubleshooting", "linux-networking-commands", "linux-perf-tracing", "k8s-kubectl-power-tips", "obs-traces", "linux-text-processing"]
});

// ------------------------------------------------------------------ 3. Monitoring that works
INFRA.lessons.push({
  id: "mind-monitoring-that-works",
  track: "mastery",
  order: 3,
  icon: "📡",
  level: 3,
  minutes: 17,
  title: { en: "Monitoring That Works, Step by Step", he: "Monitoring שבאמת עובד, צעד אחרי צעד" },
  tldr: {
    en: "Measure from the user inward (golden signals at the edge, RED per service, USE per resource), page only on SLO burn rate with real math behind the thresholds, build dashboards that answer 'is it us, where, since when' top-down, keep label cardinality bounded, and delete every page that didn't need a human.",
    he: "מודדים מהמשתמש פנימה (golden signals בכניסה, RED לכל שירות, USE לכל משאב), מעירים רק על burn rate של SLO עם מתמטיקה אמיתית מאחורי הספים, בונים דשבורדים שעונים מלמעלה למטה על 'זה אצלנו? איפה? ממתי?', שומרים על cardinality של labels בשליטה, ומוחקים כל page שלא היה צריך בשבילו בן אדם."
  },
  analogy: {
    en: "A hospital ward. The heart monitor beeps for the nurse only when the patient is actually in danger (symptom: heart rate, oxygen), not every time a lab value drifts a little (cause), which goes to the doctor's morning review instead. The chart at the foot of the bed reads top-down: how is the patient, which organ, what changed since yesterday. And nobody attaches 4,000 sensors to one patient: more wires don't make a better diagnosis, they make a nurse who ignores the beeping.",
    he: "מחלקה בבית חולים. המוניטור מצפצף לאחות רק כשהמטופל באמת בסכנה (סימפטום: דופק, חמצן), לא בכל פעם שערך מעבדה זז קצת (סיבה), שהולך לסקירת הבוקר של הרופא. הדף בקצה המיטה נקרא מלמעלה למטה: איך המטופל, איזה איבר, מה השתנה מאתמול. ואף אחד לא מחבר 4,000 חיישנים למטופל אחד: יותר חוטים לא נותנים אבחנה טובה יותר, הם נותנים אחות שמתעלמת מהצפצופים."
  },
  sections: [
    {
      h: { en: "What to measure first, in order", he: "מה למדוד קודם, ובאיזה סדר" },
      body: {
        en: `<p>New service, zero monitoring, one afternoon. Experts don't install every exporter; they measure <strong>from the user inward</strong>, because only the outer layer tells you whether anyone is hurting:</p>
<ol>
<li><strong>The edge (golden signals per user journey).</strong> At the load balancer or ingress: request rate, error rate (5xx and, for APIs, the 4xx that mean you broke clients), latency as p50/p95/p99 from a histogram, and saturation. If you only get one thing done today, it's this, because it's what users feel.</li>
<li><strong>Each service (RED).</strong> Rate, Errors, Duration per route, with the <em>route template</em> (<code>/orders/{id}</code>) as a label, never the raw path.</li>
<li><strong>Each resource (USE).</strong> Utilization, Saturation, Errors for CPU (and throttling), memory (working set vs limit), disk (space and time-to-full), connection pools, thread pools, queues.</li>
<li><strong>Leading indicators of saturation.</strong> These warn before users feel it: pool <em>waiting</em> count, queue depth and consumer lag, disk hours-until-full, cert days-until-expiry, quota headroom.</li>
<li><strong>Dependencies.</strong> Every outbound call gets the same RED: latency and errors per downstream, so "is it us or them?" is one glance.</li>
</ol>
<p>Then <strong>define the SLO</strong> on step 1: for example, "99.9% of <code>POST /checkout</code> requests succeed within 500 ms over 30 days". Everything that pages will be derived from it.</p>
<blockquote>💡 Real world: averages hide outages. A service with 98% of requests at 50 ms and 2% at 10 s has an average of 249 ms, which looks fine. The p99 is 10 s. Always use histograms and percentiles for latency, and measure them where the user is (edge), not only inside the app.</blockquote>`,
        he: `<p>שירות חדש, אפס monitoring, אחר צהריים אחד. מומחים לא מתקינים כל exporter שקיים; הם מודדים <strong>מהמשתמש פנימה</strong>, כי רק השכבה החיצונית אומרת לך אם למישהו כואב:</p>
<ol>
<li><strong>הכניסה (golden signals לכל מסע משתמש).</strong> ב-load balancer או ב-ingress: קצב בקשות, שיעור שגיאות (5xx, וב-APIs גם ה-4xx שאומרים ששברת לקוחות), latency כ-p50, p95 ו-p99 מתוך היסטוגרמה, ו-saturation. אם תספיק רק דבר אחד היום, זה הדבר, כי זה מה שהמשתמשים מרגישים.</li>
<li><strong>כל שירות (RED).</strong> Rate, Errors, Duration לכל route, עם ה-<em>template</em> של ה-route (<code>/orders/{id}</code>) כ-label, אף פעם לא ה-path הגולמי.</li>
<li><strong>כל משאב (USE).</strong> Utilization, Saturation, Errors ל-CPU (כולל throttling), זיכרון (working set מול limit), דיסק (מקום וזמן עד שמתמלא), connection pools, thread pools, תורים.</li>
<li><strong>אינדיקטורים מקדימים של saturation.</strong> הם מזהירים לפני שהמשתמשים מרגישים: כמה <em>ממתינים</em> ב-pool, עומק תור ו-consumer lag, שעות עד שהדיסק מתמלא, ימים עד שתעודה פגה, מרווח ב-quota.</li>
<li><strong>תלויות.</strong> כל קריאה החוצה מקבלת את אותו RED: latency ושגיאות לכל downstream, כך שהשאלה "זה אנחנו או הם?" נענית במבט אחד.</li>
</ol>
<p>ואז <strong>מגדירים SLO</strong> על שלב 1: למשל, "99.9% מבקשות <code>POST /checkout</code> מצליחות תוך 500 ms לאורך 30 יום". כל מה שמעיר אנשים ייגזר ממנו.</p>
<blockquote>💡 מהשטח: ממוצעים מסתירים השבתות. שירות שבו 98% מהבקשות לוקחות 50 ms ו-2% לוקחות 10 שניות מקבל ממוצע של 249 ms, שנראה מצוין. ה-p99 הוא 10 שניות. ל-latency תמיד משתמשים בהיסטוגרמות ובאחוזונים, ומודדים איפה שהמשתמש נמצא (בכניסה), לא רק בתוך האפליקציה.</blockquote>`
      }
    },
    {
      h: { en: "Page on symptoms (SLOs), not on causes", he: "מעירים על סימפטומים (SLO), לא על סיבות" },
      body: {
        en: `<p>A <strong>symptom</strong> is something users feel: errors, slowness, missing data. A <strong>cause</strong> is something that <em>might</em> lead there: CPU at 90%, one Pod restarted, replication lag at 4 s. The expert rule: <strong>page on symptoms, look at causes on dashboards, ticket the slow-burning causes.</strong></p>
<table>
<tr><th>Alert</th><th>Kind</th><th>Right destination</th></tr>
<tr><td>Checkout SLO burning 14x for the last hour</td><td>Symptom</td><td>Page now</td></tr>
<tr><td>CPU &gt; 85% on a node</td><td>Cause</td><td>Dashboard only (high CPU with good latency is efficiency, not an incident)</td></tr>
<tr><td>A Pod restarted once</td><td>Cause</td><td>Nothing; Kubernetes already handled it</td></tr>
<tr><td>Disk full in under 4 hours (linear prediction)</td><td>Imminent cause</td><td>Page: it will become a symptom and needs a human</td></tr>
<tr><td>TLS cert expires in 14 days</td><td>Slow cause</td><td>Ticket to the owning team</td></tr>
<tr><td>Kafka consumer lag growing for 30 min</td><td>Leading symptom</td><td>Page if the lag maps to a user promise (e.g. "orders visible within 5 min")</td></tr>
</table>
<p>Why not page on causes? Because there are hundreds of them, most fire without user impact, and you'll still miss the cause you didn't think of. A symptom alert catches <em>every</em> cause, including the novel one, with one rule.</p>
<p><strong>"Every page must be actionable"</strong> is the test. Before adding a paging alert, write the first line of its runbook: "When this fires, I will...". If the honest answer is "look at it and wait", "nothing, it recovers", or "forward to another team", it's not a page. It's a ticket, a dashboard panel, or someone else's alert.</p>
<blockquote>⚠️ Production tip: keep a few cause alerts as tickets, not pages, for things that only get worse with time (disk growth, cert expiry, quota creep, backups that haven't succeeded in 26 hours). Those are the "slow fires" that symptom alerts discover too late.</blockquote>`,
        he: `<p><strong>סימפטום</strong> הוא משהו שהמשתמשים מרגישים: שגיאות, איטיות, נתונים חסרים. <strong>סיבה</strong> היא משהו ש<em>אולי</em> יוביל לשם: CPU ב-90%, Pod אחד שעשה restart, replication lag של 4 שניות. הכלל של המומחים: <strong>מעירים על סימפטומים, מסתכלים על סיבות בדשבורדים, ופותחים טיקטים על סיבות שבוערות לאט.</strong></p>
<table>
<tr><th>Alert</th><th>סוג</th><th>היעד הנכון</th></tr>
<tr><td>ה-SLO של checkout נשרף פי 14 בשעה האחרונה</td><td>סימפטום</td><td>page עכשיו</td></tr>
<tr><td>CPU מעל 85% על node</td><td>סיבה</td><td>רק דשבורד (CPU גבוה עם latency טוב זו יעילות, לא תקלה)</td></tr>
<tr><td>Pod עשה restart פעם אחת</td><td>סיבה</td><td>כלום; Kubernetes כבר טיפל בזה</td></tr>
<tr><td>הדיסק יתמלא בפחות מ-4 שעות (חיזוי לינארי)</td><td>סיבה מיידית</td><td>page: זה יהפוך לסימפטום וצריך בן אדם</td></tr>
<tr><td>תעודת TLS פגה בעוד 14 יום</td><td>סיבה איטית</td><td>טיקט לצוות הבעלים</td></tr>
<tr><td>ה-consumer lag ב-Kafka עולה כבר 30 דקות</td><td>סימפטום מקדים</td><td>page אם ה-lag ממופה להבטחה למשתמש (למשל "הזמנות מופיעות תוך 5 דקות")</td></tr>
</table>
<p>למה לא להעיר על סיבות? כי יש מאות כאלה, רובן קופצות בלי השפעה על משתמשים, ועדיין תפספס את הסיבה שלא חשבת עליה. alert על סימפטום תופס <em>כל</em> סיבה, כולל החדשה, עם חוק אחד.</p>
<p><strong>"כל page חייב להיות actionable"</strong> זה המבחן. לפני שמוסיפים alert שמעיר, כותבים את השורה הראשונה של ה-runbook שלו: "כשזה קופץ, אני...". אם התשובה הכנה היא "מסתכל ומחכה", "כלום, זה מתאושש לבד" או "מעביר לצוות אחר", זה לא page. זה טיקט, פאנל בדשבורד, או alert של מישהו אחר.</p>
<blockquote>⚠️ טיפ לפרודקשן: תשאיר כמה alerts על סיבות כטיקטים, לא כ-pages, לדברים שרק מחמירים עם הזמן (גדילת דיסק, תעודות שפגות, quota שמתקרבת לגבול, גיבויים שלא הצליחו 26 שעות). אלה ה"שריפות האיטיות" שה-alerts על סימפטומים מגלים מאוחר מדי.</blockquote>`
      }
    },
    {
      h: { en: "Burn-rate math with real numbers", he: "המתמטיקה של burn rate עם מספרים אמיתיים" },
      body: {
        en: `<p>SLO: 99.9% success over 30 days. The <strong>error budget</strong> is 0.1% of requests, which in time terms is 30 × 24 × 60 × 0.001 = <strong>43.2 minutes</strong> of full outage per month.</p>
<p><strong>Burn rate</strong> = how fast you spend the budget compared to "exactly on budget". Burn rate 1 means a 0.1% error rate, and the budget lasts exactly 30 days. Burn rate 10 means a 1% error rate, and the budget is gone in 3 days.</p>
<p>The question an alert answers is: <em>how much of the monthly budget did we burn in this window?</em> Budget fraction burned = burn rate × window ÷ 30 days. The standard thresholds from Google's SRE workbook:</p>
<table>
<tr><th>Severity</th><th>Long window</th><th>Burn rate</th><th>Error rate (99.9% SLO)</th><th>Budget burned</th></tr>
<tr><td>Page</td><td>1 h (short: 5 min)</td><td>14.4</td><td>1.44%</td><td>14.4 × 1 h ÷ 720 h = 2%</td></tr>
<tr><td>Page</td><td>6 h (short: 30 min)</td><td>6</td><td>0.6%</td><td>6 × 6 ÷ 720 = 5%</td></tr>
<tr><td>Ticket</td><td>3 days (short: 6 h)</td><td>1</td><td>0.1%</td><td>1 × 72 ÷ 720 = 10%</td></tr>
</table>
<p>The <strong>short window</strong> is the trick that makes it work: the alert fires only if <em>both</em> the 1 h and the 5 min error rates are above 1.44%. The long window proves it's significant; the short one proves it's still happening, so the alert resets within minutes of the fix instead of an hour.</p>
<pre>groups:
- name: checkout-slo
  rules:
  - alert: CheckoutErrorBudgetFastBurn
    expr: |
      (
        sum(rate(http_requests_total{route="/checkout",code=~"5.."}[1h]))
          / sum(rate(http_requests_total{route="/checkout"}[1h])) &gt; (14.4 * 0.001)
      )
      and
      (
        sum(rate(http_requests_total{route="/checkout",code=~"5.."}[5m]))
          / sum(rate(http_requests_total{route="/checkout"}[5m])) &gt; (14.4 * 0.001)
      )
    labels: { severity: page }
    annotations:
      summary: "Checkout is burning 2% of its monthly error budget per hour"
      runbook_url: "https://runbooks.internal/checkout/slo-burn"</pre>
<blockquote>💡 Real world: at low traffic, burn-rate alerts get noisy (3 errors out of 100 requests at 3 AM is "3%"). Add a minimum request rate to the expression, or use a longer window for low-traffic services, rather than loosening the SLO.</blockquote>`,
        he: `<p>SLO: הצלחה של 99.9% לאורך 30 יום. ה-<strong>error budget</strong> הוא 0.1% מהבקשות, ובזמן זה 30 × 24 × 60 × 0.001 = <strong>43.2 דקות</strong> של השבתה מלאה בחודש.</p>
<p><strong>Burn rate</strong> הוא כמה מהר מוציאים את התקציב ביחס ל"בדיוק לפי התקציב". burn rate של 1 זה שיעור שגיאות של 0.1%, והתקציב מחזיק בדיוק 30 יום. burn rate של 10 זה שיעור שגיאות של 1%, והתקציב נגמר תוך 3 ימים.</p>
<p>השאלה ש-alert עונה עליה היא: <em>כמה מהתקציב החודשי שרפנו בחלון הזה?</em> החלק מהתקציב שנשרף = burn rate × החלון ÷ 30 יום. הספים הסטנדרטיים מה-SRE workbook של Google:</p>
<table>
<tr><th>חומרה</th><th>חלון ארוך</th><th>Burn rate</th><th>שיעור שגיאות (SLO של 99.9%)</th><th>תקציב שנשרף</th></tr>
<tr><td>page</td><td>שעה (קצר: 5 דקות)</td><td>14.4</td><td>1.44%</td><td>14.4 × 1 ÷ 720 = 2%</td></tr>
<tr><td>page</td><td>6 שעות (קצר: 30 דקות)</td><td>6</td><td>0.6%</td><td>6 × 6 ÷ 720 = 5%</td></tr>
<tr><td>טיקט</td><td>3 ימים (קצר: 6 שעות)</td><td>1</td><td>0.1%</td><td>1 × 72 ÷ 720 = 10%</td></tr>
</table>
<p>ה-<strong>חלון הקצר</strong> הוא הטריק שגורם לזה לעבוד: ה-alert קופץ רק אם <em>גם</em> שיעור השגיאות של השעה <em>וגם</em> של 5 הדקות מעל 1.44%. החלון הארוך מוכיח שזה משמעותי; הקצר מוכיח שזה עדיין קורה, כך שה-alert נסגר תוך דקות מהתיקון ולא אחרי שעה.</p>
<pre>groups:
- name: checkout-slo
  rules:
  - alert: CheckoutErrorBudgetFastBurn
    expr: |
      (
        sum(rate(http_requests_total{route="/checkout",code=~"5.."}[1h]))
          / sum(rate(http_requests_total{route="/checkout"}[1h])) &gt; (14.4 * 0.001)
      )
      and
      (
        sum(rate(http_requests_total{route="/checkout",code=~"5.."}[5m]))
          / sum(rate(http_requests_total{route="/checkout"}[5m])) &gt; (14.4 * 0.001)
      )
    labels: { severity: page }
    annotations:
      summary: "Checkout is burning 2% of its monthly error budget per hour"
      runbook_url: "https://runbooks.internal/checkout/slo-burn"</pre>
<blockquote>💡 מהשטח: בתעבורה נמוכה, alerts של burn rate נהיים רועשים (3 שגיאות מתוך 100 בקשות ב-3 בלילה זה "3%"). מוסיפים לביטוי מינימום של קצב בקשות, או חלון ארוך יותר לשירותים שקטים, במקום לרכך את ה-SLO.</blockquote>`
      }
    },
    {
      h: { en: "Dashboards that tell a story, top-down", he: "דשבורדים שמספרים סיפור, מלמעלה למטה" },
      body: {
        en: `<p>A bad dashboard is 60 panels in alphabetical order. A good one is read <strong>top to bottom like a story</strong>, and answers three questions in under a minute: <em>Is it us? Where? Since when?</em></p>
<pre>Row 1  USERS      SLO status, error budget left, edge RPS / error % / p99   (is anyone hurting?)
Row 2  SERVICES   RED per service in the request path, same order as the path (where?)
Row 3  DEPENDENCIES  latency + errors per downstream: DB, cache, payments API  (us or them?)
Row 4  RESOURCES  USE: CPU + throttling, memory vs limit, pools, queues        (why?)
Row 5  PLATFORM   nodes, Pods restarting, HPA replicas, events                 (is the floor shaking?)
Every panel: deploy + config-change annotations, same time range, same units</pre>
<p>Design rules experts follow:</p>
<ul>
<li><strong>One dashboard per user journey or service</strong>, linked from the alert. The on-call engineer should land on the exact board that explains the page.</li>
<li><strong>Annotations for every change</strong> (deploys, flag flips, scaling events). Half of debugging is "what changed?", and the answer should be drawn on the graph.</li>
<li><strong>Show the threshold on the graph</strong> (the SLO line, the memory limit, the pool max). "450 connections" means nothing; "450 of 500" means everything.</li>
<li><strong>Compare with last week</strong> (an <code>offset 1w</code> line). Monday 09:00 traffic always spikes; the question is whether it spikes more than last Monday.</li>
<li><strong>Variables</strong> for cluster, namespace and service, so one well-built board serves 40 services.</li>
</ul>
<blockquote>💡 Real world: a quick test for any dashboard is to hand it to someone from another team during a game day and ask "is the service healthy, and if not, where's the problem?". If they need you to explain it, the dashboard isn't done.</blockquote>`,
        he: `<p>דשבורד רע הוא 60 פאנלים בסדר אלפביתי. דשבורד טוב נקרא <strong>מלמעלה למטה כמו סיפור</strong>, ועונה על שלוש שאלות בפחות מדקה: <em>זה אצלנו? איפה? ממתי?</em></p>
<pre>Row 1  USERS      SLO status, error budget left, edge RPS / error % / p99   (is anyone hurting?)
Row 2  SERVICES   RED per service in the request path, same order as the path (where?)
Row 3  DEPENDENCIES  latency + errors per downstream: DB, cache, payments API  (us or them?)
Row 4  RESOURCES  USE: CPU + throttling, memory vs limit, pools, queues        (why?)
Row 5  PLATFORM   nodes, Pods restarting, HPA replicas, events                 (is the floor shaking?)
Every panel: deploy + config-change annotations, same time range, same units</pre>
<p>כללי עיצוב שמומחים מקפידים עליהם:</p>
<ul>
<li><strong>דשבורד אחד לכל מסע משתמש או שירות</strong>, מקושר מה-alert. מי שב-on-call צריך לנחות בדיוק על הלוח שמסביר את ה-page.</li>
<li><strong>Annotations לכל שינוי</strong> (deploys, החלפת flags, אירועי scaling). חצי מהדיבאג הוא "מה השתנה?", והתשובה צריכה להיות מצוירת על הגרף.</li>
<li><strong>מציגים את הסף על הגרף</strong> (קו ה-SLO, ה-limit של הזיכרון, המקסימום של ה-pool). "450 חיבורים" לא אומר כלום; "450 מתוך 500" אומר הכול.</li>
<li><strong>משווים לשבוע שעבר</strong> (קו עם <code>offset 1w</code>). התעבורה ביום שני ב-09:00 תמיד קופצת; השאלה היא אם היא קופצת יותר מביום שני הקודם.</li>
<li><strong>משתנים</strong> ל-cluster, namespace ושירות, כך שלוח אחד שבנוי טוב משרת 40 שירותים.</li>
</ul>
<blockquote>💡 מהשטח: מבחן מהיר לכל דשבורד: תן אותו למישהו מצוות אחר בזמן game day ותשאל "השירות בריא? ואם לא, איפה הבעיה?". אם הוא צריך שתסביר לו, הדשבורד לא גמור.</blockquote>`
      }
    },
    {
      h: { en: "Cardinality traps, alert fatigue and a starter alert set", he: "מלכודות cardinality, שחיקה מ-alerts, וסט alerts להתחלה" },
      body: {
        en: `<p><strong>Cardinality</strong> = the number of unique time series, which is the <em>product</em> of each label's distinct values. It's the number one way teams take down their own Prometheus:</p>
<pre>http_request_duration_seconds_bucket
  12 buckets × 40 routes × 6 status codes × 3 methods × 60 Pods = 518,400 series
  + one "user_id" label with 200,000 users                       = ~100 billion. Dead.</pre>
<p>Rules: labels hold <strong>bounded</strong> values (route template, status class, region), never user ids, emails, full URLs, request ids or error messages. Those go in logs and traces. Check what's heavy with <code>topk(10, count by (__name__)({__name__=~".+"}))</code> or the TSDB status page in the Prometheus UI.</p>
<p><strong>Alert fatigue</strong> is how real incidents get missed: when 80% of pages are noise, people ack without looking. The fix is a process, not a tool:</p>
<ul>
<li>Weekly 30-minute review of every page: was it real, was it actionable, did the runbook help? Delete or demote anything that failed twice.</li>
<li>Track pages per on-call shift; Google's SRE guidance aims for at most about 2 incidents per 12-hour shift.</li>
<li>Group and inhibit in Alertmanager: one page for "cluster eu-west-1 is down", not 400 for every service in it.</li>
</ul>
<p><strong>A starter set for a typical web service</strong>, which covers most real incidents:</p>
<table>
<tr><th>Alert</th><th>Destination</th></tr>
<tr><td>SLO fast burn (14.4x/1h and 6x/6h, with short windows)</td><td>Page</td></tr>
<tr><td>SLO slow burn (1x over 3 days)</td><td>Ticket</td></tr>
<tr><td>Synthetic probe from outside fails 3 times in a row (catches DNS, cert, LB: what internal metrics can't see)</td><td>Page</td></tr>
<tr><td>Disk or volume full within 4 h (<code>predict_linear</code>)</td><td>Page</td></tr>
<tr><td>Queue/consumer lag above the user promise for 15 min</td><td>Page</td></tr>
<tr><td>Certificate expires in under 14 days; last successful backup older than 26 h</td><td>Ticket</td></tr>
<tr><td>The monitoring itself: scrape target down, no data for the SLO metric (absent())</td><td>Ticket, page if total</td></tr>
</table>
<blockquote>⚠️ Production tip: alert on missing data too. An SLO alert built on a metric that stopped being exported reports "0 errors" forever. <code>absent(up{job="checkout"})</code> is the cheapest insurance you'll ever buy.</blockquote>`,
        he: `<p><strong>Cardinality</strong> היא מספר ה-time series הייחודיים, שהוא <em>המכפלה</em> של מספר הערכים השונים בכל label. זו הדרך מספר אחת שבה צוותים מפילים את ה-Prometheus של עצמם:</p>
<pre>http_request_duration_seconds_bucket
  12 buckets × 40 routes × 6 status codes × 3 methods × 60 Pods = 518,400 series
  + one "user_id" label with 200,000 users                       = ~100 billion. Dead.</pre>
<p>כללים: labels מחזיקים ערכים <strong>חסומים</strong> (template של route, מחלקת סטטוס, region), אף פעם לא user ids, מיילים, URLs מלאים, request ids או הודעות שגיאה. אלה הולכים ללוגים ול-traces. בודקים מה כבד עם <code>topk(10, count by (__name__)({__name__=~".+"}))</code> או עם עמוד ה-TSDB status בממשק של Prometheus.</p>
<p><strong>שחיקה מ-alerts</strong> היא הדרך שבה מפספסים תקלות אמיתיות: כש-80% מה-pages הם רעש, אנשים עושים ack בלי להסתכל. התיקון הוא תהליך, לא כלי:</p>
<ul>
<li>סקירה שבועית של 30 דקות על כל page: היה אמיתי? היה actionable? ה-runbook עזר? מוחקים או מורידים דרגה לכל מה שנכשל פעמיים.</li>
<li>סופרים pages למשמרת on-call; ההנחיה של Google SRE שואפת למקסימום של בערך 2 תקלות למשמרת של 12 שעות.</li>
<li>grouping ו-inhibition ב-Alertmanager: page אחד על "cluster eu-west-1 נפל", לא 400 על כל שירות בתוכו.</li>
</ul>
<p><strong>סט התחלתי לשירות web טיפוסי</strong>, שמכסה את רוב התקלות האמיתיות:</p>
<table>
<tr><th>Alert</th><th>יעד</th></tr>
<tr><td>שריפה מהירה של SLO (פי 14.4 בשעה ופי 6 ב-6 שעות, עם חלונות קצרים)</td><td>page</td></tr>
<tr><td>שריפה איטית של SLO (פי 1 לאורך 3 ימים)</td><td>טיקט</td></tr>
<tr><td>בדיקה סינתטית מבחוץ נכשלת 3 פעמים ברצף (תופסת DNS, תעודה ו-LB: מה שמטריקות פנימיות לא רואות)</td><td>page</td></tr>
<tr><td>דיסק או volume יתמלא תוך 4 שעות (<code>predict_linear</code>)</td><td>page</td></tr>
<tr><td>lag של תור או consumer מעל ההבטחה למשתמש במשך 15 דקות</td><td>page</td></tr>
<tr><td>תעודה פגה בעוד פחות מ-14 יום; הגיבוי המוצלח האחרון ישן מ-26 שעות</td><td>טיקט</td></tr>
<tr><td>ה-monitoring עצמו: scrape target למטה, אין נתונים למטריקה של ה-SLO (absent())</td><td>טיקט, ו-page אם הכול נפל</td></tr>
</table>
<blockquote>⚠️ טיפ לפרודקשן: תעשה alert גם על נתונים חסרים. alert של SLO שבנוי על מטריקה שהפסיקה להישלח מדווח "0 שגיאות" לנצח. <code>absent(up{job="checkout"})</code> הוא הביטוח הכי זול שתקנה אי פעם.</blockquote>`
      }
    }
  ],
  diagram: "users --> [edge: golden signals + SLO] --> [service: RED] --> [deps: RED] --> [resources: USE]\n                 |\n          burn rate 14.4x/1h AND /5m  --> PAGE (runbook link, dashboard link)\n          burn rate 6x/6h AND /30m    --> PAGE\n          burn rate 1x/3d             --> TICKET\n          causes (CPU, restarts)      --> dashboard only",
  handsOn: [
    { cmd: "python3 -c \"b=30*24*60*0.001; print(f'budget={b:.1f} min'); [print(f'burn {r}x over {w}h = {r*w/720:.0%} of budget') for r,w in [(14.4,1),(6,6),(1,72)]]\"",
      what: { en: "Compute the 99.9% budget (43.2 min) and how much each standard burn-rate window consumes.", he: "מחשבים את התקציב של 99.9% (43.2 דקות) וכמה כל חלון burn rate סטנדרטי צורך ממנו." } },
    { cmd: "curl -s localhost:9090/api/v1/status/tsdb | jq '.data.seriesCountByMetricName[:10]'",
      what: { en: "Ask Prometheus which metric names hold the most series: your cardinality top 10.", he: "שואלים את Prometheus לאילו שמות מטריקה יש הכי הרבה series: ה-top 10 שלך ב-cardinality." } },
    { cmd: "promtool check rules slo-rules.yaml",
      what: { en: "Validate your burn-rate rule file before it ships; a typo here means a silent pager.", he: "מאמתים את קובץ החוקים של ה-burn rate לפני שהוא עולה; טעות הקלדה כאן אומרת pager שותק." } }
  ],
  mnemonic: {
    en: "\"Outside in, symptoms page, causes chart, labels bounded, every page has a verb.\"",
    he: "\"מבחוץ פנימה, סימפטומים מעירים, סיבות בגרף, labels חסומים, ולכל page יש פועל.\""
  },
  pitfalls: [
    { en: "Paging on CPU, memory or single Pod restarts. They fire constantly with no user impact, train people to ignore the pager, and still miss novel failures.", he: "להעיר על CPU, זיכרון או restart של Pod בודד. הם קופצים כל הזמן בלי השפעה על משתמשים, מלמדים אנשים להתעלם מה-pager, ועדיין מפספסים תקלות חדשות." },
    { en: "A burn-rate alert with only the long window. It keeps firing for up to an hour after the fix, so people learn to ignore it. Pair every long window with a short one.", he: "alert של burn rate עם חלון ארוך בלבד. הוא ממשיך לקפוץ עד שעה אחרי התיקון, ואנשים לומדים להתעלם ממנו. מצמידים לכל חלון ארוך חלון קצר." },
    { en: "Putting user_id, full URL or error message in metric labels. Series explode, Prometheus runs out of memory, and you lose monitoring exactly when you need it.", he: "לשים user_id, URL מלא או הודעת שגיאה ב-labels של מטריקות. ה-series מתפוצצים, ל-Prometheus נגמר הזיכרון, ואתה מאבד monitoring בדיוק כשאתה צריך אותו." },
    { en: "Latency averages on dashboards. They hide the slow tail where real users suffer; use p95/p99 from histograms.", he: "ממוצעי latency בדשבורדים. הם מסתירים את הזנב האיטי שבו משתמשים אמיתיים סובלים; משתמשים ב-p95 ו-p99 מהיסטוגרמות." }
  ],
  interview: [
    { q: { en: "Design the alerting for a new checkout service with a 99.9% availability SLO.", he: "תתכנן את ה-alerting לשירות checkout חדש עם SLO זמינות של 99.9%." },
      a: { en: "The SLI is the ratio of successful checkout requests measured at the edge. The budget is 0.1%, 43.2 minutes a month. Two paging multi-window burn-rate alerts: 14.4x over 1 h and 5 min (2% of budget burned) and 6x over 6 h and 30 min (5%), plus a 1x over 3 days ticket. An external synthetic probe to catch DNS, TLS and LB failures, and alerts on missing SLI data. Causes like CPU, restarts and DB lag go to dashboards, and slow fires like disk growth and cert expiry become tickets. Every page links a runbook and a top-down dashboard, and we review page quality weekly.", he: "ה-SLI הוא היחס של בקשות checkout מוצלחות, נמדד בכניסה. התקציב 0.1%, כלומר 43.2 דקות בחודש. שני alerts מעירים של burn rate עם כמה חלונות: פי 14.4 בשעה וב-5 דקות (2% מהתקציב נשרף) ופי 6 ב-6 שעות וב-30 דקות (5%), ועוד טיקט על פי 1 לאורך 3 ימים. בדיקה סינתטית מבחוץ שתופסת תקלות DNS, TLS ו-LB, ו-alerts על נתוני SLI חסרים. סיבות כמו CPU, restarts ו-lag ב-DB הולכות לדשבורדים, ושריפות איטיות כמו גדילת דיסק ותעודות שפגות הופכות לטיקטים. כל page מקשר ל-runbook ולדשבורד שנקרא מלמעלה למטה, ואנחנו סוקרים את איכות ה-pages כל שבוע." } },
    { q: { en: "Your team gets 25 pages a week and morale is low. What do you do?", he: "הצוות שלך מקבל 25 pages בשבוע והמורל נמוך. מה אתה עושה?" },
      a: { en: "Measure first: export last month's pages and tag each as actionable or not, and by alert name. Usually a handful of alerts produce most of the noise. Delete or demote cause-based alerts (CPU, single restarts) to dashboards or tickets, replace them with SLO burn-rate alerts, add grouping and inhibition so one outage is one page, and fix the top recurring real issue with engineering time rather than runbook toil. Then keep a weekly page review and a target, like at most two incidents per shift.", he: "קודם מודדים: מוציאים את ה-pages של החודש האחרון ומתייגים כל אחד כ-actionable או לא, ולפי שם ה-alert. בדרך כלל קומץ alerts מייצר את רוב הרעש. מוחקים או מורידים alerts על סיבות (CPU, restart בודד) לדשבורדים או טיקטים, מחליפים אותם ב-alerts של burn rate על ה-SLO, מוסיפים grouping ו-inhibition כך שהשבתה אחת היא page אחד, ומתקנים את הבעיה האמיתית שחוזרת הכי הרבה עם זמן הנדסה ולא עם עבודה ידנית לפי runbook. אחר כך שומרים על סקירה שבועית של pages ועל יעד, למשל עד שתי תקלות למשמרת." } }
  ],
  quiz: [
    { q: { en: "SLO 99.9% over 30 days. A burn rate of 14.4 sustained for one hour consumes what share of the monthly budget?", he: "SLO של 99.9% לאורך 30 יום. burn rate של 14.4 לאורך שעה שלמה צורך איזה חלק מהתקציב החודשי?" },
      options: [ { en: "0.1%", he: "0.1%" }, { en: "2%", he: "2%" }, { en: "14.4%", he: "14.4%" }, { en: "50%", he: "50%" } ], answer: 1,
      explain: { en: "14.4 × 1 h ÷ 720 h in 30 days = 0.02. At that pace the whole budget lasts about 50 hours.", he: "14.4 × שעה ÷ 720 שעות ב-30 יום = 0.02. בקצב הזה כל התקציב מחזיק בערך 50 שעות." } },
    { q: { en: "Which of these should page a human at 3 AM?", he: "מה מהבאים צריך להעיר בן אדם ב-3 בלילה?" },
      options: [
        { en: "Node CPU above 90% for 10 minutes", he: "CPU של node מעל 90% במשך 10 דקות" },
        { en: "One Pod restarted", he: "Pod אחד עשה restart" },
        { en: "The data volume is predicted to be full within 3 hours", he: "החיזוי אומר שה-volume של הנתונים יתמלא תוך 3 שעות" },
        { en: "A TLS certificate expires in 20 days", he: "תעודת TLS פגה בעוד 20 יום" }
      ], answer: 2,
      explain: { en: "It's an imminent cause that will become a user-facing outage before morning and needs a human action. High CPU and single restarts are not user impact; 20 days to expiry is a ticket.", he: "זו סיבה מיידית שתהפוך להשבתה מול משתמשים לפני הבוקר ודורשת פעולה של בן אדם. CPU גבוה ו-restart בודד הם לא השפעה על משתמשים; 20 יום עד שתעודה פגה זה טיקט." } },
    { q: { en: "Why do multi-window burn-rate alerts add a short window (e.g. 5 min) to the 1 h window?", he: "למה alerts של burn rate עם כמה חלונות מוסיפים חלון קצר (למשל 5 דקות) לחלון של שעה?" },
      options: [
        { en: "To page faster on tiny blips", he: "כדי להעיר מהר יותר על קפיצות קטנטנות" },
        { en: "So the alert stops firing soon after the problem is fixed, instead of for up to an hour", he: "כדי שה-alert יפסיק לקפוץ זמן קצר אחרי שהבעיה תוקנה, ולא עד שעה" },
        { en: "Because Prometheus can't compute 1 h rates", he: "כי Prometheus לא יכול לחשב rate של שעה" },
        { en: "To reduce cardinality", he: "כדי להקטין cardinality" }
      ], answer: 1,
      explain: { en: "Both must be true: the long window shows enough budget burned to matter; the short window shows it's still burning now. After the fix the 5 min rate drops at once and the alert resolves.", he: "שניהם חייבים להתקיים: החלון הארוך מראה שנשרף מספיק תקציב כדי שזה ישנה; הקצר מראה שזה עדיין בוער עכשיו. אחרי התיקון ה-rate של 5 הדקות יורד מיד וה-alert נסגר." } },
    { q: { en: "A histogram has 12 buckets, 40 routes, 6 status codes and runs in 60 Pods. Someone adds a customer_id label with 50,000 values. What happens?", he: "להיסטוגרמה יש 12 buckets, 40 routes, 6 קודי סטטוס, והיא רצה ב-60 Pods. מישהו מוסיף label של customer_id עם 50,000 ערכים. מה קורה?" },
      options: [
        { en: "Nothing; labels are free", he: "כלום; labels הם בחינם" },
        { en: "Series multiply by up to 50,000 (from ~173k toward billions) and Prometheus runs out of memory", he: "מספר ה-series מוכפל עד פי 50,000 (מ-173 אלף בערך לכיוון מיליארדים) ול-Prometheus נגמר הזיכרון" },
        { en: "Prometheus automatically drops the label", he: "Prometheus מוריד את ה-label אוטומטית" },
        { en: "Only the dashboard gets slower", he: "רק הדשבורד נהיה איטי יותר" }
      ], answer: 1,
      explain: { en: "Cardinality is the product of label values. Unbounded identifiers belong in logs and traces, not metric labels.", he: "Cardinality היא מכפלת ערכי ה-labels. מזהים בלי גבול שייכים ללוגים ול-traces, לא ל-labels של מטריקות." } }
  ],
  playground: "slo",
  related: ["obs-golden-signals", "obs-alerting", "rel-sli-slo-sla", "rel-error-budgets", "obs-dashboards", "obs-prometheus-deep", "rel-runbooks-oncall", "pr-observability-plan"]
});

// ------------------------------------------------------------------ 4. Kubernetes expert secrets
INFRA.lessons.push({
  id: "mind-k8s-expert-secrets",
  track: "mastery",
  order: 4,
  icon: "🗝️",
  level: 3,
  minutes: 18,
  title: { en: "20 Secrets of Kubernetes Experts", he: "20 סודות של מומחי Kubernetes" },
  tldr: {
    en: "The gap between 'it runs on Kubernetes' and 'it runs well' is a short list of habits: size requests from measured usage, think twice about CPU limits, never let liveness check dependencies, add a preStop sleep so deploys don't drop requests, spread replicas across zones with a PDB, fix ndots for external calls, pin images by digest, and drive kubectl with jsonpath, custom-columns, events --for and debug.",
    he: "הפער בין 'זה רץ על Kubernetes' ל'זה רץ טוב' הוא רשימה קצרה של הרגלים: requests לפי שימוש שנמדד, לחשוב פעמיים על CPU limits, אף פעם לא לתת ל-liveness לבדוק תלויות, preStop sleep כדי ש-deploys לא יפילו בקשות, לפזר replicas על zones עם PDB, לתקן את ndots לקריאות חיצוניות, לנעול images לפי digest, ולהפעיל את kubectl עם jsonpath, custom-columns, events --for ו-debug."
  },
  analogy: {
    en: "Anyone can drive a car off the lot. The professional driver knows the small things the manual mentions once: tire pressure changes with temperature, engine braking saves the brakes on a long descent, and you never fill a diesel with petrol even when the pump is closer. None of these are exotic; they're just the ten things that separate a smooth trip from a tow truck. Kubernetes experts carry the same short list.",
    he: "כל אחד יכול לנסוע עם רכב חדש מהסוכנות. נהג מקצועי יודע את הדברים הקטנים שהמדריך מזכיר פעם אחת: לחץ האוויר בצמיגים משתנה עם הטמפרטורה, בלימת מנוע חוסכת את הבלמים בירידה ארוכה, ואף פעם לא ממלאים דיזל בבנזין גם אם המשאבה קרובה יותר. שום דבר מזה לא אקזוטי; אלה פשוט עשרת הדברים שמפרידים בין נסיעה חלקה לגרר. למומחי Kubernetes יש בדיוק רשימה קצרה כזו."
  },
  sections: [
    {
      h: { en: "Secrets 1-5: resources, measured not guessed", he: "סודות 1-5: משאבים, מדודים ולא מנוחשים" },
      body: {
        en: `<p><strong>1. Requests come from measurement.</strong> Requests drive scheduling and cost; guessed numbers either waste nodes or overpack them. Take 7 days of real usage, request around p90-p95, and revisit after big releases:</p>
<pre># CPU: p95 of per-container usage over 7 days (cores)
quantile_over_time(0.95, rate(container_cpu_usage_seconds_total{namespace="shop",container="api"}[5m])[7d:5m])
# Memory: max working set over 7 days (bytes)
max_over_time(container_memory_working_set_bytes{namespace="shop",container="api"}[7d])</pre>
<p>The VPA in recommendation mode (<code>updateMode: "Off"</code>) computes the same thing for you without touching Pods.</p>
<p><strong>2. Memory: request = limit.</strong> Memory isn't compressible: above the limit the container is OOMKilled, and a node overcommitted on memory kills Pods unpredictably. Setting request equal to limit makes memory behavior boring, which is the goal.</p>
<p><strong>3. The CPU limits debate.</strong> A CPU limit is enforced by CFS quota per 100 ms period: a 4-thread app with <code>limits.cpu: 1</code> can burn its 100 ms of quota in 25 ms and then sit frozen for 75 ms, even on an idle node. That's latency spikes with CPU "only at 40%". Many latency-sensitive teams set CPU <em>requests</em> and no CPU limits; multi-tenant clusters keep limits for fairness. Either way, watch the evidence:</p>
<pre>rate(container_cpu_cfs_throttled_periods_total[5m]) / rate(container_cpu_cfs_periods_total[5m])   # &gt; 0.2 = hurting</pre>
<p><strong>4. Tell the runtime about its box.</strong> Runtimes size themselves from the cgroup, but check: JVM with <code>-XX:MaxRAMPercentage=75</code> (heap + off-heap must fit the limit), Node.js <code>--max-old-space-size</code>, Go's <code>GOMEMLIMIT</code> set a bit under the memory limit (and since Go 1.25 <code>GOMAXPROCS</code> follows the CPU limit by default), worker counts derived from your CPU, not from the node's 64 cores.</p>
<p><strong>5. Know the eviction order.</strong> Under node memory pressure the kubelet first evicts Pods using more than their requests, by priority and by how far over they are; Pods within their requests, and Guaranteed Pods (requests = limits for every container), go last. If the kernel OOM killer acts first, <code>oom_score_adj</code> makes BestEffort Pods die first. So the critical service should be Guaranteed or at least within its requests, and should carry a PriorityClass.</p>`,
        he: `<p><strong>1. Requests באים ממדידה.</strong> ה-requests קובעים את ה-scheduling ואת העלות; מספרים מנוחשים או מבזבזים nodes או דוחסים אותם מדי. לוקחים 7 ימים של שימוש אמיתי, מבקשים בסביבות p90-p95, וחוזרים לזה אחרי releases גדולים:</p>
<pre># CPU: p95 of per-container usage over 7 days (cores)
quantile_over_time(0.95, rate(container_cpu_usage_seconds_total{namespace="shop",container="api"}[5m])[7d:5m])
# Memory: max working set over 7 days (bytes)
max_over_time(container_memory_working_set_bytes{namespace="shop",container="api"}[7d])</pre>
<p>ה-VPA במצב המלצה (<code>updateMode: "Off"</code>) מחשב בשבילך את אותו דבר בלי לגעת ב-Pods.</p>
<p><strong>2. זיכרון: request = limit.</strong> זיכרון לא ניתן לדחיסה: מעל ה-limit הקונטיינר מקבל OOMKilled, ו-node עם overcommit על זיכרון הורג Pods באופן לא צפוי. כש-request שווה ל-limit, התנהגות הזיכרון משעממת, וזו המטרה.</p>
<p><strong>3. הוויכוח על CPU limits.</strong> CPU limit נאכף דרך CFS quota בכל תקופה של 100 ms: אפליקציה עם 4 threads ו-<code>limits.cpu: 1</code> יכולה לשרוף את ה-100 ms של ה-quota שלה תוך 25 ms ואז לעמוד קפואה 75 ms, גם על node ריק. אלה קפיצות latency כש-CPU "רק ב-40%". הרבה צוותים רגישים ל-latency מגדירים CPU <em>requests</em> בלי CPU limits; קלאסטרים עם הרבה tenants שומרים limits בשביל הוגנות. בכל מקרה, מסתכלים על הראיות:</p>
<pre>rate(container_cpu_cfs_throttled_periods_total[5m]) / rate(container_cpu_cfs_periods_total[5m])   # &gt; 0.2 = hurting</pre>
<p><strong>4. תגיד ל-runtime באיזו קופסה הוא חי.</strong> runtimes מכיילים את עצמם לפי ה-cgroup, אבל תבדוק: JVM עם <code>-XX:MaxRAMPercentage=75</code> (ה-heap ומה שמחוץ לו חייבים להיכנס ב-limit), Node.js עם <code>--max-old-space-size</code>, ב-Go מגדירים <code>GOMEMLIMIT</code> קצת מתחת ל-limit של הזיכרון (ומאז Go 1.25 ה-<code>GOMAXPROCS</code> עוקב אחרי ה-CPU limit כברירת מחדל), ומספר ה-workers נגזר מה-CPU שלך ולא מ-64 הליבות של ה-node.</p>
<p><strong>5. תכיר את סדר ה-eviction.</strong> תחת לחץ זיכרון על ה-node, ה-kubelet מפנה קודם Pods שמשתמשים ביותר מה-requests שלהם, לפי priority ולפי כמה הם חורגים; Pods שבתוך ה-requests, ו-Pods מסוג Guaranteed (requests = limits בכל קונטיינר), יוצאים אחרונים. אם ה-OOM killer של ה-kernel פועל קודם, ה-<code>oom_score_adj</code> גורם ל-Pods מסוג BestEffort למות ראשונים. לכן השירות הקריטי צריך להיות Guaranteed או לפחות בתוך ה-requests שלו, ועם PriorityClass.</p>`
      }
    },
    {
      h: { en: "Secrets 6-9: deploys that never drop a request", he: "סודות 6-9: deploys שלא מפילים אף בקשה" },
      body: {
        en: `<p><strong>6. The preStop sleep.</strong> When a Pod is deleted, two things start <em>in parallel</em>: the kubelet sends SIGTERM, and the control plane removes the Pod from EndpointSlices, which kube-proxy, ingress controllers and cloud LBs pick up over the next few seconds. If the app exits on SIGTERM immediately, traffic still routed to it gets connection refused: the classic "502s on every deploy". The fix is to keep serving for a few seconds:</p>
<pre>spec:
  terminationGracePeriodSeconds: 45        # must cover preStop + drain
  containers:
  - name: api
    lifecycle:
      preStop:
        sleep:
          seconds: 10                      # native sleep action (recent Kubernetes)
        # older clusters: exec: { command: ["sleep", "10"] }  (needs a sleep binary in the image)</pre>
<p><strong>7. Handle SIGTERM properly.</strong> After the preStop sleep: stop accepting new connections, finish in-flight requests, close the DB pool, exit. And make sure the signal reaches your process: a shell-form <code>CMD npm start</code> runs under <code>/bin/sh</code>, which doesn't forward SIGTERM, so the app is SIGKILLed at the end of the grace period. Use exec form (<code>CMD ["node", "server.js"]</code>) or a tiny init like tini.</p>
<p><strong>8. Rollout settings for zero downtime.</strong> <code>maxUnavailable: 0</code> and <code>maxSurge: 25%</code> (never go below full capacity), a readiness probe that only passes when the app can really serve, and <code>minReadySeconds: 10</code> so a Pod that crashes 5 s after becoming ready doesn't count as a success.</p>
<p><strong>9. Keep-alive timeouts in the right order.</strong> The upstream (LB, ingress) idle timeout must be <em>shorter</em> than the app's keep-alive timeout. If the app closes idle connections first, the LB will occasionally send a request onto a socket the app just closed and return a 502. An ALB idle timeout of 60 s means an app keep-alive of 65 s or more.</p>
<blockquote>💡 Real world: "we get a handful of 502s on every deploy and nobody knows why" is one of the most common tickets in Kubernetes shops, and secrets 6, 7 and 9 fix nearly all of them.</blockquote>`,
        he: `<p><strong>6. ה-preStop sleep.</strong> כש-Pod נמחק, שני דברים מתחילים <em>במקביל</em>: ה-kubelet שולח SIGTERM, וה-control plane מוציא את ה-Pod מה-EndpointSlices, ש-kube-proxy, ה-ingress controllers וה-LBs של הענן קולטים במהלך השניות הבאות. אם האפליקציה יוצאת מיד עם SIGTERM, תעבורה שעדיין מנותבת אליה מקבלת connection refused: ה-"502 בכל deploy" הקלאסי. התיקון הוא להמשיך לשרת עוד כמה שניות:</p>
<pre>spec:
  terminationGracePeriodSeconds: 45        # must cover preStop + drain
  containers:
  - name: api
    lifecycle:
      preStop:
        sleep:
          seconds: 10                      # native sleep action (recent Kubernetes)
        # older clusters: exec: { command: ["sleep", "10"] }  (needs a sleep binary in the image)</pre>
<p><strong>7. מטפלים ב-SIGTERM כמו שצריך.</strong> אחרי ה-preStop sleep: מפסיקים לקבל חיבורים חדשים, מסיימים בקשות שבדרך, סוגרים את ה-pool של ה-DB, ויוצאים. ומוודאים שה-signal בכלל מגיע לתהליך שלך: <code>CMD npm start</code> בצורת shell רץ תחת <code>/bin/sh</code>, שלא מעביר SIGTERM, אז האפליקציה מקבלת SIGKILL בסוף ה-grace period. משתמשים בצורת exec (<code>CMD ["node", "server.js"]</code>) או ב-init קטן כמו tini.</p>
<p><strong>8. הגדרות rollout בלי downtime.</strong> <code>maxUnavailable: 0</code> ו-<code>maxSurge: 25%</code> (אף פעם לא יורדים מתחת לקיבולת מלאה), readiness probe שעובר רק כשהאפליקציה באמת יכולה לשרת, ו-<code>minReadySeconds: 10</code> כדי ש-Pod שקורס 5 שניות אחרי שהיה ready לא ייחשב הצלחה.</p>
<p><strong>9. Keep-alive timeouts בסדר הנכון.</strong> ה-idle timeout של מי שלפניך (LB, ingress) חייב להיות <em>קצר</em> מה-keep-alive timeout של האפליקציה. אם האפליקציה סוגרת חיבורים שקטים קודם, ה-LB ישלח מדי פעם בקשה על socket שהאפליקציה בדיוק סגרה ויחזיר 502. idle timeout של 60 שניות ב-ALB אומר keep-alive של 65 שניות ומעלה באפליקציה.</p>
<blockquote>💡 מהשטח: "יש לנו כמה 502 בכל deploy ואף אחד לא יודע למה" הוא אחד הטיקטים הכי נפוצים בחברות שעובדות עם Kubernetes, וסודות 6, 7 ו-9 פותרים כמעט את כולם.</blockquote>`
      }
    },
    {
      h: { en: "Secrets 10-13: probes and availability", he: "סודות 10-13: probes וזמינות" },
      body: {
        en: `<p><strong>10. Liveness never checks dependencies.</strong> Liveness answers one question: "is this process stuck beyond repair, so a restart would help?". If liveness calls the database and the database blips, the kubelet restarts <em>every</em> Pod at once: a 10-second DB hiccup becomes a 3-minute full outage with cold caches. Liveness = a cheap in-process check (event loop alive, not deadlocked), generous thresholds (<code>failureThreshold: 3</code>, <code>periodSeconds: 10</code> or more).</p>
<p><strong>11. Readiness is about this Pod's ability to serve.</strong> Warmed up, config loaded, local caches primed. Failing readiness because a shared dependency is down removes <em>all</em> Pods from the Service too, turning slow responses into instant 503s for everyone, which is rarely what you want. Use a <code>startupProbe</code> for slow boots instead of a huge <code>initialDelaySeconds</code> on liveness.</p>
<p><strong>12. PodDisruptionBudget on everything with more than one replica.</strong> Without it, a node drain during a cluster upgrade can evict all replicas at once if they share nodes. With <code>maxUnavailable: 1</code>, drains proceed one Pod at a time. But never set a PDB that can't be satisfied (<code>minAvailable</code> equal to replicas, or <code>maxUnavailable: 0</code>): it blocks node drains forever and the platform team will come looking for you.</p>
<p><strong>13. Spread across zones and nodes.</strong> Three replicas mean nothing if the scheduler packs them on one node:</p>
<pre>topologySpreadConstraints:
- maxSkew: 1
  topologyKey: topology.kubernetes.io/zone
  whenUnsatisfiable: ScheduleAnyway        # DoNotSchedule if zone balance is a hard requirement
  labelSelector: { matchLabels: { app: api } }
- maxSkew: 1
  topologyKey: kubernetes.io/hostname
  whenUnsatisfiable: ScheduleAnyway
  labelSelector: { matchLabels: { app: api } }</pre>
<blockquote>⚠️ Production tip: check it, don't assume it. <code>kubectl get pods -l app=api -o custom-columns=POD:.metadata.name,NODE:.spec.nodeName</code> takes two seconds and has saved many teams from "all 3 replicas were on the node that died".</blockquote>`,
        he: `<p><strong>10. Liveness אף פעם לא בודק תלויות.</strong> Liveness עונה על שאלה אחת: "התהליך הזה תקוע בלי תקנה, כך ש-restart יעזור?". אם ה-liveness קורא ל-DB וה-DB מגמגם, ה-kubelet עושה restart ל<em>כל</em> ה-Pods בבת אחת: גמגום של 10 שניות ב-DB הופך להשבתה מלאה של 3 דקות עם caches קרים. Liveness = בדיקה זולה בתוך התהליך (ה-event loop חי, אין deadlock), עם ספים נדיבים (<code>failureThreshold: 3</code>, <code>periodSeconds: 10</code> ומעלה).</p>
<p><strong>11. Readiness עוסק ביכולת של ה-Pod הזה לשרת.</strong> עשה warm-up, טען config, מילא caches מקומיים. כש-readiness נכשל בגלל שתלות משותפת למטה, גם <em>כל</em> ה-Pods יוצאים מה-Service, ותגובות איטיות הופכות ל-503 מיידי לכולם, וזה כמעט אף פעם לא מה שרצית. לעלייה איטית משתמשים ב-<code>startupProbe</code> במקום <code>initialDelaySeconds</code> ענק על ה-liveness.</p>
<p><strong>12. PodDisruptionBudget על כל מה שיש לו יותר מ-replica אחד.</strong> בלעדיו, drain של node בזמן שדרוג קלאסטר יכול לפנות את כל ה-replicas בבת אחת אם הם יושבים על אותם nodes. עם <code>maxUnavailable: 1</code>, ה-drain מתקדם Pod אחד בכל פעם. אבל אף פעם לא מגדירים PDB שאי אפשר לספק (<code>minAvailable</code> ששווה למספר ה-replicas, או <code>maxUnavailable: 0</code>): הוא חוסם drain של nodes לנצח, וצוות הפלטפורמה יבוא לחפש אותך.</p>
<p><strong>13. מפזרים על zones ועל nodes.</strong> שלושה replicas לא שווים כלום אם ה-scheduler דוחס אותם על node אחד:</p>
<pre>topologySpreadConstraints:
- maxSkew: 1
  topologyKey: topology.kubernetes.io/zone
  whenUnsatisfiable: ScheduleAnyway        # DoNotSchedule if zone balance is a hard requirement
  labelSelector: { matchLabels: { app: api } }
- maxSkew: 1
  topologyKey: kubernetes.io/hostname
  whenUnsatisfiable: ScheduleAnyway
  labelSelector: { matchLabels: { app: api } }</pre>
<blockquote>⚠️ טיפ לפרודקשן: תבדוק, אל תניח. <code>kubectl get pods -l app=api -o custom-columns=POD:.metadata.name,NODE:.spec.nodeName</code> לוקח שתי שניות, והציל הרבה צוותים מ"כל 3 ה-replicas היו על ה-node שמת".</blockquote>`
      }
    },
    {
      h: { en: "Secrets 14-16: DNS, images and guardrails", he: "סודות 14-16: DNS, images ומעקות בטיחות" },
      body: {
        en: `<p><strong>14. ndots:5 and the external-call tax.</strong> A Pod's <code>/etc/resolv.conf</code> has <code>options ndots:5</code> and search domains like <code>shop.svc.cluster.local svc.cluster.local cluster.local</code>. Any name with fewer than 5 dots is tried with each search suffix <em>first</em>. So <code>api.stripe.com</code> (2 dots) becomes:</p>
<pre>api.stripe.com.shop.svc.cluster.local     NXDOMAIN   (A and AAAA)
api.stripe.com.svc.cluster.local          NXDOMAIN
api.stripe.com.cluster.local              NXDOMAIN
(+ the node's own search domains, e.g. eu-west-1.compute.internal)
api.stripe.com                            answer     (finally)</pre>
<p>That's 6-10 queries instead of 2 per lookup, multiplied across thousands of Pods: CoreDNS load and conntrack pressure, and occasionally 5 s timeouts when a UDP packet drops. Fixes: a trailing dot in config for external FQDNs (<code>api.stripe.com.</code>), or lower ndots for that workload:</p>
<pre>dnsConfig:
  options:
  - name: ndots
    value: "2"</pre>
<p>Plus NodeLocal DNSCache for large clusters, and connection reuse so the app doesn't resolve on every request.</p>
<p><strong>15. Images: pin by digest, know the pull policy.</strong> A tag is a moving pointer; <code>api:1.4</code> today and tomorrow can be different bytes, and two Pods of the "same" Deployment can run different code. Pin <code>image: registry/api@sha256:3f1c...</code> (GitOps tools and CI can write the digest). The default pull policy is <code>Always</code> for <code>:latest</code> or no tag, otherwise <code>IfNotPresent</code>, which means a re-pushed tag is silently <em>not</em> pulled on nodes that already have the old one.</p>
<p><strong>16. ResourceQuota + LimitRange per namespace.</strong> A LimitRange gives default requests and limits to containers that forgot them (BestEffort Pods are the first evicted and the noisiest neighbors), and a ResourceQuota caps a team's total so one runaway HPA or a CronJob loop can't eat the cluster. Remember the trap: quota rejections appear on the ReplicaSet (<code>kubectl describe rs</code>), not on any Pod, because the Pod was never created.</p>`,
        he: `<p><strong>14. ndots:5 והמס על קריאות חיצוניות.</strong> ב-<code>/etc/resolv.conf</code> של Pod יש <code>options ndots:5</code> ו-search domains כמו <code>shop.svc.cluster.local svc.cluster.local cluster.local</code>. כל שם עם פחות מ-5 נקודות נבדק <em>קודם</em> עם כל סיומת חיפוש. כך <code>api.stripe.com</code> (2 נקודות) הופך לרצף הזה:</p>
<pre>api.stripe.com.shop.svc.cluster.local     NXDOMAIN   (A and AAAA)
api.stripe.com.svc.cluster.local          NXDOMAIN
api.stripe.com.cluster.local              NXDOMAIN
(+ the node's own search domains, e.g. eu-west-1.compute.internal)
api.stripe.com                            answer     (finally)</pre>
<p>אלה 6-10 שאילתות במקום 2 לכל פענוח, כפול אלפי Pods: עומס על CoreDNS ולחץ על conntrack, ולפעמים timeouts של 5 שניות כשפקטת UDP נופלת. תיקונים: נקודה בסוף השם ב-config לשמות חיצוניים מלאים (<code>api.stripe.com.</code>), או ndots נמוך יותר ל-workload הזה:</p>
<pre>dnsConfig:
  options:
  - name: ndots
    value: "2"</pre>
<p>ובנוסף NodeLocal DNSCache לקלאסטרים גדולים, ושימוש חוזר בחיבורים כדי שהאפליקציה לא תפענח בכל בקשה.</p>
<p><strong>15. Images: נועלים לפי digest ומכירים את ה-pull policy.</strong> tag הוא מצביע שזז; <code>api:1.4</code> היום ומחר יכולים להיות בייטים שונים, ושני Pods של "אותו" Deployment יכולים להריץ קוד שונה. נועלים <code>image: registry/api@sha256:3f1c...</code> (כלי GitOps וה-CI יכולים לכתוב את ה-digest). ה-pull policy כברירת מחדל הוא <code>Always</code> ל-<code>:latest</code> או כשאין tag, ואחרת <code>IfNotPresent</code>, כלומר tag שנדחף מחדש <em>לא</em> נמשך בשקט על nodes שכבר יש להם את הישן.</p>
<p><strong>16. ResourceQuota ו-LimitRange לכל namespace.</strong> LimitRange נותן requests ו-limits כברירת מחדל לקונטיינרים ששכחו (Pods מסוג BestEffort מפונים ראשונים והם השכנים הכי רועשים), ו-ResourceQuota מגביל את הסך של צוות כך ש-HPA שהשתולל או לולאה של CronJob לא יאכלו את הקלאסטר. זכור את המלכודת: דחיות של quota מופיעות על ה-ReplicaSet (<code>kubectl describe rs</code>), לא על Pod, כי ה-Pod אף פעם לא נוצר.</p>`
      }
    },
    {
      h: { en: "Secrets 17-20: kubectl like an expert", he: "סודות 17-20: kubectl כמו מומחה" },
      body: {
        en: `<p><strong>17. Ask the API for exactly what you need.</strong> Sorting, columns and jsonpath turn kubectl from a wall of text into answers:</p>
<pre># Pods that restarted the most, cluster-wide
kubectl get pods -A --sort-by='.status.containerStatuses[0].restartCount' | tail -5

# Which node and image is each replica on?
kubectl get pods -l app=api -o custom-columns=POD:.metadata.name,NODE:.spec.nodeName,IMAGE:.spec.containers[0].image

# Every container's last termination reason (find hidden OOMKills)
kubectl get pods -A -o jsonpath='{range .items[*]}{.metadata.namespace}/{.metadata.name}{"\t"}{.status.containerStatuses[*].lastState.terminated.reason}{"\n"}{end}' | grep OOM

# Node allocatable vs what's requested
kubectl describe nodes | grep -A6 'Allocated resources'</pre>
<p><strong>18. Events for one object, live.</strong> <code>kubectl events --for pod/api-7d9f-x2k4p --watch</code> shows only that object's events, in time order. Events expire after about an hour by default, so ship them to your log backend if you want them in tomorrow's postmortem.</p>
<p><strong>19. Debug the node without SSH.</strong> <code>kubectl debug node/NODE -it --image=busybox:1.36</code> then <code>chroot /host</code>: kubelet logs, <code>crictl ps</code>, disk, dmesg, with no bastion and no SSH keys. And <code>kubectl get --raw /api/v1/nodes/NODE/proxy/stats/summary</code> shows the kubelet's own view of per-Pod usage and ephemeral storage.</p>
<p><strong>20. Preview before you change, verify who can.</strong> <code>kubectl diff -f deploy.yaml</code> shows the exact change against the live object; <code>kubectl apply --dry-run=server</code> runs admission webhooks and validation without persisting; <code>kubectl auth can-i delete pods -n shop --as=system:serviceaccount:shop:ci</code> answers RBAC questions in one line. And always know your context: a prompt that shows the current cluster and namespace has prevented more outages than any policy engine.</p>
<blockquote>💡 Real world: the expert habit behind all 20 secrets is the same: don't trust the YAML you meant to apply, check what the cluster actually did. Two-second commands like custom-columns, events --for and diff are how experts stay right.</blockquote>`,
        he: `<p><strong>17. מבקשים מה-API בדיוק את מה שצריך.</strong> מיון, עמודות ו-jsonpath הופכים את kubectl מקיר של טקסט לתשובות:</p>
<pre># Pods that restarted the most, cluster-wide
kubectl get pods -A --sort-by='.status.containerStatuses[0].restartCount' | tail -5

# Which node and image is each replica on?
kubectl get pods -l app=api -o custom-columns=POD:.metadata.name,NODE:.spec.nodeName,IMAGE:.spec.containers[0].image

# Every container's last termination reason (find hidden OOMKills)
kubectl get pods -A -o jsonpath='{range .items[*]}{.metadata.namespace}/{.metadata.name}{"\t"}{.status.containerStatuses[*].lastState.terminated.reason}{"\n"}{end}' | grep OOM

# Node allocatable vs what's requested
kubectl describe nodes | grep -A6 'Allocated resources'</pre>
<p><strong>18. Events של אובייקט אחד, בזמן אמת.</strong> <code>kubectl events --for pod/api-7d9f-x2k4p --watch</code> מראה רק את ה-events של האובייקט הזה, לפי סדר הזמן. Events נמחקים אחרי בערך שעה כברירת מחדל, אז שולחים אותם למערכת הלוגים אם רוצים אותם ב-postmortem של מחר.</p>
<p><strong>19. מדבגים את ה-node בלי SSH.</strong> <code>kubectl debug node/NODE -it --image=busybox:1.36</code> ואז <code>chroot /host</code>: לוגים של kubelet, <code>crictl ps</code>, דיסק, dmesg, בלי bastion ובלי מפתחות SSH. והפקודה <code>kubectl get --raw /api/v1/nodes/NODE/proxy/stats/summary</code> מראה את המבט של ה-kubelet עצמו על השימוש של כל Pod ועל ה-ephemeral storage.</p>
<p><strong>20. רואים לפני שמשנים, ובודקים מי מורשה.</strong> <code>kubectl diff -f deploy.yaml</code> מראה את השינוי המדויק מול האובייקט החי; <code>kubectl apply --dry-run=server</code> מריץ admission webhooks ו-validation בלי לשמור; <code>kubectl auth can-i delete pods -n shop --as=system:serviceaccount:shop:ci</code> עונה על שאלות RBAC בשורה אחת. ותמיד תדע באיזה context אתה: prompt שמראה את הקלאסטר וה-namespace הנוכחיים מנע יותר השבתות מכל policy engine.</p>
<blockquote>💡 מהשטח: ההרגל שמאחורי כל 20 הסודות הוא אותו הרגל: לא סומכים על ה-YAML שהתכוונת להחיל, בודקים מה הקלאסטר באמת עשה. פקודות של שתי שניות כמו custom-columns, ה-events --for וה-diff הן הדרך שבה מומחים נשארים צודקים.</blockquote>`
      }
    }
  ],
  diagram: "kubectl delete pod / rollout\n   |-- kubelet: run preStop (sleep 10) ----> then SIGTERM -> app drains -> exit (within grace 45s)\n   |-- control plane: remove from EndpointSlice -> kube-proxy / ingress / LB update (takes seconds)\n   the sleep covers the gap: no request hits a closed socket",
  handsOn: [
    { cmd: "kubectl get pods -A -o jsonpath='{range .items[*]}{.metadata.name}{\"\\t\"}{.status.containerStatuses[*].lastState.terminated.reason}{\"\\n\"}{end}' | grep -i oom",
      what: { en: "Find every container whose last termination was OOMKilled, even if it's Running now.", he: "מוצאים כל קונטיינר שהסיום האחרון שלו היה OOMKilled, גם אם עכשיו הוא Running." } },
    { cmd: "kubectl exec deploy/api -- cat /etc/resolv.conf",
      what: { en: "See ndots and the search list your Pod really uses; count how many lookups an external name will cost.", he: "רואים את ה-ndots ואת רשימת ה-search שה-Pod שלך באמת משתמש בהם; סופרים כמה שאילתות שם חיצוני יעלה." } },
    { cmd: "kubectl get pods -l app=api -o wide && kubectl get nodes -L topology.kubernetes.io/zone",
      what: { en: "Check replica spread with your own eyes: which node each replica is on, then which zone each node is in.", he: "בודקים את פיזור ה-replicas בעיניים: על איזה node כל replica, ואז באיזה zone כל node." } },
    { cmd: "kubectl events --for deploy/api --watch",
      what: { en: "Live, ordered events for one object during a rollout.", he: "Events חיים ומסודרים לאובייקט אחד בזמן rollout." } }
  ],
  mnemonic: {
    en: "\"Measure, Sleep, Spread, Shallow liveness, Dots, Digest\": requests from data, preStop sleep, zone spread + PDB, liveness never checks deps, ndots for external names, images by digest.",
    he: "\"מודדים, ישנים, מפזרים, liveness רדוד, נקודות, digest\": requests מנתונים, preStop sleep, פיזור zones ו-PDB, liveness לא בודק תלויות, ndots לשמות חיצוניים, images לפי digest."
  },
  pitfalls: [
    { en: "Liveness probes that call the database or other services. A dependency blip restarts every replica at once and turns a hiccup into a full outage.", he: "Liveness probes שקוראים ל-DB או לשירותים אחרים. גמגום בתלות עושה restart לכל ה-replicas בבת אחת והופך גמגום להשבתה מלאה." },
    { en: "A PDB with minAvailable equal to the replica count. Node drains hang forever, cluster upgrades stall, and the platform team has to delete your PDB by hand.", he: "PDB עם minAvailable ששווה למספר ה-replicas. ה-drain של nodes נתקע לנצח, שדרוגי קלאסטר נעצרים, וצוות הפלטפורמה צריך למחוק את ה-PDB שלך ידנית." },
    { en: "Shell-form CMD in the Dockerfile. SIGTERM goes to /bin/sh, the app never drains, and every deploy ends with SIGKILL after the grace period.", he: "CMD בצורת shell ב-Dockerfile. ה-SIGTERM מגיע ל-/bin/sh, האפליקציה אף פעם לא מסיימת את הבקשות שבדרך, וכל deploy נגמר ב-SIGKILL אחרי ה-grace period." },
    { en: "Re-pushing a mutable tag and expecting nodes to pull it. With IfNotPresent, nodes that already have the tag keep running the old bytes.", he: "לדחוף מחדש tag שמשתנה ולצפות שה-nodes ימשכו אותו. עם IfNotPresent, nodes שכבר יש להם את ה-tag ממשיכים להריץ את הבייטים הישנים." }
  ],
  interview: [
    { q: { en: "Users see a few 502s on every deployment. What's going on and how do you fix it?", he: "משתמשים רואים כמה 502 בכל deploy. מה קורה ואיך מתקנים?" },
      a: { en: "Pod termination and endpoint removal happen in parallel. The kubelet sends SIGTERM while kube-proxy, the ingress controller and the cloud LB are still a few seconds behind on removing the Pod, so requests reach a process that already stopped listening. Fix: a preStop sleep of 5-15 s so the Pod keeps serving until it's out of rotation, then graceful SIGTERM handling (stop accepting, drain, exit) with terminationGracePeriodSeconds covering both, exec-form CMD so the signal reaches the app, maxUnavailable 0, and an LB idle timeout shorter than the app's keep-alive timeout.", he: "סיום ה-Pod וההוצאה מה-endpoints קורים במקביל. ה-kubelet שולח SIGTERM בזמן ש-kube-proxy, ה-ingress controller וה-LB של הענן עדיין כמה שניות מאחור בהוצאת ה-Pod, אז בקשות מגיעות לתהליך שכבר הפסיק להאזין. תיקון: preStop sleep של 5-15 שניות כדי שה-Pod ימשיך לשרת עד שהוא מחוץ לרוטציה, ואז טיפול מסודר ב-SIGTERM (מפסיקים לקבל, מסיימים, יוצאים) עם terminationGracePeriodSeconds שמכסה את שניהם, CMD בצורת exec כדי שה-signal יגיע לאפליקציה, maxUnavailable של 0, ו-idle timeout של ה-LB שקצר מה-keep-alive של האפליקציה." } },
    { q: { en: "Should you set CPU limits? Defend your answer.", he: "צריך להגדיר CPU limits? תגן על התשובה שלך." },
      a: { en: "It depends on the cluster. CPU limits are enforced by CFS quota per 100 ms period, so a multi-threaded service can be throttled during bursts even when the node is idle, which shows up as p99 spikes. For latency-sensitive services on a cluster where every Pod has sensible requests, I'd set requests from measured usage and skip CPU limits, since requests already guarantee each Pod its share under contention. In multi-tenant or cost-capped clusters I keep limits, set them well above requests, and alert on the throttled-periods ratio. Memory is different: always set a memory limit, usually equal to the request.", he: "תלוי בקלאסטר. CPU limits נאכפים דרך CFS quota בכל תקופה של 100 ms, אז שירות עם הרבה threads יכול לקבל throttling בזמן burst גם כשה-node ריק, וזה נראה כמו קפיצות ב-p99. לשירותים רגישים ל-latency בקלאסטר שבו לכל Pod יש requests הגיוניים, הייתי מגדיר requests לפי שימוש שנמדד ומוותר על CPU limits, כי ה-requests כבר מבטיחים לכל Pod את החלק שלו כשיש תחרות. בקלאסטרים עם הרבה tenants או עם תקרת עלות אני שומר limits, מגדיר אותם הרבה מעל ה-requests, ושם alert על היחס של throttled periods. זיכרון זה סיפור אחר: תמיד מגדירים memory limit, בדרך כלל שווה ל-request." } }
  ],
  quiz: [
    { q: { en: "Why does a liveness probe that checks the database make outages worse?", he: "למה liveness probe שבודק את ה-DB מחמיר השבתות?" },
      options: [
        { en: "It adds load to the database", he: "הוא מוסיף עומס על ה-DB" },
        { en: "A short DB blip fails liveness on every Pod, so all replicas restart at once with cold caches", he: "גמגום קצר ב-DB מכשיל את ה-liveness בכל ה-Pods, וכל ה-replicas עושים restart יחד עם caches קרים" },
        { en: "Liveness probes can't open TCP connections", he: "Liveness probes לא יכולים לפתוח חיבורי TCP" },
        { en: "It makes the Pod Guaranteed QoS", he: "הוא הופך את ה-Pod ל-QoS מסוג Guaranteed" }
      ], answer: 1,
      explain: { en: "A restart can't fix a database outage, but it does destroy warm state and capacity on every replica simultaneously. Liveness should only check the process itself.", he: "restart לא יכול לתקן השבתה של DB, אבל הוא כן הורס state חם וקיבולת בכל ה-replicas בו זמנית. liveness צריך לבדוק רק את התהליך עצמו." } },
    { q: { en: "With the default ndots:5, how is api.stripe.com resolved from a Pod?", he: "עם ndots:5 כברירת מחדל, איך api.stripe.com מתפענח מתוך Pod?" },
      options: [
        { en: "Directly, because it's a full domain name", he: "ישירות, כי זה שם דומיין מלא" },
        { en: "First with each cluster search suffix (several NXDOMAINs), then as an absolute name", he: "קודם עם כל סיומת חיפוש של הקלאסטר (כמה NXDOMAIN), ורק אז כשם מוחלט" },
        { en: "Only through the node's /etc/hosts", he: "רק דרך /etc/hosts של ה-node" },
        { en: "Through the Kubernetes API server", he: "דרך ה-API server של Kubernetes" }
      ], answer: 1,
      explain: { en: "It has 2 dots, fewer than 5, so the resolver tries the search domains first. A trailing dot or a lower ndots for that workload skips the wasted lookups.", he: "יש בו 2 נקודות, פחות מ-5, אז ה-resolver מנסה קודם את ה-search domains. נקודה בסוף השם או ndots נמוך יותר ל-workload הזה חוסכים את השאילתות המבוזבזות." } },
    { q: { en: "Which setting directly prevents requests from reaching a Pod that's shutting down before the load balancers notice?", he: "איזו הגדרה מונעת ישירות מבקשות להגיע ל-Pod שנסגר לפני שה-load balancers שמים לב?" },
      options: [
        { en: "A larger readiness initialDelaySeconds", he: "initialDelaySeconds גדול יותר ב-readiness" },
        { en: "A preStop sleep of a few seconds, within terminationGracePeriodSeconds", he: "preStop sleep של כמה שניות, בתוך ה-terminationGracePeriodSeconds" },
        { en: "imagePullPolicy: Always", he: "imagePullPolicy: Always" },
        { en: "A higher CPU limit", he: "CPU limit גבוה יותר" }
      ], answer: 1,
      explain: { en: "The sleep delays SIGTERM while endpoint removal propagates, so the Pod keeps serving until nothing routes to it anymore.", he: "ה-sleep דוחה את ה-SIGTERM בזמן שההוצאה מה-endpoints מתפשטת, כך שה-Pod ממשיך לשרת עד ששום דבר כבר לא מנותב אליו." } },
    { q: { en: "A Deployment shows 0/3 ready and there are no Pods at all. Where do you look first?", he: "Deployment מראה 0/3 ready ואין בכלל Pods. איפה מסתכלים קודם?" },
      options: [
        { en: "kubectl logs on the Deployment", he: "kubectl logs על ה-Deployment" },
        { en: "kubectl describe rs: a ResourceQuota or admission webhook may be rejecting Pod creation", he: "kubectl describe rs: ResourceQuota או admission webhook עלולים לדחות את יצירת ה-Pod" },
        { en: "The node's dmesg", he: "ה-dmesg של ה-node" },
        { en: "CoreDNS logs", he: "הלוגים של CoreDNS" }
      ], answer: 1,
      explain: { en: "No Pod means nothing to describe or log; the rejection is recorded on the ReplicaSet that tried to create Pods.", he: "אין Pod אומר שאין מה לעשות לו describe או logs; הדחייה נרשמת על ה-ReplicaSet שניסה ליצור Pods." } }
  ],
  playground: "resources",
  related: ["k8s-resources", "k8s-probes", "k8s-scheduling", "net-dns", "k8s-kubectl-power-tips", "k8s-troubleshooting-playbook", "k8s-deployments", "rel-measure-resource-needs"]
});

// ------------------------------------------------------------------ 5. The expert mindset: mental models
INFRA.lessons.push({
  id: "mind-expert-thinking",
  track: "mastery",
  order: 5,
  icon: "🧠",
  level: 3,
  minutes: 16,
  title: { en: "How Experts Think: Mental Models for Infrastructure", he: "איך מומחים חושבים: מודלים מנטליים לתשתיות" },
  tldr: {
    en: "Before acting, experts ask how big the blast radius is and whether the change is reversible; they invert ('how would this fail?'), follow second-order effects, respect fences they don't understand yet, check common causes before exotic ones, estimate with numbers (Little's law, back-of-envelope), say 'I don't know yet' out loud, write things down, and stay deliberately calm.",
    he: "לפני שפועלים, מומחים שואלים כמה גדול ה-blast radius והאם אפשר לבטל את השינוי; הם הופכים את השאלה ('איך זה ייכשל?'), עוקבים אחרי השפעות מסדר שני, מכבדים גדרות שעוד לא הבינו, בודקים סיבות נפוצות לפני אקזוטיות, מעריכים עם מספרים (חוק Little, חישוב על גב מעטפה), אומרים בקול 'אני עוד לא יודע', כותבים הכול, ונשארים רגועים בכוונה."
  },
  analogy: {
    en: "An experienced mountain guide doesn't climb faster than the beginner; she decides better. Before every step she asks: if this goes wrong, who falls and how far (blast radius)? Can I climb back down from here (reversibility)? If the weather turns, what happens to the group two hours later (second-order effects)? Most accidents happen on easy terrain to tired people (base rates). And when she doesn't know the route, she says so and stops to check the map.",
    he: "מדריכת הרים מנוסה לא מטפסת מהר יותר מהמתחיל; היא מחליטה טוב יותר. לפני כל צעד היא שואלת: אם זה משתבש, מי נופל ומאיזה גובה (blast radius)? אפשר לרדת חזרה מכאן (הפיכות)? אם מזג האוויר מתהפך, מה קורה לקבוצה שעתיים אחר כך (השפעות מסדר שני)? רוב התאונות קורות בשטח קל לאנשים עייפים (שיעורי בסיס). וכשהיא לא מכירה את המסלול, היא אומרת את זה ועוצרת לבדוק במפה."
  },
  sections: [
    {
      h: { en: "Blast radius and reversibility: the two questions before any change", he: "Blast radius והפיכות: שתי השאלות לפני כל שינוי" },
      body: {
        en: `<p>Experts move fast on most things and slow on a few. The skill is knowing which is which, and two questions decide it:</p>
<ul>
<li><strong>Blast radius:</strong> if this is wrong, who is hurt? One Pod, one tenant, one region, every customer? A config change to a global load balancer has a blast radius of "everyone"; a change behind a feature flag at 1% has "1% of users for a few minutes".</li>
<li><strong>Reversibility:</strong> if it's wrong, how fast can I undo it, and does undo restore everything? Amazon calls these one-way and two-way doors.</li>
</ul>
<table>
<tr><th>Change</th><th>Door</th><th>How experts handle it</th></tr>
<tr><td>Feature flag flip, Deployment image change</td><td>Two-way (undo in a minute)</td><td>Move fast, canary, watch the SLO, roll back on doubt</td></tr>
<tr><td>Scaling a node pool, changing an HPA target</td><td>Two-way</td><td>Just do it, with a note in the channel</td></tr>
<tr><td>DROP COLUMN, deleting a bucket, rotating a KMS key and destroying the old one</td><td>One-way (data is gone)</td><td>Slow down: expand/contract migration, backups verified, a second pair of eyes, do it in two steps days apart</td></tr>
<tr><td>Changing a public API contract, DNS TTL to 1 week</td><td>Effectively one-way (clients and caches outside your control)</td><td>Versioning, deprecation windows, lower the TTL days before</td></tr>
</table>
<p>The expert move is <strong>turning one-way doors into two-way doors</strong>: rename instead of delete, stop writing before dropping, keep the old version deployable, ship behind a flag, migrate 1% of tenants first. And shrinking blast radius by design: cells, per-AZ rollouts, canaries.</p>
<blockquote>💡 Real world: many of the largest public cloud outages started as routine changes with a global blast radius: a config pushed to every region at once, a command with a typo that removed more capacity than intended. Their postmortems almost always end with the same fixes: staged rollouts, rate limits on the tool itself, and smaller blast radius per step.</blockquote>`,
        he: `<p>מומחים זזים מהר ברוב הדברים ולאט בכמה מהם. המיומנות היא לדעת מה זה מה, ושתי שאלות מכריעות:</p>
<ul>
<li><strong>Blast radius:</strong> אם זה שגוי, למי זה כואב? Pod אחד, tenant אחד, region אחד, כל הלקוחות? שינוי config ב-load balancer גלובלי הוא עם blast radius של "כולם"; שינוי מאחורי feature flag ב-1% הוא "1% מהמשתמשים לכמה דקות".</li>
<li><strong>הפיכות:</strong> אם זה שגוי, כמה מהר אפשר לבטל, והאם הביטול מחזיר הכול? ב-Amazon קוראים לזה דלתות חד-כיווניות ודו-כיווניות.</li>
</ul>
<table>
<tr><th>שינוי</th><th>דלת</th><th>איך מומחים מטפלים</th></tr>
<tr><td>החלפת feature flag, שינוי image ב-Deployment</td><td>דו-כיוונית (ביטול תוך דקה)</td><td>זזים מהר, canary, מסתכלים על ה-SLO, rollback בכל ספק</td></tr>
<tr><td>הגדלת node pool, שינוי יעד של HPA</td><td>דו-כיוונית</td><td>פשוט עושים, עם הודעה בערוץ</td></tr>
<tr><td>DROP COLUMN, מחיקת bucket, החלפת מפתח KMS והשמדת הישן</td><td>חד-כיוונית (הנתונים נעלמו)</td><td>מאטים: migration בשיטת expand/contract, גיבויים מאומתים, זוג עיניים נוסף, ובשני שלבים בהפרש של ימים</td></tr>
<tr><td>שינוי חוזה של API ציבורי, TTL של DNS לשבוע</td><td>בפועל חד-כיוונית (לקוחות ו-caches מחוץ לשליטתך)</td><td>גרסאות, חלונות deprecation, הורדת ה-TTL כמה ימים לפני</td></tr>
</table>
<p>המהלך של מומחה הוא <strong>להפוך דלתות חד-כיווניות לדו-כיווניות</strong>: לשנות שם במקום למחוק, להפסיק לכתוב לפני שמוחקים, לשמור את הגרסה הישנה מוכנה ל-deploy, לשחרר מאחורי flag, להעביר קודם 1% מה-tenants. וגם להקטין את ה-blast radius כבר בתכנון: cells, rollouts לפי AZ, canaries.</p>
<blockquote>💡 מהשטח: הרבה מההשבתות הגדולות בעננים הציבוריים התחילו כשינויים שגרתיים עם blast radius גלובלי: config שנדחף לכל ה-regions בבת אחת, פקודה עם טעות הקלדה שהורידה יותר קיבולת ממה שהתכוונו. ה-postmortems שלהן כמעט תמיד נגמרים באותם תיקונים: rollouts בשלבים, הגבלת קצב על הכלי עצמו, ו-blast radius קטן יותר בכל צעד.</blockquote>`
      }
    },
    {
      h: { en: "Inversion, second-order effects and first principles", he: "היפוך, השפעות מסדר שני ועקרונות ראשונים" },
      body: {
        en: `<p><strong>Inversion: "how would this fail?"</strong> Instead of asking "will this design work?" (everyone says yes), ask "it's six months from now and this caused a SEV1; what happened?". This pre-mortem surfaces the failure modes people are too polite to raise: the single NAT gateway, the cron that assumes one replica, the cert nobody owns.</p>
<p><strong>Second-order effects: "and then what?"</strong> Most infra disasters are a sensible local action with a bad second step:</p>
<ul>
<li><strong>Retries amplify.</strong> Three layers that each try 3 times turn one failing call into 3 × 3 × 3 = 27 calls to the struggling backend. Retry at one layer, with exponential backoff, jitter and a retry budget.</li>
<li><strong>Autoscaling moves the bottleneck.</strong> The HPA doubles the API from 20 to 40 Pods; each holds a pool of 20 DB connections; Postgres with <code>max_connections=500</code> now sees 800 attempts and starts refusing everyone.</li>
<li><strong>Synchronized timers.</strong> A cache with a fixed 60 min TTL warmed at deploy time expires everywhere at once, an hour later, and the stampede hits the database. Add jitter to TTLs.</li>
<li><strong>Failover doubles load.</strong> Losing one of two AZs sends 100% of traffic to the survivor. If each AZ ran at 70%, the survivor needs 140%.</li>
</ul>
<p><strong>First principles: reason from the numbers, not from analogy.</strong> "Kafka is for scale, so we need Kafka" is analogy. "We have 300 events per second of 1 KB, which is 300 KB/s, and one Postgres table handles that with room for 50x" is first principles. Experts strip a problem down to the quantities that matter (requests per second, bytes, latency budget, failure rate) and let the numbers choose the architecture.</p>
<blockquote>⚠️ Production tip: in every design review, ask one inversion question ("what's the first thing that breaks at 10x?") and one second-order question ("when this fails over, what gets the extra load?"). Two questions, asked every time, catch a surprising share of future incidents.</blockquote>`,
        he: `<p><strong>היפוך: "איך זה ייכשל?"</strong> במקום לשאול "התכנון הזה יעבוד?" (כולם עונים כן), שואלים "עברו שישה חודשים וזה גרם ל-SEV1; מה קרה?". ה-pre-mortem הזה מציף את מצבי הכשל שאנשים מנומסים מדי להעלות: ה-NAT gateway היחיד, ה-cron שמניח שיש replica אחד, התעודה שאין לה בעלים.</p>
<p><strong>השפעות מסדר שני: "ומה אז?"</strong> רוב אסונות התשתית הם פעולה מקומית הגיונית עם צעד שני גרוע:</p>
<ul>
<li><strong>Retries מגבירים.</strong> שלוש שכבות שכל אחת מנסה 3 פעמים הופכות קריאה אחת שנכשלת ל-27 = 3 × 3 × 3 קריאות ל-backend שכבר נאבק. עושים retry בשכבה אחת, עם exponential backoff, jitter ו-retry budget.</li>
<li><strong>Autoscaling מזיז את צוואר הבקבוק.</strong> ה-HPA מכפיל את ה-API מ-20 ל-40 Pods; לכל אחד pool של 20 חיבורי DB; Postgres עם <code>max_connections=500</code> רואה עכשיו 800 ניסיונות ומתחיל לסרב לכולם.</li>
<li><strong>טיימרים מסונכרנים.</strong> cache עם TTL קבוע של 60 דקות שהתחמם בזמן ה-deploy פג בכל המקומות בבת אחת, שעה אחר כך, וההסתערות פוגעת ב-DB. מוסיפים jitter ל-TTL.</li>
<li><strong>Failover מכפיל עומס.</strong> כשמאבדים אחד משני AZs, 100% מהתעבורה עוברים לשורד. אם כל AZ רץ ב-70%, השורד צריך 140%.</li>
</ul>
<p><strong>עקרונות ראשונים: חושבים מהמספרים, לא מאנלוגיה.</strong> "Kafka זה בשביל scale, אז צריך Kafka" זו אנלוגיה. "יש לנו 300 events בשנייה של 1 KB, כלומר 300 KB/s, וטבלה אחת ב-Postgres מחזיקה את זה עם מרווח של פי 50" אלה עקרונות ראשונים. מומחים מפשיטים בעיה עד לכמויות שחשובות (בקשות בשנייה, בייטים, תקציב latency, שיעור כשלים) ונותנים למספרים לבחור את הארכיטקטורה.</p>
<blockquote>⚠️ טיפ לפרודקשן: בכל design review, תשאל שאלת היפוך אחת ("מה הדבר הראשון שנשבר בפי 10?") ושאלה אחת מסדר שני ("כשזה עושה failover, מי מקבל את העומס הנוסף?"). שתי שאלות, בכל פעם, תופסות חלק מפתיע מהתקלות העתידיות.</blockquote>`
      }
    },
    {
      h: { en: "Chesterton's fence, Hanlon's razor, base rates, and 'it's always DNS'", he: "הגדר של צ'סטרטון, התער של הנלון, שיעורי בסיס, ו'זה תמיד DNS'" },
      body: {
        en: `<p><strong>Chesterton's fence.</strong> You find a strange iptables rule, a <code>sleep 3</code> in a startup script, a hard-coded <code>ndots:2</code>. The junior deletes it because it looks pointless. The expert first finds out why it was put there: <code>git log -S 'sleep 3'</code>, <code>git blame</code>, the linked ticket, a question in the team channel. Often it's a scar from an old incident. If you can't find the reason, remove it like a one-way door: behind a flag, in one place first, with a way back.</p>
<p><strong>Hanlon's razor.</strong> "Never attribute to malice what is adequately explained by mistakes." When traffic spikes and connections drop, check the deploy, the retry loop and the misconfigured client before declaring a DDoS. When another team's change broke you, assume they didn't know you depended on it, because they almost certainly didn't. This keeps incidents technical instead of political, and it's usually correct.</p>
<p><strong>Base rates.</strong> Rare causes are rare. A rough order of what actually breaks production: a recent change (deploy, config, flag), a dependency, capacity (disk, connections, quotas, memory), expired things (certs, tokens, credentials), DNS, and only far behind those the kernel bug, the compiler bug or the cosmic ray. Check the common causes first even when the exotic theory is more interesting.</p>
<p><strong>"It's always DNS" as humility, not a joke.</strong> The meme exists because DNS sits under everything, caches answers for a TTL you forgot about, and fails in ways that look like application bugs. The expert lesson isn't "blame DNS"; it's "<em>prove</em> the foundations instead of assuming them": resolve the name from the Pod, check the cert from the client side, confirm the config the process actually loaded (<code>/proc/PID/environ</code>, the mounted file, the running flag value).</p>
<blockquote>💡 Real world: a team spent a day convinced they were under attack because a partner's traffic tripled overnight. The partner had shipped a client with no backoff that retried every failed call in a tight loop. One email fixed it; a WAF rule would have blocked a paying customer.</blockquote>`,
        he: `<p><strong>הגדר של צ'סטרטון.</strong> אתה מוצא חוק iptables מוזר, <code>sleep 3</code> בסקריפט עלייה, <code>ndots:2</code> שמקודד קשיח. הג'וניור מוחק כי זה נראה מיותר. המומחה קודם מברר למה זה שם: <code>git log -S 'sleep 3'</code>, <code>git blame</code>, הטיקט המקושר, שאלה בערוץ של הצוות. הרבה פעמים זו צלקת מתקלה ישנה. אם אי אפשר למצוא את הסיבה, מסירים את זה כמו דלת חד-כיוונית: מאחורי flag, קודם במקום אחד, עם דרך חזרה.</p>
<p><strong>התער של הנלון.</strong> "אל תייחס לזדון את מה שאפשר להסביר בטעות." כשהתעבורה קופצת וחיבורים נופלים, בודקים את ה-deploy, את לולאת ה-retry ואת הלקוח שמוגדר לא נכון לפני שמכריזים על DDoS. כששינוי של צוות אחר שבר אותך, תניח שהם לא ידעו שאתה תלוי בהם, כי כמעט בטוח שלא ידעו. זה שומר על התקלה טכנית ולא פוליטית, ובדרך כלל זה גם נכון.</p>
<p><strong>שיעורי בסיס.</strong> סיבות נדירות הן נדירות. סדר גס של מה שבאמת שובר פרודקשן: שינוי אחרון (deploy, config, flag), תלות, קיבולת (דיסק, חיבורים, quotas, זיכרון), דברים שפגו (תעודות, tokens, credentials), DNS, ורק הרבה אחריהם באג ב-kernel, באג בקומפיילר או קרן קוסמית. בודקים קודם את הסיבות הנפוצות, גם כשהתיאוריה האקזוטית מעניינת יותר.</p>
<p><strong>"זה תמיד DNS" כענווה, לא כבדיחה.</strong> המם קיים כי DNS יושב מתחת לכל דבר, שומר תשובות ל-TTL ששכחת ממנו, ונכשל בצורות שנראות כמו באגים באפליקציה. הלקח של המומחה הוא לא "להאשים את ה-DNS"; הוא "<em>להוכיח</em> את היסודות במקום להניח אותם": לפענח את השם מתוך ה-Pod, לבדוק את התעודה מהצד של הלקוח, לוודא את ה-config שהתהליך באמת טען (<code>/proc/PID/environ</code>, הקובץ שעשו לו mount, הערך של ה-flag שרץ).</p>
<blockquote>💡 מהשטח: צוות בילה יום שלם בטוח שהוא תחת מתקפה כי התעבורה של שותף עסקי שולשה בלילה. השותף שחרר לקוח בלי backoff שניסה שוב כל קריאה שנכשלה בלולאה צפופה. מייל אחד פתר את זה; חוק WAF היה חוסם לקוח משלם.</blockquote>`
      }
    },
    {
      h: { en: "Estimation and Little's law: numbers in your head", he: "הערכות וחוק Little: מספרים בראש" },
      body: {
        en: `<p>Experts estimate before they measure, so they know which measurement would surprise them. The most useful formula in infrastructure is <strong>Little's law</strong>:</p>
<pre>L = λ × W
in-flight requests = arrival rate × time each request spends in the system

2,000 req/s × 0.050 s  = 100 requests in flight
2,000 req/s × 1.000 s  = 2,000 requests in flight   (same traffic, latency went to 1 s)</pre>
<p>That second line explains a whole class of outages: nothing changed in traffic, a dependency got slow, and suddenly every thread pool, connection pool and memory budget sized for 100 concurrent requests has to hold 2,000. It's also how you size pools: a service doing 400 DB queries per second at 5 ms each needs about 400 × 0.005 = 2 connections busy on average; a pool of 10 per Pod is plenty, and 100 per Pod just hurts the database.</p>
<p><strong>Back-of-envelope checks experts do in 30 seconds:</strong></p>
<table>
<tr><th>Question</th><th>Estimate</th></tr>
<tr><td>Log volume per day?</td><td>2,000 req/s × 1 KB × 86,400 s ≈ 173 GB/day, about 5 TB a month before compression</td></tr>
<tr><td>Can one Postgres handle the writes?</td><td>500 inserts/s of 2 KB is 1 MB/s; yes, by a wide margin</td></tr>
<tr><td>How long to copy the database?</td><td>2 TB at a sustained 200 MB/s ≈ 10,000 s ≈ 3 hours, so not inside a 30 min maintenance window</td></tr>
<tr><td>Monthly requests from a daily peak?</td><td>1 day ≈ 10^5 s; 1 month ≈ 2.6 × 10^6 s; average is often about a third to half of peak</td></tr>
</table>
<blockquote>💡 Real world: a quick estimate is also a lie detector. If a dashboard says the service handles 50,000 req/s on 3 small Pods with 200 ms latency, Little's law says 10,000 requests in flight across 3 Pods. Before believing it, check whether the metric counts something else (health checks, retries, a wrong unit).</blockquote>`,
        he: `<p>מומחים מעריכים לפני שהם מודדים, כדי לדעת איזו מדידה תפתיע אותם. הנוסחה הכי שימושית בתשתיות היא <strong>חוק Little</strong>:</p>
<pre>L = λ × W
in-flight requests = arrival rate × time each request spends in the system

2,000 req/s × 0.050 s  = 100 requests in flight
2,000 req/s × 1.000 s  = 2,000 requests in flight   (same traffic, latency went to 1 s)</pre>
<p>השורה השנייה מסבירה משפחה שלמה של השבתות: שום דבר לא השתנה בתעבורה, תלות נהייתה איטית, ופתאום כל thread pool, כל connection pool וכל תקציב זיכרון שתוכנן ל-100 בקשות במקביל צריך להחזיק 2,000. כך גם קובעים גודל ל-pools: שירות שעושה 400 שאילתות DB בשנייה של 5 ms כל אחת צריך בממוצע 2 = 400 × 0.005 חיבורים תפוסים; pool של 10 לכל Pod זה בשפע, ו-100 לכל Pod רק פוגע ב-DB.</p>
<p><strong>חישובים על גב מעטפה שמומחים עושים ב-30 שניות:</strong></p>
<table>
<tr><th>שאלה</th><th>הערכה</th></tr>
<tr><td>כמה לוגים ביום?</td><td>2,000 req/s × 1 KB × 86,400 s ≈ 173 GB ליום, בערך 5 TB לחודש לפני דחיסה</td></tr>
<tr><td>Postgres אחד יעמוד בכתיבות?</td><td>500 inserts בשנייה של 2 KB זה 1 MB/s; כן, בפער גדול</td></tr>
<tr><td>כמה זמן להעתיק את ה-DB?</td><td>2 TB בקצב יציב של 200 MB/s ≈ 10,000 שניות ≈ 3 שעות, כלומר לא בתוך חלון תחזוקה של 30 דקות</td></tr>
<tr><td>כמה בקשות בחודש לפי שיא יומי?</td><td>יום ≈ 10^5 שניות; חודש ≈ 2.6 × 10^6 שניות; הממוצע הוא הרבה פעמים שליש עד חצי מהשיא</td></tr>
</table>
<blockquote>💡 מהשטח: הערכה מהירה היא גם גלאי שקרים. אם דשבורד אומר שהשירות מטפל ב-50,000 req/s על 3 Pods קטנים עם latency של 200 ms, חוק Little אומר 10,000 בקשות במקביל על 3 Pods. לפני שמאמינים, בודקים אם המטריקה סופרת משהו אחר (health checks, retries, יחידה שגויה).</blockquote>`
      }
    },
    {
      h: { en: "\"I don't know yet\", writing it down, and staying calm", he: "\"אני עוד לא יודע\", לכתוב הכול, ולהישאר רגוע" },
      body: {
        en: `<p>The behaviors that make someone trusted in a crisis are not technical tricks:</p>
<ul>
<li><strong>"I don't know yet, here's how I'll find out."</strong> Experts separate what they know, what they believe and what they're guessing, and label it: "Confirmed: errors only in eu-west-1. Likely: the payments rollout. Not yet checked: DNS." A confident wrong answer costs more than an honest "not yet", because people act on it.</li>
<li><strong>Calibrated confidence.</strong> "80% sure it's the rollout; rolling back is cheap, so let's do it while we keep looking." Probabilities plus cost of being wrong give good decisions under uncertainty.</li>
<li><strong>Write it down.</strong> Incident timeline, design decisions with the alternatives you rejected and why, a runbook step after every manual fix. Memory is the least reliable storage in the company; future you at 3 AM is a different, tired person.</li>
<li><strong>Calm on purpose.</strong> Panic narrows attention to one theory. Concrete habits: say the current state out loud every 15 minutes, keep one person on the keyboard and one thinking, take ten seconds before any destructive command to read it back, and hand over when you've been at it for hours.</li>
<li><strong>Ask for help early.</strong> Pulling in the database expert at minute 10 is professional; at minute 90 it's an extra hour of outage. Experts escalate without ego because the goal is the system, not looking smart.</li>
</ul>
<blockquote>💡 Real world: in postmortems, the turning point is rarely a brilliant insight. It's usually someone saying "wait, let's write down what we actually know", after which the team notices that the theory everyone was chasing contradicts a fact already in the channel.</blockquote>`,
        he: `<p>ההתנהגויות שהופכות מישהו לאמין במשבר הן לא טריקים טכניים:</p>
<ul>
<li><strong>"אני עוד לא יודע, וככה אגלה."</strong> מומחים מפרידים בין מה שהם יודעים, מה שהם מאמינים ומה שהם מנחשים, ומסמנים את זה: "מאומת: שגיאות רק ב-eu-west-1. סביר: ה-rollout של payments. עוד לא נבדק: DNS." תשובה שגויה ובטוחה בעצמה עולה יותר מ"עוד לא" כן, כי אנשים פועלים לפיה.</li>
<li><strong>ביטחון מכויל.</strong> "80% שזה ה-rollout; rollback זול, אז נעשה אותו ובינתיים נמשיך לחפש." הסתברויות ועוד המחיר של לטעות נותנים החלטות טובות תחת אי ודאות.</li>
<li><strong>כותבים הכול.</strong> ציר זמן של התקלה, החלטות תכנון עם החלופות שנדחו ולמה, צעד ב-runbook אחרי כל תיקון ידני. הזיכרון הוא האחסון הכי לא אמין בחברה; אתה של 3 בלילה הוא אדם אחר ועייף.</li>
<li><strong>רגוע בכוונה.</strong> פאניקה מצמצמת את תשומת הלב לתיאוריה אחת. הרגלים קונקרטיים: לומר בקול את המצב הנוכחי כל 15 דקות, אחד על המקלדת ואחד חושב, עשר שניות לקרוא בקול כל פקודה הרסנית לפני שמריצים, ולהעביר את המקל כשאתה בזה כבר שעות.</li>
<li><strong>מבקשים עזרה מוקדם.</strong> להביא את מומחה ה-DB בדקה 10 זה מקצועי; בדקה 90 זו שעה נוספת של השבתה. מומחים מסלימים בלי אגו, כי המטרה היא המערכת, לא להיראות חכם.</li>
</ul>
<blockquote>💡 מהשטח: ב-postmortems, נקודת המפנה היא כמעט אף פעם לא תובנה גאונית. בדרך כלל זה מישהו שאומר "רגע, בואו נכתוב מה אנחנו באמת יודעים", ואז הצוות שם לב שהתיאוריה שכולם רדפו אחריה סותרת עובדה שכבר כתובה בערוץ.</blockquote>`
      }
    }
  ],
  diagram: "before a change:   blast radius?  x  reversible?\n                    small + two-way  -> move fast, watch, roll back on doubt\n                    big   + one-way  -> slow down: stage it, backups, second reviewer\nbefore a design:   invert (how does it fail?)  ->  and then what? (2nd order)  ->  numbers (L = lambda x W)\nduring incidents:  known / believed / guessed  ->  write it down  ->  calm, ask early",
  handsOn: [
    { cmd: "git log -S 'sleep 3' --oneline -- scripts/ && git blame -L '/sleep 3/,+1' scripts/start.sh",
      what: { en: "Chesterton's fence in practice: find the commit (and its message) that added the weird line before you delete it.", he: "הגדר של צ'סטרטון בפועל: מוצאים את ה-commit (ואת ההודעה שלו) שהוסיף את השורה המוזרה לפני שמוחקים אותה." } },
    { cmd: "python3 -c \"rps=2000; [print(f'latency {w*1000:.0f} ms -> {rps*w:.0f} in flight') for w in (0.05,0.2,1.0)]\"",
      what: { en: "Little's law: the same traffic needs 20x the concurrency when latency goes from 50 ms to 1 s.", he: "חוק Little: אותה תעבורה צריכה פי 20 בקשות במקביל כש-latency עולה מ-50 ms לשנייה." } },
    { cmd: "cat /proc/$(pgrep -n myapp)/environ | tr '\\0' '\\n' | grep -i -E 'db_|timeout'",
      what: { en: "Prove the foundations: see the environment the running process really has, not what the manifest says.", he: "מוכיחים את היסודות: רואים את משתני הסביבה שיש לתהליך שרץ באמת, לא את מה שכתוב ב-manifest." } }
  ],
  mnemonic: {
    en: "\"Radius, Door, Invert, Then-what, Fence, Base rate, Little, Write\": eight questions that turn a smart engineer into a trusted one.",
    he: "\"רדיוס, דלת, היפוך, ומה-אז, גדר, שיעור בסיס, Little, לכתוב\": שמונה שאלות שהופכות מהנדס חכם למהנדס שסומכים עליו."
  },
  pitfalls: [
    { en: "Treating every change with the same caution. Slowing down two-way doors wastes the team's speed; rushing one-way doors (deletes, migrations, key destruction) causes the disasters.", he: "להתייחס לכל שינוי באותה זהירות. להאט דלתות דו-כיווניות מבזבז את המהירות של הצוות; למהר בדלתות חד-כיווניות (מחיקות, migrations, השמדת מפתחות) גורם לאסונות." },
    { en: "Chasing the exotic theory first (kernel bug, cosmic ray) because it's more interesting than 'someone changed a config'. Base rates say check the boring causes first.", he: "לרדוף קודם אחרי התיאוריה האקזוטית (באג ב-kernel, קרן קוסמית) כי היא מעניינת יותר מ'מישהו שינה config'. שיעורי הבסיס אומרים לבדוק קודם את הסיבות המשעממות." },
    { en: "Adding retries at every layer 'for resilience'. Without a budget and backoff they multiply load on the failing component and turn a partial outage into a total one.", he: "להוסיף retries בכל שכבה 'בשביל חוסן'. בלי budget ו-backoff הם מכפילים את העומס על הרכיב שנכשל והופכים השבתה חלקית להשבתה מלאה." },
    { en: "Sounding certain to look competent. A confident wrong answer during an incident sends the whole team down the wrong path.", he: "להישמע בטוח כדי להיראות מקצועי. תשובה שגויה ובטוחה בזמן תקלה שולחת את כל הצוות לכיוון הלא נכון." }
  ],
  interview: [
    { q: { en: "How do you decide how careful to be with a production change?", he: "איך אתה מחליט כמה זהיר להיות עם שינוי בפרודקשן?" },
      a: { en: "Two questions: blast radius (who is hurt if it's wrong) and reversibility (how fast and how completely can I undo it). Small and reversible, like a flag flip or an image rollout with a canary, I move fast and watch the SLO. Large or irreversible, like a schema drop, deleting data or a global config, I slow down: stage it, make it reversible where I can (expand/contract, rename before delete), verify backups and get a second reviewer. And where possible I redesign the change to shrink its blast radius, for example per-region rollout.", he: "שתי שאלות: blast radius (למי זה כואב אם זה שגוי) והפיכות (כמה מהר וכמה לגמרי אפשר לבטל). קטן והפיך, כמו החלפת flag או rollout של image עם canary, אני זז מהר ומסתכל על ה-SLO. גדול או בלתי הפיך, כמו מחיקת עמודה, מחיקת נתונים או config גלובלי, אני מאט: בשלבים, הופך להפיך איפה שאפשר (expand/contract, שינוי שם לפני מחיקה), מאמת גיבויים ומבקש reviewer נוסף. ואיפה שאפשר, אני מתכנן מחדש את השינוי כדי להקטין את ה-blast radius, למשל rollout לפי region." } },
    { q: { en: "Traffic is flat but latency of a dependency went from 50 ms to 1 s and your service fell over. Explain why.", he: "התעבורה לא השתנתה אבל ה-latency של תלות עלה מ-50 ms לשנייה, והשירות שלך קרס. תסביר למה." },
      a: { en: "Little's law: concurrency equals arrival rate times time in system. At 2,000 req/s, 50 ms means about 100 requests in flight; 1 s means about 2,000. Thread pools, connection pools, memory per request and upstream timeouts were all sized for 100, so requests queue, memory grows, health checks time out and Pods get killed. Fixes: tight timeouts on the dependency, a circuit breaker, bulkheads so one slow dependency can't take all threads, and load shedding.", he: "חוק Little: מספר הבקשות במקביל שווה לקצב ההגעה כפול הזמן במערכת. ב-2,000 בקשות בשנייה, 50 ms זה בערך 100 בקשות במקביל; שנייה זה בערך 2,000. ה-thread pools, ה-connection pools, הזיכרון לכל בקשה וה-timeouts כלפי מעלה תוכננו כולם ל-100, אז בקשות נערמות בתור, הזיכרון גדל, ה-health checks נכשלים ב-timeout ו-Pods נהרגים. תיקונים: timeouts הדוקים לתלות, circuit breaker, bulkheads כדי שתלות איטית אחת לא תתפוס את כל ה-threads, ו-load shedding." } }
  ],
  quiz: [
    { q: { en: "Which change is a one-way door?", he: "איזה שינוי הוא דלת חד-כיוונית?" },
      options: [
        { en: "Flipping a feature flag to 5%", he: "להעביר feature flag ל-5%" },
        { en: "Rolling a Deployment to a new image with a canary", he: "rollout של Deployment ל-image חדש עם canary" },
        { en: "Dropping a database column that still has data", he: "למחוק עמודה ב-DB שעדיין יש בה נתונים" },
        { en: "Raising an HPA's max replicas", he: "להעלות את ה-max replicas של HPA" }
      ], answer: 2,
      explain: { en: "Once the column is dropped, rolling back the code doesn't bring the data back. The others can be undone in a minute.", he: "אחרי שהעמודה נמחקה, rollback לקוד לא מחזיר את הנתונים. את האחרים אפשר לבטל תוך דקה." } },
    { q: { en: "A request passes through 3 layers, each retrying up to 3 times. The bottom service is failing. How many calls can reach it per original request?", he: "בקשה עוברת דרך 3 שכבות, וכל אחת עושה עד 3 ניסיונות. השירות התחתון נכשל. כמה קריאות יכולות להגיע אליו על כל בקשה מקורית?" },
      options: [ { en: "3", he: "3" }, { en: "9", he: "9" }, { en: "27", he: "27" }, { en: "81", he: "81" } ], answer: 2,
      explain: { en: "Attempts multiply: 3 × 3 × 3 = 27. Retry at one layer only, with backoff, jitter and a retry budget.", he: "הניסיונות מוכפלים: 27 = 3 × 3 × 3. עושים retry בשכבה אחת בלבד, עם backoff, jitter ו-retry budget." } },
    { q: { en: "A service gets 400 DB queries per second, each taking 5 ms. On average, how many connections are busy?", he: "שירות מקבל 400 שאילתות DB בשנייה, כל אחת לוקחת 5 ms. כמה חיבורים תפוסים בממוצע?" },
      options: [ { en: "About 2", he: "בערך 2" }, { en: "About 20", he: "בערך 20" }, { en: "About 80", he: "בערך 80" }, { en: "About 400", he: "בערך 400" } ], answer: 0,
      explain: { en: "Little's law: 400 × 0.005 s = 2. A modest pool covers bursts; a huge pool only adds load on the database.", he: "חוק Little: 2 = 400 × 0.005. pool צנוע מכסה גם bursts; pool ענק רק מוסיף עומס על ה-DB." } },
    { q: { en: "You find an unexplained 'sleep 3' in a startup script. What does Chesterton's fence suggest?", he: "אתה מוצא 'sleep 3' לא מוסבר בסקריפט עלייה. מה הגדר של צ'סטרטון מציעה?" },
      options: [
        { en: "Delete it; unexplained code is dead code", he: "למחוק; קוד לא מוסבר הוא קוד מת" },
        { en: "Find out why it was added (git log -S, blame, ticket) before removing it, and remove it reversibly if still unsure", he: "לברר למה הוא נוסף (git log -S, blame, טיקט) לפני שמסירים, ואם עדיין לא בטוח, להסיר בצורה הפיכה" },
        { en: "Never touch it", he: "לא לגעת בזה אף פעם" },
        { en: "Increase it to 10 seconds to be safe", he: "להעלות ל-10 שניות ליתר ביטחון" }
      ], answer: 1,
      explain: { en: "Odd code is often a scar from an old incident. Understand it first; if you can't, remove it as a two-way door.", he: "קוד מוזר הוא הרבה פעמים צלקת מתקלה ישנה. קודם מבינים; אם אי אפשר, מסירים כמו דלת דו-כיוונית." } }
  ],
  related: ["mind-debugging-method", "rel-incident-management", "staff-production-readiness", "rel-capacity-planning", "rel-deployments", "staff-large-incidents", "latency-numbers"]
});

// ------------------------------------------------------------------ 6. Learning like an expert
INFRA.lessons.push({
  id: "mind-learning-like-expert",
  track: "mastery",
  order: 6,
  icon: "📚",
  level: 2,
  minutes: 14,
  title: { en: "How Experts Learn and Stay Sharp", he: "איך מומחים לומדים ונשארים חדים" },
  tldr: {
    en: "Experts go to the primary source (docs, release notes, the code that prints the error), build tiny reproductions instead of debating, keep a learning log, read other people's postmortems, practice failure on purpose in game days, and ramp up on any new system with a deliberate one-week plan.",
    he: "מומחים הולכים למקור הראשוני (תיעוד, release notes, הקוד שמדפיס את השגיאה), בונים שחזורים קטנים במקום להתווכח, מחזיקים יומן למידה, קוראים postmortems של אחרים, מתרגלים כשלים בכוונה ב-game days, ונכנסים לכל מערכת חדשה עם תוכנית מסודרת לשבוע אחד."
  },
  analogy: {
    en: "A pilot with 10,000 hours didn't get good by flying 10,000 smooth hours. She spent time in the simulator practicing engine failures on purpose, read accident reports from other airlines, kept a logbook, and when a new aircraft arrived she studied its manual and flew it with an instructor before carrying passengers. Experience is only the raw material; deliberate practice turns it into skill.",
    he: "טייסת עם 10,000 שעות טיסה לא נהייתה טובה מ-10,000 שעות שקטות. היא בילתה זמן בסימולטור ותרגלה כשלי מנוע בכוונה, קראה דוחות תאונות של חברות אחרות, ניהלה יומן טיסות, וכשמטוס חדש הגיע היא למדה את המדריך שלו וטסה בו עם מדריך לפני שהעלתה נוסעים. ניסיון הוא רק חומר הגלם; תרגול מכוון הופך אותו למיומנות."
  },
  sections: [
    {
      h: { en: "Go to the primary source: docs, release notes, the code", he: "הולכים למקור הראשוני: תיעוד, release notes, הקוד" },
      body: {
        en: `<p>Blog posts and answers on forums are someone's summary of a version that may no longer exist. Experts go one level down:</p>
<ul>
<li><strong>The official docs for your exact version.</strong> Kubernetes, Postgres and most cloud docs are versioned; a default that changed two releases ago is the bug you're chasing.</li>
<li><strong>Release notes and changelogs</strong> before every upgrade: search them for "deprecated", "removed", "default", "breaking". Kubernetes changelogs have an "Urgent Upgrade Notes" section for exactly this.</li>
<li><strong>The design documents</strong>: Kubernetes KEPs, Python PEPs, RFCs for protocols. They explain <em>why</em> something behaves the way it does, which is what you need for the weird cases.</li>
<li><strong>The source code that prints your error.</strong> The fastest way to understand a cryptic message is to find where it's produced:</li>
</ul>
<pre># in a local clone of the project
git clone --depth 1 https://github.com/kubernetes/kubernetes &amp;&amp; cd kubernetes
git grep -n "has unbound immediate PersistentVolumeClaims"
# or on GitHub
gh search code "has unbound immediate PersistentVolumeClaims" --repo kubernetes/kubernetes</pre>
<p>Reading the 30 lines around the message usually shows the exact condition that triggered it, which no doc spells out.</p>
<blockquote>💡 Real world: many "mysterious" production behaviors are documented defaults: the 30 s terminationGracePeriodSeconds, Postgres' 100 max_connections, an LB's 60 s idle timeout, the 1 hour events TTL. Experts know the defaults of the tools they run because they once read the reference page end to end.</blockquote>`,
        he: `<p>פוסטים בבלוגים ותשובות בפורומים הם סיכום של מישהו לגרסה שאולי כבר לא קיימת. מומחים יורדים רמה אחת למטה:</p>
<ul>
<li><strong>התיעוד הרשמי לגרסה המדויקת שלך.</strong> התיעוד של Kubernetes, של Postgres ושל רוב העננים מנוהל לפי גרסאות; ברירת מחדל שהשתנתה לפני שתי גרסאות היא הבאג שאתה רודף אחריו.</li>
<li><strong>Release notes ו-changelogs</strong> לפני כל שדרוג: מחפשים בהם "deprecated", "removed", "default", "breaking". ב-changelogs של Kubernetes יש חלק של "Urgent Upgrade Notes" בדיוק בשביל זה.</li>
<li><strong>מסמכי התכנון</strong>: KEPs של Kubernetes, PEPs של Python, RFCs לפרוטוקולים. הם מסבירים <em>למה</em> משהו מתנהג כמו שהוא מתנהג, וזה מה שצריך למקרים המוזרים.</li>
<li><strong>קוד המקור שמדפיס את השגיאה שלך.</strong> הדרך הכי מהירה להבין הודעה סתומה היא למצוא איפה היא נוצרת:</li>
</ul>
<pre># in a local clone of the project
git clone --depth 1 https://github.com/kubernetes/kubernetes &amp;&amp; cd kubernetes
git grep -n "has unbound immediate PersistentVolumeClaims"
# or on GitHub
gh search code "has unbound immediate PersistentVolumeClaims" --repo kubernetes/kubernetes</pre>
<p>קריאה של 30 השורות מסביב להודעה בדרך כלל מראה את התנאי המדויק שהפעיל אותה, ושום תיעוד לא מפרט אותו.</p>
<blockquote>💡 מהשטח: הרבה התנהגויות "מסתוריות" בפרודקשן הן ברירות מחדל מתועדות: 30 השניות של terminationGracePeriodSeconds, ה-100 של max_connections ב-Postgres, ה-idle timeout של 60 שניות ב-LB, ה-TTL של שעה ל-events. מומחים מכירים את ברירות המחדל של הכלים שהם מריצים, כי פעם קראו את עמוד ה-reference מתחילתו ועד סופו.</blockquote>`
      }
    },
    {
      h: { en: "Tiny reproductions beat long arguments", he: "שחזור קטן מנצח ויכוח ארוך" },
      body: {
        en: `<p>When two engineers argue about how something behaves, the expert says "let's try it" and builds a <strong>minimal reproduction</strong> in 10 minutes. A repro turns opinions into facts, and it's the best bug report you can hand to a vendor or an open-source project.</p>
<p>Tools that make repros cheap:</p>
<pre># a throwaway Kubernetes cluster in about a minute
kind create cluster --name repro
kubectl run t --image=busybox:1.36 --restart=Never -- sh -c 'cat /etc/resolv.conf; nslookup api.stripe.com'
kind delete cluster --name repro

# add latency and loss to an interface (inside a container or a VM, never on your laptop's main NIC)
tc qdisc add dev eth0 root netem delay 200ms 50ms loss 1%
tc qdisc del dev eth0 root

# a fake slow backend in one line: does my client time out at 2 s as configured?
python3 -c "import http.server,time
class H(http.server.BaseHTTPRequestHandler):
    def do_GET(s): time.sleep(5); s.send_response(200); s.end_headers()
http.server.HTTPServer(('',8080),H).serve_forever()"</pre>
<p>Good repros are <strong>small</strong> (remove everything that isn't needed for the bug to appear), <strong>scripted</strong> (one command to run, so anyone can verify), and <strong>versioned</strong> (exact image tags and tool versions, since "works on 1.30, fails on 1.31" is itself the answer).</p>
<blockquote>⚠️ Production tip: keep a <code>repros/</code> folder in a personal or team repo. Six months later, when someone asks "does a PDB block a rollout?" or "what happens to in-flight requests on SIGTERM?", you rerun the script in a minute instead of re-learning it.</blockquote>`,
        he: `<p>כששני מהנדסים מתווכחים על איך משהו מתנהג, המומחה אומר "בואו ננסה" ובונה <strong>שחזור מינימלי</strong> תוך 10 דקות. שחזור הופך דעות לעובדות, והוא דוח הבאג הכי טוב שאפשר לתת לספק או לפרויקט קוד פתוח.</p>
<p>כלים שהופכים שחזורים לזולים:</p>
<pre># a throwaway Kubernetes cluster in about a minute
kind create cluster --name repro
kubectl run t --image=busybox:1.36 --restart=Never -- sh -c 'cat /etc/resolv.conf; nslookup api.stripe.com'
kind delete cluster --name repro

# add latency and loss to an interface (inside a container or a VM, never on your laptop's main NIC)
tc qdisc add dev eth0 root netem delay 200ms 50ms loss 1%
tc qdisc del dev eth0 root

# a fake slow backend in one line: does my client time out at 2 s as configured?
python3 -c "import http.server,time
class H(http.server.BaseHTTPRequestHandler):
    def do_GET(s): time.sleep(5); s.send_response(200); s.end_headers()
http.server.HTTPServer(('',8080),H).serve_forever()"</pre>
<p>שחזורים טובים הם <strong>קטנים</strong> (מורידים כל מה שלא נחוץ כדי שהבאג יופיע), <strong>כתובים כסקריפט</strong> (פקודה אחת להריץ, כדי שכל אחד יוכל לאמת), ו<strong>נעולים לגרסה</strong> (tags מדויקים של images וגרסאות של כלים, כי "עובד ב-1.30 ונכשל ב-1.31" הוא בעצמו התשובה).</p>
<blockquote>⚠️ טיפ לפרודקשן: תחזיק תיקיית <code>repros/</code> ב-repo אישי או של הצוות. בעוד חצי שנה, כשמישהו ישאל "PDB חוסם rollout?" או "מה קורה לבקשות שבדרך ב-SIGTERM?", תריץ את הסקריפט שוב בדקה במקום ללמוד הכול מחדש.</blockquote>`
      }
    },
    {
      h: { en: "A learning log, a brag doc, and reading postmortems", he: "יומן למידה, brag doc, וקריאת postmortems" },
      body: {
        en: `<p>Experience only compounds if it's captured. Three cheap habits:</p>
<ul>
<li><strong>A learning log (TIL).</strong> One line per day or per incident: what surprised you, the command that answered it, the link to the source. <code>2026-11-03: kubectl logs deploy/X only reads ONE Pod; use -l app=X --prefix.</code> After a year you have hundreds of these, searchable, and they become lessons, runbooks and interview stories.</li>
<li><strong>A brag document.</strong> A running list of what you shipped, fixed, migrated and taught, with numbers (p99 from 900 ms to 180 ms, $14k a month saved, 40 pages a week down to 6). It makes reviews and promotions honest, and it shows you which skills you've actually practiced.</li>
<li><strong>Reading postmortems, yours and others'.</strong> Your company's postmortem archive is the most relevant textbook you'll ever get: real failures in your real systems. Public postmortems from cloud providers and large companies teach the patterns: cascading retries, config pushed globally, certificates, capacity limits. Read with a question: "could this happen to us, and what would we see first?".</li>
</ul>
<p>A team version that works: a 30-minute "postmortem club" every two weeks. One person presents an incident (internal or public) in 10 minutes, the group spends 20 minutes on "where would this hit us?", and every session produces at least one ticket.</p>
<blockquote>💡 Real world: the engineer everyone calls during incidents usually isn't the one who has seen the most outages. It's the one who wrote down what they learned from each, so the second time they recognized the pattern in minutes.</blockquote>`,
        he: `<p>ניסיון מצטבר רק אם תופסים אותו. שלושה הרגלים זולים:</p>
<ul>
<li><strong>יומן למידה (TIL).</strong> שורה אחת ביום או לכל תקלה: מה הפתיע אותך, הפקודה שענתה, והקישור למקור. <code>2026-11-03: kubectl logs deploy/X only reads ONE Pod; use -l app=X --prefix.</code> אחרי שנה יש לך מאות כאלה, עם חיפוש, והן הופכות לשיעורים, ל-runbooks ולסיפורים לראיונות.</li>
<li><strong>Brag document.</strong> רשימה רצה של מה ששחררת, תיקנת, העברת ולימדת, עם מספרים (ה-p99 ירד מ-900 ms ל-180 ms, נחסכו 14 אלף דולר בחודש, מ-40 pages בשבוע ל-6). זה הופך הערכות וקידומים לכנים, ומראה לך אילו מיומנויות באמת תרגלת.</li>
<li><strong>קריאת postmortems, שלך ושל אחרים.</strong> הארכיון של ה-postmortems בחברה שלך הוא ספר הלימוד הכי רלוונטי שתקבל: כשלים אמיתיים במערכות האמיתיות שלך. postmortems ציבוריים של ספקי ענן וחברות גדולות מלמדים את הדפוסים: retries שמתגלגלים, config שנדחף גלובלית, תעודות, גבולות קיבולת. קוראים עם שאלה: "זה יכול לקרות אצלנו, ומה נראה ראשון?".</li>
</ul>
<p>גרסה לצוות שעובדת: "מועדון postmortems" של 30 דקות כל שבועיים. מישהו מציג תקלה (פנימית או ציבורית) ב-10 דקות, הקבוצה מקדישה 20 דקות לשאלה "איפה זה היה פוגע בנו?", וכל מפגש מייצר לפחות טיקט אחד.</p>
<blockquote>💡 מהשטח: המהנדס שכולם מתקשרים אליו בתקלות הוא בדרך כלל לא מי שראה הכי הרבה השבתות. זה מי שכתב מה למד מכל אחת, כך שבפעם השנייה הוא זיהה את הדפוס תוך דקות.</blockquote>`
      }
    },
    {
      h: { en: "Deliberate practice: game days", he: "תרגול מכוון: game days" },
      body: {
        en: `<p>You can't learn incident response only during real incidents: they're rare, stressful and you can't pause them. A <strong>game day</strong> is a scheduled exercise where the team breaks something on purpose, in staging or carefully in production, and practices detecting, diagnosing and fixing it.</p>
<p>A simple recipe for a first one (2 hours):</p>
<ol>
<li><strong>Pick a scenario with a hypothesis:</strong> "If one of three Redis nodes dies, checkout keeps working and we get paged within 5 minutes."</li>
<li><strong>Define the blast radius and the abort button:</strong> staging only, or production with 1% of traffic; who can stop the exercise and how.</li>
<li><strong>Inject the failure:</strong> <code>kubectl delete pod redis-1</code>, a NetworkPolicy that blocks DNS, <code>fallocate -l 50G /data/fill</code> to fill a disk, <code>tc netem</code> to add 300 ms to the DB, revoke a credential.</li>
<li><strong>Let on-call respond without hints.</strong> The facilitator watches: Did the alert fire? Did the runbook help? How long to detect, to diagnose, to mitigate?</li>
<li><strong>Debrief like a postmortem:</strong> what surprised us, which alert or dashboard or runbook was missing, tickets with owners.</li>
</ol>
<p>Rotate who's on the keyboard so juniors practice leading while seniors watch, and repeat a scenario after its fixes ship to prove they work.</p>
<blockquote>💡 Real world: the most common finding in a first game day isn't a code bug. It's "the alert didn't fire", "the runbook pointed to a dashboard that no longer exists" or "only one person had the access needed to fix it". All three are cheap to fix on a Tuesday afternoon and very expensive at 3 AM.</blockquote>`,
        he: `<p>אי אפשר ללמוד טיפול בתקלות רק בזמן תקלות אמיתיות: הן נדירות, מלחיצות, ואי אפשר לעצור אותן. <strong>Game day</strong> הוא תרגיל מתוכנן שבו הצוות שובר משהו בכוונה, ב-staging או בזהירות בפרודקשן, ומתרגל לזהות, לאבחן ולתקן.</p>
<p>מתכון פשוט לראשון (שעתיים):</p>
<ol>
<li><strong>בוחרים תרחיש עם השערה:</strong> "אם אחד משלושת ה-nodes של Redis מת, ה-checkout ממשיך לעבוד ומקבלים page תוך 5 דקות."</li>
<li><strong>מגדירים blast radius וכפתור עצירה:</strong> רק staging, או פרודקשן עם 1% מהתעבורה; מי יכול לעצור את התרגיל ואיך.</li>
<li><strong>מזריקים את הכשל:</strong> <code>kubectl delete pod redis-1</code>, NetworkPolicy שחוסם DNS, <code>fallocate -l 50G /data/fill</code> כדי למלא דיסק, <code>tc netem</code> כדי להוסיף 300 ms ל-DB, ביטול של credential.</li>
<li><strong>נותנים ל-on-call להגיב בלי רמזים.</strong> המנחה מסתכל: ה-alert קפץ? ה-runbook עזר? כמה זמן עד זיהוי, עד אבחון, עד mitigation?</li>
<li><strong>מסכמים כמו postmortem:</strong> מה הפתיע אותנו, איזה alert, דשבורד או runbook חסר, טיקטים עם בעלים.</li>
</ol>
<p>מחליפים מי על המקלדת כדי שג'וניורים יתרגלו להוביל בזמן שהבכירים מסתכלים, וחוזרים על תרחיש אחרי שהתיקונים שלו עלו, כדי להוכיח שהם עובדים.</p>
<blockquote>💡 מהשטח: הממצא הכי נפוץ ב-game day ראשון הוא לא באג בקוד. זה "ה-alert לא קפץ", "ה-runbook הפנה לדשבורד שכבר לא קיים" או "רק לאדם אחד הייתה ההרשאה שצריך כדי לתקן". שלושתם זולים לתיקון ביום שלישי אחר הצהריים ויקרים מאוד ב-3 בלילה.</blockquote>`
      }
    },
    {
      h: { en: "Ramping up on a new system in one week", he: "להיכנס למערכת חדשה בשבוע אחד" },
      body: {
        en: `<p>New job, new team, or you inherited a service. Experts don't read the wiki randomly; they follow a plan that ends with them able to handle a page:</p>
<table>
<tr><th>Day</th><th>Goal</th><th>Concrete actions</th></tr>
<tr><td>1</td><td>Draw the request path</td><td>Follow one real request from DNS to the database: <code>dig</code>, ingress rules, Services, the code's main handler, the tables it touches. Draw it on one page and ask someone to correct it.</td></tr>
<tr><td>2</td><td>Learn how it fails</td><td>Read the last 5 postmortems and the runbooks; list the alerts and open each linked dashboard. Ask "what pages most often?"</td></tr>
<tr><td>3</td><td>Ship something tiny</td><td>A log line, a config tweak, a doc fix, all the way through CI/CD to production. You learn the pipeline, the review culture and the rollback path.</td></tr>
<tr><td>4</td><td>Watch it under load</td><td>Find peak traffic on the dashboards, the slowest endpoint, the biggest table, the most expensive resource in the bill. Shadow on-call if possible.</td></tr>
<tr><td>5</td><td>Write it down</td><td>Write the onboarding doc you wish existed: the diagram, the 10 commands you used most, the 3 things that surprised you. Fresh eyes see the gaps everyone else stopped noticing.</td></tr>
</table>
<p>Questions experts ask in the first week, because the answers aren't in any doc: "What's the scariest part of this system?", "What would you rewrite if you had a month?", "Which alert do you ignore, and why?", "Who do we depend on that we've never met?".</p>
<blockquote>💡 Real world: day 5's doc is the highest-leverage thing a new person can produce. It helps the next hire, it exposes knowledge that lives only in one person's head, and it shows the team in week one that you think like an owner.</blockquote>`,
        he: `<p>עבודה חדשה, צוות חדש, או שירשת שירות. מומחים לא קוראים את ה-wiki באקראי; הם הולכים לפי תוכנית שנגמרת כשהם מסוגלים לטפל ב-page:</p>
<table>
<tr><th>יום</th><th>מטרה</th><th>פעולות קונקרטיות</th></tr>
<tr><td>1</td><td>לצייר את מסלול הבקשה</td><td>עוקבים אחרי בקשה אמיתית אחת מה-DNS ועד ה-DB: <code>dig</code>, חוקי ה-ingress, ה-Services, ה-handler הראשי בקוד, הטבלאות שהוא נוגע בהן. מציירים בעמוד אחד ומבקשים ממישהו לתקן.</td></tr>
<tr><td>2</td><td>ללמוד איך זה נכשל</td><td>קוראים את 5 ה-postmortems האחרונים ואת ה-runbooks; עוברים על ה-alerts ופותחים כל דשבורד מקושר. שואלים "מה מעיר הכי הרבה?"</td></tr>
<tr><td>3</td><td>לשחרר משהו קטנטן</td><td>שורת לוג, שינוי config, תיקון בתיעוד, כל הדרך דרך ה-CI/CD עד פרודקשן. לומדים את ה-pipeline, את תרבות ה-review ואת דרך ה-rollback.</td></tr>
<tr><td>4</td><td>לראות את זה תחת עומס</td><td>מוצאים בדשבורדים את שיא התעבורה, את ה-endpoint הכי איטי, את הטבלה הכי גדולה, את המשאב הכי יקר בחשבון. אם אפשר, מצטרפים כצל ל-on-call.</td></tr>
<tr><td>5</td><td>לכתוב את זה</td><td>כותבים את מסמך ה-onboarding שהיית רוצה שיהיה: הדיאגרמה, 10 הפקודות שהכי השתמשת בהן, 3 הדברים שהפתיעו אותך. עיניים חדשות רואות את החורים שכל השאר כבר הפסיקו לשים לב אליהם.</td></tr>
</table>
<p>שאלות שמומחים שואלים בשבוע הראשון, כי התשובות לא כתובות בשום מסמך: "מה החלק הכי מפחיד במערכת הזו?", "מה היית כותב מחדש אם היה לך חודש?", "מאיזה alert אתם מתעלמים, ולמה?", "באילו צוותים אנחנו תלויים ואף פעם לא פגשנו?".</p>
<blockquote>💡 מהשטח: המסמך של יום 5 הוא הדבר עם המינוף הכי גבוה שאדם חדש יכול לייצר. הוא עוזר לגיוס הבא, חושף ידע שחי רק בראש של אדם אחד, ומראה לצוות כבר בשבוע הראשון שאתה חושב כמו בעלים.</blockquote>`
      }
    }
  ],
  diagram: "primary sources (docs for your version, release notes, KEPs/RFCs, the code that prints the error)\n        |\ntiny repro (kind, tc netem, 10-line server)  ->  facts instead of opinions\n        |\nlearning log + brag doc + postmortem club    ->  experience that compounds\n        |\ngame days (break it on purpose, measure detect / diagnose / fix)\n        |\nnew system? day1 path, day2 failures, day3 ship, day4 load, day5 write",
  handsOn: [
    { cmd: "kind create cluster --name repro && kubectl run t --image=busybox:1.36 --restart=Never -- cat /etc/resolv.conf && kubectl logs t",
      what: { en: "A one-minute throwaway cluster to settle a question with a fact. Clean up with kind delete cluster --name repro.", he: "קלאסטר חד-פעמי בדקה כדי להכריע שאלה עם עובדה. מנקים עם kind delete cluster --name repro." } },
    { cmd: "gh search code \"is forbidden: exceeded quota\" --repo kubernetes/kubernetes",
      what: { en: "Find the exact source line that produces an error message, then read the condition around it.", he: "מוצאים את שורת הקוד המדויקת שמייצרת הודעת שגיאה, ואז קוראים את התנאי שסביבה." } },
    { cmd: "echo \"$(date +%F): <what surprised me> | <command that answered it> | <link>\" >> ~/til.md",
      what: { en: "Start the learning log today. One line per surprise; search it with grep in six months.", he: "מתחילים את יומן הלמידה היום. שורה אחת לכל הפתעה; מחפשים בו עם grep בעוד חצי שנה." } }
  ],
  mnemonic: {
    en: "\"Source, Repro, Log, Read, Drill, Week\": go to the source, reproduce small, log what you learn, read postmortems, drill failures, ramp up in a planned week.",
    he: "\"מקור, שחזור, יומן, קריאה, תרגול, שבוע\": הולכים למקור, משחזרים בקטן, רושמים מה למדת, קוראים postmortems, מתרגלים כשלים, ונכנסים למערכת בשבוע מתוכנן."
  },
  pitfalls: [
    { en: "Learning from blog posts for a different version. Defaults and flags change; check the docs and release notes for the version you actually run.", he: "ללמוד מפוסטים שנכתבו על גרסה אחרת. ברירות מחדל ו-flags משתנים; בודקים בתיעוד וב-release notes של הגרסה שבאמת רצה אצלך." },
    { en: "Arguing for an hour about behavior a 10-minute repro would settle. Build the repro, and keep it for next time.", he: "להתווכח שעה על התנהגות ששחזור של 10 דקות היה מכריע. בונים את השחזור, ושומרים אותו לפעם הבאה." },
    { en: "Running a game day without an abort plan or a defined blast radius. A drill that becomes a real outage teaches the wrong lesson and kills support for the next one.", he: "להריץ game day בלי תוכנית עצירה ובלי blast radius מוגדר. תרגיל שהופך להשבתה אמיתית מלמד את הלקח הלא נכון והורג את התמיכה בתרגיל הבא." }
  ],
  interview: [
    { q: { en: "You join a team and inherit a critical service you've never seen. What do you do in the first week?", he: "אתה מצטרף לצוות ויורש שירות קריטי שלא ראית אף פעם. מה אתה עושה בשבוע הראשון?" },
      a: { en: "Day 1 I trace one real request end to end and draw the path, then ask someone to correct it. Day 2 I read recent postmortems, runbooks and the alert list, and open every linked dashboard. Day 3 I ship a tiny change through the full pipeline to learn CI/CD and rollback. Day 4 I look at it under load: peak traffic, slowest endpoint, biggest tables, biggest costs, and shadow on-call. Day 5 I write the onboarding doc I wished existed. Throughout I ask what scares the team, which alerts they ignore and who we depend on.", he: "ביום 1 אני עוקב אחרי בקשה אמיתית אחת מקצה לקצה ומצייר את המסלול, ואז מבקש ממישהו לתקן. ביום 2 קורא postmortems אחרונים, runbooks ואת רשימת ה-alerts, ופותח כל דשבורד מקושר. ביום 3 משחרר שינוי קטנטן דרך כל ה-pipeline כדי ללמוד את ה-CI/CD ואת ה-rollback. ביום 4 מסתכל על זה תחת עומס: שיא תעבורה, ה-endpoint הכי איטי, הטבלאות הכי גדולות, העלויות הכי גדולות, ומצטרף כצל ל-on-call. ביום 5 כותב את מסמך ה-onboarding שהייתי רוצה שיהיה. לאורך כל השבוע שואל מה מפחיד את הצוות, מאילו alerts הם מתעלמים, ובמי אנחנו תלויים." } },
    { q: { en: "How do you keep your skills current in infrastructure?", he: "איך אתה שומר על הידע שלך עדכני בתשתיות?" },
      a: { en: "I read release notes for the tools we run before each upgrade, and the design docs (KEPs, RFCs) when behavior surprises me. I settle questions with small repros in kind or containers and keep them in a repo. I keep a learning log and turn the best entries into team docs. I read our postmortems and public ones with the question 'could this hit us?', and I join or run game days to practice failure on purpose.", he: "קורא release notes לכלים שאנחנו מריצים לפני כל שדרוג, ואת מסמכי התכנון (KEPs, RFCs) כשהתנהגות מפתיעה אותי. מכריע שאלות עם שחזורים קטנים ב-kind או בקונטיינרים ושומר אותם ב-repo. מחזיק יומן למידה והופך את הרשומות הכי טובות למסמכים לצוות. קורא את ה-postmortems שלנו ושל אחרים עם השאלה 'זה יכול לפגוע בנו?', ומשתתף או מריץ game days כדי לתרגל כשלים בכוונה." } }
  ],
  quiz: [
    { q: { en: "Two engineers disagree on whether a PodDisruptionBudget blocks a Deployment rollout. What's the expert move?", he: "שני מהנדסים לא מסכימים אם PodDisruptionBudget חוסם rollout של Deployment. מה המהלך של מומחה?" },
      options: [
        { en: "Ask in a forum and wait", he: "לשאול בפורום ולחכות" },
        { en: "Build a 10-minute repro in a kind cluster and read the PDB docs", he: "לבנות שחזור של 10 דקות בקלאסטר kind ולקרוא את התיעוד של PDB" },
        { en: "Go with the more senior engineer's opinion", he: "ללכת עם הדעה של המהנדס הבכיר יותר" },
        { en: "Try it in production at peak", he: "לנסות בפרודקשן בשעת שיא" }
      ], answer: 1,
      explain: { en: "A repro plus the primary source turns opinions into facts. (PDBs apply to voluntary evictions such as drains, not to a Deployment's own rolling update.)", he: "שחזור יחד עם המקור הראשוני הופכים דעות לעובדות. (PDB חל על evictions יזומים כמו drain, לא על ה-rolling update של Deployment עצמו.)" } },
    { q: { en: "What's the main purpose of a game day?", he: "מה המטרה העיקרית של game day?" },
      options: [
        { en: "To prove the system never fails", he: "להוכיח שהמערכת אף פעם לא נכשלת" },
        { en: "To practice detecting, diagnosing and fixing a failure on purpose, and find missing alerts, runbooks and access", he: "לתרגל זיהוי, אבחון ותיקון של כשל שנגרם בכוונה, ולמצוא alerts, runbooks והרשאות שחסרים" },
        { en: "To load test the database", he: "לעשות בדיקת עומס ל-DB" },
        { en: "To replace postmortems", he: "להחליף postmortems" }
      ], answer: 1,
      explain: { en: "Game days test people, alerts and runbooks as much as software, in a safe, scheduled setting with an abort button.", he: "Game days בודקים אנשים, alerts ו-runbooks לא פחות מתוכנה, במסגרת בטוחה ומתוכננת עם כפתור עצירה." } },
    { q: { en: "You get a cryptic error from a Kubernetes component that no doc explains. Fastest reliable way to understand it?", he: "קיבלת שגיאה סתומה מרכיב של Kubernetes ששום תיעוד לא מסביר. מה הדרך הכי מהירה ואמינה להבין אותה?" },
      options: [
        { en: "Search the exact message in the project's source code and read the surrounding condition", he: "לחפש את ההודעה המדויקת בקוד המקור של הפרויקט ולקרוא את התנאי שסביבה" },
        { en: "Restart the component until it goes away", he: "לעשות restart לרכיב עד שזה נעלם" },
        { en: "Upgrade the cluster", he: "לשדרג את הקלאסטר" },
        { en: "Ignore it if Pods are running", he: "להתעלם אם ה-Pods רצים" }
      ], answer: 0,
      explain: { en: "The code that prints the message shows exactly which condition triggered it, often in under 30 lines.", he: "הקוד שמדפיס את ההודעה מראה בדיוק איזה תנאי הפעיל אותה, הרבה פעמים בפחות מ-30 שורות." } }
  ],
  related: ["mind-expert-thinking", "rel-chaos-engineering", "rel-dr-drills", "rel-incident-management", "rel-runbooks-oncall", "staff-design-docs"]
});

// ------------------------------------------------------------------ Glossary
INFRA.glossary.push(
  { term: "Bisect", track: "mastery", def: { en: "Find the change, host or layer that introduced a bug by repeatedly splitting the search space in half and testing which half is bad (e.g. git bisect).", he: "מציאת השינוי, השרת או השכבה שהכניסו באג על ידי חציית מרחב החיפוש שוב ושוב ובדיקה איזה חצי רע (למשל git bisect)." }, lesson: "mind-debugging-method" },
  { term: "Falsifiable hypothesis", track: "mastery", def: { en: "A debugging guess stated so that one concrete check could prove it wrong, with a predicted metric or output.", he: "השערת דיבאג שמנוסחת כך שבדיקה קונקרטית אחת יכולה להוכיח שהיא שגויה, עם ניבוי של מטריקה או פלט." }, lesson: "mind-debugging-method" },
  { term: "Hanlon's razor", track: "mastery", def: { en: "Never attribute to malice what mistakes explain: check the deploy, the retry loop or the misconfigured client before assuming an attack or a careless team.", he: "לא מייחסים לזדון את מה שטעות מסבירה: בודקים את ה-deploy, את לולאת ה-retry או לקוח שמוגדר לא נכון לפני שמניחים מתקפה או צוות רשלן." }, lesson: "mind-expert-thinking" },
  { term: "Base rate", track: "mastery", def: { en: "How often a cause happens in general; in incidents, check common causes (recent change, dependency, capacity, expiry, DNS) before rare ones.", he: "כמה פעמים סיבה קורית באופן כללי; בתקלות בודקים קודם סיבות נפוצות (שינוי אחרון, תלות, קיבולת, משהו שפג, DNS) ורק אחר כך נדירות." }, lesson: "mind-expert-thinking" },
  { term: "Layer walk", track: "mastery", def: { en: "Checking a failing request one layer at a time (DNS, TCP, TLS, HTTP, app, DB) with one command per layer; the first layer that fails is where you dig.", he: "בדיקה של בקשה שנכשלת שכבה אחרי שכבה (DNS, TCP, TLS, HTTP, אפליקציה, DB) עם פקודה אחת לכל שכבה; השכבה הראשונה שנכשלת היא המקום לחפור." }, lesson: "mind-debugging-method" },
  { term: "Chesterton's fence", track: "mastery", def: { en: "Don't remove a rule, config or line of code until you know why it was put there; it's often a scar from an old incident.", he: "לא מסירים חוק, config או שורת קוד עד שמבינים למה הם שם; הרבה פעמים זו צלקת מתקלה ישנה." }, lesson: "mind-expert-thinking" },
);

// ------------------------------------------------------------------ On-call scenario: method beats guessing
INFRA.scenarios.push({
  id: "mind-method-over-guessing",
  icon: "🧭",
  title: { en: "The slow checkout nobody touched", he: "ה-checkout האיטי שאף אחד לא נגע בו" },
  start: "s1",
  steps: {
    s1: {
      text: { en: "14:09. Page: checkout SLO fast burn (14x). p99 of POST /checkout jumped from 180 ms to 2.4 s at 14:05; error rate is flat. Your teammate says: 'Let's just restart the checkout Pods, that usually fixes it.' What do you do first?",
              he: "14:09. page: שריפה מהירה של ה-SLO של checkout (פי 14). ה-p99 של POST /checkout קפץ מ-180 ms ל-2.4 s ב-14:05; שיעור השגיאות שטוח. חבר הצוות אומר: 'בוא פשוט נעשה restart ל-Pods של checkout, זה בדרך כלל עוזר.' מה אתה עושה קודם?" },
      data: "p99 /checkout   14:00 0.18s | 14:05 2.31s | 14:08 2.42s\nerror rate      0.2% (flat)\nregion          eu-west-1 only; us-east-1 normal\ncheckout last deploy: yesterday 16:40",
      choices: [
        { label: { en: "Scope it: one Pod or all? Then ask what changed at 14:05, including other teams", he: "לתחום: Pod אחד או כולם? ואז לשאול מה השתנה ב-14:05, כולל אצל צוותים אחרים" }, next: "s2", score: 10,
          feedback: { en: "Right. Only eu-west-1 is affected and checkout itself didn't change, so the cause is likely local to that region or in a dependency.", he: "נכון. רק eu-west-1 מושפע ו-checkout עצמו לא השתנה, אז הסיבה כנראה מקומית ל-region הזה או בתלות." } },
        { label: { en: "Restart all checkout Pods", he: "restart לכל ה-Pods של checkout" }, next: "s1r", score: 0,
          feedback: { en: "It destroys evidence and doesn't touch the cause: checkout hasn't changed since yesterday.", he: "זה מוחק ראיות ולא נוגע בסיבה: checkout לא השתנה מאתמול." } },
        { label: { en: "Scale checkout from 20 to 60 replicas", he: "להגדיל את checkout מ-20 ל-60 replicas" }, next: "s1s", score: 0,
          feedback: { en: "Scaling without a hypothesis. If the slowness is downstream, you just tripled the load on it.", he: "הגדלה בלי השערה. אם האיטיות היא downstream, הרגע שילשת עליה את העומס." } }
      ]
    },
    s1r: {
      text: { en: "14:15. All Pods restarted. Caches are cold, p99 is now 3.1 s, and the stack dumps you could have taken are gone. Back to the method?", he: "14:15. כל ה-Pods עשו restart. ה-caches קרים, ה-p99 עכשיו 3.1 s, וה-stack dumps שיכולת לקחת נעלמו. חוזרים לשיטה?" },
      choices: [ { label: { en: "Yes: scope and 'what changed?'", he: "כן: תיחום ו'מה השתנה?'" }, next: "s2", score: 3, feedback: { en: "Better late than never, but you lost 6 minutes and made it worse.", he: "עדיף מאוחר מאשר אף פעם, אבל הפסדת 6 דקות והחמרת." } } ]
    },
    s1s: {
      text: { en: "14:16. 60 replicas running. p99 is now 3.4 s and the payments team pings: 'who just tripled our traffic?'. That's a clue.", he: "14:16. רצים 60 replicas. ה-p99 עכשיו 3.4 s וצוות התשלומים כותב: 'מי הרגע שילש לנו את התעבורה?'. זה רמז." },
      choices: [ { label: { en: "Scale back to 20 and look at what changed in payments", he: "להחזיר ל-20 ולבדוק מה השתנה ב-payments" }, next: "s2", score: 3, feedback: { en: "Good recovery. The second-order effect pointed you at the real suspect.", he: "התאוששות טובה. ההשפעה מסדר שני הפנתה אותך לחשוד האמיתי." } } ]
    },
    s2: {
      text: { en: "14:12. Every checkout Pod in eu-west-1 is equally slow. The payments team's channel shows 'payments-api v88 rolled out 14:03 in eu-west-1'. How do you test the payments theory?", he: "14:12. כל ה-Pods של checkout ב-eu-west-1 איטיים באותה מידה. בערוץ של צוות התשלומים כתוב 'payments-api v88 rolled out 14:03 in eu-west-1'. איך בודקים את התיאוריה על payments?" },
      data: "$ kubectl debug -it checkout-6c8f-x2 --image=nicolaka/netshoot --target=app -- \\\n    curl -s -o /dev/null -w 'tcp=%{time_connect} tls=%{time_appconnect} ttfb=%{time_starttransfer}\\n' \\\n    https://payments-api.payments.svc.cluster.local/v1/health\ntcp=0.001 tls=0.009 ttfb=2.210",
      choices: [
        { label: { en: "State a falsifiable prediction: payments' own p99 jumped at ~14:03, and rolling back v88 brings checkout under 300 ms. Check payments' dashboard", he: "לנסח ניבוי שאפשר להפריך: ה-p99 של payments עצמו קפץ בסביבות 14:03, ו-rollback של v88 יחזיר את checkout מתחת ל-300 ms. לבדוק את הדשבורד של payments" }, next: "s3", score: 10,
          feedback: { en: "The curl already shows network and TLS are fast and payments takes 2.2 s. One dashboard check confirms or kills the hypothesis.", he: "ה-curl כבר מראה שהרשת וה-TLS מהירים ו-payments לוקח 2.2 s. בדיקה אחת בדשבורד מאמתת או מפילה את ההשערה." } },
        { label: { en: "Assume it's DNS and flush CoreDNS caches", he: "להניח שזה DNS ולנקות את ה-caches של CoreDNS" }, next: "s2d", score: 0,
          feedback: { en: "The data already rules DNS out: connect took 1 ms, so the name resolved fine.", he: "הנתונים כבר פוסלים DNS: ה-connect לקח 1 ms, אז השם התפענח בסדר." } }
      ]
    },
    s2d: {
      text: { en: "14:18. CoreDNS restarted, a few lookups failed during the restart, nothing improved. The evidence was already on the screen.", he: "14:18. CoreDNS עשה restart, כמה שאילתות נכשלו בזמן ה-restart, ושום דבר לא השתפר. הראיות כבר היו על המסך." },
      choices: [ { label: { en: "Go back to the curl output and test the payments hypothesis", he: "לחזור לפלט של ה-curl ולבדוק את ההשערה על payments" }, next: "s3", score: 3, feedback: { en: "Read the evidence before acting on a hunch.", he: "קוראים את הראיות לפני שפועלים לפי תחושה." } } ]
    },
    s3: {
      text: { en: "14:17. Payments' p99 went from 90 ms to 2.1 s at 14:04. Hypothesis confirmed. What now?", he: "14:17. ה-p99 של payments עלה מ-90 ms ל-2.1 s ב-14:04. ההשערה אומתה. מה עכשיו?" },
      choices: [
        { label: { en: "Ask the payments team to roll back v88 (a two-way door), write the timeline in the channel, and leave root cause for tomorrow", he: "לבקש מצוות התשלומים rollback ל-v88 (דלת דו-כיוונית), לכתוב את ציר הזמן בערוץ, ולהשאיר את ה-root cause למחר" }, next: "win", score: 10,
          feedback: { en: "Mitigate first with the cheapest reversible action, keep the written record, and investigate calmly later.", he: "קודם עוצרים את הדימום עם הפעולה ההפיכה הכי זולה, שומרים את התיעוד הכתוב, וחוקרים בנחת אחר כך." } },
        { label: { en: "Start reading v88's diff to find the bug before doing anything", he: "להתחיל לקרוא את ה-diff של v88 כדי למצוא את הבאג לפני שעושים משהו" }, next: "lose", score: 2,
          feedback: { en: "Root cause can wait; users can't. A rollback is cheap and reversible.", he: "ה-root cause יכול לחכות; המשתמשים לא. rollback הוא זול והפיך." } }
      ]
    },
    win: { text: { en: "14:22. Payments rolled back, checkout p99 is 190 ms. Thirteen minutes, no restarts, no guessing. Next morning the root cause turns out to be a missing index for a new query in v88, and the postmortem timeline is already written in the channel.", he: "14:22. payments עשו rollback, ה-p99 של checkout הוא 190 ms. שלוש עשרה דקות, בלי restarts ובלי ניחושים. למחרת בבוקר מתברר שה-root cause הוא index חסר ל-query חדש ב-v88, וציר הזמן ל-postmortem כבר כתוב בערוץ." }, end: "win" },
    lose: { text: { en: "14:55. You found the missing index, but users waited 40 extra minutes for it. Next time: mitigate with the reversible action first, then investigate.", he: "14:55. מצאת את ה-index החסר, אבל המשתמשים חיכו 40 דקות נוספות בשביל זה. בפעם הבאה: קודם עוצרים את הדימום עם הפעולה ההפיכה, ואז חוקרים." }, end: "lose" }
  },
  lessons: ["mind-debugging-method", "mind-debugging-toolbox", "mind-expert-thinking"]
});

// ------------------------------------------------------------------ Learning path
(function () {
  const s = (lesson, en, he) => ({ lesson, why: { en, he } });
  const st = (titleEn, titleHe, introEn, introHe, steps) => ({ title: { en: titleEn, he: titleHe }, intro: { en: introEn, he: introHe }, steps });
  INFRA.paths.push({
    id: "expert-mindset-steps", icon: "🥋", color: "#343a40",
    title: { en: "Think Like an Expert: Debugging, Monitoring, Judgment", he: "לחשוב כמו מומחה: דיבאג, monitoring ושיקול דעת" },
    blurb: {
      en: "Debug any system with a method that converges, build monitoring that pages only when it matters, run Kubernetes with the habits experts use, and make calm, reversible decisions under pressure.",
      he: "לדבג כל מערכת עם שיטה שמתכנסת, לבנות monitoring שמעיר רק כשזה חשוב, להריץ Kubernetes עם ההרגלים של מומחים, ולקבל החלטות רגועות והפיכות תחת לחץ."
    },
    audience: {
      en: "Engineers who already know the basics of Linux, networking and Kubernetes and want to become the person the team calls during incidents.",
      he: "מהנדסים שכבר מכירים את הבסיס של Linux, רשתות ו-Kubernetes ורוצים להיות האדם שהצוות מתקשר אליו בזמן תקלות."
    },
    stages: [
      st("Stage 1 · A method before tools", "שלב 1 · שיטה לפני כלים",
        "Experts are fast because they follow a method, not because they guess well. Learn the method first, then the per-layer checklists that plug into it.",
        "מומחים מהירים כי הם הולכים לפי שיטה, לא כי הם מנחשים טוב. לומדים קודם את השיטה, ואחר כך את רשימות הבדיקה לכל שכבה שמתחברות אליה.",
        [
          s("mind-debugging-method", "The backbone: scope, what changed, falsifiable hypotheses and bisection. Everything else plugs into it.", "עמוד השדרה: תיחום, מה השתנה, השערות שאפשר להפריך וחיפוש בינארי. כל השאר מתחבר לזה."),
          s("net-troubleshooting", "The layer walk applied to networking, one hop and one tool at a time.", "ה-layer walk על רשתות, hop אחד וכלי אחד בכל פעם."),
          s("linux-performance-60s", "A fixed 60-second checklist for 'is this box starved?', the host-level version of the method.", "רשימת בדיקה קבועה של 60 שניות ל'למכונה הזו חסר משהו?', הגרסה של השיטה ברמת השרת."),
          s("mind-debugging-toolbox", "Now the tools: which one answers which question, from where, and at what cost.", "עכשיו הכלים: איזה כלי עונה על איזו שאלה, מאיפה, ובאיזה מחיר.")
        ]),
      st("Stage 2 · Going deep, layer by layer", "שלב 2 · לרדת לעומק, שכבה אחרי שכבה",
        "With the method in hand, practice it where incidents actually happen: Kubernetes, the CPU, the database and the code history.",
        "עם השיטה ביד, מתרגלים אותה איפה שהתקלות באמת קורות: Kubernetes, ה-CPU, ה-DB וההיסטוריה של הקוד.",
        [
          s("k8s-debugging", "Each Kubernetes failure state has a short list of causes; learn to read describe, events and logs --previous.", "לכל מצב כשל ב-Kubernetes יש רשימה קצרה של סיבות; לומדים לקרוא describe, events ו-logs --previous."),
          s("k8s-troubleshooting-playbook", "The same bisection across Pod, Service, Ingress, node and cluster.", "אותו חיפוש בינארי על Pod, Service, Ingress, node וקלאסטר."),
          s("linux-perf-tracing", "When the problem is inside the process: sample with perf, trace with eBPF, at low overhead.", "כשהבעיה בתוך התהליך: דוגמים עם perf, עוקבים עם eBPF, בתקורה נמוכה."),
          s("db-query-debugging", "Half of 'the app is slow' ends in one query; find it and read its plan.", "חצי מה'אפליקציה איטית' נגמר ב-query אחד; מוצאים אותו וקוראים את ה-plan שלו."),
          s("git-debugging", "Bisection across time: git bisect and friends find the commit that broke it.", "חיפוש בינארי לאורך הזמן: git bisect וחבריו מוצאים את ה-commit ששבר.")
        ]),
      st("Stage 3 · Seeing the system", "שלב 3 · לראות את המערכת",
        "You can only debug what you can see. Learn what to measure, how to turn it into an SLO, and how to page on it without burning out the team.",
        "אפשר לדבג רק את מה שרואים. לומדים מה למדוד, איך להפוך את זה ל-SLO, ואיך להעיר עליו בלי לשרוף את הצוות.",
        [
          s("obs-golden-signals", "The vocabulary: golden signals, RED and USE.", "אוצר המילים: golden signals, RED ו-USE."),
          s("rel-sli-slo-sla", "Turn the signals into a promise users care about.", "הופכים את הסיגנלים להבטחה שחשובה למשתמשים."),
          s("mind-monitoring-that-works", "Put it together: what to measure first, burn-rate math, story dashboards and a starter alert set.", "מחברים הכול: מה למדוד קודם, המתמטיקה של burn rate, דשבורדים שמספרים סיפור וסט alerts להתחלה."),
          s("obs-alerting", "Deeper on routing, grouping and on-call hygiene in Alertmanager.", "לעומק על routing, grouping והיגיינת on-call ב-Alertmanager."),
          s("rel-runbooks-oncall", "Every page needs a runbook a tired engineer can follow at 3 AM.", "כל page צריך runbook שמהנדס עייף יכול לבצע ב-3 בלילה.")
        ]),
      st("Stage 4 · Kubernetes like an expert", "שלב 4 · Kubernetes כמו מומחה",
        "Most production pain in Kubernetes comes from a handful of settings. Learn the mechanics, then the expert habits built on them.",
        "רוב הכאב בפרודקשן ב-Kubernetes מגיע מקומץ הגדרות. לומדים את המנגנונים, ואז את הרגלי המומחים שבנויים עליהם.",
        [
          s("k8s-resources", "Requests, limits, throttling and OOMKills: the mechanics behind half the secrets.", "Requests, limits, throttling ו-OOMKills: המנגנונים שמאחורי חצי מהסודות."),
          s("k8s-probes", "Readiness, liveness, startup and SIGTERM, the basis for zero-downtime deploys.", "Readiness, liveness, startup ו-SIGTERM, הבסיס ל-deploys בלי downtime."),
          s("k8s-kubectl-power-tips", "Ask the API exactly what you need, preview before changing.", "מבקשים מה-API בדיוק את מה שצריך, ורואים לפני שמשנים."),
          s("mind-k8s-expert-secrets", "The 20 habits that separate 'it runs' from 'it runs well'.", "20 ההרגלים שמפרידים בין 'זה רץ' ל'זה רץ טוב'."),
          s("k8s-day2-upgrades", "Upgrades and node drains are where PDBs, zone spread and graceful shutdown get tested for real.", "שדרוגים ו-drain של nodes הם המקום שבו PDB, פיזור על zones ו-graceful shutdown נבחנים באמת.")
        ]),
      st("Stage 5 · Judgment", "שלב 5 · שיקול דעת",
        "Tools and settings get you far; judgment is what makes people trust you with production. Finish with the mental models, how to lead in an incident, and how to keep learning.",
        "כלים והגדרות לוקחים אותך רחוק; שיקול דעת הוא מה שגורם לאנשים לסמוך עליך עם פרודקשן. מסיימים עם המודלים המנטליים, איך להוביל בתקלה, ואיך להמשיך ללמוד.",
        [
          s("mind-expert-thinking", "Blast radius, reversibility, inversion, base rates and Little's law: how experts decide.", "Blast radius, הפיכות, היפוך, שיעורי בסיס וחוק Little: איך מומחים מחליטים."),
          s("rel-incident-management", "Apply the mindset under pressure: roles, mitigation first, comms on a clock.", "מיישמים את החשיבה תחת לחץ: תפקידים, קודם עוצרים את הדימום, תקשורת לפי שעון."),
          s("staff-production-readiness", "Use inversion before launch: the questions that prevent the next incident.", "משתמשים בהיפוך לפני השקה: השאלות שמונעות את התקלה הבאה."),
          s("mind-learning-like-expert", "Keep compounding: primary sources, repros, postmortems and game days.", "ממשיכים לצבור: מקורות ראשוניים, שחזורים, postmortems ו-game days.")
        ])
    ]
  });
})();

// ------------------------------------------------------------------ Official sources
