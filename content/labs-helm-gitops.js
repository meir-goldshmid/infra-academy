/* Hands-on labs: Helm and GitOps (Argo CD). Junior to Staff/Principal.
   Engine: js/labs-gitops.js (git, helm, argocd) on top of js/labs-k8s.js. Format: CONTENT_SCHEMA.md ("Labs").
   Every lab's solution is played by node tools/test-labs.js. */
(function () {
  const I = window.INFRA = window.INFRA || {}; I.labs = I.labs || [];
  const REPO = "https://github.com/acme/platform-config.git";
  const PODINFO = "https://stefanprodan.github.io/podinfo";
  // did the student run B after A? (e.g. look at the history after a rollback)
  const after = (Q, a, b) => { const h = Q.W.hist, i = h.map(x => a.test(x.cmd)).lastIndexOf(true); return i >= 0 && h.slice(i + 1).some(x => b.test(x.cmd)); };
  const firstAfter = (Q, a, b) => { const h = Q.W.hist, i = h.findIndex(x => a.test(x.cmd)); return i >= 0 && h.slice(i + 1).some(x => b.test(x.cmd)); };

  // ---------- files the GitOps labs keep in Git ----------
  const deployYaml = (o) => `apiVersion: apps/v1
kind: Deployment
metadata:
  name: podinfo
  labels:
    app: podinfo
spec:
${o.replicas == null ? "" : `  replicas: ${o.replicas}\n`}${o.deadline ? `  progressDeadlineSeconds: ${o.deadline}\n` : ""}  selector:
    matchLabels:
      app: podinfo
  template:
    metadata:
      labels:
        app: podinfo
    spec:
      containers:
        - name: podinfo
          image: ghcr.io/stefanprodan/podinfo:${o.tag}
          ports:
            - containerPort: 9898
          readinessProbe:
            httpGet:
              path: /readyz
              port: 9898
          resources:
            requests:
              cpu: 100m
              memory: 64Mi
`;
  const serviceYaml = `apiVersion: v1
kind: Service
metadata:
  name: podinfo
spec:
  selector:
    app: podinfo
  ports:
    - name: http
      port: 9898
      targetPort: 9898
`;
  const appYaml = (name, path, ns, o) => `apiVersion: argoproj.io/v1alpha1
kind: Application
metadata:
  name: ${name}
  namespace: argocd
  finalizers:
    - resources-finalizer.argocd.argoproj.io
spec:
  project: default
  source:
    repoURL: ${REPO}
    targetRevision: HEAD
    path: ${path}
  destination:
    server: https://kubernetes.default.svc
    namespace: ${ns}
  syncPolicy:
    automated:
      prune: ${o && o.prune === false ? "false" : "true"}
      selfHeal: ${o && o.selfHeal === false ? "false" : "true"}
    syncOptions:
      - CreateNamespace=true
`;

  // ======================================================================
  // 1. Helm, Junior
  // ======================================================================
  I.labs.push({
    id: "helm-first-release", topic: "helm", level: 1, icon: "⎈", minutes: 15,
    title: { en: "Your first Helm release: install, upgrade, roll back", he: "ה-release הראשון שלך ב-Helm: להתקין, לשדרג, לעשות rollback" },
    brief: {
      en: "The team wants a small demo service in the practice cluster, and nobody wants to write 80 lines of YAML by hand. You'll install it from a <b>Helm chart</b>: a package of Kubernetes templates plus default settings. The chart is <b>podinfo</b>, the app every Helm tutorial uses. On the way you'll find out what a <b>release</b> is, where Helm keeps its memory, and why a rollback is really a step forward.",
      he: "הצוות רוצה שירות דמו קטן ב-cluster התרגול, ואף אחד לא רוצה לכתוב 80 שורות YAML ביד. אתה תתקין אותו מ-<b>Helm chart</b>: חבילה של templates של Kubernetes יחד עם הגדרות ברירת מחדל. ה-chart הוא <b>podinfo</b>, האפליקציה שכל מדריך Helm משתמש בה. בדרך תגלה מה זה <b>release</b>, איפה Helm שומר את הזיכרון שלו, ולמה rollback הוא בעצם צעד קדימה."
    },
    lessons: ["k8s-helm-gitops", "k8s-helm-deep", "k8s-deployments"],
    commands: ["helm repo add <name> <url>", "helm search repo <keyword> [--versions]", "helm show values <chart>", "helm install <release> <chart> [--version v] [--set key=value]", "helm list", "helm status <release>", "helm get values <release> [--all]", "helm upgrade <release> <chart> [--version v]", "helm history <release>", "helm rollback <release> [revision]", "kubectl get pods | deploy | secrets"],
    view: ["k8s"],
    setup(W, E) { I.labCluster(W, E); },
    tasks: [
      { id: "repo", t: { en: "Add the podinfo chart repository under the name <code>podinfo</code>. Its URL is <code>https://stefanprodan.github.io/podinfo</code>.", he: "הוסף את ה-repository של podinfo בשם <code>podinfo</code>. הכתובת שלו היא <code>https://stefanprodan.github.io/podinfo</code>." },
        why: { en: "Helm now knows the URL and has downloaded the repository's <b>index.yaml</b>: the list of every chart and version in it. Nothing is installed in the cluster yet. Think of it like <code>apt update</code>: you refreshed the catalog, you didn't install a package.", he: "עכשיו Helm מכיר את ה-URL והוריד את ה-<b>index.yaml</b> של ה-repository: הרשימה של כל ה-charts והגרסאות שבו. עוד לא הותקן כלום ב-cluster. זה כמו <code>apt update</code>: רעננת את הקטלוג, לא התקנת חבילה." },
        hints: [{ en: "The command is <code>helm repo add</code> with a name and a URL.", he: "הפקודה היא <code>helm repo add</code> עם שם ו-URL." }, { en: "<code>helm repo add podinfo https://stefanprodan.github.io/podinfo</code>", he: "<code>helm repo add podinfo https://stefanprodan.github.io/podinfo</code>" }],
        check: (Q) => !!Q.helm.repo("podinfo") },
      { id: "search", t: { en: "List <b>all</b> the versions of the podinfo chart. Notice the two version columns.", he: "הצג את <b>כל</b> הגרסאות של ה-chart של podinfo. שים לב לשתי עמודות הגרסה." },
        why: { en: "<b>CHART VERSION</b> is the version of the package: the templates and the defaults. <b>APP VERSION</b> is the version of the software inside. Here they happen to match, but they move separately: a chart fix can ship the same app, and you always pin the <b>chart</b> version with <code>--version</code>.", he: "<b>CHART VERSION</b> היא הגרסה של החבילה: ה-templates וברירות המחדל. <b>APP VERSION</b> היא הגרסה של התוכנה שבפנים. כאן במקרה הן זהות, אבל הן זזות בנפרד: תיקון ב-chart יכול לצאת עם אותה אפליקציה, ותמיד נועלים את גרסת ה-<b>chart</b> עם <code>--version</code>." },
        hints: [{ en: "<code>helm search repo</code> shows the newest version only. One flag shows every version.", he: "<code>helm search repo</code> מציג רק את הגרסה החדשה. דגל אחד מציג את כולן." }, { en: "<code>helm search repo podinfo --versions</code>", he: "<code>helm search repo podinfo --versions</code>" }],
        check: (Q) => Q.ran(/^helm search repo\b.*(--versions|\s-l\b)/) },
      { id: "values", t: { en: "Before installing, read the chart's default settings. Which value sets the number of pods?", he: "לפני ההתקנה, קרא את הגדרות ברירת המחדל של ה-chart. איזה value קובע את מספר ה-Pod-ים?" },
        why: { en: "<code>values.yaml</code> is the chart's menu: every knob, with its default. <code>replicaCount: 1</code> is the one you need. Reading it before installing is a habit that saves incidents: you see what you get if you change nothing.", he: "<code>values.yaml</code> הוא התפריט של ה-chart: כל כפתור, עם ברירת המחדל שלו. <code>replicaCount: 1</code> הוא מה שאתה צריך. לקרוא אותו לפני התקנה זה הרגל שחוסך תקלות: אתה רואה מה תקבל אם לא תשנה כלום." },
        hints: [{ en: "<code>helm show</code> has a sub-command for the values.", he: "ל-<code>helm show</code> יש תת-פקודה בשביל ה-values." }, { en: "<code>helm show values podinfo/podinfo</code>", he: "<code>helm show values podinfo/podinfo</code>" }],
        check: (Q) => Q.ran(/^helm (show|inspect) (values|all)\b/) },
      { id: "install", t: { en: "Install a release called <code>podinfo</code> from chart version <b>6.7.0</b> with <b>2 replicas</b>. Wait until both pods are ready.", he: "התקן release בשם <code>podinfo</code> מגרסת ה-chart <b>6.7.0</b> עם <b>2 replicas</b>. חכה ששני ה-Pod-ים יהיו ready." },
        why: { en: "Helm rendered the templates with your value (<code>replicaCount=2</code>), sent plain YAML to the API server, and recorded <b>revision 1</b> of the release. From here on, Kubernetes does the rest: the Deployment creates a ReplicaSet, the ReplicaSet creates the pods.", he: "Helm רינדר את ה-templates עם ה-value שלך (<code>replicaCount=2</code>), שלח YAML רגיל ל-API server, ורשם את <b>revision 1</b> של ה-release. מכאן Kubernetes עושה את השאר: ה-Deployment יוצר ReplicaSet, וה-ReplicaSet יוצר את ה-Pod-ים." },
        hints: [{ en: "<code>helm install &lt;release&gt; &lt;chart&gt;</code>, plus <code>--version</code> and <code>--set</code>.", he: "<code>helm install &lt;release&gt; &lt;chart&gt;</code>, ועוד <code>--version</code> ו-<code>--set</code>." }, { en: "<code>helm install podinfo podinfo/podinfo --version 6.7.0 --set replicaCount=2</code>, then <code>kubectl get pods</code> until both are 1/1.", he: "<code>helm install podinfo podinfo/podinfo --version 6.7.0 --set replicaCount=2</code>, ואז <code>kubectl get pods</code> עד ששניהם 1/1." }],
        check: (Q) => { const r = Q.helm.deployed("podinfo"); return !!r && r.version === "6.7.0" && Q.k.deployReady("podinfo") && Q.k.get("Deployment", "podinfo").spec.replicas === 2; } },
      { id: "memory", t: { en: "Where does Helm remember this release? List the releases, then list the <b>Secrets</b> in the namespace.", he: "איפה Helm זוכר את ה-release הזה? הצג את ה-releases, ואחר כך הצג את ה-<b>Secrets</b> ב-namespace." },
        why: { en: "Helm 3 has no server. Each revision of a release is stored as a Secret named <code>sh.helm.release.v1.&lt;name&gt;.v&lt;revision&gt;</code>, in the release's namespace. That's why <code>helm list</code> is per namespace, and why deleting those Secrets by hand makes Helm forget the release.", he: "ל-Helm 3 אין שרת. כל revision של release נשמר כ-Secret בשם <code>sh.helm.release.v1.&lt;name&gt;.v&lt;revision&gt;</code>, ב-namespace של ה-release. לכן <code>helm list</code> עובד לפי namespace, ולכן מחיקה ידנית של ה-Secrets האלה גורמת ל-Helm לשכוח את ה-release." },
        hints: [{ en: "<code>helm list</code>, then <code>kubectl get secrets</code>.", he: "<code>helm list</code>, ואז <code>kubectl get secrets</code>." }],
        check: (Q) => Q.ran(/^helm (list|ls)\b/) && Q.ran(/^k(ubectl)? get (secret|secrets)\b/) },
      { id: "getvalues", t: { en: "Ask Helm which values <b>you</b> gave this release.", he: "שאל את Helm אילו values <b>אתה</b> נתת ל-release הזה." },
        why: { en: "Only <code>replicaCount: 2</code>: Helm keeps what you passed separately from the chart's defaults. Add <code>--all</code> to see the merged result that was actually rendered.", he: "רק <code>replicaCount: 2</code>: Helm שומר את מה שהעברת בנפרד מברירות המחדל של ה-chart. הוסף <code>--all</code> כדי לראות את התוצאה הממוזגת שבאמת רונדרה." },
        hints: [{ en: "<code>helm get values podinfo</code>", he: "<code>helm get values podinfo</code>" }],
        check: (Q) => Q.ran(/^helm get values podinfo\b/) },
      { id: "upgrade", t: { en: "Upgrade the release to chart version <b>6.8.0</b>, without passing any values. When it's done, check: do you still have 2 replicas?", he: "שדרג את ה-release לגרסת ה-chart <b>6.8.0</b>, בלי להעביר אף value. כשזה נגמר, בדוק: עדיין יש לך 2 replicas?" },
        why: { en: "Yes, 2 replicas. When you pass <b>no</b> <code>-f</code> or <code>--set</code> at all, Helm reuses the last release's values. The moment you pass even one, it starts again from the chart's defaults plus only what you passed now. That trap is the heart of the next lab.", he: "כן, 2 replicas. כשאתה <b>לא</b> מעביר שום <code>-f</code> או <code>--set</code>, Helm משתמש שוב ב-values של ה-release הקודם. ברגע שאתה מעביר אפילו אחד, הוא מתחיל מחדש מברירות המחדל של ה-chart ועוד רק מה שהעברת עכשיו. המלכודת הזאת היא הלב של המעבדה הבאה." },
        hints: [{ en: "<code>helm upgrade</code> takes the release name, the chart and <code>--version</code>.", he: "<code>helm upgrade</code> מקבל את שם ה-release, את ה-chart ואת <code>--version</code>." }, { en: "<code>helm upgrade podinfo podinfo/podinfo --version 6.8.0</code>, then <code>kubectl get deploy podinfo</code>", he: "<code>helm upgrade podinfo podinfo/podinfo --version 6.8.0</code>, ואז <code>kubectl get deploy podinfo</code>" }],
        check: (Q) => { const r = Q.helm.deployed("podinfo"), d = Q.k.get("Deployment", "podinfo"); return !!r && r.version === "6.8.0" && !!d && /:6\.8\.0$/.test(Q.k.image("podinfo")) && d.spec.replicas === 2 && Q.k.deployReady("podinfo"); } },
      { id: "rollback", t: { en: "QA found a bug in 6.8.0. Roll back to revision 1, then read the release history. Which revision are you on now?", he: "QA מצאו באג ב-6.8.0. עשה rollback ל-revision 1, ואז קרא את ההיסטוריה של ה-release. על איזה revision אתה עכשיו?" },
        why: { en: "You're on <b>revision 3</b>, with the manifest of revision 1. Revision 2 is still there as <b>superseded</b>. Helm never goes back in time: it records every change as a new revision, so the history always tells the truth about what ran when.", he: "אתה על <b>revision 3</b>, עם ה-manifest של revision 1. revision 2 עדיין שם בסטטוס <b>superseded</b>. Helm אף פעם לא חוזר אחורה בזמן: הוא רושם כל שינוי כ-revision חדש, אז ההיסטוריה תמיד אומרת את האמת על מה רץ ומתי." },
        hints: [{ en: "<code>helm rollback &lt;release&gt; &lt;revision&gt;</code>, then <code>helm history</code>.", he: "<code>helm rollback &lt;release&gt; &lt;revision&gt;</code>, ואז <code>helm history</code>." }, { en: "<code>helm rollback podinfo 1</code>, then <code>helm history podinfo</code>", he: "<code>helm rollback podinfo 1</code>, ואז <code>helm history podinfo</code>" }],
        check: (Q) => { const r = Q.helm.release("podinfo"); return !!r && r.status === "deployed" && r.description === "Rollback to 1" && after(Q, /^helm rollback podinfo\b/, /^helm hist(ory)? podinfo\b/); } },
      { id: "rev", t: { en: "Decide: what exactly did the rollback do?", he: "החלט: מה בדיוק ה-rollback עשה?" },
        ask: {
          q: { en: "After helm rollback podinfo 1, which statement is true?", he: "אחרי helm rollback podinfo 1, איזו טענה נכונה?" },
          options: [
            { en: "Revision 2 was deleted and the release is back on revision 1", he: "revision 2 נמחק וה-release חזר ל-revision 1" },
            { en: "Helm deployed revision 1's manifest as a new revision 3; revision 2 stays in the history as superseded", he: "Helm עשה deploy ל-manifest של revision 1 כ-revision 3 חדש; revision 2 נשאר בהיסטוריה כ-superseded" },
            { en: "Helm changed the chart in the podinfo repository back to 6.7.0", he: "Helm החזיר את ה-chart ב-repository של podinfo לגרסה 6.7.0" }
          ],
          answer: 1,
          why: [{ en: "Look at <code>helm history</code>: revision 2 is still listed. Deleting history would hide what happened, and you need it in a post-mortem.", he: "תסתכל ב-<code>helm history</code>: revision 2 עדיין שם. מחיקת היסטוריה הייתה מסתירה מה קרה, ואתה צריך אותה ב-post-mortem." }, null, { en: "Helm never writes to a chart repository. It reads the old revision's stored manifest from the release Secret in your cluster.", he: "Helm אף פעם לא כותב ל-chart repository. הוא קורא את ה-manifest השמור של ה-revision הישן מה-Secret של ה-release ב-cluster שלך." }],
          explain: { en: "Right. A rollback is a new revision that reuses an old manifest. Revision numbers only go up.", he: "נכון. rollback הוא revision חדש שמשתמש ב-manifest ישן. מספרי ה-revision רק עולים." }
        },
        hints: [{ en: "Read the STATUS and DESCRIPTION columns of <code>helm history podinfo</code>.", he: "קרא את העמודות STATUS ו-DESCRIPTION של <code>helm history podinfo</code>." }] }
    ],
    debrief: {
      en: "You used Helm the way most teams do every day. A chart is a package of templates and defaults; a <b>release</b> is one installation of it, with a numbered history stored as Secrets in its namespace. <code>install</code> and <code>upgrade</code> render templates with values into plain YAML. A rollback is a new revision with an old manifest. Two habits to keep: pin <code>--version</code>, and read <code>values.yaml</code> before you install.",
      he: "השתמשת ב-Helm כמו שרוב הצוותים עושים כל יום. chart הוא חבילה של templates וברירות מחדל; <b>release</b> הוא התקנה אחת שלו, עם היסטוריה ממוספרת ששמורה כ-Secrets ב-namespace שלו. <code>install</code> ו-<code>upgrade</code> מרנדרים templates עם values ל-YAML רגיל. rollback הוא revision חדש עם manifest ישן. שני הרגלים לשמור: לנעול <code>--version</code>, ולקרוא <code>values.yaml</code> לפני התקנה."
    },
    followups: [
      { level: 1, q: { en: "What is a Helm release, and where does Helm 3 keep it?", he: "מה זה release ב-Helm, ואיפה Helm 3 שומר אותו?" }, a: { en: "A release is one installed instance of a chart, with a name, a namespace and a numbered history of revisions. Helm 3 has no server-side component: each revision is stored as a Secret of type helm.sh/release.v1 (named sh.helm.release.v1.NAME.vN) in the release's namespace. The same chart can be installed many times under different release names.", he: "release הוא מופע מותקן אחד של chart, עם שם, namespace והיסטוריה ממוספרת של revisions. ל-Helm 3 אין רכיב בצד השרת: כל revision נשמר כ-Secret מסוג helm.sh/release.v1 (בשם sh.helm.release.v1.NAME.vN) ב-namespace של ה-release. אפשר להתקין את אותו chart הרבה פעמים בשמות release שונים." } },
      { level: 2, q: { en: "What is the difference between helm install, helm upgrade and helm upgrade --install?", he: "מה ההבדל בין helm install, helm upgrade ו-helm upgrade <code>--install</code>?" }, a: { en: "install creates revision 1 and fails if the name is already in use. upgrade needs an existing release and creates the next revision. upgrade --install does whichever is needed, which makes it idempotent: CI pipelines use it so the same command works on the first deploy and every one after.", he: "install יוצר revision 1 ונכשל אם השם כבר בשימוש. upgrade צריך release קיים ויוצר את ה-revision הבא. upgrade <code>--install</code> עושה מה שצריך מביניהם, ולכן הוא idempotent: pipelines של CI משתמשים בו כדי שאותה פקודה תעבוד ב-deploy הראשון ובכל אחד אחריו." } },
      { level: 3, q: { en: "Someone ran kubectl rollout undo on a Deployment that Helm manages. What problems follow?", he: "מישהו הריץ kubectl rollout undo על Deployment ש-Helm מנהל. אילו בעיות נובעות מזה?" }, a: { en: "The cluster now runs a template Helm doesn't know about: helm history and helm get manifest still show the newer revision, so the record lies. On the next helm upgrade, Helm 3's three-way merge (old manifest, live state, new manifest) will overwrite the manual change, possibly re-introducing the bug, and a later helm rollback may not do what people expect. Fix: use helm rollback (or fix the values and upgrade) so Helm's history matches reality.", he: "ה-cluster מריץ עכשיו template ש-Helm לא מכיר: helm history ו-helm get manifest עדיין מראים את ה-revision החדש, אז הרישום משקר. ב-helm upgrade הבא, ה-three-way merge של Helm 3 (ה-manifest הישן, המצב החי, ה-manifest החדש) ידרוס את השינוי הידני, אולי יחזיר את הבאג, ו-helm rollback אחר כך עלול לא לעשות את מה שאנשים מצפים. התיקון: להשתמש ב-helm rollback (או לתקן values ולעשות upgrade) כדי שההיסטוריה של Helm תתאים למציאות." } },
      { level: 4, q: { en: "Helm 3 removed Tiller and moved to three-way merges. Why did each change matter in production?", he: "Helm 3 הסיר את Tiller ועבר ל-three-way merge. למה כל אחד מהשינויים היה חשוב ב-production?" }, a: { en: "Tiller was an in-cluster server with broad cluster-admin rights that anyone who could reach it could use: a security hole, and a single shared point of failure. Helm 3 runs with the user's own kubeconfig and RBAC, and stores releases as Secrets per namespace. Helm 2 patched from the old manifest to the new one only, so manual changes in the cluster were invisible and survived upgrades unpredictably. Helm 3 compares old manifest, live state and new manifest, so drift on fields the chart owns is corrected on upgrade. Helm 4 (late 2025) goes further with server-side apply for new installs.", he: "Tiller היה שרת בתוך ה-cluster עם הרשאות cluster-admin רחבות, שכל מי שהגיע אליו יכול היה להשתמש בהן: חור אבטחה, ונקודת כשל משותפת אחת. Helm 3 רץ עם ה-kubeconfig וה-RBAC של המשתמש עצמו, ושומר releases כ-Secrets לכל namespace. Helm 2 עשה patch רק מה-manifest הישן לחדש, אז שינויים ידניים ב-cluster היו בלתי נראים ושרדו upgrades בצורה לא צפויה. Helm 3 משווה manifest ישן, מצב חי ו-manifest חדש, אז drift בשדות שה-chart מחזיק מתוקן ב-upgrade. Helm 4 (סוף 2025) הולך רחוק יותר עם server-side apply להתקנות חדשות." } }
    ],
    solution: ["helm repo add podinfo https://stefanprodan.github.io/podinfo", "helm search repo podinfo --versions", "helm show values podinfo/podinfo", "helm install podinfo podinfo/podinfo --version 6.7.0 --set replicaCount=2", "sleep 15", "kubectl get pods", "helm list", "kubectl get secrets", "helm get values podinfo", "helm upgrade podinfo podinfo/podinfo --version 6.8.0", "sleep 20", "kubectl get deploy podinfo", "helm rollback podinfo 1", "helm history podinfo", { answer: "rev" }]
  });

  // ======================================================================
  // 2. Helm, Mid: debug your own chart
  // ======================================================================
  const ORDERS = "/home/dev/lab/orders-api";
  const ordersChart = {
    "Chart.yaml": `apiVersion: v2
name: orders-api
description: Orders API for the shop
type: application
version: 0.3.0
appVersion: "1.4.0"
`,
    "values.yaml": `# Default values for orders-api.
replicaCount: 2

image:
  repository: registry.acme.io/orders-api
  tag: ""   # empty = the chart's appVersion

service:
  port: 80

env:
  LOG_LEVEL: info

resources:
  requests:
    cpu: 100m
    memory: 128Mi
  limits:
    memory: 256Mi
`,
    "values-prod.yaml": `# Production overrides: only what differs from values.yaml
replicaCount: 3
env:
  LOG_LEVEL: warn
`,
    "templates/_helpers.tpl": `{{/* Every object is named after the release. */}}
{{- define "orders-api.fullname" -}}
{{- .Release.Name | trunc 63 | trimSuffix "-" }}
{{- end }}

{{- define "orders-api.selectorLabels" -}}
app.kubernetes.io/name: {{ .Chart.Name }}
app.kubernetes.io/instance: {{ .Release.Name }}
{{- end }}

{{- define "orders-api.labels" -}}
helm.sh/chart: {{ printf "%s-%s" .Chart.Name .Chart.Version }}
{{ include "orders-api.selectorLabels" . }}
app.kubernetes.io/version: {{ .Chart.AppVersion | quote }}
app.kubernetes.io/managed-by: {{ .Release.Service }}
{{- end }}
`,
    "templates/service.yaml": `apiVersion: v1
kind: Service
metadata:
  name: {{ include "orders-api.fullname" . }}
  labels:
    {{- include "orders-api.labels" . | nindent 4 }}
spec:
  type: ClusterIP
  ports:
    - name: http
      port: {{ .Values.service.port }}
      targetPort: http
  selector:
    {{- include "orders-api.selectorLabels" . | nindent 4 }}
`,
    "templates/deployment.yaml": `apiVersion: apps/v1
kind: Deployment
metadata:
  name: {{ include "orders-api.fullname" . }}
  labels:
    {{- include "orders-api.labels" . | nindent 4 }}
spec:
  replicas: {{ .Values.replicaCount | quote }}
  selector:
    matchLabels:
      {{- include "orders-api.selectorLabels" . | nindent 6 }}
  template:
    metadata:
      labels:
        {{- include "orders-api.selectorLabels" . | nindent 8 }}
    spec:
      containers:
        - name: orders-api
          image: "{{ .Values.image.repository }}:{{ .Values.image.tag | default .Chart.AppVersion }}"
          ports:
            - name: http
              containerPort: 8080
          env:
            {{- range $key, $value := .Values.env }}
            - name: {{ $key }}
              value: {{ $value | quote }}
            {{- end }}
          readinessProbe:
            httpGet:
              path: /healthz
              port: 8080
          resources: {{ toYaml .Values.resources | indent 12 }}
`
  };
  const ordersDone = (Q, n, tag) => { const d = Q.k.get("Deployment", "orders"); return !!d && d.spec.replicas === n && Q.k.deployReady("orders") && (!tag || Q.k.image("orders").endsWith(":" + tag)); };
  I.labs.push({
    id: "helm-chart-debug", topic: "helm", level: 2, icon: "⎈", minutes: 25,
    title: { en: "Debug a chart: templates, values and the --set trap", he: "דיבאג ל-chart: templates, values והמלכודת של הדגל set" },
    brief: {
      en: "You inherited <code>orders-api</code>, the team's own chart. The last person to touch it says \"it worked on my machine\", but it won't install. Your mission: find out why with Helm's own tools (<code>lint</code>, <code>template</code>), fix two bugs in the templates, ship it to production with the right values, and then walk into the most common Helm incident there is, on purpose, so you never walk into it by accident.",
      he: "ירשת את <code>orders-api</code>, ה-chart של הצוות. האחרון שנגע בו אומר \"אצלי זה עבד\", אבל הוא לא מתקין. המשימה שלך: להבין למה עם הכלים של Helm עצמו (<code>lint</code>, <code>template</code>), לתקן שני באגים ב-templates, לשלוח ל-production עם ה-values הנכונים, ואז ליפול בכוונה לתקלת ה-Helm הכי נפוצה שיש, כדי שלעולם לא תיפול אליה בטעות."
    },
    lessons: ["k8s-helm-deep", "k8s-helm-gitops", "k8s-deployments"],
    commands: ["helm lint ./orders-api", "helm template <release> ./orders-api [--debug] [-f file] [--set k=v]", "nano orders-api/templates/deployment.yaml", "helm install <release> ./orders-api", "helm upgrade <release> ./orders-api [-f file] [--set k=v] [--reuse-values]", "helm get values <release> [--all]", "helm history <release>", "kubectl get deploy,pods"],
    view: ["k8s"],
    editable: Object.keys(ordersChart).map(k => ORDERS + "/" + k),
    setup(W, E) {
      I.labCluster(W, E);
      Object.entries(ordersChart).forEach(([k, v]) => E.write(W, ORDERS + "/" + k, v));
      ["1.4.0", "1.5.0"].forEach(v => E.addImage(W, "registry.acme.io/orders-api", v, { port: 8080, mem: 90, size: 64, paths: { "/": `{"service":"orders-api","version":"${v}"}`, "/healthz": "ok" }, logs: [`{"level":"info","msg":"orders-api ${v} listening on :8080"}`] }));
    },
    tasks: [
      { id: "lint", t: { en: "Run <code>helm lint</code> on the chart. Which file does it complain about, and what does the error say?", he: "הרץ <code>helm lint</code> על ה-chart. על איזה קובץ הוא מתלונן, ומה השגיאה אומרת?" },
        why: { en: "<b>mapping values are not allowed in this context</b> is YAML's way of saying \"I found a second <code>key:</code> on a line that already has one\". So the template produced broken YAML. The line number is counted inside the <b>rendered</b> output, not your template, which is why you need to see that output.", he: "<b>mapping values are not allowed in this context</b> זו הדרך של YAML להגיד \"מצאתי <code>key:</code> שני בשורה שכבר יש בה אחד\". כלומר ה-template ייצר YAML שבור. מספר השורה נספר בפלט ה-<b>מרונדר</b>, לא ב-template שלך, ולכן צריך לראות את הפלט הזה." },
        hints: [{ en: "<code>helm lint &lt;path to the chart&gt;</code>", he: "<code>helm lint &lt;הנתיב ל-chart&gt;</code>" }, { en: "<code>helm lint ./orders-api</code>", he: "<code>helm lint ./orders-api</code>" }],
        check: (Q) => Q.ran(/^helm lint\b/) },
      { id: "render", t: { en: "See the broken YAML with your own eyes: render the chart locally with <code>helm template</code> and <code>--debug</code>. Find the line where two keys ended up together.", he: "תראה את ה-YAML השבור במו עיניך: רנדר את ה-chart מקומית עם <code>helm template</code> ו-<code>--debug</code>. מצא את השורה שבה שני מפתחות נדבקו יחד." },
        why: { en: "Look at <code>resources:             requests:</code>. The template wrote <code>resources: {{ toYaml ... | indent 12 }}</code> on one line, so the first line of the YAML block landed right after <code>resources:</code>. <b>indent</b> pads every line, including the first; <b>nindent</b> starts with a new line first. That one letter is the most common Helm template bug.", he: "תסתכל על <code>resources:             requests:</code>. ה-template כתב <code>resources: {{ toYaml ... | indent 12 }}</code> בשורה אחת, אז השורה הראשונה של בלוק ה-YAML נחתה מיד אחרי <code>resources:</code>. <b>indent</b> מזיח כל שורה, כולל הראשונה; <b>nindent</b> מתחיל קודם בשורה חדשה. האות האחת הזאת היא הבאג הכי נפוץ ב-templates של Helm." },
        hints: [{ en: "<code>helm template</code> takes a release name and the chart path. Without <code>--debug</code> it hides invalid YAML.", he: "<code>helm template</code> מקבל שם release ואת הנתיב ל-chart. בלי <code>--debug</code> הוא מסתיר YAML לא תקין." }, { en: "<code>helm template orders ./orders-api --debug</code>", he: "<code>helm template orders ./orders-api --debug</code>" }],
        check: (Q) => Q.ran(/^helm template\b.*--debug/) },
      { id: "fix1", t: { en: "Fix the <code>resources</code> block in <code>orders-api/templates/deployment.yaml</code> so the chart renders. Prove it with <code>helm lint</code>.", he: "תקן את בלוק ה-<code>resources</code> ב-<code>orders-api/templates/deployment.yaml</code> כך שה-chart ירונדר. הוכח את זה עם <code>helm lint</code>." },
        why: { en: "The idiom every chart uses: the key alone on its line, then <code>{{- toYaml .Values.resources | nindent 12 }}</code> on the next. <code>{{-</code> eats the newline and spaces before the action, <code>nindent 12</code> adds one newline and 12 spaces before every line. 12 = the column where keys under <code>resources:</code> start.", he: "הניב שכל chart משתמש בו: המפתח לבד בשורה שלו, ובשורה הבאה <code>{{- toYaml .Values.resources | nindent 12 }}</code>. <code>{{-</code> אוכל את ירידת השורה והרווחים לפני ה-action, ו-<code>nindent 12</code> מוסיף ירידת שורה אחת ו-12 רווחים לפני כל שורה. 12 = העמודה שבה מתחילים המפתחות שמתחת ל-<code>resources:</code>." },
        hints: [{ en: "Open the file: <code>nano orders-api/templates/deployment.yaml</code>. The bad line is the last one.", he: "פתח את הקובץ: <code>nano orders-api/templates/deployment.yaml</code>. השורה השבורה היא האחרונה." }, { en: "Replace the last line with two lines:<pre>          resources:\n            {{- toYaml .Values.resources | nindent 12 }}</pre>then <code>helm lint ./orders-api</code>", he: "החלף את השורה האחרונה בשתי שורות:<pre>          resources:\n            {{- toYaml .Values.resources | nindent 12 }}</pre>ואז <code>helm lint ./orders-api</code>" }],
        check: (Q) => { const r = Q.helm.render(ORDERS); return !r.err && after(Q, /^#write .*orders-api\/templates\/deployment\.yaml|^sed -i/, /^helm (lint|template)\b/); } },
      { id: "install1", t: { en: "Lint passes, so install it: <code>helm install orders ./orders-api</code>. Does it work?", he: "lint עובר, אז תתקין: <code>helm install orders ./orders-api</code>. זה עובד?" },
        why: { en: "No: <code>invalid type ... replicas: got \"string\", expected \"integer\"</code>. <code>| quote</code> turned 2 into <code>\"2\"</code>. Valid YAML, wrong type. <b>helm lint does not check the Kubernetes schema</b>; the API server does, at install. Helm validated the manifest before creating anything, so no release was recorded.", he: "לא: <code>invalid type ... replicas: got \"string\", expected \"integer\"</code>. <code>| quote</code> הפך את 2 ל-<code>\"2\"</code>. YAML תקין, טיפוס שגוי. <b>helm lint לא בודק את ה-schema של Kubernetes</b>; את זה בודק ה-API server, ב-install. Helm אימת את ה-manifest לפני שיצר משהו, אז שום release לא נרשם." },
        hints: [{ en: "<code>helm install orders ./orders-api</code> and read the error to the end.", he: "<code>helm install orders ./orders-api</code> וקרא את השגיאה עד הסוף." }],
        check: (Q) => Q.ran(/^helm (install|upgrade)\b.*\borders\b/) },
      { id: "fix2", t: { en: "Fix the second bug, install again, and wait until both pods are ready.", he: "תקן את הבאג השני, התקן שוב, וחכה ששני ה-Pod-ים יהיו ready." },
        why: { en: "Rule of thumb: <b>quote strings, never numbers and booleans</b>. <code>replicas</code>, ports and <code>enabled: true</code> stay bare; env var values, labels and annotations must be strings, so those you quote. To catch schema errors before a cluster sees them, CI runs <code>helm template ... | kubeconform</code>.", he: "כלל אצבע: <b>שמים quote על strings, אף פעם לא על מספרים ו-booleans</b>. <code>replicas</code>, פורטים ו-<code>enabled: true</code> נשארים בלי מרכאות; ערכים של env, labels ו-annotations חייבים להיות strings, אז עליהם שמים quote. כדי לתפוס שגיאות schema לפני ש-cluster רואה אותן, ה-CI מריץ <code>helm template ... | kubeconform</code>." },
        hints: [{ en: "In the same file, find <code>replicas:</code>.", he: "באותו קובץ, מצא את <code>replicas:</code>." }, { en: "Change it to <code>replicas: {{ .Values.replicaCount }}</code>, then <code>helm install orders ./orders-api</code> and <code>kubectl get pods</code>.", he: "שנה ל-<code>replicas: {{ .Values.replicaCount }}</code>, ואז <code>helm install orders ./orders-api</code> ו-<code>kubectl get pods</code>." }],
        check: (Q) => !!Q.helm.deployed("orders") && ordersDone(Q, 2) },
      { id: "prod", t: { en: "Production uses <code>orders-api/values-prod.yaml</code>. Tonight there's a sale, and the lead wants <b>4 replicas</b> until it ends. Upgrade with the prod file <b>and</b> <code>--set replicaCount=4</code>. Who wins: the file (3) or the flag (4)?", he: "ב-production משתמשים ב-<code>orders-api/values-prod.yaml</code>. הלילה יש מבצע, וה-lead רוצה <b>4 replicas</b> עד שהוא נגמר. עשה upgrade עם קובץ ה-prod <b>וגם</b> <code>--set replicaCount=4</code>. מי מנצח: הקובץ (3) או הדגל (4)?" },
        why: { en: "The flag wins: 4 replicas, and <code>LOG_LEVEL=warn</code> from the file. The order is always: the chart's <code>values.yaml</code>, then each <code>-f</code> file from left to right, then <code>--set</code>. Later layers override earlier ones, key by key.", he: "הדגל מנצח: 4 replicas, ו-<code>LOG_LEVEL=warn</code> מהקובץ. הסדר תמיד: <code>values.yaml</code> של ה-chart, אחר כך כל קובץ <code>-f</code> משמאל לימין, ואז <code>--set</code>. שכבה מאוחרת דורסת שכבה מוקדמת, מפתח אחרי מפתח." },
        hints: [{ en: "<code>helm upgrade</code> takes <code>-f &lt;file&gt;</code> and <code>--set</code> together.", he: "<code>helm upgrade</code> מקבל <code>-f &lt;file&gt;</code> ו-<code>--set</code> ביחד." }, { en: "<code>helm upgrade orders ./orders-api -f orders-api/values-prod.yaml --set replicaCount=4</code>", he: "<code>helm upgrade orders ./orders-api -f orders-api/values-prod.yaml --set replicaCount=4</code>" }],
        check: (Q) => { const r = Q.helm.deployed("orders"); return !!r && r.values.replicaCount === 4 && (r.values.env || {}).LOG_LEVEL === "warn" && ordersDone(Q, 4); } },
      { id: "trap", t: { en: "A developer asks you to ship image <b>1.5.0</b> \"quickly\": <code>helm upgrade orders ./orders-api --set image.tag=1.5.0</code>. Run it, then check the replicas and <code>helm get values orders</code>. What happened to production?", he: "מפתח מבקש ממך לשלוח את ה-image <b>1.5.0</b> \"מהר\": <code>helm upgrade orders ./orders-api --set image.tag=1.5.0</code>. הרץ, ואז בדוק את ה-replicas ואת <code>helm get values orders</code>. מה קרה ל-production?" },
        why: { en: "Production silently dropped to <b>2 replicas</b> with <code>LOG_LEVEL=info</code>, in the middle of a sale. Because you passed a <code>--set</code>, Helm did not reuse the last values: it rendered chart defaults + <code>image.tag</code> only. The prod file and the 4 replicas lived only in the last command someone typed. This is the #1 Helm incident.", he: "production ירד בשקט ל-<b>2 replicas</b> עם <code>LOG_LEVEL=info</code>, באמצע מבצע. בגלל שהעברת <code>--set</code>, Helm לא השתמש שוב ב-values האחרונים: הוא רינדר ברירות מחדל של ה-chart ועוד <code>image.tag</code> בלבד. קובץ ה-prod וה-4 replicas חיו רק בפקודה האחרונה שמישהו הקליד. זו תקלת ה-Helm מספר 1." },
        hints: [{ en: "Run exactly the developer's command, then <code>helm get values orders</code> and <code>kubectl get deploy orders</code>.", he: "הרץ בדיוק את הפקודה של המפתח, ואז <code>helm get values orders</code> ו-<code>kubectl get deploy orders</code>." }],
        check: (Q) => Q.helm.history("orders").some(r => (r.values.image || {}).tag === "1.5.0" && r.values.replicaCount == null) && after(Q, /^helm upgrade orders\b.*image\.tag=1\.5\.0/, /^helm get values orders|^k(ubectl)? get (deploy|deployment|deployments|pods?|po)\b/) },
      { id: "repair", t: { en: "Put production right with <b>one</b> command that does not depend on what the last release happened to contain: image 1.5.0, the prod file, 4 replicas.", he: "תקן את production בפקודה <b>אחת</b> שלא תלויה במה שבמקרה היה ב-release האחרון: image 1.5.0, קובץ ה-prod, 4 replicas." },
        why: { en: "Every value now comes from something you can read: the file and two explicit flags. Note that <code>--reuse-values</code> would <b>not</b> have saved you here: the last release is the broken one, so it would reuse 2 replicas and the wrong log level.", he: "כל value מגיע עכשיו ממשהו שאפשר לקרוא: הקובץ ושני דגלים מפורשים. שים לב ש-<code>--reuse-values</code> <b>לא</b> היה מציל אותך כאן: ה-release האחרון הוא השבור, אז הוא היה משתמש שוב ב-2 replicas וב-log level הלא נכון." },
        hints: [{ en: "Pass the prod file and both overrides together.", he: "העבר את קובץ ה-prod ואת שני ה-overrides ביחד." }, { en: "<code>helm upgrade orders ./orders-api -f orders-api/values-prod.yaml --set replicaCount=4 --set image.tag=1.5.0</code>", he: "<code>helm upgrade orders ./orders-api -f orders-api/values-prod.yaml --set replicaCount=4 --set image.tag=1.5.0</code>" }],
        check: (Q) => { const r = Q.helm.deployed("orders"); return !!r && r.values.replicaCount === 4 && (r.values.image || {}).tag === "1.5.0" && (r.values.env || {}).LOG_LEVEL === "warn" && Q.helm.history("orders").some(x => (x.values.image || {}).tag === "1.5.0" && x.values.replicaCount == null) && ordersDone(Q, 4, "1.5.0"); } },
      { id: "habit", t: { en: "Decide: which habit prevents this whole class of incident?", he: "החלט: איזה הרגל מונע את כל סוג התקלות הזה?" },
        ask: {
          q: { en: "How should a team pass values to helm upgrade in production?", he: "איך צוות צריך להעביר values ל-helm upgrade ב-production?" },
          options: [
            { en: "Always add --reuse-values, so nothing from the last release is lost", he: "תמיד להוסיף <code>--reuse-values</code>, כדי ששום דבר מה-release האחרון לא ילך לאיבוד" },
            { en: "Keep each environment's values in files in Git, and pass them with -f on every upgrade, from CI or GitOps, not from a laptop", he: "לשמור את ה-values של כל סביבה בקבצים ב-Git, ולהעביר אותם עם <code>-f</code> בכל upgrade, מ-CI או GitOps, לא ממחשב אישי" },
            { en: "Run helm get values before each upgrade and retype the values with --set", he: "להריץ <code>helm get values</code> לפני כל upgrade ולהקליד מחדש את ה-values עם <code>--set</code>" }
          ],
          answer: 1,
          why: [{ en: "--reuse-values makes the last release the source of truth, mistakes included, as you just saw. It also keeps the <b>old</b> chart's defaults, so values added in a new chart version go missing (Helm 3.14 added --reset-then-reuse-values for that).", he: "<code>--reuse-values</code> הופך את ה-release האחרון למקור האמת, כולל הטעויות, כמו שראית עכשיו. הוא גם שומר את ברירות המחדל של ה-chart ה<b>ישן</b>, אז values שנוספו בגרסה חדשה של ה-chart נעלמים (ב-Helm 3.14 נוסף <code>--reset-then-reuse-values</code> בשביל זה)." }, null, { en: "Humans retyping values is how typos and forgotten keys reach production. Nothing is reviewed and nothing is versioned.", he: "בני אדם שמקלידים values מחדש זו בדיוק הדרך שבה שגיאות הקלדה ומפתחות שנשכחו מגיעים ל-production. אף אחד לא סוקר ושום דבר לא מנוהל בגרסאות." }],
          explain: { en: "Right. If a value matters, it lives in a reviewed file in Git and every deploy passes it again. --set is for experiments.", he: "נכון. אם value חשוב, הוא גר בקובץ שעבר review ב-Git וכל deploy מעביר אותו מחדש. <code>--set</code> זה לניסויים." }
        },
        hints: [{ en: "Ask yourself: after this incident, where could you read what production is supposed to run?", he: "שאל את עצמך: אחרי התקלה הזאת, איפה היית יכול לקרוא מה production אמור להריץ?" }] }
    ],
    debrief: {
      en: "You debugged a chart the way pros do: <code>lint</code> to see that something is wrong, <code>template --debug</code> to see the actual YAML, then fixed the two classic template bugs (<code>indent</code> vs <code>nindent</code>, quoting a number). You learned that lint checks YAML but not the Kubernetes schema. And you saw the values rules that cause real outages: files, then <code>--set</code>, and \"any <code>--set</code> resets everything you didn't pass\".",
      he: "עשית דיבאג ל-chart כמו מקצוענים: <code>lint</code> כדי לראות שמשהו לא בסדר, <code>template --debug</code> כדי לראות את ה-YAML האמיתי, ואז תיקנת את שני הבאגים הקלאסיים ב-templates (<code>indent</code> מול <code>nindent</code>, quote על מספר). למדת ש-lint בודק YAML אבל לא את ה-schema של Kubernetes. וראית את חוקי ה-values שגורמים לתקלות אמיתיות: קבצים, אחר כך <code>--set</code>, ו\"כל <code>--set</code> מאפס את כל מה שלא העברת\"."
    },
    followups: [
      { level: 1, q: { en: "What does helm lint catch, and what does it miss?", he: "מה helm lint תופס, ומה הוא מפספס?" }, a: { en: "It renders the chart with its values and catches template errors (bad functions, missing required values, nil pointers) and invalid YAML, plus chart metadata problems. It does not validate against the Kubernetes API schema, so wrong types (a quoted replicas), unknown fields and deprecated apiVersions pass lint. For that you render with helm template and validate with kubeconform or kubectl apply --dry-run=server.", he: "הוא מרנדר את ה-chart עם ה-values ותופס שגיאות template (פונקציות שגויות, values חובה שחסרים, nil pointers) ו-YAML לא תקין, וגם בעיות ב-metadata של ה-chart. הוא לא בודק מול ה-schema של ה-API של Kubernetes, אז טיפוסים שגויים (replicas עם quote), שדות לא מוכרים ו-apiVersions שהוצאו משימוש עוברים lint. בשביל זה מרנדרים עם helm template ומאמתים עם kubeconform או kubectl apply <code>--dry-run=server</code>." } },
      { level: 2, q: { en: "What is the precedence of values in Helm, and what is special about --set?", he: "מה סדר העדיפויות של values ב-Helm, ומה מיוחד בדגל <code>--set</code>?" }, a: { en: "Chart values.yaml (and a parent chart's values for subcharts), then -f files left to right, then --set / --set-string / --set-file left to right. --set parses types: 3 becomes an integer, true a boolean, null deletes a key; --set-string forces strings (for things like a version \"1.10\"). Commas and dots are syntax, so complex values belong in files.", he: "values.yaml של ה-chart (ו-values של chart אב בשביל subcharts), אחר כך קבצי <code>-f</code> משמאל לימין, ואז <code>--set</code> / <code>--set-string</code> / <code>--set-file</code> משמאל לימין. <code>--set</code> מפרש טיפוסים: 3 הופך ל-integer, true ל-boolean, null מוחק מפתח; <code>--set-string</code> מכריח string (בשביל דברים כמו גרסה \"1.10\"). פסיקים ונקודות הם תחביר, אז values מורכבים שייכים לקבצים." } },
      { level: 3, q: { en: "A chart change renames the Deployment's selector labels. What happens on helm upgrade, and how do you ship it?", he: "שינוי ב-chart משנה את ה-labels של ה-selector של ה-Deployment. מה קורה ב-helm upgrade, ואיך שולחים את זה?" }, a: { en: "spec.selector is immutable, so the upgrade fails: cannot patch ... field is immutable, and the revision is marked failed. Options: deploy under a new Deployment name (new and old run side by side, switch the Service, then delete the old one), or delete the Deployment with --cascade=orphan and let the upgrade recreate it while the old pods keep serving, then clean up. Either way it's a planned migration; good charts keep selector labels minimal and stable for that reason.", he: "spec.selector הוא immutable, אז ה-upgrade נכשל: cannot patch ... field is immutable, וה-revision מסומן failed. אפשרויות: deploy בשם Deployment חדש (החדש והישן רצים יחד, מעבירים את ה-Service, ואז מוחקים את הישן), או למחוק את ה-Deployment עם <code>--cascade=orphan</code> ולתת ל-upgrade ליצור אותו מחדש בזמן שה-Pod-ים הישנים ממשיכים לענות, ואז לנקות. בכל מקרה זו מיגרציה מתוכננת; charts טובים שומרים את ה-labels של ה-selector מינימליים ויציבים בדיוק בגלל זה." } },
      { level: 4, q: { en: "How would you test and release internal charts so a bad template never reaches a cluster?", he: "איך היית בודק ומשחרר charts פנימיים כך ש-template שבור אף פעם לא יגיע ל-cluster?" }, a: { en: "In CI on every PR: helm lint --strict; helm template for each environment's values piped into kubeconform with the target Kubernetes version's schemas (and CRD schemas); helm-unittest for template logic; policy checks (conftest or the Kyverno CLI) for limits, probes, labels; chart-testing (ct) to install into a kind cluster for changed charts; a rendered-manifest diff posted to the PR. Version charts with semver, publish immutable versions to an OCI registry, and have environments pin chart versions so promotion is an explicit change.", he: "ב-CI על כל PR: helm lint <code>--strict</code>; helm template לכל קובץ values של סביבה, מועבר ל-kubeconform עם ה-schemas של גרסת Kubernetes היעד (וה-schemas של ה-CRDs); helm-unittest ללוגיקה של ה-templates; בדיקות policy (conftest או ה-CLI של Kyverno) ל-limits, probes ו-labels; chart-testing (ct) שמתקין ל-cluster של kind את ה-charts שהשתנו; diff של ה-manifests המרונדרים שמתפרסם ב-PR. מנהלים גרסאות ל-charts ב-semver, מפרסמים גרסאות immutable ל-OCI registry, וכל סביבה נועלת גרסת chart, כך שקידום הוא שינוי מפורש." } }
    ],
    solution: ["helm lint ./orders-api", "helm template orders ./orders-api --debug",
      { edit: ORDERS + "/templates/deployment.yaml", replace: [["          resources: {{ toYaml .Values.resources | indent 12 }}", "          resources:\n            {{- toYaml .Values.resources | nindent 12 }}"]] },
      "helm lint ./orders-api", "helm install orders ./orders-api",
      { edit: ORDERS + "/templates/deployment.yaml", replace: [["replicas: {{ .Values.replicaCount | quote }}", "replicas: {{ .Values.replicaCount }}"]] },
      "helm install orders ./orders-api", "sleep 15", "kubectl get pods",
      "helm upgrade orders ./orders-api -f orders-api/values-prod.yaml --set replicaCount=4", "sleep 15",
      "helm upgrade orders ./orders-api --set image.tag=1.5.0", "helm get values orders", "kubectl get deploy orders",
      "helm upgrade orders ./orders-api -f orders-api/values-prod.yaml --set replicaCount=4 --set image.tag=1.5.0", "sleep 25", { answer: "habit" }]
  });

  // ======================================================================
  // 3. Helm, Senior: stuck and failed releases
  // ======================================================================
  const hist = (Q) => Q.helm.history("checkout", "shop");
  const tagOf = (r) => ((r.computed || {}).image || {}).tag;
  I.labs.push({
    id: "helm-upgrade-rescue", topic: "helm", level: 3, icon: "⎈", minutes: 25,
    title: { en: "Friday deploy: a stuck release and a bad upgrade", he: "deploy של יום שישי: release תקוע ו-upgrade רע" },
    brief: {
      en: "Friday, 15:10. The CI job that deploys <code>checkout</code> (namespace <code>shop</code>) timed out and was killed in the middle of <code>helm upgrade</code>. Every deploy since fails with <code>another operation (install/upgrade/rollback) is in progress</code>. The service itself still works. Get Helm unstuck without an outage, then ship the next version so that a bad rollout undoes itself, and see what happens without that safety net.",
      he: "יום שישי, 15:10. ה-job ב-CI שעושה deploy ל-<code>checkout</code> (ב-namespace <code>shop</code>) הגיע ל-timeout ונהרג באמצע <code>helm upgrade</code>. מאז כל deploy נכשל עם <code>another operation (install/upgrade/rollback) is in progress</code>. השירות עצמו עדיין עובד. תשחרר את Helm בלי השבתה, ואז תשלח את הגרסה הבאה כך ש-rollout רע יבטל את עצמו, ותראה מה קורה בלי רשת הביטחון הזאת."
    },
    lessons: ["k8s-helm-deep", "k8s-helm-gitops", "k8s-deployments"],
    commands: ["helm list -n shop [-a | --pending]", "helm history <release> -n shop", "helm status <release> -n shop", "helm rollback <release> [revision] -n shop", "helm upgrade <release> <chart> -n shop [--reuse-values] [--set k=v] [--atomic] [--wait] [--timeout 60s]", "kubectl get secrets -n shop", "kubectl get pods,deploy -n shop"],
    view: ["k8s"],
    setup(W, E) {
      I.labCluster(W, E, { namespaces: ["shop"] });
      E.helmRun(W, `repo add podinfo ${PODINFO}`);
      E.helmRun(W, "install checkout podinfo/podinfo -n shop --version 6.7.1 --set replicaCount=3", -7200);
      E.helmRun(W, "upgrade checkout podinfo/podinfo -n shop --version 6.8.0 --set replicaCount=3", -3600);
      // the CI job was killed right after Helm wrote revision 3 as pending-upgrade, before it applied anything
      const r2 = E.helmLast(W, "checkout", "shop"), r3 = E.clone(r2);
      Object.assign(r3, { revision: 3, updated: W.now - 600 });
      W.helm.releases.push(r3);
      E.helmSetStatus(W, "checkout", "shop", "pending-upgrade", "Preparing upgrade");
    },
    tasks: [
      { id: "repro", t: { en: "Reproduce the CI error: run the deploy yourself.<pre>helm upgrade checkout podinfo/podinfo -n shop --version 6.8.0 --reuse-values</pre>", he: "שחזר את השגיאה מה-CI: הרץ את ה-deploy בעצמך.<pre>helm upgrade checkout podinfo/podinfo -n shop --version 6.8.0 --reuse-values</pre>" },
        why: { en: "Helm takes a lock per release by writing the next revision with status <b>pending-upgrade</b> before it changes anything. A normal run flips it to <b>deployed</b> or <b>failed</b> at the end. The killed job never reached the end, so the lock stayed.", he: "Helm לוקח נעילה על release בכך שהוא כותב את ה-revision הבא בסטטוס <b>pending-upgrade</b> לפני שהוא משנה משהו. ריצה רגילה הופכת אותו ל-<b>deployed</b> או ל-<b>failed</b> בסוף. ה-job שנהרג לא הגיע לסוף, אז הנעילה נשארה." },
        hints: [{ en: "Copy the command from the task.", he: "העתק את הפקודה מהמשימה." }],
        check: (Q) => Q.ran(/^helm upgrade checkout\b/) },
      { id: "find", t: { en: "Find the stuck revision. First try <code>helm list -n shop</code>: is <code>checkout</code> even there? Then list <b>all</b> releases and read the release history.", he: "מצא את ה-revision התקוע. קודם נסה <code>helm list -n shop</code>: האם <code>checkout</code> בכלל מופיע? אחר כך הצג את <b>כל</b> ה-releases וקרא את ההיסטוריה של ה-release." },
        why: { en: "Plain <code>helm list</code> shows only <b>deployed</b> and <b>failed</b> releases, so the one in trouble is invisible: a classic way to lose 20 minutes. <code>helm list -a</code> shows it, and <code>helm history</code> shows revision 3 as <b>pending-upgrade</b>, \"Preparing upgrade\", while revision 2 is still <b>deployed</b>: that's what is actually running.", he: "<code>helm list</code> רגיל מציג רק releases בסטטוס <b>deployed</b> ו-<b>failed</b>, אז זה שבבעיה בלתי נראה: דרך קלאסית לאבד 20 דקות. <code>helm list -a</code> מציג אותו, ו-<code>helm history</code> מראה את revision 3 בסטטוס <b>pending-upgrade</b>, \"Preparing upgrade\", בזמן ש-revision 2 עדיין <b>deployed</b>: זה מה שבאמת רץ." },
        hints: [{ en: "<code>helm list</code> has <code>-a</code> (all) and <code>--pending</code>.", he: "ל-<code>helm list</code> יש <code>-a</code> (הכל) ו-<code>--pending</code>." }, { en: "<code>helm list -n shop -a</code>, then <code>helm history checkout -n shop</code>", he: "<code>helm list -n shop -a</code>, ואז <code>helm history checkout -n shop</code>" }],
        check: (Q) => Q.ran(/^helm (list|ls)\b.*(\s-a\b|--all\b|--pending)/) && Q.ran(/^helm hist(ory)? checkout\b/) },
      { id: "unstick", t: { en: "Decide how to release the lock safely.", he: "החלט איך לשחרר את הנעילה בבטחה." },
        ask: {
          q: { en: "checkout is stuck in pending-upgrade; revision 2 is the last good one and is serving traffic. What do you do?", he: "checkout תקוע ב-pending-upgrade; revision 2 הוא האחרון התקין והוא מקבל תעבורה. מה אתה עושה?" },
          options: [
            { en: "helm uninstall checkout, then install it again", he: "<code>helm uninstall checkout</code>, ואז להתקין שוב" },
            { en: "helm rollback checkout 2: a new revision from the last good one, which also clears the pending state", he: "<code>helm rollback checkout 2</code>: revision חדש מהאחרון התקין, שגם מנקה את מצב ה-pending" },
            { en: "kubectl delete deployment checkout-podinfo, so the next upgrade recreates it", he: "<code>kubectl delete deployment checkout-podinfo</code>, כדי שה-upgrade הבא ייצור אותו מחדש" },
            { en: "kubectl delete secret sh.helm.release.v1.checkout.v3 -n shop", he: "למחוק ידנית את ה-Secret של revision 3: <code>kubectl delete secret sh.helm.release.v1.checkout.v3 -n shop</code>" }
          ],
          answer: 1,
          why: [{ en: "Uninstall deletes the Deployment and the Service: a full outage for checkout, and the release history is gone too.", he: "uninstall מוחק את ה-Deployment ואת ה-Service: השבתה מלאה של checkout, וגם ההיסטוריה של ה-release נעלמת." }, null, { en: "Deleting the Deployment kills every checkout pod, and Helm is still locked: the next upgrade fails with the same error.", he: "מחיקת ה-Deployment הורגת כל Pod של checkout, ו-Helm עדיין נעול: ה-upgrade הבא ייכשל עם אותה שגיאה." }, { en: "It works and you'll see it in blog posts, but you are editing Helm's database by hand and erasing evidence. Keep it for when rollback itself fails.", he: "זה עובד ותראה את זה בפוסטים, אבל אתה עורך ביד את בסיס הנתונים של Helm ומוחק ראיות. תשמור את זה למקרה ש-rollback עצמו נכשל." }],
          explain: { en: "Right. rollback re-applies revision 2 (what is running anyway, so no pod restarts), records it as revision 4, and marks the stuck revision superseded. The history keeps the full story.", he: "נכון. rollback מחיל שוב את revision 2 (מה שרץ בכל מקרה, אז אף Pod לא מתאתחל), רושם אותו כ-revision 4, ומסמן את ה-revision התקוע כ-superseded. ההיסטוריה שומרת את כל הסיפור." }
        },
        hints: [{ en: "Which option changes nothing for users, and keeps Helm's records honest?", he: "איזו אפשרות לא משנה כלום למשתמשים, ושומרת על הרישומים של Helm אמינים?" }] },
      { id: "rollback", t: { en: "Do it: roll back to revision 2, then confirm in the history that nothing is pending anymore.", he: "בצע: עשה rollback ל-revision 2, ואז ודא בהיסטוריה ששום דבר כבר לא pending." },
        why: { en: "Revision 4 is <b>deployed</b>, \"Rollback to 2\", and revision 3 is <b>superseded</b>. Deploys can flow again. The real fix belongs in CI: a concurrency lock per release (so two jobs never upgrade at once), and a job timeout longer than Helm's own <code>--timeout</code> so Helm can finish and clean up.", he: "revision 4 הוא <b>deployed</b>, \"Rollback to 2\", ו-revision 3 הוא <b>superseded</b>. אפשר לעשות deploy שוב. התיקון האמיתי שייך ל-CI: נעילת concurrency לכל release (כדי ששני jobs לא יעשו upgrade במקביל), ו-timeout של ה-job ארוך מה-<code>--timeout</code> של Helm עצמו, כדי ש-Helm יספיק לסיים ולנקות." },
        hints: [{ en: "<code>helm rollback checkout 2 -n shop</code>, then <code>helm history checkout -n shop</code>", he: "<code>helm rollback checkout 2 -n shop</code>, ואז <code>helm history checkout -n shop</code>" }],
        check: (Q) => { const h = hist(Q), last = h[h.length - 1]; return !!last && last.status === "deployed" && last.description === "Rollback to 2" && !h.some(r => /^pending/.test(r.status)) && after(Q, /^helm rollback checkout\b/, /^helm hist(ory)? checkout\b/); } },
      { id: "atomic", t: { en: "The product team asks for image tag <b>6.9.0</b>. Ship it with a safety net: <code>--reuse-values --set image.tag=6.9.0 --atomic --timeout 60s</code>. What does Helm report, and what is running afterwards?", he: "צוות המוצר מבקש את tag ה-image <b>6.9.0</b>. שלח אותו עם רשת ביטחון: <code>--reuse-values --set image.tag=6.9.0 --atomic --timeout 60s</code>. מה Helm מדווח, ומה רץ אחרי זה?" },
        why: { en: "6.9.0 was never published, so the new pods sat in <b>ImagePullBackOff</b>. <code>--atomic</code> implies <code>--wait</code>: Helm waited up to 60 s for the Deployment to become ready, marked the revision <b>failed</b>, and rolled back by itself. Users never noticed. In Helm 4 the flag is called <code>--rollback-on-failure</code>.", he: "6.9.0 אף פעם לא פורסם, אז ה-Pod-ים החדשים נתקעו ב-<b>ImagePullBackOff</b>. <code>--atomic</code> כולל <code>--wait</code>: Helm חיכה עד 60 שניות שה-Deployment יהיה ready, סימן את ה-revision כ-<b>failed</b>, ועשה rollback לבד. המשתמשים לא הרגישו כלום. ב-Helm 4 הדגל נקרא <code>--rollback-on-failure</code>." },
        hints: [{ en: "Start from the command in the first task and add the flags from this one.", he: "התחל מהפקודה של המשימה הראשונה והוסף את הדגלים מהמשימה הזאת." }, { en: "<code>helm upgrade checkout podinfo/podinfo -n shop --version 6.8.0 --reuse-values --set image.tag=6.9.0 --atomic --timeout 60s</code>, then <code>helm history checkout -n shop</code>", he: "<code>helm upgrade checkout podinfo/podinfo -n shop --version 6.8.0 --reuse-values --set image.tag=6.9.0 --atomic --timeout 60s</code>, ואז <code>helm history checkout -n shop</code>" }],
        check: (Q) => { const h = hist(Q); return h.some(r => r.status === "failed" && tagOf(r) === "6.9.0") && Q.ran(/--atomic|--rollback-on-failure/) && !/:6\.9\.0$/.test(Q.k.image("checkout-podinfo", "shop") || "") && Q.k.deployReady("checkout-podinfo", "shop"); } },
      { id: "nowait", t: { en: "Now see the world without the net: run the same upgrade <b>without</b> <code>--atomic</code>. What status does Helm print? Then look at the pods.", he: "עכשיו תראה את העולם בלי הרשת: הרץ את אותו upgrade <b>בלי</b> <code>--atomic</code>. איזה סטטוס Helm מדפיס? אחר כך תסתכל על ה-Pod-ים." },
        why: { en: "Helm says <b>STATUS: deployed</b> while pods are in ImagePullBackOff. Without <code>--wait</code>, \"deployed\" only means the API server accepted the YAML. The rolling update kept old pods serving (maxUnavailable), so the damage is partial: one pod down, the rollout stuck.", he: "Helm אומר <b>STATUS: deployed</b> בזמן שה-Pod-ים ב-ImagePullBackOff. בלי <code>--wait</code>, \"deployed\" אומר רק שה-API server קיבל את ה-YAML. ה-rolling update השאיר Pod-ים ישנים עונים (maxUnavailable), אז הנזק חלקי: Pod אחד למטה, וה-rollout תקוע." },
        hints: [{ en: "Same command, drop <code>--atomic --timeout 60s</code>. Then <code>kubectl get pods -n shop</code>.", he: "אותה פקודה, בלי <code>--atomic --timeout 60s</code>. ואז <code>kubectl get pods -n shop</code>." }],
        check: (Q) => hist(Q).some(r => tagOf(r) === "6.9.0" && r.description === "Upgrade complete") && after(Q, /^helm upgrade checkout\b.*6\.9\.0/, /^k(ubectl)? get (po|pods?|all)\b.*shop/) },
      { id: "repair", t: { en: "Undo the broken release and wait until checkout is fully ready again.", he: "בטל את ה-release השבור וחכה ש-checkout יהיה שוב ready לגמרי." },
        why: { en: "<code>helm rollback checkout -n shop</code> with no revision goes to the previous one. You recovered in seconds because Helm had the last good manifest. Compare: with <code>--atomic</code> this step never needed a human.", he: "<code>helm rollback checkout -n shop</code> בלי revision חוזר לקודם. התאוששת תוך שניות כי ל-Helm היה ה-manifest התקין האחרון. השווה: עם <code>--atomic</code> הצעד הזה בכלל לא היה צריך בן אדם." },
        hints: [{ en: "<code>helm rollback checkout -n shop</code>, then <code>kubectl get deploy -n shop</code>", he: "<code>helm rollback checkout -n shop</code>, ואז <code>kubectl get deploy -n shop</code>" }],
        check: (Q) => { const h = hist(Q), last = h[h.length - 1]; return h.some(r => tagOf(r) === "6.9.0" && r.description === "Upgrade complete") && last.status === "deployed" && tagOf(last) !== "6.9.0" && Q.k.deployReady("checkout-podinfo", "shop"); } },
      { id: "ci", t: { en: "Decide: what should the deploy step in CI look like from now on?", he: "החלט: איך שלב ה-deploy ב-CI צריך להיראות מעכשיו?" },
        ask: {
          q: { en: "Pick the CI deploy design", he: "בחר את התכנון של ה-deploy ב-CI" },
          options: [
            { en: "helm upgrade --install with --atomic (Helm 4: --rollback-on-failure) and a --timeout sized to the rollout, one job at a time per release, and a job timeout longer than Helm's", he: "<code>helm upgrade --install</code> עם <code>--atomic</code> (ב-Helm 4: <code>--rollback-on-failure</code>) ו-<code>--timeout</code> שמתאים לאורך ה-rollout, job אחד בכל פעם לכל release, ו-timeout של ה-job ארוך יותר מזה של Helm" },
            { en: "helm install, and if it fails, helm uninstall and try again", he: "<code>helm install</code>, ואם זה נכשל, <code>helm uninstall</code> ולנסות שוב" },
            { en: "helm upgrade --force on every deploy, so stuck states are overwritten", he: "<code>helm upgrade --force</code> בכל deploy, כדי שמצבים תקועים יידרסו" }
          ],
          answer: 0,
          why: [null, { en: "Uninstall on failure turns every bad deploy into an outage and throws away the history you need to debug.", he: "uninstall בכל כישלון הופך כל deploy רע להשבתה וזורק את ההיסטוריה שצריך לדיבאג." }, { en: "--force deletes and recreates resources that can't be patched: downtime, and it doesn't clear a pending-upgrade lock.", he: "<code>--force</code> מוחק ויוצר מחדש משאבים שאי אפשר לעשות להם patch: השבתה, והוא לא משחרר נעילת pending-upgrade." }],
          explain: { en: "Right. Idempotent command, automatic rollback on failure, no concurrent upgrades, and Helm always gets to finish. Many teams go one step further and let a GitOps controller do the deploy.", he: "נכון. פקודה idempotent, rollback אוטומטי בכישלון, בלי upgrades במקביל, ו-Helm תמיד מספיק לסיים. הרבה צוותים הולכים צעד אחד קדימה ונותנים ל-controller של GitOps לעשות את ה-deploy." }
        },
        hints: [{ en: "Which design would have prevented both of today's problems?", he: "איזה תכנון היה מונע את שתי הבעיות של היום?" }] }
    ],
    debrief: {
      en: "Senior Helm is about release state, not templates. You found a release that <code>helm list</code> hides, understood <b>pending-upgrade</b> as a lock left by a killed process, and released it with a rollback instead of surgery on Secrets. Then you compared <code>--atomic</code> (wait, fail, roll back by itself) with a plain upgrade that reports <b>deployed</b> over broken pods. Takeaway: \"deployed\" is a fact about the API server; \"healthy\" needs <code>--wait</code>.",
      he: "Helm ברמת senior עוסק במצב של releases, לא ב-templates. מצאת release ש-<code>helm list</code> מסתיר, הבנת ש-<b>pending-upgrade</b> הוא נעילה שהשאיר תהליך שנהרג, ושחררת אותה עם rollback במקום ניתוח של Secrets. אחר כך השווית בין <code>--atomic</code> (מחכה, נכשל, עושה rollback לבד) לבין upgrade רגיל שמדווח <b>deployed</b> מעל Pod-ים שבורים. השורה התחתונה: \"deployed\" זו עובדה על ה-API server; \"healthy\" דורש <code>--wait</code>."
    },
    followups: [
      { level: 2, q: { en: "A release shows STATUS deployed but its pods are in ImagePullBackOff. How is that possible?", he: "release מראה STATUS deployed אבל ה-Pod-ים שלו ב-ImagePullBackOff. איך זה ייתכן?" }, a: { en: "Without --wait, Helm marks the revision deployed as soon as the API server accepts all objects. Pulling images and passing readiness happen later, in the kubelet. Use --wait (or --atomic) with a sensible --timeout, and alert on rollout state (kube_deployment_status_* metrics), not on Helm's status.", he: "בלי <code>--wait</code>, Helm מסמן את ה-revision כ-deployed ברגע שה-API server מקבל את כל האובייקטים. הורדת images ומעבר readiness קורים אחר כך, ב-kubelet. השתמש ב-<code>--wait</code> (או <code>--atomic</code>) עם <code>--timeout</code> סביר, ותעשה alerts על מצב ה-rollout (מטריקות kube_deployment_status_*), לא על הסטטוס של Helm." } },
      { level: 3, q: { en: "What causes \"another operation (install/upgrade/rollback) is in progress\", how do you recover, and how do you prevent it?", he: "מה גורם ל-\"another operation (install/upgrade/rollback) is in progress\", איך מתאוששים, ואיך מונעים?" }, a: { en: "Helm writes the new revision as pending-install/upgrade/rollback before acting and finalizes it at the end; if the process dies (CI timeout, cancelled job, Ctrl-C, lost connection) the pending record stays and blocks the next operation. Recover with helm rollback to the last deployed revision (or, if that fails, delete the pending release Secret). Prevent with one deploy at a time per release (CI concurrency groups), CI job timeouts longer than Helm's --timeout, and never cancelling a running helm.", he: "Helm כותב את ה-revision החדש כ-pending-install/upgrade/rollback לפני שהוא פועל ומסיים אותו בסוף; אם התהליך מת (timeout של CI, job שבוטל, Ctrl-C, חיבור שנפל) רשומת ה-pending נשארת וחוסמת את הפעולה הבאה. מתאוששים עם helm rollback ל-revision האחרון שהיה deployed (ואם זה נכשל, מוחקים את ה-Secret של ה-release התקוע). מונעים עם deploy אחד בכל פעם לכל release (concurrency groups ב-CI), timeouts של jobs ארוכים מה-<code>--timeout</code> של Helm, ובלי לבטל helm שרץ." } },
      { level: 3, q: { en: "What exactly does --atomic do, and what are its downsides?", he: "מה בדיוק <code>--atomic</code> עושה, ומה החסרונות שלו?" }, a: { en: "It turns on --wait; if the install or upgrade fails or doesn't become ready within --timeout (default 5m), Helm rolls back an upgrade to the previous revision, or uninstalls a failed first install. Downsides: the failed pods are gone by the time you look, so capture events and logs in the pipeline; a too-short timeout rolls back slow but healthy rollouts; on a first install it deletes everything it created; and it only watches what Helm waits for (Deployments, StatefulSets, Jobs with --wait-for-jobs), not your SLOs. Helm 4 renamed it --rollback-on-failure.", he: "הוא מפעיל <code>--wait</code>; אם ה-install או ה-upgrade נכשל או לא נהיה ready בתוך <code>--timeout</code> (ברירת מחדל 5m), Helm עושה rollback ל-upgrade ל-revision הקודם, או uninstall להתקנה ראשונה שנכשלה. חסרונות: ה-Pod-ים שנכשלו כבר לא קיימים כשאתה מסתכל, אז תשמור events ולוגים ב-pipeline; timeout קצר מדי עושה rollback ל-rollouts איטיים אבל תקינים; בהתקנה ראשונה הוא מוחק את כל מה שיצר; והוא מסתכל רק על מה ש-Helm מחכה לו (Deployments, StatefulSets, Jobs עם <code>--wait-for-jobs</code>), לא על ה-SLOs שלך. ב-Helm 4 שינו את שמו ל-<code>--rollback-on-failure</code>." } },
      { level: 4, q: { en: "Helm from CI, or Helm rendered by Argo CD? What changes operationally?", he: "Helm מ-CI, או Helm שמרונדר על ידי Argo CD? מה משתנה מבחינה תפעולית?" }, a: { en: "With Argo CD, Helm is only a renderer (helm template): there are no Helm releases or release Secrets in the cluster, helm list is empty, and rollback means a Git revert. You gain drift detection and self-heal, a pull model (no cluster credentials in CI), and one audit trail in Git. You lose Helm's lifecycle features: lookup returns nothing, Helm hooks are mapped to Argo hooks (mostly compatible), and --atomic/--wait semantics are replaced by Argo health checks and, for real safety, progressive delivery (Argo Rollouts). Migration: adopt existing releases by pointing an Application at the same chart and values, then delete the release Secrets.", he: "עם Argo CD, Helm הוא רק renderer (helm template): אין releases של Helm ואין Secrets של releases ב-cluster, helm list ריק, ו-rollback אומר revert ב-Git. מרוויחים זיהוי drift ו-self-heal, מודל pull (בלי credentials של ה-cluster ב-CI), ו-audit trail אחד ב-Git. מפסידים את תכונות מחזור החיים של Helm: lookup לא מחזיר כלום, hooks של Helm ממופים ל-hooks של Argo (ברובם תואמים), והסמנטיקה של <code>--atomic</code>/--wait מוחלפת ב-health checks של Argo ובשביל ביטחון אמיתי ב-progressive delivery (Argo Rollouts). מיגרציה: לאמץ releases קיימים על ידי Application שמצביע על אותו chart ואותם values, ואז למחוק את ה-Secrets של ה-releases." } }
    ],
    solution: ["helm upgrade checkout podinfo/podinfo -n shop --version 6.8.0 --reuse-values", "helm list -n shop", "helm list -n shop -a", "helm history checkout -n shop", { answer: "unstick" },
      "helm rollback checkout 2 -n shop", "helm history checkout -n shop",
      "helm upgrade checkout podinfo/podinfo -n shop --version 6.8.0 --reuse-values --set image.tag=6.9.0 --atomic --timeout 60s", "helm history checkout -n shop",
      "helm upgrade checkout podinfo/podinfo -n shop --version 6.8.0 --reuse-values --set image.tag=6.9.0", "sleep 10", "kubectl get pods -n shop",
      "helm rollback checkout -n shop", "sleep 20", "kubectl get deploy -n shop", { answer: "ci" }]
  });

  // ======================================================================
  // 4. GitOps, Mid: Argo CD basics
  // ======================================================================
  const CFG = "/home/dev/lab/platform-config";
  I.labs.push({
    id: "gitops-argocd-basics", topic: "gitops", level: 2, icon: "🐙", minutes: 20,
    title: { en: "Argo CD from zero: Git is the deploy button", he: "Argo CD מאפס: Git הוא כפתור ה-deploy" },
    brief: {
      en: "Your team is moving from \"<code>kubectl apply</code> from laptops\" to <b>GitOps</b>. Argo CD is already installed in the practice cluster, and the repo <code>platform-config</code> is cloned in your lab folder. Hand the podinfo app to Argo CD, change it the GitOps way, and then watch what happens when someone \"just quickly\" fixes production by hand.",
      he: "הצוות שלך עובר מ-\"<code>kubectl apply</code> מהמחשבים\" ל-<b>GitOps</b>. Argo CD כבר מותקן ב-cluster התרגול, וה-repo <code>platform-config</code> נמצא אצלך בתיקיית המעבדה. תמסור את האפליקציה podinfo ל-Argo CD, תשנה אותה בדרך של GitOps, ואז תראה מה קורה כשמישהו \"רק רגע\" מתקן את production ביד."
    },
    lessons: ["k8s-argocd", "k8s-helm-gitops", "git-workflow"],
    commands: ["cd platform-config", "git status | log --oneline | diff | add | commit -m | push", "cat <file>, nano <file>, sed -i 's/a/b/' <file>", "kubectl apply -f <file>", "argocd app list", "argocd app get <app> [--refresh]", "argocd app history <app>", "kubectl get pods,deploy -n podinfo", "kubectl scale deploy <name> -n <ns> --replicas=N"],
    view: ["k8s", "git", "argo"],
    setup(W, E) {
      const c = I.labCluster(W, E); E.argoInstall(W, c);
      E.gitInit(W, CFG, { remote: REPO, protected: true, commits: [
        { msg: "Bootstrap the platform-config repo", files: { "README.md": "# platform-config\n\nEverything that runs in the cluster, as YAML. Argo CD deploys this repo.\n" } },
        { msg: "Add podinfo (2 replicas)", files: { "apps/podinfo/deployment.yaml": deployYaml({ replicas: 2, tag: "6.8.0" }), "apps/podinfo/service.yaml": serviceYaml } },
        { msg: "Add the Argo CD Application for podinfo", files: { "argocd/podinfo.yaml": appYaml("podinfo", "apps/podinfo", "podinfo") } }
      ] });
    },
    tasks: [
      { id: "explore", t: { en: "Go into the repo (<code>cd platform-config</code>) and look around: is your copy clean, and what does the commit history say?", he: "היכנס ל-repo (<code>cd platform-config</code>) ותסתכל מסביב: העותק שלך נקי, ומה היסטוריית ה-commit-ים אומרת?" },
        why: { en: "Three commits, each one a readable change: that history <b>is</b> the deploy log in GitOps. <code>git status</code> says your copy matches what you last pulled from the server.", he: "שלושה commit-ים, כל אחד שינוי קריא: ההיסטוריה הזאת <b>היא</b> יומן ה-deploy ב-GitOps. <code>git status</code> אומר שהעותק שלך תואם למה שמשכת לאחרונה מהשרת." },
        hints: [{ en: "<code>cd platform-config</code>, then <code>git status</code> and <code>git log --oneline</code>", he: "<code>cd platform-config</code>, ואז <code>git status</code> ו-<code>git log --oneline</code>" }],
        check: (Q) => Q.ran(/^git log\b/) },
      { id: "read", t: { en: "Read <code>argocd/podinfo.yaml</code>. Which repo and path does it watch, and which namespace does it deploy to?", he: "קרא את <code>argocd/podinfo.yaml</code>. על איזה repo ו-path הוא מסתכל, ולאיזה namespace הוא עושה deploy?" },
        why: { en: "An <b>Application</b> answers three questions: <b>source</b> (repo, path, revision: what), <b>destination</b> (cluster and namespace: where) and <b>syncPolicy</b> (how). <code>automated</code> means sync on every new commit, <code>prune</code> means delete what was removed from Git, <code>selfHeal</code> means undo manual changes.", he: "<b>Application</b> עונה על שלוש שאלות: <b>source</b> (repo, path, revision: מה), <b>destination</b> (cluster ו-namespace: לאן) ו-<b>syncPolicy</b> (איך). <code>automated</code> אומר sync על כל commit חדש, <code>prune</code> אומר למחוק את מה שהוסר מ-Git, ו-<code>selfHeal</code> אומר לבטל שינויים ידניים." },
        hints: [{ en: "<code>cat argocd/podinfo.yaml</code>", he: "<code>cat argocd/podinfo.yaml</code>" }],
        check: (Q) => Q.ran(/^(cat|less|more|nano|vi|vim|code|edit)\s+\S*argocd\/podinfo\.yaml/) },
      { id: "apply", t: { en: "Hand the app to Argo CD: apply the Application manifest. Then check the app until it is <b>Synced</b> and <b>Healthy</b>.", he: "תמסור את האפליקציה ל-Argo CD: תעשה apply ל-manifest של ה-Application. אחר כך בדוק את ה-app עד שהוא <b>Synced</b> ו-<b>Healthy</b>." },
        why: { en: "This is the last <code>kubectl apply</code> you need for this app. From now on Argo CD clones the repo, renders <code>apps/podinfo</code>, compares it with the cluster and applies the difference. <b>Synced</b> = the cluster matches Git; <b>Healthy</b> = the pods actually work. Two different questions.", he: "זה ה-<code>kubectl apply</code> האחרון שתצטרך בשביל האפליקציה הזאת. מעכשיו Argo CD עושה clone ל-repo, מרנדר את <code>apps/podinfo</code>, משווה ל-cluster ומחיל את ההבדל. <b>Synced</b> = ה-cluster תואם ל-Git; <b>Healthy</b> = ה-Pod-ים באמת עובדים. שתי שאלות שונות." },
        hints: [{ en: "<code>kubectl apply -f argocd/podinfo.yaml</code>", he: "<code>kubectl apply -f argocd/podinfo.yaml</code>" }, { en: "Then <code>argocd app get podinfo</code> (again after a few seconds, or <code>sleep 10</code>).", he: "ואז <code>argocd app get podinfo</code> (שוב אחרי כמה שניות, או <code>sleep 10</code>)." }],
        check: (Q) => Q.argo.ok("podinfo") && Q.ran(/^argocd app (get|wait|list)\b/) },
      { id: "pods", t: { en: "Look at what Argo CD created in the <code>podinfo</code> namespace.", he: "תסתכל מה Argo CD יצר ב-namespace <code>podinfo</code>." },
        why: { en: "The namespace didn't exist: <code>CreateNamespace=true</code> made it. Run <code>kubectl get deploy podinfo -n podinfo -o yaml</code> and you'll find the annotation <code>argocd.argoproj.io/tracking-id</code>: that's how Argo CD knows which live objects belong to which app.", he: "ה-namespace לא היה קיים: <code>CreateNamespace=true</code> יצר אותו. הרץ <code>kubectl get deploy podinfo -n podinfo -o yaml</code> ותמצא את ה-annotation <code>argocd.argoproj.io/tracking-id</code>: ככה Argo CD יודע אילו אובייקטים חיים שייכים לאיזה app." },
        hints: [{ en: "<code>kubectl get pods -n podinfo</code>", he: "<code>kubectl get pods -n podinfo</code>" }],
        check: (Q) => Q.ran(/^k(ubectl)? get\b.*(-n podinfo|--namespace[= ]podinfo)/) },
      { id: "gitops", t: { en: "Scale podinfo to <b>3 replicas</b> the GitOps way: change the file, commit, push. Then ask Argo CD to look at Git now, and wait for 3 ready pods.", he: "תגדיל את podinfo ל-<b>3 replicas</b> בדרך של GitOps: לשנות את הקובץ, commit, push. אחר כך בקש מ-Argo CD להסתכל על Git עכשיו, וחכה ל-3 Pod-ים ready." },
        why: { en: "You never touched the cluster. The commit is the change request, the push is the deploy, and the history records who, what and why. Argo CD checks Git every 3 minutes by default (this lab: every 20 s); <code>--refresh</code> or a Git webhook makes it look immediately.", he: "לא נגעת ב-cluster בכלל. ה-commit הוא בקשת השינוי, ה-push הוא ה-deploy, וההיסטוריה רושמת מי, מה ולמה. Argo CD בודק את Git כל 3 דקות כברירת מחדל (במעבדה: כל 20 שניות); <code>--refresh</code> או webhook של Git גורמים לו להסתכל מיד." },
        hints: [{ en: "Edit <code>apps/podinfo/deployment.yaml</code>: <code>sed -i 's/replicas: 2/replicas: 3/' apps/podinfo/deployment.yaml</code>", he: "ערוך את <code>apps/podinfo/deployment.yaml</code>: <code>sed -i 's/replicas: 2/replicas: 3/' apps/podinfo/deployment.yaml</code>" }, { en: "<code>git add apps/podinfo/deployment.yaml</code>, <code>git commit -m \"Scale podinfo to 3\"</code>, <code>git push</code>, then <code>argocd app get podinfo --refresh</code>", he: "<code>git add apps/podinfo/deployment.yaml</code>, <code>git commit -m \"Scale podinfo to 3\"</code>, <code>git push</code>, ואז <code>argocd app get podinfo --refresh</code>" }],
        check: (Q) => /replicas: 3\b/.test(Q.git.remoteFile("apps/podinfo/deployment.yaml") || "") && (Q.k.get("Deployment", "podinfo", "podinfo") || { spec: {} }).spec.replicas === 3 && Q.k.deployReady("podinfo", "podinfo") },
      { id: "drift", t: { en: "During an incident, someone \"helps\": <code>kubectl scale deployment podinfo -n podinfo --replicas=6</code>. Run it, then check the app and the Deployment a few times over the next 10 seconds.", he: "באמצע תקלה, מישהו \"עוזר\": <code>kubectl scale deployment podinfo -n podinfo --replicas=6</code>. הרץ את זה, ואז בדוק את ה-app ואת ה-Deployment כמה פעמים במהלך 10 השניות הבאות." },
        why: { en: "For a few seconds the app was <b>OutOfSync</b>: the live Deployment said 6, Git said 3. Then <b>selfHeal</b> re-applied Git and the extra pods were removed. The manual fix lasted seconds. In GitOps, a change that isn't in Git is a change that will be undone.", he: "לכמה שניות ה-app היה <b>OutOfSync</b>: ה-Deployment החי אמר 6, Git אמר 3. ואז <b>selfHeal</b> החיל שוב את Git וה-Pod-ים העודפים הוסרו. התיקון הידני החזיק שניות. ב-GitOps, שינוי שלא נמצא ב-Git הוא שינוי שיבוטל." },
        hints: [{ en: "Run the scale command from the task, then <code>argocd app get podinfo</code>, <code>sleep 6</code>, and <code>kubectl get deploy -n podinfo</code>.", he: "הרץ את פקודת ה-scale מהמשימה, ואז <code>argocd app get podinfo</code>, <code>sleep 6</code>, ו-<code>kubectl get deploy -n podinfo</code>." }],
        check: (Q) => { const s = Q.argo.sim("podinfo"), d = Q.k.get("Deployment", "podinfo", "podinfo"); return !!s && s.drift.some(x => x.how === "kubectl scale") && s.heals >= 1 && !!d && d.spec.replicas === 3 && after(Q, /^k(ubectl)? scale\b/, /^(argocd app get|k(ubectl)? get)\b/); } },
      { id: "history", t: { en: "Read the app's sync history. Can you spot the sync that undid the manual change?", he: "קרא את היסטוריית ה-sync של ה-app. אתה מזהה את ה-sync שביטל את השינוי הידני?" },
        why: { en: "Each successful sync is recorded with the Git commit it deployed. The self-heal sync shows the <b>same</b> commit as the one before it: nothing changed in Git, the cluster was put back to match it.", he: "כל sync מוצלח נרשם יחד עם ה-commit מ-Git שהוא עשה לו deploy. ה-sync של ה-self-heal מראה את <b>אותו</b> commit כמו זה שלפניו: שום דבר לא השתנה ב-Git, ה-cluster הוחזר להתאים לו." },
        hints: [{ en: "<code>argocd app history podinfo</code>", he: "<code>argocd app history podinfo</code>" }],
        check: (Q) => Q.ran(/^argocd app history\b/) },
      { id: "why", t: { en: "Decide: why did the replicas go back to 3?", he: "החלט: למה ה-replicas חזרו ל-3?" },
        ask: {
          q: { en: "Who put the replicas back to 3?", he: "מי החזיר את ה-replicas ל-3?" },
          options: [
            { en: "The ReplicaSet controller always returns a Deployment to its original size", he: "ה-ReplicaSet controller תמיד מחזיר Deployment לגודל המקורי שלו" },
            { en: "Argo CD saw the live Deployment differ from Git and, because selfHeal is on, applied Git again", he: "Argo CD ראה שה-Deployment החי שונה מ-Git, ובגלל ש-selfHeal פועל, החיל שוב את Git" },
            { en: "kubectl scale is blocked in namespaces that Argo CD manages", he: "הפקודה <code>kubectl scale</code> חסומה ב-namespaces ש-Argo CD מנהל" }
          ],
          answer: 1,
          why: [{ en: "The ReplicaSet follows whatever the Deployment says. It would have happily kept 6 pods.", he: "ה-ReplicaSet עושה מה שה-Deployment אומר. הוא היה שמח להשאיר 6 Pod-ים." }, null, { en: "kubectl did change it: you saw 6 pods start. Nothing blocks it (RBAC could, but doesn't here). Argo CD undid it afterwards.", he: "kubectl כן שינה: ראית 6 Pod-ים עולים. שום דבר לא חוסם את זה (RBAC יכול, אבל לא כאן). Argo CD ביטל את זה אחר כך." }],
          explain: { en: "Right. Argo CD watches Git and the cluster. With selfHeal it fixes drift within seconds; without it, the app just shows OutOfSync until someone syncs.", he: "נכון. Argo CD מסתכל גם על Git וגם על ה-cluster. עם selfHeal הוא מתקן drift תוך שניות; בלעדיו, ה-app רק מראה OutOfSync עד שמישהו עושה sync." }
        },
        hints: [{ en: "Look at <code>argocd app history podinfo</code>: who made the last sync?", he: "תסתכל ב-<code>argocd app history podinfo</code>: מי עשה את ה-sync האחרון?" }] }
    ],
    debrief: {
      en: "You did the whole GitOps loop. An Application tells Argo CD what to deploy (repo + path), where (namespace) and how (auto-sync, prune, selfHeal). A change is a commit; the push is the deploy. Argo CD reports two things: <b>sync</b> (does the cluster match Git?) and <b>health</b> (does it work?). A manual change to a managed object is drift, and selfHeal reverts it. If it isn't in Git, it isn't real.",
      he: "עברת את כל לולאת ה-GitOps. Application אומר ל-Argo CD מה לעשות לו deploy (repo + path), לאן (namespace) ואיך (auto-sync, prune, selfHeal). שינוי הוא commit; ה-push הוא ה-deploy. Argo CD מדווח שני דברים: <b>sync</b> (האם ה-cluster תואם ל-Git?) ו-<b>health</b> (האם זה עובד?). שינוי ידני באובייקט מנוהל הוא drift, ו-selfHeal מבטל אותו. אם זה לא ב-Git, זה לא אמיתי."
    },
    followups: [
      { level: 1, q: { en: "What is GitOps, in one sentence, and what are its principles?", he: "מה זה GitOps, במשפט אחד, ומה העקרונות שלו?" }, a: { en: "GitOps means the desired state of your systems lives in Git and an agent in the cluster keeps the real state equal to it. The OpenGitOps principles: declarative (you describe the state, not the steps), versioned and immutable (Git history), pulled automatically (an agent pulls, nobody pushes into the cluster), and continuously reconciled (drift is detected and corrected).", he: "GitOps אומר שהמצב הרצוי של המערכות שלך נמצא ב-Git, ו-agent בתוך ה-cluster שומר שהמצב האמיתי יהיה שווה לו. העקרונות של OpenGitOps: הצהרתי (מתארים מצב, לא צעדים), עם גרסאות ובלתי ניתן לשינוי (היסטוריית Git), נמשך אוטומטית (agent מושך, אף אחד לא דוחף לתוך ה-cluster), ומתואם כל הזמן (drift מזוהה ומתוקן)." } },
      { level: 2, q: { en: "What is the difference between sync status and health status in Argo CD? Give an example of each combination that matters.", he: "מה ההבדל בין sync status ל-health status ב-Argo CD? תן דוגמה לכל צירוף שחשוב." }, a: { en: "Sync compares live objects with Git; health asks whether the resources work (Deployment rolled out, pods ready, LB has an address). Synced+Healthy: all good. OutOfSync+Healthy: a new commit not applied yet, or manual drift. Synced+Degraded: Git was applied faithfully and Git is wrong (bad image tag). OutOfSync+Missing: resources were never created (for example, sync failed on a missing namespace).", he: "sync משווה אובייקטים חיים ל-Git; health שואל אם המשאבים עובדים (ה-Deployment סיים rollout, ה-Pod-ים ready, ל-LB יש כתובת). Synced+Healthy: הכל טוב. OutOfSync+Healthy: commit חדש שעוד לא הוחל, או drift ידני. Synced+Degraded: Git הוחל בדיוק ו-Git הוא זה שטועה (tag שגוי של image). OutOfSync+Missing: המשאבים אף פעם לא נוצרו (למשל sync שנכשל על namespace חסר)." } },
      { level: 2, q: { en: "Push-based deploys (CI runs kubectl/helm against the cluster) versus pull-based GitOps: what are the trade-offs?", he: "deploy מבוסס push (ה-CI מריץ kubectl/helm מול ה-cluster) מול GitOps מבוסס pull: מה ה-trade-offs?" }, a: { en: "Push is simple and immediate, but CI holds powerful cluster credentials, nobody notices drift after the deploy, and every cluster must be reachable from CI. Pull keeps credentials inside the cluster, works behind firewalls, scales to many clusters, detects and fixes drift, and makes Git the audit log. Costs: another system to run, eventual consistency (poll interval or webhooks), and you need a way to feed results back to CI (notifications, PR status).", he: "push פשוט ומיידי, אבל ה-CI מחזיק credentials חזקים ל-cluster, אף אחד לא שם לב ל-drift אחרי ה-deploy, וכל cluster חייב להיות נגיש מה-CI. pull שומר את ה-credentials בתוך ה-cluster, עובד מאחורי firewalls, גדל להרבה clusters, מזהה ומתקן drift, והופך את Git ליומן ה-audit. העלויות: עוד מערכת להריץ, עקביות לא מיידית (מרווח polling או webhooks), וצריך דרך להחזיר תוצאות ל-CI (notifications, סטטוס ב-PR)." } },
      { level: 3, q: { en: "How does Argo CD notice a new commit, and what controls how fast?", he: "איך Argo CD שם לב ל-commit חדש, ומה קובע כמה מהר?" }, a: { en: "The application controller refreshes each app every timeout.reconciliation (default 180s, plus jitter in recent versions); the repo server resolves the target revision to a commit, renders manifests (cached per commit) and the controller diffs them with its cache of live objects, which it keeps through watches, so cluster drift is seen almost immediately. A Git webhook to argocd-server triggers a refresh at once; argocd app get --refresh does it by hand; --hard-refresh also drops the manifest cache.", he: "ה-application controller עושה refresh לכל app כל timeout.reconciliation (ברירת מחדל 180s, עם jitter בגרסאות החדשות); ה-repo server מתרגם את ה-target revision ל-commit, מרנדר manifests (עם cache לכל commit) וה-controller משווה אותם ל-cache של האובייקטים החיים, שהוא מחזיק דרך watches, ולכן drift ב-cluster נראה כמעט מיד. webhook של Git ל-argocd-server גורם ל-refresh מיידי; argocd app get <code>--refresh</code> עושה את זה ידנית; <code>--hard-refresh</code> גם זורק את ה-cache של ה-manifests." } },
      { level: 4, q: { en: "Should selfHeal be on in production? What do you put around it?", he: "האם selfHeal צריך להיות פועל ב-production? מה שמים סביבו?" }, a: { en: "Usually yes: it keeps Git the source of truth and erases drift. Around it: a fast path to production for hotfixes (so people don't need kubectl); a documented break-glass (disable auto-sync for one app, fix, then fix Git and re-enable within hours, with an alert while it's off); ignoreDifferences for fields other controllers own (HPA replicas, injected sidecars, webhook CA bundles) to avoid fights; RBAC that limits write access in managed namespaces; and alerts on long OutOfSync or repeated self-heals, because repeated healing means something keeps changing the cluster.", he: "בדרך כלל כן: זה שומר על Git כמקור האמת ומוחק drift. מסביב: מסלול מהיר ל-production בשביל hotfixes (כדי שאנשים לא יצטרכו kubectl); break-glass מתועד (לכבות auto-sync ל-app אחד, לתקן, ואז לתקן את Git ולהפעיל מחדש תוך שעות, עם alert כל עוד זה כבוי); ignoreDifferences לשדות ש-controllers אחרים מחזיקים (replicas של HPA, sidecars מוזרקים, CA bundles של webhooks) כדי למנוע מאבקים; RBAC שמגביל כתיבה ב-namespaces מנוהלים; ו-alerts על OutOfSync ארוך או self-heal חוזר, כי ריפוי חוזר אומר שמשהו ממשיך לשנות את ה-cluster." } }
    ],
    solution: ["cd platform-config", "git status", "git log --oneline", "cat argocd/podinfo.yaml", "kubectl apply -f argocd/podinfo.yaml", "sleep 15", "argocd app get podinfo", "kubectl get pods -n podinfo",
      "sed -i 's/replicas: 2/replicas: 3/' apps/podinfo/deployment.yaml", "git diff", "git add apps/podinfo/deployment.yaml", "git commit -m 'Scale podinfo to 3 replicas'", "git push", "argocd app get podinfo --refresh", "sleep 15",
      "kubectl scale deployment podinfo -n podinfo --replicas=6", "argocd app get podinfo", "sleep 8", "kubectl get deploy -n podinfo", "argocd app history podinfo", { answer: "why" }]
  });

  // ======================================================================
  // 5. GitOps, Senior: a bad commit in production
  // ======================================================================
  const cacheYaml = `# The old in-memory cache. Replaced by the shared Redis cluster; to be retired.
apiVersion: apps/v1
kind: Deployment
metadata:
  name: cache
  labels:
    app: cache
spec:
  replicas: 1
  selector:
    matchLabels:
      app: cache
  template:
    metadata:
      labels:
        app: cache
    spec:
      containers:
        - name: redis
          image: redis:7.4
          ports:
            - containerPort: 6379
`;
  I.labs.push({
    id: "gitops-bad-commit", topic: "gitops", level: 3, icon: "🐙", minutes: 25, warmup: 150,
    title: { en: "A bad commit reached production: revert, rollback, prune", he: "commit רע הגיע ל-production: revert, rollback, prune" },
    brief: {
      en: "Thursday, 16:40. Alert: <b>podinfo: pods not ready</b>. Two minutes ago a teammate pushed a version bump to <code>platform-config</code> and walked into a meeting. Users can still reach the app, but Argo CD says <b>Degraded</b>. Find the bad commit, undo it the GitOps way (and understand why the \"obvious\" buttons are wrong), then finish the cleanup the team planned for today: retiring an old cache, which teaches you how Argo CD deletes things.",
      he: "יום חמישי, 16:40. alert: <b>podinfo: pods not ready</b>. לפני שתי דקות חבר צוות עשה push להעלאת גרסה ב-<code>platform-config</code> ונכנס לפגישה. המשתמשים עדיין מגיעים לאפליקציה, אבל Argo CD אומר <b>Degraded</b>. מצא את ה-commit הרע, בטל אותו בדרך של GitOps (ותבין למה הכפתורים \"המתבקשים\" שגויים), ואז סיים את הניקוי שהצוות תכנן להיום: להוציא משימוש cache ישן, מה שילמד אותך איך Argo CD מוחק דברים."
    },
    lessons: ["k8s-argocd", "k8s-gitops-at-scale", "git-undo-rescue", "k8s-deployments"],
    commands: ["argocd app get <app> [--refresh]", "argocd app diff <app>", "argocd app history <app>", "argocd app rollback <app> [id]", "argocd app sync <app> [--prune]", "git pull | log --oneline | show <sha> | revert <sha> | rm <file> | commit -m | push", "kubectl get pods,deploy -n podinfo", "kubectl describe deploy podinfo -n podinfo"],
    view: ["k8s", "git", "argo"],
    setup(W, E) {
      const c = I.labCluster(W, E); E.argoInstall(W, c);
      const app = appYaml("podinfo", "apps/podinfo", "podinfo", { prune: false });
      E.gitInit(W, CFG, { remote: REPO, protected: true, start: -86400 * 3, commits: [
        { msg: "Add podinfo and its cache", files: { "apps/podinfo/deployment.yaml": deployYaml({ replicas: 3, tag: "6.7.1", deadline: 90 }), "apps/podinfo/service.yaml": serviceYaml, "apps/podinfo/cache.yaml": cacheYaml, "argocd/podinfo.yaml": app } },
        { msg: "podinfo 6.8.0", files: { "apps/podinfo/deployment.yaml": deployYaml({ replicas: 3, tag: "6.8.0", deadline: 90 }) } }
      ] });
      E.apply(W, c, [E.yaml.parse(app)]);
      E.gitSchedule(W, 20, REPO, { msg: "Bump podinfo to 6.9.0", author: "Dana Levi <dana@acme.io>", files: { "apps/podinfo/deployment.yaml": deployYaml({ replicas: 3, tag: "6.9.0", deadline: 90 }) } });
    },
    tasks: [
      { id: "facts", t: { en: "Get the facts from Argo CD: sync status, health, and the commit it deployed.", he: "תאסוף עובדות מ-Argo CD: sync status, health, וה-commit שהוא עשה לו deploy." },
        why: { en: "<b>Synced + Degraded</b>: Argo CD applied Git exactly, and Git is wrong. Syncing again won't help. The Deployment exceeded its <b>progressDeadlineSeconds</b> (90 s in this repo, 600 s by default): that's when Argo CD turns a stuck rollout from Progressing into Degraded.", he: "<b>Synced + Degraded</b>: Argo CD החיל את Git בדיוק, ו-Git הוא זה שטועה. sync נוסף לא יעזור. ה-Deployment עבר את ה-<b>progressDeadlineSeconds</b> שלו (90 שניות ב-repo הזה, 600 כברירת מחדל): ברגע הזה Argo CD הופך rollout תקוע מ-Progressing ל-Degraded." },
        hints: [{ en: "<code>argocd app get podinfo</code>", he: "<code>argocd app get podinfo</code>" }],
        check: (Q) => Q.ran(/^argocd app get podinfo\b/) },
      { id: "pods", t: { en: "Look at the pods. Why can users still reach the app?", he: "תסתכל על ה-Pod-ים. למה המשתמשים עדיין מגיעים לאפליקציה?" },
        why: { en: "The new pod is in <b>ImagePullBackOff</b>: tag 6.9.0 doesn't exist. The rolling update only removes old pods as new ones become ready (maxUnavailable 25%), so most of the old 6.8.0 pods keep serving. The rollout strategy bought you time; it didn't fix anything.", he: "ה-Pod החדש ב-<b>ImagePullBackOff</b>: ה-tag 6.9.0 לא קיים. ה-rolling update מוריד Pod-ים ישנים רק כשחדשים נהיים ready (maxUnavailable 25%), אז רוב ה-Pod-ים הישנים של 6.8.0 ממשיכים לענות. אסטרטגיית ה-rollout קנתה לך זמן; היא לא תיקנה כלום." },
        hints: [{ en: "<code>kubectl get pods -n podinfo</code>", he: "<code>kubectl get pods -n podinfo</code>" }],
        check: (Q) => Q.ran(/^k(ubectl)? (get (po|pods?|all)|describe (deploy|deployment|po|pods?))\b.*podinfo/) },
      { id: "find", t: { en: "Find the bad commit: go into the repo, bring your copy up to date, and read the newest commit.", he: "מצא את ה-commit הרע: היכנס ל-repo, עדכן את העותק שלך, וקרא את ה-commit החדש ביותר." },
        why: { en: "<code>git status</code> said \"up to date\" before you pulled: it only knows what you last fetched. After <code>git pull</code>, <code>git show</code> tells the whole story in one screen: who, when, and the one-line diff from 6.8.0 to 6.9.0.", he: "<code>git status</code> אמר \"up to date\" לפני ה-pull: הוא יודע רק מה שעשית לו fetch בפעם האחרונה. אחרי <code>git pull</code>, <code>git show</code> מספר את כל הסיפור במסך אחד: מי, מתי, וה-diff של שורה אחת מ-6.8.0 ל-6.9.0." },
        hints: [{ en: "<code>cd platform-config</code>, <code>git pull</code>, <code>git log --oneline</code>", he: "<code>cd platform-config</code>, <code>git pull</code>, <code>git log --oneline</code>" }, { en: "<code>git show HEAD</code>", he: "<code>git show HEAD</code>" }],
        check: (Q) => { const r = Q.git.repo(); return !!r && r.commits.some(c => /6\.9\.0/.test(c.msg)) && after(Q, /^git (pull|fetch|merge)\b/, /^git (show|log\b.*(-p|--stat|-1|-n)|diff)\b/); } },
      { id: "undo", t: { en: "Decide how to undo the bad version.", he: "החלט איך לבטל את הגרסה הרעה." },
        ask: {
          q: { en: "Production runs from Git via Argo CD with auto-sync. How do you undo the bad commit?", he: "production רץ מ-Git דרך Argo CD עם auto-sync. איך מבטלים את ה-commit הרע?" },
          options: [
            { en: "git revert the commit and push: a new commit that restores 6.8.0", he: "<code>git revert</code> ל-commit ו-push: commit חדש שמחזיר את 6.8.0" },
            { en: "argocd app rollback podinfo to the previous history entry", he: "<code>argocd app rollback podinfo</code> לשורה הקודמת בהיסטוריה" },
            { en: "kubectl rollout undo deployment/podinfo -n podinfo", he: "<code>kubectl rollout undo deployment/podinfo -n podinfo</code>" },
            { en: "git reset --hard HEAD~1 and git push --force", he: "<code>git reset --hard HEAD~1</code> ואז <code>git push --force</code>" }
          ],
          answer: 0,
          why: [null, { en: "Argo CD refuses while auto-sync is on. Even if you turn auto-sync off first, Git still says 6.9.0: the app stays OutOfSync and the next person who syncs, or re-enables auto-sync, redeploys the bug.", he: "Argo CD מסרב כש-auto-sync פועל. גם אם תכבה קודם את auto-sync, Git עדיין אומר 6.9.0: ה-app נשאר OutOfSync והאדם הבא שעושה sync, או מפעיל מחדש את auto-sync, מחזיר את הבאג." }, { en: "That changes the live Deployment only. selfHeal sees the cluster differ from Git and puts 6.9.0 back within seconds.", he: "זה משנה רק את ה-Deployment החי. selfHeal רואה שה-cluster שונה מ-Git ומחזיר את 6.9.0 תוך שניות." }, { en: "It rewrites shared history: teammates' clones and Argo CD's history point at a commit that vanished. Here main is protected, so the push is rejected anyway.", he: "זה משכתב היסטוריה משותפת: ה-clones של חברי הצוות וההיסטוריה של Argo CD מצביעים על commit שנעלם. כאן main מוגן, אז ה-push ממילא נדחה." }],
          explain: { en: "Right. In GitOps the fix travels the same road as the bug: a commit. git revert keeps history honest, goes through review if needed, and Argo CD deploys it like any other change.", he: "נכון. ב-GitOps התיקון עובר באותה דרך כמו הבאג: commit. git revert שומר על היסטוריה אמינה, יכול לעבור review, ו-Argo CD עושה לו deploy כמו לכל שינוי אחר." }
        },
        hints: [{ en: "Which option leaves Git, the cluster and the history all agreeing?", he: "איזו אפשרות משאירה את Git, את ה-cluster ואת ההיסטוריה מסכימים זה עם זה?" }] },
      { id: "try", t: { en: "Prove it: try <code>argocd app rollback podinfo</code> and read the error.", he: "תוכיח: נסה <code>argocd app rollback podinfo</code> וקרא את השגיאה." },
        why: { en: "<code>rollback cannot be initiated when auto-sync is enabled</code>. Argo CD protects you from the trap: a rollback deploys an old commit while Git still points at the new one, and auto-sync would immediately put Git's version back. Rollback is a break-glass tool for when Git or CI is down: turn off auto-sync, roll back, fix Git, turn auto-sync on again.", he: "<code>rollback cannot be initiated when auto-sync is enabled</code>. Argo CD מגן עליך מהמלכודת: rollback עושה deploy ל-commit ישן בזמן ש-Git עדיין מצביע על החדש, ו-auto-sync היה מחזיר מיד את הגרסה של Git. rollback הוא כלי break-glass למקרה ש-Git או ה-CI למטה: מכבים auto-sync, עושים rollback, מתקנים את Git, ומדליקים שוב את auto-sync." },
        hints: [{ en: "<code>argocd app rollback podinfo</code>", he: "<code>argocd app rollback podinfo</code>" }],
        check: (Q) => Q.ran(/^argocd app rollback\b/) },
      { id: "revert", t: { en: "Fix it: revert the bad commit, push, and make Argo CD look at Git now. Wait until the app is <b>Synced</b> and <b>Healthy</b> on 6.8.0.", he: "תקן: עשה revert ל-commit הרע, push, וגרום ל-Argo CD להסתכל על Git עכשיו. חכה שה-app יהיה <b>Synced</b> ו-<b>Healthy</b> על 6.8.0." },
        why: { en: "The revert is a normal commit, so it got a normal deploy. The ReplicaSet for 6.8.0 still existed, so the rollout was instant: Kubernetes just scaled it back up. Time to recover = time to <code>git revert && git push</code> + Argo CD's refresh. That's why teams add a Git webhook.", he: "ה-revert הוא commit רגיל, אז הוא קיבל deploy רגיל. ה-ReplicaSet של 6.8.0 עדיין היה קיים, אז ה-rollout היה מיידי: Kubernetes פשוט הגדיל אותו בחזרה. זמן ההתאוששות = הזמן ל-<code>git revert && git push</code> ועוד ה-refresh של Argo CD. לכן צוותים מוסיפים webhook של Git." },
        hints: [{ en: "<code>git revert HEAD</code> undoes the newest commit.", he: "<code>git revert HEAD</code> מבטל את ה-commit החדש ביותר." }, { en: "<code>git revert HEAD</code>, <code>git push</code>, <code>argocd app get podinfo --refresh</code>, then wait a few seconds.", he: "<code>git revert HEAD</code>, <code>git push</code>, <code>argocd app get podinfo --refresh</code>, ואז חכה כמה שניות." }],
        check: (Q) => { const h = Q.git.remoteHead(); return !!h && /^Revert "Bump podinfo to 6\.9\.0"/.test(h.msg) && Q.argo.ok("podinfo") && /:6\.8\.0$/.test(Q.k.image("podinfo", "podinfo") || "") && Q.k.deployReady("podinfo", "podinfo"); } },
      { id: "remove", t: { en: "Now the planned cleanup: retire the old cache. Delete <code>apps/podinfo/cache.yaml</code> from Git, commit, push, refresh the app. Is the cache Deployment gone?", he: "עכשיו הניקוי המתוכנן: להוציא משימוש את ה-cache הישן. מחק את <code>apps/podinfo/cache.yaml</code> מ-Git, commit, push, refresh ל-app. ה-Deployment של ה-cache נעלם?" },
        why: { en: "No. This app has <b>prune: false</b>, so Argo CD never deletes a live object just because its file disappeared. It marks it <b>OutOfSync</b>, \"ignored (requires pruning)\", and keeps it running. That default is deliberate: a moved folder or a bad merge shouldn't be able to delete production.", he: "לא. ל-app הזה יש <b>prune: false</b>, אז Argo CD אף פעם לא מוחק אובייקט חי רק בגלל שהקובץ שלו נעלם. הוא מסמן אותו <b>OutOfSync</b>, \"ignored (requires pruning)\", ומשאיר אותו רץ. ברירת המחדל הזאת מכוונת: תיקייה שזזה או merge רע לא אמורים להיות מסוגלים למחוק את production." },
        hints: [{ en: "<code>git rm apps/podinfo/cache.yaml</code>, then commit and push.", he: "<code>git rm apps/podinfo/cache.yaml</code>, ואז commit ו-push." }, { en: "<code>git commit -m \"Retire the old cache\"</code>, <code>git push</code>, <code>argocd app get podinfo --refresh</code>", he: "<code>git commit -m \"Retire the old cache\"</code>, <code>git push</code>, <code>argocd app get podinfo --refresh</code>" }],
        check: (Q) => { const s = Q.argo.sim("podinfo"); return Q.git.remoteFile("apps/podinfo/cache.yaml") === undefined && !!Q.k.get("Deployment", "cache", "podinfo") && !!s && s.res.some(r => r.prune && r.name === "cache") && Q.ran(/^argocd app (get|diff)\b/); } },
      { id: "prune", t: { en: "Prune it on purpose: sync once with pruning, and confirm the cache Deployment is gone and the app is Synced.", he: "תעשה prune בכוונה: sync אחד עם pruning, וודא שה-Deployment של ה-cache נעלם וה-app הוא Synced." },
        why: { en: "<code>argocd app sync --prune</code> is a reviewed, one-time decision to delete. Before pruning in real life, run <code>argocd app diff</code>: it lists every object that would be deleted. Note what you didn't do: <code>kubectl delete</code>. Deleting by hand works, but the decision then lives in your shell history instead of in Git and the sync log.", he: "<code>argocd app sync --prune</code> הוא החלטה מכוונת וחד-פעמית למחוק. לפני prune בחיים האמיתיים, הרץ <code>argocd app diff</code>: הוא מראה כל אובייקט שיימחק. שים לב מה לא עשית: <code>kubectl delete</code>. מחיקה ידנית עובדת, אבל אז ההחלטה גרה בהיסטוריה של ה-shell שלך במקום ב-Git וביומן ה-sync." },
        hints: [{ en: "<code>argocd app diff podinfo</code> first, then <code>argocd app sync podinfo --prune</code>", he: "קודם <code>argocd app diff podinfo</code>, ואז <code>argocd app sync podinfo --prune</code>" }],
        check: (Q) => !Q.k.get("Deployment", "cache", "podinfo") && Q.ran(/^argocd app sync\b.*--prune/) && (Q.argo.sim("podinfo") || {}).sync === "Synced" },
      { id: "policy", t: { en: "Decide: when should <b>automated prune</b> be on?", he: "החלט: מתי <b>automated prune</b> צריך להיות פועל?" },
        ask: {
          q: { en: "What's a sound prune policy?", he: "מהי מדיניות prune נכונה?" },
          options: [
            { en: "Never automatic: someone always prunes by hand", he: "אף פעם לא אוטומטי: מישהו תמיד עושה prune ביד" },
            { en: "Always on, everywhere: it's just cleanup", he: "תמיד פועל, בכל מקום: זה רק ניקוי" },
            { en: "On for apps where Git is the full truth, with deletes reviewed in the PR diff, and things that must survive (PVCs, namespaces, CRDs) protected with the Prune=false sync option", he: "פועל ב-apps ש-Git הוא האמת המלאה שלהם, עם מחיקות שעוברות review ב-diff של ה-PR, ודברים שחייבים לשרוד (PVCs, namespaces, CRDs) מוגנים עם ה-sync option Prune=false" }
          ],
          answer: 2,
          why: [{ en: "Then Git stops being the whole truth: removed things linger for months, cost money, and confuse the next on-call engineer.", he: "אז Git מפסיק להיות כל האמת: דברים שהוסרו נשארים חודשים, עולים כסף, ומבלבלים את ה-on-call הבא." }, { en: "Prune deletes whatever Git no longer contains. A renamed folder or a wrong path in one commit can delete a database's volume claim.", he: "prune מוחק כל מה ש-Git כבר לא מכיל. תיקייה ששינתה שם או path שגוי ב-commit אחד יכולים למחוק את ה-volume claim של בסיס נתונים." }, null],
          explain: { en: "Right. Automated prune keeps Git honest; per-resource protection and reviewed diffs keep it safe. For critical objects add the annotation argocd.argoproj.io/sync-options: Prune=false.", he: "נכון. prune אוטומטי שומר על Git אמין; הגנה לכל משאב ו-diffs שעוברים review שומרים שזה בטוח. לאובייקטים קריטיים מוסיפים את ה-annotation argocd.argoproj.io/sync-options: Prune=false." }
        },
        hints: [{ en: "Think about the worst commit that could reach main by mistake.", he: "תחשוב על ה-commit הכי גרוע שיכול להגיע ל-main בטעות." }] }
    ],
    debrief: {
      en: "You handled a real GitOps incident. Argo CD's two signals told you the story: <b>Synced + Degraded</b> = Git is wrong. You undid the bug with <code>git revert</code>, the only option that keeps Git, cluster and history in agreement, and you saw why <code>argocd app rollback</code> is blocked with auto-sync. Then you learned how deletion works: with prune off, a removed file leaves a live object marked \"requires pruning\" until someone prunes on purpose.",
      he: "טיפלת בתקלת GitOps אמיתית. שני האותות של Argo CD סיפרו לך את הסיפור: <b>Synced + Degraded</b> = Git טועה. ביטלת את הבאג עם <code>git revert</code>, האפשרות היחידה שמשאירה את Git, ה-cluster וההיסטוריה מסכימים, וראית למה <code>argocd app rollback</code> חסום עם auto-sync. אחר כך למדת איך מחיקה עובדת: כש-prune כבוי, קובץ שהוסר משאיר אובייקט חי שמסומן \"requires pruning\" עד שמישהו עושה prune בכוונה."
    },
    followups: [
      { level: 2, q: { en: "An app is Synced but Degraded. What does that tell you, and where do you look first?", he: "app הוא Synced אבל Degraded. מה זה אומר לך, ואיפה מסתכלים קודם?" }, a: { en: "Argo CD applied exactly what Git says, and the result doesn't work, so the bug is in Git (or in something Git depends on: an image, a secret, a config value). Look at the newest commits for that path (git log -p), the unhealthy resource's message in argocd app get, then kubectl describe and events for the pods (ImagePullBackOff, CrashLoopBackOff, failing probes).", he: "Argo CD החיל בדיוק את מה ש-Git אומר, והתוצאה לא עובדת, אז הבאג ב-Git (או במשהו ש-Git תלוי בו: image, secret, ערך config). תסתכל על ה-commit-ים האחרונים של ה-path הזה (<code>git log -p</code>), על ההודעה של המשאב הלא בריא ב-argocd app get, ואז kubectl describe ו-events של ה-Pod-ים (ImagePullBackOff, CrashLoopBackOff, probes שנכשלים)." } },
      { level: 3, q: { en: "When is argocd app rollback the right tool?", he: "מתי argocd app rollback הוא הכלי הנכון?" }, a: { en: "When the normal path is unavailable or too slow: the Git provider is down, CI is broken, or a revert needs approvals you can't get during an outage. Procedure: disable auto-sync for that app, argocd app rollback to the last good history ID, confirm health, then fix Git (revert) and re-enable auto-sync. While auto-sync is off the app shows OutOfSync and nothing else deploys to it, so keep that window short and announced.", he: "כשהמסלול הרגיל לא זמין או איטי מדי: ספק ה-Git למטה, ה-CI שבור, או ש-revert צריך אישורים שאי אפשר להשיג באמצע תקלה. התהליך: לכבות auto-sync ל-app הזה, argocd app rollback ל-ID התקין האחרון בהיסטוריה, לוודא health, ואז לתקן את Git (revert) ולהפעיל מחדש auto-sync. כל עוד auto-sync כבוי ה-app מראה OutOfSync ושום דבר אחר לא נכנס אליו ב-deploy, אז שומרים על החלון הזה קצר ומוכרז." } },
      { level: 3, q: { en: "What is progressDeadlineSeconds, and how does Argo CD use it?", he: "מה זה progressDeadlineSeconds, ואיך Argo CD משתמש בו?" }, a: { en: "It's how long (default 600s) a Deployment may go without progress before the controller sets the Progressing condition to False with reason ProgressDeadlineExceeded. The rollout is not stopped or rolled back; it's just declared stuck. Argo CD's Deployment health check maps that condition to Degraded; before it, a stuck rollout shows as Progressing. Tune it to your real rollout time so alerts fire quickly but slow starts aren't flagged.", he: "זה כמה זמן (ברירת מחדל 600s) Deployment יכול להיות בלי התקדמות לפני שה-controller מסמן את ה-condition Progressing כ-False עם הסיבה ProgressDeadlineExceeded. ה-rollout לא נעצר ולא עושה rollback; הוא רק מוכרז כתקוע. ה-health check של Argo CD ל-Deployment ממפה את ה-condition הזה ל-Degraded; לפני זה rollout תקוע מופיע כ-Progressing. מכוונים אותו לזמן ה-rollout האמיתי, כך ש-alerts יופעלו מהר אבל עלייה איטית לא תסומן." } },
      { level: 4, q: { en: "How do you make \"a bad image tag reaches production\" impossible or at least cheap?", he: "איך הופכים את \"tag שגוי של image מגיע ל-production\" לבלתי אפשרי, או לפחות לזול?" }, a: { en: "Prevent: CI checks that the image exists (crane/skopeo) and was built from the same repo; promote the exact digest that passed staging instead of typing tags; admission policy (Kyverno or Gatekeeper) allowing only signed images from your registry; bots (Argo CD Image Updater, Renovate) open PRs instead of humans editing tags. Make it cheap: progressive delivery with Argo Rollouts (canary plus analysis on error rate, automatic abort), PodDisruptionBudgets and rolling-update settings that keep capacity, alerts on Degraded or stuck rollouts, and a fast revert path (Git webhook, no manual approvals for reverts).", he: "למנוע: ה-CI בודק שה-image קיים (crane/skopeo) ונבנה מאותו repo; מקדמים את ה-digest המדויק שעבר staging במקום להקליד tags; policy של admission (Kyverno או Gatekeeper) שמאפשר רק images חתומים מה-registry שלכם; bots (Argo CD Image Updater, Renovate) פותחים PRs במקום שבני אדם יערכו tags. להוזיל: progressive delivery עם Argo Rollouts (canary עם analysis על אחוז השגיאות, ועצירה אוטומטית), PodDisruptionBudgets והגדרות rolling update ששומרות קיבולת, alerts על Degraded או rollouts תקועים, ומסלול revert מהיר (webhook של Git, בלי אישורים ידניים ל-reverts)." } }
    ],
    solution: ["argocd app get podinfo", "kubectl get pods -n podinfo", "cd platform-config", "git status", "git pull", "git log --oneline", "git show HEAD", { answer: "undo" },
      "argocd app rollback podinfo", "git revert HEAD", "git push", "argocd app get podinfo --refresh", "sleep 15", "argocd app get podinfo",
      "git rm apps/podinfo/cache.yaml", "git commit -m 'Retire the old cache'", "git push", "argocd app get podinfo --refresh", "argocd app diff podinfo", "argocd app sync podinfo --prune", "kubectl get deploy -n podinfo", { answer: "policy" }]
  });

  // ======================================================================
  // 6. GitOps, Staff/Principal: platform design decisions
  // ======================================================================
  const hpaYaml = `apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: podinfo
spec:
  scaleTargetRef:
    apiVersion: apps/v1
    kind: Deployment
    name: podinfo
  minReplicas: 2
  maxReplicas: 10
  metrics:
    - type: Resource
      resource:
        name: cpu
        target:
          type: Utilization
          averageUtilization: 60
`;
  const configYaml = `apiVersion: v1
kind: ConfigMap
metadata:
  name: podinfo-config
data:
  LOG_LEVEL: warn
  DATABASE_URL: "postgres://orders:S3cr3t-Pa55@orders-db.prod.internal:5432/orders"
`;
  const PROD = "envs/prod/podinfo/deployment.yaml";
  const prodStable = (Q) => { const s = Q.argo.sim("podinfo-prod"), d = Q.k.get("Deployment", "podinfo", "podinfo-prod"), h = Q.k.get("HorizontalPodAutoscaler", "podinfo", "podinfo-prod"); return !!s && !!d && !!h && s.sync === "Synced" && h.status && d.spec.replicas === h.status.desiredReplicas && Q.W.now - (s.lastHeal == null ? -1e9 : s.lastHeal) > 40; };
  I.labs.push({
    id: "gitops-platform-design", topic: "gitops", level: 4, icon: "🏛", minutes: 40, warmup: 60,
    title: { en: "Platform design review: environments, autoscaling, secrets, scale", he: "סקירת תכנון פלטפורמה: סביבות, autoscaling, secrets, scale" },
    brief: {
      en: "You've joined as the staff engineer who owns the deploy platform. Production on-call reports that podinfo in prod \"keeps restarting pods for no reason\", and leadership wants a written answer on how the platform should grow from 2 apps to 40 services, 4 environments and 6 clusters. Use the cluster as evidence: diagnose and fix the prod problem in Git, promote a release, find a security issue in the repo, and then make the design calls a principal engineer is asked to defend.",
      he: "הצטרפת כ-staff engineer שאחראי על פלטפורמת ה-deploy. ה-on-call של production מדווח ש-podinfo ב-prod \"ממשיך להרים ולהוריד Pod-ים בלי סיבה\", וההנהלה רוצה תשובה כתובה על איך הפלטפורמה צריכה לגדול מ-2 אפליקציות ל-40 שירותים, 4 סביבות ו-6 clusters. השתמש ב-cluster כראיה: אבחן ותקן ב-Git את הבעיה ב-prod, קדם גרסה, מצא בעיית אבטחה ב-repo, ואז קבל את החלטות התכנון ש-principal engineer נדרש להגן עליהן."
    },
    lessons: ["k8s-gitops-at-scale", "k8s-autoscaler-vs-gitops", "k8s-argocd", "cloud-secrets-management", "k8s-hpa-deep", "k8s-argo-rollouts"],
    commands: ["argocd app list", "argocd app get <app> [--refresh]", "argocd app diff <app>", "kubectl get hpa,deploy,pods -n podinfo-prod", "kubectl get events -n podinfo-prod", "kubectl get applications -n argocd", "cd platform-config; git pull | log | diff | add | commit -m | push", "cat <file>, nano <file>, sed -i 's/a/b/' <file>"],
    view: ["k8s", "git", "argo"],
    setup(W, E) {
      const c = I.labCluster(W, E); E.argoInstall(W, c);
      const root = appYaml("platform", "argocd/apps", "argocd");
      E.gitInit(W, CFG, { remote: REPO, protected: true, start: -86400 * 30, commits: [
        { msg: "Bootstrap: root app (app-of-apps)", files: { "README.md": "# platform-config\n\nargocd/root.yaml is applied once by hand. Everything else is created by Argo CD from argocd/apps.\n", "argocd/root.yaml": root } },
        { msg: "podinfo: staging and prod", files: { "envs/staging/podinfo/deployment.yaml": deployYaml({ replicas: 1, tag: "6.7.1" }), "envs/staging/podinfo/service.yaml": serviceYaml, "envs/prod/podinfo/deployment.yaml": deployYaml({ replicas: 2, tag: "6.7.1" }), "envs/prod/podinfo/service.yaml": serviceYaml, "argocd/apps/podinfo-staging.yaml": appYaml("podinfo-staging", "envs/staging/podinfo", "podinfo-staging"), "argocd/apps/podinfo-prod.yaml": appYaml("podinfo-prod", "envs/prod/podinfo", "podinfo-prod") } },
        { msg: "prod: add an HPA for the holiday traffic", files: { "envs/prod/podinfo/hpa.yaml": hpaYaml } },
        { msg: "prod: add podinfo config", files: { "envs/prod/podinfo/configmap.yaml": configYaml } },
        { msg: "staging: podinfo 6.8.0", files: { "envs/staging/podinfo/deployment.yaml": deployYaml({ replicas: 1, tag: "6.8.0" }) } }
      ] });
      E.apply(W, c, [E.yaml.parse(root)]);
      W.hpaLoad["podinfo-prod/podinfo"] = 300; // holiday traffic: about 5 pods' worth of CPU at the 60% target
    },
    tasks: [
      { id: "map", t: { en: "Map the platform: list the Argo CD apps, and find out which app creates the others.", he: "מפה את הפלטפורמה: הצג את ה-apps של Argo CD, וגלה איזה app יוצר את האחרים." },
        why: { en: "<b>platform</b> is a root app whose path (<code>argocd/apps</code>) contains Application manifests: the <b>app-of-apps</b> pattern. Only the root was applied by hand; adding an environment is a new file in Git. Its resources are the child Applications themselves.", he: "<b>platform</b> הוא root app שה-path שלו (<code>argocd/apps</code>) מכיל manifests של Application: תבנית ה-<b>app-of-apps</b>. רק ה-root הוחל ביד; להוסיף סביבה זה קובץ חדש ב-Git. המשאבים שלו הם ה-Applications הילדים עצמם." },
        hints: [{ en: "<code>argocd app list</code>, then <code>argocd app get platform</code>", he: "<code>argocd app list</code>, ואז <code>argocd app get platform</code>" }],
        check: (Q) => Q.ran(/^argocd app list\b/) && Q.ran(/^argocd app get platform\b|^k(ubectl)? get (app|apps|applications?)\b/) },
      { id: "observe", t: { en: "Investigate the prod complaint. Look at the HPA and the Deployment in <code>podinfo-prod</code>, wait 20 seconds, look again, and check the app's sync status.", he: "חקור את התלונה מ-prod. תסתכל על ה-HPA ועל ה-Deployment ב-<code>podinfo-prod</code>, חכה 20 שניות, תסתכל שוב, ובדוק את ה-sync status של ה-app." },
        why: { en: "Two controllers own one field. The HPA wants 5 replicas (CPU at 150% of the 60% target). Git says <code>replicas: 2</code>. selfHeal puts 2 back, the HPA raises it to 5 fifteen seconds later, and the loop never ends: pods start and get killed, the app flips between Synced and OutOfSync. <code>kubectl get events</code> shows the fight.", he: "שני controllers מחזיקים באותו שדה. ה-HPA רוצה 5 replicas (CPU ב-150% מול יעד של 60%). Git אומר <code>replicas: 2</code>. selfHeal מחזיר 2, ה-HPA מעלה ל-5 חמש עשרה שניות אחר כך, והלולאה לא נגמרת: Pod-ים עולים ונהרגים, וה-app מתחלף בין Synced ל-OutOfSync. <code>kubectl get events</code> מראה את המאבק." },
        hints: [{ en: "<code>kubectl get hpa -n podinfo-prod</code> and <code>kubectl get deploy -n podinfo-prod</code>", he: "<code>kubectl get hpa -n podinfo-prod</code> ו-<code>kubectl get deploy -n podinfo-prod</code>" }, { en: "<code>sleep 20</code>, run them again, then <code>argocd app get podinfo-prod</code> and <code>kubectl get events -n podinfo-prod</code>", he: "<code>sleep 20</code>, הרץ אותן שוב, ואז <code>argocd app get podinfo-prod</code> ו-<code>kubectl get events -n podinfo-prod</code>" }],
        check: (Q) => Q.ran(/^k(ubectl)? get (hpa|horizontalpodautoscalers?)\b/) && Q.ran(/^argocd app get podinfo-prod\b/) && Q.count(/^k(ubectl)? get\b.*(deploy|hpa)/) >= 2 },
      { id: "hpa", t: { en: "Decide: what is the right fix for the flapping?", he: "החלט: מה התיקון הנכון ל-flapping?" },
        ask: {
          q: { en: "Git sets replicas: 2 and an HPA scales the same Deployment. What do you change?", he: "Git מגדיר replicas: 2 ו-HPA משנה את אותו Deployment. מה אתה משנה?" },
          options: [
            { en: "Turn off selfHeal for prod", he: "לכבות selfHeal ב-prod" },
            { en: "Let the HPA own replicas: remove replicas from the Deployment in Git, or tell Argo CD to ignore /spec/replicas (ignoreDifferences)", he: "לתת ל-HPA להחזיק את replicas: להסיר את replicas מה-Deployment ב-Git, או להגיד ל-Argo CD להתעלם מ-/spec/replicas (ignoreDifferences)" },
            { en: "Set replicas: 5 in Git so both agree", he: "לשים replicas: 5 ב-Git כדי ששניהם יסכימו" },
            { en: "Delete the HPA: Git must be the only source of truth", he: "למחוק את ה-HPA: Git חייב להיות מקור האמת היחיד" }
          ],
          answer: 1,
          why: [{ en: "That hides every other kind of drift in prod too, and the next sync of any commit still resets replicas to 2 in the middle of peak traffic.", he: "זה מסתיר גם כל סוג אחר של drift ב-prod, וה-sync הבא של כל commit עדיין יחזיר את replicas ל-2 באמצע שיא התנועה." }, null, { en: "They agree only until the load changes. Then the fight starts again, at a different number.", he: "הם מסכימים רק עד שהעומס משתנה. ואז המאבק מתחיל שוב, במספר אחר." }, { en: "Scaling by commit is minutes too slow for traffic spikes. \"Git is the truth\" means Git declares who owns what: here, the HPA's min, max and target live in Git.", he: "scaling על ידי commit איטי בדקות מול קפיצות תנועה. \"Git הוא האמת\" אומר ש-Git מצהיר מי מחזיק במה: כאן, ה-min, ה-max והיעד של ה-HPA נמצאים ב-Git." }],
          explain: { en: "Right. Each field gets one owner. Git owns the HPA's policy (min 2, max 10, 60% CPU); the HPA owns the live replica count.", he: "נכון. לכל שדה יש בעלים אחד. Git מחזיק את המדיניות של ה-HPA (מינימום 2, מקסימום 10, 60% CPU); ה-HPA מחזיק את מספר ה-replicas החי." }
        },
        hints: [{ en: "Who should decide the replica count at 14:03 on a busy day: a commit, or a controller that measures CPU?", he: "מי צריך להחליט על מספר ה-replicas ב-14:03 ביום עמוס: commit, או controller שמודד CPU?" }] },
      { id: "fix", t: { en: "Fix it in Git: remove the <code>replicas:</code> line from <code>envs/prod/podinfo/deployment.yaml</code>, commit, push, refresh. Then watch prod settle (give it a minute).", he: "תקן ב-Git: הסר את שורת ה-<code>replicas:</code> מ-<code>envs/prod/podinfo/deployment.yaml</code>, commit, push, refresh. ואז תסתכל איך prod נרגע (תן לזה דקה)." },
        why: { en: "Look at the replicas right after the sync: they dipped to <b>1</b> before the HPA brought them back. When a field that was applied before disappears from the manifest, apply <b>deletes</b> it, and Kubernetes defaults replicas to 1. It's a known gotcha. The safer order: first add <code>ignoreDifferences</code> on <code>/spec/replicas</code> (with <code>RespectIgnoreDifferences=true</code>), and only then remove the field. After this, syncs no longer touch replicas at all.", he: "תסתכל על ה-replicas מיד אחרי ה-sync: הם ירדו ל-<b>1</b> לפני שה-HPA החזיר אותם. כששדה שהוחל בעבר נעלם מה-manifest, apply <b>מוחק</b> אותו, ו-Kubernetes מחזיר את replicas לברירת המחדל 1. זה gotcha מוכר. הסדר הבטוח יותר: קודם להוסיף <code>ignoreDifferences</code> על <code>/spec/replicas</code> (עם <code>RespectIgnoreDifferences=true</code>), ורק אז להסיר את השדה. מעכשיו sync בכלל לא נוגע ב-replicas." },
        hints: [{ en: "<code>cd platform-config</code>, <code>git pull</code>, then open the file: <code>nano envs/prod/podinfo/deployment.yaml</code> and delete the <code>replicas: 2</code> line (or empty it: <code>sed -i 's/  replicas: 2//' envs/prod/podinfo/deployment.yaml</code>).", he: "<code>cd platform-config</code>, <code>git pull</code>, ואז פתח את הקובץ: <code>nano envs/prod/podinfo/deployment.yaml</code> ומחק את שורת ה-<code>replicas: 2</code> (או רוקן אותה: <code>sed -i 's/  replicas: 2//' envs/prod/podinfo/deployment.yaml</code>)." }, { en: "<code>git commit -am \"prod: let the HPA own replicas\"</code>, <code>git push</code>, <code>argocd app get podinfo-prod --refresh</code>, then <code>sleep 60</code> and <code>kubectl get hpa,deploy -n podinfo-prod</code>", he: "<code>git commit -am \"prod: let the HPA own replicas\"</code>, <code>git push</code>, <code>argocd app get podinfo-prod --refresh</code>, ואז <code>sleep 60</code> ו-<code>kubectl get hpa,deploy -n podinfo-prod</code>" }],
        check: (Q) => { const f = Q.git.remoteFile(PROD) || "", app = Q.argo.app("podinfo-prod"); return (!/^\s*replicas:/m.test(f) || !!(app && app.spec.ignoreDifferences)) && prodStable(Q); } },
      { id: "promote", t: { en: "Staging has run podinfo <b>6.8.0</b> for a week without problems. Promote it to prod with a commit, and wait until prod runs 6.8.0, Synced and Healthy.", he: "staging מריץ את podinfo <b>6.8.0</b> כבר שבוע בלי בעיות. קדם אותו ל-prod עם commit, וחכה ש-prod ירוץ על 6.8.0, Synced ו-Healthy." },
        why: { en: "A promotion is a commit that copies a version from one environment's folder to another's. The PR is the approval, the diff shows exactly what changes (<code>diff -r envs/staging envs/prod</code>), and the history is the audit trail. Notice that the HPA kept its replica count through the rollout: Git doesn't own that field anymore.", he: "קידום הוא commit שמעתיק גרסה מהתיקייה של סביבה אחת לתיקייה של אחרת. ה-PR הוא האישור, ה-diff מראה בדיוק מה משתנה (<code>diff -r envs/staging envs/prod</code>), וההיסטוריה היא ה-audit trail. שים לב שה-HPA שמר על מספר ה-replicas לאורך ה-rollout: Git כבר לא מחזיק בשדה הזה." },
        hints: [{ en: "<code>sed -i 's/podinfo:6.7.1/podinfo:6.8.0/' envs/prod/podinfo/deployment.yaml</code>", he: "<code>sed -i 's/podinfo:6.7.1/podinfo:6.8.0/' envs/prod/podinfo/deployment.yaml</code>" }, { en: "<code>git commit -am \"Promote podinfo 6.8.0 to prod\"</code>, <code>git push</code>, <code>argocd app get podinfo-prod --refresh</code>", he: "<code>git commit -am \"Promote podinfo 6.8.0 to prod\"</code>, <code>git push</code>, <code>argocd app get podinfo-prod --refresh</code>" }],
        check: (Q) => /podinfo:6\.8\.0/.test(Q.git.remoteFile(PROD) || "") && /:6\.8\.0$/.test(Q.k.image("podinfo", "podinfo-prod") || "") && Q.argo.ok("podinfo-prod") && Q.k.deployReady("podinfo", "podinfo-prod") },
      { id: "envs", t: { en: "Decide: how should environments be laid out in Git as the platform grows?", he: "החלט: איך צריך לסדר סביבות ב-Git כשהפלטפורמה גדלה?" },
        ask: {
          q: { en: "Folders or branches for environments?", he: "תיקיות או branches לסביבות?" },
          options: [
            { en: "A branch per environment (staging, prod), promote by merging staging into prod", he: "branch לכל סביבה (staging, prod), מקדמים על ידי merge של staging לתוך prod" },
            { en: "One branch (main), a folder (or overlay/values file) per environment, promote by changing the target environment's folder, often through a bot PR", he: "branch אחד (main), תיקייה (או overlay/קובץ values) לכל סביבה, מקדמים על ידי שינוי בתיקייה של סביבת היעד, הרבה פעמים דרך PR של bot" },
            { en: "One shared folder for all environments; each cluster patches its own differences by hand", he: "תיקייה אחת משותפת לכל הסביבות; כל cluster מתקן ביד את ההבדלים שלו" }
          ],
          answer: 1,
          why: [{ en: "Merges drag along every unrelated change on staging, branches drift apart, people cherry-pick, and nobody can easily see what differs between environments. Environment-specific files (replica counts, URLs) also conflict on every merge.", he: "merges גוררים איתם כל שינוי לא קשור ב-staging, ה-branches מתרחקים זה מזה, אנשים עושים cherry-pick, ואף אחד לא רואה בקלות מה שונה בין הסביבות. גם קבצים שתלויים בסביבה (מספר replicas, URLs) מתנגשים בכל merge." }, null, { en: "Hand patches are drift by design: not reviewed, not reproducible, gone when a cluster is rebuilt. That isn't GitOps.", he: "תיקונים ידניים הם drift מעצם ההגדרה: בלי review, לא ניתנים לשחזור, ונעלמים כש-cluster נבנה מחדש. זה לא GitOps." }],
          explain: { en: "Right. Folders make the difference between environments a file diff, and a promotion a small, reviewable commit. Kustomize overlays or per-env Helm values keep the shared parts in one place.", he: "נכון. תיקיות הופכות את ההבדל בין סביבות ל-diff של קבצים, וקידום ל-commit קטן שאפשר לעשות לו review. overlays של Kustomize או values של Helm לכל סביבה שומרים את החלקים המשותפים במקום אחד." }
        },
        hints: [{ en: "Which layout made the promotion you just did a one-line, reviewable change?", he: "איזה מבנה הפך את הקידום שעשית עכשיו לשינוי של שורה אחת שאפשר לעשות לו review?" }] },
      { id: "leak", t: { en: "Security review: someone committed a database password to this repo. Find it.", he: "סקירת אבטחה: מישהו עשה commit לסיסמה של בסיס נתונים ב-repo הזה. מצא אותה." },
        why: { en: "<code>envs/prod/podinfo/configmap.yaml</code> holds a full <code>DATABASE_URL</code> with the password in it. Everyone with read access to the repo has it, and so does every clone, fork and CI cache, forever: deleting the file doesn't remove it from history. Step one is rotating the password, not editing Git.", he: "<code>envs/prod/podinfo/configmap.yaml</code> מחזיק <code>DATABASE_URL</code> מלא עם הסיסמה בתוכו. כל מי שיש לו הרשאת קריאה ל-repo מחזיק אותה, וגם כל clone, fork ו-cache של CI, לתמיד: מחיקת הקובץ לא מוציאה אותה מההיסטוריה. הצעד הראשון הוא להחליף את הסיסמה, לא לערוך את Git." },
        hints: [{ en: "Look in the prod folder: <code>ls envs/prod/podinfo</code>", he: "תסתכל בתיקייה של prod: <code>ls envs/prod/podinfo</code>" }, { en: "<code>cat envs/prod/podinfo/configmap.yaml</code>", he: "<code>cat envs/prod/podinfo/configmap.yaml</code>" }],
        check: (Q) => Q.ran(/configmap\.yaml/) && Q.ran(/^(cat|less|more|nano|vi|vim|code|edit|grep|git show)\b/) },
      { id: "secrets", t: { en: "Decide: where do secrets live in a GitOps platform?", he: "החלט: איפה secrets גרים בפלטפורמת GitOps?" },
        ask: {
          q: { en: "Pick the design for secrets", he: "בחר את התכנון ל-secrets" },
          options: [
            { en: "In Git as Kubernetes Secrets: the values are base64-encoded, so they're protected", he: "ב-Git כ-Secrets של Kubernetes: הערכים מקודדים ב-base64, אז הם מוגנים" },
            { en: "In a secret manager (AWS Secrets Manager, Vault); Git holds only a reference (External Secrets Operator) or a blob only the cluster can decrypt (Sealed Secrets, SOPS)", he: "ב-secret manager (AWS Secrets Manager, Vault); ב-Git נמצאת רק הפניה (External Secrets Operator) או blob שרק ה-cluster יכול לפענח (Sealed Secrets, SOPS)" },
            { en: "Outside Git entirely: create them by hand with kubectl in each cluster", he: "מחוץ ל-Git לגמרי: ליצור אותם ביד עם kubectl בכל cluster" }
          ],
          answer: 1,
          why: [{ en: "base64 is an encoding, not encryption: <code>base64 -d</code> reverses it. It's the same leak you just found.", he: "base64 זה קידוד, לא הצפנה: <code>base64 -d</code> הופך אותו. זו אותה דליפה שמצאת עכשיו." }, null, { en: "It works, but nothing is reviewed or reproducible: a rebuilt cluster is missing its secrets, and rotation means touching every cluster by hand.", he: "זה עובד, אבל שום דבר לא עובר review ולא ניתן לשחזור: cluster שנבנה מחדש חסר את ה-secrets שלו, והחלפת סיסמה אומרת לגעת ביד בכל cluster." }],
          explain: { en: "Right. Git declares that a secret exists and where it comes from; the value lives in a system built for secrets, with access control, audit and rotation. ESO is the common choice on AWS; Sealed Secrets and SOPS keep encrypted values in Git when there's no secret manager.", he: "נכון. Git מצהיר שה-secret קיים ומאיפה הוא מגיע; הערך גר במערכת שנבנתה בשביל secrets, עם בקרת גישה, audit והחלפה. ESO הוא הבחירה הנפוצה ב-AWS; Sealed Secrets ו-SOPS שומרים ערכים מוצפנים ב-Git כשאין secret manager." }
        },
        hints: [{ en: "What does <code>echo cGFzc3dvcmQ= | base64 -d</code> print?", he: "מה <code>echo cGFzc3dvcmQ= | base64 -d</code> מדפיס?" }] },
      { id: "scale", t: { en: "Decide: the platform will grow to 40 services × 4 environments × 6 clusters. How do you create the Applications?", he: "החלט: הפלטפורמה תגדל ל-40 שירותים × 4 סביבות × 6 clusters. איך יוצרים את ה-Applications?" },
        ask: {
          q: { en: "App-of-apps, ApplicationSet, or one big app?", he: "app-of-apps, ApplicationSet, או app אחד גדול?" },
          options: [
            { en: "Keep app-of-apps and write every Application file by hand (hundreds of them)", he: "להישאר עם app-of-apps ולכתוב כל קובץ Application ביד (מאות כאלה)" },
            { en: "An ApplicationSet whose generators (Git directories × the cluster list) stamp out Applications from one template; keep app-of-apps to bootstrap the platform add-ons", he: "ApplicationSet שה-generators שלו (תיקיות ב-Git × רשימת ה-clusters) מייצרים Applications מ-template אחד; להשאיר app-of-apps ל-bootstrap של רכיבי הפלטפורמה" },
            { en: "One Application pointing at the repo root with directory recurse", he: "Application אחד שמצביע על השורש של ה-repo עם directory recurse" }
          ],
          answer: 1,
          why: [{ en: "Copy-paste at that scale drifts: one file gets a different syncPolicy, adding a cluster means hundreds of new files, and reviews become meaningless.", he: "copy-paste בקנה מידה כזה מתפזר: קובץ אחד מקבל syncPolicy אחר, הוספת cluster אומרת מאות קבצים חדשים, וה-reviews מאבדים משמעות." }, null, { en: "One app = one blast radius: a single broken manifest blocks every service's sync, diffs are huge, there's no per-team ownership or RBAC, and health tells you nothing useful.", he: "app אחד = blast radius אחד: manifest שבור אחד חוסם את ה-sync של כל השירותים, ה-diffs ענקיים, אין בעלות או RBAC לכל צוות, וה-health לא אומר שום דבר שימושי." }],
          explain: { en: "Right. An ApplicationSet turns \"a folder exists for this service in this environment\" into an Application automatically, with the same policy everywhere. Pair it with AppProjects so each team can only deploy to its own namespaces.", he: "נכון. ApplicationSet הופך את \"קיימת תיקייה לשירות הזה בסביבה הזאת\" ל-Application באופן אוטומטי, עם אותה מדיניות בכל מקום. משלבים אותו עם AppProjects כך שכל צוות יכול לעשות deploy רק ל-namespaces שלו." }
        },
        hints: [{ en: "Count the files each option needs when you add one cluster.", he: "ספור כמה קבצים כל אפשרות צריכה כשמוסיפים cluster אחד." }] },
      { id: "drift", t: { en: "Decide: what is the drift policy for production?", he: "החלט: מה מדיניות ה-drift ל-production?" },
        ask: {
          q: { en: "Pick the production drift policy you'd defend in a design review", he: "בחר את מדיניות ה-drift ל-production שהיית מגן עליה בסקירת תכנון" },
          options: [
            { en: "Auto-sync with selfHeal on; a documented break-glass (pause auto-sync on one app, fix, put it back through Git within hours); alerts on long OutOfSync and on repeated self-heals; ignoreDifferences only for fields another controller owns", he: "auto-sync עם selfHeal פועל; break-glass מתועד (לעצור auto-sync ל-app אחד, לתקן, להחזיר דרך Git תוך שעות); alerts על OutOfSync ארוך ועל self-heal חוזר; ignoreDifferences רק לשדות ש-controller אחר מחזיק" },
            { en: "selfHeal off; engineers fix incidents with kubectl and update Git later", he: "selfHeal כבוי; מהנדסים מתקנים תקלות עם kubectl ומעדכנים את Git אחר כך" },
            { en: "No auto-sync in production at all: a person clicks Sync after every merge", he: "בלי auto-sync ב-production בכלל: בן אדם לוחץ Sync אחרי כל merge" }
          ],
          answer: 0,
          why: [null, { en: "\"Later\" rarely comes. Drift piles up, Git stops describing production, and the next unrelated sync reverts someone's emergency fix at the worst moment.", he: "\"אחר כך\" כמעט אף פעם לא מגיע. drift מצטבר, Git מפסיק לתאר את production, וה-sync הבא, שלא קשור לכלום, מבטל תיקון חירום של מישהו ברגע הכי גרוע." }, { en: "It can be right in some regulated setups, but it's slow, drift goes unnoticed between clicks, and approval is better done on the PR (with sync windows if you need change freezes).", he: "זה יכול להתאים לחלק מהסביבות המפוקחות, אבל זה איטי, drift לא מזוהה בין לחיצה ללחיצה, ועדיף לעשות את האישור על ה-PR (עם sync windows אם צריך הקפאת שינויים)." }],
          explain: { en: "Right. Enforce Git by default, make the exception explicit and short-lived, and alert on the signals that mean someone or something keeps fighting Git, like the HPA you just fixed.", he: "נכון. אוכפים את Git כברירת מחדל, הופכים את החריגה למפורשת וקצרה, ועושים alerts על הסימנים שמשהו או מישהו ממשיך להילחם ב-Git, כמו ה-HPA שתיקנת עכשיו." }
        },
        hints: [{ en: "Which option still works at 3 AM during an incident, and still leaves Git true the next morning?", he: "איזו אפשרות עדיין עובדת ב-3 בלילה באמצע תקלה, ועדיין משאירה את Git נכון בבוקר שאחרי?" }] }
    ],
    debrief: {
      en: "This is the level where tools become policy. You saw <b>app-of-apps</b> bootstrap a platform from one manifest, and diagnosed a real ownership conflict: Git and the HPA both owned <code>replicas</code>, and selfHeal turned that into a loop. You fixed it the way you'd explain it in a review (one owner per field, and the replicas dip to 1 when a field is removed). You promoted with a reviewable commit, found a leaked credential, and chose positions on environments, secrets, scaling the app definitions, and drift. Each answer is a trade-off you can now defend with evidence.",
      he: "זו הרמה שבה כלים הופכים למדיניות. ראית <b>app-of-apps</b> מרים פלטפורמה מ-manifest אחד, ואבחנת קונפליקט בעלות אמיתי: גם Git וגם ה-HPA החזיקו ב-<code>replicas</code>, ו-selfHeal הפך את זה ללולאה. תיקנת את זה כמו שהיית מסביר בסקירה (בעלים אחד לכל שדה, וה-replicas יורדים ל-1 כששדה מוסר). קידמת גרסה עם commit שאפשר לעשות לו review, מצאת credential שדלף, ובחרת עמדות לגבי סביבות, secrets, scaling של הגדרות האפליקציות, ו-drift. כל תשובה היא trade-off שאתה יכול עכשיו להגן עליו עם ראיות."
    },
    followups: [
      { level: 2, q: { en: "What is the app-of-apps pattern, and what problem does it solve?", he: "מה זו תבנית ה-app-of-apps, ואיזו בעיה היא פותרת?" }, a: { en: "A root Application whose source path contains other Application manifests. You apply the root once; Argo CD creates and manages the children from Git. It solves bootstrapping (a new cluster gets everything from one apply), and makes adding or changing an app a reviewed commit, including its syncPolicy. Watch out: with selfHeal on the root, argocd app set on a child is reverted; change child specs in Git.", he: "Application שורש שה-path שלו מכיל manifests של Applications אחרים. מחילים את השורש פעם אחת; Argo CD יוצר ומנהל את הילדים מ-Git. זה פותר bootstrap (cluster חדש מקבל הכל מ-apply אחד), והופך הוספה או שינוי של app ל-commit שעובר review, כולל ה-syncPolicy שלו. שים לב: עם selfHeal על השורש, argocd app set על ילד מתבטל; משנים את ה-spec של הילדים ב-Git." } },
      { level: 3, q: { en: "How do you run an HPA-managed workload under GitOps without the two fighting?", he: "איך מריצים workload שמנוהל על ידי HPA תחת GitOps בלי ששניהם יילחמו?" }, a: { en: "Give replicas one owner: omit spec.replicas from the manifest (the HPA's minReplicas covers the initial size), or keep it and add ignoreDifferences on /spec/replicas, plus the RespectIgnoreDifferences=true sync option so syncs don't overwrite it. Removing the field from an already-applied manifest drops the Deployment to 1 replica once (apply deletes a previously-applied field), so add ignoreDifferences first. The same applies to VPA-managed resources, KEDA, injected sidecars and mutating webhooks; the managedFieldsManagers option of ignoreDifferences can ignore fields by the controller that owns them.", he: "לתת ל-replicas בעלים אחד: להשמיט את spec.replicas מה-manifest (ה-minReplicas של ה-HPA מכסה את הגודל ההתחלתי), או להשאיר אותו ולהוסיף ignoreDifferences על /spec/replicas, יחד עם ה-sync option RespectIgnoreDifferences=true כדי ש-sync לא ידרוס אותו. הסרת השדה מ-manifest שכבר הוחל מורידה את ה-Deployment ל-replica אחד פעם אחת (apply מוחק שדה שהוחל קודם), אז מוסיפים קודם ignoreDifferences. אותו דבר נכון למשאבים שמנוהלים על ידי VPA, ל-KEDA, ל-sidecars מוזרקים ול-mutating webhooks; האפשרות managedFieldsManagers של ignoreDifferences יכולה להתעלם משדות לפי ה-controller שמחזיק בהם." } },
      { level: 3, q: { en: "How do you promote a release across environments in GitOps?", he: "איך מקדמים release בין סביבות ב-GitOps?" }, a: { en: "One branch, one folder (Kustomize overlay or Helm values file) per environment; promotion is a commit to the next environment's folder, ideally made by automation (Argo CD Image Updater, Kargo, a CI job or Renovate opening a PR) after the previous environment passes its checks. Promote immutable artifacts (image digests, pinned chart versions), keep environment-specific config separate from the version bump, and gate prod with PR approval, sync windows and progressive delivery.", he: "branch אחד, תיקייה אחת (overlay של Kustomize או קובץ values של Helm) לכל סביבה; קידום הוא commit לתיקייה של הסביבה הבאה, רצוי על ידי אוטומציה (Argo CD Image Updater, Kargo, job ב-CI או Renovate שפותח PR) אחרי שהסביבה הקודמת עברה את הבדיקות שלה. מקדמים artifacts שלא משתנים (digests של images, גרסאות chart נעולות), מפרידים config שתלוי בסביבה מהעלאת הגרסה, ושומרים על prod עם אישור PR, sync windows ו-progressive delivery." } },
      { level: 4, q: { en: "Design the GitOps platform for 200 microservices in 3 regions. What are the key decisions?", he: "תכנן את פלטפורמת ה-GitOps ל-200 microservices ב-3 regions. מה ההחלטות המרכזיות?" }, a: { en: "Topology: one Argo CD per region (or hub-and-spoke) to limit blast radius, with the application controller sharded across clusters. Repos: app source in service repos, deploy config in a small number of config repos (per team or per domain) to keep PR noise and permissions manageable. Generation: ApplicationSets (Git directory × cluster generators) and AppProjects for tenancy (allowed repos, namespaces, kinds). Safety: progressive delivery (Argo Rollouts) and sync waves; policy (Kyverno) in CI and in admission. Secrets via ESO from a secret manager. Operations: notifications to the owning team, SLOs on time-to-sync and on OutOfSync, webhooks instead of polling, and disaster recovery that rebuilds a cluster from the bootstrap app.", he: "טופולוגיה: Argo CD אחד לכל region (או hub-and-spoke) כדי להגביל blast radius, עם sharding של ה-application controller בין clusters. repos: קוד האפליקציה ב-repos של השירותים, config של deploy במספר קטן של config repos (לפי צוות או domain) כדי לשמור רעש של PRs והרשאות ניתנים לניהול. יצירה: ApplicationSets (generators של תיקיות Git × clusters) ו-AppProjects ל-tenancy (repos, namespaces ו-kinds מותרים). בטיחות: progressive delivery (Argo Rollouts) ו-sync waves; policy (Kyverno) ב-CI וב-admission. secrets דרך ESO מ-secret manager. תפעול: notifications לצוות שמחזיק, SLOs על זמן עד sync ועל OutOfSync, webhooks במקום polling, ו-disaster recovery שבונה cluster מחדש מה-bootstrap app." } },
      { level: 4, q: { en: "Compare Sealed Secrets, SOPS and the External Secrets Operator. When would you pick each?", he: "השווה בין Sealed Secrets, SOPS ו-External Secrets Operator. מתי היית בוחר בכל אחד?" }, a: { en: "Sealed Secrets: encrypt with the cluster controller's public key, commit the SealedSecret; simple and self-contained, but tied to one cluster's key (key backup and rotation are on you) and values still live in Git, encrypted. SOPS: encrypts values in files with KMS/age/PGP keys, works with Helm/Kustomize via plugins (or Flux natively); good for multi-cluster with cloud KMS, but decryption needs tooling in the GitOps pipeline. ESO: Git holds an ExternalSecret that references a key in AWS Secrets Manager, Vault, GCP and others; the operator syncs it into a Secret and can refresh rotated values. Best when you already have a secret manager, need rotation, audit and one source across clusters; the cost is a runtime dependency on that manager and IAM setup (IRSA/Pod Identity).", he: "Sealed Secrets: מצפינים עם המפתח הציבורי של ה-controller ב-cluster, ועושים commit ל-SealedSecret; פשוט ועצמאי, אבל קשור למפתח של cluster אחד (הגיבוי וההחלפה של המפתח עליך) והערכים עדיין גרים ב-Git, מוצפנים. SOPS: מצפין ערכים בתוך קבצים עם מפתחות KMS/age/PGP, עובד עם Helm/Kustomize דרך plugins (או ב-Flux באופן מובנה); טוב ל-multi-cluster עם KMS בענן, אבל הפענוח דורש כלים ב-pipeline של GitOps. ESO: ב-Git נמצא ExternalSecret שמפנה למפתח ב-AWS Secrets Manager, Vault, GCP ואחרים; ה-operator מסנכרן אותו ל-Secret ויכול לרענן ערכים שהוחלפו. הכי טוב כשכבר יש secret manager, וצריך החלפה, audit ומקור אחד בין clusters; המחיר הוא תלות בזמן ריצה ב-manager הזה והגדרת IAM (IRSA/Pod Identity)." } }
    ],
    solution: ["argocd app list", "argocd app get platform", "kubectl get hpa -n podinfo-prod", "kubectl get deploy -n podinfo-prod", "sleep 20", "kubectl get hpa,deploy -n podinfo-prod", "argocd app get podinfo-prod", { answer: "hpa" },
      "cd platform-config", "git pull", { edit: CFG + "/" + PROD, replace: [["  replicas: 2\n", ""]] }, "git commit -am 'prod: let the HPA own replicas'", "git push", "argocd app get podinfo-prod --refresh", "sleep 60", "kubectl get hpa,deploy -n podinfo-prod",
      "sed -i 's/podinfo:6.7.1/podinfo:6.8.0/' envs/prod/podinfo/deployment.yaml", "git commit -am 'Promote podinfo 6.8.0 to prod'", "git push", "argocd app get podinfo-prod --refresh", "sleep 30", "argocd app get podinfo-prod", { answer: "envs" },
      "ls envs/prod/podinfo", "cat envs/prod/podinfo/configmap.yaml", { answer: "secrets" }, { answer: "scale" }, { answer: "drift" }]
  });
})();
