window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };

/* Running the tools behind the platform: Jenkins in production, Kubernetes on bare metal,
   Datadog day to day, and building tools that other developers use. */
(function () {
  const T = (en, he) => ({ en, he });
  const O = (...o) => o.map(x => Array.isArray(x) ? T(x[0], x[1]) : T(x, x));

  // ------------------------------------------------------------------ jenkins-in-production
  const J_CASC = `<pre># jenkins.yaml, loaded through CASC_JENKINS_CONFIG
jenkins:
  numExecutors: 0                      # nothing builds on the controller
  clouds:
    - kubernetes:
        name: k8s
        namespace: ci
        jenkinsUrl: http://jenkins.ci.svc:8080
        webSocket: true                # agents dial in over HTTP, no port 50000
        containerCapStr: "60"          # upper limit on concurrent agent pods
unclassified:
  globalLibraries:
    libraries:
      - name: pipeline-lib
        defaultVersion: v3.4.0         # a tag, not main
        retriever:
          modernSCM:
            scm:
              git: { remote: https://git.example.internal/ci/pipeline-lib.git }</pre>`;
  const J_LIB = `<pre>// pipeline-lib/vars/servicePipeline.groovy
def call(Map cfg) {
  pipeline {
    agent { kubernetes { yaml libraryResource('pods/build.yaml') } }
    options { timeout(time: 30, unit: 'MINUTES'); disableConcurrentBuilds(abortPrevious: true) }
    stages {
      stage('Test')  { steps { sh 'make test' } }
      stage('Image') { when { branch 'main' }; steps { sh "make image NAME=\${cfg.name}" } }
    }
    post { always { junit allowEmptyResults: true, testResults: 'reports/*.xml' } }
  }
}

// Jenkinsfile in every service repo: two lines
@Library('pipeline-lib@v3.4.0') _
servicePipeline(name: 'shop-api')</pre>`;

  INFRA.lessons.push({
    id: "jenkins-in-production", track: "cloud", order: 154, icon: "🎩", level: 3, minutes: 14,
    title: T("Running Jenkins in Production: Controller, Agents, Shared Libraries and Upgrades", "להריץ Jenkins בפרודקשן: controller, agents, shared libraries ושדרוגים"),
    tldr: T(
      "Jenkins is one stateful Java process (the controller) that schedules work on disposable agents. Keep builds off the controller, keep its configuration in Git, share pipeline code through a versioned library, and rehearse the restore. Then it is a boring service instead of a pet.",
      "ה-controller של Jenkins הוא תהליך Java אחד עם state, שמחלק עבודה ל-agents חד-פעמיים. אל תריץ builds על ה-controller, שמור את הקונפיגורציה שלו ב-Git, שתף קוד pipeline דרך ספרייה עם גרסאות, ותרגל שחזור. ככה הוא נהיה שירות משעמם ולא חיית מחמד."),
    analogy: T(
      "The controller is an air traffic control tower and the agents are the planes. The tower keeps the schedule, the radio log and the keys. You can lose a plane and send another one. If someone starts repairing engines inside the tower, every flight at the airport is late.",
      "ה-controller הוא מגדל פיקוח וה-agents הם המטוסים. המגדל מחזיק את לוח הזמנים, את יומן הקשר ואת המפתחות. מטוס אחד אפשר להחליף באחר. אבל אם מישהו מתחיל לתקן מנועים בתוך המגדל, כל הטיסות בשדה מתעכבות."),
    sections: [
      { h: T("What runs where", "מה רץ איפה"), body: T(
        `<p>The most useful fact about Jenkins: <strong>the Groovy in your Jenkinsfile runs on the controller; only steps such as <code>sh</code> run on the agent.</strong></p>
<table><tr><th>Part</th><th>Job</th><th>If it dies</th></tr>
<tr><td>Controller</td><td>UI, queue, credentials, Groovy execution, build history</td><td>No CI for anyone. Open source Jenkins has no active/active mode</td></tr>
<tr><td>Agent</td><td>Checkout, compile, test, push</td><td>One build fails; start another agent</td></tr>
<tr><td><code>JENKINS_HOME</code></td><td>Jobs, builds, plugins, encrypted secrets, all as files</td><td>You restore from backup, or start over</td></tr></table>
<ul><li>Set executors on the built-in node to <strong>0</strong>. A build that runs there can read every file in <code>JENKINS_HOME</code>, including the encryption keys.</li>
<li>Parsing a 200 MB JSON file in Groovy uses the controller's heap. Do it with <code>sh 'jq ...'</code> on the agent.</li></ul>
<blockquote>💡 Real world: "Jenkins is slow every morning" is often a scripted loop that calls an API for hundreds of jobs in Groovy. Moving it into a script on an agent fixes it for everyone.</blockquote>`,
        `<p>העובדה הכי שימושית על Jenkins: <strong>קוד ה-Groovy שב-Jenkinsfile רץ על ה-controller. רק steps כמו <code>sh</code> רצים על ה-agent.</strong></p>
<table><tr><th>חלק</th><th>תפקיד</th><th>אם הוא נופל</th></tr>
<tr><td>Controller</td><td>ממשק, תור, credentials, הרצת Groovy, היסטוריית builds</td><td>אין CI לאף אחד. לגרסת הקוד הפתוח אין מצב active/active</td></tr>
<tr><td>Agent</td><td>Checkout, קומפילציה, בדיקות, push</td><td>נכשל build אחד, ומרימים agent אחר</td></tr>
<tr><td><code>JENKINS_HOME</code></td><td>Jobs, builds, plugins ו-secrets מוצפנים, הכול כקבצים</td><td>משחזרים מגיבוי, או מתחילים מאפס</td></tr></table>
<ul><li>הגדר <strong>0</strong> executors על ה-built-in node. מי שרץ שם יכול לקרוא כל קובץ ב-<code>JENKINS_HOME</code>, כולל מפתחות ההצפנה.</li>
<li>פענוח של קובץ JSON בגודל 200 MB בתוך Groovy אוכל את ה-heap של ה-controller. עשה את זה עם <code>sh 'jq ...'</code> על ה-agent.</li></ul>
<blockquote>💡 מהשטח: כשאומרים "ה-Jenkins איטי כל בוקר", הרבה פעמים מדובר בלולאת Groovy שקוראת ל-API עבור מאות jobs. מעבירים אותה לסקריפט על agent, והבעיה נפתרת לכולם.</blockquote>`) },
      { h: T("Configuration as code and disposable agents", "קונפיגורציה כקוד ו-agents חד-פעמיים"), body: T(
        `<p>Clicking through "Manage Jenkins" builds a server nobody can rebuild. Use three files in Git: a Dockerfile, <code>plugins.txt</code> with <strong>pinned</strong> plugin versions, and a JCasC (Configuration as Code) YAML.</p>${J_CASC}
<p>With the Kubernetes plugin, every build gets a fresh pod: a clean workspace, its own tool versions and no leftovers. The price is a cold start (often 10-60 s) and an empty dependency cache, so use a prebuilt agent image and a remote cache.</p>
<blockquote>⚠️ Production tip: keep static agents only for what a pod can't do, such as macOS, special hardware or licensed tools. Give them labels, and wipe the workspace after each build.</blockquote>`,
        `<p>לחיצות ב-"Manage Jenkins" בונות שרת שאף אחד לא יודע לבנות מחדש. שמור ב-Git שלושה קבצים: Dockerfile, קובץ <code>plugins.txt</code> עם גרסאות plugins <strong>נעולות</strong>, ו-YAML של JCasC (Configuration as Code).</p>${J_CASC}
<p>עם ה-plugin של Kubernetes כל build מקבל Pod חדש: workspace נקי, גרסאות כלים משלו ובלי שאריות. המחיר הוא cold start (הרבה פעמים 10-60 שניות) ו-cache ריק של dependencies, ולכן כדאי להכין image מראש ל-agent ולהשתמש ב-cache מרוחק.</p>
<blockquote>⚠️ טיפ לפרודקשן: השאר agents קבועים רק למה ש-Pod לא יכול לעשות, כמו macOS, חומרה מיוחדת או כלים עם רישיון. תן להם labels, ונקה את ה-workspace אחרי כל build.</blockquote>`) },
      { h: T("Shared libraries: one pipeline, 200 repos", "ספרייה משותפת: pipeline אחד בשביל 200 repos"), body: T(
        `<p>Copy-pasted Jenkinsfiles drift. A shared library moves the pipeline into its own repo: <code>vars/</code> holds steps you call by file name, <code>src/</code> holds classes, <code>resources/</code> holds templates.</p>${J_LIB}
<ul><li><strong>Version it.</strong> If all repos load <code>main</code>, one bad merge breaks all of them at once. Use tags and move a few repos first.</li>
<li><strong>Trust.</strong> Global libraries can be marked trusted and then run outside the Groovy sandbox, so write access to that repo is close to Jenkins admin. Protect the branch. Folder-level libraries are always untrusted.</li>
<li><strong>Keep it thin.</strong> Put logic in <code>make</code> targets or scripts. They can be run on a laptop and survive a move to another CI system.</li></ul>`,
        `<p>קובצי Jenkinsfile שהועתקו מ-repo ל-repo מתרחקים זה מזה עם הזמן. Shared library מעבירה את ה-pipeline ל-repo משלו: ב-<code>vars/</code> יש steps שקוראים להם לפי שם הקובץ, ב-<code>src/</code> יש classes, וב-<code>resources/</code> יש templates.</p>${J_LIB}
<ul><li><strong>נהל גרסאות.</strong> אם כל ה-repos טוענים את <code>main</code>, merge גרוע אחד שובר את כולם בבת אחת. השתמש ב-tags והעבר קודם כמה repos.</li>
<li><strong>אמון.</strong> ספרייה גלובלית שסומנה trusted רצה מחוץ ל-sandbox של Groovy, ולכן הרשאת כתיבה ל-repo הזה כמעט שווה להרשאת admin ב-Jenkins. הגן על ה-branch. ספרייה ברמת folder היא תמיד untrusted.</li>
<li><strong>שמור עליה רזה.</strong> שים את הלוגיקה ב-targets של <code>make</code> או בסקריפטים. אפשר להריץ אותם על הלפטופ, והם שורדים מעבר למערכת CI אחרת.</li></ul>`) },
      { h: T("Backups, plugins and upgrades", "גיבויים, plugins ושדרוגים"), body: T(
        `<p>Most Jenkins outages follow a plugin update. Plugins share one JVM and depend on each other, so treat an upgrade as a release:</p>
<ol><li>Follow the LTS line. Read its upgrade guide and check the required Java version; recent lines have dropped Java 17.</li>
<li>Build a new image from the pinned <code>plugins.txt</code>. Start it as a staging controller with a <strong>copy</strong> of <code>JENKINS_HOME</code>, with outbound credentials and triggers disabled.</li>
<li>Run a few real pipelines, then put production in quiet mode, snapshot the volume and swap the image.</li>
<li>Roll back image and volume <strong>together</strong>. A newer plugin may have rewritten config files.</li></ol>
<p>Back up <code>JENKINS_HOME</code>, but store <code>secrets/master.key</code> <strong>separately</strong>. Together with the rest of the backup it decrypts every credential. Without it, a restore leaves you with credentials nobody can read.</p>
<blockquote>⚠️ Production tip: a backup you never restored is a guess. Restore to a throwaway controller every quarter and time it; that number is your real RTO.</blockquote>`,
        `<p>רוב התקלות ב-Jenkins מגיעות אחרי עדכון plugin. כל ה-plugins חולקים JVM אחד ותלויים זה בזה, ולכן תתייחס לשדרוג כמו ל-release:</p>
<ol><li>היצמד לקו LTS. קרא את מדריך השדרוג ובדוק איזו גרסת Java נדרשת. קווים חדשים כבר לא תומכים ב-Java 17.</li>
<li>בנה image חדש מ-<code>plugins.txt</code> הנעול. הרם אותו כ-controller של staging עם <strong>עותק</strong> של <code>JENKINS_HOME</code>, כשה-triggers וה-credentials כלפי חוץ מנוטרלים.</li>
<li>הרץ כמה pipelines אמיתיים, ואז העבר את הפרודקשן ל-quiet mode, צור snapshot ל-volume והחלף את ה-image.</li>
<li>ב-rollback מחזירים את ה-image ואת ה-volume <strong>יחד</strong>. ייתכן ש-plugin חדש כבר שכתב קובצי קונפיגורציה.</li></ol>
<p>גבה את <code>JENKINS_HOME</code>, אבל שמור את <code>secrets/master.key</code> <strong>בנפרד</strong>. יחד עם שאר הגיבוי הוא מפענח כל credential. בלעדיו, השחזור נותן credentials שאף אחד לא יכול לקרוא.</p>
<blockquote>⚠️ טיפ לפרודקשן: גיבוי שמעולם לא שוחזר הוא ניחוש. שחזר פעם ברבעון ל-controller זמני ומדוד כמה זמן זה לקח. המספר הזה הוא ה-RTO האמיתי שלך.</blockquote>`) },
      { h: T("When builds are stuck: a short triage", "כש-builds תקועים: אבחון קצר"), body: T(
        `<table><tr><th>Symptom</th><th>Look at</th><th>Usual cause</th></tr>
<tr><td>"Waiting for next available executor"</td><td>Queue tooltip, agent pods in <code>Pending</code></td><td>Label typo, container cap reached, no node capacity or quota</td></tr>
<tr><td>Agent goes offline mid-build</td><td><code>kubectl describe pod</code>, last state</td><td>OOMKilled, spot node reclaimed, proxy closing an idle WebSocket</td></tr>
<tr><td>UI slow, all builds slow</td><td>Heap and GC, <code>/threadDump</code>, disk latency</td><td>Heavy Groovy, too much build history, slow network disk</td></tr>
<tr><td>Disk full</td><td><code>du</code> on <code>jobs/</code></td><td>No <code>buildDiscarder</code>, artifacts kept in Jenkins instead of an artifact store</td></tr></table>
<p>Pipeline state is written to disk after almost every step so builds can survive a restart. For builds you can simply rerun, the <code>PERFORMANCE_OPTIMIZED</code> durability setting cuts that I/O a lot; the cost is losing running builds in a hard crash.</p>
<p>Watch four numbers: queue length, time waiting in queue, controller heap after GC, and free disk. Queue time is the one developers feel.</p>`,
        `<table><tr><th>סימפטום</th><th>איפה מסתכלים</th><th>הסיבה הרגילה</th></tr>
<tr><td><code>Waiting for next available executor</code></td><td>ההסבר בתור, Pod-ים של agents במצב <code>Pending</code></td><td>טעות ב-label, הגעה ל-container cap, אין מקום ב-nodes או ב-quota</td></tr>
<tr><td>Agent מתנתק באמצע build</td><td><code>kubectl describe pod</code>, ה-last state</td><td>חריגת זיכרון (OOMKilled), מכונת spot שנלקחה, או proxy שסוגר WebSocket שקט</td></tr>
<tr><td>הממשק וכל ה-builds איטיים</td><td>Heap ו-GC, <code>/threadDump</code>, latency של הדיסק</td><td>Groovy כבד, יותר מדי היסטוריה, דיסק רשת איטי</td></tr>
<tr><td>הדיסק מלא</td><td><code>du</code> על <code>jobs/</code></td><td>אין <code>buildDiscarder</code>, או ש-artifacts נשמרים ב-Jenkins ולא ב-artifact store</td></tr></table>
<p>מצב ה-pipeline נכתב לדיסק אחרי כמעט כל step, כדי ש-builds ישרדו restart. ב-builds שאפשר פשוט להריץ שוב, הגדרת ה-durability בשם <code>PERFORMANCE_OPTIMIZED</code> מורידה הרבה מה-I/O. המחיר: בקריסה קשה מאבדים builds שרצים.</p>
<p>עקוב אחרי ארבעה מספרים: אורך התור, זמן ההמתנה בתור, ה-heap של ה-controller אחרי GC, והמקום הפנוי בדיסק. את זמן ההמתנה המפתחים מרגישים.</p>`) }
    ],
    diagram: "git push --webhook--> [controller: queue + Groovy + credentials] --> JENKINS_HOME (disk, backed up)\n                               |\n                 +-------------+-------------+\n                 v             v             v\n            [agent pod]   [agent pod]   [static agent: macOS / hardware]\n              sh, test      sh, build      sh, sign",
    handsOn: [
      { cmd: "docker run -d --name jenkins -p 8080:8080 -v jenkins_home:/var/jenkins_home jenkins/jenkins:lts", what: T("Start a local controller to play with", "הרמת controller מקומי למשחקים") },
      { cmd: "docker exec jenkins cat /var/jenkins_home/secrets/initialAdminPassword", what: T("The first-login password", "הסיסמה לכניסה הראשונה") },
      { cmd: "docker exec jenkins ls /var/jenkins_home /var/jenkins_home/secrets", what: T("See that everything is files, including the keys", "רואים שהכול קבצים, כולל המפתחות") },
      { cmd: "kubectl get pods -n ci --field-selector=status.phase=Pending", what: T("Agent pods that can't be scheduled (when agents run on Kubernetes)", "Pod-ים של agents שלא הצליחו לקבל node (כשה-agents רצים על Kubernetes)") }
    ],
    mnemonic: T("Tower, planes, black box: controller schedules, agents work, JENKINS_HOME remembers.", "מגדל, מטוסים, קופסה שחורה: ה-controller מתזמן, ה-agents עובדים, וב-JENKINS_HOME שמור הזיכרון."),
    pitfalls: [
      T("Running builds on the controller: one build can starve everyone and read all credentials.", "הרצת builds על ה-controller. מספיק build אחד כדי לחנוק את כולם ולקרוא את כל ה-credentials."),
      T("Double quotes around a secret in <code>sh \"...\"</code>: Groovy expands it before the shell and it can leak. Use single quotes.", "גרשיים כפולים סביב secret ב-<code>sh \"...\"</code>: ה-Groovy פותח אותו לפני ה-shell והוא עלול לדלוף. השתמש בגרש בודד."),
      T("Clicking \"update all plugins\" on production with no snapshot.", "לחיצה על \"עדכן את כל ה-plugins\" בפרודקשן בלי snapshot.")
    ],
    interview: [
      { q: T("How do you make Jenkins highly available?", "איך עושים ל-Jenkins זמינות גבוהה?"),
        a: T("Open source Jenkins runs one active controller, so aim for fast recovery: config in Git, image with pinned plugins, JENKINS_HOME on a replicated volume with snapshots, automatic restart on another node, and a tested restore. Splitting teams across several controllers reduces the blast radius.", "בגרסת הקוד הפתוח יש controller פעיל אחד, ולכן מכוונים להתאוששות מהירה: קונפיגורציה ב-Git, image עם plugins נעולים, JENKINS_HOME על volume משוכפל עם snapshots, הרמה אוטומטית על node אחר ושחזור שנבדק. חלוקת הצוותים בין כמה controllers מקטינה את ה-blast radius.") },
      { q: T("200 repos have almost the same Jenkinsfile. What do you do?", "ל-200 repos יש כמעט אותו Jenkinsfile. מה עושים?"),
        a: T("Move the pipeline to a versioned shared library with a small set of parameters, keep build logic in scripts, migrate a few repos first, then roll new tags gradually and report who is behind.", "מעבירים את ה-pipeline ל-shared library עם גרסאות ומעט פרמטרים, משאירים את לוגיקת ה-build בסקריפטים, מעבירים קודם כמה repos, ואז מגלגלים tags חדשים בהדרגה ומראים מי מאחור.") }
    ],
    quiz: [
      { q: T("Where does a Groovy loop in a Jenkinsfile consume CPU and memory?", "איפה לולאת Groovy בתוך Jenkinsfile צורכת CPU וזיכרון?"),
        options: O(["On the agent that runs the stage", "על ה-agent שמריץ את ה-stage"], ["On the controller", "על ה-controller"], ["In the Git server", "בשרת ה-Git"], ["In the browser of the user", "בדפדפן של המשתמש"]), answer: 1,
        explain: T("Pipeline Groovy is interpreted on the controller. Only steps such as sh do their work on the agent.", "ה-Groovy של ה-pipeline רץ על ה-controller. רק steps כמו sh עושים את העבודה על ה-agent.") },
      { q: T("Why store master.key apart from the main backup?", "למה שומרים את master.key בנפרד מהגיבוי הראשי?"),
        options: O(["It is too large for the archive", "הוא גדול מדי לארכיון"], ["It changes after every build", "הוא משתנה אחרי כל build"], ["Jenkins refuses to restore it", "אי אפשר לשחזר אותו ב-Jenkins"], ["With the backup, it decrypts all credentials", "יחד עם הגיבוי הוא מפענח את כל ה-credentials"]), answer: 3,
        explain: T("Whoever has both can read every stored secret. You still need it for a full restore, so keep it somewhere safe.", "מי שמחזיק בשניהם יכול לקרוא כל secret שמור. הוא עדיין נחוץ לשחזור מלא, אז שמור אותו במקום בטוח.") },
      { q: T("What is the safest way to release a change to a shared library used by 200 repos?", "מה הדרך הבטוחה לשחרר שינוי ב-shared library שמשמשת 200 repos?"),
        options: O(["Tag a version and move a few repos first", "לתייג גרסה ולהעביר קודם כמה repos"], ["Merge to main, since all repos load main", "לעשות merge ל-main, כי כולם טוענים את main"], ["Edit the library inside the Jenkins UI", "לערוך את הספרייה בתוך הממשק של Jenkins"], ["Copy the change to every Jenkinsfile", "להעתיק את השינוי לכל Jenkinsfile"]), answer: 0,
        explain: T("Pinned versions turn a global change into a gradual rollout with an easy way back.", "גרסאות נעולות הופכות שינוי גלובלי ל-rollout הדרגתי עם דרך קלה חזרה.") }
    ],
    related: ["cicd-platforms-compare", "cicd-fast-reliable", "devtools-for-developers", "cloud-cicd"]
  });

  // ------------------------------------------------------------------ k8s-on-bare-metal
  const B_BMH = `<pre>apiVersion: metal3.io/v1alpha1
kind: BareMetalHost
metadata: { name: rack3-node07, namespace: metal }
spec:
  online: true
  bootMACAddress: "aa:bb:cc:00:03:07"
  bmc:
    address: redfish-virtualmedia://10.20.3.7/redfish/v1/Systems/1
    credentialsName: rack3-node07-bmc
  rootDeviceHints: { model: "BOOT-SSD" }   # never guess /dev/sda on a node with data disks</pre>`;
  const B_DEAD = `<pre># 1. Prove it is off. The BMC knows, the network does not
ipmitool -I lanplus -H 10.20.3.7 -U ops -E chassis power off
ipmitool -I lanplus -H 10.20.3.7 -U ops -E chassis power status

# 2. Only then tell Kubernetes: delete the pods and detach the volumes now
kubectl taint nodes rack3-node07 node.kubernetes.io/out-of-service=nodeshutdown:NoExecute

# 3. After repair, remove the taint yourself
kubectl taint nodes rack3-node07 node.kubernetes.io/out-of-service=nodeshutdown:NoExecute-</pre>`;
  const B_PROM = `<pre># correctable memory errors are rising: plan a DIMM swap
increase(node_edac_correctable_errors_total[24h]) > 100
# a software RAID member failed
node_md_disks{state="failed"} > 0
# a flapping link: cable, optic or switch port
increase(node_network_carrier_changes_total[1h]) > 4</pre>`;

  INFRA.lessons.push({
    id: "k8s-on-bare-metal", track: "kubernetes", order: 61, icon: "🔩", level: 3, minutes: 15,
    title: T("Kubernetes on Bare Metal: Dead Nodes, Firmware and Everything the Cloud Did for You", "Kubernetes על bare metal: שרתים שמתים, firmware וכל מה שהענן עשה בשבילך"),
    tldr: T(
      "On your own servers nobody replaces a broken node, detaches its disk or gives you a load balancer. You need a VIP for the API, a way to announce Service IPs, storage that survives a dead machine, fencing through the BMC, and maintenance that moves rack by rack.",
      "על שרתים משלך אף אחד לא מחליף node שבור, לא מנתק ממנו את הדיסק ולא נותן לך load balancer. צריך VIP ל-API, דרך להכריז על כתובות של Services, אחסון ששורד מכונה מתה, fencing דרך ה-BMC ותחזוקה שמתקדמת ארון אחרי ארון."),
    analogy: T(
      "Cloud Kubernetes is a rented car: if it breaks, you get another one in minutes. Bare metal is your own truck fleet. It is cheaper per kilometre when the trucks drive all day, but you need spare trucks, a mechanic, a parts shelf and a service calendar before the first breakdown.",
      "Kubernetes בענן הוא רכב שכור: אם הוא מתקלקל, מקבלים אחר תוך דקות. Bare metal הוא צי משאיות משלך. הוא זול יותר לקילומטר כשהמשאיות נוסעות כל היום, אבל צריך משאיות רזרביות, מכונאי, מדף חלקים ויומן טיפולים עוד לפני התקלה הראשונה."),
    sections: [
      { h: T("The list of things you now own", "רשימת הדברים שעברו לאחריותך"), body: T(
        `<table><tr><th>The cloud gave you</th><th>On bare metal</th></tr>
<tr><td>Managed control plane</td><td>3 or 5 control plane nodes with etcd, plus a VIP (kube-vip, or HAProxy + keepalived)</td></tr>
<tr><td><code>type: LoadBalancer</code></td><td>MetalLB or Cilium, announcing IPs over ARP or BGP</td></tr>
<tr><td>Network disks</td><td>Rook-Ceph or an external array, or local NVMe with replication in the application</td></tr>
<tr><td>New node in 2 minutes</td><td>Spare servers that are already racked, installed and tested</td></tr>
<tr><td>Node auto-repair</td><td>Your alerting, your fencing, your RMA process</td></tr>
<tr><td>Zones</td><td>Racks: power feed and top-of-rack switch are your failure domains</td></tr></table>
<p>How a server gets its OS (PXE, BMC, burn-in) is in <code>datacenter-bare-metal</code>; building the cluster itself is in <code>k8s-cluster-lifecycle-kubeadm</code>. This lesson is about keeping it alive.</p>
<blockquote>💡 Real world: label every node with its rack as <code>topology.kubernetes.io/zone</code> on day one. Then the usual topology spread rules protect you from a dead switch with no extra work.</blockquote>`,
        `<table><tr><th>מה הענן נתן</th><th>מה עושים ב-bare metal</th></tr>
<tr><td>Control plane מנוהל</td><td>3 או 5 nodes של control plane עם etcd, ו-VIP (בעזרת kube-vip, או HAProxy ו-keepalived)</td></tr>
<tr><td><code>type: LoadBalancer</code></td><td>MetalLB או Cilium, שמכריזים על כתובות ב-ARP או ב-BGP</td></tr>
<tr><td>דיסקים ברשת</td><td>Rook-Ceph או מערך אחסון חיצוני, או NVMe מקומי עם replication ברמת האפליקציה</td></tr>
<tr><td>Node חדש תוך 2 דקות</td><td>שרתים רזרביים שכבר בארון, מותקנים ובדוקים</td></tr>
<tr><td>תיקון אוטומטי של nodes</td><td>ההתראות שלך, ה-fencing שלך ותהליך ה-RMA שלך</td></tr>
<tr><td>Zones</td><td>ארונות: הזנת החשמל ומתג ה-top-of-rack הם ה-failure domains שלך</td></tr></table>
<p>איך שרת מקבל מערכת הפעלה (PXE, BMC, burn-in) מוסבר ב-<code>datacenter-bare-metal</code>. בניית ה-cluster עצמו מוסברת ב-<code>k8s-cluster-lifecycle-kubeadm</code>. כאן מדברים על איך שומרים עליו בחיים.</p>
<blockquote>💡 מהשטח: סמן כל node בארון שלו עם <code>topology.kubernetes.io/zone</code> כבר ביום הראשון. ככה כללי ה-topology spread הרגילים מגנים עליך ממתג שמת, בלי עבודה נוספת.</blockquote>`) },
      { h: T("Control plane: quorum, VIP and a fast disk", "Control plane: quorum, VIP ודיסק מהיר"), body: T(
        `<ul><li><strong>Quorum:</strong> 3 etcd members survive the loss of 1, and 5 survive 2. Put them in different racks. Two members are worse than one: losing either stops writes.</li>
<li><strong>VIP:</strong> kubelets and users talk to one address. kube-vip runs as a static pod and moves the address to a healthy control plane node.</li>
<li><strong>Disk:</strong> etcd waits for the disk on every write. Aim for a p99 of <code>etcd_disk_wal_fsync_duration_seconds</code> under 10 ms. A shared or slow disk shows up as random leader elections.</li>
<li><strong>Backup:</strong> take etcd snapshots on a schedule and copy them off the cluster. There is no provider to call.</li></ul>
<blockquote>⚠️ Production tip: set the VIP or a DNS name as <code>--control-plane-endpoint</code> when you run <code>kubeadm init</code>. Adding it later means reissuing certificates and editing every kubeconfig.</blockquote>`,
        `<ul><li><strong>Quorum:</strong> עם 3 חברי etcd אפשר לאבד אחד, ועם 5 אפשר לאבד שניים. שים אותם בארונות שונים. שני חברים גרועים מאחד: אובדן של כל אחד מהם עוצר כתיבות.</li>
<li><strong>VIP:</strong> כל ה-kubelets והמשתמשים מדברים עם כתובת אחת. הכלי kube-vip רץ כ-static pod ומעביר את הכתובת ל-node תקין של ה-control plane.</li>
<li><strong>דיסק:</strong> בכל כתיבה etcd מחכה לדיסק. כוון ל-p99 של <code>etcd_disk_wal_fsync_duration_seconds</code> מתחת ל-10 ms. דיסק משותף או איטי נראה כמו בחירות leader אקראיות.</li>
<li><strong>גיבוי:</strong> צור snapshots של etcd לפי לוח זמנים והעתק אותם אל מחוץ ל-cluster. אין ספק להתקשר אליו.</li></ul>
<blockquote>⚠️ טיפ לפרודקשן: הגדר VIP או שם DNS בתור <code>--control-plane-endpoint</code> כבר בזמן <code>kubeadm init</code>. להוסיף אותו אחר כך אומר להנפיק תעודות מחדש ולערוך כל kubeconfig.</blockquote>`) },
      { h: T("A server dies at 03:00: what really happens", "שרת מת ב-03:00: מה באמת קורה"), body: T(
        `<p>In the cloud the instance disappears from the API and everything moves on. Here Kubernetes only knows that the node <strong>stopped answering</strong>. It may be dead, or only cut off from the network and still writing to its disk.</p>
<ol><li>After under a minute without heartbeats the node becomes <code>NotReady</code>.</li>
<li>Pods tolerate that for 300 seconds by default. Then they are marked for deletion, and Deployments start replacements.</li>
<li><strong>StatefulSet pods stay in <code>Terminating</code>.</strong> Kubernetes won't start a second <code>db-0</code> while the first may still be running, and a ReadWriteOnce volume stays attached to the old node.</li></ol>
<p>The missing step is <strong>fencing</strong>: make sure the node is really off, then say so.</p>${B_DEAD}
<blockquote>⚠️ Production tip: never add that taint to a node that may still be running. Two machines writing to the same volume is how data gets corrupted. Automate it in the safe order: power off through the BMC, verify, taint.</blockquote>`,
        `<p>בענן המכונה נעלמת מה-API והכול ממשיך הלאה. כאן Kubernetes יודע רק שה-node <strong>הפסיק לענות</strong>. אולי הוא מת, ואולי הוא רק מנותק מהרשת ועדיין כותב לדיסק.</p>
<ol><li>אחרי פחות מדקה בלי heartbeats ה-node עובר למצב <code>NotReady</code>.</li>
<li>כברירת מחדל Pod-ים סובלים את זה 300 שניות. אחר כך הם מסומנים למחיקה, ו-Deployments מרימים מחליפים.</li>
<li><strong>Pod-ים של StatefulSet נשארים ב-<code>Terminating</code>.</strong> לא יעלה <code>db-0</code> שני כל עוד הראשון אולי רץ, ו-volume מסוג ReadWriteOnce נשאר מחובר ל-node הישן.</li></ol>
<p>השלב שחסר הוא <strong>fencing</strong>: לוודא שה-node באמת כבוי, ורק אז להודיע על זה.</p>${B_DEAD}
<blockquote>⚠️ טיפ לפרודקשן: לעולם אל תוסיף את ה-taint הזה ל-node שאולי עדיין רץ. שתי מכונות שכותבות לאותו volume הן מתכון להשחתת נתונים. אם עושים אוטומציה, שומרים על הסדר הבטוח: כיבוי דרך ה-BMC, אימות, ואז taint.</blockquote>`) },
      { h: T("Nodes as objects, and firmware as a rollout", "Nodes כאובייקטים, ו-firmware כ-rollout"), body: T(
        `<p>Metal3 describes a physical server as a Kubernetes object. Its controller talks to the BMC, inspects the hardware and writes the OS image; Cluster API then joins it to the cluster.</p>${B_BMH}
<p>Firmware, kernel and OS updates all need a reboot, and a big server can take 5-15 minutes to come back. Treat it as a rolling deploy:</p>
<ol><li>Canary: one node of each hardware model, then wait a day.</li>
<li>Work inside one rack at a time, so you never touch two failure domains at once.</li>
<li>Per node: <code>cordon</code>, <code>drain</code> (PodDisruptionBudgets decide the pace), update, reboot, health check, <code>uncordon</code>.</li>
<li>Stop automatically when a node doesn't come back.</li></ol>
<p>Capacity rule: the cluster must hold its load with <strong>one rack down and one node in maintenance</strong>. With 6 equal racks that means planning for about 80% of the hardware, because replacement servers take weeks.</p>`,
        `<p>Metal3 מתאר שרת פיזי כאובייקט של Kubernetes. ה-controller שלו מדבר עם ה-BMC, בודק את החומרה וכותב את ה-image של מערכת ההפעלה. אחר כך Cluster API מצרף אותו ל-cluster.</p>${B_BMH}
<p>עדכוני firmware, kernel ומערכת הפעלה דורשים reboot, ושרת גדול יכול לחזור רק אחרי 5-15 דקות. תתייחס לזה כמו ל-rolling deploy:</p>
<ol><li>Canary: שרת אחד מכל דגם חומרה, ואז ממתינים יום.</li>
<li>עובדים בכל פעם בתוך ארון אחד, כדי לא לגעת בשני failure domains במקביל.</li>
<li>לכל node: <code>cordon</code>, <code>drain</code> (הקצב נקבע לפי ה-PodDisruptionBudgets), עדכון, reboot, בדיקת תקינות, <code>uncordon</code>.</li>
<li>עוצרים אוטומטית כש-node לא חוזר.</li></ol>
<p>כלל הקיבולת: ה-cluster חייב להחזיק את העומס כש<strong>ארון אחד למטה ו-node אחד בתחזוקה</strong>. עם 6 ארונות שווים זה אומר לתכנן על בערך 80% מהחומרה, כי שרת חלופי מגיע רק אחרי שבועות.</p>`) },
      { h: T("Watch the hardware, not only the pods", "לנטר את החומרה, לא רק את ה-Pod-ים"), body: T(
        `<p>Hardware usually warns you before it fails. Collect it next to your normal metrics: <code>node_exporter</code> for memory errors, RAID and links, <code>smartctl_exporter</code> for disk wear, <code>ipmi_exporter</code> for fans, power and temperature, and the DCGM exporter for GPUs.</p>${B_PROM}
<p>The thresholds are starting points; tune them to your own fleet. Send these alerts to a ticket queue rather than a pager. One failed disk or DIMM is planned work as long as the cluster has spare capacity.</p>
<blockquote>💡 Real world: "one node is slower than the others" is a classic. Check CPU frequency (thermal throttling, a dead fan), a link negotiated at 1G instead of 25G, and a BIOS power profile that differs from its neighbours.</blockquote>`,
        `<p>חומרה בדרך כלל מזהירה לפני שהיא נופלת. אסוף את הנתונים ליד המטריקות הרגילות: <code>node_exporter</code> לשגיאות זיכרון, RAID ולינקים, <code>smartctl_exporter</code> לבלאי של דיסקים, <code>ipmi_exporter</code> למאווררים, חשמל וטמפרטורה, ו-DCGM exporter ל-GPU.</p>${B_PROM}
<p>הספים הם נקודת התחלה, כוונן אותם לפי הצי שלך. שלח את ההתראות האלה לתור של tickets ולא ל-pager. דיסק או DIMM אחד שנפל הם עבודה מתוכננת, כל עוד יש ל-cluster קיבולת פנויה.</p>
<blockquote>💡 מהשטח: "node אחד איטי יותר מהאחרים" הוא מקרה קלאסי. בדוק את תדר ה-CPU (חנק תרמי, מאוורר מת), לינק שעלה על 1G במקום 25G, ופרופיל חשמל ב-BIOS ששונה מהשכנים.</blockquote>`) }
    ],
    diagram: "         VIP 10.0.0.10 (kube-vip)            Service IPs (MetalLB / Cilium, BGP)\n                 |                                      |\n   +-------------+-------------+                        |\n   v             v             v                        v\n[rack 1]      [rack 2]      [rack 3]      ToR switches, ECMP to nodes\n cp-1 etcd     cp-2 etcd     cp-3 etcd\n workers       workers       workers + spare\n   |             |             |\n   +---- management network: BMC of every server (power, console) ----+",
    handsOn: [
      { cmd: "kubectl get nodes -L topology.kubernetes.io/zone", what: T("Check that every node has its rack label", "בדיקה שלכל node יש label של הארון") },
      { cmd: "kubectl get pods -A -o wide | grep Terminating", what: T("Pods stuck on a dead node", "Pod-ים תקועים על node מת") },
      { cmd: "kubectl get volumeattachments", what: T("Which volume is still attached to which node", "איזה volume עדיין מחובר לאיזה node") },
      { cmd: "sudo ipmitool sel list | tail", what: T("The server's own hardware event log", "יומן אירועי החומרה של השרת עצמו") },
      { cmd: "sudo ethtool eth0 | grep -E 'Speed|Link detected'", what: T("Did the link come up at the right speed?", "האם הלינק עלה במהירות הנכונה?") }
    ],
    mnemonic: T("Off, verified, then taint. Fence first, move the volume second.", "כבוי, מאומת, ורק אז taint. קודם fencing, אחר כך מעבירים את ה-volume."),
    pitfalls: [
      T("Local volumes for a database with a single replica: when the node dies, the data is gone with it.", "Volumes מקומיים ל-database עם עותק אחד: כשה-node מת, הנתונים הולכים איתו."),
      T("BMCs reachable from the general network. They hold power and console access to every server; keep them on an isolated management network.", "BMC שנגיש מהרשת הכללית. הוא נותן שליטה על החשמל וה-console של כל שרת, ולכן שומרים אותו ברשת ניהול מבודדת."),
      T("Three control plane nodes in the same rack: quorum on paper, one power feed in practice.", "שלושה nodes של control plane באותו ארון: על הנייר יש quorum, בפועל יש הזנת חשמל אחת.")
    ],
    interview: [
      { q: T("A bare-metal node is NotReady and the database pod is stuck in Terminating. What do you do?", "Node ב-bare metal נמצא ב-NotReady וה-Pod של ה-database תקוע ב-Terminating. מה עושים?"),
        a: T("Don't force delete first. Check the node through the BMC, power it off and verify, then add the out-of-service taint so that Kubernetes deletes the pod and detaches the volume. The pod starts elsewhere if its storage is reachable from there; with a local volume you fail over to a replica instead.", "לא מתחילים ב-force delete. בודקים את ה-node דרך ה-BMC, מכבים ומאמתים, ואז מוסיפים את ה-taint של out-of-service כדי שה-Pod יימחק וה-volume ינותק. ה-Pod עולה במקום אחר אם האחסון נגיש משם. אם זה volume מקומי, עושים failover ל-replica.") },
      { q: T("How do you update firmware on 300 nodes without downtime?", "איך מעדכנים firmware ב-300 nodes בלי downtime?"),
        a: T("As a rollout: canary per hardware model, one rack at a time, cordon and drain with PodDisruptionBudgets, health check after the reboot, automatic stop on failure, and enough spare capacity to lose a rack during the work.", "כמו rollout: canary לכל דגם חומרה, ארון אחד בכל פעם, cordon ו-drain לפי PodDisruptionBudgets, בדיקת תקינות אחרי ה-reboot, עצירה אוטומטית בכישלון, ומספיק קיבולת פנויה כדי לאבד ארון תוך כדי העבודה.") }
    ],
    quiz: [
      { q: T("Why does a StatefulSet pod stay in Terminating when its node goes silent?", "למה Pod של StatefulSet נשאר ב-Terminating כשה-node שלו משתתק?"),
        options: O(["The scheduler has no free nodes", "לא נשארו nodes פנויים"], ["Its image can't be pulled again", "אי אפשר למשוך שוב את ה-image"], ["Kubernetes can't be sure that the old pod stopped", "אי אפשר להיות בטוח שה-Pod הישן נעצר"], ["StatefulSets never replace pods", "אף פעם לא מוחלפים Pod-ים ב-StatefulSet"]), answer: 2,
        explain: T("A silent node may still be running. Two copies with the same identity could corrupt data, so Kubernetes waits for confirmation.", "ייתכן ש-node שותק עדיין רץ. שני עותקים עם אותה זהות עלולים להשחית נתונים, ולכן מחכים לאישור.") },
      { q: T("What must be true before you add the out-of-service taint?", "מה חייב להתקיים לפני שמוסיפים את ה-taint של out-of-service?"),
        options: O(["The node is verified to be powered off", "אומת שה-node כבוי"], ["The node has been NotReady for a day", "ה-node כבר יום במצב NotReady"], ["All pods were force deleted", "כל ה-Pod-ים נמחקו בכוח"], ["A replacement server has arrived", "הגיע שרת חלופי"]), answer: 0,
        explain: T("The taint detaches volumes immediately. If the node is still writing, the data can be corrupted.", "ה-taint מנתק volumes מיד. אם ה-node עדיין כותב, הנתונים עלולים להיפגע.") },
      { q: T("etcd has random leader elections on otherwise idle servers. What do you check first?", "ב-etcd יש בחירות leader אקראיות על שרתים כמעט ריקים. מה בודקים קודם?"),
        options: O(["The number of Services", "את מספר ה-Services"], ["WAL fsync latency of the etcd disk", "את ה-latency של WAL fsync בדיסק של etcd"], ["The size of container images", "את הגודל של ה-images"], ["The HPA settings", "את הגדרות ה-HPA"]), answer: 1,
        explain: T("Every write waits for fsync. A slow or shared disk delays heartbeats and triggers elections. Network latency between members is the next suspect.", "כל כתיבה מחכה ל-fsync. דיסק איטי או משותף מעכב heartbeats וגורם לבחירות. החשוד הבא הוא ה-latency ברשת בין החברים.") }
    ],
    related: ["datacenter-bare-metal", "k8s-cluster-lifecycle-kubeadm", "virtualization-deep", "ha-vip-keepalived", "k8s-pdb"]
  });

  // ------------------------------------------------------------------ obs-datadog-day-to-day
  const D_Q = `<pre>avg : system.cpu.user {env:prod,service:checkout} by {host} .rollup(max, 60)
 |          |                    |                     |            |
space    metric name          filter (tags)        one line     time aggregation:
aggregation                                        per host     max of each 60 s</pre>`;
  const D_TF = `<pre>resource "datadog_monitor" "checkout_errors" {
  name  = "checkout: error rate above 5%"
  type  = "query alert"
  query = "sum(last_5m):sum:trace.http.request.errors{env:prod,service:checkout}.as_count() / sum:trace.http.request.hits{env:prod,service:checkout}.as_count() > 0.05"

  monitor_thresholds {
    critical          = 0.05
    critical_recovery = 0.03     # must drop below 3% before it closes: no flapping
    warning           = 0.02
  }
  evaluation_delay  = 60         # both parts of a ratio need complete data
  renotify_interval = 60         # minutes
  message = &lt;&lt;-EOT
    {{#is_alert}}Checkout errors are at {{value}}. Runbook: https://wiki.example.internal/checkout-errors{{/is_alert}}
    @pagerduty-checkout
  EOT
  tags = ["service:checkout", "team:payments", "managed-by:terraform"]
}</pre>`;
  const D_AD = `<pre>metadata:
  annotations:
    ad.datadoghq.com/api.checks: |        # "api" = the container name
      { "openmetrics": { "instances": [ {
          "openmetrics_endpoint": "http://%%host%%:9090/metrics",
          "namespace": "shop",
          "metrics": ["http_requests", "queue_depth"],
          "histogram_buckets_as_distributions": true
      } ] } }</pre>`;

  INFRA.lessons.push({
    id: "obs-datadog-day-to-day", track: "observability", order: 42, icon: "🐕", level: 2, minutes: 14,
    title: T("Datadog Day to Day, for People Who Know Prometheus", "Datadog ביום-יום, למי שמכיר Prometheus"),
    tldr: T(
      "Datadog has the same ideas as Prometheus with different defaults: tags are labels, you push instead of being scraped, every query aggregates over space and time whether you asked or not, and percentiles need distributions. Learn the query shape, the monitor settings that prevent noise, and three agent commands.",
      "ב-Datadog יש אותם רעיונות כמו ב-Prometheus עם ברירות מחדל אחרות: tags הם labels, דוחפים מטריקות במקום ש-scrape ימשוך אותן, כל שאילתה מבצעת אגרגציה במרחב ובזמן גם אם לא ביקשת, ואחוזונים דורשים distributions. למד את מבנה השאילתה, את הגדרות ה-monitor שמונעות רעש, ושלוש פקודות agent."),
    analogy: T(
      "It is like moving from a manual car to an automatic. You already know the roads and the rules. What bites you is what the car now does for you: it picks a gear (the rollup) without telling you, and sometimes it is not the gear you wanted.",
      "זה כמו לעבור מרכב ידני לאוטומטי. את הכבישים ואת החוקים אתה כבר מכיר. מה שמפתיע הוא מה שהרכב עושה עכשיו במקומך: הוא בוחר הילוך (ה-rollup) בלי להגיד לך, ולפעמים זה לא ההילוך שרצית."),
    sections: [
      { h: T("The anatomy of a query", "המבנה של שאילתה"), body: T(
        `${D_Q}
<p>Two aggregations always happen. <strong>Space:</strong> <code>avg</code>, <code>sum</code>, <code>max</code> or <code>min</code> across all series that match. <strong>Time:</strong> points are rolled up to fit the graph, and the default is the <strong>average</strong>.</p>
<p>That default hides spikes. A 1-minute jump to 100% CPU looks like a small bump on a one-week graph, since each point now covers a long interval. Add <code>.rollup(max, 300)</code> when you hunt for peaks.</p>
<blockquote>💡 Real world: "the graph changed when I zoomed out" is the rollup at work. The raw data did not change. Agree on explicit rollups for graphs people make decisions from.</blockquote>`,
        `${D_Q}
<p>תמיד קורות שתי אגרגציות. <strong>במרחב:</strong> <code>avg</code>, <code>sum</code>, <code>max</code> או <code>min</code> על כל ה-series שמתאימים. <strong>בזמן:</strong> הנקודות מתאחדות כדי להיכנס לגרף, וברירת המחדל היא <strong>ממוצע</strong>.</p>
<p>ברירת המחדל הזו מסתירה קפיצות. קפיצה של דקה ל-100% CPU נראית כמו גבשושית קטנה בגרף של שבוע, כי כל נקודה מכסה עכשיו פרק זמן ארוך. הוסף <code>.rollup(max, 300)</code> כשאתה מחפש שיאים.</p>
<blockquote>💡 מהשטח: "הגרף השתנה כשעשיתי zoom out" זה ה-rollup בפעולה. הנתונים הגולמיים לא השתנו. בגרפים שמקבלים לפיהם החלטות, קבע rollup מפורש.</blockquote>`) },
      { h: T("PromQL to Datadog: a phrase book", "מ-PromQL ל-Datadog: שיחון"), body: T(
        `<table><tr><th>You want</th><th>PromQL</th><th>Datadog</th></tr>
<tr><td>Requests per second</td><td><code>sum(rate(http_requests_total[5m]))</code></td><td><code>sum:http.requests{*}.as_rate()</code></td></tr>
<tr><td>Count in a window</td><td><code>increase(x_total[1h])</code></td><td><code>sum:x{*}.as_count()</code> with a 1 h rollup</td></tr>
<tr><td>Split by label</td><td><code>sum by (route) (...)</code></td><td><code>sum:...{*} by {route}</code></td></tr>
<tr><td>p99 latency</td><td><code>histogram_quantile(0.99, ...)</code></td><td><code>p99:http.latency{*}</code> on a distribution</td></tr>
<tr><td>Compare with last week</td><td><code>x offset 1w</code></td><td><code>week_before(x)</code></td></tr>
<tr><td>Top 10</td><td><code>topk(10, x)</code></td><td><code>top(x, 10, 'mean', 'desc')</code></td></tr></table>
<p>The deepest difference is <strong>who does the counting</strong>. A Prometheus counter only grows, and you call <code>rate()</code>. A DogStatsD counter is sent as the change in each flush interval, so there is no counter reset to worry about, but a lost packet is a lost count. Use the Unix socket instead of UDP where you can.</p>`,
        `<table><tr><th>מה רוצים</th><th>PromQL</th><th>Datadog</th></tr>
<tr><td>בקשות לשנייה</td><td><code>sum(rate(http_requests_total[5m]))</code></td><td><code>sum:http.requests{*}.as_rate()</code></td></tr>
<tr><td>ספירה בחלון זמן</td><td><code>increase(x_total[1h])</code></td><td><code>sum:x{*}.as_count()</code> עם rollup של שעה</td></tr>
<tr><td>פיצול לפי label</td><td><code>sum by (route) (...)</code></td><td><code>sum:...{*} by {route}</code></td></tr>
<tr><td>אחוזון 99 של latency</td><td><code>histogram_quantile(0.99, ...)</code></td><td><code>p99:http.latency{*}</code> על distribution</td></tr>
<tr><td>השוואה לשבוע שעבר</td><td><code>x offset 1w</code></td><td><code>week_before(x)</code></td></tr>
<tr><td>עשרת הגבוהים</td><td><code>topk(10, x)</code></td><td><code>top(x, 10, 'mean', 'desc')</code></td></tr></table>
<p>ההבדל העמוק הוא <strong>מי סופר</strong>. ב-Prometheus ה-counter רק גדל, ואתה קורא ל-<code>rate()</code>. ב-DogStatsD נשלח השינוי בכל flush interval, ולכן אין counter reset לדאוג לו, אבל packet שאבד הוא ספירה שאבדה. איפה שאפשר, השתמש ב-Unix socket במקום UDP.</p>`) },
      { h: T("Percentiles: histogram is not distribution", "אחוזונים: histogram הוא לא distribution"), body: T(
        `<table><tr><th></th><th>HISTOGRAM</th><th>DISTRIBUTION</th></tr>
<tr><td>Aggregated</td><td>In each agent, per host</td><td>On the server, over all hosts</td></tr>
<tr><td>What you store</td><td><code>avg</code>, <code>count</code>, <code>median</code>, <code>95percentile</code>, <code>max</code> per host</td><td>A sketch (DDSketch) that merges correctly</td></tr>
<tr><td>Fleet-wide p99</td><td>Impossible: an average of p95 values is not a p95</td><td>Correct, after you enable percentiles for the metric</td></tr></table>
<p>Example: 9 pods answer in 50 ms and one in 2 s. The average of the ten p95 values is about 245 ms, a latency that no user saw. The distribution shows two real groups.</p>
<p>Cost: both types create <strong>5 custom metrics per tag combination</strong> by default, and enabling percentiles on a distribution adds more. Choose the queryable tags on purpose, and never tag with a user ID or a request ID.</p>`,
        `<table><tr><th></th><th>HISTOGRAM</th><th>DISTRIBUTION</th></tr>
<tr><td>איפה מחשבים</td><td>בכל agent, לכל host בנפרד</td><td>בשרת, על כל ה-hosts יחד</td></tr>
<tr><td>מה נשמר</td><td><code>avg</code>, <code>count</code>, <code>median</code>, <code>95percentile</code>, <code>max</code> לכל host</td><td>Sketch (מסוג DDSketch) שאפשר לאחד נכון</td></tr>
<tr><td>אחוזון 99 של כל הצי</td><td>אי אפשר: ממוצע של ערכי p95 הוא לא p95</td><td>נכון, אחרי שמפעילים percentiles למטריקה</td></tr></table>
<p>דוגמה: תשעה Pod-ים עונים תוך 50 ms ואחד תוך 2 שניות. הממוצע של עשרת ערכי ה-p95 הוא בערך 245 ms, זמן שאף משתמש לא חווה. ב-distribution רואים שתי קבוצות אמיתיות.</p>
<p>עלות: כברירת מחדל שני הסוגים יוצרים <strong>5 custom metrics לכל צירוף tags</strong>, והפעלת percentiles על distribution מוסיפה עוד. בחר בכוונה לפי אילו tags אפשר לתשאל, ואף פעם אל תשים tag של מזהה משתמש או מזהה בקשה.</p>`) },
      { h: T("Monitors that don't cry wolf", "Monitors שלא צועקים זאב"), body: T(
        `${D_TF}
<p>Four settings remove most noise:</p>
<ul><li><strong>Recovery threshold:</strong> closes only when things are clearly better.</li>
<li><strong>Evaluation delay:</strong> 60 seconds for ratios. Metrics pulled from a cloud provider arrive late; Datadog recommends 15 minutes for them.</li>
<li><strong>New group delay:</strong> a pod that was just created doesn't alert while it warms up (60 seconds by default).</li>
<li><strong>No data:</strong> decide explicitly. For a heartbeat, missing data is the alert. For an error counter, missing data usually means zero errors.</li></ul>
<blockquote>⚠️ Production tip: keep monitors in Terraform and give each one a team tag and a runbook link. Test the routing with a low threshold in staging; a typo in an <code>@handle</code> fails silently.</blockquote>`,
        `${D_TF}
<p>ארבע הגדרות מורידות את רוב הרעש:</p>
<ul><li><strong>Recovery threshold:</strong> ההתראה נסגרת רק כשהמצב השתפר בבירור.</li>
<li><strong>Evaluation delay:</strong> 60 שניות ליחס בין שתי מטריקות. מטריקות שנמשכות מספק ענן מגיעות באיחור, ובשבילן ההמלצה של Datadog היא 15 דקות.</li>
<li><strong>New group delay:</strong> Pod שרק נוצר לא מקפיץ התראה בזמן שהוא מתחמם (60 שניות כברירת מחדל).</li>
<li><strong>No data:</strong> תחליט במפורש. ב-heartbeat, היעדר נתונים הוא עצמו ההתראה. במונה שגיאות, היעדר נתונים בדרך כלל אומר אפס שגיאות.</li></ul>
<blockquote>⚠️ טיפ לפרודקשן: שמור monitors ב-Terraform, ותן לכל אחד tag של צוות וקישור ל-runbook. בדוק את הניתוב עם סף נמוך ב-staging, כי טעות כתיב ב-<code>@handle</code> נכשלת בשקט.</blockquote>`) },
      { h: T("Reuse your /metrics, and debug the agent", "לאסוף מטריקות Prometheus קיימות, ולדבג את ה-agent"), body: T(
        `<p>You don't have to rewrite instrumentation. The agent can scrape a Prometheus endpoint, driven by a pod annotation:</p>${D_AD}
<p>List the metrics you need. Everything scraped this way is billed as custom metrics, and one check stops at <strong>2,000</strong> metrics by default, so a wildcard can cost money and still drop data.</p>
<p>When a metric is missing, walk the path from the pod outwards:</p>
<ol><li>Does the app expose it? <code>curl</code> the endpoint from inside the cluster.</li>
<li>Did the agent <strong>on that node</strong> find the check? <code>agent configcheck</code></li>
<li>Does the check run without errors? <code>agent status</code></li>
<li>Is it in Datadog under another name? Search by the namespace prefix; counters get a <code>.count</code> suffix.</li></ol>
<blockquote>💡 Real world: during an incident, start at the service page and go latency graph, slow trace, logs of that trace, then host. It only works when <code>env</code>, <code>service</code> and <code>version</code> are the same on all three signals.</blockquote>`,
        `<p>לא חייבים לכתוב instrumentation מחדש. ה-agent יודע לעשות scrape ל-endpoint של Prometheus לפי annotation על ה-Pod:</p>${D_AD}
<p>רשום רק את המטריקות שצריך. כל מה שנאסף בדרך הזו מחויב כ-custom metrics, ו-check אחד נעצר כברירת מחדל ב-<strong>2,000</strong> מטריקות. לכן wildcard גם יכול לעלות כסף וגם לאבד נתונים.</p>
<p>כשמטריקה חסרה, עוברים על המסלול מה-Pod החוצה:</p>
<ol><li>האם האפליקציה חושפת אותה? הרץ <code>curl</code> ל-endpoint מתוך ה-cluster.</li>
<li>האם ה-agent <strong>שעל אותו node</strong> מצא את ה-check? מריצים <code>agent configcheck</code>.</li>
<li>האם ה-check רץ בלי שגיאות? מריצים <code>agent status</code>.</li>
<li>האם היא הגיעה בשם אחר? חפש לפי הקידומת של ה-namespace. מונים מקבלים סיומת <code>.count</code>.</li></ol>
<blockquote>💡 מהשטח: בזמן תקלה מתחילים מדף השירות, וממשיכים מגרף ה-latency ל-trace איטי, משם ללוגים של אותו trace, ואז ל-host. זה עובד רק כש-<code>env</code>, <code>service</code> ו-<code>version</code> זהים בשלושת הסיגנלים.</blockquote>`) }
    ],
    handsOn: [
      { cmd: "kubectl get pods -n datadog -o wide", what: T("Find the agent on the node of your pod", "מציאת ה-agent שעל ה-node של ה-Pod שלך") },
      { cmd: "kubectl exec -n datadog AGENT_POD -c agent -- agent status", what: T("Checks, errors, dropped data, forwarder state", "מצב ה-checks, שגיאות, נתונים שנזרקו ומצב ה-forwarder") },
      { cmd: "kubectl exec -n datadog AGENT_POD -c agent -- agent configcheck", what: T("Which checks autodiscovery found", "אילו checks נמצאו ב-autodiscovery") },
      { cmd: "echo -n 'shop.test:1|c|#env:dev' | nc -u -w1 127.0.0.1 8125", what: T("Send one counter by hand to a local agent", "שליחת counter אחד ביד ל-agent מקומי") }
    ],
    mnemonic: T("Space, name, filter, by, time: read every Datadog query in that order.", "מרחב, שם, סינון, פיצול, זמן: ככה קוראים כל שאילתה ב-Datadog."),
    pitfalls: [
      T("Averaging p95 values from a HISTOGRAM and calling the result the service p95.", "לעשות ממוצע לערכי p95 של HISTOGRAM ולקרוא לתוצאה ה-p95 של השירות."),
      T("Trusting a wide time range for peaks: the default rollup is an average.", "לסמוך על טווח זמן רחב כשמחפשים שיאים: ברירת המחדל של ה-rollup היא ממוצע."),
      T("Scraping <code>.*</code> from every exporter: it creates thousands of custom metrics nobody looks at.", "לעשות scrape ל-<code>.*</code> מכל exporter: נוצרות אלפי custom metrics שאף אחד לא מסתכל עליהן.")
    ],
    interview: [
      { q: T("You know Prometheus. What would surprise you in Datadog?", "אתה מכיר Prometheus. מה יפתיע אותך ב-Datadog?"),
        a: T("Implicit time aggregation with an average by default, counters sent as deltas, percentiles that need distributions, and cost that follows tag cardinality. The concepts of labels, golden signals and symptom-based alerts carry over unchanged.", "אגרגציה סמויה בזמן שברירת המחדל שלה היא ממוצע, counters שנשלחים כשינוי, אחוזונים שדורשים distributions, ועלות שהולכת לפי ה-cardinality של ה-tags. הרעיונות של labels, golden signals והתראות לפי סימפטומים נשארים אותו דבר.") },
      { q: T("A monitor flaps every few minutes. How do you fix it?", "Monitor קופץ ונסגר כל כמה דקות. איך מתקנים?"),
        a: T("First check whether it measures a user symptom at all. Then add a recovery threshold, use a longer window, set an evaluation delay for late data, and check that groups with few requests don't turn one error into 50%.", "קודם בודקים אם הוא בכלל מודד סימפטום של משתמש. אחר כך מוסיפים recovery threshold, מאריכים את החלון, קובעים evaluation delay לנתונים שמאחרים, ומוודאים שבקבוצות עם מעט בקשות שגיאה אחת לא הופכת ל-50%.") }
    ],
    quiz: [
      { q: T("You need a correct p99 for a service that runs in many pods. Which metric type do you send?", "אתה צריך p99 נכון לשירות שרץ בהרבה Pod-ים. איזה סוג מטריקה שולחים?"),
        options: O("GAUGE", "HISTOGRAM", "DISTRIBUTION", "COUNT"), answer: 2,
        explain: T("Distributions are aggregated on the server over all hosts. A HISTOGRAM is computed per agent and its percentiles can't be merged.", "Distribution מחושב בשרת על כל ה-hosts. HISTOGRAM מחושב בכל agent, ואי אפשר לאחד את האחוזונים שלו.") },
      { q: T("A CPU spike seen on the 1-hour graph is gone on the 1-month graph. Why?", "קפיצת CPU שרואים בגרף של שעה נעלמת בגרף של חודש. למה?"),
        options: O(["The default rollup averages each long interval", "ה-rollup שבברירת המחדל עושה ממוצע לכל פרק זמן ארוך"], ["Datadog deletes spikes after a day", "קפיצות נמחקות אחרי יום"], ["The tag filter changed", "הסינון לפי tags השתנה"], ["The agent was restarted", "ה-agent עבר restart"]), answer: 0,
        explain: T("Use .rollup(max, N) to keep peaks visible.", "השתמש ב-.rollup(max, N) כדי שהשיאים יישארו גלויים.") },
      { q: T("An OpenMetrics check with a wildcard shows only some of the metrics. What is a likely reason?", "Check של OpenMetrics עם wildcard מציג רק חלק מהמטריקות. מה סיבה סבירה?"),
        options: O(["Prometheus format is not supported", "אין תמיכה בפורמט של Prometheus"], ["Metrics need a separate API key each", "כל מטריקה צריכה API key משלה"], ["Only gauges can be scraped", "אפשר לאסוף רק gauges"], ["The check reached its default limit of 2,000 metrics", "ה-check הגיע לגבול ברירת המחדל של 2,000 מטריקות"]), answer: 3,
        explain: T("Raise max_returned_metrics only if you must. Listing the metrics you need is cheaper.", "הגדל את max_returned_metrics רק אם חייבים. זול יותר לרשום במפורש את המטריקות שצריך.") }
    ],
    related: ["obs-datadog-victoriametrics", "obs-prometheus-deep", "obs-alerting", "obs-golden-signals", "obs-telemetry-paths"]
  });

  // ------------------------------------------------------------------ devtools-for-developers
  const V_CLI = `<pre>$ shipit deploy --env staging --dry-run
Would deploy shop-api 4f2c1a9 to staging (now: 88b0d3e)      # stderr: for people

$ shipit deploy --env staging --json | jq -r .url             # stdout: for programs
https://shop-api.staging.example.internal

$ shipit deploy --env prod
error: shop-api 4f2c1a9 has no passing build
  why:  prod only accepts commits that passed CI
  fix:  shipit builds watch 4f2c1a9
  help: #dev-tools, include trace id 7c1e
$ echo $?
3</pre>`;
  const V_DEV = `<pre>// .devcontainer/devcontainer.json
{
  "image": "registry.example.internal/dev/python:3.13-v12",
  "features": { "ghcr.io/devcontainers/features/docker-in-docker:2": {} },
  "postCreateCommand": "make setup",
  "forwardPorts": [8080]
}</pre>`;

  INFRA.lessons.push({
    id: "devtools-for-developers", track: "staff", order: 62, icon: "🧰", level: 3, minutes: 14,
    title: T("Building Tools for Other Developers: CLIs, the Inner Loop and AI Assistants", "לבנות כלים למפתחים אחרים: CLIs, ה-inner loop ועוזרי AI"),
    tldr: T(
      "An internal tool is a product whose users sit next to you and can't easily leave. Pick the problem by measured waiting time, treat output and exit codes as an API, make updates automatic and breaking changes rare, and measure time saved instead of installs.",
      "כלי פנימי הוא מוצר שהמשתמשים שלו יושבים לידך ולא יכולים לעזוב בקלות. בחר את הבעיה לפי זמן המתנה שמדדת, התייחס לפלט ול-exit codes כמו ל-API, דאג לעדכונים אוטומטיים ולמעט שינויים שוברים, ומדוד זמן שנחסך ולא התקנות."),
    analogy: T(
      "You are the person who sharpens the knives in a big kitchen. Nobody orders a sharp knife from the menu, but every dish comes out faster. Change all the handles overnight without telling anyone, and the whole kitchen cuts its fingers in the morning.",
      "אתה מי שמשחיז את הסכינים במטבח גדול. אף אחד לא מזמין סכין חדה מהתפריט, אבל כל מנה יוצאת מהר יותר. אם תחליף בלילה את כל הידיות בלי להגיד לאף אחד, בבוקר כל המטבח ייחתך באצבעות."),
    sections: [
      { h: T("Find the wait before you write code", "מצא את ההמתנה לפני שאתה כותב קוד"), body: T(
        `<p>Developers will ask for features. Look for <strong>waiting and repeating</strong> instead. Sit with three people for an hour each, then check against data: CI timings, support channel questions, ticket types.</p>
<table><tr><th>Friction</th><th>Math (100 developers)</th><th>Per month</th></tr>
<tr><td>CI takes 25 min, could be 10</td><td>4 runs a day, about a third of the wait is really lost: 100 × 4 × 5 min × 21 days</td><td><strong>700 hours</strong></td></tr>
<tr><td>New laptop takes 2 days to set up</td><td>3 new people × 16 hours</td><td>48 hours</td></tr>
<tr><td>Staging config done by hand</td><td>40 times × 30 min</td><td>20 hours</td></tr></table>
<p>The new CLI idea that everyone likes may be the 20-hour row. Write the estimate down before you start; it is also how you show later that it worked.</p>
<blockquote>💡 Real world: check what you can buy, configure or delete first. Removing a mandatory step beats automating it.</blockquote>`,
        `<p>מפתחים יבקשו ממך features. חפש במקום זה <strong>המתנה וחזרות</strong>. שב שעה עם כל אחד משלושה אנשים, ואז השווה לנתונים: זמני CI, שאלות בערוץ התמיכה, סוגי tickets.</p>
<table><tr><th>חיכוך</th><th>החישוב (100 מפתחים)</th><th>לחודש</th></tr>
<tr><td>CI לוקח 25 דקות, ואפשר 10</td><td>4 ריצות ביום, ובערך שליש מההמתנה באמת הולך לאיבוד: 100 × 4 × 5 דקות × 21 ימים</td><td><strong>700 שעות</strong></td></tr>
<tr><td>הקמת לפטופ חדש לוקחת יומיים</td><td>3 עובדים חדשים × 16 שעות</td><td>48 שעות</td></tr>
<tr><td>הגדרת staging ביד</td><td>40 פעמים × 30 דקות</td><td>20 שעות</td></tr></table>
<p>ייתכן שהרעיון ל-CLI חדש שכולם אוהבים הוא דווקא השורה של 20 השעות. כתוב את ההערכה לפני שאתה מתחיל. ככה גם תוכל להראות אחר כך שזה עבד.</p>
<blockquote>💡 מהשטח: קודם בדוק מה אפשר לקנות, להגדיר או למחוק. להוריד שלב חובה עדיף על לעשות לו אוטומציה.</blockquote>`) },
      { h: T("A CLI is an API with two kinds of users", "CLI הוא API עם שני סוגי משתמשים"), body: T(
        `<p>People read your output, and scripts parse it. Serve both on purpose:</p>${V_CLI}
<ul><li><strong>Result to stdout, messages to stderr.</strong> Offer <code>--json</code> and keep its fields stable.</li>
<li><strong>Exit codes mean something:</strong> 0 success, and different numbers for "you made a mistake" and "our system is down", so CI knows whether a retry helps.</li>
<li><strong>Errors say what, why and how to fix.</strong> This is the cheapest support reduction there is.</li>
<li><strong>Never prompt when there is no terminal.</strong> A hidden "are you sure?" hangs a CI job until it times out. Accept <code>--yes</code>.</li>
<li><strong><code>--dry-run</code></strong> for everything that changes something, and safe to run twice.</li></ul>`,
        `<p>אנשים קוראים את הפלט שלך, וסקריפטים מפענחים אותו. תן מענה מכוון לשניהם:</p>${V_CLI}
<ul><li><strong>התוצאה ל-stdout, הודעות ל-stderr.</strong> הוסף <code>--json</code> ושמור על שדות יציבים.</li>
<li><strong>ל-exit codes יש משמעות:</strong> 0 להצלחה, ומספרים שונים ל"טעות שלך" ול"המערכת שלנו למטה", כדי שב-CI ידעו אם ניסיון חוזר יעזור.</li>
<li><strong>שגיאה אומרת מה קרה, למה ואיך מתקנים.</strong> זו הדרך הזולה ביותר להוריד פניות תמיכה.</li>
<li><strong>אף פעם אל תשאל שאלה כשאין terminal.</strong> שאלת "אתה בטוח?" נסתרת תוקעת job ב-CI עד ה-timeout. קבל <code>--yes</code>.</li>
<li><strong><code>--dry-run</code></strong> לכל פעולה שמשנה משהו, ואפשר להריץ אותה פעמיים בבטחה.</li></ul>`) },
      { h: T("Shipping: updates, compatibility, telemetry", "הפצה: עדכונים, תאימות ו-telemetry"), body: T(
        `<p>The hard part starts after version 1, when 300 laptops run 14 different versions.</p>
<ul><li><strong>Install in one command.</strong> A single Go or Rust binary, or <code>uv tool install</code> for Python. Don't depend on the system Python.</li>
<li><strong>Update without asking people to care.</strong> Use the company package manager or a self-update, with a small beta group first. CI pins an exact version.</li>
<li><strong>The server rejects clients that are too old</strong> with a clear message and the upgrade command. Otherwise you support every version forever.</li>
<li><strong>Breaking changes are a migration.</strong> Warn on stderr for a few weeks, look at telemetry to see who still uses the old flag, open PRs for them, then remove it.</li>
<li><strong>Telemetry:</strong> command, version, duration, exit code, CI or laptop. Don't record arguments, paths or code. Tell people what you collect, send it in the background, and never let it slow the command or fail it.</li></ul>
<blockquote>⚠️ Production tip: add a <code>doctor</code> command that checks login, VPN, versions and disk space and prints a fix for each problem. Ask for its output in every support request.</blockquote>`,
        `<p>החלק הקשה מתחיל אחרי גרסה 1, כשעל 300 לפטופים רצות 14 גרסאות שונות.</p>
<ul><li><strong>התקנה בפקודה אחת.</strong> Binary יחיד ב-Go או Rust, או <code>uv tool install</code> ל-Python. אל תסתמך על ה-Python של המערכת.</li>
<li><strong>עדכון שלא דורש מאנשים לזכור.</strong> דרך מנהל החבילות של החברה או self-update, וקודם לקבוצת beta קטנה. ב-CI נועלים גרסה מדויקת.</li>
<li><strong>השרת דוחה clients ישנים מדי</strong> עם הודעה ברורה ופקודת השדרוג. אחרת תתמוך בכל גרסה לנצח.</li>
<li><strong>שינוי שובר הוא migration.</strong> הצג אזהרה ב-stderr במשך כמה שבועות, בדוק ב-telemetry מי עוד משתמש ב-flag הישן, פתח בשבילם PRs, ורק אז מחק.</li>
<li><strong>Telemetry:</strong> פקודה, גרסה, משך, exit code, והאם זה CI או לפטופ. אל תשמור ארגומנטים, נתיבים או קוד. ספר לאנשים מה אתה אוסף, שלח ברקע, ואף פעם אל תיתן לזה להאט את הפקודה או להכשיל אותה.</li></ul>
<blockquote>⚠️ טיפ לפרודקשן: הוסף פקודת <code>doctor</code> שבודקת login, VPN, גרסאות ומקום בדיסק, ומדפיסה תיקון לכל בעיה. בקש את הפלט שלה בכל פנייה לתמיכה.</blockquote>`) },
      { h: T("The inner loop: edit, build, test, repeat", "ה-inner loop: לערוך, לבנות, לבדוק, וחוזר חלילה"), body: T(
        `<p>CI is the outer loop and runs a few times a day. The inner loop runs a hundred times. People stay focused when feedback takes a few seconds, and open another tab when it takes a minute.</p>
<table><tr><th>Check</th><th>Where</th><th>Budget</th></tr>
<tr><td>Format, lint on changed files</td><td>Editor and pre-commit hook</td><td>Under 2 s</td></tr>
<tr><td>Unit tests of what changed</td><td>Laptop, watch mode</td><td>Under 10 s</td></tr>
<tr><td>Full tests, security scan</td><td>CI on the PR</td><td>Under 10 min</td></tr></table>
<p>A dev container gives everyone the same toolchain, and the same image can run in CI, which ends most "works on my machine" threads:</p>${V_DEV}
<p>Hooks are for speed, not for enforcement: anyone can skip them with <code>--no-verify</code>. Whatever must hold also runs in CI.</p>`,
        `<p>CI הוא ה-outer loop ורץ כמה פעמים ביום. ה-inner loop רץ מאה פעמים. כשהמשוב מגיע תוך כמה שניות אנשים נשארים מרוכזים, וכשהוא לוקח דקה הם פותחים עוד tab.</p>
<table><tr><th>בדיקה</th><th>איפה</th><th>תקציב זמן</th></tr>
<tr><td>Format ו-lint על קבצים שהשתנו</td><td>ב-editor וב-pre-commit hook</td><td>פחות מ-2 שניות</td></tr>
<tr><td>Unit tests למה שהשתנה</td><td>על הלפטופ, ב-watch mode</td><td>פחות מ-10 שניות</td></tr>
<tr><td>כל הבדיקות וסריקת אבטחה</td><td>ב-CI על ה-PR</td><td>פחות מ-10 דקות</td></tr></table>
<p>Dev container נותן לכולם אותם כלים, ואפשר להריץ את אותו image גם ב-CI. זה סוגר את רוב הדיונים של "אצלי זה עובד":</p>${V_DEV}
<p>Hooks נועדו למהירות ולא לאכיפה: כל אחד יכול לדלג עליהם עם <code>--no-verify</code>. מה שחייב להתקיים רץ גם ב-CI.</p>`) },
      { h: T("AI coding tools are developer tools too", "גם כלי AI לכתיבת קוד הם כלי פיתוח"), body: T(
        `<p>Buying licences is the easy part. Assistants work well where the repo is easy for a <strong>new hire</strong>: one command to build, one to test, written conventions.</p>
<ul><li><strong>Context:</strong> a short instructions file in the repo (such as <code>AGENTS.md</code> or <code>CLAUDE.md</code>) with the build and test commands and the rules people get wrong. Review it like code.</li>
<li><strong>Tools:</strong> your CLI with <code>--json</code>, <code>--dry-run</code> and clear errors is already usable by an agent. Add an MCP server when the agent needs data that has no good CLI.</li>
<li><strong>Guardrails:</strong> least-privilege credentials, a sandbox, and hooks that block dangerous commands. The same CI and human review apply, whoever typed the code.</li>
<li><strong>Measure outcomes:</strong> PR cycle time, change failure rate, rework and a short survey. "Percent of lines written by AI" says nothing about value.</li></ul>
<blockquote>💡 Real world: agents produce more PRs, so the bottleneck moves to review and CI. Plan runner capacity and smaller PRs before the rollout, not after.</blockquote>`,
        `<p>לקנות רישיונות זה החלק הקל. עוזרי קוד עובדים טוב ב-repo שקל גם ל<strong>עובד חדש</strong>: פקודה אחת ל-build, אחת לבדיקות, ומוסכמות כתובות.</p>
<ul><li><strong>הקשר:</strong> קובץ הוראות קצר ב-repo (כמו <code>AGENTS.md</code> או <code>CLAUDE.md</code>) עם פקודות ה-build והבדיקות והכללים שאנשים טועים בהם. עשה לו review כמו לקוד.</li>
<li><strong>כלים:</strong> CLI עם <code>--json</code>, <code>--dry-run</code> ושגיאות ברורות כבר מתאים ל-agent. הוסף MCP server כשה-agent צריך נתונים שאין להם CLI טוב.</li>
<li><strong>גדרות בטיחות:</strong> הרשאות מינימליות, sandbox, ו-hooks שחוסמים פקודות מסוכנות. אותו CI ואותו review אנושי חלים על כל קוד, לא משנה מי הקליד אותו.</li>
<li><strong>מדוד תוצאות:</strong> זמן מחזור של PR, change failure rate, עבודה חוזרת וסקר קצר. "אחוז השורות שנכתבו ב-AI" לא אומר כלום על ערך.</li></ul>
<blockquote>💡 מהשטח: עם agents נוצרים יותר PRs, וצוואר הבקבוק עובר ל-review ול-CI. תכנן קיבולת runners ו-PRs קטנים יותר לפני ההשקה, לא אחריה.</blockquote>`) }
    ],
    handsOn: [
      { cmd: "gh run list --limit 50 --json name,conclusion,createdAt,updatedAt", what: T("Raw data for how long CI really takes", "נתונים גולמיים על משך ה-CI האמיתי") },
      { cmd: "gh pr list --json number,title --jq '.[].title' | cat", what: T("See how a good CLI behaves in a pipe: no colours, no pager", "איך CLI טוב מתנהג ב-pipe: בלי צבעים ובלי pager") },
      { cmd: "false; echo $?", what: T("Exit codes: 0 is success, anything else is a failure", "קודי יציאה: 0 הוא הצלחה, וכל השאר כישלון") },
      { cmd: "uv tool install ruff && ruff --version", what: T("Install a Python CLI in its own isolated environment", "התקנת CLI ב-Python בסביבה מבודדת משלו") }
    ],
    mnemonic: T("Measure the wait, keep the contract, ship the update, prove the saving.", "מדוד את ההמתנה, שמור על החוזה, הפץ את העדכון, הוכח את החיסכון."),
    pitfalls: [
      T("Counting installs as success. A mandatory tool has 100% adoption and may still waste time.", "לספור התקנות כהצלחה. לכלי חובה יש 100% אימוץ, והוא עדיין יכול לבזבז זמן."),
      T("Changing human-readable output that scripts parse, because no <code>--json</code> was offered.", "לשנות פלט לבני אדם שסקריפטים מפענחים, כי לא הצעת <code>--json</code>."),
      T("A tool with one maintainer and no owner team. It becomes critical first and orphaned second.", "כלי עם מתחזק אחד ובלי צוות אחראי. קודם הוא נהיה קריטי, ואחר כך הוא נשאר יתום.")
    ],
    interview: [
      { q: T("Tell me about a tool you built for other developers. How do you know it worked?", "ספר על כלי שבנית למפתחים אחרים. איך אתה יודע שהוא הצליח?"),
        a: T("Structure: the friction and its measured cost, the smallest version you shipped, who tried it first, what telemetry and interviews changed, and the number before and after. Add one thing you removed or got wrong.", "מבנה התשובה: החיכוך והעלות שמדדת, הגרסה הקטנה ביותר ששחררת, מי ניסה אותה ראשון, מה השתנה בעקבות telemetry וראיונות, והמספר לפני ואחרי. הוסף דבר אחד שהסרת או טעית בו.") },
      { q: T("You must remove a flag that 50 teams use. How?", "צריך להסיר flag ש-50 צוותים משתמשים בו. איך?"),
        a: T("Ship the replacement first and support both. Warn with the exact new command, find callers through telemetry and code search, send automated PRs, announce a date, fail in CI only near the end, and remove the flag in a major version.", "קודם משחררים את התחליף ותומכים בשניהם. מציגים אזהרה עם הפקודה החדשה המדויקת, מאתרים שימושים ב-telemetry ובחיפוש קוד, שולחים PRs אוטומטיים, מכריזים על תאריך, מכשילים ב-CI רק לקראת הסוף, ומסירים בגרסת major.") }
    ],
    quiz: [
      { q: T("A deploy CLI hangs forever in CI but works on laptops. What is the most likely cause?", "CLI של deploy נתקע לנצח ב-CI אבל עובד על לפטופים. מה הסיבה הסבירה ביותר?"),
        options: O(["CI machines are slower", "מכונות ה-CI איטיות יותר"], ["It waits for a confirmation nobody can type", "הוא מחכה לאישור שאף אחד לא יכול להקליד"], ["JSON output is too long", "פלט ה-JSON ארוך מדי"], ["The exit code is 0", "ה-exit code הוא 0"]), answer: 1,
        explain: T("Detect that there is no terminal and fail with a hint to pass --yes.", "זהה שאין terminal, והיכשל עם רמז להעביר --yes.") },
      { q: T("Where should a rule that must never be broken be enforced?", "איפה אוכפים כלל שאסור להפר?"),
        options: O(["In a pre-commit hook", "ב-pre-commit hook"], ["In the onboarding document", "במסמך הקליטה"], ["In the editor settings", "בהגדרות ה-editor"], ["In a required CI check", "ב-check חובה ב-CI"]), answer: 3,
        explain: T("Hooks can be skipped with --no-verify. They give fast feedback, and CI gives the guarantee.", "אפשר לדלג על hooks עם --no-verify. הם נותנים משוב מהיר, וה-CI נותן את ההבטחה.") },
      { q: T("Which metric best shows that an AI coding rollout helps?", "איזה מדד מראה הכי טוב שהשקת כלי AI לכתיבת קוד עוזרת?"),
        options: O(["PR cycle time together with change failure rate", "זמן מחזור של PR יחד עם change failure rate"], ["Percent of lines generated by AI", "אחוז השורות שנוצרו ב-AI"], ["Number of licences assigned", "מספר הרישיונות שחולקו"], ["Prompts sent per day", "מספר ה-prompts ביום"]), answer: 0,
        explain: T("Speed and quality have to be read together. The other three measure activity.", "צריך לקרוא מהירות ואיכות יחד. שלושת האחרים מודדים פעילות.") }
    ],
    related: ["staff-platform-engineering", "dora-metrics", "cicd-fast-reliable", "jenkins-in-production", "backward-compat-deep"]
  });

  // ------------------------------------------------------------------ glossary
  INFRA.glossary.push(
    { term: "Jenkins controller", track: "cloud", def: T("The single stateful Jenkins process: UI, queue, credentials and pipeline Groovy. Builds should run on agents, not here.", "התהליך היחיד עם state ב-Jenkins: ממשק, תור, credentials וקוד ה-Groovy של ה-pipeline. את ה-builds מריצים על agents ולא כאן."), lesson: "jenkins-in-production" },
    { term: "Jenkins shared library", track: "cloud", def: T("A versioned Git repo of pipeline code (vars/, src/, resources/) that many Jenkinsfiles load.", "Repo עם גרסאות שמכיל קוד pipeline (vars/, src/, resources/), והרבה קובצי Jenkinsfile טוענים אותו."), lesson: "jenkins-in-production" },
    { term: "JCasC", track: "cloud", aliases: ["Jenkins Configuration as Code"], def: T("Jenkins Configuration as Code: a plugin that configures the controller from YAML instead of clicks.", "Jenkins Configuration as Code: plugin שמגדיר את ה-controller מתוך YAML במקום בלחיצות."), lesson: "jenkins-in-production" },
    { term: "Metal3", track: "kubernetes", aliases: ["BareMetalHost"], def: T("A project that manages physical servers as Kubernetes objects through their BMC, usually together with Cluster API.", "פרויקט שמנהל שרתים פיזיים כאובייקטים של Kubernetes דרך ה-BMC שלהם, בדרך כלל יחד עם Cluster API."), lesson: "k8s-on-bare-metal" },
    { term: "kube-vip", track: "kubernetes", def: T("Gives the Kubernetes control plane one floating IP that moves to a healthy node; it can also serve LoadBalancer Services.", "נותן ל-control plane של Kubernetes כתובת IP אחת שעוברת ל-node תקין. יכול לשרת גם Services מסוג LoadBalancer."), lesson: "k8s-on-bare-metal" },
    { term: "Node fencing", track: "kubernetes", aliases: ["fencing a node"], def: T("Making sure a silent node is really off (for example through its BMC) before its volumes and identity move elsewhere.", "לוודא ש-node ששותק באמת כבוי (למשל דרך ה-BMC) לפני שה-volumes והזהות שלו עוברים למקום אחר."), lesson: "k8s-on-bare-metal" },
    { term: "Rollup", track: "observability", def: T("Combining many data points into one per time interval (average, max, sum). In Datadog it happens in every query, with average as the default.", "איחוד של הרבה נקודות לנקודה אחת לכל פרק זמן (ממוצע, מקסימום, סכום). ב-Datadog זה קורה בכל שאילתה, וברירת המחדל היא ממוצע."), lesson: "obs-datadog-day-to-day" },
    { term: "Distribution metric", track: "observability", aliases: ["DDSketch"], def: T("A Datadog metric type aggregated on the server over all hosts, so that p95 and p99 are correct for the whole service.", "סוג מטריקה ב-Datadog שמחושב בשרת על כל ה-hosts, ולכן p95 ו-p99 נכונים לשירות כולו."), lesson: "obs-datadog-day-to-day" },
    { term: "Inner loop", track: "staff", def: T("The edit, build and test cycle on a developer's machine, repeated many times a day before anything reaches CI.", "המחזור של עריכה, build ובדיקה על המכונה של המפתח, שחוזר הרבה פעמים ביום לפני שמשהו מגיע ל-CI."), lesson: "devtools-for-developers" },
    { term: "Dev container", track: "staff", aliases: ["devcontainer"], def: T("A development environment described in a file in the repo and run as a container, so everyone has the same tools.", "סביבת פיתוח שמתוארת בקובץ ב-repo ורצה כ-container, כך שלכולם יש אותם כלים."), lesson: "devtools-for-developers" }
  );
})();
