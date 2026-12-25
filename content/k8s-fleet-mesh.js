window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };

/* ==================================================================
   Kubernetes fleet operations, multi-cluster GitOps, Istio in production,
   API gateways. Senior / platform level.
   ================================================================== */

/* ------------------------------------------------------------------ */
INFRA.lessons.push({
  id: "k8s-fleet-upgrades",
  track: "kubernetes",
  order: 51,
  icon: "🚢",
  level: 3,
  minutes: 16,
  title: { en: "Fleet Upgrades: Upgrading 50 Clusters Without an Outage", he: "שדרוג צי: איך משדרגים 50 clusters בלי תקלה" },
  tldr: {
    en: "A fleet upgrade is a release pipeline, not a maintenance window: detect removed APIs before you start, upgrade control plane then add-ons then nodes, roll in waves (dev, canary cluster, region by region) with soak time and automated gates, and remember that a control plane is hard to take back: EKS allows one minor back within 7 days, and after that you only roll forward or fail over to another cluster.",
    he: "שדרוג של צי clusters הוא release pipeline, לא חלון תחזוקה. קודם מאתרים APIs שעומדים להימחק. אחר כך משדרגים control plane, אחריו add-ons ובסוף nodes. מתגלגלים בגלים: dev, cluster קנרית, ואז region אחרי region, עם זמן soak ו-gates אוטומטיים. וזכור שקשה להחזיר control plane אחורה: EKS מאפשר לחזור minor אחד בתוך 7 ימים, ואחרי זה אפשר רק להמשיך קדימה או להעביר תעבורה ל-cluster אחר."
  },
  intro: {
    en: `<p>You inherit 50 EKS clusters in four regions, all on Kubernetes 1.33, and a ticket that says "upgrade to 1.34". On one cluster it's an afternoon of work: one command for the control plane, then new nodes. You try the plan on a whiteboard for 50 and the questions start. Which cluster goes first? How long do you wait before the second? And if production breaks on Thursday, can you go back?</p>
<p>This lesson answers them in the order you'll meet them. By the end you'll have a plan for the whole fleet: what to check before you start, the order inside one cluster, how to roll the change out in waves, and what can really be undone.</p>`,
    he: `<p>קיבלת אחריות על 50 clusters של EKS בארבעה regions, כולם על Kubernetes 1.33, ו-ticket שאומר "לשדרג ל-1.34". ב-cluster אחד זו עבודה של אחר צהריים: פקודה אחת ל-control plane, ואז nodes חדשים. אתה מצייר את התוכנית ל-50 על הלוח, והשאלות מתחילות. איזה cluster ראשון? כמה זמן מחכים לפני השני? ואם production נשבר ביום חמישי, אפשר לחזור אחורה?</p>
<p>השיעור עונה עליהן לפי הסדר שבו תפגוש אותן. בסוף תהיה לך תוכנית לכל הצי: מה בודקים לפני שמתחילים, מה הסדר בתוך cluster אחד, איך מגלגלים את השינוי בגלים, ומה באמת אפשר לבטל.</p>`
  },
  analogy: {
    en: "Think of an airline replacing the engines on 50 planes. You never ground the whole fleet on the same night. One plane flies empty test flights first, then a few short domestic routes, then the long-haul fleet one hub at a time, and a plane that lands with a warning light stops the program. The old engine stays in the hangar for only a week, and putting it back takes the plane out of service. So when something goes wrong in the air, you land somewhere safe first.",
    he: "תחשוב על חברת תעופה שמחליפה מנועים ב-50 מטוסים. אף אחד לא מקרקע את כל הצי באותו לילה. קודם מטוס אחד עושה טיסות מבחן ריקות, אחר כך כמה קווים פנימיים קצרים, ורק אז הצי הבינלאומי, hub אחרי hub. מטוס שנוחת עם נורת אזהרה עוצר את כל התוכנית. המנוע הישן נשמר בהאנגר רק שבוע, וכדי להחזיר אותו צריך להוציא את המטוס משירות. לכן כשמשהו משתבש באוויר, קודם נוחתים במקום בטוח."
  },
  sections: [
    {
      h: { en: "One cluster first: version skew decides the order", he: "קודם cluster אחד: ה-version skew קובע את הסדר" },
      body: {
        en: `<p>Before fifty clusters, one. During an upgrade its components run different versions for a while, and Kubernetes says how far apart they may be. That rule is called the version skew policy. Read the table with one question in mind: which component is never allowed to be the newest?</p>
<table>
<tr><th>Component</th><th>Allowed skew vs kube-apiserver</th></tr>
<tr><td>kube-apiserver (HA)</td><td>Instances may differ by 1 minor during the upgrade itself</td></tr>
<tr><td>controller-manager, scheduler</td><td>Same or 1 minor <strong>older</strong>, never newer</td></tr>
<tr><td>kubelet, kube-proxy</td><td>Up to 3 minors older (since 1.28; it was 2 before), never newer</td></tr>
<tr><td>kubectl</td><td>±1 minor</td></tr>
</table>
<p>Nothing may be newer than the apiserver, so the control plane always goes first. It also moves only <strong>one minor at a time</strong>: 1.31 to 1.33 is two separate upgrades. Nodes may lag, which buys you time but not forever. If they sit on N-3, you can't upgrade the control plane again until they catch up, and AWS asks you to bring managed nodes to the control plane's version before every next step.</p>
<p>That leaves one order for each cluster:</p>
<ol>
<li><strong>Pre-flight</strong>: deprecated-API scan, add-on compatibility, PDB audit, capacity headroom.</li>
<li><strong>Control plane</strong>: on EKS it's <code>aws eks update-cluster-version</code>. AWS runs it, and the apiserver stays available.</li>
<li><strong>Add-ons</strong> that must match the new minor: VPC CNI, CoreDNS, kube-proxy, EBS CSI, plus your own (Karpenter, AWS Load Balancer Controller, cert-manager, the mesh, the CNI policy engine).</li>
<li><strong>Nodes</strong>: a new AMI per Kubernetes minor, rolled by Karpenter drift or managed node group updates.</li>
<li><strong>Post-flight</strong>: smoke tests, an SLO check, and soak, which means letting it run under real traffic before you trust it.</li>
</ol>
<p>In commands, steps 2 and 3 begin like this. The last one asks which version of an add-on is the default for 1.34:</p>
<pre>aws eks update-cluster-version --name prod-euw1-a --kubernetes-version 1.34
aws eks describe-update --name prod-euw1-a --update-id &lt;id&gt;     # InProgress -&gt; Successful
aws eks describe-addon-versions --addon-name vpc-cni --kubernetes-version 1.34 \\
  --query 'addons[].addonVersions[?compatibilities[0].defaultVersion==\`true\`].addonVersion'</pre>
<blockquote>⚠️ Production tip: treat the control plane as a door that closes behind you. EKS can roll it back by one minor, but only within 7 days of the upgrade, and only after the nodes went back first. After that, the way out is fixing forward or moving traffic to a cluster that is still on 1.33.</blockquote>
<p>So the cheapest place to find a problem is step 1. What are we looking for there?</p>`,
        he: `<p>לפני חמישים clusters, אחד. בזמן שדרוג הרכיבים שלו רצים לזמן מה בגרסאות שונות, ו-Kubernetes קובע כמה הן יכולות להתרחק זו מזו. לכלל הזה קוראים version skew policy. קרא את הטבלה עם שאלה אחת בראש: לאיזה רכיב אסור תמיד להיות החדש ביותר?</p>
<table>
<tr><th>רכיב</th><th>skew מותר מול kube-apiserver</th></tr>
<tr><td>kube-apiserver (HA)</td><td>מופעים יכולים להיות בהפרש minor אחד בזמן השדרוג עצמו</td></tr>
<tr><td>controller-manager, scheduler</td><td>אותה גרסה או minor אחד <strong>ישן</strong> יותר, אף פעם לא חדש יותר</td></tr>
<tr><td>kubelet, kube-proxy</td><td>עד 3 minors אחורה (מאז 1.28; לפני זה 2), אף פעם לא חדש יותר</td></tr>
<tr><td>kubectl</td><td>±1 minor</td></tr>
</table>
<p>שום רכיב לא יכול להיות חדש יותר מה-apiserver, ולכן ה-control plane תמיד ראשון. הוא גם מתקדם רק <strong>minor אחד בכל פעם</strong>: מעבר מ-1.31 ל-1.33 הוא שני שדרוגים נפרדים. ה-nodes יכולים לפגר, וזה קונה לך זמן, אבל לא לנצח. אם הם על N-3, אי אפשר לשדרג שוב את ה-control plane עד שהם יתעדכנו, ו-AWS מבקשים להביא managed nodes לגרסה של ה-control plane לפני כל צעד נוסף.</p>
<p>נשאר סדר אחד לכל cluster:</p>
<ol>
<li><strong>Pre-flight</strong>: סריקת APIs שהוצאו משימוש, תאימות add-ons, בדיקת PDBs, מרווח קיבולת.</li>
<li><strong>Control plane</strong>: ב-EKS זה <code>aws eks update-cluster-version</code>. AWS מריצים את זה, וה-apiserver נשאר זמין.</li>
<li><strong>Add-ons</strong> שחייבים להתאים ל-minor החדש: VPC CNI, CoreDNS, kube-proxy, EBS CSI, וגם שלך: Karpenter, AWS Load Balancer Controller, cert-manager, ה-mesh, מנוע ה-network policy.</li>
<li><strong>Nodes</strong>: AMI חדש לכל minor של Kubernetes, שמתגלגל דרך drift של Karpenter או עדכון של managed node group.</li>
<li><strong>Post-flight</strong>: smoke tests, בדיקת SLO, ו-soak, כלומר לתת לזה לרוץ תחת תעבורה אמיתית לפני שסומכים עליו.</li>
</ol>
<p>בפקודות, שלבים 2 ו-3 מתחילים ככה. הפקודה האחרונה שואלת איזו גרסה של add-on היא ברירת המחדל ל-1.34:</p>
<pre>aws eks update-cluster-version --name prod-euw1-a --kubernetes-version 1.34
aws eks describe-update --name prod-euw1-a --update-id &lt;id&gt;     # InProgress -&gt; Successful
aws eks describe-addon-versions --addon-name vpc-cni --kubernetes-version 1.34 \\
  --query 'addons[].addonVersions[?compatibilities[0].defaultVersion==\`true\`].addonVersion'</pre>
<blockquote>⚠️ טיפ לפרודקשן: התייחס ל-control plane כמו לדלת שנסגרת מאחוריך. EKS יודע להחזיר אותו minor אחד אחורה, אבל רק בתוך 7 ימים מהשדרוג, ורק אחרי שה-nodes חזרו קודם. מעבר לזה, הדרך החוצה היא לתקן קדימה או להעביר תעבורה ל-cluster שעדיין על 1.33.</blockquote>
<p>לכן המקום הכי זול לגלות בו בעיה הוא שלב 1. מה מחפשים שם?</p>`
      }
    },
    {
      h: { en: "Finding removed APIs before they find you", he: "למצוא APIs שנמחקו לפני שהם מוצאים אותך" },
      body: {
        en: `<p>Mostly, old API versions. The classic upgrade outage isn't the control plane. It's a manifest that uses an API version the new apiserver no longer serves: <code>policy/v1beta1</code> PodSecurityPolicy, <code>flowcontrol.apiserver.k8s.io/v1beta3</code>, or the old <code>autoscaling/v2beta2</code>. The upgrade succeeds, and then the next deploy fails, or an operator quietly stops reconciling.</p>
<p>Four tools can warn you. Use all of them, because each one has a blind spot, which is the last column:</p>
<table>
<tr><th>Tool</th><th>What it sees</th><th>Blind spot</th></tr>
<tr><td><strong>apiserver metric</strong> <code>apiserver_requested_deprecated_apis</code></td><td>Live clients calling deprecated APIs, with a <code>removed_release</code> label</td><td>Only clients that called since the last apiserver restart; a monthly CronJob may be missed</td></tr>
<tr><td><strong>EKS upgrade insights</strong> (<code>aws eks list-insights</code>)</td><td>Deprecated API calls from audit logs (last 30 days), add-on and kubelet skew problems</td><td>Refreshed periodically, not instantly</td></tr>
<tr><td><strong>kubent</strong> (kube-no-trouble)</td><td>Objects in the cluster and in Helm release secrets</td><td>Only what is deployed right now</td></tr>
<tr><td><strong>pluto</strong></td><td>Files in Git and rendered Helm charts</td><td>Needs to run in CI on the source of truth</td></tr>
</table>
<p>The first two watch who is <em>calling</em>, the last two read what is <em>written</em>. A CronJob that runs once a month hides from the first group and is easy to find for the second. In commands:</p>
<pre># who is still calling an API that 1.34 will not serve?
kubectl get --raw /metrics | grep apiserver_requested_deprecated_apis
# apiserver_requested_deprecated_apis{group="flowcontrol.apiserver.k8s.io",removed_release="1.32",resource="flowschemas",version="v1beta3"} 1

kubent --target-version 1.34
pluto detect-helm -owide --target-versions k8s=v1.34.0
pluto detect-files -d ./gitops/ --target-versions k8s=v1.34.0</pre>
<p>The commented line is what a problem looks like: something still calls <code>flowschemas</code> in <code>v1beta3</code>, which was removed in 1.32. The metric tells you the API, not the caller. For the caller, read the audit log. Requests to deprecated APIs carry the annotation <code>k8s.io/deprecated: "true"</code> next to the user agent and the ServiceAccount, and that usually points at an old operator or a forgotten CI job.</p>
<blockquote>⚠️ Production tip: don't count on AWS to stop you. EKS once refused to upgrade when an insight was in ERROR unless you passed <code>--force</code>, but AWS has temporarily withdrawn that check for upgrades. Make your own pipeline read the insights and refuse. Overriding it should need a senior engineer, not one more flag.</blockquote>
<p>The scan is clean. Now there are two ways to do the upgrade itself.</p>`,
        he: `<p>בעיקר גרסאות API ישנות. התקלה הקלאסית בשדרוג היא לא ה-control plane. היא manifest שמשתמש בגרסת API שה-apiserver החדש כבר לא מגיש: <code>policy/v1beta1</code> של PodSecurityPolicy, <code>flowcontrol.apiserver.k8s.io/v1beta3</code>, או <code>autoscaling/v2beta2</code> הישן. השדרוג מצליח, ואז ה-deploy הבא נכשל, או ש-operator מפסיק בשקט לעשות reconcile.</p>
<p>ארבעה כלים יכולים להזהיר אותך. השתמש בכולם, כי לכל אחד יש נקודה עיוורת, והיא בעמודה האחרונה:</p>
<table>
<tr><th>כלי</th><th>מה הוא רואה</th><th>נקודה עיוורת</th></tr>
<tr><td><strong>metric של ה-apiserver</strong> <code>apiserver_requested_deprecated_apis</code></td><td>clients חיים שקוראים ל-APIs שהוצאו משימוש, עם label בשם <code>removed_release</code></td><td>רק clients שקראו מאז ה-restart האחרון של ה-apiserver. CronJob חודשי יכול להתפספס</td></tr>
<tr><td><strong>EKS upgrade insights</strong> (<code>aws eks list-insights</code>)</td><td>קריאות ל-APIs ישנים מתוך ה-audit logs של 30 הימים האחרונים, ובעיות skew של add-ons ו-kubelet</td><td>מתרענן מדי פעם, לא בזמן אמת</td></tr>
<tr><td><strong>kubent</strong> (kube-no-trouble)</td><td>אובייקטים ב-cluster וב-secrets של Helm releases</td><td>רק מה שמותקן כרגע</td></tr>
<tr><td><strong>pluto</strong></td><td>קבצים ב-Git ו-Helm charts מרונדרים</td><td>צריך להריץ אותו ב-CI על ה-source of truth</td></tr>
</table>
<p>שני הראשונים רואים מי <em>קורא</em>, ושני האחרונים קוראים מה <em>כתוב</em>. CronJob שרץ פעם בחודש מתחבא מהקבוצה הראשונה, והשנייה מוצאת אותו בקלות. בפקודות:</p>
<pre># who is still calling an API that 1.34 will not serve?
kubectl get --raw /metrics | grep apiserver_requested_deprecated_apis
# apiserver_requested_deprecated_apis{group="flowcontrol.apiserver.k8s.io",removed_release="1.32",resource="flowschemas",version="v1beta3"} 1

kubent --target-version 1.34
pluto detect-helm -owide --target-versions k8s=v1.34.0
pluto detect-files -d ./gitops/ --target-versions k8s=v1.34.0</pre>
<p>השורה שבהערה מראה איך נראית בעיה: משהו עדיין קורא ל-<code>flowschemas</code> בגרסה <code>v1beta3</code>, שהוסרה ב-1.32. ה-metric אומר איזה API, אבל לא מי קורא לו. את הקורא מוצאים ב-audit log. בקשות ל-APIs ישנים מסומנות ב-annotation בשם <code>k8s.io/deprecated: "true"</code>, ליד ה-user agent וה-ServiceAccount, ובדרך כלל זה מצביע על operator ישן או על job נשכח ב-CI.</p>
<blockquote>⚠️ טיפ לפרודקשן: אל תסמוך על AWS שיעצרו אותך. פעם EKS סירב לשדרג כשבדיקת insights הייתה במצב ERROR, אלא אם העברת <code>--force</code>, אבל AWS ביטלו זמנית את החסימה הזאת בשדרוגים. תן ל-pipeline שלך לקרוא את ה-insights ולסרב. לעקיפה צריך אישור של מהנדס בכיר, לא עוד flag.</blockquote>
<p>הסריקה נקייה. עכשיו יש שתי דרכים לעשות את השדרוג עצמו.</p>`
      }
    },
    {
      h: { en: "Upgrade it, or build a new one next to it?", he: "לשדרג אותו, או לבנות חדש לידו?" },
      body: {
        en: `<p>You can upgrade the cluster you have (in-place), or build a second one on the new version and move the traffic to it (blue/green). The difference that matters most is the Rollback row:</p>
<table>
<tr><th></th><th>In-place upgrade</th><th>Blue/green cluster</th></tr>
<tr><td>How</td><td>Upgrade the existing control plane, then roll nodes</td><td>Build a new cluster on N+1 (or N+2), deploy everything via GitOps, shift traffic with weighted DNS or a global LB, delete the old one</td></tr>
<tr><td>Rollback</td><td>Limited: EKS takes the control plane back one minor within 7 days, after the nodes; nodes alone can return to the old AMI while the old minor is within skew</td><td>Fast: shift the weight back</td></tr>
<tr><td>Cost</td><td>Low</td><td>Double capacity during the overlap; new IPs, new OIDC issuer, new Pod Identity / IRSA trust</td></tr>
<tr><td>Hard parts</td><td>PDBs blocking drains, add-on compatibility</td><td>Stateful workloads (PVs are zonal EBS volumes), in-cluster queues, webhooks registered by external systems, caches warming up</td></tr>
<tr><td>Fits</td><td>Most clusters, most of the time</td><td>Skipping several minors, changing CNI/IP layout, stateless edge clusters, clusters that are cattle</td></tr>
</table>
<p>Mature platforms use both. In-place is for the normal one-minor cadence. Blue/green is for a change bigger than a version: new VPC CIDRs, a move to Auto Mode, a CNI swap. There is one condition. The cluster must be truly reproducible from Git, because anything somebody once added by hand with <code>kubectl apply</code> will be missing from the green one.</p>
<p>The traffic shift itself is one DNS record with a weight. Here green gets 10:</p>
<pre># weighted shift between blue (1.33) and green (1.34) clusters
aws route53 change-resource-record-sets --hosted-zone-id Z123 --change-batch '{
 "Changes":[{"Action":"UPSERT","ResourceRecordSet":{
   "Name":"api.example.com","Type":"A","SetIdentifier":"green","Weight":10,
   "AliasTarget":{"HostedZoneId":"Z32O12XQLNTSW2","DNSName":"green-alb.eu-west-1.elb.amazonaws.com","EvaluateTargetHealth":true}}}]}'</pre>
<p>If the blue record has weight 90, about a tenth of the DNS answers now point to the new cluster. Going back means setting the weight to 0 and waiting for DNS caches to expire.</p>
<p>For our 50 clusters and a single minor, in-place is the sensible choice. That means the safety has to come from somewhere else: from the order in which clusters are upgraded.</p>`,
        he: `<p>אפשר לשדרג את ה-cluster הקיים (in-place), או לבנות cluster שני על הגרסה החדשה ולהעביר אליו את התעבורה (blue/green). ההבדל הכי חשוב נמצא בשורת ה-Rollback:</p>
<table>
<tr><th></th><th>שדרוג in-place</th><th>Blue/green cluster</th></tr>
<tr><td>איך</td><td>משדרגים את ה-control plane הקיים, ואז מגלגלים nodes</td><td>בונים cluster חדש על N+1 (או N+2), פורסים הכל דרך GitOps, מעבירים תעבורה עם weighted DNS או global LB, ומוחקים את הישן</td></tr>
<tr><td>Rollback</td><td>מוגבל: EKS מחזיר את ה-control plane minor אחד אחורה בתוך 7 ימים, אחרי ה-nodes. את ה-nodes לבד אפשר להחזיר ל-AMI הישן כל עוד ה-minor הישן בתוך ה-skew</td><td>מהיר: מחזירים את המשקל</td></tr>
<tr><td>עלות</td><td>נמוכה</td><td>קיבולת כפולה בזמן החפיפה. IPs חדשים, OIDC issuer חדש, trust חדש ל-Pod Identity או IRSA</td></tr>
<tr><td>החלקים הקשים</td><td>PDBs שחוסמים drain, תאימות add-ons</td><td>workloads עם state (PVs הם EBS volumes שיושבים ב-zone אחד), queues בתוך ה-cluster, webhooks שמערכות חיצוניות רשמו, caches שצריכים להתחמם</td></tr>
<tr><td>מתאים ל</td><td>רוב ה-clusters, רוב הזמן</td><td>דילוג על כמה minors, שינוי CNI או תכנון IPs, edge clusters בלי state, clusters שהם cattle</td></tr>
</table>
<p>פלטפורמות בוגרות משתמשות בשתי הדרכים. In-place מתאים לקצב הרגיל של minor אחד בכל פעם. Blue/green מתאים לשינוי שגדול מגרסה: CIDRs חדשים ל-VPC, מעבר ל-Auto Mode, החלפת CNI. יש תנאי אחד: ה-cluster חייב להיות באמת ניתן לשחזור מ-Git, כי כל דבר שמישהו הוסיף פעם ידנית עם <code>kubectl apply</code> יהיה חסר ב-cluster הירוק.</p>
<p>העברת התעבורה עצמה היא רשומת DNS אחת עם משקל. כאן הירוק מקבל 10:</p>
<pre># weighted shift between blue (1.33) and green (1.34) clusters
aws route53 change-resource-record-sets --hosted-zone-id Z123 --change-batch '{
 "Changes":[{"Action":"UPSERT","ResourceRecordSet":{
   "Name":"api.example.com","Type":"A","SetIdentifier":"green","Weight":10,
   "AliasTarget":{"HostedZoneId":"Z32O12XQLNTSW2","DNSName":"green-alb.eu-west-1.elb.amazonaws.com","EvaluateTargetHealth":true}}}]}'</pre>
<p>אם לרשומה הכחולה יש משקל 90, בערך עשירית מתשובות ה-DNS מצביעות עכשיו על ה-cluster החדש. לחזור אחורה זה להוריד את המשקל ל-0 ולחכות שה-caches של ה-DNS יפוגו.</p>
<p>ל-50 ה-clusters שלנו, עם minor אחד, in-place היא הבחירה ההגיונית. לכן הביטחון צריך להגיע ממקום אחר: מהסדר שבו ה-clusters משתדרגים.</p>`
      }
    },
    {
      h: { en: "Fifty clusters: waves, soak and gates", he: "חמישים clusters: גלים, soak ו-gates" },
      body: {
        en: `<p>With 50 clusters you're no longer upgrading clusters. You're running a progressive rollout where the unit is a cluster. The clusters are split into waves, and each wave starts only after the previous one has soaked. A typical plan:</p>
<table>
<tr><th>Wave</th><th>Clusters</th><th>Soak before next wave</th></tr>
<tr><td>0</td><td>Platform sandbox (yours, disposable)</td><td>Until e2e suite is green</td></tr>
<tr><td>1</td><td>All dev clusters</td><td>2-3 working days (real developer traffic)</td></tr>
<tr><td>2</td><td>Staging + one <strong>canary prod cluster</strong> (smallest region, real traffic)</td><td>3-7 days, must cross a weekly peak</td></tr>
<tr><td>3</td><td>Prod, one region at a time, never two clusters serving the same users at once</td><td>24-48 h per region</td></tr>
<tr><td>4</td><td>Stragglers: special clusters (GPU, PCI, single-tenant)</td><td>Per owner</td></tr>
</table>
<p>Notice that the canary has to live through a weekly peak, and that two clusters serving the same users are never upgraded together: one of them is the other's failover. Remember the 7-day rollback window too. It runs separately for each cluster, so decide about the canary before its week is over.</p>
<p>Clusters join a wave through <strong>labels</strong>, not through a spreadsheet: <code>fleet.example.com/wave: "2"</code> on the Argo CD cluster secret, the Terraform workspace and the cost tags. The same label drives the upgrade pipeline, the add-on rollout and the dashboards.</p>
<p>Between waves stand <strong>gates</strong>, and they should be automatic and boring:</p>
<ul>
<li>the control plane update is Successful and all add-ons are ACTIVE</li>
<li>no Pods in <code>CrashLoopBackOff</code> or <code>Pending</code> beyond the baseline</li>
<li>apiserver 5xx and latency are within the SLO, and the error budget burn rate is below its threshold</li>
<li>there are no new deprecated-API calls</li>
</ul>
<p>A human approves the start of wave 3. The system halts on its own.</p>
<p>Here is the label at work. This ApplicationSet (an Argo CD object that creates one Application per matching cluster) installs a pinned Karpenter version. Look at the <code>selector</code>:</p>
<pre># ApplicationSet that installs a pinned add-on version only on wave &lt;= 2 clusters
apiVersion: argoproj.io/v1alpha1
kind: ApplicationSet
metadata: { name: karpenter, namespace: argocd }
spec:
  goTemplate: true
  generators:
  - clusters:
      selector:
        matchExpressions:
        - { key: fleet.example.com/wave, operator: In, values: ["0","1","2"] }
      values: { chartVersion: "1.8.1" }        # example version
  template:
    metadata: { name: 'karpenter-{{.name}}' }
    spec:
      project: platform
      source:
        repoURL: oci://public.ecr.aws/karpenter
        chart: karpenter
        targetRevision: '{{.values.chartVersion}}'
      destination: { server: '{{.server}}', namespace: kube-system }
      syncPolicy: { automated: { prune: true, selfHeal: true } }</pre>
<p>Only waves 0 to 2 get this chart version. Promoting the next wave is a one-line PR that adds <code>"3"</code> to the list, so it can be reviewed, audited and reverted.</p>
<p>Control planes and add-ons are moving. The slowest step is still ahead: thousands of Pods have to leave their nodes.</p>`,
        he: `<p>עם 50 clusters אתה כבר לא משדרג clusters. אתה מריץ progressive rollout שבו היחידה היא cluster. מחלקים את ה-clusters לגלים, וכל גל מתחיל רק אחרי שהקודם עבר soak. תוכנית טיפוסית:</p>
<table>
<tr><th>גל</th><th>Clusters</th><th>Soak לפני הגל הבא</th></tr>
<tr><td>0</td><td>Sandbox של הפלטפורמה (שלך, חד-פעמי)</td><td>עד שה-e2e suite ירוק</td></tr>
<tr><td>1</td><td>כל ה-clusters של dev</td><td>2-3 ימי עבודה (תעבורה אמיתית של מפתחים)</td></tr>
<tr><td>2</td><td>Staging ועוד <strong>cluster קנרית אחד ב-prod</strong> (ה-region הכי קטן, תעבורה אמיתית)</td><td>3-7 ימים, חייב לעבור peak שבועי</td></tr>
<tr><td>3</td><td>Prod, region אחד בכל פעם. אף פעם לא שני clusters שמשרתים אותם משתמשים במקביל</td><td>24-48 שעות לכל region</td></tr>
<tr><td>4</td><td>המאסף: clusters מיוחדים (GPU, PCI, single-tenant)</td><td>לפי הבעלים</td></tr>
</table>
<p>שים לב שהקנרית חייבת לעבור peak שבועי, ושאף פעם לא משדרגים יחד שני clusters שמשרתים אותם משתמשים: אחד מהם הוא ה-failover של השני. זכור גם את חלון ה-rollback של 7 ימים. הוא נספר לכל cluster בנפרד, אז החלט לגבי הקנרית לפני שהשבוע שלה נגמר.</p>
<p>Cluster נכנס לגל דרך <strong>labels</strong>, לא דרך גיליון אקסל. למשל <code>fleet.example.com/wave: "2"</code> על ה-cluster secret של Argo CD, על ה-workspace של Terraform ועל תגיות העלות. אותו label מניע את pipeline השדרוג, את פריסת ה-add-ons ואת ה-dashboards.</p>
<p>בין הגלים עומדים <strong>gates</strong>, והם צריכים להיות אוטומטיים ומשעממים:</p>
<ul>
<li>עדכון ה-control plane במצב Successful, וכל ה-add-ons במצב ACTIVE</li>
<li>אין Pods ב-<code>CrashLoopBackOff</code> או ב-<code>Pending</code> מעבר ל-baseline</li>
<li>שגיאות 5xx ו-latency של ה-apiserver בתוך ה-SLO, וקצב שריפת ה-error budget מתחת לסף</li>
<li>אין קריאות חדשות ל-APIs ישנים</li>
</ul>
<p>בן אדם מאשר את תחילת גל 3. לעצור, המערכת עוצרת לבד.</p>
<p>ככה ה-label עובד בפועל. ה-ApplicationSet הזה (אובייקט של Argo CD שיוצר Application אחד לכל cluster מתאים) מתקין גרסה נעוצה של Karpenter. הסתכל על ה-<code>selector</code>:</p>
<pre># ApplicationSet that installs a pinned add-on version only on wave &lt;= 2 clusters
apiVersion: argoproj.io/v1alpha1
kind: ApplicationSet
metadata: { name: karpenter, namespace: argocd }
spec:
  goTemplate: true
  generators:
  - clusters:
      selector:
        matchExpressions:
        - { key: fleet.example.com/wave, operator: In, values: ["0","1","2"] }
      values: { chartVersion: "1.8.1" }        # example version
  template:
    metadata: { name: 'karpenter-{{.name}}' }
    spec:
      project: platform
      source:
        repoURL: oci://public.ecr.aws/karpenter
        chart: karpenter
        targetRevision: '{{.values.chartVersion}}'
      destination: { server: '{{.server}}', namespace: kube-system }
      syncPolicy: { automated: { prune: true, selfHeal: true } }</pre>
<p>רק גלים 0 עד 2 מקבלים את גרסת ה-chart הזאת. קידום לגל הבא הוא PR של שורה אחת שמוסיף <code>"3"</code> לרשימה, ולכן יש לו review, יש לו audit, ואפשר לעשות לו revert.</p>
<p>ה-control planes וה-add-ons מתקדמים. השלב האיטי ביותר עוד לפנינו: אלפי Pods צריכים לעזוב את ה-nodes שלהם.</p>`
      }
    },
    {
      h: { en: "Rolling nodes: Karpenter drift, expiry and PDBs", he: "גלגול nodes: drift ו-expiry של Karpenter, ו-PDBs" },
      body: {
        en: `<p>Once the control plane is on 1.34, an <code>EC2NodeClass</code> that selects its AMI by alias (for example <code>al2023@latest</code>) starts to resolve to the 1.34 AMI. Karpenter sees that the existing nodes no longer match, marks them <strong>Drifted</strong> and replaces them. How fast is up to you. In this NodePool, look at the two <code>budgets</code>:</p>
<pre>apiVersion: karpenter.sh/v1
kind: NodePool
metadata: { name: general }
spec:
  template:
    spec:
      expireAfter: 720h                 # 30 days max node age
      terminationGracePeriod: 24h       # force-finish a drain stuck on a PDB after 24h
      nodeClassRef: { group: karpenter.k8s.aws, kind: EC2NodeClass, name: default }
  disruption:
    consolidationPolicy: WhenEmptyOrUnderutilized
    budgets:
    - nodes: "10%"                      # at most 10% of nodes disrupted at once
    - nodes: "0"                        # and none during business-hours peak
      schedule: "0 8 * * mon-fri"
      duration: 10h
      reasons: [Drifted, Underutilized]</pre>
<p>At most 10% of the nodes are disrupted at once, and none for drift or consolidation during working hours. <code>expireAfter</code> guarantees that no node lives forever, even if nothing drifts.</p>
<p>What usually slows the roll down is a <strong>PDB</strong> (PodDisruptionBudget), the object that says how many Pods of an app may be down at once. With <code>minAvailable: 100%</code>, <code>maxUnavailable: 0</code>, or a single replica with <code>minAvailable: 1</code>, eviction is impossible. The drain waits forever, the wave stalls, and someone is tempted to use <code>--disable-eviction</code>. So look for them before the wave. The first command lists PDBs that allow nothing, the second shows which nodes are drifted:</p>
<pre>kubectl get pdb -A -o json | jq -r '.items[] | select(.status.disruptionsAllowed==0)
  | "\\(.metadata.namespace)/\\(.metadata.name) allowed=0 healthy=\\(.status.currentHealthy)"'
kubectl get nodeclaims -o 'custom-columns=NAME:.metadata.name,DRIFT:.status.conditions[?(@.type=="Drifted")].status'</pre>
<p>For the ones you miss there is <code>terminationGracePeriod</code>. It's a policy decision made in calm times: "after 24 h we evict anyway". Publish it, so app teams know that a bad PDB delays them by a day and doesn't block the fleet.</p>
<blockquote>⚠️ Production tip: roll nodes per zone and watch capacity, not only correctness. 10% of 400 nodes is 40 new instances requested at once, and in a tight AZ that becomes <code>InsufficientInstanceCapacity</code> and Pending Pods. Give NodePools several instance families.</blockquote>
<p>Everything so far went forward. Now it's Thursday, and production is broken.</p>`,
        he: `<p>אחרי שה-control plane על 1.34, <code>EC2NodeClass</code> שבוחר AMI לפי alias (למשל <code>al2023@latest</code>) מתחיל להצביע על ה-AMI של 1.34. אז Karpenter רואה שה-nodes הקיימים כבר לא תואמים, מסמן אותם <strong>Drifted</strong> ומחליף אותם. כמה מהר? זה תלוי בך. ב-NodePool הזה, הסתכל על שני ה-<code>budgets</code>:</p>
<pre>apiVersion: karpenter.sh/v1
kind: NodePool
metadata: { name: general }
spec:
  template:
    spec:
      expireAfter: 720h                 # 30 days max node age
      terminationGracePeriod: 24h       # force-finish a drain stuck on a PDB after 24h
      nodeClassRef: { group: karpenter.k8s.aws, kind: EC2NodeClass, name: default }
  disruption:
    consolidationPolicy: WhenEmptyOrUnderutilized
    budgets:
    - nodes: "10%"                      # at most 10% of nodes disrupted at once
    - nodes: "0"                        # and none during business-hours peak
      schedule: "0 8 * * mon-fri"
      duration: 10h
      reasons: [Drifted, Underutilized]</pre>
<p>לכל היותר 10% מה-nodes מוחלפים בו זמנית, ובשעות העבודה אף אחד לא מוחלף בגלל drift או consolidation. ה-<code>expireAfter</code> מבטיח שאף node לא יחיה לנצח, גם אם אין drift.</p>
<p>מה שבדרך כלל מאט את הגלגול הוא <strong>PDB</strong> (PodDisruptionBudget), האובייקט שקובע כמה Pods של אפליקציה יכולים לרדת בו זמנית. עם <code>minAvailable: 100%</code>, עם <code>maxUnavailable: 0</code>, או עם replica אחד ו-<code>minAvailable: 1</code>, אי אפשר לפנות Pods בכלל. ה-drain מחכה לנצח, הגל נתקע, ומישהו מתפתה להריץ <code>--disable-eviction</code>. לכן מחפשים אותם לפני הגל. הפקודה הראשונה מציגה PDBs שלא מאפשרים כלום, והשנייה אילו nodes במצב drift:</p>
<pre>kubectl get pdb -A -o json | jq -r '.items[] | select(.status.disruptionsAllowed==0)
  | "\\(.metadata.namespace)/\\(.metadata.name) allowed=0 healthy=\\(.status.currentHealthy)"'
kubectl get nodeclaims -o 'custom-columns=NAME:.metadata.name,DRIFT:.status.conditions[?(@.type=="Drifted")].status'</pre>
<p>בשביל אלה שפספסת יש <code>terminationGracePeriod</code>. זו החלטת מדיניות שמקבלים בזמן רגוע: "אחרי 24 שעות מפנים בכל מקרה". פרסם אותה, כדי שצוותי האפליקציה ידעו ש-PDB גרוע מעכב אותם ביום, ולא חוסם את כל הצי.</p>
<blockquote>⚠️ טיפ לפרודקשן: גלגל nodes לפי zone, והסתכל על קיבולת ולא רק על נכונות. 10% מ-400 nodes הם 40 instances חדשים בבת אחת, וב-AZ צפוף זה הופך ל-<code>InsufficientInstanceCapacity</code> ול-Pods במצב Pending. תן ל-NodePools כמה משפחות של instances.</blockquote>
<p>עד כאן הכול הלך קדימה. עכשיו יום חמישי, ו-production שבור.</p>`
      }
    },
    {
      h: { en: "Thursday: what can really go back, and the add-on matrix", he: "יום חמישי: מה באמת אפשר להחזיר, ומטריצת ה-add-ons" },
      body: {
        en: `<p>First find out which part broke, because each one goes back differently:</p>
<ul>
<li><strong>Add-ons</strong>: usually yes, to a version that still supports the new minor. Keep the previous version pinned in Git, so the revert is one commit.</li>
<li><strong>Nodes</strong>: yes, roll back the AMI. The old kubelet is within the skew, since it is only N-1.</li>
<li><strong>Workload manifests</strong> that you moved to new API versions: yes, through Git.</li>
<li><strong>Control plane</strong>: on EKS, one minor back, within 7 days, and only if the cluster reached this version by an in-place upgrade.</li>
</ul>
<p>The last one has work attached. Kubelets may not be newer than the apiserver, so nodes already on 1.34 go back first (in Auto Mode, EKS does it for you). Add-on versions stay as they are, and you downgrade the ones that 1.33 doesn't support. The etcd data is kept. EKS checks all this in insights of the category <code>ROLLBACK_READINESS</code>, and here an ERROR does block you. Then you run the same <code>update-cluster-version</code> with the older version.</p>
<p>It's a real option, but too slow to be your first move in an outage. First shift traffic to a region that hasn't been upgraded, then decide calmly whether to fix forward or roll back.</p>
<p>Many of those Thursdays start with an add-on that never supported the new minor. So keep a <strong>compatibility matrix</strong> in the repo, with the minimum or tested version for each Kubernetes minor:</p>
<pre># add-ons.yaml (example)
k8s_1.33: { vpc-cni: v1.20.x, coredns: v1.12.x, karpenter: "1.5+", istio: "1.26+" }
k8s_1.34: { vpc-cni: v1.20.x, coredns: v1.12.x, karpenter: "1.6+", istio: "1.28+" }   # verify against vendor docs</pre>
<p>The upgrade pipeline reads it and refuses to start if a cell is empty. Typical offenders are the mesh (each Istio release supports a fixed window of Kubernetes minors), the CNI policy engine, CSI drivers, admission webhooks, and anything with <code>failurePolicy: Fail</code> whose own Pods may not schedule during the node roll.</p>
<p>Back to the ticket. You now have an answer for each question on the whiteboard: the sandbox goes first, a canary waits through a weekly peak, and a way back exists for a week. One more thing for your manager: Kubernetes ships about 3 minors a year and EKS standard support lasts 14 months. A fleet that upgrades once a year falls into extended support (6x the control plane price) and has to do two minors back to back. A steady quarterly cadence is cheaper than a yearly scramble.</p>
<p>What to remember: scan first, go in waves, and never have all regions on a version that hasn't soaked. The labels and ApplicationSets used here are explained in <a href="#/lesson/k8s-gitops-at-scale">multi-cluster GitOps at scale</a>, and the failover you rely on in <a href="#/lesson/k8s-multi-cluster">the lesson on multi-cluster</a>.</p>`,
        he: `<p>קודם מבררים איזה חלק נשבר, כי כל אחד חוזר אחורה אחרת:</p>
<ul>
<li><strong>Add-ons</strong>: בדרך כלל כן, לגרסה שעדיין תומכת ב-minor החדש. השאר את הגרסה הקודמת נעוצה ב-Git, כך שה-revert הוא commit אחד.</li>
<li><strong>Nodes</strong>: כן, מחזירים את ה-AMI. ה-kubelet הישן בתוך ה-skew, כי הוא רק N-1.</li>
<li><strong>Manifests</strong> שהעברת לגרסאות API חדשות: כן, דרך Git.</li>
<li><strong>Control plane</strong>: ב-EKS, minor אחד אחורה, בתוך 7 ימים, ורק אם ה-cluster הגיע לגרסה הזאת בשדרוג in-place.</li>
</ul>
<p>לאחרון נלווית עבודה. kubelet לא יכול להיות חדש יותר מה-apiserver, ולכן nodes שכבר על 1.34 חוזרים קודם (ב-Auto Mode, EKS עושה את זה בשבילך). גרסאות ה-add-ons נשארות כמו שהן, ואתה מוריד את אלה ש-1.33 לא תומך בהן. הנתונים ב-etcd נשמרים. EKS בודק את כל זה ב-insights מהקטגוריה <code>ROLLBACK_READINESS</code>, וכאן ERROR באמת חוסם אותך. אחר כך מריצים את אותה פקודה, <code>update-cluster-version</code>, עם הגרסה הישנה.</p>
<p>זו אפשרות אמיתית, אבל איטית מדי בתור הצעד הראשון בתקלה. קודם מעבירים תעבורה ל-region שעוד לא שודרג, ואז מחליטים ברוגע אם לתקן קדימה או לחזור.</p>
<p>הרבה ימי חמישי כאלה מתחילים ב-add-on שמעולם לא תמך ב-minor החדש. לכן שומרים ב-repo <strong>מטריצת תאימות</strong>, עם הגרסה המינימלית או הגרסה שנבדקה לכל minor של Kubernetes:</p>
<pre># add-ons.yaml (example)
k8s_1.33: { vpc-cni: v1.20.x, coredns: v1.12.x, karpenter: "1.5+", istio: "1.26+" }
k8s_1.34: { vpc-cni: v1.20.x, coredns: v1.12.x, karpenter: "1.6+", istio: "1.28+" }   # verify against vendor docs</pre>
<p>ה-pipeline של השדרוג קורא אותה ומסרב להתחיל אם יש תא ריק. החשודים הקבועים הם ה-mesh (כל גרסה של Istio תומכת בחלון קבוע של minors), מנוע ה-network policy, דרייברי CSI, admission webhooks, וכל דבר עם <code>failurePolicy: Fail</code> שה-Pods שלו עצמו אולי לא יעלו בזמן גלגול ה-nodes.</p>
<p>נחזור ל-ticket. עכשיו יש לך תשובה לכל שאלה על הלוח: ה-sandbox ראשון, הקנרית מחכה עד אחרי peak שבועי, והדרך חזרה פתוחה לשבוע. ועוד דבר אחד בשביל המנהל שלך: Kubernetes מוציא בערך 3 minors בשנה, וה-standard support של EKS נמשך 14 חודשים. צי שמשדרג פעם בשנה נופל ל-extended support (מחיר control plane פי 6) ונאלץ לעשות שני minors ברצף. קצב קבוע של פעם ברבעון זול יותר מריצה מטורפת פעם בשנה.</p>
<p>מה לזכור: קודם סורקים, מתקדמים בגלים, ואף פעם לא שמים את כל ה-regions על גרסה שלא עברה soak. ה-labels וה-ApplicationSets מכאן מוסברים בשיעור על <a href="#/lesson/k8s-gitops-at-scale">GitOps בקנה מידה</a>, וה-failover שאתה נשען עליו בשיעור על <a href="#/lesson/k8s-multi-cluster">multi-cluster</a>.</p>`
      }
    }
  ],
  diagram: `wave 0: sandbox ──gate──► wave 1: dev x12 ──soak 3d──► wave 2: staging + prod-canary (ap-south) ──soak 7d──►
wave 3: prod eu-west ──24h──► prod us-east ──24h──► prod us-west ──► wave 4: GPU / PCI
per cluster:  pre-flight (kubent, insights, PDB audit) → control plane N+1 → add-ons → nodes (Karpenter drift) → smoke + SLO gate`,
  handsOn: [
    { cmd: "aws eks list-insights --cluster-name prod-euw1-a --filter kubernetesVersions=1.34", what: { en: "List EKS upgrade insights (deprecated API usage, add-on and kubelet skew) for the target version before you start.", he: "מציג את ה-upgrade insights של EKS (שימוש ב-APIs ישנים, skew של add-ons ו-kubelet) לגרסת היעד, לפני שמתחילים." } },
    { cmd: "kubectl get --raw /metrics | grep apiserver_requested_deprecated_apis", what: { en: "See which deprecated APIs live clients still call, and in which release each will be removed.", he: "מראה לאילו APIs ישנים clients חיים עדיין קוראים, ובאיזו גרסה כל אחד מהם יימחק." } },
    { cmd: "pluto detect-files -d ./gitops --target-versions k8s=v1.34.0 -owide", what: { en: "Scan the Git source of truth for manifests that use removed API versions, so CI fails before the cluster does.", he: "סורק את ה-source of truth ב-Git ומחפש manifests עם גרסאות API שנמחקו, כדי שה-CI ייכשל לפני שה-cluster ייכשל." } },
    { cmd: "kubectl get pdb -A -o custom-columns=NS:.metadata.namespace,NAME:.metadata.name,ALLOWED:.status.disruptionsAllowed | awk '$3==0'", what: { en: "Find PDBs that currently allow zero disruptions; these will stall node drains during the roll.", he: "מוצא PDBs שכרגע מאפשרים אפס disruptions. הם אלה שיתקעו את ה-drain בזמן הגלגול." } },
    { cmd: "kubectl get nodes -L karpenter.sh/nodepool -o custom-columns=NAME:.metadata.name,KUBELET:.status.nodeInfo.kubeletVersion", what: { en: "Track the node roll: how many nodes still run the old kubelet version.", he: "עוקב אחרי גלגול ה-nodes: כמה nodes עדיין מריצים את ה-kubelet הישן." } }
  ],
  mnemonic: {
    en: "\"Scan, Brain, Add, Nodes, Soak\": scan APIs, control plane (the brain), add-ons, nodes, soak. And the brain can go back for one week only.",
    he: "\"סורקים, מוח, תוספים, nodes, soak\": סורקים APIs, משדרגים את ה-control plane (המוח), add-ons, nodes, ואז soak. והמוח יכול לחזור אחורה רק שבוע."
  },
  pitfalls: [
    { en: "Trusting only the deprecated-API metric. It resets on apiserver restart and misses a monthly CronJob or an operator that only writes the old API on rare events. Combine it with audit-log based insights and pluto in CI.", he: "לסמוך רק על ה-metric של APIs ישנים. הוא מתאפס ב-restart של ה-apiserver ומפספס CronJob חודשי או operator שכותב את ה-API הישן רק באירועים נדירים. תשלב אותו עם insights מבוססי audit log ועם pluto ב-CI." },
    { en: "Upgrading two production regions in the same wave. If the new version has a bug, you lost your failover target at the same time you needed it.", he: "לשדרג שני regions של prod באותו גל. אם יש באג בגרסה החדשה, איבדת את יעד ה-failover בדיוק כשהיית צריך אותו." },
    { en: "Letting nodes lag 3 minors because \"skew allows it\". You then cannot upgrade the control plane until nodes catch up, and the forced catch-up happens under extended-support pressure.", he: "לתת ל-nodes לפגר 3 minors כי \"ה-skew מרשה\". אחרי זה אי אפשר לשדרג את ה-control plane עד שה-nodes יתעדכנו, וההשלמה הכפויה קורית תחת לחץ של extended support." },
    { en: "No soak across a peak. A version that is fine on a quiet Tuesday can fail on Friday's batch peak (new apiserver defaults, changed APF limits, a slower webhook).", he: "בלי soak שעובר peak. גרסה שעובדת מצוין ביום שלישי שקט יכולה ליפול ב-peak של batch ביום שישי: defaults חדשים ב-apiserver, מגבלות APF ששונו, webhook איטי יותר." }
  ],
  interview: [
    {
      q: { en: "You own 50 EKS clusters across 4 regions. Walk me through how you upgrade them from 1.33 to 1.34.", he: "יש לך 50 clusters של EKS בארבעה regions. תסביר איך אתה משדרג אותם מ-1.33 ל-1.34." },
      a: {
        en: "Start with readiness: deprecated APIs from three sources (apiserver metric, EKS insights from audit logs, pluto on Git), the add-on matrix for 1.34, PDBs with zero allowed disruptions, and capacity headroom for the node roll. Then waves driven by cluster labels: sandbox, all dev, staging plus one small prod canary cluster with real traffic, then prod one region at a time, special clusters last. Per cluster: control plane, then add-ons via ApplicationSets pinned per wave, then nodes via Karpenter drift with a disruption budget and terminationGracePeriod. Gates are automated: update status, add-on health, Pod health versus baseline, apiserver and app SLOs, burn rate. The key point: an EKS control plane can go back only one minor, within 7 days and after the nodes, which is too slow for an outage. So the safety net is never having all regions on the new version until it soaked, and keeping traffic failover between regions tested.",
        he: "מתחילים במוכנות: APIs ישנים משלושה מקורות (ה-metric של ה-apiserver, ה-insights של EKS מה-audit logs, ו-pluto על Git), מטריצת ה-add-ons ל-1.34, PDBs עם אפס disruptions מותרים, ומרווח קיבולת לגלגול ה-nodes. אחר כך גלים שמונעים על ידי labels של clusters: sandbox, כל ה-dev, staging ועוד cluster קנרית קטן ב-prod עם תעבורה אמיתית, ואז prod, region אחד בכל פעם, ו-clusters מיוחדים בסוף. בכל cluster: control plane, אחריו add-ons דרך ApplicationSets שנעוצים לפי גל, ואז nodes דרך drift של Karpenter עם disruption budget ו-terminationGracePeriod. ה-gates אוטומטיים: סטטוס העדכון, בריאות ה-add-ons, בריאות Pods מול baseline, SLOs של ה-apiserver ושל האפליקציות, burn rate. הנקודה המרכזית: control plane של EKS יכול לחזור רק minor אחד, בתוך 7 ימים ואחרי ה-nodes, וזה איטי מדי בזמן תקלה. לכן רשת הביטחון היא לא לשים את כל ה-regions על הגרסה החדשה לפני שהיא עברה soak, ולשמור על failover בין regions שבאמת נבדק."
      }
    },
    {
      q: { en: "When would you choose blue/green clusters over in-place upgrades?", he: "מתי תבחר ב-blue/green clusters במקום שדרוג in-place?" },
      a: {
        en: "When the change is bigger than one minor or touches things in-place cannot change: skipping minors, a new VPC or CIDR plan, a CNI swap, moving to a managed mode, or when a high-risk change needs a fast rollback. The price is double capacity during overlap, new identities (OIDC issuer, Pod Identity associations), stateful data that must be migrated, and the requirement that the cluster be 100% reproducible from Git. For a normal one-minor upgrade on stateful clusters, in-place with waves is cheaper and safer.",
        he: "כשהשינוי גדול מ-minor אחד או נוגע בדברים ששדרוג in-place לא יכול לשנות: דילוג על minors, VPC או תכנון CIDR חדש, החלפת CNI, מעבר ל-mode מנוהל, או כשצריך rollback מהיר לשינוי בסיכון גבוה. המחיר: קיבולת כפולה בזמן החפיפה, זהויות חדשות (OIDC issuer, שיוכים של Pod Identity), data עם state שצריך להעביר, והדרישה שה-cluster יהיה ניתן לשחזור מ-Git במאה אחוז. לשדרוג רגיל של minor אחד ב-clusters עם state, in-place בגלים זול ובטוח יותר."
      }
    },
    {
      q: { en: "Node drains are stuck on 30 PDBs across the fleet during an upgrade wave. What do you do now and what do you change for next time?", he: "בזמן גל שדרוג, ה-drain של nodes תקוע על 30 PDBs בצי. מה אתה עושה עכשיו ומה אתה משנה לפעם הבאה?" },
      a: {
        en: "Now: list PDBs with disruptionsAllowed=0 and classify them: single-replica with minAvailable 1 (scale to 2 temporarily with the owner), PDBs over unhealthy Pods (fix the app or use unhealthyPodEvictionPolicy: AlwaysAllow), and over-strict 100% PDBs. Don't bypass eviction blindly; stateful quorum systems really need their PDB. Next time: a pre-flight PDB audit that fails the wave, an admission policy (Kyverno or ValidatingAdmissionPolicy) that rejects PDBs which can never allow a disruption, and a published Karpenter terminationGracePeriod so the platform evicts after a known time.",
        he: "עכשיו: מוציאים רשימה של PDBs עם disruptionsAllowed=0 וממיינים. replica אחד עם minAvailable 1: מגדילים זמנית ל-2 יחד עם הבעלים. PDBs על Pods לא בריאים: מתקנים את האפליקציה או משתמשים ב-unhealthyPodEvictionPolicy: AlwaysAllow. PDBs קשוחים של 100%: מתקנים. לא עוקפים eviction בעיניים עצומות, כי מערכות quorum עם state באמת צריכות את ה-PDB שלהן. לפעם הבאה: בדיקת PDB ב-pre-flight שמכשילה את הגל, admission policy (Kyverno או ValidatingAdmissionPolicy) שדוחה PDBs שלעולם לא יאפשרו disruption, ו-terminationGracePeriod של Karpenter שמפורסם לכולם, כדי שהפלטפורמה תפנה אחרי זמן ידוע."
      }
    }
  ],
  quiz: [
    {
      q: { en: "kube-apiserver is on 1.34. Which kubelet version is NOT allowed by the skew policy?", he: "ה-kube-apiserver על 1.34. איזו גרסת kubelet אסורה לפי ה-skew policy?" },
      options: [
        { en: "1.31", he: "1.31" },
        { en: "1.33", he: "1.33" },
        { en: "1.35", he: "1.35" },
        { en: "1.34", he: "1.34" }
      ],
      answer: 2,
      explain: { en: "kubelet may be up to 3 minors older than the apiserver (1.31-1.34 are fine) but never newer. That is why the control plane always upgrades first.", he: "ה-kubelet יכול להיות עד 3 minors ישן יותר מה-apiserver (1.31 עד 1.34 בסדר), אבל אף פעם לא חדש יותר. בגלל זה ה-control plane תמיד משודרג ראשון." }
    },
    {
      q: { en: "Wave 3 upgraded prod eu-west to 1.34 ten days ago, and now a critical regression appears. What is the realistic way back?", he: "לפני עשרה ימים גל 3 שדרג את prod eu-west ל-1.34, ועכשיו מופיעה רגרסיה קריטית. מהי הדרך המציאותית לחזור?" },
      options: [
        { en: "aws eks update-cluster-version --kubernetes-version 1.33", he: "aws eks update-cluster-version --kubernetes-version 1.33" },
        { en: "Restore etcd from the pre-upgrade snapshot", he: "לשחזר את etcd מה-snapshot שלפני השדרוג" },
        { en: "Shift traffic to a region still on 1.33 and fix forward (or roll back the add-on/AMI if it is the culprit)", he: "להעביר תעבורה ל-region שעדיין על 1.33 ולתקן קדימה (או להחזיר את ה-add-on או ה-AMI אם הם האשמים)" },
        { en: "Delete and recreate the node groups on 1.33", he: "למחוק וליצור מחדש את ה-node groups על 1.33" }
      ],
      answer: 2,
      explain: { en: "EKS can roll a control plane back one minor only within 7 days of the upgrade, so after ten days the first command is refused, and you have no etcd access. Add-ons and node AMIs can still be reverted. Even inside the window the nodes must go back first, so cross-region failover is the fast safety net.", he: "EKS מחזיר control plane minor אחד אחורה רק בתוך 7 ימים מהשדרוג, ולכן אחרי עשרה ימים הפקודה הראשונה נדחית, ול-etcd אין לך גישה. את ה-add-ons ואת ה-AMI של ה-nodes עדיין אפשר להחזיר. גם בתוך החלון ה-nodes חייבים לחזור קודם, ולכן failover בין regions הוא רשת הביטחון המהירה." }
    },
    {
      q: { en: "Which detection method finds a deprecated API used only by a CronJob that runs on the 1st of the month, before the cluster is upgraded?", he: "איזו שיטת זיהוי תמצא API ישן שמשמש רק CronJob שרץ ב-1 לחודש, לפני שמשדרגים את ה-cluster?" },
      options: [
        { en: "The apiserver_requested_deprecated_apis metric, checked today", he: "ה-metric בשם apiserver_requested_deprecated_apis, נבדק היום" },
        { en: "pluto scanning the manifests in Git", he: "pluto שסורק את ה-manifests ב-Git" },
        { en: "kubectl get events", he: "kubectl get events" },
        { en: "kubectl version --short", he: "kubectl version --short" }
      ],
      answer: 1,
      explain: { en: "Runtime signals only see calls that happened recently. Static scanning of the source of truth (pluto, or kubent on deployed objects) catches it regardless of when it runs. EKS insights look back 30 days, which would also help.", he: "סימנים בזמן ריצה רואים רק קריאות שקרו לאחרונה. סריקה סטטית של ה-source of truth (pluto, או kubent על אובייקטים מותקנים) תופסת את זה בלי קשר למתי זה רץ. ה-insights של EKS מסתכלים 30 ימים אחורה, וגם זה היה עוזר." }
    },
    {
      q: { en: "Karpenter shows many nodes Drifted after a control plane upgrade but replaces them very slowly. Which is the most likely cause?", he: "אחרי שדרוג control plane, Karpenter מראה הרבה nodes במצב Drifted אבל מחליף אותם לאט מאוד. מה הסיבה הסבירה ביותר?" },
      options: [
        { en: "The EC2NodeClass AMI alias did not resolve", he: "ה-alias של ה-AMI ב-EC2NodeClass לא התפענח" },
        { en: "A disruption budget (e.g. nodes: 10% or a 0 window) plus PDBs limiting evictions", he: "disruption budget (למשל nodes: 10% או חלון של 0) ועוד PDBs שמגבילים evictions" },
        { en: "kube-proxy is one minor behind", he: "ה-kube-proxy בפיגור של minor אחד" },
        { en: "The cluster is in extended support", he: "ה-cluster נמצא ב-extended support" }
      ],
      answer: 1,
      explain: { en: "If the nodes are marked Drifted, the AMI resolved fine. Throughput of the roll is bounded by NodePool disruption budgets and by how fast Pods can be evicted under their PDBs, which is working as designed unless a PDB allows zero.", he: "אם ה-nodes מסומנים Drifted, ה-AMI התפענח בסדר. קצב הגלגול מוגבל על ידי ה-disruption budgets של ה-NodePool ועל ידי הקצב שבו אפשר לפנות Pods תחת ה-PDBs שלהם. זה עובד כמתוכנן, אלא אם יש PDB שמאפשר אפס." }
    }
  ],
  related: ["k8s-day2-upgrades", "k8s-multi-cluster", "k8s-node-autoprovisioning", "cloud-managed-k8s-compare", "k8s-argocd", "k8s-gitops-at-scale"]
});

