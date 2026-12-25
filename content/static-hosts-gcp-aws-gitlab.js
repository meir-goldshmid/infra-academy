window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };

/* Static/frontend hosts in depth, part 3: Firebase Hosting, AWS Amplify Hosting, GitLab Pages.
   Builds on static-platforms-compare (the comparison) and static-site-hosting (what static means).
   Facts checked against the vendors' docs in December 2026; pricing, quotas and product names change, so the text says where to verify. */
(function () {
  const T = (en, he) => ({ en, he });

  // ------------------------------------------------------------------ shared code blocks
  const FB_JSON = `<pre>// firebase.json
{
  "hosting": {
    "public": "dist",
    "ignore": ["firebase.json", "**/.*", "**/node_modules/**"],
    "cleanUrls": true,
    "trailingSlash": false,
    "redirects": [
      { "source": "/blog/:slug", "destination": "/posts/:slug", "type": 301 },
      { "regex": "^/docs/v1/(.*)$", "destination": "/docs/:1", "type": 302 }
    ],
    "rewrites": [
      { "source": "/api/**", "run": { "serviceId": "orders-api", "region": "europe-west1", "pinTag": true } },
      { "source": "/sitemap.xml", "function": { "functionId": "sitemap", "region": "europe-west1" } },
      { "source": "**", "destination": "/index.html" }
    ],
    "headers": [
      { "source": "/assets/**", "headers": [{ "key": "Cache-Control", "value": "public, max-age=31536000, immutable" }] },
      { "source": "**", "headers": [{ "key": "Strict-Transport-Security", "value": "max-age=31536000" }] }
    ],
    "i18n": { "root": "/localized" }
  }
}</pre>`;

  const FB_CHANNELS = `<pre>$ firebase hosting:channel:deploy pr-42 --expires 3d
✔  hosting:channel: Channel URL (my-app): https://my-app--pr-42-a1b2c3d4.web.app [expires 2026-12-16 10:12:00]

$ firebase hosting:channel:list
$ firebase hosting:channel:delete pr-42

# promote exactly what QA saw, no rebuild
$ firebase hosting:clone my-app:pr-42 my-app:live

# roll live back to an older version (version id from the console or the API)
$ firebase hosting:clone my-app@a1b2c3d4e5f6 my-app:live</pre>`;

  const FB_ACTION = `<pre># .github/workflows/preview.yml
name: Preview
on: pull_request
permissions: { contents: read, pull-requests: write, checks: write }
jobs:
  preview:
    if: \${{ github.event.pull_request.head.repo.full_name == github.repository }}
    runs-on: ubuntu-latest
    steps:
            - uses: actions/checkout@v7
      - run: npm ci &amp;&amp; npm run build -- --mode staging
      - uses: FirebaseExtended/action-hosting-deploy@v0
        with:
          repoToken: \${{ secrets.GITHUB_TOKEN }}
          firebaseServiceAccount: \${{ secrets.FIREBASE_SERVICE_ACCOUNT }}
          projectId: my-app-staging
          expires: 3d</pre>`;

  const AMP_YML = `<pre># amplify.yml (Amplify Hosting, app with a Gen 2 backend)
version: 1
backend:
  phases:
    build:
      commands:
        - npm ci --cache .npm --prefer-offline
        - npx ampx pipeline-deploy --branch $AWS_BRANCH --app-id $AWS_APP_ID
frontend:
  phases:
    build:
      commands:
        - npm run build
  artifacts:
    baseDirectory: dist
    files:
      - '**/*'
  cache:
    paths:
      - .npm/**/*
      - node_modules/**/*</pre>`;

  const AMP_RULES = `<pre>[
  { "source": "https://example.com", "target": "https://www.example.com", "status": "301", "condition": null },
  { "source": "/docs/&lt;*&gt;", "target": "/documents/&lt;*&gt;", "status": "301", "condition": null },
  { "source": "/documents", "target": "/documents/us/", "status": "302", "condition": "&lt;US&gt;" },
  { "source": "/api/&lt;*&gt;", "target": "https://api.example.com/&lt;*&gt;", "status": "200", "condition": null },
  { "source": "&lt;/^[^.]+$|\\.(?!(css|gif|ico|jpg|js|png|txt|svg|woff|woff2|ttf|map|json|webp)$)([^.]+$)/&gt;",
    "target": "/index.html", "status": "200", "condition": null }
]</pre>`;

  const AMP_HDR = `<pre># customHttp.yml (repo root)
customHeaders:
  - pattern: '**'
    headers:
      - key: 'Strict-Transport-Security'
        value: 'max-age=31536000; includeSubDomains'
      - key: 'X-Content-Type-Options'
        value: 'nosniff'
  - pattern: '/assets/**'
    headers:
      - key: 'Cache-Control'
        value: 'public, max-age=31536000, immutable'</pre>`;

  const GL_CI = `<pre># .gitlab-ci.yml
image: node:22

create-pages:
  stage: deploy
  script:
    - npm ci
    - npm run build              # writes dist/
  pages:
    publish: dist                # GitLab 17.10+: appended to artifacts:paths for you
  rules:
    - if: $CI_COMMIT_BRANCH == $CI_DEFAULT_BRANCH
  environment: production

# the old style still works but is deprecated:
# pages:                         # job NAME "pages"
#   script: [ "npm run build", "mv dist public" ]
#   artifacts: { paths: [ public ] }</pre>`;

  const GL_PAR = `<pre># MR previews with parallel deployments (Premium/Ultimate)
pages-preview:
  stage: deploy
  script:
    - npm ci &amp;&amp; npm run build
  pages:
    publish: dist
    path_prefix: "mr-$CI_MERGE_REQUEST_IID"
    expire_in: 3 days
  environment:
    name: "pages/mr-$CI_MERGE_REQUEST_IID"
    url: $CI_PAGES_URL
  rules:
    - if: $CI_PIPELINE_SOURCE == "merge_request_event"</pre>`;

  // ------------------------------------------------------------------ 1. Firebase Hosting in depth
  INFRA.lessons.push({
    id: "firebase-hosting-deep",
    track: "cloud",
    order: 169,
    icon: "🔥",
    level: 2,
    minutes: 15,
    title: T("Firebase Hosting in depth: firebase.json, preview channels, clone and rollback, multi-site, and when to use App Hosting",
             "Firebase Hosting לעומק: firebase.json, preview channels, clone ו-rollback, כמה אתרים בפרויקט, ומתי עוברים ל-App Hosting"),
    tldr: T(
      "Firebase Hosting serves files you build yourself from Google's CDN, and firebase.json decides everything else: redirects first, then real files, then rewrites (to index.html, a Cloud Function or a Cloud Run service), then 404. Every deploy is a version; preview channels give each PR its own public URL that expires (7 days by default, 30 at most), and hosting:clone promotes or rolls back a version without rebuilding. For SSR apps (Next.js, Angular) Google now points you to Firebase App Hosting, a different product that builds in Cloud Build and runs on Cloud Run. The free Spark plan gives 10 GB storage and 10 GB/month of transfer and then disables the site until next month; Blaze bills $0.15/GB.",
      "Firebase Hosting מגיש מה-CDN של Google קבצים שאתה בונה בעצמך, וכל השאר נקבע ב-firebase.json: קודם redirects, אחר כך קבצים אמיתיים, אחר כך rewrites (ל-index.html, ל-Cloud Function או לשירות Cloud Run), ובסוף 404. כל deploy הוא גרסה. Preview channels נותנים לכל PR כתובת ציבורית משלו שפגה (ברירת מחדל 7 ימים, מקסימום 30), ו-hosting:clone מקדם גרסה או מחזיר אחורה בלי build חדש. לאפליקציות SSR (Next.js, Angular) גוגל מפנים היום ל-Firebase App Hosting, מוצר אחר שבונה ב-Cloud Build ורץ על Cloud Run. תוכנית Spark החינמית נותנת 10 GB אחסון ו-10 GB תעבורה בחודש, ואחרי זה האתר מושבת עד החודש הבא. ב-Blaze משלמים $0.15 ל-GB."
    ),
    intro: {
      en: `<p>Your mobile team already uses Firebase for sign-in and data. Now they have a web app too, a folder of HTML and JavaScript that comes out of a build, and they ask you for a home for it. Ideally one where every pull request gets its own link to try, and where a bad release can be undone in a minute.</p>
<p>Firebase Hosting does this with one command and one JSON file. That's also why its surprises are easy to miss: the preview link is open to the whole internet, a rule can go to a service in the wrong region, and the free plan switches the site off when it becomes popular.</p>
<p>We'll start by choosing between the two products that share the name, then go through the config file, the release flow, a setup for several sites, and the bill. By the end you'll be able to set it up, roll it back, and say when it isn't the right choice.</p>`,
      he: `<p>צוות המובייל שלכם כבר משתמש ב-Firebase להתחברות ולנתונים. עכשיו יש להם גם אפליקציית web, תיקייה של HTML ו-JavaScript שיוצאת מ-build, והם מבקשים ממך בית בשבילה. עדיף כזה שבו כל pull request מקבל לינק משלו לניסיון, ושאפשר לבטל בו release גרוע תוך דקה.</p>
<p>Firebase Hosting עושה את זה עם פקודה אחת וקובץ JSON אחד. בגלל זה גם קל לפספס את ההפתעות שלו: לינק ה-preview פתוח לכל האינטרנט, חוק יכול לפנות לשירות באזור הלא נכון, והתוכנית החינמית מכבה את האתר דווקא כשהוא נהיה פופולרי.</p>
<p>נתחיל מבחירה בין שני המוצרים שחולקים את השם, ואז נעבור על קובץ ההגדרות, על תהליך ה-release, על מבנה של כמה אתרים ועל החשבון. בסוף תדע להקים את זה, לעשות rollback, ולהגיד מתי זו לא הבחירה הנכונה.</p>`
    },
    analogy: T(
      "Firebase Hosting is a museum with a strict floor plan. The guard at the door (redirects) sends some visitors to another building before they enter. Inside, if the room they ask for exists, they walk in (exact files). If not, the floor plan (rewrites) sends them to the main hall (index.html) or to a workshop where staff build something on demand (Cloud Functions, Cloud Run). Every new exhibition is photographed and archived, so the curator can put last month's exhibition back in one move, and test exhibitions open in side rooms with a key that expires.",
      "Firebase Hosting הוא מוזיאון עם תוכנית קומה קפדנית. השומר בכניסה (redirects) שולח חלק מהמבקרים לבניין אחר עוד לפני שהם נכנסים. בפנים, אם החדר שהם מבקשים קיים, הם נכנסים אליו (קבצים מדויקים). אם לא, תוכנית הקומה (rewrites) שולחת אותם לאולם הראשי (index.html) או לסדנה שבה הצוות בונה משהו לפי הזמנה (Cloud Functions, Cloud Run). כל תערוכה חדשה מצולמת ונשמרת בארכיון, כך שהאוצר יכול להחזיר את התערוכה של החודש שעבר בצעד אחד, ותערוכות ניסיון נפתחות בחדרים צדדיים עם מפתח שפג תוקפו."
    ),
    sections: [
      {
        h: T("Hosting or App Hosting? Ask where the page is rendered", "Hosting או App Hosting? שאל איפה הדף נבנה"),
        body: T(
          `<p>Firebase has two web hosting products, and the names confuse people. <strong>Firebase Hosting</strong> is the classic static host: you build on your laptop or in CI, upload the files, and it serves them from a CDN. <strong>Firebase App Hosting</strong> is for apps that render on the server. It connects to GitHub, builds in Cloud Build, runs your server on Cloud Run behind Cloud CDN, and has built-in support for Next.js and Angular.</p>
<p>One question decides between them: does a server have to build the page for each request? The table shows what follows from the answer. Look at who builds and at the plan you need:</p>
<table><tr><th></th><th>Firebase Hosting</th><th>Firebase App Hosting</th></tr>
<tr><td>Best for</td><td>Static sites and SPAs</td><td>SSR apps (Next.js, Angular)</td></tr>
<tr><td>Who builds</td><td>You (local or your CI)</td><td>App Hosting, in Cloud Build, on push to the live branch</td></tr>
<tr><td>Config</td><td><code>firebase.json</code></td><td><code>apphosting.yaml</code> (+ <code>apphosting.&lt;env&gt;.yaml</code>)</td></tr>
<tr><td>Server code</td><td>Rewrites to Cloud Functions / Cloud Run (1 min request timeout)</td><td>Your app on Cloud Run (5 min timeout)</td></tr>
<tr><td>Previews</td><td>Preview channels</td><td>No preview channels (per the comparison page)</td></tr>
<tr><td>Plan</td><td>Free tier without a billing account</td><td>Requires Blaze (billing account)</td></tr></table>
<p>App Hosting is really a build pipeline plus Cloud Run, so its config file looks like a Cloud Run service. This is what one contains:</p>
<pre># apphosting.yaml (App Hosting only)
runConfig:
  minInstances: 0
  maxInstances: 20
  concurrency: 80
  cpu: 1
  memoryMiB: 512
env:
  - variable: API_URL
    value: https://api.example.com
    availability: [BUILD, RUNTIME]
  - variable: STRIPE_KEY
    secret: stripeSecretKey        # Cloud Secret Manager
    availability: [RUNTIME]</pre>
<p>There are limits for instances, CPU and memory, and environment variables that can come from Secret Manager. Nothing here is about files or redirects, because the app itself handles those.</p>
<blockquote>💡 Real world: if you used the old Firebase CLI "web frameworks" experiment to deploy Next.js to Hosting, Google's own docs recommend moving it to App Hosting. Keep plain Hosting for SPAs and static sites; it is cheaper and simpler.</blockquote>
<p>Our web app is a folder of files, so plain Hosting it is. From here on, everything it does is decided in one file.</p>`,
          `<p>ל-Firebase יש שני מוצרי hosting לאתרים, והשמות מבלבלים. <strong>Firebase Hosting</strong> הוא ה-host הסטטי הקלאסי: אתה בונה על המחשב או ב-CI, מעלה את הקבצים, והוא מגיש אותם מ-CDN. <strong>Firebase App Hosting</strong> מיועד לאפליקציות עם rendering בצד השרת. הוא מתחבר ל-GitHub, בונה ב-Cloud Build, מריץ את השרת שלך על Cloud Run מאחורי Cloud CDN, ויש לו תמיכה מובנית ב-Next.js וב-Angular.</p>
<p>שאלה אחת מכריעה ביניהם: האם שרת צריך לבנות את הדף לכל בקשה? הטבלה מראה מה נובע מהתשובה. הסתכל מי בונה, ואיזו תוכנית צריך:</p>
<table><tr><th></th><th>Firebase Hosting</th><th>Firebase App Hosting</th></tr>
<tr><td>שימוש מומלץ</td><td>אתרים סטטיים ו-SPA</td><td>אפליקציות SSR (Next.js, Angular)</td></tr>
<tr><td>מי בונה</td><td>אתה (מקומית או ב-CI שלך)</td><td>App Hosting בתוך Cloud Build, בכל push ל-branch החי</td></tr>
<tr><td>הגדרות</td><td><code>firebase.json</code></td><td><code>apphosting.yaml</code> (ועוד <code>apphosting.&lt;env&gt;.yaml</code>)</td></tr>
<tr><td>קוד שרת</td><td>Rewrites ל-Cloud Functions או ל-Cloud Run (timeout של דקה לבקשה)</td><td>האפליקציה שלך על Cloud Run (timeout של 5 דקות)</td></tr>
<tr><td>Previews</td><td>Preview channels</td><td>אין preview channels (לפי דף ההשוואה)</td></tr>
<tr><td>תוכנית</td><td>יש free tier בלי חשבון חיוב</td><td>דורש Blaze (חשבון חיוב)</td></tr></table>
<p>App Hosting הוא בעצם build pipeline ועוד Cloud Run, ולכן קובץ ההגדרות שלו נראה כמו שירות של Cloud Run. זה מה שיש בקובץ כזה:</p>
<pre># apphosting.yaml (App Hosting only)
runConfig:
  minInstances: 0
  maxInstances: 20
  concurrency: 80
  cpu: 1
  memoryMiB: 512
env:
  - variable: API_URL
    value: https://api.example.com
    availability: [BUILD, RUNTIME]
  - variable: STRIPE_KEY
    secret: stripeSecretKey        # Cloud Secret Manager
    availability: [RUNTIME]</pre>
<p>יש כאן מגבלות על instances, על CPU ועל זיכרון, ומשתני סביבה שיכולים להגיע מ-Secret Manager. אין כאן שום דבר על קבצים או על redirects, כי האפליקציה עצמה מטפלת בהם.</p>
<blockquote>💡 מהשטח: אם השתמשת בניסוי הישן של "web frameworks" ב-Firebase CLI כדי להעלות Next.js ל-Hosting, התיעוד של גוגל עצמם ממליץ להעביר אותו ל-App Hosting. שמור את Hosting הרגיל ל-SPA ולאתרים סטטיים: הוא זול ופשוט יותר.</blockquote>
<p>אפליקציית ה-web שלנו היא תיקייה של קבצים, אז נלך על Hosting הרגיל. מכאן והלאה, כל מה שהוא עושה נקבע בקובץ אחד.</p>`
        )
      },
      {
        h: T("firebase.json: who gets to answer the request", "firebase.json: מי עונה על הבקשה"),
        body: T(
          `<p>Before the file itself, learn the order in which Hosting answers a request, because most routing bugs come from guessing it wrong:</p>
<ol><li>Reserved <code>/__/*</code> paths</li><li>Redirects</li><li>An exact static file</li><li>Rewrites</li><li>Your <code>404.html</code></li><li>The default 404</li></ol>
<p>Redirects come before files, and rewrites come after them. Inside each of the two lists the first match wins. Headers are matched separately, in order, and apply to whatever is served. With that in mind, read this config and find what happens to <code>/api/orders</code> and to <code>/settings</code>:</p>
${FB_JSON}
<p><code>/api/orders</code> goes to a Cloud Run service. <code>/settings</code> isn't a file and matches only the last rewrite, <code>"**" → /index.html</code>, which is the SPA fallback. Your JS and CSS are untouched by it, since real files already won at step 3. Now the keys, one by one:</p>
<ul><li><strong>public</strong> is the folder to upload, and <strong>ignore</strong> lists Git-style globs that are left out.</li>
<li><strong>redirects</strong> match by <code>source</code> (a glob, with <code>:name</code> captures) or by <code>regex</code> (RE2, with <code>:1</code> captures). The <code>type</code> is 301 or 302.</li>
<li><strong>rewrites</strong> lead to a file, to a <code>function</code>, or to a Cloud Run service with <code>run</code>. The region defaults to <code>us-central1</code>, so always set it. <code>pinTag: true</code> tags the Cloud Run revision with the Hosting release, so when you roll Hosting back, the backend it called goes back too.</li>
<li><strong>cleanUrls</strong> serves <code>/about</code> from <code>about.html</code> and redirects the <code>.html</code> form with a 301. <strong>trailingSlash</strong> adds a slash when true and removes it when false; if you leave it out, only directory indexes are affected.</li>
<li><strong>i18n</strong> serves translated files from folders like <code>fr</code>, <code>fr_ca</code> or <code>ALL_ca</code> under the root. The language comes from <code>Accept-Language</code>, the country from the client IP, and the <code>firebase-language-override</code> cookie overrides both.</li></ul>
<blockquote>⚠️ Production tip: <code>pinTag</code> relies on Cloud Run revision tags (limit 1,000 per service), so after hundreds of deploys the oldest Hosting versions may stop working. Rewrites to functions and Cloud Run also mean the CDN only caches what your code marks with <code>Cache-Control: public, s-maxage=...</code>.</blockquote>
<p>The config describes one version of the site. The other half of the request was a link for every pull request and a quick way back.</p>`,
          `<p>לפני הקובץ עצמו, כדאי להכיר את הסדר שבו Hosting עונה על בקשה, כי רוב הבאגים ב-routing מגיעים מניחוש לא נכון שלו:</p>
<ol><li>נתיבים שמורים (<code>/__/*</code>)</li><li>Redirects</li><li>קובץ סטטי מדויק</li><li>Rewrites</li><li>ה-<code>404.html</code> שלך</li><li>דף ה-404 של Firebase</li></ol>
<p>כלומר redirects באים לפני קבצים, ו-rewrites באים אחריהם. בתוך כל אחת משתי הרשימות ההתאמה הראשונה מנצחת. את ה-headers מתאימים בנפרד, לפי הסדר, והם נוספים לכל מה שמוגש. עם זה בראש, קרא את ההגדרות ומצא מה קורה ל-<code>/api/orders</code> ומה קורה ל-<code>/settings</code>:</p>
${FB_JSON}
<p>הנתיב <code>/api/orders</code> הולך לשירות ב-Cloud Run. הנתיב <code>/settings</code> הוא לא קובץ, ומתאים רק ל-rewrite האחרון, <code>"**" → /index.html</code>, שהוא ה-SPA fallback. קבצי ה-JS וה-CSS שלך לא נפגעים ממנו, כי קבצים אמיתיים כבר ניצחו בשלב 3. ועכשיו המפתחות, אחד אחד:</p>
<ul><li><strong>public</strong> היא התיקייה שעולה, ו-<strong>ignore</strong> מכיל globs בסגנון Git של מה שלא עולה.</li>
<li><strong>redirects</strong> מתאימים לפי <code>source</code> (שהוא glob, עם captures מסוג <code>:name</code>) או לפי <code>regex</code> (מסוג RE2, עם captures כמו <code>:1</code>). ה-<code>type</code> הוא 301 או 302.</li>
<li><strong>rewrites</strong> מובילים לקובץ, ל-<code>function</code>, או לשירות Cloud Run עם <code>run</code>. ה-region של ברירת המחדל הוא <code>us-central1</code>, אז תמיד הגדר אותו. <code>pinTag: true</code> מתייג את ה-revision של Cloud Run עם ה-release של Hosting, וכך rollback של Hosting מחזיר אחורה גם את ה-backend שהוא קרא לו.</li>
<li><strong>cleanUrls</strong> מגיש את <code>/about</code> מתוך <code>about.html</code>, ועושה 301 מהגרסה עם <code>.html</code>. <strong>trailingSlash</strong> מוסיף סלאש כשהוא true ומוריד אותו כשהוא false, ובלי ערך הוא נוגע רק ב-index של תיקיות.</li>
<li><strong>i18n</strong> מגיש קבצים מתורגמים מתיקיות כמו <code>fr</code>, <code>fr_ca</code> או <code>ALL_ca</code> מתחת ל-root. השפה נקבעת לפי <code>Accept-Language</code>, המדינה לפי כתובת ה-IP של הלקוח, וה-cookie בשם <code>firebase-language-override</code> עוקף את שתיהן.</li></ul>
<blockquote>⚠️ טיפ לפרודקשן: <code>pinTag</code> נשען על tags של revisions ב-Cloud Run (מגבלה של 1,000 לשירות), אז אחרי מאות deploys הגרסאות הכי ישנות של Hosting עלולות להפסיק לעבוד. ו-rewrites ל-functions ול-Cloud Run אומרים שה-CDN שומר ב-cache רק מה שהקוד שלך מסמן עם <code>Cache-Control: public, s-maxage=...</code>.</blockquote>
<p>ההגדרות מתארות גרסה אחת של האתר. החצי השני של הבקשה היה לינק לכל pull request ודרך מהירה חזרה.</p>`
        )
      },
      {
        h: T("Versions, preview links and a one-minute rollback", "גרסאות, לינקים ל-preview ו-rollback תוך דקה"),
        body: T(
          `<p>Three words explain the whole release model. Every deploy creates a <strong>version</strong> that never changes. A <strong>channel</strong> is an address that shows some version. A <strong>release</strong> is the act of pointing a channel at a version. The <code>live</code> channel is your site (<code>SITE_ID.web.app</code>, <code>SITE_ID.firebaseapp.com</code> and your domains). Any other channel is a <strong>preview channel</strong> with its own URL, <code>SITE_ID--CHANNEL_ID-RANDOMHASH.web.app</code>.</p>
<p>Follow the life of one pull request in these commands. Notice that nothing after the first one builds the code again:</p>
${FB_CHANNELS}
<p>To promote, <code>hosting:clone site:channel site:live</code> copies the exact version that QA approved, so there is no "it worked in preview". A <strong>rollback</strong> is the same command with an older version, <code>hosting:clone site@VERSION site:live</code>, or in the console: Hosting, Release history, the row's menu, <strong>Roll back</strong>. It's instant because the old version is still stored. How many releases are kept is a setting per channel (release storage); older ones are deleted, which also lowers your storage bill.</p>
<p>A preview channel expires after 7 days by default and 30 at most (<code>12h</code>, <code>7d</code>, <code>2w</code>), while the live channel never expires. The GitHub Action resets the clock on each deploy.</p>
<p>Two things about previews surprise teams. They are <strong>public, not private</strong>: the random hash makes the URL hard to guess, but anyone with the link can open it. And they call your <em>real</em> backends (Firestore, Auth, functions), unless the rewrite targets a pinned function.</p>
<p>There is also a side effect on sign-in. By default <code>channel:deploy</code> adds the channel's domain to the authorized domains of Firebase Auth, so that sign-in works on the preview. That's convenient, and it also widens the list of places that can sign in against production Auth. The flag <code>--no-authorized-domains</code> turns it off.</p>
<blockquote>⚠️ Production tip: a redeploy purges the CDN cache for the site, so you don't need cache busting for HTML. But because preview URLs are public and talk to production data, build previews with staging config and add <code>X-Robots-Tag: noindex</code> to them (see the scenario at the end).</blockquote>
<p>Typing these commands by hand works for one site and one developer. Next we let GitHub do it, for more than one site.</p>`,
          `<p>שלוש מילים מסבירות את כל מודל ה-release. כל deploy יוצר <strong>version</strong>, גרסה שלא משתנה לעולם. <strong>Channel</strong> הוא כתובת שמציגה גרסה כלשהי. ו-<strong>release</strong> הוא הפעולה שמפנה channel לגרסה. ה-channel בשם <code>live</code> הוא האתר שלך (<code>SITE_ID.web.app</code>, <code>SITE_ID.firebaseapp.com</code> והדומיינים שלך). כל channel אחר הוא <strong>preview channel</strong> עם כתובת משלו, <code>SITE_ID--CHANNEL_ID-RANDOMHASH.web.app</code>.</p>
<p>עקוב אחרי החיים של pull request אחד בפקודות האלה. שים לב שאחרי הפקודה הראשונה אף אחת לא בונה שוב את הקוד:</p>
${FB_CHANNELS}
<p>כדי לקדם גרסה, <code>hosting:clone site:channel site:live</code> מעתיק בדיוק את הגרסה שה-QA אישר, כך שאין "אצלי ב-preview זה עבד". <strong>Rollback</strong> הוא אותה פקודה עם גרסה ישנה יותר, <code>hosting:clone site@VERSION site:live</code>. אפשר גם בקונסול: נכנסים ל-Hosting, ל-Release history, פותחים את התפריט של השורה ובוחרים <strong>Roll back</strong>. זה מיידי, כי הגרסה הישנה עדיין שמורה. כמה releases נשמרים זו הגדרה לכל channel (שנקראת release storage). הישנים נמחקים, וזה גם מוריד את חשבון האחסון.</p>
<p>ל-preview channel יש תפוגה: ברירת המחדל היא 7 ימים, והמקסימום 30 (כותבים <code>12h</code>, <code>7d</code> או <code>2w</code>). ה-channel החי אף פעם לא פג. ה-GitHub Action מאפס את השעון בכל deploy.</p>
<p>שני דברים ב-previews מפתיעים צוותים. הם <strong>ציבוריים, לא פרטיים</strong>: ה-hash האקראי מקשה לנחש את הכתובת, אבל כל מי שיש לו את הלינק יכול לפתוח אותה. והם קוראים ל-backends <em>האמיתיים</em> שלך (Firestore, Auth, functions), אלא אם ה-rewrite מפנה ל-function מוצמדת.</p>
<p>יש גם תופעת לוואי על ההתחברות. כברירת מחדל <code>channel:deploy</code> מוסיף את הדומיין של ה-channel לרשימת ה-authorized domains של Firebase Auth, כדי ש-sign-in יעבוד ב-preview. זה נוח, וזה גם מרחיב את רשימת המקומות שאפשר להתחבר מהם מול ה-Auth של production. הדגל <code>--no-authorized-domains</code> מכבה את זה.</p>
<blockquote>⚠️ טיפ לפרודקשן: deploy חדש מנקה את ה-cache של ה-CDN לאתר, אז לא צריך cache busting ל-HTML. אבל מכיוון שכתובות ה-preview ציבוריות ומדברות עם נתוני production, בנה previews עם הגדרות staging והוסף להן <code>X-Robots-Tag: noindex</code> (ראה את התרחיש בסוף).</blockquote>
<p>להקליד את הפקודות האלה ביד מתאים לאתר אחד ולמפתח אחד. עכשיו ניתן ל-GitHub לעשות את זה, וליותר מאתר אחד.</p>`
        )
      },
      {
        h: T("Several sites, and a preview for every pull request", "כמה אתרים, ו-preview לכל pull request"),
        body: T(
          `<p>Soon someone asks for an admin panel and a docs site next to the app. You don't need new projects for them: one Firebase project can hold up to <strong>36 sites</strong> (for example <code>app</code>, <code>admin</code>, <code>docs</code>) that share the project's Auth, Firestore and quota. You connect a local name, called a <strong>target</strong>, to a site ID once, and <code>firebase.json</code> becomes an array:</p>
<pre>$ firebase hosting:sites:create my-app-admin
$ firebase target:apply hosting admin my-app-admin
$ firebase deploy --only hosting:admin

// firebase.json
{ "hosting": [
    { "target": "app",   "public": "apps/web/dist",   "rewrites": [{ "source": "**", "destination": "/index.html" }] },
    { "target": "admin", "public": "apps/admin/dist" }
] }</pre>
<p>Each entry in the array has its own folder and its own rules, and <code>--only hosting:admin</code> deploys one site without touching the other.</p>
<p>For previews on pull requests, run <code>firebase init hosting:github</code>. It creates a service account that can deploy to Hosting, stores its key as a GitHub secret, and writes two workflows: a preview on every PR and a deploy to live on merge. Both use the action <code>FirebaseExtended/action-hosting-deploy@v0</code>. In this preview workflow, look at the <code>if:</code> line and at the project it deploys to:</p>
${FB_ACTION}
<p>The <code>if:</code> line skips pull requests that come from forks, so outside code never runs with your credentials. The project is a staging one, so a preview can't touch production data. The other inputs worth knowing are <code>channelId</code> (empty means one channel per PR, <code>live</code> means production), <code>expires</code> (default 7d), <code>target</code> (for several sites), <code>entryPoint</code> (the folder with <code>firebase.json</code> in a monorepo) and <code>disableComment</code>.</p>
<blockquote>⚠️ Production tip: the generated setup uses a long-lived JSON key. The action's README now recommends Workload Identity Federation instead: run <code>google-github-actions/auth@v3</code> before it and leave out <code>firebaseServiceAccount</code>. If you stay with a key, give it a dedicated service account with only the Firebase Hosting Admin role.</blockquote>
<p>The site builds itself now. Before the launch, two things are left: a real domain, and knowing what happens when people actually come.</p>`,
          `<p>די מהר מישהו יבקש גם פאנל ניהול ואתר תיעוד ליד האפליקציה. לא צריך בשבילם פרויקטים חדשים: פרויקט Firebase אחד יכול להכיל עד <strong>36 אתרים</strong> (למשל <code>app</code>, <code>admin</code>, <code>docs</code>), שחולקים את ה-Auth, את ה-Firestore ואת המכסה של הפרויקט. מחברים פעם אחת שם מקומי, שנקרא <strong>target</strong>, ל-site ID, ו-<code>firebase.json</code> הופך למערך:</p>
<pre>$ firebase hosting:sites:create my-app-admin
$ firebase target:apply hosting admin my-app-admin
$ firebase deploy --only hosting:admin

// firebase.json
{ "hosting": [
    { "target": "app",   "public": "apps/web/dist",   "rewrites": [{ "source": "**", "destination": "/index.html" }] },
    { "target": "admin", "public": "apps/admin/dist" }
] }</pre>
<p>לכל איבר במערך יש תיקייה משלו וחוקים משלו, ו-<code>--only hosting:admin</code> מעלה אתר אחד בלי לגעת בשני.</p>
<p>בשביל previews ל-pull requests מריצים <code>firebase init hosting:github</code>. הפקודה יוצרת service account שמורשה לעשות deploy ל-Hosting, שומרת את המפתח שלו כ-secret ב-GitHub, וכותבת שני workflows: preview בכל PR, ו-deploy ל-live ב-merge. שניהם משתמשים ב-action בשם <code>FirebaseExtended/action-hosting-deploy@v0</code>. ב-workflow של ה-preview, הסתכל על שורת ה-<code>if:</code> ועל הפרויקט שאליו הוא מעלה:</p>
${FB_ACTION}
<p>שורת ה-<code>if:</code> מדלגת על PR-ים שמגיעים מ-forks, כדי שקוד מבחוץ לעולם לא ירוץ עם ההרשאות שלך. הפרויקט הוא של staging, ולכן preview לא יכול לגעת בנתוני production. עוד inputs שכדאי להכיר: <code>channelId</code> (ריק אומר channel לכל PR, ו-<code>live</code> אומר production), <code>expires</code> (ברירת מחדל 7d), <code>target</code> (לכמה אתרים), <code>entryPoint</code> (התיקייה של <code>firebase.json</code> ב-monorepo) ו-<code>disableComment</code>.</p>
<blockquote>⚠️ טיפ לפרודקשן: ה-setup שנוצר משתמש במפתח JSON ארוך-טווח. ה-README של ה-action ממליץ היום על Workload Identity Federation במקומו: מריצים לפניו את <code>google-github-actions/auth@v3</code> ומשמיטים את <code>firebaseServiceAccount</code>. אם אתה נשאר עם מפתח, תן לו service account ייעודי עם התפקיד Firebase Hosting Admin בלבד.</blockquote>
<p>האתר כבר בונה את עצמו. לפני ההשקה נשארו שני דברים: דומיין אמיתי, ולדעת מה קורה כשאנשים באמת מגיעים.</p>`
        )
      },
      {
        h: T("Going live: your domain, the quota and the bill", "עולים לאוויר: דומיין, מכסה וחשבון"),
        body: T(
          `<p>To connect a <strong>custom domain</strong>, add it in the console and prove that you own it with a TXT record <code>hosting-site=SITE_ID</code> at the apex. Then point the A records (and AAAA if asked) at the IPs the wizard shows, and remove conflicting records. The certificate arrives within 24 hours, usually a few. If the domain already serves a live site, choose <em>Advanced setup</em>: it issues the certificate through an ACME challenge <em>before</em> you switch DNS, so there is no downtime.</p>
<p>Keep the TXT and A records forever, or renewals fail. If you have CAA records, which list who may issue certificates for your domain, allow <code>letsencrypt.org</code> and <code>pki.goog</code>. One domain connects to one site, and an apex can have at most 20 subdomains connected.</p>
<p>Now the money. The two plans differ less in price than in what happens when you reach the limit. Read the "Data transfer" row twice:</p>
<table><tr><th></th><th>Spark (no billing account)</th><th>Blaze (pay as you go)</th></tr>
<tr><td>Storage</td><td>10 GB; then no new deploys until you delete releases</td><td>10 GB free, then $0.026/GB</td></tr>
<tr><td>Data transfer</td><td>10 GB/month; then the site is <strong>disabled</strong> after a short grace period until next month</td><td>10 GB/month free, then $0.15/GB</td></tr>
<tr><td>File types</td><td>No .exe, .dll, .bat, .apk, .ipa</td><td>No restriction</td></tr>
<tr><td>Cloud Functions / Cloud Run rewrites</td><td>Not on Spark (they need Blaze)</td><td>Yes</td></tr></table>
<p>On Spark, success turns the site off until next month. On Blaze it stays up and you pay. The quota belongs to the project and not to a site or a channel, so a forgotten preview with a heavy video eats the production quota. The maximum file size is 2 GB. Budget alerts on Blaze only notify you; they don't cap spending.</p>
<blockquote>💡 Real world: an app that already uses Firebase Auth and Firestore gets the most from Hosting: same project, same console, <code>/__/firebase/init.js</code> served for free. A team on plain GCP with no Firebase SDK often prefers a bucket behind a load balancer and Cloud CDN, managed by Terraform with everything else.</blockquote>
<p>That's exactly the mobile team from the beginning, so for them Hosting is a good answer. Give them Hosting for the static app, previews from a staging project, <code>hosting:clone</code> to promote and to roll back, and Blaze with a budget alert before the launch. And remember the order: redirect, file, rewrite, 404. If they later need server rendering, that's App Hosting. To compare with other hosts, continue to <a href="#/lesson/static-platforms-compare">the comparison of static platforms</a>.</p>`,
          `<p>כדי לחבר <strong>דומיין משלך</strong>, מוסיפים אותו בקונסול ומוכיחים בעלות עם רשומת TXT של <code>hosting-site=SITE_ID</code> ב-apex. אחר כך מפנים את רשומות ה-A (וגם AAAA אם מבקשים) לכתובות שה-wizard מציג, ומוחקים רשומות מתנגשות. התעודה מגיעה תוך 24 שעות, ובדרך כלל תוך כמה שעות. אם הדומיין כבר מגיש אתר חי, בחר <em>Advanced setup</em>: שם התעודה מונפקת דרך ACME challenge <em>לפני</em> שמחליפים DNS, ואין downtime.</p>
<p>שמור את רשומות ה-TXT וה-A לתמיד, אחרת החידוש נכשל. אם יש לך רשומות CAA, שקובעות מי רשאי להנפיק תעודות לדומיין שלך, הרשה את <code>letsencrypt.org</code> ואת <code>pki.goog</code>. דומיין אחד מתחבר לאתר אחד, ול-apex אחד אפשר לחבר לכל היותר 20 תת-דומיינים.</p>
<p>ועכשיו הכסף. שתי התוכניות נבדלות פחות במחיר, ויותר במה שקורה כשמגיעים לגבול. קרא פעמיים את השורה של התעבורה:</p>
<table><tr><th></th><th>Spark (בלי חשבון חיוב)</th><th>Blaze (לפי שימוש)</th></tr>
<tr><td>אחסון</td><td>10 GB, ואחרי זה אין deploys חדשים עד שמוחקים releases</td><td>10 GB חינם, ואחר כך $0.026 ל-GB</td></tr>
<tr><td>תעבורה</td><td>10 GB בחודש, ואחרי זה האתר <strong>מושבת</strong> אחרי תקופת חסד קצרה, עד החודש הבא</td><td>10 GB בחודש חינם, ואחר כך $0.15 ל-GB</td></tr>
<tr><td>סוגי קבצים</td><td>בלי קבצי exe, dll, bat, apk ו-ipa</td><td>בלי הגבלה</td></tr>
<tr><td>Rewrites ל-Cloud Functions או Cloud Run</td><td>לא ב-Spark (צריך Blaze)</td><td>כן</td></tr></table>
<p>ב-Spark, הצלחה מכבה את האתר עד החודש הבא. ב-Blaze האתר נשאר למעלה ואתה משלם. המכסה שייכת לפרויקט, לא לאתר או ל-channel, ולכן preview נשכח עם וידאו כבד אוכל את המכסה של production. גודל קובץ מקסימלי הוא 2 GB. התראות תקציב ב-Blaze רק מודיעות לך, הן לא עוצרות את ההוצאה.</p>
<blockquote>💡 מהשטח: אפליקציה שכבר משתמשת ב-Firebase Auth וב-Firestore מקבלת הכי הרבה מ-Hosting: אותו פרויקט, אותו קונסול, ו-<code>/__/firebase/init.js</code> מוגש בחינם. צוות על GCP רגיל בלי SDK של Firebase מעדיף לרוב bucket מאחורי load balancer ו-Cloud CDN, שמנוהל ב-Terraform יחד עם כל השאר.</blockquote>
<p>זה בדיוק צוות המובייל מההתחלה, אז בשבילם Hosting הוא תשובה טובה. תן להם Hosting לאפליקציה הסטטית, previews מפרויקט staging, <code>hosting:clone</code> כדי לקדם גרסה או לחזור אחורה, ו-Blaze עם התראת תקציב עוד לפני ההשקה. וזכור את הסדר: redirect, קובץ, rewrite, 404. אם יצטרכו בהמשך rendering בצד השרת, זה כבר App Hosting. להשוואה מול hosts אחרים, המשך אל <a href="#/lesson/static-platforms-compare">ההשוואה בין פלטפורמות סטטיות</a>.</p>`
        )
      }
    ],
    diagram: "request -> /__/* reserved? -> redirects (first match, 301/302)\n        -> exact file in public/ ? -> serve (+ headers)\n        -> rewrites (first match): /index.html | function | run (Cloud Run, pinTag)\n        -> 404.html -> default 404\n\nCI: build dist/ -> firebase deploy  => new VERSION\n   PR  -> hosting:channel:deploy pr-42  -> my-app--pr-42-<hash>.web.app (expires 7d)\n   ok  -> hosting:clone my-app:pr-42 my-app:live   (no rebuild)\n   bad -> hosting:clone my-app@<old-version> my-app:live  (rollback)",
    handsOn: [
      { cmd: "npm i -g firebase-tools && firebase login && firebase init hosting", what: T("Create firebase.json and .firebaserc; answer 'yes' to single-page app to get the ** -> /index.html rewrite.", "ליצור את firebase.json ואת .firebaserc. ענה 'yes' לשאלה על single-page app כדי לקבל את ה-rewrite של ** ל-/index.html.") },
      { cmd: "firebase emulators:start --only hosting", what: T("Serve dist/ locally with the real firebase.json rules (usually on http://localhost:5000) and test redirects and rewrites before deploying.", "להגיש את dist/ מקומית עם החוקים האמיתיים של firebase.json (בדרך כלל ב-http://localhost:5000) ולבדוק redirects ו-rewrites לפני deploy.") },
      { cmd: "firebase hosting:channel:deploy pr-42 --expires 2d", what: T("Create a preview channel that deletes itself in two days; the CLI prints the public URL.", "ליצור preview channel שנמחק בעצמו אחרי יומיים. ה-CLI מדפיס את הכתובת הציבורית.") },
      { cmd: "curl -sI https://my-app--pr-42-a1b2c3d4.web.app/settings | grep -iE '^HTTP|x-robots-tag|cache-control'", what: T("Check that a deep link returns 200 (SPA rewrite) and whether the preview carries a noindex header.", "לבדוק ש-deep link מחזיר 200 (ה-rewrite של ה-SPA) והאם ה-preview מחזיר header של noindex.") },
      { cmd: "firebase hosting:clone my-app:pr-42 my-app:live", what: T("Promote the exact approved preview version to production without rebuilding.", "לקדם ל-production בדיוק את גרסת ה-preview שאושרה, בלי build חדש.") }
    ],
    mnemonic: T(
      "Redirect, file, rewrite, 404. Previews are public and expire; clone, don't rebuild. SSR? App Hosting.",
      "Redirect, קובץ, rewrite, 404. Previews ציבוריים ופגים. עושים clone, לא build מחדש. SSR? App Hosting."
    ),
    pitfalls: [
      T("Putting the SPA rewrite '**' first and expecting it to swallow assets: it won't (real files win), but putting a broad redirect first will, because redirects run before files.",
        "לשים את ה-rewrite של '**' ראשון ולחשוש שהוא יבלע את ה-assets: הוא לא יבלע (קבצים אמיתיים מנצחים), אבל redirect רחב שנמצא ראשון כן יבלע, כי redirects רצים לפני קבצים."),
      T("Forgetting 'region' on a function or Cloud Run rewrite: it defaults to us-central1, so a service in europe-west1 returns errors or the wrong backend.",
        "לשכוח 'region' ב-rewrite ל-function או ל-Cloud Run: ברירת המחדל היא us-central1, אז שירות שיושב ב-europe-west1 מחזיר שגיאות או backend לא נכון."),
      T("Treating preview channels as private: the URL is public, it talks to production Firestore/Auth, and its domain is added to Auth's authorized domains by default.",
        "להתייחס ל-preview channels כפרטיים: הכתובת ציבורית, היא מדברת עם Firestore ו-Auth של production, והדומיין שלה נוסף כברירת מחדל ל-authorized domains של Auth."),
      T("Staying on Spark for a public launch: at 10 GB/month the site is disabled until next month. Upgrade to Blaze and add a budget alert before the traffic comes.",
        "להישאר ב-Spark להשקה ציבורית: ב-10 GB לחודש האתר מושבת עד החודש הבא. משדרגים ל-Blaze ומוסיפים התראת תקציב לפני שהתעבורה מגיעה.")
    ],
    interview: [
      { q: T("A bad Firebase Hosting release went live. How do you roll back, and what about the Cloud Run backend it calls?", "release גרוע של Firebase Hosting עלה ל-live. איך עושים rollback, ומה עם ה-backend ב-Cloud Run שהוא קורא לו?"),
        a: T("Roll back in the console's release history or run hosting:clone site@<good-version> site:live; it is instant because versions are stored. The backend only follows if the rewrite used pinTag: true, which tags a Cloud Run revision per Hosting release; otherwise roll back Cloud Run separately (gcloud run services update-traffic --to-revisions). Then fix forward through a preview channel and clone it to live.",
             "עושים rollback ב-release history בקונסול או מריצים hosting:clone site@<good-version> site:live. זה מיידי כי הגרסאות שמורות. ה-backend חוזר איתו רק אם ה-rewrite השתמש ב-pinTag: true, שמתייג revision של Cloud Run לכל release של Hosting. אחרת מחזירים את Cloud Run בנפרד (gcloud run services update-traffic --to-revisions). אחר כך מתקנים קדימה דרך preview channel ועושים לו clone ל-live.") },
      { q: T("When would you choose Firebase App Hosting over Firebase Hosting?", "מתי תבחר ב-Firebase App Hosting ולא ב-Firebase Hosting?"),
        a: T("When the app renders on the server (Next.js, Angular SSR): App Hosting builds from GitHub in Cloud Build, runs the server on Cloud Run behind Cloud CDN, supports 5-minute requests and stale-while-revalidate, and needs Blaze. For a static site or SPA, plain Hosting is cheaper and simpler, and it has preview channels.",
             "כשהאפליקציה מרנדרת בצד השרת (Next.js, Angular SSR): App Hosting בונה מ-GitHub ב-Cloud Build, מריץ את השרת על Cloud Run מאחורי Cloud CDN, תומך בבקשות של 5 דקות וב-stale-while-revalidate, ודורש Blaze. לאתר סטטי או ל-SPA, Hosting רגיל זול ופשוט יותר, ויש לו preview channels.") }
    ],
    quiz: [
      { q: T("A request matches both a redirect rule and an existing file. What does Firebase Hosting serve?", "בקשה מתאימה גם לחוק redirect וגם לקובץ קיים. מה Firebase Hosting מגיש?"),
        options: [T("The file, because exact files always win", "את הקובץ, כי קבצים מדויקים תמיד מנצחים"), T("The redirect, because redirects are checked before static files", "את ה-redirect, כי redirects נבדקים לפני קבצים סטטיים"), T("Whichever rule appears last in firebase.json", "את החוק שמופיע אחרון ב-firebase.json"), T("A 404, because the rules conflict", "404, כי החוקים מתנגשים")],
        answer: 1,
        explain: T("The order is reserved paths, redirects, exact files, rewrites, 404.html, default 404. Rewrites come after files; redirects come before.", "הסדר הוא נתיבים שמורים, redirects, קבצים מדויקים, rewrites, 404.html, ו-404 של ברירת המחדל. Rewrites באים אחרי קבצים, redirects לפניהם.") },
      { q: T("How long does a preview channel live if you don't pass --expires?", "בלי הדגל --expires, כמה זמן preview channel חי?"),
        options: [T("24 hours", "24 שעות"), T("30 days", "30 ימים"), T("Forever, until deleted", "לתמיד, עד שמוחקים"), T("7 days", "7 ימים")],
        answer: 3,
        explain: T("Default 7 days, maximum 30 days; the live channel never expires.", "ברירת המחדל היא 7 ימים והמקסימום 30. ה-channel החי אף פעם לא פג.") },
      { q: T("QA approved preview channel 'pr-42'. What is the safest way to ship exactly that build?", "ה-QA אישר את ה-preview channel בשם 'pr-42'. מה הדרך הבטוחה ביותר להעלות בדיוק את ה-build הזה?"),
        options: [T("firebase hosting:clone my-app:pr-42 my-app:live", "firebase hosting:clone my-app:pr-42 my-app:live"), T("Merge and let CI rebuild and run firebase deploy", "לעשות merge ולתת ל-CI לבנות מחדש ולהריץ firebase deploy"), T("Download the files from the preview URL and upload them", "להוריד את הקבצים מכתובת ה-preview ולהעלות אותם"), T("Rename the channel to live", "לשנות את שם ה-channel ל-live")],
        answer: 0,
        explain: T("clone copies the stored version to live with no rebuild, so what QA saw is what users get.", "clone מעתיק את הגרסה השמורה ל-live בלי build חדש, אז מה שה-QA ראה זה מה שהמשתמשים מקבלים.") },
      { q: T("A Spark-plan site goes viral and passes 10 GB of transfer this month. What happens?", "אתר בתוכנית Spark עושה ויראלי ועובר 10 GB תעבורה החודש. מה קורה?"),
        options: [T("You get billed $0.15 per extra GB", "מחייבים אותך $0.15 לכל GB נוסף"), T("Nothing; Spark is unmetered", "כלום, Spark לא מודד"), T("After a short grace period the site is disabled until next month, unless you upgrade to Blaze", "אחרי תקופת חסד קצרה האתר מושבת עד החודש הבא, אלא אם משדרגים ל-Blaze"), T("Only preview channels are disabled", "רק ה-preview channels מושבתים")],
        answer: 2,
        explain: T("The no-cost tier disables the site at the transfer quota; upgrading to Blaze re-enables it right away and bills $0.15/GB beyond 10 GB.", "ה-tier החינמי משבית את האתר במכסת התעבורה. שדרוג ל-Blaze מחזיר אותו מיד ומחייב $0.15 ל-GB מעל 10 GB.") }
    ],
    related: ["static-platforms-compare", "static-site-hosting", "netlify-deep", "vercel-deep", "azure-static-web-apps-deep", "faas-vs-container-serverless", "cdn-production", "amplify-hosting-deep", "gitlab-pages-deep"]
  });

  // ------------------------------------------------------------------ 2. AWS Amplify Hosting in depth
  INFRA.lessons.push({
    id: "amplify-hosting-deep",
    track: "cloud",
    order: 170,
    icon: "🅰️",
    level: 2,
    minutes: 16,
    title: T("AWS Amplify Hosting in depth: amplify.yml, branch and PR previews, rewrites, headers, SSR compute, and the new Amplify",
             "AWS Amplify Hosting לעומק: amplify.yml, previews, חוקי rewrite ו-headers, הרצת SSR וה-Amplify החדש"),
    tldr: T(
      "Amplify Hosting connects a Git repo, builds every connected branch from amplify.yml, deploys atomically to a CloudFront-backed CDN, and gives each branch and (optionally) each PR its own URL. Routing is a top-down JSON list of rules with 301/302/200/404 and <*> wildcards; the SPA fallback is a regex that excludes asset extensions. Headers live in customHttp.yml, branches can sit behind a password, and SSR apps run on the WEB_COMPUTE platform with logs in CloudWatch. You pay per build minute, GB stored, GB served and SSR request. In 2026 AWS launched a new AWS Amplify (Gen 3) with amplify.jsonc and flat monthly plans and recommends it for new apps; existing Amplify Hosting apps keep running, and this lesson shows both.",
      "Amplify Hosting מתחבר ל-repo ב-Git, בונה כל branch מחובר לפי amplify.yml, עושה deploy אטומי ל-CDN שיושב על CloudFront, ונותן לכל branch ול-PR (אם מפעילים) כתובת משלו. ה-routing הוא רשימת JSON של חוקים שנקראת מלמעלה למטה, עם 301, 302, 200 ו-404 ועם wildcard מסוג <*>. ה-SPA fallback הוא regex שמחריג סיומות של assets. Headers יושבים ב-customHttp.yml, אפשר לשים branches מאחורי סיסמה, ואפליקציות SSR רצות על פלטפורמת WEB_COMPUTE עם לוגים ב-CloudWatch. משלמים לפי דקת build, GB באחסון, GB שמוגש ובקשת SSR. ב-2026 השיקה AWS את AWS Amplify החדש (Gen 3) עם amplify.jsonc ותוכניות חודשיות קבועות, וממליצה עליו לאפליקציות חדשות. אפליקציות קיימות ב-Amplify Hosting ממשיכות לרוץ, והשיעור הזה מראה את שניהם."
    ),
    intro: {
      en: `<p>You join a team whose web app runs on "Amplify". On your first day a new icon format doesn't load: the browser asks for <code>/icons/logo.avif</code> and gets a page of HTML. You search for the answer and find two guides. One tells you to edit rules in the AWS console, and the other tells you to edit a file called <code>amplify.jsonc</code>, which your repo doesn't have.</p>
<p>Both guides are right, each for a different product with nearly the same name. So we'll begin by finding out which Amplify you have, and then follow a push through the one most existing apps run on: the build, the routing rules (where the icon bug lives), headers and passwords, and the bill.</p>
<p>By the end you'll be able to fix that icon, set up previews without giving strangers your IAM role, and answer the question every team asks in the second year: stay here, or build it ourselves on S3 and CloudFront?</p>`,
      he: `<p>הצטרפת לצוות שאפליקציית ה-web שלו רצה על "Amplify". כבר ביום הראשון פורמט חדש של אייקון לא נטען: הדפדפן מבקש את <code>/icons/logo.avif</code> ומקבל דף HTML. אתה מחפש תשובה ומוצא שני מדריכים. אחד אומר לערוך חוקים בקונסול של AWS, והשני אומר לערוך קובץ בשם <code>amplify.jsonc</code>, שבכלל לא קיים ב-repo שלכם.</p>
<p>שני המדריכים צודקים, כל אחד לגבי מוצר אחר עם כמעט אותו שם. לכן נתחיל מלברר איזה Amplify יש לך, ואז נעקוב אחרי push במוצר שרוב האפליקציות הקיימות רצות עליו: ה-build, חוקי הניתוב (שם מסתתר הבאג של האייקון), headers וסיסמאות, והחשבון.</p>
<p>בסוף תוכל לתקן את האייקון, להפעיל previews בלי לתת לזרים את ה-IAM role שלך, ולענות על השאלה שכל צוות שואל בשנה השנייה: להישאר כאן, או לבנות לבד על S3 ו-CloudFront?</p>`
    },
    analogy: T(
      "Amplify Hosting is a franchise kitchen inside your own AWS building. You hand it the recipe card (amplify.yml) and it cooks every branch of the menu in its own kitchen line, with a tasting counter for each proposed dish (PR previews) and a velvet rope with a password for dishes not ready yet. The host at the door works from a laminated list of directions read top to bottom (rewrite rules). If you want to design the kitchen yourself, every burner and vent, you build S3 + CloudFront instead.",
      "Amplify Hosting הוא מטבח של רשת שיושב בתוך הבניין שלך ב-AWS. אתה נותן לו את כרטיס המתכון (amplify.yml), והוא מבשל כל branch של התפריט בפס ייצור משלו, עם דלפק טעימות לכל מנה מוצעת (previews ל-PR) וחבל קטיפה עם סיסמה למנות שעוד לא מוכנות. המארח בכניסה עובד לפי רשימת הכוונות מנוילנת שנקראת מלמעלה למטה (חוקי rewrite). אם אתה רוצה לתכנן את המטבח בעצמך, כל כיריים וכל ארובה, אתה בונה S3 ו-CloudFront במקום."
    ),
    sections: [
      {
        h: T("Which Amplify do you have? Two products in late 2026", "איזה Amplify יש לך? שני מוצרים בסוף 2026"),
        body: T(
          `<p>The name covers three different things, so let's sort them out first. <strong>Amplify Gen 1 and Gen 2</strong> are frameworks for the <em>backend</em>; in Gen 2 you write the backend in TypeScript and deploy it with <code>ampx</code>. <strong>Amplify Hosting</strong> is the Git-based hosting service that most existing apps run on. And in 2026 AWS added a new product, <strong>AWS Amplify (Amplify Gen 3)</strong>. Every page in the Amplify Hosting docs now opens with "We recommend using the latest AWS Amplify for new web app deployments".</p>
<p>The quickest way to tell them apart is the config file in the repo. The first row shows it, and the other rows show how much else changes with it:</p>
<table><tr><th></th><th>Amplify Hosting</th><th>AWS Amplify (Gen 3)</th></tr>
<tr><td>Build config</td><td><code>amplify.yml</code></td><td><code>amplify.jsonc</code> (build caching on by default)</td></tr>
<tr><td>Redirects / SPA</td><td>Console rule editor (JSON)</td><td><code>routes</code> and <code>spa_fallback</code> in <code>amplify.jsonc</code></td></tr>
<tr><td>Headers</td><td>Console or <code>customHttp.yml</code></td><td>Framework config or middleware</td></tr>
<tr><td>Access control</td><td>Shared password per branch</td><td>Sign-in with IAM Identity Center or OIDC</td></tr>
<tr><td>Git hosts</td><td>GitHub, GitLab, Bitbucket, CodeCommit</td><td>GitHub and GitLab (others: deploy from your CI)</td></tr>
<tr><td>Pricing</td><td>Pay as you go per minute / GB / request</td><td>Monthly plan:<br>Basic: $0<br>Pro: $20<br>Pro Plus: $45</td></tr>
<tr><td>Extras</td><td>Gen 1 and Gen 2 backends deployed by the build</td><td>Managed Postgres + sign-in + Data API, canary rollouts, VPC access, managed firewall</td></tr></table>
<p>So our repo without <code>amplify.jsonc</code> is an Amplify Hosting app, and the first guide was the right one. An existing app like this keeps working. If you do migrate, the new version runs side by side with the old one, and the only downtime is when the custom domain moves over.</p>
<p>Some things can't move yet: wildcard subdomains, your own certificate, rewrites to external hosts, and Gen 1 backends. Apps that need them stay on Amplify Hosting. For a new app, evaluate the new Amplify first. The rest of this lesson is about the Amplify Hosting you'll meet in existing accounts, with notes where Gen 3 differs.</p>
<blockquote>⚠️ Production tip: a pull request or Stack Overflow answer that says "add a rewrite in the console" or "edit customHttp.yml" is about Amplify Hosting. In a Gen 3 app those don't exist; check which product the app is on before you follow it.</blockquote>
<p>Now that we know where we are, let's push a commit and see what happens to it.</p>`,
          `<p>השם הזה מכסה שלושה דברים שונים, אז קודם נעשה סדר. <strong>Amplify Gen 1 ו-Gen 2</strong> הם frameworks ל-<em>backend</em>. ב-Gen 2 כותבים את ה-backend בקוד TypeScript ומעלים אותו עם <code>ampx</code>. <strong>Amplify Hosting</strong> הוא שירות ה-hosting מבוסס ה-Git שרוב האפליקציות הקיימות רצות עליו. וב-2026 הוסיפה AWS מוצר חדש, <strong>AWS Amplify (Amplify Gen 3)</strong>. כל דף בתיעוד של Amplify Hosting נפתח היום בהמלצה להשתמש ב-Amplify החדש לאפליקציות חדשות.</p>
<p>הדרך המהירה להבדיל ביניהם היא קובץ ההגדרות ב-repo. השורה הראשונה מראה אותו, והשאר מראות כמה עוד דברים משתנים יחד איתו:</p>
<table><tr><th></th><th>Amplify Hosting</th><th>AWS Amplify (Gen 3)</th></tr>
<tr><td>הגדרות build</td><td><code>amplify.yml</code></td><td><code>amplify.jsonc</code> (עם build cache כברירת מחדל)</td></tr>
<tr><td>Redirects ו-SPA</td><td>עורך חוקים בקונסול (JSON)</td><td><code>routes</code> ו-<code>spa_fallback</code> בתוך <code>amplify.jsonc</code></td></tr>
<tr><td>Headers</td><td>קונסול או <code>customHttp.yml</code></td><td>בהגדרות ה-framework או ב-middleware</td></tr>
<tr><td>בקרת גישה</td><td>סיסמה משותפת לכל branch</td><td>Sign-in עם IAM Identity Center או OIDC</td></tr>
<tr><td>ספקי Git</td><td>GitHub, GitLab, Bitbucket, CodeCommit</td><td>GitHub ו-GitLab (לאחרים: deploy מה-CI שלך)</td></tr>
<tr><td>תמחור</td><td>לפי שימוש: דקות, GB, בקשות</td><td>תוכנית חודשית:<br>Basic: $0<br>Pro: $20<br>Pro Plus: $45</td></tr>
<tr><td>תוספות</td><td>ה-build מעלה backends של Gen 1 ו-Gen 2</td><td>Postgres מנוהל<br>Sign-in ו-Data API<br>Canary rollouts<br>גישה ל-VPC<br>Firewall מנוהל</td></tr></table>
<p>כלומר ה-repo שלנו, שאין בו <code>amplify.jsonc</code>, הוא אפליקציה של Amplify Hosting, והמדריך הראשון היה הנכון. אפליקציה קיימת כזו ממשיכה לעבוד. אם בכל זאת עושים מיגרציה, הגרסה החדשה רצה במקביל לישנה, וה-downtime היחיד הוא בזמן העברת הדומיין.</p>
<p>יש דברים שעוד לא יכולים לעבור: תת-דומיינים מסוג wildcard, תעודה משלך, rewrites ל-host חיצוני, ו-backends של Gen 1. אפליקציות שצריכות אותם נשארות ב-Amplify Hosting. לאפליקציה חדשה, בדוק קודם את Amplify החדש. שאר השיעור עוסק ב-Amplify Hosting שתפגוש בחשבונות קיימים, עם הערות היכן Gen 3 שונה.</p>
<blockquote>⚠️ טיפ לפרודקשן: PR או תשובה ב-Stack Overflow שאומרים "תוסיף rewrite בקונסול" או "תערוך את customHttp.yml" מדברים על Amplify Hosting. באפליקציית Gen 3 הדברים האלה לא קיימים, אז בדוק על איזה מוצר האפליקציה יושבת לפני שאתה מבצע.</blockquote>
<p>עכשיו, כשברור איפה אנחנו, נעשה push ל-commit ונראה מה קורה לו.</p>`
        )
      },
      {
        h: T("From a push to a URL: amplify.yml, branches and PR previews", "מ-push ל-URL: הקובץ amplify.yml, ה-branches וה-previews ל-PR"),
        body: T(
          `<p>In Amplify Hosting every connected branch is an environment of its own. It has its own URL (<code>https://BRANCH.APPID.amplifyapp.com</code>), its own overrides for environment variables, and an optional password. A push builds that branch by the instructions in <code>amplify.yml</code>, a file in the repo root that overrides the build settings in the console.</p>
<p>The file has two halves, one for the backend and one for the frontend. Find the line that says which folder is published:</p>
${AMP_YML}
<p>The backend is deployed first, with <code>ampx</code>, and then the frontend is built. <code>baseDirectory: dist</code> is the folder that goes live. The deploy is atomic: visitors get the new version only after every file is uploaded, so nobody sees half of it. The <code>cache</code> part keeps downloaded packages for the next build.</p>
<p>A few options you'll meet sooner or later:</p>
<ul><li><strong>Phases</strong>: <code>preBuild</code>, <code>build</code> and <code>postBuild</code>, for <code>backend</code>, <code>frontend</code> and <code>test</code>. Built-in variables include <code>$AWS_APP_ID</code>, <code>$AWS_BRANCH</code> and <code>$AWS_PULL_REQUEST_ID</code>.</li>
<li><strong>Monorepo</strong>: an <code>applications:</code> list with <code>appRoot: apps/web</code> per app, or the <code>AMPLIFY_MONOREPO_APP_ROOT</code> variable.</li>
<li><strong>Branch auto-detection</strong>: connect branches by a pattern (<code>feature/*</code>), and with a Route 53 domain get a subdomain for each branch automatically.</li></ul>
<p><strong>PR previews</strong> are the same idea for a branch that isn't merged yet. You enable them per target branch (Hosting, Previews), and then every PR to it gets its own URL and a link in the GitHub PR, and is deleted when the PR closes. In a full-stack app you also choose what the preview talks to: a new temporary backend per PR (private repos only), or an existing backend shared by all PRs. Every open PR counts against the quota of <strong>50 branches per app</strong>.</p>
<blockquote>⚠️ Production tip: for <strong>public repos</strong>, Amplify refuses PR previews on apps that need an IAM service role (apps with backends and SSR apps on <code>WEB_COMPUTE</code>), so strangers can't run code with your role. If you do run previews with an SSR compute role, attach the role per branch, not app-wide, and point "all PRs to an existing environment" only at a staging backend.</blockquote>
<p>The files are live. Now a browser asks for one of them, and we get to the icon that came back as HTML.</p>`,
          `<p>ב-Amplify Hosting כל branch מחובר הוא סביבה בפני עצמה. יש לו כתובת משלו (<code>https://BRANCH.APPID.amplifyapp.com</code>), דריסות משלו למשתני סביבה, וסיסמה אופציונלית. Push בונה את ה-branch הזה לפי ההוראות שב-<code>amplify.yml</code>, קובץ בשורש ה-repo שגובר על הגדרות ה-build בקונסול.</p>
<p>בקובץ יש שני חצאים, אחד ל-backend ואחד ל-frontend. מצא את השורה שקובעת איזו תיקייה מתפרסמת:</p>
${AMP_YML}
<p>קודם עולה ה-backend, עם <code>ampx</code>, ואחר כך נבנה ה-frontend. השורה <code>baseDirectory: dist</code> היא התיקייה שעולה לאוויר. ה-deploy הוא אטומי: המבקרים מקבלים את הגרסה החדשה רק אחרי שכל הקבצים הועלו, כך שאף אחד לא רואה חצי ממנה. החלק של <code>cache</code> שומר את החבילות שהורדו בשביל ה-build הבא.</p>
<p>כמה אפשרויות שתפגוש במוקדם או במאוחר:</p>
<ul><li><strong>שלבים</strong>: <code>preBuild</code>, <code>build</code> ו-<code>postBuild</code>, עבור <code>backend</code>, <code>frontend</code> ו-<code>test</code>. בין המשתנים המובנים: <code>$AWS_APP_ID</code>, <code>$AWS_BRANCH</code> ו-<code>$AWS_PULL_REQUEST_ID</code>.</li>
<li><strong>Monorepo</strong>: רשימת <code>applications:</code> עם <code>appRoot: apps/web</code> לכל אפליקציה, או המשתנה <code>AMPLIFY_MONOREPO_APP_ROOT</code>.</li>
<li><strong>זיהוי branches אוטומטי</strong>: מחברים branches לפי תבנית (<code>feature/*</code>), ועם דומיין ב-Route 53 מקבלים אוטומטית תת-דומיין לכל branch.</li></ul>
<p><strong>Previews ל-PR</strong> הם אותו רעיון, ל-branch שעוד לא עבר merge. מפעילים אותם לכל branch יעד בנפרד (תחת Hosting, ב-Previews), ומאז כל PR אליו מקבל כתובת משלו ולינק בתוך ה-PR ב-GitHub, ונמחק כשה-PR נסגר. באפליקציה full-stack בוחרים גם עם מה ה-preview מדבר: backend זמני חדש לכל PR (רק ב-repos פרטיים), או backend קיים שמשותף לכל ה-PR-ים. כל PR פתוח נספר במכסה של <strong>50 branches לאפליקציה</strong>.</p>
<blockquote>⚠️ טיפ לפרודקשן: ב-<strong>repos ציבוריים</strong>, Amplify מסרב להפעיל previews ל-PR באפליקציות שצריכות IAM service role (אפליקציות עם backend ואפליקציות SSR על <code>WEB_COMPUTE</code>), כדי שזרים לא יריצו קוד עם ה-role שלך. אם אתה כן מריץ previews עם compute role ל-SSR, חבר את ה-role לכל branch בנפרד ולא לכל האפליקציה, ותפנה "את כל ה-PR-ים ל-environment קיים" רק ל-backend של staging.</blockquote>
<p>הקבצים באוויר. עכשיו דפדפן מבקש אחד מהם, ואנחנו מגיעים לאייקון שחזר כ-HTML.</p>`
        )
      },
      {
        h: T("The routing rules, and the regex that ate the icon", "חוקי הניתוב, וה-regex שבלע את האייקון"),
        body: T(
          `<p>Amplify Hosting keeps one ordered list of rules per app. You edit it in the console (Hosting, Rewrites and redirects) or with <code>aws amplify update-app --custom-rules</code>. The rules are applied <strong>top down</strong>, and each has a <code>source</code>, a <code>target</code>, a <code>status</code> and an optional <code>condition</code> by country. Skim the first four, and then stop at the long one at the end:</p>
${AMP_RULES}
<p>The <code>status</code> decides what kind of rule it is:</p>
<table><tr><th>Status</th><th>Effect</th></tr>
<tr><td><code>301</code> / <code>302</code></td><td>Redirect; query strings are forwarded unless the source or target pins one</td></tr>
<tr><td><code>200</code></td><td>Rewrite: serve the target, keep the URL. A full <code>https://</code> target is a reverse proxy (HTTPS only)</td></tr>
<tr><td><code>404</code></td><td>Serve the target page with a 404 status for paths that don't exist</td></tr></table>
<p>The last rule is the <strong>SPA rule</strong>, which serves <code>index.html</code> for paths that exist only in the JavaScript. Why isn't it simply <code>/&lt;*&gt; → /index.html 200</code>? Because that would rewrite your JS, CSS and images too. The fix in the docs is a regex as the source, wrapped in <code>&lt;/ ... /&gt;</code>. It matches a path with no dot, or a path whose extension is <em>not</em> in the list of assets.</p>
<p>Read that list again: <code>avif</code> isn't in it. So <code>/icons/logo.avif</code> looks like a page, and the visitor gets <code>index.html</code>. That's our bug, and the fix is one word. Add every extension you ship (<code>avif</code>, <code>webmanifest</code>, <code>mp4</code>...), and keep this rule <strong>last</strong>, so that the specific rules above it win.</p>
<p>The rule engine has a few more limits. <code>&lt;*&gt;</code> may appear once, and only at the end of the source. Placeholders like <code>&lt;year&gt;</code> carry a path segment from source to target. And a source that is a domain (<code>https://example.com</code>) can't include a path; such a rule is ignored without an error.</p>
<blockquote>💡 Real world: in the new Amplify (Gen 3) this whole list becomes <code>"spa_fallback": "/index.html"</code> plus a <code>routes</code> map in <code>amplify.jsonc</code>, and rewrites to external hosts are not supported. Export your rule list before migrating.</blockquote>
<p>Every request now gets the right file. What about the things around the file: headers, access, and a server when the page needs one?</p>`,
          `<p>ב-Amplify Hosting יש רשימה מסודרת אחת של חוקים לכל אפליקציה. עורכים אותה בקונסול (תחת Hosting, ב-Rewrites and redirects) או עם <code>aws amplify update-app --custom-rules</code>. החוקים מופעלים <strong>מלמעלה למטה</strong>, ולכל אחד יש <code>source</code>, <code>target</code>, <code>status</code> ו-<code>condition</code> אופציונלי לפי מדינה. עבור מהר על ארבעת הראשונים, ועצור בחוק הארוך שבסוף:</p>
${AMP_RULES}
<p>ה-<code>status</code> קובע איזה סוג של חוק זה:</p>
<table><tr><th>Status</th><th>מה קורה</th></tr>
<tr><td><code>301</code> או <code>302</code></td><td>Redirect. ה-query string מועבר, אלא אם ה-source או ה-target קובעים אחד</td></tr>
<tr><td><code>200</code></td><td>Rewrite: מגישים את ה-target ומשאירים את ה-URL. target מלא עם <code>https://</code> הוא reverse proxy (רק HTTPS)</td></tr>
<tr><td><code>404</code></td><td>מגישים את דף ה-target עם סטטוס 404 לנתיבים שלא קיימים</td></tr></table>
<p>החוק האחרון הוא <strong>החוק של ה-SPA</strong>, שמגיש את <code>index.html</code> לנתיבים שקיימים רק בתוך ה-JavaScript. למה הוא לא פשוט <code>/&lt;*&gt; → /index.html 200</code>? כי חוק כזה היה עושה rewrite גם לקבצי JS, CSS ותמונות. הפתרון בתיעוד הוא source מסוג regex, עטוף ב-<code>&lt;/ ... /&gt;</code>. הוא תופס נתיב בלי נקודה, או נתיב שהסיומת שלו <em>לא</em> נמצאת ברשימת ה-assets.</p>
<p>קרא שוב את הרשימה: <code>avif</code> לא נמצא בה. לכן <code>/icons/logo.avif</code> נראה כמו דף, והמבקר מקבל את <code>index.html</code>. זה הבאג שלנו, והתיקון הוא מילה אחת. הוסף כל סיומת שאתה מעלה (<code>avif</code>, <code>webmanifest</code>, <code>mp4</code>...), והשאר את החוק הזה <strong>אחרון</strong>, כדי שהחוקים הספציפיים שמעליו ינצחו.</p>
<p>למנוע החוקים יש עוד כמה מגבלות. <code>&lt;*&gt;</code> יכול להופיע פעם אחת, ורק בסוף ה-source. placeholders כמו <code>&lt;year&gt;</code> מעבירים חלק מהנתיב מה-source ל-target. ו-source שהוא דומיין (<code>https://example.com</code>) לא יכול לכלול נתיב: מתעלמים מחוק כזה, בלי שום שגיאה.</p>
<blockquote>💡 מהשטח: ב-Amplify החדש (Gen 3) כל הרשימה הזו הופכת ל-<code>"spa_fallback": "/index.html"</code> ולמפה של <code>routes</code> בתוך <code>amplify.jsonc</code>, ו-rewrites ל-host חיצוני לא נתמכים. ייצא את רשימת החוקים שלך לפני מיגרציה.</blockquote>
<p>עכשיו כל בקשה מקבלת את הקובץ הנכון. ומה עם מה שמסביב לקובץ: headers, גישה, ושרת כשהדף צריך אחד?</p>`
        )
      },
      {
        h: T("Around the files: headers, passwords, SSR and alarms", "מסביב לקבצים: headers, סיסמאות, SSR והתראות"),
        body: T(
          `<p>Your own response headers go in <code>customHttp.yml</code> at the repo root, or in the console. They once lived inside <code>amplify.yml</code>, and AWS asks you to move them out. The file is a list of path patterns, each with its headers:</p>
${AMP_HDR}
<p>The first pattern puts security headers on everything. The second tells browsers to keep hashed assets for a year.</p>
<p>To keep a branch away from the public, use <strong>access control</strong> (Hosting, Access control): a username and password for all branches, or for one branch, which wins over the global setting. This is HTTP Basic auth. Failed attempts are throttled, and in an SSR app you must redeploy after you change it. It's good enough to hide <code>staging</code> from crawlers, but it isn't an identity system: everyone shares one secret, and there is no audit per user.</p>
<p>Some apps also need a server to render pages. Next.js (12 to 15 on Amplify Hosting) and Nuxt deploy to a platform called <code>WEB_COMPUTE</code>, while Astro and SvelteKit need community adapters. The server code reaches AWS services through an <strong>SSR compute role</strong>, which you should attach per branch. Its runtime logs go to CloudWatch Logs (Monitoring, Hosting compute logs).</p>
<p>For <strong>monitoring</strong> you get free CloudWatch metrics in the <code>AWS/AmplifyHosting</code> namespace, at 1-minute resolution: <code>Requests</code>, <code>BytesDownloaded</code>, <code>BytesUploaded</code>, <code>4xxErrors</code>, <code>5xxErrors</code>, <code>Latency</code> (time to first byte) and <code>TokensConsumed</code>. Access logs are available on demand, and API calls are in CloudTrail. You can create alarms in the Amplify console through SNS, or from the command line. This one watches server errors:</p>
<pre>aws cloudwatch put-metric-alarm --alarm-name amplify-5xx \\
  --namespace AWS/AmplifyHosting --metric-name 5xxErrors \\
  --dimensions Name=App,Value=d1a2b3c4e5f6 --statistic Sum --period 300 \\
  --evaluation-periods 2 --threshold 20 --comparison-operator GreaterThanThreshold \\
  --alarm-actions arn:aws:sns:eu-west-1:111122223333:oncall</pre>
<p>It fires when there are more than 20 errors in a 5-minute period, twice in a row, and notifies the on-call topic. One thing remains before you can answer the "should we stay?" question: what all this costs.</p>`,
          `<p>את ה-response headers שלך שמים ב-<code>customHttp.yml</code> בשורש ה-repo, או בקונסול. פעם הם ישבו בתוך <code>amplify.yml</code>, ו-AWS מבקשים להוציא אותם משם. הקובץ הוא רשימה של תבניות נתיב, ולכל תבנית ה-headers שלה:</p>
${AMP_HDR}
<p>התבנית הראשונה שמה security headers על הכול. השנייה אומרת לדפדפנים לשמור assets עם hash במשך שנה.</p>
<p>כדי להרחיק branch מעיני הציבור יש <strong>בקרת גישה</strong> (תחת Hosting, ב-Access control): שם משתמש וסיסמה לכל ה-branches, או ל-branch אחד, וההגדרה של ה-branch גוברת על הגלובלית. זה HTTP Basic auth. ניסיונות כושלים מוגבלים בקצב, ובאפליקציית SSR צריך deploy מחדש אחרי שינוי. זה מספיק טוב כדי להסתיר את <code>staging</code> מסורקים, אבל זו לא מערכת זהויות: כולם חולקים secret אחד, ואין audit לכל משתמש.</p>
<p>יש אפליקציות שצריכות גם שרת שבונה את הדפים. Next.js (גרסאות 12 עד 15 ב-Amplify Hosting) ו-Nuxt עולים לפלטפורמה שנקראת <code>WEB_COMPUTE</code>, ול-Astro ול-SvelteKit צריך adapters של הקהילה. קוד השרת ניגש לשירותי AWS דרך <strong>SSR compute role</strong>, שעדיף לחבר לכל branch בנפרד. הלוגים של זמן הריצה הולכים ל-CloudWatch Logs (תחת Monitoring, ב-Hosting compute logs).</p>
<p>בשביל <strong>ניטור</strong> מקבלים בחינם מטריקות CloudWatch ב-namespace שנקרא <code>AWS/AmplifyHosting</code>, ברזולוציה של דקה: <code>Requests</code>, <code>BytesDownloaded</code>, <code>BytesUploaded</code>, <code>4xxErrors</code>, <code>5xxErrors</code>, <code>Latency</code> (זמן עד ה-byte הראשון) ו-<code>TokensConsumed</code>. יש access logs לפי דרישה, וקריאות ה-API נמצאות ב-CloudTrail. התראות יוצרים בקונסול של Amplify דרך SNS, או משורת הפקודה. ההתראה הזו עוקבת אחרי שגיאות שרת:</p>
<pre>aws cloudwatch put-metric-alarm --alarm-name amplify-5xx \\
  --namespace AWS/AmplifyHosting --metric-name 5xxErrors \\
  --dimensions Name=App,Value=d1a2b3c4e5f6 --statistic Sum --period 300 \\
  --evaluation-periods 2 --threshold 20 --comparison-operator GreaterThanThreshold \\
  --alarm-actions arn:aws:sns:eu-west-1:111122223333:oncall</pre>
<p>היא נדלקת כשיש יותר מ-20 שגיאות בחלון של 5 דקות, פעמיים ברצף, ומודיעה ל-topic של ה-on-call. נשאר דבר אחד לפני שאפשר לענות על השאלה "להישאר?": כמה כל זה עולה.</p>`
        )
      },
      {
        h: T("Stay, or build it yourself? The bill and the trade-off", "להישאר, או לבנות לבד? החשבון והפשרה"),
        body: T(
          `<p>Amplify Hosting charges for each step a push and a visitor go through. These are the pay-as-you-go prices (check the pricing page before you decide). Compare the "Data transfer out" row with the rest:</p>
<table><tr><th>Amplify Hosting (pay as you go, check the pricing page)</th><th>Price</th></tr>
<tr><td>Build minutes, Standard instance (8 GB, 4 vCPU)</td><td>$0.01/min (Large $0.025, XLarge $0.10)</td></tr>
<tr><td>Storage on the CDN</td><td>$0.023 per GB-month, until the app is deleted</td></tr>
<tr><td>Data transfer out</td><td>$0.15 per GB served</td></tr>
<tr><td>SSR requests / duration</td><td>$0.30 per million / $0.20 per GB-hour</td></tr>
<tr><td>WAF integration</td><td>$15 per app per month + AWS WAF costs</td></tr></table>
<p>For the first 12 months there is a free tier: 1,000 build minutes, 5 GB stored, 15 GB served, 500,000 SSR requests and 100 GB-hours per month. Two costs grow quietly. <strong>Storage keeps growing</strong> with every deploy of every branch. And build minutes add up: a 10-minute build on 40 PRs a day is 12,000 minutes a month.</p>
<p>The new Amplify has a different shape. Its Basic plan ($0) <em>stops serving</em> the site past 100 GB or 1 million CDN requests in a month, and data transfer has no overage charge on any plan.</p>
<p>So when do you stay, and when do you build your own? Read each row as one question about your team:</p>
<table><tr><th>Pick Amplify Hosting when</th><th>Build S3 + CloudFront when</th></tr>
<tr><td>You want Git push to URL, per-branch environments and PR previews without writing pipelines</td><td>You need full control: cache policies, multiple origins, Lambda@Edge, WAF rules, OAC to a private bucket</td></tr>
<tr><td>A Next.js SSR app inside your AWS account</td><td>Everything must be in Terraform/CloudFormation with the rest of your infra</td></tr>
<tr><td>A small team, no dedicated platform engineer</td><td>Huge traffic: CloudFront pricing tiers, savings bundles and caching control beat a flat $0.15/GB</td></tr></table>
<blockquote>💡 Real world: Amplify Hosting is CloudFront under the hood that you can't touch. Teams usually start there and move to the build-your-own stack (<a href="#/lesson/s3-cloudfront-static-site">S3 + CloudFront the production way</a>) when they need one CloudFront feature Amplify doesn't expose.</blockquote>
<p>Back to your first day. The missing file told you which product you're on, the regex explained the icon, and the fix was adding <code>avif</code> to a list. Keep the order in mind: <code>amplify.yml</code> builds, the rules are read from the top, and the SPA rule goes last. To see how the other hosts solve the same problems, continue to <a href="#/lesson/static-platforms-compare">the comparison of static platforms</a>.</p>`,
          `<p>Amplify Hosting גובה על כל צעד שעוברים push ומבקר. אלה המחירים לפי שימוש (בדוק בדף התמחור לפני שאתה מחליט). השווה את השורה של התעבורה היוצאת לשאר השורות:</p>
<table><tr><th>Amplify Hosting (לפי שימוש, בדוק בדף התמחור)</th><th>מחיר</th></tr>
<tr><td>דקות build, מכונת Standard (8 GB, 4 vCPU)</td><td>$0.01 לדקה (Large ב-$0.025, XLarge ב-$0.10)</td></tr>
<tr><td>אחסון ב-CDN</td><td>$0.023 ל-GB לחודש, עד שמוחקים את האפליקציה</td></tr>
<tr><td>תעבורה יוצאת</td><td>$0.15 לכל GB שמוגש</td></tr>
<tr><td>בקשות SSR ומשך שלהן</td><td>$0.30 למיליון, ו-$0.20 ל-GB-hour</td></tr>
<tr><td>אינטגרציה עם WAF</td><td>$15 לאפליקציה לחודש, ועוד עלויות AWS WAF</td></tr></table>
<p>ב-12 החודשים הראשונים יש free tier: 1,000 דקות build, 5 GB באחסון, 15 GB שמוגשים, 500,000 בקשות SSR ו-100 GB-hours בחודש. שתי עלויות גדלות בשקט. <strong>האחסון ממשיך לגדול</strong> עם כל deploy של כל branch. וגם דקות ה-build מצטברות: build של 10 דקות על 40 PR-ים ביום זה 12,000 דקות בחודש.</p>
<p>ל-Amplify החדש יש מבנה אחר. תוכנית Basic שלו (ב-$0) <em>מפסיקה להגיש</em> את האתר מעל 100 GB או מיליון בקשות CDN בחודש, ועל תעבורה אין חיוב חריגה באף תוכנית.</p>
<p>אז מתי נשארים, ומתי בונים לבד? קרא כל שורה כשאלה אחת על הצוות שלך:</p>
<table><tr><th>בחר Amplify Hosting כש</th><th>בנה S3 ו-CloudFront כש</th></tr>
<tr><td>אתה רוצה מ-push ב-Git ישר ל-URL, סביבות לכל branch ו-previews ל-PR, בלי לכתוב pipelines</td><td>אתה צריך שליטה מלאה: cache policies, כמה origins, Lambda@Edge, חוקי WAF, OAC ל-bucket פרטי</td></tr>
<tr><td>אפליקציית Next.js עם SSR בתוך חשבון ה-AWS שלך</td><td>הכל חייב להיות ב-Terraform או ב-CloudFormation יחד עם שאר התשתית</td></tr>
<tr><td>צוות קטן בלי platform engineer ייעודי</td><td>תעבורה עצומה: מדרגות המחיר של CloudFront, חבילות חיסכון ושליטה ב-cache מנצחים $0.15 קבוע ל-GB</td></tr></table>
<blockquote>💡 מהשטח: Amplify Hosting הוא CloudFront מתחת למכסה שאי אפשר לגעת בו. צוותים מתחילים שם בדרך כלל, ועוברים ל-stack שבונים לבד (<a href="#/lesson/s3-cloudfront-static-site">S3 ו-CloudFront כמו בפרודקשן</a>) ביום שהם צריכים פיצ'ר אחד של CloudFront ש-Amplify לא חושף.</blockquote>
<p>ובחזרה ליום הראשון שלך. הקובץ שחסר גילה על איזה מוצר אתה נמצא, ה-regex הסביר את האייקון, והתיקון היה להוסיף <code>avif</code> לרשימה. זכור את הסדר: <code>amplify.yml</code> בונה, החוקים נקראים מלמעלה, והחוק של ה-SPA נמצא אחרון. כדי לראות איך hosts אחרים פותרים את אותן בעיות, המשך אל <a href="#/lesson/static-platforms-compare">ההשוואה בין פלטפורמות סטטיות</a>.</p>`
        )
      }
    ],
    diagram: "git push (branch) -> Amplify Hosting build (amplify.yml: backend ampx -> frontend build -> artifacts)\n                 -> atomic deploy -> CDN (CloudFront, managed)\n                        |\n   https://main.APPID.amplifyapp.com   https://dev.APPID.amplifyapp.com (password)\n   PR #42 -> preview URL, deleted on close (counts toward 50 branches/app)\n\nrequest -> rewrite/redirect rules (top down; SPA regex LAST) -> static file | WEB_COMPUTE (SSR, compute role)\n        -> customHttp.yml headers -> viewer",
    handsOn: [
      { cmd: "aws amplify list-apps --query 'apps[].{name:name,id:appId,platform:platform,domain:defaultDomain}' --output table", what: T("List Amplify Hosting apps with their platform (WEB = static, WEB_COMPUTE = SSR) and default domain.", "לראות את אפליקציות Amplify Hosting עם הפלטפורמה שלהן (WEB = סטטי, WEB_COMPUTE = SSR) והדומיין ברירת המחדל.") },
      { cmd: "aws amplify get-app --app-id d1a2b3c4e5f6 --query 'app.customRules' > rules.json", what: T("Export the redirect/rewrite rules to a file you can review in Git (and later re-apply or migrate).", "לייצא את חוקי ה-redirect וה-rewrite לקובץ שאפשר לבדוק ב-Git (ואחר כך להחיל שוב או להעביר).") },
      { cmd: "aws amplify update-app --app-id d1a2b3c4e5f6 --custom-rules file://rules.json", what: T("Apply the reviewed rules from the file instead of clicking in the console.", "להחיל את החוקים שנבדקו מתוך הקובץ במקום ללחוץ בקונסול.") },
      { cmd: "for p in /settings/billing /assets/app.js /icons/logo.avif; do curl -s -o /dev/null -w \"%{http_code} %{content_type} $p\\n\" https://main.d1a2b3c4e5f6.amplifyapp.com$p; done", what: T("Prove the SPA regex: deep links return text/html, while every asset type (including newer ones like .avif) keeps its real content type.", "להוכיח שה-regex של ה-SPA עובד: deep links מחזירים text/html, וכל סוג asset (כולל סוגים חדשים כמו avif) שומר על ה-content type האמיתי שלו.") },
      { cmd: "aws amplify start-job --app-id d1a2b3c4e5f6 --branch-name main --job-type RELEASE", what: T("Trigger a new build and deploy of a branch from the CLI (for example after changing environment variables).", "להפעיל build ו-deploy חדשים ל-branch מה-CLI (למשל אחרי שינוי של משתני סביבה).") }
    ],
    mnemonic: T(
      "yml builds, rules read top-down, the SPA regex goes last, customHttp for headers, password is not identity. New app? Look at the new Amplify first.",
      "yml בונה, החוקים נקראים מלמעלה למטה, ה-regex של ה-SPA אחרון, customHttp ל-headers, סיסמה זה לא זהות. אפליקציה חדשה? קודם תסתכל על Amplify החדש."
    ),
    pitfalls: [
      T("Using '/<*> -> /index.html 200' as the SPA rule: every JS, CSS and image request returns index.html and the app shows a blank page with MIME-type errors. Use the documented regex and keep it last.",
        "להשתמש ב-'/<*> -> /index.html 200' כחוק ה-SPA: כל בקשה ל-JS, ל-CSS ולתמונות מחזירה את index.html, והאפליקציה מציגה דף ריק עם שגיאות MIME type. משתמשים ב-regex מהתיעוד ומשאירים אותו אחרון."),
      T("Shipping a new asset type (.avif, .webmanifest, .mp4) that is not in the regex's extension list: those requests are rewritten to index.html and fail silently.",
        "להעלות סוג asset חדש (avif, webmanifest, mp4) שלא נמצא ברשימת הסיומות של ה-regex: הבקשות האלה עוברות rewrite ל-index.html ונכשלות בשקט."),
      T("Leaving PR previews open: each counts toward 50 branches per app, each adds build minutes and stored GB, and on full-stack apps each may create a backend.",
        "להשאיר previews של PR פתוחים: כל אחד נספר במכסה של 50 branches לאפליקציה, כל אחד מוסיף דקות build ו-GB באחסון, ובאפליקציות full-stack כל אחד עלול ליצור backend."),
      T("Following a guide for the wrong Amplify: customHttp.yml and console rewrites are Amplify Hosting; amplify.jsonc routes are the new Amplify (Gen 3). Check the product before you change config.",
        "לעבוד לפי מדריך של ה-Amplify הלא נכון: customHttp.yml ו-rewrites בקונסול שייכים ל-Amplify Hosting, ו-routes ב-amplify.jsonc שייכים ל-Amplify החדש (Gen 3). בדוק את המוצר לפני שאתה משנה הגדרות.")
    ],
    interview: [
      { q: T("A React SPA on Amplify Hosting shows a blank page; the console says 'Expected a JavaScript module script but the server responded with a MIME type of text/html'. What happened?", "SPA של React ב-Amplify Hosting מציג דף ריק, וה-console אומר שהשרת החזיר MIME type של text/html במקום סקריפט JavaScript. מה קרה?"),
        a: T("A rewrite rule is sending asset requests to index.html: usually a '/<*> -> /index.html 200' rule, or the SPA regex placed above more specific rules, or an asset extension missing from the regex. Fix: use the documented regex that excludes asset extensions, add any missing extensions, keep it last, and verify with curl that /assets/*.js returns application/javascript.",
             "חוק rewrite שולח בקשות של assets ל-index.html: בדרך כלל חוק של '/<*> -> /index.html 200', או ה-regex של ה-SPA שיושב מעל חוקים ספציפיים יותר, או סיומת של asset שחסרה ב-regex. התיקון: להשתמש ב-regex מהתיעוד שמחריג סיומות של assets, להוסיף סיומות חסרות, לשים אותו אחרון, ולוודא עם curl ש-/assets/*.js מחזיר application/javascript.") },
      { q: T("Amplify Hosting or S3 + CloudFront for a company's main web app on AWS?", "Amplify Hosting או S3 ו-CloudFront לאפליקציית ה-web הראשית של חברה ב-AWS?"),
        a: T("Amplify Hosting if the team wants Git-to-URL, branch environments, PR previews and managed SSR with minimal ops, and the defaults fit. S3 + CloudFront (in Terraform) if you need custom cache policies, several origins, edge functions, WAF rules, private-bucket OAC, everything in IaC, or better unit costs at high volume. And in late 2026, for a new app also evaluate the new AWS Amplify (Gen 3), which AWS now recommends over Amplify Hosting.",
             "Amplify Hosting אם הצוות רוצה מ-Git ישר ל-URL, סביבות ל-branches, previews ל-PR ו-SSR מנוהל עם מינימום תפעול, וברירות המחדל מתאימות. S3 ו-CloudFront (ב-Terraform) אם צריך cache policies משלך, כמה origins, פונקציות ב-edge, חוקי WAF, OAC ל-bucket פרטי, הכל ב-IaC, או מחיר ליחידה טוב יותר בנפח גבוה. ובסוף 2026, לאפליקציה חדשה כדאי לבדוק גם את AWS Amplify החדש (Gen 3), ש-AWS ממליצה עליו היום במקום Amplify Hosting.") }
    ],
    quiz: [
      { q: T("In what order does Amplify Hosting apply redirect and rewrite rules?", "באיזה סדר Amplify Hosting מפעיל חוקי redirect ו-rewrite?"),
        options: [T("Most specific first, automatically", "הכי ספציפי קודם, אוטומטית"), T("Redirects before rewrites, regardless of position", "Redirects לפני rewrites, בלי קשר למיקום"), T("Top down, in the order of the list", "מלמעלה למטה, לפי סדר הרשימה"), T("Bottom up", "מלמטה למעלה")],
        answer: 2,
        explain: T("Rules apply from the top of the list down, so put specific rules first and the SPA catch-all last.", "החוקים מופעלים מראש הרשימה כלפי מטה, אז שמים חוקים ספציפיים קודם ואת ה-catch-all של ה-SPA בסוף.") },
      { q: T("Why does the documented Amplify SPA rule use a regex instead of '/<*>'?", "למה חוק ה-SPA שבתיעוד של Amplify משתמש ב-regex ולא ב-'/<*>'?"),
        options: [T("So that requests for files with asset extensions (js, css, png...) are not rewritten to index.html", "כדי שבקשות לקבצים עם סיומות של assets (js, css, png...) לא יעברו rewrite ל-index.html"), T("Because '<*>' is not supported", "כי '<*>' לא נתמך"), T("To make redirects permanent", "כדי שה-redirects יהיו קבועים"), T("To forward query strings", "כדי להעביר query strings")],
        answer: 0,
        explain: T("The regex matches paths with no extension or with an extension not in the asset list; everything else is served as the real file.", "ה-regex תופס נתיבים בלי סיומת או עם סיומת שלא ברשימת ה-assets. כל השאר מוגש כקובץ האמיתי.") },
      { q: T("Your repo is public and the app has an SSR (WEB_COMPUTE) backend role. What happens when you try to enable PR previews?", "ה-repo שלך ציבורי ולאפליקציה יש role של SSR (WEB_COMPUTE). מה קורה כשאתה מנסה להפעיל previews ל-PR?"),
        options: [T("They work, with a warning", "הם עובדים, עם אזהרה"), T("Amplify doesn't allow it, so outside PRs can't run code with your IAM role", "Amplify לא מרשה, כדי ש-PR-ים מבחוץ לא יריצו קוד עם ה-IAM role שלך"), T("They work only with password protection", "הם עובדים רק עם הגנת סיסמה"), T("They work but without SSR", "הם עובדים, אבל בלי SSR")],
        answer: 1,
        explain: T("For public repos, previews are only allowed on apps that don't need an IAM service role; backends and WEB_COMPUTE apps need one.", "ב-repos ציבוריים, previews מותרים רק באפליקציות שלא צריכות IAM service role, ואפליקציות עם backend או WEB_COMPUTE צריכות אחד.") },
      { q: T("Where do custom response headers go for an Amplify Hosting app today?", "איפה שמים היום response headers משלך באפליקציה של Amplify Hosting?"),
        options: [T("In amplify.yml under customHeaders", "ב-amplify.yml תחת customHeaders"), T("In a _headers file in the build output", "בקובץ _headers בתוך פלט ה-build"), T("Only in a CloudFront response headers policy you create", "רק ב-response headers policy של CloudFront שאתה יוצר"), T("In customHttp.yml at the repo root, or in the console", "ב-customHttp.yml בשורש ה-repo, או בקונסול")],
        answer: 3,
        explain: T("Headers in amplify.yml are the old way; AWS asks you to migrate them to customHttp.yml or the console. You can't reach the underlying CloudFront distribution.", "Headers בתוך amplify.yml הם הדרך הישנה, ו-AWS מבקשים להעביר אותם ל-customHttp.yml או לקונסול. ל-distribution של CloudFront שמתחת אין לך גישה.") }
    ],
    related: ["static-platforms-compare", "s3-cloudfront-static-site", "static-site-hosting", "netlify-deep", "vercel-deep", "azure-static-web-apps-deep", "firebase-hosting-deep", "cdn-production", "cicd-platforms-compare"]
  });

  // ------------------------------------------------------------------ 3. GitLab Pages in depth
  INFRA.lessons.push({
    id: "gitlab-pages-deep",
    track: "cloud",
    order: 171,
    icon: "🦊",
    level: 2,
    minutes: 14,
    title: T("GitLab Pages in depth: the pages job, custom domains and Let's Encrypt, access control, parallel deployments, _redirects, self-managed",
             "GitLab Pages לעומק: ה-job של Pages, דומיינים ו-Let's Encrypt, בקרת גישה, previews עם parallel deployments, הפניות והתקנה self-managed"),
    tldr: T(
      "GitLab Pages publishes the artifact of a CI job: mark any job with pages: true (folder public/) or pages.publish: dist, and the content goes live at namespace.gitlab.io/project or, by default for new projects, a unique domain like project-123456.gitlab.io. Custom domains need a TXT verification record and can get automatic Let's Encrypt certificates. Unlike GitHub Pages, Pages access control can restrict a site to project members on every tier, _redirects supports 301/302 and 200 rewrites (up to 1,000 rules), and Premium adds parallel deployments: pages.path_prefix gives each MR its own preview path that expires after 24 hours by default. There is no per-project custom header file.",
      "GitLab Pages מפרסם את ה-artifact של job ב-CI: מסמנים job כלשהו במילת המפתח pages (ברירת המחדל מפרסמת את התיקייה public, ואפשר לבחור תיקייה אחרת עם publish), והתוכן עולה לאוויר ב-namespace.gitlab.io/project, או (כברירת מחדל בפרויקטים חדשים) בדומיין ייחודי כמו project-123456.gitlab.io. דומיין משלך צריך רשומת TXT לאימות, ויכול לקבל תעודות Let's Encrypt אוטומטיות. בניגוד ל-GitHub Pages, בקרת הגישה של Pages יכולה להגביל אתר לחברי הפרויקט בכל tier. קובץ _redirects תומך ב-301, ב-302 וב-rewrites עם 200 (עד 1,000 חוקים). וב-Premium יש parallel deployments, שבהם מילת המפתח path_prefix נותנת לכל MR נתיב preview משלו שפג אחרי 24 שעות כברירת מחדל. אין קובץ headers משלך ברמת הפרויקט."
    ),
    intro: {
      en: `<p>Your team keeps its runbooks as Markdown files in a GitLab repo, and nobody reads them there. You want a small site for them: rebuilt on every merge, visible only to the team, with no new server and no new vendor. GitLab already has a feature for this, called Pages.</p>
<p>So you copy an example from the internet, the pipeline turns green, and the site shows a 404. The example was written for an older version, where the name of the job mattered and the folder had to be called <code>public</code>.</p>
<p>We'll get that site live with today's syntax, give it a domain, close it to outsiders, and add a preview for every merge request. The last section covers running Pages on your own GitLab server and how it compares with GitHub Pages, so you'll also know when to choose something else.</p>`,
      he: `<p>הצוות שלך שומר את ה-runbooks כקבצי Markdown ב-repo של GitLab, ואף אחד לא קורא אותם שם. אתה רוצה בשבילם אתר קטן: כזה שנבנה מחדש בכל merge, שרק הצוות רואה, בלי שרת חדש ובלי ספק חדש. ל-GitLab כבר יש פיצ'ר לזה, והוא נקרא Pages.</p>
<p>אז אתה מעתיק דוגמה מהאינטרנט, ה-pipeline נהיה ירוק, והאתר מחזיר 404. הדוגמה נכתבה לגרסה ישנה יותר, שבה שם ה-job היה חשוב והתיקייה הייתה חייבת להיקרא <code>public</code>.</p>
<p>נעלה את האתר הזה לאוויר עם התחביר של היום, ניתן לו דומיין, נסגור אותו לאנשים מבחוץ, ונוסיף preview לכל merge request. החלק האחרון עוסק בהרצת Pages על שרת GitLab משלך ובהשוואה ל-GitHub Pages, כך שתדע גם מתי לבחור במשהו אחר.</p>`
    },
    analogy: T(
      "GitLab Pages is the notice board in your office building's lobby. Whatever the CI pipeline pins there (the artifact) is what visitors see; there is no separate upload. The building manager decides whether the lobby is public or badge-only (access control), and with the premium lease you get extra boards in side corridors for drafts, each one taken down automatically after a day (parallel deployments).",
      "GitLab Pages הוא לוח המודעות בלובי של בניין המשרדים שלך. מה שה-pipeline של ה-CI תולה שם (ה-artifact) זה מה שהמבקרים רואים, ואין העלאה נפרדת. מנהל הבניין מחליט אם הלובי פתוח לכולם או רק לבעלי תג (בקרת גישה), ובחוזה ה-premium מקבלים לוחות נוספים במסדרונות צדדיים לטיוטות, וכל אחד מהם יורד אוטומטית אחרי יום (parallel deployments)."
    ),
    sections: [
      {
        h: T("The site is just a CI artifact: one job publishes it", "האתר הוא רק artifact של CI: ה-job שמפרסם אותו"),
        body: T(
          `<p>There is no upload step in GitLab Pages. A site is the output folder (the artifact) of one CI job, and all you do is tell GitLab which job and which folder. Since GitLab 17.9 you do it with a <strong><code>pages</code> keyword on any job</strong>: <code>pages: true</code> publishes the folder <code>public/</code>, and <code>pages: { publish: dist }</code> publishes another one. The folder must contain an <code>index.html</code> that isn't empty.</p>
<p>In this file, the job at the top is the current way. The commented lines at the bottom are the old way, which is what our copied example used:</p>
${GL_CI}
<p>The build writes to <code>dist/</code> and the job publishes <code>dist/</code>. Since 17.10 GitLab also adds that folder to <code>artifacts:paths</code> for you, so the two can't disagree. In the old pattern, the job had to be <em>named</em> <code>pages</code> with <code>artifacts: paths: [public]</code>. It still works, but the trigger by job name and the top-level <code>publish</code> keyword are deprecated. If you want a job called <code>pages</code> that does <em>not</em> deploy, set <code>pages: false</code>.</p>
<p>Where does the site appear? It depends on the project's name and on a setting called unique domain. Look at the last column, because that's what a new project gets:</p>
<table><tr><th>Project</th><th>URL (unique domain off)</th><th>URL (unique domain on, default for new projects)</th></tr>
<tr><td><code>acme/webshop</code></td><td><code>https://acme.gitlab.io/webshop</code></td><td><code>https://webshop-123456.gitlab.io/</code></td></tr>
<tr><td><code>acme/acme.gitlab.io</code></td><td><code>https://acme.gitlab.io</code></td><td>unique-domain form, with a 308 redirect</td></tr></table>
<p>Unique domains exist so that sites in the same group don't share cookies on <code>acme.gitlab.io</code>. They also save you a common bug. With them, absolute paths like <code>/assets/app.js</code> just work. Without them your app lives under <code>/webshop/</code> and needs a matching base path. A site can be up to 1 GB on GitLab.com; on self-managed the default is 100 MiB, and an admin can change it.</p>
<blockquote>💡 Real world: Pages also serves pre-compressed files: if <code>main.js.br</code> or <code>main.js.gz</code> sits next to <code>main.js</code> and the browser accepts it, that version is served. Compress in the build (<code>find dist -name '*.js' -exec gzip -k9 {} +</code>) for smaller transfers at no runtime cost.</blockquote>
<p>The runbooks are online, at an address with a random number in it. Let's give them a name people can remember.</p>`,
          `<p>ב-GitLab Pages אין שלב של העלאה. אתר הוא תיקיית הפלט (ה-artifact) של job אחד ב-CI, וכל מה שעושים הוא להגיד ל-GitLab איזה job ואיזו תיקייה. מגרסה 17.9 של GitLab עושים את זה עם <strong>מילת המפתח <code>pages</code> על job כלשהו</strong>: <code>pages: true</code> מפרסם את התיקייה <code>public/</code>, ו-<code>pages: { publish: dist }</code> מפרסם תיקייה אחרת. בתיקייה חייב להיות <code>index.html</code> שאינו ריק.</p>
<p>בקובץ הזה, ה-job שלמעלה הוא הדרך הנוכחית. השורות בהערה שלמטה הן הדרך הישנה, זו שהייתה בדוגמה שהעתקנו:</p>
${GL_CI}
<p>ה-build כותב ל-<code>dist/</code> וה-job מפרסם את <code>dist/</code>. מגרסה 17.10 ה-GitLab גם מוסיף את התיקייה הזו ל-<code>artifacts:paths</code> בשבילך, כך שהשניים לא יכולים לסתור זה את זה. בדפוס הישן ה-job היה חייב להיקרא <em>בשם</em> <code>pages</code>, עם <code>artifacts: paths: [public]</code>. זה עדיין עובד, אבל ההפעלה לפי שם ה-job ומילת המפתח <code>publish</code> ברמה העליונה הוצאו משימוש. אם אתה רוצה job בשם <code>pages</code> <em>בלי</em> שיעשה deploy, הגדר <code>pages: false</code>.</p>
<p>איפה האתר מופיע? זה תלוי בשם הפרויקט ובהגדרה שנקראת unique domain. הסתכל על העמודה האחרונה, כי את זה מקבל פרויקט חדש:</p>
<table><tr><th>פרויקט</th><th>URL (בלי unique domain)</th><th>URL (עם unique domain, ברירת מחדל בפרויקטים חדשים)</th></tr>
<tr><td><code>acme/webshop</code></td><td><code>https://acme.gitlab.io/webshop</code></td><td><code>https://webshop-123456.gitlab.io/</code></td></tr>
<tr><td><code>acme/acme.gitlab.io</code></td><td><code>https://acme.gitlab.io</code></td><td>הצורה של unique domain, עם redirect מסוג 308</td></tr></table>
<p>Unique domains קיימים כדי שאתרים באותה קבוצה לא יחלקו cookies על <code>acme.gitlab.io</code>. הם גם חוסכים לך באג נפוץ. איתם, נתיבים מוחלטים כמו <code>/assets/app.js</code> פשוט עובדים. בלעדיהם האפליקציה יושבת תחת <code>/webshop/</code> וצריכה base path תואם. אתר יכול להגיע ל-1 GB ב-GitLab.com. ב-self-managed ברירת המחדל היא 100 MiB, ומנהל המערכת יכול לשנות אותה.</p>
<blockquote>💡 מהשטח: Pages מגיש גם קבצים מכווצים מראש: אם <code>main.js.br</code> או <code>main.js.gz</code> יושבים ליד <code>main.js</code> והדפדפן מקבל אותם, מוגשת הגרסה המכווצת. כווץ בזמן ה-build (<code>find dist -name '*.js' -exec gzip -k9 {} +</code>) ותקבל העברה קטנה יותר בלי עלות בזמן ריצה.</blockquote>
<p>ה-runbooks באוויר, בכתובת עם מספר אקראי באמצע. בוא ניתן להם שם שאפשר לזכור.</p>`
        )
      },
      {
        h: T("Your own domain, with a certificate from Let's Encrypt", "דומיין משלך, עם תעודה של Let's Encrypt"),
        body: T(
          `<p>In the project go to Deploy, Pages and choose <strong>New domain</strong>. GitLab gives you a verification code, which you publish in DNS to prove that the domain is yours. Then you click Verify and turn on <strong>Automatic certificate management using Let's Encrypt</strong>.</p>
<p>So each name needs two records, one that leads to GitLab and one that proves ownership. This is the full set for the apex (the bare domain) and for <code>www</code>, with two commands to check it:</p>
<pre>; GitLab.com: apex + www
example.com.                                   A      35.185.44.232
_gitlab-pages-verification-code.example.com.   TXT    "gitlab-pages-verification-code=00112233445566778899aabbccddeeff"
www.example.com.                               CNAME  acme.gitlab.io.
_gitlab-pages-verification-code.www.example.com. TXT  "gitlab-pages-verification-code=00112233445566778899aabbccddeeff"

$ dig +short TXT _gitlab-pages-verification-code.example.com
$ curl -sI https://www.example.com | head -1</pre>
<p>The apex uses an A record, and don't put a CNAME there. A subdomain uses a CNAME to <code>namespace.gitlab.io</code>, without the project name (not <code>namespace.gitlab.io/project</code>). Add and verify each domain separately, and keep the TXT records, because GitLab checks ownership again later.</p>
<p>The certificate can take up to an hour, and after that it renews automatically. If it never arrives, one of these is usually the reason:</p>
<ul><li>A CAA record, which lists who may issue certificates for the domain, doesn't allow <code>letsencrypt.org</code>.</li>
<li>The name has several A or CNAME records, or an AAAA record.</li>
<li>The primary deployment has a <code>path_prefix</code> that isn't empty, which blocks <code>/.well-known/acme-challenge</code>. We'll meet this setting in section 4.</li></ul>
<p>You can also upload a certificate of your own, and then renewing it is your job.</p>
<blockquote>⚠️ Production tip: if you delete a Pages project or a domain from it but leave the DNS record pointing at GitLab, you have the same subdomain-takeover risk as on GitHub Pages. Verification makes it harder, but remove the DNS record first when you retire a site.</blockquote>
<p>Now the runbooks have a good address, and anyone on the internet who guesses it can read them. That has to change.</p>`,
          `<p>בפרויקט נכנסים ל-Deploy, ל-Pages, ובוחרים <strong>New domain</strong>. GitLab נותן לך קוד אימות, ואתה מפרסם אותו ב-DNS כדי להוכיח שהדומיין שלך. אחר כך לוחצים Verify ומפעילים את <strong>Automatic certificate management using Let's Encrypt</strong>.</p>
<p>כלומר כל שם צריך שתי רשומות, אחת שמובילה ל-GitLab ואחת שמוכיחה בעלות. זה הסט המלא ל-apex (הדומיין עצמו) ול-<code>www</code>, עם שתי פקודות לבדיקה:</p>
<pre>; GitLab.com: apex + www
example.com.                                   A      35.185.44.232
_gitlab-pages-verification-code.example.com.   TXT    "gitlab-pages-verification-code=00112233445566778899aabbccddeeff"
www.example.com.                               CNAME  acme.gitlab.io.
_gitlab-pages-verification-code.www.example.com. TXT  "gitlab-pages-verification-code=00112233445566778899aabbccddeeff"

$ dig +short TXT _gitlab-pages-verification-code.example.com
$ curl -sI https://www.example.com | head -1</pre>
<p>ה-apex משתמש ברשומת A, ולא שמים שם CNAME. תת-דומיין משתמש ב-CNAME ל-<code>namespace.gitlab.io</code>, בלי שם הפרויקט (לא <code>namespace.gitlab.io/project</code>). הוסף ואמת כל דומיין בנפרד, ושמור את רשומות ה-TXT, כי GitLab בודק את הבעלות שוב בהמשך.</p>
<p>התעודה יכולה לקחת עד שעה, ואחר כך היא מתחדשת אוטומטית. אם היא לא מגיעה, הסיבה היא בדרך כלל אחת מאלה:</p>
<ul><li>רשומת CAA, שקובעת מי רשאי להנפיק תעודות לדומיין, לא מרשה את <code>letsencrypt.org</code>.</li>
<li>לשם יש כמה רשומות A או CNAME, או שיש לו רשומת AAAA.</li>
<li>ל-deployment הראשי יש <code>path_prefix</code> לא ריק, והוא חוסם את <code>/.well-known/acme-challenge</code>. את ההגדרה הזו נפגוש בחלק 4.</li></ul>
<p>אפשר גם להעלות תעודה משלך, ואז החידוש שלה באחריותך.</p>
<blockquote>⚠️ טיפ לפרודקשן: אם אתה מוחק פרויקט Pages או דומיין ממנו, ומשאיר את רשומת ה-DNS מצביעה על GitLab, יש לך אותו סיכון של subdomain takeover כמו ב-GitHub Pages. האימות מקשה, אבל כשמורידים אתר, מוחקים קודם את רשומת ה-DNS.</blockquote>
<p>עכשיו ל-runbooks יש כתובת טובה, וכל אדם באינטרנט שינחש אותה יכול לקרוא אותם. את זה צריך לשנות.</p>`
        )
      },
      {
        h: T("Only the team may read it: access control", "רק הצוות רשאי לקרוא: בקרת גישה"),
        body: T(
          `<p>This is the biggest advantage of GitLab Pages over GitHub Pages: on <strong>every tier</strong>, including the free one, a site can sit behind the GitLab sign-in. The setting is in Settings, General, Visibility, project features, permissions, <strong>Pages</strong>. What you can choose depends on the visibility of the project:</p>
<table><tr><th>Project visibility</th><th>Pages options</th></tr>
<tr><td>Private</td><td>Only project members, or Everyone</td></tr>
<tr><td>Internal</td><td>Only project members, Everyone with access (signed-in users), or Everyone</td></tr>
<tr><td>Public</td><td>Only project members, or Everyone with access (here that means anyone, signed in or not)</td></tr></table>
<p>For the runbooks we want the first option, "Only project members", which means at least the Guest role. A visitor is sent through a GitLab OAuth sign-in, and if the group uses SAML SSO, they authenticate there first. A change takes about a minute to apply because of caching.</p>
<p>In a company with many projects, someone will forget this setting. A group Owner can tick <strong>Remove public access</strong> for all Pages in the group and its subgroups, which is a good default for internal docs. On GitLab.com access control works out of the box, and on self-managed an administrator must turn it on first (<code>gitlab_pages['access_control'] = true</code>).</p>
<p>What about a script that needs to read the site? Give it a token with <code>read_api</code>: <code>curl -H "Authorization: Bearer $TOKEN" https://docs-123456.gitlab.io/</code>. A bad token gets 404 and not 401, so even the existence of the site doesn't leak.</p>
<blockquote>💡 Real world: a private runbook or architecture site for the team: build it with MkDocs in CI, set Pages to "Only project members", and the access list is the project's member list. No VPN, no extra identity proxy.</blockquote>
<p>The site does what we wanted. The next request comes from the first person who edits a runbook: can I see my change before I merge it?</p>`,
          `<p>זה היתרון הכי גדול של GitLab Pages על פני GitHub Pages: <strong>בכל tier</strong>, כולל החינמי, אפשר לשים אתר מאחורי ההתחברות של GitLab. ההגדרה נמצאת ב-Settings, תחת General, בחלק של Visibility, project features, permissions, בשורה של <strong>Pages</strong>. מה אפשר לבחור תלוי בנראות של הפרויקט:</p>
<table><tr><th>נראות הפרויקט</th><th>אפשרויות ל-Pages</th></tr>
<tr><td>Private</td><td>רק חברי הפרויקט, או כולם</td></tr>
<tr><td>Internal</td><td>רק חברי הפרויקט, כל מי שמחובר, או כולם</td></tr>
<tr><td>Public</td><td>רק חברי הפרויקט, או כל מי שיש לו גישה (וכאן זה אומר כולם, מחוברים או לא)</td></tr></table>
<p>בשביל ה-runbooks נבחר באפשרות הראשונה, "Only project members", כלומר לפחות תפקיד Guest. מבקר עובר התחברות OAuth של GitLab, ואם הקבוצה משתמשת ב-SAML SSO, הוא מזדהה קודם שם. שינוי נכנס לתוקף אחרי בערך דקה, בגלל cache.</p>
<p>בחברה עם הרבה פרויקטים, מישהו ישכח את ההגדרה הזו. Owner של קבוצה יכול לסמן <strong>Remove public access</strong> לכל אתרי ה-Pages בקבוצה ובתתי-הקבוצות שלה, וזו ברירת מחדל טובה לתיעוד פנימי. ב-GitLab.com בקרת הגישה עובדת מהקופסה, וב-self-managed מנהל המערכת צריך להפעיל אותה קודם (<code>gitlab_pages['access_control'] = true</code>).</p>
<p>ומה עם סקריפט שצריך לקרוא את האתר? נותנים לו token עם <code>read_api</code>: <code>curl -H "Authorization: Bearer $TOKEN" https://docs-123456.gitlab.io/</code>. Token לא תקין מקבל 404 ולא 401, כך שאפילו עצם הקיום של האתר לא דולף.</p>
<blockquote>💡 מהשטח: אתר runbooks או ארכיטקטורה פרטי לצוות: בונים אותו עם MkDocs ב-CI, מגדירים את Pages ל-"Only project members", ורשימת הגישה היא רשימת החברים בפרויקט. בלי VPN ובלי identity proxy נוסף.</blockquote>
<p>האתר עושה את מה שרצינו. הבקשה הבאה מגיעה מהראשון שעורך runbook: אפשר לראות את השינוי שלי לפני ה-merge?</p>`
        )
      },
      {
        h: T("A preview for every merge request, and _redirects", "ה-preview לכל merge request, וקובץ ה-redirects"),
        body: T(
          `<p>It's possible with <strong>parallel deployments</strong> (Premium and Ultimate, generally available since 17.9): one project serves several versions side by side, each under its own path. The setting is <code>pages.path_prefix</code>. This job runs only for merge requests, and the prefix contains the number of the MR:</p>
${GL_PAR}
<p>The preview lives at <code>https://project-123456.gitlab.io/mr-42/</code> (or <code>https://namespace.gitlab.io/project/mr-42/</code> without a unique domain), and the <code>environment</code> block puts a "View app" button on the MR. A deployment with a prefix expires after <strong>24 hours by default</strong>. You change that with <code>expire_in</code>, or with <code>never</code>. It's also deleted when the MR is merged or closed.</p>
<p>Notice that a preview here is a <em>path</em> and not a host. So the build needs a matching base path (<code>vite build --base=/mr-42/</code>), or every asset returns 404. The prefix is lowercased, limited to 63 bytes, and any character that isn't a letter, a digit or a period becomes a hyphen. Keep the <code>path_prefix</code> of the production job empty.</p>
<p>Pages get renamed over time, and old links should still work. For that, put a <strong><code>_redirects</code></strong> file in the root of the published folder. The syntax is Netlify's: from, to, status.</p>
<pre># public/_redirects
/old/page.html     /new/page.html     301
/docs/*            /guide/:splat      302
/news/:year/:slug  /blog/:year/:slug  301
/app/*             /app/index.html    200    # SPA fallback for one section</pre>
<p>The first three rules send the browser to a new address, and <code>:splat</code>, <code>:year</code> and <code>:slug</code> carry parts of the old one. The last rule keeps the URL and serves a file, which is what a SPA needs. It isn't the whole Netlify feature set though, so check here before you copy a rule:</p>
<table><tr><th>Supported</th><th>Not supported</th></tr>
<tr><td>301 and 302 (default 301)<br>200 rewrites<br>Splats and placeholders<br>Domain-level redirects</td><td>Other statuses (e.g. a 404 rule)<br>Query-param matching<br>Forcing with <code>!</code><br>Country, language or role conditions<br>Proxying to other hosts</td></tr></table>
<p>The default limits are 1,000 rules and 64 KB (instance settings). An existing file wins over a rule. On the default domain without a unique domain, a rule must include the project path (<code>/webshop/old</code>). Custom error pages need no rule at all, they are just files: <code>public/404.html</code> and <code>public/403.html</code>.</p>
<p>One thing is missing: response headers per project. On self-managed an admin can add headers for the whole instance (<code>gitlab_pages['headers']</code>), for example HSTS. On GitLab.com you can't add a CSP header to your site. That's one of the differences between the two, so let's look at the self-managed side.</p>`,
          `<p>אפשר, עם <strong>parallel deployments</strong> (ב-Premium וב-Ultimate, זמין לכולם מגרסה 17.9): פרויקט אחד מגיש כמה גרסאות זו לצד זו, וכל אחת תחת נתיב משלה. ההגדרה היא <code>pages.path_prefix</code>. ה-job הזה רץ רק ב-merge requests, וה-prefix כולל את המספר של ה-MR:</p>
${GL_PAR}
<p>ה-preview יושב ב-<code>https://project-123456.gitlab.io/mr-42/</code> (או ב-<code>https://namespace.gitlab.io/project/mr-42/</code> בלי unique domain), והבלוק <code>environment</code> מוסיף ל-MR כפתור "View app". Deployment עם prefix פג <strong>אחרי 24 שעות כברירת מחדל</strong>. משנים את זה עם <code>expire_in</code>, או עם <code>never</code>. הוא נמחק גם כשה-MR עובר merge או נסגר.</p>
<p>שים לב ש-preview כאן הוא <em>נתיב</em> ולא host. לכן ה-build צריך base path תואם (<code>vite build --base=/mr-42/</code>), אחרת כל asset מחזיר 404. ה-prefix הופך לאותיות קטנות, מוגבל ל-63 bytes, וכל תו שהוא לא אות, ספרה או נקודה הופך למקף. את ה-<code>path_prefix</code> של ה-job של production השאר ריק.</p>
<p>עם הזמן דפים משנים שם, והלינקים הישנים צריכים להמשיך לעבוד. בשביל זה שמים קובץ <strong><code>_redirects</code></strong> בשורש התיקייה שמתפרסמת. התחביר הוא של Netlify: מאיפה, לאן, וסטטוס.</p>
<pre># public/_redirects
/old/page.html     /new/page.html     301
/docs/*            /guide/:splat      302
/news/:year/:slug  /blog/:year/:slug  301
/app/*             /app/index.html    200    # SPA fallback for one section</pre>
<p>שלושת החוקים הראשונים שולחים את הדפדפן לכתובת חדשה, ו-<code>:splat</code>, <code>:year</code> ו-<code>:slug</code> מעבירים חלקים מהכתובת הישנה. החוק האחרון משאיר את ה-URL ומגיש קובץ, וזה מה ש-SPA צריך. אבל אלה לא כל היכולות של Netlify, אז בדוק כאן לפני שאתה מעתיק חוק:</p>
<table><tr><th>נתמך</th><th>לא נתמך</th></tr>
<tr><td>301 ו-302 (ברירת מחדל 301)<br>Rewrites עם 200<br>Splats ו-placeholders<br>Redirects ברמת הדומיין</td><td>סטטוסים אחרים (למשל 404 דרך חוק)<br>התאמה לפי query params<br>כפייה עם <code>!</code><br>תנאים לפי מדינה, שפה או תפקיד<br>Proxy ל-hosts אחרים</td></tr></table>
<p>מגבלות ברירת המחדל הן 1,000 חוקים ו-64 KB (הגדרות של ה-instance). קובץ קיים מנצח חוק. בדומיין ברירת המחדל בלי unique domain, חוק חייב לכלול את נתיב הפרויקט (<code>/webshop/old</code>). לדפי שגיאה משלך לא צריך חוק בכלל, הם פשוט קבצים: <code>public/404.html</code> ו-<code>public/403.html</code>.</p>
<p>דבר אחד חסר: response headers ברמת הפרויקט. ב-self-managed מנהל המערכת יכול להוסיף headers לכל ה-instance (<code>gitlab_pages['headers']</code>), למשל HSTS. ב-GitLab.com אי אפשר להוסיף header של CSP לאתר שלך. זה אחד ההבדלים בין השניים, אז בוא נסתכל על הצד של self-managed.</p>`
        )
      },
      {
        h: T("Running Pages yourself, and when GitHub Pages is enough", "להריץ Pages בעצמך, ומתי מספיק GitHub Pages"),
        body: T(
          `<p>If your company runs its own GitLab, Pages is a separate daemon that you enable in <code>/etc/gitlab/gitlab.rb</code>. The important decision is the domain. It must <strong>not</strong> be a subdomain of the GitLab host, so use <code>example.io</code> and not <code>pages.gitlab.example.com</code>. Pages serves code that any user can write, and a separate domain keeps it away from GitLab's cookies. In the config, look at the two URLs at the top:</p>
<pre># /etc/gitlab/gitlab.rb
external_url        'https://gitlab.example.com'
pages_external_url  'https://example.io'          # wildcard DNS: *.example.io -> Pages IP
pages_nginx['redirect_http_to_https'] = true
gitlab_pages['access_control'] = true
gitlab_pages['headers'] = ['Strict-Transport-Security: max-age=63072000']
# no wildcard DNS possible? serve every site under one host instead:
# gitlab_pages['namespace_in_path'] = true

$ sudo gitlab-ctl reconfigure
$ sudo gitlab-ctl status gitlab-pages</pre>
<p>The two domains are different, and the last commented line is the way out when you can't get wildcard DNS. The rest of the checklist:</p>
<ul><li>Wildcard DNS (<code>*.example.io</code>, A and AAAA) and a wildcard certificate in <code>/etc/gitlab/ssl</code>.</li>
<li>For custom domains, secondary IPs for the daemon (<code>gitlab_pages['external_http']</code> and <code>external_https</code>).</li>
<li>Let's Encrypt turned on in Admin, Settings, Preferences, Pages.</li>
<li>Consider adding your Pages domain to the Public Suffix List, so that browsers treat each site on it as separate.</li>
<li>On a multi-node setup, store the deployments in object storage.</li></ul>
<p>And if you could choose between GitLab Pages and GitHub Pages? Most rows here are small differences. The "Private site" row is usually the one that decides:</p>
<table><tr><th></th><th>GitLab Pages</th><th>GitHub Pages</th></tr>
<tr><td>Build</td><td>Any CI job; <code>pages: true</code> / <code>pages.publish</code></td><td>Actions workflow (<code>deploy-pages</code>) or branch source with Jekyll</td></tr>
<tr><td>Private site</td><td>Yes, every tier: members only or signed-in users</td><td>Enterprise Cloud only</td></tr>
<tr><td>Redirects / SPA</td><td><code>_redirects</code> (301/302/200)</td><td>None (404.html trick)</td></tr>
<tr><td>Previews</td><td>Parallel deployments per MR (Premium)</td><td>Build your own</td></tr>
<tr><td>Custom headers</td><td>Instance-wide only (self-managed admin)</td><td>None</td></tr>
<tr><td>Self-hosted</td><td>Yes, with your GitLab instance</td><td>GitHub Enterprise Server only</td></tr></table>
<blockquote>💡 Real world: if your code is on GitLab, Pages is the obvious home for docs, runbooks and design-system storybooks, especially private ones. For a public product frontend that needs a CSP header and edge logic, publish from GitLab CI to Cloudflare or another host instead.</blockquote>
<p>The runbook site from the beginning is now one CI job with <code>pages: { publish: ... }</code>, closed to everyone but the project's members, and on Premium each merge request brings its own preview. The green pipeline with a 404 came from the old rule about names, and the current keyword makes it go away. For the GitHub side of the table see <a href="#/lesson/gh-pages-deep">GitHub Pages in depth</a>, and for all the hosts together see <a href="#/lesson/static-platforms-compare">the comparison of static platforms</a>.</p>`,
          `<p>אם החברה שלך מריצה GitLab משלה, Pages הוא daemon נפרד שמפעילים ב-<code>/etc/gitlab/gitlab.rb</code>. ההחלטה החשובה היא הדומיין. הוא <strong>לא</strong> יכול להיות תת-דומיין של ה-host של GitLab, כלומר <code>example.io</code> ולא <code>pages.gitlab.example.com</code>. הרי Pages מגיש קוד שכל משתמש יכול לכתוב, ודומיין נפרד מרחיק אותו מה-cookies של GitLab. בהגדרות, הסתכל על שתי הכתובות שלמעלה:</p>
<pre># /etc/gitlab/gitlab.rb
external_url        'https://gitlab.example.com'
pages_external_url  'https://example.io'          # wildcard DNS: *.example.io -> Pages IP
pages_nginx['redirect_http_to_https'] = true
gitlab_pages['access_control'] = true
gitlab_pages['headers'] = ['Strict-Transport-Security: max-age=63072000']
# no wildcard DNS possible? serve every site under one host instead:
# gitlab_pages['namespace_in_path'] = true

$ sudo gitlab-ctl reconfigure
$ sudo gitlab-ctl status gitlab-pages</pre>
<p>שני הדומיינים שונים, והשורה האחרונה בהערה היא המוצא כשאי אפשר לקבל DNS מסוג wildcard. שאר רשימת הבדיקה:</p>
<ul><li>DNS מסוג wildcard (רשומות A ו-AAAA ל-<code>*.example.io</code>) ותעודת wildcard בתוך <code>/etc/gitlab/ssl</code>.</li>
<li>לדומיינים של לקוחות, כתובות IP משניות ל-daemon (<code>gitlab_pages['external_http']</code> ו-<code>external_https</code>).</li>
<li>להפעיל את Let's Encrypt ב-Admin, תחת Settings, ב-Preferences, בחלק של Pages.</li>
<li>לשקול להוסיף את דומיין ה-Pages ל-Public Suffix List, כדי שדפדפנים יתייחסו לכל אתר עליו כנפרד.</li>
<li>בהתקנה עם כמה שרתים, לשמור את ה-deployments ב-object storage.</li></ul>
<p>ואם אפשר לבחור בין GitLab Pages ל-GitHub Pages? רוב השורות כאן הן הבדלים קטנים. השורה של האתר הפרטי היא בדרך כלל זו שמכריעה:</p>
<table><tr><th></th><th>GitLab Pages</th><th>GitHub Pages</th></tr>
<tr><td>Build</td><td>כל job ב-CI, עם <code>pages: true</code> או <code>pages.publish</code></td><td>Workflow ב-Actions (<code>deploy-pages</code>) או מקור branch עם Jekyll</td></tr>
<tr><td>אתר פרטי</td><td>כן, בכל tier: רק חברים או רק משתמשים מחוברים</td><td>רק ב-Enterprise Cloud</td></tr>
<tr><td>Redirects ו-SPA</td><td><code>_redirects</code> (301, 302, 200)</td><td>אין (הטריק של 404.html)</td></tr>
<tr><td>Previews</td><td>Parallel deployments לכל MR (Premium)</td><td>בונים לבד</td></tr>
<tr><td>Headers משלך</td><td>רק לכל ה-instance (מנהל self-managed)</td><td>אין</td></tr>
<tr><td>אירוח עצמי</td><td>כן, יחד עם ה-instance של GitLab</td><td>רק ב-GitHub Enterprise Server</td></tr></table>
<blockquote>💡 מהשטח: אם הקוד שלך יושב ב-GitLab, אז Pages הוא הבית הטבעי לתיעוד, ל-runbooks ול-storybook של design system, במיוחד פרטיים. ל-frontend ציבורי של מוצר שצריך header של CSP ולוגיקה ב-edge, עדיף לפרסם מ-GitLab CI ל-Cloudflare או ל-host אחר.</blockquote>
<p>אתר ה-runbooks מההתחלה הוא עכשיו job אחד ב-CI עם <code>pages: { publish: ... }</code>, סגור לכולם חוץ מחברי הפרויקט, וב-Premium כל merge request מביא איתו preview משלו. ה-pipeline הירוק עם ה-404 הגיע מהכלל הישן על השמות, ומילת המפתח הנוכחית מעלימה אותו. לצד של GitHub בטבלה ראה <a href="#/lesson/gh-pages-deep">GitHub Pages לעומק</a>, ולכל ה-hosts ביחד ראה את <a href="#/lesson/static-platforms-compare">ההשוואה בין פלטפורמות סטטיות</a>.</p>`
        )
      }
    ],
    diagram: "MR pipeline:  build -> pages-preview job (pages.path_prefix: mr-42, expire_in) -> https://project-123456.gitlab.io/mr-42/\nmain pipeline: build -> create-pages job (pages.publish: dist, empty prefix)   -> https://project-123456.gitlab.io/\n                                                                               -> https://docs.example.com (A 35.185.44.232 + TXT verify + Let's Encrypt)\nrequest -> access control? (members / signed-in / everyone; OAuth or read_api token)\n        -> existing file? -> serve (.br/.gz if present)\n        -> _redirects (301/302/200, max 1,000 rules) -> 404.html",
    handsOn: [
      { cmd: "glab ci lint", what: T("Validate .gitlab-ci.yml (including the pages keyword) against your GitLab instance before pushing.", "לבדוק את .gitlab-ci.yml (כולל מילת המפתח pages) מול ה-instance של GitLab לפני push.") },
      { cmd: "curl -s --header \"PRIVATE-TOKEN: $GITLAB_TOKEN\" \"https://gitlab.com/api/v4/projects/acme%2Fwebshop/pages\" | jq '{url, is_unique_domain_enabled, deployments}'", what: T("Read the project's Pages settings and active deployments (including parallel ones) from the API.", "לקרוא מה-API את הגדרות ה-Pages של הפרויקט ואת ה-deployments הפעילים (כולל המקבילים).") },
      { cmd: "dig +short example.com A && dig +short TXT _gitlab-pages-verification-code.example.com && dig +short CAA example.com", what: T("Check the three records that decide whether a custom domain verifies and gets a Let's Encrypt certificate.", "לבדוק את שלוש הרשומות שקובעות אם דומיין משלך יאומת ויקבל תעודת Let's Encrypt.") },
      { cmd: "curl -s -o /dev/null -w '%{http_code}\\n' -H \"Authorization: Bearer $GITLAB_TOKEN\" https://docs-123456.gitlab.io/", what: T("Read an access-controlled Pages site with a read_api token (expect 200; without the token you get a redirect to sign-in).", "לקרוא אתר Pages עם בקרת גישה בעזרת token עם read_api (מצפים ל-200; בלי token מקבלים הפניה להתחברות).") }
    ],
    mnemonic: T(
      "pages: true publishes public/, pages.publish picks the folder, path_prefix makes previews that die in 24 h, _redirects but no _headers, and members-only on every tier.",
      "pages: true מפרסם את public/, pages.publish בוחר תיקייה, path_prefix יוצר previews שמתים אחרי 24 שעות, יש _redirects אבל אין _headers, ו-members-only בכל tier."
    ),
    pitfalls: [
      T("Copying an old snippet with a job named 'pages' and artifacts: paths: [public] while the build writes dist/: the pipeline passes and nothing is published. Use pages.publish: dist.",
        "להעתיק snippet ישן עם job בשם 'pages' ו-artifacts: paths: [public] כשה-build כותב ל-dist/: ה-pipeline עובר ושום דבר לא מתפרסם. משתמשים ב-pages.publish: dist."),
      T("Building with absolute asset paths for a site served at namespace.gitlab.io/project/ (unique domain off) or at /mr-42/: every asset 404s. Set the base path or keep unique domains on.",
        "לבנות עם נתיבים מוחלטים ל-assets לאתר שמוגש ב-namespace.gitlab.io/project/ (בלי unique domain) או ב-/mr-42/: כל asset מחזיר 404. מגדירים base path או משאירים unique domains פעיל."),
      T("Giving the production Pages job a path_prefix: Let's Encrypt can't reach /.well-known/acme-challenge and the certificate never issues.",
        "לתת ל-job של production ב-Pages path_prefix: Let's Encrypt לא מגיע ל-/.well-known/acme-challenge והתעודה אף פעם לא מונפקת."),
      T("Expecting Netlify features from _redirects: '200!', query matching, country rules and 404 rules are ignored, and there is no _headers file for CSP or HSTS per project.",
        "לצפות לפיצ'רים של Netlify ב-_redirects: '200!', התאמה לפי query, חוקים לפי מדינה וחוקי 404 לא עובדים, ואין קובץ _headers ל-CSP או ל-HSTS ברמת הפרויקט.")
    ],
    interview: [
      { q: T("The team wants internal architecture docs, visible only to engineers, built from Markdown in a GitLab repo. Design it.", "הצוות רוצה תיעוד ארכיטקטורה פנימי, שרק מהנדסים רואים, שנבנה מ-Markdown ב-repo של GitLab. תכנן את זה."),
        a: T("A CI job builds MkDocs (or similar) to site/ and has pages: { publish: site } on the default branch. Set Pages visibility to 'Only project members' (or, at group level, Remove public access), so viewers sign in with GitLab or SSO. Optionally add a custom domain with Let's Encrypt. Bots read it with a read_api token. On Premium, add MR previews with path_prefix and a short expire_in. No VPN or proxy needed.",
             "Job ב-CI בונה MkDocs (או דומה) ל-site/ ויש לו pages: { publish: site } על ה-branch הראשי. מגדירים את הנראות של Pages ל-'Only project members' (או, ברמת הקבוצה, Remove public access), כך שהקוראים מתחברים עם GitLab או SSO. אפשר להוסיף דומיין משלך עם Let's Encrypt. בוטים קוראים אותו עם token של read_api. ב-Premium מוסיפים previews ל-MR עם path_prefix ו-expire_in קצר. לא צריך VPN או proxy.") },
      { q: T("How do MR previews on GitLab Pages differ from Netlify or Vercel previews?", "במה previews ל-MR ב-GitLab Pages שונים מ-previews של Netlify או Vercel?"),
        a: T("GitLab's parallel deployments are paths on the same host (/mr-42/), not separate hosts, so the build needs a base path and cookies/storage are shared with production on that host. They need Premium, expire after 24 hours by default and are deleted when the MR closes. Netlify/Vercel give each preview its own hostname and handle the URL comment automatically; GitLab uses an environment with url: $CI_PAGES_URL.",
             "ה-parallel deployments של GitLab הם נתיבים על אותו host (/mr-42/), לא hosts נפרדים, אז ה-build צריך base path, ו-cookies ו-storage משותפים עם production באותו host. הם דורשים Premium, פגים אחרי 24 שעות כברירת מחדל ונמחקים כשה-MR נסגר. Netlify ו-Vercel נותנים לכל preview שם host משלו ומוסיפים את הלינק לבד. ב-GitLab משתמשים ב-environment עם url: $CI_PAGES_URL.") }
    ],
    quiz: [
      { q: T("Your build writes to dist/. What is the current way to publish it with GitLab Pages?", "ה-build שלך כותב ל-dist/. מה הדרך הנוכחית לפרסם אותו ב-GitLab Pages?"),
        options: [T("A job named 'pages' with artifacts: paths: [dist]", "Job בשם 'pages' עם artifacts: paths: [dist]"), T("Any job with pages: { publish: dist }", "כל job עם pages: { publish: dist }"), T("A top-level publish: dist keyword", "מילת המפתח publish: dist ברמה העליונה"), T("Push dist/ to a gh-pages branch", "לעשות push ל-dist/ ב-branch בשם gh-pages")],
        answer: 1,
        explain: T("Since 17.9 publish lives under the pages keyword, and since 17.10 it is appended to artifacts:paths automatically. The job-name trigger and top-level publish are deprecated.", "מגרסה 17.9 ה-publish יושב תחת מילת המפתח pages, ומגרסה 17.10 הוא מתווסף ל-artifacts:paths אוטומטית. ההפעלה לפי שם ה-job ו-publish ברמה העליונה הוצאו משימוש.") },
      { q: T("How long does a parallel deployment with a path_prefix live by default?", "כמה זמן parallel deployment עם path_prefix חי כברירת מחדל?"),
        options: [T("7 days", "7 ימים"), T("Until the next production deploy", "עד ה-deploy הבא של production"), T("Forever", "לתמיד"), T("24 hours (and MR deployments are deleted when the MR closes)", "24 שעות (ו-deployments של MR נמחקים כשה-MR נסגר)")],
        answer: 3,
        explain: T("Default expiry is 24 hours; set expire_in (or never) to change it. Self-managed admins can change the default.", "ברירת המחדל לתפוגה היא 24 שעות. משנים עם expire_in (או never). מנהלי self-managed יכולים לשנות את ברירת המחדל.") },
      { q: T("Which of these can GitLab Pages do on the Free tier that GitHub Pages can't without Enterprise Cloud?", "מה מהבאים GitLab Pages יכול לעשות ב-Free tier ו-GitHub Pages לא יכול בלי Enterprise Cloud?"),
        options: [T("Restrict the site to project members", "להגביל את האתר לחברי הפרויקט"), T("Serve a custom CSP header per project", "להגיש header של CSP משלך לכל פרויקט"), T("Run serverless functions", "להריץ serverless functions"), T("Proxy /api to another host", "לעשות proxy ל-/api ל-host אחר")],
        answer: 0,
        explain: T("Pages access control works on every tier. Per-project headers, functions and proxying to other hosts are not GitLab Pages features.", "בקרת הגישה של Pages עובדת בכל tier. Headers לכל פרויקט, functions ו-proxy ל-hosts אחרים הם לא פיצ'רים של GitLab Pages.") },
      { q: T("Let's Encrypt never issues a certificate for docs.example.com on GitLab Pages. Which is a likely cause?", "Let's Encrypt אף פעם לא מנפיק תעודה ל-docs.example.com ב-GitLab Pages. מה סיבה סבירה?"),
        options: [T("The site has a 404.html", "לאתר יש 404.html"), T("The project is public", "הפרויקט ציבורי"), T("A CAA record that doesn't allow letsencrypt.org, or an extra AAAA record", "רשומת CAA שלא מרשה את letsencrypt.org, או רשומת AAAA מיותרת"), T("The domain uses a CNAME to namespace.gitlab.io", "הדומיין משתמש ב-CNAME ל-namespace.gitlab.io")],
        answer: 2,
        explain: T("The docs list CAA records without letsencrypt.org, multiple or AAAA records, and a non-empty path_prefix on the primary deployment as common blockers. A CNAME to namespace.gitlab.io is the correct setup for a subdomain.", "בתיעוד מופיעים כחוסמים נפוצים רשומות CAA בלי letsencrypt.org, כמה רשומות או רשומת AAAA, ו-path_prefix לא ריק ב-deployment הראשי. CNAME ל-namespace.gitlab.io הוא ההגדרה הנכונה לתת-דומיין.") }
    ],
    related: ["gh-pages-deep", "static-platforms-compare", "static-site-hosting", "cicd-platforms-compare", "git-hosting-compare", "netlify-deep", "cloudflare-pages-deep", "firebase-hosting-deep"]
  });

  // ------------------------------------------------------------------ glossary
  INFRA.glossary.push(
    { term: "firebase.json", track: "cloud", lesson: "firebase-hosting-deep",
      def: T("The Firebase project config file; its hosting section sets the public folder, redirects, rewrites (to index.html, Cloud Functions or Cloud Run), headers, cleanUrls, trailingSlash and i18n.",
             "קובץ ההגדרות של פרויקט Firebase. החלק hosting שבו קובע את התיקייה הציבורית, redirects, rewrites (ל-index.html, ל-Cloud Functions או ל-Cloud Run), headers, cleanUrls, trailingSlash ו-i18n.") },
    { term: "Preview channel", track: "cloud", aliases: ["preview channels", "Firebase preview channel"], lesson: "firebase-hosting-deep",
      def: T("A Firebase Hosting channel other than live, with its own public URL (SITE--CHANNEL-hash.web.app) that expires after 7 days by default (max 30).",
             "Channel של Firebase Hosting שאינו live, עם כתובת ציבורית משלו (SITE--CHANNEL-hash.web.app) שפגה אחרי 7 ימים כברירת מחדל (מקסימום 30).") },
    { term: "Firebase App Hosting", track: "cloud", aliases: ["App Hosting", "apphosting.yaml"], lesson: "firebase-hosting-deep",
      def: T("Firebase's product for server-rendered web apps (Next.js, Angular): builds from GitHub in Cloud Build and runs on Cloud Run behind Cloud CDN, configured with apphosting.yaml; needs the Blaze plan.",
             "המוצר של Firebase לאפליקציות web עם rendering בצד השרת (Next.js, Angular): בונה מ-GitHub ב-Cloud Build ורץ על Cloud Run מאחורי Cloud CDN, עם הגדרות ב-apphosting.yaml. דורש תוכנית Blaze.") },
    { term: "amplify.yml", track: "cloud", aliases: ["Amplify build spec"], lesson: "amplify-hosting-deep",
      def: T("The Amplify Hosting build specification in the repo root: backend, frontend and test phases (preBuild, build, postBuild), artifacts baseDirectory and cache paths. The new AWS Amplify (Gen 3) uses amplify.jsonc instead.",
             "מפרט ה-build של Amplify Hosting בשורש ה-repo: שלבי backend, frontend ו-test (preBuild, build, postBuild), ה-baseDirectory של ה-artifacts ונתיבי cache. AWS Amplify החדש (Gen 3) משתמש ב-amplify.jsonc במקומו.") },
    { term: "customHttp.yml", track: "cloud", lesson: "amplify-hosting-deep",
      def: T("Amplify Hosting file in the repo root that sets custom response headers by path pattern (customHeaders: pattern + key/value list).",
             "קובץ של Amplify Hosting בשורש ה-repo שקובע response headers משלך לפי תבנית נתיב (customHeaders: pattern ורשימת key ו-value).") },
    { term: "Parallel deployment", track: "cloud", aliases: ["parallel deployments", "path_prefix", "pages.path_prefix"], lesson: "gitlab-pages-deep",
      def: T("A GitLab Pages deployment served under a path prefix (for example /mr-42/) next to the main site; Premium/Ultimate, expires after 24 hours by default.",
             "Deployment של GitLab Pages שמוגש תחת prefix של נתיב (למשל /mr-42/) לצד האתר הראשי. ב-Premium וב-Ultimate, ופג אחרי 24 שעות כברירת מחדל.") },
    { term: "X-Robots-Tag", track: "cloud", aliases: ["noindex header"], lesson: "firebase-hosting-deep",
      def: T("An HTTP response header that gives crawlers indexing rules for any file type, for example X-Robots-Tag: noindex on preview and staging sites so they never appear in search results.",
             "Response header של HTTP שנותן לסורקים חוקי אינדוקס לכל סוג קובץ, למשל X-Robots-Tag: noindex באתרי preview ו-staging כדי שלעולם לא יופיעו בתוצאות חיפוש.") }
  );

  // ------------------------------------------------------------------ scenario
  const c = (enL, heL, next, score, enF, heF) => ({ label: T(enL, heL), next, score, feedback: T(enF, heF) });

  INFRA.scenarios.push({
    id: "preview-channel-leaks-prod-data",
    icon: "🕵️",
    title: T("A PR preview is talking to production, and Google indexed it", "Preview של PR מדבר עם production, וגוגל אינדקס אותו"),
    start: "s1",
    steps: {
      s1: {
        text: T("Monday 09:20. Support forwards a customer email: 'Why does Google show a second copy of your app at some web.app address, and why did I get an order confirmation for an order I never placed?' The app is a React SPA on Firebase Hosting; every PR gets a preview channel from the GitHub Action. Analytics shows 30 orders in the last week whose referrer is a preview URL.",
                "יום שני, 09:20. התמיכה מעבירה מייל של לקוח: 'למה גוגל מראה עותק שני של האפליקציה שלכם בכתובת web.app כלשהי, ולמה קיבלתי אישור על הזמנה שלא ביצעתי?' האפליקציה היא SPA של React על Firebase Hosting, וכל PR מקבל preview channel מה-GitHub Action. באנליטיקס רואים 30 הזמנות בשבוע האחרון שה-referrer שלהן הוא כתובת של preview."),
        data: `$ firebase hosting:channel:list --project shop-prod
│ Channel ID │ Last Release Time   │ URL                                         │ Expire Time         │
│ live       │ 2026-12-13 08:02:11 │ https://shop-prod.web.app                   │ never               │
│ pr-311     │ 2026-12-12 17:40:05 │ https://shop-prod--pr-311-k2x9a7c1.web.app  │ 2026-12-19 17:40:05 │
│ pr-298     │ 2026-11-24 11:02:47 │ https://shop-prod--pr-298-q81mz0de.web.app  │ 2026-12-24 11:02:47 │

search: site:web.app "Shop"  ->  shop-prod--pr-298-q81mz0de.web.app/checkout  (indexed)`,
        choices: [
          c("Find out what the previews are wired to: which project, which API and which keys are in the preview bundle", "לברר למה ה-previews מחוברים: איזה פרויקט, איזה API ואילו מפתחות נמצאים ב-bundle של ה-preview", "s2", 15,
            "Right. Before deleting anything, learn the blast radius: what data and which secrets the previews touch.",
            "נכון. לפני שמוחקים משהו, מבינים את ההיקף: לאילו נתונים ול-secrets ה-previews נוגעים."),
          c("Delete every preview channel right now", "למחוק עכשיו את כל ה-preview channels", "s1b", 5,
            "Reasonable containment, but you destroy the evidence of what was exposed and the next PR recreates the problem.",
            "בלימה סבירה, אבל אתה מוחק את הראיות למה שנחשף, וה-PR הבא ייצור את הבעיה מחדש."),
          c("Ask Google to remove the URL and close the ticket", "לבקש מגוגל להסיר את הכתובת ולסגור את הפנייה", "lose", -15,
            "The index is a symptom. The preview still writes real orders to production, and other channels are still public.",
            "האינדקס הוא סימפטום. ה-preview עדיין כותב הזמנות אמיתיות ל-production, ו-channels אחרים עדיין ציבוריים.")
        ]
      },
      s1b: {
        text: T("You delete pr-298 and pr-311. Ten minutes later a developer pushes to PR 315 and the Action creates a fresh channel, built exactly the same way. You still don't know what was in those bundles.",
                "אתה מוחק את pr-298 ואת pr-311. עשר דקות אחר כך מפתח עושה push ל-PR 315, וה-Action יוצר channel חדש שנבנה בדיוק באותה צורה. ועדיין אתה לא יודע מה היה ב-bundles האלה."),
        choices: [
          c("Inspect the workflow and the built bundle of the new channel", "לבדוק את ה-workflow ואת ה-bundle הבנוי של ה-channel החדש", "s2", 5,
            "Good: now diagnose the cause.", "טוב: עכשיו מאבחנים את הסיבה.")
        ]
      },
      s2: {
        text: T("You read the preview workflow and grep the preview's JavaScript.", "אתה קורא את ה-workflow של ה-preview ועושה grep על ה-JavaScript של ה-preview."),
        data: `# .github/workflows/firebase-hosting-pull-request.yml
      - run: npm ci && npm run build          # vite build, default mode = production -> .env.production
      - uses: FirebaseExtended/action-hosting-deploy@v0
        with:
          firebaseServiceAccount: \${{ secrets.FIREBASE_SERVICE_ACCOUNT_SHOP_PROD }}
          projectId: shop-prod

$ curl -s https://shop-prod--pr-311-k2x9a7c1.web.app/assets/index-9f2c1a.js | grep -oE '(VITE_[A-Z_]+|sk_live_[A-Za-z0-9]{6}|https://api\\.[a-z.]+)' | sort -u
https://api.shop.example.com
sk_live_51NqX4

$ curl -sI https://shop-prod--pr-311-k2x9a7c1.web.app/ | grep -i x-robots-tag
(no output)`,
        choices: [
          c("Three problems: previews deploy to the prod project with prod config, a live payment secret is baked into client JS, and previews are indexable. Contain the secret first", "שלוש בעיות: ה-previews עולים לפרויקט של prod עם הגדרות prod, מפתח תשלומים חי נאפה לתוך ה-JS של הלקוח, וה-previews ניתנים לאינדוקס. בולמים קודם את ה-secret", "s3", 20,
            "Exactly. A secret key in a public bundle is compromised the moment it ships, in previews and in production alike.",
            "בדיוק. מפתח סודי בתוך bundle ציבורי נחשב דלף מהרגע שהוא עלה, גם ב-preview וגם ב-production."),
          c("The Firebase apiKey in the bundle is the leak; rotate it", "ה-apiKey של Firebase שבתוך ה-bundle הוא הדליפה, צריך להחליף אותו", "s2b", -5,
            "The Firebase web apiKey is an identifier, not a secret; it's meant to be public and protected by Security Rules and App Check. The sk_live_ key is the real secret.",
            "ה-apiKey של Firebase ל-web הוא מזהה, לא secret. הוא נועד להיות ציבורי ומוגן על ידי Security Rules ו-App Check. מפתח ה-sk_live_ הוא ה-secret האמיתי."),
          c("Add a password to the preview channels in firebase.json", "להוסיף סיסמה ל-preview channels ב-firebase.json", "s2b", -10,
            "Firebase Hosting has no built-in password for channels, and a password wouldn't un-leak a key that already shipped.",
            "ל-Firebase Hosting אין סיסמה מובנית ל-channels, וסיסמה גם לא מבטלת דליפה של מפתח שכבר עלה.")
        ]
      },
      s2b: {
        text: T("A teammate points at the sk_live_ string in the grep output: that is a Stripe secret key, and it has been in public JavaScript for at least three weeks.",
                "חבר צוות מצביע על המחרוזת sk_live_ בפלט של ה-grep: זה מפתח סודי של Stripe, והוא יושב ב-JavaScript ציבורי כבר לפחות שלושה שבועות."),
        choices: [
          c("Rotate the Stripe key now, then fix the pipeline", "להחליף עכשיו את מפתח ה-Stripe, ואז לתקן את ה-pipeline", "s3", 5,
            "Right order, after a detour.", "הסדר הנכון, אחרי עיקוף.")
        ]
      },
      s3: {
        text: T("You roll the Stripe secret key in the Stripe dashboard, move the charge call into the Cloud Run API where the key lives in Secret Manager, and check Stripe logs for calls from unknown IPs. Production keeps working with the new key. Now the pipeline: what is the durable fix?",
                "אתה מחליף את המפתח הסודי ב-dashboard של Stripe, מעביר את קריאת החיוב ל-API ב-Cloud Run שבו המפתח יושב ב-Secret Manager, ובודק בלוגים של Stripe קריאות מכתובות IP לא מוכרות. ה-production ממשיך לעבוד עם המפתח החדש. עכשיו ה-pipeline: מה התיקון שמחזיק לאורך זמן?"),
        choices: [
          c("Deploy previews to a separate shop-staging project with its own service account, build them with --mode staging (staging API, test-mode keys), and inject an X-Robots-Tag: noindex header for previews", "לעשות deploy ל-previews בפרויקט נפרד בשם shop-staging עם service account משלו, לבנות אותם עם --mode staging (API של staging, מפתחות של test mode), ולהוסיף ל-previews header של X-Robots-Tag: noindex", "s4", 20,
            "Yes: separate project = separate data, Auth and quota; per-environment build config; and crawlers are told not to index previews.",
            "כן: פרויקט נפרד = נתונים, Auth ומכסה נפרדים, הגדרות build לכל סביבה, והסורקים מקבלים הוראה לא לאנדקס previews."),
          c("Keep previews in shop-prod but add robots.txt with Disallow: /", "להשאיר את ה-previews ב-shop-prod אבל להוסיף robots.txt עם Disallow: /", "s3b", -5,
            "robots.txt in the shared build would also block your live site, and it doesn't stop previews from writing real orders.",
            "robots.txt ב-build המשותף יחסום גם את האתר החי, והוא לא עוצר את ה-previews מלכתוב הזמנות אמיתיות."),
          c("Turn off previews for good", "לכבות את ה-previews לתמיד", "s3b", 0,
            "Safe, but you lose a useful review tool. The problem is the wiring, not the feature.",
            "בטוח, אבל מאבדים כלי review שימושי. הבעיה היא החיווט, לא הפיצ'ר.")
        ]
      },
      s3b: {
        text: T("The team lead asks for a fix that keeps previews useful and can't touch production data at all.",
                "ראש הצוות מבקש תיקון שמשאיר את ה-previews שימושיים ושלא יכול לגעת בנתוני production בכלל."),
        choices: [
          c("Separate staging project + staging build mode + noindex header for previews", "פרויקט staging נפרד, build במצב staging ו-header של noindex ל-previews", "s4", 5,
            "That's the durable fix.", "זה התיקון שמחזיק.")
        ]
      },
      s4: {
        text: T("The new preview workflow is merged. You verify it on a fresh PR and clean up what was exposed.", "ה-workflow החדש של ה-previews עבר merge. אתה מאמת אותו על PR חדש ומנקה את מה שנחשף."),
        data: `      - run: npm ci && npm run build -- --mode staging
      - run: |
          jq '.hosting.headers += [{"source":"**","headers":[{"key":"X-Robots-Tag","value":"noindex, nofollow"}]}]' \\
            firebase.json > fb.tmp && mv fb.tmp firebase.json
      - uses: FirebaseExtended/action-hosting-deploy@v0
        with:
          firebaseServiceAccount: \${{ secrets.FIREBASE_SA_SHOP_STAGING }}
          projectId: shop-staging
          expires: 3d

$ curl -sI https://shop-staging--pr-316-m3c8d2qa.web.app/ | grep -i x-robots-tag
x-robots-tag: noindex, nofollow
$ curl -s https://shop-staging--pr-316-m3c8d2qa.web.app/assets/index-*.js | grep -c 'api.shop.example.com'
0`,
        choices: [
          c("Delete the old prod preview channels, remove their domains from prod Auth's authorized domains, request removal in Search Console, void the 30 test orders, and write the post-incident review", "למחוק את ה-preview channels הישנים ב-prod, להסיר את הדומיינים שלהם מה-authorized domains של Auth ב-prod, לבקש הסרה ב-Search Console, לבטל את 30 הזמנות הבדיקה ולכתוב post-incident review", "win", 20,
            "Complete: contained, fixed at the root, cleaned up, and written down so the next host migration doesn't repeat it.",
            "שלם: נבלם, תוקן בשורש, נוקה ותועד, כדי שהמעבר הבא בין hosts לא יחזור על זה."),
          c("It's fixed; move on", "זה מתוקן, ממשיכים הלאה", "lose", -10,
            "The old prod channels are still live until they expire, their domains can still sign in to prod Auth, and 30 fake orders are still in the books.",
            "ה-channels הישנים ב-prod עדיין חיים עד שיפוגו, הדומיינים שלהם עדיין יכולים להתחבר ל-Auth של prod, ו-30 הזמנות מזויפות עדיין בספרים.")
        ]
      },
      win: {
        text: T("Previews now live in a staging project with staging data and test-mode keys, carry noindex, expire in 3 days, and can't run with production credentials. The leaked key is dead and no secret is in client JavaScript anymore. Lesson for the runbook: a preview URL is public, so treat its config like production's attack surface.",
                "ה-previews יושבים עכשיו בפרויקט staging עם נתוני staging ומפתחות של test mode, מחזירים noindex, פגים אחרי 3 ימים, ולא יכולים לרוץ עם הרשאות של production. המפתח שדלף מת, ואין יותר secrets ב-JavaScript של הלקוח. הלקח ל-runbook: כתובת preview היא ציבורית, אז מתייחסים להגדרות שלה כמו למשטח התקיפה של production."),
        end: "win"
      },
      lose: {
        text: T("A week later a security researcher reports the same pattern on another preview, and the old channels are still serving. The root cause (prod project, prod config, secrets in the bundle, no noindex) was never fully addressed.",
                "שבוע אחר כך חוקר אבטחה מדווח על אותו דפוס ב-preview אחר, וה-channels הישנים עדיין מגישים. שורש הבעיה (פרויקט prod, הגדרות prod, secrets ב-bundle, בלי noindex) אף פעם לא טופל עד הסוף."),
        end: "lose"
      }
    },
    lessons: ["firebase-hosting-deep", "netlify-deep", "vercel-deep", "cloud-secrets-management"]
  });
})();
