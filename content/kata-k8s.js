/* Dojo katas: Kubernetes. Checked by the API server's own decoding, defaulting and validation. Format: CONTENT_SCHEMA.md, "Katas". */
window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };
INFRA.katas = INFRA.katas || [];
INFRA.katas.push(
{
  id: "k8s-deploy-service-match", track: "k8s", level: 1, kind: "write", minutes: 15,
  title: { en: "From a lonely Pod to a Deployment with a Service", he: "מ-Pod בודד ל-Deployment עם Service" },
  why: { en: "Someone started the shop as a bare Pod. When its node is replaced, the Pod is gone and nothing brings it back. Its IP also changes every time.", he: "מישהו הרים את החנות כ-Pod בודד. כשמחליפים את ה-node, ה-Pod נעלם ואף אחד לא מחזיר אותו. גם ה-IP שלו משתנה בכל פעם." },
  learn: {
    en: `<p>A <b>Deployment</b> keeps N copies of a pod alive. A <b>Service</b> gives them one fixed name and IP. Nothing connects them by name. They are connected by <b>labels</b>:</p>
<pre>kind: Deployment                 # apiVersion: apps/v1
metadata: { name: mail }
spec:
  replicas: 2
  selector:
    matchLabels: { app: mail }   # 1. which pods are mine
  template:                      # 2. the pod I create
    metadata:
      labels: { app: mail }      #    must match 1
    spec:
      containers:
        - name: mail
          image: registry.example.com/mail:3.1.0
          ports:
            - { name: smtp, containerPort: 2525 }
---
kind: Service                    # apiVersion: v1
metadata: { name: mail }
spec:
  selector: { app: mail }        # 3. must match 2 (no matchLabels here)
  ports:
    - port: 25                   # what clients call
      targetPort: smtp           # the container port: a name or a number</pre>
<p>If the Service labels are wrong, the API server says nothing. The Service exists, but it has no endpoints and every call fails. If you leave <code>targetPort</code> out, it is the same number as <code>port</code>.</p>`,
    he: `<p><b>Deployment</b> דואג ש-N עותקים של ה-Pod יהיו תמיד באוויר. <b>Service</b> נותן להם שם אחד ו-IP אחד קבועים. השם לא מחבר ביניהם. מה שמחבר הוא ה-<b>labels</b>:</p>
<pre>kind: Deployment                 # apiVersion: apps/v1
metadata: { name: mail }
spec:
  replicas: 2
  selector:
    matchLabels: { app: mail }   # 1. which pods are mine
  template:                      # 2. the pod I create
    metadata:
      labels: { app: mail }      #    must match 1
    spec:
      containers:
        - name: mail
          image: registry.example.com/mail:3.1.0
          ports:
            - { name: smtp, containerPort: 2525 }
---
kind: Service                    # apiVersion: v1
metadata: { name: mail }
spec:
  selector: { app: mail }        # 3. must match 2 (no matchLabels here)
  ports:
    - port: 25                   # what clients call
      targetPort: smtp           # the container port: a name or a number</pre>
<p>אם ה-labels ב-Service לא נכונים, ה-API server לא אומר כלום. ה-Service קיים, אבל אין לו endpoints וכל קריאה נכשלת. אם לא כותבים <code>targetPort</code>, הוא מקבל את אותו מספר כמו <code>port</code>.</p>`
  },
  task: {
    en: `<p>Replace the bare Pod in <code>shop.yaml</code> with two objects:</p><ul><li>a Deployment <code>shop</code> with 3 replicas of the same image; the container listens on 8080 and the port is named <code>http</code>;</li><li>a Service <code>shop</code> (type ClusterIP, the default), so that <code>http://shop</code> on port 80 reaches those pods;</li><li>no bare Pod is left in the file.</li></ul>`,
    he: `<p>החלף את ה-Pod הבודד ב-<code>shop.yaml</code> בשני אובייקטים:</p><ul><li>Deployment בשם <code>shop</code> עם 3 replicas של אותו image. ה-container מאזין ב-8080, ולפורט קוראים <code>http</code>.</li><li>Service בשם <code>shop</code> (מסוג ClusterIP, ברירת המחדל), כך ש-<code>http://shop</code> בפורט 80 מגיע ל-Pod-ים האלה.</li><li>לא נשאר בקובץ Pod בודד.</li></ul>`
  },
  files: { "shop.yaml": `apiVersion: v1
kind: Pod
metadata:
  name: shop
  labels:
    app: shop
spec:
  containers:
    - name: shop
      image: registry.example.com/shop:1.4.0
      ports:
        - name: http
          containerPort: 8080
` },
  checks: [
    { t: { en: "The API server accepts a Deployment and a Service", he: "ה-API server מקבל Deployment ו-Service" }, run: async (T) => { const r = T.valid(await T.k8s()); T.get(r, "Deployment", "shop"); T.get(r, "Service", "shop"); } },
    { t: { en: "The Deployment keeps 3 copies of the right container", he: "ה-Deployment מחזיק 3 עותקים של ה-container הנכון" }, run: async (T) => { const d = T.get(await T.k8s(), "Deployment", "shop"), c = T.container(d); T.eq(d.spec.replicas, 3, "replicas"); T.eq(c.image, "registry.example.com/shop:1.4.0", "image"); T.ok((c.ports || []).some(p => p.name === "http" && p.containerPort === 8080), `the container needs a port named http with containerPort 8080; found ${JSON.stringify(c.ports || [])}`); } },
    { t: { en: "The Service finds the pods", he: "ה-Service מוצא את ה-Pod-ים" }, run: async (T) => { const r = await T.k8s(), l = T.pod(T.get(r, "Deployment", "shop")).metadata.labels, s = T.get(r, "Service", "shop").spec.selector; T.ok(s && Object.keys(s).length, "the Service has no selector, so it has no endpoints"); T.ok(T.matches({ matchLabels: s }, l), `the Service selects ${JSON.stringify(s)} but the pods have ${JSON.stringify(l)}: no endpoints`); } },
    { t: { en: "Port 80 of the Service reaches port 8080 of the container", he: "פורט 80 של ה-Service מגיע לפורט 8080 של ה-container" }, run: async (T) => { const r = await T.k8s(), c = T.container(T.get(r, "Deployment", "shop")), s = T.get(r, "Service", "shop").spec, p = s.ports.find(x => x.port === 80); T.eq(s.type, "ClusterIP", "Service type"); T.ok(p, `the Service has no port 80 (found ${s.ports.map(x => x.port).join(", ")})`); const n = typeof p.targetPort === "string" ? ((c.ports || []).find(x => x.name === p.targetPort) || {}).containerPort : p.targetPort; T.ok(n, `no container port is named ${p.targetPort}`); T.eq(n, 8080, "port 80 ends at container port"); } },
    { t: { en: "No bare Pod is left", he: "לא נשאר Pod בודד" }, run: async (T) => { const p = T.all(await T.k8s(), "Pod"); T.ok(!p.length, `the file still has the bare Pod ${p.map(x => x.metadata.name).join(", ")}`); } }
  ],
  solution: { "shop.yaml": `apiVersion: apps/v1
kind: Deployment
metadata:
  name: shop
spec:
  replicas: 3
  selector:
    matchLabels:
      app: shop
  template:
    metadata:
      labels:
        app: shop
    spec:
      containers:
        - name: shop
          image: registry.example.com/shop:1.4.0
          ports:
            - name: http
              containerPort: 8080
---
apiVersion: v1
kind: Service
metadata:
  name: shop
spec:
  selector:
    app: shop
  ports:
    - name: http
      port: 80
      targetPort: http
` },
  hints: [
    { en: `The old Pod moves almost as it is under <code>spec.template</code>. It loses its <code>name</code>, because the Deployment names the pods.`, he: `ה-Pod הישן עובר כמעט כמו שהוא אל תוך <code>spec.template</code>. הוא מאבד את ה-<code>name</code>, כי ה-Deployment נותן שמות ל-Pod-ים.` },
    { en: `The label <code>app: shop</code> appears three times: in <code>selector.matchLabels</code>, in the template labels, and in the Service <code>selector</code>. The Service needs <code>port: 80</code> and <code>targetPort: http</code>.`, he: `ה-label <code>app: shop</code> מופיע שלוש פעמים: ב-<code>selector.matchLabels</code>, ב-labels של ה-template וב-<code>selector</code> של ה-Service. ה-Service צריך <code>port: 80</code> ו-<code>targetPort: http</code>.` }
  ],
  lessons: ["k8s-services", "k8s-deployments"],
  after: {
    en: `<ul><li>The selector of a Deployment can't be changed after it is created. Choose one or two stable labels, and never put a version there.</li><li>First command when a Service doesn't answer: <code>kubectl get endpointslices -l kubernetes.io/service-name=shop</code>. An empty list means wrong labels or pods that are not ready.</li><li>A named <code>targetPort</code> lets the container move to another port in the same rollout, without touching the Service.</li><li><code>containerPort</code> opens nothing. The process decides where it listens. The field documents the port and gives it a name.</li></ul>`,
    he: `<ul><li>אי אפשר לשנות את ה-selector של Deployment אחרי שנוצר. בחר label יציב אחד או שניים, ואף פעם אל תשים שם גרסה.</li><li>הפקודה הראשונה כש-Service לא עונה: <code>kubectl get endpointslices -l kubernetes.io/service-name=shop</code>. רשימה ריקה אומרת labels לא נכונים, או Pod-ים שלא מוכנים.</li><li>כשה-<code>targetPort</code> הוא שם, ה-container יכול לעבור לפורט אחר באותו rollout בלי לגעת ב-Service.</li><li>השדה <code>containerPort</code> לא פותח שום דבר. התהליך מחליט איפה הוא מאזין. השדה מתעד את הפורט ונותן לו שם.</li></ul>`
  }
},
{
  id: "k8s-config-secret-inject", track: "k8s", level: 1, kind: "refactor", minutes: 20,
  title: { en: "Take the config and the password out of the Deployment", he: "הוצא את ההגדרות והסיסמה מתוך ה-Deployment" },
  why: { en: "The database password sits in the Deployment, so everyone who can read Deployments can read it. And changing one flag means editing the pod.", he: "הסיסמה של ה-database יושבת בתוך ה-Deployment, אז כל מי שיכול לקרוא Deployment-ים קורא גם אותה. ובשביל לשנות flag אחד צריך לערוך את ה-Pod." },
  learn: {
    en: `<p>Three ways to bring data into a container:</p>
<pre>envFrom:                          # every key becomes a variable
  - configMapRef: { name: mail-config }
env:
  - name: SMTP_TOKEN              # one key, under a name you choose
    valueFrom:
      secretKeyRef: { name: mail-smtp, key: token }
volumeMounts:                     # every key becomes a file in this folder
  - { name: rules, mountPath: /etc/mail }
...
volumes:                          # at the pod level, next to containers
  - name: rules
    configMap: { name: mail-rules }</pre>
<p>In a Secret, write plain text under <code>stringData</code>. The API server encodes it into <code>data</code> (base64, which is <b>not</b> encryption). In a ConfigMap, <code>data</code> is plain text and a file is a key with a multi-line value: <code>rules.yaml: |</code>.</p>
<p>Files from a mounted folder are updated in a running pod after about a minute. Variables, and files mounted with <code>subPath</code>, never are.</p>`,
    he: `<p>יש שלוש דרכים להכניס נתונים ל-container:</p>
<pre>envFrom:                          # every key becomes a variable
  - configMapRef: { name: mail-config }
env:
  - name: SMTP_TOKEN              # one key, under a name you choose
    valueFrom:
      secretKeyRef: { name: mail-smtp, key: token }
volumeMounts:                     # every key becomes a file in this folder
  - { name: rules, mountPath: /etc/mail }
...
volumes:                          # at the pod level, next to containers
  - name: rules
    configMap: { name: mail-rules }</pre>
<p>ב-Secret כתוב טקסט רגיל תחת <code>stringData</code>. ה-API server מקודד אותו ל-<code>data</code> (base64, וזאת <b>לא</b> הצפנה). ב-ConfigMap השדה <code>data</code> הוא טקסט רגיל, וקובץ הוא מפתח עם ערך של כמה שורות: <code>rules.yaml: |</code>.</p>
<p>קבצים מתיקייה שעשית לה mount מתעדכנים ב-Pod רץ אחרי בערך דקה. משתני סביבה, וקבצים שנכנסו עם <code>subPath</code>, לא מתעדכנים אף פעם.</p>`
  },
  task: {
    en: `<p>Change <code>api.yaml</code>. The container must see the same variables as today, from other objects:</p><ul><li>ConfigMap <code>api-config</code> holds <code>LOG_LEVEL</code> and <code>DB_HOST</code>;</li><li>Secret <code>api-db</code> holds the password in the key <code>password</code>, and the container gets it as <code>DB_PASSWORD</code>;</li><li>no value is written in the Deployment itself;</li><li>ConfigMap <code>api-files</code> has a key <code>features.yaml</code> with the line <code>newCheckout: true</code>. The container sees it as the file <code>/etc/api/features.yaml</code>, and a change in the ConfigMap reaches a running pod.</li></ul>`,
    he: `<p>שנה את <code>api.yaml</code>. ה-container צריך לראות את אותם משתנים כמו היום, אבל מאובייקטים אחרים:</p><ul><li>ConfigMap בשם <code>api-config</code> מחזיק את <code>LOG_LEVEL</code> ואת <code>DB_HOST</code>.</li><li>Secret בשם <code>api-db</code> מחזיק את הסיסמה במפתח <code>password</code>, וה-container מקבל אותה בתור <code>DB_PASSWORD</code>.</li><li>שום ערך לא כתוב בתוך ה-Deployment עצמו.</li><li>ב-ConfigMap בשם <code>api-files</code> יש מפתח <code>features.yaml</code> עם השורה <code>newCheckout: true</code>. ה-container רואה אותו כקובץ <code>/etc/api/features.yaml</code>, ושינוי ב-ConfigMap מגיע גם ל-Pod שכבר רץ.</li></ul>`
  },
  files: { "api.yaml": `apiVersion: apps/v1
kind: Deployment
metadata:
  name: api
spec:
  replicas: 2
  selector:
    matchLabels:
      app: api
  template:
    metadata:
      labels:
        app: api
    spec:
      containers:
        - name: api
          image: registry.example.com/api:2.3.0
          env:
            - name: LOG_LEVEL
              value: info
            - name: DB_HOST
              value: db.example.com
            - name: DB_PASSWORD
              value: dev-only-password
` },
  checks: (() => {
    const val = (T, r, kind, name, key) => { const o = T.get(r, kind, name), v = kind === "Secret" ? (o.stringData || {})[key] != null ? o.stringData[key] : (o.data || {})[key] != null ? atob(o.data[key]) : null : (o.data || {})[key]; if (v == null) T.fail(`${kind} ${name} has no key ${key}`); return v; };
    const env = (T, r, c) => { const out = {}; for (const f of c.envFrom || []) { const kind = f.configMapRef ? "ConfigMap" : "Secret", n = (f.configMapRef || f.secretRef).name, o = T.get(r, kind, n); for (const k of Object.keys(Object.assign({}, o.data, o.stringData))) out[(f.prefix || "") + k] = val(T, r, kind, n, k); } for (const e of c.env || []) { const f = e.valueFrom || {}; out[e.name] = f.configMapKeyRef ? val(T, r, "ConfigMap", f.configMapKeyRef.name, f.configMapKeyRef.key) : f.secretKeyRef ? val(T, r, "Secret", f.secretKeyRef.name, f.secretKeyRef.key) : e.value; } return out; };
    return [
      { t: { en: "The API server accepts every object", he: "ה-API server מקבל את כל האובייקטים" }, run: async (T) => { const r = T.valid(await T.k8s()); T.get(r, "Deployment", "api"); T.get(r, "ConfigMap", "api-config"); T.get(r, "Secret", "api-db"); T.get(r, "ConfigMap", "api-files"); } },
      { t: { en: "The container still gets the same three variables", he: "ה-container עדיין מקבל את אותם שלושה משתנים" }, run: async (T) => { const r = await T.k8s(), e = env(T, r, T.container(T.get(r, "Deployment", "api"))); T.eq({ LOG_LEVEL: e.LOG_LEVEL, DB_HOST: e.DB_HOST, DB_PASSWORD: e.DB_PASSWORD }, { LOG_LEVEL: "info", DB_HOST: "db.example.com", DB_PASSWORD: "dev-only-password" }, "variables in the container"); } },
      { t: { en: "Settings live in api-config, the password only in the Secret", he: "ההגדרות ב-api-config, והסיסמה רק ב-Secret" }, run: async (T) => { const r = await T.k8s(), d = T.get(r, "Deployment", "api"); T.eq([val(T, r, "ConfigMap", "api-config", "LOG_LEVEL"), val(T, r, "ConfigMap", "api-config", "DB_HOST")], ["info", "db.example.com"], "LOG_LEVEL and DB_HOST in api-config"); T.eq(val(T, r, "Secret", "api-db", "password"), "dev-only-password", "key password in api-db"); const lit = (T.container(d).env || []).filter(e => e.value).map(e => e.name); T.ok(!lit.length, `these values are still written in the Deployment: ${lit.join(", ")}`); T.ok(!T.all(r).some(o => o.kind !== "Secret" && JSON.stringify(o).includes("dev-only-password")), "the password also appears outside the Secret"); } },
      { t: { en: "/etc/api/features.yaml comes from api-files and stays up to date", he: "הקובץ /etc/api/features.yaml מגיע מ-api-files ונשאר מעודכן" }, run: async (T) => {
        const r = await T.k8s(), d = T.get(r, "Deployment", "api"), want = "/etc/api/features.yaml", seen = [];
        T.ok(/^\s*newCheckout:\s*true\s*$/m.test(val(T, r, "ConfigMap", "api-files", "features.yaml")), "features.yaml must hold the line newCheckout: true");
        const keys = (cm) => (cm.items || [{ key: "features.yaml", path: "features.yaml" }]).filter(i => i.key === "features.yaml").map(i => i.path);
        for (const m of T.container(d).volumeMounts || []) { const v = (T.pod(d).spec.volumes || []).find(x => x.name === m.name) || {}, cms = v.configMap ? [v.configMap] : ((v.projected || {}).sources || []).map(s => s.configMap).filter(Boolean); for (const cm of cms.filter(x => x.name === "api-files")) for (const p of keys(cm)) { if (m.subPath) { if (m.subPath === p && m.mountPath === want) T.fail("the file is mounted with subPath: a running pod never sees a change"); continue; } seen.push(m.mountPath.replace(/\/$/, "") + "/" + p); } }
        T.ok(seen.includes(want), `no mount puts features.yaml at ${want} (found ${seen.join(", ") || "no mount of api-files"})`); } }
    ];
  })(),
  solution: { "api.yaml": `apiVersion: v1
kind: ConfigMap
metadata:
  name: api-config
data:
  LOG_LEVEL: info
  DB_HOST: db.example.com
---
apiVersion: v1
kind: Secret
metadata:
  name: api-db
stringData:
  password: dev-only-password
---
apiVersion: v1
kind: ConfigMap
metadata:
  name: api-files
data:
  features.yaml: |
    newCheckout: true
---
apiVersion: apps/v1
kind: Deployment
metadata:
  name: api
spec:
  replicas: 2
  selector:
    matchLabels:
      app: api
  template:
    metadata:
      labels:
        app: api
    spec:
      containers:
        - name: api
          image: registry.example.com/api:2.3.0
          envFrom:
            - configMapRef:
                name: api-config
          env:
            - name: DB_PASSWORD
              valueFrom:
                secretKeyRef:
                  name: api-db
                  key: password
          volumeMounts:
            - name: files
              mountPath: /etc/api
              readOnly: true
      volumes:
        - name: files
          configMap:
            name: api-files
` },
  hints: [
    { en: `Start with the three new objects, separated by <code>---</code>. Then change the container one variable at a time.`, he: `התחל משלושת האובייקטים החדשים, עם <code>---</code> ביניהם. אחר כך שנה ב-container משתנה אחד בכל פעם.` },
    { en: `Use <code>envFrom</code> for <code>api-config</code>, <code>secretKeyRef</code> for <code>DB_PASSWORD</code>, and mount the <b>folder</b> <code>/etc/api</code>, not the file.`, he: `השתמש ב-<code>envFrom</code> בשביל <code>api-config</code>, ב-<code>secretKeyRef</code> בשביל <code>DB_PASSWORD</code>, ועשה mount ל<b>תיקייה</b> <code>/etc/api</code> ולא לקובץ.` }
  ],
  lessons: ["k8s-config"],
  after: {
    en: `<ul><li>A new value in <code>api-config</code> does not restart the pods. They keep the old variables until the next rollout. Kustomize (a hash in the name) and Helm (a checksum annotation) solve this.</li><li>A mounted folder hides what the image had there. That is why mounting over <code>/etc</code> breaks a container.</li><li>Don't commit a real Secret to Git. Commit a reference, and let External Secrets or the Secrets Store CSI driver fetch the value.</li><li>Who can create pods in a namespace can read every Secret in it, by mounting it. RBAC on Secrets alone is not enough.</li></ul>`,
    he: `<ul><li>ערך חדש ב-<code>api-config</code> לא מפעיל מחדש את ה-Pod-ים. הם נשארים עם המשתנים הישנים עד ה-rollout הבא. Kustomize (עם hash בשם) ו-Helm (עם annotation של checksum) פותרים את זה.</li><li>תיקייה שעושים לה mount מסתירה את מה שה-image שם באותו מקום. לכן mount על <code>/etc</code> שובר את ה-container.</li><li>אל תעשה commit ל-Secret אמיתי ב-Git. שמור שם הפניה, ותן ל-External Secrets או ל-Secrets Store CSI driver להביא את הערך.</li><li>מי שיכול ליצור Pod-ים ב-namespace יכול לקרוא כל Secret שיש בו, פשוט דרך mount. הרשאות RBAC על Secrets לבדן לא מספיקות.</li></ul>`
  }
},
{
  id: "k8s-slow-start-probes", track: "k8s", level: 1, kind: "fix", minutes: 15,
  title: { en: "The app is killed before it finishes starting", he: "האפליקציה נהרגת לפני שהיא מסיימת לעלות" },
  why: { en: "This service needs up to 90 seconds to start. The liveness probe loses patience after about 25 and restarts it, again and again. The pod is in CrashLoopBackOff and the code is fine.", he: "השירות הזה צריך עד 90 שניות כדי לעלות. ה-liveness probe מאבד סבלנות אחרי בערך 25 ומפעיל אותו מחדש, שוב ושוב. ה-Pod ב-CrashLoopBackOff, והקוד בסדר גמור." },
  learn: {
    en: `<p>Three probes, three questions:</p><ul>
<li><code>startupProbe</code>: has it finished starting? Until it passes, the other two don't run. If it runs out of tries, the container is restarted.</li>
<li><code>livenessProbe</code>: is it stuck for good? A failure <b>restarts</b> the container.</li>
<li><code>readinessProbe</code>: can it take traffic now? A failure only removes it from the Service.</li></ul>
<p>The patience of a probe is about <code>periodSeconds × failureThreshold</code>:</p>
<pre>startupProbe:
  httpGet: { path: /started, port: admin }
  periodSeconds: 2
  failureThreshold: 30      # up to 60 seconds to start</pre>
<p>Resources: the <b>request</b> is what the scheduler reserves on the node. The <b>limit</b> is the ceiling. Above the memory limit the container is killed (OOMKilled). Above the CPU limit it is only slowed down.</p>
<pre>resources:
  requests: { cpu: 100m, memory: 64Mi }   # 100m = a tenth of a core
  limits: { memory: 64Mi }</pre>`,
    he: `<p>שלושה probes, שלוש שאלות:</p><ul>
<li>ה-<code>startupProbe</code> שואל: סיימת לעלות? עד שהוא עובר, השניים האחרים לא רצים. אם נגמרו לו הניסיונות, ה-container מופעל מחדש.</li>
<li>ה-<code>livenessProbe</code> שואל: נתקעת לתמיד? כישלון <b>מפעיל מחדש</b> את ה-container.</li>
<li>ה-<code>readinessProbe</code> שואל: אתה יכול לקבל תעבורה עכשיו? כישלון רק מוציא אותו מה-Service.</li></ul>
<p>הסבלנות של probe היא בערך <code>periodSeconds × failureThreshold</code>:</p>
<pre>startupProbe:
  httpGet: { path: /started, port: admin }
  periodSeconds: 2
  failureThreshold: 30      # up to 60 seconds to start</pre>
<p>משאבים: ה-<b>request</b> הוא מה שה-scheduler שומר על ה-node. ה-<b>limit</b> הוא התקרה. מעל ה-limit של הזיכרון ה-container נהרג (OOMKilled). מעל ה-limit של ה-CPU הוא רק מואט.</p>
<pre>resources:
  requests: { cpu: 100m, memory: 64Mi }   # 100m = a tenth of a core
  limits: { memory: 64Mi }</pre>`
  },
  task: {
    en: `<p>Fix <code>billing.yaml</code>. All the probes are HTTP GET on the port <code>http</code>.</p><ul><li>Startup: <code>/healthz</code>, asked at least every 10 seconds. It gives the app between 120 and 300 seconds.</li><li>Liveness: <code>/healthz</code>. It restarts only after 30 to 60 seconds of failures (<code>periodSeconds × failureThreshold</code>). Remove <code>initialDelaySeconds</code>, because startup covers it now.</li><li>Readiness: <code>/readyz</code>.</li><li>Requests: 250m CPU and 512Mi memory. The memory limit equals the request. No CPU limit.</li></ul>`,
    he: `<p>תקן את <code>billing.yaml</code>. כל ה-probes הם HTTP GET על הפורט <code>http</code>.</p><ul><li>Startup: הנתיב <code>/healthz</code>, בדיקה לפחות כל 10 שניות. הוא נותן לאפליקציה בין 120 ל-300 שניות.</li><li>Liveness: הנתיב <code>/healthz</code>. הוא מפעיל מחדש רק אחרי 30 עד 60 שניות של כישלונות (<code>periodSeconds × failureThreshold</code>). מחק את <code>initialDelaySeconds</code>, כי עכשיו ה-startup מכסה את זה.</li><li>Readiness: הנתיב <code>/readyz</code>.</li><li>Requests: CPU של 250m וזיכרון של 512Mi. ה-limit של הזיכרון שווה ל-request. בלי limit ל-CPU.</li></ul>`
  },
  files: { "billing.yaml": `apiVersion: apps/v1
kind: Deployment
metadata:
  name: billing
spec:
  replicas: 2
  selector:
    matchLabels:
      app: billing
  template:
    metadata:
      labels:
        app: billing
    spec:
      containers:
        - name: billing
          image: registry.example.com/billing:5.0.2
          ports:
            - name: http
              containerPort: 8080
          livenessProbe:
            httpGet:
              path: /healthz
              port: http
            initialDelaySeconds: 10
            periodSeconds: 5
            failureThreshold: 3
` },
  checks: (() => {
    const probe = async (T, kind, path) => { const p = T.container(T.get(await T.k8s(), "Deployment", "billing"), "billing")[kind]; T.ok(p && p.httpGet, `no ${kind} with httpGet`); T.ok(p.httpGet.path === path, `${kind} asks ${p.httpGet.path}, want ${path}`); T.ok(["http", 8080].includes(p.httpGet.port), `${kind} uses port ${p.httpGet.port}, want http`); return p; };
    return [
      { t: { en: "The API server accepts the Deployment", he: "ה-API server מקבל את ה-Deployment" }, run: async (T) => { T.get(T.valid(await T.k8s()), "Deployment", "billing"); } },
      { t: { en: "The app gets 120 to 300 seconds to start", he: "האפליקציה מקבלת בין 120 ל-300 שניות לעלות" }, run: async (T) => { const p = await probe(T, "startupProbe", "/healthz"), s = p.periodSeconds * p.failureThreshold; T.ok(p.periodSeconds <= 10, `startup asks every ${p.periodSeconds}s, want 10 or less`); T.ok(s >= 120 && s <= 300, `startup waits ${p.periodSeconds} x ${p.failureThreshold} = ${s}s, want 120 to 300`); } },
      { t: { en: "Liveness restarts only after 30 to 60 seconds of failures", he: "ה-liveness מפעיל מחדש רק אחרי 30 עד 60 שניות של כישלונות" }, run: async (T) => { const p = await probe(T, "livenessProbe", "/healthz"), s = p.periodSeconds * p.failureThreshold; T.ok(s >= 30 && s <= 60, `liveness waits ${p.periodSeconds} x ${p.failureThreshold} = ${s}s, want 30 to 60`); T.ok(!p.initialDelaySeconds, `initialDelaySeconds is still ${p.initialDelaySeconds}`); } },
      { t: { en: "Readiness asks /readyz", he: "ה-readiness בודק את /readyz" }, run: async (T) => { await probe(T, "readinessProbe", "/readyz"); } },
      { t: { en: "Requests and limits are as asked", he: "ה-requests וה-limits כמו שהתבקש" }, run: async (T) => { const x = T.container(T.get(await T.k8s(), "Deployment", "billing"), "billing").resources || {}, q = x.requests || {}, l = x.limits || {}; T.ok(["250m", "0.25"].includes(String(q.cpu)), `the CPU request is ${q.cpu || "missing"}, want 250m`); T.eq([q.memory, l.memory], ["512Mi", "512Mi"], "memory request and limit"); T.ok(l.cpu == null, `there is a CPU limit: ${l.cpu}`); } }
    ];
  })(),
  solution: { "billing.yaml": `apiVersion: apps/v1
kind: Deployment
metadata:
  name: billing
spec:
  replicas: 2
  selector:
    matchLabels:
      app: billing
  template:
    metadata:
      labels:
        app: billing
    spec:
      containers:
        - name: billing
          image: registry.example.com/billing:5.0.2
          ports:
            - name: http
              containerPort: 8080
          startupProbe:
            httpGet:
              path: /healthz
              port: http
            periodSeconds: 5
            failureThreshold: 36
          livenessProbe:
            httpGet:
              path: /healthz
              port: http
            periodSeconds: 10
            failureThreshold: 3
          readinessProbe:
            httpGet:
              path: /readyz
              port: http
            periodSeconds: 5
          resources:
            requests:
              cpu: 250m
              memory: 512Mi
            limits:
              memory: 512Mi
` },
  hints: [
    { en: `Start with the startup probe. With <code>periodSeconds: 5</code> you need at least 24 tries for 120 seconds.`, he: `התחל מה-startup probe. עם <code>periodSeconds: 5</code> צריך לפחות 24 ניסיונות בשביל 120 שניות.` },
    { en: `Liveness: <code>periodSeconds: 10</code> and <code>failureThreshold: 3</code> give 30 seconds. All three probes are siblings under the container, next to <code>resources</code>.`, he: `ב-liveness, הערכים <code>periodSeconds: 10</code> ו-<code>failureThreshold: 3</code> נותנים 30 שניות. שלושת ה-probes יושבים זה לצד זה תחת ה-container, ליד <code>resources</code>.` }
  ],
  lessons: ["k8s-probes", "k8s-resources"],
  after: {
    en: `<ul><li>Startup gives you both: patience at the start and a fast liveness later. A long <code>initialDelaySeconds</code> also delays the pods that start quickly.</li><li>Liveness must never check a database or another service. When the database is slow, every pod restarts and the outage gets worse.</li><li>The default <code>timeoutSeconds</code> is 1. A long garbage collection pause can fail a healthy pod, so raise it when you see timeouts.</li><li>Without a CPU limit a pod can use idle CPU on the node. When the node is busy, CPU is shared in proportion to the requests, so the request still has to be honest.</li></ul>`,
    he: `<ul><li>ה-startup נותן לך את שני הדברים: סבלנות בהתחלה, ו-liveness מהיר אחר כך. ערך ארוך של <code>initialDelaySeconds</code> מעכב גם Pod-ים שעולים מהר.</li><li>אסור ש-liveness יבדוק database או שירות אחר. כשה-database איטי, כל ה-Pod-ים מופעלים מחדש והתקלה רק גדלה.</li><li>ברירת המחדל של <code>timeoutSeconds</code> היא 1. עצירה ארוכה של garbage collection יכולה להכשיל Pod בריא, אז הגדל אותו אם אתה רואה timeouts.</li><li>בלי limit ל-CPU ה-Pod יכול להשתמש ב-CPU פנוי על ה-node. כשה-node עמוס, ה-CPU מתחלק ביחס ל-requests, ולכן ה-request עדיין צריך להיות אמיתי.</li></ul>`
  }
},
{
  id: "k8s-zero-downtime-deploy", track: "k8s", level: 2, kind: "fix", minutes: 15,
  title: { en: "Every deploy drops requests: make this Deployment safe", he: "כל deploy מפיל בקשות: הפוך את ה-Deployment לבטוח" },
  why: { en: "Users see 502 for a few seconds on every release. The YAML is valid and the pods are green, so nobody looks at it.", he: "בכל release המשתמשים מקבלים 502 לכמה שניות. ה-YAML תקין וה-Pod-ים ירוקים, אז אף אחד לא מסתכל עליו." },
  learn: {
    en: `<p>Two gaps drop requests:</p><ul>
<li><b>Start:</b> without a <code>readinessProbe</code> a pod gets traffic as soon as the process exists, before it listens.</li>
<li><b>Stop:</b> removing the pod from the endpoints and sending SIGTERM happen <b>at the same time</b>. For a few seconds load balancers still send requests to a process that is closing. A short <code>preStop</code> sleep keeps it serving until they stop.</li></ul>
<pre>strategy:
  rollingUpdate: { maxUnavailable: 0, maxSurge: 1 }   # never go below the wanted replicas
...
lifecycle:
  preStop:
    sleep: { seconds: 5 }      # built in: works in distroless images too</pre>
<p><code>terminationGracePeriodSeconds</code> covers preStop <b>and</b> the shutdown together. When it ends, the kubelet sends SIGKILL.</p>`,
    he: `<p>יש שני חלונות זמן שמפילים בקשות:</p><ul>
<li><b>בעלייה:</b> בלי <code>readinessProbe</code> ה-Pod מקבל תעבורה מהרגע שהתהליך קיים, עוד לפני שהוא מאזין.</li>
<li><b>בירידה:</b> הוצאת ה-Pod מה-endpoints ושליחת SIGTERM קורות <b>באותו זמן</b>. במשך כמה שניות ה-load balancers עוד שולחים בקשות לתהליך שנסגר. השהיה קצרה ב-<code>preStop</code> משאירה אותו עובד עד שהם מפסיקים.</li></ul>
<pre>strategy:
  rollingUpdate: { maxUnavailable: 0, maxSurge: 1 }   # never go below the wanted replicas
...
lifecycle:
  preStop:
    sleep: { seconds: 5 }      # built in: works in distroless images too</pre>
<p>השדה <code>terminationGracePeriodSeconds</code> כולל את ה-preStop <b>וגם</b> את הסגירה עצמה. כשהוא נגמר, ה-kubelet שולח SIGKILL.</p>`
  },
  task: {
    en: `<p>Change <code>web.yaml</code> so that a rollout never drops a request:</p><ul><li>never fewer ready pods than <code>replicas</code>, and at least 2 replicas;</li><li>readiness on <code>GET /readyz</code>, port <code>http</code>;</li><li>keep serving for 5 to 15 seconds after the pod is told to stop, and leave the app at least 20 more seconds to finish;</li><li>add a PodDisruptionBudget <code>web</code> that lets a node drain take one pod at a time.</li></ul>`,
    he: `<p>שנה את <code>web.yaml</code> כך ש-rollout לא יפיל אף בקשה:</p><ul><li>אף פעם לא פחות Pod-ים מוכנים מ-<code>replicas</code>, ולפחות 2 replicas.</li><li>readiness על <code>GET /readyz</code>, בפורט <code>http</code>.</li><li>ה-Pod ממשיך לשרת בין 5 ל-15 שניות אחרי שאמרו לו לעצור, ולאפליקציה נשארות לפחות 20 שניות נוספות לסיים.</li><li>הוסף PodDisruptionBudget בשם <code>web</code> שנותן ל-drain של node לקחת Pod אחד בכל פעם.</li></ul>`
  },
  files: { "web.yaml": `apiVersion: apps/v1
kind: Deployment
metadata:
  name: web
spec:
  replicas: 1
  strategy:
    rollingUpdate:
      maxUnavailable: 1
      maxSurge: 0
  selector:
    matchLabels:
      app: web
  template:
    metadata:
      labels:
        app: web
    spec:
      containers:
        - name: web
          image: registry.example.com/web:1.8.2
          ports:
            - name: http
              containerPort: 8080
          resources:
            requests:
              cpu: 100m
              memory: 128Mi
            limits:
              memory: 256Mi
` },
  checks: [
    { t: { en: "The API server accepts every object", he: "ה-API server מקבל את כל האובייקטים" }, run: async (T) => { const r = T.valid(await T.k8s()); T.get(r, "PodDisruptionBudget", "web"); } },
    { t: { en: "A rollout never goes below the wanted replicas", he: "rollout אף פעם לא יורד מתחת למספר ה-replicas" }, run: async (T) => { const s = T.get(await T.k8s(), "Deployment", "web").spec, u = (s.strategy.rollingUpdate || {}); T.ok(s.replicas >= 2, `replicas is ${s.replicas}; one pod can't survive a drain`); T.ok(s.strategy.type === "RollingUpdate", `strategy is ${s.strategy.type}`); T.ok(parseInt(u.maxUnavailable, 10) === 0, `maxUnavailable is ${u.maxUnavailable}`); T.ok(parseInt(u.maxSurge, 10) > 0, "maxSurge must allow an extra pod"); } },
    { t: { en: "Traffic waits for GET /readyz", he: "התעבורה מחכה ל-GET /readyz" }, run: async (T) => { const p = T.container(T.get(await T.k8s(), "Deployment", "web"), "web").readinessProbe; T.ok(p && p.httpGet, "no readinessProbe with httpGet"); T.eq([p.httpGet.path, ["http", 8080].includes(p.httpGet.port)], ["/readyz", true], "readiness path and port"); } },
    { t: { en: "The pod keeps serving after the stop signal, and has time to finish", he: "ה-Pod ממשיך לשרת אחרי הודעת העצירה, ויש לו זמן לסיים" }, run: async (T) => {
      const d = T.get(await T.k8s(), "Deployment", "web"), pre = (T.container(d, "web").lifecycle || {}).preStop; T.ok(pre, "no preStop hook");
      const s = pre.sleep ? pre.sleep.seconds : +((JSON.stringify((pre.exec || {}).command || "").match(/sleep\D+(\d+)/) || [])[1]); T.ok(s >= 5 && s <= 15, `preStop waits ${s || 0}s, want 5 to 15`);
      const g = T.pod(d).spec.terminationGracePeriodSeconds; T.ok(g - s >= 20, `the grace period is ${g}s and preStop takes ${s}s of it: only ${g - s}s are left for the app`); } },
    { t: { en: "The PodDisruptionBudget covers these pods and lets one go at a time", he: "ה-PodDisruptionBudget מכסה את ה-Pod-ים האלה ומשחרר אחד בכל פעם" }, run: async (T) => { const r = await T.k8s(), d = T.get(r, "Deployment", "web"), p = T.get(r, "PodDisruptionBudget", "web").spec; T.ok(T.matches(p.selector, T.pod(d).metadata.labels), "the PDB selector does not match the pod labels"); const free = p.maxUnavailable != null ? +p.maxUnavailable : d.spec.replicas - +p.minAvailable; T.eq(free, 1, "pods that a drain may evict at once"); } }
  ],
  solution: { "web.yaml": `apiVersion: apps/v1
kind: Deployment
metadata:
  name: web
spec:
  replicas: 3
  strategy:
    rollingUpdate:
      maxUnavailable: 0
      maxSurge: 1
  selector:
    matchLabels:
      app: web
  template:
    metadata:
      labels:
        app: web
    spec:
      terminationGracePeriodSeconds: 40
      containers:
        - name: web
          image: registry.example.com/web:1.8.2
          ports:
            - name: http
              containerPort: 8080
          readinessProbe:
            httpGet:
              path: /readyz
              port: http
            periodSeconds: 5
          lifecycle:
            preStop:
              sleep:
                seconds: 10
          resources:
            requests:
              cpu: 100m
              memory: 128Mi
            limits:
              memory: 256Mi
---
apiVersion: policy/v1
kind: PodDisruptionBudget
metadata:
  name: web
spec:
  maxUnavailable: 1
  selector:
    matchLabels:
      app: web
` },
  hints: [
    { en: `The default grace period is 30 seconds. With 10 seconds of preStop only 20 are left.`, he: `ברירת המחדל של ה-grace period היא 30 שניות. אם ה-preStop לוקח 10, נשארות רק 20.` },
    { en: `<code>preStop: { sleep: { seconds: 10 } }</code> goes under the container's <code>lifecycle</code>. The PDB is <code>policy/v1</code> with <code>maxUnavailable: 1</code>.`, he: `השורה <code>preStop: { sleep: { seconds: 10 } }</code> נכנסת תחת <code>lifecycle</code> של ה-container. ה-PDB הוא <code>policy/v1</code> עם <code>maxUnavailable: 1</code>.` }
  ],
  after: {
    en: `<ul><li>Use <code>maxUnavailable: 1</code> in the PDB and not <code>minAvailable: 3</code>. When someone scales down to 3, <code>minAvailable</code> silently blocks every drain.</li><li>The readiness check should test this pod only. If it tests the database, one slow query removes all the pods at once.</li><li>Behind a cloud load balancer the deregistration can take longer than 10 seconds. Measure it, then set the sleep.</li><li>The app must still handle SIGTERM: stop accepting, finish what is running, exit.</li></ul>`,
    he: `<ul><li>ב-PDB השתמש ב-<code>maxUnavailable: 1</code> ולא ב-<code>minAvailable: 3</code>. כשמישהו מוריד ל-3 replicas, השדה <code>minAvailable</code> חוסם בשקט כל drain.</li><li>בדיקת ה-readiness צריכה לבדוק רק את ה-Pod הזה. אם היא בודקת את ה-database, שאילתה איטית אחת מוציאה את כל ה-Pod-ים יחד.</li><li>מאחורי load balancer של ענן, הוצאת ה-target יכולה לקחת יותר מ-10 שניות. מדוד, ורק אז קבע את ההשהיה.</li><li>האפליקציה עדיין צריכה לטפל ב-SIGTERM: להפסיק לקבל, לסיים את מה שרץ, ולצאת.</li></ul>`
  }
},
{
  id: "k8s-cronjob-no-overlap", track: "k8s", level: 2, kind: "write", minutes: 20,
  title: { en: "A nightly job that never overlaps and cleans up", he: "job לילי שלא רץ פעמיים במקביל ומנקה אחריו" },
  why: { en: "The nightly report ran at the wrong hour, one stuck run was still there when the next one started, and the namespace is full of old pods.", he: "הדוח הלילי רץ בשעה הלא נכונה, ריצה אחת נתקעה ועדיין הייתה שם כשהבאה התחילה, וה-namespace מלא ב-Pod-ים ישנים." },
  learn: {
    en: `<p>A CronJob has <b>three nested specs</b>, and each setting belongs to exactly one of them:</p>
<pre>spec:                              # CronJob: when, and how many at once
  schedule: "0 6 * * 1"            # minute hour day month weekday
  timeZone: Europe/Paris           # without it: the time zone of the controller, often UTC
  concurrencyPolicy: Replace       # Allow (default) | Forbid | Replace
  startingDeadlineSeconds: 300     # started too late? skip this run
  jobTemplate:
    spec:                          # Job: tries, time, cleaning
      backoffLimit: 4              # retries after the first try
      activeDeadlineSeconds: 900   # stop the Job, with all its retries
      ttlSecondsAfterFinished: 600 # then delete it, with its pods
      template:
        spec:                      # Pod
          restartPolicy: OnFailure # restart inside the same pod</pre>
<p><code>activeDeadlineSeconds</code> also exists in the pod spec, but there it limits <b>one try</b>, not the whole Job. With <code>restartPolicy: Never</code> every retry is a new pod, so the logs of the failed try stay.</p>`,
    he: `<p>ב-CronJob יש <b>שלושה spec-ים זה בתוך זה</b>, וכל הגדרה שייכת בדיוק לאחד מהם:</p>
<pre>spec:                              # CronJob: when, and how many at once
  schedule: "0 6 * * 1"            # minute hour day month weekday
  timeZone: Europe/Paris           # without it: the time zone of the controller, often UTC
  concurrencyPolicy: Replace       # Allow (default) | Forbid | Replace
  startingDeadlineSeconds: 300     # started too late? skip this run
  jobTemplate:
    spec:                          # Job: tries, time, cleaning
      backoffLimit: 4              # retries after the first try
      activeDeadlineSeconds: 900   # stop the Job, with all its retries
      ttlSecondsAfterFinished: 600 # then delete it, with its pods
      template:
        spec:                      # Pod
          restartPolicy: OnFailure # restart inside the same pod</pre>
<p>השדה <code>activeDeadlineSeconds</code> קיים גם ב-spec של ה-Pod, אבל שם הוא מגביל <b>ניסיון אחד</b> ולא את כל ה-Job. עם <code>restartPolicy: Never</code> כל ניסיון חוזר הוא Pod חדש, וכך הלוגים של הניסיון שנכשל נשארים.</p>`
  },
  task: {
    en: `<p>Complete the CronJob <code>report</code> in <code>report.yaml</code>:</p><ul><li>it runs every day at 02:30, Jerusalem time (<code>Asia/Jerusalem</code>);</li><li>a new run never starts while the old one is still running, and the old one is not stopped;</li><li>a run that is late may start up to 10 minutes after its time, not later;</li><li>one run, with all its retries, is stopped after 1 hour;</li><li>at most 2 retries, each in a new pod;</li><li>a finished Job disappears after 1 day;</li><li>until then the history keeps 2 successful Jobs and 5 failed ones.</li></ul>`,
    he: `<p>השלם את ה-CronJob בשם <code>report</code> ב-<code>report.yaml</code>:</p><ul><li>הוא רץ כל יום ב-02:30 לפי שעון ירושלים (<code>Asia/Jerusalem</code>).</li><li>ריצה חדשה אף פעם לא מתחילה כשהקודמת עדיין רצה, ולא עוצרים את הקודמת.</li><li>ריצה שמאחרת יכולה להתחיל עד 10 דקות אחרי הזמן שלה, לא יותר.</li><li>ריצה אחת, עם כל הניסיונות החוזרים שלה, נעצרת אחרי שעה.</li><li>לכל היותר 2 ניסיונות חוזרים, כל אחד ב-Pod חדש.</li><li>Job שהסתיים נמחק אחרי יום.</li><li>עד אז ההיסטוריה שומרת 2 Job-ים שהצליחו ו-5 שנכשלו.</li></ul>`
  },
  files: { "report.yaml": `apiVersion: batch/v1
kind: CronJob
metadata:
  name: report
spec:
  schedule: "0 0 * * *"
  jobTemplate:
    spec:
      template:
        spec:
          restartPolicy: OnFailure
          containers:
            - name: report
              image: registry.example.com/report:0.9.1
              args: ["--day", "yesterday"]
              resources:
                requests:
                  cpu: 200m
                  memory: 256Mi
                limits:
                  memory: 256Mi
` },
  checks: (() => {
    const errs = (T, r) => T.errors(r);
    const cj = async (T) => T.get(await T.k8s(), "CronJob", "report").spec;
    return [
      { t: { en: "The API server accepts the CronJob", he: "ה-API server מקבל את ה-CronJob" }, run: async (T) => { const r = await T.k8s(), e = errs(T, r); T.ok(!e.length, e.slice(0, 4).join("\n")); T.get(r, "CronJob", "report"); } },
      { t: { en: "It runs every day at 02:30 in Jerusalem", he: "הוא רץ כל יום ב-02:30 בירושלים" }, run: async (T) => { const s = await cj(T), f = s.schedule.trim().split(/\s+/).map(x => /^\d+$/.test(x) ? String(+x) : ["*/1", "?"].includes(x) ? "*" : x); T.eq(f.join(" "), "30 2 * * *", "schedule"); T.ok(s.timeZone === "Asia/Jerusalem", `timeZone is ${s.timeZone || "missing, so the controller uses its own"}`); } },
      { t: { en: "Two runs never overlap, and a late run has 10 minutes", he: "שתי ריצות לא חופפות, ולריצה מאחרת יש 10 דקות" }, run: async (T) => { const s = await cj(T); T.ok(s.concurrencyPolicy === "Forbid", `concurrencyPolicy is ${s.concurrencyPolicy}: ${s.concurrencyPolicy === "Replace" ? "it stops the old run" : "two runs can work together"}`); T.eq(s.startingDeadlineSeconds, 600, "startingDeadlineSeconds"); } },
      { t: { en: "The whole Job stops after 1 hour", he: "כל ה-Job נעצר אחרי שעה" }, run: async (T) => { const j = (await cj(T)).jobTemplate.spec, p = j.template.spec.activeDeadlineSeconds; T.ok(j.activeDeadlineSeconds === 3600, j.activeDeadlineSeconds ? `the Job stops after ${j.activeDeadlineSeconds}s, want 3600` : p ? `activeDeadlineSeconds: ${p} is in the pod spec, so every retry gets a new hour. Move it to the Job spec` : "the Job has no activeDeadlineSeconds: a stuck run stays forever and blocks all the next ones"); } },
      { t: { en: "At most 2 retries, each in a new pod", he: "לכל היותר 2 ניסיונות חוזרים, כל אחד ב-Pod חדש" }, run: async (T) => { const j = (await cj(T)).jobTemplate.spec; T.eq(j.backoffLimit, 2, "backoffLimit"); T.eq(j.template.spec.restartPolicy, "Never", "restartPolicy"); } },
      { t: { en: "Old Jobs are cleaned up", he: "Job-ים ישנים מתנקים" }, run: async (T) => { const s = await cj(T); T.eq(s.jobTemplate.spec.ttlSecondsAfterFinished, 86400, "ttlSecondsAfterFinished in the Job spec"); T.eq([s.successfulJobsHistoryLimit, s.failedJobsHistoryLimit], [2, 5], "history: successful, failed"); } }
    ];
  })(),
  solution: { "report.yaml": `apiVersion: batch/v1
kind: CronJob
metadata:
  name: report
spec:
  schedule: "30 2 * * *"
  timeZone: Asia/Jerusalem
  concurrencyPolicy: Forbid
  startingDeadlineSeconds: 600
  successfulJobsHistoryLimit: 2
  failedJobsHistoryLimit: 5
  jobTemplate:
    spec:
      backoffLimit: 2
      activeDeadlineSeconds: 3600
      ttlSecondsAfterFinished: 86400
      template:
        spec:
          restartPolicy: Never
          containers:
            - name: report
              image: registry.example.com/report:0.9.1
              args: ["--day", "yesterday"]
              resources:
                requests:
                  cpu: 200m
                  memory: 256Mi
                limits:
                  memory: 256Mi
` },
  hints: [
    { en: `Sort the list first: when and how many at once is the CronJob. Retries, time and cleaning is the Job. Only <code>restartPolicy</code> is the pod.`, he: `קודם מיין את הרשימה: מתי וכמה במקביל שייך ל-CronJob. ניסיונות חוזרים, זמן וניקוי שייכים ל-Job. רק <code>restartPolicy</code> שייך ל-Pod.` },
    { en: `CronJob: <code>timeZone</code>, <code>concurrencyPolicy: Forbid</code>, <code>startingDeadlineSeconds: 600</code> and the two history limits. Job: <code>backoffLimit: 2</code>, <code>activeDeadlineSeconds: 3600</code>, <code>ttlSecondsAfterFinished: 86400</code>.`, he: `ב-CronJob: השדות <code>timeZone</code>, <code>concurrencyPolicy: Forbid</code>, <code>startingDeadlineSeconds: 600</code> ושני ה-limits של ההיסטוריה. ב-Job: השדות <code>backoffLimit: 2</code>, <code>activeDeadlineSeconds: 3600</code> ו-<code>ttlSecondsAfterFinished: 86400</code>.` }
  ],
  lessons: ["k8s-jobs-cronjobs"],
  after: {
    en: `<ul><li>Hours that move with daylight saving time are a trap. In Jerusalem the clock jumps from 02:00 to 03:00 one night in spring, so 02:30 does not exist and the run can be skipped. Use an hour outside the change, or UTC.</li><li><code>Forbid</code> without a deadline on the Job is dangerous: one stuck run silently blocks all the next ones. Alert on the time since the last success, not on failures.</li><li>A CronJob starts a run <b>about</b> once. In rare cases it can start two Jobs or none, so the work must be safe to repeat.</li><li>Don't set <code>startingDeadlineSeconds</code> below 10. The controller checks every 10 seconds and may miss the run.</li></ul>`,
    he: `<ul><li>שעות שזזות עם שעון הקיץ הן מלכודת. בירושלים השעון קופץ מ-02:00 ל-03:00 בלילה אחד באביב, ואז השעה 02:30 לא קיימת והריצה יכולה להידלג. בחר שעה מחוץ למעבר, או UTC.</li><li>הערך <code>Forbid</code> בלי deadline על ה-Job מסוכן: ריצה תקועה אחת חוסמת בשקט את כל הבאות. שים alert על הזמן מאז ההצלחה האחרונה, לא על כישלונות.</li><li>CronJob מתחיל ריצה <b>בערך</b> פעם אחת. במקרים נדירים הוא יכול ליצור שני Job-ים או אף אחד, אז העבודה חייבת להיות בטוחה לחזרה.</li><li>אל תשים ב-<code>startingDeadlineSeconds</code> פחות מ-10. ה-controller בודק כל 10 שניות ועלול לפספס את הריצה.</li></ul>`
  }
},
{
  id: "k8s-rbac-least-privilege", track: "k8s", level: 2, kind: "fix", minutes: 20,
  title: { en: "The deploy bot is cluster-admin", he: "ה-deploy bot הוא cluster-admin" },
  why: { en: "CI only changes an image and waits for the rollout. Its token can read every Secret and delete every namespace. If it leaks, the whole cluster is gone.", he: "ה-CI רק מחליף image ומחכה ל-rollout. ה-token שלו יכול לקרוא כל Secret ולמחוק כל namespace. אם הוא דולף, כל ה-cluster הלך." },
  learn: {
    en: `<p>RBAC only adds permissions. There is no deny. Everything that no rule allows is forbidden.</p>
<pre>kind: Role                              # rules, inside ONE namespace
metadata: { name: reader, namespace: mail }
rules:
  - apiGroups: ["batch"]                # "" is the core group: pods, secrets...
    resources: ["jobs"]
    verbs: ["get", "list", "watch"]
  - apiGroups: [""]
    resources: ["secrets"]
    resourceNames: ["smtp"]             # only this object
    verbs: ["get"]
---
kind: RoleBinding                       # who gets them, in the SAME namespace
metadata: { name: reader, namespace: mail }
subjects:
  - { kind: ServiceAccount, name: monitor, namespace: tools }   # may live elsewhere
roleRef: { apiGroup: rbac.authorization.k8s.io, kind: Role, name: reader }</pre>
<p>Logs are a separate resource: <code>pods/log</code>, with the verb <code>get</code>. A <code>ClusterRoleBinding</code> gives the rules in every namespace. A <code>RoleBinding</code> only in its own.</p>`,
    he: `<p>RBAC רק מוסיף הרשאות. אין deny. כל מה ששום כלל לא מתיר, אסור.</p>
<pre>kind: Role                              # rules, inside ONE namespace
metadata: { name: reader, namespace: mail }
rules:
  - apiGroups: ["batch"]                # "" is the core group: pods, secrets...
    resources: ["jobs"]
    verbs: ["get", "list", "watch"]
  - apiGroups: [""]
    resources: ["secrets"]
    resourceNames: ["smtp"]             # only this object
    verbs: ["get"]
---
kind: RoleBinding                       # who gets them, in the SAME namespace
metadata: { name: reader, namespace: mail }
subjects:
  - { kind: ServiceAccount, name: monitor, namespace: tools }   # may live elsewhere
roleRef: { apiGroup: rbac.authorization.k8s.io, kind: Role, name: reader }</pre>
<p>לוגים הם resource נפרד: <code>pods/log</code>, עם ה-verb <code>get</code>. אובייקט <code>ClusterRoleBinding</code> נותן את הכללים בכל namespace. <code>RoleBinding</code> נותן אותם רק ב-namespace שלו.</p>`
  },
  task: {
    en: `<p>Rewrite the permissions in <code>rbac.yaml</code>. The ServiceAccount <code>deploy-bot</code> stays in the namespace <code>ci</code>. In the namespace <code>shop</code> it may do only this:</p><ul><li>Deployments: <code>get</code>, <code>list</code>, <code>watch</code>, <code>patch</code>;</li><li>Pods: <code>get</code>, <code>list</code>, <code>watch</code>, and read their logs;</li><li>the ConfigMap <code>release-info</code>: <code>get</code> and <code>patch</code>, and no other ConfigMap.</li></ul><p>It may do nothing else in <code>shop</code>, and nothing at all in other namespaces.</p>`,
    he: `<p>כתוב מחדש את ההרשאות ב-<code>rbac.yaml</code>. ה-ServiceAccount בשם <code>deploy-bot</code> נשאר ב-namespace <code>ci</code>. ב-namespace <code>shop</code> מותר לו רק:</p><ul><li>Deployment-ים: <code>get</code>, <code>list</code>, <code>watch</code>, <code>patch</code>.</li><li>Pod-ים: <code>get</code>, <code>list</code>, <code>watch</code>, וגם לקרוא את הלוגים שלהם.</li><li>ה-ConfigMap בשם <code>release-info</code>: <code>get</code> ו-<code>patch</code>, ואף ConfigMap אחר.</li></ul><p>אסור לו שום דבר אחר ב-<code>shop</code>, ובכלל שום דבר ב-namespaces אחרים.</p>`
  },
  files: { "rbac.yaml": `apiVersion: v1
kind: ServiceAccount
metadata:
  name: deploy-bot
  namespace: ci
---
apiVersion: rbac.authorization.k8s.io/v1
kind: ClusterRole
metadata:
  name: deploy-bot
rules:
  - apiGroups: ["*"]
    resources: ["*"]
    verbs: ["*"]
---
apiVersion: rbac.authorization.k8s.io/v1
kind: ClusterRoleBinding
metadata:
  name: deploy-bot
subjects:
  - kind: ServiceAccount
    name: deploy-bot
    namespace: ci
roleRef:
  apiGroup: rbac.authorization.k8s.io
  kind: ClusterRole
  name: deploy-bot
` },
  checks: (() => {
    const RES = [["apps", "deployments"], ["apps", "deployments/scale"], ["apps", "statefulsets"], ["apps", "replicasets"], ["", "pods"], ["", "pods/log"], ["", "pods/exec"], ["", "configmaps"], ["", "secrets"], ["", "serviceaccounts/token"], ["rbac.authorization.k8s.io", "rolebindings"]];
    const VERBS = ["get", "list", "watch", "create", "update", "patch", "delete", "deletecollection"];
    const OK = { deployments: ["get", "list", "watch", "patch"], pods: ["get", "list", "watch"], "pods/log": ["get"] };
    const may = (T, r, v, g, x, ns, name) => T.can(r, "ci/deploy-bot", v, x, ns, { group: g, name });
    return [
      { t: { en: "The API server accepts every object, and the bot still lives in ci", he: "ה-API server מקבל את כל האובייקטים, והבוט עדיין ב-ci" }, run: async (T) => { const r = T.valid(await T.k8s()); T.ok(T.get(r, "ServiceAccount", "deploy-bot").metadata.namespace === "ci", "the ServiceAccount left the namespace ci"); } },
      { t: { en: "It can still do its job in shop", he: "הוא עדיין יכול לעשות את העבודה שלו ב-shop" }, run: async (T) => { const r = await T.k8s(), no = []; for (const [g, x] of RES) for (const v of OK[x] || []) if (!may(T, r, v, g, x, "shop")) no.push(`${v} ${x}`); for (const v of ["get", "patch"]) if (!may(T, r, v, "", "configmaps", "shop", "release-info")) no.push(`${v} configmaps/release-info`); T.ok(!no.length, `forbidden in shop, but needed: ${no.join(", ")}`); } },
      { t: { en: "Nothing more in shop", he: "שום דבר נוסף ב-shop" }, run: async (T) => { const r = await T.k8s(), yes = []; for (const [g, x] of RES) for (const v of VERBS) if (!(OK[x] || []).includes(v) && may(T, r, v, g, x, "shop", "other")) yes.push(`${v} ${x}`); for (const v of VERBS) if (!["get", "patch"].includes(v) && may(T, r, v, "", "configmaps", "shop", "release-info")) yes.push(`${v} configmaps/release-info`); T.ok(!yes.length, `still allowed in shop: ${yes.slice(0, 6).join(", ")}${yes.length > 6 ? ` and ${yes.length - 6} more` : ""}`); } },
      { t: { en: "Nothing in any other namespace", he: "שום דבר ב-namespace אחר" }, run: async (T) => { const r = await T.k8s(), yes = []; for (const ns of ["prod", "ci", "kube-system"]) for (const [g, x] of RES) for (const v of VERBS) if (may(T, r, v, g, x, ns, "release-info")) yes.push(`${v} ${x} in ${ns}`); T.ok(!yes.length, `still allowed: ${yes.slice(0, 4).join(", ")}${yes.length > 4 ? ` and ${yes.length - 4} more` : ""}`); } }
    ];
  })(),
  solution: { "rbac.yaml": `apiVersion: v1
kind: ServiceAccount
metadata:
  name: deploy-bot
  namespace: ci
---
apiVersion: rbac.authorization.k8s.io/v1
kind: Role
metadata:
  name: deploy-bot
  namespace: shop
rules:
  - apiGroups: ["apps"]
    resources: ["deployments"]
    verbs: ["get", "list", "watch", "patch"]
  - apiGroups: [""]
    resources: ["pods"]
    verbs: ["get", "list", "watch"]
  - apiGroups: [""]
    resources: ["pods/log"]
    verbs: ["get"]
  - apiGroups: [""]
    resources: ["configmaps"]
    resourceNames: ["release-info"]
    verbs: ["get", "patch"]
---
apiVersion: rbac.authorization.k8s.io/v1
kind: RoleBinding
metadata:
  name: deploy-bot
  namespace: shop
subjects:
  - kind: ServiceAccount
    name: deploy-bot
    namespace: ci
roleRef:
  apiGroup: rbac.authorization.k8s.io
  kind: Role
  name: deploy-bot
` },
  hints: [
    { en: `Both the Role and the RoleBinding go in the namespace <code>shop</code>. Only the <code>subjects</code> entry says <code>namespace: ci</code>.`, he: `גם ה-Role וגם ה-RoleBinding נמצאים ב-namespace <code>shop</code>. רק השורה ב-<code>subjects</code> אומרת <code>namespace: ci</code>.` },
    { en: `Write four rules: Deployments (group <code>apps</code>), pods, <code>pods/log</code> and ConfigMaps (group <code>""</code>). If pods and logs share a rule, <code>pods/log</code> gets <code>list</code> and <code>watch</code> too.`, he: `כתוב ארבעה כללים: Deployment-ים (הקבוצה <code>apps</code>), Pod-ים, <code>pods/log</code> ו-ConfigMap-ים (הקבוצה <code>""</code>). אם ה-Pod-ים והלוגים באותו כלל, גם <code>pods/log</code> מקבל <code>list</code> ו-<code>watch</code>.` }
  ],
  lessons: ["k8s-namespaces-rbac"],
  after: {
    en: `<ul><li><code>patch</code> on Deployments is a strong permission. The bot can start any image with any ServiceAccount of <code>shop</code> and mount its Secrets. Limit this with admission policies, or let GitOps do the deploy.</li><li>Test as the bot: <code>kubectl auth can-i --list --as=system:serviceaccount:ci:deploy-bot -n shop</code>.</li><li><code>list</code> on Secrets returns their full content. There is no "names only" permission.</li><li><code>roleRef</code> can't be changed. To point a binding at another role, delete it and create it again.</li></ul>`,
    he: `<ul><li>ההרשאה <code>patch</code> על Deployment-ים חזקה מאוד. הבוט יכול להריץ כל image עם כל ServiceAccount של <code>shop</code>, ולעשות mount ל-Secrets שלו. הגבל את זה עם admission policies, או תן ל-GitOps לעשות את ה-deploy.</li><li>בדוק בתור הבוט: <code>kubectl auth can-i --list --as=system:serviceaccount:ci:deploy-bot -n shop</code>.</li><li>ההרשאה <code>list</code> על Secrets מחזירה את כל התוכן שלהם. אין הרשאה ל"רק שמות".</li><li>אי אפשר לשנות <code>roleRef</code>. כדי לחבר binding ל-role אחר, מוחקים אותו ויוצרים מחדש.</li></ul>`
  }
},
{
  id: "k8s-netpol-only-needed-paths", track: "k8s", level: 3, kind: "write", minutes: 30,
  title: { en: "Default deny, DNS, and only the paths we need", he: "חסימה כברירת מחדל, DNS, ורק הנתיבים שצריך" },
  why: { en: "Every pod in the cluster can open a connection to the database. One vulnerable image in any namespace is enough to reach it.", he: "כל Pod ב-cluster יכול לפתוח חיבור ל-database. מספיק image פגיע אחד, בכל namespace, כדי להגיע אליו." },
  learn: {
    en: `<p>A pod is open until a policy selects it. From then on, <b>for that direction</b>, only what some policy allows gets through. Policies only add up. An empty <code>podSelector: {}</code> selects every pod in the namespace.</p>
<pre>spec:
  podSelector: { matchLabels: { app: mail } }
  policyTypes: [Ingress]
  ingress:
    - from:
        - namespaceSelector: { matchLabels: { kubernetes.io/metadata.name: crm } }
          podSelector: { matchLabels: { app: sender } }     # AND: one item
      ports:
        - { port: 25, protocol: TCP }</pre>
<p>Watch the dash. If <code>podSelector</code> starts with its own <code>-</code>, it is a second item and means OR: every pod in <code>crm</code>, <b>or</b> <code>sender</code> in this namespace.</p>
<p>A connection needs both sides: egress from the client <b>and</b> ingress to the server. Answers need no rule. After you deny egress, names stop resolving until you allow DNS: port 53, UDP and also TCP, for large answers.</p>`,
    he: `<p>Pod פתוח לכולם עד ש-policy כלשהו בוחר אותו. מאותו רגע, <b>בכיוון הזה</b>, עובר רק מה ש-policy כלשהו מתיר. policies רק מצטברים. הערך הריק <code>podSelector: {}</code> בוחר את כל ה-Pod-ים ב-namespace.</p>
<pre>spec:
  podSelector: { matchLabels: { app: mail } }
  policyTypes: [Ingress]
  ingress:
    - from:
        - namespaceSelector: { matchLabels: { kubernetes.io/metadata.name: crm } }
          podSelector: { matchLabels: { app: sender } }     # AND: one item
      ports:
        - { port: 25, protocol: TCP }</pre>
<p>שים לב למקף. אם <code>podSelector</code> מתחיל עם <code>-</code> משלו, הוא פריט שני והמשמעות היא "או": כל Pod ב-<code>crm</code>, <b>או</b> <code>sender</code> ב-namespace הזה.</p>
<p>חיבור צריך את שני הצדדים: egress מהלקוח <b>וגם</b> ingress לשרת. לתשובות לא צריך כלל. אחרי שחוסמים egress, שמות מפסיקים להיפתר עד שמתירים DNS: פורט 53, ב-UDP וגם ב-TCP בשביל תשובות גדולות.</p>`
  },
  task: {
    en: `<p>Write the policies of the namespace <code>shop</code> in <code>policies.yaml</code>. Its pods have the labels <code>app: web</code>, <code>app: api</code> and <code>app: db</code>. These connections work, and <b>nothing else</b> does, in or out, also for a new pod with other labels:</p>
<pre>gateway (namespace ingress, app: gateway)       → web    TCP 8080
web                                             → api    TCP 8080
api                                             → db     TCP 5432
prometheus (namespace monitoring, app: prometheus) → api TCP 9090
api                                             → 203.0.113.0/24   TCP 443
every pod in shop  → DNS (namespace kube-system, k8s-app: kube-dns)  UDP and TCP 53</pre>
<p>Write port <b>numbers</b>, not port names. Every policy has <code>namespace: shop</code>.</p>`,
    he: `<p>כתוב את ה-policies של ה-namespace <code>shop</code> ב-<code>policies.yaml</code>. ל-Pod-ים שלו יש את ה-labels <code>app: web</code>, <code>app: api</code> ו-<code>app: db</code>. החיבורים האלה עובדים, <b>ושום דבר אחר</b> לא, פנימה או החוצה, גם ל-Pod חדש עם labels אחרים:</p>
<pre>gateway (namespace ingress, app: gateway)       → web    TCP 8080
web                                             → api    TCP 8080
api                                             → db     TCP 5432
prometheus (namespace monitoring, app: prometheus) → api TCP 9090
api                                             → 203.0.113.0/24   TCP 443
every pod in shop  → DNS (namespace kube-system, k8s-app: kube-dns)  UDP and TCP 53</pre>
<p>כתוב <b>מספרי</b> פורטים ולא שמות. בכל policy יש <code>namespace: shop</code>.</p>`
  },
  files: { "policies.yaml": `# The default deny only covers one direction, and the gateway rule is too wide.
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: default-deny
  namespace: shop
spec:
  podSelector: {}
  policyTypes:
    - Ingress
---
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: web
  namespace: shop
spec:
  podSelector:
    matchLabels:
      app: web
  policyTypes:
    - Ingress
  ingress:
    - from:
        - namespaceSelector:
            matchLabels:
              kubernetes.io/metadata.name: ingress
        - podSelector:
            matchLabels:
              app: gateway
      ports:
        - port: 8080
` },
  checks: (() => {
    const P = (ns, labels) => ({ ns, labels }), S = (a) => P("shop", { app: a });
    const W = { web: S("web"), api: S("api"), db: S("db"), "a new pod in shop": S("batch"), gateway: P("ingress", { app: "gateway" }), "another pod in ingress": P("ingress", { app: "debug" }), "a pod named gateway in dev": P("dev", { app: "gateway" }), prometheus: P("monitoring", { app: "prometheus" }), "another pod in monitoring": P("monitoring", { app: "grafana" }), dns: P("kube-system", { "k8s-app": "kube-dns" }), "another pod in kube-system": P("kube-system", { app: "proxy" }), "a fake dns pod in dev": P("dev", { "k8s-app": "kube-dns" }), "payments 203.0.113.10": { ip: "203.0.113.10" }, "payments 203.0.113.200": { ip: "203.0.113.200" }, "the internet 198.51.100.7": { ip: "198.51.100.7" } };
    const go = (T, pol, a, b, port, proto) => T.allowed(pol, W[a], W[b], port, proto);
    const want = async (T, l) => { const pol = T.all(await T.k8s(), "NetworkPolicy"), bad = l.filter(x => !go(T, pol, ...x)); T.ok(!bad.length, "blocked, but needed: " + bad.map(([a, b, p, q]) => `${a} -> ${b} ${q || "TCP"} ${p}`).join("; ")); };
    const YES = [["gateway", "web", 8080], ["web", "api", 8080], ["api", "db", 5432], ["prometheus", "api", 9090], ["api", "payments 203.0.113.10", 443], ["api", "payments 203.0.113.200", 443]];
    return [
      { t: { en: "The API server accepts the policies, all in shop, with port numbers", he: "ה-API server מקבל את ה-policies, כולם ב-shop, עם מספרי פורטים" }, run: async (T) => { const l = T.all(T.valid(await T.k8s()), "NetworkPolicy"); T.ok(l.length, "no NetworkPolicy found"); const o = l.filter(p => p.metadata.namespace !== "shop"); T.ok(!o.length, `not in shop: ${o.map(p => p.metadata.name).join(", ")}`); for (const p of l) for (const x of [].concat(p.spec.ingress || [], p.spec.egress || [])) for (const q of x.ports || []) T.ok(typeof q.port !== "string", `${p.metadata.name} uses the port name ${q.port}; write the number`); } },
      { t: { en: "The needed paths are open on both sides", he: "הנתיבים שצריך פתוחים משני הצדדים" }, run: (T) => want(T, YES) },
      { t: { en: "Every pod in shop can resolve names, over UDP and TCP", he: "כל Pod ב-shop יכול לפתור שמות, ב-UDP וב-TCP" }, run: (T) => want(T, ["web", "api", "db", "a new pod in shop"].flatMap(a => [[a, "dns", 53, "UDP"], [a, "dns", 53]])) },
      { t: { en: "Everything else is blocked", he: "כל השאר חסום" }, run: async (T) => {
        const pol = T.all(await T.k8s(), "NetworkPolicy"), open = [], inShop = (n) => W[n].ns === "shop";
        for (const a of Object.keys(W)) for (const b of Object.keys(W)) if (a !== b && (inShop(a) || inShop(b))) for (const port of [53, 80, 443, 5432, 8080, 9090]) for (const q of ["TCP", "UDP"]) { const ok = YES.some(y => y[0] === a && y[1] === b && y[2] === port && q === "TCP") || (inShop(a) && b === "dns" && port === 53); if (!ok && go(T, pol, a, b, port, q)) open.push(`${a} -> ${b} ${q} ${port}`); }
        T.ok(!open.length, `${open.length} connections are open and should not be, for example:\n${open.filter((_, i) => i % Math.ceil(open.length / 5) === 0).join("\n")}`); } }
    ];
  })(),
  solution: { "policies.yaml": `apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: default-deny
  namespace: shop
spec:
  podSelector: {}
  policyTypes:
    - Ingress
    - Egress
---
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: allow-dns
  namespace: shop
spec:
  podSelector: {}
  policyTypes:
    - Egress
  egress:
    - to:
        - namespaceSelector:
            matchLabels:
              kubernetes.io/metadata.name: kube-system
          podSelector:
            matchLabels:
              k8s-app: kube-dns
      ports:
        - port: 53
          protocol: UDP
        - port: 53
          protocol: TCP
---
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: web
  namespace: shop
spec:
  podSelector:
    matchLabels:
      app: web
  policyTypes:
    - Ingress
    - Egress
  ingress:
    - from:
        - namespaceSelector:
            matchLabels:
              kubernetes.io/metadata.name: ingress
          podSelector:
            matchLabels:
              app: gateway
      ports:
        - port: 8080
  egress:
    - to:
        - podSelector:
            matchLabels:
              app: api
      ports:
        - port: 8080
---
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: api
  namespace: shop
spec:
  podSelector:
    matchLabels:
      app: api
  policyTypes:
    - Ingress
    - Egress
  ingress:
    - from:
        - podSelector:
            matchLabels:
              app: web
      ports:
        - port: 8080
    - from:
        - namespaceSelector:
            matchLabels:
              kubernetes.io/metadata.name: monitoring
          podSelector:
            matchLabels:
              app: prometheus
      ports:
        - port: 9090
  egress:
    - to:
        - podSelector:
            matchLabels:
              app: db
      ports:
        - port: 5432
    - to:
        - ipBlock:
            cidr: 203.0.113.0/24
      ports:
        - port: 443
---
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: db
  namespace: shop
spec:
  podSelector:
    matchLabels:
      app: db
  policyTypes:
    - Ingress
  ingress:
    - from:
        - podSelector:
            matchLabels:
              app: api
      ports:
        - port: 5432
` },
  hints: [
    { en: `Two policies with <code>podSelector: {}</code> come first: one that denies both directions, and one that allows DNS. Then write one policy per app.`, he: `קודם שני policies עם <code>podSelector: {}</code>: אחד שחוסם את שני הכיוונים, ואחד שמתיר DNS. אחר כך policy אחד לכל אפליקציה.` },
    { en: `Each path inside <code>shop</code> appears twice: as <code>egress</code> of the client and as <code>ingress</code> of the server.`, he: `כל נתיב בתוך <code>shop</code> מופיע פעמיים: בתור <code>egress</code> של הלקוח ובתור <code>ingress</code> של השרת.` },
    { en: `For the gateway, delete the dash before <code>podSelector</code>, so that both selectors are in one item. Do the same for DNS and for Prometheus.`, he: `בכלל של ה-gateway מחק את המקף לפני <code>podSelector</code>, כך ששני ה-selectors יהיו באותו פריט. עשה אותו דבר ב-DNS וב-Prometheus.` }
  ],
  lessons: ["iso-4-k8s-networkpolicy", "k8s-networking-cni"],
  after: {
    en: `<ul><li>The API server accepts a NetworkPolicy even when the CNI ignores it. Test from a pod that must be blocked, not only from one that must pass.</li><li>With NodeLocal DNSCache the queries go to an address on the node, and a rule for the <code>kube-dns</code> pods may not match them. Check this before you deny egress.</li><li>The label <code>kubernetes.io/metadata.name</code> is set by the API server on every namespace, so a tenant can't fake it. Labels that you add yourself are only as safe as your RBAC.</li><li>The standard policy has no deny rule, no order and no domain names. For those you need AdminNetworkPolicy style resources, Cilium or Calico.</li></ul>`,
    he: `<ul><li>ה-API server מקבל NetworkPolicy גם כשה-CNI מתעלם ממנו. בדוק מ-Pod שאמור להיחסם, לא רק מ-Pod שאמור לעבור.</li><li>עם NodeLocal DNSCache השאילתות הולכות לכתובת על ה-node, וכלל שמכוון ל-Pod-ים של <code>kube-dns</code> אולי לא יתאים להן. בדוק את זה לפני שאתה חוסם egress.</li><li>את ה-label <code>kubernetes.io/metadata.name</code> שם ה-API server על כל namespace, ולכן tenant לא יכול לזייף אותו. labels שאתה מוסיף לבד בטוחים רק כמו ה-RBAC שלך.</li><li>ב-policy הרגיל אין כלל deny, אין סדר ואין שמות דומיין. בשביל אלה צריך משאבים בסגנון AdminNetworkPolicy, או Cilium או Calico.</li></ul>`
  }
},
{
  id: "k8s-restricted-pod", track: "k8s", level: 3, kind: "fix", minutes: 25,
  title: { en: "Harden a root pod to the restricted level", he: "הקשח Pod שרץ כ-root לרמת restricted" },
  why: { en: "Security turns on the restricted Pod Security level next week. This Deployment runs as root, fixes file owners as root and writes to its own image. It will not start.", he: "בשבוע הבא מפעילים את רמת restricted של Pod Security. ה-Deployment הזה רץ כ-root, מתקן בעלות על קבצים כ-root וכותב לתוך ה-image של עצמו. הוא לא יעלה." },
  learn: {
    en: `<p>Pod Security has three levels: privileged, baseline and restricted. A label on the namespace turns one on:</p>
<pre>metadata:
  labels:
    pod-security.kubernetes.io/warn: baseline      # or audit, or enforce</pre>
<p>Restricted looks at <b>every</b> container, init containers too. Some fields may sit once on the pod, others only on each container:</p>
<pre>spec:
  securityContext:                 # the pod: applies to all its containers
    runAsNonRoot: true
    seccompProfile: { type: RuntimeDefault }
  containers:
    - securityContext:             # only here
        allowPrivilegeEscalation: false
        capabilities: { drop: [ALL] }</pre>
<p><code>fsGroup</code> on the pod gives its volumes a group that the process belongs to, so nobody needs <code>chown</code> as root. With <code>readOnlyRootFilesystem: true</code> the image can't be changed, and you mount an <code>emptyDir</code> where the app must write.</p>`,
    he: `<p>ל-Pod Security יש שלוש רמות: privileged, baseline ו-restricted. מפעילים רמה עם label על ה-namespace:</p>
<pre>metadata:
  labels:
    pod-security.kubernetes.io/warn: baseline      # or audit, or enforce</pre>
<p>רמת restricted בודקת <b>כל</b> container, גם init containers. חלק מהשדות אפשר לכתוב פעם אחת על ה-Pod, ואחרים רק על כל container:</p>
<pre>spec:
  securityContext:                 # the pod: applies to all its containers
    runAsNonRoot: true
    seccompProfile: { type: RuntimeDefault }
  containers:
    - securityContext:             # only here
        allowPrivilegeEscalation: false
        capabilities: { drop: [ALL] }</pre>
<p>השדה <code>fsGroup</code> על ה-Pod נותן ל-volumes קבוצה שהתהליך שייך אליה, אז אף אחד לא צריך לעשות <code>chown</code> כ-root. עם <code>readOnlyRootFilesystem: true</code> אי אפשר לשנות את ה-image, ועושים mount של <code>emptyDir</code> במקומות שהאפליקציה חייבת לכתוב אליהם.</p>`
  },
  task: {
    en: `<p>Fix <code>uploads.yaml</code>:</p><ul><li>the namespace <code>files</code> <b>enforces</b> the restricted level;</li><li>the pod passes it. Every container runs as user 10001 and has a read-only root filesystem;</li><li>the init container <code>fix-owner</code> is gone. The data volume (still the PVC, at <code>/data</code>) is writable through group 10001;</li><li>the app also writes to <code>/tmp</code> and <code>/var/cache/uploads</code>. Both are <code>emptyDir</code>, each with a <code>sizeLimit</code>;</li><li>the app now listens on 8080. The Service <code>uploads</code> still answers on port 80;</li><li>the app never calls the Kubernetes API, so the pod gets no token. The init container <code>migrate</code> stays.</li></ul>`,
    he: `<p>תקן את <code>uploads.yaml</code>:</p><ul><li>ה-namespace בשם <code>files</code> <b>אוכף</b> (enforce) את רמת restricted.</li><li>ה-Pod עובר אותה. כל container רץ כמשתמש 10001, ומערכת הקבצים של ה-root שלו לקריאה בלבד.</li><li>ה-init container בשם <code>fix-owner</code> נעלם. אל ה-volume של הנתונים (עדיין ה-PVC, ב-<code>/data</code>) אפשר לכתוב דרך קבוצה 10001.</li><li>האפליקציה כותבת גם ל-<code>/tmp</code> ול-<code>/var/cache/uploads</code>. שניהם <code>emptyDir</code>, ולכל אחד יש <code>sizeLimit</code>.</li><li>האפליקציה מאזינה עכשיו ב-8080. ה-Service בשם <code>uploads</code> עדיין עונה בפורט 80.</li><li>האפליקציה אף פעם לא קוראת ל-Kubernetes API, אז ה-Pod לא מקבל token. ה-init container בשם <code>migrate</code> נשאר.</li></ul>`
  },
  files: { "uploads.yaml": `apiVersion: v1
kind: Namespace
metadata:
  name: files
---
apiVersion: apps/v1
kind: Deployment
metadata:
  name: uploads
  namespace: files
spec:
  selector:
    matchLabels:
      app: uploads
  template:
    metadata:
      labels:
        app: uploads
    spec:
      initContainers:
        - name: fix-owner
          image: registry.example.com/busybox:1.37
          command: ["chown", "-R", "10001:10001", "/data"]
          securityContext:
            runAsUser: 0
          volumeMounts:
            - name: data
              mountPath: /data
        - name: migrate
          image: registry.example.com/uploads:1.9.0
          command: ["/uploads", "migrate"]
          volumeMounts:
            - name: data
              mountPath: /data
      containers:
        - name: uploads
          image: registry.example.com/uploads:1.9.0
          ports:
            - name: http
              containerPort: 80
          securityContext:
            capabilities:
              add: ["NET_BIND_SERVICE"]
          volumeMounts:
            - name: data
              mountPath: /data
      volumes:
        - name: data
          persistentVolumeClaim:
            claimName: uploads-data
---
apiVersion: v1
kind: Service
metadata:
  name: uploads
  namespace: files
spec:
  selector:
    app: uploads
  ports:
    - port: 80
` },
  checks: (() => {
    const get = async (T) => { const r = await T.k8s(), d = T.get(r, "Deployment", "uploads"), s = T.pod(d).spec; return { r, d, s, all: [].concat(s.initContainers || [], s.containers) }; };
    return [
      { t: { en: "The API server accepts every object, and the namespace enforces restricted", he: "ה-API server מקבל את כל האובייקטים, וה-namespace אוכף restricted" }, run: async (T) => { const l = T.get(T.valid(await T.k8s()), "Namespace", "files").metadata.labels || {}; T.ok(l["pod-security.kubernetes.io/enforce"] === "restricted", `pod-security.kubernetes.io/enforce is ${l["pod-security.kubernetes.io/enforce"] || "missing"}`); } },
      { t: { en: "The pod passes the restricted level", he: "ה-Pod עובר את רמת restricted" }, run: async (T) => { T.valid(await T.psa("restricted")); } },
      { t: { en: "Every container: user 10001, read-only root filesystem", he: "כל container: משתמש 10001, ו-root filesystem לקריאה בלבד" }, run: async (T) => { const { s, all } = await get(T); T.ok((s.initContainers || []).some(c => c.name === "migrate"), "the init container migrate is missing"); T.ok(!all.some(c => c.name === "fix-owner"), "the init container fix-owner is still there"); for (const c of all) { const x = Object.assign({}, s.securityContext && { runAsUser: s.securityContext.runAsUser }, c.securityContext); T.ok(x.runAsUser === 10001, `${c.name} runs as user ${x.runAsUser == null ? "of the image" : x.runAsUser}, want 10001`); T.ok(x.readOnlyRootFilesystem === true, `${c.name} can write to its root filesystem`); } } },
      { t: { en: "The app can write exactly where it needs to", he: "האפליקציה יכולה לכתוב בדיוק איפה שהיא צריכה" }, run: async (T) => {
        const { s, d } = await get(T), c = T.container(d, "uploads"), at = (p) => { const m = (c.volumeMounts || []).find(x => x.mountPath.replace(/\/$/, "") === p); T.ok(m, `nothing is mounted at ${p}, and the root filesystem is read-only`); T.ok(!m.readOnly, `${p} is mounted read-only`); return s.volumes.find(v => v.name === m.name); };
        for (const p of ["/tmp", "/var/cache/uploads"]) { const v = at(p); T.ok(v.emptyDir, `${p} is not an emptyDir`); T.ok(v.emptyDir.sizeLimit && v.emptyDir.sizeLimit !== "0", `the emptyDir at ${p} has no sizeLimit and can fill the node`); }
        const v = at("/data"); T.ok(v.persistentVolumeClaim && v.persistentVolumeClaim.claimName === "uploads-data", "/data is no longer the PVC uploads-data"); T.eq((s.securityContext || {}).fsGroup, 10001, "fsGroup of the pod"); } },
      { t: { en: "Port 80 of the Service reaches 8080", he: "פורט 80 של ה-Service מגיע ל-8080" }, run: async (T) => { const { r, d } = await get(T), c = T.container(d, "uploads"), p = T.get(r, "Service", "uploads").spec.ports.find(x => x.port === 80); T.ok(p, "the Service has no port 80"); const n = typeof p.targetPort === "string" ? ((c.ports || []).find(x => x.name === p.targetPort) || {}).containerPort : p.targetPort; T.eq(n, 8080, "port 80 ends at container port"); T.ok(!(c.ports || []).some(x => x.containerPort === 80), "the container still declares port 80"); } },
      { t: { en: "No API token in the pod", he: "אין API token ב-Pod" }, run: async (T) => { const { r, s } = await get(T), sa = T.find(r, "ServiceAccount", s.serviceAccountName || "default"), v = s.automountServiceAccountToken != null ? s.automountServiceAccountToken : sa && sa.automountServiceAccountToken; T.ok(v === false, "the token is still mounted (automountServiceAccountToken is not false)"); } }
    ];
  })(),
  solution: { "uploads.yaml": `apiVersion: v1
kind: Namespace
metadata:
  name: files
  labels:
    pod-security.kubernetes.io/enforce: restricted
---
apiVersion: apps/v1
kind: Deployment
metadata:
  name: uploads
  namespace: files
spec:
  selector:
    matchLabels:
      app: uploads
  template:
    metadata:
      labels:
        app: uploads
    spec:
      automountServiceAccountToken: false
      securityContext:
        runAsNonRoot: true
        runAsUser: 10001
        runAsGroup: 10001
        fsGroup: 10001
        fsGroupChangePolicy: OnRootMismatch
        seccompProfile:
          type: RuntimeDefault
      initContainers:
        - name: migrate
          image: registry.example.com/uploads:1.9.0
          command: ["/uploads", "migrate"]
          securityContext:
            allowPrivilegeEscalation: false
            readOnlyRootFilesystem: true
            capabilities:
              drop: ["ALL"]
          volumeMounts:
            - name: data
              mountPath: /data
      containers:
        - name: uploads
          image: registry.example.com/uploads:1.9.0
          ports:
            - name: http
              containerPort: 8080
          securityContext:
            allowPrivilegeEscalation: false
            readOnlyRootFilesystem: true
            capabilities:
              drop: ["ALL"]
          volumeMounts:
            - name: data
              mountPath: /data
            - name: tmp
              mountPath: /tmp
            - name: cache
              mountPath: /var/cache/uploads
      volumes:
        - name: data
          persistentVolumeClaim:
            claimName: uploads-data
        - name: tmp
          emptyDir:
            sizeLimit: 64Mi
        - name: cache
          emptyDir:
            sizeLimit: 512Mi
---
apiVersion: v1
kind: Service
metadata:
  name: uploads
  namespace: files
spec:
  selector:
    app: uploads
  ports:
    - port: 80
      targetPort: http
` },
  hints: [
    { en: `Fill the pod level first: <code>runAsNonRoot</code>, <code>runAsUser</code>, <code>fsGroup</code> and <code>seccompProfile</code>. Then run the check and read what is still missing.`, he: `קודם מלא את רמת ה-Pod: השדות <code>runAsNonRoot</code>, <code>runAsUser</code>, <code>fsGroup</code> ו-<code>seccompProfile</code>. אחר כך הרץ את הבדיקה וקרא מה עדיין חסר.` },
    { en: `<b>Both</b> <code>migrate</code> and <code>uploads</code> need <code>allowPrivilegeEscalation: false</code>, <code>capabilities.drop: ["ALL"]</code> and <code>readOnlyRootFilesystem: true</code>. A Service without <code>targetPort</code> goes to 80.`, he: `<b>גם</b> <code>migrate</code> וגם <code>uploads</code> צריכים <code>allowPrivilegeEscalation: false</code>, <code>capabilities.drop: ["ALL"]</code> ו-<code>readOnlyRootFilesystem: true</code>. Service בלי <code>targetPort</code> הולך ל-80.` }
  ],
  lessons: ["k8s-security-policy"],
  after: {
    en: `<ul><li>Enforce works on pods, not on Deployments. The Deployment is accepted, and the ReplicaSet can't create pods. Look at its events. Run <code>warn</code> and <code>audit</code> first.</li><li>Restricted does not ask for a read-only root filesystem, a fixed user ID or a missing token. Those are your own additions, and policies such as ValidatingAdmissionPolicy or Kyverno can demand them.</li><li>If the image has a user <b>name</b> such as <code>USER app</code>, <code>runAsNonRoot</code> alone fails, because the kubelet can't prove that the name isn't root. A numeric <code>runAsUser</code> solves it.</li><li><code>fsGroup</code> changes the group of every file at mount time. On a volume with millions of files this takes minutes. <code>fsGroupChangePolicy: OnRootMismatch</code> skips it when the top folder is already right.</li></ul>`,
    he: `<ul><li>ה-enforce עובד על Pod-ים ולא על Deployment-ים. ה-Deployment מתקבל, וה-ReplicaSet לא מצליח ליצור Pod-ים. הסתכל ב-events שלו. הפעל קודם <code>warn</code> ו-<code>audit</code>.</li><li>רמת restricted לא דורשת root filesystem לקריאה בלבד, מספר משתמש קבוע או Pod בלי token. אלה תוספות שלך, ואפשר לדרוש אותן עם ValidatingAdmissionPolicy או Kyverno.</li><li>אם ב-image יש <b>שם</b> משתמש, כמו <code>USER app</code>, השדה <code>runAsNonRoot</code> לבדו נכשל, כי ה-kubelet לא יכול להוכיח שהשם הוא לא root. מספר ב-<code>runAsUser</code> פותר את זה.</li><li>השדה <code>fsGroup</code> משנה את הקבוצה של כל קובץ בזמן ה-mount. על volume עם מיליוני קבצים זה לוקח דקות. ההגדרה <code>fsGroupChangePolicy: OnRootMismatch</code> מדלגת על זה כשהתיקייה הראשית כבר נכונה.</li></ul>`
  }
},
{
  id: "k8s-kustomize-overlays", track: "k8s", level: 3, kind: "refactor", minutes: 30,
  title: { en: "Two copied files become one base with overlays", he: "שני קבצים מועתקים הופכים ל-base אחד עם overlays" },
  why: { en: "Dev and prod started as the same file. Six months later a fix went only into dev, and nobody knows which differences are on purpose.", he: "dev ו-prod התחילו מאותו קובץ. חצי שנה אחר כך תיקון נכנס רק ל-dev, ואף אחד לא יודע אילו הבדלים נעשו בכוונה." },
  learn: {
    en: `<p>The <b>base</b> holds what is common. Each <b>overlay</b> points to the base and lists only its differences:</p>
<pre># overlays/test/kustomization.yaml
resources: [../../base]
namespace: mail-test                 # put on every object
labels:
  - pairs: { tier: test }
    includeSelectors: false          # never touch selectors of a live Deployment
    includeTemplates: true           # but do label the pods
images:
  - name: registry.example.com/mail
    newTag: 3.2.0
replicas:
  - { name: mail, count: 2 }
configMapGenerator:
  - name: mail-config
    literals: [SMTP_HOST=smtp.example.com]
patches:
  - path: resources.yaml             # a partial object: only the fields that change</pre>
<p>The generator adds a hash of the content to the name (<code>mail-config-7g2k9d5h8m</code>) and fixes every reference to it. A new value gives a new name, so the pods roll by themselves. In a patch, a container is found by its <code>name</code>.</p>`,
    he: `<p>ה-<b>base</b> מחזיק את מה שמשותף. כל <b>overlay</b> מצביע על ה-base ורושם רק את ההבדלים שלו:</p>
<pre># overlays/test/kustomization.yaml
resources: [../../base]
namespace: mail-test                 # put on every object
labels:
  - pairs: { tier: test }
    includeSelectors: false          # never touch selectors of a live Deployment
    includeTemplates: true           # but do label the pods
images:
  - name: registry.example.com/mail
    newTag: 3.2.0
replicas:
  - { name: mail, count: 2 }
configMapGenerator:
  - name: mail-config
    literals: [SMTP_HOST=smtp.example.com]
patches:
  - path: resources.yaml             # a partial object: only the fields that change</pre>
<p>ה-generator מוסיף לשם hash של התוכן (<code>mail-config-7g2k9d5h8m</code>) ומתקן כל הפניה אליו. ערך חדש נותן שם חדש, ולכן ה-Pod-ים מתחלפים לבד. ב-patch מוצאים container לפי ה-<code>name</code> שלו.</p>`
  },
  task: {
    en: `<p>Move the common part to <code>base/app.yaml</code> and leave only differences in the overlays. Build with <code>kustomize build overlays/dev</code> and <code>overlays/prod</code>. Each gives one Deployment <code>web</code>, one Service <code>web</code> and one ConfigMap.</p>
<table><tr><th></th><th>dev</th><th>prod</th></tr><tr><td>namespace</td><td>web-dev</td><td>web-prod</td></tr><tr><td>replicas</td><td>1</td><td>4</td></tr><tr><td>image tag</td><td>2.2.0-rc1</td><td>2.1.0</td></tr><tr><td>LOG_LEVEL</td><td>debug</td><td>warn</td></tr><tr><td>memory request and limit</td><td>128Mi</td><td>512Mi</td></tr></table>
<ul><li>every object and every pod has the label <code>env: dev</code> or <code>env: prod</code>, but the selectors stay exactly <code>app: web</code>;</li><li>a new <code>LOG_LEVEL</code> rolls the pods by itself (the ConfigMap comes from a generator, with the hash);</li><li>the port is written only in the base: changing 8080 there changes both. The old <code>app.yaml</code> of each overlay is not used, or holds only a patch.</li></ul>`,
    he: `<p>העבר את החלק המשותף ל-<code>base/app.yaml</code> והשאר ב-overlays רק הבדלים. בונים עם <code>kustomize build overlays/dev</code> ו-<code>overlays/prod</code>. כל אחד נותן Deployment אחד בשם <code>web</code>, Service אחד בשם <code>web</code> ו-ConfigMap אחד.</p>
<table><tr><th></th><th>dev</th><th>prod</th></tr><tr><td>namespace</td><td>web-dev</td><td>web-prod</td></tr><tr><td>replicas</td><td>1</td><td>4</td></tr><tr><td>image tag</td><td>2.2.0-rc1</td><td>2.1.0</td></tr><tr><td>LOG_LEVEL</td><td>debug</td><td>warn</td></tr><tr><td>request ו-limit של הזיכרון</td><td>128Mi</td><td>512Mi</td></tr></table>
<ul><li>לכל אובייקט ולכל Pod יש label של <code>env: dev</code> או <code>env: prod</code>, אבל ה-selectors נשארים בדיוק <code>app: web</code>.</li><li>ערך חדש של <code>LOG_LEVEL</code> מחליף את ה-Pod-ים לבד (ה-ConfigMap מגיע מ-generator, עם ה-hash).</li><li>הפורט כתוב רק ב-base: כשמשנים שם 8080, זה משתנה בשניהם. ב-<code>app.yaml</code> הישן של כל overlay לא משתמשים, או שנשאר בו רק patch.</li></ul>`
  },
  open: "base/app.yaml",
  files: (() => {
    const app = (env, n, tag, log, mem) => `apiVersion: v1
kind: ConfigMap
metadata:
  name: web-config
  namespace: web-${env}
data:
  LOG_LEVEL: ${log}
---
apiVersion: apps/v1
kind: Deployment
metadata:
  name: web
  namespace: web-${env}
spec:
  replicas: ${n}
  selector:
    matchLabels:
      app: web
  template:
    metadata:
      labels:
        app: web
    spec:
      containers:
        - name: web
          image: registry.example.com/web:${tag}
          ports:
            - containerPort: 8080
          envFrom:
            - configMapRef:
                name: web-config
          resources:
            requests:
              cpu: 100m
              memory: ${mem}
            limits:
              memory: ${mem}
---
apiVersion: v1
kind: Service
metadata:
  name: web
  namespace: web-${env}
spec:
  selector:
    app: web
  ports:
    - port: 80
      targetPort: 8080
`;
    return {
      "base/kustomization.yaml": `resources:
  - app.yaml
`,
      "base/app.yaml": `# Move the common Deployment and Service here.
`,
      "overlays/dev/kustomization.yaml": `resources:
  - app.yaml
`,
      "overlays/dev/app.yaml": app("dev", 1, "2.2.0-rc1", "debug", "128Mi"),
      "overlays/prod/kustomization.yaml": `resources:
  - app.yaml
`,
      "overlays/prod/app.yaml": app("prod", 4, "2.1.0", "warn", "512Mi")
    };
  })(),
  preview: { cmd: "kustomize build overlays/prod", run: async (T) => { const r = await T.kustomize("overlays/prod"); return T.errors(r).join("\n") + "\n" + r.text; } },
  checks: (() => {
    const E = { dev: ["web-dev", 1, "2.2.0-rc1", "debug", "128Mi"], prod: ["web-prod", 4, "2.1.0", "warn", "512Mi"] };
    const build = async (T, e, over) => { const r = await T.kustomize("overlays/" + e, over); const er = T.errors(r); if (er.length) T.fail(`overlays/${e}: ${er.slice(0, 3).join("\n")}`); return r; };
    return [
      { t: { en: "Both overlays build and the API server accepts the output", he: "שני ה-overlays נבנים וה-API server מקבל את הפלט" }, run: async (T) => { for (const e in E) { const r = await build(T, e); T.get(r, "Deployment", "web"); T.get(r, "Service", "web"); T.eq(T.all(r).map(o => o.kind).sort(), ["ConfigMap", "Deployment", "Service"], `objects of ${e}`); } } },
      { t: { en: "Each environment has the values of the table", he: "לכל סביבה יש את הערכים מהטבלה" }, run: async (T) => { for (const e in E) { const r = await build(T, e), d = T.get(r, "Deployment", "web"), c = T.container(d, "web"), x = c.resources || {}, cm = T.all(r, "ConfigMap")[0]; T.ok(cm, `${e} has no ConfigMap`); T.eq([...new Set(T.all(r).map(o => o.metadata.namespace))], [E[e][0]], `namespaces of ${e}`); T.eq([d.spec.replicas, c.image, cm.data.LOG_LEVEL, (x.requests || {}).memory, (x.limits || {}).memory], [E[e][1], "registry.example.com/web:" + E[e][2], E[e][3], E[e][4], E[e][4]], `${e}: replicas, image, LOG_LEVEL, memory`); T.eq((x.requests || {}).cpu, "100m", `${e}: CPU request`); } } },
      { t: { en: "The label env is on everything, but not in the selectors", he: "ה-label env נמצא על הכל, אבל לא ב-selectors" }, run: async (T) => { for (const e in E) { const r = await build(T, e), d = T.get(r, "Deployment", "web"); for (const o of T.all(r)) T.ok((o.metadata.labels || {}).env === e, `${e}: ${o.kind} has no label env: ${e}`); T.ok(T.pod(d).metadata.labels.env === e, `${e}: the pods have no label env: ${e}`); T.eq(d.spec.selector.matchLabels, { app: "web" }, `${e}: selector of the Deployment`); T.eq(T.get(r, "Service", "web").spec.selector, { app: "web" }, `${e}: selector of the Service`); } } },
      { t: { en: "The ConfigMap name has a hash, and the pods use that name", he: "בשם של ה-ConfigMap יש hash, וה-Pod-ים משתמשים בשם הזה" }, run: async (T) => { for (const e in E) { const r = await build(T, e), n = T.all(r, "ConfigMap")[0].metadata.name, c = T.container(T.get(r, "Deployment", "web"), "web"); T.ok(/^web-config-[a-z0-9]{10}$/.test(n), `${e}: the ConfigMap is named ${n}; a generator would add a hash to web-config`); const used = (c.envFrom || []).map(x => (x.configMapRef || {}).name).concat((c.env || []).map(x => (((x.valueFrom || {}).configMapKeyRef) || {}).name)).filter(Boolean); T.ok(used.includes(n), `${e}: the container reads ${used.join(", ") || "no ConfigMap"}, not ${n}`); } } },
      { t: { en: "A change in the base reaches both overlays", he: "שינוי ב-base מגיע לשני ה-overlays" }, run: async (T) => { const over = Object.assign({}, T.files); for (const f in over) if (f.startsWith("base/")) over[f] = over[f].replace(/8080/g, "9191"); for (const e in E) { const r = await build(T, e, over), c = T.container(T.get(r, "Deployment", "web"), "web"), s = T.get(r, "Service", "web").spec.ports[0]; const named = (c.ports || []).find(p => p.name === s.targetPort); T.eq([(c.ports || [{}])[0].containerPort, named ? named.containerPort : s.targetPort], [9191, 9191], `${e}, after changing 8080 to 9191 in base: container port, Service target`); } } }
    ];
  })(),
  solution: {
    "base/kustomization.yaml": `resources:
  - app.yaml
`,
    "base/app.yaml": `apiVersion: apps/v1
kind: Deployment
metadata:
  name: web
spec:
  replicas: 1
  selector:
    matchLabels:
      app: web
  template:
    metadata:
      labels:
        app: web
    spec:
      containers:
        - name: web
          image: registry.example.com/web
          ports:
            - containerPort: 8080
          envFrom:
            - configMapRef:
                name: web-config
          resources:
            requests:
              cpu: 100m
              memory: 128Mi
            limits:
              memory: 128Mi
---
apiVersion: v1
kind: Service
metadata:
  name: web
spec:
  selector:
    app: web
  ports:
    - port: 80
      targetPort: 8080
`,
    "overlays/dev/kustomization.yaml": `resources:
  - ../../base
namespace: web-dev
labels:
  - pairs:
      env: dev
    includeTemplates: true
images:
  - name: registry.example.com/web
    newTag: 2.2.0-rc1
configMapGenerator:
  - name: web-config
    literals:
      - LOG_LEVEL=debug
`,
    "overlays/dev/app.yaml": `# Not used: dev has nothing to patch.
`,
    "overlays/prod/kustomization.yaml": `resources:
  - ../../base
namespace: web-prod
labels:
  - pairs:
      env: prod
    includeTemplates: true
images:
  - name: registry.example.com/web
    newTag: 2.1.0
replicas:
  - name: web
    count: 4
configMapGenerator:
  - name: web-config
    literals:
      - LOG_LEVEL=warn
patches:
  - path: app.yaml
`,
    "overlays/prod/app.yaml": `apiVersion: apps/v1
kind: Deployment
metadata:
  name: web
spec:
  template:
    spec:
      containers:
        - name: web
          resources:
            requests:
              memory: 512Mi
            limits:
              memory: 512Mi
`
  },
  hints: [
    { en: `Start with dev. Move its Deployment and Service to the base, without the namespace. Then point the overlay at <code>../../base</code> and build.`, he: `התחל מ-dev. העבר את ה-Deployment ואת ה-Service שלו ל-base, בלי ה-namespace. אחר כך כוון את ה-overlay אל <code>../../base</code> ובנה.` },
    { en: `The ConfigMap leaves the base. Each overlay has a <code>configMapGenerator</code> named <code>web-config</code>, and the base Deployment refers to that short name.`, he: `ה-ConfigMap יוצא מה-base. בכל overlay יש <code>configMapGenerator</code> בשם <code>web-config</code>, וה-Deployment ב-base מפנה לשם הקצר הזה.` },
    { en: `For prod memory, turn <code>overlays/prod/app.yaml</code> into a patch: kind, name, and the container <code>web</code> with only <code>resources</code>. List it under <code>patches</code>, not under <code>resources</code>.`, he: `בשביל הזיכרון של prod, הפוך את <code>overlays/prod/app.yaml</code> ל-patch: ה-kind, השם, וה-container בשם <code>web</code> רק עם <code>resources</code>. רשום אותו תחת <code>patches</code> ולא תחת <code>resources</code>.` }
  ],
  lessons: ["k8s-helm-gitops"],
  after: {
    en: `<ul><li>The old field <code>commonLabels</code> also changes selectors. On a live Deployment the selector is immutable, so the next apply fails. Use <code>labels</code>.</li><li>Every change leaves the old ConfigMap in the cluster. That is good for rollback, since the old ReplicaSet still needs it. Later something has to delete it: Argo CD or Flux with prune on.</li><li>Don't build overlay on overlay on overlay. For an option that only some environments need, use a <code>Component</code>.</li><li>Print the diff before you apply: <code>kubectl diff -k overlays/prod</code>.</li></ul>`,
    he: `<ul><li>השדה הישן <code>commonLabels</code> משנה גם selectors. ב-Deployment חי אי אפשר לשנות את ה-selector, ולכן ה-apply הבא נכשל. השתמש ב-<code>labels</code>.</li><li>כל שינוי משאיר ב-cluster את ה-ConfigMap הישן. זה טוב ל-rollback, כי ה-ReplicaSet הישן עדיין צריך אותו. בסוף משהו צריך למחוק אותו: Argo CD או Flux עם prune.</li><li>אל תבנה overlay על overlay על overlay. בשביל אפשרות שרק חלק מהסביבות צריכות, השתמש ב-<code>Component</code>.</li><li>הדפס את ההבדלים לפני apply: <code>kubectl diff -k overlays/prod</code>.</li></ul>`
  }
},
{
  id: "k8s-ha-spread-hpa-pdb", track: "k8s", level: 4, kind: "fix", minutes: 40,
  title: { en: "Four availability features that block each other", he: "ארבעה מנגנוני זמינות שחוסמים אחד את השני" },
  why: { en: "Checkout has spread rules, anti-affinity, an HPA and a PDB. In the last incident the new pods stayed Pending, the HPA showed <code>&lt;unknown&gt;</code>, and the node drain hung all night.", he: "ל-checkout יש כללי פיזור, anti-affinity, HPA ו-PDB. בתקלה האחרונה ה-Pod-ים החדשים נשארו Pending, ה-HPA הראה <code>&lt;unknown&gt;</code>, וה-drain של ה-node נתקע כל הלילה." },
  learn: {
    en: `<p>Every one of these is a rule that can also say no:</p>
<pre>topologySpreadConstraints:
  - topologyKey: topology.kubernetes.io/region
    maxSkew: 2                           # biggest group minus smallest group
    whenUnsatisfiable: DoNotSchedule     # hard. ScheduleAnyway = only a preference
    labelSelector: { matchLabels: { app: mail } }   # which pods are counted
    matchLabelKeys: [pod-template-hash]  # count each version (ReplicaSet) by itself
    nodeTaintsPolicy: Honor              # ignore nodes whose taints the pod does not tolerate</pre>
<ul><li>Without <code>matchLabelKeys</code> the old and new pods of a rollout are counted together. When the old ones leave, the new ones can stay crooked.</li>
<li>A dead zone still counts as a zone with 0 pods. Its nodes are tainted, but the default <code>nodeTaintsPolicy: Ignore</code> doesn't look at taints. So a hard rule blocks the replacements in the healthy zones.</li>
<li>Required anti-affinity per node allows one pod per node, and no more.</li>
<li>The HPA divides usage by the CPU <b>request</b>. One container without a request, sidecars too, and there is no result. A <code>ContainerResource</code> metric looks at one container only.</li>
<li>A PDB protects crash-looping pods too, unless <code>unhealthyPodEvictionPolicy: AlwaysAllow</code> is set.</li></ul>
<pre>behavior:
  scaleUp:
    stabilizationWindowSeconds: 0
    policies: [{ type: Pods, value: 2, periodSeconds: 30 }]     # at most 2 pods every 30 seconds</pre>`,
    he: `<p>כל אחד מאלה הוא כלל שיכול גם להגיד לא:</p>
<pre>topologySpreadConstraints:
  - topologyKey: topology.kubernetes.io/region
    maxSkew: 2                           # biggest group minus smallest group
    whenUnsatisfiable: DoNotSchedule     # hard. ScheduleAnyway = only a preference
    labelSelector: { matchLabels: { app: mail } }   # which pods are counted
    matchLabelKeys: [pod-template-hash]  # count each version (ReplicaSet) by itself
    nodeTaintsPolicy: Honor              # ignore nodes whose taints the pod does not tolerate</pre>
<ul><li>בלי <code>matchLabelKeys</code> ה-Pod-ים הישנים והחדשים של rollout נספרים יחד. כשהישנים הולכים, החדשים יכולים להישאר לא מאוזנים.</li>
<li>zone שנפל עדיין נספר כ-zone עם 0 Pod-ים. ה-node-ים שלו מקבלים taint, אבל ברירת המחדל <code>nodeTaintsPolicy: Ignore</code> לא מסתכלת על taints. לכן כלל קשיח חוסם את המחליפים גם ב-zones הבריאים.</li>
<li>כלל anti-affinity מסוג required לפי node מרשה Pod אחד לכל node, ולא יותר.</li>
<li>ה-HPA מחלק את השימוש ב-<b>request</b> של ה-CPU. מספיק container אחד בלי request, גם sidecar, ואין תוצאה. מדד מסוג <code>ContainerResource</code> מסתכל על container אחד בלבד.</li>
<li>PDB מגן גם על Pod-ים שקורסים שוב ושוב, אלא אם מוגדר <code>unhealthyPodEvictionPolicy: AlwaysAllow</code>.</li></ul>
<pre>behavior:
  scaleUp:
    stabilizationWindowSeconds: 0
    policies: [{ type: Pods, value: 2, periodSeconds: 30 }]     # at most 2 pods every 30 seconds</pre>`
  },
  task: {
    en: `<p>The cluster has 3 zones with 3 nodes each. Fix <code>checkout.yaml</code> so that all of this is true together:</p><ul>
<li><b>Zones:</b> a hard rule (<code>DoNotSchedule</code>) keeps the zones within 1 pod of each other. It counts each version by itself, and when a zone dies the replacements can start in the other two.</li>
<li><b>Nodes:</b> pods prefer different nodes, but no node rule ever keeps a pod Pending. All 18 pods must fit on 9 nodes.</li>
<li><b>Rollout:</b> never below the wanted number of pods.</li>
<li><b>HPA:</b> 6 to 18 pods, target 60% CPU, and it really can compute the value. The Deployment doesn't set <code>replicas</code>, so a deploy never resets the scale.</li>
<li><b>Scale up:</b> no waiting window, and from 6 pods it can reach 12 within 60 seconds.</li>
<li><b>Scale down:</b> a window of at least 300 seconds, then exactly 1 pod per minute, even at 18 pods.</li>
<li><b>PDB:</b> one pod at a time at any scale. A pod that is not ready never blocks a drain.</li></ul>`,
    he: `<p>ב-cluster יש 3 zones עם 3 nodes בכל אחד. תקן את <code>checkout.yaml</code> כך שכל זה מתקיים יחד:</p><ul>
<li><b>zones:</b> כלל קשיח (<code>DoNotSchedule</code>) שומר על הפרש של Pod אחד לכל היותר בין ה-zones. הוא סופר כל גרסה לבד, וכש-zone נופל המחליפים יכולים לעלות בשניים האחרים.</li>
<li><b>nodes:</b> ה-Pod-ים מעדיפים nodes שונים, אבל אף כלל לפי node לא משאיר Pod במצב Pending. כל 18 ה-Pod-ים חייבים להיכנס ל-9 nodes.</li>
<li><b>rollout:</b> אף פעם לא מתחת למספר ה-Pod-ים הרצוי.</li>
<li><b>HPA:</b> בין 6 ל-18 Pod-ים, יעד של 60% CPU, והוא באמת יכול לחשב את הערך. ה-Deployment לא קובע <code>replicas</code>, כך ש-deploy אף פעם לא מאפס את ה-scale.</li>
<li><b>scale up:</b> בלי חלון המתנה, ומ-6 Pod-ים אפשר להגיע ל-12 בתוך 60 שניות.</li>
<li><b>scale down:</b> חלון של לפחות 300 שניות, ואחריו בדיוק Pod אחד בדקה, גם כשיש 18.</li>
<li><b>PDB:</b> Pod אחד בכל פעם, בכל scale. Pod שלא מוכן אף פעם לא חוסם drain.</li></ul>`
  },
  files: { "checkout.yaml": `apiVersion: apps/v1
kind: Deployment
metadata:
  name: checkout
spec:
  replicas: 6
  selector:
    matchLabels:
      app: checkout
  template:
    metadata:
      labels:
        app: checkout
    spec:
      affinity:
        podAntiAffinity:
          requiredDuringSchedulingIgnoredDuringExecution:
            - topologyKey: kubernetes.io/hostname
              labelSelector:
                matchLabels:
                  app: checkout
      topologySpreadConstraints:
        - topologyKey: topology.kubernetes.io/zone
          maxSkew: 1
          whenUnsatisfiable: DoNotSchedule
          labelSelector:
            matchLabels:
              app.kubernetes.io/name: checkout
      containers:
        - name: checkout
          image: registry.example.com/checkout:7.4.1
          readinessProbe:
            httpGet:
              path: /readyz
              port: 8080
          resources:
            requests:
              cpu: 500m
              memory: 512Mi
            limits:
              memory: 512Mi
        - name: log-agent
          image: registry.example.com/log-agent:2.0.0
          resources:
            limits:
              memory: 64Mi
---
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: checkout
spec:
  scaleTargetRef:
    apiVersion: apps/v1
    kind: Deployment
    name: checkout
  minReplicas: 6
  maxReplicas: 18
  metrics:
    - type: Resource
      resource:
        name: cpu
        target:
          type: Utilization
          averageUtilization: 60
  behavior:
    scaleUp:
      stabilizationWindowSeconds: 120
      policies:
        - type: Pods
          value: 1
          periodSeconds: 60
    scaleDown:
      stabilizationWindowSeconds: 0
---
apiVersion: policy/v1
kind: PodDisruptionBudget
metadata:
  name: checkout
spec:
  minAvailable: 6
  selector:
    matchLabels:
      app: checkout
` },
  checks: (() => {
    const get = async (T) => { const r = await T.k8s(), d = T.get(r, "Deployment", "checkout"); return { r, d, s: T.pod(d).spec, l: T.pod(d).metadata.labels || {} }; };
    const hpa = (T, r) => { const h = T.all(r, "HorizontalPodAutoscaler").find(x => x.spec.scaleTargetRef.kind === "Deployment" && x.spec.scaleTargetRef.name === "checkout"); if (!h) T.fail("no HorizontalPodAutoscaler targets the Deployment checkout"); return h; };
    // how many pods a rule set may add or remove in 60 seconds, starting from n
    const perMinute = (rules, n, dflt) => { const x = rules || {}; if (x.selectPolicy === "Disabled") return 0; const v = (x.policies || dflt).map(p => { let c = n; for (let t = 0; t < Math.max(1, Math.floor(60 / p.periodSeconds)); t++) c += p.type === "Pods" ? p.value : Math.ceil(c * p.value / 100); return p.periodSeconds > 60 ? (c - n) * 60 / p.periodSeconds : c - n; }); return x.selectPolicy === "Min" ? Math.min(...v) : Math.max(...v); };
    return [
      { t: { en: "The API server accepts every object", he: "ה-API server מקבל את כל האובייקטים" }, run: async (T) => { const r = T.valid(await T.k8s()); T.get(r, "Deployment", "checkout"); T.get(r, "PodDisruptionBudget"); hpa(T, r); } },
      { t: { en: "Zones: hard, per version, and a dead zone blocks nothing", he: "zones: כלל קשיח, לכל גרסה לבד, ו-zone שנפל לא חוסם כלום" }, run: async (T) => {
        const { s, l } = await get(T), z = (s.topologySpreadConstraints || []).filter(c => c.topologyKey === "topology.kubernetes.io/zone" && c.whenUnsatisfiable === "DoNotSchedule"); T.ok(z.length, "no topologySpreadConstraint on topology.kubernetes.io/zone with DoNotSchedule");
        for (const c of z) { T.ok(T.matches(c.labelSelector, l), `the zone rule counts pods with ${JSON.stringify(c.labelSelector)}, but these pods have ${JSON.stringify(l)}: it counts 0 everywhere and spreads nothing`); T.eq(c.maxSkew, 1, "maxSkew"); T.ok((c.matchLabelKeys || []).includes("pod-template-hash"), "old and new pods are counted together: matchLabelKeys has no pod-template-hash"); T.ok(c.nodeTaintsPolicy === "Honor", "when a zone dies it still counts as a zone with 0 pods, so replacements stay Pending (nodeTaintsPolicy is not Honor)"); T.ok(!(c.minDomains > 2), `minDomains: ${c.minDomains} blocks the replacements when only two zones are left`); }
        const req = ((s.affinity || {}).podAntiAffinity || {}).requiredDuringSchedulingIgnoredDuringExecution || []; T.ok(!req.some(a => a.topologyKey === "topology.kubernetes.io/zone" && T.matches(a.labelSelector, l)), "required anti-affinity per zone allows only 3 pods"); } },
      { t: { en: "Nodes: a preference that never blocks", he: "nodes: העדפה שאף פעם לא חוסמת" }, run: async (T) => {
        const { s, l } = await get(T), h = "kubernetes.io/hostname", a = (s.affinity || {}).podAntiAffinity || {}, sp = (s.topologySpreadConstraints || []).filter(c => c.topologyKey === h);
        T.ok(!(a.requiredDuringSchedulingIgnoredDuringExecution || []).some(x => x.topologyKey === h && T.matches(x.labelSelector, l)), "required anti-affinity allows one pod per node: 9 fit, the other 9 stay Pending"); T.ok(!sp.some(c => c.whenUnsatisfiable === "DoNotSchedule"), "a hard spread rule per node can keep pods Pending, for example when one node is full");
        T.ok(sp.some(c => T.matches(c.labelSelector, l)) || (a.preferredDuringSchedulingIgnoredDuringExecution || []).some(x => x.podAffinityTerm.topologyKey === h && T.matches(x.podAffinityTerm.labelSelector, l)), "nothing asks the scheduler to prefer different nodes (a rule on kubernetes.io/hostname that matches these pods)"); } },
      { t: { en: "A rollout never goes below the wanted number", he: "rollout אף פעם לא יורד מתחת למספר הרצוי" }, run: async (T) => { const { d } = await get(T), t = d.spec.strategy, u = t.rollingUpdate || {}, up = (v, n) => /%$/.test(v) ? Math.ceil(parseInt(v, 10) * n / 100) : +v, dn = (v, n) => /%$/.test(v) ? Math.floor(parseInt(v, 10) * n / 100) : +v; T.ok(t.type === "RollingUpdate", `strategy is ${t.type}`); for (const n of [6, 18]) { T.ok(dn(u.maxUnavailable, n) === 0, `with ${n} pods, maxUnavailable ${u.maxUnavailable} lets ${dn(u.maxUnavailable, n)} be missing`); T.ok(up(u.maxSurge, n) > 0, "maxSurge must allow an extra pod"); } } },
      { t: { en: "The HPA owns the scale and can compute 60% CPU", he: "ה-HPA שולט ב-scale ויכול לחשב 60% CPU" }, run: async (T) => {
        const { r, s } = await get(T), h = hpa(T, r).spec, raw = r.objects.map(o => o.obj).find(o => o.kind === "Deployment" && o.metadata.name === "checkout"); T.ok(raw.spec.replicas == null, `the Deployment sets replicas: ${raw.spec.replicas}, so every deploy resets the scale`); T.eq([h.minReplicas, h.maxReplicas], [6, 18], "minReplicas, maxReplicas");
        const m = (h.metrics || []).find(x => (x.resource || x.containerResource || {}).name === "cpu"); T.ok(m, "the HPA has no CPU metric"); const x = m.resource || m.containerResource; T.eq(x.target.averageUtilization, 60, "averageUtilization");
        const need = m.containerResource ? s.containers.filter(c => c.name === x.container) : s.containers; T.ok(need.length, `no container named ${x.container}`); if (m.containerResource) T.ok(x.container === "checkout", `the metric watches ${x.container}, not checkout`); const no = need.filter(c => !((c.resources || {}).requests || {}).cpu && !((c.resources || {}).limits || {}).cpu).map(c => c.name); T.ok(!no.length, `no CPU request in ${no.join(", ")}: the HPA can't compute the utilization of the pod`); } },
      { t: { en: "Scale up at once: 6 to 12 pods within a minute", he: "scale up מיידי: מ-6 ל-12 Pod-ים בתוך דקה" }, run: async (T) => { const { r } = await get(T), u = ((hpa(T, r).spec.behavior || {}).scaleUp) || {}, n = perMinute(u, 6, [{ type: "Pods", value: 4, periodSeconds: 15 }, { type: "Percent", value: 100, periodSeconds: 15 }]); T.ok(!u.stabilizationWindowSeconds, `scale up waits ${u.stabilizationWindowSeconds}s`); T.ok(n >= 6, `from 6 pods it can add only ${n} in 60s, want at least 6`); } },
      { t: { en: "Scale down slowly: 1 pod per minute after 5 minutes", he: "scale down לאט: Pod אחד בדקה אחרי 5 דקות" }, run: async (T) => { const { r } = await get(T), w = ((hpa(T, r).spec.behavior || {}).scaleDown) || {}, win = w.stabilizationWindowSeconds == null ? 300 : w.stabilizationWindowSeconds; T.ok(win >= 300, `the scale down window is ${win}s, want at least 300`); if (w.selectPolicy === "Disabled") T.fail("scale down is disabled"); const P = w.policies || [{ type: "Percent", value: 100, periodSeconds: 15 }]; for (const n of [18, 7]) { const v = P.map(p => (p.type === "Pods" ? p.value : Math.ceil(n * p.value / 100)) * Math.max(60 / p.periodSeconds, 0)), k = w.selectPolicy === "Min" ? Math.min(...v) : Math.max(...v); T.ok(k === 1, `with ${n} pods it removes up to ${k} per minute, want 1`); } } },
      { t: { en: "The PDB lets one pod go, at any scale, and unready pods always", he: "ה-PDB משחרר Pod אחד בכל scale, ו-Pod-ים לא מוכנים תמיד" }, run: async (T) => { const { r, l } = await get(T), p = T.get(r, "PodDisruptionBudget").spec; T.ok(T.matches(p.selector, l), "the PDB selector does not match the pods"); T.eq(T.all(r, "PodDisruptionBudget").length, 1, "number of PDBs (a drain fails when two match one pod)"); const num = (v, n) => /%$/.test(v) ? Math.ceil(parseInt(v, 10) * n / 100) : +v; for (const n of [6, 11, 18]) { const free = p.maxUnavailable != null ? num(p.maxUnavailable, n) : n - num(p.minAvailable, n); T.ok(free === 1, `with ${n} pods a drain may take ${free} at once, want 1`); } T.ok(p.unhealthyPodEvictionPolicy === "AlwaysAllow", "a crash-looping pod can block a drain (unhealthyPodEvictionPolicy is not AlwaysAllow)"); } }
    ];
  })(),
  solution: { "checkout.yaml": `apiVersion: apps/v1
kind: Deployment
metadata:
  name: checkout
spec:
  # no replicas: the HPA owns the scale
  strategy:
    rollingUpdate:
      maxUnavailable: 0
      maxSurge: 25%
  selector:
    matchLabels:
      app: checkout
  template:
    metadata:
      labels:
        app: checkout
    spec:
      topologySpreadConstraints:
        - topologyKey: topology.kubernetes.io/zone
          maxSkew: 1
          whenUnsatisfiable: DoNotSchedule
          nodeTaintsPolicy: Honor
          matchLabelKeys:
            - pod-template-hash
          labelSelector:
            matchLabels:
              app: checkout
        - topologyKey: kubernetes.io/hostname
          maxSkew: 1
          whenUnsatisfiable: ScheduleAnyway
          matchLabelKeys:
            - pod-template-hash
          labelSelector:
            matchLabels:
              app: checkout
      containers:
        - name: checkout
          image: registry.example.com/checkout:7.4.1
          readinessProbe:
            httpGet:
              path: /readyz
              port: 8080
          resources:
            requests:
              cpu: 500m
              memory: 512Mi
            limits:
              memory: 512Mi
        - name: log-agent
          image: registry.example.com/log-agent:2.0.0
          resources:
            requests:
              cpu: 20m
              memory: 64Mi
            limits:
              memory: 64Mi
---
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: checkout
spec:
  scaleTargetRef:
    apiVersion: apps/v1
    kind: Deployment
    name: checkout
  minReplicas: 6
  maxReplicas: 18
  metrics:
    - type: ContainerResource
      containerResource:
        name: cpu
        container: checkout
        target:
          type: Utilization
          averageUtilization: 60
  behavior:
    scaleUp:
      stabilizationWindowSeconds: 0
      policies:
        - type: Percent
          value: 100
          periodSeconds: 30
    scaleDown:
      stabilizationWindowSeconds: 300
      policies:
        - type: Pods
          value: 1
          periodSeconds: 60
---
apiVersion: policy/v1
kind: PodDisruptionBudget
metadata:
  name: checkout
spec:
  maxUnavailable: 1
  unhealthyPodEvictionPolicy: AlwaysAllow
  selector:
    matchLabels:
      app: checkout
` },
  hints: [
    { en: `Look at the labels first. The spread rule counts <code>app.kubernetes.io/name</code>, and no pod has that label.`, he: `התחל מה-labels. כלל הפיזור סופר <code>app.kubernetes.io/name</code>, ולאף Pod אין את ה-label הזה.` },
    { en: `Delete the anti-affinity and add a second spread constraint on <code>kubernetes.io/hostname</code> with <code>ScheduleAnyway</code>. The zone rule needs <code>matchLabelKeys</code> and <code>nodeTaintsPolicy: Honor</code>.`, he: `מחק את ה-anti-affinity והוסף spread constraint שני על <code>kubernetes.io/hostname</code> עם <code>ScheduleAnyway</code>. כלל ה-zone צריך <code>matchLabelKeys</code> ו-<code>nodeTaintsPolicy: Honor</code>.` },
    { en: `Scale down: one policy <code>type: Pods, value: 1, periodSeconds: 60</code>. A percentage would remove more at 18 pods. In the PDB, <code>maxUnavailable: 1</code> fits any scale, <code>minAvailable</code> doesn't.`, he: `ב-scale down: כלל אחד, <code>type: Pods, value: 1, periodSeconds: 60</code>. אחוזים היו מורידים יותר כשיש 18. ב-PDB, הערך <code>maxUnavailable: 1</code> מתאים לכל scale, ו-<code>minAvailable</code> לא.` }
  ],
  lessons: ["k8s-scaling-together", "k8s-hpa-deep"],
  after: {
    en: `<ul><li>Removing <code>replicas</code> from a live Deployment is itself a trap. The next client-side <code>kubectl apply</code> sees that you deleted the field and resets it to 1, until the HPA repairs it. Run <code>kubectl apply edit-last-applied</code> and remove the field there first.</li><li>Spread rules work only when a pod is scheduled. A scale down can leave the zones uneven, and nothing moves the running pods back. The descheduler does that.</li><li>A PDB covers only evictions: drains, node upgrades, Karpenter. A dead node, a rollout and <code>kubectl delete pod</code> ignore it.</li><li>With 6 pods in 3 zones, losing a zone takes a third of the capacity at once. A 60% target leaves room: 60 / (2/3) = 90%. A target of 80% would not.</li></ul>`,
    he: `<ul><li>גם מחיקת <code>replicas</code> מ-Deployment חי היא מלכודת. פקודת <code>kubectl apply</code> הבאה (client-side) רואה שמחקת את השדה ומחזירה אותו ל-1, עד שה-HPA מתקן. הרץ קודם <code>kubectl apply edit-last-applied</code> ומחק שם את השדה.</li><li>כללי פיזור עובדים רק בזמן ש-Pod משובץ ל-node. אחרי scale down ה-zones יכולים להישאר לא מאוזנים, ושום דבר לא מזיז Pod-ים שכבר רצים. מי שעושה את זה הוא ה-descheduler.</li><li>PDB מכסה רק evictions: פעולות drain, שדרוג nodes ו-Karpenter. נפילה של node, rollout ו-<code>kubectl delete pod</code> מתעלמים ממנו.</li><li>עם 6 Pod-ים ב-3 zones, נפילה של zone לוקחת שליש מהקיבולת בבת אחת. יעד של 60% משאיר מקום: 60 / (2/3) = 90%. יעד של 80% לא היה משאיר.</li></ul>`
  }
},
{
  id: "k8s-statefulset-quorum", track: "k8s", level: 4, kind: "refactor", minutes: 40,
  title: { en: "A three member quorum store as a StatefulSet", he: "מאגר עם quorum של שלושה, בתור StatefulSet" },
  why: { en: "A key-value store runs as a Deployment with one shared disk. To make it survive a node, it needs three members, each with its own name and its own disk.", he: "מאגר key-value רץ כ-Deployment עם דיסק אחד משותף. כדי שישרוד נפילה של node, הוא צריך שלושה חברים, ולכל אחד שם משלו ודיסק משלו." },
  learn: {
    en: `<p>A StatefulSet gives each pod a fixed number: <code>mq-0</code>, <code>mq-1</code>... With a <b>headless</b> Service each pod also has its own DNS name, <code>mq-0.mq.tools.svc.cluster.local</code>:</p>
<pre>kind: Service
metadata: { name: mq, namespace: tools }
spec:
  clusterIP: None                    # headless: DNS returns the pods, no virtual IP
  publishNotReadyAddresses: true     # also before they are ready
---
kind: StatefulSet
spec:
  serviceName: mq                    # the headless Service, for the DNS names
  podManagementPolicy: OrderedReady  # default: mq-1 waits until mq-0 is Ready. Or Parallel
  updateStrategy:
    rollingUpdate: { partition: 4 }  # only pods with number 4 and up get a new template
  persistentVolumeClaimRetentionPolicy:
    { whenDeleted: Delete, whenScaled: Retain }
  volumeClaimTemplates:              # one PVC per pod: spool-mq-0, spool-mq-1...
    - metadata: { name: spool }
      spec: { accessModes: [ReadWriteOnce], resources: { requests: { storage: 5Gi } } }</pre>
<p>A pod learns its own name from <code>fieldRef: metadata.name</code>. <code>$(VAR)</code> in <code>value</code> works only for a variable written <b>earlier</b> in the list. Otherwise the text stays as it is.</p>
<p>Think about the start: members of a quorum become ready only when they see each other. If each waits for the one before it, nobody becomes ready.</p>`,
    he: `<p>StatefulSet נותן לכל Pod מספר קבוע: <code>mq-0</code>, <code>mq-1</code>... עם Service מסוג <b>headless</b> יש לכל Pod גם שם DNS משלו, <code>mq-0.mq.tools.svc.cluster.local</code>:</p>
<pre>kind: Service
metadata: { name: mq, namespace: tools }
spec:
  clusterIP: None                    # headless: DNS returns the pods, no virtual IP
  publishNotReadyAddresses: true     # also before they are ready
---
kind: StatefulSet
spec:
  serviceName: mq                    # the headless Service, for the DNS names
  podManagementPolicy: OrderedReady  # default: mq-1 waits until mq-0 is Ready. Or Parallel
  updateStrategy:
    rollingUpdate: { partition: 4 }  # only pods with number 4 and up get a new template
  persistentVolumeClaimRetentionPolicy:
    { whenDeleted: Delete, whenScaled: Retain }
  volumeClaimTemplates:              # one PVC per pod: spool-mq-0, spool-mq-1...
    - metadata: { name: spool }
      spec: { accessModes: [ReadWriteOnce], resources: { requests: { storage: 5Gi } } }</pre>
<p>ה-Pod לומד את השם שלו מ-<code>fieldRef: metadata.name</code>. הכתיבה <code>$(VAR)</code> בתוך <code>value</code> עובדת רק למשתנה שכתוב <b>קודם</b> ברשימה. אחרת הטקסט נשאר כמו שהוא.</p>
<p>חשוב על העלייה: חברים ב-quorum מוכנים רק כשהם רואים אחד את השני. אם כל אחד מחכה לקודם, אף אחד לא יהיה מוכן.</p>`
  },
  task: {
    en: `<p>Rewrite <code>kv.yaml</code>. Everything stays in the namespace <code>data</code>, the pods keep the label <code>app: kv</code>, and the container keeps its image, ports and readiness probe.</p><ul>
<li>StatefulSet <code>kv</code>, 3 replicas. The Deployment and the shared PVC are gone. A member is ready only when it sees a quorum, so all three must start <b>together</b>.</li>
<li>Headless Service <code>kv</code> for the members, which finds them even before they are ready. Normal Service <code>kv-client</code> on 2379 for the clients, only ready members.</li>
<li>Env <code>KV_ADVERTISE</code>: the address of this member, for example <code>kv-1.kv.data.svc.cluster.local:2380</code>. Env <code>KV_PEERS</code>: the three addresses in the same form, separated by commas, from 0 to 2.</li>
<li>A disk per member: 20Gi, <code>ReadWriteOnce</code>, storage class <code>fast</code>, at <code>/var/lib/kv</code>.</li>
<li>Deleting the StatefulSet keeps the disks. Scaling down deletes the disk of the removed member, so that it comes back empty.</li>
<li>A change in the template reaches only <code>kv-2</code>, until somebody continues the rollout.</li>
<li>A PodDisruptionBudget <code>kv</code>: a drain never breaks the quorum (2 of 3), and is never blocked when all three are healthy.</li></ul>`,
    he: `<p>כתוב מחדש את <code>kv.yaml</code>. הכל נשאר ב-namespace <code>data</code>, ל-Pod-ים נשאר ה-label <code>app: kv</code>, וה-container שומר על ה-image, הפורטים וה-readiness probe שלו.</p><ul>
<li>StatefulSet בשם <code>kv</code> עם 3 replicas. ה-Deployment וה-PVC המשותף נעלמים. חבר מוכן רק כשהוא רואה quorum, ולכן שלושתם חייבים לעלות <b>יחד</b>.</li>
<li>Service מסוג headless בשם <code>kv</code> בשביל החברים, שמוצא אותם גם לפני שהם מוכנים. Service רגיל בשם <code>kv-client</code> בפורט 2379 בשביל הלקוחות, רק חברים מוכנים.</li>
<li>המשתנה <code>KV_ADVERTISE</code> הוא הכתובת של החבר הזה, למשל <code>kv-1.kv.data.svc.cluster.local:2380</code>. המשתנה <code>KV_PEERS</code> הוא שלוש הכתובות באותה צורה, מופרדות בפסיק, מ-0 עד 2.</li>
<li>דיסק לכל חבר: 20Gi, מסוג <code>ReadWriteOnce</code>, עם storage class בשם <code>fast</code>, ב-<code>/var/lib/kv</code>.</li>
<li>מחיקת ה-StatefulSet משאירה את הדיסקים. scale down מוחק את הדיסק של החבר שהוסר, כדי שיחזור ריק.</li>
<li>שינוי ב-template מגיע רק ל-<code>kv-2</code>, עד שמישהו ממשיך את ה-rollout.</li>
<li>PodDisruptionBudget בשם <code>kv</code>: פעולת drain אף פעם לא שוברת את ה-quorum (2 מתוך 3), ואף פעם לא נחסמת כששלושתם בריאים.</li></ul>`
  },
  files: { "kv.yaml": `apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: kv-data
  namespace: data
spec:
  accessModes: ["ReadWriteOnce"]
  storageClassName: fast
  resources:
    requests:
      storage: 20Gi
---
apiVersion: apps/v1
kind: Deployment
metadata:
  name: kv
  namespace: data
spec:
  replicas: 1
  strategy:
    type: Recreate
  selector:
    matchLabels:
      app: kv
  template:
    metadata:
      labels:
        app: kv
    spec:
      securityContext:
        fsGroup: 10001
      containers:
        - name: kv
          image: registry.example.com/kv:3.6.0
          env:
            - name: KV_ADVERTISE
              value: kv.data.svc.cluster.local:2380
          ports:
            - name: client
              containerPort: 2379
            - name: peer
              containerPort: 2380
          readinessProbe:
            httpGet:
              path: /health
              port: client
          volumeMounts:
            - name: data
              mountPath: /var/lib/kv
      volumes:
        - name: data
          persistentVolumeClaim:
            claimName: kv-data
---
apiVersion: v1
kind: Service
metadata:
  name: kv
  namespace: data
spec:
  selector:
    app: kv
  ports:
    - name: client
      port: 2379
` },
  checks: (() => {
    const errs = (T, r) => T.errors(r);
    const sts = async (T) => { const r = await T.k8s(); return { r, s: T.get(r, "StatefulSet", "kv") }; };
    // the environment of pod number i, as the kubelet builds it
    const env = (c, s, i) => { const out = {}, name = `${s.metadata.name}-${i}`; for (const e of c.env || []) { const f = ((e.valueFrom || {}).fieldRef || {}).fieldPath; out[e.name] = f ? ({ "metadata.name": name, "metadata.namespace": s.metadata.namespace, "metadata.labels['apps.kubernetes.io/pod-index']": String(i), "metadata.labels['statefulset.kubernetes.io/pod-name']": name })[f] || `<${f}>` : String(e.value || "").replace(/\$\((\w+)\)/g, (m, k) => k in out ? out[k] : m); } return out; };
    const addr = (i) => `kv-${i}.kv.data.svc.cluster.local:2380`;
    return [
      { t: { en: "The API server accepts everything, and the Deployment and shared PVC are gone", he: "ה-API server מקבל הכל, וה-Deployment וה-PVC המשותף נעלמו" }, run: async (T) => { const r = await T.k8s(), e = errs(T, r); T.ok(!e.length, e.slice(0, 4).join("\n")); const s = T.get(r, "StatefulSet", "kv"); T.ok(!T.find(r, "Deployment"), "the Deployment is still there"); T.ok(!T.find(r, "PersistentVolumeClaim"), "the shared PVC is still there"); T.eq(s.spec.replicas, 3, "replicas"); const o = T.all(r).filter(x => x.metadata.namespace !== "data" && x.kind !== "Namespace"); T.ok(!o.length, `not in the namespace data: ${o.map(x => x.kind + "/" + x.metadata.name).join(", ")}`); const c = T.container(s, "kv"); T.eq([c.image, c.readinessProbe && c.readinessProbe.httpGet && c.readinessProbe.httpGet.path, (c.ports || []).map(p => p.containerPort).sort()], ["registry.example.com/kv:3.6.0", "/health", [2379, 2380]], "image, readiness path, ports"); T.eq(T.pod(s).metadata.labels.app, "kv", "label app of the pods"); } },
      { t: { en: "The members find each other before they are ready", he: "החברים מוצאים אחד את השני לפני שהם מוכנים" }, run: async (T) => { const { r, s } = await sts(T), v = T.get(r, "Service", "kv").spec, l = T.pod(s).metadata.labels; T.ok(s.spec.serviceName === "kv", `serviceName is ${s.spec.serviceName || "missing"}, so the pods have no DNS names under kv`); T.ok(v.clusterIP === "None", "the Service kv is not headless"); T.ok(v.selector && T.matches({ matchLabels: v.selector }, l), "the Service kv does not select the pods"); T.ok(v.publishNotReadyAddresses === true, "the Service kv hides members that are not ready, so the first quorum can't form"); T.ok(s.spec.podManagementPolicy === "Parallel", `podManagementPolicy is ${s.spec.podManagementPolicy}: kv-1 waits for kv-0, and kv-0 waits for a quorum`); } },
      { t: { en: "Clients reach only ready members", he: "לקוחות מגיעים רק לחברים מוכנים" }, run: async (T) => { const { r, s } = await sts(T), v = T.get(r, "Service", "kv-client").spec, p = v.ports.find(x => x.port === 2379); T.ok(v.clusterIP !== "None" && !v.publishNotReadyAddresses, "kv-client must be a normal Service that hides members that are not ready"); T.ok(v.selector && T.matches({ matchLabels: v.selector }, T.pod(s).metadata.labels), "kv-client does not select the pods"); T.ok(p, "kv-client has no port 2379"); const n = typeof p.targetPort === "string" ? ((T.container(s, "kv").ports || []).find(x => x.name === p.targetPort) || {}).containerPort : p.targetPort; T.eq(n, 2379, "target of port 2379"); } },
      { t: { en: "Each member knows its own address and all the peers", he: "כל חבר יודע את הכתובת שלו ואת כל ה-peers" }, run: async (T) => { const { s } = await sts(T), c = T.container(s, "kv"); for (const i of [0, 1, 2]) { const e = env(c, s, i); T.eq(e.KV_ADVERTISE, addr(i), `KV_ADVERTISE in kv-${i}`); T.eq(e.KV_PEERS, [0, 1, 2].map(addr).join(","), `KV_PEERS in kv-${i}`); } } },
      { t: { en: "A 20Gi disk for every member, kept on delete, removed on scale down", he: "דיסק של 20Gi לכל חבר, נשמר במחיקה ונמחק ב-scale down" }, run: async (T) => { const { s } = await sts(T), m = (T.container(s, "kv").volumeMounts || []).find(x => x.mountPath.replace(/\/$/, "") === "/var/lib/kv"); T.ok(m, "nothing is mounted at /var/lib/kv"); const v = (s.spec.volumeClaimTemplates || []).find(x => x.metadata.name === m.name); T.ok(v, `the volume ${m.name} does not come from volumeClaimTemplates`); T.eq([v.spec.accessModes, v.spec.storageClassName, v.spec.resources.requests.storage], [["ReadWriteOnce"], "fast", "20Gi"], "access mode, storage class, size"); const p = s.spec.persistentVolumeClaimRetentionPolicy || {}; T.eq([p.whenDeleted || "Retain", p.whenScaled || "Retain"], ["Retain", "Delete"], "PVC retention: whenDeleted, whenScaled"); } },
      { t: { en: "A new template reaches only kv-2", he: "template חדש מגיע רק ל-kv-2" }, run: async (T) => { const { s } = await sts(T), u = s.spec.updateStrategy; T.ok(u.type === "RollingUpdate", `updateStrategy is ${u.type}: no pod is updated by itself`); T.eq((u.rollingUpdate || {}).partition || 0, 2, "partition"); } },
      { t: { en: "A drain takes one member, never two", he: "drain לוקח חבר אחד, אף פעם לא שניים" }, run: async (T) => { const { r, s } = await sts(T), p = T.get(r, "PodDisruptionBudget", "kv").spec, num = (v) => /%$/.test(v) ? Math.ceil(parseInt(v, 10) * 3 / 100) : +v; T.ok(T.matches(p.selector, T.pod(s).metadata.labels), "the PDB does not match the pods"); T.eq(p.maxUnavailable != null ? num(p.maxUnavailable) : 3 - num(p.minAvailable), 1, "members that a drain may take at once"); } }
    ];
  })(),
  solution: { "kv.yaml": `apiVersion: v1
kind: Service
metadata:
  name: kv
  namespace: data
spec:
  clusterIP: None
  publishNotReadyAddresses: true
  selector:
    app: kv
  ports:
    - name: client
      port: 2379
    - name: peer
      port: 2380
---
apiVersion: v1
kind: Service
metadata:
  name: kv-client
  namespace: data
spec:
  selector:
    app: kv
  ports:
    - name: client
      port: 2379
      targetPort: client
---
apiVersion: apps/v1
kind: StatefulSet
metadata:
  name: kv
  namespace: data
spec:
  serviceName: kv
  replicas: 3
  podManagementPolicy: Parallel
  updateStrategy:
    rollingUpdate:
      partition: 2
  persistentVolumeClaimRetentionPolicy:
    whenDeleted: Retain
    whenScaled: Delete
  selector:
    matchLabels:
      app: kv
  template:
    metadata:
      labels:
        app: kv
    spec:
      securityContext:
        fsGroup: 10001
      containers:
        - name: kv
          image: registry.example.com/kv:3.6.0
          env:
            - name: POD_NAME
              valueFrom:
                fieldRef:
                  fieldPath: metadata.name
            - name: KV_ADVERTISE
              value: $(POD_NAME).kv.data.svc.cluster.local:2380
            - name: KV_PEERS
              value: kv-0.kv.data.svc.cluster.local:2380,kv-1.kv.data.svc.cluster.local:2380,kv-2.kv.data.svc.cluster.local:2380
          ports:
            - name: client
              containerPort: 2379
            - name: peer
              containerPort: 2380
          readinessProbe:
            httpGet:
              path: /health
              port: client
          volumeMounts:
            - name: data
              mountPath: /var/lib/kv
  volumeClaimTemplates:
    - metadata:
        name: data
      spec:
        accessModes: ["ReadWriteOnce"]
        storageClassName: fast
        resources:
          requests:
            storage: 20Gi
---
apiVersion: policy/v1
kind: PodDisruptionBudget
metadata:
  name: kv
  namespace: data
spec:
  maxUnavailable: 1
  selector:
    matchLabels:
      app: kv
` },
  hints: [
    { en: `Two Services with the same selector. Only the headless one has <code>clusterIP: None</code> and <code>publishNotReadyAddresses: true</code>.`, he: `שני Service-ים עם אותו selector. רק ל-headless יש <code>clusterIP: None</code> ו-<code>publishNotReadyAddresses: true</code>.` },
    { en: `First define <code>POD_NAME</code> with <code>fieldRef</code>, and only after it <code>KV_ADVERTISE</code> with <code>$(POD_NAME)</code>.`, he: `קודם הגדר את <code>POD_NAME</code> עם <code>fieldRef</code>, ורק אחריו את <code>KV_ADVERTISE</code> עם <code>$(POD_NAME)</code>.` },
    { en: `In the StatefulSet: <code>podManagementPolicy: Parallel</code>, <code>partition: 2</code>, <code>whenDeleted: Retain</code>, <code>whenScaled: Delete</code>. Delete the <code>volumes</code> block: the claim template <code>data</code> replaces it.`, he: `ב-StatefulSet: <code>podManagementPolicy: Parallel</code>, <code>partition: 2</code>, <code>whenDeleted: Retain</code>, <code>whenScaled: Delete</code>. מחק את הבלוק <code>volumes</code>: ה-claim template בשם <code>data</code> מחליף אותו.` }
  ],
  lessons: ["k8s-storage"],
  after: {
    en: `<ul><li><code>Parallel</code> changes only creation and scaling. A rolling update still goes one pod at a time, from the highest number down.</li><li>With <code>whenScaled: Delete</code>, scaling to 0 "for the night" deletes every disk. Before you use it, make sure that nobody does that.</li><li>Scaling down does not tell the store that a member left. Remove the member in the store first, or the quorum is still counted out of 3.</li><li>The size in <code>volumeClaimTemplates</code> is usually fixed after creation. To grow: resize each PVC, then <code>kubectl delete sts kv --cascade=orphan</code> and create it again with the new size. The pods keep running.</li></ul>`,
    he: `<ul><li>הערך <code>Parallel</code> משנה רק יצירה ו-scaling. rolling update עדיין הולך Pod אחד בכל פעם, מהמספר הגבוה לנמוך.</li><li>עם <code>whenScaled: Delete</code>, הורדה ל-0 "רק ללילה" מוחקת את כל הדיסקים. לפני שאתה משתמש בזה, ודא שאף אחד לא עושה את זה.</li><li>scale down לא מספר למאגר שחבר עזב. הסר קודם את החבר בתוך המאגר, אחרת ה-quorum עדיין נספר מתוך 3.</li><li>הגודל ב-<code>volumeClaimTemplates</code> בדרך כלל קבוע אחרי היצירה. כדי להגדיל: שנה את הגודל של כל PVC, ואז הרץ <code>kubectl delete sts kv --cascade=orphan</code> וצור אותו מחדש עם הגודל החדש. ה-Pod-ים ממשיכים לרוץ.</li></ul>`
  }
},
{
  id: "k8s-quota-that-lets-deploys-through", track: "k8s", level: 4, kind: "fix", minutes: 40,
  title: { en: "The quota that freezes every deploy", he: "ה-quota שמקפיא כל deploy" },
  why: { en: "The platform team gave team-a a quota. Since then rollouts hang with no error in the Deployment, one app has no pods at all, and another one is suddenly slow.", he: "צוות ה-platform נתן ל-team-a מכסה. מאז rollouts נתקעים בלי שגיאה ב-Deployment, לאפליקציה אחת אין Pod-ים בכלל, ואחרת פתאום איטית." },
  learn: {
    en: `<p>When a pod is created, two things happen in this order:</p><ol>
<li><b>LimitRange</b> fills what a container didn't write: <code>default</code> is the limit, <code>defaultRequest</code> is the request. Then it checks <code>max</code> and <code>min</code>.</li>
<li><b>ResourceQuota</b> adds up the namespace. If a new pod goes over, it is rejected. If the quota counts <code>limits.cpu</code>, every pod <b>must</b> have a CPU limit, or it is rejected too.</li></ol>
<pre>kind: LimitRange
spec:
  limits:
    - type: Container
      default: { ephemeral-storage: 1Gi }          # limit, when none is written
      defaultRequest: { ephemeral-storage: 200Mi } # request, when none is written
      max: { ephemeral-storage: 5Gi }
---
kind: ResourceQuota
spec:
  hard: { requests.ephemeral-storage: 50Gi, count/jobs.batch: "10" }</pre>
<p>What you leave out is filled in for you. A container with a limit and no request gets request = limit. In a LimitRange, a missing <code>default</code> is taken from <code>max</code>, and a missing <code>defaultRequest</code> from <code>default</code>.</p>
<p>A rollout needs room too: at its peak there are <code>replicas + maxSurge</code> pods. The default surge is 25%, rounded up.</p>`,
    he: `<p>כשנוצר Pod, קורים שני דברים בסדר הזה:</p><ol>
<li><b>LimitRange</b> משלים מה שה-container לא כתב: השדה <code>default</code> הוא ה-limit, והשדה <code>defaultRequest</code> הוא ה-request. אחר כך הוא בודק <code>max</code> ו-<code>min</code>.</li>
<li><b>ResourceQuota</b> סוכם את כל ה-namespace. Pod חדש שעובר את הסכום נדחה. אם ה-quota סופר <code>limits.cpu</code>, לכל Pod <b>חייב</b> להיות limit ל-CPU, אחרת גם הוא נדחה.</li></ol>
<pre>kind: LimitRange
spec:
  limits:
    - type: Container
      default: { ephemeral-storage: 1Gi }          # limit, when none is written
      defaultRequest: { ephemeral-storage: 200Mi } # request, when none is written
      max: { ephemeral-storage: 5Gi }
---
kind: ResourceQuota
spec:
  hard: { requests.ephemeral-storage: 50Gi, count/jobs.batch: "10" }</pre>
<p>מה שלא כתבת מושלם בשבילך. container עם limit ובלי request מקבל request ששווה ל-limit. ב-LimitRange, אם חסר <code>default</code> הוא נלקח מ-<code>max</code>, ואם חסר <code>defaultRequest</code> הוא נלקח מ-<code>default</code>.</p>
<p>גם rollout צריך מקום: בשיא שלו יש <code>replicas + maxSurge</code> Pod-ים. ברירת המחדל של ה-surge היא 25%, מעוגל למעלה.</p>`
  },
  task: {
    en: `<p>Fix <code>platform.yaml</code>, and in <code>team.yaml</code> change only the rollout <code>strategy</code> of Deployments. Everything is in the namespace <code>team-a</code>.</p><ul>
<li>The ResourceQuota <code>team-a</code> allows in total: 4 CPU of requests, 8Gi of memory requests, 10Gi of memory limits, 20 pods, and no Service of type LoadBalancer or NodePort.</li>
<li>No container gets a CPU limit, because limits slow the apps down.</li>
<li>A container that writes no resources (like <code>legacy</code>) gets requests of 100m CPU and 128Mi memory, and a memory limit of 256Mi.</li>
<li>A container that asks for a memory limit above 2Gi is rejected.</li>
<li>All three Deployments can roll out <b>at the same time</b> without hitting the quota, and each one has at most 1 pod below its <code>replicas</code>.</li></ul>`,
    he: `<p>תקן את <code>platform.yaml</code>, וב-<code>team.yaml</code> שנה רק את ה-<code>strategy</code> של ה-rollout ב-Deployment-ים. הכל ב-namespace <code>team-a</code>.</p><ul>
<li>ה-ResourceQuota בשם <code>team-a</code> מתיר בסך הכל: 4 CPU של requests, זיכרון של 8Gi ב-requests, זיכרון של 10Gi ב-limits, 20 Pod-ים, ואף Service מסוג LoadBalancer או NodePort.</li>
<li>אף container לא מקבל limit ל-CPU, כי limits מאטים את האפליקציות.</li>
<li>container שלא כותב משאבים (כמו <code>legacy</code>) מקבל requests של 100m CPU ו-128Mi זיכרון, ו-limit של 256Mi לזיכרון.</li>
<li>container שמבקש limit של זיכרון מעל 2Gi נדחה.</li>
<li>שלושת ה-Deployment-ים יכולים לעשות rollout <b>באותו זמן</b> בלי להיתקע ב-quota, ולכל אחד חסר לכל היותר Pod אחד מתוך ה-<code>replicas</code>.</li></ul>`
  },
  files: {
    "platform.yaml": `apiVersion: v1
kind: ResourceQuota
metadata:
  name: team-a
  namespace: team-a
spec:
  hard:
    requests.cpu: "4"
    requests.memory: 8Gi
    limits.cpu: "8"
    limits.memory: 10Gi
    pods: "20"
---
apiVersion: v1
kind: LimitRange
metadata:
  name: defaults
  namespace: team-a
spec:
  limits:
    - type: Container
      default:
        memory: 256Mi
      max:
        cpu: "2"
        memory: 2Gi
`,
    "team.yaml": `apiVersion: apps/v1
kind: Deployment
metadata:
  name: api
  namespace: team-a
spec:
  replicas: 6
  selector:
    matchLabels:
      app: api
  template:
    metadata:
      labels:
        app: api
    spec:
      containers:
        - name: api
          image: registry.example.com/api:2.3.0
          resources:
            requests:
              cpu: 500m
              memory: 512Mi
            limits:
              memory: 512Mi
---
apiVersion: apps/v1
kind: Deployment
metadata:
  name: worker
  namespace: team-a
spec:
  replicas: 2
  selector:
    matchLabels:
      app: worker
  template:
    metadata:
      labels:
        app: worker
    spec:
      containers:
        - name: worker
          image: registry.example.com/worker:2.3.0
          resources:
            requests:
              cpu: 250m
            limits:
              memory: 1Gi
---
apiVersion: apps/v1
kind: Deployment
metadata:
  name: legacy
  namespace: team-a
spec:
  replicas: 1
  selector:
    matchLabels:
      app: legacy
  template:
    metadata:
      labels:
        app: legacy
    spec:
      containers:
        - name: legacy
          image: registry.example.com/legacy:1.0.0
`
  },
  checks: (() => {
    const Q = (v) => { const m = String(v).match(/^([\d.]+)([a-zA-Z]*)$/); return m ? +m[1] * ({ "": 1, m: 1e-3, k: 1e3, M: 1e6, G: 1e9, Ki: 1024, Mi: 1048576, Gi: 1073741824 }[m[2]] || NaN) : NaN; };
    const RES = ["cpu", "memory"];
    // what admission makes of a container: API defaults, then every LimitRange of the namespace
    const admit = (r, T, c) => { const lim = Object.assign({}, (c.resources || {}).limits), req = Object.assign({}, (c.resources || {}).requests), err = []; for (const k in lim) if (req[k] == null) req[k] = lim[k]; const L = T.all(r, "LimitRange").filter(x => x.metadata.namespace === "team-a").flatMap(x => x.spec.limits.filter(y => y.type === "Container")); for (const l of L) { for (const k in l.default || {}) if (lim[k] == null) lim[k] = l.default[k]; for (const k in l.defaultRequest || {}) if (req[k] == null) req[k] = l.defaultRequest[k]; } for (const l of L) { for (const k in l.max || {}) if (lim[k] == null) err.push(`no ${k} limit is specified`); else if (Q(lim[k]) > Q(l.max[k])) err.push(`maximum ${k} usage per Container is ${l.max[k]}, but limit is ${lim[k]}`); for (const k in l.min || {}) if (req[k] == null || Q(req[k]) < Q(l.min[k])) err.push(`minimum ${k} usage per Container is ${l.min[k]}, but request is ${req[k]}`); } for (const k of RES) if (lim[k] != null && Q(req[k]) > Q(lim[k])) err.push(`the ${k} request ${req[k]} is above the limit ${lim[k]}`); return { lim, req, err }; };
    const hard = (r, T) => { const l = T.all(r, "ResourceQuota").filter(q => q.metadata.namespace === "team-a"); T.ok(l.length, "no ResourceQuota in team-a"); const h = {}; for (const q of l) for (const k in q.spec.hard || {}) { const n = RES.includes(k) ? "requests." + k : k === "count/pods" ? "pods" : k; if (h[n] == null || Q(q.spec.hard[k]) < Q(h[n])) h[n] = q.spec.hard[k]; } return h; };
    const roll = (d) => { const n = d.spec.replicas, u = d.spec.strategy.rollingUpdate, pc = (v, f) => /%$/.test(v) ? f(parseInt(v, 10) * n / 100) : +v; if (d.spec.strategy.type !== "RollingUpdate") return { surge: 0, down: n }; const surge = pc(u.maxSurge, Math.ceil), down = pc(u.maxUnavailable, Math.floor); return { surge, down: surge || down ? Math.min(down, n) : 1 }; };
    const APPS = { api: [6, { requests: { cpu: "500m", memory: "512Mi" }, limits: { memory: "512Mi" } }], worker: [2, { requests: { cpu: "250m" }, limits: { memory: "1Gi" } }], legacy: [1, null] };
    return [
      { t: { en: "The API server accepts everything, and the apps are unchanged", he: "ה-API server מקבל הכל, והאפליקציות לא השתנו" }, run: async (T) => { const r = T.valid(await T.k8s()); for (const n in APPS) { const d = T.get(r, "Deployment", n), x = T.container(d, n).resources || {}; T.eq(d.spec.replicas, APPS[n][0], `replicas of ${n}`); T.eq({ requests: x.requests, limits: x.limits }, APPS[n][1] || {}, `resources of ${n}`); T.eq(d.metadata.namespace, "team-a", `namespace of ${n}`); } } },
      { t: { en: "The quota has the agreed numbers, and no Service opens a door", he: "ב-quota יש את המספרים שסוכמו, ואף Service לא פותח דלת החוצה" }, run: async (T) => { const h = hard(await T.k8s(), T), W = { "requests.cpu": "4", "requests.memory": "8Gi", "limits.memory": "10Gi", pods: "20", "services.loadbalancers": "0", "services.nodeports": "0" }; for (const k in W) T.ok(h[k] != null && Q(h[k]) === Q(W[k]), `${k} is ${h[k] == null ? "missing" : h[k]}, want ${W[k]}`); } },
      { t: { en: "No container gets a CPU limit, and the quota doesn't ask for one", he: "אף container לא מקבל limit ל-CPU, וה-quota לא דורש אותו" }, run: async (T) => { const r = await T.k8s(); for (const n in APPS) { const a = admit(r, T, T.container(T.get(r, "Deployment", n), n)); T.ok(a.lim.cpu == null, `${n} gets a CPU limit of ${a.lim.cpu} from the LimitRange (its default comes from max when it is not written)`); T.ok(!a.err.length, `${n} is rejected: ${a.err[0]}`); } const h = hard(r, T); T.ok(h["limits.cpu"] == null, `the quota counts limits.cpu, so every pod without a CPU limit is rejected: must specify limits.cpu`); } },
      { t: { en: "A container that writes nothing gets the agreed defaults", he: "container שלא כותב כלום מקבל את ברירות המחדל שסוכמו" }, run: async (T) => { const a = admit(await T.k8s(), T, {}), v = [a.req.cpu, a.req.memory, a.lim.memory]; T.ok(Q(v[0]) === 0.1 && Q(v[1]) === Q("128Mi") && Q(v[2]) === Q("256Mi"), `it gets CPU request ${v[0] || "none"}, memory request ${v[1] || "none"}, memory limit ${v[2] || "none"}; want 100m, 128Mi, 256Mi`); } },
      { t: { en: "3Gi for one container is rejected, 2Gi is not", he: "container עם 3Gi נדחה, ועם 2Gi לא" }, run: async (T) => { const r = await T.k8s(), big = admit(r, T, { resources: { limits: { memory: "3Gi" } } }), ok = admit(r, T, { resources: { limits: { memory: "2Gi" } } }); T.ok(big.err.length, "a container with a memory limit of 3Gi is accepted"); T.ok(!ok.err.length, `a container with a memory limit of 2Gi is rejected: ${ok.err[0]}`); } },
      { t: { en: "Three rollouts at once fit in the quota", he: "שלושה rollouts יחד נכנסים ב-quota" }, run: async (T) => {
        const r = await T.k8s(), h = hard(r, T), sum = {}, parts = []; for (const n in APPS) { const d = T.get(r, "Deployment", n), a = admit(r, T, T.container(d, n)), x = roll(d), pods = d.spec.replicas + x.surge; T.ok(x.down <= 1, `a rollout of ${n} takes ${x.down} pods down at once, want at most 1`); parts.push(`${n} ${pods} pods`); sum.pods = (sum.pods || 0) + pods; for (const k of RES) { for (const [p, o] of [["requests", a.req], ["limits", a.lim]]) { const key = `${p}.${k}`; if (h[key] == null) continue; T.ok(o[k] != null, `failed quota: team-a: must specify ${key} for: ${n}`); sum[key] = (sum[key] || 0) + pods * Q(o[k]); } } }
        const u = (k, v) => k.endsWith("memory") ? +(v / 1073741824).toFixed(2) + "Gi" : +v.toFixed(3); for (const k in sum) T.ok(h[k] == null || sum[k] <= Q(h[k]) + 1e-9, `at the peak (${parts.join(", ")}) ${k} needs ${u(k, sum[k])}, and the quota is ${h[k]}: the ReplicaSet gets "exceeded quota" and the rollout hangs`); } }
    ];
  })(),
  solution: {
    "platform.yaml": `apiVersion: v1
kind: ResourceQuota
metadata:
  name: team-a
  namespace: team-a
spec:
  hard:
    requests.cpu: "4"
    requests.memory: 8Gi
    limits.memory: 10Gi
    pods: "20"
    services.loadbalancers: "0"
    services.nodeports: "0"
---
apiVersion: v1
kind: LimitRange
metadata:
  name: defaults
  namespace: team-a
spec:
  limits:
    - type: Container
      default:
        memory: 256Mi
      defaultRequest:
        cpu: 100m
        memory: 128Mi
      max:
        memory: 2Gi
`,
    "team.yaml": `apiVersion: apps/v1
kind: Deployment
metadata:
  name: api
  namespace: team-a
spec:
  replicas: 6
  strategy:
    rollingUpdate:
      maxSurge: 0
      maxUnavailable: 1
  selector:
    matchLabels:
      app: api
  template:
    metadata:
      labels:
        app: api
    spec:
      containers:
        - name: api
          image: registry.example.com/api:2.3.0
          resources:
            requests:
              cpu: 500m
              memory: 512Mi
            limits:
              memory: 512Mi
---
apiVersion: apps/v1
kind: Deployment
metadata:
  name: worker
  namespace: team-a
spec:
  replicas: 2
  selector:
    matchLabels:
      app: worker
  template:
    metadata:
      labels:
        app: worker
    spec:
      containers:
        - name: worker
          image: registry.example.com/worker:2.3.0
          resources:
            requests:
              cpu: 250m
            limits:
              memory: 1Gi
---
apiVersion: apps/v1
kind: Deployment
metadata:
  name: legacy
  namespace: team-a
spec:
  replicas: 1
  selector:
    matchLabels:
      app: legacy
  template:
    metadata:
      labels:
        app: legacy
    spec:
      containers:
        - name: legacy
          image: registry.example.com/legacy:1.0.0
`
  },
  hints: [
    { en: `Where does a CPU limit come from when nobody wrote one? Look at <code>max.cpu</code> in the LimitRange, and at what the quota counts.`, he: `מאיפה מגיע limit ל-CPU אם אף אחד לא כתב אותו? הסתכל על <code>max.cpu</code> ב-LimitRange, ועל מה שה-quota סופר.` },
    { en: `Remove <code>limits.cpu</code> and <code>max.cpu</code>. Add <code>defaultRequest</code> for both CPU and memory, or the memory request becomes 256Mi.`, he: `מחק את <code>limits.cpu</code> ואת <code>max.cpu</code>. הוסף <code>defaultRequest</code> גם ל-CPU וגם לזיכרון, אחרת ה-request של הזיכרון יהיה 256Mi.` },
    { en: `Without any surge the three apps need 3.6 CPU. Only 0.4 is left, and one more <code>api</code> pod needs 0.5. So <code>api</code> must go down by one before it goes up: <code>maxSurge: 0</code>, <code>maxUnavailable: 1</code>.`, he: `בלי surge בכלל שלוש האפליקציות צריכות 3.6 CPU. נשאר רק 0.4, ו-Pod נוסף של <code>api</code> צריך 0.5. לכן <code>api</code> חייב לרדת באחד לפני שהוא עולה: <code>maxSurge: 0</code>, <code>maxUnavailable: 1</code>.` }
  ],
  lessons: ["k8s-resources", "flow-tenant-onboarding"],
  after: {
    en: `<ul><li>The Deployment is accepted, and the rejection is hidden one level down. Look for <code>FailedCreate</code> in <code>kubectl describe rs</code>, or for the condition <code>ReplicaFailure</code> on the Deployment.</li><li>A LimitRange changes only new pods. Pods that already run keep what they had, so the problem shows up weeks later, at the next restart.</li><li>A terminating pod still counts until it is really gone. With a long grace period even a rollout without surge waits for it.</li><li>Alert on <code>kube_resourcequota</code> used against hard at 85%. A quota is hit during an incident, when the HPA wants more pods and gets none.</li></ul>`,
    he: `<ul><li>ה-Deployment מתקבל, והדחייה מסתתרת רמה אחת למטה. חפש <code>FailedCreate</code> בפלט של <code>kubectl describe rs</code>, או את ה-condition בשם <code>ReplicaFailure</code> על ה-Deployment.</li><li>LimitRange משנה רק Pod-ים חדשים. Pod-ים שכבר רצים נשארים עם מה שהיה להם, ולכן הבעיה מופיעה שבועות אחר כך, ב-restart הבא.</li><li>Pod שנמצא ב-Terminating עדיין נספר עד שהוא באמת נעלם. עם grace period ארוך, גם rollout בלי surge מחכה לו.</li><li>שים alert על <code>kube_resourcequota</code>, על used מול hard, ב-85%. מכסה נגמרת באמצע תקלה, כשה-HPA רוצה עוד Pod-ים ולא מקבל.</li></ul>`
  }
},
{
  id: "k8s-admission-policy", track: "k8s", level: 4, kind: "write", minutes: 35,
  title: { en: "Write the cluster's rules in CEL, without locking everyone out", he: "לכתוב את חוקי ה-cluster ב-CEL, בלי לנעול את כולם בחוץ" },
  why: { en: "Reviews miss things, so the platform team wants the API server itself to refuse images without a digest. A careless policy also blocks kube-system, or lets init containers through.", he: "ב-review דברים מתפספסים, ולכן צוות ה-platform רוצה שה-API server עצמו יסרב ל-image בלי digest. מדיניות רשלנית חוסמת גם את kube-system, או נותנת ל-initContainers לעבור." },
  learn: {
    en: `<p>A <code>ValidatingAdmissionPolicy</code> holds rules written in CEL that run inside the API server: no webhook to keep alive. It does nothing until a <code>ValidatingAdmissionPolicyBinding</code> says where it applies and what happens on a failure (<code>Deny</code>, <code>Warn</code>, <code>Audit</code>).</p>
<pre>spec:
  failurePolicy: Fail                # an error in the expression also denies
  matchConstraints:
    resourceRules:
      - { apiGroups: ["apps"], apiVersions: ["v1"], operations: ["CREATE", "UPDATE"], resources: ["deployments"] }
  variables:
    - name: labels
      expression: object.spec.template.metadata.?labels.orValue({})
  validations:
    - expression: "'team' in variables.labels"
      messageExpression: "'deployment ' + object.metadata.name + ' has no team label'"</pre>
<p>Reading a field that isn't there is an <b>error</b>, not null. <code>object.spec.?field.orValue([])</code> gives a default instead. Useful list macros: <code>all(x, test)</code>, <code>filter(x, test)</code>, <code>map(x, value)</code>, <code>join(', ')</code>, and <code>+</code> to join two lists. <code>matches('regex')</code> tests a string.</p>`,
    he: `<p>אובייקט מסוג <code>ValidatingAdmissionPolicy</code> מחזיק חוקים שכתובים ב-CEL ורצים בתוך ה-API server, בלי webhook שצריך לתחזק. הוא לא עושה כלום עד ש-<code>ValidatingAdmissionPolicyBinding</code> קובע איפה הוא חל ומה קורה כשחוק נכשל (<code>Deny</code>, <code>Warn</code>, <code>Audit</code>).</p>
<pre>spec:
  failurePolicy: Fail                # an error in the expression also denies
  matchConstraints:
    resourceRules:
      - { apiGroups: ["apps"], apiVersions: ["v1"], operations: ["CREATE", "UPDATE"], resources: ["deployments"] }
  variables:
    - name: labels
      expression: object.spec.template.metadata.?labels.orValue({})
  validations:
    - expression: "'team' in variables.labels"
      messageExpression: "'deployment ' + object.metadata.name + ' has no team label'"</pre>
<p>קריאה של שדה שלא קיים היא <b>שגיאה</b>, לא null. הביטוי <code>object.spec.?field.orValue([])</code> נותן ברירת מחדל במקום. פעולות שימושיות על רשימות: <code>all(x, test)</code>, <code>filter(x, test)</code>, <code>map(x, value)</code>, <code>join(', ')</code>, והסימן <code>+</code> שמחבר שתי רשימות. הפונקציה <code>matches('regex')</code> בודקת מחרוזת.</p>`
  },
  task: {
    en: `<p>Finish <code>policy.yaml</code>: a policy and a binding, both named <code>image-digest</code>, for Pods that are created or updated.</p><ul><li>every image, in <code>containers</code> <b>and</b> <code>initContainers</code>, ends with <code>@sha256:</code> and 64 hex characters;</li><li>a Pod without init containers is judged only by its containers;</li><li>the message names the Pod's bad containers, and only those;</li><li>it denies, except in namespaces labelled <code>policy.example.com/exempt: "true"</code> and in <code>kube-system</code>;</li><li>an error in the policy denies the request.</li></ul>`,
    he: `<p>השלם את <code>policy.yaml</code>: מדיניות ו-binding, שניהם בשם <code>image-digest</code>, עבור Pod-ים שנוצרים או מתעדכנים.</p><ul><li>כל image, ב-<code>containers</code> <b>וגם</b> ב-<code>initContainers</code>, מסתיים ב-<code>@sha256:</code> ואחריו 64 תווי hex.</li><li>Pod בלי init containers נבדק רק לפי ה-containers שלו.</li><li>ההודעה כוללת את השמות של ה-containers הבעייתיים ב-Pod, ורק אותם.</li><li>המדיניות חוסמת, חוץ מב-namespaces עם ה-label <code>policy.example.com/exempt: "true"</code> וב-<code>kube-system</code>.</li><li>שגיאה במדיניות עצמה חוסמת את הבקשה.</li></ul>`
  },
  files: { "policy.yaml": `apiVersion: admissionregistration.k8s.io/v1
kind: ValidatingAdmissionPolicy
metadata:
  name: image-digest
spec:
  failurePolicy: Ignore
  matchConstraints:
    resourceRules:
      - apiGroups: [""]
        apiVersions: ["v1"]
        operations: ["CREATE"]
        resources: ["pods"]
  validations:
    - expression: "object.spec.initContainers.all(c, c.image.contains('@'))"
      message: "use a digest"
---
apiVersion: admissionregistration.k8s.io/v1
kind: ValidatingAdmissionPolicyBinding
metadata:
  name: image-digest
spec:
  policyName: image-digest
  validationActions: [Warn]
` },
  checks: (() => {
    const good = (n) => `registry.example.com/${n}@sha256:${"a1b2c3d4".repeat(8)}`;
    const pod = (cs, init) => ({ apiVersion: "v1", kind: "Pod", metadata: { name: "web", namespace: "shop" }, spec: Object.assign({ containers: cs.map(([name, image]) => ({ name, image })) }, init ? { initContainers: init.map(([name, image]) => ({ name, image })) } : {}) });
    const send = async (T, p, o) => { const r = await T.admit([p], o); if ((r.errors || []).length) T.fail(r.errors.slice(0, 3).join("\n")); return r.objects[0].errors; };
    const pass = async (T, p, what, o) => { const e = await send(T, p, o); if (e.length) T.fail(`${what} was denied; it must be accepted:\n${e.join("\n")}`); };
    const deny = async (T, p, what, o) => { const e = await send(T, p, o); if (!e.length) T.fail(`${what} was accepted; it must be denied`); return e.join("\n"); };
    return [
      { t: { en: "Digests pass, with and without init containers", he: "images עם digest עוברים, עם init containers ובלעדיהם" }, run: async (T) => { await pass(T, pod([["app", good("app")]]), "a Pod with a digest and no initContainers"); await pass(T, pod([["app", good("app")]], [["init", good("init")]]), "a Pod where every image has a digest"); } },
      { t: { en: "Tags and fake digests are denied, in init containers too", he: "tag או digest מזויף נחסמים, גם ב-initContainers" }, run: async (T) => { await deny(T, pod([["app", "registry.example.com/app:1.4"]]), "image app:1.4"); await deny(T, pod([["app", good("app")]], [["init", "busybox"]]), "an init container with image busybox"); await deny(T, pod([["app", "registry.example.com/app@sha256:abc"]]), "image app@sha256:abc (3 characters)"); await deny(T, pod([["app", good("app") + "ff"]]), "a digest of 66 characters"); await deny(T, pod([["app", good("app")], ["side", "side:2"]]), "a second container with a tag"); } },
      { t: { en: "The message names exactly the bad containers", he: "ההודעה כוללת בדיוק את ה-containers הבעייתיים" }, run: async (T) => { const e = await deny(T, pod([["frontend", good("a")], ["sidecar", "side:2"]], [["migrate", "m:1"]]), "a Pod with two bad containers"); const m = e.replace(/^[\s\S]*?denied request: /, ""); for (const n of ["sidecar", "migrate"]) T.ok(m.includes(n), `the message does not name ${n}: ${m}`); T.ok(!m.includes("frontend"), `the message names frontend, which is fine: ${m}`); } },
      { t: { en: "Updates are checked too", he: "גם עדכונים נבדקים" }, run: async (T) => { await deny(T, pod([["app", "app:2"]]), "an UPDATE to image app:2", { operation: "UPDATE", oldObject: pod([["app", good("app")]]) }); } },
      { t: { en: "Exempt namespaces and kube-system are left alone", he: "namespaces פטורים ו-kube-system לא נחסמים" }, run: async (T) => { const p = pod([["app", "app:1"]]); await pass(T, p, "a Pod in a namespace labelled exempt=true", { nsLabels: { "policy.example.com/exempt": "true" } }); await deny(T, p, "a Pod in a namespace labelled exempt=false", { nsLabels: { "policy.example.com/exempt": "false" } }); const k = pod([["app", "app:1"]]); k.metadata.namespace = "kube-system"; await pass(T, k, "a Pod in kube-system"); } },
      { t: { en: "An error in the policy denies the request", he: "שגיאה במדיניות חוסמת את הבקשה" }, run: async (T) => { const p = T.get(T.valid(await T.k8s()), "ValidatingAdmissionPolicy", "image-digest"); T.eq(p.spec.failurePolicy, "Fail", "failurePolicy"); } }
    ];
  })(),
  solution: { "policy.yaml": `apiVersion: admissionregistration.k8s.io/v1
kind: ValidatingAdmissionPolicy
metadata:
  name: image-digest
spec:
  failurePolicy: Fail
  matchConstraints:
    resourceRules:
      - apiGroups: [""]
        apiVersions: ["v1"]
        operations: ["CREATE", "UPDATE"]
        resources: ["pods"]
  variables:
    - name: bad
      expression: >-
        (object.spec.containers + object.spec.?initContainers.orValue([]))
        .filter(c, !c.image.matches('@sha256:[a-f0-9]{64}$'))
        .map(c, c.name)
  validations:
    - expression: "size(variables.bad) == 0"
      messageExpression: "'these containers need an image digest: ' + variables.bad.join(', ')"
---
apiVersion: admissionregistration.k8s.io/v1
kind: ValidatingAdmissionPolicyBinding
metadata:
  name: image-digest
spec:
  policyName: image-digest
  validationActions: [Deny]
  matchResources:
    namespaceSelector:
      matchExpressions:
        - key: policy.example.com/exempt
          operator: NotIn
          values: ["true"]
        - key: kubernetes.io/metadata.name
          operator: NotIn
          values: ["kube-system"]
` },
  hints: [
    { en: `Make one variable with the names of the bad containers. The rule is then "the list is empty", and the message prints the list.`, he: `צור משתנה אחד עם השמות של ה-containers הבעייתיים. החוק הוא אז "הרשימה ריקה", וההודעה מדפיסה את הרשימה.` },
    { en: `<code>object.spec.containers + object.spec.?initContainers.orValue([])</code>, then <code>filter</code>, then <code>map(c, c.name)</code>. End the regex with <code>$</code>.`, he: `התחל מ-<code>object.spec.containers + object.spec.?initContainers.orValue([])</code>, אחר כך <code>filter</code>, ואז <code>map(c, c.name)</code>. סיים את ה-regex ב-<code>$</code>.` },
    { en: `Every namespace has the label <code>kubernetes.io/metadata.name</code>. In the binding use <code>namespaceSelector</code> with <code>NotIn</code>: it also matches namespaces that don't have the key.`, he: `לכל namespace יש label בשם <code>kubernetes.io/metadata.name</code>. ב-binding השתמש ב-<code>namespaceSelector</code> עם <code>NotIn</code>: הוא מתאים גם ל-namespaces שאין להם את המפתח.` }
  ],
  after: {
    en: `<ul><li>Roll out in steps: <code>[Warn, Audit]</code> first, read the audit log, then <code>[Deny]</code>. <code>Deny</code> and <code>Warn</code> can't be used together.</li><li>A rule on Pods shows up as a Deployment that never becomes ready: the ReplicaSet gets the error, not the person who ran <code>kubectl apply</code>. Add a <code>Warn</code> rule for the workload kinds, so the author sees it at once.</li><li>Ephemeral containers from <code>kubectl debug</code> go through the subresource <code>pods/ephemeralcontainers</code>. This policy doesn't see them.</li><li>A digest proves that the image didn't change, not who built it. For that you need signatures, for example cosign with an admission controller that verifies them.</li></ul>`,
    he: `<ul><li>הכנס את זה בשלבים: קודם <code>[Warn, Audit]</code>, קרא את ה-audit log, ורק אז <code>[Deny]</code>. אי אפשר להשתמש ב-<code>Deny</code> וב-<code>Warn</code> יחד.</li><li>חוק על Pod-ים נראה מבחוץ כמו Deployment שאף פעם לא מוכן: את השגיאה מקבל ה-ReplicaSet, לא מי שהריץ <code>kubectl apply</code>. הוסף חוק <code>Warn</code> על סוגי ה-workloads, כדי שמי שכתב את ה-YAML יראה את זה מיד.</li><li>ephemeral containers של <code>kubectl debug</code> עוברים דרך ה-subresource בשם <code>pods/ephemeralcontainers</code>. המדיניות הזאת לא רואה אותם.</li><li>digest מוכיח שה-image לא השתנה, לא מי בנה אותו. בשביל זה צריך חתימות, למשל cosign עם admission controller שמאמת אותן.</li></ul>`
  }
}
);