/* ------------------------------------------------------------------ */
INFRA.lessons.push({
  id: "k8s-gitops-at-scale",
  track: "kubernetes",
  order: 52,
  icon: "🗂️",
  level: 3,
  minutes: 16,
  title: { en: "Multi-Cluster GitOps at Scale", he: "GitOps בקנה מידה: הרבה clusters, הרבה apps" },
  tldr: {
    en: "At fleet scale, GitOps is a distributed system: a repo layout that separates 'what' (apps) from 'where' (clusters, envs), ApplicationSets that stamp Applications from generators, a topology choice (hub-spoke vs Argo CD per cluster), and capacity planning for the controller and repo-server, because manifest generation for thousands of apps is real CPU.",
    he: "בקנה מידה של צי, GitOps הוא מערכת מבוזרת. צריך layout של repo שמפריד בין 'מה' (apps) לבין 'איפה' (clusters וסביבות), ApplicationSets שמייצרים Applications מתוך generators, החלטה על טופולוגיה (hub-spoke או Argo CD לכל cluster), ותכנון קיבולת ל-controller ול-repo-server. ייצור manifests לאלפי apps שורף CPU אמיתי."
  },
  intro: {
    en: `<p>Argo CD worked beautifully with one cluster and a dozen apps. A year later there are 40 clusters and 300 services. Adding a cluster means copying 50 YAML files, a merge to <code>main</code> reaches production in minutes everywhere at once, and today a developer asks why their commit still isn't live after a quarter of an hour.</p>
<p>None of these is a bug. They're what GitOps looks like when it becomes a distributed system. In this lesson we fix them one at a time: a repo layout without copies, a decision about where Argo CD runs, enough capacity for thousands of apps, and a rollout that doesn't hit the whole fleet together. By the end you'll be able to answer that developer too.</p>`,
    he: `<p>עם cluster אחד ותריסר apps, Argo CD עבד מצוין. שנה אחר כך יש 40 clusters ו-300 שירותים. להוסיף cluster זה להעתיק 50 קובצי YAML, merge ל-<code>main</code> מגיע תוך דקות לכל production בבת אחת, והיום מפתח שואל למה ה-commit שלו עדיין לא באוויר אחרי רבע שעה.</p>
<p>אף אחד מאלה הוא לא באג. ככה GitOps נראה כשהוא הופך למערכת מבוזרת. בשיעור הזה נפתור אותם אחד אחד: layout של repo בלי עותקים, החלטה איפה Argo CD רץ, מספיק קיבולת לאלפי apps, ופריסה שלא פוגעת בכל הצי ביחד. בסוף תוכל לענות גם למפתח ההוא.</p>`
  },
  analogy: {
    en: "A franchise with 50 restaurants. The recipe book (Git) is written once; each branch has a small card of local differences (overlays: oven size, local suppliers). Head office can either send one inspector who drives to every branch (hub-spoke) or hire a manager inside each branch who reads the same book (one Argo CD per cluster). One inspector is simpler to manage, until there are 500 branches and he spends all day on the road.",
    he: "רשת עם 50 מסעדות. ספר המתכונים (Git) נכתב פעם אחת, ולכל סניף יש כרטיס קטן של הבדלים מקומיים (overlays: גודל התנור, ספקים מקומיים). המטה יכול לשלוח מפקח אחד שנוסע לכל הסניפים (hub-spoke), או להעסיק מנהל בתוך כל סניף שקורא מאותו ספר (Argo CD לכל cluster). מפקח אחד פשוט יותר לנהל, עד שיש 500 סניפים והוא מבלה את כל היום על הכביש."
  },
  sections: [
    {
      h: { en: "A repo without copies: app, environment, cluster", he: "repo בלי עותקים: app, סביבה ו-cluster" },
      body: {
        en: `<p>The copies come from mixing three questions in one file. The layout that survives growth keeps them apart: <strong>app</strong> (base manifests or a chart), <strong>environment</strong> (values for dev, staging, prod), and <strong>cluster</strong> (region-specific bits such as ingress hostnames and IAM role ARNs). Find the three in this tree:</p>
<pre>gitops/
├── apps/
│   └── checkout/
│       ├── base/                    # Kustomize base or Helm chart + values.yaml
│       └── overlays/
│           ├── dev/  staging/  prod/            # env-level values
├── clusters/
│   ├── prod-euw1-a/config.json      # {"env":"prod","region":"eu-west-1","wave":"3"}
│   └── prod-use1-a/config.json
├── platform/                        # add-ons: karpenter, istio, external-secrets...
│   └── istio/values-{{env}}.yaml
└── bootstrap/
    └── root-appsets.yaml            # the only thing applied by hand, once</pre>
<p>An app is described once, and a cluster is one small <code>config.json</code>. Something still has to combine them. The older way is <strong>app-of-apps</strong>: an Application that points at a folder of Application manifests. It's still good for bootstrapping, but it doesn't template, so 50 clusters means 50 copies. An <strong>ApplicationSet</strong> replaces the copies with a template and a <em>generator</em>, which produces the list to fill it with:</p>
<table>
<tr><th>Generator</th><th>Produces one Application per…</th><th>Typical use</th></tr>
<tr><td><code>clusters</code></td><td>Registered cluster (filtered by labels)</td><td>Platform add-ons on every cluster, by wave</td></tr>
<tr><td><code>git</code> (directories / files)</td><td>Folder or config file in a repo</td><td>One app per folder; one cluster per <code>config.json</code></td></tr>
<tr><td><code>matrix</code></td><td>Cartesian product of two generators</td><td>Every app × every cluster of its env</td></tr>
<tr><td><code>merge</code></td><td>Base generator, overridden by another</td><td>Defaults plus per-cluster exceptions</td></tr>
<tr><td><code>pullRequest</code></td><td>Open PR</td><td>Preview environments</td></tr>
</table>
<p>Here is <code>matrix</code> in use for checkout. The generators at the top decide how many Applications there will be, and the template uses each cluster's name and labels:</p>
<pre>apiVersion: argoproj.io/v1alpha1
kind: ApplicationSet
metadata: { name: checkout, namespace: argocd }
spec:
  goTemplate: true
  goTemplateOptions: ["missingkey=error"]
  generators:
  - matrix:
      generators:
      - clusters:
          selector: { matchLabels: { env: prod } }
      - git:
          repoURL: https://git.example.com/platform/gitops.git
          revision: main
          files: [{ path: "apps/checkout/overlays/prod/config.json" }]
  template:
    metadata:
      name: 'checkout-{{.name}}'
      labels: { app: checkout, wave: '{{index .metadata.labels "fleet.example.com/wave"}}' }
    spec:
      project: payments
      source:
        repoURL: https://git.example.com/platform/gitops.git
        targetRevision: main
        path: apps/checkout/overlays/prod
        kustomize:
          patches:
          - target: { kind: Deployment, name: checkout }
            patch: |-
              - op: add
                path: /spec/template/metadata/labels/region
                value: '{{index .metadata.labels "topology.kubernetes.io/region"}}'
      destination: { server: '{{.server}}', namespace: checkout }
      syncPolicy:
        automated: { prune: true, selfHeal: true }
        syncOptions: [ServerSideApply=true, CreateNamespace=true]</pre>
<p>Every cluster labelled <code>env: prod</code> is combined with the app's prod config file, so ten prod clusters give ten Applications, named <code>checkout-</code> plus the cluster name. Adding the eleventh cluster is one label and no new YAML.</p>
<blockquote>⚠️ Production tip: that power works in reverse too. If somebody renames the label, the generator returns zero clusters, every generated Application can be deleted, and with prune on, so can their workloads. Set <code>missingkey=error</code>, and use <code>preserveResourcesOnDeletion</code> or the controller's <code>applicationsetcontroller.policy</code>. Its value <code>create-update</code> never deletes.</blockquote>
<p>The template sends each Application to a <code>destination</code> cluster. Which Argo CD is doing the sending?</p>`,
        he: `<p>העותקים נולדים כשמערבבים שלוש שאלות בקובץ אחד. ה-layout ששורד גדילה מפריד ביניהן: <strong>app</strong> (manifests בסיסיים או chart), <strong>סביבה</strong> (values של dev, staging, prod) ו-<strong>cluster</strong> (דברים ספציפיים ל-region, כמו hostnames של ingress או ARN של IAM role). מצא את שלושתן בעץ הזה:</p>
<pre>gitops/
├── apps/
│   └── checkout/
│       ├── base/                    # Kustomize base or Helm chart + values.yaml
│       └── overlays/
│           ├── dev/  staging/  prod/            # env-level values
├── clusters/
│   ├── prod-euw1-a/config.json      # {"env":"prod","region":"eu-west-1","wave":"3"}
│   └── prod-use1-a/config.json
├── platform/                        # add-ons: karpenter, istio, external-secrets...
│   └── istio/values-{{env}}.yaml
└── bootstrap/
    └── root-appsets.yaml            # the only thing applied by hand, once</pre>
<p>app מתואר פעם אחת, ו-cluster הוא קובץ <code>config.json</code> קטן אחד. מישהו עדיין צריך לחבר ביניהם. הדרך הוותיקה היא <strong>app-of-apps</strong>: Application שמצביע על תיקייה של Applications. היא עדיין טובה ל-bootstrap, אבל אין בה templating, ולכן 50 clusters הם 50 עותקים. <strong>ApplicationSet</strong> מחליף את העותקים בתבנית וב-<em>generator</em>, שמייצר את הרשימה שממלאת אותה:</p>
<table>
<tr><th>Generator</th><th>מייצר Application אחד לכל…</th><th>שימוש טיפוסי</th></tr>
<tr><td><code>clusters</code></td><td>cluster רשום (מסונן לפי labels)</td><td>add-ons של הפלטפורמה על כל cluster, לפי גל</td></tr>
<tr><td><code>git</code> (directories / files)</td><td>תיקייה או קובץ config ב-repo</td><td>app אחד לכל תיקייה, cluster אחד לכל <code>config.json</code></td></tr>
<tr><td><code>matrix</code></td><td>מכפלה של שני generators</td><td>כל app כפול כל cluster בסביבה שלו</td></tr>
<tr><td><code>merge</code></td><td>generator בסיסי שאחר דורס אותו</td><td>defaults ועוד חריגים לכל cluster</td></tr>
<tr><td><code>pullRequest</code></td><td>PR פתוח</td><td>סביבות preview</td></tr>
</table>
<p>ככה נראה <code>matrix</code> עבור checkout. ה-generators למעלה קובעים כמה Applications יהיו, והתבנית משתמשת בשם וב-labels של כל cluster:</p>
<pre>apiVersion: argoproj.io/v1alpha1
kind: ApplicationSet
metadata: { name: checkout, namespace: argocd }
spec:
  goTemplate: true
  goTemplateOptions: ["missingkey=error"]
  generators:
  - matrix:
      generators:
      - clusters:
          selector: { matchLabels: { env: prod } }
      - git:
          repoURL: https://git.example.com/platform/gitops.git
          revision: main
          files: [{ path: "apps/checkout/overlays/prod/config.json" }]
  template:
    metadata:
      name: 'checkout-{{.name}}'
      labels: { app: checkout, wave: '{{index .metadata.labels "fleet.example.com/wave"}}' }
    spec:
      project: payments
      source:
        repoURL: https://git.example.com/platform/gitops.git
        targetRevision: main
        path: apps/checkout/overlays/prod
        kustomize:
          patches:
          - target: { kind: Deployment, name: checkout }
            patch: |-
              - op: add
                path: /spec/template/metadata/labels/region
                value: '{{index .metadata.labels "topology.kubernetes.io/region"}}'
      destination: { server: '{{.server}}', namespace: checkout }
      syncPolicy:
        automated: { prune: true, selfHeal: true }
        syncOptions: [ServerSideApply=true, CreateNamespace=true]</pre>
<p>כל cluster עם ה-label <code>env: prod</code> מצטרף לקובץ ה-config של prod, כך שעשרה clusters ב-prod נותנים עשרה Applications, ששמם <code>checkout-</code> ואחריו שם ה-cluster. להוסיף את ה-cluster ה-11 זה label אחד, בלי YAML חדש.</p>
<blockquote>⚠️ טיפ לפרודקשן: הכוח הזה עובד גם הפוך. אם מישהו משנה את שם ה-label, ה-generator מחזיר אפס clusters, כל ה-Applications שנוצרו יכולים להימחק, ועם prune דולק גם ה-workloads שלהם. הגדר <code>missingkey=error</code>, והשתמש ב-<code>preserveResourcesOnDeletion</code> או ב-<code>applicationsetcontroller.policy</code> של ה-controller. הערך <code>create-update</code> שלו אף פעם לא מוחק.</blockquote>
<p>התבנית שולחת כל Application ל-<code>destination</code>, כלומר ל-cluster היעד. איזה Argo CD שולח?</p>`
      }
    },
    {
      h: { en: "Where does Argo CD run: one hub, or one per cluster?", he: "איפה Argo CD רץ: hub אחד, או אחד לכל cluster?" },
      body: {
        en: `<p>There are two answers. In <strong>hub-spoke</strong>, one Argo CD manages many clusters. In the other, every cluster runs its own. Read the table by asking what happens when one Argo CD is broken into, and what happens when it's down:</p>
<table>
<tr><th></th><th>Hub-spoke (one Argo CD manages many clusters)</th><th>Argo CD per cluster</th></tr>
<tr><td>Single pane of glass</td><td>Yes: one UI, one RBAC, one ApplicationSet sees all clusters</td><td>No: need an aggregation layer for fleet view</td></tr>
<tr><td>Credentials</td><td>The hub holds admin-ish credentials to every cluster: a crown jewel</td><td>Each instance only touches its own cluster</td></tr>
<tr><td>Network</td><td>Hub must reach every apiserver (private endpoints, VPC peering / PrivateLink)</td><td>Only outbound to Git and registry</td></tr>
<tr><td>Blast radius</td><td>Hub outage = no deploys anywhere (running workloads keep running)</td><td>Isolated per cluster</td></tr>
<tr><td>Scaling</td><td>Controller watches every resource in every cluster: memory grows with fleet size</td><td>Naturally sharded</td></tr>
<tr><td>Upgrading Argo CD</td><td>Once</td><td>50 times (but you have a fleet process for that)</td></tr>
</table>
<p>The hub is easier to work with, and it's also one place that can reach everything. The common compromise is <strong>one hub per environment or per region</strong> (a prod hub and a non-prod hub), each managing tens of clusters, plus a separate management cluster for the hubs themselves.</p>
<p>There is also a middle way, pull-based agents: the <code>argocd-agent</code> project, or Flux running in each cluster. They aim for a central view while each cluster reconciles itself. Check their current maturity before you bet on them.</p>
<p>In a hub, a cluster has to be registered, and this is where the labels from the previous section are born:</p>
<pre># register a spoke with labels that generators select on
argocd cluster add arn:aws:eks:eu-west-1:111122223333:cluster/prod-euw1-a \\
  --name prod-euw1-a --label env=prod --label fleet.example.com/wave=3 \\
  --label topology.kubernetes.io/region=eu-west-1
# on EKS prefer IAM auth (awsAuthConfig with a role) over a long-lived bearer token</pre>
<p>Look again at <code>wave=3</code>. It costs nothing now, and we'll need it when we roll out gradually. The last comment matters as well: a role can be revoked and expires by itself, while a bearer token on the hub is a key to production.</p>
<p>So the hub is chosen and 40 clusters are registered. This is usually when it becomes slow.</p>`,
        he: `<p>יש שתי תשובות. ב-<strong>hub-spoke</strong>, Argo CD אחד מנהל הרבה clusters. באפשרות השנייה כל cluster מריץ אחד משלו. קרא את הטבלה עם שתי שאלות: מה קורה כשפורצים ל-Argo CD אחד, ומה קורה כשהוא נופל:</p>
<table>
<tr><th></th><th>Hub-spoke (Argo CD אחד מנהל הרבה clusters)</th><th>Argo CD לכל cluster</th></tr>
<tr><td>מבט אחד על הכל</td><td>כן: UI אחד, RBAC אחד, ו-ApplicationSet אחד רואה את כל ה-clusters</td><td>לא: צריך שכבת איסוף בשביל מבט על הצי</td></tr>
<tr><td>Credentials</td><td>ה-hub מחזיק credentials כמעט admin לכל cluster. זה ה-crown jewel</td><td>כל instance נוגע רק ב-cluster שלו</td></tr>
<tr><td>רשת</td><td>ה-hub צריך להגיע לכל apiserver (private endpoints, VPC peering או PrivateLink)</td><td>רק תעבורה יוצאת ל-Git ול-registry</td></tr>
<tr><td>Blast radius</td><td>ה-hub נופל = אין deploys בשום מקום (מה שרץ ממשיך לרוץ)</td><td>מבודד לכל cluster</td></tr>
<tr><td>Scaling</td><td>ה-controller עושה watch על כל resource בכל cluster, והזיכרון גדל עם הצי</td><td>מחולק באופן טבעי</td></tr>
<tr><td>שדרוג Argo CD</td><td>פעם אחת</td><td>50 פעמים (אבל יש לך תהליך צי בשביל זה)</td></tr>
</table>
<p>עם hub נוח יותר לעבוד, והוא גם מקום אחד שמגיע לכל דבר. הפשרה הנפוצה היא <strong>hub אחד לכל סביבה או לכל region</strong> (hub ל-prod ו-hub ל-non-prod), כשכל אחד מנהל עשרות clusters, ועוד management cluster נפרד בשביל ה-hubs עצמם.</p>
<p>יש גם דרך ביניים, agents במודל pull: הפרויקט <code>argocd-agent</code>, או Flux שרץ בכל cluster. הם מנסים לתת מבט מרכזי, כשכל cluster עושה reconcile לעצמו. בדוק כמה הם בשלים היום לפני שאתה מהמר עליהם.</p>
<p>ב-hub צריך לרשום כל cluster, וכאן נולדים ה-labels מהסעיף הקודם:</p>
<pre># register a spoke with labels that generators select on
argocd cluster add arn:aws:eks:eu-west-1:111122223333:cluster/prod-euw1-a \\
  --name prod-euw1-a --label env=prod --label fleet.example.com/wave=3 \\
  --label topology.kubernetes.io/region=eu-west-1
# on EKS prefer IAM auth (awsAuthConfig with a role) over a long-lived bearer token</pre>
<p>הסתכל שוב על <code>wave=3</code>. כרגע הוא לא עולה כלום, ונצטרך אותו כשנפרוס בהדרגה. גם ההערה האחרונה חשובה: role אפשר לבטל והוא פג לבד, אבל bearer token שיושב על ה-hub הוא מפתח ל-production.</p>
<p>אז בחרנו hub, ו-40 clusters רשומים. בדרך כלל זה הרגע שבו הוא נעשה איטי.</p>`
      }
    },
    {
      h: { en: "Why is it slow? Three components, three reasons", he: "למה זה איטי? שלושה רכיבים, שלוש סיבות" },
      body: {
        en: `<p>"Argo CD is slow" can mean three different things, because three components do the heavy work:</p>
<ul>
<li>The <strong>application-controller</strong> keeps a watch cache of every managed resource in every cluster and computes diffs. It is sharded <strong>by cluster</strong>: you scale the StatefulSet and set the replica count. The <code>round-robin</code> and <code>consistent-hashing</code> algorithms spread clusters better than the default <code>legacy</code> hash (the docs still call both experimental). One giant cluster lands on one shard either way.</li>
<li>The <strong>repo-server</strong> runs <code>helm template</code> or <code>kustomize build</code> for every app on every refresh. In a monorepo <strong>any commit</strong> changes the revision, and can invalidate the cached manifests of every app in it. 3000 apps × a 2-second Helm render = 100 CPU-minutes per commit.</li>
<li><strong>Redis</strong> holds the manifest and cluster caches. When it's evicted or restarted, everything is generated again at once.</li>
</ul>
<p>These are the settings that address them. The one with the biggest effect in a monorepo is the annotation at the end:</p>
<pre># argocd-cmd-params-cm (values are starting points, tune with metrics)
controller.sharding.algorithm: round-robin
controller.status.processors: "50"        # default 20
controller.operation.processors: "25"     # default 10
controller.repo.server.timeout.seconds: "180"
reposerver.parallelism.limit: "10"        # cap concurrent renders per repo-server Pod
# argocd-cm
timeout.reconciliation: 300s              # default 120s polling (+ up to 60s jitter); use Git webhooks instead
---
# on each Application: only regenerate when these paths change
metadata:
  annotations:
    argocd.argoproj.io/manifest-generate-paths: .;../../base</pre>
<p>With <code>manifest-generate-paths</code>, a commit that touches only payments no longer renders the other apps. The webhook hinted at in the comment removes the other delay: without it, Argo CD asks Git every two minutes, plus up to a minute of jitter.</p>
<p>If that isn't enough, there are more levers. Add repo-server replicas, since it's stateless. Split a huge monorepo into an apps repo and a config repo. Render Helm charts in CI (the "rendered manifests" pattern), so Argo CD only applies YAML. And exclude noisy kinds that you don't manage with <code>resource.exclusions</code>: Events, high-churn CRDs, and Endpoints and EndpointSlices, which the default install already excludes since Argo CD 3.0.</p>
<blockquote>💡 Real world: measure before you scale. Watch <code>argocd_app_reconcile</code> (a histogram), <code>argocd_repo_pending_request_total</code>, <code>argocd_git_request_duration_seconds</code>, and controller memory per shard. The cause is almost always a CPU-throttled repo-server, a monorepo that busts the cache on every commit, or one shard that owns the biggest cluster.</blockquote>
<p>Now commits arrive quickly. That makes the next problem worse: they arrive quickly <em>everywhere</em>.</p>`,
        he: `<p>המשפט "Argo CD איטי" יכול להיות שלושה דברים שונים, כי שלושה רכיבים עושים את העבודה הכבדה:</p>
<ul>
<li>ה-<strong>application-controller</strong> מחזיק watch cache של כל resource מנוהל בכל cluster ומחשב diffs. הוא מחולק ל-shards <strong>לפי cluster</strong>: מגדילים את ה-StatefulSet ומגדירים את מספר ה-replicas. האלגוריתמים <code>round-robin</code> ו-<code>consistent-hashing</code> מפזרים clusters טוב יותר מה-hash של ברירת המחדל, <code>legacy</code> (בתיעוד שניהם עדיין מוגדרים ניסיוניים). בכל מקרה, cluster ענק אחד נוחת על shard אחד.</li>
<li>ה-<strong>repo-server</strong> מריץ <code>helm template</code> או <code>kustomize build</code> לכל app בכל refresh. ב-monorepo, <strong>כל commit</strong> משנה את ה-revision ויכול לבטל את ה-cache של כל ה-apps שבו. 3000 apps כפול render של 2 שניות ב-Helm הם 100 דקות CPU לכל commit.</li>
<li><strong>Redis</strong> מחזיק את ה-cache של ה-manifests ושל ה-clusters. כשהוא מתרוקן או עושה restart, הכול נבנה מחדש בבת אחת.</li>
</ul>
<p>אלה ההגדרות שמטפלות בהם. ב-monorepo, ההשפעה הכי גדולה היא של ה-annotation בסוף:</p>
<pre># argocd-cmd-params-cm (values are starting points, tune with metrics)
controller.sharding.algorithm: round-robin
controller.status.processors: "50"        # default 20
controller.operation.processors: "25"     # default 10
controller.repo.server.timeout.seconds: "180"
reposerver.parallelism.limit: "10"        # cap concurrent renders per repo-server Pod
# argocd-cm
timeout.reconciliation: 300s              # default 120s polling (+ up to 60s jitter); use Git webhooks instead
---
# on each Application: only regenerate when these paths change
metadata:
  annotations:
    argocd.argoproj.io/manifest-generate-paths: .;../../base</pre>
<p>עם <code>manifest-generate-paths</code>, commit שנוגע רק ב-payments כבר לא מרנדר את שאר ה-apps. ה-webhook שמוזכר בהערה מסיר את העיכוב השני: בלעדיו, Argo CD שואל את Git כל שתי דקות, ועוד עד דקה של jitter.</p>
<p>אם זה לא מספיק, יש עוד מנופים. הוסף replicas ל-repo-server, כי הוא stateless. פצל monorepo ענק ל-repo של apps ו-repo של config. רנדר Helm charts ב-CI (תבנית ה-"rendered manifests"), כך ש-Argo CD רק עושה apply ל-YAML. והחרג סוגי resources רועשים שאתה לא מנהל, דרך <code>resource.exclusions</code>: Events, CRDs שמשתנים כל הזמן, וגם Endpoints ו-EndpointSlices, שההתקנה הרגילה כבר מחריגה מאז Argo CD 3.0.</p>
<blockquote>💡 מהשטח: מדוד לפני שאתה מגדיל. עקוב אחרי <code>argocd_app_reconcile</code> (histogram), <code>argocd_repo_pending_request_total</code>, <code>argocd_git_request_duration_seconds</code>, וזיכרון ה-controller לכל shard. הסיבה היא כמעט תמיד repo-server שעובר CPU throttling, monorepo שמבטל את ה-cache בכל commit, או shard אחד שמחזיק את ה-cluster הכי גדול.</blockquote>
<p>עכשיו commits מגיעים מהר. זה מחמיר את הבעיה הבאה: הם מגיעים מהר <em>לכל מקום</em>.</p>`
      }
    },
    {
      h: { en: "One commit shouldn't reach every cluster at once", he: "commit אחד לא צריך להגיע לכל ה-clusters בבת אחת" },
      body: {
        en: `<p>Order exists at two levels. <strong>Inside one Application</strong> you use sync waves and hooks: CRDs and namespaces at wave <code>-2</code>, operators at <code>-1</code>, workloads at <code>0</code>, and a <code>PostSync</code> smoke-test Job at the end. Argo CD waits for each wave to be healthy before it starts the next. They are only annotations:</p>
<pre>metadata:
  annotations:
    argocd.argoproj.io/sync-wave: "-1"
---
apiVersion: batch/v1
kind: Job
metadata:
  name: db-migrate
  annotations:
    argocd.argoproj.io/hook: PreSync
    argocd.argoproj.io/hook-delete-policy: BeforeHookCreation</pre>
<p>The first puts a resource in wave -1. The second runs a database migration before every sync, and deletes the previous Job first.</p>
<p><strong>Across clusters</strong> there is no order by default. One commit to <code>main</code> syncs everywhere within a reconcile cycle, which is a fleet-wide deploy with no canary. There are three ways to make it gradual:</p>
<ol>
<li><strong>Git promotion</strong>: a separate path or branch per environment or wave (<code>overlays/prod-wave1</code>, <code>overlays/prod-wave2</code>). Promotion is a PR that copies the image tag forward. It's simple and auditable, but slower. Tools like Kargo automate it.</li>
<li><strong>ApplicationSet progressive syncs</strong> (<code>strategy.type: RollingSync</code>): steps that select generated Applications by label, with <code>maxUpdate</code>. The feature is in beta since Argo CD 3.3, and you have to enable it in the ApplicationSet controller.</li>
<li><strong>A canary inside each cluster</strong> with Argo Rollouts, combined with 1 or 2.</li>
</ol>
<p>The second one is where the <code>wave</code> label pays off:</p>
<pre>spec:
  strategy:
    type: RollingSync
    rollingSync:
      steps:
      - matchExpressions: [{ key: wave, operator: In, values: ["1"] }]
      - matchExpressions: [{ key: wave, operator: In, values: ["2"] }]
        maxUpdate: 25%</pre>
<p>All of wave 1 goes first. Only when its Applications are healthy does wave 2 start, a quarter at a time.</p>
<p>One more thing can break the peace: <strong>self-heal</strong>. <code>selfHeal: true</code> reverts manual edits within seconds. That's great until an HPA, a mutating webhook or an operator legitimately owns a field, and then the app flaps OutOfSync forever. Use <code>ignoreDifferences</code> with <code>RespectIgnoreDifferences=true</code> for <code>/spec/replicas</code> and injected fields. You can practise this in the <code>k8s-argocd-drift</code> scenario.</p>
<p>Git now decides what runs, where and when. Some things, though, should never be in Git.</p>`,
        he: `<p>יש סדר בשתי רמות. <strong>בתוך Application אחד</strong> משתמשים ב-sync waves וב-hooks: CRDs ו-namespaces בגל <code>-2</code>, operators בגל <code>-1</code>, workloads בגל <code>0</code>, ובסוף Job של smoke test מסוג <code>PostSync</code>. כל גל מתחיל רק אחרי ש-Argo CD רואה שהקודם healthy. אלה בסך הכול annotations:</p>
<pre>metadata:
  annotations:
    argocd.argoproj.io/sync-wave: "-1"
---
apiVersion: batch/v1
kind: Job
metadata:
  name: db-migrate
  annotations:
    argocd.argoproj.io/hook: PreSync
    argocd.argoproj.io/hook-delete-policy: BeforeHookCreation</pre>
<p>הראשונה שמה resource בגל -1. השנייה מריצה migration של ה-database לפני כל sync, ומוחקת קודם את ה-Job הקודם.</p>
<p><strong>בין clusters</strong> אין סדר כברירת מחדל. commit אחד ל-<code>main</code> עושה sync בכל מקום תוך מחזור reconcile אחד, וזה deploy לכל הצי בלי קנרית. יש שלוש דרכים להפוך אותו להדרגתי:</p>
<ol>
<li><strong>קידום ב-Git</strong>: נתיב או branch נפרד לכל סביבה או גל (<code>overlays/prod-wave1</code>, <code>overlays/prod-wave2</code>). הקידום הוא PR שמעתיק את ה-image tag קדימה. זה פשוט ויש audit, אבל איטי יותר. כלים כמו Kargo עושים את זה אוטומטית.</li>
<li><strong>Progressive syncs של ApplicationSet</strong> (<code>strategy.type: RollingSync</code>): שלבים שבוחרים Applications לפי label, עם <code>maxUpdate</code>. היכולת במצב beta מאז Argo CD 3.3, וצריך להפעיל אותה ב-controller של ה-ApplicationSet.</li>
<li><strong>קנרית בתוך כל cluster</strong> עם Argo Rollouts, בשילוב עם 1 או 2.</li>
</ol>
<p>בדרך השנייה ה-label של <code>wave</code> מחזיר את ההשקעה:</p>
<pre>spec:
  strategy:
    type: RollingSync
    rollingSync:
      steps:
      - matchExpressions: [{ key: wave, operator: In, values: ["1"] }]
      - matchExpressions: [{ key: wave, operator: In, values: ["2"] }]
        maxUpdate: 25%</pre>
<p>כל גל 1 יוצא ראשון. רק כשה-Applications שלו healthy מתחיל גל 2, רבע בכל פעם.</p>
<p>יש עוד דבר שיכול להפר את השקט: <strong>self-heal</strong>. עם <code>selfHeal: true</code> שינויים ידניים מתבטלים תוך שניות. זה מעולה, עד ש-HPA, mutating webhook או operator מחזיקים שדה באופן לגיטימי, ואז ה-app קופץ ל-OutOfSync לנצח. השתמש ב-<code>ignoreDifferences</code> יחד עם <code>RespectIgnoreDifferences=true</code> על <code>/spec/replicas</code> ועל שדות מוזרקים. אפשר לתרגל את זה בתרחיש <code>k8s-argocd-drift</code>.</p>
<p>עכשיו Git מחליט מה רץ, איפה ומתי. אבל יש דברים שאסור שיהיו ב-Git.</p>`
      }
    },
    {
      h: { en: "Secrets, new images, and hearing about failures", he: "Secrets, images חדשים, ולדעת כשמשהו נכשל" },
      body: {
        en: `<p><strong>Secrets</strong> come first. Git holds a <em>reference</em>, never the value. The External Secrets Operator (ESO) reads the value from AWS Secrets Manager, SSM or Vault, authenticating with Pod Identity or IRSA, and writes a Kubernetes Secret. This is all that goes into Git:</p>
<pre>apiVersion: external-secrets.io/v1
kind: ExternalSecret
metadata: { name: checkout-db, namespace: checkout }
spec:
  refreshInterval: 1h
  secretStoreRef: { kind: ClusterSecretStore, name: aws-sm }
  target: { name: checkout-db, creationPolicy: Owner }
  data:
  - secretKey: password
    remoteRef: { key: prod/eu-west-1/checkout/db, property: password }</pre>
<p>The <code>remoteRef</code> says where the password lives, not what it is. Give each cluster its own <code>ClusterSecretStore</code>, limited by IAM to that cluster's path prefix, so a compromised cluster can't read another's secrets.</p>
<p><strong>New image tags</strong> have to reach Git too, and there are two patterns. Either CI writes back: the build opens a PR or commits the new tag to the env overlay (Renovate does the same for charts). Or <strong>Argo CD Image Updater</strong> watches the registry and commits the tag itself (<code>write-back-method: git</code>). Avoid the mode that only patches the live Application, because then Git stops being the truth. Newer Image Updater releases are configured with a CRD instead of annotations.</p>
<p>Finally, somebody has to hear about failures. The built-in <strong>notifications</strong> controller sends to Slack, PagerDuty or webhooks on triggers like <code>on-sync-failed</code> and <code>on-health-degraded</code>. Put the subscription in the ApplicationSet template, and every generated app inherits it:</p>
<pre>metadata:
  annotations:
    notifications.argoproj.io/subscribe.on-sync-failed.slack: deploys-payments
    notifications.argoproj.io/subscribe.on-health-degraded.pagerduty: payments-oncall</pre>
<p>Now back to the developer whose commit isn't live after 15 minutes. Follow its path: did Argo CD hear about it (a webhook, or the poll)? Is it waiting in the repo-server's queue? Is it in the controller's queue, on one hot shard? Or did it sync long ago, to wave 1, and their cluster is in wave 3?</p>
<p>What to remember: describe apps once, let labels decide where they go, and treat a merge as a deploy to the whole fleet until you've made it gradual. The same waves carry Kubernetes versions in <a href="#/lesson/k8s-fleet-upgrades">fleet upgrades</a>, and the canary inside a cluster is the subject of <a href="#/lesson/k8s-argo-rollouts">Argo Rollouts</a>.</p>`,
        he: `<p>קודם <strong>secrets</strong>. ב-Git יש <em>הפניה</em>, אף פעם לא הערך עצמו. ה-External Secrets Operator (ESO) קורא את הערך מ-AWS Secrets Manager, מ-SSM או מ-Vault, מזדהה עם Pod Identity או IRSA, וכותב Secret של Kubernetes. זה כל מה שנכנס ל-Git:</p>
<pre>apiVersion: external-secrets.io/v1
kind: ExternalSecret
metadata: { name: checkout-db, namespace: checkout }
spec:
  refreshInterval: 1h
  secretStoreRef: { kind: ClusterSecretStore, name: aws-sm }
  target: { name: checkout-db, creationPolicy: Owner }
  data:
  - secretKey: password
    remoteRef: { key: prod/eu-west-1/checkout/db, property: password }</pre>
<p>ה-<code>remoteRef</code> אומר איפה הסיסמה נמצאת, לא מה היא. תן לכל cluster <code>ClusterSecretStore</code> משלו, שמוגבל ב-IAM ל-prefix של אותו cluster, וככה cluster פרוץ לא יכול לקרוא secrets של אחרים.</p>
<p>גם <strong>tags של images חדשים</strong> צריכים להגיע ל-Git, ויש לזה שתי תבניות. או שה-CI כותב בחזרה: ה-build פותח PR או עושה commit של ה-tag החדש ל-overlay של הסביבה (Renovate עושה אותו דבר ל-charts). או ש-<strong>Argo CD Image Updater</strong> עוקב אחרי ה-registry ועושה את ה-commit בעצמו (<code>write-back-method: git</code>). הימנע מהמצב שרק עושה patch ל-Application החי, כי אז Git מפסיק להיות האמת. גרסאות חדשות של Image Updater מוגדרות דרך CRD במקום annotations.</p>
<p>ולבסוף, מישהו צריך לשמוע על כשלים. ה-controller המובנה של <strong>notifications</strong> שולח ל-Slack, ל-PagerDuty או ל-webhooks לפי triggers כמו <code>on-sync-failed</code> ו-<code>on-health-degraded</code>. שים את ההרשמה בתבנית של ה-ApplicationSet, וכל app שנוצר יורש אותה:</p>
<pre>metadata:
  annotations:
    notifications.argoproj.io/subscribe.on-sync-failed.slack: deploys-payments
    notifications.argoproj.io/subscribe.on-health-degraded.pagerduty: payments-oncall</pre>
<p>נחזור למפתח שה-commit שלו לא באוויר אחרי 15 דקות. עקוב אחרי המסלול: האם Argo CD בכלל שמע עליו (webhook או poll)? האם הוא מחכה בתור של ה-repo-server? האם הוא בתור של ה-controller, על shard אחד חם? או שה-sync נגמר מזמן, אבל רק בגל 1, וה-cluster של המפתח בגל 3?</p>
<p>מה לזכור: תאר כל app פעם אחת, תן ל-labels לקבוע לאן הוא הולך, והתייחס ל-merge כמו ל-deploy לכל הצי עד שהפכת אותו להדרגתי. אותם גלים מעבירים גרסאות Kubernetes בשיעור על <a href="#/lesson/k8s-fleet-upgrades">שדרוג צי</a>, והקנרית בתוך cluster היא הנושא של השיעור על <a href="#/lesson/k8s-argo-rollouts">Argo Rollouts</a>.</p>`
      }
    }
  ],
  diagram: `Git (apps/ + clusters/ + platform/)
   │ webhook
   ▼
[hub Argo CD: prod]  repo-server x6 ─ redis
   │ ApplicationSets (clusters × apps, by labels)
   ├─ shard 0 ──► prod-euw1-a, prod-euw1-b
   ├─ shard 1 ──► prod-use1-a, prod-use1-b
   └─ shard 2 ──► prod-apse1-a ...
each cluster: ESO ◄── AWS Secrets Manager (Pod Identity)`,
  handsOn: [
    { cmd: "argocd appset list && argocd app list -l app=checkout -o wide", what: { en: "List ApplicationSets and the Applications one of them generated across clusters, with sync and health status.", he: "מציג את ה-ApplicationSets ואת ה-Applications שאחד מהם ייצר על פני ה-clusters, עם סטטוס sync ו-health." } },
    { cmd: "argocd appset generate appset-checkout.yaml -o yaml | grep -E '^ *name: checkout-'", what: { en: "Dry-run a generator locally: see which Applications it would create before you merge a selector change.", he: "מריץ generator ב-dry-run: רואים אילו Applications ייווצרו לפני שעושים merge לשינוי ב-selector." } },
    { cmd: "kubectl -n argocd get secret -l argocd.argoproj.io/secret-type=cluster -o custom-columns=NAME:.metadata.name,WAVE:.metadata.labels.fleet\\.example\\.com/wave,SHARD:.data.shard", what: { en: "Show registered clusters with their wave label and any pinned controller shard.", he: "מציג את ה-clusters הרשומים עם ה-label של הגל ועם ה-shard של ה-controller אם הוא נעוץ." } },
    { cmd: "kubectl -n argocd top pods -l app.kubernetes.io/name=argocd-repo-server", what: { en: "Check repo-server CPU; sustained saturation right after commits means manifest generation is the bottleneck.", he: "בודק את ה-CPU של ה-repo-server. רוויה מתמשכת מיד אחרי commits אומרת שייצור ה-manifests הוא צוואר הבקבוק." } },
    { cmd: "kubectl get externalsecret -A -o custom-columns=NS:.metadata.namespace,NAME:.metadata.name,READY:.status.conditions[0].status,REASON:.status.conditions[0].reason", what: { en: "Find ExternalSecrets that failed to sync (wrong path, missing IAM permission).", he: "מוצא ExternalSecrets שנכשלו ב-sync (נתיב שגוי או הרשאת IAM חסרה)." } }
  ],
  mnemonic: {
    en: "\"What, Where, Who, How fast\": apps are the what, cluster labels are the where, the hub or per-cluster instance is the who, waves and shards are how fast.",
    he: "\"מה, איפה, מי, כמה מהר\": ה-apps הם המה, ה-labels של ה-clusters הם האיפה, ה-hub או ה-instance בכל cluster הם המי, וגלים ו-shards קובעים כמה מהר."
  },
  pitfalls: [
    { en: "One commit to main deploys to every cluster at once. Without per-wave paths or progressive syncs, GitOps is a fleet-wide big-bang deploy.", he: "commit אחד ל-main עושה deploy לכל ה-clusters בבת אחת. בלי נתיבים לכל גל או progressive syncs, GitOps הוא deploy של big-bang לכל הצי." },
    { en: "A generator that returns zero results (renamed label, typo in a path) deletes every generated Application. Use a create-update policy, missingkey=error, and review generator diffs in CI.", he: "generator שמחזיר אפס תוצאות (label ששינו לו שם, טעות בנתיב) מוחק את כל ה-Applications שנוצרו. תשתמש במדיניות create-update, ב-missingkey=error, ותעשה review ל-diff של ה-generators ב-CI." },
    { en: "Giving the hub cluster-admin on every spoke and leaving it in a shared cluster. The hub is the most privileged system you own; isolate it and use per-cluster IAM roles.", he: "לתת ל-hub הרשאות cluster-admin על כל spoke ולהשאיר אותו ב-cluster משותף. ה-hub הוא המערכת עם הכי הרבה הרשאות שיש לך. תבודד אותו ותשתמש ב-IAM roles נפרדים לכל cluster." },
    { en: "Scaling the controller while repo-server is the bottleneck. Check pending repo requests and render time first; more controller shards will just wait faster.", he: "להגדיל את ה-controller כשה-repo-server הוא צוואר הבקבוק. קודם תבדוק בקשות ממתינות ל-repo וזמן render. עוד shards ל-controller פשוט יחכו מהר יותר." }
  ],
  interview: [
    {
      q: { en: "Design GitOps for 40 clusters and 300 services. How do you structure repos and Argo CD?", he: "תתכנן GitOps ל-40 clusters ו-300 שירותים. איך תבנה את ה-repos ואת Argo CD?" },
      a: {
        en: "Separate app source repos from a config repo. In the config repo: apps with base plus env overlays, a clusters folder with labels/metadata, and platform add-ons. Argo CD as one hub per environment (prod and non-prod) in a dedicated management cluster, registering clusters with labels for env, region and wave. ApplicationSets with matrix generators (clusters × apps) produce Applications, with a create-update policy so a bad generator cannot mass-delete. Rollout across clusters is progressive: image tags promoted per wave by PR (or RollingSync), with Argo Rollouts canaries inside each cluster. Secrets via ESO with per-cluster IAM scope. Scale: webhooks instead of polling, controller sharding by cluster with round-robin, repo-server replicas sized by render time, manifest-generate-paths in the monorepo, alerts on reconcile latency and pending repo requests.",
        he: "מפרידים בין repos של קוד האפליקציה ל-repo של config. ב-repo של ה-config יש apps עם base ו-overlays לכל סביבה, תיקיית clusters עם labels ו-metadata, ו-add-ons של הפלטפורמה. Argo CD בתור hub אחד לכל סביבה (prod ו-non-prod) ב-management cluster ייעודי, וכל cluster נרשם עם labels של סביבה, region וגל. ApplicationSets עם matrix generators (clusters כפול apps) מייצרים את ה-Applications, עם מדיניות create-update כדי ש-generator שבור לא ימחק הכל. הפריסה בין clusters הדרגתית: image tags מקודמים לפי גל דרך PR (או RollingSync), ובתוך כל cluster יש קנרית עם Argo Rollouts. Secrets דרך ESO עם הרשאות IAM לכל cluster. Scale: webhooks במקום polling, sharding של ה-controller לפי cluster עם round-robin, replicas של repo-server לפי זמן render, manifest-generate-paths ב-monorepo, והתראות על latency של reconcile ועל בקשות repo ממתינות."
      }
    },
    {
      q: { en: "Argo CD takes 15 minutes to reflect a commit. How do you debug it?", he: "לוקח ל-Argo CD רבע שעה להגיב ל-commit. איך אתה מדבג?" },
      a: {
        en: "Split the pipeline: did Argo CD learn about the commit (webhook delivered or waiting for the poll, every 2 minutes plus up to 1 minute of jitter)? Is the repo-server queue backed up (argocd_repo_pending_request_total, CPU throttling, render duration per app)? Is the controller queue backed up (reconcile histogram, processors count, one hot shard)? Typical root causes: no webhook, a monorepo where every commit invalidates all apps' caches, Helm charts with heavy dependencies rendered thousands of times, CPU limits on repo-server. Fixes match: webhooks, manifest-generate-paths, more repo-server replicas and parallelism limits, rendered manifests in CI, rebalancing shards.",
        he: "מפרקים את הצינור. האם Argo CD בכלל שמע על ה-commit (webhook הגיע, או שמחכים ל-poll, כל 2 דקות ועוד עד דקה של jitter)? האם התור של ה-repo-server עמוס (argocd_repo_pending_request_total, CPU throttling, זמן render לכל app)? האם התור של ה-controller עמוס (ה-histogram של reconcile, מספר ה-processors, shard אחד חם)? הסיבות הנפוצות: אין webhook, monorepo שבו כל commit מבטל את ה-cache של כל ה-apps, Helm charts עם dependencies כבדים שמרונדרים אלפי פעמים, CPU limits על ה-repo-server. התיקונים בהתאם: webhooks, manifest-generate-paths, עוד replicas ו-parallelism limit ל-repo-server, rendered manifests ב-CI, ואיזון מחדש של ה-shards."
      }
    }
  ],
  quiz: [
    {
      q: { en: "How does the Argo CD application controller shard its work?", he: "איך ה-application controller של Argo CD מחלק את העבודה ל-shards?" },
      options: [
        { en: "By Application name hash", he: "לפי hash של שם ה-Application" },
        { en: "By destination cluster", he: "לפי ה-cluster של היעד" },
        { en: "By Git repository", he: "לפי repository ב-Git" },
        { en: "By namespace", he: "לפי namespace" }
      ],
      answer: 1,
      explain: { en: "Sharding is per cluster, because the watch cache is per cluster. A single huge cluster cannot be split across shards.", he: "ה-sharding הוא לפי cluster, כי ה-watch cache הוא לכל cluster. cluster ענק אחד אי אפשר לפצל בין shards." }
    },
    {
      q: { en: "A label on cluster secrets is renamed and the cluster generator now matches nothing. With default settings and automated prune, what is the risk?", he: "שינו שם של label על ה-cluster secrets, ועכשיו ה-cluster generator לא מתאים לכלום. עם הגדרות ברירת מחדל ו-prune אוטומטי, מה הסיכון?" },
      options: [
        { en: "Nothing, ApplicationSets never delete Applications", he: "שום דבר, ApplicationSets אף פעם לא מוחקים Applications" },
        { en: "The generated Applications are deleted, and their resources can be pruned", he: "ה-Applications שנוצרו נמחקים, וה-resources שלהם יכולים לעבור prune" },
        { en: "Argo CD pauses all syncs", he: "Argo CD עוצר את כל ה-syncs" },
        { en: "Only the UI stops showing them", he: "רק ה-UI מפסיק להציג אותם" }
      ],
      answer: 1,
      explain: { en: "By default the ApplicationSet controller deletes Applications no longer produced by the generator. Use the create-update policy or preserveResourcesOnDeletion to avoid a mass deletion.", he: "כברירת מחדל, ה-controller של ה-ApplicationSet מוחק Applications שה-generator כבר לא מייצר. תשתמש במדיניות create-update או ב-preserveResourcesOnDeletion כדי למנוע מחיקה המונית." }
    },
    {
      q: { en: "In a monorepo with 2000 apps, every commit causes a CPU spike on repo-server. Which change helps most directly?", he: "ב-monorepo עם 2000 apps, כל commit גורם לקפיצת CPU ב-repo-server. איזה שינוי עוזר הכי ישירות?" },
      options: [
        { en: "More application-controller shards", he: "עוד shards ל-application-controller" },
        { en: "Lower timeout.reconciliation", he: "להוריד את timeout.reconciliation" },
        { en: "manifest-generate-paths annotations so only apps whose paths changed regenerate", he: "annotations של manifest-generate-paths, כך שרק apps שהנתיבים שלהם השתנו נבנים מחדש" },
        { en: "Turning off selfHeal", he: "לכבות את selfHeal" }
      ],
      answer: 2,
      explain: { en: "The cost is manifest regeneration triggered by the repo-wide revision change. Scoping regeneration to changed paths (or pre-rendering in CI) removes the work; more controller shards don't.", he: "העלות היא ייצור manifests מחדש שנגרם משינוי ה-revision של כל ה-repo. הגבלת הייצור לנתיבים ששונו (או רינדור מראש ב-CI) מורידה את העבודה. עוד shards ל-controller לא." }
    },
    {
      q: { en: "Where should a database password for a GitOps-managed app live?", he: "איפה צריכה לשבת סיסמת database של app שמנוהל ב-GitOps?" },
      options: [
        { en: "Base64 in a Secret manifest in Git", he: "ב-Base64 בתוך manifest של Secret ב-Git" },
        { en: "In the Helm values file of the prod overlay", he: "בקובץ ה-values של Helm ב-overlay של prod" },
        { en: "In a secret manager; Git holds an ExternalSecret that references it", he: "ב-secret manager, וב-Git יש ExternalSecret שמפנה אליו" },
        { en: "In an Argo CD Application parameter override", he: "ב-parameter override של Application ב-Argo CD" }
      ],
      answer: 2,
      explain: { en: "Base64 is encoding, not encryption, and values files are plain text. ESO keeps the value in the secret manager with IAM scoping; Git only stores the reference.", he: "Base64 זה קידוד, לא הצפנה, וקבצי values הם טקסט גלוי. ESO משאיר את הערך ב-secret manager עם הגבלת IAM, ו-Git שומר רק את ההפניה." }
    }
  ],
  related: ["k8s-argocd", "k8s-helm-gitops", "k8s-argo-rollouts", "k8s-multi-cluster", "k8s-fleet-upgrades", "cloud-secrets-management"]
});

