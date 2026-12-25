window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };

/* =========================================================================
   Cloud cost & operations, part 2: spot in production, commitments & ARM,
   data transfer costs, object storage at scale, engineer access to prod
   ========================================================================= */

(function () {
const t = (en, he) => ({ en, he });
const c = (enL, heL, next, score, enF, heF) => ({ label: t(enL, heL), next, score, feedback: t(enF, heF) });

/* ---------------------------------------------------------------- 1. Spot */
window.INFRA.lessons.push({
  id: "cloud-spot-instances",
  track: "cloud",
  order: 70,
  icon: "🎰",
  level: 3,
  minutes: 16,
  title: t("Spot / Preemptible Instances in Production", "Spot ו-Preemptible ב-production"),
  tldr: t(
    "Spot capacity is 60-90% cheaper because the cloud can take it back with 2 minutes' notice on AWS and ~30 seconds on GCP/Azure. It works in production when the workload is stateless or checkpointed, the fleet is diversified across many instance types and AZs, allocation is capacity-aware, termination is handled gracefully, and on-demand is a guaranteed fallback.",
    "קיבולת Spot זולה ב-60-90% כי הענן יכול לקחת אותה בחזרה עם התראה של 2 דקות ב-AWS ובערך 30 שניות ב-GCP וב-Azure. זה עובד ב-production כשה-workload הוא stateless או עושה checkpoint, כשמפזרים את ה-fleet על הרבה סוגי instance ו-AZs, כשה-allocation מתחשב בקיבולת, כשמטפלים ב-termination בצורה מסודרת, וכש-on-demand מחכה כ-fallback מובטח."
  ),
  intro: {
    en: `<p>Your compute bill is $8,410 a month, and somebody from finance found out that the same machines are sold for less than half the price. The catch is in the small print: the cloud can take each of them back, with two minutes' notice on AWS and thirty seconds elsewhere.</p>
<p>Is that acceptable for production? For a lot of it, yes, if you prepare. In this lesson we'll choose machines that are less likely to be taken, let Kubernetes replace them when they are, and shut a Pod down properly before the clock runs out. By the end you'll be able to say which of your workloads can move to spot, and how much you'll really save.</p>`,
    he: `<p>חשבון ה-compute שלך הוא $8,410 לחודש, ומישהו מהכספים גילה שאותן מכונות נמכרות בפחות מחצי המחיר. הקאץ' נמצא באותיות הקטנות: הענן יכול לקחת כל אחת מהן בחזרה, עם התראה של שתי דקות ב-AWS ושל שלושים שניות באחרים.</p>
<p>האם זה מתאים ל-production? לחלק גדול ממנו כן, אם מתכוננים. בשיעור הזה נבחר מכונות שיש פחות סיכוי שייקחו, ניתן ל-Kubernetes להחליף אותן כשזה קורה, ונכבה Pod כמו שצריך לפני שהזמן נגמר. בסוף תדע לומר אילו workloads שלך יכולים לעבור ל-Spot, וכמה באמת תחסוך.</p>`
  },
  analogy: t(
    "Spot is flying standby. The seat is a fraction of the price, but if a full-fare passenger shows up you're off the plane — politely, with a two-minute warning. Smart standby travellers list themselves on ten flights to three cities, carry only hand luggage (no local state), and keep a full-price ticket in their pocket for the one trip that can't slip.",
    "Spot זה לטוס standby. המושב עולה חלק קטן מהמחיר, אבל אם מגיע נוסע שמשלם מחיר מלא — מורידים אותך מהמטוס, בנימוס, עם התראה של שתי דקות. נוסע standby חכם נרשם לעשר טיסות לשלוש ערים, לוקח רק תיק יד (בלי state מקומי), ושומר בכיס כרטיס במחיר מלא לנסיעה האחת שאסור לפספס."
  ),
  sections: [
    {
      h: { en: "What you're really buying", he: "מה אתה באמת קונה" },
      body: {
        en: `<p>Spot is the provider's <strong>unused capacity</strong>. It's sold at a discount, on the condition that it can be reclaimed when on-demand customers need it. There's no bidding anymore (AWS dropped it in 2017), and the price moves slowly with supply and demand. So the real risk is not the price, it's the <strong>interruption</strong>.</p>
<p>The three clouds differ mainly in how much time they give you, and in where the warning appears:</p>
<table>
<tr><th></th><th>AWS EC2 Spot</th><th>GCP Spot VMs</th><th>Azure Spot VMs</th></tr>
<tr><td>Typical discount</td><td>up to ~90% (usually 60-80%)</td><td>60-91%</td><td>up to ~90%</td></tr>
<tr><td>Notice</td><td><strong>2 minutes</strong> (+ earlier "rebalance recommendation")</td><td><strong>30 seconds</strong> (ACPI soft-off)</td><td><strong>30 seconds</strong> (Scheduled Events: <code>Preempt</code>)</td></tr>
<tr><td>Signal</td><td>IMDS <code>/latest/meta-data/spot/instance-action</code>, EventBridge "EC2 Spot Instance Interruption Warning"</td><td>Metadata <code>instance/preempted</code>, shutdown script</td><td>IMDS <code>/metadata/scheduledevents</code></td></tr>
<tr><td>On reclaim</td><td>terminate (default), stop or hibernate</td><td>stop or delete</td><td>deallocate or delete (eviction policy)</td></tr>
<tr><td>Max runtime</td><td>none</td><td>none (legacy "preemptible" had 24 h)</td><td>none</td></tr>
</table>
<p>How often does it happen? That depends very much on the pool. A "pool" is <em>instance type × AZ</em>, so <code>m6i.xlarge</code> in <code>use1-az1</code> and in <code>use1-az2</code> are two pools with independent capacity. The AWS <strong>Spot Instance Advisor</strong> shows a historical range for each instance type and region (&lt;5%, 5-10% … &gt;20% per month).</p>
<blockquote>💡 Real world: interruptions come in waves. When a big customer launches thousands of on-demand <code>c6i</code> in one AZ, every spot <code>c6i</code> there can be reclaimed within minutes. If your whole fleet is one pool, you lose all of it at once. That's a design bug, not bad luck.</blockquote>
<p>So the first thing to design is the choice of pools.</p>`,
        he: `<p>Spot הוא <strong>הקיבולת הפנויה</strong> של הספק. היא נמכרת בהנחה, בתנאי שאפשר לקחת אותה בחזרה כשלקוחות on-demand צריכים אותה. כבר אין מכרזים (AWS ביטלו אותם ב-2017), והמחיר זז לאט לפי היצע וביקוש. לכן הסיכון האמיתי הוא לא המחיר אלא ה-<strong>interruption</strong>.</p>
<p>שלושת העננים נבדלים בעיקר בכמה זמן הם נותנים לך, ובמקום שבו ההתראה מופיעה:</p>
<table>
<tr><th></th><th>AWS EC2 Spot</th><th>GCP Spot VMs</th><th>Azure Spot VMs</th></tr>
<tr><td>הנחה טיפוסית</td><td>עד ~90% (בדרך כלל 60-80%)</td><td>60-91%</td><td>עד ~90%</td></tr>
<tr><td>התראה</td><td><strong>2 דקות</strong> (+ "rebalance recommendation" מוקדם יותר)</td><td><strong>30 שניות</strong> (ACPI soft-off)</td><td><strong>30 שניות</strong> (Scheduled Events: <code>Preempt</code>)</td></tr>
<tr><td>איך יודעים</td><td>IMDS <code>/latest/meta-data/spot/instance-action</code>, EventBridge "EC2 Spot Instance Interruption Warning"</td><td>Metadata <code>instance/preempted</code>, shutdown script</td><td>IMDS <code>/metadata/scheduledevents</code></td></tr>
<tr><td>מה קורה בלקיחה</td><td>terminate (ברירת מחדל), stop או hibernate</td><td>stop או delete</td><td>deallocate או delete (eviction policy)</td></tr>
<tr><td>זמן ריצה מקסימלי</td><td>אין</td><td>אין (ל-"preemptible" הישן היה 24 שעות)</td><td>אין</td></tr>
</table>
<p>באיזו תדירות זה קורה? זה תלוי מאוד ב-pool. "Pool" הוא <em>instance type × AZ</em>, ולכן <code>m6i.xlarge</code> ב-<code>use1-az1</code> וב-<code>use1-az2</code> הם שני pools עם קיבולת נפרדת. ה-<strong>Spot Instance Advisor</strong> של AWS מראה טווח היסטורי לכל instance type ו-region (&lt;5%, 5-10% … &gt;20% לחודש).</p>
<blockquote>💡 מהשטח: interruptions מגיעים בגלים. כשלקוח גדול מרים אלפי <code>c6i</code> ב-on-demand ב-AZ אחד, כל <code>c6i</code> של Spot שם יכול להילקח תוך דקות. אם כל ה-fleet שלך הוא pool אחד, תאבד את כולו בבת אחת. זה באג בתכנון, לא מזל רע.</blockquote>
<p>לכן הדבר הראשון שמתכננים הוא בחירת ה-pools.</p>`
      }
    },
    {
      h: { en: "Don't put the whole fleet in one pool", he: "לא לשים את כל ה-fleet ב-pool אחד" },
      body: {
        en: `<p>The most important rule of spot is <strong>be flexible</strong>. Ask for 10-15 instance types or more, in all the AZs, and describe them by vCPU and memory, not by exact type. Then let the provider choose the pools that are least likely to be interrupted. On AWS you do that with the allocation strategy:</p>
<table>
<tr><th>AWS allocation strategy</th><th>What it does</th><th>Verdict</th></tr>
<tr><td><code>lowest-price</code></td><td>Cheapest pools first</td><td>Highest interruption rate — avoid for services</td></tr>
<tr><td><code>capacity-optimized</code></td><td>Pools with the most spare capacity</td><td>Fewest interruptions</td></tr>
<tr><td><code>price-capacity-optimized</code></td><td>Deepest pools, then cheapest among them</td><td><strong>Recommended default</strong> today</td></tr>
</table>
<p>Here is an Auto Scaling group that follows both rules. It keeps 2 on-demand instances as a floor, and everything above them is spot. Notice that no instance type is named:</p>
<pre>"MixedInstancesPolicy": {
  "InstancesDistribution": {
    "OnDemandBaseCapacity": 2,
    "OnDemandPercentageAboveBaseCapacity": 0,
    "SpotAllocationStrategy": "price-capacity-optimized"
  },
  "LaunchTemplate": {
    "LaunchTemplateSpecification": { "LaunchTemplateName": "web", "Version": "$Latest" },
    "Overrides": [
      { "InstanceRequirements": {
          "VCpuCount": { "Min": 4, "Max": 8 },
          "MemoryMiB": { "Min": 16384, "Max": 32768 },
          "CpuManufacturers": ["intel", "amd"],
          "InstanceGenerations": ["current"] } }
    ]
  }
}
"CapacityRebalance": true</pre>
<p><code>InstanceRequirements</code> (attribute-based selection) includes new instance families automatically when they launch. <code>CapacityRebalance</code> starts a replacement when AWS sends a rebalance recommendation, often well before the 2-minute warning.</p>
<blockquote>⚠️ Production tip: be flexible about <em>sizes</em> too. If your Pods need 6 GiB, a fleet of only <code>xlarge</code> (16 GiB) packs them badly. Allow <code>large</code> to <code>4xlarge</code> and let the scheduler pack.</blockquote>
<p>In Kubernetes there's a tool that does most of this for you.</p>`,
        he: `<p>הכלל החשוב ביותר ב-Spot הוא <strong>להיות גמיש</strong>. בקש 10-15 instance types ומעלה, בכל ה-AZs, ותאר אותם לפי vCPU וזיכרון ולא לפי type מדויק. אחר כך תן לספק לבחור את ה-pools עם הסיכוי הנמוך ביותר ל-interruption. ב-AWS עושים את זה עם ה-allocation strategy:</p>
<table>
<tr><th>אסטרטגיית allocation ב-AWS</th><th>מה היא עושה</th><th>שורה תחתונה</th></tr>
<tr><td><code>lowest-price</code></td><td>קודם ה-pools הזולים</td><td>הכי הרבה interruptions — לא לסרוויסים</td></tr>
<tr><td><code>capacity-optimized</code></td><td>pools עם הכי הרבה קיבולת פנויה</td><td>הכי מעט interruptions</td></tr>
<tr><td><code>price-capacity-optimized</code></td><td>ה-pools העמוקים, ומתוכם הזולים</td><td><strong>ברירת המחדל המומלצת</strong> היום</td></tr>
</table>
<p>הנה Auto Scaling group שממלא את שני הכללים. הוא מחזיק 2 instances של on-demand כרצפה, וכל מה שמעליהם הוא Spot. שים לב שלא מופיע בו שום instance type:</p>
<pre>"MixedInstancesPolicy": {
  "InstancesDistribution": {
    "OnDemandBaseCapacity": 2,
    "OnDemandPercentageAboveBaseCapacity": 0,
    "SpotAllocationStrategy": "price-capacity-optimized"
  },
  "LaunchTemplate": {
    "LaunchTemplateSpecification": { "LaunchTemplateName": "web", "Version": "$Latest" },
    "Overrides": [
      { "InstanceRequirements": {
          "VCpuCount": { "Min": 4, "Max": 8 },
          "MemoryMiB": { "Min": 16384, "Max": 32768 },
          "CpuManufacturers": ["intel", "amd"],
          "InstanceGenerations": ["current"] } }
    ]
  }
}
"CapacityRebalance": true</pre>
<p><code>InstanceRequirements</code> (בחירה לפי מאפיינים) כולל אוטומטית משפחות חדשות כשהן יוצאות. <code>CapacityRebalance</code> מרים מחליף כש-AWS שולחים rebalance recommendation, הרבה פעמים זמן רב לפני האזהרה של 2 הדקות.</p>
<blockquote>⚠️ טיפ לפרודקשן: היה גמיש גם ב<em>גדלים</em>. אם ה-Pods שלך צריכים 6 GiB, אז fleet שכולו <code>xlarge</code> (16 GiB) נארז רע. הרשה <code>large</code> עד <code>4xlarge</code> ותן ל-scheduler לארוז.</blockquote>
<p>ב-Kubernetes יש כלי שעושה את רוב העבודה הזאת בשבילך.</p>`
      }
    },
    {
      h: { en: "Letting Karpenter handle the interruption", he: "לתת ל-Karpenter לטפל ב-interruption" },
      body: {
        en: `<p><strong>Karpenter</strong> (on EKS, and on AKS through NAP) is the autoscaler that fits spot best. When a NodePool allows both capacity types, it prefers spot and uses price-capacity-optimized across every allowed type. When spot isn't available (InsufficientInstanceCapacity), it <strong>falls back to on-demand by itself</strong>. Look at the first requirement, which is what makes the fallback possible:</p>
<pre>apiVersion: karpenter.sh/v1
kind: NodePool
metadata: { name: general }
spec:
  template:
    spec:
      requirements:
        - { key: karpenter.sh/capacity-type, operator: In, values: ["spot", "on-demand"] }
        - { key: kubernetes.io/arch, operator: In, values: ["amd64", "arm64"] }
        - { key: karpenter.k8s.aws/instance-category, operator: In, values: ["c", "m", "r"] }
        - { key: karpenter.k8s.aws/instance-generation, operator: Gt, values: ["5"] }
      nodeClassRef: { group: karpenter.k8s.aws, kind: EC2NodeClass, name: default }
  disruption:
    consolidationPolicy: WhenEmptyOrUnderutilized
    budgets: [ { nodes: "10%" } ]</pre>
<p>Karpenter also needs to hear the warnings. Configure its <strong>interruption queue</strong>, an SQS queue that EventBridge rules fill with spot warnings, rebalance recommendations, scheduled maintenance and state changes. Karpenter then cordons and drains the node, and launches the replacement in advance. You do <em>not</em> need the Node Termination Handler as well.</p>
<p>If you don't use Karpenter, each platform has its own way:</p>
<ul>
<li><strong>EKS managed node groups</strong> with <code>capacityType: SPOT</code> use capacity-optimized, and drain automatically on a rebalance. Use several node groups, or many types in each group.</li>
<li><strong>Self-managed ASGs</strong> need the <strong>AWS Node Termination Handler</strong>. Prefer its queue mode (SQS) over the DaemonSet mode that reads IMDS.</li>
<li><strong>GKE</strong>: <code>gcloud container node-pools create spot --spot</code>. The nodes get the label <code>cloud.google.com/gke-spot=true</code>. Graceful node shutdown leaves regular Pods only ~15 s of the 30 s.</li>
<li><strong>AKS</strong>: <code>az aks nodepool add --priority Spot --eviction-policy Delete --spot-max-price -1</code>. The nodes get the taint <code>kubernetes.azure.com/scalesetpriority=spot:NoSchedule</code>, so the Pods need a matching toleration.</li>
</ul>
<blockquote>⚠️ Production tip: keep the critical singletons (CoreDNS, ingress controllers, Karpenter itself, operators) on a small on-demand pool. If you lose the ingress and the autoscaler in the same wave, a 2-minute notice becomes a 20-minute outage.</blockquote>
<p>The node will be replaced. What about the Pods that are running on it right now?</p>`,
        he: `<p><strong>Karpenter</strong> (ב-EKS, וב-AKS דרך NAP) הוא ה-autoscaler שהכי מתאים ל-Spot. כש-NodePool מרשה את שני סוגי הקיבולת, הוא מעדיף Spot ומשתמש ב-price-capacity-optimized על כל ה-types שמותרים. כשאין Spot (InsufficientInstanceCapacity), הוא <strong>עובר בעצמו ל-on-demand</strong>. הסתכל על הדרישה הראשונה, שהיא מה שמאפשר את ה-fallback:</p>
<pre>apiVersion: karpenter.sh/v1
kind: NodePool
metadata: { name: general }
spec:
  template:
    spec:
      requirements:
        - { key: karpenter.sh/capacity-type, operator: In, values: ["spot", "on-demand"] }
        - { key: kubernetes.io/arch, operator: In, values: ["amd64", "arm64"] }
        - { key: karpenter.k8s.aws/instance-category, operator: In, values: ["c", "m", "r"] }
        - { key: karpenter.k8s.aws/instance-generation, operator: Gt, values: ["5"] }
      nodeClassRef: { group: karpenter.k8s.aws, kind: EC2NodeClass, name: default }
  disruption:
    consolidationPolicy: WhenEmptyOrUnderutilized
    budgets: [ { nodes: "10%" } ]</pre>
<p>Karpenter גם צריך לשמוע את האזהרות. הגדר לו <strong>interruption queue</strong>, תור SQS ש-EventBridge rules ממלאים באזהרות Spot, ב-rebalance recommendations, ב-scheduled maintenance וב-state changes. מכאן Karpenter עושה cordon ו-drain ל-node ומרים את המחליף מראש. <em>לא</em> צריך בנוסף את Node Termination Handler.</p>
<p>אם אתה לא משתמש ב-Karpenter, לכל פלטפורמה יש דרך משלה:</p>
<ul>
<li><strong>EKS managed node groups</strong> עם <code>capacityType: SPOT</code> משתמשים ב-capacity-optimized ועושים drain אוטומטי ב-rebalance. השתמש בכמה node groups, או בהרבה types בכל group.</li>
<li><strong>ASGs בניהול עצמי</strong> צריכים את <strong>AWS Node Termination Handler</strong>. העדף את ה-queue mode (SQS) על פני DaemonSet שקורא מ-IMDS.</li>
<li><strong>GKE</strong>: <code>gcloud container node-pools create spot --spot</code>. ה-nodes מקבלים את ה-label <code>cloud.google.com/gke-spot=true</code>. Graceful node shutdown משאיר ל-Pods רגילים רק ~15 שניות מתוך 30.</li>
<li><strong>AKS</strong>: <code>az aks nodepool add --priority Spot --eviction-policy Delete --spot-max-price -1</code>. ה-nodes מקבלים את ה-taint <code>kubernetes.azure.com/scalesetpriority=spot:NoSchedule</code>, ולכן ה-Pods צריכים toleration מתאים.</li>
</ul>
<blockquote>⚠️ טיפ לפרודקשן: החזק את ה-singletons הקריטיים (CoreDNS, ingress controllers, Karpenter עצמו, operators) על pool קטן של on-demand. אם מאבדים את ה-ingress ואת ה-autoscaler באותו גל, התראה של 2 דקות הופכת להשבתה של 20 דקות.</blockquote>
<p>ה-node יוחלף. ומה עם ה-Pods שרצים עליו ממש עכשיו?</p>`
      }
    },
    {
      h: { en: "Two minutes to say goodbye", he: "שתי דקות להיפרד" },
      body: {
        en: `<p>First, not every workload belongs here. The question is always "what happens if this process disappears in two minutes?":</p>
<table>
<tr><th>Great fit</th><th>Fit with care</th><th>Keep off spot</th></tr>
<tr><td>Stateless web/API with 3+ replicas, CI runners, batch/ETL with checkpoints, queue workers, dev/test, rendering, ML training with checkpoints</td><td>Kafka consumers (rebalance storms), Spark executors (not the driver), stateful sets with fast replica rebuild</td><td>Single-replica anything, databases primaries, ZooKeeper/etcd quorum members, long jobs that can't checkpoint, licensed software tied to a host</td></tr>
</table>
<p>For the workloads that fit, a spot termination is the same as any node drain, except that the deadline is hard:</p>
<ol>
<li>The signal arrives (IMDS or EventBridge). A handler <strong>cordons</strong> the node and <strong>drains</strong> it through the Eviction API.</li>
<li>The eviction respects <strong>PodDisruptionBudgets</strong>, but the VM dies at T+120 s anyway. A PDB that blocks the drain only makes the Pods die uncleanly.</li>
<li>The Pod gets <code>SIGTERM</code> and its <code>preStop</code> hook runs. The app stops accepting work, finishes what is in flight, and exits within <code>terminationGracePeriodSeconds</code>.</li>
<li>The endpoints are removed and the load balancer deregisters the target. Set the ALB deregistration delay to ~60 s or less, not the default 300 s.</li>
</ol>
<p>In the manifest this takes only a few lines. Check that the numbers fit together inside the notice:</p>
<pre>spec:
  terminationGracePeriodSeconds: 60      # must fit inside the notice (AWS 120 s, GCP/Azure ~30 s)
  containers:
  - name: api
    lifecycle:
      preStop: { exec: { command: ["sleep", "10"] } }   # let endpoints/LB catch up
---
apiVersion: policy/v1
kind: PodDisruptionBudget
metadata: { name: api }
spec: { maxUnavailable: 1, selector: { matchLabels: { app: api } } }</pre>
<p>The Pod waits 10 seconds so that the load balancer stops sending traffic, and then has the rest of the 60 to finish. On GCP and Azure, with ~30 s, both numbers have to be smaller.</p>
<p>Batch jobs need something else, because they can't finish in two minutes. <strong>Checkpoint</strong> every few minutes to S3 or GCS (Spark, PyTorch <code>torch.save</code>, custom offsets), make the tasks idempotent, and retry. And spread your replicas with <code>topologySpreadConstraints</code> on <code>topology.kubernetes.io/zone</code> and on <code>karpenter.sh/capacity-type</code>, so that one wave can't take all of them.</p>
<p>Now we can return to finance with a number.</p>`,
        he: `<p>קודם כל, לא כל workload שייך לכאן. השאלה היא תמיד "מה קורה אם התהליך הזה נעלם בעוד שתי דקות?":</p>
<table>
<tr><th>מתאים מצוין</th><th>מתאים בזהירות</th><th>להרחיק מ-Spot</th></tr>
<tr><td>Web/API stateless עם 3+ replicas, CI runners, batch/ETL עם checkpoints, queue workers, dev/test, rendering, אימון ML עם checkpoints</td><td>Kafka consumers (סערות rebalance), Spark executors (לא ה-driver), stateful sets שבונים replica מהר</td><td>כל דבר עם replica אחת, primary של DB, חברי quorum של ZooKeeper/etcd, jobs ארוכים בלי checkpoint, תוכנה עם רישיון שקשור ל-host</td></tr>
</table>
<p>עבור ה-workloads שמתאימים, termination של Spot זהה לכל drain של node, אלא שהדדליין קשיח:</p>
<ol>
<li>האות מגיע (IMDS או EventBridge). Handler עושה <strong>cordon</strong> ל-node ו-<strong>drain</strong> דרך ה-Eviction API.</li>
<li>ה-eviction מכבד <strong>PodDisruptionBudgets</strong>, אבל ה-VM מת ב-T+120 שניות בכל מקרה. PDB שחוסם את ה-drain רק גורם ל-Pods למות בצורה לא נקייה.</li>
<li>ה-Pod מקבל <code>SIGTERM</code> וה-<code>preStop</code> hook שלו רץ. האפליקציה מפסיקה לקבל עבודה, מסיימת את מה שבאוויר ויוצאת בתוך <code>terminationGracePeriodSeconds</code>.</li>
<li>ה-endpoints מוסרים וה-load balancer מוציא את ה-target. הגדר ל-ALB זמן deregistration delay של ~60 שניות או פחות, ולא את ברירת המחדל של 300 שניות.</li>
</ol>
<p>ב-manifest זה לוקח שורות בודדות. בדוק שהמספרים נכנסים ביחד לתוך זמן ההתראה:</p>
<pre>spec:
  terminationGracePeriodSeconds: 60      # must fit inside the notice (AWS 120 s, GCP/Azure ~30 s)
  containers:
  - name: api
    lifecycle:
      preStop: { exec: { command: ["sleep", "10"] } }   # let endpoints/LB catch up
---
apiVersion: policy/v1
kind: PodDisruptionBudget
metadata: { name: api }
spec: { maxUnavailable: 1, selector: { matchLabels: { app: api } } }</pre>
<p>ה-Pod מחכה 10 שניות כדי שה-load balancer יפסיק לשלוח traffic, ואז יש לו את שאר ה-60 לסיים. ב-GCP וב-Azure, עם ~30 שניות, שני המספרים צריכים להיות קטנים יותר.</p>
<p>Batch jobs צריכים משהו אחר, כי הם לא יכולים לסיים בשתי דקות. עשה <strong>checkpoint</strong> כל כמה דקות ל-S3 או ל-GCS (עם Spark, עם <code>torch.save</code> של PyTorch, או עם offsets משלך), הפוך את ה-tasks לאידמפוטנטיים, ועשה retry. ופזר את ה-replicas עם <code>topologySpreadConstraints</code> על <code>topology.kubernetes.io/zone</code> ועל <code>karpenter.sh/capacity-type</code>, כדי שגל אחד לא ייקח את כולם.</p>
<p>עכשיו אפשר לחזור לכספים עם מספר.</p>`
      }
    },
    {
      h: { en: "How much do we really save?", he: "כמה באמת חוסכים?" },
      body: {
        en: `<p>Take the bill from the opening (us-east-1, illustrative, check current pricing). It's 60 × <code>m6i.xlarge</code> at ~$0.192/h on-demand, which is <strong>~$8,410/month</strong>. Spot for the same pools is typically ~$0.06-0.08/h. The table shows three mixes, and the last row is the honest one:</p>
<table>
<tr><th>Mix</th><th>Monthly</th><th>Saving</th></tr>
<tr><td>100% on-demand</td><td>~$8,410</td><td>—</td></tr>
<tr><td>20% on-demand floor (covered by a Savings Plan) + 80% spot @ $0.07</td><td>~$1,350 + ~$2,450 ≈ $3,800</td><td>~55%</td></tr>
<tr><td>Same, but spot unavailable 10% of hours → on-demand fallback</td><td>≈ $4,400</td><td>~48%</td></tr>
</table>
<p>The saving is about half, not 80%, because of the on-demand floor and the hours when spot isn't available. Plan for those hours: <strong>the capacity you need must always be buyable</strong>, even at the on-demand price. Three things break the fallback:</p>
<ul>
<li>A NodePool or ASG that allows <em>only</em> spot. The Pods stay <code>Pending</code> during a shortage.</li>
<li>On-demand <strong>vCPU service quotas</strong> that fit the 20% floor and not 100%. Request a quota for the worst case.</li>
<li>Pinning to one AZ or to one instance family.</li>
</ul>
<blockquote>💡 Real world: teams that run 70-90% of their stateless EKS capacity on spot with Karpenter commonly report compute bills that are 50-70% lower. The errors caused by interruptions are invisible in their SLOs, because each interruption is a routine drain of ~1-3% of the nodes.</blockquote>
<p>Measure it after you move. Track <code>karpenter_nodeclaims_disrupted_total{reason="interruption"}</code> (or the ASG's <code>EC2 Instance Terminate</code> events), the share of spot in your vCPU-hours, and 5xx and latency around the time of each interruption.</p>
<p>So the answer to finance is "about half, for the stateless part, and only because we planned for losing machines". For the on-demand floor there's a different discount, the one you get for a commitment, and that's the next lesson: <a href="#/lesson/cloud-commitments">Savings Plans, RIs and CUDs</a>. To go deeper into Karpenter, read <a href="#/lesson/k8s-node-autoprovisioning">node autoprovisioning</a>.</p>`,
        he: `<p>קח את החשבון מהפתיחה (us-east-1, להמחשה, בדוק מחירים עדכניים). אלה 60 × <code>m6i.xlarge</code> במחיר ~$0.192 לשעה ב-on-demand, כלומר <strong>~$8,410 לחודש</strong>. Spot לאותם pools עולה בדרך כלל ~$0.06-0.08 לשעה. הטבלה מראה שלושה תמהילים, והשורה האחרונה היא הכנה:</p>
<table>
<tr><th>תמהיל</th><th>לחודש</th><th>חיסכון</th></tr>
<tr><td>100% on-demand</td><td>~$8,410</td><td>—</td></tr>
<tr><td>רצפה של 20% on-demand (מכוסה ב-Savings Plan) + 80% Spot ב-$0.07</td><td>~$1,350 + ~$2,450 ≈ $3,800</td><td>~55%</td></tr>
<tr><td>אותו דבר, אבל אין Spot ב-10% מהשעות ← fallback ל-on-demand</td><td>≈ $4,400</td><td>~48%</td></tr>
</table>
<p>החיסכון הוא בערך חצי ולא 80%, בגלל רצפת ה-on-demand ובגלל השעות שבהן אין Spot. תכנן את השעות האלה: <strong>את הקיבולת שאתה צריך תמיד צריך להיות אפשר לקנות</strong>, גם במחיר on-demand. שלושה דברים שוברים את ה-fallback:</p>
<ul>
<li>NodePool או ASG שמרשה <em>רק</em> Spot. ה-Pods נשארים <code>Pending</code> בזמן מחסור.</li>
<li><strong>vCPU service quotas</strong> של on-demand שמתאימות לרצפה של 20% ולא ל-100%. בקש quota למקרה הגרוע.</li>
<li>הצמדה ל-AZ אחד או למשפחת instances אחת.</li>
</ul>
<blockquote>💡 מהשטח: צוותים שמריצים 70-90% מהקיבולת ה-stateless שלהם ב-EKS על Spot עם Karpenter מדווחים בדרך כלל על חשבון compute נמוך ב-50-70%. השגיאות מ-interruptions לא נראות ב-SLOs שלהם, כי כל interruption הוא drain שגרתי של ~1-3% מה-nodes.</blockquote>
<p>אחרי המעבר, מדוד. עקוב אחרי <code>karpenter_nodeclaims_disrupted_total{reason="interruption"}</code> (או אחרי אירועי <code>EC2 Instance Terminate</code> של ה-ASG), אחרי החלק של Spot ב-vCPU-hours, ואחרי 5xx ו-latency סביב הזמן של כל interruption.</p>
<p>אז התשובה לכספים היא "בערך חצי, על החלק ה-stateless, ורק כי תכננו מראש לאבד מכונות". לרצפת ה-on-demand יש הנחה אחרת, זו שמקבלים על התחייבות, וזה השיעור הבא: <a href="#/lesson/cloud-commitments">Savings Plans, RIs ו-CUDs</a>. להעמיק ב-Karpenter אפשר בשיעור על <a href="#/lesson/k8s-node-autoprovisioning">node autoprovisioning</a>.</p>`
      }
    }
  ],
  diagram: "EventBridge (spot warning / rebalance) -> SQS -> Karpenter\n   Karpenter: launch replacement -> cordon -> drain (PDB) -> SIGTERM -> preStop -> exit\n   T+0s .................................................. T+120s VM terminated",
  handsOn: [
    { cmd: "curl -s -H \"X-aws-ec2-metadata-token: $(curl -s -X PUT http://169.254.169.254/latest/api/token -H 'X-aws-ec2-metadata-token-ttl-seconds: 60')\" http://169.254.169.254/latest/meta-data/spot/instance-action",
      what: t("On a spot instance: 404 means no interruption scheduled; JSON {\"action\":\"terminate\",\"time\":...} means you have ~2 minutes.", "על instance של Spot: 404 אומר שאין interruption מתוכנן; JSON עם action ו-time אומר שיש לך בערך 2 דקות.") },
    { cmd: "aws ec2 describe-spot-price-history --instance-types m6i.xlarge m7i.xlarge c6i.2xlarge --product-descriptions Linux/UNIX --start-time $(date -u +%Y-%m-%dT%H:%M:%S) --query 'SpotPriceHistory[].[AvailabilityZone,InstanceType,SpotPrice]' --output table",
      what: t("Current spot price per pool (type × AZ). Compare with on-demand to see the real discount.", "מחיר Spot נוכחי לכל pool (סוג × AZ). תשווה ל-on-demand כדי לראות את ההנחה האמיתית.") },
    { cmd: "aws ec2 get-spot-placement-scores --instance-types m6i.xlarge m6a.xlarge m7i.xlarge --target-capacity 50 --region-names us-east-1 --single-availability-zone",
      what: t("Spot placement score (1-10): how likely a request for 50 instances succeeds per AZ. Low scores = add more types.", "Spot placement score (1-10): כמה סביר שבקשה ל-50 instances תצליח בכל AZ. ציון נמוך = תוסיף עוד סוגים.") },
    { cmd: "kubectl get nodes -L karpenter.sh/capacity-type,node.kubernetes.io/instance-type,topology.kubernetes.io/zone",
      what: t("See the spot/on-demand mix, instance types and zones of your nodes at a glance.", "לראות במבט אחד את התמהיל של Spot מול on-demand, סוגי instance ו-zones של ה-nodes.") },
    { cmd: "aws fis start-experiment --experiment-template-id EXT1a2b3c4d5e6f7  # template uses action aws:ec2:send-spot-instance-interruptions",
      what: t("Use AWS Fault Injection Service (action aws:ec2:send-spot-instance-interruptions) to rehearse a real interruption in staging.", "תשתמש ב-AWS Fault Injection Service (action aws:ec2:send-spot-instance-interruptions) כדי לתרגל interruption אמיתי ב-staging.") }
  ],
  mnemonic: t("Spot = FLEX: Flexible types, Lots of AZs, Exit gracefully (drain in 2 min / 30 s), X-fallback to on-demand.", "Spot = FLEX: Flexible types, Lots of AZs, Exit gracefully (drain ב-2 דקות או 30 שניות), X-fallback ל-on-demand."),
  pitfalls: [
    t("One instance type in one AZ: a single capacity event wipes the whole fleet. Diversify across 10+ types and all AZs.", "סוג instance אחד ב-AZ אחד: אירוע קיבולת אחד מוחק את כל ה-fleet. תפזר על 10+ סוגים וכל ה-AZs."),
    t("terminationGracePeriodSeconds: 300 on spot nodes. The VM dies at 120 s (30 s on GCP/Azure) no matter what Kubernetes thinks.", "terminationGracePeriodSeconds: 300 על nodes של Spot. ה-VM מת אחרי 120 שניות (30 ב-GCP וב-Azure) לא משנה מה Kubernetes חושב."),
    t("Spot-only NodePools with no on-demand fallback and on-demand quota sized for the floor — capacity crunch = Pending pods = outage.", "NodePools של Spot בלבד בלי fallback ל-on-demand, ו-quota של on-demand שמתאים רק לרצפה — מחסור בקיבולת = Pod-ים ב-Pending = outage."),
    t("Running Karpenter's interruption handling AND Node Termination Handler together: two controllers fighting over the same node.", "להריץ גם את הטיפול ב-interruptions של Karpenter וגם את Node Termination Handler: שני controllers שרבים על אותו node.")
  ],
  interview: [
    { q: t("How would you move a stateless EKS service to spot safely?", "איך היית מעביר סרוויס stateless ב-EKS ל-Spot בבטחה?"),
      a: t("Karpenter NodePool with capacity-type [spot, on-demand] and 10+ instance types across all AZs (price-capacity-optimized), interruption queue enabled; app has 3+ replicas, a PDB, topology spread across zones and capacity types, graceful SIGTERM handling with grace period under 120 s; critical controllers on on-demand; rehearse with FIS; watch SLO burn during interruption events; raise on-demand quotas for full fallback.", "NodePool של Karpenter עם capacity-type [spot, on-demand] ו-10+ סוגי instance בכל ה-AZs (price-capacity-optimized), עם interruption queue; לאפליקציה 3+ replicas, PDB, topology spread על zones ועל סוגי קיבולת, טיפול מסודר ב-SIGTERM עם grace period מתחת ל-120 שניות; controllers קריטיים על on-demand; תרגול עם FIS; מעקב אחרי SLO burn בזמן interruptions; הגדלת quotas של on-demand ל-fallback מלא.") },
    { q: t("Why is capacity-optimized usually better than lowest-price, even though it costs more per hour?", "למה capacity-optimized בדרך כלל עדיף על lowest-price, למרות שהוא יקר יותר לשעה?"),
      a: t("The cheapest pools are cheap because they're shallow, so they're interrupted most. Each interruption costs churn: cold caches, rescheduling, retries, sometimes errors. Price-capacity-optimized picks deep pools first and then the cheapest of those — a few cents more per hour for far fewer disruptions.", "ה-pools הכי זולים זולים כי הם רדודים, ולכן נלקחים הכי הרבה. כל interruption עולה ב-churn: caches קרים, rescheduling, retries, ולפעמים שגיאות. price-capacity-optimized בוחר קודם pools עמוקים ורק אז את הזולים מתוכם — כמה סנטים יותר לשעה תמורת הרבה פחות הפרעות.") }
  ],
  quiz: [
    { q: t("How much notice does AWS give before reclaiming a spot instance, versus GCP and Azure?", "כמה זמן התראה נותן AWS לפני שהוא לוקח instance של Spot, לעומת GCP ו-Azure?"),
      options: [t("30 s on all three", "30 שניות בכולם"), t("2 minutes on AWS, ~30 s on GCP and Azure", "2 דקות ב-AWS, בערך 30 שניות ב-GCP וב-Azure"), t("5 minutes on AWS, 2 minutes elsewhere", "5 דקות ב-AWS, 2 דקות באחרים"), t("No notice anywhere", "אין התראה באף אחד")],
      answer: 1, explain: t("AWS: 2-minute interruption warning (plus an optional earlier rebalance recommendation). GCP Spot VMs and Azure Spot VMs: about 30 seconds.", "ב-AWS: התראת interruption של 2 דקות (ולפעמים rebalance recommendation מוקדם יותר). ב-GCP Spot VMs וב-Azure Spot VMs: בערך 30 שניות.") },
    { q: t("Your spot fleet keeps losing most nodes at once. What's the most likely design fix?", "ה-fleet שלך ב-Spot מאבד את רוב ה-nodes בבת אחת שוב ושוב. מה תיקון התכנון הכי סביר?"),
      options: [t("Raise the max spot price", "להעלות את המחיר המקסימלי ל-Spot"), t("Switch to lowest-price allocation", "לעבור ל-allocation של lowest-price"), t("Diversify across many instance types and all AZs with price-capacity-optimized", "לפזר על הרבה סוגי instance וכל ה-AZs עם price-capacity-optimized"), t("Increase terminationGracePeriodSeconds", "להגדיל את terminationGracePeriodSeconds")],
      answer: 2, explain: t("Correlated loss means you're concentrated in few pools. More pools (type × AZ) plus capacity-aware allocation spreads the risk. Max price rarely matters since bidding ended.", "אובדן מתואם אומר שאתה מרוכז בכמה pools בודדים. יותר pools (סוג × AZ) ו-allocation שמתחשב בקיבולת מפזרים את הסיכון. המחיר המקסימלי כמעט לא משנה מאז שה-bidding בוטל.") },
    { q: t("Which workload should stay OFF spot?", "איזה workload צריך להישאר מחוץ ל-Spot?"),
      options: [t("CI runners", "CI runners"), t("A 3-member etcd quorum", "quorum של etcd עם 3 חברים"), t("Stateless API with 6 replicas", "API stateless עם 6 replicas"), t("A Spark job that checkpoints to S3", "Spark job שעושה checkpoint ל-S3")],
      answer: 1, explain: t("Losing 2 of 3 quorum members in one interruption wave loses quorum — writes stop. Quorum systems and single-replica stateful services belong on on-demand.", "איבוד 2 מתוך 3 חברי quorum בגל interruptions אחד מאבד את ה-quorum — הכתיבות נעצרות. מערכות quorum וסרוויסים stateful עם replica אחת שייכים ל-on-demand.") },
    { q: t("A PDB with minAvailable equal to the replica count is set on a spot workload. What happens on interruption?", "על workload ב-Spot מוגדר PDB עם minAvailable ששווה למספר ה-replicas. מה קורה ב-interruption?"),
      options: [t("AWS delays the interruption until the PDB allows it", "AWS דוחה את ה-interruption עד שה-PDB מאשר"), t("The drain is blocked, and the pod is killed uncleanly when the VM terminates", "ה-drain נחסם, וה-Pod נהרג בצורה לא נקייה כשה-VM נכבה"), t("Karpenter switches the node to on-demand in place", "Karpenter הופך את ה-node ל-on-demand במקום"), t("The pod migrates live to another node", "ה-Pod עובר live ל-node אחר")],
      answer: 1, explain: t("The cloud doesn't know about PDBs. An overly strict PDB just blocks graceful eviction; the VM still dies at the deadline.", "הענן לא יודע מה זה PDB. PDB קשוח מדי רק חוסם eviction מסודר; ה-VM עדיין מת ב-deadline.") }
  ],
  playground: "scheduler",
  related: ["cloud-finops", "k8s-cost", "k8s-node-autoprovisioning", "k8s-scheduling", "k8s-day2-upgrades", "cloud-commitments"]
});

window.INFRA.glossary.push(
  { term: "Spot interruption notice", track: "cloud", def: t("The warning before a spot VM is reclaimed: 2 minutes on AWS (IMDS spot/instance-action, EventBridge), ~30 seconds on GCP and Azure.", "ההתראה לפני ש-VM של Spot נלקח: 2 דקות ב-AWS (IMDS spot/instance-action, EventBridge), בערך 30 שניות ב-GCP וב-Azure."), lesson: "cloud-spot-instances" },
  { term: "Price-capacity-optimized", track: "cloud", def: t("AWS spot allocation strategy that picks the pools with the most spare capacity, then the cheapest among them — fewer interruptions than lowest-price.", "אסטרטגיית allocation של Spot ב-AWS שבוחרת את ה-pools עם הכי הרבה קיבולת פנויה, ומתוכם את הזולים — פחות interruptions מ-lowest-price."), lesson: "cloud-spot-instances" },
  { term: "Node Termination Handler", track: "cloud", def: t("AWS controller that watches spot/rebalance/maintenance events and cordons and drains the Kubernetes node before the VM goes away. Not needed with Karpenter's interruption queue.", "Controller של AWS שמאזין לאירועי Spot, rebalance ותחזוקה ועושה cordon ו-drain ל-node ב-Kubernetes לפני שה-VM נעלם. לא צריך אותו עם ה-interruption queue של Karpenter."), lesson: "cloud-spot-instances" }
);

/* ------------------------------------------------------- 2. Commitments */
window.INFRA.lessons.push({
  id: "cloud-commitments",
  track: "cloud",
  order: 71,
  icon: "📜",
  level: 3,
  minutes: 16,
  title: t("Commitments & Pricing Models: Savings Plans, RIs, CUDs and ARM", "התחייבויות ומודלי תמחור: Savings Plans, RIs, CUDs ו-ARM"),
  tldr: t(
    "Right-size first, then commit to the steady baseline you'll run anyway (Savings Plans / CUDs / reservations, 30-72% off), keep the variable part on spot or on-demand, and switch to ARM (Graviton, Axion, Cobalt) for another ~20% per unit of work. Watch two numbers: coverage (how much usage is committed) and utilization (how much of the commitment you actually use).",
    "קודם עושים right-sizing, אחר כך מתחייבים על ה-baseline היציב שתריץ בכל מקרה (Savings Plans, CUDs, reservations, הנחה של 30-72%), משאירים את החלק המשתנה על Spot או on-demand, ועוברים ל-ARM (Graviton, Axion, Cobalt) בשביל עוד ~20% ליחידת עבודה. עוקבים אחרי שני מספרים: coverage (כמה מהשימוש מכוסה בהתחייבות) ו-utilization (כמה מההתחייבות אתה באמת מנצל)."
  ),
  intro: {
    en: `<p>A cloud account manager shows you a slide: "Commit for three years and save 72%." The machines run all day anyway, so why not sign? Half a year later the team moves to ARM, the commitment covers a machine family you no longer use, and you still pay for it every hour.</p>
<p>A commitment is a bet on what you'll use, and the discount is the prize. In this lesson we'll read the menu of each provider, work out how much is safe to commit, and see why right-sizing comes first. By the end you'll be able to look at two months of usage and say what to buy, and what to leave on-demand.</p>`,
    he: `<p>מנהל הלקוח של הענן מראה לך שקף: "התחייב לשלוש שנים וחסוך 72%". המכונות ממילא רצות כל היום, אז למה לא לחתום? חצי שנה אחר כך הצוות עובר ל-ARM, ההתחייבות מכסה משפחת מכונות שאתה כבר לא משתמש בה, ואתה ממשיך לשלם עליה כל שעה.</p>
<p>התחייבות היא הימור על מה שתשתמש בו, וההנחה היא הפרס. בשיעור הזה נקרא את התפריט של כל ספק, נחשב כמה בטוח להתחייב, ונראה למה right-sizing בא קודם. בסוף תוכל להסתכל על חודשיים של שימוש ולומר מה לקנות ומה להשאיר ב-on-demand.</p>`
  },
  analogy: t(
    "Commitments are a gym membership versus paying per visit. If you go four times a week, the annual plan is a steal; if you sign up in January and stop in February, you've paid for a year of nothing. A smart commuter buys a monthly train pass for the daily ride (the baseline), pays per ride for the occasional trip (on-demand), and grabs last-minute discount seats for flexible travel (spot).",
    "התחייבות זה מנוי לחדר כושר מול תשלום לפי כניסה. אם אתה הולך ארבע פעמים בשבוע, מנוי שנתי זה מציאה; אם נרשמת בינואר והפסקת בפברואר — שילמת על שנה של כלום. נוסע חכם קונה חופשי-חודשי לרכבת לנסיעה היומית (ה-baseline), משלם לפי נסיעה על טיולים מזדמנים (on-demand), ותופס מושבים בהנחה של הרגע האחרון לנסיעות גמישות (Spot)."
  ),
  sections: [
    {
      h: { en: "The menu: a bigger discount is a narrower promise", he: "התפריט: הנחה גדולה היא הבטחה צרה" },
      body: {
        en: `<p>All the products on this list work the same way. You promise something for 1 or 3 years, and you pay less for it. When you read the table, compare the third and fourth columns: the higher the discount, the less freedom you have:</p>
<table>
<tr><th>Instrument</th><th>Commit to</th><th>Max discount*</th><th>Flexibility</th></tr>
<tr><td><strong>AWS Compute Savings Plan</strong></td><td>$/hour of spend, 1 or 3 years</td><td>~66%</td><td>Any EC2 family, size, region, OS + Fargate + Lambda</td></tr>
<tr><td><strong>AWS EC2 Instance Savings Plan</strong></td><td>$/hour for one family in one region (e.g. m7g in eu-west-1)</td><td>~72%</td><td>Any size/OS/AZ within that family</td></tr>
<tr><td><strong>AWS Reserved Instances</strong></td><td>Specific instance attributes</td><td>~72% (Standard)</td><td>Today mainly for <strong>RDS, ElastiCache, OpenSearch, Redshift</strong>; AWS also added Database Savings Plans — check what covers your engines</td></tr>
<tr><td><strong>GCP resource-based CUD</strong></td><td>vCPU + memory of a machine series in a region</td><td>~55% (up to ~70% memory-optimized)</td><td>Any shape in that series/region</td></tr>
<tr><td><strong>GCP spend-based (flexible) CUD</strong></td><td>$/hour of compute spend</td><td>~28% (1y) / ~46% (3y)</td><td>Across series and regions</td></tr>
<tr><td>GCP Sustained Use Discounts</td><td>Nothing — automatic</td><td>up to ~30% on some series (N1/N2)</td><td>Applied when a VM runs most of the month</td></tr>
<tr><td><strong>Azure Reservations</strong></td><td>VM size/family in a region</td><td>~72%</td><td>Instance size flexibility within the group; exchangeable</td></tr>
<tr><td><strong>Azure Savings Plan for compute</strong></td><td>$/hour, 1 or 3 years</td><td>~65%</td><td>Across VM families and regions, plus some PaaS compute</td></tr>
</table>
<p>*The maximums are for 3 years, all upfront, on the friendliest SKUs. A typical 1-year Compute Savings Plan with no upfront payment is closer to <strong>25-30%</strong>. The rates change by family and region, so check current pricing.</p>
<p>On AWS you also choose the <strong>payment option</strong>: all upfront, partial upfront or no upfront. Paying upfront adds only a few percentage points, so most finance teams prefer no-upfront unless cash is cheap.</p>
<blockquote>💡 Real world: you don't "attach" a Savings Plan to an instance. Every hour it's applied automatically, first to the usage with the highest discount. That's why it survives migrations, resizes and Karpenter's constant changes much better than old-style RIs.</blockquote>
<p>The next question is how much of each to buy.</p>`,
        he: `<p>כל המוצרים ברשימה עובדים אותו דבר. אתה מבטיח משהו לשנה או ל-3 שנים, ומשלם עליו פחות. כשאתה קורא את הטבלה, השווה בין העמודה השלישית לרביעית: ככל שההנחה גבוהה יותר, יש לך פחות חופש:</p>
<table>
<tr><th>מכשיר</th><th>מתחייבים על</th><th>הנחה מקסימלית*</th><th>גמישות</th></tr>
<tr><td><strong>AWS Compute Savings Plan</strong></td><td>$ לשעה של הוצאה, 1 או 3 שנים</td><td>~66%</td><td>כל משפחת EC2, גודל, region, OS + Fargate + Lambda</td></tr>
<tr><td><strong>AWS EC2 Instance Savings Plan</strong></td><td>$ לשעה למשפחה אחת ב-region אחד (למשל m7g ב-eu-west-1)</td><td>~72%</td><td>כל גודל, OS ו-AZ בתוך המשפחה</td></tr>
<tr><td><strong>AWS Reserved Instances</strong></td><td>מאפייני instance ספציפיים</td><td>~72% (Standard)</td><td>היום בעיקר ל-<strong>RDS, ElastiCache, OpenSearch, Redshift</strong>; AWS הוסיפו גם Database Savings Plans — תבדוק מה מכסה את ה-engines שלך</td></tr>
<tr><td><strong>GCP resource-based CUD</strong></td><td>vCPU וזיכרון של machine series ב-region</td><td>~55% (עד ~70% ב-memory-optimized)</td><td>כל shape באותה series ו-region</td></tr>
<tr><td><strong>GCP spend-based (flexible) CUD</strong></td><td>$ לשעה של הוצאת compute</td><td>~28% (שנה) / ~46% (3 שנים)</td><td>בין series ובין regions</td></tr>
<tr><td>GCP Sustained Use Discounts</td><td>כלום — אוטומטי</td><td>עד ~30% בחלק מה-series (N1/N2)</td><td>חל כש-VM רץ רוב החודש</td></tr>
<tr><td><strong>Azure Reservations</strong></td><td>גודל או משפחת VM ב-region</td><td>~72%</td><td>גמישות גודל בתוך הקבוצה; אפשר להחליף</td></tr>
<tr><td><strong>Azure Savings Plan for compute</strong></td><td>$ לשעה, 1 או 3 שנים</td><td>~65%</td><td>בין משפחות VM ו-regions, וגם חלק מה-PaaS compute</td></tr>
</table>
<p>*המקסימום הוא ל-3 שנים, all upfront, על ה-SKUs הכי נוחים. Compute Savings Plan טיפוסי לשנה בלי תשלום מראש קרוב יותר ל-<strong>25-30%</strong>. התעריפים משתנים לפי משפחה ו-region, אז בדוק מחירים עדכניים.</p>
<p>ב-AWS בוחרים גם את <strong>אופציית התשלום</strong>: all upfront, partial upfront או no upfront. תשלום מראש מוסיף רק כמה נקודות אחוז, ולכן רוב צוותי הכספים מעדיפים no-upfront, אלא אם הכסף זול.</p>
<blockquote>💡 מהשטח: לא "מצמידים" Savings Plan ל-instance. בכל שעה הוא חל אוטומטית, קודם על השימוש עם ההנחה הגבוהה ביותר. לכן הוא שורד מיגרציות, שינויי גודל ואת התחלופה המתמדת של Karpenter הרבה יותר טוב מ-RIs בסגנון הישן.</blockquote>
<p>השאלה הבאה היא כמה לקנות מכל דבר.</p>`
      }
    },
    {
      h: { en: "Commit to the floor, not to the peak", he: "להתחייב לרצפה, לא לשיא" },
      body: {
        en: `<p>Two numbers tell you whether you bought the right amount, and they're easy to mix up:</p>
<ul>
<li><strong>Coverage</strong> is the usage at the committed rate ÷ all the eligible usage. When it's low, you're paying on-demand prices for a steady load.</li>
<li><strong>Utilization</strong> is the commitment you consumed ÷ the commitment you bought. Below 100%, you're paying for nothing. Unused Savings Plan hours are <strong>lost forever</strong>; they don't roll over.</li>
</ul>
<p>You want utilization close to 100%, and coverage of about <strong>70-85% of the baseline</strong>, not 100% of the peak. The way to get there is to buy in layers, with the cheapest and most rigid at the bottom:</p>
<pre>  usage ▲
        │        /    /        ← peaks: on-demand (or spot)
        │  //_/  //  /     ← daily variable: spot / on-demand
        │━━━━━━━━━━━━━━━━━━━━━   ← flexible layer: Compute SP / spend-based CUD / Azure SP
        │███████████████████     ← rigid core: EC2 Instance SP / resource CUD / reservation
        └────────────────────▶ time (look at the MINIMUM of the last 30-60 days)</pre>
<p>The most important word in the drawing is MINIMUM. You commit to what runs even on the quietest night of the last 30-60 days. From the bottom up, the layers are:</p>
<ol>
<li><strong>The rigid core</strong> is what you're sure about for 1-3 years, for example the DB fleet that is always on, or a family you've standardized on.</li>
<li><strong>The flexible layer</strong> is Compute Savings Plans. They survive a change of family, and the ARM migration you're planning.</li>
<li><strong>The variable part</strong> goes to spot when the work tolerates failure, and to on-demand when it doesn't.</li>
</ol>
<blockquote>⚠️ Production tip: buy in <strong>tranches</strong>, a slice every month or quarter, and not in one big purchase. The commitments then expire on a rolling schedule, and you're never stuck with a huge 3-year bet a month after a re-architecture.</blockquote>
<p>How do you know that a specific commitment is worth it? There's a simple rule.</p>`,
        he: `<p>שני מספרים אומרים לך אם קנית את הכמות הנכונה, וקל לבלבל ביניהם:</p>
<ul>
<li><strong>Coverage</strong> הוא השימוש בתעריף המחויב ÷ כל השימוש שמתאים להנחה. כשהוא נמוך, אתה משלם מחירי on-demand על עומס קבוע.</li>
<li><strong>Utilization</strong> הוא ההתחייבות שניצלת ÷ ההתחייבות שקנית. מתחת ל-100%, אתה משלם על כלום. שעות לא מנוצלות של Savings Plan <strong>אבודות לתמיד</strong>; הן לא נצברות.</li>
</ul>
<p>המטרה היא utilization קרוב ל-100%, ו-coverage של בערך <strong>70-85% מה-baseline</strong>, ולא 100% מהשיא. מגיעים לזה בקנייה בשכבות, כשהזול והנוקשה ביותר נמצא למטה:</p>
<pre>  usage ▲
        │        /    /        ← peaks: on-demand (or spot)
        │  //_/  //  /     ← daily variable: spot / on-demand
        │━━━━━━━━━━━━━━━━━━━━━   ← flexible layer: Compute SP / spend-based CUD / Azure SP
        │███████████████████     ← rigid core: EC2 Instance SP / resource CUD / reservation
        └────────────────────▶ time (look at the MINIMUM of the last 30-60 days)</pre>
<p>המילה החשובה בציור היא MINIMUM. מתחייבים למה שרץ גם בלילה הכי שקט של 30-60 הימים האחרונים. מלמטה למעלה, אלה השכבות:</p>
<ol>
<li><strong>הליבה הנוקשה</strong> היא מה שאתה בטוח בו ל-1-3 שנים, למשל fleet של DB שתמיד דולק, או משפחה שהחלטתם שהיא הסטנדרט.</li>
<li><strong>השכבה הגמישה</strong> היא Compute Savings Plans. הם שורדים שינוי משפחה, וגם את המיגרציה ל-ARM שאתה מתכנן.</li>
<li><strong>החלק המשתנה</strong> הולך ל-Spot כשהעבודה סובלת תקלות, ול-on-demand כשלא.</li>
</ol>
<blockquote>⚠️ טיפ לפרודקשן: קנה ב<strong>מנות</strong>, פרוסה כל חודש או רבעון, ולא בקנייה אחת גדולה. כך ההתחייבויות פגות בהדרגה, ואתה לא נתקע עם הימור ענק ל-3 שנים חודש אחרי שינוי ארכיטקטורה.</blockquote>
<p>איך יודעים אם התחייבות מסוימת משתלמת? יש כלל פשוט.</p>`
      }
    },
    {
      h: { en: "When does a commitment pay off?", he: "מתי התחייבות משתלמת?" },
      body: {
        en: `<p>A commitment with a discount of <code>d</code> beats on-demand if the capacity it covers runs more than <code>(1 − d)</code> of the hours. With 30% off, it has to be busy &gt; 70% of the time. With 60% off (3 years), &gt; 40% is enough.</p>
<p>Let's use it on an example (illustrative prices, check current pricing). In the last 60 days, your compute spend at on-demand prices had a <strong>floor of $40/hour</strong> and an average of $55/hour. Try to guess which row wins before you look at the numbers:</p>
<table>
<tr><th>Option</th><th>Math</th><th>Monthly (730 h)</th></tr>
<tr><td>All on-demand</td><td>$55 × 730</td><td>$40,150</td></tr>
<tr><td>Commit $28/h (1y Compute SP, ~30% off) — covers $40/h of on-demand-equivalent usage</td><td>$28 × 730 + ($55 − $40) × 730</td><td>$20,440 + $10,950 = <strong>$31,390</strong> (−22%)</td></tr>
<tr><td>Over-commit $42/h — covers $60/h, more than you ever use</td><td>$42 × 730, utilization ~92% at average, ~67% at the floor</td><td>$30,660, but you lose money every off-peak hour; any downsizing makes it worse</td></tr>
</table>
<p>The commitment of $28 looks too small for a floor of $40, but it isn't. A Savings Plan is expressed in <em>discounted</em> dollars, so at 30% off, $28/h of commitment covers ~$40/h of usage at on-demand prices. The last row looks even cheaper. But it depends on usage never going down, and you pay for unused hours every night.</p>
<p>Before you sign for 3 years, look at the roadmap. Is there a migration coming, such as containers → serverless, x86 → ARM, or a move to another region? If so, take the flexible product even at a lower discount. The 6% you give up is cheaper than 30 months of an unused commitment.</p>
<blockquote>💡 Real world: AWS Cost Explorer has a page for this (Savings Plans, <em>Recommendations</em>) with a lookback of 7, 30 or 60 days. Treat the result as an upper bound. It assumes that the past repeats, and it doesn't know that you're about to right-size.</blockquote>
<p>And that's exactly the thing to do before you buy anything.</p>`,
        he: `<p>התחייבות עם הנחה של <code>d</code> עדיפה על on-demand אם הקיבולת שהיא מכסה רצה יותר מ-<code>(1 − d)</code> מהשעות. בהנחה של 30%, היא צריכה להיות בשימוש יותר מ-70% מהזמן. בהנחה של 60% (3 שנים), מספיק יותר מ-40%.</p>
<p>ננסה את זה על דוגמה (מחירים להמחשה, בדוק מחירים עדכניים). ב-60 הימים האחרונים, להוצאת ה-compute שלך במחירי on-demand הייתה <strong>רצפה של $40 לשעה</strong> וממוצע של $55 לשעה. נסה לנחש איזו שורה מנצחת לפני שאתה מסתכל על המספרים:</p>
<table>
<tr><th>אפשרות</th><th>חישוב</th><th>לחודש (730 שעות)</th></tr>
<tr><td>הכל on-demand</td><td>$55 × 730</td><td>$40,150</td></tr>
<tr><td>התחייבות של $28 לשעה (Compute SP לשנה, ~30% הנחה) — מכסה $40 לשעה של שימוש במחיר on-demand</td><td>$28 × 730 + ($55 − $40) × 730</td><td>$20,440 + $10,950 = <strong>$31,390</strong> (−22%)</td></tr>
<tr><td>התחייבות יתר של $42 לשעה — מכסה $60 לשעה, יותר ממה שאתה משתמש אי פעם</td><td>$42 × 730, utilization של ~92% בממוצע, ~67% ברצפה</td><td>$30,660, אבל אתה מפסיד כסף בכל שעת שפל; כל הקטנה רק מחמירה</td></tr>
</table>
<p>התחייבות של $28 נראית קטנה מדי לרצפה של $40, אבל היא לא. Savings Plan נמדד בדולרים <em>אחרי ההנחה</em>, ולכן בהנחה של 30%, התחייבות של $28 לשעה מכסה שימוש של ~$40 לשעה במחירי on-demand. השורה האחרונה נראית אפילו זולה יותר. אבל היא תלויה בכך שהשימוש אף פעם לא ירד, ובכל לילה משלמים על שעות שלא נוצלו.</p>
<p>לפני שחותמים ל-3 שנים, הסתכל על ה-roadmap. האם מתוכננת מיגרציה, כמו containers ← serverless, או x86 ← ARM, או מעבר ל-region אחר? אם כן, קח את המוצר הגמיש גם בהנחה נמוכה יותר. ה-6% שתוותר עליהם זולים יותר מ-30 חודשים של התחייבות לא מנוצלת.</p>
<blockquote>💡 מהשטח: ב-AWS Cost Explorer יש לזה עמוד (Savings Plans, ואז <em>Recommendations</em>) עם lookback של 7 ימים, 30 יום או 60 יום. התייחס לתוצאה כחסם עליון. היא מניחה שהעבר חוזר על עצמו, והיא לא יודעת שאתה עומד לעשות right-sizing.</blockquote>
<p>וזה בדיוק מה שעושים לפני שקונים משהו.</p>`
      }
    },
    {
      h: { en: "Right-size first, then commit", he: "קודם right-sizing, אחר כך התחייבות" },
      body: {
        en: `<p>If you commit to a fleet that is twice too big, you've locked the waste in for 1-3 years. So the order matters:</p>
<ol>
<li><strong>Remove what is idle</strong>: unattached EBS volumes, old snapshots, stopped resources that still cost money, idle load balancers, and dev environments that run at night and on weekends. Running dev only 50 h/week saves ~70%.</li>
<li><strong>Right-size</strong> with AWS Compute Optimizer, Azure Advisor or GCP Recommender. For Kubernetes, use VPA recommendations or Kubecost. A typical finding is a p95 CPU under 20% on half of the fleet.</li>
<li><strong>Modernize.</strong> Newer generations (m5 → m7i/m7g) usually cost less per unit of work, and gp2 → gp3 saves ~20% on EBS.</li>
<li><strong>Then commit</strong> to the new, lower floor.</li>
</ol>
<p>These commands give you the facts for steps 2 and 4: which instances are the wrong size, and how last month's commitments performed:</p>
<pre># AWS: right-sizing findings for EC2
aws compute-optimizer get-ec2-instance-recommendations \\
  --query 'instanceRecommendations[].[instanceArn,finding,currentInstanceType,recommendationOptions[0].instanceType]' \\
  --output table

# Savings Plans utilization and coverage for last month
aws ce get-savings-plans-utilization --time-period Start=2026-10-01,End=2026-11-01
aws ce get-savings-plans-coverage   --time-period Start=2026-10-01,End=2026-11-01 --granularity MONTHLY</pre>
<p>In the last two outputs, look for the numbers from before: utilization close to 100%, and coverage of about 70-85%.</p>
<blockquote>⚠️ Production tip: buying a commitment is a decision of <strong>finance and engineering</strong> together. Share the plan (amount, term, expected coverage, roadmap risks) with the teams whose services make up the baseline. They're the ones who might make it obsolete without noticing.</blockquote>
<p>Step 3 mentioned m7g, an ARM machine. It's worth a closer look, because ARM is where commitments and engineering meet.</p>`,
        he: `<p>אם תתחייב ל-fleet שגדול פי שניים מדי, נעלת את הבזבוז ל-1-3 שנים. לכן הסדר חשוב:</p>
<ol>
<li><strong>מסירים את מה שלא בשימוש</strong>: EBS volumes לא מחוברים, snapshots ישנים, משאבים עצורים שעדיין עולים כסף, load balancers בלי תנועה, וסביבות dev שרצות בלילות ובסופי שבוע. להריץ dev רק 50 שעות בשבוע חוסך ~70%.</li>
<li><strong>עושים right-sizing</strong> עם AWS Compute Optimizer, Azure Advisor או GCP Recommender. ב-Kubernetes משתמשים בהמלצות של VPA או ב-Kubecost. ממצא טיפוסי הוא p95 CPU מתחת ל-20% על חצי מה-fleet.</li>
<li><strong>עוברים לדור חדש.</strong> דורות חדשים (m5 ← m7i/m7g) בדרך כלל זולים יותר ליחידת עבודה, והמעבר gp2 ← gp3 חוסך ~20% על EBS.</li>
<li><strong>ורק אז מתחייבים</strong> לרצפה החדשה, הנמוכה יותר.</li>
</ol>
<p>הפקודות האלה נותנות את העובדות לצעדים 2 ו-4: אילו instances בגודל לא נכון, ואיך ההתחייבויות תפקדו בחודש שעבר:</p>
<pre># AWS: right-sizing findings for EC2
aws compute-optimizer get-ec2-instance-recommendations \\
  --query 'instanceRecommendations[].[instanceArn,finding,currentInstanceType,recommendationOptions[0].instanceType]' \\
  --output table

# Savings Plans utilization and coverage for last month
aws ce get-savings-plans-utilization --time-period Start=2026-10-01,End=2026-11-01
aws ce get-savings-plans-coverage   --time-period Start=2026-10-01,End=2026-11-01 --granularity MONTHLY</pre>
<p>בשני הפלטים האחרונים, חפש את המספרים מקודם: utilization קרוב ל-100%, ו-coverage של בערך 70-85%.</p>
<blockquote>⚠️ טיפ לפרודקשן: קנייה של התחייבות היא החלטה משותפת של <strong>כספים והנדסה</strong>. שתף את התוכנית (סכום, תקופה, coverage צפוי, סיכוני roadmap) עם הצוותים שהשירותים שלהם מרכיבים את ה-baseline. הם אלה שעלולים להפוך אותה ללא רלוונטית בלי לשים לב.</blockquote>
<p>בצעד 3 הופיע m7g, שהיא מכונת ARM. כדאי לעצור עליה, כי ב-ARM ההתחייבויות וההנדסה נפגשות.</p>`
      }
    },
    {
      h: { en: "Moving to ARM without wasting the commitment", he: "לעבור ל-ARM בלי לבזבז את ההתחייבות" },
      body: {
        en: `<p>ARM instances are typically <strong>~15-20% cheaper per hour</strong> than the x86 equivalent, and AWS claims up to <strong>40% better price-performance</strong> for Graviton. For example (us-east-1, check current pricing), <code>m7i.xlarge</code> is ~$0.2016/h and <code>m7g.xlarge</code> is ~$0.1632/h (−19%). For many Go, Java and Node workloads the Graviton machine also serves more requests per second. GCP has <strong>Axion</strong> (C4A), and Azure has <strong>Cobalt 100</strong> (Dpsv6/Epsv6).</p>
<p>The migration is mostly about images. It has four steps:</p>
<ol>
<li><strong>List the blockers</strong>: native binaries, old base images without an arm64 variant, Python wheels or JNI libraries without aarch64 builds, and x86-only agents (security, APM).</li>
<li><strong>Build multi-arch images</strong>: one tag that points to a manifest list with both architectures. The commands are below.</li>
<li><strong>Run a canary.</strong> Let Karpenter allow both architectures (<code>kubernetes.io/arch In [amd64, arm64]</code>), or pin 10% of the replicas with a Deployment that has <code>nodeSelector: kubernetes.io/arch: arm64</code>. Compare latency, errors and CPU per request.</li>
<li><strong>Roll out</strong> one service at a time, and then plan the commitments again. An EC2 Instance SP for <code>m7i</code> doesn't cover <code>m7g</code>.</li>
</ol>
<p>For step 2, <code>buildx</code> builds both variants and pushes them together. The last command lets you check that the tag really holds two architectures:</p>
<pre>docker buildx create --use --name multi
docker buildx build --platform linux/amd64,linux/arm64 \\
  -t 1234.dkr.ecr.us-east-1.amazonaws.com/api:1.42 --push .
docker buildx imagetools inspect 1234.dkr.ecr.us-east-1.amazonaws.com/api:1.42</pre>
<p>Building arm64 through emulation (QEMU) is slow, so use native ARM runners in CI (GitHub <code>ubuntu-24.04-arm</code>, CodeBuild ARM, self-hosted Graviton).</p>
<blockquote>💡 Real world: the cheapest ARM wins are managed services. Moving RDS/Aurora, ElastiCache, OpenSearch or Lambda to Graviton is a config change with no image to rebuild, and it's often ~10-20% cheaper.</blockquote>
<p>Look again at the slide with "save 72%". That's a rigid plan for one family, and the ARM migration would have broken it. A flexible plan at the size of the floor gives a smaller discount and survives the change. So clean up, find the minimum of the last 60 days, commit to part of it, and repeat every quarter. For what runs above the floor, go back to <a href="#/lesson/cloud-spot-instances">spot instances</a>. For the wider picture of cloud cost, continue to <a href="#/lesson/cloud-finops">FinOps</a>.</p>`,
        he: `<p>מכונות ARM בדרך כלל <strong>זולות ב-~15-20% לשעה</strong> מהמקבילה ב-x86, ו-AWS טוענים לשיפור של עד <strong>40% ב-price-performance</strong> ב-Graviton. לדוגמה (us-east-1, בדוק מחירים עדכניים), <code>m7i.xlarge</code> עולה ~$0.2016 לשעה ו-<code>m7g.xlarge</code> עולה ~$0.1632 לשעה (−19%). בהרבה workloads של Go, Java ו-Node מכונת ה-Graviton גם מגישה יותר בקשות בשנייה. ב-GCP יש <strong>Axion</strong> (C4A), וב-Azure יש <strong>Cobalt 100</strong> (Dpsv6/Epsv6).</p>
<p>רוב המיגרציה היא עבודה על images. יש בה ארבעה צעדים:</p>
<ol>
<li><strong>ממפים את החסמים</strong>: binaries שהם native, base images ישנים בלי גרסת arm64, Python wheels או ספריות JNI בלי build ל-aarch64, ו-agents שקיימים רק ל-x86 (אבטחה, APM).</li>
<li><strong>בונים multi-arch images</strong>: tag אחד שמצביע על manifest list עם שתי הארכיטקטורות. הפקודות בהמשך.</li>
<li><strong>מריצים canary.</strong> מרשים ל-Karpenter את שתי הארכיטקטורות (<code>kubernetes.io/arch In [amd64, arm64]</code>), או מצמידים 10% מה-replicas עם Deployment שיש בו <code>nodeSelector: kubernetes.io/arch: arm64</code>. משווים latency, שגיאות ו-CPU לבקשה.</li>
<li><strong>עושים rollout</strong> שירות אחר שירות, ואז מתכננים מחדש את ההתחייבויות. EC2 Instance SP על <code>m7i</code> לא מכסה <code>m7g</code>.</li>
</ol>
<p>בצעד 2, הכלי <code>buildx</code> בונה את שתי הגרסאות ודוחף אותן ביחד. בפקודה האחרונה אפשר לבדוק שה-tag באמת מכיל שתי ארכיטקטורות:</p>
<pre>docker buildx create --use --name multi
docker buildx build --platform linux/amd64,linux/arm64 \\
  -t 1234.dkr.ecr.us-east-1.amazonaws.com/api:1.42 --push .
docker buildx imagetools inspect 1234.dkr.ecr.us-east-1.amazonaws.com/api:1.42</pre>
<p>Build של arm64 דרך אמולציה (QEMU) איטי, ולכן השתמש ב-runners של ARM ב-CI (<code>ubuntu-24.04-arm</code> של GitHub, CodeBuild ARM, או Graviton בניהול עצמי).</p>
<blockquote>💡 מהשטח: הרווחים הקלים ביותר ב-ARM הם בשירותים מנוהלים. להעביר את RDS/Aurora, ElastiCache, OpenSearch או Lambda ל-Graviton זה שינוי config בלי image לבנות מחדש, ולרוב זה זול יותר ב-~10-20%.</blockquote>
<p>הסתכל שוב על השקף עם "חסוך 72%". זאת תוכנית נוקשה למשפחה אחת, והמיגרציה ל-ARM הייתה שוברת אותה. תוכנית גמישה בגודל של הרצפה נותנת הנחה קטנה יותר ושורדת את השינוי. אז נקה, מצא את המינימום של 60 הימים האחרונים, התחייב לחלק ממנו, וחזור על זה כל רבעון. למה שרץ מעל הרצפה, חזור אל <a href="#/lesson/cloud-spot-instances">השיעור על Spot</a>. לתמונה הרחבה של עלויות בענן, המשך אל <a href="#/lesson/cloud-finops">FinOps</a>.</p>`
      }
    }
  ],
  handsOn: [
    { cmd: "aws ce get-savings-plans-purchase-recommendation --savings-plans-type COMPUTE_SP --term-in-years ONE_YEAR --payment-option NO_UPFRONT --lookback-period-in-days THIRTY_DAYS",
      what: t("AWS's own recommendation: hourly commitment, estimated savings and expected utilization for a 1-year Compute SP.", "ההמלצה של AWS עצמם: התחייבות לשעה, חיסכון משוער ו-utilization צפוי ל-Compute SP לשנה.") },
    { cmd: "aws ce get-savings-plans-utilization --time-period Start=2026-10-01,End=2026-11-01",
      what: t("Is the commitment you already bought fully used? Anything below ~98% deserves a look.", "האם ההתחייבות שכבר קנית מנוצלת במלואה? כל דבר מתחת ל-~98% שווה בדיקה.") },
    { cmd: "aws compute-optimizer get-ec2-instance-recommendations --query 'instanceRecommendations[?finding==`OVER_PROVISIONED`].[currentInstanceType,recommendationOptions[0].instanceType]' --output table",
      what: t("Over-provisioned instances and the suggested smaller type — do this before committing.", "Instances עם הקצאת יתר והסוג הקטן שמוצע — לעשות את זה לפני שמתחייבים.") },
    { cmd: "docker buildx build --platform linux/amd64,linux/arm64 -t REGISTRY/app:TAG --push . && docker buildx imagetools inspect REGISTRY/app:TAG",
      what: t("Build and push a multi-arch image, then verify the manifest lists both linux/amd64 and linux/arm64.", "לבנות ולדחוף image רב-ארכיטקטורה, ולוודא שה-manifest מכיל גם linux/amd64 וגם linux/arm64.") },
    { cmd: "gcloud compute commitments list --format='table(name,region,plan,status,endTimestamp)'",
      what: t("GCP: list CUDs with plan (12/36 months) and end dates so renewals don't surprise you.", "GCP: רשימת CUDs עם plan (12 או 36 חודשים) ותאריכי סיום, כדי שחידושים לא יפתיעו אותך.") }
  ],
  mnemonic: t("Size, then sign, then switch: right-size → commit to the floor (not the peak) → move to ARM. Coverage says 'how much is covered', utilization says 'how much is wasted'.", "קודם מידה, אחר כך חתימה, ואז החלפה: right-sizing ← התחייבות על הרצפה (לא על ה-peak) ← מעבר ל-ARM. Coverage אומר כמה מכוסה, utilization אומר כמה מתבזבז."),
  pitfalls: [
    t("Committing to peak or average instead of the floor — utilization drops below 100% every quiet hour, and unused hours are gone.", "להתחייב על ה-peak או על הממוצע במקום על הרצפה — ה-utilization יורד מתחת ל-100% בכל שעה שקטה, ושעות לא מנוצלות הולכות לאיבוד."),
    t("Buying a 3-year EC2 Instance SP for m6i right before migrating to Graviton — it won't cover the new family.", "לקנות EC2 Instance SP ל-3 שנים על m6i רגע לפני מעבר ל-Graviton — הוא לא יכסה את המשפחה החדשה."),
    t("Forgetting that Savings Plans don't cover RDS/ElastiCache/OpenSearch the same way — those need RIs or the newer database-specific plans.", "לשכוח ש-Savings Plans לא מכסים RDS/ElastiCache/OpenSearch באותה צורה — הם צריכים RIs או את התוכניות החדשות שמיועדות ל-databases."),
    t("Multi-arch image with an x86-only sidecar or init container: the Pod lands on ARM and fails with 'exec format error'.", "Image רב-ארכיטקטורה עם sidecar או init container שקיים רק ל-x86: ה-Pod נוחת על ARM ונופל עם 'exec format error'.")
  ],
  interview: [
    { q: t("Compute Savings Plan or EC2 Instance Savings Plan?", "Compute Savings Plan או EC2 Instance Savings Plan?"),
      a: t("Instance SP gives ~6-10 points more discount but locks family+region. Use it only for a core you're sure about for the whole term. For everything else — especially with Karpenter churn, an ARM migration or Fargate/Lambda usage — the Compute SP survives change. Typical answer: small rigid core in Instance SP, bigger flexible layer in Compute SP, buy in tranches.", "Instance SP נותן ~6-10 נקודות הנחה יותר אבל נועל משפחה ו-region. משתמשים בו רק לליבה שאתה בטוח בה לכל התקופה. לכל השאר — במיוחד עם churn של Karpenter, מיגרציה ל-ARM או שימוש ב-Fargate/Lambda — ה-Compute SP שורד שינויים. תשובה טיפוסית: ליבה קשיחה קטנה ב-Instance SP, שכבה גמישה גדולה יותר ב-Compute SP, וקנייה במנות.") },
    { q: t("Utilization is 100% but coverage is 40%. What does it mean and what do you do?", "ה-utilization הוא 100% אבל ה-coverage הוא 40%. מה זה אומר ומה עושים?"),
      a: t("You use everything you bought, but most steady usage is still paying on-demand. Check the usage floor over 30-60 days after right-sizing, and buy an additional tranche up to ~70-85% of that floor. If the uncovered part is spiky, it may belong on spot instead.", "אתה מנצל את כל מה שקנית, אבל רוב השימוש היציב עדיין משלם on-demand. תבדוק את רצפת השימוש ב-30-60 ימים אחרי right-sizing, ותקנה מנה נוספת עד ~70-85% מהרצפה הזו. אם החלק שלא מכוסה הוא קוצני, אולי הוא שייך ל-Spot.") }
  ],
  quiz: [
    { q: t("A 1-year commitment gives 30% off. Above what share of hours must the covered capacity run to break even?", "התחייבות לשנה נותנת 30% הנחה. מעל איזה אחוז מהשעות הקיבולת המכוסה צריכה לרוץ כדי להגיע ל-break-even?"),
      options: [t("30%", "30%"), t("50%", "50%"), t("70%", "70%"), t("100%", "100%")],
      answer: 2, explain: t("Break-even when usage share > 1 − discount = 70%. Below that, on-demand would have been cheaper.", "Break-even כשאחוז השימוש > 1 פחות ההנחה = 70%. מתחת לזה, on-demand היה זול יותר.") },
    { q: t("Which AWS instrument still covers your planned move from m6i to Graviton m7g and some Fargate tasks?", "איזה מכשיר של AWS ימשיך לכסות את המעבר המתוכנן מ-m6i ל-Graviton m7g ועוד כמה tasks של Fargate?"),
      options: [t("Standard Reserved Instance for m6i", "Standard Reserved Instance ל-m6i"), t("EC2 Instance Savings Plan for m6i", "EC2 Instance Savings Plan ל-m6i"), t("Compute Savings Plan", "Compute Savings Plan"), t("Spot block", "Spot block")],
      answer: 2, explain: t("Compute SPs apply across families, regions and OS, plus Fargate and Lambda. The other two are tied to the m6i family.", "Compute SP חל בין משפחות, regions ו-OS, וגם על Fargate ו-Lambda. השניים האחרים קשורים למשפחת m6i.") },
    { q: t("What does Savings Plan 'utilization' measure?", "מה מודד 'utilization' של Savings Plan?"),
      options: [t("CPU usage of covered instances", "ניצול CPU של ה-instances המכוסים"), t("Share of eligible usage billed at the committed rate", "החלק מהשימוש הזכאי שמחויב בתעריף ההתחייבות"), t("Share of the purchased commitment actually consumed", "החלק מההתחייבות שנקנתה שנוצל בפועל"), t("Discount percentage vs on-demand", "אחוז ההנחה לעומת on-demand")],
      answer: 2, explain: t("Utilization = consumed ÷ purchased commitment (waste indicator). Option B is coverage.", "Utilization = מה שנוצל ÷ ההתחייבות שנקנתה (מדד בזבוז). אפשרות ב' זה coverage.") },
    { q: t("A Pod using a multi-arch image crashes on ARM nodes with 'exec format error'. Most likely cause?", "Pod עם image רב-ארכיטקטורה קורס על nodes של ARM עם 'exec format error'. מה הסיבה הכי סבירה?"),
      options: [t("Graviton doesn't support containers", "Graviton לא תומך ב-containers"), t("A sidecar or init container image is amd64-only", "ה-image של sidecar או init container קיים רק ל-amd64"), t("The node is out of memory", "ל-node נגמר הזיכרון"), t("kube-proxy is misconfigured", "kube-proxy מוגדר לא נכון")],
      answer: 1, explain: t("Every container in the Pod needs an arm64 variant. Check with docker buildx imagetools inspect for each image.", "כל container ב-Pod צריך גרסת arm64. בודקים עם docker buildx imagetools inspect לכל image.") }
  ],
  related: ["cloud-finops", "k8s-cost", "cloud-spot-instances", "k8s-node-autoprovisioning", "docker-images", "rel-capacity-planning"]
});

window.INFRA.glossary.push(
  { term: "Reserved Instance (RI)", track: "cloud", def: t("A 1- or 3-year commitment to specific instance attributes for up to ~72% off; on AWS now mostly used for RDS, ElastiCache, OpenSearch and Redshift.", "התחייבות ל-1 או 3 שנים על מאפייני instance ספציפיים בהנחה של עד ~72%; ב-AWS היום משתמשים בזה בעיקר ל-RDS, ElastiCache, OpenSearch ו-Redshift."), lesson: "cloud-commitments" },
  { term: "Committed Use Discount (CUD)", track: "cloud", def: t("GCP's commitment: resource-based (vCPU/memory of a machine series in a region) or spend-based ($/hour across services), 1 or 3 years.", "ההתחייבות של GCP: resource-based (vCPU וזיכרון של machine series ב-region) או spend-based ($ לשעה בין שירותים), לשנה או 3 שנים."), lesson: "cloud-commitments" },
  { term: "Commitment utilization vs coverage", track: "cloud", def: t("Utilization = share of purchased commitment actually used (waste). Coverage = share of eligible usage billed at committed rates (missed savings).", "Utilization = החלק מההתחייבות שנקנתה שבאמת נוצל (בזבוז). Coverage = החלק מהשימוש הזכאי שמחויב בתעריף התחייבות (חיסכון שפספסת)."), lesson: "cloud-commitments" },
  { term: "Graviton", track: "cloud", def: t("AWS's ARM-based CPUs (m7g, c8g, r8g…), typically ~20% cheaper per hour than x86 equivalents with better price-performance; needs multi-arch images.", "המעבדים מבוססי ARM של AWS (m7g, c8g, r8g…), בדרך כלל זולים ב-~20% לשעה מהמקבילים ב-x86 עם price-performance טוב יותר; צריך images רב-ארכיטקטורה."), lesson: "cloud-commitments" }
);

/* ------------------------------------------------- 3. Data transfer costs */
window.INFRA.lessons.push({
  id: "cloud-data-transfer-costs",
  track: "cloud",
  order: 72,
  icon: "🚚",
  level: 3,
  minutes: 16,
  title: t("Data Transfer & Egress Costs: the Hidden Bill", "עלויות Data Transfer ו-Egress: החשבון הנסתר"),
  tldr: t(
    "In the cloud, data going in is free and almost everything else costs per GB: internet egress (~$0.09/GB), cross-AZ ($0.01/GB each way), inter-region (~$0.02/GB) and NAT gateway processing ($0.045/GB on top). Fix it with free S3/DynamoDB gateway endpoints, zone-aware routing for chatty paths, CDN offload, and by finding the flows in CUR and VPC flow logs.",
    "בענן, נתונים שנכנסים הם בחינם וכמעט כל השאר עולה לפי GB: egress לאינטרנט (~$0.09 ל-GB), בין AZs ($0.01 ל-GB לכל כיוון), בין regions (~$0.02 ל-GB) ו-processing של NAT gateway ($0.045 ל-GB על הדרך). מתקנים עם gateway endpoints בחינם ל-S3 ול-DynamoDB, routing שמודע ל-zone לנתיבים פטפטנים, offload ל-CDN, ומציאת ה-flows ב-CUR וב-VPC flow logs."
  ),
  intro: {
    en: `<p>The invoice has a line called EC2-Other, and it's bigger than your databases. Nobody bought anything by that name. It turns out to be the network: every time a node pulls an image, a service calls another one in the next AZ, or Kafka copies a message, a small meter runs.</p>
<p>The price per gigabyte looks harmless, so the problem hides until the volume grows. In this lesson we'll read the price list, calculate three common cases, and fix each one with an endpoint, a routing setting or a CDN. By the end you'll be able to trace the line on the invoice to the exact machine that causes it.</p>`,
    he: `<p>בחשבונית יש שורה בשם EC2-Other, והיא גדולה יותר מהדאטהבייסים שלך. אף אחד לא קנה משהו בשם הזה. מתברר שזאת הרשת: בכל פעם ש-node מושך image, ששירות קורא לשירות אחר ב-AZ השכן, או ש-Kafka מעתיק הודעה, מונה קטן רץ.</p>
<p>המחיר לגיגה נראה לא מזיק, ולכן הבעיה מסתתרת עד שהנפח גדל. בשיעור הזה נקרא את המחירון, נחשב שלושה מקרים נפוצים, ונתקן כל אחד עם endpoint, הגדרת routing או CDN. בסוף תדע לעקוב מהשורה בחשבונית עד למכונה המדויקת שגורמת לה.</p>`
  },
  analogy: t(
    "The cloud is a city where entering is free but every bridge has a toll booth. Walking inside your own neighborhood (same AZ) is free. Crossing to the next neighborhood (another AZ) costs a coin each way, driving to another city (region) costs more, and leaving the country (internet) costs most. The NAT gateway is a private toll road you built yourself — and it charges you per kilogram of cargo, even when the destination was next door all along.",
    "הענן הוא עיר שהכניסה אליה בחינם אבל על כל גשר יש עמדת אגרה. ללכת בתוך השכונה שלך (אותו AZ) זה בחינם. לעבור לשכונה הבאה (AZ אחר) עולה מטבע לכל כיוון, לנסוע לעיר אחרת (region) עולה יותר, ולצאת מהמדינה (אינטרנט) הכי יקר. ה-NAT gateway הוא כביש אגרה פרטי שבנית בעצמך — והוא גובה ממך לפי קילו מטען, גם כשהיעד היה כל הזמן בבית ממול."
  ),
  sections: [
    {
      h: { en: "What does a gigabyte cost? It depends on the road", he: "כמה עולה גיגה? תלוי בדרך" },
      body: {
        en: `<p>The same gigabyte can be free or cost ten cents, depending on the path it takes. This is the AWS map (prices are illustrative). The last column is the name you'll see in the bill, and we'll use it at the end:</p>
<table>
<tr><th>Path</th><th>Typical price (us-east-1, check current pricing)</th><th>Billing line (usage type)</th></tr>
<tr><td>Internet → AWS (ingress)</td><td>free</td><td>—</td></tr>
<tr><td>Same AZ, private IP</td><td>free</td><td>—</td></tr>
<tr><td><strong>Cross-AZ</strong> in a region</td><td>$0.01/GB <strong>out + $0.01/GB in</strong> = $0.02/GB effective</td><td><code>DataTransfer-Regional-Bytes</code></td></tr>
<tr><td>Inter-region</td><td>~$0.02/GB (varies by pair)</td><td><code>USE1-EUW1-AWS-Out-Bytes</code></td></tr>
<tr><td><strong>Internet egress</strong></td><td>~$0.09/GB first 10 TB/month, sliding down to ~$0.05 (100 GB/month free)</td><td><code>DataTransfer-Out-Bytes</code></td></tr>
<tr><td><strong>NAT gateway</strong></td><td>$0.045/h per gateway + <strong>$0.045/GB processed</strong> (both directions), plus normal transfer charges</td><td><code>NatGateway-Hours</code>, <code>NatGateway-Bytes</code></td></tr>
<tr><td>Interface endpoint / PrivateLink</td><td>~$0.01/h per AZ + ~$0.01/GB processed</td><td><code>VpcEndpoint-Hours</code>, <code>VpcEndpoint-Bytes</code></td></tr>
<tr><td>Gateway endpoint (S3, DynamoDB)</td><td><strong>free</strong></td><td>—</td></tr>
<tr><td>Transit Gateway</td><td>~$0.05/h per attachment + $0.02/GB processed</td><td><code>TransitGateway-Bytes</code></td></tr>
<tr><td>AWS origin → CloudFront</td><td>free; CloudFront → viewers from ~$0.085/GB, cheaper at volume</td><td><code>CloudFront-Out-Bytes</code></td></tr>
</table>
<p>Two rows deserve attention. Cross-AZ traffic is charged on both sides, so $0.01 is really $0.02. And NAT charges for <em>every</em> gigabyte that passes through, in both directions, on top of the normal transfer price.</p>
<p>In the other clouds the idea is the same. GCP charges ~$0.01/GB between zones in a region, and has similar per-GB processing for Cloud NAT. Azure's egress is ~$0.087/GB, and its NAT Gateway also bills per GB processed. The rules between zones differ by provider, so check current pricing.</p>
<blockquote>💡 Real world: two facts surprise everyone. (1) Calling the public or Elastic IP of an instance in your own region is <em>not</em> "same AZ, free". It's billed like cross-AZ, even when the instance is next door. (2) An NLB with cross-zone load balancing bills cross-AZ data, while cross-zone on an ALB is free.</blockquote>
<p>Cents per gigabyte are hard to feel, so let's multiply.</p>`,
        he: `<p>אותו גיגה יכול להיות בחינם או לעלות עשרה סנט, תלוי בדרך שהוא עובר. זאת המפה של AWS (המחירים להמחשה). העמודה האחרונה היא השם שתראה בחשבון, ונשתמש בה בסוף:</p>
<table>
<tr><th>נתיב</th><th>מחיר טיפוסי (us-east-1, תבדוק מחירים עדכניים)</th><th>שורה בחשבון (usage type)</th></tr>
<tr><td>אינטרנט ← AWS (ingress)</td><td>בחינם</td><td>—</td></tr>
<tr><td>אותו AZ, IP פרטי</td><td>בחינם</td><td>—</td></tr>
<tr><td><strong>בין AZs</strong> באותו region</td><td>$0.01 ל-GB <strong>ביציאה + $0.01 ל-GB בכניסה</strong> = $0.02 ל-GB בפועל</td><td><code>DataTransfer-Regional-Bytes</code></td></tr>
<tr><td>בין regions</td><td>~$0.02 ל-GB (משתנה לפי הזוג)</td><td><code>USE1-EUW1-AWS-Out-Bytes</code></td></tr>
<tr><td><strong>Egress לאינטרנט</strong></td><td>~$0.09 ל-GB ב-10 TB הראשונים בחודש, ויורד עד ~$0.05 (100 GB בחודש בחינם)</td><td><code>DataTransfer-Out-Bytes</code></td></tr>
<tr><td><strong>NAT gateway</strong></td><td>$0.045 לשעה לכל gateway + <strong>$0.045 לכל GB שעובר</strong> (בשני הכיוונים), ועוד חיובי transfer רגילים</td><td><code>NatGateway-Hours</code>, <code>NatGateway-Bytes</code></td></tr>
<tr><td>Interface endpoint / PrivateLink</td><td>~$0.01 לשעה לכל AZ + ~$0.01 לכל GB שעובר</td><td><code>VpcEndpoint-Hours</code>, <code>VpcEndpoint-Bytes</code></td></tr>
<tr><td>Gateway endpoint (S3, DynamoDB)</td><td><strong>בחינם</strong></td><td>—</td></tr>
<tr><td>Transit Gateway</td><td>~$0.05 לשעה לכל attachment + $0.02 לכל GB שעובר</td><td><code>TransitGateway-Bytes</code></td></tr>
<tr><td>Origin ב-AWS ← CloudFront</td><td>בחינם; מ-CloudFront לגולשים מ-~$0.085 ל-GB, זול יותר בנפחים</td><td><code>CloudFront-Out-Bytes</code></td></tr>
</table>
<p>שתי שורות שוות תשומת לב. תעבורה בין AZs מחויבת בשני הצדדים, ולכן $0.01 הוא בעצם $0.02. ו-NAT גובה על <em>כל</em> גיגה שעובר דרכו, בשני הכיוונים, בנוסף למחיר ההעברה הרגיל.</p>
<p>בעננים האחרים הרעיון זהה. GCP גובה ~$0.01 ל-GB בין zones באותו region, ויש לו processing דומה לפי GB ב-Cloud NAT. ב-Azure ה-egress הוא ~$0.087 ל-GB, וגם ה-NAT Gateway מחייב לפי GB. הכללים בין zones שונים מספק לספק, אז בדוק מחירים עדכניים.</p>
<blockquote>💡 מהשטח: שתי עובדות מפתיעות את כולם. (1) פנייה ל-IP ציבורי או ל-Elastic IP של instance ב-region שלך היא <em>לא</em> "אותו AZ, חינם". היא מחויבת כמו cross-AZ, גם כשה-instance נמצא ממש ליד. (2) NLB עם cross-zone load balancing מחייב על תעבורה בין AZs, ואילו cross-zone ב-ALB הוא בחינם.</blockquote>
<p>קשה להרגיש סנטים לגיגה, אז נכפיל.</p>`
      }
    },
    {
      h: { en: "Three designs, three bills", he: "שלושה תכנונים, שלושה חשבונות" },
      body: {
        en: `<p><strong>1. Images and S3 through NAT.</strong> Take an EKS cluster with 200 nodes in private subnets. Each node pulls ~5 GB of images a day (Karpenter replaces nodes, and there are deploys), and batch jobs read 20 TB a month from S3. All of it goes through 3 NAT gateways:</p>
<pre>image pulls : 200 × 5 GB × 30   = 30 TB
S3 reads    :                     20 TB
NAT bytes   : 50,000 GB × $0.045  = $2,250 / month
NAT hours   : 3 × 730 × $0.045    = $   99 / month
Fix         : S3 gateway endpoint (free) + ECR interface endpoints
              (ecr.api, ecr.dkr; layers come from S3 → gateway endpoint)
After       : ~$0 for S3; ECR endpoint hours 2 × 3 AZ × 730 × $0.01 ≈ $44
              + processed bytes on the endpoint (~$0.01/GB) ≈ $300</pre>
<p>Almost the whole amount is processing, and none of the traffic had to leave AWS. The fix costs nothing for S3 and a few hundred dollars for ECR.</p>
<p><strong>2. Chatty microservices across AZs.</strong> Service A calls service B 400 times a second and gets responses of 2 MB. The Pods are spread evenly over 3 AZs, so ~2/3 of the calls cross an AZ. Guess the monthly cost before you read the last line:</p>
<pre>400 req/s × 2 MB        = 800 MB/s
× 2,592,000 s/month     ≈ 2,074 TB ≈ 2.07 PB/month
cross-AZ share 2/3      ≈ 1,383 TB = 1,383,000 GB
× $0.02/GB              ≈ $27,600 / month</pre>
<p>That's for one hot path. Compressing the responses (gzip or zstd, ~5-10× on JSON) and zone-aware routing usually cut it by an order of magnitude.</p>
<p><strong>3. Kafka replication.</strong> With RF=3 across 3 AZs, every 1 GB produced crosses AZs twice for replication. Consumers that read from leaders in other AZs add more. For 100 TB produced in a month, that's about 200 TB of replication and ~67 TB of consumer traffic, or <strong>~$5,300/month</strong>. Fetch-from-follower (KIP-392, <code>client.rack</code> + <code>replica.selector.class=RackAwareReplicaSelector</code>) removes the consumers' part.</p>
<p>Each of these has a different fix. We'll start with the easiest one.</p>`,
        he: `<p><strong>1. Images ו-S3 דרך NAT.</strong> קח cluster של EKS עם 200 nodes ב-subnets פרטיים. כל node מושך ~5 GB של images ביום (Karpenter מחליף nodes, ויש deploys), ו-batch jobs קוראים 20 TB בחודש מ-S3. הכול עובר דרך 3 NAT gateways:</p>
<pre>image pulls : 200 × 5 GB × 30   = 30 TB
S3 reads    :                     20 TB
NAT bytes   : 50,000 GB × $0.045  = $2,250 / month
NAT hours   : 3 × 730 × $0.045    = $   99 / month
Fix         : S3 gateway endpoint (free) + ECR interface endpoints
              (ecr.api, ecr.dkr; layers come from S3 → gateway endpoint)
After       : ~$0 for S3; ECR endpoint hours 2 × 3 AZ × 730 × $0.01 ≈ $44
              + processed bytes on the endpoint (~$0.01/GB) ≈ $300</pre>
<p>כמעט כל הסכום הוא processing, ושום חלק מהתעבורה לא היה צריך לצאת מ-AWS. התיקון לא עולה כלום ל-S3, ועולה כמה מאות דולרים ל-ECR.</p>
<p><strong>2. Microservices פטפטנים בין AZs.</strong> שירות A קורא לשירות B 400 פעמים בשנייה ומקבל תשובות של 2 MB. ה-Pods מפוזרים שווה בשווה על 3 AZs, ולכן ~2/3 מהקריאות חוצות AZ. נסה לנחש את העלות החודשית לפני שאתה קורא את השורה האחרונה:</p>
<pre>400 req/s × 2 MB        = 800 MB/s
× 2,592,000 s/month     ≈ 2,074 TB ≈ 2.07 PB/month
cross-AZ share 2/3      ≈ 1,383 TB = 1,383,000 GB
× $0.02/GB              ≈ $27,600 / month</pre>
<p>וזה רק נתיב חם אחד. דחיסה של התשובות (gzip או zstd, פי 5-10 בערך על JSON) ו-routing שמודע ל-zone בדרך כלל מורידים את זה בסדר גודל.</p>
<p><strong>3. Replication של Kafka.</strong> עם RF=3 על 3 AZs, כל 1 GB שנכתב חוצה AZs פעמיים בשביל ה-replication. Consumers שקוראים מ-leaders ב-AZs אחרים מוסיפים עוד. על 100 TB שנכתבים בחודש, אלה בערך 200 TB של replication ועוד ~67 TB של consumers, כלומר <strong>~$5,300 לחודש</strong>. Fetch-from-follower (KIP-392, עם <code>client.rack</code> + <code>replica.selector.class=RackAwareReplicaSelector</code>) מוריד את החלק של ה-consumers.</p>
<p>לכל אחד מאלה יש תיקון אחר. נתחיל מהקל ביותר.</p>`
      }
    },
    {
      h: { en: "A private road that costs nothing (or a little)", he: "דרך פרטית שלא עולה כלום (או עולה מעט)" },
      body: {
        en: `<p><strong>Gateway endpoints</strong> exist only for S3 and DynamoDB. They're entries in a route table, with no hourly fee and no per-GB fee, so there's almost no reason not to have them in every VPC. One command adds the S3 one to all the private route tables:</p>
<pre>aws ec2 create-vpc-endpoint --vpc-id vpc-0abc \\
  --vpc-endpoint-type Gateway \\
  --service-name com.amazonaws.us-east-1.s3 \\
  --route-table-ids rtb-priv-a rtb-priv-b rtb-priv-c</pre>
<p>From now on, traffic from these subnets to S3 skips the NAT. That includes the image layers of ECR, because ECR stores them in S3.</p>
<p>For other services there are <strong>interface endpoints</strong> (PrivateLink). They put an ENI in each AZ, for ECR, STS, CloudWatch Logs, Secrets Manager, SQS and third-party SaaS. These cost money: ~$0.01/h <em>per AZ</em>, which is <strong>~$22/month for an endpoint in 3 AZs</strong>, plus ~$0.01/GB. That beats NAT ($0.045/GB) once a service moves more than a couple of TB a month. But it adds up too: 15 endpoints × 40 VPCs is ≈ $13,000/month, before any traffic. A few rules help:</p>
<ul>
<li>Put the interface endpoints in one <strong>shared-services VPC</strong>, and share the Route 53 private hosted zones with the spokes. Transit Gateway adds $0.02/GB, so keep the high-volume services (ECR, S3) local.</li>
<li>Create endpoints only for services with real volume. CloudWatch Logs and ECR are usually worth it, and an API you rarely call is not.</li>
<li>For S3, prefer the <strong>gateway</strong> endpoint. The S3 interface endpoint is meant for access from on-prem or peered networks, and it costs per GB.</li>
</ul>
<blockquote>⚠️ Production tip: a gateway endpoint helps only with buckets <strong>in the same region</strong>. Reading from a bucket in another region still goes through NAT and pays for inter-region transfer. Check your bucket policies too. An <code>aws:SourceVpce</code> condition is a good way to force the endpoint path.</blockquote>
<p>Endpoints fix the first bill. The second one is between our own services, so it needs a different approach.</p>`,
        he: `<p><strong>Gateway endpoints</strong> קיימים רק ל-S3 ול-DynamoDB. הם רשומות ב-route table, בלי תשלום לשעה ובלי תשלום ל-GB, ולכן כמעט אין סיבה שלא יהיו בכל VPC. פקודה אחת מוסיפה את זה של S3 לכל ה-route tables הפרטיים:</p>
<pre>aws ec2 create-vpc-endpoint --vpc-id vpc-0abc \\
  --vpc-endpoint-type Gateway \\
  --service-name com.amazonaws.us-east-1.s3 \\
  --route-table-ids rtb-priv-a rtb-priv-b rtb-priv-c</pre>
<p>מעכשיו, תעבורה מה-subnets האלה ל-S3 מדלגת על ה-NAT. זה כולל את ה-layers של images ב-ECR, כי ECR שומר אותם ב-S3.</p>
<p>לשירותים אחרים יש <strong>interface endpoints</strong> (PrivateLink). הם שמים ENI בכל AZ, עבור ECR, STS, CloudWatch Logs, Secrets Manager, SQS ו-SaaS של צד שלישי. אלה עולים כסף: ~$0.01 לשעה <em>לכל AZ</em>, כלומר <strong>~$22 לחודש ל-endpoint ב-3 AZs</strong>, ועוד ~$0.01 ל-GB. זה עדיף על NAT ($0.045 ל-GB) ברגע ששירות מעביר יותר מכמה TB בחודש. אבל גם זה מצטבר: 15 endpoints × 40 VPCs הם ≈ $13,000 לחודש, עוד לפני תעבורה. כמה כללים עוזרים:</p>
<ul>
<li>רכז את ה-interface endpoints ב-<strong>shared-services VPC</strong> אחד, ושתף את ה-private hosted zones של Route 53 עם ה-spokes. Transit Gateway מוסיף $0.02 ל-GB, אז השאר את השירותים עם הנפח הגבוה (ECR, S3) מקומיים.</li>
<li>צור endpoints רק לשירותים עם נפח אמיתי. CloudWatch Logs ו-ECR בדרך כלל שווים את זה, ו-API שקוראים לו לעיתים רחוקות לא.</li>
<li>ל-S3, העדף את ה-<strong>gateway</strong> endpoint. ה-interface endpoint של S3 נועד לגישה מ-on-prem או מרשתות ב-peering, והוא עולה לפי GB.</li>
</ul>
<blockquote>⚠️ טיפ לפרודקשן: gateway endpoint עוזר רק ל-buckets <strong>באותו region</strong>. קריאה מ-bucket ב-region אחר עדיין עוברת דרך NAT ומשלמת על העברה בין regions. בדוק גם את ה-bucket policies. תנאי <code>aws:SourceVpce</code> הוא דרך טובה לאכוף את המסלול דרך ה-endpoint.</blockquote>
<p>ה-endpoints מתקנים את החשבון הראשון. השני הוא בין השירותים שלנו, ולכן הוא דורש גישה אחרת.</p>`
      }
    },
    {
      h: { en: "Staying in the zone without losing HA", he: "להישאר ב-zone בלי לוותר על HA" },
      body: {
        en: `<p>If A calls a copy of B in its own AZ, the traffic is free, and each hop is also ~0.1-0.3 ms faster. The risk is going too far. If everything is pinned to one AZ, you lose HA. What we want is to <strong>prefer</strong> the same zone, and <strong>fail over</strong> to another when we have to. In Kubernetes that's one line on the Service:</p>
<pre>apiVersion: v1
kind: Service
metadata: { name: orders }
spec:
  selector: { app: orders }
  ports: [ { port: 80, targetPort: 8080 } ]
  trafficDistribution: PreferClose     # GA in Kubernetes 1.33; newer versions add PreferSameZone
# older clusters: annotation service.kubernetes.io/topology-mode: Auto</pre>
<p>With <code>trafficDistribution</code>, kube-proxy sends the call to an endpoint in the caller's zone if there is one. Some conditions apply:</p>
<ul>
<li>You need replicas in <strong>every</strong> zone (use topology spread). Otherwise the few Pods in one zone get all of its traffic and overload.</li>
<li>A service mesh can do the same with locality-aware load balancing (Istio's <code>localityLbSetting</code>, with outlier detection for the failover).</li>
<li>Don't pin databases or Kafka leaders to a zone. Use a read replica per AZ and fetch-from-follower, and accept the cross-AZ cost for writes.</li>
</ul>
<p>For traffic to users, the tool is a <strong>CDN</strong>. Origin → CloudFront is free, and CloudFront → users costs less per GB than EC2 or S3 → internet, with volume tiers and commit discounts. With a 90% cache hit ratio on 200 TB of downloads a month, 180 TB no longer leave from the origin. Put large static assets, downloads and images behind the CDN, with a long <code>Cache-Control</code> and versioned file names.</p>
<blockquote>💡 Real world: "multi-AZ everything" is right for availability. Still, every design should ask "which hops cross AZs, and how many GB a month?" A 30-second estimate in a design review regularly saves five figures a month.</blockquote>
<p>That's for new designs. For the invoice you already have, you need to find the source.</p>`,
        he: `<p>אם A קורא לעותק של B ב-AZ שלו, התעבורה בחינם, וכל hop גם מהיר יותר ב-~0.1-0.3 ms. הסיכון הוא להגזים. אם הכול מוצמד ל-AZ אחד, מאבדים HA. מה שאנחנו רוצים הוא <strong>להעדיף</strong> את אותו zone, ולעשות <strong>fail over</strong> ל-zone אחר כשצריך. ב-Kubernetes זאת שורה אחת על ה-Service:</p>
<pre>apiVersion: v1
kind: Service
metadata: { name: orders }
spec:
  selector: { app: orders }
  ports: [ { port: 80, targetPort: 8080 } ]
  trafficDistribution: PreferClose     # GA in Kubernetes 1.33; newer versions add PreferSameZone
# older clusters: annotation service.kubernetes.io/topology-mode: Auto</pre>
<p>עם <code>trafficDistribution</code>, ה-kube-proxy שולח את הקריאה ל-endpoint ב-zone של מי שקורא, אם יש כזה. יש כמה תנאים:</p>
<ul>
<li>צריך replicas ב<strong>כל</strong> zone (עם topology spread). אחרת המעט Pods שיש ב-zone אחד מקבלים את כל ה-traffic שלו וקורסים מעומס.</li>
<li>Service mesh יכול לעשות אותו דבר עם locality-aware load balancing (ה-<code>localityLbSetting</code> של Istio, ו-outlier detection בשביל ה-failover).</li>
<li>לא מצמידים ל-zone דאטהבייסים או leaders של Kafka. משתמשים ב-read replica לכל AZ וב-fetch-from-follower, ומקבלים את עלות ה-cross-AZ על כתיבות.</li>
</ul>
<p>לתעבורה אל המשתמשים, הכלי הוא <strong>CDN</strong>. המעבר origin ← CloudFront בחינם, והמעבר CloudFront ← משתמשים זול יותר ל-GB מאשר EC2 או S3 ← אינטרנט, עם מדרגות נפח והנחות על התחייבות. עם cache hit ratio של 90% על 200 TB של הורדות בחודש, 180 TB כבר לא יוצאים מה-origin. שים קבצים סטטיים גדולים, הורדות ותמונות מאחורי ה-CDN, עם <code>Cache-Control</code> ארוך ושמות קבצים עם גרסה.</p>
<blockquote>💡 מהשטח: "הכול multi-AZ" זה נכון בשביל availability. ובכל זאת, כל תכנון צריך לשאול "אילו hops חוצים AZs, וכמה GB בחודש?" הערכה של 30 שניות ב-design review חוסכת באופן קבוע חמש ספרות בחודש.</blockquote>
<p>זה לתכנונים חדשים. בשביל החשבונית שכבר קיבלת, צריך למצוא את המקור.</p>`
      }
    },
    {
      h: { en: "From the invoice to the machine", he: "מהחשבונית עד למכונה" },
      body: {
        en: `<p>We go from the general to the specific, in three steps.</p>
<p><strong>Step 1: which line?</strong> In Cost Explorer, filter the service EC2-Other and group by <em>Usage type</em>. Now the names from the first table are useful: <code>NatGateway-Bytes</code>, <code>DataTransfer-Regional-Bytes</code>, <code>DataTransfer-Out-Bytes</code> and <code>*-AWS-Out-Bytes</code>.</p>
<p><strong>Step 2: which resource?</strong> Query the Cost and Usage Report (CUR 2.0, through Data Exports) in Athena. This gives the 20 most expensive resources for NAT and cross-AZ traffic:</p>
<pre>SELECT line_item_resource_id,
       line_item_usage_type,
       SUM(line_item_usage_amount)    AS gb,
       SUM(line_item_unblended_cost)  AS usd
FROM   cur2
WHERE  billing_period = '2026-10'
  AND  (line_item_usage_type LIKE '%NatGateway-Bytes%'
     OR line_item_usage_type LIKE '%DataTransfer-Regional-Bytes%')
GROUP  BY 1, 2
ORDER  BY usd DESC
LIMIT  20;</pre>
<p>The first row is usually one NAT gateway, with a name you can recognize. But who is sending through it?</p>
<p><strong>Step 3: which flows?</strong> Turn on VPC flow logs for the ENI of that NAT gateway, with a custom format (<code>pkt-srcaddr pkt-dstaddr bytes flow-direction az-id</code>), and ask for the top talkers:</p>
<pre>SELECT pkt_srcaddr, pkt_dstaddr, SUM(bytes)/1e9 AS gb
FROM   vpc_flow_logs
WHERE  interface_id = 'eni-0nat1234'   -- the NAT gateway ENI
  AND  day = '2026/10/15'
GROUP  BY 1, 2 ORDER BY gb DESC LIMIT 20;</pre>
<p>You now have pairs of source and destination IPs. To give them names, look for the destination in <code>ip-ranges.json</code> (<code>"service": "S3"</code>), where the ranges of S3 and ECR are listed, or join with the managed prefix list <code>pl-63a5400a</code> (S3 in us-east-1). The source maps to a Pod through your CNI. On EKS with the VPC CNI, Pod IPs are VPC IPs, so you can look them up directly.</p>
<blockquote>⚠️ Production tip: set an <strong>AWS Cost Anomaly Detection</strong> monitor for each linked account and each service, with an absolute threshold (for example +$200/day). A jump in NAT or transfer then reaches Slack within a day, and not on the invoice 30 days later.</blockquote>
<p>So what is hiding in EC2-Other? In most accounts it's S3 and images through NAT, and the fix is the free gateway endpoint. Start with that one today. Then look for the busiest pair of services that talk across AZs. To practise on a real case, open the on-call scenario about the <a href="#/oncall/nat-gateway-bill-shock">NAT bill shock</a>, and to see how the NAT itself works, read <a href="#/lesson/net-nat-conntrack">NAT and conntrack</a>.</p>`,
        he: `<p>הולכים מהכללי אל הספציפי, בשלושה צעדים.</p>
<p><strong>צעד 1: איזו שורה?</strong> ב-Cost Explorer, סנן לשירות EC2-Other וקבץ לפי <em>Usage type</em>. עכשיו השמות מהטבלה הראשונה שימושיים: <code>NatGateway-Bytes</code>, <code>DataTransfer-Regional-Bytes</code>, <code>DataTransfer-Out-Bytes</code> ו-<code>*-AWS-Out-Bytes</code>.</p>
<p><strong>צעד 2: איזה משאב?</strong> הרץ שאילתה על ה-Cost and Usage Report (CUR 2.0, דרך Data Exports) ב-Athena. היא מחזירה את 20 המשאבים היקרים ביותר ב-NAT ובתעבורה בין AZs:</p>
<pre>SELECT line_item_resource_id,
       line_item_usage_type,
       SUM(line_item_usage_amount)    AS gb,
       SUM(line_item_unblended_cost)  AS usd
FROM   cur2
WHERE  billing_period = '2026-10'
  AND  (line_item_usage_type LIKE '%NatGateway-Bytes%'
     OR line_item_usage_type LIKE '%DataTransfer-Regional-Bytes%')
GROUP  BY 1, 2
ORDER  BY usd DESC
LIMIT  20;</pre>
<p>בשורה הראשונה נמצא בדרך כלל NAT gateway אחד, שאפשר לזהות לפי השם. אבל מי שולח דרכו?</p>
<p><strong>צעד 3: אילו flows?</strong> הפעל VPC flow logs על ה-ENI של אותו NAT gateway, עם פורמט מותאם (<code>pkt-srcaddr pkt-dstaddr bytes flow-direction az-id</code>), ובקש את ה-top talkers:</p>
<pre>SELECT pkt_srcaddr, pkt_dstaddr, SUM(bytes)/1e9 AS gb
FROM   vpc_flow_logs
WHERE  interface_id = 'eni-0nat1234'   -- the NAT gateway ENI
  AND  day = '2026/10/15'
GROUP  BY 1, 2 ORDER BY gb DESC LIMIT 20;</pre>
<p>יש לך עכשיו זוגות של כתובות מקור ויעד. כדי לתת להן שמות, חפש את היעד ב-<code>ip-ranges.json</code> (<code>"service": "S3"</code>), ששם רשומים הטווחים של S3 ו-ECR, או עשה join עם ה-managed prefix list <code>pl-63a5400a</code> (S3 ב-us-east-1). את המקור ממפים ל-Pod דרך ה-CNI. ב-EKS עם VPC CNI, כתובות ה-Pods הן כתובות ב-VPC, ולכן אפשר לחפש אותן ישירות.</p>
<blockquote>⚠️ טיפ לפרודקשן: הגדר monitor של <strong>AWS Cost Anomaly Detection</strong> לכל linked account ולכל שירות, עם סף מוחלט (למשל +$200 ליום). כך קפיצה ב-NAT או ב-transfer מגיעה ל-Slack תוך יום, ולא בחשבונית 30 יום אחר כך.</blockquote>
<p>אז מה מסתתר ב-EC2-Other? ברוב ה-accounts אלה S3 ו-images דרך NAT, והתיקון הוא ה-gateway endpoint החינמי. התחל ממנו עוד היום. אחר כך חפש את זוג השירותים העמוס ביותר שמדברים בין AZs. כדי להתאמן על מקרה אמיתי, פתח את תרחיש ה-on-call על <a href="#/oncall/nat-gateway-bill-shock">חשבון ה-NAT שקפץ</a>, וכדי להבין איך ה-NAT עצמו עובד, קרא על <a href="#/lesson/net-nat-conntrack">NAT ו-conntrack</a>.</p>`
      }
    }
  ],
  diagram: "pod (private subnet) --x--> NAT GW ($0.045/GB) --> IGW --> S3 / ECR\npod (private subnet) -------> S3 gateway endpoint (free) -----> S3\npod AZ-a <---- $0.01/GB each way ----> pod AZ-b",
  handsOn: [
    { cmd: "aws ce get-cost-and-usage --time-period Start=2026-10-01,End=2026-11-01 --granularity MONTHLY --metrics UnblendedCost UsageQuantity --group-by Type=DIMENSION,Key=USAGE_TYPE --filter '{\"Dimensions\":{\"Key\":\"SERVICE\",\"Values\":[\"EC2 - Other\"]}}'",
      what: t("Break 'EC2 - Other' into usage types: NatGateway-Bytes, DataTransfer-Regional-Bytes, EBS and friends.", "לפרק את 'EC2 - Other' ל-usage types: NatGateway-Bytes, DataTransfer-Regional-Bytes, EBS וחברים.") },
    { cmd: "aws ec2 describe-vpc-endpoints --filters Name=vpc-id,Values=vpc-0abc --query 'VpcEndpoints[].[VpcEndpointType,ServiceName,State]' --output table",
      what: t("Does this VPC have the free S3/DynamoDB gateway endpoints? Which interface endpoints are you paying hourly for?", "האם ל-VPC הזה יש את ה-gateway endpoints בחינם ל-S3 ול-DynamoDB? על אילו interface endpoints אתה משלם לפי שעה?") },
    { cmd: "aws cloudwatch get-metric-statistics --namespace AWS/NATGateway --metric-name BytesOutToDestination --dimensions Name=NatGatewayId,Value=nat-0abc --start-time 2026-11-13T00:00:00Z --end-time 2026-11-14T00:00:00Z --period 3600 --statistics Sum",
      what: t("Hourly bytes through a NAT gateway. Spikes that match deploy times point at image pulls.", "בייטים לשעה דרך NAT gateway. קפיצות שמתאימות לזמני deploy מצביעות על משיכת images.") },
    { cmd: "aws ec2 create-flow-logs --resource-type NetworkInterface --resource-ids eni-0nat1234 --traffic-type ALL --log-destination-type s3 --log-destination arn:aws:s3:::flowlogs-bucket --log-format '${pkt-srcaddr} ${pkt-dstaddr} ${bytes} ${flow-direction} ${az-id}'",
      what: t("Flow logs on the NAT ENI with the fields you need to find top talkers (query them with Athena).", "Flow logs על ה-ENI של ה-NAT עם השדות שצריך כדי למצוא top talkers (שואלים עליהם ב-Athena).") }
  ],
  mnemonic: t("In is free, out costs, across costs twice, and NAT taxes everything that passes. Gateway endpoints for S3 are the free bridge.", "כניסה בחינם, יציאה עולה, חצייה עולה פעמיים, ו-NAT גובה מס על כל מה שעובר. Gateway endpoint ל-S3 הוא הגשר החינמי."),
  pitfalls: [
    t("Private subnets with no S3 gateway endpoint: every S3 GET and every ECR layer download pays $0.045/GB NAT processing.", "Subnets פרטיים בלי S3 gateway endpoint: כל GET ל-S3 וכל הורדת layer מ-ECR משלמים $0.045 ל-GB על NAT processing."),
    t("Calling a service via its public DNS/Elastic IP from inside the same region — billed as public/cross-AZ traffic, and through NAT too.", "לקרוא לסרוויס דרך ה-DNS הציבורי או ה-Elastic IP שלו מתוך אותו region — מחויב כתעבורה ציבורית/בין AZs, וגם עובר דרך NAT."),
    t("One NAT gateway for all AZs to 'save money': cross-AZ charges to reach it, plus a single point of failure. Use one per AZ.", "NAT gateway אחד לכל ה-AZs כדי 'לחסוך': חיובים בין AZs כדי להגיע אליו, ועוד single point of failure. תשתמש באחד לכל AZ."),
    t("Pinning everything to one AZ to avoid cross-AZ fees — you trade a few hundred dollars for an outage during the next AZ incident.", "להצמיד הכל ל-AZ אחד כדי להימנע מחיובים בין AZs — אתה מחליף כמה מאות דולרים ב-outage בתקלת ה-AZ הבאה.")
  ],
  interview: [
    { q: t("The bill's 'EC2-Other' line doubled. How do you investigate?", "השורה 'EC2-Other' בחשבון הוכפלה. איך אתה חוקר?"),
      a: t("Cost Explorer by usage type to find which line (NAT bytes, regional transfer, EBS). CUR in Athena for the resource ID (which NAT gateway/ENI). VPC flow logs on that ENI for top source/destination pairs, map destinations via ip-ranges.json and sources to pods. Typical fix: S3 gateway endpoint, ECR interface endpoints, image caching, zone-aware routing; then add Cost Anomaly Detection.", "Cost Explorer לפי usage type כדי למצוא איזו שורה (NAT bytes, transfer אזורי, EBS). CUR ב-Athena בשביל ה-resource ID (איזה NAT gateway או ENI). VPC flow logs על ה-ENI הזה בשביל זוגות מקור-יעד מובילים, מיפוי יעדים דרך ip-ranges.json ומקורות ל-Pod-ים. תיקון טיפוסי: S3 gateway endpoint, ECR interface endpoints, caching של images, routing שמודע ל-zone; ואז להוסיף Cost Anomaly Detection.") },
    { q: t("How do you reduce cross-AZ cost without hurting availability?", "איך מורידים עלות בין AZs בלי לפגוע בזמינות?"),
      a: t("Prefer same-zone with automatic failover (trafficDistribution PreferClose, mesh locality LB), keep replicas in all zones, compress payloads, use fetch-from-follower for Kafka consumers and per-AZ read replicas — but keep data replication and writes multi-AZ.", "להעדיף אותו zone עם failover אוטומטי (trafficDistribution PreferClose, locality LB ב-mesh), להחזיק replicas בכל ה-zones, לדחוס payloads, להשתמש ב-fetch-from-follower ל-Kafka consumers וב-read replicas בכל AZ — אבל להשאיר את רפליקציית הנתונים והכתיבות multi-AZ.") }
  ],
  quiz: [
    { q: t("What does an S3 gateway VPC endpoint cost?", "כמה עולה S3 gateway VPC endpoint?"),
      options: [t("$0.01/h per AZ + $0.01/GB", "$0.01 לשעה לכל AZ + $0.01 ל-GB"), t("Free", "בחינם"), t("$0.045/GB like NAT", "$0.045 ל-GB כמו NAT"), t("$0.02/GB like Transit Gateway", "$0.02 ל-GB כמו Transit Gateway")],
      answer: 1, explain: t("Gateway endpoints (S3, DynamoDB) are route-table targets with no hourly or per-GB charge. Interface endpoints are the paid ones.", "Gateway endpoints (S3, DynamoDB) הם יעדים ב-route table בלי חיוב לשעה ובלי חיוב ל-GB. ה-interface endpoints הם אלה שעולים כסף.") },
    { q: t("Pods in AZ-a send 10 TB/month to pods in AZ-b over private IPs. Roughly what's the AWS transfer cost?", "Pod-ים ב-AZ-a שולחים 10 TB בחודש ל-Pod-ים ב-AZ-b על IPs פרטיים. מה בערך עלות ה-transfer ב-AWS?"),
      options: [t("$0", "$0"), t("~$100", "~$100"), t("~$200", "~$200"), t("~$900", "~$900")],
      answer: 2, explain: t("$0.01/GB out of AZ-a plus $0.01/GB into AZ-b = $0.02/GB × 10,000 GB ≈ $200.", "$0.01 ל-GB ביציאה מ-AZ-a ועוד $0.01 ל-GB בכניסה ל-AZ-b = $0.02 ל-GB × 10,000 GB ≈ $200.") },
    { q: t("What is required for trafficDistribution: PreferClose to work safely?", "מה נדרש כדי ש-trafficDistribution: PreferClose יעבוד בבטחה?"),
      options: [t("A single-AZ cluster", "Cluster ב-AZ אחד"), t("Replicas spread across every zone that sends traffic", "Replicas מפוזרים בכל zone ששולח תעבורה"), t("A NAT gateway per pod", "NAT gateway לכל Pod"), t("Disabling kube-proxy", "לכבות את kube-proxy")],
      answer: 1, explain: t("Same-zone preference only works if each zone has enough endpoints; otherwise one zone's few pods take all its traffic.", "העדפת אותו zone עובדת רק אם בכל zone יש מספיק endpoints; אחרת המעט Pod-ים של zone אחד מקבלים את כל התעבורה שלו.") },
    { q: t("Which tool tells you WHICH source and destination IPs generate NAT gateway bytes?", "איזה כלי אומר לך אילו IPs של מקור ויעד מייצרים את הבייטים ב-NAT gateway?"),
      options: [t("Cost Explorer", "Cost Explorer"), t("VPC flow logs on the NAT gateway ENI", "VPC flow logs על ה-ENI של ה-NAT gateway"), t("CloudTrail", "CloudTrail"), t("Trusted Advisor", "Trusted Advisor")],
      answer: 1, explain: t("Cost Explorer/CUR show which line and resource; flow logs show per-flow bytes. CloudTrail logs API calls, not packets.", "Cost Explorer ו-CUR מראים איזו שורה ואיזה משאב; flow logs מראים בייטים לכל flow. CloudTrail מתעד קריאות API, לא packets.") }
  ],
  related: ["cloud-finops", "net-vpc", "net-nat-conntrack", "net-proxies-cdn", "k8s-cost", "staff-kafka-deep", "cloud-storage-lifecycle"]
});

window.INFRA.glossary.push(
  { term: "Gateway endpoint (S3/DynamoDB)", track: "cloud", def: t("A free VPC endpoint implemented as a route-table entry that sends S3/DynamoDB traffic privately, bypassing the NAT gateway and its per-GB processing fee.", "VPC endpoint בחינם שממומש כרשומה ב-route table ושולח תעבורה ל-S3 או DynamoDB באופן פרטי, בלי לעבור ב-NAT gateway ובלי ה-processing fee שלו לפי GB."), lesson: "cloud-data-transfer-costs" },
  { term: "Cross-AZ data transfer", track: "cloud", def: t("Traffic between availability zones in one region; on AWS ~$0.01/GB charged on each side ($0.02/GB effective). Often the biggest hidden line for chatty services and replication.", "תעבורה בין availability zones באותו region; ב-AWS ~$0.01 ל-GB בכל צד ($0.02 ל-GB בפועל). הרבה פעמים השורה הנסתרת הכי גדולה בסרוויסים פטפטנים וברפליקציה."), lesson: "cloud-data-transfer-costs" },
  { term: "Cost and Usage Report (CUR)", track: "cloud", def: t("AWS's line-item billing export (CUR 2.0 via Data Exports) to S3, queried with Athena to attribute cost to usage types and resource IDs.", "ה-export של החשבון ב-AWS ברמת שורה (CUR 2.0 דרך Data Exports) ל-S3, ששואלים עליו ב-Athena כדי לשייך עלות ל-usage types ול-resource IDs."), lesson: "cloud-data-transfer-costs" }
);

/* --------------------------------------------- 4. Object storage at scale */
window.INFRA.lessons.push({
  id: "cloud-storage-lifecycle",
  track: "cloud",
  order: 73,
  icon: "🗄️",
  level: 3,
  minutes: 17,
  title: t("Object Storage at Scale: Classes, Lifecycle, Versioning, Replication", "Object Storage בקנה מידה: classes, lifecycle, versioning ו-replication"),
  tldr: t(
    "Pick the storage class by access pattern, automate moves with lifecycle rules, and respect the traps: minimum storage durations, retrieval fees, per-object transition costs and the 128 KB minimum. Versioning without noncurrent expiration is a slow leak. S3 is strongly consistent, scales per prefix (3,500 writes / 11,000 reads per second), and huge deletes belong to lifecycle rules, not scripts.",
    "בוחרים storage class לפי דפוס הגישה, מעבירים אוטומטית עם lifecycle rules, ונזהרים מהמלכודות: minimum storage duration, retrieval fees, עלות transition לכל אובייקט ומינימום של 128 KB. Versioning בלי expiration ל-noncurrent זו דליפה איטית. S3 הוא strongly consistent, גדל לפי prefix (3,500 כתיבות / 11,000 קריאות בשנייה), ומחיקות ענק שייכות ל-lifecycle rules, לא לסקריפטים."
  ),
  intro: {
    en: `<p>Your logs bucket holds two billion small files, and nobody has read most of them. A colleague suggests a one-line rule: move everything to Deep Archive, which is more than twenty times cheaper per gigabyte. It sounds like the easiest saving of the year.</p>
<p>Before you approve it, do the calculation: the move alone would cost $100,000, and it would take about 18 years to pay back. Object storage is cheap per gigabyte, and full of small prices per object, per request and per day. In this lesson we'll learn where they are, write a lifecycle rule that really saves money, and protect the data from deletion. By the end you'll also know how to delete a billion objects without a script.</p>`,
    he: `<p>ב-bucket של הלוגים שלך יש שני מיליארד קבצים קטנים, ואת רובם אף אחד לא קרא. קולגה מציע כלל של שורה אחת: להעביר הכול ל-Deep Archive, שזול יותר מפי עשרים לגיגה. זה נשמע כמו החיסכון הכי קל של השנה.</p>
<p>לפני שאתה מאשר, עשה את החישוב: המעבר לבדו יעלה $100,000, וייקח בערך 18 שנה להחזיר אותו. Object storage זול לגיגה, ומלא במחירים קטנים לאובייקט, לבקשה וליום. בשיעור הזה נלמד איפה הם נמצאים, נכתוב lifecycle rule שבאמת חוסך כסף, ונגן על הנתונים ממחיקה. בסוף גם תדע למחוק מיליארד אובייקטים בלי script.</p>`
  },
  analogy: t(
    "Object storage classes are a warehouse with three floors and a basement. The ground floor (Standard) is pricey but you grab anything instantly. Upstairs (IA) rent is cheaper but every trip to fetch a box costs a porter fee, and you must keep boxes there at least a month. The basement (Glacier/Archive) is almost free — but retrieval means booking a forklift hours in advance, and leaving early still bills the full minimum stay. Lifecycle rules are the night shift moving boxes downstairs by age.",
    "ה-storage classes הם מחסן עם שלוש קומות ומרתף. קומת הקרקע (Standard) יקרה אבל אתה לוקח כל דבר מיד. למעלה (IA) השכירות זולה יותר, אבל כל פעם שמביאים קרטון משלמים לסבל, וחייבים להשאיר קרטונים שם לפחות חודש. המרתף (Glacier/Archive) כמעט בחינם — אבל שליפה אומרת להזמין מלגזה שעות מראש, ועזיבה מוקדמת עדיין מחויבת על כל תקופת המינימום. Lifecycle rules הם משמרת הלילה שמורידה קרטונים למטה לפי גיל."
  ),
  sections: [
    {
      h: { en: "Colder is cheaper, until you touch it", he: "קר יותר זה זול יותר, עד שנוגעים" },
      body: {
        en: `<p>Every storage class makes the same trade: you pay less to store the data, and more to read it or to delete it early. In the S3 table, follow the price down the second column, and then look at what you give up in the next two:</p>
<table>
<tr><th>AWS S3 class</th><th>~$/GB-month (us-east-1)</th><th>Min duration</th><th>Retrieval</th><th>Use for</th></tr>
<tr><td>Standard</td><td>$0.023</td><td>—</td><td>free, ms</td><td>Hot data</td></tr>
<tr><td>Intelligent-Tiering</td><td>$0.023 → $0.0125 → $0.004 automatically</td><td>—</td><td>free (+ $0.0025 per 1,000 objects monitoring)</td><td>Unknown/changing access</td></tr>
<tr><td>Standard-IA</td><td>$0.0125</td><td>30 days</td><td>$0.01/GB, ms</td><td>Monthly access, backups</td></tr>
<tr><td>One Zone-IA</td><td>$0.01</td><td>30 days</td><td>$0.01/GB</td><td>Re-creatable copies (single AZ!)</td></tr>
<tr><td>Glacier Instant Retrieval</td><td>$0.004</td><td>90 days</td><td>$0.03/GB, ms</td><td>Quarterly access, medical images</td></tr>
<tr><td>Glacier Flexible Retrieval</td><td>$0.0036</td><td>90 days</td><td>minutes to 12 h, restore first</td><td>Archives, DR copies</td></tr>
<tr><td>Glacier Deep Archive</td><td>$0.00099</td><td>180 days</td><td>12-48 h, restore first</td><td>Compliance, 7-10 year retention</td></tr>
</table>
<p>The prices are illustrative, so check the current ones. There's also a charge that the table doesn't show, and it depends on the number of objects. IA and Glacier IR bill a <strong>minimum of 128 KB per object</strong>. Glacier Flexible and Deep Archive add ~40 KB of metadata to each object (32 KB billed at the Glacier rate + 8 KB at Standard).</p>
<p>Azure and GCS have the same ladder under other names:</p>
<table>
<tr><th>Azure Blob tier</th><th>Min duration</th><th>GCS class</th><th>Min duration</th></tr>
<tr><td>Hot</td><td>—</td><td>Standard</td><td>—</td></tr>
<tr><td>Cool</td><td>30 days</td><td>Nearline</td><td>30 days</td></tr>
<tr><td>Cold</td><td>90 days</td><td>Coldline</td><td>90 days</td></tr>
<tr><td>Archive (offline, rehydrate up to ~15 h; high priority &lt;1 h for small blobs)</td><td>180 days</td><td>Archive (still ms latency, but high retrieval fee)</td><td>365 days</td></tr>
</table>
<p>If you don't know how the data will be used, let the provider decide. That's what S3 Intelligent-Tiering and GCS <strong>Autoclass</strong> do. In Azure you can write lifecycle rules with <code>daysAfterLastAccessTimeGreaterThan</code>, once last-access tracking is on.</p>
<p>When you do know, you write the rules yourself.</p>`,
        he: `<p>כל storage class עושה את אותה עסקה: משלמים פחות על האחסון, ויותר על קריאה או על מחיקה מוקדמת. בטבלה של S3, עקוב אחרי המחיר בעמודה השנייה כלפי מטה, ואז ראה על מה מוותרים בשתי העמודות הבאות:</p>
<table>
<tr><th>Class ב-AWS S3</th><th>~$ ל-GB לחודש (us-east-1)</th><th>זמן מינימום</th><th>שליפה</th><th>מתאים ל</th></tr>
<tr><td>Standard</td><td>$0.023</td><td>—</td><td>בחינם, ms</td><td>נתונים חמים</td></tr>
<tr><td>Intelligent-Tiering</td><td>$0.023 ← $0.0125 ← $0.004 אוטומטית</td><td>—</td><td>בחינם (+ $0.0025 לכל 1,000 אובייקטים על monitoring)</td><td>גישה לא ידועה או משתנה</td></tr>
<tr><td>Standard-IA</td><td>$0.0125</td><td>30 יום</td><td>$0.01 ל-GB, ms</td><td>גישה חודשית, גיבויים</td></tr>
<tr><td>One Zone-IA</td><td>$0.01</td><td>30 יום</td><td>$0.01 ל-GB</td><td>עותקים שאפשר לייצר מחדש (AZ אחד!)</td></tr>
<tr><td>Glacier Instant Retrieval</td><td>$0.004</td><td>90 יום</td><td>$0.03 ל-GB, ms</td><td>גישה רבעונית, הדמיות רפואיות</td></tr>
<tr><td>Glacier Flexible Retrieval</td><td>$0.0036</td><td>90 יום</td><td>דקות עד 12 שעות, צריך restore קודם</td><td>ארכיונים, עותקי DR</td></tr>
<tr><td>Glacier Deep Archive</td><td>$0.00099</td><td>180 יום</td><td>12-48 שעות, צריך restore קודם</td><td>Compliance, שמירה של 7-10 שנים</td></tr>
</table>
<p>המחירים להמחשה, אז בדוק את העדכניים. יש גם חיוב שלא מופיע בטבלה, והוא תלוי במספר האובייקטים. IA ו-Glacier IR מחייבים על <strong>מינימום של 128 KB לאובייקט</strong>. Glacier Flexible ו-Deep Archive מוסיפים לכל אובייקט ~40 KB של metadata (32 KB לפי תעריף Glacier + 8 KB לפי Standard).</p>
<p>ב-Azure וב-GCS יש אותו סולם בשמות אחרים:</p>
<table>
<tr><th>Tier ב-Azure Blob</th><th>זמן מינימום</th><th>Class ב-GCS</th><th>זמן מינימום</th></tr>
<tr><td>Hot</td><td>—</td><td>Standard</td><td>—</td></tr>
<tr><td>Cool</td><td>30 יום</td><td>Nearline</td><td>30 יום</td></tr>
<tr><td>Cold</td><td>90 יום</td><td>Coldline</td><td>90 יום</td></tr>
<tr><td>Archive (offline, rehydrate עד ~15 שעות; high priority פחות משעה לקבצים קטנים)</td><td>180 יום</td><td>Archive (עדיין latency של ms, אבל retrieval fee גבוה)</td><td>365 יום</td></tr>
</table>
<p>אם אתה לא יודע איך ישתמשו בנתונים, תן לספק להחליט. זה מה ש-S3 Intelligent-Tiering ו-<strong>Autoclass</strong> של GCS עושים. ב-Azure אפשר לכתוב lifecycle rules עם <code>daysAfterLastAccessTimeGreaterThan</code>, אחרי שמפעילים last-access tracking.</p>
<p>כשאתה כן יודע, אתה כותב את הכללים בעצמך.</p>`
      }
    },
    {
      h: { en: "The rule that saves money, and the one that burns it", he: "הכלל שחוסך כסף, והכלל ששורף אותו" },
      body: {
        en: `<p>Here is a production-grade configuration for a logs bucket with versioning. The first rule moves the logs down the ladder and deletes them after 2555 days (7 years). The second is hygiene that every bucket should have:</p>
<pre>{
  "Rules": [
    {
      "ID": "logs-tiering",
      "Filter": { "Prefix": "logs/" },
      "Status": "Enabled",
      "Transitions": [
        { "Days": 30,  "StorageClass": "STANDARD_IA" },
        { "Days": 90,  "StorageClass": "GLACIER_IR" },
        { "Days": 365, "StorageClass": "DEEP_ARCHIVE" }
      ],
      "Expiration": { "Days": 2555 },
      "NoncurrentVersionTransitions": [ { "NoncurrentDays": 30, "StorageClass": "GLACIER_IR" } ],
      "NoncurrentVersionExpiration": { "NoncurrentDays": 90, "NewerNoncurrentVersions": 3 }
    },
    {
      "ID": "hygiene",
      "Filter": {},
      "Status": "Enabled",
      "AbortIncompleteMultipartUpload": { "DaysAfterInitiation": 7 },
      "Expiration": { "ExpiredObjectDeleteMarker": true }
    }
  ]
}</pre>
<p>Apply it with one command:</p>
<pre>aws s3api put-bucket-lifecycle-configuration --bucket acme-logs --lifecycle-configuration file://lifecycle.json</pre>
<p>Notice that the first rule handles old versions separately, and that the second one cleans up uploads that were started and never completed. You pay for the parts of those uploads, but they don't appear in a normal listing.</p>
<p>Now back to the colleague's idea. Four traps wait for a rule like that:</p>
<ul>
<li><strong>Every move costs money per object</strong>: ~$0.01 per 1,000 objects to IA, ~$0.02 to Glacier IR and ~$0.05 per 1,000 to Deep Archive. For 2 billion log objects of 20 KB, moving to Deep Archive costs <strong>$100,000</strong>. It saves only ~$450/month once you count the ~40 KB of metadata per object, so it breaks even after ~18 years. Combine small files first, into Parquet or gzip files of 100 MB+.</li>
<li><strong>Small objects in IA</strong>: a 4 KB object is billed as 128 KB, which is 32× its size. S3 lifecycle no longer moves objects under 128 KB by default, but manual uploads with <code>--storage-class</code> can still hit this.</li>
<li><strong>Minimum duration</strong>: if you delete or overwrite a Deep Archive object after 10 days, you still pay for 180. Don't put data that changes often in cold tiers.</li>
<li><strong>Retrieval</strong>: restoring 50 TB from Glacier Flexible (standard tier, ~$0.01/GB) costs ~$500 plus requests, and takes hours. The bulk tier is cheaper and slower. For DR, test the restore time too, not only the price.</li>
</ul>
<blockquote>💡 Real world: Intelligent-Tiering is usually the best default for mixed data of ≥128 KB per object, because it has no retrieval fees and no minimum duration. It doesn't help with billions of tiny objects. Objects under 128 KB are never monitored or moved, so they stay at the price of the frequent tier.</blockquote>
<p>The rule above mentions "noncurrent versions". Where do these come from?</p>`,
        he: `<p>הנה תצורה ברמת production ל-bucket של לוגים עם versioning. הכלל הראשון מוריד את הלוגים בסולם ומוחק אותם אחרי 2555 יום (7 שנים). השני הוא היגיינה שצריכה להיות בכל bucket:</p>
<pre>{
  "Rules": [
    {
      "ID": "logs-tiering",
      "Filter": { "Prefix": "logs/" },
      "Status": "Enabled",
      "Transitions": [
        { "Days": 30,  "StorageClass": "STANDARD_IA" },
        { "Days": 90,  "StorageClass": "GLACIER_IR" },
        { "Days": 365, "StorageClass": "DEEP_ARCHIVE" }
      ],
      "Expiration": { "Days": 2555 },
      "NoncurrentVersionTransitions": [ { "NoncurrentDays": 30, "StorageClass": "GLACIER_IR" } ],
      "NoncurrentVersionExpiration": { "NoncurrentDays": 90, "NewerNoncurrentVersions": 3 }
    },
    {
      "ID": "hygiene",
      "Filter": {},
      "Status": "Enabled",
      "AbortIncompleteMultipartUpload": { "DaysAfterInitiation": 7 },
      "Expiration": { "ExpiredObjectDeleteMarker": true }
    }
  ]
}</pre>
<p>מפעילים אותה בפקודה אחת:</p>
<pre>aws s3api put-bucket-lifecycle-configuration --bucket acme-logs --lifecycle-configuration file://lifecycle.json</pre>
<p>שים לב שהכלל הראשון מטפל בגרסאות ישנות בנפרד, ושהשני מנקה uploads שהתחילו ולא הסתיימו. על החלקים של ה-uploads האלה משלמים, אבל הם לא מופיעים ב-listing רגיל.</p>
<p>עכשיו נחזור לרעיון של הקולגה. ארבע מלכודות מחכות לכלל כזה:</p>
<ul>
<li><strong>כל מעבר עולה כסף לפי אובייקט</strong>: ~$0.01 ל-1,000 אובייקטים ל-IA, ~$0.02 ל-Glacier IR ו-~$0.05 ל-1,000 ל-Deep Archive. עבור 2 מיליארד אובייקטי לוג של 20 KB, המעבר ל-Deep Archive עולה <strong>$100,000</strong>. הוא חוסך רק ~$450 לחודש אחרי שסופרים את ~40 KB ה-metadata לכל אובייקט, ולכן הוא מחזיר את עצמו אחרי ~18 שנה. קודם אחד קבצים קטנים לקובצי Parquet או gzip של 100 MB ומעלה.</li>
<li><strong>אובייקטים קטנים ב-IA</strong>: אובייקט של 4 KB מחויב כ-128 KB, פי 32 מהגודל שלו. S3 lifecycle כבר לא מעביר כברירת מחדל אובייקטים מתחת ל-128 KB, אבל uploads ידניים עם <code>--storage-class</code> עדיין עלולים ליפול בזה.</li>
<li><strong>משך מינימלי</strong>: אם מוחקים או דורסים אובייקט ב-Deep Archive אחרי 10 ימים, עדיין משלמים על 180. לא שמים בשכבות קרות נתונים שמשתנים הרבה.</li>
<li><strong>שליפה</strong>: שחזור של 50 TB מ-Glacier Flexible (שכבת standard, ~$0.01 ל-GB) עולה ~$500 ועוד requests, ולוקח שעות. שכבת bulk זולה ואיטית יותר. ב-DR, בדוק גם את זמן השחזור ולא רק את המחיר.</li>
</ul>
<blockquote>💡 מהשטח: Intelligent-Tiering הוא בדרך כלל ברירת המחדל הטובה ביותר לנתונים מעורבים של ≥128 KB לאובייקט, כי אין בו עלות שליפה ואין משך מינימלי. הוא לא עוזר עם מיליארדי אובייקטים זעירים. אובייקטים מתחת ל-128 KB אף פעם לא מנוטרים ולא זזים, ולכן הם נשארים במחיר של השכבה הנפוצה.</blockquote>
<p>הכלל למעלה מזכיר "noncurrent versions". מאיפה אלה מגיעות?</p>`
      }
    },
    {
      h: { en: "An undo button, and a lock", he: "כפתור undo, ומנעול" },
      body: {
        en: `<p>They come from <strong>versioning</strong>. With it, every overwrite keeps the old object, and DELETE only adds a <em>delete marker</em> on top. It's your undo button after a bad deploy or ransomware. But every version is billed, so a bucket that is rewritten every day grows forever unless you add <code>NoncurrentVersionExpiration</code>.</p>
<p><strong>Delete markers</strong> pile up as well, and many of them slow down LIST. The setting <code>ExpiredObjectDeleteMarker: true</code> in our second rule removes the markers that have no versions behind them.</p>
<p>Versioning alone doesn't stop an admin who deletes the versions too. <strong>MFA Delete</strong> (which only root can configure) asks for an MFA code before a version is deleted permanently, but it's rarely used now. The modern answer is <strong>Object Lock</strong>, which gives you WORM storage and requires versioning. It has two modes and one extra switch:</p>
<ul>
<li><em>Governance</em> mode: users with <code>s3:BypassGovernanceRetention</code> can override the lock.</li>
<li><em>Compliance</em> mode: nobody can delete before the retain-until date, not even root.</li>
<li><em>Legal hold</em>: a lock with no expiry date.</li>
</ul>
<p>Use compliance mode for the backups that must survive a compromised admin. Try it on a small bucket first, because you cannot shorten it later. These commands turn on both features and then list the versions of a few objects:</p>
<pre>aws s3api put-bucket-versioning --bucket acme-backups --versioning-configuration Status=Enabled
aws s3api put-object-lock-configuration --bucket acme-backups \\
  --object-lock-configuration '{"ObjectLockEnabled":"Enabled","Rule":{"DefaultRetention":{"Mode":"COMPLIANCE","Days":35}}}'
aws s3api list-object-versions --bucket acme-backups --prefix db/ --max-items 5</pre>
<p>From this point, every new object in <code>acme-backups</code> is locked for 35 days.</p>
<blockquote>⚠️ Production tip: "we enabled versioning and the bill went up 4×" is a common story for buckets with frequent overwrites, such as state files, caches and build artifacts. S3 Storage Lens shows the noncurrent bytes of each bucket. Add noncurrent expiration on the same day you enable versioning.</blockquote>
<p>So far we've counted bytes. In a busy application, the requests can cost more.</p>`,
        he: `<p>הן מגיעות מ-<strong>versioning</strong>. כשהוא פעיל, כל דריסה שומרת את האובייקט הישן, ו-DELETE רק מוסיף מעליו <em>delete marker</em>. זה כפתור ה-undo שלך אחרי deploy רע או ransomware. אבל כל גרסה מחויבת, ולכן bucket שנכתב מחדש כל יום גדל לנצח אם לא מוסיפים <code>NoncurrentVersionExpiration</code>.</p>
<p>גם <strong>delete markers</strong> נערמים, ורבים מהם מאטים את LIST. ההגדרה <code>ExpiredObjectDeleteMarker: true</code> בכלל השני שלנו מסירה markers שאין מאחוריהם גרסאות.</p>
<p>Versioning לבדו לא עוצר admin שמוחק גם את הגרסאות. <strong>MFA Delete</strong> (שרק root יכול להגדיר) דורש קוד MFA לפני מחיקה סופית של גרסה, אבל היום כמעט לא משתמשים בו. התשובה המודרנית היא <strong>Object Lock</strong>, שנותן אחסון WORM ודורש versioning. יש לו שני modes ומתג נוסף:</p>
<ul>
<li><em>Governance</em>: משתמשים עם <code>s3:BypassGovernanceRetention</code> יכולים לעקוף את הנעילה.</li>
<li><em>Compliance</em>: אף אחד לא יכול למחוק לפני תאריך ה-retain-until, גם לא root.</li>
<li><em>Legal hold</em>: נעילה בלי תאריך תפוגה.</li>
</ul>
<p>השתמש ב-compliance mode לגיבויים שחייבים לשרוד admin שנפרץ. נסה אותו קודם על bucket קטן, כי אי אפשר לקצר אותו אחר כך. הפקודות האלה מפעילות את שתי היכולות ואז מציגות גרסאות של כמה אובייקטים:</p>
<pre>aws s3api put-bucket-versioning --bucket acme-backups --versioning-configuration Status=Enabled
aws s3api put-object-lock-configuration --bucket acme-backups \\
  --object-lock-configuration '{"ObjectLockEnabled":"Enabled","Rule":{"DefaultRetention":{"Mode":"COMPLIANCE","Days":35}}}'
aws s3api list-object-versions --bucket acme-backups --prefix db/ --max-items 5</pre>
<p>מכאן והלאה, כל אובייקט חדש ב-<code>acme-backups</code> נעול ל-35 יום.</p>
<blockquote>⚠️ טיפ לפרודקשן: "הפעלנו versioning והחשבון קפץ פי 4" הוא סיפור נפוץ ב-buckets עם הרבה דריסות, כמו state files, caches ו-build artifacts. ב-S3 Storage Lens רואים את ה-noncurrent bytes של כל bucket. הוסף noncurrent expiration באותו יום שבו אתה מפעיל versioning.</blockquote>
<p>עד עכשיו ספרנו בייטים. באפליקציה עמוסה, ה-requests יכולים לעלות יותר.</p>`
      }
    },
    {
      h: { en: "Requests, limits and what \"consistent\" means", he: "Requests, מגבלות ומה זה \"consistent\"" },
      body: {
        en: `<p><strong>Requests have a price.</strong> In S3 Standard (illustrative), PUT/COPY/POST/LIST cost ~$0.005 per 1,000 and GET costs ~$0.0004 per 1,000. A service that writes 2,000 tiny objects a second makes 5.2 billion PUTs a month, which is ≈ <strong>$26,000/month in requests</strong>, far more than the storage itself. Batch small writes.</p>
<p><strong>There's a limit per prefix.</strong> S3 gives at least <strong>3,500 PUT/COPY/POST/DELETE and 11,000 GET/HEAD per second per partitioned prefix</strong>. It splits busy prefixes automatically, but while it does you get <code>503 SlowDown</code>. Retry with exponential backoff, as the SDKs do. Spreading the keys over several prefixes (<code>logs/2026/11/14/shard=07/…</code>) multiplies the limit, and random hash prefixes are no longer needed.</p>
<p><strong>What you wrote is what you read.</strong> Since December 2020, S3 is <strong>strongly consistent</strong> for PUT, DELETE and LIST. A read after a successful write returns the new object, and LIST shows it. Two things are still not atomic. There's no rename, only copy + delete. And when two writers write to the same key, the last one wins, unless you use conditional writes (<code>If-None-Match: *</code>, <code>If-Match: &lt;etag&gt;</code>).</p>
<p><strong>Large objects go in parts.</strong> Use multipart upload above 100 MB (parts of 5 MB-5 GB, up to 10,000 parts, 50 TB max object), and byte-range GETs to download in parallel.</p>
<blockquote>💡 Real world: GCS and Azure Blob are strongly consistent for object operations too. The belief that "a list after a write might miss it" comes from the old S3 and from old HDFS connectors. Stale caches in your own layer (CDN, client side) still exist, though.</blockquote>
<p>One bucket is under control now. What about a second copy of it, or getting rid of it completely?</p>`,
        he: `<p><strong>לבקשות יש מחיר.</strong> ב-S3 Standard (להמחשה), PUT/COPY/POST/LIST עולים ~$0.005 ל-1,000 ו-GET עולה ~$0.0004 ל-1,000. שירות שכותב 2,000 אובייקטים זעירים בשנייה מגיע ל-5.2 מיליארד PUTs בחודש, שהם ≈ <strong>$26,000 לחודש על requests</strong>, הרבה יותר מהאחסון עצמו. אחד כתיבות קטנות ל-batches.</p>
<p><strong>יש מגבלה לכל prefix.</strong> S3 נותן לפחות <strong>3,500 PUT/COPY/POST/DELETE ו-11,000 GET/HEAD בשנייה לכל partitioned prefix</strong>. הוא מפצל prefixes עמוסים אוטומטית, אבל בזמן הפיצול מקבלים <code>503 SlowDown</code>. עשה retry עם exponential backoff, כמו שה-SDKs עושים. פיזור של ה-keys על כמה prefixes (<code>logs/2026/11/14/shard=07/…</code>) מכפיל את התקרה, וכבר לא צריך prefixes של hash אקראי.</p>
<p><strong>מה שכתבת הוא מה שתקרא.</strong> מאז דצמבר 2020, S3 הוא <strong>strongly consistent</strong> ל-PUT, ל-DELETE ול-LIST. קריאה אחרי כתיבה מוצלחת מחזירה את האובייקט החדש, ו-LIST מראה אותו. שני דברים עדיין לא אטומיים. אין rename, רק copy + delete. וכששני כותבים כותבים לאותו key, האחרון מנצח, אלא אם משתמשים ב-conditional writes (<code>If-None-Match: *</code>, <code>If-Match: &lt;etag&gt;</code>).</p>
<p><strong>אובייקטים גדולים עולים בחלקים.</strong> השתמש ב-multipart upload מעל 100 MB (חלקים של 5 MB-5 GB, עד 10,000 חלקים, אובייקט של 50 TB לכל היותר), וב-byte-range GETs להורדה במקביל.</p>
<blockquote>💡 מהשטח: גם GCS ו-Azure Blob הם strongly consistent לפעולות על אובייקטים. האמונה ש-"list אחרי כתיבה עלול לפספס" מגיעה מ-S3 הישן ומ-HDFS connectors ישנים. אבל caches ישנים בשכבה שלך (CDN, צד הלקוח) עדיין קיימים.</blockquote>
<p>bucket אחד כבר בשליטה. ומה עם עותק שני שלו, או עם מחיקה מלאה?</p>`
      }
    },
    {
      h: { en: "A second copy, and a billion deletes", he: "עותק שני, ומיליארד מחיקות" },
      body: {
        en: `<p><strong>Replication</strong> copies objects to another bucket. CRR (cross-region) is for DR, latency or compliance. SRR (same-region) is for collecting logs, or for a copy in another account. It has some behaviour you should know before you rely on it:</p>
<ul>
<li>Versioning is required on <strong>both</strong> buckets. S3 also needs an IAM role to assume, and the KMS keys must be allowed in the destination.</li>
<li>It copies only <strong>new</strong> objects. For the existing ones, use <strong>S3 Batch Replication</strong>.</li>
<li>Delete markers aren't replicated unless you enable it, and a permanent delete of a version is never replicated. That protects the copy from malicious deletes.</li>
<li><strong>Replication Time Control</strong> copies 99.99% of the objects within 15 minutes and gives you metrics, at an extra cost per GB.</li>
<li>You pay for the storage at the destination, the inter-region transfer (~$0.02/GB) and the PUT requests. Copying 500 TB once to another region is ≈ $10,000 for the transfer alone.</li>
</ul>
<p>The opposite task is <strong>deleting a billion objects</strong>. The natural idea is a script that LISTs and DELETEs. It pays for the LISTs, runs for days, and leaves the versions and the markers behind. Let S3 do it:</p>
<ol>
<li>Add a lifecycle rule with <code>Expiration</code> (current objects), <code>NoncurrentVersionExpiration</code> (1 day), <code>ExpiredObjectDeleteMarker</code> and <code>AbortIncompleteMultipartUpload</code>.</li>
<li>Wait. Lifecycle expiration is asynchronous, typically within a day or two. Objects stop being billed once they're eligible, and expiration has no request charge.</li>
<li>Remember the early-deletion charge for IA and Glacier objects that are still inside their minimum duration.</li>
<li>If you want to delete only some objects (from S3 Inventory), use S3 Batch Operations, or <code>DeleteObjects</code> with up to 1,000 keys per call.</li>
</ol>
<p>So what do you answer the colleague with the one-line rule? Combine the small files first, then move them, and let a rule expire them. Before any change of storage class, calculate price per object × number of objects, because that's where the surprises are. For the copy you'd use in a disaster, continue to <a href="#/lesson/pr-backups-strategy">backup strategy</a>, and for the transfer prices in this section, to <a href="#/lesson/cloud-data-transfer-costs">data transfer costs</a>.</p>`,
        he: `<p><strong>Replication</strong> מעתיק אובייקטים ל-bucket אחר. CRR (cross-region) מתאים ל-DR, ל-latency או ל-compliance. SRR (same-region) מתאים לאיסוף לוגים, או לעותק ב-account אחר. יש לו כמה התנהגויות שכדאי להכיר לפני שסומכים עליו:</p>
<ul>
<li>נדרש versioning ב<strong>שני</strong> ה-buckets. S3 צריך גם IAM role לעשות לו assume, וה-KMS keys צריכים להיות מורשים ביעד.</li>
<li>הוא מעתיק רק אובייקטים <strong>חדשים</strong>. לקיימים משתמשים ב-<strong>S3 Batch Replication</strong>.</li>
<li>Delete markers לא משוכפלים אלא אם מפעילים את זה, ומחיקה סופית של גרסה אף פעם לא משוכפלת. זה מגן על העותק ממחיקות זדוניות.</li>
<li><strong>Replication Time Control</strong> מעתיק 99.99% מהאובייקטים תוך 15 דקות ונותן metrics, בתוספת מחיר ל-GB.</li>
<li>משלמים על האחסון ביעד, על ההעברה בין regions (~$0.02 ל-GB) ועל בקשות ה-PUT. העתקה חד-פעמית של 500 TB ל-region אחר היא ≈ $10,000 על ההעברה בלבד.</li>
</ul>
<p>המשימה ההפוכה היא <strong>למחוק מיליארד אובייקטים</strong>. הרעיון הטבעי הוא script שעושה LIST ו-DELETE. הוא משלם על ה-LISTs, רץ ימים, ומשאיר מאחור את הגרסאות ואת ה-markers. תן ל-S3 לעשות את זה:</p>
<ol>
<li>מוסיפים lifecycle rule עם <code>Expiration</code> (אובייקטים נוכחיים), <code>NoncurrentVersionExpiration</code> (יום 1), <code>ExpiredObjectDeleteMarker</code> ו-<code>AbortIncompleteMultipartUpload</code>.</li>
<li>מחכים. Lifecycle expiration הוא אסינכרוני, בדרך כלל תוך יום או יומיים. מפסיקים לחייב על אובייקטים ברגע שהם עומדים בתנאי, ועל expiration אין חיוב requests.</li>
<li>זוכרים את חיוב המחיקה המוקדמת על אובייקטים של IA ו-Glacier שעדיין בתוך המשך המינימלי.</li>
<li>אם רוצים למחוק רק חלק מהאובייקטים (מתוך S3 Inventory), משתמשים ב-S3 Batch Operations, או ב-<code>DeleteObjects</code> עם עד 1,000 keys לקריאה.</li>
</ol>
<p>אז מה עונים לקולגה עם הכלל של שורה אחת? קודם מאחדים את הקבצים הקטנים, אחר כך מעבירים אותם, ונותנים לכלל למחוק אותם בזמן. לפני כל שינוי של storage class, חשב מחיר לאובייקט × מספר האובייקטים, כי שם נמצאות ההפתעות. על העותק שתשתמש בו באסון, המשך אל <a href="#/lesson/pr-backups-strategy">אסטרטגיית גיבויים</a>, ועל מחירי ההעברה שבחלק הזה, אל <a href="#/lesson/cloud-data-transfer-costs">עלויות data transfer</a>.</p>`
      }
    }
  ],
  handsOn: [
    { cmd: "aws s3api get-bucket-lifecycle-configuration --bucket acme-logs",
      what: t("Read the current lifecycle rules. 'NoSuchLifecycleConfiguration' on a big versioned bucket is a red flag.", "לקרוא את ה-lifecycle rules הנוכחיים. 'NoSuchLifecycleConfiguration' על bucket גדול עם versioning זה דגל אדום.") },
    { cmd: "aws s3api list-multipart-uploads --bucket acme-logs --query 'length(Uploads)'",
      what: t("Count incomplete multipart uploads — invisible in 'ls' but billed until aborted.", "לספור multipart uploads שלא הושלמו — לא רואים אותם ב-'ls' אבל משלמים עליהם עד שעושים להם abort.") },
    { cmd: "aws cloudwatch get-metric-statistics --namespace AWS/S3 --metric-name BucketSizeBytes --dimensions Name=BucketName,Value=acme-logs Name=StorageType,Value=StandardIAStorage --start-time 2026-11-12T00:00:00Z --end-time 2026-11-14T00:00:00Z --period 86400 --statistics Average",
      what: t("Daily bucket size per storage class (change StorageType: StandardStorage, GlacierInstantRetrievalStorage, DeepArchiveStorage…).", "גודל ה-bucket היומי לכל storage class (תשנה את StorageType: StandardStorage, GlacierInstantRetrievalStorage, DeepArchiveStorage…).") },
    { cmd: "aws s3api restore-object --bucket acme-archive --key db/2024-01-01.dump --restore-request '{\"Days\":3,\"GlacierJobParameters\":{\"Tier\":\"Bulk\"}}'",
      what: t("Start a restore from Glacier Flexible/Deep Archive (Bulk = cheapest, slowest). Check progress with head-object → Restore header.", "להתחיל restore מ-Glacier Flexible או Deep Archive (Bulk = הכי זול והכי איטי). בודקים התקדמות עם head-object ← כותרת Restore.") },
    { cmd: "gsutil lifecycle get gs://acme-logs  # or: az storage account management-policy show -g rg --account-name acmelogs",
      what: t("Same check on GCS and Azure Blob lifecycle policies.", "אותה בדיקה על lifecycle policies ב-GCS וב-Azure Blob.") }
  ],
  mnemonic: t("MRS-T traps of cold storage: Minimum duration, Retrieval fees, Small objects (128 KB), Transition cost per object.", "MRS-T, המלכודות של אחסון קר: Minimum duration, Retrieval fees, Small objects (128 KB), Transition לכל אובייקט."),
  pitfalls: [
    t("Lifecycle-transitioning billions of tiny objects to Glacier: per-object transition fees and metadata overhead exceed years of savings. Compact first.", "להעביר ב-lifecycle מיליארדים של אובייקטים זעירים ל-Glacier: עלות ה-transition לכל אובייקט וה-overhead של metadata עולים על שנים של חיסכון. קודם compaction."),
    t("Versioning on, no NoncurrentVersionExpiration: an overwritten 1 TB dataset becomes 30 TB after a month of daily rewrites.", "Versioning מופעל בלי NoncurrentVersionExpiration: dataset של 1 TB שנדרס כל יום הופך ל-30 TB אחרי חודש."),
    t("Planning DR on Glacier Deep Archive without testing restore time — 12-48 hours before the first byte is back.", "לתכנן DR על Glacier Deep Archive בלי לבדוק זמן restore — 12-48 שעות עד שהבייט הראשון חוזר."),
    t("Enabling Object Lock in compliance mode with a long default retention 'to be safe' — nobody can delete those objects or shorten it, including you.", "להפעיל Object Lock במצב compliance עם retention ברירת מחדל ארוך 'ליתר ביטחון' — אף אחד לא יכול למחוק את האובייקטים או לקצר את זה, כולל אתה.")
  ],
  interview: [
    { q: t("Design storage for 5 PB of application logs, queried heavily for 7 days, rarely for 90 days, kept 7 years for compliance.", "תתכנן אחסון ל-5 PB של לוגים של אפליקציה, עם שאילתות כבדות ל-7 ימים, נדירות עד 90 יום, ושמירה של 7 שנים ל-compliance."),
      a: t("Write compacted, partitioned Parquet (dt=/hour=) objects of 128 MB+ to S3 Standard; lifecycle to Standard-IA at 30 days (or Intelligent-Tiering), Glacier IR at 90, Deep Archive at 365, expire at 7 years; Object Lock compliance on the archive prefix if regulators require WORM; query recent data with Athena/Trino using partition pruning. Watch transition counts (big objects keep them low) and restore-time requirements for audits.", "לכתוב Parquet דחוס ומחולק (dt=/hour=) באובייקטים של 128 MB+ ל-S3 Standard; lifecycle ל-Standard-IA אחרי 30 יום (או Intelligent-Tiering), Glacier IR אחרי 90, Deep Archive אחרי 365, ו-expiration אחרי 7 שנים; Object Lock במצב compliance על ה-prefix של הארכיון אם הרגולטור דורש WORM; שאילתות על נתונים עדכניים עם Athena/Trino ו-partition pruning. לעקוב אחרי כמות ה-transitions (אובייקטים גדולים שומרים אותה נמוכה) ודרישות זמן ה-restore לביקורות.") },
    { q: t("Clients get 503 SlowDown from S3. What's happening and what do you do?", "Clients מקבלים 503 SlowDown מ-S3. מה קורה ומה עושים?"),
      a: t("Request rate on one prefix exceeds what its partition currently serves (3,500 writes / 11,000 reads per second per prefix) while S3 scales. Retry with exponential backoff and jitter, spread keys over more prefixes, batch small writes, and put a cache/CDN in front of hot reads.", "קצב הבקשות על prefix אחד עובר את מה שה-partition שלו משרת כרגע (3,500 כתיבות / 11,000 קריאות בשנייה לכל prefix) בזמן ש-S3 מתרחב. עושים retry עם exponential backoff ו-jitter, מפזרים keys על יותר prefixes, מאחדים כתיבות קטנות, ושמים cache או CDN מול קריאות חמות.") }
  ],
  quiz: [
    { q: t("You upload an object to Glacier Deep Archive and delete it after 30 days. How long are you billed for?", "העלית אובייקט ל-Glacier Deep Archive ומחקת אותו אחרי 30 יום. על כמה זמן אתה מחויב?"),
      options: [t("30 days", "30 יום"), t("90 days", "90 יום"), t("180 days", "180 יום"), t("365 days", "365 יום")],
      answer: 2, explain: t("Deep Archive has a 180-day minimum storage duration; early deletion is charged for the remainder.", "ל-Deep Archive יש minimum storage duration של 180 יום; מחיקה מוקדמת מחויבת על היתרה.") },
    { q: t("Since 2020, what consistency does S3 provide for a GET right after a successful PUT of a new version?", "מאז 2020, איזו consistency נותן S3 ל-GET מיד אחרי PUT מוצלח של גרסה חדשה?"),
      options: [t("Eventual — may return the old version", "Eventual — עלול להחזיר את הגרסה הישנה"), t("Strong — returns the new version", "Strong — מחזיר את הגרסה החדשה"), t("Only consistent within one AZ", "Consistent רק בתוך AZ אחד"), t("Consistent only with versioning enabled", "Consistent רק כש-versioning מופעל")],
      answer: 1, explain: t("S3 has offered strong read-after-write consistency for PUT, DELETE and LIST since December 2020, at no extra cost.", "מאז דצמבר 2020 S3 נותן strong read-after-write consistency ל-PUT, DELETE ו-LIST, בלי עלות נוספת.") },
    { q: t("A versioned bucket keeps growing although the app 'deletes' old files. What's missing?", "Bucket עם versioning ממשיך לגדול למרות שהאפליקציה 'מוחקת' קבצים ישנים. מה חסר?"),
      options: [t("Replication", "Replication"), t("NoncurrentVersionExpiration (and ExpiredObjectDeleteMarker)", "NoncurrentVersionExpiration (ו-ExpiredObjectDeleteMarker)"), t("Transfer Acceleration", "Transfer Acceleration"), t("A gateway endpoint", "Gateway endpoint")],
      answer: 1, explain: t("With versioning, DELETE only adds a delete marker; old versions remain billed until a noncurrent expiration rule removes them.", "עם versioning, DELETE רק מוסיף delete marker; הגרסאות הישנות ממשיכות להיות מחויבות עד ש-rule של noncurrent expiration מוחק אותן.") },
    { q: t("Which is the best default for objects ≥128 KB with unknown, changing access patterns?", "מה ברירת המחדל הכי טובה לאובייקטים של 128 KB ומעלה עם דפוס גישה לא ידוע ומשתנה?"),
      options: [t("Standard-IA", "Standard-IA"), t("One Zone-IA", "One Zone-IA"), t("S3 Intelligent-Tiering", "S3 Intelligent-Tiering"), t("Glacier Flexible Retrieval", "Glacier Flexible Retrieval")],
      answer: 2, explain: t("Intelligent-Tiering moves objects between tiers by observed access, with no retrieval fees or minimum duration; only a small per-object monitoring fee.", "Intelligent-Tiering מעביר אובייקטים בין tiers לפי הגישה בפועל, בלי retrieval fees ובלי minimum duration; רק monitoring fee קטן לכל אובייקט.") }
  ],
  related: ["cloud-storage", "cloud-finops", "db-backups", "pr-backups-strategy", "rel-bcdr", "cloud-data-transfer-costs"]
});

window.INFRA.glossary.push(
  { term: "S3 Intelligent-Tiering", track: "cloud", def: t("S3 storage class that moves each object between frequent, infrequent and archive-instant tiers by its real access, with no retrieval fees; small monitoring fee per object of 128 KB or more, smaller objects stay in the frequent tier.", "Storage class של S3 שמעביר כל אובייקט בין tiers של frequent, infrequent ו-archive instant לפי הגישה בפועל, בלי retrieval fees; monitoring fee קטן לכל אובייקט של 128 KB ומעלה, ואובייקטים קטנים יותר נשארים ב-frequent."), lesson: "cloud-storage-lifecycle" },
  { term: "Lifecycle rule", track: "cloud", def: t("Bucket policy that transitions objects to colder classes or expires them by age, prefix or tag — including noncurrent versions, delete markers and incomplete multipart uploads.", "מדיניות על bucket שמעבירה אובייקטים ל-classes קרים יותר או מוחקת אותם לפי גיל, prefix או tag — כולל גרסאות noncurrent, delete markers ו-multipart uploads שלא הושלמו."), lesson: "cloud-storage-lifecycle" },
  { term: "Minimum storage duration", track: "cloud", def: t("The minimum days an object is billed in a cold class even if deleted earlier: e.g. S3 IA 30, Glacier IR/Flexible 90, Deep Archive 180, GCS Archive 365.", "מספר הימים המינימלי שאובייקט מחויב ב-class קר גם אם נמחק קודם: למשל S3 IA 30, Glacier IR/Flexible 90, Deep Archive 180, GCS Archive 365."), lesson: "cloud-storage-lifecycle" }
);

/* ------------------------------------------- 5. Engineer access to prod */
window.INFRA.lessons.push({
  id: "cloud-engineer-access",
  track: "cloud",
  order: 74,
  icon: "🛂",
  level: 3,
  minutes: 16,
  title: t("Engineer Access to Production: Bastion-less, Just-in-Time, Audited", "גישת מהנדסים ל-production: בלי bastion, just-in-time, עם audit"),
  tldr: t(
    "No inbound port 22, no static SSH keys, no long-lived access keys. Engineers sign in with SSO, get short-lived credentials, reach machines through an identity-aware tunnel (SSM Session Manager, Azure Bastion, GCP IAP, Teleport, Boundary), elevate to write access just-in-time with approval and a ticket, and every session is recorded. A sealed, alarmed break-glass path covers the day SSO is down.",
    "בלי port 22 פתוח מבחוץ, בלי מפתחות SSH סטטיים, בלי access keys ארוכי-טווח. מהנדסים מתחברים עם SSO, מקבלים credentials קצרי-חיים, מגיעים למכונות דרך tunnel שמודע לזהות (SSM Session Manager, Azure Bastion, GCP IAP, Teleport, Boundary), מקבלים הרשאות כתיבה just-in-time עם אישור וטיקט, וכל session מוקלט. מסלול break-glass חתום ועם התראות מכסה את היום שבו ה-SSO למטה."
  ),
  intro: {
    en: `<p>An engineer left the company in March. In the security review in November somebody checks the servers, and their SSH key is still there, on 400 machines. Nobody knows whether it was used, because everyone logs in with the same user.</p>
<p>Removing one key is easy. The harder question is how to give people access that disappears by itself. In this lesson we'll close port 22 and still reach the machines, replace long-lived keys with a login that expires, and give admin rights only for the hour they're needed. By the end you'll be able to answer "who can log in to production right now, and what did they do there?"</p>`,
    he: `<p>מהנדס עזב את החברה במרץ. בסקירת האבטחה בנובמבר מישהו בודק את השרתים, וה-SSH key שלו עדיין שם, על 400 מכונות. אף אחד לא יודע אם השתמשו בו, כי כולם מתחברים עם אותו user.</p>
<p>להסיר key אחד זה קל. השאלה הקשה יותר היא איך לתת לאנשים גישה שנעלמת מעצמה. בשיעור הזה נסגור את port 22 ועדיין נגיע למכונות, נחליף מפתחות ארוכי-חיים ב-login שפג, וניתן הרשאות admin רק לשעה שבה צריך אותן. בסוף תוכל לענות על השאלה "מי יכול להתחבר עכשיו ל-production, ומה הוא עשה שם?"</p>`
  },
  analogy: t(
    "The old way is giving every engineer a copy of the building's master key and hoping nobody loses one. The modern way is a front desk: you show your badge (SSO + MFA), the guard calls your manager for anything sensitive (approval), you get a visitor pass that expires at 18:00 (short-lived credentials), a camera follows you around (session recording), and in the glass box by the door there's one emergency key — breaking the glass sets off an alarm everyone hears.",
    "השיטה הישנה היא לתת לכל מהנדס עותק של מפתח המאסטר של הבניין ולקוות שאף אחד לא יאבד אותו. השיטה המודרנית היא דלפק קבלה: אתה מראה תג (SSO + MFA), השומר מתקשר למנהל שלך על כל דבר רגיש (אישור), אתה מקבל כרטיס מבקר שפג ב-18:00 (credentials קצרי-חיים), מצלמה עוקבת אחריך (הקלטת session), ובקופסת הזכוכית ליד הדלת יש מפתח חירום אחד — שבירת הזכוכית מפעילה אזעקה שכולם שומעים."
  ),
  sections: [
    {
      h: { en: "What's wrong with a bastion and a key?", he: "מה הבעיה ב-bastion ובמפתח?" },
      body: {
        en: `<p>The classic setup is a public bastion on port 22, and <code>~/.ssh/authorized_keys</code> on every host. It works well on the first day, and then fails in predictable ways:</p>
<ul>
<li><strong>Keys outlive people.</strong> An engineer leaves, and the key stays on 400 hosts and in the backups of a few laptops. Nobody can answer "who can log in to prod?"</li>
<li><strong>The accounts are shared.</strong> Everyone is <code>ec2-user</code> or <code>ubuntu</code>, so the logs show <em>a</em> login, and not <em>who</em> it was.</li>
<li><strong>The bastion is exposed.</strong> It faces the internet, it needs patching, and an attacker who gets in can jump from it to every subnet.</li>
<li><strong>There's no record of the session.</strong> You know that somebody connected at 03:12, and not that they ran <code>DROP TABLE</code>.</li>
<li><strong>The cloud keys live long as well.</strong> <code>AKIA…</code> keys in <code>~/.aws/credentials</code> are the #1 source of cloud breaches. They leak through git, laptops and CI logs.</li>
</ul>
<p>Turn these problems around and you get the target. Access should be <strong>identity-based</strong> (an SSO user, not a key) and <strong>short-lived</strong> (minutes to hours). It should give <strong>least privilege by default, elevated just-in-time</strong>. And it should be <strong>fully audited</strong>: who, when, why, and what they typed.</p>
<blockquote>💡 Real world: the fastest win is usually to replace the bastion with SSM Session Manager (or IAP, or Azure Bastion) and to close port 22 in every security group. It takes a few days, and removes a whole class of findings from every pentest report.</blockquote>
<p>But if port 22 is closed, how do you get in?</p>`,
        he: `<p>הסידור הקלאסי הוא bastion ציבורי על port 22, ו-<code>~/.ssh/authorized_keys</code> על כל host. ביום הראשון זה עובד יפה, ואז זה נכשל בדרכים צפויות:</p>
<ul>
<li><strong>מפתחות חיים יותר מהאנשים.</strong> מהנדס עוזב, וה-key נשאר על 400 hosts ובגיבויים של כמה לפטופים. אף אחד לא יכול לענות "מי יכול להתחבר ל-prod?"</li>
<li><strong>החשבונות משותפים.</strong> כולם <code>ec2-user</code> או <code>ubuntu</code>, ולכן הלוגים מראים שהיה login, ולא <em>מי</em> זה היה.</li>
<li><strong>ה-bastion חשוף.</strong> הוא פונה לאינטרנט, צריך patching, ותוקף שנכנס אליו יכול לקפוץ ממנו לכל subnet.</li>
<li><strong>אין תיעוד של ה-session.</strong> יודעים שמישהו התחבר ב-03:12, ולא שהוא הריץ <code>DROP TABLE</code>.</li>
<li><strong>גם מפתחות הענן ארוכי-חיים.</strong> מפתחות <code>AKIA…</code> ב-<code>~/.aws/credentials</code> הם המקור מספר 1 לפריצות בענן. הם דולפים דרך git, לפטופים ולוגים של CI.</li>
</ul>
<p>הפוך את הבעיות האלה ותקבל את היעד. הגישה צריכה להיות <strong>מבוססת identity</strong> (משתמש SSO, לא key) ו<strong>קצרת-חיים</strong> (דקות עד שעות). היא צריכה לתת <strong>least privilege כברירת מחדל, והרשאות מוגברות just-in-time</strong>. והיא צריכה להיות <strong>מתועדת במלואה</strong>: מי, מתי, למה, ומה הוקלד.</p>
<blockquote>💡 מהשטח: הרווח המהיר ביותר הוא בדרך כלל להחליף את ה-bastion ב-SSM Session Manager (או ב-IAP, או ב-Azure Bastion) ולסגור את port 22 בכל security group. זה לוקח כמה ימים, ומוריד סוג שלם של ממצאים מכל דוח pentest.</blockquote>
<p>אבל אם port 22 סגור, איך נכנסים?</p>`
      }
    },
    {
      h: { en: "Getting in without an open port", he: "להיכנס בלי port פתוח" },
      body: {
        en: `<p>The trick is to change the direction. In <strong>AWS Systems Manager Session Manager</strong>, the SSM agent on the instance opens an <em>outbound</em> HTTPS connection, and your session travels back through it. There are no inbound ports and no keys. The instance needs the role policy <code>AmazonSSMManagedInstanceCore</code>, and a network path to the <code>ssm</code>, <code>ssmmessages</code> and <code>ec2messages</code> endpoints (NAT or interface endpoints).</p>
<p>The commands below open a shell, tunnel to a private RDS through the instance, and let your usual ssh and scp keep working:</p>
<pre># shell
aws ssm start-session --target i-0abc123def456

# port-forward to a private RDS through the instance
aws ssm start-session --target i-0abc123def456 \\
  --document-name AWS-StartPortForwardingSessionToRemoteHost \\
  --parameters '{"host":["orders.cluster-xyz.us-east-1.rds.amazonaws.com"],"portNumber":["5432"],"localPortNumber":["15432"]}'

# keep using ssh/scp, tunnelled over SSM (~/.ssh/config)
Host i-*
  ProxyCommand sh -c "aws ssm start-session --target %h --document-name AWS-StartSSHSession --parameters portNumber=%p"</pre>
<p>After the second one, connecting to <code>localhost:15432</code> on your laptop reaches the private database, with no VPN and no public address.</p>
<p>You can send the session logs to S3 or CloudWatch (configure it in the Session Manager preferences, and encrypt them with KMS). CloudTrail records each <code>StartSession</code> with the SSO identity. IAM can also limit access by tag: allow <code>ssm:StartSession</code> only where <code>ssm:resourceTag/team = \${aws:PrincipalTag/team}</code>. When you want real SSH, <strong>EC2 Instance Connect Endpoint</strong> is an alternative. IAM pushes a key that lives for 60 seconds.</p>
<p>In Azure the equivalent is <strong>Azure Bastion</strong>, a managed service that lives in a subnet called <code>AzureBastionSubnet</code>. It gives RDP and SSH over TLS, from the portal or from a native client (Standard SKU and up), with Entra ID login to the VMs. Session recording is available on Premium:</p>
<pre>az network bastion ssh --name prod-bastion --resource-group rg-hub \\
  --target-resource-id /subscriptions/…/virtualMachines/vm-orders-1 --auth-type AAD</pre>
<p>In GCP you use <strong>Identity-Aware Proxy (IAP) TCP forwarding</strong>. Allow ingress only from <code>35.235.240.0/20</code>, grant <code>roles/iap.tunnelResourceAccessor</code>, and combine it with <strong>OS Login</strong>, so that Linux users map to Google identities:</p>
<pre>gcloud compute ssh vm-orders-1 --zone europe-west1-b --tunnel-through-iap
gcloud compute start-iap-tunnel db-proxy 5432 --local-host-port=localhost:15432 --zone europe-west1-b</pre>
<p>In all three, the permission to connect is now an IAM permission. But then the IAM credentials themselves had better not be permanent.</p>`,
        he: `<p>הטריק הוא להפוך את הכיוון. ב-<strong>AWS Systems Manager Session Manager</strong>, ה-SSM agent על ה-instance פותח חיבור HTTPS <em>החוצה</em>, וה-session שלך חוזר דרכו. אין inbound ports ואין keys. ה-instance צריך את ה-policy <code>AmazonSSMManagedInstanceCore</code> על ה-role שלו, ונתיב רשת ל-endpoints <code>ssm</code>, <code>ssmmessages</code> ו-<code>ec2messages</code> (NAT או interface endpoints).</p>
<p>הפקודות הבאות פותחות shell, עושות tunnel ל-RDS פרטי דרך ה-instance, ומאפשרות ל-ssh ול-scp הרגילים שלך להמשיך לעבוד:</p>
<pre># shell
aws ssm start-session --target i-0abc123def456

# port-forward to a private RDS through the instance
aws ssm start-session --target i-0abc123def456 \\
  --document-name AWS-StartPortForwardingSessionToRemoteHost \\
  --parameters '{"host":["orders.cluster-xyz.us-east-1.rds.amazonaws.com"],"portNumber":["5432"],"localPortNumber":["15432"]}'

# keep using ssh/scp, tunnelled over SSM (~/.ssh/config)
Host i-*
  ProxyCommand sh -c "aws ssm start-session --target %h --document-name AWS-StartSSHSession --parameters portNumber=%p"</pre>
<p>אחרי השנייה, חיבור ל-<code>localhost:15432</code> על הלפטופ שלך מגיע לדאטהבייס הפרטי, בלי VPN ובלי כתובת ציבורית.</p>
<p>את לוגי ה-session אפשר לשלוח ל-S3 או ל-CloudWatch (מגדירים ב-preferences של Session Manager, ומצפינים עם KMS). CloudTrail רושם כל <code>StartSession</code> עם ה-SSO identity. IAM יכול גם להגביל גישה לפי tag: להתיר <code>ssm:StartSession</code> רק כש-<code>ssm:resourceTag/team = \${aws:PrincipalTag/team}</code>. כשרוצים SSH אמיתי, <strong>EC2 Instance Connect Endpoint</strong> הוא חלופה, שבה IAM דוחף key שחי 60 שניות.</p>
<p>המקבילה ב-Azure היא <strong>Azure Bastion</strong>, שירות מנוהל שיושב ב-subnet בשם <code>AzureBastionSubnet</code>. הוא נותן RDP ו-SSH מעל TLS, מה-portal או מ-client רגיל (Standard SKU ומעלה), עם login ל-VMs דרך Entra ID. הקלטת sessions קיימת ב-Premium:</p>
<pre>az network bastion ssh --name prod-bastion --resource-group rg-hub \\
  --target-resource-id /subscriptions/…/virtualMachines/vm-orders-1 --auth-type AAD</pre>
<p>ב-GCP משתמשים ב-<strong>Identity-Aware Proxy (IAP) TCP forwarding</strong>. מתירים ingress רק מ-<code>35.235.240.0/20</code>, נותנים <code>roles/iap.tunnelResourceAccessor</code>, ומשלבים עם <strong>OS Login</strong>, כדי ש-users ב-Linux ימופו לזהויות של Google:</p>
<pre>gcloud compute ssh vm-orders-1 --zone europe-west1-b --tunnel-through-iap
gcloud compute start-iap-tunnel db-proxy 5432 --local-host-port=localhost:15432 --zone europe-west1-b</pre>
<p>בשלושתם, ההרשאה להתחבר היא עכשיו הרשאת IAM. אבל אז כדאי שה-credentials של IAM עצמם לא יהיו קבועים.</p>`
      }
    },
    {
      h: { en: "Credentials that expire by themselves", he: "Credentials שפגים מעצמם" },
      body: {
        en: `<p>A person should never hold an <code>AKIA…</code> key. Instead, they log in through the company's IdP (Okta, Entra ID, Google) to <strong>IAM Identity Center</strong> in AWS, Entra ID in Azure or Cloud Identity in GCP. Permission sets decide what they get in each account. SCIM provisioning keeps the users in sync, so a person who leaves loses access automatically.</p>
<p>On the command line this takes one setup, and then a login every day. The last line shows who AWS thinks you are:</p>
<pre>aws configure sso            # once: start URL, region, account, permission set
aws sso login --profile prod-readonly
aws sts get-caller-identity --profile prod-readonly
# → arn:aws:sts::111122223333:assumed-role/AWSReservedSSO_ReadOnly_ab12/dana@acme.com</pre>
<p>The session lasts 1-12 hours (you set it on the permission set). Give <strong>read-only</strong> by default in prod. Write roles come later, just-in-time.</p>
<p>The same login should also open <strong>kubectl</strong>, with no static tokens in a kubeconfig and no shared certificates. Each platform connects it in its own way:</p>
<ul>
<li><strong>EKS</strong>: access entries map IAM principals, including SSO roles, to Kubernetes permissions. They replace the <code>aws-auth</code> ConfigMap.</li>
<li><strong>AKS</strong>: Entra ID integration with Azure RBAC. Disable the local accounts (<code>az aks update --disable-local-accounts</code>) and use <code>kubelogin convert-kubeconfig -l azurecli</code>.</li>
<li><strong>GKE</strong>: IAM with <code>gke-gcloud-auth-plugin</code>, and Google Groups for RBAC.</li>
<li><strong>Self-managed</strong>: OIDC in the kube-apiserver (<code>--oidc-issuer-url</code>, or the structured <code>AuthenticationConfiguration</code>) with the <code>kubectl oidc-login</code> plugin. Map the IdP groups to RoleBindings.</li>
</ul>
<p>On EKS that means three commands: create the entry, attach a policy to it, and update your kubeconfig:</p>
<pre>aws eks create-access-entry --cluster-name prod \\
  --principal-arn arn:aws:iam::111122223333:role/aws-reserved/sso.amazonaws.com/AWSReservedSSO_SRE_ab12
aws eks associate-access-policy --cluster-name prod \\
  --principal-arn arn:aws:iam::111122223333:role/aws-reserved/sso.amazonaws.com/AWSReservedSSO_SRE_ab12 \\
  --policy-arn arn:aws:eks::aws:cluster-access-policy/AmazonEKSViewPolicy --access-scope type=cluster
aws eks update-kubeconfig --name prod --profile prod-sre</pre>
<p>Anyone with the SRE role can now view the whole cluster, and nothing was stored on a laptop for long.</p>
<blockquote>⚠️ Production tip: bind Kubernetes RBAC to <strong>groups</strong>, never to individual users. When somebody joins or leaves, you change only the "sre-oncall" group in the IdP, and an access review is simply a list of its members.</blockquote>
<p>Read-only is fine for most of the day. What about the moment when you have to fix something?</p>`,
        he: `<p>אדם לא צריך להחזיק אף פעם key של <code>AKIA…</code>. במקום זה הוא מתחבר דרך ה-IdP של החברה (Okta, Entra ID, Google) אל <strong>IAM Identity Center</strong> ב-AWS, אל Entra ID ב-Azure או אל Cloud Identity ב-GCP. Permission sets קובעים מה הוא מקבל בכל account. ה-SCIM provisioning שומר על סנכרון המשתמשים, ולכן מי שעוזב מאבד גישה אוטומטית.</p>
<p>ב-command line צריך הגדרה אחת, ואז login פעם ביום. השורה האחרונה מראה מי אתה לפי AWS:</p>
<pre>aws configure sso            # once: start URL, region, account, permission set
aws sso login --profile prod-readonly
aws sts get-caller-identity --profile prod-readonly
# → arn:aws:sts::111122223333:assumed-role/AWSReservedSSO_ReadOnly_ab12/dana@acme.com</pre>
<p>ה-session נמשך 1-12 שעות (מגדירים את זה על ה-permission set). תן <strong>read-only</strong> כברירת מחדל ב-prod. Roles של כתיבה מגיעים אחר כך, just-in-time.</p>
<p>אותו login צריך לפתוח גם את <strong>kubectl</strong>, בלי tokens סטטיים ב-kubeconfig ובלי certificates משותפים. כל פלטפורמה מחברת את זה בדרך שלה:</p>
<ul>
<li><strong>EKS</strong>: ה-access entries ממפים IAM principals, כולל roles של SSO, להרשאות Kubernetes. הם מחליפים את ה-ConfigMap <code>aws-auth</code>.</li>
<li><strong>AKS</strong>: אינטגרציה של Entra ID עם Azure RBAC. מבטלים local accounts (<code>az aks update --disable-local-accounts</code>) ומשתמשים ב-<code>kubelogin convert-kubeconfig -l azurecli</code>.</li>
<li><strong>GKE</strong>: IAM עם <code>gke-gcloud-auth-plugin</code>, ו-Google Groups ל-RBAC.</li>
<li><strong>בניהול עצמי</strong>: OIDC ב-kube-apiserver (<code>--oidc-issuer-url</code>, או <code>AuthenticationConfiguration</code> המובנה) עם ה-plugin <code>kubectl oidc-login</code>. ממפים קבוצות מה-IdP ל-RoleBindings.</li>
</ul>
<p>ב-EKS אלה שלוש פקודות: יוצרים את ה-entry, מצמידים לו policy, ומעדכנים את ה-kubeconfig:</p>
<pre>aws eks create-access-entry --cluster-name prod \\
  --principal-arn arn:aws:iam::111122223333:role/aws-reserved/sso.amazonaws.com/AWSReservedSSO_SRE_ab12
aws eks associate-access-policy --cluster-name prod \\
  --principal-arn arn:aws:iam::111122223333:role/aws-reserved/sso.amazonaws.com/AWSReservedSSO_SRE_ab12 \\
  --policy-arn arn:aws:eks::aws:cluster-access-policy/AmazonEKSViewPolicy --access-scope type=cluster
aws eks update-kubeconfig --name prod --profile prod-sre</pre>
<p>כל מי שיש לו את role ה-SRE יכול עכשיו לצפות בכל ה-cluster, ושום דבר לא נשמר על הלפטופ לאורך זמן.</p>
<blockquote>⚠️ טיפ לפרודקשן: קשר Kubernetes RBAC ל<strong>קבוצות</strong>, אף פעם לא למשתמשים בודדים. כשמישהו מצטרף או עוזב משנים רק את הקבוצה "sre-oncall" ב-IdP, ו-access review הוא פשוט רשימת החברים שלה.</blockquote>
<p>Read-only מספיק לרוב היום. ומה קורה ברגע שבו צריך לתקן משהו?</p>`
      }
    },
    {
      h: { en: "Admin for one hour", he: "admin לשעה אחת" },
      body: {
        en: `<p>Then you ask for more, for a limited time. In <strong>JIT access</strong> (just-in-time), nobody has standing write or admin rights in prod. You request a role for a duration and give a reason (an incident or a ticket). Somebody approves, or the system approves automatically for the on-call engineer during an active incident. The access ends by itself, and all of it is logged.</p>
<p>Which tool you use depends on what you want to protect:</p>
<table>
<tr><th>Tool</th><th>Scope</th><th>Notes</th></tr>
<tr><td>Entra <strong>PIM</strong> (Azure)</td><td>Azure roles, Entra roles, groups</td><td>Eligible vs active assignments, max activation hours, approval, MFA on activation</td></tr>
<tr><td>GCP <strong>Privileged Access Manager</strong></td><td>IAM roles on projects/folders</td><td>Entitlements with max duration and approvers</td></tr>
<tr><td>AWS IAM Identity Center + <strong>TEAM</strong> (open-source AWS solution) or third-party (Okta, ConductorOne, Opal…)</td><td>Permission sets per account</td><td>Temporarily assigns a permission set, then removes it</td></tr>
<tr><td><strong>Teleport</strong></td><td>SSH, Kubernetes, DBs, web apps, RDP</td><td>Short-lived certs, access requests, session recording and playback</td></tr>
<tr><td><strong>HashiCorp Boundary</strong></td><td>TCP targets (SSH, DB, k8s)</td><td>Identity-based sessions; credential brokering/injection from Vault so users never see the password</td></tr>
</table>
<p>This is what it looks like from the engineer's side, first in Teleport and then in Boundary. Follow the request from the reason to the shell:</p>
<pre># Teleport: login, request elevation, use it
tsh login --proxy=teleport.acme.com --auth=okta
tsh request create --roles=prod-db-admin --reason="INC-4821 stuck migration"
tsh login --request-id=8f2c…          # after approval; certificate valid e.g. 1h
tsh ssh dana@orders-db-1
tsh kube login prod-eu &amp;&amp; kubectl get pods -n orders
tsh db connect orders-pg --db-user=readonly

# Boundary
boundary authenticate oidc
boundary connect ssh -target-id ttcp_1234567890</pre>
<p>The reason, the approver and the certificate's lifetime are all recorded, and an hour later there's nothing left to revoke.</p>
<p>The <strong>recordings</strong> matter for investigations, and for compliance too: SOC 2, ISO 27001 and PCI DSS require that admin access can be attributed to a person. Teleport records the PTY stream (and with enhanced recording also the syscalls, through eBPF). <code>kubectl exec</code> sessions that go through it are recorded as well.</p>
<blockquote>💡 Real world: make the safe path the <em>fastest</em> path. If a JIT approval takes 20 minutes at 3 AM, engineers will find ways to keep standing access. Approve automatically for the on-call rotation with a link to the incident, and require a human approver only outside incidents.</blockquote>
<p>All of this depends on the login system. Some night it will be the thing that's down.</p>`,
        he: `<p>אז מבקשים יותר, לזמן מוגבל. ב-<strong>JIT access</strong> (just-in-time), לאף אחד אין הרשאות write או admin קבועות ב-prod. מבקשים role לפרק זמן ונותנים סיבה (incident או ticket). מישהו מאשר, או שהמערכת מאשרת אוטומטית ל-on-call בזמן incident פעיל. הגישה נגמרת מעצמה, והכול נרשם.</p>
<p>הבחירה בכלי תלויה במה שרוצים להגן עליו:</p>
<table>
<tr><th>כלי</th><th>היקף</th><th>הערות</th></tr>
<tr><td><strong>PIM</strong> של Entra (Azure)</td><td>Azure roles, Entra roles, groups</td><td>Eligible מול active assignments, מקסימום שעות הפעלה, אישור, MFA בהפעלה</td></tr>
<tr><td><strong>Privileged Access Manager</strong> של GCP</td><td>IAM roles על projects ו-folders</td><td>Entitlements עם זמן מקסימלי ומאשרים</td></tr>
<tr><td>AWS IAM Identity Center + <strong>TEAM</strong> (פתרון open-source של AWS) או צד שלישי (Okta, ConductorOne, Opal…)</td><td>Permission sets לכל account</td><td>מצמיד permission set זמנית, ואז מסיר אותו</td></tr>
<tr><td><strong>Teleport</strong></td><td>SSH, Kubernetes, DBs, web apps, RDP</td><td>Certs קצרי-חיים, access requests, הקלטה וניגון של sessions</td></tr>
<tr><td><strong>HashiCorp Boundary</strong></td><td>יעדי TCP (SSH, DB, k8s)</td><td>Sessions מבוססי זהות; credential brokering/injection מ-Vault כך שהמשתמש אף פעם לא רואה את הסיסמה</td></tr>
</table>
<p>כך זה נראה מהצד של המהנדס, קודם ב-Teleport ואז ב-Boundary. עקוב אחרי הבקשה מהסיבה ועד ל-shell:</p>
<pre># Teleport: login, request elevation, use it
tsh login --proxy=teleport.acme.com --auth=okta
tsh request create --roles=prod-db-admin --reason="INC-4821 stuck migration"
tsh login --request-id=8f2c…          # after approval; certificate valid e.g. 1h
tsh ssh dana@orders-db-1
tsh kube login prod-eu &amp;&amp; kubectl get pods -n orders
tsh db connect orders-pg --db-user=readonly

# Boundary
boundary authenticate oidc
boundary connect ssh -target-id ttcp_1234567890</pre>
<p>הסיבה, המאשר ותוקף ה-certificate נרשמים כולם, ושעה אחר כך לא נשאר מה לבטל.</p>
<p>ה<strong>הקלטות</strong> חשובות לחקירות, וגם ל-compliance: SOC 2, ISO 27001 ו-PCI DSS דורשים שאפשר יהיה לייחס גישת admin לאדם. Teleport מקליט את זרם ה-PTY (ועם enhanced recording גם את ה-syscalls, דרך eBPF). גם sessions של <code>kubectl exec</code> שעוברים דרכו מוקלטים.</p>
<blockquote>💡 מהשטח: הפוך את הדרך הבטוחה לדרך <em>המהירה ביותר</em>. אם אישור JIT לוקח 20 דקות ב-3 בלילה, מהנדסים ימצאו דרכים להחזיק גישה קבועה. אשר אוטומטית ל-on-call rotation עם קישור ל-incident, ודרוש מאשר אנושי רק מחוץ ל-incidents.</blockquote>
<p>כל זה תלוי במערכת ההתחברות. באיזה לילה, היא זו שתיפול.</p>`
      }
    },
    {
      h: { en: "When SSO is down, and saying goodbye to the keys", he: "כשה-SSO למטה, ולהיפרד מהמפתחות" },
      body: {
        en: `<p><strong>Break-glass</strong> is the emergency door for the time when the normal path is down: an IdP outage, an SSO misconfiguration, or a region problem with Identity Center. A door like this has to be kept with care:</p>
<ul>
<li>Keep 1-2 emergency IAM users (or Entra cloud-only accounts) per org. Exclude them from any conditional access that depends on the IdP, protect them with <strong>hardware MFA</strong> keys in a safe, and split the passwords or seal them in a vault.</li>
<li>Raise an alarm on <em>any</em> use: an EventBridge rule on <code>ConsoleLogin</code>/<code>AssumeRole</code> for that principal, which pages security and posts to the incident channel. Do the same for the root account.</li>
<li>Test it every quarter, in a planned drill that expects the alarm, and rotate the credentials after every real use.</li>
</ul>
<p>The alarm is a short pattern. This one matches any console sign-in by the emergency user:</p>
<pre>{
  "source": ["aws.signin"],
  "detail-type": ["AWS Console Sign In via CloudTrail"],
  "detail": { "userIdentity": { "arn": ["arn:aws:iam::111122223333:user/breakglass-1"] } }
}</pre>
<p>The rest of the <strong>audit</strong> has four parts. An organization trail in CloudTrail (management events, plus data events for sensitive buckets) goes to a locked log-archive account. Session Manager or Teleport recordings go to WORM storage. Add the Kubernetes audit logs, and a quarterly access review generated from the IdP groups.</p>
<p>Now we can finally get rid of the <strong>static SSH keys</strong>. Do it in this order, so that nobody is locked out:</p>
<ol>
<li>Install and verify the SSM agent (or IAP with OS Login, or Azure Entra login) on all hosts, and confirm that everyone can connect the new way.</li>
<li>Create launch templates and AMIs without <code>KeyName</code>, and remove the keys from <code>authorized_keys</code> with config management.</li>
<li>Remove port 22 from the security groups. Enforce it with the AWS Config rule <code>restricted-ssh</code> or with an SCP/OPA policy, and alert on <code>0.0.0.0/0:22</code>.</li>
<li>Deny <code>ec2:CreateKeyPair</code>/<code>ImportKeyPair</code> with an SCP, except for a break-glass role.</li>
<li>Delete the access keys of human IAM users, and alert on <code>CreateAccessKey</code>.</li>
</ol>
<blockquote>⚠️ Production tip: keep the serial console available (EC2 Serial Console, Azure Serial Console, GCP serial port), but only for break-glass roles. When the network or the agent is broken, it's the only way in.</blockquote>
<p>Let's return to the engineer who left in March. In the new setup, HR disables one user in the IdP, and by the end of the day there's nothing left to look for on 400 machines. If you can do only one thing this week, open Session Manager and close port 22. To continue, read <a href="#/lesson/cloud-landing-zones">landing zones</a> for the accounts and guardrails around this, and <a href="#/lesson/k8s-namespaces-rbac">namespaces and RBAC</a> for the permissions inside the cluster.</p>`,
        he: `<p><strong>Break-glass</strong> הוא דלת החירום לזמן שבו הדרך הרגילה למטה: נפילה של ה-IdP, הגדרת SSO שגויה, או בעיית region ב-Identity Center. דלת כזאת צריך להחזיק בזהירות:</p>
<ul>
<li>מחזיקים 1-2 IAM users לחירום (או Entra cloud-only accounts) לכל org. מוציאים אותם מכל conditional access שתלוי ב-IdP, מגינים עליהם עם מפתחות <strong>hardware MFA</strong> בכספת, ומפצלים את הסיסמאות או חותמים אותן ב-vault.</li>
<li>מקפיצים alarm על <em>כל</em> שימוש: EventBridge rule על <code>ConsoleLogin</code>/<code>AssumeRole</code> של אותו principal, ששולח page לאבטחה וכותב לערוץ ה-incident. אותו דבר ל-root account.</li>
<li>בודקים כל רבעון, בתרגיל מתוכנן שמצפה ל-alarm, ועושים rotation ל-credentials אחרי כל שימוש אמיתי.</li>
</ul>
<p>ה-alarm הוא pattern קצר. זה תופס כל כניסה ל-console של משתמש החירום:</p>
<pre>{
  "source": ["aws.signin"],
  "detail-type": ["AWS Console Sign In via CloudTrail"],
  "detail": { "userIdentity": { "arn": ["arn:aws:iam::111122223333:user/breakglass-1"] } }
}</pre>
<p>לשאר ה-<strong>audit</strong> יש ארבעה חלקים. Organization trail של CloudTrail (management events, ועוד data events ל-buckets רגישים) הולך ל-account נעול של log archive. הקלטות של Session Manager או Teleport הולכות לאחסון WORM. מוסיפים את ה-audit logs של Kubernetes, ו-access review רבעוני שמופק מהקבוצות ב-IdP.</p>
<p>עכשיו אפשר סוף סוף להיפטר מה-<strong>SSH keys הסטטיים</strong>. עשה את זה בסדר הזה, כדי שאף אחד לא יינעל בחוץ:</p>
<ol>
<li>מתקינים ומאמתים SSM agent (או IAP עם OS Login, או Azure Entra login) על כל ה-hosts, ומוודאים שכולם יכולים להתחבר בדרך החדשה.</li>
<li>יוצרים launch templates ו-AMIs בלי <code>KeyName</code>, ומסירים את המפתחות מ-<code>authorized_keys</code> עם config management.</li>
<li>מסירים את port 22 מה-security groups. אוכפים את זה עם ה-AWS Config rule <code>restricted-ssh</code> או עם policy של SCP/OPA, ומתריעים על <code>0.0.0.0/0:22</code>.</li>
<li>חוסמים <code>ec2:CreateKeyPair</code>/<code>ImportKeyPair</code> עם SCP, חוץ מ-role של break-glass.</li>
<li>מוחקים את ה-access keys של IAM users אנושיים, ומתריעים על <code>CreateAccessKey</code>.</li>
</ol>
<blockquote>⚠️ טיפ לפרודקשן: השאר את ה-serial console זמין (EC2 Serial Console, Azure Serial Console, GCP serial port), אבל רק ל-roles של break-glass. כשהרשת או ה-agent שבורים, זאת הדרך היחידה להיכנס.</blockquote>
<p>נחזור למהנדס שעזב במרץ. בסידור החדש מבטלים user אחד ב-IdP, ועד סוף היום אין מה לחפש על 400 מכונות. אם אתה יכול לעשות רק דבר אחד השבוע, הפעל את Session Manager וסגור את port 22. כדי להמשיך, קרא על <a href="#/lesson/cloud-landing-zones">landing zones</a>, כלומר על ה-accounts וה-guardrails שמסביב, ועל <a href="#/lesson/k8s-namespaces-rbac">namespaces ו-RBAC</a> בשביל ההרשאות בתוך ה-cluster.</p>`
      }
    }
  ],
  diagram: "engineer --SSO+MFA--> IdP --> short-lived creds (1-12h)\n   |-- read-only by default\n   |-- JIT request (reason + approval) --> write role, expires\n   '--> SSM / IAP / Bastion / Teleport (outbound agent, no port 22) --> host / k8s / DB\n             '--> session recording + CloudTrail --> WORM log archive",
  handsOn: [
    { cmd: "aws ssm describe-instance-information --query 'InstanceInformationList[].[InstanceId,PingStatus,AgentVersion,PlatformName]' --output table",
      what: t("Which instances are reachable via Session Manager (PingStatus Online)? Any missing ones still depend on SSH.", "אילו instances זמינים דרך Session Manager (PingStatus Online)? מה שחסר עדיין תלוי ב-SSH.") },
    { cmd: "aws ec2 describe-security-groups --filters Name=ip-permission.from-port,Values=22 Name=ip-permission.cidr,Values=0.0.0.0/0 --query 'SecurityGroups[].[GroupId,GroupName]' --output table",
      what: t("Find security groups that still open SSH to the whole internet.", "למצוא security groups שעדיין פותחים SSH לכל האינטרנט.") },
    { cmd: "aws iam generate-credential-report && aws iam get-credential-report --query Content --output text | base64 -d | cut -d, -f1,9,10,11 | column -t -s,",
      what: t("List IAM users with active access keys and when they were last rotated/used — human users shouldn't have any.", "רשימת משתמשי IAM עם access keys פעילים ומתי הוחלפו או נוצלו לאחרונה — למשתמשים אנושיים לא אמורים להיות כאלה.") },
    { cmd: "kubectl auth whoami && kubectl auth can-i --list -n orders",
      what: t("Check which identity kubectl uses (should be your SSO user/role, not a shared cert) and what it may do.", "לבדוק באיזו זהות kubectl משתמש (אמור להיות משתמש או role של SSO, לא cert משותף) ומה מותר לה לעשות.") },
    { cmd: "gcloud compute ssh vm-orders-1 --zone europe-west1-b --tunnel-through-iap --dry-run",
      what: t("Show the exact IAP tunnel command GCP would run — no public IP or open port needed on the VM.", "להראות את פקודת ה-IAP tunnel המדויקת ש-GCP יריץ — בלי IP ציבורי ובלי port פתוח על ה-VM.") }
  ],
  mnemonic: t("SAFE access: SSO identity, Approval for elevation (JIT), Fleeting credentials, Everything recorded. Break-glass rings an alarm.", "גישה SAFE: SSO identity, Approval להרשאות מוגברות (JIT), Fleeting credentials, Everything recorded. Break-glass מפעיל אזעקה."),
  pitfalls: [
    t("Replacing the bastion with SSM but leaving port 22 open and keys on hosts 'just in case' — you added a path instead of removing one.", "להחליף את ה-bastion ב-SSM אבל להשאיר port 22 פתוח ומפתחות על ה-hosts 'ליתר ביטחון' — הוספת נתיב במקום להסיר אחד."),
    t("Break-glass account that depends on the IdP it's meant to bypass, or that nobody has tested in a year — the safe is locked when you need it.", "חשבון break-glass שתלוי ב-IdP שהוא אמור לעקוף, או שאף אחד לא בדק אותו שנה — הכספת נעולה בדיוק כשצריך אותה."),
    t("JIT so slow that people keep standing admin 'for emergencies' — measure time-to-access and auto-approve on-call during incidents.", "JIT כל כך איטי שאנשים שומרים admin קבוע 'למקרי חירום' — תמדוד time-to-access ותאשר אוטומטית ל-on-call בזמן incidents."),
    t("Session Manager logs disabled or writable by the same role that connects — the audit trail can be erased by the person it's meant to watch.", "לוגים של Session Manager כבויים, או ניתנים לכתיבה ע\"י אותו role שמתחבר — מי שה-audit אמור לעקוב אחריו יכול למחוק אותו.")
  ],
  interview: [
    { q: t("Design production access for 150 engineers across 40 AWS accounts and 12 EKS clusters.", "תתכנן גישה ל-production ל-150 מהנדסים על 40 accounts של AWS ו-12 clusters של EKS."),
      a: t("IdP groups → IAM Identity Center permission sets via SCIM; read-only by default in prod; JIT elevation (TEAM or a commercial tool) with ticket/incident reason and auto-approve for on-call; SSM Session Manager for hosts with logs to a locked log-archive account, port 22 closed and KeyName banned via SCP; EKS access entries mapping SSO roles to view/edit policies, RBAC bound to groups; CloudTrail org trail; two break-glass users with hardware MFA and EventBridge alarms, tested quarterly; quarterly access reviews.", "Groups ב-IdP ← permission sets ב-IAM Identity Center דרך SCIM; read-only כברירת מחדל ב-prod; הרשאות מוגברות ב-JIT (TEAM או כלי מסחרי) עם סיבה מטיקט או incident ואישור אוטומטי ל-on-call; SSM Session Manager ל-hosts עם לוגים ל-account נעול של log-archive, port 22 סגור ו-KeyName חסום ב-SCP; EKS access entries שממפים roles של SSO ל-policies של view/edit, ו-RBAC שקשור ל-groups; CloudTrail org trail; שני משתמשי break-glass עם MFA חומרתי והתראות EventBridge, שנבדקים כל רבעון; access reviews רבעוניים.") },
    { q: t("SSO is down during an incident. How do engineers get in, and how do you keep that safe?", "ה-SSO למטה באמצע incident. איך מהנדסים נכנסים, ואיך שומרים על זה בטוח?"),
      a: t("Through break-glass: pre-created emergency principals independent of the IdP, hardware MFA in a safe, use triggers an immediate page and incident-channel post, actions are logged by CloudTrail, credentials rotated afterwards and a review of everything done. Ideally a two-person rule to open the safe.", "דרך break-glass: principals לחירום שנוצרו מראש ולא תלויים ב-IdP, MFA חומרתי בכספת, שימוש מפעיל page מיידי והודעה בערוץ ה-incident, הפעולות מתועדות ב-CloudTrail, וה-credentials מוחלפים אחר כך עם סקירה של כל מה שנעשה. אידיאלית, כלל של שני אנשים לפתיחת הכספת.") }
  ],
  quiz: [
    { q: t("Why does SSM Session Manager not need inbound port 22?", "למה SSM Session Manager לא צריך port 22 נכנס?"),
      options: [t("It uses UDP instead", "הוא משתמש ב-UDP במקום"), t("The agent on the instance opens an outbound HTTPS connection to the SSM service", "ה-agent על ה-instance פותח חיבור HTTPS יוצא לשירות SSM"), t("It goes through the Internet Gateway on port 443 inbound", "הוא עובר דרך ה-Internet Gateway על port 443 נכנס"), t("It uses the EC2 serial console", "הוא משתמש ב-EC2 serial console")],
      answer: 1, explain: t("The SSM agent dials out (via NAT or VPC interface endpoints for ssm/ssmmessages/ec2messages); sessions are brokered over that channel, authorized by IAM.", "ה-SSM agent מתחבר החוצה (דרך NAT או VPC interface endpoints של ssm/ssmmessages/ec2messages); ה-sessions עוברים בערוץ הזה, ומאושרים ע\"י IAM.") },
    { q: t("What makes access 'just-in-time'?", "מה הופך גישה ל-'just-in-time'?"),
      options: [t("Engineers get admin on day one", "מהנדסים מקבלים admin ביום הראשון"), t("Elevated rights are requested for a limited time, with a reason and approval, and expire automatically", "הרשאות מוגברות מתבקשות לזמן מוגבל, עם סיבה ואישור, ופגות אוטומטית"), t("Passwords are rotated yearly", "סיסמאות מוחלפות פעם בשנה"), t("SSH keys are generated per engineer", "מפתחות SSH נוצרים לכל מהנדס")],
      answer: 1, explain: t("JIT removes standing privilege: access exists only for the window it's needed, and every grant is attributable.", "JIT מבטל הרשאות קבועות: הגישה קיימת רק בחלון הזמן שצריך אותה, וכל הענקה אפשר לשייך לאדם.") },
    { q: t("Which is a correct break-glass practice?", "מה מהבאים הוא נוהל break-glass נכון?"),
      options: [t("Store the credentials in the team wiki for quick access", "לשמור את ה-credentials ב-wiki של הצוות לגישה מהירה"), t("Make the break-glass account log in through the corporate IdP", "לגרום לחשבון ה-break-glass להתחבר דרך ה-IdP של הארגון"), t("Hardware MFA in a safe, an alarm on every use, and a quarterly test", "MFA חומרתי בכספת, התראה על כל שימוש, ובדיקה רבעונית"), t("Use it for routine deploys so it stays tested", "להשתמש בו ל-deploys שגרתיים כדי שיישאר בדוק")],
      answer: 2, explain: t("Break-glass must work when the IdP doesn't, be hard to use casually, and be loud when used.", "Break-glass חייב לעבוד כשה-IdP לא עובד, להיות קשה לשימוש סתמי, ולהיות רועש כשמשתמשים בו.") },
    { q: t("On EKS, what replaces the aws-auth ConfigMap for mapping SSO roles to cluster permissions?", "ב-EKS, מה מחליף את ה-ConfigMap של aws-auth למיפוי roles של SSO להרשאות ב-cluster?"),
      options: [t("EKS access entries + access policies", "EKS access entries + access policies"), t("Static kubeconfig tokens", "Tokens סטטיים ב-kubeconfig"), t("Security groups for pods", "Security groups for pods"), t("IRSA", "IRSA")],
      answer: 0, explain: t("Access entries map IAM principals to Kubernetes groups or managed access policies via the EKS API. IRSA/Pod Identity are for workloads, not humans.", "Access entries ממפים IAM principals ל-groups של Kubernetes או ל-access policies מנוהלים דרך ה-API של EKS. IRSA ו-Pod Identity מיועדים ל-workloads, לא לבני אדם.") }
  ],
  related: ["cloud-iam-security", "cloud-landing-zones", "cloud-secrets-management", "linux-ssh-remote", "net-isolation", "k8s-namespaces-rbac", "staff-zero-trust-secrets", "pr-data-security"]
});

window.INFRA.glossary.push(
  { term: "SSM Session Manager", track: "cloud", def: t("AWS Systems Manager feature for shell and port-forwarding sessions to instances via an outbound agent — no inbound ports, no SSH keys, IAM-authorized and logged.", "יכולת של AWS Systems Manager ל-sessions של shell ו-port forwarding ל-instances דרך agent שמתחבר החוצה — בלי ports נכנסים, בלי מפתחות SSH, עם הרשאות IAM ולוגים."), lesson: "cloud-engineer-access" },
  { term: "Just-in-time access (JIT)", track: "cloud", def: t("Granting privileged roles only on request, for a limited time, with a reason and approval, expiring automatically — no standing admin.", "הענקת roles מוגברים רק לפי בקשה, לזמן מוגבל, עם סיבה ואישור, ופקיעה אוטומטית — בלי admin קבוע."), lesson: "cloud-engineer-access" },
  { term: "Identity-Aware Proxy (IAP)", track: "cloud", def: t("GCP service that authorizes access to apps and VMs by user identity; IAP TCP forwarding gives SSH/RDP to VMs without public IPs or open ports.", "שירות של GCP שמאשר גישה לאפליקציות ול-VMs לפי זהות המשתמש; IAP TCP forwarding נותן SSH/RDP ל-VMs בלי IP ציבורי ובלי ports פתוחים."), lesson: "cloud-engineer-access" }
);

/* -------------------------------------------------------------- Scenario */
window.INFRA.scenarios.push({
  id: "nat-gateway-bill-shock",
  icon: "💸",
  title: t("The NAT gateway ate the budget", "ה-NAT gateway אכל את התקציב"),
  start: "s1",
  steps: {
    s1: {
      text: t("Monday 09:30. Finance pings the platform channel: last month's AWS bill for the prod account is $31,800 instead of the usual ~$19,000. Nothing obviously changed — no new services, traffic flat. Your manager asks you to find it today.",
              "יום שני 09:30. מכספים כותבים בערוץ של הפלטפורמה: החשבון של AWS בחודש שעבר ל-account של prod הוא $31,800 במקום ה-~$19,000 הרגילים. שום דבר לא השתנה בבירור — אין סרוויסים חדשים, התעבורה שטוחה. המנהל שלך מבקש שתמצא את זה היום."),
      data: `Cost Explorer — prod (111122223333), Oct vs Sep, group by SERVICE
SERVICE                     SEP        OCT       DELTA
EC2 - Other              $2,940    $14,610   +$11,670
Amazon EC2 (compute)     $9,880    $10,120     +$240
Amazon RDS               $3,410    $3,420       +$10
Amazon S3                $1,150    $1,180       +$30`,
      choices: [
        c("Drill into 'EC2 - Other' grouped by usage type", "לצלול ל-'EC2 - Other' עם group by לפי usage type", "s2", 15,
          "Right: 'EC2 - Other' is a bucket for NAT, EBS, transfer and more — usage type tells you which.",
          "נכון: 'EC2 - Other' זה דלי של NAT, EBS, transfer ועוד — ה-usage type אומר לך מה מהם."),
        c("Buy a bigger Savings Plan to bring the bill down", "לקנות Savings Plan גדול יותר כדי להוריד את החשבון", "s1b", -10,
          "Compute barely moved. Savings Plans don't cover NAT or data transfer at all.",
          "ה-compute כמעט לא זז. Savings Plans בכלל לא מכסים NAT או data transfer."),
        c("Assume it's a billing error and open an AWS support case", "להניח שזו טעות בחיוב ולפתוח case ב-AWS support", "s1b", -5,
          "Billing errors are rare; a sudden jump in one line is almost always real usage.",
          "טעויות חיוב נדירות; קפיצה פתאומית בשורה אחת היא כמעט תמיד שימוש אמיתי.")
      ]
    },
    s1b: {
      text: t("A week later, AWS support politely confirms the charges are correct usage. Meanwhile the daily run-rate is still ~$390/day above normal. Back to the data.",
              "שבוע אחרי, AWS support מאשרים בנימוס שהחיובים הם שימוש תקין. בינתיים קצב ההוצאה היומי עדיין ~$390 ביום מעל הרגיל. חוזרים לנתונים."),
      choices: [
        c("Drill into 'EC2 - Other' by usage type", "לצלול ל-'EC2 - Other' לפי usage type", "s2", 5,
          "Better late than never — another week of waste is already on the bill.",
          "עדיף מאוחר מאשר אף פעם — עוד שבוע של בזבוז כבר על החשבון.")
      ]
    },
    s2: {
      text: t("The usage-type breakdown is unambiguous.", "הפירוק לפי usage type חד-משמעי."),
      data: `EC2 - Other, Oct, group by USAGE_TYPE
USAGE_TYPE                          QTY           COST
USE1-NatGateway-Bytes          241,300 GB    $10,858
USE1-NatGateway-Hours            2,232 h        $100
USE1-DataTransfer-Regional-Bytes 61,000 GB      $610
USE1-EBS:VolumeUsage.gp3        ...           $2,140
(Sep NatGateway-Bytes: 18,900 GB  $850)`,
      choices: [
        c("Find which NAT gateway and which flows: CUR by resource ID, then VPC flow logs on its ENI", "למצוא איזה NAT gateway ואילו flows: CUR לפי resource ID, ואז VPC flow logs על ה-ENI שלו", "s3", 15,
          "Exactly: line → resource → flows.",
          "בדיוק: שורה ← משאב ← flows."),
        c("Delete the NAT gateways — private subnets don't need internet", "למחוק את ה-NAT gateways — subnets פרטיים לא צריכים אינטרנט", "lose", -25,
          "Pods lose access to ECR, STS, external APIs and package mirrors. Image pulls fail, new nodes can't join, deploys break. You caused an outage to fix a bill.",
          "ה-Pod-ים מאבדים גישה ל-ECR, ל-STS, ל-APIs חיצוניים ול-package mirrors. משיכת images נכשלת, nodes חדשים לא מצטרפים, deploys נשברים. גרמת ל-outage כדי לתקן חשבון."),
        c("Move all workloads into public subnets with public IPs", "להעביר את כל ה-workloads ל-subnets ציבוריים עם IPs ציבוריים", "s2b", -10,
          "Removes NAT fees but exposes every node to the internet and adds $0.005/h per public IPv4. A security regression to dodge a config fix.",
          "מוריד את חיובי ה-NAT אבל חושף כל node לאינטרנט ומוסיף $0.005 לשעה לכל public IPv4. נסיגה באבטחה כדי להתחמק מתיקון config.")
      ]
    },
    s2b: {
      text: t("The security team blocks the change in review within an hour. You still don't know what's generating 240 TB.",
              "צוות האבטחה חוסם את השינוי ב-review תוך שעה. אתה עדיין לא יודע מה מייצר 240 TB."),
      choices: [
        c("Go find the flows behind the NAT bytes", "ללכת למצוא את ה-flows שמאחורי הבייטים של ה-NAT", "s3", 5,
          "Measure first, then change.",
          "קודם מודדים, אחר כך משנים.")
      ]
    },
    s3: {
      text: t("CUR shows 92% of the bytes on nat-0b7e… in us-east-1a/b/c equally. You enable flow logs on the NAT ENIs and query the top destinations, then match the IPs against ip-ranges.json.",
              "ה-CUR מראה ש-92% מהבייטים על nat-0b7e… ב-us-east-1a/b/c באופן שווה. אתה מפעיל flow logs על ה-ENIs של ה-NAT, שואל על היעדים המובילים, ומתאים את ה-IPs מול ip-ranges.json."),
      data: `Top destinations through NAT, 24h (Athena on flow logs)
dst_prefix           service (ip-ranges.json)     GB/day
52.216.0.0/15        S3  us-east-1                 5,410
3.5.0.0/19           S3  us-east-1                 1,020
54.231.0.0/16        S3  us-east-1                   640
44.x / 3.x           ECR api (via ecr.dkr)            85
others                                               210
-- sources: pods of deployment 'ml-feature-builder' (new nightly job, started Oct 3)
-- plus every new node pulling 3-6 GB images (ECR layers are served from S3)`,
      choices: [
        c("Add an S3 gateway endpoint to the private route tables, then ECR interface endpoints", "להוסיף S3 gateway endpoint ל-route tables הפרטיים, ואחר כך ECR interface endpoints", "s4", 20,
          "The S3 gateway endpoint is free and takes S3 (including ECR layer downloads) off the NAT path immediately.",
          "ה-S3 gateway endpoint בחינם ומוריד את S3 (כולל הורדות layers מ-ECR) מנתיב ה-NAT מיד."),
        c("Tell the ML team to stop the nightly job", "להגיד לצוות ה-ML לעצור את ה-job הלילי", "s3b", 0,
          "It's a legitimate workload. The problem is the network path, not the job.",
          "זה workload לגיטימי. הבעיה היא נתיב הרשת, לא ה-job."),
        c("Route S3 traffic through a Transit Gateway to the shared-services VPC", "לנתב את תעבורת S3 דרך Transit Gateway ל-shared-services VPC", "s3b", -5,
          "TGW processing is $0.02/GB — cheaper than NAT but far from the free gateway endpoint, and more moving parts.",
          "ה-processing ב-TGW הוא $0.02 ל-GB — זול מ-NAT אבל רחוק מה-gateway endpoint החינמי, ועם יותר חלקים זזים.")
      ]
    },
    s3b: {
      text: t("The ML lead pushes back: the job feeds the recommendations model, and the TGW plan needs a two-week network change window. Your manager asks for the simplest fix that can ship today.",
              "ה-lead של ML מתנגד: ה-job מזין את מודל ההמלצות, ותוכנית ה-TGW דורשת חלון שינויי רשת של שבועיים. המנהל שלך מבקש את התיקון הכי פשוט שאפשר לשחרר היום."),
      choices: [
        c("S3 gateway endpoint on the private route tables", "S3 gateway endpoint על ה-route tables הפרטיים", "s4", 10,
          "Free, a single Terraform resource, no app changes.",
          "בחינם, resource אחד ב-Terraform, בלי שינויים באפליקציה.")
      ]
    },
    s4: {
      text: t("You add aws_vpc_endpoint (type Gateway, service s3) to the three private route tables via Terraform. Within an hour NAT bytes drop sharply. Before closing, what else do you do?",
              "אתה מוסיף aws_vpc_endpoint (מסוג Gateway, שירות s3) לשלושת ה-route tables הפרטיים דרך Terraform. תוך שעה הבייטים ב-NAT צונחים. לפני שסוגרים, מה עוד אתה עושה?"),
      data: `CloudWatch AWS/NATGateway BytesOutToDestination (sum per hour, all 3 NATs)
before : ~280 GB/h   (nightly peak 900 GB/h)
after  : ~11 GB/h    (nightly peak 30 GB/h)
projected NatGateway-Bytes: ~$360/month (was ~$10,900)`,
      choices: [
        c("Add a Cost Anomaly Detection monitor, a NAT-bytes CloudWatch alarm, make the S3 endpoint part of the VPC module, and write a short postmortem", "להוסיף monitor של Cost Anomaly Detection, alarm ב-CloudWatch על בייטים ב-NAT, להכניס את ה-S3 endpoint למודול ה-VPC, ולכתוב postmortem קצר", "win", 20,
          "You fixed this account and made sure every future VPC gets the endpoint and every future spike pages within a day.",
          "תיקנת את ה-account הזה ווידאת שכל VPC עתידי יקבל את ה-endpoint ושכל קפיצה עתידית תקפיץ התראה תוך יום."),
        c("Nothing — the graph is down, close the ticket", "כלום — הגרף ירד, סוגרים את הטיקט", "s5", 0,
          "Fixed today, but the next VPC created from the old module repeats it, and nobody notices for 30 days again.",
          "תוקן היום, אבל ה-VPC הבא שייווצר מהמודול הישן יחזור על זה, ושוב אף אחד לא ישים לב 30 יום.")
      ]
    },
    s5: {
      text: t("Two months later, the new eu-west-1 VPC (created from the old Terraform module) shows the same pattern: +$7,000 on the bill before anyone notices.",
              "חודשיים אחר כך, ה-VPC החדש ב-eu-west-1 (שנוצר מהמודול הישן של Terraform) מראה את אותו דפוס: +$7,000 בחשבון לפני שמישהו שם לב."),
      choices: [
        c("Fix the module, add anomaly detection and NAT-bytes alarms org-wide", "לתקן את המודול, להוסיף anomaly detection ו-alarms על בייטים ב-NAT בכל הארגון", "win", 5,
          "Same fix, learned the expensive way. Guardrails beat heroics.",
          "אותו תיקון, נלמד בדרך היקרה. Guardrails עדיפים על גבורה.")
      ]
    },
    win: { text: t("Bill back to ~$19,500/month, the endpoint is a default in the VPC module, and anomaly alerts reach Slack within 24 hours. Lesson: in the cloud, the network path is a line item — and the cheapest fix (a free gateway endpoint) was one resource away.",
                   "החשבון חזר ל-~$19,500 בחודש, ה-endpoint הוא ברירת מחדל במודול ה-VPC, והתראות על חריגות מגיעות ל-Slack תוך 24 שעות. הלקח: בענן, נתיב הרשת הוא שורה בחשבון — והתיקון הכי זול (gateway endpoint בחינם) היה במרחק resource אחד."), end: "win" },
    lose: { text: t("Deleting the NAT gateways broke image pulls and outbound calls; new nodes stayed NotReady and a deploy failed halfway. You rolled back after 40 minutes of partial outage — and the bill problem is still unsolved. Measure the flows first, then change the path.",
                    "מחיקת ה-NAT gateways שברה משיכת images וקריאות יוצאות; nodes חדשים נשארו NotReady ו-deploy נכשל באמצע. עשית rollback אחרי 40 דקות של outage חלקי — ובעיית החשבון עדיין לא נפתרה. קודם מודדים את ה-flows, אחר כך משנים את הנתיב."), end: "lose" }
  },
  lessons: ["cloud-data-transfer-costs", "cloud-finops", "net-vpc", "net-nat-conntrack"]
});

})();
