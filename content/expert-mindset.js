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
  intro: {
    en: `<p>It's 14:09 and your phone buzzes: checkout is slow. In the incident channel three people already have theories. One wants to restart the Pods, one wants to double the replicas, and one is sure it's the network. All three sound reasonable, and none of them has looked at anything yet.</p>
<p>What you need at this moment isn't a better guess. It's an order of work that brings you closer to the cause with every step, even in a system you've never seen. In this lesson we'll build that order step by step, and at the end we'll run it on this exact page, minute by minute. After that you'll be able to do the same on your own incidents.</p>`,
    he: `<p>השעה 14:09 והטלפון רוטט: ה-checkout איטי. בערוץ התקלה כבר יש שלושה אנשים עם תיאוריות. אחד רוצה לעשות restart ל-Pods, אחד רוצה להכפיל את ה-replicas, ואחד בטוח שזאת הרשת. שלושתם נשמעים הגיוניים, ואף אחד מהם עוד לא הסתכל על שום דבר.</p>
<p>מה שצריך ברגע הזה הוא לא ניחוש טוב יותר, אלא סדר עבודה שכל צעד בו מקרב אותך לסיבה, גם במערכת שלא ראית אף פעם. בשיעור הזה נבנה את הסדר הזה צעד אחרי צעד, ובסוף נריץ אותו בדיוק על ה-page הזה, דקה אחרי דקה. אחרי זה תוכל לעשות את אותו דבר בתקלות שלך.</p>`
  },
  analogy: {
    en: "A good detective doesn't arrest the first suspect who looks nervous. She secures the crime scene before anyone moves the furniture (observe before touching), asks who came and went that night (what changed), and eliminates suspects with alibis one by one (falsifiable hypotheses). The junior detective who 'has a feeling' sometimes gets lucky; the method closes every case, including the weird ones.",
    he: "בלש טוב לא עוצר את החשוד הראשון שנראה לחוץ. הוא סוגר את זירת הפשע לפני שמישהו מזיז רהיטים (מסתכלים לפני שנוגעים), שואל מי נכנס ויצא באותו לילה (מה השתנה), ומוריד חשודים עם אליבי אחד אחרי השני (השערות שאפשר להפריך). הבלש הצעיר שיש לו 'תחושה' לפעמים מצליח במזל; השיטה סוגרת כל תיק, כולל המוזרים."
  },
  sections: [
    {
      h: { en: "Step 0: reproduce, scope, and observe before you touch", he: "שלב 0: לשחזר, לתחום, ולהסתכל לפני שנוגעים" },
      body: {
        en: `<p>The first instinct under pressure is to <em>do</em> something: restart the Pod, scale up, roll back. Experts spend the first 2-5 minutes doing the opposite: they <strong>look</strong>. The reason is that a restart destroys evidence. The heap state, the stuck threads, the open connections and the exact log lines before the crash are all gone once the process is replaced.</p>
<p>Looking starts with defining the problem. Three questions do that, and they come before anyone types a fix:</p>
<ul>
<li><strong>What exactly is wrong?</strong> "Checkout is slow" is a feeling. "p99 of <code>POST /checkout</code> went from 180 ms to 2.4 s, and the error rate is flat" is a symptom you can measure, and later prove fixed.</li>
<li><strong>Who is affected?</strong> It may be all users or one tenant, one region, one AZ, one Pod or even one browser. Scope cuts the search space more than any tool.</li>
<li><strong>Since when?</strong> You want an exact start time (14:05, not "this afternoon"), because the next step depends on it.</li>
</ul>
<p>Then capture evidence <em>before</em> you mitigate, as long as it costs seconds and not user pain. These commands save the state of the Pods, the logs and the resource usage into files, and the last one takes the stacks of a stuck process:</p>
<pre>kubectl get pods -o wide -l app=checkout &gt; /tmp/inc/pods.txt
kubectl logs deploy/checkout --since=30m --all-containers &gt; /tmp/inc/logs.txt
kubectl top pods -l app=checkout &gt; /tmp/inc/top.txt
# one stuck process? grab its stacks first (Python / JVM / Go)
py-spy dump --pid 1            # or: jcmd 1 Thread.print / curl :6060/debug/pprof/goroutine?debug=2</pre>
<p>Now, whatever happens to the Pods, you still have a picture of the bad moment. One more thing is worth a minute here: can you reproduce the problem on demand? A single <code>curl</code> that shows the slow response is worth more than ten graphs, because from now on you can test every idea in seconds.</p>
<blockquote>⚠️ Production tip: "observe first" never means "let users bleed while you investigate". If the impact is big and a safe mitigation exists (rollback, failover, drain one bad node), grab 60 seconds of evidence and mitigate. Root cause can wait; customers can't.</blockquote>
<p>You now know what is wrong, for whom, and since 14:05. What happened at 14:05?</p>`,
        he: `<p>האינסטינקט הראשון תחת לחץ הוא <em>לעשות</em> משהו: restart ל-Pod, להגדיל replicas, rollback. מומחים מבלים את 2-5 הדקות הראשונות בדיוק בהפך: הם <strong>מסתכלים</strong>. הסיבה היא ש-restart מוחק ראיות. מצב ה-heap, ה-threads התקועים, החיבורים הפתוחים ושורות הלוג המדויקות שלפני הקריסה נעלמים ברגע שהתהליך מוחלף.</p>
<p>ההסתכלות מתחילה בהגדרת הבעיה. שלוש שאלות עושות את זה, והן באות לפני שמישהו מקליד תיקון:</p>
<ul>
<li><strong>מה בדיוק שבור?</strong> "ה-checkout איטי" זו תחושה. "ה-p99 של <code>POST /checkout</code> עלה מ-180 ms ל-2.4 s, ושיעור השגיאות לא זז" זה סימפטום שאפשר למדוד, ואחר כך גם להוכיח שתוקן.</li>
<li><strong>מי מושפע?</strong> אולי כל המשתמשים ואולי tenant אחד, region אחד, AZ אחד, Pod אחד או אפילו דפדפן אחד. תיחום מקטין את מרחב החיפוש יותר מכל כלי.</li>
<li><strong>ממתי?</strong> אתה רוצה שעת התחלה מדויקת (14:05, לא "אחר הצהריים"), כי הצעד הבא תלוי בה.</li>
</ul>
<p>אחר כך אוספים ראיות <em>לפני</em> שעוצרים את הדימום, כל עוד זה עולה שניות ולא כאב למשתמשים. הפקודות האלה שומרות לקבצים את מצב ה-Pods, את הלוגים ואת צריכת המשאבים, והאחרונה לוקחת את ה-stacks של תהליך תקוע:</p>
<pre>kubectl get pods -o wide -l app=checkout &gt; /tmp/inc/pods.txt
kubectl logs deploy/checkout --since=30m --all-containers &gt; /tmp/inc/logs.txt
kubectl top pods -l app=checkout &gt; /tmp/inc/top.txt
# one stuck process? grab its stacks first (Python / JVM / Go)
py-spy dump --pid 1            # or: jcmd 1 Thread.print / curl :6060/debug/pprof/goroutine?debug=2</pre>
<p>עכשיו, מה שלא יקרה ל-Pods, יש לך תמונה של הרגע הרע. עוד דבר אחד ששווה כאן דקה: אפשר לשחזר את הבעיה לפי דרישה? <code>curl</code> אחד שמראה את התגובה האיטית שווה יותר מעשרה גרפים, כי מעכשיו אפשר לבדוק כל רעיון תוך שניות.</p>
<blockquote>⚠️ טיפ לפרודקשן: "להסתכל קודם" אף פעם לא אומר לתת למשתמשים לדמם בזמן שאתה חוקר. אם ההשפעה גדולה ויש mitigation בטוח (rollback, failover, להוציא node אחד רע), תאסוף 60 שניות של ראיות ותעצור את הדימום. ה-root cause יכול לחכות; הלקוחות לא.</blockquote>
<p>אתה כבר יודע מה שבור, למי, ושזה התחיל ב-14:05. אז מה קרה ב-14:05?</p>`
      }
    },
    {
      h: { en: "\"What changed?\": the question that solves most incidents", he: "\"מה השתנה?\": השאלה שפותרת את רוב התקלות" },
      body: {
        en: `<p>Google's SRE book puts it bluntly: roughly <strong>70% of outages are caused by changes to a live system</strong>. A system that worked yesterday and is broken today almost always had something change in between. So experts ask "what changed at 14:05?" before they ask "what's wrong with the code?".</p>
<p>The deploy log is the obvious place to look, but changes hide in many others. Go over this list from top to bottom, and notice that the last two rows don't involve anyone on your team touching anything:</p>
<table>
<tr><th>Kind of change</th><th>Where to look</th></tr>
<tr><td>Code deploys</td><td><code>kubectl rollout history deploy/checkout</code>, <code>helm history checkout</code>, Argo CD app history, CI pipeline log</td></tr>
<tr><td>Config & feature flags</td><td>ConfigMap/Secret diffs in Git, the flag service's audit log</td></tr>
<tr><td>Infrastructure</td><td>Node pool upgrades, Kubernetes version, CNI/mesh upgrades, cloud audit log (<code>aws cloudtrail lookup-events --start-time ...</code>)</td></tr>
<tr><td>Dependencies</td><td>A downstream service deployed, a vendor API degraded (check their status page), a library pulled in by a rebuild</td></tr>
<tr><td>Traffic & data</td><td>A marketing push, one big customer importing 2 M rows, a bot, a new query shape</td></tr>
<tr><td>Time itself</td><td>A cert expired, a cron job started, a cache TTL expired everywhere at once, DST, end of month batch, disk finally filled</td></tr>
</table>
<p>You can save yourself most of this walk in advance by drawing deploy annotations on every dashboard. When the latency line jumps exactly on a vertical "deploy checkout v412" marker, you have your first suspect in two seconds.</p>
<blockquote>💡 Real world: "nothing changed" is the most common false statement in incidents. Someone rotated a secret, a dependency rolled out, a node pool auto-upgraded overnight. If the timeline shows nothing, widen the search to the teams you depend on, not just your own repo.</blockquote>
<p>At this point you usually have a suspect or two. A suspect isn't a culprit yet, so the next step is to try to clear it.</p>`,
        he: `<p>ספר ה-SRE של Google אומר את זה ישר: בערך <strong>70% מההשבתות נגרמות משינויים במערכת חיה</strong>. מערכת שעבדה אתמול ושבורה היום כמעט תמיד עברה שינוי באמצע. לכן מומחים שואלים "מה השתנה ב-14:05?" לפני שהם שואלים "מה לא בסדר בקוד?".</p>
<p>המקום הברור לחפש בו הוא ה-deploy log, אבל שינויים מסתתרים בעוד הרבה מקומות. עבור על הרשימה מלמעלה למטה, ושים לב שבשתי השורות האחרונות אף אחד בצוות שלך לא נגע בכלום:</p>
<table>
<tr><th>סוג שינוי</th><th>איפה מחפשים</th></tr>
<tr><td>Deploy של קוד</td><td><code>kubectl rollout history deploy/checkout</code>, <code>helm history checkout</code>, ה-history של Argo CD, הלוג של ה-CI</td></tr>
<tr><td>Config ו-feature flags</td><td>diff של ConfigMap/Secret ב-Git, ה-audit log של שירות ה-flags</td></tr>
<tr><td>תשתית</td><td>שדרוג node pool, גרסת Kubernetes, שדרוג CNI או mesh, ה-audit log של הענן (<code>aws cloudtrail lookup-events --start-time ...</code>)</td></tr>
<tr><td>תלויות</td><td>שירות downstream שעשה deploy, API של ספק שנפגע (בודקים את ה-status page שלו), ספרייה שנכנסה ב-rebuild</td></tr>
<tr><td>Traffic ונתונים</td><td>קמפיין שיווקי, לקוח גדול שמייבא 2 מיליון שורות, bot, צורת query חדשה</td></tr>
<tr><td>הזמן עצמו</td><td>תעודה שפגה, cron שהתחיל, TTL של cache שפג בכל המקומות בבת אחת, מעבר שעון, batch של סוף חודש, דיסק שסוף סוף התמלא</td></tr>
</table>
<p>אפשר לחסוך את רוב הסיבוב הזה מראש, אם מציירים annotations של deploy על כל דשבורד. כשקו ה-latency קופץ בדיוק על הסימון האנכי של "deploy checkout v412", יש לך חשוד ראשון תוך שתי שניות.</p>
<blockquote>💡 מהשטח: "שום דבר לא השתנה" הוא המשפט השגוי הנפוץ ביותר בתקלות. מישהו החליף secret, תלות עשתה rollout, node pool התעדכן אוטומטית בלילה. אם ציר הזמן שלך ריק, תרחיב את החיפוש לצוותים שאתה תלוי בהם, לא רק ל-repo שלך.</blockquote>
<p>בשלב הזה יש לך בדרך כלל חשוד או שניים. חשוד הוא עוד לא אשם, ולכן הצעד הבא הוא לנסות לנקות אותו מאשמה.</p>`
      }
    },
    {
      h: { en: "Hypotheses you can kill, one change at a time, all written down", he: "השערות שאפשר להפיל, שינוי אחד בכל פעם, והכול כתוב" },
      body: {
        en: `<p>We do that with a hypothesis, and a hypothesis is only useful if a single check can prove it <strong>wrong</strong>. "Something's off with the database" can never be disproved, so it never leaves the table. Compare it with these two. Each one names a mechanism, says what you should see if it's true, and says what would kill it:</p>
<pre>H1: The connection pool is exhausted.
    Predicts: pool_active == pool_max (20) and pool_waiting &gt; 0 since 14:05.
    Check:    the hikaricp_connections_pending metric, or the app's /metrics.
    Kill if:  pending == 0 during the spike.

H2: A slow query from the new release.
    Predicts: pg_stat_statements shows a query whose mean_exec_time jumped at 14:05.
    Kill if:  top queries look the same as yesterday.</pre>
<p>Notice that there are two of them. Experts keep <strong>two or three hypotheses alive</strong> at once, like a doctor's differential diagnosis, and look for the check that splits them. If many requests wait for the pool while the DB queries are fast, the pool is too small or connections are leaking. If they wait and one query became 40x slower, that query is holding the connections longer. One look at the data resolves both hypotheses.</p>
<p>Three rules keep this process honest. The first is to <strong>change one thing at a time</strong>. If you bump the pool size, roll back and add replicas together, you'll never know what helped, and you can't safely undo any of it.</p>
<p>The second is to <strong>predict before you act</strong>: "if I roll back, p99 should drop below 300 ms within 3 minutes". If it doesn't, your model of the system is wrong, and that's valuable information too.</p>
<p>The third is to <strong>write it down</strong> in the incident channel, with timestamps: <code>14:22 H1 killed: pending=0. 14:26 H2: query X mean 12ms → 480ms since 14:05.</code> The team stops re-checking the same thing, new people can join in 30 seconds, and the timeline of your postmortem writes itself.</p>
<blockquote>💡 Real world: when you're stuck for 20+ minutes, list your assumptions out loud ("the config is what Git says", "all Pods run the same image", "DNS returns the new IP"). Verify each with a command. The bug usually lives inside the assumption nobody checked.</blockquote>
<p>All this works when you have a hypothesis. What do you do when you have no idea where to begin?</p>`,
        he: `<p>עושים את זה עם השערה, והשערה שווה משהו רק אם בדיקה אחת יכולה להוכיח שהיא <strong>שגויה</strong>. את "משהו לא בסדר עם ה-DB" אי אפשר להפריך אף פעם, ולכן היא לעולם לא יורדת מהשולחן. השווה אותה לשתי אלה. כל אחת נוקבת במנגנון, אומרת מה אמורים לראות אם היא נכונה, ואומרת מה יפיל אותה:</p>
<pre>H1: The connection pool is exhausted.
    Predicts: pool_active == pool_max (20) and pool_waiting &gt; 0 since 14:05.
    Check:    the hikaricp_connections_pending metric, or the app's /metrics.
    Kill if:  pending == 0 during the spike.

H2: A slow query from the new release.
    Predicts: pg_stat_statements shows a query whose mean_exec_time jumped at 14:05.
    Kill if:  top queries look the same as yesterday.</pre>
<p>שים לב שיש כאן שתיים. מומחים מחזיקים <strong>שתיים או שלוש השערות בחיים</strong> בו זמנית, כמו אבחנה מבדלת של רופא, ומחפשים את הבדיקה שמפרידה ביניהן. אם הרבה בקשות ממתינות ל-pool וה-queries ב-DB מהירים, ה-pool קטן מדי או שיש דליפת חיבורים. אם הן ממתינות ו-query אחד נהיה איטי פי 40, הוא זה שמחזיק את החיבורים יותר זמן. מבט אחד בנתונים מכריע את שתי ההשערות.</p>
<p>שלושה כללים שומרים על התהליך הזה ישר. הראשון: <strong>משנים דבר אחד בכל פעם</strong>. אם תגדיל את ה-pool, תעשה rollback ותוסיף replicas ביחד, לעולם לא תדע מה עזר, ולא תוכל לבטל בבטחה אף אחד מהם.</p>
<p>השני: <strong>מנבאים לפני שפועלים</strong>. "אם אעשה rollback, ה-p99 אמור לרדת מתחת ל-300 ms תוך 3 דקות." אם זה לא קורה, המודל שלך של המערכת שגוי, וגם זה מידע יקר.</p>
<p>השלישי: <strong>כותבים הכול</strong> בערוץ התקלה, עם שעות: <code>14:22 H1 killed: pending=0. 14:26 H2: query X mean 12ms → 480ms since 14:05.</code> הצוות מפסיק לבדוק את אותו דבר פעמיים, אנשים חדשים מצטרפים תוך 30 שניות, וה-timeline של ה-postmortem נכתב מעצמו.</p>
<blockquote>💡 מהשטח: כשאתה תקוע יותר מ-20 דקות, תגיד בקול את ההנחות שלך ("ה-config הוא מה שכתוב ב-Git", "כל ה-Pods מריצים את אותו image", "ה-DNS מחזיר את ה-IP החדש"). תאמת כל אחת עם פקודה. הבאג בדרך כלל גר בתוך ההנחה שאף אחד לא בדק.</blockquote>
<p>כל זה עובד כשיש השערה. מה עושים כשאין לך מושג מאיפה להתחיל?</p>`
      }
    },
    {
      h: { en: "Binary search the system: time, layers, hosts, versions", he: "חיפוש בינארי על המערכת: זמן, שכבות, שרתים, גרסאות" },
      body: {
        en: `<p>You don't read everything. You <strong>cut the space in half</strong>, ask which half is broken, and repeat. It converges quickly: 1,000 commits take 10 halvings, and 64 Pods take 6. The nice part is that you can cut a system along several axes, and each one has its own question and its own tool:</p>
<table>
<tr><th>Axis</th><th>The halving question</th><th>Tool</th></tr>
<tr><td>Time / commits</td><td>Was it good at commit A and bad at B?</td><td><code>git bisect run ./repro.sh</code></td></tr>
<tr><td>Layers</td><td>Does it fail below or above TLS?</td><td>the layer walk below</td></tr>
<tr><td>Hosts</td><td>All Pods or one? One node? One AZ?</td><td><code>sum by (pod)</code> / <code>by (zone)</code> in PromQL</td></tr>
<tr><td>Versions</td><td>Canary bad, stable good?</td><td>split metrics by <code>version</code> label</td></tr>
<tr><td>Inputs</td><td>One tenant, one endpoint, one payload size?</td><td>group logs by field with <code>jq</code></td></tr>
</table>
<p>The layers axis deserves a closer look, because it's the one you'll use when all you have is "the service is broken". It's called the <strong>layer walk</strong>: follow the request path from the bottom, one command per layer, and dig at the first layer that fails.</p>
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
<p>Read step 4 carefully. If <code>ttfb</code> (time to first byte) is 2.3 s but <code>tls</code> is 0.04 s, then the name, the connection and the handshake were all quick, and the time is spent inside the app or below it. One line of <code>curl</code> has just eliminated three layers.</p>
<blockquote>💡 Real world: "one Pod out of 30 is bad" is the most valuable finding in an incident. It means the code is fine (the other 29 run it) and the problem is local: that node, that AZ, that Pod's warm cache, or that Pod's stuck connection. Compare the bad one with a good one, field by field.</blockquote>
<p>These are all the parts: observe, ask what changed, write hypotheses you can kill, and halve the space. Let's go back to 14:09 and put them together.</p>`,
        he: `<p>לא קוראים הכול. <strong>חוצים את המרחב לשניים</strong>, שואלים איזה חצי שבור, וחוזרים על זה. זה מתכנס מהר: 1,000 commits נגמרים ב-10 חציות, ו-64 Pods ב-6. היופי הוא שאפשר לחתוך מערכת לאורך כמה צירים, ולכל אחד יש שאלה משלו וכלי משלו:</p>
<table>
<tr><th>ציר</th><th>שאלת החצייה</th><th>כלי</th></tr>
<tr><td>זמן / commits</td><td>זה היה טוב ב-commit A ורע ב-B?</td><td><code>git bisect run ./repro.sh</code></td></tr>
<tr><td>שכבות</td><td>זה נכשל מתחת ל-TLS או מעליו?</td><td>ה-layer walk שבהמשך</td></tr>
<tr><td>שרתים</td><td>כל ה-Pods או אחד? node אחד? AZ אחד?</td><td><code>sum by (pod)</code> / <code>by (zone)</code> ב-PromQL</td></tr>
<tr><td>גרסאות</td><td>ה-canary רע וה-stable טוב?</td><td>פיצול מטריקות לפי label של <code>version</code></td></tr>
<tr><td>קלטים</td><td>tenant אחד, endpoint אחד, גודל payload אחד?</td><td>קיבוץ לוגים לפי שדה עם <code>jq</code></td></tr>
</table>
<p>ציר השכבות שווה מבט קרוב, כי בו תשתמש כשכל מה שיש לך הוא "השירות שבור". קוראים לזה <strong>layer walk</strong>: הולכים במסלול הבקשה מלמטה, פקודה אחת לכל שכבה, וחופרים בשכבה הראשונה שנכשלת.</p>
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
<p>קרא את שלב 4 בעיון. אם ה-<code>ttfb</code> (הזמן עד הבייט הראשון) הוא 2.3 s אבל ה-<code>tls</code> הוא 0.04 s, אז השם, החיבור וה-handshake היו מהירים, והזמן הולך בתוך האפליקציה או מתחתיה. שורה אחת של <code>curl</code> פסלה עכשיו שלוש שכבות.</p>
<blockquote>💡 מהשטח: "Pod אחד מתוך 30 רע" הוא הממצא הכי שווה בתקלה. זה אומר שהקוד בסדר (29 האחרים מריצים אותו) והבעיה מקומית: ה-node הזה, ה-AZ הזה, ה-cache החם של ה-Pod הזה, או חיבור תקוע שלו. משווים את הרע לטוב, שדה אחרי שדה.</blockquote>
<p>אלה כל החלקים: להסתכל, לשאול מה השתנה, לכתוב השערות שאפשר להפיל, ולחצות את המרחב. בוא נחזור ל-14:09 ונחבר אותם.</p>`
      }
    },
    {
      h: { en: "A worked example: checkout p99 from 180 ms to 2.4 s", he: "דוגמה מלאה: ה-p99 של checkout מ-180 ms ל-2.4 s" },
      body: {
        en: `<p><strong>14:09.</strong> The page says that the checkout SLO is burning at 14x. The error rate is flat, the latency isn't. We start with scope. Is it all regions? No, only <code>eu-west-1</code>. Is it all the Pods there? This query shows, for each Pod, the share of requests that finished within one second:</p>
<pre>sum by (pod) (rate(http_server_duration_seconds_bucket{route="/checkout",le="1"}[5m]))
  / sum by (pod) (rate(http_server_duration_seconds_count{route="/checkout"}[5m]))
# result: every Pod is slow, not just one  -&gt; not a node problem</pre>
<p>Every Pod is equally bad, so we can drop "one sick node" and move on.</p>
<p><strong>14:12.</strong> What changed? <code>kubectl rollout history</code> shows that the last checkout deploy was yesterday, and Argo CD shows nothing. But the payments team's channel says "payments-api v88 rolled out 14:03 in eu-west-1". That's a suspect, and it's in somebody else's repo.</p>
<p><strong>14:14.</strong> We do a layer walk from inside a checkout Pod toward payments. Look at which of the three numbers is large:</p>
<pre>$ kubectl debug -it checkout-6c8f-x2 --image=nicolaka/netshoot --target=app -- \\
    curl -s -o /dev/null -w 'tcp=%{time_connect} tls=%{time_appconnect} ttfb=%{time_starttransfer}\\n' \\
    https://payments-api.payments.svc.cluster.local/v1/health
tcp=0.001 tls=0.009 ttfb=2.210</pre>
<p>The network and TLS are fast, and payments takes 2.2 s to answer. So we write hypothesis H3: "payments v88 is slow". The prediction is that payments' own p99 jumped at 14:03, and that rolling back v88 fixes checkout within 5 minutes. We'll kill it if payments' p99 was flat.</p>
<p><strong>14:17.</strong> The payments dashboard shows p99 going from 90 ms to 2.1 s at 14:04. The hypothesis survived, and the payments team rolls back. At <strong>14:22</strong> checkout's p99 is back to 190 ms. Everything is in the channel with timestamps, and the root cause (a missing index for a new query in v88) is found the next morning, calmly.</p>
<blockquote>💡 Real world: notice what didn't happen. Nobody restarted checkout, nobody scaled it to 60 replicas (which would have <em>added</em> load on the slow payments service), and nobody spent an hour reading checkout's code. The three theories from the beginning were never needed: scope, "what changed", one layer walk and one falsifiable prediction took 13 minutes.</blockquote>
<p>If you remember one thing, let it be the order: look before you touch, and make every step rule something out. Next, see <a href="#/lesson/mind-debugging-toolbox">the debugging toolbox</a> for the tool that answers each question, and <a href="#/lesson/rel-incident-management">incident management</a> for running this with a whole team.</p>`,
        he: `<p><strong>14:09.</strong> ה-page אומר שה-SLO של checkout נשרף בקצב של 14x. שיעור השגיאות לא זז, ה-latency כן. מתחילים בתיחום. זה בכל ה-regions? לא, רק ב-<code>eu-west-1</code>. זה בכל ה-Pods שם? השאילתה הזאת מראה, לכל Pod, איזה חלק מהבקשות הסתיים תוך שנייה:</p>
<pre>sum by (pod) (rate(http_server_duration_seconds_bucket{route="/checkout",le="1"}[5m]))
  / sum by (pod) (rate(http_server_duration_seconds_count{route="/checkout"}[5m]))
# result: every Pod is slow, not just one  -&gt; not a node problem</pre>
<p>כל ה-Pods גרועים באותה מידה, ולכן אפשר לוותר על "node אחד חולה" ולהמשיך.</p>
<p><strong>14:12.</strong> מה השתנה? <code>kubectl rollout history</code> מראה שה-deploy האחרון של checkout היה אתמול, וב-Argo CD אין כלום. אבל בערוץ של צוות התשלומים כתוב "payments-api v88 rolled out 14:03 in eu-west-1". זה חשוד, והוא נמצא ב-repo של מישהו אחר.</p>
<p><strong>14:14.</strong> עושים layer walk מתוך Pod של checkout לכיוון payments. הסתכל איזה משלושת המספרים גדול:</p>
<pre>$ kubectl debug -it checkout-6c8f-x2 --image=nicolaka/netshoot --target=app -- \\
    curl -s -o /dev/null -w 'tcp=%{time_connect} tls=%{time_appconnect} ttfb=%{time_starttransfer}\\n' \\
    https://payments-api.payments.svc.cluster.local/v1/health
tcp=0.001 tls=0.009 ttfb=2.210</pre>
<p>הרשת וה-TLS מהירים, ול-payments לוקח 2.2 s לענות. אז כותבים את השערה H3: "גרסה v88 של payments איטית". הניבוי הוא שה-p99 של payments עצמו קפץ ב-14:03, וש-rollback של v88 יתקן את checkout תוך 5 דקות. נפיל אותה אם ה-p99 של payments היה שטוח.</p>
<p><strong>14:17.</strong> בדשבורד של payments רואים שה-p99 עלה מ-90 ms ל-2.1 s ב-14:04. ההשערה שרדה, וצוות התשלומים עושה rollback. ב-<strong>14:22</strong> ה-p99 של checkout חזר ל-190 ms. הכול כתוב בערוץ עם שעות, וה-root cause (index חסר ל-query חדש ב-v88) נמצא למחרת בבוקר, בנחת.</p>
<blockquote>💡 מהשטח: שים לב מה לא קרה. אף אחד לא עשה restart ל-checkout, אף אחד לא הגדיל אותו ל-60 replicas (מה שהיה <em>מוסיף</em> עומס על payments האיטי), ואף אחד לא בילה שעה בקריאת הקוד של checkout. שלוש התיאוריות מההתחלה בכלל לא נדרשו: תיחום, "מה השתנה", layer walk אחד וניבוי אחד שאפשר להפריך לקחו 13 דקות.</blockquote>
<p>אם תזכור דבר אחד, שיהיה זה הסדר: מסתכלים לפני שנוגעים, ודואגים שכל צעד יפסול משהו. משם המשך אל <a href="#/lesson/mind-debugging-toolbox">ארגז הכלים לדיבאג</a>, שמראה איזה כלי עונה על כל שאלה, ואל <a href="#/lesson/rel-incident-management">ניהול תקלות</a>, כדי לעשות את זה עם צוות שלם.</p>`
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
  intro: {
    en: `<p>A teammate asks for help: "the API sometimes times out". Their terminal is full. They ran <code>ping</code>, they restarted a Pod, and they have a 2 GB packet capture that nobody has opened. They know plenty of tools. What's missing is the question each of those tools was supposed to answer.</p>
<p>In this lesson we'll go layer by layer, from names and sockets through packets and processes to Pods and logs. For each layer we'll see which tool answers which question, what its output looks like, and what it costs to run in production. By the end you'll be able to turn "it sometimes times out" into a short list of questions, and pick the cheapest tool for each one.</p>`,
    he: `<p>חבר לצוות מבקש עזרה: "ה-API לפעמים נופל ב-timeout". הטרמינל שלו מלא. הוא הריץ <code>ping</code>, עשה restart ל-Pod, ויש לו הקלטת פקטות של 2 GB שאף אחד לא פתח. הוא מכיר הרבה כלים. מה שחסר הוא השאלה שכל אחד מהם היה אמור לענות עליה.</p>
<p>בשיעור הזה נלך שכבה אחרי שכבה: משמות ו-sockets, דרך פקטות ותהליכים, ועד Pods ולוגים. בכל שכבה נראה איזה כלי עונה על איזו שאלה, איך נראה הפלט שלו, וכמה עולה להריץ אותו בפרודקשן. בסוף תוכל להפוך "לפעמים יש timeout" לרשימה קצרה של שאלות, ולבחור לכל אחת את הכלי הזול ביותר.</p>`
  },
  analogy: {
    en: "A mechanic's toolbox isn't impressive because it's big; it's useful because each tool answers one question fast. The tire gauge answers 'pressure?', the multimeter answers 'is current reaching the starter?', the stethoscope answers 'is that knock in the engine or the gearbox?'. A junior grabs the biggest wrench for everything. An expert asks the question first, then reaches for the one tool that answers it.",
    he: "ארגז כלים של מכונאי לא מרשים בגלל שהוא גדול; הוא שימושי כי כל כלי עונה מהר על שאלה אחת. מד הלחץ עונה על 'כמה לחץ באוויר?', המולטימטר על 'הזרם מגיע למתנע?', הסטטוסקופ על 'הדפיקה הזו מהמנוע או מתיבת ההילוכים?'. ג'וניור תופס את המפתח הכי גדול לכל דבר. מומחה שואל קודם את השאלה, ואז שולף את הכלי האחד שעונה עליה."
  },
  sections: [
    {
      h: { en: "Which tool answers which question", he: "איזה כלי עונה על איזו שאלה" },
      body: {
        en: `<p>Start from the question, not from the tool. This is the map most senior SREs carry in their head. Read only the left column first, and try to guess the tool before you look at the right one:</p>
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
<p>You don't need to memorize the flags. What matters is that every question has a layer, and that a tool from another layer can't answer it. Two rules make the table work in practice.</p>
<p>First, <strong>run the tool from where the problem is</strong>. <code>dig</code> on your laptop tells you nothing about what a Pod resolves, because the laptop asks a different DNS server. Second, <strong>start with the cheap, read-only tool</strong>: <code>ss</code> before <code>tcpdump</code>, <code>perf</code> before <code>strace</code>, and metrics before you attach anything to a production process.</p>
<p>Let's open the top half of the table, the part between two machines.</p>`,
        he: `<p>מתחילים מהשאלה, לא מהכלי. זו המפה שרוב ה-SRE-ים הבכירים מחזיקים בראש. קרא קודם רק את העמודה של השאלות, ונסה לנחש את הכלי לפני שאתה מסתכל עליו:</p>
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
<p>אין צורך לזכור את ה-flags. מה שחשוב הוא שלכל שאלה יש שכבה, וכלי משכבה אחרת לא יכול לענות עליה. שני כללים גורמים לטבלה לעבוד בפועל.</p>
<p>ראשון, <strong>מריצים את הכלי מהמקום שבו הבעיה נמצאת</strong>. <code>dig</code> מהלפטופ לא אומר כלום על מה ש-Pod מפענח, כי הלפטופ שואל שרת DNS אחר. שני, <strong>מתחילים מהכלי הזול שרק קורא</strong>: <code>ss</code> לפני <code>tcpdump</code>, <code>perf</code> לפני <code>strace</code>, ומטריקות לפני שמחברים משהו לתהליך בפרודקשן.</p>
<p>בוא נפתח את החצי העליון של הטבלה, החלק שבין שתי מכונות.</p>`
      }
    },
    {
      h: { en: "Network and HTTP: dig, ss, curl, openssl", he: "רשת ו-HTTP: dig, ss, curl, openssl" },
      body: {
        en: `<p>For anything that speaks HTTP, begin with <code>curl</code>. Three of its flags do most of the work: one shows the conversation, one lets you choose the server, and one measures the time. The last line of the sample is the output of <code>-w</code>:</p>
<pre># -v: see the resolved IP, TLS version, cert subject, request and response headers
curl -v https://api.shop.com/health

# --resolve: send the request to a specific IP while keeping the Host header and SNI correct
# (test one backend behind the LB, or the new cluster before you switch DNS)
curl --resolve api.shop.com:443:10.0.4.17 https://api.shop.com/health

# -w: a timing breakdown (all values are cumulative seconds from the start)
curl -s -o /dev/null -w 'dns=%{time_namelookup} tcp=%{time_connect} tls=%{time_appconnect} ttfb=%{time_starttransfer} total=%{time_total} code=%{http_code} ip=%{remote_ip}\\n' https://api.shop.com/
dns=0.012 tcp=0.031 tls=0.074 ttfb=0.412 total=0.415 code=200 ip=203.0.113.20</pre>
<p>The numbers are cumulative, so you read the gaps between them. Here TLS was done after 0.074 s and the first byte came at 0.412 s, so about a third of a second passed inside the server. <code>--resolve</code> is the flag people forget: it lets you test one backend, or a new cluster, exactly as a real client would, before DNS points there.</p>
<p>When the question is about the name itself, use <code>dig</code>. <code>dig +short api.shop.com</code> gives only the answer, <code>dig @10.96.0.10 payments.payments.svc.cluster.local</code> asks CoreDNS directly, and <code>dig +trace</code> walks from the root and finds which server lies. Look at the TTL in the answer section too: it tells you how long the old record will keep being served after a change.</p>
<p>When the name is right and the connection is the problem, look at the sockets. <code>ss</code> is the modern <code>netstat</code>:</p>
<pre>ss -tlnp                 # who listens on which port (is the app bound to 127.0.0.1 instead of 0.0.0.0?)
ss -s                    # summary: thousands of TIME-WAIT or CLOSE-WAIT is a story by itself
ss -tni dst 10.0.7.12    # per-connection rtt, cwnd and retrans counters to one peer</pre>
<p>The states tell a story. A pile of <code>CLOSE-WAIT</code> means that <em>your</em> app isn't closing connections the peer already closed, which is a leak. Lots of <code>SYN-SENT</code> means that the other side isn't answering, because of a firewall or a dead backend.</p>
<p>The last thing that can go wrong before HTTP starts is the certificate. <code>openssl s_client</code> shows exactly what the server presents. Check three things in the output: the names at the bottom, the issuer and the expiry date.</p>
<pre>openssl s_client -connect api.shop.com:443 -servername api.shop.com &lt;/dev/null 2&gt;/dev/null \\
  | openssl x509 -noout -subject -issuer -enddate -ext subjectAltName
subject=CN=api.shop.com
issuer=C=US, O=Let's Encrypt, CN=YR1
notAfter=Feb 14 09:12:03 2027 GMT
X509v3 Subject Alternative Name:
    DNS:api.shop.com, DNS:www.shop.com</pre>
<p>This certificate covers both <code>api.shop.com</code> and <code>www.shop.com</code>, so a client that uses any other name will reject it.</p>
<blockquote>⚠️ Production tip: always pass <code>-servername</code>. Without SNI many load balancers serve a default certificate, and you'll "prove" the cert is wrong when it isn't.</blockquote>
<p>These tools tell you that something is slow or closed between two machines. Sometimes you have to see who closed it, or what the process was doing at that moment.</p>`,
        he: `<p>לכל מה שמדבר HTTP, התחל מ-<code>curl</code>. שלושה flags שלו עושים את רוב העבודה: אחד מראה את השיחה, אחד מאפשר לבחור את השרת, ואחד מודד את הזמן. השורה האחרונה בדוגמה היא הפלט של <code>-w</code>:</p>
<pre># -v: see the resolved IP, TLS version, cert subject, request and response headers
curl -v https://api.shop.com/health

# --resolve: send the request to a specific IP while keeping the Host header and SNI correct
# (test one backend behind the LB, or the new cluster before you switch DNS)
curl --resolve api.shop.com:443:10.0.4.17 https://api.shop.com/health

# -w: a timing breakdown (all values are cumulative seconds from the start)
curl -s -o /dev/null -w 'dns=%{time_namelookup} tcp=%{time_connect} tls=%{time_appconnect} ttfb=%{time_starttransfer} total=%{time_total} code=%{http_code} ip=%{remote_ip}\\n' https://api.shop.com/
dns=0.012 tcp=0.031 tls=0.074 ttfb=0.412 total=0.415 code=200 ip=203.0.113.20</pre>
<p>המספרים מצטברים, ולכן קוראים את הפערים ביניהם. כאן ה-TLS הסתיים אחרי 0.074 s והבייט הראשון הגיע ב-0.412 s, כלומר בערך שליש שנייה עבר בתוך השרת. <code>--resolve</code> הוא ה-flag ששוכחים: הוא מאפשר לבדוק backend אחד, או cluster חדש, בדיוק כמו לקוח אמיתי, עוד לפני שה-DNS מצביע לשם.</p>
<p>כשהשאלה היא על השם עצמו, משתמשים ב-<code>dig</code>. <code>dig +short api.shop.com</code> נותן רק את התשובה, <code>dig @10.96.0.10 payments.payments.svc.cluster.local</code> שואל את CoreDNS ישירות, ו-<code>dig +trace</code> הולך מה-root ומוצא איזה שרת משקר. הסתכל גם על ה-TTL בתשובה: הוא אומר כמה זמן הרשומה הישנה תמשיך להיות מוגשת אחרי שינוי.</p>
<p>כשהשם נכון והבעיה היא בחיבור, מסתכלים על ה-sockets. <code>ss</code> הוא ה-<code>netstat</code> המודרני:</p>
<pre>ss -tlnp                 # who listens on which port (is the app bound to 127.0.0.1 instead of 0.0.0.0?)
ss -s                    # summary: thousands of TIME-WAIT or CLOSE-WAIT is a story by itself
ss -tni dst 10.0.7.12    # per-connection rtt, cwnd and retrans counters to one peer</pre>
<p>המצבים מספרים סיפור. ערימה של <code>CLOSE-WAIT</code> אומרת שהאפליקציה <em>שלך</em> לא סוגרת חיבורים שהצד השני כבר סגר, וזאת דליפה. הרבה <code>SYN-SENT</code> אומר שהצד השני לא עונה, בגלל firewall או backend מת.</p>
<p>הדבר האחרון שיכול להשתבש לפני שה-HTTP מתחיל הוא התעודה. <code>openssl s_client</code> מראה בדיוק מה השרת מציג. בדוק בפלט שלושה דברים: את השמות שבתחתית, את המנפיק ואת תאריך התפוגה.</p>
<pre>openssl s_client -connect api.shop.com:443 -servername api.shop.com &lt;/dev/null 2&gt;/dev/null \\
  | openssl x509 -noout -subject -issuer -enddate -ext subjectAltName
subject=CN=api.shop.com
issuer=C=US, O=Let's Encrypt, CN=YR1
notAfter=Feb 14 09:12:03 2027 GMT
X509v3 Subject Alternative Name:
    DNS:api.shop.com, DNS:www.shop.com</pre>
<p>התעודה הזאת מכסה גם את <code>api.shop.com</code> וגם את <code>www.shop.com</code>, ולכן לקוח שמשתמש בכל שם אחר ידחה אותה.</p>
<blockquote>⚠️ טיפ לפרודקשן: תמיד תעביר <code>-servername</code>. בלי SNI הרבה load balancers מגישים תעודת ברירת מחדל, ואתה "תוכיח" שהתעודה שגויה כשהיא בכלל לא.</blockquote>
<p>הכלים האלה אומרים שמשהו איטי או נסגר בין שתי מכונות. לפעמים צריך לראות מי סגר, או מה התהליך עשה באותו רגע.</p>`
      }
    },
    {
      h: { en: "On the wire and inside the process: tcpdump, strace, lsof, perf", he: "על החוט ובתוך התהליך: tcpdump, strace, lsof, perf" },
      body: {
        en: `<p>When logs and metrics disagree, <strong>packets don't lie</strong>. They do pile up quickly, though, which is how our teammate got a 2 GB file. So capture narrowly, into a file and with a limit, and filter again when you read:</p>
<pre>tcpdump -i any -nn -s 0 -c 2000 -w /tmp/pg.pcap 'host 10.0.7.12 and port 5432'
tcpdump -nn -r /tmp/pg.pcap 'tcp[tcpflags] &amp; (tcp-rst) != 0'   # who sends the resets?</pre>
<p>The first command stops after 2,000 packets of one conversation. The second shows only the resets, and the source address on each line tells you who sent them. A classic finding is a <code>RST</code> from an LB that drops idle connections after 350 s, while your pool keeps them for 10 minutes. Two others are SYNs with no SYN-ACK (a security group), and a fast 3-way handshake followed by 2 s until the first response byte, which is server think-time and not network.</p>
<p>That last case sends you <strong>inside the process</strong>, with the question "what is it waiting on?". These are the usual ways to ask, from system calls to CPU:</p>
<pre>strace -f -tt -T -p 4123 -e trace=network,read,write -o /tmp/st.txt   # each syscall with its duration
strace -c -f -p 4123            # Ctrl-C after 10 s: a table of which syscalls ate the time
lsof -p 4123 | wc -l            # file descriptor count: climbing forever = fd leak
lsof -iTCP:8080 -sTCP:LISTEN    # who holds port 8080
cat /proc/4123/status | grep -E 'Threads|VmRSS'
perf top -p 4123                # live: which functions burn CPU (sampling, low overhead)</pre>
<p>What do the answers look like? In <code>strace</code> you may see a <code>connect()</code> to one IP that takes 3.0 s, which is a SYN retry: something dropped the first SYN. You may see every request do a <code>stat()</code> on 400 files, because a template cache is misconfigured. And if <code>futex</code> waits dominate <code>strace -c</code>, threads are fighting over a lock, and it's time for the profiler.</p>
<blockquote>⚠️ Production tip: <code>strace</code> uses ptrace and can slow a busy process 10x or more, enough to trigger its own timeouts. On a hot production service prefer <code>perf</code>, eBPF tools (<code>bpftrace</code>, <code>opensnoop</code>, <code>tcpretrans</code>) or the language profiler, and limit strace to seconds with <code>-e</code> filters.</blockquote>
<p>All of this assumes that the tools exist where the process runs. In a modern container they usually don't.</p>`,
        he: `<p>כשהלוגים והמטריקות לא מסכימים, <strong>הפקטות לא משקרות</strong>. הן כן נערמות מהר, וככה החבר שלנו הגיע לקובץ של 2 GB. לכן מקליטים בצמצום, לקובץ ועם מגבלה, ומסננים שוב בזמן הקריאה:</p>
<pre>tcpdump -i any -nn -s 0 -c 2000 -w /tmp/pg.pcap 'host 10.0.7.12 and port 5432'
tcpdump -nn -r /tmp/pg.pcap 'tcp[tcpflags] &amp; (tcp-rst) != 0'   # who sends the resets?</pre>
<p>הפקודה הראשונה נעצרת אחרי 2,000 פקטות של שיחה אחת. השנייה מראה רק את ה-resets, וכתובת המקור בכל שורה אומרת מי שלח אותם. ממצא קלאסי הוא <code>RST</code> מ-LB שמפיל חיבורים שקטים אחרי 350 שניות, בזמן שה-pool שלך מחזיק אותם 10 דקות. שניים נוספים הם SYN-ים בלי SYN-ACK (בגלל security group), ו-handshake מהיר שאחריו עוברות 2 שניות עד הבייט הראשון של התגובה, וזה זמן חשיבה של השרת ולא רשת.</p>
<p>המקרה האחרון שולח אותך אל <strong>תוך התהליך</strong>, עם השאלה "על מה הוא מחכה?". אלה הדרכים הרגילות לשאול, מקריאות מערכת ועד CPU:</p>
<pre>strace -f -tt -T -p 4123 -e trace=network,read,write -o /tmp/st.txt   # each syscall with its duration
strace -c -f -p 4123            # Ctrl-C after 10 s: a table of which syscalls ate the time
lsof -p 4123 | wc -l            # file descriptor count: climbing forever = fd leak
lsof -iTCP:8080 -sTCP:LISTEN    # who holds port 8080
cat /proc/4123/status | grep -E 'Threads|VmRSS'
perf top -p 4123                # live: which functions burn CPU (sampling, low overhead)</pre>
<p>איך נראות התשובות? ב-<code>strace</code> אפשר לראות <code>connect()</code> ל-IP אחד שלוקח 3.0 שניות, וזה ניסיון חוזר של SYN: משהו זרק את הראשון. אפשר לראות שכל בקשה עושה <code>stat()</code> על 400 קבצים, כי ה-cache של ה-templates מוגדר לא נכון. ואם המתנות <code>futex</code> שולטות ב-<code>strace -c</code>, ה-threads נלחמים על lock, וזה הזמן לעבור ל-profiler.</p>
<blockquote>⚠️ טיפ לפרודקשן: <code>strace</code> עובד עם ptrace ויכול להאט תהליך עמוס פי 10 ויותר, מספיק כדי להפעיל לו timeouts משלו. על שירות חם בפרודקשן עדיף <code>perf</code>, כלי eBPF (<code>bpftrace</code>, <code>opensnoop</code>, <code>tcpretrans</code>) או ה-profiler של השפה, ואם כבר strace, אז לשניות ספורות עם פילטרים של <code>-e</code>.</blockquote>
<p>כל זה מניח שהכלים קיימים במקום שבו התהליך רץ. בקונטיינר מודרני הם בדרך כלל לא שם.</p>`
      }
    },
    {
      h: { en: "Kubernetes: kubectl debug, ephemeral containers and node shells", he: "Kubernetes: kubectl debug, ephemeral containers ו-shell על ה-node" },
      body: {
        en: `<p>Many modern images are distroless: no shell, no curl, no dig. That's good for security and annoying at 3 AM. Experts don't rebuild the image to debug. They <strong>attach a toolbox next to the process</strong>, with <code>kubectl debug</code>. It has three forms, for a running Pod, for a Pod that crashes too fast, and for the node itself:</p>
<pre># Ephemeral container in the running Pod, sharing the app container's process namespace
kubectl debug -it checkout-6c8f-x2 --image=nicolaka/netshoot --target=app -- bash
  # now: ps aux shows the app's processes; ss, dig, curl, tcpdump see the Pod's network
  # the app's filesystem is reachable at /proc/1/root/ (when targeting the app container)

# A copy of the Pod with a different command, for containers that crash too fast
kubectl debug checkout-6c8f-x2 -it --copy-to=checkout-dbg --container=app -- sh

# A shell on the node itself (host filesystem mounted at /host)
kubectl debug node/ip-10-0-3-41.eu-west-1.compute.internal -it --image=busybox:1.36
  chroot /host            # now you're effectively on the node: journalctl -u kubelet, crictl ps</pre>
<p>The first form adds an <strong>ephemeral container</strong>, a temporary container inside a Pod that is already running. It shares the Pod's network, and because of <code>--target</code> it also sees the app's processes. From there you can use everything we've seen so far, and the answers will be the ones the app gets.</p>
<p>Ephemeral containers live as long as the Pod and can't be removed, so use them for debugging and not for adding sidecars. They also don't bypass any policy. If your PodSecurity level is <code>restricted</code>, a debug container that asks for <code>NET_ADMIN</code> (for tcpdump) may be rejected. <code>kubectl debug</code> has <code>--profile=netadmin</code> and <code>sysadmin</code> for requesting exactly these permissions, where the policy allows them.</p>
<p>If you're already on the node, there is another way. <code>nsenter</code> enters only the Pod's network namespace, while you keep the node's own tools:</p>
<pre>PID=$(crictl inspect --output go-template --template '{{.info.pid}}' CONTAINER_ID)
nsenter -t "$PID" -n tcpdump -i eth0 -nn port 5432</pre>
<p>Here <code>tcpdump</code> comes from the node, and it captures on the Pod's <code>eth0</code>. Nothing was added to the Pod.</p>
<blockquote>💡 Real world: teams that pre-approve a debug image (netshoot or an internal one) and a <code>kubectl debug</code> RBAC role for on-call cut minutes from every incident. Doing it at 3 AM while the security team is asleep is the wrong time to discover the policy blocks it.</blockquote>
<p>We can now look at any process anywhere. But with thousands of requests per second, which one should we look at?</p>`,
        he: `<p>הרבה images מודרניים הם distroless: אין shell, אין curl, אין dig. זה טוב לאבטחה ומעצבן ב-3 בלילה. מומחים לא בונים image מחדש כדי לדבג. הם <strong>מצמידים ארגז כלים ליד התהליך</strong>, עם <code>kubectl debug</code>. יש לו שלוש צורות: ל-Pod שרץ, ל-Pod שקורס מהר מדי, ול-node עצמו:</p>
<pre># Ephemeral container in the running Pod, sharing the app container's process namespace
kubectl debug -it checkout-6c8f-x2 --image=nicolaka/netshoot --target=app -- bash
  # now: ps aux shows the app's processes; ss, dig, curl, tcpdump see the Pod's network
  # the app's filesystem is reachable at /proc/1/root/ (when targeting the app container)

# A copy of the Pod with a different command, for containers that crash too fast
kubectl debug checkout-6c8f-x2 -it --copy-to=checkout-dbg --container=app -- sh

# A shell on the node itself (host filesystem mounted at /host)
kubectl debug node/ip-10-0-3-41.eu-west-1.compute.internal -it --image=busybox:1.36
  chroot /host            # now you're effectively on the node: journalctl -u kubelet, crictl ps</pre>
<p>הצורה הראשונה מוסיפה <strong>ephemeral container</strong>, קונטיינר זמני בתוך Pod שכבר רץ. הוא חולק את הרשת של ה-Pod, ובזכות <code>--target</code> הוא רואה גם את התהליכים של האפליקציה. משם אפשר להשתמש בכל מה שראינו עד עכשיו, והתשובות יהיו אלה שהאפליקציה מקבלת.</p>
<p>Ephemeral containers חיים כל עוד ה-Pod חי ואי אפשר להסיר אותם, אז השתמש בהם לדיבאג ולא להוספת sidecars. הם גם לא עוקפים שום policy. אם רמת ה-PodSecurity שלך היא <code>restricted</code>, קונטיינר דיבאג שמבקש <code>NET_ADMIN</code> (בשביל tcpdump) עלול להידחות. ל-<code>kubectl debug</code> יש <code>--profile=netadmin</code> וגם <code>sysadmin</code>, כדי לבקש בדיוק את ההרשאות האלה במקום שה-policy מתיר אותן.</p>
<p>אם אתה כבר על ה-node, יש דרך נוספת. <code>nsenter</code> נכנס רק ל-network namespace של ה-Pod, ואתה נשאר עם הכלים של ה-node:</p>
<pre>PID=$(crictl inspect --output go-template --template '{{.info.pid}}' CONTAINER_ID)
nsenter -t "$PID" -n tcpdump -i eth0 -nn port 5432</pre>
<p>כאן <code>tcpdump</code> מגיע מה-node, והוא מקליט על ה-<code>eth0</code> של ה-Pod. שום דבר לא נוסף ל-Pod.</p>
<blockquote>💡 מהשטח: צוותים שמאשרים מראש image לדיבאג (netshoot או פנימי) ותפקיד RBAC של <code>kubectl debug</code> ל-on-call חוסכים דקות בכל תקלה. ב-3 בלילה, כשצוות האבטחה ישן, זה הזמן הלא נכון לגלות שה-policy חוסם את זה.</blockquote>
<p>עכשיו אפשר להסתכל על כל תהליך בכל מקום. אבל כשיש אלפי בקשות בשנייה, על איזו מהן כדאי להסתכל?</p>`
      }
    },
    {
      h: { en: "Logs as data, traces as a map", he: "לוגים כנתונים, traces כמפה" },
      body: {
        en: `<p>The logs know, if you ask them properly. Experts don't scroll logs; they <strong>query them</strong>. When the app writes structured JSON logs, <code>jq</code> turns <code>kubectl logs</code> into a tiny database. The three queries below filter, group and sort:</p>
<pre># only 5xx, only the fields that matter
kubectl logs deploy/checkout --since=15m | jq -c 'select(.status &gt;= 500) | {ts, route, status, dur_ms, trace_id}'

# group: which routes fail most?
kubectl logs deploy/checkout --since=15m \\
  | jq -s 'map(select(.status &gt;= 500)) | group_by(.route) | map({route: .[0].route, n: length}) | sort_by(-.n)'

# slowest 5 requests with their trace ids
kubectl logs deploy/checkout --since=15m | jq -s 'sort_by(-.dur_ms) | .[:5] | .[] | {route, dur_ms, trace_id}'</pre>
<p>In less than a minute you know which route fails most, and you hold the ids of the five slowest requests. One trap: <code>kubectl logs deploy/X</code> reads <em>one</em> Pod. For all of them use a label selector (<code>-l app=checkout --prefix</code>) or, better, your log backend.</p>
<p>Now take one of those ids. A <strong>trace</strong> answers "where in the chain?": open the <code>trace_id</code> of a slow request, and the waterfall shows checkout with 2.3 s, of which payments took 2.2 s, of which one SQL span took 2.1 s. That's three layers of bisection in one click.</p>
<p>It works only if the system was prepared for it. Three habits make it possible:</p>
<ul>
<li>Every log line carries a <code>trace_id</code>, and every error response returns it in a header, so support can paste it to you.</li>
<li>Latency histograms have <strong>exemplars</strong>: you click the p99 spike on the graph and land on an actual slow trace.</li>
<li>You keep all the errors and slow requests (tail sampling), not just a random 1%.</li>
</ul>
<blockquote>💡 Real world: the fastest path in most incidents is metrics (is something wrong, since when, where?) then traces (which hop?) then logs (what exactly did that hop say?). Starting from logs is reading a book from a random page.</blockquote>
<p>Back to "the API sometimes times out". You can now split it: which requests (logs), at which hop (traces), is it the connection or the server (<code>curl -w</code>), and what is that process waiting on (<code>ss</code>, <code>strace</code>, <code>perf</code>). The 2 GB capture can probably be deleted. If you haven't read it yet, <a href="#/lesson/mind-debugging-method">the debugging method</a> explains in which order to ask, and <a href="#/lesson/linux-perf-tracing">perf and tracing on Linux</a> goes deeper into the process.</p>`,
        he: `<p>הלוגים יודעים, אם שואלים אותם נכון. מומחים לא גוללים לוגים; הם <strong>מתשאלים אותם</strong>. כשהאפליקציה כותבת לוגים מובנים ב-JSON, הכלי <code>jq</code> הופך את <code>kubectl logs</code> למסד נתונים קטן. שלוש השאילתות הבאות מסננות, מקבצות וממיינות:</p>
<pre># only 5xx, only the fields that matter
kubectl logs deploy/checkout --since=15m | jq -c 'select(.status &gt;= 500) | {ts, route, status, dur_ms, trace_id}'

# group: which routes fail most?
kubectl logs deploy/checkout --since=15m \\
  | jq -s 'map(select(.status &gt;= 500)) | group_by(.route) | map({route: .[0].route, n: length}) | sort_by(-.n)'

# slowest 5 requests with their trace ids
kubectl logs deploy/checkout --since=15m | jq -s 'sort_by(-.dur_ms) | .[:5] | .[] | {route, dur_ms, trace_id}'</pre>
<p>בפחות מדקה אתה יודע איזה route נכשל הכי הרבה, ומחזיק את המזהים של חמש הבקשות האיטיות ביותר. מלכודת אחת: <code>kubectl logs deploy/X</code> קורא מ-Pod <em>אחד</em>. בשביל כולם משתמשים ב-label selector (<code>-l app=checkout --prefix</code>) או, עדיף, במערכת הלוגים שלך.</p>
<p>עכשיו קח אחד מהמזהים האלה. <strong>Trace</strong> עונה על השאלה "איפה בשרשרת?": פותחים את ה-<code>trace_id</code> של בקשה איטית, וה-waterfall מראה checkout עם 2.3 s, מתוכם payments עם 2.2 s, מתוכם span אחד של SQL עם 2.1 s. שלוש שכבות של חיפוש בינארי בקליק אחד.</p>
<p>זה עובד רק אם המערכת הוכנה לזה. שלושה הרגלים מאפשרים את זה:</p>
<ul>
<li>כל שורת לוג נושאת <code>trace_id</code>, וכל תגובת שגיאה מחזירה אותו ב-header, כדי שהתמיכה תוכל להדביק לך אותו.</li>
<li>להיסטוגרמות של latency יש <strong>exemplars</strong>: לוחצים על ה-spike של ה-p99 בגרף ונוחתים על trace איטי אמיתי.</li>
<li>שומרים את כל השגיאות והבקשות האיטיות (tail sampling), לא רק 1% אקראי.</li>
</ul>
<blockquote>💡 מהשטח: המסלול הכי מהיר ברוב התקלות הוא מטריקות (יש בעיה? ממתי? איפה?), אחר כך traces (איזה hop?), ורק אז לוגים (מה בדיוק ה-hop הזה אמר?). להתחיל מהלוגים זה כמו לקרוא ספר מעמוד אקראי.</blockquote>
<p>נחזור ל"ה-API לפעמים נופל ב-timeout". עכשיו אפשר לפרק את זה: אילו בקשות (לוגים), באיזה hop (traces), האם זה החיבור או השרת (<code>curl -w</code>), ועל מה התהליך ההוא מחכה (<code>ss</code>, <code>strace</code> או <code>perf</code>). את ההקלטה של 2 GB כנראה אפשר למחוק. אם עוד לא קראת, השיעור על <a href="#/lesson/mind-debugging-method">שיטת הדיבאג</a> מסביר באיזה סדר לשאול, והשיעור על <a href="#/lesson/linux-perf-tracing">perf ו-tracing ב-Linux</a> נכנס עמוק יותר לתוך התהליך.</p>`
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
  intro: {
    en: `<p>On Monday the on-call engineer hands over the pager with a sigh: 25 pages last week, and nobody can remember one that mattered. On Tuesday customers write that checkout has been failing for an hour. The dashboards have 60 panels, CPU is fine, and no alert fired.</p>
<p>A team can have both problems at once, too many alerts and not enough. Adding another tool won't fix either of them. In this lesson we'll build monitoring for one checkout service from scratch: what to measure first, what deserves to wake somebody, how to calculate the threshold, how to arrange the dashboard, and how to keep it all from growing wild. At the end you'll have a starter set of alerts that you can copy.</p>`,
    he: `<p>ביום שני איש ה-on-call מעביר את ה-pager באנחה: 25 pages בשבוע שעבר, ואף אחד לא זוכר אחד מהם שהיה חשוב. ביום שלישי לקוחות כותבים שה-checkout נכשל כבר שעה. בדשבורדים יש 60 פאנלים, ה-CPU תקין, ושום alert לא קפץ.</p>
<p>לצוות יכולות להיות שתי הבעיות ביחד, יותר מדי alerts ופחות מדי. עוד כלי לא יפתור אף אחת מהן. בשיעור הזה נבנה מאפס monitoring לשירות checkout אחד: מה למדוד קודם, על מה מגיע להעיר מישהו, איך מחשבים את הסף, איך מסדרים את הדשבורד, ואיך שומרים שכל זה לא יצא משליטה. בסוף יהיה לך סט alerts התחלתי שאפשר להעתיק.</p>`
  },
  analogy: {
    en: "A hospital ward. The heart monitor beeps for the nurse only when the patient is actually in danger (symptom: heart rate, oxygen), not every time a lab value drifts a little (cause), which goes to the doctor's morning review instead. The chart at the foot of the bed reads top-down: how is the patient, which organ, what changed since yesterday. And nobody attaches 4,000 sensors to one patient: more wires don't make a better diagnosis, they make a nurse who ignores the beeping.",
    he: "מחלקה בבית חולים. המוניטור מצפצף לאחות רק כשהמטופל באמת בסכנה (סימפטום: דופק, חמצן), לא בכל פעם שערך מעבדה זז קצת (סיבה), שהולך לסקירת הבוקר של הרופא. הדף בקצה המיטה נקרא מלמעלה למטה: איך המטופל, איזה איבר, מה השתנה מאתמול. ואף אחד לא מחבר 4,000 חיישנים למטופל אחד: יותר חוטים לא נותנים אבחנה טובה יותר, הם נותנים אחות שמתעלמת מהצפצופים."
  },
  sections: [
    {
      h: { en: "What to measure first, in order", he: "מה למדוד קודם, ובאיזה סדר" },
      body: {
        en: `<p>You have a new service, zero monitoring and one afternoon. Experts don't start by installing every exporter. They measure <strong>from the user inward</strong>, because only the outer layer tells you whether anyone is hurting. The order is important, so stop wherever the afternoon ends:</p>
<ol>
<li><strong>The edge (golden signals per user journey).</strong> At the load balancer or ingress, measure the request rate, the error rate (5xx and, for APIs, the 4xx that mean you broke clients), latency as p50/p95/p99 from a histogram, and saturation. If you only get one thing done today, make it this, because it's what users feel.</li>
<li><strong>Each service (RED).</strong> Rate, Errors and Duration per route. Use the <em>route template</em> (<code>/orders/{id}</code>) as a label, never the raw path; we'll see why at the end.</li>
<li><strong>Each resource (USE).</strong> Utilization, Saturation and Errors for CPU (with throttling), memory (working set vs limit), disk (space and time-to-full), connection pools, thread pools and queues.</li>
<li><strong>Leading indicators of saturation.</strong> These warn you before users feel it: how many requests are <em>waiting</em> for the pool, queue depth and consumer lag, hours until the disk is full, days until the cert expires, and quota headroom.</li>
<li><strong>Dependencies.</strong> Every outbound call gets the same RED. With latency and errors per downstream, "is it us or them?" takes one glance.</li>
</ol>
<p>Now go back to step 1 and turn it into a promise, the <strong>SLO</strong>. For example: "99.9% of <code>POST /checkout</code> requests succeed within 500 ms over 30 days". Everything that pages will be derived from this sentence.</p>
<blockquote>💡 Real world: averages hide outages. A service with 98% of requests at 50 ms and 2% at 10 s has an average of 249 ms, which looks fine. The p99 is 10 s. Always use histograms and percentiles for latency, and measure them where the user is (edge), not only inside the app.</blockquote>
<p>We have plenty of numbers now. Which of them is allowed to wake a person?</p>`,
        he: `<p>יש לך שירות חדש, אפס monitoring ואחר צהריים אחד. מומחים לא מתחילים בהתקנה של כל exporter שקיים. הם מודדים <strong>מהמשתמש פנימה</strong>, כי רק השכבה החיצונית אומרת אם למישהו כואב. הסדר חשוב, אז עצור איפה שאחר הצהריים נגמר:</p>
<ol>
<li><strong>הכניסה (golden signals לכל מסע משתמש).</strong> ב-load balancer או ב-ingress מודדים את קצב הבקשות, את שיעור השגיאות (5xx, וב-APIs גם ה-4xx שאומרים ששברת לקוחות), את ה-latency כ-p50, p95 ו-p99 מתוך היסטוגרמה, ואת ה-saturation. אם תספיק היום רק דבר אחד, שיהיה זה, כי זה מה שהמשתמשים מרגישים.</li>
<li><strong>כל שירות (RED).</strong> Rate, Errors ו-Duration לכל route. השתמש ב-<em>template</em> של ה-route (<code>/orders/{id}</code>) כ-label, ואף פעם לא ב-path הגולמי; בסוף נראה למה.</li>
<li><strong>כל משאב (USE).</strong> Utilization, Saturation ו-Errors ל-CPU (כולל throttling), לזיכרון (working set מול limit), לדיסק (מקום וזמן עד שמתמלא), ל-connection pools, ל-thread pools ולתורים.</li>
<li><strong>אינדיקטורים מקדימים של saturation.</strong> הם מזהירים לפני שהמשתמשים מרגישים: כמה בקשות <em>ממתינות</em> ל-pool, עומק התור וה-consumer lag, כמה שעות נשארו עד שהדיסק מתמלא, כמה ימים עד שהתעודה פגה, וכמה מרווח נשאר ב-quota.</li>
<li><strong>תלויות.</strong> כל קריאה החוצה מקבלת את אותו RED. כשיש latency ושגיאות לכל downstream, השאלה "זה אנחנו או הם?" נענית במבט אחד.</li>
</ol>
<p>עכשיו חוזרים לשלב 1 והופכים אותו להבטחה, ה-<strong>SLO</strong>. למשל: "99.9% מבקשות <code>POST /checkout</code> מצליחות תוך 500 ms לאורך 30 יום". כל מה שמעיר אנשים ייגזר מהמשפט הזה.</p>
<blockquote>💡 מהשטח: ממוצעים מסתירים השבתות. שירות שבו 98% מהבקשות לוקחות 50 ms ו-2% לוקחות 10 שניות מקבל ממוצע של 249 ms, שנראה מצוין. ה-p99 הוא 10 שניות. ל-latency תמיד משתמשים בהיסטוגרמות ובאחוזונים, ומודדים איפה שהמשתמש נמצא (בכניסה), לא רק בתוך האפליקציה.</blockquote>
<p>יש לנו עכשיו הרבה מספרים. למי מהם מותר להעיר בן אדם?</p>`
      }
    },
    {
      h: { en: "Page on symptoms (SLOs), not on causes", he: "מעירים על סימפטומים (SLO), לא על סיבות" },
      body: {
        en: `<p>To answer that, split them into two kinds. A <strong>symptom</strong> is something users feel: errors, slowness, missing data. A <strong>cause</strong> is something that <em>might</em> lead there: CPU at 90%, one Pod restarted, replication lag at 4 s. The expert rule is to <strong>page on symptoms, look at causes on dashboards, and open tickets for the causes that burn slowly.</strong></p>
<p>Here is the rule applied to six real alerts. Cover the right column and decide for yourself first:</p>
<table>
<tr><th>Alert</th><th>Kind</th><th>Right destination</th></tr>
<tr><td>Checkout SLO burning 14x for the last hour</td><td>Symptom</td><td>Page now</td></tr>
<tr><td>CPU &gt; 85% on a node</td><td>Cause</td><td>Dashboard only (high CPU with good latency is efficiency, not an incident)</td></tr>
<tr><td>A Pod restarted once</td><td>Cause</td><td>Nothing; Kubernetes already handled it</td></tr>
<tr><td>Disk full in under 4 hours (linear prediction)</td><td>Imminent cause</td><td>Page: it will become a symptom and needs a human</td></tr>
<tr><td>TLS cert expires in 14 days</td><td>Slow cause</td><td>Ticket to the owning team</td></tr>
<tr><td>Kafka consumer lag growing for 30 min</td><td>Leading symptom</td><td>Page if the lag maps to a user promise (e.g. "orders visible within 5 min")</td></tr>
</table>
<p>The disk row is the interesting one. It's a cause, but it will certainly become a symptom in a few hours, and nobody but a human can stop it. So the test is not the word "cause" itself, but whether users are hurt, or are about to be.</p>
<p>Why not page on all the causes, to be safe? Because there are hundreds of them, most fire without any user impact, and you'll still miss the one you didn't think of. That's how our team got 25 pages in one week and none on Tuesday. A symptom alert catches <em>every</em> cause, including the new one, with one rule.</p>
<p>Before you add a paging alert, give it one more test: <strong>every page must be actionable</strong>. Write the first line of its runbook, "when this fires, I will...". If the honest answer is "look at it and wait", "nothing, it recovers" or "forward it to another team", it's not a page. It's a ticket, a dashboard panel, or someone else's alert.</p>
<blockquote>⚠️ Production tip: keep a few cause alerts as tickets, not pages, for things that only get worse with time (disk growth, cert expiry, quota creep, backups that haven't succeeded in 26 hours). Those are the "slow fires" that symptom alerts discover too late.</blockquote>
<p>So the main page will be "the checkout SLO is in danger". But one failed request isn't danger. How many are?</p>`,
        he: `<p>כדי לענות, מחלקים אותם לשני סוגים. <strong>סימפטום</strong> הוא משהו שהמשתמשים מרגישים: שגיאות, איטיות, נתונים חסרים. <strong>סיבה</strong> היא משהו ש<em>אולי</em> יוביל לשם: CPU ב-90%, Pod אחד שעשה restart, replication lag של 4 שניות. הכלל של המומחים: <strong>מעירים על סימפטומים, מסתכלים על סיבות בדשבורדים, ופותחים טיקטים על סיבות שבוערות לאט.</strong></p>
<p>הנה הכלל על שישה alerts אמיתיים. כסה את העמודה של היעד והחלט קודם בעצמך:</p>
<table>
<tr><th>Alert</th><th>סוג</th><th>היעד הנכון</th></tr>
<tr><td>ה-SLO של checkout נשרף פי 14 בשעה האחרונה</td><td>סימפטום</td><td>page עכשיו</td></tr>
<tr><td>CPU מעל 85% על node</td><td>סיבה</td><td>רק דשבורד (CPU גבוה עם latency טוב זו יעילות, לא תקלה)</td></tr>
<tr><td>Pod עשה restart פעם אחת</td><td>סיבה</td><td>כלום; Kubernetes כבר טיפל בזה</td></tr>
<tr><td>הדיסק יתמלא בפחות מ-4 שעות (חיזוי לינארי)</td><td>סיבה מיידית</td><td>page: זה יהפוך לסימפטום וצריך בן אדם</td></tr>
<tr><td>תעודת TLS פגה בעוד 14 יום</td><td>סיבה איטית</td><td>טיקט לצוות הבעלים</td></tr>
<tr><td>ה-consumer lag ב-Kafka עולה כבר 30 דקות</td><td>סימפטום מקדים</td><td>page אם ה-lag ממופה להבטחה למשתמש (למשל "הזמנות מופיעות תוך 5 דקות")</td></tr>
</table>
<p>השורה של הדיסק היא המעניינת. זו סיבה, אבל היא בוודאות תהפוך לסימפטום תוך כמה שעות, ורק בן אדם יכול לעצור את זה. כלומר המבחן הוא לא המילה "סיבה" עצמה, אלא אם למשתמשים כואב, או עומד לכאוב.</p>
<p>למה לא להעיר על כל הסיבות, ליתר ביטחון? כי יש מאות כאלה, רובן קופצות בלי שום השפעה על משתמשים, ועדיין תפספס את זו שלא חשבת עליה. ככה הצוות שלנו קיבל 25 pages בשבוע אחד, ואפס ביום שלישי. alert על סימפטום תופס <em>כל</em> סיבה, כולל החדשה, עם חוק אחד.</p>
<p>לפני שמוסיפים alert שמעיר, מעבירים אותו מבחן נוסף: <strong>כל page חייב להיות actionable</strong>. כותבים את השורה הראשונה של ה-runbook שלו, "כשזה קופץ, אני...". אם התשובה הכנה היא "מסתכל ומחכה", "כלום, זה מתאושש לבד" או "מעביר לצוות אחר", זה לא page. זה טיקט, פאנל בדשבורד, או alert של מישהו אחר.</p>
<blockquote>⚠️ טיפ לפרודקשן: תשאיר כמה alerts על סיבות כטיקטים, לא כ-pages, לדברים שרק מחמירים עם הזמן (גדילת דיסק, תעודות שפגות, quota שמתקרבת לגבול, גיבויים שלא הצליחו 26 שעות). אלה ה"שריפות האיטיות" שה-alerts על סימפטומים מגלים מאוחר מדי.</blockquote>
<p>אז ה-page המרכזי יהיה "ה-SLO של checkout בסכנה". אבל בקשה אחת שנכשלה היא עוד לא סכנה. כמה כן?</p>`
      }
    },
    {
      h: { en: "Burn-rate math with real numbers", he: "המתמטיקה של burn rate עם מספרים אמיתיים" },
      body: {
        en: `<p>The SLO itself gives the answer. If we promise 99.9% success over 30 days, then 0.1% of the requests are allowed to fail. This is the <strong>error budget</strong>. In time it's 30 × 24 × 60 × 0.001 = <strong>43.2 minutes</strong> of full outage per month.</p>
<p><strong>Burn rate</strong> says how fast you spend that budget, compared to spending it exactly on schedule. At burn rate 1 the error rate is 0.1%, and the budget lasts exactly 30 days. At burn rate 10 the error rate is 1%, and the budget is gone in 3 days.</p>
<p>Now an alert can ask a meaningful question: <em>how much of the monthly budget did we burn in this window?</em> The formula is burn rate × window ÷ 30 days. These are the standard thresholds from Google's SRE workbook. Look at the last column, because the other numbers were chosen to produce it:</p>
<table>
<tr><th>Severity</th><th>Long window</th><th>Burn rate</th><th>Error rate (99.9% SLO)</th><th>Budget burned</th></tr>
<tr><td>Page</td><td>1 h (short: 5 min)</td><td>14.4</td><td>1.44%</td><td>14.4 × 1 h ÷ 720 h = 2%</td></tr>
<tr><td>Page</td><td>6 h (short: 30 min)</td><td>6</td><td>0.6%</td><td>6 × 6 ÷ 720 = 5%</td></tr>
<tr><td>Ticket</td><td>3 days (short: 6 h)</td><td>1</td><td>0.1%</td><td>1 × 72 ÷ 720 = 10%</td></tr>
</table>
<p>In words: wake somebody if 2% of the month went away in one hour, or 5% in six hours, and open a ticket if 10% went away in three days.</p>
<p>What are the short windows in brackets for? The alert fires only if <em>both</em> the 1 h and the 5 min error rates are above 1.44%. The long window proves that the problem is significant, and the short one proves that it's still happening. Without it, the alert would keep firing for up to an hour after the fix. Here is the first row as a Prometheus rule, with the two conditions joined by <code>and</code>:</p>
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
<p>The two halves are the same expression with a different window, and <code>14.4 * 0.001</code> is the burn rate times the allowed error rate. The annotations matter as much as the math: the person who wakes up gets a sentence they can understand, and a link to what to do.</p>
<blockquote>💡 Real world: at low traffic, burn-rate alerts get noisy (3 errors out of 100 requests at 3 AM is "3%"). Add a minimum request rate to the expression, or use a longer window for low-traffic services, rather than loosening the SLO.</blockquote>
<p>The pager rang, and it was right to ring. Now the engineer opens a dashboard. What should be on it?</p>`,
        he: `<p>ה-SLO עצמו נותן את התשובה. אם אנחנו מבטיחים 99.9% הצלחה לאורך 30 יום, אז ל-0.1% מהבקשות מותר להיכשל. זה ה-<strong>error budget</strong>. בזמן זה 30 × 24 × 60 × 0.001 = <strong>43.2 דקות</strong> של השבתה מלאה בחודש.</p>
<p><strong>Burn rate</strong> אומר כמה מהר מוציאים את התקציב, ביחס לקצב שמסיים אותו בדיוק בזמן. ב-burn rate של 1 שיעור השגיאות הוא 0.1%, והתקציב מחזיק בדיוק 30 יום. ב-burn rate של 10 שיעור השגיאות הוא 1%, והתקציב נגמר תוך 3 ימים.</p>
<p>עכשיו alert יכול לשאול שאלה עם משמעות: <em>כמה מהתקציב החודשי שרפנו בחלון הזה?</em> הנוסחה היא burn rate × החלון ÷ 30 יום. אלה הספים הסטנדרטיים מה-SRE workbook של Google. הסתכל על העמודה של התקציב שנשרף, כי שאר המספרים נבחרו כדי להגיע אליה:</p>
<table>
<tr><th>חומרה</th><th>חלון ארוך</th><th>Burn rate</th><th>שיעור שגיאות (SLO של 99.9%)</th><th>תקציב שנשרף</th></tr>
<tr><td>page</td><td>שעה (קצר: 5 דקות)</td><td>14.4</td><td>1.44%</td><td>14.4 × 1 ÷ 720 = 2%</td></tr>
<tr><td>page</td><td>6 שעות (קצר: 30 דקות)</td><td>6</td><td>0.6%</td><td>6 × 6 ÷ 720 = 5%</td></tr>
<tr><td>טיקט</td><td>3 ימים (קצר: 6 שעות)</td><td>1</td><td>0.1%</td><td>1 × 72 ÷ 720 = 10%</td></tr>
</table>
<p>במילים: מעירים מישהו אם 2% מהחודש נעלמו בשעה אחת, או 5% בשש שעות, ופותחים טיקט אם 10% נעלמו בשלושה ימים.</p>
<p>ובשביל מה החלונות הקצרים שבסוגריים? ה-alert קופץ רק אם <em>גם</em> שיעור השגיאות של השעה <em>וגם</em> של 5 הדקות מעל 1.44%. החלון הארוך מוכיח שהבעיה משמעותית, והקצר מוכיח שהיא עדיין קורית. בלעדיו ה-alert היה ממשיך לקפוץ עד שעה אחרי התיקון. הנה השורה הראשונה כחוק של Prometheus, עם שני התנאים מחוברים ב-<code>and</code>:</p>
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
<p>שני החצאים הם אותו ביטוי עם חלון אחר, ו-<code>14.4 * 0.001</code> הוא ה-burn rate כפול שיעור השגיאות המותר. ה-annotations חשובים לא פחות מהמתמטיקה: מי שמתעורר מקבל משפט שאפשר להבין, וקישור למה לעשות.</p>
<blockquote>💡 מהשטח: בתעבורה נמוכה, alerts של burn rate נהיים רועשים (3 שגיאות מתוך 100 בקשות ב-3 בלילה זה "3%"). מוסיפים לביטוי מינימום של קצב בקשות, או חלון ארוך יותר לשירותים שקטים, במקום לרכך את ה-SLO.</blockquote>
<p>ה-pager צלצל, ובצדק. עכשיו המהנדס פותח דשבורד. מה צריך להיות בו?</p>`
      }
    },
    {
      h: { en: "Dashboards that tell a story, top-down", he: "דשבורדים שמספרים סיפור, מלמעלה למטה" },
      body: {
        en: `<p>Not 60 panels in alphabetical order. A good dashboard is read <strong>top to bottom like a story</strong>, and it answers three questions in under a minute: <em>is it us, where, and since when?</em> This is the layout. The question in brackets at the end of each row is the reason the row exists:</p>
<pre>Row 1  USERS      SLO status, error budget left, edge RPS / error % / p99   (is anyone hurting?)
Row 2  SERVICES   RED per service in the request path, same order as the path (where?)
Row 3  DEPENDENCIES  latency + errors per downstream: DB, cache, payments API  (us or them?)
Row 4  RESOURCES  USE: CPU + throttling, memory vs limit, pools, queues        (why?)
Row 5  PLATFORM   nodes, Pods restarting, HPA replicas, events                 (is the floor shaking?)
Every panel: deploy + config-change annotations, same time range, same units</pre>
<p>It's the same order in which we started to measure, from the users inward. If row 1 is green, you can stop reading. If it's red, each row below narrows the search, until row 4 shows the pool that filled up.</p>
<p>A few design rules make the difference between a board that helps and one that decorates a wall:</p>
<ul>
<li><strong>One dashboard per user journey or service</strong>, linked from the alert, so the on-call engineer lands on the exact board that explains the page.</li>
<li><strong>Annotations for every change</strong>: deploys, flag flips, scaling events. Half of debugging is "what changed?", and the answer should be drawn on the graph.</li>
<li><strong>The threshold on the graph</strong>: the SLO line, the memory limit, the pool max. "450 connections" means nothing; "450 of 500" means everything.</li>
<li><strong>A line for last week</strong> (<code>offset 1w</code>). Monday 09:00 traffic always spikes, and the question is whether it spikes more than last Monday.</li>
<li><strong>Variables</strong> for cluster, namespace and service, so one well-built board serves 40 services.</li>
</ul>
<blockquote>💡 Real world: a quick test for any dashboard is to hand it to someone from another team during a game day and ask "is the service healthy, and if not, where's the problem?". If they need you to explain it, the dashboard isn't done.</blockquote>
<p>We now have metrics, alerts and a dashboard. On day one it all works nicely. What ruins it after a year?</p>`,
        he: `<p>לא 60 פאנלים בסדר אלפביתי. דשבורד טוב נקרא <strong>מלמעלה למטה כמו סיפור</strong>, ועונה על שלוש שאלות בפחות מדקה: <em>זה אצלנו? איפה? ממתי?</em> זה המבנה. השאלה שבסוגריים בסוף כל שורה היא הסיבה שהשורה קיימת:</p>
<pre>Row 1  USERS      SLO status, error budget left, edge RPS / error % / p99   (is anyone hurting?)
Row 2  SERVICES   RED per service in the request path, same order as the path (where?)
Row 3  DEPENDENCIES  latency + errors per downstream: DB, cache, payments API  (us or them?)
Row 4  RESOURCES  USE: CPU + throttling, memory vs limit, pools, queues        (why?)
Row 5  PLATFORM   nodes, Pods restarting, HPA replicas, events                 (is the floor shaking?)
Every panel: deploy + config-change annotations, same time range, same units</pre>
<p>זה אותו סדר שבו התחלנו למדוד, מהמשתמשים פנימה. אם שורה 1 ירוקה, אפשר להפסיק לקרוא. אם היא אדומה, כל שורה מתחתיה מצמצמת את החיפוש, עד ששורה 4 מראה את ה-pool שהתמלא.</p>
<p>כמה כללי עיצוב עושים את ההבדל בין לוח שעוזר ללוח שמקשט קיר:</p>
<ul>
<li><strong>דשבורד אחד לכל מסע משתמש או שירות</strong>, מקושר מה-alert, כדי שמי שב-on-call ינחת בדיוק על הלוח שמסביר את ה-page.</li>
<li><strong>Annotations לכל שינוי</strong>: deploys, החלפת flags, אירועי scaling. חצי מהדיבאג הוא "מה השתנה?", והתשובה צריכה להיות מצוירת על הגרף.</li>
<li><strong>הסף על הגרף</strong>: קו ה-SLO, ה-limit של הזיכרון, המקסימום של ה-pool. "450 חיבורים" לא אומר כלום; "450 מתוך 500" אומר הכול.</li>
<li><strong>קו של השבוע שעבר</strong> (<code>offset 1w</code>). התעבורה ביום שני ב-09:00 תמיד קופצת, והשאלה היא אם היא קופצת יותר מביום שני הקודם.</li>
<li><strong>משתנים</strong> ל-cluster, ל-namespace ולשירות, כך שלוח אחד שבנוי טוב משרת 40 שירותים.</li>
</ul>
<blockquote>💡 מהשטח: מבחן מהיר לכל דשבורד: תן אותו למישהו מצוות אחר בזמן game day ותשאל "השירות בריא? ואם לא, איפה הבעיה?". אם הוא צריך שתסביר לו, הדשבורד לא גמור.</blockquote>
<p>עכשיו יש לנו מטריקות, alerts ודשבורד. ביום הראשון הכול עובד יפה. מה הורס את זה אחרי שנה?</p>`
      }
    },
    {
      h: { en: "Cardinality traps, alert fatigue and a starter alert set", he: "מלכודות cardinality, שחיקה מ-alerts, וסט alerts להתחלה" },
      body: {
        en: `<p>Two things: too many series and too many pages. Start with the series. <strong>Cardinality</strong> is the number of unique time series, and it's the <em>product</em> of the number of values of each label. This is the number one way teams take down their own Prometheus. See what a single extra label does:</p>
<pre>http_request_duration_seconds_bucket
  12 buckets × 40 routes × 6 status codes × 3 methods × 60 Pods = 518,400 series
  + one "user_id" label with 200,000 users                       = ~100 billion. Dead.</pre>
<p>Each label looked innocent alone. So labels should hold <strong>bounded</strong> values only, such as a route template, a status class or a region. User ids, emails, full URLs, request ids and error messages belong in logs and traces. To see what's heavy today, run <code>topk(10, count by (__name__)({__name__=~".+"}))</code>, or open the TSDB status page in the Prometheus UI.</p>
<p>The second problem is <strong>alert fatigue</strong>, and it's how real incidents get missed: when 80% of the pages are noise, people ack without looking. The fix is a process, not a tool:</p>
<ul>
<li>Review every page of the week in 30 minutes. Was it real, was it actionable, did the runbook help? Delete or demote anything that failed twice.</li>
<li>Count pages per on-call shift. Google's SRE guidance aims for at most about 2 incidents per 12-hour shift.</li>
<li>Group and inhibit in Alertmanager, so "cluster eu-west-1 is down" is one page and not 400, one for every service in it.</li>
</ul>
<p>Now we can finish what we started. This is <strong>a starter set for a typical web service</strong> like our checkout. It covers most real incidents, and only five of the rows can wake anyone:</p>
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
<p>With this set, Tuesday looks different: the fast-burn alert rings within minutes. Most of last week's 25 pages don't exist, because CPU and single restarts are only on the dashboard.</p>
<blockquote>⚠️ Production tip: alert on missing data too. An SLO alert built on a metric that stopped being exported reports "0 errors" forever. <code>absent(up{job="checkout"})</code> is the cheapest insurance you'll ever buy.</blockquote>
<p>What to remember: measure from the outside in, page on the promise you made to users, and treat every page that didn't need a human as a bug. To go deeper into the promise itself, read <a href="#/lesson/rel-sli-slo-sla">SLIs, SLOs and SLAs</a>; for routing and grouping, see <a href="#/lesson/obs-alerting">alerting</a>.</p>`,
        he: `<p>שני דברים: יותר מדי series ויותר מדי pages. נתחיל מה-series. <strong>Cardinality</strong> היא מספר ה-time series הייחודיים, והיא <em>המכפלה</em> של מספר הערכים בכל label. זו הדרך מספר אחת שבה צוותים מפילים את ה-Prometheus של עצמם. ראה מה עושה label אחד נוסף:</p>
<pre>http_request_duration_seconds_bucket
  12 buckets × 40 routes × 6 status codes × 3 methods × 60 Pods = 518,400 series
  + one "user_id" label with 200,000 users                       = ~100 billion. Dead.</pre>
<p>כל label לבדו נראה תמים. לכן labels צריכים להחזיק רק ערכים <strong>חסומים</strong>, כמו template של route, מחלקת סטטוס או region. מזהי משתמשים, מיילים, URLs מלאים, request ids והודעות שגיאה שייכים ללוגים ול-traces. כדי לראות מה כבד היום, הרץ <code>topk(10, count by (__name__)({__name__=~".+"}))</code>, או פתח את עמוד ה-TSDB status בממשק של Prometheus.</p>
<p>הבעיה השנייה היא <strong>שחיקה מ-alerts</strong>, וככה מפספסים תקלות אמיתיות: כש-80% מה-pages הם רעש, אנשים עושים ack בלי להסתכל. התיקון הוא תהליך, לא כלי:</p>
<ul>
<li>עוברים על כל ה-pages של השבוע ב-30 דקות. היה אמיתי? היה actionable? ה-runbook עזר? מוחקים או מורידים דרגה לכל מה שנכשל פעמיים.</li>
<li>סופרים pages למשמרת on-call. ההנחיה של Google SRE שואפת למקסימום של בערך 2 תקלות למשמרת של 12 שעות.</li>
<li>מגדירים grouping ו-inhibition ב-Alertmanager, כדי ש"cluster eu-west-1 נפל" יהיה page אחד ולא 400, אחד לכל שירות בתוכו.</li>
</ul>
<p>עכשיו אפשר לסיים את מה שהתחלנו. זה <strong>סט התחלתי לשירות web טיפוסי</strong> כמו ה-checkout שלנו. הוא מכסה את רוב התקלות האמיתיות, ורק חמש מהשורות יכולות להעיר מישהו:</p>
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
<p>עם הסט הזה יום שלישי נראה אחרת: ה-alert על שריפה מהירה מצלצל תוך דקות. ורוב 25 ה-pages של השבוע שעבר לא קיימים, כי CPU ו-restart בודד נמצאים רק בדשבורד.</p>
<blockquote>⚠️ טיפ לפרודקשן: תעשה alert גם על נתונים חסרים. alert של SLO שבנוי על מטריקה שהפסיקה להישלח מדווח "0 שגיאות" לנצח. <code>absent(up{job="checkout"})</code> הוא הביטוח הכי זול שתקנה אי פעם.</blockquote>
<p>מה לזכור: מודדים מבחוץ פנימה, מעירים על ההבטחה שנתת למשתמשים, ומתייחסים לכל page שלא היה צריך בשבילו בן אדם כמו לבאג. כדי להעמיק בהבטחה עצמה, קרא את השיעור על <a href="#/lesson/rel-sli-slo-sla">SLI, SLO ו-SLA</a>; ועל routing ו-grouping יש שיעור נפרד, <a href="#/lesson/obs-alerting">alerting</a>.</p>`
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
  intro: {
    en: `<p>Two teams run almost the same API on the same cluster. In the first team every deploy brings a handful of 502s, p99 jumps for no visible reason, and last month a ten-second database hiccup became a full outage. In the second team nobody can remember the last incident. Both use the same Kubernetes, and both manifests passed review.</p>
<p>The difference is about twenty small decisions, most of them one line of YAML. None is really a secret: they're all in the documentation, usually mentioned once. We'll go through them in five groups, and for each one see what goes wrong without it. By the end you'll be able to open your own Deployment and find the lines that are missing.</p>`,
    he: `<p>שני צוותים מריצים כמעט את אותו API על אותו cluster. אצל הראשון כל deploy מביא כמה 502, ה-p99 קופץ בלי סיבה נראית לעין, ובחודש שעבר גמגום של עשר שניות ב-DB הפך להשבתה מלאה. אצל השני אף אחד לא זוכר מתי הייתה התקלה האחרונה. שניהם על אותו Kubernetes, ושני ה-manifests עברו review.</p>
<p>ההבדל הוא בערך עשרים החלטות קטנות, רובן שורה אחת של YAML. אף אחת מהן היא לא באמת סוד: כולן נמצאות בתיעוד, בדרך כלל באזכור אחד. נעבור עליהן בחמש קבוצות, ובכל אחת נראה מה משתבש בלעדיה. בסוף תוכל לפתוח את ה-Deployment שלך ולמצוא את השורות שחסרות.</p>`
  },
  analogy: {
    en: "Anyone can drive a car off the lot. The professional driver knows the small things the manual mentions once: tire pressure changes with temperature, engine braking saves the brakes on a long descent, and you never fill a diesel with petrol even when the pump is closer. None of these are exotic; they're just the ten things that separate a smooth trip from a tow truck. Kubernetes experts carry the same short list.",
    he: "כל אחד יכול לנסוע עם רכב חדש מהסוכנות. נהג מקצועי יודע את הדברים הקטנים שהמדריך מזכיר פעם אחת: לחץ האוויר בצמיגים משתנה עם הטמפרטורה, בלימת מנוע חוסכת את הבלמים בירידה ארוכה, ואף פעם לא ממלאים דיזל בבנזין גם אם המשאבה קרובה יותר. שום דבר מזה לא אקזוטי; אלה פשוט עשרת הדברים שמפרידים בין נסיעה חלקה לגרר. למומחי Kubernetes יש בדיוק רשימה קצרה כזו."
  },
  sections: [
    {
      h: { en: "Secrets 1-5: resources, measured not guessed", he: "סודות 1-5: משאבים, מדודים ולא מנוחשים" },
      body: {
        en: `<p><strong>1. Requests come from measurement.</strong> Requests are what the scheduler counts and what you pay for, so guessed numbers either waste nodes or overpack them. Take 7 days of real usage, request around p90-p95, and come back to it after big releases. These two queries give you the numbers, one for CPU and one for memory:</p>
<pre># CPU: p95 of per-container usage over 7 days (cores)
quantile_over_time(0.95, rate(container_cpu_usage_seconds_total{namespace="shop",container="api"}[5m])[7d:5m])
# Memory: max working set over 7 days (bytes)
max_over_time(container_memory_working_set_bytes{namespace="shop",container="api"}[7d])</pre>
<p>If you'd rather not write queries, the VPA in recommendation mode (<code>updateMode: "Off"</code>) computes the same thing for you without touching Pods.</p>
<p><strong>2. Memory: request = limit.</strong> Memory can't be compressed. A container that goes above its limit is OOMKilled, and a node that promised more memory than it has kills Pods unpredictably. When the request equals the limit, memory behavior becomes boring, and that's the goal.</p>
<p><strong>3. The CPU limits debate.</strong> CPU is different, because a container that wants more is only slowed down. The limit is enforced by CFS quota in periods of 100 ms. An app with 4 threads and <code>limits.cpu: 1</code> can burn its 100 ms of quota in 25 ms, and then sit frozen for 75 ms, even on an idle node. On the graph you see latency spikes while CPU is "only at 40%". That's one candidate for the first team's strange p99.</p>
<p>Many latency-sensitive teams therefore set CPU <em>requests</em> and no CPU limits, while multi-tenant clusters keep limits for fairness. Whatever you choose, watch the evidence, the share of periods in which the container was throttled:</p>
<pre>rate(container_cpu_cfs_throttled_periods_total[5m]) / rate(container_cpu_cfs_periods_total[5m])   # &gt; 0.2 = hurting</pre>
<p><strong>4. Tell the runtime about its box.</strong> Runtimes size themselves from the cgroup, but check it. For the JVM set <code>-XX:MaxRAMPercentage=75</code>, because the heap and everything outside it must fit in the limit. Node.js has <code>--max-old-space-size</code>. In Go set <code>GOMEMLIMIT</code> a bit under the memory limit (since Go 1.25 <code>GOMAXPROCS</code> follows the CPU limit by default). And derive worker counts from your CPU, not from the node's 64 cores.</p>
<p><strong>5. Know the eviction order.</strong> When a node runs low on memory, the kubelet first evicts Pods that use more than their requests, ordered by priority and by how far over they are. Pods within their requests, and Guaranteed Pods (requests = limits for every container), go last. If the kernel's OOM killer acts first, <code>oom_score_adj</code> makes BestEffort Pods die first. So your critical service should be Guaranteed, or at least within its requests, and should carry a PriorityClass.</p>
<p>The Pod now has the right size. The next group is about the moment we replace it.</p>`,
        he: `<p><strong>1. Requests באים ממדידה.</strong> ה-requests הם מה שה-scheduler סופר ומה שאתה משלם עליו, ולכן מספרים מנוחשים או מבזבזים nodes או דוחסים אותם מדי. לוקחים 7 ימים של שימוש אמיתי, מבקשים בסביבות p90-p95, וחוזרים לזה אחרי releases גדולים. שתי השאילתות האלה נותנות את המספרים, אחת ל-CPU ואחת לזיכרון:</p>
<pre># CPU: p95 of per-container usage over 7 days (cores)
quantile_over_time(0.95, rate(container_cpu_usage_seconds_total{namespace="shop",container="api"}[5m])[7d:5m])
# Memory: max working set over 7 days (bytes)
max_over_time(container_memory_working_set_bytes{namespace="shop",container="api"}[7d])</pre>
<p>אם אתה מעדיף לא לכתוב שאילתות, ה-VPA במצב המלצה (<code>updateMode: "Off"</code>) מחשב בשבילך את אותו דבר בלי לגעת ב-Pods.</p>
<p><strong>2. זיכרון: request = limit.</strong> אי אפשר לדחוס זיכרון. קונטיינר שעובר את ה-limit שלו מקבל OOMKilled, ו-node שהבטיח יותר זיכרון ממה שיש לו הורג Pods באופן לא צפוי. כשה-request שווה ל-limit, התנהגות הזיכרון נהיית משעממת, וזו המטרה.</p>
<p><strong>3. הוויכוח על CPU limits.</strong> CPU הוא סיפור אחר, כי קונטיינר שרוצה יותר רק מואט. ה-limit נאכף דרך CFS quota בתקופות של 100 ms. אפליקציה עם 4 threads ו-<code>limits.cpu: 1</code> יכולה לשרוף את ה-100 ms של ה-quota שלה תוך 25 ms, ואז לעמוד קפואה 75 ms, גם על node ריק. בגרף רואים קפיצות latency כשה-CPU "רק ב-40%". זה מועמד אחד ל-p99 המוזר של הצוות הראשון.</p>
<p>לכן הרבה צוותים שרגישים ל-latency מגדירים CPU <em>requests</em> בלי CPU limits, ואילו clusters עם הרבה tenants שומרים limits בשביל הוגנות. בכל בחירה, הסתכל על הראיות, כלומר על חלק התקופות שבהן הקונטיינר נחנק:</p>
<pre>rate(container_cpu_cfs_throttled_periods_total[5m]) / rate(container_cpu_cfs_periods_total[5m])   # &gt; 0.2 = hurting</pre>
<p><strong>4. תגיד ל-runtime באיזו קופסה הוא חי.</strong> runtimes מכיילים את עצמם לפי ה-cgroup, אבל כדאי לבדוק. ל-JVM מגדירים <code>-XX:MaxRAMPercentage=75</code>, כי ה-heap וכל מה שמחוץ לו חייבים להיכנס ב-limit. ל-Node.js יש <code>--max-old-space-size</code>. ב-Go מגדירים <code>GOMEMLIMIT</code> קצת מתחת ל-limit של הזיכרון (מאז Go 1.25 ה-<code>GOMAXPROCS</code> עוקב אחרי ה-CPU limit כברירת מחדל). ואת מספר ה-workers גוזרים מה-CPU שלך, לא מ-64 הליבות של ה-node.</p>
<p><strong>5. תכיר את סדר ה-eviction.</strong> כשל-node נגמר הזיכרון, ה-kubelet מפנה קודם Pods שמשתמשים ביותר מה-requests שלהם, לפי priority ולפי כמה הם חורגים. Pods שבתוך ה-requests, ו-Pods מסוג Guaranteed (requests = limits בכל קונטיינר), יוצאים אחרונים. אם ה-OOM killer של ה-kernel פועל קודם, ה-<code>oom_score_adj</code> גורם ל-Pods מסוג BestEffort למות ראשונים. לכן השירות הקריטי שלך צריך להיות Guaranteed, או לפחות בתוך ה-requests שלו, ועם PriorityClass.</p>
<p>ל-Pod יש עכשיו גודל נכון. הקבוצה הבאה עוסקת ברגע שבו מחליפים אותו.</p>`
      }
    },
    {
      h: { en: "Secrets 6-9: deploys that never drop a request", he: "סודות 6-9: deploys שלא מפילים אף בקשה" },
      body: {
        en: `<p><strong>6. The preStop sleep.</strong> When a Pod is deleted, two things start <em>in parallel</em>. The kubelet sends SIGTERM to the app. At the same time the control plane removes the Pod from the EndpointSlices, and kube-proxy, the ingress controllers and the cloud LBs notice it over the next few seconds. If the app exits right away on SIGTERM, the traffic that is still routed to it gets "connection refused". That's the classic "502s on every deploy".</p>
<p>The fix is to keep serving for a few more seconds. Two values below work together, the sleep and the grace period that has to contain it:</p>
<pre>spec:
  terminationGracePeriodSeconds: 45        # must cover preStop + drain
  containers:
  - name: api
    lifecycle:
      preStop:
        sleep:
          seconds: 10                      # native sleep action (recent Kubernetes)
        # older clusters: exec: { command: ["sleep", "10"] }  (needs a sleep binary in the image)</pre>
<p>SIGTERM is now sent only after 10 seconds, when nobody routes to this Pod anymore, and 35 seconds are left for the app to finish its work.</p>
<p><strong>7. Handle SIGTERM properly.</strong> When the signal arrives, the app should stop accepting connections, finish the requests in flight, close the DB pool and exit. First make sure that the signal reaches it at all. A shell-form <code>CMD npm start</code> runs under <code>/bin/sh</code>, which doesn't forward SIGTERM, so the app is SIGKILLed at the end of the grace period. Use the exec form (<code>CMD ["node", "server.js"]</code>) or a tiny init like tini.</p>
<p><strong>8. Rollout settings for zero downtime.</strong> With <code>maxUnavailable: 0</code> and <code>maxSurge: 25%</code> you never go below full capacity. The readiness probe should pass only when the app can really serve. And <code>minReadySeconds: 10</code> makes sure that a Pod which crashes 5 s after becoming ready doesn't count as a success.</p>
<p><strong>9. Keep-alive timeouts in the right order.</strong> The idle timeout of whoever is in front of you (LB, ingress) must be <em>shorter</em> than the app's keep-alive timeout. If the app closes idle connections first, the LB will occasionally send a request onto a socket the app has just closed, and return a 502. An ALB idle timeout of 60 s means an app keep-alive of 65 s or more.</p>
<blockquote>💡 Real world: "we get a handful of 502s on every deploy and nobody knows why" is one of the most common tickets in Kubernetes shops, and secrets 6, 7 and 9 fix nearly all of them.</blockquote>
<p>That takes care of the first team's 502s. Their ten-second hiccup that became an outage has another cause.</p>`,
        he: `<p><strong>6. ה-preStop sleep.</strong> כש-Pod נמחק, שני דברים מתחילים <em>במקביל</em>. ה-kubelet שולח SIGTERM לאפליקציה. באותו זמן ה-control plane מוציא את ה-Pod מה-EndpointSlices, ו-kube-proxy, ה-ingress controllers וה-LBs של הענן שמים לב לזה במהלך השניות הבאות. אם האפליקציה יוצאת מיד עם SIGTERM, תעבורה שעדיין מנותבת אליה מקבלת "connection refused". זה ה-"502 בכל deploy" הקלאסי.</p>
<p>התיקון הוא להמשיך לשרת עוד כמה שניות. שני ערכים כאן עובדים ביחד, ה-sleep וה-grace period שחייב להכיל אותו:</p>
<pre>spec:
  terminationGracePeriodSeconds: 45        # must cover preStop + drain
  containers:
  - name: api
    lifecycle:
      preStop:
        sleep:
          seconds: 10                      # native sleep action (recent Kubernetes)
        # older clusters: exec: { command: ["sleep", "10"] }  (needs a sleep binary in the image)</pre>
<p>עכשיו ה-SIGTERM נשלח רק אחרי 10 שניות, כשאף אחד כבר לא מנתב ל-Pod הזה, ולאפליקציה נשארות 35 שניות לסיים את העבודה.</p>
<p><strong>7. מטפלים ב-SIGTERM כמו שצריך.</strong> כשה-signal מגיע, האפליקציה צריכה להפסיק לקבל חיבורים, לסיים את הבקשות שבדרך, לסגור את ה-pool של ה-DB ולצאת. קודם ודא שהוא בכלל מגיע אליה. <code>CMD npm start</code> בצורת shell רץ תחת <code>/bin/sh</code>, שלא מעביר SIGTERM, ולכן האפליקציה מקבלת SIGKILL בסוף ה-grace period. השתמש בצורת exec (<code>CMD ["node", "server.js"]</code>) או ב-init קטן כמו tini.</p>
<p><strong>8. הגדרות rollout בלי downtime.</strong> עם <code>maxUnavailable: 0</code> ו-<code>maxSurge: 25%</code> אף פעם לא יורדים מתחת לקיבולת מלאה. ה-readiness probe צריך לעבור רק כשהאפליקציה באמת יכולה לשרת. ו-<code>minReadySeconds: 10</code> דואג ש-Pod שקורס 5 שניות אחרי שהיה ready לא ייחשב הצלחה.</p>
<p><strong>9. Keep-alive timeouts בסדר הנכון.</strong> ה-idle timeout של מי שלפניך (LB או ingress) חייב להיות <em>קצר</em> מה-keep-alive timeout של האפליקציה. אם האפליקציה סוגרת חיבורים שקטים קודם, ה-LB ישלח מדי פעם בקשה על socket שהאפליקציה בדיוק סגרה, ויחזיר 502. idle timeout של 60 שניות ב-ALB אומר keep-alive של 65 שניות ומעלה באפליקציה.</p>
<blockquote>💡 מהשטח: "יש לנו כמה 502 בכל deploy ואף אחד לא יודע למה" הוא אחד הטיקטים הכי נפוצים בחברות שעובדות עם Kubernetes, וסודות 6, 7 ו-9 פותרים כמעט את כולם.</blockquote>
<p>זה מטפל ב-502 של הצוות הראשון. לגמגום של עשר שניות שהפך להשבתה יש סיבה אחרת.</p>`
      }
    },
    {
      h: { en: "Secrets 10-13: probes and availability", he: "סודות 10-13: probes וזמינות" },
      body: {
        en: `<p><strong>10. Liveness never checks dependencies.</strong> Liveness answers one question: "is this process stuck beyond repair, so that a restart would help?". If the probe calls the database and the database blips, the kubelet restarts <em>every</em> Pod at once, and a 10-second DB hiccup becomes a 3-minute full outage with cold caches. This is exactly what happened to the first team. Keep liveness a cheap check inside the process (the event loop is alive, nothing is deadlocked), with generous thresholds: <code>failureThreshold: 3</code>, and <code>periodSeconds: 10</code> or more.</p>
<p><strong>11. Readiness is about this Pod's ability to serve.</strong> Is it warmed up, is the config loaded, are the local caches primed? If readiness fails because a shared dependency is down, it removes <em>all</em> the Pods from the Service. Slow responses then become instant 503s for everyone, which is rarely what you want. And for apps that boot slowly, use a <code>startupProbe</code> instead of a huge <code>initialDelaySeconds</code> on liveness.</p>
<p>Probes protect you from the app. The next two protect you from the cluster itself, which moves Pods around and sometimes loses a node.</p>
<p><strong>12. A PodDisruptionBudget on everything with more than one replica.</strong> Without it, node drains during a cluster upgrade can evict all your replicas at once, if they share nodes. With <code>maxUnavailable: 1</code> the drain takes one Pod at a time. But never set a PDB that can't be satisfied, such as <code>minAvailable</code> equal to the replicas or <code>maxUnavailable: 0</code>. It blocks node drains forever, and the platform team will come looking for you.</p>
<p><strong>13. Spread across zones and nodes.</strong> Three replicas mean nothing if the scheduler packs them on one node. Two constraints ask for balance, the first between zones and the second between nodes:</p>
<pre>topologySpreadConstraints:
- maxSkew: 1
  topologyKey: topology.kubernetes.io/zone
  whenUnsatisfiable: ScheduleAnyway        # DoNotSchedule if zone balance is a hard requirement
  labelSelector: { matchLabels: { app: api } }
- maxSkew: 1
  topologyKey: kubernetes.io/hostname
  whenUnsatisfiable: ScheduleAnyway
  labelSelector: { matchLabels: { app: api } }</pre>
<p><code>maxSkew: 1</code> means that no zone or node should hold more than one extra Pod compared to the emptiest one. With <code>ScheduleAnyway</code> it's a preference: when balance is impossible, the Pod still runs.</p>
<blockquote>⚠️ Production tip: check it, don't assume it. <code>kubectl get pods -l app=api -o custom-columns=POD:.metadata.name,NODE:.spec.nodeName</code> takes two seconds and has saved many teams from "all 3 replicas were on the node that died".</blockquote>
<p>The Pods are healthy and spread out. The next three secrets are about things around them that nobody looks at until they hurt.</p>`,
        he: `<p><strong>10. Liveness אף פעם לא בודק תלויות.</strong> Liveness עונה על שאלה אחת: "התהליך הזה תקוע בלי תקנה, כך ש-restart יעזור?". אם ה-probe קורא ל-DB וה-DB מגמגם, ה-kubelet עושה restart ל<em>כל</em> ה-Pods בבת אחת, וגמגום של 10 שניות ב-DB הופך להשבתה מלאה של 3 דקות עם caches קרים. זה בדיוק מה שקרה לצוות הראשון. שמור את ה-liveness כבדיקה זולה בתוך התהליך (ה-event loop חי, אין deadlock), עם ספים נדיבים: <code>failureThreshold: 3</code>, ועם <code>periodSeconds: 10</code> ומעלה.</p>
<p><strong>11. Readiness עוסק ביכולת של ה-Pod הזה לשרת.</strong> הוא סיים warm-up? ה-config נטען? ה-caches המקומיים מלאים? אם readiness נכשל בגלל שתלות משותפת למטה, הוא מוציא את <em>כל</em> ה-Pods מה-Service. תגובות איטיות הופכות אז ל-503 מיידי לכולם, וזה כמעט אף פעם לא מה שרצית. ולאפליקציות שעולות לאט, השתמש ב-<code>startupProbe</code> במקום ב-<code>initialDelaySeconds</code> ענק על ה-liveness.</p>
<p>ה-probes מגינים עליך מהאפליקציה. שני הסודות הבאים מגינים עליך מה-cluster עצמו, שמזיז Pods ולפעמים מאבד node.</p>
<p><strong>12. PodDisruptionBudget על כל מה שיש לו יותר מ-replica אחד.</strong> בלעדיו, drain של nodes בזמן שדרוג cluster יכול לפנות את כל ה-replicas שלך בבת אחת, אם הם יושבים על אותם nodes. עם <code>maxUnavailable: 1</code> ה-drain לוקח Pod אחד בכל פעם. אבל אף פעם אל תגדיר PDB שאי אפשר לספק, כמו <code>minAvailable</code> ששווה למספר ה-replicas או <code>maxUnavailable: 0</code>. הוא חוסם drain של nodes לנצח, וצוות הפלטפורמה יבוא לחפש אותך.</p>
<p><strong>13. מפזרים על zones ועל nodes.</strong> שלושה replicas לא שווים כלום אם ה-scheduler דוחס אותם על node אחד. שני constraints מבקשים איזון, הראשון בין zones והשני בין nodes:</p>
<pre>topologySpreadConstraints:
- maxSkew: 1
  topologyKey: topology.kubernetes.io/zone
  whenUnsatisfiable: ScheduleAnyway        # DoNotSchedule if zone balance is a hard requirement
  labelSelector: { matchLabels: { app: api } }
- maxSkew: 1
  topologyKey: kubernetes.io/hostname
  whenUnsatisfiable: ScheduleAnyway
  labelSelector: { matchLabels: { app: api } }</pre>
<p>המשמעות של <code>maxSkew: 1</code> היא שאף zone או node לא יחזיק יותר מ-Pod אחד עודף ביחס לריק ביותר. עם <code>ScheduleAnyway</code> זו העדפה: כשאי אפשר לאזן, ה-Pod עדיין ירוץ.</p>
<blockquote>⚠️ טיפ לפרודקשן: תבדוק, אל תניח. <code>kubectl get pods -l app=api -o custom-columns=POD:.metadata.name,NODE:.spec.nodeName</code> לוקח שתי שניות, והציל הרבה צוותים מ"כל 3 ה-replicas היו על ה-node שמת".</blockquote>
<p>ה-Pods בריאים ומפוזרים. שלושת הסודות הבאים עוסקים בדברים שמסביבם, שאף אחד לא מסתכל עליהם עד שהם כואבים.</p>`
      }
    },
    {
      h: { en: "Secrets 14-16: DNS, images and guardrails", he: "סודות 14-16: DNS, images ומעקות בטיחות" },
      body: {
        en: `<p><strong>14. ndots:5 and the external-call tax.</strong> A Pod's <code>/etc/resolv.conf</code> has <code>options ndots:5</code> and search domains like <code>shop.svc.cluster.local svc.cluster.local cluster.local</code>. Together they mean that any name with fewer than 5 dots is tried with each search suffix <em>first</em>. That's what lets you call a Service by its short name. But <code>api.stripe.com</code> has only 2 dots, so this is what happens every time you look it up:</p>
<pre>api.stripe.com.shop.svc.cluster.local     NXDOMAIN   (A and AAAA)
api.stripe.com.svc.cluster.local          NXDOMAIN
api.stripe.com.cluster.local              NXDOMAIN
(+ the node's own search domains, e.g. eu-west-1.compute.internal)
api.stripe.com                            answer     (finally)</pre>
<p>That's 6-10 queries instead of 2 per lookup, multiplied by thousands of Pods. CoreDNS works harder, conntrack fills up, and occasionally a UDP packet drops and somebody waits for a 5 s timeout. You can add a trailing dot to external names in the config (<code>api.stripe.com.</code>), or lower ndots for that workload:</p>
<pre>dnsConfig:
  options:
  - name: ndots
    value: "2"</pre>
<p>With 2, a name that already has two dots is tried as it is. In large clusters add NodeLocal DNSCache as well, and reuse connections, so the app doesn't resolve a name on every request.</p>
<p><strong>15. Images: pin by digest, know the pull policy.</strong> A tag is a moving pointer. <code>api:1.4</code> can be different bytes today and tomorrow, so two Pods of the "same" Deployment can run different code. Pin <code>image: registry/api@sha256:3f1c...</code> instead; CI and GitOps tools can write the digest for you.</p>
<p>The pull policy makes it more confusing. The default is <code>Always</code> for <code>:latest</code> or no tag, and otherwise <code>IfNotPresent</code>. So if somebody pushes the same tag again, nodes that already have the old one silently <em>don't</em> pull it.</p>
<p><strong>16. ResourceQuota + LimitRange per namespace.</strong> A LimitRange gives default requests and limits to containers that forgot them. That matters because BestEffort Pods are the first to be evicted and the noisiest neighbors. A ResourceQuota caps the total of a team, so one runaway HPA or CronJob loop can't eat the cluster.</p>
<p>Remember the trap here: quota rejections appear on the ReplicaSet (<code>kubectl describe rs</code>) and not on any Pod, because the Pod was never created.</p>
<p>How would you notice any of this in a running cluster? By asking it.</p>`,
        he: `<p><strong>14. ndots:5 והמס על קריאות חיצוניות.</strong> ב-<code>/etc/resolv.conf</code> של Pod יש <code>options ndots:5</code> ו-search domains כמו <code>shop.svc.cluster.local svc.cluster.local cluster.local</code>. ביחד הם אומרים שכל שם עם פחות מ-5 נקודות נבדק <em>קודם</em> עם כל אחת מסיומות החיפוש. בזכות זה אפשר לקרוא ל-Service בשם קצר. אבל ב-<code>api.stripe.com</code> יש רק 2 נקודות, ולכן זה מה שקורה בכל פענוח שלו:</p>
<pre>api.stripe.com.shop.svc.cluster.local     NXDOMAIN   (A and AAAA)
api.stripe.com.svc.cluster.local          NXDOMAIN
api.stripe.com.cluster.local              NXDOMAIN
(+ the node's own search domains, e.g. eu-west-1.compute.internal)
api.stripe.com                            answer     (finally)</pre>
<p>אלה 6-10 שאילתות במקום 2 לכל פענוח, כפול אלפי Pods. ה-CoreDNS עובד קשה יותר, ה-conntrack מתמלא, ומדי פעם פקטת UDP נופלת ומישהו מחכה ל-timeout של 5 שניות. אפשר להוסיף נקודה בסוף של שמות חיצוניים ב-config (<code>api.stripe.com.</code>), או להוריד את ה-ndots ל-workload הזה:</p>
<pre>dnsConfig:
  options:
  - name: ndots
    value: "2"</pre>
<p>עם הערך 2, שם שכבר יש בו שתי נקודות נבדק קודם כמו שהוא. ב-clusters גדולים מוסיפים גם NodeLocal DNSCache, ומשתמשים שוב באותם חיבורים, כדי שהאפליקציה לא תפענח שם בכל בקשה.</p>
<p><strong>15. Images: נועלים לפי digest ומכירים את ה-pull policy.</strong> tag הוא מצביע שזז. <code>api:1.4</code> יכול להיות בייטים שונים היום ומחר, ולכן שני Pods של "אותו" Deployment יכולים להריץ קוד שונה. במקום זה נועלים <code>image: registry/api@sha256:3f1c...</code>, וכלי ה-CI וה-GitOps יכולים לכתוב את ה-digest בשבילך.</p>
<p>ה-pull policy מוסיף לבלבול. ברירת המחדל היא <code>Always</code> ל-<code>:latest</code> או כשאין tag, ובכל מקרה אחר <code>IfNotPresent</code>. לכן אם מישהו דוחף שוב את אותו tag, ה-nodes שכבר יש להם את הישן פשוט <em>לא</em> מושכים אותו, בלי שום הודעה.</p>
<p><strong>16. ResourceQuota ו-LimitRange לכל namespace.</strong> LimitRange נותן requests ו-limits כברירת מחדל לקונטיינרים ששכחו אותם. זה חשוב כי Pods מסוג BestEffort מפונים ראשונים, והם גם השכנים הכי רועשים. ResourceQuota מגביל את הסך של צוות, כך ש-HPA שהשתולל או לולאה של CronJob לא יאכלו את ה-cluster.</p>
<p>זכור את המלכודת כאן: דחיות של quota מופיעות על ה-ReplicaSet (<code>kubectl describe rs</code>) ולא על שום Pod, כי ה-Pod אף פעם לא נוצר.</p>
<p>איך תשים לב לכל זה ב-cluster שרץ? פשוט תשאל אותו.</p>`
      }
    },
    {
      h: { en: "Secrets 17-20: kubectl like an expert", he: "סודות 17-20: kubectl כמו מומחה" },
      body: {
        en: `<p><strong>17. Ask the API for exactly what you need.</strong> Most people read whatever <code>kubectl get</code> prints. Sorting, custom columns and jsonpath let you ask a question and get an answer. These four commands check the secrets above in a live cluster:</p>
<pre># Pods that restarted the most, cluster-wide
kubectl get pods -A --sort-by='.status.containerStatuses[0].restartCount' | tail -5

# Which node and image is each replica on?
kubectl get pods -l app=api -o custom-columns=POD:.metadata.name,NODE:.spec.nodeName,IMAGE:.spec.containers[0].image

# Every container's last termination reason (find hidden OOMKills)
kubectl get pods -A -o jsonpath='{range .items[*]}{.metadata.namespace}/{.metadata.name}{"\\t"}{.status.containerStatuses[*].lastState.terminated.reason}{"\\n"}{end}' | grep OOM

# Node allocatable vs what's requested
kubectl describe nodes | grep -A6 'Allocated resources'</pre>
<p>The second one, for example, shows in two seconds if all your replicas sit on one node, or if two of them run different images.</p>
<p><strong>18. Events for one object, live.</strong> <code>kubectl events --for pod/api-7d9f-x2k4p --watch</code> shows only that object's events, in time order. Events expire after about an hour by default, so ship them to your log backend if you want them in tomorrow's postmortem.</p>
<p><strong>19. Debug the node without SSH.</strong> Run <code>kubectl debug node/NODE -it --image=busybox:1.36</code> and then <code>chroot /host</code>. You get the kubelet logs, <code>crictl ps</code>, the disk and dmesg, with no bastion and no SSH keys. For the kubelet's own view of per-Pod usage and ephemeral storage, there is <code>kubectl get --raw /api/v1/nodes/NODE/proxy/stats/summary</code>.</p>
<p><strong>20. Preview before you change, verify who can.</strong> <code>kubectl diff -f deploy.yaml</code> shows the exact change against the live object. <code>kubectl apply --dry-run=server</code> runs the admission webhooks and the validation without saving anything. And <code>kubectl auth can-i delete pods -n shop --as=system:serviceaccount:shop:ci</code> answers an RBAC question in one line. Above all, know your context: a prompt that shows the current cluster and namespace has prevented more outages than any policy engine.</p>
<blockquote>💡 Real world: the expert habit behind all 20 secrets is the same: don't trust the YAML you meant to apply, check what the cluster actually did. Two-second commands like custom-columns, events --for and diff are how experts stay right.</blockquote>
<p>So what do you tell the first team? Start with the three things that hurt them: a preStop sleep and the right timeouts for the 502s, a look at throttling for the p99, and a liveness probe that doesn't touch the database. The rest can go in one at a time. The mechanics behind them are in <a href="#/lesson/k8s-resources">requests and limits</a> and in <a href="#/lesson/k8s-probes">probes and graceful shutdown</a>.</p>`,
        he: `<p><strong>17. מבקשים מה-API בדיוק את מה שצריך.</strong> רוב האנשים קוראים את מה ש-<code>kubectl get</code> מדפיס. מיון, עמודות מותאמות ו-jsonpath מאפשרים לשאול שאלה ולקבל תשובה. ארבע הפקודות האלה בודקות את הסודות שלמעלה ב-cluster חי:</p>
<pre># Pods that restarted the most, cluster-wide
kubectl get pods -A --sort-by='.status.containerStatuses[0].restartCount' | tail -5

# Which node and image is each replica on?
kubectl get pods -l app=api -o custom-columns=POD:.metadata.name,NODE:.spec.nodeName,IMAGE:.spec.containers[0].image

# Every container's last termination reason (find hidden OOMKills)
kubectl get pods -A -o jsonpath='{range .items[*]}{.metadata.namespace}/{.metadata.name}{"\\t"}{.status.containerStatuses[*].lastState.terminated.reason}{"\\n"}{end}' | grep OOM

# Node allocatable vs what's requested
kubectl describe nodes | grep -A6 'Allocated resources'</pre>
<p>השנייה, למשל, מראה תוך שתי שניות אם כל ה-replicas שלך יושבים על node אחד, או אם שניים מהם מריצים images שונים.</p>
<p><strong>18. Events של אובייקט אחד, בזמן אמת.</strong> <code>kubectl events --for pod/api-7d9f-x2k4p --watch</code> מראה רק את ה-events של האובייקט הזה, לפי סדר הזמן. Events נמחקים אחרי בערך שעה כברירת מחדל, אז שלח אותם למערכת הלוגים אם אתה רוצה אותם ב-postmortem של מחר.</p>
<p><strong>19. מדבגים את ה-node בלי SSH.</strong> מריצים <code>kubectl debug node/NODE -it --image=busybox:1.36</code> ואז <code>chroot /host</code>. מקבלים את הלוגים של ה-kubelet, את <code>crictl ps</code>, את הדיסק ואת dmesg, בלי bastion ובלי מפתחות SSH. למבט של ה-kubelet עצמו על השימוש של כל Pod ועל ה-ephemeral storage יש את <code>kubectl get --raw /api/v1/nodes/NODE/proxy/stats/summary</code>.</p>
<p><strong>20. רואים לפני שמשנים, ובודקים מי מורשה.</strong> <code>kubectl diff -f deploy.yaml</code> מראה את השינוי המדויק מול האובייקט החי. <code>kubectl apply --dry-run=server</code> מריץ את ה-admission webhooks ואת ה-validation בלי לשמור כלום. ו-<code>kubectl auth can-i delete pods -n shop --as=system:serviceaccount:shop:ci</code> עונה על שאלת RBAC בשורה אחת. ומעל הכול, דע באיזה context אתה: prompt שמראה את ה-cluster וה-namespace הנוכחיים מנע יותר השבתות מכל policy engine.</p>
<blockquote>💡 מהשטח: ההרגל שמאחורי כל 20 הסודות הוא אותו הרגל: לא סומכים על ה-YAML שהתכוונת להחיל, בודקים מה הקלאסטר באמת עשה. פקודות של שתי שניות כמו custom-columns, ה-events --for וה-diff הן הדרך שבה מומחים נשארים צודקים.</blockquote>
<p>אז מה אומרים לצוות הראשון? מתחילים משלושת הדברים שכאבו לו: preStop sleep ו-timeouts בסדר הנכון בשביל ה-502, מבט על throttling בשביל ה-p99, ו-liveness probe שלא נוגע ב-DB. את השאר אפשר להכניס אחד אחד. המנגנונים שמאחוריהם מוסברים בשיעורים על <a href="#/lesson/k8s-resources">requests ו-limits</a> ועל <a href="#/lesson/k8s-probes">probes ו-graceful shutdown</a>.</p>`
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
  intro: {
    en: `<p>Two change requests arrive before lunch. One flips a feature flag for 5% of the users. The other drops a database column that "nobody uses anymore". A new engineer studies both with the same worried care. The veteran at the next desk approves the first in ten seconds, and then spends an hour on the second.</p>
<p>From the outside this looks like intuition. It's mostly a small set of questions, asked so often that they became a habit. In this lesson we'll take them apart: how to decide when to move fast, how to see a failure before it happens, where to look first when something breaks, how to check a claim with a bit of arithmetic, and how to behave when you don't know. By the end you should be able to say what the veteran was asking during that hour.</p>`,
    he: `<p>שתי בקשות לשינוי מגיעות לפני הצהריים. אחת מעבירה feature flag ל-5% מהמשתמשים. השנייה מוחקת עמודה ב-DB ש"אף אחד כבר לא משתמש בה". מהנדס חדש בוחן את שתיהן באותה זהירות מודאגת. המהנדס הוותיק שלידו מאשר את הראשונה תוך עשר שניות, ואז יושב שעה על השנייה.</p>
<p>מבחוץ זה נראה כמו אינטואיציה. זה בעיקר אוסף קטן של שאלות, שנשאלו כל כך הרבה פעמים עד שהפכו להרגל. בשיעור הזה נפרק אותן: איך מחליטים מתי לזוז מהר, איך רואים כשל לפני שהוא קורה, איפה מסתכלים קודם כשמשהו נשבר, איך בודקים טענה עם קצת חשבון, ואיך מתנהגים כשלא יודעים. בסוף תוכל לומר מה המהנדס הוותיק שאל את עצמו באותה שעה.</p>`
  },
  analogy: {
    en: "An experienced mountain guide doesn't climb faster than the beginner; she decides better. Before every step she asks: if this goes wrong, who falls and how far (blast radius)? Can I climb back down from here (reversibility)? If the weather turns, what happens to the group two hours later (second-order effects)? Most accidents happen on easy terrain to tired people (base rates). And when she doesn't know the route, she says so and stops to check the map.",
    he: "מדריכת הרים מנוסה לא מטפסת מהר יותר מהמתחיל; היא מחליטה טוב יותר. לפני כל צעד היא שואלת: אם זה משתבש, מי נופל ומאיזה גובה (blast radius)? אפשר לרדת חזרה מכאן (הפיכות)? אם מזג האוויר מתהפך, מה קורה לקבוצה שעתיים אחר כך (השפעות מסדר שני)? רוב התאונות קורות בשטח קל לאנשים עייפים (שיעורי בסיס). וכשהיא לא מכירה את המסלול, היא אומרת את זה ועוצרת לבדוק במפה."
  },
  sections: [
    {
      h: { en: "Blast radius and reversibility: the two questions before any change", he: "Blast radius והפיכות: שתי השאלות לפני כל שינוי" },
      body: {
        en: `<p>Experts move fast on most things and slow on a few. The skill is knowing which is which, and two questions decide it.</p>
<p>The first is about the <strong>blast radius</strong>: if this is wrong, who is hurt? It may be one Pod, one tenant, one region or every customer. A config change to a global load balancer has a blast radius of "everyone". A change behind a feature flag at 1% has "1% of the users for a few minutes".</p>
<p>The second is about <strong>reversibility</strong>: if it's wrong, how fast can I undo it, and does undoing it restore everything? Amazon calls these two-way and one-way doors. Through a two-way door you can walk back. Here are some common changes sorted this way; look at how the handling follows from the door, not from how scary the change sounds:</p>
<table>
<tr><th>Change</th><th>Door</th><th>How experts handle it</th></tr>
<tr><td>Feature flag flip, Deployment image change</td><td>Two-way (undo in a minute)</td><td>Move fast, canary, watch the SLO, roll back on doubt</td></tr>
<tr><td>Scaling a node pool, changing an HPA target</td><td>Two-way</td><td>Just do it, with a note in the channel</td></tr>
<tr><td>DROP COLUMN, deleting a bucket, rotating a KMS key and destroying the old one</td><td>One-way (data is gone)</td><td>Slow down: expand/contract migration, backups verified, a second pair of eyes, do it in two steps days apart</td></tr>
<tr><td>Changing a public API contract, DNS TTL to 1 week</td><td>Effectively one-way (clients and caches outside your control)</td><td>Versioning, deprecation windows, lower the TTL days before</td></tr>
</table>
<p>That explains the veteran. The flag can be flipped back in a minute, while a dropped column doesn't come back when you roll back the code.</p>
<p>The real expert move is to <strong>turn one-way doors into two-way doors</strong>. Rename instead of deleting, stop writing before you drop, keep the old version deployable, ship behind a flag, migrate 1% of the tenants first. In the same spirit you can shrink the blast radius by design, with cells, per-AZ rollouts and canaries.</p>
<blockquote>💡 Real world: many of the largest public cloud outages started as routine changes with a global blast radius: a config pushed to every region at once, a command with a typo that removed more capacity than intended. Their postmortems almost always end with the same fixes: staged rollouts, rate limits on the tool itself, and smaller blast radius per step.</blockquote>
<p>These two questions assume that you know what could go wrong. How do you find that out in advance?</p>`,
        he: `<p>מומחים זזים מהר ברוב הדברים ולאט בכמה מהם. המיומנות היא לדעת מה זה מה, ושתי שאלות מכריעות.</p>
<p>הראשונה היא על ה-<strong>blast radius</strong>: אם זה שגוי, למי זה כואב? אולי ל-Pod אחד, אולי ל-tenant אחד, ל-region אחד או לכל הלקוחות. לשינוי config ב-load balancer גלובלי יש blast radius של "כולם". לשינוי מאחורי feature flag ב-1% יש blast radius של "1% מהמשתמשים לכמה דקות".</p>
<p>השנייה היא על <strong>הפיכות</strong>: אם זה שגוי, כמה מהר אפשר לבטל, והאם הביטול מחזיר הכול? ב-Amazon קוראים לזה דלתות דו-כיווניות וחד-כיווניות. דרך דלת דו-כיוונית אפשר לחזור. הנה כמה שינויים נפוצים ממוינים ככה. שים לב שהטיפול נגזר מהדלת, ולא מכמה מפחיד השינוי נשמע:</p>
<table>
<tr><th>שינוי</th><th>דלת</th><th>איך מומחים מטפלים</th></tr>
<tr><td>החלפת feature flag, שינוי image ב-Deployment</td><td>דו-כיוונית (ביטול תוך דקה)</td><td>זזים מהר, canary, מסתכלים על ה-SLO, rollback בכל ספק</td></tr>
<tr><td>הגדלת node pool, שינוי יעד של HPA</td><td>דו-כיוונית</td><td>פשוט עושים, עם הודעה בערוץ</td></tr>
<tr><td>DROP COLUMN, מחיקת bucket, החלפת מפתח KMS והשמדת הישן</td><td>חד-כיוונית (הנתונים נעלמו)</td><td>מאטים: migration בשיטת expand/contract, גיבויים מאומתים, זוג עיניים נוסף, ובשני שלבים בהפרש של ימים</td></tr>
<tr><td>שינוי חוזה של API ציבורי, TTL של DNS לשבוע</td><td>בפועל חד-כיוונית (לקוחות ו-caches מחוץ לשליטתך)</td><td>גרסאות, חלונות deprecation, הורדת ה-TTL כמה ימים לפני</td></tr>
</table>
<p>זה מסביר את המהנדס הוותיק. את ה-flag אפשר להחזיר תוך דקה, ועמודה שנמחקה לא חוזרת כשעושים rollback לקוד.</p>
<p>המהלך האמיתי של מומחה הוא <strong>להפוך דלתות חד-כיווניות לדו-כיווניות</strong>. משנים שם במקום למחוק, מפסיקים לכתוב לפני שמוחקים, שומרים את הגרסה הישנה מוכנה ל-deploy, משחררים מאחורי flag, ומעבירים קודם 1% מה-tenants. באותה רוח אפשר להקטין את ה-blast radius כבר בתכנון, עם cells, rollouts לפי AZ ו-canaries.</p>
<blockquote>💡 מהשטח: הרבה מההשבתות הגדולות בעננים הציבוריים התחילו כשינויים שגרתיים עם blast radius גלובלי: config שנדחף לכל ה-regions בבת אחת, פקודה עם טעות הקלדה שהורידה יותר קיבולת ממה שהתכוונו. ה-postmortems שלהן כמעט תמיד נגמרים באותם תיקונים: rollouts בשלבים, הגבלת קצב על הכלי עצמו, ו-blast radius קטן יותר בכל צעד.</blockquote>
<p>שתי השאלות האלה מניחות שאתה יודע מה יכול להשתבש. איך מגלים את זה מראש?</p>`
      }
    },
    {
      h: { en: "Inversion, second-order effects and first principles", he: "היפוך, השפעות מסדר שני ועקרונות ראשונים" },
      body: {
        en: `<p>By turning the question around. This is called <strong>inversion</strong>. If you ask "will this design work?", everyone says yes. Ask instead: "it's six months from now and this caused a SEV1. What happened?". This exercise, a pre-mortem, brings up the failure modes people are too polite to mention: the single NAT gateway, the cron that assumes one replica, the cert nobody owns.</p>
<p>The next question is "and then what?", because of <strong>second-order effects</strong>. Most infra disasters are a sensible local action with a bad second step. Four of them come back again and again:</p>
<ul>
<li><strong>Retries amplify.</strong> Three layers that each try 3 times turn one failing call into 3 × 3 × 3 = 27 calls to a backend that is already struggling. Retry at one layer only, with exponential backoff, jitter and a retry budget.</li>
<li><strong>Autoscaling moves the bottleneck.</strong> The HPA doubles the API from 20 to 40 Pods, and each holds a pool of 20 DB connections. Postgres with <code>max_connections=500</code> now sees 800 attempts and starts refusing everyone.</li>
<li><strong>Timers synchronize.</strong> A cache with a fixed 60 min TTL, warmed at deploy time, expires everywhere at once an hour later, and the stampede hits the database. Add jitter to TTLs.</li>
<li><strong>Failover doubles the load.</strong> Losing one of two AZs sends 100% of the traffic to the survivor. If each AZ ran at 70%, the survivor needs 140%.</li>
</ul>
<p>In all four, the person who made the change was right about the first step. The third habit protects you from being wrong about the first step too: <strong>first principles</strong>, which means reasoning from the numbers and not from analogy. "Kafka is for scale, so we need Kafka" is an analogy. "We have 300 events per second of 1 KB, which is 300 KB/s, and one Postgres table handles that with room for 50x" starts from the quantities that matter: requests per second, bytes, latency budget, failure rate. Let the numbers choose the architecture.</p>
<blockquote>⚠️ Production tip: in every design review, ask one inversion question ("what's the first thing that breaks at 10x?") and one second-order question ("when this fails over, what gets the extra load?"). Two questions, asked every time, catch a surprising share of future incidents.</blockquote>
<p>This is how you look at a system before it breaks. What about the one that is already broken, or just strange?</p>`,
        he: `<p>הופכים את השאלה, ולכן קוראים לזה <strong>היפוך</strong>. אם תשאל "התכנון הזה יעבוד?", כולם יענו כן. שאל במקום זה: "עברו שישה חודשים וזה גרם ל-SEV1. מה קרה?". התרגיל הזה, pre-mortem, מעלה את מצבי הכשל שאנשים מנומסים מדי להזכיר: ה-NAT gateway היחיד, ה-cron שמניח שיש replica אחד, התעודה שאין לה בעלים.</p>
<p>השאלה הבאה היא "ומה אז?", בגלל <strong>השפעות מסדר שני</strong>. רוב אסונות התשתית הם פעולה מקומית הגיונית עם צעד שני גרוע. ארבעה כאלה חוזרים שוב ושוב:</p>
<ul>
<li><strong>Retries מגבירים.</strong> שלוש שכבות שכל אחת מנסה 3 פעמים הופכות קריאה אחת שנכשלת ל-27 קריאות (3 × 3 × 3) אל backend שכבר נאבק. עושים retry בשכבה אחת בלבד, עם exponential backoff, jitter ו-retry budget.</li>
<li><strong>Autoscaling מזיז את צוואר הבקבוק.</strong> ה-HPA מכפיל את ה-API מ-20 ל-40 Pods, וכל אחד מחזיק pool של 20 חיבורי DB. Postgres עם <code>max_connections=500</code> רואה עכשיו 800 ניסיונות ומתחיל לסרב לכולם.</li>
<li><strong>טיימרים מסתנכרנים.</strong> cache עם TTL קבוע של 60 דקות, שהתחמם בזמן ה-deploy, פג בכל המקומות בבת אחת שעה אחר כך, וההסתערות פוגעת ב-DB. מוסיפים jitter ל-TTL.</li>
<li><strong>Failover מכפיל את העומס.</strong> כשמאבדים אחד משני AZs, כל התעבורה (100%) עוברת לשורד. אם כל AZ רץ ב-70%, השורד צריך 140%.</li>
</ul>
<p>בכל הארבעה, מי שעשה את השינוי צדק לגבי הצעד הראשון. ההרגל השלישי מגן עליך גם מטעות בצעד הראשון: <strong>עקרונות ראשונים</strong>, כלומר לחשוב מהמספרים ולא מאנלוגיה. "Kafka זה בשביל scale, אז צריך Kafka" זו אנלוגיה. "יש לנו 300 events בשנייה של 1 KB, כלומר 300 KB/s, וטבלה אחת ב-Postgres מחזיקה את זה עם מרווח של פי 50" מתחיל מהכמויות שחשובות: בקשות בשנייה, בייטים, תקציב latency ושיעור כשלים. תן למספרים לבחור את הארכיטקטורה.</p>
<blockquote>⚠️ טיפ לפרודקשן: בכל design review, תשאל שאלת היפוך אחת ("מה הדבר הראשון שנשבר בפי 10?") ושאלה אחת מסדר שני ("כשזה עושה failover, מי מקבל את העומס הנוסף?"). שתי שאלות, בכל פעם, תופסות חלק מפתיע מהתקלות העתידיות.</blockquote>
<p>ככה מסתכלים על מערכת לפני שהיא נשברת. ומה עם מערכת שכבר שבורה, או סתם מוזרה?</p>`
      }
    },
    {
      h: { en: "Chesterton's fence, Hanlon's razor, base rates, and 'it's always DNS'", he: "הגדר של צ'סטרטון, התער של הנלון, שיעורי בסיס, ו'זה תמיד DNS'" },
      body: {
        en: `<p>Start with the strange one. You find an odd iptables rule, a <code>sleep 3</code> in a startup script, a hard-coded <code>ndots:2</code>. The junior deletes it because it looks pointless. <strong>Chesterton's fence</strong> says: don't remove a fence until you know why it was put there. So first run <code>git log -S 'sleep 3'</code> and <code>git blame</code>, read the linked ticket, ask in the team channel. Often it's a scar from an old incident. If you can't find the reason, treat the removal as a one-way door: behind a flag, in one place first, with a way back.</p>
<p>Now the broken one. Before you decide who did this, remember <strong>Hanlon's razor</strong>: "never attribute to malice what is adequately explained by mistakes". When traffic spikes and connections drop, check the deploy, the retry loop and the misconfigured client before you declare a DDoS. When another team's change broke you, assume they didn't know you depended on it, because they almost certainly didn't. This keeps incidents technical instead of political, and it's usually correct.</p>
<p>And where should you look first? <strong>Base rates</strong> answer that: rare causes are rare. A rough order of what actually breaks production is a recent change (deploy, config, flag), a dependency, capacity (disk, connections, quotas, memory), expired things (certs, tokens, credentials) and DNS. Far behind them come the kernel bug, the compiler bug and the cosmic ray. Check the common causes first, even when the exotic theory is more interesting.</p>
<p>DNS is on that list, and <strong>"it's always DNS"</strong> is a joke with a useful lesson inside. DNS sits under everything, caches answers for a TTL you forgot about, and fails in ways that look like application bugs. The lesson isn't to blame it. It's to <em>prove</em> the foundations instead of assuming them: resolve the name from the Pod, check the cert from the client side, and confirm the config the process actually loaded (<code>/proc/PID/environ</code>, the mounted file, the running flag value).</p>
<blockquote>💡 Real world: a team spent a day convinced they were under attack because a partner's traffic tripled overnight. The partner had shipped a client with no backoff that retried every failed call in a tight loop. One email fixed it; a WAF rule would have blocked a paying customer.</blockquote>
<p>"Tripled overnight" is a number, and numbers are what the next habit is about.</p>`,
        he: `<p>נתחיל מהמוזרה. אתה מוצא חוק iptables משונה, <code>sleep 3</code> בסקריפט עלייה, <code>ndots:2</code> שמקודד קשיח. הג'וניור מוחק, כי זה נראה מיותר. <strong>הגדר של צ'סטרטון</strong> אומרת: אל תסיר גדר לפני שאתה יודע למה שמו אותה. לכן קודם מריצים <code>git log -S 'sleep 3'</code> ו-<code>git blame</code>, קוראים את הטיקט המקושר ושואלים בערוץ של הצוות. הרבה פעמים זו צלקת מתקלה ישנה. אם אי אפשר למצוא את הסיבה, מתייחסים להסרה כמו לדלת חד-כיוונית: מאחורי flag, קודם במקום אחד, עם דרך חזרה.</p>
<p>עכשיו השבורה. לפני שמחליטים מי עשה את זה, זכור את <strong>התער של הנלון</strong>: "אל תייחס לזדון את מה שאפשר להסביר בטעות". כשהתעבורה קופצת וחיבורים נופלים, בודקים את ה-deploy, את לולאת ה-retry ואת הלקוח שמוגדר לא נכון לפני שמכריזים על DDoS. כששינוי של צוות אחר שבר אותך, תניח שהם לא ידעו שאתה תלוי בהם, כי כמעט בטוח שלא ידעו. זה שומר על התקלה טכנית ולא פוליטית, ובדרך כלל זה גם נכון.</p>
<p>ואיפה מסתכלים קודם? על זה עונים <strong>שיעורי בסיס</strong>: סיבות נדירות הן נדירות. סדר גס של מה שבאמת שובר פרודקשן הוא שינוי אחרון (deploy, config, flag), תלות, קיבולת (דיסק, חיבורים, quotas, זיכרון), דברים שפגו (תעודות, tokens, credentials) ו-DNS. הרבה אחריהם מגיעים הבאג ב-kernel, הבאג בקומפיילר והקרן הקוסמית. בודקים קודם את הסיבות הנפוצות, גם כשהתיאוריה האקזוטית מעניינת יותר.</p>
<p>DNS נמצא ברשימה הזאת, ובבדיחה <strong>"זה תמיד DNS"</strong> מסתתר לקח שימושי. DNS יושב מתחת לכל דבר, שומר תשובות ל-TTL ששכחת ממנו, ונכשל בצורות שנראות כמו באגים באפליקציה. הלקח הוא לא להאשים אותו. הלקח הוא <em>להוכיח</em> את היסודות במקום להניח אותם: לפענח את השם מתוך ה-Pod, לבדוק את התעודה מהצד של הלקוח, ולוודא את ה-config שהתהליך באמת טען (<code>/proc/PID/environ</code>, הקובץ שעשו לו mount, הערך של ה-flag שרץ).</p>
<blockquote>💡 מהשטח: צוות בילה יום שלם בטוח שהוא תחת מתקפה כי התעבורה של שותף עסקי שולשה בלילה. השותף שחרר לקוח בלי backoff שניסה שוב כל קריאה שנכשלה בלולאה צפופה. מייל אחד פתר את זה; חוק WAF היה חוסם לקוח משלם.</blockquote>
<p>"שולשה בלילה" זה מספר, ומספרים הם הנושא של ההרגל הבא.</p>`
      }
    },
    {
      h: { en: "Estimation and Little's law: numbers in your head", he: "הערכות וחוק Little: מספרים בראש" },
      body: {
        en: `<p>Experts estimate before they measure, so they know which measurement would surprise them. The most useful formula for this is <strong>Little's law</strong>. It connects three things: how fast requests arrive, how long each one stays, and how many are inside at the same time. Compare the two lines at the bottom:</p>
<pre>L = λ × W
in-flight requests = arrival rate × time each request spends in the system

2,000 req/s × 0.050 s  = 100 requests in flight
2,000 req/s × 1.000 s  = 2,000 requests in flight   (same traffic, latency went to 1 s)</pre>
<p>The traffic is the same in both, and that explains a whole class of outages. Nothing changed in the traffic, a dependency got slow, and suddenly every thread pool, connection pool and memory budget that was sized for 100 concurrent requests has to hold 2,000.</p>
<p>You can use the same law to size a pool. A service that does 400 DB queries per second, 5 ms each, needs about 400 × 0.005 = 2 busy connections on average. A pool of 10 per Pod is plenty, and 100 per Pod just hurts the database.</p>
<p>Other estimates need only multiplication. Each of these takes about 30 seconds on the back of an envelope, and each one can end a long argument:</p>
<table>
<tr><th>Question</th><th>Estimate</th></tr>
<tr><td>Log volume per day?</td><td>2,000 req/s × 1 KB × 86,400 s ≈ 173 GB/day, about 5 TB a month before compression</td></tr>
<tr><td>Can one Postgres handle the writes?</td><td>500 inserts/s of 2 KB is 1 MB/s; yes, by a wide margin</td></tr>
<tr><td>How long to copy the database?</td><td>2 TB at a sustained 200 MB/s ≈ 10,000 s ≈ 3 hours, so not inside a 30 min maintenance window</td></tr>
<tr><td>Monthly requests from a daily peak?</td><td>1 day ≈ 10^5 s; 1 month ≈ 2.6 × 10^6 s; average is often about a third to half of peak</td></tr>
</table>
<blockquote>💡 Real world: a quick estimate is also a lie detector. If a dashboard says the service handles 50,000 req/s on 3 small Pods with 200 ms latency, Little's law says 10,000 requests in flight across 3 Pods. Before believing it, check whether the metric counts something else (health checks, retries, a wrong unit).</blockquote>
<p>Numbers, doors, fences: all of these help you to be right. The last habits are about the minutes when you aren't sure that you are.</p>`,
        he: `<p>מומחים מעריכים לפני שהם מודדים, כדי לדעת איזו מדידה תפתיע אותם. הנוסחה הכי שימושית לזה היא <strong>חוק Little</strong>. היא מחברת שלושה דברים: כמה מהר בקשות מגיעות, כמה זמן כל אחת נשארת, וכמה נמצאות בפנים באותו זמן. השווה בין שתי השורות התחתונות:</p>
<pre>L = λ × W
in-flight requests = arrival rate × time each request spends in the system

2,000 req/s × 0.050 s  = 100 requests in flight
2,000 req/s × 1.000 s  = 2,000 requests in flight   (same traffic, latency went to 1 s)</pre>
<p>התעבורה זהה בשתיהן, וזה מסביר משפחה שלמה של השבתות. שום דבר לא השתנה בתעבורה, תלות אחת נהייתה איטית, ופתאום כל thread pool, כל connection pool וכל תקציב זיכרון שתוכנן ל-100 בקשות במקביל צריך להחזיק 2,000.</p>
<p>באותו חוק אפשר לקבוע גודל ל-pool. שירות שעושה 400 שאילתות DB בשנייה, 5 ms כל אחת, צריך בממוצע 2 חיבורים תפוסים (400 × 0.005). pool של 10 לכל Pod זה בשפע, ו-100 לכל Pod רק פוגע ב-DB.</p>
<p>הערכות אחרות דורשות רק כפל. כל אחת מאלה לוקחת בערך 30 שניות על גב מעטפה, וכל אחת יכולה לסיים ויכוח ארוך:</p>
<table>
<tr><th>שאלה</th><th>הערכה</th></tr>
<tr><td>כמה לוגים ביום?</td><td>2,000 req/s × 1 KB × 86,400 s ≈ 173 GB ליום, בערך 5 TB לחודש לפני דחיסה</td></tr>
<tr><td>Postgres אחד יעמוד בכתיבות?</td><td>500 inserts בשנייה של 2 KB זה 1 MB/s; כן, בפער גדול</td></tr>
<tr><td>כמה זמן להעתיק את ה-DB?</td><td>2 TB בקצב יציב של 200 MB/s ≈ 10,000 שניות ≈ 3 שעות, כלומר לא בתוך חלון תחזוקה של 30 דקות</td></tr>
<tr><td>כמה בקשות בחודש לפי שיא יומי?</td><td>יום ≈ 10^5 שניות; חודש ≈ 2.6 × 10^6 שניות; הממוצע הוא הרבה פעמים שליש עד חצי מהשיא</td></tr>
</table>
<blockquote>💡 מהשטח: הערכה מהירה היא גם גלאי שקרים. אם דשבורד אומר שהשירות מטפל ב-50,000 req/s על 3 Pods קטנים עם latency של 200 ms, חוק Little אומר 10,000 בקשות במקביל על 3 Pods. לפני שמאמינים, בודקים אם המטריקה סופרת משהו אחר (health checks, retries, יחידה שגויה).</blockquote>
<p>מספרים, דלתות, גדרות: כל אלה עוזרים לך לצדוק. ההרגלים האחרונים הם לדקות שבהן אתה לא בטוח שאתה צודק.</p>`
      }
    },
    {
      h: { en: "\"I don't know yet\", writing it down, and staying calm", he: "\"אני עוד לא יודע\", לכתוב הכול, ולהישאר רגוע" },
      body: {
        en: `<p>In a crisis people look for someone to trust, and what earns that trust isn't a technical trick. It begins with a sentence: <strong>"I don't know yet, and here's how I'll find out."</strong> Experts separate what they know from what they believe and what they're guessing, and they say so: "Confirmed: errors only in eu-west-1. Likely: the payments rollout. Not yet checked: DNS." A confident wrong answer costs more than an honest "not yet", because people act on it.</p>
<p>Not knowing doesn't mean not acting. <strong>Calibrated confidence</strong> sounds like this: "I'm 80% sure it's the rollout. Rolling back is cheap, so let's do it while we keep looking." A probability together with the cost of being wrong gives a good decision even without certainty.</p>
<p>Then <strong>write it down</strong>: the incident timeline, design decisions with the alternatives you rejected and why, a runbook step after every manual fix. Memory is the least reliable storage in the company, and you at 3 AM are a different, tired person.</p>
<p>It's also possible to be <strong>calm on purpose</strong>. Panic narrows attention to one theory, and a few concrete habits work against it. Say the current state out loud every 15 minutes. Keep one person on the keyboard and one thinking. Before any destructive command, take ten seconds to read it back. Hand over when you've been at it for hours.</p>
<p>Finally, <strong>ask for help early</strong>. Bringing in the database expert at minute 10 is professional; at minute 90 it's an extra hour of outage. Experts escalate without ego, because the goal is the system and not looking smart.</p>
<blockquote>💡 Real world: in postmortems, the turning point is rarely a brilliant insight. It's usually someone saying "wait, let's write down what we actually know", after which the team notices that the theory everyone was chasing contradicts a fact already in the channel.</blockquote>
<p>So what did the veteran ask during that hour about the column? Who is hurt if somebody still reads it, and can we get the data back? Why was it added, and who would know? What breaks a week later, when a monthly job runs? Can we rename it first, wait, and only then drop it? None of these questions needs twenty years of experience. You can start with the first two on your next change. To practice them under pressure, continue with <a href="#/lesson/rel-incident-management">incident management</a>, and for more on what Little's law does to latency, see <a href="#/lesson/staff-queueing-tail-latency">queueing and tail latency</a>.</p>`,
        he: `<p>במשבר אנשים מחפשים מישהו לסמוך עליו, ומה שקונה את האמון הזה הוא לא טריק טכני. זה מתחיל במשפט: <strong>"אני עוד לא יודע, וככה אגלה."</strong> מומחים מפרידים בין מה שהם יודעים, מה שהם מאמינים ומה שהם מנחשים, ואומרים את זה: "מאומת: שגיאות רק ב-eu-west-1. סביר: ה-rollout של payments. עוד לא נבדק: ה-DNS." תשובה שגויה ובטוחה בעצמה עולה יותר מ"עוד לא" כן, כי אנשים פועלים לפיה.</p>
<p>לא לדעת זה לא אומר לא לפעול. <strong>ביטחון מכויל</strong> נשמע ככה: "אני בטוח ב-80% שזה ה-rollout. לעשות rollback זה זול, אז נעשה את זה ובינתיים נמשיך לחפש." הסתברות ביחד עם המחיר של טעות נותנות החלטה טובה גם בלי ודאות.</p>
<p>אחר כך <strong>כותבים הכול</strong>: ציר זמן של התקלה, החלטות תכנון עם החלופות שנדחו ולמה, וצעד ב-runbook אחרי כל תיקון ידני. הזיכרון הוא האחסון הכי לא אמין בחברה, ואתה של 3 בלילה הוא אדם אחר ועייף.</p>
<p>אפשר גם להיות <strong>רגוע בכוונה</strong>. פאניקה מצמצמת את תשומת הלב לתיאוריה אחת, וכמה הרגלים קונקרטיים עובדים נגדה. אומרים בקול את המצב הנוכחי כל 15 דקות. אחד על המקלדת ואחד חושב. לפני כל פקודה הרסנית לוקחים עשר שניות וקוראים אותה בקול. וכשאתה בזה כבר שעות, אתה מעביר את המקל.</p>
<p>ולבסוף, <strong>מבקשים עזרה מוקדם</strong>. להביא את מומחה ה-DB בדקה 10 זה מקצועי; בדקה 90 זו שעה נוספת של השבתה. מומחים מסלימים בלי אגו, כי המטרה היא המערכת ולא להיראות חכם.</p>
<blockquote>💡 מהשטח: ב-postmortems, נקודת המפנה היא כמעט אף פעם לא תובנה גאונית. בדרך כלל זה מישהו שאומר "רגע, בואו נכתוב מה אנחנו באמת יודעים", ואז הצוות שם לב שהתיאוריה שכולם רדפו אחריה סותרת עובדה שכבר כתובה בערוץ.</blockquote>
<p>אז מה המהנדס הוותיק שאל באותה שעה על העמודה? למי יכאב אם מישהו עדיין קורא אותה, והאם אפשר להחזיר את הנתונים? למה הוסיפו אותה, ומי יכול לדעת? מה יישבר בעוד שבוע, כשירוץ job חודשי? אפשר קודם לשנות לה שם, לחכות, ורק אז למחוק? אף אחת מהשאלות האלה לא דורשת עשרים שנות ניסיון. אפשר להתחיל משתי הראשונות כבר בשינוי הבא שלך. כדי לתרגל אותן תחת לחץ, המשך אל <a href="#/lesson/rel-incident-management">ניהול תקלות</a>, וכדי להבין מה חוק Little עושה ל-latency, קרא את השיעור על <a href="#/lesson/staff-queueing-tail-latency">תורים ו-tail latency</a>.</p>`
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
  intro: {
    en: `<p>It's your first Monday on a new team. The wiki has 400 pages, half of them about a system that was replaced. In the afternoon two colleagues argue for an hour about whether a PodDisruptionBudget blocks a rollout, and in two weeks your name goes on the on-call schedule.</p>
<p>Nobody can teach you all of this in two weeks. What you can have is a way to learn: where to look for an answer you can trust, how to settle an argument with a small experiment, how to keep what you learned, and how to practice failure before it's real. We'll go through these habits one by one, and finish with a plan for the first week on any system you don't know.</p>`,
    he: `<p>יום ראשון הראשון שלך בצוות חדש. ב-wiki יש 400 עמודים, חצי מהם על מערכת שכבר הוחלפה. אחר הצהריים שני קולגות מתווכחים שעה אם PodDisruptionBudget חוסם rollout, ובעוד שבועיים השם שלך נכנס ללוח ה-on-call.</p>
<p>אף אחד לא יכול ללמד אותך את כל זה בשבועיים. מה שכן אפשר לקבל הוא דרך ללמוד: איפה מחפשים תשובה שאפשר לסמוך עליה, איך סוגרים ויכוח עם ניסוי קטן, איך שומרים את מה שלמדת, ואיך מתרגלים כשל לפני שהוא אמיתי. נעבור על ההרגלים האלה אחד אחד, ונסיים בתוכנית לשבוע הראשון על כל מערכת שאתה לא מכיר.</p>`
  },
  analogy: {
    en: "A pilot with 10,000 hours didn't get good by flying 10,000 smooth hours. She spent time in the simulator practicing engine failures on purpose, read accident reports from other airlines, kept a logbook, and when a new aircraft arrived she studied its manual and flew it with an instructor before carrying passengers. Experience is only the raw material; deliberate practice turns it into skill.",
    he: "טייסת עם 10,000 שעות טיסה לא נהייתה טובה מ-10,000 שעות שקטות. היא בילתה זמן בסימולטור ותרגלה כשלי מנוע בכוונה, קראה דוחות תאונות של חברות אחרות, ניהלה יומן טיסות, וכשמטוס חדש הגיע היא למדה את המדריך שלו וטסה בו עם מדריך לפני שהעלתה נוסעים. ניסיון הוא רק חומר הגלם; תרגול מכוון הופך אותו למיומנות."
  },
  sections: [
    {
      h: { en: "Go to the primary source: docs, release notes, the code", he: "הולכים למקור הראשוני: תיעוד, release notes, הקוד" },
      body: {
        en: `<p>Blog posts and forum answers are someone's summary of a version that may no longer exist. Experts go one level down, to the source itself. There are four of them, from the easiest to the most exact.</p>
<p>The first is <strong>the official docs for your exact version</strong>. Kubernetes, Postgres and most cloud docs are versioned, and a default that changed two releases ago may be the bug you're chasing. The second is <strong>release notes and changelogs</strong>. Read them before every upgrade, and search for "deprecated", "removed", "default" and "breaking". Kubernetes changelogs have an "Urgent Upgrade Notes" section for exactly this.</p>
<p>The third is <strong>the design documents</strong>: KEPs in Kubernetes, PEPs in Python, RFCs for protocols. They explain <em>why</em> something behaves the way it does, which is what you need in the weird cases.</p>
<p>The fourth is <strong>the source code that prints your error</strong>. It sounds like the hardest, and it's often the fastest way to understand a cryptic message. You don't have to understand the project, only to find the line. Here is how to do it in a local clone or directly on GitHub:</p>
<pre># in a local clone of the project
git clone --depth 1 https://github.com/kubernetes/kubernetes &amp;&amp; cd kubernetes
git grep -n "has unbound immediate PersistentVolumeClaims"
# or on GitHub
gh search code "has unbound immediate PersistentVolumeClaims" --repo kubernetes/kubernetes</pre>
<p>Now read the 30 lines around the match. They usually show the exact condition that triggered the message, which no doc spells out.</p>
<blockquote>💡 Real world: many "mysterious" production behaviors are documented defaults: the 30 s terminationGracePeriodSeconds, Postgres' 100 max_connections, an LB's 60 s idle timeout, the 1 hour events TTL. Experts know the defaults of the tools they run because they once read the reference page end to end.</blockquote>
<p>Sometimes the docs are silent or unclear, and two people read the same page differently. That's what happened with the argument about the PodDisruptionBudget.</p>`,
        he: `<p>פוסטים בבלוגים ותשובות בפורומים הם סיכום של מישהו לגרסה שאולי כבר לא קיימת. מומחים יורדים רמה אחת למטה, אל המקור עצמו. יש ארבעה כאלה, מהקל ביותר ועד המדויק ביותר.</p>
<p>הראשון הוא <strong>התיעוד הרשמי לגרסה המדויקת שלך</strong>. התיעוד של Kubernetes, של Postgres ושל רוב העננים מנוהל לפי גרסאות, וברירת מחדל שהשתנתה לפני שתי גרסאות יכולה להיות הבאג שאתה רודף אחריו. השני הוא <strong>release notes ו-changelogs</strong>. קוראים אותם לפני כל שדרוג, ומחפשים את המילים "deprecated", "removed", "default" וגם "breaking". ב-changelogs של Kubernetes יש חלק בשם "Urgent Upgrade Notes" בדיוק בשביל זה.</p>
<p>השלישי הוא <strong>מסמכי התכנון</strong>: KEPs של Kubernetes, PEPs של Python, RFCs של פרוטוקולים. הם מסבירים <em>למה</em> משהו מתנהג כמו שהוא מתנהג, וזה מה שצריך במקרים המוזרים.</p>
<p>הרביעי הוא <strong>קוד המקור שמדפיס את השגיאה שלך</strong>. זה נשמע הכי קשה, ולא פעם זו הדרך הכי מהירה להבין הודעה סתומה. לא צריך להבין את הפרויקט, רק למצוא את השורה. ככה עושים את זה ב-clone מקומי או ישירות ב-GitHub:</p>
<pre># in a local clone of the project
git clone --depth 1 https://github.com/kubernetes/kubernetes &amp;&amp; cd kubernetes
git grep -n "has unbound immediate PersistentVolumeClaims"
# or on GitHub
gh search code "has unbound immediate PersistentVolumeClaims" --repo kubernetes/kubernetes</pre>
<p>עכשיו קרא את 30 השורות שמסביב לתוצאה. הן בדרך כלל מראות את התנאי המדויק שהפעיל את ההודעה, ושום תיעוד לא מפרט אותו.</p>
<blockquote>💡 מהשטח: הרבה התנהגויות "מסתוריות" בפרודקשן הן ברירות מחדל מתועדות: 30 השניות של terminationGracePeriodSeconds, ה-100 של max_connections ב-Postgres, ה-idle timeout של 60 שניות ב-LB, ה-TTL של שעה ל-events. מומחים מכירים את ברירות המחדל של הכלים שהם מריצים, כי פעם קראו את עמוד ה-reference מתחילתו ועד סופו.</blockquote>
<p>לפעמים התיעוד שותק או לא ברור, ושני אנשים קוראים את אותו עמוד אחרת. זה מה שקרה בוויכוח על ה-PodDisruptionBudget.</p>`
      }
    },
    {
      h: { en: "Tiny reproductions beat long arguments", he: "שחזור קטן מנצח ויכוח ארוך" },
      body: {
        en: `<p>When two engineers argue about how something behaves, the expert says "let's try it", and builds a <strong>minimal reproduction</strong> in 10 minutes. A repro turns opinions into facts. It's also the best bug report you can hand to a vendor or an open-source project.</p>
<p>The reason people argue instead is that they think a repro is expensive. It isn't. Here are three cheap ones: a cluster you throw away, a slow network, and a server that is slow on purpose:</p>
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
<p>With the first block you could settle the argument right away: create a Deployment and a PDB, start a rollout, and watch. (PDBs apply to voluntary evictions such as drains, and not to a Deployment's own rolling update.) The second block shows how your app behaves on a bad network, and the third checks if the client timeout you configured really works.</p>
<p>A good repro is <strong>small</strong>: remove everything the bug doesn't need in order to appear. It's <strong>scripted</strong>, one command, so anyone can verify it. And it's <strong>versioned</strong>, with exact image tags and tool versions, since "works on 1.30, fails on 1.31" is itself the answer.</p>
<blockquote>⚠️ Production tip: keep a <code>repros/</code> folder in a personal or team repo. Six months later, when someone asks "does a PDB block a rollout?" or "what happens to in-flight requests on SIGTERM?", you rerun the script in a minute instead of re-learning it.</blockquote>
<p>That folder is the first example of a wider habit. What you learned today is worth much more if you can find it in six months.</p>`,
        he: `<p>כששני מהנדסים מתווכחים על איך משהו מתנהג, המומחה אומר "בואו ננסה", ובונה <strong>שחזור מינימלי</strong> תוך 10 דקות. שחזור הופך דעות לעובדות. הוא גם דוח הבאג הכי טוב שאפשר לתת לספק או לפרויקט קוד פתוח.</p>
<p>אנשים מתווכחים במקום זה כי נדמה להם ששחזור הוא יקר. הוא לא. הנה שלושה זולים: cluster שזורקים אחרי השימוש, רשת איטית, ושרת שאיטי בכוונה:</p>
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
<p>עם הבלוק הראשון אפשר היה לסגור את הוויכוח מיד: יוצרים Deployment ו-PDB, מתחילים rollout ומסתכלים. (PDB חל על evictions יזומים כמו drain, ולא על ה-rolling update של Deployment עצמו.) הבלוק השני מראה איך האפליקציה שלך מתנהגת ברשת גרועה, והשלישי בודק אם ה-timeout שהגדרת בלקוח באמת עובד.</p>
<p>שחזור טוב הוא <strong>קטן</strong>: מורידים כל מה שהבאג לא צריך כדי להופיע. הוא <strong>כתוב כסקריפט</strong>, פקודה אחת, כדי שכל אחד יוכל לאמת אותו. והוא <strong>נעול לגרסה</strong>, עם tags מדויקים של images וגרסאות של כלים, כי "עובד ב-1.30 ונכשל ב-1.31" הוא בעצמו התשובה.</p>
<blockquote>⚠️ טיפ לפרודקשן: תחזיק תיקיית <code>repros/</code> ב-repo אישי או של הצוות. בעוד חצי שנה, כשמישהו ישאל "PDB חוסם rollout?" או "מה קורה לבקשות שבדרך ב-SIGTERM?", תריץ את הסקריפט שוב בדקה במקום ללמוד הכול מחדש.</blockquote>
<p>התיקייה הזאת היא הדוגמה הראשונה להרגל רחב יותר. מה שלמדת היום שווה הרבה יותר אם תוכל למצוא אותו בעוד חצי שנה.</p>`
      }
    },
    {
      h: { en: "A learning log, a brag doc, and reading postmortems", he: "יומן למידה, brag doc, וקריאת postmortems" },
      body: {
        en: `<p>Experience only compounds if it's captured, and capturing it is cheap. The simplest form is a <strong>learning log</strong>, often called TIL ("today I learned"). Write one line per day or per incident: what surprised you, the command that answered it, and a link to the source. For example: <code>2026-11-03: kubectl logs deploy/X only reads ONE Pod; use -l app=X --prefix.</code> After a year you have hundreds of these, searchable, and they become lessons, runbooks and interview stories.</p>
<p>The second is a <strong>brag document</strong>, a running list of what you shipped, fixed, migrated and taught, with numbers: p99 from 900 ms to 180 ms, $14k a month saved, 40 pages a week down to 6. The name sounds like showing off. In practice it makes reviews and promotions honest, and it shows you which skills you've actually practiced.</p>
<p>The third is <strong>reading postmortems</strong>, because you can also learn from outages you weren't in. Your company's archive is the most relevant textbook you'll ever get: real failures in your real systems. Public ones, from cloud providers and large companies, teach the patterns: cascading retries, config pushed globally, certificates, capacity limits. Read each with one question: "could this happen to us, and what would we see first?".</p>
<p>It works for teams as well. Try a 30-minute "postmortem club" every two weeks. One person presents an incident, internal or public, in 10 minutes, the group spends 20 minutes on "where would this hit us?", and every session produces at least one ticket.</p>
<blockquote>💡 Real world: the engineer everyone calls during incidents usually isn't the one who has seen the most outages. It's the one who wrote down what they learned from each, so the second time they recognized the pattern in minutes.</blockquote>
<p>Reading about a failure is still not the same as standing in front of one.</p>`,
        he: `<p>ניסיון מצטבר רק אם תופסים אותו, ולתפוס אותו זה זול. הצורה הפשוטה ביותר היא <strong>יומן למידה</strong>, שמכונה הרבה פעמים TIL (קיצור של "today I learned"). כותבים שורה אחת ביום או לכל תקלה: מה הפתיע אותך, הפקודה שענתה, וקישור למקור. למשל: <code>2026-11-03: kubectl logs deploy/X only reads ONE Pod; use -l app=X --prefix.</code> אחרי שנה יש לך מאות כאלה, עם חיפוש, והן הופכות לשיעורים, ל-runbooks ולסיפורים לראיונות.</p>
<p>השנייה היא <strong>brag document</strong>, רשימה רצה של מה ששחררת, תיקנת, העברת ולימדת, עם מספרים: ה-p99 ירד מ-900 ms ל-180 ms, נחסכו 14 אלף דולר בחודש, מ-40 pages בשבוע ירדנו ל-6. השם נשמע כמו השווצה. בפועל זה הופך הערכות וקידומים לכנים, ומראה לך אילו מיומנויות באמת תרגלת.</p>
<p>השלישית היא <strong>קריאת postmortems</strong>, כי אפשר ללמוד גם מהשבתות שלא היית בהן. הארכיון של החברה שלך הוא ספר הלימוד הכי רלוונטי שתקבל: כשלים אמיתיים במערכות האמיתיות שלך. הציבוריים, של ספקי ענן וחברות גדולות, מלמדים את הדפוסים: retries שמתגלגלים, config שנדחף גלובלית, תעודות, גבולות קיבולת. קרא כל אחד עם שאלה אחת: "זה יכול לקרות אצלנו, ומה נראה ראשון?".</p>
<p>זה עובד גם לצוות. נסו "מועדון postmortems" של 30 דקות כל שבועיים. מישהו מציג תקלה, פנימית או ציבורית, ב-10 דקות, הקבוצה מקדישה 20 דקות לשאלה "איפה זה היה פוגע בנו?", וכל מפגש מייצר לפחות טיקט אחד.</p>
<blockquote>💡 מהשטח: המהנדס שכולם מתקשרים אליו בתקלות הוא בדרך כלל לא מי שראה הכי הרבה השבתות. זה מי שכתב מה למד מכל אחת, כך שבפעם השנייה הוא זיהה את הדפוס תוך דקות.</blockquote>
<p>לקרוא על כשל זה עדיין לא כמו לעמוד מולו.</p>`
      }
    },
    {
      h: { en: "Deliberate practice: game days", he: "תרגול מכוון: game days" },
      body: {
        en: `<p>You can't learn incident response only from real incidents. They're rare and stressful, and you can't pause them. A <strong>game day</strong> solves this: a scheduled exercise in which the team breaks something on purpose, in staging or carefully in production, and practices detecting, diagnosing and fixing it.</p>
<p>A first one takes about 2 hours, and goes like this:</p>
<ol>
<li><strong>Pick a scenario with a hypothesis.</strong> "If one of three Redis nodes dies, checkout keeps working and we get paged within 5 minutes."</li>
<li><strong>Define the blast radius and the abort button.</strong> Staging only, or production with 1% of the traffic. Decide who can stop the exercise, and how.</li>
<li><strong>Inject the failure.</strong> It can be <code>kubectl delete pod redis-1</code>, a NetworkPolicy that blocks DNS, <code>fallocate -l 50G /data/fill</code> to fill a disk, <code>tc netem</code> to add 300 ms to the DB, or a revoked credential.</li>
<li><strong>Let on-call respond without hints.</strong> The facilitator only watches. Did the alert fire? Did the runbook help? How long did it take to detect, to diagnose and to mitigate?</li>
<li><strong>Debrief like a postmortem.</strong> What surprised us, which alert, dashboard or runbook was missing, and who owns each ticket.</li>
</ol>
<p>Rotate who's on the keyboard, so juniors practice leading while seniors watch. After the fixes ship, repeat the same scenario to prove that they work.</p>
<blockquote>💡 Real world: the most common finding in a first game day isn't a code bug. It's "the alert didn't fire", "the runbook pointed to a dashboard that no longer exists" or "only one person had the access needed to fix it". All three are cheap to fix on a Tuesday afternoon and very expensive at 3 AM.</blockquote>
<p>We now have sources, experiments, notes and practice. Let's put them into one week, the one you started on Monday.</p>`,
        he: `<p>אי אפשר ללמוד טיפול בתקלות רק מתקלות אמיתיות. הן נדירות ומלחיצות, ואי אפשר לעצור אותן באמצע. את זה פותר <strong>game day</strong>: תרגיל מתוכנן שבו הצוות שובר משהו בכוונה, ב-staging או בזהירות בפרודקשן, ומתרגל לזהות, לאבחן ולתקן.</p>
<p>הראשון לוקח בערך שעתיים, ומתנהל ככה:</p>
<ol>
<li><strong>בוחרים תרחיש עם השערה.</strong> "אם אחד משלושת ה-nodes של Redis מת, ה-checkout ממשיך לעבוד ומקבלים page תוך 5 דקות."</li>
<li><strong>מגדירים blast radius וכפתור עצירה.</strong> רק staging, או פרודקשן עם 1% מהתעבורה. מחליטים מי יכול לעצור את התרגיל, ואיך.</li>
<li><strong>מזריקים את הכשל.</strong> זה יכול להיות <code>kubectl delete pod redis-1</code>, NetworkPolicy שחוסם DNS, הפקודה <code>fallocate -l 50G /data/fill</code> כדי למלא דיסק, <code>tc netem</code> כדי להוסיף 300 ms ל-DB, או credential שבוטל.</li>
<li><strong>נותנים ל-on-call להגיב בלי רמזים.</strong> המנחה רק מסתכל. ה-alert קפץ? ה-runbook עזר? כמה זמן לקח לזהות, לאבחן ולעצור את הדימום?</li>
<li><strong>מסכמים כמו postmortem.</strong> מה הפתיע אותנו, איזה alert, דשבורד או runbook חסר, ומי הבעלים של כל טיקט.</li>
</ol>
<p>מחליפים מי על המקלדת, כדי שג'וניורים יתרגלו להוביל בזמן שהבכירים מסתכלים. אחרי שהתיקונים עולים, חוזרים על אותו תרחיש כדי להוכיח שהם עובדים.</p>
<blockquote>💡 מהשטח: הממצא הכי נפוץ ב-game day ראשון הוא לא באג בקוד. זה "ה-alert לא קפץ", "ה-runbook הפנה לדשבורד שכבר לא קיים" או "רק לאדם אחד הייתה ההרשאה שצריך כדי לתקן". שלושתם זולים לתיקון ביום שלישי אחר הצהריים ויקרים מאוד ב-3 בלילה.</blockquote>
<p>יש לנו עכשיו מקורות, ניסויים, רשימות ותרגול. בוא נכניס אותם לשבוע אחד, זה שהתחלת ביום ראשון.</p>`
      }
    },
    {
      h: { en: "Ramping up on a new system in one week", he: "להיכנס למערכת חדשה בשבוע אחד" },
      body: {
        en: `<p>You could read the wiki from the top. Experts don't, because it has no order and no end. They follow a plan with a clear finish line: at the end of the week they can handle a page. Notice how the days move from looking, to touching, to writing:</p>
<table>
<tr><th>Day</th><th>Goal</th><th>Concrete actions</th></tr>
<tr><td>1</td><td>Draw the request path</td><td>Follow one real request from DNS to the database: <code>dig</code>, ingress rules, Services, the code's main handler, the tables it touches. Draw it on one page and ask someone to correct it.</td></tr>
<tr><td>2</td><td>Learn how it fails</td><td>Read the last 5 postmortems and the runbooks; list the alerts and open each linked dashboard. Ask "what pages most often?"</td></tr>
<tr><td>3</td><td>Ship something tiny</td><td>A log line, a config tweak, a doc fix, all the way through CI/CD to production. You learn the pipeline, the review culture and the rollback path.</td></tr>
<tr><td>4</td><td>Watch it under load</td><td>Find peak traffic on the dashboards, the slowest endpoint, the biggest table, the most expensive resource in the bill. Shadow on-call if possible.</td></tr>
<tr><td>5</td><td>Write it down</td><td>Write the onboarding doc you wish existed: the diagram, the 10 commands you used most, the 3 things that surprised you. Fresh eyes see the gaps everyone else stopped noticing.</td></tr>
</table>
<p>The first two days give you the map and its dangerous places. Day 3 looks like the least important one, and it teaches you the pipeline, the review culture and the rollback path, which you'll need the first time you're on call.</p>
<p>During the week ask people some questions too, because the answers aren't in any doc: "What's the scariest part of this system?", "What would you rewrite if you had a month?", "Which alert do you ignore, and why?" and "Who do we depend on that we've never met?".</p>
<blockquote>💡 Real world: day 5's doc is the highest-leverage thing a new person can produce. It helps the next hire, it exposes knowledge that lives only in one person's head, and it shows the team in week one that you think like an owner.</blockquote>
<p>What to remember: go to the source, try it in small, write down what surprised you, and practice before it counts. Your first entry can be from today. For the practice part, continue with <a href="#/lesson/rel-chaos-engineering">chaos engineering</a>, and for what to do when the pager finally rings, with <a href="#/lesson/mind-debugging-method">the debugging method</a>.</p>`,
        he: `<p>אפשר לקרוא את ה-wiki מההתחלה. מומחים לא עושים את זה, כי אין לו סדר ואין לו סוף. הם הולכים לפי תוכנית עם קו סיום ברור: בסוף השבוע הם מסוגלים לטפל ב-page. שים לב איך הימים עוברים מהסתכלות, לנגיעה, ולכתיבה:</p>
<table>
<tr><th>יום</th><th>מטרה</th><th>פעולות קונקרטיות</th></tr>
<tr><td>1</td><td>לצייר את מסלול הבקשה</td><td>עוקבים אחרי בקשה אמיתית אחת מה-DNS ועד ה-DB: <code>dig</code>, חוקי ה-ingress, ה-Services, ה-handler הראשי בקוד, הטבלאות שהוא נוגע בהן. מציירים בעמוד אחד ומבקשים ממישהו לתקן.</td></tr>
<tr><td>2</td><td>ללמוד איך זה נכשל</td><td>קוראים את 5 ה-postmortems האחרונים ואת ה-runbooks; עוברים על ה-alerts ופותחים כל דשבורד מקושר. שואלים "מה מעיר הכי הרבה?"</td></tr>
<tr><td>3</td><td>לשחרר משהו קטנטן</td><td>שורת לוג, שינוי config, תיקון בתיעוד, כל הדרך דרך ה-CI/CD עד פרודקשן. לומדים את ה-pipeline, את תרבות ה-review ואת דרך ה-rollback.</td></tr>
<tr><td>4</td><td>לראות את זה תחת עומס</td><td>מוצאים בדשבורדים את שיא התעבורה, את ה-endpoint הכי איטי, את הטבלה הכי גדולה, את המשאב הכי יקר בחשבון. אם אפשר, מצטרפים כצל ל-on-call.</td></tr>
<tr><td>5</td><td>לכתוב את זה</td><td>כותבים את מסמך ה-onboarding שהיית רוצה שיהיה: הדיאגרמה, 10 הפקודות שהכי השתמשת בהן, 3 הדברים שהפתיעו אותך. עיניים חדשות רואות את החורים שכל השאר כבר הפסיקו לשים לב אליהם.</td></tr>
</table>
<p>שני הימים הראשונים נותנים לך את המפה ואת המקומות המסוכנים בה. יום 3 נראה הכי פחות חשוב, והוא מלמד אותך את ה-pipeline, את תרבות ה-review ואת הדרך ל-rollback, שתצטרך כבר בפעם הראשונה שתהיה ב-on-call.</p>
<p>במהלך השבוע שאל גם את האנשים, כי את התשובות לשאלות האלה לא תמצא בשום מסמך: "מה החלק הכי מפחיד במערכת הזו?", "מה היית כותב מחדש אם היה לך חודש?", "מאיזה alert אתה מתעלם, ולמה?" וגם "במי אנחנו תלויים שאף פעם לא פגשנו?".</p>
<blockquote>💡 מהשטח: המסמך של יום 5 הוא הדבר עם המינוף הכי גבוה שאדם חדש יכול לייצר. הוא עוזר לגיוס הבא, חושף ידע שחי רק בראש של אדם אחד, ומראה לצוות כבר בשבוע הראשון שאתה חושב כמו בעלים.</blockquote>
<p>מה לזכור: הולכים למקור, מנסים בקטן, כותבים מה הפתיע אותך, ומתרגלים לפני שזה נחשב. הרשומה הראשונה שלך יכולה להיות מהיום. לתרגול, המשך אל <a href="#/lesson/rel-chaos-engineering">chaos engineering</a>, ולמה שעושים כשה-pager סוף סוף מצלצל, אל <a href="#/lesson/mind-debugging-method">שיטת הדיבאג</a>.</p>`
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
    id: "expert-mindset-steps", icon: "🥋", color: "#33424a",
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