/* ------------------------------------------------------------------ */
INFRA.lessons.push({
  id: "istio-in-production",
  track: "kubernetes",
  order: 53,
  icon: "🕸️",
  level: 3,
  minutes: 18,
  title: { en: "Istio in Production: Traffic, mTLS and Debugging", he: "Istio ב-production: תעבורה, mTLS ודיבאג" },
  tldr: {
    en: "istiod turns Kubernetes objects into Envoy config and pushes it over xDS to sidecars (or to ztunnel and waypoints in ambient mode). In production you use it for three things: shaping traffic (canary weights, timeouts, retries, outlier detection), identity (STRICT mTLS plus AuthorizationPolicy, migrated through PERMISSIVE), and visibility. Most incidents are debugged with three commands: istioctl analyze, proxy-status and proxy-config, plus the response flags in the Envoy access log.",
    he: "ה-istiod הופך אובייקטים של Kubernetes ל-config של Envoy ודוחף אותו ב-xDS ל-sidecars, או ל-ztunnel ול-waypoints ב-ambient mode. ב-production משתמשים בו לשלושה דברים: עיצוב תעבורה (משקלים לקנרית, timeouts, retries, outlier detection), זהות (STRICT mTLS ועוד AuthorizationPolicy, עם מעבר דרך PERMISSIVE), ונראות. רוב התקלות מדובגות עם שלוש פקודות: istioctl analyze, proxy-status ו-proxy-config, ועוד ה-response flags ב-access log של Envoy."
  },
  intro: {
    en: `<p>You add a canary for <code>checkout</code>: 10% of the traffic to v2. A minute later, about one request in ten fails with a 503. The Pods are Running, the application logs are empty, and nobody changed the code of v1. The failure happens somewhere between two healthy services, in a proxy you didn't write.</p>
<p>That's life with a service mesh. Istio moves retries, encryption and routing out of your code and into proxies, and when something breaks you have to ask the proxies. In this lesson we go through what Istio is made of, how it shapes traffic, how to turn on mTLS without an outage, and how to upgrade it. By the end you'll find the cause of those 503s with two commands.</p>`,
    he: `<p>הוספת קנרית ל-<code>checkout</code>: 10% מהתעבורה ל-v2. דקה אחר כך, בערך בקשה אחת מכל עשר נכשלת עם 503. ה-Pods במצב Running, הלוגים של האפליקציה ריקים, ואף אחד לא נגע בקוד של v1. הכשל קורה איפשהו בין שני שירותים בריאים, בתוך proxy שלא אתה כתבת.</p>
<p>ככה נראים החיים עם service mesh. ה-Istio מוציא את ה-retries, ההצפנה והניתוב מהקוד שלך ומעביר אותם ל-proxies, וכשמשהו נשבר צריך לשאול את ה-proxies. בשיעור הזה נראה ממה Istio מורכב, איך הוא מעצב תעבורה, איך מפעילים mTLS בלי תקלה, ואיך משדרגים אותו. בסוף תמצא את הסיבה ל-503 האלה בשתי פקודות.</p>`
  },
  analogy: {
    en: "Sidecar mode puts a personal bodyguard next to every employee: he checks badges, carries messages and writes down every conversation, but you pay for 500 bodyguards. Ambient mode replaces them with a security desk on each floor (ztunnel, checks badges and encrypts) and, only for departments that need it, a concierge (waypoint) who reads the content of requests and routes them. Same rules, far fewer people.",
    he: "Sidecar mode שם שומר ראש אישי ליד כל עובד. הוא בודק תגים, מעביר הודעות ורושם כל שיחה, אבל אתה משלם על 500 שומרי ראש. Ambient mode מחליף אותם בעמדת ביטחון בכל קומה (ztunnel, בודק תגים ומצפין), ורק למחלקות שצריכות את זה יש קונסיירז' (waypoint) שקורא את תוכן הבקשות ומנתב אותן. אותם חוקים, הרבה פחות אנשים."
  },
  sections: [
    {
      h: { en: "What Istio is made of: istiod and two kinds of data plane", he: "ממה Istio מורכב: istiod ושני סוגים של data plane" },
      body: {
        en: `<p>There is one brain and many proxies. The brain is <strong>istiod</strong>, the control plane. It watches Services, EndpointSlices, Pods and Istio's CRDs, and turns them into configuration for Envoy, the proxy that carries the traffic. It sends that configuration over <strong>xDS</strong>, a set of gRPC streams: LDS for listeners, RDS for routes, CDS for clusters, EDS for endpoints, SDS for secrets. Remember these letters, the debugging tools use them.</p>
<p>istiod is also a certificate authority. It gives every workload a short-lived certificate with an identity such as <code>spiffe://cluster.local/ns/payments/sa/checkout</code>, and rotates it automatically. If istiod goes down, existing proxies keep their last config and traffic continues, but new Pods can't get certificates and nothing changes until it returns.</p>
<p>Where do the proxies sit? There are two modes. In <strong>sidecar</strong> mode every Pod gets its own Envoy. In <strong>ambient</strong> mode each node has one small proxy, and full Envoys run only where you ask for them. Compare the cost row with the L7 row:</p>
<table>
<tr><th></th><th>Sidecar mode</th><th>Ambient mode (GA since Istio 1.24)</th></tr>
<tr><td>Data plane</td><td>Envoy container in every Pod</td><td><strong>ztunnel</strong> DaemonSet per node (L4: mTLS, L4 authz, telemetry) + optional <strong>waypoint</strong> Envoy per namespace/service for L7</td></tr>
<tr><td>Enrol</td><td>Label namespace, restart Pods to inject</td><td>Label namespace <code>istio.io/dataplane-mode=ambient</code>, no restart</td></tr>
<tr><td>Wire protocol</td><td>mTLS between Envoys</td><td>HBONE: HTTP CONNECT tunnel over mTLS on port 15008</td></tr>
<tr><td>Cost</td><td>Typically ~50-100m CPU and ~50-150 MiB RAM per sidecar at rest, more under load (measure yours)</td><td>One ztunnel per node; L7 cost only where a waypoint exists</td></tr>
<tr><td>L7 features (retries, header routing, L7 authz)</td><td>Everywhere</td><td>Only through a waypoint</td></tr>
<tr><td>Gotchas</td><td>Startup ordering (app starts before proxy), Jobs that never exit, resource overhead</td><td>Newer, fewer battle scars; some features differ; an L7 policy without a waypoint doesn't do what it says (an ALLOW rule blocks everything, an L7-only DENY blocks nothing)</td></tr>
</table>
<p>Ambient is cheaper because most services only need encryption and identity, which the <strong>ztunnel</strong> provides at L4. For anything that reads HTTP you add a <strong>waypoint</strong>. Joining either mode is a label:</p>
<pre># sidecar: revision-labelled namespace (see upgrades below)
kubectl label ns payments istio.io/rev=prod-stable
# ambient: enrol a namespace, then add a waypoint for L7
kubectl label ns payments istio.io/dataplane-mode=ambient
istioctl waypoint apply -n payments --enroll-namespace
istioctl ztunnel-config workloads | grep payments</pre>
<p>With sidecars you still have to restart the Pods, because the proxy is injected when a Pod is created. In ambient, the label is enough.</p>
<p>The proxies are in place. What do we tell them to do?</p>`,
        he: `<p>יש מוח אחד והרבה proxies. המוח הוא <strong>istiod</strong>, ה-control plane. הוא עושה watch על Services, EndpointSlices, Pods וה-CRDs של Istio, והופך אותם ל-config של Envoy, ה-proxy שמעביר את התעבורה. את ה-config הוא שולח ב-<strong>xDS</strong>, אוסף streams של gRPC: LDS ל-listeners, RDS ל-routes, CDS ל-clusters, EDS ל-endpoints ו-SDS ל-secrets. זכור את האותיות האלה, כלי הדיבאג משתמשים בהן.</p>
<p>ה-istiod הוא גם CA. הוא נותן לכל workload תעודה קצרת חיים עם זהות, למשל <code>spiffe://cluster.local/ns/payments/sa/checkout</code>, ומחליף אותה אוטומטית. אם istiod נופל, ה-proxies הקיימים שומרים את ה-config האחרון והתעבורה ממשיכה, אבל Pods חדשים לא מקבלים תעודות, ושום דבר לא משתנה עד שהוא חוזר.</p>
<p>איפה יושבים ה-proxies? יש שני מצבים. ב-<strong>sidecar</strong> mode כל Pod מקבל Envoy משלו. ב-<strong>ambient</strong> mode יש proxy קטן אחד בכל node, ו-Envoy מלא רץ רק איפה שביקשת. השווה בין שורת העלות לשורת ה-L7:</p>
<table>
<tr><th></th><th>Sidecar mode</th><th>Ambient mode (GA מאז Istio 1.24)</th></tr>
<tr><td>Data plane</td><td>container של Envoy בכל Pod</td><td>DaemonSet של <strong>ztunnel</strong> בכל node (L4: mTLS, authz ב-L4, טלמטריה), ועוד <strong>waypoint</strong> אופציונלי של Envoy לכל namespace או service בשביל L7</td></tr>
<tr><td>צירוף</td><td>label על ה-namespace ו-restart ל-Pods כדי להזריק</td><td>label על ה-namespace: <code>istio.io/dataplane-mode=ambient</code>, בלי restart</td></tr>
<tr><td>פרוטוקול על החוט</td><td>mTLS בין Envoys</td><td>HBONE: מנהרת HTTP CONNECT מעל mTLS בפורט 15008</td></tr>
<tr><td>עלות</td><td>בדרך כלל ~50-100m CPU ו-~50-150 MiB זיכרון לכל sidecar במנוחה, יותר תחת עומס (תמדוד אצלך)</td><td>ztunnel אחד לכל node. עלות L7 רק איפה שיש waypoint</td></tr>
<tr><td>יכולות L7 (retries, ניתוב לפי headers, authz ב-L7)</td><td>בכל מקום</td><td>רק דרך waypoint</td></tr>
<tr><td>מלכודות</td><td>סדר עלייה (האפליקציה עולה לפני ה-proxy), Jobs שלא מסתיימים, תקורת משאבים</td><td>חדש יותר, פחות צלקות מקרבות. חלק מהיכולות שונות. policy של L7 בלי waypoint לא עושה מה שכתוב בו (חוק ALLOW חוסם הכול, ו-DENY שיש בו רק L7 לא חוסם כלום)</td></tr>
</table>
<p>ה-ambient זול יותר כי רוב השירותים צריכים רק הצפנה וזהות, ואת זה נותן ה-<strong>ztunnel</strong> ב-L4. לכל דבר שקורא HTTP מוסיפים <strong>waypoint</strong>. ההצטרפות לכל אחד מהמצבים היא label:</p>
<pre># sidecar: revision-labelled namespace (see upgrades below)
kubectl label ns payments istio.io/rev=prod-stable
# ambient: enrol a namespace, then add a waypoint for L7
kubectl label ns payments istio.io/dataplane-mode=ambient
istioctl waypoint apply -n payments --enroll-namespace
istioctl ztunnel-config workloads | grep payments</pre>
<p>עם sidecars עדיין צריך לעשות restart ל-Pods, כי ה-proxy מוזרק כש-Pod נוצר. ב-ambient ה-label מספיק.</p>
<p>ה-proxies במקום. מה אומרים להם לעשות?</p>`
      }
    },
    {
      h: { en: "Shaping traffic: a canary in two APIs, and the resilience settings", he: "לעצב תעבורה: קנרית בשני APIs, והגדרות החוסן" },
      body: {
        en: `<p>Let's write the canary from the opening. Istio accepts two APIs. The Kubernetes <strong>Gateway API</strong> (Gateway, HTTPRoute, GRPCRoute) is the recommended direction, and the one to use with ambient waypoints, where VirtualService is still alpha. The classic <strong>Istio APIs</strong> (Gateway, VirtualService, DestinationRule) are fully supported with sidecars and have more knobs. Here is the same 90/10 split in each. In the second one, notice the word <code>subset</code>:</p>
<pre># Gateway API (mesh traffic: parentRef is the Service, the GAMMA pattern)
apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata: { name: checkout, namespace: payments }
spec:
  parentRefs: [{ group: "", kind: Service, name: checkout, port: 8080 }]
  rules:
  - backendRefs:
    - { name: checkout-v1, port: 8080, weight: 90 }
    - { name: checkout-v2, port: 8080, weight: 10 }
    timeouts: { request: 2s }
---
# Istio APIs
apiVersion: networking.istio.io/v1
kind: VirtualService
metadata: { name: checkout, namespace: payments }
spec:
  hosts: [checkout]
  http:
  - match: [{ headers: { x-canary: { exact: "true" } } }]
    route: [{ destination: { host: checkout, subset: v2 } }]
  - route:
    - { destination: { host: checkout, subset: v1 }, weight: 90 }
    - { destination: { host: checkout, subset: v2 }, weight: 10 }
    timeout: 2s
    retries: { attempts: 2, perTryTimeout: 600ms, retryOn: "connect-failure,refused-stream,unavailable,503" }
---
apiVersion: networking.istio.io/v1
kind: DestinationRule
metadata: { name: checkout, namespace: payments }
spec:
  host: checkout
  subsets:
  - { name: v1, labels: { version: v1 } }
  - { name: v2, labels: { version: v2 } }
  trafficPolicy:
    connectionPool:
      tcp: { maxConnections: 200 }
      http: { http1MaxPendingRequests: 100, http2MaxRequests: 500 }
    outlierDetection:
      consecutive5xxErrors: 5
      interval: 10s
      baseEjectionTime: 30s
      maxEjectionPercent: 50</pre>
<p>The Gateway API version points at two Services. The Istio version points at one Service with two <em>subsets</em>, and the DestinationRule says which Pod labels each subset means. Keep that link in mind, we'll come back to it.</p>
<p>The rest of the sample is about surviving failure, and each setting has a trap:</p>
<ul>
<li><strong>Timeouts</strong>: Istio HTTP routes have none by default. Set one, and make <code>perTryTimeout × attempts</code> fit inside it and inside the caller's own timeout.</li>
<li><strong>Retries</strong> multiply. 3 layers × 3 attempts = up to 27 calls to the bottom service during a brownout. Retry at one layer, and only idempotent requests.</li>
<li><strong>Outlier detection</strong> takes a bad Pod out of the load-balancing pool, separately in each client proxy. <code>maxEjectionPercent</code> stops it from ejecting everyone when the whole service is unhealthy.</li>
<li><strong>connectionPool</strong> limits are circuit breakers. Overflow returns a 503 with the flag <code>UO</code> immediately. It protects the backend, but looks like an outage if the limits are too small.</li>
</ul>
<p>So far the proxies decide <em>where</em> a request goes. They can also decide <em>who</em> may send it.</p>`,
        he: `<p>נכתוב את הקנרית מהפתיחה. Istio מקבל שני APIs. ה-<strong>Gateway API</strong> של Kubernetes (Gateway, HTTPRoute, GRPCRoute) הוא הכיוון המומלץ, וזה שמשתמשים בו עם waypoints ב-ambient, כי שם VirtualService עדיין במצב alpha. ה-<strong>APIs הקלאסיים של Istio</strong> (Gateway, VirtualService, DestinationRule) נתמכים במלואם עם sidecars ויש להם יותר כפתורים. הנה אותה חלוקה של 90/10 בכל אחד מהם. בשני, שים לב למילה <code>subset</code>:</p>
<pre># Gateway API (mesh traffic: parentRef is the Service, the GAMMA pattern)
apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata: { name: checkout, namespace: payments }
spec:
  parentRefs: [{ group: "", kind: Service, name: checkout, port: 8080 }]
  rules:
  - backendRefs:
    - { name: checkout-v1, port: 8080, weight: 90 }
    - { name: checkout-v2, port: 8080, weight: 10 }
    timeouts: { request: 2s }
---
# Istio APIs
apiVersion: networking.istio.io/v1
kind: VirtualService
metadata: { name: checkout, namespace: payments }
spec:
  hosts: [checkout]
  http:
  - match: [{ headers: { x-canary: { exact: "true" } } }]
    route: [{ destination: { host: checkout, subset: v2 } }]
  - route:
    - { destination: { host: checkout, subset: v1 }, weight: 90 }
    - { destination: { host: checkout, subset: v2 }, weight: 10 }
    timeout: 2s
    retries: { attempts: 2, perTryTimeout: 600ms, retryOn: "connect-failure,refused-stream,unavailable,503" }
---
apiVersion: networking.istio.io/v1
kind: DestinationRule
metadata: { name: checkout, namespace: payments }
spec:
  host: checkout
  subsets:
  - { name: v1, labels: { version: v1 } }
  - { name: v2, labels: { version: v2 } }
  trafficPolicy:
    connectionPool:
      tcp: { maxConnections: 200 }
      http: { http1MaxPendingRequests: 100, http2MaxRequests: 500 }
    outlierDetection:
      consecutive5xxErrors: 5
      interval: 10s
      baseEjectionTime: 30s
      maxEjectionPercent: 50</pre>
<p>הגרסה של Gateway API מצביעה על שני Services. הגרסה של Istio מצביעה על Service אחד עם שני <em>subsets</em>, וה-DestinationRule אומר לאילו labels של Pods כל subset מתכוון. זכור את הקשר הזה, עוד נחזור אליו.</p>
<p>שאר הדוגמה עוסקת בהישרדות בזמן כשל, ובכל הגדרה יש מלכודת:</p>
<ul>
<li><strong>Timeouts</strong>: ל-routes של HTTP ב-Istio אין timeout כברירת מחדל. הגדר אחד, וודא שהמכפלה <code>perTryTimeout × attempts</code> נכנסת בתוכו ובתוך ה-timeout של מי שקורא לך.</li>
<li><strong>Retries</strong> מתכפלים. 3 שכבות כפול 3 ניסיונות הן עד 27 קריאות לשירות התחתון בזמן brownout. עשה retry בשכבה אחת, ורק לבקשות idempotent.</li>
<li><strong>Outlier detection</strong> מוציא Pod בעייתי מה-pool של ה-load balancing, בנפרד בכל proxy של client. ה-<code>maxEjectionPercent</code> מונע ממנו להוציא את כולם כשכל השירות לא בריא.</li>
<li>המגבלות ב-<strong>connectionPool</strong> הן circuit breakers. חריגה מחזירה מיד 503 עם ה-flag <code>UO</code>. זה מגן על ה-backend, אבל אם המגבלות קטנות מדי זה נראה כמו השבתה.</li>
</ul>
<p>עד כאן ה-proxies מחליטים <em>לאן</em> בקשה הולכת. הם יכולים להחליט גם <em>מי</em> רשאי לשלוח אותה.</p>`
      }
    },
    {
      h: { en: "mTLS and authorization: getting to STRICT without an outage", he: "mTLS ו-authorization: להגיע ל-STRICT בלי תקלה" },
      body: {
        en: `<p>Inside the mesh, clients already use mTLS automatically. What you still control is what a workload <strong>accepts</strong>, with <code>PeerAuthentication</code>. <code>PERMISSIVE</code>, the default, accepts both mTLS and plaintext. <code>STRICT</code> accepts only mTLS.</p>
<p>So the only thing STRICT can break is <strong>callers without a proxy</strong>: legacy VMs, Pods in namespaces without injection, kubelet-style probes in some setups, Prometheus scraping without certificates, and Jobs with <code>sidecar.istio.io/inject: "false"</code>. A safe migration finds them before it locks the door:</p>
<ol>
<li>Start with PERMISSIVE for the whole mesh, and enrol the workloads.</li>
<li>Measure plaintext traffic per destination, with the <code>connection_security_policy</code> label on the server-side metric.</li>
<li>When a namespace shows zero <code>none</code>, switch it to STRICT. Keep exceptions explicit (a port, a workload), each with a ticket and an owner.</li>
<li>Finally, set STRICT in the root namespace (<code>istio-system</code>), for the whole mesh.</li>
</ol>
<p>The query below is step 2, the PeerAuthentication is step 3, and the last object goes one step further and says who may call checkout:</p>
<pre># who still sends plaintext to payments? (last 1h)
sum by (source_workload, source_workload_namespace, destination_workload) (
  rate(istio_requests_total{reporter="destination", destination_workload_namespace="payments",
       connection_security_policy="none"}[1h]))
---
apiVersion: security.istio.io/v1
kind: PeerAuthentication
metadata: { name: default, namespace: payments }
spec:
  mtls: { mode: STRICT }
  # exception for a metrics port scraped without mTLS:
  # selector: { matchLabels: { app: checkout } }
  # portLevelMtls: { "9090": { mode: PERMISSIVE } }
---
apiVersion: security.istio.io/v1
kind: AuthorizationPolicy
metadata: { name: checkout-allow, namespace: payments }
spec:
  selector: { matchLabels: { app: checkout } }
  action: ALLOW
  rules:
  - from: [{ source: { principals: ["cluster.local/ns/frontend/sa/web"] } }]
    to: [{ operation: { methods: ["POST"], paths: ["/api/v1/orders*"] } }]</pre>
<p>If the query returns nothing for long enough to include the weekly jobs, STRICT is safe. The AuthorizationPolicy then allows only <code>web</code> from the frontend namespace, and only to POST orders.</p>
<p>The rules of AuthorizationPolicy are short, and worth knowing by heart. Once any ALLOW policy selects a workload, everything that doesn't match is denied. DENY is evaluated before ALLOW. <code>principals</code> need mTLS: a plaintext caller has no principal and is denied. An empty <code>spec: {}</code> denies everything in the namespace. And in ambient, <code>methods</code> and <code>paths</code> need a waypoint: ztunnel can't match them, so an ALLOW rule like this one would block all the traffic.</p>
<p>That's a lot of ways to block yourself, so deploy a new policy with the <code>istio.io/dry-run</code> annotation first, and check the logs.</p>
<p>We control who comes in. What about traffic that leaves?</p>`,
        he: `<p>בתוך ה-mesh, clients כבר משתמשים ב-mTLS אוטומטית. מה שנשאר בידיים שלך הוא מה workload <strong>מקבל</strong>, עם <code>PeerAuthentication</code>. המצב <code>PERMISSIVE</code>, ברירת המחדל, מקבל גם mTLS וגם plaintext. המצב <code>STRICT</code> מקבל רק mTLS.</p>
<p>לכן הדבר היחיד ש-STRICT יכול לשבור הוא <strong>קוראים בלי proxy</strong>: VMs ישנים, Pods ב-namespaces בלי injection, probes בסגנון kubelet בחלק מההגדרות, Prometheus שעושה scrape בלי תעודות, ו-Jobs עם <code>sidecar.istio.io/inject: "false"</code>. מעבר בטוח מוצא אותם לפני שהוא נועל את הדלת:</p>
<ol>
<li>מתחילים ב-PERMISSIVE על כל ה-mesh, ומצרפים את ה-workloads.</li>
<li>מודדים תעבורת plaintext לכל יעד, לפי ה-label בשם <code>connection_security_policy</code> ב-metric של צד השרת.</li>
<li>כש-namespace מראה אפס <code>none</code>, מעבירים אותו ל-STRICT. חריגים נשארים מפורשים (פורט או workload), וכל אחד עם ticket ובעלים.</li>
<li>בסוף מגדירים STRICT ב-root namespace (<code>istio-system</code>), לכל ה-mesh.</li>
</ol>
<p>השאילתה כאן היא שלב 2, ה-PeerAuthentication הוא שלב 3, והאובייקט האחרון הולך צעד נוסף ואומר מי רשאי לקרוא ל-checkout:</p>
<pre># who still sends plaintext to payments? (last 1h)
sum by (source_workload, source_workload_namespace, destination_workload) (
  rate(istio_requests_total{reporter="destination", destination_workload_namespace="payments",
       connection_security_policy="none"}[1h]))
---
apiVersion: security.istio.io/v1
kind: PeerAuthentication
metadata: { name: default, namespace: payments }
spec:
  mtls: { mode: STRICT }
  # exception for a metrics port scraped without mTLS:
  # selector: { matchLabels: { app: checkout } }
  # portLevelMtls: { "9090": { mode: PERMISSIVE } }
---
apiVersion: security.istio.io/v1
kind: AuthorizationPolicy
metadata: { name: checkout-allow, namespace: payments }
spec:
  selector: { matchLabels: { app: checkout } }
  action: ALLOW
  rules:
  - from: [{ source: { principals: ["cluster.local/ns/frontend/sa/web"] } }]
    to: [{ operation: { methods: ["POST"], paths: ["/api/v1/orders*"] } }]</pre>
<p>אם השאילתה ריקה לאורך זמן שכולל גם את ה-jobs השבועיים, STRICT בטוח. ה-AuthorizationPolicy מרשה אחר כך רק ל-<code>web</code> מה-namespace של frontend, ורק לעשות POST להזמנות.</p>
<p>הכללים של AuthorizationPolicy קצרים, וכדאי לדעת אותם בעל פה. ברגע שיש policy של ALLOW שבוחר workload, כל מה שלא תואם נחסם. DENY נבדק לפני ALLOW. <code>principals</code> דורשים mTLS: לקורא ב-plaintext אין principal, והוא נחסם. <code>spec: {}</code> ריק חוסם הכול ב-namespace. וב-ambient, <code>methods</code> ו-<code>paths</code> צריכים waypoint: ה-ztunnel לא יודע להתאים אותם, ולכן חוק ALLOW כמו זה יחסום את כל התעבורה.</p>
<p>אלה הרבה דרכים לחסום את עצמך, אז פרוס policy חדש קודם עם ה-annotation בשם <code>istio.io/dry-run</code>, ובדוק את הלוגים.</p>
<p>אנחנו שולטים במי שנכנס. מה עם תעבורה שיוצאת?</p>`
      }
    },
    {
      h: { en: "Traffic that leaves: ServiceEntry and egress gateways", he: "תעבורה שיוצאת: ServiceEntry ו-egress gateways" },
      body: {
        en: `<p>By default (<code>outboundTrafficPolicy: ALLOW_ANY</code>) the sidecar lets Pods call any address on the internet. With <code>REGISTRY_ONLY</code>, a destination that Istio doesn't know goes to <code>BlackHoleCluster</code>: HTTP gets a 502, TLS gets a reset. Every external dependency then has to be declared with a <code>ServiceEntry</code>, like this one for a payment provider:</p>
<pre>apiVersion: networking.istio.io/v1
kind: ServiceEntry
metadata: { name: stripe-api, namespace: payments }
spec:
  hosts: [api.stripe.com]
  location: MESH_EXTERNAL
  ports: [{ number: 443, name: tls, protocol: TLS }]
  resolution: DNS
  exportTo: ["."]          # only this namespace may use it</pre>
<p>The <code>exportTo</code> line limits it to one namespace. The side effect is useful: you now have a list of everything your services call outside, which security teams love.</p>
<p>An <strong>egress gateway</strong> goes further and sends external traffic through dedicated Pods on dedicated nodes. You can give them fixed NAT IPs that partners allow-list, log every outbound call, and apply policy in one place. But don't treat the sidecar as a security boundary, because a compromised Pod can bypass its own proxy. Add NetworkPolicy or security groups that let only the egress gateway nodes out.</p>
<p>That's most of what Istio can do for you. Now to the day it returns 503.</p>`,
        he: `<p>כברירת מחדל (<code>outboundTrafficPolicy: ALLOW_ANY</code>) ה-sidecar נותן ל-Pods לקרוא לכל כתובת באינטרנט. עם <code>REGISTRY_ONLY</code>, יעד ש-Istio לא מכיר הולך ל-<code>BlackHoleCluster</code>: ב-HTTP מקבלים 502, וב-TLS מקבלים reset. מעכשיו כל תלות חיצונית חייבת הצהרה עם <code>ServiceEntry</code>, כמו זו של ספק תשלומים:</p>
<pre>apiVersion: networking.istio.io/v1
kind: ServiceEntry
metadata: { name: stripe-api, namespace: payments }
spec:
  hosts: [api.stripe.com]
  location: MESH_EXTERNAL
  ports: [{ number: 443, name: tls, protocol: TLS }]
  resolution: DNS
  exportTo: ["."]          # only this namespace may use it</pre>
<p>השורה <code>exportTo</code> מגבילה אותה ל-namespace אחד. תופעת הלוואי שימושית: יש לך עכשיו רשימה של כל מה שהשירותים שלך קוראים לו בחוץ, וצוותי security אוהבים את זה.</p>
<p>ה-<strong>egress gateway</strong> הולך רחוק יותר ומעביר תעבורה חיצונית דרך Pods ייעודיים על nodes ייעודיים. אפשר לתת להם כתובות NAT קבועות ששותפים מכניסים ל-allow-list, לרשום כל קריאה יוצאת, ולהחיל policy במקום אחד. אבל אל תתייחס ל-sidecar כמו לגבול אבטחה, כי Pod פרוץ יכול לעקוף את ה-proxy של עצמו. הוסף NetworkPolicy או security groups שמאפשרים יציאה רק מה-nodes של ה-egress gateway.</p>
<p>זה רוב מה ש-Istio יודע לעשות בשבילך. עכשיו ליום שבו הוא מחזיר 503.</p>`
      }
    },
    {
      h: { en: "Who returned the 503, and why?", he: "מי החזיר את ה-503, ולמה?" },
      body: {
        en: `<p>The Envoy access log answers both. Turn it on with the Telemetry API or with <code>meshConfig.accessLogFile: /dev/stdout</code>, and look at the short code right after the status. It's called the response flag:</p>
<table>
<tr><th>Flag</th><th>Meaning</th><th>Usual cause</th></tr>
<tr><td><code>UH</code></td><td>No healthy upstream</td><td>Zero ready endpoints, or all ejected by outlier detection</td></tr>
<tr><td><code>UF</code></td><td>Upstream connection failure</td><td>Pod not listening, mTLS mismatch, NetworkPolicy drop</td></tr>
<tr><td><code>UO</code></td><td>Upstream overflow (circuit breaker)</td><td>connectionPool limits too low, or a real overload</td></tr>
<tr><td><code>NR</code></td><td>No route configured / no filter chain</td><td>Missing route, wrong host/port name; on the inbound side <code>filter_chain_not_found</code> = plaintext hitting a STRICT port</td></tr>
<tr><td><code>URX</code></td><td>Upstream retry limit exceeded</td><td>Every retry failed; look at what the retries saw</td></tr>
<tr><td><code>UC</code> / <code>UT</code></td><td>Upstream connection terminated / timed out</td><td>Keepalive mismatch with the app (app closes idle connections first), slow backend</td></tr>
<tr><td><code>DC</code></td><td>Downstream closed</td><td>The caller gave up (its own timeout)</td></tr>
</table>
<p>Here is a real-looking line. Find the 503, then the flags after it:</p>
<pre>[2026-11-17T09:14:03.112Z] "POST /api/v1/orders HTTP/1.1" 503 UF,URX upstream_reset_before_response_started{connection_failure} - "-" 512 91 3 - "-" "okhttp/4.12" "6c1f..." "checkout.payments:8080" "10.42.7.19:8080" outbound|8080|v2|checkout.payments.svc.cluster.local - 10.42.3.5:41822 - -</pre>
<p><code>UF,URX</code>: the connection to the upstream failed, and it kept failing until the retries ran out. The line also names the target, <code>outbound|8080|v2|checkout…</code>, so this is only about subset v2, on the Pod at 10.42.7.19. The next step is to ask why that Pod doesn't accept connections.</p>
<p>When the log isn't enough, use these tools in this order. First, is the config valid? Then, did it arrive? Then, what does this proxy really have?</p>
<pre>istioctl analyze -n payments                       # config errors: missing subsets, conflicting VS, policy without waypoint
istioctl proxy-status --verbosity 1                # is every proxy SYNCED with istiod? STALE = push problem
istioctl x describe pod checkout-7d9f-abcde -n payments   # which VS/DR/PeerAuthentication apply to this Pod
istioctl proxy-config cluster  deploy/web -n frontend --fqdn checkout.payments.svc.cluster.local
istioctl proxy-config endpoint deploy/web -n frontend --cluster "outbound|8080|v2|checkout.payments.svc.cluster.local"
istioctl proxy-config route    deploy/web -n frontend --name 8080 -o json
istioctl proxy-config secret   deploy/checkout -n payments   # cert valid? expiry? root matches?
kubectl exec deploy/web -n frontend -c istio-proxy -- pilot-agent request GET stats | grep -E 'upstream_cx_connect_fail|outlier'</pre>
<p>Now the canary from the opening. Its flag was <code>UH</code>, no healthy upstream, and only for the 10% that goes to v2. <code>proxy-config endpoint</code> on the v2 cluster shows an empty list. The VirtualService sends traffic to the subset <code>v2</code>, but the new Pods carry the label <code>version: 2.0</code>, not <code>v2</code>. This is the classic self-inflicted 503, and <code>istioctl analyze</code> often catches it before it ships.</p>
<p>One thing is left: Istio itself gets a new version every quarter or so.</p>`,
        he: `<p>ה-access log של Envoy עונה על שתי השאלות. הפעל אותו עם Telemetry API או עם <code>meshConfig.accessLogFile: /dev/stdout</code>, והסתכל על הקוד הקצר שמופיע מיד אחרי ה-status. קוראים לו response flag:</p>
<table>
<tr><th>Flag</th><th>משמעות</th><th>סיבה רגילה</th></tr>
<tr><td><code>UH</code></td><td>אין upstream בריא</td><td>אפס endpoints מוכנים, או שכולם הוצאו על ידי outlier detection</td></tr>
<tr><td><code>UF</code></td><td>כשל בחיבור ל-upstream</td><td>ה-Pod לא מאזין, אי-התאמה ב-mTLS, NetworkPolicy שזורקת</td></tr>
<tr><td><code>UO</code></td><td>Upstream overflow (circuit breaker)</td><td>מגבלות connectionPool נמוכות מדי, או עומס אמיתי</td></tr>
<tr><td><code>NR</code></td><td>אין route או filter chain</td><td>route חסר, שם host או port שגוי. בצד ה-inbound, <code>filter_chain_not_found</code> אומר ש-plaintext פוגע בפורט STRICT</td></tr>
<tr><td><code>URX</code></td><td>עברנו את מגבלת ה-retries</td><td>כל ה-retries נכשלו, תבדוק מה הם ראו</td></tr>
<tr><td><code>UC</code> / <code>UT</code></td><td>החיבור ל-upstream נסגר או עבר timeout</td><td>אי-התאמה ב-keepalive מול האפליקציה (היא סוגרת חיבורים רדומים קודם), backend איטי</td></tr>
<tr><td><code>DC</code></td><td>ה-downstream סגר</td><td>הקורא ויתר (ה-timeout שלו)</td></tr>
</table>
<p>ככה נראית שורה כזאת. מצא את ה-503, ואז את ה-flags שאחריו:</p>
<pre>[2026-11-17T09:14:03.112Z] "POST /api/v1/orders HTTP/1.1" 503 UF,URX upstream_reset_before_response_started{connection_failure} - "-" 512 91 3 - "-" "okhttp/4.12" "6c1f..." "checkout.payments:8080" "10.42.7.19:8080" outbound|8080|v2|checkout.payments.svc.cluster.local - 10.42.3.5:41822 - -</pre>
<p>הצירוף <code>UF,URX</code> אומר שהחיבור ל-upstream נכשל, והמשיך להיכשל עד שנגמרו ה-retries. השורה גם נותנת את שם היעד, <code>outbound|8080|v2|checkout…</code>, כלומר מדובר רק ב-subset בשם v2, ב-Pod שכתובתו 10.42.7.19. הצעד הבא הוא לשאול למה ה-Pod הזה לא מקבל חיבורים.</p>
<p>כשהלוג לא מספיק, השתמש בכלים האלה, לפי הסדר. קודם, האם ה-config תקין? אחר כך, האם הוא הגיע? ואז, מה באמת יש ל-proxy הזה?</p>
<pre>istioctl analyze -n payments                       # config errors: missing subsets, conflicting VS, policy without waypoint
istioctl proxy-status --verbosity 1                # is every proxy SYNCED with istiod? STALE = push problem
istioctl x describe pod checkout-7d9f-abcde -n payments   # which VS/DR/PeerAuthentication apply to this Pod
istioctl proxy-config cluster  deploy/web -n frontend --fqdn checkout.payments.svc.cluster.local
istioctl proxy-config endpoint deploy/web -n frontend --cluster "outbound|8080|v2|checkout.payments.svc.cluster.local"
istioctl proxy-config route    deploy/web -n frontend --name 8080 -o json
istioctl proxy-config secret   deploy/checkout -n payments   # cert valid? expiry? root matches?
kubectl exec deploy/web -n frontend -c istio-proxy -- pilot-agent request GET stats | grep -E 'upstream_cx_connect_fail|outlier'</pre>
<p>ועכשיו הקנרית מהפתיחה. ה-flag שלה היה <code>UH</code>, אין upstream בריא, ורק ל-10% שהולכים ל-v2. הפקודה <code>proxy-config endpoint</code> על ה-cluster של v2 מראה רשימה ריקה. ה-VirtualService שולח תעבורה ל-subset בשם <code>v2</code>, אבל על ה-Pods החדשים יש label עם <code>version: 2.0</code>, ולא <code>v2</code>. זה ה-503 הקלאסי שאתה עושה לעצמך, ו-<code>istioctl analyze</code> תופס אותו לא פעם לפני שהוא יוצא.</p>
<p>נשאר דבר אחד: גם ל-Istio עצמו יוצאת גרסה חדשה בערך כל רבעון.</p>`
      }
    },
    {
      h: { en: "Upgrading Istio with revisions and tags", he: "לשדרג את Istio עם revisions ו-tags" },
      body: {
        en: `<p>On a big mesh, never upgrade istiod in place: every proxy would meet the new version at once. Install the new one <strong>side by side</strong>, as a <em>revision</em>, and move namespaces to it gradually. So that you don't edit every namespace on each upgrade, namespaces point at a <strong>revision tag</strong>, which is an alias for a revision. Watch how the tags move here:</p>
<pre># 1. install the new control plane next to the old one (example versions)
istioctl install --set revision=1-28-1 -y        # or: helm install istiod-1-28-1 istio/istiod --set revision=1-28-1
# 2. tags: namespaces reference a tag, not a version
istioctl tag set prod-canary --revision 1-28-1
kubectl label ns sandbox istio.io/rev=prod-canary --overwrite
kubectl rollout restart deploy -n sandbox
istioctl proxy-status | awk 'NR>1 {print $4}' | sort | uniq -c  # count proxies per istiod version (1.27+ output)
# 3. after soak: move the stable tag, restart namespace by namespace
istioctl tag set prod-stable --revision 1-28-1 --overwrite
# 4. remove the old revision once no proxy uses it
istioctl uninstall --revision 1-27-3</pre>
<p>A sandbox namespace goes first, through <code>prod-canary</code>. After it has soaked, <code>prod-stable</code> moves to the new revision, and each namespace switches when it is restarted. Rollback is moving the tag back and restarting again, which works only while the old revision is still installed.</p>
<p>A few rules save trouble:</p>
<ul>
<li>The CRDs and the validating webhook are shared by all revisions, so read the upgrade notes for CRD changes.</li>
<li>Istio supports a data plane one minor behind the control plane. Restart everything before the next upgrade.</li>
<li>Gateways are Deployments too. Give them their own revision and their own canary.</li>
<li>In ambient, a ztunnel upgrade affects a whole node at a time and can cut long-lived TCP connections. For those, drain the node first.</li>
<li>Check which Kubernetes versions your Istio supports before the fleet upgrade, not after it.</li>
</ul>
<p>What to remember: the mesh doesn't fail silently, it writes two letters in a log. Read the flag, then ask analyze, status and config, in that order, and don't cover the problem with more retries. The traffic that enters from outside is the subject of <a href="#/lesson/api-gateway-production">API gateways in production</a>, and the question of whether you need a mesh at all is in <a href="#/lesson/staff-service-mesh">the lesson on service mesh</a>.</p>`,
        he: `<p>על mesh גדול אף פעם לא משדרגים את istiod במקום, כי כל ה-proxies יפגשו את הגרסה החדשה בבת אחת. מתקינים את החדש <strong>לצד הישן</strong>, בתור <em>revision</em>, ומעבירים אליו namespaces בהדרגה. כדי שלא תערוך כל namespace בכל שדרוג, ה-namespaces מצביעים על <strong>revision tag</strong>, שהוא alias ל-revision. עקוב אחרי ה-tags כאן:</p>
<pre># 1. install the new control plane next to the old one (example versions)
istioctl install --set revision=1-28-1 -y        # or: helm install istiod-1-28-1 istio/istiod --set revision=1-28-1
# 2. tags: namespaces reference a tag, not a version
istioctl tag set prod-canary --revision 1-28-1
kubectl label ns sandbox istio.io/rev=prod-canary --overwrite
kubectl rollout restart deploy -n sandbox
istioctl proxy-status | awk 'NR>1 {print $4}' | sort | uniq -c  # count proxies per istiod version (1.27+ output)
# 3. after soak: move the stable tag, restart namespace by namespace
istioctl tag set prod-stable --revision 1-28-1 --overwrite
# 4. remove the old revision once no proxy uses it
istioctl uninstall --revision 1-27-3</pre>
<p>קודם עובר namespace של sandbox, דרך <code>prod-canary</code>. אחרי soak, <code>prod-stable</code> עובר ל-revision החדש, וכל namespace מתחלף כשעושים לו restart. ה-rollback הוא להחזיר את ה-tag ולעשות restart שוב, וזה עובד רק כל עוד ה-revision הישן מותקן.</p>
<p>כמה כללים שחוסכים צרות:</p>
<ul>
<li>ה-CRDs וה-validating webhook משותפים לכל ה-revisions, אז קרא את ה-upgrade notes וחפש שינויים ב-CRDs.</li>
<li>Istio תומך ב-data plane שנמצא minor אחד מאחורי ה-control plane. עשה restart לכולם לפני השדרוג הבא.</li>
<li>גם gateways הם Deployments. תן להם revision משלהם וקנרית משלהם.</li>
<li>ב-ambient, שדרוג של ztunnel משפיע על node שלם בכל פעם, ויכול לנתק חיבורי TCP ארוכים. אם יש לך כאלה, עשה קודם drain ל-node.</li>
<li>בדוק באילו גרסאות Kubernetes ה-Istio שלך תומך לפני השדרוג של הצי, לא אחריו.</li>
</ul>
<p>מה לזכור: ה-mesh לא נכשל בשקט, הוא כותב שתי אותיות בלוג. קרא את ה-flag, ואז שאל את analyze, את status ואת config, לפי הסדר, ואל תסתיר את הבעיה עם עוד retries. על התעבורה שנכנסת מבחוץ קרא בשיעור על <a href="#/lesson/api-gateway-production">API gateways ב-production</a>, ועל השאלה אם בכלל צריך mesh בשיעור על <a href="#/lesson/staff-service-mesh">service mesh</a>.</p>`
      }
    }
  ],
  diagram: `                 istiod (CA + xDS: LDS/RDS/CDS/EDS/SDS)
                   │ push config + certs
   ┌───────────────┼──────────────────────┐
sidecar mode:   [web | envoy] ══mTLS══► [envoy | checkout]
ambient mode:   web ─► ztunnel(node A) ══HBONE:15008══► [waypoint L7] ══► ztunnel(node B) ─► checkout
legacy VM (no proxy) ──plaintext──► STRICT port ✗  (inbound NR filter_chain_not_found → client sees reset)`,
  handsOn: [
    { cmd: "istioctl analyze -A", what: { en: "Static analysis of all Istio and Gateway API config: missing subsets, conflicting routes, policies with no target.", he: "ניתוח סטטי של כל ה-config של Istio ו-Gateway API: subsets חסרים, routes מתנגשים, policies בלי יעד." } },
    { cmd: "istioctl proxy-status --verbosity 1", what: { en: "Check that every Envoy is SYNCED with istiod for CDS/LDS/EDS/RDS, and which istiod revision each one uses.", he: "בודק שכל Envoy במצב SYNCED מול istiod עבור CDS, LDS, EDS ו-RDS, ובאיזה revision של istiod כל אחד משתמש." } },
    { cmd: "istioctl proxy-config endpoint deploy/web -n frontend --cluster 'outbound|8080|v2|checkout.payments.svc.cluster.local'", what: { en: "See the actual endpoints (and HEALTHY/UNHEALTHY status) a client proxy has for a canary subset.", he: "מראה את ה-endpoints בפועל (ואת הסטטוס HEALTHY או UNHEALTHY) שיש ל-proxy של client עבור subset של קנרית." } },
    { cmd: "kubectl logs deploy/checkout -n payments -c istio-proxy --since=10m | awk '$5 ~ /^5/ {print $5, $6}' | sort | uniq -c", what: { en: "Count 5xx responses by response flag in the server-side access log (field positions depend on your log format).", he: "סופר תשובות 5xx לפי response flag ב-access log של צד השרת (מיקום השדות תלוי בפורמט הלוג שלך)." } },
    { cmd: "istioctl x describe pod $(kubectl get pod -n payments -l app=checkout -o jsonpath='{.items[0].metadata.name}') -n payments", what: { en: "Explain which Services, VirtualServices, DestinationRules and mTLS mode apply to one Pod.", he: "מסביר אילו Services, VirtualServices, DestinationRules ואיזה mTLS mode חלים על Pod אחד." } }
  ],
  mnemonic: {
    en: "\"Analyze, Status, Config, Flags\": is the config valid, did it arrive, what did the proxy actually get, and what did Envoy say (UH no one home, UF door locked, UO line too long, NR no map).",
    he: "\"Analyze, Status, Config, Flags\": האם ה-config תקין, האם הוא הגיע, מה ה-proxy קיבל בפועל, ומה Envoy אמר. UH: אין אף אחד בבית. UF: הדלת נעולה. UO: התור ארוך מדי. NR: אין מפה."
  },
  pitfalls: [
    { en: "Flipping a namespace to STRICT without measuring plaintext callers first. Non-mesh clients get connection resets, which their retry loops turn into a cascade. Measure connection_security_policy=\"none\" until it is zero.", he: "להעביר namespace ל-STRICT בלי למדוד קודם מי שולח plaintext. clients מחוץ ל-mesh מקבלים connection reset, ולולאות ה-retry שלהם הופכות את זה למפל. תמדוד את connection_security_policy=\"none\" עד שהוא אפס." },
    { en: "Retries at every layer. Envoy retries, the client library retries, the gateway retries: a brownout becomes a retry storm. Retry in one place, with per-try timeouts that fit the overall deadline.", he: "retries בכל שכבה. Envoy עושה retry, ספריית ה-client עושה retry, ה-gateway עושה retry, ו-brownout הופך לסערת retries. תעשה retry במקום אחד, עם perTryTimeout שנכנס ב-deadline הכולל." },
    { en: "Assuming the sidecar is ready when the app starts. Apps that call out at startup fail until Envoy is up; use holdApplicationUntilProxyStarts (or native sidecars on recent Kubernetes) and handle Jobs that never exit.", he: "להניח שה-sidecar מוכן כשהאפליקציה עולה. אפליקציות שקוראות החוצה בעלייה נכשלות עד ש-Envoy עולה. תשתמש ב-holdApplicationUntilProxyStarts (או ב-native sidecars בגרסאות Kubernetes עדכניות), ותטפל ב-Jobs שלא מסתיימים." },
    { en: "In ambient mode, writing an L7 AuthorizationPolicy (paths, methods) without a waypoint. ztunnel only understands L4 and skips the rule: an ALLOW policy then denies all traffic, and a DENY policy with only L7 conditions blocks nothing.", he: "ב-ambient, לכתוב AuthorizationPolicy של L7 (paths, methods) בלי waypoint. ה-ztunnel מבין רק L4 ומדלג על החוק: policy של ALLOW יחסום את כל התעבורה, ו-policy של DENY שיש בו רק תנאי L7 לא יחסום כלום." }
  ],
  interview: [
    {
      q: { en: "A service behind Istio returns intermittent 503s. How do you debug it?", he: "שירות מאחורי Istio מחזיר 503 לסירוגין. איך אתה מדבג?" },
      a: {
        en: "First find which proxy produced the 503 and why: client-side and server-side access logs with response flags. UH means no healthy endpoints (check proxy-config endpoint, outlier ejections, readiness), UF means connections fail (app not listening, mTLS mismatch, NetworkPolicy), UO means circuit breaker limits, NR means routing or plaintext-to-STRICT, UC often means the app closes keepalive connections before Envoy (fix idle timeouts so the app's is longer than Envoy's). Then check config health: istioctl analyze, proxy-status for STALE proxies. If only the server-side log is missing the request, the failure is on the wire or in the client proxy. Fix root cause, not by adding retries.",
        he: "קודם מוצאים איזה proxy ייצר את ה-503 ולמה: access logs בצד ה-client ובצד השרת, עם response flags. UH: אין endpoints בריאים, בודקים proxy-config endpoint, הוצאות של outlier ו-readiness. UF: החיבורים נכשלים, האפליקציה לא מאזינה, אי-התאמה ב-mTLS או NetworkPolicy. UO: מגבלות circuit breaker. NR: בעיית ניתוב, או plaintext שפוגע ב-STRICT. UC בדרך כלל אומר שהאפליקציה סוגרת חיבורי keepalive לפני Envoy, והתיקון הוא idle timeout ארוך יותר באפליקציה מאשר ב-Envoy. אחר כך בודקים את בריאות ה-config: istioctl analyze, ו-proxy-status בשביל proxies במצב STALE. אם הבקשה חסרה רק בלוג של צד השרת, הכשל על החוט או ב-proxy של ה-client. מתקנים את שורש הבעיה, לא מוסיפים retries."
      }
    },
    {
      q: { en: "Sidecar or ambient for a new 300-service mesh in 2026?", he: "Sidecar או ambient ל-mesh חדש של 300 שירותים ב-2026?" },
      a: {
        en: "Ambient is GA since 1.24 and is the better default for most new meshes: mTLS and L4 policy for every workload without injection or restarts, much lower resource overhead, and L7 only where you add waypoints. Choose sidecars when you need L7 features everywhere, rely on features not yet supported in ambient, or have mature sidecar tooling and runbooks. A strong answer mentions the operational differences: ztunnel is a node-level dependency (its upgrade and failure affect every Pod on the node), L7 policy requires a waypoint, and debugging uses ztunnel-config rather than per-Pod proxy-config.",
        he: "Ambient הוא GA מאז 1.24, והוא ברירת מחדל טובה יותר לרוב ה-meshes החדשים: mTLS ו-policy של L4 לכל workload בלי injection ובלי restarts, תקורת משאבים נמוכה בהרבה, ו-L7 רק איפה שמוסיפים waypoints. תבחר sidecars כשאתה צריך יכולות L7 בכל מקום, כשאתה תלוי ביכולות שעוד לא נתמכות ב-ambient, או כשיש לך כלים ו-runbooks בוגרים ל-sidecars. תשובה חזקה מזכירה את ההבדלים התפעוליים: ztunnel הוא תלות ברמת ה-node (השדרוג והנפילה שלו משפיעים על כל Pod ב-node), policy של L7 דורש waypoint, והדיבאג נעשה עם ztunnel-config ולא עם proxy-config לכל Pod."
      }
    },
    {
      q: { en: "How do you upgrade Istio across a fleet with minimal risk?", he: "איך משדרגים Istio בצי clusters עם מינימום סיכון?" },
      a: {
        en: "Revision-based canary upgrades: install the new istiod as a revision alongside the old, use revision tags (prod-stable, prod-canary) so namespaces never hardcode versions, move a low-risk namespace to the canary tag, restart, soak with golden signals, then move the stable tag and restart namespace by namespace. Gateways get their own revisioned rollout. Check the Kubernetes support matrix and CRD changes first, keep the data plane at most one minor behind, roll it cluster by cluster in the same waves as Kubernetes upgrades, and keep the old revision installed until proxy-status shows no proxies on it.",
        he: "שדרוג קנרית מבוסס revisions: מתקינים את ה-istiod החדש בתור revision לצד הישן, ומשתמשים ב-revision tags (prod-stable, prod-canary) כדי ש-namespaces אף פעם לא יקודדו גרסה. מעבירים namespace בסיכון נמוך ל-tag של הקנרית, עושים restart ו-soak עם golden signals, ואז מזיזים את ה-tag היציב ועושים restart namespace אחרי namespace. ה-gateways מקבלים פריסה משלהם עם revision. קודם בודקים את מטריצת התמיכה ב-Kubernetes ושינויים ב-CRDs, מחזיקים את ה-data plane לכל היותר minor אחד מאחור, מגלגלים cluster אחרי cluster באותם גלים של שדרוגי Kubernetes, ומשאירים את ה-revision הישן מותקן עד ש-proxy-status מראה שאף proxy לא משתמש בו."
      }
    }
  ],
  quiz: [
    {
      q: { en: "Server-side Envoy logs show 'NR filter_chain_not_found' for requests from a legacy service. What is the most likely cause?", he: "הלוגים של Envoy בצד השרת מראים 'NR filter_chain_not_found' על בקשות משירות legacy. מה הסיבה הסבירה ביותר?" },
      options: [
        { en: "The VirtualService has no matching route", he: "ל-VirtualService אין route תואם" },
        { en: "A plaintext client is calling a port that requires STRICT mTLS", he: "client ב-plaintext קורא לפורט שדורש STRICT mTLS" },
        { en: "The circuit breaker overflowed", he: "ה-circuit breaker התמלא" },
        { en: "The Pod has no endpoints", he: "ל-Pod אין endpoints" }
      ],
      answer: 1,
      explain: { en: "On the inbound side, STRICT mode only installs TLS filter chains; a plaintext connection matches none of them, Envoy logs NR filter_chain_not_found and resets the connection, so the client sees 'connection reset' or a 503 from its own gateway.", he: "בצד ה-inbound, STRICT מתקין רק filter chains של TLS. חיבור plaintext לא מתאים לאף אחד מהם, Envoy רושם NR filter_chain_not_found ועושה reset לחיבור, וה-client רואה 'connection reset' או 503 מה-gateway שלו." }
    },
    {
      q: { en: "Which is TRUE about ambient mode?", he: "מה נכון לגבי ambient mode?" },
      options: [
        { en: "Every Pod still gets an Envoy sidecar, but smaller", he: "כל Pod עדיין מקבל sidecar של Envoy, רק קטן יותר" },
        { en: "ztunnel handles L4 mTLS per node; L7 features require a waypoint proxy", he: "ztunnel מטפל ב-mTLS של L4 בכל node; יכולות L7 דורשות waypoint proxy" },
        { en: "ztunnel enforces HTTP path-based AuthorizationPolicy", he: "ztunnel אוכף AuthorizationPolicy לפי HTTP paths" },
        { en: "Enrolling a namespace requires restarting all Pods", he: "צירוף namespace דורש restart לכל ה-Pods" }
      ],
      answer: 1,
      explain: { en: "ztunnel is an L4 node proxy (mTLS via HBONE, L4 policy, telemetry). L7 routing and L7 authorization run in waypoints. Enrolment is a namespace label without restarts.", he: "ztunnel הוא proxy של L4 ברמת ה-node (mTLS דרך HBONE, policy של L4, טלמטריה). ניתוב ו-authorization של L7 רצים ב-waypoints. הצירוף הוא label על ה-namespace, בלי restarts." }
    },
    {
      q: { en: "A canary VirtualService sends 10% to subset v2 and exactly those requests fail with 503 UH. What do you check first?", he: "VirtualService של קנרית שולח 10% ל-subset בשם v2, ובדיוק הבקשות האלה נכשלות עם 503 UH. מה בודקים קודם?" },
      options: [
        { en: "The PeerAuthentication mode", he: "את ה-mode של PeerAuthentication" },
        { en: "Whether the v2 subset's labels match any ready Pods (proxy-config endpoint)", he: "האם ה-labels של ה-subset בשם v2 מתאימים ל-Pods מוכנים (proxy-config endpoint)" },
        { en: "The egress gateway", he: "את ה-egress gateway" },
        { en: "The istiod CPU usage", he: "את צריכת ה-CPU של istiod" }
      ],
      answer: 1,
      explain: { en: "UH is 'no healthy upstream'. A subset whose label selector matches no ready Pods produces an empty endpoint set for that Envoy cluster.", he: "UH זה 'אין upstream בריא'. subset שה-label selector שלו לא תואם לאף Pod מוכן יוצר קבוצת endpoints ריקה ל-cluster הזה ב-Envoy." }
    },
    {
      q: { en: "Why use revision tags when upgrading Istio?", he: "למה להשתמש ב-revision tags בשדרוג Istio?" },
      options: [
        { en: "They make istiod upgrades in-place and faster", he: "הם הופכים את שדרוג istiod ל-in-place ומהיר יותר" },
        { en: "Namespaces point at a stable alias, so moving many namespaces (or rolling back) is one tag change plus restarts", he: "ה-namespaces מצביעים על alias יציב, אז העברה של הרבה namespaces (או rollback) היא שינוי tag אחד ועוד restarts" },
        { en: "They remove the need to restart Pods", he: "הם מבטלים את הצורך לעשות restart ל-Pods" },
        { en: "They are required for ambient mode", he: "הם חובה ב-ambient mode" }
      ],
      answer: 1,
      explain: { en: "Without tags, every namespace label names a version and must be edited on each upgrade. With tags, you move the alias between revisions; sidecar Pods still need a restart to pick up the new proxy.", he: "בלי tags, כל label של namespace מציין גרסה וצריך לערוך אותו בכל שדרוג. עם tags מזיזים את ה-alias בין revisions. ל-Pods עם sidecar עדיין צריך restart כדי לקבל את ה-proxy החדש." }
    }
  ],
  related: ["staff-service-mesh", "k8s-networking-cni", "k8s-security-policy", "k8s-argo-rollouts", "k8s-fleet-upgrades", "api-gateway-production", "k8s-ingress-certs-dns"]
});

