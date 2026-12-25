window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };

/* Static/frontend hosts in depth, part 2: Netlify, Vercel, Azure Static Web Apps.
   Builds on static-platforms-compare (the comparison) and static-site-hosting (what static means).
   Facts checked against the vendors' docs in December 2026; pricing and limits change, so the text says where to verify. */
(function () {
  const T = (en, he) => ({ en, he });

  // ------------------------------------------------------------------ 1. Netlify in depth
  INFRA.lessons.push({
    id: "netlify-deep",
    track: "cloud",
    order: 165,
    icon: "🟢",
    level: 2,
    minutes: 15,
    title: T("Netlify in depth: builds and deploy contexts, atomic deploys and rollback, _redirects, Functions, CLI and credits",
             "Netlify לעומק: build ו-deploy contexts, deploys אטומיים ו-rollback, _redirects, Functions, ה-CLI וה-credits"),
    tldr: T(
      "Netlify builds your repo in a container from netlify.toml, uploads the output as an immutable atomic deploy and points the site at it, so a rollback is just publishing an older deploy. Every PR gets a Deploy Preview, branches can get branch deploys, and each context can have its own command and variables. Routing lives in _redirects/_headers or netlify.toml (status 200 = rewrite or proxy), server code in Functions (60 s) and Edge Functions (50 ms CPU). Accounts created since September 2025 pay in credits: production deploys, bandwidth and compute all draw from one balance, and a Free account that runs out is paused.",
      "Netlify בונה את ה-repo שלך בתוך container לפי netlify.toml, מעלה את הפלט כ-deploy אטומי שלא משתנה ומפנה אליו את האתר. לכן rollback הוא פשוט פרסום של deploy ישן. כל PR מקבל Deploy Preview, branches יכולים לקבל branch deploy, ולכל context יכולים להיות פקודה ומשתנים משלו. ה-routing יושב ב-_redirects וב-_headers או ב-netlify.toml (סטטוס 200 = rewrite או proxy), וקוד השרת ב-Functions (60 שניות) וב-Edge Functions (50 ms של CPU). חשבונות שנפתחו מספטמבר 2025 משלמים ב-credits: deploys ל-production, תעבורה ו-compute יורדים כולם מאותה יתרה, וחשבון Free שנגמרו לו ה-credits מושהה."
    ),
    intro: T(
      `<p>Friday afternoon. A deploy broke the checkout page, and someone opens the Netlify UI, picks yesterday's version and publishes it. The site is healthy again in seconds, and everybody goes back to work. Twenty minutes later a colleague merges an unrelated fix to a button color, and the broken checkout is back.</p>
<p>Nobody rolled anything forward on purpose. The rollback worked exactly as designed, and one more click was missing. In this lesson we'll follow a change through Netlify: the build, the snapshot that goes live, the routing rules, the server code, the domain, and the bill. By the end you'll be able to run a rollback that stays rolled back, and to find out why a deep link returns 404.</p>`,
      `<p>יום חמישי אחר הצהריים. deploy שבר את דף התשלום, ומישהו פותח את הממשק של Netlify, בוחר את הגרסה של אתמול ומפרסם אותה. האתר בריא שוב תוך שניות, וכולם חוזרים לעבוד. אחרי עשרים דקות מישהו עושה merge לתיקון לא קשור, צבע של כפתור, ודף התשלום השבור חוזר.</p>
<p>אף אחד לא העלה את הגרסה השבורה בכוונה. ה-rollback עבד בדיוק כמו שתוכנן, וחסרה לחיצה אחת. בשיעור הזה נעקוב אחרי שינוי בדרך שלו ב-Netlify: ה-build, ה-snapshot שעולה לאוויר, חוקי ה-routing, קוד השרת, הדומיין והחשבון. בסוף תדע לעשות rollback שלא מתבטל מעצמו, ולמצוא למה deep link מחזיר 404.</p>`
    ),
    analogy: T(
      "Netlify is a print shop that never overwrites. Every time you send the file, it prints a complete new edition, numbers it and keeps the old ones on the shelf. The shop window shows exactly one edition, and changing it means moving a pointer, so putting yesterday's edition back takes a second. Every proposed change gets its own proof copy for reviewers (the Deploy Preview). The catch: each edition you put in the window costs stamps from a monthly booklet (credits), and when the booklet is empty the window goes dark.",
      "Netlify הוא בית דפוס שאף פעם לא מוחק. בכל פעם שאתה שולח קובץ, הוא מדפיס מהדורה שלמה חדשה, ממספר אותה ושומר את הישנות על המדף. בחלון הראווה מוצגת מהדורה אחת בדיוק, ולהחליף אותה זה להזיז מצביע, אז להחזיר את המהדורה של אתמול לוקח שנייה. כל שינוי מוצע מקבל עותק הגהה משלו לבודקים (ה-Deploy Preview). הקאץ': כל מהדורה שאתה שם בחלון עולה בולים מפנקס חודשי (credits), וכשהפנקס נגמר, החלון נכבה."
    ),
    sections: [
      {
        h: T("From a push to a build: netlify.toml and contexts", "מ-push ל-build: הקובץ netlify.toml וה-contexts"),
        body: T(
          `<p>When you push to Git, a webhook wakes Netlify and it starts a build container. The current image is <strong>Ubuntu 24.04 "Noble"</strong>, with Node 24 by default; you choose another version in <code>.nvmrc</code>, <code>.node-version</code> or <code>NODE_VERSION</code>. Netlify runs your <code>command</code> inside <code>base</code>, and uploads the <code>publish</code> folder and any functions as a new deploy.</p>
<p>You can set all of this in the UI, but a file in the repo is reviewed and has history, and it also wins when both are set. Here is a full <code>netlify.toml</code>. Notice how <code>VITE_API_URL</code> appears twice with different values:</p>
<pre># netlify.toml
[build]
  base    = ""
  command = "npm ci &amp;&amp; npm run build"
  publish = "dist"

[build.environment]
  NODE_VERSION = "22"

[context.production.environment]
  VITE_API_URL = "https://api.example.com"

[context.deploy-preview.environment]
  VITE_API_URL = "https://api.staging.example.com"

[context.branch-deploy]
  command = "npm ci &amp;&amp; npm run build:staging"

[context."release/2.0"]        # one named branch: the most specific context wins
  command = "npm ci &amp;&amp; npm run build:rc"</pre>
<p>Those <code>[context...]</code> blocks are the main idea here. A <strong>deploy context</strong> is the reason this build is running: a merge to production, a pull request, or a push to another branch. Each context can have its own command and variables, and the most specific one wins. This is what triggers each, and the address you get:</p>
<table><tr><th>Context</th><th>Triggered by</th><th>URL</th></tr>
<tr><td><code>production</code></td><td>push to the production branch</td><td><code>my-site.netlify.app</code> + your domain</td></tr>
<tr><td><code>deploy-preview</code></td><td>a PR / MR opened or updated</td><td><code>deploy-preview-42--my-site.netlify.app</code></td></tr>
<tr><td><code>branch-deploy</code></td><td>push to another branch (if enabled)</td><td><code>staging--my-site.netlify.app</code></td></tr>
<tr><td><code>dev</code></td><td><code>netlify dev</code> on your laptop</td><td><code>localhost:8888</code></td></tr></table>
<p>So a pull request builds against the staging API without anyone changing a setting. Secrets don't belong in this file, because it's committed. Set them per context in the UI, or with <code>netlify env:set NAME value --context production</code>. The same goes for anything that Functions read at runtime.</p>
<blockquote>⚠️ Production tip: if a payment or database key has the same value in every context, every Deploy Preview of every PR talks to production. Give <code>deploy-preview</code> and <code>branch-deploy</code> their own staging values.</blockquote>
<p>The build is done. What happens at the moment it goes live?</p>`,
          `<p>כשאתה עושה push ל-Git, ה-webhook מעיר את Netlify והוא מעלה container של build. ה-image הנוכחי הוא <strong>Ubuntu 24.04 "Noble"</strong>, עם Node 24 כברירת מחדל. גרסה אחרת בוחרים ב-<code>.nvmrc</code>, ב-<code>.node-version</code> או ב-<code>NODE_VERSION</code>. Netlify מריץ את ה-<code>command</code> שלך בתוך ה-<code>base</code>, ומעלה את תיקיית ה-<code>publish</code> ואת ה-functions כ-deploy חדש.</p>
<p>אפשר להגדיר את כל זה בממשק, אבל קובץ ב-repo עובר review ויש לו היסטוריה, והוא גם מנצח כששניהם מוגדרים. הנה <code>netlify.toml</code> מלא. שים לב ש-<code>VITE_API_URL</code> מופיע פעמיים, עם ערכים שונים:</p>
<pre># netlify.toml
[build]
  base    = ""
  command = "npm ci &amp;&amp; npm run build"
  publish = "dist"

[build.environment]
  NODE_VERSION = "22"

[context.production.environment]
  VITE_API_URL = "https://api.example.com"

[context.deploy-preview.environment]
  VITE_API_URL = "https://api.staging.example.com"

[context.branch-deploy]
  command = "npm ci &amp;&amp; npm run build:staging"

[context."release/2.0"]        # one named branch: the most specific context wins
  command = "npm ci &amp;&amp; npm run build:rc"</pre>
<p>הבלוקים של <code>[context...]</code> הם הרעיון המרכזי כאן. <strong>Deploy context</strong> הוא הסיבה שבגללה ה-build הזה רץ: merge ל-production, pull request, או push ל-branch אחר. לכל context יכולים להיות פקודה ומשתנים משלו, והספציפי ביותר מנצח. זה מה שמפעיל כל אחד, והכתובת שמקבלים:</p>
<table><tr><th>Context</th><th>מה מפעיל אותו</th><th>URL</th></tr>
<tr><td><code>production</code></td><td>push ל-branch של production</td><td><code>my-site.netlify.app</code> והדומיין שלך</td></tr>
<tr><td><code>deploy-preview</code></td><td>PR או MR שנפתח או התעדכן</td><td><code>deploy-preview-42--my-site.netlify.app</code></td></tr>
<tr><td><code>branch-deploy</code></td><td>push ל-branch אחר (אם הופעל)</td><td><code>staging--my-site.netlify.app</code></td></tr>
<tr><td><code>dev</code></td><td><code>netlify dev</code> על המחשב שלך</td><td><code>localhost:8888</code></td></tr></table>
<p>כך pull request נבנה מול ה-API של staging בלי שאף אחד שינה הגדרה. secrets לא שייכים לקובץ הזה, כי הוא נכנס ל-commit. מגדירים אותם לכל context בממשק, או עם <code>netlify env:set NAME value --context production</code>. אותו דבר נכון לכל מה שה-Functions קוראות בזמן ריצה.</p>
<blockquote>⚠️ טיפ לפרודקשן: אם למפתח של תשלומים או של DB יש אותו ערך בכל context, כל Deploy Preview של כל PR מדבר עם production. תן ל-<code>deploy-preview</code> ול-<code>branch-deploy</code> ערכים משלהם, של staging.</blockquote>
<p>ה-build הסתיים. מה קורה ברגע שהוא עולה לאוויר?</p>`
        )
      },
      {
        h: T("The rollback that undid itself", "ה-rollback שהתבטל מעצמו"),
        body: T(
          `<p>Every deploy is a complete snapshot that never changes, with its own permalink: <code>&lt;deploy-id&gt;--my-site.netlify.app</code>. Publishing a deploy only points the site at that snapshot, and the CDN switches all the files at once. No visitor gets the new <code>index.html</code> with the old JS bundle. Netlify also sends <code>Cache-Control: public, max-age=0, must-revalidate</code> plus an ETag, so browsers check again and see the new deploy right away.</p>
<p>That's why <strong>rollback</strong> is so quick. You open Deploys, choose an older successful one, and click <strong>Publish deploy</strong>. No build runs, and on the credit plans it costs no credits.</p>
<p>Now to our Friday. A rollback moves the pointer, but it does <em>not</em> stop auto publishing. If the site is linked to Git and auto publishing is on, the next merge moves the pointer again, to a version built from <code>main</code>, which still contains the bug. So a real rollback has three steps:</p>
<ol><li><strong>Lock to stop auto publishing</strong> (in the Deploys list). New pushes still build, they just don't go live.</li>
<li>Publish the last good deploy.</li>
<li>Fix the bug on a branch, check its Deploy Preview, merge, and then <strong>Unlock to start auto publishing</strong> (or publish the fixed deploy by hand).</li></ol>
<p>How far back can you go? Netlify deletes old deploys after 30 days (90 on paid plans). It never deletes the published deploy, the latest successful production deploy, or the latest deploy of each branch.</p>
<blockquote>💡 Real world: this is the opposite default from Vercel, where a rollback turns off automatic promotion until you undo it (see <a href="#/lesson/vercel-deep">Vercel in depth</a>). When you move between the two, rewrite the rollback runbook too.</blockquote>
<p>The right files are live. But which file does a visitor get for each address?</p>`,
          `<p>כל deploy הוא snapshot שלם שלא משתנה, עם permalink משלו: <code>&lt;deploy-id&gt;--my-site.netlify.app</code>. לפרסם deploy זה רק להפנות את האתר ל-snapshot הזה, וה-CDN מחליף את כל הקבצים בבת אחת. אף מבקר לא מקבל את ה-<code>index.html</code> החדש עם ה-bundle הישן של ה-JS. חוץ מזה, Netlify שולח <code>Cache-Control: public, max-age=0, must-revalidate</code> ועוד ETag, כך שהדפדפנים בודקים שוב ורואים את ה-deploy החדש מיד.</p>
<p>לכן <strong>rollback</strong> כל כך מהיר. נכנסים ל-Deploys, בוחרים deploy ישן שהצליח, ולוחצים <strong>Publish deploy</strong>. שום build לא רץ, ובתוכניות ה-credits זה לא עולה credits.</p>
<p>ועכשיו ליום חמישי שלנו. rollback מזיז את המצביע, אבל <em>לא</em> עוצר את הפרסום האוטומטי. אם האתר מחובר ל-Git והפרסום האוטומטי פעיל, ה-merge הבא מזיז את המצביע שוב, לגרסה שנבנתה מ-<code>main</code>, והבאג עדיין שם. לכן ל-rollback אמיתי יש שלושה צעדים:</p>
<ol><li><strong>Lock to stop auto publishing</strong> (ברשימת ה-Deploys). גם אחרי זה push-ים חדשים נבנים, הם פשוט לא עולים לאוויר.</li>
<li>מפרסמים את ה-deploy התקין האחרון.</li>
<li>מתקנים את הבאג ב-branch, בודקים את ה-Deploy Preview שלו, עושים merge, ואז <strong>Unlock to start auto publishing</strong> (או מפרסמים ידנית את ה-deploy המתוקן).</li></ol>
<p>כמה רחוק אפשר לחזור? Netlify מוחק deploys ישנים אחרי 30 יום (90 בתוכניות בתשלום). הוא אף פעם לא מוחק את ה-deploy המפורסם, את ה-deploy האחרון שהצליח ב-production, או את ה-deploy האחרון של כל branch.</p>
<blockquote>💡 מהשטח: זו ברירת המחדל ההפוכה מ-Vercel, שם rollback מכבה את הקידום האוטומטי עד שמבטלים אותו (ראה את השיעור על <a href="#/lesson/vercel-deep">Vercel לעומק</a>). כשעוברים בין השניים, כותבים מחדש גם את ה-runbook של ה-rollback.</blockquote>
<p>הקבצים הנכונים באוויר. אבל איזה קובץ מבקר מקבל בכל כתובת?</p>`
        )
      },
      {
        h: T("Why a deep link returns 404: redirects and rewrites", "למה deep link מחזיר 404: ה-redirects וה-rewrites"),
        body: T(
          `<p>In a single-page app, <code>/settings</code> isn't a file. Unless you tell Netlify what to do with it, the answer is 404. You tell it in a file named <code>_redirects</code>, or in <code>[[redirects]]</code> blocks in <code>netlify.toml</code>. The engine reads <strong><code>_redirects</code> first and then the toml</strong>, from top to bottom, and stops at the first match. Look at the order of the lines and at the last column:</p>
<pre># dist/_redirects  (must end up in the PUBLISH folder)
/blog/:year/:slug   /posts/:slug                      301
/docs/*             /guide/:splat                     301
/v1/*               https://api.example.com/v1/:splat 200   # proxy: same origin, no CORS
/old-home           /                                 302!
/*                  /index.html                       200   # SPA fallback, keep it LAST</pre>
<p>The status decides what the visitor sees. A <code>200</code> is the interesting one, since it does two different jobs:</p>
<table><tr><th>Status</th><th>Meaning</th></tr>
<tr><td>301 (default) / 302</td><td>Redirect: the browser URL changes</td></tr>
<tr><td>200 to a local path</td><td>Rewrite: same URL, different file</td></tr>
<tr><td>200 to <code>https://...</code></td><td>Proxy: Netlify fetches the origin and streams the answer back</td></tr>
<tr><td>404</td><td>Custom not-found page for a path</td></tr></table>
<p>The last line is the <strong>SPA fallback</strong>: everything that didn't match gets <code>index.html</code>. Why doesn't it swallow <code>/assets/app.js</code>? Because by default a real file wins over a rule, and the rule is called <strong>shadowed</strong>. If you do want a rule to win over a file, add <code>!</code>, or <code>force = true</code> in the toml.</p>
<p>The same proxy rule can be written in <code>netlify.toml</code>, together with response headers:</p>
<pre># netlify.toml equivalent (global: not scoped to contexts)
[[redirects]]
  from = "/v1/*"
  to = "https://api.example.com/v1/:splat"
  status = 200

[[headers]]
  for = "/assets/*"
  [headers.values]
    Cache-Control = "public, max-age=31536000, immutable"

[[headers]]
  for = "/*"
  [headers.values]
    Content-Security-Policy = "default-src 'self'; connect-src 'self' https://api.example.com"
    X-Content-Type-Options = "nosniff"</pre>
<p>There's one surprise: unlike build settings, <code>[[redirects]]</code> and <code>[[headers]]</code> aren't scoped to a context, so they apply everywhere. If a preview needs different rules, generate <code>_redirects</code>/<code>_headers</code> in that context's build command.</p>
<blockquote>⚠️ Production tip: with Vite or React, a <code>_redirects</code> file in the repo root is not copied to <code>dist/</code>. Put it in <code>public/</code> so the build copies it, then check <code>ls dist/_redirects</code> in CI. A missing file means every deep link answers 404.</blockquote>
<p>The proxy rule sent <code>/v1/*</code> to an API somewhere else. What if you'd like to write that API here?</p>`,
          `<p>ב-SPA, הנתיב <code>/settings</code> הוא לא קובץ. אם לא תגיד ל-Netlify מה לעשות איתו, התשובה היא 404. אומרים לו בקובץ בשם <code>_redirects</code>, או בבלוקים של <code>[[redirects]]</code> ב-<code>netlify.toml</code>. המנוע קורא <strong>קודם את <code>_redirects</code> ואז את ה-toml</strong>, מלמעלה למטה, ועוצר בהתאמה הראשונה. הסתכל על סדר השורות ועל העמודה האחרונה:</p>
<pre># dist/_redirects  (must end up in the PUBLISH folder)
/blog/:year/:slug   /posts/:slug                      301
/docs/*             /guide/:splat                     301
/v1/*               https://api.example.com/v1/:splat 200   # proxy: same origin, no CORS
/old-home           /                                 302!
/*                  /index.html                       200   # SPA fallback, keep it LAST</pre>
<p>הסטטוס קובע מה המבקר רואה. המעניין הוא <code>200</code>, כי הוא עושה שתי עבודות שונות:</p>
<table><tr><th>סטטוס</th><th>משמעות</th></tr>
<tr><td>301 (ברירת מחדל) או 302</td><td>Redirect: ה-URL בדפדפן משתנה</td></tr>
<tr><td>200 לנתיב מקומי</td><td>Rewrite: אותו URL, קובץ אחר</td></tr>
<tr><td>200 ל-<code>https://...</code></td><td>Proxy: ה-Netlify מביא את התשובה מה-origin ומזרים אותה חזרה</td></tr>
<tr><td>404</td><td>דף not-found משלך לנתיב מסוים</td></tr></table>
<p>השורה האחרונה היא ה-<strong>SPA fallback</strong>: כל מה שלא התאים מקבל את <code>index.html</code>. למה היא לא בולעת את <code>/assets/app.js</code>? כי כברירת מחדל קובץ אמיתי מנצח חוק, והחוק נקרא אז <strong>מוסתר</strong> (shadowed). אם אתה כן רוצה שחוק ינצח קובץ, הוסף <code>!</code>, או <code>force = true</code> ב-toml.</p>
<p>את אותו חוק proxy אפשר לכתוב ב-<code>netlify.toml</code>, יחד עם response headers:</p>
<pre># netlify.toml equivalent (global: not scoped to contexts)
[[redirects]]
  from = "/v1/*"
  to = "https://api.example.com/v1/:splat"
  status = 200

[[headers]]
  for = "/assets/*"
  [headers.values]
    Cache-Control = "public, max-age=31536000, immutable"

[[headers]]
  for = "/*"
  [headers.values]
    Content-Security-Policy = "default-src 'self'; connect-src 'self' https://api.example.com"
    X-Content-Type-Options = "nosniff"</pre>
<p>יש כאן הפתעה אחת: בניגוד להגדרות ה-build, הבלוקים <code>[[redirects]]</code> ו-<code>[[headers]]</code> לא שייכים ל-context מסוים, אז הם חלים בכל מקום. אם preview צריך חוקים אחרים, מייצרים את <code>_redirects</code> ו-<code>_headers</code> בפקודת ה-build של אותו context.</p>
<blockquote>⚠️ טיפ לפרודקשן: עם Vite או React, קובץ <code>_redirects</code> בשורש ה-repo לא מועתק ל-<code>dist/</code>. שים אותו ב-<code>public/</code> כדי שה-build יעתיק אותו, ובדוק ב-CI עם <code>ls dist/_redirects</code>. קובץ חסר אומר שכל deep link עונה 404.</blockquote>
<p>חוק ה-proxy שלח את <code>/v1/*</code> ל-API במקום אחר. ומה אם אתה רוצה לכתוב את ה-API הזה כאן?</p>`
        )
      },
      {
        h: T("Server code: Functions, Edge Functions, and two ready-made services", "קוד שרת: Functions, Edge Functions, ושני שירותים מוכנים"),
        body: T(
          `<p>Netlify has two kinds of server code, and the difference between them is where they run. <strong>Functions</strong> run in one region, with real memory and time. <strong>Edge Functions</strong> run near the visitor, with very little CPU. Compare the limits and you'll see what each is for:</p>
<table><tr><th></th><th>Functions</th><th>Edge Functions</th></tr>
<tr><td>Runtime</td><td>Node.js (TS/JS); Go via the Lambda-compatible API</td><td>Deno (TS/JS), on Netlify's edge nodes</td></tr>
<tr><td>Where</td><td>One region (new sites: <code>cmh</code>, US East Ohio; configurable)</td><td>Close to the visitor</td></tr>
<tr><td>Limits (docs, late 2026)</td><td>60 s synchronous, 15 min background, 30 s scheduled; 1024 MB default (up to 4096); 6 MB buffered payload</td><td>50 ms CPU per request; 512 MB; 40 s to the first response header; 20 MB bundle</td></tr>
<tr><td>Default URL</td><td><code>/.netlify/functions/&lt;name&gt;</code>, or <code>config.path</code></td><td><code>config.path</code> or a declaration in <code>netlify.toml</code></td></tr>
<tr><td>Good for</td><td>APIs with secrets, webhooks, DB calls, slow jobs (background)</td><td>Geo or cookie routing, A/B, auth gates, header tweaks. They run <em>before</em> redirects</td></tr></table>
<p>Our case, calling an API with a secret token, is a job for a Function. Look at where the token comes from, and at the last line:</p>
<pre>// netlify/functions/orders.mts
import type { Config, Context } from "@netlify/functions";
export default async (req: Request, context: Context) =&gt; {
  const id = context.params.id;
  const r = await fetch(\`https://api.example.com/v1/orders/\${id}\`, {
    headers: { Authorization: \`Bearer \${Netlify.env.get("API_TOKEN")}\` }
  });
  return new Response(r.body, { status: r.status, headers: { "content-type": "application/json" } });
};
export const config: Config = { path: "/api/orders/:id" };</pre>
<p>The browser calls <code>/api/orders/42</code>, and the token stays on the server. <code>config.path</code> gives the function a clean address in place of the default <code>/.netlify/functions/orders</code>. Keep a function like this a thin adapter: put the logic in a plain module, and the Netlify-specific <code>context</code> only at the edge of the file. Then moving to another host is a small change (more on that in <a href="#/lesson/static-platforms-compare">choosing a static host</a>).</p>
<p>For two common needs you don't have to write a function. With <strong>Forms</strong>, you add <code>data-netlify="true"</code> and a <code>name</code> to a <code>&lt;form&gt;</code> in static HTML. Netlify finds it at deploy time and stores the submissions, with spam filtering. A form that only JavaScript renders isn't in the HTML, so it needs a hidden static copy.</p>
<p><strong>Identity</strong> gives you login with email and password, Google, GitHub, GitLab or Bitbucket, and JWTs that your functions can verify. It's still offered on the credit plans, while the related Git Gateway feature is deprecated. Both services are convenient, and both are things you'll rewrite if you ever leave.</p>
<p>The site is complete. Let's release it from the command line and give it a real name.</p>`,
          `<p>ב-Netlify יש שני סוגים של קוד שרת, וההבדל ביניהם הוא איפה הם רצים. <strong>Functions</strong> רצות באזור אחד, עם זיכרון וזמן של ממש. <strong>Edge Functions</strong> רצות קרוב למבקר, עם מעט מאוד CPU. השווה את המגבלות ותראה למה כל אחת מתאימה:</p>
<table><tr><th></th><th>Functions</th><th>Edge Functions</th></tr>
<tr><td>Runtime</td><td>Node.js (TS או JS), ואפשר גם Go דרך ה-API שתואם ל-Lambda</td><td>Deno (TS או JS), על שרתי ה-edge של Netlify</td></tr>
<tr><td>איפה</td><td>אזור אחד (באתרים חדשים <code>cmh</code>, מזרח ארה"ב באוהיו; אפשר לשנות)</td><td>קרוב למבקר</td></tr>
<tr><td>מגבלות (לפי התיעוד, סוף 2026)</td><td>60 שניות סינכרוני, 15 דקות ל-background, 30 שניות ל-scheduled. 1024 MB כברירת מחדל (עד 4096), ועד 6 MB של payload</td><td>50 ms של CPU לכל בקשה. 512 MB. 40 שניות עד ה-header הראשון של התשובה. bundle של 20 MB</td></tr>
<tr><td>URL ברירת מחדל</td><td><code>/.netlify/functions/&lt;name&gt;</code>, או <code>config.path</code></td><td><code>config.path</code> או הצהרה ב-<code>netlify.toml</code></td></tr>
<tr><td>טוב בשביל</td><td>APIs עם secrets, webhooks, קריאות ל-DB, עבודות איטיות (background)</td><td>Routing לפי מיקום או cookie, A/B, שער auth, שינוי headers. הן רצות <em>לפני</em> ה-redirects</td></tr></table>
<p>המקרה שלנו, קריאה ל-API עם טוקן סודי, הוא עבודה ל-Function. שים לב מאיפה מגיע הטוקן, ומה יש בשורה האחרונה:</p>
<pre>// netlify/functions/orders.mts
import type { Config, Context } from "@netlify/functions";
export default async (req: Request, context: Context) =&gt; {
  const id = context.params.id;
  const r = await fetch(\`https://api.example.com/v1/orders/\${id}\`, {
    headers: { Authorization: \`Bearer \${Netlify.env.get("API_TOKEN")}\` }
  });
  return new Response(r.body, { status: r.status, headers: { "content-type": "application/json" } });
};
export const config: Config = { path: "/api/orders/:id" };</pre>
<p>הדפדפן קורא ל-<code>/api/orders/42</code>, והטוקן נשאר בשרת. <code>config.path</code> נותן ל-function כתובת נקייה במקום ברירת המחדל <code>/.netlify/functions/orders</code>. שמור על function כזאת כמתאם דק: הלוגיקה במודול רגיל, וה-<code>context</code> הספציפי של Netlify רק בקצה הקובץ. אז מעבר ל-host אחר הוא שינוי קטן (עוד על זה בשיעור על <a href="#/lesson/static-platforms-compare">בחירת host לאתר סטטי</a>).</p>
<p>לשני צרכים נפוצים לא צריך לכתוב function. ב-<strong>Forms</strong>, מוסיפים <code>data-netlify="true"</code> ו-<code>name</code> ל-<code>&lt;form&gt;</code> ב-HTML סטטי. Netlify מוצא אותו בזמן ה-deploy ושומר את ההגשות, כולל סינון spam. טופס שרק JavaScript מצייר לא נמצא ב-HTML, ולכן הוא צריך עותק סטטי מוסתר.</p>
<p><strong>Identity</strong> נותן login עם מייל וסיסמה, או עם Google, GitHub, GitLab ו-Bitbucket, ו-JWT שה-functions שלך יכולות לאמת. הוא עדיין זמין בתוכניות ה-credits, והפיצ'ר הקשור Git Gateway הוא deprecated. שני השירותים נוחים, ואת שניהם תכתוב מחדש אם תעזוב.</p>
<p>האתר שלם. בוא נשחרר אותו משורת הפקודה וניתן לו שם אמיתי.</p>`
        )
      },
      {
        h: T("Deploying from your own CI, and connecting a domain", "לעשות deploy מה-CI שלך, ולחבר דומיין"),
        body: T(
          `<p>The CLI does everything the Git integration does, and lets you decide when. The important distinction here is between a <strong>draft</strong> deploy and <code>--prod</code>:</p>
<pre>npm i -g netlify-cli
netlify login
netlify link                           # tie this folder to an existing site
netlify dev                            # localhost:8888 with redirects, headers, functions, edge functions, env
netlify build                          # the same build Netlify runs, locally
netlify deploy --dir=dist --no-build   # DRAFT deploy: unique URL, nothing changes in production
netlify deploy --prod --dir=dist --no-build    # publish to production
netlify deploy --prod-if-unlocked --dir=dist   # respects "Lock to stop auto publishing"
netlify env:set API_TOKEN s3cr3t --context production
netlify env:list --context deploy-preview</pre>
<p><code>netlify deploy</code> runs the build locally by default, so pass <code>--no-build</code> when CI already built <code>dist/</code>. Without <code>--prod</code> you get a draft URL and production doesn't change, which makes it a safe test from CI. And <code>--prod-if-unlocked</code> is the one that respects the lock from our rollback procedure.</p>
<p>For your own domain there are two ways. With <strong>Netlify DNS</strong> you delegate the zone's NS records to Netlify, and it creates the records and the certificate. With <strong>external DNS</strong> you keep your provider, and add records there:</p>
<ul><li><strong>Subdomain</strong>: <code>CNAME my-site.netlify.app</code>.</li>
<li><strong>Apex</strong>: <code>ALIAS</code>/<code>ANAME</code>/flattened CNAME to <code>apex-loadbalancer.netlify.com</code>, or, only if your DNS can't do that, <code>A 75.2.60.5</code>.</li></ul>
<p>Once the DNS resolves to Netlify, it issues a Let's Encrypt certificate. A CAA record that leaves out <code>letsencrypt.org</code> blocks that. Netlify also redirects the other domain names (for example <code>example.com</code>) to the primary one (<code>www.example.com</code>).</p>
<blockquote>💡 Real world: lower the record's TTL to 300 s a day before you switch DNS to Netlify, and keep the old host serving until the TTL has passed twice. The scenario "SPA deep links 404 after a host migration" shows what to test before you flip it.</blockquote>
<p>Everything works. One question is left, and on Netlify it can take the site down.</p>`,
          `<p>ה-CLI עושה כל מה שהחיבור ל-Git עושה, ונותן לך להחליט מתי. ההבחנה החשובה כאן היא בין deploy של <strong>טיוטה</strong> לבין <code>--prod</code>:</p>
<pre>npm i -g netlify-cli
netlify login
netlify link                           # tie this folder to an existing site
netlify dev                            # localhost:8888 with redirects, headers, functions, edge functions, env
netlify build                          # the same build Netlify runs, locally
netlify deploy --dir=dist --no-build   # DRAFT deploy: unique URL, nothing changes in production
netlify deploy --prod --dir=dist --no-build    # publish to production
netlify deploy --prod-if-unlocked --dir=dist   # respects "Lock to stop auto publishing"
netlify env:set API_TOKEN s3cr3t --context production
netlify env:list --context deploy-preview</pre>
<p><code>netlify deploy</code> מריץ את ה-build מקומית כברירת מחדל, אז העבר <code>--no-build</code> כשה-CI כבר בנה את <code>dist/</code>. בלי <code>--prod</code> מקבלים URL של טיוטה וה-production לא משתנה, ולכן זו בדיקה בטוחה מתוך ה-CI. והאפשרות <code>--prod-if-unlocked</code> היא זו שמכבדת את הנעילה מתהליך ה-rollback שלנו.</p>
<p>לדומיין משלך יש שתי דרכים. עם <strong>Netlify DNS</strong> מעבירים את רשומות ה-NS של ה-zone ל-Netlify, והוא יוצר את הרשומות ואת התעודה. עם <strong>DNS חיצוני</strong> נשארים אצל הספק שלך ומוסיפים שם רשומות:</p>
<ul><li><strong>תת-דומיין</strong>: רושמים <code>CNAME my-site.netlify.app</code>.</li>
<li><strong>Apex</strong>: רושמים <code>ALIAS</code> או <code>ANAME</code> או CNAME שטוח ל-<code>apex-loadbalancer.netlify.com</code>, ורק אם ה-DNS שלך לא תומך בזה, <code>A 75.2.60.5</code>.</li></ul>
<p>ברגע שה-DNS מצביע על Netlify, הוא מנפיק תעודה של Let's Encrypt. רשומת CAA שלא כוללת את <code>letsencrypt.org</code> חוסמת את זה. Netlify גם מפנה את שאר הדומיינים (למשל <code>example.com</code>) לדומיין הראשי (<code>www.example.com</code>).</p>
<blockquote>💡 מהשטח: הורד את ה-TTL של הרשומה ל-300 s יום לפני שאתה מעביר את ה-DNS ל-Netlify, והשאר את ה-host הישן פעיל עד שה-TTL עבר פעמיים. התרחיש "deep links של SPA מחזירים 404 אחרי מעבר host" מראה מה לבדוק לפני שמחליפים.</blockquote>
<p>הכול עובד. נשארה שאלה אחת, וב-Netlify היא יכולה להוריד את האתר.</p>`
        )
      },
      {
        h: T("Credits: how merging too often can pause a site", "Credits: איך יותר מדי merges משהים אתר"),
        body: T(
          `<p>Before you read any number about Netlify's price, find out which model your team is on. Since <strong>September 4, 2025</strong>, new accounts get <strong>credit-based plans</strong>. Accounts created earlier stay on their legacy plan, with quotas for bandwidth and build minutes, unless they choose to switch, and the switch can't be undone. So two "Netlify Free" accounts can follow different rules.</p>
<p>On a credit plan, everything is paid from one balance. Look for what costs the most, and for what's free:</p>
<table><tr><th>Item (credit plans, docs as of late 2026)</th><th>Credits</th></tr>
<tr><td>Production deploy</td><td>15 per deploy</td></tr>
<tr><td>Bandwidth</td><td>20 per GB</td></tr>
<tr><td>Functions / compute</td><td>10 per GB-hour</td></tr>
<tr><td>Web requests</td><td>2 per 10,000</td></tr>
<tr><td>Deploy Previews, branch deploys, failed deploys, rollbacks, form submissions</td><td>0</td></tr></table>
<p>The Free plan has 300 credits/month, and that's a <strong>hard limit</strong>. Personal has 1,000 with optional auto recharge, and Pro starts at 3,000. When a Free account reaches zero, <strong>all its projects are paused</strong> and visitors see "Site not available".</p>
<p>Now do the math: 20 merges to <code>main</code> in a month = 20 × 15 = 300 credits. A small, busy team empties a Free account before a single GB is served. The table also shows the way out. Previews cost nothing, so iterate there and merge in batches. Use <code>--prod</code> from CI deliberately. And keep pages small, because each GB is 20 credits.</p>
<p>The team's usage and billing pages in the Netlify UI break the credits down by category (Netlify's "Monitor credit usage" doc shows where). Check them weekly in the first month. Read the official pricing page before you quote a number to your team, because these figures changed in 2025 and can change again.</p>
<p>Let's return to that Friday once more. The site is a pointer to a snapshot. A rollback moves the pointer, a merge moves it again, and the lock is what holds it in place. Write "lock" as the first step in the runbook, and keep a CI check that <code>dist/_redirects</code> exists.</p>
<p>It's worth seeing how another host solved the same problem the other way around, in <a href="#/lesson/vercel-deep">Vercel in depth</a>. To compare all of them, see <a href="#/lesson/static-platforms-compare">choosing a static host</a>.</p>`,
          `<p>לפני שאתה קורא מספר כלשהו על המחיר של Netlify, ברר באיזה מודל הצוות שלך נמצא. מאז <strong>4 בספטמבר 2025</strong>, חשבונות חדשים מקבלים <strong>תוכניות credits</strong>. חשבונות שנפתחו לפני כן נשארים בתוכנית ה-legacy שלהם, עם מכסות של תעבורה ושל דקות build, אלא אם הם בוחרים לעבור, ואת המעבר אי אפשר לבטל. לכן שני חשבונות "Netlify Free" יכולים לעבוד לפי חוקים שונים.</p>
<p>בתוכנית credits, הכול משולם מיתרה אחת. חפש מה עולה הכי הרבה, ומה חינם:</p>
<table><tr><th>פריט (תוכניות credits, לפי התיעוד בסוף 2026)</th><th>Credits</th></tr>
<tr><td>Deploy ל-production</td><td>15 לכל deploy</td></tr>
<tr><td>תעבורה</td><td>20 לכל GB</td></tr>
<tr><td>Functions ו-compute</td><td>10 לכל GB-hour</td></tr>
<tr><td>בקשות web</td><td>2 לכל 10,000</td></tr>
<tr><td>Deploy Previews, branch deploys, deploys שנכשלו, rollbacks, הגשות טפסים</td><td>0</td></tr></table>
<p>בתוכנית Free יש 300 credits בחודש, וזו <strong>מגבלה קשיחה</strong>. ב-Personal יש 1,000 עם אפשרות לטעינה אוטומטית, ו-Pro מתחיל ב-3,000. כשחשבון Free מגיע לאפס, <strong>כל הפרויקטים שלו מושהים</strong> והמבקרים רואים "Site not available".</p>
<p>עכשיו עשה את החשבון: 20 merges ל-<code>main</code> בחודש הם 20 כפול 15, כלומר 300 credits. צוות קטן ופעיל מרוקן חשבון Free עוד לפני שהוגש GB אחד. הטבלה מראה גם את הדרך החוצה. previews לא עולים כלום, אז עבוד שם ועשה merge במנות. השתמש ב-<code>--prod</code> מה-CI רק בכוונה. ושמור על דפים קטנים, כי כל GB הוא 20 credits.</p>
<p>דפי ה-usage וה-billing של הצוות בממשק של Netlify מפרקים את ה-credits לפי קטגוריה (המסמך "Monitor credit usage" של Netlify מראה איפה). בחודש הראשון בדוק אותם כל שבוע. קרא את דף התמחור הרשמי לפני שאתה מצטט מספר לצוות, כי המספרים האלה השתנו ב-2025 ויכולים להשתנות שוב.</p>
<p>נחזור עוד פעם אחת לאותו יום חמישי. האתר הוא מצביע ל-snapshot. rollback מזיז את המצביע, merge מזיז אותו שוב, והנעילה היא מה שמחזיק אותו במקום. כתוב "לנעול" כצעד הראשון ב-runbook, ושמור ב-CI בדיקה ש-<code>dist/_redirects</code> קיים.</p>
<p>כדאי לראות איך host אחר פתר את אותה בעיה בדרך ההפוכה, בשיעור על <a href="#/lesson/vercel-deep">Vercel לעומק</a>. כדי להשוות את כולם, קרא על <a href="#/lesson/static-platforms-compare">בחירת host לאתר סטטי</a>.</p>`
        )
      }
    ],
    diagram: "git push / PR\n     |\n     v\nbuild container (Ubuntu 24.04) --netlify.toml + context--> npm run build -> dist/ + functions\n     |\n     v\nnew deploy #N  (immutable, URL: <id>--site.netlify.app)\n     |\n     +-- PR?          -> deploy-preview-42--site.netlify.app   (0 credits)\n     +-- branch?      -> staging--site.netlify.app             (0 credits)\n     +-- production?  -> locked? --yes--> built, NOT published\n                           |no\n                           v\n                 site pointer -> deploy #N   (15 credits)\nrequest: edge functions -> _redirects -> netlify.toml redirects -> file (shadowing) -> functions",
    handsOn: [
      { cmd: "npx netlify-cli dev", what: T("Run the site locally on localhost:8888 with _redirects, _headers, Functions and Edge Functions applied, so routing bugs show up before a deploy.", "להריץ את האתר מקומית על localhost:8888 עם _redirects, _headers, Functions ו-Edge Functions, כדי שבאגים של routing יופיעו לפני deploy.") },
      { cmd: "npx netlify-cli deploy --dir=dist --no-build --json | jq -r '.deploy_url'", what: T("Upload a prebuilt dist/ as a draft deploy and print its unique URL; production is untouched.", "להעלות dist/ שכבר נבנה כ-deploy של טיוטה ולהדפיס את ה-URL הייחודי שלו. ה-production לא משתנה.") },
      { cmd: "curl -sI https://deploy-preview-42--my-site.netlify.app/dashboard/123 | grep -iE '^HTTP|x-nf-request-id|cache-control'", what: T("Check that a deep link on a Deploy Preview returns 200 through the SPA fallback, and see Netlify's request id and cache header.", "לבדוק ש-deep link ב-Deploy Preview מחזיר 200 דרך ה-SPA fallback, ולראות את ה-request id של Netlify ואת ה-header של ה-cache.") },
      { cmd: "npx netlify-cli env:list --context deploy-preview", what: T("List what a Deploy Preview will see, and confirm no production secret leaks into previews.", "לראות מה Deploy Preview יקבל, ולוודא שאף secret של production לא דולף ל-previews.") },
      { cmd: "test -f dist/_redirects && cat dist/_redirects || echo 'MISSING: deep links will 404'", what: T("A one-line CI guard: the redirects file must be in the publish folder, not only in the repo.", "בדיקה של שורה אחת ל-CI: קובץ ה-redirects חייב להיות בתיקיית ה-publish, לא רק ב-repo.") }
    ],
    mnemonic: T(
      "Build, snapshot, pointer. Rollback moves the pointer; lock it, or the next push moves it back.",
      "Build, snapshot, מצביע. Rollback מזיז את המצביע. תנעל אותו, אחרת ה-push הבא מזיז אותו בחזרה."
    ),
    pitfalls: [
      T("Keeping _redirects in the repo root while the framework publishes dist/: Netlify never sees it, and every deep link and proxied API call returns 404.",
        "להשאיר את _redirects בשורש ה-repo כשה-framework מפרסם את dist/: Netlify אף פעם לא רואה אותו, וכל deep link וכל קריאת API דרך proxy מחזירים 404."),
      T("Rolling back without locking auto publishing: the next merge goes live and quietly undoes the rollback in the middle of the incident.",
        "לעשות rollback בלי לנעול את הפרסום האוטומטי: ה-merge הבא עולה לאוויר ומבטל בשקט את ה-rollback באמצע התקלה."),
      T("One set of environment variables for all contexts: every Deploy Preview writes to the production database or charges real cards.",
        "סט אחד של משתני סביבה לכל ה-contexts: כל Deploy Preview כותב ל-DB של production או מחייב כרטיסים אמיתיים."),
      T("Assuming 'Free' means what it meant in 2024: on a credit plan each production deploy costs 15 credits and the Free plan pauses every project at zero.",
        "להניח ש-'Free' אומר מה שהוא אמר ב-2024: בתוכנית credits כל deploy ל-production עולה 15 credits, ותוכנית Free משהה את כל הפרויקטים כשמגיעים לאפס.")
    ],
    interview: [
      { q: T("A bad release is live on Netlify. Walk through the rollback.", "גרסה גרועה עלתה לאוויר ב-Netlify. תאר את ה-rollback."),
        a: T("Lock to stop auto publishing first, so a merge in progress can't overwrite the fix. Then publish the last known-good deploy from the Deploys list: it's an atomic pointer switch, no rebuild, instant. Verify with curl (status, a key asset, a deep link). Fix forward on a branch, test its Deploy Preview, merge, then publish it and unlock. Note retention: old deploys are kept 30 days (90 on paid), so a very old target may be gone.",
             "קודם Lock to stop auto publishing, כדי ש-merge שבדרך לא ידרוס את התיקון. אחר כך מפרסמים את ה-deploy התקין האחרון מרשימת ה-Deploys: זו החלפה אטומית של מצביע, בלי build מחדש, מיידית. מאמתים עם curl (סטטוס, asset חשוב, deep link). מתקנים קדימה ב-branch, בודקים את ה-Deploy Preview שלו, עושים merge, מפרסמים ומשחררים את הנעילה. לשים לב לשמירה: deploys ישנים נשמרים 30 יום (90 בתוכניות בתשלום), אז יעד ישן מאוד אולי כבר לא קיים.") },
      { q: T("Why does /* /index.html 200 not break your JS and CSS files on Netlify, and when would it?", "למה /* /index.html 200 לא שובר את קבצי ה-JS וה-CSS ב-Netlify, ומתי הוא כן ישבור?"),
        a: T("Because of shadowing: by default a rule doesn't apply when a real file exists at the path, so /assets/app.js is served as a file. It breaks if you force the rule (/* /index.html 200!), or if a hashed asset is missing (an old index.html asking for a deleted chunk gets index.html as JavaScript). Put specific rules (API proxy) above the catch-all, because the first match wins.",
             "בגלל shadowing: כברירת מחדל חוק לא חל כשיש קובץ אמיתי בנתיב, אז /assets/app.js מוגש כקובץ. זה נשבר אם מכריחים את החוק (/* /index.html 200!), או כש-asset עם hash חסר (index.html ישן שמבקש chunk שנמחק מקבל index.html במקום JavaScript). חוקים ספציפיים (ה-proxy ל-API) שמים מעל ה-catch-all, כי ההתאמה הראשונה מנצחת.") }
    ],
    quiz: [
      { q: T("You published an older deploy on Netlify to roll back. A teammate merges a PR ten minutes later. What happens?", "פרסמת deploy ישן ב-Netlify כדי לעשות rollback. עשר דקות אחר כך חבר צוות עושה merge ל-PR. מה קורה?"),
        options: [T("Nothing: a rollback pauses Git deploys automatically", "כלום: rollback משהה אוטומטית deploys מ-Git"), T("The merge builds but needs manual approval", "ה-merge נבנה אבל צריך אישור ידני"), T("If auto publishing is on, the new deploy goes live and replaces the rollback", "אם הפרסום האוטומטי פעיל, ה-deploy החדש עולה לאוויר ומחליף את ה-rollback"), T("The merge fails because the site is locked", "ה-merge נכשל כי האתר נעול")],
        answer: 2,
        explain: T("Netlify's docs warn that new Git-triggered production deploys overwrite a rolled-back version when auto publishing is on. Lock to stop auto publishing first.", "התיעוד של Netlify מזהיר ש-deploys חדשים ל-production שמגיעים מ-Git דורסים גרסה שחזרו אליה כשהפרסום האוטומטי פעיל. קודם נועלים את הפרסום האוטומטי.") },
      { q: T("Which rule proxies /v1/* to an external API without changing the browser URL?", "איזה חוק עושה proxy ל-/v1/* מול API חיצוני בלי לשנות את ה-URL בדפדפן?"),
        options: [T("/v1/*  https://api.example.com/v1/:splat  200", "/v1/*  https://api.example.com/v1/:splat  200"), T("/v1/*  https://api.example.com/v1/:splat  301", "/v1/*  https://api.example.com/v1/:splat  301"), T("/v1/*  /index.html  200", "/v1/*  /index.html  200"), T("/v1/*  https://api.example.com/v1/:splat  404", "/v1/*  https://api.example.com/v1/:splat  404")],
        answer: 0,
        explain: T("Status 200 to an absolute URL is a proxy (rewrite to another origin). 301 would redirect the browser; the third rule serves HTML for API calls.", "סטטוס 200 ל-URL מלא הוא proxy (rewrite ל-origin אחר). 301 היה מפנה את הדפדפן, והחוק השלישי מגיש HTML לקריאות API.") },
      { q: T("On a Netlify credit-based Free plan, which of these costs credits?", "בתוכנית Free מבוססת credits של Netlify, מה מהבאים עולה credits?"),
        options: [T("Opening a Deploy Preview for a PR", "פתיחה של Deploy Preview ל-PR"), T("Rolling back to an earlier deploy", "Rollback ל-deploy קודם"), T("A deploy that failed", "Deploy שנכשל"), T("A production deploy", "Deploy ל-production")],
        answer: 3,
        explain: T("Production deploys cost 15 credits each (docs, late 2026); previews, branch deploys, failed deploys and rollbacks cost 0. Bandwidth and compute also draw credits.", "כל deploy ל-production עולה 15 credits (לפי התיעוד בסוף 2026). לעומת זאת previews, branch deploys, deploys שנכשלו ו-rollbacks עולים 0. גם תעבורה ו-compute מורידים credits.") },
      { q: T("Where should the Netlify Function that calls your database with a secret token run, and why not an Edge Function?", "איפה צריכה לרוץ פונקציה של Netlify שקוראת ל-DB שלך עם token סודי, ולמה לא Edge Function?"),
        options: [T("Edge Function, because it is always faster", "Edge Function, כי היא תמיד מהירה יותר"), T("A regular Function in a region near the database: Edge Functions have a 50 ms CPU budget and run far from a single-region DB", "Function רגילה באזור קרוב ל-DB: ל-Edge Functions יש תקציב של 50 ms של CPU, והן רצות רחוק מ-DB שיושב באזור אחד"), T("In the browser, with the token in a VITE_ variable", "בדפדפן, עם ה-token במשתנה VITE_"), T("In _redirects with a 200 status", "ב-_redirects עם סטטוס 200")],
        answer: 1,
        explain: T("Functions run in one configurable region with up to 60 s; put them next to the data. Edge Functions are for fast per-request routing logic. VITE_ variables are baked into public JS.", "Functions רצות באזור אחד שאפשר להגדיר, עם עד 60 שניות, אז שמים אותן ליד הדאטה. Edge Functions מיועדות ללוגיקת routing מהירה לכל בקשה. משתני VITE_ נאפים לתוך JS ציבורי.") }
    ],
    related: ["static-platforms-compare", "static-site-hosting", "cloudflare-pages-deep", "vercel-deep", "net-http-caching", "faas-vs-container-serverless"]
  });

  // ------------------------------------------------------------------ 2. Vercel in depth
  INFRA.lessons.push({
    id: "vercel-deep",
    track: "cloud",
    order: 166,
    icon: "▲",
    level: 2,
    minutes: 15,
    title: T("Vercel in depth: framework builds, previews and promote/rollback, vercel.json, Functions on Fluid compute, caching, protection and Hobby rules",
             "Vercel לעומק: build לפי framework, previews ו-promote או rollback, vercel.json, Functions על Fluid compute, caching, הגנה וחוקי Hobby"),
    tldr: T(
      "Vercel detects your framework, builds it into a deployment, and treats every deployment as immutable: pushes make Preview deployments, the production branch gets promoted to your domains, and promote/rollback only move the domain. vercel.json handles redirects, rewrites (files win over rewrites), headers and cleanUrls. Functions run on Fluid compute in one region (iad1 unless you change it), up to 300 s on Hobby and 800 s on Pro. Variables are scoped to Production, Preview and Development. A rollback switches off automatic promotion until you undo it, and Hobby is free but for personal, non-commercial use only.",
      "Vercel מזהה את ה-framework שלך, בונה אותו ל-deployment, ומתייחס לכל deployment כאל משהו שלא משתנה: push-ים יוצרים Preview deployments, ה-branch של production מקודם לדומיינים שלך, ו-promote או rollback רק מזיזים את הדומיין. ה-vercel.json מטפל ב-redirects, ב-rewrites (קבצים מנצחים rewrites), ב-headers וב-cleanUrls. ה-Functions רצות על Fluid compute באזור אחד (iad1 אם לא משנים), עד 300 שניות ב-Hobby ועד 800 ב-Pro. משתני סביבה מוגדרים לפי Production, Preview ו-Development. פעולת rollback מכבה את הקידום האוטומטי עד שמבטלים אותו, ו-Hobby חינמי אבל רק לשימוש אישי ולא מסחרי."
    ),
    intro: T(
      `<p>Someone rolled production back last Tuesday, and it worked in seconds. A week later a developer merges a small text change. The build is green, the deployment exists, and production still shows the old text. They redeploy, clear the cache, and open a ticket: "Vercel is broken".</p>
<p>Nothing is broken. After a rollback, Vercel stops moving your domain to new deployments until somebody tells it to start again. In this lesson we'll build that picture piece by piece: what a build produces, how a domain finds a deployment, which rule answers a request, where your code runs, and what is cached. By the end you'll be able to read a "production didn't change" ticket and know where to look first.</p>`,
      `<p>מישהו עשה rollback ל-production ביום שלישי שעבר, וזה עבד תוך שניות. אחרי שבוע מפתח עושה merge לשינוי קטן בטקסט. ה-build ירוק, ה-deployment קיים, וב-production עדיין מופיע הטקסט הישן. הוא עושה redeploy, מנקה את ה-cache, ופותח קריאה: "Vercel שבור".</p>
<p>שום דבר לא שבור. אחרי rollback, הפלטפורמה מפסיקה להעביר את הדומיין שלך ל-deployments חדשים עד שמישהו אומר לה להתחיל שוב. בשיעור הזה נבנה את התמונה חלק אחרי חלק: מה build מייצר, איך דומיין מוצא deployment, איזה חוק עונה לבקשה, איפה הקוד שלך רץ, ומה נשמר ב-cache. בסוף תדע לקרוא קריאה של "ה-production לא השתנה" ולדעת איפה להסתכל קודם.</p>`
    ),
    analogy: T(
      "Vercel is a photo studio that shoots every outfit you try on and keeps every photo. The magazine cover (your domain) shows one photo; 'promote' swaps the cover, 'rollback' puts last week's cover back and, until you say otherwise, stops the studio from swapping the cover automatically. The studio knows how to light most outfits by itself (framework detection), and it has a small back room (Functions) that by default sits in one city, Washington DC, so if your wardrobe (database) is in Frankfurt, every trip to fetch a shirt crosses an ocean.",
      "Vercel הוא סטודיו לצילום שמצלם כל בגד שאתה מודד ושומר כל תמונה. השער של המגזין (הדומיין שלך) מציג תמונה אחת. 'promote' מחליף את השער, ו-'rollback' מחזיר את השער של שבוע שעבר, ועד שתגיד אחרת, גם עוצר את הסטודיו מלהחליף את השער לבד. הסטודיו יודע להאיר לבד את רוב הבגדים (זיהוי framework), ויש לו חדר אחורי קטן (Functions) שיושב כברירת מחדל בעיר אחת, וושינגטון. אז אם הארון שלך (ה-DB) בפרנקפורט, כל הליכה להביא חולצה חוצה אוקיינוס."
    ),
    sections: [
      {
        h: T("What a build produces, and where it can run", "מה build מייצר, ואיפה הוא יכול לרוץ"),
        body: T(
          `<p>When you import a repo, Vercel looks at it and picks a <strong>framework preset</strong>: Next.js, Vite, Astro, SvelteKit, Nuxt and others, or "Other" for plain HTML. The preset fills in the install command, the build command and the output folder. If the guess is wrong, or you'd like the settings to be reviewed with the code, override them in Project Settings or in <code>vercel.json</code>:</p>
<pre>{
  "$schema": "https://openapi.vercel.sh/vercel.json",
  "framework": "vite",
  "installCommand": "npm ci",
  "buildCommand": "npm run build",
  "outputDirectory": "dist",
  "regions": ["fra1"]
}</pre>
<p>The last line, <code>regions</code>, isn't about the build. It decides where your server code will run, and we'll come back to it.</p>
<p>Whatever the framework, every build ends in the same layout, the <strong>Build Output API</strong>: <code>.vercel/output/static/</code> for files, <code>.vercel/output/functions/</code> for server code, and <code>config.json</code> for routes. Since the layout is fixed, it doesn't matter who produced it. You can run <code>vercel build</code> in your own CI, with your cache and your checks, and upload the result with <code>vercel deploy --prebuilt</code>.</p>
<p>If you let Vercel build, the plan sets the limits. Look at the machine size first, because it's what you feel every day:</p>
<table><tr><th>Build limits (docs, late 2026)</th><th>Hobby</th><th>Pro</th></tr>
<tr><td>Build machine</td><td>2 vCPU, 8 GB</td><td>4 vCPU, larger machines up to 30 vCPU</td></tr>
<tr><td>Deployments per day</td><td>100</td><td>6,000</td></tr>
<tr><td>Projects</td><td>200</td><td>Unlimited</td></tr></table>
<blockquote>💡 Real world: a Next.js app is Vercel's home turf (its adapter knows ISR, image optimization and middleware). A Vite SPA is "just files" here, and the only Vercel-specific piece you need is one rewrite for deep links.</blockquote>
<p>We have a deployment. How do visitors reach it?</p>`,
          `<p>כשמייבאים repo, הפלטפורמה מסתכלת עליו ובוחרת <strong>framework preset</strong>: Next.js, Vite, Astro, SvelteKit, Nuxt ועוד, או "Other" ל-HTML פשוט. ה-preset ממלא את פקודת ההתקנה, את פקודת ה-build ואת תיקיית הפלט. אם הניחוש שגוי, או שאתה רוצה שההגדרות יעברו review יחד עם הקוד, דורסים אותן ב-Project Settings או ב-<code>vercel.json</code>:</p>
<pre>{
  "$schema": "https://openapi.vercel.sh/vercel.json",
  "framework": "vite",
  "installCommand": "npm ci",
  "buildCommand": "npm run build",
  "outputDirectory": "dist",
  "regions": ["fra1"]
}</pre>
<p>השורה האחרונה, <code>regions</code>, לא קשורה ל-build. היא קובעת איפה קוד השרת שלך ירוץ, ועוד נחזור אליה.</p>
<p>בכל framework, כל build מסתיים באותו מבנה, ה-<strong>Build Output API</strong>: התיקייה <code>.vercel/output/static/</code> לקבצים, התיקייה <code>.vercel/output/functions/</code> לקוד שרת, והקובץ <code>config.json</code> ל-routes. המבנה קבוע, ולכן לא משנה מי יצר אותו. אפשר להריץ <code>vercel build</code> ב-CI שלך, עם ה-cache והבדיקות שלך, ולהעלות את התוצאה עם <code>vercel deploy --prebuilt</code>.</p>
<p>אם Vercel בונה בשבילך, התוכנית קובעת את המגבלות. הסתכל קודם על גודל המכונה, כי אותו מרגישים כל יום:</p>
<table><tr><th>מגבלות build (לפי התיעוד, סוף 2026)</th><th>Hobby</th><th>Pro</th></tr>
<tr><td>מכונת build</td><td>2 vCPU ו-8 GB</td><td>4 vCPU, ומכונות גדולות יותר עד 30 vCPU</td></tr>
<tr><td>Deployments ביום</td><td>100</td><td>6,000</td></tr>
<tr><td>פרויקטים</td><td>200</td><td>ללא הגבלה</td></tr></table>
<blockquote>💡 מהשטח: אפליקציית Next.js היא המגרש הביתי של Vercel (ה-adapter שלו מכיר ISR, אופטימיזציה של תמונות ו-middleware). SPA של Vite הוא פה "רק קבצים", והחלק היחיד שספציפי ל-Vercel שתצטרך הוא rewrite אחד ל-deep links.</blockquote>
<p>יש לנו deployment. איך המבקרים מגיעים אליו?</p>`
        )
      },
      {
        h: T("Domains are aliases: preview, promote and rollback", "דומיינים הם כינויים: preview, promote ו-rollback"),
        body: T(
          `<p>A deployment never changes after it's built. What moves is the domain, which is only an alias that points at one of the deployments. Everything in this section follows from that.</p>
<p>With Git connected, every push to a non-production branch creates a <strong>Preview deployment</strong>. It has a unique URL, plus a stable alias for the branch (<code>&lt;project&gt;-git-&lt;branch&gt;-&lt;team&gt;.vercel.app</code>). A push to the production branch creates a production deployment and <strong>auto-assigns</strong> your production domains to it. The CLI lets you do the two steps, build and move, separately. Notice which of these commands move a domain:</p>
<pre>vercel                    # preview deployment of the current folder
vercel --prod             # production deployment, domains assigned
vercel --prod --skip-domain   # production build, domains NOT moved yet (staged)
vercel promote https://my-app-abc123-team.vercel.app   # move production domains to it
vercel rollback           # back to the previous production deployment
vercel rollback https://my-app-old999-team.vercel.app  # Pro: any eligible deployment</pre>
<p>The third command is the useful surprise. <code>--skip-domain</code> builds for production but doesn't move the domains, so you can test the real thing on its own URL and then <code>promote</code> it on purpose.</p>
<p>Rollback uses the same mechanism, with side effects worth knowing before an incident (from the Vercel docs):</p>
<ul><li>It's instant: the domains point back at an older deployment. No build.</li>
<li><strong>Auto-assignment of production domains is turned off.</strong> New pushes to <code>main</code> still build, but they don't go live until you <em>undo</em> the rollback by promoting a deployment (<code>vercel promote</code> or the Manage button).</li>
<li>Environment variables are not rolled forward: the old deployment keeps the values it was built with.</li>
<li>Hobby can only roll back to the immediately previous production deployment. Pro and Enterprise can pick any deployment that was once production, as long as the retention policy hasn't deleted it.</li>
<li>Rollbacks and promotions run one at a time per project. A second rollback during one returns <code>409 Conflict</code> from the API.</li></ul>
<p>The second bullet is the ticket from the opening. It protects you, since a merge in the middle of an incident can't bring the bug back, but only if everyone knows it's there.</p>
<blockquote>⚠️ Production tip: write "undo the rollback" as the last step of your incident runbook. The classic follow-up incident is "deploys are broken": they aren't, auto-assignment is still off from last week's rollback.</blockquote>
<p>The domain now points at a deployment. Who decides which file or function inside it answers?</p>`,
          `<p>deployment לא משתנה אחרי שנבנה. מה שזז הוא הדומיין, שהוא רק כינוי שמצביע על אחד ה-deployments. כל מה שיש בחלק הזה נובע מכך.</p>
<p>כש-Git מחובר, כל push ל-branch שהוא לא production יוצר <strong>Preview deployment</strong>. יש לו URL ייחודי, ועוד כינוי קבוע ל-branch (<code>&lt;project&gt;-git-&lt;branch&gt;-&lt;team&gt;.vercel.app</code>). push ל-branch של production יוצר production deployment ו<strong>מקצה אליו אוטומטית</strong> את דומייני ה-production שלך. ה-CLI מאפשר לעשות את שני הצעדים, לבנות ולהזיז, בנפרד. שים לב אילו מהפקודות האלה מזיזות דומיין:</p>
<pre>vercel                    # preview deployment of the current folder
vercel --prod             # production deployment, domains assigned
vercel --prod --skip-domain   # production build, domains NOT moved yet (staged)
vercel promote https://my-app-abc123-team.vercel.app   # move production domains to it
vercel rollback           # back to the previous production deployment
vercel rollback https://my-app-old999-team.vercel.app  # Pro: any eligible deployment</pre>
<p>הפקודה השלישית היא ההפתעה המועילה. <code>--skip-domain</code> בונה ל-production אבל לא מזיז את הדומיינים, כך שאפשר לבדוק את הדבר האמיתי ב-URL שלו, ואז לעשות לו <code>promote</code> בכוונה.</p>
<p>rollback משתמש באותו מנגנון, עם תופעות לוואי שכדאי להכיר לפני תקלה (לפי התיעוד של Vercel):</p>
<ul><li>הוא מיידי: הדומיינים מצביעים שוב על deployment ישן. בלי build.</li>
<li><strong>ההקצאה האוטומטית של דומייני production נכבית.</strong> push-ים חדשים ל-<code>main</code> עדיין נבנים, אבל לא עולים לאוויר עד ש<em>מבטלים</em> את ה-rollback על ידי promote ל-deployment (<code>vercel promote</code> או הכפתור Manage).</li>
<li>משתני סביבה לא מתעדכנים: ה-deployment הישן נשאר עם הערכים שאיתם הוא נבנה.</li>
<li>ב-Hobby אפשר לחזור רק ל-production deployment הקודם בדיוק. ב-Pro וב-Enterprise אפשר לבחור כל deployment שהיה פעם production, כל עוד מדיניות השמירה לא מחקה אותו.</li>
<li>פעולות rollback ו-promote רצות אחת בכל פעם לכל פרויקט. rollback שני בזמן שאחד רץ מחזיר <code>409 Conflict</code> מה-API.</li></ul>
<p>הסעיף השני הוא הקריאה מהפתיחה. הוא מגן עליך, כי merge באמצע תקלה לא יכול להחזיר את הבאג, אבל רק אם כולם יודעים שהוא שם.</p>
<blockquote>⚠️ טיפ לפרודקשן: כתוב "לבטל את ה-rollback" כצעד האחרון ב-runbook של התקלה. התקלה הקלאסית שבאה אחרי זה היא "ה-deploys שבורים": הם לא שבורים, ההקצאה האוטומטית פשוט עדיין כבויה מה-rollback של שבוע שעבר.</blockquote>
<p>הדומיין מצביע עכשיו על deployment. מי מחליט איזה קובץ או איזו function בתוכו עונים?</p>`
        )
      },
      {
        h: T("Which rule answers a request: vercel.json", "איזה חוק עונה לבקשה: הקובץ vercel.json"),
        body: T(
          `<p>For a site that isn't Next.js, routing lives in <code>vercel.json</code>. This file has an old blog address, a proxy to an API, an SPA and cache headers. Look at the two <code>rewrites</code>, and ask yourself why the second one doesn't break the assets:</p>
<pre>{
  "$schema": "https://openapi.vercel.sh/vercel.json",
  "cleanUrls": true,
  "trailingSlash": false,
  "redirects": [
    { "source": "/blog/:slug", "destination": "/posts/:slug", "permanent": true }
  ],
  "rewrites": [
    { "source": "/v1/:path*", "destination": "https://api.example.com/v1/:path*" },
    { "source": "/(.*)", "destination": "/index.html" }
  ],
  "headers": [
    { "source": "/assets/(.*)",
      "headers": [{ "key": "Cache-Control", "value": "public, max-age=31536000, immutable" }] },
    { "source": "/(.*)",
      "headers": [{ "key": "Content-Security-Policy", "value": "default-src 'self'; connect-src 'self' https://api.example.com" }] }
  ]
}</pre>
<p>The answer is the <strong>order</strong>. Redirects and headers are applied first, then the filesystem, then rewrites. A file that exists is served before any rewrite, so the catch-all SPA rewrite doesn't swallow <code>/assets/app.js</code>. Among rewrites the first match wins, which is why the specific rule sits above the catch-all.</p>
<p>The other settings are smaller, but each has a detail people miss:</p>
<ul><li><strong>permanent</strong>: <code>true</code> = 308, <code>false</code> = 307 (Vercel uses the method-preserving codes).</li>
<li><strong>cleanUrls</strong>: <code>/about.html</code> is served at <code>/about</code>, and the <code>.html</code> URL redirects to the clean one.</li>
<li><strong>External rewrites</strong> make Vercel a reverse proxy. For projects created on or after April 6, 2026, Vercel honors the upstream's <code>Cache-Control</code>/<code>CDN-Cache-Control</code>, so an API that sends <code>max-age</code> by mistake gets cached at the CDN. Older projects keep the old uncached behavior unless they opt in.</li></ul>
<p>Later we'll meet middleware, which can do all of this in code. Vercel's own docs say to prefer these static rules when no logic is needed, because they run on the CDN without invoking anything.</p>
<blockquote>⚠️ Production tip: the <code>/(.*)</code> → <code>/index.html</code> rewrite is for plain SPAs (Vite, CRA). In a Next.js app, routing belongs in <code>next.config.js</code>; a catch-all rewrite there sends API routes and pages to the wrong place.</blockquote>
<p>Files and rules cover the static part. What about a request that needs code?</p>`,
          `<p>באתר שהוא לא Next.js, ה-routing נמצא ב-<code>vercel.json</code>. בקובץ הזה יש כתובת ישנה של בלוג, proxy ל-API, אפליקציית SPA ו-headers של cache. הסתכל על שני ה-<code>rewrites</code>, ושאל את עצמך למה השני לא שובר את ה-assets:</p>
<pre>{
  "$schema": "https://openapi.vercel.sh/vercel.json",
  "cleanUrls": true,
  "trailingSlash": false,
  "redirects": [
    { "source": "/blog/:slug", "destination": "/posts/:slug", "permanent": true }
  ],
  "rewrites": [
    { "source": "/v1/:path*", "destination": "https://api.example.com/v1/:path*" },
    { "source": "/(.*)", "destination": "/index.html" }
  ],
  "headers": [
    { "source": "/assets/(.*)",
      "headers": [{ "key": "Cache-Control", "value": "public, max-age=31536000, immutable" }] },
    { "source": "/(.*)",
      "headers": [{ "key": "Content-Security-Policy", "value": "default-src 'self'; connect-src 'self' https://api.example.com" }] }
  ]
}</pre>
<p>התשובה היא ה<strong>סדר</strong>. קודם מופעלים redirects ו-headers, אחר כך מערכת הקבצים, ורק אז rewrites. קובץ שקיים מוגש לפני כל rewrite, ולכן ה-rewrite הכללי של ה-SPA לא בולע את <code>/assets/app.js</code>. בין ה-rewrites ההתאמה הראשונה מנצחת, ובגלל זה החוק הספציפי יושב מעל ה-catch-all.</p>
<p>שאר ההגדרות קטנות יותר, אבל בכל אחת יש פרט שמפספסים:</p>
<ul><li><strong>permanent</strong>: הערך <code>true</code> נותן 308, והערך <code>false</code> נותן 307 (Vercel משתמש בקודים ששומרים על ה-method).</li>
<li><strong>cleanUrls</strong>: הקובץ <code>/about.html</code> מוגש ב-<code>/about</code>, וה-URL עם <code>.html</code> מופנה לכתובת הנקייה.</li>
<li><strong>Rewrites חיצוניים</strong> הופכים את Vercel ל-reverse proxy. בפרויקטים שנוצרו מ-6 באפריל 2026 והלאה, Vercel מכבד את ה-<code>Cache-Control</code> ואת ה-<code>CDN-Cache-Control</code> של ה-upstream, אז API ששולח <code>max-age</code> בטעות נשמר ב-cache של ה-CDN. פרויקטים ישנים נשארים בהתנהגות הישנה, בלי cache, אלא אם הפעילו את זה.</li></ul>
<p>בהמשך נפגוש middleware, שיכול לעשות את כל זה בקוד. התיעוד של Vercel עצמו אומר להעדיף את החוקים הסטטיים האלה כשלא צריך לוגיקה, כי הם רצים ב-CDN בלי להפעיל שום קוד.</p>
<blockquote>⚠️ טיפ לפרודקשן: ה-rewrite של <code>/(.*)</code> ל-<code>/index.html</code> מיועד ל-SPA פשוט (Vite, CRA). באפליקציית Next.js ה-routing שייך ל-<code>next.config.js</code>, ו-rewrite כללי שולח שם API routes ודפים למקום הלא נכון.</blockquote>
<p>קבצים וחוקים מכסים את החלק הסטטי. ומה עם בקשה שצריכה קוד?</p>`
        )
      },
      {
        h: T("Where your code runs: Functions, regions and middleware", "איפה הקוד שלך רץ: Functions, אזורים ו-middleware"),
        body: T(
          `<p>In a non-Next project, files under <code>api/</code> become functions (<code>api/orders.ts</code> → <code>/api/orders</code>), and frameworks generate theirs. The official runtimes include Node.js, Bun and Python (and Go and Ruby).</p>
<p>New projects run on <strong>Fluid compute</strong>. One instance serves many concurrent requests, like a small server. You pay for <strong>active CPU</strong>, so time spent waiting for a DB or an LLM doesn't count, plus provisioned memory. The limits depend on the plan, and the duration row is the one people hit:</p>
<table><tr><th>Limit (Fluid compute, docs late 2026)</th><th>Hobby</th><th>Pro / Enterprise</th></tr>
<tr><td>Max duration</td><td>300 s (default and max)</td><td>300 s default, up to 800 s (1800 s in beta)</td></tr>
<tr><td>Memory / CPU</td><td>2 GB / 1 vCPU</td><td>up to 4 GB / 2 vCPU</td></tr>
<tr><td>Regions</td><td>one</td><td>one by default, multiple allowed</td></tr>
<tr><td>Request / response body</td><td colspan="2">4.5 MB (streamed responses exempt); bundle 250 MB (Python 500 MB)</td></tr></table>
<p>A function that runs too long returns <code>504 FUNCTION_INVOCATION_TIMEOUT</code>.</p>
<p>Now back to <code>regions</code>, the setting people forget. The default is <code>iad1</code> (Washington DC). If the database is in Frankfurt, every query crosses the Atlantic, roughly 90 ms per round trip. A request that makes 10 queries spends about 0.9 s only on travel. Set <code>"regions": ["fra1"]</code> and that time is gone, with no change to the code.</p>
<p><strong>Routing Middleware</strong> is different: it runs before the cache, on every matching request. It fits auth gates, A/B assignment and geo redirects. It runs on Node.js by default, or on Bun or Python; the older edge runtime is limited to 50 ms of CPU on average. In this example, look at the <code>matcher</code> line before you read the function:</p>
<pre>// middleware.ts at the project root (non-Next.js project)
import { next } from '@vercel/functions';
export const config = { matcher: ['/dashboard/:path*'] };
export default function middleware(request: Request) {
  const cookie = request.headers.get('cookie') ?? '';
  if (!cookie.includes('session=')) {
    return Response.redirect(new URL('/login', request.url), 307);
  }
  return next();
}</pre>
<p>A visitor without a <code>session=</code> cookie is redirected to the login page, and everyone else continues with <code>next()</code>. Without the matcher this would run on every asset request too, and you'd pay for each one. Remember also that this checks only that a cookie exists. The API still has to verify the session.</p>
<p>In Next.js 16 the same file is called <code>proxy.ts</code>. Non-framework projects can also point <code>vercel.json</code>'s <code>proxy</code> property at an entrypoint.</p>
<p>The fastest function is the one that doesn't run at all. When does the CDN answer in its place?</p>`,
          `<p>בפרויקט שהוא לא Next, קבצים תחת <code>api/</code> הופכים ל-functions (<code>api/orders.ts</code> נהיה <code>/api/orders</code>), ו-frameworks מייצרים את שלהם. ה-runtimes הרשמיים כוללים Node.js, Bun ו-Python (וגם Go ו-Ruby).</p>
<p>פרויקטים חדשים רצים על <strong>Fluid compute</strong>. instance אחד משרת הרבה בקשות במקביל, כמו שרת קטן. משלמים על <strong>active CPU</strong>, כך שזמן המתנה ל-DB או ל-LLM לא נספר, ועוד על זיכרון מוקצה. המגבלות תלויות בתוכנית, ובשורה של משך הזמן נתקלים הכי הרבה:</p>
<table><tr><th>מגבלה (Fluid compute, לפי התיעוד בסוף 2026)</th><th>Hobby</th><th>Pro או Enterprise</th></tr>
<tr><td>משך מקסימלי</td><td>300 שניות (ברירת מחדל ומקסימום)</td><td>300 שניות כברירת מחדל, עד 800 (1800 ב-beta)</td></tr>
<tr><td>זיכרון ו-CPU</td><td>2 GB ו-1 vCPU</td><td>עד 4 GB ו-2 vCPU</td></tr>
<tr><td>אזורים</td><td>אחד</td><td>אחד כברירת מחדל, אפשר כמה</td></tr>
<tr><td>גוף בקשה ותשובה</td><td colspan="2">4.5 MB (תשובות ב-streaming פטורות), ו-bundle של עד 250 MB (ב-Python 500 MB)</td></tr></table>
<p>function שרצה יותר מדי זמן מחזירה <code>504 FUNCTION_INVOCATION_TIMEOUT</code>.</p>
<p>ועכשיו חזרה ל-<code>regions</code>, ההגדרה שאנשים שוכחים. ברירת המחדל היא <code>iad1</code> (וושינגטון). אם ה-DB בפרנקפורט, כל query חוצה את האוקיינוס, בערך 90 ms לכל round trip. בקשה שעושה 10 queries מבזבזת כ-0.9 שניות רק על הדרך. הגדר <code>"regions": ["fra1"]</code> והזמן הזה נעלם, בלי שום שינוי בקוד.</p>
<p><strong>Routing Middleware</strong> הוא משהו אחר: הוא רץ לפני ה-cache, על כל בקשה שמתאימה. הוא מתאים לשערי auth, לחלוקה ל-A/B ולהפניות לפי מיקום. כברירת מחדל הוא רץ על Node.js, ואפשר גם על Bun או Python. ה-runtime הישן של edge מוגבל ל-50 ms של CPU בממוצע. בדוגמה הזאת, הסתכל על השורה של <code>matcher</code> לפני שאתה קורא את הפונקציה:</p>
<pre>// middleware.ts at the project root (non-Next.js project)
import { next } from '@vercel/functions';
export const config = { matcher: ['/dashboard/:path*'] };
export default function middleware(request: Request) {
  const cookie = request.headers.get('cookie') ?? '';
  if (!cookie.includes('session=')) {
    return Response.redirect(new URL('/login', request.url), 307);
  }
  return next();
}</pre>
<p>מבקר בלי cookie של <code>session=</code> מופנה לדף ה-login, וכל השאר ממשיכים עם <code>next()</code>. בלי ה-matcher הקוד הזה היה רץ גם על כל בקשה ל-asset, והיית משלם על כל אחת. זכור גם שהוא בודק רק שקיים cookie. ה-API עדיין חייב לאמת את ה-session.</p>
<p>ב-Next.js 16 אותו קובץ נקרא <code>proxy.ts</code>. פרויקטים בלי framework יכולים גם להפנות את המאפיין <code>proxy</code> ב-<code>vercel.json</code> לקובץ הכניסה.</p>
<p>ה-function הכי מהירה היא זו שלא רצה בכלל. מתי ה-CDN עונה במקומה?</p>`
        )
      },
      {
        h: T("What the CDN keeps: cache headers and ISR", "מה ה-CDN שומר: headers של cache ו-ISR"),
        body: T(
          `<p>Static files are served from the CDN, and each deployment has its own cache, so a new deployment never mixes old and new files. Function responses are another story: they're cached <strong>only if you say so</strong>. There are three headers for that, and the difference is who listens to them:</p>
<table><tr><th>Header</th><th>Who obeys it</th></tr>
<tr><td><code>Vercel-CDN-Cache-Control</code></td><td>Only Vercel's CDN</td></tr>
<tr><td><code>CDN-Cache-Control</code></td><td>Vercel and other CDNs in front of it</td></tr>
<tr><td><code>Cache-Control: s-maxage=60, stale-while-revalidate=300</code></td><td>Shared caches (CDN); browsers use <code>max-age</code></td></tr></table>
<p>For an API whose answer is the same for everyone, the last one is usually enough. Here the CDN keeps the prices for a minute:</p>
<pre>// api/prices.ts: CDN keeps it 60 s, then serves stale for up to 5 min while refreshing
export default async function handler() {
  const prices = await loadPrices();
  return Response.json(prices, {
    headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300' }
  });
}</pre>
<p>During the first 60 seconds, no request reaches your function. For the next 5 minutes visitors get the old answer immediately, while a new one is prepared in the background. Your database sees about one call a minute, no matter how many visitors there are.</p>
<p><strong>ISR</strong> (Incremental Static Regeneration) is the same idea for whole pages, in Next.js and some other framework adapters. A page is generated at build time or on the first request, and stored. It's regenerated in the background after <code>revalidate</code> seconds, or right away when your code calls <code>revalidatePath</code>/<code>revalidateTag</code>, for example from a CMS webhook. In Next.js it takes one line:</p>
<pre>// app/products/[id]/page.tsx (Next.js App Router)
export const revalidate = 300;   // regenerate at most every 5 minutes</pre>
<p>The visitor who arrives after expiry gets the stale page instantly, and the next one gets the new page. So an editor who publishes and refreshes once may still see the old text, and that's normal.</p>
<p>When you aren't sure what happened, read the <code>x-vercel-cache</code> response header: <code>HIT</code>, <code>MISS</code>, <code>STALE</code>, <code>PRERENDER</code>, <code>REVALIDATED</code>.</p>
<blockquote>⚠️ Production tip: never put <code>s-maxage</code> on a response that depends on the user's cookie or <code>Authorization</code> header. The CDN key doesn't include them by default, and user A's page gets served to user B. See <a href="#/lesson/net-http-caching">the lesson on HTTP caching</a>.</blockquote>
<p>What's left is what surrounds the code: secrets, who may see a preview, and whether you're allowed to be on the free plan at all.</p>`,
          `<p>קבצים סטטיים מוגשים מה-CDN, ולכל deployment יש cache משלו, אז deployment חדש אף פעם לא מערבב קבצים ישנים וחדשים. עם תשובות של functions הסיפור אחר: הן נשמרות ב-cache <strong>רק אם אתה מבקש</strong>. יש לזה שלושה headers, וההבדל הוא מי מקשיב להם:</p>
<table><tr><th>Header</th><th>מי מציית לו</th></tr>
<tr><td><code>Vercel-CDN-Cache-Control</code></td><td>רק ה-CDN של Vercel</td></tr>
<tr><td><code>CDN-Cache-Control</code></td><td>Vercel ו-CDNs אחרים שלפניו</td></tr>
<tr><td><code>Cache-Control: s-maxage=60, stale-while-revalidate=300</code></td><td>Caches משותפים (CDN). דפדפנים משתמשים ב-<code>max-age</code></td></tr></table>
<p>ל-API שהתשובה שלו זהה לכולם, האחרון בדרך כלל מספיק. כאן ה-CDN שומר את המחירים לדקה:</p>
<pre>// api/prices.ts: CDN keeps it 60 s, then serves stale for up to 5 min while refreshing
export default async function handler() {
  const prices = await loadPrices();
  return Response.json(prices, {
    headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300' }
  });
}</pre>
<p>ב-60 השניות הראשונות שום בקשה לא מגיעה ל-function שלך. ב-5 הדקות שאחריהן המבקרים מקבלים מיד את התשובה הישנה, בזמן שחדשה מוכנה ברקע. ה-DB שלך רואה בערך קריאה אחת בדקה, בלי קשר למספר המבקרים.</p>
<p><strong>ISR</strong> (Incremental Static Regeneration) הוא אותו רעיון לדפים שלמים, ב-Next.js ובחלק מה-adapters של frameworks אחרים. דף נוצר בזמן ה-build או בבקשה הראשונה, ונשמר. הוא נוצר מחדש ברקע אחרי <code>revalidate</code> שניות, או מיד כשהקוד שלך קורא ל-<code>revalidatePath</code> או ל-<code>revalidateTag</code>, למשל מ-webhook של CMS. ב-Next.js זו שורה אחת:</p>
<pre>// app/products/[id]/page.tsx (Next.js App Router)
export const revalidate = 300;   // regenerate at most every 5 minutes</pre>
<p>המבקר שמגיע אחרי שהתוקף עבר מקבל מיד את הדף הישן, והמבקר הבא מקבל את החדש. לכן עורך שמפרסם ומרענן פעם אחת עלול עדיין לראות את הטקסט הישן, וזה תקין.</p>
<p>כשלא ברור מה קרה, קרא את ה-header בשם <code>x-vercel-cache</code> בתשובה: <code>HIT</code>, <code>MISS</code>, <code>STALE</code>, <code>PRERENDER</code> או <code>REVALIDATED</code>.</p>
<blockquote>⚠️ טיפ לפרודקשן: אף פעם אל תשים <code>s-maxage</code> על תשובה שתלויה ב-cookie של המשתמש או ב-header של <code>Authorization</code>. מפתח ה-cache של ה-CDN לא כולל אותם כברירת מחדל, והדף של משתמש א' מוגש למשתמש ב'. ראה את <a href="#/lesson/net-http-caching">השיעור על HTTP caching</a>.</blockquote>
<p>נשאר מה שמסביב לקוד: secrets, מי רשאי לראות preview, והאם מותר לך בכלל להיות בתוכנית החינמית.</p>`
        )
      },
      {
        h: T("Variables, protected previews, and who may use Hobby", "משתנים, previews מוגנים, ומי רשאי להשתמש ב-Hobby"),
        body: T(
          `<p><strong>Variables</strong> are scoped to <strong>Production</strong>, <strong>Preview</strong> (optionally per branch) and <strong>Development</strong>, and Pro adds custom environments such as <code>staging</code>. Vercel also injects its own: <code>VERCEL_ENV</code> (<code>production</code>/<code>preview</code>/<code>development</code>), <code>VERCEL_URL</code> and <code>VERCEL_GIT_COMMIT_SHA</code>. These are the commands you'll use; note that the last two pull different sets of values:</p>
<pre>vercel env add DATABASE_URL production      # prompts for the value
vercel env ls
vercel env pull .env.local                  # Development values for local work
vercel pull --yes --environment=preview     # settings + .vercel/.env.preview.local for 'vercel build'</pre>
<p>A change applies only to new deployments. That follows from "deployments never change", so redeploy after editing. Also, anything prefixed <code>NEXT_PUBLIC_</code> or <code>VITE_</code> is baked into the JS bundle at build time. It's public, and frozen per deployment, so no secret belongs there.</p>
<p><strong>Deployment Protection</strong> decides who can open a preview. <em>Vercel Authentication</em> (all plans) lets only logged-in members of your team in. New projects protect preview and generated deployment URLs by default, not your production domain. <em>Password Protection</em> is a paid Pro add-on, and trusted IP ranges are an Enterprise feature.</p>
<p>What about end-to-end tests in CI, which can't log in? Create a <em>Protection Bypass for Automation</em> secret and send it as the <code>x-vercel-protection-bypass</code> header.</p>
<p><strong>Hobby</strong> is free but, per Vercel's terms, only for <strong>personal or non-commercial use</strong>. The fair-use guidelines count, for example, a site whose main purpose is ads or affiliate links as commercial, and Vercel tells you to ask support when in doubt. A company landing page or a client project belongs on Pro (priced per developer seat plus usage).</p>
<p>There are also monthly limits: 100 GB of Fast Data Transfer, 1M function invocations, 4 hours of active CPU and 360 GB-hours of memory. Go over and Vercel <strong>can pause the team</strong>, usually until 30 days have passed, and a paused team doesn't resume by itself.</p>
<p>Now the ticket from the opening takes one minute. The build is green, so the deployment exists, so the question is where the domain points. Check whether the last production change was a rollback, and if it was, promote the new deployment. If you remember one thing, let it be this: deployments never change, and only the domain moves.</p>
<p>For the host with the opposite default after a rollback, read <a href="#/lesson/netlify-deep">Netlify in depth</a>. To choose between them, see <a href="#/lesson/static-platforms-compare">choosing a static host</a>.</p>`,
          `<p><strong>משתני סביבה</strong> מוגדרים לפי <strong>Production</strong>, <strong>Preview</strong> (אפשר גם לפי branch) ו-<strong>Development</strong>, וב-Pro יש גם סביבות משלך, כמו <code>staging</code>. Vercel גם מזריק משתנים משלו: את <code>VERCEL_ENV</code> (<code>production</code>, <code>preview</code> או <code>development</code>), את <code>VERCEL_URL</code> ואת <code>VERCEL_GIT_COMMIT_SHA</code>. אלה הפקודות שתשתמש בהן. שים לב ששתי האחרונות מושכות ערכים שונים:</p>
<pre>vercel env add DATABASE_URL production      # prompts for the value
vercel env ls
vercel env pull .env.local                  # Development values for local work
vercel pull --yes --environment=preview     # settings + .vercel/.env.preview.local for 'vercel build'</pre>
<p>שינוי חל רק על deployments חדשים. זה נובע מכך ש-deployments לא משתנים, אז עושים redeploy אחרי עריכה. בנוסף, כל משתנה שמתחיל ב-<code>NEXT_PUBLIC_</code> או ב-<code>VITE_</code> נאפה לתוך ה-bundle של ה-JS בזמן ה-build. הוא ציבורי, וקפוא לכל deployment, ולכן שום secret לא שייך לשם.</p>
<p><strong>Deployment Protection</strong> קובע מי יכול לפתוח preview. <em>Vercel Authentication</em> (בכל התוכניות) מכניס רק את חברי הצוות שלך שמחוברים. פרויקטים חדשים מגינים כברירת מחדל על ה-previews ועל כתובות ה-deployment שנוצרות אוטומטית, לא על דומיין ה-production שלך. <em>Password Protection</em> הוא תוסף בתשלום ב-Pro, וטווחי IP מורשים הם פיצ'ר של Enterprise.</p>
<p>ומה עם בדיקות end-to-end ב-CI, שלא יכולות להתחבר? יוצרים secret של <em>Protection Bypass for Automation</em> ושולחים אותו ב-header בשם <code>x-vercel-protection-bypass</code>.</p>
<p><strong>Hobby</strong> היא תוכנית חינמית, אבל לפי התנאים של Vercel היא רק ל<strong>שימוש אישי או לא מסחרי</strong>. ההנחיות של fair use מחשיבות כמסחרי, למשל, אתר שעיקר המטרה שלו היא פרסומות או קישורי שותפים, ו-Vercel אומרים לפנות לתמיכה כשיש ספק. דף נחיתה של חברה או פרויקט ללקוח שייכים ל-Pro (תשלום לכל מושב מפתח ועוד שימוש).</p>
<p>יש גם מגבלות חודשיות: 100 GB של Fast Data Transfer, מיליון הפעלות של functions, 4 שעות של active CPU ו-360 GB-hours של זיכרון. אם עוברים אותן, Vercel <strong>יכול להשהות את הצוות</strong>, בדרך כלל עד שעוברים 30 יום, וצוות מושהה לא חוזר לבד.</p>
<p>עכשיו הקריאה מהפתיחה לוקחת דקה. ה-build ירוק, כלומר ה-deployment קיים, והשאלה היא לאן הדומיין מצביע. בדוק אם השינוי האחרון ב-production היה rollback, ואם כן, עשה promote ל-deployment החדש. אם תזכור דבר אחד, שזה יהיה זה: deployments לא משתנים, ורק הדומיין זז.</p>
<p>על ה-host עם ברירת המחדל ההפוכה אחרי rollback, קרא בשיעור על <a href="#/lesson/netlify-deep">Netlify לעומק</a>. כדי לבחור ביניהם, קרא על <a href="#/lesson/static-platforms-compare">בחירת host לאתר סטטי</a>.</p>`
        )
      }
    ],
    diagram: "push feature-x --> build --> Preview deployment  (unique URL + my-app-git-feature-x-team.vercel.app)\npush main      --> build --> Production deployment --auto-assign--> www.example.com\n\nrequest www.example.com/dashboard/7\n   -> redirects / headers (vercel.json)\n   -> Routing Middleware (matcher)\n   -> filesystem: file exists?  yes -> serve (CDN, per-deployment cache)\n   -> rewrites: /v1/* -> api.example.com   /(.*) -> /index.html\n   -> Function (region iad1 unless 'regions') -- Fluid compute, 300 s Hobby / 800 s Pro\n\nvercel rollback  -> domains -> older deployment, auto-assign OFF\nvercel promote X -> domains -> X, auto-assign ON again",
    handsOn: [
      { cmd: "npx vercel pull --yes --environment=preview && npx vercel build && npx vercel deploy --prebuilt", what: T("Build in your own CI or terminal with the project's Preview settings and variables, then upload the prebuilt output as a Preview deployment.", "לבנות ב-CI או בטרמינל שלך עם ההגדרות והמשתנים של Preview, ואז להעלות את הפלט הבנוי כ-Preview deployment.") },
      { cmd: "curl -sI https://my-app.vercel.app/dashboard/123 | grep -iE '^HTTP|x-vercel-cache|x-vercel-id|cache-control'", what: T("Check that a deep link is rewritten to index.html (200), and read the cache status and the region id that served it.", "לבדוק ש-deep link עובר rewrite ל-index.html (200), ולקרוא את מצב ה-cache ואת מזהה האזור שהגיש אותו.") },
      { cmd: "npx vercel --prod --skip-domain && npx vercel promote <deployment-url>", what: T("Stage a production build without moving domains, smoke-test its URL, then promote it on purpose.", "להכין build של production בלי להזיז דומיינים, לעשות smoke test ל-URL שלו, ואז לקדם אותו בכוונה.") },
      { cmd: "npx vercel rollback && npx vercel promote <fixed-deployment-url>", what: T("Roll back instantly, then later undo the rollback by promoting the fixed deployment so auto-assignment of production domains turns back on.", "לעשות rollback מיידי, ואחר כך לבטל אותו עם promote ל-deployment המתוקן, כדי שההקצאה האוטומטית של דומייני production תחזור לפעול.") },
      { cmd: "npx vercel env ls && npx vercel env pull .env.local", what: T("See which variables exist per environment and pull the Development values for local work.", "לראות אילו משתנים קיימים בכל סביבה, ולמשוך את הערכים של Development לעבודה מקומית.") }
    ],
    mnemonic: T(
      "Deployments are photos, domains are frames. Rollback swaps the frame and unplugs the auto-swap: promote to plug it back.",
      "Deployments הם תמונות, דומיינים הם מסגרות. Rollback מחליף את התמונה במסגרת ומנתק את ההחלפה האוטומטית: promote מחבר אותה בחזרה."
    ),
    pitfalls: [
      T("Rolling back and forgetting to undo it: auto-assignment stays off, merges build but never reach production, and the team debugs a 'broken pipeline'.",
        "לעשות rollback ולשכוח לבטל אותו: ההקצאה האוטומטית נשארת כבויה, merges נבנים אבל אף פעם לא מגיעים ל-production, והצוות מדבג 'pipeline שבור'."),
      T("Leaving Functions in the default iad1 region while the database is in Europe: each query pays a transatlantic round trip, and a page with 10 queries gains about a second.",
        "להשאיר את ה-Functions באזור ברירת המחדל iad1 כשה-DB באירופה: כל query משלם round trip מעל האוקיינוס, ודף עם 10 queries מקבל בערך שנייה נוספת."),
      T("Adding s-maxage to a personalized API response: the CDN caches it once and serves one user's data to everyone.",
        "להוסיף s-maxage לתשובה של API שתלויה במשתמש: ה-CDN שומר אותה פעם אחת ומגיש את הדאטה של משתמש אחד לכולם."),
      T("Running a company or client site on a Hobby team: it breaks Vercel's non-commercial rule, and the team can also be paused at the monthly limits.",
        "להריץ אתר של חברה או של לקוח על צוות Hobby: זה עובר על החוק של Vercel נגד שימוש מסחרי, ובנוסף הצוות יכול להיות מושהה כשמגיעים למגבלות החודשיות.")
    ],
    interview: [
      { q: T("Compare rollback on Vercel and Netlify. What does each do to future deploys?", "השווה rollback ב-Vercel וב-Netlify. מה כל אחד עושה ל-deploys הבאים?"),
        a: T("Both are instant pointer moves to an immutable older deployment, with no rebuild. Vercel then turns off auto-assignment of production domains: new pushes build but don't go live until you promote a deployment to undo the rollback. Netlify does not lock anything by itself: with auto publishing on, the next Git deploy replaces the rollback, so you lock auto publishing first. Runbooks must say which behaviour applies.",
             "שניהם הזזה מיידית של מצביע ל-deployment ישן שלא משתנה, בלי build מחדש. ב-Vercel ההקצאה האוטומטית של דומייני production נכבית: push-ים חדשים נבנים אבל לא עולים לאוויר עד שעושים promote ל-deployment כדי לבטל את ה-rollback. לעומת זאת, Netlify לא נועל כלום בעצמו: כשהפרסום האוטומטי פעיל, ה-deploy הבא מ-Git מחליף את ה-rollback, ולכן קודם נועלים את הפרסום האוטומטי. ה-runbook חייב לכתוב איזו התנהגות חלה.") },
      { q: T("A Next.js page on Vercel takes 1.2 s to render. Users are in Europe. What do you check?", "דף Next.js ב-Vercel לוקח 1.2 שניות לרנדר. המשתמשים באירופה. מה אתה בודק?"),
        a: T("First the function region versus the data: default iad1 with a Frankfurt DB means many transatlantic round trips; set regions to fra1. Then caching: can the page be static or ISR with revalidate, or the data call cached with s-maxage/stale-while-revalidate (if not personalized)? Check x-vercel-cache to see HIT/MISS, and runtime logs for duration. Finally Fluid compute reuse and DB connection pooling.",
             "קודם את האזור של ה-function מול הדאטה: iad1 כברירת מחדל עם DB בפרנקפורט אומר הרבה round trips מעל האוקיינוס, אז מגדירים regions ל-fra1. אחר כך caching: האם הדף יכול להיות סטטי או ISR עם revalidate, או שאפשר לשמור את קריאת הדאטה ב-cache עם s-maxage ו-stale-while-revalidate (אם היא לא תלויה במשתמש)? בודקים x-vercel-cache כדי לראות HIT או MISS, ואת ה-runtime logs בשביל משך הזמן. ולבסוף שימוש חוזר ב-instances של Fluid compute ו-connection pooling ל-DB.") }
    ],
    quiz: [
      { q: T("After 'vercel rollback', the team merges a fix to main. The build succeeds but production doesn't change. Why?", "אחרי 'vercel rollback' הצוות עושה merge לתיקון ב-main. ה-build מצליח אבל ה-production לא משתנה. למה?"),
        options: [T("The build cache is stale", "ה-cache של ה-build ישן"), T("Hobby plans can't deploy after a rollback", "בתוכניות Hobby אי אפשר לעשות deploy אחרי rollback"), T("The DNS TTL hasn't expired", "ה-TTL של ה-DNS עוד לא פג"), T("Rollback turned off auto-assignment of production domains; promote a deployment to undo it", "ה-rollback כיבה את ההקצאה האוטומטית של דומייני production. צריך promote ל-deployment כדי לבטל אותו")],
        answer: 3,
        explain: T("Vercel's docs: after a rollback, new pushes to the production branch won't go live automatically until you undo the rollback by promoting a deployment.", "לפי התיעוד של Vercel: אחרי rollback, push-ים חדשים ל-branch של production לא עולים לאוויר אוטומטית עד שמבטלים את ה-rollback עם promote ל-deployment.") },
      { q: T("vercel.json has a rewrite from /(.*) to /index.html. Why does /assets/app.3f9a.js still load as JavaScript?", "ב-vercel.json יש rewrite מ-/(.*) ל-/index.html. למה /assets/app.3f9a.js עדיין נטען כ-JavaScript?"),
        options: [T("Rewrites only apply to paths without a dot", "Rewrites חלים רק על נתיבים בלי נקודה"), T("The filesystem is checked before rewrites, so an existing file is served first", "מערכת הקבצים נבדקת לפני ה-rewrites, אז קובץ שקיים מוגש קודם"), T("Vercel ignores catch-all patterns", "Vercel מתעלם מתבניות catch-all"), T("The headers section overrides it", "חלק ה-headers דורס אותו")],
        answer: 1,
        explain: T("Order: redirects/headers, then filesystem, then rewrites. Only paths with no matching file fall through to the SPA rewrite.", "הסדר: redirects ו-headers, אחר כך מערכת הקבצים, ואז rewrites. רק נתיבים שאין להם קובץ מגיעים ל-rewrite של ה-SPA.") },
      { q: T("What's the maximum duration of a Vercel Function on the Hobby plan with Fluid compute (docs, late 2026)?", "מה המשך המקסימלי של Vercel Function בתוכנית Hobby עם Fluid compute (לפי התיעוד בסוף 2026)?"),
        options: [T("10 seconds", "10 שניות"), T("60 seconds", "60 שניות"), T("300 seconds", "300 שניות"), T("800 seconds", "800 שניות")],
        answer: 2,
        explain: T("Hobby: 300 s default and maximum. Pro/Enterprise: 300 s default, configurable to 800 s, with 1800 s in beta.", "ב-Hobby: 300 שניות, גם ברירת מחדל וגם מקסימום. ב-Pro וב-Enterprise: 300 כברירת מחדל, אפשר להגדיר עד 800, ו-1800 ב-beta.") },
      { q: T("Your CI runs Playwright against Vercel Preview deployments, which are protected by Vercel Authentication. How should the tests get in?", "ה-CI שלך מריץ Playwright מול Preview deployments של Vercel, שמוגנים ב-Vercel Authentication. איך הבדיקות צריכות להיכנס?"),
        options: [T("Send the Protection Bypass for Automation secret in the x-vercel-protection-bypass header", "לשלוח את ה-secret של Protection Bypass for Automation ב-header בשם x-vercel-protection-bypass"), T("Turn Deployment Protection off for the whole project", "לכבות את Deployment Protection לכל הפרויקט"), T("Log in with a developer's personal account in the test", "להתחבר בבדיקה עם החשבון האישי של מפתח"), T("Test against production instead", "לבדוק מול production במקום")],
        answer: 0,
        explain: T("The bypass secret is made for automation: previews stay private to humans outside the team, and CI gets in without a personal login.", "ה-secret של ה-bypass נועד לאוטומציה: ה-previews נשארים סגורים לאנשים מחוץ לצוות, וה-CI נכנס בלי login אישי.") }
    ],
    related: ["static-platforms-compare", "netlify-deep", "react-deep", "net-http-caching", "cloudflare-workers-edge-stack", "faas-vs-container-serverless"]
  });

  // ------------------------------------------------------------------ 3. Azure Static Web Apps in depth
  INFRA.lessons.push({
    id: "azure-static-web-apps-deep",
    track: "cloud",
    order: 167,
    icon: "🟦",
    level: 2,
    minutes: 16,
    title: T("Azure Static Web Apps in depth: plans, the deploy workflow, staticwebapp.config.json, built-in auth, APIs, previews, SWA CLI and Bicep",
             "Azure Static Web Apps לעומק: תוכניות, ה-workflow של ה-deploy, staticwebapp.config.json, auth מובנה, APIs, previews, ה-SWA CLI ו-Bicep"),
    tldr: T(
      "Azure Static Web Apps (resource type Microsoft.Web/staticSites) serves a static frontend globally and, optionally, an /api backend, inside your Azure subscription. Creating it generates a GitHub Actions (or Azure Pipelines) workflow that calls Azure/static-web-apps-deploy with app_location, api_location and output_location. Routing, SPA fallback, error pages, headers and role checks live in staticwebapp.config.json, and /.auth gives GitHub and Entra ID login with no code. Free is for personal projects (3 preview environments, managed Functions only, no SLA); Standard adds custom auth providers, bring-your-own backends, private endpoints, 10 preview environments and an SLA.",
      "השירות Azure Static Web Apps (סוג המשאב Microsoft.Web/staticSites) מגיש frontend סטטי בכל העולם, ואם רוצים גם backend תחת /api, בתוך ה-subscription שלך ב-Azure. כשיוצרים אותו נוצר workflow של GitHub Actions (או של Azure Pipelines) שקורא ל-Azure/static-web-apps-deploy עם app_location, api_location ו-output_location. ה-routing, ה-SPA fallback, דפי השגיאה, ה-headers ובדיקות התפקידים יושבים ב-staticwebapp.config.json, ו-/.auth נותן login עם GitHub ועם Entra ID בלי קוד. Free מיועד לפרויקטים אישיים (3 סביבות preview, רק Functions מנוהלות, בלי SLA). תוכנית Standard מוסיפה ספקי auth משלך, backends משלך, private endpoints, 10 סביבות preview ו-SLA."
    ),
    intro: T(
      `<p>A team builds an internal portal on Azure Static Web Apps. The config requires the role <code>authenticated</code> on every page, a login screen appears, and everybody is satisfied. A month later somebody opens the portal from home, signs in with their private Microsoft account by mistake, and gets in.</p>
<p>The rule did what it says. It asked for a signed-in user, and that isn't the same as an employee. Static Web Apps (SWA) gives you hosting, an API, login and preview environments in one resource, and most of the problems come from a default that means something other than what you assumed. In this lesson we'll go over the plan, the workflow, the config file, the login, the API and the environments. By the end you'll be able to set up a portal that only your company can enter.</p>`,
      `<p>צוות בונה פורטל פנימי על Azure Static Web Apps. ההגדרות דורשות את התפקיד <code>authenticated</code> בכל דף, מופיע מסך login, וכולם מרוצים. אחרי חודש מישהו פותח את הפורטל מהבית, מתחבר בטעות עם חשבון Microsoft הפרטי שלו, ונכנס.</p>
<p>החוק עשה בדיוק מה שכתוב בו. הוא ביקש משתמש מחובר, וזה לא אותו דבר כמו עובד בחברה. שירות Static Web Apps (בקיצור SWA) נותן אחסון, API, login וסביבות preview במשאב אחד, ורוב הבעיות מגיעות מברירת מחדל שאומרת משהו אחר ממה שהנחת. בשיעור הזה נעבור על התוכנית, ה-workflow, קובץ ההגדרות, ה-login, ה-API והסביבות. בסוף תדע להקים פורטל שרק החברה שלך יכולה להיכנס אליו.</p>`
    ),
    analogy: T(
      "Azure Static Web Apps is a shop inside a big office building you already rent. The building gives you the storefront on every street (global content), a receptionist who checks IDs at the door (/.auth and roles), and a corridor to the back offices (/api) where your own teams work. On the cheap lease (Free) the receptionist only knows two ID cards, any company's badge is accepted, and the corridor leads only to a small kitchenette the building runs for you. The full lease (Standard) lets you train the receptionist on your own badge system and connect the corridor to your real departments.",
      "השירות Azure Static Web Apps הוא חנות בתוך בניין משרדים שאתה כבר שוכר. הבניין נותן לך חלון ראווה בכל רחוב (תוכן גלובלי), פקיד קבלה שבודק תעודות בכניסה (/.auth ותפקידים), ומסדרון למשרדים האחוריים (/api) שבהם עובדים הצוותים שלך. בחוזה הזול (Free) הפקיד מכיר רק שני סוגי תעודות, התג של כל חברה מתקבל, והמסדרון מוביל רק למטבחון קטן שהבניין מפעיל בשבילך. החוזה המלא (Standard) מאפשר ללמד את הפקיד את מערכת התגים שלך ולחבר את המסדרון למחלקות האמיתיות."
    ),
    sections: [
      {
        h: T("Free or Standard: what you're really paying for", "Free או Standard: על מה באמת משלמים"),
        body: T(
          `<p>Start with the plan, because it decides which of the later sections you can use. Microsoft labels Free "for personal projects" and Standard "for production apps". The numbers below are from the plans and quotas pages (late 2026). As you read, separate the rows that are about size from the rows that are about security:</p>
<table><tr><th></th><th>Free</th><th>Standard</th></tr>
<tr><td>SLA</td><td>None</td><td>Yes</td></tr>
<tr><td>Preview (staging) environments</td><td>3 per app</td><td>10 per app</td></tr>
<tr><td>Storage per environment / all environments</td><td>250 MB / 500 MB</td><td>500 MB / 2 GB</td></tr>
<tr><td>Custom domains</td><td>2</td><td>5 on the plans page, 6 on the quotas page: check</td></tr>
<tr><td>API backend</td><td>Managed Functions only</td><td>Managed, or linked: Functions, App Service, Container Apps, API Management</td></tr>
<tr><td>Auth providers</td><td>Preconfigured GitHub + Entra ID</td><td>Plus custom registrations (your Entra tenant, any OIDC)</td></tr>
<tr><td>Custom roles from a function</td><td>No</td><td>Yes</td></tr>
<tr><td>Private endpoint, IP allow-list, forwarding gateway</td><td>No</td><td>Yes</td></tr>
<tr><td>Bandwidth</td><td>100 GB/month per subscription, no overage</td><td>100 GB, then $0.20 per GB</td></tr>
<tr><td>Apps per subscription</td><td>10</td><td>100</td></tr></table>
<p>Both plans have 15,000 files, a 30 MB request size, free auto-renewing certificates, and GitHub and Azure DevOps integration. There used to be a third plan, Dedicated, and it was retired on October 31, 2025.</p>
<p>You can start on Free and move later, in the portal (Settings → Hosting plan) or with <code>az staticwebapp update --sku Standard</code>. The Standard price is a fixed amount per app per month, on the Azure pricing page.</p>
<blockquote>💡 Real world: the usual reason to pay for Standard is not traffic. It's "only our Entra tenant may log in", a private endpoint for an internal portal, or an existing Functions app or Container App you want behind <code>/api</code>.</blockquote>
<p>The resource exists. How does your code get into it?</p>`,
          `<p>מתחילים מהתוכנית, כי היא קובעת באילו מהחלקים הבאים תוכל להשתמש. מיקרוסופט מסמנים את Free כ-"for personal projects" ואת Standard כ-"for production apps". המספרים כאן הם מדפי התוכניות והמכסות (סוף 2026). תוך כדי קריאה, הפרד בין השורות שעוסקות בגודל לבין אלה שעוסקות באבטחה:</p>
<table><tr><th></th><th>Free</th><th>Standard</th></tr>
<tr><td>SLA</td><td>אין</td><td>יש</td></tr>
<tr><td>סביבות preview (staging)</td><td>3 לאפליקציה</td><td>10 לאפליקציה</td></tr>
<tr><td>אחסון לסביבה ולכל הסביבות</td><td>250 MB ו-500 MB</td><td>500 MB ו-2 GB</td></tr>
<tr><td>דומיינים משלך</td><td>2</td><td>5 בדף התוכניות, 6 בדף המכסות: תבדוק</td></tr>
<tr><td>Backend ל-API</td><td>רק Functions מנוהלות</td><td>מנוהלות, או מקושרות: Functions, App Service, Container Apps, API Management</td></tr>
<tr><td>ספקי auth</td><td>GitHub ו-Entra ID מוגדרים מראש</td><td>ועוד רישומים משלך (ה-tenant שלך ב-Entra, כל OIDC)</td></tr>
<tr><td>תפקידים משלך מתוך function</td><td>לא</td><td>כן</td></tr>
<tr><td>Private endpoint, רשימת IP מורשים, forwarding gateway</td><td>לא</td><td>כן</td></tr>
<tr><td>תעבורה</td><td>100 GB בחודש ל-subscription, בלי חריגה</td><td>100 GB, ואחר כך $0.20 לכל GB</td></tr>
<tr><td>אפליקציות ל-subscription</td><td>10</td><td>100</td></tr></table>
<p>בשתי התוכניות יש 15,000 קבצים, בקשה של עד 30 MB, תעודות חינמיות שמתחדשות לבד, ושילוב עם GitHub ועם Azure DevOps. פעם הייתה תוכנית שלישית, Dedicated, והיא הופסקה ב-31 באוקטובר 2025.</p>
<p>אפשר להתחיל ב-Free ולעבור אחר כך, בפורטל (Settings ← Hosting plan) או עם <code>az staticwebapp update --sku Standard</code>. המחיר של Standard הוא סכום קבוע לאפליקציה לחודש, בדף התמחור של Azure.</p>
<blockquote>💡 מהשטח: הסיבה הרגילה לשלם על Standard היא לא תעבורה. היא "רק ה-tenant שלנו ב-Entra יכול להתחבר", private endpoint לפורטל פנימי, או Functions app או Container App קיימים שרוצים מאחורי <code>/api</code>.</blockquote>
<p>המשאב קיים. איך הקוד שלך מגיע אליו?</p>`
        )
      },
      {
        h: T("The workflow Azure writes for you, and its three locations", "ה-workflow ש-Azure כותב בשבילך, ושלושת המיקומים שבו"),
        body: T(
          `<p>When you create the resource from a GitHub repo, Azure commits a file to it, <code>.github/workflows/azure-static-web-apps-&lt;random-name&gt;.yml</code>, and stores a deployment token as a repo secret. Here it is, trimmed. Look at the three <code>location</code> lines, and at the second job:</p>
<pre>on:
  push:
    branches: [main]
  pull_request:
    types: [opened, synchronize, reopened, closed]
    branches: [main]
jobs:
  build_and_deploy_job:
    if: github.event_name == 'push' || github.event.action != 'closed'
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v6
      - uses: Azure/static-web-apps-deploy@v1
        with:
          azure_static_web_apps_api_token: \${{ secrets.AZURE_STATIC_WEB_APPS_API_TOKEN }}
          repo_token: \${{ secrets.GITHUB_TOKEN }}   # PR comments with the preview URL
          action: upload
          app_location: "/"        # frontend source (or the built folder with skip_app_build)
          api_location: "api"      # managed Functions source, "" if none
          output_location: "dist"  # build output, RELATIVE TO app_location
  close_pull_request_job:
    if: github.event_name == 'pull_request' &amp;&amp; github.event.action == 'closed'
    runs-on: ubuntu-latest
    steps:
      - uses: Azure/static-web-apps-deploy@v1
        with:
          azure_static_web_apps_api_token: \${{ secrets.AZURE_STATIC_WEB_APPS_API_TOKEN }}
          action: close</pre>
<p><code>app_location</code> is where your source is, <code>api_location</code> is where the Functions source is, and <code>output_location</code> is where the build writes, <em>relative to</em> <code>app_location</code>. That last detail causes most of the mistakes. The second job runs when a PR closes, and deletes its preview environment.</p>
<p>By default the action also builds, with a tool called <strong>Oryx</strong>. For Node it runs <code>npm run build</code> (or <code>build:azure</code>), or your <code>app_build_command</code>, and takes the Node version from <code>engines</code> in <code>package.json</code>. The build times out after 15 minutes unless you set <code>build_timeout_in_minutes</code>.</p>
<p>That's convenient for a start. A real pipeline already has steps for tests, lint and cache, so it's cleaner to build there, and to give the action a finished folder:</p>
<pre>        with:
          app_location: "dist"     # already built, includes staticwebapp.config.json
          output_location: ""
          skip_app_build: true</pre>
<p>Notice that the meaning of <code>app_location</code> changed. It's now the built folder, and <code>output_location</code> is empty because there's nothing below it.</p>
<p>On Azure DevOps the task is <code>AzureStaticWebApp@0</code> with the same inputs. PR environments are not automatic there, so use named environments. If a token leaks, replace it with <code>az staticwebapp secrets reset-api-key</code>.</p>
<blockquote>⚠️ Production tip: most "deploy succeeded but the site is wrong" tickets are a wrong <code>output_location</code> or a <code>staticwebapp.config.json</code> that never reached the output folder. With <code>skip_app_build</code>, copy the config into <code>dist/</code> yourself.</blockquote>
<p>What is in that config file, and why is it so bad when it goes missing?</p>`,
          `<p>כשיוצרים את המשאב מתוך repo ב-GitHub, הפלטפורמה עושה אליו commit של קובץ, <code>.github/workflows/azure-static-web-apps-&lt;random-name&gt;.yml</code>, ושומרת deployment token כ-secret של ה-repo. הנה הוא, מקוצר. הסתכל על שלוש השורות של <code>location</code>, ועל ה-job השני:</p>
<pre>on:
  push:
    branches: [main]
  pull_request:
    types: [opened, synchronize, reopened, closed]
    branches: [main]
jobs:
  build_and_deploy_job:
    if: github.event_name == 'push' || github.event.action != 'closed'
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v6
      - uses: Azure/static-web-apps-deploy@v1
        with:
          azure_static_web_apps_api_token: \${{ secrets.AZURE_STATIC_WEB_APPS_API_TOKEN }}
          repo_token: \${{ secrets.GITHUB_TOKEN }}   # PR comments with the preview URL
          action: upload
          app_location: "/"        # frontend source (or the built folder with skip_app_build)
          api_location: "api"      # managed Functions source, "" if none
          output_location: "dist"  # build output, RELATIVE TO app_location
  close_pull_request_job:
    if: github.event_name == 'pull_request' &amp;&amp; github.event.action == 'closed'
    runs-on: ubuntu-latest
    steps:
      - uses: Azure/static-web-apps-deploy@v1
        with:
          azure_static_web_apps_api_token: \${{ secrets.AZURE_STATIC_WEB_APPS_API_TOKEN }}
          action: close</pre>
<p>ב-<code>app_location</code> נמצא קוד המקור שלך, ב-<code>api_location</code> נמצא קוד המקור של ה-Functions, ו-<code>output_location</code> הוא המקום שאליו ה-build כותב, והוא <em>יחסי</em> ל-<code>app_location</code>. הפרט האחרון הזה גורם לרוב הטעויות. ה-job השני רץ כש-PR נסגר, ומוחק את סביבת ה-preview שלו.</p>
<p>כברירת מחדל ה-action גם בונה, עם כלי בשם <strong>Oryx</strong>. ב-Node הוא מריץ <code>npm run build</code> (או <code>build:azure</code>), או את ה-<code>app_build_command</code> שלך, ולוקח את גרסת ה-Node מ-<code>engines</code> ב-<code>package.json</code>. ה-build נעצר אחרי 15 דקות אם לא מגדירים <code>build_timeout_in_minutes</code>.</p>
<p>להתחלה זה נוח. ב-pipeline אמיתי כבר יש צעדים לבדיקות, ל-lint ול-cache, אז נקי יותר לבנות שם ולתת ל-action תיקייה מוכנה:</p>
<pre>        with:
          app_location: "dist"     # already built, includes staticwebapp.config.json
          output_location: ""
          skip_app_build: true</pre>
<p>שים לב שהמשמעות של <code>app_location</code> השתנתה. עכשיו זו התיקייה הבנויה, ו-<code>output_location</code> ריק כי אין כלום מתחתיה.</p>
<p>ב-Azure DevOps ה-task הוא <code>AzureStaticWebApp@0</code> עם אותם קלטים. סביבות ל-PR לא נוצרות שם אוטומטית, ולכן משתמשים ב-named environments. אם token דלף, מחליפים אותו עם <code>az staticwebapp secrets reset-api-key</code>.</p>
<blockquote>⚠️ טיפ לפרודקשן: רוב הקריאות מסוג "ה-deploy הצליח אבל האתר לא נכון" הן <code>output_location</code> שגוי, או <code>staticwebapp.config.json</code> שלא הגיע לתיקיית הפלט. עם <code>skip_app_build</code>, העתק בעצמך את קובץ ההגדרות ל-<code>dist/</code>.</blockquote>
<p>מה יש בקובץ ההגדרות הזה, ולמה כל כך גרוע כשהוא חסר?</p>`
        )
      },
      {
        h: T("One file for routing, headers and access: staticwebapp.config.json", "קובץ אחד ל-routing, ל-headers ולהרשאות: staticwebapp.config.json"),
        body: T(
          `<p>This file holds the SPA fallback, the security headers and the access rules. If it doesn't arrive, deep links return 404 and protected pages are open, with no error in the deploy. Read it from top to bottom, and notice how a visitor who isn't signed in and asks for <code>/admin</code> ends up at the login:</p>
<pre>{
  "routes": [
    { "route": "/admin*",  "allowedRoles": ["administrator"] },
    { "route": "/login",   "rewrite": "/.auth/login/aad" },
    { "route": "/.auth/login/github", "statusCode": 404 },
    { "route": "/old-pricing", "redirect": "/pricing", "statusCode": 301 },
    { "route": "/assets/*", "headers": { "Cache-Control": "public, max-age=31536000, immutable" } }
  ],
  "navigationFallback": {
    "rewrite": "/index.html",
    "exclude": ["/assets/*", "/*.{png,jpg,svg,ico,json}"]
  },
  "responseOverrides": {
    "401": { "redirect": "/login", "statusCode": 302 },
    "403": { "rewrite": "/forbidden.html" },
    "404": { "rewrite": "/404.html" }
  },
  "globalHeaders": {
    "Content-Security-Policy": "default-src 'self'",
    "X-Content-Type-Options": "nosniff"
  },
  "trailingSlash": "auto",
  "platform": { "apiRuntime": "node:22" }
}</pre>
<p>The first route demands a role, so the answer is 401. <code>responseOverrides</code> turns the 401 into a redirect to <code>/login</code>, and the second route rewrites <code>/login</code> to the Entra sign-in. The third one closes the GitHub login, which would otherwise stay open.</p>
<p>These are the rules behind each part:</p>
<ul><li><strong>Routes</strong> are evaluated in order. The first match wins, and a request matches at most one rule. Wildcards only at the end. <code>/admin*</code> also covers <code>/admin</code>; <code>/admin/*</code> does not.</li>
<li><strong>Protect files by full path</strong>: a rule on <code>/profile</code> doesn't match <code>/profile/index.html</code>. Use <code>/profile*</code> or the file path.</li>
<li><strong>navigationFallback</strong> serves <code>index.html</code> with 200 for any path that isn't a deployed file. Route rules are not applied to requests answered by the fallback.</li>
<li><strong>responseOverrides</strong> exist for 400, 401, 403 and 404 only. <strong>globalHeaders</strong> don't touch API responses.</li>
<li><strong>Location</strong>: anywhere under <code>app_location</code>, but it must land at the root of <code>output_location</code>. Max 20 KB, 50 distinct roles. The old <code>routes.json</code> is ignored when this file exists.</li></ul>
<p>The <code>exclude</code> list deserves a word. Paths in it return a real 404 when the file is missing, and for assets that's what you want: a missing chunk should fail loudly, not come back as HTML that the browser tries to run as JavaScript.</p>
<blockquote>⚠️ Production tip: route rules only guard requests that reach SWA. Client-side navigation inside the SPA never asks the server, so "protecting" <code>/admin</code> hides the page shell, not the data. The API must check the user's roles itself.</blockquote>
<p>We've used roles without asking who hands them out. That's exactly where our portal went wrong.</p>`,
          `<p>הקובץ הזה מחזיק את ה-SPA fallback, את ה-headers של האבטחה ואת חוקי הגישה. אם הוא לא מגיע, deep links מחזירים 404 ודפים מוגנים פתוחים, בלי שום שגיאה ב-deploy. קרא אותו מלמעלה למטה, ושים לב איך מבקר שלא מחובר ומבקש את <code>/admin</code> מגיע ל-login:</p>
<pre>{
  "routes": [
    { "route": "/admin*",  "allowedRoles": ["administrator"] },
    { "route": "/login",   "rewrite": "/.auth/login/aad" },
    { "route": "/.auth/login/github", "statusCode": 404 },
    { "route": "/old-pricing", "redirect": "/pricing", "statusCode": 301 },
    { "route": "/assets/*", "headers": { "Cache-Control": "public, max-age=31536000, immutable" } }
  ],
  "navigationFallback": {
    "rewrite": "/index.html",
    "exclude": ["/assets/*", "/*.{png,jpg,svg,ico,json}"]
  },
  "responseOverrides": {
    "401": { "redirect": "/login", "statusCode": 302 },
    "403": { "rewrite": "/forbidden.html" },
    "404": { "rewrite": "/404.html" }
  },
  "globalHeaders": {
    "Content-Security-Policy": "default-src 'self'",
    "X-Content-Type-Options": "nosniff"
  },
  "trailingSlash": "auto",
  "platform": { "apiRuntime": "node:22" }
}</pre>
<p>ה-route הראשון דורש תפקיד, ולכן התשובה היא 401. <code>responseOverrides</code> הופך את ה-401 להפניה ל-<code>/login</code>, וה-route השני עושה rewrite מ-<code>/login</code> להתחברות של Entra. השלישי סוגר את ה-login של GitHub, שאחרת היה נשאר פתוח.</p>
<p>אלה הכללים שמאחורי כל חלק:</p>
<ul><li><strong>Routes</strong> נבדקים לפי הסדר. ההתאמה הראשונה מנצחת, ובקשה מתאימה לכל היותר לחוק אחד. Wildcards רק בסוף. <code>/admin*</code> מכסה גם את <code>/admin</code>, ו-<code>/admin/*</code> לא.</li>
<li><strong>מגינים על קבצים לפי הנתיב המלא</strong>: חוק על <code>/profile</code> לא תופס את <code>/profile/index.html</code>. משתמשים ב-<code>/profile*</code> או בנתיב הקובץ.</li>
<li><strong>navigationFallback</strong> מגיש את <code>index.html</code> עם 200 לכל נתיב שהוא לא קובץ שעלה ב-deploy. חוקי ה-routes לא מופעלים על בקשות שה-fallback עונה עליהן.</li>
<li><strong>responseOverrides</strong> קיימים רק ל-400, ל-401, ל-403 ול-404. <strong>globalHeaders</strong> לא נוגעים בתשובות של ה-API.</li>
<li><strong>מיקום</strong>: בכל מקום תחת <code>app_location</code>, אבל הוא חייב להגיע לשורש של <code>output_location</code>. עד 20 KB ועד 50 תפקידים שונים. ה-<code>routes.json</code> הישן נזנח כשהקובץ הזה קיים.</li></ul>
<p>על הרשימה <code>exclude</code> כדאי להתעכב. נתיבים שנמצאים בה מחזירים 404 אמיתי כשהקובץ חסר, וזה מה שרוצים ל-assets: chunk חסר צריך להיכשל בקול, ולא לחזור כ-HTML שהדפדפן מנסה להריץ כ-JavaScript.</p>
<blockquote>⚠️ טיפ לפרודקשן: חוקי ה-routes שומרים רק על בקשות שמגיעות ל-SWA. ניווט בצד הלקוח בתוך ה-SPA אף פעם לא שואל את השרת, אז "להגן" על <code>/admin</code> מסתיר את שלד הדף, לא את הדאטה. ה-API חייב לבדוק בעצמו את התפקידים של המשתמש.</blockquote>
<p>השתמשנו בתפקידים בלי לשאול מי מחלק אותם. בדיוק שם הפורטל שלנו נפל.</p>`
        )
      },
      {
        h: T("Built-in login, and why \"authenticated\" isn't \"our employees\"", "Login מובנה, ולמה \"authenticated\" זה לא \"העובדים שלנו\""),
        body: T(
          `<p>Every SWA has a system folder called <code>/.auth</code>, on every plan. You don't write any login code, you only send the user to these paths:</p>
<table><tr><th>Path</th><th>What it does</th></tr>
<tr><td><code>/.auth/login/aad</code>, <code>/.auth/login/github</code></td><td>Sign in with the preconfigured Entra ID or GitHub provider (<code>?post_login_redirect_uri=</code> to come back)</td></tr>
<tr><td><code>/.auth/logout</code></td><td>Sign out</td></tr>
<tr><td><code>/.auth/me</code></td><td>JSON <code>clientPrincipal</code>: provider, userId, userDetails, userRoles</td></tr></table>
<p>The API receives the same identity in the <code>x-ms-client-principal</code> header (base64 JSON), so a managed or linked backend can check roles without its own token handling.</p>
<p>Roles come in two kinds. The built-in ones are automatic: every user is <code>anonymous</code>, and signed-in users are also <code>authenticated</code>. Custom roles come from <strong>invitations</strong> (portal → Role management; up to 25 invited users per app) or, on Standard, from a function that assigns roles at sign-in.</p>
<p><strong>Here is the trap</strong> from the opening. The preconfigured Entra ID provider lets <em>any</em> Microsoft account sign in, from any tenant. So <code>"allowedRoles": ["authenticated"]</code> means "anyone with a Microsoft or GitHub account".</p>
<p>For a company-only app you have two ways out. With a small group, require a custom role and send invitations. Otherwise, on Standard, register your own Entra provider bound to your tenant. The line that does the work is <code>openIdIssuer</code>:</p>
<pre>"auth": {
  "identityProviders": {
    "azureActiveDirectory": {
      "registration": {
        "openIdIssuer": "https://login.microsoftonline.com/&lt;TENANT_ID&gt;/v2.0",
        "clientIdSettingName": "AZURE_CLIENT_ID",
        "clientSecretSettingName": "AZURE_CLIENT_SECRET"
      }
    }
  }
}</pre>
<p>Now a token from another tenant isn't accepted. The two setting names point at app settings on the SWA resource, not at the secret itself, so this file is safe to commit.</p>
<p>Registering any custom provider also disables all the preconfigured ones, which closes the GitHub door as well. X (Twitter) is no longer preconfigured; use a custom registration if you need it.</p>
<p>The right people get in. Where does their data come from?</p>`,
          `<p>לכל SWA יש תיקיית מערכת בשם <code>/.auth</code>, בכל התוכניות. אתה לא כותב שום קוד של login, רק שולח את המשתמש לנתיבים האלה:</p>
<table><tr><th>נתיב</th><th>מה הוא עושה</th></tr>
<tr><td><code>/.auth/login/aad</code>, <code>/.auth/login/github</code></td><td>התחברות עם ספק Entra ID או GitHub המוגדר מראש (עם <code>?post_login_redirect_uri=</code> כדי לחזור)</td></tr>
<tr><td><code>/.auth/logout</code></td><td>התנתקות</td></tr>
<tr><td><code>/.auth/me</code></td><td>JSON בשם <code>clientPrincipal</code>: provider, userId, userDetails, userRoles</td></tr></table>
<p>ה-API מקבל את אותה זהות ב-header בשם <code>x-ms-client-principal</code> (JSON ב-base64), כך ש-backend מנוהל או מקושר יכול לבדוק תפקידים בלי לטפל בעצמו ב-tokens.</p>
<p>יש שני סוגים של תפקידים. המובנים אוטומטיים: כל משתמש הוא <code>anonymous</code>, ומשתמשים מחוברים הם גם <code>authenticated</code>. תפקידים משלך מגיעים מ<strong>הזמנות</strong> (בפורטל, ב-Role management, עד 25 משתמשים מוזמנים לאפליקציה), או ב-Standard מ-function שמקצה תפקידים בזמן ההתחברות.</p>
<p><strong>והנה המלכודת</strong> מהפתיחה. ספק ה-Entra ID המוגדר מראש מאפשר ל<em>כל</em> חשבון Microsoft להתחבר, מכל tenant. לכן <code>"allowedRoles": ["authenticated"]</code> אומר "כל מי שיש לו חשבון Microsoft או GitHub".</p>
<p>לאפליקציה שמיועדת רק לחברה יש שתי דרכים. בקבוצה קטנה, דורשים תפקיד משלך ושולחים הזמנות. אחרת, ב-Standard, רושמים ספק Entra משלך שקשור ל-tenant שלך. השורה שעושה את העבודה היא <code>openIdIssuer</code>:</p>
<pre>"auth": {
  "identityProviders": {
    "azureActiveDirectory": {
      "registration": {
        "openIdIssuer": "https://login.microsoftonline.com/&lt;TENANT_ID&gt;/v2.0",
        "clientIdSettingName": "AZURE_CLIENT_ID",
        "clientSecretSettingName": "AZURE_CLIENT_SECRET"
      }
    }
  }
}</pre>
<p>עכשיו token מ-tenant אחר לא מתקבל. שני שמות ההגדרות מצביעים על app settings של משאב ה-SWA, לא על ה-secret עצמו, ולכן אפשר לעשות commit לקובץ הזה בלי חשש.</p>
<p>רישום של ספק משלך, כל ספק, גם מכבה את כל הספקים המוגדרים מראש, וכך נסגרת גם הדלת של GitHub. הספק X (לשעבר Twitter) כבר לא מוגדר מראש, ואם צריך אותו משתמשים ברישום משלך.</p>
<p>האנשים הנכונים נכנסים. מאיפה מגיע הדאטה שלהם?</p>`
        )
      },
      {
        h: T("The API behind /api: managed or your own", "ה-API שמאחורי /api: מנוהל או משלך"),
        body: T(
          `<p>SWA can put an API under <code>/api</code> on the same domain, in two ways. Either it hosts small Functions for you, or it forwards to a backend you already run. Compare the rows for triggers and for who deploys it:</p>
<table><tr><th></th><th>Managed Functions</th><th>Linked backend ("bring your own")</th></tr>
<tr><td>Plan</td><td>All plans</td><td>Standard only</td></tr>
<tr><td>What</td><td>The <code>api_location</code> folder is deployed with the site; no separate Functions resource</td><td>One existing Azure Functions app, App Service, Container App or API Management instance</td></tr>
<tr><td>Triggers</td><td>HTTP only</td><td>Whatever the backend supports (queues, timers) for its own work; SWA forwards HTTP</td></tr>
<tr><td>Runtime</td><td><code>platform.apiRuntime</code>: <code>node:20</code>/<code>node:22</code>, <code>python:3.9</code>–<code>3.11</code>, <code>dotnet-isolated:10.0</code> (8.0 and 9.0 went out of support on November 10, 2026)</td><td>Yours</td></tr>
<tr><td>Deployed by</td><td>The SWA workflow</td><td>Its own pipeline</td></tr></table>
<p>If the API is a few HTTP calls that belong to this site, managed Functions are the simple choice. If it already exists, or needs queues and timers, link it. In both cases SWA is a proxy in the middle, and it has limits that apply to <strong>every</strong> backend (Microsoft docs):</p>
<ul><li>The route prefix must be <code>/api</code>, with one backend type per environment.</li>
<li>HTTP only (no WebSockets).</li>
<li><strong>45 seconds</strong> max per API request.</li>
<li>Network-isolated backends aren't supported.</li></ul>
<p>Linking an existing Function app is one command. Note that it takes the full resource ID and the backend's own region:</p>
<pre># link an existing Function app to the production environment (Standard)
az staticwebapp backends link \\
  --name swa-portal-prod --resource-group rg-portal \\
  --backend-resource-id /subscriptions/&lt;sub&gt;/resourceGroups/rg-portal/providers/Microsoft.Web/sites/func-portal-prod \\
  --backend-region westeurope</pre>
<p>What do you gain? With <code>/api</code> on the same origin there's no CORS, and the <code>x-ms-client-principal</code> identity is forwarded to the backend. What do you give up? Long requests. A report that takes two minutes belongs behind a queue: the API accepts the request, a worker does the work, and the client polls.</p>
<p>There's one more limit, and it surprises teams at the first pull request. Linked backends <strong>can't be linked to pull request environments</strong>, so PR previews have no API unless you design for it. For example, the preview frontend can call a staging API on its own domain.</p>
<p>That brings us to the previews themselves.</p>`,
          `<p>ה-SWA יכול לשים API תחת <code>/api</code> על אותו דומיין, בשתי דרכים. או שהוא מארח בשבילך Functions קטנות, או שהוא מעביר ל-backend שאתה כבר מריץ. השווה את השורות של triggers ושל מי עושה deploy:</p>
<table><tr><th></th><th>Functions מנוהלות</th><th>Backend מקושר ("bring your own")</th></tr>
<tr><td>תוכנית</td><td>כל התוכניות</td><td>רק Standard</td></tr>
<tr><td>מה זה</td><td>תיקיית ה-<code>api_location</code> עולה יחד עם האתר, בלי משאב Functions נפרד</td><td>Functions app, App Service, Container App או API Management אחד שכבר קיים</td></tr>
<tr><td>Triggers</td><td>רק HTTP</td><td>מה שה-backend תומך בו (queues, timers) בשביל העבודה שלו. ה-SWA מעביר HTTP</td></tr>
<tr><td>Runtime</td><td><code>platform.apiRuntime</code>: <code>node:20</code> או <code>node:22</code>, <code>python:3.9</code> עד <code>3.11</code>, <code>dotnet-isolated:10.0</code> (התמיכה ב-8.0 וב-9.0 הסתיימה ב-10 בנובמבר 2026)</td><td>שלך</td></tr>
<tr><td>מי עושה deploy</td><td>ה-workflow של ה-SWA</td><td>ה-pipeline שלו</td></tr></table>
<p>אם ה-API הוא כמה קריאות HTTP ששייכות לאתר הזה, Functions מנוהלות הן הבחירה הפשוטה. אם הוא כבר קיים, או צריך queues ו-timers, מקשרים אותו. בשני המקרים ה-SWA הוא proxy באמצע, ויש לו מגבלות שחלות על <strong>כל</strong> backend (לפי התיעוד של מיקרוסופט):</p>
<ul><li>קידומת ה-route חייבת להיות <code>/api</code>, עם סוג backend אחד לכל סביבה.</li>
<li>רק HTTP (בלי WebSockets).</li>
<li>לכל היותר <strong>45 שניות</strong> לבקשת API.</li>
<li>אין תמיכה ב-backends שמבודדים ברשת.</li></ul>
<p>לקשר Function app קיים זו פקודה אחת. שים לב שהיא מקבלת את ה-resource ID המלא ואת האזור של ה-backend עצמו:</p>
<pre># link an existing Function app to the production environment (Standard)
az staticwebapp backends link \\
  --name swa-portal-prod --resource-group rg-portal \\
  --backend-resource-id /subscriptions/&lt;sub&gt;/resourceGroups/rg-portal/providers/Microsoft.Web/sites/func-portal-prod \\
  --backend-region westeurope</pre>
<p>מה מרוויחים? כש-<code>/api</code> נמצא על אותו origin אין CORS, וזהות ה-<code>x-ms-client-principal</code> מועברת ל-backend. על מה מוותרים? על בקשות ארוכות. דוח שלוקח שתי דקות שייך מאחורי queue: ה-API מקבל את הבקשה, worker עושה את העבודה, והלקוח בודק מדי פעם את הסטטוס.</p>
<p>יש עוד מגבלה אחת, והיא מפתיעה צוותים ב-pull request הראשון. <strong>אי אפשר לקשר backends מקושרים לסביבות של pull requests</strong>, אז ל-previews של PR אין API אלא אם מתכננים לזה. למשל, ה-frontend של ה-preview יכול לקרוא ל-API של staging על דומיין משלו.</p>
<p>וזה מביא אותנו ל-previews עצמם.</p>`
        )
      },
      {
        h: T("Public previews, your domain, and the whole thing as code", "Previews ציבוריים, הדומיין שלך, והכול כקוד"),
        body: T(
          `<p>Each PR against the watched branch gets its own <strong>environment</strong> at <code>https://&lt;subdomain&gt;-&lt;PR#&gt;.&lt;region&gt;.azurestaticapps.net</code>. The address stays the same for the life of the PR, and the environment is deleted when the PR closes. These environments exist only with GitHub Actions, and aren't geo-distributed.</p>
<p>Two things to know before you rely on them. First, they are <strong>public even if the repo is private</strong>. If previews must not exist at all, set <code>stagingEnvironmentPolicy</code> to <code>Disabled</code>. Second, Free allows 3 and Standard 10. When they're all taken, new PR deploys fail until a PR is closed or an old environment is deleted (<code>az staticwebapp environment list</code> / <code>delete</code>).</p>
<p>For a <strong>custom domain</strong>, a subdomain is a <code>CNAME</code> to <code>&lt;name&gt;.azurestaticapps.net</code>. An apex domain is validated with a TXT record, and then pointed with an ALIAS record (an Azure DNS alias to the resource) or your DNS provider's flattening. The certificate is free and renews itself.</p>
<p>You don't need a deploy to test the config. The <strong>SWA CLI</strong> (<code>npm i -g @azure/static-web-apps-cli</code>) emulates the platform locally: routes, fallback, headers, a mock <code>/.auth</code> login and the <code>/api</code> proxy. The same tool also deploys, so look at the comment on the third line:</p>
<pre>swa init                                   # writes swa-cli.config.json
swa start http://localhost:5173 --api-location api   # proxy your dev server, emulator on :4280
swa deploy ./dist --env production         # default --env is PREVIEW, not production
SWA_CLI_DEPLOYMENT_TOKEN=... swa deploy ./dist --env production   # CI</pre>
<p>Without <code>--env production</code> the job is green, and the new version is on a preview address. If production "didn't change" after a CLI deploy, check this first.</p>
<p>Finally, <strong>Bicep</strong>. Here the resource is created without a repo link, so no workflow is committed for you, and your own pipeline deploys with the token. The file also links the Function app from the previous section and connects the domain:</p>
<pre>resource swa 'Microsoft.Web/staticSites@2024-04-01' = {
  name: 'swa-portal-prod'
  location: 'westeurope'
  sku: { name: 'Standard', tier: 'Standard' }
  properties: {
    stagingEnvironmentPolicy: 'Enabled'
    allowConfigFileUpdates: true
  }
}
resource func 'Microsoft.Web/sites@2023-12-01' existing = { name: 'func-portal-prod' }
resource api 'Microsoft.Web/staticSites/linkedBackends@2024-04-01' = {
  parent: swa
  name: 'backend'
  properties: { backendResourceId: func.id, region: 'westeurope' }
}
resource www 'Microsoft.Web/staticSites/customDomains@2024-04-01' = {
  parent: swa
  name: 'portal.example.com'      // the CNAME must exist first
  properties: {}
}</pre>
<blockquote>💡 Real world: the resource only lives in a few regions (for example <code>westeurope</code>, <code>eastus2</code>); the static content is served globally anyway. The region matters for managed Functions latency and for data-residency reviews.</blockquote>
<p>Back to the portal that let a private account in. The fix is a Standard plan, a provider bound to your tenant, an API that checks the roles itself, and previews that are disabled or hold no real data. The thing to remember is that defaults here are open: <code>authenticated</code> means anyone, and a preview is public.</p>
<p>To deploy the Bicep file safely, continue to <a href="#/lesson/bicep-deep">Bicep in depth</a>. To check whether SWA is the right host for your site, see <a href="#/lesson/static-platforms-compare">choosing a static host</a>.</p>`,
          `<p>כל PR מול ה-branch שנצפה מקבל <strong>סביבה</strong> משלו בכתובת <code>https://&lt;subdomain&gt;-&lt;PR#&gt;.&lt;region&gt;.azurestaticapps.net</code>. הכתובת נשארת אותו דבר לאורך חיי ה-PR, והסביבה נמחקת כשהוא נסגר. הסביבות האלה קיימות רק עם GitHub Actions, ולא מפוזרות גיאוגרפית.</p>
<p>יש שני דברים לדעת לפני שסומכים עליהן. קודם כול, הן <strong>ציבוריות גם כשה-repo פרטי</strong>. אם אסור שיהיו previews בכלל, מגדירים את <code>stagingEnvironmentPolicy</code> ל-<code>Disabled</code>. שנית, ב-Free מותרות 3 וב-Standard מותרות 10. כשכולן תפוסות, deploys של PR-ים חדשים נכשלים עד שסוגרים PR או מוחקים סביבה ישנה (<code>az staticwebapp environment list</code> ו-<code>delete</code>).</p>
<p>ב<strong>דומיין משלך</strong>, תת-דומיין הוא <code>CNAME</code> ל-<code>&lt;name&gt;.azurestaticapps.net</code>. דומיין apex מאומת עם רשומת TXT, ואז מצביעים עליו עם רשומת ALIAS (alias של Azure DNS למשאב) או עם ה-flattening של ספק ה-DNS שלך. התעודה חינמית ומתחדשת לבד.</p>
<p>לא צריך deploy כדי לבדוק את ההגדרות. <strong>ה-SWA CLI</strong> (<code>npm i -g @azure/static-web-apps-cli</code>) מדמה את הפלטפורמה מקומית: routes, fallback, headers, login מדומה ב-<code>/.auth</code> וה-proxy ל-<code>/api</code>. אותו כלי גם עושה deploy, אז הסתכל על ההערה בשורה השלישית:</p>
<pre>swa init                                   # writes swa-cli.config.json
swa start http://localhost:5173 --api-location api   # proxy your dev server, emulator on :4280
swa deploy ./dist --env production         # default --env is PREVIEW, not production
SWA_CLI_DEPLOYMENT_TOKEN=... swa deploy ./dist --env production   # CI</pre>
<p>בלי <code>--env production</code> ה-job ירוק, והגרסה החדשה נמצאת בכתובת של preview. אם ה-production "לא השתנה" אחרי deploy מה-CLI, בדוק את זה קודם.</p>
<p>ולבסוף, <strong>Bicep</strong>. כאן המשאב נוצר בלי חיבור ל-repo, ולכן אף workflow לא נכנס ב-commit בשבילך, וה-pipeline שלך עושה deploy עם ה-token. הקובץ גם מקשר את ה-Function app מהחלק הקודם ומחבר את הדומיין:</p>
<pre>resource swa 'Microsoft.Web/staticSites@2024-04-01' = {
  name: 'swa-portal-prod'
  location: 'westeurope'
  sku: { name: 'Standard', tier: 'Standard' }
  properties: {
    stagingEnvironmentPolicy: 'Enabled'
    allowConfigFileUpdates: true
  }
}
resource func 'Microsoft.Web/sites@2023-12-01' existing = { name: 'func-portal-prod' }
resource api 'Microsoft.Web/staticSites/linkedBackends@2024-04-01' = {
  parent: swa
  name: 'backend'
  properties: { backendResourceId: func.id, region: 'westeurope' }
}
resource www 'Microsoft.Web/staticSites/customDomains@2024-04-01' = {
  parent: swa
  name: 'portal.example.com'      // the CNAME must exist first
  properties: {}
}</pre>
<blockquote>💡 מהשטח: המשאב עצמו קיים רק בכמה אזורים (למשל <code>westeurope</code> או <code>eastus2</code>), והתוכן הסטטי מוגש גלובלית בכל מקרה. האזור משנה בשביל ה-latency של ה-Functions המנוהלות ובשביל בדיקות של data residency.</blockquote>
<p>נחזור לפורטל שנתן לחשבון פרטי להיכנס. התיקון הוא תוכנית Standard, ספק שקשור ל-tenant שלך, API שבודק בעצמו את התפקידים, ו-previews כבויים או בלי דאטה אמיתי. מה שצריך לזכור הוא שברירות המחדל כאן פתוחות: <code>authenticated</code> אומר כל אחד, ו-preview הוא ציבורי.</p>
<p>כדי לעשות deploy לקובץ ה-Bicep בצורה בטוחה, המשך לשיעור על <a href="#/lesson/bicep-deep">Bicep לעומק</a>. כדי לבדוק אם SWA הוא ה-host הנכון לאתר שלך, קרא על <a href="#/lesson/static-platforms-compare">בחירת host לאתר סטטי</a>.</p>`
        )
      }
    ],
    diagram: "GitHub PR #42 --> workflow (Azure/static-web-apps-deploy@v1, Oryx build)\n                     |  app_location / output_location / api_location\n                     v\n   preview env  <name>-42.westeurope.azurestaticapps.net   (public! 3 Free / 10 Standard)\n   merge main  --> production env --> custom domain + free cert\n\nrequest --> /.auth/* (login, me, logout)\n        --> routes[] (first match: allowedRoles, rewrite, redirect, headers)\n        --> file exists? serve : navigationFallback -> /index.html (200)  [exclude -> 404]\n        --> /api/* --> managed Functions (all plans)  OR  linked backend (Standard)\n                        HTTP only, 45 s max, x-ms-client-principal forwarded",
    handsOn: [
      { cmd: "npx @azure/static-web-apps-cli start ./dist --api-location ./api", what: T("Run the SWA emulator on localhost:4280: staticwebapp.config.json routes, fallback, mock /.auth login and the /api proxy, before any deploy.", "להריץ את האמולטור של SWA על localhost:4280: ה-routes של staticwebapp.config.json, ה-fallback, login מדומה ב-/.auth וה-proxy ל-/api, לפני כל deploy.") },
      { cmd: "curl -s https://<app>.azurestaticapps.net/.auth/me", what: T("See the clientPrincipal for your session (null when anonymous); with a browser cookie it shows provider and roles.", "לראות את ה-clientPrincipal של ה-session שלך (null כשאתה אנונימי). עם cookie של דפדפן הוא מציג את הספק ואת התפקידים.") },
      { cmd: "for p in / /dashboard/123 /assets/missing.js; do curl -s -o /dev/null -w \"%{http_code} $p\\n\" https://<app>.azurestaticapps.net$p; done", what: T("Prove the fallback: the home page and a deep link give 200, a missing asset in an excluded path gives 404.", "להוכיח את ה-fallback: דף הבית ו-deep link מחזירים 200, ו-asset חסר בנתיב שהוחרג מחזיר 404.") },
      { cmd: "az staticwebapp environment list --name swa-portal-prod --resource-group rg-portal -o table", what: T("List production and PR environments to see how many preview slots are used before the next PR fails to deploy.", "לראות את סביבת ה-production ואת סביבות ה-PR, כדי לדעת כמה מקומות preview תפוסים לפני שה-PR הבא ייכשל ב-deploy.") },
      { cmd: "az staticwebapp show --name swa-portal-prod --resource-group rg-portal --query \"{sku:sku.name, host:defaultHostname, staging:stagingEnvironmentPolicy}\"", what: T("Check the plan, default hostname and staging policy of the resource.", "לבדוק את התוכנית, את שם ה-host של ברירת המחדל ואת מדיניות ה-staging של המשאב.") }
    ],
    mnemonic: T(
      "App, Api, Output: three locations. Config must reach Output. 'authenticated' means anyone, not us. Previews are public.",
      "App, Api, Output: שלושה מיקומים. ההגדרות חייבות להגיע ל-Output. 'authenticated' זה כל אחד, לא אנחנו. Previews ציבוריים."
    ),
    pitfalls: [
      T("Treating the 'authenticated' role as 'our staff': the preconfigured Entra ID provider accepts any Microsoft account from any tenant. Use invitations/custom roles or a custom tenant-bound provider on Standard.",
        "להתייחס לתפקיד 'authenticated' כאל 'העובדים שלנו': ספק ה-Entra ID המוגדר מראש מקבל כל חשבון Microsoft מכל tenant. משתמשים בהזמנות ובתפקידים משלך, או ב-Standard בספק משלך שקשור ל-tenant."),
      T("Putting staticwebapp.config.json in the repo root while the built output is dist/ with skip_app_build: the config never deploys, and deep links, headers and role rules silently vanish.",
        "לשים את staticwebapp.config.json בשורש ה-repo כשהפלט הבנוי הוא dist/ עם skip_app_build: ההגדרות אף פעם לא עולות, ו-deep links, headers וחוקי תפקידים נעלמים בשקט."),
      T("Assuming PR previews are private or have the production API: they are public, and linked backends can't be attached to PR environments.",
        "להניח ש-previews של PR פרטיים או שיש להם את ה-API של production: הם ציבוריים, ואי אפשר לחבר backends מקושרים לסביבות של PR."),
      T("Running 'swa deploy ./dist' from CI and wondering why production didn't change: the default environment is preview; pass --env production.",
        "להריץ 'swa deploy ./dist' מה-CI ולתהות למה ה-production לא השתנה: סביבת ברירת המחדל היא preview, צריך להעביר --env production.")
    ],
    interview: [
      { q: T("An internal portal on Azure SWA must be reachable only by your company's employees. How do you set it up?", "פורטל פנימי על Azure SWA צריך להיות נגיש רק לעובדי החברה שלך. איך אתה מגדיר את זה?"),
        a: T("Standard plan. Register a custom Entra ID provider with your tenant's issuer (this disables the preconfigured GitHub and any-tenant Entra providers), require authenticated (or a custom role) on /* and redirect 401 to /.auth/login/aad via responseOverrides. Have the API verify x-ms-client-principal roles itself. Optionally add a private endpoint or allowedIpRanges, and remember PR previews are public: disable them or keep them free of real data.",
             "תוכנית Standard. רושמים ספק Entra ID משלך עם ה-issuer של ה-tenant שלך (זה מכבה את ספק ה-GitHub ואת ספק ה-Entra שמקבל כל tenant), דורשים authenticated (או תפקיד משלך) על /* ומפנים 401 ל-/.auth/login/aad דרך responseOverrides. ה-API בודק בעצמו את התפקידים ב-x-ms-client-principal. אפשר להוסיף private endpoint או allowedIpRanges, וזוכרים ש-previews של PR ציבוריים: מכבים אותם או שומרים אותם בלי דאטה אמיתי.") },
      { q: T("When would you choose a linked backend over managed Functions?", "מתי תבחר ב-backend מקושר ולא ב-Functions מנוהלות?"),
        a: T("When the API already exists or needs more than HTTP triggers (queues, timers, durable workflows), its own scaling plan, VNet integration on the backend side, managed identity, or a container (Container Apps) or APIM policies; and when it must be deployed on its own lifecycle. Cost: Standard plan, one backend per environment, still 45 s per request through SWA, and no linked backend on PR environments.",
             "כשה-API כבר קיים או צריך יותר מ-HTTP triggers (queues, timers, durable workflows), תוכנית scaling משלו, שילוב ב-VNet בצד ה-backend, managed identity, container (Container Apps) או policies של APIM, וכשצריך לעשות לו deploy במחזור חיים משלו. המחיר: תוכנית Standard, backend אחד לכל סביבה, עדיין 45 שניות לבקשה דרך ה-SWA, ואין backend מקושר בסביבות של PR.") }
    ],
    quiz: [
      { q: T("Your SPA on SWA has navigationFallback to /index.html with exclude ['/assets/*']. What does a request for a missing /assets/old-chunk.js return?", "ל-SPA שלך ב-SWA יש navigationFallback ל-/index.html עם exclude ['/assets/*']. מה חוזר מבקשה ל-/assets/old-chunk.js שלא קיים?"),
        options: [T("index.html with 200", "index.html עם 200"), T("A redirect to /", "הפניה ל-/"), T("404", "404"), T("401", "401")],
        answer: 2,
        explain: T("Excluded paths don't get the fallback, so a missing file is a real 404, which is what you want for assets (no HTML served as JavaScript).", "נתיבים שהוחרגו לא מקבלים את ה-fallback, אז קובץ חסר הוא 404 אמיתי, וזה מה שרוצים ל-assets (בלי HTML שמוגש כ-JavaScript).") },
      { q: T("Which feature requires the Standard plan?", "איזה פיצ'ר דורש את תוכנית Standard?"),
        options: [T("navigationFallback", "navigationFallback"), T("Linking an existing Container App as the /api backend", "קישור Container App קיים כ-backend של /api"), T("Login with GitHub via /.auth/login/github", "Login עם GitHub דרך /.auth/login/github"), T("PR preview environments", "סביבות preview ל-PR")],
        answer: 1,
        explain: T("Bring-your-own backends (Functions, App Service, Container Apps, APIM) are Standard only. Fallback, preconfigured auth and previews (3 on Free) work on every plan.", "Backends משלך (Functions, App Service, Container Apps, APIM) זמינים רק ב-Standard. לעומת זאת fallback, auth מוגדר מראש ו-previews (3 ב-Free) עובדים בכל התוכניות.") },
      { q: T("A route rule { \"route\": \"/*\", \"allowedRoles\": [\"authenticated\"] } with only the preconfigured providers. Who can get in?", "חוק route על /* דורש את התפקיד authenticated, ויש רק את הספקים המוגדרים מראש. מי יכול להיכנס?"),
        options: [T("Anyone who signs in with any GitHub or Microsoft account", "כל מי שמתחבר עם חשבון GitHub או Microsoft כלשהו"), T("Only users in your Entra tenant", "רק משתמשים ב-tenant שלך ב-Entra"), T("Only invited users", "רק משתמשים מוזמנים"), T("Nobody until you add a custom provider", "אף אחד עד שמוסיפים ספק משלך")],
        answer: 0,
        explain: T("The preconfigured Entra ID provider allows any Microsoft account, and GitHub allows any GitHub user. Restrict with a custom role or a tenant-bound custom provider (Standard).", "ספק ה-Entra ID המוגדר מראש מאפשר כל חשבון Microsoft, ו-GitHub מאפשר כל משתמש GitHub. מגבילים עם תפקיד משלך או עם ספק משלך שקשור ל-tenant (ב-Standard).") },
      { q: T("CI runs 'swa deploy ./dist' with a valid deployment token. The job is green, but production shows the old version. Most likely cause?", "ה-CI מריץ 'swa deploy ./dist' עם deployment token תקין. ה-job ירוק, אבל ה-production מציג את הגרסה הישנה. מה הסיבה הסבירה?"),
        options: [T("The token belongs to a different subscription", "ה-token שייך ל-subscription אחר"), T("SWA caches HTML for 24 hours", "SWA שומר HTML ב-cache ל-24 שעות"), T("The managed Functions build failed", "ה-build של ה-Functions המנוהלות נכשל"), T("swa deploy defaults to the preview environment; it needs --env production", "swa deploy עושה deploy לסביבת preview כברירת מחדל. צריך --env production")],
        answer: 3,
        explain: T("The SWA CLI's --env defaults to preview. Pass --env production for a production deploy.", "ברירת המחדל של --env ב-SWA CLI היא preview. מעבירים --env production בשביל deploy ל-production.") }
    ],
    related: ["static-platforms-compare", "bicep-deep", "cicd-github-actions", "flow-login-sso", "faas-vs-container-serverless", "netlify-deep"]
  });

  // ------------------------------------------------------------------ glossary
  INFRA.glossary.push(
    { term: "netlify.toml", track: "cloud",
      def: T("Netlify's config file in the repo: build command, publish folder, per-context settings ([context.deploy-preview] etc.), redirects, headers and functions. Its settings override the UI.",
             "קובץ ההגדרות של Netlify בתוך ה-repo: פקודת ה-build, תיקיית ה-publish, הגדרות לכל context (כמו [context.deploy-preview]), redirects, headers ו-functions. ההגדרות בו גוברות על הממשק."), lesson: "netlify-deep" },
    { term: "Deploy context", track: "cloud", aliases: ["deploy contexts", "branch deploy", "branch deploys"],
      def: T("Netlify's name for the kind of deploy: production, deploy-preview (a PR), branch-deploy (another branch) or dev (local). Each can have its own build command and environment variables.",
             "השם של Netlify לסוג ה-deploy: production, deploy-preview (PR), branch-deploy (branch אחר) או dev (מקומי). לכל אחד יכולים להיות פקודת build ומשתני סביבה משלו."), lesson: "netlify-deep" },
    { term: "Atomic deploy", track: "cloud", aliases: ["atomic deploys", "immutable deployment", "immutable deploy"],
      def: T("A deploy published all at once as a complete, unchangeable snapshot: visitors get either the whole old version or the whole new one, and rollback just points back at an older snapshot.",
             "Deploy שמתפרסם בבת אחת כ-snapshot שלם שלא משתנה: מבקרים מקבלים או את כל הגרסה הישנה או את כל החדשה, ו-rollback רק מצביע שוב על snapshot ישן."), lesson: "netlify-deep" },
    { term: "vercel.json", track: "cloud",
      def: T("Vercel's project config file: build and output settings, redirects, rewrites (applied after the filesystem), headers, cleanUrls, regions and function settings.",
             "קובץ ההגדרות של פרויקט ב-Vercel: הגדרות build ופלט, redirects, rewrites (שמופעלים אחרי מערכת הקבצים), headers, cleanUrls, אזורים והגדרות functions."), lesson: "vercel-deep" },
    { term: "Fluid compute", track: "cloud",
      def: T("Vercel's execution model for Functions: one instance serves many concurrent requests, and billing counts active CPU time plus provisioned memory rather than idle waiting.",
             "מודל ההרצה של Vercel ל-Functions, שבו instance אחד משרת הרבה בקשות במקביל, והחיוב סופר זמן CPU פעיל וזיכרון מוקצה, לא זמן המתנה."), lesson: "vercel-deep" },
    { term: "Incremental Static Regeneration", track: "cloud", aliases: ["on-demand revalidation"],
      def: T("Serving a prebuilt page from cache and regenerating it in the background after a revalidate interval or an explicit revalidation call; the first visitor after expiry still gets the stale copy instantly.",
             "הגשה של דף שנבנה מראש מה-cache, ויצירה מחדש שלו ברקע אחרי זמן revalidate או אחרי קריאה מפורשת ל-revalidation. המבקר הראשון אחרי שהתוקף עבר עדיין מקבל מיד את העותק הישן."), lesson: "vercel-deep" },
    { term: "staticwebapp.config.json", track: "cloud",
      def: T("Azure Static Web Apps' config file: ordered route rules with allowedRoles, navigationFallback for SPAs, responseOverrides, globalHeaders, auth providers and networking. It must end up at the root of the build output.",
             "קובץ ההגדרות של Azure Static Web Apps: חוקי route לפי סדר עם allowedRoles, navigationFallback ל-SPA, responseOverrides, globalHeaders, ספקי auth ורשת. הוא חייב להגיע לשורש של פלט ה-build."), lesson: "azure-static-web-apps-deep" },
    { term: "Linked backend", track: "cloud", aliases: ["linked backends", "bring your own API", "bring your own functions"],
      def: T("On Azure Static Web Apps Standard, an existing Functions app, App Service, Container App or API Management instance attached to serve the site's /api route, with the user identity forwarded.",
             "ב-Azure Static Web Apps בתוכנית Standard: Functions app, App Service, Container App או API Management קיימים שמחוברים כדי לשרת את ה-route של /api באתר, עם העברה של זהות המשתמש."), lesson: "azure-static-web-apps-deep" }
  );

  // ------------------------------------------------------------------ scenario
  const c = (enL, heL, next, score, enF, heF) => ({ label: T(enL, heL), next, score, feedback: T(enF, heF) });

  INFRA.scenarios.push({
    id: "spa-deep-link-404-after-migration",
    icon: "🔀",
    title: T("SPA moved to a new static host: deep links return 404", "SPA עבר ל-host סטטי חדש: deep links מחזירים 404"),
    start: "s1",
    steps: {
      s1: {
        text: T("10:05. Last night the team moved the customer dashboard (a Vite + React SPA with a History API router) from Netlify to Azure Static Web Apps and switched the DNS of app.example.com. Since 08:00 support tickets pile up: 'links from our emails show 404'. The synthetic check on /dashboard/123 is red. The home page works, and clicking around from it works too.",
                "10:05. אתמול בלילה הצוות העביר את דשבורד הלקוחות (SPA של Vite ו-React עם router של History API) מ-Netlify ל-Azure Static Web Apps, והחליף את ה-DNS של app.example.com. מ-08:00 נערמות פניות לתמיכה: 'לינקים מהמיילים שלנו מראים 404'. ה-synthetic check על /dashboard/123 אדום. דף הבית עובד, וגם ניווט שמתחיל ממנו עובד."),
        data: `$ curl -s -o /dev/null -w '%{http_code}\\n' https://app.example.com/
200
$ curl -sI https://app.example.com/dashboard/123 | head -4
HTTP/2 404
content-type: text/html
x-azure-ref: 20261213T080512Z-17c9...
$ dig +short app.example.com CNAME
gentle-river-0a1b2c3.westeurope.azurestaticapps.net.`,
        choices: [
          c("Compare the old and new host with curl, and look at which routing files the build output actually contains", "להשוות את ה-host הישן והחדש עם curl, ולבדוק אילו קבצי routing באמת נמצאים בפלט ה-build", "s2", 15,
            "Right. Home works and in-app navigation works, so files are there; only server-side handling of unknown paths differs. Measure that.",
            "נכון. דף הבית עובד וניווט בתוך האפליקציה עובד, אז הקבצים שם. רק הטיפול של השרת בנתיבים לא מוכרים שונה. מודדים את זה."),
          c("Point DNS back to Netlify right now", "להחזיר עכשיו את ה-DNS ל-Netlify", "s1b", 0,
            "A fair mitigation if the impact is big, but it doesn't tell you what broke, and DNS rollback isn't instant.",
            "צעד מקל הוגן אם ההשפעה גדולה, אבל הוא לא אומר לך מה נשבר, ו-rollback של DNS לא מיידי."),
          c("Delete the old Netlify site so there's no confusion about which host serves traffic", "למחוק את האתר הישן ב-Netlify כדי שלא יהיה בלבול איזה host מגיש תעבורה", "lose", -20,
            "You just destroyed your only rollback path, and resolvers with the old record cached now hit a dead site.",
            "הרגע השמדת את דרך החזרה היחידה שלך, ו-resolvers שעדיין שומרים את הרשומה הישנה מגיעים עכשיו לאתר מת.")
        ]
      },
      s1b: {
        text: T("The record's TTL was 3600, so for up to an hour users are split between hosts, and the next release would hit the same wall anyway. You keep the DNS rollback as plan B and start diagnosing.",
                "ה-TTL של הרשומה היה 3600, אז עד שעה המשתמשים מפוצלים בין שני ה-hosts, וה-release הבא ייתקע באותו קיר בכל מקרה. אתה משאיר את ה-rollback של ה-DNS כתוכנית ב' ומתחיל לאבחן."),
        choices: [
          c("Compare old and new host with curl and inspect the build output", "להשוות את ה-host הישן והחדש עם curl ולבדוק את פלט ה-build", "s2", 5,
            "Good: a mitigation ready, and the diagnosis running.", "טוב: יש צעד מקל מוכן, והאבחון רץ.")
        ]
      },
      s2: {
        text: T("You curl the old Netlify URL directly and list what the pipeline deployed.", "אתה עושה curl ישירות לכתובת הישנה ב-Netlify ובודק מה ה-pipeline העלה."),
        data: `$ curl -sI https://dashboard-acme.netlify.app/dashboard/123 | grep -iE '^HTTP|x-nf-request-id'
HTTP/2 200
x-nf-request-id: 01JF3K...

$ ls -a dist/
.  ..  _redirects  assets  favicon.svg  index.html

$ cat dist/_redirects
/v1/*   https://api.example.com/v1/:splat   200
/*      /index.html                          200

$ ls dist/staticwebapp.config.json
ls: cannot access 'dist/staticwebapp.config.json': No such file or directory`,
        choices: [
          c("The SPA fallback lived in Netlify's _redirects, which SWA ignores. Add staticwebapp.config.json with navigationFallback to /index.html (excluding /assets/*) and make sure it lands in dist/", "ה-SPA fallback ישב ב-_redirects של Netlify, ו-SWA מתעלם ממנו. מוסיפים staticwebapp.config.json עם navigationFallback ל-/index.html (בלי /assets/*) ומוודאים שהוא מגיע ל-dist/", "s3", 20,
            "Exactly. Each host has its own dialect for the same rule; the migration copied the files, not the routing.",
            "בדיוק. לכל host יש ניב משלו לאותו חוק. המיגרציה העתיקה את הקבצים, לא את ה-routing."),
          c("Switch the app to HashRouter so the server never sees the path", "להעביר את האפליקציה ל-HashRouter כדי שהשרת אף פעם לא יראה את הנתיב", "s2b", -5,
            "It would work, but every link already sent in emails (/dashboard/123) still 404s, and you change every URL forever.",
            "זה היה עובד, אבל כל לינק שכבר נשלח במיילים (/dashboard/123) עדיין מחזיר 404, ואתה משנה כל URL לתמיד."),
          c("Move _redirects to the repo root so SWA picks it up", "להעביר את _redirects לשורש ה-repo כדי ש-SWA ימצא אותו", "s2b", -10,
            "SWA doesn't read _redirects anywhere. Its only routing file is staticwebapp.config.json.",
            "SWA לא קורא _redirects בשום מקום. קובץ ה-routing היחיד שלו הוא staticwebapp.config.json.")
        ]
      },
      s2b: {
        text: T("Nothing changes for the emailed links: /dashboard/123 is still 404 on the new host.", "שום דבר לא משתנה בלינקים מהמיילים: /dashboard/123 עדיין מחזיר 404 ב-host החדש."),
        choices: [
          c("Add staticwebapp.config.json with navigationFallback and ship it in dist/", "להוסיף staticwebapp.config.json עם navigationFallback ולשלוח אותו בתוך dist/", "s3", 5,
            "Right fix, after a detour.", "התיקון הנכון, אחרי עיקוף.")
        ]
      },
      s3: {
        text: T("You add public/staticwebapp.config.json (Vite copies public/ into dist/) and deploy. Deep links now return 200 and the dashboard shell loads. But the order details panel shows an error, and the browser console says: SyntaxError: Unexpected token '&lt;', \"&lt;!doctype \"... is not valid JSON.",
                "אתה מוסיף את public/staticwebapp.config.json (ה-Vite מעתיק את public/ לתוך dist/) ועושה deploy. עכשיו deep links מחזירים 200 ושלד הדשבורד נטען. אבל חלון פרטי ההזמנה מציג שגיאה, וה-console של הדפדפן מציג SyntaxError על JSON לא תקין שמתחיל ב-&lt;!doctype, כלומר במקום JSON חזר HTML."),
        data: `$ curl -s -o /dev/null -w '%{http_code}\\n' https://app.example.com/dashboard/123
200
$ curl -si https://app.example.com/v1/orders/123 | head -5
HTTP/2 200
content-type: text/html
...
<!doctype html><html lang="en"><head><meta charset="UTF-8" />`,
        choices: [
          c("The old _redirects also proxied /v1/* to the API. On SWA that path now hits the fallback and returns index.html. Call https://api.example.com directly (CORS for app.example.com, base URL from a build variable), and add /v1/* to the fallback exclude so a wrong call fails as 404, not HTML", "ה-_redirects הישן גם עשה proxy ל-/v1/* מול ה-API. ב-SWA הנתיב הזה מגיע עכשיו ל-fallback ומחזיר index.html. קוראים ישירות ל-https://api.example.com (CORS ל-app.example.com, כתובת בסיס ממשתנה של build), ומוסיפים את /v1/* ל-exclude של ה-fallback כדי שקריאה שגויה תיכשל כ-404 ולא כ-HTML", "s4", 20,
            "Yes. SWA route rewrites must be relative to the app, so it can't proxy to an external origin; /api with a linked backend (Standard) is the other option, but it needs the /api prefix.",
            "כן. ב-SWA ה-rewrite של route חייב להיות יחסי לאפליקציה, אז הוא לא יכול לעשות proxy ל-origin חיצוני. האפשרות השנייה היא /api עם backend מקושר (Standard), אבל היא דורשת את הקידומת /api."),
          c("Add a route { \"route\": \"/v1/*\", \"rewrite\": \"https://api.example.com/v1/*\" }", "להוסיף חוק route שעושה rewrite של /v1/* ישר לכתובת של ה-API החיצוני", "s3b", -10,
            "SWA rewrite values must be relative to the root of the app; it doesn't proxy to external URLs.",
            "ב-SWA ערכי rewrite חייבים להיות יחסיים לשורש האפליקציה. הוא לא עושה proxy לכתובות חיצוניות."),
          c("Remove navigationFallback: it's what broke the API", "להסיר את navigationFallback: הוא מה ששבר את ה-API", "lose", -15,
            "The fallback only made the API failure look like HTML. Removing it brings back every deep-link 404, and the API calls still have nowhere to go.",
            "ה-fallback רק גרם לכשל של ה-API להיראות כמו HTML. הסרה שלו מחזירה את כל ה-404 של ה-deep links, ולקריאות ה-API עדיין אין לאן ללכת.")
        ]
      },
      s3b: {
        text: T("The deploy rejects the rule (or it never matches), and /v1/orders/123 still returns index.html.", "ה-deploy דוחה את החוק (או שהוא אף פעם לא תופס), ו-/v1/orders/123 עדיין מחזיר index.html."),
        choices: [
          c("Call the API on its own domain with CORS, and exclude /v1/* from the fallback", "לקרוא ל-API על הדומיין שלו עם CORS, ולהחריג את /v1/* מה-fallback", "s4", 5,
            "That's the portable fix.", "זה התיקון הנייד.")
        ]
      },
      s4: {
        text: T("API calls work, deep links work, tickets stop. Before closing, you decide how to stop the next host migration from repeating this. The table below shows the same two rules (SPA fallback and API path) in each host's dialect.",
                "קריאות ה-API עובדות, deep links עובדים, והפניות נעצרות. לפני שסוגרים, אתה מחליט איך למנוע מהמעבר הבא בין hosts לחזור על זה. הטבלה למטה מראה את אותם שני חוקים (SPA fallback ונתיב ה-API) בניב של כל host."),
        data: `SPA fallback, per host:
  Netlify      _redirects:  /*  /index.html  200
  Vercel       vercel.json: "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }]
  Azure SWA    staticwebapp.config.json: "navigationFallback": { "rewrite": "/index.html", "exclude": ["/assets/*"] }
  Cloudflare   Pages: automatic if no top-level 404.html | Workers: "not_found_handling": "single-page-application"
  GitHub Pages no rewrites: prerender routes, hash routing, or the 404.html trick
  S3+CloudFront CloudFront Function rewrite (or error mapping 403/404 -> /index.html, status 200)

External API proxy: Netlify 200-to-URL, Vercel external rewrite, Cloudflare Worker; SWA: no -> own domain + CORS or /api linked backend`,
        choices: [
          c("Add a post-deploy smoke test that runs against the preview URL before any DNS change: a deep link must be 200 HTML, a missing asset 404, an API path JSON. Keep routing in one repo file that generates each host's config", "להוסיף smoke test אחרי deploy שרץ מול כתובת ה-preview לפני כל שינוי DNS: deep link חייב להחזיר 200 עם HTML, asset חסר 404, ונתיב API צריך להחזיר JSON. ולשמור את ה-routing בקובץ אחד ב-repo שמייצר את ההגדרות של כל host", "win", 15,
            "This turns a 2-hour incident into a failed CI check that nobody outside the team ever sees.",
            "זה הופך תקלה של שעתיים לבדיקת CI שנכשלה, שאף אחד מחוץ לצוות לא רואה."),
          c("Close the incident; it's fixed", "לסגור את התקלה, זה תוקן", "win", 5,
            "Fixed today, but nothing stops the same gap on the next migration or the next new route.",
            "תוקן להיום, אבל שום דבר לא מונע את אותו פער במעבר הבא או ב-route החדש הבא.")
        ]
      },
      win: {
        text: T("Resolved. Root cause: the migration moved the files but not the routing. Netlify's _redirects carried two rules (SPA fallback and an external API proxy) that Azure SWA doesn't read; SWA needs navigationFallback in staticwebapp.config.json and can't proxy to an external origin. Follow-ups: one routing source in the repo with per-host generators, a smoke test (deep link, missing asset, API content-type) against the preview before DNS changes, DNS TTL lowered to 300 a day before any move, and the old host kept alive until the TTL has passed twice.",
                "נפתר. סיבת השורש: המיגרציה העבירה את הקבצים אבל לא את ה-routing. ב-_redirects של Netlify היו שני חוקים (SPA fallback ו-proxy ל-API חיצוני) ש-Azure SWA לא קורא. ב-SWA צריך navigationFallback בתוך staticwebapp.config.json, והוא לא יכול לעשות proxy ל-origin חיצוני. המשך: מקור routing אחד ב-repo עם מחוללים לכל host, smoke test (deep link, asset חסר, ה-content-type של ה-API) מול ה-preview לפני שינויי DNS, הורדה של ה-TTL ל-300 יום לפני כל מעבר, ושמירה על ה-host הישן בחיים עד שה-TTL עבר פעמיים."),
        end: "win"
      },
      lose: {
        text: T("Incident made worse. Either the rollback path was destroyed, or the fix for deep links was reverted and every emailed link broke again. Lessons: keep the old host until the move is proven, measure each layer (DNS, files, routing, API) with curl, and translate routing rules explicitly when you change hosts.",
                "התקלה החמירה. או שדרך החזרה הושמדה, או שהתיקון ל-deep links הוחזר אחורה וכל לינק מהמיילים נשבר שוב. הלקחים: שומרים את ה-host הישן עד שהמעבר מוכח, מודדים כל שכבה (DNS, קבצים, routing, API) עם curl, ומתרגמים במפורש את חוקי ה-routing כשמחליפים host."),
        end: "lose"
      }
    },
    lessons: ["azure-static-web-apps-deep", "netlify-deep", "vercel-deep", "static-platforms-compare"]
  });
})();
