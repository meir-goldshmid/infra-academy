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
  intro: {
    en: `<p>The company finally bought a GPU node pool. On Monday the inference server is Pending, and the reason is embarrassing: the expensive nodes are full of ordinary web Pods that landed there overnight. You add a taint to the pool and a toleration to the server, and new web Pods stop coming. Then the inference server starts, on a regular node with no GPU nearby.</p>
<p>Two weeks later a node dies, and its Pods come back only five minutes later. The next day a Pod disappears with no crash and no OOM, and nobody can say who removed it. All of these have an exact explanation. In this lesson we'll go over each mechanism that decides where a Pod may run, who has to leave when there is no room, and what moves a Pod that is already running. At the end you'll be able to design such pools, and to read a <code>FailedScheduling</code> message line by line.</p>`,
    he: `<p>החברה סוף סוף קנתה node pool עם GPU. ביום ראשון שרת ה-inference נמצא ב-Pending, והסיבה מביכה: ה-nodes היקרים מלאים ב-Pods רגילים של web שנחתו שם בלילה. אתה מוסיף taint ל-pool ו-toleration לשרת, ו-Pods חדשים של web מפסיקים להגיע. ואז שרת ה-inference עולה, על node רגיל בלי שום GPU בסביבה.</p>
<p>שבועיים אחר כך node מת, וה-Pods שלו חוזרים רק אחרי חמש דקות. למחרת Pod נעלם בלי crash ובלי OOM, ואף אחד לא יודע לומר מי הוריד אותו. לכל אלה יש הסבר מדויק. בשיעור הזה נעבור על כל מנגנון שקובע איפה מותר ל-Pod לרוץ, מי צריך לפנות מקום כשאין, ומה מזיז Pod שכבר רץ. בסוף תוכל לתכנן pools כאלה, ולקרוא הודעת <code>FailedScheduling</code> שורה אחרי שורה.</p>`
  },
  analogy: {
    en: "Think of a hospital. A taint is the sign on a ward door: \"ICU staff only\" (NoSchedule) or \"Evacuate now, except the oxygen team, who may stay 5 more minutes\" (NoExecute + tolerationSeconds). A toleration is a badge, not a GPS: it lets you through the door but doesn't send you there, so you also need an assignment (nodeAffinity). PriorityClass is triage: when beds run out, a trauma case bumps the patient with a sprained ankle. And the descheduler is the night nurse who walks the wards and moves patients who ended up in the wrong bed after the rules changed.",
    he: "תחשוב על בית חולים. Taint הוא השלט על דלת המחלקה: \"צוות טיפול נמרץ בלבד\" (NoSchedule) או \"לפנות מיד, חוץ מצוות החמצן שיכול להישאר עוד 5 דקות\" (NoExecute עם tolerationSeconds). Toleration הוא תג כניסה, לא GPS: הוא מכניס אותך בדלת אבל לא שולח אותך לשם, אז צריך גם שיבוץ (nodeAffinity). PriorityClass הוא טריאז': כשנגמרות המיטות, נפגע טראומה מקבל את המיטה של מי שנקע קרסול. וה-descheduler הוא האחות של משמרת הלילה שעוברת בין המחלקות ומעבירה מטופלים שנשארו במיטה הלא נכונה אחרי שהחוקים השתנו."
  },
  sections: [
    {
      h: { en: "Taints and tolerations: the exact matching rules", he: "Taints ו-tolerations: חוקי ההתאמה המדויקים" },
      body: {
        en: `<p>If taints are new to you, start with <a href="#/lesson/k8s-scheduling">Scheduling</a>, which explains the effects and the main idea: tolerations permit, affinity attracts. Here we'll look at the matching rules, because they are what bites in production.</p>
<p>A taint is <code>key=value:effect</code> on a node. A toleration on a Pod matches it when the <strong>key and the effect match</strong> and the operator holds. With <code>operator: Equal</code>, the default, the value must match too. With <code>operator: Exists</code> any value is fine, and you don't set <code>value</code>.</p>
<p>Leaving fields out makes a toleration wider, not narrower. An <strong>empty effect</strong> matches all the effects of that key. An <strong>empty key with Exists</strong> matches <em>every</em> key. Leave out both, and the Pod tolerates <em>every taint there is</em>:</p>
<pre>tolerations:
- operator: Exists          # no key, no effect = tolerate everything
                            # (node-exporter, CNI, log shippers do this)</pre>
<p>Why would anyone want that? DaemonSets like Cilium, kube-proxy or Fluent Bit have the job "one per node, no matter what". If a new team adds <code>dedicated=ml:NoSchedule</code> to a pool, those nodes still need networking and logs. The other side of it is that such a Pod is also never evicted by a NoExecute taint.</p>
<p>A node can carry several taints. The scheduler crosses out every taint the Pod tolerates, and looks at what's left. If a <code>NoSchedule</code> is left, the node is rejected. If only <code>PreferNoSchedule</code> is left, the node is allowed but gets a lower score. If a <code>NoExecute</code> is left, the node is rejected, and a Pod that already runs there is evicted.</p>
<p>Two special cases are worth knowing. A Pod with <code>spec.nodeName</code> set never goes through the scheduler, so NoSchedule doesn't stop it, but the kubelet still evicts it for a NoExecute taint it doesn't tolerate. And since 1.35 there are <code>operator: Gt</code> and <code>Lt</code>, which compare integer values, for example to tolerate any node with an SLA tier above 900. They are alpha, behind the <code>TaintTolerationComparisonOperators</code> feature gate, and off by default.</p>
<p>So far a person put the taints there. Many of the taints you'll meet were added by Kubernetes itself, and that's where the five minutes come from.</p>`,
        he: `<p>אם taints חדשים לך, התחל מהשיעור <a href="#/lesson/k8s-scheduling">Scheduling</a>, שמסביר את סוגי ה-effects ואת הרעיון המרכזי: toleration מרשה, affinity מושך. כאן נסתכל על חוקי ההתאמה, כי הם אלה שנושכים בפרודקשן.</p>
<p>Taint הוא <code>key=value:effect</code> על node. Toleration על Pod מתאים לו כש-<strong>ה-key וה-effect זהים</strong> וה-operator מתקיים. עם <code>operator: Equal</code>, ברירת המחדל, גם ה-value חייב להתאים. עם <code>operator: Exists</code> כל value מתאים, ולא כותבים <code>value</code>.</p>
<p>כשמשמיטים שדות, ה-toleration נהיה רחב יותר ולא צר יותר. <strong>effect ריק</strong> מתאים לכל ה-effects של אותו key. <strong>key ריק עם Exists</strong> מתאים ל-<em>כל</em> key. אם משמיטים את שניהם, ה-Pod סובל <em>כל taint שקיים</em>:</p>
<pre>tolerations:
- operator: Exists          # no key, no effect = tolerate everything
                            # (node-exporter, CNI, log shippers do this)</pre>
<p>למה שמישהו ירצה דבר כזה? ל-DaemonSets כמו Cilium, kube-proxy או Fluent Bit יש תפקיד של "אחד על כל node, לא משנה מה". אם צוות חדש מוסיף <code>dedicated=ml:NoSchedule</code> ל-pool, ה-nodes האלה עדיין צריכים רשת ולוגים. הצד השני הוא ש-Pod כזה גם אף פעם לא מפונה בגלל taint של NoExecute.</p>
<p>על node אחד יכולים להיות כמה taints. ה-scheduler מוחק כל taint שה-Pod סובל, ומסתכל על מה שנשאר. אם נשאר <code>NoSchedule</code>, ה-node נפסל. אם נשאר רק <code>PreferNoSchedule</code>, ה-node מותר אבל מקבל ציון נמוך יותר. אם נשאר <code>NoExecute</code>, ה-node נפסל, ו-Pod שכבר רץ שם מפונה.</p>
<p>כדאי להכיר שני מקרים מיוחדים. Pod עם <code>spec.nodeName</code> מוגדר לא עובר ב-scheduler בכלל, ולכן NoSchedule לא עוצר אותו, אבל ה-kubelet עדיין יפנה אותו בגלל taint של NoExecute שהוא לא סובל. ומגרסה 1.35 יש גם <code>operator: Gt</code> ו-<code>Lt</code>, שמשווים ערכים מספריים, למשל כדי לסבול כל node עם רמת SLA מעל 900. הם ב-alpha, מאחורי ה-feature gate בשם <code>TaintTolerationComparisonOperators</code>, וכבויים כברירת מחדל.</p>
<p>עד כאן בן אדם שם את ה-taints. הרבה מה-taints שתפגוש נוספו על ידי Kubernetes עצמו, ומשם מגיעות חמש הדקות.</p>`
      }
    },
    {
      h: { en: "Why a dead node's Pods move only after five minutes", he: "למה ה-Pods של node מת עוברים רק אחרי חמש דקות" },
      body: {
        en: `<p>When something is wrong with a node, the kubelet or the control plane records it as a <em>condition</em>, such as Ready=False. The node lifecycle controller turns these conditions into taints, and the scheduler looks only at the taints. These are the built-in ones. Look at the effect column: only the first two can evict a running Pod.</p>
<table>
<tr><th>Taint (node.kubernetes.io/…)</th><th>Effect</th><th>When</th></tr>
<tr><td>not-ready</td><td>NoExecute</td><td>Ready=False</td></tr>
<tr><td>unreachable</td><td>NoExecute</td><td>Ready=Unknown (no heartbeat)</td></tr>
<tr><td>memory / disk / pid-pressure</td><td>NoSchedule</td><td>kubelet reports pressure</td></tr>
<tr><td>network-unavailable</td><td>NoSchedule</td><td>node network not configured</td></tr>
<tr><td>unschedulable</td><td>NoSchedule</td><td><code>kubectl cordon</code> / drain</td></tr>
</table>
<p>There is one more, <code>node.cloudprovider.kubernetes.io/uninitialized</code>. It's set when the kubelet runs with an external cloud provider, and removed once the cloud-controller-manager initializes the node.</p>
<p>So when a node stops answering, it gets <code>unreachable</code> with NoExecute. By the rules above every ordinary Pod should be evicted immediately. It isn't, because of <strong>tolerationSeconds</strong>. This field works only with NoExecute, and it says how long the Pod may stay after the taint appears. If the taint is removed in time, nothing happens. An admission plugin called <strong>DefaultTolerationSeconds</strong> adds the following to every Pod that didn't set it:</p>
<pre>tolerations:
- key: node.kubernetes.io/not-ready
  operator: Exists
  effect: NoExecute
  tolerationSeconds: 300
- key: node.kubernetes.io/unreachable
  operator: Exists
  effect: NoExecute
  tolerationSeconds: 300</pre>
<p>300 seconds are the five minutes we waited for. You can tune it per workload. A stateless API might use <code>30</code> to fail over fast, and a stateful Pod with a big local cache might use <code>6000</code> to ride out a network blip.</p>
<p><strong>DaemonSet Pods get their own tolerations automatically.</strong> They tolerate not-ready and unreachable (NoExecute) with <em>no</em> tolerationSeconds, so they are never evicted for these. They also tolerate memory-pressure, disk-pressure, pid-pressure and unschedulable (NoSchedule), and network-unavailable if they use hostNetwork. That's why a DaemonSet lands even on a cordoned node.</p>
<blockquote>💡 Real world: the control plane rate-limits these taints when many nodes go bad at once (a zone outage), so it doesn't evict half the cluster into the surviving zones. Since 1.29 the eviction logic lives in its own <code>taint-eviction-controller</code> inside kube-controller-manager.</blockquote>
<p>That's the dead node explained. Now back to our GPU pool, where the taint is ours.</p>`,
        he: `<p>כשמשהו לא בסדר ב-node, ה-kubelet או ה-control plane רושמים את זה כ-<em>condition</em>, למשל Ready=False. ה-node lifecycle controller הופך את ה-conditions האלה ל-taints, וה-scheduler מסתכל רק על ה-taints. אלה המובנים. הסתכל על עמודת ה-Effect: רק השניים הראשונים יכולים לפנות Pod שרץ.</p>
<table>
<tr><th>Taint (node.kubernetes.io/…)</th><th>Effect</th><th>מתי</th></tr>
<tr><td>not-ready</td><td>NoExecute</td><td>Ready=False</td></tr>
<tr><td>unreachable</td><td>NoExecute</td><td>Ready=Unknown (אין heartbeat)</td></tr>
<tr><td>memory / disk / pid-pressure</td><td>NoSchedule</td><td>ה-kubelet מדווח על לחץ</td></tr>
<tr><td>network-unavailable</td><td>NoSchedule</td><td>הרשת של ה-node לא מוגדרת</td></tr>
<tr><td>unschedulable</td><td>NoSchedule</td><td>cordon או drain</td></tr>
</table>
<p>יש עוד אחד, <code>node.cloudprovider.kubernetes.io/uninitialized</code>. הוא מופיע כשה-kubelet רץ עם external cloud provider, ויורד כשה-cloud-controller-manager מסיים לאתחל את ה-node.</p>
<p>כלומר, כש-node מפסיק לענות הוא מקבל <code>unreachable</code> עם NoExecute. לפי החוקים שלמעלה, כל Pod רגיל היה אמור להיות מפונה מיד. זה לא קורה, בגלל <strong>tolerationSeconds</strong>. השדה הזה עובד רק עם NoExecute, והוא אומר כמה זמן מותר ל-Pod להישאר אחרי שה-taint הופיע. אם ה-taint יורד בזמן, לא קורה כלום. admission plugin בשם <strong>DefaultTolerationSeconds</strong> מוסיף את הבלוק הבא לכל Pod שלא הגדיר אותו בעצמו:</p>
<pre>tolerations:
- key: node.kubernetes.io/not-ready
  operator: Exists
  effect: NoExecute
  tolerationSeconds: 300
- key: node.kubernetes.io/unreachable
  operator: Exists
  effect: NoExecute
  tolerationSeconds: 300</pre>
<p>300 השניות האלה הן חמש הדקות שחיכינו להן. אפשר לכוונן אותן לפי workload. API בלי state יכול לשים <code>30</code> כדי לעשות failover מהר, ו-Pod עם state ו-cache מקומי גדול יכול לשים <code>6000</code> כדי לשרוד תקלת רשת קצרה.</p>
<p><strong>Pods של DaemonSet מקבלים tolerations משלהם אוטומטית.</strong> הם סובלים את not-ready ואת unreachable (NoExecute) <em>בלי</em> tolerationSeconds, ולכן אף פעם לא מפונים בגללם. הם סובלים גם memory-pressure, disk-pressure, pid-pressure ו-unschedulable (NoSchedule), ואם הם עם hostNetwork אז גם network-unavailable. בגלל זה DaemonSet נוחת גם על node שעשו לו cordon.</p>
<blockquote>💡 מהשטח: ה-control plane מגביל את קצב ה-taints האלה כשהרבה nodes נופלים ביחד (נפילה של zone), כדי לא לפנות חצי cluster ל-zones ששרדו. מאז 1.29 לוגיקת הפינוי יושבת ב-controller נפרד בשם <code>taint-eviction-controller</code> בתוך ה-kube-controller-manager.</blockquote>
<p>זה ההסבר ל-node שמת. עכשיו חזרה ל-pool של ה-GPU, שבו ה-taint הוא שלנו.</p>`
      }
    },
    {
      h: { en: "Dedicated pools: GPU, system, spot and Karpenter", he: "Pools ייעודיים: GPU, system, spot ו-Karpenter" },
      body: {
        en: `<p>Our mistake on Monday was to use only half of the pattern. <strong>A dedicated node pool is taint + label + affinity.</strong> The taint keeps everyone else out. The label, together with nodeAffinity (or nodeSelector), pulls the right Pods in. Without the taint, random Pods eat your expensive nodes. Without the affinity, your own Pods happily run anywhere, as our inference server did. (A Pod that requests <code>nvidia.com/gpu</code> fits only on a node that has one. Our manifest forgot the request too.)</p>
<p>Cloud providers use the same pattern for their special pools. The important column here is the last one, because it tells you whether you have to do anything:</p>
<table>
<tr><th>Pool</th><th>Typical taint</th><th>Who sets it</th></tr>
<tr><td>AKS system pool</td><td><code>CriticalAddonsOnly=true:NoSchedule</code></td><td>You (recommended by AKS docs)</td></tr>
<tr><td>AKS spot pool</td><td><code>kubernetes.azure.com/scalesetpriority=spot:NoSchedule</code></td><td>AKS, automatically</td></tr>
<tr><td>GKE GPU pool</td><td><code>nvidia.com/gpu=present:NoSchedule</code></td><td>GKE, if a non-GPU pool exists</td></tr>
<tr><td>GKE spot (NAP pools)</td><td><code>cloud.google.com/gke-spot=true:NoSchedule</code></td><td>GKE node auto-provisioning</td></tr>
</table>
<p>For <strong>GPU</strong> pools, GKE goes one step further. It runs the <code>ExtendedResourceToleration</code> admission plugin, so any Pod that requests <code>nvidia.com/gpu</code> gets the toleration for free. On AKS and EKS you add the taint yourself (e.g. <code>--node-taints sku=gpu:NoSchedule</code>), and the toleration to your Pods. There is more in <a href="#/lesson/k8s-gpu-inference">GPU inference</a>.</p>
<p>For <strong>spot</strong>, be careful on GKE Standard: regular spot pools get only the <em>label</em> <code>cloud.google.com/gke-spot=true</code>. If you want to keep critical Pods off them, add the taint yourself. See <a href="#/lesson/cloud-spot-instances">Spot instances</a>.</p>
<p>In <strong>system pools</strong> it works the other way around. CoreDNS, metrics-server and konnectivity tolerate <code>CriticalAddonsOnly</code>, so they can land there and your apps can't.</p>
<p><strong>Karpenter</strong> has two kinds of taints. The <code>taints</code> of a NodePool are permanent, and Karpenter launches a node only for Pods that tolerate them. <code>startupTaints</code> are temporary: something else removes them once the node is ready, for example Cilium's agent-not-ready taint. Pods do <em>not</em> need to tolerate those for Karpenter to provision. See <a href="#/lesson/k8s-node-autoprovisioning">Node autoprovisioning</a>.</p>
<p>And you've probably used a taint without noticing. <code>kubectl cordon</code> sets <code>spec.unschedulable=true</code>, which shows up as the <code>node.kubernetes.io/unschedulable:NoSchedule</code> taint. <code>kubectl drain</code> is a cordon, followed by evicting every Pod through the Eviction API (so PDBs apply), except for DaemonSet Pods.</p>
<p>Now the right Pods reach the right pool. What happens when the pool is full?</p>`,
        he: `<p>הטעות שלנו ביום ראשון הייתה להשתמש רק בחצי מהדפוס. <strong>node pool ייעודי הוא taint + label + affinity.</strong> ה-taint משאיר את כולם בחוץ. ה-label, יחד עם nodeAffinity (או nodeSelector), מושך פנימה את ה-Pods הנכונים. בלי ה-taint, Pods אקראיים אוכלים לך את ה-nodes היקרים. בלי ה-affinity, ה-Pods שלך עצמך רצים בשמחה בכל מקום, כמו שרת ה-inference שלנו. (Pod שמבקש <code>nvidia.com/gpu</code> נכנס רק ל-node שיש בו GPU. ב-manifest שלנו שכחו גם את הבקשה הזאת.)</p>
<p>ספקי הענן משתמשים באותו דפוס ל-pools המיוחדים שלהם. העמודה החשובה כאן היא האחרונה, כי היא אומרת אם אתה צריך לעשות משהו:</p>
<table>
<tr><th>Pool</th><th>Taint טיפוסי</th><th>מי שם אותו</th></tr>
<tr><td>AKS system pool</td><td><code>CriticalAddonsOnly=true:NoSchedule</code></td><td>אתה (מומלץ בתיעוד של AKS)</td></tr>
<tr><td>AKS spot pool</td><td><code>kubernetes.azure.com/scalesetpriority=spot:NoSchedule</code></td><td>AKS, אוטומטית</td></tr>
<tr><td>GKE GPU pool</td><td><code>nvidia.com/gpu=present:NoSchedule</code></td><td>GKE, אם יש pool בלי GPU</td></tr>
<tr><td>GKE spot (pools של NAP)</td><td><code>cloud.google.com/gke-spot=true:NoSchedule</code></td><td>ה-node auto-provisioning של GKE</td></tr>
</table>
<p>ב-pools של <strong>GPU</strong>, ה-GKE הולך צעד אחד קדימה. רץ בו ה-admission plugin בשם <code>ExtendedResourceToleration</code>, ולכן כל Pod שמבקש <code>nvidia.com/gpu</code> מקבל את ה-toleration בחינם. ב-AKS וב-EKS אתה שם את ה-taint בעצמך (למשל <code>--node-taints sku=gpu:NoSchedule</code>), ומוסיף toleration ל-Pods. יש עוד על זה בשיעור <a href="#/lesson/k8s-gpu-inference">GPU inference</a>.</p>
<p>ב-<strong>spot</strong> צריך להיזהר עם GKE Standard: ל-spot pools רגילים יש רק <em>label</em> של <code>cloud.google.com/gke-spot=true</code>. אם אתה רוצה להרחיק משם Pods קריטיים, הוסף את ה-taint בעצמך. ראה <a href="#/lesson/cloud-spot-instances">Spot instances</a>.</p>
<p>ב-<strong>system pools</strong> זה עובד הפוך. CoreDNS, metrics-server ו-konnectivity סובלים את <code>CriticalAddonsOnly</code>, ולכן הם יכולים לנחות שם והאפליקציות שלך לא.</p>
<p>ל-<strong>Karpenter</strong> יש שני סוגים של taints. ה-<code>taints</code> של NodePool הם קבועים, ו-Karpenter מרים node רק בשביל Pods שסובלים אותם. ה-<code>startupTaints</code> הם זמניים: מישהו אחר מוריד אותם כשה-node מוכן, למשל ה-taint של Cilium כשה-agent עוד לא מוכן. ה-Pods <em>לא</em> צריכים לסבול אותם כדי ש-Karpenter ירים node. ראה <a href="#/lesson/k8s-node-autoprovisioning">Node autoprovisioning</a>.</p>
<p>וכנראה שכבר השתמשת ב-taint בלי לשים לב. הפקודה <code>kubectl cordon</code> מגדירה <code>spec.unschedulable=true</code>, וזה מופיע כ-taint בשם <code>node.kubernetes.io/unschedulable:NoSchedule</code>. הפקודה <code>kubectl drain</code> היא cordon, ואחריו eviction לכל Pod דרך ה-Eviction API (אז PDBs נאכפים), חוץ מ-Pods של DaemonSet.</p>
<p>עכשיו ה-Pods הנכונים מגיעים ל-pool הנכון. מה קורה כשה-pool מלא?</p>`
      }
    },
    {
      h: { en: "PriorityClass and preemption: who gets kicked out", he: "PriorityClass ו-preemption: את מי מעיפים" },
      body: {
        en: `<p>Taints decide <em>where</em> a Pod may run. Priority decides <em>who wins</em> when there isn't room. You define it with a PriorityClass, which is a name for a number, and a Pod points at it with <code>priorityClassName</code>. Here are two, one for each end of the scale:</p>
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
<p>Your own classes can go up to <code>1000000000</code>. Above that are the built-in <code>system-cluster-critical</code> (2000000000) and <code>system-node-critical</code> (2000001000), and names that start with <code>system-</code> are reserved. A Pod with no class gets <code>0</code>, unless one class has <code>globalDefault: true</code>.</p>
<p>What does the number do? If a pending Pod fits nowhere, the scheduler looks for a node where evicting <em>lower-priority</em> Pods would make room. It writes <code>status.nominatedNodeName</code> on the pending Pod and deletes the victims, with their normal grace period (30 s by default). This is <strong>preemption</strong>, and the space isn't free until the victims exit.</p>
<p>Three details surprise people:</p>
<ul>
<li><strong>PDBs are best effort here.</strong> The scheduler prefers victims whose PDB isn't violated, but if there's no other way, it preempts anyway. A PDB does not protect you from a higher-priority Pod.</li>
<li><strong><code>preemptionPolicy: Never</code></strong> lets a Pod go ahead of lower-priority Pods in the queue, but it never evicts anyone. It's good for batch jobs that are important but can wait.</li>
<li><strong>There is no cross-node preemption.</strong> If the only way to fit is to evict a Pod on <em>another</em> node (e.g. because of zone anti-affinity), the scheduler won't do it.</li>
</ul>
<p>Don't confuse this with <strong>node-pressure eviction</strong>, where the node itself runs out of memory or disk and the kubelet does the choosing. It ranks Pods by (1) whether usage is above requests, (2) priority, (3) usage relative to requests. So a high-priority Pod that goes far over its requests can be evicted before a low-priority Pod that stays within them. The details are in <a href="#/lesson/k8s-resources">Resources</a>.</p>
<blockquote>⚠️ Production tip: if any team can set <code>priorityClassName: system-cluster-critical</code>, one bad Deployment can preempt half your cluster. Restrict high classes with a ResourceQuota <code>scopeSelector</code> on <code>PriorityClass</code>, or an admission policy.</blockquote>
<p>We used affinity to pull Pods into the pool. It has some fine print of its own.</p>`,
        he: `<p>Taints קובעים <em>איפה</em> מותר ל-Pod לרוץ. Priority קובע <em>מי מנצח</em> כשאין מקום. מגדירים אותו עם PriorityClass, שהוא שם למספר, ו-Pod מצביע עליו עם <code>priorityClassName</code>. הנה שניים, אחד לכל קצה של הסולם:</p>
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
<p>ה-classes שלך יכולים להגיע עד <code>1000000000</code>. מעל זה נמצאים המובנים, <code>system-cluster-critical</code> (2000000000) ו-<code>system-node-critical</code> (2000001000), ושמות שמתחילים ב-<code>system-</code> שמורים. Pod בלי class מקבל <code>0</code>, אלא אם יש class עם <code>globalDefault: true</code>.</p>
<p>מה המספר עושה? אם Pod ממתין לא נכנס לשום מקום, ה-scheduler מחפש node שבו פינוי של Pods עם priority <em>נמוך יותר</em> יפנה מקום. הוא כותב <code>status.nominatedNodeName</code> על ה-Pod הממתין ומוחק את הקורבנות, עם ה-grace period הרגיל שלהם (ברירת מחדל 30 s). זה <strong>preemption</strong>, והמקום לא מתפנה עד שהקורבנות יוצאים.</p>
<p>שלושה פרטים מפתיעים אנשים:</p>
<ul>
<li><strong>PDBs הם כאן best effort.</strong> ה-scheduler מעדיף קורבנות שה-PDB שלהם לא נשבר, אבל אם אין ברירה הוא עושה preemption בכל זאת. PDB לא מגן עליך מ-Pod עם priority גבוה יותר.</li>
<li><strong><code>preemptionPolicy: Never</code></strong> נותן ל-Pod לעקוף בתור Pods עם priority נמוך יותר, אבל הוא אף פעם לא מפנה אף אחד. זה מתאים ל-batch jobs שהם חשובים אבל יכולים לחכות.</li>
<li><strong>אין preemption בין nodes.</strong> אם הדרך היחידה להיכנס היא לפנות Pod ב-node <em>אחר</em> (למשל בגלל anti-affinity ברמת zone), ה-scheduler לא יעשה את זה.</li>
</ul>
<p>אל תבלבל את זה עם <strong>node-pressure eviction</strong>, שבו ל-node עצמו נגמר הזיכרון או הדיסק, ומי שבוחר הוא ה-kubelet. הוא מדרג Pods לפי (1) האם הצריכה מעל ה-requests, (2) priority, (3) הצריכה ביחס ל-requests. לכן Pod עם priority גבוה שחורג הרבה מה-requests שלו יכול להיות מפונה לפני Pod עם priority נמוך שנשאר בתוכם. הפרטים בשיעור <a href="#/lesson/k8s-resources">Resources</a>.</p>
<blockquote>⚠️ טיפ לפרודקשן: אם כל צוות יכול לכתוב <code>priorityClassName: system-cluster-critical</code>, Deployment גרוע אחד יכול לעשות preemption לחצי cluster. מגבילים classes גבוהים עם ResourceQuota עם <code>scopeSelector</code> על <code>PriorityClass</code>, או עם admission policy.</blockquote>
<p>השתמשנו ב-affinity כדי למשוך Pods לתוך ה-pool. גם לו יש אותיות קטנות.</p>`
      }
    },
    {
      h: { en: "Affinity fine print: required vs preferred, IgnoredDuringExecution", he: "האותיות הקטנות של affinity: required מול preferred, ו-IgnoredDuringExecution" },
      body: {
        en: `<p>Node affinity comes in two strengths, and their long names say exactly how they behave. This example uses both. The Pod must get a GPU node of a specific model, and would like it to be in a specific zone:</p>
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
        - { key: topology.kubernetes.io/zone, operator: In, values: [westeurope-1] }</pre>
<p>The <strong>required…</strong> block is a filter: if no node matches, the Pod stays Pending. The expressions inside one <code>matchExpressions</code> are ANDed, so the node must be in the pool <em>and</em> have an L4. If you add a second term under <code>nodeSelectorTerms</code>, the terms are ORed.</p>
<p>The <strong>preferred…</strong> block is a score, with a weight of 1-100. The scheduler tries to follow it, but will place the Pod elsewhere without complaining.</p>
<p>Both names end with <strong>IgnoredDuringExecution</strong>, and that's the fine print. The rule is checked only at scheduling time. If someone removes the label from the node later, the running Pods stay. There is no "RequiredDuringExecution" in Kubernetes today, so to enforce a rule after the fact you need a NoExecute taint or the descheduler.</p>
<p>When should a rule be a taint, and when affinity? Ask who owns it. The <em>platform team</em> puts taints on <em>nodes</em> ("this pool is special"), and the <em>app team</em> puts affinity on <em>Pods</em> ("I need this kind of node"). A dedicated pool needs both sides.</p>
<p>If what you want is only "don't put all the replicas in one zone or node", use <code>topologySpreadConstraints</code> and not pod anti-affinity. Anti-affinity with <code>required</code> breaks once there are more replicas than nodes, and it's expensive for the scheduler on big clusters. It's covered in <a href="#/lesson/k8s-scheduling">Scheduling</a>.</p>
<p>We've seen twice now that the scheduler doesn't go back to running Pods. Who does?</p>`,
        he: `<p>ל-node affinity יש שתי עוצמות, והשמות הארוכים אומרים בדיוק איך הן מתנהגות. הדוגמה הזאת משתמשת בשתיהן. ה-Pod חייב לקבל node עם דגם GPU מסוים, והיה שמח שהוא יהיה ב-zone מסוים:</p>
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
        - { key: topology.kubernetes.io/zone, operator: In, values: [westeurope-1] }</pre>
<p>הבלוק של <strong>required…</strong> הוא filter: אם אין node שמתאים, ה-Pod נשאר ב-Pending. הביטויים בתוך <code>matchExpressions</code> אחד מחוברים ב-AND, כלומר ה-node חייב להיות ב-pool <em>וגם</em> להיות עם L4. אם תוסיף term שני תחת <code>nodeSelectorTerms</code>, ה-terms מחוברים ביניהם ב-OR.</p>
<p>הבלוק של <strong>preferred…</strong> הוא ציון, עם משקל של 1-100. ה-scheduler מנסה לכבד אותו, אבל ישבץ את ה-Pod במקום אחר בלי בעיה.</p>
<p>שני השמות נגמרים ב-<strong>IgnoredDuringExecution</strong>, ואלה האותיות הקטנות. החוק נבדק רק בזמן ה-scheduling. אם מישהו מוריד אחר כך את ה-label מה-node, ה-Pods שרצים נשארים. היום אין ב-Kubernetes מצב של "RequiredDuringExecution", ולכן כדי לאכוף חוק בדיעבד צריך taint של NoExecute או את ה-descheduler.</p>
<p>מתי חוק צריך להיות taint, ומתי affinity? שאל של מי הוא. <em>צוות הפלטפורמה</em> שם taints על <em>nodes</em> ("ה-pool הזה מיוחד"), ו<em>צוות האפליקציה</em> שם affinity על <em>Pods</em> ("אני צריך node מהסוג הזה"). pool ייעודי צריך את שני הצדדים.</p>
<p>אם כל מה שאתה רוצה הוא "לא לשים את כל ה-replicas באותו zone או node", השתמש ב-<code>topologySpreadConstraints</code> ולא ב-pod anti-affinity. anti-affinity עם <code>required</code> נשבר ברגע שיש יותר replicas מ-nodes, והוא יקר ל-scheduler ב-clusters גדולים. זה מוסבר בשיעור <a href="#/lesson/k8s-scheduling">Scheduling</a>.</p>
<p>ראינו כבר פעמיים שה-scheduler לא חוזר ל-Pods שרצים. אז מי כן?</p>`
      }
    },
    {
      h: { en: "The descheduler: moving Pods that are already running", he: "ה-descheduler: להזיז Pods שכבר רצים" },
      body: {
        en: `<p>The scheduler makes <strong>one decision per Pod, at birth</strong>, and never revisits it. Meanwhile the cluster changes: a node is added, a taint changes, a label is removed, a zone comes back. Slowly it drifts, until three Pods of one Deployment sit on one node, and a fresh empty node stands next to one that is 95% full.</p>
<p>The <a href="https://github.com/kubernetes-sigs/descheduler">descheduler</a>, a kubernetes-sigs project, finds such Pods and <em>evicts</em> them. It never chooses the new node itself. The normal scheduler places the replacements, and this time it sees the current state. Each kind of drift has its own plugin:</p>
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
<p>The first four repair correctness: a rule or a spread that no longer holds. The next two move Pods because of utilization, and we'll see in a moment why the difference matters. There are more: RemovePodsViolatingInterPodAntiAffinity, RemovePodsHavingTooManyRestarts and RemoveFailedPods.</p>
<p>You choose the plugins in a <code>DeschedulerPolicy</code> (<code>descheduler/v1alpha2</code>), with profiles of deschedule and balance plugins. You can run it as a <strong>Job</strong> (one-off), a <strong>CronJob</strong> (e.g. every 30 minutes) or a <strong>Deployment</strong> (continuous, with leader election). Its minor version tracks Kubernetes (v0.35 for 1.35).</p>
<p>A program that evicts Pods sounds dangerous, but the defaults are careful. It uses the Eviction API, so PDBs are respected. It skips system-critical Pods, DaemonSet Pods, static/mirror Pods and bare Pods with no controller, and also Pods with local storage unless you configure otherwise. Set <code>nodeFit: true</code> too, so it evicts only a Pod that can actually fit somewhere else.</p>
<p>The real danger is a conflict with your autoscaler. LowNodeUtilization spreads Pods out, while Karpenter consolidation and the Cluster Autoscaler pack them in. Run both and they fight: evict, reschedule, consolidate, repeat. With Karpenter, keep only the "correctness" plugins (taints, affinity, spread, duplicates). HighNodeUtilization is meant to work together with the cluster autoscaler and the scheduler's <code>MostAllocated</code> scoring.</p>
<p>Those are all the parts. Let's build the cluster from the beginning again, this time correctly.</p>`,
        he: `<p>ה-scheduler מקבל <strong>החלטה אחת לכל Pod, ברגע הלידה</strong>, ולא חוזר אליה. בינתיים ה-cluster משתנה: מוסיפים node, משנים taint, מורידים label, zone חוזר לחיים. לאט לאט הוא נסחף, עד ששלושה Pods של אותו Deployment יושבים על node אחד, ו-node חדש וריק עומד ליד אחד שמלא ב-95%.</p>
<p>ה-<a href="https://github.com/kubernetes-sigs/descheduler">descheduler</a>, פרויקט של kubernetes-sigs, מוצא Pods כאלה ועושה להם <em>eviction</em>. הוא אף פעם לא בוחר את ה-node החדש בעצמו. ה-scheduler הרגיל משבץ את התחליפים, והפעם הוא רואה את המצב הנוכחי. לכל סוג של סחיפה יש plugin משלו:</p>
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
<p>ארבעת הראשונים מתקנים נכונות: חוק או פיזור שכבר לא מתקיימים. השניים שאחריהם מזיזים Pods לפי ניצולת, ועוד רגע נראה למה ההבדל חשוב. יש עוד כמה: RemovePodsViolatingInterPodAntiAffinity, RemovePodsHavingTooManyRestarts וגם RemoveFailedPods.</p>
<p>את ה-plugins בוחרים ב-<code>DeschedulerPolicy</code> (בגרסה <code>descheduler/v1alpha2</code>), עם profiles של plugins מסוג deschedule ו-balance. אפשר להריץ אותו כ-<strong>Job</strong> (פעם אחת), כ-<strong>CronJob</strong> (למשל כל 30 דקות) או כ-<strong>Deployment</strong> (רציף, עם leader election). הגרסה שלו הולכת יחד עם Kubernetes (v0.35 ל-1.35).</p>
<p>תוכנה שמפנה Pods נשמעת מסוכנת, אבל ברירות המחדל זהירות. היא עובדת דרך ה-Eviction API, ולכן PDBs נאכפים. היא מדלגת על Pods קריטיים של המערכת, על Pods של DaemonSet, על static/mirror Pods ועל Pods בלי controller, וגם על Pods עם local storage, אלא אם הגדרת אחרת. הגדר גם <code>nodeFit: true</code>, כדי שהיא תפנה רק Pod שבאמת יש לו מקום אחר.</p>
<p>הסכנה האמיתית היא התנגשות עם ה-autoscaler שלך. LowNodeUtilization מפזר Pods, ו-consolidation של Karpenter או ה-Cluster Autoscaler דוחסים אותם. אם תריץ את שניהם הם יילחמו: eviction, scheduling מחדש, consolidation, וחוזר חלילה. עם Karpenter השאר רק את ה-plugins של "נכונות" (taints, affinity, spread, duplicates). HighNodeUtilization נועד לעבוד יחד עם ה-cluster autoscaler ועם ה-scoring בשם <code>MostAllocated</code> של ה-scheduler.</p>
<p>אלה כל החלקים. בוא נבנה את ה-cluster שוב מההתחלה, והפעם נכון.</p>`
      }
    },
    {
      h: { en: "Production example: system, general, GPU and spot pools", he: "דוגמה מפרודקשן: pools של system, general, GPU ו-spot" },
      body: {
        en: `<p>This is an AKS cluster with four pools. For each one, compare the label (how Pods find it) with the taint (how it keeps others out). Names are shortened here:</p>
<table>
<tr><th>Pool</th><th>Label</th><th>Taint</th></tr>
<tr><td>system (3× D4s)</td><td>mode=system</td><td>CriticalAddonsOnly=true:NoSchedule</td></tr>
<tr><td>general</td><td>pool=general</td><td>none</td></tr>
<tr><td>gpu (L4)</td><td>pool=gpu</td><td>sku=gpu:NoSchedule</td></tr>
<tr><td>spot</td><td>scalesetpriority=spot</td><td>scalesetpriority=spot:NoSchedule</td></tr>
</table>
<p>A web API needs nothing special. It has no tolerations, so the only pool that will accept it is general, and that's what we want.</p>
<p>A batch worker that survives interruptions should prefer spot, because it's cheaper, and fall back to general when there is no spot capacity:</p>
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
<p>Each part does one job. The toleration lets the worker onto spot. The preferred affinity makes it <em>choose</em> spot. The low priority means that during a spike the API's Pods, which have a higher priority, can preempt it on general.</p>
<p>The inference server is stricter. It <em>must</em> run on a GPU, and it should fail over fast when its node dies:</p>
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
<p>The <code>nodeSelector</code> and the GPU limit are what was missing on that Monday: together they make the pool a requirement and reserve a GPU. The first toleration opens the door, and nobody else has it, so the GPU pool stays clean. The other two replace the default 300 seconds with 30.</p>
<p>The design is right, and still one day a Pod will be Pending. The last skill is to read what the scheduler tells you.</p>`,
        he: `<p>זה cluster של AKS עם ארבעה pools. בכל אחד השווה בין ה-label (איך Pods מוצאים אותו) לבין ה-taint (איך הוא משאיר אחרים בחוץ). השמות כאן מקוצרים:</p>
<table>
<tr><th>Pool</th><th>Label</th><th>Taint</th></tr>
<tr><td>system (3× D4s)</td><td>mode=system</td><td>CriticalAddonsOnly=true:NoSchedule</td></tr>
<tr><td>general</td><td>pool=general</td><td>אין</td></tr>
<tr><td>gpu (L4)</td><td>pool=gpu</td><td>sku=gpu:NoSchedule</td></tr>
<tr><td>spot</td><td>scalesetpriority=spot</td><td>scalesetpriority=spot:NoSchedule</td></tr>
</table>
<p>API של web לא צריך שום דבר מיוחד. אין לו tolerations, ולכן ה-pool היחיד שיקבל אותו הוא general, וזה מה שאנחנו רוצים.</p>
<p>batch worker ששורד הפרעות צריך להעדיף spot, כי הוא זול יותר, וליפול חזרה ל-general כשאין קיבולת של spot:</p>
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
<p>כל חלק עושה עבודה אחת. ה-toleration מכניס את ה-worker ל-spot. ה-preferred affinity גורם לו <em>לבחור</em> ב-spot. ה-priority הנמוך אומר שבזמן עומס ה-Pods של ה-API, שה-priority שלהם גבוה יותר, יכולים לעשות לו preemption ב-general.</p>
<p>שרת ה-inference מחמיר יותר. הוא <em>חייב</em> לרוץ על GPU, וצריך לעשות failover מהר כשה-node שלו מת:</p>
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
<p>ה-<code>nodeSelector</code> וה-limit של ה-GPU הם מה שהיה חסר באותו יום ראשון: ביחד הם הופכים את ה-pool לדרישה ושומרים GPU אחד לשרת. ה-toleration הראשון פותח את הדלת, ולאף אחד אחר אין אותו, ולכן ה-pool של ה-GPU נשאר נקי. שני האחרים מחליפים את ברירת המחדל של 300 שניות ב-30.</p>
<p>התכנון נכון, ובכל זאת יום אחד Pod יהיה ב-Pending. המיומנות האחרונה היא לקרוא מה ה-scheduler אומר לך.</p>`
      }
    },
    {
      h: { en: "Debugging: reading the FailedScheduling message", he: "דיבאג: לקרוא את הודעת ה-FailedScheduling" },
      body: {
        en: `<p>You run <code>kubectl describe pod</code>, and at the bottom there is a long event. It looks like noise, but every node is in there. Try to work out what's wrong before you read on:</p>
<pre>Warning  FailedScheduling  default-scheduler
0/12 nodes are available: 3 node(s) had untolerated taint
{CriticalAddonsOnly: true}, 4 node(s) had untolerated taint {sku: gpu},
5 Insufficient memory. preemption: 0/12 nodes are available:
7 Preemption is not helpful for scheduling, 5 No preemption victims found
for incoming pod.</pre>
<p>Start with <strong>0/12</strong>: every node failed some filter. The counts that follow add up to the total, one reason per node. The <strong>untolerated taint {key: value}</strong> parts name the exact taint. 3 nodes are the system pool and 4 are the GPU pool, and that's expected, unless this Pod was meant for GPU. In that case its toleration, or the value in it, is wrong.</p>
<p><strong>Insufficient memory</strong> on the remaining 5 means that general is full. That's the real problem here.</p>
<p>The <strong>preemption</strong> part explains why the scheduler couldn't help itself. It was "not helpful" on the 7 tainted nodes, because evicting Pods doesn't remove a taint. On the 5 others there were "no victims", because nothing there has a lower priority. So the fix is more nodes, smaller requests, or a priority class.</p>
<p>These commands answer the next questions: which taints a node has, what a Pod tolerates, what runs on the node, and who was preempted or evicted by a taint:</p>
<pre>kubectl describe node aks-gpu-123 | grep -A3 Taints
kubectl get nodes -o custom-columns=NAME:.metadata.name,TAINTS:.spec.taints[*].key
kubectl get pod web-7f9c -o jsonpath='{.spec.tolerations}' | jq
kubectl get pods -A -o wide --field-selector spec.nodeName=aks-gpu-123
kubectl get events -A --field-selector reason=Preempted --sort-by=.lastTimestamp
kubectl get events -A --field-selector reason=TaintManagerEviction</pre>
<p>The last two are the ones to run for the Pod that vanished from our cluster.</p>
<blockquote>💡 Real world: a Pod that "disappeared" with no OOM and no crash was usually preempted (event <code>Preempted</code>), evicted by a NoExecute taint (<code>TaintManagerEviction</code>), evicted by kubelet pressure (<code>Evicted</code>), or moved by the descheduler (its own logs). Check events first.</blockquote>
<p>What to remember: a taint repels, a toleration permits, affinity attracts, priority decides who leaves, and only the descheduler or an eviction changes a decision that was already made. When something looks random, one of these five did it, and there is usually an event with its name. From here, continue to <a href="#/lesson/k8s-node-autoprovisioning">node autoprovisioning</a>, where the taints decide which nodes are bought at all, or to <a href="#/lesson/k8s-resources">requests and limits</a>, which decide what "full" means.</p>`,
        he: `<p>אתה מריץ <code>kubectl describe pod</code>, ובתחתית יש event ארוך. הוא נראה כמו רעש, אבל כל node נמצא שם. נסה להבין מה הבעיה לפני שאתה ממשיך לקרוא:</p>
<pre>Warning  FailedScheduling  default-scheduler
0/12 nodes are available: 3 node(s) had untolerated taint
{CriticalAddonsOnly: true}, 4 node(s) had untolerated taint {sku: gpu},
5 Insufficient memory. preemption: 0/12 nodes are available:
7 Preemption is not helpful for scheduling, 5 No preemption victims found
for incoming pod.</pre>
<p>מתחילים מ-<strong>0/12</strong>: כל node נפל באיזשהו filter. המספרים שאחריו מסתכמים לסך הכול, סיבה אחת לכל node. החלקים של <strong>untolerated taint {key: value}</strong> נוקבים ב-taint המדויק. 3 nodes הם ה-system pool ו-4 הם ה-GPU pool, וזה צפוי, אלא אם ה-Pod הזה אמור לרוץ על GPU. במקרה כזה ה-toleration שלו, או ה-value שבתוכו, לא נכון.</p>
<p><strong>Insufficient memory</strong> על 5 הנותרים אומר שה-general מלא. זו הבעיה האמיתית כאן.</p>
<p>החלק של <strong>preemption</strong> מסביר למה ה-scheduler לא הצליח לעזור לעצמו. על 7 ה-nodes עם ה-taint זה היה "not helpful", כי פינוי Pods לא מוריד taint. על 5 האחרים היו "no victims", כי אין שם אף אחד עם priority נמוך יותר. לכן התיקון הוא עוד nodes, requests קטנים יותר, או priority class.</p>
<p>הפקודות האלה עונות על השאלות הבאות: אילו taints יש ל-node, מה ה-Pod סובל, מה רץ על ה-node, ומי עבר preemption או פונה בגלל taint:</p>
<pre>kubectl describe node aks-gpu-123 | grep -A3 Taints
kubectl get nodes -o custom-columns=NAME:.metadata.name,TAINTS:.spec.taints[*].key
kubectl get pod web-7f9c -o jsonpath='{.spec.tolerations}' | jq
kubectl get pods -A -o wide --field-selector spec.nodeName=aks-gpu-123
kubectl get events -A --field-selector reason=Preempted --sort-by=.lastTimestamp
kubectl get events -A --field-selector reason=TaintManagerEviction</pre>
<p>את שתי האחרונות מריצים בשביל ה-Pod שנעלם מה-cluster שלנו.</p>
<blockquote>💡 מהשטח: Pod ש"נעלם" בלי OOM ובלי crash בדרך כלל עבר preemption (event בשם <code>Preempted</code>), פונה בגלל taint של NoExecute (<code>TaintManagerEviction</code>), פונה בגלל לחץ על ה-kubelet (<code>Evicted</code>), או שה-descheduler הזיז אותו (בלוגים שלו). תתחיל מה-events.</blockquote>
<p>מה לזכור: taint דוחה, toleration מרשה, affinity מושך, priority קובע מי יוצא, ורק ה-descheduler או eviction משנים החלטה שכבר התקבלה. כשמשהו נראה אקראי, אחד מהחמישה האלה עשה אותו, ובדרך כלל יש event עם השם שלו. מכאן המשך אל <a href="#/lesson/k8s-node-autoprovisioning">node autoprovisioning</a>, שם ה-taints קובעים אילו nodes בכלל ייקנו, או אל השיעור על <a href="#/lesson/k8s-resources">requests ו-limits</a>, שקובעים מה זה "מלא".</p>`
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
