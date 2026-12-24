// Kubernetes track
window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };
var INFRA = window.INFRA; // explicit binding (also works in the validator's sandbox)

// ---------------------------------------------------------------------------
// 1. Architecture
// ---------------------------------------------------------------------------
INFRA.lessons.push({
  id: "k8s-architecture",
  track: "kubernetes",
  order: 1,
  icon: "🏗️",
  level: 1,
  minutes: 13,
  title: { en: "Kubernetes Architecture: Control Plane & Nodes", he: "ארכיטקטורת Kubernetes: Control Plane ו-Nodes" },
  tldr: {
    en: "You declare the desired state in YAML; a set of control loops watches the cluster forever and nudges reality toward it.",
    he: "אתה מצהיר על ה-desired state ב-YAML, ואוסף של control loops מסתכל על ה-cluster כל הזמן ודוחף את המציאות לכיוון הזה."
  },
  intro: {
    en: `<p>You're new to Kubernetes, and you want to restart an application. So you do the obvious thing: you find its Pod and delete it. You list the Pods again to make sure it's gone, and there it is, running, with a slightly different name. You didn't start anything. Who did?</p>
<p>The answer to that small mystery is the whole design of Kubernetes. In this lesson we'll start with the one idea behind it, meet the components that carry it out, and then follow a single <code>kubectl apply</code> from your keyboard to a running container. By the end you'll be able to say which component did what, and where to look when one of them doesn't.</p>`,
    he: `<p>אתה חדש ב-Kubernetes, ואתה רוצה לעשות restart לאפליקציה. אז אתה עושה את הדבר המתבקש: מוצא את ה-Pod שלה ומוחק אותו. אתה מציג שוב את רשימת ה-Pods כדי לוודא שהוא נעלם, והנה הוא שם, רץ, עם שם קצת אחר. לא הפעלת כלום. אז מי כן?</p>
<p>התשובה לתעלומה הקטנה הזאת היא כל התכנון של Kubernetes. בשיעור הזה נתחיל מהרעיון האחד שעומד מאחוריו, נכיר את הרכיבים שמוציאים אותו לפועל, ואז נלווה פקודת <code>kubectl apply</code> אחת מהמקלדת שלך ועד קונטיינר שרץ. בסוף תדע לומר איזה רכיב עשה מה, ואיפה להסתכל כשאחד מהם לא עושה את שלו.</p>`
  },
  analogy: {
    en: "Think of a shipping port. The harbor master's office (control plane) holds the official manifest (etcd), a dispatcher decides which dock gets which container (scheduler), and supervisors keep walking around checking that the count matches the manifest (controllers). Each dock has a foreman (kubelet) who actually unloads containers using a crane (container runtime). Nobody shouts orders at cranes directly — you file paperwork with the office and the system makes it so.",
    he: "תחשוב על נמל. משרד מנהל הנמל (control plane) מחזיק את המניפסט הרשמי (etcd), סדרן מחליט איזה רציף מקבל איזה קונטיינר (scheduler), ומפקחים מסתובבים כל הזמן ובודקים שהספירה תואמת למניפסט (controllers). בכל רציף יש מנהל עבודה (kubelet) שבאמת מפעיל את המנוף (container runtime). אף אחד לא צועק פקודות למנופים ישירות – מגישים טופס למשרד, והמערכת דואגת שזה יקרה."
  },
  sections: [
    {
      h: { en: "Who brought the Pod back?", he: "מי החזיר את ה-Pod?" },
      body: {
        en: `<p>Most tools you know work by commands: start this, stop that. Kubernetes works differently, and the word for it is <strong>declarative</strong>. You don't say "start 3 containers". You say "there <em>should be</em> 3 replicas of this app", and Kubernetes writes that sentence down.</p>
<p>From then on, programs called <strong>controllers</strong> keep comparing what you wrote with what really exists. Each of them runs a loop that looks roughly like this:</p>
<pre>loop forever:
  desired = read spec from API server
  actual  = observe the world
  if actual != desired: take one step to fix it</pre>
<p>This is the <strong>reconciliation loop</strong>, and it is the single most important concept in Kubernetes.</p>
<p>Now the mystery is easy. The record said 3 replicas. You ran <code>kubectl delete pod</code>, so there were 2. A controller noticed the gap and created a new Pod. If a node dies, the same thing happens for the same reason. People call it "self-healing", but there's no magic here. It behaves like a thermostat: you set a temperature, and it keeps working until the room gets there.</p>
<p>You can see both sides of the comparison in every object. The <code>spec</code> holds what you want, and the <code>status</code> holds what there is. The whole system exists to bring the two together.</p>
<blockquote>💡 Real world: you may hear that controllers are "level-triggered, not edge-triggered". It means they don't depend on catching every event. If one is missed, the next loop compares the full state and fixes the gap anyway. That's why Kubernetes survives restarts of its own components.</blockquote>
<p>So where is that record kept, and who runs these loops?</p>`,
        he: `<p>רוב הכלים שאתה מכיר עובדים לפי פקודות: תפעיל את זה, תעצור את ההוא. Kubernetes עובד אחרת, והמילה לזה היא <strong>דקלרטיבי</strong>. אתה לא אומר "תרים 3 קונטיינרים". אתה אומר "<em>צריכים להיות</em> 3 replicas של האפליקציה הזאת", ו-Kubernetes רושם את המשפט הזה אצלו.</p>
<p>מאותו רגע, תוכנות שנקראות <strong>controllers</strong> משוות שוב ושוב בין מה שכתבת לבין מה שקיים באמת. כל אחת מהן מריצה לולאה שנראית בערך כך:</p>
<pre>loop forever:
  desired = read spec from API server
  actual  = observe the world
  if actual != desired: take one step to fix it</pre>
<p>זה ה-<strong>reconciliation loop</strong>, והוא הרעיון הכי חשוב ב-Kubernetes.</p>
<p>עכשיו התעלומה פשוטה. ברישום היו 3 replicas. הרצת <code>kubectl delete pod</code>, אז נשארו 2. ה-controller שם לב לפער ויצר Pod חדש. אם node מת, קורה בדיוק אותו דבר ומאותה סיבה. קוראים לזה "self-healing", אבל אין כאן קסם. זה תרמוסטט: אתה קובע טמפרטורה, והוא ממשיך לעבוד עד שהחדר מגיע אליה.</p>
<p>את שני צדי ההשוואה אפשר לראות בכל אובייקט. ב-<code>spec</code> כתוב מה אתה רוצה, וב-<code>status</code> כתוב מה יש. כל המערכת קיימת כדי ששניהם יתכנסו.</p>
<blockquote>💡 מהשטח: אולי תשמע שה-controllers הם "level-triggered ולא edge-triggered". הכוונה היא שהם לא תלויים בזה שיתפסו כל event. גם אם פספסו אחד, הלולאה הבאה משווה את כל ה-state ומתקנת את הפער. בגלל זה Kubernetes שורד restart של הרכיבים של עצמו.</blockquote>
<p>אז איפה שמור הרישום הזה, ומי מריץ את הלולאות?</p>`
      }
    },
    {
      h: { en: "The control plane: where the record lives", he: "ה-control plane: איפה הרישום שמור" },
      body: {
        en: `<p>The components that remember and decide are called together the <strong>control plane</strong>. There are five of them.</p>
<p><strong>kube-apiserver</strong> is the front door. Every kubectl command, every controller and every node agent talks to it through the same REST API. It checks who you are (authentication), whether you're allowed to do this (authorization, with RBAC), and whether the object itself is acceptable (admission, which can validate or modify it). Only then does it save.</p>
<p>It saves into <strong>etcd</strong>, a distributed key-value store that holds the entire state of the cluster. The API server is the <em>only</em> component that talks to it. etcd keeps its copies in agreement with a protocol called Raft, which needs a majority (a quorum), so you run an odd number of members: 3 or 5. If you lose etcd and have no backup, you have lost the cluster.</p>
<p><strong>kube-scheduler</strong> looks for Pods that have no <code>nodeName</code>, picks the best node for each one and writes that choice down. It does <em>not</em> start anything itself.</p>
<p><strong>kube-controller-manager</strong> is where the loops from the previous section live. It's one binary with dozens of controllers inside: Deployment, ReplicaSet, Node, Job, EndpointSlice, ServiceAccount and more.</p>
<p><strong>cloud-controller-manager</strong> does the parts that need your cloud provider. It talks to AWS, GCP or Azure to create load balancers, attach disks and label nodes with their zone.</p>
<blockquote>💡 Real world: on EKS, GKE and AKS the control plane is managed for you and hidden. You pay for it (about $0.10 an hour on EKS), you never SSH into it, and the only machines you see are the worker nodes.</blockquote>
<p>All of this is only bookkeeping, though. So far, not one container has started.</p>`,
        he: `<p>הרכיבים שזוכרים ומחליטים נקראים ביחד <strong>control plane</strong>. יש חמישה כאלה.</p>
<p><strong>kube-apiserver</strong> הוא דלת הכניסה. כל פקודת kubectl, כל controller וכל agent על node מדברים איתו דרך אותו REST API. הוא בודק מי אתה (authentication), האם מותר לך (authorization, בעזרת RBAC), והאם האובייקט עצמו תקין (admission, שיכול לעשות ולידציה או לשנות אותו). רק אחרי כל זה הוא שומר.</p>
<p>הוא שומר ב-<strong>etcd</strong>, שהוא key-value store מבוזר שמחזיק את כל ה-state של ה-cluster. ה-API server הוא הרכיב <em>היחיד</em> שמדבר איתו. העותקים של etcd מסכימים ביניהם בעזרת פרוטוקול בשם Raft, שדורש רוב (quorum), ולכן מריצים מספר אי-זוגי של members, כלומר 3 או 5. אם איבדת את etcd ואין לך גיבוי, איבדת את ה-cluster.</p>
<p><strong>kube-scheduler</strong> מחפש Pods שאין להם <code>nodeName</code>, בוחר לכל אחד את ה-node הכי מתאים ורושם את הבחירה. הוא <em>לא</em> מפעיל כלום בעצמו.</p>
<p><strong>kube-controller-manager</strong> הוא הבית של הלולאות מהסעיף הקודם. זה בינארי אחד שבתוכו עשרות controllers: Deployment, ReplicaSet, Node, Job, EndpointSlice, ServiceAccount ועוד.</p>
<p><strong>cloud-controller-manager</strong> מטפל בחלקים שצריכים את ספק הענן. הוא מדבר עם AWS, GCP או Azure כדי ליצור load balancers, לחבר דיסקים ולתייג כל node לפי ה-zone שלו.</p>
<blockquote>💡 מהשטח: ב-EKS, ב-GKE וב-AKS ה-control plane מנוהל בשבילך ומוסתר ממך. אתה משלם עליו (בערך $0.10 לשעה ב-EKS), אף פעם לא עושה לו SSH, והמכונות היחידות שאתה רואה הן ה-worker nodes.</blockquote>
<p>אבל כל זה הוא רק ניהול רישום. עד עכשיו לא עלה אפילו קונטיינר אחד.</p>`
      }
    },
    {
      h: { en: "Worker nodes: where containers really run", he: "Worker nodes: איפה הקונטיינרים רצים באמת" },
      body: {
        en: `<p>Your containers run on ordinary machines called worker nodes. For a node to take part in the cluster, it needs four things.</p>
<p>The first is the <strong>kubelet</strong>, an agent that runs on every node. It watches the API server for Pods that were assigned to <em>its</em> node. When it finds one, it mounts the volumes, asks for the containers to be started, runs the health checks (probes) and reports the status back. If the kubelet stops reporting, the node is marked <code>NotReady</code> after about 50 seconds (40 in versions before 1.32).</p>
<p>The kubelet doesn't start containers by itself. It asks a <strong>container runtime</strong>, usually containerd or CRI-O, through a standard interface called CRI (Container Runtime Interface). You may have heard that Kubernetes "dropped Docker". What was removed, in v1.24, is dockershim, the piece that allowed Docker Engine to be used directly as the runtime. Images you build with Docker still run fine, because they are ordinary OCI images.</p>
<p>The other two are about the network. <strong>kube-proxy</strong> programs iptables or nftables rules on the node, so that the virtual IP of a Service leads to the IPs of real Pods. The <strong>CNI plugin</strong> (Calico, Cilium, AWS VPC CNI) gives each Pod an IP of its own and connects it to the network. Some CNIs, such as Cilium with eBPF, replace kube-proxy entirely.</p>
<p>Notice who doesn't appear in this list: other nodes. Nodes never coordinate by talking to each other's kubelets. Everything goes <em>through</em> the API server, like a wheel with one hub and many spokes. Let's see what that looks like when you actually ask for something.</p>`,
        he: `<p>הקונטיינרים שלך רצים על מכונות רגילות שנקראות worker nodes. כדי ש-node ישתתף ב-cluster, צריכים להיות עליו ארבעה דברים.</p>
<p>הראשון הוא ה-<strong>kubelet</strong>, שהוא agent שרץ על כל node. הוא עוקב אחרי ה-API server ומחפש Pods ששובצו ל-node <em>שלו</em>. כשהוא מוצא אחד, הוא עושה mount ל-volumes, מבקש להרים את הקונטיינרים, מריץ את בדיקות הבריאות (probes) ומדווח חזרה על ה-status. אם ה-kubelet מפסיק לדווח, ה-node מסומן <code>NotReady</code> אחרי כ-50 שניות (40 בגרסאות שלפני 1.32).</p>
<p>ה-kubelet לא מרים קונטיינרים בעצמו. הוא מבקש את זה מ-<strong>container runtime</strong>, בדרך כלל containerd או CRI-O, דרך ממשק סטנדרטי בשם CRI (Container Runtime Interface). אולי שמעת ש-Kubernetes "הפסיק לתמוך ב-Docker". מה שהוסר, ב-v1.24, הוא dockershim, החלק שאפשר להשתמש ב-Docker Engine ישירות בתור runtime. ה-images שאתה בונה עם Docker ממשיכים לעבוד מצוין, כי הם בסך הכול OCI images.</p>
<p>שני האחרים קשורים לרשת. <strong>kube-proxy</strong> כותב על ה-node חוקי iptables או nftables, כדי שה-IP הווירטואלי של Service יוביל ל-IPs של Pods אמיתיים. ה-<strong>CNI plugin</strong> (Calico, Cilium, AWS VPC CNI) נותן לכל Pod כתובת IP משלו ומחבר אותו לרשת. יש CNIs, כמו Cilium עם eBPF, שמחליפים את kube-proxy לגמרי.</p>
<p>שים לב מי לא מופיע ברשימה: nodes אחרים. ה-nodes אף פעם לא מתאמים ביניהם בשיחה ישירה בין kubelets. הכול עובר <em>דרך</em> ה-API server, כמו גלגל עם ציר אחד והרבה חישורים (hub-and-spoke). בוא נראה איך זה נראה כשמבקשים משהו באמת.</p>`
      }
    },
    {
      h: { en: "Follow one kubectl apply to the end", he: "ללוות kubectl apply אחד עד הסוף" },
      body: {
        en: `<p>Say you have a file that asks for a Deployment with 3 replicas, and you apply it. Here is the full chain:</p>
<ol>
<li>You run <code>kubectl apply -f deploy.yaml</code>, and kubectl sends an HTTP PATCH or POST to the API server.</li>
<li>The API server authenticates you, checks RBAC, runs the admission webhooks and writes the Deployment to etcd.</li>
<li>The Deployment controller sees a new Deployment and creates a ReplicaSet, the object that keeps a fixed number of Pods alive.</li>
<li>The ReplicaSet controller sees that it wants 3 Pods and has 0, so it creates 3 Pod objects. They have no node yet.</li>
<li>The scheduler sees 3 Pods without a node, picks a node for each and writes <code>spec.nodeName</code>.</li>
<li>The kubelet on each chosen node sees "this Pod is mine". It pulls the image through containerd, starts the containers and runs the probes.</li>
<li>The kubelet updates the Pod's status to <code>Running</code>, and the EndpointSlice controller adds the Pod's IP behind its Service.</li>
</ol>
<p>Look at the verbs: "sees", "sees", "sees". No component calls another one. Each of them does a <strong>watch</strong> on the API server and reacts to what changed. That's why any piece can crash, restart and carry on from the current state.</p>
<p>It also explains the Pod you deleted at the beginning. You entered the chain at step 4: the ReplicaSet controller saw 2 Pods instead of 3, and from there everything ran as usual. The new Pod got a new name because it really is a new Pod.</p>
<blockquote>⚠️ Production tip: watch the chain live. Run <code>kubectl get events -w</code> in one terminal and apply something in another. It's probably the best five minutes you can spend on learning Kubernetes.</blockquote>
<blockquote>💡 What to remember: you write down what should exist, and controllers keep closing the gap. Everybody talks to the API server, and only the API server talks to etcd. The scheduler chooses a node, and the kubelet does the work.</blockquote>
<p>Next, take a closer look at the thing we kept creating here: <a href="#/lesson/k8s-pods">the Pod</a>. After that, <a href="#/lesson/k8s-deployments">Deployments</a> show how the same loop releases a new version without downtime.</p>`,
        he: `<p>נניח שיש לך קובץ שמבקש Deployment עם 3 replicas, ואתה עושה לו apply. זאת השרשרת המלאה:</p>
<ol>
<li>אתה מריץ <code>kubectl apply -f deploy.yaml</code>, ו-kubectl שולח בקשת HTTP מסוג PATCH או POST ל-API server.</li>
<li>ה-API server מאמת אותך, בודק RBAC, מריץ את ה-admission webhooks וכותב את ה-Deployment ל-etcd.</li>
<li>ה-Deployment controller רואה Deployment חדש ויוצר ReplicaSet, האובייקט ששומר על מספר קבוע של Pods חיים.</li>
<li>ה-ReplicaSet controller רואה שצריך 3 Pods ויש 0, אז הוא יוצר 3 אובייקטי Pod. עדיין אין להם node.</li>
<li>ה-scheduler רואה 3 Pods בלי node, בוחר node לכל אחד וכותב <code>spec.nodeName</code>.</li>
<li>ה-kubelet בכל node שנבחר רואה "ה-Pod הזה שלי". הוא מושך את ה-image דרך containerd, מרים את הקונטיינרים ומריץ את ה-probes.</li>
<li>ה-kubelet מעדכן את ה-status של ה-Pod ל-<code>Running</code>, וה-EndpointSlice controller מוסיף את ה-IP של ה-Pod מאחורי ה-Service.</li>
</ol>
<p>שים לב לפועל שחוזר: "רואה", "רואה", "רואה". אף רכיב לא קורא לרכיב אחר. כל אחד עושה <strong>watch</strong> על ה-API server ומגיב למה שהשתנה. בגלל זה כל חלק יכול לקרוס, לעלות מחדש ולהמשיך מהמצב הנוכחי.</p>
<p>זה גם מסביר את ה-Pod שמחקת בהתחלה. נכנסת לשרשרת בשלב 4: ה-ReplicaSet controller ראה 2 Pods במקום 3, ומשם הכול רץ כרגיל. השם החדש הוא לא מקרה, כי זה באמת Pod חדש.</p>
<blockquote>⚠️ טיפ לפרודקשן: צפה בשרשרת בזמן אמת. הרץ <code>kubectl get events -w</code> בטרמינל אחד, ועשה apply למשהו בטרמינל שני. אלה כנראה 5 הדקות הכי משתלמות שתשקיע בלימוד Kubernetes.</blockquote>
<blockquote>💡 מה לזכור: אתה רושם מה צריך להיות, וה-controllers סוגרים את הפער שוב ושוב. כולם מדברים עם ה-API server, ורק הוא מדבר עם etcd. ה-scheduler בוחר node, וה-kubelet עושה את העבודה.</blockquote>
<p>עכשיו כדאי להתקרב לדבר שיצרנו כאן כל הזמן: <a href="#/lesson/k8s-pods">ה-Pod</a>. אחריו, השיעור על <a href="#/lesson/k8s-deployments">Deployments</a> מראה איך אותה לולאה משחררת גרסה חדשה בלי downtime.</p>`
      }
    }
  ],
  diagram: `            +------------------ CONTROL PLANE ------------------+
 kubectl -> | kube-apiserver <-> etcd                            |
            |    ^      ^      ^                                 |
            | scheduler  controller-manager  cloud-controller    |
            +----|-------------------------------------------------+
                 | (watch / update via API only)
     +-----------+------------+------------------------+
     v                        v                        v
 [node-1]                 [node-2]                 [node-3]
 kubelet                  kubelet                  kubelet
 kube-proxy               kube-proxy               kube-proxy
 containerd -> pods       containerd -> pods       containerd -> pods`,
  handsOn: [
    { cmd: "kubectl get nodes -o wide", what: { en: "List nodes with their IPs, OS, kernel and container runtime version.", he: "רשימת nodes עם IP, מערכת הפעלה, kernel וגרסת ה-container runtime." } },
    { cmd: "kubectl get pods -n kube-system", what: { en: "See the system components (coredns, kube-proxy, CNI pods; on self-managed clusters also apiserver, etcd, scheduler).", he: "לראות את רכיבי המערכת (coredns, kube-proxy, CNI; ב-cluster שאתה מנהל לבד גם apiserver, etcd, scheduler)." } },
    { cmd: "kubectl get --raw='/readyz?verbose'", what: { en: "Ask the API server directly about its own health checks, including etcd.", he: "לשאול את ה-API server ישירות על ה-health checks שלו, כולל etcd." } },
    { cmd: "kubectl api-resources | head -30", what: { en: "Every object kind the API server knows about — the 'nouns' of Kubernetes.", he: "כל סוגי האובייקטים שה-API server מכיר – ה'שמות עצם' של Kubernetes." } },
    { cmd: "kubectl get events -A --sort-by=.lastTimestamp -w", what: { en: "Watch controllers and kubelets react live while you apply something.", he: "לצפות ב-controllers וב-kubelets מגיבים בזמן אמת בזמן שאתה עושה apply." } }
  ],
  mnemonic: {
    en: "\"A Smart Captain Every Kay\": API-server (the door), Scheduler (where), Controllers (keep it so), Etcd (the memory), Kubelet (the hands). And the golden rule: everyone talks to the API server, nobody talks to etcd except the API server.",
    he: "\"תעודה, שיבוץ, שליטה, זיכרון, ידיים\": API-server (הדלת), Scheduler (איפה), Controllers (שומרים שיישאר ככה), etcd (הזיכרון), kubelet (הידיים). וחוק הזהב: כולם מדברים עם ה-API server, ורק ה-API server מדבר עם etcd."
  },
  pitfalls: [
    { en: "Thinking the scheduler starts containers. It only writes a node name on the Pod; the kubelet on that node does the actual work.", he: "לחשוב שה-scheduler מריץ קונטיינרים. הוא רק כותב שם של node על ה-Pod; ה-kubelet באותו node עושה את העבודה בפועל." },
    { en: "Running a 2-member etcd 'for HA'. Raft needs a majority; with 2 members, losing one loses quorum — worse than 1. Use 3 or 5.", he: "להריץ etcd עם 2 members 'בשביל HA'. Raft צריך רוב; עם 2, נפילה של אחד מאבדת quorum – גרוע יותר מאחד. תשתמש ב-3 או 5." },
    { en: "Fixing things imperatively (kubectl edit / scale) and forgetting the source of truth in Git. The next deploy reconciles your hotfix right out of existence.", he: "לתקן דברים בצורה אימפרטיבית (kubectl edit / scale) ולשכוח את ה-source of truth ב-Git. ה-deploy הבא יעשה reconcile וימחק לך את ה-hotfix." },
    { en: "Not backing up etcd on self-managed clusters. It is the cluster; everything else can be rebuilt from it.", he: "לא לגבות את etcd ב-cluster שאתה מנהל לבד. הוא ה-cluster; כל השאר אפשר לבנות מחדש ממנו." }
  ],
  interview: [
    {
      q: { en: "Walk me through what happens when you run kubectl apply on a Deployment.", he: "תסביר מה קורה כשמריצים kubectl apply על Deployment." },
      a: { en: "API server authenticates, authorizes (RBAC), runs admission, stores in etcd. Deployment controller creates a ReplicaSet; ReplicaSet controller creates Pods; scheduler assigns nodes; kubelet on each node pulls the image and starts containers via CRI; status flows back up; EndpointSlices get updated. All coordination is via watches on the API server.", he: "ה-API server מאמת, בודק הרשאות (RBAC), מריץ admission ושומר ב-etcd. ה-Deployment controller יוצר ReplicaSet; ה-ReplicaSet controller יוצר Pods; ה-scheduler משבץ ל-nodes; ה-kubelet בכל node מושך image ומרים קונטיינרים דרך CRI; ה-status חוזר למעלה ו-EndpointSlices מתעדכנים. כל התיאום הוא דרך watch על ה-API server." }
    },
    {
      q: { en: "What happens to running Pods if the whole control plane goes down?", he: "מה קורה ל-Pods שרצים אם כל ה-control plane נופל?" },
      a: { en: "They keep running — kubelet and containers don't need the control plane to stay alive, and kube-proxy rules stay in place. But nothing new happens: no scheduling, no self-healing, no scaling, no deploys. If a Pod crashes, kubelet restarts it locally, but a dead node's Pods won't be rescheduled.", he: "הם ממשיכים לרוץ – kubelet והקונטיינרים לא צריכים את ה-control plane כדי לחיות, וחוקי kube-proxy נשארים. אבל שום דבר חדש לא קורה: אין scheduling, אין self-healing, אין scaling ואין deploys. אם Pod קורס, ה-kubelet מרים אותו מקומית, אבל Pods של node שמת לא ישובצו מחדש." }
    }
  ],
  quiz: [
    {
      q: { en: "Which component is the only one that reads and writes etcd directly?", he: "איזה רכיב הוא היחיד שקורא וכותב ל-etcd ישירות?" },
      options: [
        { en: "kube-scheduler", he: "kube-scheduler" },
        { en: "kube-apiserver", he: "kube-apiserver" },
        { en: "kube-controller-manager", he: "kube-controller-manager" },
        { en: "kubelet", he: "kubelet" }
      ],
      answer: 1,
      explain: { en: "Everything else goes through the API server, which handles auth, validation and storage. This keeps etcd consistent and secured.", he: "כל השאר עוברים דרך ה-API server, שמטפל ב-auth, ולידציה ושמירה. זה שומר על etcd עקבי ומאובטח." }
    },
    {
      q: { en: "You delete a Pod owned by a Deployment with 3 replicas. What happens?", he: "מחקת Pod ששייך ל-Deployment עם 3 replicas. מה קורה?" },
      options: [
        { en: "The Deployment scales down to 2 replicas permanently", he: "ה-Deployment יורד ל-2 replicas לתמיד" },
        { en: "The kubelet refuses to delete it", he: "ה-kubelet מסרב למחוק אותו" },
        { en: "The ReplicaSet controller notices 2 != 3 and creates a new Pod", he: "ה-ReplicaSet controller שם לב ש-2 != 3 ויוצר Pod חדש" },
        { en: "The scheduler restarts the same Pod on the same node with the same name", he: "ה-scheduler מרים את אותו Pod על אותו node עם אותו שם" }
      ],
      answer: 2,
      explain: { en: "Reconciliation: desired=3, actual=2, so a brand-new Pod (new name, new IP) is created. That's why deleting a Pod is a common way to 'restart' it.", he: "Reconciliation: desired=3, actual=2, אז נוצר Pod חדש לגמרי (שם חדש, IP חדש). בגלל זה מחיקת Pod היא דרך נפוצה 'לעשות לו restart'." }
    },
    {
      q: { en: "Why should etcd run with 3 members rather than 2?", he: "למה etcd צריך לרוץ עם 3 members ולא 2?" },
      options: [
        { en: "Raft needs a majority; 3 tolerates one failure, 2 tolerates none", he: "Raft צריך רוב; 3 שורד נפילה של אחד, 2 לא שורד אף נפילה" },
        { en: "etcd shards data across exactly 3 members", he: "etcd מחלק את המידע ל-3 shards בדיוק" },
        { en: "Kubernetes refuses to start with an even number", he: "Kubernetes מסרב לעלות עם מספר זוגי" },
        { en: "2 members doubles write latency", he: "2 members מכפילים את ה-latency של כתיבה" }
      ],
      answer: 0,
      explain: { en: "Quorum = floor(n/2)+1. For 2 that's 2, so losing one member halts writes. For 3 it's 2, so one can fail. 5 tolerates two failures.", he: "Quorum = floor(n/2)+1. עבור 2 זה 2, אז נפילה של אחד עוצרת כתיבות. עבור 3 זה 2, אז אחד יכול ליפול. 5 שורד שתי נפילות." }
    }
  ],
  related: ["k8s-pods", "k8s-deployments", "docker-why", "container-internals"]
});

// ---------------------------------------------------------------------------
// 2. Pods
// ---------------------------------------------------------------------------
INFRA.lessons.push({
  id: "k8s-pods",
  track: "kubernetes",
  order: 2,
  icon: "📦",
  level: 1,
  minutes: 12,
  title: { en: "Pods: The Smallest Deployable Unit", he: "Pods – היחידה הקטנה ביותר" },
  tldr: {
    en: "A Pod is one or more containers that share a network namespace (one IP, localhost) and volumes, scheduled together, and treated as disposable.",
    he: "Pod הוא קונטיינר אחד או יותר שחולקים network namespace (IP אחד, localhost) ו-volumes, משובצים יחד, ונחשבים חד-פעמיים."
  },
  intro: {
    en: `<p>You have a Docker Compose file with two containers, an API and a Postgres, and you're moving it to Kubernetes. You learn that the basic unit is called a Pod and that a Pod can hold several containers. So you put both of them in one Pod. It works on the first try.</p>
<p>A week later you want three copies of the API, and you discover that you just ordered three databases as well. The Pod wasn't the wrong tool. It just means something more specific than "a place for my containers". In this lesson we'll see what containers in a Pod really share, when it is right to put two of them together, and how a Pod lives and dies. By the end you'll know what belongs in the same Pod and what must never be stored in one.</p>`,
    he: `<p>יש לך קובץ Docker Compose עם שני קונטיינרים, API ו-Postgres, ואתה מעביר אותו ל-Kubernetes. אתה לומד שהיחידה הבסיסית נקראת Pod, וש-Pod יכול להכיל כמה קונטיינרים. אז אתה שם את שניהם ב-Pod אחד, וזה עובד בניסיון הראשון.</p>
<p>שבוע אחר כך אתה רוצה שלושה עותקים של ה-API, ומגלה שהזמנת גם שלושה מסדי נתונים. ה-Pod לא היה הכלי הלא נכון. פשוט יש לו משמעות מדויקת יותר מ"מקום לשים בו קונטיינרים". בשיעור הזה נראה מה קונטיינרים ב-Pod חולקים באמת, מתי נכון לשים שניים ביחד, ואיך Pod חי ומת. בסוף תדע מה שייך לאותו Pod, ומה אסור לשמור בתוכו.</p>`
  },
  analogy: {
    en: "A Pod is a shipping container on the dock, and the containers inside it are roommates in one apartment: same address (IP), same kitchen (localhost), shared storage closet (volumes). They move in together and get evicted together. And like a rented apartment, you never renovate it — when something's wrong, you move out and get a fresh one.",
    he: "Pod זה כמו דירה, והקונטיינרים בתוכו הם שותפים: אותה כתובת (IP), אותו מטבח (localhost), אותו מחסן משותף (volumes). הם נכנסים ביחד ומפונים ביחד. וכמו דירה שכורה – אף פעם לא משפצים אותה. אם משהו לא בסדר, עוזבים ולוקחים דירה חדשה."
  },
  sections: [
    {
      h: { en: "What containers in a Pod share", he: "מה קונטיינרים ב-Pod חולקים" },
      body: {
        en: `<p>Kubernetes never places a single container on a node. The smallest thing it places is a <strong>Pod</strong>, and a Pod is a group of containers that live in the same small world.</p>
<p>Before your containers start, a tiny container called <em>pause</em> is created, and its only job is to hold the network namespace, which is the Pod's private view of the network. Your containers then join it. As a result, all of them share <strong>one IP address</strong> and can reach each other through <code>localhost</code>. It also means that two of them can't listen on the same port.</p>
<p>This is a complete Pod with one container. Look for three things: the label, the port and the resources.</p>
<pre>apiVersion: v1
kind: Pod
metadata:
  name: web
  labels:
    app: web
spec:
  containers:
  - name: app
    image: nginx:1.27
    ports:
    - containerPort: 80
    resources:
      requests: { cpu: 100m, memory: 128Mi }
      limits:   { memory: 256Mi }</pre>
<p>The label <code>app: web</code> is how other objects will find this Pod later. The <code>containerPort</code> documents where nginx listens. The <code>requests</code> tell Kubernetes how much CPU and memory to reserve, and the <code>limits</code> say how much memory the container may use at most.</p>
<p>Now we can say what went wrong with the API and the Postgres. Everything in a Pod is copied together, moved together and removed together, but these two scale differently and fail differently. The rule of thumb is <strong>one main process per Pod</strong>.</p>
<p>You'll also almost never write a Pod like this one in production. You'll write a Deployment, and it will create the Pods for you. But if one process per Pod is the rule, why are several containers allowed at all?</p>`,
        he: `<p>Kubernetes אף פעם לא משבץ קונטיינר בודד על node. הדבר הקטן ביותר שהוא משבץ הוא <strong>Pod</strong>, ו-Pod הוא קבוצת קונטיינרים שחיים באותו עולם קטן.</p>
<p>לפני שהקונטיינרים שלך עולים, נוצר קונטיינר קטנטן בשם <em>pause</em>, והתפקיד היחיד שלו הוא להחזיק את ה-network namespace, כלומר את המבט הפרטי של ה-Pod על הרשת. אחר כך הקונטיינרים שלך מצטרפים אליו. לכן כולם חולקים <strong>כתובת IP אחת</strong> ויכולים לדבר ביניהם דרך <code>localhost</code>. ולכן גם אסור לשניים מהם להאזין על אותו port.</p>
<p>זה Pod שלם עם קונטיינר אחד. חפש בו שלושה דברים: ה-label, ה-port והמשאבים.</p>
<pre>apiVersion: v1
kind: Pod
metadata:
  name: web
  labels:
    app: web
spec:
  containers:
  - name: app
    image: nginx:1.27
    ports:
    - containerPort: 80
    resources:
      requests: { cpu: 100m, memory: 128Mi }
      limits:   { memory: 256Mi }</pre>
<p>ה-label בשם <code>app: web</code> הוא הדרך שבה אובייקטים אחרים ימצאו את ה-Pod הזה אחר כך. ה-<code>containerPort</code> מתעד איפה nginx מאזין. ה-<code>requests</code> אומרים ל-Kubernetes כמה CPU וזיכרון לשריין, וה-<code>limits</code> אומרים בכמה זיכרון הקונטיינר יכול להשתמש לכל היותר.</p>
<p>עכשיו אפשר להסביר מה השתבש עם ה-API וה-Postgres. כל מה שנמצא ב-Pod משוכפל ביחד, זז ביחד ונמחק ביחד, אבל השניים האלה עושים scale אחרת ונופלים אחרת. כלל האצבע הוא <strong>תהליך ראשי אחד ל-Pod</strong>.</p>
<p>חוץ מזה, כמעט אף פעם לא תכתוב בפרודקשן Pod כזה בעצמך. תכתוב Deployment, והוא ייצור את ה-Pods בשבילך. אבל אם הכלל הוא תהליך אחד ל-Pod, למה בכלל מותר לשים בו כמה קונטיינרים?</p>`
      }
    },
    {
      h: { en: "When a second container is justified", he: "מתי קונטיינר שני מוצדק" },
      body: {
        en: `<p>A second container belongs in the Pod when it is a helper whose life is <strong>tightly coupled</strong> to the main app. There are two kinds of helpers, and the difference is when they run.</p>
<p>A <strong>sidecar</strong> runs alongside the app for as long as the app runs. Typical examples are a log shipper such as Fluent Bit that reads files from a shared volume, a service-mesh proxy such as Envoy in Istio, or a small process that reloads configuration. Since v1.29 there are <em>native sidecars</em>: you write an init container with <code>restartPolicy: Always</code>, and Kubernetes starts it before the app and stops it after the app.</p>
<p>An <strong>init container</strong> runs <em>to completion</em> before the app starts. If there are several, they run one at a time, in order. This is the place for preparations: waiting for the database, running migrations, downloading a model file, fixing permissions on a volume.</p>
<p>Here is the most common one, an init container that waits until Postgres answers:</p>
<pre>spec:
  initContainers:
  - name: wait-for-db
    image: busybox:1.36
    command: ["sh","-c","until nc -z postgres 5432; do sleep 2; done"]
  containers:
  - name: api
    image: myorg/api:2.4.1</pre>
<p>The loop tries to open port 5432 every two seconds and ends only when it succeeds. Until then, the <code>api</code> container doesn't even start, so its code never has to deal with a missing database at boot.</p>
<p>If an init container keeps failing, the app never starts, and the Pod shows <code>Init:CrashLoopBackOff</code>.</p>
<blockquote>⚠️ Production tip: when you see that status, the app's own logs are empty because it never ran. Ask for the init container by name: <code>kubectl logs POD -c wait-for-db</code>. The <code>-c</code> flag is the one people forget.</blockquote>
<p>This is only one of the statuses a Pod can show. What do the others mean?</p>`,
        he: `<p>קונטיינר שני שייך ל-Pod כשהוא עוזר <strong>שקשור הדוק</strong> לחיים של האפליקציה הראשית. יש שני סוגים של עוזרים, וההבדל ביניהם הוא מתי הם רצים.</p>
<p><strong>Sidecar</strong> רץ לצד האפליקציה כל עוד היא רצה. דוגמאות נפוצות הן log shipper כמו Fluent Bit שקורא קבצים מ-volume משותף, proxy של service mesh כמו Envoy ב-Istio, או תהליך קטן שטוען מחדש קונפיגורציה (config reloader). מאז v1.29 יש <em>native sidecars</em>: כותבים init container עם <code>restartPolicy: Always</code>, ו-Kubernetes מרים אותו לפני האפליקציה ומוריד אותו אחריה.</p>
<p><strong>Init container</strong> רץ <em>עד הסוף</em> לפני שהאפליקציה עולה. אם יש כמה, הם רצים אחד אחרי השני, לפי הסדר. זה המקום להכנות: לחכות ל-DB, להריץ migrations, להוריד קובץ של מודל, לתקן הרשאות על volume.</p>
<p>הנה הנפוץ ביותר, init container שמחכה עד ש-Postgres עונה:</p>
<pre>spec:
  initContainers:
  - name: wait-for-db
    image: busybox:1.36
    command: ["sh","-c","until nc -z postgres 5432; do sleep 2; done"]
  containers:
  - name: api
    image: myorg/api:2.4.1</pre>
<p>הלולאה מנסה לפתוח את port 5432 כל שתי שניות, ומסתיימת רק כשהיא מצליחה. עד אז הקונטיינר <code>api</code> אפילו לא מתחיל, ולכן הקוד שלו לא צריך להתמודד עם DB חסר בזמן העלייה.</p>
<p>אם init container נכשל שוב ושוב, האפליקציה אף פעם לא עולה, וה-Pod מראה <code>Init:CrashLoopBackOff</code>.</p>
<blockquote>⚠️ טיפ לפרודקשן: כשאתה רואה את הסטטוס הזה, הלוגים של האפליקציה עצמה ריקים, כי היא לא רצה. בקש את ה-init container בשמו: <code>kubectl logs POD -c wait-for-db</code>. הדגל <code>-c</code> הוא זה שכולם שוכחים.</blockquote>
<p>זה רק אחד מהסטטוסים ש-Pod יכול להראות, אז בוא נעשה בהם סדר.</p>`
      }
    },
    {
      h: { en: "Reading a Pod's status without being misled", he: "לקרוא סטטוס של Pod בלי להתבלבל" },
      body: {
        en: `<p>Every Pod has a field called <code>status.phase</code>, and it has only five possible values:</p>
<table>
<tr><th>Phase</th><th>Meaning</th></tr>
<tr><td>Pending</td><td>Accepted, but not running yet: waiting for scheduling, or pulling images</td></tr>
<tr><td>Running</td><td>Bound to a node, at least one container running</td></tr>
<tr><td>Succeeded</td><td>All containers exited 0 and won't restart (Jobs)</td></tr>
<tr><td>Failed</td><td>All containers terminated, at least one with non-zero exit</td></tr>
<tr><td>Unknown</td><td>Node stopped reporting</td></tr>
</table>
<p>This summary is very rough. A Pod whose container crashes every few seconds can still be in the phase "Running", because the phase says where the Pod is in its life and not whether your app is healthy.</p>
<p>The useful detail is in the <code>STATUS</code> column of <code>kubectl get pods</code>. It shows the <em>reason</em> reported for a container, for example <code>CrashLoopBackOff</code>, <code>ImagePullBackOff</code>, <code>OOMKilled</code> or <code>Terminating</code>. None of these is a phase.</p>
<p>What happens when a container exits is decided by <code>restartPolicy</code>, which can be Always, OnFailure or Never. The kubelet reads it and restarts the container if needed. To avoid restarting a broken app in a tight loop, it waits longer each time: 10s, 20s, 40s and so on, up to 5 minutes. When you see "BackOff" in a status, this waiting is what you're looking at.</p>
<p>A restart keeps the same Pod, with a new container inside. But the Pod itself doesn't live forever either.</p>`,
        he: `<p>לכל Pod יש שדה בשם <code>status.phase</code>, ויש לו רק חמישה ערכים אפשריים:</p>
<table>
<tr><th>Phase</th><th>משמעות</th></tr>
<tr><td>Pending</td><td>התקבל אבל עוד לא רץ: מחכה ל-scheduling או מושך images</td></tr>
<tr><td>Running</td><td>משויך ל-node, לפחות קונטיינר אחד רץ</td></tr>
<tr><td>Succeeded</td><td>כל הקונטיינרים יצאו עם 0 ולא יעלו מחדש (Jobs)</td></tr>
<tr><td>Failed</td><td>כל הקונטיינרים הסתיימו, לפחות אחד עם exit code שונה מ-0</td></tr>
<tr><td>Unknown</td><td>ה-node הפסיק לדווח</td></tr>
</table>
<p>זה סיכום גס מאוד. Pod שהקונטיינר שלו קורס כל כמה שניות עדיין יכול להיות ב-phase בשם "Running", כי ה-phase אומר איפה ה-Pod נמצא בחיים שלו, ולא אם האפליקציה בריאה.</p>
<p>הפירוט המועיל נמצא בעמודה <code>STATUS</code> של <code>kubectl get pods</code>. היא מראה את ה-<em>reason</em> שדווח על הקונטיינר, למשל <code>CrashLoopBackOff</code>, <code>ImagePullBackOff</code>, <code>OOMKilled</code> או <code>Terminating</code>. אף אחד מאלה הוא לא phase.</p>
<p>מה שקורה כשקונטיינר יוצא נקבע לפי <code>restartPolicy</code>, שיכול להיות Always, OnFailure או Never. ה-kubelet קורא אותו ומרים את הקונטיינר מחדש אם צריך. כדי לא להרים אפליקציה שבורה בלי הפסקה, הוא מחכה בכל פעם יותר: 10s, 20s, 40s וכן הלאה, עד תקרה של 5 דקות (backoff אקספוננציאלי). כשאתה רואה "BackOff" בסטטוס, זאת ההמתנה הזאת.</p>
<p>ב-restart נשארים עם אותו Pod, ורק הקונטיינר שבתוכו חדש. אבל גם ה-Pod עצמו לא חי לנצח.</p>`
      }
    },
    {
      h: { en: "A Pod is not a server you look after", he: "Pod הוא לא שרת שמטפלים בו" },
      body: {
        en: `<p>People who come from servers tend to treat a Pod like a small machine: they remember its address, log into it and fix things. Kubernetes assumes the opposite. Pods are <strong>ephemeral</strong>. They are replaced on every deploy, when a node is drained for maintenance, when a node runs short of resources, and when the autoscaler shrinks the cluster. Each time, the new Pod gets a new name and a new IP. You may hear this as "Pods are cattle, not pets".</p>
<p>Once you accept that, four habits follow:</p>
<ul>
<li>Never hardcode the IP of a Pod. Use a <strong>Service</strong>, which gives you a stable virtual IP and a DNS name.</li>
<li>Never keep state on the container's filesystem, because it's gone after a restart. Use a PersistentVolume, or an external database or S3.</li>
<li>Never use <code>kubectl exec</code> to patch a file "just for now". The next Pod won't have your patch.</li>
<li>Prepare for <code>SIGTERM</code>. When a Pod is removed, the app gets this signal and then 30 seconds (the default of <code>terminationGracePeriodSeconds</code>) to finish the requests it's holding. After that comes <code>SIGKILL</code>, which can't be handled.</li>
</ul>
<blockquote>💡 Real world: a healthy production cluster replaces hundreds of Pods a day, and nobody notices. If the death of one Pod causes an incident, the problem is in the design and not in the Pod.</blockquote>
<p>Let's go back to the API and the Postgres. Now you can say exactly why they need to be apart. The API is a good Pod: it keeps nothing, so you can run three copies and lose any of them. The Postgres holds data that must outlive its Pod, so it needs its own Pod, a volume and a different kind of controller.</p>
<blockquote>💡 What to remember: containers in a Pod share one IP and one fate. Put a helper in the same Pod only if it lives and dies with the app, and never leave anything in a Pod that you'd be sorry to lose.</blockquote>
<p>If Pods come and go, something has to keep creating them. That's the job of <a href="#/lesson/k8s-deployments">Deployments</a>. For the database side of the story, continue to <a href="#/lesson/k8s-storage">storage and StatefulSets</a>.</p>`,
        he: `<p>מי שמגיע מעולם השרתים נוטה להתייחס ל-Pod כמו למכונה קטנה: זוכר את הכתובת שלו, נכנס אליו ומתקן דברים. Kubernetes מניח בדיוק הפוך. Pods הם <strong>ארעיים</strong>. הם מוחלפים בכל deploy, כשעושים drain ל-node לצורך תחזוקה, כשל-node חסרים משאבים (eviction), וכשה-autoscaler מקטין את ה-cluster. בכל פעם כזאת ה-Pod החדש מקבל שם חדש ו-IP חדש. לפעמים אומרים את זה כך: "Pods הם בקר, לא חיות מחמד".</p>
<p>ברגע שמקבלים את זה, נובעים מכאן ארבעה הרגלים:</p>
<ul>
<li>אף פעם לא כותבים בקוד את ה-IP של Pod. משתמשים ב-<strong>Service</strong>, שנותן IP וירטואלי יציב ושם DNS.</li>
<li>אף פעם לא שומרים state על ה-filesystem של הקונטיינר, כי הוא נעלם אחרי restart. משתמשים ב-PersistentVolume, או ב-DB או S3 חיצוני.</li>
<li>אף פעם לא מתקנים קובץ עם <code>kubectl exec</code> "רק לבינתיים". ל-Pod הבא לא יהיה התיקון שלך.</li>
<li>מתכוננים ל-<code>SIGTERM</code>. כשמורידים Pod, האפליקציה מקבלת את ה-signal הזה, ואז יש לה 30 שניות (ברירת המחדל של <code>terminationGracePeriodSeconds</code>) לסיים את הבקשות שהיא מחזיקה. אחר כך מגיע <code>SIGKILL</code>, ובו אי אפשר לטפל.</li>
</ul>
<blockquote>💡 מהשטח: cluster בריא בפרודקשן מחליף מאות Pods ביום, ואף אחד לא שם לב. אם מוות של Pod אחד גורם ל-incident, הבעיה היא בתכנון ולא ב-Pod.</blockquote>
<p>נחזור ל-API ול-Postgres. עכשיו אתה יכול לומר בדיוק למה צריך להפריד ביניהם. ה-API מתאים ל-Pod: הוא לא שומר כלום, ולכן אפשר להריץ שלושה עותקים ולאבד כל אחד מהם. ה-Postgres מחזיק מידע שחייב לחיות יותר מה-Pod שלו, ולכן הוא צריך Pod משלו, volume וסוג אחר של controller.</p>
<blockquote>💡 מה לזכור: קונטיינרים ב-Pod חולקים IP אחד וגורל אחד. שים עוזר באותו Pod רק אם הוא חי ומת עם האפליקציה, ואל תשאיר ב-Pod שום דבר שתצטער לאבד.</blockquote>
<p>אם Pods באים והולכים, מישהו צריך ליצור אותם שוב ושוב. זה התפקיד של <a href="#/lesson/k8s-deployments">Deployments</a>. לצד של ה-DB בסיפור, המשך אל השיעור על <a href="#/lesson/k8s-storage">אחסון ו-StatefulSets</a>.</p>`
      }
    }
  ],
  diagram: `+----------------- Pod (IP 10.244.1.17) -----------------+
|  [pause]  holds net namespace                          |
|  [app :8080] <--localhost--> [envoy sidecar :15001]    |
|        \\                         /                     |
|         +---- shared volume ----+                      |
+--------------------------------------------------------+
 init: [wait-for-db] -> [migrate] -> then app + sidecar start`,
  handsOn: [
    { cmd: "kubectl run tmp --image=nginx:1.27 --restart=Never", what: { en: "Create a bare Pod quickly (fine for experiments, not production).", he: "ליצור Pod בודד מהר (טוב לניסויים, לא לפרודקשן)." } },
    { cmd: "kubectl get pod tmp -o wide", what: { en: "See which node it landed on and its Pod IP.", he: "לראות על איזה node הוא נחת ומה ה-IP שלו." } },
    { cmd: "kubectl get pod tmp -o jsonpath='{.status.phase}{\"\\n\"}'", what: { en: "Read just the phase field from the status.", he: "לקרוא רק את שדה ה-phase מה-status." } },
    { cmd: "kubectl logs POD -c CONTAINER --previous", what: { en: "Logs of a specific container in a multi-container Pod, from its previous (crashed) run.", he: "לוגים של קונטיינר ספציפי ב-Pod עם כמה קונטיינרים, מההרצה הקודמת (שקרסה)." } },
    { cmd: "kubectl delete pod tmp && kubectl get pods -w", what: { en: "Delete a bare Pod and watch — nothing recreates it, because no controller owns it.", he: "למחוק Pod בודד ולצפות – שום דבר לא יוצר אותו מחדש, כי אין controller שמחזיק בו." } }
  ],
  mnemonic: {
    en: "\"One IP, one fate\": containers in a Pod share an address and live or die together. And \"Pods are cattle\": numbered, replaceable, never named Fluffy.",
    he: "\"IP אחד, גורל אחד\": קונטיינרים ב-Pod חולקים כתובת וחיים או מתים ביחד. ו\"Pods הם בקר\": ממוספרים, ניתנים להחלפה, אף אחד לא קורא להם 'מוצי'."
  },
  pitfalls: [
    { en: "Putting app + database in one Pod. You can't scale the app without cloning the DB, and a DB restart kills your app too.", he: "לשים אפליקציה + DB באותו Pod. אי אפשר לעשות scale לאפליקציה בלי לשכפל את ה-DB, ו-restart ל-DB מפיל גם את האפליקציה." },
    { en: "Writing bare Pods in production. Nothing recreates them when the node dies — always use a Deployment/StatefulSet/Job.", he: "לכתוב Pods בודדים בפרודקשן. שום דבר לא מרים אותם מחדש כשה-node מת – תמיד להשתמש ב-Deployment/StatefulSet/Job." },
    { en: "Two containers in the same Pod both listening on port 8080 — they share a network namespace, so the second one fails with 'address already in use'.", he: "שני קונטיינרים באותו Pod שמאזינים שניהם על 8080 – הם חולקים network namespace, אז השני נופל עם 'address already in use'." },
    { en: "Reading kubectl logs without --previous on a crash-looping container: you get the fresh, empty run instead of the one that crashed.", he: "לקרוא kubectl logs בלי --previous על קונטיינר ב-crash loop: מקבלים את ההרצה החדשה והריקה במקום זו שקרסה." }
  ],
  interview: [
    {
      q: { en: "Why does Kubernetes use Pods instead of scheduling containers directly?", he: "למה Kubernetes משתמש ב-Pods ולא משבץ קונטיינרים ישירות?" },
      a: { en: "Some processes must be co-located and share resources — network namespace, volumes, lifecycle — like an app and its proxy sidecar. The Pod is that atomic co-scheduling unit, and it gives a clean place for a single IP, shared volumes, and init sequencing.", he: "יש תהליכים שחייבים לשבת יחד ולחלוק משאבים – network namespace, volumes, מחזור חיים – כמו אפליקציה וה-proxy sidecar שלה. ה-Pod הוא יחידת השיבוץ האטומית הזאת, ונותן מקום נקי ל-IP אחד, volumes משותפים וסדר init." }
    },
    {
      q: { en: "When would you use an init container vs a sidecar?", he: "מתי תשתמש ב-init container ומתי ב-sidecar?" },
      a: { en: "Init container for one-time setup that must finish before the app starts (migrations, waiting for dependencies, fetching config). Sidecar for something that must run for the app's whole lifetime (proxy, log shipper, secret refresher).", he: "Init container לסטאפ חד-פעמי שחייב להסתיים לפני שהאפליקציה עולה (migrations, המתנה לתלויות, הבאת config). Sidecar למשהו שצריך לרוץ לאורך כל חיי האפליקציה (proxy, log shipper, רענון secrets)." }
    }
  ],
  quiz: [
    {
      q: { en: "Two containers in the same Pod want to talk to each other. What's the simplest way?", he: "שני קונטיינרים באותו Pod רוצים לדבר. מה הדרך הכי פשוטה?" },
      options: [
        { en: "Create a Service between them", he: "ליצור Service ביניהם" },
        { en: "Use the node's IP and a NodePort", he: "להשתמש ב-IP של ה-node וב-NodePort" },
        { en: "localhost, since they share a network namespace", he: "localhost, כי הם חולקים network namespace" },
        { en: "They can't; containers are fully isolated", he: "אי אפשר; קונטיינרים מבודדים לגמרי" }
      ],
      answer: 2,
      explain: { en: "All containers in a Pod share one network namespace, so localhost:PORT works directly.", he: "כל הקונטיינרים ב-Pod חולקים network namespace אחד, אז localhost:PORT עובד ישירות." }
    },
    {
      q: { en: "A Pod shows Init:CrashLoopBackOff. What does that tell you?", he: "Pod מראה Init:CrashLoopBackOff. מה זה אומר?" },
      options: [
        { en: "The main app container keeps crashing", he: "קונטיינר האפליקציה הראשי קורס שוב ושוב" },
        { en: "An init container keeps failing, so the main containers never started", he: "init container נכשל שוב ושוב, אז הקונטיינרים הראשיים אף פעם לא עלו" },
        { en: "The node is initializing", he: "ה-node באמצע אתחול" },
        { en: "The image is still being pulled", he: "ה-image עדיין נמשך" }
      ],
      answer: 1,
      explain: { en: "Init containers must succeed before app containers start. Check its logs with kubectl logs POD -c INIT_NAME.", he: "Init containers חייבים להצליח לפני שהקונטיינרים הראשיים עולים. בודקים את הלוגים עם kubectl logs POD -c INIT_NAME." }
    },
    {
      q: { en: "Where should a Pod that writes user uploads store them?", he: "איפה Pod שכותב העלאות של משתמשים צריך לשמור אותן?" },
      options: [
        { en: "In /tmp inside the container", he: "ב-/tmp בתוך הקונטיינר" },
        { en: "In the container's writable layer, it persists across restarts", he: "ב-writable layer של הקונטיינר, הוא נשמר בין restarts" },
        { en: "In an emptyDir volume, it survives Pod deletion", he: "ב-emptyDir volume, הוא שורד מחיקה של ה-Pod" },
        { en: "In object storage (S3) or a PersistentVolume", he: "ב-object storage (S3) או ב-PersistentVolume" }
      ],
      answer: 3,
      explain: { en: "The container filesystem and emptyDir both die with the Pod. Durable data goes to external storage or a PV.", he: "ה-filesystem של הקונטיינר ו-emptyDir מתים יחד עם ה-Pod. מידע עמיד הולך לאחסון חיצוני או ל-PV." }
    }
  ],
  related: ["k8s-architecture", "k8s-deployments", "k8s-probes", "container-internals"]
});

// ---------------------------------------------------------------------------
// 3. Deployments
// ---------------------------------------------------------------------------
INFRA.lessons.push({
  id: "k8s-deployments",
  track: "kubernetes",
  order: 3,
  icon: "🚀",
  level: 1,
  minutes: 13,
  title: { en: "Deployments, ReplicaSets & Rolling Updates", he: "Deployments, ReplicaSets ו-Rolling Updates" },
  tldr: {
    en: "A Deployment manages ReplicaSets, which manage Pods; changing the Pod template triggers a rolling update you can pause, watch and undo.",
    he: "Deployment מנהל ReplicaSets, שמנהלים Pods; שינוי ב-Pod template מפעיל rolling update שאפשר לעצור, לעקוב אחריו ולעשות לו undo."
  },
  intro: {
    en: `<p>Version 2.5.0 of your API is ready, and it's the middle of the day. Customers are using version 2.4.1 right now. You'd like them not to notice the change, and if the new version turns out to be broken, you'd like to be back on the old one before anyone writes to support.</p>
<p>On a single server this takes some courage. In Kubernetes it's a routine, because one object is responsible for exactly this: the Deployment. In this lesson we'll see how it keeps two versions side by side, how it decides when to move forward, and how to go back. At the end we'll release 2.5.0 together, and you'll know which controller to choose when a Deployment isn't the right one.</p>`,
    he: `<p>גרסה 2.5.0 של ה-API שלך מוכנה, ועכשיו אמצע היום. לקוחות משתמשים ברגע זה בגרסה 2.4.1. היית רוצה שהם לא ירגישו בהחלפה, ואם יתברר שהגרסה החדשה שבורה, היית רוצה לחזור לישנה לפני שמישהו פונה לתמיכה.</p>
<p>על שרת אחד צריך בשביל זה קצת אומץ. ב-Kubernetes זאת שגרה, כי יש אובייקט אחד שאחראי בדיוק על זה: ה-Deployment. בשיעור הזה נראה איך הוא מחזיק שתי גרסאות זו לצד זו, איך הוא מחליט מתי להתקדם, ואיך חוזרים אחורה. בסוף נשחרר ביחד את 2.5.0, ותדע באיזה controller לבחור כש-Deployment הוא לא המתאים.</p>`
  },
  analogy: {
    en: "A restaurant chain swapping its menu. The HQ (Deployment) doesn't close every branch at once. It opens one branch with the new menu (maxSurge), waits until customers are happy there (readiness), then closes one old-menu branch (maxUnavailable) — and repeats. If the new menu gives people food poisoning, HQ reopens the old branches: rollout undo. The old recipes are kept in a drawer (old ReplicaSets) exactly for that.",
    he: "רשת מסעדות שמחליפה תפריט. המטה (Deployment) לא סוגר את כל הסניפים בבת אחת. הוא פותח סניף אחד עם התפריט החדש (maxSurge), מחכה שהלקוחות שם מרוצים (readiness), ואז סוגר סניף אחד עם התפריט הישן (maxUnavailable) – וחוזר חלילה. אם התפריט החדש עושה הרעלת קיבה, המטה פותח מחדש את הסניפים הישנים: rollout undo. המתכונים הישנים שמורים במגירה (ReplicaSets ישנים) בדיוק בשביל זה."
  },
  sections: [
    {
      h: { en: "Why there's a ReplicaSet in the middle", he: "למה יש ReplicaSet באמצע" },
      body: {
        en: `<p>Here is a Deployment for our API. It has two parts: the outside says how many copies we want, and the <code>template</code> inside describes one Pod.</p>
<pre>apiVersion: apps/v1
kind: Deployment
metadata:
  name: api
spec:
  replicas: 3
  revisionHistoryLimit: 10
  selector:
    matchLabels: { app: api }
  template:
    metadata:
      labels: { app: api }
    spec:
      containers:
      - name: api
        image: myorg/api:2.4.1
        ports: [{ containerPort: 8080 }]</pre>
<p>The Deployment doesn't create these Pods by itself. Between them there is another object, the <strong>ReplicaSet</strong>, and it has one job: keep N Pods that match a selector alive. It knows nothing about versions.</p>
<p>The <strong>Deployment</strong> sits above it and manages <em>versions</em>. Every distinct Pod template gets its own ReplicaSet, with a hash in its name, such as <code>api-7d9f8c6b5</code>. The Pods continue the name, so you'll see <code>api-7d9f8c6b5-x2k4p</code>. The links are also written in <code>metadata.ownerReferences</code>, and they matter when you delete: remove the Deployment, and everything below it goes too.</p>
<p>One detail saves a lot of confusion. Only a change to <code>spec.template</code> (the image, an environment variable, the resources) creates a new version, called a revision. If you change <code>replicas</code>, the current ReplicaSet simply grows or shrinks.</p>
<p>So when you release 2.5.0, there will be two ReplicaSets for a while, an old one and a new one. Who decides how fast one replaces the other?</p>`,
        he: `<p>הנה Deployment ל-API שלנו. יש בו שני חלקים: החלק החיצוני אומר כמה עותקים אנחנו רוצים, וה-<code>template</code> שבפנים מתאר Pod אחד.</p>
<pre>apiVersion: apps/v1
kind: Deployment
metadata:
  name: api
spec:
  replicas: 3
  revisionHistoryLimit: 10
  selector:
    matchLabels: { app: api }
  template:
    metadata:
      labels: { app: api }
    spec:
      containers:
      - name: api
        image: myorg/api:2.4.1
        ports: [{ containerPort: 8080 }]</pre>
<p>ה-Deployment לא יוצר את ה-Pods האלה בעצמו. ביניהם יש אובייקט נוסף, <strong>ReplicaSet</strong>, ויש לו תפקיד אחד: להחזיק בחיים N Pods שתואמים ל-selector. הוא לא יודע כלום על גרסאות.</p>
<p>ה-<strong>Deployment</strong> יושב מעליו ומנהל <em>גרסאות</em>. כל Pod template שונה מקבל ReplicaSet משלו, עם hash בשם, למשל <code>api-7d9f8c6b5</code>. ה-Pods ממשיכים את השם, ולכן תראה <code>api-7d9f8c6b5-x2k4p</code>. הקשרים רשומים גם ב-<code>metadata.ownerReferences</code>, והם חשובים כשמוחקים: אם תמחק את ה-Deployment, כל מה שמתחתיו יימחק איתו (cascade).</p>
<p>פרט אחד חוסך הרבה בלבול. רק שינוי ב-<code>spec.template</code> (ה-image, משתנה סביבה, ה-resources) יוצר גרסה חדשה, שנקראת revision. אם אתה משנה את <code>replicas</code>, ה-ReplicaSet הנוכחי פשוט גדל או קטן.</p>
<p>כלומר, כשתשחרר את 2.5.0 יהיו לזמן מה שני ReplicaSets, ישן וחדש. מי מחליט באיזה קצב אחד מחליף את השני?</p>`
      }
    },
    {
      h: { en: "Replacing Pods a few at a time", he: "להחליף Pods קצת בכל פעם" },
      body: {
        en: `<p>You do, with two numbers. The default strategy is called <code>RollingUpdate</code>, and these are its settings:</p>
<pre>spec:
  strategy:
    type: RollingUpdate
    rollingUpdate:
      maxSurge: 25%        # extra Pods allowed above replicas
      maxUnavailable: 25%  # Pods allowed to be missing
  minReadySeconds: 10      # must stay Ready this long to count</pre>
<p><code>maxSurge</code> is how many extra Pods may exist during the update, and <code>maxUnavailable</code> is how many may be missing. With <code>replicas: 4</code> and the defaults (25% and 25%), Kubernetes may run up to 5 Pods and must keep at least 3 available. It grows the new ReplicaSet and shrinks the old one in small steps, and it <strong>moves on only when the new Pods pass readiness</strong>, the check that says "I can receive traffic".</p>
<p>Two combinations cover most cases:</p>
<ul>
<li><code>maxSurge: 1, maxUnavailable: 0</code> never goes below full capacity, but the cluster needs room for 1 more Pod. This is the safest choice for production.</li>
<li><code>maxSurge: 0, maxUnavailable: 1</code> needs no extra resources, but for a short time you run with one Pod less. It's useful when the cluster is tight.</li>
</ul>
<p>In both cases, the old and the new version serve customers at the same moment. If that is impossible, for example because of a certain database migration, there is a second strategy called <code>Recreate</code>. It stops everything and only then starts the new version. You pay with downtime, and you get a guarantee that two versions never run together.</p>
<blockquote>⚠️ Production tip: if the new Pods never become Ready, the rollout stays stuck. After <code>progressDeadlineSeconds</code> (600s) the Deployment is marked <code>Progressing=False</code>, while the old Pods keep serving. That's why the readiness probe is your safety net: without it, Kubernetes has no way to know that the new version is broken.</blockquote>
<p>So how do we notice a stuck rollout, and how do we go back?</p>`,
        he: `<p>אתה מחליט, בעזרת שני מספרים. אסטרטגיית ברירת המחדל נקראת <code>RollingUpdate</code>, ואלה ההגדרות שלה:</p>
<pre>spec:
  strategy:
    type: RollingUpdate
    rollingUpdate:
      maxSurge: 25%        # extra Pods allowed above replicas
      maxUnavailable: 25%  # Pods allowed to be missing
  minReadySeconds: 10      # must stay Ready this long to count</pre>
<p><code>maxSurge</code> אומר כמה Pods עודפים מותר שיהיו בזמן העדכון, ו-<code>maxUnavailable</code> אומר כמה מותר שיחסרו. עם <code>replicas: 4</code> וברירות המחדל (25% ו-25%), Kubernetes יכול להריץ עד 5 Pods וחייב להשאיר לפחות 3 זמינים. הוא מגדיל את ה-ReplicaSet החדש ומקטין את הישן בצעדים קטנים, <strong>ומתקדם רק כשה-Pods החדשים עוברים readiness</strong>, הבדיקה שאומרת "אני יכול לקבל תעבורה".</p>
<p>שני שילובים מכסים את רוב המקרים:</p>
<ul>
<li><code>maxSurge: 1, maxUnavailable: 0</code> אף פעם לא יורד מתחת לקיבולת המלאה, אבל ב-cluster צריך להיות מקום ל-Pod אחד נוסף. זאת הבחירה הבטוחה ביותר לפרודקשן.</li>
<li><code>maxSurge: 0, maxUnavailable: 1</code> לא דורש משאבים נוספים, אבל לזמן קצר אתה רץ עם Pod אחד פחות. זה שימושי כשה-cluster צפוף.</li>
</ul>
<p>בשני המקרים הגרסה הישנה והחדשה משרתות לקוחות באותו זמן. אם זה בלתי אפשרי, למשל בגלל migration מסוים ב-DB, יש אסטרטגיה שנייה בשם <code>Recreate</code>. היא עוצרת הכול ורק אז מרימה את הגרסה החדשה. אתה משלם ב-downtime, ומקבל הבטחה ששתי גרסאות אף פעם לא רצות ביחד.</p>
<blockquote>⚠️ טיפ לפרודקשן: אם ה-Pods החדשים אף פעם לא נהיים Ready, ה-rollout נשאר תקוע. אחרי <code>progressDeadlineSeconds</code> (600 שניות) ה-Deployment מסומן <code>Progressing=False</code>, וה-Pods הישנים ממשיכים לשרת. לכן ה-readiness probe הוא רשת הביטחון שלך: בלעדיו אין ל-Kubernetes דרך לדעת שהגרסה החדשה שבורה.</blockquote>
<p>אז איך שמים לב ל-rollout תקוע, ואיך חוזרים אחורה?</p>`
      }
    },
    {
      h: { en: "Releasing 2.5.0, and taking it back", he: "לשחרר את 2.5.0, ולהחזיר אותו" },
      body: {
        en: `<p>This is the release we talked about at the beginning. The first line changes the image, and the rest are the commands you'll want close by:</p>
<pre>kubectl set image deploy/api api=myorg/api:2.5.0
kubectl rollout status deploy/api        # blocks until done or failed
kubectl rollout history deploy/api       # list revisions
kubectl rollout undo deploy/api          # back to previous revision
kubectl rollout undo deploy/api --to-revision=3
kubectl rollout restart deploy/api       # new Pods, same spec (rotates config)
kubectl rollout pause deploy/api         # batch several edits, then resume</pre>
<p>In practice you run <code>set image</code> and then <code>rollout status</code>, which waits and tells you whether it ended well. If it didn't, <code>rollout undo</code> takes you back to the previous revision, or to a specific one from the <code>history</code> list.</p>
<p>Why is <code>undo</code> so quick? Because the old ReplicaSet was never deleted. It's still there with 0 replicas, and Kubernetes scales it up again. <code>revisionHistoryLimit</code> (10 by default) decides how many of these old ReplicaSets are kept. If you add the annotation <code>kubernetes.io/change-cause</code> to your changes, the <code>history</code> list shows a reason instead of "&lt;none&gt;".</p>
<p><code>rollout restart</code> creates new Pods with the same spec. You'll need it after changing a ConfigMap or Secret that the app reads as environment variables, because running containers don't see such a change.</p>
<blockquote>💡 Real world: if your team works with GitOps, treat <code>rollout undo</code> as an emergency lever only. ArgoCD will soon "fix" the cluster back to what Git says. The real rollback there is <code>git revert</code>.</blockquote>
<p>We've been assuming that the application is an API that keeps nothing. What if it isn't?</p>`,
        he: `<p>זה השחרור שדיברנו עליו בהתחלה. השורה הראשונה מחליפה את ה-image, והשאר הן פקודות שכדאי שיהיו לך קרובות ליד:</p>
<pre>kubectl set image deploy/api api=myorg/api:2.5.0
kubectl rollout status deploy/api        # blocks until done or failed
kubectl rollout history deploy/api       # list revisions
kubectl rollout undo deploy/api          # back to previous revision
kubectl rollout undo deploy/api --to-revision=3
kubectl rollout restart deploy/api       # new Pods, same spec (rotates config)
kubectl rollout pause deploy/api         # batch several edits, then resume</pre>
<p>בפועל מריצים <code>set image</code> ואחריו <code>rollout status</code>, שמחכה ואומר לך אם זה נגמר טוב. אם לא, <code>rollout undo</code> מחזיר אותך ל-revision הקודם, או ל-revision מסוים מתוך הרשימה של <code>history</code>.</p>
<p>למה <code>undo</code> כל כך מהיר? כי ה-ReplicaSet הישן אף פעם לא נמחק. הוא עדיין שם עם 0 replicas, ו-Kubernetes מגדיל אותו בחזרה. <code>revisionHistoryLimit</code> (ברירת המחדל היא 10) קובע כמה ReplicaSets ישנים כאלה נשמרים. אם תוסיף לשינויים שלך annotation בשם <code>kubernetes.io/change-cause</code>, הרשימה של <code>history</code> תראה סיבה במקום "&lt;none&gt;".</p>
<p><code>rollout restart</code> יוצר Pods חדשים עם אותו spec. תצטרך אותו אחרי שינוי ב-ConfigMap או ב-Secret שהאפליקציה קוראת כ-env vars, כי קונטיינרים שכבר רצים לא רואים שינוי כזה.</p>
<blockquote>💡 מהשטח: אם הצוות שלך עובד ב-GitOps, התייחס ל-<code>rollout undo</code> כאל ידית חירום בלבד. ArgoCD "יתקן" את ה-cluster תוך זמן קצר בחזרה למה שכתוב ב-Git. שם ה-rollback האמיתי הוא <code>git revert</code>.</blockquote>
<p>עד עכשיו הנחנו שהאפליקציה היא API שלא שומר כלום. ומה אם לא?</p>`
      }
    },
    {
      h: { en: "When a Deployment is the wrong choice", he: "מתי Deployment הוא הבחירה הלא נכונה" },
      body: {
        en: `<p>A Deployment assumes that all copies are the same, that it doesn't matter where they run, and that they should run forever. When one of these isn't true, there's another controller for the job:</p>
<table>
<tr><th>Kind</th><th>Use it for</th></tr>
<tr><td>Deployment</td><td>Stateless apps: APIs, web frontends, workers</td></tr>
<tr><td>StatefulSet</td><td>Stable names + per-Pod disks: databases, Kafka, ZooKeeper</td></tr>
<tr><td>DaemonSet</td><td>Exactly one Pod per node: log agents (Fluent Bit), node-exporter, CNI, kube-proxy</td></tr>
<tr><td>Job</td><td>Run to completion: migrations, batch processing. <code>completions</code>, <code>parallelism</code>, <code>backoffLimit</code></td></tr>
<tr><td>CronJob</td><td>A Job on a schedule: <code>schedule: "0 3 * * *"</code> = daily at 03:00</td></tr>
</table>
<p>CronJob has a few settings that people meet only after something goes wrong, so let's look at a full one. It creates a report every night at 03:00:</p>
<pre>apiVersion: batch/v1
kind: CronJob
metadata: { name: nightly-report }
spec:
  schedule: "0 3 * * *"
  timeZone: "Asia/Jerusalem"
  concurrencyPolicy: Forbid      # don't overlap runs
  jobTemplate:
    spec:
      backoffLimit: 2
      template:
        spec:
          restartPolicy: OnFailure
          containers:
          - name: report
            image: myorg/report:1.3</pre>
<p><code>concurrencyPolicy: Forbid</code> means that if last night's report is still running, a second one won't start next to it. <code>backoffLimit: 2</code> limits how many times a failed run is retried. And <code>timeZone</code> says whose 03:00 we mean.</p>
<blockquote>⚠️ Production tip: without <code>timeZone</code>, the schedule follows the controller's time zone, which is UTC on managed clusters. Also make your jobs idempotent, meaning safe to run twice, because a CronJob can occasionally run twice or skip a run.</blockquote>
<p>Back to our release in the middle of the day. You now know what makes it boring, in the good sense: the new ReplicaSet grows only as its Pods become Ready, the old one waits at 0 replicas, and one command brings it back.</p>
<blockquote>💡 What to remember: a Deployment manages versions, a ReplicaSet manages a number, and a change to the Pod template starts a rollout. "Surge" is what you may add, "unavailable" is what you may lose, and readiness decides when to move on.</blockquote>
<p>Since so much depends on readiness, the natural next step is <a href="#/lesson/k8s-probes">probes and graceful shutdown</a>. And to see how customers' requests find the new Pods, read <a href="#/lesson/k8s-services">Services, DNS and Ingress</a>.</p>`,
        he: `<p>ה-Deployment מניח שכל העותקים זהים, שלא משנה איפה הם רצים, ושהם צריכים לרוץ לנצח. כשאחת ההנחות לא נכונה, יש controller אחר לעבודה:</p>
<table>
<tr><th>Kind</th><th>משתמשים בו ל...</th></tr>
<tr><td>Deployment</td><td>אפליקציות stateless: APIs, פרונטים, workers</td></tr>
<tr><td>StatefulSet</td><td>שמות יציבים + דיסק לכל Pod: מסדי נתונים, Kafka, ZooKeeper</td></tr>
<tr><td>DaemonSet</td><td>בדיוק Pod אחד לכל node: log agents (Fluent Bit), node-exporter, CNI, kube-proxy</td></tr>
<tr><td>Job</td><td>ריצה עד הסוף: migrations, batch processing. <code>completions</code>, <code>parallelism</code>, <code>backoffLimit</code></td></tr>
<tr><td>CronJob</td><td>Job לפי לוח זמנים: <code>schedule: "0 3 * * *"</code> = כל יום ב-03:00</td></tr>
</table>
<p>ל-CronJob יש כמה הגדרות שאנשים פוגשים רק אחרי שמשהו משתבש, אז נסתכל על אחד שלם. הוא מפיק דוח כל לילה ב-03:00:</p>
<pre>apiVersion: batch/v1
kind: CronJob
metadata: { name: nightly-report }
spec:
  schedule: "0 3 * * *"
  timeZone: "Asia/Jerusalem"
  concurrencyPolicy: Forbid      # don't overlap runs
  jobTemplate:
    spec:
      backoffLimit: 2
      template:
        spec:
          restartPolicy: OnFailure
          containers:
          - name: report
            image: myorg/report:1.3</pre>
<p><code>concurrencyPolicy: Forbid</code> אומר שאם הדוח של אתמול עדיין רץ, לא יתחיל עוד אחד לידו. <code>backoffLimit: 2</code> מגביל כמה פעמים מנסים שוב ריצה שנכשלה. ו-<code>timeZone</code> אומר לאיזה 03:00 אנחנו מתכוונים.</p>
<blockquote>⚠️ טיפ לפרודקשן: בלי <code>timeZone</code>, לוח הזמנים הולך לפי אזור הזמן של ה-controller, שהוא UTC ב-clusters מנוהלים. חוץ מזה, כתוב jobs שהם idempotent, כלומר כאלה שבטוח להריץ פעמיים, כי CronJob יכול לפעמים לרוץ פעמיים או לדלג על ריצה.</blockquote>
<p>נחזור לשחרור שלנו באמצע היום. עכשיו אתה יודע מה הופך אותו למשעמם, במובן הטוב: ה-ReplicaSet החדש גדל רק כשה-Pods שלו נהיים Ready, הישן מחכה עם 0 replicas, ופקודה אחת מחזירה אותו.</p>
<blockquote>💡 מה לזכור: ה-Deployment מנהל גרסאות, ה-ReplicaSet מנהל מספר, ושינוי ב-Pod template מתחיל rollout. "Surge" הוא מה שמותר להוסיף, "unavailable" הוא מה שמותר לאבד, ו-readiness קובע מתי מתקדמים.</blockquote>
<p>הרבה תלוי כאן ב-readiness, ולכן הצעד הבא הטבעי הוא השיעור על <a href="#/lesson/k8s-probes">probes ו-graceful shutdown</a>. וכדי לראות איך הבקשות של הלקוחות מוצאות את ה-Pods החדשים, קרא את השיעור על <a href="#/lesson/k8s-services">Services, DNS ו-Ingress</a>.</p>`
      }
    }
  ],
  diagram: `Deployment api (replicas: 3)
 |-- ReplicaSet api-6c4f (v2.4.1)  3 -> 2 -> 1 -> 0   (kept for undo)
 '-- ReplicaSet api-7d9f (v2.5.0)  0 -> 1 -> 2 -> 3
        each step waits for new Pods to be Ready
 maxSurge=1, maxUnavailable=0:
 [old old old] -> [old old old NEW] -> [old old NEW] -> [old old NEW NEW] -> ... -> [NEW NEW NEW]`,
  handsOn: [
    { cmd: "kubectl create deployment api --image=nginx:1.26 --replicas=3", what: { en: "Create a Deployment imperatively for a quick lab.", he: "ליצור Deployment בצורה אימפרטיבית למעבדה מהירה." } },
    { cmd: "kubectl set image deploy/api nginx=nginx:1.27 && kubectl rollout status deploy/api", what: { en: "Trigger a rolling update and watch it progress.", he: "להפעיל rolling update ולעקוב אחרי ההתקדמות." } },
    { cmd: "kubectl get rs -l app=api", what: { en: "See both ReplicaSets: the new one with 3 Pods, the old one scaled to 0.", he: "לראות את שני ה-ReplicaSets: החדש עם 3 Pods, הישן עם 0." } },
    { cmd: "kubectl set image deploy/api nginx=nginx:does-not-exist; kubectl rollout undo deploy/api", what: { en: "Break a rollout on purpose (ImagePullBackOff), notice old Pods still serve, then undo.", he: "לשבור rollout בכוונה (ImagePullBackOff), לראות שה-Pods הישנים עדיין משרתים, ואז undo." } },
    { cmd: "kubectl create job once --image=busybox:1.36 -- echo hello && kubectl logs job/once", what: { en: "Run a one-off Job and read its output.", he: "להריץ Job חד-פעמי ולקרוא את הפלט." } }
  ],
  mnemonic: {
    en: "\"Deployments Remember Pods\": D → RS → P. And for rollouts: \"Surge adds, Unavailable subtracts\" — surge is how many extra you may add, unavailable is how many you may lose.",
    he: "\"מטה, סניף, מלצר\": Deployment ← ReplicaSet ← Pod. ול-rollouts: \"Surge מוסיף, Unavailable מחסיר\" – surge זה כמה מותר להוסיף מעבר, unavailable זה כמה מותר לאבד."
  },
  pitfalls: [
    { en: "Using the :latest tag. The Pod template string doesn't change, so no rollout happens, and different nodes may cache different 'latest' images. Use immutable tags or digests.", he: "להשתמש ב-tag :latest. ה-Pod template לא משתנה, אז אין rollout, ו-nodes שונים יכולים להחזיק 'latest' שונה ב-cache. משתמשים ב-tags קבועים או digests." },
    { en: "No readiness probe: k8s considers a Pod Ready the instant it starts, so a rolling update happily replaces every healthy Pod with broken ones.", he: "אין readiness probe: k8s מחשיב Pod כ-Ready ברגע שהוא עולה, אז rolling update מחליף בשמחה כל Pod בריא ב-Pod שבור." },
    { en: "maxUnavailable: 0 and maxSurge: 0 together — rejected by validation; the rollout could never make progress.", he: "maxUnavailable: 0 ו-maxSurge: 0 ביחד – נדחה בוולידציה; ה-rollout לעולם לא יוכל להתקדם." },
    { en: "Running DB migrations in an init container of a 10-replica Deployment: 10 Pods race to migrate. Use a single Job (or Helm hook) instead.", he: "להריץ DB migrations ב-init container של Deployment עם 10 replicas: 10 Pods מתחרים על ה-migration. עדיף Job אחד (או Helm hook)." }
  ],
  interview: [
    {
      q: { en: "Why do Deployments use ReplicaSets instead of managing Pods directly?", he: "למה Deployments משתמשים ב-ReplicaSets ולא מנהלים Pods ישירות?" },
      a: { en: "Separation of concerns: a ReplicaSet keeps N identical Pods alive; a Deployment handles versioning by owning one ReplicaSet per template revision. A rollout is just scaling one RS up and another down, and a rollback is scaling an old RS back up.", he: "הפרדת אחריות: ReplicaSet מחזיק N Pods זהים חיים; Deployment מטפל בגרסאות ע\"י החזקת ReplicaSet לכל revision של template. Rollout הוא פשוט scale-up ל-RS אחד ו-scale-down לשני, ו-rollback הוא scale-up חזרה ל-RS ישן." }
    },
    {
      q: { en: "How do you achieve a zero-downtime deploy on Kubernetes?", he: "איך משיגים deploy בלי downtime ב-Kubernetes?" },
      a: { en: "RollingUpdate with maxUnavailable: 0 and maxSurge >= 1; a correct readiness probe; graceful shutdown (handle SIGTERM, preStop sleep so endpoints update); a PodDisruptionBudget; and backward-compatible changes since two versions run simultaneously.", he: "RollingUpdate עם maxUnavailable: 0 ו-maxSurge >= 1; readiness probe נכון; graceful shutdown (טיפול ב-SIGTERM, preStop sleep כדי שה-endpoints יתעדכנו); PodDisruptionBudget; ושינויים backward-compatible כי שתי גרסאות רצות במקביל." }
    }
  ],
  quiz: [
    {
      q: { en: "replicas: 10, maxSurge: 2, maxUnavailable: 0. What's the max number of Pods during a rollout?", he: "replicas: 10, maxSurge: 2, maxUnavailable: 0. מה המספר המקסימלי של Pods במהלך rollout?" },
      options: [
        { en: "10", he: "10" },
        { en: "12", he: "12" },
        { en: "20", he: "20" },
        { en: "8", he: "8" }
      ],
      answer: 1,
      explain: { en: "maxSurge allows 2 Pods above the desired 10, and maxUnavailable: 0 means at least 10 stay available. So up to 12 run at once.", he: "maxSurge מאפשר 2 Pods מעל ה-10 הרצויים, ו-maxUnavailable: 0 אומר שלפחות 10 נשארים זמינים. אז עד 12 רצים בבת אחת." }
    },
    {
      q: { en: "You scale a Deployment from 3 to 6 replicas. What happens to ReplicaSets?", he: "הגדלת Deployment מ-3 ל-6 replicas. מה קורה ל-ReplicaSets?" },
      options: [
        { en: "A new ReplicaSet is created with 6 Pods", he: "נוצר ReplicaSet חדש עם 6 Pods" },
        { en: "A new revision appears in rollout history", he: "מופיע revision חדש ב-rollout history" },
        { en: "The current ReplicaSet is scaled to 6; no new revision", he: "ה-ReplicaSet הנוכחי עולה ל-6; אין revision חדש" },
        { en: "All Pods are recreated", he: "כל ה-Pods נוצרים מחדש" }
      ],
      answer: 2,
      explain: { en: "Only Pod template changes create new ReplicaSets/revisions. Scaling just adjusts the current RS.", he: "רק שינויים ב-Pod template יוצרים ReplicaSet/revision חדש. Scaling רק משנה את ה-RS הנוכחי." }
    },
    {
      q: { en: "Which controller fits a log-collection agent that must run on every node?", he: "איזה controller מתאים ל-agent של איסוף לוגים שצריך לרוץ על כל node?" },
      options: [
        { en: "Deployment with replicas = number of nodes", he: "Deployment עם replicas = מספר ה-nodes" },
        { en: "StatefulSet", he: "StatefulSet" },
        { en: "CronJob every minute", he: "CronJob כל דקה" },
        { en: "DaemonSet", he: "DaemonSet" }
      ],
      answer: 3,
      explain: { en: "A DaemonSet guarantees one Pod per (matching) node, including new nodes as they join. A Deployment can put two on one node and none on another.", he: "DaemonSet מבטיח Pod אחד לכל node (מתאים), כולל nodes חדשים שמצטרפים. Deployment יכול לשים שניים על node אחד ואף אחד על אחר." }
    },
    {
      q: { en: "How does kubectl rollout undo work under the hood?", he: "איך kubectl rollout undo עובד מתחת למכסה?" },
      options: [
        { en: "It copies the previous ReplicaSet's template back, and a normal rolling update scales it up", he: "מעתיק בחזרה את ה-template של ה-ReplicaSet הקודם, ו-rolling update רגיל מגדיל אותו" },
        { en: "It restores an etcd snapshot", he: "משחזר snapshot של etcd" },
        { en: "It pulls the previous image from the registry's history", he: "מושך את ה-image הקודם מההיסטוריה של ה-registry" },
        { en: "It reverts the Git commit", he: "עושה revert ל-commit ב-Git" }
      ],
      answer: 0,
      explain: { en: "Old ReplicaSets are kept at 0 replicas (up to revisionHistoryLimit). Undo copies the old template back into the Deployment, which rolls to it.", he: "ReplicaSets ישנים נשמרים עם 0 replicas (עד revisionHistoryLimit). Undo מעתיק את ה-template הישן בחזרה ל-Deployment, שמתגלגל אליו." }
    }
  ],
  related: ["k8s-pods", "k8s-probes", "k8s-helm-gitops", "rel-deployments"]
});

// ---------------------------------------------------------------------------
// 4. Services & Ingress
// ---------------------------------------------------------------------------
INFRA.lessons.push({
  id: "k8s-services",
  track: "kubernetes",
  order: 4,
  icon: "🔌",
  level: 1,
  minutes: 14,
  title: { en: "Services, DNS & Ingress", he: "Services, DNS ו-Ingress" },
  tldr: {
    en: "A Service gives a changing set of Pods (picked by labels) one stable IP and DNS name; Ingress/Gateway routes outside HTTP traffic to Services.",
    he: "Service נותן לקבוצה משתנה של Pods (שנבחרים לפי labels) IP ו-DNS יציבים; Ingress/Gateway מנתבים תעבורת HTTP מבחוץ ל-Services."
  },
  intro: {
    en: `<p>Your web app needs to call the <code>api</code>. You look up the IP of an <code>api</code> Pod, put it in the configuration, and the call works. The next day somebody deploys a new version of the API, and the web app starts to fail. The address you wrote down belonged to a Pod that no longer exists.</p>
<p>Pods change all the time, so nobody should have to know their addresses. In this lesson we'll give the API one stable address inside the cluster, see what's behind it, and then let customers reach it from the internet. By the end you'll also know the first command to run when "the Service doesn't work".</p>`,
    he: `<p>אפליקציית ה-web שלך צריכה לקרוא ל-<code>api</code>. אתה מוצא את ה-IP של אחד ה-Pods של <code>api</code>, כותב אותו בקונפיגורציה, והקריאה עובדת. למחרת מישהו עושה deploy לגרסה חדשה של ה-API, ואפליקציית ה-web מתחילה להיכשל. הכתובת שרשמת הייתה של Pod שכבר לא קיים.</p>
<p>Pods מתחלפים כל הזמן, ולכן אף אחד לא אמור להכיר את הכתובות שלהם. בשיעור הזה ניתן ל-API כתובת אחת יציבה בתוך ה-cluster, נראה מה עומד מאחוריה, ואז נאפשר ללקוחות להגיע אליו מהאינטרנט. בסוף גם תדע איזו פקודה להריץ ראשונה כש"ה-Service לא עובד".</p>`
  },
  analogy: {
    en: "Pods are waiters who keep changing shifts. You don't call a specific waiter's cellphone — you call the restaurant's front desk number (Service), and whoever is on shift and ready picks up. The receptionist at the mall entrance (Ingress) looks at which shop you asked for (host/path) and points you to the right restaurant's front desk.",
    he: "Pods הם מלצרים שכל הזמן מתחלפים במשמרות. אתה לא מתקשר לנייד של מלצר ספציפי – אתה מתקשר למספר של דלפק המסעדה (Service), ומי שבמשמרת ופנוי עונה. הפקיד בכניסה לקניון (Ingress) מסתכל לאיזו חנות ביקשת (host/path) ומפנה אותך לדלפק של המסעדה הנכונה."
  },
  sections: [
    {
      h: { en: "One stable address for changing Pods", he: "כתובת אחת יציבה ל-Pods שמתחלפים" },
      body: {
        en: `<p>The object that solves this is a <strong>Service</strong>. Here is one for our API. Look at the <code>selector</code>, and at the two different ports:</p>
<pre>apiVersion: v1
kind: Service
metadata:
  name: api
  namespace: shop
spec:
  selector:
    app: api            # any Ready Pod with this label
  ports:
  - port: 80            # the Service port clients use
    targetPort: 8080    # the container port</pre>
<p>There is no list of Pods here. The Service only says "any Pod with the label <code>app: api</code>", and this is called a <strong>label selector</strong>. Clients connect to port 80 of the Service, and the traffic arrives at port 8080 of a container.</p>
<p>Somebody has to turn the label into real addresses. The EndpointSlice controller keeps looking for Pods that match <em>and are Ready</em>, and writes their IPs into an object called EndpointSlice. On every node, kube-proxy turns that list into iptables or nftables rules. (Older clusters may use IPVS, which is deprecated since 1.35.) When a packet is sent to the Service's IP, the rules send it to one of the Pods. The choice is roughly random, and it's made once per connection.</p>
<p>This explains two behaviours you'll meet. A Pod that isn't Ready quietly disappears from the list and gets no traffic. And a typo in the selector gives you an empty list, so clients see "connection refused" with no other clue.</p>
<blockquote>⚠️ Production tip: when a Service doesn't work, always start with <code>kubectl get endpointslices -l kubernetes.io/service-name=api</code>. If the list is empty, the problem is your selector or your readiness, not the network.</blockquote>
<p>This Service can be reached only from inside the cluster. Is that always what we want?</p>`,
        he: `<p>האובייקט שפותר את זה הוא <strong>Service</strong>. הנה אחד ל-API שלנו. הסתכל על ה-<code>selector</code> ועל שני ה-ports השונים:</p>
<pre>apiVersion: v1
kind: Service
metadata:
  name: api
  namespace: shop
spec:
  selector:
    app: api            # any Ready Pod with this label
  ports:
  - port: 80            # the Service port clients use
    targetPort: 8080    # the container port</pre>
<p>אין כאן רשימה של Pods. ה-Service רק אומר "כל Pod עם ה-label <code>app: api</code>", ולזה קוראים <strong>label selector</strong>. הלקוחות מתחברים ל-port 80 של ה-Service, והתעבורה מגיעה ל-port 8080 של קונטיינר.</p>
<p>מישהו צריך להפוך את ה-label לכתובות אמיתיות. ה-EndpointSlice controller מחפש כל הזמן Pods שמתאימים <em>וגם Ready</em>, וכותב את ה-IPs שלהם באובייקט בשם EndpointSlice. על כל node, ה-kube-proxy הופך את הרשימה הזאת לחוקי iptables או nftables. (ב-clusters ישנים אפשר לפגוש גם IPVS, שהוא deprecated מגרסה 1.35.) כשפקטה נשלחת ל-IP של ה-Service, החוקים מעבירים אותה לאחד ה-Pods. הבחירה בערך אקראית, והיא נעשית פעם אחת לכל connection.</p>
<p>זה מסביר שתי התנהגויות שתפגוש. Pod שהוא לא Ready נעלם בשקט מהרשימה ולא מקבל תעבורה. וטעות הקלדה ב-selector נותנת רשימה ריקה, ואז הלקוחות רואים "connection refused" בלי שום רמז אחר.</p>
<blockquote>⚠️ טיפ לפרודקשן: כש-Service לא עובד, התחל תמיד עם <code>kubectl get endpointslices -l kubernetes.io/service-name=api</code>. אם הרשימה ריקה, הבעיה היא ב-selector או ב-readiness שלך, ולא ברשת.</blockquote>
<p>אל ה-Service הזה אפשר להגיע רק מתוך ה-cluster. האם זה תמיד מה שאנחנו רוצים?</p>`
      }
    },
    {
      h: { en: "Who should be able to reach it?", he: "מי צריך להגיע אליו?" },
      body: {
        en: `<p>The field that answers this question is the Service's <code>type</code>. Our example didn't set one, so it got the default, ClusterIP. These are the options:</p>
<table>
<tr><th>Type</th><th>Reachable from</th><th>Typical use</th></tr>
<tr><td>ClusterIP (default)</td><td>Inside the cluster only</td><td>Service-to-service calls</td></tr>
<tr><td>NodePort</td><td>Every node's IP on a port 30000-32767</td><td>Bare-metal, debugging, behind an external LB</td></tr>
<tr><td>LoadBalancer</td><td>A cloud LB with a public/private IP</td><td>Expose one service (TCP/UDP) directly</td></tr>
<tr><td>Headless (<code>clusterIP: None</code>)</td><td>DNS returns Pod IPs directly</td><td>StatefulSets, client-side LB, gRPC</td></tr>
<tr><td>ExternalName</td><td>DNS CNAME to an outside host</td><td>Alias for an external DB</td></tr>
</table>
<p>The first three are built on top of each other: a LoadBalancer Service also gets a NodePort and a ClusterIP. The other two are special. Headless skips the virtual IP and lets clients see the Pods themselves, and ExternalName is only a DNS alias.</p>
<p>It's tempting to make every Service a LoadBalancer, because then everything is reachable. Look at the bill first. On AWS each one creates an NLB, which costs roughly $16+ a month <em>each</em> before any traffic. With ten services that adds up quickly, and it's a big reason why Ingress exists. We'll get to it soon.</p>
<blockquote>💡 Real world: remember that the choice of Pod is made <em>per connection</em>. gRPC and HTTP/2 keep one connection open for a long time, so with a ClusterIP one Pod may get all the traffic of a client. The usual fixes are a headless Service with balancing on the client side, or a mesh or another L7 proxy.</blockquote>
<p>Whatever the type, the web app still needs to know what to write in its configuration.</p>`,
        he: `<p>השדה שעונה על השאלה הזאת הוא ה-<code>type</code> של ה-Service. בדוגמה שלנו לא הגדרנו אותו, ולכן קיבלנו את ברירת המחדל, ClusterIP. אלה האפשרויות:</p>
<table>
<tr><th>Type</th><th>נגיש מ...</th><th>שימוש נפוץ</th></tr>
<tr><td>ClusterIP (ברירת מחדל)</td><td>רק מתוך ה-cluster</td><td>קריאות בין services</td></tr>
<tr><td>NodePort</td><td>ה-IP של כל node על port בטווח 30000-32767</td><td>Bare-metal, דיבאג, מאחורי LB חיצוני</td></tr>
<tr><td>LoadBalancer</td><td>LB של הענן עם IP ציבורי/פרטי</td><td>לחשוף service אחד (TCP/UDP) ישירות</td></tr>
<tr><td>Headless (<code>clusterIP: None</code>)</td><td>DNS מחזיר IPs של Pods ישירות</td><td>StatefulSets, client-side LB, gRPC</td></tr>
<tr><td>ExternalName</td><td>DNS CNAME ל-host חיצוני</td><td>alias ל-DB חיצוני</td></tr>
</table>
<p>שלושת הראשונים בנויים זה על זה: Service מסוג LoadBalancer מקבל גם NodePort וגם ClusterIP. שני האחרים מיוחדים. Headless מוותר על ה-IP הווירטואלי ונותן ללקוחות לראות את ה-Pods עצמם, ו-ExternalName הוא רק alias ב-DNS.</p>
<p>מפתה להגדיר כל Service כ-LoadBalancer, כי אז אפשר להגיע להכול. קודם הסתכל על החשבון. ב-AWS כל אחד כזה מקים NLB, שעולה בערך $16 לחודש ומעלה, <em>לכל אחד</em>, עוד לפני תעבורה. עם עשרה services זה מצטבר מהר, וזאת סיבה מרכזית לכך שקיים Ingress. עוד מעט נגיע אליו.</p>
<blockquote>💡 מהשטח: זכור שהבחירה ב-Pod נעשית <em>לפי connection</em>. gRPC ו-HTTP/2 מחזיקים connection אחד פתוח לאורך זמן, ולכן עם ClusterIP ייתכן ש-Pod אחד יקבל את כל התעבורה של לקוח. הפתרונות המקובלים הם headless Service עם איזון בצד הלקוח, או mesh או L7 proxy אחר.</blockquote>
<p>בכל אחד מהסוגים, אפליקציית ה-web עדיין צריכה לדעת מה לכתוב בקונפיגורציה שלה.</p>`
      }
    },
    {
      h: { en: "Calling a Service by its name", he: "לקרוא ל-Service בשמו" },
      body: {
        en: `<p>It should write a name. The cluster has its own DNS server, CoreDNS, and it gives every Service a name of the form <code>service.namespace.svc.cluster.local</code>. If our Service <code>api</code> is in the namespace <code>shop</code>, you can call it in three ways:</p>
<ul>
<li><code>api</code> works from Pods in the <em>same</em> namespace.</li>
<li><code>api.shop</code> works from any namespace.</li>
<li><code>api.shop.svc.cluster.local</code> is the full name (FQDN), and it works everywhere.</li>
</ul>
<p>With a headless Service in front of a StatefulSet, each Pod gets a record of its own as well, for example <code>postgres-0.postgres.db.svc.cluster.local</code>.</p>
<p>How can the short name work? Look inside <code>/etc/resolv.conf</code> in any Pod. It has a <code>search</code> list (<code>shop.svc.cluster.local svc.cluster.local cluster.local</code>) and the option <code>ndots:5</code>. Together they mean: if a name has fewer than 5 dots, try it with each of these endings first.</p>
<p>That's convenient for <code>api</code>, and wasteful for the outside world. <code>api.stripe.com</code> has only two dots, so it can cause several failed lookups before the real one.</p>
<blockquote>⚠️ Production tip: for external names you call very often, add a dot at the end (<code>api.stripe.com.</code>), or lower <code>ndots</code> through <code>dnsConfig</code>. Teams have cut the load on CoreDNS several-fold this way.</blockquote>
<p>The web app can now find the API. Our customers still can't.</p>`,
        he: `<p>היא צריכה לכתוב שם. ל-cluster יש שרת DNS משלו, CoreDNS, והוא נותן לכל Service שם במבנה <code>service.namespace.svc.cluster.local</code>. אם ה-Service שלנו, <code>api</code>, נמצא ב-namespace בשם <code>shop</code>, אפשר לקרוא לו בשלוש דרכים:</p>
<ul>
<li><code>api</code> עובד מ-Pods <em>באותו</em> namespace.</li>
<li><code>api.shop</code> עובד מכל namespace.</li>
<li><code>api.shop.svc.cluster.local</code> הוא השם המלא (FQDN), והוא עובד מכל מקום.</li>
</ul>
<p>כשיש headless Service לפני StatefulSet, גם כל Pod מקבל רשומה משלו, למשל <code>postgres-0.postgres.db.svc.cluster.local</code>.</p>
<p>איך השם הקצר עובד? הצץ בקובץ <code>/etc/resolv.conf</code> בתוך Pod כלשהו. יש בו רשימת <code>search</code> (<code>shop.svc.cluster.local svc.cluster.local cluster.local</code>) ואת האפשרות <code>ndots:5</code>. ביחד הם אומרים: אם בשם יש פחות מ-5 נקודות, נסה אותו קודם עם כל אחת מהסיומות האלה.</p>
<p>זה נוח בשביל <code>api</code>, ובזבזני כלפי העולם שבחוץ. ב-<code>api.stripe.com</code> יש רק שתי נקודות, ולכן הוא יכול לגרום לכמה lookups כושלים לפני האמיתי.</p>
<blockquote>⚠️ טיפ לפרודקשן: לשמות חיצוניים שאתה קורא להם הרבה, הוסף נקודה בסוף (<code>api.stripe.com.</code>), או הורד את <code>ndots</code> דרך <code>dnsConfig</code>. צוותים הורידו ככה את העומס על CoreDNS פי כמה.</blockquote>
<p>אפליקציית ה-web כבר מוצאת את ה-API. הלקוחות שלנו עדיין לא.</p>`
      }
    },
    {
      h: { en: "Letting the internet in through one door", he: "להכניס את האינטרנט דרך דלת אחת" },
      body: {
        en: `<p>For customers we want one public address, HTTPS, and a way to send <code>/api</code> to one Service and everything else to another. That is what an <strong>Ingress</strong> describes. It works at L7, so it can route by host and path, and it can end the TLS connection (TLS termination):</p>
<pre>apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: shop
spec:
  ingressClassName: nginx
  tls:
  - hosts: [shop.example.com]
    secretName: shop-tls
  rules:
  - host: shop.example.com
    http:
      paths:
      - path: /api
        pathType: Prefix
        backend: { service: { name: api, port: { number: 80 } } }
      - path: /
        pathType: Prefix
        backend: { service: { name: web, port: { number: 80 } } }</pre>
<p>Read the rules from the bottom up. For <code>shop.example.com</code>, any path goes to the Service <code>web</code>, except for paths that start with <code>/api</code>, which go to the Service <code>api</code>. The certificate comes from the Secret <code>shop-tls</code>.</p>
<p>Here is the part that surprises people: on its own, this object does <strong>nothing</strong>. It's only a set of rules, and something must read them. That something is an <strong>ingress controller</strong>, such as Traefik, HAProxy, or the AWS Load Balancer Controller, which creates an ALB. In many clusters you'll still find ingress-nginx, but it was retired in March 2026 and no longer gets security fixes, so don't pick it for a new cluster. The controller watches Ingress objects and configures a real proxy. Teams usually add cert-manager, which gets Let's Encrypt certificates automatically.</p>
<p>There is also a newer and more expressive successor, the <strong>Gateway API</strong> (GatewayClass → Gateway → HTTPRoute). It separates roles: the platform team owns the Gateway, and app teams own their routes. It also supports matching by headers, splitting traffic by weight for canary releases, and TCP/gRPC routes, without annotations that work with one vendor only.</p>
<p>Now follow one request from a customer. It reaches a single cloud load balancer, then the ingress controller, then the Service <code>api</code>, and finally a Pod that is Ready right now. If somebody deploys the API tomorrow, nobody has to change an address.</p>
<blockquote>💡 What to remember: labels choose the Pods, EndpointSlices list them, kube-proxy routes to them and DNS gives them a name. An Ingress puts many Services behind one door, but only if a controller is there to open it.</blockquote>
<p>Everything here depended on Pods being Ready, so continue with <a href="#/lesson/k8s-probes">probes and graceful shutdown</a>. If you want to know more about how traffic is divided, see <a href="#/lesson/net-load-balancing">load balancing</a>.</p>`,
        he: `<p>ללקוחות אנחנו רוצים כתובת ציבורית אחת, HTTPS, ודרך לשלוח את <code>/api</code> ל-Service אחד ואת כל השאר ל-Service אחר. את זה מתאר <strong>Ingress</strong>. הוא עובד ב-L7, ולכן יכול לנתב לפי host ו-path, וגם לסיים את חיבור ה-TLS (TLS termination):</p>
<pre>apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: shop
spec:
  ingressClassName: nginx
  tls:
  - hosts: [shop.example.com]
    secretName: shop-tls
  rules:
  - host: shop.example.com
    http:
      paths:
      - path: /api
        pathType: Prefix
        backend: { service: { name: api, port: { number: 80 } } }
      - path: /
        pathType: Prefix
        backend: { service: { name: web, port: { number: 80 } } }</pre>
<p>קרא את החוקים מלמטה למעלה. עבור <code>shop.example.com</code>, כל path הולך ל-Service בשם <code>web</code>, חוץ מ-paths שמתחילים ב-<code>/api</code>, שהולכים ל-Service בשם <code>api</code>. התעודה מגיעה מה-Secret בשם <code>shop-tls</code>.</p>
<p>והנה החלק שמפתיע אנשים: האובייקט הזה לבדו לא עושה <strong>כלום</strong>. הוא רק אוסף חוקים, ומישהו צריך לקרוא אותם. המישהו הזה הוא <strong>ingress controller</strong>, למשל Traefik, HAProxy או AWS Load Balancer Controller, שמקים ALB. בהרבה clusters עדיין תמצא את ingress-nginx, אבל הוא יצא לגמלאות במרץ 2026 וכבר לא מקבל תיקוני אבטחה, אז אל תבחר בו ל-cluster חדש. ה-controller עוקב אחרי אובייקטי Ingress ומגדיר proxy אמיתי. בדרך כלל מוסיפים לו את cert-manager, שמביא תעודות של Let's Encrypt אוטומטית.</p>
<p>יש גם יורש חדש ועשיר יותר, ה-<strong>Gateway API</strong> (GatewayClass ← Gateway ← HTTPRoute). הוא מפריד תפקידים: צוות הפלטפורמה מחזיק את ה-Gateway, וצוותי האפליקציה מחזיקים את ה-routes שלהם. הוא תומך גם בהתאמה לפי headers, בפיצול תעבורה לפי משקל ל-canary, וב-routes ל-TCP/gRPC, בלי annotations שמתאימים רק לספק אחד.</p>
<p>עכשיו לווה בקשה אחת של לקוח. היא מגיעה ל-load balancer יחיד בענן, משם ל-ingress controller, אחר כך ל-Service בשם <code>api</code>, ולבסוף ל-Pod שהוא Ready ברגע זה. אם מישהו יעשה מחר deploy ל-API, אף אחד לא יצטרך לשנות כתובת.</p>
<blockquote>💡 מה לזכור: labels בוחרים את ה-Pods, ה-EndpointSlices מונים אותם, kube-proxy מנתב אליהם ו-DNS נותן להם שם. ה-Ingress שם הרבה Services מאחורי דלת אחת, אבל רק אם יש controller שיפתח אותה.</blockquote>
<p>הכול כאן היה תלוי בכך שה-Pods יהיו Ready, אז המשך אל השיעור על <a href="#/lesson/k8s-probes">probes ו-graceful shutdown</a>. אם אתה רוצה לדעת יותר על חלוקת תעבורה, קרא את השיעור על <a href="#/lesson/net-load-balancing">איזון עומסים</a>.</p>`
      }
    }
  ],
  diagram: `Internet
   |
 [Cloud LB]   (one LB, for the ingress controller's Service type=LoadBalancer)
   |
 [ingress controller pods]   host/path rules from Ingress objects
   |-- /api --> Service api (ClusterIP 10.96.12.5) --> EndpointSlice --> pods 10.244.1.7, 10.244.2.9
   '-- /    --> Service web (ClusterIP 10.96.40.2) --> pod 10.244.3.4
 inside the cluster:  curl http://api.shop.svc.cluster.local`,
  handsOn: [
    { cmd: "kubectl expose deploy api --port=80 --target-port=8080", what: { en: "Create a ClusterIP Service for an existing Deployment.", he: "ליצור ClusterIP Service ל-Deployment קיים." } },
    { cmd: "kubectl get endpointslices -l kubernetes.io/service-name=api", what: { en: "Which Pod IPs are actually behind the Service right now.", he: "אילו IPs של Pods באמת יושבים מאחורי ה-Service כרגע." } },
    { cmd: "kubectl run -it --rm dns --image=busybox:1.36 --restart=Never -- nslookup api.shop.svc.cluster.local", what: { en: "Test cluster DNS from a throwaway Pod.", he: "לבדוק את ה-DNS של ה-cluster מ-Pod זמני." } },
    { cmd: "kubectl port-forward svc/api 8080:80", what: { en: "Reach a ClusterIP Service from your laptop without exposing it.", he: "להגיע ל-ClusterIP Service מהלפטופ בלי לחשוף אותו." } },
    { cmd: "kubectl get ingress -A && kubectl get ingressclass", what: { en: "List Ingress rules and which controllers are installed.", he: "לראות את חוקי ה-Ingress ואילו controllers מותקנים." } }
  ],
  mnemonic: {
    en: "\"Labels pick, Endpoints list, Proxy routes, DNS names.\" Types grow outward like rings: ClusterIP ⊂ NodePort ⊂ LoadBalancer. Ingress = one LB, many apps.",
    he: "\"Labels בוחרים, Endpoints מונים, Proxy מנתב, DNS נותן שם.\" הסוגים גדלים כמו טבעות: ClusterIP ⊂ NodePort ⊂ LoadBalancer. Ingress = LB אחד, הרבה אפליקציות."
  },
  pitfalls: [
    { en: "Selector/label mismatch (app: api vs app: api-server). The Service exists, DNS resolves, but endpoints are empty → connection refused.", he: "חוסר התאמה בין selector ל-label (app: api מול app: api-server). ה-Service קיים, ה-DNS עובד, אבל ה-endpoints ריקים ← connection refused." },
    { en: "Confusing port and targetPort: clients use port, Pods listen on targetPort. Swapping them is a classic 'works in docker, fails in k8s'.", he: "לבלבל בין port ל-targetPort: לקוחות משתמשים ב-port, ה-Pods מאזינים על targetPort. להחליף ביניהם זה 'עובד ב-docker, נופל ב-k8s' קלאסי." },
    { en: "Creating an Ingress without an ingress controller installed — the object is accepted and nothing happens. Check ingressClassName.", he: "ליצור Ingress בלי ingress controller מותקן – האובייקט מתקבל ושום דבר לא קורה. תבדוק את ingressClassName." },
    { en: "One LoadBalancer Service per microservice: a pile of cloud LBs and a fat bill. Consolidate behind one ingress/gateway.", he: "LoadBalancer Service לכל microservice: ערימה של LBs בענן וחשבון שמן. לאחד מאחורי ingress/gateway אחד." }
  ],
  interview: [
    {
      q: { en: "How does traffic sent to a ClusterIP actually reach a Pod?", he: "איך תעבורה שנשלחת ל-ClusterIP מגיעה בפועל ל-Pod?" },
      a: { en: "The ClusterIP is virtual — no interface owns it. kube-proxy (or eBPF in Cilium) on every node installs rules that DNAT packets for ClusterIP:port to one of the Ready Pod IPs listed in the EndpointSlices. The CNI then routes the packet to that Pod, possibly on another node.", he: "ה-ClusterIP וירטואלי – אף interface לא מחזיק אותו. kube-proxy (או eBPF ב-Cilium) בכל node מתקין חוקים שעושים DNAT לפקטות של ClusterIP:port לאחד מה-IPs של Pods שהם Ready ב-EndpointSlices. ואז ה-CNI מנתב את הפקטה ל-Pod, אולי על node אחר." }
    },
    {
      q: { en: "Ingress vs LoadBalancer Service — when do you use each?", he: "Ingress מול LoadBalancer Service – מתי כל אחד?" },
      a: { en: "LoadBalancer for L4 (raw TCP/UDP, e.g. a database proxy, MQTT) or a single service. Ingress/Gateway for HTTP(S) when you want many services behind one LB with host/path routing, TLS termination, and cheaper infra.", he: "LoadBalancer ל-L4 (TCP/UDP גולמי, למשל DB proxy או MQTT) או ל-service בודד. Ingress/Gateway ל-HTTP(S) כשרוצים הרבה services מאחורי LB אחד עם ניתוב host/path, TLS termination ותשתית זולה יותר." }
    }
  ],
  quiz: [
    {
      q: { en: "A Pod in namespace 'web' needs Service 'orders' in namespace 'billing'. Which name works?", he: "Pod ב-namespace 'web' צריך את Service 'orders' ב-namespace 'billing'. איזה שם עובד?" },
      options: [
        { en: "orders", he: "orders" },
        { en: "orders.billing", he: "orders.billing" },
        { en: "billing.orders.cluster", he: "billing.orders.cluster" },
        { en: "orders.web.svc.cluster.local", he: "orders.web.svc.cluster.local" }
      ],
      answer: 1,
      explain: { en: "The short name 'orders' only resolves within the same namespace. orders.billing (or the full orders.billing.svc.cluster.local) works across namespaces.", he: "השם הקצר 'orders' עובד רק באותו namespace. orders.billing (או ה-FQDN המלא orders.billing.svc.cluster.local) עובד בין namespaces." }
    },
    {
      q: { en: "A Service resolves in DNS but every request gets 'connection refused'. Its endpoints list is empty. Most likely cause?", he: "Service נפתר ב-DNS אבל כל בקשה מקבלת 'connection refused'. רשימת ה-endpoints ריקה. הסיבה הסבירה?" },
      options: [
        { en: "CoreDNS is down", he: "CoreDNS נפל" },
        { en: "The cloud load balancer isn't provisioned yet", he: "ה-load balancer בענן עוד לא הוקם" },
        { en: "The selector doesn't match Pod labels, or no Pod is Ready", he: "ה-selector לא תואם ל-labels של ה-Pods, או שאין Pod שהוא Ready" },
        { en: "kube-proxy uses IPVS instead of iptables", he: "kube-proxy משתמש ב-IPVS במקום iptables" }
      ],
      answer: 2,
      explain: { en: "Endpoints only include Ready Pods matching the selector. Working DNS rules out CoreDNS; a ClusterIP doesn't need a cloud LB.", he: "Endpoints כוללים רק Pods שהם Ready ותואמים ל-selector. DNS שעובד שולל את CoreDNS; ול-ClusterIP לא צריך LB בענן." }
    },
    {
      q: { en: "You created an Ingress, but nothing routes and kubectl get ingress shows no ADDRESS. What's missing?", he: "יצרת Ingress אבל שום דבר לא מנותב ו-kubectl get ingress לא מראה ADDRESS. מה חסר?" },
      options: [
        { en: "A running ingress controller matching the ingressClassName", he: "ingress controller רץ שתואם ל-ingressClassName" },
        { en: "A NodePort on every backend Service", he: "NodePort על כל Service מאחור" },
        { en: "A headless Service", he: "Headless Service" },
        { en: "A restart of the API server", he: "Restart ל-API server" }
      ],
      answer: 0,
      explain: { en: "Ingress is just config. A controller (Traefik, HAProxy, ALB controller...) must watch it and program a real proxy, which then fills in ADDRESS.", he: "Ingress זה רק קונפיגורציה. Controller (Traefik, HAProxy, ALB controller...) צריך לעקוב אחריו ולתכנת proxy אמיתי, ורק אז ה-ADDRESS מתמלא." }
    },
    {
      q: { en: "Your gRPC clients all hit one Pod even though the Service has 5 endpoints. Why?", he: "כל לקוחות ה-gRPC פוגעים ב-Pod אחד למרות שיש ל-Service חמישה endpoints. למה?" },
      options: [
        { en: "gRPC doesn't support Kubernetes Services", he: "gRPC לא תומך ב-Kubernetes Services" },
        { en: "The other 4 Pods are failing liveness", he: "4 ה-Pods האחרים נכשלים ב-liveness" },
        { en: "ClusterIP uses DNS round robin, which gets cached", he: "ClusterIP משתמש ב-DNS round robin שנשמר ב-cache" },
        { en: "ClusterIP balances per TCP connection, and gRPC reuses one long-lived HTTP/2 connection", he: "ClusterIP מאזן לפי TCP connection, ו-gRPC משתמש ב-connection אחד ארוך של HTTP/2" }
      ],
      answer: 3,
      explain: { en: "L4 balancing picks a backend once per connection. Use a headless Service + client-side LB, or an L7 proxy/mesh that balances per request.", he: "איזון ב-L4 בוחר backend פעם אחת לכל connection. משתמשים ב-headless Service + LB בצד הלקוח, או ב-L7 proxy/mesh שמאזן לפי בקשה." }
    }
  ],
  related: ["net-load-balancing", "k8s-pods", "k8s-probes", "k8s-namespaces-rbac"]
});

// ---------------------------------------------------------------------------
// 5. ConfigMaps & Secrets
// ---------------------------------------------------------------------------
INFRA.lessons.push({
  id: "k8s-config",
  track: "kubernetes",
  order: 5,
  icon: "🔐",
  level: 2,
  minutes: 12,
  title: { en: "ConfigMaps & Secrets", he: "ConfigMaps ו-Secrets" },
  tldr: {
    en: "Keep config out of the image: ConfigMaps for plain settings, Secrets for sensitive ones — and remember Secrets are base64-encoded, not encrypted.",
    he: "מוציאים קונפיגורציה מה-image: ConfigMaps להגדרות רגילות, Secrets לרגישות – וזוכרים ש-Secrets הם base64, לא הצפנה."
  },
  intro: {
    en: `<p>During a security review, somebody opens the team's Git repository and finds a file called <code>secret.yaml</code>. "It's fine," says the developer, "the password isn't readable, look: <code>c3VwZXJzZWNyZXQ=</code>." The reviewer copies the string, runs one short command, and reads out the production database password.</p>
<p>This lesson is about the things that differ between environments: log levels, addresses and passwords. We'll see how to keep them out of the image, how they reach the app, and why some changes don't arrive until you restart. By the end you'll know what that developer misunderstood, and where the password should have been.</p>`,
    he: `<p>בסקירת אבטחה מישהו פותח את ה-repo של הצוות ב-Git ומוצא קובץ בשם <code>secret.yaml</code>. "זה בסדר", אומר המפתח, "אי אפשר לקרוא את הסיסמה, תראה: <code>c3VwZXJzZWNyZXQ=</code>". הבודק מעתיק את המחרוזת, מריץ פקודה קצרה אחת, ומקריא בקול את הסיסמה של ה-DB בפרודקשן.</p>
<p>השיעור הזה עוסק בדברים ששונים בין סביבות: רמת הלוגים, כתובות וסיסמאות. נראה איך משאירים אותם מחוץ ל-image, איך הם מגיעים לאפליקציה, ולמה חלק מהשינויים לא מגיעים עד שעושים restart. בסוף תדע מה המפתח הזה לא הבין, ואיפה הסיסמה הייתה צריכה להיות.</p>`
  },
  analogy: {
    en: "The same restaurant franchise runs in Tel Aviv and Eilat with an identical kitchen (the image). What changes per branch is the laminated sheet on the wall: opening hours, local supplier phone (ConfigMap) — and the safe code (Secret). Writing the safe code in a different font (base64) doesn't make it secret; you need a real safe (encryption at rest, RBAC, a vault).",
    he: "אותה רשת מסעדות פועלת בתל אביב ובאילת עם מטבח זהה (ה-image). מה שמשתנה בין סניפים זה הדף המנוילן על הקיר: שעות פתיחה, טלפון של ספק מקומי (ConfigMap) – וקוד הכספת (Secret). לכתוב את קוד הכספת בפונט אחר (base64) לא הופך אותו לסודי; צריך כספת אמיתית (encryption at rest, RBAC, vault)."
  },
  sections: [
    {
      h: { en: "One image, different settings", he: "אותו image, הגדרות שונות" },
      body: {
        en: `<p>Let's begin with settings that aren't secret. The 12-factor rule says: build the image <strong>once</strong>, move the same digest from dev to staging to prod, and give it the settings of each environment when it runs. Then the thing you tested is the thing you ship.</p>
<p>In Kubernetes, those settings live in a <strong>ConfigMap</strong>. It can hold single values, and it can also hold a whole file:</p>
<pre>apiVersion: v1
kind: ConfigMap
metadata:
  name: api-config
data:
  LOG_LEVEL: "info"
  FEATURE_NEW_CHECKOUT: "true"
  app.yaml: |
    cache:
      ttlSeconds: 300
    upstream: http://orders.billing</pre>
<p><code>LOG_LEVEL</code> is a simple value, and <code>app.yaml</code> is a complete file under one key. The values are always strings, so put quotes around <code>"true"</code> and <code>"8080"</code>, otherwise YAML will read them as something else.</p>
<p>You don't have to write it by hand. This command builds the same kind of object from a file and a value: <code>kubectl create configmap api-config --from-file=app.yaml --from-literal=LOG_LEVEL=info</code>.</p>
<p>There's one limit to know. A ConfigMap is stored in etcd, so it is capped at <strong>1 MiB</strong>. It's meant for configuration, not for your 40 MB ML model.</p>
<blockquote>💡 Real world: if a ConfigMap or Secret never changes, set <code>immutable: true</code> on it. The kubelet stops watching it, which noticeably reduces the load on the API server in clusters with thousands of Pods. As a bonus, nobody can "quickly edit" production config by accident.</blockquote>
<p>The settings are in the cluster now, but the app hasn't seen them yet.</p>`,
        he: `<p>נתחיל מהגדרות שהן לא סודיות. הכלל של 12-factor אומר: בונים את ה-image <strong>פעם אחת</strong>, מקדמים את אותו digest מ-dev ל-staging ל-prod, ונותנים לו את ההגדרות של כל סביבה בזמן ריצה. כך מה שבדקת הוא מה שאתה משחרר.</p>
<p>ב-Kubernetes ההגדרות האלה יושבות ב-<strong>ConfigMap</strong>. הוא יכול להחזיק ערכים בודדים, וגם קובץ שלם:</p>
<pre>apiVersion: v1
kind: ConfigMap
metadata:
  name: api-config
data:
  LOG_LEVEL: "info"
  FEATURE_NEW_CHECKOUT: "true"
  app.yaml: |
    cache:
      ttlSeconds: 300
    upstream: http://orders.billing</pre>
<p><code>LOG_LEVEL</code> הוא ערך פשוט, ו-<code>app.yaml</code> הוא קובץ שלם מתחת ל-key אחד. הערכים הם תמיד strings, ולכן שים מרכאות סביב <code>"true"</code> ו-<code>"8080"</code>, אחרת YAML יקרא אותם כמשהו אחר.</p>
<p>לא חייבים לכתוב אותו ידנית. הפקודה הזאת בונה אובייקט כזה מקובץ ומערך: <code>kubectl create configmap api-config --from-file=app.yaml --from-literal=LOG_LEVEL=info</code>.</p>
<p>יש מגבלה אחת שכדאי להכיר. ה-ConfigMap נשמר ב-etcd, ולכן הוא מוגבל ל-<strong>1 MiB</strong>. הוא נועד לקונפיגורציה, לא למודל ML של 40 MB.</p>
<blockquote>💡 מהשטח: אם ConfigMap או Secret אף פעם לא משתנים, הגדר בהם <code>immutable: true</code>. ה-kubelet מפסיק לעשות להם watch, וזה מוריד משמעותית את העומס על ה-API server ב-clusters עם אלפי Pods. ועל הדרך, אף אחד לא יכול "לערוך מהר" config של פרודקשן בטעות.</blockquote>
<p>ההגדרות כבר ב-cluster, אבל האפליקציה עוד לא ראתה אותן.</p>`
      }
    },
    {
      h: { en: "Two ways into the container", he: "שתי דרכים לתוך הקונטיינר" },
      body: {
        en: `<p>A ConfigMap or Secret can reach the app as environment variables, or as files in a mounted volume. This Pod uses both. Try to find each one:</p>
<pre>spec:
  containers:
  - name: api
    image: myorg/api:2.4.1
    envFrom:
    - configMapRef: { name: api-config }       # every key -> env var
    env:
    - name: DB_PASSWORD
      valueFrom:
        secretKeyRef: { name: db-creds, key: password }
    volumeMounts:
    - name: cfg
      mountPath: /etc/api                      # app.yaml appears here
      readOnly: true
  volumes:
  - name: cfg
    configMap: { name: api-config }</pre>
<p><code>envFrom</code> turns every key of the ConfigMap into an environment variable. The <code>env</code> entry takes one key from a Secret and calls it <code>DB_PASSWORD</code>. And the volume makes <code>app.yaml</code> appear as a real file in <code>/etc/api</code>.</p>
<p>The choice between them matters mostly when something changes, or leaks:</p>
<table>
<tr><th></th><th>Env vars</th><th>Mounted volume</th></tr>
<tr><td>Updates when ConfigMap changes</td><td>No — only on Pod restart</td><td>Yes, eventually (~1 min kubelet sync), unless <code>subPath</code></td></tr>
<tr><td>Good for</td><td>Simple flags, 12-factor apps</td><td>Config files, certs, hot reload</td></tr>
<tr><td>Leak risk</td><td>Higher: crash dumps, <code>/proc/PID/environ</code>, child processes</td><td>Lower (tmpfs for Secrets)</td></tr>
</table>
<p>The first row causes the most confusion. Environment variables are set when a process starts, and nobody can change them from outside afterwards. So you edit the ConfigMap, the app keeps the old value, and it looks as if Kubernetes ignored you. A mounted file does update after about a minute, but the app still has to read it again.</p>
<blockquote>⚠️ Production tip: a common trick is to make a config change start a rollout by itself. You put a checksum of the config in an annotation of the Pod template, for example in Helm: <code>checksum/config: {{ include (print $.Template.BasePath "/configmap.yaml") . | sha256sum }}</code>. When the config changes, the hash changes, the template is different, and new Pods are created.</blockquote>
<p>We've just used a Secret as if it were a ConfigMap with another name. Is it any safer?</p>`,
        he: `<p>ConfigMap או Secret יכולים להגיע לאפליקציה כמשתני סביבה (env vars), או כקבצים ב-volume שעושים לו mount. ה-Pod הזה משתמש בשתי הדרכים. נסה למצוא כל אחת:</p>
<pre>spec:
  containers:
  - name: api
    image: myorg/api:2.4.1
    envFrom:
    - configMapRef: { name: api-config }       # every key -> env var
    env:
    - name: DB_PASSWORD
      valueFrom:
        secretKeyRef: { name: db-creds, key: password }
    volumeMounts:
    - name: cfg
      mountPath: /etc/api                      # app.yaml appears here
      readOnly: true
  volumes:
  - name: cfg
    configMap: { name: api-config }</pre>
<p><code>envFrom</code> הופך כל key של ה-ConfigMap למשתנה סביבה. השורה ב-<code>env</code> לוקחת key אחד מתוך Secret וקוראת לו <code>DB_PASSWORD</code>. וה-volume גורם ל-<code>app.yaml</code> להופיע כקובץ אמיתי בתיקייה <code>/etc/api</code>.</p>
<p>הבחירה ביניהם חשובה בעיקר כשמשהו משתנה, או דולף:</p>
<table>
<tr><th></th><th>Env vars</th><th>Volume ב-mount</th></tr>
<tr><td>מתעדכן כשה-ConfigMap משתנה</td><td>לא – רק ב-restart של ה-Pod</td><td>כן, בסוף (כדקה, sync של kubelet), אלא אם יש <code>subPath</code></td></tr>
<tr><td>טוב ל...</td><td>flags פשוטים, אפליקציות 12-factor</td><td>קבצי קונפיג, תעודות, hot reload</td></tr>
<tr><td>סיכון דליפה</td><td>גבוה יותר: crash dumps, <code>/proc/PID/environ</code>, תהליכי בן</td><td>נמוך יותר (tmpfs ל-Secrets)</td></tr>
</table>
<p>השורה הראשונה היא זאת שמבלבלת הכי הרבה. משתני סביבה נקבעים כשתהליך עולה, ואחר כך אי אפשר לשנות אותם מבחוץ. אז אתה עורך את ה-ConfigMap, האפליקציה נשארת עם הערך הישן, ונראה כאילו Kubernetes התעלם ממך. קובץ ב-mount כן מתעדכן אחרי בערך דקה, אבל האפליקציה עדיין צריכה לקרוא אותו שוב.</p>
<blockquote>⚠️ טיפ לפרודקשן: טריק נפוץ הוא לגרום לשינוי ב-config להתחיל rollout לבד. שמים checksum של ה-config ב-annotation של ה-Pod template, למשל ב-Helm: <code>checksum/config: {{ include (print $.Template.BasePath "/configmap.yaml") . | sha256sum }}</code>. כשה-config משתנה, ה-hash משתנה, ה-template שונה, ונוצרים Pods חדשים.</blockquote>
<p>הרגע השתמשנו ב-Secret כאילו הוא ConfigMap עם שם אחר. האם הוא בטוח יותר?</p>`
      }
    },
    {
      h: { en: "What base64 does, and what it doesn't", he: "מה base64 עושה, ומה לא" },
      body: {
        en: `<p>Here is the file from the security review, more or less:</p>
<pre>apiVersion: v1
kind: Secret
metadata: { name: db-creds }
type: Opaque
data:
  password: c3VwZXJzZWNyZXQ=   # echo -n supersecret | base64
# or use stringData: { password: supersecret } and let k8s encode it</pre>
<p>And here is the short command that the reviewer ran: <code>echo c3VwZXJzZWNyZXQ= | base64 -d</code>. It needs no key and no password, so anyone can do it. Base64 is an <strong>encoding</strong>, not protection. It's there because a Secret may hold binary data, such as a certificate or a keystore, and binary data has to fit into JSON.</p>
<p>So what does protect a Secret? Three things, and you control two of them.</p>
<p>The first is <strong>encryption at rest</strong>, which means that etcd stores the value encrypted. It's configured with an EncryptionConfiguration and a KMS provider. Managed clouds offer it as an option, so check that it's turned on.</p>
<p>The second is <strong>RBAC</strong>. A user with <code>get</code> or <code>list</code> on secrets can, in effect, read all the passwords. Less obviously, anyone who can create a Pod in a namespace can mount any Secret of that namespace and read it from inside.</p>
<p>The third you get for free: the kubelet mounts Secret volumes on <strong>tmpfs</strong>, which lives in RAM and never on the node's disk.</p>
<blockquote>⚠️ Production tip: never commit a Secret manifest to Git. Base64 in a public repo is a plaintext password in a public repo, and bots scan GitHub for leaked credentials within minutes.</blockquote>
<p>But the rest of our YAML does live in Git. How does the password get to the cluster, then?</p>`,
        he: `<p>זה פחות או יותר הקובץ מסקירת האבטחה:</p>
<pre>apiVersion: v1
kind: Secret
metadata: { name: db-creds }
type: Opaque
data:
  password: c3VwZXJzZWNyZXQ=   # echo -n supersecret | base64
# or use stringData: { password: supersecret } and let k8s encode it</pre>
<p>וזאת הפקודה הקצרה שהבודק הריץ: <code>echo c3VwZXJzZWNyZXQ= | base64 -d</code>. היא לא צריכה מפתח או סיסמה, ולכן כל אחד יכול להריץ אותה. Base64 הוא <strong>קידוד</strong>, לא הגנה. הוא נמצא שם כי Secret יכול להחזיק מידע בינארי, כמו תעודה או keystore, ומידע בינארי צריך להיכנס ל-JSON.</p>
<p>אז מה כן מגן על Secret? שלושה דברים, ושניים מהם בשליטתך.</p>
<p>הראשון הוא <strong>encryption at rest</strong>, כלומר etcd שומר את הערך מוצפן. מגדירים את זה עם EncryptionConfiguration ו-KMS provider. בעננים מנוהלים זאת אופציה, אז ודא שהיא דלוקה.</p>
<p>השני הוא <strong>RBAC</strong>. מי שיש לו <code>get</code> או <code>list</code> על secrets יכול בפועל לקרוא את כל הסיסמאות. ומה שפחות ברור: כל מי שיכול ליצור Pod ב-namespace יכול לעשות mount לכל Secret שם, ולקרוא אותו מבפנים.</p>
<p>את השלישי אתה מקבל בחינם: ה-kubelet עושה mount ל-Secret volumes על <strong>tmpfs</strong>, שנמצא ב-RAM ואף פעם לא על הדיסק של ה-node.</p>
<blockquote>⚠️ טיפ לפרודקשן: אף פעם אל תעשה commit ל-Secret manifest ב-Git. Base64 ב-repo ציבורי הוא סיסמה גלויה ב-repo ציבורי, ובוטים שסורקים את GitHub מוצאים credentials שדלפו תוך דקות.</blockquote>
<p>אבל שאר ה-YAML שלנו כן נמצא ב-Git. אז איך הסיסמה מגיעה ל-cluster?</p>`
      }
    },
    {
      h: { en: "Where the password should have been", he: "איפה הסיסמה הייתה צריכה להיות" },
      body: {
        en: `<p>In most production systems, the password lives in a dedicated vault: AWS Secrets Manager, GCP Secret Manager, Azure Key Vault or HashiCorp Vault. A vault gives you audit logs, rotation and fine-grained IAM. What remains is to connect it to Kubernetes, and there are four common ways.</p>
<p><strong>External Secrets Operator (ESO)</strong> copies values from the vault into ordinary Secrets. You write an <code>ExternalSecret</code> object that says "sync the key prod/db/password from AWS into the Secret db-creds, and refresh it every 1h". Git holds only this reference, so it's safe to commit.</p>
<p><strong>Secrets Store CSI Driver</strong> mounts the values straight from the vault as files. A Kubernetes Secret doesn't have to exist at all.</p>
<p><strong>Sealed Secrets</strong> (from Bitnami) and <strong>SOPS</strong> take the opposite approach: the Secret does live in Git, but encrypted. Only the controller inside the cluster, or your KMS, can decrypt it.</p>
<p><strong>Vault Agent injector</strong> adds a sidecar that fetches short-lived credentials and renews them. For example, it can use a database user that is created for you and expires after 1h.</p>
<p>One question is left: how does the Pod prove to the vault who it is? If the answer is another password, we've only moved the problem. Workload identity (IRSA or EKS Pod Identity on AWS, GKE Workload Identity on Google) lets it authenticate <em>without</em> a static key. The goal is to have no long-lived credentials anywhere.</p>
<p>So this is what should have happened in our story. The password is in the vault, the repository holds an <code>ExternalSecret</code> that points to it, and the reviewer finds nothing to decode.</p>
<blockquote>💡 What to remember: build one image and give it settings when it runs. Environment variables freeze when the container starts, and mounted files update. Base64 hides nothing.</blockquote>
<p>To decide who may read Secrets, continue to <a href="#/lesson/k8s-namespaces-rbac">namespaces and RBAC</a>. To see how the rest of the YAML gets from Git to the cluster, read <a href="#/lesson/k8s-helm-gitops">Helm, Kustomize and GitOps</a>.</p>`,
        he: `<p>ברוב מערכות הפרודקשן הסיסמה נמצאת ב-vault ייעודי: AWS Secrets Manager, GCP Secret Manager, Azure Key Vault או HashiCorp Vault. ה-vault נותן לך audit logs, rotation ו-IAM מפורט. נשאר לחבר אותו ל-Kubernetes, ויש לזה ארבע דרכים נפוצות.</p>
<p><strong>External Secrets Operator (ESO)</strong> מעתיק ערכים מה-vault לתוך Secrets רגילים. אתה כותב אובייקט <code>ExternalSecret</code> שאומר "סנכרן את המפתח prod/db/password מ-AWS ל-Secret בשם db-creds, ורענן כל שעה". ב-Git יש רק את ההפניה הזאת, ולכן בטוח לעשות לה commit.</p>
<p><strong>Secrets Store CSI Driver</strong> עושה mount לערכים ישירות מה-vault, בתור קבצים. אפשר אפילו בלי ליצור k8s Secret בכלל.</p>
<p><strong>Sealed Secrets</strong> (של Bitnami) ו-<strong>SOPS</strong> הולכים בכיוון ההפוך: ה-Secret כן נמצא ב-Git, אבל מוצפן עם public key. רק ה-controller שבתוך ה-cluster, או ה-KMS שלך, יכולים לפענח אותו.</p>
<p><strong>Vault Agent injector</strong> מוסיף sidecar שמביא credentials קצרי-חיים ומחדש אותם. למשל, משתמש DB שנוצר בשבילך ופג אחרי שעה.</p>
<p>נשארה שאלה אחת: איך ה-Pod מוכיח ל-vault מי הוא? אם התשובה היא עוד סיסמה, רק הזזנו את הבעיה. Workload identity (עם IRSA או EKS Pod Identity ב-AWS, ועם GKE Workload Identity ב-Google) מאפשר לו להזדהות <em>בלי</em> מפתח סטטי. המטרה היא שלא יהיו credentials ארוכי-טווח בשום מקום.</p>
<p>אז זה מה שהיה צריך לקרות בסיפור שלנו. הסיסמה נמצאת ב-vault, ב-repo יש <code>ExternalSecret</code> שמצביע עליה, והבודק לא מוצא שום דבר לפענח.</p>
<blockquote>💡 מה לזכור: בונים image אחד ונותנים לו הגדרות בזמן ריצה. משתני סביבה קופאים כשהקונטיינר עולה, וקבצים ב-mount מתעדכנים. Base64 לא מסתיר כלום.</blockquote>
<p>כדי להחליט מי רשאי לקרוא Secrets, המשך אל השיעור על <a href="#/lesson/k8s-namespaces-rbac">namespaces ו-RBAC</a>. כדי לראות איך שאר ה-YAML מגיע מ-Git ל-cluster, קרא את השיעור על <a href="#/lesson/k8s-helm-gitops">Helm, Kustomize ו-GitOps</a>.</p>`
      }
    }
  ],
  diagram: `AWS Secrets Manager --(ESO, IRSA)--> Secret db-creds --+
Git: ConfigMap api-config -----(ArgoCD)--------------------+--> Pod
                                       env: DB_PASSWORD  <--+     (restart to pick up)
                                       /etc/api/app.yaml <--+     (auto-refreshes ~1 min)`,
  handsOn: [
    { cmd: "kubectl create secret generic db-creds --from-literal=password=supersecret --dry-run=client -o yaml", what: { en: "Generate a Secret manifest without applying it — see the base64 for yourself.", he: "לייצר Secret manifest בלי להחיל אותו – ולראות את ה-base64 בעיניים." } },
    { cmd: "kubectl get secret db-creds -o jsonpath='{.data.password}' | base64 -d", what: { en: "Decode a Secret — proof that base64 is not encryption (and why RBAC on secrets matters).", he: "לפענח Secret – הוכחה ש-base64 זה לא הצפנה (ולמה RBAC על secrets חשוב)." } },
    { cmd: "kubectl create configmap api-config --from-file=app.yaml --from-literal=LOG_LEVEL=info", what: { en: "Build a ConfigMap from a file and a literal.", he: "לבנות ConfigMap מקובץ ומערך ישיר." } },
    { cmd: "kubectl exec deploy/api -- env | grep LOG_LEVEL", what: { en: "Verify what the running container actually sees.", he: "לוודא מה הקונטיינר שרץ רואה בפועל." } },
    { cmd: "kubectl auth can-i get secrets --as=system:serviceaccount:shop:default -n shop", what: { en: "Check whether a ServiceAccount can read Secrets.", he: "לבדוק אם ServiceAccount יכול לקרוא Secrets." } }
  ],
  mnemonic: {
    en: "\"Base64 is a costume, not a lock.\" And: \"Env is frozen, files flow\" — env vars freeze at Pod start, mounted files update on their own.",
    he: "\"Base64 זו תחפושת, לא מנעול.\" ו: \"Env קפוא, קבצים זורמים\" – env vars קופאים בעליית ה-Pod, קבצים ב-mount מתעדכנים לבד."
  },
  pitfalls: [
    { en: "Expecting env vars to update after editing the ConfigMap. They don't — you need kubectl rollout restart (or a checksum annotation).", he: "לצפות ש-env vars יתעדכנו אחרי עריכת ה-ConfigMap. זה לא קורה – צריך kubectl rollout restart (או checksum annotation)." },
    { en: "Mounting with subPath and expecting live updates. subPath mounts never refresh.", he: "לעשות mount עם subPath ולצפות לעדכונים חיים. mount עם subPath אף פעם לא מתרענן." },
    { en: "Committing base64 Secrets to Git or pasting kubectl get secret -o yaml into a Slack channel.", he: "לעשות commit ל-Secrets ב-base64 ל-Git או להדביק kubectl get secret -o yaml בערוץ Slack." },
    { en: "A Pod referencing a missing ConfigMap/Secret key ends up in CreateContainerConfigError — it won't start at all (unless optional: true).", he: "Pod שמפנה ל-ConfigMap/Secret או key שלא קיים נתקע ב-CreateContainerConfigError – הוא לא יעלה בכלל (אלא אם optional: true)." }
  ],
  interview: [
    {
      q: { en: "Are Kubernetes Secrets secure? What would you do to harden them?", he: "האם Kubernetes Secrets מאובטחים? מה היית עושה כדי להקשיח אותם?" },
      a: { en: "By default they're only base64-encoded and stored in etcd, possibly unencrypted. Harden with: KMS encryption at rest, strict RBAC (no broad get/list on secrets), keep them out of Git (ESO/Sealed Secrets/SOPS), prefer mounted files over env vars, use workload identity and short-lived credentials from a vault, and audit access.", he: "כברירת מחדל הם רק מקודדים ב-base64 ונשמרים ב-etcd, אולי בלי הצפנה. מקשיחים עם: KMS encryption at rest, RBAC הדוק (בלי get/list רחב על secrets), להשאיר אותם מחוץ ל-Git (ESO/Sealed Secrets/SOPS), להעדיף קבצים על פני env vars, workload identity ו-credentials קצרי-חיים מ-vault, ו-audit לגישה." }
    },
    {
      q: { en: "How do you make Pods pick up a changed ConfigMap?", he: "איך גורמים ל-Pods לקלוט ConfigMap שהשתנה?" },
      a: { en: "If consumed as env vars: restart (kubectl rollout restart, or a checksum annotation in the template so changes trigger a rollout). If mounted as a volume without subPath: the file updates within about a minute; the app must watch and reload it (or a reloader sidecar/Reloader controller triggers restarts).", he: "אם נצרך כ-env vars: restart (kubectl rollout restart, או checksum annotation ב-template כדי ששינוי יפעיל rollout). אם עשוי mount כ-volume בלי subPath: הקובץ מתעדכן תוך כדקה; האפליקציה צריכה לעקוב ולטעון מחדש (או sidecar/controller כמו Reloader שמפעיל restarts)." }
    }
  ],
  quiz: [
    {
      q: { en: "A Secret's data field contains cGFzc3dvcmQxMjM=. How protected is this value?", he: "בשדה data של Secret יש cGFzc3dvcmQxMjM=. כמה הערך הזה מוגן?" },
      options: [
        { en: "Encrypted with AES-256 by the API server", he: "מוצפן ב-AES-256 ע\"י ה-API server" },
        { en: "Hashed, so it can't be recovered", he: "עבר hash, אז אי אפשר לשחזר אותו" },
        { en: "Just base64 — anyone who can read it can decode it", he: "סתם base64 – כל מי שיכול לקרוא אותו יכול לפענח" },
        { en: "Protected by the container's TLS certificate", he: "מוגן ע\"י תעודת ה-TLS של הקונטיינר" }
      ],
      answer: 2,
      explain: { en: "base64 decodes to 'password123'. Protection comes from RBAC, encryption at rest and keeping it out of Git.", he: "base64 מתפענח ל-'password123'. ההגנה מגיעה מ-RBAC, encryption at rest והשארה מחוץ ל-Git." }
    },
    {
      q: { en: "You update a ConfigMap used via envFrom. When does the running app see the new value?", he: "עדכנת ConfigMap שנצרך דרך envFrom. מתי האפליקציה שרצה תראה את הערך החדש?" },
      options: [
        { en: "Immediately", he: "מיד" },
        { en: "Within about a minute, when kubelet syncs", he: "תוך כדקה, כשה-kubelet מסנכרן" },
        { en: "Only after the Pod is restarted/recreated", he: "רק אחרי שה-Pod עושה restart/נוצר מחדש" },
        { en: "Never; ConfigMaps are immutable", he: "אף פעם; ConfigMaps הם immutable" }
      ],
      answer: 2,
      explain: { en: "Env vars are set at container start. Mounted files (without subPath) refresh automatically; env vars never do.", he: "Env vars נקבעים בעליית הקונטיינר. קבצים ב-mount (בלי subPath) מתרעננים אוטומטית; env vars אף פעם לא." }
    },
    {
      q: { en: "What's the safest way to keep DB credentials for a GitOps-managed app?", he: "מה הדרך הכי בטוחה לשמור credentials של DB לאפליקציה שמנוהלת ב-GitOps?" },
      options: [
        { en: "Store them in a cloud secrets manager and sync with External Secrets Operator", he: "לשמור אותם ב-secrets manager של הענן ולסנכרן עם External Secrets Operator" },
        { en: "Commit the Secret YAML to a private repo", he: "לעשות commit ל-Secret YAML ב-repo פרטי" },
        { en: "Bake them into the Docker image as env vars", he: "לאפות אותם לתוך ה-Docker image כ-env vars" },
        { en: "Put them in a ConfigMap with a hard-to-guess name", he: "לשים אותם ב-ConfigMap עם שם שקשה לנחש" }
      ],
      answer: 0,
      explain: { en: "Git only holds an ExternalSecret reference; the value lives in a vault with IAM, audit and rotation. The other options all leak plaintext somewhere.", he: "ב-Git יש רק הפניה של ExternalSecret; הערך יושב ב-vault עם IAM, audit ו-rotation. כל האופציות האחרות מדליפות טקסט גלוי איפשהו." }
    }
  ],
  related: ["k8s-namespaces-rbac", "k8s-helm-gitops", "k8s-deployments"]
});

// ---------------------------------------------------------------------------
// 6. Resources
// ---------------------------------------------------------------------------
INFRA.lessons.push({
  id: "k8s-resources",
  track: "kubernetes",
  order: 6,
  icon: "⚖️",
  level: 2,
  minutes: 14,
  title: { en: "Requests, Limits, Throttling & OOMKills", he: "Requests, Limits, Throttling ו-OOMKills" },
  tldr: {
    en: "Requests reserve capacity for scheduling; limits cap usage at runtime — exceed the CPU limit and you get throttled, exceed the memory limit and you get killed (exit 137).",
    he: "Requests שומרים קיבולת לצורך scheduling; limits מגבילים שימוש בזמן ריצה – חורגים מ-CPU limit ומקבלים throttling, חורגים מ-memory limit ומקבלים kill (exit 137)."
  },
  intro: {
    en: `<p>Two teams complain on the same day. The first says that its service became slow: one request in a hundred takes seconds, although the CPU graph shows a calm 30%. The second says that its service disappears: the container restarts every hour or so, and the last line in the log is cut in the middle of a sentence.</p>
<p>Both teams copied the same four lines into their YAML, the ones under <code>resources</code>, and never thought about them again. In this lesson we'll read those four lines slowly. You'll see why passing one limit makes you slow while passing the other kills you, and by the end you'll be able to help both teams.</p>`,
    he: `<p>שני צוותים מתלוננים באותו יום. הראשון אומר שה-service שלו נהיה איטי: בקשה אחת ממאה לוקחת שניות, למרות שגרף ה-CPU מראה 30% רגועים. השני אומר שה-service שלו נעלם: הקונטיינר עושה restart כל שעה בערך, והשורה האחרונה בלוג נקטעת באמצע משפט.</p>
<p>שני הצוותים העתיקו ל-YAML שלהם את אותן ארבע שורות, אלה שמתחת ל-<code>resources</code>, ולא חשבו עליהן שוב. בשיעור הזה נקרא את ארבע השורות האלה לאט. תראה למה חריגה ממגבלה אחת מאטה אותך וחריגה מהשנייה הורגת אותך, ובסוף תוכל לעזור לשני הצוותים.</p>`
  },
  analogy: {
    en: "A shared office kitchen. Your request is the reserved seat with your name on it — the office manager (scheduler) only lets you in if there's a free seat. Your limit is the house rule. Hog the coffee machine (CPU) and you're told to wait in line — slow, but you survive. Stuff the fridge (memory) beyond your shelf and the fridge police throw out your lunch, no warning, no appeal.",
    he: "מטבחון משותף במשרד. ה-request שלך הוא כיסא שמור עם השם שלך – מנהל המשרד (scheduler) מכניס אותך רק אם יש כיסא פנוי. ה-limit שלך הוא חוקי הבית. משתלט על מכונת הקפה (CPU)? אומרים לך לחכות בתור – לאט, אבל שורד. ממלא את המקרר (memory) מעבר למדף שלך? משטרת המקרר זורקת לך את האוכל, בלי אזהרה ובלי ערעור."
  },
  sections: [
    {
      h: { en: "Four lines, two different jobs", he: "ארבע שורות, שני תפקידים שונים" },
      body: {
        en: `<p>These are the lines. The comments say who uses each value:</p>
<pre>resources:
  requests:
    cpu: 250m        # 0.25 core reserved, used for scheduling
    memory: 256Mi
  limits:
    cpu: "1"         # hard ceiling, enforced by CFS throttling
    memory: 512Mi    # hard ceiling, enforced by the OOM killer</pre>
<p><strong>Requests</strong> are for <em>scheduling</em>, meaning the choice of a node. The scheduler adds up the requests of all the Pods on a node, and places a new Pod there only if <code>sum(requests) + new &lt;= allocatable</code>. It never looks at real usage. Requests have one more effect: when Pods compete for CPU, a bigger request gives you a bigger share (<em>weight</em>).</p>
<p><strong>Limits</strong> work at <em>runtime</em>. Linux enforces them through cgroups, the kernel feature that restricts what a group of processes can use. If the node has free capacity, you may use more than you requested, and only the limit stops you.</p>
<p>Watch the units too. <code>1000m</code> is one CPU core (vCPU). Memory is written with <code>Mi</code> or <code>Gi</code>, which are powers of 2, so <code>512Mi</code> is about 537 MB. <code>512M</code> is the decimal version, and <code>512m</code> means 0.512 of a <em>byte</em>. That last one is a real typo that real people make.</p>
<p>So what happens when you reach a limit? It depends on which one, and we'll start with the first team.</p>`,
        he: `<p>אלה השורות. ההערות אומרות מי משתמש בכל ערך:</p>
<pre>resources:
  requests:
    cpu: 250m        # 0.25 core reserved, used for scheduling
    memory: 256Mi
  limits:
    cpu: "1"         # hard ceiling, enforced by CFS throttling
    memory: 512Mi    # hard ceiling, enforced by the OOM killer</pre>
<p><strong>Requests</strong> משמשים ל-<em>scheduling</em>, כלומר לבחירת ה-node. ה-scheduler סוכם את ה-requests של כל ה-Pods על node, ומשבץ שם Pod חדש רק אם <code>sum(requests) + new &lt;= allocatable</code>. הוא אף פעם לא מסתכל על השימוש בפועל. יש ל-requests עוד השפעה אחת: כש-Pods מתחרים על CPU, request גדול יותר נותן לך חלק גדול יותר (<em>משקל</em>).</p>
<p><strong>Limits</strong> עובדים ב<em>זמן ריצה</em>. לינוקס אוכף אותם דרך cgroups, המנגנון ב-kernel שמגביל כמה קבוצת תהליכים יכולה לצרוך. אם יש ב-node קיבולת פנויה, מותר לך להשתמש ביותר ממה שביקשת, ורק ה-limit עוצר אותך.</p>
<p>שים לב גם ליחידות. <code>1000m</code> הם core אחד של CPU (vCPU). זיכרון כותבים עם <code>Mi</code> או <code>Gi</code>, שהן חזקות של 2, ולכן <code>512Mi</code> הם בערך 537 MB. <code>512M</code> היא הגרסה העשרונית, ו-<code>512m</code> אומר 0.512 של <em>בית</em>. האחרונה היא טעות הקלדה אמיתית שאנשים אמיתיים עושים.</p>
<p>אז מה קורה כשמגיעים ל-limit? תלוי לאיזה, ונתחיל מהצוות הראשון.</p>`
      }
    },
    {
      h: { en: "Slow, with a calm CPU graph", he: "איטי, עם גרף CPU רגוע" },
      body: {
        en: `<p>CPU is what we call compressible: if there isn't enough, everyone can simply get less. The Linux CFS bandwidth controller enforces the limit in <strong>periods of 100ms</strong>. A limit of <code>limits.cpu: 500m</code> means 50ms of CPU time in every period, <em>for all threads together</em>.</p>
<p>Now imagine 4 threads that wake up at once, for example for garbage collection. They use up the 50ms within the first 20ms or so, and then the whole process is frozen for the remaining 80ms. This is called <strong>throttling</strong>. Nothing crashes. The slowest requests (p99) get much slower, while the average CPU stays at 30%, because most of the time the process does very little.</p>
<p>The average hides it, so look at the metric that counts frozen periods, from cAdvisor:</p>
<pre>rate(container_cpu_cfs_throttled_periods_total[5m])
  / rate(container_cpu_cfs_periods_total[5m])   # > 0.25 = trouble</pre>
<p>The result is the share of periods in which the container was stopped. More than a quarter of them means trouble.</p>
<blockquote>💡 Real world: for services that are sensitive to latency, many teams set <strong>CPU requests but no CPU limits</strong>, and Kubernetes maintainers have given the same advice. The requests guarantee a fair share when there is competition, and idle CPU stays available for a burst. Keep the memory limits though, for a reason we'll see next.</blockquote>
<p>Check your runtime as well. Some runtimes choose the number of their threads by the cores of the <em>node</em>, not by your limit. A Go app built with a version before 1.25 that sees 64 cores and has a limit of one core will throttle itself all day. Go 1.25 and later read the limit by themselves. For older versions use <code>automaxprocs</code>, or set <code>GOMAXPROCS</code> yourself.</p>
<p>This is good news for the first team: their service is slow, but alive. Memory is less forgiving.</p>`,
        he: `<p>CPU הוא משאב דחיס: אם אין מספיק, כל אחד פשוט יכול לקבל פחות. ה-CFS bandwidth controller של לינוקס אוכף את המגבלה ב-<strong>periods של 100ms</strong>. מגבלה של <code>limits.cpu: 500m</code> אומרת 50ms של זמן CPU בכל period, <em>לכל ה-threads ביחד</em>.</p>
<p>עכשיו דמיין 4 threads שמתעוררים בבת אחת, למשל בשביל GC. הם גומרים את ה-50ms ב-20ms הראשונים בערך, ואז כל התהליך קפוא ל-80ms הנותרים. לזה קוראים <strong>throttling</strong>. שום דבר לא קורס. הבקשות האיטיות ביותר (ה-p99 latency) נהיות איטיות בהרבה, וממוצע ה-CPU נשאר 30%, כי רוב הזמן התהליך כמעט לא עושה כלום.</p>
<p>הממוצע מסתיר את זה, אז הסתכל על המטריקה שסופרת periods קפואים, של cAdvisor:</p>
<pre>rate(container_cpu_cfs_throttled_periods_total[5m])
  / rate(container_cpu_cfs_periods_total[5m])   # > 0.25 = trouble</pre>
<p>התוצאה היא החלק מה-periods שבהם הקונטיינר נעצר. יותר מרבע מהם אומר שיש בעיה.</p>
<blockquote>💡 מהשטח: ב-services רגישים ל-latency, הרבה צוותים מגדירים <strong>CPU requests בלי CPU limits</strong>, וגם maintainers של Kubernetes המליצו על זה. ה-requests מבטיחים חלק הוגן כשיש תחרות, ו-CPU פנוי נשאר זמין ל-burst. את ה-memory limits כדאי להשאיר, מסיבה שנראה מיד.</blockquote>
<p>בדוק גם את ה-runtime שלך. יש runtimes שקובעים כמה threads לפתוח לפי ה-cores של ה-<em>node</em>, ולא לפי ה-limit שלך. אפליקציית Go שנבנתה בגרסה שלפני 1.25, רואה 64 cores ויש לה limit של core אחד, תעשה לעצמה throttling כל היום. מגרסה 1.25 Go קורא את ה-limit לבד. בגרסאות ישנות יותר השתמש ב-<code>automaxprocs</code>, או הגדר את <code>GOMAXPROCS</code> בעצמך.</p>
<p>לצוות הראשון אלה חדשות טובות: ה-service שלו איטי, אבל חי. הזיכרון סלחן פחות.</p>`
      }
    },
    {
      h: { en: "Gone, in the middle of a sentence", he: "נעלם, באמצע משפט" },
      body: {
        en: `<p>You can't give a process "a little less memory" when it already holds the data. So when a container passes <code>limits.memory</code>, the kernel's OOM (out of memory) killer sends it <code>SIGKILL</code>. The process gets no chance to clean up or to write a last line, and that's why the second team's log stops mid-sentence.</p>
<p>The evidence is in <code>kubectl describe</code>:</p>
<pre>$ kubectl describe pod api-7d9f-x2k4p
    Last State:     Terminated
      Reason:       OOMKilled
      Exit Code:    137
    Restart Count:  6</pre>
<p>The reason is <code>OOMKilled</code>, and the exit code is <strong>137</strong>, which is 128 + 9, because 9 is the number of <code>SIGKILL</code>. Six restarts tell you that it isn't a one-time event.</p>
<p>There's a similar case with a different culprit. If Pods use more than they requested, the <strong>node</strong> itself can run low on memory. Then the kubelet <strong>evicts</strong> Pods, and you'll see the status <code>Evicted</code>. It begins with the ones that exceed their requests the most: first BestEffort, then Burstable. We'll explain these names in the next section.</p>
<blockquote>⚠️ Production tip: old JVMs, before Java 10 (and 8u191, which got the same fix), ignored container limits. Today it's still wise to set <code>-XX:MaxRAMPercentage=75</code>, because the heap isn't the only memory: there are also metaspace, threads, direct buffers and other off-heap data. The same goes for Node: keep <code>--max-old-space-size</code> below the limit.</blockquote>
<p>So who decides which Pod goes first when the node is full?</p>`,
        he: `<p>אי אפשר לתת לתהליך "קצת פחות זיכרון" כשהוא כבר מחזיק את המידע. לכן, כשקונטיינר עובר את <code>limits.memory</code>, ה-OOM killer של ה-kernel שולח לו <code>SIGKILL</code>. התהליך לא מקבל הזדמנות לסיים בצורה מסודרת או לכתוב שורה אחרונה, ובגלל זה הלוג של הצוות השני נקטע באמצע משפט.</p>
<p>הראיות נמצאות ב-<code>kubectl describe</code>:</p>
<pre>$ kubectl describe pod api-7d9f-x2k4p
    Last State:     Terminated
      Reason:       OOMKilled
      Exit Code:    137
    Restart Count:  6</pre>
<p>ה-reason הוא <code>OOMKilled</code>, וה-exit code הוא <strong>137</strong>, כלומר 128 + 9, כי 9 הוא המספר של <code>SIGKILL</code>. שישה restarts אומרים לך שזה לא אירוע חד-פעמי.</p>
<p>יש מקרה דומה עם אשם אחר. אם Pods משתמשים ביותר ממה שביקשו, ל-<strong>node</strong> עצמו יכול להיגמר הזיכרון. אז ה-kubelet עושה <strong>evict</strong> ל-Pods, ואתה רואה את הסטטוס <code>Evicted</code>. הוא מתחיל באלה שחורגים הכי הרבה מה-requests שלהם: קודם BestEffort, אחר כך Burstable. את השמות האלה נסביר בסעיף הבא.</p>
<blockquote>⚠️ טיפ לפרודקשן: גרסאות JVM ישנות, לפני Java 10 (ולפני 8u191, שקיבלה את אותו תיקון), התעלמו מה-limits של קונטיינרים. גם היום כדאי להגדיר <code>-XX:MaxRAMPercentage=75</code>, כי ה-heap הוא לא הזיכרון היחיד: יש גם metaspace, threads, direct buffers ועוד מידע off-heap. אותו דבר ב-Node: השאר את <code>--max-old-space-size</code> מתחת ל-limit.</blockquote>
<p>אז מי מחליט איזה Pod הולך ראשון כשה-node מלא?</p>`
      }
    },
    {
      h: { en: "Who goes first, and how to choose the numbers", he: "מי הולך ראשון, ואיך בוחרים את המספרים" },
      body: {
        en: `<p>You decide, without noticing. From your requests and limits Kubernetes derives a <strong>QoS class</strong> for each Pod, and it affects the order of eviction:</p>
<table>
<tr><th>QoS class</th><th>Rule</th><th>Eviction order</th></tr>
<tr><td>Guaranteed</td><td>Every container: requests == limits for CPU and memory</td><td>Last</td></tr>
<tr><td>Burstable</td><td>At least one request or limit set, not Guaranteed</td><td>Middle</td></tr>
<tr><td>BestEffort</td><td>No requests or limits at all</td><td>First to go</td></tr>
</table>
<p>A Pod without any <code>resources</code> is the first to go. To protect people from that, platform teams put guardrails on the whole namespace. A <strong>LimitRange</strong> fills in defaults and sets a minimum and maximum per container. A <strong>ResourceQuota</strong> is a budget for everybody in the namespace together:</p>
<pre>apiVersion: v1
kind: LimitRange           # defaults + min/max per container
metadata: { name: defaults, namespace: shop }
spec:
  limits:
  - type: Container
    defaultRequest: { cpu: 100m, memory: 128Mi }
    default:        { memory: 512Mi }
    max:            { memory: 4Gi }
---
apiVersion: v1
kind: ResourceQuota        # total budget for the namespace
metadata: { name: shop-quota, namespace: shop }
spec:
  hard:
    requests.cpu: "20"
    requests.memory: 64Gi
    pods: "200"</pre>
<p>In this namespace, a container that requests nothing gets 100m of CPU and 128Mi of memory, and no container may have a memory limit above 4Gi. All the Pods together can request up to 20 cores.</p>
<p>That leaves the hardest question: which numbers to write? Measure and don't guess. This is called <strong>right-sizing</strong>. Take a week of real usage from Prometheus, or from VPA in recommend mode, and set the requests near its p90-p95. Set the memory limit to about 1.2-1.5× the peak. If you request too much, you pay for a cluster that looks "full" at 20% real usage. If you request too little, Pods disturb each other (noisy neighbors) and get evicted.</p>
<p>Now we can answer both teams. The first one checks the throttling metric, and then raises or removes its CPU limit. The second one looks at the memory graph: if memory climbs steadily it has a leak to fix, and if it peaks under load the limit is too small.</p>
<blockquote>💡 What to remember: requests get you a place on a node, limits stop you while you run. Too much CPU makes you slow, and too much memory gets you killed with 137.</blockquote>
<p>Requests are the scheduler's main input, so the next step is <a href="#/lesson/k8s-scheduling">how Pods land on nodes</a>. When one Pod isn't enough at any size, continue to <a href="#/lesson/k8s-autoscaling">autoscaling</a>.</p>`,
        he: `<p>אתה מחליט, בלי לשים לב. מתוך ה-requests וה-limits שלך Kubernetes גוזר לכל Pod <strong>QoS class</strong>, והיא משפיעה על סדר ה-eviction:</p>
<table>
<tr><th>QoS class</th><th>חוק</th><th>סדר eviction</th></tr>
<tr><td>Guaranteed</td><td>בכל קונטיינר: requests == limits ל-CPU ולזיכרון</td><td>אחרון</td></tr>
<tr><td>Burstable</td><td>לפחות request או limit אחד, אבל לא Guaranteed</td><td>באמצע</td></tr>
<tr><td>BestEffort</td><td>בלי requests ובלי limits בכלל</td><td>הראשון לעוף</td></tr>
</table>
<p>Pod בלי <code>resources</code> בכלל הוא הראשון לעוף. כדי להגן על אנשים מזה, צוותי פלטפורמה שמים מעקות בטיחות על כל ה-namespace. <strong>LimitRange</strong> ממלא ברירות מחדל וקובע מינימום ומקסימום לכל קונטיינר. <strong>ResourceQuota</strong> הוא תקציב לכל מי שב-namespace ביחד:</p>
<pre>apiVersion: v1
kind: LimitRange           # defaults + min/max per container
metadata: { name: defaults, namespace: shop }
spec:
  limits:
  - type: Container
    defaultRequest: { cpu: 100m, memory: 128Mi }
    default:        { memory: 512Mi }
    max:            { memory: 4Gi }
---
apiVersion: v1
kind: ResourceQuota        # total budget for the namespace
metadata: { name: shop-quota, namespace: shop }
spec:
  hard:
    requests.cpu: "20"
    requests.memory: 64Gi
    pods: "200"</pre>
<p>ב-namespace הזה, קונטיינר שלא ביקש כלום מקבל 100m של CPU ו-128Mi של זיכרון, ולאף קונטיינר לא יכול להיות memory limit מעל 4Gi. כל ה-Pods ביחד יכולים לבקש עד 20 cores.</p>
<p>נשארה השאלה הכי קשה: אילו מספרים לכתוב? מודדים, לא מנחשים. לזה קוראים <strong>right-sizing</strong>. קח שבוע של שימוש אמיתי מ-Prometheus, או מ-VPA במצב recommend, וקבע את ה-requests סביב p90-p95 שלו. את ה-memory limit קבע בערך פי 1.2-1.5 מהשיא. אם תבקש יותר מדי (over-request), תשלם על cluster שנראה "מלא" ב-20% שימוש אמיתי. אם תבקש פחות מדי (under-request), ה-Pods יפריעו זה לזה (noisy neighbors) ויקבלו evictions.</p>
<p>עכשיו אפשר לענות לשני הצוותים. הראשון בודק את מטריקת ה-throttling, ואז מעלה את ה-CPU limit או מסיר אותו. השני מסתכל על גרף הזיכרון: אם הזיכרון עולה בהתמדה יש לו דליפה לתקן, ואם הוא קופץ תחת עומס ה-limit קטן מדי.</p>
<blockquote>💡 מה לזכור: requests נותנים לך מקום על node, ו-limits עוצרים אותך בזמן ריצה. יותר מדי CPU מאט אותך, ויותר מדי זיכרון הורג אותך עם 137.</blockquote>
<p>ה-requests הם הקלט המרכזי של ה-scheduler, ולכן הצעד הבא הוא <a href="#/lesson/k8s-scheduling">איך Pods נוחתים על nodes</a>. וכש-Pod אחד לא מספיק בשום גודל, המשך אל השיעור על <a href="#/lesson/k8s-autoscaling">autoscaling</a>.</p>`
      }
    }
  ],
  diagram: `Node allocatable: 4 CPU / 16Gi
 scheduler sees REQUESTS only:
 [api 0.5/1Gi][api 0.5/1Gi][worker 1/4Gi][redis 1/6Gi] = 3 CPU / 12Gi  -> 1 CPU / 4Gi left
 runtime enforces LIMITS:
   CPU over limit  -> throttled (wait for next 100ms period)   slow, alive
   MEM over limit  -> OOMKilled, exit 137                       dead, restarted`,
  handsOn: [
    { cmd: "kubectl top pods --containers -n shop", what: { en: "Real CPU/memory usage per container (needs metrics-server). Compare with requests.", he: "שימוש אמיתי ב-CPU/זיכרון לכל קונטיינר (צריך metrics-server). להשוות ל-requests." } },
    { cmd: "kubectl describe node NODE | grep -A8 'Allocated resources'", what: { en: "How much of a node is reserved by requests and limits (can be over 100% for limits).", he: "כמה מה-node שמור ע\"י requests ו-limits (ב-limits יכול לעבור 100%)." } },
    { cmd: "kubectl get pod POD -o jsonpath='{.status.qosClass}'", what: { en: "See which QoS class a Pod landed in.", he: "לראות לאיזה QoS class ה-Pod נכנס." } },
    { cmd: "kubectl get pods -A -o json | jq -r '.items[] | select(.status.containerStatuses[]?.lastState.terminated.reason==\"OOMKilled\") | .metadata.name'", what: { en: "Find every Pod whose last termination was an OOMKill.", he: "למצוא כל Pod שהסיום האחרון שלו היה OOMKill." } },
    { cmd: "kubectl run hog --image=polinux/stress --restart=Never --overrides='{\"spec\":{\"containers\":[{\"name\":\"hog\",\"image\":\"polinux/stress\",\"command\":[\"stress\",\"--vm\",\"1\",\"--vm-bytes\",\"200M\"],\"resources\":{\"limits\":{\"memory\":\"100Mi\"}}}]}}' && kubectl get pod hog -w", what: { en: "Deliberately trigger an OOMKill in a lab cluster (200M allocation vs a 100Mi limit), then inspect it with kubectl describe pod hog.", he: "לגרום בכוונה ל-OOMKill ב-cluster מעבדה (הקצאה של 200M מול limit של 100Mi), ואז לבדוק עם kubectl describe pod hog." } }
  ],
  mnemonic: {
    en: "\"Requests get you IN, limits keep you DOWN.\" And: \"CPU chokes, memory croaks\" — over CPU you get throttled, over memory you get 137.",
    he: "\"Requests מכניסים אותך, limits עוצרים אותך.\" ו: \"CPU נחנק, זיכרון נטבח\" – מעל CPU מקבלים throttling, מעל זיכרון מקבלים 137."
  },
  pitfalls: [
    { en: "No requests at all (BestEffort): the scheduler packs Pods blindly, and they're the first evicted under pressure.", he: "בלי requests בכלל (BestEffort): ה-scheduler דוחס Pods בעיוורון, והם הראשונים שמפונים בלחץ." },
    { en: "Tight CPU limits on latency-sensitive services: p99 spikes from CFS throttling while dashboards show low average CPU.", he: "CPU limits הדוקים על services רגישים ל-latency: קפיצות ב-p99 מ-CFS throttling בזמן שה-dashboards מראים ממוצע CPU נמוך." },
    { en: "Memory limit equal to the JVM -Xmx: non-heap memory pushes the container over and it gets OOMKilled.", he: "Memory limit ששווה ל-Xmx של ה-JVM: זיכרון שהוא לא heap דוחף את הקונטיינר מעל ומקבלים OOMKill." },
    { en: "Writing 512m instead of 512Mi for memory — that's half a byte; the Pod can't even start.", he: "לכתוב 512m במקום 512Mi לזיכרון – זה חצי בית; ה-Pod לא יכול אפילו לעלות." }
  ],
  interview: [
    {
      q: { en: "What's the difference between exceeding the CPU limit and exceeding the memory limit?", he: "מה ההבדל בין חריגה מ-CPU limit לחריגה מ-memory limit?" },
      a: { en: "CPU is compressible: CFS throttles the container, it just runs slower (watch throttled periods and latency). Memory is incompressible: the kernel OOM killer SIGKILLs the process, exit code 137, reason OOMKilled, and kubelet restarts it.", he: "CPU דחיס: CFS עושה throttling לקונטיינר והוא פשוט רץ לאט יותר (לעקוב אחרי throttled periods ו-latency). זיכרון לא דחיס: ה-OOM killer של ה-kernel שולח SIGKILL, exit code 137, reason OOMKilled, וה-kubelet מרים מחדש." }
    },
    {
      q: { en: "A node shows 95% of CPU requested but only 15% actually used. What's going on and what do you do?", he: "Node מראה 95% CPU ב-requests אבל רק 15% בשימוש בפועל. מה קורה ומה עושים?" },
      a: { en: "Over-requesting: the scheduler can't place more Pods even though the hardware is idle, so you pay for empty nodes. Right-size requests using historical p95 usage (Prometheus, VPA recommendations, tools like Goldilocks/Kubecost), then let the Cluster Autoscaler/Karpenter consolidate.", he: "Over-request: ה-scheduler לא יכול לשבץ עוד Pods למרות שהחומרה פנויה, ומשלמים על nodes ריקים. עושים right-sizing ל-requests לפי p95 היסטורי (Prometheus, המלצות VPA, כלים כמו Goldilocks/Kubecost), ונותנים ל-Cluster Autoscaler/Karpenter לאחד." }
    }
  ],
  quiz: [
    {
      q: { en: "A container restarts repeatedly with exit code 137 and reason OOMKilled. What's the cause?", he: "קונטיינר עושה restart שוב ושוב עם exit code 137 ו-reason OOMKilled. מה הסיבה?" },
      options: [
        { en: "It exceeded its CPU limit", he: "הוא חרג מה-CPU limit" },
        { en: "Its liveness probe failed", he: "ה-liveness probe נכשל" },
        { en: "It exceeded its memory limit and the kernel killed it", he: "הוא חרג מה-memory limit וה-kernel הרג אותו" },
        { en: "The image is missing an entrypoint", he: "ל-image חסר entrypoint" }
      ],
      answer: 2,
      explain: { en: "137 = 128 + SIGKILL(9). With reason OOMKilled it's the memory cgroup limit. CPU overuse only throttles; a failed liveness probe shows as a kill but not 'OOMKilled'.", he: "137 = 128 + SIGKILL(9). עם reason OOMKilled זה ה-memory limit של ה-cgroup. חריגת CPU רק עושה throttling; liveness שנכשל נראה כמו kill אבל לא 'OOMKilled'." }
    },
    {
      q: { en: "What does the scheduler use to decide if a Pod fits on a node?", he: "במה ה-scheduler משתמש כדי להחליט אם Pod נכנס ל-node?" },
      options: [
        { en: "The Pod's limits vs the node's current usage", he: "ה-limits של ה-Pod מול השימוש הנוכחי של ה-node" },
        { en: "The Pod's requests vs the node's allocatable minus other Pods' requests", he: "ה-requests של ה-Pod מול ה-allocatable של ה-node פחות ה-requests של Pods אחרים" },
        { en: "Live CPU usage from metrics-server", he: "שימוש CPU חי מ-metrics-server" },
        { en: "The image size", he: "גודל ה-image" }
      ],
      answer: 1,
      explain: { en: "Scheduling is pure bookkeeping on requests. A node can be 'full' while nearly idle, or overloaded while 'half empty'.", he: "Scheduling הוא הנהלת חשבונות טהורה על requests. Node יכול להיות 'מלא' כשהוא כמעט לא עושה כלום, או עמוס כשהוא 'חצי ריק'." }
    },
    {
      q: { en: "A Pod has requests cpu=500m, memory=1Gi and limits cpu=500m, memory=1Gi on its only container. QoS class?", he: "ל-Pod יש requests של cpu=500m, memory=1Gi ו-limits של cpu=500m, memory=1Gi על הקונטיינר היחיד. QoS class?" },
      options: [
        { en: "Guaranteed", he: "Guaranteed" },
        { en: "Burstable", he: "Burstable" },
        { en: "BestEffort", he: "BestEffort" },
        { en: "Critical", he: "Critical" }
      ],
      answer: 0,
      explain: { en: "requests == limits for both CPU and memory in every container → Guaranteed, last to be evicted. 'Critical' isn't a QoS class (that's PriorityClass territory).", he: "requests == limits גם ל-CPU וגם לזיכרון בכל קונטיינר ← Guaranteed, אחרון ל-eviction. 'Critical' זה לא QoS class (זה תחום של PriorityClass)." }
    },
    {
      q: { en: "Latency p99 jumps but average CPU is 30% of the limit. Most likely culprit?", he: "ה-p99 latency קופץ אבל ממוצע ה-CPU הוא 30% מה-limit. החשוד המרכזי?" },
      options: [
        { en: "Memory leak", he: "דליפת זיכרון" },
        { en: "Too many replicas", he: "יותר מדי replicas" },
        { en: "DNS ndots setting", he: "הגדרת ndots של DNS" },
        { en: "CFS throttling from bursty multi-threaded work hitting the CPU limit within each 100ms period", he: "CFS throttling בגלל עבודה מרובת threads ב-bursts שפוגעת ב-CPU limit בתוך כל period של 100ms" }
      ],
      answer: 3,
      explain: { en: "Averages hide bursts. Check container_cpu_cfs_throttled_periods_total; consider raising or removing the CPU limit and fixing GOMAXPROCS/thread counts.", he: "ממוצעים מסתירים bursts. תבדוק את container_cpu_cfs_throttled_periods_total; שקול להעלות או להסיר את ה-CPU limit ולתקן GOMAXPROCS/מספר threads." }
    }
  ],
  playground: "resources",
  related: ["cpu", "memory", "k8s-scheduling", "k8s-autoscaling", "k8s-debugging"]
});

// ---------------------------------------------------------------------------
// 7. Scheduling
// ---------------------------------------------------------------------------
INFRA.lessons.push({
  id: "k8s-scheduling",
  track: "kubernetes",
  order: 7,
  icon: "🧩",
  level: 2,
  minutes: 14,
  title: { en: "Scheduling: How Pods Land on Nodes", he: "Scheduling: איך Pods נוחתים על Nodes" },
  tldr: {
    en: "The scheduler filters out nodes that can't run the Pod, scores the rest, and binds to the winner; you steer it with selectors, affinity, taints/tolerations and topology spread.",
    he: "ה-scheduler מסנן nodes שלא יכולים להריץ את ה-Pod, נותן ציון לשאר, ומשבץ למנצח; מכוונים אותו עם selectors, affinity, taints/tolerations ו-topology spread."
  },
  intro: {
    en: `<p>You deploy a new Pod, and it stays in <code>Pending</code>. You open the dashboard and see 12 nodes, most of them half idle. From where you're standing, there is plenty of room. From the scheduler's point of view, there isn't a single node that fits.</p>
<p>The scheduler isn't confused. It follows rules, some that Kubernetes brings and some that your team wrote and forgot. In this lesson we'll see how it chooses, how you can pull Pods towards certain nodes and push others away, and what happens to the choice when a node dies. At the end we'll come back to those 12 nodes and read, line by line, why each one was rejected.</p>`,
    he: `<p>אתה עושה deploy ל-Pod חדש, והוא נשאר ב-<code>Pending</code>. אתה פותח את ה-dashboard ורואה 12 nodes, רובם חצי פנויים. מהמקום שלך נראה שיש המון מקום. מנקודת המבט של ה-scheduler, אין אפילו node אחד שמתאים.</p>
<p>ה-scheduler לא מבולבל. הוא פועל לפי חוקים, חלקם מגיעים עם Kubernetes וחלקם נכתבו אצלך בצוות ונשכחו. בשיעור הזה נראה איך הוא בוחר, איך אפשר למשוך Pods ל-nodes מסוימים ולהרחיק אחרים, ומה קורה לבחירה הזאת כש-node מת. בסוף נחזור לאותם 12 nodes ונקרא, שורה אחרי שורה, למה כל אחד מהם נפסל.</p>`
  },
  analogy: {
    en: "The port dispatcher assigning containers to docks. First the hard rules: this dock has no refrigeration, that dock is reserved for hazardous cargo only (taints), this crane can't lift 40 tons (resources) — crossed out. Then preferences among the rest: keep cargo from the same shipper on different docks so one fire doesn't burn everything (anti-affinity / topology spread), prefer the emptier docks (scoring). If no dock passes the hard rules, the container waits on the ship: Pending.",
    he: "הסדרן בנמל שמשבץ קונטיינרים לרציפים. קודם החוקים הקשיחים: לרציף הזה אין קירור, הרציף ההוא שמור רק לחומרים מסוכנים (taints), המנוף הזה לא מרים 40 טון (resources) – נמחקים מהרשימה. אחר כך העדפות בין הנותרים: לפזר מטען של אותו לקוח על רציפים שונים כדי ששריפה אחת לא תשרוף הכל (anti-affinity / topology spread), להעדיף רציפים ריקים יותר (scoring). אם אף רציף לא עובר את החוקים הקשיחים, הקונטיינר מחכה על האונייה: Pending."
  },
  sections: [
    {
      h: { en: "Cross out, rank, choose", he: "למחוק, לדרג, לבחור" },
      body: {
        en: `<p>For every Pod that has no node, kube-scheduler goes through three steps.</p>
<ol>
<li><strong>Filter</strong>: cross out every node that <em>can't</em> run the Pod. Perhaps it doesn't have enough unreserved CPU or memory for the <em>requests</em>. Perhaps it doesn't match the Pod's nodeSelector or required affinity, it has a taint the Pod doesn't tolerate, a host port is already taken, or the volume of the PVC is in another zone.</li>
<li><strong>Score</strong>: give each remaining node a grade from 0 to 100. Nodes with more free or better balanced resources score higher, and so do nodes that match a preferred affinity, that spread the Pods better, or that already have the image.</li>
<li><strong>Bind</strong>: write the winner in the Pod's <code>spec.nodeName</code>. From there the kubelet takes over.</li>
</ol>
<p>On big clusters it doesn't even check every node. Once it has found "enough" candidates it stops filtering, and <code>percentageOfNodesToScore</code> controls how many are enough. It gives up a perfect choice to get a fast one.</p>
<p>If the filter leaves <em>zero</em> nodes, there is nothing to rank. The Pod stays <code>Pending</code>, and the scheduler writes an event that explains why. This is the event of the Pod from our story:</p>
<pre>0/12 nodes are available: 3 Insufficient memory,
4 node(s) had untolerated taint {dedicated: gpu},
5 node(s) didn't match Pod's node affinity/selector.</pre>
<p>Many people see the first line and stop reading. The rest is worth gold, because it accounts for every one of the 12 nodes: 3 + 4 + 5. The first group has too little memory left to reserve. The other two were rejected by rules that somebody wrote, so let's look at these rules.</p>`,
        he: `<p>לכל Pod שאין לו node, ה-kube-scheduler עובר שלושה שלבים.</p>
<ol>
<li><strong>Filter</strong>: למחוק כל node ש<em>לא יכול</em> להריץ את ה-Pod. אולי אין בו מספיק CPU או זיכרון לא משוריינים בשביל ה-<em>requests</em>. אולי הוא לא תואם ל-nodeSelector או ל-required affinity של ה-Pod, יש עליו taint בלי toleration מתאים, host port כבר תפוס, או שה-volume של ה-PVC נמצא ב-zone אחר.</li>
<li><strong>Score</strong>: לתת לכל node שנשאר ציון בין 0 ל-100. ציון גבוה יותר מקבלים nodes עם משאבים פנויים יותר או מאוזנים יותר, וגם כאלה שתואמים ל-preferred affinity, שמפזרים את ה-Pods טוב יותר (topology spread), או שה-image כבר נמצא עליהם.</li>
<li><strong>Bind</strong>: לכתוב את המנצח ב-<code>spec.nodeName</code> של ה-Pod. משם ה-kubelet ממשיך.</li>
</ol>
<p>ב-clusters גדולים הוא אפילו לא בודק כל node. ברגע שמצא "מספיק" מועמדים הוא עוצר את הסינון, ו-<code>percentageOfNodesToScore</code> קובע כמה זה מספיק. הוא מוותר על בחירה מושלמת כדי לקבל בחירה מהירה.</p>
<p>אם אחרי הסינון נשארו <em>אפס</em> nodes, אין את מי לדרג. ה-Pod נשאר <code>Pending</code>, וה-scheduler כותב event שמסביר למה. זה ה-event של ה-Pod מהסיפור שלנו:</p>
<pre>0/12 nodes are available: 3 Insufficient memory,
4 node(s) had untolerated taint {dedicated: gpu},
5 node(s) didn't match Pod's node affinity/selector.</pre>
<p>הרבה אנשים רואים את השורה הראשונה ומפסיקים לקרוא. ההמשך שווה זהב, כי הוא מסביר כל אחד מ-12 ה-nodes: 3 + 4 + 5. בקבוצה הראשונה לא נשאר מספיק זיכרון לשריין. שתי האחרות נפסלו בגלל חוקים שמישהו כתב, אז בוא נסתכל על החוקים האלה.</p>`
      }
    },
    {
      h: { en: "Pulling Pods towards a node", he: "למשוך Pods אל node" },
      body: {
        en: `<p>Sometimes a Pod needs a certain kind of node: an ARM machine, a cheap spot instance, or simply not the same node as its twin. The Pod says so in its spec. This example uses several tools at once, so read it one block at a time:</p>
<pre>spec:
  nodeSelector:
    kubernetes.io/arch: arm64          # simple, hard requirement
  affinity:
    nodeAffinity:
      requiredDuringSchedulingIgnoredDuringExecution:
        nodeSelectorTerms:
        - matchExpressions:
          - { key: node.kubernetes.io/instance-type, operator: In, values: [m7g.large, m7g.xlarge] }
      preferredDuringSchedulingIgnoredDuringExecution:
      - weight: 50
        preference:
          matchExpressions:
          - { key: karpenter.sh/capacity-type, operator: In, values: [spot] }
    podAntiAffinity:
      requiredDuringSchedulingIgnoredDuringExecution:
      - labelSelector: { matchLabels: { app: api } }
        topologyKey: kubernetes.io/hostname   # never 2 api Pods on one node</pre>
<p>The first block, <strong>nodeSelector</strong>, is the simplest. The node must have exactly this label, and here it means an arm64 machine.</p>
<p><strong>nodeAffinity</strong> expresses the same idea with more freedom. It has operators such as In, NotIn, Exists and Gt, and it separates demands from wishes. The "required" part says the instance type must be one of two. The "preferred" part, with a weight of 50, says that spot would be nice, but if there is none, any suitable node will do.</p>
<p><strong>podAffinity</strong> and <strong>podAntiAffinity</strong> look at <em>other Pods</em> instead of at the node: "close to the cache", or "away from my own copies". The <code>topologyKey</code> defines what "close" means. It can be the same node (<code>hostname</code>) or the same zone (<code>topology.kubernetes.io/zone</code>). In our example, two <code>api</code> Pods can never share a node.</p>
<p>The long names end with "IgnoredDuringExecution", which means the rule is checked only when the Pod is placed. If the labels change later, Pods that are already running are <em>not</em> moved.</p>
<p>All of these are requests from the Pod's side. What if the node is the one that wants to choose?</p>`,
        he: `<p>לפעמים Pod צריך node מסוג מסוים: מכונת ARM, או spot instance זול, או פשוט לא את אותו node כמו העותק השני שלו. ה-Pod אומר את זה ב-spec שלו. הדוגמה הזאת משתמשת בכמה כלים בבת אחת, אז קרא אותה בלוק אחרי בלוק:</p>
<pre>spec:
  nodeSelector:
    kubernetes.io/arch: arm64          # simple, hard requirement
  affinity:
    nodeAffinity:
      requiredDuringSchedulingIgnoredDuringExecution:
        nodeSelectorTerms:
        - matchExpressions:
          - { key: node.kubernetes.io/instance-type, operator: In, values: [m7g.large, m7g.xlarge] }
      preferredDuringSchedulingIgnoredDuringExecution:
      - weight: 50
        preference:
          matchExpressions:
          - { key: karpenter.sh/capacity-type, operator: In, values: [spot] }
    podAntiAffinity:
      requiredDuringSchedulingIgnoredDuringExecution:
      - labelSelector: { matchLabels: { app: api } }
        topologyKey: kubernetes.io/hostname   # never 2 api Pods on one node</pre>
<p>הבלוק הראשון, <strong>nodeSelector</strong>, הוא הפשוט ביותר. ל-node חייב להיות בדיוק ה-label הזה, וכאן הכוונה היא למכונת arm64.</p>
<p><strong>nodeAffinity</strong> מבטא את אותו רעיון עם יותר חופש. יש בו אופרטורים כמו In, NotIn, Exists ו-Gt, והוא מפריד בין דרישות לבין העדפות. החלק של "required" אומר שסוג ה-instance חייב להיות אחד מהשניים. החלק של "preferred", עם משקל 50, אומר ש-spot יהיה נחמד, אבל אם אין, כל node מתאים בסדר.</p>
<p><strong>podAffinity</strong> ו-<strong>podAntiAffinity</strong> מסתכלים על <em>Pods אחרים</em> ולא על ה-node: "קרוב ל-cache", או "רחוק מה-replicas של עצמי". ה-<code>topologyKey</code> מגדיר מה זה "קרוב". זה יכול להיות אותו node (<code>hostname</code>) או אותו zone (<code>topology.kubernetes.io/zone</code>). בדוגמה שלנו, שני Pods של <code>api</code> אף פעם לא יהיו על אותו node.</p>
<p>השמות הארוכים נגמרים ב-"IgnoredDuringExecution", כלומר החוק נבדק רק בזמן השיבוץ. אם ה-labels משתנים אחר כך, Pods שכבר רצים <em>לא</em> מפונים.</p>
<p>כל אלה בקשות מהצד של ה-Pod. ומה אם ה-node הוא זה שרוצה לבחור?</p>`
      }
    },
    {
      h: { en: "Keeping Pods away from a node", he: "להרחיק Pods מ-node" },
      body: {
        en: `<p>GPU machines are expensive, and you don't want an ordinary web Pod to take one. With affinity you'd have to ask every team to avoid those nodes. A <strong>taint</strong> turns it around: the <em>node</em> says "keep out, unless you tolerate me". Here we put a taint on a node, and then let GPU workloads in with a <strong>toleration</strong>:</p>
<pre>kubectl taint nodes gpu-node-1 dedicated=gpu:NoSchedule

# in the Pod spec of GPU workloads:
tolerations:
- key: dedicated
  operator: Equal
  value: gpu
  effect: NoSchedule</pre>
<p>The last word of the taint, <code>NoSchedule</code>, is the effect. There are three:</p>
<table>
<tr><th>Effect</th><th>Meaning</th></tr>
<tr><td>NoSchedule</td><td>New Pods without a toleration won't be placed</td></tr>
<tr><td>PreferNoSchedule</td><td>Avoid if possible</td></tr>
<tr><td>NoExecute</td><td>Also evicts running Pods that don't tolerate it</td></tr>
</table>
<p>Now an important detail that almost everyone gets wrong once. A toleration <em>permits</em> a Pod to use the node, but it doesn't <em>attract</em> it there. Your GPU Pod may still land on an ordinary node. For dedicated nodes you need both: a taint to keep the others out, <strong>and</strong> nodeAffinity to bring the right Pods in.</p>
<p>You have been living with a taint already. Control-plane nodes carry <code>node-role.kubernetes.io/control-plane:NoSchedule</code>, and that's why your Pods never land on them.</p>
<blockquote>💡 Real world: Kubernetes also puts taints on sick nodes by itself: <code>node.kubernetes.io/not-ready</code>, <code>unreachable</code>, <code>memory-pressure</code> and <code>disk-pressure</code>. DaemonSets tolerate most of them automatically, so your log agent keeps running on a node in trouble.</blockquote>
<p>A sick node raises the next question: what happens to Pods that are already on it?</p>`,
        he: `<p>מכונות GPU הן יקרות, ואתה לא רוצה ש-Pod רגיל של web יתפוס אחת. עם affinity היית צריך לבקש מכל צוות להתרחק מה-nodes האלה. <strong>Taint</strong> הופך את זה: ה-<em>node</em> אומר "אין כניסה, אלא אם אתה סובל אותי". כאן אנחנו שמים taint על node, ואז מכניסים את ה-workloads של ה-GPU בעזרת <strong>toleration</strong>:</p>
<pre>kubectl taint nodes gpu-node-1 dedicated=gpu:NoSchedule

# in the Pod spec of GPU workloads:
tolerations:
- key: dedicated
  operator: Equal
  value: gpu
  effect: NoSchedule</pre>
<p>המילה האחרונה ב-taint, <code>NoSchedule</code>, היא ה-effect. יש שלושה כאלה:</p>
<table>
<tr><th>Effect</th><th>משמעות</th></tr>
<tr><td>NoSchedule</td><td>Pods חדשים בלי toleration לא ישובצו</td></tr>
<tr><td>PreferNoSchedule</td><td>להימנע אם אפשר</td></tr>
<tr><td>NoExecute</td><td>גם מפנה Pods רצים שאין להם toleration</td></tr>
</table>
<p>ועכשיו פרט חשוב, שכמעט כולם טועים בו פעם אחת. Toleration <em>מרשה</em> ל-Pod להשתמש ב-node, אבל לא <em>מושך</em> אותו לשם. ה-Pod של ה-GPU עדיין יכול לנחות על node רגיל. ל-nodes ייעודיים צריך את שניהם: taint שישאיר אחרים בחוץ, <strong>וגם</strong> nodeAffinity שימשוך את ה-Pods הנכונים פנימה.</p>
<p>אתה כבר חי עם taint אחד. על nodes של ה-control plane יש <code>node-role.kubernetes.io/control-plane:NoSchedule</code>, ובגלל זה ה-Pods שלך אף פעם לא נוחתים שם.</p>
<blockquote>💡 מהשטח: Kubernetes גם שם בעצמו taints על nodes חולים: <code>node.kubernetes.io/not-ready</code>, <code>unreachable</code>, <code>memory-pressure</code> ו-<code>disk-pressure</code>. ה-DaemonSets סובלים את רובם אוטומטית, ולכן ה-log agent שלך ממשיך לרוץ גם על node שיש בו בעיה.</blockquote>
<p>כש-node חולה עולה השאלה הבאה: מה קורה ל-Pods שכבר נמצאים עליו?</p>`
      }
    },
    {
      h: { en: "When a node or a whole zone disappears", he: "כש-node או zone שלם נעלמים" },
      body: {
        en: `<p>The best preparation is not to have all your Pods in one place. You can ask for that directly:</p>
<pre>topologySpreadConstraints:
- maxSkew: 1
  topologyKey: topology.kubernetes.io/zone
  whenUnsatisfiable: DoNotSchedule
  labelSelector: { matchLabels: { app: api } }</pre>
<p>It says that the number of <code>api</code> Pods in each zone may differ by 1 at most. With 6 replicas over 3 availability zones you get 2/2/2, so losing a whole zone costs you a third of the capacity and not all of it. Compare it to anti-affinity, which gets stuck as soon as you have more replicas than nodes.</p>
<p>Now suppose <strong>a node really dies</strong>. Its kubelet used to send a heartbeat (a Lease object) every 10s, and the heartbeats stop. After ~50s the node controller marks the node <code>NotReady</code> and adds the taint <code>unreachable:NoExecute</code>. By default every Pod tolerates that taint for <strong>300 seconds</strong>. So only about 5 minutes later are the Pods evicted and replaced on other nodes. Until then, you're running with whatever is left.</p>
<p>Pods of a StatefulSet are an exception: they are <em>not</em> force-replaced automatically. The old Pod may still be alive behind a broken network, and two writers on one disk would be worse than waiting.</p>
<blockquote>⚠️ Production tip: many disruptions are <em>voluntary</em>: a node drain, an upgrade, Karpenter consolidating nodes. Protect yourself with a PodDisruptionBudget, for example <code>minAvailable: 2</code> or <code>maxUnavailable: 1</code>. Without one, a drain can take all your replicas at once.</blockquote>
<p>Let's finish with our Pending Pod. The event said that 3 nodes had insufficient memory. Real usage was low, but the <em>requests</em> were already taken, so the fix is right-sizing or another node. Another 4 had the taint <code>dedicated: gpu</code>, and they were right to refuse. And 5 didn't match the Pod's own affinity rule, so check the labels there first. The dashboard showed usage, and the scheduler was reading rules and requests.</p>
<blockquote>💡 What to remember: filter, score, bind. Affinity attracts, a taint repels, and a toleration only permits. When a Pod is Pending, read the whole event.</blockquote>
<p>If the answer is that you really need more nodes, continue to <a href="#/lesson/k8s-autoscaling">autoscaling</a>. To go further with dedicated nodes, read <a href="#/lesson/k8s-taints-deep">taints and tolerations in depth</a>.</p>`,
        he: `<p>ההכנה הכי טובה היא לא להחזיק את כל ה-Pods במקום אחד. אפשר לבקש את זה ישירות:</p>
<pre>topologySpreadConstraints:
- maxSkew: 1
  topologyKey: topology.kubernetes.io/zone
  whenUnsatisfiable: DoNotSchedule
  labelSelector: { matchLabels: { app: api } }</pre>
<p>זה אומר שמספר ה-Pods של <code>api</code> בכל zone יכול להיות שונה ב-1 לכל היותר. עם 6 replicas על 3 AZs מקבלים 2/2/2, ולכן נפילה של zone שלם עולה לך שליש מהקיבולת ולא את כולה. השווה את זה ל-anti-affinity, שנתקע ברגע שיש יותר replicas מ-nodes.</p>
<p>עכשיו נניח ש-<strong>node באמת מת</strong>. ה-kubelet שלו שלח heartbeat (אובייקט Lease) כל 10 שניות, וה-heartbeats מפסיקים. אחרי כ-50 שניות ה-node controller מסמן את ה-node כ-<code>NotReady</code> ומוסיף לו taint של <code>unreachable:NoExecute</code>. כברירת מחדל כל Pod סובל את ה-taint הזה במשך <strong>300 שניות</strong>. לכן רק בערך 5 דקות אחר כך ה-Pods מפונים ומוחלפים על nodes אחרים. עד אז אתה רץ עם מה שנשאר.</p>
<p>Pods של StatefulSet הם יוצאי דופן: הם <em>לא</em> מוחלפים אוטומטית בכוח. ה-Pod הישן אולי עדיין חי מאחורי רשת מנותקת, ושני כותבים על אותו דיסק גרועים יותר מהמתנה.</p>
<blockquote>⚠️ טיפ לפרודקשן: הרבה disruptions הם <em>רצוניים</em>: drain של node, שדרוג, consolidation של Karpenter. הגן על עצמך עם PodDisruptionBudget, למשל <code>minAvailable: 2</code> או <code>maxUnavailable: 1</code>. בלעדיו, drain יכול לקחת לך את כל ה-replicas בבת אחת.</blockquote>
<p>נסיים עם ה-Pod שלנו שנשאר ב-Pending. ה-event אמר שב-3 nodes אין מספיק זיכרון. השימוש האמיתי היה נמוך, אבל ה-<em>requests</em> כבר היו תפוסים, אז התיקון הוא right-sizing או node נוסף. על 4 אחרים היה ה-taint של <code>dedicated: gpu</code>, והם צדקו כשסירבו. ו-5 לא התאימו לחוק ה-affinity של ה-Pod עצמו, אז שם בודקים קודם את ה-labels. ה-dashboard הראה שימוש, וה-scheduler קרא חוקים ו-requests.</p>
<blockquote>💡 מה לזכור: מסננים, מדרגים, משבצים. Affinity מושך, taint דוחה, ו-toleration רק מרשה. כש-Pod נמצא ב-Pending, קרא את ה-event עד הסוף.</blockquote>
<p>אם התשובה היא שבאמת צריך עוד nodes, המשך אל השיעור על <a href="#/lesson/k8s-autoscaling">autoscaling</a>. כדי להתקדם עם nodes ייעודיים, קרא את <a href="#/lesson/k8s-taints-deep">השיעור המעמיק על taints ו-tolerations</a>.</p>`
      }
    }
  ],
  diagram: `Pod api (requests 1 CPU / 2Gi, tolerates gpu? no, spread by zone)
 nodes:   n1(a)  n2(a)  n3(b)  n4(b,gpu-taint)  n5(c, 0.5 CPU free)
 FILTER:   ok     ok     ok     X taint          X Insufficient cpu
 SCORE:    62     71     88  <- zone b has fewest api Pods + most free resources
 BIND:                  n3   -> kubelet on n3 starts the Pod
 node n3 dies -> NotReady (~50s) -> taint unreachable:NoExecute -> evict after 300s -> reschedule`,
  handsOn: [
    { cmd: "kubectl get pods --field-selector=status.phase=Pending -A", what: { en: "Find every Pod that's stuck waiting for a node.", he: "למצוא כל Pod שתקוע ומחכה ל-node." } },
    { cmd: "kubectl describe pod POD | sed -n '/Events/,$p'", what: { en: "Read the FailedScheduling event that explains exactly which filter rejected which nodes.", he: "לקרוא את ה-event של FailedScheduling שמסביר בדיוק איזה filter דחה אילו nodes." } },
    { cmd: "kubectl get nodes -L topology.kubernetes.io/zone,node.kubernetes.io/instance-type", what: { en: "Show nodes with their zone and instance type labels as columns.", he: "להציג nodes עם ה-labels של zone ו-instance type כעמודות." } },
    { cmd: "kubectl describe node NODE | grep -i taints", what: { en: "See which taints a node carries.", he: "לראות אילו taints יש על node." } },
    { cmd: "kubectl drain NODE --ignore-daemonsets --delete-emptydir-data", what: { en: "Safely evict Pods (respecting PDBs) before maintenance; kubectl uncordon NODE to bring it back.", he: "לפנות Pods בצורה בטוחה (תוך כיבוד PDBs) לפני תחזוקה; kubectl uncordon NODE כדי להחזיר." } }
  ],
  mnemonic: {
    en: "\"Affinity attracts, taints repel, tolerations permit.\" And the scheduler's motto: \"Filter, Score, Bind — FSB.\"",
    he: "\"Affinity מושך, taint דוחה, toleration מרשה.\" והמוטו של ה-scheduler: \"מסננים, מדרגים, משבצים.\""
  },
  pitfalls: [
    { en: "Adding a toleration and expecting Pods to go to the tainted nodes. Tolerations only allow; add nodeAffinity to attract.", he: "להוסיף toleration ולצפות שה-Pods ילכו ל-nodes עם ה-taint. Toleration רק מרשה; צריך nodeAffinity כדי למשוך." },
    { en: "Required pod anti-affinity per hostname with more replicas than nodes: the extra replicas stay Pending forever. Use topologySpreadConstraints or 'preferred'.", he: "Required pod anti-affinity לפי hostname עם יותר replicas מ-nodes: ה-replicas העודפים נשארים Pending לנצח. להשתמש ב-topologySpreadConstraints או ב-'preferred'." },
    { en: "A PVC bound to an EBS volume in us-east-1a, but no nodes with capacity in 1a: the Pod is Pending with a volume node affinity conflict. Use WaitForFirstConsumer.", he: "PVC שקשור ל-EBS volume ב-us-east-1a, אבל אין nodes עם מקום ב-1a: ה-Pod נשאר Pending עם volume node affinity conflict. להשתמש ב-WaitForFirstConsumer." },
    { en: "No PodDisruptionBudget: a routine node upgrade drains all replicas of a service at the same time.", he: "בלי PodDisruptionBudget: שדרוג node שגרתי מפנה את כל ה-replicas של service באותו רגע." }
  ],
  interview: [
    {
      q: { en: "A Pod is stuck in Pending. How do you debug it?", he: "Pod תקוע ב-Pending. איך מדבגים?" },
      a: { en: "kubectl describe pod → read the FailedScheduling event (e.g. '0/5 nodes available: 3 Insufficient cpu, 2 untolerated taint'). Then check: requests vs node allocatable, nodeSelector/affinity labels, taints, PVC binding/zones, ResourceQuota. If it's capacity, check whether the cluster autoscaler is scaling up or blocked by max nodes.", he: "kubectl describe pod ← לקרוא את ה-event של FailedScheduling (למשל '0/5 nodes available: 3 Insufficient cpu, 2 untolerated taint'). אחר כך לבדוק: requests מול allocatable, labels של nodeSelector/affinity, taints, binding/zones של PVC, ResourceQuota. אם זו קיבולת – לבדוק אם ה-cluster autoscaler עולה או חסום ע\"י max nodes." }
    },
    {
      q: { en: "How would you make sure a service survives an availability-zone outage?", he: "איך תוודא ש-service שורד נפילה של availability zone?" },
      a: { en: "Run enough replicas, spread them with topologySpreadConstraints on topology.kubernetes.io/zone (maxSkew 1), have node groups in every AZ, use a PDB, keep enough headroom (or fast autoscaling) so the surviving zones can absorb the load, and make sure stateful dependencies are multi-AZ too.", he: "להריץ מספיק replicas, לפזר אותם עם topologySpreadConstraints על topology.kubernetes.io/zone (maxSkew 1), node groups בכל AZ, PDB, מספיק headroom (או autoscaling מהיר) כדי שה-zones השורדים יספגו את העומס, ולוודא שגם התלויות ה-stateful הן multi-AZ." }
    }
  ],
  quiz: [
    {
      q: { en: "Event: '0/6 nodes are available: 6 Insufficient memory'. Real memory usage on nodes is only 40%. Why?", he: "Event: '0/6 nodes are available: 6 Insufficient memory'. השימוש האמיתי בזיכרון ב-nodes הוא רק 40%. למה?" },
      options: [
        { en: "metrics-server is reporting wrong numbers", he: "metrics-server מדווח מספרים לא נכונים" },
        { en: "The scheduler counts requests, and the sum of requests is near allocatable", he: "ה-scheduler סופר requests, וסכום ה-requests קרוב ל-allocatable" },
        { en: "The nodes have a memory-pressure taint", he: "על ה-nodes יש taint של memory-pressure" },
        { en: "Memory limits are too low", he: "ה-memory limits נמוכים מדי" }
      ],
      answer: 1,
      explain: { en: "Scheduling is based on requests, not usage. Over-requested Pods make nodes look full. Right-size requests or add nodes.", he: "Scheduling מבוסס על requests, לא על שימוש. Pods עם over-request גורמים ל-nodes להיראות מלאים. לעשות right-sizing או להוסיף nodes." }
    },
    {
      q: { en: "You taint GPU nodes with dedicated=gpu:NoSchedule and add a matching toleration to your ML Pods. What else is needed so ML Pods actually run on GPU nodes?", he: "שמת taint על GPU nodes עם dedicated=gpu:NoSchedule והוספת toleration תואם ל-Pods של ML. מה עוד צריך כדי שה-Pods של ML באמת ירוצו על GPU nodes?" },
      options: [
        { en: "Nothing, tolerations attract Pods", he: "כלום, tolerations מושכים Pods" },
        { en: "A NoExecute taint instead", he: "Taint מסוג NoExecute במקום" },
        { en: "A PodDisruptionBudget", he: "PodDisruptionBudget" },
        { en: "nodeAffinity/nodeSelector for the GPU node label (and a GPU resource request)", he: "nodeAffinity/nodeSelector ל-label של ה-GPU node (ו-request ל-GPU)" }
      ],
      answer: 3,
      explain: { en: "A toleration only lets a Pod onto tainted nodes; without affinity it may still land on regular nodes. Requesting nvidia.com/gpu also forces GPU nodes.", he: "Toleration רק מרשה ל-Pod להיכנס ל-nodes עם taint; בלי affinity הוא עדיין יכול לנחות על nodes רגילים. Request של nvidia.com/gpu גם מכריח GPU nodes." }
    },
    {
      q: { en: "A node loses network. Roughly when are its (Deployment) Pods recreated elsewhere, with default settings?", he: "Node מאבד רשת. בערך מתי ה-Pods שלו (של Deployment) נוצרים במקום אחר, עם הגדרות ברירת מחדל?" },
      options: [
        { en: "Immediately", he: "מיד" },
        { en: "After ~10 seconds", he: "אחרי כ-10 שניות" },
        { en: "After ~5-6 minutes (NotReady detection + 300s toleration)", he: "אחרי כ-5-6 דקות (זיהוי NotReady + toleration של 300 שניות)" },
        { en: "Never, until an admin intervenes", he: "אף פעם, עד שאדמין מתערב" }
      ],
      answer: 2,
      explain: { en: "~50s to mark NotReady, then the default tolerationSeconds: 300 for unreachable/not-ready. You can lower tolerationSeconds for faster failover.", he: "כ-50 שניות לסימון NotReady, ואז tolerationSeconds: 300 ברירת מחדל ל-unreachable/not-ready. אפשר להוריד את tolerationSeconds בשביל failover מהיר יותר." }
    }
  ],
  playground: "scheduler",
  related: ["k8s-resources", "k8s-autoscaling", "k8s-storage", "k8s-debugging"]
});

// ---------------------------------------------------------------------------
// 8. Autoscaling
// ---------------------------------------------------------------------------
INFRA.lessons.push({
  id: "k8s-autoscaling",
  track: "kubernetes",
  order: 8,
  icon: "📈",
  level: 2,
  minutes: 14,
  title: { en: "Autoscaling: HPA, VPA, Cluster Autoscaler, Karpenter & KEDA", he: "Autoscaling: HPA, VPA, Cluster Autoscaler, Karpenter ו-KEDA" },
  tldr: {
    en: "HPA adds Pods, VPA resizes Pods, Cluster Autoscaler/Karpenter add nodes for Pending Pods, KEDA scales on events like queue depth — and all of them react with lag.",
    he: "HPA מוסיף Pods, VPA משנה גודל של Pods, Cluster Autoscaler/Karpenter מוסיפים nodes ל-Pods ב-Pending, KEDA עושה scale לפי events כמו עומק תור – וכולם מגיבים באיחור."
  },
  intro: {
    en: `<p>Your company's ad runs on TV at 20:00. You aren't worried, because autoscaling is on: more users, more Pods. At 20:01 the site is crawling. At 20:04 everything is fine again, with three times as many Pods, and most of the people who saw the ad are gone.</p>
<p>Nothing was broken. Each autoscaler did exactly what it's built to do, and it took a few minutes. In this lesson we'll meet them one by one: the one that adds Pods, the one that resizes them, and the ones that add machines. Then we'll add up where those minutes went, and you'll know how to prepare for the next ad.</p>`,
    he: `<p>הפרסומת של החברה שלך עולה בטלוויזיה ב-20:00. אתה לא מודאג, כי ה-autoscaling דלוק: יותר משתמשים, יותר Pods. ב-20:01 האתר זוחל. ב-20:04 הכול שוב בסדר, עם פי שלושה Pods, ורוב האנשים שראו את הפרסומת כבר הלכו.</p>
<p>שום דבר לא היה שבור. כל autoscaler עשה בדיוק את מה שהוא בנוי לעשות, וזה לקח כמה דקות. בשיעור הזה נכיר אותם אחד אחד: זה שמוסיף Pods, זה שמשנה את הגודל שלהם, ואלה שמוסיפים מכונות. אחר כך נחשב לאן הלכו הדקות האלה, ותדע איך להתכונן לפרסומת הבאה.</p>`
  },
  analogy: {
    en: "A restaurant on a Friday night. HPA is the shift manager calling in more waiters when each waiter has too many tables. VPA is deciding a waiter needs a bigger tray. The Cluster Autoscaler is the owner renting the empty shop next door when there's literally no floor space for more tables — which takes a while (minutes, not seconds). KEDA watches the line outside the door rather than how sweaty the waiters are.",
    he: "מסעדה בשישי בערב. HPA הוא מנהל המשמרת שמזמין עוד מלצרים כשלכל מלצר יש יותר מדי שולחנות. VPA זה להחליט שמלצר צריך מגש גדול יותר. ה-Cluster Autoscaler הוא הבעלים ששוכר את החנות הריקה ליד כשאין פיזית מקום לעוד שולחנות – וזה לוקח זמן (דקות, לא שניות). KEDA מסתכל על התור בחוץ ולא על כמה המלצרים מזיעים."
  },
  sections: [
    {
      h: { en: "HPA: how many Pods do we need?", he: "HPA: כמה Pods צריך?" },
      body: {
        en: `<p>The Horizontal Pod Autoscaler (HPA) changes the number of Pods. Every 15 seconds it compares a metric with the target you chose, and calculates:</p>
<pre>desiredReplicas = ceil( currentReplicas * currentMetric / targetMetric )

e.g. 4 Pods at 90% avg CPU, target 60%:  ceil(4 * 90/60) = ceil(6.0) = 6</pre>
<p>The idea is simple proportion. If the Pods are working at one and a half times the target, you need one and a half times as many Pods.</p>
<p>There's a trap in the word "utilization". For the HPA, <strong>CPU utilization is a percentage of the request</strong>, not of the node and not of the limit. If the container has no CPU request, there's nothing to divide by, and the HPA can't calculate anything.</p>
<p>Here is a complete one. It keeps the average at 60%, with between 3 and 30 Pods:</p>
<pre>apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata: { name: api }
spec:
  scaleTargetRef: { apiVersion: apps/v1, kind: Deployment, name: api }
  minReplicas: 3
  maxReplicas: 30
  metrics:
  - type: Resource
    resource: { name: cpu, target: { type: Utilization, averageUtilization: 60 } }
  behavior:
    scaleDown:
      stabilizationWindowSeconds: 300    # default: wait 5 min before shrinking
      policies: [{ type: Percent, value: 50, periodSeconds: 60 }]</pre>
<p>The <code>behavior</code> part makes it careful on the way down: it waits 5 minutes before shrinking, and then removes at most half of the Pods per minute. The HPA also has a 10% tolerance, so between 0.9 and 1.1 of the target it does nothing. Both prevent flapping, which is adding and removing Pods over and over.</p>
<p>CPU isn't your only option. Custom metrics such as requests per second (RPS) or latency can come through the Prometheus Adapter or KEDA. In every case, choose <code>maxReplicas</code> with care. An HPA will happily scale a memory leak to 30 Pods, or open so many connections that it knocks down your own database.</p>
<p>More Pods help when the load can be divided. But what if every Pod has the wrong size to begin with?</p>`,
        he: `<p>ה-Horizontal Pod Autoscaler (HPA) משנה את מספר ה-Pods. כל 15 שניות הוא משווה מטריקה ליעד שבחרת, ומחשב:</p>
<pre>desiredReplicas = ceil( currentReplicas * currentMetric / targetMetric )

e.g. 4 Pods at 90% avg CPU, target 60%:  ceil(4 * 90/60) = ceil(6.0) = 6</pre>
<p>הרעיון הוא יחס פשוט. אם ה-Pods עובדים פי אחד וחצי מהיעד, צריך פי אחד וחצי Pods.</p>
<p>יש מלכודת במילה "utilization". מבחינת ה-HPA, <strong>utilization של CPU הוא אחוז מה-request</strong>, לא מה-node ולא מה-limit. אם לקונטיינר אין CPU request, אין במה לחלק, וה-HPA לא יכול לחשב כלום.</p>
<p>הנה אחד שלם. הוא שומר על ממוצע של 60%, עם 3 עד 30 Pods:</p>
<pre>apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata: { name: api }
spec:
  scaleTargetRef: { apiVersion: apps/v1, kind: Deployment, name: api }
  minReplicas: 3
  maxReplicas: 30
  metrics:
  - type: Resource
    resource: { name: cpu, target: { type: Utilization, averageUtilization: 60 } }
  behavior:
    scaleDown:
      stabilizationWindowSeconds: 300    # default: wait 5 min before shrinking
      policies: [{ type: Percent, value: 50, periodSeconds: 60 }]</pre>
<p>החלק של <code>behavior</code> גורם לו להיזהר בדרך למטה: הוא מחכה 5 דקות לפני שהוא מקטין, ואז מוריד לכל היותר חצי מה-Pods בדקה. ל-HPA יש גם tolerance של 10%, ולכן בין 0.9 ל-1.1 מהיעד הוא לא עושה כלום. שני הדברים מונעים flapping, כלומר להוסיף ולהוריד Pods שוב ושוב.</p>
<p>CPU הוא לא האפשרות היחידה. מטריקות custom, כמו בקשות לשנייה (RPS) או latency, יכולות להגיע דרך Prometheus Adapter או KEDA. בכל מקרה, בחר <code>maxReplicas</code> בזהירות. ה-HPA ישמח לעשות scale לדליפת זיכרון עד 30 Pods, או לפתוח כל כך הרבה connections שהוא יפיל את ה-DB שלך.</p>
<p>עוד Pods עוזרים כשאפשר לחלק את העומס. אבל מה אם הגודל של כל Pod שגוי מההתחלה?</p>`
      }
    },
    {
      h: { en: "VPA: how big should a Pod be?", he: "VPA: כמה גדול Pod צריך להיות?" },
      body: {
        en: `<p>The Vertical Pod Autoscaler (VPA) looks at real usage and suggests better <em>requests</em>. You choose how far it may go:</p>
<ul>
<li><code>Off</code> only gives recommendations, and you read them with <code>kubectl describe vpa api</code>. This is the safest and most popular mode: free advice about right-sizing.</li>
<li><code>Initial</code> sets the requests when a Pod is created, and never touches it again.</li>
<li><code>Recreate</code> evicts Pods in order to apply the new size. <code>InPlaceOrRecreate</code>, in newer versions, first tries to resize the running Pod. (<code>Auto</code> is an old name for <code>Recreate</code>, now deprecated.)</li>
</ul>
<p>It sounds natural to turn on both autoscalers, but don't let HPA and VPA act on the <em>same</em> metric. Suppose the VPA raises the CPU request. The utilization is a percentage of the request, so it drops. The HPA sees a lower number and removes Pods, the remaining ones work harder, and the VPA raises the request again.</p>
<p>The common arrangement is HPA on CPU or RPS for the number of Pods, with VPA in <code>Off</code> mode as an advisor, or with VPA on memory only.</p>
<blockquote>💡 Real world: Kubernetes now supports in-place Pod resize, which changes requests and limits without restarting the container. It makes vertical scaling much less disruptive, but check your version and runtime before you rely on it.</blockquote>
<p>Both of these assume that there's room on some node. On the evening of the ad, there wasn't.</p>`,
        he: `<p>ה-Vertical Pod Autoscaler (VPA) מסתכל על השימוש בפועל ומציע <em>requests</em> טובים יותר. אתה בוחר עד כמה מותר לו להתערב:</p>
<ul>
<li><code>Off</code> רק נותן המלצות, וקוראים אותן עם <code>kubectl describe vpa api</code>. זה המצב הבטוח והפופולרי ביותר: יועץ right-sizing בחינם.</li>
<li><code>Initial</code> קובע את ה-requests כש-Pod נוצר, ולא נוגע בו יותר.</li>
<li><code>Recreate</code> מפנה Pods כדי להחיל את הגודל החדש. <code>InPlaceOrRecreate</code>, בגרסאות חדשות, קודם מנסה לשנות את הגודל של ה-Pod בזמן שהוא רץ. (השם <code>Auto</code> הוא שם ישן ל-<code>Recreate</code>, והוא deprecated.)</li>
</ul>
<p>נשמע טבעי להדליק את שניהם, אבל אל תיתן ל-HPA ול-VPA לפעול על <em>אותה</em> מטריקה. נניח שה-VPA מעלה את ה-CPU request. ה-utilization הוא אחוז מה-request, ולכן הוא יורד. ה-HPA רואה מספר נמוך יותר ומוריד Pods, אלה שנשארו עובדים קשה יותר, וה-VPA שוב מעלה את ה-request.</p>
<p>הסידור הנפוץ הוא HPA על CPU או RPS בשביל מספר ה-Pods, ו-VPA במצב <code>Off</code> בתור יועץ, או VPA על זיכרון בלבד.</p>
<blockquote>💡 מהשטח: Kubernetes תומך היום ב-in-place Pod resize, שמשנה requests ו-limits בלי restart לקונטיינר. זה הופך scaling אנכי להרבה פחות מפריע, אבל בדוק את הגרסה ואת ה-runtime שלך לפני שאתה סומך על זה.</blockquote>
<p>שניהם מניחים שיש מקום על node כלשהו. בערב של הפרסומת לא היה.</p>`
      }
    },
    {
      h: { en: "When the machines run out", he: "כשנגמרות המכונות" },
      body: {
        en: `<p>The HPA creates Pods, but it doesn't create machines. If no node has room, the new Pods wait in <code>Pending</code>, and that's the signal node autoscalers listen to: <strong>Pending Pods with an "Insufficient" reason</strong>. They don't react to CPU usage. A cluster at 99% CPU with no Pending Pods won't get another node.</p>
<p>The <strong>Cluster Autoscaler (CA)</strong> works with groups of nodes that you defined in advance, such as AWS ASGs or GKE node pools. It asks "would this Pod fit on a new node from group X?", and if so, makes the group bigger. It also removes a node when less than about 50% of it has been requested for 10 minutes and its Pods can move elsewhere.</p>
<p><strong>Karpenter</strong> has no groups. It looks at what the Pending Pods need and directly launches the cheapest instance type that fits. You give it a wide list of what is allowed:</p>
<pre>apiVersion: karpenter.sh/v1
kind: NodePool
metadata: { name: default }
spec:
  template:
    spec:
      requirements:
      - { key: karpenter.sh/capacity-type, operator: In, values: [spot, on-demand] }
      - { key: kubernetes.io/arch, operator: In, values: [arm64, amd64] }
      nodeClassRef: { group: karpenter.k8s.aws, kind: EC2NodeClass, name: default }
  limits: { cpu: "500" }
  disruption: { consolidationPolicy: WhenEmptyOrUnderutilized }</pre>
<p>This NodePool allows spot and on-demand, arm64 and amd64, and stops at 500 CPUs in total. The last line turns on <em>consolidation</em>: Karpenter replaces several half-empty nodes with one cheaper node.</p>
<p>A new machine solves the shortage, but starting one takes time. And CPU isn't always the thing that tells you there's work to do.</p>`,
        he: `<p>ה-HPA יוצר Pods, אבל הוא לא יוצר מכונות. אם לאף node אין מקום, ה-Pods החדשים מחכים ב-<code>Pending</code>, וזה הסיגנל שה-node autoscalers מקשיבים לו: <strong>Pods ב-Pending עם סיבת "Insufficient"</strong>. הם לא מגיבים לשימוש ב-CPU. ל-cluster שנמצא על 99% CPU בלי אף Pod ב-Pending לא יתווסף node.</p>
<p>ה-<strong>Cluster Autoscaler (CA)</strong> עובד עם קבוצות nodes שהגדרת מראש (node groups), כמו AWS ASGs או GKE node pools. הוא שואל "האם ה-Pod הזה ייכנס ל-node חדש מקבוצה X?", ואם כן, מגדיל את הקבוצה. הוא גם מוריד node כשפחות מ-50% ממנו בערך מבוקש (requests) במשך 10 דקות, וה-Pods שלו יכולים לעבור למקום אחר.</p>
<p>ל-<strong>Karpenter</strong> אין קבוצות. הוא מסתכל על מה שה-Pods ב-Pending צריכים, ומרים ישירות את סוג ה-instance הכי זול שמתאים. אתה נותן לו רשימה רחבה של מה שמותר:</p>
<pre>apiVersion: karpenter.sh/v1
kind: NodePool
metadata: { name: default }
spec:
  template:
    spec:
      requirements:
      - { key: karpenter.sh/capacity-type, operator: In, values: [spot, on-demand] }
      - { key: kubernetes.io/arch, operator: In, values: [arm64, amd64] }
      nodeClassRef: { group: karpenter.k8s.aws, kind: EC2NodeClass, name: default }
  limits: { cpu: "500" }
  disruption: { consolidationPolicy: WhenEmptyOrUnderutilized }</pre>
<p>ה-NodePool הזה מרשה spot וגם on-demand, arm64 וגם amd64, ועוצר ב-500 CPUs בסך הכול. השורה האחרונה מפעילה <em>consolidation</em>: Karpenter מחליף כמה nodes חצי ריקים ב-node אחד זול יותר.</p>
<p>מכונה חדשה פותרת את המחסור, אבל לוקח זמן להרים אותה. וגם לא תמיד ה-CPU הוא זה שמספר לך שיש עבודה.</p>`
      }
    },
    {
      h: { en: "Where the minutes went", he: "לאן הלכו הדקות" },
      body: {
        en: `<p>Think of a worker that sends emails. It mostly waits for the network, so its CPU is low even when thousands of messages are waiting. <strong>KEDA</strong> (Kubernetes Event-Driven Autoscaling) scales by <em>what is waiting</em>: the lag of a Kafka consumer, the length of an SQS or RabbitMQ queue, the size of a Redis list, a Prometheus query, or a time window (cron).</p>
<pre>apiVersion: keda.sh/v1alpha1
kind: ScaledObject
metadata: { name: email-worker }
spec:
  scaleTargetRef: { name: email-worker }
  minReplicaCount: 0
  maxReplicaCount: 50
  triggers:
  - type: aws-sqs-queue
    metadata: { queueURL: https://sqs.eu-west-1.amazonaws.com/123/emails, queueLength: "20" }</pre>
<p>This asks for one worker per 20 messages, up to 50 workers. When the queue is empty it goes down to <strong>zero</strong>, which is perfect for work that comes a few times a day.</p>
<p>Now let's return to the ad and add up the delays between the first extra user and the first extra Pod that serves traffic:</p>
<ul>
<li>The metrics are collected: 15-60s.</li>
<li>The HPA wakes up: 15s.</li>
<li>The Pods are scheduled. If there is no room, a new node is needed: 45-120s or more.</li>
<li>The image is pulled: 5-60s.</li>
<li>The app starts, and a JVM warms up: 10-60s. Then readiness has to pass.</li>
</ul>
<p>Together that's realistically <strong>1-4 minutes</strong>, which is exactly what we saw. Autoscaling handles a hill well, but not a cliff.</p>
<blockquote>⚠️ Production tip: for a spike you know about (a TV ad, Black Friday, everybody logging in at 9:00), scale up before it with a higher <code>minReplicas</code> or a KEDA cron trigger. For spikes you don't know about, keep headroom: a target of 60%, not 90%. Small images help too, and so do low-priority "balloon" Pods, which hold spare nodes and give up their place at once when real Pods need it.</blockquote>
<blockquote>💡 What to remember: HPA adds Pods, VPA changes their size, Cluster Autoscaler and Karpenter add nodes for Pending Pods, and KEDA counts the queue. All of them arrive late, so leave room for the first few minutes.</blockquote>
<p>To see how these autoscalers behave when they work side by side, continue to <a href="#/lesson/k8s-scaling-together">scaling together</a>. The last step in the list, readiness, has <a href="#/lesson/k8s-probes">a lesson of its own</a>.</p>`,
        he: `<p>חשוב על worker ששולח מיילים. רוב הזמן הוא מחכה לרשת, ולכן ה-CPU שלו נמוך גם כשאלפי הודעות ממתינות. <strong>KEDA</strong> (Kubernetes Event-Driven Autoscaling) עושה scale לפי <em>מה שמחכה</em>: lag של Kafka consumer, אורך תור ב-SQS או ב-RabbitMQ, גודל list ב-Redis, שאילתת Prometheus או חלון זמן (cron).</p>
<pre>apiVersion: keda.sh/v1alpha1
kind: ScaledObject
metadata: { name: email-worker }
spec:
  scaleTargetRef: { name: email-worker }
  minReplicaCount: 0
  maxReplicaCount: 50
  triggers:
  - type: aws-sqs-queue
    metadata: { queueURL: https://sqs.eu-west-1.amazonaws.com/123/emails, queueLength: "20" }</pre>
<p>כאן אנחנו מבקשים worker אחד לכל 20 הודעות, עד 50 workers. כשהתור ריק הוא יורד ל-<strong>אפס</strong>, וזה מושלם לעבודה שמגיעה כמה פעמים ביום.</p>
<p>עכשיו נחזור לפרסומת ונסכם את העיכובים בין המשתמש העודף הראשון לבין ה-Pod הנוסף הראשון שמקבל תעבורה:</p>
<ul>
<li>איסוף המטריקות (scrape): 15-60 שניות.</li>
<li>ה-HPA מתעורר (sync): 15 שניות.</li>
<li>שיבוץ ה-Pods. אם אין מקום צריך node חדש: 45-120 שניות ויותר.</li>
<li>משיכת ה-image לוקחת 5-60 שניות.</li>
<li>עליית האפליקציה וחימום ה-JVM לוקחים 10-60 שניות. אחר כך צריך לעבור readiness.</li>
</ul>
<p>ביחד זה בפועל <strong>1-4 דקות</strong>, וזה בדיוק מה שראינו. Autoscaling מטפל טוב בעלייה הדרגתית, אבל לא בצוק.</p>
<blockquote>⚠️ טיפ לפרודקשן: ל-spike שאתה יודע עליו (פרסומת בטלוויזיה, Black Friday, כולם עושים login ב-9:00), עשה pre-scale מראש עם <code>minReplicas</code> גבוה יותר או עם KEDA cron trigger. ל-spikes שאתה לא יודע עליהם, השאר headroom: יעד של 60%, לא 90%. גם images קטנים עוזרים, וגם Pods של "balloon" בעדיפות נמוכה, ששומרים nodes פנויים ומפנים את מקומם מיד כש-Pods אמיתיים צריכים אותו.</blockquote>
<blockquote>💡 מה לזכור: HPA מוסיף Pods, VPA משנה את הגודל שלהם, Cluster Autoscaler ו-Karpenter מוסיפים nodes בשביל Pods ב-Pending, ו-KEDA סופר את התור. כולם מגיעים באיחור, אז השאר מקום לדקות הראשונות.</blockquote>
<p>כדי לראות איך ה-autoscalers מתנהגים כשהם עובדים זה לצד זה, המשך אל <a href="#/lesson/k8s-scaling-together">השיעור על scaling משולב</a>. לשלב האחרון ברשימה, readiness, יש <a href="#/lesson/k8s-probes">שיעור משלו</a>.</p>`
      }
    }
  ],
  diagram: `traffic up -> CPU 90% of request -> HPA: ceil(4*90/60)=6 -> 2 new Pods
   -> no room -> Pending (Insufficient cpu)
   -> Cluster Autoscaler / Karpenter -> new node (~60-120s)
   -> image pull -> app start -> readiness OK -> Service sends traffic
 queue depth 2,000 msgs / 20 per Pod -> KEDA -> 50 workers (cap)  ... queue empty -> 0`,
  handsOn: [
    { cmd: "kubectl autoscale deploy api --cpu-percent=60 --min=3 --max=30", what: { en: "Create a CPU-based HPA quickly.", he: "ליצור HPA מבוסס CPU מהר." } },
    { cmd: "kubectl get hpa api -w", what: { en: "Watch TARGETS (current/target) and REPLICAS change during a load test.", he: "לצפות ב-TARGETS (נוכחי/יעד) וב-REPLICAS משתנים בזמן load test." } },
    { cmd: "kubectl run load --rm -it --image=busybox:1.36 --restart=Never -- sh -c 'while true; do wget -q -O- http://api; done'", what: { en: "Generate crude load against the Service to trigger the HPA.", he: "לייצר עומס גס מול ה-Service כדי להפעיל את ה-HPA." } },
    { cmd: "kubectl describe hpa api", what: { en: "See the HPA's conditions and events — e.g. 'missing request for cpu' or 'ScalingLimited'.", he: "לראות את ה-conditions וה-events של ה-HPA – למשל 'missing request for cpu' או 'ScalingLimited'." } },
    { cmd: "kubectl get nodes -L karpenter.sh/capacity-type,node.kubernetes.io/instance-type -w", what: { en: "Watch new nodes (and their spot/on-demand type) appear when Pods go Pending.", he: "לצפות ב-nodes חדשים (וסוג spot/on-demand שלהם) מופיעים כש-Pods נכנסים ל-Pending." } }
  ],
  mnemonic: {
    en: "\"H adds hands, V grows arms, CA builds rooms, KEDA counts the queue.\" HPA = more Pods, VPA = bigger Pods, CA/Karpenter = more nodes, KEDA = scale on backlog.",
    he: "\"H מוסיף ידיים, V מגדיל זרועות, CA בונה חדרים, KEDA סופר את התור.\" HPA = יותר Pods, VPA = Pods גדולים יותר, CA/Karpenter = יותר nodes, KEDA = scale לפי backlog."
  },
  pitfalls: [
    { en: "HPA on CPU with no CPU request on the container: the HPA shows &lt;unknown&gt; and never scales.", he: "HPA על CPU בלי CPU request בקונטיינר: ה-HPA מראה &lt;unknown&gt; ואף פעם לא עושה scale." },
    { en: "Scaling on CPU for an I/O-bound or queue worker: CPU stays low while the backlog explodes. Scale on queue depth/lag (KEDA) or RPS.", he: "Scale לפי CPU ל-worker שהוא I/O-bound או צורך תור: ה-CPU נשאר נמוך בזמן שה-backlog מתפוצץ. לעשות scale לפי עומק תור/lag (KEDA) או RPS." },
    { en: "Expecting autoscaling to absorb an instant 10x spike. Node provisioning + startup take minutes; pre-scale or keep headroom.", he: "לצפות ש-autoscaling יספוג spike מיידי של פי 10. הקמת nodes + עלייה לוקחות דקות; לעשות pre-scale או להשאיר headroom." },
    { en: "Setting replicas: N in the Deployment manifest while an HPA owns it: every GitOps sync resets the count and fights the HPA. Omit replicas when using HPA.", he: "להגדיר replicas: N ב-manifest של Deployment כשיש HPA: כל sync של GitOps מאפס את המספר ונלחם ב-HPA. להשמיט את replicas כשמשתמשים ב-HPA." }
  ],
  interview: [
    {
      q: { en: "An HPA targets 50% CPU. There are 6 Pods averaging 80%. How many replicas will it want?", he: "HPA עם target של 50% CPU. יש 6 Pods עם ממוצע 80%. כמה replicas הוא ירצה?" },
      a: { en: "ceil(6 × 80/50) = ceil(9.6) = 10, capped by maxReplicas, and subject to scale-up behavior policies. Utilization is relative to the CPU request.", he: "ceil(6 × 80/50) = ceil(9.6) = 10, מוגבל ע\"י maxReplicas ובכפוף ל-behavior policies של scale-up. ה-utilization יחסי ל-CPU request." }
    },
    {
      q: { en: "Cluster Autoscaler vs Karpenter?", he: "Cluster Autoscaler מול Karpenter?" },
      a: { en: "Both add nodes for unschedulable Pods. CA scales predefined node groups up/down, so you must pre-design groups per instance type. Karpenter provisions instances directly from Pod requirements, picks from many instance types (incl. spot), launches faster, and actively consolidates to cut cost.", he: "שניהם מוסיפים nodes ל-Pods שלא ניתן לשבץ. CA מגדיל/מקטין node groups מוגדרים מראש, אז צריך לתכנן מראש groups לכל instance type. Karpenter מקים instances ישירות לפי דרישות ה-Pods, בוחר מהרבה instance types (כולל spot), מקים מהר יותר ועושה consolidation אקטיבי כדי לחסוך." }
    }
  ],
  quiz: [
    {
      q: { en: "HPA target is 60% CPU. 5 Pods average 120% of their CPU request. Desired replicas (max 20)?", he: "ה-target של HPA הוא 60% CPU. 5 Pods בממוצע של 120% מה-CPU request. כמה replicas רצויים (max 20)?" },
      options: [
        { en: "6", he: "6" },
        { en: "10", he: "10" },
        { en: "12", he: "12" },
        { en: "20", he: "20" }
      ],
      answer: 1,
      explain: { en: "ceil(5 × 120/60) = 10. Utilization can exceed 100% because it's relative to the request, not the limit.", he: "ceil(5 × 120/60) = 10. Utilization יכול לעבור 100% כי הוא יחסי ל-request, לא ל-limit." }
    },
    {
      q: { en: "What signal makes the Cluster Autoscaler add a node?", he: "איזה סיגנל גורם ל-Cluster Autoscaler להוסיף node?" },
      options: [
        { en: "Node CPU usage above 80%", he: "שימוש CPU של node מעל 80%" },
        { en: "Pods stuck Pending because no node has enough allocatable resources", he: "Pods שתקועים ב-Pending כי לאף node אין מספיק משאבים פנויים" },
        { en: "An HPA hitting maxReplicas", he: "HPA שהגיע ל-maxReplicas" },
        { en: "High latency on the ingress", he: "Latency גבוה ב-ingress" }
      ],
      answer: 1,
      explain: { en: "Node autoscalers react to unschedulable Pods (based on requests), not to utilization. A node at 99% CPU with no Pending Pods triggers nothing.", he: "Node autoscalers מגיבים ל-Pods שלא ניתן לשבץ (לפי requests), לא ל-utilization. Node על 99% CPU בלי Pods ב-Pending לא מפעיל כלום." }
    },
    {
      q: { en: "Your email workers consume from SQS. CPU is 10% but the queue holds 50,000 messages. Best scaling approach?", he: "ה-workers של המיילים צורכים מ-SQS. ה-CPU על 10% אבל בתור יש 50,000 הודעות. מה הגישה הכי טובה ל-scaling?" },
      options: [
        { en: "Lower the HPA CPU target to 5%", he: "להוריד את ה-CPU target של HPA ל-5%" },
        { en: "VPA in Auto mode", he: "VPA במצב Auto" },
        { en: "KEDA scaling on SQS queue length", he: "KEDA עם scale לפי אורך התור ב-SQS" },
        { en: "Add more nodes manually", he: "להוסיף nodes ידנית" }
      ],
      answer: 2,
      explain: { en: "The work is I/O-bound; CPU doesn't reflect backlog. KEDA scales on queue depth (and to zero when it's empty).", he: "העבודה היא I/O-bound; ה-CPU לא משקף את ה-backlog. KEDA עושה scale לפי עומק התור (ויורד לאפס כשהוא ריק)." }
    },
    {
      q: { en: "Traffic jumps 5x in 10 seconds. HPA and Karpenter are configured correctly. What happens?", he: "התעבורה קופצת פי 5 תוך 10 שניות. HPA ו-Karpenter מוגדרים נכון. מה קורה?" },
      options: [
        { en: "New capacity serves traffic within ~1 second", he: "קיבולת חדשה מקבלת תעבורה תוך כשנייה" },
        { en: "Nothing, autoscalers only work on schedules", he: "כלום, autoscalers עובדים רק לפי לוח זמנים" },
        { en: "The HPA immediately sets replicas to maxReplicas", he: "ה-HPA מיד קובע replicas ל-maxReplicas" },
        { en: "Existing Pods are overloaded for a few minutes until metrics, new nodes, image pulls and startup catch up", he: "ה-Pods הקיימים עמוסים כמה דקות עד שמטריקות, nodes חדשים, image pulls ועלייה מדביקים את הקצב" }
      ],
      answer: 3,
      explain: { en: "The lag stack is real: plan headroom, pre-scaling, and fast startup for sharp spikes.", he: "מחסנית האיחורים אמיתית: מתכננים headroom, pre-scaling ועלייה מהירה ל-spikes חדים." }
    }
  ],
  playground: "scaling",
  related: ["k8s-resources", "k8s-scheduling", "obs-metrics", "k8s-probes"]
});

// ---------------------------------------------------------------------------
// 9. Probes & graceful shutdown
// ---------------------------------------------------------------------------
INFRA.lessons.push({
  id: "k8s-probes",
  track: "kubernetes",
  order: 9,
  icon: "🩺",
  level: 2,
  minutes: 13,
  title: { en: "Probes & Graceful Shutdown", he: "Probes ו-Graceful Shutdown" },
  tldr: {
    en: "Readiness decides if a Pod gets traffic, liveness decides if it gets restarted, startup protects slow boots — and a clean SIGTERM path decides whether deploys drop requests.",
    he: "Readiness מחליט אם Pod מקבל תעבורה, liveness מחליט אם עושים לו restart, startup מגן על עלייה איטית – ומסלול SIGTERM נקי מחליט אם deploys מפילים בקשות."
  },
  intro: {
    en: `<p>The database had a hiccup of 40 seconds. It recovered by itself, and nobody would have noticed, except that the API was down for twenty minutes. All its Pods had restarted at the same moment, and then they kept restarting. The code that caused this was one careful line, added so that Kubernetes would "really know" whether the app was healthy.</p>
<p>Kubernetes asks your app a few simple questions, and it acts on the answers without asking you. In this lesson we'll separate those questions, see how a good intention in the wrong place becomes an outage, and then handle the other end of a Pod's life: shutting down without dropping requests. By the end you'll be able to write probes that help you, and deploys that nobody feels.</p>`,
    he: `<p>ל-database היה גמגום של 40 שניות. הוא התאושש לבד, ואף אחד לא היה שם לב, אלא שה-API היה למטה עשרים דקות. כל ה-Pods שלו עשו restart באותו רגע, ואז המשיכו לעשות restart שוב ושוב. הקוד שגרם לזה היה שורה זהירה אחת, שנוספה כדי ש-Kubernetes "באמת ידע" אם האפליקציה בריאה.</p>
<p>Kubernetes שואל את האפליקציה שלך כמה שאלות פשוטות, ופועל לפי התשובות בלי לשאול אותך. בשיעור הזה נפריד בין השאלות, נראה איך כוונה טובה במקום הלא נכון הופכת ל-outage, ואז נטפל בקצה השני של חיי ה-Pod: לרדת בלי להפיל בקשות. בסוף תדע לכתוב probes שעוזרים לך, ולעשות deploys שאף אחד לא מרגיש.</p>`
  },
  analogy: {
    en: "A waiter at the restaurant. Readiness: \"Can you take a table right now?\" — if not (on a break, tray full), the host just stops seating people in his section. Liveness: \"Are you conscious?\" — if not, call an ambulance and replace him. Startup: a new waiter gets a grace period to put on the apron before anyone checks. Asking liveness \"is the kitchen OK?\" is how you fire every waiter because the oven broke.",
    he: "מלצר במסעדה. Readiness: \"אתה יכול לקחת שולחן עכשיו?\" – אם לא (בהפסקה, מגש מלא), המארחת פשוט מפסיקה להושיב אנשים באזור שלו. Liveness: \"אתה בהכרה?\" – אם לא, מזמינים אמבולנס ומחליפים אותו. Startup: מלצר חדש מקבל זמן חסד ללבוש סינר לפני שבודקים אותו. לשאול ב-liveness \"המטבח בסדר?\" זו הדרך לפטר את כל המלצרים כי התנור התקלקל."
  },
  sections: [
    {
      h: { en: "Three questions Kubernetes asks", he: "שלוש שאלות ש-Kubernetes שואל" },
      body: {
        en: `<p>The questions are called probes, and there are three. What matters most is the last column, because each wrong answer leads to a different action:</p>
<table>
<tr><th>Probe</th><th>Question</th><th>On failure</th></tr>
<tr><td>readinessProbe</td><td>Should I get traffic right now?</td><td>Removed from Service endpoints. <strong>No restart.</strong></td></tr>
<tr><td>livenessProbe</td><td>Am I stuck beyond self-recovery?</td><td>kubelet <strong>kills and restarts</strong> the container</td></tr>
<tr><td>startupProbe</td><td>Have I finished booting?</td><td>Liveness/readiness are paused until it passes; if it never passes → restart</td></tr>
</table>
<p>Here is a container with all three. While reading, notice that readiness has a path of its own, and that liveness is the most patient of them:</p>
<pre>containers:
- name: api
  image: myorg/api:2.4.1
  startupProbe:
    httpGet: { path: /healthz, port: 8080 }
    periodSeconds: 5
    failureThreshold: 30          # up to 150s to boot
  readinessProbe:
    httpGet: { path: /ready, port: 8080 }
    periodSeconds: 5
    failureThreshold: 2
  livenessProbe:
    httpGet: { path: /healthz, port: 8080 }
    periodSeconds: 10
    timeoutSeconds: 2
    failureThreshold: 3           # 30s of failures before restart</pre>
<p>The startup probe gives the app up to 150 seconds to boot (30 tries, 5 seconds apart). Until it passes, the other two are paused, so a slow start isn't mistaken for a hang. After that, readiness reacts quickly: two failures and the Pod stops getting traffic. Liveness waits for 30 seconds of failures before it restarts anything.</p>
<p>A probe can check in several ways: <code>httpGet</code> (any 2xx or 3xx answer is fine), <code>tcpSocket</code>, <code>exec</code> (exit code 0 is fine) and <code>grpc</code>.</p>
<p>Readiness isn't only a boot check. It runs for as long as the Pod lives, so a Pod under heavy load can become un-Ready, rest for a moment, and come back. Liveness has no such middle way: its only tool is a restart. That's where our story went wrong.</p>`,
        he: `<p>השאלות נקראות probes, ויש שלוש כאלה. הכי חשובה כאן היא העמודה האחרונה, כי כל תשובה שלילית מובילה לפעולה אחרת:</p>
<table>
<tr><th>Probe</th><th>השאלה</th><th>בכישלון</th></tr>
<tr><td>readinessProbe</td><td>האם לשלוח לי תעבורה עכשיו?</td><td>יוצא מה-endpoints של ה-Service. <strong>בלי restart.</strong></td></tr>
<tr><td>livenessProbe</td><td>האם נתקעתי מעבר ליכולת להתאושש לבד?</td><td>ה-kubelet <strong>הורג ומרים מחדש</strong> את הקונטיינר</td></tr>
<tr><td>startupProbe</td><td>האם סיימתי לעלות?</td><td>liveness/readiness מושהים עד שהוא עובר; אם לא עובר אף פעם ← restart</td></tr>
</table>
<p>הנה קונטיינר עם שלושתן. בזמן הקריאה, שים לב של-readiness יש path משלו, וש-liveness הוא הסבלני מכולם:</p>
<pre>containers:
- name: api
  image: myorg/api:2.4.1
  startupProbe:
    httpGet: { path: /healthz, port: 8080 }
    periodSeconds: 5
    failureThreshold: 30          # up to 150s to boot
  readinessProbe:
    httpGet: { path: /ready, port: 8080 }
    periodSeconds: 5
    failureThreshold: 2
  livenessProbe:
    httpGet: { path: /healthz, port: 8080 }
    periodSeconds: 10
    timeoutSeconds: 2
    failureThreshold: 3           # 30s of failures before restart</pre>
<p>ה-startup probe נותן לאפליקציה עד 150 שניות לעלות (30 ניסיונות, בהפרש של 5 שניות). עד שהוא עובר, שני האחרים מושהים, ולכן עלייה איטית לא נראית כמו תקיעה. אחר כך readiness מגיב מהר: שני כישלונות וה-Pod מפסיק לקבל תעבורה. Liveness מחכה 30 שניות של כישלונות לפני שהוא עושה restart.</p>
<p>ל-probe יש כמה דרכים לבדוק: <code>httpGet</code> (כל תשובה של 2xx או 3xx תקינה), <code>tcpSocket</code>, <code>exec</code> (exit 0 תקין) ו-<code>grpc</code>.</p>
<p>Readiness הוא לא רק בדיקת עלייה. הוא רץ כל עוד ה-Pod חי, ולכן Pod תחת עומס כבד יכול להפוך ל-un-Ready, לנוח רגע ולחזור. ל-liveness אין דרך ביניים כזאת: הכלי היחיד שלו הוא restart. ושם הסיפור שלנו השתבש.</p>`
      }
    },
    {
      h: { en: "The careful line that took everything down", he: "השורה הזהירה שהפילה הכול" },
      body: {
        en: `<p>The thinking was reasonable: "my app is healthy only if Postgres is reachable". So <code>/healthz</code>, the path that liveness calls, sent a ping to the database. Let's replay those minutes.</p>
<p>The database stops answering for 40 seconds. Every replica asks the same question and gets the same answer, so liveness fails everywhere at once, and the kubelet restarts <strong>all</strong> of them. They all come back together and reconnect at the same moment, which is known as a thundering herd. The database, which was only just recovering, is hit harder than before, and the checks fail again. A small hiccup has become a full outage. It's a <strong>cascading failure</strong>, and we built it ourselves.</p>
<p>The lesson for <strong>liveness</strong> is to check only the process itself: does the event loop respond, is there a deadlock? The check should be cheap and local, without dependencies. Many services do well with <em>no</em> liveness probe, because a process that crashes is restarted anyway.</p>
<p><strong>Readiness</strong> may consider a critical dependency, but <em>carefully</em>. If all replicas share that dependency, they all become un-Ready together, and the Service is left with zero endpoints. It's often better to stay Ready and quickly return a 503 or a partial answer.</p>
<p>Be generous with timeouts too. A garbage-collection pause of 1.5s together with <code>timeoutSeconds: 1</code> gives you random restarts under load.</p>
<blockquote>💡 Real world: restarts don't fix overload. If a Pod fails liveness because it's too busy to answer, restarting it removes capacity at the worst possible moment, and the rest get even busier.</blockquote>
<p>So far we've talked about Pods that die by mistake. Most Pods die on purpose, on every deploy.</p>`,
        he: `<p>המחשבה הייתה הגיונית: "האפליקציה שלי בריאה רק אם Postgres נגיש". לכן <code>/healthz</code>, ה-path ש-liveness קורא לו, שלח ping ל-DB. בוא נריץ שוב את הדקות האלה.</p>
<p>ה-DB מפסיק לענות ל-40 שניות. כל replica שואל את אותה שאלה ומקבל אותה תשובה, ולכן ה-liveness נכשל בכולם בבת אחת, וה-kubelet עושה restart ל<strong>כולם</strong>. הם עולים ביחד ומתחברים מחדש באותו רגע, מה שנקרא thundering herd. ה-DB, שבדיוק התחיל להתאושש, חוטף יותר מקודם, והבדיקות נכשלות שוב. גמגום קטן הפך ל-outage מלא. זה <strong>cascading failure</strong>, ובנינו אותו בעצמנו.</p>
<p>המסקנה לגבי <strong>liveness</strong> היא לבדוק רק את התהליך עצמו: ה-event loop מגיב? יש deadlock? הבדיקה צריכה להיות זולה ומקומית, בלי תלויות. הרבה services מסתדרים מצוין <em>בלי</em> liveness probe, כי תהליך שקורס ממילא עולה מחדש.</p>
<p><strong>Readiness</strong> יכול להתחשב בתלות קריטית, אבל <em>בזהירות</em>. אם כל ה-replicas חולקים את התלות הזאת, כולם נהיים un-Ready ביחד, ול-Service נשארים אפס endpoints. הרבה פעמים עדיף להישאר Ready ולהחזיר מהר 503 או תשובה חלקית.</p>
<p>היה נדיב גם ב-timeouts. GC pause של 1.5 שניות ביחד עם <code>timeoutSeconds: 1</code> נותנים restarts אקראיים תחת עומס.</p>
<blockquote>💡 מהשטח: restarts לא מתקנים עומס. אם Pod נכשל ב-liveness כי הוא עסוק מכדי לענות, ה-restart מוריד קיבולת ברגע הכי גרוע, והאחרים נהיים עמוסים עוד יותר.</blockquote>
<p>עד עכשיו דיברנו על Pods שמתים בטעות. רוב ה-Pods מתים בכוונה, בכל deploy.</p>`
      }
    },
    {
      h: { en: "Shutting down without dropping requests", he: "לרדת בלי להפיל בקשות" },
      body: {
        en: `<p>Perhaps you've seen this one: on every deploy, users get 502 errors for a few seconds, and then it stops. To understand why, look at what happens when a Pod is deleted by a deploy, a scale-down or a drain. Two things start <strong>in parallel</strong>:</p>
<ol>
<li>The Pod is marked Terminating, and the EndpointSlice controller removes it from the list. Now kube-proxy on every node, the ingress controller and the cloud load balancer all have to hear about it. This takes <em>a few seconds</em>.</li>
<li>The kubelet runs the <code>preStop</code> hook and then sends <code>SIGTERM</code> to PID 1, the main process. If the process is still there after <code>terminationGracePeriodSeconds</code>, it gets <code>SIGKILL</code>. The default is <strong>30s</strong>, counted from the beginning, so preStop is included.</li>
</ol>
<p>It's a race. If your app exits the moment it gets SIGTERM, some proxies don't know yet and keep sending it requests. Those are your 502s. The fix is almost funny: before stopping, wait a little.</p>
<pre>spec:
  terminationGracePeriodSeconds: 45
  containers:
  - name: api
    lifecycle:
      preStop:
        sleep: { seconds: 10 }     # or exec: ["sleep","10"] on older versions
# app: on SIGTERM -> stop accepting new conns, finish in-flight, close DB pool, exit 0</pre>
<p>For the first 10 seconds the Pod works as usual, while the news reaches everybody. Only then does SIGTERM arrive, and the app does what the last comment says: it stops accepting new connections, finishes the requests in flight, closes the database pool and exits. Out of the 45 seconds, about 35 are left for that.</p>
<blockquote>⚠️ Production tip: check that your app <em>receives</em> SIGTERM at all. With <code>CMD npm start</code>, or an entrypoint in shell form, PID 1 may be a shell that doesn't pass signals on. Then you wait the full 30s and get SIGKILL every time. Use the exec form (<code>["node","server.js"]</code>), or tini or dumb-init.</blockquote>
<p>Back to the 40-second hiccup. With a liveness probe that looks only at its own process, those Pods would have returned errors for 40 seconds, and then gone on working.</p>
<blockquote>💡 What to remember: readiness controls traffic, liveness controls restarts, and startup buys time. Liveness looks in the mirror and never out of the window. On the way out, wait, finish, and then exit.</blockquote>
<p>These probes are also what makes a rolling update safe, so <a href="#/lesson/k8s-deployments">Deployments</a> are worth another look now. If a Pod is restarting and you don't know why, go to <a href="#/lesson/k8s-debugging">the debugging playbook</a>.</p>`,
        he: `<p>אולי ראית את זה: בכל deploy המשתמשים מקבלים שגיאות 502 במשך כמה שניות, ואז זה נפסק. כדי להבין למה, הסתכל על מה שקורה כש-Pod נמחק בגלל deploy, scale-down או drain. שני דברים מתחילים <strong>במקביל</strong>:</p>
<ol>
<li>ה-Pod מסומן Terminating, וה-EndpointSlice controller מוציא אותו מהרשימה. עכשיו ה-kube-proxy בכל node, ה-ingress controller וה-load balancer בענן צריכים כולם לשמוע על זה. זה לוקח <em>כמה שניות</em>.</li>
<li>ה-kubelet מריץ את ה-hook של <code>preStop</code>, ואז שולח <code>SIGTERM</code> ל-PID 1, התהליך הראשי. אם התהליך עדיין שם אחרי <code>terminationGracePeriodSeconds</code>, הוא מקבל <code>SIGKILL</code>. ברירת המחדל היא <strong>30 שניות</strong>, שנספרות מההתחלה, כלומר כולל ה-preStop.</li>
</ol>
<p>זה race. אם האפליקציה יוצאת ברגע שהיא מקבלת SIGTERM, חלק מה-proxies עוד לא יודעים וממשיכים לשלוח לה בקשות. אלה ה-502 שלך. הפתרון כמעט מצחיק: לפני שעוצרים, מחכים קצת.</p>
<pre>spec:
  terminationGracePeriodSeconds: 45
  containers:
  - name: api
    lifecycle:
      preStop:
        sleep: { seconds: 10 }     # or exec: ["sleep","10"] on older versions
# app: on SIGTERM -> stop accepting new conns, finish in-flight, close DB pool, exit 0</pre>
<p>ב-10 השניות הראשונות ה-Pod עובד כרגיל, בזמן שהבשורה מגיעה לכולם. רק אז מגיע ה-SIGTERM, והאפליקציה עושה את מה שכתוב בהערה האחרונה: מפסיקה לקבל connections חדשים, מסיימת את הבקשות שבאוויר, סוגרת את ה-pool של ה-DB ויוצאת. מתוך 45 השניות נשארות לזה בערך 35.</p>
<blockquote>⚠️ טיפ לפרודקשן: בדוק שהאפליקציה בכלל <em>מקבלת</em> SIGTERM. עם <code>CMD npm start</code>, או עם entrypoint ב-shell form, ייתכן ש-PID 1 הוא shell שלא מעביר signals הלאה. אז אתה מחכה את כל 30 השניות וחוטף SIGKILL בכל פעם. השתמש ב-exec form (<code>["node","server.js"]</code>), או ב-tini או dumb-init.</blockquote>
<p>נחזור לגמגום של 40 השניות. עם liveness probe שמסתכל רק על התהליך של עצמו, אותם Pods היו מחזירים שגיאות במשך 40 שניות, ואז ממשיכים לעבוד.</p>
<blockquote>💡 מה לזכור: readiness שולט בתעבורה, liveness שולט ב-restarts, ו-startup קונה זמן. Liveness מסתכל במראה, ואף פעם לא מהחלון. ובדרך החוצה: מחכים, מסיימים, ורק אז יוצאים.</blockquote>
<p>ה-probes האלה הם גם מה שהופך rolling update לבטוח, ולכן כדאי להסתכל עכשיו שוב על <a href="#/lesson/k8s-deployments">Deployments</a>. ואם Pod עושה restarts ואתה לא יודע למה, המשך אל <a href="#/lesson/k8s-debugging">ה-playbook לדיבאג</a>.</p>`
      }
    }
  ],
  diagram: `kubectl delete pod / rollout step
 |-- (A) endpoints removal -> kube-proxy / ingress / LB update ...... takes ~1-5s
 '-- (B) preStop sleep 10s -> SIGTERM -> drain in-flight -> exit 0
                                         |<---- terminationGracePeriodSeconds (45s) ---->| SIGKILL
 probes:  startup (boot gate) -> readiness (traffic on/off) + liveness (restart if wedged)`,
  handsOn: [
    { cmd: "kubectl describe pod POD | grep -E 'Liveness|Readiness|Startup'", what: { en: "See the configured probes with their timings.", he: "לראות את ה-probes המוגדרים והתזמונים שלהם." } },
    { cmd: "kubectl get events --field-selector reason=Unhealthy -A", what: { en: "Find probe failures across the cluster ('Liveness probe failed: ...').", he: "למצוא כישלונות probes בכל ה-cluster ('Liveness probe failed: ...')." } },
    { cmd: "kubectl get pods -o custom-columns=NAME:.metadata.name,READY:.status.containerStatuses[0].ready,RESTARTS:.status.containerStatuses[0].restartCount", what: { en: "Spot Pods that are running but not Ready, or restart-happy.", he: "לזהות Pods שרצים אבל לא Ready, או שעושים restarts בלי סוף." } },
    { cmd: "kubectl exec POD -- wget -qO- localhost:8080/ready", what: { en: "Call the readiness endpoint yourself from inside the Pod.", he: "לקרוא ל-endpoint של readiness בעצמך מתוך ה-Pod." } },
    { cmd: "kubectl exec POD -- cat /proc/1/cmdline | tr '\\0' ' '", what: { en: "Check what PID 1 really is — your app, or a shell that swallows SIGTERM?", he: "לבדוק מה באמת PID 1 – האפליקציה שלך, או shell שבולע SIGTERM?" } }
  ],
  mnemonic: {
    en: "\"Ready = traffic, Live = life, Startup = patience.\" And: \"Liveness looks in the mirror, never out the window\" — it checks only itself, never dependencies.",
    he: "\"Ready = תעבורה, Live = חיים, Startup = סבלנות.\" ו: \"Liveness מסתכל במראה, לא מהחלון\" – בודק רק את עצמו, אף פעם לא תלויות."
  },
  pitfalls: [
    { en: "Liveness probe checks the DB/downstream services → one dependency blip restarts every replica at once (cascading failure).", he: "Liveness probe שבודק DB/services אחרים ← גמגום אחד בתלות עושה restart לכל ה-replicas ביחד (cascading failure)." },
    { en: "Using the same endpoint and thresholds for liveness and readiness: you lose the 'stop traffic but don't kill' middle state.", he: "אותו endpoint ואותם thresholds ל-liveness ול-readiness: מאבדים את מצב הביניים של 'לעצור תעבורה בלי להרוג'." },
    { en: "A huge initialDelaySeconds on liveness instead of a startupProbe: slow boots still get killed sometimes, and real hangs go undetected longer.", he: "initialDelaySeconds ענק על liveness במקום startupProbe: עליות איטיות עדיין נהרגות לפעמים, ותקיעות אמיתיות לא מזוהות יותר זמן." },
    { en: "No preStop delay and an app that exits instantly on SIGTERM → a burst of 502s on every rollout.", he: "בלי preStop delay ואפליקציה שיוצאת מיד ב-SIGTERM ← גל של 502 בכל rollout." }
  ],
  interview: [
    {
      q: { en: "What's the difference between liveness and readiness probes, and what goes wrong if you mix them up?", he: "מה ההבדל בין liveness ל-readiness, ומה משתבש אם מבלבלים ביניהם?" },
      a: { en: "Readiness gates traffic (failing removes the Pod from endpoints); liveness triggers restarts. Putting dependency checks in liveness causes mass restarts during a dependency outage. Having no readiness means traffic hits Pods that are still booting or overloaded, and rollouts can't detect broken versions.", he: "Readiness שולט בתעבורה (כישלון מוציא את ה-Pod מה-endpoints); liveness מפעיל restarts. בדיקות תלויות ב-liveness גורמות ל-restarts המוניים בזמן נפילה של תלות. בלי readiness, תעבורה מגיעה ל-Pods שעוד עולים או עמוסים, ו-rollouts לא מזהים גרסאות שבורות." }
    },
    {
      q: { en: "Users see 502s for a few seconds on every deploy. What's your diagnosis?", he: "משתמשים רואים 502 לכמה שניות בכל deploy. מה האבחנה?" },
      a: { en: "Termination race: Pods exit on SIGTERM before load balancers/kube-proxy stop routing to them, or the app doesn't handle SIGTERM gracefully (or never receives it because PID 1 is a shell). Fix with a preStop sleep (5-15s), graceful drain in the app, an adequate terminationGracePeriodSeconds, readiness probes, and maxUnavailable: 0.", he: "Race בסיום: Pods יוצאים ב-SIGTERM לפני שה-load balancers/kube-proxy מפסיקים לנתב אליהם, או שהאפליקציה לא מטפלת ב-SIGTERM בצורה מסודרת (או לא מקבלת אותו כי PID 1 הוא shell). מתקנים עם preStop sleep (5-15 שניות), drain מסודר באפליקציה, terminationGracePeriodSeconds מספיק, readiness probes ו-maxUnavailable: 0." }
    }
  ],
  quiz: [
    {
      q: { en: "A Pod's readiness probe starts failing. What does Kubernetes do?", he: "ה-readiness probe של Pod מתחיל להיכשל. מה Kubernetes עושה?" },
      options: [
        { en: "Restarts the container", he: "עושה restart לקונטיינר" },
        { en: "Deletes the Pod and creates a new one", he: "מוחק את ה-Pod ויוצר חדש" },
        { en: "Removes the Pod from Service endpoints but keeps it running", he: "מוציא את ה-Pod מה-endpoints של ה-Service אבל משאיר אותו רץ" },
        { en: "Marks the node NotReady", he: "מסמן את ה-node כ-NotReady" }
      ],
      answer: 2,
      explain: { en: "Readiness only controls traffic. Restarts are liveness's job.", he: "Readiness שולט רק בתעבורה. Restarts זה התפקיד של liveness." }
    },
    {
      q: { en: "The DB is down for 60s. All 20 API Pods restart simultaneously, then hammer the DB on reconnect. What caused the restarts?", he: "ה-DB למטה ל-60 שניות. כל 20 ה-Pods של ה-API עושים restart באותו זמן, ואז מפציצים את ה-DB בחיבור מחדש. מה גרם ל-restarts?" },
      options: [
        { en: "The liveness probe checks DB connectivity", he: "ה-liveness probe בודק חיבור ל-DB" },
        { en: "The readiness probe checks DB connectivity", he: "ה-readiness probe בודק חיבור ל-DB" },
        { en: "The HPA scaled down", he: "ה-HPA עשה scale down" },
        { en: "The startupProbe timed out", he: "ה-startupProbe עשה timeout" }
      ],
      answer: 0,
      explain: { en: "Only liveness (or a crash) restarts containers. A readiness check on the DB would remove endpoints, not restart; startupProbe only applies during boot.", he: "רק liveness (או קריסה) עושה restart לקונטיינרים. בדיקת DB ב-readiness הייתה מוציאה endpoints, לא עושה restart; startupProbe רלוונטי רק בזמן עלייה." }
    },
    {
      q: { en: "terminationGracePeriodSeconds is 30 and preStop sleeps 10s. How long does the app have after SIGTERM before SIGKILL?", he: "terminationGracePeriodSeconds הוא 30 ו-preStop ישן 10 שניות. כמה זמן יש לאפליקציה אחרי SIGTERM לפני SIGKILL?" },
      options: [
        { en: "30 seconds", he: "30 שניות" },
        { en: "About 20 seconds", he: "בערך 20 שניות" },
        { en: "40 seconds", he: "40 שניות" },
        { en: "Unlimited, until it exits", he: "בלי הגבלה, עד שהיא יוצאת" }
      ],
      answer: 1,
      explain: { en: "The grace period clock starts before preStop and includes it. 30 - 10 = ~20s left after SIGTERM.", he: "השעון של ה-grace period מתחיל לפני preStop וכולל אותו. 30 - 10 = כ-20 שניות אחרי SIGTERM." }
    },
    {
      q: { en: "A JVM app needs 2 minutes to boot and liveness keeps killing it during startup. Best fix?", he: "אפליקציית JVM צריכה 2 דקות לעלות ו-liveness הורג אותה בזמן העלייה. מה התיקון הכי טוב?" },
      options: [
        { en: "Remove the readiness probe", he: "להסיר את ה-readiness probe" },
        { en: "Set liveness failureThreshold to 1000", he: "לקבוע failureThreshold של liveness ל-1000" },
        { en: "Switch liveness to a tcpSocket probe", he: "להחליף את ה-liveness ל-tcpSocket probe" },
        { en: "Add a startupProbe allowing ~150s (e.g. period 5, failureThreshold 30)", he: "להוסיף startupProbe שמאפשר כ-150 שניות (למשל period 5, failureThreshold 30)" }
      ],
      answer: 3,
      explain: { en: "startupProbe holds off liveness/readiness until boot completes, while liveness can stay strict afterwards. A giant threshold would make real hangs take forever to detect.", he: "startupProbe מעכב את liveness/readiness עד שהעלייה מסתיימת, ו-liveness יכול להישאר הדוק אחר כך. threshold ענק היה גורם לתקיעות אמיתיות להתגלות אחרי נצח." }
    }
  ],
  related: ["k8s-deployments", "k8s-services", "k8s-debugging", "rel-deployments"]
});

// ---------------------------------------------------------------------------
// 10. Storage
// ---------------------------------------------------------------------------
INFRA.lessons.push({
  id: "k8s-storage",
  track: "kubernetes",
  order: 10,
  icon: "💾",
  level: 3,
  minutes: 15,
  title: { en: "Storage: Volumes, PV/PVC & StatefulSets", he: "Storage: Volumes, PV/PVC ו-StatefulSets" },
  tldr: {
    en: "Pods ask for storage with a PVC, a StorageClass provisions a PV (a real cloud disk), and StatefulSets give each replica a stable name and its own disk — which is the bare minimum for running databases.",
    he: "Pods מבקשים אחסון עם PVC, StorageClass מקים PV (דיסק אמיתי בענן), ו-StatefulSets נותנים לכל replica שם יציב ודיסק משלו – וזה המינימום ההכרחי כדי להריץ מסדי נתונים."
  },
  intro: {
    en: `<p>You wanted a database for a demo, so you ran Postgres in a Deployment, the way you run everything else. It worked for two weeks. Then a node was upgraded, the Pod moved to another node, and Postgres came up clean and empty, as if it had just been installed. The data was gone, and Kubernetes didn't report any error.</p>
<p>From its point of view, there was no error. A Pod is disposable, and so is everything written inside it. In this lesson we'll learn to keep data outside the Pod, to order a real disk with a few lines of YAML, and to give each replica a disk that follows it. At the end we'll ask the uncomfortable question: should that database run on Kubernetes at all?</p>`,
    he: `<p>היית צריך DB בשביל דמו, אז הרצת Postgres ב-Deployment, כמו שאתה מריץ כל דבר אחר. זה עבד שבועיים. ואז שדרגו node, ה-Pod עבר ל-node אחר, ו-Postgres עלה נקי וריק, כאילו הותקן הרגע. המידע נעלם, ו-Kubernetes לא דיווח על שום שגיאה.</p>
<p>מבחינתו לא הייתה שגיאה. Pod הוא חד-פעמי, וכך גם כל מה שנכתב בתוכו. בשיעור הזה נלמד לשמור מידע מחוץ ל-Pod, להזמין דיסק אמיתי בכמה שורות YAML, ולתת לכל replica דיסק שהולך איתו. בסוף נשאל את השאלה הלא נוחה: האם ה-DB הזה צריך בכלל לרוץ על Kubernetes?</p>`
  },
  analogy: {
    en: "A storage-unit company at the port. A PVC is your rental request form: \"I need 100 GB, climate-controlled, one key holder.\" The StorageClass is the catalog tier (\"premium SSD, Zone A\"). The PV is the actual unit with a number on the door. A StatefulSet is a crew of named dock workers — Dana-0, Dana-1, Dana-2 — each with their own locker that follows them, even if they switch shifts.",
    he: "חברת מחסנים בנמל. PVC זה טופס ההשכרה שלך: \"צריך 100 GB, ממוזג, מחזיק מפתח אחד.\" ה-StorageClass הוא רמת הקטלוג (\"SSD פרימיום, Zone A\"). ה-PV הוא המחסן עצמו עם מספר על הדלת. StatefulSet הוא צוות עובדי רציף עם שמות – דנה-0, דנה-1, דנה-2 – ולכל אחד לוקר משלו שהולך איתו, גם אם הוא מחליף משמרת."
  },
  sections: [
    {
      h: { en: "Storage that outlives a container", he: "אחסון שחי יותר מקונטיינר" },
      body: {
        en: `<p>What a container writes to its own filesystem dies with it. To keep something longer, you attach a <strong>volume</strong> from outside. There are several kinds, and the first question to ask about each is how long it lives:</p>
<table>
<tr><th>Volume</th><th>Lives as long as</th><th>Use for</th></tr>
<tr><td>emptyDir</td><td>The Pod (survives container restarts)</td><td>Scratch space, sharing files between sidecars. <code>medium: Memory</code> = tmpfs</td></tr>
<tr><td>configMap / secret / projected</td><td>The source object</td><td>Config files, certs, SA tokens</td></tr>
<tr><td>hostPath</td><td>The node</td><td>Node agents only (log collectors). A security risk for apps</td></tr>
<tr><td>persistentVolumeClaim</td><td>Independent of the Pod</td><td>Real data: databases, uploads, queues</td></tr>
</table>
<p>Our Postgres needed the last row. Notice how easy it is to be fooled by the first one: <code>emptyDir</code> survives a container restart, so in a quick test it looks permanent. It disappears together with the Pod.</p>
<p>How does a cloud disk get into a container? Through a driver that speaks <strong>CSI</strong> (Container Storage Interface). There are drivers for EBS, GCE PD, Azure Disk, Ceph, Longhorn and others. The driver attaches the disk to the node, formats and mounts it, and then makes it visible inside the Pod with a bind-mount.</p>
<blockquote>⚠️ Production tip: <code>emptyDir</code> uses the node's own disk (its ephemeral storage). A log file that grows without control there can fill the node and get Pods evicted with <code>DiskPressure</code>. Set <code>sizeLimit</code> on the volume, and <code>resources.limits.ephemeral-storage</code> on the container.</blockquote>
<p>So we want a persistentVolumeClaim. What are we claiming, and from whom?</p>`,
        he: `<p>מה שקונטיינר כותב ל-filesystem של עצמו מת יחד איתו. כדי לשמור משהו ליותר זמן, מחברים <strong>volume</strong> מבחוץ. יש כמה סוגים, והשאלה הראשונה לגבי כל אחד היא כמה זמן הוא חי:</p>
<table>
<tr><th>Volume</th><th>חי כל עוד...</th><th>שימוש</th></tr>
<tr><td>emptyDir</td><td>ה-Pod (שורד restarts של קונטיינר)</td><td>מקום זמני, שיתוף קבצים בין sidecars. <code>medium: Memory</code> = tmpfs</td></tr>
<tr><td>configMap / secret / projected</td><td>אובייקט המקור</td><td>קבצי קונפיג, תעודות, SA tokens</td></tr>
<tr><td>hostPath</td><td>ה-node</td><td>רק ל-agents של node (log collectors). סיכון אבטחה לאפליקציות</td></tr>
<tr><td>persistentVolumeClaim</td><td>בלתי תלוי ב-Pod</td><td>מידע אמיתי: מסדי נתונים, העלאות, תורים</td></tr>
</table>
<p>ה-Postgres שלנו היה צריך את השורה האחרונה. שים לב כמה קל לטעות בגלל הראשונה: <code>emptyDir</code> שורד restart של קונטיינר, ולכן בבדיקה מהירה הוא נראה קבוע. הוא נעלם ביחד עם ה-Pod.</p>
<p>איך דיסק בענן מגיע לתוך קונטיינר? דרך driver שמדבר <strong>CSI</strong> (Container Storage Interface). יש drivers ל-EBS, GCE PD, Azure Disk, Ceph, Longhorn ועוד. ה-driver מחבר את הדיסק ל-node, מפרמט אותו, עושה לו mount, ואז חושף אותו בתוך ה-Pod בעזרת bind-mount.</p>
<blockquote>⚠️ טיפ לפרודקשן: <code>emptyDir</code> משתמש בדיסק של ה-node עצמו (ephemeral storage). קובץ לוג שגדל שם בלי שליטה יכול למלא את ה-node ולגרום ל-eviction של Pods עם <code>DiskPressure</code>. הגדר <code>sizeLimit</code> על ה-volume, ו-<code>resources.limits.ephemeral-storage</code> על הקונטיינר.</blockquote>
<p>אז אנחנו רוצים persistentVolumeClaim. מה בדיוק אנחנו מבקשים, וממי?</p>`
      }
    },
    {
      h: { en: "Ordering a disk", he: "להזמין דיסק" },
      body: {
        en: `<p>Ordering a disk involves two sides. The platform team describes what kinds of disk are available, in a <strong>StorageClass</strong>. You ask for one, in a <strong>PersistentVolumeClaim</strong> (PVC). Here they are together:</p>
<pre>apiVersion: storage.k8s.io/v1
kind: StorageClass
metadata: { name: gp3 }
provisioner: ebs.csi.aws.com
parameters: { type: gp3, iops: "3000" }
reclaimPolicy: Retain                    # keep the disk if the PVC is deleted
volumeBindingMode: WaitForFirstConsumer  # create the disk in the Pod's zone
allowVolumeExpansion: true
---
apiVersion: v1
kind: PersistentVolumeClaim
metadata: { name: uploads }
spec:
  storageClassName: gp3
  accessModes: [ReadWriteOnce]
  resources: { requests: { storage: 100Gi } }</pre>
<p>The claim says "100Gi of gp3, please". You never create the disk yourself, because Kubernetes does <strong>dynamic provisioning</strong>. The provisioner of the StorageClass creates a disk in the cloud, a <strong>PersistentVolume</strong> (PV) object represents that disk in the cluster, and the PV is <em>bound</em> to your PVC, one to one. From then on, the Pod mounts the PVC and doesn't need to know which cloud it's on.</p>
<p>The <code>accessModes</code> line decides who can use the disk at the same time:</p>
<table>
<tr><th>Access mode</th><th>Meaning</th><th>Typical backend</th></tr>
<tr><td>ReadWriteOnce (RWO)</td><td>Read-write by Pods on <strong>one node</strong></td><td>EBS, PD, Azure Disk</td></tr>
<tr><td>ReadWriteOncePod</td><td>Exactly one Pod</td><td>CSI block disks</td></tr>
<tr><td>ReadOnlyMany (ROX)</td><td>Many nodes, read-only</td><td>Shared datasets</td></tr>
<tr><td>ReadWriteMany (RWX)</td><td>Many nodes, read-write</td><td>NFS, EFS, Azure Files, CephFS</td></tr>
</table>
<p>Read the first row twice, because it's often misunderstood. ReadWriteOnce means one <strong>node</strong>, not one Pod. Three replicas on three nodes can't share such a disk. If they really need the same files, you need a network filesystem.</p>
<p>Ordinary cloud disks are also <strong>zonal</strong>. An EBS volume in eu-west-1a can be attached only to nodes in 1a. If the disk is created too early, it may end up in a zone where the Pod has no room. That's what <code>WaitForFirstConsumer</code> prevents: the disk is created only after a node was chosen for the Pod.</p>
<p>And <code>reclaimPolicy: Retain</code> keeps the disk even if somebody deletes the PVC. One Postgres is now safe. What about three of them?</p>`,
        he: `<p>בהזמנת דיסק יש שני צדדים. צוות הפלטפורמה מתאר אילו סוגי דיסקים קיימים, ב-<strong>StorageClass</strong>. אתה מבקש אחד, ב-<strong>PersistentVolumeClaim</strong> (PVC). הנה שניהם ביחד:</p>
<pre>apiVersion: storage.k8s.io/v1
kind: StorageClass
metadata: { name: gp3 }
provisioner: ebs.csi.aws.com
parameters: { type: gp3, iops: "3000" }
reclaimPolicy: Retain                    # keep the disk if the PVC is deleted
volumeBindingMode: WaitForFirstConsumer  # create the disk in the Pod's zone
allowVolumeExpansion: true
---
apiVersion: v1
kind: PersistentVolumeClaim
metadata: { name: uploads }
spec:
  storageClassName: gp3
  accessModes: [ReadWriteOnce]
  resources: { requests: { storage: 100Gi } }</pre>
<p>הבקשה אומרת "100Gi של gp3, בבקשה". אתה אף פעם לא יוצר את הדיסק בעצמך, כי Kubernetes עושה <strong>dynamic provisioning</strong>. ה-provisioner של ה-StorageClass יוצר דיסק בענן, אובייקט <strong>PersistentVolume</strong> (PV) מייצג את הדיסק הזה ב-cluster, וה-PV עושה <em>bind</em> ל-PVC שלך, ביחס של 1:1. מכאן והלאה ה-Pod עושה mount ל-PVC, ולא צריך לדעת על איזה ענן הוא נמצא.</p>
<p>השורה <code>accessModes</code> קובעת מי יכול להשתמש בדיסק באותו זמן:</p>
<table>
<tr><th>Access mode</th><th>משמעות</th><th>Backend טיפוסי</th></tr>
<tr><td>ReadWriteOnce (RWO)</td><td>קריאה-כתיבה ע"י Pods על <strong>node אחד</strong></td><td>EBS, PD, Azure Disk</td></tr>
<tr><td>ReadWriteOncePod</td><td>Pod אחד בדיוק</td><td>דיסקי block של CSI</td></tr>
<tr><td>ReadOnlyMany (ROX)</td><td>הרבה nodes, קריאה בלבד</td><td>datasets משותפים</td></tr>
<tr><td>ReadWriteMany (RWX)</td><td>הרבה nodes, קריאה-כתיבה</td><td>NFS, EFS, Azure Files, CephFS</td></tr>
</table>
<p>קרא את השורה הראשונה פעמיים, כי הרבה פעמים לא מבינים אותה נכון. הכוונה ב-ReadWriteOnce היא ל-<strong>node</strong> אחד, לא ל-Pod אחד. שלושה replicas על שלושה nodes לא יכולים לחלוק דיסק כזה. אם הם באמת צריכים את אותם קבצים, צריך network filesystem.</p>
<p>דיסקי block רגילים בענן הם גם <strong>zonal</strong>. EBS volume ב-eu-west-1a יכול להתחבר רק ל-nodes ב-1a. אם הדיסק נוצר מוקדם מדי, הוא עלול להיות ב-zone שבו אין מקום ל-Pod. את זה <code>WaitForFirstConsumer</code> מונע: הדיסק נוצר רק אחרי שנבחר node ל-Pod.</p>
<p>ו-<code>reclaimPolicy: Retain</code> שומר את הדיסק גם אם מישהו מוחק את ה-PVC. עכשיו Postgres אחד בטוח. ומה עם שלושה?</p>`
      }
    },
    {
      h: { en: "Three replicas that aren't the same", he: "שלושה replicas שלא זהים" },
      body: {
        en: `<p>In a Deployment, all replicas are interchangeable, and all of them would point to the same PVC. Database replicas are different from each other: each has its own data, and the others need to find it by name. For this there's a different controller, the <strong>StatefulSet</strong>. Look at the end of the YAML, where a <em>template</em> for claims replaces a single claim:</p>
<pre>apiVersion: apps/v1
kind: StatefulSet
metadata: { name: postgres }
spec:
  serviceName: postgres          # a headless Service (clusterIP: None)
  replicas: 3
  selector: { matchLabels: { app: postgres } }
  template:
    metadata: { labels: { app: postgres } }
    spec:
      containers:
      - name: pg
        image: postgres:16
        volumeMounts: [{ name: data, mountPath: /var/lib/postgresql/data }]
  volumeClaimTemplates:
  - metadata: { name: data }
    spec:
      accessModes: [ReadWriteOnce]
      storageClassName: gp3
      resources: { requests: { storage: 200Gi } }</pre>
<p>Kubernetes creates a PVC for each replica from that template. Compared to a Deployment, you get four things:</p>
<ul>
<li><strong>Stable names</strong>: <code>postgres-0</code>, <code>postgres-1</code> and <code>postgres-2</code> instead of random hashes.</li>
<li><strong>Stable DNS</strong>: <code>postgres-0.postgres.db.svc.cluster.local</code>, through the headless Service named in <code>serviceName</code>.</li>
<li><strong>A disk for each replica</strong>: the PVC <code>data-postgres-0</code> always returns to <code>postgres-0</code>, whichever node it lands on.</li>
<li><strong>Order</strong>: replicas start as 0, 1, 2, and they stop and update in reverse. With <code>podManagementPolicy: Parallel</code> you can give that up.</li>
</ul>
<p>One default may surprise you. If you scale the StatefulSet down or delete it, its PVCs are <strong>not</strong> deleted. It's a deliberate safety net for your data, and also a slow leak in your cloud bill if you never clean up.</p>
<p>So we have three Postgres Pods with stable names and safe disks. Is it a database cluster?</p>`,
        he: `<p>ב-Deployment כל ה-replicas ניתנים להחלפה, וכולם היו מצביעים על אותו PVC. ה-replicas של DB שונים זה מזה: לכל אחד יש מידע משלו, והאחרים צריכים למצוא אותו לפי שם. בשביל זה יש controller אחר, <strong>StatefulSet</strong>. הסתכל על סוף ה-YAML, שבו <em>template</em> של בקשות מחליף בקשה אחת:</p>
<pre>apiVersion: apps/v1
kind: StatefulSet
metadata: { name: postgres }
spec:
  serviceName: postgres          # a headless Service (clusterIP: None)
  replicas: 3
  selector: { matchLabels: { app: postgres } }
  template:
    metadata: { labels: { app: postgres } }
    spec:
      containers:
      - name: pg
        image: postgres:16
        volumeMounts: [{ name: data, mountPath: /var/lib/postgresql/data }]
  volumeClaimTemplates:
  - metadata: { name: data }
    spec:
      accessModes: [ReadWriteOnce]
      storageClassName: gp3
      resources: { requests: { storage: 200Gi } }</pre>
<p>מתוך ה-template הזה Kubernetes יוצר PVC לכל replica. בהשוואה ל-Deployment, אתה מקבל ארבעה דברים:</p>
<ul>
<li><strong>שמות יציבים</strong>: <code>postgres-0</code>, <code>postgres-1</code> ו-<code>postgres-2</code> במקום hashes אקראיים.</li>
<li><strong>DNS יציב</strong>: <code>postgres-0.postgres.db.svc.cluster.local</code>, דרך ה-headless Service שמופיע ב-<code>serviceName</code>.</li>
<li><strong>דיסק לכל replica</strong>: ה-PVC בשם <code>data-postgres-0</code> תמיד חוזר אל <code>postgres-0</code>, לא משנה על איזה node הוא נוחת.</li>
<li><strong>סדר</strong>: ה-replicas עולים לפי 0, 1, 2, ויורדים ומתעדכנים בסדר הפוך. עם <code>podManagementPolicy: Parallel</code> אפשר לוותר על זה.</li>
</ul>
<p>יש ברירת מחדל אחת שעלולה להפתיע אותך. אם תעשה scale down ל-StatefulSet או תמחק אותו, ה-PVCs שלו <strong>לא</strong> נמחקים. זאת רשת ביטחון מכוונת למידע שלך, וגם דליפה איטית בחשבון הענן אם אף פעם לא מנקים.</p>
<p>אז יש לנו שלושה Pods של Postgres עם שמות יציבים ודיסקים בטוחים. האם זה cluster של DB?</p>`
      }
    },
    {
      h: { en: "Should the database run here at all?", he: "האם ה-DB צריך בכלל לרוץ כאן?" },
      body: {
        en: `<p>Not yet. A StatefulSet gives identity and disks, and it does <strong>not</strong> know anything about databases. Kubernetes can't tell which Postgres is the primary, how to promote a replica, how to take a consistent backup or how to upgrade to a new major version.</p>
<p>The environment adds difficulties of its own:</p>
<ul>
<li>Drains and upgrades move Pods. Every move means detaching and attaching a disk (from 30s to minutes) and a failover.</li>
<li>A zonal disk ties its replica to one AZ. If that AZ is down, the replica waits.</li>
<li>Noisy neighbors on a shared node hurt the slowest queries (tail latency), and a memory limit can OOMKill the database in the middle of a transaction.</li>
<li>A node may be cut off from the network and not dead. A careless failover then creates two primaries, which is called split-brain.</li>
</ul>
<p>There are two good answers. One is an <strong>operator</strong>: a controller that knows what a DBA knows. For Postgres there are CloudNativePG and Zalando, for Kafka there is Strimzi, and there are operators for MongoDB and Redis, and Vitess. The other answer is a managed service, such as RDS, Cloud SQL or Aurora, with Kubernetes left for stateless apps.</p>
<blockquote>💡 Real world: a very common and sane setup is to run everything stateless on Kubernetes, the main database on RDS or Cloud SQL, and caches and queues either managed or through a mature operator. Run stateful systems on Kubernetes when you have a team that can operate them, not because it's fashionable.</blockquote>
<p>And our demo? A single Postgres in a StatefulSet with one PVC would have been enough. The node would be upgraded, the Pod would move to another node in the same zone, the disk would follow it, and the data would still be there.</p>
<blockquote>💡 What to remember: the class describes, the claim asks, and the volume is the real disk. A StatefulSet keeps the same name, the same disk and the same address. It keeps your data, but it doesn't run your database.</blockquote>
<p>To see how a primary and its replicas share the data, continue to <a href="#/lesson/db-replication">replication</a>. To understand how operators are built, read <a href="#/lesson/k8s-operators-crds">operators and CRDs</a>.</p>`,
        he: `<p>עדיין לא. StatefulSet נותן זהות ודיסקים, והוא <strong>לא</strong> יודע כלום על מסדי נתונים. Kubernetes לא יודע מי מה-Postgres הוא ה-primary, איך לקדם replica, איך לקחת גיבוי עקבי או איך לשדרג ל-major version חדש.</p>
<p>גם הסביבה מוסיפה קשיים משלה:</p>
<ul>
<li>פעולות drain ושדרוגים מזיזים Pods. כל מעבר הוא ניתוק וחיבור של דיסק (30 שניות עד דקות) ו-failover.</li>
<li>דיסק zonal קושר את ה-replica שלו ל-AZ אחד. אם ה-AZ הזה נופל, ה-replica מחכה.</li>
<li>שכנים רועשים (noisy neighbors) על node משותף פוגעים בשאילתות האיטיות ביותר (tail latency), ו-memory limit יכול לעשות OOMKill ל-DB באמצע transaction.</li>
<li>ייתכן ש-node מנותק מהרשת ולא מת. failover לא זהיר יוצר אז שני primaries, ולזה קוראים split-brain.</li>
</ul>
<p>יש שתי תשובות טובות. אחת היא <strong>operator</strong>: controller שיודע את מה ש-DBA יודע. ל-Postgres יש את CloudNativePG ואת Zalando, ל-Kafka יש את Strimzi, ויש גם operators ל-MongoDB ול-Redis, ואת Vitess. התשובה השנייה היא שירות מנוהל, כמו RDS, Cloud SQL או Aurora, ולהשאיר את Kubernetes לאפליקציות stateless.</p>
<blockquote>💡 מהשטח: setup נפוץ ושפוי מאוד הוא להריץ על Kubernetes את כל מה שהוא stateless, את ה-DB הראשי ב-RDS או ב-Cloud SQL, ואת ה-caches והתורים כשירות מנוהל או דרך operator בוגר. מריצים מערכות stateful על Kubernetes כשיש צוות שיודע לתפעל אותן, לא כי זה אופנתי.</blockquote>
<p>ומה עם הדמו שלנו? היה מספיק Postgres אחד ב-StatefulSet עם PVC אחד. ה-node היה משודרג, ה-Pod היה עובר ל-node אחר באותו zone, הדיסק היה הולך אחריו, והמידע עדיין היה שם.</p>
<blockquote>💡 מה לזכור: ה-class מתאר, ה-claim מבקש, וה-volume הוא הדיסק האמיתי. StatefulSet שומר על אותו שם, אותו דיסק ואותה כתובת. הוא שומר על המידע שלך, אבל הוא לא מתפעל את ה-DB שלך.</blockquote>
<p>כדי לראות איך primary ו-replicas חולקים את המידע, המשך אל השיעור על <a href="#/lesson/db-replication">replication</a>. כדי להבין איך בונים operators, קרא את השיעור על <a href="#/lesson/k8s-operators-crds">operators ו-CRDs</a>.</p>`
      }
    }
  ],
  diagram: `StatefulSet postgres (headless svc "postgres")
  postgres-0 --mount--> PVC data-postgres-0 --bound--> PV pvc-8f2.. --> EBS vol-0a1 (eu-west-1a)
  postgres-1 --mount--> PVC data-postgres-1 --bound--> PV pvc-3c9.. --> EBS vol-0b7 (eu-west-1b)
  postgres-2 --mount--> PVC data-postgres-2 --bound--> PV pvc-d41.. --> EBS vol-0c3 (eu-west-1c)
 DNS: postgres-0.postgres.db.svc.cluster.local  (stable across restarts)`,
  handsOn: [
    { cmd: "kubectl get storageclass", what: { en: "See available StorageClasses and which one is the default.", he: "לראות אילו StorageClasses יש ומי ברירת המחדל." } },
    { cmd: "kubectl get pvc,pv -A", what: { en: "List claims and the volumes they're bound to (STATUS should be Bound).", he: "לראות claims וה-volumes שהם קשורים אליהם (ה-STATUS צריך להיות Bound)." } },
    { cmd: "kubectl describe pvc uploads", what: { en: "Debug a Pending PVC: no default StorageClass, waiting for first consumer, or provisioning errors.", he: "לדבג PVC ב-Pending: אין StorageClass ברירת מחדל, מחכה ל-first consumer, או שגיאות provisioning." } },
    { cmd: "kubectl patch pvc uploads -p '{\"spec\":{\"resources\":{\"requests\":{\"storage\":\"200Gi\"}}}}'", what: { en: "Expand a volume online (needs allowVolumeExpansion: true). Shrinking is not supported.", he: "להגדיל volume אונליין (צריך allowVolumeExpansion: true). הקטנה לא נתמכת." } },
    { cmd: "kubectl exec -it postgres-0 -- df -h /var/lib/postgresql/data", what: { en: "Check real disk usage from inside the Pod before it fills up.", he: "לבדוק שימוש אמיתי בדיסק מתוך ה-Pod לפני שהוא מתמלא." } }
  ],
  mnemonic: {
    en: "\"Class makes, Claim asks, Volume is.\" StorageClass = the factory, PVC = the order, PV = the delivered disk. StatefulSet = \"same name, same disk, same address.\"",
    he: "\"Class מייצר, Claim מבקש, Volume קיים.\" StorageClass = המפעל, PVC = ההזמנה, PV = הדיסק שנמסר. StatefulSet = \"אותו שם, אותו דיסק, אותה כתובת.\""
  },
  pitfalls: [
    { en: "Using a Deployment with replicas: 3 and one RWO PVC — only Pods on one node can mount it, the rest hang in ContainerCreating with Multi-Attach errors.", he: "להשתמש ב-Deployment עם replicas: 3 ו-PVC אחד מסוג RWO – רק Pods על node אחד יכולים לעשות mount, השאר תקועים ב-ContainerCreating עם שגיאות Multi-Attach." },
    { en: "reclaimPolicy: Delete on production data: deleting the PVC (or the namespace) deletes the cloud disk. Use Retain plus snapshots.", he: "reclaimPolicy: Delete על מידע של פרודקשן: מחיקה של ה-PVC (או ה-namespace) מוחקת את הדיסק בענן. להשתמש ב-Retain ועוד snapshots." },
    { en: "Immediate binding mode with zonal disks: the disk gets created in zone A, the Pod can only fit in zone B → stuck Pending.", he: "binding mode של Immediate עם דיסקים zonal: הדיסק נוצר ב-zone A, וה-Pod נכנס רק ב-zone B ← תקוע ב-Pending." },
    { en: "Treating a StatefulSet as a database HA solution. It doesn't handle replication, failover or backups — you need an operator or a managed DB.", he: "להתייחס ל-StatefulSet כפתרון HA ל-DB. הוא לא מטפל ב-replication, failover או גיבויים – צריך operator או DB מנוהל." }
  ],
  interview: [
    {
      q: { en: "Explain PV, PVC and StorageClass and how they relate.", he: "תסביר PV, PVC ו-StorageClass ואיך הם קשורים." },
      a: { en: "A PVC is a namespaced request for storage (size, access mode, class). A StorageClass defines how to dynamically provision it (CSI driver, disk type, reclaim and binding policy). A PV is the cluster-scoped object representing the actual provisioned volume, bound 1:1 to the PVC. Pods reference only the PVC, decoupling apps from storage details.", he: "PVC הוא בקשה ל-storage ברמת namespace (גודל, access mode, class). StorageClass מגדיר איך להקים אותו דינמית (CSI driver, סוג דיסק, מדיניות reclaim ו-binding). PV הוא אובייקט ברמת ה-cluster שמייצג את ה-volume שהוקם בפועל, קשור 1:1 ל-PVC. Pods מפנים רק ל-PVC, וזה מנתק את האפליקציה מפרטי האחסון." }
    },
    {
      q: { en: "When would you use a StatefulSet over a Deployment?", he: "מתי תשתמש ב-StatefulSet ולא ב-Deployment?" },
      a: { en: "When each replica needs a stable identity (name, DNS) and its own persistent volume, and/or ordered startup — databases, Kafka brokers, ZooKeeper/etcd, Elasticsearch. For stateless apps a Deployment is simpler and rolls faster.", he: "כשכל replica צריך זהות יציבה (שם, DNS) ו-volume קבוע משלו, ו/או עלייה מסודרת – מסדי נתונים, Kafka brokers, ZooKeeper/etcd, Elasticsearch. לאפליקציות stateless, Deployment פשוט יותר ומתגלגל מהר יותר." }
    }
  ],
  quiz: [
    {
      q: { en: "Three replicas on three different nodes all need to read and write the same shared directory. Which access mode/backend fits?", he: "שלושה replicas על שלושה nodes שונים צריכים לקרוא ולכתוב לאותה תיקייה משותפת. איזה access mode/backend מתאים?" },
      options: [
        { en: "ReadWriteOnce on EBS", he: "ReadWriteOnce על EBS" },
        { en: "ReadWriteMany on EFS/NFS", he: "ReadWriteMany על EFS/NFS" },
        { en: "emptyDir", he: "emptyDir" },
        { en: "ReadWriteOncePod", he: "ReadWriteOncePod" }
      ],
      answer: 1,
      explain: { en: "Block disks (EBS) attach to one node at a time. Shared read-write across nodes needs a network filesystem with RWX.", he: "דיסקי block (EBS) מתחברים ל-node אחד בכל פעם. כתיבה משותפת בין nodes צריכה network filesystem עם RWX." }
    },
    {
      q: { en: "You scale a StatefulSet from 3 to 1. What happens to PVCs data-db-1 and data-db-2?", he: "הורדת StatefulSet מ-3 ל-1. מה קורה ל-PVCs בשם data-db-1 ו-data-db-2?" },
      options: [
        { en: "They're deleted along with the Pods", he: "הם נמחקים יחד עם ה-Pods" },
        { en: "They're merged into data-db-0", he: "הם מתמזגים ל-data-db-0" },
        { en: "They're kept by default, and reattach if you scale back up", he: "הם נשמרים כברירת מחדל, ומתחברים מחדש אם עושים scale up" },
        { en: "They're converted to emptyDir", he: "הם הופכים ל-emptyDir" }
      ],
      answer: 2,
      explain: { en: "StatefulSets retain PVCs by default to protect data (configurable via persistentVolumeClaimRetentionPolicy). Scale back to 3 and db-1/db-2 get their old disks.", he: "StatefulSets שומרים PVCs כברירת מחדל כדי להגן על מידע (אפשר לשנות עם persistentVolumeClaimRetentionPolicy). עושים scale חזרה ל-3 ו-db-1/db-2 מקבלים את הדיסקים הישנים." }
    },
    {
      q: { en: "Why use volumeBindingMode: WaitForFirstConsumer for EBS-backed StorageClasses?", he: "למה להשתמש ב-volumeBindingMode: WaitForFirstConsumer ב-StorageClass של EBS?" },
      options: [
        { en: "So the disk is created in the same zone where the Pod is scheduled", he: "כדי שהדיסק ייווצר באותו zone שבו ה-Pod משובץ" },
        { en: "It makes provisioning faster", he: "זה מאיץ את ה-provisioning" },
        { en: "It enables ReadWriteMany", he: "זה מאפשר ReadWriteMany" },
        { en: "It encrypts the volume", he: "זה מצפין את ה-volume" }
      ],
      answer: 0,
      explain: { en: "EBS volumes are zonal. Delaying creation until scheduling lets the scheduler pick a node first, then the disk is created in that node's zone.", he: "EBS volumes הם zonal. דחיית היצירה עד ה-scheduling נותנת ל-scheduler לבחור node קודם, ואז הדיסק נוצר ב-zone של אותו node." }
    }
  ],
  related: ["k8s-deployments", "k8s-scheduling", "k8s-services"]
});

// ---------------------------------------------------------------------------
// 11. Namespaces, RBAC, NetworkPolicy, Pod Security
// ---------------------------------------------------------------------------
INFRA.lessons.push({
  id: "k8s-namespaces-rbac",
  track: "kubernetes",
  order: 11,
  icon: "🛡️",
  level: 2,
  minutes: 14,
  title: { en: "Namespaces, RBAC, NetworkPolicy & Pod Security", he: "Namespaces, RBAC, NetworkPolicy ו-Pod Security" },
  tldr: {
    en: "Namespaces scope names and policies, RBAC decides who can do what to which objects, NetworkPolicy decides which Pods can talk (default: everyone!), and Pod Security blocks dangerous Pod specs.",
    he: "Namespaces תוחמים שמות ומדיניות, RBAC מחליט מי יכול לעשות מה לאילו אובייקטים, NetworkPolicy מחליט אילו Pods יכולים לדבר (ברירת מחדל: כולם!), ו-Pod Security חוסם הגדרות Pod מסוכנות."
  },
  intro: {
    en: `<p>The penetration tester needed one afternoon. They found an old bug in a demo site that ran in the <code>dev</code> namespace, got a shell inside its Pod, and from there opened a connection to the production database. "But those are different namespaces," somebody said in the meeting.</p>
<p>It's a natural assumption, and it's wrong. A namespace alone doesn't stop anything. Real separation in Kubernetes is built from several layers, and each one answers a different question. In this lesson we'll add them in order: who may use the API, which Pods may talk to each other, and what a Pod may do to its node. By the end you'll be able to say where that afternoon should have been stopped.</p>`,
    he: `<p>לבודק החדירות הספיק אחר צהריים אחד. הוא מצא באג ישן באתר דמו שרץ ב-namespace בשם <code>dev</code>, קיבל shell בתוך ה-Pod שלו, ומשם פתח חיבור ל-DB של הפרודקשן. "אבל אלה namespaces שונים", אמר מישהו בישיבה.</p>
<p>זאת הנחה טבעית, והיא שגויה. namespace לבדו לא עוצר כלום. הפרדה אמיתית ב-Kubernetes בנויה מכמה שכבות, וכל אחת עונה על שאלה אחרת. בשיעור הזה נוסיף אותן לפי הסדר: מי רשאי להשתמש ב-API, אילו Pods רשאים לדבר ביניהם, ומה Pod רשאי לעשות ל-node שלו. בסוף תדע לומר איפה היה צריך לעצור את אחר הצהריים הזה.</p>`
  },
  analogy: {
    en: "An office building. Namespaces are the floors — each team has its own, with its own room names. RBAC is the badge system: your badge opens specific doors (verbs) on specific floors (namespaces). NetworkPolicy is the internal walls — and in a fresh Kubernetes building there are none: it's one giant open space where anyone can walk up to anyone's desk. Pod Security is the guard at the entrance who won't let you in with a crowbar (privileged: true).",
    he: "בניין משרדים. Namespaces הם הקומות – לכל צוות קומה משלו, עם שמות חדרים משלו. RBAC הוא מערכת התגים: התג שלך פותח דלתות מסוימות (verbs) בקומות מסוימות (namespaces). NetworkPolicy הם הקירות הפנימיים – ובבניין Kubernetes חדש אין אף אחד: זה open space ענק שבו כל אחד יכול לגשת לשולחן של כל אחד. Pod Security הוא השומר בכניסה שלא נותן לך להיכנס עם לום (privileged: true)."
  },
  sections: [
    {
      h: { en: "What a namespace does give you", he: "מה namespace כן נותן לך" },
      body: {
        en: `<p>A namespace is first of all a scope for names. Two teams can each have a Service called <code>api</code> without a conflict. It's also the place where policies are attached: RBAC, ResourceQuota, LimitRange, NetworkPolicy and the Pod Security labels.</p>
<p>Teams divide namespaces by team, by application or by environment (<code>shop-staging</code>, <code>shop-prod</code>). Many organizations go further and run production and non-production in <em>separate clusters</em>.</p>
<p>These commands create one, make it your default, and show what doesn't belong to any namespace:</p>
<pre>kubectl create namespace shop
kubectl config set-context --current --namespace=shop   # stop typing -n
kubectl api-resources --namespaced=false                # what's cluster-wide</pre>
<p>The last list is worth reading once. Nodes, PersistentVolumes, StorageClasses, ClusterRoles, CRDs and the namespaces themselves belong to the whole cluster.</p>
<p>What a namespace is <strong>not</strong> is a security boundary. Pods in different namespaces share the same nodes and the same kernel, and unless you add a NetworkPolicy they talk to each other freely. Think of it as a folder and not as a wall.</p>
<blockquote>⚠️ Production tip: <code>kubectl delete namespace X</code> deletes <em>everything</em> inside it: Deployments, Secrets, PVCs, and with a reclaimPolicy of Delete, the disks as well. There's no undo. Some teams protect production namespaces with admission policies or finalizers.</blockquote>
<p>A command like that brings us to the first layer: who is allowed to run it?</p>`,
        he: `<p>קודם כול, namespace הוא תחום לשמות. לשני צוותים יכול להיות Service בשם <code>api</code> בלי התנגשות. הוא גם המקום שאליו מחברים מדיניות: RBAC, ResourceQuota, LimitRange, NetworkPolicy וה-labels של Pod Security.</p>
<p>מחלקים namespaces לפי צוות, לפי אפליקציה או לפי סביבה (<code>shop-staging</code>, <code>shop-prod</code>). הרבה ארגונים הולכים רחוק יותר ומריצים prod ו-non-prod ב-<em>clusters נפרדים</em>.</p>
<p>הפקודות האלה יוצרות namespace, הופכות אותו לברירת המחדל שלך, ומראות מה לא שייך לאף namespace:</p>
<pre>kubectl create namespace shop
kubectl config set-context --current --namespace=shop   # stop typing -n
kubectl api-resources --namespaced=false                # what's cluster-wide</pre>
<p>את הרשימה האחרונה כדאי לקרוא פעם אחת. Nodes, PersistentVolumes, StorageClasses, ClusterRoles, CRDs וה-Namespaces עצמם שייכים לכל ה-cluster.</p>
<p>מה ש-namespace <strong>לא</strong> נותן הוא גבול אבטחה. Pods ב-namespaces שונים חולקים את אותם nodes ואת אותו kernel, וכל עוד לא הוספת NetworkPolicy הם מדברים ביניהם חופשי. חשוב עליו כעל תיקייה, ולא כעל קיר.</p>
<blockquote>⚠️ טיפ לפרודקשן: <code>kubectl delete namespace X</code> מוחק <em>הכול</em> בתוכו: Deployments, Secrets, PVCs, ועם reclaimPolicy של Delete גם את הדיסקים. אין undo. יש צוותים שמגנים על namespaces של prod עם admission policies או finalizers.</blockquote>
<p>פקודה כזאת מביאה אותנו לשכבה הראשונה: מי רשאי להריץ אותה?</p>`
      }
    },
    {
      h: { en: "Who may do what: RBAC", he: "מי רשאי לעשות מה: RBAC" },
      body: {
        en: `<p>Every request to the API server is a sentence, and <strong>RBAC</strong> decides whether it's allowed. The sentence has four parts: a <strong>subject</strong> (User, Group or ServiceAccount) wants to do a <strong>verb</strong> (get, list, watch, create, update, patch, delete) on a <strong>resource</strong> (pods, secrets, deployments) in a <strong>scope</strong> (one namespace, or the cluster). There are no deny rules. Whatever wasn't allowed is forbidden.</p>
<p>The permission and the person who gets it are written in two separate objects. Here we let a CI bot read Pods and their logs:</p>
<pre>apiVersion: rbac.authorization.k8s.io/v1
kind: Role                         # namespaced. ClusterRole = cluster-wide or reusable
metadata: { name: pod-reader, namespace: shop }
rules:
- apiGroups: [""]                  # "" = core group (pods, services, secrets)
  resources: [pods, pods/log]
  verbs: [get, list, watch]
---
apiVersion: rbac.authorization.k8s.io/v1
kind: RoleBinding
metadata: { name: ci-reads-pods, namespace: shop }
subjects:
- kind: ServiceAccount
  name: ci-bot
  namespace: shop
roleRef: { kind: Role, name: pod-reader, apiGroup: rbac.authorization.k8s.io }</pre>
<p>The <strong>Role</strong> says what may be done, and the <strong>RoleBinding</strong> says who may do it. Both live in <code>shop</code>, so the bot can't see Pods anywhere else.</p>
<p>For the whole cluster there are <strong>ClusterRole</strong> and <strong>ClusterRoleBinding</strong>. One combination is especially useful: a RoleBinding that points to a ClusterRole grants it <em>inside one namespace only</em>. This is the standard way to reuse the ready-made roles <code>view</code>, <code>edit</code> and <code>admin</code>.</p>
<p>The subject here is a <strong>ServiceAccount</strong>, an identity for programs. Every Pod runs as one, and receives a short-lived token for it. If your app never calls the Kubernetes API, set <code>automountServiceAccountToken: false</code>, so that whoever breaks into the Pod won't find a token there. Cloud permissions for Pods (IRSA, Workload Identity) are also connected through the ServiceAccount.</p>
<p>RBAC would have stopped our tester from reading Secrets through the API. But they didn't use the API. They opened a network connection.</p>`,
        he: `<p>כל בקשה ל-API server היא משפט, ו-<strong>RBAC</strong> מחליט אם הוא מותר. במשפט יש ארבעה חלקים: <strong>subject</strong> (User, Group או ServiceAccount) רוצה לעשות <strong>verb</strong> (get, list, watch, create, update, patch, delete) על <strong>resource</strong> (pods, secrets, deployments) ב-<strong>scope</strong> מסוים (namespace אחד או כל ה-cluster). אין חוקי deny. מה שלא הותר, אסור.</p>
<p>ההרשאה ומי שמקבל אותה כתובים בשני אובייקטים נפרדים. כאן אנחנו מרשים ל-bot של CI לקרוא Pods ואת הלוגים שלהם:</p>
<pre>apiVersion: rbac.authorization.k8s.io/v1
kind: Role                         # namespaced. ClusterRole = cluster-wide or reusable
metadata: { name: pod-reader, namespace: shop }
rules:
- apiGroups: [""]                  # "" = core group (pods, services, secrets)
  resources: [pods, pods/log]
  verbs: [get, list, watch]
---
apiVersion: rbac.authorization.k8s.io/v1
kind: RoleBinding
metadata: { name: ci-reads-pods, namespace: shop }
subjects:
- kind: ServiceAccount
  name: ci-bot
  namespace: shop
roleRef: { kind: Role, name: pod-reader, apiGroup: rbac.authorization.k8s.io }</pre>
<p>ה-<strong>Role</strong> אומר מה מותר לעשות, וה-<strong>RoleBinding</strong> אומר למי. שניהם נמצאים ב-<code>shop</code>, ולכן ה-bot לא יכול לראות Pods בשום מקום אחר.</p>
<p>לכל ה-cluster יש <strong>ClusterRole</strong> ו-<strong>ClusterRoleBinding</strong>. שילוב אחד שימושי במיוחד: RoleBinding שמפנה ל-ClusterRole מעניק אותו <em>רק בתוך namespace אחד</em>. זאת הדרך הסטנדרטית לעשות שימוש חוזר ב-roles המוכנים <code>view</code>, <code>edit</code> ו-<code>admin</code>.</p>
<p>ה-subject כאן הוא <strong>ServiceAccount</strong>, זהות של תוכנות. כל Pod רץ בתור אחד כזה, ומקבל token קצר-חיים (projected) בשבילו. אם האפליקציה שלך אף פעם לא קוראת ל-API של Kubernetes, הגדר <code>automountServiceAccountToken: false</code>, כדי שמי שפורץ ל-Pod לא ימצא שם token. גם הרשאות ענן ל-Pods (IRSA, Workload Identity) מחוברות דרך ה-ServiceAccount.</p>
<p>RBAC היה עוצר את הבודק שלנו מלקרוא Secrets דרך ה-API. אבל הוא לא השתמש ב-API. הוא פתח חיבור רשת.</p>`
      }
    },
    {
      h: { en: "Who may talk to whom: NetworkPolicy", he: "מי רשאי לדבר עם מי: NetworkPolicy" },
      body: {
        en: `<p>In a new cluster, <strong>every Pod can reach every other Pod, in every namespace</strong>. That's how a demo site in <code>dev</code> got to Postgres in production. A <strong>NetworkPolicy</strong> is a firewall rule for Pods, at L3/L4 (addresses and ports).</p>
<p>It has one rule that you have to know. As long as no policy selects a Pod, everything is allowed. Once any policy selects it for a direction (ingress is incoming, egress is outgoing), everything in that direction that wasn't explicitly allowed is blocked. So the usual way to work is to close everything first, and then open only what's needed:</p>
<pre># 1) default-deny all ingress in the namespace
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata: { name: default-deny-ingress, namespace: shop }
spec:
  podSelector: {}               # all Pods in the namespace
  policyTypes: [Ingress]
---
# 2) allow only the api Pods to reach postgres on 5432
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata: { name: postgres-from-api, namespace: shop }
spec:
  podSelector: { matchLabels: { app: postgres } }
  ingress:
  - from:
    - podSelector: { matchLabels: { app: api } }
    ports: [{ protocol: TCP, port: 5432 }]</pre>
<p>The first policy has an empty <code>podSelector</code>, so it applies to all the Pods in <code>shop</code>, and it allows nothing in. The second opens one door: Pods with the label <code>app: api</code> may reach Postgres on port 5432. A Pod from any other namespace isn't on the list, and its connection will simply hang.</p>
<blockquote>⚠️ Production tip: NetworkPolicy is enforced by the <strong>CNI</strong>, and not by Kubernetes itself. If your CNI doesn't support it (old flannel, some defaults), the policy is accepted and silently ignored, so always test it. And if you close <em>egress</em> as well, remember to allow DNS (UDP/TCP 53 to kube-dns), or every lookup will fail.</blockquote>
<p>The network is closed now. One more way out remains, and it goes down, to the node.</p>`,
        he: `<p>ב-cluster חדש, <strong>כל Pod יכול להגיע לכל Pod אחר, בכל namespace</strong>. ככה אתר דמו ב-<code>dev</code> הגיע ל-Postgres של הפרודקשן. <strong>NetworkPolicy</strong> הוא חוק firewall ל-Pods, ברמת L3/L4 (כתובות ו-ports).</p>
<p>יש בו כלל אחד שחייבים להכיר. כל עוד אף מדיניות לא בוחרת Pod, הכול מותר. ברגע שמדיניות כלשהי בוחרת אותו בכיוון מסוים (ingress נכנס, egress יוצא), כל מה שלא הותר במפורש באותו כיוון נחסם. לכן הדרך המקובלת היא לסגור קודם הכול, ואז לפתוח רק את מה שצריך:</p>
<pre># 1) default-deny all ingress in the namespace
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata: { name: default-deny-ingress, namespace: shop }
spec:
  podSelector: {}               # all Pods in the namespace
  policyTypes: [Ingress]
---
# 2) allow only the api Pods to reach postgres on 5432
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata: { name: postgres-from-api, namespace: shop }
spec:
  podSelector: { matchLabels: { app: postgres } }
  ingress:
  - from:
    - podSelector: { matchLabels: { app: api } }
    ports: [{ protocol: TCP, port: 5432 }]</pre>
<p>במדיניות הראשונה ה-<code>podSelector</code> ריק, ולכן היא חלה על כל ה-Pods ב-<code>shop</code>, והיא לא מרשה לאף אחד להיכנס. השנייה פותחת דלת אחת: Pods עם ה-label <code>app: api</code> יכולים להגיע ל-Postgres ב-port 5432. Pod מכל namespace אחר לא נמצא ברשימה, והחיבור שלו פשוט ייתקע.</p>
<blockquote>⚠️ טיפ לפרודקשן: מי שאוכף NetworkPolicy הוא ה-<strong>CNI</strong>, ולא Kubernetes עצמו. אם ה-CNI שלך לא תומך (flannel ישן, חלק מברירות המחדל), המדיניות מתקבלת ואף אחד לא מקיים אותה, בשקט, אז תמיד בדוק אותה. ואם אתה סוגר גם <em>egress</em>, זכור לאפשר DNS (UDP/TCP 53 ל-kube-dns), אחרת כל lookup ייכשל.</blockquote>
<p>הרשת סגורה עכשיו. נשארה עוד דרך אחת החוצה, והיא יורדת למטה, אל ה-node.</p>`
      }
    },
    {
      h: { en: "What a Pod may do to its node: Pod Security", he: "מה Pod רשאי לעשות ל-node שלו: Pod Security" },
      body: {
        en: `<p>A Pod can ask for dangerous things in its spec: <code>privileged: true</code>, <code>hostPID</code>, <code>hostNetwork</code>, or a mount of <code>hostPath: /</code>. Any of these makes it practically root on the node, and from a node the way to the whole cluster is often short. So anyone who is allowed to create such a Pod can go around the previous layers.</p>
<p><strong>Pod Security Admission</strong> checks Pods before they're saved. It's built in, and it replaced PodSecurityPolicy in v1.25. You choose one of three profiles for each namespace:</p>
<ul>
<li><strong>privileged</strong> allows everything. It's for system namespaces, the CNI and node agents.</li>
<li><strong>baseline</strong> blocks the known ways to escalate: privileged containers, host namespaces, hostPath and dangerous capabilities.</li>
<li><strong>restricted</strong> is the hardened one. The container must run as non-root, drop ALL capabilities, forbid privilege escalation and use the RuntimeDefault seccomp profile.</li>
</ul>
<p>You choose with labels on the namespace. This command blocks whatever breaks baseline, and only warns about what breaks restricted, which is a comfortable way to start:</p>
<pre>kubectl label ns shop \\
  pod-security.kubernetes.io/enforce=baseline \\
  pod-security.kubernetes.io/warn=restricted</pre>
<p>And this is what a container needs in order to pass the strictest profile:</p>
<pre>securityContext:                 # what a 'restricted'-compliant container looks like
  runAsNonRoot: true
  allowPrivilegeEscalation: false
  readOnlyRootFilesystem: true
  capabilities: { drop: [ALL] }
  seccompProfile: { type: RuntimeDefault }</pre>
<p>For rules of your own, such as "images only from our registry" or "every Pod must have resource limits", teams add Kyverno, OPA Gatekeeper or the built-in ValidatingAdmissionPolicy (CEL).</p>
<p>Let's return to that afternoon. The bug in the demo site would still exist. But a default-deny policy in the production namespace would have ended the story at the first connection attempt, RBAC would have left the tester without a useful token, and Pod Security would have kept them off the node. No single layer is enough, and together they turn a break-in into a small event.</p>
<blockquote>💡 What to remember: a namespace is a folder, not a wall. RBAC answers who, what and where. NetworkPolicy builds the walls, if your CNI enforces it. Pod Security watches the entrance.</blockquote>
<p>To write a policy that opens only what's needed, continue to <a href="#/lesson/k8s-security-policy">security and policy in Kubernetes</a>. The passwords themselves are covered in <a href="#/lesson/k8s-config">ConfigMaps and Secrets</a>.</p>`,
        he: `<p>Pod יכול לבקש ב-spec שלו דברים מסוכנים: <code>privileged: true</code>, <code>hostPID</code>, <code>hostNetwork</code>, או mount של <code>hostPath: /</code>. כל אחד מאלה הופך אותו בפועל ל-root על ה-node, ומ-node הדרך לכל ה-cluster הרבה פעמים קצרה. כלומר, מי שמותר לו ליצור Pod כזה יכול לעקוף את השכבות הקודמות.</p>
<p><strong>Pod Security Admission</strong> בודק Pods לפני שהם נשמרים. הוא מובנה, והחליף את PodSecurityPolicy ב-v1.25. לכל namespace בוחרים אחד משלושה פרופילים:</p>
<ul>
<li><strong>privileged</strong> מרשה הכול. הוא מיועד ל-namespaces של המערכת, ל-CNI ול-agents של nodes.</li>
<li><strong>baseline</strong> חוסם את דרכי ההסלמה המוכרות: קונטיינרים privileged, host namespaces, hostPath ו-capabilities מסוכנים.</li>
<li><strong>restricted</strong> הוא המוקשח. הקונטיינר חייב לרוץ כ-non-root, לעשות drop ל-ALL capabilities, לאסור privilege escalation ולהשתמש בפרופיל seccomp מסוג RuntimeDefault.</li>
</ul>
<p>בוחרים בעזרת labels על ה-namespace. הפקודה הזאת חוסמת מה שמפר את baseline, ורק מזהירה על מה שמפר את restricted, וזאת דרך נוחה להתחיל:</p>
<pre>kubectl label ns shop \\
  pod-security.kubernetes.io/enforce=baseline \\
  pod-security.kubernetes.io/warn=restricted</pre>
<p>וזה מה שקונטיינר צריך כדי לעבור את הפרופיל המחמיר ביותר:</p>
<pre>securityContext:                 # what a 'restricted'-compliant container looks like
  runAsNonRoot: true
  allowPrivilegeEscalation: false
  readOnlyRootFilesystem: true
  capabilities: { drop: [ALL] }
  seccompProfile: { type: RuntimeDefault }</pre>
<p>לחוקים משלך, כמו "images רק מה-registry שלנו" או "לכל Pod חייבים resource limits", צוותים מוסיפים Kyverno, OPA Gatekeeper או את ValidatingAdmissionPolicy המובנה (CEL).</p>
<p>נחזור לאחר הצהריים ההוא. הבאג באתר הדמו עדיין היה קיים. אבל מדיניות default-deny ב-namespace של הפרודקשן הייתה מסיימת את הסיפור בניסיון החיבור הראשון, RBAC היה משאיר את הבודק בלי token שימושי, ו-Pod Security היה מונע ממנו להגיע ל-node. אף שכבה לא מספיקה לבדה, וביחד הן הופכות פריצה לאירוע קטן.</p>
<blockquote>💡 מה לזכור: namespace הוא תיקייה, לא קיר. RBAC עונה על מי, מה ואיפה. NetworkPolicy בונה את הקירות, אם ה-CNI שלך אוכף אותו. Pod Security שומר בכניסה.</blockquote>
<p>כדי להעמיק במדיניות אבטחה, המשך אל השיעור על <a href="#/lesson/k8s-security-policy">אבטחה ומדיניות ב-Kubernetes</a>. על הסיסמאות עצמן מדבר השיעור על <a href="#/lesson/k8s-config">ConfigMaps ו-Secrets</a>.</p>`
      }
    }
  ],
  diagram: `request: "can SA shop/ci-bot list pods in shop?"
   API server -> AuthN (token) -> AuthZ (RBAC: RoleBinding -> Role rules) -> Admission (Pod Security, Kyverno) -> etcd
 network (after default-deny in ns shop):
   [web] --X--> [postgres]      [api] --5432--> [postgres]     [other-ns/pod] --X--> [postgres]`,
  handsOn: [
    { cmd: "kubectl auth can-i --list --as=system:serviceaccount:shop:ci-bot -n shop", what: { en: "List everything a ServiceAccount is allowed to do in a namespace.", he: "לראות כל מה ש-ServiceAccount מורשה לעשות ב-namespace." } },
    { cmd: "kubectl auth can-i delete deployments -n prod", what: { en: "Check your own permissions before you do something scary.", he: "לבדוק את ההרשאות שלך לפני שעושים משהו מפחיד." } },
    { cmd: "kubectl get rolebindings,clusterrolebindings -A -o wide | grep -i cluster-admin", what: { en: "Audit who has cluster-admin — the list should be very short.", he: "לבדוק למי יש cluster-admin – הרשימה צריכה להיות קצרה מאוד." } },
    { cmd: "kubectl run probe --rm -it --image=busybox:1.36 -n other --restart=Never -- nc -zv -w 2 postgres.shop 5432", what: { en: "Test whether a NetworkPolicy actually blocks cross-namespace traffic.", he: "לבדוק אם NetworkPolicy באמת חוסם תעבורה בין namespaces." } },
    { cmd: "kubectl label --dry-run=server --overwrite ns shop pod-security.kubernetes.io/enforce=restricted", what: { en: "Dry-run a stricter Pod Security level: the server warns which existing Pods would violate it.", he: "dry-run לרמת Pod Security מחמירה יותר: השרת מזהיר אילו Pods קיימים יפרו אותה." } }
  ],
  mnemonic: {
    en: "\"Who, What, Where\": Subject (who) + Verb on Resource (what) + Namespace/Cluster (where). Role = what, Binding = who. And for the network: \"Kubernetes is an open-space office until you build walls.\"",
    he: "\"מי, מה, איפה\": Subject (מי) + Verb על Resource (מה) + Namespace/Cluster (איפה). Role = מה, Binding = מי. ולרשת: \"Kubernetes זה open space עד שבונים קירות.\""
  },
  pitfalls: [
    { en: "Assuming namespaces isolate network traffic. Without NetworkPolicy (and a CNI that enforces it), everything can reach everything.", he: "להניח ש-namespaces מבודדים תעבורת רשת. בלי NetworkPolicy (ו-CNI שאוכף אותו), כולם מגיעים לכולם." },
    { en: "Granting cluster-admin to CI pipelines or Helm 'to make it work'. A leaked CI token then owns the whole cluster.", he: "לתת cluster-admin ל-CI pipelines או ל-Helm 'כדי שיעבוד'. token של CI שדלף מחזיק אז את כל ה-cluster." },
    { en: "Giving 'list secrets' casually: list returns full Secret contents, not just names.", he: "לתת 'list secrets' בקלות: list מחזיר את כל התוכן של ה-Secrets, לא רק שמות." },
    { en: "Default-deny egress without a DNS exception → every Pod in the namespace suddenly can't resolve anything.", he: "Default-deny ל-egress בלי חריגה ל-DNS ← כל ה-Pods ב-namespace פתאום לא מצליחים לפתור שום שם." }
  ],
  interview: [
    {
      q: { en: "Explain Role vs ClusterRole and RoleBinding vs ClusterRoleBinding.", he: "תסביר Role מול ClusterRole ו-RoleBinding מול ClusterRoleBinding." },
      a: { en: "Role defines permissions within one namespace; ClusterRole defines them cluster-wide or for cluster-scoped resources (nodes, PVs) or as a reusable template. RoleBinding grants a Role or ClusterRole within one namespace; ClusterRoleBinding grants a ClusterRole across all namespaces. Use RoleBinding + ClusterRole for least privilege with reuse.", he: "Role מגדיר הרשאות בתוך namespace אחד; ClusterRole מגדיר אותן לכל ה-cluster, או למשאבים ברמת cluster (nodes, PVs), או כתבנית לשימוש חוזר. RoleBinding מעניק Role או ClusterRole בתוך namespace אחד; ClusterRoleBinding מעניק ClusterRole בכל ה-namespaces. RoleBinding + ClusterRole נותן least privilege עם שימוש חוזר." }
    },
    {
      q: { en: "How would you isolate a multi-tenant cluster?", he: "איך היית מבודד cluster עם כמה tenants?" },
      a: { en: "Namespace per tenant; RBAC scoped with RoleBindings; default-deny NetworkPolicies with explicit allows; ResourceQuota and LimitRange; Pod Security 'restricted'; admission policies (Kyverno/Gatekeeper) for registries and labels; separate node pools with taints for sensitive tenants. For hostile tenants, use separate clusters or sandboxed runtimes (gVisor, Kata), since namespaces share a kernel.", he: "Namespace לכל tenant; RBAC מוגבל עם RoleBindings; NetworkPolicies של default-deny עם היתרים מפורשים; ResourceQuota ו-LimitRange; Pod Security 'restricted'; admission policies (Kyverno/Gatekeeper) ל-registries ו-labels; node pools נפרדים עם taints ל-tenants רגישים. ל-tenants עוינים – clusters נפרדים או sandboxed runtimes (gVisor, Kata), כי namespaces חולקים kernel." }
    }
  ],
  quiz: [
    {
      q: { en: "In a fresh cluster with no NetworkPolicies, can a Pod in namespace 'dev' connect to a database Pod in 'prod'?", he: "ב-cluster חדש בלי NetworkPolicies, האם Pod ב-namespace 'dev' יכול להתחבר ל-Pod של DB ב-'prod'?" },
      options: [
        { en: "No, namespaces block cross-namespace traffic", he: "לא, namespaces חוסמים תעבורה בין namespaces" },
        { en: "Yes, Pod networking is allow-all by default", he: "כן, הרשת של Pods היא allow-all כברירת מחדל" },
        { en: "Only if they share a ServiceAccount", he: "רק אם הם חולקים ServiceAccount" },
        { en: "Only through an Ingress", he: "רק דרך Ingress" }
      ],
      answer: 1,
      explain: { en: "Kubernetes' network model is flat: every Pod can reach every Pod. Isolation requires NetworkPolicies and a CNI that enforces them.", he: "מודל הרשת של Kubernetes שטוח: כל Pod מגיע לכל Pod. בידוד דורש NetworkPolicies ו-CNI שאוכף אותם." }
    },
    {
      q: { en: "You want to give a team the built-in 'edit' ClusterRole, but only in namespace 'payments'. What do you create?", he: "רוצים לתת לצוות את ה-ClusterRole המובנה 'edit', אבל רק ב-namespace 'payments'. מה יוצרים?" },
      options: [
        { en: "A ClusterRoleBinding to 'edit'", he: "ClusterRoleBinding ל-'edit'" },
        { en: "A copy of 'edit' as a new ClusterRole", he: "עותק של 'edit' כ-ClusterRole חדש" },
        { en: "A RoleBinding in 'payments' referencing ClusterRole 'edit'", he: "RoleBinding ב-'payments' שמפנה ל-ClusterRole 'edit'" },
        { en: "A NetworkPolicy allowing the team", he: "NetworkPolicy שמאפשר לצוות" }
      ],
      answer: 2,
      explain: { en: "A RoleBinding scopes whatever it references to its own namespace. A ClusterRoleBinding would grant edit everywhere.", he: "RoleBinding תוחם את מה שהוא מפנה אליו ל-namespace שלו. ClusterRoleBinding היה נותן edit בכל מקום." }
    },
    {
      q: { en: "You applied a default-deny NetworkPolicy but traffic still flows. Most likely reason?", he: "החלת NetworkPolicy של default-deny אבל התעבורה עדיין עוברת. הסיבה הסבירה?" },
      options: [
        { en: "The CNI plugin doesn't enforce NetworkPolicies", he: "ה-CNI plugin לא אוכף NetworkPolicies" },
        { en: "NetworkPolicies only apply after a node reboot", he: "NetworkPolicies חלים רק אחרי reboot ל-node" },
        { en: "RBAC overrides NetworkPolicy", he: "RBAC גובר על NetworkPolicy" },
        { en: "Pod Security is set to privileged", he: "Pod Security מוגדר כ-privileged" }
      ],
      answer: 0,
      explain: { en: "The API server stores the policy, but enforcement is the CNI's job (Calico, Cilium, etc.). Without support, it's silently a no-op.", he: "ה-API server שומר את המדיניות, אבל האכיפה היא התפקיד של ה-CNI (Calico, Cilium וכו'). בלי תמיכה, זה פשוט לא עושה כלום בשקט." }
    }
  ],
  related: ["k8s-config", "k8s-services", "net-isolation", "k8s-helm-gitops"]
});

// ---------------------------------------------------------------------------
// 12. Helm, Kustomize & GitOps
// ---------------------------------------------------------------------------
INFRA.lessons.push({
  id: "k8s-helm-gitops",
  track: "kubernetes",
  order: 12,
  icon: "⚓",
  level: 2,
  minutes: 13,
  title: { en: "Helm, Kustomize & GitOps (ArgoCD / Flux)", he: "Helm, Kustomize ו-GitOps (ArgoCD / Flux)" },
  tldr: {
    en: "Helm templates and versions your YAML as releases, Kustomize patches plain YAML per environment, and GitOps makes Git the source of truth with an in-cluster agent that continuously syncs it.",
    he: "Helm עושה templating ונותן גרסאות ל-YAML כ-releases, Kustomize מטליא YAML רגיל לכל סביבה, ו-GitOps הופך את Git ל-source of truth עם agent בתוך ה-cluster שמסנכרן אותו כל הזמן."
  },
  intro: {
    en: `<p>Your application has five YAML files. You copy them for staging, and then again for production, and change a few lines in each copy. Two months later somebody asks which version runs in production and why it has 4 replicas when the file says 3. You compare the copies, you look at the cluster, and there are now three different answers.</p>
<p>Plain YAML brings two separate problems: how to describe environments that are almost the same, and how to make sure the cluster really looks like the files. Helm and Kustomize are two answers to the first one, and GitOps answers the second. In this lesson we'll take them in that order, and by the end you'll be able to answer both questions from a single place.</p>`,
    he: `<p>לאפליקציה שלך יש חמישה קובצי YAML. אתה מעתיק אותם בשביל staging, ואז שוב בשביל פרודקשן, ומשנה כמה שורות בכל עותק. חודשיים אחר כך מישהו שואל איזו גרסה רצה בפרודקשן, ולמה יש שם 4 replicas כשבקובץ כתוב 3. אתה משווה בין העותקים, מסתכל על ה-cluster, ועכשיו יש שלוש תשובות שונות.</p>
<p>YAML רגיל מביא איתו שתי בעיות נפרדות: איך לתאר סביבות שהן כמעט זהות, ואיך לוודא שה-cluster באמת נראה כמו הקבצים. Helm ו-Kustomize הם שתי תשובות לבעיה הראשונה, ו-GitOps עונה על השנייה. בשיעור הזה נעבור עליהם לפי הסדר הזה, ובסוף תוכל לענות על שתי השאלות ממקום אחד.</p>`
  },
  analogy: {
    en: "A restaurant chain's recipe system. Helm is a recipe card with blanks — \"___ grams of salt\" — and each branch fills in its values.yaml. Kustomize is the original recipe plus sticky notes per branch: \"Eilat: double the ice\". GitOps is the head chef's rule: the binder at HQ (Git) is the law; an inspector (ArgoCD) visits every kitchen constantly, and if a cook improvised, the dish is reset to the binder.",
    he: "מערכת המתכונים של רשת מסעדות. Helm הוא כרטיס מתכון עם חורים – \"___ גרם מלח\" – וכל סניף ממלא את ה-values.yaml שלו. Kustomize הוא המתכון המקורי ועוד פתקים צהובים לכל סניף: \"אילת: כפול קרח\". GitOps הוא החוק של השף הראשי: הקלסר במטה (Git) הוא החוק; פקח (ArgoCD) מבקר בכל מטבח כל הזמן, ואם טבח אילתר – המנה מאופסת לפי הקלסר."
  },
  sections: [
    {
      h: { en: "Helm: fill in the blanks", he: "Helm: ממלאים את החסר" },
      body: {
        en: `<p>Helm's idea is to write the YAML once and leave blanks where environments differ. A package of such files is called a <strong>chart</strong>:</p>
<pre>mychart/
  Chart.yaml          # name, version (chart), appVersion
  values.yaml         # defaults
  templates/
    deployment.yaml   # Go templates
    service.yaml
    _helpers.tpl</pre>
<p>The files under <code>templates</code> are ordinary manifests, with Go template expressions in the places that change. This is a piece of the Deployment:</p>
<pre># templates/deployment.yaml (excerpt)
spec:
  replicas: {{ .Values.replicaCount }}
  template:
    spec:
      containers:
      - name: api
        image: "{{ .Values.image.repository }}:{{ .Values.image.tag }}"
        resources: {{- toYaml .Values.resources | nindent 10 }}</pre>
<p>Everything in <code>{{ }}</code> is filled in from <code>values.yaml</code>, which holds the defaults. For production you add a second, small file with only the differences. Then you install:</p>
<pre>helm upgrade --install shop ./mychart -n shop -f values-prod.yaml --set image.tag=2.5.0
helm list -n shop
helm history shop -n shop
helm rollback shop 3 -n shop
helm template ./mychart -f values-prod.yaml   # render locally, apply nothing</pre>
<p>The first command installs the chart, or upgrades it if it's already there, so you can run it again and again. The result is called a <strong>release</strong>: one named installation of a chart. Each upgrade adds a numbered revision, stored as a Secret in the namespace, and that's what <code>history</code> and <code>rollback</code> work with. The last command is a good habit: <code>helm template</code> shows the final YAML and doesn't apply anything.</p>
<p>Charts can also come from other people, through repos and OCI registries, for example <code>helm install cert-manager oci://quay.io/jetstack/charts/cert-manager</code>. And <strong>hooks</strong> such as <code>pre-upgrade</code> and <code>post-install</code> run a Job at the right moment, such as a database migration.</p>
<blockquote>💡 Real world: Helm is the de-facto way to install <em>third-party</em> software (Traefik, cert-manager, Prometheus). For their own apps, many teams prefer a simple chart or Kustomize, because a 2,000-line chart full of templates is hard to read.</blockquote>
<p>That's the price of blanks: the file is no longer valid YAML until somebody fills it in. Can we do without them?</p>`,
        he: `<p>הרעיון של Helm הוא לכתוב את ה-YAML פעם אחת, ולהשאיר חורים במקומות שבהם הסביבות שונות. חבילה של קבצים כאלה נקראת <strong>chart</strong>:</p>
<pre>mychart/
  Chart.yaml          # name, version (chart), appVersion
  values.yaml         # defaults
  templates/
    deployment.yaml   # Go templates
    service.yaml
    _helpers.tpl</pre>
<p>הקבצים שתחת <code>templates</code> הם manifests רגילים, עם ביטויי Go templates במקומות שמשתנים. זה חלק מה-Deployment:</p>
<pre># templates/deployment.yaml (excerpt)
spec:
  replicas: {{ .Values.replicaCount }}
  template:
    spec:
      containers:
      - name: api
        image: "{{ .Values.image.repository }}:{{ .Values.image.tag }}"
        resources: {{- toYaml .Values.resources | nindent 10 }}</pre>
<p>כל מה שבתוך <code>{{ }}</code> מתמלא מתוך <code>values.yaml</code>, שמחזיק את ברירות המחדל. לפרודקשן מוסיפים קובץ שני, קטן, עם ההבדלים בלבד. ואז מתקינים:</p>
<pre>helm upgrade --install shop ./mychart -n shop -f values-prod.yaml --set image.tag=2.5.0
helm list -n shop
helm history shop -n shop
helm rollback shop 3 -n shop
helm template ./mychart -f values-prod.yaml   # render locally, apply nothing</pre>
<p>הפקודה הראשונה מתקינה את ה-chart, או משדרגת אותו אם הוא כבר שם, ולכן אפשר להריץ אותה שוב ושוב. התוצאה נקראת <strong>release</strong>: התקנה אחת של chart, עם שם. כל upgrade מוסיף revision ממוספר, שנשמר כ-Secret ב-namespace, ועם זה עובדים <code>history</code> ו-<code>rollback</code>. הפקודה האחרונה היא הרגל טוב: <code>helm template</code> מראה את ה-YAML הסופי ולא מחיל כלום.</p>
<p>אפשר גם לקבל charts מאחרים, דרך repos ו-OCI registries, למשל <code>helm install cert-manager oci://quay.io/jetstack/charts/cert-manager</code>. ו-<strong>hooks</strong> כמו <code>pre-upgrade</code> ו-<code>post-install</code> מריצים Job ברגע הנכון, למשל DB migration.</p>
<blockquote>💡 מהשטח: Helm הוא הדרך הדה-פקטו להתקין תוכנה של <em>צד שלישי</em> (Traefik, cert-manager, Prometheus). לאפליקציות שלהם, הרבה צוותים מעדיפים chart פשוט או Kustomize, כי קשה לקרוא chart של 2,000 שורות שמלא ב-templates.</blockquote>
<p>זה המחיר של החורים: הקובץ כבר לא YAML תקין עד שמישהו ממלא אותם. אפשר בלעדיהם?</p>`
      }
    },
    {
      h: { en: "Kustomize: leave the original, stick a note on it", he: "Kustomize: משאירים את המקור, מדביקים עליו פתק" },
      body: {
        en: `<p>Kustomize takes the other road. The original files stay plain, valid YAML in a <code>base</code> folder, and every environment has an <strong>overlay</strong>, which describes only its changes:</p>
<pre>base/
  deployment.yaml  service.yaml  kustomization.yaml
overlays/
  staging/kustomization.yaml
  prod/kustomization.yaml
  prod/replicas-patch.yaml</pre>
<p>This is the overlay for production. Read it as a list of notes stuck on the original:</p>
<pre># overlays/prod/kustomization.yaml
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization
namespace: shop-prod
resources: [../../base]
images:
- name: myorg/api
  newTag: "2.5.0"
patches:
- path: replicas-patch.yaml
configMapGenerator:
- name: api-config
  literals: [LOG_LEVEL=warn]     # name gets a hash suffix -> auto rollout on change</pre>
<p>It says: take the base, put everything in <code>shop-prod</code>, use version 2.5.0 of the image, and apply one patch for the replicas. The last part is a nice trick. The generated ConfigMap gets a hash of its content in its name, so when a value changes the name changes too, and the Pods roll by themselves.</p>
<p>There's nothing to install, because Kustomize is built into kubectl: <code>kubectl apply -k</code> does it all.</p>
<p>Which one should you choose? Helm is a <em>package manager with templates</em>, and it shines when many people install the same software with different settings. Kustomize is <em>structured patching</em>, and it's comfortable for your own apps across environments. You don't have to choose only one. ArgoCD can even render a Helm chart and then apply Kustomize patches on top.</p>
<p>Now the files are in order. But nothing promises that somebody applied them, or that nobody changed the cluster afterwards.</p>`,
        he: `<p>Kustomize הולך בדרך השנייה. הקבצים המקוריים נשארים YAML רגיל ותקין בתיקייה <code>base</code>, ולכל סביבה יש <strong>overlay</strong> שמתאר רק את השינויים שלה:</p>
<pre>base/
  deployment.yaml  service.yaml  kustomization.yaml
overlays/
  staging/kustomization.yaml
  prod/kustomization.yaml
  prod/replicas-patch.yaml</pre>
<p>זה ה-overlay של פרודקשן. קרא אותו כמו רשימת פתקים שמודבקים על המקור:</p>
<pre># overlays/prod/kustomization.yaml
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization
namespace: shop-prod
resources: [../../base]
images:
- name: myorg/api
  newTag: "2.5.0"
patches:
- path: replicas-patch.yaml
configMapGenerator:
- name: api-config
  literals: [LOG_LEVEL=warn]     # name gets a hash suffix -> auto rollout on change</pre>
<p>כתוב כאן: קח את ה-base, שים הכול ב-<code>shop-prod</code>, השתמש בגרסה 2.5.0 של ה-image, והחל patch אחד בשביל ה-replicas. החלק האחרון הוא טריק נחמד. ה-ConfigMap שנוצר מקבל בשם שלו hash של התוכן, ולכן כשערך משתנה גם השם משתנה, וה-Pods מתגלגלים לבד.</p>
<p>אין מה להתקין, כי Kustomize מובנה ב-kubectl: הפקודה <code>kubectl apply -k</code> עושה הכול.</p>
<p>במה לבחור? Helm הוא <em>package manager עם templates</em>, והוא מצטיין כשהרבה אנשים מתקינים את אותה תוכנה עם הגדרות שונות. Kustomize הוא <em>patching מובנה</em>, והוא נוח לאפליקציות שלך על פני סביבות. לא חייבים לבחור רק אחד. ArgoCD יכול אפילו לרנדר Helm chart ואז להחיל עליו patches של Kustomize.</p>
<p>עכשיו הקבצים מסודרים. אבל שום דבר לא מבטיח שמישהו החיל אותם, או שאף אחד לא שינה את ה-cluster אחר כך.</p>`
      }
    },
    {
      h: { en: "GitOps: let the cluster read Git", he: "GitOps: ה-cluster קורא מ-Git" },
      body: {
        en: `<p>In the usual setup, CI runs <code>kubectl apply</code> with admin credentials. That's a push: somebody outside sends changes in, and nobody checks what happens later. <strong>GitOps</strong> turns it around. An agent <em>inside</em> the cluster <strong>pulls</strong> the desired state from Git and keeps comparing it with reality. If this sounds familiar, it should: it's the reconciliation loop of Kubernetes, one level up.</p>
<p>With ArgoCD, you describe one such connection in an object called Application:</p>
<pre>apiVersion: argoproj.io/v1alpha1
kind: Application
metadata: { name: shop-prod, namespace: argocd }
spec:
  project: default
  source:
    repoURL: https://github.com/myorg/k8s-config
    path: apps/shop/overlays/prod
    targetRevision: main
  destination: { server: https://kubernetes.default.svc, namespace: shop-prod }
  syncPolicy:
    automated: { prune: true, selfHeal: true }
    syncOptions: [CreateNamespace=true]</pre>
<p>Read <code>source</code> and <code>destination</code> together: whatever is in this folder of the <code>main</code> branch should exist in <code>shop-prod</code>. <code>prune</code> means that something deleted from Git is deleted from the cluster too, and <code>selfHeal</code> means that manual changes are reverted.</p>
<p>Daily work looks different after that:</p>
<ul>
<li><strong>A deploy</strong> is a merged PR. CI changes the image tag in the config repo, and you get review, approvals and an audit trail for free.</li>
<li><strong>A rollback</strong> is a <code>git revert</code>.</li>
<li><strong>Drift is visible.</strong> If somebody ran <code>kubectl edit</code> in production, ArgoCD shows OutOfSync, and <code>selfHeal</code> puts it back.</li>
<li><strong>Disaster recovery</strong> is a new cluster with ArgoCD pointed at the repo.</li>
<li><strong>Security</strong> improves, because CI no longer needs credentials to the cluster.</li>
</ul>
<p>There are two well-known tools, and both are CNCF graduated projects. <strong>ArgoCD</strong> has a great UI, and handles many clusters with "app of apps" and ApplicationSets. <strong>Flux</strong> is a set of lean controllers (GitRepository, Kustomization, HelmRelease) with strong automation for updating images.</p>
<blockquote>⚠️ Production tip: keep the application's code and its deployment configuration in separate repos, or at least in separate paths. And never put plaintext Secrets in the GitOps repo. Use External Secrets, Sealed Secrets or SOPS.</blockquote>
<p>Now ask again which version runs in production, and why it has 4 replicas. The version is written in the overlay. If the number in Git is 3, the cluster has 3, and whoever wants 4 opens a PR and explains why. There's one answer, and it has a history.</p>
<blockquote>💡 What to remember: Helm fills in blanks, Kustomize sticks notes on the original, and GitOps makes sure the cluster follows what's written. If it isn't in Git, it won't last.</blockquote>
<p>To work with ArgoCD in practice, continue to <a href="#/lesson/k8s-argocd">the ArgoCD lesson</a>. If you'll be writing charts, read <a href="#/lesson/k8s-helm-deep">Helm in depth</a>.</p>`,
        he: `<p>ב-setup הרגיל, ה-CI מריץ <code>kubectl apply</code> עם credentials של admin. זה מודל push: מישהו מבחוץ שולח שינויים פנימה, ואף אחד לא בודק מה קורה אחר כך. <strong>GitOps</strong> הופך את זה. יש agent <em>בתוך</em> ה-cluster ש<strong>מושך</strong> את ה-desired state מ-Git, ומשווה אותו שוב ושוב למציאות. אם זה נשמע לך מוכר, זה לא במקרה: זה ה-reconciliation loop של Kubernetes, רמה אחת למעלה.</p>
<p>ב-ArgoCD מתארים חיבור אחד כזה באובייקט בשם Application:</p>
<pre>apiVersion: argoproj.io/v1alpha1
kind: Application
metadata: { name: shop-prod, namespace: argocd }
spec:
  project: default
  source:
    repoURL: https://github.com/myorg/k8s-config
    path: apps/shop/overlays/prod
    targetRevision: main
  destination: { server: https://kubernetes.default.svc, namespace: shop-prod }
  syncPolicy:
    automated: { prune: true, selfHeal: true }
    syncOptions: [CreateNamespace=true]</pre>
<p>קרא את <code>source</code> ואת <code>destination</code> ביחד: כל מה שנמצא בתיקייה הזאת ב-branch בשם <code>main</code> צריך להתקיים ב-<code>shop-prod</code>. המשמעות של <code>prune</code> היא שמה שנמחק מ-Git נמחק גם מה-cluster, והמשמעות של <code>selfHeal</code> היא ששינויים ידניים מוחזרים אחורה.</p>
<p>אחרי זה העבודה היומיומית נראית אחרת:</p>
<ul>
<li><strong>Deploy</strong> הוא merge ל-PR. ה-CI מעדכן את ה-image tag ב-config repo, ואתה מקבל review, approvals ו-audit trail בחינם.</li>
<li><strong>Rollback</strong> הוא <code>git revert</code>.</li>
<li><strong>רואים drift.</strong> אם מישהו הריץ <code>kubectl edit</code> בפרודקשן, ArgoCD מראה OutOfSync, ו-<code>selfHeal</code> מחזיר את המצב.</li>
<li><strong>Disaster recovery</strong> הוא cluster חדש, עם ArgoCD שמופנה ל-repo.</li>
<li><strong>האבטחה</strong> משתפרת, כי ה-CI כבר לא צריך credentials ל-cluster.</li>
</ul>
<p>יש שני כלים מוכרים, ושניהם פרויקטים במעמד CNCF graduated. ל-<strong>ArgoCD</strong> יש UI מעולה, והוא מנהל הרבה clusters (multi-cluster) בעזרת "app of apps" ו-ApplicationSets. <strong>Flux</strong> הוא סט של controllers רזים (GitRepository, Kustomization, HelmRelease) עם image-automation חזק.</p>
<blockquote>⚠️ טיפ לפרודקשן: החזק את קוד האפליקציה ואת קונפיגורציית ה-deploy ב-repos נפרדים, או לפחות ב-paths נפרדים. ואף פעם אל תשים Secrets גלויים ב-repo של GitOps. השתמש ב-External Secrets, Sealed Secrets או SOPS.</blockquote>
<p>עכשיו שאל שוב איזו גרסה רצה בפרודקשן, ולמה יש שם 4 replicas. הגרסה כתובה ב-overlay. אם המספר ב-Git הוא 3, אז ב-cluster יש 3, ומי שרוצה 4 פותח PR ומסביר למה. יש תשובה אחת, ויש לה היסטוריה.</p>
<blockquote>💡 מה לזכור: Helm ממלא חורים, Kustomize מדביק פתקים על המקור, ו-GitOps דואג שה-cluster יעקוב אחרי מה שכתוב. מה שלא נמצא ב-Git לא יחזיק מעמד.</blockquote>
<p>כדי לעבוד עם ArgoCD בפועל, המשך אל <a href="#/lesson/k8s-argocd">השיעור על ArgoCD</a>. אם אתה עומד לכתוב charts, קרא את <a href="#/lesson/k8s-helm-deep">השיעור המעמיק על Helm</a>.</p>`
      }
    }
  ],
  diagram: `dev merges PR -> CI builds image myorg/api:2.5.0 -> pushes to registry
             -> CI opens PR in k8s-config: newTag "2.5.0" -> merged
   [ArgoCD in cluster] --pull every ~3 min / webhook--> Git (desired)
          |  diff vs live cluster (actual)
          '--> sync: kubectl apply (Helm/Kustomize rendered) -> Deployment rollout
   someone kubectl edits prod -> OutOfSync -> selfHeal -> back to Git state`,
  handsOn: [
    { cmd: "helm create mychart && helm template ./mychart | head -60", what: { en: "Scaffold a chart and render it locally to see the YAML Helm would apply.", he: "ליצור שלד של chart ולרנדר אותו מקומית כדי לראות את ה-YAML ש-Helm היה מחיל." } },
    { cmd: "helm upgrade --install shop ./mychart -n shop --create-namespace --set replicaCount=2", what: { en: "Install-or-upgrade a release idempotently (the command CI pipelines use).", he: "להתקין-או-לשדרג release בצורה idempotent (הפקודה ש-CI pipelines משתמשים בה)." } },
    { cmd: "helm get values shop -n shop && helm history shop -n shop", what: { en: "See which values a live release was installed with, and its revisions.", he: "לראות עם אילו values ה-release החי הותקן, ואת ה-revisions שלו." } },
    { cmd: "kubectl kustomize overlays/prod | kubectl diff -f -", what: { en: "Render a Kustomize overlay and diff it against the live cluster before applying.", he: "לרנדר overlay של Kustomize ולעשות diff מול ה-cluster החי לפני שמחילים." } },
    { cmd: "argocd app diff shop-prod && argocd app sync shop-prod", what: { en: "See drift between Git and the cluster, then sync.", he: "לראות drift בין Git ל-cluster, ואז לעשות sync." } }
  ],
  mnemonic: {
    en: "\"Helm fills blanks, Kustomize sticks notes, GitOps reads the binder.\" Push = CI shoves into the cluster; Pull = the cluster fetches from Git.",
    he: "\"Helm ממלא חורים, Kustomize מדביק פתקים, GitOps קורא מהקלסר.\" Push = ה-CI דוחף ל-cluster; Pull = ה-cluster מושך מ-Git."
  },
  pitfalls: [
    { en: "Hotfixing prod with kubectl edit under GitOps with selfHeal: ArgoCD reverts your fix within minutes. Fix it in Git.", he: "לעשות hotfix בפרודקשן עם kubectl edit תחת GitOps עם selfHeal: ArgoCD מחזיר את התיקון שלך תוך דקות. מתקנים ב-Git." },
    { en: "Over-templating: a chart where every field is a value is unreadable and untestable. Template what actually varies.", he: "Over-templating: chart שבו כל שדה הוא value הוא בלתי קריא ובלתי ניתן לבדיקה. עושים template רק למה שבאמת משתנה." },
    { en: "Using --set for important prod values: they're not in Git, so the next upgrade without the flag silently resets them.", he: "להשתמש ב---set לערכים חשובים של prod: הם לא ב-Git, אז ה-upgrade הבא בלי ה-flag מאפס אותם בשקט." },
    { en: "prune: true with a misconfigured path: ArgoCD 'cleans up' resources it thinks are no longer in Git — including ones you needed.", he: "prune: true עם path שגוי: ArgoCD 'מנקה' משאבים שהוא חושב שכבר לא ב-Git – כולל כאלה שהיית צריך." }
  ],
  interview: [
    {
      q: { en: "What is GitOps and what advantages does it have over a CI pipeline running kubectl apply?", he: "מה זה GitOps ומה היתרונות שלו על פני CI pipeline שמריץ kubectl apply?" },
      a: { en: "Git holds the declarative desired state; an in-cluster agent (ArgoCD/Flux) continuously pulls and reconciles it. Benefits: audit trail and PR review for every change, easy rollback via git revert, drift detection/self-healing, easy cluster rebuilds, and CI doesn't need cluster credentials (pull model).", he: "Git מחזיק את ה-desired state הדקלרטיבי; agent בתוך ה-cluster (ArgoCD/Flux) מושך ועושה reconcile כל הזמן. יתרונות: audit trail ו-PR review לכל שינוי, rollback קל עם git revert, זיהוי drift ו-self-healing, בנייה מחדש קלה של cluster, וה-CI לא צריך credentials ל-cluster (מודל pull)." }
    },
    {
      q: { en: "Helm or Kustomize — how do you choose?", he: "Helm או Kustomize – איך בוחרים?" },
      a: { en: "Helm when you distribute or consume reusable, configurable packages (third-party software, an internal platform chart used by many teams) and want release history and hooks. Kustomize when you own the manifests and only need per-environment differences without a template language. Many orgs use Helm for vendors and Kustomize for their own apps, both driven by GitOps.", he: "Helm כשמפיצים או צורכים חבילות שאפשר להגדיר ולעשות בהן שימוש חוזר (תוכנה של צד שלישי, chart פלטפורמה פנימי שהרבה צוותים משתמשים בו) ורוצים היסטוריית releases ו-hooks. Kustomize כשה-manifests שלך ורק צריך הבדלים בין סביבות בלי שפת templates. הרבה ארגונים משתמשים ב-Helm לספקים וב-Kustomize לאפליקציות שלהם, שניהם מונעים ע\"י GitOps." }
    }
  ],
  quiz: [
    {
      q: { en: "Under ArgoCD with selfHeal enabled, an engineer runs kubectl scale deploy api --replicas=10 in prod. Git says 4. What happens?", he: "תחת ArgoCD עם selfHeal, מהנדס מריץ kubectl scale deploy api --replicas=10 בפרודקשן. ב-Git כתוב 4. מה קורה?" },
      options: [
        { en: "10 replicas stay forever", he: "10 replicas נשארים לתמיד" },
        { en: "ArgoCD detects drift and returns it to 4", he: "ArgoCD מזהה drift ומחזיר ל-4" },
        { en: "ArgoCD commits 10 back into Git", he: "ArgoCD עושה commit של 10 בחזרה ל-Git" },
        { en: "The Deployment is deleted and recreated", he: "ה-Deployment נמחק ונוצר מחדש" }
      ],
      answer: 1,
      explain: { en: "Git is the source of truth; selfHeal reconciles live state back to it. (If an HPA owns replicas, leave replicas out of Git or tell Argo to ignore that field.)", he: "Git הוא ה-source of truth; selfHeal מחזיר את המצב החי אליו. (אם HPA מחזיק את ה-replicas, משמיטים replicas מ-Git או אומרים ל-Argo להתעלם מהשדה.)" }
    },
    {
      q: { en: "What is a Helm 'release'?", he: "מה זה 'release' ב-Helm?" },
      options: [
        { en: "A Git tag on the chart repo", he: "Git tag על ה-repo של ה-chart" },
        { en: "A new version of the Docker image", he: "גרסה חדשה של ה-Docker image" },
        { en: "A named, installed instance of a chart in a cluster, with revision history", he: "מופע מותקן עם שם של chart ב-cluster, עם היסטוריית revisions" },
        { en: "The values.yaml file", he: "הקובץ values.yaml" }
      ],
      answer: 2,
      explain: { en: "You can install the same chart many times as different releases (e.g. redis-cache, redis-sessions). Each upgrade/rollback creates a revision.", he: "אפשר להתקין את אותו chart הרבה פעמים כ-releases שונים (למשל redis-cache, redis-sessions). כל upgrade/rollback יוצר revision." }
    },
    {
      q: { en: "Which is the main security benefit of the GitOps pull model?", he: "מה יתרון האבטחה העיקרי של מודל ה-pull ב-GitOps?" },
      options: [
        { en: "CI pipelines no longer need credentials to the cluster", he: "CI pipelines כבר לא צריכים credentials ל-cluster" },
        { en: "Secrets are automatically encrypted in Git", he: "Secrets מוצפנים אוטומטית ב-Git" },
        { en: "Containers run as non-root automatically", he: "קונטיינרים רצים כ-non-root אוטומטית" },
        { en: "It replaces RBAC", he: "זה מחליף את RBAC" }
      ],
      answer: 0,
      explain: { en: "The agent runs inside the cluster and pulls from Git, so no external system holds kube-admin credentials. Secrets still need ESO/Sealed Secrets/SOPS.", he: "ה-agent רץ בתוך ה-cluster ומושך מ-Git, אז שום מערכת חיצונית לא מחזיקה credentials של admin. Secrets עדיין צריכים ESO/Sealed Secrets/SOPS." }
    }
  ],
  related: ["k8s-deployments", "k8s-config", "rel-deployments", "k8s-namespaces-rbac"]
});

// ---------------------------------------------------------------------------
// 13. Debugging playbook
// ---------------------------------------------------------------------------
INFRA.lessons.push({
  id: "k8s-debugging",
  track: "kubernetes",
  order: 13,
  icon: "🔍",
  level: 2,
  minutes: 17,
  title: { en: "The Kubernetes Debugging Playbook", he: "ה-Playbook לדיבאג ב-Kubernetes" },
  tldr: {
    en: "Read the STATUS, then describe → events → logs --previous → exec/port-forward → top; each failure state (CrashLoopBackOff, ImagePullBackOff, Pending, OOMKilled, CreateContainerConfigError) has a known short list of causes.",
    he: "קוראים את ה-STATUS, ואז describe ← events ← logs --previous ← exec/port-forward ← top; לכל מצב כשל (CrashLoopBackOff, ImagePullBackOff, Pending, OOMKilled, CreateContainerConfigError) יש רשימה קצרה וידועה של סיבות."
  },
  intro: {
    en: `<p>"My Pod doesn't work, can you take a look?" The message comes with a screenshot: one line of <code>kubectl get pods</code>, and in it a long word ending with BackOff. Your friend has already deleted the Pod twice. It didn't help.</p>
<p>An experienced engineer isn't faster here because of a better memory. They ask the same few questions, in the same order, and let Kubernetes answer. In this lesson you'll get that order, and then the short list of usual suspects for each status, including the hardest case: everything says Running, and users still get errors. By the end you'll be able to answer that message with "send me the output of two commands".</p>`,
    he: `<p>"ה-Pod שלי לא עובד, אתה יכול להסתכל?" להודעה מצורף צילום מסך: שורה אחת של <code>kubectl get pods</code>, ובה מילה ארוכה שנגמרת ב-BackOff. החבר שלך כבר מחק את ה-Pod פעמיים. זה לא עזר.</p>
<p>מהנדס מנוסה לא מהיר יותר כאן בזכות זיכרון טוב. הוא שואל את אותן שאלות ספורות, באותו סדר, ונותן ל-Kubernetes לענות. בשיעור הזה תקבל את הסדר הזה, ואחריו את הרשימה הקצרה של החשודים הרגילים לכל סטטוס, כולל המקרה הקשה ביותר: הכול במצב Running, והמשתמשים עדיין מקבלים שגיאות. בסוף תוכל לענות להודעה הזאת ב"שלח לי את הפלט של שתי פקודות".</p>`
  },
  analogy: {
    en: "An ER triage nurse. She doesn't start with an MRI; she reads the chart (STATUS), asks what happened (describe/events), checks the patient's last words before collapsing (logs --previous), then examines up close (exec) and takes vitals (top). Each symptom maps to a short list of usual suspects — fever plus rash means you check a known handful first, not the whole medical textbook.",
    he: "אחות טריאז' במיון. היא לא מתחילה מ-MRI; היא קוראת את התיק (STATUS), שואלת מה קרה (describe/events), בודקת מה המטופל אמר רגע לפני שהתמוטט (logs --previous), ואז בודקת מקרוב (exec) ומודדת מדדים (top). כל סימפטום ממופה לרשימה קצרה של חשודים רגילים – חום ופריחה זה כמה דברים ידועים שבודקים קודם, לא כל ספר הרפואה."
  },
  sections: [
    {
      h: { en: "The same seven steps, every time", he: "אותם שבעה צעדים, בכל פעם" },
      body: {
        en: `<p>These are the steps. They go from the general picture to the inside of the container:</p>
<pre>kubectl get pods -o wide                     # 1. STATUS, RESTARTS, NODE
kubectl describe pod POD                     # 2. State/Last State, exit code, Events at the bottom
kubectl get events --sort-by=.lastTimestamp  # 3. timeline of the namespace
kubectl logs POD -c CONTAINER --previous     # 4. logs of the run that crashed
kubectl exec -it POD -- sh                   # 5. look inside (if it stays up)
kubectl port-forward pod/POD 8080:8080       # 6. hit it directly, bypass Service/Ingress
kubectl top pod POD --containers             # 7. live CPU/memory</pre>
<p>You'll rarely need all of them, because about ninety percent of incidents are solved at step 2. In the output of <code>describe</code>, read three things: <strong>State and Last State</strong>, with the reason and exit code; the <strong>Restart Count</strong>; and the <strong>Events</strong> at the bottom, which tell you what Kubernetes tried to do.</p>
<p>The exit code alone often points at the right direction:</p>
<table>
<tr><th>Exit code</th><th>Meaning</th></tr>
<tr><td>0</td><td>Exited normally — but with <code>restartPolicy: Always</code> a finished process looks like a crash loop (did your entrypoint just exit?)</td></tr>
<tr><td>1 / 2</td><td>App error: unhandled exception, bad config, missing env var</td></tr>
<tr><td>126 / 127</td><td>Command not executable / not found (wrong entrypoint, missing binary, Alpine vs glibc)</td></tr>
<tr><td>137</td><td>SIGKILL: OOMKilled, or killed after a failed liveness probe / grace period</td></tr>
<tr><td>143</td><td>SIGTERM: normal graceful termination</td></tr>
</table>
<p>Two rows deserve attention. Exit code 0 is a success, and yet with <code>restartPolicy: Always</code> it can look like a crash loop, because Kubernetes restarts a process that simply finished. And 137 doesn't always mean that memory ran out. It means that something sent SIGKILL, so read the reason next to it.</p>
<blockquote>⚠️ Production tip: events are kept for only about 1 hour by default. If you need to investigate yesterday's incident, ship them to your logging system in advance, with kube-event-exporter, Datadog or a similar tool.</blockquote>
<p>Now that we know where to look, let's start with the word from the screenshot.</p>`,
        he: `<p>אלה הצעדים. הם הולכים מהתמונה הכללית אל תוך הקונטיינר:</p>
<pre>kubectl get pods -o wide                     # 1. STATUS, RESTARTS, NODE
kubectl describe pod POD                     # 2. State/Last State, exit code, Events at the bottom
kubectl get events --sort-by=.lastTimestamp  # 3. timeline of the namespace
kubectl logs POD -c CONTAINER --previous     # 4. logs of the run that crashed
kubectl exec -it POD -- sh                   # 5. look inside (if it stays up)
kubectl port-forward pod/POD 8080:8080       # 6. hit it directly, bypass Service/Ingress
kubectl top pod POD --containers             # 7. live CPU/memory</pre>
<p>לעיתים רחוקות תצטרך את כולם, כי בערך תשעים אחוז מה-incidents נפתרים בשלב 2. בפלט של <code>describe</code> קרא שלושה דברים: <strong>State ו-Last State</strong>, עם ה-reason וה-exit code; את ה-<strong>Restart Count</strong>; ואת ה-<strong>Events</strong> למטה, שמספרים מה Kubernetes ניסה לעשות.</p>
<p>הרבה פעמים ה-exit code לבדו כבר מכוון אותך:</p>
<table>
<tr><th>Exit code</th><th>משמעות</th></tr>
<tr><td>0</td><td>יצא תקין – אבל עם <code>restartPolicy: Always</code> תהליך שסיים נראה כמו crash loop (ה-entrypoint שלך פשוט יצא?)</td></tr>
<tr><td>1 / 2</td><td>שגיאת אפליקציה: exception לא מטופל, config שבור, env var חסר</td></tr>
<tr><td>126 / 127</td><td>פקודה לא ניתנת להרצה / לא נמצאה (entrypoint שגוי, בינארי חסר, Alpine מול glibc)</td></tr>
<tr><td>137</td><td>SIGKILL: OOMKilled, או נהרג אחרי liveness שנכשל / grace period</td></tr>
<tr><td>143</td><td>SIGTERM: סיום מסודר רגיל</td></tr>
</table>
<p>שתי שורות ראויות לתשומת לב. exit code 0 הוא הצלחה, ובכל זאת עם <code>restartPolicy: Always</code> הוא יכול להיראות כמו crash loop, כי Kubernetes מרים מחדש תהליך שפשוט סיים. ו-137 לא תמיד אומר שנגמר הזיכרון. הוא אומר שמשהו שלח SIGKILL, אז קרא את ה-reason שלידו.</p>
<blockquote>⚠️ טיפ לפרודקשן: events נשמרים כברירת מחדל רק כשעה. כדי שתוכל לחקור incident של אתמול, שלח אותם מראש למערכת הלוגים שלך, עם kube-event-exporter, Datadog או כלי דומה.</blockquote>
<p>עכשיו, כשיודעים איפה להסתכל, נתחיל מהמילה שבצילום המסך.</p>`
      }
    },
    {
      h: { en: "The container starts and dies", he: "הקונטיינר עולה ומת" },
      body: {
        en: `<p><strong>CrashLoopBackOff</strong> sounds like an error, but it isn't one. It's the kubelet telling you "this container keeps dying, so I'm waiting longer before each restart": 10s, 20s, 40s, up to 5 minutes. The status says that there is a problem, and not what the problem is.</p>
<p>The real cause is in the <em>previous</em> run. Without <code>--previous</code> you'd see the log of the new container, which has only just started:</p>
<pre>$ kubectl logs api-7d9f-x2k4p --previous
Error: connect ECONNREFUSED 10.96.0.15:5432
    at TCPConnectWrapper.afterConnect ...</pre>
<p>Here the app couldn't reach port 5432, so its database isn't answering, and the app gave up instead of trying again. That's one of the usual suspects. The others are:</p>
<ul>
<li>An environment variable or a setting is missing or wrong.</li>
<li>The command or its arguments are wrong.</li>
<li>A liveness probe fails, and then describe shows "Liveness probe failed" events.</li>
<li>Permissions: the filesystem is read-only, or a non-root user can't write to <code>/app</code>.</li>
<li>The process was a one-shot script, and it exited with 0.</li>
</ul>
<p>With <strong>OOMKilled</strong>, the log usually helps less, because it stops suddenly with no error. The proof is in describe: <code>Last State: Terminated, Reason: OOMKilled, Exit Code: 137</code>. Then look at the memory graph and decide between two stories. If memory climbs steadily until the kill, it's a <em>leak</em>, and you have to fix it. If the container dies at a predictable peak of load, the <em>limit is too small</em>. In that case raise it, and tune the runtime to match: <code>-XX:MaxRAMPercentage</code>, <code>--max-old-space-size</code> or <code>GOMEMLIMIT</code>.</p>
<blockquote>💡 Real world: sometimes the container dies before you can exec into it. <code>kubectl debug POD -it --copy-to=dbg --container=api -- sh</code> creates a copy that runs a shell instead of the app, so you can look around in peace. In a test Deployment, you can set <code>command: ["sleep","infinity"]</code> instead.</blockquote>
<p>In all of these cases the container did run, at least for a moment. What if it never got that far?</p>`,
        he: `<p><strong>CrashLoopBackOff</strong> נשמע כמו שגיאה, אבל הוא לא. זה ה-kubelet שאומר לך "הקונטיינר הזה מת שוב ושוב, אז אני מחכה יותר לפני כל restart": 10s, 20s, 40s, עד 5 דקות. הסטטוס אומר שיש בעיה, ולא מה הבעיה.</p>
<p>הסיבה האמיתית נמצאת בהרצה ה<em>קודמת</em>. בלי <code>--previous</code> היית רואה את הלוג של הקונטיינר החדש, שרק עכשיו עלה:</p>
<pre>$ kubectl logs api-7d9f-x2k4p --previous
Error: connect ECONNREFUSED 10.96.0.15:5432
    at TCPConnectWrapper.afterConnect ...</pre>
<p>כאן האפליקציה לא הצליחה להגיע ל-port 5432, כלומר ה-DB שלה לא עונה, והיא ויתרה במקום לנסות שוב. זה אחד החשודים הרגילים. האחרים הם:</p>
<ul>
<li>משתנה סביבה (env var) או הגדרת config חסרים או שגויים.</li>
<li>ה-command או ה-args שגויים.</li>
<li>ה-liveness probe נכשל, ואז ב-describe רואים events של "Liveness probe failed".</li>
<li>הרשאות: ה-filesystem לקריאה בלבד, או שמשתמש non-root לא יכול לכתוב ל-<code>/app</code>.</li>
<li>התהליך היה סקריפט חד-פעמי, והוא יצא עם 0.</li>
</ul>
<p>ב-<strong>OOMKilled</strong> הלוג בדרך כלל עוזר פחות, כי הוא נקטע בפתאומיות בלי שגיאה. ההוכחה נמצאת ב-describe: <code>Last State: Terminated, Reason: OOMKilled, Exit Code: 137</code>. אחר כך הסתכל על גרף הזיכרון, והחלט בין שני סיפורים. אם הזיכרון עולה בהתמדה עד ה-kill, זאת <em>דליפה</em>, וצריך לתקן אותה. אם הקונטיינר מת בשיא עומס צפוי, <em>ה-limit קטן מדי</em>. במקרה כזה העלה אותו, וכוון את ה-runtime בהתאם: <code>-XX:MaxRAMPercentage</code>, <code>--max-old-space-size</code> או <code>GOMEMLIMIT</code>.</p>
<blockquote>💡 מהשטח: לפעמים הקונטיינר מת לפני שאתה מספיק לעשות לו exec. הפקודה <code>kubectl debug POD -it --copy-to=dbg --container=api -- sh</code> יוצרת עותק שמריץ shell במקום האפליקציה, ואז אפשר לחטט בו בשקט. ב-Deployment לבדיקה אפשר במקום זה להגדיר <code>command: ["sleep","infinity"]</code>.</blockquote>
<p>בכל המקרים האלה הקונטיינר רץ, לפחות לרגע. ומה אם הוא לא הגיע אפילו לזה?</p>`
      }
    },
    {
      h: { en: "The container never starts", he: "הקונטיינר אף פעם לא עולה" },
      body: {
        en: `<p>Before a container runs, Kubernetes has to find a node, prepare the volumes, pull the image and build the configuration. Each stage fails with its own status, so the status tells you how far the Pod got. There are no logs to read here. The answer is in the events, and this table helps you recognize it:</p>
<table>
<tr><th>Status</th><th>What describe/events say</th><th>Usual causes</th></tr>
<tr><td>ErrImagePull → ImagePullBackOff</td><td><code>Failed to pull image ... not found</code> / <code>unauthorized</code> / <code>i/o timeout</code></td><td>Typo in image or tag; tag never pushed (CI failed); private registry without <code>imagePullSecrets</code> or node IAM; Docker Hub rate limit (100 pulls/6h anonymous); arch mismatch (arm64 node, amd64-only image → "no match for platform"); no egress/NAT from nodes</td></tr>
<tr><td>CreateContainerConfigError</td><td><code>configmap "api-config" not found</code> / <code>couldn't find key DB_URL in Secret</code></td><td>Referenced ConfigMap/Secret or key doesn't exist (wrong namespace, not yet synced by ESO, typo)</td></tr>
<tr><td>ContainerCreating (stuck)</td><td><code>FailedMount</code>, <code>Multi-Attach error</code>, CNI errors</td><td>Volume attached elsewhere, CSI driver issues, Pod IPs exhausted in subnet</td></tr>
<tr><td>Pending</td><td><code>FailedScheduling: 0/5 nodes are available: ...</code></td><td>Insufficient CPU/memory (requests), taints, affinity/nodeSelector mismatch, PVC unbound or wrong zone, ResourceQuota exceeded (that one shows on the ReplicaSet, not the Pod!)</td></tr>
</table>
<p>Two of these are easier once you know the words. <code>not found</code> on an image means that the name or the tag is wrong, or that it was never pushed. <code>unauthorized</code> means that the image may well exist, but the node isn't allowed to pull it. And "no match for platform" isn't about permissions at all: the image was built for another CPU architecture.</p>
<p>In the last row there's a trap that deserves a paragraph of its own. Suppose a Deployment shows 0 Pods, and there isn't even one in Pending. You have nothing to describe. In that case the Pods were refused at <em>creation</em>, by a ResourceQuota or an admission webhook, and the message is written one level up. Run <code>kubectl describe rs</code> and read the events of the ReplicaSet.</p>
<p>And then there's the friend who writes "everything is green, and nothing works".</p>`,
        he: `<p>לפני שקונטיינר רץ, Kubernetes צריך למצוא node, להכין את ה-volumes, למשוך את ה-image ולבנות את הקונפיגורציה. כל שלב נכשל עם סטטוס משלו, ולכן הסטטוס אומר לך עד לאן ה-Pod הגיע. אין כאן לוגים לקרוא. התשובה נמצאת ב-events, והטבלה הזאת עוזרת לזהות אותה:</p>
<table>
<tr><th>Status</th><th>מה describe/events אומרים</th><th>סיבות נפוצות</th></tr>
<tr><td>ErrImagePull ← ImagePullBackOff</td><td><code>Failed to pull image ... not found</code> / <code>unauthorized</code> / <code>i/o timeout</code></td><td>טעות הקלדה ב-image או tag; tag שאף פעם לא נדחף (ה-CI נכשל); registry פרטי בלי <code>imagePullSecrets</code> או IAM ל-node; rate limit של Docker Hub (100 pulls ל-6 שעות באנונימי); אי-התאמה בארכיטקטורה (node של arm64, image רק amd64 ← "no match for platform"); אין egress/NAT מה-nodes</td></tr>
<tr><td>CreateContainerConfigError</td><td><code>configmap "api-config" not found</code> / <code>couldn't find key DB_URL in Secret</code></td><td>ConfigMap/Secret או key שמפנים אליו לא קיים (namespace שגוי, ESO עוד לא סנכרן, טעות הקלדה)</td></tr>
<tr><td>ContainerCreating (תקוע)</td><td><code>FailedMount</code>, <code>Multi-Attach error</code>, שגיאות CNI</td><td>Volume מחובר במקום אחר, בעיות ב-CSI driver, נגמרו IPs ל-Pods ב-subnet</td></tr>
<tr><td>Pending</td><td><code>FailedScheduling: 0/5 nodes are available: ...</code></td><td>אין מספיק CPU/זיכרון (requests), taints, אי-התאמה ב-affinity/nodeSelector, PVC לא bound או ב-zone שגוי, חריגה מ-ResourceQuota (את זה רואים על ה-ReplicaSet, לא על ה-Pod!)</td></tr>
</table>
<p>שניים מאלה נהיים קלים כשמכירים את המילים. <code>not found</code> על image אומר שהשם או ה-tag שגויים, או שהוא אף פעם לא נדחף. <code>unauthorized</code> אומר שה-image אולי קיים, אבל ל-node אסור למשוך אותו. ו-"no match for platform" בכלל לא קשור להרשאות: ה-image נבנה לארכיטקטורת CPU אחרת.</p>
<p>בשורה האחרונה יש מלכודת שראויה לפסקה משלה. נניח ש-Deployment מראה 0 Pods, ואין אפילו אחד ב-Pending. אין לך על מה לעשות describe. במקרה כזה ה-Pods נדחו כבר ב<em>יצירה</em>, על ידי ResourceQuota או admission webhook, וההודעה כתובה רמה אחת למעלה. הרץ <code>kubectl describe rs</code> וקרא את ה-events של ה-ReplicaSet.</p>
<p>ואז יש את החבר שכותב "הכול ירוק, ושום דבר לא עובד".</p>`
      }
    },
    {
      h: { en: "Everything is Running, and users see errors", he: "הכול Running, והמשתמשים רואים שגיאות" },
      body: {
        en: `<p>The Pod says <code>Running 1/1</code>, and requests still fail. Now the problem is somewhere on the path between the user and the app. Walk that path from the inside out, and stop at the first thing that's broken:</p>
<ol>
<li><strong>The Pod itself.</strong> Run <code>kubectl port-forward pod/POD 8080:8080</code> and then <code>curl localhost:8080/health</code>. This skips everything else, so if it fails, the problem is the app.</li>
<li><strong>The Service.</strong> Run <code>kubectl get endpointslices -l kubernetes.io/service-name=api</code>. An empty list means that the selector or the readiness is wrong. If it isn't empty, try <code>curl http://api.shop:80</code> from a debug Pod.</li>
<li><strong>DNS.</strong> From the same debug Pod, run <code>nslookup api.shop.svc.cluster.local</code>. If it fails, check the Pods and logs of CoreDNS.</li>
<li><strong>NetworkPolicy.</strong> Is there a default-deny that somebody forgot about?</li>
<li><strong>Ingress.</strong> Run <code>kubectl describe ingress</code> and read the logs of the ingress controller. A 404 means that no rule matched. A 502 or 503 means that the backend has no healthy endpoints.</li>
</ol>
<p>For the debug Pod, use an image that already contains the tools (curl, dig, tcpdump, iperf): <code>kubectl run -it --rm netshoot --image=nicolaka/netshoot -- bash</code>. If you need to look at a Pod that has no shell at all (distroless), attach a temporary container to it: <code>kubectl debug -it POD --image=busybox:1.36 --target=api</code>.</p>
<p>If the app is slow and not broken, change the order. Compare <code>kubectl top pods</code> with the requests and limits, look at the CPU throttling metrics, and then at the <code>RESTARTS</code> column. A number that keeps climbing means hidden OOM kills or liveness kills.</p>
<p>So what do you write to your friend? "Please don't delete it again. Send me <code>kubectl describe pod</code> and <code>kubectl logs --previous</code>." Deleting the Pod fixed nothing, and it erased the evidence both times.</p>
<blockquote>💡 What to remember: get, describe, events, previous logs, exec. The status tells you how far the Pod got, and the events tell you why it stopped. When everything is Running, go from the Pod outwards.</blockquote>
<p>To practise on real failures, continue to <a href="#/lesson/k8s-troubleshooting-playbook">the troubleshooting playbook</a>. If the trail leads to memory or CPU, go back to <a href="#/lesson/k8s-resources">requests and limits</a>.</p>`,
        he: `<p>ה-Pod אומר <code>Running 1/1</code>, והבקשות עדיין נכשלות. עכשיו הבעיה נמצאת איפשהו במסלול שבין המשתמש לאפליקציה. לך במסלול הזה מבפנים החוצה, ועצור בדבר השבור הראשון:</p>
<ol>
<li><strong>ה-Pod עצמו.</strong> הרץ <code>kubectl port-forward pod/POD 8080:8080</code> ואז <code>curl localhost:8080/health</code>. זה מדלג על כל השאר, ולכן אם זה נכשל, הבעיה היא באפליקציה.</li>
<li><strong>ה-Service.</strong> הרץ <code>kubectl get endpointslices -l kubernetes.io/service-name=api</code>. רשימה ריקה אומרת שה-selector או ה-readiness שגויים. אם היא לא ריקה, נסה <code>curl http://api.shop:80</code> מתוך Pod של דיבאג.</li>
<li><strong>DNS.</strong> מאותו Pod של דיבאג, הרץ <code>nslookup api.shop.svc.cluster.local</code>. אם זה נכשל, בדוק את ה-Pods והלוגים של CoreDNS.</li>
<li><strong>NetworkPolicy.</strong> יש default-deny שמישהו שכח ממנו?</li>
<li><strong>Ingress.</strong> הרץ <code>kubectl describe ingress</code> וקרא את הלוגים של ה-ingress controller. שגיאת 404 אומרת שאף חוק לא התאים. 502 או 503 אומרים של-backend אין endpoints בריאים.</li>
</ol>
<p>ל-Pod של הדיבאג, השתמש ב-image שכבר יש בו את הכלים (curl, dig, tcpdump, iperf): <code>kubectl run -it --rm netshoot --image=nicolaka/netshoot -- bash</code>. אם צריך להסתכל על Pod שאין בו shell בכלל (distroless), חבר אליו קונטיינר זמני (ephemeral container): <code>kubectl debug -it POD --image=busybox:1.36 --target=api</code>.</p>
<p>אם האפליקציה איטית ולא שבורה, הסדר משתנה. השווה את <code>kubectl top pods</code> ל-requests ול-limits, הסתכל על המטריקות של CPU throttling, ואז על העמודה <code>RESTARTS</code>. מספר שעולה כל הזמן אומר שיש OOMs נסתרים או liveness kills.</p>
<p>אז מה אתה כותב לחבר? "אל תמחק אותו שוב, בבקשה. שלח לי את <code>kubectl describe pod</code> ואת <code>kubectl logs --previous</code>". המחיקה של ה-Pod לא תיקנה כלום, ובשתי הפעמים היא מחקה את הראיות.</p>
<blockquote>💡 מה לזכור: get, describe, events, הלוגים הקודמים, exec. הסטטוס אומר לך עד לאן ה-Pod הגיע, וה-events אומרים למה הוא נעצר. כשהכול במצב Running, לך מה-Pod החוצה.</blockquote>
<p>כדי להתאמן על תקלות אמיתיות, המשך אל <a href="#/lesson/k8s-troubleshooting-playbook">ה-playbook לפתרון תקלות</a>. אם העקבות מובילים לזיכרון או ל-CPU, חזור אל השיעור על <a href="#/lesson/k8s-resources">requests ו-limits</a>.</p>`
      }
    }
  ],
  diagram: `STATUS                      -> first command                       -> usual fix
 Pending                    -> describe pod (FailedScheduling)      -> requests / taints / affinity / PVC / capacity
 ImagePullBackOff           -> describe pod (Failed to pull)        -> tag, registry auth, arch, rate limit
 CreateContainerConfigError -> describe pod (not found)             -> create ConfigMap/Secret/key
 CrashLoopBackOff           -> logs --previous                      -> config/env, deps, command, liveness
 OOMKilled (137)            -> describe pod (Last State) + metrics  -> fix leak / raise limit / tune runtime
 Running but 5xx            -> endpoints, port-forward, ingress logs-> readiness, selector, NetworkPolicy`,
  handsOn: [
    { cmd: "kubectl get pods -A | grep -vE 'Running|Completed'", what: { en: "Instant list of everything unhealthy across the cluster.", he: "רשימה מיידית של כל מה שלא בריא בכל ה-cluster." } },
    { cmd: "kubectl describe pod POD | sed -n '/State:/,/Restart Count/p;/Events:/,$p'", what: { en: "Just the parts of describe that matter: state, last state, exit code, restarts, events.", he: "רק החלקים של describe שחשובים: state, last state, exit code, restarts, events." } },
    { cmd: "kubectl logs deploy/api --all-containers --previous --tail=100", what: { en: "Last 100 lines of the crashed run from all containers of a Deployment's Pod.", he: "100 השורות האחרונות של ההרצה שקרסה מכל הקונטיינרים של Pod ב-Deployment." } },
    { cmd: "kubectl get events -n shop --sort-by=.lastTimestamp | tail -30", what: { en: "The recent namespace timeline: scheduling, pulls, probe failures, kills.", he: "ציר הזמן האחרון של ה-namespace: scheduling, pulls, כישלונות probes, kills." } },
    { cmd: "kubectl debug -it POD --image=nicolaka/netshoot --target=api", what: { en: "Attach an ephemeral debug container with network tools to a running (even distroless) Pod.", he: "לחבר ephemeral container לדיבאג עם כלי רשת ל-Pod שרץ (גם distroless)." } }
  ],
  mnemonic: {
    en: "\"Get, Describe, Events, Logs-Previous, Exec\" — \"Good Doctors Examine Last Evidence.\" And the exit-code trio: 1 = app, 137 = killed, 143 = asked nicely.",
    he: "\"Get, Describe, Events, Logs-Previous, Exec\" – \"גם דוקטור אמיתי לא מנחש\" (Get, Describe, Events, Logs, Exec). ושלישיית ה-exit codes: 1 = האפליקציה, 137 = נרצח, 143 = ביקשו יפה."
  },
  pitfalls: [
    { en: "Reading kubectl logs without --previous on a CrashLoopBackOff: you see the fresh run's empty startup, not the crash.", he: "לקרוא kubectl logs בלי --previous על CrashLoopBackOff: רואים את העלייה הריקה של ההרצה החדשה, לא את הקריסה." },
    { en: "Deleting the Pod as the first move: it 'fixes' nothing, and you lose the evidence (last state, events tied to that Pod).", he: "למחוק את ה-Pod כצעד ראשון: זה לא 'מתקן' כלום, ומאבדים את הראיות (last state, events של ה-Pod הזה)." },
    { en: "Looking only at Pods when a Deployment has zero Pods — the error (quota, webhook denial) is on the ReplicaSet events.", he: "להסתכל רק על Pods כשל-Deployment יש אפס Pods – השגיאה (quota, דחייה של webhook) נמצאת ב-events של ה-ReplicaSet." },
    { en: "Assuming exit 137 always means OOM: it also happens when kubelet kills a container after a failed liveness probe or an expired grace period. Check the Reason field.", he: "להניח ש-exit 137 תמיד אומר OOM: זה קורה גם כשה-kubelet הורג קונטיינר אחרי liveness שנכשל או grace period שנגמר. לבדוק את שדה ה-Reason." }
  ],
  interview: [
    {
      q: { en: "A Pod is in CrashLoopBackOff. Walk me through your debugging.", he: "Pod ב-CrashLoopBackOff. תסביר איך היית מדבג." },
      a: { en: "kubectl describe pod for Last State reason and exit code plus events (OOMKilled? liveness failures?). kubectl logs --previous for the crashed run's output. Then correlate: exit 1 with a config error → check env/ConfigMap/Secret; 127 → wrong command/image; 137 OOMKilled → memory; liveness events → probe config. If it dies too fast, use kubectl debug --copy-to with a shell, and check recent changes (rollout history, config commits).", he: "kubectl describe pod בשביל ה-reason וה-exit code של ה-Last State ועוד events (OOMKilled? כישלונות liveness?). kubectl logs --previous בשביל הפלט של ההרצה שקרסה. ואז לקשר: exit 1 עם שגיאת config ← לבדוק env/ConfigMap/Secret; 127 ← command/image שגוי; 137 OOMKilled ← זיכרון; events של liveness ← הגדרות probe. אם הוא מת מהר מדי – kubectl debug --copy-to עם shell, ולבדוק שינויים אחרונים (rollout history, commits של config)." }
    },
    {
      q: { en: "Users get 503s from the Ingress, but all Pods show Running. Where do you look?", he: "משתמשים מקבלים 503 מה-Ingress, אבל כל ה-Pods ב-Running. איפה מסתכלים?" },
      a: { en: "Running isn't Ready: check READY column and readiness probe events. Then the Service's EndpointSlices — empty means selector mismatch or no Ready Pods. Verify targetPort matches the container port, port-forward to a Pod to test the app directly, check NetworkPolicies between the ingress controller namespace and the app, and read the ingress controller logs for upstream errors.", he: "Running זה לא Ready: לבדוק את עמודת READY ו-events של readiness. אחר כך את ה-EndpointSlices של ה-Service – ריק אומר selector לא תואם או אין Pods שהם Ready. לוודא ש-targetPort תואם ל-port של הקונטיינר, port-forward ל-Pod כדי לבדוק את האפליקציה ישירות, לבדוק NetworkPolicies בין ה-namespace של ה-ingress controller לאפליקציה, ולקרוא את הלוגים של ה-ingress controller בשביל שגיאות upstream." }
    }
  ],
  quiz: [
    {
      q: { en: "A Pod shows CreateContainerConfigError. What's the most likely cause?", he: "Pod מראה CreateContainerConfigError. מה הסיבה הסבירה?" },
      options: [
        { en: "The image doesn't exist in the registry", he: "ה-image לא קיים ב-registry" },
        { en: "The container ran out of memory", he: "לקונטיינר נגמר הזיכרון" },
        { en: "No node has enough CPU", he: "לאף node אין מספיק CPU" },
        { en: "A referenced ConfigMap/Secret (or a key in it) doesn't exist", he: "ConfigMap/Secret שמפנים אליו (או key בתוכו) לא קיים" }
      ],
      answer: 3,
      explain: { en: "kubelet can't build the container's env/volumes. Missing image → ImagePullBackOff; memory → OOMKilled; CPU → Pending.", he: "ה-kubelet לא מצליח לבנות את ה-env/volumes של הקונטיינר. image חסר ← ImagePullBackOff; זיכרון ← OOMKilled; CPU ← Pending." }
    },
    {
      q: { en: "kubectl logs on a CrashLoopBackOff Pod shows only 'Starting server...'. What should you run next?", he: "kubectl logs על Pod ב-CrashLoopBackOff מראה רק 'Starting server...'. מה מריצים עכשיו?" },
      options: [
        { en: "kubectl logs POD --previous", he: "kubectl logs POD --previous" },
        { en: "kubectl delete pod POD", he: "kubectl delete pod POD" },
        { en: "kubectl rollout restart", he: "kubectl rollout restart" },
        { en: "kubectl top node", he: "kubectl top node" }
      ],
      answer: 0,
      explain: { en: "The current container just started again; the crash output is in the previous container instance. (Also check describe for OOMKilled, since an OOM leaves no log line.)", he: "הקונטיינר הנוכחי בדיוק עלה מחדש; הפלט של הקריסה נמצא במופע הקודם. (וגם לבדוק describe בשביל OOMKilled, כי OOM לא משאיר שורת לוג.)" }
    },
    {
      q: { en: "Pods on new arm64 nodes show ImagePullBackOff with 'no match for platform in manifest', while amd64 nodes are fine. Fix?", he: "Pods על nodes חדשים של arm64 מראים ImagePullBackOff עם 'no match for platform in manifest', ו-nodes של amd64 בסדר. התיקון?" },
      options: [
        { en: "Add imagePullSecrets", he: "להוסיף imagePullSecrets" },
        { en: "Raise the memory limit", he: "להעלות את ה-memory limit" },
        { en: "Build a multi-arch image (docker buildx --platform linux/amd64,linux/arm64) or pin the Pods to amd64 nodes", he: "לבנות image מרובה ארכיטקטורות (docker buildx --platform linux/amd64,linux/arm64) או לנעוץ את ה-Pods ל-nodes של amd64" },
        { en: "Switch to the :latest tag", he: "לעבור ל-tag :latest" }
      ],
      answer: 2,
      explain: { en: "The image manifest only contains amd64. Publish a multi-arch manifest, or use nodeSelector kubernetes.io/arch: amd64 meanwhile.", he: "ה-manifest של ה-image מכיל רק amd64. לפרסם manifest מרובה ארכיטקטורות, או בינתיים להשתמש ב-nodeSelector kubernetes.io/arch: amd64." }
    },
    {
      q: { en: "A Deployment shows 0/3 ready and there are no Pods at all. Where's the error most likely visible?", he: "Deployment מראה 0/3 ready ואין בכלל Pods. איפה השגיאה כנראה מופיעה?" },
      options: [
        { en: "In the container logs", he: "בלוגים של הקונטיינר" },
        { en: "In the ReplicaSet's events (e.g. exceeded ResourceQuota or admission denial)", he: "ב-events של ה-ReplicaSet (למשל חריגה מ-ResourceQuota או דחייה של admission)" },
        { en: "In CoreDNS logs", he: "בלוגים של CoreDNS" },
        { en: "In the node's kubelet logs", he: "בלוגים של ה-kubelet ב-node" }
      ],
      answer: 1,
      explain: { en: "If Pods are rejected at creation, there is no Pod or container to inspect. The ReplicaSet controller records FailedCreate events: kubectl describe rs.", he: "אם Pods נדחים כבר ביצירה, אין Pod או קונטיינר לבדוק. ה-ReplicaSet controller רושם events של FailedCreate: kubectl describe rs." }
    }
  ],
  playground: "terminal",
  related: ["k8s-pods", "k8s-resources", "k8s-probes", "k8s-services", "k8s-scheduling"]
});

// ---------------------------------------------------------------------------
// Glossary
// ---------------------------------------------------------------------------
[
  ["Control plane", "The cluster's brain: api-server, etcd, scheduler and controller-manager, which store desired state and drive reconciliation.", "המוח של ה-cluster: api-server, etcd, scheduler ו-controller-manager, ששומרים את ה-desired state ומניעים את ה-reconciliation.", "k8s-architecture"],
  ["kube-apiserver", "The REST front door of Kubernetes; authenticates, authorizes, admits and persists every change, and is the only component that talks to etcd.", "דלת הכניסה (REST) של Kubernetes; מאמת, מאשר, מריץ admission ושומר כל שינוי, והרכיב היחיד שמדבר עם etcd.", "k8s-architecture"],
  ["etcd", "Raft-based distributed key-value store holding the entire cluster state; run 3 or 5 members and back it up.", "Key-value store מבוזר מבוסס Raft שמחזיק את כל ה-state של ה-cluster; מריצים 3 או 5 members ומגבים אותו.", "k8s-architecture"],
  ["kubelet", "The agent on each node that runs the Pods assigned to it via the container runtime, executes probes and reports status.", "ה-agent בכל node שמריץ את ה-Pods שמשויכים אליו דרך ה-container runtime, מריץ probes ומדווח status.", "k8s-architecture"],
  ["Reconciliation loop", "A controller's endless cycle of comparing desired state (spec) to actual state (status) and acting to close the gap.", "הלולאה האינסופית של controller שמשווה בין desired state (spec) ל-actual state (status) ופועלת לסגור את הפער.", "k8s-architecture"],
  ["Pod", "The smallest deployable unit: one or more containers sharing a network namespace (one IP) and volumes.", "היחידה הקטנה ביותר שאפשר לפרוס: קונטיינר אחד או יותר שחולקים network namespace (IP אחד) ו-volumes.", "k8s-pods"],
  ["Sidecar", "A helper container running alongside the main app in the same Pod, e.g. a proxy or log shipper.", "קונטיינר עזר שרץ לצד האפליקציה הראשית באותו Pod, למשל proxy או log shipper.", "k8s-pods"],
  ["Deployment", "Controller for stateless apps that manages ReplicaSets to provide rolling updates and rollbacks.", "Controller לאפליקציות stateless שמנהל ReplicaSets כדי לספק rolling updates ו-rollbacks.", "k8s-deployments"],
  ["Service", "A stable virtual IP and DNS name that load-balances to the Ready Pods selected by labels.", "IP וירטואלי ושם DNS יציבים שמאזנים עומס בין ה-Pods שהם Ready ונבחרים לפי labels.", "k8s-services"],
  ["Ingress", "L7 HTTP(S) routing rules (host/path, TLS) to Services, implemented by an ingress controller.", "חוקי ניתוב HTTP(S) ב-L7 (host/path, TLS) ל-Services, שממומשים ע\"י ingress controller.", "k8s-services"],
  ["ConfigMap", "A namespaced object holding non-sensitive key-value config, consumed as env vars or mounted files (max 1 MiB).", "אובייקט ברמת namespace שמחזיק קונפיגורציה לא רגישה כ-key-value, נצרך כ-env vars או קבצים ב-mount (עד 1 MiB).", "k8s-config"],
  ["Secret", "Object for sensitive data, stored base64-encoded (not encrypted by default); protect with RBAC and encryption at rest.", "אובייקט למידע רגיש, נשמר מקודד ב-base64 (לא מוצפן כברירת מחדל); מגינים עליו עם RBAC ו-encryption at rest.", "k8s-config"],
  ["Requests / Limits", "Requests reserve resources for scheduling; limits cap usage at runtime (CPU throttled, memory OOMKilled).", "Requests שומרים משאבים לצורך scheduling; limits מגבילים שימוש בזמן ריצה (CPU עובר throttling, זיכרון מקבל OOMKill).", "k8s-resources"],
  ["OOMKilled", "Container terminated by the kernel for exceeding its memory limit; exit code 137.", "קונטיינר שנהרג ע\"י ה-kernel כי חרג מה-memory limit; exit code 137.", "k8s-resources"],
  ["QoS class", "Guaranteed, Burstable or BestEffort, derived from requests/limits; decides eviction order under node pressure.", "Guaranteed, Burstable או BestEffort, נגזר מ-requests/limits; קובע את סדר ה-eviction כשה-node בלחץ.", "k8s-resources"],
  ["Taint / Toleration", "A taint on a node repels Pods; a toleration on a Pod allows (but doesn't attract) it onto that node.", "Taint על node דוחה Pods; toleration על Pod מרשה לו (אבל לא מושך אותו) להיכנס ל-node.", "k8s-scheduling"],
  ["PodDisruptionBudget", "Limits how many Pods of an app can be voluntarily evicted at once (drains, upgrades), e.g. minAvailable: 2.", "מגביל כמה Pods של אפליקציה אפשר לפנות מרצון בבת אחת (drains, שדרוגים), למשל minAvailable: 2.", "k8s-scheduling"],
  ["HPA", "Horizontal Pod Autoscaler: sets replicas = ceil(current × currentMetric / target), e.g. on CPU % of request.", "Horizontal Pod Autoscaler: קובע replicas = ceil(current × currentMetric / target), למשל לפי אחוז CPU מה-request.", "k8s-autoscaling"],
  ["Karpenter", "A node autoscaler that launches right-sized instances directly for Pending Pods and consolidates underused nodes.", "Node autoscaler שמקים instances בגודל המתאים ישירות ל-Pods ב-Pending ומאחד nodes מנוצלים חלקית.", "k8s-autoscaling"],
  ["KEDA", "Event-driven autoscaler that scales workloads (even to zero) on external signals like queue length or consumer lag.", "Autoscaler מבוסס events שעושה scale ל-workloads (גם לאפס) לפי סיגנלים חיצוניים כמו אורך תור או consumer lag.", "k8s-autoscaling"],
  ["Readiness probe", "Health check that decides whether a Pod receives traffic; failing removes it from Service endpoints without restarting.", "בדיקת בריאות שמחליטה אם Pod מקבל תעבורה; כישלון מוציא אותו מה-endpoints של ה-Service בלי restart.", "k8s-probes"],
  ["Liveness probe", "Health check that restarts a container when it fails; should check only the process itself, never dependencies.", "בדיקת בריאות שעושה restart לקונטיינר כשהיא נכשלת; צריכה לבדוק רק את התהליך עצמו, אף פעם לא תלויות.", "k8s-probes"],
  ["PersistentVolumeClaim", "A namespaced request for storage (size, access mode, StorageClass) that binds to a PersistentVolume.", "בקשה ל-storage ברמת namespace (גודל, access mode, StorageClass) שנקשרת ל-PersistentVolume.", "k8s-storage"],
  ["StatefulSet", "Controller giving each replica a stable name, stable DNS and its own persistent volume, with ordered rollout.", "Controller שנותן לכל replica שם יציב, DNS יציב ו-volume קבוע משלו, עם rollout מסודר.", "k8s-storage"],
  ["RBAC", "Role-Based Access Control: Roles/ClusterRoles define verbs on resources; (Cluster)RoleBindings grant them to users, groups or ServiceAccounts.", "Role-Based Access Control: Roles/ClusterRoles מגדירים verbs על resources; (Cluster)RoleBindings מעניקים אותם ל-users, groups או ServiceAccounts.", "k8s-namespaces-rbac"],
  ["NetworkPolicy", "L3/L4 firewall rules for Pods, enforced by the CNI; without any, all Pods can reach all Pods.", "חוקי firewall ב-L3/L4 ל-Pods, נאכפים ע\"י ה-CNI; בלעדיהם, כל Pod מגיע לכל Pod.", "k8s-namespaces-rbac"],
  ["Helm", "Kubernetes package manager: templated charts installed as versioned releases with upgrade and rollback.", "Package manager ל-Kubernetes: charts עם templates שמותקנים כ-releases עם גרסאות, upgrade ו-rollback.", "k8s-helm-gitops"],
  ["GitOps", "Operating model where Git holds desired state and an in-cluster agent (ArgoCD/Flux) continuously pulls and reconciles it.", "מודל עבודה שבו Git מחזיק את ה-desired state ו-agent בתוך ה-cluster (ArgoCD/Flux) מושך ועושה לו reconcile כל הזמן.", "k8s-helm-gitops"],
  ["CrashLoopBackOff", "Status meaning a container keeps exiting and kubelet is backing off restarts (up to 5 min); check logs --previous.", "סטטוס שאומר שקונטיינר יוצא שוב ושוב וה-kubelet מרווח את ה-restarts (עד 5 דקות); בודקים logs --previous.", "k8s-debugging"],
  ["ImagePullBackOff", "Status meaning the image can't be pulled (wrong tag, auth, rate limit, architecture) and kubelet is backing off retries.", "סטטוס שאומר שאי אפשר למשוך את ה-image (tag שגוי, auth, rate limit, ארכיטקטורה) וה-kubelet מרווח את הניסיונות.", "k8s-debugging"]
].forEach(function (g) {
  INFRA.glossary.push({ term: g[0], track: "kubernetes", def: { en: g[1], he: g[2] }, lesson: g[3] });
});
