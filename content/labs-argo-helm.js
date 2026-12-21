/* Hands-on labs, deeper Helm and GitOps: values precedence, chart dependencies and hooks, Argo Rollouts canary
   with analysis, Argo CD sync waves and hooks, drift and self-heal, ApplicationSets.
   Engine: js/labs-gitops.js (git, helm, argocd, Jobs, Rollouts, ApplicationSets) on top of js/labs-k8s.js.
   Format: CONTENT_SCHEMA.md ("Labs"). Every lab's solution is played by node tools/test-labs.js. */
(function () {
  const I = window.INFRA = window.INFRA || {}; I.labs = I.labs || [];
  const LAB = "/home/dev/lab";
  // did the student run B after A?
  const after = (Q, a, b) => { const h = Q.W.hist, i = h.map(x => a.test(x.cmd)).lastIndexOf(true); return i >= 0 && h.slice(i + 1).some(x => b.test(x.cmd)); };
  const firstAfter = (Q, a, b) => { const h = Q.W.hist, i = h.findIndex(x => a.test(x.cmd)); return i >= 0 && h.slice(i + 1).some(x => b.test(x.cmd)); };
  const Y = (t) => { try { return I.labEngine.yaml.parse(t || "") || {}; } catch (e) { return null; } };
  const get = (o, p) => String(p).split(".").reduce((a, k) => a == null ? undefined : a[k], o);
  // Helm-style merge of values files: later files win, null stays null (Helm then deletes the key)
  const merge = (a, b) => { if (b === null || typeof b !== "object" || Array.isArray(b) || a == null || typeof a !== "object" || Array.isArray(a)) return b === undefined ? a : b; const o = Object.assign({}, a); Object.keys(b).forEach(k => o[k] = merge(a[k], b[k])); return o; };
  const docOf = (r, kind) => r && r.docs ? (r.docs.find(d => d.obj.kind === kind) || {}).obj : null;
  const envOf = (d, name) => ((get(d, "spec.template.spec.containers.0.env") || []).find(e => e.name === name) || {}).value;

  // ======================================================================
  // 1. Helm, Mid: values precedence and templating bugs
  // ======================================================================
  const PAY = LAB + "/payments";
  const payDeploy = `apiVersion: apps/v1
kind: Deployment
metadata:
  name: {{ .Release.Name }}
  labels:
    {{- include "payments.labels" . | nindent 4 }}
spec:
  replicas: {{ .Values.replicaCount }}
  selector:
    matchLabels:
      app.kubernetes.io/name: payments
  template:
    metadata:
      labels:
        {{- include "payments.labels" . | nindent 8 }}
      {{- with .Values.podAnnotations }}
      annotations:
        {{- toYaml . | nindent 8 }}
        app.kubernetes.io/version: {{ .Chart.AppVersion | quote }}
      {{- end }}
    spec:
      containers:
        - name: payments
          image: "{{ .Values.image.repository }}:{{ .Values.image.tag | default .Chart.AppVersion }}"
          ports:
            - containerPort: 8080
          env:
            - name: DB_HOST
              value: {{ required "db.host is required: pass an environment values file (-f values/<env>.yaml)" .Values.db.host | quote }}
            - name: DB_PORT
              value: {{ .Values.db.port | quote }}
          resources:
            {{- toYaml .Values.resources | nindent 12 }}
`;
  const payHelpers = `{{/* labels every object of this chart carries */}}
{{- define "payments.labels" -}}
app.kubernetes.io/name: payments
app.kubernetes.io/instance: {{ .Release.Name }}
app.kubernetes.io/managed-by: {{ .Release.Service }}
{{- end }}
`;
  const payService = `apiVersion: v1
kind: Service
metadata:
  name: {{ .Release.Name }}
  labels:
    {{- include "payments.labels" . | nindent 4 }}
spec:
  selector:
    app.kubernetes.io/name: payments
  ports:
    - name: http
      port: 80
      targetPort: 8080
`;
  const payValues = `# Defaults for every environment. Environment files in ../values/ override these.
replicaCount: 1

image:
  repository: registry.acme.io/payments
  tag: ""            # empty = use the chart's appVersion

db:
  host: ""           # no safe default: every environment must set it
  port: 5432

podAnnotations: {}

resources:
  requests:
    cpu: 100m
    memory: 128Mi
  limits:
    cpu: 500m
    memory: 256Mi
`;
  const payCommon = `# values shared by every environment
replicaCount: 2
podAnnotations:
  prometheus.io/scrape: "true"
  prometheus.io/port: "8080"
`;
  const payProd = `# production
replicaCount: 4
image:
  tag: 1.10
db:
  host: payments-db.prod.internal
`;
  const payDeploySh = `#!/usr/bin/env bash
# Deploys payments to one environment. Usage: ./deploy.sh prod
set -euo pipefail
ENV="\${1:?usage: deploy.sh <env>}"
helm upgrade --install payments ./payments -n payments --create-namespace \\
  -f values/\${ENV}.yaml \\
  -f values/common.yaml
`;
  // values the student's files produce, merged like Helm: chart defaults <- common <- prod
  const payRender = (Q, extra) => { const c = Y(Q.file(LAB + "/values/common.yaml")), p = Y(Q.file(LAB + "/values/prod.yaml")); if (!c || !p) return null; return Q.helm.render(PAY, merge(merge(c, p), extra || {})); };
  const shOrderOK = (Q) => { const t = Q.file(LAB + "/deploy.sh") || "", a = t.indexOf("values/common.yaml"), b = t.indexOf("values/${ENV}.yaml"); return a > 0 && b > 0 && a < b; };
  const payRel = (Q) => Q.helm.deployed("payments", "payments");

  I.labs.push({
    id: "helm-values-templating", topic: "helm", level: 2, icon: "⎈", minutes: 30,
    title: { en: "Helm values: who wins, and why prod got 2 replicas", he: "values של Helm: מי מנצח, ולמה ב-prod קיבלנו 2 replicas" },
    brief: {
      en: "The backend team handed you their <code>payments</code> chart and a <code>deploy.sh</code> before going on holiday. It \"works on staging\". In production it has never been deployed, and a quick look already shows strange things: prod is supposed to run 4 replicas, image <b>1.10</b>, and no CPU limit. Render the chart the way Helm sees it, fix the templates and the values files in the editor, and ship it to the <code>payments</code> namespace with no surprises.",
      he: "צוות ה-backend העביר לך את ה-chart של <code>payments</code> ואת <code>deploy.sh</code> לפני שיצא לחופש. ב-staging זה \"עובד\". ל-production זה עוד לא עלה אף פעם, ומבט קצר כבר מראה דברים מוזרים: ב-prod אמורים לרוץ 4 replicas, image בגרסה <b>1.10</b>, ובלי CPU limit. תרנדר את ה-chart כמו ש-Helm רואה אותו, תתקן את ה-templates ואת קובצי ה-values ב-editor, ותעלה אותו ל-namespace <code>payments</code> בלי הפתעות."
    },
    lessons: ["k8s-helm-deep", "k8s-helm-gitops", "k8s-deployments"],
    commands: ["cat deploy.sh", "helm show values ./payments", "helm template payments ./payments -f values/common.yaml -f values/prod.yaml [| grep -A3 image]", "helm template ... -s templates/deployment.yaml", "helm lint ./payments -f ...", "helm upgrade --install payments ./payments -n payments --create-namespace -f ... -f ...", "helm get values payments -n payments [--all]", "helm get manifest payments -n payments", "helm diff upgrade payments ./payments -n payments -f ... -f ..."],
    view: ["k8s"],
    tips: [
      { en: "<code>helm template . --debug | less</code> prints the rendered YAML even when it is broken, so you can see the line Kubernetes will choke on. Add <code>-s templates/deployment.yaml</code> to render one file only.", he: "<code>helm template . --debug | less</code> מדפיס את ה-YAML המרונדר גם כשהוא שבור, כך שאפשר לראות את השורה ש-Kubernetes ייתקע עליה. הוסף <code>-s templates/deployment.yaml</code> כדי לרנדר קובץ אחד בלבד." },
      { en: "Values precedence, lowest to highest: the chart's <code>values.yaml</code>, then each <code>-f</code> file <b>in order</b>, then <code>--set</code>. The last one wins. Put the generic file first and the environment file last.", he: "סדר העדיפות של values, מהנמוך לגבוה: <code>values.yaml</code> של ה-chart, אחריו כל קובץ <code>-f</code> <b>לפי הסדר</b>, ובסוף <code>--set</code>. האחרון מנצח. שים את הקובץ הכללי ראשון ואת קובץ הסביבה אחרון." },
      { en: "<code>helm get values &lt;release&gt; --all</code> shows the values the release really used (chart defaults + yours). Without <code>--all</code> you only see what you passed.", he: "<code>helm get values &lt;release&gt; --all</code> מראה את ה-values שה-release באמת השתמש בהם (ברירות המחדל של ה-chart ועוד שלך). בלי <code>--all</code> רואים רק את מה שהעברת." },
      { en: "Install the <b>helm-diff</b> plugin (<code>helm plugin install https://github.com/databus23/helm-diff</code>) and run <code>helm diff upgrade</code> before every production upgrade. In CI, <code>--detailed-exitcode</code> returns 2 when there are changes.", he: "תתקין את ה-plugin <b>helm-diff</b> (<code>helm plugin install https://github.com/databus23/helm-diff</code>) ותריץ <code>helm diff upgrade</code> לפני כל upgrade ל-production. ב-CI, <code>--detailed-exitcode</code> מחזיר 2 כשיש שינויים." },
      { en: "Quote anything that looks like a number but isn't one: image tags (<code>\"1.10\"</code>), versions, zip codes. YAML turns <code>1.10</code> into the float <code>1.1</code>.", he: "שים במירכאות כל דבר שנראה כמו מספר אבל הוא לא: tags של images (<code>\"1.10\"</code>), גרסאות, מיקודים. YAML הופך <code>1.10</code> ל-float שערכו <code>1.1</code>." },
      { en: "Ship with <code>helm upgrade --install --atomic --timeout 5m</code>: idempotent (installs the first time, upgrades after), and a failed rollout rolls itself back.", he: "תעשה deploy עם <code>helm upgrade --install --atomic --timeout 5m</code>: זה idempotent (מתקין בפעם הראשונה ומשדרג אחר כך), ו-rollout שנכשל עושה rollback לבד." }
    ],
    setup(W, E) {
      I.labCluster(W, E, { namespaces: [] });
      E.addImage(W, "registry.acme.io/payments", "1.10", { port: 8080, mem: 90, size: 60, env: ["DB_HOST"], paths: { "/": "payments 1.10", "/healthz": "ok" }, logs: ["level=info msg=\"payments $VERSION listening on :8080\" db=$DB_HOST:$DB_PORT"] });
      E.addImage(W, "registry.acme.io/payments", "3.2.0", { port: 8080, mem: 90, size: 60, env: ["DB_HOST"], logs: ["level=info msg=\"payments $VERSION listening on :8080\""] });
      const h = E.host(W), put = (p, t) => { h.fs[p] = t; };
      put(PAY + "/Chart.yaml", "apiVersion: v2\nname: payments\ndescription: Payments API (owned by the backend team)\ntype: application\nversion: 0.4.0\nappVersion: \"3.2.0\"\n");
      put(PAY + "/values.yaml", payValues);
      put(PAY + "/templates/_helpers.tpl", payHelpers);
      put(PAY + "/templates/deployment.yaml", payDeploy);
      put(PAY + "/templates/service.yaml", payService);
      put(LAB + "/values/common.yaml", payCommon);
      put(LAB + "/values/prod.yaml", payProd);
      put(LAB + "/deploy.sh", payDeploySh);
      ["/payments", "/payments/templates", "/values"].forEach(d => h.dirs.push(LAB + d));
    },
    editable: [PAY + "/templates/deployment.yaml", PAY + "/values.yaml", LAB + "/values/prod.yaml", LAB + "/values/common.yaml", LAB + "/deploy.sh"],
    tasks: [
      { id: "read", t: { en: "Get to know what you inherited: read <code>deploy.sh</code> and the chart's default values.", he: "תכיר את מה שקיבלת בירושה: קרא את <code>deploy.sh</code> ואת ה-values של ה-chart כברירת מחדל." },
        why: { en: "<code>helm show values</code> prints the chart's <code>values.yaml</code>: the contract of the chart, every knob it has. <code>deploy.sh</code> tells you how the team really calls Helm, which matters more than any README.", he: "<code>helm show values</code> מדפיס את <code>values.yaml</code> של ה-chart: החוזה של ה-chart, כל הכפתורים שיש בו. <code>deploy.sh</code> מראה איך הצוות באמת קורא ל-Helm, וזה חשוב יותר מכל README." },
        hints: [{ en: "<code>cat deploy.sh</code>", he: "<code>cat deploy.sh</code>" }, { en: "<code>helm show values ./payments</code> (or <code>cat payments/values.yaml</code>)", he: "<code>helm show values ./payments</code> (או <code>cat payments/values.yaml</code>)" }],
        check: (Q) => Q.ran(/^(cat|less|nano|vi|vim|code|edit)\s+(\.\/)?deploy\.sh/) && Q.ran(/^helm (show|inspect) values\s+\.?\/?payments|^cat\s+\S*payments\/values\.yaml/) },
      { id: "bare", t: { en: "Render the chart with no environment file at all: <code>helm template payments ./payments</code>. Why does it refuse?", he: "תרנדר את ה-chart בלי שום קובץ סביבה: <code>helm template payments ./payments</code>. למה הוא מסרב?" },
        why: { en: "<code>required</code> stops the render when a value is empty. The chart author decided that a payments service with no database host must not render at all, rather than start and crash at 3 AM. A good chart fails at <b>template time</b>, in CI, with a message that says what to do.", he: "<code>required</code> עוצר את הרינדור כשערך ריק. מי שכתב את ה-chart החליט ששירות payments בלי host של database לא יתרנדר בכלל, במקום לעלות ולקרוס ב-3 בלילה. chart טוב נכשל <b>בזמן ה-template</b>, ב-CI, עם הודעה שאומרת מה לעשות." },
        hints: [{ en: "Copy the command from the task.", he: "העתק את הפקודה מהמשימה." }],
        check: (Q) => Q.ran(/^helm template\s+payments\s+\.?\/?payments\s*$/) },
      { id: "nilptr", t: { en: "Now render it the way production will: <code>-f values/common.yaml -f values/prod.yaml</code>. Read the error, find the line in <code>payments/templates/deployment.yaml</code>, fix it in the editor and render again until you get YAML.", he: "עכשיו תרנדר כמו ש-production ירנדר: <code>-f values/common.yaml -f values/prod.yaml</code>. קרא את השגיאה, מצא את השורה ב-<code>payments/templates/deployment.yaml</code>, תקן אותה ב-editor ותרנדר שוב עד שיוצא YAML." },
        why: { en: "Inside <code>{{- with .Values.podAnnotations }}</code> the dot <b>is</b> the annotations map, so <code>.Chart</code> means \"the key Chart inside podAnnotations\": nil. <code>$</code> always points at the root context, so <code>$.Chart.AppVersion</code> works anywhere. Staging never hit it because staging has no podAnnotations: the <code>with</code> block never ran.", he: "בתוך <code>{{- with .Values.podAnnotations }}</code> הנקודה <b>היא</b> ה-map של ה-annotations, אז <code>.Chart</code> אומר \"המפתח Chart בתוך podAnnotations\": כלומר nil. <code>$</code> תמיד מצביע על ה-context הראשי, ולכן <code>$.Chart.AppVersion</code> עובד בכל מקום. ב-staging זה לא קרה כי שם אין podAnnotations: הבלוק של <code>with</code> אף פעם לא רץ." },
        hints: [{ en: "The error says <code>nil pointer evaluating interface {}.AppVersion</code>. Which object is <code>.</code> inside a <code>with</code> block?", he: "השגיאה אומרת <code>nil pointer evaluating interface {}.AppVersion</code>. מה זה <code>.</code> בתוך בלוק של <code>with</code>?" }, { en: "Open <code>payments/templates/deployment.yaml</code> in the editor and change <code>.Chart.AppVersion</code> inside the <code>with</code> block to <code>$.Chart.AppVersion</code>. Save.", he: "פתח את <code>payments/templates/deployment.yaml</code> ב-editor ושנה את <code>.Chart.AppVersion</code> שבתוך הבלוק של <code>with</code> ל-<code>$.Chart.AppVersion</code>. שמור." }, { en: "<code>helm template payments ./payments -f values/common.yaml -f values/prod.yaml</code>", he: "<code>helm template payments ./payments -f values/common.yaml -f values/prod.yaml</code>" }],
        check: (Q) => { const r = payRender(Q); return !!r && !r.err && after(Q, /^#write .*templates\/deployment\.yaml/, /^helm template\b.*-f\s+\S*prod\.yaml/); } },
      { id: "order", t: { en: "Prod must run <b>4</b> replicas. Render with the files in the order <code>deploy.sh</code> uses, and grep for <code>replicas</code>. Then fix the order in <code>deploy.sh</code>.", he: "ב-prod צריכים לרוץ <b>4</b> replicas. תרנדר עם הקבצים בסדר ש-<code>deploy.sh</code> משתמש בו, ותעשה grep ל-<code>replicas</code>. אחר כך תקן את הסדר ב-<code>deploy.sh</code>." },
        why: { en: "With <code>-f values/prod.yaml -f values/common.yaml</code>, common is applied <b>last</b>, so its <code>replicaCount: 2</code> overrides prod's 4. Nothing fails: prod just quietly runs at half capacity until the first traffic peak. Rule: generic first, specific last.", he: "עם <code>-f values/prod.yaml -f values/common.yaml</code>, הקובץ common מוחל <b>אחרון</b>, אז ה-<code>replicaCount: 2</code> שלו דורס את ה-4 של prod. שום דבר לא נכשל: prod פשוט רץ בשקט בחצי מהקיבולת עד שיא התעבורה הראשון. הכלל: הכללי ראשון, הספציפי אחרון." },
        hints: [{ en: "<code>helm template payments ./payments -f values/prod.yaml -f values/common.yaml | grep replicas</code>", he: "<code>helm template payments ./payments -f values/prod.yaml -f values/common.yaml | grep replicas</code>" }, { en: "In <code>deploy.sh</code>, swap the two <code>-f</code> lines so <code>values/common.yaml</code> comes first and <code>values/${ENV}.yaml</code> last. Save.", he: "ב-<code>deploy.sh</code>, תחליף בין שתי שורות ה-<code>-f</code> כך ש-<code>values/common.yaml</code> יבוא ראשון ו-<code>values/${ENV}.yaml</code> אחרון. שמור." }],
        check: (Q) => Q.ran(/^helm template\b.*\|\s*grep\b.*replica/) && shOrderOK(Q) },
      { id: "float", t: { en: "Check the image prod would run: grep the rendered output for <code>image:</code>. It should be <code>payments:1.10</code>. Fix <code>values/prod.yaml</code> so it is.", he: "תבדוק איזה image ירוץ ב-prod: תעשה grep לפלט המרונדר על <code>image:</code>. הוא צריך להיות <code>payments:1.10</code>. תקן את <code>values/prod.yaml</code> כך שזה יהיה נכון." },
        why: { en: "YAML reads <code>tag: 1.10</code> as the number 1.1, and Helm prints <code>payments:1.1</code>: a different image, or one that doesn't exist. Quoting makes it a string. The same trap hits <code>version: 1.20</code>, <code>port: \"08080\"</code> and the famous Norway problem (<code>NO</code> becomes false in old YAML).", he: "YAML קורא את <code>tag: 1.10</code> כמספר 1.1, ו-Helm מדפיס <code>payments:1.1</code>: image אחר, או כזה שלא קיים בכלל. מירכאות הופכות אותו ל-string. אותה מלכודת תופסת <code>version: 1.20</code>, <code>port: \"08080\"</code> ואת בעיית נורווגיה המפורסמת (<code>NO</code> הופך ל-false ב-YAML ישן)." },
        hints: [{ en: "<code>helm template payments ./payments -f values/common.yaml -f values/prod.yaml | grep image:</code>", he: "<code>helm template payments ./payments -f values/common.yaml -f values/prod.yaml | grep image:</code>" }, { en: "In <code>values/prod.yaml</code> write <code>tag: \"1.10\"</code> (with quotes).", he: "ב-<code>values/prod.yaml</code> תכתוב <code>tag: \"1.10\"</code> (עם מירכאות)." }],
        check: (Q) => { const p = Y(Q.file(LAB + "/values/prod.yaml")); return !!p && get(p, "image.tag") === "1.10" && Q.ran(/^helm template\b.*\|\s*grep\b.*image/); } },
      { id: "nocpu", t: { en: "The platform team's rule: <b>no CPU limit</b> in prod (it causes throttling), keep the memory limit. Do it in <code>values/prod.yaml</code> only, without touching the chart, and render <code>templates/deployment.yaml</code> alone to check.", he: "הכלל של צוות הפלטפורמה: <b>בלי CPU limit</b> ב-prod (הוא גורם ל-throttling), ולהשאיר את ה-memory limit. תעשה את זה רק ב-<code>values/prod.yaml</code>, בלי לגעת ב-chart, ותרנדר רק את <code>templates/deployment.yaml</code> כדי לבדוק." },
        why: { en: "Setting a key to <code>null</code> in a values file <b>deletes</b> it from the chart's defaults. That is the only way to remove a default from outside the chart; an empty string or <code>{}</code> would leave <code>cpu: \"\"</code> or keep the default.", he: "כשקובעים מפתח ל-<code>null</code> בקובץ values, הוא <b>נמחק</b> מברירות המחדל של ה-chart. זו הדרך היחידה להסיר ברירת מחדל מבחוץ; string ריק או <code>{}</code> ישאירו <code>cpu: \"\"</code> או את ברירת המחדל." },
        hints: [{ en: "Add to <code>values/prod.yaml</code>:<pre>resources:\n  limits:\n    cpu: null</pre>", he: "הוסף ל-<code>values/prod.yaml</code>:<pre>resources:\n  limits:\n    cpu: null</pre>" }, { en: "<code>helm template payments ./payments -f values/common.yaml -f values/prod.yaml -s templates/deployment.yaml</code>", he: "<code>helm template payments ./payments -f values/common.yaml -f values/prod.yaml -s templates/deployment.yaml</code>" }],
        check: (Q) => { const r = payRender(Q), d = docOf(r, "Deployment"), res = get(d, "spec.template.spec.containers.0.resources") || {}; return !!d && !(res.limits || {}).cpu && (res.limits || {}).memory === "256Mi" && (res.requests || {}).cpu === "100m" && Q.ran(/^helm template\b.*(-s|--show-only)[ =]\S*deployment\.yaml/); } },
      { id: "lint", t: { en: "Lint the chart with the production values before you ship.", he: "תריץ lint על ה-chart עם ה-values של production לפני שאתה מעלה." },
        why: { en: "<code>helm lint</code> renders with the values you give it and checks the result: broken YAML, missing required values, deprecated APIs. Without <code>-f</code> it lints the defaults, which here fail on <code>db.host</code>. Run it in CI with each environment's files.", he: "<code>helm lint</code> מרנדר עם ה-values שנתת לו ובודק את התוצאה: YAML שבור, values חובה שחסרים, APIs ישנים. בלי <code>-f</code> הוא בודק את ברירות המחדל, שכאן נכשלות על <code>db.host</code>. תריץ אותו ב-CI עם הקבצים של כל סביבה." },
        hints: [{ en: "<code>helm lint ./payments -f values/common.yaml -f values/prod.yaml</code>", he: "<code>helm lint ./payments -f values/common.yaml -f values/prod.yaml</code>" }],
        check: (Q) => Q.ran(/^helm lint\b.*-f\s+\S*common\.yaml.*-f\s+\S*prod\.yaml/) },
      { id: "ship", t: { en: "Ship it: run the command <code>deploy.sh</code> now runs for prod (common first, prod last) and wait until 4 pods are ready.", he: "תעלה: תריץ את הפקודה ש-<code>deploy.sh</code> מריץ עכשיו בשביל prod (common ראשון, prod אחרון) וחכה ש-4 Pod-ים יהיו ready." },
        why: { en: "<code>upgrade --install</code> is idempotent: the same command creates the release the first time and upgrades it every time after, which is what you want in a pipeline. <code>--create-namespace</code> covers the first run.", he: "<code>upgrade --install</code> הוא idempotent: אותה פקודה יוצרת את ה-release בפעם הראשונה ומשדרגת אותו בכל פעם אחרי זה, וזה בדיוק מה שרוצים ב-pipeline. <code>--create-namespace</code> מכסה את הריצה הראשונה." },
        hints: [{ en: "There is no bash here, so type the Helm line from the script yourself, with <code>prod</code> in place of <code>${ENV}</code>.", he: "אין כאן bash, אז תקליד בעצמך את שורת ה-Helm מהסקריפט, עם <code>prod</code> במקום <code>${ENV}</code>." }, { en: "<code>helm upgrade --install payments ./payments -n payments --create-namespace -f values/common.yaml -f values/prod.yaml --wait</code>, then <code>kubectl get pods -n payments</code>", he: "<code>helm upgrade --install payments ./payments -n payments --create-namespace -f values/common.yaml -f values/prod.yaml --wait</code>, ואז <code>kubectl get pods -n payments</code>" }],
        check: (Q) => { const r = payRel(Q), d = Q.k.get("Deployment", "payments", "payments"); return !!r && !!d && d.spec.replicas === 4 && /:1\.10$/.test(Q.k.image("payments", "payments") || "") && Q.k.deployReady("payments", "payments"); } },
      { id: "inspect", t: { en: "Ask Helm what it actually deployed: the values you passed, the full computed values, and the image line of the stored manifest.", he: "תשאל את Helm מה הוא באמת העלה: את ה-values שהעברת, את כל ה-values המחושבים, ואת שורת ה-image מה-manifest השמור." },
        why: { en: "Helm stores every revision in a Secret in the release namespace (<code>sh.helm.release.v1.payments.v1</code>): values, manifest, notes. <code>get values</code> shows only your overrides; <code>--all</code> adds the chart defaults; <code>get manifest</code> is exactly what was sent to the API server. During an incident this beats guessing from Git.", he: "Helm שומר כל revision ב-Secret ב-namespace של ה-release (<code>sh.helm.release.v1.payments.v1</code>): values, manifest, notes. <code>get values</code> מראה רק את מה שדרסת; <code>--all</code> מוסיף את ברירות המחדל של ה-chart; <code>get manifest</code> הוא בדיוק מה שנשלח ל-API server. בזמן תקלה זה עדיף על לנחש מ-Git." },
        hints: [{ en: "<code>helm get values payments -n payments</code> and the same with <code>--all</code>", he: "<code>helm get values payments -n payments</code>, ואותו דבר עם <code>--all</code>" }, { en: "<code>helm get manifest payments -n payments | grep image</code>", he: "<code>helm get manifest payments -n payments | grep image</code>" }],
        check: (Q) => Q.ran(/^helm get values payments\b(?!.*(--all|\s-a\b))/) && Q.ran(/^helm get values payments\b.*(--all|\s-a\b)/) && Q.ran(/^helm get manifest payments\b/) },
      { id: "teammate", t: { en: "A teammate wants to try image 1.11 and runs <code>helm upgrade payments ./payments -n payments --set image.tag=1.11</code>. Run it yourself. What happens, and what is still running?", he: "חבר לצוות רוצה לנסות image בגרסה 1.11 ומריץ <code>helm upgrade payments ./payments -n payments --set image.tag=1.11</code>. תריץ את זה בעצמך. מה קורה, ומה עדיין רץ?" },
        why: { en: "When you pass any value flag, Helm 3 does <b>not</b> reuse the previous values: it starts again from the chart defaults plus your <code>--set</code>. Prod's files are gone, <code>db.host</code> is empty, and <code>required</code> stops the upgrade before anything changes. Without that guard this would have shipped 2 replicas with no database.", he: "כשמעבירים דגל values כלשהו, Helm 3 <b>לא</b> משתמש שוב ב-values הקודמים: הוא מתחיל מחדש מברירות המחדל של ה-chart ועוד ה-<code>--set</code> שלך. הקבצים של prod נעלמו, <code>db.host</code> ריק, ו-<code>required</code> עוצר את ה-upgrade לפני שמשהו משתנה. בלי השמירה הזאת זה היה עולה עם 2 replicas ובלי database." },
        hints: [{ en: "Copy the command, then <code>helm history payments -n payments</code>.", he: "העתק את הפקודה, ואז <code>helm history payments -n payments</code>." }],
        check: (Q) => Q.ran(/^helm upgrade payments\b.*--set\s+image\.tag=1\.11/) && /:1\.10$/.test(Q.k.image("payments", "payments") || "") },
      { id: "diff", t: { en: "The backend team asks for prod to talk to PgBouncer: <code>db.port: 6432</code>. Change <code>values/prod.yaml</code>, preview the change with <code>helm diff upgrade</code> (same files as the deploy), then upgrade.", he: "צוות ה-backend מבקש ש-prod ידבר עם PgBouncer: <code>db.port: 6432</code>. תשנה את <code>values/prod.yaml</code>, תראה מראש את השינוי עם <code>helm diff upgrade</code> (אותם קבצים כמו ב-deploy), ואז תעשה upgrade." },
        why: { en: "The diff shows one changed line, <code>DB_PORT</code>, in one object. That is the review you want before touching prod: if the diff shows 40 lines when you expected 1, stop. The env var change changes the pod template, so the Deployment rolls its pods.", he: "ה-diff מראה שורה אחת שהשתנתה, <code>DB_PORT</code>, באובייקט אחד. זה ה-review שרוצים לפני שנוגעים ב-prod: אם ה-diff מראה 40 שורות כשציפית לשורה אחת, תעצור. שינוי משתנה הסביבה משנה את ה-pod template, אז ה-Deployment מחליף את ה-Pod-ים שלו." },
        hints: [{ en: "In <code>values/prod.yaml</code> add <code>port: 6432</code> under <code>db:</code>.", he: "ב-<code>values/prod.yaml</code> תוסיף <code>port: 6432</code> מתחת ל-<code>db:</code>." }, { en: "<code>helm diff upgrade payments ./payments -n payments -f values/common.yaml -f values/prod.yaml</code>", he: "<code>helm diff upgrade payments ./payments -n payments -f values/common.yaml -f values/prod.yaml</code>" }, { en: "Then the same with <code>helm upgrade</code> instead of <code>helm diff upgrade</code>.", he: "ואז אותו דבר עם <code>helm upgrade</code> במקום <code>helm diff upgrade</code>." }],
        check: (Q) => { const r = payRel(Q), d = r && (r.objs || []).find(o => o.kind === "Deployment"); return !!d && envOf(d, "DB_PORT") === "6432" && firstAfter(Q, /^helm diff upgrade payments\b/, /^helm upgrade\b.*payments\b/) && r.revision >= 2; } },
      { id: "habit", t: { en: "Decide how the team should avoid the trap from the teammate's command.", he: "החלט איך הצוות צריך להימנע מהמלכודת של הפקודה של החבר לצוות." },
        ask: {
          q: { en: "What is the safest habit for production upgrades of this chart?", he: "מה ההרגל הכי בטוח ל-upgrades של ה-chart הזה ב-production?" },
          options: [
            { en: "Always pass --reuse-values, so nobody has to remember the files", he: "תמיד להעביר <code>--reuse-values</code>, כדי שאף אחד לא יצטרך לזכור את הקבצים" },
            { en: "Always pass the full set of values files (common, then the environment), from Git, through one script or pipeline; use --set only for things like the image tag, on top of the files", he: "תמיד להעביר את כל קובצי ה-values (common, ואז הסביבה), מ-Git, דרך סקריפט או pipeline אחד; להשתמש ב-<code>--set</code> רק לדברים כמו tag של image, מעל הקבצים" },
            { en: "Put every value in the chart's values.yaml so no files are needed", he: "לשים את כל הערכים ב-values.yaml של ה-chart כדי שלא יהיה צורך בקבצים" }
          ],
          answer: 1,
          why: [{ en: "--reuse-values also reuses the <b>old chart's</b> defaults, so a new chart version's defaults never arrive, and you can no longer tell from Git what is deployed.", he: "<code>--reuse-values</code> משתמש גם בברירות המחדל של ה-<b>chart הישן</b>, אז ברירות מחדל של גרסת chart חדשה אף פעם לא מגיעות, וכבר אי אפשר לדעת מ-Git מה רץ." }, null, { en: "Then dev, staging and prod share one values file, and the chart can't be reused for another service or environment.", he: "אז dev, staging ו-prod חולקים קובץ values אחד, ואי אפשר להשתמש ב-chart לשירות או לסביבה אחרים." }],
          explain: { en: "Right. The release should be a pure function of Git: chart + ordered values files (+ a tag). Then any upgrade is reproducible, reviewable and diffable, and a GitOps tool can take over later with the same files.", he: "נכון. ה-release צריך להיות פונקציה טהורה של Git: chart ועוד קובצי values בסדר קבוע (ועוד tag). כך כל upgrade ניתן לשחזור, ל-review ול-diff, ובהמשך כלי GitOps יכול לקחת את זה עם אותם קבצים." }
        },
        hints: [{ en: "Which option makes the deployed state reproducible from Git alone?", he: "איזו אפשרות מאפשרת לשחזר את המצב שרץ מתוך Git בלבד?" }] }
    ],
    debrief: {
      en: "You debugged Helm the way it actually breaks in production: not syntax, but <b>context and precedence</b>. A <code>with</code> block changed what <code>.</code> means, the order of <code>-f</code> files silently halved prod, YAML turned <code>1.10</code> into <code>1.1</code>, and <code>null</code> removed a default from outside the chart. Then you shipped idempotently, read the release back from Helm's own storage, and previewed a change with <code>helm diff</code>. Habit to keep: render, grep, diff, then upgrade.",
      he: "דיבגת את Helm כמו שהוא באמת נשבר ב-production: לא תחביר, אלא <b>context וסדר עדיפויות</b>. בלוק <code>with</code> שינה את המשמעות של <code>.</code>, הסדר של קובצי <code>-f</code> חתך בשקט את prod בחצי, YAML הפך את <code>1.10</code> ל-<code>1.1</code>, ו-<code>null</code> הסיר ברירת מחדל מבחוץ ל-chart. אחר כך העלית בצורה idempotent, קראת את ה-release מהאחסון של Helm עצמו, וראית שינוי מראש עם <code>helm diff</code>. ההרגל שכדאי לשמור: render, grep, diff, ורק אז upgrade."
    },
    followups: [
      { level: 1, q: { en: "In what order does Helm merge values, and who wins?", he: "באיזה סדר Helm ממזג values, ומי מנצח?" }, a: { en: "Chart values.yaml (and subchart defaults), then each -f/--values file left to right, then --set / --set-string / --set-file in order. Later wins. Maps are merged key by key, lists are replaced whole, and null deletes a key.", he: "קודם values.yaml של ה-chart (וברירות המחדל של subcharts), אחר כך כל קובץ <code>-f</code>/<code>--values</code> משמאל לימין, ואז <code>--set</code> / <code>--set-string</code> / <code>--set-file</code> לפי הסדר. המאוחר מנצח. maps ממוזגים מפתח אחרי מפתח, רשימות מוחלפות בשלמותן, ו-null מוחק מפתח." } },
      { level: 2, q: { en: "Why use $ inside range or with blocks?", he: "למה להשתמש ב-$ בתוך בלוקים של range או with?" }, a: { en: "with and range rebind the dot to the current item. $ is set once to the root context ({Values, Release, Chart, Capabilities...}) when the template starts, so $.Release.Name or $.Values.x reach the top from any depth. The same applies inside named templates: pass the root with include \"x\" $ or a dict.", he: "<code>with</code> ו-<code>range</code> קושרים את הנקודה לפריט הנוכחי. <code>$</code> נקבע פעם אחת ל-context הראשי (Values, Release, Chart, Capabilities...) כשה-template מתחיל, אז <code>$.Release.Name</code> או <code>$.Values.x</code> מגיעים לשורש מכל עומק. אותו דבר בתוך named templates: מעבירים את השורש עם <code>include \"x\" $</code> או עם dict." } },
      { level: 3, q: { en: "How do you test a Helm chart in CI before it reaches a cluster?", he: "איך בודקים chart של Helm ב-CI לפני שהוא מגיע ל-cluster?" }, a: { en: "helm lint and helm template with every environment's values files; validate the output against the cluster's API schemas (kubeconform with the target Kubernetes version); policy checks (OPA/Conftest or Kyverno CLI: no latest tags, limits set, no privileged); unit tests with helm-unittest for tricky templates; and a values.schema.json so bad values fail at render time. On PRs, post helm diff (or the Argo CD diff) against the live release.", he: "<code>helm lint</code> ו-<code>helm template</code> עם קובצי ה-values של כל סביבה; בדיקת הפלט מול ה-schemas של ה-API של ה-cluster (kubeconform עם גרסת ה-Kubernetes של היעד); בדיקות policy (OPA/Conftest או Kyverno CLI: בלי tag של latest, יש limits, בלי privileged); unit tests עם helm-unittest ל-templates מסובכים; ו-<code>values.schema.json</code> כדי ש-values רעים ייכשלו בזמן הרינדור. ב-PR-ים לפרסם <code>helm diff</code> (או את ה-diff של Argo CD) מול ה-release החי." } },
      { level: 4, q: { en: "Fifty services use slightly different copies of the same chart. What do you do as the platform owner?", he: "חמישים שירותים משתמשים בעותקים קצת שונים של אותו chart. מה אתה עושה בתור בעלים של הפלטפורמה?" }, a: { en: "Publish one versioned library or application chart (OCI registry), with a values.schema.json as the contract and sane, secure defaults; services keep only values files. Version it with semver and a changelog, roll new chart versions with Renovate PRs per service, and test it with helm-unittest plus rendering every service's values in CI. Leave escape hatches (extraEnv, extraVolumes, podAnnotations) instead of forks, and track chart version adoption as a metric.", he: "לפרסם chart אחד עם גרסאות, library או application (ב-OCI registry), עם <code>values.schema.json</code> בתור חוזה וברירות מחדל שפויות ומאובטחות; לשירותים נשארים רק קובצי values. לנהל גרסאות ב-semver עם changelog, להפיץ גרסאות חדשות עם PR-ים של Renovate לכל שירות, ולבדוק עם helm-unittest ועם רינדור של ה-values של כל שירות ב-CI. להשאיר פתחי מילוט (extraEnv, extraVolumes, podAnnotations) במקום forks, ולמדוד אימוץ של גרסאות ה-chart בתור מטריקה." } }
    ],
    solution: ["cat deploy.sh", "helm show values ./payments",
      "helm template payments ./payments",
      "helm template payments ./payments -f values/common.yaml -f values/prod.yaml",
      { edit: PAY + "/templates/deployment.yaml", replace: [["app.kubernetes.io/version: {{ .Chart.AppVersion | quote }}", "app.kubernetes.io/version: {{ $.Chart.AppVersion | quote }}"]] },
      "helm template payments ./payments -f values/common.yaml -f values/prod.yaml",
      "helm template payments ./payments -f values/prod.yaml -f values/common.yaml | grep replicas",
      { edit: LAB + "/deploy.sh", replace: [["  -f values/${ENV}.yaml \\\n  -f values/common.yaml\n", "  -f values/common.yaml \\\n  -f values/${ENV}.yaml\n"]] },
      "helm template payments ./payments -f values/common.yaml -f values/prod.yaml | grep image:",
      { edit: LAB + "/values/prod.yaml", replace: [["tag: 1.10", "tag: \"1.10\""]] },
      { edit: LAB + "/values/prod.yaml", replace: [["db:\n  host: payments-db.prod.internal\n", "db:\n  host: payments-db.prod.internal\nresources:\n  limits:\n    cpu: null\n"]] },
      "helm template payments ./payments -f values/common.yaml -f values/prod.yaml -s templates/deployment.yaml",
      "helm lint ./payments -f values/common.yaml -f values/prod.yaml",
      "helm upgrade --install payments ./payments -n payments --create-namespace -f values/common.yaml -f values/prod.yaml --wait",
      "kubectl get pods -n payments",
      "helm get values payments -n payments", "helm get values payments -n payments --all", "helm get manifest payments -n payments | grep image",
      "helm upgrade payments ./payments -n payments --set image.tag=1.11", "helm history payments -n payments",
      { edit: LAB + "/values/prod.yaml", replace: [["  host: payments-db.prod.internal\n", "  host: payments-db.prod.internal\n  port: 6432\n"]] },
      "helm diff upgrade payments ./payments -n payments -f values/common.yaml -f values/prod.yaml",
      "helm upgrade payments ./payments -n payments -f values/common.yaml -f values/prod.yaml --wait",
      { answer: "habit" }]
  });

  // ======================================================================
  // 2. Helm, Senior: chart dependencies, hooks and a stuck release
  // ======================================================================
  const ORD = LAB + "/orders";
  const ACME = "https://charts.acme.io";
  const redisChart = (ver) => ({
    "Chart.yaml": `apiVersion: v2\nname: redis\ndescription: A small Redis for caches (one master, no persistence)\ntype: application\nversion: ${ver}\nappVersion: "7.4"\n`,
    "values.yaml": `image:\n  repository: redis\n  tag: "7.4"\nport: 6379\n# sized for a tiny dev cache: raise it for real data\nresources:\n  requests:\n    cpu: 50m\n    memory: 32Mi\n  limits:\n    memory: 32Mi\n`,
    "templates/_helpers.tpl": `{{- define "redis.fullname" -}}\n{{ .Release.Name }}-redis-master\n{{- end }}\n`,
    "templates/deployment.yaml": `apiVersion: apps/v1
kind: Deployment
metadata:
  name: {{ include "redis.fullname" . }}
  labels:
    app.kubernetes.io/name: redis
    app.kubernetes.io/instance: {{ .Release.Name }}
spec:
  replicas: 1
  selector:
    matchLabels:
      app.kubernetes.io/name: redis
      app.kubernetes.io/instance: {{ .Release.Name }}
  template:
    metadata:
      labels:
        app.kubernetes.io/name: redis
        app.kubernetes.io/instance: {{ .Release.Name }}
    spec:
      containers:
        - name: redis
          image: "{{ .Values.image.repository }}:{{ .Values.image.tag }}"
          ports:
            - containerPort: {{ .Values.port }}
          resources:
            {{- toYaml .Values.resources | nindent 12 }}
`,
    "templates/service.yaml": `apiVersion: v1
kind: Service
metadata:
  name: {{ include "redis.fullname" . }}
spec:
  selector:
    app.kubernetes.io/name: redis
    app.kubernetes.io/instance: {{ .Release.Name }}
  ports:
    - name: redis
      port: {{ .Values.port }}
      targetPort: {{ .Values.port }}
`
  });
  const ordDeploy = (redis) => `apiVersion: apps/v1
kind: Deployment
metadata:
  name: {{ .Release.Name }}
  labels:
    app.kubernetes.io/name: orders
spec:
  replicas: {{ .Values.replicaCount }}
  selector:
    matchLabels:
      app.kubernetes.io/name: orders
  template:
    metadata:
      labels:
        app.kubernetes.io/name: orders
    spec:
      containers:
        - name: orders
          image: "{{ .Values.image.repository }}:{{ .Values.image.tag | default .Chart.AppVersion }}"
          ports:
            - containerPort: 8080
${redis ? `          env:
            - name: REDIS_HOST
              value: {{ .Release.Name }}-redis-master
` : ""}          resources:
            requests:
              cpu: 100m
              memory: 128Mi
`;
  const ordService = `apiVersion: v1
kind: Service
metadata:
  name: {{ .Release.Name }}
spec:
  selector:
    app.kubernetes.io/name: orders
  ports:
    - name: http
      port: 80
      targetPort: 8080
`;
  const ordMigrate = `{{- if .Values.migrations.enabled }}
# Runs the database migrations BEFORE the new pods start (a Helm hook, not part of the release manifest)
apiVersion: batch/v1
kind: Job
metadata:
  name: {{ .Release.Name }}-db-migrate
  annotations:
    "helm.sh/hook": pre-install,pre-upgrade
    "helm.sh/hook-weight": "-5"
    "helm.sh/hook-delete-policy": before-hook-creation
spec:
  backoffLimit: 1
  template:
    spec:
      restartPolicy: Never
      containers:
        - name: migrate
          image: "registry.acme.io/orders-migrate:{{ .Values.image.tag | default .Chart.AppVersion }}"
{{- end }}
`;
  const ordChart = (ver, app, deps) => `apiVersion: v2\nname: orders\ndescription: Orders API (owned by the backend team)\ntype: application\nversion: ${ver}\nappVersion: "${app}"\n` + (deps ? `dependencies:\n  - name: redis\n    version: 1.4.x\n    repository: ${ACME}\n    condition: redis.enabled\n` : "");
  const ordValues = (redis) => `replicaCount: 2

image:
  repository: registry.acme.io/orders
  tag: ""          # empty = the chart's appVersion

migrations:
  enabled: true
` + (redis ? `
# the redis subchart: its values go under the key "redis"
redis:
  enabled: true
` : "");
  const ordFiles = (ver, app, redis) => ({ "Chart.yaml": ordChart(ver, app, redis), "values.yaml": ordValues(redis), "templates/deployment.yaml": ordDeploy(redis), "templates/service.yaml": ordService, "templates/migrate-job.yaml": ordMigrate });
  const ordHist = (Q) => Q.helm.history("orders", "shop");
  const ordTag = (r) => get(r, "values.image.tag") || "";

  I.labs.push({
    id: "helm-deps-hooks-rescue", topic: "helm", level: 3, icon: "⎈", minutes: 35,
    title: { en: "Helm on a bad morning: a stuck hook, a new subchart, a failing migration", he: "Helm בבוקר רע: hook תקוע, subchart חדש, ו-migration שנכשל" },
    brief: {
      en: "08:40. Last night's CI deploy of <code>orders</code> (namespace <code>shop</code>) hung in its database migration and was killed after 10 minutes. Since then every deploy fails. The backend team also merged a change to the chart in <code>orders/</code>: version 2.1.0 now uses a Redis cache, pulled in as a <b>subchart</b>. Unstick the release, get the dependency in, ship 2.1.0, and then see what a failing migration does when you deploy with a safety net.",
      he: "08:40. ה-deploy של <code>orders</code> (ב-namespace <code>shop</code>) מה-CI אתמול בלילה נתקע ב-migration של ה-database ונהרג אחרי 10 דקות. מאז כל deploy נכשל. צוות ה-backend גם עשה merge לשינוי ב-chart שב-<code>orders/</code>: גרסה 2.1.0 משתמשת עכשיו ב-cache של Redis, שנכנס בתור <b>subchart</b>. תשחרר את ה-release, תכניס את ה-dependency, תעלה את 2.1.0, ואז תראה מה migration שנכשל עושה כשאתה עושה deploy עם רשת ביטחון."
    },
    lessons: ["k8s-helm-deep", "k8s-jobs-cronjobs", "db-migrations-zero-downtime"],
    commands: ["helm list -n shop [-a | --pending]", "helm history orders -n shop", "helm get hooks orders -n shop", "kubectl get jobs -n shop", "kubectl logs job/<name> -n shop", "kubectl delete job <name> -n shop", "helm rollback orders <rev> -n shop", "helm repo add <name> <url>", "helm dependency update | list ./orders", "helm upgrade orders ./orders -n shop [--wait] [--atomic] [--timeout 2m] [--set k=v]", "kubectl get pods -n shop", "kubectl describe pod <name> -n shop"],
    view: ["k8s"],
    tips: [
      { en: "<code>helm list</code> hides releases that are <b>pending</b>. When a deploy is \"locked\", start with <code>helm list -a</code> or <code>helm list --pending</code>, then <code>helm history</code>.", he: "<code>helm list</code> מסתיר releases שנמצאים במצב <b>pending</b>. כש-deploy \"נעול\", תתחיל עם <code>helm list -a</code> או <code>helm list --pending</code>, ואז <code>helm history</code>." },
      { en: "Hooks are not in <code>helm get manifest</code>. Use <code>helm get hooks &lt;release&gt;</code>, and <code>kubectl get jobs</code> to see them run.", he: "hooks לא מופיעים ב-<code>helm get manifest</code>. תשתמש ב-<code>helm get hooks &lt;release&gt;</code>, וב-<code>kubectl get jobs</code> כדי לראות אותם רצים." },
      { en: "<code>kubectl logs job/&lt;name&gt;</code> picks a pod of the Job for you: no need to copy the random pod suffix.", he: "<code>kubectl logs job/&lt;name&gt;</code> בוחר בשבילך Pod של ה-Job: לא צריך להעתיק את הסיומת האקראית של ה-Pod." },
      { en: "Commit <code>Chart.lock</code> and run <code>helm dependency build</code> in CI: it installs exactly the locked versions. <code>helm dependency update</code> re-resolves the ranges (<code>1.4.x</code>) and rewrites the lock.", he: "תעשה commit ל-<code>Chart.lock</code> ותריץ <code>helm dependency build</code> ב-CI: הוא מתקין בדיוק את הגרסאות הנעולות. <code>helm dependency update</code> פותר מחדש את הטווחים (<code>1.4.x</code>) וכותב את ה-lock מחדש." },
      { en: "In CI: <code>helm upgrade --install --atomic --timeout 10m</code>, and give the CI job a longer timeout than Helm's, so Helm always gets to finish and clean up.", he: "ב-CI: <code>helm upgrade --install --atomic --timeout 10m</code>, ותן ל-job של ה-CI timeout ארוך יותר מזה של Helm, כדי ש-Helm תמיד יספיק לסיים ולנקות." }
    ],
    stepSec: 3,
    setup(W, E) {
      I.labCluster(W, E, { namespaces: ["shop"] });
      E.helmCatalog[ACME] = { charts: { redis: { "1.4.1": redisChart("1.4.1"), "1.4.2": redisChart("1.4.2") } } };
      ["2.0.0", "2.1.0", "2.2.0"].forEach(v => E.addImage(W, "registry.acme.io/orders", v, { port: 8080, mem: 80, size: 70, paths: { "/": "orders " + v, "/healthz": "ok" }, logs: ["level=info msg=\"orders $VERSION listening on :8080\""] }));
      E.addImage(W, "registry.acme.io/orders-migrate", "2.1.0-rc1", { mem: 30, size: 40, job: { sec: Infinity }, logs: ["2026-12-17T23:02:11Z migrate: connected to orders-db", "2026-12-17T23:02:11Z migrate: 2 pending migrations: 0041_add_discount_code, 0042_orders_index", "2026-12-17T23:02:11Z migrate: acquiring lock on relation \"orders\"...", "2026-12-17T23:02:41Z migrate: still waiting for lock (blocked by pid 4121: VACUUM FULL orders)", "2026-12-17T23:07:41Z migrate: still waiting for lock (blocked by pid 4121: VACUUM FULL orders)"] });
      E.addImage(W, "registry.acme.io/orders-migrate", "2.0.0", { mem: 30, size: 40, job: { sec: 4, logs: ["migrate: schema is up to date (0040)"] }, logs: ["migrate: connected to orders-db"] });
      E.addImage(W, "registry.acme.io/orders-migrate", "2.1.0", { mem: 30, size: 40, job: { sec: 8, logs: ["migrate: applying 0041_add_discount_code ... ok (1.9s)", "migrate: applying 0042_orders_index ... ok (4.2s)", "migrate: schema is now at 0042"] }, logs: ["migrate: connected to orders-db", "migrate: acquiring lock on relation \"orders\"... ok"] });
      E.addImage(W, "registry.acme.io/orders-migrate", "2.2.0", { mem: 30, size: 40, job: { sec: 4, fail: "migrate: applying 0043_add_discount_code ...\nERROR: column \"discount_code\" of relation \"orders\" already exists (SQLSTATE 42701)\nmigrate: migration 0043 failed, rolled back the transaction\nexit status 1" }, logs: ["migrate: connected to orders-db", "migrate: acquiring lock on relation \"orders\"... ok"] });
      E.addImage(W, "redis", "7.4", { port: 6379, tcp: true, mem: 48, oomAfter: 1, startSec: 3, size: 45, logs: ["1:M 18 Dec 2026 08:40:01.002 * Ready to accept connections tcp"], oomLogs: ["1:M 18 Dec 2026 08:40:05.120 * DB loaded from AOF: 0.931 seconds"] });
      const h = E.host(W), put = (base, files) => Object.keys(files).forEach(k => { h.fs[base + "/" + k] = files[k]; });
      // revision 1 was installed two days ago from chart 1.3.0 (no Redis); the cached copy is removed again below
      const OLD = "/home/dev/.cache/helm/orders-1.3.0";
      put(OLD, ordFiles("1.3.0", "2.0.0", false));
      E.helmRun(W, `upgrade --install orders ${OLD} -n shop --no-hooks`, -172800);
      Object.keys(h.fs).filter(k => k.startsWith(OLD + "/")).forEach(k => delete h.fs[k]);
      // revision 2: last night's CI run, killed while the pre-upgrade hook was waiting for a lock
      const r1 = E.helmLast(W, "orders", "shop"), r2 = E.clone(r1);
      Object.assign(r2, { revision: 2, updated: -36000, version: "1.4.0-rc.1", appVersion: "2.1.0-rc1", values: { image: { tag: "2.1.0-rc1" } }, hookManifest: (r1.hookManifest || "").replace("orders-migrate:2.0.0", "orders-migrate:2.1.0-rc1") });
      W.helm.releases.push(r2);
      E.helmSetStatus(W, "orders", "shop", "pending-upgrade", "Preparing upgrade");
      const c = E.cluster(W);
      E.put(W, c, { apiVersion: "batch/v1", kind: "Job", metadata: { name: "orders-db-migrate", namespace: "shop", annotations: { "helm.sh/hook": "pre-install,pre-upgrade", "helm.sh/hook-weight": "-5", "helm.sh/hook-delete-policy": "before-hook-creation" } }, spec: { backoffLimit: 1, template: { spec: { restartPolicy: "Never", containers: [{ name: "migrate", image: "registry.acme.io/orders-migrate:2.1.0-rc1" }] } } } });
      // the chart in the repo: 1.4.0 = app 2.1.0 + the redis subchart (not downloaded yet)
      put(ORD, ordFiles("1.4.0", "2.1.0", true));
      ["/orders", "/orders/templates"].forEach(d => h.dirs.push(LAB + d));
    },
    editable: [ORD + "/values.yaml", ORD + "/Chart.yaml", ORD + "/templates/migrate-job.yaml"],
    tasks: [
      { id: "repro", t: { en: "Reproduce what CI sees: <code>helm upgrade orders ./orders -n shop</code>.", he: "תשחזר את מה ש-CI רואה: <code>helm upgrade orders ./orders -n shop</code>." },
        why: { en: "Helm wrote revision 2 as <b>pending-upgrade</b> before running anything, as a lock. The process that should have finished it was killed, so the lock stays until someone resolves it.", he: "Helm כתב את revision 2 בסטטוס <b>pending-upgrade</b> לפני שהריץ משהו, בתור נעילה. התהליך שהיה אמור לסיים אותו נהרג, אז הנעילה נשארת עד שמישהו יפתור אותה." },
        hints: [{ en: "Copy the command from the task.", he: "העתק את הפקודה מהמשימה." }, { en: "<code>helm upgrade orders ./orders -n shop</code>", he: "<code>helm upgrade orders ./orders -n shop</code>" }],
        check: (Q) => Q.ran(/^helm upgrade orders\b/) },
      { id: "find", t: { en: "Find the stuck revision and the hook it was running: list pending releases, read the history, and show the release's hooks.", he: "מצא את ה-revision התקוע ואת ה-hook שהוא הריץ: הצג releases במצב pending, קרא את ההיסטוריה, והצג את ה-hooks של ה-release." },
        why: { en: "Revision 1 is <b>deployed</b> (what runs), revision 2 is <b>pending-upgrade</b>. <code>helm get hooks</code> shows a <code>pre-upgrade</code> Job: Helm runs it and waits for it <b>before</b> it touches the Deployment. That is why the app is fine: the upgrade never got past the migration.", he: "revision 1 הוא <b>deployed</b> (מה שרץ), revision 2 הוא <b>pending-upgrade</b>. <code>helm get hooks</code> מראה Job מסוג <code>pre-upgrade</code>: Helm מריץ אותו ומחכה לו <b>לפני</b> שהוא נוגע ב-Deployment. בגלל זה האפליקציה בסדר: ה-upgrade אף פעם לא עבר את ה-migration." },
        hints: [{ en: "<code>helm list -n shop --pending</code>, then <code>helm history orders -n shop</code>", he: "<code>helm list -n shop --pending</code>, ואז <code>helm history orders -n shop</code>" }, { en: "<code>helm get hooks orders -n shop</code>", he: "<code>helm get hooks orders -n shop</code>" }],
        check: (Q) => Q.ran(/^helm (list|ls)\b.*(\s-a\b|--all\b|--pending)/) && Q.ran(/^helm hist(ory)? orders\b/) && Q.ran(/^helm get hooks orders\b/) },
      { id: "job", t: { en: "The hook Job may still be running. Find it, read its logs, and remove it.", he: "ה-Job של ה-hook אולי עדיין רץ. מצא אותו, קרא את הלוגים שלו, ותמחק אותו." },
        why: { en: "The logs say it waited for a table lock held by a <code>VACUUM FULL</code> (the DBA killed that this morning), and the CI timeout killed Helm, not the Job. Killing the client never stops a Job: it keeps running, and holds whatever it already locked. Always check for leftover hook Jobs before you retry.", he: "הלוגים אומרים שהוא חיכה לנעילה על טבלה שהחזיק <code>VACUUM FULL</code> (ה-DBA הרג אותו הבוקר), וה-timeout של ה-CI הרג את Helm, לא את ה-Job. הריגה של ה-client אף פעם לא עוצרת Job: הוא ממשיך לרוץ ומחזיק את כל מה שכבר נעל. תמיד תבדוק אם נשארו Jobs של hooks לפני שאתה מנסה שוב." },
        hints: [{ en: "<code>kubectl get jobs -n shop</code>, then <code>kubectl logs job/orders-db-migrate -n shop</code>", he: "<code>kubectl get jobs -n shop</code>, ואז <code>kubectl logs job/orders-db-migrate -n shop</code>" }, { en: "<code>kubectl delete job orders-db-migrate -n shop</code>", he: "<code>kubectl delete job orders-db-migrate -n shop</code>" }],
        check: (Q) => Q.ran(/^k(ubectl)? get (jobs?|jobs?\.batch|all)\b/) && Q.ran(/^k(ubectl)? logs\b.*(job\/)?orders-db-migrate/) && !Q.k.get("Job", "orders-db-migrate", "shop") },
      { id: "rollback", t: { en: "Release the lock without touching the running app, and confirm nothing is pending.", he: "תשחרר את הנעילה בלי לגעת באפליקציה שרצה, ותוודא ששום דבר לא pending." },
        why: { en: "<code>helm rollback orders 1</code> re-applies what is already running (no pod restarts), writes it as revision 3 and marks revision 2 superseded. Deleting the release Secret by hand also works, but erases evidence.", he: "<code>helm rollback orders 1</code> מחיל שוב את מה שכבר רץ (בלי restart ל-Pod-ים), רושם את זה כ-revision 3 ומסמן את revision 2 כ-superseded. גם מחיקה ידנית של ה-Secret של ה-release עובדת, אבל מוחקת ראיות." },
        hints: [{ en: "Which revision is the last good one? Roll back to it.", he: "איזה revision הוא התקין האחרון? תעשה אליו rollback." }, { en: "<code>helm rollback orders 1 -n shop</code>, then <code>helm history orders -n shop</code>", he: "<code>helm rollback orders 1 -n shop</code>, ואז <code>helm history orders -n shop</code>" }],
        check: (Q) => { const h = ordHist(Q), last = h[h.length - 1]; return !!last && last.status === "deployed" && /Rollback to 1/.test(last.description || "") && !h.some(r => /^pending/.test(r.status)) && after(Q, /^helm rollback orders\b/, /^helm hist(ory)? orders\b/); } },
      { id: "deps", t: { en: "Try the upgrade again. It fails for a new reason: read <code>orders/Chart.yaml</code>, add the chart repository it needs, download the dependency, and list the dependencies.", he: "תנסה שוב את ה-upgrade. הוא נכשל מסיבה חדשה: קרא את <code>orders/Chart.yaml</code>, הוסף את ה-repository של ה-charts שהוא צריך, תוריד את ה-dependency, ותציג את רשימת ה-dependencies." },
        why: { en: "A dependency is a whole chart packed into <code>charts/</code> as a <code>.tgz</code>. Chart.yaml only says <b>which</b> (name, a version range, a repository); <code>helm dependency update</code> resolves <code>1.4.x</code> to the newest match (1.4.2), downloads it and writes <code>Chart.lock</code>. Helm 3 needs the repository added first.", he: "dependency הוא chart שלם שארוז בתוך <code>charts/</code> כקובץ <code>.tgz</code>. Chart.yaml רק אומר <b>איזה</b> (שם, טווח גרסאות, repository); <code>helm dependency update</code> פותר את <code>1.4.x</code> להתאמה החדשה ביותר (1.4.2), מוריד אותה וכותב <code>Chart.lock</code>. ב-Helm 3 צריך להוסיף את ה-repository קודם." },
        hints: [{ en: "<code>helm upgrade orders ./orders -n shop</code>, then <code>cat orders/Chart.yaml</code>", he: "<code>helm upgrade orders ./orders -n shop</code>, ואז <code>cat orders/Chart.yaml</code>" }, { en: "<code>helm repo add acme https://charts.acme.io</code>, then <code>helm dependency update ./orders</code>", he: "<code>helm repo add acme https://charts.acme.io</code>, ואז <code>helm dependency update ./orders</code>" }, { en: "<code>helm dependency list ./orders</code>", he: "<code>helm dependency list ./orders</code>" }],
        check: (Q) => Q.file(ORD + "/charts/redis-1.4.2.tgz") != null && Q.file(ORD + "/Chart.lock") != null && Q.ran(/^helm dep(endency|endencies)? (list|ls)\b/) },
      { id: "oom", t: { en: "Ship 2.1.0 and wait for it: <code>helm upgrade orders ./orders -n shop --wait --timeout 2m</code>. When it fails, find out which pod is the problem and why.", he: "תעלה את 2.1.0 ותחכה לו: <code>helm upgrade orders ./orders -n shop --wait --timeout 2m</code>. כשזה נכשל, תמצא איזה Pod הוא הבעיה ולמה." },
        why: { en: "The migration hook ran first and passed. Then the Redis pod from the subchart went <b>OOMKilled</b>: the subchart's default limit (32Mi) is sized for a toy cache, and our Redis loads more than that. <code>--wait</code> made Helm report the failure instead of saying <b>deployed</b> over a crash loop.", he: "ה-hook של ה-migration רץ ראשון ועבר. אחר כך ה-Pod של Redis מה-subchart נהיה <b>OOMKilled</b>: ה-limit שמוגדר כברירת מחדל ב-subchart (32Mi) מתאים ל-cache של צעצוע, וה-Redis שלנו טוען יותר מזה. <code>--wait</code> גרם ל-Helm לדווח על הכישלון במקום להגיד <b>deployed</b> מעל crash loop." },
        hints: [{ en: "After the upgrade: <code>kubectl get pods -n shop</code>", he: "אחרי ה-upgrade: <code>kubectl get pods -n shop</code>" }, { en: "<code>kubectl describe pod &lt;the redis pod&gt; -n shop</code>: look at Last State and Limits.", he: "<code>kubectl describe pod &lt;the redis pod&gt; -n shop</code>: תסתכל על Last State ועל Limits." }],
        check: (Q) => ordHist(Q).some(r => r.status === "failed" && /deadline/.test(r.description || "")) && after(Q, /^helm upgrade orders\b.*--wait/, /^k(ubectl)? (get (po|pods?|all)|describe (po|pods?))\b/) },
      { id: "subvals", t: { en: "Give Redis a 128Mi memory limit. Do it in <code>orders/values.yaml</code>, without editing the subchart, then upgrade again with <code>--wait --timeout 2m</code>.", he: "תן ל-Redis memory limit של 128Mi. תעשה את זה ב-<code>orders/values.yaml</code>, בלי לערוך את ה-subchart, ואז תעשה upgrade שוב עם <code>--wait --timeout 2m</code>." },
        why: { en: "A parent chart configures a subchart through a key with the subchart's name: everything under <code>redis:</code> in the parent's values becomes the subchart's <code>.Values</code>. You never edit a vendored <code>.tgz</code>. The release is <b>deployed</b> only once every Deployment is ready.", he: "chart אב מגדיר subchart דרך מפתח בשם של ה-subchart: כל מה שמתחת ל-<code>redis:</code> ב-values של האב נהיה ה-<code>.Values</code> של ה-subchart. אף פעם לא עורכים <code>.tgz</code> שהורד. ה-release יהיה <b>deployed</b> רק אחרי שכל Deployment יהיה ready." },
        hints: [{ en: "Under <code>redis:</code> (next to <code>enabled: true</code>) add <code>resources</code> &gt; <code>limits</code> &gt; <code>memory: 128Mi</code>.", he: "מתחת ל-<code>redis:</code> (ליד <code>enabled: true</code>) תוסיף <code>resources</code> &gt; <code>limits</code> &gt; <code>memory: 128Mi</code>." }, { en: "<pre>redis:\n  enabled: true\n  resources:\n    limits:\n      memory: 128Mi</pre>Then <code>helm upgrade orders ./orders -n shop --wait --timeout 2m</code>", he: "<pre>redis:\n  enabled: true\n  resources:\n    limits:\n      memory: 128Mi</pre>ואז <code>helm upgrade orders ./orders -n shop --wait --timeout 2m</code>" }],
        check: (Q) => { const v = Y(Q.file(ORD + "/values.yaml")), r = Q.helm.deployed("orders", "shop"); return !!v && get(v, "redis.resources.limits.memory") === "128Mi" && !!r && get(r, "computed.redis.resources.limits.memory") === "128Mi" && Q.k.deployReady("orders-redis-master", "shop") && /:2\.1\.0$/.test(Q.k.image("orders", "shop") || "") && Q.k.deployReady("orders", "shop"); } },
      { id: "atomic", t: { en: "The backend team wants 2.2.0 out. Ship it with the safety net: <code>--set image.tag=2.2.0 --atomic --timeout 90s</code>. What happened, and what runs now?", he: "צוות ה-backend רוצה להוציא את 2.2.0. תעלה אותו עם רשת הביטחון: <code>--set image.tag=2.2.0 --atomic --timeout 90s</code>. מה קרה, ומה רץ עכשיו?" },
        why: { en: "The pre-upgrade migration failed twice (<code>backoffLimit: 1</code>), Helm marked the revision <b>failed</b> and, because of <code>--atomic</code>, rolled back to the last good revision. The Deployment was never touched: the hook runs <b>before</b> the manifest is applied, so a failed migration can't leave you with new code on an old schema.", he: "ה-migration של pre-upgrade נכשל פעמיים (<code>backoffLimit: 1</code>), Helm סימן את ה-revision כ-<b>failed</b> ובגלל <code>--atomic</code> חזר ל-revision התקין האחרון. ב-Deployment לא נגעו בכלל: ה-hook רץ <b>לפני</b> שה-manifest מוחל, אז migration שנכשל לא יכול להשאיר אותך עם קוד חדש על schema ישן." },
        hints: [{ en: "<code>helm upgrade orders ./orders -n shop --set image.tag=2.2.0 --atomic --timeout 90s</code>", he: "<code>helm upgrade orders ./orders -n shop --set image.tag=2.2.0 --atomic --timeout 90s</code>" }, { en: "Then <code>helm history orders -n shop</code>", he: "ואז <code>helm history orders -n shop</code>" }],
        check: (Q) => { const h = ordHist(Q), last = h[h.length - 1]; return h.some(r => r.status === "failed" && ordTag(r) === "2.2.0") && Q.ran(/--atomic|--rollback-on-failure/) && !!last && last.status === "deployed" && /:2\.1\.0$/.test(Q.k.image("orders", "shop") || ""); } },
      { id: "why22", t: { en: "Find out why the 2.2.0 migration failed.", he: "תברר למה ה-migration של 2.2.0 נכשל." },
        why: { en: "<code>before-hook-creation</code> keeps a failed hook Job until the next run, so its logs are still there: column <code>discount_code</code> already exists. Migration 0043 adds a column that 0041 already added. That is a bug for the backend team, and Helm stopped it before it reached users.", he: "<code>before-hook-creation</code> משאיר Job של hook שנכשל עד הריצה הבאה, אז הלוגים שלו עדיין שם: העמודה <code>discount_code</code> כבר קיימת. migration 0043 מוסיף עמודה ש-0041 כבר הוסיף. זה באג של צוות ה-backend, ו-Helm עצר אותו לפני שהגיע למשתמשים." },
        hints: [{ en: "The hook Job is still there. Read its logs.", he: "ה-Job של ה-hook עדיין שם. תקרא את הלוגים שלו." }, { en: "<code>kubectl logs job/orders-db-migrate -n shop</code>", he: "<code>kubectl logs job/orders-db-migrate -n shop</code>" }],
        check: (Q) => after(Q, /^helm upgrade orders\b.*2\.2\.0/, /^k(ubectl)? (logs\b.*orders-db-migrate|describe (job|jobs)\b.*orders-db-migrate)/) },
      { id: "design", t: { en: "Decide how migrations should ship from now on.", he: "החלט איך migrations צריכים לעלות מעכשיו." },
        ask: {
          q: { en: "2.2.0 needs a schema change and old pods keep running during a rollout. Which approach is safest?", he: "2.2.0 צריך שינוי ב-schema, ו-Pod-ים ישנים ממשיכים לרוץ בזמן rollout. איזו גישה הכי בטוחה?" },
          options: [
            { en: "Run migrations in an initContainer of every app pod, so each pod migrates before it starts", he: "להריץ migrations ב-initContainer של כל Pod של האפליקציה, כך שכל Pod עושה migrate לפני שהוא עולה" },
            { en: "Expand/contract: backward-compatible, idempotent migrations in a pre-upgrade hook (add first, remove in a later release), so old and new code both work on the new schema", he: "expand/contract: migrations תואמים לאחור ו-idempotent ב-hook מסוג pre-upgrade (להוסיף עכשיו, להסיר ב-release מאוחר יותר), כך שגם הקוד הישן וגם החדש עובדים על ה-schema החדש" },
            { en: "Stop the app (scale to 0), migrate, then start the new version", he: "לעצור את האפליקציה (scale ל-0), לעשות migrate, ואז להעלות את הגרסה החדשה" }
          ],
          answer: 1,
          why: [{ en: "Every pod (and every restart) runs the migration, many at once: lock fights like last night's, and a failure leaves pods stuck in Init.", he: "כל Pod (וכל restart) מריץ את ה-migration, הרבה במקביל: מלחמות על נעילות כמו אתמול בלילה, וכישלון משאיר Pod-ים תקועים ב-Init." }, null, { en: "It works, but it is a planned outage on every schema change. Rarely acceptable for orders.", he: "זה עובד, אבל זו השבתה מתוכננת בכל שינוי schema. כמעט אף פעם לא מקובל בשביל orders." }],
          explain: { en: "Right. One Job runs the migration once, before the rollout; because the change is additive and idempotent (<code>ADD COLUMN IF NOT EXISTS</code>), retries are safe and old pods keep working. Destructive steps (drop, rename) wait for a later release, after no code uses the old shape. Also set a lock timeout in the migration so it fails fast instead of hanging all night.", he: "נכון. Job אחד מריץ את ה-migration פעם אחת, לפני ה-rollout; מכיוון שהשינוי מוסיף ו-idempotent (<code>ADD COLUMN IF NOT EXISTS</code>), ניסיונות חוזרים בטוחים וה-Pod-ים הישנים ממשיכים לעבוד. צעדים הרסניים (drop, rename) מחכים ל-release מאוחר יותר, אחרי שאף קוד לא משתמש במבנה הישן. וגם תגדיר lock timeout ב-migration כדי שייכשל מהר במקום להיתקע כל הלילה." }
        },
        hints: [{ en: "During a rolling update, old and new pods run side by side. Which option keeps both working?", he: "בזמן rolling update, Pod-ים ישנים וחדשים רצים זה לצד זה. איזו אפשרות שומרת על שניהם עובדים?" }, { en: "Look for the option that never needs downtime and survives a retry.", he: "חפש את האפשרות שאף פעם לא צריכה השבתה ושורדת ניסיון חוזר." }] }
    ],
    debrief: {
      en: "You handled the three ways Helm really fails in production. A <b>stuck release</b>: a pending revision left by a killed client, plus a hook Job that kept running after its client died. A <b>dependency</b>: a subchart pinned by range, fetched with <code>helm dependency update</code>, and configured from the parent under its own key. A <b>failing hook</b>: a pre-upgrade migration that failed before any pod changed, with <code>--atomic</code> rolling the release back by itself. Takeaway: hooks are where deploys hang; always look at <code>kubectl get jobs</code>.",
      he: "טיפלת בשלוש הדרכים שבהן Helm באמת נכשל ב-production. <b>release תקוע</b>: revision במצב pending שהשאיר client שנהרג, ועוד Job של hook שהמשיך לרוץ אחרי שה-client שלו מת. <b>dependency</b>: subchart שננעל לפי טווח, הורד עם <code>helm dependency update</code>, והוגדר מה-chart האב מתחת למפתח משלו. <b>hook שנכשל</b>: migration של pre-upgrade שנכשל לפני שאף Pod השתנה, ו-<code>--atomic</code> שהחזיר את ה-release לבד. השורה התחתונה: hooks הם המקום שבו deploys נתקעים; תמיד תסתכל על <code>kubectl get jobs</code>."
    },
    followups: [
      { level: 2, q: { en: "What is the difference between helm dependency update and helm dependency build?", he: "מה ההבדל בין <code>helm dependency update</code> לבין <code>helm dependency build</code>?" }, a: { en: "update resolves the version ranges in Chart.yaml against the repositories, downloads the newest matches into charts/ and rewrites Chart.lock. build reads Chart.lock and downloads exactly those versions (it fails if the lock is out of sync). Commit Chart.lock, run build in CI, and run update only when you mean to upgrade a dependency.", he: "update פותר את טווחי הגרסאות שב-Chart.yaml מול ה-repositories, מוריד את ההתאמות החדשות ביותר ל-<code>charts/</code> וכותב מחדש את Chart.lock. build קורא את Chart.lock ומוריד בדיוק את הגרסאות האלה (ונכשל אם ה-lock לא מסונכרן). תעשה commit ל-Chart.lock, תריץ build ב-CI, ותריץ update רק כשאתה באמת רוצה לשדרג dependency." } },
      { level: 3, q: { en: "Which Helm hooks exist, and what do the delete policies do?", he: "אילו hooks יש ב-Helm, ומה עושות מדיניות המחיקה?" }, a: { en: "pre/post-install, pre/post-upgrade, pre/post-rollback, pre/post-delete and test. Helm creates hook resources in weight order and waits for Jobs and Pods to finish (within --timeout). helm.sh/hook-delete-policy: before-hook-creation (default: delete the old one when the hook runs again, so failed ones stay for debugging), hook-succeeded, hook-failed. Hooks are not part of the release manifest, so Helm never upgrades or deletes them with the release.", he: "pre/post-install, pre/post-upgrade, pre/post-rollback, pre/post-delete ו-test. Helm יוצר את משאבי ה-hook לפי ה-weight ומחכה ש-Jobs ו-Pods יסתיימו (בתוך <code>--timeout</code>). <code>helm.sh/hook-delete-policy</code>: before-hook-creation (ברירת המחדל: מוחק את הישן כשה-hook רץ שוב, אז כאלה שנכשלו נשארים לדיבאג), hook-succeeded, hook-failed. hooks לא חלק מה-manifest של ה-release, אז Helm אף פעם לא משדרג או מוחק אותם יחד עם ה-release." } },
      { level: 3, q: { en: "A pre-upgrade migration hook hangs for 30 minutes. What do you look at, in order?", he: "hook של migration מסוג pre-upgrade תקוע 30 דקות. על מה אתה מסתכל, ובאיזה סדר?" }, a: { en: "kubectl get jobs,pods -n <ns> (is it running, pending, image pull?), kubectl logs job/<name> (waiting on a lock? connection?), then the database: pg_stat_activity / pg_locks for the blocking query. Decide: kill the blocker or the Job. Then clean Helm: if the client died, the release is pending; roll back or let the next run with before-hook-creation recreate the Job. Prevent: lock_timeout and statement_timeout in migrations, a Job activeDeadlineSeconds, and Helm's --timeout shorter than the CI job's.", he: "<code>kubectl get jobs,pods -n &lt;ns&gt;</code> (הוא רץ, pending, בעיה במשיכת image?), <code>kubectl logs job/&lt;name&gt;</code> (מחכה לנעילה? לחיבור?), ואז ה-database: <code>pg_stat_activity</code> / <code>pg_locks</code> כדי למצוא את השאילתה שחוסמת. להחליט: להרוג את מי שחוסם או את ה-Job. אחר כך לנקות את Helm: אם ה-client מת, ה-release נשאר pending; לעשות rollback או לתת לריצה הבאה עם before-hook-creation ליצור את ה-Job מחדש. מניעה: lock_timeout ו-statement_timeout ב-migrations, activeDeadlineSeconds ל-Job, ו-<code>--timeout</code> של Helm קצר מזה של ה-job ב-CI." } },
      { level: 4, q: { en: "Should database migrations be Helm hooks, Argo CD PreSync hooks, or a separate pipeline step? Argue it.", he: "האם migrations של database צריכים להיות hooks של Helm, hooks מסוג PreSync של Argo CD, או שלב נפרד ב-pipeline? תנמק." }, a: { en: "Hooks tie the migration to the release: same version, same rollout, automatic ordering, and a failed migration blocks the deploy; good for one service, one database. A separate step (or a migration operator) gives control for big tables and multi-service schemas: scheduling, dry runs, approvals, online schema change tools (gh-ost, pg_repack), and the freedom to migrate days before the code. In every case: expand/contract so code and schema can be one version apart, idempotent scripts, lock and statement timeouts, and no automatic down-migrations in production.", he: "hooks קושרים את ה-migration ל-release: אותה גרסה, אותו rollout, סדר אוטומטי, ו-migration שנכשל חוסם את ה-deploy; מתאים לשירות אחד עם database אחד. שלב נפרד (או operator ל-migrations) נותן שליטה בטבלאות גדולות וב-schemas של כמה שירותים: תזמון, dry runs, אישורים, כלים לשינוי schema אונליין (gh-ost, pg_repack), והחופש לעשות migrate ימים לפני הקוד. בכל מקרה: expand/contract כך שהקוד וה-schema יכולים להיות בהפרש של גרסה אחת, סקריפטים idempotent, lock ו-statement timeouts, ובלי down-migrations אוטומטיים ב-production." } }
    ],
    solution: ["helm upgrade orders ./orders -n shop",
      "helm list -n shop", "helm list -n shop --pending", "helm history orders -n shop", "helm get hooks orders -n shop",
      "kubectl get jobs -n shop", "kubectl logs job/orders-db-migrate -n shop", "kubectl delete job orders-db-migrate -n shop",
      "helm rollback orders 1 -n shop", "helm history orders -n shop",
      "helm upgrade orders ./orders -n shop", "cat orders/Chart.yaml",
      "helm dependency update ./orders", "helm repo add acme https://charts.acme.io", "helm dependency update ./orders", "helm dependency list ./orders",
      "helm upgrade orders ./orders -n shop --wait --timeout 2m", "kubectl get pods -n shop",
      (Q) => { const p = Q.k.pods({ "app.kubernetes.io/name": "redis" }, "shop")[0]; return "kubectl describe pod " + (p ? p.metadata.name : "x") + " -n shop"; },
      { edit: ORD + "/values.yaml", replace: [["redis:\n  enabled: true\n", "redis:\n  enabled: true\n  resources:\n    limits:\n      memory: 128Mi\n"]] },
      "helm upgrade orders ./orders -n shop --wait --timeout 2m", "kubectl get pods -n shop",
      "helm upgrade orders ./orders -n shop --set image.tag=2.2.0 --atomic --timeout 90s", "helm history orders -n shop",
      "kubectl logs job/orders-db-migrate -n shop",
      { answer: "design" }]
  });

  // ======================================================================
  // 3. GitOps, Senior: Argo Rollouts canary with automated analysis
  // ======================================================================
  const CO = LAB + "/checkout", CO_IMG = "registry.acme.io/checkout";
  const roYaml = (steps) => `apiVersion: argoproj.io/v1alpha1
kind: Rollout
metadata:
  name: checkout
  namespace: shop
spec:
  replicas: 5
  revisionHistoryLimit: 3
  selector:
    matchLabels:
      app: checkout
  template:
    metadata:
      labels:
        app: checkout
    spec:
      containers:
        - name: checkout
          image: ${CO_IMG}:2.0.3
          ports:
            - containerPort: 8080
          resources:
            requests:
              cpu: 100m
              memory: 128Mi
  strategy:
    canary:
      steps:
${steps}`;
  const roStepsManual = `        - setWeight: 20
        - pause: {}            # wait for a human: kubectl argo rollouts promote
        - setWeight: 50
        - pause: {}
`;
  const atYaml = `# How Argo Rollouts decides if a canary is good: ask Prometheus, compare with a threshold.
apiVersion: argoproj.io/v1alpha1
kind: AnalysisTemplate
metadata:
  name: success-rate
  namespace: shop
spec:
  args:
    - name: service-name
      value: checkout
  metrics:
    - name: success-rate
      interval: 20s            # measure every 20 seconds
      count: 3                 # 3 good measurements = pass
      failureLimit: 1          # more than 1 bad measurement = fail, abort the rollout
      successCondition: result[0] >= 0.95
      provider:
        prometheus:
          address: http://prometheus.monitoring:9090
          query: |
            sum(rate(http_requests_total{service="{{args.service-name}}",status!~"5.."}[2m]))
            /
            sum(rate(http_requests_total{service="{{args.service-name}}"}[2m]))
`;
  const ro = (Q) => Q.k.get("Rollout", "checkout", "shop");
  const roImg = (Q) => get(ro(Q), "spec.template.spec.containers.0.image") || "";
  const roStableImg = (Q) => { const r = ro(Q); if (!r || !r.status) return ""; const rs = Q.k.list("ReplicaSet", "shop").find(x => (x.metadata.labels || {})["rollouts-pod-template-hash"] === r.status.stableRS); return rs ? get(rs, "spec.template.spec.containers.0.image") : ""; };
  const roPhase = (Q) => get(ro(Q), "status.phase");
  const canaryPod = (Q, tag) => Q.k.pods({ app: "checkout" }, "shop").find(p => p.spec.containers[0].image.endsWith(":" + tag));

  I.labs.push({
    id: "argo-rollouts-canary", topic: "gitops", level: 3, icon: "🐤", minutes: 35,
    title: { en: "Argo Rollouts: a canary that rolls itself back", he: "Argo Rollouts: canary שעושה rollback לבד" },
    brief: {
      en: "<code>checkout</code> (namespace <code>shop</code>) runs as an Argo Rollouts <b>Rollout</b> instead of a Deployment: new versions go to a slice of the pods first. Today the backend team ships 2.1.0. First do it by hand (watch, decide, abort), then teach the Rollout to judge the canary itself with Prometheus, and ship the fixed 2.1.1 all the way.",
      he: "<code>checkout</code> (ב-namespace <code>shop</code>) רץ בתור <b>Rollout</b> של Argo Rollouts במקום Deployment: גרסאות חדשות מגיעות קודם לחלק מה-Pod-ים. היום צוות ה-backend מוציא את 2.1.0. קודם תעשה את זה ביד (להסתכל, להחליט, לעשות abort), אחר כך תלמד את ה-Rollout לשפוט את ה-canary בעצמו בעזרת Prometheus, ותעלה את 2.1.1 המתוקן עד הסוף."
    },
    lessons: ["k8s-argo-rollouts", "k8s-deployments", "math-canary-ab-decisions"],
    commands: ["kubectl argo rollouts get rollout checkout -n shop [--watch]", "kubectl argo rollouts set image checkout checkout=<image> -n shop", "kubectl argo rollouts promote | abort | undo | retry rollout | status checkout -n shop", "kubectl argo rollouts list rollouts -n shop", "kubectl get ro,pods -n shop", "kubectl logs <pod> -n shop", "kubectl apply -f checkout/", "kubectl get analysisrun -n shop", "kubectl describe analysisrun <name> -n shop"],
    view: ["k8s"],
    tips: [
      { en: "<code>kubectl argo rollouts dashboard</code> opens a web UI on <code>localhost:3100</code> with the same tree and buttons for promote and abort. Handy on a second screen during a release.", he: "<code>kubectl argo rollouts dashboard</code> פותח ממשק web על <code>localhost:3100</code> עם אותו עץ וכפתורים ל-promote ול-abort. שימושי במסך שני בזמן release." },
      { en: "Alias it: <code>alias kar='kubectl argo rollouts'</code>, then <code>kar get rollout checkout -w</code>.", he: "תגדיר alias: <code>alias kar='kubectl argo rollouts'</code>, ואז <code>kar get rollout checkout -w</code>." },
      { en: "<code>kubectl argo rollouts status checkout --timeout 5m</code> waits and exits non-zero on Degraded: use it as the gate in a pipeline.", he: "<code>kubectl argo rollouts status checkout --timeout 5m</code> מחכה ויוצא עם קוד שגיאה כשהמצב Degraded: תשתמש בו בתור שער ב-pipeline." },
      { en: "Pods of each revision carry the label <code>rollouts-pod-template-hash</code>: <code>kubectl get pods -l rollouts-pod-template-hash=&lt;hash&gt;</code> shows only the canary.", he: "ה-Pod-ים של כל revision מסומנים ב-label <code>rollouts-pod-template-hash</code>: <code>kubectl get pods -l rollouts-pod-template-hash=&lt;hash&gt;</code> מציג רק את ה-canary." }
    ],
    stepSec: 3,
    setup(W, E) {
      const c = I.labCluster(W, E, { namespaces: ["shop"] });
      E.addImage(W, CO_IMG, "2.0.3", { port: 8080, mem: 90, size: 60, successRate: 0.995, paths: { "/": "checkout 2.0.3", "/healthz": "ok" }, logs: ["level=info msg=\"checkout $VERSION listening on :8080\"", "level=info msg=\"POST /api/checkout 200\" ms=84"] });
      E.addImage(W, CO_IMG, "2.1.0", { port: 8080, mem: 90, size: 61, successRate: 0.62, paths: { "/": "checkout 2.1.0", "/healthz": "ok" }, logs: ["level=info msg=\"checkout $VERSION listening on :8080\"", "level=error msg=\"POST /api/checkout 502\" err=\"payments client: dial tcp: lookup payments.payments.svc on 10.96.0.10:53: no such host\"", "level=error msg=\"POST /api/checkout 502\" err=\"payments client: dial tcp: lookup payments.payments.svc on 10.96.0.10:53: no such host\"", "level=info msg=\"GET /api/cart 200\" ms=12"] });
      E.addImage(W, CO_IMG, "2.1.1", { port: 8080, mem: 90, size: 61, successRate: 0.993, paths: { "/": "checkout 2.1.1", "/healthz": "ok" }, logs: ["level=info msg=\"checkout $VERSION listening on :8080\"", "level=info msg=\"POST /api/checkout 200\" ms=79"] });
      const h = E.host(W);
      h.fs[CO + "/rollout.yaml"] = roYaml(roStepsManual);
      h.fs[CO + "/analysis-template.yaml"] = atYaml;
      h.dirs.push(CO);
      E.apply(W, c, E.yaml.parseAll(roYaml(roStepsManual)));
    },
    warmup: 40,
    editable: [CO + "/rollout.yaml", CO + "/analysis-template.yaml"],
    tasks: [
      { id: "look", t: { en: "Look at the Rollout the way the plugin shows it: <code>kubectl argo rollouts get rollout checkout -n shop</code>. Which image is stable, how many steps are there?", he: "תסתכל על ה-Rollout כמו שה-plugin מציג אותו: <code>kubectl argo rollouts get rollout checkout -n shop</code>. איזה image הוא ה-stable, וכמה צעדים יש?" },
        why: { en: "A Rollout is a Deployment with a plan. It owns ReplicaSets like a Deployment, and <code>spec.strategy.canary.steps</code> says how to move traffic: here 20%, wait for a human, 50%, wait again, then 100%. Without a traffic router (Istio, NGINX, ALB) the weight is done with pod counts: 20% of 5 replicas = 1 canary pod.", he: "Rollout הוא Deployment עם תוכנית. הוא מחזיק ReplicaSets כמו Deployment, ו-<code>spec.strategy.canary.steps</code> אומר איך להעביר תעבורה: כאן 20%, לחכות לבן אדם, 50%, לחכות שוב, ואז 100%. בלי traffic router (Istio, NGINX, ALB) המשקל נעשה לפי מספר Pod-ים: 20% מ-5 replicas זה Pod אחד של canary." },
        hints: [{ en: "Copy the command from the task. Also try <code>kubectl get ro -n shop</code>.", he: "העתק את הפקודה מהמשימה. נסה גם <code>kubectl get ro -n shop</code>." }, { en: "<code>kubectl argo rollouts get rollout checkout -n shop</code>", he: "<code>kubectl argo rollouts get rollout checkout -n shop</code>" }],
        check: (Q) => Q.ran(/^k(ubectl)? argo rollouts get (rollout|ro) checkout\b/) },
      { id: "ship", t: { en: "Ship 2.1.0 to the canary: set the image, then watch the Rollout until it stops moving.", he: "תשלח את 2.1.0 ל-canary: תעדכן את ה-image, ואז תעקוב אחרי ה-Rollout עד שהוא מפסיק לזוז." },
        why: { en: "A new pod template = a new revision. The controller created a canary ReplicaSet with 1 pod (step 1, setWeight 20), kept 4 stable pods, and stopped at step 2, <b>Paused</b>: an indefinite <code>pause: {}</code> waits for <code>promote</code>. Users now hit 2.1.0 about 1 time in 5.", he: "pod template חדש = revision חדש. ה-controller יצר ReplicaSet של canary עם Pod אחד (צעד 1, setWeight 20), השאיר 4 Pod-ים stable, ועצר בצעד 2 במצב <b>Paused</b>: <code>pause: {}</code> בלי זמן מחכה ל-<code>promote</code>. משתמשים מגיעים עכשיו ל-2.1.0 בערך פעם אחת מתוך 5." },
        hints: [{ en: "<code>kubectl argo rollouts set image checkout checkout=registry.acme.io/checkout:2.1.0 -n shop</code>", he: "<code>kubectl argo rollouts set image checkout checkout=registry.acme.io/checkout:2.1.0 -n shop</code>" }, { en: "<code>kubectl argo rollouts get rollout checkout -n shop --watch</code>", he: "<code>kubectl argo rollouts get rollout checkout -n shop --watch</code>" }],
        check: (Q) => /:2\.1\.0$/.test(roImg(Q)) && Q.ran(/^k(ubectl)? argo rollouts get (rollout|ro) checkout\b.*(--watch|\s-w\b)/) && Q.ran(/^k(ubectl)? argo rollouts set image checkout\b/) },
      { id: "logs", t: { en: "Before you promote, look at the canary pod's logs. Would you send more users to it?", he: "לפני שאתה עושה promote, תסתכל על הלוגים של ה-Pod של ה-canary. היית שולח אליו עוד משתמשים?" },
        why: { en: "Every <code>POST /api/checkout</code> on 2.1.0 fails with 502: it looks for <code>payments.payments.svc</code>, a DNS name that doesn't exist. Only 20% of users saw it, and only for a minute. That is the whole point of a canary.", he: "כל <code>POST /api/checkout</code> ב-2.1.0 נכשל עם 502: הוא מחפש את <code>payments.payments.svc</code>, שם DNS שלא קיים. רק 20% מהמשתמשים ראו את זה, ורק לדקה. זה כל הרעיון של canary." },
        hints: [{ en: "Find the canary pod: <code>kubectl get pods -n shop</code> (the newest one), or the pod under the <code>canary</code> ReplicaSet in the tree.", he: "מצא את ה-Pod של ה-canary: <code>kubectl get pods -n shop</code> (החדש ביותר), או ה-Pod שמתחת ל-ReplicaSet המסומן <code>canary</code> בעץ." }, { en: "<code>kubectl logs &lt;canary-pod&gt; -n shop</code>", he: "<code>kubectl logs &lt;canary-pod&gt; -n shop</code>" }],
        check: (Q) => after(Q, /^k(ubectl)? argo rollouts set image checkout\b.*2\.1\.0/, /^k(ubectl)? logs\b/) },
      { id: "abort", t: { en: "Stop it: abort the rollout and look at the tree again. What is the status, and which pods serve users?", he: "תעצור: תעשה abort ל-rollout ותסתכל שוב על העץ. מה הסטטוס, ואילו Pod-ים משרתים משתמשים?" },
        why: { en: "<code>abort</code> scales the canary to 0 and the stable ReplicaSet back to 5 in seconds. The Rollout shows <b>Degraded</b> on purpose: the spec still asks for 2.1.0 but the cluster runs 2.0.3. It stays that way until the spec matches the stable version again.", he: "<code>abort</code> מוריד את ה-canary ל-0 ומחזיר את ה-ReplicaSet של ה-stable ל-5 תוך שניות. ה-Rollout מראה <b>Degraded</b> בכוונה: ה-spec עדיין מבקש 2.1.0 אבל ב-cluster רץ 2.0.3. זה נשאר כך עד שה-spec שוב תואם לגרסה היציבה." },
        hints: [{ en: "<code>kubectl argo rollouts abort checkout -n shop</code>", he: "<code>kubectl argo rollouts abort checkout -n shop</code>" }, { en: "Then <code>kubectl argo rollouts get rollout checkout -n shop</code>", he: "ואז <code>kubectl argo rollouts get rollout checkout -n shop</code>" }],
        check: (Q) => Q.ran(/^k(ubectl)? argo rollouts abort checkout\b/) && after(Q, /^k(ubectl)? argo rollouts abort checkout\b/, /^k(ubectl)? argo rollouts (get (rollout|ro)|status) checkout\b/) && /:2\.0\.3$/.test(roStableImg(Q)) },
      { id: "undo", t: { en: "Make the Rollout Healthy again without redeploying anything: point its spec back at the stable revision.", he: "תחזיר את ה-Rollout ל-Healthy בלי לעשות deploy מחדש לשום דבר: תחזיר את ה-spec שלו ל-revision היציב." },
        why: { en: "<code>undo</code> copies the previous revision's pod template into the spec. It matches the stable ReplicaSet, so nothing restarts and the status turns <b>Healthy</b>. Setting the image back to 2.0.3 does the same thing.", he: "<code>undo</code> מעתיק את ה-pod template של ה-revision הקודם לתוך ה-spec. הוא תואם ל-ReplicaSet היציב, אז שום דבר לא מתאתחל והסטטוס הופך ל-<b>Healthy</b>. החזרה של ה-image ל-2.0.3 עושה אותו דבר." },
        hints: [{ en: "<code>kubectl argo rollouts undo checkout -n shop</code>, then look at the tree.", he: "<code>kubectl argo rollouts undo checkout -n shop</code>, ואז תסתכל על העץ." }],
        check: (Q) => roPhase(Q) === "Healthy" && /:2\.0\.3$/.test(roImg(Q)) && Q.ran(/^k(ubectl)? argo rollouts (undo|set image) checkout\b/) && Q.ran(/^k(ubectl)? argo rollouts abort/) },
      { id: "analysis", t: { en: "No more humans reading logs at step 2. Read <code>checkout/analysis-template.yaml</code>, then edit <code>checkout/rollout.yaml</code>: replace the first <code>pause: {}</code> with an <b>analysis</b> step that uses the template <code>success-rate</code>. Apply both files.", he: "די לבני אדם שקוראים לוגים בצעד 2. קרא את <code>checkout/analysis-template.yaml</code>, ואז ערוך את <code>checkout/rollout.yaml</code>: תחליף את ה-<code>pause: {}</code> הראשון בצעד <b>analysis</b> שמשתמש ב-template בשם <code>success-rate</code>. תעשה apply לשני הקבצים." },
        why: { en: "The template asks Prometheus for the share of non-5xx requests every 20 s. Three good results pass the step; a second bad one fails it and the Rollout aborts by itself. The template is reusable: every service can reference it with its own <code>service-name</code> argument.", he: "ה-template שואל את Prometheus כל 20 שניות מה החלק של הבקשות שלא החזירו 5xx. שלוש תוצאות טובות מעבירות את הצעד; תוצאה רעה שנייה מכשילה אותו וה-Rollout עושה abort לבד. ה-template ניתן לשימוש חוזר: כל שירות יכול להפנות אליו עם ארגומנט <code>service-name</code> משלו." },
        hints: [{ en: "The step looks like this (keep the indentation of the other steps):<pre>        - analysis:\n            templates:\n              - templateName: success-rate</pre>", he: "הצעד נראה כך (תשמור על ההזחה של שאר הצעדים):<pre>        - analysis:\n            templates:\n              - templateName: success-rate</pre>" }, { en: "<code>kubectl apply -f checkout/</code> applies every file in the folder.", he: "<code>kubectl apply -f checkout/</code> מחיל את כל הקבצים בתיקייה." }],
        check: (Q) => { const r = ro(Q), st = get(r, "spec.strategy.canary.steps") || []; return !!Q.k.get("AnalysisTemplate", "success-rate", "shop") && st.some(s => s.analysis && (s.analysis.templates || []).some(t => t.templateName === "success-rate")) && roPhase(Q) === "Healthy"; } },
      { id: "auto", t: { en: "Ship 2.1.0 again and watch. This time don't touch anything: who stops it, and why?", he: "תשלח שוב את 2.1.0 ותעקוב. הפעם אל תיגע בשום דבר: מי עוצר את זה, ולמה?" },
        why: { en: "The analysis step started an <b>AnalysisRun</b>. It measured 0.62 twice, which is above <code>failureLimit: 1</code>, so it failed and the controller aborted the Rollout: canary at 0, stable back to 5, nobody paged. This is the same decision you made by hand, made in under a minute and every time.", he: "צעד ה-analysis הפעיל <b>AnalysisRun</b>. הוא מדד 0.62 פעמיים, וזה יותר מ-<code>failureLimit: 1</code>, אז הוא נכשל וה-controller עשה abort ל-Rollout: ה-canary ב-0, ה-stable חזר ל-5, ואף אחד לא קיבל page. זו אותה החלטה שקיבלת ביד, רק תוך פחות מדקה ובכל פעם." },
        hints: [{ en: "Same <code>set image</code> as before, then <code>get rollout ... --watch</code>.", he: "אותו <code>set image</code> כמו קודם, ואז <code>get rollout ... --watch</code>." }],
        check: (Q) => Q.k.list("AnalysisRun", "shop").some(a => get(a, "status.phase") === "Failed") && roPhase(Q) === "Degraded" && /:2\.0\.3$/.test(roStableImg(Q)) && Q.count(/^k(ubectl)? argo rollouts get (rollout|ro) checkout\b.*(--watch|\s-w\b)/) >= 2 },
      { id: "evidence", t: { en: "Find the evidence: list the AnalysisRuns and describe the failed one. What values did Prometheus return?", he: "מצא את הראיות: הצג את ה-AnalysisRuns ותעשה describe לזה שנכשל. אילו ערכים Prometheus החזיר?" },
        why: { en: "Each measurement is stored on the AnalysisRun with its value and time: <code>[0.62]</code>, the query, and the condition it was compared with. Paste that into the incident channel: it explains the rollback better than any opinion.", he: "כל מדידה נשמרת ב-AnalysisRun עם הערך והזמן שלה: <code>[0.62]</code>, השאילתה, והתנאי שאיתו השוו אותה. תדביק את זה בערוץ של התקלה: זה מסביר את ה-rollback יותר טוב מכל דעה." },
        hints: [{ en: "<code>kubectl get analysisrun -n shop</code>", he: "<code>kubectl get analysisrun -n shop</code>" }, { en: "<code>kubectl describe analysisrun &lt;name&gt; -n shop</code>", he: "<code>kubectl describe analysisrun &lt;name&gt; -n shop</code>" }],
        check: (Q) => Q.ran(/^k(ubectl)? get (ar|analysisruns?)(\.argoproj\.io)?\b/) && Q.ran(/^k(ubectl)? describe (ar|analysisruns?)(\.argoproj\.io)?\b/) },
      { id: "fix", t: { en: "The backend team fixed the service name in 2.1.1. Ship it, watch it pass the analysis and stop at 50%, then promote it to 100%.", he: "צוות ה-backend תיקן את שם השירות ב-2.1.1. תעלה אותו, תעקוב איך הוא עובר את ה-analysis ונעצר ב-50%, ואז תעשה לו promote ל-100%." },
        why: { en: "Three good measurements (0.993) passed the analysis, the Rollout moved to 50% and paused for a human at the last gate. <code>promote</code> finished it: the canary ReplicaSet became stable and the old one scaled to 0. <code>promote --full</code> would skip every remaining step, which you only want in an emergency.", he: "שלוש מדידות טובות (0.993) העבירו את ה-analysis, ה-Rollout עבר ל-50% ועצר לבן אדם בשער האחרון. <code>promote</code> סיים את זה: ה-ReplicaSet של ה-canary נהיה stable והישן ירד ל-0. <code>promote --full</code> היה מדלג על כל הצעדים שנשארו, ואת זה רוצים רק בחירום." },
        hints: [{ en: "<code>kubectl argo rollouts set image checkout checkout=registry.acme.io/checkout:2.1.1 -n shop</code>, then watch.", he: "<code>kubectl argo rollouts set image checkout checkout=registry.acme.io/checkout:2.1.1 -n shop</code>, ואז לעקוב." }, { en: "When it is Paused at 50%: <code>kubectl argo rollouts promote checkout -n shop</code>, and watch again.", he: "כשהוא Paused ב-50%: <code>kubectl argo rollouts promote checkout -n shop</code>, ושוב לעקוב." }],
        check: (Q) => roPhase(Q) === "Healthy" && /:2\.1\.1$/.test(roStableImg(Q)) && Q.k.list("AnalysisRun", "shop").some(a => get(a, "status.phase") === "Successful") && Q.ran(/^k(ubectl)? argo rollouts promote checkout\b/) },
      { id: "gitops", t: { en: "Decide how this fits a GitOps setup.", he: "החלט איך זה מתחבר ל-GitOps." },
        ask: {
          q: { en: "Argo CD will manage checkout from Git (rollout.yaml still says 2.0.3). How should releases work?", he: "Argo CD ינהל את checkout מ-Git (ב-rollout.yaml עדיין כתוב 2.0.3). איך releases צריכים לעבוד?" },
          options: [
            { en: "Keep using kubectl argo rollouts set image; Argo CD only creates the Rollout once", he: "להמשיך להשתמש ב-<code>kubectl argo rollouts set image</code>; Argo CD רק יוצר את ה-Rollout פעם אחת" },
            { en: "Change the image in Git and let Argo CD sync the Rollout; the Rollouts controller runs the canary and analysis. abort and promote stay as operational buttons, and a bad version is fixed with a new commit", he: "לשנות את ה-image ב-Git ולתת ל-Argo CD לעשות sync ל-Rollout; ה-controller של Rollouts מריץ את ה-canary ואת ה-analysis. abort ו-promote נשארים בתור כפתורים תפעוליים, וגרסה רעה מתוקנת עם commit חדש" },
            { en: "Turn the Rollout back into a Deployment, because Argo CD can't handle Rollouts", he: "להחזיר את ה-Rollout ל-Deployment, כי Argo CD לא יודע לטפל ב-Rollouts" }
          ],
          answer: 1,
          why: [{ en: "With self-heal on, Argo CD sees the live image differ from Git and puts 2.0.3 back, starting a new rollout you didn't ask for. Git must hold the version.", he: "כש-self-heal פעיל, Argo CD רואה שה-image החי שונה מ-Git ומחזיר את 2.0.3, וזה מתחיל rollout חדש שלא ביקשת. הגרסה חייבת להיות ב-Git." }, null, { en: "Argo CD has built-in health checks for Rollouts (Paused shows as Suspended, Degraded as Degraded) and is made by the same project.", he: "ל-Argo CD יש health checks מובנים ל-Rollouts (Paused מופיע כ-Suspended, Degraded כ-Degraded) והם מאותו פרויקט." }],
          explain: { en: "Right. Git says what version should run; Argo Rollouts decides how fast it may arrive. After an automatic abort, the app in Argo CD shows Degraded until Git points at a good version (revert or a fix commit). Promote/abort through the plugin don't change the spec, so they don't fight Argo CD.", he: "נכון. Git אומר איזו גרסה צריכה לרוץ; Argo Rollouts מחליט באיזה קצב היא מותרת להגיע. אחרי abort אוטומטי, ה-app ב-Argo CD מופיע כ-Degraded עד ש-Git מצביע על גרסה טובה (revert או commit עם תיקון). promote ו-abort דרך ה-plugin לא משנים את ה-spec, אז הם לא נלחמים ב-Argo CD." }
        },
        hints: [{ en: "Who should own the version: a person's terminal, or Git?", he: "מי צריך להחזיק את הגרסה: הטרמינל של מישהו, או Git?" }, { en: "Think about what self-heal does when the live spec differs from Git.", he: "תחשוב מה self-heal עושה כשה-spec החי שונה מ-Git." }] }
    ],
    debrief: {
      en: "You ran progressive delivery end to end. By hand: set image, watch the canary at 20%, read its logs, <code>abort</code>, <code>undo</code>. Then automated: an <b>AnalysisTemplate</b> turned \"looks bad\" into a Prometheus query and a threshold, the controller aborted 2.1.0 on its own with the numbers attached, and 2.1.1 passed and went to 100% after one <code>promote</code>. Takeaway: a canary is only as good as its metric; pick one that users feel (success rate, latency) and give it enough time and traffic to mean something.",
      he: "הרצת progressive delivery מקצה לקצה. ביד: set image, לעקוב אחרי ה-canary ב-20%, לקרוא את הלוגים שלו, <code>abort</code>, <code>undo</code>. אחר כך אוטומטית: <b>AnalysisTemplate</b> הפך את \"נראה רע\" לשאילתה של Prometheus ולסף, ה-controller עשה abort ל-2.1.0 לבד עם המספרים מצורפים, ו-2.1.1 עבר והגיע ל-100% אחרי <code>promote</code> אחד. השורה התחתונה: canary טוב בדיוק כמו המטריקה שלו; תבחר מטריקה שמשתמשים מרגישים (success rate, latency) ותן לה מספיק זמן ותעבורה כדי שתהיה משמעותית."
    },
    followups: [
      { level: 2, q: { en: "Canary vs blue-green: what is the difference, and when do you pick each?", he: "canary מול blue-green: מה ההבדל, ומתי בוחרים כל אחד?" }, a: { en: "Canary moves a growing share of traffic to the new version and watches metrics on real users; good for stateless services with enough traffic to measure. Blue-green runs the full new version next to the old one (preview Service), tests it, then switches all traffic at once and can switch back instantly; good when versions can't mix (schema, protocol) or traffic is too low for statistics. It needs double capacity during the switch.", he: "canary מעביר חלק הולך וגדל מהתעבורה לגרסה החדשה ומסתכל על מטריקות של משתמשים אמיתיים; מתאים לשירותים stateless עם מספיק תעבורה כדי למדוד. blue-green מריץ את הגרסה החדשה במלואה ליד הישנה (Service של preview), בודק אותה, ואז מעביר את כל התעבורה בבת אחת ויכול לחזור מיד; מתאים כשגרסאות לא יכולות להתערבב (schema, פרוטוקול) או כשיש מעט מדי תעבורה בשביל סטטיסטיקה. הוא צריך קיבולת כפולה בזמן המעבר." } },
      { level: 3, q: { en: "Without a traffic router, setWeight 20 with 3 replicas gives what weight, and why does it matter?", he: "בלי traffic router, מה המשקל ש-setWeight 20 עם 3 replicas נותן, ולמה זה חשוב?" }, a: { en: "Weight comes from pod counts: ceil(3 × 0.2) = 1 canary pod, so about a third of traffic, not 20%. Low replica counts make canaries coarse. Use a traffic router (Istio, Linkerd/SMI, NGINX, ALB, Gateway API plugin) so setWeight changes routing percentages independent of replicas, and setCanaryScale to control canary pod count separately.", he: "המשקל נובע ממספר ה-Pod-ים: ceil(3 × 0.2) = Pod אחד של canary, כלומר בערך שליש מהתעבורה, לא 20%. מעט replicas הופך canaries לגסים. תשתמש ב-traffic router (Istio, Linkerd/SMI, NGINX, ALB, plugin של Gateway API) כדי ש-setWeight ישנה אחוזי ניתוב בלי תלות ב-replicas, וב-setCanaryScale כדי לשלוט במספר ה-Pod-ים של ה-canary בנפרד." } },
      { level: 3, q: { en: "How do you design a good AnalysisTemplate?", he: "איך מתכננים AnalysisTemplate טוב?" }, a: { en: "Measure what users feel (error ratio, p99 latency) for the canary only (labels per revision, or compare canary vs stable), with enough traffic per interval to be meaningful; guard against no data (len(result) > 0, inconclusiveLimit) so an empty query doesn't pass; set failureLimit and count to balance speed against flakiness; and run a background analysis across all steps, not just one step. Test it by deploying a known-bad build on purpose.", he: "למדוד מה שמשתמשים מרגישים (יחס שגיאות, p99 latency) רק של ה-canary (labels לכל revision, או השוואה בין canary ל-stable), עם מספיק תעבורה בכל interval כדי שיהיה משמעותי; להגן מפני חוסר נתונים (<code>len(result) &gt; 0</code>, inconclusiveLimit) כדי ששאילתה ריקה לא תעבור; לקבוע failureLimit ו-count שמאזנים בין מהירות לרעש; ולהריץ background analysis לאורך כל הצעדים, לא רק בצעד אחד. לבדוק את זה על ידי deploy בכוונה של build שידוע שהוא רע." } },
      { level: 4, q: { en: "Your org wants automated canaries for 200 services. What do you standardize, and what do you leave to teams?", he: "הארגון רוצה canaries אוטומטיים ל-200 שירותים. מה אתה הופך לסטנדרט, ומה אתה משאיר לצוותים?" }, a: { en: "Standardize: a shared ClusterAnalysisTemplate library based on golden signals with consistent metric labels, a default step plan per tier, a traffic router per platform, dashboards and notifications on abort, and a Helm chart or Argo CD ApplicationSet that switches Deployments to Rollouts (or workloadRef). Leave to teams: thresholds tuned to their SLOs, extra business metrics, and step durations. Measure adoption, abort rates and false aborts, and treat flaky analysis as a bug.", he: "סטנדרט: ספרייה משותפת של ClusterAnalysisTemplate לפי golden signals עם labels עקביים במטריקות, תוכנית צעדים ברירת מחדל לכל tier, traffic router לכל פלטפורמה, dashboards והתראות על abort, ו-Helm chart או ApplicationSet של Argo CD שהופכים Deployments ל-Rollouts (או workloadRef). להשאיר לצוותים: ספים שמותאמים ל-SLOs שלהם, מטריקות עסקיות נוספות, ומשך הצעדים. למדוד אימוץ, שיעור aborts ו-aborts שגויים, ולהתייחס ל-analysis לא יציב כאל באג." } }
    ],
    solution: ["kubectl argo rollouts get rollout checkout -n shop", "kubectl get ro -n shop",
      "kubectl argo rollouts set image checkout checkout=registry.acme.io/checkout:2.1.0 -n shop",
      "kubectl argo rollouts get rollout checkout -n shop --watch",
      (Q) => { const p = canaryPod(Q, "2.1.0"); return "kubectl logs " + (p ? p.metadata.name : "x") + " -n shop"; },
      "kubectl argo rollouts abort checkout -n shop", "kubectl argo rollouts get rollout checkout -n shop",
      "kubectl argo rollouts undo checkout -n shop", "kubectl argo rollouts get rollout checkout -n shop",
      "cat checkout/analysis-template.yaml",
      { edit: CO + "/rollout.yaml", replace: [["        - setWeight: 20\n        - pause: {}            # wait for a human: kubectl argo rollouts promote\n", "        - setWeight: 20\n        - analysis:\n            templates:\n              - templateName: success-rate\n"]] },
      "kubectl apply -f checkout/",
      "kubectl argo rollouts set image checkout checkout=registry.acme.io/checkout:2.1.0 -n shop",
      "kubectl argo rollouts get rollout checkout -n shop --watch",
      "kubectl get analysisrun -n shop",
      (Q) => { const a = Q.k.list("AnalysisRun", "shop").find(x => get(x, "status.phase") === "Failed"); return "kubectl describe analysisrun " + (a ? a.metadata.name : "x") + " -n shop"; },
      "kubectl argo rollouts set image checkout checkout=registry.acme.io/checkout:2.1.1 -n shop",
      "kubectl argo rollouts get rollout checkout -n shop --watch",
      "kubectl argo rollouts promote checkout -n shop",
      "kubectl argo rollouts get rollout checkout -n shop --watch",
      { answer: "gitops" }]
  });

  // ======================================================================
  // 4. GitOps, Senior: Argo CD sync waves, hooks and app-of-apps
  // ======================================================================
  const PREPO = "https://github.com/acme/payments-deploy.git", PCFG = LAB + "/payments-deploy";
  const PAPI = "registry.acme.io/payments-api";
  const pAppYaml = (name, path, ns, auto) => `apiVersion: argoproj.io/v1alpha1
kind: Application
metadata:
  name: ${name}
  namespace: argocd
  finalizers:
    - resources-finalizer.argocd.argoproj.io
spec:
  project: default
  source:
    repoURL: ${PREPO}
    targetRevision: HEAD
    path: ${path}
  destination:
    server: https://kubernetes.default.svc
    namespace: ${ns}
` + (auto ? `  syncPolicy:
    automated:
      prune: true
      selfHeal: true
` : `  # no "automated": payments touches the ledger database, so a human runs every sync
  syncPolicy:
    syncOptions:
      - CreateNamespace=true
`);
  const pDeploy = (name, image, replicas) => `apiVersion: apps/v1
kind: Deployment
metadata:
  name: ${name}
  labels:
    app: ${name}
spec:
  replicas: ${replicas}
  selector:
    matchLabels:
      app: ${name}
  template:
    metadata:
      labels:
        app: ${name}
    spec:
      containers:
        - name: ${name}
          image: ${image}
          ports:
            - containerPort: 8080
          resources:
            requests:
              cpu: 100m
              memory: 128Mi
`;
  const pService = `apiVersion: v1
kind: Service
metadata:
  name: payments-api
spec:
  selector:
    app: payments-api
  ports:
    - name: http
      port: 80
      targetPort: 8080
`;
  const pMigrate = (tag) => `# Database migration for this release. Argo CD runs it as a hook on every sync.
apiVersion: batch/v1
kind: Job
metadata:
  name: payments-db-migrate
  annotations:
    argocd.argoproj.io/hook: Sync
    argocd.argoproj.io/hook-delete-policy: BeforeHookCreation
spec:
  backoffLimit: 1
  template:
    spec:
      restartPolicy: Never
      containers:
        - name: migrate
          image: registry.acme.io/payments-migrate:${tag}
`;
  const pBackup = `# Take a backup of the ledger before anything changes
apiVersion: batch/v1
kind: Job
metadata:
  name: payments-db-backup
spec:
  backoffLimit: 0
  template:
    spec:
      restartPolicy: Never
      containers:
        - name: backup
          image: registry.acme.io/payments-backup:1.0.0
          args: ["--database", "ledger", "--to", "s3://acme-backups/payments/"]
`;
  const pSim = (Q) => Q.argo.sim("payments") || {};
  const pFile = (Q, rel) => Y(Q.git.remoteFile(rel, PREPO));
  const ann = (o, k) => get(o, "metadata.annotations") ? o.metadata.annotations[k] : undefined;
  const wavesFixed = (mig, bak) => !!mig && !!bak && String(ann(mig, "argocd.argoproj.io/sync-wave")) === "-1" && ann(mig, "argocd.argoproj.io/hook") === "Sync" && ann(bak, "argocd.argoproj.io/hook") === "PreSync";
  const v21 = "PAY-1411: payments 2.1, add the refunds table";

  I.labs.push({
    id: "argocd-waves-hooks", topic: "gitops", level: 3, icon: "🌊", minutes: 40,
    title: { en: "Argo CD sync waves and hooks: migrate first, then deploy", he: "sync waves ו-hooks ב-Argo CD: קודם migrate, אחר כך deploy" },
    brief: {
      en: "The platform repo <code>payments-deploy</code> (cloned in your lab folder) is deployed with the <b>app-of-apps</b> pattern: a <code>root</code> Application creates one Application per service. <code>payments</code> syncs by hand only, because it touches the ledger database. The backend team pushed payments 2.0: a schema migration, a backup Job, and no more worker. If you sync it as it is, the new pods start before the migration. Put the steps in the right order, ship it, and handle the next release that fails halfway.",
      he: "ה-repo של הפלטפורמה <code>payments-deploy</code> (נמצא אצלך בתיקיית המעבדה) עולה בתבנית <b>app-of-apps</b>: Application בשם <code>root</code> יוצר Application אחד לכל שירות. <code>payments</code> עושה sync רק ביד, כי הוא נוגע ב-database של ה-ledger. צוות ה-backend עשה push ל-payments 2.0: migration ל-schema, Job של גיבוי, ובלי ה-worker. אם תעשה sync כמו שזה, ה-Pod-ים החדשים יעלו לפני ה-migration. תסדר את השלבים בסדר הנכון, תעלה את זה, ותטפל ב-release הבא שנכשל באמצע."
    },
    lessons: ["k8s-argocd", "k8s-gitops-at-scale", "db-migrations-zero-downtime"],
    commands: ["cd payments-deploy", "git pull | log --stat | show | add | commit -m | push | revert HEAD --no-edit", "argocd app list", "argocd app get <app>", "argocd app diff <app>", "argocd app sync <app> [--prune]", "argocd app history <app>", "kubectl get jobs,pods -n payments", "kubectl logs job/<name> -n payments"],
    view: ["k8s", "git", "argo"],
    tips: [
      { en: "Always <code>argocd app diff &lt;app&gt;</code> before a manual sync: it shows exactly what will change (exit code 1 means there are differences). Hooks are not in the diff: read them in Git.", he: "תמיד <code>argocd app diff &lt;app&gt;</code> לפני sync ידני: הוא מראה בדיוק מה ישתנה (קוד יציאה 1 אומר שיש הבדלים). hooks לא מופיעים ב-diff: תקרא אותם ב-Git." },
      { en: "Order inside one sync: phase (PreSync, Sync, PostSync), then <code>argocd.argoproj.io/sync-wave</code> (lowest first, default 0, negatives allowed), then kind (Namespace, ConfigMap... Deployment), then name. A wave starts only when the previous one is Healthy.", he: "הסדר בתוך sync אחד: phase (PreSync, Sync, PostSync), אחר כך <code>argocd.argoproj.io/sync-wave</code> (הנמוך קודם, ברירת מחדל 0, מותר שלילי), אחר כך kind (Namespace, ConfigMap... Deployment), ואז השם. wave מתחיל רק כשהקודם Healthy." },
      { en: "Put the ticket id in every commit message (<code>PAY-1423: ...</code>). In GitOps the Git log is the deploy log, and <code>argocd app history</code> points at those commits.", he: "תכניס את מספר הטיקט לכל הודעת commit (<code>PAY-1423: ...</code>). ב-GitOps ה-log של Git הוא יומן ה-deploy, ו-<code>argocd app history</code> מצביע על ה-commit-ים האלה." },
      { en: "<code>alias k=kubectl</code> and <code>alias a=argocd</code> save a lot of typing; in zsh, <code>argocd completion zsh</code> gives tab completion for app names.", he: "<code>alias k=kubectl</code> ו-<code>alias a=argocd</code> חוסכים הרבה הקלדה; ב-zsh, <code>argocd completion zsh</code> נותן השלמה עם Tab לשמות של apps." },
      { en: "A hung sync? <code>argocd app terminate-op &lt;app&gt;</code> stops the running operation; then find the hook with <code>kubectl get jobs</code>.", he: "sync תקוע? <code>argocd app terminate-op &lt;app&gt;</code> עוצר את הפעולה שרצה; אחר כך מוצאים את ה-hook עם <code>kubectl get jobs</code>." }
    ],
    stepSec: 3,
    setup(W, E) {
      const c = I.labCluster(W, E); E.argoInstall(W, c);
      W.payDb = 1;
      ["1.4.0", "2.0.0", "2.1.0"].forEach((v, i) => E.addImage(W, PAPI, v, { port: 8080, mem: 90, size: 60, paths: { "/": "payments " + v, "/healthz": "ok" }, logs: ["level=info msg=\"payments-api $VERSION starting\""], crashIf: () => (W.payDb || 1) < [1, 2, 3][i] ? `FATAL: ledger schema is at version ${W.payDb || 1}, payments-api ${v} needs version ${[1, 2, 3][i]} (did the migration run?)` : null }));
      E.addImage(W, "registry.acme.io/payments-worker", "1.4.0", { port: 8080, mem: 60, size: 40, logs: ["level=info msg=\"worker: polling settlement queue\""] });
      E.addImage(W, "registry.acme.io/payments-backup", "1.0.0", { mem: 30, size: 30, job: { sec: 6, logs: ["backup: pg_dump ledger ... 1.8 GiB", "backup: uploaded to s3://acme-backups/payments/ledger-20261218.dump"] }, logs: ["backup: connected to ledger"] });
      E.addImage(W, "registry.acme.io/payments-migrate", "2.0.0", { mem: 30, size: 30, job: { sec: 10, logs: ["migrate: applying 0007_ledger_v2 ... ok (7.4s)", "migrate: ledger schema is at version 2"], onDone: () => { W.payDb = Math.max(W.payDb || 1, 2); } }, logs: ["migrate: connected to ledger"] });
      E.addImage(W, "registry.acme.io/payments-migrate", "2.1.0", { mem: 30, size: 30, job: { sec: 5, fail: "migrate: applying 0008_refunds ...\nERROR: relation \"refunds\" already exists (SQLSTATE 42P07)\nmigrate: 0008 failed, transaction rolled back\nexit status 1" }, logs: ["migrate: connected to ledger"] });
      const v1 = { "apps/payments/deployment.yaml": pDeploy("payments-api", PAPI + ":1.4.0", 2), "apps/payments/service.yaml": pService, "apps/payments/worker.yaml": pDeploy("payments-worker", "registry.acme.io/payments-worker:1.4.0", 1) };
      E.gitInit(W, PCFG, { remote: PREPO, protected: true, commits: [
        { msg: "Bootstrap payments-deploy: root app-of-apps", files: { "README.md": "# payments-deploy\n\nArgo CD deploys this repo. argocd/root.yaml is applied once by hand; it creates everything in argocd/apps/.\n", "argocd/root.yaml": pAppYaml("root", "argocd/apps", "argocd", true) } },
        { msg: "PAY-1201: payments 1.4 with the settlement worker", files: Object.assign({ "argocd/apps/payments.yaml": pAppYaml("payments", "apps/payments", "payments", false) }, v1) }
      ] });
      E.apply(W, c, E.yaml.parseAll(pAppYaml("root", "argocd/apps", "argocd", true)).concat(E.yaml.parseAll(pAppYaml("payments", "apps/payments", "payments", false))));
      E.cmds.argocd(["argocd", "app", "sync", "payments"], { W, session: { tick() {} } });
      // payments 2.0 is already on the server; the student's clone is one commit behind
      E.gitPushRemote(W, PREPO, { msg: "PAY-1400: payments 2.0, ledger schema v2, drop the settlement worker", author: "Backend Team <backend@acme.io>", files: { "apps/payments/deployment.yaml": pDeploy("payments-api", PAPI + ":2.0.0", 2), "apps/payments/migrate-job.yaml": pMigrate("2.0.0"), "apps/payments/backup-job.yaml": pBackup, "apps/payments/worker.yaml": null } });
      // once 2.0 is live and the worker is gone, the backend team pushes 2.1
      W.gitopsLabTick = (W) => {
        if (W.pay21) return; const r = E.cluster(W); if (!r) return;
        const d = E.find(r, "Deployment", "payments-api", "payments");
        if (d && /:2\.0\.0$/.test(d.spec.template.spec.containers[0].image) && !E.find(r, "Deployment", "payments-worker", "payments")) { W.pay21 = true; E.gitSchedule(W, W.now + 12, PREPO, { msg: v21, author: "Backend Team <backend@acme.io>", files: { "apps/payments/deployment.yaml": pDeploy("payments-api", PAPI + ":2.1.0", 2), "apps/payments/migrate-job.yaml": pMigrate("2.1.0").replace("    argocd.argoproj.io/hook: Sync\n", "    argocd.argoproj.io/hook: Sync\n    argocd.argoproj.io/sync-wave: \"-1\"\n") } }); }
      };
    },
    editable: [PCFG + "/apps/payments/migrate-job.yaml", PCFG + "/apps/payments/backup-job.yaml", PCFG + "/apps/payments/deployment.yaml"],
    tasks: [
      { id: "map", t: { en: "Map what Argo CD manages: list the apps, look at <code>root</code>, and read the file that defines <code>payments</code> (go into the repo first: <code>cd payments-deploy</code>).", he: "תמפה מה Argo CD מנהל: הצג את ה-apps, תסתכל על <code>root</code>, וקרא את הקובץ שמגדיר את <code>payments</code> (קודם תיכנס ל-repo: <code>cd payments-deploy</code>)." },
        why: { en: "<code>root</code> watches <code>argocd/apps/</code>, and its only resources are other Applications. Adding a service = adding one YAML file there. <code>root</code> syncs automatically, but <code>payments</code> has no <code>automated</code> block: Argo CD shows it OutOfSync and waits for a human.", he: "<code>root</code> מסתכל על <code>argocd/apps/</code>, והמשאבים היחידים שלו הם Applications אחרים. להוסיף שירות = להוסיף שם קובץ YAML אחד. <code>root</code> עושה sync אוטומטי, אבל ל-<code>payments</code> אין בלוק <code>automated</code>: Argo CD מראה אותו OutOfSync ומחכה לבן אדם." },
        hints: [{ en: "<code>argocd app list</code>, then <code>argocd app get root</code>", he: "<code>argocd app list</code>, ואז <code>argocd app get root</code>" }, { en: "<code>cd payments-deploy</code>, then <code>cat argocd/apps/payments.yaml</code>", he: "<code>cd payments-deploy</code>, ואז <code>cat argocd/apps/payments.yaml</code>" }],
        check: (Q) => Q.ran(/^argocd app list\b/) && Q.ran(/^argocd app get (argocd\/)?root\b/) && Q.ran(/^(cat|less|nano|vi|vim|code|edit)\s+\S*argocd\/apps\/payments\.yaml/) },
      { id: "review", t: { en: "The backend team pushed payments 2.0. Pull it, read what changed, and ask Argo CD what a sync would change in the cluster.", he: "צוות ה-backend עשה push ל-payments 2.0. תמשוך את זה, קרא מה השתנה, ותשאל את Argo CD מה sync ישנה ב-cluster." },
        why: { en: "The commit adds two Jobs and changes the image, and removes <code>worker.yaml</code>. <code>argocd app diff</code> shows the Deployment change, the backup Job as a new resource, and the worker as something only in the cluster. The migration Job is missing from the diff: it is a <b>hook</b>, which Argo CD runs during a sync but never compares.", he: "ה-commit מוסיף שני Jobs ומשנה את ה-image, ומוחק את <code>worker.yaml</code>. <code>argocd app diff</code> מראה את השינוי ב-Deployment, את ה-Job של הגיבוי כמשאב חדש, ואת ה-worker כמשהו שקיים רק ב-cluster. ה-Job של ה-migration חסר ב-diff: הוא <b>hook</b>, ש-Argo CD מריץ בזמן sync אבל אף פעם לא משווה." },
        hints: [{ en: "<code>git pull</code>, then <code>git show --stat</code> or <code>git log --stat -n 1</code>", he: "<code>git pull</code>, ואז <code>git show --stat</code> או <code>git log --stat -n 1</code>" }, { en: "<code>argocd app diff payments</code>", he: "<code>argocd app diff payments</code>" }],
        check: (Q) => Q.ran(/^git pull\b/) && Q.ran(/^git (show|log)\b/) && Q.ran(/^argocd app diff (argocd\/)?payments\b/) },
      { id: "predict", t: { en: "Before you touch anything: what would a sync do right now?", he: "לפני שאתה נוגע במשהו: מה sync היה עושה עכשיו?" },
        ask: {
          q: { en: "None of the new files has a sync-wave. If you run argocd app sync payments now, what happens?", he: "לאף אחד מהקבצים החדשים אין sync-wave. אם תריץ עכשיו <code>argocd app sync payments</code>, מה יקרה?" },
          options: [
            { en: "Argo CD applies files in alphabetical order, so backup-job runs first, then deployment, then migrate-job", he: "Argo CD מחיל קבצים לפי סדר אלפביתי, אז backup-job רץ ראשון, אחר כך deployment, ואז migrate-job" },
            { en: "Everything lands in wave 0 together: the 2.0 pods start next to the migration and crash until it finishes; the backup is a plain Job, so it is not guaranteed to run first and can't be changed later (Job templates are immutable); and the worker stays because the sync has no --prune", he: "הכל נוחת ביחד ב-wave 0: ה-Pod-ים של 2.0 עולים במקביל ל-migration וקורסים עד שהוא מסתיים; הגיבוי הוא Job רגיל, אז אין הבטחה שירוץ ראשון ואי אפשר לשנות אותו אחר כך (ה-template של Job הוא immutable); וה-worker נשאר כי ל-sync אין <code>--prune</code>" },
            { en: "Argo CD refuses to sync a Job that has no hook annotation", he: "Argo CD מסרב לעשות sync ל-Job שאין לו annotation של hook" }
          ],
          answer: 1,
          why: [{ en: "File names don't matter. Order is phase, wave, kind, name; the migration is a Sync hook in wave 0, the same wave as the Deployment.", he: "שמות קבצים לא משנים. הסדר הוא phase, wave, kind, שם; ה-migration הוא Sync hook ב-wave 0, אותו wave כמו ה-Deployment." }, null, { en: "A Job without annotations is just a resource: Argo CD creates it and tracks it like a ConfigMap.", he: "Job בלי annotations הוא פשוט משאב: Argo CD יוצר אותו ועוקב אחריו כמו אחרי ConfigMap." }],
          explain: { en: "Right. Within a wave Argo CD applies everything together and then waits for health, so \"migrate before deploy\" has to be said explicitly: a lower wave or an earlier phase. You'll fix both Jobs now.", he: "נכון. בתוך wave אחד Argo CD מחיל הכל ביחד ורק אז מחכה ל-health, אז \"migrate לפני deploy\" צריך להיאמר במפורש: wave נמוך יותר או phase מוקדם יותר. עכשיו תתקן את שני ה-Jobs." }
        },
        hints: [{ en: "In what order does Argo CD apply resources that are all in the same wave?", he: "באיזה סדר Argo CD מחיל משאבים שכולם באותו wave?" }, { en: "Think about pods that start before the schema is ready.", he: "תחשוב על Pod-ים שעולים לפני שה-schema מוכן." }] },
      { id: "fix", t: { en: "Fix the order in the editor: the backup must run before anything else on every sync, and the migration must finish before the new pods start.", he: "תתקן את הסדר ב-editor: הגיבוי חייב לרוץ לפני כל דבר אחר בכל sync, וה-migration חייב להסתיים לפני שה-Pod-ים החדשים עולים." },
        why: { en: "<code>PreSync</code> runs before any resource is applied, on every sync; with <code>BeforeHookCreation</code> Argo CD deletes last run's Job first, so the immutable template is never a problem. Wave <code>-1</code> puts the migration hook one step before the Deployment (wave 0), and Argo CD waits for the Job to <b>complete</b> before it moves on.", he: "<code>PreSync</code> רץ לפני שאף משאב מוחל, בכל sync; עם <code>BeforeHookCreation</code> Argo CD מוחק קודם את ה-Job מהריצה הקודמת, אז ה-template שהוא immutable אף פעם לא בעיה. wave <code>-1</code> שם את ה-hook של ה-migration צעד אחד לפני ה-Deployment (wave 0), ו-Argo CD מחכה שה-Job <b>יסתיים</b> לפני שהוא ממשיך." },
        hints: [{ en: "In <code>apps/payments/backup-job.yaml</code> add under <code>metadata</code>:<pre>  annotations:\n    argocd.argoproj.io/hook: PreSync\n    argocd.argoproj.io/hook-delete-policy: BeforeHookCreation</pre>", he: "ב-<code>apps/payments/backup-job.yaml</code> תוסיף מתחת ל-<code>metadata</code>:<pre>  annotations:\n    argocd.argoproj.io/hook: PreSync\n    argocd.argoproj.io/hook-delete-policy: BeforeHookCreation</pre>" }, { en: "In <code>apps/payments/migrate-job.yaml</code> add one annotation: <code>argocd.argoproj.io/sync-wave: \"-1\"</code> (quoted: annotation values are strings).", he: "ב-<code>apps/payments/migrate-job.yaml</code> תוסיף annotation אחד: <code>argocd.argoproj.io/sync-wave: \"-1\"</code> (במירכאות: ערכים של annotations הם strings)." }],
        check: (Q) => wavesFixed(Y(Q.file(PCFG + "/apps/payments/migrate-job.yaml")), Y(Q.file(PCFG + "/apps/payments/backup-job.yaml"))) },
      { id: "push", t: { en: "Commit the fix with the ticket id <b>PAY-1423</b> at the start of the message, and push.", he: "תעשה commit לתיקון עם מספר הטיקט <b>PAY-1423</b> בתחילת ההודעה, ותעשה push." },
        why: { en: "Argo CD deploys what is in Git, not what is on your disk. The ticket id ties the deploy history (<code>argocd app history</code>, <code>git log</code>) to the change request, which is what an auditor and the next on-call ask for.", he: "Argo CD עושה deploy למה שיש ב-Git, לא למה שיש אצלך בדיסק. מספר הטיקט מחבר את היסטוריית ה-deploy (<code>argocd app history</code>, <code>git log</code>) לבקשת השינוי, וזה מה שמבקר ה-audit וה-on-call הבא מבקשים." },
        hints: [{ en: "<code>git add apps/payments</code>, then <code>git commit -m \"PAY-1423: run the backup PreSync and the migration in wave -1\"</code>", he: "<code>git add apps/payments</code>, ואז <code>git commit -m \"PAY-1423: run the backup PreSync and the migration in wave -1\"</code>" }, { en: "<code>git push</code>", he: "<code>git push</code>" }],
        check: (Q) => wavesFixed(pFile(Q, "apps/payments/migrate-job.yaml"), pFile(Q, "apps/payments/backup-job.yaml")) && Q.git.newCommits(PREPO).some(c => /^PAY-1423\b/.test(c.msg)) },
      { id: "sync", t: { en: "Sync payments and read the output: in what order did things run?", he: "תעשה sync ל-payments ותקרא את הפלט: באיזה סדר הדברים רצו?" },
        why: { en: "Backup (PreSync) → migration (Sync hook, wave -1, waited until Complete) → Deployment and Service (wave 0, waited until Healthy). The 2.0 pods found the schema at version 2 and never crashed. The HOOK column shows which rows were hooks.", he: "גיבוי (PreSync) ← migration (Sync hook ב-wave -1, Argo CD חיכה עד Complete) ← Deployment ו-Service (wave 0, חיכה עד Healthy). ה-Pod-ים של 2.0 מצאו את ה-schema בגרסה 2 ואף פעם לא קרסו. עמודת HOOK מראה אילו שורות היו hooks." },
        hints: [{ en: "<code>argocd app sync payments</code>", he: "<code>argocd app sync payments</code>" }, { en: "Then <code>kubectl get jobs,pods -n payments</code>", he: "ואז <code>kubectl get jobs,pods -n payments</code>" }],
        check: (Q) => { const s = pSim(Q), L = s.syncLog || [], i = (re) => L.findIndex(x => re.test(x.name)); const b = i(/backup/), m = i(/migrate/), d = i(/^payments-api$/); return !!s.op && s.op.phase === "Succeeded" && b >= 0 && m > b && d > m && /:2\.0\.0$/.test(Q.k.image("payments-api", "payments") || "") && Q.k.deployReady("payments-api", "payments") && Q.ran(/^argocd app sync (argocd\/)?payments\b/); } },
      { id: "prune", t: { en: "The app is still OutOfSync. Find out why and finish the job.", he: "ה-app עדיין OutOfSync. תברר למה ותסיים את העבודה." },
        why: { en: "The worker Deployment is no longer in Git, but a sync without prune never deletes: Argo CD marks it <b>requires pruning</b>. Deleting is opt-in on purpose, because a file removed by mistake would otherwise delete production. <code>--prune</code> says \"yes, delete what Git dropped\".", he: "ה-Deployment של ה-worker כבר לא ב-Git, אבל sync בלי prune אף פעם לא מוחק: Argo CD מסמן אותו <b>requires pruning</b>. המחיקה היא opt-in בכוונה, כי אחרת קובץ שנמחק בטעות היה מוחק את production. <code>--prune</code> אומר \"כן, תמחק את מה ש-Git הוריד\"." },
        hints: [{ en: "<code>argocd app get payments</code>: look at the worker row.", he: "<code>argocd app get payments</code>: תסתכל על השורה של ה-worker." }, { en: "<code>argocd app sync payments --prune</code>", he: "<code>argocd app sync payments --prune</code>" }],
        check: (Q) => !Q.k.get("Deployment", "payments-worker", "payments") && Q.ran(/^argocd app sync (argocd\/)?payments\b.*--prune/) && pSim(Q).sync === "Synced" },
      { id: "history", t: { en: "Look at the deploy history of payments, then wait for the backend team's next push and pull it.", he: "תסתכל על היסטוריית ה-deploy של payments, ואז תחכה ל-push הבא של צוות ה-backend ותמשוך אותו." },
        why: { en: "Each successful sync is a history row pointing at a commit SHA, which you can match with <code>git log --oneline</code>. That is the answer to \"what was running at 14:05?\".", he: "כל sync מוצלח הוא שורה בהיסטוריה שמצביעה על SHA של commit, ואפשר להתאים אותו ל-<code>git log --oneline</code>. זו התשובה ל-\"מה רץ ב-14:05?\"." },
        hints: [{ en: "<code>argocd app history payments</code>", he: "<code>argocd app history payments</code>" }, { en: "<code>sleep 15</code>, then <code>git pull</code> and <code>git log --oneline</code>", he: "<code>sleep 15</code>, ואז <code>git pull</code> ו-<code>git log --oneline</code>" }],
        check: (Q) => Q.ran(/^argocd app history (argocd\/)?payments\b/) && (() => { const r = Q.git.repo(PCFG), h = r && r.commits.find(c => c.sha === r.head); return !!h && h.msg.startsWith("PAY-1411"); })() },
      { id: "fail", t: { en: "Sync payments 2.1. Watch it fail. What is running now?", he: "תעשה sync ל-payments 2.1. תראה אותו נכשל. מה רץ עכשיו?" },
        why: { en: "The migration hook failed in wave -1, so the operation stopped there: wave 0 never ran, and the 2.0 pods were never touched. That is the point of putting the migration in its own wave: a bad migration can't take the app down with it.", he: "ה-hook של ה-migration נכשל ב-wave -1, אז הפעולה נעצרה שם: wave 0 אף פעם לא רץ, וב-Pod-ים של 2.0 לא נגעו. זו כל המטרה של לשים את ה-migration ב-wave משלו: migration רע לא יכול להפיל איתו את האפליקציה." },
        hints: [{ en: "<code>argocd app sync payments</code>", he: "<code>argocd app sync payments</code>" }, { en: "Then <code>kubectl get pods -n payments</code>", he: "ואז <code>kubectl get pods -n payments</code>" }],
        check: (Q) => { const s = pSim(Q), head = Q.git.remoteHead(PREPO); return !!s.op && s.op.phase === "Failed" && !!head && s.op.revision === head.sha && /:2\.0\.0$/.test(Q.k.image("payments-api", "payments") || "") && Q.k.deployReady("payments-api", "payments"); } },
      { id: "logs", t: { en: "Read why the migration failed.", he: "קרא למה ה-migration נכשל." },
        why: { en: "<code>relation \"refunds\" already exists</code>: someone created the table by hand in production last week. The migration is not idempotent (<code>CREATE TABLE IF NOT EXISTS</code>), so the backend team needs to fix it.", he: "<code>relation \"refunds\" already exists</code>: מישהו יצר את הטבלה ביד ב-production בשבוע שעבר. ה-migration לא idempotent (<code>CREATE TABLE IF NOT EXISTS</code>), אז צוות ה-backend צריך לתקן אותו." },
        hints: [{ en: "The failed Job is still there because of BeforeHookCreation.", he: "ה-Job שנכשל עדיין שם בגלל BeforeHookCreation." }, { en: "<code>kubectl logs job/payments-db-migrate -n payments</code>", he: "<code>kubectl logs job/payments-db-migrate -n payments</code>" }],
        check: (Q) => after(Q, /^argocd app sync (argocd\/)?payments\b/, /^k(ubectl)? logs\b.*payments-db-migrate/) && pSim(Q).op && pSim(Q).op.phase === "Failed" },
      { id: "rollback", t: { en: "Decide what to do about the failed release.", he: "החלט מה לעשות עם ה-release שנכשל." },
        ask: {
          q: { en: "Users are fine on 2.0, Git says 2.1, payments is OutOfSync. What now?", he: "המשתמשים בסדר על 2.0, ב-Git כתוב 2.1, ו-payments הוא OutOfSync. מה עכשיו?" },
          options: [
            { en: "argocd app rollback payments to the previous history id", he: "<code>argocd app rollback payments</code> ל-id הקודם בהיסטוריה" },
            { en: "Nothing runs broken, so no rollback: revert the 2.1 commit in Git (or wait for a fixed migration), push, and sync, so Git again describes what runs", he: "שום דבר לא רץ שבור, אז אין צורך ב-rollback: לעשות revert ל-commit של 2.1 ב-Git (או לחכות ל-migration מתוקן), push, ו-sync, כדי ש-Git שוב יתאר את מה שרץ" },
            { en: "Delete the failed Job and sync again until it passes", he: "למחוק את ה-Job שנכשל ולעשות sync שוב עד שזה עובר" }
          ],
          answer: 1,
          why: [{ en: "It would redeploy 2.0, which is already running, and leaves Git still saying 2.1: the next sync tries 2.1 again.", he: "זה יעשה deploy מחדש ל-2.0, שכבר רץ, ומשאיר את Git עדיין עם 2.1: ה-sync הבא ינסה שוב את 2.1." }, null, { en: "The migration will fail the same way every time: the table exists. Retrying a deterministic failure only adds noise.", he: "ה-migration ייכשל באותה צורה בכל פעם: הטבלה קיימת. ניסיון חוזר של כישלון דטרמיניסטי רק מוסיף רעש." }],
          explain: { en: "Right. The failed wave protected users, so there is nothing to roll back in the cluster; the problem is that Git describes a release that can't be applied. Fix forward in Git: revert now, and let the backend team re-submit 2.1 with an idempotent migration.", he: "נכון. ה-wave שנכשל הגן על המשתמשים, אז אין מה להחזיר ב-cluster; הבעיה היא ש-Git מתאר release שאי אפשר להחיל. תתקן קדימה ב-Git: revert עכשיו, ושצוות ה-backend יגיש שוב את 2.1 עם migration שהוא idempotent." }
        },
        hints: [{ en: "Is anything actually broken for users right now?", he: "האם משהו באמת שבור למשתמשים עכשיו?" }, { en: "Which option makes Git match what runs?", he: "איזו אפשרות גורמת ל-Git להתאים למה שרץ?" }] },
      { id: "revert", t: { en: "Revert the 2.1 commit, push, sync, and check that payments is Synced and Healthy again.", he: "תעשה revert ל-commit של 2.1, push, sync, ותבדוק ש-payments שוב Synced ו-Healthy." },
        why: { en: "<code>git revert</code> adds a new commit that undoes 2.1, so history stays honest (no force-push on a protected branch). The sync ran the PreSync backup and the 2.0 migration again: hooks run on every sync, which is why they must be idempotent.", he: "<code>git revert</code> מוסיף commit חדש שמבטל את 2.1, כך שההיסטוריה נשארת אמינה (בלי force-push ל-branch מוגן). ה-sync הריץ שוב את הגיבוי של PreSync ואת ה-migration של 2.0: hooks רצים בכל sync, ובגלל זה הם חייבים להיות idempotent." },
        hints: [{ en: "<code>git revert HEAD --no-edit</code>, then <code>git push</code>", he: "<code>git revert HEAD --no-edit</code>, ואז <code>git push</code>" }, { en: "<code>argocd app sync payments</code>, then <code>argocd app get payments</code>", he: "<code>argocd app sync payments</code>, ואז <code>argocd app get payments</code>" }],
        check: (Q) => { const s = pSim(Q), head = Q.git.remoteHead(PREPO); return !!head && /^Revert "PAY-1411/.test(head.msg) && !!s.op && s.op.phase === "Succeeded" && s.revision === head.sha && s.sync === "Synced" && s.health === "Healthy"; } }
    ],
    debrief: {
      en: "You ordered a release with Argo CD's own tools: a <b>PreSync</b> hook for the backup, a <b>sync wave</b> to run the migration before the Deployment, <b>BeforeHookCreation</b> so Jobs can run again, and <code>--prune</code> to remove what Git dropped. Then a failing migration stopped the sync at wave -1 with users untouched, and you fixed forward in Git with a revert instead of a cluster rollback. Takeaway: waves and hooks turn \"deploy\" into a pipeline inside the cluster; make every step idempotent, because it will run again.",
      he: "סידרת release עם הכלים של Argo CD עצמו: hook מסוג <b>PreSync</b> לגיבוי, <b>sync wave</b> כדי להריץ את ה-migration לפני ה-Deployment, <b>BeforeHookCreation</b> כדי ש-Jobs יוכלו לרוץ שוב, ו-<code>--prune</code> כדי להסיר את מה ש-Git הוריד. אחר כך migration שנכשל עצר את ה-sync ב-wave -1 בלי לפגוע במשתמשים, ותיקנת קדימה ב-Git עם revert במקום rollback ב-cluster. השורה התחתונה: waves ו-hooks הופכים \"deploy\" ל-pipeline בתוך ה-cluster; תדאג שכל שלב יהיה idempotent, כי הוא ירוץ שוב."
    },
    followups: [
      { level: 2, q: { en: "What is the difference between a sync wave and a sync hook?", he: "מה ההבדל בין sync wave לבין sync hook?" }, a: { en: "A wave orders normal resources (and Sync hooks) inside the Sync phase: lower waves are applied and must be healthy before higher ones start. A hook is a resource that is not part of the app's desired state: it runs at a phase (PreSync, Sync, PostSync, SyncFail, PostDelete), is not compared or pruned, and is cleaned up by its delete policy. Use hooks for one-off actions (backup, migration, smoke test), waves for ordering long-lived resources (CRDs before CRs, a DB before the app).", he: "wave מסדר משאבים רגילים (ו-Sync hooks) בתוך ה-phase של Sync: waves נמוכים מוחלים וחייבים להיות healthy לפני שהגבוהים מתחילים. hook הוא משאב שהוא לא חלק מהמצב הרצוי של ה-app: הוא רץ ב-phase מסוים (PreSync, Sync, PostSync, SyncFail, PostDelete), לא משווים אותו ולא עושים לו prune, והוא מנוקה לפי מדיניות המחיקה שלו. hooks לפעולות חד-פעמיות (גיבוי, migration, smoke test), waves לסידור משאבים ארוכי טווח (CRDs לפני CRs, DB לפני האפליקציה)." } },
      { level: 3, q: { en: "How do Helm hooks behave when Argo CD renders the chart?", he: "איך hooks של Helm מתנהגים כש-Argo CD מרנדר את ה-chart?" }, a: { en: "Argo CD runs helm template, so Helm never executes hooks; Argo CD maps them: pre-install/pre-upgrade become PreSync, post-install/post-upgrade become PostSync, helm.sh/hook-weight becomes the wave, delete policies are mapped. pre-delete/post-delete and rollback hooks have no exact equivalent (PostDelete exists in newer Argo CD). Charts that rely on lookup or .Release.IsInstall behave differently, because every Argo CD render looks like a fresh install.", he: "Argo CD מריץ helm template, אז Helm אף פעם לא מריץ hooks; Argo CD ממפה אותם: pre-install/pre-upgrade הופכים ל-PreSync, post-install/post-upgrade הופכים ל-PostSync, <code>helm.sh/hook-weight</code> הופך ל-wave, ומדיניות המחיקה ממופה. ל-hooks של pre-delete/post-delete ושל rollback אין מקבילה מדויקת (PostDelete קיים בגרסאות חדשות של Argo CD). charts שמסתמכים על lookup או על <code>.Release.IsInstall</code> מתנהגים אחרת, כי כל רינדור של Argo CD נראה כמו התקנה חדשה." } },
      { level: 3, q: { en: "App-of-apps vs ApplicationSet: when do you use which?", he: "app-of-apps מול ApplicationSet: מתי משתמשים בכל אחד?" }, a: { en: "App-of-apps: a parent Application whose manifests are Applications; every child is hand-written, so each can differ freely, and it can also bootstrap platform add-ons in waves. ApplicationSet: a template plus generators (list, git directories/files, clusters, matrix, PR) creates many similar Applications; good for N services × M clusters with one shape. Many platforms use both: an app-of-apps to bootstrap, ApplicationSets for the fleet.", he: "app-of-apps: Application אב שה-manifests שלו הם Applications; כל ילד נכתב ביד, אז כל אחד יכול להיות שונה בחופשיות, וזה גם יכול לעשות bootstrap לרכיבי פלטפורמה ב-waves. ApplicationSet: template ועוד generators (list, תיקיות/קבצים ב-git, clusters, matrix, PR) יוצר הרבה Applications דומים; מתאים ל-N שירותים כפול M clusters באותה צורה. הרבה פלטפורמות משתמשות בשניהם: app-of-apps ל-bootstrap, ו-ApplicationSets לצי." } },
      { level: 4, q: { en: "Design the release flow for a service whose migrations can take 40 minutes.", he: "תכנן את תהליך ה-release לשירות שה-migrations שלו יכולים לקחת 40 דקות." }, a: { en: "Decouple schema from code: expand/contract migrations shipped and run ahead of the code release, by a dedicated pipeline or a migration operator with online schema change tooling, lock and statement timeouts, progress reporting and pausing; the app release then only needs a quick compatibility check (a PreSync Job that verifies the schema version, not one that changes it). Argo CD sync timeouts and hook deadlines must exceed realistic durations, or the sync is retried mid-migration. Document who may terminate a running migration and how to resume it.", he: "להפריד schema מקוד: migrations של expand/contract שעולים ורצים לפני ה-release של הקוד, דרך pipeline ייעודי או operator ל-migrations עם כלים לשינוי schema אונליין, lock ו-statement timeouts, דיווח התקדמות ואפשרות לעצור; ה-release של האפליקציה צריך אז רק בדיקת תאימות מהירה (Job של PreSync שמוודא את גרסת ה-schema, לא כזה שמשנה אותה). ה-timeouts של sync ב-Argo CD וה-deadlines של hooks חייבים להיות ארוכים מהזמנים הריאליים, אחרת ה-sync ינסה שוב באמצע migration. לתעד מי רשאי לעצור migration שרץ ואיך ממשיכים אותו." } }
    ],
    solution: ["argocd app list", "argocd app get root", "cd payments-deploy", "cat argocd/apps/payments.yaml",
      "git pull", "git show --stat", "argocd app diff payments", { answer: "predict" },
      { edit: PCFG + "/apps/payments/backup-job.yaml", replace: [["  name: payments-db-backup\n", "  name: payments-db-backup\n  annotations:\n    argocd.argoproj.io/hook: PreSync\n    argocd.argoproj.io/hook-delete-policy: BeforeHookCreation\n"]] },
      { edit: PCFG + "/apps/payments/migrate-job.yaml", replace: [["    argocd.argoproj.io/hook: Sync\n", "    argocd.argoproj.io/hook: Sync\n    argocd.argoproj.io/sync-wave: \"-1\"\n"]] },
      "git add apps/payments", "git commit -m \"PAY-1423: run the backup PreSync and the migration in wave -1\"", "git push",
      "argocd app sync payments", "kubectl get jobs,pods -n payments",
      "argocd app get payments", "argocd app sync payments --prune",
      "argocd app history payments", "sleep 15", "git pull", "git log --oneline",
      "argocd app sync payments", "kubectl get pods -n payments",
      "kubectl logs job/payments-db-migrate -n payments", { answer: "rollback" },
      "git revert HEAD --no-edit", "git push", "argocd app sync payments", "argocd app get payments"]
  });

  // ======================================================================
  // 5. GitOps, Staff: drift, self-heal, ignoreDifferences and the break-glass
  // ======================================================================
  const SREPO = "https://github.com/acme/shop-gitops.git", SCFG = LAB + "/shop-gitops";
  const sApp = (name, path, ns, extra) => `apiVersion: argoproj.io/v1alpha1
kind: Application
metadata:
  name: ${name}
  namespace: argocd
  finalizers:
    - resources-finalizer.argocd.argoproj.io
spec:
  project: default
  source:
    repoURL: ${SREPO}
    targetRevision: HEAD
    path: ${path}
  destination:
    server: https://kubernetes.default.svc
    namespace: ${ns}
  syncPolicy:
    automated:
      prune: true
      selfHeal: true
    syncOptions:
      - CreateNamespace=true
${extra || ""}`;
  const sDeploy = `apiVersion: apps/v1
kind: Deployment
metadata:
  name: orders
  labels:
    app: orders
spec:
  replicas: 3          # the floor for a fresh cluster (DR runbook); the HPA scales above it
  selector:
    matchLabels:
      app: orders
  template:
    metadata:
      labels:
        app: orders
    spec:
      containers:
        - name: orders
          image: registry.acme.io/orders:2.1.0
          envFrom:
            - configMapRef:
                name: orders-config
          ports:
            - containerPort: 8080
          resources:
            requests:
              cpu: 100m
              memory: 128Mi
`;
  const sHpa = `apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: orders
spec:
  scaleTargetRef:
    apiVersion: apps/v1
    kind: Deployment
    name: orders
  minReplicas: 3
  maxReplicas: 10
  metrics:
    - type: Resource
      resource:
        name: cpu
        target:
          type: Utilization
          averageUtilization: 70
`;
  const sCm = `apiVersion: v1
kind: ConfigMap
metadata:
  name: orders-config
data:
  LOG_LEVEL: info
  PAYMENTS_URL: http://payments-api.payments.svc
`;
  const sSim = (Q, n) => Q.argo.sim(n) || {};
  const autoOf = (Q, n) => !!get(Q.argo.app(n), "spec.syncPolicy.automated");
  const healOf = (Q, n) => !!get(Q.argo.app(n), "spec.syncPolicy.automated.selfHeal");
  const logLevel = (Q) => get(Q.k.get("ConfigMap", "orders-config", "orders"), "data.LOG_LEVEL");
  const ignoresReplicas = (app) => (get(app, "spec.ignoreDifferences") || []).some(r => r.kind === "Deployment" && (r.jsonPointers || []).includes("/spec/replicas")) && (get(app, "spec.syncPolicy.syncOptions") || []).includes("RespectIgnoreDifferences=true");

  I.labs.push({
    id: "gitops-drift-selfheal", topic: "gitops", level: 4, icon: "🧲", minutes: 35,
    title: { en: "Drift and self-heal: when GitOps fights you during an incident", he: "drift ו-self-heal: כש-GitOps נלחם בך בזמן תקלה" },
    brief: {
      en: "<code>shop-gitops</code> deploys <code>orders</code> through an app-of-apps: the root app <code>platform</code> owns the Application <code>orders</code>, and both have <b>auto-sync with self-heal</b>. Since the HPA went in, the orders pods keep scaling up and down, and the Argo CD UI blinks OutOfSync all day. Stop that fight properly, see self-heal undo a manual change, and then practice what on-call does when self-heal undoes a hotfix in the middle of an incident.",
      he: "<code>shop-gitops</code> עושה deploy ל-<code>orders</code> דרך app-of-apps: ה-app הראשי <code>platform</code> מחזיק את ה-Application בשם <code>orders</code>, ולשניהם יש <b>auto-sync עם self-heal</b>. מאז שה-HPA נכנס, ה-Pod-ים של orders עולים ויורדים כל הזמן, וה-UI של Argo CD מהבהב OutOfSync כל היום. תעצור את המלחמה הזאת כמו שצריך, תראה את self-heal מבטל שינוי ידני, ואז תתרגל מה on-call עושה כש-self-heal מבטל hotfix באמצע תקלה."
    },
    lessons: ["k8s-argocd", "k8s-autoscaler-vs-gitops", "k8s-hpa-deep"],
    commands: ["cd shop-gitops", "kubectl get hpa,deploy -n orders", "argocd app get <app>", "argocd app diff <app>", "git add | commit -m | push", "kubectl edit configmap orders-config -n orders", "kubectl get cm orders-config -n orders -o yaml", "argocd app set <app> --sync-policy none", "argocd app set <app> --sync-policy automated --self-heal --auto-prune", "sleep 20"],
    view: ["k8s", "git", "argo"],
    tips: [
      { en: "During an incident, stop GitOps <b>top-down</b>: <code>argocd app set &lt;root&gt; --sync-policy none</code> first, then the child. A parent with self-heal puts the child's policy back within seconds.", he: "בזמן תקלה, תעצור את GitOps <b>מלמעלה למטה</b>: קודם <code>argocd app set &lt;root&gt; --sync-policy none</code>, ורק אז את הילד. אב עם self-heal מחזיר את המדיניות של הילד תוך שניות." },
      { en: "Write every manual change in the incident channel the moment you make it (\"14:02 paused platform + orders, LOG_LEVEL=debug by hand\"). Whoever re-enables sync must know what it will undo.", he: "תכתוב כל שינוי ידני בערוץ של התקלה ברגע שאתה עושה אותו (\"14:02 עצרתי את platform ואת orders, LOG_LEVEL=debug ביד\"). מי שמפעיל את ה-sync מחדש חייב לדעת מה הוא יבטל." },
      { en: "<code>argocd app diff &lt;app&gt;</code> before re-enabling auto-sync shows exactly which manual changes are about to be reverted.", he: "<code>argocd app diff &lt;app&gt;</code> לפני שמפעילים שוב auto-sync מראה בדיוק אילו שינויים ידניים עומדים להתבטל." },
      { en: "<code>export KUBE_EDITOR=\"code --wait\"</code> (or nano) makes <code>kubectl edit</code> open your editor of choice.", he: "<code>export KUBE_EDITOR=\"code --wait\"</code> (או nano) גורם ל-<code>kubectl edit</code> לפתוח את העורך שאתה מעדיף." },
      { en: "Commit messages start with the ticket: <code>ORD-88: ignore HPA-owned replicas</code>. When self-heal surprises someone, the Git log is where they look first.", he: "הודעות commit מתחילות בטיקט: <code>ORD-88: ignore HPA-owned replicas</code>. כש-self-heal מפתיע מישהו, ה-log של Git הוא המקום הראשון שהוא מסתכל בו." }
    ],
    stepSec: 3,
    setup(W, E) {
      const c = I.labCluster(W, E); E.argoInstall(W, c);
      E.addImage(W, "registry.acme.io/orders", "2.1.0", { port: 8080, mem: 80, size: 70, paths: { "/": "orders 2.1.0", "/healthz": "ok" }, logs: ["level=$LOG_LEVEL msg=\"orders 2.1.0 listening on :8080\""] });
      E.gitInit(W, SCFG, { remote: SREPO, protected: true, commits: [
        { msg: "Bootstrap shop-gitops: platform root app", files: { "README.md": "# shop-gitops\n\nargocd/platform.yaml is the root (app-of-apps). Every file in argocd/apps/ is an Application.\n", "argocd/platform.yaml": sApp("platform", "argocd/apps", "argocd") } },
        { msg: "ORD-61: orders 2.1 with config", files: { "argocd/apps/orders.yaml": sApp("orders", "apps/orders", "orders"), "apps/orders/deployment.yaml": sDeploy, "apps/orders/configmap.yaml": sCm } },
        { msg: "ORD-80: autoscale orders on CPU", files: { "apps/orders/hpa.yaml": sHpa } }
      ] });
      E.apply(W, c, E.yaml.parseAll(sApp("platform", "argocd/apps", "argocd")));
      W.hpaLoad["orders/orders"] = 450; // about 7 pods' worth of CPU at a 70% target
    },
    warmup: 60,
    editable: [SCFG + "/argocd/apps/orders.yaml", SCFG + "/apps/orders/deployment.yaml", SCFG + "/apps/orders/configmap.yaml"],
    tasks: [
      { id: "observe", t: { en: "Watch the fight: look at the HPA and the Deployment a few times, then ask Argo CD what differs.", he: "תסתכל על המלחמה: תבדוק את ה-HPA ואת ה-Deployment כמה פעמים, ואז תשאל את Argo CD מה שונה." },
        why: { en: "The HPA wants about 7 pods for this load and sets <code>spec.replicas: 7</code>. Git says 3, <code>orders</code> has self-heal, so Argo CD writes 3 back within seconds, and the HPA raises it again 15 s later. Pods are created and killed in a loop: the users pay for it in latency.", he: "ה-HPA רוצה בערך 7 Pod-ים לעומס הזה וקובע <code>spec.replicas: 7</code>. ב-Git כתוב 3, ל-<code>orders</code> יש self-heal, אז Argo CD כותב בחזרה 3 תוך שניות, וה-HPA מעלה שוב אחרי 15 שניות. Pod-ים נוצרים ונהרגים בלולאה: המשתמשים משלמים על זה ב-latency." },
        hints: [{ en: "<code>kubectl get hpa,deploy -n orders</code>, <code>sleep 10</code>, and again. The REPLICAS number jumps; <code>kubectl get events -n orders</code> shows the loop of SuccessfulRescale and SuccessfulDelete.", he: "<code>kubectl get hpa,deploy -n orders</code>, <code>sleep 10</code>, ושוב. המספר ב-REPLICAS קופץ; <code>kubectl get events -n orders</code> מראה את הלולאה של SuccessfulRescale ו-SuccessfulDelete." }, { en: "<code>argocd app diff orders</code> (run it right after the HPA scaled up)", he: "<code>argocd app diff orders</code> (תריץ את זה מיד אחרי שה-HPA הגדיל)" }],
        check: (Q) => (Q.count(/^k(ubectl)? get\b.*\b(hpa|horizontalpodautoscalers?)\b/) >= 2 || Q.ran(/^k(ubectl)? get (events|ev)\b/)) && Q.ran(/^argocd app diff (argocd\/)?orders\b/) },
      { id: "choose", t: { en: "Choose the fix.", he: "תבחר את התיקון." },
        ask: {
          q: { en: "The backend team wants to keep replicas: 3 in Git as the floor for rebuilding a cluster from scratch. How do you stop Argo CD and the HPA from fighting?", he: "צוות ה-backend רוצה להשאיר <code>replicas: 3</code> ב-Git בתור הרצפה לבנייה מחדש של cluster מאפס. איך עוצרים את המלחמה בין Argo CD לבין ה-HPA?" },
          options: [
            { en: "Turn off selfHeal for orders", he: "לכבות את selfHeal ל-orders" },
            { en: "ignoreDifferences on /spec/replicas of the Deployment, plus the sync option RespectIgnoreDifferences=true", he: "<code>ignoreDifferences</code> על <code>/spec/replicas</code> של ה-Deployment, ועוד ה-sync option <code>RespectIgnoreDifferences=true</code>" },
            { en: "Set minReplicas = maxReplicas = 3 on the HPA", he: "לקבוע ב-HPA ש-minReplicas = maxReplicas = 3" }
          ],
          answer: 1,
          why: [{ en: "The fight stops only partly (every new commit still syncs replicas back to 3), and you lose self-heal for everything else in the app.", he: "המלחמה נעצרת רק חלקית (כל commit חדש עדיין מחזיר את ה-replicas ל-3 ב-sync), ומאבדים self-heal לכל שאר הדברים ב-app." }, null, { en: "That just disables autoscaling. The HPA exists because 3 pods are not enough at peak.", he: "זה פשוט מבטל את ה-autoscaling. ה-HPA קיים כי 3 Pod-ים לא מספיקים בשיא." }],
          explain: { en: "Right. ignoreDifferences tells the diff to skip replicas, so the app is Synced whatever the HPA chose. RespectIgnoreDifferences makes the <b>sync</b> skip it too; without it, the next sync (any commit) still applies 3. Removing <code>replicas</code> from Git is the other clean fix, when nobody needs the floor.", he: "נכון. <code>ignoreDifferences</code> אומר ל-diff לדלג על replicas, אז ה-app נשאר Synced מה שה-HPA לא יבחר. <code>RespectIgnoreDifferences</code> גורם גם ל-<b>sync</b> לדלג על זה; בלעדיו, ה-sync הבא (כל commit) עדיין מחיל 3. הסרה של <code>replicas</code> מ-Git היא התיקון הנקי השני, כשאף אחד לא צריך את הרצפה." }
        },
        hints: [{ en: "Which option keeps both the field in Git and the HPA in charge?", he: "איזו אפשרות שומרת גם את השדה ב-Git וגם את ה-HPA בשליטה?" }, { en: "Argo CD can be told to ignore one field of one resource.", he: "אפשר להגיד ל-Argo CD להתעלם משדה אחד של משאב אחד." }] },
      { id: "ignore", t: { en: "Do it the GitOps way: edit <code>argocd/apps/orders.yaml</code>, commit with the ticket <b>ORD-88</b>, push. Then wait until orders stays Synced with the HPA's replica count.", he: "תעשה את זה בדרך של GitOps: ערוך את <code>argocd/apps/orders.yaml</code>, תעשה commit עם הטיקט <b>ORD-88</b>, ו-push. אחר כך תחכה עד ש-orders נשאר Synced עם מספר ה-replicas של ה-HPA." },
        why: { en: "You didn't touch the cluster: the root app <code>platform</code> synced the new Application spec from Git, and <code>orders</code> now ignores <code>/spec/replicas</code> when it compares and when it syncs. The HPA owns the number; Git owns everything else.", he: "לא נגעת ב-cluster: ה-app הראשי <code>platform</code> עשה sync ל-spec החדש של ה-Application מ-Git, ו-<code>orders</code> מתעלם עכשיו מ-<code>/spec/replicas</code> כשהוא משווה וכשהוא עושה sync. ה-HPA שולט במספר; Git שולט בכל השאר." },
        hints: [{ en: "Add under <code>spec:</code> (same level as <code>syncPolicy</code>):<pre>  ignoreDifferences:\n    - group: apps\n      kind: Deployment\n      name: orders\n      jsonPointers:\n        - /spec/replicas</pre>and add <code>- RespectIgnoreDifferences=true</code> under <code>syncOptions</code>.", he: "תוסיף מתחת ל-<code>spec:</code> (באותה רמה כמו <code>syncPolicy</code>):<pre>  ignoreDifferences:\n    - group: apps\n      kind: Deployment\n      name: orders\n      jsonPointers:\n        - /spec/replicas</pre>ותוסיף <code>- RespectIgnoreDifferences=true</code> מתחת ל-<code>syncOptions</code>." }, { en: "<code>cd shop-gitops</code>, <code>git add argocd/apps/orders.yaml</code>, <code>git commit -m \"ORD-88: let the HPA own orders replicas\"</code>, <code>git push</code>", he: "<code>cd shop-gitops</code>, <code>git add argocd/apps/orders.yaml</code>, <code>git commit -m \"ORD-88: let the HPA own orders replicas\"</code>, <code>git push</code>" }, { en: "Then <code>sleep 30</code> and <code>argocd app get orders</code>", he: "ואז <code>sleep 30</code> ו-<code>argocd app get orders</code>" }],
        check: (Q) => { const a = Q.argo.app("orders"), d = Q.k.get("Deployment", "orders", "orders"); return !!a && ignoresReplicas(a) && Q.git.newCommits(SREPO).some(c => /^ORD-88\b/.test(c.msg)) && sSim(Q, "orders").sync === "Synced" && !!d && d.spec.replicas >= 6; } },
      { id: "selfheal", t: { en: "Now see self-heal from the other side: change <code>LOG_LEVEL</code> to <code>debug</code> with <code>kubectl edit</code>, wait 20 seconds, and look at the ConfigMap again.", he: "עכשיו תראה את self-heal מהצד השני: תשנה את <code>LOG_LEVEL</code> ל-<code>debug</code> עם <code>kubectl edit</code>, תחכה 20 שניות, ותסתכל שוב על ה-ConfigMap." },
        why: { en: "Argo CD noticed the live ConfigMap no longer matched Git and, with self-heal, applied Git again: <code>info</code>. That is exactly what you want at 3 AM when someone edits prod by accident, and exactly what you don't want when <b>you</b> are the one fixing prod.", he: "Argo CD שם לב שה-ConfigMap החי כבר לא תואם ל-Git, ועם self-heal החיל שוב את Git: <code>info</code>. זה בדיוק מה שרוצים ב-3 בלילה כשמישהו עורך את prod בטעות, ובדיוק מה שלא רוצים כש<b>אתה</b> זה שמתקן את prod." },
        hints: [{ en: "<code>kubectl edit configmap orders-config -n orders</code>, change the value in the editor, save.", he: "<code>kubectl edit configmap orders-config -n orders</code>, תשנה את הערך ב-editor, ותשמור." }, { en: "<code>sleep 20</code>, then <code>kubectl get cm orders-config -n orders -o yaml</code>", he: "<code>sleep 20</code>, ואז <code>kubectl get cm orders-config -n orders -o yaml</code>" }],
        check: (Q) => (sSim(Q, "orders").drift || []).some(d => d.kind === "ConfigMap" && d.how === "kubectl edit") && logLevel(Q) === "info" && after(Q, /^#write \/tmp\/kubectl-edit-configmap-orders-config/, /^k(ubectl)? (get|describe) (cm|configmaps?)\b.*orders-config/) },
      { id: "incident", t: { en: "Incident drill: orders returns errors and the backend team needs <code>LOG_LEVEL=debug</code> in prod right now. Decide how.", he: "תרגיל תקלה: orders מחזיר שגיאות וצוות ה-backend צריך <code>LOG_LEVEL=debug</code> ב-prod עכשיו. תחליט איך." },
        ask: {
          q: { en: "Self-heal reverts manual changes, and orders is a child of platform. What is the right break-glass?", he: "self-heal מבטל שינויים ידניים, ו-orders הוא ילד של platform. מה ה-break-glass הנכון?" },
          options: [
            { en: "argocd app set orders --sync-policy none, then edit the ConfigMap", he: "<code>argocd app set orders --sync-policy none</code>, ואז לערוך את ה-ConfigMap" },
            { en: "If a commit can ship in minutes, change it in Git. If not: pause platform first, then orders, change it by hand, announce it in the incident channel, and re-enable top-down once Git has the final state", he: "אם commit יכול לעלות תוך דקות, לשנות ב-Git. אם לא: לעצור קודם את platform, אחר כך את orders, לשנות ביד, להודיע בערוץ של התקלה, ולהפעיל מחדש מלמעלה למטה אחרי ש-Git מכיל את המצב הסופי" },
            { en: "argocd app delete orders --cascade=false, so Argo CD lets go of everything", he: "<code>argocd app delete orders --cascade=false</code>, כדי ש-Argo CD ישחרר הכל" }
          ],
          answer: 1,
          why: [{ en: "The Application orders is itself managed by platform, with self-heal: platform puts the sync policy back from Git within seconds. Try it next.", he: "ה-Application בשם orders מנוהל בעצמו על ידי platform, עם self-heal: platform מחזיר את מדיניות ה-sync מ-Git תוך שניות. תנסה את זה עכשיו." }, null, { en: "platform recreates orders from Git right away, and you've thrown away its history and status in the middle of an incident.", he: "platform יוצר מחדש את orders מ-Git מיד, וזרקת את ההיסטוריה והסטטוס שלו באמצע תקלה." }],
          explain: { en: "Right. Git first when it's fast enough. Otherwise pause from the top of the tree down, because every parent with self-heal restores its children. Make the change visible to everyone, and treat \"re-enable sync\" as part of closing the incident.", he: "נכון. קודם Git כשזה מספיק מהיר. אחרת עוצרים מראש העץ כלפי מטה, כי כל אב עם self-heal משחזר את הילדים שלו. תדאג שהשינוי יהיה גלוי לכולם, ותתייחס ל-\"להפעיל מחדש sync\" כחלק מסגירת התקלה." }
        },
        hints: [{ en: "Who manages the Application object <code>orders</code> itself?", he: "מי מנהל את אובייקט ה-Application בשם <code>orders</code> עצמו?" }, { en: "Think about what a parent with self-heal does to a child you changed by hand.", he: "תחשוב מה אב עם self-heal עושה לילד ששינית ביד." }] },
      { id: "child", t: { en: "See the trap for yourself: pause only <code>orders</code>, wait 20 seconds, and check its sync policy.", he: "תראה את המלכודת בעצמך: תעצור רק את <code>orders</code>, תחכה 20 שניות, ותבדוק את מדיניות ה-sync שלו." },
        why: { en: "<code>argocd app set</code> changed the live Application. To <code>platform</code> that is drift like any other: it self-healed <code>orders</code> back to <b>Automated</b> from Git. The pause lasted seconds.", he: "<code>argocd app set</code> שינה את ה-Application החי. בשביל <code>platform</code> זה drift כמו כל drift אחר: הוא עשה self-heal ל-<code>orders</code> בחזרה ל-<b>Automated</b> מ-Git. העצירה החזיקה שניות." },
        hints: [{ en: "<code>argocd app set orders --sync-policy none</code>, <code>sleep 20</code>", he: "<code>argocd app set orders --sync-policy none</code>, <code>sleep 20</code>" }, { en: "<code>argocd app get orders</code>: read the Sync Policy line.", he: "<code>argocd app get orders</code>: תקרא את השורה של Sync Policy." }],
        check: (Q) => after(Q, /^argocd app set (argocd\/)?orders\b.*--sync-policy[ =](none|manual)/, /^argocd app get (argocd\/)?orders\b/) && autoOf(Q, "orders") && !Q.ran(/^argocd app set (argocd\/)?platform\b.*--sync-policy[ =](none|manual)/) },
      { id: "glass", t: { en: "Break glass properly: pause <code>platform</code>, then <code>orders</code>, set <code>LOG_LEVEL=debug</code> by hand, wait 20 seconds and confirm it stays.", he: "תשבור את הזכוכית כמו שצריך: תעצור את <code>platform</code>, אחר כך את <code>orders</code>, תקבע <code>LOG_LEVEL=debug</code> ביד, תחכה 20 שניות ותוודא שזה נשאר." },
        why: { en: "With the parent paused nothing restores the child's policy, and with the child paused nothing restores the ConfigMap. Both apps now show OutOfSync, which is honest: the cluster differs from Git on purpose, for now. (The running pods only see the new value after a restart, because env vars from a ConfigMap are read at start.)", he: "כשהאב עצור אף אחד לא משחזר את המדיניות של הילד, וכשהילד עצור אף אחד לא משחזר את ה-ConfigMap. שני ה-apps מראים עכשיו OutOfSync, וזה כן: ה-cluster שונה מ-Git בכוונה, בינתיים. (ה-Pod-ים שרצים רואים את הערך החדש רק אחרי restart, כי משתני סביבה מ-ConfigMap נקראים בעלייה.)" },
        hints: [{ en: "<code>argocd app set platform --sync-policy none</code>, then the same for <code>orders</code>", he: "<code>argocd app set platform --sync-policy none</code>, ואז אותו דבר ל-<code>orders</code>" }, { en: "<code>kubectl edit configmap orders-config -n orders</code>, save, <code>sleep 20</code>, <code>kubectl get cm orders-config -n orders -o yaml</code>", he: "<code>kubectl edit configmap orders-config -n orders</code>, לשמור, <code>sleep 20</code>, <code>kubectl get cm orders-config -n orders -o yaml</code>" }],
        check: (Q) => !autoOf(Q, "platform") && !autoOf(Q, "orders") && logLevel(Q) === "debug" && after(Q, /^#write \/tmp\/kubectl-edit-configmap-orders-config/, /^sleep\s+([2-9]\d|\d{3,})/) && after(Q, /^sleep\s+([2-9]\d|\d{3,})/, /^k(ubectl)? (get|describe) (cm|configmaps?)\b.*orders-config/) },
      { id: "restore", t: { en: "The incident is over and the backend team has what they needed. Put everything back the way Git says, with one command, and check both apps.", he: "התקלה נגמרה וצוות ה-backend קיבל את מה שהיה צריך. תחזיר הכל למה ש-Git אומר, בפקודה אחת, ותבדוק את שני ה-apps." },
        why: { en: "Re-enabling <code>platform</code> with self-heal made it sync the Application <code>orders</code> from Git, which turned <code>orders</code> back to automated; <code>orders</code> then self-healed the ConfigMap to <code>info</code>. Top-down off, top-down on. If debug logging should stay, the right move was a commit, not a longer pause.", he: "הפעלה מחדש של <code>platform</code> עם self-heal גרמה לו לעשות sync ל-Application בשם <code>orders</code> מ-Git, וזה החזיר את <code>orders</code> ל-automated; אז <code>orders</code> עשה self-heal ל-ConfigMap בחזרה ל-<code>info</code>. כיבוי מלמעלה למטה, הדלקה מלמעלה למטה. אם רמת ה-debug הייתה צריכה להישאר, הצעד הנכון היה commit, לא עצירה ארוכה יותר." },
        hints: [{ en: "Only the root needs a command. Which flags turn auto-sync and self-heal back on?", he: "רק השורש צריך פקודה. אילו דגלים מפעילים שוב auto-sync ו-self-heal?" }, { en: "<code>argocd app set platform --sync-policy automated --self-heal --auto-prune</code>, <code>sleep 30</code>, then <code>argocd app get orders</code>", he: "<code>argocd app set platform --sync-policy automated --self-heal --auto-prune</code>, <code>sleep 30</code>, ואז <code>argocd app get orders</code>" }],
        check: (Q) => autoOf(Q, "platform") && healOf(Q, "platform") && autoOf(Q, "orders") && healOf(Q, "orders") && logLevel(Q) === "info" && sSim(Q, "orders").sync === "Synced" && Q.ran(/^argocd app set (argocd\/)?platform\b.*--sync-policy[ =]auto/) && after(Q, /^argocd app set (argocd\/)?platform\b.*--sync-policy[ =]auto/, /^argocd app get (argocd\/)?(orders|platform)\b/) },
      { id: "respect", t: { en: "One last check of your understanding.", he: "בדיקה אחרונה של ההבנה שלך." },
        ask: {
          q: { en: "You remove RespectIgnoreDifferences=true but keep ignoreDifferences. The HPA has orders at 8 pods. What happens on the next commit to apps/orders?", he: "אתה מסיר את <code>RespectIgnoreDifferences=true</code> אבל משאיר את <code>ignoreDifferences</code>. ה-HPA החזיק את orders על 8 Pod-ים. מה קורה ב-commit הבא ל-<code>apps/orders</code>?" },
          options: [
            { en: "Nothing: ignored fields are never applied", he: "כלום: שדות שמתעלמים מהם אף פעם לא מוחלים" },
            { en: "The sync applies the whole manifest, replicas: 3 included: orders drops from 8 to 3 pods until the HPA scales up again", he: "ה-sync מחיל את כל ה-manifest, כולל <code>replicas: 3</code>: orders יורד מ-8 ל-3 Pod-ים עד שה-HPA מגדיל שוב" },
            { en: "Argo CD refuses to sync while a field is ignored", he: "Argo CD מסרב לעשות sync כל עוד יש שדה שמתעלמים ממנו" }
          ],
          answer: 1,
          why: [{ en: "ignoreDifferences only affects the comparison (Synced/OutOfSync). Applying is a separate step.", he: "<code>ignoreDifferences</code> משפיע רק על ההשוואה (Synced/OutOfSync). ההחלה היא שלב נפרד." }, null, { en: "Ignored fields never block a sync; they just don't count as differences.", he: "שדות שמתעלמים מהם אף פעם לא חוסמים sync; הם פשוט לא נחשבים כהבדלים." }],
          explain: { en: "Right. A deploy at peak would cut capacity by more than half for 15-60 seconds. RespectIgnoreDifferences keeps the live value of ignored fields when Argo CD applies, which is what you want for anything another controller owns (replicas, injected sidecars, webhook CA bundles).", he: "נכון. deploy בשעת שיא היה חותך את הקיבולת ביותר מחצי ל-15 עד 60 שניות. <code>RespectIgnoreDifferences</code> שומר את הערך החי של שדות שמתעלמים מהם כש-Argo CD מחיל, וזה מה שרוצים לכל דבר ש-controller אחר מחזיק (replicas, sidecars שמוזרקים, CA bundles של webhooks)." }
        },
        hints: [{ en: "Is ignoring a field in the diff the same as not applying it?", he: "האם להתעלם משדה ב-diff זה אותו דבר כמו לא להחיל אותו?" }, { en: "Remember what the sync option name says.", he: "תיזכר מה השם של ה-sync option אומר." }] }
    ],
    debrief: {
      en: "You worked with self-heal instead of against it. The HPA fight was a <b>field ownership</b> problem, fixed in Git with <code>ignoreDifferences</code> plus <code>RespectIgnoreDifferences</code>. Self-heal reverted a manual edit within seconds, which is its job. In the incident drill you saw why pausing a child is useless under a self-healing parent, broke glass top-down, and restored everything by re-enabling only the root. Takeaway: in an app-of-apps every level is a controller; know who restores whom before you touch production.",
      he: "עבדת עם self-heal ולא נגדו. המלחמה עם ה-HPA הייתה בעיה של <b>בעלות על שדה</b>, ותוקנה ב-Git עם <code>ignoreDifferences</code> ועוד <code>RespectIgnoreDifferences</code>. self-heal ביטל עריכה ידנית תוך שניות, וזה התפקיד שלו. בתרגיל התקלה ראית למה אין טעם לעצור ילד מתחת לאב שעושה self-heal, שברת את הזכוכית מלמעלה למטה, והחזרת הכל על ידי הפעלה מחדש של השורש בלבד. השורה התחתונה: ב-app-of-apps כל רמה היא controller; תדע מי משחזר את מי לפני שאתה נוגע ב-production."
    },
    followups: [
      { level: 2, q: { en: "What is drift in GitOps, and what are the ways Argo CD can respond to it?", he: "מה זה drift ב-GitOps, ובאילו דרכים Argo CD יכול להגיב אליו?" }, a: { en: "Drift is any difference between the live cluster and Git (manual edits, other controllers, deleted objects). Argo CD always detects it (OutOfSync, the diff). With manual sync it only reports; with automated sync it applies new commits; with selfHeal it also re-applies Git when the cluster changes; with prune it deletes what Git removed. ignoreDifferences excludes fields owned by others.", he: "drift הוא כל הבדל בין ה-cluster החי ל-Git (עריכות ידניות, controllers אחרים, אובייקטים שנמחקו). Argo CD תמיד מזהה אותו (OutOfSync, ה-diff). עם sync ידני הוא רק מדווח; עם automated sync הוא מחיל commit-ים חדשים; עם selfHeal הוא גם מחיל שוב את Git כשה-cluster משתנה; עם prune הוא מוחק את מה ש-Git הסיר. <code>ignoreDifferences</code> מוציא מהחשבון שדות שאחרים מחזיקים." } },
      { level: 3, q: { en: "Which fields commonly need ignoreDifferences, and what is the alternative?", he: "אילו שדות צריכים בדרך כלל <code>ignoreDifferences</code>, ומה האלטרנטיבה?" }, a: { en: "spec.replicas under an HPA or KEDA; caBundle on webhooks and APIServices injected by cert-manager; fields defaulted or mutated by admission webhooks (sidecars, labels); status-like fields in CRDs; Secrets filled by an operator. Alternatives: don't set the field in Git at all (best for replicas), use managedFieldsManagers to ignore fields owned by a named field manager, or server-side apply (ServerSideApply=true) so field ownership is tracked by the API server.", he: "<code>spec.replicas</code> תחת HPA או KEDA; <code>caBundle</code> ב-webhooks וב-APIServices שמוזרק על ידי cert-manager; שדות שמקבלים ברירת מחדל או משתנים על ידי admission webhooks (sidecars, labels); שדות דמויי status ב-CRDs; Secrets ש-operator ממלא. אלטרנטיבות: לא לקבוע את השדה ב-Git בכלל (הכי טוב ל-replicas), להשתמש ב-managedFieldsManagers כדי להתעלם משדות של field manager מסוים, או server-side apply (<code>ServerSideApply=true</code>) כדי שה-API server יעקוב אחרי הבעלות על שדות." } },
      { level: 4, q: { en: "Write the break-glass policy for a GitOps platform.", he: "תכתוב את מדיניות ה-break-glass לפלטפורמת GitOps." }, a: { en: "Default: every change goes through Git; make the emergency Git path fast (pre-approved hotfix PRs, a small on-call CODEOWNERS group). Break-glass: documented commands to pause sync top-down (or a sync window that denies syncs for an app/project), who may run them (RBAC role, audited), mandatory announcement in the incident channel, a time box, and a checklist to close: commit the final state or revert by hand, argocd app diff, re-enable top-down, confirm Synced/Healthy. Alert on apps left with auto-sync disabled for more than N hours, and review every use in the postmortem.", he: "ברירת מחדל: כל שינוי עובר דרך Git; לדאוג שמסלול החירום ב-Git יהיה מהיר (PR-ים של hotfix שאושרו מראש, קבוצת CODEOWNERS קטנה של on-call). break-glass: פקודות מתועדות לעצירת sync מלמעלה למטה (או sync window שחוסם syncs ל-app או ל-project), מי רשאי להריץ אותן (תפקיד RBAC, עם audit), הודעה חובה בערוץ של התקלה, מגבלת זמן, ורשימה לסגירה: commit למצב הסופי או ביטול ידני, <code>argocd app diff</code>, הפעלה מחדש מלמעלה למטה, ווידוא Synced/Healthy. התראה על apps שנשארו בלי auto-sync יותר מ-N שעות, ובדיקה של כל שימוש ב-postmortem." } }
    ],
    solution: ["kubectl get hpa,deploy -n orders", "sleep 10", "kubectl get hpa,deploy -n orders", "argocd app diff orders", "argocd app get orders",
      { answer: "choose" },
      "cd shop-gitops",
      { edit: SCFG + "/argocd/apps/orders.yaml", replace: [["    syncOptions:\n      - CreateNamespace=true\n", "    syncOptions:\n      - CreateNamespace=true\n      - RespectIgnoreDifferences=true\n  ignoreDifferences:\n    - group: apps\n      kind: Deployment\n      name: orders\n      jsonPointers:\n        - /spec/replicas\n"]] },
      "git add argocd/apps/orders.yaml", "git commit -m \"ORD-88: let the HPA own orders replicas\"", "git push",
      "sleep 30", "argocd app get orders", "sleep 30", "kubectl get hpa,deploy -n orders", "argocd app get orders",
      "kubectl edit configmap orders-config -n orders",
      { edit: "/tmp/kubectl-edit-configmap-orders-config.yaml", replace: [["LOG_LEVEL: info", "LOG_LEVEL: debug"]] },
      "sleep 20", "kubectl get cm orders-config -n orders -o yaml",
      { answer: "incident" },
      "argocd app set orders --sync-policy none", "sleep 20", "argocd app get orders",
      "argocd app set platform --sync-policy none", "argocd app set orders --sync-policy none",
      "kubectl edit configmap orders-config -n orders",
      { edit: "/tmp/kubectl-edit-configmap-orders-config.yaml", replace: [["LOG_LEVEL: info", "LOG_LEVEL: debug"]] },
      "sleep 20", "kubectl get cm orders-config -n orders -o yaml",
      "argocd app set platform --sync-policy automated --self-heal --auto-prune", "sleep 30", "argocd app get orders", "argocd app get platform",
      { answer: "respect" }]
  });

  // ======================================================================
  // 6. GitOps, Principal: ApplicationSet and a progressive rollout across environments
  // ======================================================================
  const FREPO = "https://github.com/acme/shop-fleet.git", FCFG = LAB + "/shop-fleet", SHOP = "registry.acme.io/shop";
  const ENVS = ["dev", "staging", "prod-eu", "prod-us"];
  const shopChart = {
    "apps/shop/Chart.yaml": "apiVersion: v2\nname: shop\ndescription: Storefront API\ntype: application\nversion: 0.3.0\nappVersion: \"2.0.0\"\n",
    "apps/shop/values.yaml": "# shared by every environment\nreplicaCount: 1\nimage:\n  repository: registry.acme.io/shop\n  tag: \"2.0.0\"\nenv: dev\n",
    "apps/shop/templates/deployment.yaml": `apiVersion: apps/v1
kind: Deployment
metadata:
  name: shop
  labels:
    app: shop
    env: {{ .Values.env }}
spec:
  replicas: {{ .Values.replicaCount }}
  selector:
    matchLabels:
      app: shop
  template:
    metadata:
      labels:
        app: shop
        env: {{ .Values.env }}
    spec:
      containers:
        - name: shop
          image: "{{ .Values.image.repository }}:{{ .Values.image.tag }}"
          ports:
            - containerPort: 8080
          resources:
            requests:
              cpu: 100m
              memory: 128Mi
`,
    "apps/shop/templates/service.yaml": "apiVersion: v1\nkind: Service\nmetadata:\n  name: shop\nspec:\n  selector:\n    app: shop\n  ports:\n    - name: http\n      port: 80\n      targetPort: 8080\n"
  };
  ENVS.forEach((e, i) => { shopChart[`apps/shop/values-${e}.yaml`] = `env: ${e}\nreplicaCount: ${[1, 2, 3, 3][i]}\n`; });
  const appsetYaml = `# One template, one Application per element. Apply it once; after that, Git changes flow through it.
apiVersion: argoproj.io/v1alpha1
kind: ApplicationSet
metadata:
  name: shop
  namespace: argocd
spec:
  generators:
    - list:
        elements:
          - name: dev
            stage: dev
          - name: staging
            stage: staging
          # TODO: prod-eu and prod-us (stage: prod)
  template:
    metadata:
      name: shop-{{name}}
      labels:
        stage: "{{stage}}"
    spec:
      project: default
      source:
        repoURL: ${FREPO}
        targetRevision: HEAD
        path: apps/shop
        helm:
          valueFiles:
            - values-{{name}}.yaml
      destination:
        server: https://kubernetes.default.svc
        namespace: shop-{{name}}   # one cluster in this lab; in real life usually one cluster per environment
      syncPolicy:
        automated:
          prune: true
          selfHeal: true
        syncOptions:
          - CreateNamespace=true
`;
  const fleetApps = (Q) => ENVS.map(e => Q.argo.app("shop-" + e));
  const fleetOk = (Q, envs) => (envs || ENVS).every(e => Q.argo.ok("shop-" + e));
  const shopImg = (Q, e) => Q.k.image("shop", "shop-" + e) || "";
  const liveSet = (Q) => Q.k.get("ApplicationSet", "shop", "argocd");

  I.labs.push({
    id: "argocd-applicationset-rollout", topic: "gitops", level: 4, icon: "🛰", minutes: 40,
    title: { en: "ApplicationSet: one template, four environments, one bad commit", he: "ApplicationSet: template אחד, ארבע סביבות, commit רע אחד" },
    brief: {
      en: "The storefront <code>shop</code> runs in dev, staging, prod-eu and prod-us, all from one Helm chart in <code>shop-fleet</code> with a values file per environment. Instead of four hand-written Applications you'll generate them with an <b>ApplicationSet</b>. Then you'll find out what a single commit can do to four environments at once, and make releases flow dev → staging → prod by themselves.",
      he: "ה-storefront בשם <code>shop</code> רץ ב-dev, ב-staging, ב-prod-eu וב-prod-us, הכל מ-Helm chart אחד ב-<code>shop-fleet</code> עם קובץ values לכל סביבה. במקום ארבעה Applications שנכתבו ביד, תייצר אותם עם <b>ApplicationSet</b>. אחר כך תגלה מה commit יחיד יכול לעשות לארבע סביבות בבת אחת, ותגרום ל-releases לזרום מ-dev ל-staging ול-prod לבד."
    },
    lessons: ["k8s-gitops-at-scale", "k8s-argocd", "k8s-helm-gitops"],
    commands: ["cd shop-fleet", "cat argocd/appsets/shop.yaml", "kubectl apply -f argocd/appsets/shop.yaml", "argocd appset list | get shop", "argocd app list", "git add | commit -m | push | revert", "kubectl get deploy -A", "sleep 30"],
    view: ["k8s", "git", "argo"],
    tips: [
      { en: "Template parameters come from the generator: <code>{{name}}</code> in the default syntax, <code>{{.name}}</code> with <code>goTemplate: true</code> (which also gives you functions like <code>{{.name | upper}}</code>).", he: "הפרמטרים של ה-template מגיעים מה-generator: <code>{{name}}</code> בתחביר ברירת המחדל, <code>{{.name}}</code> עם <code>goTemplate: true</code> (שגם נותן פונקציות כמו <code>{{.name | upper}}</code>)." },
      { en: "<code>argocd appset get shop</code> shows each generated app and, with RollingSync, its step and status (Waiting, Pending, Progressing, Healthy).", he: "<code>argocd appset get shop</code> מציג כל app שנוצר, ועם RollingSync גם את הצעד והסטטוס שלו (Waiting, Pending, Progressing, Healthy)." },
      { en: "<code>kubectl get deploy -A -l app=shop -o custom-columns=NS:.metadata.namespace,IMAGE:.spec.template.spec.containers[0].image</code> shows which version runs where, in one screen.", he: "<code>kubectl get deploy -A -l app=shop -o custom-columns=NS:.metadata.namespace,IMAGE:.spec.template.spec.containers[0].image</code> מראה איזו גרסה רצה איפה, במסך אחד." },
      { en: "RollingSync (progressive syncs) is off by default in Argo CD: enable it with <code>applicationsetcontroller.enable.progressive.syncs: \"true\"</code> in <code>argocd-cmd-params-cm</code>.", he: "RollingSync (progressive syncs) כבוי כברירת מחדל ב-Argo CD: מפעילים אותו עם <code>applicationsetcontroller.enable.progressive.syncs: \"true\"</code> ב-<code>argocd-cmd-params-cm</code>." },
      { en: "Ticket ids in commits (<code>SHOP-311: ...</code>) are how you find which commit hit which environment when four of them move at once.", he: "מספרי טיקטים ב-commit-ים (<code>SHOP-311: ...</code>) הם הדרך למצוא איזה commit פגע באיזו סביבה כשארבע זזות בבת אחת." }
    ],
    stepSec: 3,
    setup(W, E) {
      const c = I.labCluster(W, E, { nodes: ["worker-1", "worker-2", "worker-3"] }); E.argoInstall(W, c);
      E.addImage(W, SHOP, "2.0.0", { port: 8080, mem: 70, size: 50, paths: { "/": "shop 2.0.0", "/healthz": "ok" }, logs: ["level=info msg=\"shop 2.0.0 listening on :8080\""] });
      E.addImage(W, SHOP, "2.1.0", { port: 8080, mem: 70, size: 50, crash: "panic: assignment to entry in nil map\n\ngoroutine 1 [running]:\nmain.loadPromotions(...)\n\t/src/promo.go:41", crashIf: () => "panic: assignment to entry in nil map\n\ngoroutine 1 [running]:\nmain.loadPromotions(...)\n\t/src/promo.go:41", logs: ["level=info msg=\"shop 2.1.0 starting\""] });
      E.addImage(W, SHOP, "2.0.1", { port: 8080, mem: 70, size: 50, paths: { "/": "shop 2.0.1", "/healthz": "ok" }, logs: ["level=info msg=\"shop 2.0.1 listening on :8080\""] });
      E.gitInit(W, FCFG, { remote: FREPO, protected: true, commits: [
        { msg: "SHOP-200: shop chart with per-environment values", files: shopChart },
        { msg: "SHOP-290: ApplicationSet for shop (dev and staging so far)", files: { "argocd/appsets/shop.yaml": appsetYaml } }
      ] });
    },
    editable: [FCFG + "/argocd/appsets/shop.yaml", FCFG + "/apps/shop/values.yaml"],
    tasks: [
      { id: "read", t: { en: "Go into <code>shop-fleet</code>, read <code>argocd/appsets/shop.yaml</code>, and check what Argo CD runs today.", he: "תיכנס ל-<code>shop-fleet</code>, קרא את <code>argocd/appsets/shop.yaml</code>, ותבדוק מה Argo CD מריץ היום." },
        why: { en: "A <b>generator</b> produces a list of parameter sets (here: a fixed list of elements), and the <b>template</b> is an Application with <code>{{name}}</code> placeholders. One element = one Application, named <code>shop-{{name}}</code>, with its own values file and namespace. Nothing runs yet: the ApplicationSet was never applied.", he: "<b>generator</b> מייצר רשימה של סטים של פרמטרים (כאן: רשימה קבועה של elements), וה-<b>template</b> הוא Application עם מקומות שמורים כמו <code>{{name}}</code>. element אחד = Application אחד, בשם <code>shop-{{name}}</code>, עם קובץ values ו-namespace משלו. עדיין שום דבר לא רץ: אף אחד לא עשה apply ל-ApplicationSet." },
        hints: [{ en: "<code>cd shop-fleet</code>, <code>cat argocd/appsets/shop.yaml</code>", he: "<code>cd shop-fleet</code>, <code>cat argocd/appsets/shop.yaml</code>" }, { en: "<code>argocd appset list</code> and <code>argocd app list</code>", he: "<code>argocd appset list</code> ו-<code>argocd app list</code>" }],
        check: (Q) => Q.ran(/^(cat|less|nano|vi|vim|code|edit)\s+\S*argocd\/appsets\/shop\.yaml/) && Q.ran(/^argocd appset (list|ls)\b/) },
      { id: "fleet", t: { en: "Add the two prod environments (<code>prod-eu</code>, <code>prod-us</code>, both <code>stage: prod</code>) in the editor, commit as <b>SHOP-300</b>, push, and apply the ApplicationSet. Wait until all four apps are Synced and Healthy.", he: "תוסיף ב-editor את שתי סביבות ה-prod (<code>prod-eu</code>, <code>prod-us</code>, שתיהן <code>stage: prod</code>), תעשה commit בתור <b>SHOP-300</b>, push, ו-apply ל-ApplicationSet. תחכה שכל ארבעת ה-apps יהיו Synced ו-Healthy." },
        why: { en: "The ApplicationSet controller rendered the template four times and created four Applications that it owns (<code>ownerReferences</code>); each one then synced its own namespace with its own values file. Adding a fifth environment is now two lines of YAML. (The <code>kubectl apply</code> is the one-time bootstrap; in a real setup a root app applies <code>argocd/appsets/</code> from Git.)", he: "ה-controller של ApplicationSet רינדר את ה-template ארבע פעמים ויצר ארבעה Applications שהוא הבעלים שלהם (<code>ownerReferences</code>); כל אחד מהם עשה sync ל-namespace שלו עם קובץ ה-values שלו. להוסיף סביבה חמישית זה עכשיו שתי שורות YAML. (ה-<code>kubectl apply</code> הוא ה-bootstrap החד-פעמי; בהתקנה אמיתית app ראשי מחיל את <code>argocd/appsets/</code> מ-Git.)" },
        hints: [{ en: "Replace the TODO line with:<pre>          - name: prod-eu\n            stage: prod\n          - name: prod-us\n            stage: prod</pre>", he: "תחליף את שורת ה-TODO ב:<pre>          - name: prod-eu\n            stage: prod\n          - name: prod-us\n            stage: prod</pre>" }, { en: "<code>git add argocd/appsets/shop.yaml</code>, <code>git commit -m \"SHOP-300: shop in prod-eu and prod-us\"</code>, <code>git push</code>, <code>kubectl apply -f argocd/appsets/shop.yaml</code>", he: "<code>git add argocd/appsets/shop.yaml</code>, <code>git commit -m \"SHOP-300: shop in prod-eu and prod-us\"</code>, <code>git push</code>, <code>kubectl apply -f argocd/appsets/shop.yaml</code>" }, { en: "<code>sleep 30</code>, then <code>argocd app list</code>", he: "<code>sleep 30</code>, ואז <code>argocd app list</code>" }],
        check: (Q) => fleetApps(Q).every(Boolean) && fleetOk(Q) && Q.git.newCommits(FREPO).some(c => /^SHOP-300\b/.test(c.msg)) && after(Q, /^k(ubectl)? apply\b.*appsets/, /^argocd app (list|get)\b/) },
      { id: "blast", t: { en: "Think about the blast radius of this setup.", he: "תחשוב על רדיוס הפגיעה של המבנה הזה." },
        ask: {
          q: { en: "Every generated app has automated sync. Someone merges a bad image tag into apps/shop/values.yaml, the file all four share. What happens?", he: "לכל app שנוצר יש automated sync. מישהו עושה merge ל-tag רע של image ב-<code>apps/shop/values.yaml</code>, הקובץ שכל הארבעה חולקים. מה קורה?" },
          options: [
            { en: "Only dev updates, because dev is first in the list", he: "רק dev מתעדכן, כי dev ראשון ברשימה" },
            { en: "All four environments, both prods included, deploy it within one refresh: the list order means nothing, and nothing waits for dev to prove the version", he: "כל ארבע הסביבות, כולל שני ה-prod, עושות לזה deploy תוך refresh אחד: לסדר ברשימה אין שום משמעות, ושום דבר לא מחכה ש-dev יוכיח את הגרסה" },
            { en: "Nothing until someone runs argocd app sync on each app", he: "שום דבר, עד שמישהו מריץ <code>argocd app sync</code> לכל app" }
          ],
          answer: 1,
          why: [{ en: "Generated apps are independent: each one polls Git and syncs on its own.", he: "ה-apps שנוצרו בלתי תלויים: כל אחד בודק את Git ועושה sync בעצמו." }, null, { en: "They have automated sync: no human is involved.", he: "יש להם automated sync: אין שום בן אדם בתהליך." }],
          explain: { en: "Right. Shared files plus auto-sync everywhere = a fleet-wide deploy on every merge. Fixes: per-environment version pins (a values file per env, promoted by PRs), or a progressive strategy that holds prod until earlier stages are healthy. You'll add the second now.", he: "נכון. קבצים משותפים ועוד auto-sync בכל מקום = deploy לכל הצי בכל merge. תיקונים: נעילת גרסה לכל סביבה (קובץ values לכל env, שמקודם ב-PR-ים), או אסטרטגיה הדרגתית שמחזיקה את prod עד שהשלבים הקודמים healthy. את השני תוסיף עכשיו." }
        },
        hints: [{ en: "Does anything make prod wait for dev?", he: "האם משהו גורם ל-prod לחכות ל-dev?" }, { en: "Each generated app is its own Application with its own auto-sync.", he: "כל app שנוצר הוא Application בפני עצמו עם auto-sync משלו." }] },
      { id: "rolling", t: { en: "Make releases progressive: add a <code>RollingSync</code> strategy with three steps (stage dev, then staging, then prod), commit as <b>SHOP-301</b>, push, apply, and look at the ApplicationSet.", he: "תהפוך את ה-releases להדרגתיים: תוסיף אסטרטגיית <code>RollingSync</code> עם שלושה צעדים (stage dev, אחר כך staging, ואז prod), commit בתור <b>SHOP-301</b>, push, apply, ותסתכל על ה-ApplicationSet." },
        why: { en: "With RollingSync the ApplicationSet controller takes over <b>when</b> each app syncs (it turns off the apps' own auto-sync). A step syncs its OutOfSync apps only after every app in the earlier steps is Synced and Healthy. Steps select apps by label, which is why the template sets <code>stage</code>.", he: "עם RollingSync ה-controller של ApplicationSet לוקח את השליטה על <b>מתי</b> כל app עושה sync (הוא מכבה את ה-auto-sync של ה-apps עצמם). צעד עושה sync ל-apps שלו שהם OutOfSync רק אחרי שכל ה-apps בצעדים הקודמים Synced ו-Healthy. הצעדים בוחרים apps לפי label, ובגלל זה ה-template קובע <code>stage</code>." },
        hints: [{ en: "Under <code>spec:</code>, next to <code>generators</code>:<pre>  strategy:\n    type: RollingSync\n    rollingSync:\n      steps:\n        - matchExpressions:\n            - key: stage\n              operator: In\n              values: [dev]\n        - matchExpressions:\n            - key: stage\n              operator: In\n              values: [staging]\n        - matchExpressions:\n            - key: stage\n              operator: In\n              values: [prod]</pre>", he: "מתחת ל-<code>spec:</code>, ליד <code>generators</code>:<pre>  strategy:\n    type: RollingSync\n    rollingSync:\n      steps:\n        - matchExpressions:\n            - key: stage\n              operator: In\n              values: [dev]\n        - matchExpressions:\n            - key: stage\n              operator: In\n              values: [staging]\n        - matchExpressions:\n            - key: stage\n              operator: In\n              values: [prod]</pre>" }, { en: "Commit, push, <code>kubectl apply -f argocd/appsets/shop.yaml</code>, then <code>argocd appset get shop</code>", he: "commit, push, <code>kubectl apply -f argocd/appsets/shop.yaml</code>, ואז <code>argocd appset get shop</code>" }],
        check: (Q) => { const s = liveSet(Q), st = get(s, "spec.strategy.rollingSync.steps") || []; return get(s, "spec.strategy.type") === "RollingSync" && st.length >= 3 && Q.git.newCommits(FREPO).some(c => /^SHOP-301\b/.test(c.msg)) && Q.ran(/^argocd appset get (argocd\/)?shop\b/); } },
      { id: "bad", t: { en: "The backend team asks for shop <b>2.1.0</b> everywhere. Bump <code>image.tag</code> in <code>apps/shop/values.yaml</code>, commit as <b>SHOP-311</b>, push, wait a minute, and look at the ApplicationSet and the pods in <code>shop-dev</code>.", he: "צוות ה-backend מבקש את shop <b>2.1.0</b> בכל מקום. תעדכן את <code>image.tag</code> ב-<code>apps/shop/values.yaml</code>, commit בתור <b>SHOP-311</b>, push, תחכה דקה, ותסתכל על ה-ApplicationSet ועל ה-Pod-ים ב-<code>shop-dev</code>." },
        why: { en: "Step 1 synced dev, and 2.1.0 panics on start: CrashLoopBackOff, so dev never became Healthy. Steps 2 and 3 stay <b>Waiting</b>: staging and both prods still run 2.0.0 and never saw the bad version. Without RollingSync this commit was a four-environment outage.", he: "צעד 1 עשה sync ל-dev, ו-2.1.0 עושה panic בעלייה: CrashLoopBackOff, אז dev אף פעם לא נהיה Healthy. צעדים 2 ו-3 נשארים <b>Waiting</b>: staging ושני ה-prod עדיין מריצים 2.0.0 ואף פעם לא ראו את הגרסה הרעה. בלי RollingSync ה-commit הזה היה השבתה של ארבע סביבות." },
        hints: [{ en: "<code>tag: \"2.1.0\"</code>, then <code>git commit -am \"SHOP-311: shop 2.1.0\"</code> and <code>git push</code>", he: "<code>tag: \"2.1.0\"</code>, ואז <code>git commit -am \"SHOP-311: shop 2.1.0\"</code> ו-<code>git push</code>" }, { en: "<code>sleep 60</code>, <code>argocd appset get shop</code>, <code>kubectl get pods -n shop-dev</code>", he: "<code>sleep 60</code>, <code>argocd appset get shop</code>, <code>kubectl get pods -n shop-dev</code>" }],
        check: (Q) => /:2\.1\.0$/.test(shopImg(Q, "dev")) && ["staging", "prod-eu", "prod-us"].every(e => /:2\.0\.0$/.test(shopImg(Q, e)) && Q.k.deployReady("shop", "shop-" + e)) && Q.git.newCommits(FREPO).some(c => /^SHOP-311\b/.test(c.msg)) && after(Q, /^git push\b/, /^argocd appset get (argocd\/)?shop\b/) && Q.ran(/^k(ubectl)? (get (po|pods?)|logs|describe (po|pods?))\b.*shop-dev/) },
      { id: "fix", t: { en: "The backend team ships the fix as <b>2.0.1</b>. Roll it out the same way (commit <b>SHOP-312</b>) and follow it step by step until all four environments run 2.0.1.", he: "צוות ה-backend מוציא את התיקון בתור <b>2.0.1</b>. תעלה אותו באותה דרך (commit בתור <b>SHOP-312</b>) ותעקוב אחריו צעד אחרי צעד עד שכל ארבע הסביבות מריצות 2.0.1." },
        why: { en: "dev took 2.0.1 first, became Healthy, which opened step 2 (staging), and then step 3 synced both prods together. A release now proves itself before it reaches users, with no human gate. In real life you'd add a soak time or an Argo Rollouts canary inside each environment.", he: "dev קיבל קודם את 2.0.1, נהיה Healthy, וזה פתח את צעד 2 (staging), ואז צעד 3 עשה sync לשני ה-prod ביחד. release מוכיח את עצמו עכשיו לפני שהוא מגיע למשתמשים, בלי שער אנושי. בחיים האמיתיים היית מוסיף זמן המתנה או canary של Argo Rollouts בתוך כל סביבה." },
        hints: [{ en: "<code>tag: \"2.0.1\"</code>, commit, push", he: "<code>tag: \"2.0.1\"</code>, commit, push" }, { en: "<code>sleep 30</code> and <code>argocd appset get shop</code>, a few times", he: "<code>sleep 30</code> ו-<code>argocd appset get shop</code>, כמה פעמים" }],
        check: (Q) => ENVS.every(e => /:2\.0\.1$/.test(shopImg(Q, e)) && Q.k.deployReady("shop", "shop-" + e)) && fleetOk(Q) && Q.git.newCommits(FREPO).some(c => /^SHOP-312\b/.test(c.msg)) && Q.count(/^argocd appset get (argocd\/)?shop\b/) >= 3 },
      { id: "handover", t: { en: "prod-us moves to another team's Argo CD next week. Remove it from this ApplicationSet <b>without</b> deleting the running workload: set <code>preserveResourcesOnDeletion</code>, remove the element, commit as <b>SHOP-320</b>, push, apply. Check that the pods in <code>shop-prod-us</code> still run.", he: "prod-us עובר ל-Argo CD של צוות אחר בשבוע הבא. תוציא אותו מה-ApplicationSet הזה <b>בלי</b> למחוק את ה-workload שרץ: תגדיר <code>preserveResourcesOnDeletion</code>, תסיר את ה-element, commit בתור <b>SHOP-320</b>, push, apply. תבדוק שה-Pod-ים ב-<code>shop-prod-us</code> עדיין רצים." },
        why: { en: "Removing an element deletes its generated Application, and by default the Application's finalizer deletes everything it deployed: prod-us would go dark. <code>preserveResourcesOnDeletion: true</code> makes the controller drop the finalizer first, so only the Application object goes away. The other team adopts the running resources with their own Application.", he: "הסרה של element מוחקת את ה-Application שנוצר ממנו, וכברירת מחדל ה-finalizer של ה-Application מוחק את כל מה שהוא העלה: prod-us היה נכבה. <code>preserveResourcesOnDeletion: true</code> גורם ל-controller להסיר קודם את ה-finalizer, אז רק אובייקט ה-Application נעלם. הצוות השני מאמץ את המשאבים שרצים עם Application משלו." },
        hints: [{ en: "Under <code>spec:</code> of the ApplicationSet:<pre>  syncPolicy:\n    preserveResourcesOnDeletion: true</pre>and delete the two <code>prod-us</code> lines from the elements.", he: "מתחת ל-<code>spec:</code> של ה-ApplicationSet:<pre>  syncPolicy:\n    preserveResourcesOnDeletion: true</pre>ותמחק את שתי השורות של <code>prod-us</code> מה-elements." }, { en: "Commit, push, <code>kubectl apply -f argocd/appsets/shop.yaml</code>, then <code>argocd app list</code> and <code>kubectl get pods -n shop-prod-us</code>", he: "commit, push, <code>kubectl apply -f argocd/appsets/shop.yaml</code>, ואז <code>argocd app list</code> ו-<code>kubectl get pods -n shop-prod-us</code>" }],
        check: (Q) => !Q.argo.app("shop-prod-us") && get(liveSet(Q), "spec.syncPolicy.preserveResourcesOnDeletion") === true && Q.k.deployReady("shop", "shop-prod-us") && Q.git.newCommits(FREPO).some(c => /^SHOP-320\b/.test(c.msg)) && Q.ran(/^k(ubectl)? get (po|pods?|deploy\S*|all)\b.*shop-prod-us/) },
      { id: "delete", t: { en: "Last question, the one that ends careers.", he: "שאלה אחרונה, זו שמסיימת קריירות." },
        ask: {
          q: { en: "A teammate cleans up with kubectl delete applicationset shop -n argocd. What happens to dev, staging and prod-eu?", he: "חבר לצוות עושה ניקיון עם <code>kubectl delete applicationset shop -n argocd</code>. מה קורה ל-dev, ל-staging ול-prod-eu?" },
          options: [
            { en: "Nothing: the generated Applications are independent once created", he: "כלום: ה-Applications שנוצרו בלתי תלויים אחרי שנוצרו" },
            { en: "The generated Applications are deleted with their owner; with preserveResourcesOnDeletion the workloads keep running unmanaged, without it every environment is deleted", he: "ה-Applications שנוצרו נמחקים יחד עם הבעלים שלהם; עם <code>preserveResourcesOnDeletion</code> ה-workloads ממשיכים לרוץ בלי ניהול, ובלעדיו כל סביבה נמחקת" },
            { en: "Argo CD blocks the deletion while Applications exist", he: "Argo CD חוסם את המחיקה כל עוד קיימים Applications" }
          ],
          answer: 1,
          why: [{ en: "They carry an ownerReference to the ApplicationSet, so Kubernetes garbage collection deletes them with it.", he: "יש להם ownerReference ל-ApplicationSet, אז ה-garbage collection של Kubernetes מוחק אותם יחד איתו." }, null, { en: "There is no such protection by default; you add it yourself (RBAC, or deleting with --cascade=orphan).", he: "אין הגנה כזאת כברירת מחדל; מוסיפים אותה בעצמך (RBAC, או מחיקה עם <code>--cascade=orphan</code>)." }],
          explain: { en: "Right. An ApplicationSet is the root of a fleet. Protect it like one: preserveResourcesOnDeletion on anything with prod in it, <code>kubectl delete ... --cascade=orphan</code> when you really mean to remove only the set, RBAC so few people can delete ApplicationSets, and AppProjects that limit where each set may deploy.", he: "נכון. ApplicationSet הוא השורש של צי. תגן עליו בהתאם: <code>preserveResourcesOnDeletion</code> בכל דבר שיש בו prod, <code>kubectl delete ... --cascade=orphan</code> כשבאמת רוצים להסיר רק את ה-set, RBAC כדי שמעט אנשים יוכלו למחוק ApplicationSets, ו-AppProjects שמגבילים לאן כל set יכול לעשות deploy." }
        },
        hints: [{ en: "Look at the ownerReferences of a generated Application.", he: "תסתכל על ה-ownerReferences של Application שנוצר." }, { en: "What did preserveResourcesOnDeletion change for prod-us?", he: "מה <code>preserveResourcesOnDeletion</code> שינה בשביל prod-us?" }] }
    ],
    debrief: {
      en: "You replaced hand-written Applications with an ApplicationSet: a list generator, a template with <code>{{name}}</code>, a values file per environment. Then you saw the real risk of fleets, <b>blast radius</b>: one shared file and auto-sync everywhere means one commit hits every environment. RollingSync turned that into dev → staging → prod, a crashing 2.1.0 stopped at dev with prod untouched, and the 2.0.1 fix walked through the steps on its own. Finally you removed an environment without an outage. Takeaway: at fleet scale the questions are \"how many places can one mistake reach, and how fast?\"",
      he: "החלפת Applications שנכתבו ביד ב-ApplicationSet: list generator, template עם <code>{{name}}</code>, קובץ values לכל סביבה. אחר כך ראית את הסיכון האמיתי של ציים, <b>רדיוס הפגיעה</b>: קובץ משותף אחד ו-auto-sync בכל מקום אומר ש-commit אחד פוגע בכל הסביבות. RollingSync הפך את זה ל-dev ← staging ← prod, גרסה 2.1.0 שקורסת נעצרה ב-dev בלי לגעת ב-prod, והתיקון 2.0.1 עבר את הצעדים לבד. בסוף הוצאת סביבה בלי השבתה. השורה התחתונה: בקנה מידה של צי השאלות הן \"לכמה מקומות טעות אחת יכולה להגיע, ובאיזו מהירות?\""
    },
    followups: [
      { level: 2, q: { en: "Name four ApplicationSet generators and a use for each.", he: "תן ארבעה generators של ApplicationSet ושימוש לכל אחד." }, a: { en: "List (a fixed set of environments or clusters), Cluster (every cluster registered in Argo CD, filtered by labels: install add-ons everywhere), Git directories/files (one app per folder or per config file: a monorepo of services), Pull Request (a preview environment per open PR), and Matrix/Merge to combine them (every service × every cluster).", he: "List (סט קבוע של סביבות או clusters), Cluster (כל cluster שרשום ב-Argo CD, מסונן לפי labels: להתקין רכיבים בכל מקום), Git directories/files (app אחד לכל תיקייה או לכל קובץ config: monorepo של שירותים), Pull Request (סביבת preview לכל PR פתוח), ו-Matrix/Merge כדי לשלב ביניהם (כל שירות × כל cluster)." } },
      { level: 3, q: { en: "How do you promote a version from staging to prod in a GitOps fleet?", he: "איך מקדמים גרסה מ-staging ל-prod בצי של GitOps?" }, a: { en: "Pin the version per environment in Git (values-<env>.yaml or a kustomize overlay) and promote with a PR that changes prod's pin, created by a bot (Kargo, Argo CD Image Updater write-back, a CI job) after staging is verified. Alternatives: progressive syncs (RollingSync) for one shared version, or Argo Rollouts inside each environment. The PR is the audit trail and the approval gate.", he: "לנעול את הגרסה לכל סביבה ב-Git (<code>values-&lt;env&gt;.yaml</code> או overlay של kustomize) ולקדם עם PR שמשנה את הנעילה של prod, שבוט יוצר (Kargo, write-back של Argo CD Image Updater, job ב-CI) אחרי ש-staging אומת. אלטרנטיבות: progressive syncs (RollingSync) לגרסה משותפת אחת, או Argo Rollouts בתוך כל סביבה. ה-PR הוא ה-audit trail ושער האישור." } },
      { level: 4, q: { en: "Design the GitOps layout for 300 services on 12 clusters across 3 regions.", he: "תכנן את מבנה ה-GitOps ל-300 שירותים על 12 clusters ב-3 regions." }, a: { en: "Separate repos (or at least paths) for platform add-ons and for apps; ApplicationSets with a matrix of the cluster generator (labels: env, region, tier) × a git generator (one folder per service), with per-cluster values found by convention; AppProjects per team limiting namespaces, clusters and resource kinds; RollingSync or wave labels so a change reaches one canary cluster per region before the rest; Argo CD sharding (controller replicas) or one Argo CD per region with a hub for visibility; preserveResourcesOnDeletion and orphan deletes on fleet-wide sets; notifications per team; and metrics on sync duration, OutOfSync count and reconciliation queue depth.", he: "repos נפרדים (או לפחות paths) לרכיבי פלטפורמה ולאפליקציות; ApplicationSets עם matrix של cluster generator (labels: env, region, tier) כפול git generator (תיקייה לכל שירות), עם values לכל cluster שנמצאים לפי מוסכמה; AppProjects לכל צוות שמגבילים namespaces, clusters וסוגי משאבים; RollingSync או labels של waves כדי ששינוי יגיע ל-cluster canary אחד בכל region לפני השאר; sharding של Argo CD (replicas של ה-controller) או Argo CD לכל region עם hub לנראות; <code>preserveResourcesOnDeletion</code> ומחיקות orphan על sets שמכסים את כל הצי; התראות לכל צוות; ומטריקות על משך sync, כמות OutOfSync ועומק תור ה-reconciliation." } }
    ],
    solution: ["cd shop-fleet", "cat argocd/appsets/shop.yaml", "argocd appset list", "argocd app list",
      { edit: FCFG + "/argocd/appsets/shop.yaml", replace: [["          # TODO: prod-eu and prod-us (stage: prod)\n", "          - name: prod-eu\n            stage: prod\n          - name: prod-us\n            stage: prod\n"]] },
      "git add argocd/appsets/shop.yaml", "git commit -m \"SHOP-300: shop in prod-eu and prod-us\"", "git push",
      "kubectl apply -f argocd/appsets/shop.yaml", "sleep 30", "argocd app list",
      { answer: "blast" },
      { edit: FCFG + "/argocd/appsets/shop.yaml", replace: [["spec:\n  generators:\n", "spec:\n  strategy:\n    type: RollingSync\n    rollingSync:\n      steps:\n        - matchExpressions:\n            - key: stage\n              operator: In\n              values: [dev]\n        - matchExpressions:\n            - key: stage\n              operator: In\n              values: [staging]\n        - matchExpressions:\n            - key: stage\n              operator: In\n              values: [prod]\n  generators:\n"]] },
      "git commit -am \"SHOP-301: roll shop out dev, then staging, then prod\"", "git push", "kubectl apply -f argocd/appsets/shop.yaml", "argocd appset get shop",
      { edit: FCFG + "/apps/shop/values.yaml", replace: [["tag: \"2.0.0\"", "tag: \"2.1.0\""]] },
      "git commit -am \"SHOP-311: shop 2.1.0\"", "git push", "sleep 60", "argocd appset get shop", "kubectl get pods -n shop-dev",
      { edit: FCFG + "/apps/shop/values.yaml", replace: [["tag: \"2.1.0\"", "tag: \"2.0.1\""]] },
      "git commit -am \"SHOP-312: shop 2.0.1, fix the promotions panic\"", "git push", "sleep 30", "argocd appset get shop", "sleep 30", "argocd appset get shop", "sleep 30", "argocd appset get shop",
      { edit: FCFG + "/argocd/appsets/shop.yaml", replace: [["          - name: prod-us\n            stage: prod\n", ""], ["spec:\n  strategy:\n", "spec:\n  syncPolicy:\n    preserveResourcesOnDeletion: true\n  strategy:\n"]] },
      "git commit -am \"SHOP-320: hand prod-us over, keep its workload running\"", "git push", "kubectl apply -f argocd/appsets/shop.yaml", "sleep 10", "argocd app list", "kubectl get pods -n shop-prod-us",
      { answer: "delete" }]
  });
})();
