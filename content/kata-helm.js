/* Dojo katas: Helm. Rendered and linted by Helm 4; the output is validated like the API server does. Format: CONTENT_SCHEMA.md, "Katas". */
window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };
INFRA.katas = INFRA.katas || [];
INFRA.katas.push(
{
  id: "helm-first-template", track: "helm", level: 1, kind: "refactor", minutes: 20,
  title: { en: "Turn a fixed manifest into a chart you can install twice", he: "הפוך manifest קבוע ל-chart שאפשר להתקין פעמיים" },
  why: { en: "The team copies this YAML for every environment and edits it by hand. A second copy in the same namespace overwrites the first one.", he: "הצוות מעתיק את ה-YAML הזה לכל סביבה ועורך אותו ביד. עותק שני באותו namespace דורס את הראשון." },
  learn: {
    en: `<p>A template is YAML with holes. Helm fills each <code>{{ ... }}</code> and sends the result to the cluster.</p>
<pre># values.yaml: the defaults, which everyone can override
mail:
  port: 25

# templates/mail.yaml
metadata:
  name: {{ .Release.Name }}-mail      # the name given to helm install
spec:
  ports:
    - port: {{ .Values.mail.port }}   # a path inside values.yaml</pre>
<p><code>helm install blue ./chart --set mail.port=2525</code> gives <code>blue-mail</code> with port 2525. Everything you don't set keeps its default.</p>
<p>To install a chart twice in one namespace, the names must differ, and so must the <b>labels in the selectors</b>. Otherwise the Service of one release sends traffic to the pods of the other.</p>`,
    he: `<p>template הוא YAML עם חורים. Helm ממלא כל <code>{{ ... }}</code> ושולח את התוצאה ל-cluster.</p>
<pre># values.yaml: the defaults, which everyone can override
mail:
  port: 25

# templates/mail.yaml
metadata:
  name: {{ .Release.Name }}-mail      # the name given to helm install
spec:
  ports:
    - port: {{ .Values.mail.port }}   # a path inside values.yaml</pre>
<p>הפקודה <code>helm install blue ./chart --set mail.port=2525</code> נותנת <code>blue-mail</code> עם פורט 2525. כל מה שלא קבעת נשאר עם ברירת המחדל.</p>
<p>כדי להתקין chart פעמיים באותו namespace, השמות חייבים להיות שונים, וגם ה-<b>labels שב-selectors</b>. אחרת ה-Service של release אחד שולח תעבורה ל-Pod-ים של השני.</p>`
  },
  task: {
    en: `<p>Change <code>templates/app.yaml</code> and <code>values.yaml</code>:</p><ul><li>the Deployment and the Service are both named <code>&lt;release&gt;-web</code>;</li><li>these values control the output: <code>replicas</code>, <code>image.repository</code>, <code>image.tag</code>, <code>service.port</code> (the port of the Service only);</li><li>the defaults give the same numbers and image as today: 2, <code>registry.example.com/web</code>, <code>1.8.2</code>, 80;</li><li>two releases in one namespace don't touch each other: every selector matches only the pods of its own release.</li></ul>`,
    he: `<p>שנה את <code>templates/app.yaml</code> ואת <code>values.yaml</code>:</p><ul><li>ל-Deployment וגם ל-Service קוראים <code>&lt;release&gt;-web</code>.</li><li>הערכים האלה שולטים בפלט: <code>replicas</code>, <code>image.repository</code>, <code>image.tag</code>, <code>service.port</code> (רק הפורט של ה-Service).</li><li>ברירות המחדל נותנות אותם מספרים ואותו image כמו היום: 2, <code>registry.example.com/web</code>, <code>1.8.2</code>, 80.</li><li>שני releases באותו namespace לא נוגעים אחד בשני: כל selector מתאים רק ל-Pod-ים של ה-release שלו.</li></ul>`
  },
  open: "chart/templates/app.yaml",
  files: {
    "chart/values.yaml": `# replicas, image and service go here
`,
    "chart/templates/app.yaml": `apiVersion: apps/v1
kind: Deployment
metadata:
  name: web
spec:
  replicas: 2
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
      targetPort: http
`
  },
  given: { "chart/Chart.yaml": `apiVersion: v2
name: web
version: 0.1.0
appVersion: "1.8.2"
` },
  checks: (() => {
    const see = async (T, o, rel) => { const r = T.valid(await T.helm(Object.assign({ release: rel }, o))), d = T.get(r, "Deployment", rel + "-web"), s = T.get(r, "Service", rel + "-web"); return { d, s, got: [d.spec.replicas, T.container(d).image, s.spec.ports[0].port] }; };
    return [
      { t: { en: "The names start with the release name", he: "השמות מתחילים בשם ה-release" }, run: async (T) => { await see(T, {}, "demo"); await see(T, {}, "blue"); } },
      { t: { en: "The defaults give the same result as before", he: "ברירות המחדל נותנות את אותה תוצאה כמו קודם" }, run: async (T) => { T.eq((await see(T, {}, "demo")).got, [2, "registry.example.com/web:1.8.2", 80], "replicas, image, Service port"); } },
      { t: { en: "The values control the output", he: "הערכים שולטים בפלט" }, run: async (T) => { const x = await see(T, { valuesObject: { replicas: 5, image: { repository: "registry.example.com/shop/web", tag: "1.9.0" }, service: { port: 8088 } } }, "demo"); T.eq(x.got, [5, "registry.example.com/shop/web:1.9.0", 8088], "replicas, image, Service port"); T.ok((T.container(x.d).ports || []).some(p => p.containerPort === 8080), "service.port must not change the port of the container (8080)"); } },
      { t: { en: "Two releases don't touch each other", he: "שני releases לא נוגעים אחד בשני" }, run: async (T) => { const a = await see(T, {}, "blue"), b = await see(T, {}, "green"), la = T.pod(a.d).metadata.labels, lb = T.pod(b.d).metadata.labels; T.ok(T.matches({ matchLabels: a.s.spec.selector }, la), "the Service does not select the pods of its own release"); T.ok(!T.matches({ matchLabels: a.s.spec.selector }, lb), `the Service of blue selects ${JSON.stringify(a.s.spec.selector)}, and that matches the pods of green too`); T.ok(!T.matches(a.d.spec.selector, lb), "the Deployment selector of blue matches the pods of green"); } }
    ];
  })(),
  solution: {
    "chart/values.yaml": `replicas: 2
image:
  repository: registry.example.com/web
  tag: "1.8.2"
service:
  port: 80
`,
    "chart/templates/app.yaml": `apiVersion: apps/v1
kind: Deployment
metadata:
  name: {{ .Release.Name }}-web
spec:
  replicas: {{ .Values.replicas }}
  selector:
    matchLabels:
      app: {{ .Release.Name }}-web
  template:
    metadata:
      labels:
        app: {{ .Release.Name }}-web
    spec:
      containers:
        - name: web
          image: {{ .Values.image.repository }}:{{ .Values.image.tag }}
          ports:
            - name: http
              containerPort: 8080
---
apiVersion: v1
kind: Service
metadata:
  name: {{ .Release.Name }}-web
spec:
  selector:
    app: {{ .Release.Name }}-web
  ports:
    - port: {{ .Values.service.port }}
      targetPort: http
`
  },
  hints: [
    { en: `Fill <code>values.yaml</code> first, with nested keys: <code>image:</code> and under it <code>repository:</code> and <code>tag:</code>.`, he: `מלא קודם את <code>values.yaml</code>, עם מפתחות מקוננים: <code>image:</code>, ומתחתיו <code>repository:</code> ו-<code>tag:</code>.` },
    { en: `Replace <code>web</code> with <code>{{ .Release.Name }}-web</code> in five places: two names, the Deployment selector, the pod label and the Service selector.`, he: `החלף את <code>web</code> ב-<code>{{ .Release.Name }}-web</code> בחמישה מקומות: שני השמות, ה-selector של ה-Deployment, ה-label של ה-Pod וה-selector של ה-Service.` }
  ],
  lessons: ["k8s-helm-gitops"],
  after: {
    en: `<ul><li>Look at the result without a cluster: <code>helm template blue ./chart --set replicas=5</code>. It prints exactly what will be sent.</li><li>Write tags in quotes. <code>tag: 1.10</code> is a number in YAML and becomes <code>1.1</code>.</li><li>Not every line should be a value. Start with what really differs between environments, and add more when somebody needs it.</li></ul>`,
    he: `<ul><li>הסתכל על התוצאה בלי cluster: <code>helm template blue ./chart --set replicas=5</code>. הפקודה מדפיסה בדיוק את מה שיישלח.</li><li>כתוב tags בתוך מירכאות. ב-YAML הערך <code>tag: 1.10</code> הוא מספר, והוא הופך ל-<code>1.1</code>.</li><li>לא כל שורה צריכה להיות value. התחל ממה שבאמת שונה בין הסביבות, והוסף עוד כשמישהו צריך.</li></ul>`
  }
},
{
  id: "helm-defaults-and-quotes", track: "helm", level: 1, kind: "fix", minutes: 15,
  title: { en: "Defaults, quotes and lines that may disappear", he: "ברירות מחדל, מירכאות ושורות שיכולות להיעלם" },
  why: { en: "Marketing changed the banner to <code>Sale: 50% off</code> and the release broke. An empty tag gives an image name that ends with a colon.", he: "השיווק שינה את הבאנר ל-<code>Sale: 50% off</code> וה-release נשבר. tag ריק נותן שם של image שנגמר בנקודתיים." },
  learn: {
    en: `<p>Three small tools that you use in every chart:</p>
<pre>host: {{ .Values.host | default "mail.example.com" }}   # used when host is empty
title: {{ .Values.title | quote }}                      # adds "..." and escapes what is inside
{{- if .Values.tls }}
tls: "on"
{{- end }}</pre>
<ul><li><b>quote:</b> without it, YAML reads the text again. A colon followed by a space, a <code>#</code>, or the word <code>true</code> change the meaning.</li>
<li><b>if:</b> the lines between <code>if</code> and <code>end</code> appear only when the value is not empty and not false.</li>
<li><b>The dash</b> in <code>{{-</code> removes the line break and the spaces before it, so no empty lines are left.</li></ul>
<p><code>.Chart.AppVersion</code> is the field <code>appVersion</code> of <code>Chart.yaml</code>: the version of the app that this chart was made for.</p>`,
    he: `<p>שלושה כלים קטנים שמשתמשים בהם בכל chart:</p>
<pre>host: {{ .Values.host | default "mail.example.com" }}   # used when host is empty
title: {{ .Values.title | quote }}                      # adds "..." and escapes what is inside
{{- if .Values.tls }}
tls: "on"
{{- end }}</pre>
<ul><li><b>quote:</b> בלעדיו ה-YAML קורא את הטקסט מחדש. נקודתיים עם רווח אחריהן, הסימן <code>#</code> או המילה <code>true</code> משנים את המשמעות.</li>
<li><b>if:</b> השורות בין <code>if</code> ל-<code>end</code> מופיעות רק כשהערך לא ריק ולא false.</li>
<li><b>המקף</b> ב-<code>{{-</code> מוחק את ירידת השורה והרווחים שלפניו, כך שלא נשארות שורות ריקות.</li></ul>
<p>הערך <code>.Chart.AppVersion</code> הוא השדה <code>appVersion</code> של <code>Chart.yaml</code>: גרסת האפליקציה שה-chart הזה נכתב בשבילה.</p>`
  },
  task: {
    en: `<p>Fix <code>templates/deployment.yaml</code>:</p><ul><li>when <code>image.tag</code> is empty, the tag is the <code>appVersion</code> of the chart. When it is set, it wins;</li><li>any text in <code>banner</code> reaches the container exactly as it is, in the variable <code>BANNER</code>: with a colon, <code>#</code>, quotes, or the text <code>true</code>;</li><li>the variable <code>DEBUG</code> has the value <code>"1"</code>, and exists only when <code>debug</code> is true;</li><li>the line <code>priorityClassName</code> exists only when <code>priorityClass</code> is not empty.</li></ul>`,
    he: `<p>תקן את <code>templates/deployment.yaml</code>:</p><ul><li>כש-<code>image.tag</code> ריק, ה-tag הוא ה-<code>appVersion</code> של ה-chart. כשהוא מוגדר, הוא מנצח.</li><li>כל טקסט ב-<code>banner</code> מגיע ל-container בדיוק כמו שהוא, במשתנה <code>BANNER</code>: עם נקודתיים, <code>#</code>, מירכאות, או הטקסט <code>true</code>.</li><li>למשתנה <code>DEBUG</code> יש את הערך <code>"1"</code>, והוא קיים רק כש-<code>debug</code> הוא true.</li><li>השורה <code>priorityClassName</code> קיימת רק כש-<code>priorityClass</code> לא ריק.</li></ul>`
  },
  open: "chart/templates/deployment.yaml",
  files: {
    "chart/values.yaml": `image:
  repository: registry.example.com/shop
  tag: ""
banner: Welcome
debug: false
priorityClass: ""
`,
    "chart/templates/deployment.yaml": `apiVersion: apps/v1
kind: Deployment
metadata:
  name: {{ .Release.Name }}-shop
spec:
  replicas: 2
  selector:
    matchLabels:
      app: {{ .Release.Name }}-shop
  template:
    metadata:
      labels:
        app: {{ .Release.Name }}-shop
    spec:
      priorityClassName: {{ .Values.priorityClass }}
      containers:
        - name: shop
          image: {{ .Values.image.repository }}:{{ .Values.image.tag }}
          env:
            - name: BANNER
              value: {{ .Values.banner }}
            - name: DEBUG
              value: {{ .Values.debug }}
`
  },
  given: { "chart/Chart.yaml": `apiVersion: v2
name: shop
version: 0.3.0
appVersion: "4.7.1"
` },
  checks: (() => {
    const dep = async (T, v) => T.get(T.valid(await T.helm({ valuesObject: v || {} })), "Deployment"), env = (T, d) => Object.fromEntries((T.container(d).env || []).map(e => [e.name, e.value == null ? "" : e.value]));
    return [
      { t: { en: "The default values give a valid Deployment", he: "ערכי ברירת המחדל נותנים Deployment תקין" }, run: async (T) => { await dep(T); } },
      { t: { en: "An empty tag becomes the appVersion, a real tag wins", he: "tag ריק הופך ל-appVersion, ו-tag אמיתי מנצח" }, run: async (T) => { const im = async (t) => T.container(await dep(T, { image: { tag: t } })).image; T.eq(await im(""), "registry.example.com/shop:4.7.1", "image with an empty tag"); T.eq(await im("5.0.0-rc1"), "registry.example.com/shop:5.0.0-rc1", "image with tag 5.0.0-rc1"); const x = T.valid(await T.helm({ files: Object.assign({}, T.files, { "chart/Chart.yaml": T.src("chart/Chart.yaml").replace("4.7.1", "4.8.0") }) })); T.eq(T.container(T.get(x, "Deployment")).image, "registry.example.com/shop:4.8.0", "image after appVersion moved to 4.8.0"); } },
      { t: { en: "Any banner text arrives unchanged", he: "כל טקסט של באנר מגיע בלי שינוי" }, run: async (T) => { for (const b of ["Sale: 50% off # today", "He said \"hi\"", "it's open", "true", "1e3"]) T.eq(env(T, await dep(T, { banner: b })).BANNER, b, "BANNER"); } },
      { t: { en: "DEBUG exists only when debug is on", he: "המשתנה DEBUG קיים רק כש-debug דולק" }, run: async (T) => { const on = env(T, await dep(T, { debug: true })), off = env(T, await dep(T, { debug: false })); T.eq(on.DEBUG, "1", "DEBUG with debug=true"); T.ok(!("DEBUG" in off), `with debug=false the container still has DEBUG=${off.DEBUG}`); } },
      { t: { en: "priorityClassName appears only when it is set", he: "השורה priorityClassName מופיעה רק כשהוגדרה" }, run: async (T) => { T.eq(T.pod(await dep(T, { priorityClass: "critical" })).spec.priorityClassName, "critical", "priorityClassName"); T.ok(!/priorityClassName/.test((await T.helm()).text), "an empty priorityClass still prints the key priorityClassName"); } }
    ];
  })(),
  solution: { "chart/templates/deployment.yaml": `apiVersion: apps/v1
kind: Deployment
metadata:
  name: {{ .Release.Name }}-shop
spec:
  replicas: 2
  selector:
    matchLabels:
      app: {{ .Release.Name }}-shop
  template:
    metadata:
      labels:
        app: {{ .Release.Name }}-shop
    spec:
      {{- if .Values.priorityClass }}
      priorityClassName: {{ .Values.priorityClass }}
      {{- end }}
      containers:
        - name: shop
          image: {{ .Values.image.repository }}:{{ .Values.image.tag | default .Chart.AppVersion }}
          env:
            - name: BANNER
              value: {{ .Values.banner | quote }}
            {{- if .Values.debug }}
            - name: DEBUG
              value: "1"
            {{- end }}
` },
  hints: [
    { en: `One pipe solves the tag and one pipe solves the banner. The other two are <code>if</code> blocks.`, he: `צינור אחד (<code>|</code>) פותר את ה-tag, וצינור אחד פותר את הבאנר. השניים האחרים הם בלוקים של <code>if</code>.` },
    { en: `<code>{{ .Values.image.tag | default .Chart.AppVersion }}</code> and <code>{{ .Values.banner | quote }}</code>. Put <code>{{- if .Values.debug }}</code> above the two lines of <code>DEBUG</code> and <code>{{- end }}</code> below them.`, he: `כתוב <code>{{ .Values.image.tag | default .Chart.AppVersion }}</code> ו-<code>{{ .Values.banner | quote }}</code>. שים <code>{{- if .Values.debug }}</code> מעל שתי השורות של <code>DEBUG</code>, ו-<code>{{- end }}</code> מתחתיהן.` }
  ],
  lessons: ["k8s-helm-deep"],
  after: {
    en: `<ul><li><code>--set debug=false</code> gives the boolean false, but <code>--set-string debug=false</code> gives the text "false". That text is not empty, so <code>if</code> sees it as true.</li><li><code>appVersion</code> as the default tag means that one chart version always deploys one app version. Never fall back to <code>latest</code>.</li><li><code>quote</code> is right for YAML. For a value inside a shell script or JSON it isn't enough. For JSON use <code>toJson</code>.</li></ul>`,
    he: `<ul><li>הדגל <code>--set debug=false</code> נותן את ה-boolean false, אבל <code>--set-string debug=false</code> נותן את הטקסט "false". הטקסט הזה לא ריק, ולכן <code>if</code> רואה אותו כ-true.</li><li>כש-<code>appVersion</code> הוא ברירת המחדל של ה-tag, גרסה אחת של ה-chart תמיד מתקינה גרסה אחת של האפליקציה. אף פעם אל תיפול חזרה ל-<code>latest</code>.</li><li>הפונקציה <code>quote</code> נכונה ל-YAML. לערך שנמצא בתוך shell script או JSON היא לא מספיקה. ל-JSON השתמש ב-<code>toJson</code>.</li></ul>`
  }
},
{
  id: "helm-names-and-labels", track: "helm", level: 1, kind: "refactor", minutes: 20,
  title: { en: "One place for names and labels: _helpers.tpl", he: "מקום אחד לשמות ול-labels: הקובץ _helpers.tpl" },
  why: { en: "Names and labels are copied into every file. One copy put the version into a selector, and since then every upgrade fails with \"field is immutable\".", he: "השמות וה-labels מועתקים לכל קובץ. באחד מהם נכנסה הגרסה לתוך ה-selector, ומאז כל upgrade נכשל עם \"field is immutable\"." },
  learn: {
    en: `<p>A file that starts with <code>_</code> prints nothing. It holds named templates that you call with <code>include</code>:</p>
<pre>{{- define "mail.selectorLabels" -}}
app.kubernetes.io/name: {{ .Chart.Name }}
app.kubernetes.io/instance: {{ .Release.Name }}
{{- end }}

metadata:
  labels:
    {{- include "mail.selectorLabels" . | nindent 4 }}     # the dot passes the context
</pre>
<p><code>nindent 4</code> starts a new line and moves every line 4 spaces in. A named template can call another one. It can also have an <code>if</code>:</p>
<pre>{{- if contains "a" "bar" }}yes{{ else }}no{{ end }}       # is "a" inside "bar"?
{{ printf "%s-%s" "blue" "mail" | trunc 6 | trimSuffix "-" }}  # blue-m
{{ "1.0+7" | replace "+" "_" }}                              # 1.0_7</pre>
<p>Object names have a limit of 63 characters for a Service. A label value can't hold a <code>+</code>. A <b>selector</b> must never change between versions, so it holds only the name and the instance.</p>`,
    he: `<p>קובץ שמתחיל ב-<code>_</code> לא מדפיס כלום. הוא מחזיק named templates, וקוראים להם עם <code>include</code>:</p>
<pre>{{- define "mail.selectorLabels" -}}
app.kubernetes.io/name: {{ .Chart.Name }}
app.kubernetes.io/instance: {{ .Release.Name }}
{{- end }}

metadata:
  labels:
    {{- include "mail.selectorLabels" . | nindent 4 }}     # the dot passes the context
</pre>
<p>הפונקציה <code>nindent 4</code> פותחת שורה חדשה ומזיזה כל שורה 4 רווחים פנימה. named template יכול לקרוא ל-named template אחר. אפשר גם לשים בו <code>if</code>:</p>
<pre>{{- if contains "a" "bar" }}yes{{ else }}no{{ end }}       # is "a" inside "bar"?
{{ printf "%s-%s" "blue" "mail" | trunc 6 | trimSuffix "-" }}  # blue-m
{{ "1.0+7" | replace "+" "_" }}                              # 1.0_7</pre>
<p>לשם של Service יש גבול של 63 תווים. ערך של label לא יכול להכיל <code>+</code>. ה-<b>selector</b> אסור שישתנה בין גרסאות, ולכן יש בו רק את השם ואת ה-instance.</p>`
  },
  task: {
    en: `<p>Move the names and labels to <code>templates/_helpers.tpl</code>, and use them in the Deployment and the Service.</p><ul><li><b>Name</b> of both objects: <code>&lt;release&gt;-notification-gateway</code>. If the release name already contains the chart name, it is only the release name. At most 63 characters, and never a <code>-</code> at the end.</li><li><b>Labels</b> on both objects: <code>app.kubernetes.io/name</code> (the chart name), <code>app.kubernetes.io/instance</code> (the release), <code>app.kubernetes.io/version</code> (the appVersion), <code>app.kubernetes.io/managed-by</code> (<code>.Release.Service</code>), and <code>helm.sh/chart</code>: name and version with <code>-</code> between them, and <code>_</code> instead of <code>+</code>.</li><li><b>Selectors</b> (both) hold only the name and the instance, and match the pods.</li><li>The text <code>app.kubernetes.io</code> appears only in <code>_helpers.tpl</code>.</li></ul>`,
    he: `<p>העבר את השמות וה-labels אל <code>templates/_helpers.tpl</code>, והשתמש בהם ב-Deployment וב-Service.</p><ul><li><b>השם</b> של שני האובייקטים: <code>&lt;release&gt;-notification-gateway</code>. אם שם ה-release כבר מכיל את שם ה-chart, השם הוא רק שם ה-release. לכל היותר 63 תווים, ואף פעם לא <code>-</code> בסוף.</li><li><b>ה-labels</b> על שני האובייקטים: <code>app.kubernetes.io/name</code> (שם ה-chart), <code>app.kubernetes.io/instance</code> (ה-release), <code>app.kubernetes.io/version</code> (ה-appVersion), <code>app.kubernetes.io/managed-by</code> (הערך <code>.Release.Service</code>), ו-<code>helm.sh/chart</code>: השם והגרסה עם <code>-</code> ביניהם, ו-<code>_</code> במקום <code>+</code>.</li><li><b>ה-selectors</b> (שניהם) מחזיקים רק את השם וה-instance, ומתאימים ל-Pod-ים.</li><li>הטקסט <code>app.kubernetes.io</code> מופיע רק ב-<code>_helpers.tpl</code>.</li></ul>`
  },
  open: "chart/templates/_helpers.tpl",
  files: {
    "chart/templates/_helpers.tpl": `{{/* The name of every object of this release */}}
{{- define "app.fullname" -}}
{{ .Release.Name }}-{{ .Chart.Name }}
{{- end }}
`,
    "chart/templates/deployment.yaml": `apiVersion: apps/v1
kind: Deployment
metadata:
  name: {{ include "app.fullname" . }}
  labels:
    app.kubernetes.io/name: {{ .Chart.Name }}
spec:
  replicas: 2
  selector:
    matchLabels:
      app.kubernetes.io/name: {{ .Chart.Name }}
      app.kubernetes.io/version: {{ .Chart.AppVersion | quote }}
  template:
    metadata:
      labels:
        app.kubernetes.io/name: {{ .Chart.Name }}
        app.kubernetes.io/version: {{ .Chart.AppVersion | quote }}
    spec:
      containers:
        - name: gateway
          image: registry.example.com/notification-gateway:{{ .Chart.AppVersion }}
          ports:
            - name: http
              containerPort: 8080
`,
    "chart/templates/service.yaml": `apiVersion: v1
kind: Service
metadata:
  name: {{ include "app.fullname" . }}
spec:
  selector:
    app.kubernetes.io/name: {{ .Chart.Name }}
  ports:
    - port: 80
      targetPort: http
`
  },
  given: { "chart/Chart.yaml": `apiVersion: v2
name: notification-gateway
version: 1.4.2+build.7
appVersion: "2.6.0"
` },
  checks: (() => {
    const see = async (T, o) => { const r = T.valid(await T.helm(o)); return { d: T.get(r, "Deployment"), s: T.get(r, "Service") }; }, CH = "notification-gateway";
    return [
      { t: { en: "The names are right, also for long release names", he: "השמות נכונים, גם לשמות release ארוכים" }, run: async (T) => { const long = "a".repeat(49); for (const [rel, want] of [["demo", "demo-" + CH], ["prod-" + CH, "prod-" + CH], ["b".repeat(45), "b".repeat(45) + "-notification-gate"], [long, long + "-notification"]]) { const r = await T.helm({ release: rel }); for (const k of ["Deployment", "Service"]) { const n = T.get(r, k).metadata.name; T.ok(n === want.slice(0, 63).replace(/-$/, ""), `${k} for the release ${rel}: the name is ${n} (${n.length} characters), want ${want}`); } T.valid(r); } } },
      { t: { en: "Both objects have the five labels", he: "לשני האובייקטים יש את חמשת ה-labels" }, run: async (T) => { const x = await see(T); for (const o of [x.d, x.s]) { const l = o.metadata.labels || {}, W = { "app.kubernetes.io/name": CH, "app.kubernetes.io/instance": "demo", "app.kubernetes.io/version": "2.6.0", "app.kubernetes.io/managed-by": "Helm", "helm.sh/chart": CH + "-1.4.2_build.7" }; for (const k in W) T.ok(l[k] === W[k], `${o.kind}: label ${k} is ${l[k] || "missing"}, want ${W[k]}`); } } },
      { t: { en: "The selectors match the pods and hold nothing that changes", he: "ה-selectors מתאימים ל-Pod-ים, ואין בהם שום דבר שמשתנה" }, run: async (T) => { const x = await see(T), l = T.pod(x.d).metadata.labels, W = { "app.kubernetes.io/name": CH, "app.kubernetes.io/instance": "demo" }; T.eq(x.d.spec.selector.matchLabels, W, "selector of the Deployment"); T.eq(x.s.spec.selector, W, "selector of the Service"); T.ok(T.matches({ matchLabels: W }, l), `the pods have ${JSON.stringify(l)} and the selectors don't match them`); } },
      { t: { en: "The labels are written only in _helpers.tpl", he: "ה-labels כתובים רק ב-_helpers.tpl" }, run: async (T) => { for (const f of ["chart/templates/deployment.yaml", "chart/templates/service.yaml"]) T.ok(!T.code(f).includes("app.kubernetes.io"), `${f} still writes app.kubernetes.io by itself`); T.ok(T.src("chart/templates/_helpers.tpl").includes("app.kubernetes.io"), "_helpers.tpl has no labels"); } }
    ];
  })(),
  solution: {
    "chart/templates/_helpers.tpl": `{{/* The name of every object of this release */}}
{{- define "app.fullname" -}}
{{- if contains .Chart.Name .Release.Name -}}
{{ .Release.Name | trunc 63 | trimSuffix "-" }}
{{- else -}}
{{ printf "%s-%s" .Release.Name .Chart.Name | trunc 63 | trimSuffix "-" }}
{{- end -}}
{{- end }}

{{/* Only what never changes */}}
{{- define "app.selectorLabels" -}}
app.kubernetes.io/name: {{ .Chart.Name }}
app.kubernetes.io/instance: {{ .Release.Name }}
{{- end }}

{{- define "app.labels" -}}
{{ include "app.selectorLabels" . }}
app.kubernetes.io/version: {{ .Chart.AppVersion | quote }}
app.kubernetes.io/managed-by: {{ .Release.Service }}
helm.sh/chart: {{ printf "%s-%s" .Chart.Name .Chart.Version | replace "+" "_" }}
{{- end }}
`,
    "chart/templates/deployment.yaml": `apiVersion: apps/v1
kind: Deployment
metadata:
  name: {{ include "app.fullname" . }}
  labels:
    {{- include "app.labels" . | nindent 4 }}
spec:
  replicas: 2
  selector:
    matchLabels:
      {{- include "app.selectorLabels" . | nindent 6 }}
  template:
    metadata:
      labels:
        {{- include "app.selectorLabels" . | nindent 8 }}
    spec:
      containers:
        - name: gateway
          image: registry.example.com/notification-gateway:{{ .Chart.AppVersion }}
          ports:
            - name: http
              containerPort: 8080
`,
    "chart/templates/service.yaml": `apiVersion: v1
kind: Service
metadata:
  name: {{ include "app.fullname" . }}
  labels:
    {{- include "app.labels" . | nindent 4 }}
spec:
  selector:
    {{- include "app.selectorLabels" . | nindent 4 }}
  ports:
    - port: 80
      targetPort: http
`
  },
  hints: [
    { en: `Write <code>app.selectorLabels</code> first (two lines). Then <code>app.labels</code> includes it and adds three more.`, he: `כתוב קודם את <code>app.selectorLabels</code> (שתי שורות). אחר כך <code>app.labels</code> קורא לו ומוסיף עוד שלוש.` },
    { en: `The name: <code>{{- if contains .Chart.Name .Release.Name -}}</code>, then in the other case <code>printf "%s-%s"</code>, <code>trunc 63</code>, <code>trimSuffix "-"</code>. The number after <code>nindent</code> is the number of spaces of the first label.`, he: `השם: <code>{{- if contains .Chart.Name .Release.Name -}}</code>, ובמקרה השני <code>printf "%s-%s"</code>, <code>trunc 63</code>, <code>trimSuffix "-"</code>. המספר אחרי <code>nindent</code> הוא מספר הרווחים של ה-label הראשון.` }
  ],
  lessons: ["k8s-helm-deep"],
  after: {
    en: `<ul><li>If a selector already contains a version, you can't repair it with an upgrade. Delete the Deployment with <code>--cascade=orphan</code>, upgrade, and then delete the old ReplicaSet. The old pods keep running until then.</li><li>Names of templates are global, also across subcharts. If two charts define <code>labels</code>, the last one loaded wins. Always put the chart name in front.</li><li><code>include</code> returns text that you can pipe. The older <code>template</code> action prints directly, so <code>nindent</code> can't work on it.</li><li>If you put <code>helm.sh/chart</code> on the pods too, every new chart version restarts all of them, even when nothing else changed.</li></ul>`,
    he: `<ul><li>אם כבר יש גרסה בתוך selector, אי אפשר לתקן את זה עם upgrade. מחק את ה-Deployment עם <code>--cascade=orphan</code>, עשה upgrade, ואז מחק את ה-ReplicaSet הישן. ה-Pod-ים הישנים ממשיכים לרוץ עד אז.</li><li>שמות של templates הם גלובליים, גם בין subcharts. אם שני charts מגדירים <code>labels</code>, האחרון שנטען מנצח. תמיד שים את שם ה-chart בהתחלה.</li><li>הפונקציה <code>include</code> מחזירה טקסט שאפשר להעביר הלאה. הפעולה הישנה <code>template</code> מדפיסה ישר, ולכן <code>nindent</code> לא יכול לעבוד עליה.</li><li>אם שמים <code>helm.sh/chart</code> גם על ה-Pod-ים, כל גרסה חדשה של ה-chart מפעילה את כולם מחדש, גם כששום דבר אחר לא השתנה.</li></ul>`
  }
},
{
  id: "helm-values-traps", track: "helm", level: 2, kind: "fix", minutes: 15,
  title: { en: "The chart works, until someone sets replicas to 0", he: "ה-chart עובד, עד שמישהו שם 0 ב-replicas" },
  why: { en: "Scaling staging to zero for the night did nothing, and an environment variable with the value \"true\" broke the release. Both are classic template bugs.", he: "הורדת staging לאפס בלילה לא עשתה כלום, ומשתנה סביבה עם הערך \"true\" שבר את ה-release. שני הבאגים האלה קלאסיים ב-templates." },
  learn: {
    en: `<p><code>default</code> replaces every <b>empty</b> value, and in Go templates <code>0</code>, <code>false</code> and <code>""</code> are empty. So <code>{{ .Values.replicas | default 2 }}</code> turns 0 into 2. Put the default in <code>values.yaml</code> and print the value as it is.</p>
<p>YAML decides types from the text it sees. <code>value: true</code> is a boolean and Kubernetes wants a string, so quote every environment value:</p>
<pre>env:
{{- range $k, $v := .Values.env }}
  - name: {{ $k }}
    value: {{ $v | quote }}
{{- end }}</pre>
<p>For nested YAML use <code>toYaml</code> with <code>nindent</code>, and wrap the block in <code>with</code> so an empty value prints nothing.</p>`,
    he: `<p>הפונקציה <code>default</code> מחליפה כל ערך <b>ריק</b>, וב-Go templates הערכים <code>0</code>, <code>false</code> ו-<code>""</code> נחשבים ריקים. לכן <code>{{ .Values.replicas | default 2 }}</code> הופך 0 ל-2. שים את ברירת המחדל ב-<code>values.yaml</code> והדפס את הערך כמו שהוא.</p>
<p>ה-YAML קובע טיפוסים לפי הטקסט שהוא רואה. השורה <code>value: true</code> היא boolean, ו-Kubernetes רוצה string, ולכן צריך מירכאות סביב כל ערך של משתנה סביבה:</p>
<pre>env:
{{- range $k, $v := .Values.env }}
  - name: {{ $k }}
    value: {{ $v | quote }}
{{- end }}</pre>
<p>ל-YAML מקונן השתמש ב-<code>toYaml</code> עם <code>nindent</code>, ועטוף את הבלוק ב-<code>with</code> כדי שערך ריק לא ידפיס כלום.</p>`
  },
  task: {
    en: `<p>Fix <code>templates/deployment.yaml</code>:</p><ul><li><code>replicas: 0</code> really gives 0, and the default stays 2;</li><li>any value in <code>env</code> (<code>true</code>, <code>8080</code>, <code>"yes"</code>) becomes a string;</li><li><code>nodeSelector</code> from the values appears in the pod, and an empty one leaves no key behind.</li></ul>`,
    he: `<p>תקן את <code>templates/deployment.yaml</code>:</p><ul><li><code>replicas: 0</code> נותן באמת 0, וברירת המחדל נשארת 2.</li><li>כל ערך ב-<code>env</code> (למשל <code>true</code>, <code>8080</code>, <code>"yes"</code>) הופך ל-string.</li><li><code>nodeSelector</code> מה-values מופיע ב-Pod, וכשהוא ריק לא נשאר ממנו מפתח.</li></ul>`
  },
  open: "chart/templates/deployment.yaml",
  files: {
    "chart/values.yaml": `image: registry.example.com/api:2.3.0
env:
  LOG_LEVEL: info
nodeSelector: {}
`,
    "chart/templates/deployment.yaml": `apiVersion: apps/v1
kind: Deployment
metadata:
  name: {{ .Release.Name }}-api
spec:
  replicas: {{ .Values.replicas | default 2 }}
  selector:
    matchLabels:
      app: {{ .Release.Name }}-api
  template:
    metadata:
      labels:
        app: {{ .Release.Name }}-api
    spec:
      containers:
        - name: api
          image: {{ .Values.image }}
          env:
          {{- range $k, $v := .Values.env }}
            - name: {{ $k }}
              value: {{ $v }}
          {{- end }}
      nodeSelector:
        {{ .Values.nodeSelector }}
`
  },
  given: { "chart/Chart.yaml": `apiVersion: v2
name: api
version: 0.4.1
appVersion: "2.3.0"
` },
  checks: [
    { t: { en: "Default values: a valid Deployment with 2 replicas", he: "ערכי ברירת מחדל: Deployment תקין עם 2 replicas" }, run: async (T) => { T.eq(T.get(T.valid(await T.helm()), "Deployment").spec.replicas, 2, "replicas"); } },
    { t: { en: "<code>--set replicas=0</code> gives 0", he: "הדגל <code>--set replicas=0</code> נותן 0" }, run: async (T) => { T.eq(T.get(T.valid(await T.helm({ set: ["replicas=0"] })), "Deployment").spec.replicas, 0, "replicas"); } },
    { t: { en: "true, 8080 and \"yes\" reach the container as strings", he: "הערכים true, 8080 ו-\"yes\" מגיעים ל-container כ-string" }, run: async (T) => { const c = T.container(T.get(T.valid(await T.helm({ valuesObject: { env: { DEBUG: true, PORT: 8080, FLAG: "yes" } } })), "Deployment")); T.eq(Object.fromEntries((c.env || []).map(e => [e.name, e.value])), { DEBUG: "true", PORT: "8080", FLAG: "yes", LOG_LEVEL: "info" }, "env"); } },
    { t: { en: "nodeSelector is rendered when set, and absent when empty", he: "nodeSelector מופיע כשהוגדר, ונעלם כשהוא ריק" }, run: async (T) => {
      const r = T.valid(await T.helm({ valuesObject: { nodeSelector: { disktype: "ssd", "kubernetes.io/arch": "arm64" } } })); T.eq(T.pod(T.get(r, "Deployment")).spec.nodeSelector, { disktype: "ssd", "kubernetes.io/arch": "arm64" }, "nodeSelector");
      T.ok(!/nodeSelector/.test(T.valid(await T.helm()).text), "an empty nodeSelector still prints the key"); } }
  ],
  solution: {
    "chart/values.yaml": `image: registry.example.com/api:2.3.0
replicas: 2
env:
  LOG_LEVEL: info
nodeSelector: {}
`,
    "chart/templates/deployment.yaml": `apiVersion: apps/v1
kind: Deployment
metadata:
  name: {{ .Release.Name }}-api
spec:
  replicas: {{ .Values.replicas }}
  selector:
    matchLabels:
      app: {{ .Release.Name }}-api
  template:
    metadata:
      labels:
        app: {{ .Release.Name }}-api
    spec:
      containers:
        - name: api
          image: {{ .Values.image }}
          env:
          {{- range $k, $v := .Values.env }}
            - name: {{ $k }}
              value: {{ $v | quote }}
          {{- end }}
      {{- with .Values.nodeSelector }}
      nodeSelector:
        {{- toYaml . | nindent 8 }}
      {{- end }}
`
  },
  hints: [
    { en: `Move the 2 to <code>values.yaml</code> and remove <code>default</code>.`, he: `העבר את ה-2 אל <code>values.yaml</code> ומחק את ה-<code>default</code>.` },
    { en: `<code>{{- with .Values.nodeSelector }}</code>, then the key, then <code>{{- toYaml . | nindent 8 }}</code>, then <code>{{- end }}</code>.`, he: `קודם <code>{{- with .Values.nodeSelector }}</code>, אחר כך המפתח, אחריו <code>{{- toYaml . | nindent 8 }}</code>, ובסוף <code>{{- end }}</code>.` }
  ],
  after: {
    en: `<ul><li>If an HPA controls the replicas, don't render <code>replicas</code> at all, or every <code>helm upgrade</code> resets the scale.</li><li>Large numbers are a trap too: <code>--set id=1234567890</code> can come out as <code>1.23456789e+09</code>. Use <code>--set-string</code>, or <code>int64</code> in the template.</li><li>Add a <code>values.schema.json</code>: then <code>replicas: "two"</code> fails at <code>helm lint</code>, before the cluster sees it.</li></ul>`,
    he: `<ul><li>אם HPA שולט ב-replicas, אל תדפיס את <code>replicas</code> בכלל. אחרת כל <code>helm upgrade</code> מאפס את ה-scale.</li><li>גם מספרים גדולים הם מלכודת: <code>--set id=1234567890</code> יכול לצאת <code>1.23456789e+09</code>. השתמש ב-<code>--set-string</code>, או ב-<code>int64</code> בתוך ה-template.</li><li>הוסף <code>values.schema.json</code>: ואז <code>replicas: "two"</code> נכשל כבר ב-<code>helm lint</code>, לפני שה-cluster רואה אותו.</li></ul>`
  }
},
{
  id: "helm-config-rolls-pods", track: "helm", level: 2, kind: "fix", minutes: 20,
  title: { en: "New config, old pods", he: "config חדש, Pod-ים ישנים" },
  why: { en: "helm upgrade says \"deployed\", but the app still works with the old config. Someone \"fixed\" it with a random annotation, and now every upgrade restarts everything.", he: "הפקודה helm upgrade אומרת \"deployed\", אבל האפליקציה עובדת עם ה-config הישן. מישהו \"תיקן\" את זה עם annotation אקראי, ועכשיו כל upgrade מפעיל הכל מחדש." },
  learn: {
    en: `<p>A Deployment starts a rollout only when something under <code>spec.template</code> changes. A new value inside a ConfigMap changes the ConfigMap, not the Deployment. So put a fingerprint of the content into the pod template:</p>
<pre>template:
  metadata:
    annotations:
      checksum/rules: {{ .Files.Get "files/rules.txt" | sha256sum }}   # of a file in the chart</pre>
<p>Same content, same hash, no rollout. To cover everything in a rendered template, hash the whole file:</p>
<pre>{{ include (print $.Template.BasePath "/other.yaml") . | sha256sum }}</pre>
<p><code>$.Template.BasePath</code> is the path of the folder <code>templates</code>. The hash must depend only on content. A random value or the revision number changes every time.</p>`,
    he: `<p>Deployment מתחיל rollout רק כשמשהו תחת <code>spec.template</code> משתנה. ערך חדש בתוך ConfigMap משנה את ה-ConfigMap, לא את ה-Deployment. לכן שמים טביעת אצבע של התוכן בתוך ה-template של ה-Pod:</p>
<pre>template:
  metadata:
    annotations:
      checksum/rules: {{ .Files.Get "files/rules.txt" | sha256sum }}   # of a file in the chart</pre>
<p>אותו תוכן, אותו hash, אין rollout. כדי לכסות את כל מה שיש ב-template אחרי render, מחשבים hash של כל הקובץ:</p>
<pre>{{ include (print $.Template.BasePath "/other.yaml") . | sha256sum }}</pre>
<p>הערך <code>$.Template.BasePath</code> הוא הנתיב של התיקייה <code>templates</code>. ה-hash חייב להיות תלוי רק בתוכן. ערך אקראי או מספר ה-revision משתנים בכל פעם.</p>`
  },
  task: {
    en: `<p>Fix <code>templates/deployment.yaml</code>. The pods roll when, <b>and only when</b>, one of these changes:</p><ul><li>a value under <code>config</code>;</li><li>the file <code>files/app.conf</code> of the chart;</li><li>the password in <code>secret.apiKey</code>;</li><li>something in the pod itself, such as the image.</li></ul><p>An upgrade with the same values, or with other <code>replicas</code>, restarts nothing. The pods still get the same ConfigMap and Secret.</p>`,
    he: `<p>תקן את <code>templates/deployment.yaml</code>. ה-Pod-ים מתחלפים כשאחד מאלה משתנה, <b>ורק אז</b>:</p><ul><li>ערך תחת <code>config</code>.</li><li>הקובץ <code>files/app.conf</code> של ה-chart.</li><li>הסיסמה ב-<code>secret.apiKey</code>.</li><li>משהו ב-Pod עצמו, כמו ה-image.</li></ul><p>upgrade עם אותם ערכים, או עם <code>replicas</code> אחר, לא מפעיל כלום מחדש. ה-Pod-ים ממשיכים לקבל את אותם ConfigMap ו-Secret.</p>`
  },
  open: "chart/templates/deployment.yaml",
  files: {
    "chart/templates/deployment.yaml": `apiVersion: apps/v1
kind: Deployment
metadata:
  name: {{ .Release.Name }}-api
spec:
  replicas: {{ .Values.replicas }}
  selector:
    matchLabels:
      app: {{ .Release.Name }}-api
  template:
    metadata:
      labels:
        app: {{ .Release.Name }}-api
      annotations:
        rollme: {{ randAlphaNum 5 | quote }}
    spec:
      containers:
        - name: api
          image: {{ .Values.image }}
          envFrom:
            - configMapRef:
                name: {{ .Release.Name }}-config
            - secretRef:
                name: {{ .Release.Name }}-secret
          volumeMounts:
            - name: conf
              mountPath: /etc/api
      volumes:
        - name: conf
          configMap:
            name: {{ .Release.Name }}-files
`
  },
  given: {
    "chart/Chart.yaml": `apiVersion: v2
name: api
version: 0.7.0
appVersion: "2.3.0"
`,
    "chart/values.yaml": `image: registry.example.com/api:2.3.0
replicas: 2
config:
  LOG_LEVEL: info
  REGION: eu
secret:
  apiKey: change-me
`,
    "chart/files/app.conf": `workers 4
timeout 30s
`,
    "chart/templates/config.yaml": `apiVersion: v1
kind: ConfigMap
metadata:
  name: {{ .Release.Name }}-config
data:
  {{- range $k, $v := .Values.config }}
  {{ $k }}: {{ $v | quote }}
  {{- end }}
---
apiVersion: v1
kind: ConfigMap
metadata:
  name: {{ .Release.Name }}-files
data:
  app.conf: |
    {{- .Files.Get "files/app.conf" | nindent 4 }}
`,
    "chart/templates/secret.yaml": `apiVersion: v1
kind: Secret
metadata:
  name: {{ .Release.Name }}-secret
stringData:
  API_KEY: {{ .Values.secret.apiKey | quote }}
`
  },
  checks: (() => {
    const tpl = async (T, o) => JSON.stringify(T.pod(T.get(T.valid(await T.helm(o)), "Deployment")));
    const rolls = async (T, o, what) => { T.ok(await tpl(T) !== await tpl(T, o), `${what} changed, but the pod template is the same: no rollout, the pods keep the old value`); };
    return [
      { t: { en: "The same values restart nothing", he: "אותם ערכים לא מפעילים כלום מחדש" }, run: async (T) => { const a = await tpl(T); T.ok(a === await tpl(T) && a === await tpl(T, { upgrade: true, revision: 7 }), "two renders with the same values give a different pod template, so every upgrade restarts the pods"); } },
      { t: { en: "Other replicas restart nothing", he: "שינוי ב-replicas לא מפעיל כלום מחדש" }, run: async (T) => { T.ok(await tpl(T) === await tpl(T, { set: ["replicas=9"] }), "a change in replicas changes the pod template too"); } },
      { t: { en: "A new config value rolls the pods, and only by its content", he: "ערך config חדש מחליף את ה-Pod-ים, ורק לפי התוכן" }, run: async (T) => { await rolls(T, { set: ["config.LOG_LEVEL=debug"] }, "config.LOG_LEVEL"); const x = { set: ["config.LOG_LEVEL=debug"] }; T.ok(await tpl(T, x) === await tpl(T, x), "the pod template changes at random, not because of the config"); } },
      { t: { en: "A new files/app.conf rolls the pods, and only by its content", he: "קובץ files/app.conf חדש מחליף את ה-Pod-ים, ורק לפי התוכן" }, run: async (T) => { const x = { files: Object.assign({}, T.files, { "chart/files/app.conf": "workers 8\ntimeout 30s\n" }) }; await rolls(T, x, "files/app.conf"); T.ok(await tpl(T, x) === await tpl(T, x), "the pod template changes at random, not because of the file"); } },
      { t: { en: "A new key in the Secret rolls the pods, and doesn't leak into them", he: "מפתח חדש ב-Secret מחליף את ה-Pod-ים, ולא דולף לתוכם" }, run: async (T) => { const x = { set: ["secret.apiKey=other-key-123"] }; await rolls(T, x, "secret.apiKey"); const p = await tpl(T, x); T.ok(p === await tpl(T, x), "the pod template changes at random, not because of the Secret"); T.ok(!p.includes("other-key-123") && !p.includes(btoa("other-key-123")), "the key itself is written in the pod template; write only a hash of it"); } },
      { t: { en: "The pods still use the ConfigMaps and the Secret of the chart", he: "ה-Pod-ים עדיין משתמשים ב-ConfigMap-ים וב-Secret של ה-chart" }, run: async (T) => { const r = T.valid(await T.helm()), d = T.get(r, "Deployment"), c = T.container(d), f = c.envFrom || []; const cm = f.map(x => x.configMapRef).filter(Boolean).map(x => T.get(r, "ConfigMap", x.name).data.LOG_LEVEL), se = f.map(x => x.secretRef).filter(Boolean).map(x => T.get(r, "Secret", x.name).stringData.API_KEY); T.eq([cm, se], [["info"], ["change-me"]], "LOG_LEVEL and API_KEY through envFrom"); const v = (T.pod(d).spec.volumes || []).find(x => x.configMap); T.ok(v && T.get(r, "ConfigMap", v.configMap.name).data["app.conf"], "app.conf is no longer mounted"); } }
    ];
  })(),
  solution: { "chart/templates/deployment.yaml": `apiVersion: apps/v1
kind: Deployment
metadata:
  name: {{ .Release.Name }}-api
spec:
  replicas: {{ .Values.replicas }}
  selector:
    matchLabels:
      app: {{ .Release.Name }}-api
  template:
    metadata:
      labels:
        app: {{ .Release.Name }}-api
      annotations:
        checksum/config: {{ include (print $.Template.BasePath "/config.yaml") . | sha256sum }}
        checksum/secret: {{ include (print $.Template.BasePath "/secret.yaml") . | sha256sum }}
    spec:
      containers:
        - name: api
          image: {{ .Values.image }}
          envFrom:
            - configMapRef:
                name: {{ .Release.Name }}-config
            - secretRef:
                name: {{ .Release.Name }}-secret
          volumeMounts:
            - name: conf
              mountPath: /etc/api
      volumes:
        - name: conf
          configMap:
            name: {{ .Release.Name }}-files
` },
  hints: [
    { en: `Delete the random annotation. You need one hash for <code>config.yaml</code>, which holds both ConfigMaps, and one for <code>secret.yaml</code>.`, he: `מחק את ה-annotation האקראי. צריך hash אחד ל-<code>config.yaml</code>, שמחזיק את שני ה-ConfigMap-ים, ואחד ל-<code>secret.yaml</code>.` },
    { en: `<code>checksum/config: {{ include (print $.Template.BasePath "/config.yaml") . | sha256sum }}</code>, under the annotations of the <b>pod</b>, not of the Deployment.`, he: `כתוב <code>checksum/config: {{ include (print $.Template.BasePath "/config.yaml") . | sha256sum }}</code> תחת ה-annotations של <b>ה-Pod</b>, ולא של ה-Deployment.` }
  ],
  lessons: ["k8s-helm-deep"],
  after: {
    en: `<ul><li>If the hashed file has a label with the chart version, every chart release rolls the pods. Then hash only the data: <code>toYaml .Values.config | sha256sum</code>.</li><li>The checksum sees only what is in the chart. When External Secrets changes a Secret in the cluster, nothing rolls. For that use a controller such as Reloader, or let the app read the file again.</li><li>During the rollout old pods run with the <b>new</b> ConfigMap: a crash and restart picks it up early. If that is dangerous, put the hash in the name of the ConfigMap.</li><li><code>randAlphaNum</code> in a chart is also a problem for GitOps: the diff is never empty, so Argo CD never becomes Synced.</li></ul>`,
    he: `<ul><li>אם בקובץ שמחשבים לו hash יש label עם גרסת ה-chart, כל גרסה של ה-chart מחליפה את ה-Pod-ים. במקרה כזה חשב hash רק של הנתונים: <code>toYaml .Values.config | sha256sum</code>.</li><li>ה-checksum רואה רק את מה שנמצא ב-chart. כש-External Secrets משנה Secret ב-cluster, שום דבר לא מתחלף. בשביל זה השתמש ב-controller כמו Reloader, או תן לאפליקציה לקרוא את הקובץ שוב.</li><li>בזמן ה-rollout גם Pod-ים ישנים רואים את ה-ConfigMap <b>החדש</b>: מי שקורס ועולה שוב מקבל אותו מוקדם. אם זה מסוכן, שים את ה-hash בשם של ה-ConfigMap.</li><li>הפונקציה <code>randAlphaNum</code> ב-chart היא בעיה גם ל-GitOps: ההבדל אף פעם לא ריק, ולכן Argo CD אף פעם לא מגיע ל-Synced.</li></ul>`
  }
},
{
  id: "helm-ingress-range-scope", track: "helm", level: 2, kind: "fix", minutes: 25,
  title: { en: "Many hosts, many paths, and a lost dot", he: "הרבה hosts, הרבה paths, ונקודה שהלכה לאיבוד" },
  why: { en: "The chart worked with one host. The second one brought <code>nil pointer evaluating interface {}.Name</code>, and the TLS block shows the wrong host.", he: "ה-chart עבד עם host אחד. השני הביא איתו <code>nil pointer evaluating interface {}.Name</code>, ובלוק ה-TLS מראה את ה-host הלא נכון." },
  learn: {
    en: `<p>Inside <code>range</code> and <code>with</code> the dot changes. It is the current item, not the whole chart. The root is always in <code>$</code>:</p>
<pre>{{- range .Values.queues }}
- name: {{ $.Release.Name }}-{{ .name }}          # $ = root, . = this queue
  size: {{ .size | default $.Values.defaultSize }}
{{- end }}</pre>
<p>When loops are nested, the inner dot hides the outer one. Give the outer item a name:</p>
<pre>{{- range $q := .Values.queues }}
{{- range $q.readers }}
- {{ $q.name }}/{{ . }}
{{- end }}
{{- end }}</pre>
<p>An empty list prints nothing between <code>range</code> and <code>end</code>, but the key above it stays. For a list that may be empty, print the key only when it is needed. <code>replace "." "-"</code> changes the characters in a text.</p>`,
    he: `<p>בתוך <code>range</code> ו-<code>with</code> הנקודה משתנה. היא הפריט הנוכחי ולא כל ה-chart. השורש תמיד נמצא ב-<code>$</code>:</p>
<pre>{{- range .Values.queues }}
- name: {{ $.Release.Name }}-{{ .name }}          # $ = root, . = this queue
  size: {{ .size | default $.Values.defaultSize }}
{{- end }}</pre>
<p>כשיש לולאה בתוך לולאה, הנקודה הפנימית מסתירה את החיצונית. תן שם לפריט החיצוני:</p>
<pre>{{- range $q := .Values.queues }}
{{- range $q.readers }}
- {{ $q.name }}/{{ . }}
{{- end }}
{{- end }}</pre>
<p>רשימה ריקה לא מדפיסה כלום בין <code>range</code> ל-<code>end</code>, אבל המפתח שמעליה נשאר. אם הרשימה יכולה להיות ריקה, הדפס את המפתח רק כשצריך אותו. הפונקציה <code>replace "." "-"</code> מחליפה תווים בטקסט.</p>`
  },
  task: {
    en: `<p>Fix <code>templates/service.yaml</code> and <code>templates/ingress.yaml</code>. Both objects are named <code>&lt;release&gt;-web</code>.</p><ul><li>The Service has every entry of <code>ports</code>: <code>name</code>, <code>port</code>, and <code>targetPort</code> when it is given.</li><li>The Ingress has one rule for each entry of <code>ingress.hosts</code>, with all its <code>paths</code>. Each path has <code>path</code>, and may have <code>port</code> (the name of a Service port, default <code>http</code>) and <code>pathType</code> (default <code>Prefix</code>).</li><li>A host with <code>tls: true</code> gets its own entry under <code>tls</code>. The secret name is the host with <code>-</code> instead of <code>.</code>, plus <code>-tls</code>: <code>shop-example-com-tls</code>. If no host has TLS, there is no key <code>tls</code>.</li><li><code>ingressClassName</code> appears only when <code>ingress.className</code> is set.</li><li>Without hosts there is no Ingress at all.</li></ul>`,
    he: `<p>תקן את <code>templates/service.yaml</code> ואת <code>templates/ingress.yaml</code>. לשני האובייקטים קוראים <code>&lt;release&gt;-web</code>.</p><ul><li>ב-Service יש את כל הפריטים של <code>ports</code>: <code>name</code>, <code>port</code>, ו-<code>targetPort</code> אם הוא ניתן.</li><li>ב-Ingress יש rule אחד לכל פריט ב-<code>ingress.hosts</code>, עם כל ה-<code>paths</code> שלו. לכל path יש <code>path</code>, ויכולים להיות לו <code>port</code> (שם של פורט ב-Service, ברירת מחדל <code>http</code>) ו-<code>pathType</code> (ברירת מחדל <code>Prefix</code>).</li><li>host עם <code>tls: true</code> מקבל פריט משלו תחת <code>tls</code>. שם ה-secret הוא ה-host עם <code>-</code> במקום <code>.</code>, ובסוף <code>-tls</code>: <code>shop-example-com-tls</code>. אם לאף host אין TLS, אין מפתח <code>tls</code>.</li><li>השורה <code>ingressClassName</code> מופיעה רק כש-<code>ingress.className</code> מוגדר.</li><li>בלי hosts אין Ingress בכלל.</li></ul>`
  },
  open: "chart/templates/ingress.yaml",
  files: {
    "chart/values.yaml": `ports:
  - name: http
    port: 80
    targetPort: 8080
  - name: admin
    port: 9000
ingress:
  className: ""
  hosts:
    - host: shop.example.com
      tls: true
      paths:
        - path: /
        - path: /admin
          port: admin
    - host: old.example.com
      paths:
        - path: /
`,
    "chart/templates/service.yaml": `apiVersion: v1
kind: Service
metadata:
  name: {{ .Release.Name }}-web
spec:
  selector:
    app: {{ .Release.Name }}-web
  ports:
    {{- with index .Values.ports 0 }}
    - name: {{ .name }}
      port: {{ .port }}
      targetPort: {{ .targetPort }}
    {{- end }}
`,
    "chart/templates/ingress.yaml": `apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: {{ .Release.Name }}-web
spec:
  ingressClassName: {{ .Values.ingress.className }}
  rules:
    {{- range .Values.ingress.hosts }}
    - host: {{ .host }}
      http:
        paths:
          {{- range .paths }}
          - path: {{ .path }}
            pathType: Prefix
            backend:
              service:
                name: {{ .Release.Name }}-web
                port:
                  name: http
          {{- end }}
    {{- end }}
  tls:
    {{- range .Values.ingress.hosts }}
    - hosts: [{{ .host }}]
      secretName: web-tls
    {{- end }}
`
  },
  given: { "chart/Chart.yaml": `apiVersion: v2
name: web
version: 0.5.0
` },
  checks: (() => {
    const ing = async (T, i, o) => { const r = T.valid(await T.helm(Object.assign(i ? { valuesObject: { ingress: i } } : {}, o))); return { r, g: T.find(r, "Ingress") }; };
    const rules = (g) => (g.spec.rules || []).map(x => [x.host, x.http.paths.map(p => [p.path, p.pathType, p.backend.service.name, p.backend.service.port.name])]);
    const need = (T, g) => { if (!g) T.fail("no Ingress in the output"); return g; };
    return [
      { t: { en: "The Service has every port", he: "ב-Service יש את כל הפורטים" }, run: async (T) => { const s = T.get(await T.helm({ valuesObject: { ingress: { hosts: [] }, ports: [{ name: "http", port: 80, targetPort: 8080 }, { name: "admin", port: 9000 }, { name: "grpc", port: 50051, targetPort: "grpc" }] } }), "Service", "demo-web"); T.eq(s.spec.ports.map(p => [p.name, p.port, p.targetPort]), [["http", 80, 8080], ["admin", 9000, 9000], ["grpc", 50051, "grpc"]], "ports (name, port, targetPort)"); } },
      { t: { en: "Every host has all its paths, to the right port", he: "לכל host יש את כל ה-paths שלו, לפורט הנכון" }, run: async (T) => { const g = need(T, (await ing(T, null, { release: "blue" })).g); T.eq(g.metadata.name, "blue-web", "name"); T.eq(rules(g), [["shop.example.com", [["/", "Prefix", "blue-web", "http"], ["/admin", "Prefix", "blue-web", "admin"]]], ["old.example.com", [["/", "Prefix", "blue-web", "http"]]]], "rules (path, type, service, port)"); } },
      { t: { en: "pathType can be changed for one path", he: "אפשר לשנות pathType ל-path אחד" }, run: async (T) => { const g = need(T, (await ing(T, { hosts: [{ host: "a.example.com", paths: [{ path: "/health", pathType: "Exact" }, { path: "/" }] }] })).g); T.eq(rules(g)[0][1].map(p => p.slice(0, 2)), [["/health", "Exact"], ["/", "Prefix"]], "path and pathType"); } },
      { t: { en: "TLS only for the hosts that ask for it", he: "TLS רק ל-hosts שביקשו" }, run: async (T) => { const p = [{ path: "/" }], f = async (h) => need(T, (await ing(T, { hosts: h })).g).spec.tls; const flat = (l) => (l || []).flatMap(x => x.hosts.map(h => [h, x.secretName])); T.eq(flat(await f([{ host: "a.example.com", paths: p }, { host: "shop.example.com", tls: true, paths: p }, { host: "pay.example.com", tls: true, paths: p }])), [["shop.example.com", "shop-example-com-tls"], ["pay.example.com", "pay-example-com-tls"]], "TLS hosts and secrets"); const r = await T.helm({ valuesObject: { ingress: { hosts: [{ host: "a.example.com", paths: p }] } } }); T.valid(r); T.ok(!/^\s*tls:/m.test(r.text), "no host asked for TLS, but the key tls is printed"); } },
      { t: { en: "The class only when set, and no Ingress without hosts", he: "ה-class רק כשהוגדר, ואין Ingress בלי hosts" }, run: async (T) => { const h = [{ host: "a.example.com", paths: [{ path: "/" }] }], a = await ing(T, { className: "nginx", hosts: h }); T.eq(need(T, a.g).spec.ingressClassName, "nginx", "ingressClassName"); T.ok(!/ingressClassName/.test((await ing(T, { className: "", hosts: h })).r.text), "an empty className still prints ingressClassName"); T.ok(!(await ing(T, { hosts: [] })).g, "there are no hosts, but an Ingress is created"); } }
    ];
  })(),
  solution: {
    "chart/templates/service.yaml": `apiVersion: v1
kind: Service
metadata:
  name: {{ .Release.Name }}-web
spec:
  selector:
    app: {{ .Release.Name }}-web
  ports:
    {{- range .Values.ports }}
    - name: {{ .name }}
      port: {{ .port }}
      {{- with .targetPort }}
      targetPort: {{ . }}
      {{- end }}
    {{- end }}
`,
    "chart/templates/ingress.yaml": `{{- if .Values.ingress.hosts }}
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: {{ .Release.Name }}-web
spec:
  {{- with .Values.ingress.className }}
  ingressClassName: {{ . }}
  {{- end }}
  rules:
    {{- range .Values.ingress.hosts }}
    - host: {{ .host }}
      http:
        paths:
          {{- range .paths }}
          - path: {{ .path }}
            pathType: {{ .pathType | default "Prefix" }}
            backend:
              service:
                name: {{ $.Release.Name }}-web
                port:
                  name: {{ .port | default "http" }}
          {{- end }}
    {{- end }}
  {{- $tls := list }}
  {{- range .Values.ingress.hosts }}
  {{- if .tls }}
  {{- $tls = append $tls .host }}
  {{- end }}
  {{- end }}
  {{- with $tls }}
  tls:
    {{- range . }}
    - hosts:
        - {{ . }}
      secretName: {{ . | replace "." "-" }}-tls
    {{- end }}
  {{- end }}
{{- end }}
`
  },
  hints: [
    { en: `Start with one character: <code>{{ $.Release.Name }}</code> inside the loop. Then use <code>.port</code> and <code>.pathType</code> of the path with <code>default</code>.`, he: `התחל מתו אחד: <code>{{ $.Release.Name }}</code> בתוך הלולאה. אחר כך השתמש ב-<code>.port</code> וב-<code>.pathType</code> של ה-path, עם <code>default</code>.` },
    { en: `The whole Ingress goes inside <code>{{- if .Values.ingress.hosts }}</code>. An empty list is false.`, he: `כל ה-Ingress נכנס בתוך <code>{{- if .Values.ingress.hosts }}</code>. רשימה ריקה היא false.` },
    { en: `For <code>tls</code>, collect the hosts first: <code>{{- $tls := list }}</code> before the loop, and <code>{{- $tls = append $tls .host }}</code> inside it (with <code>=</code>, not <code>:=</code>). Then <code>{{- with $tls }}</code> prints the key.`, he: `בשביל <code>tls</code> אסוף קודם את ה-hosts: לפני הלולאה <code>{{- $tls := list }}</code>, ובתוכה <code>{{- $tls = append $tls .host }}</code> (עם <code>=</code> ולא <code>:=</code>). אחר כך <code>{{- with $tls }}</code> מדפיס את המפתח.` }
  ],
  lessons: ["k8s-helm-deep", "k8s-ingress-certs-dns"],
  after: {
    en: `<ul><li><code>:=</code> inside a loop creates a new variable that dies at <code>end</code>. To change an outer one, write <code>=</code>.</li><li>Lists in values are replaced, never merged. If prod sets <code>ingress.hosts</code>, it must repeat all of them. A map with the host as the key can be overridden one entry at a time.</li><li><code>range</code> on a map goes in the order of the sorted keys, so the output is stable between runs.</li><li>Don't write a host with <code>*</code> without quotes. In YAML a leading <code>*</code> is an alias, and the file doesn't parse.</li></ul>`,
    he: `<ul><li>הסימן <code>:=</code> בתוך לולאה יוצר משתנה חדש שמת ב-<code>end</code>. כדי לשנות משתנה חיצוני, כתוב <code>=</code>.</li><li>רשימות ב-values מוחלפות, אף פעם לא מתמזגות. אם prod מגדיר <code>ingress.hosts</code>, הוא חייב לחזור על כולם. ב-map שבו ה-host הוא המפתח אפשר לדרוס פריט אחד בכל פעם.</li><li>לולאת <code>range</code> על map הולכת לפי סדר המפתחות הממוין, ולכן הפלט יציב בין הרצות.</li><li>אל תכתוב host עם <code>*</code> בלי מירכאות. ב-YAML הסימן <code>*</code> בהתחלה הוא alias, והקובץ לא נקרא.</li></ul>`
  }
},
{
  id: "helm-schema-and-fail", track: "helm", level: 3, kind: "write", minutes: 30,
  title: { en: "Values that can't be wrong: schema, fail, required", he: "ערכים שאי אפשר לטעות בהם: schema, fail ו-required" },
  why: { en: "Someone wrote <code>replica: 5</code> without the s. Helm said nothing, and production ran on two pods through the big sale.", he: "מישהו כתב <code>replica: 5</code> בלי s. Helm לא אמר כלום, ו-production רץ על שני Pod-ים לאורך כל המבצע הגדול." },
  learn: {
    en: `<p><code>values.schema.json</code> sits next to <code>values.yaml</code>. Helm checks the merged values against it on <code>install</code>, <code>upgrade</code>, <code>template</code> and <code>lint</code>:</p>
<pre>{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "additionalProperties": false,
  "properties": {
    "size": { "type": "string", "enum": ["small", "big"] },
    "queue": {
      "type": "object",
      "required": ["name"],
      "properties": { "name": { "type": "string", "minLength": 3, "not": { "const": "test" } } }
    }
  },
  "if":   { "properties": { "size": { "const": "big" } }, "required": ["size"] },
  "then": { "required": ["queue"] }
}</pre>
<p><code>required</code> means that the key exists. An empty string still passes, unless you add <code>minLength</code>. <code>if</code> and <code>then</code> can also sit inside a nested object.</p>
<p>Two template functions stop the render with your own words:</p>
<pre>{{ required "queue.name is needed: ask the platform team" .Values.queue.name }}
{{- if gt (int .Values.size) 9 }}{{ fail "size must be 9 or less" }}{{ end }}</pre>`,
    he: `<p>הקובץ <code>values.schema.json</code> יושב ליד <code>values.yaml</code>. Helm בודק מולו את הערכים אחרי המיזוג, ב-<code>install</code>, <code>upgrade</code>, <code>template</code> ו-<code>lint</code>:</p>
<pre>{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "additionalProperties": false,
  "properties": {
    "size": { "type": "string", "enum": ["small", "big"] },
    "queue": {
      "type": "object",
      "required": ["name"],
      "properties": { "name": { "type": "string", "minLength": 3, "not": { "const": "test" } } }
    }
  },
  "if":   { "properties": { "size": { "const": "big" } }, "required": ["size"] },
  "then": { "required": ["queue"] }
}</pre>
<p>המשמעות של <code>required</code> היא שהמפתח קיים. string ריק עדיין עובר, אלא אם מוסיפים <code>minLength</code>. אפשר לשים <code>if</code> ו-<code>then</code> גם בתוך אובייקט מקונן.</p>
<p>שתי פונקציות ב-template עוצרות את ה-render עם מילים שלך:</p>
<pre>{{ required "queue.name is needed: ask the platform team" .Values.queue.name }}
{{- if gt (int .Values.size) 9 }}{{ fail "size must be 9 or less" }}{{ end }}</pre>`
  },
  task: {
    en: `<p>Write <code>values.schema.json</code> so that these are rejected before anything reaches the cluster:</p><ul><li><code>replicas</code> that is not a whole number, or is below 0;</li><li>an <code>image.repository</code> that is empty or not text, and the tag <code>latest</code> (an empty tag is fine);</li><li>an <code>env</code> other than <code>dev</code>, <code>staging</code>, <code>prod</code>;</li><li>an unknown key at the top level or under <code>image</code>. The key <code>global</code> is allowed, with anything inside;</li><li><code>ingress.enabled: true</code> with an empty or missing <code>ingress.host</code>. When the ingress is off, no host is needed.</li></ul>
<p>And in <code>templates/deployment.yaml</code>, with a clear message:</p><ul><li><code>env: prod</code> with fewer than 2 replicas fails. The message contains <code>at least 2 replicas</code>;</li><li>an empty <code>dbSecret</code> fails. The message contains <code>dbSecret</code>. Don't put this rule in the schema, because <code>values.yaml</code> itself leaves it empty.</li></ul>`,
    he: `<p>כתוב את <code>values.schema.json</code> כך שכל אלה נדחים לפני שמשהו מגיע ל-cluster:</p><ul><li>ערך <code>replicas</code> שהוא לא מספר שלם, או קטן מ-0.</li><li>ערך <code>image.repository</code> ריק או שאינו טקסט, וה-tag <code>latest</code> (tag ריק זה בסדר).</li><li>ערך <code>env</code> שהוא לא <code>dev</code>, <code>staging</code> או <code>prod</code>.</li><li>מפתח לא מוכר ברמה העליונה או תחת <code>image</code>. המפתח <code>global</code> מותר, עם כל דבר בתוכו.</li><li>הגדרת <code>ingress.enabled: true</code> עם <code>ingress.host</code> ריק או חסר. כשה-ingress כבוי, לא צריך host.</li></ul>
<p>וב-<code>templates/deployment.yaml</code>, עם הודעה ברורה:</p><ul><li>הגדרת <code>env: prod</code> עם פחות מ-2 replicas נכשלת. ההודעה מכילה <code>at least 2 replicas</code>.</li><li>ערך <code>dbSecret</code> ריק נכשל. ההודעה מכילה <code>dbSecret</code>. אל תשים את הכלל הזה ב-schema, כי <code>values.yaml</code> עצמו משאיר אותו ריק.</li></ul>`
  },
  open: "chart/values.schema.json",
  files: {
    "chart/values.schema.json": `{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object"
}
`,
    "chart/templates/deployment.yaml": `apiVersion: apps/v1
kind: Deployment
metadata:
  name: {{ .Release.Name }}-shop
  labels:
    env: {{ .Values.env }}
spec:
  replicas: {{ .Values.replicas }}
  selector:
    matchLabels:
      app: {{ .Release.Name }}-shop
  template:
    metadata:
      labels:
        app: {{ .Release.Name }}-shop
    spec:
      containers:
        - name: shop
          image: {{ .Values.image.repository }}:{{ .Values.image.tag | default .Chart.AppVersion }}
          envFrom:
            - secretRef:
                name: {{ .Values.dbSecret }}
`
  },
  given: {
    "chart/Chart.yaml": `apiVersion: v2
name: shop
version: 1.0.0
appVersion: "4.7.1"
`,
    "chart/values.yaml": `env: dev
replicas: 2
image:
  repository: registry.example.com/shop
  tag: ""
ingress:
  enabled: false
  host: ""
dbSecret: ""   # required: the name of the Secret with the database password
`,
    "chart/templates/ingress.yaml": `{{- if .Values.ingress.enabled }}
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: {{ .Release.Name }}-shop
spec:
  rules:
    - host: {{ .Values.ingress.host }}
      http:
        paths:
          - path: /
            pathType: Prefix
            backend:
              service:
                name: {{ .Release.Name }}-shop
                port:
                  name: http
{{- end }}
`
  },
  preview: { cmd: "helm template demo ./chart --set dbSecret=shop-db", run: async (T) => { const r = await T.helm({ set: ["dbSecret=shop-db"] }); return T.errors(r).join("\n") + "\n" + r.text; } },
  checks: (() => {
    const run = (T, v) => T.helm({ valuesObject: Object.assign({ dbSecret: "shop-db" }, v) }), SC = /specifications of the schema/;
    const bad = async (T, l) => { for (const [v, what] of l) T.invalid(await run(T, v), SC, what); };
    const good = async (T, l) => { for (const [v, what] of l) { const e = T.errors(await run(T, v)); if (e.length) T.fail(`${what} must be accepted:\n${e[0]}`); } };
    return [
      { t: { en: "Correct values still work", he: "ערכים נכונים עדיין עובדים" }, run: async (T) => { await good(T, [[{}, "the default values"], [{ replicas: 0 }, "replicas: 0"], [{ image: { tag: "5.0.1" } }, "image.tag: 5.0.1"], [{ env: "staging" }, "env: staging"], [{ env: "prod", replicas: 2 }, "env: prod with 2 replicas"], [{ env: "dev", replicas: 1 }, "env: dev with 1 replica"], [{ ingress: { enabled: true, host: "shop.example.com" } }, "an ingress with a host"], [{ ingress: { enabled: false, host: null } }, "a disabled ingress without a host"], [{ global: { imageRegistry: "mirror.example.com" } }, "the key global"]]); } },
      { t: { en: "replicas must be a whole number from 0", he: "הערך replicas חייב להיות מספר שלם מ-0 ומעלה" }, run: (T) => bad(T, [[{ replicas: "two" }, "replicas: \"two\""], [{ replicas: -1 }, "replicas: -1"], [{ replicas: 1.5 }, "replicas: 1.5"]]) },
      { t: { en: "The image has a repository, and never the tag latest", he: "ל-image יש repository, ואף פעם לא tag של latest" }, run: (T) => bad(T, [[{ image: { tag: "latest" } }, "image.tag: latest"], [{ image: { repository: "" } }, "an empty image.repository"], [{ image: { repository: 5 } }, "image.repository: 5"]]) },
      { t: { en: "Only the three environments, and no unknown keys", he: "רק שלוש הסביבות, ובלי מפתחות לא מוכרים" }, run: (T) => bad(T, [[{ env: "production" }, "env: production"], [{ replica: 5 }, "the unknown key replica"], [{ image: { tga: "5.0.1" } }, "the unknown key image.tga"]]) },
      { t: { en: "An enabled ingress needs a host", he: "ingress דלוק צריך host" }, run: (T) => bad(T, [[{ ingress: { enabled: true } }, "ingress.enabled: true with an empty host"], [{ ingress: { enabled: true, host: null } }, "ingress.enabled: true without the key host"]]) },
      { t: { en: "prod with one replica fails, with a clear message", he: "prod עם replica אחד נכשל, עם הודעה ברורה" }, run: async (T) => { T.invalid(await run(T, { env: "prod", replicas: 1 }), /at least 2 replicas/i, "env: prod with 1 replica"); T.invalid(await run(T, { env: "prod", replicas: 0 }), /at least 2 replicas/i, "env: prod with 0 replicas"); } },
      { t: { en: "A missing dbSecret fails, with a clear message", he: "dbSecret חסר נכשל, עם הודעה ברורה" }, run: async (T) => { const e = T.invalid(await T.helm(), null, "an empty dbSecret"); T.ok(!SC.test(e), "the schema rejects the empty dbSecret. Do it in the template, with a message that helps"); T.ok(/execution error/.test(e) && /dbSecret/.test(e.split(/\d+:\d+\): /).pop()), `the message must name dbSecret, got:\n${e.slice(0, 300)}`); } }
    ];
  })(),
  solution: {
    "chart/values.schema.json": `{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "additionalProperties": false,
  "required": ["env", "replicas", "image"],
  "properties": {
    "global": { "type": "object" },
    "env": { "enum": ["dev", "staging", "prod"] },
    "replicas": { "type": "integer", "minimum": 0 },
    "image": {
      "type": "object",
      "additionalProperties": false,
      "required": ["repository"],
      "properties": {
        "repository": { "type": "string", "minLength": 1 },
        "tag": { "type": "string", "not": { "const": "latest" } }
      }
    },
    "ingress": {
      "type": "object",
      "properties": {
        "enabled": { "type": "boolean" },
        "host": { "type": ["string", "null"] }
      },
      "if": {
        "required": ["enabled"],
        "properties": { "enabled": { "const": true } }
      },
      "then": {
        "required": ["host"],
        "properties": { "host": { "type": "string", "minLength": 1 } }
      }
    },
    "dbSecret": { "type": "string" }
  }
}
`,
    "chart/templates/deployment.yaml": `{{- if and (eq .Values.env "prod") (lt (int .Values.replicas) 2) }}
{{- fail (printf "env prod needs at least 2 replicas, got %d" (int .Values.replicas)) }}
{{- end }}
apiVersion: apps/v1
kind: Deployment
metadata:
  name: {{ .Release.Name }}-shop
  labels:
    env: {{ .Values.env }}
spec:
  replicas: {{ .Values.replicas }}
  selector:
    matchLabels:
      app: {{ .Release.Name }}-shop
  template:
    metadata:
      labels:
        app: {{ .Release.Name }}-shop
    spec:
      containers:
        - name: shop
          image: {{ .Values.image.repository }}:{{ .Values.image.tag | default .Chart.AppVersion }}
          envFrom:
            - secretRef:
                name: {{ required "dbSecret is required: the name of the Secret with the database password" .Values.dbSecret }}
`
  },
  hints: [
    { en: `List every top level key under <code>properties</code>, also <code>global</code> and <code>dbSecret</code>. Only then add <code>"additionalProperties": false</code>.`, he: `רשום כל מפתח של הרמה העליונה תחת <code>properties</code>, גם <code>global</code> ו-<code>dbSecret</code>. רק אחר כך הוסף <code>"additionalProperties": false</code>.` },
    { en: `The default <code>host</code> is an empty text, so <code>required</code> alone never fires. In <code>then</code>, inside <code>ingress</code>, also ask for <code>"minLength": 1</code>.`, he: `ברירת המחדל של <code>host</code> היא טקסט ריק, ולכן <code>required</code> לבד אף פעם לא נתפס. בתוך <code>then</code> של <code>ingress</code> דרוש גם <code>"minLength": 1</code>.` },
    { en: `In the template: <code>{{- if and (eq .Values.env "prod") (lt (int .Values.replicas) 2) }}</code> and then <code>fail</code>. For the secret: <code>{{ required "dbSecret is ..." .Values.dbSecret }}</code>.`, he: `ב-template: <code>{{- if and (eq .Values.env "prod") (lt (int .Values.replicas) 2) }}</code> ואחריו <code>fail</code>. בשביל ה-secret: <code>{{ required "dbSecret is ..." .Values.dbSecret }}</code>.` }
  ],
  lessons: ["k8s-helm-deep"],
  after: {
    en: `<ul><li>Helm adds <code>global</code> to the values of every subchart. A subchart with <code>additionalProperties: false</code> and no <code>global</code> in its schema breaks as soon as somebody uses it as a dependency.</li><li>The schema sees the values <b>after</b> the merge with <code>values.yaml</code>. A key that has a default is never missing, only empty.</li><li><code>--skip-schema-validation</code> turns the schema off. A rule that protects production belongs in the template, or in an admission policy.</li><li>Editors read the same file: a <code># yaml-language-server: $schema=values.schema.json</code> line in the values file gives completion and red lines while typing.</li></ul>`,
    he: `<ul><li>Helm מוסיף <code>global</code> לערכים של כל subchart. subchart עם <code>additionalProperties: false</code> ובלי <code>global</code> ב-schema נשבר ברגע שמישהו משתמש בו כ-dependency.</li><li>ה-schema רואה את הערכים <b>אחרי</b> המיזוג עם <code>values.yaml</code>. מפתח שיש לו ברירת מחדל אף פעם לא חסר, רק ריק.</li><li>הדגל <code>--skip-schema-validation</code> מכבה את ה-schema. כלל שמגן על production צריך להיות ב-template, או ב-admission policy.</li><li>גם עורכי קוד קוראים את אותו קובץ: השורה <code># yaml-language-server: $schema=values.schema.json</code> בקובץ ה-values נותנת השלמה וקווים אדומים תוך כדי כתיבה.</li></ul>`
  }
},
{
  id: "helm-subchart-twice", track: "helm", level: 3, kind: "fix", minutes: 35,
  title: { en: "One subchart, used twice: alias, condition, global", he: "subchart אחד, פעמיים: alias, condition ו-global" },
  why: { en: "The shop needs two caches, one for sessions and one for pages. The team was about to copy the whole subchart, because two copies of it collide.", he: "החנות צריכה שני caches, אחד ל-sessions ואחד לדפים. הצוות כבר עמד להעתיק את כל ה-subchart, כי שני עותקים שלו מתנגשים." },
  learn: {
    en: `<p>A parent chart lists its subcharts in <code>Chart.yaml</code>:</p>
<pre>dependencies:
  - name: postgres              # the folder in charts/
    version: "~3.1.0"           # must match the version of that chart
    alias: orders               # a new name: the same chart can appear again
    condition: orders.enabled   # a path in the values of the PARENT</pre>
<p>The parent passes values under the name (or the alias). Inside the subchart they are at the top:</p>
<pre># parent values.yaml              # what the subchart sees
orders:
  enabled: true                   # .Values.enabled
  diskSize: 20Gi                  # .Values.diskSize
global:
  team: shop                      # .Values.global.team, in every chart</pre>
<p>A subchart can't read other values of the parent. Only <code>global</code> is shared. With an alias, <code>.Chart.Name</code> inside the subchart is the alias, so use it in names <b>and</b> selectors.</p>
<p><code>.Values.global.team</code> fails when nobody set <code>global</code> in the parent. Round brackets make it safe: <code>((.Values.global).team)</code> is just empty.</p>`,
    he: `<p>chart אב רושם את ה-subcharts שלו ב-<code>Chart.yaml</code>:</p>
<pre>dependencies:
  - name: postgres              # the folder in charts/
    version: "~3.1.0"           # must match the version of that chart
    alias: orders               # a new name: the same chart can appear again
    condition: orders.enabled   # a path in the values of the PARENT</pre>
<p>האב מעביר ערכים תחת השם (או ה-alias). בתוך ה-subchart הם ברמה העליונה:</p>
<pre># parent values.yaml              # what the subchart sees
orders:
  enabled: true                   # .Values.enabled
  diskSize: 20Gi                  # .Values.diskSize
global:
  team: shop                      # .Values.global.team, in every chart</pre>
<p>subchart לא יכול לקרוא ערכים אחרים של האב. רק <code>global</code> משותף. עם alias, הערך <code>.Chart.Name</code> בתוך ה-subchart הוא ה-alias, אז השתמש בו בשמות <b>וגם</b> ב-selectors.</p>
<p>הביטוי <code>.Values.global.team</code> נכשל אם אף אחד לא הגדיר <code>global</code> באב. סוגריים עגולים הופכים אותו לבטוח: <code>((.Values.global).team)</code> פשוט ריק.</p>`
  },
  task: {
    en: `<p>The subchart <code>cache</code> (version 1.2.0) is used twice, as <code>sessions</code> and as <code>pages</code>. Change <code>Chart.yaml</code>, <code>values.yaml</code>, the Deployment, and the template of the subchart:</p><ul>
<li>both caches run side by side: different names, and each Service reaches only its own pods. <code>sessions</code> has <code>maxMemory: 256mb</code> and <code>pages</code> has <code>64mb</code>;</li>
<li><code>sessions.enabled=false</code> removes everything of <code>sessions</code>, and <code>pages.enabled=false</code> does the same for <code>pages</code>. Both are on by default;</li>
<li>the app has <code>SESSIONS_ADDR</code> and <code>PAGES_ADDR</code>: the real name of the Service, then <code>:6379</code>. When a cache is off, its variable is gone;</li>
<li><code>global.imageRegistry</code> changes the registry of the app and of both caches. When it isn't set, or there is no <code>global</code> at all, the registry is <code>registry.example.com</code>;</li>
<li>the subchart still installs by itself (<code>helm template x chart/charts/cache</code>).</li></ul>`,
    he: `<p>משתמשים ב-subchart בשם <code>cache</code> (גרסה 1.2.0) פעמיים, בתור <code>sessions</code> ובתור <code>pages</code>. שנה את <code>Chart.yaml</code>, את <code>values.yaml</code>, את ה-Deployment ואת ה-template של ה-subchart:</p><ul>
<li>שני ה-caches רצים זה לצד זה: שמות שונים, וכל Service מגיע רק ל-Pod-ים שלו. ל-<code>sessions</code> יש <code>maxMemory: 256mb</code>, ול-<code>pages</code> יש <code>64mb</code>.</li>
<li>הערך <code>sessions.enabled=false</code> מוריד את כל מה ששייך ל-<code>sessions</code>, והערך <code>pages.enabled=false</code> עושה אותו דבר ל-<code>pages</code>. שניהם דלוקים כברירת מחדל.</li>
<li>לאפליקציה יש <code>SESSIONS_ADDR</code> ו-<code>PAGES_ADDR</code>: השם האמיתי של ה-Service, ואחריו <code>:6379</code>. כש-cache כבוי, המשתנה שלו נעלם.</li>
<li>הערך <code>global.imageRegistry</code> משנה את ה-registry של האפליקציה ושל שני ה-caches. כשהוא לא מוגדר, או שאין <code>global</code> בכלל, ה-registry הוא <code>registry.example.com</code>.</li>
<li>אפשר עדיין להתקין את ה-subchart לבד (<code>helm template x chart/charts/cache</code>).</li></ul>`
  },
  open: "chart/Chart.yaml",
  files: {
    "chart/Chart.yaml": `apiVersion: v2
name: shop
version: 2.0.0
appVersion: "4.7.1"
dependencies:
  - name: cache
    version: 1.2.0
`,
    "chart/values.yaml": `replicas: 2
cache:
  maxMemory: 256mb
`,
    "chart/templates/deployment.yaml": `apiVersion: apps/v1
kind: Deployment
metadata:
  name: {{ .Release.Name }}-shop
spec:
  replicas: {{ .Values.replicas }}
  selector:
    matchLabels:
      app: {{ .Release.Name }}-shop
  template:
    metadata:
      labels:
        app: {{ .Release.Name }}-shop
    spec:
      containers:
        - name: shop
          image: {{ .Values.global.imageRegistry }}/shop:{{ .Chart.AppVersion }}
          env:
            - name: SESSIONS_ADDR
              value: {{ .Release.Name }}-cache:6379
`,
    "chart/charts/cache/templates/cache.yaml": `apiVersion: apps/v1
kind: Deployment
metadata:
  name: {{ .Release.Name }}-cache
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
        - name: cache
          image: registry.example.com/cache:{{ .Chart.AppVersion }}
          args: ["--maxmemory", {{ .Values.maxMemory | quote }}]
          ports:
            - name: cache
              containerPort: 6379
---
apiVersion: v1
kind: Service
metadata:
  name: {{ .Release.Name }}-cache
spec:
  selector:
    app: cache
  ports:
    - port: 6379
      targetPort: cache
`
  },
  given: {
    "chart/charts/cache/Chart.yaml": `apiVersion: v2
name: cache
version: 1.2.0
appVersion: "8.0.2"
`,
    "chart/charts/cache/values.yaml": `maxMemory: 32mb
`
  },
  checks: (() => {
    const app = (r, T) => { const d = T.all(r, "Deployment").find(x => /\/shop:/.test(T.container(x).image)); T.ok(d, "no Deployment runs the image shop"); return d; };
    const envOf = (T, d) => Object.fromEntries((T.container(d).env || []).map(e => [e.name, e.value]));
    const caches = (r, T) => T.all(r, "Deployment").filter(x => /\/cache:/.test(T.container(x).image)), mem = (T, d) => { const a = [].concat(T.container(d).command || [], T.container(d).args || []); return a[a.indexOf("--maxmemory") + 1]; };
    // the memory of the cache that an address really reaches
    const reach = (r, T, addr, name) => { T.ok(addr, `the app has no ${name}`); const [host, port] = String(addr).split(":"); T.eq(port, "6379", `port in ${name}`); const s = T.all(r, "Service").filter(x => x.metadata.name === host); T.ok(s.length === 1, `${name} is ${addr}, and ${s.length} Services have the name ${host} (found: ${T.all(r, "Service").map(x => x.metadata.name).join(", ")})`); const p = T.all(r, "Deployment").filter(d => T.matches({ matchLabels: s[0].spec.selector }, T.pod(d).metadata.labels)); T.ok(p.length === 1, `the Service ${host} reaches the pods of ${p.length} Deployments: ${p.map(d => d.metadata.name).join(", ") || "none"}`); return mem(T, p[0]); };
    return [
      { t: { en: "Two caches side by side, each with its own memory", he: "שני caches זה לצד זה, לכל אחד הזיכרון שלו" }, run: async (T) => { const r = T.valid(await T.helm()), c = caches(r, T), n = T.all(r).map(o => o.kind + "/" + o.metadata.name); T.ok(c.length === 2, `found ${c.length} cache Deployments, want 2`); T.ok(new Set(n).size === n.length, `two objects have the same name: ${n.find((x, i) => n.indexOf(x) !== i)}`); T.eq(c.map(d => mem(T, d)).sort(), ["256mb", "64mb"], "maxmemory of the caches"); for (const d of c) T.ok(c.filter(o => T.matches(d.spec.selector, T.pod(o).metadata.labels)).length === 1, `the selector of ${d.metadata.name} matches the pods of both caches`); } },
      { t: { en: "The app reaches the right cache at each address", he: "האפליקציה מגיעה ל-cache הנכון בכל כתובת" }, run: async (T) => { for (const rel of ["demo", "blue"]) { const r = T.valid(await T.helm({ release: rel })), e = envOf(T, app(r, T)); T.eq(reach(r, T, e.SESSIONS_ADDR, "SESSIONS_ADDR"), "256mb", "maxmemory behind SESSIONS_ADDR"); T.eq(reach(r, T, e.PAGES_ADDR, "PAGES_ADDR"), "64mb", "maxmemory behind PAGES_ADDR"); } } },
      { t: { en: "Each cache can be turned off, with its variable", he: "אפשר לכבות כל cache, יחד עם המשתנה שלו" }, run: async (T) => { for (const [off, gone, left, m] of [["sessions", "SESSIONS_ADDR", "PAGES_ADDR", "64mb"], ["pages", "PAGES_ADDR", "SESSIONS_ADDR", "256mb"]]) { const r = T.valid(await T.helm({ set: [off + ".enabled=false"] })), e = envOf(T, app(r, T)), c = caches(r, T); T.ok(c.length === 1 && mem(T, c[0]) === m, `with ${off}.enabled=false there are ${c.length} caches (${c.map(d => mem(T, d)).join(", ")}), want only the one with ${m}`); T.eq(T.all(r, "Service").length, 1, `Services with ${off}.enabled=false`); T.ok(!(gone in e), `${off} is off, but the app still has ${gone}`); T.eq(reach(r, T, e[left], left), m, `maxmemory behind ${left}`); } const r = T.valid(await T.helm({ set: ["sessions.enabled=false", "pages.enabled=false"] })); T.eq(T.all(r).length, T.all(r).filter(o => /shop/.test(o.metadata.name)).length, "objects left when both caches are off (only the app)"); } },
      { t: { en: "One global registry for all, with a safe default", he: "registry גלובלי אחד לכולם, עם ברירת מחדל בטוחה" }, run: async (T) => { const im = (r) => T.all(r, "Deployment").map(d => T.container(d).image).sort(), W = (h) => [`${h}/cache:8.0.2`, `${h}/cache:8.0.2`, `${h}/shop:4.7.1`]; T.eq(im(T.valid(await T.helm({ set: ["global.imageRegistry=mirror.example.com"] }))), W("mirror.example.com"), "images with global.imageRegistry=mirror.example.com"); T.eq(im(T.valid(await T.helm())), W("registry.example.com"), "images without it"); T.eq(im(T.valid(await T.helm({ valuesObject: { global: { other: 1 } } }))), W("registry.example.com"), "images when global has only another key"); T.eq(im(T.valid(await T.helm({ valuesObject: { global: null } }))), W("registry.example.com"), "images when global is null"); } },
      { t: { en: "The subchart still works alone", he: "ה-subchart עדיין עובד לבד" }, run: async (T) => { const r = T.valid(await T.helm({ dir: "chart/charts/cache", release: "x" })), d = T.get(r, "Deployment"), s = T.get(r, "Service"); T.eq([T.container(d).image, mem(T, d)], ["registry.example.com/cache:8.0.2", "32mb"], "image and maxmemory"); T.ok(T.matches({ matchLabels: s.spec.selector }, T.pod(d).metadata.labels), "its Service does not select its pods"); } }
    ];
  })(),
  solution: {
    "chart/Chart.yaml": `apiVersion: v2
name: shop
version: 2.0.0
appVersion: "4.7.1"
dependencies:
  - name: cache
    version: 1.2.0
    alias: sessions
    condition: sessions.enabled
  - name: cache
    version: 1.2.0
    alias: pages
    condition: pages.enabled
`,
    "chart/values.yaml": `replicas: 2
sessions:
  enabled: true
  maxMemory: 256mb
pages:
  enabled: true
  maxMemory: 64mb
`,
    "chart/templates/deployment.yaml": `apiVersion: apps/v1
kind: Deployment
metadata:
  name: {{ .Release.Name }}-shop
spec:
  replicas: {{ .Values.replicas }}
  selector:
    matchLabels:
      app: {{ .Release.Name }}-shop
  template:
    metadata:
      labels:
        app: {{ .Release.Name }}-shop
    spec:
      containers:
        - name: shop
          image: {{ ((.Values.global).imageRegistry) | default "registry.example.com" }}/shop:{{ .Chart.AppVersion }}
          env:
            {{- range $name := list "sessions" "pages" }}
            {{- if (index $.Values $name).enabled }}
            - name: {{ upper $name }}_ADDR
              value: {{ $.Release.Name }}-{{ $name }}:6379
            {{- end }}
            {{- end }}
`,
    "chart/charts/cache/templates/cache.yaml": `apiVersion: apps/v1
kind: Deployment
metadata:
  name: {{ .Release.Name }}-{{ .Chart.Name }}
spec:
  replicas: 1
  selector:
    matchLabels:
      app: {{ .Release.Name }}-{{ .Chart.Name }}
  template:
    metadata:
      labels:
        app: {{ .Release.Name }}-{{ .Chart.Name }}
    spec:
      containers:
        - name: cache
          image: {{ ((.Values.global).imageRegistry) | default "registry.example.com" }}/cache:{{ .Chart.AppVersion }}
          args: ["--maxmemory", {{ .Values.maxMemory | quote }}]
          ports:
            - name: cache
              containerPort: 6379
---
apiVersion: v1
kind: Service
metadata:
  name: {{ .Release.Name }}-{{ .Chart.Name }}
spec:
  selector:
    app: {{ .Release.Name }}-{{ .Chart.Name }}
  ports:
    - port: 6379
      targetPort: cache
`
  },
  hints: [
    { en: `In <code>Chart.yaml</code> write the same <code>name: cache</code> and <code>version</code> twice, each time with another <code>alias</code> and its own <code>condition</code>.`, he: `ב-<code>Chart.yaml</code> כתוב פעמיים את אותם <code>name: cache</code> ו-<code>version</code>, בכל פעם עם <code>alias</code> אחר ו-<code>condition</code> משלו.` },
    { en: `In the subchart, <code>{{ .Release.Name }}-{{ .Chart.Name }}</code> gives <code>demo-sessions</code> and <code>demo-pages</code>. Use it for both names, the pod label and both selectors.`, he: `ב-subchart, הביטוי <code>{{ .Release.Name }}-{{ .Chart.Name }}</code> נותן <code>demo-sessions</code> ו-<code>demo-pages</code>. השתמש בו בשני השמות, ב-label של ה-Pod ובשני ה-selectors.` },
    { en: `The registry: <code>{{ ((.Values.global).imageRegistry) | default "registry.example.com" }}</code>, in both templates. In the app, put each variable inside <code>{{- if .Values.sessions.enabled }}</code>.`, he: `ה-registry: <code>{{ ((.Values.global).imageRegistry) | default "registry.example.com" }}</code>, בשני ה-templates. באפליקציה שים כל משתנה בתוך <code>{{- if .Values.sessions.enabled }}</code>.` }
  ],
  lessons: ["k8s-helm-deep"],
  after: {
    en: `<ul><li>If the path in <code>condition</code> doesn't exist in the values, Helm ignores the condition and the subchart is <b>on</b>. Always write <code>enabled</code> in <code>values.yaml</code>.</li><li>The parent guesses the name of the Service of the subchart. When the subchart changes its naming, the app points at nothing. Let a named template of the subchart return the name, or set <code>fullnameOverride</code>.</li><li><code>Chart.lock</code> keeps the exact versions. In CI run <code>helm dependency build</code>, which uses the lock, and not <code>update</code>, which picks new versions.</li><li>All the objects of the parent and the subcharts are one release, sorted by kind and sent together. A subchart does not wait to be ready before the parent starts.</li></ul>`,
    he: `<ul><li>אם הנתיב ב-<code>condition</code> לא קיים ב-values, Helm מתעלם מהתנאי וה-subchart <b>דלוק</b>. תמיד כתוב את <code>enabled</code> ב-<code>values.yaml</code>.</li><li>האב מנחש את שם ה-Service של ה-subchart. כשה-subchart משנה את השמות שלו, האפליקציה מצביעה על כלום. תן ל-named template של ה-subchart להחזיר את השם, או הגדר <code>fullnameOverride</code>.</li><li>הקובץ <code>Chart.lock</code> שומר את הגרסאות המדויקות. ב-CI הרץ <code>helm dependency build</code>, שמשתמש ב-lock, ולא <code>update</code>, שבוחר גרסאות חדשות.</li><li>כל האובייקטים של האב ושל ה-subcharts הם release אחד, ממוינים לפי kind ונשלחים יחד. האב לא מחכה שה-subchart יהיה מוכן.</li></ul>`
  }
},
{
  id: "helm-one-template-many-workloads", track: "helm", level: 3, kind: "refactor", minutes: 30,
  title: { en: "One named template for every workload", he: "named template אחד לכל ה-workloads" },
  why: { en: "The chart has the same Deployment copied for web, worker and mailer. A security fix reached two of the three.", he: "ב-chart יש אותו Deployment מועתק ל-web, ל-worker ול-mailer. תיקון אבטחה הגיע רק לשניים מתוך השלושה." },
  learn: {
    en: `<p>A named template gets <b>one</b> argument. When it needs more than that, pack a <code>dict</code>:</p>
<pre>{{- define "acme.queue" -}}
name: {{ .root.Release.Name }}-{{ .name }}
size: {{ .queue.size | default 10 }}
{{- end }}

{{- range $name, $queue := .Values.queues }}
---
{{ include "acme.queue" (dict "root" $ "name" $name "queue" $queue) }}
{{- end }}</pre>
<p>Inside the template the dot is the dict, and even <code>$</code> is the dict. That is why the root must travel in it.</p>
<p>To join two maps: <code>merge A B</code>. Keys that exist in both keep the value of <b>A</b>. Be careful: <code>merge</code> <b>changes A itself</b>, and the next turn of the loop sees the change. Start from an empty map or from a copy:</p>
<pre>{{- $all := merge (dict) .queue.tags .root.Values.commonTags }}</pre>
<p>When a value may be <code>0</code> or <code>false</code>, <code>default</code> replaces it. <code>hasKey</code> asks if it was really written: <code>{{ if hasKey .queue "size" }}</code>.</p>`,
    he: `<p>named template מקבל <b>ארגומנט אחד</b>. כשהוא צריך יותר, אורזים <code>dict</code>:</p>
<pre>{{- define "acme.queue" -}}
name: {{ .root.Release.Name }}-{{ .name }}
size: {{ .queue.size | default 10 }}
{{- end }}

{{- range $name, $queue := .Values.queues }}
---
{{ include "acme.queue" (dict "root" $ "name" $name "queue" $queue) }}
{{- end }}</pre>
<p>בתוך ה-template הנקודה היא ה-dict, וגם <code>$</code> הוא ה-dict. לכן השורש חייב לנסוע בתוכו.</p>
<p>לחיבור של שני maps: <code>merge A B</code>. מפתח שקיים בשניהם שומר על הערך של <b>A</b>. שים לב: <code>merge</code> <b>משנה את A עצמו</b>, והסיבוב הבא של הלולאה רואה את השינוי. התחל מ-map ריק או מעותק:</p>
<pre>{{- $all := merge (dict) .queue.tags .root.Values.commonTags }}</pre>
<p>כשערך יכול להיות <code>0</code> או <code>false</code>, הפונקציה <code>default</code> מחליפה אותו. הפונקציה <code>hasKey</code> שואלת אם הוא באמת נכתב: <code>{{ if hasKey .queue "size" }}</code>.</p>`
  },
  task: {
    en: `<p>Rewrite the chart around a map <code>workloads</code> in <code>values.yaml</code>. The YAML of a Deployment is written once, in <code>_workload.tpl</code>. The objects with the default values stay as they are today: same names, images, commands, replicas, ports and variables.</p>
<pre>commonEnv: { ... }            # for every workload
workloads:
  &lt;name&gt;:
    enabled: false            # optional, default true
    replicas: 3               # optional, default 1. 0 means 0
    command: [...]            # optional
    port: 8080                # optional: container port, and a Service on port 80
    env: { ... }              # optional: wins over commonEnv</pre>
<ul><li>A new entry in <code>workloads</code> gives a new Deployment <code>&lt;release&gt;-&lt;name&gt;</code>, with no change in the templates. The image is <code>image.repository</code> and <code>image.tag</code>.</li><li>A Service <code>&lt;release&gt;-&lt;name&gt;</code> exists only when there is a <code>port</code>, and reaches only that workload.</li><li>Variables of one workload never show up in another one.</li></ul>`,
    he: `<p>כתוב מחדש את ה-chart סביב map בשם <code>workloads</code> ב-<code>values.yaml</code>. ה-YAML של Deployment כתוב פעם אחת, ב-<code>_workload.tpl</code>. עם ערכי ברירת המחדל האובייקטים נשארים כמו היום: אותם שמות, images, פקודות, replicas, פורטים ומשתנים.</p>
<pre>commonEnv: { ... }            # for every workload
workloads:
  &lt;name&gt;:
    enabled: false            # optional, default true
    replicas: 3               # optional, default 1. 0 means 0
    command: [...]            # optional
    port: 8080                # optional: container port, and a Service on port 80
    env: { ... }              # optional: wins over commonEnv</pre>
<ul><li>פריט חדש ב-<code>workloads</code> נותן Deployment חדש בשם <code>&lt;release&gt;-&lt;name&gt;</code>, בלי שינוי ב-templates. ה-image הוא <code>image.repository</code> ו-<code>image.tag</code>.</li><li>Service בשם <code>&lt;release&gt;-&lt;name&gt;</code> קיים רק כשיש <code>port</code>, ומגיע רק ל-workload הזה.</li><li>משתנים של workload אחד אף פעם לא מופיעים באחר.</li></ul>`
  },
  open: "chart/templates/_workload.tpl",
  files: (() => {
    const dep = (name, n, cmd, port, env) => `apiVersion: apps/v1
kind: Deployment
metadata:
  name: {{ .Release.Name }}-${name}
spec:
  replicas: ${n}
  selector:
    matchLabels:
      app: {{ .Release.Name }}-${name}
  template:
    metadata:
      labels:
        app: {{ .Release.Name }}-${name}
    spec:
      containers:
        - name: ${name}
          image: {{ .Values.image.repository }}:{{ .Values.image.tag }}
          command: ${cmd}
${port ? `          ports:
            - name: http
              containerPort: ${port}
` : ""}          env:
${env.map(([k, v]) => `            - name: ${k}
              value: "${v}"
`).join("")}`;
    return {
      "chart/values.yaml": `image:
  repository: registry.example.com/shop
  tag: "4.7.1"
commonEnv:
  LOG_LEVEL: info
  REGION: eu
# workloads:
`,
      "chart/templates/_workload.tpl": `{{- define "shop.deployment" -}}
{{/* The Deployment of one workload */}}
{{- end }}
`,
      "chart/templates/workloads.yaml": [dep("web", 3, `["/shop", "web"]`, 8080, [["LOG_LEVEL", "info"], ["REGION", "eu"], ["CACHE", "on"]]), dep("worker", 1, `["/shop", "worker"]`, 0, [["LOG_LEVEL", "debug"], ["REGION", "eu"]]), dep("mailer", 1, `["/shop", "mailer"]`, 0, [["LOG_LEVEL", "info"], ["REGION", "eu"]])].join("---\n") + `---
apiVersion: v1
kind: Service
metadata:
  name: {{ .Release.Name }}-web
spec:
  selector:
    app: {{ .Release.Name }}-web
  ports:
    - port: 80
      targetPort: http
`
    };
  })(),
  given: { "chart/Chart.yaml": `apiVersion: v2
name: shop
version: 3.0.0
` },
  checks: (() => {
    const show = (T, r) => Object.fromEntries(T.all(r, "Deployment").map(d => { const c = T.container(d); return [d.metadata.name, { image: c.image, replicas: d.spec.replicas, command: c.command || [], ports: (c.ports || []).map(p => p.containerPort), env: Object.fromEntries((c.env || []).map(e => [e.name, e.value])) }]; }));
    const run = async (T, w, o) => T.valid(await T.helm(Object.assign({ valuesObject: { workloads: w } }, o))), IM = "registry.example.com/shop:4.7.1", CE = { LOG_LEVEL: "info", REGION: "eu" };
    const one = (T, r, n) => { const d = show(T, r)[n]; if (!d) T.fail(`no Deployment ${n} (found: ${Object.keys(show(T, r)).join(", ") || "none"})`); return d; };
    return [
      { t: { en: "The default values give the same objects as before", he: "ערכי ברירת המחדל נותנים את אותם אובייקטים כמו קודם" }, run: async (T) => { const r = T.valid(await T.helm()), s = show(T, r), W = { "demo-web": { image: IM, replicas: 3, command: ["/shop", "web"], ports: [8080], env: { LOG_LEVEL: "info", REGION: "eu", CACHE: "on" } }, "demo-worker": { image: IM, replicas: 1, command: ["/shop", "worker"], ports: [], env: { LOG_LEVEL: "debug", REGION: "eu" } }, "demo-mailer": { image: IM, replicas: 1, command: ["/shop", "mailer"], ports: [], env: CE } }; T.eq(Object.keys(s).sort(), Object.keys(W).sort(), "Deployments"); for (const n in W) T.eq(s[n], W[n], n); T.eq(T.all(r, "Service").map(x => x.metadata.name), ["demo-web"], "Services"); } },
      { t: { en: "A new workload needs only values", he: "workload חדש צריך רק values" }, run: async (T) => { const r = await run(T, { reports: { command: ["/shop", "reports"], port: 9000, replicas: 2, env: { MODE: "fast" } }, tiny: {} }); T.eq(one(T, r, "demo-reports"), { image: IM, replicas: 2, command: ["/shop", "reports"], ports: [9000], env: Object.assign({ MODE: "fast" }, CE) }, "demo-reports"); T.eq(one(T, r, "demo-tiny"), { image: IM, replicas: 1, command: [], ports: [], env: CE }, "demo-tiny (an empty entry)"); T.ok(one(T, r, "demo-web"), ""); } },
      { t: { en: "Replicas 0 stays 0, and enabled: false removes everything", he: "replicas של 0 נשאר 0, ו-enabled: false מוחק הכל" }, run: async (T) => { const r = await run(T, { worker: { replicas: 0 }, web: { enabled: false } }); T.eq(one(T, r, "demo-worker").replicas, 0, "replicas of worker"); T.ok(!T.all(r).some(o => o.metadata.name === "demo-web"), "web has enabled: false, but some of its objects are still there"); T.ok(one(T, r, "demo-mailer"), ""); } },
      { t: { en: "Own variables win, and never leak to another workload", he: "משתנים של ה-workload מנצחים, ואף פעם לא דולפים לאחר" }, run: async (T) => { const r = await run(T, { aaa: { env: { LOG_LEVEL: "trace", ONLY_A: "1" } }, zzz: { env: { REGION: "us" } } }); T.eq(one(T, r, "demo-aaa").env, { LOG_LEVEL: "trace", ONLY_A: "1", REGION: "eu" }, "variables of aaa"); T.eq(one(T, r, "demo-mailer").env, CE, "variables of mailer, which comes after aaa"); T.eq(one(T, r, "demo-zzz").env, { LOG_LEVEL: "info", REGION: "us" }, "variables of zzz"); } },
      { t: { en: "A Service only with a port, and only to its own pods", he: "Service רק כשיש port, ורק ל-Pod-ים שלו" }, run: async (T) => { const r = await run(T, { api: { port: 7000 } }, { release: "blue" }), sv = T.all(r, "Service"); T.eq(sv.map(s => s.metadata.name).sort(), ["blue-api", "blue-web"], "Services"); for (const s of sv) { const p = T.all(r, "Deployment").filter(d => T.matches({ matchLabels: s.spec.selector }, T.pod(d).metadata.labels)); T.eq(p.map(d => d.metadata.name), [s.metadata.name], `Deployments behind the Service ${s.metadata.name}`); const c = T.container(p[0]), q = s.spec.ports[0]; T.eq([q.port, typeof q.targetPort === "string" ? ((c.ports || []).find(x => x.name === q.targetPort) || {}).containerPort : q.targetPort], [80, s.metadata.name === "blue-api" ? 7000 : 8080], `port and target of ${s.metadata.name}`); } } },
      { t: { en: "The Deployment is written once, in _workload.tpl", he: "ה-Deployment כתוב פעם אחת, ב-_workload.tpl" }, run: async (T) => { const n = (f) => (T.code(f).match(/kind:\s*Deployment/g) || []).length; T.eq([n("chart/templates/_workload.tpl"), n("chart/templates/workloads.yaml")], [1, 0], "how many times 'kind: Deployment' is written in _workload.tpl and in workloads.yaml"); } }
    ];
  })(),
  solution: {
    "chart/values.yaml": `image:
  repository: registry.example.com/shop
  tag: "4.7.1"
commonEnv:
  LOG_LEVEL: info
  REGION: eu
workloads:
  web:
    replicas: 3
    command: ["/shop", "web"]
    port: 8080
    env:
      CACHE: "on"
  worker:
    command: ["/shop", "worker"]
    env:
      LOG_LEVEL: debug
  mailer:
    command: ["/shop", "mailer"]
`,
    "chart/templates/_workload.tpl": `{{- define "shop.deployment" -}}
{{- $full := printf "%s-%s" .root.Release.Name .name -}}
{{- $env := merge (dict) (.w.env | default dict) .root.Values.commonEnv -}}
apiVersion: apps/v1
kind: Deployment
metadata:
  name: {{ $full }}
spec:
  replicas: {{ if hasKey .w "replicas" }}{{ .w.replicas }}{{ else }}1{{ end }}
  selector:
    matchLabels:
      app: {{ $full }}
  template:
    metadata:
      labels:
        app: {{ $full }}
    spec:
      containers:
        - name: {{ .name }}
          image: {{ .root.Values.image.repository }}:{{ .root.Values.image.tag }}
          {{- with .w.command }}
          command: {{ toJson . }}
          {{- end }}
          {{- with .w.port }}
          ports:
            - name: http
              containerPort: {{ . }}
          {{- end }}
          env:
            {{- range $k, $v := $env }}
            - name: {{ $k }}
              value: {{ $v | quote }}
            {{- end }}
{{- end }}

{{- define "shop.service" -}}
{{- $full := printf "%s-%s" .root.Release.Name .name -}}
apiVersion: v1
kind: Service
metadata:
  name: {{ $full }}
spec:
  selector:
    app: {{ $full }}
  ports:
    - port: 80
      targetPort: http
{{- end }}
`,
    "chart/templates/workloads.yaml": `{{- range $name, $w := .Values.workloads }}
{{- if ne (toString $w.enabled) "false" }}
{{- $ctx := dict "root" $ "name" $name "w" $w }}
---
{{ include "shop.deployment" $ctx }}
{{- if $w.port }}
---
{{ include "shop.service" $ctx }}
{{- end }}
{{- end }}
{{- end }}
`
  },
  hints: [
    { en: `Move the values first: three entries under <code>workloads</code>. Then copy the Deployment of <code>web</code> into the named template and replace one line at a time.`, he: `העבר קודם את הערכים: שלושה פריטים תחת <code>workloads</code>. אחר כך העתק את ה-Deployment של <code>web</code> ל-named template, והחלף שורה אחת בכל פעם.` },
    { en: `The variables: <code>merge (dict) (.w.env | default dict) .root.Values.commonEnv</code>. The empty <code>dict</code> in front takes the changes, so <code>commonEnv</code> stays clean.`, he: `המשתנים: <code>merge (dict) (.w.env | default dict) .root.Values.commonEnv</code>. ה-<code>dict</code> הריק שבהתחלה סופג את השינויים, וכך <code>commonEnv</code> נשאר נקי.` },
    { en: `For <code>enabled</code>, a missing key must mean on. <code>{{- if ne (toString $w.enabled) "false" }}</code> does that. For <code>replicas</code> use <code>hasKey</code>.`, he: `ב-<code>enabled</code>, מפתח חסר אומר "דלוק". הביטוי <code>{{- if ne (toString $w.enabled) "false" }}</code> עושה את זה. ב-<code>replicas</code> השתמש ב-<code>hasKey</code>.` }
  ],
  lessons: ["k8s-helm-deep"],
  after: {
    en: `<ul><li><code>merge</code> sees <code>0</code>, <code>false</code> and <code>""</code> as empty and fills them from the second map. When such values must win, use <code>mergeOverwrite (deepCopy $common) $own</code>, with the winner last.</li><li>Use a map and not a list for the workloads. One environment can then change <code>workloads.web.replicas</code> alone. With a list it must repeat everything.</li><li>A chart with <code>type: library</code> holds only named templates and can't be installed. It is the way to share this file between many charts.</li><li>Renaming a key in <code>workloads</code> renames the Deployment. Helm creates the new one and deletes the old one in the same upgrade, without waiting for the new pods.</li></ul>`,
    he: `<ul><li>הפונקציה <code>merge</code> רואה ב-<code>0</code>, ב-<code>false</code> וב-<code>""</code> ערכים ריקים, וממלאת אותם מה-map השני. כשערכים כאלה חייבים לנצח, השתמש ב-<code>mergeOverwrite (deepCopy $common) $own</code>, כשהמנצח אחרון.</li><li>השתמש ב-map ולא ברשימה בשביל ה-workloads. כך סביבה אחת יכולה לשנות רק את <code>workloads.web.replicas</code>. עם רשימה היא חייבת לחזור על הכל.</li><li>chart עם <code>type: library</code> מחזיק רק named templates ואי אפשר להתקין אותו. זו הדרך לשתף את הקובץ הזה בין הרבה charts.</li><li>שינוי שם של מפתח ב-<code>workloads</code> משנה את שם ה-Deployment. Helm יוצר את החדש ומוחק את הישן באותו upgrade, בלי לחכות ל-Pod-ים החדשים.</li></ul>`
  }
},
{
  id: "helm-migration-hook", track: "helm", level: 4, kind: "fix", minutes: 40,
  title: { en: "A migration hook that works on the first install and on the tenth upgrade", he: "hook של migration שעובד בהתקנה הראשונה וגם ב-upgrade העשירי" },
  why: { en: "The migration worked in staging. In a new environment the first install hangs, and in production it ran against the old database host and left no logs.", he: "ה-migration עבד ב-staging. בסביבה חדשה ההתקנה הראשונה נתקעת, וב-production הוא רץ מול ה-host הישן של ה-database ולא השאיר לוגים." },
  learn: {
    en: `<p>An annotation turns an object into a hook. Hooks run <b>outside</b> the normal list of objects:</p>
<pre>metadata:
  annotations:
    "helm.sh/hook": post-upgrade
    "helm.sh/hook-weight": "5"                  # text. Lower runs first, may be negative
    "helm.sh/hook-delete-policy": hook-failed</pre>
<p>The order of an upgrade: <code>pre-upgrade</code> hooks by weight, one at a time, and Helm waits for each Job. Then all the normal objects. Then <code>post-upgrade</code>. In a <code>pre-</code> hook:</p><ul>
<li>on the first install, <b>none</b> of the normal objects of the chart exist yet;</li>
<li>on an upgrade they exist, but with the <b>old</b> values.</li></ul>
<p>So a pre-hook can use only what is also a hook with a lower weight, or what lives outside the chart. A hook is not part of the release: <code>helm uninstall</code> doesn't delete it. Delete policies:</p><ul>
<li><code>before-hook-creation</code>: delete the old one just before creating the new one. This is the default when you write no policy, and it is off as soon as you write another one.</li>
<li><code>hook-succeeded</code>: delete after all the hooks of this event succeeded.</li>
<li><code>hook-failed</code>: delete after a failure, with its logs.</li></ul>`,
    he: `<p>annotation הופך אובייקט ל-hook. hooks רצים <b>מחוץ</b> לרשימה הרגילה של האובייקטים:</p>
<pre>metadata:
  annotations:
    "helm.sh/hook": post-upgrade
    "helm.sh/hook-weight": "5"                  # text. Lower runs first, may be negative
    "helm.sh/hook-delete-policy": hook-failed</pre>
<p>הסדר ב-upgrade: קודם hooks מסוג <code>pre-upgrade</code> לפי weight, אחד אחרי השני, ו-Helm מחכה לכל Job. אחר כך כל האובייקטים הרגילים. בסוף <code>post-upgrade</code>. בתוך hook מסוג <code>pre-</code>:</p><ul>
<li>בהתקנה הראשונה <b>אף אחד</b> מהאובייקטים הרגילים של ה-chart עוד לא קיים.</li>
<li>ב-upgrade הם קיימים, אבל עם הערכים <b>הישנים</b>.</li></ul>
<p>לכן pre-hook יכול להשתמש רק במה שהוא גם hook עם weight נמוך יותר, או במה שנמצא מחוץ ל-chart. hook לא שייך ל-release: הפקודה <code>helm uninstall</code> לא מוחקת אותו. אלה ה-delete policies:</p><ul>
<li>המדיניות <code>before-hook-creation</code>: מחק את הישן רגע לפני יצירת החדש. זו ברירת המחדל כשלא כותבים policy, והיא נעלמת ברגע שכותבים אחר.</li>
<li>המדיניות <code>hook-succeeded</code>: מחק אחרי שכל ה-hooks של האירוע הצליחו.</li>
<li>המדיניות <code>hook-failed</code>: מחק אחרי כישלון, יחד עם הלוגים.</li></ul>`
  },
  task: {
    en: `<p>Fix <code>templates/migrate.yaml</code>. You may add objects to it. The Secret <code>shop-db</code> already exists in the cluster, outside the chart.</p><ul>
<li>The Job runs once, before the new version of the app, on install and on upgrade. Not on rollback and not on delete.</li>
<li>It gets <code>DB_HOST</code> with the <b>new</b> value of this release, also on the first install, and still reads the Secret <code>shop-db</code>.</li>
<li>It runs with a ServiceAccount that this chart creates (not <code>default</code>). Everything the Job needs from the chart exists before it, by a strictly lower weight.</li>
<li>After success, nothing of the migration is left in the cluster. After a failure the Job stays, so that you can read its logs, and the next upgrade still works.</li>
<li>One try only: the Job never retries. It gives up by itself after 240 seconds or less, before the 5 minute timeout of Helm.</li>
<li>The ConfigMap and the ServiceAccount of the app itself stay normal objects of the release (<code>templates/app.yaml</code> is read-only).</li></ul>`,
    he: `<p>תקן את <code>templates/migrate.yaml</code>. מותר להוסיף לו אובייקטים. ה-Secret בשם <code>shop-db</code> כבר קיים ב-cluster, מחוץ ל-chart.</p><ul>
<li>ה-Job רץ פעם אחת, לפני הגרסה החדשה של האפליקציה, בהתקנה וב-upgrade. לא ב-rollback ולא במחיקה.</li>
<li>הוא מקבל את <code>DB_HOST</code> עם הערך <b>החדש</b> של ה-release הזה, גם בהתקנה הראשונה, ועדיין קורא את ה-Secret בשם <code>shop-db</code>.</li>
<li>הוא רץ עם ServiceAccount שה-chart הזה יוצר (לא <code>default</code>). כל מה שה-Job צריך מה-chart קיים לפניו, בעזרת weight נמוך ממש.</li>
<li>אחרי הצלחה לא נשאר ב-cluster שום דבר מה-migration. אחרי כישלון ה-Job נשאר, כדי שתוכל לקרוא את הלוגים שלו, וה-upgrade הבא עדיין עובד.</li>
<li>ניסיון אחד בלבד: ה-Job אף פעם לא מנסה שוב. הוא מוותר לבד אחרי 240 שניות או פחות, לפני ה-timeout של 5 דקות של Helm.</li>
<li>ה-ConfigMap וה-ServiceAccount של האפליקציה עצמה נשארים אובייקטים רגילים של ה-release (הקובץ <code>templates/app.yaml</code> לקריאה בלבד).</li></ul>`
  },
  open: "chart/templates/migrate.yaml",
  files: { "chart/templates/migrate.yaml": `apiVersion: batch/v1
kind: Job
metadata:
  name: {{ .Release.Name }}-migrate
  annotations:
    "helm.sh/hook": pre-install,pre-upgrade
    "helm.sh/hook-delete-policy": hook-succeeded,hook-failed
spec:
  template:
    spec:
      serviceAccountName: {{ .Release.Name }}-app
      restartPolicy: OnFailure
      containers:
        - name: migrate
          image: {{ .Values.image }}
          command: ["/shop", "migrate"]
          envFrom:
            - configMapRef:
                name: {{ .Release.Name }}-config
            - secretRef:
                name: shop-db
` },
  given: {
    "chart/Chart.yaml": `apiVersion: v2
name: shop
version: 4.0.0
`,
    "chart/values.yaml": `image: registry.example.com/shop:4.7.1
config:
  DB_HOST: db.example.com
  LOG_LEVEL: info
`,
    "chart/templates/app.yaml": `apiVersion: v1
kind: ServiceAccount
metadata:
  name: {{ .Release.Name }}-app
---
apiVersion: v1
kind: ConfigMap
metadata:
  name: {{ .Release.Name }}-config
data:
  {{- toYaml .Values.config | nindent 2 }}
---
apiVersion: apps/v1
kind: Deployment
metadata:
  name: {{ .Release.Name }}-shop
spec:
  replicas: 2
  selector:
    matchLabels:
      app: {{ .Release.Name }}-shop
  template:
    metadata:
      labels:
        app: {{ .Release.Name }}-shop
    spec:
      serviceAccountName: {{ .Release.Name }}-app
      containers:
        - name: shop
          image: {{ .Values.image }}
          envFrom:
            - configMapRef:
                name: {{ .Release.Name }}-config
            - secretRef:
                name: shop-db
`
  },
  checks: (() => {
    const A = (o, k) => ((o.metadata.annotations || {})["helm.sh/" + k] || ""), key = (o) => o.kind + "/" + o.metadata.name, list = (s) => s.split(",").map(x => x.trim()).filter(Boolean);
    const weight = (o) => parseInt(A(o, "hook-weight") || "0", 10), policy = (o) => { const p = list(A(o, "hook-delete-policy")); return p.length ? p : ["before-hook-creation"]; };
    // plays an install or an upgrade the way Helm does, on a cluster that is a Map of objects
    async function play(T, cluster, o) {
      const r = T.valid(await T.helm({ upgrade: !!o.upgrade, revision: o.rev || 1, valuesObject: o.values || {} })), all = T.all(r), log = { jobs: [], failed: false, order: [] };
      const runHooks = (event) => {
        const hooks = all.filter(x => list(A(x, "hook")).includes(event)).sort((a, b) => weight(a) - weight(b) || (a.kind === "Job") - (b.kind === "Job")), done = [];
        for (const h of hooks) {
          if (cluster.has(key(h))) { if (policy(h).includes("before-hook-creation")) cluster.delete(key(h)); else T.fail(`${o.what}: ${key(h)} is still there from an earlier run, and Helm can't create it again: "already exists"`); }
          cluster.set(key(h), h); log.order.push(key(h));
          if (h.kind === "Job") {
            const s = h.spec.template.spec, c = s.containers[0], env = {};
            const need = (kind, name) => { const k = `${kind}/${name}`; if (!cluster.has(k)) T.fail(`${o.what}: the Job needs ${k}, and it does not exist yet when the hook runs. The pod never starts`); const x = cluster.get(k); if (A(x, "hook") && weight(x) >= weight(h)) T.fail(`${o.what}: ${k} has weight ${weight(x)} and the Job has ${weight(h)}. It needs a strictly lower weight to come first`); return x; };
            const sa = s.serviceAccountName || "default"; if (sa === "default") T.fail("the Job runs with the ServiceAccount default"); need("ServiceAccount", sa);
            for (const f of c.envFrom || []) { const x = f.configMapRef ? need("ConfigMap", f.configMapRef.name) : need("Secret", f.secretRef.name); Object.assign(env, x.data, x.stringData); }
            for (const e of c.env || []) { const v = e.valueFrom || {}, q = v.configMapKeyRef || v.secretKeyRef; env[e.name] = q ? Object.assign({}, need(v.configMapKeyRef ? "ConfigMap" : "Secret", q.name).data, cluster.get(`Secret/${q.name}`) && cluster.get(`Secret/${q.name}`).stringData)[q.key] : e.value; }
            for (const v of s.volumes || []) { if (v.configMap) need("ConfigMap", v.configMap.name); if (v.secret) need("Secret", v.secret.secretName); }
            log.jobs.push({ event, name: h.metadata.name, env, spec: h.spec });
            if (o.fail) { log.failed = true; if (policy(h).includes("hook-failed")) cluster.delete(key(h)); for (const d of done) if (policy(d).includes("hook-succeeded")) cluster.delete(key(d)); return false; }
          }
          done.push(h);
        }
        for (const d of done) if (policy(d).includes("hook-succeeded")) cluster.delete(key(d));
        return true;
      };
      const ev = o.upgrade ? "upgrade" : "install"; if (!runHooks("pre-" + ev)) return log;
      for (const x of all) if (!A(x, "hook")) { cluster.set(key(x), x); log.order.push(key(x)); }
      runHooks("post-" + ev); return log;
    }
    const fresh = () => new Map([["Secret/shop-db", { kind: "Secret", metadata: { name: "shop-db" }, stringData: { DB_PASSWORD: "x" } }]]);
    const APP = ["ConfigMap/demo-config", "Deployment/demo-shop", "Secret/shop-db", "ServiceAccount/demo-app"];
    return [
      { t: { en: "First install: everything the Job needs is there before it", he: "התקנה ראשונה: כל מה שה-Job צריך קיים לפניו" }, run: async (T) => { const l = await play(T, fresh(), { what: "first install" }); T.ok(l.jobs.length === 1, `the migration ran ${l.jobs.length} times on install, want 1`); T.ok(l.jobs[0].event === "pre-install", `the migration runs in ${l.jobs[0].event}, after the new version of the app`); T.eq([l.jobs[0].env.DB_HOST, l.jobs[0].env.DB_PASSWORD], ["db.example.com", "x"], "DB_HOST, and DB_PASSWORD from the Secret shop-db, in the Job"); } },
      { t: { en: "Upgrade: the Job sees the new config", he: "upgrade: ה-Job רואה את ה-config החדש" }, run: async (T) => { const c = fresh(); await play(T, c, { what: "first install" }); const l = await play(T, c, { what: "upgrade", upgrade: true, rev: 2, values: { config: { DB_HOST: "db2.example.com" } } }); T.ok(l.jobs.length === 1 && l.jobs[0].event === "pre-upgrade", `on an upgrade the migration ran ${l.jobs.length} times (${l.jobs.map(j => j.event).join(", ")}), want once in pre-upgrade`); T.eq(l.jobs[0].env.DB_HOST, "db2.example.com", "DB_HOST in the Job on an upgrade that changes it"); } },
      { t: { en: "Only on install and upgrade", he: "רק בהתקנה וב-upgrade" }, run: async (T) => { const r = T.valid(await T.helm()); for (const j of T.all(r, "Job")) { const e = list(A(j, "hook")); T.ok(e.length, `the Job ${j.metadata.name} is a normal object: Helm sends it together with the app`); const bad = e.filter(x => !["pre-install", "pre-upgrade"].includes(x)); T.ok(!bad.length, `the Job also runs on ${bad.join(", ")}`); } T.eq(T.all(r, "Job").length, 1, "number of Jobs"); } },
      { t: { en: "Success leaves nothing behind, and the app keeps its own objects", he: "הצלחה לא משאירה כלום, והאפליקציה שומרת על האובייקטים שלה" }, run: async (T) => { const c = fresh(); await play(T, c, { what: "first install" }); await play(T, c, { what: "upgrade", upgrade: true, rev: 2 }); const now = [...c.keys()].sort(), extra = now.filter(k => !APP.includes(k)), gone = APP.filter(k => !now.includes(k)); T.ok(!extra.length, `left in the cluster after success: ${extra.join(", ")}`); T.ok(!gone.length, `the app lost ${gone.join(", ")}: a hook with the same name deleted it`); const h = APP.filter(k => k !== "Secret/shop-db" && A(c.get(k), "hook")); T.ok(!h.length, `${h.join(", ")} became a hook, so it is no longer part of the release`); } },
      { t: { en: "A failure keeps the Job for its logs, and the next upgrade works", he: "כישלון משאיר את ה-Job בשביל הלוגים, וה-upgrade הבא עובד" }, run: async (T) => { const c = fresh(); await play(T, c, { what: "first install" }); const l = await play(T, c, { what: "failed upgrade", upgrade: true, rev: 2, fail: true }); T.ok(l.jobs.length, "the migration did not run"); T.ok(c.has("Job/" + l.jobs[0].name), "the failed Job was deleted, and its logs with it (hook-failed)"); const n = await play(T, c, { what: "the upgrade after a failure", upgrade: true, rev: 3 }); T.ok(n.jobs.length === 1, "the next migration did not run"); } },
      { t: { en: "One try, and it gives up before Helm does", he: "ניסיון אחד, והוא מוותר לפני Helm" }, run: async (T) => { const j = T.get(T.valid(await T.helm()), "Job").spec; T.ok(j.backoffLimit === 0, `backoffLimit is ${j.backoffLimit == null ? "missing (the default is 6)" : j.backoffLimit}, want 0`); T.eq(j.template.spec.restartPolicy, "Never", "restartPolicy"); T.ok(j.activeDeadlineSeconds > 0 && j.activeDeadlineSeconds <= 240, `activeDeadlineSeconds of the Job is ${j.activeDeadlineSeconds || "missing"}, want 240 or less`); } }
    ];
  })(),
  solution: { "chart/templates/migrate.yaml": `# A copy of the config and an identity only for the migration: they are created before the Job.
apiVersion: v1
kind: ServiceAccount
metadata:
  name: {{ .Release.Name }}-migrate
  annotations:
    "helm.sh/hook": pre-install,pre-upgrade
    "helm.sh/hook-weight": "-10"
    "helm.sh/hook-delete-policy": before-hook-creation,hook-succeeded
---
apiVersion: v1
kind: ConfigMap
metadata:
  name: {{ .Release.Name }}-migrate
  annotations:
    "helm.sh/hook": pre-install,pre-upgrade
    "helm.sh/hook-weight": "-10"
    "helm.sh/hook-delete-policy": before-hook-creation,hook-succeeded
data:
  {{- toYaml .Values.config | nindent 2 }}
---
apiVersion: batch/v1
kind: Job
metadata:
  name: {{ .Release.Name }}-migrate
  annotations:
    "helm.sh/hook": pre-install,pre-upgrade
    "helm.sh/hook-weight": "0"
    "helm.sh/hook-delete-policy": before-hook-creation,hook-succeeded
spec:
  backoffLimit: 0
  activeDeadlineSeconds: 240
  template:
    spec:
      serviceAccountName: {{ .Release.Name }}-migrate
      restartPolicy: Never
      containers:
        - name: migrate
          image: {{ .Values.image }}
          command: ["/shop", "migrate"]
          envFrom:
            - configMapRef:
                name: {{ .Release.Name }}-migrate
            - secretRef:
                name: shop-db
` },
  hints: [
    { en: `Play the first install in your head. The cluster is empty except for <code>shop-db</code>. What does the Job ask for?`, he: `דמיין את ההתקנה הראשונה. ה-cluster ריק חוץ מ-<code>shop-db</code>. מה ה-Job מבקש?` },
    { en: `Don't turn the objects of the app into hooks. Add a second ServiceAccount and a second ConfigMap to <code>migrate.yaml</code>, named <code>&lt;release&gt;-migrate</code>, as hooks with weight <code>"-10"</code>.`, he: `אל תהפוך את האובייקטים של האפליקציה ל-hooks. הוסף ל-<code>migrate.yaml</code> עוד ServiceAccount ועוד ConfigMap בשם <code>&lt;release&gt;-migrate</code>, בתור hooks עם weight של <code>"-10"</code>.` },
    { en: `The policy of all three is <code>before-hook-creation,hook-succeeded</code>. The Job gets <code>backoffLimit: 0</code>, <code>activeDeadlineSeconds: 240</code> and <code>restartPolicy: Never</code>.`, he: `המדיניות של שלושתם היא <code>before-hook-creation,hook-succeeded</code>. ה-Job מקבל <code>backoffLimit: 0</code>, <code>activeDeadlineSeconds: 240</code> ו-<code>restartPolicy: Never</code>.` }
  ],
  lessons: ["db-migrations-zero-downtime", "k8s-helm-deep"],
  after: {
    en: `<ul><li>While the migration runs, and until the rollout ends, the <b>old</b> version works on the new schema. Only add in this release. Delete the old column in a later one (expand and contract).</li><li>A rollback of Helm does not roll back the database. That is one more reason for migrations that the old version can live with.</li><li>Argo CD has no install and upgrade. It turns both <code>pre-install</code> and <code>pre-upgrade</code> into a <code>PreSync</code> hook, so the migration runs on every sync and must be safe to repeat.</li><li>If the pod of the hook can't start, Helm says only "timed out waiting for the condition". Look at <code>kubectl describe job</code> and at the events of the namespace.</li></ul>`,
    he: `<ul><li>בזמן שה-migration רץ, ועד סוף ה-rollout, הגרסה <b>הישנה</b> עובדת מול ה-schema החדש. ב-release הזה רק מוסיפים. את העמודה הישנה מוחקים ב-release מאוחר יותר (expand and contract).</li><li>rollback של Helm לא מחזיר את ה-database אחורה. זו עוד סיבה ל-migrations שהגרסה הישנה יכולה לחיות איתם.</li><li>ב-Argo CD אין install ו-upgrade. הוא הופך גם את <code>pre-install</code> וגם את <code>pre-upgrade</code> ל-hook מסוג <code>PreSync</code>, ולכן ה-migration רץ בכל sync וחייב להיות בטוח לחזרה.</li><li>אם ה-Pod של ה-hook לא מצליח לעלות, Helm אומר רק "timed out waiting for the condition". הסתכל בפלט של <code>kubectl describe job</code> וב-events של ה-namespace.</li></ul>`
  }
},
{
  id: "helm-generic-chart-overrides", track: "helm", level: 4, kind: "fix", minutes: 45,
  title: { en: "The company chart: defaults, tpl and an escape hatch", he: "ה-chart של כל החברה: ברירות מחדל, tpl ופתח מילוט" },
  why: { en: "Forty teams use one chart. replicas 0 comes out as 2, one team's region shows up in the pods of another, and every missing field needs a new release of the chart.", he: "ארבעים צוותים משתמשים ב-chart אחד. replicas של 0 יוצא 2, ה-region של צוות אחד מופיע ב-Pod-ים של אחר, וכל שדה שחסר דורש גרסה חדשה של ה-chart." },
  learn: {
    en: `<p>Two ways to join maps, and they are not mirror images:</p>
<pre>merge          A B    # A wins, but 0, false and "" in A count as missing
mergeOverwrite A B    # B wins, also with 0, false and ""</pre>
<p>Both <b>change A</b>, and they go deep: nested maps are changed in place. An empty <code>dict</code> in front protects only the first level. A nested map of the next argument moves in as it is, and later merges write into the original. <code>deepCopy</code> protects everything.</p>
<p>A <code>null</code> in the values stays in the merged map as a key with no value. <code>kindIs "invalid" $v</code> finds it.</p>
<p><code>tpl</code> renders a <b>text</b> from the values as a template. Its second argument is the context, usually the root:</p>
<pre>greeting: "hello {{ .Release.Name }}"        # values.yaml
{{ tpl .Values.greeting $ }}                 # hello demo</pre>
<p>A finished template can become data again, be changed, and be printed:</p>
<pre>{{- $obj := include "acme.queue" . | fromYaml }}
{{- $_ := set $obj "color" "green" }}
{{ toYaml $obj }}</pre>`,
    he: `<p>יש שתי דרכים לחבר maps, והן לא תמונת ראי אחת של השנייה:</p>
<pre>merge          A B    # A wins, but 0, false and "" in A count as missing
mergeOverwrite A B    # B wins, also with 0, false and ""</pre>
<p>שתיהן <b>משנות את A</b>, והן נכנסות לעומק: maps מקוננים משתנים במקום. גם <code>dict</code> ריק בהתחלה מגן רק על הרמה הראשונה. map מקונן של הארגומנט הבא נכנס כמו שהוא, ומיזוגים מאוחרים יותר כותבים לתוך המקור. הפונקציה <code>deepCopy</code> מגינה על הכל.</p>
<p>הערך <code>null</code> ב-values נשאר ב-map הממוזג בתור מפתח בלי ערך. הביטוי <code>kindIs "invalid" $v</code> מוצא אותו.</p>
<p>הפונקציה <code>tpl</code> מריצה <b>טקסט</b> מה-values כמו template. הארגומנט השני הוא ההקשר, בדרך כלל השורש:</p>
<pre>greeting: "hello {{ .Release.Name }}"        # values.yaml
{{ tpl .Values.greeting $ }}                 # hello demo</pre>
<p>template מוכן יכול לחזור להיות נתונים, להשתנות, ולהיות מודפס:</p>
<pre>{{- $obj := include "acme.queue" . | fromYaml }}
{{- $_ := set $obj "color" "green" }}
{{ toYaml $obj }}</pre>`
  },
  task: {
    en: `<p>Fix <code>templates/apps.yaml</code> and <code>templates/_app.tpl</code>. Each entry of <code>apps</code> gives a Deployment <code>&lt;release&gt;-&lt;name&gt;</code>.</p><ul>
<li><b>Defaults:</b> an app gets everything from <code>defaults</code>, merged deep, and its own values win. Also when they are <code>0</code>, <code>false</code> or an empty text. A variable with the value <code>null</code> is removed.</li>
<li><b>No leaks:</b> nothing from one app appears in another.</li>
<li><b>tpl:</b> every value in <code>env</code> may hold a template that sees the root (<code>.Release</code>, <code>.Values</code>). Numbers and booleans become text.</li>
<li><b>overrides:</b> a partial Deployment, merged deep over the finished one, and it wins, also with <code>0</code> and <code>false</code>. Lists are replaced. It may be in <code>defaults</code> and in the app: both apply, and the app wins.</li>
<li><b>extraObjects:</b> a list of whole objects, each one a map or a text, and both may hold templates.</li></ul>`,
    he: `<p>תקן את <code>templates/apps.yaml</code> ואת <code>templates/_app.tpl</code>. כל פריט ב-<code>apps</code> נותן Deployment בשם <code>&lt;release&gt;-&lt;name&gt;</code>.</p><ul>
<li><b>ברירות מחדל:</b> אפליקציה מקבלת את כל מה שיש ב-<code>defaults</code>, במיזוג עמוק, והערכים שלה מנצחים. גם כשהם <code>0</code>, <code>false</code> או טקסט ריק. משתנה עם הערך <code>null</code> נמחק.</li>
<li><b>בלי דליפות:</b> שום דבר מאפליקציה אחת לא מופיע באחרת.</li>
<li><b>tpl:</b> כל ערך ב-<code>env</code> יכול להכיל template שרואה את השורש (<code>.Release</code>, <code>.Values</code>). מספרים ו-booleans הופכים לטקסט.</li>
<li><b>overrides:</b> חלק של Deployment, שמתמזג לעומק מעל ה-Deployment המוכן ומנצח, גם עם <code>0</code> ו-<code>false</code>. רשימות מוחלפות. הוא יכול להופיע ב-<code>defaults</code> וגם באפליקציה: שניהם חלים, והאפליקציה מנצחת.</li>
<li><b>extraObjects:</b> רשימה של אובייקטים שלמים, כל אחד map או טקסט, ובשניהם יכולים להיות templates.</li></ul>`
  },
  open: "chart/templates/apps.yaml",
  files: {
    "chart/templates/apps.yaml": `{{- range $name, $own := .Values.apps }}
{{- $cfg := merge $own $.Values.defaults }}
---
{{ include "app.deployment" (dict "root" $ "name" $name "cfg" $cfg) }}
{{- end }}
{{- range .Values.extraObjects }}
---
{{ toYaml . }}
{{- end }}
`,
    "chart/templates/_app.tpl": `{{- define "app.deployment" -}}
apiVersion: apps/v1
kind: Deployment
metadata:
  name: {{ .root.Release.Name }}-{{ .name }}
spec:
  replicas: {{ .cfg.replicas }}
  revisionHistoryLimit: 3
  selector:
    matchLabels:
      app: {{ .root.Release.Name }}-{{ .name }}
  template:
    metadata:
      labels:
        app: {{ .root.Release.Name }}-{{ .name }}
    spec:
      containers:
        - name: app
          image: {{ .cfg.image }}
          env:
            {{- range $k, $v := mergeOverwrite .root.Values.defaults.env .cfg.env }}
            - name: {{ $k }}
              value: {{ $v | quote }}
            {{- end }}
          {{- if .cfg.probe }}
          readinessProbe:
            httpGet:
              path: /readyz
              port: 8080
          {{- end }}
          resources:
            {{- toYaml .cfg.resources | nindent 12 }}
{{- end }}
`
  },
  given: {
    "chart/Chart.yaml": `apiVersion: v2
name: app
version: 5.0.0
`,
    "chart/values.yaml": `domain: example.com
defaults:
  replicas: 2
  probe: true
  image: registry.example.com/base:1.0.0
  env:
    LOG_LEVEL: info
    REGION: eu
  resources:
    requests:
      cpu: 100m
      memory: 128Mi
    limits:
      memory: 128Mi
apps:
  api:
    image: registry.example.com/api:2.3.0
    env:
      SELF_URL: "https://{{ .Release.Name }}-api.{{ .Values.domain }}"
  worker:
    replicas: 0
    probe: false
    image: registry.example.com/worker:2.3.0
    env:
      LOG_LEVEL: ""
      QUEUE: jobs
    resources:
      limits:
        memory: 512Mi
extraObjects: []
`
  },
  checks: (() => {
    const run = async (T, v, o) => T.valid(await T.helm(Object.assign({ valuesObject: v || {} }, o))), dep = (T, r, n) => T.get(r, "Deployment", n), env = (T, d) => Object.fromEntries((T.container(d).env || []).map(e => [e.name, e.value == null ? "" : e.value]));
    const raw = (r, n) => (r.objects.find(o => o.obj.kind === "Deployment" && o.obj.metadata.name === n) || {}).obj;
    return [
      { t: { en: "Own values win over the defaults, also 0, false and empty text", he: "הערכים של האפליקציה מנצחים, גם 0, false וטקסט ריק" }, run: async (T) => { const r = await run(T), w = dep(T, r, "demo-worker"), a = dep(T, r, "demo-api"); T.eq(w.spec.replicas, 0, "replicas of worker"); T.ok(!T.container(w).readinessProbe, "worker has probe: false, but the probe is there"); T.eq(env(T, w), { LOG_LEVEL: "", QUEUE: "jobs", REGION: "eu" }, "variables of worker"); T.eq(T.container(w).resources, { requests: { cpu: "100m", memory: "128Mi" }, limits: { memory: "512Mi" } }, "resources of worker (deep merge)"); T.eq([a.spec.replicas, !!T.container(a).readinessProbe], [2, true], "api: replicas and probe from the defaults"); } },
      { t: { en: "null removes a variable, and an app may be almost empty", he: "הערך null מוחק משתנה, ואפליקציה יכולה להיות כמעט ריקה" }, run: async (T) => { const r = await run(T, { apps: { mini: { env: { REGION: null } }, bare: {} } }); T.eq(env(T, dep(T, r, "demo-mini")), { LOG_LEVEL: "info" }, "variables of mini, which sets REGION: null"); T.eq(env(T, dep(T, r, "demo-bare")), { LOG_LEVEL: "info", REGION: "eu" }, "variables of bare, which sets nothing"); T.eq(T.container(dep(T, r, "demo-bare")).image, "registry.example.com/base:1.0.0", "image of bare"); } },
      { t: { en: "Nothing leaks from one app to another", he: "שום דבר לא דולף מאפליקציה לאפליקציה" }, run: async (T) => { const r = await run(T, { apps: { aaa: { replicas: 7, env: { ONLY_A: "1", REGION: "us" }, resources: { limits: { memory: "2Gi" } }, overrides: { metadata: { annotations: { owner: "a" } } } }, zzz: {} } }); for (const n of ["demo-zzz", "demo-api"]) { const d = dep(T, r, n), e = env(T, d); T.ok(!("ONLY_A" in e) && e.REGION === "eu", `${n} has variables of aaa: ${JSON.stringify(e)}`); T.eq([d.spec.replicas, T.container(d).resources.limits.memory], [2, "128Mi"], `${n}: replicas and memory limit`); T.ok(!(d.metadata.annotations || {}).owner, `${n} has the override of aaa`); } } },
      { t: { en: "Templates inside env see the root", he: "templates בתוך env רואים את השורש" }, run: async (T) => { const r = await run(T, { domain: "acme.dev", defaults: { env: { TEAM: "{{ .Release.Namespace }}" } }, apps: { api: { env: { WORKERS: 4, DEBUG: true, NOTE: "a: b # c" } } } }, { release: "blue", namespace: "pay" }); T.eq(env(T, dep(T, r, "blue-api")), { SELF_URL: "https://blue-api.acme.dev", TEAM: "pay", LOG_LEVEL: "info", REGION: "eu", WORKERS: "4", DEBUG: "true", NOTE: "a: b # c" }, "variables of api in the release blue"); } },
      { t: { en: "overrides win over the finished Deployment", he: "ה-overrides מנצחים את ה-Deployment המוכן" }, run: async (T) => {
        const r = await run(T, { defaults: { overrides: { metadata: { annotations: { owner: "platform", tier: "std" } }, spec: { template: { spec: { terminationGracePeriodSeconds: 45 } } } } }, apps: { api: { overrides: { metadata: { annotations: { owner: "team-api" } }, spec: { revisionHistoryLimit: 0, template: { spec: { enableServiceLinks: false, nodeSelector: { disk: "ssd" } } } } } } } });
        const a = dep(T, r, "demo-api"), w = dep(T, r, "demo-worker"), s = T.pod(a).spec; T.eq(a.metadata.annotations, { owner: "team-api", tier: "std" }, "annotations of api (defaults and app together)"); T.eq([a.spec.revisionHistoryLimit, s.enableServiceLinks, s.nodeSelector, s.terminationGracePeriodSeconds], [0, false, { disk: "ssd" }, 45], "api: revisionHistoryLimit, enableServiceLinks, nodeSelector, terminationGracePeriodSeconds"); T.eq([T.container(a).image, a.spec.replicas, T.pod(a).metadata.labels.app], ["registry.example.com/api:2.3.0", 2, "demo-api"], "api: the fields that no override touches"); T.eq([w.metadata.annotations.owner, w.spec.revisionHistoryLimit], ["platform", 3], "worker: owner, revisionHistoryLimit");
        const l = await run(T, { apps: { api: { overrides: { spec: { template: { spec: { containers: [{ name: "only", image: "registry.example.com/only:1" }] } } } } } } }); T.eq(T.pod(dep(T, l, "demo-api")).spec.containers.map(c => c.name), ["only"], "containers after an override with a list"); T.ok(!raw(r, "demo-api").overrides, "the key overrides was printed in the Deployment"); } },
      { t: { en: "extraObjects as a map and as text, with templates", he: "extraObjects בתור map ובתור טקסט, עם templates" }, run: async (T) => { const r = await run(T, { extraObjects: [{ apiVersion: "v1", kind: "ConfigMap", metadata: { name: "{{ .Release.Name }}-map" }, data: { host: "{{ .Values.domain }}" } }, "apiVersion: v1\nkind: ConfigMap\nmetadata:\n  name: {{ .Release.Name }}-text\ndata:\n  {{- range $i := until 2 }}\n  k{{ $i }}: v\n  {{- end }}\n"] }); T.eq(T.get(r, "ConfigMap", "demo-map").data, { host: "example.com" }, "data of the map object"); T.eq(T.get(r, "ConfigMap", "demo-text").data, { k0: "v", k1: "v" }, "data of the text object"); T.eq(T.all(r, "Deployment").length, 2, "Deployments next to the extra objects"); } }
    ];
  })(),
  solution: {
    "chart/templates/apps.yaml": `{{- range $name, $own := .Values.apps }}
{{- $cfg := mergeOverwrite (deepCopy $.Values.defaults) (deepCopy ($own | default dict)) }}
{{- $obj := include "app.deployment" (dict "root" $ "name" $name "cfg" $cfg) | fromYaml }}
---
{{ mergeOverwrite $obj ($cfg.overrides | default dict) | toYaml }}
{{- end }}
{{- range .Values.extraObjects }}
---
{{ tpl (kindIs "string" . | ternary . (toYaml .)) $ }}
{{- end }}
`,
    "chart/templates/_app.tpl": `{{- define "app.deployment" -}}
apiVersion: apps/v1
kind: Deployment
metadata:
  name: {{ .root.Release.Name }}-{{ .name }}
spec:
  replicas: {{ .cfg.replicas }}
  revisionHistoryLimit: 3
  selector:
    matchLabels:
      app: {{ .root.Release.Name }}-{{ .name }}
  template:
    metadata:
      labels:
        app: {{ .root.Release.Name }}-{{ .name }}
    spec:
      containers:
        - name: app
          image: {{ .cfg.image }}
          env:
            {{- range $k, $v := .cfg.env }}
            {{- if not (kindIs "invalid" $v) }}
            - name: {{ $k }}
              value: {{ tpl (toString $v) $.root | quote }}
            {{- end }}
            {{- end }}
          {{- if .cfg.probe }}
          readinessProbe:
            httpGet:
              path: /readyz
              port: 8080
          {{- end }}
          resources:
            {{- toYaml .cfg.resources | nindent 12 }}
{{- end }}
`
  },
  hints: [
    { en: `<code>merge $own $.Values.defaults</code> has two problems: 0 and false count as missing, and it writes into the values. <code>_app.tpl</code> also writes into <code>defaults.env</code>, so the next app sees it. Which function lets the second map win, and what protects the original?`, he: `בשורה <code>merge $own $.Values.defaults</code> יש שתי בעיות: 0 ו-false נחשבים חסרים, והיא כותבת לתוך ה-values. גם <code>_app.tpl</code> כותב לתוך <code>defaults.env</code>, והאפליקציה הבאה רואה את זה. איזו פונקציה נותנת ל-map השני לנצח, ומה מגן על המקור?` },
    { en: `<code>mergeOverwrite (deepCopy $.Values.defaults) (deepCopy ($own | default dict))</code>. In the loop over <code>env</code>, <code>$</code> is the dict, so the root is <code>$.root</code>: <code>tpl (toString $v) $.root | quote</code>.`, he: `כתוב <code>mergeOverwrite (deepCopy $.Values.defaults) (deepCopy ($own | default dict))</code>. בלולאה על <code>env</code> הסימן <code>$</code> הוא ה-dict, ולכן השורש הוא <code>$.root</code>: <code>tpl (toString $v) $.root | quote</code>.` },
    { en: `Overrides: <code>include ... | fromYaml</code> into <code>$obj</code>, then <code>mergeOverwrite $obj ($cfg.overrides | default dict) | toYaml</code>. For a map in <code>extraObjects</code>, run <code>toYaml</code> first and <code>tpl</code> after it.`, he: `בשביל overrides: <code>include ... | fromYaml</code> אל תוך <code>$obj</code>, ואז <code>mergeOverwrite $obj ($cfg.overrides | default dict) | toYaml</code>. ל-map בתוך <code>extraObjects</code> הרץ קודם <code>toYaml</code> ואחריו <code>tpl</code>.` }
  ],
  lessons: ["k8s-helm-deep"],
  after: {
    en: `<ul><li><code>tpl</code> runs text from the values with the full power of the chart. Whoever writes the values can read every other value, and with <code>lookup</code> also objects in the cluster. Don't run it on values from people you don't trust.</li><li><code>fromYaml</code> doesn't stop on bad YAML. It returns a map with the key <code>Error</code>, and you get a strange object. Check it with <code>hasKey $obj "Error"</code> and <code>fail</code>.</li><li>Lists are replaced as a whole. To let teams add one sidecar, give a separate key such as <code>extraContainers</code>, or use a map with names as keys.</li><li>An escape hatch is a debt: every override depends on the shape of your template. Look at what the teams override, and turn the common ones into real values.</li></ul>`,
    he: `<ul><li>הפונקציה <code>tpl</code> מריצה טקסט מה-values עם כל הכוח של ה-chart. מי שכותב את ה-values יכול לקרוא כל ערך אחר, ועם <code>lookup</code> גם אובייקטים ב-cluster. אל תריץ אותה על ערכים ממי שאתה לא סומך עליו.</li><li>הפונקציה <code>fromYaml</code> לא עוצרת על YAML שבור. היא מחזירה map עם המפתח <code>Error</code>, ומקבלים אובייקט מוזר. בדוק עם <code>hasKey $obj "Error"</code> ו-<code>fail</code>.</li><li>רשימות מוחלפות כולן. כדי שצוותים יוכלו להוסיף sidecar אחד, תן מפתח נפרד כמו <code>extraContainers</code>, או השתמש ב-map עם שמות בתור מפתחות.</li><li>פתח מילוט הוא חוב: כל override תלוי במבנה של ה-template שלך. בדוק מה הצוותים דורסים, והפוך את הנפוצים ל-values אמיתיים.</li></ul>`
  }
},
{
  id: "helm-hpa-pdb-capabilities", track: "helm", level: 4, kind: "fix", minutes: 40,
  title: { en: "One chart for every cluster and every scale", he: "chart אחד לכל cluster ולכל scale" },
  why: { en: "A deploy at noon cut the pods from 14 to 2. The same chart refuses to install on EKS, and in dev it creates a PDB for a single pod, which protects nothing.", he: "deploy בצהריים הוריד את ה-Pod-ים מ-14 ל-2. אותו chart מסרב לעלות על EKS, וב-dev הוא יוצר PDB ל-Pod יחיד, שלא מגן על כלום." },
  learn: {
    en: `<p><b>Who owns a field?</b> If the HPA changes <code>replicas</code> and the chart writes it too, every upgrade starts a fight. Leave the field out completely when somebody else owns it.</p>
<p><b><code>.Release.IsInstall</code></b> looks like a solution ("write it only the first time"). But Argo CD renders the chart with <code>helm template</code>, and there every render is an install.</p>
<p><b>Versions.</b> <code>.Capabilities.KubeVersion.Version</code> is the version of the cluster. Managed clusters add a suffix: <code>v1.31.4-eks-2d5f260</code>, <code>v1.31.4-gke.1183000</code>. In semver a suffix means a pre-release, and a normal range never matches one:</p>
<pre>semverCompare "&gt;=1.25.0"   "v1.31.4-eks-2d5f260"    # false!
semverCompare "&gt;=1.25.0-0" "v1.31.4-eks-2d5f260"    # true: -0 lets pre-releases in</pre>
<p>The field <code>kubeVersion</code> in <code>Chart.yaml</code> follows the same rule. It stops the install on a cluster that is too old.</p>
<p>A number in the values may arrive as a float, so compare with <code>int</code>: <code>{{ if gt (int .Values.a) (int .Values.b) }}</code>.</p>`,
    he: `<p><b>של מי השדה?</b> אם ה-HPA משנה את <code>replicas</code> וגם ה-chart כותב אותו, כל upgrade מתחיל מלחמה. כשמישהו אחר שולט בשדה, אל תכתוב אותו בכלל.</p>
<p>הערך <b><code>.Release.IsInstall</code></b> נראה כמו פתרון ("כתוב רק בפעם הראשונה"). אבל Argo CD מריץ את ה-chart עם <code>helm template</code>, ושם כל render הוא install.</p>
<p><b>גרסאות.</b> הערך <code>.Capabilities.KubeVersion.Version</code> הוא הגרסה של ה-cluster. clusters מנוהלים מוסיפים סיומת: <code>v1.31.4-eks-2d5f260</code>, <code>v1.31.4-gke.1183000</code>. ב-semver סיומת אומרת pre-release, וטווח רגיל אף פעם לא מתאים לה:</p>
<pre>semverCompare "&gt;=1.25.0"   "v1.31.4-eks-2d5f260"    # false!
semverCompare "&gt;=1.25.0-0" "v1.31.4-eks-2d5f260"    # true: -0 lets pre-releases in</pre>
<p>השדה <code>kubeVersion</code> ב-<code>Chart.yaml</code> עובד לפי אותו כלל. הוא עוצר התקנה על cluster ישן מדי.</p>
<p>מספר ב-values יכול להגיע בתור float, אז השווה עם <code>int</code>: <code>{{ if gt (int .Values.a) (int .Values.b) }}</code>.</p>`
  },
  task: {
    en: `<p>Fix <code>Chart.yaml</code> and <code>templates/web.yaml</code>:</p><ul>
<li><b>Autoscaling on:</b> an HPA with <code>autoscaling.minReplicas</code> and <code>maxReplicas</code>, and the manifest of the Deployment has no key <code>replicas</code>. <b>Off:</b> no HPA, and <code>replicas</code> is written as it is, also 0.</li>
<li>The chart gives exactly the same output on install and on upgrade.</li>
<li>The PodDisruptionBudget (<code>maxUnavailable: 1</code>) exists only when the lowest possible number of pods is 2 or more. That is <code>minReplicas</code> with autoscaling, and <code>replicas</code> without it.</li>
<li>A <code>preStop</code> of 10 seconds: the built-in <code>sleep</code> on Kubernetes 1.30 and later, and <code>exec</code> with <code>["sleep", "10"]</code> on older ones. It works also with the versions of EKS and GKE.</li>
<li>The chart installs on 1.27 and later, also on EKS and GKE, and refuses older clusters.</li>
<li>With autoscaling on, <code>minReplicas</code> above <code>maxReplicas</code> stops the render, and the message contains <code>minReplicas</code>.</li></ul>`,
    he: `<p>תקן את <code>Chart.yaml</code> ואת <code>templates/web.yaml</code>:</p><ul>
<li><b>autoscaling דלוק:</b> יש HPA עם <code>autoscaling.minReplicas</code> ו-<code>maxReplicas</code>, וב-manifest של ה-Deployment אין מפתח <code>replicas</code>. <b>כבוי:</b> אין HPA, ו-<code>replicas</code> נכתב כמו שהוא, גם 0.</li>
<li>ה-chart נותן בדיוק אותו פלט ב-install וב-upgrade.</li>
<li>ה-PodDisruptionBudget (עם <code>maxUnavailable: 1</code>) קיים רק כשמספר ה-Pod-ים הנמוך ביותר האפשרי הוא 2 או יותר. זה <code>minReplicas</code> כשיש autoscaling, ו-<code>replicas</code> כשאין.</li>
<li>יש <code>preStop</code> של 10 שניות: <code>sleep</code> המובנה ב-Kubernetes 1.30 ומעלה, ו-<code>exec</code> עם <code>["sleep", "10"]</code> בגרסאות ישנות יותר. זה עובד גם עם הגרסאות של EKS ו-GKE.</li>
<li>ה-chart עולה על 1.27 ומעלה, גם על EKS ו-GKE, ומסרב ל-clusters ישנים יותר.</li>
<li>כש-autoscaling דלוק, ערך <code>minReplicas</code> גבוה מ-<code>maxReplicas</code> עוצר את ה-render, וההודעה מכילה <code>minReplicas</code>.</li></ul>`
  },
  open: "chart/templates/web.yaml",
  files: {
    "chart/Chart.yaml": `apiVersion: v2
name: web
version: 6.0.0
kubeVersion: ">=1.27.0"
`,
    "chart/templates/web.yaml": `apiVersion: apps/v1
kind: Deployment
metadata:
  name: {{ .Release.Name }}-web
spec:
  {{- if or .Release.IsInstall (not .Values.autoscaling.enabled) }}
  replicas: {{ .Values.replicas | default 2 }}
  {{- end }}
  selector:
    matchLabels:
      app: {{ .Release.Name }}-web
  template:
    metadata:
      labels:
        app: {{ .Release.Name }}-web
    spec:
      containers:
        - name: web
          image: {{ .Values.image }}
          lifecycle:
            preStop:
              {{- if semverCompare ">=1.30.0" .Capabilities.KubeVersion.Version }}
              sleep:
                seconds: 10
              {{- else }}
              exec:
                command: ["sleep", "10"]
              {{- end }}
          resources:
            requests:
              cpu: 100m
              memory: 128Mi
{{- if .Values.autoscaling.enabled }}
---
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: {{ .Release.Name }}-web
spec:
  scaleTargetRef:
    apiVersion: apps/v1
    kind: Deployment
    name: {{ .Release.Name }}-web
  minReplicas: {{ .Values.autoscaling.minReplicas }}
  maxReplicas: {{ .Values.autoscaling.maxReplicas }}
  metrics:
    - type: Resource
      resource:
        name: cpu
        target:
          type: Utilization
          averageUtilization: 60
{{- end }}
---
apiVersion: policy/v1
kind: PodDisruptionBudget
metadata:
  name: {{ .Release.Name }}-web
spec:
  maxUnavailable: 1
  selector:
    matchLabels:
      app: {{ .Release.Name }}-web
`
  },
  given: { "chart/values.yaml": `image: registry.example.com/web:1.8.2
replicas: 2
autoscaling:
  enabled: false
  minReplicas: 3
  maxReplicas: 20
` },
  checks: (() => {
    const AS = (min, max, more) => Object.assign({ autoscaling: { enabled: true, minReplicas: min, maxReplicas: max } }, more), raw = (r, k) => (r.objects.find(o => o.obj.kind === k) || {}).obj, run = async (T, v, o) => T.valid(await T.helm(Object.assign({ valuesObject: v || {} }, o)));
    return [
      { t: { en: "Without autoscaling the chart writes replicas, also 0", he: "בלי autoscaling ה-chart כותב replicas, גם 0" }, run: async (T) => { for (const [n, up] of [[2, false], [0, false], [5, true]]) { const r = await run(T, { replicas: n }, { upgrade: up }); T.ok(raw(r, "Deployment").spec.replicas === n, `with replicas=${n} the manifest has replicas: ${raw(r, "Deployment").spec.replicas}`); T.ok(!raw(r, "HorizontalPodAutoscaler"), "autoscaling is off, but there is an HPA"); } } },
      { t: { en: "With autoscaling only the HPA decides", he: "עם autoscaling רק ה-HPA מחליט" }, run: async (T) => { for (const up of [false, true]) { const r = await run(T, AS(4, 12), { upgrade: up }), d = raw(r, "Deployment"), h = raw(r, "HorizontalPodAutoscaler"); T.ok(!("replicas" in d.spec), `on ${up ? "upgrade" : "install"} the Deployment has replicas: ${d.spec.replicas}. With Argo CD every render is an install, so every sync resets the scale`); T.ok(h, "there is no HPA"); T.eq([h.spec.minReplicas, h.spec.maxReplicas, h.spec.scaleTargetRef.kind, h.spec.scaleTargetRef.name], [4, 12, "Deployment", d.metadata.name], "HPA: min, max, target"); } } },
      { t: { en: "Install and upgrade give the same output", he: "install ו-upgrade נותנים אותו פלט" }, run: async (T) => { for (const v of [{}, AS(3, 20)]) { const a = await run(T, v), b = await run(T, v, { upgrade: true, revision: 9 }); T.ok(a.text === b.text, `the output on upgrade is different (autoscaling ${v.autoscaling ? "on" : "off"})`); } } },
      { t: { en: "A PDB only when at least 2 pods are sure", he: "PDB רק כשבטוח יש לפחות 2 Pod-ים" }, run: async (T) => { for (const [v, want, what] of [[{ replicas: 1 }, false, "replicas=1"], [{ replicas: 0 }, false, "replicas=0"], [{ replicas: 2 }, true, "replicas=2"], [AS(1, 10, { replicas: 5 }), false, "autoscaling from 1 (replicas=5 is not used)"], [AS(3, 10, { replicas: 1 }), true, "autoscaling from 3 (replicas=1 is not used)"]]) { const r = await run(T, v), p = raw(r, "PodDisruptionBudget"); T.ok(!!p === want, `${what}: ${p ? "there is a PDB, and it must not exist" : "the PDB is missing"}`); if (p) { T.eq(p.spec.maxUnavailable, 1, "maxUnavailable"); T.ok(T.matches(p.spec.selector, T.pod(raw(r, "Deployment")).metadata.labels), "the PDB does not match the pods"); } } } },
      { t: { en: "preStop fits the version of the cluster, also EKS and GKE", he: "ה-preStop מתאים לגרסת ה-cluster, גם ב-EKS וב-GKE" }, run: async (T) => { const files = Object.assign({}, T.files, { "chart/Chart.yaml": T.src("chart/Chart.yaml").replace(/^kubeVersion:.*$/m, "") }); for (const [v, s] of [["v1.30.0", 1], ["v1.33.4", 1], ["v1.29.9", 0], ["v1.30.4-eks-a737599", 1], ["v1.32.1-gke.1729000", 1], ["v1.29.8-eks-a737599", 0], ["v1.28.15-gke.1503000", 0]]) { const p = (T.container(raw(await run(T, {}, { kubeVersion: v, files }), "Deployment")).lifecycle || {}).preStop || {}; T.ok(s ? p.sleep && p.sleep.seconds === 10 && !p.exec : p.exec && p.exec.command.join(" ") === "sleep 10" && !p.sleep, `on ${v} preStop is ${JSON.stringify(p)}, want ${s ? "sleep: { seconds: 10 }" : "exec: { command: [sleep, 10] }"}`); } } },
      { t: { en: "Installs on 1.27 and later, and refuses older clusters", he: "עולה על 1.27 ומעלה, ומסרב ל-clusters ישנים" }, run: async (T) => { for (const v of ["v1.27.0", "v1.27.3-gke.100", "v1.31.4-eks-2d5f260", "v1.36.2"]) { const e = T.errors(await T.helm({ kubeVersion: v })); T.ok(!e.length, `${v} must be accepted:\n${e[0]}`); } for (const v of ["v1.26.9", "v1.26.15-eks-1a2b3c4"]) T.invalid(await T.helm({ kubeVersion: v }), /kubeVersion|1\.27/, `Kubernetes ${v}`); } },
      { t: { en: "minReplicas above maxReplicas stops the render", he: "minReplicas מעל maxReplicas עוצר את ה-render" }, run: async (T) => { const e = T.invalid(await T.helm({ valuesObject: AS(12, 4) }), null, "minReplicas 12 with maxReplicas 4"); T.ok(/execution error|specifications of the schema/.test(e) && /minReplicas/.test(e), `the chart itself must stop, with a message about minReplicas. Now only the cluster would complain:\n${e.slice(0, 250)}`); await run(T, AS(4, 4)); await run(T, { autoscaling: { enabled: false, minReplicas: 12, maxReplicas: 4 } }); } }
    ];
  })(),
  solution: {
    "chart/Chart.yaml": `apiVersion: v2
name: web
version: 6.0.0
kubeVersion: ">=1.27.0-0"
`,
    "chart/templates/web.yaml": `{{- $as := .Values.autoscaling }}
{{- $min := int (ternary $as.minReplicas .Values.replicas $as.enabled) }}
{{- if and $as.enabled (gt $min (int $as.maxReplicas)) }}
{{- fail (printf "autoscaling.minReplicas (%d) is above maxReplicas (%d)" $min (int $as.maxReplicas)) }}
{{- end }}
apiVersion: apps/v1
kind: Deployment
metadata:
  name: {{ .Release.Name }}-web
spec:
  {{- if not $as.enabled }}
  replicas: {{ .Values.replicas }}
  {{- end }}
  selector:
    matchLabels:
      app: {{ .Release.Name }}-web
  template:
    metadata:
      labels:
        app: {{ .Release.Name }}-web
    spec:
      containers:
        - name: web
          image: {{ .Values.image }}
          lifecycle:
            preStop:
              {{- if semverCompare ">=1.30.0-0" .Capabilities.KubeVersion.Version }}
              sleep:
                seconds: 10
              {{- else }}
              exec:
                command: ["sleep", "10"]
              {{- end }}
          resources:
            requests:
              cpu: 100m
              memory: 128Mi
{{- if $as.enabled }}
---
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: {{ .Release.Name }}-web
spec:
  scaleTargetRef:
    apiVersion: apps/v1
    kind: Deployment
    name: {{ .Release.Name }}-web
  minReplicas: {{ $as.minReplicas }}
  maxReplicas: {{ $as.maxReplicas }}
  metrics:
    - type: Resource
      resource:
        name: cpu
        target:
          type: Utilization
          averageUtilization: 60
{{- end }}
{{- if ge $min 2 }}
---
apiVersion: policy/v1
kind: PodDisruptionBudget
metadata:
  name: {{ .Release.Name }}-web
spec:
  maxUnavailable: 1
  selector:
    matchLabels:
      app: {{ .Release.Name }}-web
{{- end }}
`
  },
  hints: [
    { en: `Remove every <code>.Release.IsInstall</code>. The only question for <code>replicas</code> is whether autoscaling is on. And remember what <code>default</code> does to 0.`, he: `מחק כל <code>.Release.IsInstall</code>. השאלה היחידה לגבי <code>replicas</code> היא אם autoscaling דלוק. וזכור מה <code>default</code> עושה ל-0.` },
    { en: `Both version ranges need <code>-0</code> at the end: in <code>semverCompare</code> and in <code>Chart.yaml</code>.`, he: `שני טווחי הגרסאות צריכים <code>-0</code> בסוף: ב-<code>semverCompare</code> וב-<code>Chart.yaml</code>.` },
    { en: `Compute the lowest number of pods once, at the top: <code>{{- $min := int (ternary .Values.autoscaling.minReplicas .Values.replicas .Values.autoscaling.enabled) }}</code>. Use it for the <code>fail</code> and for the PDB.`, he: `חשב את מספר ה-Pod-ים הנמוך ביותר פעם אחת, למעלה: <code>{{- $min := int (ternary .Values.autoscaling.minReplicas .Values.replicas .Values.autoscaling.enabled) }}</code>. השתמש בו גם ב-<code>fail</code> וגם ב-PDB.` }
  ],
  lessons: ["k8s-autoscaler-vs-gitops", "k8s-pdb"],
  after: {
    en: `<ul><li>The upgrade that <b>removes</b> <code>replicas</code> can drop the scale once. With a client-side patch Helm deletes the field, and the API server sets it to 1 until the HPA repairs it. Do this change at a quiet hour.</li><li><code>helm template</code> doesn't ask the cluster. It uses a version that is built into Helm, so in CI pass <code>--kube-version</code>, and <code>--api-versions</code> if the chart checks <code>.Capabilities.APIVersions</code>.</li><li><code>lookup</code> returns an empty map in <code>helm template</code> and in Argo CD. The popular trick "keep the password if the Secret exists" makes a new password on every sync there.</li><li>For one pod, <code>maxUnavailable: 1</code> does allow a drain, but <code>minAvailable: 1</code> blocks it forever. A PDB for a single pod promises nothing, so it is cleaner to leave it out.</li></ul>`,
    he: `<ul><li>ה-upgrade ש<b>מוחק</b> את <code>replicas</code> יכול להפיל את ה-scale פעם אחת. ב-patch מסוג client-side, ה-Helm מוחק את השדה וה-API server שם 1, עד שה-HPA מתקן. עשה את השינוי הזה בשעה שקטה.</li><li>הפקודה <code>helm template</code> לא שואלת את ה-cluster. היא משתמשת בגרסה שבנויה בתוך Helm, אז ב-CI העבר <code>--kube-version</code>, וגם <code>--api-versions</code> אם ה-chart בודק את <code>.Capabilities.APIVersions</code>.</li><li>הפונקציה <code>lookup</code> מחזירה map ריק ב-<code>helm template</code> וב-Argo CD. הטריק הנפוץ "שמור את הסיסמה אם ה-Secret קיים" יוצר שם סיסמה חדשה בכל sync.</li><li>עבור Pod יחיד, הערך <code>maxUnavailable: 1</code> כן מאפשר drain, אבל <code>minAvailable: 1</code> חוסם אותו לתמיד. PDB ל-Pod יחיד לא מבטיח כלום, אז נקי יותר בלעדיו.</li></ul>`
  }
}
);
