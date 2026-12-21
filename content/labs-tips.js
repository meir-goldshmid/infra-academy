/* Pro tips for labs that don't define their own `tips`: shortcuts, aliases and safe habits per topic.
   Loaded after every content/labs-*.js file; a lab's own tips always win. */
(function () {
  const t = (en, he) => ({ en, he });
  const K = {
    alias: t("Start every session with <code>alias k=kubectl</code>, and save it: <code>echo 'alias k=kubectl' &gt;&gt; ~/.bashrc</code>. Tab completion works with <code>k</code> too.",
      "תתחיל כל session עם <code>alias k=kubectl</code>, ותשמור אותו: <code>echo 'alias k=kubectl' &gt;&gt; ~/.bashrc</code>. גם עם <code>k</code> ההשלמה ב-Tab עובדת."),
    ns: t("Stop typing <code>-n</code> every time: <code>kubens shop</code> or <code>k config set-context --current --namespace=shop</code>.",
      "תפסיק להקליד <code>-n</code> בכל פקודה: <code>kubens shop</code> או <code>k config set-context --current --namespace=shop</code>."),
    dry: t("Never write YAML from scratch: <code>export do=\"--dry-run=client -o yaml\"</code>, then <code>k create deploy web --image=nginx $do &gt; web.yaml</code>, edit, <code>k apply -f web.yaml</code>.",
      "אל תכתוב YAML מאפס: <code>export do=\"--dry-run=client -o yaml\"</code>, ואז <code>k create deploy web --image=nginx $do &gt; web.yaml</code>, עריכה, ו-<code>k apply -f web.yaml</code>."),
    events: t("When something is stuck, read the events first: <code>k describe</code> (bottom part) or <code>k get events --sort-by=.lastTimestamp</code>.",
      "כשמשהו תקוע, תקרא קודם את ה-events: <code>k describe</code> (החלק התחתון) או <code>k get events --sort-by=.lastTimestamp</code>."),
    prev: t("A container that restarts lost its logs: <code>k logs pod-name --previous</code> shows the crashed run.",
      "container שעושה restart מאבד את הלוגים: <code>k logs pod-name --previous</code> מציג את הריצה שקרסה."),
    explain: t("Forgot a field name? <code>k explain deploy.spec.template.spec.containers.resources</code> beats searching the web.",
      "שכחת שם של שדה? <code>k explain deploy.spec.template.spec.containers.resources</code> מהיר יותר מחיפוש ברשת."),
    history: t("<code>Ctrl+R</code> searches your history, and <code>Alt+.</code> pastes the last argument (often the pod name you just used).",
      "הקיצור <code>Ctrl+R</code> מחפש בהיסטוריה, והקיצור <code>Alt+.</code> מדביק את הארגומנט האחרון (הרבה פעמים שם ה-Pod שהשתמשת בו עכשיו).")
  };
  const TOPIC = {
    k8s: [K.alias, K.ns, K.dry, K.events, K.prev, K.history],
    config: [K.alias, K.dry,
      t("Decode a Secret in one line: <code>k get secret db -o jsonpath='{.data.password}' | base64 -d</code>.",
        "פענוח של Secret בשורה אחת: <code>k get secret db -o jsonpath='{.data.password}' | base64 -d</code>."),
      t("Pods read env vars only at start: after changing a ConfigMap, run <code>k rollout restart deploy/web</code>.",
        "משתני סביבה נקראים רק כשה-Pod עולה: אחרי שינוי ב-ConfigMap, תריץ <code>k rollout restart deploy/web</code>."),
      K.events],
    karpenter: [K.alias,
      t("Watch nodes come and go: <code>k get nodeclaims -w</code> and <code>k get nodes -L karpenter.sh/nodepool,node.kubernetes.io/instance-type</code>.",
        "תעקוב אחרי nodes שעולים ויורדים: <code>k get nodeclaims -w</code> ו-<code>k get nodes -L karpenter.sh/nodepool,node.kubernetes.io/instance-type</code>."),
      t("A Pending pod tells you why in its events: <code>k describe pod x | tail</code>.", "כש-Pod תקוע ב-Pending, הוא מסביר למה ב-events שלו: <code>k describe pod x | tail</code>."),
      K.explain],
    setup: [
      t("See where kubectl talks right now: <code>k config current-context</code>, and all contexts: <code>kubectx</code>. <code>kubectx -</code> goes back.",
        "לאן kubectl מדבר עכשיו: <code>k config current-context</code>, וכל ה-contexts: <code>kubectx</code>. <code>kubectx -</code> חוזר אחורה."),
      t("Keep prod obvious: name contexts <code>prod-...</code> and check <code>kubectx -c</code> before any delete.",
        "תשאיר את prod בולט: תקרא ל-contexts בשם <code>prod-...</code> ותבדוק <code>kubectx -c</code> לפני כל delete."),
      t("<code>ssh -v</code> shows which key and user ssh tries; most failures are the wrong user or a key without <code>chmod 600</code>.",
        "הדגל <code>ssh -v</code> מראה איזה מפתח ואיזה user ה-ssh מנסה; רוב הכשלים הם user שגוי או מפתח בלי <code>chmod 600</code>."),
      K.history],
    docker: [
      t("<code>docker ps -a</code> shows stopped containers too, and <code>docker logs --tail 50 -f name</code> follows a log.",
        "הפקודה <code>docker ps -a</code> מציגה גם containers שנעצרו, ו-<code>docker logs --tail 50 -f name</code> עוקב אחרי לוג."),
      t("Look inside fast: <code>docker exec -it name sh</code>; see the real config with <code>docker inspect name | grep -A5 Env</code>.",
        "להיכנס פנימה מהר: <code>docker exec -it name sh</code>; לראות את ההגדרה האמיתית עם <code>docker inspect name | grep -A5 Env</code>."),
      t("Order a Dockerfile from rarely to often changed: dependencies first, code last, so the cache survives.",
        "תסדר Dockerfile מהדבר שמשתנה הכי מעט לזה שמשתנה הכי הרבה: dependencies קודם, קוד בסוף, כדי שה-cache ישרוד."),
      K.history],
    net: [
      t("Separate the layers: <code>dig name</code> (DNS), then <code>nc -vz host port</code> (TCP), then <code>curl -v</code> (HTTP).",
        "תפריד בין השכבות: <code>dig name</code> (DNS), אחר כך <code>nc -vz host port</code> (TCP), ואז <code>curl -v</code> (HTTP)."),
      t("\"Connection refused\" means the host answered and nothing listens; a timeout means something dropped the packets.",
        "השגיאה \"Connection refused\" אומרת שהמארח ענה ואין מי שמאזין; timeout אומר שמשהו בדרך זרק את החבילות."),
      t("What listens here? <code>ss -tlnp</code>. Which route? <code>ip route get 10.0.2.15</code>.", "מה מאזין כאן? <code>ss -tlnp</code>. איזה route? <code>ip route get 10.0.2.15</code>."),
      K.history],
    helm: [
      t("See what Helm would apply before it does: <code>helm template . -f values-prod.yaml | less</code>.", "תראה מה Helm יחיל לפני שהוא עושה את זה: <code>helm template . -f values-prod.yaml | less</code>."),
      t("<code>helm get values rel --all</code> shows the merged values; <code>helm get manifest rel</code> shows what is really in the cluster.",
        "הפקודה <code>helm get values rel --all</code> מציגה את ה-values הממוזגים; <code>helm get manifest rel</code> מציג מה באמת יש ב-cluster."),
      t("Use <code>helm upgrade --install --atomic --timeout 5m</code> in CI: a failed upgrade rolls itself back.",
        "ב-CI תשתמש ב-<code>helm upgrade --install --atomic --timeout 5m</code>: upgrade שנכשל מחזיר את עצמו אחורה."),
      t("<code>helm history rel</code>, then <code>helm rollback rel 3</code>: the revision number is the one from history.", "קודם <code>helm history rel</code>, ואז <code>helm rollback rel 3</code>: מספר ה-revision הוא זה שמופיע בהיסטוריה.")],
    gitops: [
      t("Before syncing, read the diff: <code>argocd app diff shop</code>.", "לפני sync, תקרא את ה-diff: <code>argocd app diff shop</code>."),
      t("In GitOps a <code>kubectl edit</code> hotfix gets reverted by self-heal; fix in git, or pause sync on purpose and write it down.",
        "ב-GitOps תיקון חם עם <code>kubectl edit</code> יחזור אחורה בגלל self-heal; תתקן ב-git, או תעצור את ה-sync בכוונה ותתעד את זה."),
      t("Roll back the way GitOps expects: <code>git revert &lt;sha&gt; &amp;&amp; git push</code>, not a manual change in the cluster.",
        "rollback בדרך ש-GitOps מצפה לה: <code>git revert &lt;sha&gt; &amp;&amp; git push</code>, ולא שינוי ידני ב-cluster."),
      t("<code>git log --oneline -5</code> and <code>git show HEAD</code> tell you what changed and who changed it.", "הפקודות <code>git log --oneline -5</code> ו-<code>git show HEAD</code> אומרות מה השתנה ומי שינה.")]
  };
  (INFRA.labs || []).forEach(l => { if (!l.tips && TOPIC[l.topic]) l.tips = TOPIC[l.topic]; });
})();
