/* Nodes and capacity: node pools, cluster rightsizing, quota vs capacity vs billing. Each lesson's animated diagram sits next to it.
   Checked against the AKS, EKS, GKE, Karpenter and Kubernetes docs, December 2026. */
window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };
INFRA.visuals = INFRA.visuals || {};
(function () {
const b = (en, he) => ({ en, he });
const pre = (s) => "<pre>" + s.trim().replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;") + "</pre>";
const sec = (hEn, hHe, en, he) => ({ h: b(hEn, hHe), body: b(en, he) });
const G = (term, track, lesson, en, he, aliases) => INFRA.glossary.push({ term, track, lesson, def: b(en, he), ...(aliases ? { aliases } : {}) });
const V = (id, ...list) => { INFRA.visuals[id] = (INFRA.visuals[id] || []).concat(list); };

// ------------------------------------------------------------------ 1. node pools
const POOL_STEER = pre(`
# The pool: label it AND taint it
az aks nodepool add -g rg-prod --cluster-name prod -n gpu \\
  --node-vm-size Standard_NC24ads_A100_v4 --node-count 0 \\
  --enable-cluster-autoscaler --min-count 0 --max-count 4 \\
  --labels workload=gpu --node-taints workload=gpu:NoSchedule

# The Pod: needs both halves
spec:
  nodeSelector: { workload: gpu }          # attract: only these nodes
  tolerations:                             # permission to enter
  - { key: workload, operator: Equal, value: gpu, effect: NoSchedule }
`);
const POOL_MOVE = pre(`
# 1. add the new pool, then 2. stop new Pods on the old one
kubectl cordon -l agentpool=old
# 3. move the Pods, one node at a time, respecting PodDisruptionBudgets
for n in $(kubectl get nodes -l agentpool=old -o name); do
  kubectl drain "$n" --ignore-daemonsets --delete-emptydir-data --timeout=15m || break
done
# 4. only DaemonSet Pods left? delete the old pool
az aks nodepool delete -g rg-prod --cluster-name prod -n old
`);
INFRA.lessons.push({
  id: "k8s-node-pools", track: "kubernetes", order: 19, icon: "🧺", level: 2, minutes: 14,
  title: b("Node vs Node Pool: Groups of Machines, and When to Split Them", "Node מול Node Pool: קבוצות של מכונות, ומתי לפצל אותן"),
  tldr: b("A node is one machine. A node pool is a template plus a count: all its nodes share a machine type, labels, taints and a scaling range. Kubernetes itself only knows nodes; pools belong to the cloud provider or to Karpenter. Add a pool when workloads need different machines or isolation, not one per team.",
          "node הוא מכונה אחת. node pool הוא תבנית ועוד כמות: לכל ה-nodes שבו יש אותו סוג מכונה, אותם labels, אותם taints ואותו טווח scaling. Kubernetes עצמו מכיר רק nodes, וה-pools שייכים לספק הענן או ל-Karpenter. מוסיפים pool כש-workloads צריכים מכונות שונות או בידוד, ולא pool לכל צוות."),
  intro: b(`<p>You joined a team with a cluster of eleven node pools. There's one for each team, one called <code>gpu</code> that is full of small web Pods, and one that nobody dares to delete. Your first task sounds simple: add a pool for the new machine learning service.</p>
<p>Before adding the twelfth, it helps to know what a pool really is, and what it isn't. By the end you'll be able to tell when a workload deserves its own pool, send the right Pods to it and keep the others out, and retire an old pool without downtime.</p>`,
    `<p>הצטרפת לצוות עם cluster שיש בו אחד-עשר node pools. יש אחד לכל צוות, אחד בשם <code>gpu</code> שמלא ב-Pods קטנים של web, ואחד שאף אחד לא מעז למחוק. המשימה הראשונה שלך נשמעת פשוטה: להוסיף pool בשביל שירות ה-machine learning החדש.</p>
<p>לפני שמוסיפים את השנים-עשר, כדאי להבין מה זה pool באמת, ומה הוא לא. בסוף תוכל לדעת מתי ל-workload מגיע pool משלו, לשלוח אליו את ה-Pods הנכונים ולהשאיר אחרים בחוץ, ולהיפרד מ-pool ישן בלי השבתה.</p>`),
  analogy: b("A delivery company owns bikes, vans and refrigerated trucks. One vehicle is a node. The van fleet is a pool: same model, same licence, and you order \"three more vans\" without describing a van again. The dispatcher (the scheduler) assigns parcels to vehicles, and a sign on the refrigerated trucks says \"frozen food only\" (a taint).",
             "לחברת משלוחים יש אופנועים, מסחריות ומשאיות קירור. רכב אחד הוא node. צי המסחריות הוא pool: אותו דגם, אותו רישיון, ואתה מזמין \"עוד שלוש מסחריות\" בלי לתאר שוב מהי מסחרית. הסדרן (ה-scheduler) משבץ חבילות לרכבים, ועל משאיות הקירור יש שלט \"רק מזון קפוא\" (זה taint)."),
  sections: [
    sec("Five words that get mixed up", "חמש מילים שמתבלבלים ביניהן",
      `<p>A <strong>node</strong> is one machine. A <strong>node pool</strong> is a recipe for machines, plus a number that says how many to make. Kubernetes itself knows only the first:</p>
<table><tr><th>Word</th><th>What it is</th><th>Who knows about it</th></tr><tr><td><strong>Cluster</strong></td><td>One control plane and all its nodes</td><td>Everyone</td></tr><tr><td><strong>Node</strong></td><td>One machine running a kubelet</td><td>Kubernetes: <code>kubectl get nodes</code></td></tr><tr><td><strong>Node pool / node group</strong></td><td>A template and a count of identical nodes</td><td>The cloud provider. Kubernetes sees only a label on each node</td></tr><tr><td><strong>Scale set</strong></td><td>The cloud object that creates the VMs: VMSS in Azure, ASG in AWS, MIG in GCP</td><td>The cloud provider</td></tr><tr><td><strong>Karpenter NodePool</strong></td><td>Rules, not a template: "any of these machine types, up to this limit". Its nodes can all be different</td><td>Karpenter: <code>kubectl get nodepools</code></td></tr></table>
<p>The last row is the usual source of confusion. A classic pool answers <em>"how many of this machine?"</em>. A Karpenter NodePool answers <em>"which machines am I allowed to buy?"</em>.</p>
<p>So a pool is a recipe. What can you write in it?</p>`,
      `<p><strong>node</strong> הוא מכונה אחת. <strong>node pool</strong> הוא מתכון למכונות, ועוד מספר שאומר כמה לייצר. Kubernetes עצמו מכיר רק את הראשון:</p>
<table><tr><th>מילה</th><th>מה זה</th><th>מי מכיר את זה</th></tr><tr><td><strong>Cluster</strong></td><td>control plane אחד וכל ה-nodes שלו</td><td>כולם</td></tr><tr><td><strong>Node</strong></td><td>מכונה אחת שמריצה kubelet</td><td>Kubernetes: <code>kubectl get nodes</code></td></tr><tr><td><strong>Node pool / node group</strong></td><td>תבנית וכמות של nodes זהים</td><td>ספק הענן. Kubernetes רואה רק label על כל node</td></tr><tr><td><strong>Scale set</strong></td><td>האובייקט בענן שיוצר את ה-VMs: ב-Azure זה VMSS, ב-AWS זה ASG, ב-GCP זה MIG</td><td>ספק הענן</td></tr><tr><td><strong>Karpenter NodePool</strong></td><td>חוקים ולא תבנית: "כל אחד מסוגי המכונות האלה, עד המגבלה הזאת". ה-nodes שלו יכולים להיות שונים זה מזה</td><td>Karpenter: <code>kubectl get nodepools</code></td></tr></table>
<p>השורה האחרונה היא מקור הבלבול הרגיל. pool קלאסי עונה על <em>"כמה מהמכונה הזאת?"</em>. לעומתו, NodePool של Karpenter עונה על <em>"אילו מכונות מותר לי לקנות?"</em>.</p>
<p>כלומר pool הוא מתכון. מה אפשר לכתוב בו?</p>`),
    sec("What you set at each level", "מה מגדירים בכל רמה",
      `<p>Most decisions about machines sit in the middle row, on the pool:</p>
<table><tr><th>Level</th><th>Decided here</th></tr><tr><td>Cluster</td><td>Kubernetes version of the control plane, network plugin, identity, API access</td></tr><tr><td>Pool</td><td>Machine type, OS image, disk, zones, min/max, spot or on-demand, max Pods per node, labels, taints, node version</td></tr><tr><td>Node</td><td>Almost nothing. Treat it as replaceable: a manual change is lost at the next upgrade</td></tr></table>
<p>Three of the pool's settings surprise people. The first is the <strong>version</strong>. A pool can be older than the control plane, never newer. Upstream Kubernetes allows a kubelet up to three minor versions behind; your provider may allow less. So upgrade the control plane first, then the pools, one by one.</p>
<p>The second is <strong>zones</strong>. In GKE the node count is <em>per zone</em>, so three nodes in a regional pool with three zones means nine machines. The third is <strong>max Pods per node</strong>: it's usually fixed when the pool is created, and with some network plugins it reserves IP addresses.</p>
<p>Each pool has its own copy of all this to maintain. When is that worth it?</p>`,
      `<p>רוב ההחלטות על מכונות נמצאות בשורה האמצעית, על ה-pool:</p>
<table><tr><th>רמה</th><th>מה נקבע כאן</th></tr><tr><td>Cluster</td><td>גרסת ה-control plane, תוסף הרשת, זהות, גישה ל-API</td></tr><tr><td>Pool</td><td>סוג מכונה, image של מערכת ההפעלה, דיסק, zones, מינימום ומקסימום, spot או on-demand, מקסימום Pods לכל node, labels, taints, גרסת ה-nodes</td></tr><tr><td>Node</td><td>כמעט כלום. התייחס אליו כאל משהו שמוחלף: שינוי ידני נעלם בשדרוג הבא</td></tr></table>
<p>שלוש הגדרות של pool מפתיעות אנשים. הראשונה היא <strong>הגרסה</strong>. pool יכול להיות ישן יותר מה-control plane, אף פעם לא חדש יותר. ב-Kubernetes עצמו מותר ל-kubelet לפגר עד שלוש גרסאות minor, והספק שלך עלול להרשות פחות. לכן משדרגים קודם את ה-control plane ואז את ה-pools, אחד אחד.</p>
<p>השנייה היא <strong>zones</strong>. ב-GKE מספר ה-nodes הוא <em>לכל zone</em>, ולכן שלושה nodes ב-pool אזורי עם שלושה zones הם תשע מכונות. השלישית היא <strong>מקסימום Pods לכל node</strong>: הוא נקבע בדרך כלל כשיוצרים את ה-pool, ועם חלק מתוספי הרשת הוא גם שומר כתובות IP.</p>
<p>לכל pool יש עותק משלו של כל אלה, וצריך לתחזק אותו. מתי זה משתלם?</p>`),
    sec("When to add a pool, and when not to", "מתי להוסיף pool, ומתי לא",
      `<p>A pool is worth it when some Pods need machines that are really different:</p>
<table><tr><th>Good reason</th><th>Example</th></tr><tr><td>Different hardware</td><td>GPU, ARM, local NVMe, much more memory per CPU</td></tr><tr><td>Different price or risk</td><td>Spot for batch jobs, on-demand for the API</td></tr><tr><td>Isolation</td><td>Untrusted code, compliance, or a noisy neighbour</td></tr><tr><td>System components</td><td>CoreDNS, ingress and controllers, away from applications</td></tr><tr><td>Zonal storage</td><td>One pool per zone, so the autoscaler can add a node where the disk lives</td></tr><tr><td>Different OS or kernel settings</td><td>Windows, huge pages</td></tr></table>
<p>Our machine learning service is in the first row, so it does deserve a pool. A pool per team, per environment or per microservice is a <strong>bad reason</strong>, because those Pods could all run on the same machines. Use namespaces, quotas and requests for that.</p>
<p>Every extra pool has its own spare capacity that others can't use, its own upgrade, and its own minimum size.</p>
<blockquote>💡 Real world: ten pools with two spare nodes each are twenty idle machines. Two or three shared pools with the same traffic may need four. Most clusters do well with <em>system</em>, <em>general</em> and one or two special pools.</blockquote>
<p>So we create the GPU pool. How do we avoid the fate of the old one, full of web Pods?</p>`,
      `<p>pool משתלם כש-Pods מסוימים צריכים מכונות שונות באמת:</p>
<table><tr><th>סיבה טובה</th><th>דוגמה</th></tr><tr><td>חומרה שונה</td><td>GPU, ARM, דיסק NVMe מקומי, הרבה יותר זיכרון לכל CPU</td></tr><tr><td>מחיר או סיכון שונים</td><td>spot ל-batch, on-demand ל-API</td></tr><tr><td>בידוד</td><td>קוד לא מהימן, compliance, או שכן רועש</td></tr><tr><td>רכיבי מערכת</td><td>CoreDNS, ingress ו-controllers, בנפרד מהאפליקציות</td></tr><tr><td>אחסון שקשור ל-zone</td><td>pool לכל zone, כדי שה-autoscaler יוסיף node במקום שבו נמצא הדיסק</td></tr><tr><td>מערכת הפעלה או הגדרות kernel שונות</td><td>Windows, huge pages</td></tr></table>
<p>שירות ה-machine learning שלנו נמצא בשורה הראשונה, ולכן מגיע לו pool. pool לכל צוות, לכל סביבה או לכל microservice הוא <strong>סיבה רעה</strong>, כי כל ה-Pods האלה יכולים לרוץ על אותן מכונות. בשביל זה יש namespaces, quotas ו-requests.</p>
<p>לכל pool נוסף יש רזרבה משלו שאחרים לא יכולים לנצל, שדרוג משלו וגודל מינימלי משלו.</p>
<blockquote>💡 מהשטח: עשרה pools עם שני nodes פנויים בכל אחד הם עשרים מכונות בטלות. שניים או שלושה pools משותפים לאותו traffic יסתפקו אולי בארבע. לרוב ה-clusters מספיקים <em>system</em>, <em>general</em> ועוד pool מיוחד אחד או שניים.</blockquote>
<p>אז יוצרים את ה-pool של ה-GPU. איך מונעים ממנו את הגורל של הישן, שמלא ב-Pods של web?</p>`),
    sec("Steering Pods: you need both halves", "לכוון Pods: צריך את שני החצאים",
      `<p>Creating a GPU pool doesn't send GPU Pods to it, and doesn't keep others out. These are two separate jobs:</p>
<ul>
<li>A <strong>taint</strong> on the pool keeps other Pods away. A <strong>toleration</strong> on a Pod is only <em>permission</em> to enter.</li>
<li>A <strong>nodeSelector</strong> or node affinity attracts the right Pods.</li>
</ul>
<p>In the sample, follow <code>workload=gpu</code>. It appears twice on the pool and twice on the Pod:</p>
${POOL_STEER}
<p>The label and the nodeSelector are one pair, the taint and the toleration are the other. Leave out the first pair and a GPU Pod may land on an ordinary node. Leave out the second and you get a GPU pool full of web Pods, as in our cluster.</p>
<p>In AKS, the <code>System</code> mode of a pool is only a preference. To really keep applications out, add the taint <code>CriticalAddonsOnly=true:NoSchedule</code>. What changes at other providers?</p>`,
      `<p>יצירה של pool עם GPU לא שולחת אליו Pods של GPU, וגם לא משאירה אחרים בחוץ. אלה שתי עבודות נפרדות:</p>
<ul>
<li><strong>taint</strong> על ה-pool מרחיק Pods אחרים. <strong>toleration</strong> על ה-Pod הוא רק <em>רשות</em> להיכנס.</li>
<li><strong>nodeSelector</strong> או node affinity מושכים את ה-Pods הנכונים.</li>
</ul>
<p>בדוגמה, עקוב אחרי <code>workload=gpu</code>. הוא מופיע פעמיים על ה-pool ופעמיים על ה-Pod:</p>
${POOL_STEER}
<p>ה-label וה-nodeSelector הם זוג אחד, ה-taint וה-toleration הם הזוג השני. בלי הזוג הראשון, Pod של GPU עלול לנחות על node רגיל. בלי השני מקבלים pool של GPU שמלא ב-Pods של web, כמו ב-cluster שלנו.</p>
<p>ב-AKS, המצב <code>System</code> של pool הוא רק העדפה. כדי באמת להשאיר אפליקציות בחוץ, הוסף את ה-taint בשם <code>CriticalAddonsOnly=true:NoSchedule</code>. ומה משתנה אצל ספקים אחרים?</p>`),
    sec("The same idea at each provider", "אותו רעיון אצל כל ספק",
      `<p>Labels and taints are the same everywhere, because they belong to Kubernetes. The differences are in how machines are created and replaced:</p>
<table><tr><th></th><th>AKS</th><th>EKS managed node group</th><th>GKE Standard</th><th>Karpenter</th></tr><tr><td>Built on</td><td>VMSS</td><td>Auto Scaling group</td><td>Managed instance group</td><td>Single machines, no group</td></tr><tr><td>Machine types</td><td>One per pool</td><td>One or several, similar sizes</td><td>One per pool</td><td>Many, chosen per launch</td></tr><tr><td>Change the type</td><td><code>nodepool update --node-vm-size</code> in recent versions (rolling), otherwise a new pool</td><td>Normally a new group, then drain the old one</td><td><code>node-pools update --machine-type</code>, recreates the nodes</td><td>Edit the rules; drifted nodes are replaced</td></tr><tr><td>Spot</td><td>Separate pool</td><td>The whole group is spot or on-demand</td><td>Separate pool</td><td>Can be mixed in one NodePool</td></tr><tr><td>Special rule</td><td>At least one system pool: Linux, 4 vCPU or more, two nodes at least, three recommended</td><td>Regular updates respect PodDisruptionBudgets, "force" doesn't</td><td>Node count is per zone</td><td><code>limits</code> caps the total, <code>weight</code> picks between matching pools</td></tr></table>
<p>Karpenter differs in every row, because it has no group at all. AKS also has fixed limits: 100 pools, 1,000 nodes per pool, 5,000 nodes per cluster.</p>
<p>Changing the machine type often ends with "a new pool", so let's see how to do that safely.</p>`,
      `<p>labels ו-taints זהים בכל מקום, כי הם שייכים ל-Kubernetes. ההבדלים הם באיך מכונות נוצרות ומוחלפות:</p>
<table><tr><th></th><th>AKS</th><th>EKS managed node group</th><th>GKE Standard</th><th>Karpenter</th></tr><tr><td>בנוי על</td><td>VMSS</td><td>Auto Scaling group</td><td>Managed instance group</td><td>מכונות בודדות, בלי קבוצה</td></tr><tr><td>סוגי מכונות</td><td>אחד לכל pool</td><td>אחד או כמה, בגודל דומה</td><td>אחד לכל pool</td><td>הרבה, נבחר בכל הקמה</td></tr><tr><td>שינוי הסוג</td><td><code>nodepool update --node-vm-size</code> בגרסאות חדשות (בהדרגה), אחרת pool חדש</td><td>בדרך כלל קבוצה חדשה, ואז drain לישנה</td><td><code>node-pools update --machine-type</code>, יוצר את ה-nodes מחדש</td><td>עורכים את החוקים, ו-nodes שסטו מהם מוחלפים</td></tr><tr><td>Spot</td><td>pool נפרד</td><td>כל הקבוצה היא spot או on-demand</td><td>pool נפרד</td><td>אפשר לערבב ב-NodePool אחד</td></tr><tr><td>כלל מיוחד</td><td>לפחות system pool אחד: Linux, לפחות 4 vCPU, שני nodes לפחות, ומומלץ שלושה</td><td>עדכון רגיל מכבד PodDisruptionBudgets, ועדכון "force" לא</td><td>מספר ה-nodes הוא לכל zone</td><td><code>limits</code> מגביל את הסך הכול, ו-<code>weight</code> בוחר בין pools מתאימים</td></tr></table>
<p>Karpenter שונה בכל שורה, כי אין אצלו קבוצה בכלל. ב-AKS יש גם מגבלות קבועות: עד 100 pools, עד 1,000 nodes לכל pool, ועד 5,000 nodes לכל cluster.</p>
<p>שינוי של סוג המכונה נגמר הרבה פעמים ב"pool חדש", אז נראה איך עושים את זה בבטחה.</p>`),
    sec("Replacing a pool without downtime", "להחליף pool בלי השבתה",
      `<p>The procedure is always the same: new pool, move the Pods, delete the old one.</p>
${POOL_MOVE}
<p><code>cordon</code> only closes the door to new Pods. <code>drain</code> moves the existing ones, and it respects PodDisruptionBudgets, the rules that say how many Pods of a service may be missing at once. If a drain can't finish, the loop stops instead of going on.</p>
<blockquote>⚠️ Production tip: cordon the <em>whole</em> old pool first. If you drain node by node without it, evicted Pods land on the next old node and move again and again. And check quota before you start: for a while you run both pools.</blockquote>
<p>So the ML service gets one new pool, with a label and a taint. The team pools move, one after the other, into one general pool with a namespace and a quota per team. And the pool that nobody dares to delete gets a cordon first, which is easy to undo.</p>
<p>Remember: add a pool when the machines must be different, not when the teams are. Next, read about <a href="#/lesson/k8s-taints-deep">taints, tolerations and priority</a>, or choose the machine type and count in <a href="#/lesson/k8s-cluster-rightsizing">cluster rightsizing</a>.</p>`,
      `<p>התהליך תמיד זהה: pool חדש, העברת ה-Pods, מחיקת הישן.</p>
${POOL_MOVE}
<p>הפקודה <code>cordon</code> רק סוגרת את הדלת ל-Pods חדשים. <code>drain</code> מעבירה את הקיימים, והיא מכבדת PodDisruptionBudgets, הכללים שקובעים כמה Pods של שירות יכולים להיות חסרים בבת אחת. אם drain לא מצליח להסתיים, הלולאה נעצרת ולא ממשיכה הלאה.</p>
<blockquote>⚠️ טיפ לפרודקשן: עשה קודם cordon ל-pool הישן <em>כולו</em>. אם תעשה drain אחד אחד בלי זה, Pods שפונו ינחתו על ה-node הישן הבא ויעברו שוב ושוב. ובדוק quota לפני שאתה מתחיל: לזמן מה שני ה-pools רצים יחד.</blockquote>
<p>אז שירות ה-ML מקבל pool חדש אחד, עם label ועם taint. ה-pools של הצוותים עוברים, אחד אחרי השני, ל-pool כללי אחד עם namespace ו-quota לכל צוות. וה-pool שאף אחד לא מעז למחוק מקבל קודם cordon, שקל לבטל.</p>
<p>המשפט לזכור: מוסיפים pool כשהמכונות חייבות להיות שונות, לא כשהצוותים שונים. להמשך יש את השיעור <a href="#/lesson/k8s-taints-deep">Taints, Tolerations ו-Priority</a>, או בחירה של סוג המכונה ומספר ה-nodes בשיעור <a href="#/lesson/k8s-cluster-rightsizing">Rightsizing ל-cluster</a>.</p>`)
  ],
  handsOn: [
    { cmd: "kubectl get nodes -L agentpool,eks.amazonaws.com/nodegroup,cloud.google.com/gke-nodepool,karpenter.sh/nodepool", what: b("Which pool does each node belong to? Only your provider's column is filled.", "לאיזה pool שייך כל node? רק העמודה של הספק שלך תהיה מלאה.") },
    { cmd: "kubectl get nodes -o custom-columns='NODE:.metadata.name,TAINTS:.spec.taints[*].key'", what: b("Which nodes are closed to ordinary Pods.", "אילו nodes סגורים ל-Pods רגילים.") },
    { cmd: "az aks nodepool list -g rg-prod --cluster-name prod -o table", what: b("AKS pools: mode, VM size, count, version.", "ה-pools ב-AKS: מצב, גודל VM, כמות וגרסה.") },
    { cmd: "kubectl get nodepools,nodeclaims", what: b("Karpenter: the rules, and the machines bought under them.", "Karpenter: החוקים, והמכונות שנקנו לפיהם.") }
  ],
  mnemonic: b("Node = a machine. Pool = a recipe and a number. Karpenter NodePool = a shopping list with a budget.", "ה-node הוא מכונה. ה-pool הוא מתכון ומספר. ה-NodePool של Karpenter הוא רשימת קניות עם תקציב."),
  pitfalls: [
    b("<strong>Toleration without a nodeSelector.</strong> The GPU Pod may enter the GPU pool, but can also land on a general node and fail there.", "<strong>toleration בלי nodeSelector.</strong> ל-Pod של GPU מותר להיכנס ל-pool של GPU, אבל הוא יכול גם לנחות על node רגיל ולהיכשל שם."),
    b("<strong>One pool across three zones with zonal disks.</strong> The Pod needs a node in zone 2, and a classic autoscaler can't choose the zone inside a group. Use one pool per zone, or Karpenter.", "<strong>pool אחד על שלושה zones עם דיסקים שקשורים ל-zone.</strong> ה-Pod צריך node ב-zone 2, ו-autoscaler קלאסי לא יכול לבחור zone בתוך קבוצה. השתמש ב-pool לכל zone, או ב-Karpenter."),
    b("<strong>Labels added by hand with <code>kubectl label node</code>.</strong> New nodes don't have them. Set labels and taints on the pool.", "<strong>labels שנוספו ידנית עם <code>kubectl label node</code>.</strong> ל-nodes חדשים אין אותם. הגדר labels ו-taints על ה-pool."),
    b("<strong>No room for surge.</strong> Upgrades add temporary nodes. Without spare quota and IP addresses, the upgrade stops halfway.", "<strong>אין מקום ל-surge.</strong> שדרוגים מוסיפים nodes זמניים. בלי quota וכתובות IP פנויות, השדרוג נעצר באמצע.")
  ],
  interview: [
    { q: b("How would you lay out node pools for a new production cluster?", "איך היית מחלק node pools ב-cluster חדש לייצור?"), a: b("I start small: a tainted <em>system</em> pool of three nodes across zones, and a <em>general</em> on-demand pool with autoscaling. I add a pool only for a real difference, such as spot for batch, GPU, or high-memory data services, and I taint and label those. Teams are separated with namespaces and quotas, not pools. With Karpenter the general part becomes one NodePool with many machine types, and the controller itself runs on a small fixed group.", "מתחיל בקטן: pool בשם <em>system</em> עם taint ושלושה nodes על פני zones, ו-pool בשם <em>general</em> ב-on-demand עם autoscaling. מוסיף pool רק כשיש הבדל אמיתי, כמו spot ל-batch, GPU, או שירותי data שצריכים הרבה זיכרון, ונותן לו taint ו-label. צוותים מפרידים עם namespaces ו-quotas ולא עם pools. עם Karpenter החלק הכללי הופך ל-NodePool אחד עם הרבה סוגי מכונות, וה-controller עצמו רץ על קבוצה קטנה וקבועה.") },
    { q: b("What is the difference between a managed node group and a Karpenter NodePool?", "מה ההבדל בין managed node group ל-NodePool של Karpenter?"), a: b("A node group is an Auto Scaling group with a fixed template, and something else changes its count. A NodePool has no count: it is a set of constraints and a limit. Karpenter reads the Pending Pods, picks a machine type inside those constraints and launches it directly, and later replaces or removes it when something cheaper fits.", "node group הוא Auto Scaling group עם תבנית קבועה, ומשהו אחר משנה את הכמות שלו. ל-NodePool בדרך כלל אין כמות: הוא אוסף של אילוצים ומגבלה. Karpenter קורא את ה-Pods שב-Pending, בוחר סוג מכונה בתוך האילוצים ומקים אותה ישירות, ואחר כך מחליף או מסיר אותה כשמשהו זול יותר מתאים.") }
  ],
  quiz: [
    { q: b("You add a tainted GPU pool. The ML Pod has the matching toleration but nothing else. Where can it run?", "הוספת pool של GPU עם taint. ל-Pod של ה-ML יש את ה-toleration המתאים ושום דבר נוסף. איפה הוא יכול לרוץ?"), options: [b("Only on the GPU pool", "רק על ה-pool של ה-GPU"), b("On the GPU pool or on any untainted node", "על ה-pool של ה-GPU או על כל node בלי taint"), b("Nowhere, it stays Pending", "בשום מקום, הוא יישאר ב-Pending"), b("Only on the system pool", "רק על ה-system pool")], answer: 1, explain: b("A toleration is permission, not attraction. Add a nodeSelector or affinity. (A GPU resource request would also limit it to nodes with a GPU.)", "toleration הוא רשות, לא משיכה. הוסף nodeSelector או affinity. (גם request למשאב GPU היה מגביל אותו ל-nodes עם GPU.)") },
    { q: b("A GKE regional pool spans three zones and you set --num-nodes=3. How many machines run?", "pool אזורי ב-GKE פרוס על שלושה zones, והגדרת --num-nodes=3. כמה מכונות רצות?"), options: [b("1", "1"), b("3", "3"), b("6", "6"), b("9", "9")], answer: 3, explain: b("The count is per zone: three zones times three nodes.", "הכמות היא לכל zone: שלושה zones כפול שלושה nodes.") },
    { q: b("Five teams share a cluster, with ordinary web services. What's the best first choice?", "חמישה צוותים חולקים cluster, עם שירותי web רגילים. מה הבחירה הראשונה הנכונה?"), options: [b("Five node pools, one per team", "חמישה node pools, אחד לכל צוות"), b("One general pool, with a namespace and ResourceQuota per team", "pool כללי אחד, עם namespace ו-ResourceQuota לכל צוות"), b("One node per service", "node לכל שירות"), b("Five clusters", "חמישה clusters")], answer: 1, explain: b("The hardware need is the same, so share the machines. Separate pools would only split the spare capacity.", "דרישות החומרה זהות, אז חולקים מכונות. pools נפרדים רק היו מפצלים את הרזרבה.") },
    { q: b("What should you upgrade first?", "מה משדרגים קודם?"), options: [b("The busiest pool", "את ה-pool הכי עמוס"), b("The control plane", "את ה-control plane"), b("All pools together", "את כל ה-pools יחד"), b("The order doesn't matter", "הסדר לא משנה")], answer: 1, explain: b("Nodes may be older than the API server, never newer.", "ל-nodes מותר להיות ישנים יותר מה-API server, אף פעם לא חדשים יותר.") }
  ],
  playground: "scheduler",
  related: ["k8s-taints-deep", "k8s-scheduling", "k8s-node-autoprovisioning", "k8s-cluster-rightsizing"]
});
V("k8s-node-pools", {
  kind: "scene", h: 340,
  t: b("Two pools, one GPU Pod: why you need both halves", "שני pools ו-Pod אחד של GPU: למה צריך את שני החצאים"),
  boxes: [[395, 10, 315, 150, "Pool: general"], [395, 180, 315, 150, "Pool: gpu"]],
  nodes: { w: [85, 85, "web Pod", "-"], g: [85, 255, "ml Pod", "-"], s: [270, 170, "Scheduler"], n1: [475, 95, "Node 1", "CPU", { w: 120 }], n2: [625, 95, "Node 2", "CPU", { w: 120 }], n3: [550, 255, "Node 3", "GPU", { w: 190 }] },
  links: [["w", "s"], ["g", "s"], ["s", "n1"], ["s", "n2"], ["s", "n3"]],
  steps: [
    { hot: ["n1", "n2", "n3"], say: b("Two pools. Nothing is configured yet, and for the scheduler these are just three nodes.", "שני pools. עוד לא הוגדר כלום, ובשביל ה-scheduler אלה פשוט שלושה nodes.") },
    { go: ["w>s", "s>n3"], drop: true, say: b("Without a taint, a small web Pod can land on the expensive GPU node and fill it.", "בלי taint, Pod קטן של web יכול לנחות על ה-node היקר של ה-GPU ולמלא אותו.") },
    { hot: ["n3"], say: b("Half one: taint the pool. Now only Pods with a matching toleration may enter.", "חצי ראשון: taint על ה-pool. עכשיו רק Pods עם toleration מתאים מורשים להיכנס."), pkt: "workload=gpu:NoSchedule", set: { n3: "GPU, taint" } },
    { go: ["w>s", "s>n1"], say: b("The web Pod goes to the general pool.", "ה-Pod של ה-web הולך ל-pool הכללי."), set: { w: "Running" } },
    { go: ["g>s", "s>n2"], drop: true, say: b("The ml Pod has a toleration only. It's <em>allowed</em> on the GPU node, but nothing pulls it there, and it lands on a CPU node.", "ל-Pod של ה-ml יש רק toleration. <em>מותר</em> לו להיכנס ל-node של ה-GPU, אבל כלום לא מושך אותו לשם, והוא נוחת על node של CPU."), set: { g: "toleration" } },
    { go: ["g>s", "s>n3"], say: b("Half two: a nodeSelector. Now it goes to the GPU pool, and only there.", "חצי שני: nodeSelector. עכשיו הוא הולך ל-pool של ה-GPU, ורק לשם."), pkt: "nodeSelector: { workload: gpu }", set: { g: "Running" } }
  ]
});

// ------------------------------------------------------------------ 2. cluster rightsizing
const RS_Q = pre(`
# How full are the nodes, by promise? (requests / allocatable)
sum(kube_pod_container_resource_requests{resource="cpu"})
  / sum(kube_node_status_allocatable{resource="cpu"})

# How honest are the promises? (usage / requests)
sum(rate(container_cpu_usage_seconds_total{container!=""}[5m]))
  / sum(kube_pod_container_resource_requests{resource="cpu"})

# The shape you need: GiB of memory requested per CPU requested
sum(kube_pod_container_resource_requests{resource="memory"}) / 2^30
  / sum(kube_pod_container_resource_requests{resource="cpu"})
`);
const RS_CALC = pre(`
Requests after cleanup: 120 CPU, 720 GiB, 600 Pods   ->  6 GiB per CPU

                          general 8 CPU / 32 GiB   memory 8 CPU / 64 GiB
usable for your Pods      7.5 CPU / 26.8 GiB       7.5 CPU / 56.9 GiB
nodes for CPU             120 / 7.5  = 16          120 / 7.5  = 16
nodes for memory          720 / 26.8 = 27  <-      720 / 56.9 = 13
you need                  27                       16
price (general = 1.0)     27 x 1.0   = 27          16 x 1.31  = 21    (-22%)

Survive losing 1 of 3 zones: 16 nodes must fit in 2 zones -> 8 per zone -> 24 nodes
`);
INFRA.lessons.push({
  id: "k8s-cluster-rightsizing", track: "kubernetes", order: 27, icon: "📏", level: 3, minutes: 15,
  title: b("Cluster Rightsizing: Node Size, Shape and Count", "Rightsizing ל-Cluster: גודל, צורה וכמות של Nodes"),
  tldr: b("Rightsize from the inside out: fix Pod requests, then replica counts, then the node shape (GiB per CPU), then the node count, and only then buy commitments. Lower requests save nothing until nodes disappear. Size for requests plus the failure you want to survive, not for average usage.",
          "עושים rightsizing מבפנים החוצה: קודם ה-requests של ה-Pods, אחר כך מספר ה-replicas, אחר כך צורת ה-node (כמה GiB לכל CPU), אחר כך מספר ה-nodes, ורק בסוף קונים התחייבויות. requests נמוכים לא חוסכים כלום עד ש-nodes נעלמים. הגודל נקבע לפי ה-requests ועוד התקלה שאתה רוצה לשרוד, לא לפי שימוש ממוצע."),
  intro: b(`<p>The monthly bill arrives, and your manager forwards it with one question: "the dashboard says 15% CPU, so why do we need all these machines?" A colleague suggests buying a three-year commitment today, because it lowers the price at once. Another one has already cut the requests of half the services, and the bill hasn't moved.</p>
<p>Both started in the wrong place. Rightsizing has an order, and most of the saving is lost when you change it. By the end you'll be able to find which layer is wasting the money, calculate the node type and count that your Pods need, and explain why 100% full isn't the goal.</p>`,
    `<p>החשבון החודשי מגיע, והמנהל שלך מעביר אותו עם שאלה אחת: "ה-dashboard מראה 15% CPU, אז למה אנחנו צריכים את כל המכונות האלה?" מישהו מציע לקנות עוד היום התחייבות לשלוש שנים, כי זה מוריד את המחיר מיד. אחר כבר הוריד את ה-requests של חצי מהשירותים, והחשבון לא זז.</p>
<p>שניהם התחילו במקום הלא נכון. ל-rightsizing יש סדר, ורוב החיסכון הולך לאיבוד כשמשנים אותו. בסוף תוכל למצוא איזו שכבה מבזבזת את הכסף, לחשב איזה סוג node וכמה nodes ה-Pods שלך צריכים, ולהסביר למה המטרה היא לא 100% מלא.</p>`),
  analogy: b("You're moving house. First throw away what you don't need (requests). Then choose the truck. Pillows fill a truck long before it's heavy, and books make it heavy while it's half empty, so the right truck depends on what you carry (memory per CPU). Then count trucks, plus one in case one breaks down. Renting trucks for a year before sorting the boxes is the classic mistake.",
             "אתה עובר דירה. קודם זורקים מה שלא צריך (requests). אחר כך בוחרים משאית. כריות ממלאות משאית הרבה לפני שהיא כבדה, וספרים הופכים אותה לכבדה כשהיא חצי ריקה, אז המשאית הנכונה תלויה במה שאתה מעמיס (זיכרון לכל CPU). אחר כך סופרים משאיות, ועוד אחת למקרה שאחת תתקלקל. לשכור משאיות לשנה לפני שמיינת את הארגזים זו הטעות הקלאסית."),
  sections: [
    sec("Five layers, in this order", "חמש שכבות, בסדר הזה",
      `<p>Money leaks at five different levels, and each one is built on the one before it:</p>
<table><tr><th>Layer</th><th>Question</th><th>Tool</th></tr><tr><td>1. Requests</td><td>Does each Pod ask for what it uses?</td><td>VPA recommendations, Prometheus</td></tr><tr><td>2. Replicas</td><td>Why 10 replicas at 3 a.m.?</td><td>HPA, KEDA</td></tr><tr><td>3. Node shape</td><td>Does the machine's memory-to-CPU ratio match the Pods?</td><td>The calculation below, or Karpenter</td></tr><tr><td>4. Node count</td><td>Are there nodes the Pods could live without?</td><td>Cluster Autoscaler, Karpenter consolidation</td></tr><tr><td>5. Price</td><td>What is the steady floor?</td><td>Spot, ARM, Savings Plans, reservations</td></tr></table>
<p>That's why the order matters. If you choose nodes before fixing requests, you choose them for imaginary Pods. If you buy a three-year commitment first, you lock the waste in.</p>
<p>Three Prometheus queries tell you where you stand. The first shows how full the nodes are by promise, the second how honest the promises are, and the third which shape you need:</p>
${RS_Q}
<p>Read the first two together. Full by promise and mostly unused means that the Pods over-ask. Half empty by promise means that the nodes are the problem. We start with the promises.</p>`,
      `<p>כסף דולף בחמש רמות שונות, וכל אחת בנויה על זו שלפניה:</p>
<table><tr><th>שכבה</th><th>השאלה</th><th>הכלי</th></tr><tr><td>1. Requests</td><td>האם כל Pod מבקש את מה שהוא צורך?</td><td>המלצות של VPA, Prometheus</td></tr><tr><td>2. Replicas</td><td>למה 10 replicas בשלוש בלילה?</td><td>HPA, KEDA</td></tr><tr><td>3. צורת ה-node</td><td>האם יחס הזיכרון ל-CPU של המכונה מתאים ל-Pods?</td><td>החישוב בהמשך, או Karpenter</td></tr><tr><td>4. מספר ה-nodes</td><td>יש nodes שה-Pods יכולים לחיות בלעדיהם?</td><td>Cluster Autoscaler, consolidation של Karpenter</td></tr><tr><td>5. מחיר</td><td>מה הרצפה היציבה?</td><td>Spot, ARM, Savings Plans, reservations</td></tr></table>
<p>לכן הסדר חשוב. אם תבחר nodes לפני שתיקנת requests, תבחר אותם בשביל Pods דמיוניים. אם תקנה קודם התחייבות לשלוש שנים, תנעל את הבזבוז.</p>
<p>שלוש שאילתות ב-Prometheus אומרות לך איפה אתה עומד. הראשונה מראה כמה ה-nodes מלאים לפי ההבטחות, השנייה כמה ההבטחות אמיתיות, והשלישית איזו צורה אתה צריך:</p>
${RS_Q}
<p>קרא את שתי הראשונות ביחד. מלא לפי ההבטחות וכמעט לא מנוצל אומר שה-Pods מבקשים יותר מדי. חצי ריק לפי ההבטחות אומר שהבעיה היא ב-nodes. נתחיל מההבטחות.</p>`),
    sec("Requests: CPU and memory follow different rules", "Requests: ל-CPU ולזיכרון יש כללים שונים",
      `<p>The first row explains all the others. Too little CPU slows a service, and too little memory kills it, so memory gets more margin:</p>
<table><tr><th></th><th>CPU</th><th>Memory</th></tr><tr><td>Too little means</td><td>Slower under contention</td><td>OOMKilled, or evicted</td></tr><tr><td>Start the request at</td><td>About P95 of usage</td><td>The maximum you saw, plus 15-25%</td></tr><tr><td>Limit</td><td>Often none, or generous</td><td>Equal to the request for critical services</td></tr><tr><td>Look back</td><td colspan="2">At least two weeks, and include your weekly and monthly peaks</td></tr></table>
<p>These are starting points, not laws. A service with a strict latency SLO needs more CPU headroom than a batch job. Change in steps, for example no more than 30% at a time, and watch throttling, OOM kills and latency after each one.</p>
<p>Two things move together with the request. JVM, .NET and similar runtimes take memory according to their limit, so change the heap settings at the same time. And if HPA scales on CPU <em>percent</em>, lowering the request raises the percentage and adds replicas, so adjust the target too.</p>
<p>Since Kubernetes 1.35, changing the CPU or memory of a running Pod without recreating it (in-place resize) is stable. Lowering memory is still best effort: if the Pod uses more than the new limit, the resize waits.</p>
<p>With honest requests, the Pods finally describe what they need. Which machine fits that description?</p>`,
      `<p>השורה הראשונה מסבירה את כל האחרות. מעט מדי CPU מאט שירות, ומעט מדי זיכרון הורג אותו, ולכן הזיכרון מקבל יותר מרווח:</p>
<table><tr><th></th><th>CPU</th><th>זיכרון</th></tr><tr><td>מה קורה כשיש מעט מדי</td><td>איטיות כשיש תחרות</td><td>OOMKilled, או פינוי</td></tr><tr><td>נקודת התחלה ל-request</td><td>בערך P95 של השימוש</td><td>המקסימום שראית, ועוד 15% עד 25%</td></tr><tr><td>Limit</td><td>הרבה פעמים בלי, או נדיב</td><td>שווה ל-request בשירותים קריטיים</td></tr><tr><td>כמה אחורה להסתכל</td><td colspan="2">לפחות שבועיים, כולל השיאים השבועיים והחודשיים</td></tr></table>
<p>אלה נקודות התחלה, לא חוקים. שירות עם SLO קפדני של latency צריך יותר מרווח CPU מאשר batch. שנה בצעדים, למשל לא יותר מ-30% בכל פעם, ועקוב אחרי throttling, OOM ו-latency אחרי כל צעד.</p>
<p>שני דברים זזים יחד עם ה-request. סביבות ריצה כמו JVM ו-.NET לוקחות זיכרון לפי ה-limit, אז שנה באותו זמן גם את הגדרות ה-heap. ואם ה-HPA עובד לפי <em>אחוז</em> CPU, הורדת ה-request מעלה את האחוז ומוסיפה replicas, אז עדכן גם את היעד.</p>
<p>מ-Kubernetes 1.35, שינוי CPU או זיכרון של Pod רץ בלי ליצור אותו מחדש (in-place resize) הוא יציב. הורדת זיכרון היא עדיין best effort: אם ה-Pod משתמש ביותר מה-limit החדש, השינוי ממתין.</p>
<p>עם requests אמיתיים, ה-Pods סוף סוף מתארים מה הם צריכים. איזו מכונה מתאימה לתיאור הזה?</p>`),
    sec("Node shape: what fills up first?", "צורת ה-node: מה מתמלא קודם?",
      `<p>A node is full when <em>one</em> resource runs out. Whatever is left of the other is <strong>stranded</strong>: you pay, and nobody can use it. To avoid that, compare the Pods' ratio of memory to CPU with the machine's. Machines come in three common ratios:</p>
<table><tr><th>Family</th><th>GiB per CPU</th><th>Examples</th></tr><tr><td>Compute</td><td>2</td><td>AWS <code>c</code>, Azure <code>F</code></td></tr><tr><td>General</td><td>4</td><td>AWS <code>m</code>, Azure <code>D</code>, GCP <code>standard</code></td></tr><tr><td>Memory</td><td>8</td><td>AWS <code>r</code>, Azure <code>E</code>, GCP <code>highmem</code></td></tr></table>
<p>Let's do it for a real size of cluster. The Pods below ask for 6 GiB per CPU, which is between the general and the memory family. Before you read the result, guess which one is cheaper:</p>
${RS_CALC}
<p>With general machines you need 27 nodes because of memory, although 16 would be enough for the CPU. The memory machine costs about 30% more per hour and the cluster is still cheaper, because memory was the real limit. Prices differ by region and provider: put in your own numbers.</p>
<p>The last line adds the failure you want to survive. If one zone of three disappears, the other two must hold all 16 nodes, so you run 24.</p>
<p>We compared machines of 8 CPUs. Would fewer, bigger ones be better?</p>`,
      `<p>ה-node מלא כשמשאב <em>אחד</em> נגמר. מה שנשאר מהשני <strong>תקוע</strong> (stranded): אתה משלם, ואף אחד לא יכול להשתמש בו. כדי להימנע מזה, משווים את היחס בין זיכרון ל-CPU אצל ה-Pods ליחס של המכונה. למכונות יש שלושה יחסים נפוצים:</p>
<table><tr><th>משפחה</th><th>GiB לכל CPU</th><th>דוגמאות</th></tr><tr><td>Compute</td><td>2</td><td>ב-AWS <code>c</code>, ב-Azure <code>F</code></td></tr><tr><td>General</td><td>4</td><td>ב-AWS <code>m</code>, ב-Azure <code>D</code>, ב-GCP <code>standard</code></td></tr><tr><td>Memory</td><td>8</td><td>ב-AWS <code>r</code>, ב-Azure <code>E</code>, ב-GCP <code>highmem</code></td></tr></table>
<p>נעשה את זה על cluster לדוגמה. ה-Pods כאן מבקשים 6 GiB לכל CPU, בין המשפחה הכללית למשפחת הזיכרון. לפני שאתה קורא את התוצאה, נחש מי זולה יותר:</p>
${RS_CALC}
<p>עם מכונות כלליות צריך 27 nodes בגלל הזיכרון, למרות ש-16 היו מספיקים ל-CPU. מכונת הזיכרון עולה בערך 30% יותר לשעה, וה-cluster עדיין זול יותר, כי הזיכרון היה המגבלה האמיתית. המחירים משתנים לפי region וספק: הצב את המספרים שלך.</p>
<p>השורה האחרונה מוסיפה את התקלה שאתה רוצה לשרוד. אם zone אחד מתוך שלושה נעלם, השניים הנותרים צריכים להכיל את כל 16 ה-nodes, ולכן מריצים 24.</p>
<p>השווינו מכונות של 8 CPU. אולי עדיף פחות מכונות, וגדולות יותר?</p>`),
    sec("Few big nodes or many small ones?", "מעט nodes גדולים או הרבה קטנים?",
      `<p>Every node pays a fixed tax before your first Pod: the system's reservation, plus one copy of each DaemonSet (logs, metrics, CNI, security). Small nodes pay it many times. That speaks for big nodes, but the rest of the table is less clear:</p>
<table><tr><th></th><th>Many small</th><th>Few big</th></tr><tr><td>Fixed tax</td><td>High</td><td>Low</td></tr><tr><td>One node dies</td><td>You lose little</td><td>You lose a lot, and many Pods restart at once</td></tr><tr><td>Large Pods</td><td>May not fit</td><td>Fit</td></tr><tr><td>Pods per node</td><td>Rarely a limit</td><td>You may reach the Pod limit (110 is the usual guidance) with CPU left over</td></tr><tr><td>Scaling down</td><td>Fine steps</td><td>One stubborn Pod holds an expensive machine</td></tr></table>
<p>Big nodes are more efficient, small nodes fail more gently. A practical rule sits between them: the node should hold at least a few of your biggest Pods, and losing one should cost less than about 10% of the cluster. For many clusters that means 8 to 32 CPU.</p>
<p>Now you know what the cluster should look like. The machines you no longer need are still running, though.</p>`,
      `<p>כל node משלם מס קבוע עוד לפני ה-Pod הראשון שלך: מה שהמערכת שומרת לעצמה, ועותק אחד של כל DaemonSet (לוגים, מטריקות, CNI, אבטחה). nodes קטנים משלמים אותו הרבה פעמים. זה טיעון בעד nodes גדולים, אבל שאר הטבלה פחות חד-משמעי:</p>
<table><tr><th></th><th>הרבה קטנים</th><th>מעט גדולים</th></tr><tr><td>מס קבוע</td><td>גבוה</td><td>נמוך</td></tr><tr><td>node אחד נופל</td><td>מאבדים מעט</td><td>מאבדים הרבה, והרבה Pods עולים מחדש יחד</td></tr><tr><td>Pods גדולים</td><td>אולי לא ייכנסו</td><td>נכנסים</td></tr><tr><td>Pods לכל node</td><td>כמעט אף פעם לא מגבלה</td><td>אפשר להגיע למגבלת ה-Pods (110 היא ההנחיה המקובלת) כשנשאר CPU</td></tr><tr><td>הקטנה</td><td>בצעדים קטנים</td><td>Pod עקשן אחד מחזיק מכונה יקרה</td></tr></table>
<p>nodes גדולים יעילים יותר, וקטנים נופלים בעדינות. כלל מעשי נמצא ביניהם: ה-node צריך להכיל לפחות כמה מה-Pods הכי גדולים שלך, ואובדן של אחד צריך לעלות פחות מ-10% מה-cluster בערך. להרבה clusters זה אומר 8 עד 32 CPU.</p>
<p>עכשיו אתה יודע איך ה-cluster צריך להיראות. אבל המכונות שכבר לא צריך עדיין רצות.</p>`),
    sec("Making nodes actually disappear", "לגרום ל-nodes באמת להיעלם",
      `<p>This is what happened to the colleague who cut requests. The saving arrives only when a machine is terminated, and any one of these keeps it alive:</p>
<ul>
<li>A <strong>PodDisruptionBudget</strong> that allows zero disruptions, such as <code>minAvailable: 1</code> with one replica.</li>
<li>The <code>karpenter.sh/do-not-disrupt</code> annotation, or <code>cluster-autoscaler.kubernetes.io/safe-to-evict: "false"</code>.</li>
<li>Pods without a controller, and for Cluster Autoscaler also Pods with local storage, depending on its settings.</li>
<li>Strict anti-affinity or topology spread: "one per node" means as many nodes as replicas.</li>
<li>A pool minimum that nobody lowered.</li>
</ul>
<p>When nothing blocks it, the autoscaler does the work. In Karpenter, <code>WhenEmptyOrUnderutilized</code> also replaces a node with a cheaper one, while <code>WhenEmpty</code> only removes empty nodes. Raise <code>consolidateAfter</code> if Pods move too often, and use disruption budgets to protect business hours.</p>
<blockquote>⚠️ Production tip: 100% packed isn't the goal. Keep room for a lost node or zone, for rolling updates and for the minute until a new node arrives. Many teams aim for requests at 75-85% of allocatable. A low-priority "pause" Deployment is a cheap way to hold warm space: real Pods push it out immediately.</blockquote>
<p>So the answer to your manager has two parts. Some of the 85% that looks idle is requests nobody uses, and it can go, layer by layer. Some of it is what keeps you alive when a zone fails. The commitment comes last, for the machines that are left.</p>
<p>For measuring the cost per team, read <a href="#/lesson/k8s-cost">Kubernetes cost</a>. When the cluster is clean and you're ready to commit, continue with <a href="#/lesson/cloud-commitments">commitments and pricing models</a>.</p>`,
      `<p>זה מה שקרה למי שהוריד requests. החיסכון מגיע רק כשמכונה נסגרת, וכל אחד מהדברים האלה משאיר אותה בחיים:</p>
<ul>
<li><strong>PodDisruptionBudget</strong> שלא מרשה אף הפרעה, כמו <code>minAvailable: 1</code> עם replica אחד.</li>
<li>ה-annotation בשם <code>karpenter.sh/do-not-disrupt</code>, או <code>cluster-autoscaler.kubernetes.io/safe-to-evict: "false"</code>.</li>
<li>Pods בלי controller, וב-Cluster Autoscaler גם Pods עם אחסון מקומי, לפי ההגדרות שלו.</li>
<li>anti-affinity או topology spread קשיחים: "אחד לכל node" אומר nodes כמספר ה-replicas.</li>
<li>מינימום של pool שאף אחד לא הוריד.</li>
</ul>
<p>כששום דבר לא חוסם, ה-autoscaler עושה את העבודה. ב-Karpenter, המדיניות <code>WhenEmptyOrUnderutilized</code> גם מחליפה node בזול יותר, ואילו <code>WhenEmpty</code> רק מסירה nodes ריקים. העלה את <code>consolidateAfter</code> אם Pods זזים יותר מדי, והשתמש ב-disruption budgets כדי להגן על שעות העבודה.</p>
<blockquote>⚠️ טיפ לפרודקשן: המטרה היא לא 100% מלא. השאר מקום לאובדן של node או zone, ל-rolling update ולדקה עד שמגיע node חדש. הרבה צוותים מכוונים ל-requests של 75% עד 85% מה-allocatable. Deployment של "pause" בעדיפות נמוכה הוא דרך זולה להחזיק מקום חם: Pods אמיתיים דוחקים אותו החוצה מיד.</blockquote>
<p>לכן לתשובה למנהל שלך יש שני חלקים. חלק מה-85% שנראים בטלים הוא requests שאף אחד לא מנצל, ואפשר לוותר עליו, שכבה אחרי שכבה. חלק אחר הוא מה ששומר עליך כש-zone נופל. ההתחייבות באה בסוף, על המכונות שנשארו.</p>
<p>על מדידת העלות לכל צוות קרא בשיעור <a href="#/lesson/k8s-cost">עלויות ב-Kubernetes</a>. כשה-cluster נקי ואתה מוכן להתחייב, המשך אל <a href="#/lesson/cloud-commitments">התחייבויות ומודלי תמחור</a>.</p>`)
  ],
  handsOn: [
    { cmd: "kubectl describe nodes | grep -A8 'Allocated resources'", what: b("Requests per node, in percent. High CPU with low memory (or the opposite) means a shape problem.", "ה-requests בכל node, באחוזים. CPU גבוה עם זיכרון נמוך (או הפוך) אומר בעיית צורה.") },
    { cmd: "kubectl get nodes -o custom-columns='NAME:.metadata.name,CAP:.status.capacity.memory,ALLOC:.status.allocatable.memory'", what: b("The tax: what you bought against what Pods may use.", "המס: מה שקנית מול מה שמותר ל-Pods להשתמש.") },
    { cmd: "kubectl get pdb -A -o custom-columns='NS:.metadata.namespace,NAME:.metadata.name,ALLOWED:.status.disruptionsAllowed'", what: b("ALLOWED = 0 blocks draining, and so blocks savings.", "ערך 0 ב-ALLOWED חוסם drain, ולכן גם חוסם חיסכון.") },
    { cmd: "kubectl get events -A --field-selector reason=Unconsolidatable", what: b("Karpenter explains why it kept a node.", "Karpenter מסביר למה הוא השאיר node.") }
  ],
  mnemonic: b("Requests, Replicas, Ratio, Remove, Reserve: five R's, in that order.", "חמש פעמים R, בסדר הזה: Requests, Replicas, Ratio, Remove, Reserve."),
  pitfalls: [
    b("<strong>Celebrating lower requests.</strong> The bill is per node. If the node count didn't change, you saved nothing yet.", "<strong>לחגוג requests נמוכים.</strong> החשבון הוא לפי node. אם מספר ה-nodes לא השתנה, עוד לא חסכת כלום."),
    b("<strong>Sizing by average usage.</strong> An average of 20% can hide a daily peak of 90%. Use percentiles and the peak of the whole month.", "<strong>לקבוע גודל לפי שימוש ממוצע.</strong> ממוצע של 20% יכול להסתיר שיא יומי של 90%. השתמש באחוזונים ובשיא של כל החודש."),
    b("<strong>Cutting the spare that was your disaster plan.</strong> \"Idle\" nodes may be what survives a zone failure. Write down the failure you plan for before you cut.", "<strong>לקצץ את הרזרבה שהייתה תוכנית החירום.</strong> nodes \"בטלים\" הם אולי מה ששורד נפילה של zone. כתוב לאיזו תקלה אתה מתכנן לפני שאתה מקצץ.")
  ],
  interview: [
    { q: b("A cluster runs at 15% CPU usage. What do you do?", "cluster רץ ב-15% שימוש ב-CPU. מה אתה עושה?"), a: b("First I find which gap it is. If requests are 90% of allocatable, the Pods over-ask: fix requests in steps, starting with the biggest. If requests are 40%, the nodes are the problem: look for what blocks consolidation, or a wrong memory-to-CPU ratio. I'd also check memory, because the cluster may be full on memory and the CPU is stranded. I agree on headroom with the service owners, change gradually with SLOs as the guard, confirm that nodes went away, and only then buy commitments.", "קודם מוצא איזה פער זה. אם ה-requests הם 90% מה-allocatable, ה-Pods מבקשים יותר מדי: מתקנים requests בצעדים, מהגדולים לקטנים. אם ה-requests הם 40%, הבעיה היא ב-nodes: מחפשים מה חוסם consolidation, או יחס שגוי בין זיכרון ל-CPU. בודק גם זיכרון, כי אולי ה-cluster מלא בזיכרון וה-CPU תקוע. מסכם על מרווח עם בעלי השירותים, משנה בהדרגה כשה-SLO הוא השומר, מוודא ש-nodes ירדו, ורק אז קונה התחייבויות.") },
    { q: b("How many nodes do you need?", "כמה nodes צריך?"), a: b("I divide total requests by what one node really offers after system reservations and DaemonSets, separately for CPU, memory and Pod count, and take the largest. Then I add the failure target: to lose one zone of three, that number must fit in two zones, so multiply by 1.5. Autoscaling covers growth, but not a zone failure at a moment when everybody in the region asks for machines.", "מחלק את סך ה-requests במה ש-node אחד באמת מציע אחרי שמירות המערכת וה-DaemonSets, בנפרד ל-CPU, לזיכרון ולמספר Pods, ולוקח את הגדול. אחר כך מוסיף את יעד התקלה: כדי לאבד zone אחד מתוך שלושה, המספר הזה צריך להיכנס בשני zones, אז כופלים ב-1.5. autoscaling מכסה גידול, אבל לא נפילה של zone ברגע שבו כל ה-region מבקש מכונות.") }
  ],
  quiz: [
    { q: b("Nodes show CPU requests at 45% and memory requests at 96%. New Pods are Pending. What's the best fix?", "ה-nodes מראים requests של 45% ב-CPU ו-96% בזיכרון. Pods חדשים ב-Pending. מה התיקון הטוב ביותר?"), options: [b("Compute-optimized machines", "מכונות compute-optimized"), b("Machines with more GiB per CPU", "מכונות עם יותר GiB לכל CPU"), b("Raise CPU requests", "להעלות requests של CPU"), b("Add a CPU limit", "להוסיף limit ל-CPU")], answer: 1, explain: b("Memory fills first and CPU is stranded. First check that the memory requests are honest, then change the shape.", "הזיכרון מתמלא קודם וה-CPU תקוע. קודם בדוק שה-requests של הזיכרון אמיתיים, ואז שנה צורה.") },
    { q: b("You cut requests by 40% and the bill is the same. Why?", "הורדת requests ב-40% והחשבון נשאר אותו דבר. למה?"), options: [b("Billing is per request", "החיוב הוא לפי requests"), b("The node count didn't go down", "מספר ה-nodes לא ירד"), b("Limits are still set", "עדיין מוגדרים limits"), b("HPA is off", "ה-HPA כבוי")], answer: 1, explain: b("You pay for machines. Look for what blocks consolidation.", "אתה משלם על מכונות. חפש מה חוסם consolidation.") },
    { q: b("Your Pods need 20 nodes. You must survive losing one of three zones without waiting for new machines. How many nodes?", "ה-Pods שלך צריכים 20 nodes. אתה חייב לשרוד אובדן של zone אחד מתוך שלושה בלי לחכות למכונות חדשות. כמה nodes?"), options: [b("20", "20"), b("21", "21"), b("30", "30"), b("60", "60")], answer: 2, explain: b("Two zones must hold 20, so 10 per zone, and 30 in three zones.", "שני zones צריכים להכיל 20, אז 10 לכל zone, ו-30 בשלושה zones.") },
    { q: b("What should come last?", "מה צריך לבוא אחרון?"), options: [b("Fixing requests", "תיקון requests"), b("Buying a Savings Plan", "קניית Savings Plan"), b("Choosing a node family", "בחירת משפחת nodes"), b("Removing empty nodes", "הסרת nodes ריקים")], answer: 1, explain: b("Commit to the floor that is left after cleanup, not to the waste.", "מתחייבים על הרצפה שנשארה אחרי הניקוי, לא על הבזבוז.") }
  ],
  playground: "scheduler",
  related: ["k8s-cost", "k8s-resources", "k8s-node-pools", "k8s-scaling-together", "cloud-commitments"]
});
const gke = (m) => .25 * Math.min(m, 4) + .2 * Math.max(0, Math.min(m, 8) - 4) + .1 * Math.max(0, Math.min(m, 16) - 8) + .06 * Math.max(0, Math.min(m, 128) - 16) + .02 * Math.max(0, m - 128) + .1;
V("k8s-cluster-rightsizing", {
  kind: "line", after: 4,
  t: b("The small-node tax", "המס של nodes קטנים"),
  intro: b("How much of a node's memory is left for your Pods, after the system reservation and one copy of every DaemonSet.", "כמה מהזיכרון של node נשאר ל-Pods שלך, אחרי מה שהמערכת שומרת ועותק אחד של כל DaemonSet."),
  params: [{ id: "d", label: b("DaemonSets per node (GiB)", "DaemonSets לכל node (GiB)"), min: 0, max: 3, step: .25, val: 1.5 }],
  x: { label: b("Node memory, GiB (log scale)", "הזיכרון של ה-node, GiB (סקאלה לוגריתמית)"), min: 4, max: 256, log: true, ticks: [4, 8, 16, 32, 64, 128, 256], fmt: (x) => String(Math.round(x)) },
  y: { label: b("Memory left for your Pods", "הזיכרון שנשאר ל-Pods שלך"), min: 0, max: 1, ticks: [0, .25, .5, .75, 1], fmt: (x) => Math.round(x * 100) + "%" },
  series: [{ n: b("After system and DaemonSets", "אחרי המערכת וה-DaemonSets"), f: (m, p) => Math.max(0, (m - gke(m) - p.d) / m) }, { n: b("After the system only", "אחרי המערכת בלבד"), f: (m) => (m - gke(m)) / m }],
  table: [4, 8, 16, 32, 64, 128],
  note: b("System part: the tiered GKE formula (25% of the first 4 GiB, 20% of the next 4, 10% of the next 8, 6% up to 128, then 2%) plus 100 MiB for eviction. Newer GKE versions reserve less, and AKS and EKS use other formulas. The shape is the same.", "החלק של המערכת: הנוסחה המדורגת של GKE (25% מ-4 GiB הראשונים, 20% מה-4 הבאים, 10% מה-8 הבאים, 6% עד 128, ואז 2%) ועוד 100 MiB ל-eviction. גרסאות GKE חדשות שומרות פחות, וב-AKS וב-EKS יש נוסחאות אחרות. צורת העקומה זהה.")
});

// ------------------------------------------------------------------ 3. quota vs capacity vs billing
const Q_CHECK = pre(`
# Azure: used and limit, per VM family and for the whole region (in vCPUs)
az vm list-usage -l westeurope -o table
# Azure: is this size offered to my subscription, and in which zones?
az vm list-skus -l westeurope --size Standard_D8s_v5 --zone -o table
# AWS: running On-Demand Standard instances (in vCPUs)
aws service-quotas get-service-quota --service-code ec2 --quota-code L-1216C47A
# GCP: regional quotas
gcloud compute regions describe europe-west1 --flatten="quotas[]" \\
  --format="table(quotas.metric,quotas.usage,quotas.limit)"
`);
INFRA.lessons.push({
  id: "cloud-quota-capacity", track: "cloud", order: 75, icon: "🎟️", level: 2, minutes: 12,
  title: b("Quota, Capacity and Billing: Three Different Questions", "Quota, Capacity ו-Billing: שלוש שאלות שונות"),
  tldr: b("Quota is permission, capacity is physical hardware, billing is what you actually created. You don't pay for unused quota, and an approved quota doesn't promise that a machine exists. Only a capacity reservation holds machines for you, and it costs the same whether you use it or not.",
          "Quota הוא הרשאה, capacity הוא חומרה פיזית, ו-billing הוא מה שבאמת יצרת. לא משלמים על quota לא מנוצל, ו-quota מאושר לא מבטיח שיש מכונה פנויה. רק capacity reservation שומר לך מכונות, והוא עולה אותו דבר גם אם לא השתמשת."),
  intro: b(`<p>A big launch starts at nine. The cluster runs 20 nodes, the pool's maximum is 100, and the quota for 100 nodes was approved last week. At nine-fifteen the autoscaler asks for 40 more machines, and nothing arrives. "But we have quota", somebody says.</p>
<p>They do, and it answers a different question. By the end you'll be able to tell from the error what stopped you, calculate the quota you really need, and decide what is worth reserving.</p>`,
    `<p>השקה גדולה מתחילה בתשע. ב-cluster רצים 20 nodes, המקסימום של ה-pool הוא 100, וה-quota ל-100 nodes אושר בשבוע שעבר. בתשע ורבע ה-autoscaler מבקש עוד 40 מכונות, ושום דבר לא מגיע. "אבל יש לנו quota", מישהו אומר.</p>
<p>נכון, וזו תשובה לשאלה אחרת. בסוף תוכל להבין מהשגיאה מה עצר אותך, לחשב כמה quota אתה באמת צריך, ולהחליט על מה שווה לשמור מקום מראש.</p>`),
  analogy: b("A credit limit of 10,000 doesn't cost you anything, and it doesn't put a car in the dealer's yard. Quota is the limit on the card. Capacity is whether the car is in stock today. Billing starts when you take the keys. A reservation is paying the dealer every month to keep a car with your name on it.",
             "מסגרת אשראי של 10,000 לא עולה לך כלום, וגם לא מכניסה רכב למגרש של הסוכנות. Quota הוא המסגרת של הכרטיס. Capacity הוא האם הרכב נמצא היום במלאי. Billing מתחיל כשלקחת את המפתחות. Reservation הוא תשלום חודשי לסוכנות כדי שתשמור רכב עם השם שלך."),
  sections: [
    sec("Three questions, three answers", "שלוש שאלות, שלוש תשובות",
      `<p><strong>Quota</strong> is permission, <strong>capacity</strong> is physical hardware, and <strong>billing</strong> is what you created:</p>
<table><tr><th></th><th>Quota</th><th>Capacity</th><th>Billing</th></tr><tr><td>The question</td><td>May I create it?</td><td>Does the provider have one now, here?</td><td>Did I create it?</td></tr><tr><td>Scope</td><td>Subscription, account or project, per region</td><td>Machine type in one zone, this minute</td><td>Each resource, per second or hour</td></tr><tr><td>Costs money?</td><td>No</td><td>Only if you reserve it</td><td>Yes</td></tr><tr><td>Who fixes it</td><td>You, with a request</td><td>The provider, or you with another size or zone</td><td>You, by deleting</td></tr></table>
<p>In our story, 100 nodes are allowed and 20 are running. You pay for 20. The other 80 are neither billed nor waiting for you anywhere.</p>
<p>So an approved quota doesn't put a machine aside. But the permission still has to be right, and the number is easy to get wrong.</p>`,
      `<p><strong>quota</strong> הוא הרשאה, <strong>capacity</strong> הוא חומרה פיזית, ו-<strong>billing</strong> הוא החיוב על מה שיצרת:</p>
<table><tr><th></th><th>Quota</th><th>Capacity</th><th>Billing</th></tr><tr><td>השאלה</td><td>מותר לי ליצור?</td><td>יש לספק אחת עכשיו, כאן?</td><td>יצרתי?</td></tr><tr><td>התחום</td><td>subscription, account או project, לכל region</td><td>סוג מכונה ב-zone אחד, ברגע הזה</td><td>כל משאב, לפי שנייה או שעה</td></tr><tr><td>עולה כסף?</td><td>לא</td><td>רק אם שומרים אותו</td><td>כן</td></tr><tr><td>מי פותר</td><td>אתה, עם בקשה</td><td>הספק, או אתה עם גודל או zone אחר</td><td>אתה, עם מחיקה</td></tr></table>
<p>בסיפור שלנו מותרים 100 nodes ורצים 20. אתה משלם על 20. ה-80 האחרים לא מחויבים, וגם לא מחכים לך בשום מקום.</p>
<p>כלומר quota מאושר לא שומר מכונה בצד. אבל גם ההרשאה צריכה להיות נכונה, ובמספר הזה קל לטעות.</p>`),
    sec("Quota counts vCPUs, not nodes", "Quota סופר vCPU, לא nodes",
      `<p>People plan in nodes, and the cloud counts processors. In Azure there are two limits at once, per region: one for the VM family and one for all vCPUs together. A deployment must pass both. Here is the calculation for our 100 nodes, including the temporary nodes that an upgrade adds (surge):</p>
<pre>100 nodes of Standard_D8s_v5   = 100 x 8 = 800 vCPU
+ upgrade with 33% max surge   =  33 x 8 = 264 vCPU
quota you need                 = 1,064 vCPU  (family AND regional total)</pre>
<p>With 800 vCPU, the first upgrade at full size would have failed. Each cloud also has its own rule to remember:</p>
<ul>
<li><strong>Azure:</strong> a stopped, deallocated VM isn't billed for compute but <em>still uses quota</em>. Delete it to get the quota back.</li>
<li><strong>AWS:</strong> On-Demand limits are in vCPUs per group of families, per region. Spot has separate limits.</li>
<li><strong>GCP:</strong> CPUs per region, and many newer machine families have their own quota.</li>
</ul>
<p>Other quotas can stop you first: public IPs, disks, load balancers, or plain IP addresses in the subnet, which aren't a quota at all. These commands show what you've used and what the limit is:</p>
${Q_CHECK}
<p>The second command also tells you whether the size is offered to you at all. Suppose all of this is fine and the nodes still don't come. What then?</p>`,
      `<p>אנשים מתכננים ב-nodes, והענן סופר מעבדים. ב-Azure יש שתי מגבלות בבת אחת, לכל region: אחת למשפחת ה-VM ואחת לכל ה-vCPU יחד. ה-deployment חייב לעבור את שתיהן. הנה החישוב ל-100 ה-nodes שלנו, כולל ה-nodes הזמניים ששדרוג מוסיף (surge):</p>
<pre>100 nodes of Standard_D8s_v5   = 100 x 8 = 800 vCPU
+ upgrade with 33% max surge   =  33 x 8 = 264 vCPU
quota you need                 = 1,064 vCPU  (family AND regional total)</pre>
<p>עם 800 vCPU, השדרוג הראשון בגודל מלא היה נכשל. לכל ענן יש גם כלל משלו שכדאי לזכור:</p>
<ul>
<li><strong>Azure:</strong> על VM במצב deallocated לא משלמים compute, אבל הוא <em>עדיין תופס quota</em>. מחק אותו כדי לקבל את ה-quota בחזרה.</li>
<li><strong>AWS:</strong> מגבלות On-Demand נמדדות ב-vCPU לכל קבוצת משפחות, לכל region. ל-Spot יש מגבלות נפרדות.</li>
<li><strong>GCP:</strong> מספר CPUs לכל region, ולהרבה משפחות מכונות חדשות יש quota משלהן.</li>
</ul>
<p>מגבלות אחרות יכולות לעצור אותך קודם: כתובות IP ציבוריות, דיסקים, load balancers, או סתם כתובות ב-subnet, שזה בכלל לא quota. הפקודות האלה מראות בכמה השתמשת ומה המגבלה:</p>
${Q_CHECK}
<p>הפקודה השנייה גם אומרת אם הגודל הזה בכלל מוצע לך. נניח שהכול תקין וה-nodes עדיין לא מגיעים. מה אז?</p>`),
    sec("The error tells you which one it is", "השגיאה מגלה איזו בעיה זו",
      `<p>Then read the error, because each cloud uses different words for "you may not" and "we don't have any":</p>
<table><tr><th></th><th>Quota: ask for more</th><th>Capacity: go elsewhere</th></tr><tr><td>Azure</td><td><code>QuotaExceeded</code></td><td><code>AllocationFailed</code>, <code>ZonalAllocationFailed</code>, <code>SkuNotAvailable</code></td></tr><tr><td>AWS</td><td><code>VcpuLimitExceeded</code></td><td><code>InsufficientInstanceCapacity</code></td></tr><tr><td>GCP</td><td><code>QUOTA_EXCEEDED</code></td><td><code>ZONE_RESOURCE_POOL_EXHAUSTED</code></td></tr></table>
<p>In Kubernetes both look the same at first: Pods stay Pending and the node count doesn't grow. Read the autoscaler's events, or the activity log of the scale set, before you open a ticket. A quota request doesn't help when the zone is out of machines.</p>
<p>In our launch the log says <code>ZonalAllocationFailed</code>, so the way out is another zone or a similar machine size. Could you have made sure of the machines in advance?</p>`,
      `<p>אז קוראים את השגיאה, כי כל ענן משתמש במילים שונות ל"אסור לך" ול"אין לנו":</p>
<table><tr><th></th><th>Quota: לבקש עוד</th><th>Capacity: ללכת למקום אחר</th></tr><tr><td>Azure</td><td><code>QuotaExceeded</code></td><td><code>AllocationFailed</code>, <code>ZonalAllocationFailed</code>, <code>SkuNotAvailable</code></td></tr><tr><td>AWS</td><td><code>VcpuLimitExceeded</code></td><td><code>InsufficientInstanceCapacity</code></td></tr><tr><td>GCP</td><td><code>QUOTA_EXCEEDED</code></td><td><code>ZONE_RESOURCE_POOL_EXHAUSTED</code></td></tr></table>
<p>ב-Kubernetes שתיהן נראות אותו דבר בהתחלה: Pods נשארים ב-Pending ומספר ה-nodes לא גדל. קרא את האירועים של ה-autoscaler, או את ה-activity log של ה-scale set, לפני שאתה פותח פנייה. בקשת quota לא עוזרת כשב-zone נגמרו המכונות.</p>
<p>בהשקה שלנו כתוב ב-log <code>ZonalAllocationFailed</code>, ולכן הפתרון הוא zone אחר או גודל מכונה דומה. האם אפשר היה להבטיח את המכונות מראש?</p>`),
    sec("Guaranteeing capacity, and what it costs", "להבטיח capacity, וכמה זה עולה",
      `<p>Yes, with a reservation. But several products sound like one, so ask two questions about each:</p>
<table><tr><th></th><th>Holds machines?</th><th>Lowers the price?</th></tr><tr><td>On-demand capacity reservation (all three clouds)</td><td><strong>Yes</strong></td><td>No. The normal price, used or not</td></tr><tr><td>Savings Plan, committed use, regional Reserved Instance</td><td>No</td><td><strong>Yes</strong></td></tr><tr><td>AWS zonal Reserved Instance</td><td>Yes, in that zone</td><td>Yes</td></tr></table>
<p>The two kinds can be combined, since discounts generally apply to reserved capacity as well.</p>
<p>A reservation also <strong>uses quota</strong>, and creating one can fail if there's no capacity at that moment, so don't leave it to the last evening. In AKS it must be attached to the pool: <code>az aks nodepool add ... --crg-id &lt;id&gt;</code>, with a user-assigned identity on the cluster.</p>
<blockquote>💡 Real world: people buy Reserved Instances and believe they bought a guarantee. In most cases they bought a discount. Before a big launch, ask: "what exactly is holding these machines for us?"</blockquote>
<p>You can't reserve everything, because you'd pay for all of it all the time. So what is a sensible plan?</p>`,
      `<p>כן, עם reservation. אבל כמה מוצרים נשמעים דומים, אז שאל על כל אחד שתי שאלות:</p>
<table><tr><th></th><th>שומר מכונות?</th><th>מוריד מחיר?</th></tr><tr><td>On-demand capacity reservation (בשלושת העננים)</td><td><strong>כן</strong></td><td>לא. המחיר הרגיל, גם בלי שימוש</td></tr><tr><td>Savings Plan, committed use, Reserved Instance אזורי</td><td>לא</td><td><strong>כן</strong></td></tr><tr><td>Reserved Instance של zone ב-AWS</td><td>כן, באותו zone</td><td>כן</td></tr></table>
<p>אפשר לשלב בין שני הסוגים, כי ההנחות חלות בדרך כלל גם על קיבולת שמורה.</p>
<p>גם reservation <strong>תופס quota</strong>, והיצירה שלו יכולה להיכשל אם אין קיבולת באותו רגע, אז אל תשאיר אותו לערב האחרון. ב-AKS צריך לחבר אותו ל-pool: <code>az aks nodepool add ... --crg-id &lt;id&gt;</code>, עם user-assigned identity על ה-cluster.</p>
<blockquote>💡 מהשטח: אנשים קונים Reserved Instances ובטוחים שקנו הבטחה. ברוב המקרים הם קנו הנחה. לפני השקה גדולה שאל: "מה בדיוק שומר לנו את המכונות האלה?"</blockquote>
<p>אי אפשר לשמור הכול, כי אז משלמים על הכול כל הזמן. אז מה תוכנית סבירה?</p>`),
    sec("Why the provider lets you keep it, and how to plan", "למה הספק משאיר לך את זה, ואיך לתכנן",
      `<p>Unused quota costs the provider nothing, because no hardware stands behind it. It exists to stop runaway scripts and fraud, and to help forecast demand. But it isn't yours forever: Azure's documentation says Microsoft may raise or lower adjustable quotas by usage, including quota that isn't used.</p>
<p>So check it before every big event, in this order:</p>
<ol>
<li><strong>Calculate the real peak:</strong> maximum nodes, plus surge, plus the extra nodes after losing a zone or a region, in vCPUs.</li>
<li><strong>Ask early.</strong> Small increases are often automatic; large ones and GPUs can take days or be refused.</li>
<li><strong>Alert at 80%</strong> of quota, and check the disaster recovery region too. Its quota is often still the default.</li>
<li><strong>Be flexible:</strong> several machine types and all zones. It's the cheapest protection against missing capacity.</li>
<li><strong>Reserve only</strong> what must start on time.</li>
</ol>
<p>For the launch, steps 4 and 5 were missing: several machine types in all zones, and a reservation for the critical nodes. When someone says "we have quota", you now have the next question ready: and who has the machines?</p>
<p>Next: letting the cluster choose machine types, in <a href="#/lesson/k8s-node-autoprovisioning">node autoprovisioning</a>, or the products that lower the price, in <a href="#/lesson/cloud-commitments">commitments and pricing models</a>.</p>`,
      `<p>quota לא מנוצל לא עולה לספק כלום, כי לא עומדת מאחוריו חומרה. הוא קיים כדי לעצור סקריפטים שיצאו משליטה והונאות, וכדי לעזור לחזות ביקוש. אבל הוא לא שלך לנצח: בתיעוד של Azure כתוב ש-Microsoft רשאית להעלות או להוריד quotas לפי השימוש, כולל quota שלא מנוצל.</p>
<p>לכן בודקים אותו לפני כל אירוע גדול, בסדר הזה:</p>
<ol>
<li><strong>חשב את השיא האמיתי:</strong> מקסימום nodes, ועוד surge, ועוד ה-nodes הנוספים אחרי אובדן zone או region, ב-vCPU.</li>
<li><strong>בקש מוקדם.</strong> הגדלות קטנות הן הרבה פעמים אוטומטיות. גדולות, ו-GPU, יכולות לקחת ימים או להידחות.</li>
<li><strong>הגדר alert ב-80%</strong> מה-quota, ובדוק גם את ה-region של ה-disaster recovery. הרבה פעמים ה-quota שם עדיין ברירת המחדל.</li>
<li><strong>היה גמיש:</strong> כמה סוגי מכונות וכל ה-zones. זו ההגנה הזולה ביותר מפני מחסור.</li>
<li><strong>שמור רק</strong> את מה שחייב לעלות בזמן.</li>
</ol>
<p>בהשקה היו חסרים צעדים 4 ו-5: כמה סוגי מכונות בכל ה-zones, ו-reservation ל-nodes הקריטיים. כשמישהו אומר "יש לנו quota", השאלה הבאה כבר מוכנה אצלך: ולמי יש את המכונות?</p>
<p>להמשך: איך ה-cluster בוחר לבד סוגי מכונות, בשיעור על <a href="#/lesson/k8s-node-autoprovisioning">Node Autoprovisioning</a>, או המוצרים שמורידים את המחיר, בשיעור על <a href="#/lesson/cloud-commitments">התחייבויות ומודלי תמחור</a>.</p>`)
  ],
  handsOn: [
    { cmd: "az vm list-usage -l westeurope --query \"[?contains(localName,'Dsv5') || contains(localName,'Total Regional')]\" -o table", what: b("Both Azure limits: the family and the region.", "שתי המגבלות של Azure: המשפחה וה-region.") },
    { cmd: "aws service-quotas list-service-quotas --service-code ec2 --query \"Quotas[?contains(QuotaName,'On-Demand')].[QuotaName,Value]\" --output table", what: b("AWS vCPU limits for On-Demand instances in this region.", "מגבלות ה-vCPU ל-On-Demand ב-AWS, ב-region הזה.") },
    { cmd: "kubectl get events -A --sort-by=.lastTimestamp | grep -iE 'scale|capacity|quota'", what: b("Why didn't the node arrive?", "למה ה-node לא הגיע?") }
  ],
  mnemonic: b("Quota: may I? Capacity: can they? Billing: did I?", "ה-quota שואל אם מותר לי, ה-capacity שואל אם יש להם, וה-billing שואל אם לקחתי."),
  pitfalls: [
    b("<strong>Quota exactly equal to the maximum.</strong> The upgrade needs surge nodes and stops.", "<strong>quota ששווה בדיוק למקסימום.</strong> השדרוג צריך nodes של surge ונעצר."),
    b("<strong>A DR plan without quota.</strong> The failover region allows 10 vCPUs, and you find out during the incident.", "<strong>תוכנית DR בלי quota.</strong> ה-region החלופי מרשה 10 vCPU, ואתה מגלה את זה באמצע התקלה."),
    b("<strong>A forgotten reservation.</strong> It's billed at the full price with nothing running on it. Alert on unused reserved capacity.", "<strong>reservation שנשכח.</strong> הוא מחויב במחיר מלא כשכלום לא רץ עליו. הגדר alert על קיבולת שמורה שלא מנוצלת.")
  ],
  interview: [
    { q: b("You have quota for 100 nodes, 20 are running, and scaling to 60 fails. What do you check?", "יש לך quota ל-100 nodes, רצים 20, וההגדלה ל-60 נכשלת. מה אתה בודק?"), a: b("The error first, because it splits the problem. If it's quota: perhaps the family has room but the regional total doesn't, or other workloads and stopped VMs in the subscription use it. If it's capacity: that size is missing in the zone, so I try other zones and similar sizes. If there's no cloud error at all: the pool's maximum, or free IP addresses in the subnet. In the long run I'd allow several machine types, and reserve capacity for what is critical.", "קודם את השגיאה, כי היא מחלקת את הבעיה. אם זה quota: אולי יש מקום במשפחה אבל לא בסך של ה-region, או ש-workloads אחרים ו-VMs כבויים ב-subscription תופסים אותו. אם זה capacity: הגודל הזה חסר ב-zone, אז מנסה zones אחרים וגדלים דומים. אם אין בכלל שגיאה מהענן: המקסימום של ה-pool, או כתובות IP פנויות ב-subnet. לטווח הארוך הייתי מאפשר כמה סוגי מכונות, ושומר קיבולת למה שקריטי.") },
    { q: b("Is unused quota wasteful?", "האם quota לא מנוצל הוא בזבוז?"), a: b("Not in money: it's free. But a very large quota removes a safety net, because a bug in autoscaling can create hundreds of machines before anyone notices. So I keep quota above the calculated peak with some margin, and put the cost protection elsewhere: pool maximums, Karpenter limits and budget alerts.", "לא בכסף: הוא חינם. אבל quota גדול מאוד מסיר רשת ביטחון, כי באג ב-autoscaling יכול ליצור מאות מכונות לפני שמישהו שם לב. לכן מחזיק quota מעל השיא המחושב עם קצת מרווח, ושם את ההגנה על העלות במקומות אחרים: מקסימום ל-pools, limits ב-Karpenter ו-budget alerts.") }
  ],
  quiz: [
    { q: b("Quota for 100 nodes, 20 running, no reservations. What do you pay for?", "יש quota ל-100 nodes, רצים 20, אין reservations. על מה אתה משלם?"), options: [b("100 nodes", "100 nodes"), b("20 nodes", "20 nodes"), b("20 nodes plus a fee for the other 80", "20 nodes ועוד עמלה על 80 האחרים"), b("Nothing until you reach 100", "כלום עד שמגיעים ל-100")], answer: 1, explain: b("Quota is free. You pay for what you created.", "ה-quota חינם. אתה משלם על מה שיצרת.") },
    { q: b("You deallocate 10 Azure VMs. What happens?", "עשית deallocate ל-10 VMs ב-Azure. מה קורה?"), options: [b("Compute billing stops and the quota is freed", "החיוב על compute נפסק וה-quota משתחרר"), b("Compute billing stops, but they still use quota", "החיוב על compute נפסק, אבל הם עדיין תופסים quota"), b("Billing continues", "החיוב ממשיך"), b("The VMs are deleted", "ה-VMs נמחקים")], answer: 1, explain: b("Azure counts allocated and deallocated cores. The disks are still billed, too.", "Azure סופר גם ליבות במצב deallocated. גם על הדיסקים ממשיכים לשלם.") },
    { q: b("AWS returns InsufficientInstanceCapacity. What helps right now?", "AWS מחזיר InsufficientInstanceCapacity. מה עוזר עכשיו?"), options: [b("A quota increase", "הגדלת quota"), b("Another instance type or zone", "סוג instance אחר או zone אחר"), b("A Savings Plan", "Savings Plan"), b("A bigger subnet", "subnet גדול יותר")], answer: 1, explain: b("The machines aren't there. Permission isn't the problem.", "המכונות לא שם. הבעיה היא לא ההרשאה.") },
    { q: b("Which one guarantees that machines will be there?", "מה מבטיח שהמכונות יהיו שם?"), options: [b("A high quota", "quota גבוה"), b("A Savings Plan", "Savings Plan"), b("An on-demand capacity reservation", "on-demand capacity reservation"), b("A high maxCount on the pool", "maxCount גבוה ב-pool")], answer: 2, explain: b("Only the reservation holds hardware, and you pay for it even when it's idle.", "רק ה-reservation שומר חומרה, ומשלמים עליו גם כשהוא לא בשימוש.") }
  ],
  related: ["k8s-node-pools", "k8s-node-autoprovisioning", "cloud-commitments", "cloud-spot-instances"]
});
V("cloud-quota-capacity", {
  kind: "scene", h: 270,
  t: b("Three gates between \"scale to 60\" and a running node", "שלושה שערים בין \"הגדל ל-60\" לבין node רץ"),
  nodes: { a: [85, 80, "Autoscaler", "20 to 60 nodes"], q: [270, 80, "Quota", "160/800 vCPU", { w: 140 }], c: [455, 80, "Capacity", "Zone 1", { w: 140 }], n: [635, 80, "Nodes", "20", { w: 120 }], z: [455, 205, "Capacity", "Zone 2", { w: 140 }], m: [635, 205, "Bill", "20 nodes", { w: 120 }] },
  links: [["a", "q"], ["q", "c"], ["c", "n"], ["q", "z"], ["z", "n"], ["n", "m"]],
  steps: [
    { hot: ["q", "m"], say: b("The quota is 800 vCPU, which is 100 nodes of 8. You run 20 and pay for 20.", "ה-quota הוא 800 vCPU, כלומר 100 nodes של 8. רצים 20, ואתה משלם על 20.") },
    { go: "a>q", say: b("The autoscaler asks for 40 more. Gate one, permission: 480 of 800, approved.", "ה-autoscaler מבקש עוד 40. שער ראשון, הרשאה: 480 מתוך 800, מאושר."), set: { q: "480/800 vCPU" } },
    { go: "q>c", drop: true, say: b("Gate two, hardware: zone 1 has no free machines of this size. The quota was fine, and it still failed.", "שער שני, חומרה: ב-zone 1 אין מכונות פנויות בגודל הזה. ה-quota היה תקין, וזה עדיין נכשל."), pkt: "ZonalAllocationFailed" },
    { go: "q>z", say: b("Flexibility helps: the same request in another zone, or with a similar size.", "גמישות עוזרת: אותה בקשה ב-zone אחר, או עם גודל דומה.") },
    { go: ["z>n", "n>m"], say: b("The machines exist, and only now do you start paying for them.", "המכונות קיימות, ורק עכשיו אתה מתחיל לשלם עליהן."), set: { n: "60", m: "60 nodes" } },
    { hot: ["c", "m"], say: b("A capacity reservation would have kept machines for you in zone 1. Then the bill runs even while they're idle.", "עם capacity reservation היו שומרים לך מכונות ב-zone 1. אבל אז החשבון רץ גם כשהן לא בשימוש."), set: { c: "reserved" } }
  ]
});

G("Node pool", "kubernetes", "k8s-node-pools", "A group of identical nodes managed as one: machine type, labels, taints and a count. Called a node group in EKS.", "קבוצה של nodes זהים שמנוהלת כיחידה אחת: סוג מכונה, labels, taints וכמות. ב-EKS זה נקרא node group.", ["node pools", "node group", "node groups"]);
G("System node pool", "kubernetes", "k8s-node-pools", "The AKS pool for critical components such as CoreDNS. Every AKS cluster needs at least one.", "ה-pool ב-AKS לרכיבים קריטיים כמו CoreDNS. כל cluster של AKS צריך לפחות אחד.");
G("Surge node", "kubernetes", "k8s-node-pools", "A temporary extra node added during an upgrade, so Pods have somewhere to move. It needs free quota and IPs.", "node זמני שנוסף בזמן שדרוג כדי לתת ל-Pods מקום לעבור אליו. הוא צריך quota וכתובות IP פנויות.", ["max surge", "surge nodes"]);
G("Allocatable", "kubernetes", "k8s-cluster-rightsizing", "What a node offers to Pods: its capacity minus the reservations for the system, the kubelet and eviction.", "מה ש-node מציע ל-Pods: הקיבולת שלו פחות מה ששמור למערכת, ל-kubelet ול-eviction.");
G("Stranded capacity", "kubernetes", "k8s-cluster-rightsizing", "CPU or memory you pay for that no Pod can use, because the node ran out of the other resource first.", "CPU או זיכרון שאתה משלם עליהם ואף Pod לא יכול לנצל, כי המשאב השני ב-node נגמר קודם.");
G("Quota", "cloud", "cloud-quota-capacity", "The most you may create of a resource, per account and region. It's permission: not hardware, and not billed.", "הכמות המרבית שמותר לך ליצור ממשאב, לכל חשבון ו-region. זו הרשאה: לא חומרה, ולא מחויבת.");
G("Capacity reservation", "cloud", "cloud-quota-capacity", "Physical machines held for you in a zone. Billed at the normal price even when nothing runs on them.", "מכונות פיזיות ששמורות לך ב-zone. מחויבות במחיר הרגיל גם כשכלום לא רץ עליהן.", ["capacity reservations"]);
})();