/* ------------------------------------------------------------------ */
INFRA.lessons.push({
  id: "api-gateway-production",
  track: "networking",
  order: 61,
  icon: "🚪",
  level: 3,
  minutes: 16,
  title: { en: "API Gateways in Production: Edge, North-South and East-West", he: "API Gateways ב-production: edge, תעבורת north-south ו-east-west" },
  tldr: {
    en: "The edge gateway is where untrusted traffic becomes trusted: it terminates TLS, authenticates (JWT/OIDC), applies per-tenant rate limits, shapes requests and routes them. Pick the product by what you need at the edge (managed AWS API Gateway, ALB, or a Gateway API implementation like Envoy Gateway), keep the gateway thin, budget its latency, and run it as the most highly available thing you own, because when it is down, everything is down.",
    he: "ה-edge gateway הוא המקום שבו תעבורה לא מהימנה הופכת למהימנה. הוא עושה TLS termination, מאמת (JWT או OIDC), מפעיל rate limits לכל tenant, מעצב בקשות ומנתב אותן. בוחרים מוצר לפי מה שצריך ב-edge: AWS API Gateway מנוהל, ALB, או מימוש של Gateway API כמו Envoy Gateway. שומרים את ה-gateway רזה, מתקצבים את ה-latency שלו, ומריצים אותו בתור הדבר הכי זמין שיש לך. כשהוא נופל, הכל נופל."
  },
  intro: {
    en: `<p>Your company opens its API to customers. In the design meeting everyone has a request for "the gateway": security wants it to check tokens, sales wants 100 requests a minute on the free tier, one team wants it to merge answers from three services, and another asks if it could also apply discounts. Somebody writes "API Gateway" in a box on the whiteboard, and nobody has said which product, or who gets the call at night when that box is down.</p>
<p>This lesson fills in the box. We'll decide what belongs in it, choose a product, build rate limits that hold with many replicas, and make it survive failure. By the end you'll know which of those requests to accept, and why the last two get a polite no.</p>`,
    he: `<p>החברה שלך פותחת את ה-API שלה ללקוחות. בישיבת התכנון לכל אחד יש בקשה מ"ה-gateway": security רוצים שהוא יבדוק tokens, המכירות רוצות 100 בקשות בדקה ב-free tier, צוות אחד רוצה שהוא יאחד תשובות משלושה שירותים, ואחר שואל אם הוא יכול גם לחשב הנחות. מישהו כותב "API Gateway" בתוך ריבוע על הלוח, ואף אחד לא אמר איזה מוצר זה, או למי מתקשרים בלילה כשהריבוע הזה נופל.</p>
<p>השיעור הזה ממלא את הריבוע. נחליט מה שייך אליו, נבחר מוצר, נבנה rate limits שמחזיקים גם עם הרבה replicas, ונדאג שהוא ישרוד כשלים. בסוף תדע לאילו מהבקשות להסכים, ולמה שתי האחרונות מקבלות "לא" מנומס.</p>`
  },
  analogy: {
    en: "The gateway is the airport terminal, not the airline. It checks passports (authentication), limits how many people go through each security lane (rate limiting), scans bags (WAF), and sends you to the right gate (routing). It must not start flying planes: once business logic creeps into the terminal, every airline's schedule depends on the terminal's release calendar.",
    he: "ה-gateway הוא הטרמינל בשדה התעופה, לא חברת התעופה. הוא בודק דרכונים (authentication), מגביל כמה אנשים עוברים בכל מסלול בידוק (rate limiting), סורק מזוודות (WAF) ושולח אותך לשער הנכון (routing). אסור לו להתחיל להטיס מטוסים. ברגע ש-business logic זולג לטרמינל, לוח הזמנים של כל חברות התעופה תלוי בלוח השחרורים של הטרמינל."
  },
  sections: [
    {
      h: { en: "What belongs at the edge (and what doesn't)", he: "מה שייך ל-edge (ומה לא)" },
      body: {
        en: `<p>First, two directions of traffic. <strong>North-south</strong> traffic enters from outside (clients, partners) through the edge gateway. <strong>East-west</strong> traffic flows between your own services, usually through a mesh or plain Services. The trust is different, so the tools are different too. The edge is the place where untrusted traffic becomes trusted, and a request goes through it in this order:</p>
<ol>
<li><strong>DDoS and WAF</strong>, often in front of the gateway (CloudFront/Shield with AWS WAF, or a CDN): block L3/L4 floods, known-bad IPs, OWASP patterns and bots.</li>
<li><strong>TLS termination</strong>: certificates, a TLS 1.2+ or 1.3 policy, optionally mTLS for partners.</li>
<li><strong>Authentication</strong>: check the JWT signature against cached JWKS (the issuer's public keys), and the claims <code>iss</code>, <code>aud</code> and <code>exp</code>. Browser apps get an OIDC flow. Machine clients may use API keys, which identify but are not strong authentication.</li>
<li><strong>Rate limiting and quotas</strong>: per IP, API key, tenant or route.</li>
<li><strong>Request shaping</strong>: body size limits, header normalisation, removal of internal headers that clients must not set (<code>x-tenant-id</code>, <code>x-user-id</code>), a request ID, CORS.</li>
<li><strong>Routing</strong>: by host, path or header to a backend, with versions and canary weights.</li>
</ol>
<p>Everything on the list is the same for every team. The two requests that got a no are different. Business rules ("can user 42 refund order 9", or a discount) belong to the service that owns the data. Merging answers from several services is a BFF (backend for frontend), owned by the product team. A gateway full of Lua scripts or VTL mapping templates becomes a shared monolith that every team waits for.</p>
<blockquote>⚠️ Production tip: always <strong>strip identity headers from the incoming request</strong> before you set them from the validated token. If the gateway sets <code>x-tenant-id</code> from the JWT but forwards the client's own value when the claim is missing, any client can impersonate any tenant.</blockquote>
<p>Now we know what the box does. Which product is it?</p>`,
        he: `<p>קודם כול, יש שני כיוונים של תעבורה. תעבורת <strong>north-south</strong> נכנסת מבחוץ (clients, שותפים) דרך ה-edge gateway. תעבורת <strong>east-west</strong> זורמת בין השירותים שלך, בדרך כלל דרך mesh או Services רגילים. רמת האמון שונה, ולכן גם הכלים שונים. ה-edge הוא המקום שבו תעבורה לא מהימנה הופכת למהימנה, ובקשה עוברת בו לפי הסדר הזה:</p>
<ol>
<li><strong>DDoS ו-WAF</strong>, הרבה פעמים לפני ה-gateway (CloudFront עם Shield ו-AWS WAF, או CDN): חוסמים הצפות של L3 ו-L4, כתובות IP ידועות כרעות, דפוסי OWASP ובוטים.</li>
<li><strong>TLS termination</strong>: תעודות, מדיניות של TLS 1.2 ומעלה או 1.3, ואופציונלית mTLS לשותפים.</li>
<li><strong>Authentication</strong>: בודקים את החתימה של ה-JWT מול JWKS (המפתחות הציבוריים של המנפיק) ששמור ב-cache, ואת ה-claims <code>iss</code>, <code>aud</code> ו-<code>exp</code>. אפליקציות דפדפן מקבלות flow של OIDC. למכונות אפשר לתת API keys, שהם זיהוי ולא אימות חזק.</li>
<li><strong>Rate limiting ו-quotas</strong>: לפי IP, API key, tenant או route.</li>
<li><strong>עיצוב בקשות</strong>: מגבלת גודל body, נרמול headers, הסרה של headers פנימיים שאסור ל-client לקבוע (<code>x-tenant-id</code>, <code>x-user-id</code>), request ID ו-CORS.</li>
<li><strong>Routing</strong>: לפי host, path או header ל-backend, עם גרסאות ומשקלים לקנרית.</li>
</ol>
<p>כל מה שברשימה זהה לכל הצוותים. שתי הבקשות שקיבלו "לא" הן אחרות. כללים עסקיים ("האם משתמש 42 יכול לזכות את הזמנה 9", או הנחה) שייכים לשירות שמחזיק את הנתונים. איחוד תשובות מכמה שירותים הוא BFF (backend for frontend), ששייך לצוות המוצר. gateway מלא בסקריפטים של Lua או ב-mapping templates של VTL הופך ל-monolith משותף שכל הצוותים מחכים לו.</p>
<blockquote>⚠️ טיפ לפרודקשן: תמיד <strong>הסר headers של זהות מהבקשה הנכנסת</strong> לפני שאתה קובע אותם מתוך ה-token המאומת. אם ה-gateway קובע <code>x-tenant-id</code> מתוך ה-JWT, אבל מעביר את הערך של ה-client כשה-claim חסר, כל client יכול להתחזות לכל tenant.</blockquote>
<p>עכשיו ברור מה הריבוע עושה. איזה מוצר הוא?</p>`
      }
    },
    {
      h: { en: "Choosing the product: money or on-call", he: "לבחור מוצר: כסף או on-call" },
      body: {
        en: `<p>There are three families: a managed API Gateway from the cloud (AWS has two kinds), a plain load balancer, and a proxy that you run inside the cluster. Our meeting asked for tokens and per-tenant limits, so read the Auth and Rate limiting rows first:</p>
<table>
<tr><th></th><th>API Gateway REST API</th><th>API Gateway HTTP API</th><th>ALB</th><th>Envoy Gateway / Kong / Istio ingress (in-cluster)</th></tr>
<tr><td>Price model</td><td>Per request (~$3.50/M at the first tier in us-east-1)</td><td>Per request (~$1.00/M first tier)</td><td>Per hour + LCU</td><td>Your compute (+ license for enterprise editions)</td></tr>
<tr><td>Auth</td><td>JWT authorizer, IAM, Cognito, Lambda authorizers, API keys</td><td>Native JWT authorizer, Lambda, IAM</td><td>OIDC / Cognito action; JWT verification (RS256 only)</td><td>JWT, OIDC, ext_authz, mTLS, anything</td></tr>
<tr><td>Rate limiting</td><td>Account/stage/method throttles + usage plans per API key</td><td>Route/stage throttles only</td><td>None native (WAF rate-based rules)</td><td>Local and global, by any key</td></tr>
<tr><td>WAF</td><td>Yes</td><td>No (put CloudFront + WAF in front)</td><td>Yes</td><td>Via a front LB/CDN, or a WAF plugin</td></tr>
<tr><td>Limits to know</td><td>29 s default integration timeout (raisable for Regional/private APIs), 10 MB payload, 10,000 RPS account default per region</td><td>30 s max integration timeout, 10 MB payload</td><td>Rule count per listener (quota), 60 s default idle timeout</td><td>Whatever you size it for</td></tr>
<tr><td>Fits</td><td>Lambda backends, partner APIs with keys and quotas</td><td>Cheap, simple JWT-protected APIs</td><td>Kubernetes/EC2 backends, simple edge</td><td>Kubernetes platforms, complex policy, multi-cloud, high RPS</td></tr>
</table>
<p>The Price row looks harmless until the volume grows. 2 billion requests a month on REST APIs is several thousand dollars in request fees alone. A few Envoy Pods behind an NLB cost a fraction of that, but now their availability is your job. That's the real tradeoff: <strong>money versus on-call</strong>.</p>
<p>If you run it yourself in Kubernetes, use <strong>Gateway API</strong>, the standard that replaced the Ingress resource for new work. It's split by role. <code>GatewayClass</code> is the implementation. <code>Gateway</code> holds the listeners and belongs to the platform team. <code>HTTPRoute</code> or <code>GRPCRoute</code> belongs to the app teams, who attach it from their own namespace if <code>allowedRoutes</code> permits. Find the boundary between the two teams here:</p>
<pre>apiVersion: gateway.networking.k8s.io/v1
kind: Gateway
metadata: { name: public, namespace: edge }
spec:
  gatewayClassName: envoy-gateway
  listeners:
  - name: https
    protocol: HTTPS
    port: 443
    hostname: "*.api.example.com"
    tls: { certificateRefs: [{ name: wildcard-api-tls }] }
    allowedRoutes:
      namespaces: { from: Selector, selector: { matchLabels: { edge-access: "true" } } }
---
apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata: { name: orders, namespace: orders }
spec:
  parentRefs: [{ name: public, namespace: edge, sectionName: https }]
  hostnames: ["shop.api.example.com"]
  rules:
  - matches: [{ path: { type: PathPrefix, value: /v2/orders } }]
    backendRefs: [{ name: orders-v2, port: 8080 }]
  - matches: [{ path: { type: PathPrefix, value: /v1/orders } }]
    backendRefs: [{ name: orders-v1, port: 8080 }]</pre>
<p>The platform team owns the certificate and port 443, and admits only namespaces labelled <code>edge-access: "true"</code>. The orders team decides alone that <code>/v2/orders</code> goes to a new backend, without a ticket.</p>
<p>If you still run the community ingress-nginx controller, plan that move now. Its best-effort maintenance ended in March 2026 and the repository is archived, so security holes are no longer fixed.</p>
<p>We have a gateway that can limit requests. Will it count them correctly?</p>`,
        he: `<p>יש שלוש משפחות: API Gateway מנוהל של הענן (ל-AWS יש שני סוגים), load balancer פשוט, ו-proxy שאתה מריץ בתוך ה-cluster. בישיבה ביקשו tokens ומגבלות לכל tenant, אז התחל משורות ה-Auth וה-Rate limiting:</p>
<table>
<tr><th></th><th>API Gateway REST API</th><th>API Gateway HTTP API</th><th>ALB</th><th>Envoy Gateway / Kong / Istio ingress (בתוך ה-cluster)</th></tr>
<tr><td>מודל תמחור</td><td>לפי בקשה (~$3.50 למיליון בשכבה הראשונה ב-us-east-1)</td><td>לפי בקשה (~$1.00 למיליון בשכבה הראשונה)</td><td>לפי שעה ועוד LCU</td><td>ה-compute שלך (ועוד רישיון לגרסאות enterprise)</td></tr>
<tr><td>Auth</td><td>JWT authorizer, IAM, Cognito, Lambda authorizers, API keys</td><td>JWT authorizer מובנה, Lambda, IAM</td><td>פעולת OIDC או Cognito, ואימות JWT (רק RS256)</td><td>JWT, OIDC, ext_authz, mTLS, כל דבר</td></tr>
<tr><td>Rate limiting</td><td>throttles ברמת account, stage ו-method, ועוד usage plans לכל API key</td><td>רק throttles ברמת route ו-stage</td><td>אין מובנה (WAF rate-based rules)</td><td>local ו-global, לפי כל מפתח</td></tr>
<tr><td>WAF</td><td>כן</td><td>לא (שמים CloudFront ו-WAF מלפנים)</td><td>כן</td><td>דרך LB או CDN מלפנים, או plugin של WAF</td></tr>
<tr><td>מגבלות שצריך להכיר</td><td>integration timeout של 29 שניות כברירת מחדל (אפשר להעלות ב-APIs מסוג Regional או private), payload של 10 MB, ברירת מחדל של 10,000 RPS ל-account בכל region</td><td>integration timeout מקסימלי של 30 שניות, payload של 10 MB</td><td>מספר rules לכל listener (quota), idle timeout של 60 שניות כברירת מחדל</td><td>מה שתגדיר לו</td></tr>
<tr><td>מתאים ל</td><td>backends של Lambda, APIs לשותפים עם keys ו-quotas</td><td>APIs פשוטים וזולים שמוגנים ב-JWT</td><td>backends ב-Kubernetes או EC2, edge פשוט</td><td>פלטפורמות Kubernetes, policy מורכב, multi-cloud, RPS גבוה</td></tr>
</table>
<p>שורת התמחור נראית תמימה עד שהנפח גדל. 2 מיליארד בקשות בחודש על REST APIs הן כמה אלפי דולרים רק על הבקשות. כמה Pods של Envoy מאחורי NLB עולים חלק קטן מזה, אבל עכשיו הזמינות שלהם עליך. זה ה-tradeoff האמיתי: <strong>כסף מול on-call</strong>.</p>
<p>אם אתה מריץ אותו בעצמך ב-Kubernetes, השתמש ב-<strong>Gateway API</strong>, הסטנדרט שהחליף את ה-Ingress resource בעבודה חדשה. הוא מחולק לפי תפקידים. <code>GatewayClass</code> הוא המימוש. <code>Gateway</code> מחזיק את ה-listeners ושייך לצוות הפלטפורמה. <code>HTTPRoute</code> או <code>GRPCRoute</code> שייכים לצוותי האפליקציה, שמחברים אותם מה-namespace שלהם אם <code>allowedRoutes</code> מרשה. מצא כאן את הגבול בין שני הצוותים:</p>
<pre>apiVersion: gateway.networking.k8s.io/v1
kind: Gateway
metadata: { name: public, namespace: edge }
spec:
  gatewayClassName: envoy-gateway
  listeners:
  - name: https
    protocol: HTTPS
    port: 443
    hostname: "*.api.example.com"
    tls: { certificateRefs: [{ name: wildcard-api-tls }] }
    allowedRoutes:
      namespaces: { from: Selector, selector: { matchLabels: { edge-access: "true" } } }
---
apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata: { name: orders, namespace: orders }
spec:
  parentRefs: [{ name: public, namespace: edge, sectionName: https }]
  hostnames: ["shop.api.example.com"]
  rules:
  - matches: [{ path: { type: PathPrefix, value: /v2/orders } }]
    backendRefs: [{ name: orders-v2, port: 8080 }]
  - matches: [{ path: { type: PathPrefix, value: /v1/orders } }]
    backendRefs: [{ name: orders-v1, port: 8080 }]</pre>
<p>צוות הפלטפורמה מחזיק את התעודה ואת פורט 443, ומכניס רק namespaces עם ה-label <code>edge-access: "true"</code>. צוות ההזמנות מחליט לבד ש-<code>/v2/orders</code> הולך ל-backend חדש, בלי ticket.</p>
<p>אם אתה עדיין מריץ את ה-controller הקהילתי ingress-nginx, תכנן את המעבר עכשיו. התחזוקה שלו הסתיימה במרץ 2026 וה-repo עבר ל-archive, כך שפרצות אבטחה כבר לא מתוקנות.</p>
<p>יש לנו gateway שיודע להגביל בקשות. האם הוא יספור אותן נכון?</p>`
      }
    },
    {
      h: { en: "100 requests a minute: who is counting?", he: "100 בקשות בדקה: מי סופר?" },
      body: {
        en: `<p>Rate limiters usually work as a token bucket: tokens are added at a fixed rate, every request takes one, and an empty bucket means "wait". The question is where the bucket lives. The Accuracy and Failure mode rows are the ones that surprise people:</p>
<table>
<tr><th></th><th>Local (per gateway instance)</th><th>Global (shared counter service)</th></tr>
<tr><td>How</td><td>Token bucket in memory of each Envoy</td><td>Each request asks a rate-limit service (gRPC) backed by Redis</td></tr>
<tr><td>Latency</td><td>~0</td><td>One extra network call (~1 ms in-AZ, more cross-AZ)</td></tr>
<tr><td>Accuracy</td><td>Effective limit = limit × number of replicas, and drifts as HPA scales</td><td>Exact across all replicas</td></tr>
<tr><td>Failure mode</td><td>None</td><td>Redis/ratelimit down: fail-open (no limits) or fail-closed (outage). Choose deliberately; usually fail-open with a local limit as backstop</td></tr>
<tr><td>Use for</td><td>Protecting the gateway and backends from bursts</td><td>Contractual tenant quotas (100 req/min on the free tier)</td></tr>
</table>
<p>So a local limit of 100 on 6 replicas is really up to 600, and it changes whenever the HPA adds a Pod. That's fine for protection and wrong for a contract. In production you use <strong>both</strong>: a generous local limit per Pod as a shield, and global limits keyed by tenant for the quotas that sales promised.</p>
<p>The tenant key must come from the <em>validated</em> token, never from a client header. In this Envoy Gateway example, follow <code>x-tenant-id</code> from the first object to the second:</p>
<pre>apiVersion: gateway.envoyproxy.io/v1alpha1
kind: SecurityPolicy
metadata: { name: jwt, namespace: edge }
spec:
  targetRefs: [{ group: gateway.networking.k8s.io, kind: Gateway, name: public }]
  jwt:
    providers:
    - name: idp
      issuer: https://auth.example.com/
      audiences: [api.example.com]
      remoteJWKS: { uri: https://auth.example.com/.well-known/jwks.json }
      claimToHeaders: [{ claim: tenant_id, header: x-tenant-id }, { claim: plan, header: x-plan }]
---
apiVersion: gateway.envoyproxy.io/v1alpha1
kind: BackendTrafficPolicy
metadata: { name: tenant-quotas, namespace: edge }
spec:
  targetRefs: [{ group: gateway.networking.k8s.io, kind: Gateway, name: public }]
  rateLimit:
    type: Global
    global:
      rules:
      - clientSelectors:
        - headers:
          - { name: x-plan, value: free }
          - { name: x-tenant-id, type: Distinct }   # one bucket per tenant
        limit: { requests: 100, unit: Minute }
      - clientSelectors:
        - headers:
          - { name: x-plan, value: pro }
          - { name: x-tenant-id, type: Distinct }
        limit: { requests: 3000, unit: Minute }</pre>
<p>The SecurityPolicy checks the JWT and copies two claims into headers. The BackendTrafficPolicy reads them, and <code>type: Distinct</code> gives each tenant a bucket of its own: 100 a minute on free, 3000 on pro.</p>
<p>When a bucket is empty, return <code>429</code> with <code>Retry-After</code>, and ideally rate-limit headers, so clients can pace themselves. And know what this doesn't solve: a tenant well inside its limit can still saturate a shared database with expensive queries. That needs per-tenant concurrency limits deeper in the stack.</p>
<p>The gateway now does everything the meeting agreed on, which means every request depends on it.</p>`,
        he: `<p>Rate limiter עובד בדרך כלל כ-token bucket: tokens נוספים בקצב קבוע, כל בקשה לוקחת אחד, ו-bucket ריק אומר "חכה". השאלה היא איפה ה-bucket נמצא. השורות שמפתיעות הן הדיוק ואופן הכשל:</p>
<table>
<tr><th></th><th>Local (לכל instance של gateway)</th><th>Global (שירות counter משותף)</th></tr>
<tr><td>איך</td><td>token bucket בזיכרון של כל Envoy</td><td>כל בקשה שואלת שירות rate-limit (ב-gRPC) שמגובה ב-Redis</td></tr>
<tr><td>Latency</td><td>~0</td><td>קריאת רשת נוספת אחת (~1 ms באותו AZ, יותר בין AZs)</td></tr>
<tr><td>דיוק</td><td>המגבלה האפקטיבית היא המגבלה כפול מספר ה-replicas, והיא זזה כש-HPA משנה גודל</td><td>מדויק על פני כל ה-replicas</td></tr>
<tr><td>אופן כשל</td><td>אין</td><td>Redis או שירות ה-ratelimit נופלים: fail-open (בלי מגבלות) או fail-closed (השבתה). תבחר במכוון. בדרך כלל fail-open עם מגבלה מקומית כגיבוי</td></tr>
<tr><td>משמש ל</td><td>הגנה על ה-gateway וה-backends מפני bursts</td><td>quotas חוזיות לכל tenant (100 בקשות בדקה ב-free tier)</td></tr>
</table>
<p>כלומר מגבלה מקומית של 100 על 6 replicas היא בעצם עד 600, והיא משתנה בכל פעם שה-HPA מוסיף Pod. להגנה זה בסדר, לחוזה זה שגוי. ב-production משתמשים ב<strong>שניהם</strong>: מגבלה מקומית נדיבה לכל Pod בתור מגן, ומגבלות גלובליות לפי tenant בשביל ה-quotas שהמכירות הבטיחו.</p>
<p>מפתח ה-tenant חייב להגיע מה-token <em>המאומת</em>, אף פעם לא מ-header של ה-client. בדוגמה הזאת של Envoy Gateway, עקוב אחרי <code>x-tenant-id</code> מהאובייקט הראשון לשני:</p>
<pre>apiVersion: gateway.envoyproxy.io/v1alpha1
kind: SecurityPolicy
metadata: { name: jwt, namespace: edge }
spec:
  targetRefs: [{ group: gateway.networking.k8s.io, kind: Gateway, name: public }]
  jwt:
    providers:
    - name: idp
      issuer: https://auth.example.com/
      audiences: [api.example.com]
      remoteJWKS: { uri: https://auth.example.com/.well-known/jwks.json }
      claimToHeaders: [{ claim: tenant_id, header: x-tenant-id }, { claim: plan, header: x-plan }]
---
apiVersion: gateway.envoyproxy.io/v1alpha1
kind: BackendTrafficPolicy
metadata: { name: tenant-quotas, namespace: edge }
spec:
  targetRefs: [{ group: gateway.networking.k8s.io, kind: Gateway, name: public }]
  rateLimit:
    type: Global
    global:
      rules:
      - clientSelectors:
        - headers:
          - { name: x-plan, value: free }
          - { name: x-tenant-id, type: Distinct }   # one bucket per tenant
        limit: { requests: 100, unit: Minute }
      - clientSelectors:
        - headers:
          - { name: x-plan, value: pro }
          - { name: x-tenant-id, type: Distinct }
        limit: { requests: 3000, unit: Minute }</pre>
<p>ה-SecurityPolicy בודק את ה-JWT ומעתיק שני claims ל-headers. ה-BackendTrafficPolicy קורא אותם, ו-<code>type: Distinct</code> נותן לכל tenant bucket משלו: 100 בדקה ב-free, ו-3000 ב-pro.</p>
<p>כשה-bucket ריק, החזר <code>429</code> עם <code>Retry-After</code>, ורצוי גם headers של rate-limit, כדי שה-clients יוכלו לווסת את עצמם. ודע מה זה לא פותר: tenant שנמצא הרבה מתחת למגבלה עדיין יכול להעמיס database משותף עם שאילתות יקרות. בשביל זה צריך מגבלות concurrency לכל tenant עמוק יותר ב-stack.</p>
<p>ה-gateway עושה עכשיו את כל מה שהוסכם בישיבה, ולכן כל בקשה תלויה בו.</p>`
      }
    },
    {
      h: { en: "Living with it: versions, latency and staying up", he: "לחיות איתו: גרסאות, latency וזמינות" },
      body: {
        en: `<p><strong>Versions.</strong> Sooner or later a v2 of the API arrives. Path versions (<code>/v1</code>, <code>/v2</code>) are the easiest to route, cache and see in logs. Header or media-type versions are cleaner but harder to debug. Either way, send each version to its own backend during the migration and emit traffic metrics per version, so you know when <code>/v1</code> is safe to remove. Announce it with the <code>Deprecation</code> and <code>Sunset</code> response headers, then do brownouts (short planned windows that return 410) before the final removal.</p>
<p><strong>Latency.</strong> Everything at the edge is added to every request. If the product promises p99 &lt; 300 ms, write the budget down:</p>
<ul>
<li>CDN and WAF: a few ms. The TLS handshake is spread over many requests by keepalive and session resumption.</li>
<li>The proxy hop: typically around a millisecond or a few for Envoy-class proxies. Managed gateways add more, often tens of ms, so measure yours.</li>
<li>JWT validation: microseconds with cached JWKS. A global rate-limit call: ~1 ms. An <code>ext_authz</code> call: one more network round trip.</li>
<li>A Lambda authorizer without caching: a cold-start risk on every request.</li>
</ul>
<p><strong>Availability.</strong> When the gateway is down, everything is down. If you run it yourself:</p>
<ul>
<li>Run at least 3 replicas spread across zones, with a PDB, and an HPA on CPU or connections that leaves headroom for losing a zone.</li>
<li>Put an NLB in front (static IPs, millions of connections), and know what cross-zone load balancing costs.</li>
<li>Drain connections for longer than the LB's deregistration delay, or every deploy produces a burst of 502s.</li>
<li>Treat config as a deploy. A bad route pushed to every gateway at once is a global outage, so validate in CI, send it to a canary gateway first, and keep the previous config one revert away.</li>
<li>Give the gateway dedicated nodes (with taints), so a noisy batch job can't starve it.</li>
</ul>
<p>The first and third points look like this in the Pod spec:</p>
<pre>topologySpreadConstraints:
- { maxSkew: 1, topologyKey: topology.kubernetes.io/zone, whenUnsatisfiable: DoNotSchedule,
    labelSelector: { matchLabels: { app: edge-envoy } } }
terminationGracePeriodSeconds: 60      # &gt; LB deregistration delay + longest request</pre>
<p><code>DoNotSchedule</code> means that a replica stays Pending rather than pile up in one zone, and 60 seconds is only right if your longest request is shorter than that.</p>
<p>One question often comes up at this point: we already have a mesh made of the same Envoy, so why two layers?</p>`,
        he: `<p><strong>גרסאות.</strong> במוקדם או במאוחר מגיעה גרסה v2 של ה-API. גרסאות ב-path (<code>/v1</code>, <code>/v2</code>) הכי קלות לניתוב, ל-cache ולצפייה בלוגים. גרסאות ב-header או ב-media type נקיות יותר, אבל קשות יותר לדיבאג. בכל מקרה, שלח כל גרסה ל-backend משלה בזמן המעבר, ופלוט metrics של תעבורה לכל גרסה, כדי שתדע מתי בטוח להסיר את <code>/v1</code>. הודע על זה עם ה-headers בשם <code>Deprecation</code> ו-<code>Sunset</code>, ואחר כך עשה brownouts (חלונות קצרים ומתוכננים שמחזירים 410) לפני ההסרה הסופית.</p>
<p><strong>Latency.</strong> כל מה שקורה ב-edge מתווסף לכל בקשה. אם המוצר מבטיח p99 מתחת ל-300 ms, כתוב את התקציב:</p>
<ul>
<li>CDN ו-WAF: כמה ms. ה-TLS handshake מתחלק על פני הרבה בקשות בזכות keepalive ו-session resumption.</li>
<li>הקפיצה דרך ה-proxy: בדרך כלל סביב מילישנייה או כמה ב-proxy כמו Envoy. gateways מנוהלים מוסיפים יותר, הרבה פעמים עשרות ms, אז מדוד אצלך.</li>
<li>אימות JWT: מיקרו-שניות עם JWKS ב-cache. קריאת rate-limit גלובלית: ~1 ms. קריאת <code>ext_authz</code>: עוד סבב רשת.</li>
<li>Lambda authorizer בלי caching: סיכון של cold start בכל בקשה.</li>
</ul>
<p><strong>זמינות.</strong> כשה-gateway נופל, הכול נופל. אם אתה מריץ אותו בעצמך:</p>
<ul>
<li>הרץ לפחות 3 replicas שמפוזרים בין zones, עם PDB, ועם HPA לפי CPU או חיבורים שמשאיר מרווח לנפילה של zone.</li>
<li>שים NLB מלפנים (IPs קבועים, מיליוני חיבורים), ודע כמה עולה cross-zone load balancing.</li>
<li>עשה drain לחיבורים יותר זמן מה-deregistration delay של ה-LB. אחרת כל deploy מייצר גל של 502.</li>
<li>התייחס ל-config כמו ל-deploy. route גרוע שנדחף לכל ה-gateways בבת אחת הוא השבתה גלובלית, אז בדוק ב-CI, שלח קודם ל-gateway קנרית, והשאר את ה-config הקודם במרחק revert אחד.</li>
<li>תן ל-gateway nodes ייעודיים (עם taints), כדי ש-batch job רועש לא ירעיב אותו.</li>
</ul>
<p>הנקודות הראשונה והשלישית נראות ככה ב-spec של ה-Pod:</p>
<pre>topologySpreadConstraints:
- { maxSkew: 1, topologyKey: topology.kubernetes.io/zone, whenUnsatisfiable: DoNotSchedule,
    labelSelector: { matchLabels: { app: edge-envoy } } }
terminationGracePeriodSeconds: 60      # &gt; LB deregistration delay + longest request</pre>
<p>המשמעות של <code>DoNotSchedule</code> היא ש-replica יישאר Pending ולא יצטופף ב-zone אחד. ו-60 שניות מתאימות רק אם הבקשה הארוכה ביותר שלך קצרה מזה.</p>
<p>בשלב הזה עולה לא פעם שאלה: כבר יש לנו mesh שבנוי מאותו Envoy, אז למה שתי שכבות?</p>`
      }
    },
    {
      h: { en: "Edge gateway vs mesh: who does what", he: "Edge gateway מול mesh: מי עושה מה" },
      body: {
        en: `<p>Because they answer different questions. Compare who is being identified in the first row:</p>
<table>
<tr><th>Concern</th><th>Edge gateway (north-south)</th><th>Mesh (east-west)</th></tr>
<tr><td>Identity</td><td>End users and API clients (JWT, OIDC, API keys)</td><td>Workloads (SPIFFE IDs via mTLS)</td></tr>
<tr><td>Rate limiting</td><td>Per tenant / key, contractual</td><td>Protective (circuit breakers, concurrency)</td></tr>
<tr><td>Routing</td><td>Public hostnames, versions, partner routes</td><td>Canary between versions of internal services</td></tr>
<tr><td>Failure impact</td><td>Total outage for external users</td><td>Partial, per service</td></tr>
</table>
<p>The edge knows customers, the mesh knows workloads. They may still run on the same software. The Istio ingress gateway can be your edge gateway, with one Envoy-based stack and the same tooling, and many platforms do that. Others keep a dedicated edge (Envoy Gateway, Kong, a managed gateway), so that it can be upgraded, scaled and secured separately from the mesh.</p>
<p>Either way, pass on the token that was validated at the edge, or exchange it for an internal one, so that services can make their own authorization decisions. The gateway proves <em>who</em>, the service decides <em>may they</em>.</p>
<p>Now go back to the whiteboard and fill in the box: tokens and quotas yes, merging and discounts no, a product chosen by its limits and price, and the name of a team that owns it at night. What to remember: keep the edge thin, count tenants globally from a validated token, and treat its config like code. For the algorithms behind the limits, read <a href="#/lesson/pr-rate-limiters">the lesson on rate limiters</a>. For the other side of the table, continue to <a href="#/lesson/istio-in-production">Istio in production</a>.</p>`,
        he: `<p>כי הן עונות על שאלות שונות. השווה בשורה הראשונה את מי מזהים:</p>
<table>
<tr><th>נושא</th><th>Edge gateway (north-south)</th><th>Mesh (east-west)</th></tr>
<tr><td>זהות</td><td>משתמשי קצה ו-clients של API (JWT, OIDC, API keys)</td><td>Workloads (SPIFFE IDs דרך mTLS)</td></tr>
<tr><td>Rate limiting</td><td>לפי tenant או key, חוזי</td><td>הגנתי (circuit breakers, concurrency)</td></tr>
<tr><td>Routing</td><td>hostnames ציבוריים, גרסאות, routes לשותפים</td><td>קנרית בין גרסאות של שירותים פנימיים</td></tr>
<tr><td>השפעה בכשל</td><td>השבתה מלאה למשתמשים חיצוניים</td><td>חלקית, לפי שירות</td></tr>
</table>
<p>ה-edge מכיר לקוחות, ה-mesh מכיר workloads. הם עדיין יכולים לרוץ על אותה תוכנה. ה-ingress gateway של Istio יכול לשמש כ-edge gateway שלך, עם stack אחד מבוסס Envoy ואותם כלים, והרבה פלטפורמות עושות את זה. אחרות מחזיקות edge ייעודי (Envoy Gateway, Kong, או gateway מנוהל), כדי שאפשר יהיה לשדרג, להגדיל ולאבטח אותו בנפרד מה-mesh.</p>
<p>בכל מקרה, העבר הלאה את ה-token שאומת ב-edge, או החלף אותו ב-token פנימי, כדי שהשירותים יקבלו החלטות authorization בעצמם. ה-gateway מוכיח <em>מי</em>, והשירות מחליט <em>האם מותר לו</em>.</p>
<p>עכשיו חזור ללוח ומלא את הריבוע: tokens ו-quotas כן, איחוד תשובות והנחות לא, מוצר שנבחר לפי המגבלות והמחיר שלו, ושם של צוות שאחראי עליו בלילה. מה לזכור: שמור על edge רזה, ספור tenants גלובלית לפי token מאומת, והתייחס ל-config שלו כמו לקוד. על האלגוריתמים שמאחורי המגבלות קרא בשיעור על <a href="#/lesson/pr-rate-limiters">rate limiters</a>. לצד השני של הטבלה, המשך אל השיעור על <a href="#/lesson/istio-in-production">Istio ב-production</a>.</p>`
      }
    }
  ],
  diagram: `client ─► CDN/WAF (DDoS, OWASP, bots) ─► NLB ─► edge gateway x3 AZs
                                              │ TLS · JWT (cached JWKS) · strip x-tenant-id · local RL
                                              │ global RL ──► ratelimit svc ──► Redis   (fail-open)
                                              ▼
                               HTTPRoutes (/v1 → orders-v1, /v2 → orders-v2)
                                              ▼
                                   mesh (mTLS, east-west) ─► services`,
  handsOn: [
    { cmd: "kubectl get gateway,httproute -A -o wide && kubectl describe httproute orders -n orders | sed -n '/Status:/,$p'", what: { en: "List Gateway API objects and read a route's status conditions (Accepted, ResolvedRefs): the first place to look when a route 'does nothing'.", he: "מציג את אובייקטי ה-Gateway API וקורא את ה-conditions של route (Accepted, ResolvedRefs). זה המקום הראשון לבדוק כש-route 'לא עושה כלום'." } },
    { cmd: "for i in $(seq 1 120); do curl -s -o /dev/null -w '%{http_code}\\n' -H \"Authorization: Bearer $TOKEN\" https://shop.api.example.com/v2/orders; done | sort | uniq -c", what: { en: "Fire 120 requests with one tenant's token and count 200 vs 429 to verify the per-tenant limit.", he: "שולח 120 בקשות עם token של tenant אחד וסופר כמה 200 וכמה 429, כדי לוודא את המגבלה לכל tenant." } },
    { cmd: "curl -s -o /dev/null -w 'dns=%{time_namelookup} tcp=%{time_connect} tls=%{time_appconnect} ttfb=%{time_starttransfer} total=%{time_total}\\n' https://shop.api.example.com/healthz", what: { en: "Break request latency into DNS, TCP, TLS and time to first byte to see what the edge costs.", he: "מפרק את ה-latency של בקשה ל-DNS, TCP, TLS וזמן עד ה-byte הראשון, כדי לראות כמה ה-edge עולה." } },
    { cmd: "aws apigateway get-usage --usage-plan-id abc123 --key-id k-789 --start-date 2026-11-01 --end-date 2026-11-17", what: { en: "On AWS API Gateway REST APIs, read daily usage of one API key against its usage plan quota.", he: "ב-REST APIs של AWS API Gateway, קורא את השימוש היומי של API key אחד מול ה-quota של ה-usage plan שלו." } }
  ],
  mnemonic: {
    en: "\"Shield, Seal, Badge, Meter, Map\": WAF shield, TLS seal, auth badge, rate-limit meter, routing map. Nothing else lives at the edge.",
    he: "\"מגן, חותם, תג, מונה, מפה\": WAF הוא המגן, TLS הוא החותם, auth הוא התג, rate limit הוא המונה, ו-routing הוא המפה. שום דבר אחר לא גר ב-edge."
  },
  pitfalls: [
    { en: "Using local rate limits for tenant quotas. With 6 gateway replicas the real limit is 6x, and it changes every time the HPA scales.", he: "להשתמש במגבלות מקומיות בשביל quotas של tenants. עם 6 replicas של gateway המגבלה האמיתית היא פי 6, והיא משתנה בכל פעם שה-HPA משנה גודל." },
    { en: "Trusting client-supplied identity headers. If x-tenant-id is not stripped and re-set from the validated token, rate limits and tenant isolation can be bypassed.", he: "לסמוך על headers של זהות שה-client שלח. אם x-tenant-id לא מוסר ונקבע מחדש מה-token המאומת, אפשר לעקוף את ה-rate limits ואת הבידוד בין tenants." },
    { en: "Pushing gateway config to all instances at once. A single bad filter or route is a global outage; treat gateway config like code with canaries.", he: "לדחוף config של gateway לכל ה-instances בבת אחת. filter או route גרוע אחד הוא השבתה גלובלית. תתייחס ל-config של ה-gateway כמו לקוד, עם קנריות." },
    { en: "Letting business logic accumulate in the gateway (mapping templates, scripts, aggregation). It becomes a shared monolith on every team's critical path.", he: "לתת ל-business logic להצטבר ב-gateway (mapping templates, סקריפטים, איחוד תשובות). הוא הופך ל-monolith משותף שיושב על ה-critical path של כל צוות." }
  ],
  interview: [
    {
      q: { en: "Design rate limiting for a multi-tenant public API with free and paid tiers.", he: "תתכנן rate limiting ל-API ציבורי multi-tenant עם tier חינמי ו-tiers בתשלום." },
      a: {
        en: "Identity first: tenant and plan come from the validated JWT (or API key lookup), with client-supplied headers stripped. Two layers: a local token bucket per gateway Pod as a burst shield, and a global limiter (rate-limit service + Redis) keyed by tenant and plan for contractual quotas, possibly per route class (cheap reads vs expensive writes). Decide failure mode: fail-open with the local limit as backstop is the usual choice. Respond 429 with Retry-After and rate-limit headers, expose usage to customers, alert on tenants persistently at limit (sales signal) and on Redis latency. Mention that edge limits don't stop expensive queries, so add per-tenant concurrency limits or fair queuing in backends.",
        he: "זהות קודם: ה-tenant וה-plan מגיעים מה-JWT המאומת (או מחיפוש של ה-API key), ו-headers שה-client שלח מוסרים. שתי שכבות: token bucket מקומי בכל Pod של gateway כמגן מפני bursts, ו-limiter גלובלי (שירות rate-limit עם Redis) לפי tenant ו-plan בשביל quotas חוזיות, אולי גם לפי סוג route (קריאות זולות מול כתיבות יקרות). מחליטים על אופן הכשל: בדרך כלל fail-open עם המגבלה המקומית כגיבוי. מחזירים 429 עם Retry-After ו-headers של rate-limit, חושפים ללקוחות את השימוש, ומתריעים על tenants שתקועים במגבלה (סימן למכירות) ועל latency של Redis. כדאי להזכיר שמגבלות ב-edge לא עוצרות שאילתות יקרות, ולכן מוסיפים מגבלות concurrency לכל tenant או fair queuing ב-backends."
      }
    },
    {
      q: { en: "AWS API Gateway, ALB, or a self-run Envoy-based gateway for a Kubernetes platform serving 50k RPS?", he: "AWS API Gateway, ALB, או gateway מבוסס Envoy שאתה מריץ, לפלטפורמת Kubernetes שמשרתת 50k RPS?" },
      a: {
        en: "At 50k RPS sustained, per-request pricing on API Gateway is large (about 130 billion requests a month), and the default 10k RPS account throttle would need raising. ALB is fine for routing, OIDC and basic JWT verification, but has no per-tenant rate limiting. A Gateway API implementation (Envoy Gateway, Istio ingress, Kong) behind an NLB gives JWT, global and local limits, canaries and low cost, at the price of owning HA, upgrades and capacity. I'd pick the self-run gateway with WAF/DDoS at a CDN or in front, dedicated nodes, at least 3 replicas across zones, and config rolled out through canaries. For a small Lambda-backed partner API, API Gateway REST with usage plans would be the better answer.",
        he: "ב-50k RPS קבועים, התמחור לבקשה ב-API Gateway גדול (בערך 130 מיליארד בקשות בחודש), וצריך להעלות את ה-throttle ברירת המחדל של 10k RPS ל-account. ALB טוב לניתוב, ל-OIDC ולאימות JWT בסיסי, אבל אין לו rate limiting לכל tenant. מימוש של Gateway API (Envoy Gateway, Istio ingress, Kong) מאחורי NLB נותן JWT, מגבלות גלובליות ומקומיות, קנריות ועלות נמוכה, במחיר של אחריות על HA, שדרוגים וקיבולת. הייתי בוחר ב-gateway שאני מריץ בעצמי, עם WAF והגנת DDoS ב-CDN או מלפנים, nodes ייעודיים, לפחות 3 replicas בין zones, ו-config שמתגלגל דרך קנריות. ל-API קטן לשותפים מעל Lambda, API Gateway מסוג REST עם usage plans היה התשובה הטובה יותר."
      }
    }
  ],
  quiz: [
    {
      q: { en: "You set a local rate limit of 100 req/s on an Envoy gateway with 5 replicas. What limit do clients actually see?", he: "הגדרת rate limit מקומי של 100 בקשות לשנייה על gateway של Envoy עם 5 replicas. איזו מגבלה ה-clients רואים בפועל?" },
      options: [
        { en: "100 req/s", he: "100 בקשות לשנייה" },
        { en: "Up to ~500 req/s, depending on how the LB spreads them", he: "עד ~500 בקשות לשנייה, תלוי איך ה-LB מפזר אותן" },
        { en: "20 req/s", he: "20 בקשות לשנייה" },
        { en: "Unlimited", he: "בלי הגבלה" }
      ],
      answer: 1,
      explain: { en: "Each replica has its own bucket. Use a global limiter for exact per-tenant quotas.", he: "לכל replica יש bucket משלו. בשביל quotas מדויקות לכל tenant משתמשים ב-limiter גלובלי." }
    },
    {
      q: { en: "Which AWS option has a native JWT authorizer but does not support AWS WAF directly?", he: "לאיזו אפשרות של AWS יש JWT authorizer מובנה, אבל היא לא תומכת ישירות ב-AWS WAF?" },
      options: [
        { en: "API Gateway REST API", he: "API Gateway REST API" },
        { en: "API Gateway HTTP API", he: "API Gateway HTTP API" },
        { en: "Application Load Balancer", he: "Application Load Balancer" },
        { en: "CloudFront", he: "CloudFront" }
      ],
      answer: 1,
      explain: { en: "HTTP APIs are cheaper and have native JWT authorizers, but no WAF, caching or usage plans; put CloudFront + WAF in front if you need WAF.", he: "HTTP APIs זולים יותר ויש להם JWT authorizers מובנים, אבל אין להם WAF, caching או usage plans. אם צריך WAF, שמים CloudFront ו-WAF מלפנים." }
    },
    {
      q: { en: "The global rate-limit Redis cluster goes down. What is usually the right gateway behaviour?", he: "ה-Redis של ה-rate limit הגלובלי נופל. מה בדרך כלל ההתנהגות הנכונה של ה-gateway?" },
      options: [
        { en: "Fail closed: reject all requests with 429", he: "Fail closed: לדחות את כל הבקשות עם 429" },
        { en: "Fail open, with a local per-Pod limit still protecting backends", he: "Fail open, כשמגבלה מקומית לכל Pod עדיין מגינה על ה-backends" },
        { en: "Restart the gateway Pods", he: "לעשות restart ל-Pods של ה-gateway" },
        { en: "Switch DNS to a static maintenance page", he: "להעביר את ה-DNS לדף תחזוקה סטטי" }
      ],
      answer: 1,
      explain: { en: "Failing closed turns a limiter outage into a full outage. Fail open keeps serving; the local limit caps the damage until Redis returns. Some security-critical limits (login attempts) may justify fail-closed.", he: "Fail closed הופך תקלה ב-limiter להשבתה מלאה. Fail open ממשיך לשרת, והמגבלה המקומית מגבילה את הנזק עד ש-Redis חוזר. מגבלות קריטיות לאבטחה (כמו ניסיונות login) יכולות להצדיק fail closed." }
    },
    {
      q: { en: "In Gateway API, who typically owns the Gateway resource vs the HTTPRoute?", he: "ב-Gateway API, מי בדרך כלל אחראי על ה-Gateway ומי על ה-HTTPRoute?" },
      options: [
        { en: "Both are owned by app teams", he: "שניהם בבעלות צוותי האפליקציה" },
        { en: "Platform team owns Gateway (listeners, TLS); app teams own HTTPRoutes attached via allowedRoutes", he: "צוות הפלטפורמה אחראי על ה-Gateway (listeners, TLS), וצוותי האפליקציה על HTTPRoutes שמתחברים דרך allowedRoutes" },
        { en: "The cloud provider owns both", he: "ספק הענן אחראי על שניהם" },
        { en: "App teams own Gateway; platform owns HTTPRoutes", he: "צוותי האפליקציה אחראים על ה-Gateway, והפלטפורמה על HTTPRoutes" }
      ],
      answer: 1,
      explain: { en: "The role-oriented split is a core design goal of Gateway API: infrastructure (GatewayClass), cluster operators (Gateway), application developers (Routes).", he: "חלוקת התפקידים היא מטרה מרכזית בתכנון של Gateway API: תשתית (GatewayClass), מפעילי cluster (Gateway) ומפתחי אפליקציות (Routes)." }
    }
  ],
  related: ["arch-api-gateway", "pr-rate-limiters", "istio-in-production", "k8s-ingress-certs-dns", "net-http-tls", "staff-service-mesh", "api-gateways-compare"]
});

