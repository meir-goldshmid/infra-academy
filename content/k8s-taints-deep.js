// Kubernetes track — taints & tolerations deep dive, PriorityClass & preemption, the descheduler.
window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };

window.INFRA.lessons.push({
  id: "k8s-taints-deep",
  track: "kubernetes",
  order: 28,
  icon: "🚧",
  level: 3,
  minutes: 18,
  title: {
    en: "Taints, Tolerations, Priority and the Descheduler: Controlling Where Pods Run (and Get Evicted)",
    he: "Taints, Tolerations, Priority וה-Descheduler: לשלוט איפה Pods רצים (ומתי מפנים אותם)"
  },
  tldr: {
    en: "Taints keep Pods off nodes, tolerations let specific Pods through, nodeAffinity pulls them in, PriorityClass decides who gets evicted first when space runs out, and the descheduler is the only thing that ever moves a Pod that's already running.",
    he: "Taints מרחיקים Pods מ-nodes, tolerations מכניסים Pods מסוימים, nodeAffinity מושך אותם פנימה, PriorityClass קובע את מי מפנים קודם כשנגמר המקום, וה-descheduler הוא היחיד שאי פעם מזיז Pod שכבר רץ."
  },
  analogy: {
    en: "Think of a hospital. A taint is the sign on a ward door: \"ICU staff only\" (NoSchedule) or \"Evacuate now, except the oxygen team, who may stay 5 more minutes\" (NoExecute + tolerationSeconds). A toleration is a badge, not a GPS: it lets you through the door but doesn't send you there, so you also need an assignment (nodeAffinity). PriorityClass is triage: when beds run out, a trauma case bumps the patient with a sprained ankle. And the descheduler is the night nurse who walks the wards and moves patients who ended up in the wrong bed after the rules changed.",
    he: "תחשוב על בית חולים. Taint הוא השלט על דלת המחלקה: \"צוות טיפול נמרץ בלבד\" (NoSchedule) או \"לפנות מיד, חוץ מצוות החמצן שיכול להישאר עוד 5 דקות\" (NoExecute עם tolerationSeconds). Toleration הוא תג כניסה, לא GPS: הוא מכניס אותך בדלת אבל לא שולח אותך לשם, אז צריך גם שיבוץ (nodeAffinity). PriorityClass הוא טריאז': כשנגמרות המיטות, נפגע טראומה מקבל את המיטה של מי שנקע קרסול. וה-descheduler הוא האחות של משמרת הלילה שעוברת בין המחלקות ומעבירה מטופלים שנשארו במיטה הלא נכונה אחרי שהחוקים השתנו."
  },
  sections: [
    {
      h: { en: "Taints and tolerations, precisely", he: "Taints ו-tolerations, בדיוק" },
      body: {
        en: `<p>The basics (effects, "tolerations permit, affinity attracts") are in <a href="#/lesson/k8s-scheduling">Scheduling</a>. Here are the matching rules that actually bite in production.</p>
<p>A taint is <code>key=value:effect</code> on a node. A toleration matches when <strong>key and effect match</strong> and the operator holds:</p>
<ul>
<li><code>operator: Equal</code> (the default) — value must match too.</li>
<li><code>operator: Exists</code> — any value; don't set <code>value</code>.</li>
<li><strong>Empty key + Exists</strong> — matches <em>every</em> key. If <code>effect</code> is also empty, it tolerates <em>every taint on the planet</em>.</li>
<li><strong>Empty effect</strong> — matches all effects for that key.</li>
</ul>
<pre>tolerations:
- operator: Exists          # no key, no effect = tolerate everything
                            # (node-exporter, CNI, log shippers do this)</pre>
<p>Why do DaemonSets like Cilium, kube-proxy or Fluent Bit tolerate everything? Because their job is "one per node, no matter what": if a new team adds <code>dedicated=ml:NoSchedule</code> to a pool, those nodes must still get networking and logs. The flip side: such a Pod also survives NoExecute evictions forever.</p>
<p><strong>Multiple taints:</strong> the scheduler crosses out every taint the Pod tolerates and looks at what's left. Any leftover <code>NoSchedule</code> = node rejected. Only <code>PreferNoSchedule</code> left = allowed but scored down. Any leftover <code>NoExecute</code> = rejected, and evicted if already running.</p>
<ul>
<li><strong>Bypassing the scheduler:</strong> a Pod with <code>spec.nodeName</code> set skips NoSchedule checks entirely, but kubelet still evicts it for an untolerated NoExecute taint.</li>
<li><strong>New in 1.35 (alpha):</strong> <code>operator: Gt</code> / <code>Lt</code> compare integer values (e.g. tolerate any node with an SLA tier above 900), behind the <code>TaintTolerationComparisonOperators</code> feature gate, off by default.</li>
</ul>`,
        he: `<p>הבסיס (סוגי ה-effects, "toleration מרשה, affinity מושך") נמצא בשיעור <a href="#/lesson/k8s-scheduling">Scheduling</a>. כאן נעבור על חוקי ההתאמה שבאמת נושכים בפרודקשן.</p>
<p>Taint הוא <code>key=value:effect</code> על node. Toleration מתאים כש-<strong>ה-key וה-effect זהים</strong> וה-operator מתקיים:</p>
<ul>
<li><code>operator: Equal</code> (ברירת המחדל) – גם ה-value חייב להתאים.</li>
<li><code>operator: Exists</code> – כל value מתאים, ולא כותבים <code>value</code>.</li>
<li><strong>key ריק עם Exists</strong> – מתאים ל-<em>כל</em> key. אם גם ה-<code>effect</code> ריק, ה-Pod סובל <em>כל taint שקיים</em>.</li>
<li><strong>effect ריק</strong> – מתאים לכל ה-effects של אותו key.</li>
</ul>
<pre>tolerations:
- operator: Exists          # no key, no effect = tolerate everything
                            # (node-exporter, CNI, log shippers do this)</pre>
<p>למה DaemonSets כמו Cilium, kube-proxy או Fluent Bit סובלים הכול? כי התפקיד שלהם הוא "אחד על כל node, לא משנה מה". אם צוות חדש מוסיף <code>dedicated=ml:NoSchedule</code> ל-pool, ה-nodes האלה עדיין צריכים רשת ולוגים. הצד השני של המטבע: Pod כזה גם שורד evictions של NoExecute לנצח.</p>
<p><strong>כמה taints:</strong> ה-scheduler מוחק כל taint שה-Pod סובל ומסתכל על מה שנשאר. נשאר <code>NoSchedule</code>? ה-node נפסל. נשאר רק <code>PreferNoSchedule</code>? מותר, אבל מקבל ציון נמוך. נשאר <code>NoExecute</code>? נפסל, ואם ה-Pod כבר רץ שם, הוא מפונה.</p>
<ul>
<li><strong>עקיפת ה-scheduler:</strong> Pod עם <code>spec.nodeName</code> מוגדר מדלג לגמרי על בדיקות NoSchedule, אבל ה-kubelet עדיין יפנה אותו בגלל taint של NoExecute שהוא לא סובל.</li>
<li><strong>חדש ב-1.35 (alpha):</strong> <code>operator: Gt</code> ו-<code>Lt</code> משווים ערכים מספריים (למשל לסבול כל node עם רמת SLA מעל 900). זה מאחורי ה-feature gate בשם <code>TaintTolerationComparisonOperators</code>, שכבוי כברירת מחדל.</li>
</ul>`
      }
    },
    {
      h: { en: "NoExecute and taint-based evictions: the built-in taints", he: "NoExecute ו-taint-based evictions: ה-taints המובנים" },
      body: {
        en: `<p>Kubernetes taints nodes itself. The node lifecycle controller turns node <em>conditions</em> into taints, and the scheduler only looks at the taints:</p>
<table>
<tr><th>Taint (node.kubernetes.io/…)</th><th>Effect</th><th>When</th></tr>
<tr><td>not-ready</td><td>NoExecute</td><td>Ready=False</td></tr>
<tr><td>unreachable</td><td>NoExecute</td><td>Ready=Unknown (no heartbeat)</td></tr>
<tr><td>memory / disk / pid-pressure</td><td>NoSchedule</td><td>kubelet reports pressure</td></tr>
<tr><td>network-unavailable</td><td>NoSchedule</td><td>node network not configured</td></tr>
<tr><td>unschedulable</td><td>NoSchedule</td><td><code>kubectl cordon</code> / drain</td></tr>
</table>
<p>Plus <code>node.cloudprovider.kubernetes.io/uninitialized</code>: set when kubelet runs with an external cloud provider, removed once the cloud-controller-manager initializes the node.</p>
<p><strong>tolerationSeconds</strong> only applies to NoExecute: the Pod stays bound that long after the taint appears, then gets evicted (unless the taint is removed first). The <strong>DefaultTolerationSeconds</strong> admission plugin injects this into every Pod that doesn't set it:</p>
<pre>tolerations:
- key: node.kubernetes.io/not-ready
  operator: Exists
  effect: NoExecute
  tolerationSeconds: 300
- key: node.kubernetes.io/unreachable
  operator: Exists
  effect: NoExecute
  tolerationSeconds: 300</pre>
<p>That's the famous "dead node, Pods move after ~5 minutes". Tune it per workload: a stateless API might use <code>30</code> to fail over fast; a stateful Pod with a big local cache might use <code>6000</code> to ride out a network blip.</p>
<p><strong>DaemonSet Pods get automatic tolerations:</strong> not-ready and unreachable (NoExecute, <em>no</em> tolerationSeconds, so never evicted), plus memory-pressure, disk-pressure, pid-pressure, unschedulable (NoSchedule), and network-unavailable for hostNetwork Pods. That's why a DaemonSet lands on a cordoned node.</p>
<blockquote>💡 Real world: the control plane rate-limits these taints when many nodes go bad at once (a zone outage), so it doesn't evict half the cluster into the surviving zones. Since 1.29 the eviction logic lives in its own <code>taint-eviction-controller</code> inside kube-controller-manager.</blockquote>`,
        he: `<p>Kubernetes שם taints על nodes בעצמו. ה-node lifecycle controller הופך <em>conditions</em> של node ל-taints, וה-scheduler מסתכל רק על ה-taints:</p>
<table>
<tr><th>Taint (node.kubernetes.io/…)</th><th>Effect</th><th>מתי</th></tr>
<tr><td>not-ready</td><td>NoExecute</td><td>Ready=False</td></tr>
<tr><td>unreachable</td><td>NoExecute</td><td>Ready=Unknown (אין heartbeat)</td></tr>
<tr><td>memory / disk / pid-pressure</td><td>NoSchedule</td><td>ה-kubelet מדווח על לחץ</td></tr>
<tr><td>network-unavailable</td><td>NoSchedule</td><td>הרשת של ה-node לא מוגדרת</td></tr>
<tr><td>unschedulable</td><td>NoSchedule</td><td>cordon או drain</td></tr>
</table>
<p>ובנוסף <code>node.cloudprovider.kubernetes.io/uninitialized</code>: נשים כשה-kubelet רץ עם external cloud provider, ויורד כשה-cloud-controller-manager מסיים לאתחל את ה-node.</p>
<p><strong>tolerationSeconds</strong> רלוונטי רק ל-NoExecute: ה-Pod נשאר על ה-node עוד כמה שניות אחרי שה-taint הופיע, ואז מפונה (אלא אם ה-taint ירד קודם). ה-admission plugin בשם <strong>DefaultTolerationSeconds</strong> מזריק את זה לכל Pod שלא הגדיר בעצמו:</p>
<pre>tolerations:
- key: node.kubernetes.io/not-ready
  operator: Exists
  effect: NoExecute
  tolerationSeconds: 300
- key: node.kubernetes.io/unreachable
  operator: Exists
  effect: NoExecute
  tolerationSeconds: 300</pre>
<p>זה המקור של "node מת, וה-Pods עוברים אחרי בערך 5 דקות". אפשר לכוונן לפי workload: API בלי state יכול לשים <code>30</code> כדי לעשות failover מהר. Pod עם state ו-cache מקומי גדול יכול לשים <code>6000</code> כדי לשרוד תקלת רשת קצרה.</p>
<p><strong>Pods של DaemonSet מקבלים tolerations אוטומטית:</strong> not-ready ו-unreachable (NoExecute, <em>בלי</em> tolerationSeconds, אז הם אף פעם לא מפונים), ועוד memory-pressure, disk-pressure, pid-pressure ו-unschedulable (NoSchedule), ו-network-unavailable ל-Pods עם hostNetwork. בגלל זה DaemonSet נוחת גם על node שעשו לו cordon.</p>
<blockquote>💡 מהשטח: ה-control plane מגביל את קצב ה-taints האלה כשהרבה nodes נופלים ביחד (נפילה של zone), כדי לא לפנות חצי cluster ל-zones ששרדו. מאז 1.29 לוגיקת הפינוי יושבת ב-controller נפרד בשם <code>taint-eviction-controller</code> בתוך ה-kube-controller-manager.</blockquote>`
      }
    },
    {
      h: { en: "Real-world taints: dedicated pools, system, GPU, spot, Karpenter", he: "Taints מהשטח: pools ייעודיים, system, GPU, spot, Karpenter" },
      body: {
        en: `<p><strong>The dedicated node pool pattern = taint + label + affinity.</strong> The taint keeps everyone else out; the label plus nodeAffinity (or nodeSelector) pulls the right Pods in. Miss the taint and random Pods eat your expensive nodes; miss the affinity and your Pods happily run anywhere.</p>
<table>
<tr><th>Pool</th><th>Typical taint</th><th>Who sets it</th></tr>
<tr><td>AKS system pool</td><td><code>CriticalAddonsOnly=true:NoSchedule</code></td><td>You (recommended by AKS docs)</td></tr>
<tr><td>AKS spot pool</td><td><code>kubernetes.azure.com/scalesetpriority=spot:NoSchedule</code></td><td>AKS, automatically</td></tr>
<tr><td>GKE GPU pool</td><td><code>nvidia.com/gpu=present:NoSchedule</code></td><td>GKE, if a non-GPU pool exists</td></tr>
<tr><td>GKE spot (NAP pools)</td><td><code>cloud.google.com/gke-spot=true:NoSchedule</code></td><td>GKE node auto-provisioning</td></tr>
</table>
<ul>
<li><strong>GPU:</strong> GKE also runs the <code>ExtendedResourceToleration</code> admission plugin, so any Pod requesting <code>nvidia.com/gpu</code> gets the toleration for free. On AKS and EKS you add the taint yourself (e.g. <code>--node-taints sku=gpu:NoSchedule</code>) and the toleration to your Pods. More in <a href="#/lesson/k8s-gpu-inference">GPU inference</a>.</li>
<li><strong>Spot:</strong> on GKE Standard, regular spot pools only get the <em>label</em> <code>cloud.google.com/gke-spot=true</code>; add the taint yourself if you want to keep critical Pods off. See <a href="#/lesson/cloud-spot-instances">Spot instances</a>.</li>
<li><strong>System pools:</strong> CoreDNS, metrics-server and konnectivity tolerate <code>CriticalAddonsOnly</code>, so they land there and your apps don't.</li>
<li><strong>Karpenter:</strong> NodePool <code>taints</code> are permanent, and Karpenter only launches a node for Pods that tolerate them. <code>startupTaints</code> are temporary: something else removes them once the node is ready (e.g. Cilium's agent-not-ready taint), and Pods do <em>not</em> need to tolerate them for Karpenter to provision. See <a href="#/lesson/k8s-node-autoprovisioning">Node autoprovisioning</a>.</li>
<li><strong>Cordon/drain:</strong> <code>kubectl cordon</code> sets <code>spec.unschedulable=true</code>, which shows up as the <code>node.kubernetes.io/unschedulable:NoSchedule</code> taint. <code>kubectl drain</code> = cordon + evict every Pod through the Eviction API (so PDBs apply), skipping DaemonSet Pods.</li>
</ul>`,
        he: `<p><strong>הדפוס של node pool ייעודי = taint + label + affinity.</strong> ה-taint משאיר את כולם בחוץ, וה-label יחד עם nodeAffinity (או nodeSelector) מושכים פנימה את ה-Pods הנכונים. שכחת את ה-taint? Pods אקראיים יאכלו לך את ה-nodes היקרים. שכחת את ה-affinity? ה-Pods שלך ירוצו בשמחה בכל מקום.</p>
<table>
<tr><th>Pool</th><th>Taint טיפוסי</th><th>מי שם אותו</th></tr>
<tr><td>AKS system pool</td><td><code>CriticalAddonsOnly=true:NoSchedule</code></td><td>אתה (מומלץ בתיעוד של AKS)</td></tr>
<tr><td>AKS spot pool</td><td><code>kubernetes.azure.com/scalesetpriority=spot:NoSchedule</code></td><td>AKS, אוטומטית</td></tr>
<tr><td>GKE GPU pool</td><td><code>nvidia.com/gpu=present:NoSchedule</code></td><td>GKE, אם יש pool בלי GPU</td></tr>
<tr><td>GKE spot (pools של NAP)</td><td><code>cloud.google.com/gke-spot=true:NoSchedule</code></td><td>ה-node auto-provisioning של GKE</td></tr>
</table>
<ul>
<li><strong>GPU:</strong> ב-GKE רץ גם ה-admission plugin בשם <code>ExtendedResourceToleration</code>, אז כל Pod שמבקש <code>nvidia.com/gpu</code> מקבל את ה-toleration בחינם. ב-AKS וב-EKS אתה שם את ה-taint בעצמך (למשל <code>--node-taints sku=gpu:NoSchedule</code>) ומוסיף toleration ל-Pods. עוד בשיעור <a href="#/lesson/k8s-gpu-inference">GPU inference</a>.</li>
<li><strong>Spot:</strong> ב-GKE Standard, ל-spot pools רגילים יש רק <em>label</em> של <code>cloud.google.com/gke-spot=true</code>. אם אתה רוצה להרחיק משם Pods קריטיים, תוסיף taint בעצמך. ראה <a href="#/lesson/cloud-spot-instances">Spot instances</a>.</li>
<li><strong>System pools:</strong> CoreDNS, metrics-server ו-konnectivity סובלים את <code>CriticalAddonsOnly</code>, אז הם נוחתים שם והאפליקציות שלך לא.</li>
<li><strong>Karpenter:</strong> ה-<code>taints</code> של NodePool קבועים, ו-Karpenter מרים node רק בשביל Pods שסובלים אותם. <code>startupTaints</code> זמניים: מישהו אחר מוריד אותם כשה-node מוכן (למשל ה-taint של Cilium כשה-agent עוד לא מוכן), וה-Pods <em>לא</em> צריכים לסבול אותם כדי ש-Karpenter ירים node. ראה <a href="#/lesson/k8s-node-autoprovisioning">Node autoprovisioning</a>.</li>
<li><strong>Cordon ו-drain:</strong> הפקודה <code>kubectl cordon</code> מגדירה <code>spec.unschedulable=true</code>, וזה מופיע כ-taint בשם <code>node.kubernetes.io/unschedulable:NoSchedule</code>. Drain זה cordon ועוד eviction לכל Pod דרך ה-Eviction API (אז PDBs נאכפים), חוץ מ-Pods של DaemonSet.</li>
</ul>`
      }
    },
    {
      h: { en: "PriorityClass and preemption: who gets kicked out", he: "PriorityClass ו-preemption: את מי מעיפים" },
      body: {
        en: `<p>Taints decide <em>where</em>. Priority decides <em>who wins</em> when there isn't room.</p>
<pre>apiVersion: scheduling.k8s.io/v1
kind: PriorityClass
metadata: { name: prod-critical }
value: 100000                  # user range: up to 1,000,000,000
globalDefault: false
preemptionPolicy: PreemptLowerPriority   # or Never
---
apiVersion: scheduling.k8s.io/v1
kind: PriorityClass
metadata: { name: batch-low }
value: -10                     # negative is allowed: first to go
preemptionPolicy: Never</pre>
<ul>
<li><strong>Values:</strong> user classes go up to <code>1000000000</code>; above that is reserved for the built-ins <code>system-cluster-critical</code> (2000000000) and <code>system-node-critical</code> (2000001000). Names starting with <code>system-</code> are reserved. Pods with no class get <code>0</code>, unless one class has <code>globalDefault: true</code>.</li>
<li><strong>Preemption:</strong> if a pending Pod fits nowhere, the scheduler looks for a node where evicting <em>lower-priority</em> Pods would make room, sets <code>status.nominatedNodeName</code> on the pending Pod, and deletes the victims with their normal grace period (30 s by default). Space isn't free until they exit.</li>
<li><strong>PDBs are best effort:</strong> the scheduler prefers victims whose PDB isn't violated, but if there's no other way, it preempts anyway. A PDB does not protect you from a higher-priority Pod.</li>
<li><strong><code>preemptionPolicy: Never</code>:</strong> the Pod jumps the queue ahead of lower-priority Pods but never evicts anyone. Good for "important but can wait" batch jobs.</li>
<li><strong>No cross-node preemption:</strong> if the only way to fit is to evict a Pod on <em>another</em> node (e.g. zone anti-affinity), the scheduler won't.</li>
</ul>
<p><strong>Kubelet node-pressure eviction</strong> is a different mechanism (the node is out of memory or disk). Kubelet ranks Pods by: (1) is usage above requests, (2) priority, (3) usage relative to requests. So a high-priority Pod that blows past its requests can be evicted before a low-priority Pod that stays within them. Details in <a href="#/lesson/k8s-resources">Resources</a>.</p>
<blockquote>⚠️ Production tip: if any team can set <code>priorityClassName: system-cluster-critical</code>, one bad Deployment can preempt half your cluster. Restrict high classes with a ResourceQuota <code>scopeSelector</code> on <code>PriorityClass</code>, or an admission policy.</blockquote>`,
        he: `<p>Taints קובעים <em>איפה</em>. Priority קובע <em>מי מנצח</em> כשאין מקום.</p>
<pre>apiVersion: scheduling.k8s.io/v1
kind: PriorityClass
metadata: { name: prod-critical }
value: 100000                  # user range: up to 1,000,000,000
globalDefault: false
preemptionPolicy: PreemptLowerPriority   # or Never
---
apiVersion: scheduling.k8s.io/v1
kind: PriorityClass
metadata: { name: batch-low }
value: -10                     # negative is allowed: first to go
preemptionPolicy: Never</pre>
<ul>
<li><strong>ערכים:</strong> classes של משתמשים מגיעים עד <code>1000000000</code>. מעל זה שמור ל-classes המובנים: <code>system-cluster-critical</code> (2000000000) ו-<code>system-node-critical</code> (2000001000). שמות שמתחילים ב-<code>system-</code> שמורים. Pod בלי class מקבל <code>0</code>, אלא אם יש class עם <code>globalDefault: true</code>.</li>
<li><strong>Preemption:</strong> אם Pod ממתין לא נכנס לשום מקום, ה-scheduler מחפש node שבו פינוי של Pods עם priority <em>נמוך יותר</em> יפנה מקום, כותב <code>status.nominatedNodeName</code> על ה-Pod הממתין, ומוחק את הקורבנות עם ה-grace period הרגיל שלהם (ברירת מחדל 30 s). המקום לא מתפנה עד שהם יוצאים.</li>
<li><strong>PDBs הם best effort:</strong> ה-scheduler מעדיף קורבנות שה-PDB שלהם לא נשבר, אבל אם אין ברירה – הוא עושה preemption בכל זאת. PDB לא מגן עליך מ-Pod עם priority גבוה יותר.</li>
<li><strong><code>preemptionPolicy: Never</code>:</strong> ה-Pod עוקף בתור Pods עם priority נמוך יותר, אבל אף פעם לא מפנה אף אחד. מתאים ל-batch jobs "חשובים, אבל יכולים לחכות".</li>
<li><strong>אין preemption בין nodes:</strong> אם הדרך היחידה להיכנס היא לפנות Pod ב-node <em>אחר</em> (למשל anti-affinity ברמת zone), ה-scheduler לא יעשה את זה.</li>
</ul>
<p><strong>Node-pressure eviction של ה-kubelet</strong> הוא מנגנון אחר (נגמר ל-node הזיכרון או הדיסק). ה-kubelet מדרג Pods לפי: (1) האם הצריכה מעל ה-requests, (2) priority, (3) הצריכה ביחס ל-requests. כלומר Pod עם priority גבוה שחורג מה-requests שלו יכול להיות מפונה לפני Pod עם priority נמוך שנשאר בתוכם. פרטים בשיעור <a href="#/lesson/k8s-resources">Resources</a>.</p>
<blockquote>⚠️ טיפ לפרודקשן: אם כל צוות יכול לכתוב <code>priorityClassName: system-cluster-critical</code>, Deployment גרוע אחד יכול לעשות preemption לחצי cluster. מגבילים classes גבוהים עם ResourceQuota עם <code>scopeSelector</code> על <code>PriorityClass</code>, או עם admission policy.</blockquote>`
      }
    },
    {
      h: { en: "Affinity fine print: required vs preferred, IgnoredDuringExecution", he: "האותיות הקטנות של affinity: required מול preferred, ו-IgnoredDuringExecution" },
      body: {
        en: `<ul>
<li><strong>required…</strong> is a filter: no matching node = Pending. Multiple <code>nodeSelectorTerms</code> are ORed; <code>matchExpressions</code> inside one term are ANDed.</li>
<li><strong>preferred…</strong> is a score (weight 1-100): the scheduler tries, but will happily place the Pod elsewhere.</li>
<li><strong>IgnoredDuringExecution</strong> means: checked only at scheduling time. If someone removes the label from the node later, running Pods stay. There is no "RequiredDuringExecution" in Kubernetes today; to enforce after the fact you need a NoExecute taint or the descheduler.</li>
<li><strong>Taint vs affinity, who owns the rule?</strong> Taints are set by the <em>platform team on nodes</em> ("this pool is special"); affinity is set by the <em>app team on Pods</em> ("I need this kind of node"). Dedicated pools need both sides.</li>
<li><strong>Spreading:</strong> for "don't put all replicas in one zone/node", prefer <code>topologySpreadConstraints</code> over pod anti-affinity: anti-affinity with <code>required</code> breaks once replicas exceed nodes, and it's expensive for the scheduler on big clusters. Covered in <a href="#/lesson/k8s-scheduling">Scheduling</a>.</li>
</ul>
<pre>affinity:
  nodeAffinity:
    requiredDuringSchedulingIgnoredDuringExecution:
      nodeSelectorTerms:
      - matchExpressions:                 # term 1 (AND inside)
        - { key: pool, operator: In, values: [gpu] }
        - { key: nvidia.com/gpu.product, operator: In, values: [NVIDIA-L4] }
    preferredDuringSchedulingIgnoredDuringExecution:
    - weight: 80
      preference:
        matchExpressions:
        - { key: topology.kubernetes.io/zone, operator: In, values: [westeurope-1] }</pre>`,
        he: `<ul>
<li><strong>required…</strong> הוא filter: אין node שמתאים? Pending. כמה <code>nodeSelectorTerms</code> מחוברים ב-OR, ו-<code>matchExpressions</code> בתוך term אחד מחוברים ב-AND.</li>
<li><strong>preferred…</strong> הוא ציון (משקל 1-100): ה-scheduler מנסה, אבל ישבץ את ה-Pod במקום אחר בלי בעיה.</li>
<li><strong>IgnoredDuringExecution</strong> אומר שהבדיקה נעשית רק בזמן ה-scheduling. אם מישהו מוריד אחר כך את ה-label מה-node, ה-Pods שרצים נשארים. היום אין ב-Kubernetes מצב של "RequiredDuringExecution". כדי לאכוף בדיעבד צריך taint של NoExecute או את ה-descheduler.</li>
<li><strong>Taint מול affinity – של מי החוק?</strong> Taints שם <em>צוות הפלטפורמה על ה-nodes</em> ("ה-pool הזה מיוחד"). Affinity שם <em>צוות האפליקציה על ה-Pods</em> ("אני צריך node מהסוג הזה"). Pool ייעודי צריך את שני הצדדים.</li>
<li><strong>פיזור:</strong> בשביל "לא לשים את כל ה-replicas באותו zone או node" עדיף <code>topologySpreadConstraints</code> על פני pod anti-affinity. anti-affinity עם <code>required</code> נשבר ברגע שיש יותר replicas מ-nodes, והוא יקר ל-scheduler ב-clusters גדולים. מוסבר בשיעור <a href="#/lesson/k8s-scheduling">Scheduling</a>.</li>
</ul>
<pre>affinity:
  nodeAffinity:
    requiredDuringSchedulingIgnoredDuringExecution:
      nodeSelectorTerms:
      - matchExpressions:                 # term 1 (AND inside)
        - { key: pool, operator: In, values: [gpu] }
        - { key: nvidia.com/gpu.product, operator: In, values: [NVIDIA-L4] }
    preferredDuringSchedulingIgnoredDuringExecution:
    - weight: 80
      preference:
        matchExpressions:
        - { key: topology.kubernetes.io/zone, operator: In, values: [westeurope-1] }</pre>`
      }
    },
    {
      h: { en: "The descheduler: moving Pods that are already running", he: "ה-descheduler: להזיז Pods שכבר רצים" },
      body: {
        en: `<p>The scheduler makes <strong>one decision per Pod, at birth</strong>, and never revisits it. So after a node is added, a taint changes, a label is removed or a zone comes back, the cluster drifts: three Pods of one Deployment on one node, a fresh empty node next to a 95% full one. The <a href="https://github.com/kubernetes-sigs/descheduler">descheduler</a> (kubernetes-sigs) finds such Pods and <em>evicts</em> them; the normal scheduler then places the replacements better. It never chooses the new node itself.</p>
<table>
<tr><th>Plugin</th><th>Evicts Pods that…</th></tr>
<tr><td>RemovePodsViolatingNodeTaints</td><td>no longer tolerate a NoSchedule taint on their node</td></tr>
<tr><td>RemovePodsViolatingNodeAffinity</td><td>no longer match required node affinity</td></tr>
<tr><td>RemovePodsViolatingTopologySpreadConstraint</td><td>break their spread (e.g. after a zone recovers)</td></tr>
<tr><td>RemoveDuplicates</td><td>are 2+ replicas of one owner on one node</td></tr>
<tr><td>LowNodeUtilization</td><td>sit on hot nodes while others are idle</td></tr>
<tr><td>HighNodeUtilization</td><td>sit on nearly empty nodes, so they can be scaled down</td></tr>
<tr><td>PodLifeTime</td><td>are older than N seconds</td></tr>
</table>
<p>Others: RemovePodsViolatingInterPodAntiAffinity, RemovePodsHavingTooManyRestarts, RemoveFailedPods. The policy is a <code>DeschedulerPolicy</code> (<code>descheduler/v1alpha2</code>) with profiles of deschedule/balance plugins. Run it as a <strong>Job</strong> (one-off), <strong>CronJob</strong> (e.g. every 30 minutes) or <strong>Deployment</strong> (continuous, with leader election). Its minor version tracks Kubernetes (v0.35 for 1.35).</p>
<ul>
<li><strong>Safe by default:</strong> it uses the Eviction API, so PDBs are respected. It skips system-critical Pods, DaemonSet Pods, static/mirror Pods and bare Pods with no controller; Pods with local storage are skipped unless configured. Set <code>nodeFit: true</code> so it only evicts a Pod that can actually fit somewhere else.</li>
<li><strong>Conflicts:</strong> LowNodeUtilization spreads Pods out; Karpenter consolidation and the Cluster Autoscaler pack them in. Run both and they fight: evict, reschedule, consolidate, repeat. With Karpenter, keep only the "correctness" plugins (taints, affinity, spread, duplicates). HighNodeUtilization is meant to pair with the cluster autoscaler and the scheduler's <code>MostAllocated</code> scoring.</li>
</ul>`,
        he: `<p>ה-scheduler מקבל <strong>החלטה אחת לכל Pod, ברגע הלידה</strong>, ולא חוזר אליה. אז אחרי שמוסיפים node, משנים taint, מורידים label או ש-zone חוזר לחיים, ה-cluster נסחף: שלושה Pods של אותו Deployment על node אחד, node חדש וריק ליד node מלא ב-95%. ה-<a href="https://github.com/kubernetes-sigs/descheduler">descheduler</a> (פרויקט של kubernetes-sigs) מוצא Pods כאלה ועושה להם <em>eviction</em>, וה-scheduler הרגיל משבץ את התחליפים טוב יותר. הוא אף פעם לא בוחר את ה-node החדש בעצמו.</p>
<table>
<tr><th>Plugin</th><th>מפנה Pods ש…</th></tr>
<tr><td>RemovePodsViolatingNodeTaints</td><td>כבר לא סובלים taint של NoSchedule על ה-node שלהם</td></tr>
<tr><td>RemovePodsViolatingNodeAffinity</td><td>כבר לא עומדים ב-required node affinity</td></tr>
<tr><td>RemovePodsViolatingTopologySpreadConstraint</td><td>שוברים את הפיזור (למשל אחרי ש-zone חזר)</td></tr>
<tr><td>RemoveDuplicates</td><td>הם 2 replicas ומעלה של אותו owner על אותו node</td></tr>
<tr><td>LowNodeUtilization</td><td>יושבים על nodes עמוסים כשאחרים ריקים</td></tr>
<tr><td>HighNodeUtilization</td><td>יושבים על nodes כמעט ריקים, כדי שיהיה אפשר להוריד אותם</td></tr>
<tr><td>PodLifeTime</td><td>ותיקים יותר מ-N שניות</td></tr>
</table>
<p>יש עוד: RemovePodsViolatingInterPodAntiAffinity, RemovePodsHavingTooManyRestarts, RemoveFailedPods. ה-policy הוא <code>DeschedulerPolicy</code> בגרסה <code>descheduler/v1alpha2</code>, עם profiles של plugins מסוג deschedule ו-balance. מריצים אותו כ-<strong>Job</strong> (פעם אחת), כ-<strong>CronJob</strong> (למשל כל 30 דקות) או כ-<strong>Deployment</strong> (רציף, עם leader election). הגרסה שלו הולכת יחד עם Kubernetes (v0.35 ל-1.35).</p>
<ul>
<li><strong>בטוח כברירת מחדל:</strong> הוא עובד דרך ה-Eviction API, אז PDBs נאכפים. הוא מדלג על Pods קריטיים של המערכת, Pods של DaemonSet, static/mirror Pods ו-Pods בלי controller. Pods עם local storage מדולגים אלא אם הגדרת אחרת. כדאי להגדיר <code>nodeFit: true</code> כדי שיפנה רק Pod שבאמת יש לו מקום במקום אחר.</li>
<li><strong>התנגשויות:</strong> LowNodeUtilization מפזר Pods, ו-consolidation של Karpenter או ה-Cluster Autoscaler דוחסים אותם. תריץ את שניהם והם יילחמו: eviction, scheduling מחדש, consolidation, וחוזר חלילה. עם Karpenter תשאיר רק את ה-plugins של "נכונות" (taints, affinity, spread, duplicates). HighNodeUtilization נועד לעבוד יחד עם ה-cluster autoscaler ועם ה-scoring בשם <code>MostAllocated</code> של ה-scheduler.</li>
</ul>`
      }
    },
    {
      h: { en: "Production example: system, general, GPU and spot pools", he: "דוגמה מפרודקשן: pools של system, general, GPU ו-spot" },
      body: {
        en: `<p>An AKS cluster with four pools. What each one carries, and what each workload needs to get there:</p>
<table>
<tr><th>Pool</th><th>Label</th><th>Taint</th></tr>
<tr><td>system (3× D4s)</td><td>mode=system</td><td>CriticalAddonsOnly=true:NoSchedule</td></tr>
<tr><td>general</td><td>pool=general</td><td>none</td></tr>
<tr><td>gpu (L4)</td><td>pool=gpu</td><td>sku=gpu:NoSchedule</td></tr>
<tr><td>spot</td><td>scalesetpriority=spot</td><td>scalesetpriority=spot:NoSchedule</td></tr>
</table>
<p>A web API runs on general with no extras. A batch worker that tolerates interruptions prefers spot but falls back to general:</p>
<pre>spec:
  priorityClassName: batch-low
  tolerations:
  - { key: kubernetes.azure.com/scalesetpriority, operator: Equal, value: spot, effect: NoSchedule }
  affinity:
    nodeAffinity:
      preferredDuringSchedulingIgnoredDuringExecution:
      - weight: 100
        preference:
          matchExpressions:
          - { key: kubernetes.azure.com/scalesetpriority, operator: In, values: [spot] }</pre>
<p>The inference server <em>must</em> run on GPU, and fails over fast when its node dies:</p>
<pre>spec:
  priorityClassName: prod-critical
  nodeSelector: { pool: gpu }
  tolerations:
  - { key: sku, operator: Equal, value: gpu, effect: NoSchedule }
  - { key: node.kubernetes.io/unreachable, operator: Exists, effect: NoExecute, tolerationSeconds: 30 }
  - { key: node.kubernetes.io/not-ready,   operator: Exists, effect: NoExecute, tolerationSeconds: 30 }
  containers:
  - name: vllm
    resources: { limits: { nvidia.com/gpu: 1 } }</pre>
<p>The batch worker's toleration lets it onto spot; the preferred affinity makes it <em>choose</em> spot; the low priority means the API's Pods can preempt it on general during a spike. The GPU pool stays clean because nobody else tolerates <code>sku=gpu</code>.</p>`,
        he: `<p>Cluster של AKS עם ארבעה pools. מה יש על כל אחד, ומה כל workload צריך כדי להגיע אליו:</p>
<table>
<tr><th>Pool</th><th>Label</th><th>Taint</th></tr>
<tr><td>system (3× D4s)</td><td>mode=system</td><td>CriticalAddonsOnly=true:NoSchedule</td></tr>
<tr><td>general</td><td>pool=general</td><td>אין</td></tr>
<tr><td>gpu (L4)</td><td>pool=gpu</td><td>sku=gpu:NoSchedule</td></tr>
<tr><td>spot</td><td>scalesetpriority=spot</td><td>scalesetpriority=spot:NoSchedule</td></tr>
</table>
<p>API של web רץ על general בלי שום תוספת. Batch worker שמסתדר עם הפרעות מעדיף spot, אבל יכול ליפול חזרה ל-general:</p>
<pre>spec:
  priorityClassName: batch-low
  tolerations:
  - { key: kubernetes.azure.com/scalesetpriority, operator: Equal, value: spot, effect: NoSchedule }
  affinity:
    nodeAffinity:
      preferredDuringSchedulingIgnoredDuringExecution:
      - weight: 100
        preference:
          matchExpressions:
          - { key: kubernetes.azure.com/scalesetpriority, operator: In, values: [spot] }</pre>
<p>שרת ה-inference <em>חייב</em> לרוץ על GPU, ועושה failover מהר כשה-node שלו מת:</p>
<pre>spec:
  priorityClassName: prod-critical
  nodeSelector: { pool: gpu }
  tolerations:
  - { key: sku, operator: Equal, value: gpu, effect: NoSchedule }
  - { key: node.kubernetes.io/unreachable, operator: Exists, effect: NoExecute, tolerationSeconds: 30 }
  - { key: node.kubernetes.io/not-ready,   operator: Exists, effect: NoExecute, tolerationSeconds: 30 }
  containers:
  - name: vllm
    resources: { limits: { nvidia.com/gpu: 1 } }</pre>
<p>ה-toleration של ה-batch worker מכניס אותו ל-spot. ה-preferred affinity גורם לו <em>לבחור</em> ב-spot. ה-priority הנמוך אומר שה-Pods של ה-API יכולים לעשות לו preemption ב-general בזמן עומס. ה-pool של ה-GPU נשאר נקי כי אף אחד אחר לא סובל את <code>sku=gpu</code>.</p>`
      }
    },
    {
      h: { en: "Debugging: reading the FailedScheduling message", he: "דיבאג: לקרוא את הודעת ה-FailedScheduling" },
      body: {
        en: `<pre>Warning  FailedScheduling  default-scheduler
0/12 nodes are available: 3 node(s) had untolerated taint
{CriticalAddonsOnly: true}, 4 node(s) had untolerated taint {sku: gpu},
5 Insufficient memory. preemption: 0/12 nodes are available:
7 Preemption is not helpful for scheduling, 5 No preemption victims found
for incoming pod.</pre>
<ul>
<li><strong>0/12</strong> — every node failed some filter. The counts add up to the total, one reason per node.</li>
<li><strong>untolerated taint {key: value}</strong> — the exact taint. 3 = the system pool, 4 = GPU. Expected, unless this Pod was meant for GPU (then the toleration or its value is wrong).</li>
<li><strong>Insufficient memory</strong> on 5 — general is full. That's the real problem here.</li>
<li><strong>preemption:</strong> "not helpful" on the 7 tainted nodes (evicting Pods won't remove a taint); "no victims" on the 5 because nothing there has lower priority. Fix: more nodes, smaller requests, or a priority class.</li>
</ul>
<pre>kubectl describe node aks-gpu-123 | grep -A3 Taints
kubectl get nodes -o custom-columns=NAME:.metadata.name,TAINTS:.spec.taints[*].key
kubectl get pod web-7f9c -o jsonpath='{.spec.tolerations}' | jq
kubectl get pods -A -o wide --field-selector spec.nodeName=aks-gpu-123
kubectl get events -A --field-selector reason=Preempted --sort-by=.lastTimestamp
kubectl get events -A --field-selector reason=TaintManagerEviction</pre>
<blockquote>💡 Real world: a Pod that "disappeared" with no OOM and no crash was usually preempted (event <code>Preempted</code>), evicted by a NoExecute taint (<code>TaintManagerEviction</code>), evicted by kubelet pressure (<code>Evicted</code>), or moved by the descheduler (its own logs). Check events first.</blockquote>`,
        he: `<pre>Warning  FailedScheduling  default-scheduler
0/12 nodes are available: 3 node(s) had untolerated taint
{CriticalAddonsOnly: true}, 4 node(s) had untolerated taint {sku: gpu},
5 Insufficient memory. preemption: 0/12 nodes are available:
7 Preemption is not helpful for scheduling, 5 No preemption victims found
for incoming pod.</pre>
<ul>
<li><strong>0/12</strong> – כל node נפל באיזשהו filter. המספרים מסתכמים לסך הכול, סיבה אחת לכל node.</li>
<li><strong>untolerated taint {key: value}</strong> – ה-taint המדויק. 3 זה ה-system pool, ו-4 זה ה-GPU. צפוי, אלא אם ה-Pod הזה אמור לרוץ על GPU (ואז ה-toleration או ה-value שלו לא נכונים).</li>
<li><strong>Insufficient memory</strong> על 5 – ה-general מלא. זו הבעיה האמיתית כאן.</li>
<li><strong>preemption:</strong> "not helpful" על 7 ה-nodes עם ה-taint (פינוי Pods לא מוריד taint), ו-"no victims" על ה-5 כי אין שם אף אחד עם priority נמוך יותר. התיקון: עוד nodes, requests קטנים יותר, או priority class.</li>
</ul>
<pre>kubectl describe node aks-gpu-123 | grep -A3 Taints
kubectl get nodes -o custom-columns=NAME:.metadata.name,TAINTS:.spec.taints[*].key
kubectl get pod web-7f9c -o jsonpath='{.spec.tolerations}' | jq
kubectl get pods -A -o wide --field-selector spec.nodeName=aks-gpu-123
kubectl get events -A --field-selector reason=Preempted --sort-by=.lastTimestamp
kubectl get events -A --field-selector reason=TaintManagerEviction</pre>
<blockquote>💡 מהשטח: Pod ש"נעלם" בלי OOM ובלי crash בדרך כלל עבר preemption (event בשם <code>Preempted</code>), פונה בגלל taint של NoExecute (<code>TaintManagerEviction</code>), פונה בגלל לחץ על ה-kubelet (<code>Evicted</code>), או שה-descheduler הזיז אותו (בלוגים שלו). תתחיל מה-events.</blockquote>`
      }
    }
  ],
  diagram: `                 Pending Pod
                      |
   FILTER  taints vs tolerations ----> untolerated NoSchedule/NoExecute -> node out
           required nodeAffinity ----> no match -> node out
           resources (requests) -----> Insufficient cpu/memory -> node out
                      |
   none fit? -> PREEMPTION: evict lower-priority Pods (PDB best effort)
                      |
   SCORE   PreferNoSchedule (-), preferred affinity (+), spread
                      |
   BIND  -> Running ... later:
     node unreachable -> taint unreachable:NoExecute -> evict after tolerationSeconds (300)
     node under pressure -> kubelet evicts: over requests, then lowest priority
     drift (new node, taint/label change) -> descheduler evicts -> back to FILTER`,
  handsOn: [
    { cmd: "kubectl taint nodes node-1 dedicated=ml:NoSchedule", what: { en: "Add a taint. Running Pods stay (NoSchedule); new Pods without a toleration are kept off.", he: "להוסיף taint. Pods שרצים נשארים (NoSchedule), ו-Pods חדשים בלי toleration לא ייכנסו." } },
    { cmd: "kubectl taint nodes node-1 dedicated=ml:NoSchedule-", what: { en: "Remove the same taint: note the trailing minus.", he: "להוריד את אותו taint: שים לב למינוס בסוף." } },
    { cmd: "kubectl get nodes -o custom-columns=NAME:.metadata.name,TAINTS:.spec.taints[*].key,EFFECT:.spec.taints[*].effect", what: { en: "One-screen view of every node's taints, perfect for spotting a mis-tainted pool.", he: "תצוגה של כל ה-taints של כל ה-nodes במסך אחד, מצוין לזיהוי pool עם taint שגוי." } },
    { cmd: "kubectl get pod POD -o jsonpath='{.spec.tolerations}' | jq", what: { en: "See the Pod's full toleration list, including the 300 s not-ready/unreachable ones injected by admission.", he: "לראות את כל ה-tolerations של ה-Pod, כולל ה-300 s של not-ready ו-unreachable שה-admission הזריק." } },
    { cmd: "kubectl get priorityclass", what: { en: "List priority classes and their values; check which one is globalDefault.", he: "רשימת ה-priority classes והערכים שלהם, ולבדוק מי מהם globalDefault." } },
    { cmd: "kubectl get events -A --field-selector reason=Preempted --sort-by=.lastTimestamp | tail", what: { en: "Find Pods that were kicked out by higher-priority Pods.", he: "למצוא Pods שהועפו ע\"י Pods עם priority גבוה יותר." } },
    { cmd: "kubectl cordon node-1 && kubectl describe node node-1 | grep -A2 Taints", what: { en: "Cordon a node and watch the unschedulable:NoSchedule taint appear. Undo with kubectl uncordon.", he: "לעשות cordon ל-node ולראות את ה-taint של unschedulable:NoSchedule מופיע. מבטלים עם kubectl uncordon." } }
  ],
  mnemonic: {
    en: "\"Taint repels, toleration permits, affinity attracts, priority evicts, descheduler corrects.\" And NoExecute's clock is 300 seconds.",
    he: "\"Taint דוחה, toleration מרשה, affinity מושך, priority מפנה, descheduler מתקן.\" והשעון של NoExecute הוא 300 שניות."
  },
  pitfalls: [
    { en: "Tainting a GPU or spot pool but not adding nodeAffinity to the workloads that need it. The toleration lets them in, but the scheduler may still put them on general nodes, and the GPU sits idle.", he: "לשים taint על pool של GPU או spot ולא להוסיף nodeAffinity ל-workloads שצריכים אותו. ה-toleration מכניס אותם, אבל ה-scheduler עדיין יכול לשים אותם על nodes רגילים, וה-GPU עומד ריק." },
    { en: "Copy-pasting a DaemonSet's blanket toleration (operator: Exists, no key) into an app Deployment. It now ignores your system and GPU pools, and is never evicted from a dead node, so it sits on an unreachable node forever instead of failing over.", he: "להעתיק את ה-toleration הגורף של DaemonSet (operator: Exists בלי key) ל-Deployment של אפליקציה. עכשיו הוא מתעלם מה-pools של system ו-GPU, ואף פעם לא מפונה מ-node מת – אז הוא נשאר לנצח על node שלא עונה במקום לעשות failover." },
    { en: "Assuming a PDB protects against preemption. It doesn't: PDBs are only best effort for preemption. If a service must never be preempted, give it a high PriorityClass.", he: "להניח ש-PDB מגן מפני preemption. הוא לא: לגבי preemption, PDBs הם רק best effort. אם שירות אסור שיעבור preemption, תן לו PriorityClass גבוה." },
    { en: "Running the descheduler's LowNodeUtilization next to Karpenter consolidation. One spreads, one packs, and your Pods restart all day. Keep only the correctness plugins.", he: "להריץ את LowNodeUtilization של ה-descheduler ליד consolidation של Karpenter. אחד מפזר, השני דוחס, וה-Pods שלך עושים restart כל היום. תשאיר רק את ה-plugins של נכונות." }
  ],
  interview: [
    {
      q: { en: "How do you make sure only ML workloads run on a GPU node pool, and that they actually go there?", he: "איך מוודאים שרק workloads של ML ירוצו על node pool של GPU, ושהם באמת יגיעו לשם?" },
      a: { en: "Three parts: taint the pool (e.g. nvidia.com/gpu=present:NoSchedule) so nothing else lands there; label it (pool=gpu); give ML Pods a matching toleration plus a required nodeAffinity or nodeSelector on the label, and a GPU resource request. The toleration alone only permits, it doesn't attract. On GKE the taint and toleration are automatic (ExtendedResourceToleration); on AKS/EKS you set both. With Karpenter, the NodePool carries the taint and requirements.", he: "שלושה חלקים: taint על ה-pool (למשל nvidia.com/gpu=present:NoSchedule) כדי ששום דבר אחר לא ינחת שם. label (pool=gpu). ול-Pods של ה-ML: toleration מתאים, required nodeAffinity או nodeSelector על ה-label, ו-request של GPU. Toleration לבד רק מרשה, הוא לא מושך. ב-GKE ה-taint וה-toleration אוטומטיים (ExtendedResourceToleration). ב-AKS וב-EKS מגדירים את שניהם בעצמך. עם Karpenter, ה-NodePool מחזיק את ה-taint וה-requirements." }
    },
    {
      q: { en: "A node lost network. Walk me through what happens to its Pods, with timings.", he: "Node איבד רשת. תעביר אותי במה שקורה ל-Pods שלו, עם זמנים." },
      a: { en: "Kubelet stops renewing its Lease. After the node-monitor grace period (40-50 s by default, depending on version) the node goes Ready=Unknown and the lifecycle controller adds node.kubernetes.io/unreachable:NoExecute. Every normal Pod has a 300 s toleration injected by DefaultTolerationSeconds, so ~5 minutes later the taint-eviction controller deletes them and their controllers create replacements elsewhere. DaemonSet Pods tolerate it with no timeout and stay. StatefulSet Pods are not replaced until the old Pod is confirmed gone. Lower tolerationSeconds for fast failover; rate limiting kicks in if a whole zone drops.", he: "ה-kubelet מפסיק לחדש את ה-Lease שלו. אחרי ה-grace period של ה-node monitor (40-50 s כברירת מחדל, תלוי בגרסה) ה-node עובר ל-Ready=Unknown, וה-lifecycle controller מוסיף node.kubernetes.io/unreachable:NoExecute. לכל Pod רגיל יש toleration של 300 s שה-DefaultTolerationSeconds הזריק, אז בערך 5 דקות אחר כך ה-taint-eviction controller מוחק אותם וה-controllers שלהם יוצרים תחליפים במקום אחר. Pods של DaemonSet סובלים את ה-taint בלי timeout ונשארים. Pods של StatefulSet לא מוחלפים עד שברור שה-Pod הישן נעלם. כדי לעשות failover מהר מורידים את tolerationSeconds, ואם zone שלם נופל נכנס rate limiting." }
    },
    {
      q: { en: "Why would you run the descheduler, and what can go wrong?", he: "למה להריץ descheduler, ומה יכול להשתבש?" },
      a: { en: "The scheduler never moves running Pods, so the cluster drifts: Pods violating new taints or affinity, uneven zones after an outage, duplicates on one node, hot and cold nodes. The descheduler evicts those Pods (through the Eviction API, respecting PDBs) so the scheduler re-places them. Risks: churn and restarts for Pods without PDBs or with slow startup, eviction of Pods that can't fit anywhere (use nodeFit), and fighting with Karpenter or Cluster Autoscaler when you enable utilization-based plugins.", he: "ה-scheduler אף פעם לא מזיז Pods שרצים, אז ה-cluster נסחף: Pods שמפרים taints או affinity חדשים, zones לא מאוזנים אחרי תקלה, כפילויות על אותו node, nodes חמים וקרים. ה-descheduler מפנה את ה-Pods האלה (דרך ה-Eviction API, עם כיבוד PDBs) כדי שה-scheduler ישבץ אותם מחדש. סיכונים: churn ו-restarts ל-Pods בלי PDB או עם startup איטי, פינוי Pods שאין להם לאן ללכת (בשביל זה יש nodeFit), ומלחמה עם Karpenter או עם ה-Cluster Autoscaler כשמפעילים plugins שמבוססים על ניצולת." }
    }
  ],
  quiz: [
    {
      q: { en: "A node gets the taint maintenance=true:NoExecute. A Pod on it has a toleration for key maintenance, operator Exists, effect NoExecute, tolerationSeconds 600. What happens?", he: "Node מקבל taint של maintenance=true:NoExecute. ל-Pod שרץ עליו יש toleration ל-key בשם maintenance, עם operator Exists, effect NoExecute ו-tolerationSeconds 600. מה קורה?" },
      options: [
        { en: "It is evicted immediately", he: "הוא מפונה מיד" },
        { en: "It stays up to 10 minutes, then is evicted unless the taint is removed first", he: "הוא נשאר עד 10 דקות ואז מפונה, אלא אם ה-taint ירד קודם" },
        { en: "It stays forever because the toleration matches", he: "הוא נשאר לנצח כי ה-toleration מתאים" },
        { en: "Nothing, NoExecute only affects new Pods", he: "כלום, NoExecute משפיע רק על Pods חדשים" }
      ],
      answer: 1,
      explain: { en: "tolerationSeconds bounds how long a tolerating Pod stays after a NoExecute taint appears. Without tolerationSeconds it would stay forever; without any matching toleration it would go immediately.", he: "tolerationSeconds קובע כמה זמן Pod שסובל את ה-taint נשאר אחרי שהופיע taint של NoExecute. בלי tolerationSeconds הוא היה נשאר לנצח, ובלי toleration מתאים בכלל הוא היה מפונה מיד." }
    },
    {
      q: { en: "Where does the 300-second toleration for not-ready and unreachable on ordinary Pods come from?", he: "מאיפה מגיע ה-toleration של 300 שניות ל-not-ready ו-unreachable ב-Pods רגילים?" },
      options: [
        { en: "The kubelet adds it when it starts the container", he: "ה-kubelet מוסיף אותו כשהוא מעלה את ה-container" },
        { en: "The Deployment controller hardcodes it", he: "ה-Deployment controller מקודד אותו" },
        { en: "The DefaultTolerationSeconds admission plugin injects it when the Pod is created", he: "ה-admission plugin בשם DefaultTolerationSeconds מזריק אותו כשה-Pod נוצר" },
        { en: "The scheduler adds it during binding", he: "ה-scheduler מוסיף אותו בזמן ה-binding" }
      ],
      answer: 2,
      explain: { en: "DefaultTolerationSeconds is an API server admission plugin; it adds both tolerations with 300 s unless the Pod already sets them. DaemonSet Pods get these tolerations without a timeout from the DaemonSet controller.", he: "DefaultTolerationSeconds הוא admission plugin של ה-API server. הוא מוסיף את שני ה-tolerations עם 300 s, אלא אם ה-Pod כבר הגדיר אותם. Pods של DaemonSet מקבלים את ה-tolerations האלה בלי timeout מה-DaemonSet controller." }
    },
    {
      q: { en: "A high-priority Pod needs room, and the only candidate victims are covered by a PDB that would be violated. What does the scheduler do?", he: "Pod עם priority גבוה צריך מקום, והקורבנות היחידים מכוסים ב-PDB שיישבר. מה ה-scheduler עושה?" },
      options: [
        { en: "Waits forever, PDBs always block preemption", he: "מחכה לנצח, PDBs תמיד חוסמים preemption" },
        { en: "Preempts them anyway: PDBs are only best effort for preemption", he: "עושה להם preemption בכל זאת: לגבי preemption, PDBs הם רק best effort" },
        { en: "Evicts Pods on a different node instead", he: "מפנה Pods על node אחר במקום" },
        { en: "Scales the Deployment of the victims down", he: "מוריד replicas ב-Deployment של הקורבנות" }
      ],
      answer: 1,
      explain: { en: "The scheduler prefers victims whose PDB stays intact, but if none exist it preempts anyway. It never does cross-node preemption and never changes replica counts.", he: "ה-scheduler מעדיף קורבנות שה-PDB שלהם נשאר שלם, אבל אם אין כאלה הוא עושה preemption בכל זאת. הוא אף פעם לא עושה preemption בין nodes ולא משנה מספר replicas." }
    },
    {
      q: { en: "You removed the pool=legacy label from 10 nodes. Pods with required nodeAffinity on pool=legacy are still running there. Why, and what moves them?", he: "הורדת את ה-label של pool=legacy מ-10 nodes. Pods עם required nodeAffinity על pool=legacy עדיין רצים שם. למה, ומה יזיז אותם?" },
      options: [
        { en: "A bug; the kubelet should have evicted them", he: "באג, ה-kubelet היה אמור לפנות אותם" },
        { en: "IgnoredDuringExecution: affinity is only checked at scheduling; the descheduler's RemovePodsViolatingNodeAffinity (or a NoExecute taint) moves them", he: "IgnoredDuringExecution: affinity נבדק רק בזמן scheduling. ה-plugin בשם RemovePodsViolatingNodeAffinity של ה-descheduler (או taint של NoExecute) יזיז אותם" },
        { en: "The label change takes 300 seconds to propagate", he: "לוקח 300 שניות עד שהשינוי ב-label מתפשט" },
        { en: "Only preferred affinity is ignored during execution", he: "רק preferred affinity מתעלם בזמן ריצה" }
      ],
      answer: 1,
      explain: { en: "Both required and preferred node affinity are IgnoredDuringExecution. The scheduler never revisits running Pods; the descheduler or a NoExecute taint is how you enforce rules after the fact.", he: "גם required וגם preferred node affinity הם IgnoredDuringExecution. ה-scheduler לא חוזר ל-Pods שרצים. ה-descheduler או taint של NoExecute הם הדרך לאכוף חוקים בדיעבד." }
    },
    {
      q: { en: "Which toleration lets a Pod onto a node with ANY taint?", he: "איזה toleration מכניס Pod ל-node עם כל taint שהוא?" },
      options: [
        { en: "key: \"*\", operator: Equal", he: "key: \"*\" עם operator: Equal" },
        { en: "operator: Exists with no key and no effect", he: "operator: Exists בלי key ובלי effect" },
        { en: "effect: NoSchedule with no key", he: "effect: NoSchedule בלי key" },
        { en: "There is no such toleration", he: "אין toleration כזה" }
      ],
      answer: 1,
      explain: { en: "An empty key requires operator Exists and matches every key; an empty effect matches every effect. DaemonSets like CNI agents and log shippers use it, and it also makes them immune to NoExecute evictions.", he: "key ריק מחייב operator Exists ומתאים לכל key, ו-effect ריק מתאים לכל effect. DaemonSets כמו CNI agents ו-log shippers משתמשים בזה, וזה גם הופך אותם לחסינים מפני evictions של NoExecute." }
    }
  ],
  playground: "scheduler",
  related: ["k8s-scheduling", "k8s-node-autoprovisioning", "k8s-gpu-inference", "k8s-resources", "k8s-day2-upgrades", "cloud-spot-instances"]
});
