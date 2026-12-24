// Kubernetes track — advanced platform lessons (part A): node autoprovisioning, KEDA, HPA/VPA deep dive,
// Helm deep dive, Argo CD, Argo Rollouts, Kubernetes cost.
window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };

// ---------------------------------------------------------------------------
// 20. Node autoprovisioning: Cluster Autoscaler vs Karpenter vs NAP vs Autopilot
// ---------------------------------------------------------------------------
window.INFRA.lessons.push({
  id: "k8s-node-autoprovisioning",
  track: "kubernetes",
  order: 20,
  icon: "🚜",
  level: 3,
  minutes: 19,
  title: {
    en: "Node Autoprovisioning: Cluster Autoscaler, Karpenter, AKS NAP & GKE Autopilot",
    he: "Node Autoprovisioning: Cluster Autoscaler, Karpenter, AKS NAP ו-GKE Autopilot"
  },
  tldr: {
    en: "Cluster Autoscaler grows pre-defined node groups slowly; Karpenter (and AKS NAP, EKS Auto Mode) reads the Pending pods and buys the exact right-sized instance directly in about a minute, then keeps repacking the cluster to save money.",
    he: "Cluster Autoscaler מגדיל node groups שהגדרת מראש, ולאט. Karpenter (וגם AKS NAP ו-EKS Auto Mode) קורא את ה-Pods שב-Pending וקונה ישירות את ה-instance בגודל המדויק תוך דקה בערך, ואחר כך ממשיך לארוז מחדש את ה-cluster כדי לחסוך כסף."
  },
  intro: {
    en: `<p>A data team deploys a new job. Each of its Pods asks for 30 GiB of memory, and all of them stay Pending. The cluster has autoscaling, and it's working perfectly: it could add as many nodes as you like, but every node group you defined has machines that are too small. So somebody opens a ticket for a new node group, and next month a GPU team opens the same ticket.</p>
<p>What if the cluster looked at the waiting Pods and bought a machine that fits them? That's node autoprovisioning. In this lesson we'll see why the classic autoscaler can't do it, how Karpenter does, and what each cloud offers today. By the end you'll be able to write a safe NodePool, and to find out why Pods are Pending and no node appears.</p>`,
    he: `<p>צוות דאטה עושה deploy ל-job חדש. כל Pod שלו מבקש 30 GiB של memory, וכולם נשארים ב-Pending. יש ב-cluster autoscaling, והוא עובד מצוין: הוא יכול להוסיף כמה nodes שתרצה, אלא שבכל node group שהגדרת המכונות קטנות מדי. אז מישהו פותח טיקט, יוצרים node group חדש, ובחודש הבא צוות שצריך GPU פותח את אותו טיקט.</p>
<p>ומה אם ה-cluster היה מסתכל על ה-Pods שמחכים וקונה מכונה שמתאימה להם? זה node autoprovisioning. בשיעור הזה נראה למה ה-autoscaler הקלאסי לא מסוגל לזה, איך Karpenter כן, ומה כל ענן מציע היום. בסוף תדע לכתוב NodePool בטוח, ולמצוא למה Pods תקועים ב-Pending ושום node לא עולה.</p>`
  },
  analogy: {
    en: "Cluster Autoscaler is a car-rental office with three fixed fleets: compact, sedan, van. When a group of 7 shows up it rents another van from the van fleet, even if two sedans would be cheaper, and the paperwork takes 4 minutes. Karpenter is a fleet manager with access to the whole dealership: it looks at who is waiting (7 people, 2 with wheelchairs, one needs a GPU), picks the cheapest vehicle that fits all of them right now, and later quietly swaps three half-empty cars for one full minibus.",
    he: "Cluster Autoscaler הוא סניף השכרת רכב עם שלושה ציים קבועים: קטן, משפחתי, מסחרית. מגיעה קבוצה של 7? הוא משכיר עוד מסחרית מהצי של המסחריות, גם אם שני רכבים משפחתיים היו זולים יותר, והניירת לוקחת 4 דקות. Karpenter הוא מנהל צי שיש לו גישה לכל המגרש: הוא מסתכל מי מחכה (7 אנשים, שניים עם כיסא גלגלים, אחד צריך GPU), בוחר את הרכב הכי זול שמתאים לכולם עכשיו, ואחר כך בשקט מחליף שלושה רכבים חצי ריקים במיניבוס אחד מלא."
  },
  sections: [
    {
      h: { en: "Cluster Autoscaler: why it can only buy more of the same", he: "Cluster Autoscaler: למה הוא יודע לקנות רק עוד מאותו דבר" },
      body: {
        en: `<p>The classic <strong>Cluster Autoscaler (CA)</strong> does not create machines. It watches for Pods that the scheduler marked <code>Unschedulable</code> and runs a simulation: "would this Pod fit if node group X had one more node?" If the answer is yes, it raises the <em>desired count</em> of a cloud node group: an AWS Auto Scaling Group, an Azure VMSS or a GKE managed instance group. The cloud then boots a VM from the group's launch template.</p>
<p>This design has three consequences:</p>
<ul>
<li><strong>The shapes are fixed.</strong> Each node group has one instance type, or a short list of types of the same size. A Pod that requests 30 GiB in a cluster of <code>m6i.large</code> groups stays Pending forever. That's how teams end up maintaining 5-15 node groups: general, memory, GPU, spot, and one per AZ.</li>
<li><strong>It's slow.</strong> The road goes through the CA loop (every 10s) → the ASG API → EC2 launch → bootstrap → kubelet registers → CNI ready. It typically takes <strong>3-5 minutes</strong> from Pending to Running, and more with large images.</li>
<li><strong>Scale-down is conservative.</strong> A node must stay under about 50% requested utilization (<code>--scale-down-utilization-threshold=0.5</code>) for 10 minutes (<code>--scale-down-unneeded-time=10m</code>), and all its Pods must be movable.</li>
</ul>
<p>If you run CA, these are the flags worth knowing. The first one decides which group grows when several would fit:</p>
<pre>--expander=least-waste            # pick the group that leaves least idle CPU/mem
--balance-similar-node-groups     # keep per-AZ groups even
--skip-nodes-with-local-storage=false
--max-node-provision-time=15m</pre>
<blockquote>💡 Real world: CA is still the right answer in many on-prem and Cluster API setups, and in companies that need very predictable, pre-approved instance types. It's boring and battle-tested, but slow and wasteful.</blockquote>
<p>Both the slowness and the waste come from the node group in the middle. So the next idea is to remove it.</p>`,
        he: `<p>ה-<strong>Cluster Autoscaler (CA)</strong> הקלאסי לא יוצר מכונות בעצמו. הוא מחפש Pods שה-scheduler סימן כ-<code>Unschedulable</code> ומריץ סימולציה: "האם ה-Pod היה נכנס אם ל-node group X היה עוד node אחד?" אם כן, הוא מעלה את ה-<em>desired count</em> של node group בענן: Auto Scaling Group ב-AWS, VMSS ב-Azure או managed instance group ב-GKE. אחר כך הענן מרים VM לפי ה-launch template של הקבוצה.</p>
<p>למבנה הזה יש שלוש השלכות:</p>
<ul>
<li><strong>הצורות קבועות.</strong> לכל node group יש instance type אחד, או רשימה קצרה של types באותו גודל. Pod שמבקש 30 GiB ב-cluster שיש בו רק קבוצות של <code>m6i.large</code> יישאר Pending לנצח. ככה צוותים מוצאים את עצמם מתחזקים 5-15 node groups: general, memory, GPU, spot, ואחת לכל AZ.</li>
<li><strong>הוא איטי.</strong> הדרך עוברת בלולאת CA (כל 10 שניות) ← API של ה-ASG ← EC2 launch ← bootstrap ← kubelet נרשם ← CNI מוכן. בדרך כלל לוקח <strong>3-5 דקות</strong> להגיע מ-Pending ל-Running, ויותר עם images כבדים.</li>
<li><strong>ה-scale-down שמרני.</strong> node צריך להישאר מתחת ל-50% בערך מבחינת requests (<code>--scale-down-utilization-threshold=0.5</code>) במשך 10 דקות (<code>--scale-down-unneeded-time=10m</code>), וכל ה-Pods שלו צריכים להיות ניתנים להזזה.</li>
</ul>
<p>אם אתה מריץ CA, אלה הדגלים שכדאי להכיר. הראשון מחליט איזו קבוצה תגדל כשכמה מהן מתאימות:</p>
<pre>--expander=least-waste            # pick the group that leaves least idle CPU/mem
--balance-similar-node-groups     # keep per-AZ groups even
--skip-nodes-with-local-storage=false
--max-node-provision-time=15m</pre>
<blockquote>💡 מהשטח: CA עדיין התשובה הנכונה בהרבה סביבות on-prem ו-Cluster API, ובארגונים שצריכים instance types צפויים שאושרו מראש. הוא משעמם ומוכח בקרב, אבל איטי ובזבזני.</blockquote>
<p>גם האיטיות וגם הבזבוז מגיעים מה-node group שעומד באמצע. אז הרעיון הבא הוא להוריד אותו.</p>`
      }
    },
    {
      h: { en: "Karpenter: buy the machine that fits the Pods (NodePool + EC2NodeClass)", he: "Karpenter: לקנות את המכונה שמתאימה ל-Pods (NodePool ו-EC2NodeClass)" },
      body: {
        en: `<p><strong>Karpenter</strong> (v1 API since 2024, a CNCF/kubernetes-sigs project with providers for AWS and Azure) has no node groups at all. It watches Pending Pods and collects them for a few seconds into a batch. Then it reads their <em>requests, nodeSelectors, affinities, tolerations and topology spread</em>, and calls the EC2 <code>CreateFleet</code> API for the cheapest instance types that satisfy them. A new node is typically <strong>Ready in ~45-60 seconds</strong>, and each launch is tracked by an object called <strong>NodeClaim</strong>.</p>
<p>You control it with two objects. While you read them, look for the split: the first one never mentions an AMI or a subnet, and the second one never mentions a price or a size.</p>
<pre>apiVersion: karpenter.sh/v1
kind: NodePool
metadata: { name: general }
spec:
  template:
    spec:
      nodeClassRef: { group: karpenter.k8s.aws, kind: EC2NodeClass, name: default }
      requirements:
        - key: karpenter.sh/capacity-type
          operator: In
          values: ["spot", "on-demand"]       # spot preferred when both allowed
        - key: karpenter.k8s.aws/instance-category
          operator: In
          values: ["c", "m", "r"]
        - key: karpenter.k8s.aws/instance-generation
          operator: Gt
          values: ["5"]
        - key: kubernetes.io/arch
          operator: In
          values: ["amd64", "arm64"]
      expireAfter: 720h                       # recycle every node after 30 days
  limits: { cpu: "1000", memory: 4000Gi }     # hard ceiling for this pool
  disruption:
    consolidationPolicy: WhenEmptyOrUnderutilized
    consolidateAfter: 1m
    budgets:
      - nodes: "10%"                          # never disrupt more than 10% at once
      - nodes: "0"
        schedule: "0 8 * * mon-fri"           # freeze during business hours
        duration: 10h
---
apiVersion: karpenter.k8s.aws/v1
kind: EC2NodeClass
metadata: { name: default }
spec:
  role: KarpenterNodeRole-prod
  amiSelectorTerms: [ { alias: al2023@latest } ]   # pin a version in prod!
  subnetSelectorTerms:        [ { tags: { karpenter.sh/discovery: prod } } ]
  securityGroupSelectorTerms: [ { tags: { karpenter.sh/discovery: prod } } ]</pre>
<p>The <strong>NodePool</strong> says <em>what</em> is allowed: types, zones, capacity types, limits and disruption rules. This one accepts spot and on-demand, three instance categories, generations newer than 5 and both CPU architectures. It will never grow past 1000 CPUs, and that ceiling is what protects your bill from a runaway Deployment.</p>
<p>The <strong>EC2NodeClass</strong> says <em>how</em> to launch on AWS: AMI, subnets, security groups, IAM role, user data and block devices. Our data team's 30 GiB Pod would now simply get a memory-heavy machine from the <code>r</code> category, with no ticket.</p>
<p>We skipped the <code>disruption</code> block. That's the part that surprises people in production.</p>`,
        he: `<p>ל-<strong>Karpenter</strong> (API v1 מאז 2024, פרויקט CNCF/kubernetes-sigs עם providers ל-AWS ול-Azure) אין בכלל node groups. הוא מסתכל על Pods ב-Pending ואוסף אותם במשך כמה שניות ל-batch. אחר כך הוא קורא את ה-<em>requests, nodeSelectors, affinities, tolerations ו-topology spread</em> שלהם, וקורא ל-API של EC2 בשם <code>CreateFleet</code> כדי לקנות את ה-instance types הכי זולים שעונים על הדרישות. node חדש בדרך כלל <strong>Ready תוך 45-60 שניות</strong>, וכל הרמה כזאת מיוצגת באובייקט בשם <strong>NodeClaim</strong>.</p>
<p>שולטים בו בעזרת שני אובייקטים. בזמן הקריאה חפש את החלוקה: הראשון לא מזכיר AMI או subnet, והשני לא מזכיר מחיר או גודל.</p>
<pre>apiVersion: karpenter.sh/v1
kind: NodePool
metadata: { name: general }
spec:
  template:
    spec:
      nodeClassRef: { group: karpenter.k8s.aws, kind: EC2NodeClass, name: default }
      requirements:
        - key: karpenter.sh/capacity-type
          operator: In
          values: ["spot", "on-demand"]       # spot preferred when both allowed
        - key: karpenter.k8s.aws/instance-category
          operator: In
          values: ["c", "m", "r"]
        - key: karpenter.k8s.aws/instance-generation
          operator: Gt
          values: ["5"]
        - key: kubernetes.io/arch
          operator: In
          values: ["amd64", "arm64"]
      expireAfter: 720h                       # recycle every node after 30 days
  limits: { cpu: "1000", memory: 4000Gi }     # hard ceiling for this pool
  disruption:
    consolidationPolicy: WhenEmptyOrUnderutilized
    consolidateAfter: 1m
    budgets:
      - nodes: "10%"                          # never disrupt more than 10% at once
      - nodes: "0"
        schedule: "0 8 * * mon-fri"           # freeze during business hours
        duration: 10h
---
apiVersion: karpenter.k8s.aws/v1
kind: EC2NodeClass
metadata: { name: default }
spec:
  role: KarpenterNodeRole-prod
  amiSelectorTerms: [ { alias: al2023@latest } ]   # pin a version in prod!
  subnetSelectorTerms:        [ { tags: { karpenter.sh/discovery: prod } } ]
  securityGroupSelectorTerms: [ { tags: { karpenter.sh/discovery: prod } } ]</pre>
<p>ה-<strong>NodePool</strong> אומר <em>מה</em> מותר: types, zones, capacity types, limits וחוקי disruption. זה שכאן מקבל spot ו-on-demand, שלוש קטגוריות של instances, דורות חדשים מ-5 ושתי ארכיטקטורות של CPU. הוא לעולם לא יגדל מעבר ל-1000 CPUs, והתקרה הזאת היא מה שמגן על החשבון שלך מ-Deployment שיצא משליטה.</p>
<p>ה-<strong>EC2NodeClass</strong> אומר <em>איך</em> מרימים ב-AWS: AMI, subnets, security groups, IAM role, user data ודיסקים. ה-Pod של צוות הדאטה, זה שביקש 30 GiB, היה מקבל עכשיו מכונה עתירת memory מקטגוריה <code>r</code>, בלי שום טיקט.</p>
<p>דילגנו על הבלוק <code>disruption</code>. זה החלק שמפתיע אנשים בפרודקשן.</p>`
      }
    },
    {
      h: { en: "Karpenter also takes nodes away: consolidation, expiry, drift and budgets", he: "Karpenter גם מוריד nodes: consolidation, expiry, drift ו-budgets" },
      body: {
        en: `<p>Provisioning is only half the story. Karpenter also <strong>removes and replaces</strong> nodes. Each time, it cordons the node, drains it while respecting your <strong>PodDisruptionBudgets</strong>, and only then deletes the instance. It does this for four reasons:</p>
<ul>
<li><strong>Consolidation</strong> saves money. <code>WhenEmpty</code> deletes nodes that have no workload Pods. <code>WhenEmptyOrUnderutilized</code> also tries to delete a node whose Pods fit elsewhere, or to <em>replace</em> several nodes with one cheaper one. This is the bin-packing that saves 20-40% compared with CA.</li>
<li><strong>Expiration</strong> keeps nodes fresh. <code>expireAfter</code> forces rotation, so you get new AMIs and no node that has been alive for a year. Pair it with <code>terminationGracePeriod</code>, or a stuck PDB can block the drain forever.</li>
<li><strong>Drift</strong> keeps nodes true to the spec. If the NodePool or EC2NodeClass changes (a new AMI from <code>@latest</code>, a new security group, other requirements), the existing nodes are marked as drifted and replaced gradually. That's how you roll an AMI upgrade across 300 nodes.</li>
<li><strong>Interruption</strong> is the cloud's decision. With an SQS queue wired to EventBridge, Karpenter receives the 2-minute <strong>spot interruption</strong> warning, rebalance recommendations and health events, and drains in advance.</li>
</ul>
<p>You control the pace with <strong>disruption budgets</strong>. They cap how many nodes may be disrupted at once (<code>nodes: "10%"</code>), and they can block disruption on a cron schedule. For a single Pod, such as a long batch job, there is the annotation <code>karpenter.sh/do-not-disrupt: "true"</code>. Know the limit of both: they hold back consolidation and drift, but not expiration or a spot interruption.</p>
<blockquote>⚠️ Production tip: consolidation evicts Pods all the time. If your Deployments have 1 replica, no PDB or a slow startup, you'll see short random outages and blame Karpenter. Give every service ≥2 replicas, a PDB and good readiness probes before you enable <code>WhenEmptyOrUnderutilized</code>.</blockquote>
<p>All of this was AWS. What do you get if somebody else runs the autoscaler for you?</p>`,
        he: `<p>להרים nodes זה רק חצי מהסיפור. Karpenter גם <strong>מוריד ומחליף</strong> nodes. בכל פעם הוא עושה cordon ל-node, מבצע drain תוך כיבוד ה-<strong>PodDisruptionBudgets</strong> שלך, ורק אז מוחק את ה-instance. יש לזה ארבע סיבות:</p>
<ul>
<li><strong>Consolidation</strong> חוסך כסף. <code>WhenEmpty</code> מוחק nodes שאין עליהם Pods של workloads. <code>WhenEmptyOrUnderutilized</code> גם מנסה למחוק node שה-Pods שלו נכנסים במקום אחר, או <em>להחליף</em> כמה nodes ב-node אחד זול יותר. זה ה-bin-packing שחוסך 20-40% לעומת CA.</li>
<li><strong>Expiration</strong> שומר על nodes טריים. <code>expireAfter</code> מכריח רוטציה, כך שמקבלים AMIs חדשים ואין node שחי כבר שנה. שלב אותו עם <code>terminationGracePeriod</code>, אחרת PDB תקוע יכול לחסום את ה-drain לנצח.</li>
<li><strong>Drift</strong> שומר שה-nodes יתאימו ל-spec. אם ה-NodePool או ה-EC2NodeClass משתנים (AMI חדש מ-<code>@latest</code>, security group חדש, requirements אחרים), ה-nodes הקיימים מסומנים כ-drifted ומוחלפים בהדרגה. ככה מגלגלים שדרוג AMI על 300 nodes.</li>
<li><strong>Interruption</strong> היא החלטה של הענן. עם SQS queue שמחובר ל-EventBridge, Karpenter מקבל את ההתראה של 2 דקות על <strong>spot interruption</strong>, המלצות rebalance ו-health events, ועושה drain מראש.</li>
</ul>
<p>על הקצב שולטים בעזרת <strong>disruption budgets</strong>. הם מגבילים כמה nodes מותר להפריע בבת אחת (<code>nodes: "10%"</code>), ויכולים לחסום disruption לפי לוח זמנים ב-cron. ל-Pod בודד, למשל batch job ארוך, יש את ה-annotation <code>karpenter.sh/do-not-disrupt: "true"</code>. חשוב להכיר את הגבול של שניהם: הם עוצרים consolidation ו-drift, אבל לא expiration ולא spot interruption.</p>
<blockquote>⚠️ טיפ לפרודקשן: consolidation מפנה Pods כל הזמן. אם ל-Deployments שלך יש replica אחד, אין PDB או שה-startup איטי, תראה השבתות קצרות ואקראיות ותאשים את Karpenter. תן לכל שירות לפחות 2 replicas, PDB ו-readiness probes טובים לפני שאתה מפעיל <code>WhenEmptyOrUnderutilized</code>.</blockquote>
<p>כל זה היה ב-AWS. ומה מקבלים כשמישהו אחר מריץ בשבילך את ה-autoscaler?</p>`
      }
    },
    {
      h: { en: "The managed versions: AKS NAP, EKS Auto Mode, GKE NAP and Autopilot", he: "הגרסאות המנוהלות: AKS NAP, EKS Auto Mode, GKE NAP ו-Autopilot" },
      body: {
        en: `<p>Each cloud now has a "just give me nodes" option. They sound alike, but they differ in how much is left for you to manage:</p>
<ul>
<li><strong>AKS Node Auto Provisioning (NAP)</strong> is managed Karpenter on AKS, based on the open-source <code>karpenter-provider-azure</code>. You write the same <code>NodePool</code>, plus an <code>AKSNodeClass</code> (image family, OS disk size). Microsoft recommends running it with Azure CNI Overlay and Cilium. Kubenet and Calico network policy aren't supported.</li>
<li><strong>EKS Auto Mode</strong> (since late 2024) goes further. AWS runs Karpenter, the VPC CNI, EBS CSI and the load balancer controller for you. You still write NodePools, but the nodes are Bottlerocket instances managed by AWS, with a maximum lifetime of about 21 days.</li>
<li><strong>GKE Node Auto-Provisioning</strong> extends GKE's own cluster autoscaler. It <em>creates whole new node pools</em> sized for the Pending Pods, within CPU and memory limits for the whole cluster. <strong>ComputeClasses</strong> let you express priorities, for example spot first and then on-demand N2.</li>
<li><strong>GKE Autopilot</strong> leaves you no nodes to manage. Google provisions them, and you pay per Pod <em>requests</em>. In return you have less control: no privileged DaemonSets, and restricted access to nodes.</li>
</ul>
<p>Here they are side by side. The second column explains most of the others, because the smaller the unit, the faster and the more precise the result:</p>
<table>
<tr><th>Tool</th><th>Unit it scales</th><th>Instance choice</th><th>Typical time to node</th><th>Consolidation</th></tr>
<tr><td>Cluster Autoscaler</td><td>Node group (ASG/VMSS/MIG)</td><td>Fixed per group</td><td>3-5 min</td><td>Basic scale-down only</td></tr>
<tr><td>Karpenter (AWS)</td><td>Individual NodeClaim</td><td>Any type matching requirements</td><td>~1 min</td><td>Yes, delete + replace</td></tr>
<tr><td>AKS NAP</td><td>NodeClaim (Karpenter)</td><td>Any Azure VM SKU allowed</td><td>~1-2 min</td><td>Yes</td></tr>
<tr><td>EKS Auto Mode</td><td>NodeClaim (managed Karpenter)</td><td>AWS-managed</td><td>~1 min</td><td>Yes</td></tr>
<tr><td>GKE NAP</td><td>Whole node pools</td><td>Machine family chosen per need</td><td>2-4 min</td><td>Via CA scale-down / optimize-utilization</td></tr>
<tr><td>GKE Autopilot</td><td>Pods (nodes hidden)</td><td>Google decides</td><td>~1-3 min</td><td>Google's problem</td></tr>
</table>
<p>Whichever you pick, one day Pods will wait and no node will come.</p>`,
        he: `<p>היום לכל ענן יש אופציה של "פשוט תביא לי nodes". הן נשמעות דומות, אבל נבדלות בכמה נשאר לך לנהל:</p>
<ul>
<li><strong>AKS Node Auto Provisioning (NAP)</strong> הוא Karpenter מנוהל על AKS, שמבוסס על <code>karpenter-provider-azure</code> בקוד פתוח. כותבים את אותו <code>NodePool</code> ועוד <code>AKSNodeClass</code> (image family, גודל OS disk). Microsoft ממליצה להריץ אותו עם Azure CNI Overlay ו-Cilium. אין תמיכה ב-Kubenet וב-network policy של Calico.</li>
<li><strong>EKS Auto Mode</strong> (מסוף 2024) הולך רחוק יותר. AWS מריצה בשבילך את Karpenter, את ה-VPC CNI, את ה-EBS CSI ואת ה-load balancer controller. עדיין כותבים NodePools, אבל ה-nodes הם Bottlerocket בניהול AWS, עם אורך חיים מקסימלי של בערך 21 יום.</li>
<li><strong>GKE Node Auto-Provisioning</strong> מרחיב את ה-cluster autoscaler של GKE. הוא <em>יוצר node pools שלמים חדשים</em> בגודל שמתאים ל-Pods ב-Pending, בתוך limits של CPU ו-memory ברמת ה-cluster. בעזרת <strong>ComputeClasses</strong> מגדירים סדר עדיפויות, למשל קודם spot ואחר כך on-demand מסוג N2.</li>
<li><strong>GKE Autopilot</strong> לא משאיר לך nodes לנהל. Google מרימה אותם, ואתה משלם לפי ה-<em>requests</em> של ה-Pods. בתמורה יש לך פחות שליטה: אין DaemonSets עם privileged, והגישה ל-nodes מוגבלת.</li>
</ul>
<p>הנה כולם זה לצד זה. העמודה השנייה מסבירה את רוב האחרות, כי ככל שהיחידה קטנה יותר, התוצאה מהירה ומדויקת יותר:</p>
<table>
<tr><th>כלי</th><th>יחידת ה-scale</th><th>בחירת instance</th><th>זמן טיפוסי ל-node</th><th>Consolidation</th></tr>
<tr><td>Cluster Autoscaler</td><td>Node group (ASG/VMSS/MIG)</td><td>קבוע לכל קבוצה</td><td>3-5 דק'</td><td>רק scale-down בסיסי</td></tr>
<tr><td>Karpenter (AWS)</td><td>NodeClaim בודד</td><td>כל type שעונה על ה-requirements</td><td>~1 דק'</td><td>כן, מחיקה + החלפה</td></tr>
<tr><td>AKS NAP</td><td>NodeClaim (Karpenter)</td><td>כל VM SKU מותר ב-Azure</td><td>~1-2 דק'</td><td>כן</td></tr>
<tr><td>EKS Auto Mode</td><td>NodeClaim (Karpenter מנוהל)</td><td>מנוהל ע"י AWS</td><td>~1 דק'</td><td>כן</td></tr>
<tr><td>GKE NAP</td><td>Node pools שלמים</td><td>machine family לפי הצורך</td><td>2-4 דק'</td><td>דרך scale-down של CA / optimize-utilization</td></tr>
<tr><td>GKE Autopilot</td><td>Pods (ה-nodes מוסתרים)</td><td>Google מחליטה</td><td>~1-3 דק'</td><td>הבעיה של Google</td></tr>
</table>
<p>לא משנה במה תבחר, יום אחד Pods יחכו ושום node לא יגיע.</p>`
      }
    },
    {
      h: { en: "Pods are Pending and no node appears: where to look", he: "ה-Pods ב-Pending ושום node לא עולה: איפה מחפשים" },
      body: {
        en: `<p>Work from the outside in. Each step tells you whether the problem is in the Pod, in the NodePool or in the cloud, so keep this order:</p>
<ol>
<li><strong>Why is the Pod unschedulable?</strong> Run <code>kubectl describe pod</code> and read the Events. <code>0/12 nodes are available: 12 Insufficient cpu</code> is normal, because that's the trigger. Look for Karpenter's own event: <code>FailedScheduling ... incompatible with nodepool "general"</code>.</li>
<li><strong>Can the request be satisfied at all?</strong> A Pod that requests <code>cpu: 96</code> never fits a NodePool that allows only types up to <code>xlarge</code>. The same goes for a <code>nodeSelector</code> on a label that no NodePool produces, or a missing toleration for the <code>taints</code> of a NodePool.</li>
<li><strong>Did Karpenter try?</strong> Run <code>kubectl get nodeclaims</code>. A NodeClaim stuck with <code>Launched=False</code> means the cloud call failed. <code>Registered=False</code> means the instance booted but its kubelet never joined: bad user data, a wrong security group, or a node IAM role that's missing from <code>aws-auth</code>/access entries.</li>
<li><strong>What do the logs say?</strong> Read <code>kubectl logs -n kube-system -l app.kubernetes.io/name=karpenter</code> and look for one of these: <code>InsufficientInstanceCapacity</code> (ICE: AWS has no capacity of that type in that AZ), <code>VcpuLimitExceeded</code> (your account's EC2 vCPU quota), <code>UnauthorizedOperation</code> (the controller's IAM), or <code>exceeds limits</code> (you reached the NodePool's <code>limits</code>).</li>
<li><strong>Is a volume holding it?</strong> A PVC bound to an EBS volume in <code>us-east-1a</code> pins the Pod to that AZ. If the NodePool's subnets don't include it, nothing can be launched.</li>
</ol>
<blockquote>💡 Real world: the #1 fix for ICE is <em>flexibility</em>. Allow 3 categories × 3 generations × 2 architectures × all AZs, and Karpenter has 50+ instance types to fall back on. A NodePool pinned to a single <code>m5.2xlarge</code> is just a slower Cluster Autoscaler.</blockquote>
<p>This is also the end of the ticket from the beginning. The old model asked you to guess the machines in advance. The new one asks you to describe what's <em>allowed</em>, and lets the waiting Pods decide.</p>
<p>What to remember: CA grows groups that you defined, while Karpenter buys what the Pods request. It also keeps removing nodes, so replicas, PDBs and readiness probes are part of the installation. And everything depends on honest requests, which is where <a href="#/lesson/k8s-cost">Kubernetes cost</a> continues. To review how a Pod picks its node, see <a href="#/lesson/k8s-scheduling">scheduling</a>.</p>`,
        he: `<p>עובדים מבחוץ פנימה. כל שלב אומר לך אם הבעיה היא ב-Pod, ב-NodePool או בענן, אז שמור על הסדר:</p>
<ol>
<li><strong>למה ה-Pod לא נכנס?</strong> הרץ <code>kubectl describe pod</code> וקרא את ה-Events. ההודעה <code>0/12 nodes are available: 12 Insufficient cpu</code> נורמלית, כי היא הטריגר. חפש את ה-event של Karpenter עצמו: <code>FailedScheduling ... incompatible with nodepool "general"</code>.</li>
<li><strong>האם בכלל אפשר לספק את הבקשה?</strong> Pod שמבקש <code>cpu: 96</code> לעולם לא ייכנס ל-NodePool שמרשה רק types עד <code>xlarge</code>. אותו דבר לגבי <code>nodeSelector</code> על label שאף NodePool לא מייצר, או toleration שחסר מול ה-<code>taints</code> של NodePool.</li>
<li><strong>האם Karpenter ניסה?</strong> הרץ <code>kubectl get nodeclaims</code>. אם NodeClaim תקוע עם <code>Launched=False</code>, הקריאה לענן נכשלה. אם הוא עם <code>Registered=False</code>, ה-instance עלה אבל ה-kubelet שלו לא הצטרף: user data שבור, security group לא נכון, או IAM role של ה-node שחסר ב-<code>aws-auth</code> או ב-access entries.</li>
<li><strong>מה אומרים הלוגים?</strong> קרא אותם עם <code>kubectl logs -n kube-system -l app.kubernetes.io/name=karpenter</code> וחפש אחת מאלה: <code>InsufficientInstanceCapacity</code> (ICE: ל-AWS אין capacity מה-type הזה ב-AZ הזה), <code>VcpuLimitExceeded</code> (ה-quota של vCPU בחשבון), <code>UnauthorizedOperation</code> (ה-IAM של ה-controller), או <code>exceeds limits</code> (הגעת ל-<code>limits</code> של ה-NodePool).</li>
<li><strong>האם volume מחזיק אותו?</strong> PVC שקשור ל-EBS volume ב-<code>us-east-1a</code> נועל את ה-Pod ל-AZ הזה. אם ה-subnets של ה-NodePool לא כוללים אותו, אי אפשר להרים כלום.</li>
</ol>
<blockquote>💡 מהשטח: התיקון מספר 1 ל-ICE הוא <em>גמישות</em>. הרשה 3 קטגוריות × 3 דורות × 2 ארכיטקטורות × כל ה-AZs, ול-Karpenter יהיו יותר מ-50 instance types ליפול אליהם. NodePool שנעול על <code>m5.2xlarge</code> אחד הוא סתם Cluster Autoscaler איטי יותר.</blockquote>
<p>הטיפ הזה גם סוגר את המעגל עם הטיקט מההתחלה. המודל הישן ביקש ממך לנחש מראש את המכונות. החדש מבקש ממך לתאר מה <em>מותר</em>, ונותן ל-Pods שמחכים להחליט.</p>
<p>מה לזכור: CA מגדיל קבוצות שאתה הגדרת, ו-Karpenter קונה את מה שה-Pods מבקשים. הוא גם מוריד nodes כל הזמן, ולכן replicas, PDBs ו-readiness probes הם חלק מההתקנה. והכול תלוי ב-requests כנים, ומשם ממשיך השיעור על <a href="#/lesson/k8s-cost">עלויות ב-Kubernetes</a>. כדי לחזור על הדרך שבה Pod בוחר node, קרא את השיעור על <a href="#/lesson/k8s-scheduling">scheduling</a>.</p>`
      }
    }
  ],
  diagram: `Pending Pod (cpu: 3, mem: 6Gi, arch any, spot ok)
        |
        v
 +-------------+  batch ~10s   +----------------------------+
 | kube-sched  |-------------->| Karpenter controller       |
 | Unschedul.  |               |  match NodePool reqs       |
 +-------------+               |  pick cheapest fit types   |
                               +-------------+--------------+
                                             | CreateFleet (spot/OD)
                                             v
                               +----------------------------+
                               | NodeClaim -> EC2 instance  |  ~45-60s
                               | Launched -> Registered ->  |
                               | Initialized -> Ready       |
                               +-------------+--------------+
                                             v
                               Pod bound & Running
 later:  [node A 30%] [node B 25%] --consolidate--> [node C (cheaper) 70%]

 Cluster Autoscaler for comparison:
 Pending -> CA sim -> ASG desired+1 -> EC2 -> join   (3-5 min, fixed type)`,
  handsOn: [
    { cmd: "kubectl get nodepools,ec2nodeclasses", what: { en: "List Karpenter NodePools and AWS node classes, with readiness and current resource usage vs limits.", he: "רשימת ה-NodePools של Karpenter וה-node classes של AWS, עם readiness ושימוש נוכחי מול ה-limits." } },
    { cmd: "kubectl get nodeclaims -o wide", what: { en: "See every node Karpenter launched or is launching: instance type, capacity type, zone, and whether it registered.", he: "לראות כל node ש-Karpenter הרים או מרים עכשיו: instance type, capacity type, zone והאם הוא נרשם." } },
    { cmd: "kubectl describe nodeclaim $(kubectl get nodeclaims -o name | head -1 | cut -d/ -f2)", what: { en: "Read the conditions (Launched/Registered/Initialized) and events of a NodeClaim to find where provisioning stopped.", he: "לקרוא את ה-conditions (Launched/Registered/Initialized) וה-events של NodeClaim כדי למצוא איפה ה-provisioning נעצר." } },
    { cmd: "kubectl logs -n kube-system -l app.kubernetes.io/name=karpenter -c controller --tail=200 | grep -Ei 'error|insufficient|limit|incompatible'", what: { en: "Grep Karpenter logs for capacity errors (ICE), quota/limit problems and incompatible NodePool requirements.", he: "לחפש בלוגים של Karpenter שגיאות capacity (ICE), בעיות quota/limits ו-requirements שלא מתאימים ל-NodePool." } },
    { cmd: "kubectl get nodes -L karpenter.sh/nodepool,node.kubernetes.io/instance-type,karpenter.sh/capacity-type,topology.kubernetes.io/zone", what: { en: "Show nodes with their NodePool, instance type, spot/on-demand and AZ as columns.", he: "להציג nodes עם ה-NodePool, ה-instance type, spot/on-demand וה-AZ כעמודות." } },
    { cmd: "kubectl get events -A --field-selector reason=FailedScheduling --sort-by=.lastTimestamp | tail -20", what: { en: "Find the latest scheduling failures cluster-wide, including Karpenter's 'incompatible with nodepool' messages.", he: "למצוא את כשלי ה-scheduling האחרונים בכל ה-cluster, כולל ההודעות 'incompatible with nodepool' של Karpenter." } },
    { cmd: "kubectl annotate pod my-batch-job-abc12 karpenter.sh/do-not-disrupt=true", what: { en: "Protect a long-running Pod from voluntary disruption (consolidation, drift) by Karpenter. It doesn't stop expiry or a spot interruption.", he: "להגן על Pod שרץ הרבה זמן מ-disruption יזום של Karpenter (consolidation, drift). זה לא עוצר expiry או spot interruption." } },
    { cmd: "aws service-quotas get-service-quota --service-code ec2 --quota-code L-1216C47A", what: { en: "Check your EC2 vCPU quota for on-demand standard instances — a common silent cause of nodes never appearing.", he: "לבדוק את ה-quota של vCPU ל-on-demand standard instances ב-EC2 – סיבה נפוצה ושקטה לזה ש-nodes לא עולים." } }
  ],
  mnemonic: {
    en: "\"CA rents from a fleet, Karpenter buys to fit\". And the disruption trio is C-E-D: Consolidate (save money), Expire (stay fresh), Drift (stay in spec) — all of them respect PDBs, and Budgets hold back C and D, but not E.",
    he: "\"CA שוכר מצי קבוע, Karpenter קונה לפי מידה\". ושלישיית ה-disruption היא C-E-D: Consolidate (לחסוך), Expire (להישאר טרי), Drift (להישאר תואם ל-spec) – כולם מכבדים PDBs, ו-Budgets מרסנים את C ואת D, אבל לא את E."
  },
  pitfalls: [
    { en: "Running Karpenter's own controller on nodes Karpenter manages. If it consolidates its own node away, nothing provisions. Run it on a small managed node group or Fargate.", he: "להריץ את ה-controller של Karpenter על nodes ש-Karpenter עצמו מנהל. אם הוא עושה consolidation ל-node שלו – אף אחד לא מרים nodes. מריצים אותו על managed node group קטן או על Fargate." },
    { en: "Using amiSelectorTerms alias @latest in production. Every new AMI release silently drifts and replaces your entire fleet; pin a version (e.g. al2023@v20251020) and promote it through environments.", he: "להשתמש ב-alias של @latest ב-amiSelectorTerms בפרודקשן. כל AMI חדש שיוצא גורם ל-drift ומחליף בשקט את כל הצי. נועלים גרסה (למשל al2023@v20251020) ומקדמים אותה בין סביבות." },
    { en: "Pods with no requests. Karpenter sizes nodes from requests; a Pod requesting nothing gets packed onto a tiny node and then gets OOM-killed or throttled under real load.", he: "Pods בלי requests. Karpenter קובע גודל nodes לפי requests. Pod שלא מבקש כלום נדחס ל-node קטנטן ואז חוטף OOM או throttling תחת עומס אמיתי." },
    { en: "Running Cluster Autoscaler and Karpenter on the same node groups. They fight: CA scales an ASG while Karpenter consolidates it. Migrate group by group and remove CA's ownership tags.", he: "להריץ Cluster Autoscaler ו-Karpenter על אותם node groups. הם נלחמים: CA מגדיל ASG בזמן ש-Karpenter עושה לו consolidation. מעבירים קבוצה-קבוצה ומורידים את ה-tags של CA." }
  ],
  interview: [
    {
      q: { en: "Why is Karpenter faster and cheaper than Cluster Autoscaler?", he: "למה Karpenter מהיר וזול יותר מ-Cluster Autoscaler?" },
      a: { en: "CA only changes the desired count of pre-defined node groups, so it's limited to their instance types and pays the ASG round-trip (3-5 min). Karpenter reads the Pending Pods' requests and constraints and calls EC2 CreateFleet directly for the cheapest matching type across many families, spot or on-demand, so a node is ready in about a minute and right-sized. It then actively consolidates: deleting or replacing underutilized nodes with cheaper ones, which CA's simple scale-down can't do.", he: "CA רק משנה את ה-desired count של node groups שהוגדרו מראש, ולכן הוא מוגבל ל-instance types שלהם ומשלם את הסיבוב דרך ה-ASG (3-5 דקות). Karpenter קורא את ה-requests וה-constraints של ה-Pods ב-Pending וקורא ל-EC2 CreateFleet ישירות עבור ה-type הכי זול שמתאים, מתוך הרבה families, spot או on-demand – אז node מוכן תוך דקה ובגודל הנכון. אחר כך הוא עושה consolidation אקטיבי: מוחק או מחליף nodes לא מנוצלים ב-nodes זולים יותר, משהו שה-scale-down הפשוט של CA לא יודע לעשות." }
    },
    {
      q: { en: "Pods have been Pending for 10 minutes on a Karpenter cluster. Walk me through your debugging.", he: "Pods ב-Pending כבר 10 דקות ב-cluster עם Karpenter. תעביר אותי בתהליך הדיבאג." },
      a: { en: "1) describe the Pod: are requests/selectors/tolerations satisfiable by any NodePool? 2) kubectl get nodeclaims: none created means Karpenter rejected the Pod (incompatible requirements, NodePool limits reached); one stuck Launched=False means a cloud error; Registered=False means the node can't join. 3) Karpenter logs for ICE, vCPU quota, IAM errors. 4) Check zonal PVCs and subnet/AZ coverage. Fixes: widen instance requirements, raise limits or quotas, fix node IAM/access entries.", he: "1) describe ל-Pod: האם יש NodePool שיכול לספק את ה-requests/selectors/tolerations? 2) kubectl get nodeclaims: אם לא נוצר כלום, Karpenter דחה את ה-Pod (requirements לא תואמים, הגענו ל-limits של ה-NodePool). אם יש אחד תקוע ב-Launched=False – שגיאה מהענן. Registered=False – ה-node לא מצליח להצטרף. 3) לוגים של Karpenter: ICE, quota של vCPU, שגיאות IAM. 4) לבדוק PVCs שנעולים ל-zone וכיסוי subnets/AZ. תיקונים: להרחיב requirements, להעלות limits או quotas, לתקן IAM/access entries של ה-node." }
    },
    {
      q: { en: "How do you stop Karpenter consolidation from causing outages?", he: "איך מונעים מ-consolidation של Karpenter לגרום להשבתות?" },
      a: { en: "Every service gets ≥2 replicas spread across nodes/zones, a PodDisruptionBudget, proper readiness probes and graceful shutdown (preStop + terminationGracePeriodSeconds). On the NodePool, use disruption budgets (e.g. 10% of nodes, 0 during business hours) and consolidateAfter to avoid churn; annotate critical batch Pods with karpenter.sh/do-not-disrupt.", he: "לכל שירות לפחות 2 replicas מפוזרים על nodes/zones, PodDisruptionBudget, readiness probes תקינים ו-graceful shutdown (preStop + terminationGracePeriodSeconds). ב-NodePool משתמשים ב-disruption budgets (למשל 10% מה-nodes, ו-0 בשעות העבודה) וב-consolidateAfter כדי למנוע churn. Pods קריטיים של batch מסמנים עם karpenter.sh/do-not-disrupt." }
    }
  ],
  quiz: [
    {
      q: { en: "Which object tells Karpenter which AMI, subnets and security groups to use on AWS?", he: "איזה אובייקט אומר ל-Karpenter באיזה AMI, subnets ו-security groups להשתמש ב-AWS?" },
      options: [
        { en: "NodePool", he: "NodePool" },
        { en: "EC2NodeClass", he: "EC2NodeClass" },
        { en: "NodeClaim", he: "NodeClaim" },
        { en: "The Auto Scaling Group launch template", he: "ה-launch template של ה-Auto Scaling Group" }
      ],
      answer: 1,
      explain: { en: "NodePool = what is allowed (types, capacity, limits, disruption). EC2NodeClass = how to launch on AWS (AMI, subnets, SGs, role). NodeClaim is a single launched node. Karpenter doesn't use ASGs.", he: "NodePool = מה מותר (types, capacity, limits, disruption). EC2NodeClass = איך מרימים ב-AWS (AMI, subnets, SGs, role). NodeClaim הוא node בודד שהורם. Karpenter לא משתמש ב-ASGs." }
    },
    {
      q: { en: "A NodeClaim shows Launched=True but Registered=False for 10 minutes. Most likely cause?", he: "NodeClaim מראה Launched=True אבל Registered=False כבר 10 דקות. מה הסיבה הסבירה?" },
      options: [
        { en: "AWS has no spot capacity (ICE)", he: "אין ל-AWS capacity של spot (ICE)" },
        { en: "The NodePool CPU limit was reached", he: "הגענו ל-limit של CPU ב-NodePool" },
        { en: "The instance booted but kubelet can't join: node IAM role/access entry, security group or user data problem", he: "ה-instance עלה אבל ה-kubelet לא מצליח להצטרף: בעיה ב-IAM role/access entry של ה-node, ב-security group או ב-user data" },
        { en: "The Pod has too many replicas", he: "ל-Pod יש יותר מדי replicas" }
      ],
      answer: 2,
      explain: { en: "Launched means EC2 created the instance, so ICE and NodePool limits are ruled out (they'd fail before launch). Registration fails when the node can't authenticate or reach the API server.", he: "Launched אומר ש-EC2 יצר את ה-instance, אז ICE ו-limits של NodePool לא רלוונטיים (הם נכשלים לפני launch). Registration נכשל כשה-node לא מצליח לעשות authentication או להגיע ל-API server." }
    },
    {
      q: { en: "What does consolidationPolicy: WhenEmptyOrUnderutilized add over WhenEmpty?", he: "מה WhenEmptyOrUnderutilized מוסיף על WhenEmpty ב-consolidationPolicy?" },
      options: [
        { en: "It also deletes or replaces nodes whose Pods could fit elsewhere or on a cheaper node", he: "הוא גם מוחק או מחליף nodes שה-Pods שלהם יכולים להיכנס במקום אחר או ב-node זול יותר" },
        { en: "It deletes nodes faster, ignoring PDBs", he: "הוא מוחק nodes מהר יותר ומתעלם מ-PDBs" },
        { en: "It only works with on-demand instances", he: "הוא עובד רק עם on-demand instances" },
        { en: "It scales Deployments down when nodes are underutilized", he: "הוא מוריד replicas ב-Deployments כשה-nodes לא מנוצלים" }
      ],
      answer: 0,
      explain: { en: "Underutilized consolidation is real bin-packing: delete a node if its Pods fit elsewhere, or replace N nodes with a cheaper one. It always respects PDBs and never touches replica counts — that's HPA's job.", he: "Consolidation של underutilized זה bin-packing אמיתי: למחוק node אם ה-Pods שלו נכנסים במקום אחר, או להחליף N nodes ב-node זול יותר. הוא תמיד מכבד PDBs ולא נוגע במספר ה-replicas – זה התפקיד של HPA." }
    },
    {
      q: { en: "Which option bills you per Pod resource requests instead of per node?", he: "איזו אופציה מחייבת לפי ה-requests של ה-Pods ולא לפי node?" },
      options: [
        { en: "GKE Node Auto-Provisioning", he: "GKE Node Auto-Provisioning" },
        { en: "AKS NAP", he: "AKS NAP" },
        { en: "Karpenter with spot", he: "Karpenter עם spot" },
        { en: "GKE Autopilot", he: "GKE Autopilot" }
      ],
      answer: 3,
      explain: { en: "Autopilot hides nodes and charges for requested vCPU/memory per Pod. NAP, AKS NAP and Karpenter all create real VMs you pay for whether full or not.", he: "Autopilot מסתיר את ה-nodes ומחייב לפי vCPU/memory שה-Pods ביקשו. NAP, AKS NAP ו-Karpenter יוצרים VMs אמיתיים שמשלמים עליהם בין אם הם מלאים ובין אם לא." }
    }
  ],
  playground: "scheduler",
  related: ["k8s-scheduling", "k8s-autoscaling", "cloud-finops", "k8s-cost"]
});

// ---------------------------------------------------------------------------
// 21. KEDA: event-driven autoscaling
// ---------------------------------------------------------------------------
window.INFRA.lessons.push({
  id: "k8s-keda",
  track: "kubernetes",
  order: 21,
  icon: "⚡",
  level: 3,
  minutes: 17,
  title: { en: "KEDA: Event-Driven Autoscaling & Scale to Zero", he: "KEDA: Autoscaling מבוסס events ו-Scale to Zero" },
  tldr: {
    en: "KEDA turns 'how much work is waiting' (Kafka lag, SQS depth, a Prometheus query, a cron window) into replicas: it scales 0→1 itself and feeds an HPA it creates for 1→N.",
    he: "KEDA הופך את 'כמה עבודה מחכה' (Kafka lag, עומק SQS, query של Prometheus, חלון cron) למספר replicas: את 0←1 הוא עושה בעצמו, ול-1←N הוא מזין HPA שהוא יוצר."
  },
  intro: {
    en: `<p>Orders are arriving late. You open the dashboards and everything looks calm: the consumer Pods use 15% CPU, nothing restarts, and the HPA sees no reason to act. Then somebody opens the Kafka graph. Two million messages are waiting, and the line keeps going up.</p>
<p>The autoscaler isn't broken. It's watching the wrong thing. In this lesson we'll scale by the amount of work that's waiting, using KEDA. We'll also let workers go down to zero at night, give KEDA access to a queue without leaking a password, and learn to read its status when it refuses to scale.</p>`,
    he: `<p>הזמנות מגיעות באיחור. אתה פותח את ה-dashboards והכול נראה רגוע: ה-Pods של ה-consumer על 15% CPU, שום דבר לא עושה restart, וה-HPA לא רואה סיבה לפעול. ואז מישהו פותח את הגרף של Kafka. שני מיליון הודעות מחכות, והקו ממשיך לעלות.</p>
<p>ה-autoscaler לא שבור. הוא מסתכל על הדבר הלא נכון. בשיעור הזה נעשה scale לפי כמות העבודה שמחכה, בעזרת KEDA. ניתן ל-workers לרדת לאפס בלילה, ניתן ל-KEDA גישה לתור בלי להדליף סיסמה, ונלמד לקרוא את הסטטוס שלו כשהוא מסרב לעשות scale.</p>`
  },
  analogy: {
    en: "CPU-based HPA is a bakery that hires more bakers only once the current bakers are sweating. KEDA is a bakery manager who looks at the line outside the door: 40 people waiting and each baker serves 10? Call in 4 bakers — before anyone sweats. Line empty at 3 a.m.? Send everyone home and lock the door; the first customer who knocks wakes one baker up.",
    he: "HPA לפי CPU זה מאפייה שמגייסת עוד אופים רק כשהאופים הנוכחיים כבר מזיעים. KEDA זה מנהל מאפייה שמסתכל על התור בחוץ: 40 אנשים מחכים וכל אופה משרת 10? מזמינים 4 אופים – לפני שמישהו מזיע. התור ריק ב-3 בלילה? שולחים את כולם הביתה ונועלים. הלקוח הראשון שדופק בדלת מעיר אופה אחד."
  },
  sections: [
    {
      h: { en: "Why CPU tells you nothing about a queue", he: "למה CPU לא אומר כלום על תור" },
      body: {
        en: `<p>A queue consumer spends most of its time waiting for I/O: a write to the DB, an HTTP call. It can sit at 15% CPU while 2 million messages pile up in Kafka, so an HPA on CPU will never scale it. The real signal is the <strong>backlog</strong>: consumer lag, queue length, pending jobs or requests per second.</p>
<p><strong>KEDA</strong> (Kubernetes Event-Driven Autoscaling, a CNCF graduated project) reads those signals from the source itself. It has 70+ <em>scalers</em>, one for each kind of source. When you install it, you get three components:</p>
<ul>
<li><strong>keda-operator</strong> watches <code>ScaledObject</code>/<code>ScaledJob</code> resources, polls the scalers, handles the 0↔1 transition, and creates and updates an HPA.</li>
<li><strong>keda-operator-metrics-apiserver</strong> registers as the cluster's <code>external.metrics.k8s.io</code> provider, so the HPA can ask "what is the Kafka lag for this ScaledObject?".</li>
<li><strong>admission webhooks</strong> reject invalid configurations, such as two ScaledObjects on the same Deployment, or a ScaledObject on a workload that already has an HPA.</li>
</ul>
<p>Notice the HPA in that list. <strong>KEDA doesn't replace the HPA, it drives it.</strong> Below 1 replica KEDA acts by itself. From 1 to N the standard HPA controller does the math, with metrics that KEDA serves.</p>
<blockquote>💡 Real world: the classic wins are Kafka/SQS workers that go to 0 overnight, nightly batch pipelines driven by cron and queue length, and GPU inference workers that are too expensive to keep idle.</blockquote>
<p>So how do we tell KEDA about our orders topic?</p>`,
        he: `<p>Consumer של תור מבלה את רוב הזמן בהמתנה ל-I/O: כתיבה ל-DB, קריאת HTTP. הוא יכול לשבת על 15% CPU בזמן ש-2 מיליון הודעות נערמות ב-Kafka, ולכן HPA לפי CPU לא יעשה לו scale אף פעם. האות האמיתי הוא ה-<strong>backlog</strong>: consumer lag, אורך התור, jobs שמחכים או requests לשנייה.</p>
<p><strong>KEDA</strong> (Kubernetes Event-Driven Autoscaling, פרויקט CNCF graduated) קורא את האותות האלה מהמקור עצמו. יש לו יותר מ-70 <em>scalers</em>, אחד לכל סוג של מקור. כשמתקינים אותו מקבלים שלושה רכיבים:</p>
<ul>
<li><strong>keda-operator</strong> עוקב אחרי משאבי <code>ScaledObject</code>/<code>ScaledJob</code>, עושה polling ל-scalers, מטפל במעבר 0↔1, ויוצר ומעדכן HPA.</li>
<li><strong>keda-operator-metrics-apiserver</strong> נרשם כ-provider של <code>external.metrics.k8s.io</code> ב-cluster, כך שה-HPA יכול לשאול "מה ה-Kafka lag של ה-ScaledObject הזה?".</li>
<li><strong>admission webhooks</strong> דוחים קונפיגורציות לא תקינות, למשל שני ScaledObjects על אותו Deployment, או ScaledObject על workload שכבר יש לו HPA.</li>
</ul>
<p>שים לב ל-HPA שמופיע ברשימה. <strong>KEDA לא מחליף את ה-HPA, הוא מפעיל אותו.</strong> מתחת ל-replica אחד KEDA פועל בעצמו. מ-1 עד N ה-HPA controller הרגיל עושה את החישוב, עם metrics ש-KEDA מגיש.</p>
<blockquote>💡 מהשטח: הניצחונות הקלאסיים הם workers של Kafka/SQS שיורדים ל-0 בלילה, pipelines של batch לילי שמונעים על ידי cron ואורך תור, ו-workers של GPU inference שיקר מדי להשאיר בלי עבודה.</blockquote>
<p>אז איך מספרים ל-KEDA על ה-topic של ההזמנות שלנו?</p>`
      }
    },
    {
      h: { en: "Scaling by lag: a ScaledObject, line by line", he: "Scale לפי lag: ScaledObject שורה אחרי שורה" },
      body: {
        en: `<p>With one object, a <strong>ScaledObject</strong>. The top half says which Deployment to scale and between which limits. The <code>triggers</code> part says where to look. As you read, compare the two thresholds near the end:</p>
<pre>apiVersion: keda.sh/v1alpha1
kind: ScaledObject
metadata: { name: orders-consumer, namespace: orders }
spec:
  scaleTargetRef: { name: orders-consumer }   # a Deployment (or StatefulSet / any /scale)
  pollingInterval: 15        # seconds between scaler checks (default 30)
  cooldownPeriod: 300        # wait before going 1 -&gt; 0 (default 300)
  minReplicaCount: 0         # default 0 = scale to zero allowed
  maxReplicaCount: 24        # = partition count, extra consumers would idle
  fallback: { failureThreshold: 3, replicas: 6 }   # if Kafka is unreachable
  advanced:
    horizontalPodAutoscalerConfig:
      behavior:
        scaleDown: { stabilizationWindowSeconds: 120 }
  triggers:
    - type: kafka
      metadata:
        bootstrapServers: kafka-0.kafka:9092,kafka-1.kafka:9092
        consumerGroup: orders-svc
        topic: orders
        lagThreshold: "100"           # target lag per replica
        activationLagThreshold: "10"  # 0 -&gt; 1 only when lag &gt; 10
      authenticationRef: { name: kafka-auth }</pre>
<p>The math is simple: desired replicas ≈ <code>ceil(totalLag / lagThreshold)</code>. With 2,400 messages of lag you get 24 Pods. That's also the maximum here, because the topic has 24 partitions and an extra consumer would have nothing to read.</p>
<p>The two thresholds answer different questions. The <strong>activation</strong> threshold asks "is there any work at all?". It decides 0↔1, and KEDA owns it. The <strong>target</strong> asks "how much work should one replica carry?", and the HPA uses it for 1↔N.</p>
<p>Other sources look almost the same. Only the trigger's metadata changes:</p>
<pre>- type: aws-sqs-queue
  metadata: { queueURL: https://sqs.eu-west-1.amazonaws.com/123456789012/jobs, queueLength: "20", awsRegion: eu-west-1 }
- type: rabbitmq
  metadata: { queueName: emails, mode: QueueLength, value: "50", hostFromEnv: RABBIT_URL }
- type: prometheus
  metadata: { serverAddress: http://prometheus.monitoring:9090, query: sum(rate(http_requests_total{app="api"}[2m])), threshold: "200" }
- type: cron
  metadata: { timezone: Asia/Jerusalem, start: 0 8 * * 0-4, end: 0 20 * * 0-4, desiredReplicas: "10" }</pre>
<p>You can also combine triggers in one ScaledObject, and then KEDA takes the <strong>max</strong> of all of them. So "at least 10 during work hours, and more if the queue grows" is just cron and SQS together.</p>
<p>Our object also said <code>minReplicaCount: 0</code>. What does zero really cost?</p>`,
        he: `<p>בעזרת אובייקט אחד, <strong>ScaledObject</strong>. החצי העליון אומר לאיזה Deployment לעשות scale ובין אילו גבולות. החלק של <code>triggers</code> אומר איפה להסתכל. בזמן הקריאה השווה בין שני ה-thresholds שלקראת הסוף:</p>
<pre>apiVersion: keda.sh/v1alpha1
kind: ScaledObject
metadata: { name: orders-consumer, namespace: orders }
spec:
  scaleTargetRef: { name: orders-consumer }   # a Deployment (or StatefulSet / any /scale)
  pollingInterval: 15        # seconds between scaler checks (default 30)
  cooldownPeriod: 300        # wait before going 1 -&gt; 0 (default 300)
  minReplicaCount: 0         # default 0 = scale to zero allowed
  maxReplicaCount: 24        # = partition count, extra consumers would idle
  fallback: { failureThreshold: 3, replicas: 6 }   # if Kafka is unreachable
  advanced:
    horizontalPodAutoscalerConfig:
      behavior:
        scaleDown: { stabilizationWindowSeconds: 120 }
  triggers:
    - type: kafka
      metadata:
        bootstrapServers: kafka-0.kafka:9092,kafka-1.kafka:9092
        consumerGroup: orders-svc
        topic: orders
        lagThreshold: "100"           # target lag per replica
        activationLagThreshold: "10"  # 0 -&gt; 1 only when lag &gt; 10
      authenticationRef: { name: kafka-auth }</pre>
<p>החישוב פשוט: מספר ה-replicas הרצוי ≈ <code>ceil(totalLag / lagThreshold)</code>. עם lag של 2,400 הודעות מקבלים 24 Pods. זה גם המקסימום כאן, כי ל-topic יש 24 partitions ול-consumer נוסף לא יהיה מה לקרוא.</p>
<p>שני ה-thresholds עונים על שאלות שונות. ה-<strong>activation</strong> שואל "האם יש עבודה בכלל?". הוא מחליט על 0↔1, והוא באחריות KEDA. ה-<strong>target</strong> שואל "כמה עבודה צריך לסחוב replica אחד?", וה-HPA משתמש בו ל-1↔N.</p>
<p>מקורות אחרים נראים כמעט אותו דבר. רק ה-metadata של ה-trigger משתנה:</p>
<pre>- type: aws-sqs-queue
  metadata: { queueURL: https://sqs.eu-west-1.amazonaws.com/123456789012/jobs, queueLength: "20", awsRegion: eu-west-1 }
- type: rabbitmq
  metadata: { queueName: emails, mode: QueueLength, value: "50", hostFromEnv: RABBIT_URL }
- type: prometheus
  metadata: { serverAddress: http://prometheus.monitoring:9090, query: sum(rate(http_requests_total{app="api"}[2m])), threshold: "200" }
- type: cron
  metadata: { timezone: Asia/Jerusalem, start: 0 8 * * 0-4, end: 0 20 * * 0-4, desiredReplicas: "10" }</pre>
<p>אפשר גם לשלב כמה triggers ב-ScaledObject אחד, ואז KEDA לוקח את ה-<strong>max</strong> מכולם. אז "לפחות 10 בשעות העבודה, ויותר אם התור גדל" זה פשוט cron ו-SQS ביחד.</p>
<p>באובייקט שלנו כתבנו גם <code>minReplicaCount: 0</code>. כמה האפס הזה עולה באמת?</p>`
      }
    },
    {
      h: { en: "Scale to zero, and work that must not be interrupted (ScaledJob)", he: "לרדת לאפס, ועבודה שאסור לקטוע (ScaledJob)" },
      body: {
        en: `<p><strong>Scale to zero</strong> works because KEDA, and not the HPA it creates, owns the bottom of the range. When the activation condition is false for every trigger for <code>cooldownPeriod</code> seconds, KEDA sets the replicas to 0. As soon as one trigger becomes active it sets them to 1, and the HPA takes over.</p>
<p>(Since Kubernetes 1.37 a plain HPA can also go to 0, but only on object or external metrics.)</p>
<p>The price is a <strong>cold start</strong>: Pod scheduling, image pull, application boot, and possibly a new node from Karpenter. Expect 5 seconds to 2 minutes before the first message is processed. That's fine for an async queue and bad for HTTP that a user is waiting for.</p>
<p>There is a second problem, with long tasks. When the lag drops, the HPA removes Pods, and it doesn't care that one of them is 35 minutes into a video. <strong>ScaledJob</strong> solves this. Instead of scaling a Deployment, KEDA creates <em>Kubernetes Jobs</em>, roughly one per pending message (up to <code>maxReplicaCount</code>):</p>
<pre>kind: ScaledJob
spec:
  jobTargetRef:
    template: { spec: { containers: [ { name: transcode, image: ghcr.io/acme/transcode:2.3 } ], restartPolicy: Never } }
  maxReplicaCount: 50
  scalingStrategy: { strategy: accurate }   # accounts for jobs already running
  successfulJobsHistoryLimit: 5
  triggers: [ { type: aws-sqs-queue, metadata: { queueURL: ..., queueLength: "1" } } ]</pre>
<p>Each Job pulls one message, processes it (a 40-minute video transcode, an ML training step) and exits. Nothing scales it down in the middle.</p>
<p>And HTTP? There is no queue to read. The <strong>KEDA HTTP add-on</strong> (still beta) puts a proxy called an <em>interceptor</em> in front of the Service. It counts in-flight requests, and holds them while the app scales up from zero. Many teams prefer something simpler: a Prometheus trigger on RPS with <code>minReplicaCount: 2</code>. Others use Knative for true request-driven serverless.</p>
<p>So far we've assumed that KEDA is allowed to look at the queue.</p>`,
        he: `<p><strong>Scale to zero</strong> עובד כי KEDA, ולא ה-HPA שהוא יוצר, אחראי על תחתית הטווח. כשתנאי ה-activation לא מתקיים באף trigger במשך <code>cooldownPeriod</code> שניות, KEDA מוריד את ה-replicas ל-0. ברגע ש-trigger אחד נהיה active הוא מעלה אותם ל-1, וה-HPA ממשיך משם.</p>
<p>(מ-Kubernetes 1.37 גם HPA רגיל יכול לרדת ל-0, אבל רק לפי object או external metrics.)</p>
<p>המחיר הוא <strong>cold start</strong>: scheduling של ה-Pod, image pull, עליית האפליקציה, ואולי גם node חדש מ-Karpenter. זה לוקח בין 5 שניות ל-2 דקות עד שההודעה הראשונה מעובדת. מצוין לתור אסינכרוני, ורע ל-HTTP שמשתמש מחכה לו.</p>
<p>יש עוד בעיה, עם משימות ארוכות. כשה-lag יורד, ה-HPA מוריד Pods, ולא אכפת לו שאחד מהם כבר 35 דקות באמצע סרטון. את זה פותר <strong>ScaledJob</strong>. במקום לעשות scale ל-Deployment, KEDA יוצר <em>Kubernetes Jobs</em>, בערך אחד לכל הודעה שמחכה (עד <code>maxReplicaCount</code>):</p>
<pre>kind: ScaledJob
spec:
  jobTargetRef:
    template: { spec: { containers: [ { name: transcode, image: ghcr.io/acme/transcode:2.3 } ], restartPolicy: Never } }
  maxReplicaCount: 50
  scalingStrategy: { strategy: accurate }   # accounts for jobs already running
  successfulJobsHistoryLimit: 5
  triggers: [ { type: aws-sqs-queue, metadata: { queueURL: ..., queueLength: "1" } } ]</pre>
<p>כל Job מושך הודעה אחת, מעבד אותה (transcode של 40 דקות לוידאו, שלב של אימון ML) ויוצא. שום scale-down לא מוריד אותו באמצע.</p>
<p>ומה עם HTTP? שם אין תור לקרוא ממנו. ה-<strong>KEDA HTTP add-on</strong> (עדיין beta) שם לפני ה-Service proxy בשם <em>interceptor</em>. הוא סופר requests פתוחים, ומחזיק אותם בזמן שהאפליקציה עולה מאפס. הרבה צוותים מעדיפים משהו פשוט יותר: trigger של Prometheus לפי RPS עם <code>minReplicaCount: 2</code>. אחרים בוחרים ב-Knative כדי לקבל serverless אמיתי לפי requests.</p>
<p>עד עכשיו הנחנו של-KEDA מותר בכלל להסתכל על התור.</p>`
      }
    },
    {
      h: { en: "Letting KEDA read the queue: TriggerAuthentication and workload identity", he: "לתת ל-KEDA לקרוא את התור: TriggerAuthentication ו-workload identity" },
      body: {
        en: `<p>The scaler runs inside <strong>keda-operator</strong>, not inside your application's Pod. Your app may have access to SQS or Kafka, but KEDA needs credentials of its own.</p>
<p>Never put a password in the trigger's <code>metadata</code>. Use a <code>TriggerAuthentication</code>, which belongs to one namespace, or a <code>ClusterTriggerAuthentication</code>. Here are the two common cases, a cloud identity without any password and a Kafka user from a Secret:</p>
<pre>apiVersion: keda.sh/v1alpha1
kind: TriggerAuthentication
metadata: { name: sqs-auth, namespace: jobs }
spec:
  podIdentity:
    provider: aws                 # EKS Pod Identity / IRSA
    roleArn: arn:aws:iam::123456789012:role/keda-sqs-reader   # optional: assume this role
---
apiVersion: keda.sh/v1alpha1
kind: TriggerAuthentication
metadata: { name: kafka-auth, namespace: orders }
spec:
  secretTargetRef:
    - { parameter: sasl,     name: kafka-creds, key: mechanism }   # e.g. scram_sha512
    - { parameter: username, name: kafka-creds, key: user }
    - { parameter: password, name: kafka-creds, key: password }
    - { parameter: tls,      name: kafka-creds, key: tls }         # "enable"</pre>
<p>The second one is the <code>kafka-auth</code> that our ScaledObject pointed to. In the first one there's nothing to steal, and that's why it's the better choice whenever the source supports it. With <code>provider: aws</code>, the KEDA operator's own ServiceAccount must have the IAM role, or it assumes the <code>roleArn</code>.</p>
<p>Other providers are <code>azure-workload</code> (Entra Workload ID) and <code>gcp</code> (GKE Workload Identity), and secrets can also come from <code>hashiCorpVault</code> and <code>azureKeyVault</code>. If you meet the old <code>aws-eks</code> provider, know that it's deprecated.</p>
<blockquote>⚠️ Production tip: the IAM policy only needs <code>sqs:GetQueueAttributes</code>, to read <code>ApproximateNumberOfMessages</code>. If you give the operator <code>sqs:*</code> on <code>*</code>, anyone who can create a ScaledObject in any namespace can probe any queue in your account.</blockquote>
<p>Permissions are also the first thing to suspect when a ScaledObject doesn't scale.</p>`,
        he: `<p>ה-scaler רץ בתוך <strong>keda-operator</strong>, ולא בתוך ה-Pod של האפליקציה. לאפליקציה שלך אולי יש גישה ל-SQS או ל-Kafka, אבל KEDA צריך credentials משלו.</p>
<p>אף פעם אל תשים סיסמה ב-<code>metadata</code> של ה-trigger. השתמש ב-<code>TriggerAuthentication</code>, ששייך ל-namespace אחד, או ב-<code>ClusterTriggerAuthentication</code>. הנה שני המקרים הנפוצים, זהות בענן בלי שום סיסמה ומשתמש Kafka שמגיע מ-Secret:</p>
<pre>apiVersion: keda.sh/v1alpha1
kind: TriggerAuthentication
metadata: { name: sqs-auth, namespace: jobs }
spec:
  podIdentity:
    provider: aws                 # EKS Pod Identity / IRSA
    roleArn: arn:aws:iam::123456789012:role/keda-sqs-reader   # optional: assume this role
---
apiVersion: keda.sh/v1alpha1
kind: TriggerAuthentication
metadata: { name: kafka-auth, namespace: orders }
spec:
  secretTargetRef:
    - { parameter: sasl,     name: kafka-creds, key: mechanism }   # e.g. scram_sha512
    - { parameter: username, name: kafka-creds, key: user }
    - { parameter: password, name: kafka-creds, key: password }
    - { parameter: tls,      name: kafka-creds, key: tls }         # "enable"</pre>
<p>השני הוא ה-<code>kafka-auth</code> שה-ScaledObject שלנו הצביע עליו. בראשון אין מה לגנוב, ולכן הוא הבחירה הטובה יותר בכל פעם שהמקור תומך בו. עם <code>provider: aws</code>, ל-ServiceAccount של ה-KEDA operator עצמו צריך להיות IAM role, או שהוא עושה assume ל-<code>roleArn</code>.</p>
<p>יש גם providers בשם <code>azure-workload</code> (Entra Workload ID) ו-<code>gcp</code> (GKE Workload Identity), ואפשר להביא secrets גם מ-<code>hashiCorpVault</code> ומ-<code>azureKeyVault</code>. אם תפגוש את ה-provider הישן <code>aws-eks</code>, דע שהוא deprecated.</p>
<blockquote>⚠️ טיפ לפרודקשן: ה-IAM policy צריך רק <code>sqs:GetQueueAttributes</code>, כדי לקרוא את <code>ApproximateNumberOfMessages</code>. אם תיתן ל-operator הרשאת <code>sqs:*</code> על <code>*</code>, כל מי שיכול ליצור ScaledObject ב-namespace כלשהו יוכל לחטט בכל תור בחשבון.</blockquote>
<p>הרשאות הן גם הדבר הראשון לחשוד בו כש-ScaledObject לא עושה scale.</p>`
      }
    },
    {
      h: { en: "When it doesn't scale: reading READY, ACTIVE and the HPA target", he: "כשהוא לא עושה scale: לקרוא את READY, ACTIVE ואת ה-target של ה-HPA" },
      body: {
        en: `<p>Two commands show you both halves of the machine: the ScaledObject that KEDA manages, and the HPA it generated. This is what a healthy pair looks like:</p>
<pre>$ kubectl get scaledobject -n orders
NAME              SCALETARGETKIND      SCALETARGETNAME   MIN  MAX  READY  ACTIVE  FALLBACK  PAUSED
orders-consumer   apps/v1.Deployment   orders-consumer   0    24   True   True    False     False

$ kubectl get hpa -n orders
NAME                       REFERENCE                    TARGETS            MINPODS MAXPODS REPLICAS
keda-hpa-orders-consumer   Deployment/orders-consumer   96843m/100 (avg)   1       24      19</pre>
<p>READY means that the configuration is valid. ACTIVE means that there's work. The HPA shows the lag <em>per replica</em>, in thousandths: a total lag of 1840 divided by 19 replicas is about 97, just under the target of 100. Now the unhealthy versions:</p>
<ul>
<li><strong>READY=False</strong> is a configuration or auth problem. <code>kubectl describe scaledobject</code> shows the message, for example <code>error getting scaler: ... AccessDenied</code>.</li>
<li><strong>ACTIVE=False with work in the queue</strong> means the activation threshold is too high, the topic or consumer group is wrong, or the consumer group has never committed offsets. In that last case the Kafka scaler uses <code>offsetResetPolicy</code>.</li>
<li><strong>The HPA target shows <code>&lt;unknown&gt;</code></strong> when the HPA can't read the external metric. Either the metrics-apiserver Pod is down, or another adapter (e.g. prometheus-adapter) already claimed <code>external.metrics.k8s.io</code> (only one can own it!), or a NetworkPolicy blocks the API server → KEDA on port 6443.</li>
<li><strong>The replicas go up and down all the time.</strong> Raise <code>cooldownPeriod</code> and the HPA's <code>scaleDown.stabilizationWindowSeconds</code>.</li>
</ul>
<p>There is one more way to break it: <strong>never create your own HPA</strong> for a workload that has a ScaledObject. Two HPAs on one Deployment fight every 15 seconds, and the replica count swings between them. To migrate, delete your HPA first, or let KEDA adopt it with the annotation <code>scaledobject.keda.sh/transfer-hpa-ownership: "true"</code>. And if you need to freeze scaling during an incident, use <code>autoscaling.keda.sh/paused-replicas: "5"</code>.</p>
<p>Now return to the late orders. With a trigger on the lag, 2 million waiting messages push the consumer straight to 24 Pods, while its CPU is still at 15%. If the lag keeps growing even then, the fix is more partitions or a faster consumer, not more Pods.</p>
<p>What to remember: scale by the work that's waiting. KEDA owns 0↔1, the HPA owns 1↔N, and every workload has one autoscaler. The math inside that HPA is the subject of <a href="#/lesson/k8s-hpa-deep">HPA and VPA in depth</a>, and <a href="#/lesson/arch-queues">queues</a> explains where the backlog comes from.</p>`,
        he: `<p>שתי פקודות מראות לך את שני חצאי המכונה: ה-ScaledObject ש-KEDA מנהל, וה-HPA שהוא יצר. ככה נראה זוג בריא:</p>
<pre>$ kubectl get scaledobject -n orders
NAME              SCALETARGETKIND      SCALETARGETNAME   MIN  MAX  READY  ACTIVE  FALLBACK  PAUSED
orders-consumer   apps/v1.Deployment   orders-consumer   0    24   True   True    False     False

$ kubectl get hpa -n orders
NAME                       REFERENCE                    TARGETS            MINPODS MAXPODS REPLICAS
keda-hpa-orders-consumer   Deployment/orders-consumer   96843m/100 (avg)   1       24      19</pre>
<p>READY אומר שהקונפיגורציה תקינה. ACTIVE אומר שיש עבודה. ה-HPA מציג את ה-lag <em>לכל replica</em>, באלפיות: lag כולל של 1840 חלקי 19 replicas הוא בערך 97, קצת מתחת ל-target של 100. ועכשיו הגרסאות הלא בריאות:</p>
<ul>
<li><strong>READY=False</strong> הוא בעיה בקונפיגורציה או ב-auth. הפקודה <code>kubectl describe scaledobject</code> מראה את ההודעה, למשל <code>error getting scaler: ... AccessDenied</code>.</li>
<li><strong>ACTIVE=False למרות שיש עבודה בתור</strong> אומר שה-activation threshold גבוה מדי, שה-topic או ה-consumer group לא נכונים, או שה-consumer group אף פעם לא עשה commit ל-offsets. במקרה האחרון ה-scaler של Kafka משתמש ב-<code>offsetResetPolicy</code>.</li>
<li><strong>ה-target ב-HPA מראה <code>&lt;unknown&gt;</code></strong> כשה-HPA לא מצליח לקרוא את ה-external metric. או שה-Pod של ה-metrics-apiserver למטה, או ש-adapter אחר (למשל prometheus-adapter) כבר תפס את <code>external.metrics.k8s.io</code> (רק אחד יכול להחזיק אותו!), או ש-NetworkPolicy חוסמת את הדרך מה-API server ← KEDA בפורט 6443.</li>
<li><strong>ה-replicas עולים ויורדים כל הזמן.</strong> העלה את <code>cooldownPeriod</code> ואת <code>scaleDown.stabilizationWindowSeconds</code> של ה-HPA.</li>
</ul>
<p>יש עוד דרך אחת לשבור את זה: <strong>אף פעם אל תיצור HPA משלך</strong> ל-workload שיש לו ScaledObject. שני HPAs על אותו Deployment נלחמים כל 15 שניות, ומספר ה-replicas מתנדנד ביניהם. במעבר, מחק קודם את ה-HPA שלך, או תן ל-KEDA לאמץ אותו עם ה-annotation <code>scaledobject.keda.sh/transfer-hpa-ownership: "true"</code>. ואם צריך להקפיא scaling באמצע אירוע, השתמש ב-<code>autoscaling.keda.sh/paused-replicas: "5"</code>.</p>
<p>עכשיו נחזור להזמנות שמאחרות. עם trigger על ה-lag, 2 מיליון הודעות שמחכות מקפיצות את ה-consumer ישר ל-24 Pods, גם כשה-CPU שלו עדיין על 15%. ואם ה-lag ממשיך לגדול גם אז, הפתרון הוא עוד partitions או consumer מהיר יותר, ולא עוד Pods.</p>
<p>מה לזכור: עושים scale לפי העבודה שמחכה. KEDA אחראי על 0↔1, ה-HPA על 1↔N, ולכל workload יש autoscaler אחד. החישוב שבתוך ה-HPA הזה הוא הנושא של <a href="#/lesson/k8s-hpa-deep">השיעור על HPA ו-VPA לעומק</a>, והשיעור על <a href="#/lesson/arch-queues">תורים</a> מסביר מאיפה מגיע ה-backlog.</p>`
      }
    }
  ],
  diagram: `  Kafka / SQS / RabbitMQ / Prometheus / cron
            ^   poll every pollingInterval (15-30s)
            |
   +--------+---------+        external.metrics.k8s.io
   |  keda-operator   |<------------------------------+
   |  0 <-> 1 (activation)                            |
   +--------+---------+                               |
            | creates/owns                  +---------+-----------+
            v                               | keda metrics-apisrv |
   +------------------+   reads metric      +---------------------+
   | HPA keda-hpa-xxx |---------------------------^
   | 1 <-> N (target) |
   +--------+---------+
            v  /scale
   Deployment orders-consumer: 0 .. 24 replicas

   lag 0 for cooldownPeriod  -> 0 replicas
   lag 2400, lagThreshold 100 -> 24 replicas`,
  handsOn: [
    { cmd: "helm repo add kedacore https://kedacore.github.io/charts && helm upgrade --install keda kedacore/keda -n keda --create-namespace", what: { en: "Install or upgrade KEDA (operator, metrics apiserver, webhooks) with Helm.", he: "להתקין או לשדרג את KEDA (operator, metrics apiserver, webhooks) עם Helm." } },
    { cmd: "kubectl get scaledobjects,scaledjobs,triggerauthentications -A", what: { en: "Inventory every KEDA object in the cluster with READY/ACTIVE/FALLBACK/PAUSED status.", he: "מלאי של כל אובייקטי KEDA ב-cluster עם סטטוס READY/ACTIVE/FALLBACK/PAUSED." } },
    { cmd: "kubectl describe scaledobject orders-consumer -n orders", what: { en: "Read conditions and events: auth errors, scaler errors, why it is or isn't active.", he: "לקרוא conditions ו-events: שגיאות auth, שגיאות scaler, למה הוא active או לא." } },
    { cmd: "kubectl get hpa keda-hpa-orders-consumer -n orders -o yaml", what: { en: "Inspect the HPA KEDA generated: external metric names, targets and behavior.", he: "לבדוק את ה-HPA ש-KEDA יצר: שמות ה-external metrics, ה-targets וה-behavior." } },
    { cmd: "kubectl logs -n keda deploy/keda-operator --tail=100 | grep -i error", what: { en: "Find scaler errors (connection refused, AccessDenied, unknown topic) in the operator logs.", he: "למצוא שגיאות scaler (connection refused, AccessDenied, unknown topic) בלוגים של ה-operator." } },
    { cmd: "kubectl get apiservice v1beta1.external.metrics.k8s.io -o wide", what: { en: "Check who owns the external metrics API and whether it is Available — the cause of &lt;unknown&gt; targets.", he: "לבדוק מי מחזיק את ה-external metrics API והאם הוא Available – הסיבה ל-targets של &lt;unknown&gt;." } },
    { cmd: "kubectl get --raw \"/apis/external.metrics.k8s.io/v1beta1/namespaces/orders/s0-kafka-orders?labelSelector=scaledobject.keda.sh%2Fname%3Dorders-consumer\"", what: { en: "Query the external metric value exactly as the HPA does (metric name comes from the HPA spec).", he: "לשאול את הערך של ה-external metric בדיוק כמו שה-HPA שואל (שם ה-metric לקוח מה-spec של ה-HPA)." } },
    { cmd: "kubectl annotate scaledobject orders-consumer -n orders autoscaling.keda.sh/paused-replicas=5 --overwrite", what: { en: "Freeze the workload at 5 replicas during an incident; remove the annotation to resume.", he: "להקפיא את ה-workload על 5 replicas בזמן אירוע. מוחקים את ה-annotation כדי לחזור." } }
  ],
  mnemonic: {
    en: "\"KEDA wakes, HPA takes\": KEDA owns 0↔1 (activation), HPA owns 1↔N (target). And one workload = one autoscaler — never a ScaledObject plus your own HPA.",
    he: "\"KEDA מעיר, HPA מגדיל\": KEDA אחראי על 0↔1 (activation), ה-HPA על 1↔N (target). ו-workload אחד = autoscaler אחד – אף פעם לא ScaledObject ועוד HPA משלך."
  },
  pitfalls: [
    { en: "Setting maxReplicaCount above the Kafka partition count. Consumers beyond the number of partitions get no assignment and sit idle, burning money and triggering rebalances.", he: "לשים maxReplicaCount גבוה ממספר ה-partitions ב-Kafka. Consumers מעבר למספר ה-partitions לא מקבלים assignment ויושבים בטלים, שורפים כסף וגורמים ל-rebalances." },
    { en: "Using a ScaledObject for long-running tasks. Scale-down kills Pods mid-task; use ScaledJob or a long terminationGracePeriodSeconds with graceful shutdown.", he: "להשתמש ב-ScaledObject למשימות ארוכות. scale-down הורג Pods באמצע משימה. משתמשים ב-ScaledJob, או ב-terminationGracePeriodSeconds ארוך עם graceful shutdown." },
    { en: "Installing KEDA next to prometheus-adapter that also serves external metrics. Only one APIService can own external.metrics.k8s.io; the other's HPAs show &lt;unknown&gt;.", he: "להתקין KEDA ליד prometheus-adapter שגם הוא מגיש external metrics. רק APIService אחד יכול להחזיק את external.metrics.k8s.io, וה-HPAs של השני יראו &lt;unknown&gt;." },
    { en: "Scale-to-zero for latency-sensitive HTTP APIs. The first request after idle waits for scheduling, image pull and boot (often 10-60s); keep minReplicaCount ≥ 1 there.", he: "Scale to zero ל-APIs של HTTP שרגישים ל-latency. ה-request הראשון אחרי שקט מחכה ל-scheduling, image pull ו-boot (הרבה פעמים 10-60 שניות). שם משאירים minReplicaCount של 1 לפחות." }
  ],
  interview: [
    {
      q: { en: "How does KEDA relate to the HPA? Can it replace it?", he: "מה הקשר בין KEDA ל-HPA? הוא מחליף אותו?" },
      a: { en: "KEDA doesn't replace the HPA, it drives it. For each ScaledObject it creates an HPA (keda-hpa-&lt;name&gt;) that uses external metrics served by KEDA's metrics apiserver; the HPA does the 1..N math. KEDA itself handles activation — scaling 0→1 and back to 0 after cooldownPeriod — a classic HPA's minimum is 1 (since Kubernetes 1.37 an HPA on external metrics may also go to 0, but KEDA works on every version). One controller per workload is also why you must not create a second HPA on the same workload.", he: "KEDA לא מחליף את ה-HPA, הוא מפעיל אותו. לכל ScaledObject הוא יוצר HPA (keda-hpa-&lt;name&gt;) שמשתמש ב-external metrics שה-metrics apiserver של KEDA מגיש, וה-HPA עושה את החישוב של 1..N. KEDA עצמו מטפל ב-activation – עלייה מ-0 ל-1 וירידה חזרה ל-0 אחרי cooldownPeriod – כי המינימום של HPA קלאסי הוא 1 (מ-Kubernetes 1.37 גם HPA על external metrics יכול לרדת ל-0, אבל KEDA עובד בכל גרסה). מכיוון שלכל workload יש autoscaler אחד, גם אסור ליצור HPA שני על אותו workload." }
    },
    {
      q: { en: "Your Kafka consumers are at 20% CPU but lag is growing. How do you autoscale correctly?", he: "ה-consumers של Kafka על 20% CPU אבל ה-lag גדל. איך עושים autoscaling נכון?" },
      a: { en: "CPU is the wrong signal for I/O-bound consumers. Use a KEDA Kafka trigger on the consumer group lag with lagThreshold = messages one Pod can drain in an acceptable time, maxReplicaCount = partition count, an activation threshold, credentials via TriggerAuthentication, and a scale-down stabilization window to avoid rebalance storms. If lag still grows at max replicas, the fix is more partitions or a faster consumer, not more Pods.", he: "CPU הוא אות לא נכון ל-consumers שחסומים על I/O. משתמשים ב-trigger של Kafka ב-KEDA לפי ה-lag של ה-consumer group, עם lagThreshold = כמה הודעות Pod אחד מספיק לרוקן בזמן סביר, maxReplicaCount = מספר ה-partitions, activation threshold, credentials דרך TriggerAuthentication ו-stabilization window ל-scale-down כדי למנוע סערות rebalance. אם ה-lag עדיין גדל ב-max replicas, הפתרון הוא עוד partitions או consumer מהיר יותר, לא עוד Pods." }
    }
  ],
  quiz: [
    {
      q: { en: "Who scales a ScaledObject's Deployment from 0 to 1?", he: "מי מעלה את ה-Deployment של ScaledObject מ-0 ל-1?" },
      options: [
        { en: "The HPA controller, using minReplicas: 0", he: "ה-HPA controller, עם minReplicas: 0" },
        { en: "The keda-operator, when an activation threshold is crossed", he: "ה-keda-operator, כשעוברים activation threshold" },
        { en: "The Cluster Autoscaler", he: "ה-Cluster Autoscaler" },
        { en: "The Kafka broker pushes a webhook", he: "ה-Kafka broker שולח webhook" }
      ],
      answer: 1,
      explain: { en: "The HPA that KEDA generates has a minimum of 1 replica. (Since Kubernetes 1.37 a plain HPA on external metrics can also go to 0.) KEDA handles 0↔1 based on activation, then the HPA it generated handles 1↔N.", he: "ל-HPA ש-KEDA יוצר יש מינימום של replica אחד. (מ-Kubernetes 1.37 גם HPA רגיל על external metrics יכול לרדת ל-0.) KEDA מטפל ב-0↔1 לפי activation, ואחר כך ה-HPA שהוא יצר מטפל ב-1↔N." }
    },
    {
      q: { en: "kubectl get hpa shows TARGETS <unknown>/100 for a KEDA HPA. What's a likely cause?", he: "kubectl get hpa מראה TARGETS <unknown>/100 ל-HPA של KEDA. מה סיבה סבירה?" },
      options: [
        { en: "The Deployment has no CPU requests", he: "ל-Deployment אין CPU requests" },
        { en: "maxReplicaCount is too low", he: "maxReplicaCount נמוך מדי" },
        { en: "cooldownPeriod is too short", he: "cooldownPeriod קצר מדי" },
        { en: "The external metrics API is down or owned by another adapter like prometheus-adapter", he: "ה-external metrics API למטה או שייך ל-adapter אחר כמו prometheus-adapter" }
      ],
      answer: 3,
      explain: { en: "KEDA uses external metrics, which don't depend on Pod requests. <unknown> means the HPA couldn't fetch the metric — KEDA's metrics apiserver unavailable, or another APIService registered for external.metrics.k8s.io.", he: "KEDA משתמש ב-external metrics, שלא תלויים ב-requests של ה-Pods. <unknown> אומר שה-HPA לא הצליח להביא את ה-metric – ה-metrics apiserver של KEDA לא זמין, או APIService אחר נרשם על external.metrics.k8s.io." }
    },
    {
      q: { en: "Each SQS message triggers a 30-minute video render. Best KEDA resource?", he: "כל הודעה ב-SQS מפעילה render של וידאו שלוקח 30 דקות. איזה משאב KEDA הכי מתאים?" },
      options: [
        { en: "ScaledObject with cooldownPeriod: 1800", he: "ScaledObject עם cooldownPeriod: 1800" },
        { en: "ScaledJob, one Job per message", he: "ScaledJob, Job אחד לכל הודעה" },
        { en: "A plain HPA on CPU", he: "HPA רגיל לפי CPU" },
        { en: "A CronJob every minute", he: "CronJob כל דקה" }
      ],
      answer: 1,
      explain: { en: "ScaledJob creates run-to-completion Jobs, so a scale-down never kills a render halfway. A ScaledObject would scale the Deployment down while Pods are mid-task.", he: "ScaledJob יוצר Jobs שרצים עד הסוף, אז scale-down אף פעם לא הורג render באמצע. ScaledObject היה מוריד את ה-Deployment בזמן ש-Pods באמצע משימה." }
    },
    {
      q: { en: "A ScaledObject has two triggers: cron (desiredReplicas 10, 08:00-20:00) and SQS (would give 25). At 10:00, how many replicas?", he: "ל-ScaledObject יש שני triggers: cron (desiredReplicas 10, בין 08:00 ל-20:00) ו-SQS (שהיה נותן 25). בשעה 10:00, כמה replicas?" },
      options: [
        { en: "10 — cron overrides", he: "10 – ה-cron גובר" },
        { en: "35 — they add up", he: "35 – הם מצטברים" },
        { en: "25 — the maximum of all triggers", he: "25 – המקסימום מכל ה-triggers" },
        { en: "17 — the average", he: "17 – הממוצע" }
      ],
      answer: 2,
      explain: { en: "Like the HPA with multiple metrics, KEDA computes a desired count per trigger and takes the highest (capped by maxReplicaCount).", he: "כמו HPA עם כמה metrics, KEDA מחשב מספר רצוי לכל trigger ולוקח את הגבוה ביותר (עד maxReplicaCount)." }
    }
  ],
  playground: "queue",
  related: ["arch-queues", "arch-brokers", "k8s-autoscaling", "k8s-hpa-deep"]
});

// ---------------------------------------------------------------------------
// 22. HPA v2 internals + VPA + in-place resize
// ---------------------------------------------------------------------------
window.INFRA.lessons.push({
  id: "k8s-hpa-deep",
  track: "kubernetes",
  order: 22,
  icon: "🎚️",
  level: 3,
  minutes: 18,
  title: { en: "HPA & VPA Deep Dive: the Formula, Custom Metrics, behavior & In-Place Resize", he: "HPA ו-VPA לעומק: הנוסחה, custom metrics, behavior ו-In-Place Resize" },
  tldr: {
    en: "HPA computes ceil(replicas × current/target) every 15s from requests-relative metrics, tuned by behavior policies; VPA fixes the requests themselves — use them on different signals, never both on CPU.",
    he: "HPA מחשב ceil(replicas × current/target) כל 15 שניות לפי metrics יחסיים ל-requests, ומכויל ע\"י מדיניות behavior. VPA מתקן את ה-requests עצמם – משתמשים בהם על אותות שונים, אף פעם לא שניהם על CPU."
  },
  intro: {
    en: `<p>You create an HPA for the <code>api</code> Deployment, wait a minute, and check it. In the TARGETS column, where a percentage should be, it says <code>&lt;unknown&gt;/65%</code>. The Deployment stays at 4 replicas while users are complaining. A colleague adds a VPA "so at least the Pods will be bigger", and now the replica count moves in ways that nobody can explain.</p>
<p>The HPA is a small formula with a few rules around it, and once you know them, neither of these is a mystery. In this lesson we'll do the calculation by hand, see where the numbers come from, shape how fast it reacts, and work through the reasons it refuses to scale. At the end we'll let the VPA in, without a fight.</p>`,
    he: `<p>אתה יוצר HPA ל-Deployment בשם <code>api</code>, מחכה דקה ובודק. בעמודה TARGETS, במקום אחוז, כתוב <code>&lt;unknown&gt;/65%</code>. ה-Deployment נשאר על 4 replicas בזמן שמשתמשים מתלוננים. מישהו מהצוות מוסיף VPA, "כדי שלפחות ה-Pods יהיו גדולים יותר", ועכשיו מספר ה-replicas זז בדרכים שאף אחד לא יודע להסביר.</p>
<p>ה-HPA הוא נוסחה קטנה עם כמה חוקים מסביב, ואחרי שמכירים אותם שני המקרים כבר לא תעלומה. בשיעור הזה נעשה את החישוב ביד, נראה מאיפה מגיעים המספרים, נעצב כמה מהר הוא מגיב, ונעבור על הסיבות שבגללן הוא מסרב לעשות scale. בסוף ניתן גם ל-VPA להיכנס, בלי מריבות.</p>`
  },
  analogy: {
    en: "HPA is a thermostat that adds or removes radiators; VPA is the engineer who decides how big each radiator should be. If both react to the same room temperature, the engineer shrinks the radiators because 'they're barely working', the thermostat sees the room cooling and adds more small radiators, and you end up with 40 tiny heaters and a huge bill. The behavior block is the thermostat's hysteresis: don't switch off the second the room is warm.",
    he: "HPA הוא תרמוסטט שמוסיף או מוריד רדיאטורים. VPA הוא המהנדס שמחליט כמה גדול צריך להיות כל רדיאטור. אם שניהם מגיבים לאותה טמפרטורה בחדר, המהנדס מקטין את הרדיאטורים כי 'הם בקושי עובדים', התרמוסטט רואה שהחדר מתקרר ומוסיף עוד רדיאטורים קטנים, ובסוף יש לך 40 תנורים קטנטנים וחשבון ענק. ה-behavior הוא ההיסטרזיס של התרמוסטט: לא מכבים ברגע שהחדר התחמם."
  },
  sections: [
    {
      h: { en: "One formula, every 15 seconds", he: "נוסחה אחת, כל 15 שניות" },
      body: {
        en: `<p>Every <strong>15 seconds</strong> (<code>--horizontal-pod-autoscaler-sync-period</code>) the HPA controller, which lives inside kube-controller-manager, runs this for each metric:</p>
<pre>desiredReplicas = ceil( currentReplicas × currentMetricValue / desiredMetricValue )

example: 4 pods, avg CPU 180% of requests, target 60%
         ceil(4 × 180/60) = 12 pods</pre>
<p>Four Pods work at three times the target, so you need three times as many. The rules around the formula explain the surprises:</p>
<ul>
<li><strong>Utilization is relative to requests</strong>, not to limits or to the node's size. A Pod that requests 100m and uses 300m is at 300%.</li>
<li><strong>Small differences are ignored.</strong> If the ratio is within 0.9-1.1, nothing happens. This tolerance is 10% for the whole cluster, and newer versions add a tolerance per HPA.</li>
<li><strong>With several metrics</strong>, it computes a desired count for each and takes the <strong>maximum</strong>.</li>
<li><strong>Missing data is treated carefully.</strong> When scaling up, a Pod without metrics counts as 0% of the target. When scaling down, it counts as 100%. Pods that are still starting (the first 5 minutes for CPU, <code>--horizontal-pod-autoscaler-cpu-initialization-period</code>) are ignored if they aren't Ready, so the CPU spike of a starting JVM doesn't trigger a scale-up.</li>
<li>The result is clamped to <code>[minReplicas, maxReplicas]</code>, and then shaped by <code>behavior</code>, which we'll meet soon.</li>
</ul>
<p>The formula doesn't care what the metric is. <code>autoscaling/v2</code> supports five types: <strong>Resource</strong> (average CPU or memory per Pod), <strong>ContainerResource</strong> (one container only, so a sidecar is ignored; GA in 1.30), <strong>Pods</strong> (a custom metric per Pod, such as requests/sec, averaged), <strong>Object</strong> (one metric of another object, such as the RPS of an Ingress) and <strong>External</strong> (anything outside the cluster, such as queue depth).</p>
<blockquote>💡 Real world: memory is a poor metric for an HPA with most runtimes. JVM, Go and Node rarely release heap after the load drops, so the HPA scales up and never comes back down.</blockquote>
<p>The formula needs a <code>currentMetricValue</code>. Who measures it?</p>`,
        he: `<p>כל <strong>15 שניות</strong> (<code>--horizontal-pod-autoscaler-sync-period</code>) ה-HPA controller, שיושב בתוך kube-controller-manager, מריץ את זה לכל metric:</p>
<pre>desiredReplicas = ceil( currentReplicas × currentMetricValue / desiredMetricValue )

example: 4 pods, avg CPU 180% of requests, target 60%
         ceil(4 × 180/60) = 12 pods</pre>
<p>ארבעה Pods עובדים פי שלושה מה-target, ולכן צריך פי שלושה Pods. את ההפתעות מסבירים החוקים שמסביב לנוסחה:</p>
<ul>
<li><strong>ה-utilization יחסי ל-requests</strong>, ולא ל-limits או לגודל ה-node. Pod שמבקש 100m ומשתמש ב-300m נמצא על 300%.</li>
<li><strong>מהבדלים קטנים מתעלמים.</strong> אם היחס בין 0.9 ל-1.1, לא קורה כלום. ה-tolerance הזה הוא 10% לכל ה-cluster, ובגרסאות חדשות אפשר להגדיר tolerance לכל HPA.</li>
<li><strong>כשיש כמה metrics</strong>, הוא מחשב מספר רצוי לכל אחד ולוקח את ה-<strong>מקסימום</strong>.</li>
<li><strong>כשחסרים נתונים הוא נזהר.</strong> ב-scale-up, Pod בלי metrics נחשב כ-0% מה-target. ב-scale-down הוא נחשב כ-100%. Pods שעדיין עולים (5 הדקות הראשונות ל-CPU, <code>--horizontal-pod-autoscaler-cpu-initialization-period</code>) לא נספרים אם הם לא Ready, כדי שקפיצת ה-CPU של JVM בזמן עלייה לא תגרום ל-scale-up.</li>
<li>התוצאה נחתכת לטווח <code>[minReplicas, maxReplicas]</code>, ואז <code>behavior</code> מעצב אותה. נפגוש אותו עוד מעט.</li>
</ul>
<p>לנוסחה לא אכפת מה ה-metric. ב-<code>autoscaling/v2</code> יש חמישה סוגים: <strong>Resource</strong> (ממוצע CPU או memory ל-Pod), <strong>ContainerResource</strong> (קונטיינר אחד בלבד, כך שמתעלמים מה-sidecar; GA ב-1.30), <strong>Pods</strong> (custom metric לכל Pod, למשל requests/sec, בממוצע), <strong>Object</strong> (metric אחד של אובייקט אחר, למשל RPS של Ingress) ו-<strong>External</strong> (כל דבר מחוץ ל-cluster, למשל עומק תור).</p>
<blockquote>💡 מהשטח: memory הוא metric גרוע ל-HPA ברוב ה-runtimes. JVM, Go ו-Node כמעט לא משחררים heap אחרי שהעומס יורד, ולכן ה-HPA עולה ולא חוזר לרדת.</blockquote>
<p>הנוסחה צריכה <code>currentMetricValue</code>. מי מודד אותו?</p>`
      }
    },
    {
      h: { en: "Who measures? metrics-server and prometheus-adapter", he: "מי מודד? metrics-server ו-prometheus-adapter" },
      body: {
        en: `<p>Not the HPA. It never scrapes anything. It asks three APIs through the API server, and for each one some other component must be there to answer:</p>
<table>
<tr><th>API</th><th>Served by</th><th>Used for</th></tr>
<tr><td><code>metrics.k8s.io</code></td><td>metrics-server (reads kubelet/cAdvisor every 15s)</td><td>Resource / ContainerResource (CPU, memory), <code>kubectl top</code></td></tr>
<tr><td><code>custom.metrics.k8s.io</code></td><td>prometheus-adapter, KEDA, Datadog cluster agent…</td><td>Pods / Object metrics</td></tr>
<tr><td><code>external.metrics.k8s.io</code></td><td>KEDA, prometheus-adapter, cloud adapters</td><td>External metrics</td></tr>
</table>
<p>So CPU and memory work as soon as metrics-server is installed, and everything else needs an adapter. Suppose that you want to scale on HTTP requests per second. With <strong>prometheus-adapter</strong> you write a rule that turns a PromQL series into a metric per Pod, and then use its new name in the HPA:</p>
<pre># prometheus-adapter values.yaml
rules:
  custom:
    - seriesQuery: 'http_requests_total{namespace!="",pod!=""}'
      resources: { overrides: { namespace: {resource: namespace}, pod: {resource: pod} } }
      name: { matches: "^(.*)_total$", as: "\${1}_per_second" }
      metricsQuery: 'sum(rate(&lt;&lt;.Series&gt;&gt;{&lt;&lt;.LabelMatchers&gt;&gt;}[2m])) by (&lt;&lt;.GroupBy&gt;&gt;)'
---
# HPA
metrics:
  - type: Pods
    pods:
      metric: { name: http_requests_per_second }
      target: { type: AverageValue, averageValue: "50" }   # 50 RPS per Pod</pre>
<p>Follow the name through the example. The series <code>http_requests_total</code> loses its <code>_total</code>, gets <code>_per_second</code>, and becomes <code>http_requests_per_second</code>. If the HPA and the rule don't agree on that name, you get <code>&lt;unknown&gt;</code>.</p>
<blockquote>⚠️ Production tip: prometheus-adapter is in low-maintenance mode, and its configuration is notoriously fiddly. In 2025-2026 many teams use the <code>prometheus</code> trigger of KEDA instead: the same PromQL with simpler YAML. Whichever you choose, only <em>one</em> component can serve <code>external.metrics.k8s.io</code>.</blockquote>
<p>The next question is how fast the HPA should act on these numbers.</p>`,
        he: `<p>לא ה-HPA. הוא אף פעם לא עושה scrape בעצמו. הוא שואל שלושה APIs דרך ה-API server, ומאחורי כל אחד צריך לעמוד רכיב אחר שיענה:</p>
<table>
<tr><th>API</th><th>מי מגיש</th><th>בשביל מה</th></tr>
<tr><td><code>metrics.k8s.io</code></td><td>metrics-server (קורא מ-kubelet/cAdvisor כל 15 שניות)</td><td>Resource / ContainerResource (CPU, memory), <code>kubectl top</code></td></tr>
<tr><td><code>custom.metrics.k8s.io</code></td><td>prometheus-adapter, KEDA, Datadog cluster agent…</td><td>Pods / Object metrics</td></tr>
<tr><td><code>external.metrics.k8s.io</code></td><td>KEDA, prometheus-adapter, adapters של עננים</td><td>External metrics</td></tr>
</table>
<p>כלומר CPU ו-memory עובדים ברגע ש-metrics-server מותקן, וכל השאר צריך adapter. נניח שאתה רוצה לעשות scale לפי requests לשנייה. עם <strong>prometheus-adapter</strong> כותבים rule שהופך סדרה של PromQL ל-metric לכל Pod, ואז משתמשים בשם החדש ב-HPA:</p>
<pre># prometheus-adapter values.yaml
rules:
  custom:
    - seriesQuery: 'http_requests_total{namespace!="",pod!=""}'
      resources: { overrides: { namespace: {resource: namespace}, pod: {resource: pod} } }
      name: { matches: "^(.*)_total$", as: "\${1}_per_second" }
      metricsQuery: 'sum(rate(&lt;&lt;.Series&gt;&gt;{&lt;&lt;.LabelMatchers&gt;&gt;}[2m])) by (&lt;&lt;.GroupBy&gt;&gt;)'
---
# HPA
metrics:
  - type: Pods
    pods:
      metric: { name: http_requests_per_second }
      target: { type: AverageValue, averageValue: "50" }   # 50 RPS per Pod</pre>
<p>עקוב אחרי השם לאורך הדוגמה. הסדרה <code>http_requests_total</code> מאבדת את <code>_total</code>, מקבלת <code>_per_second</code>, והופכת ל-<code>http_requests_per_second</code>. אם ה-HPA וה-rule לא מסכימים על השם הזה, תקבל <code>&lt;unknown&gt;</code>.</p>
<blockquote>⚠️ טיפ לפרודקשן: prometheus-adapter נמצא במצב תחזוקה נמוכה, והקונפיגורציה שלו ידועה כמעצבנת. ב-2025-2026 הרבה צוותים עוברים ל-trigger של <code>prometheus</code> ב-KEDA: אותו PromQL עם YAML פשוט יותר. מה שלא תבחר, רק רכיב <em>אחד</em> יכול להגיש את <code>external.metrics.k8s.io</code>.</blockquote>
<p>השאלה הבאה היא כמה מהר ה-HPA צריך לפעול לפי המספרים האלה.</p>`
      }
    },
    {
      h: { en: "How fast up, how slowly down: the behavior block", he: "כמה מהר למעלה, כמה לאט למטה: הבלוק behavior" },
      body: {
        en: `<p>Without tuning, the HPA scales up at once, and scales down only after looking back over 5 minutes. The <code>behavior</code> field lets you shape each direction separately. In this example, scale-up is aggressive and scale-down is patient:</p>
<pre>apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata: { name: api }
spec:
  scaleTargetRef: { apiVersion: apps/v1, kind: Deployment, name: api }
  minReplicas: 4
  maxReplicas: 60
  metrics:
    - type: ContainerResource
      containerResource: { name: cpu, container: api, target: { type: Utilization, averageUtilization: 65 } }
  behavior:
    scaleUp:
      stabilizationWindowSeconds: 0
      selectPolicy: Max
      policies:
        - { type: Percent, value: 100, periodSeconds: 30 }   # at most double every 30s
        - { type: Pods,    value: 8,   periodSeconds: 30 }   # or +8 pods, whichever is more
    scaleDown:
      stabilizationWindowSeconds: 600                        # use the highest recommendation of last 10 min
      selectPolicy: Min
      policies:
        - { type: Percent, value: 10, periodSeconds: 60 }    # shed at most 10%/min</pre>
<p>Two tools are at work here. <strong>stabilizationWindowSeconds</strong> is a memory. The HPA remembers its recommendations over the window, and for scale-down it uses the <em>highest</em> one, so a dip of 2 minutes doesn't remove Pods. The defaults are 0s up and 300s down.</p>
<p><strong>policies</strong> are speed limits per <code>periodSeconds</code>. When there are several, <code>selectPolicy: Max</code> picks the one that allows the biggest change, <code>Min</code> picks the smallest, and <code>Disabled</code> turns that direction off entirely. If you write nothing, scale-up may add the larger of 100% or 4 Pods every 15s, and scale-down may remove 100% every 15s once the 300s window has passed.</p>
<blockquote>💡 Real world: for spiky traffic (flash sales, push notifications) the usual recipe is a fast scale-up, a slow scale-down (a 10-15 min window, 10%/min), and <code>minReplicas</code> sized for the normal peak. New Pods on new nodes need 1-3 minutes before they absorb load, and no formula can shorten that.</blockquote>
<p>All of this assumes that the HPA is working. Ours still says <code>&lt;unknown&gt;</code>.</p>`,
        he: `<p>בלי כיוונון, ה-HPA עולה מיד, ויורד רק אחרי מבט לאחור של 5 דקות. השדה <code>behavior</code> נותן לעצב כל כיוון בנפרד. בדוגמה הזאת ה-scale-up אגרסיבי וה-scale-down סבלני:</p>
<pre>apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata: { name: api }
spec:
  scaleTargetRef: { apiVersion: apps/v1, kind: Deployment, name: api }
  minReplicas: 4
  maxReplicas: 60
  metrics:
    - type: ContainerResource
      containerResource: { name: cpu, container: api, target: { type: Utilization, averageUtilization: 65 } }
  behavior:
    scaleUp:
      stabilizationWindowSeconds: 0
      selectPolicy: Max
      policies:
        - { type: Percent, value: 100, periodSeconds: 30 }   # at most double every 30s
        - { type: Pods,    value: 8,   periodSeconds: 30 }   # or +8 pods, whichever is more
    scaleDown:
      stabilizationWindowSeconds: 600                        # use the highest recommendation of last 10 min
      selectPolicy: Min
      policies:
        - { type: Percent, value: 10, periodSeconds: 60 }    # shed at most 10%/min</pre>
<p>שני כלים פועלים כאן. <strong>stabilizationWindowSeconds</strong> הוא זיכרון. ה-HPA זוכר את ההמלצות שלו לאורך החלון, וב-scale-down הוא לוקח את ה-<em>גבוהה</em> ביותר, כך שירידה של 2 דקות לא מורידה Pods. ברירות המחדל הן 0 שניות למעלה ו-300 שניות למטה.</p>
<p>ה-<strong>policies</strong> הם מגבלות מהירות לכל <code>periodSeconds</code>. כשיש כמה מהם, <code>selectPolicy: Max</code> בוחר את זה שמרשה את השינוי הכי גדול, <code>Min</code> את הכי קטן, ו-<code>Disabled</code> מכבה את הכיוון הזה לגמרי. אם לא כתבת כלום, scale-up יכול להוסיף את הגדול מבין 100% ו-4 Pods כל 15 שניות, ו-scale-down יכול להוריד 100% כל 15 שניות אחרי שעבר החלון של 300 שניות.</p>
<blockquote>💡 מהשטח: לטראפיק קופצני (מבצעים, push notifications) המתכון הרגיל הוא scale-up מהיר, scale-down איטי (חלון של 10-15 דקות, 10% לדקה), ו-<code>minReplicas</code> שמתאים לשיא הרגיל. Pods חדשים על nodes חדשים צריכים 1-3 דקות עד שהם סופגים עומס, ושום נוסחה לא תקצר את זה.</blockquote>
<p>כל זה בהנחה שה-HPA עובד. אצלנו עדיין כתוב <code>&lt;unknown&gt;</code>.</p>`
      }
    },
    {
      h: { en: "Why isn't my HPA scaling?", he: "למה ה-HPA שלי לא עושה scale?" },
      body: {
        en: `<p>Here is the HPA from the opening. <code>get</code> shows the symptom, and <code>describe</code> gives the reason. Read the ScalingActive line to its end:</p>
<pre>$ kubectl get hpa api
NAME  REFERENCE        TARGETS               MINPODS  MAXPODS  REPLICAS
api   Deployment/api   cpu: &lt;unknown&gt;/65%   4        60       4

$ kubectl describe hpa api
Conditions:
  AbleToScale     True    SucceededGetScale
  ScalingActive   False   FailedGetResourceMetric  the HPA was unable to compute the replica
                          count: failed to get cpu utilization: missing request for cpu in container "istio-proxy"
  ScalingLimited  False   DesiredWithinRange</pre>
<p>The name of the culprit is right there: <code>istio-proxy</code>, a sidecar that nobody on the team wrote. These are the usual suspects, in order of frequency:</p>
<ol>
<li><strong>Missing requests</strong> give you <code>&lt;unknown&gt;</code>. Utilization is a percentage of requests, so if <em>any</em> container has no CPU request, including an injected sidecar, it can't be computed. Fix the requests, or use <code>ContainerResource</code> on the app container.</li>
<li><strong>metrics-server is broken.</strong> Then <code>kubectl top pods</code> fails too. Check <code>kubectl get apiservice v1beta1.metrics.k8s.io</code>. Often the reason is TLS to the kubelet (<code>--kubelet-insecure-tls</code> on kind/minikube).</li>
<li><strong>ScalingLimited is True, with TooManyReplicas.</strong> You are at <code>maxReplicas</code>. Raise it, or find out why the load isn't spread.</li>
<li><strong>The metric is fine, but the Pods are Pending.</strong> The HPA did its part and the cluster has no room. That's a node autoscaler problem.</li>
<li><strong>Somebody else owns the replicas.</strong> A GitOps tool reapplies <code>spec.replicas</code> from Git on every sync and fights the HPA. Remove <code>replicas</code> from the manifest, or have Argo CD ignore it.</li>
<li><strong>You're within the tolerance.</strong> 64% against a target of 65% won't move anything.</li>
</ol>
<p>Fixing the first one means choosing a request for that container. How do you know what the right number is?</p>`,
        he: `<p>הנה ה-HPA מההתחלה. הפקודה <code>get</code> מראה את הסימפטום, ו-<code>describe</code> נותנת את הסיבה. קרא את השורה של ScalingActive עד הסוף:</p>
<pre>$ kubectl get hpa api
NAME  REFERENCE        TARGETS               MINPODS  MAXPODS  REPLICAS
api   Deployment/api   cpu: &lt;unknown&gt;/65%   4        60       4

$ kubectl describe hpa api
Conditions:
  AbleToScale     True    SucceededGetScale
  ScalingActive   False   FailedGetResourceMetric  the HPA was unable to compute the replica
                          count: failed to get cpu utilization: missing request for cpu in container "istio-proxy"
  ScalingLimited  False   DesiredWithinRange</pre>
<p>שם האשם כתוב שם במפורש: <code>istio-proxy</code>, sidecar שאף אחד בצוות לא כתב. אלה החשודים הרגילים, לפי סדר שכיחות:</p>
<ol>
<li><strong>חסרים requests</strong>, ואז מקבלים <code>&lt;unknown&gt;</code>. ה-utilization הוא אחוז מה-requests, ולכן אם ל-<em>קונטיינר כלשהו</em> אין CPU request, כולל sidecar שהוזרק, אי אפשר לחשב אותו. תקן את ה-requests, או השתמש ב-<code>ContainerResource</code> על קונטיינר האפליקציה.</li>
<li><strong>ה-metrics-server שבור.</strong> במקרה כזה גם <code>kubectl top pods</code> נכשל. בדוק עם <code>kubectl get apiservice v1beta1.metrics.k8s.io</code>. הרבה פעמים הסיבה היא TLS מול ה-kubelet (<code>--kubelet-insecure-tls</code> ב-kind/minikube).</li>
<li><strong>ScalingLimited הוא True, עם TooManyReplicas.</strong> הגעת ל-<code>maxReplicas</code>. העלה אותו, או הבן למה העומס לא מתפזר.</li>
<li><strong>ה-metric תקין, אבל ה-Pods ב-Pending.</strong> ה-HPA עשה את שלו, ואין מקום ב-cluster. זו בעיה של ה-node autoscaler.</li>
<li><strong>מישהו אחר שולט ב-replicas.</strong> כלי GitOps מחיל מחדש את <code>spec.replicas</code> מ-Git בכל sync ונלחם ב-HPA. מחק את <code>replicas</code> מה-manifest, או הגדר ל-Argo CD להתעלם ממנו.</li>
<li><strong>אתה בתוך ה-tolerance.</strong> 64% מול target של 65% לא יזיז כלום.</li>
</ol>
<p>כדי לתקן את הסיבה הראשונה צריך לבחור request לקונטיינר. איך יודעים מה המספר הנכון?</p>`
      }
    },
    {
      h: { en: "Sizing the Pods themselves: VPA, in-place resize and Goldilocks", he: "לקבוע את גודל ה-Pods עצמם: VPA, in-place resize ו-Goldilocks" },
      body: {
        en: `<p>You measure it, or let the <strong>Vertical Pod Autoscaler</strong> measure it for you. VPA is a separate add-on (recommender + updater + admission webhook). It looks at the real usage history, 8 days by default, and computes <code>target</code>, <code>lowerBound</code> and <code>upperBound</code> requests for each container. What it does with them depends on <code>updatePolicy.updateMode</code>:</p>
<ul>
<li><strong>Off</strong> only writes the recommendations into <code>status</code>. It's the safest mode, and perfect for rightsizing reports.</li>
<li><strong>Initial</strong> sets requests only when a Pod is created, and never touches running Pods.</li>
<li><strong>Recreate</strong> evicts Pods whose requests are far from the recommendation, while respecting PDBs. The old <code>Auto</code> value behaves like this and is deprecated.</li>
<li><strong>InPlaceOrRecreate</strong>, in newer VPA versions, resizes running Pods in place. It uses the Kubernetes <strong>in-place Pod resize</strong> feature (beta and on by default in 1.33, GA in 1.35), and falls back to eviction when the node has no room.</li>
</ul>
<p>In-place resize also works without a VPA. You patch the <code>resize</code> subresource of a running Pod:</p>
<pre>kubectl patch pod api-7d9f-xk2p --subresource resize --patch \\
  '{"spec":{"containers":[{"name":"api","resources":{"requests":{"cpu":"800m"},"limits":{"cpu":"1500m"}}}]}}'
# container spec: resizePolicy: [{resourceName: memory, restartPolicy: RestartContainer}]</pre>
<p>The CPU changes with no restart. The <code>resizePolicy</code> in the last line is for memory, because many applications read their memory limit only once, when they start.</p>
<p>Now to the colleague's VPA from the beginning. <strong>Never run VPA (Recreate/InPlace) and HPA on the same CPU or memory metric.</strong> The HPA target is a % of requests, and VPA changes the requests. So VPA raises requests → the utilization % drops → HPA removes Pods → each Pod is busier → VPA raises again. They chase each other. The safe combinations are an HPA on RPS or queue lag with a VPA on CPU/memory, or a VPA in <code>Off</code> mode that gives recommendations to people.</p>
<p><strong>Goldilocks</strong> (by Fairwinds) automates that second option. Label a namespace with <code>goldilocks.fairwinds.com/enabled=true</code>, and it creates an Off-mode VPA for every Deployment and shows a dashboard of recommended requests and limits per container.</p>
<p>So both mysteries had the same root: <em>requests</em>. A missing request made the percentage unknown, and a moving request made it meaningless. Let the HPA count Pods while the VPA sizes them.</p>
<p>If your real signal is a queue, continue to <a href="#/lesson/k8s-keda">KEDA</a>. To see how requests turn into money, continue to <a href="#/lesson/k8s-cost">Kubernetes cost</a>.</p>`,
        he: `<p>מודדים, או נותנים ל-<strong>Vertical Pod Autoscaler</strong> למדוד בשבילך. VPA הוא add-on נפרד (recommender + updater + admission webhook). הוא מסתכל על היסטוריית השימוש האמיתית, 8 ימים כברירת מחדל, ומחשב <code>target</code>, <code>lowerBound</code> ו-<code>upperBound</code> של requests לכל קונטיינר. מה הוא עושה איתם תלוי ב-<code>updatePolicy.updateMode</code>:</p>
<ul>
<li><strong>Off</strong> רק כותב את ההמלצות ל-<code>status</code>. זה המצב הכי בטוח, והוא מושלם לדוחות rightsizing.</li>
<li><strong>Initial</strong> קובע requests רק כש-Pod נוצר, ואף פעם לא נוגע ב-Pods שרצים.</li>
<li><strong>Recreate</strong> עושה evict ל-Pods שה-requests שלהם רחוקים מההמלצה, תוך כיבוד PDBs. הערך הישן <code>Auto</code> מתנהג כמוהו והוא deprecated.</li>
<li><strong>InPlaceOrRecreate</strong>, בגרסאות VPA חדשות, משנה גודל ל-Pods בזמן שהם רצים. הוא משתמש בפיצ'ר <strong>in-place Pod resize</strong> של Kubernetes (beta ופעיל כברירת מחדל ב-1.33, GA ב-1.35), וחוזר ל-eviction כשאין מקום ב-node.</li>
</ul>
<p>אפשר להשתמש ב-in-place resize גם בלי VPA. עושים patch ל-subresource בשם <code>resize</code> של Pod שרץ:</p>
<pre>kubectl patch pod api-7d9f-xk2p --subresource resize --patch \\
  '{"spec":{"containers":[{"name":"api","resources":{"requests":{"cpu":"800m"},"limits":{"cpu":"1500m"}}}]}}'
# container spec: resizePolicy: [{resourceName: memory, restartPolicy: RestartContainer}]</pre>
<p>ה-CPU משתנה בלי restart. ה-<code>resizePolicy</code> בשורה האחרונה נועד ל-memory, כי הרבה אפליקציות קוראות את ה-memory limit שלהן רק פעם אחת, בעלייה.</p>
<p>ועכשיו ל-VPA שנוסף בהתחלה. <strong>אף פעם אל תריץ VPA (Recreate/InPlace) ו-HPA על אותו metric של CPU או memory.</strong> ה-target של ה-HPA הוא אחוז מה-requests, ו-VPA משנה את ה-requests. לכן VPA מעלה requests ← אחוז ה-utilization יורד ← HPA מוריד Pods ← כל Pod עמוס יותר ← VPA מעלה שוב. הם רודפים אחד אחרי השני. השילובים הבטוחים הם HPA לפי RPS או queue lag ביחד עם VPA על CPU/memory, או VPA במצב <code>Off</code> שנותן המלצות לבני אדם.</p>
<p>את האפשרות השנייה עושה אוטומטית <strong>Goldilocks</strong> (של Fairwinds). שמים על namespace את ה-label <code>goldilocks.fairwinds.com/enabled=true</code>, והוא יוצר VPA במצב Off לכל Deployment ומציג dashboard עם requests ו-limits מומלצים לכל קונטיינר.</p>
<p>אז לשתי התעלומות היה אותו שורש: ה-<em>requests</em>. request חסר הפך את האחוז ללא ידוע, ו-request שזז הפך אותו לחסר משמעות. תן ל-HPA לספור Pods בזמן שה-VPA קובע את גודלם.</p>
<p>אם האות האמיתי שלך הוא תור, המשך אל השיעור על <a href="#/lesson/k8s-keda">KEDA</a>. כדי לראות איך requests הופכים לכסף, המשך אל <a href="#/lesson/k8s-cost">עלויות ב-Kubernetes</a>.</p>`
      }
    }
  ],
  diagram: `             every 15s
 metrics-server ----metrics.k8s.io----+
 prometheus-adapter --custom.metrics--+--> HPA controller
 KEDA ------------external.metrics----+     |
                                            | per metric:
                                            |  ceil(replicas x current/target)
                                            |  take MAX over metrics
                                            |  skip if |ratio-1| <= 0.1
                                            |  clamp [min,max]
                                            |  behavior: window + policies
                                            v
                                     Deployment /scale

 VPA:  usage history --> recommender --> target requests
                         updater: Off | Initial | Recreate | InPlaceOrRecreate

 DON'T:  HPA(cpu %) <--fights--> VPA(cpu requests)
 DO:     HPA(rps / lag)  +  VPA(cpu, memory)`,
  handsOn: [
    { cmd: "kubectl get hpa -A -o wide", what: { en: "Every HPA with current vs target metrics, min/max and replicas — spot &lt;unknown&gt; targets fast.", he: "כל ה-HPAs עם metrics נוכחי מול target, min/max ו-replicas – למצוא מהר targets של &lt;unknown&gt;." } },
    { cmd: "kubectl describe hpa api", what: { en: "Read AbleToScale / ScalingActive / ScalingLimited conditions and recent scaling events with their reasons.", he: "לקרוא את ה-conditions AbleToScale / ScalingActive / ScalingLimited ואת אירועי ה-scaling האחרונים עם הסיבות." } },
    { cmd: "kubectl get apiservices | grep -E 'metrics.k8s.io|custom.metrics|external.metrics'", what: { en: "Check that the metrics APIs exist and are Available, and which service backs each one.", he: "לבדוק שה-metrics APIs קיימים ו-Available, ואיזה service עומד מאחורי כל אחד." } },
    { cmd: "kubectl get --raw /apis/custom.metrics.k8s.io/v1beta1/namespaces/default/pods/*/http_requests_per_second | jq .", what: { en: "Query a custom metric the same way the HPA does, to verify prometheus-adapter rules.", he: "לשאול custom metric בדיוק כמו ה-HPA, כדי לוודא שה-rules של prometheus-adapter עובדים." } },
    { cmd: "kubectl autoscale deployment api --cpu-percent=65 --min=4 --max=60", what: { en: "Create a basic CPU HPA imperatively (then export with -o yaml and add behavior).", he: "ליצור HPA בסיסי לפי CPU בצורה אימפרטיבית (ואז לייצא עם -o yaml ולהוסיף behavior)." } },
    { cmd: "kubectl get vpa api -o jsonpath='{.status.recommendation.containerRecommendations}' | jq .", what: { en: "Print VPA's target / lowerBound / upperBound requests per container.", he: "להדפיס את ה-target / lowerBound / upperBound של VPA לכל קונטיינר." } },
    { cmd: "kubectl label namespace shop goldilocks.fairwinds.com/enabled=true", what: { en: "Turn on Goldilocks recommendations (Off-mode VPAs) for every workload in a namespace.", he: "להפעיל המלצות Goldilocks (VPAs במצב Off) לכל ה-workloads ב-namespace." } },
    { cmd: "kubectl get pod api-7d9f-xk2p -o jsonpath='{.status.containerStatuses[0].resources}'", what: { en: "See the resources actually applied to a running container — differs from spec during an in-place resize.", he: "לראות את המשאבים שבאמת מוחלים על קונטיינר שרץ – שונה מה-spec בזמן in-place resize." } }
  ],
  mnemonic: {
    en: "\"Ceil, Max, Clamp, Calm\": ceil(replicas × current/target) per metric, take the Max, Clamp to min/max, Calm it with behavior. And: HPA counts Pods, VPA sizes Pods — never let them argue about CPU.",
    he: "\"עיגול, מקסימום, חיתוך, הרגעה\": ceil(replicas × current/target) לכל metric, לוקחים מקסימום, חותכים ל-min/max ומרגיעים עם behavior. ו: HPA סופר Pods, VPA מודד Pods – אסור לתת להם להתווכח על CPU."
  },
  pitfalls: [
    { en: "A sidecar without CPU requests (service mesh proxy, log shipper) breaks Resource CPU utilization for the whole Pod → &lt;unknown&gt;. Use ContainerResource or set sidecar requests.", he: "Sidecar בלי CPU requests (proxy של service mesh, log shipper) שובר את ה-CPU utilization מסוג Resource לכל ה-Pod ← &lt;unknown&gt;. משתמשים ב-ContainerResource או נותנים requests ל-sidecar." },
    { en: "Keeping spec.replicas in the Deployment manifest managed by GitOps. Every sync resets the count and fights the HPA. Remove the field once an HPA exists.", he: "להשאיר spec.replicas ב-manifest של Deployment שמנוהל ב-GitOps. כל sync מאפס את המספר ונלחם ב-HPA. מוחקים את השדה ברגע שיש HPA." },
    { en: "Setting a 90% CPU target. New Pods need 1-3 minutes to absorb load, so you're saturated before help arrives. 50-70% leaves headroom for the reaction time.", he: "לשים target של 90% CPU. Pods חדשים צריכים 1-3 דקות עד שהם סופגים עומס, אז אתה רווי לפני שהעזרה מגיעה. 50-70% משאיר מרווח לזמן התגובה." },
    { en: "VPA in Recreate mode on a single-replica Deployment without a PDB: every recommendation change is a full outage while the Pod restarts.", he: "VPA במצב Recreate על Deployment עם replica אחד ובלי PDB: כל שינוי בהמלצה הוא השבתה מלאה בזמן שה-Pod עולה מחדש." }
  ],
  interview: [
    {
      q: { en: "Explain the HPA algorithm and how scale-down is protected from flapping.", he: "תסביר את האלגוריתם של HPA ואיך scale-down מוגן מתנודות." },
      a: { en: "Every 15s, for each metric: desired = ceil(current replicas × current value / target value); with multiple metrics take the max; ignore changes within 10% tolerance; clamp to min/max. Flapping is prevented by the scale-down stabilization window (default 300s): the HPA uses the highest recommendation seen in that window, so short dips don't remove Pods. Scaling policies further cap the rate, e.g. at most 10% of Pods per minute.", he: "כל 15 שניות, לכל metric: desired = ceil(replicas נוכחי × ערך נוכחי / ערך target). עם כמה metrics לוקחים מקסימום, מתעלמים משינויים בתוך tolerance של 10%, וחותכים ל-min/max. תנודות נמנעות ע\"י ה-stabilization window של scale-down (ברירת מחדל 300 שניות): ה-HPA לוקח את ההמלצה הגבוהה ביותר בחלון, כך שירידות קצרות לא מורידות Pods. Scaling policies מגבילים עוד יותר את הקצב, למשל עד 10% מה-Pods לדקה." }
    },
    {
      q: { en: "Can you use VPA and HPA together?", he: "אפשר להשתמש ב-VPA ו-HPA ביחד?" },
      a: { en: "Not on the same resource metric. HPA's CPU target is a percentage of requests and VPA changes requests, so they create a feedback loop. Safe patterns: HPA on a custom/external metric (RPS, queue lag) with VPA managing CPU/memory requests; or VPA in Off mode (or Goldilocks) only for recommendations that you apply via Git. With in-place resize GA, InPlaceOrRecreate makes VPA far less disruptive, but the conflict rule still holds.", he: "לא על אותו resource metric. ה-target של HPA ל-CPU הוא אחוז מה-requests, ו-VPA משנה את ה-requests, אז נוצר feedback loop. דפוסים בטוחים: HPA לפי custom/external metric (RPS, queue lag) ו-VPA שמנהל requests של CPU/memory; או VPA במצב Off (או Goldilocks) רק בשביל המלצות שמחילים דרך Git. עם in-place resize ב-GA, מצב InPlaceOrRecreate הופך את VPA להרבה פחות מפריע, אבל חוק ההתנגשות עדיין בתוקף." }
    },
    {
      q: { en: "kubectl get hpa shows &lt;unknown&gt; for CPU. What do you check?", he: "kubectl get hpa מראה &lt;unknown&gt; ב-CPU. מה בודקים?" },
      a: { en: "describe the HPA and read ScalingActive's message. Typical causes: a container without CPU requests (often an injected sidecar), metrics-server down or its APIService unavailable (kubectl top pods fails), Pods not Ready yet, or a wrong scaleTargetRef/selector. Fix requests or switch to ContainerResource; fix metrics-server.", he: "describe ל-HPA וקוראים את ההודעה של ScalingActive. סיבות נפוצות: קונטיינר בלי CPU requests (הרבה פעמים sidecar שהוזרק), metrics-server למטה או שה-APIService שלו לא זמין (kubectl top pods נכשל), Pods שעוד לא Ready, או scaleTargetRef/selector לא נכון. מתקנים requests או עוברים ל-ContainerResource, ומתקנים את metrics-server." }
    }
  ],
  quiz: [
    {
      q: { en: "4 replicas, average CPU 150% of requests, target 50%. What does HPA want?", he: "4 replicas, ממוצע CPU של 150% מה-requests, target של 50%. מה ה-HPA ירצה?" },
      options: [
        { en: "12", he: "12" },
        { en: "8", he: "8" },
        { en: "6", he: "6" },
        { en: "16", he: "16" }
      ],
      answer: 0,
      explain: { en: "ceil(4 × 150/50) = 12, subject to maxReplicas and the scale-up policies (default allows doubling or +4 every 15s, so it may take a few cycles).", he: "ceil(4 × 150/50) = 12, בכפוף ל-maxReplicas ול-scale-up policies (ברירת המחדל מרשה הכפלה או +4 כל 15 שניות, אז זה יכול לקחת כמה סבבים)." }
    },
    {
      q: { en: "What does scaleDown.stabilizationWindowSeconds: 600 do?", he: "מה עושה scaleDown.stabilizationWindowSeconds: 600?" },
      options: [
        { en: "Waits 600s after every scale-up before any scale-down is allowed", he: "מחכה 600 שניות אחרי כל scale-up לפני שמותר scale-down" },
        { en: "Scales down using the highest recommendation computed in the last 10 minutes", he: "עושה scale-down לפי ההמלצה הגבוהה ביותר שחושבה ב-10 הדקות האחרונות" },
        { en: "Removes at most 600 Pods per window", he: "מוריד עד 600 Pods לכל חלון" },
        { en: "Polls metrics every 600s", he: "בודק metrics כל 600 שניות" }
      ],
      answer: 1,
      explain: { en: "The stabilization window is a rolling look-back: for scale-down the HPA picks the max recommendation in the window, so replicas only drop after load has stayed low for the whole window.", he: "ה-stabilization window הוא מבט לאחור מתגלגל: ב-scale-down ה-HPA בוחר את ההמלצה המקסימלית בחלון, כך שה-replicas יורדים רק אחרי שהעומס נשאר נמוך לאורך כל החלון." }
    },
    {
      q: { en: "Which VPA mode never changes running or new Pods?", he: "איזה מצב של VPA אף פעם לא משנה Pods שרצים או חדשים?" },
      options: [
        { en: "Initial", he: "Initial" },
        { en: "Recreate", he: "Recreate" },
        { en: "Off", he: "Off" },
        { en: "InPlaceOrRecreate", he: "InPlaceOrRecreate" }
      ],
      answer: 2,
      explain: { en: "Off only publishes recommendations in status. Initial applies them to new Pods, Recreate evicts, InPlaceOrRecreate resizes live Pods.", he: "Off רק מפרסם המלצות ב-status. Initial מחיל אותן על Pods חדשים, Recreate עושה evict, ו-InPlaceOrRecreate משנה גודל ל-Pods חיים." }
    },
    {
      q: { en: "HPA on CPU shows <unknown>; kubectl top pods works fine. Most likely cause?", he: "HPA לפי CPU מראה <unknown>, ו-kubectl top pods עובד מצוין. מה הסיבה הסבירה?" },
      options: [
        { en: "metrics-server is down", he: "metrics-server למטה" },
        { en: "A container in the Pod (e.g. a sidecar) has no CPU request", he: "לקונטיינר ב-Pod (למשל sidecar) אין CPU request" },
        { en: "maxReplicas reached", he: "הגענו ל-maxReplicas" },
        { en: "The stabilization window is too long", he: "ה-stabilization window ארוך מדי" }
      ],
      answer: 1,
      explain: { en: "top working proves metrics-server is fine. Utilization needs requests for every container; a sidecar without them makes the percentage uncomputable. maxReplicas shows as ScalingLimited, not <unknown>.", he: "זה ש-top עובד מוכיח ש-metrics-server תקין. Utilization צריך requests לכל קונטיינר, ו-sidecar בלי requests הופך את האחוז לבלתי ניתן לחישוב. maxReplicas מופיע כ-ScalingLimited, לא כ-<unknown>." }
    }
  ],
  playground: "scaling",
  related: ["k8s-autoscaling", "k8s-resources", "k8s-keda", "k8s-cost"]
});

// ---------------------------------------------------------------------------
// 23. Helm deep dive
// ---------------------------------------------------------------------------
window.INFRA.lessons.push({
  id: "k8s-helm-deep",
  track: "kubernetes",
  order: 23,
  icon: "⛵",
  level: 3,
  minutes: 19,
  title: { en: "Helm Deep Dive: Charts, Templating, Releases & Debugging", he: "Helm לעומק: Charts, Templating, Releases ודיבאג" },
  tldr: {
    en: "A chart is a Go-templated package of manifests; a release is one installed, versioned instance of it stored as a Secret — render it, diff it, upgrade atomically, and roll back by revision.",
    he: "Chart הוא חבילה של manifests עם Go templates. Release הוא מופע מותקן אחד שלו עם גרסאות, שנשמר כ-Secret – מרנדרים, עושים diff, משדרגים בצורה אטומית, ועושים rollback לפי revision."
  },
  intro: {
    en: `<p>It's release day. The CI job for <code>payments</code> looked stuck, so somebody cancelled it and pressed Run again. Now every run ends with the same line: <code>another operation (install/upgrade/rollback) is in progress</code>. Nothing is running. Who is holding the lock?</p>
<p>Helm keeps a record of everything it does, and that record is now stuck halfway. To fix it calmly you need to know what a release really is. In this lesson we'll open up a chart, write the templates you'll use every week, follow a release from install to rollback, and then come back to this error. You'll fix it with two commands, and know how to prevent it.</p>`,
    he: `<p>יום של release. ה-job ב-CI של <code>payments</code> נראה תקוע, אז מישהו ביטל אותו ולחץ שוב על Run. עכשיו כל ריצה מסתיימת באותה שורה: <code>another operation (install/upgrade/rollback) is in progress</code>. שום דבר לא רץ. אז מי מחזיק את הנעילה?</p>
<p>Helm רושם כל דבר שהוא עושה, והרישום הזה נתקע באמצע. כדי לתקן את זה ברוגע צריך להבין מה זה בעצם release. בשיעור הזה נפתח chart ונסתכל בפנים, נכתוב את ה-templates שתשתמש בהם כל שבוע, נעקוב אחרי release מההתקנה ועד ה-rollback, ואז נחזור לשגיאה. תתקן אותה בשתי פקודות, ותדע איך למנוע אותה.</p>`
  },
  analogy: {
    en: "A Helm chart is a recipe with blanks: 'add ___ cups of flour'. values.yaml is the default shopping list, your -f prod.yaml is the head chef's notes, and --set is a sticky note slapped on at the last second — the sticky note always wins. Every time you cook (install/upgrade), Helm photographs the dish and files it in a numbered album (release history), so 'make it like Tuesday's' is just helm rollback 7.",
    he: "Chart של Helm הוא מתכון עם חורים: 'להוסיף ___ כוסות קמח'. values.yaml הוא רשימת הקניות הדיפולטית, ה-<code>-f prod.yaml</code> שלך הוא ההערות של השף הראשי, ו-<code>--set</code> הוא פתק דביק שמדביקים ברגע האחרון – הפתק הדביק תמיד מנצח. בכל פעם שמבשלים (install/upgrade), Helm מצלם את המנה ומתייק אותה באלבום ממוספר (release history), אז 'תעשה כמו ביום שלישי' זה פשוט helm rollback 7."
  },
  sections: [
    {
      h: { en: "What's inside a chart", he: "מה יש בתוך chart" },
      body: {
        en: `<p>A chart is a folder with a fixed layout. You'll spend most of your time in <code>values.yaml</code> and <code>templates/</code>:</p>
<pre>payments/
├── Chart.yaml          # name, version (chart), appVersion (app), dependencies
├── Chart.lock          # pinned dependency versions (helm dependency update)
├── values.yaml         # defaults — the chart's public API
├── values.schema.json  # optional JSON Schema: helm fails fast on bad values
├── charts/             # vendored subcharts (.tgz)
├── templates/
│   ├── _helpers.tpl    # named templates (define), never rendered alone
│   ├── deployment.yaml
│   ├── service.yaml
│   ├── hpa.yaml
│   ├── tests/test-connection.yaml   # helm test
│   └── NOTES.txt       # printed after install: "your app is at ..."
└── .helmignore</pre>
<p>The file that describes the package is <code>Chart.yaml</code>. It has two version fields, and people mix them up:</p>
<pre># Chart.yaml
apiVersion: v2
name: payments
version: 1.14.2        # bump on ANY chart change (SemVer)
appVersion: "3.8.0"    # the app image version; informational / default tag
type: application      # or "library" (only helpers, no manifests)
dependencies:
  - name: postgresql
    version: "16.x.x"
    repository: oci://registry-1.docker.io/bitnamicharts
    condition: postgresql.enabled</pre>
<p><code>version</code> is the version of the <em>package</em>. Raise it whenever templates or defaults change. <code>appVersion</code> is the version of the software inside. Here the chart was changed many times (1.14.2) around the same application (3.8.0).</p>
<p>Treat <code>values.yaml</code> as an API contract with the people who install your chart: document every key, choose safe defaults, and add a <code>values.schema.json</code>. Then <code>replicaCount: "three"</code> fails at <code>helm install</code>, and not at 3 a.m.</p>
<blockquote>💡 Real world: Helm 4 (released in late 2025) still accepts charts written for API v2. It uses server-side apply for new installs and adds WebAssembly plugins. Most of this lesson applies to Helm 3 and 4 alike, but a few flags were renamed: <code>--atomic</code> → <code>--rollback-on-failure</code>, and <code>--force</code> → <code>--force-replace</code>.</blockquote>
<p>The values fill the blanks. Next, the templates that have them.</p>`,
        he: `<p>Chart הוא תיקייה עם מבנה קבוע. את רוב הזמן תבלה ב-<code>values.yaml</code> וב-<code>templates/</code>:</p>
<pre>payments/
├── Chart.yaml          # name, version (chart), appVersion (app), dependencies
├── Chart.lock          # pinned dependency versions (helm dependency update)
├── values.yaml         # defaults — the chart's public API
├── values.schema.json  # optional JSON Schema: helm fails fast on bad values
├── charts/             # vendored subcharts (.tgz)
├── templates/
│   ├── _helpers.tpl    # named templates (define), never rendered alone
│   ├── deployment.yaml
│   ├── service.yaml
│   ├── hpa.yaml
│   ├── tests/test-connection.yaml   # helm test
│   └── NOTES.txt       # printed after install: "your app is at ..."
└── .helmignore</pre>
<p>הקובץ שמתאר את החבילה הוא <code>Chart.yaml</code>. יש בו שני שדות של גרסה, ואנשים מתבלבלים ביניהם:</p>
<pre># Chart.yaml
apiVersion: v2
name: payments
version: 1.14.2        # bump on ANY chart change (SemVer)
appVersion: "3.8.0"    # the app image version; informational / default tag
type: application      # or "library" (only helpers, no manifests)
dependencies:
  - name: postgresql
    version: "16.x.x"
    repository: oci://registry-1.docker.io/bitnamicharts
    condition: postgresql.enabled</pre>
<p>השדה <code>version</code> הוא הגרסה של ה<em>חבילה</em>. מעלים אותו בכל שינוי ב-templates או ב-defaults. השדה <code>appVersion</code> הוא הגרסה של התוכנה שבפנים. כאן ה-chart השתנה הרבה פעמים (1.14.2) סביב אותה אפליקציה (3.8.0).</p>
<p>התייחס ל-<code>values.yaml</code> כמו לחוזה API עם מי שמתקין את ה-chart שלך: תעד כל key, בחר defaults בטוחים, והוסף <code>values.schema.json</code>. ככה <code>replicaCount: "three"</code> ייכשל ב-<code>helm install</code>, ולא ב-3 בלילה.</p>
<blockquote>💡 מהשטח: Helm 4 (יצא בסוף 2025) עדיין מקבל charts שנכתבו ל-API v2. הוא משתמש ב-server-side apply בהתקנות חדשות ומוסיף plugins ב-WebAssembly. רוב השיעור נכון גם ל-Helm 3 וגם ל-4, אבל כמה flags שינו שם: <code>--atomic</code> ← <code>--rollback-on-failure</code>, ו-<code>--force</code> ← <code>--force-replace</code>.</blockquote>
<p>אז ה-values הם מה שממלא את החורים. עכשיו נראה את ה-templates, שבהם נמצאים החורים.</p>`
      }
    },
    {
      h: { en: "The templating you'll actually use", he: "ה-templating שבאמת תשתמש בו" },
      body: {
        en: `<p>Helm templates are ordinary YAML with Go template expressions between <code>{{</code> and <code>}}</code>. This one example contains nearly everything you'll need. Read it once as YAML, and only then look at the expressions:</p>
<pre># templates/_helpers.tpl
{{- define "payments.labels" -}}
app.kubernetes.io/name: {{ .Chart.Name }}
app.kubernetes.io/instance: {{ .Release.Name }}
app.kubernetes.io/version: {{ .Chart.AppVersion | quote }}
{{- end }}

# templates/deployment.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: {{ .Release.Name }}-payments
  labels:
    {{- include "payments.labels" . | nindent 4 }}
spec:
  {{- if not .Values.autoscaling.enabled }}
  replicas: {{ .Values.replicaCount | default 2 }}
  {{- end }}
  template:
    metadata:
      annotations:
        checksum/config: {{ include (print $.Template.BasePath "/configmap.yaml") . | sha256sum }}
    spec:
      containers:
        - name: app
          image: "{{ .Values.image.repository }}:{{ .Values.image.tag | default .Chart.AppVersion }}"
          env:
            - name: DB_HOST
              value: {{ required "database.host is required" .Values.database.host | quote }}
            {{- range $k, $v := .Values.extraEnv }}
            - name: {{ $k }}
              value: {{ $v | quote }}
            {{- end }}
          resources:
            {{- toYaml .Values.resources | nindent 12 }}</pre>
<p>Start with the small dashes. <code>{{-</code> / <code>-}}</code> trim the whitespace to the left and to the right, and most Helm bugs are in fact whitespace bugs. For the same reason you'll see <code>nindent</code> everywhere. <strong>include</strong> renders a named template into a string, which you can pipe to <code>nindent</code> (with <code>template</code> you can't). <strong>toYaml | nindent N</strong> does the same with a whole sub-tree of the values.</p>
<p>Three functions protect you from bad input. <strong>required</strong> fails the rendering with a clear message, <strong>default</strong> fills in a fallback, and <strong>quote</strong> stops <code>"true"</code> or <code>"0123"</code> from turning into a boolean or a number.</p>
<p><strong>range</strong> goes over a list or a map. Inside it the dot <code>.</code> means the current item, so use <code>$</code> when you need the root context.</p>
<p>Finally, look at the <code>checksum/config</code> annotation. A Pod doesn't restart when its ConfigMap changes. With this hash of the ConfigMap inside the Pod template, a config change also changes the Pod, and that triggers a rollout.</p>
<p>The templates read <code>.Values</code>, and those can come from four places at once. Which one wins?</p>`,
        he: `<p>ה-templates של Helm הם YAML רגיל עם ביטויים של Go templates בין <code>{{</code> ל-<code>}}</code>. הדוגמה הזאת כוללת כמעט את כל מה שתצטרך. קרא אותה פעם אחת כ-YAML, ורק אחר כך הסתכל על הביטויים:</p>
<pre># templates/_helpers.tpl
{{- define "payments.labels" -}}
app.kubernetes.io/name: {{ .Chart.Name }}
app.kubernetes.io/instance: {{ .Release.Name }}
app.kubernetes.io/version: {{ .Chart.AppVersion | quote }}
{{- end }}

# templates/deployment.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: {{ .Release.Name }}-payments
  labels:
    {{- include "payments.labels" . | nindent 4 }}
spec:
  {{- if not .Values.autoscaling.enabled }}
  replicas: {{ .Values.replicaCount | default 2 }}
  {{- end }}
  template:
    metadata:
      annotations:
        checksum/config: {{ include (print $.Template.BasePath "/configmap.yaml") . | sha256sum }}
    spec:
      containers:
        - name: app
          image: "{{ .Values.image.repository }}:{{ .Values.image.tag | default .Chart.AppVersion }}"
          env:
            - name: DB_HOST
              value: {{ required "database.host is required" .Values.database.host | quote }}
            {{- range $k, $v := .Values.extraEnv }}
            - name: {{ $k }}
              value: {{ $v | quote }}
            {{- end }}
          resources:
            {{- toYaml .Values.resources | nindent 12 }}</pre>
<p>נתחיל מהמקפים הקטנים. <code>{{-</code> / <code>-}}</code> חותכים את ה-whitespace משמאל ומימין, ורוב הבאגים ב-Helm הם בעצם באגים של רווחים. מאותה סיבה תראה בכל מקום <code>nindent</code>. הפונקציה <strong>include</strong> מרנדרת named template למחרוזת שאפשר להעביר ב-pipe ל-<code>nindent</code> (עם <code>template</code> אי אפשר). הצירוף <strong>toYaml | nindent N</strong> עושה את אותו דבר עם תת-עץ שלם של values.</p>
<p>שלוש פונקציות מגינות עליך מקלט רע. <strong>required</strong> מכשילה את הרינדור עם הודעה ברורה, <strong>default</strong> נותנת ערך גיבוי, ו-<strong>quote</strong> מונעת מ-<code>"true"</code> או מ-<code>"0123"</code> להפוך לבוליאני או למספר.</p>
<p>הפונקציה <strong>range</strong> עוברת על list או map. בתוכה הנקודה <code>.</code> היא הפריט הנוכחי, ולכן כשצריך את ה-root context משתמשים ב-<code>$</code>.</p>
<p>ולסיום, הסתכל על ה-annotation בשם <code>checksum/config</code>. Pod לא עושה restart כשה-ConfigMap שלו משתנה. כשה-hash של ה-ConfigMap נמצא בתוך ה-Pod template, שינוי בקונפיגורציה משנה גם את ה-Pod, וזה מפעיל rollout.</p>
<p>ה-templates קוראים את <code>.Values</code>, ואלה יכולים להגיע מארבעה מקומות בבת אחת. מי מנצח?</p>`
      }
    },
    {
      h: { en: "Who wins, and what a release is", he: "מי מנצח, ומה זה בעצם release" },
      body: {
        en: `<p>The more specific source wins. From the lowest priority to the highest:</p>
<ol>
<li>the chart's <code>values.yaml</code>, and the defaults of its subcharts</li>
<li>values that a parent chart sets for a subchart (under the key <code>postgresql:</code>, or <code>global:</code>)</li>
<li><code>-f base.yaml -f prod.yaml</code>, in order, so <strong>the last file wins</strong></li>
<li><code>--set</code>, <code>--set-string</code>, <code>--set-file</code> and <code>--set-json</code>, the highest</li>
</ol>
<p>Maps are merged deeply, but <strong>lists are replaced</strong> as a whole. If you set a key to <code>null</code>, you delete the default.</p>
<p>Now let's follow one release. The first command is the only one you need in CI:</p>
<pre>helm upgrade --install payments ./payments \\
  -n payments --create-namespace \\
  -f values/base.yaml -f values/prod.yaml \\
  --set image.tag=3.8.1 \\
  --atomic --wait --timeout 10m \\
  --history-max 20

helm history payments -n payments
REVISION  UPDATED                   STATUS      CHART           APP VERSION  DESCRIPTION
11        Mon Nov 10 09:12:03 2026  superseded  payments-1.14.1 3.8.0        Upgrade complete
12        Wed Nov 12 14:40:51 2026  deployed    payments-1.14.2 3.8.1        Upgrade complete

helm rollback payments 11 -n payments --wait     # creates revision 13 = copy of 11
helm uninstall payments -n payments --keep-history</pre>
<p><code>upgrade --install</code> is idempotent: it installs the first time and upgrades after that. <code>--wait</code> blocks until the Deployments are available. <code>--atomic</code> (in Helm 4: <code>--rollback-on-failure</code>) also rolls back by itself if that wait times out.</p>
<p>And here's the answer to "what is a release?". Each revision is stored as a Secret in the release's namespace, with a name like <code>sh.helm.release.v1.payments.v12</code> (gzipped and base64). There is no server and no database. <code>--history-max</code> limits how many are kept (default 10).</p>
<p>And a rollback never goes "back in time". It takes the content of revision 11 and creates revision 13 from it.</p>
<p>Some steps don't belong to this list of manifests at all. A database migration must run <em>before</em> the new version.</p>`,
        he: `<p>המקור הספציפי יותר מנצח. מהעדיפות הנמוכה לגבוהה:</p>
<ol>
<li>ה-<code>values.yaml</code> של ה-chart, וה-defaults של ה-subcharts שלו</li>
<li>values שה-parent chart קובע ל-subchart (תחת key כמו <code>postgresql:</code>, או <code>global:</code>)</li>
<li><code>-f base.yaml -f prod.yaml</code>, לפי הסדר, כך ש<strong>הקובץ האחרון מנצח</strong></li>
<li><code>--set</code>, <code>--set-string</code>, <code>--set-file</code> ו-<code>--set-json</code>, הגבוהים ביותר</li>
</ol>
<p>Maps מתמזגים לעומק, אבל <strong>lists מוחלפים</strong> בשלמותם. אם שמים <code>null</code> על key, מוחקים את ה-default.</p>
<p>עכשיו נעקוב אחרי release אחד. הפקודה הראשונה היא היחידה שצריך ב-CI:</p>
<pre>helm upgrade --install payments ./payments \\
  -n payments --create-namespace \\
  -f values/base.yaml -f values/prod.yaml \\
  --set image.tag=3.8.1 \\
  --atomic --wait --timeout 10m \\
  --history-max 20

helm history payments -n payments
REVISION  UPDATED                   STATUS      CHART           APP VERSION  DESCRIPTION
11        Mon Nov 10 09:12:03 2026  superseded  payments-1.14.1 3.8.0        Upgrade complete
12        Wed Nov 12 14:40:51 2026  deployed    payments-1.14.2 3.8.1        Upgrade complete

helm rollback payments 11 -n payments --wait     # creates revision 13 = copy of 11
helm uninstall payments -n payments --keep-history</pre>
<p>הפקודה <code>upgrade --install</code> היא אידמפוטנטית: בפעם הראשונה היא מתקינה, ואחר כך היא משדרגת. <code>--wait</code> מחכה עד שה-Deployments זמינים. <code>--atomic</code> (ב-Helm 4: <code>--rollback-on-failure</code>) גם עושה rollback לבד אם ההמתנה נגמרה ב-timeout.</p>
<p>והנה התשובה לשאלה "מה זה release?". כל revision נשמר כ-Secret ב-namespace של ה-release, עם שם כמו <code>sh.helm.release.v1.payments.v12</code> (gzip ו-base64). אין שרת ואין מסד נתונים. <code>--history-max</code> מגביל כמה נשמרים (ברירת מחדל 10).</p>
<p>גם rollback לא "חוזר בזמן". הוא לוקח את התוכן של revision 11 ויוצר ממנו את revision 13.</p>
<p>יש צעדים שבכלל לא שייכים לרשימת ה-manifests הזאת. migration של מסד הנתונים חייב לרוץ <em>לפני</em> הגרסה החדשה.</p>`
      }
    },
    {
      h: { en: "Before and around the upgrade: hooks, dependencies and OCI registries", he: "לפני ה-upgrade ומסביבו: hooks, dependencies ו-OCI registries" },
      body: {
        en: `<p>For that, Helm has <strong>hooks</strong>. A hook is a normal manifest with an annotation that tells Helm to run it at a certain moment, and not as part of the release. This Job runs the migration before every install and upgrade:</p>
<pre>apiVersion: batch/v1
kind: Job
metadata:
  name: payments-db-migrate
  annotations:
    "helm.sh/hook": pre-upgrade,pre-install
    "helm.sh/hook-weight": "-5"                     # lower runs first
    "helm.sh/hook-delete-policy": before-hook-creation,hook-succeeded
spec:
  backoffLimit: 0
  template:
    spec:
      restartPolicy: Never
      containers: [ { name: migrate, image: "ghcr.io/acme/payments:3.8.1", args: ["migrate", "up"] } ]</pre>
<p>Helm waits for the Job to complete. If a pre-upgrade hook fails, the upgrade fails before any manifest of the application has changed, and that's exactly what you want from a broken migration. The available moments are <code>pre/post-install</code>, <code>pre/post-upgrade</code>, <code>pre/post-delete</code>, <code>pre/post-rollback</code> and <code>test</code>.</p>
<p>One thing to know: hook resources are <em>not</em> tracked as part of the release, so <code>helm uninstall</code> leaves them behind. If you don't set a delete policy, Helm uses <code>before-hook-creation</code>, which deletes the previous Job just before it creates the next one. If the name changes in every release, nothing cleans up, and old Jobs pile up. The policy in our example also deletes the Job after it succeeds.</p>
<p>What about software your chart needs, such as a database? <strong>Dependencies</strong> are declared in Chart.yaml. <code>helm dependency update</code> downloads them into <code>charts/</code> and writes <code>Chart.lock</code>. You turn them on and off with <code>condition</code>, pass values under the subchart's name, and share values through <code>global:</code>.</p>
<p>When the chart is ready, you publish it. Today that usually means an <strong>OCI registry</strong>, the same ECR/ACR/GAR/GHCR/Harbor you already use for images:</p>
<pre>helm package ./payments                         # payments-1.14.2.tgz
helm push payments-1.14.2.tgz oci://ghcr.io/acme/charts
helm upgrade --install payments oci://ghcr.io/acme/charts/payments --version 1.14.2
helm show values oci://ghcr.io/acme/charts/payments --version 1.14.2</pre>
<p>The third command installs directly from the registry, without <code>helm repo add</code>. Now back to the pipeline that's stuck.</p>`,
        he: `<p>בשביל זה יש ב-Helm <strong>hooks</strong>. ה-hook הוא manifest רגיל עם annotation שאומר ל-Helm להריץ אותו ברגע מסוים, ולא כחלק מה-release. ה-Job הזה מריץ את ה-migration לפני כל install ו-upgrade:</p>
<pre>apiVersion: batch/v1
kind: Job
metadata:
  name: payments-db-migrate
  annotations:
    "helm.sh/hook": pre-upgrade,pre-install
    "helm.sh/hook-weight": "-5"                     # lower runs first
    "helm.sh/hook-delete-policy": before-hook-creation,hook-succeeded
spec:
  backoffLimit: 0
  template:
    spec:
      restartPolicy: Never
      containers: [ { name: migrate, image: "ghcr.io/acme/payments:3.8.1", args: ["migrate", "up"] } ]</pre>
<p>Helm מחכה שה-Job יסתיים. אם hook של pre-upgrade נכשל, ה-upgrade נכשל לפני שאף manifest של האפליקציה השתנה, וזה בדיוק מה שרוצים מ-migration שבור. הרגעים האפשריים הם <code>pre/post-install</code>, <code>pre/post-upgrade</code>, <code>pre/post-delete</code>, <code>pre/post-rollback</code> ו-<code>test</code>.</p>
<p>דבר אחד שחשוב לדעת: משאבי hook <em>לא</em> נספרים כחלק מה-release, ולכן <code>helm uninstall</code> משאיר אותם מאחור. אם לא מגדירים delete policy, Helm משתמש ב-<code>before-hook-creation</code>, שמוחק את ה-Job הקודם רגע לפני שהוא יוצר את הבא. אם השם משתנה בכל release, אף אחד לא מנקה, ו-Jobs ישנים נערמים. ה-policy בדוגמה שלנו מוחק את ה-Job גם אחרי הצלחה.</p>
<p>ומה עם תוכנה שה-chart שלך צריך, למשל מסד נתונים? את ה-<strong>dependencies</strong> מגדירים ב-Chart.yaml. הפקודה <code>helm dependency update</code> מורידה אותם ל-<code>charts/</code> וכותבת <code>Chart.lock</code>. מדליקים ומכבים אותם עם <code>condition</code>, מעבירים values תחת השם של ה-subchart, ומשתפים values דרך <code>global:</code>.</p>
<p>כשה-chart מוכן, מפרסמים אותו. היום זה אומר בדרך כלל <strong>OCI registry</strong>, אותם ECR/ACR/GAR/GHCR/Harbor שכבר משמשים אותך ל-images:</p>
<pre>helm package ./payments                         # payments-1.14.2.tgz
helm push payments-1.14.2.tgz oci://ghcr.io/acme/charts
helm upgrade --install payments oci://ghcr.io/acme/charts/payments --version 1.14.2
helm show values oci://ghcr.io/acme/charts/payments --version 1.14.2</pre>
<p>הפקודה השלישית מתקינה ישירות מה-registry, בלי <code>helm repo add</code>. ועכשיו נחזור ל-pipeline התקוע.</p>`
      }
    },
    {
      h: { en: "\"Another operation is in progress\", and how to catch problems earlier", he: "התקלה \"another operation is in progress\", ואיך לתפוס בעיות מוקדם יותר" },
      body: {
        en: `<p><strong>"Error: UPGRADE FAILED: another operation (install/upgrade/rollback) is in progress"</strong> means that a previous run was killed in the middle: a cancelled CI job, or a timeout. It never got to update its own record, so the Secret of the latest revision still says <code>pending-upgrade</code> or <code>pending-install</code>. Helm treats that status as a lock. You release it by rolling back to the last good revision:</p>
<pre>helm history payments -n payments           # last row: pending-upgrade
helm rollback payments &lt;last-deployed-rev&gt; -n payments
# if there is no good revision (stuck first install):
kubectl delete secret -n payments sh.helm.release.v1.payments.v13   # the pending one only</pre>
<p>In our story, the first two commands are enough. The last one is only for a first install that got stuck, where there's nothing to roll back to. Delete only the pending Secret, because the others are your history.</p>
<p>Before you touch the cluster, climb this <strong>debug ladder</strong>, from the cheapest check to the most precise:</p>
<ol>
<li><code>helm lint ./payments -f values/prod.yaml</code> checks syntax, schema and best practices.</li>
<li><code>helm template payments ./payments -f values/prod.yaml --debug</code> renders locally, without a cluster. Add <code>--show-only templates/deployment.yaml</code> to focus on one file.</li>
<li><code>helm upgrade --install ... --dry-run=server</code> renders <em>and</em> validates against the live API server. Do the CRDs exist? Do the admission webhooks agree? <code>lookup</code> works here too.</li>
<li><code>helm diff upgrade payments ./payments -f values/prod.yaml</code> (the helm-diff plugin) shows the exact change that a PR would make. Put it in CI.</li>
<li><code>helm get manifest|values|hooks payments --revision 12</code> shows what was <em>actually</em> applied.</li>
</ol>
<p>When you have many releases, <strong>helmfile</strong> manages them declaratively. One <code>helmfile.yaml</code> lists the releases, repos, values per environment and dependencies (<code>needs:</code>), and <code>helmfile diff</code> / <code>helmfile apply</code> run only what changed. It's great for installing the add-ons of a new cluster (ingress, cert-manager, KEDA, Karpenter), although many teams now let Argo CD do that.</p>
<p>Why not just use Kustomize? They solve different problems:</p>
<table>
<tr><th></th><th>Helm</th><th>Kustomize</th></tr>
<tr><td>Model</td><td>Templates + values</td><td>Plain YAML + overlays/patches</td></tr>
<tr><td>Packaging & versions</td><td>Yes (charts, OCI, SemVer)</td><td>No (git refs)</td></tr>
<tr><td>Release state / rollback</td><td>Yes (Secrets, history)</td><td>No (kubectl/GitOps does it)</td></tr>
<tr><td>Best for</td><td>Distributing software to others</td><td>Tweaking your own manifests per env</td></tr>
</table>
<p>You can also combine them. Argo CD and <code>kustomize --enable-helm</code> can render a chart and then patch it.</p>
<p>So who was holding the lock? One Secret with the status <code>pending-upgrade</code>. If you remember one thing, let it be that: a release is a list of numbered Secrets, and install, upgrade and rollback all add to that list. From here, continue to <a href="#/lesson/k8s-argocd">Argo CD</a>, which renders the same charts but keeps its history in Git.</p>`,
        he: `<p>השגיאה <code>Error: UPGRADE FAILED: another operation (install/upgrade/rollback) is in progress</code> אומרת שריצה קודמת נהרגה באמצע: job ב-CI שבוטל, או timeout. היא לא הספיקה לעדכן את הרישום שלה, ולכן ב-Secret של ה-revision האחרון עדיין כתוב <code>pending-upgrade</code> או <code>pending-install</code>. Helm מתייחס לסטטוס הזה כמו לנעילה. משחררים אותה בעזרת rollback ל-revision התקין האחרון:</p>
<pre>helm history payments -n payments           # last row: pending-upgrade
helm rollback payments &lt;last-deployed-rev&gt; -n payments
# if there is no good revision (stuck first install):
kubectl delete secret -n payments sh.helm.release.v1.payments.v13   # the pending one only</pre>
<p>בסיפור שלנו שתי הפקודות הראשונות מספיקות. האחרונה מיועדת רק להתקנה ראשונה שנתקעה, כשאין לאן לחזור. מחק רק את ה-Secret של ה-pending. כל השאר הם ההיסטוריה שלך.</p>
<p>לפני שנוגעים ב-cluster, טפס על <strong>סולם הדיבאג</strong> הזה, מהבדיקה הזולה למדויקת:</p>
<ol>
<li><code>helm lint ./payments -f values/prod.yaml</code> בודק syntax, schema ו-best practices.</li>
<li><code>helm template payments ./payments -f values/prod.yaml --debug</code> מרנדר מקומית, בלי cluster. הוסף <code>--show-only templates/deployment.yaml</code> כדי להתמקד בקובץ אחד.</li>
<li><code>helm upgrade --install ... --dry-run=server</code> מרנדר <em>וגם</em> עושה ולידציה מול ה-API server החי. ה-CRDs קיימים? ה-admission webhooks מסכימים? גם <code>lookup</code> עובד כאן.</li>
<li><code>helm diff upgrade payments ./payments -f values/prod.yaml</code> (ה-plugin של helm-diff) מראה את השינוי המדויק ש-PR יעשה. שים אותו ב-CI.</li>
<li><code>helm get manifest|values|hooks payments --revision 12</code> מראה מה <em>באמת</em> הוחל.</li>
</ol>
<p>כשיש לך הרבה releases, <strong>helmfile</strong> מנהל אותם בצורה דקלרטיבית. קובץ <code>helmfile.yaml</code> אחד מגדיר את ה-releases, ה-repos, ה-values לכל סביבה והתלויות (<code>needs:</code>), ו-<code>helmfile diff</code> / <code>helmfile apply</code> מריצים רק את מה שהשתנה. הוא מצוין להתקנת ה-add-ons של cluster חדש (ingress, cert-manager, KEDA, Karpenter), אם כי היום הרבה צוותים נותנים ל-Argo CD לעשות את זה.</p>
<p>ולמה לא להשתמש פשוט ב-Kustomize? הם פותרים בעיות שונות:</p>
<table>
<tr><th></th><th>Helm</th><th>Kustomize</th></tr>
<tr><td>מודל</td><td>Templates + values</td><td>YAML רגיל + overlays/patches</td></tr>
<tr><td>אריזה וגרסאות</td><td>כן (charts, OCI, SemVer)</td><td>לא (git refs)</td></tr>
<tr><td>State של release / rollback</td><td>כן (Secrets, history)</td><td>לא (kubectl/GitOps עושים את זה)</td></tr>
<tr><td>הכי מתאים ל</td><td>להפיץ תוכנה לאחרים</td><td>להתאים manifests שלך לכל סביבה</td></tr>
</table>
<p>אפשר גם לשלב ביניהם. Argo CD ו-<code>kustomize --enable-helm</code> יכולים לרנדר chart ואז לעשות לו patch.</p>
<p>אז מי החזיק את הנעילה? Secret אחד עם הסטטוס <code>pending-upgrade</code>. אם תזכור דבר אחד, שיהיה זה: release הוא רשימה של Secrets ממוספרים, ו-install, upgrade ו-rollback כולם מוסיפים לרשימה הזאת. מכאן המשך אל השיעור על <a href="#/lesson/k8s-argocd">Argo CD</a>, שמרנדר את אותם charts אבל שומר את ההיסטוריה ב-Git.</p>`
      }
    }
  ],
  diagram: `values precedence (low -> high):
  chart values.yaml -> parent/global -> -f a.yaml -> -f b.yaml -> --set

 Chart (.tgz / oci://)  +  values
          |
          v  helm template (Go templates + Sprig)
   rendered manifests
          |  helm upgrade --install --atomic --wait
          v
   API server  <---  pre-upgrade hook Job (db migrate) runs first
          |
          v
   Secret sh.helm.release.v1.payments.v12  (status: deployed)
   history: v10 superseded | v11 superseded | v12 deployed
   helm rollback payments 11  ==>  v13 (copy of v11)

   stuck?  vN = pending-upgrade  -> rollback / delete that Secret`,
  handsOn: [
    { cmd: "helm create payments && tree payments", what: { en: "Scaffold a chart and inspect the standard layout (Chart.yaml, values.yaml, templates/, _helpers.tpl, NOTES.txt).", he: "ליצור שלד של chart ולראות את המבנה הסטנדרטי (Chart.yaml, values.yaml, templates/, _helpers.tpl, NOTES.txt)." } },
    { cmd: "helm template payments ./payments -f values/prod.yaml --set image.tag=3.8.1 --debug --show-only templates/deployment.yaml", what: { en: "Render one template locally with your values to debug templating and indentation.", he: "לרנדר template אחד מקומית עם ה-values שלך כדי לדבג templating ואינדנטציה." } },
    { cmd: "helm lint ./payments -f values/prod.yaml --strict", what: { en: "Lint the chart against your real values; --strict turns warnings into failures for CI.", he: "לעשות lint ל-chart מול ה-values האמיתיים. --strict הופך warnings לכשלונות ב-CI." } },
    { cmd: "helm plugin install https://github.com/databus23/helm-diff && helm diff upgrade payments ./payments -n payments -f values/prod.yaml", what: { en: "Install helm-diff and preview exactly what an upgrade would change in the cluster.", he: "להתקין את helm-diff ולראות מראש מה בדיוק upgrade ישנה ב-cluster." } },
    { cmd: "helm upgrade --install payments ./payments -n payments --create-namespace -f values/prod.yaml --atomic --wait --timeout 10m", what: { en: "Idempotent CI deploy that waits for readiness and auto-rolls back on failure.", he: "deploy אידמפוטנטי ל-CI שמחכה ל-readiness ועושה rollback אוטומטי בכישלון." } },
    { cmd: "helm history payments -n payments && helm get values payments -n payments --revision 11", what: { en: "List revisions with status, then see the exact values a past revision used.", he: "לראות את רשימת ה-revisions עם status, ואז את ה-values המדויקים של revision ישן." } },
    { cmd: "kubectl get secrets -n payments -l owner=helm,name=payments -L status,version", what: { en: "See Helm's release Secrets and spot a stuck pending-upgrade revision.", he: "לראות את ה-Secrets של ה-releases של Helm ולמצוא revision שתקוע ב-pending-upgrade." } },
    { cmd: "helm push payments-1.14.2.tgz oci://ghcr.io/acme/charts", what: { en: "Publish a packaged chart to an OCI registry (log in first with helm registry login).", he: "לפרסם chart ארוז ל-OCI registry (קודם helm registry login)." } }
  ],
  mnemonic: {
    en: "\"Lint, Template, Dry-run, Diff\" before every upgrade (LTDD). And values precedence is \"defaults → files → set\": the later and more specific always wins.",
    he: "\"Lint, Template, Dry-run, Diff\" לפני כל upgrade (LTDD). וסדר העדיפויות של values הוא \"defaults ← קבצים ← set\": המאוחר והספציפי יותר תמיד מנצח."
  },
  pitfalls: [
    { en: "Expecting -f files to merge lists. Lists are replaced wholesale — an env-specific tolerations list silently drops the base ones. Use maps keyed by name where you can.", he: "לצפות שקבצי <code>-f</code> ימזגו lists. Lists מוחלפים בשלמותם – רשימת tolerations ספציפית לסביבה מעיפה בשקט את אלה מה-base. איפה שאפשר משתמשים ב-maps עם מפתח לפי שם." },
    { en: "Shipping CRDs in templates/. Helm installs CRDs in crds/ once and never upgrades or deletes them; CRDs in templates/ get deleted on uninstall along with every custom resource. Manage CRDs deliberately (separate chart or GitOps).", he: "לשים CRDs ב-templates/. Helm מתקין CRDs מתיקיית crds/ פעם אחת ואף פעם לא משדרג או מוחק אותם. CRDs ב-templates/ נמחקים ב-uninstall ביחד עם כל ה-custom resources. מנהלים CRDs בכוונה (chart נפרד או GitOps)." },
    { en: "Cancelling a CI job during helm upgrade. The release is left in pending-upgrade and every next deploy fails with 'another operation is in progress'. Use --atomic/--timeout and don't hard-kill.", he: "לבטל job ב-CI באמצע helm upgrade. ה-release נשאר ב-pending-upgrade וכל deploy אחרי זה נכשל עם 'another operation is in progress'. משתמשים ב-<code>--atomic</code>/<code>--timeout</code> ולא הורגים בכוח." },
    { en: "Putting secrets in values.yaml in Git or passing them with --set. They end up base64'd in release Secrets and in shell history. Use External Secrets/SOPS (helm-secrets) instead.", he: "לשים secrets ב-values.yaml ב-Git או להעביר אותם עם <code>--set</code>. הם נשמרים ב-base64 בתוך ה-Secrets של ה-release ובהיסטוריית ה-shell. משתמשים ב-External Secrets או SOPS (helm-secrets)." }
  ],
  interview: [
    {
      q: { en: "Where does Helm 3 store release state, and how does rollback work?", he: "איפה Helm 3 שומר את ה-state של release, ואיך rollback עובד?" },
      a: { en: "There's no Tiller anymore; each revision is a Secret (sh.helm.release.v1.NAME.vN) in the release's namespace containing the rendered manifest, values and chart metadata, gzipped and base64'd. rollback N renders nothing new: it takes revision N's stored manifest, applies it with a three-way merge against the live state, and records it as a new revision. history-max limits how many Secrets are kept.", he: "כבר אין Tiller. כל revision הוא Secret (sh.helm.release.v1.NAME.vN) ב-namespace של ה-release, שמכיל את ה-manifest המרונדר, ה-values וה-metadata של ה-chart, ב-gzip ו-base64. rollback N לא מרנדר כלום מחדש: הוא לוקח את ה-manifest השמור של revision N, מחיל אותו עם three-way merge מול ה-state החי, ורושם את זה כ-revision חדש. history-max מגביל כמה Secrets נשמרים." }
    },
    {
      q: { en: "Your pipeline fails with 'another operation is in progress'. What happened and how do you fix it safely?", he: "ה-pipeline נכשל עם 'another operation is in progress'. מה קרה ואיך מתקנים בבטחה?" },
      a: { en: "A previous helm operation was interrupted, leaving the latest release Secret in a pending-* status, which Helm treats as a lock. Check helm history; if a deployed revision exists, helm rollback to it (this clears the lock and returns to known-good). For a stuck first install, delete only the pending release Secret (or uninstall). Then prevent it: --atomic, sane --timeout, serialize deploys per release in CI.", he: "פעולת helm קודמת נקטעה והשאירה את ה-Secret של ה-release האחרון בסטטוס pending-*, ש-Helm מתייחס אליו כמו נעילה. בודקים helm history; אם יש revision במצב deployed, עושים helm rollback אליו (זה משחרר את הנעילה ומחזיר למצב תקין). בהתקנה ראשונה שנתקעה, מוחקים רק את ה-Secret של ה-pending (או uninstall). ואז מונעים: <code>--atomic</code>, <code>--timeout</code> הגיוני, ו-deploys סדרתיים לכל release ב-CI." }
    },
    {
      q: { en: "Helm or Kustomize?", he: "Helm או Kustomize?" },
      a: { en: "Helm when you need to package and version something configurable for many consumers (third-party apps, an internal platform chart used by 50 services), with hooks and release history. Kustomize when you own the YAML and need small per-environment differences without a templating language. In GitOps setups the cluster state lives in Git and Argo CD/Flux handle rollback, so many teams use upstream Helm charts plus Kustomize overlays for their own apps.", he: "Helm כשצריך לארוז ולתת גרסאות למשהו קונפיגורבילי להרבה צרכנים (אפליקציות צד שלישי, chart פלטפורמה פנימי שמשמש 50 שירותים), עם hooks והיסטוריית releases. Kustomize כשה-YAML שלך ואתה צריך הבדלים קטנים בין סביבות בלי שפת templates. בסביבות GitOps ה-state של ה-cluster יושב ב-Git ו-Argo CD/Flux מטפלים ב-rollback, אז הרבה צוותים משתמשים ב-Helm charts מ-upstream ו-Kustomize overlays לאפליקציות שלהם." }
    }
  ],
  quiz: [
    {
      q: { en: "helm upgrade -f base.yaml -f prod.yaml --set replicaCount=5. base sets 2, prod sets 3. Result?", he: "helm upgrade -f base.yaml -f prod.yaml --set replicaCount=5. ב-base יש 2, ב-prod יש 3. מה התוצאה?" },
      options: [
        { en: "2", he: "2" },
        { en: "3", he: "3" },
        { en: "5", he: "5" },
        { en: "Error: conflicting values", he: "שגיאה: values סותרים" }
      ],
      answer: 2,
      explain: { en: "--set beats all files; among files, the last -f wins. Chart defaults are lowest.", he: "<code>--set</code> גובר על כל הקבצים. בין הקבצים, ה-<code>-f</code> האחרון מנצח. ה-defaults של ה-chart הכי נמוכים." }
    },
    {
      q: { en: "What does --atomic add to helm upgrade?", he: "מה <code>--atomic</code> מוסיף ל-helm upgrade?" },
      options: [
        { en: "It locks the namespace so nobody else can deploy", he: "נועל את ה-namespace כך שאף אחד אחר לא יכול לעשות deploy" },
        { en: "It waits for readiness and automatically rolls back if the upgrade fails or times out", he: "מחכה ל-readiness ועושה rollback אוטומטי אם ה-upgrade נכשל או נגמר ב-timeout" },
        { en: "It applies all manifests in a single etcd transaction", he: "מחיל את כל ה-manifests בטרנזקציה אחת של etcd" },
        { en: "It skips hooks", he: "מדלג על hooks" }
      ],
      answer: 1,
      explain: { en: "Kubernetes has no multi-object transactions. --atomic implies --wait and triggers a rollback on failure (renamed --rollback-on-failure in Helm 4).", he: "ב-Kubernetes אין טרנזקציות על כמה אובייקטים. <code>--atomic</code> כולל <code>--wait</code> ומפעיל rollback בכישלון (ב-Helm 4 השם הוא <code>--rollback-on-failure</code>)." }
    },
    {
      q: { en: "Which command validates rendered manifests against the live cluster's API (CRDs, admission) without changing anything?", he: "איזו פקודה בודקת manifests מרונדרים מול ה-API של ה-cluster החי (CRDs, admission) בלי לשנות כלום?" },
      options: [
        { en: "helm template", he: "helm template" },
        { en: "helm lint", he: "helm lint" },
        { en: "helm upgrade --install --dry-run=server", he: "helm upgrade --install --dry-run=server" },
        { en: "helm get manifest", he: "helm get manifest" }
      ],
      answer: 2,
      explain: { en: "template and lint are fully offline. --dry-run=server sends the objects to the API server in dry-run mode, so schemas, CRDs and admission webhooks are checked.", he: "template ו-lint עובדים לגמרי offline. <code>--dry-run=server</code> שולח את האובייקטים ל-API server במצב dry-run, אז נבדקים schemas, CRDs ו-admission webhooks." }
    },
    {
      q: { en: "You ran helm rollback payments 11 while at revision 12. What is the new current revision number?", he: "הרצת helm rollback payments 11 כשהיית ב-revision 12. מה מספר ה-revision הנוכחי החדש?" },
      options: [
        { en: "13", he: "13" },
        { en: "12", he: "12" },
        { en: "11", he: "11" },
        { en: "10", he: "10" }
      ],
      answer: 0,
      explain: { en: "Rollback creates a new revision (13) whose content equals revision 11. History is append-only.", he: "Rollback יוצר revision חדש (13) שהתוכן שלו זהה ל-revision 11. ההיסטוריה היא append-only." }
    }
  ],
  related: ["k8s-helm-gitops", "k8s-argocd"]
});

// ---------------------------------------------------------------------------
// 24. Argo CD in depth
// ---------------------------------------------------------------------------
window.INFRA.lessons.push({
  id: "k8s-argocd",
  track: "kubernetes",
  order: 24,
  icon: "🐙",
  level: 3,
  minutes: 20,
  title: { en: "Argo CD in Depth: Applications, Sync, ApplicationSets & Troubleshooting", he: "Argo CD לעומק: Applications, Sync, ApplicationSets ופתרון תקלות" },
  tldr: {
    en: "Argo CD continuously compares what Git says with what the cluster has, shows Sync and Health status per resource, and — with automated sync, prune and self-heal — makes the cluster converge on Git, across many apps and clusters.",
    he: "Argo CD משווה כל הזמן בין מה ש-Git אומר לבין מה שיש ב-cluster, מציג סטטוס Sync ו-Health לכל משאב, ועם automated sync, prune ו-self-heal גורם ל-cluster להתכנס למה שב-Git – על פני הרבה אפליקציות ו-clusters."
  },
  intro: {
    en: `<p>During an incident somebody runs <code>kubectl edit</code> on a production Deployment and raises the memory limit. It works, everybody goes to sleep, and nobody writes it down. Three weeks later a normal deploy puts the old value back, and the same incident returns. In Git everything looked fine the whole time.</p>
<p>Argo CD closes the gap between what Git says and what the cluster runs. In this lesson we'll describe one application, read the two statuses that people confuse, and then spread the same setup over many clusters. We'll also deal with the one thing that can't go into Git, secrets, and finish with the errors you'll actually meet.</p>`,
    he: `<p>באמצע אירוע מישהו מריץ <code>kubectl edit</code> על Deployment בפרודקשן ומעלה את ה-memory limit. זה עובד, כולם הולכים לישון, ואף אחד לא רושם את זה. שלושה שבועות אחר כך deploy רגיל מחזיר את הערך הישן, ואותו אירוע חוזר. ב-Git הכול נראה תקין לאורך כל הדרך.</p>
<p>Argo CD סוגר את הפער בין מה שכתוב ב-Git לבין מה שרץ ב-cluster. בשיעור הזה נתאר אפליקציה אחת, נקרא את שני הסטטוסים שאנשים מבלבלים ביניהם, ואז נפרוס את אותו דבר על הרבה clusters. נטפל גם בדבר היחיד שאסור להכניס ל-Git, secrets, ונסיים בשגיאות שבאמת תפגוש.</p>`
  },
  analogy: {
    en: "Argo CD is a building inspector who carries the architect's blueprints (Git). Every few minutes she walks through the building (the cluster) and marks each room: matches the blueprint (Synced) or not (OutOfSync), and whether the room actually works — lights on, water running (Healthy) or not (Degraded). With self-heal on, she doesn't just write a report: if a tenant knocked down a wall without a permit, she rebuilds it that afternoon. The only way to change the building is to change the blueprints.",
    he: "Argo CD היא מפקחת בנייה שמחזיקה את התוכניות של האדריכל (Git). כל כמה דקות היא עוברת בבניין (ה-cluster) ומסמנת כל חדר: תואם לתוכנית (Synced) או לא (OutOfSync), והאם החדר באמת עובד – יש חשמל, יש מים (Healthy) או לא (Degraded). עם self-heal היא לא רק כותבת דוח: אם דייר הפיל קיר בלי היתר, היא בונה אותו מחדש עוד באותו יום. הדרך היחידה לשנות את הבניין היא לשנות את התוכניות."
  },
  sections: [
    {
      h: { en: "One Application: where from, where to, and how strictly", he: "אפליקציה אחת: מאיפה, לאן, וכמה בקפדנות" },
      body: {
        en: `<p>Argo CD runs inside the cluster. Its <strong>repo-server</strong> clones Git and renders Helm, Kustomize or plain YAML. Its <strong>application-controller</strong> compares the result with the live objects and syncs them. The <strong>argocd-server</strong> gives you the UI, API and SSO, and next to them run Redis and the ApplicationSet controller.</p>
<p>You talk to it with an object called <code>Application</code>. Read it as a sentence: take this <code>source</code>, keep it running at this <code>destination</code>, and follow this <code>syncPolicy</code>:</p>
<pre>apiVersion: argoproj.io/v1alpha1
kind: Application
metadata:
  name: payments-prod
  namespace: argocd
  finalizers: [ resources-finalizer.argocd.argoproj.io ]   # delete app =&gt; delete its resources
spec:
  project: payments
  source:
    repoURL: https://github.com/acme/deploy.git
    targetRevision: main
    path: apps/payments/overlays/prod          # Kustomize detected automatically
    # helm: { valueFiles: [values-prod.yaml] } # for a chart path / chart repo
  destination:
    name: prod-eu-1                            # a registered cluster
    namespace: payments
  syncPolicy:
    automated:
      prune: true        # delete resources removed from Git
      selfHeal: true     # revert manual kubectl edits
    syncOptions:
      - CreateNamespace=true
      - ServerSideApply=true
      - PruneLast=true
    retry: { limit: 5, backoff: { duration: 10s, factor: 2, maxDuration: 3m } }
  ignoreDifferences:
    - group: apps
      kind: Deployment
      jsonPointers: [ /spec/replicas ]         # HPA owns replicas</pre>
<p>Argo CD polls Git every ~3 minutes by default. If you want a commit to arrive almost at once, configure a <strong>Git webhook</strong>.</p>
<p>The policy has three switches. <strong>automated</strong> alone syncs new commits. <strong>prune</strong> also deletes what you removed from Git, and for safety it's off by default. <strong>selfHeal</strong> syncs again when the <em>cluster</em> changes, and not only when Git does. That's the one that would have undone the midnight <code>kubectl edit</code>, and forced somebody to open a PR.</p>
<p>After the sync the UI shows a green heart and a green check mark. They aren't the same thing.</p>`,
        he: `<p>Argo CD רץ בתוך ה-cluster. ה-<strong>repo-server</strong> עושה clone ל-Git ומרנדר Helm, Kustomize או YAML רגיל. ה-<strong>application-controller</strong> משווה את התוצאה לאובייקטים החיים ועושה להם sync. ה-<strong>argocd-server</strong> נותן UI, API ו-SSO, ולידם רצים Redis וה-ApplicationSet controller.</p>
<p>מדברים איתו בעזרת אובייקט בשם <code>Application</code>. קרא אותו כמו משפט: קח את ה-<code>source</code> הזה, שמור שירוץ ב-<code>destination</code> הזה, ופעל לפי ה-<code>syncPolicy</code> הזה:</p>
<pre>apiVersion: argoproj.io/v1alpha1
kind: Application
metadata:
  name: payments-prod
  namespace: argocd
  finalizers: [ resources-finalizer.argocd.argoproj.io ]   # delete app =&gt; delete its resources
spec:
  project: payments
  source:
    repoURL: https://github.com/acme/deploy.git
    targetRevision: main
    path: apps/payments/overlays/prod          # Kustomize detected automatically
    # helm: { valueFiles: [values-prod.yaml] } # for a chart path / chart repo
  destination:
    name: prod-eu-1                            # a registered cluster
    namespace: payments
  syncPolicy:
    automated:
      prune: true        # delete resources removed from Git
      selfHeal: true     # revert manual kubectl edits
    syncOptions:
      - CreateNamespace=true
      - ServerSideApply=true
      - PruneLast=true
    retry: { limit: 5, backoff: { duration: 10s, factor: 2, maxDuration: 3m } }
  ignoreDifferences:
    - group: apps
      kind: Deployment
      jsonPointers: [ /spec/replicas ]         # HPA owns replicas</pre>
<p>כברירת מחדל Argo CD עושה polling ל-Git כל 3 דקות בערך. אם אתה רוצה שקומיט יגיע כמעט מיד, הגדר <strong>Git webhook</strong>.</p>
<p>ל-policy יש שלושה מתגים. <strong>automated</strong> לבדו עושה sync לקומיטים חדשים. <strong>prune</strong> גם מוחק את מה שהוצאת מ-Git, ומטעמי בטיחות הוא כבוי כברירת מחדל. <strong>selfHeal</strong> עושה sync מחדש גם כשה-<em>cluster</em> משתנה, ולא רק כש-Git משתנה. הוא זה שהיה מבטל את ה-<code>kubectl edit</code> של חצות, ומכריח מישהו לפתוח PR.</p>
<p>אחרי ה-sync רואים ב-UI לב ירוק וסימן V ירוק. הם לא אותו דבר.</p>`
      }
    },
    {
      h: { en: "Two different questions: Sync and Health", he: "שתי שאלות שונות: Sync ו-Health" },
      body: {
        en: `<p><strong>Sync status</strong> asks whether the live objects match Git: <code>Synced</code> or <code>OutOfSync</code>. <strong>Health status</strong> asks whether they work: <code>Healthy</code>, <code>Progressing</code> (a rollout in progress, an LB that isn't ready), <code>Degraded</code> (a Deployment that exceeded progressDeadlineSeconds, Pods in a crash loop), <code>Suspended</code>, <code>Missing</code> or <code>Unknown</code>. Argo CD knows how to check the core kinds. For other CRDs you may need to write a health check in Lua, otherwise they always look "Healthy".</p>
<p>So an app can be Synced + Degraded: you deployed a broken image, exactly as Git says. It can also be OutOfSync + Healthy: somebody scaled it by hand and it works fine.</p>
<p>Health also decides the <strong>order</strong> inside a sync. There are phases, <code>PreSync → Sync → PostSync</code> (and <code>SyncFail</code>), and inside each phase there are <strong>sync waves</strong> from low to high. Argo CD waits until a wave is <em>healthy</em> before it starts the next one. You set both with annotations:</p>
<pre>metadata:
  annotations:
    argocd.argoproj.io/sync-wave: "-1"          # namespaces, CRDs, secrets first
---
apiVersion: batch/v1
kind: Job
metadata:
  name: db-migrate
  annotations:
    argocd.argoproj.io/hook: PreSync
    argocd.argoproj.io/hook-delete-policy: BeforeHookCreation,HookSucceeded
---
# PostSync hook: smoke test / Slack notification</pre>
<p>Here namespaces, CRDs and secrets go first in wave -1, and the migration Job runs before anything else in the sync. If the Job fails, the new version is never applied.</p>
<blockquote>💡 Real world: Argo CD renders Helm charts with <code>helm template</code> and applies the result by itself. That's why <code>helm list</code> shows nothing, and why Helm hooks are translated to Argo hooks (<code>pre-install</code> → PreSync, etc.). Don't run <code>helm upgrade</code> by hand on an app that Argo manages, because self-heal will undo it.</blockquote>
<p>A platform team has dozens of apps, and dozens of clusters.</p>`,
        he: `<p>ה-<strong>Sync status</strong> שואל אם האובייקטים החיים תואמים ל-Git: <code>Synced</code> או <code>OutOfSync</code>. ה-<strong>Health status</strong> שואל אם הם עובדים: <code>Healthy</code>, <code>Progressing</code> (rollout באמצע, LB שעוד לא מוכן), <code>Degraded</code> (Deployment שעבר את progressDeadlineSeconds, Pods ב-crash loop), <code>Suspended</code>, <code>Missing</code> או <code>Unknown</code>. Argo CD יודע לבדוק את ה-kinds הבסיסיים. ל-CRDs אחרים אולי תצטרך לכתוב health check ב-Lua, אחרת הם תמיד ייראו "Healthy".</p>
<p>לכן אפליקציה יכולה להיות Synced + Degraded: עשית deploy ל-image שבור, בדיוק כמו שכתוב ב-Git. היא יכולה גם להיות OutOfSync + Healthy: מישהו עשה לה scale ביד והיא עובדת מצוין.</p>
<p>ה-health גם קובע את ה<strong>סדר</strong> בתוך sync. יש phases, <code>PreSync → Sync → PostSync</code> (ועוד <code>SyncFail</code>), ובתוך כל phase יש <strong>sync waves</strong> מהנמוך לגבוה. Argo CD מחכה שה-wave יהיה <em>healthy</em> לפני שהוא מתחיל את הבא. את שניהם מגדירים ב-annotations:</p>
<pre>metadata:
  annotations:
    argocd.argoproj.io/sync-wave: "-1"          # namespaces, CRDs, secrets first
---
apiVersion: batch/v1
kind: Job
metadata:
  name: db-migrate
  annotations:
    argocd.argoproj.io/hook: PreSync
    argocd.argoproj.io/hook-delete-policy: BeforeHookCreation,HookSucceeded
---
# PostSync hook: smoke test / Slack notification</pre>
<p>כאן namespaces, CRDs ו-secrets עולים ראשונים ב-wave -1, וה-Job של ה-migration רץ לפני כל דבר אחר ב-sync. אם ה-Job נכשל, הגרסה החדשה בכלל לא מוחלת.</p>
<blockquote>💡 מהשטח: Argo CD מרנדר Helm charts עם <code>helm template</code> ומחיל את התוצאה בעצמו. לכן <code>helm list</code> לא מראה כלום, ולכן Helm hooks מתורגמים ל-Argo hooks (<code>pre-install</code> ← PreSync וכו'). אל תריץ <code>helm upgrade</code> ביד על אפליקציה ש-Argo מנהל, כי ה-self-heal יבטל את זה.</blockquote>
<p>זו הייתה אפליקציה אחת ב-cluster אחד. לצוות פלטפורמה יש עשרות מכל סוג.</p>`
      }
    },
    {
      h: { en: "From one app to a fleet: app-of-apps, ApplicationSet and projects", he: "מאפליקציה אחת לצי שלם: app-of-apps, ApplicationSet ו-projects" },
      body: {
        en: `<p>The first solution people find is <strong>app-of-apps</strong>: one root Application points to a folder full of Application manifests. It's simple and explicit, but you still write one file per app per cluster by hand. An <strong>ApplicationSet</strong> generates them from a template plus <em>generators</em>. In this one, look for the two generators inside <code>matrix</code>:</p>
<pre>apiVersion: argoproj.io/v1alpha1
kind: ApplicationSet
metadata: { name: platform-addons, namespace: argocd }
spec:
  goTemplate: true
  generators:
    - matrix:
        generators:
          - git:
              repoURL: https://github.com/acme/platform.git
              revision: main
              directories: [ { path: "addons/*" } ]           # one per add-on folder
          - clusters:
              selector: { matchLabels: { env: prod } }        # every prod cluster
  template:
    metadata: { name: "{{.path.basename}}-{{.name}}" }
    spec:
      project: platform
      source: { repoURL: https://github.com/acme/platform.git, targetRevision: main, path: "{{.path.path}}" }
      destination: { server: "{{.server}}", namespace: "{{.path.basename}}" }
      syncPolicy: { automated: { prune: true, selfHeal: true }, syncOptions: [CreateNamespace=true] }</pre>
<p>The first generator returns every folder under <code>addons/</code>, the second returns every cluster labelled <code>env=prod</code>, and <code>matrix</code> multiplies them. Register a new cluster with that label and it gets all 12 add-ons automatically.</p>
<p>The available generators are <strong>list</strong>, <strong>clusters</strong> (registered clusters, by label), <strong>git</strong> (directories or JSON/YAML files), <strong>matrix</strong> (cartesian product), <strong>merge</strong>, <strong>scmProvider</strong> (every repo in a GitHub org) and <strong>pullRequest</strong> (a preview environment per PR).</p>
<p>To register a cluster, run <code>argocd cluster add &lt;kube-context&gt;</code>. It stores the credentials as a Secret labelled <code>argocd.argoproj.io/secret-type: cluster</code>. Hub-and-spoke, meaning one Argo CD for many clusters, gives you a single screen for everything. One Argo CD per cluster limits the blast radius.</p>
<p>With many teams you also need borders. An <strong>AppProject</strong> defines which source repos a team may use, which clusters and namespaces it may deploy to, and which cluster-scoped kinds it may create. RBAC in <code>argocd-rbac-cm</code> then maps SSO groups to roles. These three lines let the payments team see and sync its own apps, and nothing else:</p>
<pre>p, role:payments-dev, applications, sync, payments/*, allow
p, role:payments-dev, applications, get,  payments/*, allow
g, acme:payments-team, role:payments-dev</pre>
<p>Everything so far lives in Git, in plain text. A database password can't.</p>`,
        he: `<p>הפתרון הראשון שמוצאים הוא <strong>app-of-apps</strong>: Application אחד (root) מצביע על תיקייה מלאה ב-manifests של Applications. זה פשוט ומפורש, אבל עדיין כותבים ביד קובץ לכל אפליקציה בכל cluster. לעומת זאת <strong>ApplicationSet</strong> מייצר אותם מתוך template ו-<em>generators</em>. בדוגמה הזאת חפש את שני ה-generators שבתוך <code>matrix</code>:</p>
<pre>apiVersion: argoproj.io/v1alpha1
kind: ApplicationSet
metadata: { name: platform-addons, namespace: argocd }
spec:
  goTemplate: true
  generators:
    - matrix:
        generators:
          - git:
              repoURL: https://github.com/acme/platform.git
              revision: main
              directories: [ { path: "addons/*" } ]           # one per add-on folder
          - clusters:
              selector: { matchLabels: { env: prod } }        # every prod cluster
  template:
    metadata: { name: "{{.path.basename}}-{{.name}}" }
    spec:
      project: platform
      source: { repoURL: https://github.com/acme/platform.git, targetRevision: main, path: "{{.path.path}}" }
      destination: { server: "{{.server}}", namespace: "{{.path.basename}}" }
      syncPolicy: { automated: { prune: true, selfHeal: true }, syncOptions: [CreateNamespace=true] }</pre>
<p>ה-generator הראשון מחזיר כל תיקייה תחת <code>addons/</code>, השני מחזיר כל cluster עם ה-label <code>env=prod</code>, ו-<code>matrix</code> מכפיל ביניהם. רשום cluster חדש עם ה-label הזה, והוא יקבל את כל 12 ה-add-ons אוטומטית.</p>
<p>ה-generators הזמינים הם <strong>list</strong>, <strong>clusters</strong> (clusters רשומים, לפי label), <strong>git</strong> (תיקיות או קבצי JSON/YAML), <strong>matrix</strong> (מכפלה קרטזית), <strong>merge</strong>, <strong>scmProvider</strong> (כל repo בארגון GitHub) ו-<strong>pullRequest</strong> (סביבת preview לכל PR).</p>
<p>כדי לרשום cluster מריצים <code>argocd cluster add &lt;kube-context&gt;</code>. הפקודה שומרת את ה-credentials כ-Secret עם ה-label <code>argocd.argoproj.io/secret-type: cluster</code>. במודל hub-and-spoke, כלומר Argo CD אחד להרבה clusters, מקבלים מסך אחד לכול. Argo CD נפרד לכל cluster מקטין את ה-blast radius.</p>
<p>כשיש הרבה צוותים צריך גם גבולות. ה-<strong>AppProject</strong> מגדיר מאילו repos צוות יכול למשוך, לאילו clusters ו-namespaces הוא יכול לפרוס, ואילו kinds ברמת ה-cluster הוא יכול ליצור. אחר כך ה-RBAC ב-<code>argocd-rbac-cm</code> ממפה קבוצות SSO ל-roles. שלוש השורות האלה נותנות לצוות payments לראות את האפליקציות שלו ולעשות להן sync, ולא יותר:</p>
<pre>p, role:payments-dev, applications, sync, payments/*, allow
p, role:payments-dev, applications, get,  payments/*, allow
g, acme:payments-team, role:payments-dev</pre>
<p>כל מה שראינו עד עכשיו יושב ב-Git, בטקסט גלוי. סיסמה למסד נתונים לא יכולה לשבת שם.</p>`
      }
    },
    {
      h: { en: "What about secrets, and who updates the image tag?", he: "ומה עם secrets, ומי מעדכן את ה-tag של ה-image?" },
      body: {
        en: `<p>There are three common ways to keep secrets out of plaintext. They differ in what you commit, and in who turns it into a real Secret:</p>
<table>
<tr><th>Tool</th><th>What's in Git</th><th>How it becomes a Secret</th><th>Trade-off</th></tr>
<tr><td><strong>Sealed Secrets</strong></td><td><code>SealedSecret</code> encrypted with the cluster's public key (<code>kubeseal</code>)</td><td>In-cluster controller decrypts</td><td>Simple; per-cluster keys, rotation is manual</td></tr>
<tr><td><strong>External Secrets Operator</strong></td><td><code>ExternalSecret</code> = a pointer ("key prod/payments/db")</td><td>Operator fetches from AWS Secrets Manager / Vault / Azure Key Vault / GCP SM and syncs a Secret, refreshes on interval</td><td>Most common in 2025-2026; secret lives in a real vault with audit &amp; rotation</td></tr>
<tr><td><strong>SOPS</strong></td><td>YAML with values encrypted by KMS/age</td><td>Decrypted at render time (KSOPS, helm-secrets) in repo-server, or by Flux natively</td><td>Diffable; repo-server needs KMS access</td></tr>
</table>
<p>Most teams choose the second one. This is all that goes into Git with the External Secrets Operator (ESO), and there's no secret in it, only an address:</p>
<pre>apiVersion: external-secrets.io/v1
kind: ExternalSecret
metadata: { name: payments-db, namespace: payments }
spec:
  refreshInterval: 1h
  secretStoreRef: { kind: ClusterSecretStore, name: aws-sm }
  target: { name: payments-db }
  data:
    - secretKey: password
      remoteRef: { key: prod/payments/db, property: password }</pre>
<p>The operator reads the key from AWS Secrets Manager, creates a normal Secret called <code>payments-db</code>, and refreshes it every hour. If you rotate the password in the vault, the cluster follows.</p>
<blockquote>⚠️ Production tip: avoid plugins that inject secrets <em>while the manifests are rendered</em>, such as argocd-vault-plugin. The plaintext lands in the repo-server's cache and in the diff of the UI. With ESO, Argo CD only ever sees a pointer.</blockquote>
<p>The other question is about <strong>images</strong>. Your CI built a new tag, so how does it get to Git? The most common answer is that CI commits it to the deploy repo, which is fully auditable. The alternative is <strong>Argo CD Image Updater</strong>. It watches a registry, picks the newest tag by a strategy (semver, newest-build, digest) and writes it back to Git, or sets it as a parameter override. Prefer writing to Git, so that Git stays the source of truth.</p>
<p>The setup is complete. What will go wrong?</p>`,
        he: `<p>יש שלוש דרכים נפוצות לא לשמור secrets בטקסט גלוי. הן נבדלות במה שעושים לו commit, ובמי שהופך אותו ל-Secret אמיתי:</p>
<table>
<tr><th>כלי</th><th>מה יש ב-Git</th><th>איך זה הופך ל-Secret</th><th>Trade-off</th></tr>
<tr><td><strong>Sealed Secrets</strong></td><td><code>SealedSecret</code> מוצפן במפתח הציבורי של ה-cluster (<code>kubeseal</code>)</td><td>controller בתוך ה-cluster מפענח</td><td>פשוט; מפתחות לכל cluster, רוטציה ידנית</td></tr>
<tr><td><strong>External Secrets Operator</strong></td><td><code>ExternalSecret</code> = מצביע ("key prod/payments/db")</td><td>ה-operator מושך מ-AWS Secrets Manager / Vault / Azure Key Vault / GCP SM, מסנכרן ל-Secret ומרענן כל interval</td><td>הנפוץ ביותר ב-2025-2026; ה-secret יושב ב-vault אמיתי עם audit ורוטציה</td></tr>
<tr><td><strong>SOPS</strong></td><td>YAML שהערכים בו מוצפנים עם KMS/age</td><td>מפוענח בזמן רינדור (KSOPS, helm-secrets) ב-repo-server, או נייטיב ב-Flux</td><td>אפשר לעשות diff; ה-repo-server צריך גישה ל-KMS</td></tr>
</table>
<p>רוב הצוותים בוחרים בשנייה. זה כל מה שנכנס ל-Git עם External Secrets Operator (ESO), ואין בו שום סוד, רק כתובת:</p>
<pre>apiVersion: external-secrets.io/v1
kind: ExternalSecret
metadata: { name: payments-db, namespace: payments }
spec:
  refreshInterval: 1h
  secretStoreRef: { kind: ClusterSecretStore, name: aws-sm }
  target: { name: payments-db }
  data:
    - secretKey: password
      remoteRef: { key: prod/payments/db, property: password }</pre>
<p>ה-operator קורא את המפתח מ-AWS Secrets Manager, יוצר Secret רגיל בשם <code>payments-db</code>, ומרענן אותו כל שעה. אם תעשה רוטציה לסיסמה ב-vault, ה-cluster יעקוב אחריה.</p>
<blockquote>⚠️ טיפ לפרודקשן: הימנע מ-plugins שמזריקים secrets <em>בזמן רינדור ה-manifests</em>, כמו argocd-vault-plugin. הטקסט הגלוי נוחת ב-cache של ה-repo-server וב-diff של ה-UI. עם ESO, כל מה ש-Argo CD רואה הוא מצביע.</blockquote>
<p>השאלה השנייה היא על <strong>images</strong>. ה-CI בנה tag חדש, אז איך הוא מגיע ל-Git? התשובה הנפוצה ביותר היא שה-CI עושה לו commit ב-deploy repo, ואז יש audit מלא. החלופה היא <strong>Argo CD Image Updater</strong>. הוא עוקב אחרי registry, בוחר את ה-tag החדש לפי אסטרטגיה (semver, newest-build, digest), וכותב אותו חזרה ל-Git או מגדיר אותו כ-parameter override. העדף כתיבה ל-Git, כדי ש-Git יישאר מקור האמת.</p>
<p>הכול מוכן. מה ישתבש?</p>`
      }
    },
    {
      h: { en: "When it goes wrong, and when Flux fits better", he: "כשמשהו משתבש, ומתי Flux מתאים יותר" },
      body: {
        en: `<p>These are the symptoms you'll meet, with the usual cause of each:</p>
<ul>
<li><strong>OutOfSync forever, although the sync "succeeds".</strong> Something changes the object after the apply: a mutating webhook (Istio injection), defaulted fields, an HPA that changes the replicas, or a controller that adds annotations. Look with <code>argocd app diff</code>. Fix it with <code>ignoreDifferences</code> (+ <code>RespectIgnoreDifferences=true</code>) or <code>ServerSideApply=true</code>.</li>
<li><strong>ComparisonError / Unknown.</strong> The repo-server can't render: bad Helm values, missing credentials for a chart repo, or a Kustomize error. The message is in <code>argocd app get</code>, and you can reproduce it locally with <code>helm template</code>/<code>kustomize build</code>.</li>
<li><strong>Degraded.</strong> Find the unhealthy child. Usually it's a Deployment past its progress deadline (CrashLoopBackOff, ImagePullBackOff). Argo is only the messenger, so debug the Pod.</li>
<li><strong>Stuck in Progressing.</strong> An Ingress or Service is waiting for a load balancer address, or a CRD has a custom health check that never reports healthy.</li>
<li><strong>A sync that stays "Running".</strong> A hook Job never finishes, or a wave waits for an unhealthy resource. Run <code>argocd app terminate-op</code>, fix the cause, and sync again.</li>
<li><strong>An app that won't delete.</strong> Its <code>resources-finalizer</code> waits for a resource that is itself stuck on a finalizer. Fix the child, and remove the app's finalizer only as a last resort.</li>
<li><strong>A webhook that doesn't fire.</strong> Run <code>argocd app get --refresh</code>, or <code>--hard-refresh</code> to bypass the manifest cache.</li>
</ul>
<p>Flux is the other big GitOps tool. Both keep a cluster equal to Git, but you work with them differently:</p>
<table>
<tr><th></th><th>Argo CD</th><th>Flux</th></tr>
<tr><td>Model</td><td>Application CRD, central controller + rich UI</td><td>Toolkit of controllers: GitRepository/OCIRepository, Kustomization, HelmRelease</td></tr>
<tr><td>Helm</td><td>Renders with helm template; no Helm releases</td><td>Real Helm releases via helm-controller (helm history works)</td></tr>
<tr><td>Multi-tenancy</td><td>AppProjects + SSO RBAC</td><td>Kubernetes RBAC / service account impersonation per Kustomization</td></tr>
<tr><td>Fleet</td><td>ApplicationSet generators</td><td>Kustomize overlays + per-cluster Flux bootstrap</td></tr>
<tr><td>Image automation</td><td>Image Updater (add-on)</td><td>Built-in image reflector/automation controllers</td></tr>
<tr><td>Typical fit</td><td>Platform teams wanting a UI and self-service</td><td>Git-only, CLI-driven, lightweight per-cluster setups</td></tr>
</table>
<p>Now think again about the midnight edit. With <code>selfHeal</code> it would have been reverted while the people who made it were still awake, and the fix would have gone through a PR. That can feel strict during an incident, so agree in advance how you pause the automated sync, and who may do it.</p>
<p>What to remember: Sync means "same as Git", Health means "it works", and automated, prune and selfHeal are three separate decisions. To release the new version gradually, continue to <a href="#/lesson/k8s-argo-rollouts">Argo Rollouts</a>. For the charts themselves, see <a href="#/lesson/k8s-helm-deep">Helm in depth</a>.</p>`,
        he: `<p>אלה הסימפטומים שתפגוש, והסיבה הרגילה של כל אחד:</p>
<ul>
<li><strong>OutOfSync לנצח, למרות שה-sync "מצליח".</strong> משהו משנה את האובייקט אחרי ה-apply: mutating webhook (הזרקה של Istio), שדות שמקבלים default, HPA שמשנה את ה-replicas, או controller שמוסיף annotations. הסתכל עם <code>argocd app diff</code>. תקן עם <code>ignoreDifferences</code> (+ <code>RespectIgnoreDifferences=true</code>) או עם <code>ServerSideApply=true</code>.</li>
<li><strong>ComparisonError / Unknown.</strong> ה-repo-server לא מצליח לרנדר: values שבורים ב-Helm, credentials חסרים ל-chart repo, או שגיאת Kustomize. ההודעה מופיעה ב-<code>argocd app get</code>, ואפשר לשחזר מקומית עם <code>helm template</code>/<code>kustomize build</code>.</li>
<li><strong>Degraded.</strong> מצא את הילד הלא בריא. בדרך כלל זה Deployment שעבר את ה-progress deadline (CrashLoopBackOff, ImagePullBackOff). Argo הוא רק השליח, אז דבג את ה-Pod.</li>
<li><strong>תקוע ב-Progressing.</strong> Ingress או Service מחכה לכתובת של load balancer, או של-CRD יש health check מותאם שאף פעם לא מדווח healthy.</li>
<li><strong>sync שנשאר "Running".</strong> hook Job לא נגמר, או wave מחכה למשאב לא בריא. הרץ <code>argocd app terminate-op</code>, תקן את הסיבה, ועשה sync שוב.</li>
<li><strong>אפליקציה שלא נמחקת.</strong> ה-<code>resources-finalizer</code> שלה מחכה למשאב שבעצמו תקוע על finalizer. תקן את הילד, והורד את ה-finalizer של האפליקציה רק כמוצא אחרון.</li>
<li><strong>webhook שלא מגיע.</strong> הרץ <code>argocd app get --refresh</code>, או <code>--hard-refresh</code> כדי לעקוף את ה-cache של ה-manifests.</li>
</ul>
<p>כלי ה-GitOps הגדול השני הוא Flux. שניהם שומרים שה-cluster יהיה זהה ל-Git, אבל עובדים איתם אחרת:</p>
<table>
<tr><th></th><th>Argo CD</th><th>Flux</th></tr>
<tr><td>מודל</td><td>CRD של Application, controller מרכזי ו-UI עשיר</td><td>ערכת controllers: GitRepository/OCIRepository, Kustomization, HelmRelease</td></tr>
<tr><td>Helm</td><td>מרנדר עם helm template, בלי Helm releases</td><td>Helm releases אמיתיים דרך helm-controller (helm history עובד)</td></tr>
<tr><td>Multi-tenancy</td><td>AppProjects + RBAC עם SSO</td><td>RBAC של Kubernetes / impersonation של service account לכל Kustomization</td></tr>
<tr><td>צי clusters</td><td>generators של ApplicationSet</td><td>Kustomize overlays + bootstrap של Flux לכל cluster</td></tr>
<tr><td>אוטומציית images</td><td>Image Updater (תוסף)</td><td>controllers מובנים של image reflector/automation</td></tr>
<tr><td>מתאים ל</td><td>צוותי פלטפורמה שרוצים UI ו-self-service</td><td>הקמות קלות, Git-only ו-CLI, לכל cluster בנפרד</td></tr>
</table>
<p>עכשיו חשוב שוב על העריכה של חצות. עם <code>selfHeal</code> היא הייתה מתבטלת בזמן שמי שעשה אותה עוד היה ער, והתיקון היה עובר ב-PR. באמצע אירוע זה יכול להרגיש נוקשה, אז סכם מראש עם הצוות איך עוצרים את ה-automated sync, ולמי מותר.</p>
<p>מה לזכור: Sync אומר "זהה ל-Git", Health אומר "זה עובד", ו-automated, prune ו-selfHeal הם שלוש החלטות נפרדות. כדי לשחרר את הגרסה החדשה בהדרגה, המשך אל השיעור על <a href="#/lesson/k8s-argo-rollouts">Argo Rollouts</a>. על ה-charts עצמם קרא ב<a href="#/lesson/k8s-helm-deep">שיעור על Helm לעומק</a>.</p>`
      }
    }
  ],
  diagram: `   dev --PR--> Git (deploy repo) --webhook / poll ~3m--+
                                                      v
 +---------------------------- argocd ns -----------------------------+
 | repo-server: clone + helm template / kustomize build               |
 |        | desired manifests                                         |
 |        v                                                           |
 | application-controller: diff(desired, live)                        |
 |    Sync:  Synced | OutOfSync      Health: Healthy|Progressing|Degraded
 |    sync: PreSync hooks -> wave -1 -> wave 0 -> wave 1 -> PostSync  |
 +--------+-----------------------------+-----------------------------+
          | apply (SSA)                 | apply
          v                             v
   cluster prod-eu-1              cluster prod-us-1   (ApplicationSet:
   selfHeal reverts kubectl edit                        clusters x addons)`,
  handsOn: [
    { cmd: "argocd login argocd.example.com --sso && argocd app list -o wide", what: { en: "Log in via SSO and list every Application with sync status, health, project and destination.", he: "להתחבר עם SSO ולראות את כל ה-Applications עם sync status, health, project ו-destination." } },
    { cmd: "argocd app get payments-prod --refresh --show-operation", what: { en: "Force a Git refresh and show the per-resource tree, conditions and the current sync operation.", he: "לכפות refresh מ-Git ולראות את עץ המשאבים, ה-conditions ופעולת ה-sync הנוכחית." } },
    { cmd: "argocd app diff payments-prod", what: { en: "Show the exact diff between Git and live — the first step for 'why is it OutOfSync?'.", he: "להציג את ה-diff המדויק בין Git ל-live – הצעד הראשון ל'למה זה OutOfSync?'." } },
    { cmd: "argocd app sync payments-prod --prune --timeout 300", what: { en: "Trigger a sync manually, deleting resources that were removed from Git.", he: "להפעיל sync ידני, כולל מחיקת משאבים שהוסרו מ-Git." } },
    { cmd: "argocd app history payments-prod && argocd app rollback payments-prod 41", what: { en: "List previous syncs with Git revisions and roll back to one (automated sync must be disabled first).", he: "לראות את ה-syncs הקודמים עם ה-revisions ב-Git ולעשות rollback לאחד מהם (צריך לכבות automated sync קודם)." } },
    { cmd: "argocd app terminate-op payments-prod", what: { en: "Abort a sync stuck on a hook or a wave that never becomes healthy.", he: "לעצור sync שתקוע על hook או על wave שלא נהיה healthy." } },
    { cmd: "kubectl get applications,applicationsets -n argocd", what: { en: "See Argo CD objects as plain Kubernetes resources (useful without the CLI or UI).", he: "לראות את האובייקטים של Argo CD כמשאבי Kubernetes רגילים (שימושי בלי CLI או UI)." } },
    { cmd: "kubectl logs -n argocd deploy/argocd-repo-server --tail=100 | grep -i error", what: { en: "Find rendering errors (Helm/Kustomize, repo auth) behind ComparisonError.", he: "למצוא שגיאות רינדור (Helm/Kustomize, auth ל-repo) שעומדות מאחורי ComparisonError." } }
  ],
  mnemonic: {
    en: "\"Sync = same as Git, Health = actually works\" — two different questions. And the automated trio: Automated (follow Git), Prune (delete what Git deleted), Self-heal (undo what humans did): APS.",
    he: "\"Sync = זהה ל-Git, Health = באמת עובד\" – שתי שאלות שונות. והשלישייה האוטומטית: Automated (לעקוב אחרי Git), Prune (למחוק מה ש-Git מחק), Self-heal (לבטל מה שבני אדם עשו): APS."
  },
  pitfalls: [
    { en: "Leaving spec.replicas in Git with an HPA and selfHeal on. Argo resets replicas every sync and the HPA scales again — endless churn. Remove the field or ignoreDifferences on /spec/replicas.", he: "להשאיר spec.replicas ב-Git כשיש HPA ו-selfHeal דולק. Argo מאפס את ה-replicas בכל sync וה-HPA מגדיל שוב – churn אינסופי. מוחקים את השדה או מגדירים ignoreDifferences על /spec/replicas." },
    { en: "Turning on prune for an app whose path was accidentally emptied or mis-pointed (wrong targetRevision). Argo will happily delete everything. Protect critical resources with the Prune=false sync option and review ApplicationSet changes carefully.", he: "להדליק prune לאפליקציה שה-path שלה התרוקן בטעות או מצביע למקום לא נכון (targetRevision שגוי). Argo ימחק הכול בשמחה. מגינים על משאבים קריטיים עם sync option של Prune=false, ובודקים בזהירות שינויים ב-ApplicationSet." },
    { en: "Deleting an Application without understanding its finalizer. With resources-finalizer, all workloads are deleted too; without it, they're orphaned. Know which you want before kubectl delete application.", he: "למחוק Application בלי להבין את ה-finalizer שלו. עם resources-finalizer – כל ה-workloads נמחקים גם. בלעדיו – הם נשארים יתומים. תדע מה אתה רוצה לפני kubectl delete application." },
    { en: "Giving every team the default project. It allows any repo, any cluster, any namespace, including cluster-scoped kinds — one Application can overwrite another team's namespace. Create an AppProject per team.", he: "לתת לכל הצוותים את ה-project של default. הוא מרשה כל repo, כל cluster, כל namespace, כולל kinds ברמת cluster – Application אחד יכול לדרוס namespace של צוות אחר. יוצרים AppProject לכל צוות." }
  ],
  interview: [
    {
      q: { en: "What's the difference between Sync status and Health status? Give an example of each mismatch.", he: "מה ההבדל בין Sync status ל-Health status? תן דוגמה לכל סוג של אי-התאמה." },
      a: { en: "Sync compares live objects with the rendered Git manifests; Health evaluates whether the resources are functioning (Deployment available, Pods running, LB provisioned). Synced + Degraded: you committed a bad image tag, live matches Git exactly but Pods crash. OutOfSync + Healthy: someone kubectl-scaled a Deployment; it works but differs from Git — selfHeal would revert it.", he: "Sync משווה בין האובייקטים החיים ל-manifests המרונדרים מ-Git. Health בודק אם המשאבים מתפקדים (Deployment זמין, Pods רצים, LB הוקם). Synced + Degraded: עשית commit ל-tag שבור – ה-live זהה ל-Git אבל ה-Pods קורסים. OutOfSync + Healthy: מישהו עשה kubectl scale ל-Deployment – זה עובד אבל שונה מ-Git, ו-selfHeal יחזיר את זה." }
    },
    {
      q: { en: "How would you deploy 15 platform add-ons to 30 clusters with Argo CD?", he: "איך היית פורס 15 add-ons של פלטפורמה ל-30 clusters עם Argo CD?" },
      a: { en: "An ApplicationSet with a matrix generator: a git directories generator over addons/* crossed with a clusters generator selecting by labels (env, region). Per-cluster values come from cluster Secret labels/annotations or a git files generator. Use sync waves for ordering (CRDs and cert-manager before dependents), an AppProject for platform, progressive rollout across clusters (ApplicationSet progressive syncs or separate sets per env), and ESO for secrets.", he: "ApplicationSet עם matrix generator: git directories generator על addons/* כפול clusters generator שבוחר לפי labels (env, region). values לכל cluster מגיעים מ-labels/annotations של ה-Secret של ה-cluster או מ-git files generator. משתמשים ב-sync waves לסדר (CRDs ו-cert-manager לפני מי שתלוי בהם), AppProject לפלטפורמה, פריסה הדרגתית בין clusters (progressive syncs של ApplicationSet או sets נפרדים לכל סביבה), ו-ESO בשביל secrets." }
    },
    {
      q: { en: "An app is OutOfSync right after every successful sync. How do you debug it?", he: "אפליקציה חוזרת ל-OutOfSync מיד אחרי כל sync מוצלח. איך מדבגים?" },
      a: { en: "Run argocd app diff to see which fields differ. Typically a mutating admission webhook, API-server defaulting, an HPA/VPA, or another controller writes to fields that are also in Git. Either stop managing the field in Git, add ignoreDifferences (with RespectIgnoreDifferences so sync doesn't overwrite it), or enable ServerSideApply so field ownership is respected.", he: "מריצים argocd app diff כדי לראות אילו שדות שונים. בדרך כלל זה mutating admission webhook, defaults של ה-API server, HPA/VPA או controller אחר שכותב לשדות שנמצאים גם ב-Git. או שמפסיקים לנהל את השדה ב-Git, או מוסיפים ignoreDifferences (עם RespectIgnoreDifferences כדי שה-sync לא ידרוס), או מפעילים ServerSideApply כדי שה-field ownership יכובד." }
    }
  ],
  quiz: [
    {
      q: { en: "Someone runs kubectl edit on a Deployment managed by Argo CD with automated sync but selfHeal: false. What happens?", he: "מישהו מריץ kubectl edit על Deployment שמנוהל ע\"י Argo CD עם automated sync אבל selfHeal: false. מה קורה?" },
      options: [
        { en: "Argo CD reverts it within seconds", he: "Argo CD מחזיר את זה תוך שניות" },
        { en: "The app shows OutOfSync; the change stays until the next Git commit triggers a sync", he: "האפליקציה מוצגת כ-OutOfSync, והשינוי נשאר עד שקומיט חדש ב-Git יפעיל sync" },
        { en: "Argo CD deletes the Deployment", he: "Argo CD מוחק את ה-Deployment" },
        { en: "The edit is rejected by Argo CD's webhook", he: "ה-edit נדחה ע\"י webhook של Argo CD" }
      ],
      answer: 1,
      explain: { en: "Automated sync reacts to Git changes. Only selfHeal reacts to live drift. Argo CD has no admission webhook blocking edits by default.", he: "Automated sync מגיב לשינויים ב-Git. רק selfHeal מגיב ל-drift ב-live. ל-Argo CD אין כברירת מחדל admission webhook שחוסם edits." }
    },
    {
      q: { en: "Resources in sync-wave \"-1\", \"0\" and \"5\". In what order are they applied?", he: "משאבים ב-sync-wave \"-1\", \"0\" ו-\"5\". באיזה סדר הם מוחלים?" },
      options: [
        { en: "5, 0, -1", he: "5, 0, -1" },
        { en: "-1, 0, 5 — each wave waits for the previous to be healthy", he: "-1, 0, 5 – כל wave מחכה שהקודם יהיה healthy" },
        { en: "All in parallel; waves only affect deletion", he: "הכול במקביל; waves משפיעים רק על מחיקה" },
        { en: "Alphabetically by kind", he: "לפי סדר אלפביתי של kind" }
      ],
      answer: 1,
      explain: { en: "Lower waves go first, and Argo CD waits for health before the next wave. On pruning/deletion the order is reversed.", he: "Waves נמוכים קודם, ו-Argo CD מחכה ל-health לפני ה-wave הבא. במחיקה/prune הסדר הפוך." }
    },
    {
      q: { en: "Which ApplicationSet generator creates a preview environment for every open GitHub PR?", he: "איזה generator של ApplicationSet יוצר סביבת preview לכל PR פתוח ב-GitHub?" },
      options: [
        { en: "clusters", he: "clusters" },
        { en: "list", he: "list" },
        { en: "pullRequest", he: "pullRequest" },
        { en: "git directories", he: "git directories" }
      ],
      answer: 2,
      explain: { en: "The pullRequest generator polls the SCM for open PRs and exposes branch/number/sha to the template; the Application is removed when the PR closes.", he: "ה-pullRequest generator בודק ב-SCM אילו PRs פתוחים ומעביר branch/number/sha ל-template. ה-Application נמחק כשה-PR נסגר." }
    },
    {
      q: { en: "Why does helm list show nothing for a chart deployed by Argo CD?", he: "למה helm list לא מראה כלום עבור chart שנפרס ע\"י Argo CD?" },
      options: [
        { en: "Argo CD stores releases in a different namespace", he: "Argo CD שומר releases ב-namespace אחר" },
        { en: "It's a permissions issue with the helm CLI", he: "זו בעיית הרשאות של ה-helm CLI" },
        { en: "Helm releases are deleted after every sync", he: "Helm releases נמחקים אחרי כל sync" },
        { en: "Argo CD renders the chart with helm template and applies plain manifests itself", he: "Argo CD מרנדר את ה-chart עם helm template ומחיל manifests רגילים בעצמו" }
      ],
      answer: 3,
      explain: { en: "Argo CD uses Helm only as a renderer, so no release Secrets exist. Flux's helm-controller, by contrast, performs real Helm installs.", he: "Argo CD משתמש ב-Helm רק כ-renderer, אז אין Secrets של release. ה-helm-controller של Flux, לעומת זאת, עושה התקנות Helm אמיתיות." }
    }
  ],
  related: ["k8s-helm-gitops", "k8s-helm-deep", "k8s-argo-rollouts"]
});

// ---------------------------------------------------------------------------
// 25. Argo Rollouts: progressive delivery (+ Argo Workflows / Events)
// ---------------------------------------------------------------------------
window.INFRA.lessons.push({
  id: "k8s-argo-rollouts",
  track: "kubernetes",
  order: 25,
  icon: "🚦",
  level: 3,
  minutes: 19,
  title: { en: "Argo Rollouts: Canary, Blue-Green & Automated Analysis", he: "Argo Rollouts: Canary, Blue-Green ו-Analysis אוטומטי" },
  tldr: {
    en: "Argo Rollouts replaces the Deployment's all-or-nothing rolling update with stepped canary or blue-green releases that shift real traffic, query Prometheus at each step, and abort automatically when metrics go bad.",
    he: "Argo Rollouts מחליף את ה-rolling update של Deployment (הכול או כלום) בשחרורי canary או blue-green בשלבים, שמזיזים טראפיק אמיתי, שואלים את Prometheus בכל שלב ועושים abort אוטומטי כשה-metrics מתקלקלים."
  },
  intro: {
    en: `<p>Version 4.2 of <code>checkout</code> passes every test, and its Pods are Ready within seconds. The rolling update finishes, and Kubernetes reports success. Twenty minutes later support calls: 3% of the payments fail. Every user is already on the new version, because as far as Kubernetes could see, nothing was wrong.</p>
<p>Readiness only says that a Pod can answer. It doesn't say that the answers are good. In this lesson we'll release the same version to 5% of the traffic, let Prometheus judge it, and have the system go back by itself when the numbers are bad. We'll also see when blue-green is a better choice, and what the rest of the Argo family does.</p>`,
    he: `<p>גרסה 4.2 של <code>checkout</code> עוברת את כל הבדיקות, וה-Pods שלה Ready תוך שניות. ה-rolling update מסתיים, ו-Kubernetes מדווח על הצלחה. עשרים דקות אחר כך מתקשרים מהתמיכה: 3% מהתשלומים נכשלים. כל המשתמשים כבר על הגרסה החדשה, כי מבחינת Kubernetes הכול היה תקין.</p>
<p>Readiness אומר רק ש-Pod יכול לענות. הוא לא אומר שהתשובות טובות. בשיעור הזה נשחרר את אותה גרסה ל-5% מהטראפיק, ניתן ל-Prometheus לשפוט אותה, ונגרום למערכת לחזור אחורה לבד כשהמספרים רעים. נראה גם מתי blue-green עדיף, ומה עושה שאר משפחת Argo.</p>`
  },
  analogy: {
    en: "A new recipe in a restaurant chain. A Deployment's rolling update swaps the recipe in every branch one after another and hopes. A canary serves the new dish to 5% of customers, has a food critic (AnalysisTemplate) check the complaint rate for 10 minutes, then 25%, 50%, 100% — and if complaints spike, every branch instantly goes back to the old menu. Blue-green cooks the full new menu in a second kitchen, lets the staff taste it (preview service), then flips which kitchen serves the dining room.",
    he: "מתכון חדש ברשת מסעדות. rolling update של Deployment מחליף את המתכון בכל סניף אחד אחרי השני ומקווה לטוב. Canary מגיש את המנה החדשה ל-5% מהלקוחות, שולח מבקר אוכל (AnalysisTemplate) לבדוק את כמות התלונות 10 דקות, ואז 25%, 50%, 100% – ואם התלונות קופצות, כל הסניפים חוזרים מיד לתפריט הישן. Blue-green מבשל את כל התפריט החדש במטבח שני, נותן לצוות לטעום (preview service), ואז מחליף איזה מטבח משרת את האולם."
  },
  sections: [
    {
      h: { en: "What a rolling update can't see", he: "מה rolling update לא רואה" },
      body: {
        en: `<p>The <code>RollingUpdate</code> of a Deployment knows only <em>readiness</em>. If the new version passes its probe but returns 3% HTTP 500s, or doubles the p99 latency, Kubernetes happily rolls it to 100%. There's no pause to look, no traffic percentage that is independent of the number of Pods, and no automatic rollback by business metrics.</p>
<p><strong>Argo Rollouts</strong> adds a CRD called <code>Rollout</code>. It replaces the Deployment with the same Pod template, or points at an existing one with <code>workloadRef</code>. Its controller manages two ReplicaSets, <em>stable</em> and <em>canary</em>, and gives you three tools:</p>
<ul>
<li><strong>Canary</strong> moves a percentage of the traffic to the new version step by step, with pauses and checks in between.</li>
<li><strong>Blue-green</strong> runs the full new version next to the old one. You test it through a preview Service and then switch all the traffic at once. To roll back, you switch back.</li>
<li><strong>Analysis</strong> decides pass or fail. An <code>AnalysisTemplate</code> runs queries against Prometheus, Datadog, CloudWatch, New Relic, Wavefront, a web endpoint or a Kubernetes Job.</li>
</ul>
<p>One thing affects how precise a canary is. Without a traffic router, the weight is only the ratio of replicas (1 of 10 Pods ≈ 10%). With a <strong>traffic router</strong> (NGINX Ingress, Istio, AWS ALB, Traefik, Gateway API via plugin, SMI) you get exact weights, such as 1% of the traffic with 2 canary Pods, and you can route internal testers by header.</p>
<blockquote>💡 Real world: the payoff is MTTR. A bad release that would have hit 100% of the users for 20 minutes now hits 5% of them for 2 minutes, and the rollback happens before anybody opens the dashboard.</blockquote>
<p>Let's write one for <code>checkout</code>.</p>`,
        he: `<p>ה-<code>RollingUpdate</code> של Deployment מכיר רק <em>readiness</em>. אם הגרסה החדשה עוברת את ה-probe אבל מחזירה 3% של HTTP 500, או מכפילה את ה-p99 latency, Kubernetes ימשיך בשמחה עד 100%. אין עצירה כדי להסתכל, אין אחוז טראפיק שלא תלוי במספר ה-Pods, ואין rollback אוטומטי לפי metrics עסקיים.</p>
<p>בשביל זה <strong>Argo Rollouts</strong> מוסיף CRD בשם <code>Rollout</code>. הוא מחליף את ה-Deployment עם אותו Pod template, או מצביע על Deployment קיים בעזרת <code>workloadRef</code>. ה-controller שלו מנהל שני ReplicaSets, <em>stable</em> ו-<em>canary</em>, ונותן לך שלושה כלים:</p>
<ul>
<li><strong>Canary</strong> מעביר אחוז מהטראפיק לגרסה החדשה צעד אחרי צעד, עם עצירות ובדיקות באמצע.</li>
<li><strong>Blue-green</strong> מריץ את הגרסה החדשה במלואה ליד הישנה. בודקים אותה דרך preview Service ואז מעבירים את כל הטראפיק בבת אחת. כדי לעשות rollback מחליפים בחזרה.</li>
<li><strong>Analysis</strong> מחליט pass או fail. ה-<code>AnalysisTemplate</code> מריץ queries מול Prometheus, Datadog, CloudWatch, New Relic, Wavefront, web endpoint או Kubernetes Job.</li>
</ul>
<p>דבר אחד קובע כמה ה-canary מדויק. בלי traffic router, ה-weight הוא רק היחס בין ה-replicas (Pod אחד מתוך 10 ≈ 10%). עם <strong>traffic router</strong> (NGINX Ingress, Istio, AWS ALB, Traefik, Gateway API דרך plugin, SMI) מקבלים weights מדויקים, למשל 1% מהטראפיק עם 2 Pods של canary, ואפשר לנתב בודקים פנימיים לפי header.</p>
<blockquote>💡 מהשטח: התמורה היא MTTR. שחרור גרוע שהיה פוגע ב-100% מהמשתמשים במשך 20 דקות פוגע עכשיו ב-5% מהם במשך 2 דקות, וה-rollback קורה לפני שמישהו פותח את ה-dashboard.</blockquote>
<p>בוא נכתוב אחד בשביל <code>checkout</code>.</p>`
      }
    },
    {
      h: { en: "A canary, step by step", he: "Canary צעד אחרי צעד" },
      body: {
        en: `<p>The top half is a Deployment that you already know. The news is under <code>strategy</code>. Read the <code>steps</code> as a plan that you'd otherwise carry out by hand:</p>
<pre>apiVersion: argoproj.io/v1alpha1
kind: Rollout
metadata: { name: checkout }
spec:
  replicas: 10
  revisionHistoryLimit: 3
  selector: { matchLabels: { app: checkout } }
  template:              # identical to a Deployment's Pod template
    metadata: { labels: { app: checkout } }
    spec: { containers: [ { name: app, image: ghcr.io/acme/checkout:4.2.0, ports: [ { containerPort: 8080 } ] } ] }
  strategy:
    canary:
      stableService: checkout-stable
      canaryService: checkout-canary
      trafficRouting:
        nginx: { stableIngress: checkout }       # controller creates checkout-canary ingress w/ weight
        # istio: { virtualService: { name: checkout, routes: [primary] } }
      analysis:                                   # background analysis for the whole rollout
        templates: [ { templateName: success-rate } ]
        startingStep: 1
        args: [ { name: service, value: checkout-canary } ]
      steps:
        - setWeight: 5
        - pause: { duration: 5m }
        - setWeight: 25
        - pause: { duration: 10m }
        - analysis:                               # inline gate: must pass to continue
            templates: [ { templateName: p99-latency } ]
        - setWeight: 50
        - pause: {}                               # wait for a human: kubectl argo rollouts promote
        - setWeight: 100</pre>
<p>When a new image arrives, Rollouts creates the canary ReplicaSet, sets the ingress weight to 5%, waits 5 minutes, and continues to the next step. The background analysis runs all the time from step 1. The <code>analysis</code> that appears as a step blocks until its AnalysisRun completes. And <code>pause: {}</code>, with no duration, waits forever for a person to run <code>promote</code>.</p>
<p>If any analysis fails, the Rollout <strong>aborts</strong>: the weight goes back to 0, the canary scales down, and the status becomes <code>Degraded</code>. The stable version never stopped serving.</p>
<p>The example uses NGINX, because many clusters still have it. Ingress NGINX was retired in March 2026, though, so for a new cluster choose another router. The forward-looking choice is the <strong>Gateway API plugin</strong> (<code>argoproj-labs/gatewayAPI</code>), which edits the backendRef weights of an <code>HTTPRoute</code>.</p>
<p>The plan mentions a template called <code>success-rate</code>. That's the judge, and we haven't written it yet.</p>`,
        he: `<p>החצי העליון הוא Deployment שאתה כבר מכיר. החידוש נמצא תחת <code>strategy</code>. קרא את ה-<code>steps</code> כמו תוכנית שאחרת היית מבצע ביד:</p>
<pre>apiVersion: argoproj.io/v1alpha1
kind: Rollout
metadata: { name: checkout }
spec:
  replicas: 10
  revisionHistoryLimit: 3
  selector: { matchLabels: { app: checkout } }
  template:              # identical to a Deployment's Pod template
    metadata: { labels: { app: checkout } }
    spec: { containers: [ { name: app, image: ghcr.io/acme/checkout:4.2.0, ports: [ { containerPort: 8080 } ] } ] }
  strategy:
    canary:
      stableService: checkout-stable
      canaryService: checkout-canary
      trafficRouting:
        nginx: { stableIngress: checkout }       # controller creates checkout-canary ingress w/ weight
        # istio: { virtualService: { name: checkout, routes: [primary] } }
      analysis:                                   # background analysis for the whole rollout
        templates: [ { templateName: success-rate } ]
        startingStep: 1
        args: [ { name: service, value: checkout-canary } ]
      steps:
        - setWeight: 5
        - pause: { duration: 5m }
        - setWeight: 25
        - pause: { duration: 10m }
        - analysis:                               # inline gate: must pass to continue
            templates: [ { templateName: p99-latency } ]
        - setWeight: 50
        - pause: {}                               # wait for a human: kubectl argo rollouts promote
        - setWeight: 100</pre>
<p>כשמגיע image חדש, Rollouts יוצר את ה-ReplicaSet של ה-canary, קובע ב-ingress weight של 5%, מחכה 5 דקות וממשיך לשלב הבא. ה-analysis שברקע רץ כל הזמן, החל משלב 1. ה-<code>analysis</code> שמופיע כשלב חוסם עד שה-AnalysisRun שלו מסתיים. ו-<code>pause: {}</code>, בלי duration, מחכה בלי הגבלה שאדם יריץ <code>promote</code>.</p>
<p>אם analysis כלשהו נכשל, ה-Rollout עושה <strong>abort</strong>: ה-weight חוזר ל-0, ה-canary יורד, והסטטוס הופך ל-<code>Degraded</code>. הגרסה היציבה לא הפסיקה לשרת לרגע.</p>
<p>בדוגמה מופיע NGINX, כי הוא עדיין קיים בהרבה clusters. אבל Ingress NGINX יצא לגמלאות במרץ 2026, אז ב-cluster חדש בחר router אחר. הבחירה לעתיד היא ה-<strong>plugin של Gateway API</strong> (<code>argoproj-labs/gatewayAPI</code>), שמשנה את ה-weights של backendRef בתוך <code>HTTPRoute</code>.</p>
<p>התוכנית מזכירה template בשם <code>success-rate</code>. הוא השופט, ועוד לא כתבנו אותו.</p>`
      }
    },
    {
      h: { en: "Turning a metric into a verdict: AnalysisTemplate", he: "להפוך metric לפסק דין: AnalysisTemplate" },
      body: {
        en: `<p>An AnalysisTemplate is a query, a condition, and a rule for how many failures you accept. This one asks which part of the requests didn't end in a 5xx:</p>
<pre>apiVersion: argoproj.io/v1alpha1
kind: AnalysisTemplate
metadata: { name: success-rate }
spec:
  args: [ { name: service } ]
  metrics:
    - name: success-rate
      interval: 1m             # measure every minute
      count: 10                # 10 measurements (background: until rollout ends if omitted)
      failureLimit: 2          # 3rd failed measurement =&gt; Failed =&gt; abort
      successCondition: result[0] &gt;= 0.99
      provider:
        prometheus:
          address: http://prometheus.monitoring:9090
          query: |
            sum(rate(http_requests_total{service="{{args.service}}",code!~"5.."}[2m]))
            /
            sum(rate(http_requests_total{service="{{args.service}}"}[2m]))</pre>
<p>Every minute it measures the success rate, and 99% or more is a pass. Two bad measurements are forgiven and the third one aborts the release. Each run is recorded in an <strong>AnalysisRun</strong> that ends as <code>Successful</code>, <code>Failed</code>, <code>Inconclusive</code> (no condition matched, so the Rollout pauses for a person) or <code>Error</code> (the query itself failed; <code>consecutiveErrorLimit</code>, default 4).</p>
<p>A fixed number like 0.99 has a weakness. If the whole service has a bad hour, you'll blame the canary for it. When traffic varies, <strong>compare the canary with stable</strong>: query both services and require <code>canary_error_rate &lt;= stable_error_rate * 1.2</code>. You can also use an <code>Experiment</code> to start a baseline and a canary that get identical traffic.</p>
<p><strong>Low traffic is the other enemy.</strong> At 5% of 20 RPS the canary gets one request per second, and two 500s look like a 3% error rate. Require a minimum number of requests in the query, or pause longer. Once you have a check that you trust, publish it as a <code>ClusterAnalysisTemplate</code>, so that all namespaces share one standard "golden signals" gate.</p>
<blockquote>⚠️ Production tip: test the failure path. Deploy a deliberately broken image to staging (one that returns 500 on 10% of requests), and check that the Rollout really aborts. A typo in the PromQL that returns an empty vector makes <code>result[0]</code> error out, and nobody notices until the day it matters.</blockquote>
<p>A canary assumes that two versions can serve users at the same time. What if yours can't?</p>`,
        he: `<p>AnalysisTemplate הוא query, תנאי, וכלל שאומר כמה כישלונות מותרים. זה שכאן שואל איזה חלק מה-requests לא הסתיים ב-5xx:</p>
<pre>apiVersion: argoproj.io/v1alpha1
kind: AnalysisTemplate
metadata: { name: success-rate }
spec:
  args: [ { name: service } ]
  metrics:
    - name: success-rate
      interval: 1m             # measure every minute
      count: 10                # 10 measurements (background: until rollout ends if omitted)
      failureLimit: 2          # 3rd failed measurement =&gt; Failed =&gt; abort
      successCondition: result[0] &gt;= 0.99
      provider:
        prometheus:
          address: http://prometheus.monitoring:9090
          query: |
            sum(rate(http_requests_total{service="{{args.service}}",code!~"5.."}[2m]))
            /
            sum(rate(http_requests_total{service="{{args.service}}"}[2m]))</pre>
<p>כל דקה הוא מודד את ה-success rate, ו-99% ומעלה זה מעבר. על שתי מדידות רעות סולחים, והשלישית עושה abort לשחרור. כל ריצה נרשמת ב-<strong>AnalysisRun</strong> שמסתיים כ-<code>Successful</code>, <code>Failed</code>, <code>Inconclusive</code> (אף תנאי לא התקיים, ולכן ה-Rollout נעצר ומחכה לאדם) או <code>Error</code> (ה-query עצמו נכשל; <code>consecutiveErrorLimit</code>, ברירת מחדל 4).</p>
<p>למספר קבוע כמו 0.99 יש חולשה. אם לכל השירות יש שעה רעה, תאשים בזה את ה-canary. כשהטראפיק משתנה, <strong>השווה את ה-canary ל-stable</strong>: שאל את שני ה-services ודרוש <code>canary_error_rate &lt;= stable_error_rate * 1.2</code>. אפשר גם להשתמש ב-<code>Experiment</code> כדי להרים baseline ו-canary שמקבלים טראפיק זהה.</p>
<p><strong>טראפיק נמוך הוא האויב השני.</strong> ב-5% מתוך 20 RPS ה-canary מקבל request אחד בשנייה, ושתי שגיאות 500 נראות כמו 3% שגיאות. דרוש מינימום requests ב-query, או חכה יותר זמן. כשיש לך בדיקה שאתה סומך עליה, פרסם אותה כ-<code>ClusterAnalysisTemplate</code>, כדי שכל ה-namespaces ישתמשו באותו gate סטנדרטי של "golden signals".</p>
<blockquote>⚠️ טיפ לפרודקשן: בדוק את מסלול הכישלון. עשה deploy ב-staging ל-image שבור בכוונה (כזה שמחזיר 500 על 10% מה-requests), וודא שה-Rollout באמת עושה abort. שגיאת כתיב ב-PromQL שמחזירה vector ריק גורמת ל-<code>result[0]</code> להיכשל, ואף אחד לא שם לב עד היום שבו זה חשוב.</blockquote>
<p>ה-canary מניח ששתי גרסאות יכולות לשרת משתמשים באותו זמן. ומה אם אצלך הן לא יכולות?</p>`
      }
    },
    {
      h: { en: "Blue-green, the commands you'll use, and Flagger", he: "Blue-green, הפקודות שתשתמש בהן, ו-Flagger" },
      body: {
        en: `<p>Then use blue-green. The new version comes up in full behind a second Service, and the switch is made at once. Look at the two analyses here, one before the switch and one after it:</p>
<pre>strategy:
  blueGreen:
    activeService: checkout            # production traffic
    previewService: checkout-preview   # testers / smoke tests hit the new version
    autoPromotionEnabled: false        # wait for promote
    prePromotionAnalysis:  { templates: [ { templateName: smoke-tests } ] }
    postPromotionAnalysis: { templates: [ { templateName: success-rate } ], args: [ { name: service, value: checkout } ] }
    scaleDownDelaySeconds: 600         # keep old (blue) Pods 10 min for instant rollback</pre>
<p>The controller switches by changing the Services' selectors to the new ReplicaSet's <code>rollouts-pod-template-hash</code>. The old Pods stay for another 10 minutes, so a rollback is instant. The cost is 2× the capacity during the release. It suits apps that can't run two versions under mixed traffic, such as clients that are sensitive to the schema, or websockets.</p>
<p>With both strategies you work through the kubectl plugin. The first command is the one you'll keep open during a release:</p>
<pre>kubectl argo rollouts get rollout checkout --watch     # live tree: steps, weights, analysis runs
kubectl argo rollouts promote checkout                 # continue past a pause
kubectl argo rollouts promote checkout --full          # skip remaining steps
kubectl argo rollouts abort checkout                   # back to stable, status Degraded
kubectl argo rollouts retry rollout checkout           # retry after an abort
kubectl argo rollouts undo checkout                    # roll back to previous revision
kubectl argo rollouts set image checkout app=ghcr.io/acme/checkout:4.2.1
kubectl argo rollouts dashboard                        # local UI on :3100</pre>
<p>Notice the difference between <code>abort</code> and <code>undo</code>. The first stops the current release and returns the traffic to stable, and the second goes back to the previous revision. In a GitOps setup you'd do the second one with a commit.</p>
<p><strong>Flagger</strong> (Flux family, CNCF) is the main alternative. You keep a normal Deployment and add a <code>Canary</code> resource. Flagger generates <code>-primary</code> and <code>-canary</code> copies, manages the weights in the mesh or ingress (Istio, Linkerd, NGINX, Contour, Gloo, Gateway API), and runs <code>MetricTemplate</code> checks plus webhooks, for example for load tests. Choose Argo Rollouts if you use Argo CD and want an explicit list of steps and its UI. Choose Flagger if you use Flux, or want to keep ordinary Deployments.</p>
<p>The name Argo has now appeared on two different tools. There are two more.</p>`,
        he: `<p>אז משתמשים ב-blue-green. הגרסה החדשה עולה במלואה מאחורי Service שני, וההחלפה נעשית בבת אחת. הסתכל כאן על שני ה-analyses, אחד לפני ההחלפה ואחד אחריה:</p>
<pre>strategy:
  blueGreen:
    activeService: checkout            # production traffic
    previewService: checkout-preview   # testers / smoke tests hit the new version
    autoPromotionEnabled: false        # wait for promote
    prePromotionAnalysis:  { templates: [ { templateName: smoke-tests } ] }
    postPromotionAnalysis: { templates: [ { templateName: success-rate } ], args: [ { name: service, value: checkout } ] }
    scaleDownDelaySeconds: 600         # keep old (blue) Pods 10 min for instant rollback</pre>
<p>ה-controller מבצע את ההחלפה בכך שהוא משנה את ה-selectors של ה-Services ל-<code>rollouts-pod-template-hash</code> של ה-ReplicaSet החדש. ה-Pods הישנים נשארים עוד 10 דקות, ולכן rollback הוא מיידי. המחיר הוא פי 2 capacity בזמן השחרור. זה מתאים לאפליקציות שלא יכולות להריץ שתי גרסאות תחת טראפיק מעורב, כמו clients רגישים ל-schema או websockets.</p>
<p>בשתי האסטרטגיות עובדים דרך ה-plugin של kubectl. את הפקודה הראשונה תשאיר פתוחה לאורך כל השחרור:</p>
<pre>kubectl argo rollouts get rollout checkout --watch     # live tree: steps, weights, analysis runs
kubectl argo rollouts promote checkout                 # continue past a pause
kubectl argo rollouts promote checkout --full          # skip remaining steps
kubectl argo rollouts abort checkout                   # back to stable, status Degraded
kubectl argo rollouts retry rollout checkout           # retry after an abort
kubectl argo rollouts undo checkout                    # roll back to previous revision
kubectl argo rollouts set image checkout app=ghcr.io/acme/checkout:4.2.1
kubectl argo rollouts dashboard                        # local UI on :3100</pre>
<p>שים לב להבדל בין <code>abort</code> ל-<code>undo</code>. הראשון עוצר את השחרור הנוכחי ומחזיר את הטראפיק ל-stable, והשני חוזר ל-revision הקודם. בסביבת GitOps תעשה את השני בעזרת commit.</p>
<p>האלטרנטיבה העיקרית היא <strong>Flagger</strong> (ממשפחת Flux, CNCF). משאירים Deployment רגיל ומוסיפים משאב <code>Canary</code>. הוא מייצר עותקים בשם <code>-primary</code> ו-<code>-canary</code>, מנהל את ה-weights ב-mesh או ב-ingress (Istio, Linkerd, NGINX, Contour, Gloo, Gateway API), ומריץ בדיקות <code>MetricTemplate</code> ועוד webhooks, למשל ל-load tests. בחר ב-Argo Rollouts אם אתה עובד עם Argo CD ורוצה רשימת steps מפורשת ואת ה-UI שלו. בחר ב-Flagger אם אתה עובד עם Flux, או רוצה להישאר עם Deployments רגילים.</p>
<p>השם Argo כבר הופיע על שני כלים שונים. יש עוד שניים.</p>`
      }
    },
    {
      h: { en: "The rest of the Argo family: Workflows and Events", he: "שאר משפחת Argo: Workflows ו-Events" },
      body: {
        en: `<p><strong>Argo Workflows</strong> runs pipelines on Kubernetes. Each step is a Pod, the steps form a sequence or a <strong>DAG</strong>, and outputs pass between them as parameters or artifacts (S3/GCS/MinIO). People use it for CI, data processing and ML, and Kubeflow Pipelines runs on it. The main objects are <code>Workflow</code>, the reusable <code>WorkflowTemplate</code> and the scheduled <code>CronWorkflow</code>. In this training pipeline, follow the <code>dependencies</code>:</p>
<pre>apiVersion: argoproj.io/v1alpha1
kind: Workflow
metadata: { generateName: train- }
spec:
  entrypoint: pipeline
  templates:
    - name: pipeline
      dag:
        tasks:
          - { name: extract,  template: run, arguments: { parameters: [ { name: cmd, value: extract } ] } }
          - { name: features, template: run, dependencies: [extract], arguments: { parameters: [ { name: cmd, value: features } ] } }
          - { name: train,    template: run, dependencies: [features], arguments: { parameters: [ { name: cmd, value: train } ] } }
          - { name: report,   template: run, dependencies: [extract], arguments: { parameters: [ { name: cmd, value: report } ] } }
    - name: run
      inputs: { parameters: [ { name: cmd } ] }
      container: { image: ghcr.io/acme/ml:1.9, args: ["{{inputs.parameters.cmd}}"] }</pre>
<p>After <code>extract</code> finishes, <code>features</code> and <code>report</code> start in parallel, because both depend only on it. <code>train</code> waits for <code>features</code>.</p>
<p><strong>Argo Events</strong> decides when to start such a thing. An <code>EventSource</code> (GitHub webhook, SQS, Kafka, S3, cron, calendar) publishes to an <code>EventBus</code> (NATS JetStream). A <code>Sensor</code> with dependencies and filters then fires <em>triggers</em>: create a Workflow, a Job or an Argo Rollout, or make an HTTP call. A typical chain is "file lands in S3 → Sensor → Workflow DAG → results to a bucket".</p>
<p>So the family divides the work like this: <strong>CD</strong> decides what runs, <strong>Rollouts</strong> decides how it's released, <strong>Workflows</strong> runs jobs and pipelines, and <strong>Events</strong> starts things.</p>
<p>Back to <code>checkout</code> 4.2. With the Rollout from this lesson, its errors would have appeared at 5% of the traffic. The analysis would have failed three times, and the weight would have gone back to 0 before support heard about it. It isn't free: you need a trustworthy metric, enough traffic to measure, and two versions that can share one database.</p>
<p>That last condition is the one people forget, and <a href="#/lesson/rel-deployments">deployment strategies</a> covers it. If your Rollouts will live in Git, read <a href="#/lesson/k8s-argocd">Argo CD in depth</a> as well.</p>`,
        he: `<p><strong>Argo Workflows</strong> מריץ pipelines על Kubernetes. כל שלב הוא Pod, השלבים יוצרים רצף או <strong>DAG</strong>, ו-outputs עוברים ביניהם כ-parameters או artifacts (S3/GCS/MinIO). משתמשים בו ל-CI, לעיבוד דאטה ול-ML, וגם Kubeflow Pipelines רץ עליו. האובייקטים המרכזיים הם <code>Workflow</code>, ה-<code>WorkflowTemplate</code> לשימוש חוזר וה-<code>CronWorkflow</code> המתוזמן. ב-pipeline האימון הזה, עקוב אחרי ה-<code>dependencies</code>:</p>
<pre>apiVersion: argoproj.io/v1alpha1
kind: Workflow
metadata: { generateName: train- }
spec:
  entrypoint: pipeline
  templates:
    - name: pipeline
      dag:
        tasks:
          - { name: extract,  template: run, arguments: { parameters: [ { name: cmd, value: extract } ] } }
          - { name: features, template: run, dependencies: [extract], arguments: { parameters: [ { name: cmd, value: features } ] } }
          - { name: train,    template: run, dependencies: [features], arguments: { parameters: [ { name: cmd, value: train } ] } }
          - { name: report,   template: run, dependencies: [extract], arguments: { parameters: [ { name: cmd, value: report } ] } }
    - name: run
      inputs: { parameters: [ { name: cmd } ] }
      container: { image: ghcr.io/acme/ml:1.9, args: ["{{inputs.parameters.cmd}}"] }</pre>
<p>אחרי ש-<code>extract</code> מסתיים, <code>features</code> ו-<code>report</code> מתחילים במקביל, כי שניהם תלויים רק בו. לעומתם <code>train</code> מחכה ל-<code>features</code>.</p>
<p>מתי מתחילים דבר כזה? את זה מחליט <strong>Argo Events</strong>. ה-<code>EventSource</code> (GitHub webhook, SQS, Kafka, S3, cron, calendar) מפרסם ל-<code>EventBus</code> (NATS JetStream). אחר כך <code>Sensor</code> עם dependencies ו-filters מפעיל <em>triggers</em>: ליצור Workflow, Job או Argo Rollout, או לבצע קריאת HTTP. שרשרת טיפוסית היא "קובץ נוחת ב-S3 ← Sensor ← DAG של Workflow ← תוצאות ל-bucket".</p>
<p>אז המשפחה מחלקת את העבודה ככה: <strong>CD</strong> מחליט מה רץ, <strong>Rollouts</strong> מחליט איך משחררים, <strong>Workflows</strong> מריץ jobs ו-pipelines, ו-<strong>Events</strong> מתניע את הכול.</p>
<p>נחזור לגרסה 4.2 של <code>checkout</code>. עם ה-Rollout מהשיעור הזה, השגיאות שלה היו מופיעות ב-5% מהטראפיק. ה-analysis היה נכשל שלוש פעמים, וה-weight היה חוזר ל-0 לפני שהתמיכה הייתה שומעת על זה. זה לא בחינם: צריך metric שאפשר לסמוך עליו, מספיק טראפיק למדוד, ושתי גרסאות שיכולות לחלוק מסד נתונים אחד.</p>
<p>את התנאי האחרון שוכחים הכי הרבה, והשיעור על <a href="#/lesson/rel-deployments">אסטרטגיות deployment</a> עוסק בו. אם ה-Rollouts שלך יחיו ב-Git, קרא גם את <a href="#/lesson/k8s-argocd">השיעור על Argo CD לעומק</a>.</p>`
      }
    }
  ],
  diagram: `                      Ingress / VirtualService / HTTPRoute
 users ----------------->  weights:  stable 95%  |  canary 5%
                                 |                      |
                     checkout-stable svc        checkout-canary svc
                                 |                      |
                       RS stable (v4.1, 10)      RS canary (v4.2, 1)

 steps:  setWeight 5 -> pause 5m -> 25 -> pause 10m -> [analysis p99] -> 50 -> pause{} -> 100
                     \\______ background AnalysisRun: success-rate every 1m ______/
                                         |
                       result[0] >= 0.99 ?  yes -> continue
                                            no x3 -> ABORT: weight 0, canary scaled down,
                                                     Rollout Degraded, stable untouched`,
  handsOn: [
    { cmd: "kubectl create namespace argo-rollouts && kubectl apply -n argo-rollouts -f https://github.com/argoproj/argo-rollouts/releases/latest/download/install.yaml", what: { en: "Install the Argo Rollouts controller and CRDs.", he: "להתקין את ה-controller וה-CRDs של Argo Rollouts." } },
    { cmd: "kubectl argo rollouts get rollout checkout --watch", what: { en: "Live view of a rollout: current step, canary weight, ReplicaSets and AnalysisRuns.", he: "תצוגה חיה של rollout: השלב הנוכחי, ה-weight של ה-canary, ה-ReplicaSets וה-AnalysisRuns." } },
    { cmd: "kubectl argo rollouts set image checkout app=ghcr.io/acme/checkout:4.2.1", what: { en: "Start a new canary by changing the image (in GitOps, commit the tag instead).", he: "להתחיל canary חדש ע\"י שינוי ה-image (ב-GitOps עושים commit ל-tag במקום)." } },
    { cmd: "kubectl argo rollouts promote checkout", what: { en: "Continue past an indefinite pause step (manual approval gate).", he: "להמשיך אחרי pause בלי הגבלת זמן (שער אישור ידני)." } },
    { cmd: "kubectl argo rollouts abort checkout && kubectl argo rollouts retry rollout checkout", what: { en: "Abort back to stable immediately; later retry the same revision after a fix.", he: "לעשות abort מיד חזרה ל-stable; אחר כך retry לאותו revision אחרי תיקון." } },
    { cmd: "kubectl get analysisruns -n default --sort-by=.metadata.creationTimestamp && kubectl describe analysisrun $(kubectl get analysisruns -o name | tail -1 | cut -d/ -f2)", what: { en: "Inspect the latest AnalysisRun's measurements to see exactly why a canary failed.", he: "לבדוק את ה-measurements של ה-AnalysisRun האחרון ולראות בדיוק למה canary נכשל." } },
    { cmd: "kubectl argo rollouts dashboard", what: { en: "Open the local Rollouts UI on http://localhost:3100.", he: "לפתוח את ה-UI המקומי של Rollouts ב-http://localhost:3100." } },
    { cmd: "argo submit -n argo --watch https://raw.githubusercontent.com/argoproj/argo-workflows/main/examples/dag-diamond.yaml", what: { en: "Run a sample Argo Workflows DAG and watch its steps execute as Pods.", he: "להריץ DAG לדוגמה של Argo Workflows ולצפות בשלבים רצים כ-Pods." } }
  ],
  mnemonic: {
    en: "\"Weigh, Wait, Weigh-in\": setWeight, pause, analysis — repeat until 100. Canary = dimmer switch, blue-green = light switch.",
    he: "\"מזיזים, מחכים, שוקלים\": setWeight, pause, analysis – וחוזר חלילה עד 100. Canary = דימר, blue-green = מתג."
  },
  pitfalls: [
    { en: "Analysing a canary that gets almost no traffic. At 5% of a low-RPS service, a single error is a huge percentage, or the query returns no data. Add a minimum-traffic condition and pause long enough.", he: "לנתח canary שכמעט לא מקבל טראפיק. ב-5% משירות עם RPS נמוך, שגיאה בודדת היא אחוז ענק, או שה-query לא מחזיר דאטה. מוסיפים תנאי של מינימום טראפיק ומחכים מספיק זמן." },
    { en: "Using a canary without a traffic router and expecting setWeight: 5 with 3 replicas. Rollouts can only approximate by Pod count, so 5% becomes 1 of 3 Pods ≈ 33%.", he: "להשתמש ב-canary בלי traffic router ולצפות ש-setWeight: 5 עם 3 replicas יעבוד. Rollouts יכול רק להעריך לפי מספר Pods, אז 5% הופך ל-Pod אחד מתוך 3 ≈ 33%." },
    { en: "Breaking DB schema compatibility. Canary and blue-green both run old and new versions at the same time against the same database; migrations must be backward compatible (expand/contract).", he: "לשבור תאימות של schema ב-DB. גם canary וגם blue-green מריצים גרסה ישנה וחדשה באותו זמן מול אותו DB; migrations חייבים להיות backward compatible (expand/contract)." },
    { en: "Letting Argo CD fight the Rollout. Argo CD needs to know Rollout health (built in) and should not manage the weights on the canary Ingress/VirtualService that the Rollouts controller mutates — ignoreDifferences on those fields.", he: "לתת ל-Argo CD להילחם ב-Rollout. Argo CD צריך להכיר את ה-health של Rollout (מובנה), ואסור לו לנהל את ה-weights ב-Ingress/VirtualService של ה-canary שה-controller של Rollouts משנה – ignoreDifferences על השדות האלה." }
  ],
  interview: [
    {
      q: { en: "How does Argo Rollouts decide to roll back a canary automatically?", he: "איך Argo Rollouts מחליט לעשות rollback אוטומטי ל-canary?" },
      a: { en: "Through AnalysisRuns created from AnalysisTemplates — either in the background during the whole rollout or as inline steps. Each metric runs a provider query (e.g. Prometheus success rate) every interval and evaluates successCondition/failureCondition. When failed measurements exceed failureLimit (or errors exceed consecutiveErrorLimit), the AnalysisRun fails, the Rollout aborts: traffic weight returns to 0, the canary ReplicaSet scales down, and the Rollout is marked Degraded while stable keeps serving.", he: "דרך AnalysisRuns שנוצרים מ-AnalysisTemplates – או ברקע לאורך כל ה-rollout או כשלבים inline. כל metric מריץ query מול provider (למשל success rate ב-Prometheus) כל interval ובודק successCondition/failureCondition. כשמספר ה-measurements שנכשלו עובר את failureLimit (או שהשגיאות עוברות את consecutiveErrorLimit), ה-AnalysisRun נכשל וה-Rollout עושה abort: ה-weight חוזר ל-0, ה-ReplicaSet של ה-canary יורד, וה-Rollout מסומן Degraded בזמן שה-stable ממשיך לשרת." }
    },
    {
      q: { en: "Canary or blue-green — when would you choose each?", he: "Canary או blue-green – מתי בוחרים כל אחד?" },
      a: { en: "Canary when you want to limit blast radius and validate with real traffic gradually, have enough traffic for statistical signal, and a traffic router for precise weights. Blue-green when the app can't tolerate mixed versions serving users simultaneously, you need a full pre-production test against the real environment, or you want an instant flip back — at the cost of 2× capacity during the release.", he: "Canary כשרוצים להגביל את ה-blast radius ולאמת בהדרגה עם טראפיק אמיתי, יש מספיק טראפיק לאות סטטיסטי, ויש traffic router ל-weights מדויקים. Blue-green כשהאפליקציה לא סובלת שתי גרסאות שמשרתות משתמשים במקביל, צריך בדיקה מלאה מול הסביבה האמיתית לפני החשיפה, או רוצים החלפה חזרה מיידית – במחיר של פי 2 capacity בזמן השחרור." }
    }
  ],
  quiz: [
    {
      q: { en: "What does a canary step <code>pause: {}</code> (no duration) do?", he: "מה עושה שלב canary של <code>pause: {}</code> (בלי duration)?" },
      options: [
        { en: "Pauses for the default 30 seconds", he: "עוצר ל-30 שניות של ברירת מחדל" },
        { en: "Waits indefinitely until someone runs promote", he: "מחכה בלי הגבלה עד שמישהו מריץ promote" },
        { en: "Skips to the next step immediately", he: "מדלג מיד לשלב הבא" },
        { en: "Aborts the rollout", he: "עושה abort ל-rollout" }
      ],
      answer: 1,
      explain: { en: "An empty pause is a manual gate: the Rollout stays Paused until kubectl argo rollouts promote (or the UI/API).", he: "pause ריק הוא שער ידני: ה-Rollout נשאר Paused עד kubectl argo rollouts promote (או דרך ה-UI/API)." }
    },
    {
      q: { en: "An AnalysisRun with failureLimit: 2 gets 3 failed measurements. Result?", he: "ל-AnalysisRun עם failureLimit: 2 יש 3 measurements שנכשלו. מה התוצאה?" },
      options: [
        { en: "Inconclusive; the Rollout continues", he: "Inconclusive; ה-Rollout ממשיך" },
        { en: "The AnalysisRun fails and the Rollout aborts back to stable", he: "ה-AnalysisRun נכשל וה-Rollout עושה abort חזרה ל-stable" },
        { en: "The Rollout pauses for 2 minutes and retries", he: "ה-Rollout עוצר ל-2 דקות ומנסה שוב" },
        { en: "Nothing until count is reached", he: "כלום עד שמגיעים ל-count" }
      ],
      answer: 1,
      explain: { en: "failureLimit is the number of failures tolerated; exceeding it fails the run immediately, which aborts the Rollout.", he: "failureLimit הוא מספר הכישלונות שנסבלים; חריגה ממנו מכשילה את הריצה מיד, וזה גורם ל-abort של ה-Rollout." }
    },
    {
      q: { en: "Without any traffic router, how does setWeight: 20 work on a 10-replica Rollout?", he: "בלי traffic router בכלל, איך setWeight: 20 עובד ב-Rollout עם 10 replicas?" },
      options: [
        { en: "It fails validation", he: "הוא נכשל בולידציה" },
        { en: "kube-proxy sends exactly 20% via iptables weights", he: "kube-proxy שולח בדיוק 20% דרך weights ב-iptables" },
        { en: "Traffic is split by request headers", he: "הטראפיק מתחלק לפי headers" },
        { en: "About 2 canary Pods and 8 stable Pods behind the same Service, so roughly 20%", he: "בערך 2 Pods של canary ו-8 של stable מאחורי אותו Service, אז בערך 20%" }
      ],
      answer: 3,
      explain: { en: "Basic canary approximates weight via replica counts behind one Service. Precise percentages and header routing require a traffic router.", he: "Canary בסיסי מעריך את ה-weight לפי מספר ה-replicas מאחורי Service אחד. אחוזים מדויקים ו-routing לפי headers דורשים traffic router." }
    },
    {
      q: { en: "Which tool keeps your normal Deployment and generates <code>-primary</code>/<code>-canary</code> copies?", he: "איזה כלי משאיר את ה-Deployment הרגיל שלך ומייצר עותקים של <code>-primary</code>/<code>-canary</code>?" },
      options: [
        { en: "Argo Rollouts", he: "Argo Rollouts" },
        { en: "Flagger", he: "Flagger" },
        { en: "Argo Workflows", he: "Argo Workflows" },
        { en: "KEDA", he: "KEDA" }
      ],
      answer: 1,
      explain: { en: "Flagger wraps a standard Deployment with a Canary CR. Argo Rollouts uses its own Rollout CRD (or workloadRef to a Deployment it scales to zero).", he: "Flagger עוטף Deployment רגיל עם Canary CR. Argo Rollouts משתמש ב-CRD משלו בשם Rollout (או workloadRef ל-Deployment שהוא מוריד ל-0)." }
    }
  ],
  related: ["rel-deployments", "k8s-argocd", "k8s-deployments"]
});

// ---------------------------------------------------------------------------
// 26. Kubernetes cost
// ---------------------------------------------------------------------------
window.INFRA.lessons.push({
  id: "k8s-cost",
  track: "kubernetes",
  order: 26,
  icon: "💸",
  level: 3,
  minutes: 18,
  title: { en: "Kubernetes Cost: Requests, Idle Capacity, OpenCost & Rightsizing", he: "עלויות ב-Kubernetes: Requests, Capacity בטל, OpenCost ו-Rightsizing" },
  tldr: {
    en: "You pay for nodes, nodes are sized by requests, not usage — so cost work is shrinking requests to reality (rightsizing), shrinking nodes to requests (bin-packing, consolidation), and buying the remaining capacity cheaper (spot, ARM, commitments).",
    he: "משלמים על nodes, וגודל ה-nodes נקבע לפי requests ולא לפי שימוש – אז עבודת עלויות היא לכווץ requests למציאות (rightsizing), לכווץ nodes ל-requests (bin-packing, consolidation), ולקנות את מה שנשאר בזול (spot, ARM, התחייבויות)."
  },
  intro: {
    en: `<p>The finance team sends you a single line from the cloud bill: "EC2: $48,210". It's higher than last month, and they'd like to know why. You open Grafana, and the average CPU of the cluster is below 20%. So you are paying more and more for machines that do almost nothing. How is that possible?</p>
<p>It's possible because Kubernetes doesn't buy machines for what your Pods <em>use</em>. It buys them for what your Pods <em>ask for</em>. In this lesson we'll split the bill into three layers, find out which team stands behind each part, shrink the requests without breaking anything, and only then look for cheaper machines.</p>`,
    he: `<p>צוות הכספים שולח לך שורה אחת מהחשבון של הענן: "EC2: $48,210". זה יותר מהחודש הקודם, והם רוצים לדעת למה. אתה פותח את Grafana, וממוצע ה-CPU של ה-cluster מתחת ל-20%. כלומר אתה משלם יותר ויותר על מכונות שלא עושות כמעט כלום. איך זה ייתכן?</p>
<p>זה ייתכן כי Kubernetes לא קונה מכונות לפי מה שה-Pods שלך <em>צורכים</em>. הוא קונה לפי מה שהם <em>מבקשים</em>. בשיעור הזה נחלק את החשבון לשלוש שכבות, נגלה איזה צוות עומד מאחורי כל חלק, נכווץ את ה-requests בלי לשבור כלום, ורק אז נחפש מכונות זולות יותר.</p>`
  },
  analogy: {
    en: "A cluster is a hotel that charges by the room, not by how much you sleep. Every team books rooms (requests) 'just in case', so the hotel builds more floors (nodes). Most rooms sit empty at night (usage 20%), and half of each floor is never booked at all (idle capacity). Cutting the bill means three things: guests book only the rooms they use, the hotel closes empty floors, and the rest of the rooms are rented at last-minute prices (spot).",
    he: "Cluster הוא מלון שמחייב לפי חדר, לא לפי כמה ישנת. כל צוות מזמין חדרים (requests) 'ליתר ביטחון', אז המלון בונה עוד קומות (nodes). רוב החדרים ריקים בלילה (שימוש של 20%), וחצי מכל קומה בכלל לא מוזמן (capacity בטל). להוריד את החשבון זה שלושה דברים: אורחים מזמינים רק חדרים שהם משתמשים בהם, המלון סוגר קומות ריקות, ואת שאר החדרים משכירים במחירי הרגע האחרון (spot)."
  },
  sections: [
    {
      h: { en: "You pay for what you request, not for what you use", he: "משלמים על מה שמבקשים, לא על מה שצורכים" },
      body: {
        en: `<p>The scheduler places Pods by their <strong>requests</strong>. The node autoscaler adds nodes when requests don't fit. The cloud bills you for <strong>nodes</strong>. The actual CPU usage hardly enters the story. It helps to draw the cluster as three layers, and to look at the gaps between them:</p>
<pre>Provisioned  ████████████████████████████████  160 vCPU  (20 × m6i.2xlarge)  ≈ $5,600/mo on-demand
Requested    ████████████████████░░░░░░░░░░░░  100 vCPU  -&gt; 60 vCPU idle = slack (bin-packing problem)
Used         ██████░░░░░░░░░░░░░░░░░░░░░░░░░░   30 vCPU  -&gt; 70 vCPU unused requests (rightsizing problem)

Cluster efficiency = used / provisioned = 30/160 ≈ 19%   (typical industry range: 15-35%)</pre>
<p>You work on 30 vCPU and pay for 160. The two gaps have different causes, so they also have different fixes:</p>
<ul>
<li><strong>Idle capacity, or slack</strong> (provisioned − requested) is space that nobody booked: fragments too small for any Pod, DaemonSet overhead, oversized nodes, or a scale-down that's too conservative. You fix it with better bin-packing: Karpenter consolidation, fewer node shapes and the right node sizes.</li>
<li><strong>Over-requesting</strong> (requested − used) is space that was booked and not used. A Pod requests 2 CPU "because the template said so" and uses 150m. You fix it by rightsizing the requests.</li>
</ul>
<p>Memory works the same way, and it's usually the resource that fills up first. If a node is "full" on memory requests while its CPU is at 40%, you're paying for CPU that nobody can be scheduled onto.</p>
<blockquote>💡 Real world: in most FinOps reviews the biggest lever isn't spot or reservations, but rightsizing the requests. Halving the requests of the 20 biggest Deployments routinely cuts 25-40% of the node spend, once consolidation removes the freed nodes.</blockquote>
<p>Which Deployments are the biggest? The bill doesn't say.</p>`,
        he: `<p>ה-scheduler ממקם Pods לפי ה-<strong>requests</strong> שלהם. ה-node autoscaler מוסיף nodes כשה-requests לא נכנסים. הענן מחייב אותך על <strong>nodes</strong>. השימוש האמיתי ב-CPU כמעט לא נכנס לסיפור. כדאי לצייר את ה-cluster כשלוש שכבות, ולהסתכל על הפערים ביניהן:</p>
<pre>Provisioned  ████████████████████████████████  160 vCPU  (20 × m6i.2xlarge)  ≈ $5,600/mo on-demand
Requested    ████████████████████░░░░░░░░░░░░  100 vCPU  -&gt; 60 vCPU idle = slack (bin-packing problem)
Used         ██████░░░░░░░░░░░░░░░░░░░░░░░░░░   30 vCPU  -&gt; 70 vCPU unused requests (rightsizing problem)

Cluster efficiency = used / provisioned = 30/160 ≈ 19%   (typical industry range: 15-35%)</pre>
<p>אתה עובד על 30 vCPU ומשלם על 160. לשני הפערים יש סיבות שונות, ולכן גם תיקונים שונים:</p>
<ul>
<li><strong>Capacity בטל, או slack</strong> (provisioned פחות requested) הוא מקום שאף אחד לא הזמין: שאריות קטנות מדי לכל Pod, overhead של DaemonSets, nodes גדולים מדי, או scale-down שמרני מדי. מתקנים עם bin-packing טוב יותר: consolidation של Karpenter, פחות צורות של nodes וגדלים נכונים.</li>
<li><strong>Over-requesting</strong> (requested פחות used) הוא מקום שהוזמן ולא נוצל. Pod מבקש 2 CPU "כי ככה היה ב-template" ומשתמש ב-150m. מתקנים עם rightsizing ל-requests.</li>
</ul>
<p>Memory עובד באותה דרך, ובדרך כלל הוא המשאב שמתמלא ראשון. אם node "מלא" ב-memory requests בזמן שה-CPU שלו על 40%, אתה משלם על CPU שאי אפשר לשבץ עליו כלום.</p>
<blockquote>💡 מהשטח: ברוב סקירות ה-FinOps המנוף הכי גדול הוא לא spot ולא reservations, אלא rightsizing של ה-requests. חצייה של ה-requests ב-20 ה-Deployments הגדולים חותכת באופן קבוע 25-40% מהוצאות ה-nodes, ברגע שה-consolidation מוריד את ה-nodes שהתפנו.</blockquote>
<p>אילו Deployments הם הגדולים? החשבון לא מספר.</p>`
      }
    },
    {
      h: { en: "Whose money is it? OpenCost, Kubecost and the clouds' own tools", he: "של מי הכסף? OpenCost, Kubecost והכלים של העננים" },
      body: {
        en: `<p>"EC2: $48,210" is a number that nobody can act on. You need <strong>allocation</strong>: the cost of each namespace, team and Deployment. There are three kinds of tools for that:</p>
<ul>
<li><strong>OpenCost</strong> (CNCF incubating, open source) takes node prices from the cloud's pricing APIs, or from your billing export if you want your real discounts. It joins them with usage data from Prometheus, and divides the hourly cost of each node between its Pods by <code>max(request, usage)</code> for CPU, memory and GPU. PVs and load balancers are added, and idle cost is shown separately or spread across tenants.</li>
<li><strong>Kubecost</strong> (owned by IBM since 2024) is built on the same model, and adds multi-cluster views, savings recommendations, alerts and budget reports.</li>
<li><strong>The clouds' own options</strong> are split cost allocation data for EKS in the AWS Cost and Usage Report, GKE cost allocation in the billing export, and the AKS cost analysis add-on. They're good for finance and less detailed for engineers.</li>
</ul>
<p>With OpenCost, the question "who spent it?" becomes one API call. This returns the cost of each namespace for the last 7 days, and how much of the CPU it paid for was really used:</p>
<pre># OpenCost API: cost per namespace for the last 7 days
kubectl port-forward -n opencost svc/opencost 9003:9003 &amp;
curl -s "http://localhost:9003/allocation/compute?window=7d&amp;aggregate=namespace&amp;accumulate=true" \\
  | jq '.data[0] | to_entries[] | {ns: .key, cost: .value.totalCost, cpuEff: .value.cpuEfficiency}'</pre>
<p>A namespace with a high <code>cost</code> and a low <code>cpuEff</code> is where you start.</p>
<p>What you do with the numbers is a question of culture. <strong>Showback</strong> reports the cost to each team, and it comes before <strong>chargeback</strong>, which takes it from the team's budget. Both need consistent labels. Enforce <code>team</code>, <code>app</code>, <code>env</code> and <code>cost-center</code> on every workload with an admission policy (Kyverno/Gatekeeper/ValidatingAdmissionPolicy), and group by label in OpenCost.</p>
<blockquote>⚠️ Production tip: shared costs (system namespaces, monitoring, ingress, idle) can be 20-30% of the bill. Decide in advance how to split them. In proportion to requests is the easiest to defend. Otherwise teams will argue about the report instead of reducing their spend.</blockquote>
<p>Now you know where the waste is. How much can you cut without causing an incident?</p>`,
        he: `<p>"EC2: $48,210" הוא מספר שאף אחד לא יכול לפעול לפיו. צריך <strong>allocation</strong>: העלות של כל namespace, צוות ו-Deployment. יש לזה שלושה סוגי כלים:</p>
<ul>
<li><strong>OpenCost</strong> (CNCF incubating, open source) לוקח מחירי nodes מה-pricing APIs של הענן, או מה-billing export אם אתה רוצה את ההנחות האמיתיות שלך. הוא מצליב אותם עם נתוני שימוש מ-Prometheus, ומחלק את העלות השעתית של כל node בין ה-Pods שלו לפי <code>max(request, usage)</code> ל-CPU, memory ו-GPU. נוספים גם PVs ו-load balancers, ועלות ה-idle מוצגת בנפרד או מתחלקת בין הדיירים.</li>
<li><strong>Kubecost</strong> (בבעלות IBM מאז 2024) בנוי על אותו מודל, ומוסיף תצוגה של multi-cluster, המלצות חיסכון, התראות ודוחות תקציב.</li>
<li><strong>הכלים של העננים עצמם</strong> הם split cost allocation data ל-EKS ב-Cost and Usage Report של AWS, GKE cost allocation ב-billing export, וה-add-on של cost analysis ב-AKS. הם טובים לכספים, ופחות מפורטים בשביל מהנדסים.</li>
</ul>
<p>עם OpenCost, השאלה "מי הוציא את זה?" הופכת לקריאת API אחת. היא מחזירה את העלות של כל namespace ב-7 הימים האחרונים, וכמה מה-CPU ששילמו עליו באמת נוצל:</p>
<pre># OpenCost API: cost per namespace for the last 7 days
kubectl port-forward -n opencost svc/opencost 9003:9003 &amp;
curl -s "http://localhost:9003/allocation/compute?window=7d&amp;aggregate=namespace&amp;accumulate=true" \\
  | jq '.data[0] | to_entries[] | {ns: .key, cost: .value.totalCost, cpuEff: .value.cpuEfficiency}'</pre>
<p>מתחילים מה-namespace שיש לו <code>cost</code> גבוה ו-<code>cpuEff</code> נמוך.</p>
<p>מה עושים עם המספרים זו כבר שאלה של תרבות. <strong>Showback</strong> מדווח לכל צוות על העלות שלו, והוא בא לפני <strong>chargeback</strong>, שמחייב את תקציב הצוות. שניהם צריכים labels עקביים. אכוף <code>team</code>, <code>app</code>, <code>env</code> ו-<code>cost-center</code> על כל workload בעזרת admission policy (Kyverno, Gatekeeper או ValidatingAdmissionPolicy), וקבץ לפי label ב-OpenCost.</p>
<blockquote>⚠️ טיפ לפרודקשן: עלויות משותפות (namespaces של המערכת, monitoring, ingress, idle) יכולות להיות 20-30% מהחשבון. החלט מראש איך מחלקים אותן. חלוקה יחסית ל-requests היא הכי קלה להגנה. אחרת הצוותים יתווכחו על הדוח במקום להוריד הוצאות.</blockquote>
<p>עכשיו אתה יודע איפה הבזבוז. כמה אפשר לחתוך בלי לגרום לאירוע?</p>`
      }
    },
    {
      h: { en: "Shrinking requests without breaking production", he: "לכווץ requests בלי לשבור את פרודקשן" },
      body: {
        en: `<p>Rightsizing is a loop, not a one-time project: <strong>observe → recommend → apply via Git → verify → repeat monthly</strong>.</p>
<ol>
<li><strong>Observe</strong> for at least 1-2 weeks, including peak days. A VPA in <code>Off</code> mode, or Goldilocks, gives recommendations per container. You can also ask Prometheus directly. For CPU take a high percentile, and for memory take the maximum:
<pre># p95 CPU usage per container over 14 days (cores)
quantile_over_time(0.95,
  rate(container_cpu_usage_seconds_total{namespace="shop",container!=""}[5m])[14d:5m])
# max memory working set over 14 days (bytes)
max_over_time(container_memory_working_set_bytes{namespace="shop",container!=""}[14d])</pre></li>
<li><strong>Recommend.</strong> CPU request ≈ p95 usage + 10-20% headroom. Memory request = memory limit ≈ peak working set + 15-25%. If the service has an HPA, remember that its target is a % of the new request, so tune them together.</li>
<li><strong>Apply via Git</strong>, a few services at a time. Watch throttling (<code>container_cpu_cfs_throttled_periods_total</code>), OOMKills and latency SLOs.</li>
</ol>
<p>Why is memory treated more carefully? CPU is compressible: a container that wants more just waits. Memory isn't, and a peak above the limit ends in an OOMKill.</p>
<p>That's also the background of the debate about <strong>CPU limits</strong>. Many platform teams set CPU requests without CPU limits, because limits cause CFS throttling even on an idle node, and always set memory limit = request. Others keep CPU limits, to protect tenants from noisy neighbours. Whichever side you take, add a <code>LimitRange</code> with default requests. A Pod with no requests at all is both dangerous and impossible to bill.</p>
<blockquote>💡 Real world: Java services are the classic over-requesters: an -Xmx that was sized for an old VM, requests of 4 Gi, and a working set of 900 Mi. Set <code>-XX:MaxRAMPercentage=75</code> and let the container's memory request drive the heap size. That often frees a third of a cluster's memory.</blockquote>
<p>What's left after that is capacity you really need. Now it makes sense to ask for a better price.</p>`,
        he: `<p>Rightsizing הוא לולאה, לא פרויקט חד-פעמי: <strong>לצפות ← להמליץ ← להחיל דרך Git ← לוודא ← לחזור כל חודש</strong>.</p>
<ol>
<li><strong>לצפות</strong> לפחות שבוע-שבועיים, כולל ימי שיא. VPA במצב <code>Off</code>, או Goldilocks, נותן המלצות לכל קונטיינר. אפשר גם לשאול ישירות את Prometheus. ל-CPU לוקחים אחוזון גבוה, ול-memory לוקחים את המקסימום:
<pre># p95 CPU usage per container over 14 days (cores)
quantile_over_time(0.95,
  rate(container_cpu_usage_seconds_total{namespace="shop",container!=""}[5m])[14d:5m])
# max memory working set over 14 days (bytes)
max_over_time(container_memory_working_set_bytes{namespace="shop",container!=""}[14d])</pre></li>
<li><strong>להמליץ.</strong> CPU request ≈ p95 של השימוש + 10-20% מרווח. memory request = memory limit ≈ שיא ה-working set + 15-25%. אם לשירות יש HPA, זכור שה-target שלו הוא אחוז מה-request החדש, וכוונן את שניהם ביחד.</li>
<li><strong>להחיל דרך Git</strong>, כמה שירותים בכל פעם. עקוב אחרי throttling (<code>container_cpu_cfs_throttled_periods_total</code>), אחרי OOMKills ואחרי SLOs של latency.</li>
</ol>
<p>למה ב-memory נזהרים יותר? CPU הוא compressible: קונטיינר שרוצה עוד פשוט מחכה. Memory לא, ושיא שעובר את ה-limit נגמר ב-OOMKill.</p>
<p>זה גם הרקע לוויכוח על <strong>CPU limits</strong>. הרבה צוותי פלטפורמה מגדירים CPU requests בלי CPU limits, כי limits גורמים ל-CFS throttling גם על node ריק, ותמיד מגדירים memory limit = request. אחרים משאירים CPU limits, כדי להגן על דיירים מ-noisy neighbors. בכל צד שתבחר, הוסף <code>LimitRange</code> עם requests דיפולטיים. Pod בלי requests בכלל הוא גם מסוכן וגם אי אפשר לחייב עליו.</p>
<blockquote>💡 מהשטח: שירותי Java הם ה-over-requesters הקלאסיים: Xmx שנקבע לפי VM ישן, requests של 4 Gi ו-working set של 900 Mi. הגדר <code>-XX:MaxRAMPercentage=75</code> ותן ל-memory request של הקונטיינר לקבוע את גודל ה-heap. זה משחרר הרבה פעמים שליש מה-memory של ה-cluster.</blockquote>
<p>מה שנשאר אחרי זה הוא capacity שבאמת צריך. עכשיו הגיוני לבקש עליו מחיר טוב יותר.</p>`
      }
    },
    {
      h: { en: "Buying the rest cheaper: spot, consolidation, ARM, commitments", he: "לקנות את השאר בזול: spot, consolidation, ARM והתחייבויות" },
      body: {
        en: `<p>There are five levers here, and they work well together:</p>
<ul>
<li><strong>Spot</strong> costs 60-90% less than on-demand, but the cloud can take it back with a 2-minute warning on AWS (about 30 seconds on GCP and Azure). It's safe for stateless services with ≥2 replicas, a <strong>PodDisruptionBudget</strong>, <code>topologySpreadConstraints</code> across zones, a fast startup and a graceful shutdown. It's also good for CI runners and batch. Don't use it for single-replica databases or Kafka brokers.</li>
<li><strong>Variety</strong> makes spot reliable. Spot pools dry up per instance type and per AZ. A Karpenter NodePool that allows 30+ types uses AWS's price-capacity-optimized allocation, and falls back to on-demand automatically when there's no spot.</li>
<li><strong>Consolidation</strong> is where the savings really happen. Smaller requests save money only when nodes are removed, and Karpenter's <code>WhenEmptyOrUnderutilized</code> keeps replacing half-empty nodes with fewer, cheaper ones.</li>
<li><strong>ARM (Graviton / Ampere / Axion)</strong> typically gives 20-40% better price-performance. Build multi-arch images (<code>docker buildx --platform linux/amd64,linux/arm64</code>) and let the NodePool use both architectures.</li>
<li><strong>Commitments</strong> (Savings Plans / Reserved Instances / CUDs) fit the steady baseline, for example the 40% of the capacity that never scales down. Spot covers the bursts, and on-demand covers the rest.</li>
</ul>
<p>Spot and consolidation both work by draining nodes. So every service needs a PDB that lets this happen gently:</p>
<pre>apiVersion: policy/v1
kind: PodDisruptionBudget
metadata: { name: checkout }
spec:
  maxUnavailable: 1            # consolidation and spot drains go one Pod at a time
  selector: { matchLabels: { app: checkout } }</pre>
<p>This one allows a single Pod to be away at any moment. A drain continues, one Pod at a time.</p>
<blockquote>⚠️ Production tip: a PDB with <code>maxUnavailable: 0</code>, or with <code>minAvailable</code> equal to the number of replicas, blocks every drain forever. Consolidation stops, node expiry stalls and upgrades hang. Look for these "impossible" PDBs with <code>kubectl get pdb -A</code>, in the rows that show <code>ALLOWED DISRUPTIONS 0</code>.</blockquote>
<p>That covers compute. The bill has more lines, and some of them are habits.</p>`,
        he: `<p>יש כאן חמישה מנופים, והם עובדים טוב ביחד:</p>
<ul>
<li><strong>Spot</strong> זול ב-60-90% מ-on-demand, אבל הענן יכול לקחת אותו בחזרה עם התראה של 2 דקות ב-AWS (כ-30 שניות ב-GCP וב-Azure). הוא בטוח לשירותים stateless עם לפחות 2 replicas, <strong>PodDisruptionBudget</strong>, <code>topologySpreadConstraints</code> בין zones, עלייה מהירה ו-graceful shutdown. הוא טוב גם ל-CI runners ול-batch. אל תשתמש בו ל-DB עם replica אחד או ל-Kafka brokers.</li>
<li><strong>גיוון</strong> הופך את ה-spot לאמין. pools של spot מתייבשים לפי instance type ולפי AZ. NodePool של Karpenter שמרשה יותר מ-30 types משתמש ב-allocation מסוג price-capacity-optimized של AWS, ועובר אוטומטית ל-on-demand כשאין spot.</li>
<li><strong>Consolidation</strong> הוא המקום שבו החיסכון באמת קורה. requests קטנים יותר חוסכים כסף רק כש-nodes יורדים, וה-<code>WhenEmptyOrUnderutilized</code> של Karpenter מחליף ברציפות nodes חצי ריקים במעט nodes זולים יותר.</li>
<li><strong>ARM (Graviton / Ampere / Axion)</strong> נותן בדרך כלל price-performance טוב יותר ב-20-40%. בנה images ל-multi-arch (<code>docker buildx --platform linux/amd64,linux/arm64</code>) ותן ל-NodePool להשתמש בשתי הארכיטקטורות.</li>
<li><strong>התחייבויות</strong> (Savings Plans / Reserved Instances / CUDs) מתאימות ל-baseline הקבוע, למשל ל-40% מה-capacity שאף פעם לא יורדים. ה-spot מכסה את הקפיצות, ו-on-demand את השאר.</li>
</ul>
<p>גם spot וגם consolidation פועלים דרך drain של nodes. לכן כל שירות צריך PDB שמאפשר לזה לקרות בעדינות:</p>
<pre>apiVersion: policy/v1
kind: PodDisruptionBudget
metadata: { name: checkout }
spec:
  maxUnavailable: 1            # consolidation and spot drains go one Pod at a time
  selector: { matchLabels: { app: checkout } }</pre>
<p>זה מרשה ש-Pod אחד בלבד יהיה חסר בכל רגע נתון. ה-drain ממשיך, Pod אחד בכל פעם.</p>
<blockquote>⚠️ טיפ לפרודקשן: PDB עם <code>maxUnavailable: 0</code>, או עם <code>minAvailable</code> ששווה למספר ה-replicas, חוסם כל drain לנצח. ה-consolidation נעצר, ה-expiry של nodes נתקע וגם שדרוגים נתקעים. חפש את ה-PDBs ה"בלתי אפשריים" האלה עם <code>kubectl get pdb -A</code>, בשורות שבהן כתוב <code>ALLOWED DISRUPTIONS 0</code>.</blockquote>
<p>זה מכסה את ה-compute. בחשבון יש עוד שורות, וחלק מהן הן הרגלים.</p>`
      }
    },
    {
      h: { en: "Habits that quietly cost money", he: "הרגלים שעולים כסף בשקט" },
      body: {
        en: `<p>Go over this table with your own cluster in mind. Most teams recognise at least three rows:</p>
<table>
<tr><th>Anti-pattern</th><th>Why it costs</th><th>Fix</th></tr>
<tr><td>Copy-pasted requests (every service: 1 CPU / 2 Gi)</td><td>Requests unrelated to reality; nodes sized for fiction</td><td>VPA/Goldilocks recommendations, rightsizing loop</td></tr>
<tr><td>Many tiny clusters (one per team/env)</td><td>Control plane (~$73/mo each on EKS/GKE standard), duplicated add-ons, no shared bin-packing</td><td>Fewer, multi-tenant clusters with namespaces + quotas</td></tr>
<tr><td>Small nodes with heavy DaemonSets</td><td>Logging + monitoring + mesh + CNI agents can take 0.5-1 vCPU per node</td><td>Larger nodes, trim DaemonSets</td></tr>
<tr><td>Dev/staging running 24/7</td><td>~70% of hours nobody is working</td><td>Scale to zero at night (KEDA cron, kube-downscaler), ephemeral PR envs</td></tr>
<tr><td>Cross-AZ chatter</td><td>~$0.01/GB each direction between AZs on AWS adds up for chatty services</td><td>Topology-aware routing, keep replicas of talkers co-located</td></tr>
<tr><td>Everything via NAT gateway</td><td>~$0.045/GB processing for image pulls and S3 traffic</td><td>VPC endpoints for ECR/S3, pull-through cache</td></tr>
<tr><td>Orphans</td><td>Released PVs, unattached disks, idle LoadBalancer Services, old snapshots</td><td>Weekly orphan report, reclaimPolicy reviews</td></tr>
<tr><td>Observability explosion</td><td>High-cardinality metrics and debug logs cost more than the app</td><td>Drop labels, sample, retention tiers</td></tr>
</table>
<p>None of these is a clever optimisation. Each one is a default that nobody went back to check.</p>
<p>To keep the bill from growing back, make cost a normal engineering metric. Show the cost per namespace next to the SLOs in the team's dashboard, review the top 10 movers every week, and give every team a <code>ResourceQuota</code> that matches its budget.</p>
<p>Now you can answer the finance team. The bill grew because requests grew, and nodes follow requests. You can also say which teams it belongs to and what the plan is, in this order: <strong>shrink</strong> the requests to what's really used, <strong>pack</strong> the Pods onto fewer nodes, and <strong>buy</strong> what's left at a better price. The order matters, because a discount on waste is still waste.</p>
<p>For the packing part, continue to <a href="#/lesson/k8s-node-autoprovisioning">node autoprovisioning</a>. For the bigger picture beyond Kubernetes, see <a href="#/lesson/cloud-finops">FinOps</a>.</p>`,
        he: `<p>עבור על הטבלה כשה-cluster שלך בראש. רוב הצוותים מזהים לפחות שלוש שורות:</p>
<table>
<tr><th>Anti-pattern</th><th>למה זה עולה כסף</th><th>תיקון</th></tr>
<tr><td>requests בהעתק-הדבק (כל שירות: 1 CPU / 2 Gi)</td><td>requests שלא קשורים למציאות; nodes בגודל של דמיון</td><td>המלצות VPA/Goldilocks, לולאת rightsizing</td></tr>
<tr><td>הרבה clusters קטנים (אחד לכל צוות/סביבה)</td><td>control plane (~$73 לחודש כל אחד ב-EKS/GKE standard), add-ons כפולים, אין bin-packing משותף</td><td>פחות clusters, multi-tenant, עם namespaces ו-quotas</td></tr>
<tr><td>nodes קטנים עם DaemonSets כבדים</td><td>logging + monitoring + mesh + CNI agents יכולים לקחת 0.5-1 vCPU לכל node</td><td>nodes גדולים יותר, לקצץ DaemonSets</td></tr>
<tr><td>Dev/staging שרצים 24/7</td><td>~70% מהשעות אף אחד לא עובד</td><td>Scale to zero בלילה (KEDA cron, kube-downscaler), סביבות PR זמניות</td></tr>
<tr><td>תעבורה בין AZs</td><td>~$0.01 ל-GB לכל כיוון בין AZs ב-AWS, מצטבר בשירותים פטפטנים</td><td>Topology-aware routing, לשים replicas של שירותים שמדברים הרבה קרוב</td></tr>
<tr><td>הכול דרך NAT gateway</td><td>~$0.045 ל-GB עיבוד על image pulls ותעבורה ל-S3</td><td>VPC endpoints ל-ECR/S3, pull-through cache</td></tr>
<tr><td>יתומים</td><td>PVs במצב Released, דיסקים לא מחוברים, Services של LoadBalancer בלי שימוש, snapshots ישנים</td><td>דוח יתומים שבועי, בדיקת reclaimPolicy</td></tr>
<tr><td>פיצוץ של observability</td><td>metrics עם cardinality גבוה ו-debug logs עולים יותר מהאפליקציה</td><td>להוריד labels, sampling, שכבות retention</td></tr>
</table>
<p>אין כאן שום אופטימיזציה מתוחכמת. כל שורה היא ברירת מחדל שאף אחד לא חזר לבדוק.</p>
<p>כדי שהחשבון לא יגדל בחזרה, הפוך את העלות ל-metric הנדסי רגיל. הצג את העלות לכל namespace ליד ה-SLOs ב-dashboard של הצוות, עבור כל שבוע על 10 השינויים הגדולים, ותן לכל צוות <code>ResourceQuota</code> שמתאים לתקציב שלו.</p>
<p>עכשיו אפשר לענות לצוות הכספים. החשבון גדל כי ה-requests גדלו, וה-nodes עוקבים אחרי ה-requests. אתה גם יכול לומר לאילו צוותים הוא שייך ומה התוכנית, בסדר הזה: <strong>לכווץ</strong> את ה-requests למה שבאמת בשימוש, <strong>לארוז</strong> את ה-Pods על פחות nodes, ו<strong>לקנות</strong> את מה שנשאר במחיר טוב יותר. הסדר חשוב, כי הנחה על בזבוז היא עדיין בזבוז.</p>
<p>על חלק האריזה המשך לקרוא בשיעור על <a href="#/lesson/k8s-node-autoprovisioning">node autoprovisioning</a>. לתמונה הגדולה שמעבר ל-Kubernetes, קרא את השיעור על <a href="#/lesson/cloud-finops">FinOps</a>.</p>`
      }
    }
  ],
  diagram: `  $$$ cloud bill = nodes x hours x price
            ^
  Provisioned capacity  [##########################------]  <- idle/slack: fix with
            ^                                                  consolidation, bin-packing
  Requested (scheduler) [##################--------]        <- over-request: fix with
            ^                                                  rightsizing (VPA/Goldilocks)
  Used (actual)         [######]
                                                              cheaper units: spot (-70%),
  OpenCost: node $/h  -> split by max(request, usage)         ARM (-20%), Savings Plans
            -> namespace / team label -> showback -> chargeback`,
  handsOn: [
    { cmd: "kubectl top pods -A --sort-by=cpu | head -20", what: { en: "Top CPU consumers right now — compare with their requests to spot over-requesting.", he: "הצרכנים הגדולים של CPU כרגע – משווים ל-requests שלהם כדי למצוא over-requesting." } },
    { cmd: "kubectl describe nodes | grep -A8 'Allocated resources'", what: { en: "Per node: requested vs allocatable CPU/memory — shows slack and which resource is the binding constraint.", he: "לכל node: requested מול allocatable של CPU/memory – מראה slack ואיזה משאב הוא האילוץ." } },
    { cmd: "kubectl get pods -A -o custom-columns='NS:.metadata.namespace,POD:.metadata.name,CPU_REQ:.spec.containers[*].resources.requests.cpu,MEM_REQ:.spec.containers[*].resources.requests.memory'", what: { en: "List requests for every Pod to find copy-pasted values and Pods with no requests at all.", he: "רשימת requests לכל Pod כדי למצוא ערכים מועתקים ו-Pods בלי requests בכלל." } },
    { cmd: "helm install opencost opencost/opencost -n opencost --create-namespace --set opencost.prometheus.internal.serviceName=prometheus-server --set opencost.prometheus.internal.namespaceName=monitoring", what: { en: "Install OpenCost pointing at your in-cluster Prometheus (add the repo first: helm repo add opencost https://opencost.github.io/opencost-helm-chart).", he: "להתקין OpenCost שמצביע על ה-Prometheus בתוך ה-cluster (קודם מוסיפים repo: helm repo add opencost https://opencost.github.io/opencost-helm-chart)." } },
    { cmd: "curl -s 'http://localhost:9003/allocation/compute?window=7d&aggregate=label:team&accumulate=true' | jq '.data[0] | map_values(.totalCost)'", what: { en: "Showback: 7-day cost per team label from the OpenCost API (after port-forwarding svc/opencost 9003).", he: "Showback: עלות של 7 ימים לכל label של team מה-API של OpenCost (אחרי port-forward ל-svc/opencost 9003)." } },
    { cmd: "kubectl get pdb -A", what: { en: "Find PDBs with ALLOWED DISRUPTIONS 0 that silently block consolidation, spot drains and upgrades.", he: "למצוא PDBs עם ALLOWED DISRUPTIONS 0 שחוסמים בשקט consolidation, drains של spot ושדרוגים." } },
    { cmd: "kubectl get pv | grep -E 'Released|Available'; kubectl get svc -A --field-selector spec.type=LoadBalancer", what: { en: "Orphan hunt: PVs nobody uses and every LoadBalancer Service (each one is a billed cloud LB).", he: "ציד יתומים: PVs שאף אחד לא משתמש בהם וכל ה-Services מסוג LoadBalancer (כל אחד הוא LB בענן שמחייבים עליו)." } },
    { cmd: "kubectl get nodes -L karpenter.sh/capacity-type,node.kubernetes.io/instance-type,kubernetes.io/arch", what: { en: "See the spot/on-demand and ARM/x86 mix of your fleet at a glance.", he: "לראות במבט אחד את התמהיל של spot/on-demand ו-ARM/x86 בצי." } }
  ],
  mnemonic: {
    en: "\"Shrink, Pack, Buy cheap\": shrink requests to usage (rightsize), pack Pods onto fewer nodes (consolidate), buy what's left cheaper (spot, ARM, commitments). You pay for what you reserve, not what you use.",
    he: "\"לכווץ, לארוז, לקנות בזול\": לכווץ requests לשימוש (rightsize), לארוז Pods על פחות nodes (consolidate), ולקנות את מה שנשאר בזול (spot, ARM, התחייבויות). משלמים על מה ששומרים, לא על מה שמשתמשים."
  },
  pitfalls: [
    { en: "Rightsizing requests without consolidation. Smaller requests leave the same nodes half-empty; the bill only drops when the autoscaler removes nodes.", he: "לעשות rightsizing ל-requests בלי consolidation. requests קטנים יותר משאירים את אותם nodes חצי ריקים; החשבון יורד רק כשה-autoscaler מוריד nodes." },
    { en: "Cutting memory requests to average usage. Memory isn't compressible: a spike above the limit is an OOMKill, not a slowdown. Size memory to peak plus headroom.", he: "להוריד memory requests לשימוש הממוצע. Memory הוא לא compressible: קפיצה מעל ה-limit היא OOMKill, לא האטה. מגדירים memory לפי השיא ועוד מרווח." },
    { en: "Putting everything on spot. A spot capacity crunch can reclaim many nodes at once; keep critical singletons and a baseline of each tier on on-demand, and spread spot across many types.", he: "לשים הכול על spot. מחסור ב-spot יכול לקחת הרבה nodes בבת אחת; משאירים singletons קריטיים ו-baseline מכל שכבה על on-demand, ומפזרים spot על הרבה types." },
    { en: "Reporting cost without labels. Without enforced team/app labels, half the spend lands in '__unallocated__' and nobody owns it.", he: "לדווח עלויות בלי labels. בלי labels של team/app שנאכפים, חצי מההוצאה נוחתת ב-'__unallocated__' ואף אחד לא אחראי עליה." }
  ],
  interview: [
    {
      q: { en: "Our cluster's average CPU usage is 18% but the bill keeps growing. Where do you look?", he: "ממוצע ה-CPU ב-cluster שלנו הוא 18% אבל החשבון ממשיך לגדול. איפה אתה מסתכל?" },
      a: { en: "Usage doesn't drive cost; requests and node count do. Compare provisioned vs requested vs used: if requested is close to provisioned, it's over-requesting — rightsize with VPA/Goldilocks recommendations. If provisioned is far above requested, it's slack — check node shapes, DaemonSet overhead, blocked scale-down (PDBs with 0 disruptions, do-not-disrupt, local storage), and enable Karpenter consolidation. Then attribute with OpenCost by namespace/team, and finally buy cheaper capacity: spot for stateless, ARM, Savings Plans for the baseline.", he: "שימוש לא קובע עלות; requests ומספר ה-nodes קובעים. משווים provisioned מול requested מול used: אם requested קרוב ל-provisioned – זה over-requesting, עושים rightsizing עם המלצות VPA/Goldilocks. אם provisioned הרבה מעל requested – זה slack, בודקים צורות של nodes, overhead של DaemonSets, scale-down חסום (PDBs עם 0 disruptions, do-not-disrupt, local storage), ומפעילים consolidation של Karpenter. אחר כך משייכים עלויות עם OpenCost לפי namespace/team, ולבסוף קונים capacity זול יותר: spot ל-stateless, ARM, ו-Savings Plans ל-baseline." }
    },
    {
      q: { en: "How does OpenCost allocate a node's cost to Pods?", he: "איך OpenCost מחלק את העלות של node בין Pods?" },
      a: { en: "It derives an hourly price per vCPU, GiB of memory and GPU for each node from the cloud price list (or billing data), then charges each Pod max(request, usage) of each resource for the time it ran. The unallocated remainder of every node is reported as idle, which can be shown separately or shared proportionally. PVs, load balancers and network can be added, and results are aggregated by namespace, controller or label.", he: "הוא גוזר מחיר שעתי ל-vCPU, ל-GiB של memory ול-GPU לכל node מתוך מחירון הענן (או נתוני billing), ואז מחייב כל Pod לפי max(request, usage) של כל משאב לזמן שהוא רץ. מה שנשאר לא מוקצה בכל node מדווח כ-idle, שאפשר להציג בנפרד או לחלק באופן יחסי. אפשר להוסיף PVs, load balancers ורשת, והתוצאות מקובצות לפי namespace, controller או label." }
    }
  ],
  quiz: [
    {
      q: { en: "A Pod requests 2 CPU and uses 200m on average. For scheduling and node cost it counts as:", he: "Pod מבקש 2 CPU ומשתמש בממוצע ב-200m. מבחינת scheduling ועלות nodes הוא נחשב:" },
      options: [
        { en: "200m", he: "200m" },
        { en: "2 CPU", he: "2 CPU" },
        { en: "Its CPU limit", he: "ה-CPU limit שלו" },
        { en: "1.1 CPU (the average of request and usage)", he: "1.1 CPU (ממוצע של request ו-usage)" }
      ],
      answer: 1,
      explain: { en: "The scheduler reserves the request on the node, and autoscalers add nodes based on requests. OpenCost likewise charges max(request, usage) = 2 CPU.", he: "ה-scheduler שומר את ה-request על ה-node, וה-autoscalers מוסיפים nodes לפי requests. גם OpenCost מחייב max(request, usage) = 2 CPU." }
    },
    {
      q: { en: "You halved requests on many services but the bill didn't change. Most likely why?", he: "חצית requests בהרבה שירותים אבל החשבון לא השתנה. למה, ככל הנראה?" },
      options: [
        { en: "The cloud bills by usage, which didn't change", he: "הענן מחייב לפי שימוש, שלא השתנה" },
        { en: "Nodes weren't removed — scale-down/consolidation is off or blocked (e.g. by PDBs with 0 allowed disruptions)", he: "nodes לא הורדו – scale-down/consolidation כבוי או חסום (למשל ע\"י PDBs עם 0 allowed disruptions)" },
        { en: "Requests only matter for memory", he: "requests רלוונטיים רק ל-memory" },
        { en: "You need to restart the kubelet", he: "צריך לעשות restart ל-kubelet" }
      ],
      answer: 1,
      explain: { en: "Savings materialize only when freed capacity turns into fewer nodes. Check autoscaler scale-down settings, Karpenter consolidation, and anything blocking drains.", he: "החיסכון קורה רק כשה-capacity שהתפנה הופך לפחות nodes. בודקים את הגדרות ה-scale-down של ה-autoscaler, consolidation של Karpenter, וכל דבר שחוסם drains." }
    },
    {
      q: { en: "Which workload is the worst fit for spot nodes?", he: "איזה workload הכי פחות מתאים ל-spot nodes?" },
      options: [
        { en: "A stateless API with 6 replicas and a PDB", he: "API stateless עם 6 replicas ו-PDB" },
        { en: "CI build runners", he: "CI build runners" },
        { en: "A KEDA-scaled queue worker", he: "Queue worker שעושה scale עם KEDA" },
        { en: "A single-replica primary database", he: "Primary database עם replica אחד" }
      ],
      answer: 3,
      explain: { en: "Spot can be reclaimed with ~2 minutes' notice. A single stateful primary would mean a failover or outage each time; the others tolerate losing a Pod.", he: "Spot יכול להילקח עם התראה של בערך 2 דקות. Primary stateful בודד אומר failover או השבתה בכל פעם; האחרים סובלים בקלות איבוד של Pod." }
    },
    {
      q: { en: "Cluster: 160 vCPU provisioned, 100 vCPU requested, 30 vCPU used. Which statement is right?", he: "Cluster: 160 vCPU provisioned, 100 vCPU requested, 30 vCPU used. איזו טענה נכונה?" },
      options: [
        { en: "60 vCPU is idle slack (bin-packing problem) and 70 vCPU is over-requested (rightsizing problem)", he: "60 vCPU הם slack בטל (בעיית bin-packing) ו-70 vCPU הם over-requested (בעיית rightsizing)" },
        { en: "130 vCPU are wasted only because of over-requesting", he: "130 vCPU מבוזבזים רק בגלל over-requesting" },
        { en: "Efficiency is 62%", he: "היעילות היא 62%" },
        { en: "Spot would fix all the waste", he: "Spot יפתור את כל הבזבוז" }
      ],
      answer: 0,
      explain: { en: "Provisioned − requested = 60 slack; requested − used = 70 over-request; efficiency = 30/160 ≈ 19%. Spot makes each unit cheaper but doesn't remove waste.", he: "provisioned פחות requested = 60 slack; requested פחות used = 70 over-request; יעילות = 30/160 ≈ 19%. Spot מוזיל כל יחידה אבל לא מעלים בזבוז." }
    }
  ],
  playground: "resources",
  related: ["cloud-finops", "k8s-node-autoprovisioning", "k8s-hpa-deep", "k8s-resources"]
});

// ---------------------------------------------------------------------------
// Glossary
// ---------------------------------------------------------------------------
[
  { term: "NodePool", def: { en: "Karpenter resource declaring what nodes may be created: allowed instance types, zones, capacity types, taints, limits and disruption rules.", he: "משאב של Karpenter שמגדיר אילו nodes מותר ליצור: instance types, zones, capacity types, taints, limits וחוקי disruption." }, lesson: "k8s-node-autoprovisioning" },
  { term: "EC2NodeClass", def: { en: "Karpenter AWS resource describing how to launch nodes: AMI, subnets, security groups, IAM role, user data, disks.", he: "משאב AWS של Karpenter שמתאר איך להרים nodes: AMI, subnets, security groups, IAM role, user data ודיסקים." }, lesson: "k8s-node-autoprovisioning" },
  { term: "NodeClaim", def: { en: "Karpenter object representing one requested node through its lifecycle: Launched, Registered, Initialized, Ready.", he: "אובייקט של Karpenter שמייצג node אחד שהתבקש לאורך מחזור החיים שלו: Launched, Registered, Initialized, Ready." }, lesson: "k8s-node-autoprovisioning" },
  { term: "Consolidation", def: { en: "Karpenter disruption that deletes empty nodes or replaces underutilized ones with fewer/cheaper nodes, respecting PDBs and budgets.", he: "Disruption של Karpenter שמוחק nodes ריקים או מחליף nodes לא מנוצלים במעט nodes זולים יותר, תוך כיבוד PDBs ו-budgets." }, lesson: "k8s-node-autoprovisioning" },
  { term: "NAP (Node Auto Provisioning)", def: { en: "Managed autoprovisioning: on AKS it's managed Karpenter with AKSNodeClass; on GKE it auto-creates node pools sized for Pending Pods.", he: "Autoprovisioning מנוהל: ב-AKS זה Karpenter מנוהל עם AKSNodeClass; ב-GKE זה יוצר אוטומטית node pools בגודל שמתאים ל-Pods ב-Pending." }, lesson: "k8s-node-autoprovisioning" },
  { term: "GKE Autopilot", def: { en: "GKE mode where Google manages all nodes and you pay per Pod resource requests.", he: "מצב של GKE שבו Google מנהלת את כל ה-nodes ומשלמים לפי ה-requests של ה-Pods." }, lesson: "k8s-node-autoprovisioning" },
  { term: "ScaledObject", def: { en: "KEDA resource binding a Deployment/StatefulSet to triggers, with min/max replicas, polling interval and cooldown.", he: "משאב KEDA שמחבר Deployment/StatefulSet ל-triggers, עם min/max replicas, polling interval ו-cooldown." }, lesson: "k8s-keda" },
  { term: "Scale to zero", def: { en: "Running 0 replicas when there is no work and activating to 1 when an event arrives, trading idle cost for cold-start latency.", he: "להריץ 0 replicas כשאין עבודה ולעלות ל-1 כשמגיע event – מחליפים עלות של זמן בטל ב-latency של cold start." }, lesson: "k8s-keda" },
  { term: "prometheus-adapter", def: { en: "Serves Prometheus queries as custom/external metrics APIs so the HPA can scale on them.", he: "מגיש queries של Prometheus כ-custom/external metrics APIs כדי שה-HPA יוכל לעשות scale לפיהם." }, lesson: "k8s-hpa-deep" },
  { term: "Stabilization window", def: { en: "HPA behavior setting: the look-back period whose most conservative recommendation is used, preventing replica flapping (default 300s for scale-down).", he: "הגדרת behavior של HPA: תקופת מבט לאחור שממנה נלקחת ההמלצה השמרנית ביותר, כדי למנוע תנודות ב-replicas (ברירת מחדל 300 שניות ל-scale-down)." }, lesson: "k8s-hpa-deep" },
  { term: "VPA", def: { en: "Vertical Pod Autoscaler: recommends or applies container requests from usage history; modes Off, Initial, Recreate, InPlaceOrRecreate.", he: "Vertical Pod Autoscaler: ממליץ על requests לקונטיינרים או מחיל אותם לפי היסטוריית שימוש; מצבים Off, Initial, Recreate, InPlaceOrRecreate." }, lesson: "k8s-hpa-deep" },
  { term: "Helm release", def: { en: "One installed instance of a chart with versioned revisions, stored as Secrets in its namespace; supports upgrade, history and rollback.", he: "מופע מותקן אחד של chart עם revisions ממוספרים, שנשמר כ-Secrets ב-namespace שלו; תומך ב-upgrade, history ו-rollback." }, lesson: "k8s-helm-deep" },
  { term: "values.yaml", def: { en: "A chart's default configuration and public API; overridden by -f files (last wins) and then --set.", he: "הקונפיגורציה הדיפולטית וה-API הציבורי של chart; נדרס ע\"י קבצי -f (האחרון מנצח) ואז ע\"י --set." }, lesson: "k8s-helm-deep" },
  { term: "Helm hook", def: { en: "A manifest annotated with helm.sh/hook to run at a lifecycle point (pre-upgrade, post-install…), e.g. a DB migration Job.", he: "Manifest עם annotation של helm.sh/hook שרץ בנקודה במחזור החיים (pre-upgrade, post-install…), למשל Job של DB migration." }, lesson: "k8s-helm-deep" },
  { term: "helmfile", def: { en: "Declarative spec for many Helm releases across environments, with diff/apply of only what changed.", he: "הגדרה דקלרטיבית של הרבה Helm releases על פני סביבות, עם diff/apply רק למה שהשתנה." }, lesson: "k8s-helm-deep" },
  { term: "Argo CD", def: { en: "GitOps controller that continuously syncs Kubernetes clusters to manifests in Git and reports sync and health status.", he: "GitOps controller שמסנכרן ברציפות clusters של Kubernetes ל-manifests ב-Git ומדווח סטטוס sync ו-health." }, lesson: "k8s-argocd" },
  { term: "Argo CD Application", def: { en: "CRD mapping a Git source (path/chart + revision) to a destination cluster/namespace with a sync policy.", he: "CRD שממפה מקור ב-Git (path/chart + revision) ל-cluster/namespace יעד עם sync policy." }, lesson: "k8s-argocd" },
  { term: "Sync wave", def: { en: "Argo CD annotation ordering resources within a sync; lower waves apply first and must be healthy before the next.", he: "Annotation של Argo CD שקובע סדר משאבים בתוך sync; waves נמוכים מוחלים קודם וצריכים להיות healthy לפני הבא." }, lesson: "k8s-argocd" },
  { term: "ApplicationSet", def: { en: "Argo CD controller/CRD that templates many Applications from generators (list, clusters, git, matrix, pullRequest).", he: "Controller/CRD של Argo CD שמייצר הרבה Applications מ-template בעזרת generators (list, clusters, git, matrix, pullRequest)." }, lesson: "k8s-argocd" },
  { term: "Self-heal", def: { en: "Argo CD sync option that automatically reverts manual changes in the cluster back to the Git state.", he: "אופציית sync של Argo CD שמחזירה אוטומטית שינויים ידניים ב-cluster למצב שב-Git." }, lesson: "k8s-argocd" },
  { term: "Argo Rollouts", def: { en: "Progressive delivery controller providing canary and blue-green strategies with traffic shifting and metric-based analysis.", he: "Controller של progressive delivery שנותן אסטרטגיות canary ו-blue-green עם הזזת טראפיק ו-analysis לפי metrics." }, lesson: "k8s-argo-rollouts" },
  { term: "AnalysisTemplate", def: { en: "Argo Rollouts resource defining metric queries and success/failure conditions used to promote or abort a rollout.", he: "משאב של Argo Rollouts שמגדיר queries של metrics ותנאי הצלחה/כישלון שלפיהם מקדמים או עושים abort ל-rollout." }, lesson: "k8s-argo-rollouts" },
  { term: "Flagger", def: { en: "Flux-family progressive delivery operator that wraps a normal Deployment with a Canary resource and automates traffic shifting and analysis.", he: "Operator של progressive delivery ממשפחת Flux שעוטף Deployment רגיל במשאב Canary ועושה אוטומציה להזזת טראפיק ול-analysis." }, lesson: "k8s-argo-rollouts" },
  { term: "OpenCost", def: { en: "CNCF open-source tool that allocates Kubernetes and cloud costs to namespaces, workloads and labels using max(request, usage).", he: "כלי open source של CNCF שמשייך עלויות Kubernetes וענן ל-namespaces, workloads ו-labels לפי max(request, usage)." }, lesson: "k8s-cost" },
  { term: "Showback", def: { en: "Reporting each team's share of infrastructure cost (by namespace/labels) without billing it; the step before chargeback.", he: "דיווח על החלק של כל צוות בעלויות התשתית (לפי namespace/labels) בלי לחייב אותו בפועל; השלב שלפני chargeback." }, lesson: "k8s-cost" }
].forEach(g => window.INFRA.glossary.push(Object.assign({ track: "kubernetes" }, g)));
