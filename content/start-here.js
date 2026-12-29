/* Getting started: the 7-day starter path, and the lessons written for it (home lab, YAML, reproducible dev environments). */
window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };
INFRA.paths = INFRA.paths || [];
(() => {
  const t = (en, he) => ({ en, he });
  const q = (question, options, answer, explain) => ({ q: question, options, answer, explain });

  /* ---------- the 7-day starter ---------- */
  const day = (title, intro, lesson, why, practice) => ({ title, intro, steps: [{ lesson, why }], practice });
  INFRA.paths.unshift({
    id: "first-week", icon: "🚀", color: "#006b4a",
    title: t("Your First Week: 7 Days, 7 Small Wins", "השבוע הראשון שלך: 7 ימים, 7 הצלחות קטנות"),
    blurb: t("One short lesson a day and one thing to do with your hands. By day 7 you have run a container, broken a Kubernetes cluster on your own computer and handled a first incident.",
      "שיעור קצר אחד ביום ודבר אחד לעשות בידיים. ביום השביעי כבר הרצת קונטיינר, שברת cluster של Kubernetes על המחשב שלך וטיפלת בתקלה ראשונה."),
    audience: t("Anyone who doesn't know where to begin, or who stopped and wants to get back into it. No experience needed.", "כל מי שלא יודע מאיפה להתחיל, או שהפסיק ורוצה לחזור. לא צריך ניסיון."),
    stages: [
      day(t("Day 1 · Put an app in a box", "יום 1 · לשים אפליקציה בקופסה"),
        t("Start with the idea that most modern systems are built on. You'll see a result in the first quarter of an hour.", "מתחילים מהרעיון שרוב המערכות המודרניות בנויות עליו. תראה תוצאה כבר ברבע השעה הראשון."),
        "docker-why", t("Why a container ends the sentence \"but it works on my machine\".", "למה קונטיינר מסיים את המשפט \"אבל אצלי זה עובד\"."),
        { href: "#/labs/docker-first-container", label: t("Run your first container", "להריץ קונטיינר ראשון") }),
      day(t("Day 2 · What the machine is busy with", "יום 2 · במה המכונה עסוקה"),
        t("Every container runs on a real processor in the end. Today you learn to read whether it is tired.", "כל קונטיינר רץ בסוף על מעבד אמיתי. היום תלמד לקרוא אם הוא עייף."),
        "cpu", t("CPU is the first graph on every dashboard, and it's often misread.", "ה-CPU הוא הגרף הראשון בכל dashboard, והרבה פעמים קוראים אותו לא נכון."),
        { href: "#/play/resources", label: t("Play with CPU and memory limits", "לשחק עם מגבלות של CPU וזיכרון") }),
      day(t("Day 3 · Find your way in Linux", "יום 3 · להתמצא ב-Linux"),
        t("Most servers have no mouse and no windows. After today, a black screen is only a room you know.", "ברוב השרתים אין עכבר ואין חלונות. אחרי היום, מסך שחור הוא סתם חדר שאתה מכיר."),
        "linux-files-navigation", t("Where logs, settings and programs live on every Linux server.", "איפה נמצאים הלוגים, ההגדרות והתוכנות בכל שרת Linux."),
        { href: "#/play/terminal", label: t("Practise in a safe terminal", "לתרגל בטרמינל בטוח") }),
      day(t("Day 4 · How a name becomes an address", "יום 4 · איך שם הופך לכתובת"),
        t("Machines find each other by asking. When the asking breaks, everything looks broken.", "מכונות מוצאות זו את זו על ידי שאלה. כשהשאלה נשברת, הכול נראה שבור."),
        "net-dns", t("DNS sits in front of nearly every request, and behind many outages.", "ה-DNS עומד לפני כמעט כל בקשה, ומאחורי הרבה תקלות."),
        { href: "#/labs/net-dns-resolv", label: t("Fix a server that can't find the API", "לתקן שרת שלא מוצא את ה-API") }),
      day(t("Day 5 · Read the language of settings", "יום 5 · לקרוא את השפה של ההגדרות"),
        t("Tomorrow you'll write a file that describes a running system. Today you learn the format, and the traps in it.", "מחר תכתוב קובץ שמתאר מערכת רצה. היום תלמד את הפורמט ואת המלכודות שבו."),
        "yaml-for-infra", t("Kubernetes, Compose and most CI tools are all written in YAML.", "Kubernetes, Compose ורוב כלי ה-CI נכתבים ב-YAML."),
        { href: "#/dojo", label: t("Try a first kata in the Dojo", "לנסות תרגיל ראשון ב-Dojo") }),
      day(t("Day 6 · A cluster on your own computer", "יום 6 · cluster על המחשב שלך"),
        t("The big day: a real Kubernetes, free, on your computer. You'll break it on purpose and watch it recover.", "היום הגדול: Kubernetes אמיתי, בחינם, על המחשב שלך. תשבור אותו בכוונה ותראה אותו מתאושש."),
        "home-lab-first-evening", t("From here on, every lesson can be tried on something you own.", "מכאן והלאה אפשר לנסות כל שיעור על משהו ששייך לך."),
        { href: "#/labs/k8s-first-pod", label: t("No Docker? Do it in the browser lab", "אין Docker? אפשר בלאב בדפדפן") }),
      day(t("Day 7 · Know that it's broken, and fix it", "יום 7 · לדעת שמשהו שבור, ולתקן"),
        t("The last skill of the week: seeing what a system does while you're not looking. Then take your first shift.", "המיומנות האחרונה של השבוע: לראות מה מערכת עושה כשאתה לא מסתכל. ואז לקחת משמרת ראשונה."),
        "obs-intro", t("Metrics, logs and traces: what each of them can tell you.", "Metrics, לוגים ו-traces: מה כל אחד מהם יכול לספר לך."),
        { href: "#/oncall/bad-deploy", label: t("Take your first on-call shift", "לקחת משמרת on-call ראשונה") })
    ]
  });

  /* ---------- home lab ---------- */
  INFRA.lessons.push({
    id: "home-lab-first-evening", track: "containers", order: 25, icon: "🏠", level: 1, minutes: 14,
    title: t("Your Home Lab: a Real Cluster in One Evening", "המעבדה הביתית שלך: cluster אמיתי בערב אחד"),
    tldr: t("With Docker and one small tool called kind you can run a real Kubernetes cluster on your own computer, for free. Then you can break it on purpose, watch it recover, and delete it all with one command.",
      "עם Docker וכלי קטן אחד בשם kind אפשר להריץ cluster אמיתי של Kubernetes על המחשב שלך, בחינם. אחר כך אפשר לשבור אותו בכוונה, לראות אותו מתאושש, ולמחוק הכול בפקודה אחת."),
    intro: t(`<p>You've read about Pods for a week. You can explain what a Deployment does. Then somebody asks "so what happens if you delete one?", and you answer with what you read, not with what you saw.</p>
<p>Reading about infrastructure is a bit like reading about swimming. What helps is a small place of your own, where mistakes are free. In this lesson we'll build one in an evening: a real cluster on your computer, an app inside it, and two failures that you cause yourself.</p>`,
      `<p>שבוע שלם קראת על Pods. אתה יודע להסביר מה Deployment עושה. ואז מישהו שואל "אז מה קורה אם מוחקים אחד?", ואתה עונה לפי מה שקראת, לא לפי מה שראית.</p>
<p>לקרוא על תשתיות זה קצת כמו לקרוא על שחייה. מה שעוזר הוא מקום קטן משלך, שבו טעויות לא עולות כלום. בשיעור הזה נבנה מקום כזה בערב אחד: cluster אמיתי על המחשב שלך, אפליקציה בתוכו, ושתי תקלות שתגרום להן בעצמך.</p>`),
    analogy: t("A flight simulator. The cockpit, the instruments and the rules are the real ones, but when you crash you press reset. Pilots don't use it because it's easy. They use it so that the first engine failure of their life won't be the one with passengers on board.",
      "סימולטור טיסה. תא הטייס, המכשירים והחוקים הם האמיתיים, אבל כשמתרסקים לוחצים על reset. טייסים לא משתמשים בו כי הוא קל. הם משתמשים בו כדי שכשל המנוע הראשון בחייהם לא יקרה עם נוסעים על הסיפון."),
    sections: [
      { h: t("What you need, and what you don't", "מה צריך, ומה לא"),
        body: t(`<p>You don't need a cloud account, a credit card or an old server from eBay. You need a computer with about 8 GB of memory, and three programs:</p>
<ul>
<li><strong>Docker</strong> runs containers. On Windows and Mac, install Docker Desktop.</li>
<li><strong>kubectl</strong> is the command that talks to Kubernetes. Docker Desktop already brings it.</li>
<li><strong>kind</strong> is short for "Kubernetes in Docker". It starts a container and turns it into a Kubernetes node.</li>
</ul>
<p>The last one is the trick that makes this possible. In a company, a node is a server. Here a node is a container that behaves like a server. The Kubernetes inside it is the real thing, so what you learn is true at work too.</p>
<pre># Windows
winget install Kubernetes.kind
# Mac
brew install kind

docker version     # must show a Server part, not only a Client
kind version</pre>
<p>If <code>docker version</code> shows only the client, Docker is installed but not running. Start Docker Desktop and try again. That's the most common problem of the evening, and it's already behind you.</p>`,
          `<p>לא צריך חשבון ענן, כרטיס אשראי או שרת ישן מ-eBay. צריך מחשב עם 8 GB זיכרון בערך, ושלוש תוכנות:</p>
<ul>
<li><strong>Docker</strong> מריץ קונטיינרים. ב-Windows וב-Mac מתקינים Docker Desktop.</li>
<li><strong>kubectl</strong> היא הפקודה שמדברת עם Kubernetes. היא כבר מגיעה עם Docker Desktop.</li>
<li><strong>kind</strong> הוא קיצור של "Kubernetes in Docker". הוא מפעיל קונטיינר והופך אותו ל-node של Kubernetes.</li>
</ul>
<p>הכלי האחרון הוא הטריק שמאפשר את כל זה. בחברה, node הוא שרת. כאן node הוא קונטיינר שמתנהג כמו שרת. ה-Kubernetes שבתוכו הוא הדבר האמיתי, ולכן מה שתלמד נכון גם בעבודה.</p>
<pre># Windows
winget install Kubernetes.kind
# Mac
brew install kind

docker version     # must show a Server part, not only a Client
kind version</pre>
<p>אם <code>docker version</code> מראה רק את ה-client, אז Docker מותקן אבל לא רץ. הפעל את Docker Desktop ונסה שוב. זו הבעיה הכי נפוצה של הערב, והיא כבר מאחוריך.</p>`) },
      { h: t("One file, one command, one cluster", "קובץ אחד, פקודה אחת, cluster אחד"),
        body: t(`<p>The cluster will live inside a container, so your browser can't reach it unless we open a door. We ask for that door in a small file. Create a folder, and save this in it as <code>kind.yaml</code>:</p>
<pre>kind: Cluster
apiVersion: kind.x-k8s.io/v1alpha4
nodes:
  - role: control-plane
    extraPortMappings:
      - containerPort: 30080      # the door on the node
        hostPort: 8080            # the door on your computer
        listenAddress: "127.0.0.1"</pre>
<p>Port 30080 on the node will answer on port 8080 of your computer, and the last line keeps it private to you. Now create the cluster:</p>
<pre>$ kind create cluster --name lab --config kind.yaml --wait 120s
 ✓ Starting control-plane 🕹️
 ✓ Installing CNI 🔌
 ✓ Installing StorageClass 💾
 • Ready after 15s 💚
Set kubectl context to "kind-lab"

$ kubectl get nodes
NAME                STATUS   ROLES           AGE   VERSION
lab-control-plane   Ready    control-plane   26s   v1.37.0</pre>
<p>It took about a minute when we ran it, most of it for the first download. One line matters more than the others: <em>Set kubectl context to "kind-lab"</em>. From now on kubectl talks to this cluster. When you have a cluster at work as well, check <code>kubectl config current-context</code> before you delete anything.</p>
<p>You have a cluster, and it's empty. Let's give it something to look after.</p>`,
          `<p>ה-cluster יחיה בתוך קונטיינר, ולכן הדפדפן שלך לא יגיע אליו אם לא נפתח דלת. את הדלת מבקשים בקובץ קטן. צור תיקייה, ושמור בה את זה בשם <code>kind.yaml</code>:</p>
<pre>kind: Cluster
apiVersion: kind.x-k8s.io/v1alpha4
nodes:
  - role: control-plane
    extraPortMappings:
      - containerPort: 30080      # the door on the node
        hostPort: 8080            # the door on your computer
        listenAddress: "127.0.0.1"</pre>
<p>פורט 30080 של ה-node יענה בפורט 8080 של המחשב שלך, והשורה האחרונה דואגת שרק אתה תגיע אליו. עכשיו יוצרים את ה-cluster:</p>
<pre>$ kind create cluster --name lab --config kind.yaml --wait 120s
 ✓ Starting control-plane 🕹️
 ✓ Installing CNI 🔌
 ✓ Installing StorageClass 💾
 • Ready after 15s 💚
Set kubectl context to "kind-lab"

$ kubectl get nodes
NAME                STATUS   ROLES           AGE   VERSION
lab-control-plane   Ready    control-plane   26s   v1.37.0</pre>
<p>כשהרצנו את זה, זה לקח דקה בערך, ורוב הזמן הלך על ההורדה הראשונה. שורה אחת חשובה מהאחרות: <em>Set kubectl context to "kind-lab"</em>. מעכשיו kubectl מדבר עם ה-cluster הזה. כשיהיה לך cluster גם בעבודה, בדוק <code>kubectl config current-context</code> לפני שאתה מוחק משהו.</p>
<p>יש לך cluster, והוא ריק. בוא ניתן לו משהו לטפל בו.</p>`) },
      { h: t("Put an app in it and open it in the browser", "להכניס אפליקציה ולפתוח אותה בדפדפן"),
        body: t(`<p>We'll ask for two copies of a web server, and for one stable address in front of them. Save this as <code>hello.yaml</code>. Look for the number 30080, it's the door from the previous file:</p>
<pre>apiVersion: apps/v1
kind: Deployment
metadata:
  name: hello
spec:
  replicas: 2                 # two copies, always
  selector:
    matchLabels: { app: hello }
  template:
    metadata:
      labels: { app: hello }
    spec:
      containers:
        - name: web
          image: nginx:1.30-alpine
          ports: [{ containerPort: 80 }]
---
apiVersion: v1
kind: Service
metadata:
  name: hello
spec:
  type: NodePort
  selector: { app: hello }
  ports:
    - port: 80
      nodePort: 30080</pre>
<pre>$ kubectl apply -f hello.yaml
deployment.apps/hello created
service/hello created

$ kubectl get pods
NAME                     READY   STATUS    RESTARTS   AGE
hello-5945bf4f6f-2g252   1/1     Running   0          7s
hello-5945bf4f6f-5bhsp   1/1     Running   0          7s</pre>
<p>Open <code>http://localhost:8080</code>. The nginx welcome page came from your computer, through the node's door, to the Service, to one of two Pods. That is the same route a request takes in a company, only shorter.</p>
<p>Notice what you didn't write: you never said "start a container". You described what should exist, and Kubernetes made it so. The next section shows why this matters.</p>`,
          `<p>נבקש שני עותקים של שרת web, וכתובת קבועה אחת לפניהם. שמור את זה בשם <code>hello.yaml</code>. חפש את המספר 30080, זו הדלת מהקובץ הקודם:</p>
<pre>apiVersion: apps/v1
kind: Deployment
metadata:
  name: hello
spec:
  replicas: 2                 # two copies, always
  selector:
    matchLabels: { app: hello }
  template:
    metadata:
      labels: { app: hello }
    spec:
      containers:
        - name: web
          image: nginx:1.30-alpine
          ports: [{ containerPort: 80 }]
---
apiVersion: v1
kind: Service
metadata:
  name: hello
spec:
  type: NodePort
  selector: { app: hello }
  ports:
    - port: 80
      nodePort: 30080</pre>
<pre>$ kubectl apply -f hello.yaml
deployment.apps/hello created
service/hello created

$ kubectl get pods
NAME                     READY   STATUS    RESTARTS   AGE
hello-5945bf4f6f-2g252   1/1     Running   0          7s
hello-5945bf4f6f-5bhsp   1/1     Running   0          7s</pre>
<p>פתח את <code>http://localhost:8080</code>. עמוד הפתיחה של nginx הגיע מהמחשב שלך, דרך הדלת של ה-node, אל ה-Service, ומשם לאחד משני ה-Pods. זו אותה דרך שבקשה עוברת בחברה, רק קצרה יותר.</p>
<p>שים לב מה לא כתבת: בשום מקום לא אמרת "תפעיל קונטיינר". תיארת מה צריך להתקיים, ו-Kubernetes דאג לזה. החלק הבא מראה למה זה חשוב.</p>`) },
      { h: t("Now break it, twice", "ועכשיו לשבור, פעמיים"),
        body: t(`<p><strong>First failure: a Pod disappears.</strong> Before you run this, guess what the second command will show. Use a Pod name from your own list:</p>
<pre>$ kubectl delete pod hello-5945bf4f6f-2g252
$ kubectl get pods
NAME                     READY   STATUS    RESTARTS   AGE
hello-5945bf4f6f-5bhsp   1/1     Running   0          11s
hello-5945bf4f6f-bvgz8   1/1     Running   0          3s</pre>
<p>There are two again, and one of them is three seconds old. Nobody restarted anything. You asked for two copies, one was missing, so a new one was created. This is what people mean by <em>desired state</em>.</p>
<p><strong>Second failure: a bad release.</strong> We'll ask for a version that doesn't exist, as if somebody made a typing mistake:</p>
<pre>$ kubectl set image deploy/hello web=nginx:nope
$ kubectl get pods
NAME                     READY   STATUS             RESTARTS   AGE
hello-5555dd5c5-p7k6l    0/1     ImagePullBackOff   0          16s
hello-5945bf4f6f-5bhsp   1/1     Running            0          27s
hello-5945bf4f6f-bvgz8   1/1     Running            0          19s</pre>
<p>Refresh the browser: the site still works. Kubernetes started one new Pod and waits for it to be ready before it touches the old ones. It never became ready, so the old ones stayed. Now read the reason, and go back:</p>
<pre>$ kubectl describe pod hello-5555dd5c5-p7k6l     # read the Events at the bottom
  Failed to pull image "nginx:nope": ... not found

$ kubectl rollout undo deploy/hello
deployment.apps/hello rolled back</pre>
<blockquote>💡 Real world: <code>ImagePullBackOff</code> and <code>rollout undo</code> are a real incident and its real fix. You've just done both, with nobody waiting on the line.</blockquote>`,
          `<p><strong>תקלה ראשונה: Pod נעלם.</strong> לפני שאתה מריץ, נחש מה הפקודה השנייה תראה. קח שם של Pod מהרשימה שלך:</p>
<pre>$ kubectl delete pod hello-5945bf4f6f-2g252
$ kubectl get pods
NAME                     READY   STATUS    RESTARTS   AGE
hello-5945bf4f6f-5bhsp   1/1     Running   0          11s
hello-5945bf4f6f-bvgz8   1/1     Running   0          3s</pre>
<p>שוב יש שניים, ואחד מהם בן שלוש שניות. אף אחד לא הפעיל כלום מחדש. ביקשת שני עותקים, אחד היה חסר, ולכן נוצר חדש. לזה מתכוונים כשאומרים <em>desired state</em>.</p>
<p><strong>תקלה שנייה: גרסה גרועה.</strong> נבקש גרסה שלא קיימת, כאילו מישהו טעה בהקלדה:</p>
<pre>$ kubectl set image deploy/hello web=nginx:nope
$ kubectl get pods
NAME                     READY   STATUS             RESTARTS   AGE
hello-5555dd5c5-p7k6l    0/1     ImagePullBackOff   0          16s
hello-5945bf4f6f-5bhsp   1/1     Running            0          27s
hello-5945bf4f6f-bvgz8   1/1     Running            0          19s</pre>
<p>רענן את הדפדפן: האתר עדיין עובד. Kubernetes הפעיל Pod חדש אחד, ומחכה שהוא יהיה מוכן לפני שהוא נוגע בישנים. הוא אף פעם לא נהיה מוכן, ולכן הישנים נשארו. עכשיו קרא את הסיבה, וחזור אחורה:</p>
<pre>$ kubectl describe pod hello-5555dd5c5-p7k6l     # read the Events at the bottom
  Failed to pull image "nginx:nope": ... not found

$ kubectl rollout undo deploy/hello
deployment.apps/hello rolled back</pre>
<blockquote>💡 מהשטח: <code>ImagePullBackOff</code> ו-<code>rollout undo</code> הם תקלה אמיתית והתיקון האמיתי שלה. עכשיו עשית את שניהם, בלי שאף אחד מחכה על הקו.</blockquote>`) },
      { h: t("Clean up, and what to try next", "לנקות, ומה לנסות אחר כך"),
        body: t(`<p>One command removes the cluster and everything in it:</p>
<pre>kind delete cluster --name lab</pre>
<p>Deleting is part of the exercise. If you can build the whole thing again from two files, you don't need to be afraid of losing it. Companies work for years to reach that feeling, and it has a name: infrastructure as code.</p>
<p>So the question from the beginning, "what happens if you delete one?", now has an answer that you saw. Keep the two files, and add one experiment each time you finish a lesson:</p>
<ul>
<li>After the lesson on <a href="#/lesson/k8s-probes">probes</a>: give the app a readiness probe that fails, and see who stops getting traffic.</li>
<li>After the lesson on <a href="#/lesson/k8s-resources">resources</a>: set a memory limit that is too small, and look for <code>OOMKilled</code>.</li>
<li>After the lesson on <a href="#/lesson/k8s-debugging">debugging</a>: ask a friend to break the YAML for you.</li>
</ul>
<p>Write down what you expected before each experiment. The times you were wrong are the ones you'll remember.</p>`,
          `<p>פקודה אחת מוחקת את ה-cluster ואת כל מה שבו:</p>
<pre>kind delete cluster --name lab</pre>
<p>המחיקה היא חלק מהתרגיל. אם אתה יכול לבנות הכול מחדש משני קבצים, אין לך סיבה לפחד לאבד אותו. חברות עובדות שנים כדי להגיע להרגשה הזו, ויש לה שם: תשתית כקוד.</p>
<p>אז לשאלה מההתחלה, "מה קורה אם מוחקים אחד?", יש עכשיו תשובה שראית בעיניים. שמור את שני הקבצים, והוסף ניסוי אחד בכל פעם שאתה מסיים שיעור:</p>
<ul>
<li>אחרי השיעור על <a href="#/lesson/k8s-probes">probes</a>: תן לאפליקציה readiness probe שנכשל, וראה מי מפסיק לקבל תעבורה.</li>
<li>אחרי השיעור על <a href="#/lesson/k8s-resources">משאבים</a>: הגדר מגבלת זיכרון קטנה מדי, וחפש <code>OOMKilled</code>.</li>
<li>אחרי השיעור על <a href="#/lesson/k8s-debugging">דיבאג</a>: בקש מחבר לקלקל לך את ה-YAML.</li>
</ul>
<p>לפני כל ניסוי כתוב מה אתה מצפה שיקרה. את הפעמים שבהן טעית תזכור הכי טוב.</p>`) }
    ],
    handsOn: [
      { cmd: "kind create cluster --name lab --config kind.yaml --wait 120s", what: t("Create the cluster and wait until it's ready.", "ליצור את ה-cluster ולחכות עד שהוא מוכן.") },
      { cmd: "kubectl get pods --watch", what: t("Leave it open in a second window while you delete a Pod, and watch the new one appear.", "השאר את זה פתוח בחלון שני בזמן שאתה מוחק Pod, וראה איך החדש מופיע.") },
      { cmd: "kind delete cluster --name lab", what: t("Remove everything. Your two files are enough to build it again.", "למחוק הכול. שני הקבצים שלך מספיקים כדי לבנות מחדש.") }
    ],
    mnemonic: t("Build, break, read, undo, delete. An evening in the lab has five verbs.", "לבנות, לשבור, לקרוא, לחזור אחורה, למחוק. לערב במעבדה יש חמישה פעלים."),
    pitfalls: [
      t("Running lab commands against the cluster at work. Check <code>kubectl config current-context</code> first; it should start with <code>kind-</code>.", "להריץ פקודות של המעבדה על ה-cluster של העבודה. בדוק קודם <code>kubectl config current-context</code>. השם צריך להתחיל ב-<code>kind-</code>."),
      t("Building your own image and getting <code>ImagePullBackOff</code>. The node doesn't see the images of your computer until you run <code>kind load docker-image my-app:1 --name lab</code>.", "לבנות image משלך ולקבל <code>ImagePullBackOff</code>. ה-node לא רואה את ה-images של המחשב שלך עד שמריצים <code>kind load docker-image my-app:1 --name lab</code>."),
      t("Changing <code>kind.yaml</code> and expecting the running cluster to change. Ports are set when the cluster is created, so delete it and create it again.", "לשנות את <code>kind.yaml</code> ולצפות שה-cluster הרץ ישתנה. הפורטים נקבעים ביצירה, ולכן צריך למחוק וליצור מחדש.")
    ],
    interview: [
      { q: t("You deleted a Pod and a new one appeared. Who created it?", "מחקת Pod והופיע אחד חדש. מי יצר אותו?"),
        a: t("The ReplicaSet controller. The Deployment asks for two replicas, the controller compares that with what exists, sees one missing and creates a Pod. The scheduler then picks a node and the kubelet starts the container. A Pod you created directly, with no Deployment above it, would not come back.", "ה-controller של ה-ReplicaSet. ה-Deployment מבקש שני עותקים, ה-controller משווה את זה למה שקיים, רואה שחסר אחד ויוצר Pod. אחר כך ה-scheduler בוחר node וה-kubelet מפעיל את הקונטיינר. אם היית יוצר Pod ישירות, בלי Deployment מעליו, הוא לא היה חוזר.") },
      { q: t("Why did the site stay up during the bad release?", "למה האתר נשאר באוויר בזמן הגרסה הגרועה?"),
        a: t("A rolling update removes old Pods only as new ones become ready. The new Pod never started because its image doesn't exist, so the update stopped and both old Pods kept serving. That protects you from a version that doesn't start, not from one that starts and returns wrong answers.", "עדכון מדורג מסיר Pods ישנים רק כשחדשים נהיים מוכנים. ה-Pod החדש לא עלה כי ה-image לא קיים, ולכן העדכון נעצר ושני הישנים המשיכו לשרת. זה מגן מפני גרסה שלא עולה, לא מפני גרסה שעולה ומחזירה תשובות שגויות.") }
    ],
    quiz: [
      q(t("In kind, what is a Kubernetes node?", "ב-kind, מה הוא node של Kubernetes?"),
        [t("A virtual machine in the cloud", "מכונה וירטואלית בענן"), t("A Docker container that behaves like a server", "קונטיינר של Docker שמתנהג כמו שרת"), t("A process that imitates the Kubernetes API", "תהליך שמחקה את ה-API של Kubernetes"), t("A second user on your computer", "משתמש שני במחשב שלך")], 1,
        t("The node is a container, and the Kubernetes running inside it is the real one.", "ה-node הוא קונטיינר, וה-Kubernetes שרץ בתוכו הוא האמיתי.")),
      q(t("You run <code>kubectl set image</code> with a tag that doesn't exist. What do users see?", "הרצת <code>kubectl set image</code> עם tag שלא קיים. מה המשתמשים רואים?"),
        [t("An error page until you undo", "עמוד שגיאה עד שחוזרים אחורה"), t("Half of the requests fail", "חצי מהבקשות נכשלות"), t("The old version, still working", "את הגרסה הישנה, שעדיין עובדת"), t("An empty page", "עמוד ריק")], 2,
        t("The new Pod never becomes ready, so the old Pods aren't removed and keep serving.", "ה-Pod החדש אף פעם לא נהיה מוכן, ולכן הישנים לא מוסרים וממשיכים לשרת.")),
      q(t("What should you check before running <code>kubectl delete</code> on your computer?", "מה כדאי לבדוק לפני שמריצים <code>kubectl delete</code> במחשב שלך?"),
        [t("Which cluster kubectl is talking to", "עם איזה cluster ה-kubectl מדבר"), t("How much disk space is left", "כמה מקום נשאר בדיסק"), t("The version of Docker", "את הגרסה של Docker"), t("The time zone of the node", "את אזור הזמן של ה-node")], 0,
        t("The same command works on your lab and on production. The current context decides which one gets it.", "אותה פקודה עובדת על המעבדה ועל production. ה-context הנוכחי קובע מי יקבל אותה."))
    ],
    related: ["docker-why", "docker-run", "k8s-architecture", "k8s-pods", "k8s-deployments", "k8s-debugging", "yaml-for-infra", "dev-env-reproducible"]
  });

  /* ---------- YAML ---------- */
  INFRA.lessons.push({
    id: "yaml-for-infra", track: "foundations", order: 79, icon: "🗒", level: 1, minutes: 12,
    title: t("YAML for Infra: the Format, and the Traps in It", "YAML לתשתיות: הפורמט, והמלכודות שבו"),
    tldr: t("YAML has only three shapes: key and value, list, and nesting by spaces. Most of the pain comes from values without quotes, which the parser turns into a number, a boolean or a date without telling you. When a value is text, put it in quotes.",
      "ב-YAML יש רק שלוש צורות: מפתח וערך, רשימה, וקינון לפי רווחים. רוב הכאב מגיע מערכים בלי מירכאות, שה-parser הופך למספר, ל-boolean או לתאריך בלי לספר לך. כשערך הוא טקסט, שים אותו במירכאות."),
    intro: t(`<p>A small change is waiting for review. Somebody updated the Python version in the pipeline from <code>3.9</code> to <code>3.10</code>. One character, everybody approves. The pipeline then fails with a strange message: it can't find Python <strong>3.1</strong>.</p>
<p>Nobody wrote 3.1. The file really says 3.10, and you can look at it for an hour without seeing the problem. In this lesson we'll learn to read YAML the way the computer reads it, and then this bug, together with a few of its relatives, will be easy to spot.</p>`,
      `<p>שינוי קטן מחכה ל-review. מישהו עדכן את גרסת Python ב-pipeline מ-<code>3.9</code> ל-<code>3.10</code>. תו אחד, כולם מאשרים. ואז ה-pipeline נכשל עם הודעה מוזרה: הוא לא מוצא את Python בגרסה <strong>3.1</strong>.</p>
<p>אף אחד לא כתב 3.1. בקובץ באמת כתוב 3.10, ואפשר להסתכל עליו שעה בלי לראות את הבעיה. בשיעור הזה נלמד לקרוא YAML כמו שהמחשב קורא אותו, ואז יהיה קל לזהות את הבאג הזה וכמה מהקרובים שלו.</p>`),
    analogy: t("A helpful clerk who fills in a form from your notes. When you write a full sentence, he copies it. When you write \"NO\", he decides you meant \"refused\" and ticks that box, although you meant Norway. He isn't wrong by his own rules. Quotation marks are the way to tell him: copy this exactly.",
      "פקיד חרוץ שממלא טופס לפי הפתקים שלך. כשאתה כותב משפט מלא, הוא מעתיק אותו. כשאתה כותב \"NO\", הוא מחליט שהתכוונת ל\"סירב\" ומסמן את המשבצת הזו, למרות שהתכוונת לנורווגיה. לפי הכללים שלו הוא לא טועה. מירכאות הן הדרך להגיד לו: תעתיק בדיוק."),
    sections: [
      { h: t("Three shapes are the whole language", "שלוש צורות הן כל השפה"),
        body: t(`<p>Almost every YAML file you'll meet at work is built from three things. Here they are together, and the comments say which is which:</p>
<pre>name: web                 # 1. a key and a value
ports:                    # 2. a list: each item starts with a dash
  - 80
  - 443
resources:                # 3. nesting: what is indented belongs to what is above
  limits:
    memory: 256Mi</pre>
<p>It helps to see the same data as JSON, because then nothing is hidden:</p>
<pre>{ "name": "web", "ports": [80, 443], "resources": { "limits": { "memory": "256Mi" } } }</pre>
<p>JSON marks the structure with brackets. YAML marks it with spaces. So spaces in YAML aren't decoration, they <em>are</em> the structure: move <code>limits</code> two spaces to the left, and it no longer belongs to <code>resources</code>.</p>
<p>Two rules follow. Items on the same level start in the same column, and indentation is always spaces. A Tab stops the parser at once:</p>
<pre>found character '\\t' that cannot start any token</pre>
<p>That's a good error, because it's loud. The next group of problems is quiet.</p>`,
          `<p>כמעט כל קובץ YAML שתפגוש בעבודה בנוי משלושה דברים. הנה הם ביחד, וההערות אומרות מי זה מי:</p>
<pre>name: web                 # 1. a key and a value
ports:                    # 2. a list: each item starts with a dash
  - 80
  - 443
resources:                # 3. nesting: what is indented belongs to what is above
  limits:
    memory: 256Mi</pre>
<p>עוזר לראות את אותו מידע ב-JSON, כי שם שום דבר לא מוסתר:</p>
<pre>{ "name": "web", "ports": [80, 443], "resources": { "limits": { "memory": "256Mi" } } }</pre>
<p>ב-JSON המבנה מסומן בסוגריים. ב-YAML הוא מסומן ברווחים. לכן רווחים ב-YAML הם לא קישוט, הם <em>המבנה עצמו</em>: הזז את <code>limits</code> שני רווחים החוצה, והוא כבר לא שייך ל-<code>resources</code>.</p>
<p>מכאן יוצאים שני כללים. פריטים באותה רמה מתחילים באותה עמודה, ומזיחים תמיד ברווחים. תו Tab עוצר את ה-parser מיד:</p>
<pre>found character '\\t' that cannot start any token</pre>
<p>זו שגיאה טובה, כי היא רועשת. הקבוצה הבאה של הבעיות שקטה.</p>`) },
      { h: t("The value you wrote isn't the value it read", "הערך שכתבת הוא לא הערך שנקרא"),
        body: t(`<p>When a value has no quotes, the parser guesses its type. Try to guess with it. Cover the right side of the table and say what each line becomes. The results are from PyYAML, a very common parser:</p>
<table>
<tr><th>You write</th><th>It reads</th><th>Why</th></tr>
<tr><td><code>version: 3.10</code></td><td>the number 3.1</td><td>a decimal number, and the last zero means nothing</td></tr>
<tr><td><code>country: NO</code></td><td>false</td><td>yes, no, on and off are booleans in YAML 1.1</td></tr>
<tr><td><code>zip: 01234</code></td><td>668</td><td>a leading zero means base 8</td></tr>
<tr><td><code>time: 22:30</code></td><td>1350</td><td>base 60, as in minutes and seconds</td></tr>
<tr><td><code>mode: 0644</code></td><td>420</td><td>base 8 again. For file permissions it's what you want</td></tr>
<tr><td><code>port: "8080"</code></td><td>the text 8080</td><td>quotes switch the guessing off</td></tr>
</table>
<p>The first line is our pipeline. <code>3.10</code> is a number, and as a number it's equal to <code>3.1</code>. Nobody saw it with <code>3.9</code>, because there the number and the text look the same. The fix is two characters: <code>"3.10"</code>.</p>
<p>The newer standard, YAML 1.2, dropped most of these guesses, and in it <code>NO</code> is plain text. But many tools still follow 1.1, and you usually can't tell which one you have. So don't memorise the table. Remember one rule: <strong>versions, times, ids, codes and country names are text, so they get quotes.</strong></p>
<blockquote>⚠️ Production tip: in Kubernetes every environment variable is text. <code>value: 8080</code> is refused with a message about unmarshalling a number into a string, and <code>value: "8080"</code> works.</blockquote>`,
          `<p>כשלערך אין מירכאות, ה-parser מנחש את הסוג שלו. נסה לנחש איתו. כסה את העמודה "מה נקרא" ואמור למה כל שורה הופכת. התוצאות הן של PyYAML, parser נפוץ מאוד:</p>
<table>
<tr><th>מה כתבת</th><th>מה נקרא</th><th>למה</th></tr>
<tr><td><code>version: 3.10</code></td><td>המספר 3.1</td><td>מספר עשרוני, והאפס האחרון לא אומר כלום</td></tr>
<tr><td><code>country: NO</code></td><td>false</td><td>המילים yes, no, on ו-off הן booleans ב-YAML 1.1</td></tr>
<tr><td><code>zip: 01234</code></td><td>668</td><td>אפס בהתחלה אומר בסיס 8</td></tr>
<tr><td><code>time: 22:30</code></td><td>1350</td><td>בסיס 60, כמו בדקות ושניות</td></tr>
<tr><td><code>mode: 0644</code></td><td>420</td><td>שוב בסיס 8. להרשאות של קבצים זה מה שרוצים</td></tr>
<tr><td><code>port: "8080"</code></td><td>הטקסט 8080</td><td>מירכאות מכבות את הניחוש</td></tr>
</table>
<p>השורה הראשונה היא ה-pipeline שלנו. <code>3.10</code> הוא מספר, וכמספר הוא שווה ל-<code>3.1</code>. עם <code>3.9</code> אף אחד לא ראה את זה, כי שם המספר והטקסט נראים אותו דבר. התיקון הוא שני תווים: <code>"3.10"</code>.</p>
<p>התקן החדש יותר, YAML 1.2, ויתר על רוב הניחושים האלה, ולפיו <code>NO</code> הוא סתם טקסט. אבל הרבה כלים עדיין עובדים לפי 1.1, ובדרך כלל אי אפשר לדעת איזה מהם יש לך. לכן אל תשנן את הטבלה. זכור כלל אחד: <strong>גרסאות, שעות, מזהים, קודים ושמות של מדינות הם טקסט, ולכן הם מקבלים מירכאות.</strong></p>
<blockquote>⚠️ טיפ לפרודקשן: ב-Kubernetes כל משתנה סביבה הוא טקסט. <code>value: 8080</code> נדחה עם הודעה על המרה של מספר ל-string, ו-<code>value: "8080"</code> עובד.</blockquote>`) },
      { h: t("Long text: the bar and the arrow", "טקסט ארוך: הקו והחץ"),
        body: t(`<p>Sooner or later you need a whole script or a config file inside the YAML. There are two signs for it, and mixing them up breaks scripts. The first keeps line breaks, the second joins the lines into one:</p>
<pre>script: |          # "keep it as I wrote it"
  echo one
  echo two
message: >         # "one long sentence, I only wrapped it"
  the deploy
  has finished</pre>
<p>The first value is two lines, so the shell runs two commands. The second is <code>the deploy has finished</code> on one line. Put a script under <code>&gt;</code> and you get <code>echo one echo two</code>: one command, no error, wrong result.</p>
<p>A picture helps to remember it: <code>|</code> is a wall that holds each line in its place, and <code>&gt;</code> is an arrow that pushes everything into one line.</p>
<p>One more character to watch is a colon followed by a space inside plain text:</p>
<pre>msg: error: disk full       # mapping values are not allowed here
msg: "error: disk full"     # fine</pre>
<p>The parser saw a second key where you meant a sentence. Again, quotes.</p>`,
          `<p>במוקדם או במאוחר תצטרך script שלם או קובץ הגדרות בתוך ה-YAML. יש לזה שני סימנים, ואם מתבלבלים ביניהם, scripts נשברים. הראשון שומר על ירידות שורה, השני מחבר את השורות לאחת:</p>
<pre>script: |          # "keep it as I wrote it"
  echo one
  echo two
message: >         # "one long sentence, I only wrapped it"
  the deploy
  has finished</pre>
<p>הערך הראשון הוא שתי שורות, ולכן ה-shell מריץ שתי פקודות. השני הוא <code>the deploy has finished</code> בשורה אחת. אם תשים script מתחת ל-<code>&gt;</code> תקבל <code>echo one echo two</code>: פקודה אחת, בלי שגיאה, ועם תוצאה לא נכונה.</p>
<p>תמונה שעוזרת לזכור: <code>|</code> הוא קיר שמחזיק כל שורה במקומה, ו-<code>&gt;</code> הוא חץ שדוחף הכול לשורה אחת.</p>
<p>עוד תו שכדאי לשים לב אליו הוא נקודתיים עם רווח אחריהן בתוך טקסט רגיל:</p>
<pre>msg: error: disk full       # mapping values are not allowed here
msg: "error: disk full"     # fine</pre>
<p>ה-parser ראה מפתח שני במקום שבו התכוונת למשפט. שוב, מירכאות.</p>`) },
      { h: t("Let a tool catch it before the pipeline does", "שכלי יתפוס את זה לפני ה-pipeline"),
        body: t(`<p>There is one trap that no careful reading will find in a long file. Write the same key twice, and many parsers keep the last one and say nothing:</p>
<pre>replicas: 5
# ... 200 lines ...
replicas: 2       # this one wins, silently</pre>
<p>That's why reading isn't enough. There are three levels of checking, and each catches what the previous one can't:</p>
<ol>
<li><strong>Is it good YAML?</strong> <code>yamllint</code> finds Tabs, wrong indentation and duplicate keys.</li>
<li><strong>What did the parser read?</strong> Convert the file to JSON and look at the types. This is the fastest way to find a missing quote.</li>
<li><strong>Is it right for this tool?</strong> Only the tool knows that <code>replica</code> should be <code>replicas</code>. For Kubernetes, run <code>kubectl apply --dry-run=server -f file.yaml</code>.</li>
</ol>
<p>Go back to the pull request from the beginning. A reviewer reads the text of the file, and the text was correct. The mistake was in the type, and people don't see types. So put the first check in your pipeline, get used to the second when something is strange, and add quotes whenever a value is text.</p>
<p>Next stop: write a real one. In <a href="#/lesson/home-lab-first-evening">Your Home Lab</a> two short YAML files become a running cluster.</p>`,
          `<p>יש מלכודת אחת שגם קריאה זהירה לא תמצא בקובץ ארוך. כתוב את אותו מפתח פעמיים, והרבה parsers ישמרו את האחרון ולא יגידו כלום:</p>
<pre>replicas: 5
# ... 200 lines ...
replicas: 2       # this one wins, silently</pre>
<p>לכן קריאה לא מספיקה. יש שלוש רמות של בדיקה, וכל אחת תופסת מה שהקודמת לא יכולה:</p>
<ol>
<li><strong>האם זה YAML תקין?</strong> הכלי <code>yamllint</code> מוצא תווי Tab, הזחה שגויה ומפתחות כפולים.</li>
<li><strong>מה ה-parser קרא?</strong> המר את הקובץ ל-JSON והסתכל על הסוגים. זו הדרך הכי מהירה למצוא מירכאות חסרות.</li>
<li><strong>האם זה נכון לכלי הזה?</strong> רק הכלי יודע שבמקום <code>replica</code> צריך <code>replicas</code>. ב-Kubernetes הרץ <code>kubectl apply --dry-run=server -f file.yaml</code>.</li>
</ol>
<p>נחזור ל-pull request מההתחלה. מי שעושה review קורא את הטקסט של הקובץ, והטקסט היה נכון. הטעות הייתה בסוג, ואנשים לא רואים סוגים. לכן שים את הבדיקה הראשונה ב-pipeline, התרגל לבדיקה השנייה כשמשהו נראה מוזר, והוסף מירכאות בכל פעם שהערך הוא טקסט.</p>
<p>התחנה הבאה: לכתוב אחד אמיתי. בשיעור <a href="#/lesson/home-lab-first-evening">המעבדה הביתית שלך</a> שני קובצי YAML קצרים הופכים ל-cluster רץ.</p>`) }
    ],
    handsOn: [
      { cmd: "python -c \"import yaml,json,sys; print(json.dumps(yaml.safe_load(sys.stdin), indent=1))\" < file.yaml", what: t("See what the parser really read (needs <code>pip install pyyaml</code>). Text appears in quotes, numbers don't.", "לראות מה ה-parser באמת קרא (צריך <code>pip install pyyaml</code>). טקסט מופיע במירכאות, מספרים לא.") },
      { cmd: "pip install yamllint && yamllint file.yaml", what: t("Find Tabs, bad indentation and duplicate keys.", "למצוא תווי Tab, הזחה שגויה ומפתחות כפולים.") },
      { cmd: "kubectl apply --dry-run=server -f deploy.yaml", what: t("Ask the cluster to check the file without changing anything.", "לבקש מה-cluster לבדוק את הקובץ בלי לשנות כלום.") }
    ],
    mnemonic: t("If you would read it aloud as a word and not count with it, put it in quotes.", "אם אתה קורא את זה בקול כמילה ולא מחשב איתו, שים אותו במירכאות."),
    pitfalls: [
      t("An unquoted version such as <code>1.20</code> or <code>3.10</code>. It works until the version ends in zero.", "גרסה בלי מירכאות, כמו <code>1.20</code> או <code>3.10</code>. זה עובד עד שהגרסה נגמרת באפס."),
      t("Building YAML by joining strings in a script. One value with a colon or a line break changes the structure. Build the data and let a library write it.", "לבנות YAML בחיבור מחרוזות בתוך script. ערך אחד עם נקודתיים או ירידת שורה משנה את המבנה. בנה את הנתונים ותן לספרייה לכתוב אותם."),
      t("Calling <code>yaml.load</code> with an unsafe loader on a file you didn't write. In Python it can create arbitrary objects and run code. Use <code>yaml.safe_load</code>.", "לקרוא ל-<code>yaml.load</code> עם loader לא בטוח על קובץ שלא אתה כתבת. ב-Python זה יכול ליצור אובייקטים שרירותיים ולהריץ קוד. השתמש ב-<code>yaml.safe_load</code>.")
    ],
    interview: [
      { q: t("A teammate says a config value \"changed by itself\" from 1.10 to 1.1. What do you check?", "חבר לצוות אומר שערך בהגדרות \"השתנה לבד\" מ-1.10 ל-1.1. מה תבדוק?"),
        a: t("Whether it's quoted. Without quotes YAML reads a decimal number, and 1.10 equals 1.1. I'd print the parsed file as JSON to confirm the type, add quotes, and look for the same mistake in other version fields.", "אם יש סביבו מירכאות. בלי מירכאות YAML קורא מספר עשרוני, ו-1.10 שווה ל-1.1. הייתי מדפיס את הקובץ אחרי ה-parser בתור JSON כדי לוודא מה הסוג, מוסיף מירכאות, ומחפש את אותה טעות בשדות גרסה אחרים.") },
      { q: t("How would you stop broken YAML from reaching production?", "איך תמנע מ-YAML שבור להגיע לייצור?"),
        a: t("Check it in the pipeline at three levels: a linter for syntax and duplicate keys, a schema check for the tool's fields, and a dry run against a real server, which also knows about admission rules. Then deploy gradually, because a valid file can still hold a wrong number.", "לבדוק ב-pipeline בשלוש רמות: linter לתחביר ולמפתחות כפולים, בדיקת schema לשדות של הכלי, ו-dry run מול שרת אמיתי, שמכיר גם את כללי ה-admission. ואז לפרוס בהדרגה, כי גם בקובץ תקין יכול להיות מספר לא נכון.") }
    ],
    quiz: [
      q(t("What does a YAML 1.1 parser read in <code>version: 1.20</code>?", "מה parser של YAML 1.1 קורא בשורה <code>version: 1.20</code>?"),
        [t("The text 1.20", "את הטקסט 1.20"), t("The number 1.2", "את המספר 1.2"), t("An error", "שגיאה"), t("The number 120", "את המספר 120")], 1,
        t("Without quotes it's a decimal number, and the last zero disappears.", "בלי מירכאות זה מספר עשרוני, והאפס האחרון נעלם.")),
      q(t("You need a five-line shell script inside YAML. Which sign keeps the lines separate?", "אתה צריך script של חמש שורות בתוך YAML. איזה סימן שומר על השורות נפרדות?"),
        [t("<code>&gt;</code>", "<code>&gt;</code>"), t("<code>-</code>", "<code>-</code>"), t("<code>|</code>", "<code>|</code>"), t("<code>&amp;</code>", "<code>&amp;</code>")], 2,
        t("The bar keeps line breaks. The arrow joins the lines into one.", "הקו שומר על ירידות שורה. החץ מחבר את השורות לאחת.")),
      q(t("The file passes <code>yamllint</code>, but Kubernetes ignores your setting. What is the likely reason?", "הקובץ עובר <code>yamllint</code>, אבל Kubernetes מתעלם מההגדרה שלך. מה הסיבה הסבירה?"),
        [t("A field is misspelled or sits at the wrong level", "שדה עם שגיאת כתיב, או שדה ברמה הלא נכונה"), t("YAML files can't have comments", "אסור שיהיו הערות בקובצי YAML"), t("The file must be converted to JSON first", "חייבים קודם להמיר את הקובץ ל-JSON"), t("Lists must be sorted", "רשימות חייבות להיות ממוינות")], 0,
        t("A linter knows the format, not the tool. Only a schema check or a server dry run knows which fields exist and where.", "ה-linter מכיר את הפורמט, לא את הכלי. רק בדיקת schema או dry run מול השרת יודעים אילו שדות קיימים והיכן."))
    ],
    related: ["home-lab-first-evening", "docker-compose", "k8s-config", "k8s-helm-gitops", "cicd-github-actions", "pr-encoding-serialization"]
  });

  /* ---------- reproducible dev environments ---------- */
  INFRA.lessons.push({
    id: "dev-env-reproducible", track: "containers", order: 26, icon: "🧰", level: 2, minutes: 13,
    title: t("A Dev Environment You Can Clone: Dev Containers, Compose, Makefile", "סביבת פיתוח שאפשר לעשות לה clone: Dev Containers, Compose, Makefile"),
    tldr: t("A new teammate should go from git clone to a running app with one command. Put the tools in a dev container, the services in Compose, and the commands in a Makefile, all in the same repository as the code.",
      "חבר צוות חדש צריך להגיע מ-git clone לאפליקציה רצה בפקודה אחת. שים את הכלים ב-dev container, את השירותים ב-Compose ואת הפקודות ב-Makefile, הכול באותו repository עם הקוד."),
    intro: t(`<p>It's somebody's first day on the team. The README says "install Python, Postgres and the CLI, then ask Dana for the settings". By four in the afternoon the app still doesn't start. The Postgres on the laptop is two major versions newer than the one in production, and Dana is on vacation.</p>
<p>The app has run in a container for years, so production always gets the same environment. The people who write the code don't. In this lesson we'll give them the same thing: an environment that lives in the repository, so that cloning the code brings the tools with it.</p>`,
      `<p>היום הראשון של מישהו בצוות. ב-README כתוב "להתקין Python, Postgres ואת ה-CLI, ואז לבקש מדנה את ההגדרות". בארבע אחר הצהריים האפליקציה עדיין לא עולה. גרסת ה-Postgres במחשב הנייד גבוהה בשתי גרסאות ראשיות מזו שבייצור, ודנה בחופשה.</p>
<p>האפליקציה רצה בקונטיינר כבר שנים, ולכן production תמיד מקבל אותה סביבה. האנשים שכותבים את הקוד לא. בשיעור הזה ניתן להם את אותו הדבר: סביבה שחיה ב-repository, כך ש-clone של הקוד מביא איתו גם את הכלים.</p>`),
    analogy: t("A cooking class where every place at the table already has the same knife, the same pan and the ingredients measured out. Nobody spends the first hour looking for a shop. When a dish fails, it's because of the cooking and not because somebody has a different oven.",
      "סדנת בישול שבה בכל עמדה כבר מחכים אותה סכין, אותה מחבת ומצרכים מדודים. אף אחד לא מבזבז את השעה הראשונה על חיפוש חנות. וכשמנה לא יוצאת, זה בגלל הבישול ולא בגלל שלמישהו יש תנור אחר."),
    sections: [
      { h: t("Three things that differ between laptops", "שלושה דברים ששונים בין מחשבים"),
        body: t(`<p>"Works on my machine" sounds like one problem. When you look closely there are three, and each needs its own solution:</p>
<table>
<tr><th>What differs</th><th>Example</th><th>Where to write it down</th></tr>
<tr><td>The tools</td><td>Python 3.12 here, 3.14 there</td><td><code>.devcontainer/devcontainer.json</code></td></tr>
<tr><td>The services around the app</td><td>another version of Postgres</td><td><code>compose.yaml</code></td></tr>
<tr><td>The commands</td><td>"which flags do we run the tests with?"</td><td><code>Makefile</code></td></tr>
</table>
<p>The libraries of your language are a fourth, and you probably solved that one already with a lockfile. Notice what all of these have in common: the knowledge moves out of people's heads and into files that get reviewed together with the code.</p>
<p>You can adopt the three separately. Start with the one that hurts most, usually the services.</p>`,
          `<p>"אצלי זה עובד" נשמע כמו בעיה אחת. כשמסתכלים מקרוב רואים שלוש, ולכל אחת צריך פתרון משלה:</p>
<table>
<tr><th>מה שונה</th><th>דוגמה</th><th>איפה לכתוב את זה</th></tr>
<tr><td>הכלים</td><td>כאן Python 3.12, שם 3.14</td><td><code>.devcontainer/devcontainer.json</code></td></tr>
<tr><td>השירותים שסביב האפליקציה</td><td>גרסה אחרת של Postgres</td><td><code>compose.yaml</code></td></tr>
<tr><td>הפקודות</td><td>"עם אילו flags מריצים את הבדיקות?"</td><td><code>Makefile</code></td></tr>
</table>
<p>הספריות של השפה הן הרביעית, ואותה כנראה כבר פתרת עם lockfile. שים לב מה משותף לכולן: הידע עובר מהראש של אנשים לקבצים שעוברים review ביחד עם הקוד.</p>
<p>אפשר לאמץ את השלושה בנפרד. התחל ממה שכואב הכי הרבה, ובדרך כלל אלה השירותים.</p>`) },
      { h: t("The services: Compose, with a real \"ready\"", "השירותים: Compose, עם \"מוכן\" אמיתי"),
        body: t(`<p>The goal is that everybody develops against the database version that production runs. In this file, look at the <code>healthcheck</code>. It's the part people usually leave out:</p>
<pre>services:
  db:
    image: postgres:16-alpine        # the same major version as production
    environment:
      POSTGRES_USER: app
      POSTGRES_PASSWORD: dev-only    # local only, never a real password
    ports: ["127.0.0.1:5432:5432"]
    volumes: ["db:/var/lib/postgresql/data"]
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U app"]
      interval: 3s
      retries: 10

  migrate:
    image: postgres:16-alpine
    environment: { PGPASSWORD: dev-only }
    command: psql -h db -U app -c "select 'database is ready'"
    depends_on:
      db:
        condition: service_healthy   # wait for ready, not for started

volumes:
  db:</pre>
<p>A container is "started" the moment its process runs, but Postgres needs a few more seconds before it accepts connections. With a plain <code>depends_on</code> the migration sometimes runs too early and fails, only on slower laptops. With <code>service_healthy</code> it waits for a real answer.</p>
<p>The port is open only on <code>127.0.0.1</code>, so other people on the café's Wi-Fi can't reach a database whose password is in git.</p>`,
          `<p>המטרה היא שכולם יפתחו מול גרסת ה-database שרצה בייצור. בקובץ הזה הסתכל על ה-<code>healthcheck</code>. זה החלק שבדרך כלל שוכחים:</p>
<pre>services:
  db:
    image: postgres:16-alpine        # the same major version as production
    environment:
      POSTGRES_USER: app
      POSTGRES_PASSWORD: dev-only    # local only, never a real password
    ports: ["127.0.0.1:5432:5432"]
    volumes: ["db:/var/lib/postgresql/data"]
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U app"]
      interval: 3s
      retries: 10

  migrate:
    image: postgres:16-alpine
    environment: { PGPASSWORD: dev-only }
    command: psql -h db -U app -c "select 'database is ready'"
    depends_on:
      db:
        condition: service_healthy   # wait for ready, not for started

volumes:
  db:</pre>
<p>קונטיינר נחשב "started" ברגע שהתהליך שלו רץ, אבל Postgres צריך עוד כמה שניות עד שהוא מקבל חיבורים. עם <code>depends_on</code> רגיל המיגרציה רצה לפעמים מוקדם מדי ונכשלת, ורק במחשבים איטיים. עם <code>service_healthy</code> היא מחכה לתשובה אמיתית.</p>
<p>הפורט פתוח רק על <code>127.0.0.1</code>, ולכן אנשים אחרים ב-Wi-Fi של בית הקפה לא יכולים להגיע ל-database שהסיסמה שלו נמצאת ב-git.</p>`) },
      { h: t("The tools: a container you work inside", "הכלים: קונטיינר שעובדים בתוכו"),
        body: t(`<p>Now the tools themselves. A <strong>dev container</strong> is a container that your editor opens the project in. The terminal, the debugger and the language server all run inside it, and the files stay on your computer. You describe it in <code>.devcontainer/devcontainer.json</code>:</p>
<pre>{
  "name": "payments",
  "image": "mcr.microsoft.com/devcontainers/python:3.12",
  "features": {
    "ghcr.io/devcontainers/features/docker-in-docker:4": {},
    "ghcr.io/devcontainers/features/kubectl-helm-minikube:1": {}
  },
  "forwardPorts": [8000],
  "postCreateCommand": "make setup"
}</pre>
<p>Read it from the top. The <code>image</code> gives everybody the same Python. The <code>features</code> are ready-made installers, here for Docker and for kubectl, so nobody writes installation scripts. <code>postCreateCommand</code> runs once after the container is created, and that's where the project's own setup goes.</p>
<p>It's an open specification and not a feature of one editor. VS Code and GitHub Codespaces use the same file, and a command-line tool can build it in CI, so your pipeline can run with the same tools as your laptop.</p>
<p>There are costs to know about. On Mac and Windows, file access between the computer and the container is slower, and you feel it in projects with many small files. On Windows, keep the code inside the WSL file system and most of that goes away.</p>`,
          `<p>ועכשיו הכלים עצמם. <strong>Dev container</strong> הוא קונטיינר שהעורך שלך פותח בתוכו את הפרויקט. הטרמינל, ה-debugger ושרת השפה רצים בתוכו, והקבצים נשארים על המחשב שלך. מתארים אותו ב-<code>.devcontainer/devcontainer.json</code>:</p>
<pre>{
  "name": "payments",
  "image": "mcr.microsoft.com/devcontainers/python:3.12",
  "features": {
    "ghcr.io/devcontainers/features/docker-in-docker:4": {},
    "ghcr.io/devcontainers/features/kubectl-helm-minikube:1": {}
  },
  "forwardPorts": [8000],
  "postCreateCommand": "make setup"
}</pre>
<p>קרא מלמעלה. ה-<code>image</code> נותן לכולם אותו Python. ה-<code>features</code> הם מתקינים מוכנים, כאן ל-Docker ול-kubectl, כך שאף אחד לא כותב scripts של התקנה. השדה <code>postCreateCommand</code> רץ פעם אחת אחרי שהקונטיינר נוצר, ושם שמים את ההתקנה של הפרויקט עצמו.</p>
<p>זה מפרט פתוח ולא תכונה של עורך אחד. VS Code ו-GitHub Codespaces משתמשים באותו קובץ, וכלי של שורת הפקודה יכול לבנות אותו ב-CI, ולכן ה-pipeline יכול לרוץ עם אותם כלים כמו המחשב שלך.</p>
<p>יש לזה מחיר שכדאי להכיר. ב-Mac וב-Windows הגישה לקבצים בין המחשב לקונטיינר איטית יותר, ומרגישים את זה בפרויקטים עם הרבה קבצים קטנים. ב-Windows, אם שומרים את הקוד במערכת הקבצים של WSL, רוב הבעיה נעלמת.</p>`) },
      { h: t("The commands: a menu everybody shares", "הפקודות: תפריט שמשותף לכולם"),
        body: t(`<p>The last piece is small and gives a lot. A <code>Makefile</code> gives every action one short name, so nobody has to remember flags:</p>
<pre>.PHONY: help setup up test down

help:                ## Show this list
	@grep -E '^[a-z]+:.*##' Makefile

setup:               ## Install the project's libraries
	pip install -r requirements.txt

up:                  ## Start the services and wait until they are healthy
	docker compose up -d --wait db

test: up             ## Run the tests, exactly as CI does
	pytest -q

down:                ## Stop everything and delete the local data
	docker compose down --volumes</pre>
<p>Two details save time. The indented lines must begin with a Tab and not with spaces, or make answers <code>missing separator</code>. And <code>.PHONY</code> tells make that these are names of actions. Without it, a folder called <code>test</code> makes <code>make test</code> answer that everything is up to date and run nothing.</p>
<p>The most important line is the comment "exactly as CI does". If the pipeline also calls <code>make test</code>, a failure in CI can be repeated on your laptop with the same command, and there is one place to change it.</p>
<p>Now play the first day again. Clone, open in the container, <code>make up</code>, <code>make test</code>. Nobody needs Dana. And when Postgres is upgraded in production, one line changes in a pull request, and the whole team moves together the next morning.</p>`,
          `<p>החלק האחרון קטן ונותן הרבה. <code>Makefile</code> נותן לכל פעולה שם קצר אחד, כך שאף אחד לא צריך לזכור flags:</p>
<pre>.PHONY: help setup up test down

help:                ## Show this list
	@grep -E '^[a-z]+:.*##' Makefile

setup:               ## Install the project's libraries
	pip install -r requirements.txt

up:                  ## Start the services and wait until they are healthy
	docker compose up -d --wait db

test: up             ## Run the tests, exactly as CI does
	pytest -q

down:                ## Stop everything and delete the local data
	docker compose down --volumes</pre>
<p>שני פרטים חוסכים זמן. השורות המוזחות חייבות להתחיל ב-Tab ולא ברווחים, אחרת make עונה <code>missing separator</code>. ו-<code>.PHONY</code> אומר ל-make שאלה שמות של פעולות. בלעדיו, אם יש תיקייה בשם <code>test</code>, הפקודה <code>make test</code> תענה שהכול מעודכן ולא תריץ כלום.</p>
<p>השורה הכי חשובה היא ההערה "בדיוק כמו ב-CI". אם גם ה-pipeline קורא ל-<code>make test</code>, אפשר לשחזר כישלון של CI במחשב שלך באותה פקודה, ויש מקום אחד לשנות אותה.</p>
<p>עכשיו נריץ שוב את היום הראשון. Clone, פתיחה בתוך הקונטיינר, <code>make up</code>, <code>make test</code>. אף אחד לא צריך את דנה. וכשמשדרגים את Postgres בייצור, שורה אחת משתנה ב-pull request, וכל הצוות עובר ביחד למחרת בבוקר.</p>`) }
    ],
    handsOn: [
      { cmd: "docker compose up -d --wait db", what: t("Start the database and return only when its healthcheck passes.", "להפעיל את ה-database ולחזור רק כשה-healthcheck עובר.") },
      { cmd: "docker compose run --rm migrate", what: t("Run the one-time job. It waits for the database first.", "להריץ את המשימה החד-פעמית. היא מחכה קודם ל-database.") },
      { cmd: "npx @devcontainers/cli up --workspace-folder .", what: t("Build and start the dev container without an editor, for example in CI.", "לבנות ולהפעיל את ה-dev container בלי עורך, למשל ב-CI.") }
    ],
    mnemonic: t("Tools in the container, services in Compose, commands in the Makefile. Knowledge in git, not in Dana.", "כלים בקונטיינר, שירותים ב-Compose, פקודות ב-Makefile. הידע ב-git, לא אצל דנה."),
    pitfalls: [
      t("Using the <code>latest</code> tag. Two people who cloned a month apart get different environments, which is the problem you wanted to solve.", "להשתמש ב-tag בשם <code>latest</code>. שני אנשים שעשו clone בהפרש של חודש מקבלים סביבות שונות, וזו בדיוק הבעיה שרצית לפתור."),
      t("Putting real secrets in <code>compose.yaml</code> because \"it's only for development\". It's in git for good. Use fake local values, and let each person sign in with their own identity for real services.", "לשים סודות אמיתיים ב-<code>compose.yaml</code> כי \"זה רק לפיתוח\". זה נשאר ב-git לתמיד. השתמש בערכים מקומיים מזויפים, ולשירותים אמיתיים תן לכל אחד להתחבר עם הזהות שלו."),
      t("Shipping the dev container to production. It's full of compilers and tools that an attacker would love. Production gets its own small image.", "לשלוח את ה-dev container ל-production. הוא מלא ב-compilers ובכלים שתוקף ישמח לקבל. ל-production יש image קטן משלו.")
    ],
    interview: [
      { q: t("New developers need two days to set up their laptops. What do you do?", "מפתחים חדשים צריכים יומיים כדי להכין את המחשב. מה תעשה?"),
        a: t("Watch one of them do it and write down every step that isn't in a file. Move services into Compose with the production versions, tools into a dev container, and commands into a Makefile that CI uses too. Then measure the time from clone to a passing test, and let the next new person fix whatever is still missing.", "אשב ליד אחד מהם וארשום כל שלב שלא כתוב בקובץ. אעביר שירותים ל-Compose עם הגרסאות של production, כלים ל-dev container, ופקודות ל-Makefile שגם ה-CI משתמש בו. אחר כך אמדוד את הזמן מ-clone ועד בדיקה שעוברת, ואתן לאדם החדש הבא לתקן את מה שעוד חסר.") },
      { q: t("What is the difference between a dev container and the production image?", "מה ההבדל בין dev container לבין ה-image של production?"),
        a: t("They have opposite goals. The dev container has compilers, debuggers and a shell, because a person works in it. The production image has only what the app needs at runtime, so it's smaller and there is less to attack. They should share the versions of the language and the libraries.", "המטרות שלהם הפוכות. ב-dev container יש compilers, debuggers ו-shell, כי אדם עובד בתוכו. ב-image של production יש רק מה שהאפליקציה צריכה בזמן ריצה, ולכן הוא קטן יותר ויש בו פחות מה לתקוף. הגרסאות של השפה ושל הספריות צריכות להיות זהות.") }
    ],
    quiz: [
      q(t("The migration job sometimes fails with \"connection refused\", only on slow laptops. What fixes it?", "משימת המיגרציה נכשלת לפעמים עם \"connection refused\", רק במחשבים איטיים. מה פותר את זה?"),
        [t("A longer README", "README ארוך יותר"), t("A healthcheck, and depends_on with service_healthy", "Healthcheck, ו-depends_on עם service_healthy"), t("Opening the port to the whole network", "לפתוח את הפורט לכל הרשת"), t("Removing the volume", "להסיר את ה-volume")], 1,
        t("Started isn't ready. The healthcheck asks Postgres whether it accepts connections, and the job waits for that answer.", "התחיל זה לא מוכן. ה-healthcheck שואל את Postgres אם הוא מקבל חיבורים, והמשימה מחכה לתשובה.")),
      q(t("<code>make test</code> says \"up to date\" and runs nothing. Why?", "<code>make test</code> אומר \"up to date\" ולא מריץ כלום. למה?"),
        [t("The tests passed yesterday", "הבדיקות עברו אתמול"), t("Docker isn't running", "Docker לא רץ"), t("A file or folder is called test, and .PHONY is missing", "יש קובץ או תיקייה בשם test, וחסר .PHONY"), t("The Makefile uses Tabs", "ה-Makefile משתמש ב-Tab")], 2,
        t("make was created to build files. If something called test exists, it thinks the work is done. .PHONY says that the name is an action.", "הכלי make נוצר כדי לבנות קבצים. אם קיים משהו בשם test, הוא חושב שהעבודה נעשתה. .PHONY אומר שהשם הוא פעולה.")),
      q(t("Where should the version of Postgres for development be decided?", "איפה צריך לקבוע את גרסת ה-Postgres לפיתוח?"),
        [t("Each developer chooses", "כל מפתח בוחר"), t("Always the newest", "תמיד החדשה ביותר"), t("In the onboarding document", "במסמך הקליטה"), t("In compose.yaml, matching production", "ב-compose.yaml, לפי מה שרץ בייצור")], 3,
        t("In a file in the repository, so that everybody gets it with git pull, and with the major version that production runs.", "בקובץ ב-repository, כדי שכולם יקבלו אותו עם git pull, ובגרסה הראשית שרצה בייצור."))
    ],
    related: ["docker-compose", "docker-why", "py-env-isolation", "container-slim-images", "home-lab-first-evening", "dependency-updates-bots"]
  });

  const g = (term, track, lesson, en, he, aliases) => INFRA.glossary.push({ term, track, def: t(en, he), lesson, ...(aliases ? { aliases } : {}) });
  g("kind (Kubernetes in Docker)", "containers", "home-lab-first-evening", "\"Kubernetes in Docker\": a tool that runs a real Kubernetes cluster on your computer, with a container for each node.", "\"Kubernetes in Docker\": כלי שמריץ cluster אמיתי של Kubernetes על המחשב שלך, עם קונטיינר לכל node.", ["kind cluster"]);
  g("YAML", "foundations", "yaml-for-infra", "A text format for settings, where spaces show the structure. Used by Kubernetes, Compose and most CI tools.", "פורמט טקסט להגדרות, שבו רווחים מראים את המבנה. בשימוש ב-Kubernetes, ב-Compose וברוב כלי ה-CI.");
  g("Makefile", "containers", "dev-env-reproducible", "A file that gives short names to a project's commands, so everybody and the CI run the same ones.", "קובץ שנותן שמות קצרים לפקודות של הפרויקט, כדי שכולם וגם ה-CI יריצו את אותן פקודות.");
})();