/* ------------------------------------------------------------------ */
INFRA.scenarios.push({
  id: "istio-503-after-mtls",
  icon: "🔐",
  title: { en: "503s and connection resets after enabling STRICT mTLS", he: "שגיאות 503 ו-connection reset אחרי הפעלת STRICT mTLS" },
  start: "s1",
  steps: {
    s1: {
      text: {
        en: "14:09. PagerDuty: checkout error rate 18% (SLO burn 14x). Customers see 'payment failed'. The checkout service calls billing-legacy, an old Java service in namespace legacy with no sidecar, which calls payments in the mesh. The deploy feed shows one change in the last hour.",
        he: "14:09. PagerDuty: אחוז השגיאות של checkout עומד על 18% (שריפת SLO פי 14). לקוחות רואים 'התשלום נכשל'. השירות checkout קורא ל-billing-legacy, שירות Java ישן ב-namespace בשם legacy בלי sidecar, והוא קורא ל-payments שנמצא ב-mesh. ב-feed של ה-deploys יש שינוי אחד בשעה האחרונה."
      },
      data: `ALERT checkout_error_ratio{env="prod"} = 0.18 (threshold 0.02)  firing since 14:06
deploy feed:
  14:02  argocd  app=payments-mesh-policy  sync OK  rev 9f3c2a1  "security: enforce STRICT mTLS in payments (PR #4821)"
$ kubectl get pods -n legacy -l app=billing-legacy
NAME                              READY   STATUS    RESTARTS   AGE
billing-legacy-6b8d9c7f5-2xkq4    0/1     Running   0          41d
billing-legacy-6b8d9c7f5-7hm2p    0/1     Running   0          41d
billing-legacy-6b8d9c7f5-r9tzc    1/1     Running   0          41d`,
      choices: [
        { label: { en: "Correlate first: look at billing-legacy's logs and the payments proxy logs around 14:02", he: "קודם מצליבים: מסתכלים בלוגים של billing-legacy ובלוגים של ה-proxy של payments סביב 14:02" }, next: "s2", score: 10, feedback: { en: "Good. A change at 14:02 and errors from 14:06 is a strong lead; two minutes of evidence beats a random restart.", he: "טוב. שינוי ב-14:02 ושגיאות מ-14:06 זה כיוון חזק. שתי דקות של ראיות עדיפות על restart אקראי." } },
        { label: { en: "Restart billing-legacy, two of its Pods are not ready", he: "לעשות restart ל-billing-legacy, שניים מה-Pods שלו לא ready" }, next: "s2", score: 2, feedback: { en: "The new Pods go not-ready again within a minute. Not-ready is a symptom; you still don't know why.", he: "ה-Pods החדשים חוזרים להיות not-ready תוך דקה. not-ready זה סימפטום, ועדיין אתה לא יודע למה." } },
        { label: { en: "Scale billing-legacy from 3 to 10 replicas", he: "להגדיל את billing-legacy מ-3 ל-10 replicas" }, next: "s2", score: 0, feedback: { en: "More replicas means more callers retrying against payments, and the new Pods fail the same way. You added load, not capacity.", he: "יותר replicas זה יותר קוראים שעושים retry מול payments, וה-Pods החדשים נכשלים באותה צורה. הוספת עומס, לא קיבולת." } }
      ]
    },
    s2: {
      text: {
        en: "billing-legacy logs are full of connection resets to payments, and its HTTP thread pool is exhausted. On the payments side, the istio-proxy shows something specific.",
        he: "הלוגים של billing-legacy מלאים ב-connection reset מול payments, וה-thread pool של ה-HTTP שלו מוצה. בצד של payments, ה-istio-proxy מראה משהו ספציפי."
      },
      data: `$ kubectl logs -n legacy billing-legacy-6b8d9c7f5-2xkq4 --since=10m | tail -4
14:06:11 WARN  PaymentsClient  POST http://payments.payments:8080/charge attempt 1/4 failed: java.net.SocketException: Connection reset
14:06:11 WARN  PaymentsClient  POST http://payments.payments:8080/charge attempt 2/4 failed: java.net.SocketException: Connection reset
14:06:12 ERROR HttpServer      Thread pool exhausted (200/200 busy), rejecting /readyz
14:06:12 ERROR PaymentsClient  charge failed after 4 attempts

$ kubectl logs -n payments deploy/payments -c istio-proxy --since=10m | grep -c filter_chain_not_found
4127
$ kubectl logs -n payments deploy/payments -c istio-proxy --since=10m | grep filter_chain_not_found | tail -1
[2026-11-17T14:06:12.481Z] "- - -" 0 NR filter_chain_not_found - "-" 0 0 0 - "-" "-" "-" "-" "-" - - 10.42.9.31:8080 10.42.5.17:51234 - -

$ kubectl logs -n checkout deploy/checkout -c istio-proxy --since=5m | grep billing-legacy | tail -1
[2026-11-17T14:08:40.020Z] "POST /v1/bill HTTP/1.1" 503 UH no_healthy_upstream - "-" 0 19 0 - "-" "okhttp/4.12" "a71e..." "billing-legacy.legacy:8080" "-" outbound|8080||billing-legacy.legacy.svc.cluster.local - 10.42.1.8:40110 - -`,
      choices: [
        { label: { en: "Confirm the mTLS mismatch: check which PeerAuthentication applies to payments and whether billing-legacy has a proxy", he: "לאמת את אי-ההתאמה ב-mTLS: לבדוק איזה PeerAuthentication חל על payments והאם ל-billing-legacy יש proxy" }, next: "s3", score: 10, feedback: { en: "Right. NR filter_chain_not_found on the inbound side is the signature of plaintext hitting a STRICT port; confirming it takes 30 seconds.", he: "נכון. NR filter_chain_not_found בצד ה-inbound הוא החתימה של plaintext שפוגע בפורט STRICT. לאמת את זה לוקח 30 שניות." } },
        { label: { en: "Delete the AuthorizationPolicies in the payments namespace", he: "למחוק את ה-AuthorizationPolicies ב-namespace של payments" }, next: "s3", score: 0, feedback: { en: "Wrong layer. An authorization deny returns 403 RBAC: access denied, not a reset with NR. You just removed real protection during an incident.", he: "שכבה לא נכונה. חסימה של authorization מחזירה 403 עם RBAC: access denied, לא reset עם NR. הרגע הסרת הגנה אמיתית באמצע תקלה." } },
        { label: { en: "Add a DestinationRule with tls.mode ISTIO_MUTUAL for payments in the legacy namespace", he: "להוסיף DestinationRule עם tls.mode ISTIO_MUTUAL ל-payments ב-namespace בשם legacy" }, next: "s3", score: 0, feedback: { en: "A DestinationRule configures a client-side Envoy. billing-legacy has no Envoy, so nothing will originate mTLS. No effect.", he: "DestinationRule מגדיר Envoy בצד ה-client. ל-billing-legacy אין Envoy, אז אף אחד לא ייזום mTLS. אין שום השפעה." } }
      ]
    },
    s3: {
      text: {
        en: "Confirmed: payments is STRICT since 14:02, billing-legacy has no sidecar and sends plaintext. The cascade: plaintext calls are reset, billing-legacy retries 4 times, its threads block, it fails readiness, and checkout's proxy sees no healthy upstream. How do you mitigate?",
        he: "מאומת: payments במצב STRICT מאז 14:02, ל-billing-legacy אין sidecar והוא שולח plaintext. המפל: קריאות plaintext מקבלות reset, billing-legacy עושה retry ארבע פעמים, ה-threads שלו נחסמים, הוא נכשל ב-readiness, וה-proxy של checkout רואה שאין upstream בריא. איך אתה ממתן?"
      },
      data: `$ istioctl x describe pod payments-5c7d8b9f4-kq2lm -n payments | grep -A2 -i mtls
Effective PeerAuthentication:
   Workload mTLS mode: STRICT
Applied PeerAuthentication: default.payments

$ kubectl get pod -n legacy billing-legacy-6b8d9c7f5-2xkq4 -o jsonpath='{.spec.containers[*].name}'
billing-legacy
$ kubectl get ns legacy --show-labels
NAME     STATUS   AGE    LABELS
legacy   Active   3y     kubernetes.io/metadata.name=legacy

$ argocd app get payments-mesh-policy -o json | jq '.spec.syncPolicy'
{ "automated": { "prune": true, "selfHeal": true } }`,
      choices: [
        { label: { en: "git revert PR #4821 (back to PERMISSIVE), merge with the incident fast-path, argocd app sync", he: "לעשות git revert ל-PR #4821 (חזרה ל-PERMISSIVE), merge במסלול המהיר של תקלות, ו-argocd app sync" }, next: "s4", score: 10, feedback: { en: "Fastest safe rollback, through the same path that caused it, and Argo CD won't fight you. Errors from payments stop within a minute of the sync.", he: "ה-rollback הבטוח הכי מהיר, דרך אותו מסלול שגרם לתקלה, ו-Argo CD לא יילחם בך. השגיאות מ-payments נעצרות תוך דקה מה-sync." } },
        { label: { en: "Add a PeerAuthentication exception: portLevelMtls PERMISSIVE on payments port 8080, via a PR", he: "להוסיף חריג ב-PeerAuthentication: portLevelMtls במצב PERMISSIVE על פורט 8080 של payments, דרך PR" }, next: "s4", score: 6, feedback: { en: "It works, but under pressure you wrote new policy instead of reverting a known change. Port 8080 is the main API port, so the 'exception' is effectively the revert with more risk of a typo.", he: "זה עובד, אבל תחת לחץ כתבת policy חדש במקום לעשות revert לשינוי מוכר. פורט 8080 הוא פורט ה-API הראשי, אז ה'חריג' הוא בפועל revert עם יותר סיכון לטעות הקלדה." } },
        { label: { en: "kubectl edit peerauthentication default -n payments and set PERMISSIVE", he: "להריץ kubectl edit peerauthentication default -n payments ולשנות ל-PERMISSIVE" }, next: "lose", score: 0, feedback: { en: "selfHeal is on: Argo CD restores STRICT within seconds. The team spends 25 minutes thinking the fix 'didn't work' and chasing other theories while the outage continues.", he: "ה-selfHeal דולק: Argo CD מחזיר את STRICT תוך שניות. הצוות מבזבז 25 דקות במחשבה שהתיקון 'לא עבד' ורודף אחרי תיאוריות אחרות, וההשבתה נמשכת." } }
      ]
    },
    s4: {
      text: {
        en: "14:17. payments now accepts plaintext again and filter_chain_not_found stopped. But billing-legacy is still struggling: 2 of 3 Pods not ready, and a backlog of 9,000 queued billing retries is hammering payments as it recovers. checkout errors are down to 6%.",
        he: "14:17. payments מקבל שוב plaintext ו-filter_chain_not_found נעצר. אבל billing-legacy עדיין מתקשה: 2 מתוך 3 Pods לא ready, ו-backlog של 9,000 retries של billing בתור מפציץ את payments בזמן שהוא מתאושש. השגיאות של checkout ירדו ל-6%."
      },
      data: `$ kubectl top pods -n payments
NAME                         CPU(cores)   MEMORY(bytes)
payments-5c7d8b9f4-kq2lm     1870m        612Mi
payments-5c7d8b9f4-p8w2d     1910m        598Mi
$ kubectl logs -n checkout deploy/checkout -c istio-proxy --since=1m | awk '{print $5,$6}' | sort | uniq -c
   812 200 -
    54 503 UH
$ curl -s billing-legacy.legacy:9090/metrics | grep retry_queue_depth
retry_queue_depth 9024`,
      choices: [
        { label: { en: "Throttle the retry backlog (pause the retry consumer or lower its rate), then rolling-restart billing-legacy and drain the queue slowly while watching payments", he: "לווסת את ה-backlog של ה-retries (לעצור את ה-consumer של ה-retries או להוריד את הקצב שלו), אחר כך rolling restart ל-billing-legacy, ולרוקן את התור לאט תוך מעקב אחרי payments" }, next: "s5", score: 10, feedback: { en: "You removed the thundering herd before restoring capacity. payments CPU drops, billing-legacy goes ready, checkout errors return to baseline at 14:31.", he: "הסרת את ה-thundering herd לפני שהחזרת קיבולת. ה-CPU של payments יורד, billing-legacy חוזר להיות ready, והשגיאות של checkout חוזרות ל-baseline ב-14:31." } },
        { label: { en: "Scale payments to 8 replicas and let the backlog flush at full speed", he: "להגדיל את payments ל-8 replicas ולתת ל-backlog להתרוקן במהירות מלאה" }, next: "s5", score: 5, feedback: { en: "It eventually works, but new payments Pods take 90 s to warm up and the downstream card processor starts returning 429s at the burst. Recovery takes until 14:44.", he: "בסוף זה עובד, אבל ל-Pods חדשים של payments לוקח 90 שניות להתחמם, וספק הכרטיסים שמאחור מתחיל להחזיר 429 בגלל ה-burst. ההתאוששות נמשכת עד 14:44." } },
        { label: { en: "Errors are dropping. Re-apply STRICT now so the security work isn't lost", he: "השגיאות יורדות. להחיל שוב STRICT עכשיו, כדי שעבודת האבטחה לא תלך לאיבוד" }, next: "lose", score: 0, feedback: { en: "Nothing changed for billing-legacy: it still has no sidecar. The outage restarts, now with a full retry queue behind it.", he: "שום דבר לא השתנה אצל billing-legacy: עדיין אין לו sidecar. ההשבתה מתחילה מחדש, והפעם עם תור retries מלא מאחוריה." } }
      ]
    },
    s5: {
      text: {
        en: "Service restored. In the postmortem, what is the main corrective action?",
        he: "השירות חזר. ב-postmortem, מה פעולת התיקון המרכזית?"
      },
      data: `timeline: 14:02 STRICT synced · 14:06 first resets · 14:09 page · 14:15 revert synced · 14:31 recovered
impact: 25 min, checkout error rate peak 18%
plaintext callers to payments in the 7 days before the change (connection_security_policy="none"):
  source_workload=unknown  source_namespace=legacy   ~140 rps
  source_workload=unknown  source_namespace=batch    ~0.2 rps (nightly)`,
      choices: [
        { label: { en: "Make STRICT data-driven: a pre-merge check that queries plaintext callers per namespace and blocks STRICT while any exist; onboard billing-legacy and the batch job into the mesh; cap client retries with backoff", he: "להפוך את STRICT למבוסס נתונים: בדיקה לפני merge ששואלת על קוראים ב-plaintext לכל namespace וחוסמת STRICT כל עוד יש כאלה; לצרף את billing-legacy ואת ה-batch job ל-mesh; להגביל retries של clients ולהוסיף backoff" }, next: "win", score: 10, feedback: { en: "The data was there for a week before the change. Gating on it, fixing the callers, and bounding retries addresses the trigger and the cascade.", he: "הנתונים היו שם שבוע לפני השינוי. gate על בסיס הנתונים, תיקון הקוראים והגבלת ה-retries מטפלים גם בטריגר וגם במפל." } },
        { label: { en: "Ban STRICT mTLS: PERMISSIVE everywhere, permanently", he: "לאסור STRICT mTLS: PERMISSIVE בכל מקום, לתמיד" }, next: "win", score: 2, feedback: { en: "It prevents this exact outage and gives up the security goal: any Pod without a proxy can call payments in plaintext with no identity. The real gap was the missing pre-check.", he: "זה מונע את ההשבתה הספציפית הזאת, אבל מוותר על מטרת האבטחה: כל Pod בלי proxy יכול לקרוא ל-payments ב-plaintext בלי זהות. הפער האמיתי היה הבדיקה המקדימה שחסרה." } },
        { label: { en: "Require two approvers on every Istio policy PR", he: "לדרוש שני מאשרים על כל PR של policy ב-Istio" }, next: "win", score: 4, feedback: { en: "More reviewers would not have seen the plaintext callers either. Review helps; evidence in the PR helps more.", he: "גם עוד מאשרים לא היו רואים את הקוראים ב-plaintext. review עוזר, ראיות בתוך ה-PR עוזרות יותר." } }
      ]
    },
    win: {
      text: {
        en: "Resolved. Root cause: STRICT mTLS enforced on payments while a non-mesh caller still sent plaintext; inbound Envoy reset those connections (NR filter_chain_not_found), client retries exhausted billing-legacy's threads, and checkout saw 503 UH. Fix: revert through GitOps, drain the retry backlog gently, then migrate with data: measure connection_security_policy=\"none\", onboard callers, and only then go STRICT.",
        he: "נפתר. שורש הבעיה: STRICT mTLS נאכף על payments בזמן שקורא מחוץ ל-mesh עדיין שלח plaintext. ה-Envoy בצד ה-inbound עשה reset לחיבורים האלה (NR filter_chain_not_found), ה-retries של ה-client מיצו את ה-threads של billing-legacy, ו-checkout ראה 503 UH. התיקון: revert דרך GitOps, ריקון עדין של ה-backlog של ה-retries, ואז מעבר מבוסס נתונים: למדוד connection_security_policy=\"none\", לצרף את הקוראים, ורק אז לעבור ל-STRICT."
      },
      end: "win"
    },
    lose: {
      text: {
        en: "The outage dragged on. Either the fix was silently undone by Argo CD self-heal, or STRICT was re-applied before the plaintext caller was fixed. Lesson: in a GitOps cluster, mitigate through Git; and never re-enable a policy until the data shows no caller will break.",
        he: "ההשבתה נמשכה. או שה-self-heal של Argo CD ביטל את התיקון בשקט, או ש-STRICT הוחל שוב לפני שהקורא ב-plaintext תוקן. הלקח: ב-cluster עם GitOps, ממתנים דרך Git. ולעולם לא מחזירים policy עד שהנתונים מראים ששום קורא לא יישבר."
      },
      end: "lose"
    }
  },
  lessons: ["istio-in-production"]
});

/* ------------------------------------------------------------------ */
INFRA.glossary.push({ term: "Version skew policy", track: "kubernetes", def: { en: "Kubernetes rules for which component versions may run together: kubelet up to 3 minors older than kube-apiserver and never newer, so the control plane always upgrades first, one minor at a time.", he: "החוקים של Kubernetes לגבי אילו גרסאות של רכיבים יכולות לרוץ יחד: kubelet עד 3 minors ישן יותר מה-kube-apiserver ואף פעם לא חדש יותר. לכן ה-control plane תמיד משודרג ראשון, minor אחד בכל פעם." }, lesson: "k8s-fleet-upgrades" });
INFRA.glossary.push({ term: "ztunnel", track: "kubernetes", def: { en: "Istio ambient mode's per-node L4 proxy (a DaemonSet) that provides mTLS over HBONE, L4 authorization and telemetry for every Pod on the node, without sidecars.", he: "ה-proxy של L4 ברמת ה-node ב-ambient mode של Istio (DaemonSet). הוא נותן mTLS מעל HBONE, authorization של L4 וטלמטריה לכל Pod ב-node, בלי sidecars." }, lesson: "istio-in-production" });
INFRA.glossary.push({ term: "Waypoint proxy", track: "kubernetes", def: { en: "An Envoy deployment per namespace or service in Istio ambient mode that adds L7 features (HTTP routing, retries, L7 authorization) only where you need them.", he: "Deployment של Envoy לכל namespace או service ב-ambient mode של Istio, שמוסיף יכולות L7 (ניתוב HTTP, retries, authorization של L7) רק איפה שצריך." }, lesson: "istio-in-production" });
INFRA.glossary.push({ term: "Envoy response flags", track: "kubernetes", def: { en: "Short codes in Envoy access logs that explain why a request failed: UH no healthy upstream, UF connection failure, UO circuit-breaker overflow, NR no route, URX retries exhausted.", he: "קודים קצרים ב-access logs של Envoy שמסבירים למה בקשה נכשלה: UH אין upstream בריא, UF כשל חיבור, UO חריגה מה-circuit breaker, NR אין route, URX נגמרו ה-retries." }, lesson: "istio-in-production" });
INFRA.glossary.push({ term: "Global rate limiting", track: "networking", def: { en: "Rate limiting where all gateway replicas share counters in a central service (usually backed by Redis), giving exact per-tenant quotas at the cost of one extra call per request.", he: "rate limiting שבו כל ה-replicas של ה-gateway חולקים counters בשירות מרכזי (בדרך כלל מגובה ב-Redis). זה נותן quotas מדויקות לכל tenant, במחיר של קריאה נוספת לכל בקשה." }, lesson: "api-gateway-production" });
INFRA.glossary.push({ term: "PeerAuthentication", track: "kubernetes", def: { en: "Istio resource that sets which connections a workload accepts: PERMISSIVE (mTLS and plaintext) or STRICT (mTLS only), per mesh, namespace, workload or port.", he: "resource של Istio שקובע אילו חיבורים workload מקבל: PERMISSIVE (גם mTLS וגם plaintext) או STRICT (רק mTLS), ברמת ה-mesh, ה-namespace, ה-workload או הפורט." }, lesson: "istio-in-production" });
INFRA.glossary.push({ term: "Revision tag", track: "kubernetes", def: { en: "A stable Istio alias (like prod-stable) that points at one installed istiod revision; namespaces reference the tag, so a canary control-plane upgrade or rollback is moving the tag plus restarting Pods.", he: "alias יציב ב-Istio (למשל prod-stable) שמצביע על revision מותקן אחד של istiod. ה-namespaces מפנים ל-tag, ולכן שדרוג קנרית של ה-control plane או rollback הם הזזת ה-tag ועוד restart ל-Pods." }, lesson: "istio-in-production" });
INFRA.glossary.push({ term: "Upgrade wave", track: "kubernetes", def: { en: "A cohort of clusters upgraded together (dev, canary prod cluster, then region by region), selected by a cluster label and separated by soak time and automated gates.", he: "קבוצה של clusters שמשודרגים יחד (dev, cluster קנרית ב-prod, ואז region אחרי region), שנבחרת לפי label של cluster ומופרדת בזמן soak וב-gates אוטומטיים." }, lesson: "k8s-fleet-upgrades" });
