window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };

/* Static hosting in depth: GitHub Pages, Cloudflare Pages (and Workers static assets), choosing a host.
   Builds on static-site-hosting (what static means, S3+CloudFront, hashed-asset caching). */
(function () {
  const T = (en, he) => ({ en, he });

  // ------------------------------------------------------------------ 1. GitHub Pages in depth
  INFRA.lessons.push({
    id: "gh-pages-deep",
    track: "cloud",
    order: 160,
    icon: "🐙",
    level: 2,
    minutes: 14,
    title: T("GitHub Pages in depth: publishing source, custom domains, HTTPS, SPA routing and limits",
             "GitHub Pages לעומק: מקור הפרסום, דומיין משלך, HTTPS, routing של SPA ומגבלות"),
    tldr: T(
      "GitHub Pages serves a folder from a repo over a global CDN for free. You choose how it gets there (a branch/folder, or an Actions workflow that uploads an artifact), how the domain points at it (A/AAAA for the apex, CNAME for www, verified so nobody can take it over), and you accept what you cannot change: no custom headers, a fixed 10-minute cache, no server-side rewrites, so SPAs use hash routing or the 404.html trick.",
      "GitHub Pages מגיש תיקייה מתוך repo דרך CDN גלובלי, בחינם. אתה בוחר איך הקבצים מגיעים לשם (branch ותיקייה, או workflow של Actions שמעלה artifact), איך הדומיין מצביע עליו (A ו-AAAA ל-apex, CNAME ל-www, ואימות כדי שאף אחד לא ישתלט עליו), ומקבל את מה שאי אפשר לשנות: אין headers משלך, cache קבוע של 10 דקות, אין rewrites בצד השרת. לכן ב-SPA משתמשים ב-hash routing או בטריק של 404.html."
    ),
    analogy: T(
      "GitHub Pages is a free stall in a huge, well-run market. The market gives you the table, the roof, the security guard and the foot traffic. You decide what goods to put on the table and which sign to hang. But you cannot rebuild the stall: the opening hours, the lighting and the shelf layout are the market's. If you need your own lighting (custom headers) or a back room (server code), you rent a shop elsewhere.",
      "GitHub Pages הוא דוכן חינמי בשוק ענק ומסודר. השוק נותן לך את השולחן, הגג, השומר והקהל. אתה מחליט איזו סחורה לשים על השולחן ואיזה שלט לתלות. אבל אי אפשר לבנות מחדש את הדוכן: שעות הפתיחה, התאורה וסידור המדפים שייכים לשוק. אם אתה צריך תאורה משלך (headers משלך) או מחסן מאחור (קוד שרת), אתה שוכר חנות במקום אחר."
    ),
    sections: [
      {
        h: T("Two publishing sources: a branch, or an Actions workflow", "שני מקורות פרסום: branch, או workflow של Actions"),
        body: T(
          `<p>Under <strong>Settings → Pages → Build and deployment → Source</strong> you pick one of two models. Both end in a GitHub Actions run; the difference is who builds and what gets deployed.</p>
<table><tr><th></th><th>Deploy from a branch</th><th>GitHub Actions</th></tr>
<tr><td>What you choose</td><td>A branch + <code>/</code> (root) or <code>/docs</code></td><td>Your own workflow file</td></tr>
<tr><td>Build</td><td>GitHub runs Jekyll on the folder, unless <code>.nojekyll</code> exists</td><td>Anything: Vite, Hugo, Astro, or no build at all</td></tr>
<tr><td>Build limit</td><td>Soft limit of 10 builds per hour</td><td>Not subject to that limit</td></tr>
<tr><td>Custom domain stored in</td><td>A <code>CNAME</code> file committed to the branch</td><td>The Pages settings only (a <code>CNAME</code> file is ignored)</td></tr>
<tr><td>Good for</td><td>Plain HTML/JS, Jekyll blogs</td><td>Anything with a build step, symlinks, or checks before deploy</td></tr></table>
<p>The Actions flow: build → <code>actions/upload-pages-artifact</code> packs the folder as a gzip tar (no symlinks or hard links) → <code>actions/deploy-pages</code> publishes it to the <code>github-pages</code> environment, using an OIDC token. Without <code>pages: write</code> and <code>id-token: write</code> the deploy job fails.</p>
<pre>name: Deploy site
on:
  push:
    branches: [main]
  workflow_dispatch:
permissions:
  contents: read
  pages: write
  id-token: write
concurrency:
  group: pages
  cancel-in-progress: false   # never kill a deploy halfway
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v6
      - uses: actions/setup-node@v4
        with: { node-version: 22 }
      - run: npm ci &amp;&amp; npm run build      # outputs dist/
      - uses: actions/configure-pages@v5
      - uses: actions/upload-pages-artifact@v4
        with: { path: dist }
  deploy:
    needs: build
    runs-on: ubuntu-latest
    environment:
      name: github-pages
      url: \${{ steps.deployment.outputs.page_url }}
    steps:
      - id: deployment
        uses: actions/deploy-pages@v4</pre>
<blockquote>💡 Real world: a static learning app with no build step (plain HTML + JS, a <code>.nojekyll</code> file at the root) is the ideal "deploy from a branch" case: push to <code>main</code>, and about a minute later the site is live. The moment you add a bundler, switch to Actions so the build output never has to be committed.</blockquote>`,
          `<p>תחת <strong>Settings ← Pages ← Build and deployment ← Source</strong> בוחרים אחד משני מודלים. שניהם נגמרים בהרצה של GitHub Actions. ההבדל הוא מי בונה ומה עולה לאוויר.</p>
<table><tr><th></th><th>Deploy from a branch</th><th>GitHub Actions</th></tr>
<tr><td>מה בוחרים</td><td>Branch ועוד <code>/</code> (שורש) או <code>/docs</code></td><td>קובץ workflow משלך</td></tr>
<tr><td>Build</td><td>GitHub מריץ Jekyll על התיקייה, אלא אם יש <code>.nojekyll</code></td><td>כל דבר: Vite, Hugo, Astro, או בלי build בכלל</td></tr>
<tr><td>מגבלת builds</td><td>מגבלה רכה של 10 builds לשעה</td><td>לא חלה עליו</td></tr>
<tr><td>איפה נשמר הדומיין</td><td>קובץ <code>CNAME</code> שנכנס ל-commit ב-branch</td><td>רק בהגדרות של Pages (קובץ <code>CNAME</code> מתעלמים ממנו)</td></tr>
<tr><td>מתאים ל</td><td>HTML ו-JS פשוטים, בלוגים ב-Jekyll</td><td>כל מה שיש לו build, symlinks או בדיקות לפני deploy</td></tr></table>
<p>הזרימה ב-Actions: build ← <code>actions/upload-pages-artifact</code> אורז את התיקייה כ-tar מכווץ ב-gzip (בלי symlinks ובלי hard links) ← <code>actions/deploy-pages</code> מפרסם אותו ל-environment בשם <code>github-pages</code> בעזרת טוקן OIDC. בלי <code>pages: write</code> ו-<code>id-token: write</code> ה-job של ה-deploy נכשל.</p>
<pre>name: Deploy site
on:
  push:
    branches: [main]
  workflow_dispatch:
permissions:
  contents: read
  pages: write
  id-token: write
concurrency:
  group: pages
  cancel-in-progress: false   # never kill a deploy halfway
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v6
      - uses: actions/setup-node@v4
        with: { node-version: 22 }
      - run: npm ci &amp;&amp; npm run build      # outputs dist/
      - uses: actions/configure-pages@v5
      - uses: actions/upload-pages-artifact@v4
        with: { path: dist }
  deploy:
    needs: build
    runs-on: ubuntu-latest
    environment:
      name: github-pages
      url: \${{ steps.deployment.outputs.page_url }}
    steps:
      - id: deployment
        uses: actions/deploy-pages@v4</pre>
<blockquote>💡 מהשטח: אפליקציית לימוד סטטית בלי build (HTML ו-JS פשוטים, וקובץ <code>.nojekyll</code> בשורש) היא המקרה האידיאלי של פרסום מ-branch: עושים push ל-<code>main</code>, ואחרי בערך דקה האתר באוויר. ברגע שמוסיפים bundler, עוברים ל-Actions כדי שלא תצטרך לעשות commit לתוצרי ה-build.</blockquote>`
        )
      },
      {
        h: T("Jekyll, .nojekyll, and the base-path trap", "Jekyll, הקובץ .nojekyll ומלכודת ה-base path"),
        body: T(
          `<p><strong>Branch publishing runs Jekyll by default.</strong> Jekyll skips files and folders whose names start with <code>_</code> or <code>.</code>, so a build output with <code>_next/</code>, <code>_astro/</code> or <code>_app/</code> deploys "successfully" and then every JS file is a 404. An empty <code>.nojekyll</code> file at the publishing root tells Pages to skip Jekyll and serve the files as they are. With an Actions workflow there is no Jekyll unless you run it yourself.</p>
<p><strong>Three kinds of site, three URL shapes:</strong></p>
<table><tr><th>Kind</th><th>Repo</th><th>URL</th></tr>
<tr><td>User site</td><td><code>&lt;user&gt;.github.io</code></td><td><code>https://&lt;user&gt;.github.io/</code></td></tr>
<tr><td>Organization site</td><td><code>&lt;org&gt;.github.io</code></td><td><code>https://&lt;org&gt;.github.io/</code></td></tr>
<tr><td>Project site</td><td>any repo</td><td><code>https://&lt;owner&gt;.github.io/&lt;repo&gt;/</code></td></tr></table>
<p>One user/org site per account, one project site per repo. The trap is the <strong>project site path</strong>: your app lives under <code>/&lt;repo&gt;/</code>, so an absolute link like <code>&lt;script src="/assets/app.js"&gt;</code> asks for <code>https://&lt;owner&gt;.github.io/assets/app.js</code> and gets a 404. Fixes:</p>
<ul><li>Use relative paths (<code>assets/app.js</code>), which work at any depth and also from <code>file://</code>.</li>
<li>Or tell the bundler the base: Vite <code>base: '/my-repo/'</code>, Astro <code>base</code>, Next.js <code>basePath</code>.</li>
<li>Add a custom domain and the site moves to <code>/</code>, so a hard-coded base breaks the other way. Make the base a build variable.</li></ul>
<blockquote>⚠️ Production tip: test the built folder with a local server mounted at the same sub-path before the first deploy. "Works on localhost:5173, blank page on Pages" is almost always a base path or a Jekyll-skipped <code>_</code> folder.</blockquote>`,
          `<p><strong>פרסום מ-branch מריץ Jekyll כברירת מחדל.</strong> Jekyll מדלג על קבצים ותיקיות ששמם מתחיל ב-<code>_</code> או ב-<code>.</code>, אז תוצר build עם <code>_next/</code>, <code>_astro/</code> או <code>_app/</code> עולה "בהצלחה", ואז כל קובץ JS מחזיר 404. קובץ ריק בשם <code>.nojekyll</code> בשורש הפרסום אומר ל-Pages לדלג על Jekyll ולהגיש את הקבצים כמו שהם. ב-workflow של Actions אין Jekyll אלא אם אתה מריץ אותו בעצמך.</p>
<p><strong>שלושה סוגי אתרים, שלוש צורות של URL:</strong></p>
<table><tr><th>סוג</th><th>Repo</th><th>URL</th></tr>
<tr><td>אתר משתמש</td><td><code>&lt;user&gt;.github.io</code></td><td><code>https://&lt;user&gt;.github.io/</code></td></tr>
<tr><td>אתר ארגון</td><td><code>&lt;org&gt;.github.io</code></td><td><code>https://&lt;org&gt;.github.io/</code></td></tr>
<tr><td>אתר פרויקט</td><td>כל repo</td><td><code>https://&lt;owner&gt;.github.io/&lt;repo&gt;/</code></td></tr></table>
<p>אתר משתמש או ארגון אחד לכל חשבון, ואתר פרויקט אחד לכל repo. המלכודת היא <strong>הנתיב של אתר פרויקט</strong>: האפליקציה יושבת תחת <code>/&lt;repo&gt;/</code>, אז לינק אבסולוטי כמו <code>&lt;script src="/assets/app.js"&gt;</code> מבקש את <code>https://&lt;owner&gt;.github.io/assets/app.js</code> ומקבל 404. הפתרונות:</p>
<ul><li>להשתמש בנתיבים יחסיים (<code>assets/app.js</code>), שעובדים בכל עומק וגם מ-<code>file://</code>.</li>
<li>או להגיד ל-bundler מה ה-base: ב-Vite זה <code>base: '/my-repo/'</code>, ב-Astro זה <code>base</code>, וב-Next.js זה <code>basePath</code>.</li>
<li>כשמוסיפים דומיין משלך, האתר עובר ל-<code>/</code>, ואז base קשיח נשבר בכיוון השני. כדאי שה-base יהיה משתנה של ה-build.</li></ul>
<blockquote>⚠️ טיפ לפרודקשן: לפני ה-deploy הראשון, בדוק את התיקייה הבנויה עם שרת מקומי שמוגש מאותו sub-path. "עובד ב-localhost:5173, דף לבן ב-Pages" זה כמעט תמיד base path או תיקיית <code>_</code> ש-Jekyll דילג עליה.</blockquote>`
        )
      },
      {
        h: T("Custom domains, verification and HTTPS", "דומיין משלך, אימות ו-HTTPS"),
        body: T(
          `<p>The safe order matters: <strong>verify the domain → add it in Settings → Pages → create DNS records → check with dig → Enforce HTTPS</strong>. Creating DNS first leaves a window where someone else's repo could claim your hostname.</p>
<ul><li><strong>Apex</strong> (<code>example.com</code>): four A records <code>185.199.108.153</code>, <code>.109.153</code>, <code>.110.153</code>, <code>.111.153</code>, optionally AAAA <code>2606:50c0:8000::153</code> to <code>8003::153</code>. Or an ALIAS/ANAME record to <code>&lt;user&gt;.github.io</code> if your DNS host supports it.</li>
<li><strong>www</strong>: CNAME to <code>&lt;user&gt;.github.io</code>, without the repo name. With both set, Pages redirects between apex and www.</li>
<li><strong>Verify</strong> under your profile or org settings → Pages: a TXT record <code>_github-pages-challenge-&lt;user&gt;.example.com</code>. Keep it forever. It protects the domain and its immediate subdomains.</li></ul>
<pre>$ dig example.com +noall +answer -t A
example.com.   3600  IN  A  185.199.108.153
example.com.   3600  IN  A  185.199.109.153
example.com.   3600  IN  A  185.199.110.153
example.com.   3600  IN  A  185.199.111.153

$ dig www.example.com +noall +answer
www.example.com.        3600  IN  CNAME  my-user.github.io.
my-user.github.io.      3600  IN  A      185.199.108.153
...</pre>
<p><strong>HTTPS</strong>: after the DNS points at GitHub, Pages requests a Let's Encrypt certificate. Until it is issued, browsers see a certificate for <code>*.github.io</code> and show a name-mismatch error, and the "Enforce HTTPS" box is greyed out. GitHub says DNS can take up to 24 hours and so can the Enforce HTTPS option; if it is stuck, remove the custom domain and save it again to restart provisioning. If your zone has CAA records, they must allow <code>letsencrypt.org</code>.</p>
<blockquote>⚠️ Production tip: never create a wildcard record (<code>*.example.com</code>) pointing at GitHub Pages. GitHub calls it an immediate takeover risk, even on a verified domain, because verification does not cover deeper names like <code>b.a.example.com</code>.</blockquote>`,
          `<p>הסדר הבטוח חשוב: <strong>לאמת את הדומיין ← להוסיף אותו ב-Settings ← Pages ← ליצור רשומות DNS ← לבדוק עם dig ← להדליק Enforce HTTPS</strong>. אם יוצרים קודם DNS, נשאר חלון זמן שבו repo של מישהו אחר יכול לתפוס את השם שלך.</p>
<ul><li><strong>Apex</strong> (<code>example.com</code>): ארבע רשומות A <code>185.199.108.153</code>, <code>.109.153</code>, <code>.110.153</code>, <code>.111.153</code>, ואם רוצים גם AAAA מ-<code>2606:50c0:8000::153</code> עד <code>8003::153</code>. או רשומת ALIAS/ANAME ל-<code>&lt;user&gt;.github.io</code> אם ספק ה-DNS שלך תומך בזה.</li>
<li><strong>www</strong>: רשומת CNAME ל-<code>&lt;user&gt;.github.io</code>, בלי שם ה-repo. כששתיהן מוגדרות, Pages מפנה בין ה-apex ל-www.</li>
<li><strong>אימות</strong> בהגדרות הפרופיל או הארגון ← Pages: רשומת TXT בשם <code>_github-pages-challenge-&lt;user&gt;.example.com</code>. משאירים אותה לתמיד. היא מגינה על הדומיין ועל תת-הדומיינים הישירים שלו.</li></ul>
<pre>$ dig example.com +noall +answer -t A
example.com.   3600  IN  A  185.199.108.153
example.com.   3600  IN  A  185.199.109.153
example.com.   3600  IN  A  185.199.110.153
example.com.   3600  IN  A  185.199.111.153

$ dig www.example.com +noall +answer
www.example.com.        3600  IN  CNAME  my-user.github.io.
my-user.github.io.      3600  IN  A      185.199.108.153
...</pre>
<p><strong>HTTPS</strong>: אחרי שה-DNS מצביע על GitHub, השירות מבקש תעודה מ-Let's Encrypt. עד שהיא מונפקת, הדפדפן מקבל תעודה של <code>*.github.io</code> ומציג שגיאת שם לא תואם, והתיבה של Enforce HTTPS אפורה. לפי GitHub, ה-DNS יכול לקחת עד 24 שעות, וגם האפשרות של Enforce HTTPS. אם זה תקוע, מסירים את הדומיין ושומרים אותו שוב כדי להתחיל את ההנפקה מחדש. אם יש לך רשומות CAA, הן חייבות להרשות את <code>letsencrypt.org</code>.</p>
<blockquote>⚠️ טיפ לפרודקשן: אף פעם לא יוצרים רשומת wildcard (<code>*.example.com</code>) שמצביעה על GitHub Pages. GitHub מגדיר את זה כסיכון השתלטות מיידי, גם בדומיין מאומת, כי האימות לא מכסה שמות עמוקים יותר כמו <code>b.a.example.com</code>.</blockquote>`
        )
      },
      {
        h: T("What you cannot change: headers, cache and server rewrites", "מה שאי אפשר לשנות: headers, cache ו-rewrites בשרת"),
        body: T(
          `<p>GitHub Pages has no config file for responses. That rules out three things people expect:</p>
<ul><li><strong>No custom response headers.</strong> No <code>Content-Security-Policy</code>, no <code>X-Frame-Options</code>, no HSTS preload header of your choosing. A <code>&lt;meta http-equiv="Content-Security-Policy"&gt;</code> tag covers part of CSP (not <code>frame-ancestors</code>); for the rest, put a CDN you control in front, or move hosts.</li>
<li><strong>A fixed cache.</strong> Responses come back with <code>Cache-Control: max-age=600</code> (observed on Pages sites; not documented as a setting). Hashed file names do not get a year-long cache, and after a deploy a visitor can see the old <code>index.html</code> for up to 10 minutes. The hashed-asset strategy from lesson <code>static-site-hosting</code> still prevents broken pages, it just can't make repeat visits faster.</li>
<li><strong>No server-side rewrites or redirects.</strong> A deep link like <code>/settings/billing</code> to a SPA has no file, so Pages returns its 404.</li></ul>
<p>Two ways out for a SPA:</p>
<table><tr><th>Approach</th><th>How</th><th>Trade-off</th></tr>
<tr><td>Hash routing</td><td>URLs like <code>/#/lesson/dns</code>; the server only ever sees <code>/</code></td><td>Always works, any host, even <code>file://</code>. URLs are less pretty and crawlers treat it as one page</td></tr>
<tr><td>404.html trick</td><td>Copy <code>index.html</code> to <code>404.html</code>; the router reads <code>location.pathname</code></td><td>The page renders, but the HTTP status is <strong>404</strong>: monitors, link checkers and search engines see an error</td></tr></table>
<pre># 404.html trick in a build step
cp dist/index.html dist/404.html

# what the browser and a crawler actually get
$ curl -s -o /dev/null -w '%{http_code}\\n' https://example.com/settings/billing
404</pre>
<blockquote>💡 Real world: a static learning app that uses <code>#/lesson/&lt;id&gt;</code> routes and relative script paths runs identically from <code>file://</code>, a laptop server and GitHub Pages, and can move to any other host without a single redirect rule.</blockquote>`,
          `<p>ל-GitHub Pages אין קובץ הגדרות לתשובות. זה שולל שלושה דברים שאנשים מצפים להם:</p>
<ul><li><strong>אין response headers משלך.</strong> אין <code>Content-Security-Policy</code>, אין <code>X-Frame-Options</code>, ואין header של HSTS preload לפי בחירתך. תגית <code>&lt;meta http-equiv="Content-Security-Policy"&gt;</code> מכסה חלק מה-CSP (לא את <code>frame-ancestors</code>). לשאר צריך CDN בשליטתך מלפנים, או לעבור host.</li>
<li><strong>Cache קבוע.</strong> התשובות חוזרות עם <code>Cache-Control: max-age=600</code> (כך זה נראה באתרי Pages, וזו לא הגדרה מתועדת). קבצים עם hash בשם לא מקבלים cache של שנה, ואחרי deploy מבקר יכול לראות את ה-<code>index.html</code> הישן עד 10 דקות. אסטרטגיית ה-assets עם hash מהשיעור <code>static-site-hosting</code> עדיין מונעת דפים שבורים, היא פשוט לא יכולה להאיץ ביקורים חוזרים.</li>
<li><strong>אין rewrites או redirects בצד השרת.</strong> ל-deep link כמו <code>/settings/billing</code> של SPA אין קובץ, אז Pages מחזיר את ה-404 שלו.</li></ul>
<p>שתי דרכים לצאת מזה ב-SPA:</p>
<table><tr><th>גישה</th><th>איך</th><th>המחיר</th></tr>
<tr><td>Hash routing</td><td>כתובות כמו <code>/#/lesson/dns</code>, והשרת רואה תמיד רק <code>/</code></td><td>עובד תמיד, בכל host, אפילו מ-<code>file://</code>. הכתובות פחות יפות, ו-crawlers רואים בזה דף אחד</td></tr>
<tr><td>הטריק של 404.html</td><td>מעתיקים את <code>index.html</code> ל-<code>404.html</code>, וה-router קורא את <code>location.pathname</code></td><td>הדף מוצג, אבל סטטוס ה-HTTP הוא <strong>404</strong>: מערכות ניטור, בודקי לינקים ומנועי חיפוש רואים שגיאה</td></tr></table>
<pre># 404.html trick in a build step
cp dist/index.html dist/404.html

# what the browser and a crawler actually get
$ curl -s -o /dev/null -w '%{http_code}\\n' https://example.com/settings/billing
404</pre>
<blockquote>💡 מהשטח: אפליקציית לימוד סטטית שמשתמשת בנתיבים כמו <code>#/lesson/&lt;id&gt;</code> ובנתיבי script יחסיים רצה בדיוק אותו דבר מ-<code>file://</code>, משרת על הלפטופ ומ-GitHub Pages, ויכולה לעבור לכל host אחר בלי אף כלל redirect.</blockquote>`
        )
      },
      {
        h: T("Limits, private repos, and debugging a failed deploy", "מגבלות, repos פרטיים ודיבוג של deploy שנכשל"),
        body: T(
          `<table><tr><th>Limit (check current docs)</th><th>Value</th></tr>
<tr><td>Published site size</td><td>1 GB (source repo: 1 GB recommended)</td></tr>
<tr><td>Bandwidth</td><td>Soft limit 100 GB/month</td></tr>
<tr><td>Branch builds</td><td>Soft limit 10/hour (not for custom Actions workflows)</td></tr>
<tr><td>Deployment timeout</td><td>10 minutes</td></tr>
<tr><td>Rate limiting</td><td>HTTP 429 when hit</td></tr></table>
<p><strong>Use policy</strong>: GitHub says Pages is not meant as free hosting for an online business, e-commerce or commercial SaaS, nor for sensitive transactions like passwords or card numbers. Docs, portfolios, project sites and learning apps are the sweet spot.</p>
<p><strong>Private repos</strong>: GitHub Free publishes Pages from public repos only; Pro, Team and Enterprise Cloud can publish from private repos too, but the <em>site is still public</em>. Access-controlled ("private") Pages that only org members can open is an Enterprise Cloud feature.</p>
<p><strong>When a deploy fails or the site doesn't update</strong>, go in this order:</p>
<ol><li><strong>Actions tab</strong>: find the <code>pages-build-deployment</code> run (branch mode) or your workflow. Red step = the answer. Re-run it from there.</li>
<li><strong>Commits pushed with <code>GITHUB_TOKEN</code> don't trigger a branch build</strong>. A bot that commits to <code>gh-pages</code> with the default token silently publishes nothing; use a deploy key, a GitHub App token, or switch to the Actions source.</li>
<li><strong>Deploy job error "Ensure GitHub Pages has been enabled"</strong> or a 403/OIDC error: Source is still set to "branch", or <code>pages: write</code>/<code>id-token: write</code> is missing, or an environment protection rule blocks the branch.</li>
<li><strong>Green run, old content</strong>: wait out the 10-minute cache, then <code>curl -sI</code> and compare <code>last-modified</code>/<code>etag</code>.</li>
<li><strong>Green run, 404 on assets</strong>: base path or a Jekyll-skipped <code>_</code> folder (see above). A removed <code>/docs</code> folder fails the build outright.</li></ol>`,
          `<table><tr><th>מגבלה (בדוק בתיעוד העדכני)</th><th>ערך</th></tr>
<tr><td>גודל האתר המפורסם</td><td>1 GB (ל-repo המקור מומלץ עד 1 GB)</td></tr>
<tr><td>תעבורה</td><td>מגבלה רכה של 100 GB לחודש</td></tr>
<tr><td>Builds מ-branch</td><td>מגבלה רכה של 10 לשעה (לא חלה על workflow משלך)</td></tr>
<tr><td>Timeout ל-deploy</td><td>10 דקות</td></tr>
<tr><td>Rate limiting</td><td>תשובת HTTP 429 כשנתקלים בו</td></tr></table>
<p><strong>מדיניות שימוש</strong>: לפי GitHub, השירות לא נועד להיות hosting חינמי לעסק אונליין, למסחר מקוון או ל-SaaS מסחרי, וגם לא לטרנזקציות רגישות כמו סיסמאות או מספרי כרטיסי אשראי. תיעוד, תיק עבודות, אתרי פרויקטים ואפליקציות לימוד הם בדיוק המקום שלו.</p>
<p><strong>Repos פרטיים</strong>: ב-GitHub Free מפרסמים Pages רק מ-repos ציבוריים. ב-Pro, ב-Team וב-Enterprise Cloud אפשר לפרסם גם מ-repo פרטי, אבל <em>האתר עצמו עדיין ציבורי</em>. אתר Pages עם בקרת גישה, שרק חברי הארגון יכולים לפתוח, הוא פיצ'ר של Enterprise Cloud.</p>
<p><strong>כש-deploy נכשל או שהאתר לא מתעדכן</strong>, עובדים לפי הסדר:</p>
<ol><li><strong>הלשונית Actions</strong>: מוצאים את ההרצה של <code>pages-build-deployment</code> (במצב branch) או את ה-workflow שלך. הצעד האדום הוא התשובה. משם גם מריצים מחדש.</li>
<li><strong>Commits שנדחפו עם <code>GITHUB_TOKEN</code> לא מפעילים build מ-branch</strong>. בוט שעושה commit ל-<code>gh-pages</code> עם הטוקן הדיפולטי לא מפרסם כלום, בשקט. משתמשים ב-deploy key, בטוקן של GitHub App, או עוברים למקור Actions.</li>
<li><strong>שגיאת "Ensure GitHub Pages has been enabled"</strong> ב-job של ה-deploy, או שגיאת 403 או OIDC: ה-Source עדיין מוגדר ל-branch, או שחסרים <code>pages: write</code> ו-<code>id-token: write</code>, או שחוק הגנה של ה-environment חוסם את ה-branch.</li>
<li><strong>הרצה ירוקה, תוכן ישן</strong>: מחכים שה-cache של 10 דקות יפוג, ואז <code>curl -sI</code> ומשווים <code>last-modified</code> ו-<code>etag</code>.</li>
<li><strong>הרצה ירוקה, 404 על assets</strong>: בעיית base path או תיקיית <code>_</code> ש-Jekyll דילג עליה (ראה למעלה). תיקיית <code>/docs</code> שנמחקה מכשילה את ה-build לגמרי.</li></ol>`
        )
      }
    ],
    diagram: "git push main\n   |\n   +-- Source = branch  --> pages-build-deployment (Jekyll unless .nojekyll) --+\n   |                                                                         |\n   +-- Source = Actions --> your build --> upload-pages-artifact --> deploy-pages\n                                                                             |\n                                                                             v\n               GitHub Pages CDN (Cache-Control: max-age=600, fixed headers)\n                                                                             ^\nuser --> DNS: apex A 185.199.108-111.153 / www CNAME <user>.github.io -------+\n         TLS: Let's Encrypt cert issued after DNS points at GitHub",
    handsOn: [
      { cmd: "dig example.com +noall +answer -t A; dig www.example.com +noall +answer", what: T("Confirm the apex returns the four 185.199.108-111.153 addresses and www is a CNAME to <user>.github.io. On Windows use Resolve-DnsName example.com.", "לוודא שה-apex מחזיר את ארבע הכתובות 185.199.108-111.153 ושה-www הוא CNAME ל-<user>.github.io. ב-Windows משתמשים ב-Resolve-DnsName example.com.") },
      { cmd: "dig _github-pages-challenge-my-user.example.com +short TXT", what: T("Check the domain-verification TXT record is still there. Deleting it un-verifies the domain.", "לבדוק שרשומת ה-TXT של אימות הדומיין עדיין קיימת. מחיקה שלה מבטלת את האימות.") },
      { cmd: "curl -sI https://my-user.github.io/ | grep -iE 'cache-control|etag|last-modified|x-cache|age'", what: T("See the fixed max-age=600 cache, the Fastly-style x-cache HIT/MISS and the age of the cached copy.", "לראות את ה-cache הקבוע של max-age=600, את x-cache עם HIT או MISS ואת הגיל של העותק ב-cache.") },
      { cmd: "openssl s_client -connect example.com:443 -servername example.com </dev/null 2>/dev/null | openssl x509 -noout -subject -issuer -dates", what: T("Is the certificate for your name (issued by Let's Encrypt), or still the *.github.io one? That tells you whether HTTPS provisioning finished.", "האם התעודה היא על השם שלך (מ-Let's Encrypt), או עדיין זו של *.github.io? כך יודעים אם הנפקת ה-HTTPS הסתיימה.") },
      { cmd: "gh api repos/OWNER/REPO/pages --jq '{source: .build_type, cname: .cname, https: .https_enforced, status: .status}'", what: T("Read the Pages config from the API: build_type (legacy = branch, workflow = Actions), the custom domain and HTTPS enforcement.", "לקרוא את הגדרות ה-Pages מה-API: build_type (legacy זה branch, ו-workflow זה Actions), הדומיין המותאם והאם HTTPS נאכף.") }
    ],
    mnemonic: T(
      "Verify, add, point, dig, enforce. And on Pages: no headers, ten-minute cache, hash routes.",
      "לאמת, להוסיף, להצביע, dig, לאכוף. וב-Pages: אין headers, cache של עשר דקות, hash routes."
    ),
    pitfalls: [
      T("Deploying a Vite/Next build from a branch without .nojekyll: Jekyll drops the _app or _next folder and every chunk 404s while the deploy shows green.",
        "Deploy של build של Vite או Next מ-branch בלי .nojekyll: Jekyll זורק את התיקייה _app או _next, וכל chunk מחזיר 404 בזמן שה-deploy ירוק."),
      T("Creating the DNS records before adding the domain in the repo (or deleting the repo but leaving the DNS): a dangling record that any GitHub user could claim. Verify the domain and clean up DNS when you retire a site.",
        "ליצור את רשומות ה-DNS לפני שמוסיפים את הדומיין ב-repo (או למחוק את ה-repo ולהשאיר את ה-DNS): זו רשומה תלויה שכל משתמש GitHub יכול לתפוס. מאמתים את הדומיין ומנקים את ה-DNS כשסוגרים אתר."),
      T("Switching Source from branch to Actions and expecting the CNAME file to carry the domain: in Actions mode the file is ignored and the domain lives only in Settings, so check it is still set after the switch.",
        "להחליף את ה-Source מ-branch ל-Actions ולצפות שקובץ ה-CNAME ימשיך לשמור את הדומיין: במצב Actions מתעלמים מהקובץ והדומיין נשמר רק בהגדרות, אז בודקים שהוא עדיין שם אחרי המעבר."),
      T("Relying on Pages for security headers or long caching: it can't send them. If a pentest requires CSP frame-ancestors or HSTS preload, you need a CDN in front or another host.",
        "לסמוך על Pages ל-security headers או ל-cache ארוך: הוא לא יכול לשלוח אותם. אם pentest דורש CSP עם frame-ancestors או HSTS preload, צריך CDN מלפנים או host אחר.")
    ],
    interview: [
      { q: T("Your SPA on GitHub Pages works from the home page but deep links return 404. Why, and what are the options?",
             "ה-SPA שלך ב-GitHub Pages עובד מדף הבית, אבל deep links מחזירים 404. למה, ומה האפשרויות?"),
        a: T("Pages only serves files that exist and has no rewrite rules, so /settings/billing has no file. Options: hash routing (/#/settings/billing, the server only sees /), copying index.html to 404.html (renders but returns status 404, bad for SEO and monitoring), prerendering each route to its own HTML file, or moving to a host with a SPA fallback (Cloudflare, Netlify, Vercel, S3+CloudFront with an error mapping).",
             "Pages מגיש רק קבצים שקיימים, ואין לו כללי rewrite, אז ל-/settings/billing אין קובץ. האפשרויות: hash routing (/#/settings/billing, והשרת רואה רק /), העתקת index.html ל-404.html (מוצג, אבל מחזיר סטטוס 404, רע ל-SEO ולניטור), prerender של כל route לקובץ HTML משלו, או מעבר ל-host עם SPA fallback (Cloudflare, Netlify, Vercel, או S3 ועוד CloudFront עם מיפוי שגיאות).") },
      { q: T("What is a GitHub Pages domain takeover and how do you prevent it?", "מה זו השתלטות על דומיין ב-GitHub Pages, ואיך מונעים אותה?"),
        a: T("Your DNS still points a name at GitHub Pages but no repo of yours claims it (repo deleted, Pages disabled, plan downgraded). Anyone can then add that domain to their own repo and serve content on your name. Prevent it by verifying the domain in account/org settings (only your repos can use it and its immediate subdomains), adding the domain in the repo before creating DNS, never using wildcard records, and deleting DNS records when a site is retired.",
             "ה-DNS שלך עדיין מצביע עם שם כלשהו על GitHub Pages, אבל אף repo שלך לא תופס אותו (ה-repo נמחק, Pages כובה, התוכנית ירדה). אז כל אחד יכול להוסיף את הדומיין ל-repo שלו ולהגיש תוכן על השם שלך. מונעים באימות הדומיין בהגדרות החשבון או הארגון (רק ה-repos שלך יכולים להשתמש בו ובתת-הדומיינים הישירים שלו), בהוספת הדומיין ב-repo לפני יצירת ה-DNS, בלי רשומות wildcard, ובמחיקת רשומות DNS כשסוגרים אתר.") }
    ],
    quiz: [
      { q: T("You publish from a branch and your build output has a folder called _astro. The deploy is green but scripts 404. The fix?",
             "אתה מפרסם מ-branch, ובתוצר ה-build יש תיקייה בשם _astro. ה-deploy ירוק אבל ה-scripts מחזירים 404. מה הפתרון?"),
        options: [T("Add an empty .nojekyll file at the publishing root, or switch to an Actions workflow", "להוסיף קובץ .nojekyll ריק בשורש הפרסום, או לעבור ל-workflow של Actions"), T("Raise the 1 GB site limit", "להעלות את מגבלת 1 GB לאתר"), T("Enable Enforce HTTPS", "להדליק Enforce HTTPS"), T("Add a CNAME file", "להוסיף קובץ CNAME")],
        answer: 0,
        explain: T("Branch builds run Jekyll, which skips files and folders starting with _ . .nojekyll disables that; Actions workflows don't run Jekyll unless you ask.", "Builds מ-branch מריצים Jekyll, שמדלג על קבצים ותיקיות שמתחילים ב-_ . הקובץ .nojekyll מבטל את זה, ו-workflows של Actions לא מריצים Jekyll אלא אם ביקשת.") },
      { q: T("Which permissions does the actions/deploy-pages job need at minimum?", "אילו הרשאות צריך לפחות ה-job של actions/deploy-pages?"),
        options: [T("contents: write", "contents: write"), T("pages: write and id-token: write", "pages: write ו-id-token: write"), T("packages: write", "packages: write"), T("No permissions; GITHUB_TOKEN is enough by default", "בלי הרשאות, GITHUB_TOKEN מספיק כברירת מחדל")],
        answer: 1,
        explain: T("deploy-pages uses an OIDC token (id-token: write) and writes to Pages (pages: write). Missing either fails the deploy.", "deploy-pages משתמש בטוקן OIDC (id-token: write) וכותב ל-Pages (pages: write). אם חסרה אחת מהן, ה-deploy נכשל.") },
      { q: T("Right after pointing your apex at GitHub's IPs, browsers show a certificate for *.github.io. What is happening?", "מיד אחרי שהפנית את ה-apex לכתובות של GitHub, הדפדפן מציג תעודה של *.github.io. מה קורה?"),
        options: [T("The domain was taken over", "השתלטו על הדומיין"), T("You must upload your own certificate", "אתה צריך להעלות תעודה משלך"), T("The Let's Encrypt certificate for your name hasn't been issued yet; wait, or remove and re-add the domain if it stays stuck", "התעודה של Let's Encrypt לשם שלך עוד לא הונפקה. מחכים, או מסירים ומוסיפים את הדומיין מחדש אם זה נתקע"), T("GitHub Pages doesn't support HTTPS on custom domains", "GitHub Pages לא תומך ב-HTTPS בדומיין משלך")],
        answer: 2,
        explain: T("Pages provisions the certificate after DNS points at it. Until then the default *.github.io cert is served and Enforce HTTPS is unavailable.", "Pages מנפיק את התעודה אחרי שה-DNS מצביע עליו. עד אז מוגשת התעודה הדיפולטית של *.github.io, ו-Enforce HTTPS לא זמין.") },
      { q: T("Why does the 404.html trick hurt a SPA on Pages even though users see the right page?", "למה הטריק של 404.html מזיק ל-SPA ב-Pages, גם כשהמשתמשים רואים את הדף הנכון?"),
        options: [T("It doubles the bandwidth", "הוא מכפיל את התעבורה"), T("It disables HTTPS", "הוא מכבה HTTPS"), T("It breaks hash routing", "הוא שובר hash routing"), T("Every deep link returns HTTP 404, so crawlers, monitors and link checkers treat real pages as errors", "כל deep link מחזיר HTTP 404, אז crawlers, מערכות ניטור ובודקי לינקים רואים דפים אמיתיים כשגיאות")],
        answer: 3,
        explain: T("The body is your app but the status line says 404. Hash routing or a host with a real 200 fallback avoids it.", "התוכן הוא האפליקציה שלך, אבל שורת הסטטוס אומרת 404. Hash routing או host עם fallback אמיתי של 200 פותרים את זה.") }
    ],
    related: ["static-site-hosting", "cicd-github-actions", "net-dns", "dns-records-resolution-lab", "net-http-caching", "rel-cert-operations", "cloudflare-front-door"]
  });

  // ------------------------------------------------------------------ 2. Cloudflare Pages in depth
  INFRA.lessons.push({
    id: "cloudflare-pages-deep",
    track: "cloud",
    order: 161,
    icon: "🟠",
    level: 2,
    minutes: 14,
    title: T("Cloudflare Pages in depth (and Workers static assets): previews, _headers, _redirects, Functions",
             "Cloudflare Pages לעומק (ו-Workers static assets): previews, _headers, _redirects, Functions"),
    tldr: T(
      "Cloudflare Pages deploys a folder to Cloudflare's edge from Git or from wrangler, gives every branch and PR its own preview URL, lets you set headers and redirects in two plain files, and runs Functions from a functions/ folder. Static requests are free and unmetered. For new projects Cloudflare now says to start with Workers + static assets, which supports the same _headers/_redirects files and has a migration guide from Pages.",
      "Cloudflare Pages מעלה תיקייה ל-edge של Cloudflare מ-Git או מ-wrangler, נותן לכל branch ולכל PR כתובת preview משלו, מאפשר להגדיר headers ו-redirects בשני קבצים פשוטים, ומריץ Functions מתיקיית functions/. בקשות לקבצים סטטיים חינמיות ולא נמדדות. לפרויקטים חדשים Cloudflare אומרים היום להתחיל עם Workers ו-static assets, שתומך באותם קבצי _headers ו-_redirects, ויש מדריך מעבר מ-Pages."
    ),
    analogy: T(
      "If GitHub Pages is a market stall, Cloudflare Pages is a franchise kiosk in every airport in the world. Every new recipe is first tried in a test kiosk with its own address (the preview), the head office lets you hang your own signs (_headers) and arrows to other counters (_redirects), and there is a small kitchen in the back (Functions) for the few orders that must be cooked. Lately head office tells new franchisees to open the bigger kiosk model (Workers) that does all of this and more.",
      "אם GitHub Pages הוא דוכן בשוק, Cloudflare Pages הוא קיוסק של רשת בכל שדה תעופה בעולם. כל מתכון חדש נבדק קודם בקיוסק ניסיון עם כתובת משלו (ה-preview), המטה מרשה לך לתלות שלטים משלך (_headers) וחיצים לדלפקים אחרים (_redirects), ויש מטבח קטן מאחור (Functions) למעט ההזמנות שחייבים לבשל. לאחרונה המטה אומר לזכיינים חדשים לפתוח את דגם הקיוסק הגדול יותר (Workers), שעושה את כל זה ועוד."
    ),
    sections: [
      {
        h: T("Pages today: Cloudflare's own guidance points new projects to Workers", "Pages היום: Cloudflare מפנים פרויקטים חדשים ל-Workers"),
        body: T(
          `<p>Know this before you start: the Pages docs now carry the line <em>"For new static sites and full-stack applications, start with Cloudflare Workers."</em> Pages keeps working and existing projects are not being shut down, but new features land on <strong>Workers with static assets</strong>, and there is an official migration guide from Pages.</p>
<table><tr><th></th><th>Pages</th><th>Workers + static assets</th></tr>
<tr><td>Config</td><td>Dashboard or <code>wrangler.toml</code> with <code>pages_build_output_dir</code></td><td><code>wrangler.jsonc</code> with <code>assets.directory</code></td></tr>
<tr><td>Deploy</td><td><code>wrangler pages deploy</code> / Git integration</td><td><code>wrangler deploy</code> / Workers Builds</td></tr>
<tr><td>SPA fallback</td><td>Automatic when there is no top-level <code>404.html</code></td><td>Explicit: <code>not_found_handling: "single-page-application"</code></td></tr>
<tr><td><code>_headers</code> / <code>_redirects</code></td><td>Yes</td><td>Yes, in the assets directory</td></tr>
<tr><td>Server code</td><td><code>functions/</code> file routing</td><td>A Worker script; <code>run_worker_first</code> for selected paths</td></tr>
<tr><td>Only here</td><td>Custom domains on zones not on Cloudflare (CNAME)</td><td>Durable Objects, Cron Triggers, Workers Logs, gradual deployments</td></tr></table>
<pre>// wrangler.jsonc: a static SPA on Workers
{
  "name": "my-site",
  "compatibility_date": "2026-12-01",
  "assets": {
    "directory": "./dist",
    "not_found_handling": "single-page-application"
  }
}
// npx wrangler deploy</pre>
<p>Pricing shape is the same on both: requests that hit a static file are free and unlimited; only requests that run your code count as Worker invocations (Workers Free: 100,000 requests/day, as of late 2026, check current limits).</p>
<blockquote>💡 Real world: if you start fresh, use Workers static assets. If you already run a healthy Pages project, there is no fire; migrate when you need a Workers-only feature, and keep the Pages project until the custom domain cut-over is verified.</blockquote>`,
          `<p>חשוב לדעת לפני שמתחילים: בתיעוד של Pages מופיע היום המשפט <em>"For new static sites and full-stack applications, start with Cloudflare Workers."</em> Pages ממשיך לעבוד ולא סוגרים פרויקטים קיימים, אבל פיצ'רים חדשים נוחתים ב-<strong>Workers עם static assets</strong>, ויש מדריך מעבר רשמי מ-Pages.</p>
<table><tr><th></th><th>Pages</th><th>Workers ו-static assets</th></tr>
<tr><td>הגדרות</td><td>Dashboard או <code>wrangler.toml</code> עם <code>pages_build_output_dir</code></td><td><code>wrangler.jsonc</code> עם <code>assets.directory</code></td></tr>
<tr><td>Deploy</td><td><code>wrangler pages deploy</code> או חיבור ל-Git</td><td><code>wrangler deploy</code> או Workers Builds</td></tr>
<tr><td>SPA fallback</td><td>אוטומטי כשאין <code>404.html</code> בשורש</td><td>במפורש: <code>not_found_handling: "single-page-application"</code></td></tr>
<tr><td><code>_headers</code> ו-<code>_redirects</code></td><td>כן</td><td>כן, בתיקיית ה-assets</td></tr>
<tr><td>קוד שרת</td><td>Routing לפי קבצים ב-<code>functions/</code></td><td>סקריפט Worker, ו-<code>run_worker_first</code> לנתיבים נבחרים</td></tr>
<tr><td>רק כאן</td><td>דומיין משלך ב-zone שלא נמצא ב-Cloudflare (עם CNAME)</td><td>Durable Objects, Cron Triggers, Workers Logs, gradual deployments</td></tr></table>
<pre>// wrangler.jsonc: a static SPA on Workers
{
  "name": "my-site",
  "compatibility_date": "2026-12-01",
  "assets": {
    "directory": "./dist",
    "not_found_handling": "single-page-application"
  }
}
// npx wrangler deploy</pre>
<p>מודל התמחור זהה בשניהם: בקשות שפוגעות בקובץ סטטי חינמיות ובלי הגבלה, ורק בקשות שמריצות את הקוד שלך נספרות כהפעלות של Worker (ב-Workers Free זה 100,000 בקשות ביום, נכון לסוף 2026, בדוק את המגבלות העדכניות).</p>
<blockquote>💡 מהשטח: אם אתה מתחיל מאפס, לך על Workers static assets. אם כבר יש לך פרויקט Pages שעובד טוב, אין שריפה. עוברים כשצריך פיצ'ר שקיים רק ב-Workers, ומשאירים את פרויקט ה-Pages עד שהמעבר של הדומיין נבדק.</blockquote>`
        )
      },
      {
        h: T("Deploying: Git integration vs Direct Upload, production vs previews", "Deploy: חיבור ל-Git מול Direct Upload, production מול previews"),
        body: T(
          `<p><strong>Git integration</strong>: connect a GitHub/GitLab repo, set the build command and output folder (<code>npm run build</code> → <code>dist</code>). Cloudflare builds on its own runners. <strong>Direct Upload</strong>: you build anywhere (your CI, your laptop) and push the folder:</p>
<pre>npx wrangler pages project create my-site --production-branch=main
npx wrangler pages deploy dist --project-name=my-site --branch=main      # production
npx wrangler pages deploy dist --project-name=my-site --branch=feat-x    # preview</pre>
<p>Pick one per project at creation: Cloudflare's docs say a Direct Upload project can't be switched to Git integration later (you create a new project). Direct Upload is the portable choice: the build stays in your CI, Cloudflare only receives files.</p>
<p><strong>Every deploy gets a URL:</strong></p>
<table><tr><th>Deploy of</th><th>URL</th></tr>
<tr><td>Production branch (<code>main</code>)</td><td><code>my-site.pages.dev</code> + your custom domains</td></tr>
<tr><td>Any other branch</td><td><code>&lt;hash&gt;.my-site.pages.dev</code> and the alias <code>feat-x.my-site.pages.dev</code> (lowercased, <code>/</code> becomes <code>-</code>)</td></tr>
<tr><td>A PR from the same repo</td><td>A preview URL posted on the PR, updated on each push (not for PRs from forks)</td></tr></table>
<p>Previews are <strong>public by default</strong> and carry <code>X-Robots-Tag: noindex</code>. To lock them, turn on the access policy in project settings (Cloudflare Access): only your account members can open <code>*.my-site.pages.dev</code> previews. That does not protect the production <code>pages.dev</code> name or custom domains.</p>
<p><strong>Rollback</strong>: Deployments tab → pick an earlier successful production deploy → Rollback. It switches instantly because every deploy is an immutable snapshot. Deployments older than 30 days are deleted unless they are among the latest 100 or the current production one.</p>`,
          `<p><strong>חיבור ל-Git</strong>: מחברים repo של GitHub או GitLab, מגדירים פקודת build ותיקיית פלט (<code>npm run build</code> ← <code>dist</code>), ו-Cloudflare בונה על ה-runners שלו. <strong>Direct Upload</strong>: אתה בונה איפה שבא לך (ה-CI שלך, הלפטופ) ודוחף את התיקייה:</p>
<pre>npx wrangler pages project create my-site --production-branch=main
npx wrangler pages deploy dist --project-name=my-site --branch=main      # production
npx wrangler pages deploy dist --project-name=my-site --branch=feat-x    # preview</pre>
<p>בוחרים אחת מהשתיים כשיוצרים את הפרויקט: לפי התיעוד של Cloudflare אי אפשר להעביר פרויקט Direct Upload לחיבור Git אחר כך (יוצרים פרויקט חדש). Direct Upload היא הבחירה הניידת: ה-build נשאר ב-CI שלך, ו-Cloudflare מקבלים רק קבצים.</p>
<p><strong>לכל deploy יש URL:</strong></p>
<table><tr><th>Deploy של</th><th>URL</th></tr>
<tr><td>ה-branch של production (<code>main</code>)</td><td><code>my-site.pages.dev</code> ועוד הדומיינים שלך</td></tr>
<tr><td>כל branch אחר</td><td><code>&lt;hash&gt;.my-site.pages.dev</code> וה-alias <code>feat-x.my-site.pages.dev</code> (באותיות קטנות, ו-<code>/</code> הופך ל-<code>-</code>)</td></tr>
<tr><td>PR מאותו repo</td><td>כתובת preview שמתפרסמת על ה-PR ומתעדכנת בכל push (לא ל-PR-ים מ-forks)</td></tr></table>
<p>ה-previews <strong>ציבוריים כברירת מחדל</strong> ומגיעים עם <code>X-Robots-Tag: noindex</code>. כדי לנעול אותם, מדליקים את ה-access policy בהגדרות הפרויקט (Cloudflare Access), ואז רק חברי החשבון שלך יכולים לפתוח previews של <code>*.my-site.pages.dev</code>. זה לא מגן על שם ה-<code>pages.dev</code> של production או על הדומיינים שלך.</p>
<p><strong>Rollback</strong>: הלשונית Deployments ← בוחרים deploy קודם ומוצלח של production ← Rollback. המעבר מיידי, כי כל deploy הוא snapshot שלא משתנה. Deploys בני יותר מ-30 יום נמחקים, אלא אם הם בין 100 האחרונים או ה-production הנוכחי.</p>`
        )
      },
      {
        h: T("_headers and _redirects: config as two plain files", "_headers ו-_redirects: הגדרות בשני קבצים פשוטים"),
        body: T(
          `<p>Put both files in the <strong>output folder</strong> (for Vite: <code>public/</code>, which is copied to <code>dist/</code>). They are part of the deploy, so they get reviewed in PRs and roll back with it.</p>
<pre># dist/_headers
/*
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  Referrer-Policy: strict-origin-when-cross-origin
  Strict-Transport-Security: max-age=31536000; includeSubDomains
  Content-Security-Policy: default-src 'self'; img-src 'self' data:; frame-ancestors 'none'

/assets/*
  Cache-Control: public, max-age=31536000, immutable

https://:project.pages.dev/*
  X-Robots-Tag: noindex</pre>
<pre># dist/_redirects   (source  destination  [status])
/docs              /docs/getting-started    301
/blog/*            https://blog.example.com/:splat   301
/products/:id      /p/:id                   308
/api/*             /api-docs/:splat         200   # rewrite (proxy) inside the site</pre>
<p>Rules that bite:</p>
<ul><li><strong>Default status is 302</strong>; write 301/308 for permanent moves. A <code>200</code> is a rewrite to a path on the same site only.</li>
<li>First matching redirect wins; at most 2,000 static + 100 dynamic redirects and 100 header rules (check current limits).</li>
<li><strong>Neither file applies to responses from Pages Functions.</strong> Set those headers in the Function code.</li>
<li><strong>SPA fallback is automatic on Pages</strong>: when no file matches and there is no top-level <code>404.html</code>, Pages serves <code>/index.html</code> with 200. Adding a <code>404.html</code> at the root turns that off. Don't add <code>/* /index.html 200</code> unless you need it; a catch-all redirect also catches real asset paths.</li></ul>
<p>Default caching on Pages: <code>Cache-Control: public, max-age=0, must-revalidate</code> plus an ETag (cheap 304s); the edge keeps files until the next deploy. Cloudflare advises against adding Cache Rules on a Pages domain because they can serve stale content after a deploy.</p>`,
          `<p>שמים את שני הקבצים ב-<strong>תיקיית הפלט</strong> (ב-Vite זו <code>public/</code>, שמועתקת ל-<code>dist/</code>). הם חלק מה-deploy, אז עוברים review ב-PR וחוזרים אחורה איתו ב-rollback.</p>
<pre># dist/_headers
/*
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  Referrer-Policy: strict-origin-when-cross-origin
  Strict-Transport-Security: max-age=31536000; includeSubDomains
  Content-Security-Policy: default-src 'self'; img-src 'self' data:; frame-ancestors 'none'

/assets/*
  Cache-Control: public, max-age=31536000, immutable

https://:project.pages.dev/*
  X-Robots-Tag: noindex</pre>
<pre># dist/_redirects   (source  destination  [status])
/docs              /docs/getting-started    301
/blog/*            https://blog.example.com/:splat   301
/products/:id      /p/:id                   308
/api/*             /api-docs/:splat         200   # rewrite (proxy) inside the site</pre>
<p>כללים שנושכים:</p>
<ul><li><strong>סטטוס ברירת המחדל הוא 302</strong>. למעבר קבוע כותבים 301 או 308. סטטוס <code>200</code> הוא rewrite לנתיב באותו אתר בלבד.</li>
<li>ה-redirect הראשון שמתאים מנצח. לכל היותר 2,000 redirects סטטיים ועוד 100 דינמיים, ו-100 כללי headers (בדוק את המגבלות העדכניות).</li>
<li><strong>אף אחד מהקבצים לא חל על תשובות של Pages Functions.</strong> את ה-headers האלה קובעים בקוד של ה-Function.</li>
<li><strong>SPA fallback אוטומטי ב-Pages</strong>: כששום קובץ לא מתאים ואין <code>404.html</code> בשורש, Pages מגיש את <code>/index.html</code> עם 200. הוספת <code>404.html</code> בשורש מכבה את זה. לא מוסיפים <code>/* /index.html 200</code> אם אין צורך, כי redirect שתופס הכול תופס גם נתיבים של assets אמיתיים.</li></ul>
<p>ה-caching הדיפולטי ב-Pages: <code>Cache-Control: public, max-age=0, must-revalidate</code> ועוד ETag (תשובות 304 זולות), וה-edge שומר את הקבצים עד ה-deploy הבא. Cloudflare ממליצים לא להוסיף Cache Rules על דומיין של Pages, כי הם עלולים להגיש תוכן ישן אחרי deploy.</p>`
        )
      },
      {
        h: T("Pages Functions: a little server code, routed by file name", "Pages Functions: קצת קוד שרת, עם routing לפי שם קובץ"),
        body: T(
          `<p>A <code>functions/</code> folder at the project root turns into routes. The code runs as a Worker at the edge (V8 isolate, Web-standard APIs, no Node filesystem), and only matching paths invoke it; everything else is still a free static hit.</p>
<table><tr><th>File</th><th>Route</th></tr>
<tr><td><code>functions/api/health.js</code></td><td><code>/api/health</code></td></tr>
<tr><td><code>functions/api/users/[id].js</code></td><td><code>/api/users/42</code> (<code>params.id</code>)</td></tr>
<tr><td><code>functions/files/[[path]].js</code></td><td><code>/files/a/b/c</code> (catch-all, <code>params.path</code> is an array)</td></tr>
<tr><td><code>functions/_middleware.js</code></td><td>Runs before every Function below it</td></tr></table>
<pre>// functions/api/views/[slug].js
export async function onRequestPost({ params, env }) {
  const key = \`views:\${params.slug}\`;
  const n = Number((await env.VIEWS.get(key)) ?? 0) + 1;   // KV binding
  await env.VIEWS.put(key, String(n));
  return Response.json({ slug: params.slug, views: n },
    { headers: { "Cache-Control": "no-store" } });
}</pre>
<pre># wrangler.toml (Pages)
name = "my-site"
pages_build_output_dir = "./dist"
compatibility_date = "2026-12-01"

[[kv_namespaces]]
binding = "VIEWS"
id = "0f2ac74b498b48028cb68387c421e279"

[[d1_databases]]
binding = "DB"
database_name = "site-db"
database_id = "xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"

[[r2_buckets]]
binding = "UPLOADS"
bucket_name = "site-uploads"</pre>
<p>Bindings appear on <code>env</code>: KV for small key-value data, D1 for SQLite, R2 for objects. Function requests are billed as Workers requests. A <code>_routes.json</code> file can limit which paths invoke Functions so static paths never wake your code.</p>
<blockquote>⚠️ Production tip: <code>env.VIEWS</code>, <code>env.DB</code> and the <code>onRequest</code> signature are Cloudflare APIs. The more logic you write here, the harder the move to another host. Keep business logic in plain functions and make the handler a thin adapter.</blockquote>`,
          `<p>תיקיית <code>functions/</code> בשורש הפרויקט הופכת ל-routes. הקוד רץ כ-Worker ב-edge (V8 isolate, Web-standard APIs, בלי מערכת הקבצים של Node), ורק נתיבים שמתאימים מפעילים אותו. כל השאר עדיין פגיעה סטטית חינמית.</p>
<table><tr><th>קובץ</th><th>Route</th></tr>
<tr><td><code>functions/api/health.js</code></td><td><code>/api/health</code></td></tr>
<tr><td><code>functions/api/users/[id].js</code></td><td><code>/api/users/42</code> (<code>params.id</code>)</td></tr>
<tr><td><code>functions/files/[[path]].js</code></td><td><code>/files/a/b/c</code> (תופס הכול, ו-<code>params.path</code> הוא מערך)</td></tr>
<tr><td><code>functions/_middleware.js</code></td><td>רץ לפני כל Function שמתחתיו</td></tr></table>
<pre>// functions/api/views/[slug].js
export async function onRequestPost({ params, env }) {
  const key = \`views:\${params.slug}\`;
  const n = Number((await env.VIEWS.get(key)) ?? 0) + 1;   // KV binding
  await env.VIEWS.put(key, String(n));
  return Response.json({ slug: params.slug, views: n },
    { headers: { "Cache-Control": "no-store" } });
}</pre>
<pre># wrangler.toml (Pages)
name = "my-site"
pages_build_output_dir = "./dist"
compatibility_date = "2026-12-01"

[[kv_namespaces]]
binding = "VIEWS"
id = "0f2ac74b498b48028cb68387c421e279"

[[d1_databases]]
binding = "DB"
database_name = "site-db"
database_id = "xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"

[[r2_buckets]]
binding = "UPLOADS"
bucket_name = "site-uploads"</pre>
<p>ה-bindings מופיעים על <code>env</code>: KV לנתוני key-value קטנים, D1 ל-SQLite, ו-R2 לאובייקטים. בקשות ל-Functions מחויבות כבקשות של Workers. קובץ <code>_routes.json</code> יכול להגביל אילו נתיבים מפעילים Functions, כך שנתיבים סטטיים אף פעם לא מעירים את הקוד שלך.</p>
<blockquote>⚠️ טיפ לפרודקשן: <code>env.VIEWS</code>, <code>env.DB</code> והחתימה של <code>onRequest</code> הם APIs של Cloudflare. ככל שתכתוב כאן יותר לוגיקה, המעבר ל-host אחר יהיה קשה יותר. שומרים את הלוגיקה העסקית בפונקציות רגילות, וה-handler הוא רק מתאם דק.</blockquote>`
        )
      },
      {
        h: T("Custom domains and limits", "דומיין משלך ומגבלות"),
        body: T(
          `<p><strong>Always add the domain in the project first</strong> (Custom domains → Set up a domain), then create DNS. Cloudflare's docs warn that a CNAME pointing at <code>my-site.pages.dev</code> without that step fails with error <strong>522</strong>.</p>
<ul><li><strong>Subdomain</strong> (<code>www.example.com</code>, <code>docs.example.com</code>): works even if your DNS is elsewhere. Create <code>CNAME www → my-site.pages.dev</code> at your DNS provider.</li>
<li><strong>Apex</strong> (<code>example.com</code>): the zone must be on Cloudflare (nameservers pointed to Cloudflare) in the same account; Cloudflare then creates a flattened CNAME for you. There is no list of A-record IPs to use like GitHub Pages has.</li>
<li>Certificates are issued automatically; a new domain shows "Verifying" / "Initializing" for a few minutes up to a while.</li>
<li>To stop people using the <code>my-site.pages.dev</code> name, redirect it to your domain with a Bulk Redirect.</li></ul>
<pre>$ dig www.example.com +noall +answer
www.example.com.     300  IN  CNAME  my-site.pages.dev.
my-site.pages.dev.   300  IN  A      172.66.44.xx
my-site.pages.dev.   300  IN  A      172.66.47.xx</pre>
<table><tr><th>Pages limit (as of late 2026, check current limits)</th><th>Free</th><th>Paid</th></tr>
<tr><td>Builds per month (Git integration)</td><td>500</td><td>5,000 (Pro) / 20,000 (Business)</td></tr>
<tr><td>Concurrent builds</td><td>1</td><td>5 / 20</td></tr>
<tr><td>Build timeout</td><td colspan="2">20 minutes</td></tr>
<tr><td>Files per site</td><td>20,000</td><td>100,000</td></tr>
<tr><td>Max file size</td><td colspan="2">25 MiB per asset</td></tr>
<tr><td>Custom domains per project</td><td>100</td><td>250 / 500</td></tr>
<tr><td>Projects per account</td><td colspan="2">100 (Cloudflare points to Workers for more)</td></tr></table>
<p>The 25 MiB limit is the one that surprises people: a video or a big WASM file won't deploy. Put large files in R2 and link to them.</p>`,
          `<p><strong>תמיד מוסיפים קודם את הדומיין בפרויקט</strong> (Custom domains ← Set up a domain), ורק אחר כך יוצרים DNS. התיעוד של Cloudflare מזהיר ש-CNAME שמצביע על <code>my-site.pages.dev</code> בלי השלב הזה נכשל עם שגיאה <strong>522</strong>.</p>
<ul><li><strong>תת-דומיין</strong> (<code>www.example.com</code>, <code>docs.example.com</code>): עובד גם אם ה-DNS שלך אצל ספק אחר. יוצרים <code>CNAME www → my-site.pages.dev</code> אצל ספק ה-DNS.</li>
<li><strong>Apex</strong> (<code>example.com</code>): ה-zone חייב להיות ב-Cloudflare (ה-nameservers מופנים ל-Cloudflare) ובאותו חשבון, ואז Cloudflare יוצרים בשבילך CNAME משוטח (flattened). אין רשימה של כתובות לרשומות A כמו שיש ב-GitHub Pages.</li>
<li>התעודות מונפקות אוטומטית. דומיין חדש מציג "Verifying" או "Initializing" מכמה דקות ועד זמן ארוך יותר.</li>
<li>כדי שאנשים לא ישתמשו בשם <code>my-site.pages.dev</code>, מפנים אותו לדומיין שלך עם Bulk Redirect.</li></ul>
<pre>$ dig www.example.com +noall +answer
www.example.com.     300  IN  CNAME  my-site.pages.dev.
my-site.pages.dev.   300  IN  A      172.66.44.xx
my-site.pages.dev.   300  IN  A      172.66.47.xx</pre>
<table><tr><th>מגבלה של Pages (נכון לסוף 2026, בדוק את המגבלות העדכניות)</th><th>Free</th><th>בתשלום</th></tr>
<tr><td>Builds בחודש (חיבור ל-Git)</td><td>500</td><td>5,000 (Pro) או 20,000 (Business)</td></tr>
<tr><td>Builds במקביל</td><td>1</td><td>5 או 20</td></tr>
<tr><td>Timeout ל-build</td><td colspan="2">20 דקות</td></tr>
<tr><td>קבצים לאתר</td><td>20,000</td><td>100,000</td></tr>
<tr><td>גודל קובץ מקסימלי</td><td colspan="2">25 MiB לקובץ</td></tr>
<tr><td>דומיינים לפרויקט</td><td>100</td><td>250 או 500</td></tr>
<tr><td>פרויקטים לחשבון</td><td colspan="2">100 (מעבר לזה Cloudflare מפנים ל-Workers)</td></tr></table>
<p>המגבלה של 25 MiB היא זו שמפתיעה אנשים: וידאו או קובץ WASM גדול לא יעלו. שמים קבצים גדולים ב-R2 ומקשרים אליהם.</p>`
        )
      }
    ],
    diagram: "git push / wrangler pages deploy dist\n        |\n        v\n  immutable deployment (snapshot)\n        |-- branch main   --> my-site.pages.dev + www.example.com (production)\n        |-- branch feat-x --> <hash>.my-site.pages.dev, feat-x.my-site.pages.dev (preview, noindex, optional Access)\n        v\nrequest --> Cloudflare edge\n             |-- matches functions/ route? --> Pages Function (Worker, env.KV / env.DB / env.R2)  [billed]\n             |-- _redirects match?        --> 301/302/308 or 200 rewrite\n             |-- static file?             --> file + _headers                                 [free]\n             '-- nothing                  --> /index.html 200 (SPA) unless /404.html exists",
    handsOn: [
      { cmd: "npx wrangler pages deploy dist --project-name=my-site --branch=feat-x", what: T("Direct Upload a preview from your own build; the output prints the hash URL and the branch alias.", "Direct Upload של preview מה-build שלך. הפלט מדפיס את כתובת ה-hash ואת ה-alias של ה-branch.") },
      { cmd: "npx wrangler pages deployment list --project-name=my-site", what: T("List deployments with environment (Production/Preview), branch, source commit and URL: the menu you roll back from.", "רשימת deployments עם הסביבה (Production או Preview), ה-branch, ה-commit והכתובת: התפריט שממנו עושים rollback.") },
      { cmd: "curl -sI https://feat-x.my-site.pages.dev/ | grep -iE 'x-robots-tag|cache-control|content-security-policy|strict-transport'", what: T("Check the preview carries noindex and that your _headers rules really arrived.", "לבדוק שה-preview מגיע עם noindex ושכללי ה-_headers שלך באמת הגיעו.") },
      { cmd: "curl -s -o /dev/null -w '%{http_code} %{redirect_url}\\n' https://www.example.com/docs", what: T("Test a _redirects rule: you should see 301 and the target URL (302 means you forgot the status column).", "בדיקה של כלל ב-_redirects: אמור לצאת 301 וכתובת היעד (302 אומר ששכחת את עמודת הסטטוס).") },
      { cmd: "npx wrangler pages dev dist --kv VIEWS", what: T("Run the site plus Functions locally with a local KV binding before deploying.", "להריץ את האתר ואת ה-Functions מקומית, עם binding מקומי של KV, לפני ה-deploy.") }
    ],
    mnemonic: T(
      "Branch = preview, main = production, two files = config, functions/ = code. New project? Workers first.",
      "Branch זה preview, main זה production, שני קבצים הם ההגדרות, ו-functions/ זה הקוד. פרויקט חדש? קודם Workers."
    ),
    pitfalls: [
      T("Creating the CNAME to my-site.pages.dev before adding the domain in the project: the domain answers 522 until you add it in the dashboard.",
        "ליצור CNAME ל-my-site.pages.dev לפני שמוסיפים את הדומיין בפרויקט: הדומיין מחזיר 522 עד שמוסיפים אותו ב-dashboard."),
      T("Assuming previews are private: they are public by default (only noindex). A preview with unreleased features or a staging API key is one leaked link away; turn on the Access policy.",
        "להניח שה-previews פרטיים: הם ציבוריים כברירת מחדל (רק עם noindex). Preview עם פיצ'רים שעוד לא יצאו או עם מפתח API של staging נמצא במרחק לינק אחד מדליפה. מדליקים את ה-Access policy."),
      T("Setting security headers in _headers and expecting them on /api responses: _headers and _redirects don't apply to Functions; set headers in the Response.",
        "להגדיר security headers ב-_headers ולצפות לראות אותם על תשובות של /api: _headers ו-_redirects לא חלים על Functions, ואת ה-headers קובעים ב-Response."),
      T("Adding a root 404.html to a SPA on Pages: it switches off the automatic index.html fallback, and every deep link now 404s.",
        "להוסיף 404.html בשורש של SPA ב-Pages: זה מכבה את ה-fallback האוטומטי ל-index.html, ועכשיו כל deep link מחזיר 404.")
    ],
    interview: [
      { q: T("How would you give every pull request its own preview of a static frontend on Cloudflare, and keep those previews private?",
             "איך תיתן לכל pull request preview משלו של frontend סטטי ב-Cloudflare, ותשמור על ה-previews פרטיים?"),
        a: T("Either connect the repo with Git integration (Cloudflare builds each non-production branch and posts the preview URL on the PR) or keep the build in CI and run wrangler pages deploy dist --branch=$BRANCH, then comment the alias URL. Previews are public by default with X-Robots-Tag: noindex, so enable the Access policy for preview deployments (or put Cloudflare Access on *.project.pages.dev). Remember forks don't get automatic previews, and production pages.dev and custom domains are protected separately.",
             "או לחבר את ה-repo עם Git integration (Cloudflare בונה כל branch שהוא לא production ומפרסם את כתובת ה-preview על ה-PR), או להשאיר את ה-build ב-CI ולהריץ wrangler pages deploy dist --branch=$BRANCH, ואז להוסיף תגובה עם כתובת ה-alias. ה-previews ציבוריים כברירת מחדל עם X-Robots-Tag: noindex, אז מדליקים את ה-Access policy ל-preview deployments (או שמים Cloudflare Access על *.project.pages.dev). זוכרים ש-forks לא מקבלים previews אוטומטיים, ושה-pages.dev של production והדומיינים שלך מוגנים בנפרד.") },
      { q: T("A team asks whether to start a new site on Cloudflare Pages or Workers. What do you tell them?", "צוות שואל אם להתחיל אתר חדש ב-Cloudflare Pages או ב-Workers. מה תגיד להם?"),
        a: T("Cloudflare's current guidance is to start new static and full-stack projects on Workers with static assets: same free static requests, same _headers/_redirects, plus features Pages lacks (Durable Objects, cron, Workers Logs, gradual deploys). The exceptions: if you need a custom domain on a zone that is not on Cloudflare, Pages still supports CNAME setups that Workers doesn't. Existing Pages projects can stay; migrate when you need a Workers-only feature, using the official guide.",
             "ההנחיה הנוכחית של Cloudflare היא להתחיל פרויקטים סטטיים ו-full-stack חדשים על Workers עם static assets: אותן בקשות סטטיות חינמיות, אותם _headers ו-_redirects, ועוד פיצ'רים שאין ב-Pages (Durable Objects, cron, Workers Logs, gradual deploys). היוצא מן הכלל: אם צריך דומיין משלך ב-zone שלא נמצא ב-Cloudflare, Pages עדיין תומך בהגדרת CNAME ש-Workers לא תומך בה. פרויקטי Pages קיימים יכולים להישאר. עוברים כשצריך פיצ'ר של Workers בלבד, לפי המדריך הרשמי.") }
    ],
    quiz: [
      { q: T("Your SPA on Cloudflare Pages served deep links fine until someone added a 404.html at the root. Now deep links 404. Why?",
             "ה-SPA שלך ב-Cloudflare Pages הגיש deep links בלי בעיה, עד שמישהו הוסיף 404.html בשורש. עכשיו deep links מחזירים 404. למה?"),
        options: [T("The 404.html exceeded the 25 MiB limit", "ה-404.html עבר את מגבלת 25 MiB"), T("Pages only falls back to index.html when there is no top-level 404.html", "Pages עושה fallback ל-index.html רק כשאין 404.html בשורש"), T("The Access policy blocks deep links", "ה-Access policy חוסם deep links"), T("Pages caches 404s for a year", "Pages שומר 404 ב-cache לשנה")],
        answer: 1,
        explain: T("The automatic SPA fallback applies only when no top-level 404.html exists. Remove it, or put 404.html only in subfolders where real 404s are wanted.", "ה-fallback האוטומטי ל-SPA חל רק כשאין 404.html בשורש. מוחקים אותו, או שמים 404.html רק בתת-תיקיות שבהן רוצים 404 אמיתי.") },
      { q: T("You add security headers in _headers, but responses from /api/* (a Pages Function) don't have them. Why?", "הוספת security headers ב-_headers, אבל לתשובות מ-/api/* (Pages Function) אין אותם. למה?"),
        options: [T("_headers needs a deploy hook", "_headers צריך deploy hook"), T("Headers only apply on custom domains", "Headers חלים רק על דומיין משלך"), T("_headers rules apply to static assets, not to responses generated by Functions", "כללי _headers חלים על קבצים סטטיים, לא על תשובות שנוצרו ב-Functions"), T("Only 10 header rules are allowed", "מותרים רק 10 כללי headers")],
        answer: 2,
        explain: T("Functions build their own Response; set the headers there or in a _middleware.js.", "Functions בונות Response משלהן, אז קובעים את ה-headers שם או ב-_middleware.js.") },
      { q: T("You want example.com (the apex) on Cloudflare Pages while your DNS stays at another provider. What happens?", "אתה רוצה את example.com (ה-apex) על Cloudflare Pages, וה-DNS שלך נשאר אצל ספק אחר. מה קורה?"),
        options: [T("Create four A records to Cloudflare's IPs", "יוצרים ארבע רשומות A לכתובות של Cloudflare"), T("It works with a CNAME at the apex", "זה עובד עם CNAME ב-apex"), T("Use a TXT record", "משתמשים ברשומת TXT"), T("Not supported: for an apex the zone must be on Cloudflare (nameservers moved); subdomains can use a CNAME from anywhere", "לא נתמך: ל-apex ה-zone חייב להיות ב-Cloudflare (מעבירים nameservers). תת-דומיינים יכולים להשתמש ב-CNAME מכל ספק")],
        answer: 3,
        explain: T("Apex custom domains need the zone on Cloudflare in the same account; Cloudflare then flattens the CNAME. Subdomains work with an external CNAME.", "דומיין apex דורש שה-zone יהיה ב-Cloudflare באותו חשבון, ואז Cloudflare משטחים את ה-CNAME. תת-דומיינים עובדים עם CNAME חיצוני.") },
      { q: T("What is Cloudflare's current recommendation for a brand-new static site?", "מה ההמלצה הנוכחית של Cloudflare לאתר סטטי חדש לגמרי?"),
        options: [T("Start with Workers + static assets", "להתחיל עם Workers ו-static assets"), T("Workers Sites", "Workers Sites"), T("Pages only; Workers can't serve static files", "רק Pages, כי Workers לא יכול להגיש קבצים סטטיים"), T("An R2 bucket with public access", "Bucket של R2 עם גישה ציבורית")],
        answer: 0,
        explain: T("The Pages docs now say to start new static and full-stack projects on Workers. Workers Sites is deprecated; Pages keeps working for existing projects.", "בתיעוד של Pages כתוב היום להתחיל פרויקטים סטטיים ו-full-stack חדשים על Workers. Workers Sites הוצא משימוש, ו-Pages ממשיך לעבוד לפרויקטים קיימים.") }
    ],
    related: ["static-site-hosting", "gh-pages-deep", "cloudflare-workers-edge-stack", "arch-wasm-edge", "cdn-production", "net-http-caching", "faas-vs-container-serverless"]
  });

  // ------------------------------------------------------------------ 3. Choosing a static/frontend host
  INFRA.lessons.push({
    id: "static-platforms-compare",
    track: "cloud",
    order: 162,
    icon: "🧭",
    playground: "hostcfg",
    level: 2,
    minutes: 13,
    title: T("Choosing a static/frontend host: GitHub Pages, Cloudflare, Netlify, Vercel, Azure SWA, Firebase, Amplify, S3+CloudFront",
             "בחירת host ל-frontend סטטי: GitHub Pages, Cloudflare, Netlify, Vercel, Azure SWA, Firebase, Amplify, S3 ו-CloudFront"),
    tldr: T(
      "All of them serve files from a CDN well; they differ in what you can configure (headers, redirects), what comes bundled (PR previews, functions, auth), how bandwidth is billed (free and unmetered, a quota that pauses the site, or pay per GB), and whether the free tier allows commercial use. Keep the build portable (plain dist/, headers and redirects in a config file, thin functions) and you can switch hosts in an hour.",
      "כולם מגישים קבצים מ-CDN טוב. ההבדלים הם במה אפשר להגדיר (headers, redirects), מה מגיע בחבילה (previews ל-PR, functions, auth), איך מחייבים על תעבורה (חינם בלי מדידה, מכסה שמשהה את האתר, או תשלום לכל GB), והאם ה-free tier מרשה שימוש מסחרי. אם שומרים על build נייד (תיקיית dist/ פשוטה, headers ו-redirects בקובץ הגדרות, functions דקות), אפשר להחליף host בתוך שעה."
    ),
    analogy: T(
      "Choosing a static host is like choosing where to park a food truck. Some lots are free but you can't put up your own sign (GitHub Pages). Some give you electricity, a sign and a test spot for new dishes (Cloudflare, Netlify, Vercel). Some charge by the number of customers who walk past (per-GB bandwidth). The smart owner builds the truck so it can drive to another lot tonight: nothing bolted to the ground.",
      "לבחור host סטטי זה כמו לבחור איפה להחנות food truck. יש מגרשים חינמיים שבהם אסור לתלות שלט משלך (GitHub Pages). יש מגרשים שנותנים חשמל, שלט ומקום ניסיון למנות חדשות (Cloudflare, Netlify, Vercel). יש כאלה שגובים לפי מספר האנשים שעוברים ליד (תשלום לכל GB). בעל עסק חכם בונה את המשאית כך שהיא יכולה לנסוע למגרש אחר הלילה: שום דבר לא מוברג לרצפה."
    ),
    sections: [
      {
        h: T("The feature table", "טבלת הפיצ'רים"),
        body: T(
          `<p>As of late 2026; features and free tiers change, so check each vendor's docs before you commit.</p>
<table><tr><th>Host</th><th>Custom headers</th><th>Redirects / SPA fallback</th><th>PR previews</th><th>Functions</th><th>Built-in auth</th></tr>
<tr><td>GitHub Pages</td><td>No</td><td>No (404.html trick)</td><td>No (build your own)</td><td>No</td><td>Enterprise Cloud only (org members)</td></tr>
<tr><td>Cloudflare Pages / Workers assets</td><td><code>_headers</code></td><td><code>_redirects</code>, SPA automatic / one setting</td><td>Yes, per branch and PR</td><td>Pages Functions / Workers</td><td>Cloudflare Access (Zero Trust)</td></tr>
<tr><td>Netlify</td><td><code>_headers</code> / <code>netlify.toml</code></td><td><code>_redirects</code> / <code>netlify.toml</code></td><td>Yes (deploy previews)</td><td>Functions, Edge Functions</td><td>Identity / password protection by plan</td></tr>
<tr><td>Vercel</td><td><code>vercel.json</code></td><td><code>vercel.json</code> rewrites</td><td>Yes, every push</td><td>Vercel Functions, middleware</td><td>Deployment Protection (Vercel login)</td></tr>
<tr><td>Azure Static Web Apps</td><td><code>staticwebapp.config.json</code></td><td><code>navigationFallback</code></td><td>Yes (3 staging envs Free, 10 Standard)</td><td>Managed Azure Functions</td><td>Yes: built-in providers, roles; custom providers on Standard</td></tr>
<tr><td>Firebase Hosting</td><td><code>firebase.json</code></td><td><code>firebase.json</code> rewrites</td><td>Preview channels</td><td>Cloud Functions / Cloud Run rewrites</td><td>Via Firebase Auth in your app</td></tr>
<tr><td>AWS Amplify Hosting</td><td><code>customHttp.yml</code> / console</td><td>Rewrites in console / JSON</td><td>Yes (PR previews)</td><td>SSR compute, Lambda</td><td>Basic auth per branch; Cognito in-app</td></tr>
<tr><td>S3 + CloudFront</td><td>Response headers policy</td><td>CloudFront Function / error mapping</td><td>Build it yourself</td><td>Lambda@Edge, CloudFront Functions</td><td>Build it yourself (Cognito, Lambda@Edge)</td></tr></table>
<p>The pattern: the "frontend clouds" (Cloudflare, Netlify, Vercel) bundle previews and edge code; the hyperscaler options (Azure SWA, Amplify, Firebase, S3+CloudFront) win when the site must live inside your cloud account with the same IAM, network and audit; GitHub Pages wins on zero setup for docs and open-source sites.</p>`,
          `<p>נכון לסוף 2026. פיצ'רים ו-free tiers משתנים, אז בדוק בתיעוד של כל ספק לפני שאתה מתחייב.</p>
<table><tr><th>Host</th><th>Headers משלך</th><th>Redirects ו-SPA fallback</th><th>Previews ל-PR</th><th>Functions</th><th>Auth מובנה</th></tr>
<tr><td>GitHub Pages</td><td>לא</td><td>לא (הטריק של 404.html)</td><td>לא (בונים לבד)</td><td>לא</td><td>רק ב-Enterprise Cloud (חברי ארגון)</td></tr>
<tr><td>Cloudflare Pages או Workers assets</td><td><code>_headers</code></td><td><code>_redirects</code>, SPA אוטומטי או בהגדרה אחת</td><td>כן, לכל branch ו-PR</td><td>Pages Functions או Workers</td><td>Cloudflare Access (Zero Trust)</td></tr>
<tr><td>Netlify</td><td><code>_headers</code> או <code>netlify.toml</code></td><td><code>_redirects</code> או <code>netlify.toml</code></td><td>כן (deploy previews)</td><td>Functions, Edge Functions</td><td>Identity או הגנת סיסמה, לפי תוכנית</td></tr>
<tr><td>Vercel</td><td><code>vercel.json</code></td><td>rewrites ב-<code>vercel.json</code></td><td>כן, בכל push</td><td>Vercel Functions, middleware</td><td>Deployment Protection (login של Vercel)</td></tr>
<tr><td>Azure Static Web Apps</td><td><code>staticwebapp.config.json</code></td><td><code>navigationFallback</code></td><td>כן (3 סביבות staging ב-Free, 10 ב-Standard)</td><td>Azure Functions מנוהלות</td><td>כן: ספקים מובנים ותפקידים, ספקים משלך ב-Standard</td></tr>
<tr><td>Firebase Hosting</td><td><code>firebase.json</code></td><td>rewrites ב-<code>firebase.json</code></td><td>Preview channels</td><td>Rewrites ל-Cloud Functions או Cloud Run</td><td>דרך Firebase Auth באפליקציה שלך</td></tr>
<tr><td>AWS Amplify Hosting</td><td><code>customHttp.yml</code> או בקונסול</td><td>Rewrites בקונסול או ב-JSON</td><td>כן (previews ל-PR)</td><td>Compute ל-SSR, Lambda</td><td>Basic auth לכל branch, Cognito באפליקציה</td></tr>
<tr><td>S3 ו-CloudFront</td><td>Response headers policy</td><td>CloudFront Function או מיפוי שגיאות</td><td>בונים לבד</td><td>Lambda@Edge, CloudFront Functions</td><td>בונים לבד (Cognito, Lambda@Edge)</td></tr></table>
<p>הדפוס: "ענני ה-frontend" (Cloudflare, Netlify, Vercel) נותנים בחבילה previews וקוד ב-edge. האפשרויות של ספקי הענן הגדולים (Azure SWA, Amplify, Firebase, S3 ו-CloudFront) מנצחות כשהאתר חייב לחיות בתוך חשבון הענן שלך, עם אותו IAM, אותה רשת ואותו audit. GitHub Pages מנצח באפס הגדרות לתיעוד ולאתרי open source.</p>`
        )
      },
      {
        h: T("Pricing models and the bandwidth-bill gotcha", "מודלי תמחור ומלכודת חשבון התעבורה"),
        body: T(
          `<p>Free tiers look alike on the landing page and behave very differently on the day you go viral. There are three shapes:</p>
<table><tr><th>Model</th><th>Who (as of late 2026, check the pricing page)</th><th>What happens on a 2 TB spike</th></tr>
<tr><td><strong>Static requests free and unmetered</strong></td><td>Cloudflare Pages / Workers static assets</td><td>Nothing; only Function/Worker invocations count</td></tr>
<tr><td><strong>Quota, then pause</strong></td><td>Vercel Hobby (100 GB Fast Data Transfer/month), Netlify Free (300 credits/month, 20 credits per GB), Firebase Spark (10 GB/month), Azure SWA Free, GitHub Pages (soft 100 GB)</td><td>The site or feature is paused or throttled until the period resets or you upgrade. Free, but you are down</td></tr>
<tr><td><strong>Pay per GB, no cap</strong></td><td>S3 + CloudFront, Amplify Hosting, Firebase Blaze ($0.15/GB beyond 10 GB), Netlify/Vercel paid usage</td><td>You stay up and get a bill. Budget alerts notify; they don't stop spending</td></tr></table>
<p>Do the math before you pick. A 4 MB page (hero video, unoptimized images) × 500,000 visits = <strong>2 TB</strong>. At $0.15/GB that is about $300 for one month. On a free quota of 100 GB it is a paused site on day two. The fix is mostly on your side: compress images (AVIF/WebP), lazy-load video from a media service, cache hashed assets for a year.</p>
<p><strong>Commercial use on free tiers</strong>: Vercel's Hobby plan is for personal, non-commercial projects; GitHub Pages is not meant for online businesses or commercial SaaS; Azure SWA labels Free "for personal projects" with no SLA. Cloudflare's and Netlify's free plans don't carry that kind of restriction (as of late 2026), but read the terms. A company landing page on a personal Hobby account is a real policy risk, not a technicality.</p>
<blockquote>⚠️ Production tip: put a CDN budget alert and a bandwidth graph on every pay-per-GB host on day one, and know which free hosts pause: an alert that fires after the site is already paused is a post-mortem, not a warning.</blockquote>`,
          `<p>ה-free tiers נראים דומים בדף הנחיתה, ומתנהגים שונה מאוד ביום שבו האתר עושה ויראלי. יש שלוש צורות:</p>
<table><tr><th>מודל</th><th>מי (נכון לסוף 2026, בדוק בדף התמחור)</th><th>מה קורה ב-spike של 2 TB</th></tr>
<tr><td><strong>בקשות סטטיות חינם ובלי מדידה</strong></td><td>Cloudflare Pages או Workers static assets</td><td>כלום. רק הפעלות של Function או Worker נספרות</td></tr>
<tr><td><strong>מכסה, ואז השהיה</strong></td><td>Vercel Hobby (100 GB של Fast Data Transfer בחודש), Netlify Free (300 credits בחודש, 20 credits לכל GB), Firebase Spark (10 GB בחודש), Azure SWA Free, GitHub Pages (מגבלה רכה של 100 GB)</td><td>האתר או הפיצ'ר מושהים או מוגבלים עד שהתקופה מתאפסת או שמשדרגים. חינם, אבל אתה למטה</td></tr>
<tr><td><strong>תשלום לכל GB, בלי תקרה</strong></td><td>S3 ו-CloudFront, Amplify Hosting, Firebase Blaze ($0.15 ל-GB מעל 10 GB), שימוש בתשלום ב-Netlify וב-Vercel</td><td>נשארים באוויר ומקבלים חשבון. התראות תקציב מודיעות, הן לא עוצרות את ההוצאה</td></tr></table>
<p>עושים את החשבון לפני שבוחרים. דף של 4 MB (וידאו בראש הדף, תמונות לא מכווצות) כפול 500,000 ביקורים זה <strong>2 TB</strong>. ב-$0.15 ל-GB זה בערך $300 לחודש אחד. במכסה חינמית של 100 GB זה אתר מושהה ביום השני. רוב הפתרון אצלך: לכווץ תמונות (AVIF או WebP), לטעון וידאו בעצלות משירות מדיה, ולשמור assets עם hash ב-cache לשנה.</p>
<p><strong>שימוש מסחרי ב-free tier</strong>: תוכנית Hobby של Vercel מיועדת לפרויקטים אישיים ולא מסחריים. GitHub Pages לא נועד לעסקים אונליין או ל-SaaS מסחרי. ב-Azure SWA מסומן Free "לפרויקטים אישיים" ובלי SLA. בתוכניות החינמיות של Cloudflare ושל Netlify אין הגבלה כזו (נכון לסוף 2026), אבל קרא את התנאים. דף נחיתה של חברה על חשבון Hobby אישי הוא סיכון אמיתי מול המדיניות, לא עניין טכני.</p>
<blockquote>⚠️ טיפ לפרודקשן: בכל host שגובה לפי GB, שים מהיום הראשון התראת תקציב וגרף תעבורה, ודע אילו hosts חינמיים משהים אתרים: התראה שקופצת אחרי שהאתר כבר מושהה היא post-mortem, לא אזהרה.</blockquote>`
        )
      },
      {
        h: T("Where lock-in really hides", "איפה ה-lock-in באמת מתחבא"),
        body: T(
          `<p>Static files are perfectly portable. Lock-in sits in four places around them:</p>
<ol><li><strong>Functions and edge APIs.</strong> <code>env.KV</code> on Cloudflare, <code>context.geo</code> on Netlify Edge, Vercel middleware and <code>next/server</code> helpers, Azure SWA's managed Functions bindings. Each is a different runtime and signature.</li>
<li><strong>Config format.</strong> The same redirect is <code>_redirects</code>, <code>vercel.json</code>, <code>staticwebapp.config.json</code> or <code>firebase.json</code>. Small, but you have to translate it.</li>
<li><strong>Framework features tied to a host.</strong> Image optimization, ISR, server actions and middleware work best (sometimes only) on the host that ships the framework adapter.</li>
<li><strong>Auth, forms, analytics.</strong> Netlify Forms, SWA built-in auth (<code>/.auth/login/github</code>), Vercel Analytics: convenient, and each one is a rewrite on the way out.</li></ol>
<pre># the same SPA fallback, four dialects
# Cloudflare Pages: automatic (no root 404.html); Workers: "not_found_handling": "single-page-application"
# Netlify  _redirects:          /*  /index.html  200
# Vercel   vercel.json:         { "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }] }
# Azure SWA staticwebapp.config.json:
{ "navigationFallback": { "rewrite": "/index.html", "exclude": ["/assets/*"] } }</pre>
<blockquote>💡 Real world: lock-in is fine when you choose it. Using Vercel for a Next.js app with ISR is a reasonable bet; just know the bill for leaving: an estimate in days of work, written in the design doc.</blockquote>`,
          `<p>קבצים סטטיים ניידים לגמרי. ה-lock-in יושב בארבעה מקומות מסביבם:</p>
<ol><li><strong>Functions ו-APIs של edge.</strong> <code>env.KV</code> ב-Cloudflare, <code>context.geo</code> ב-Netlify Edge, middleware ו-helpers של <code>next/server</code> ב-Vercel, וה-bindings של Functions מנוהלות ב-Azure SWA. לכל אחד runtime וחתימה אחרים.</li>
<li><strong>פורמט ההגדרות.</strong> אותו redirect כתוב ב-<code>_redirects</code>, <code>vercel.json</code>, <code>staticwebapp.config.json</code> או <code>firebase.json</code>. קטן, אבל צריך לתרגם.</li>
<li><strong>פיצ'רים של framework שקשורים ל-host.</strong> אופטימיזציה של תמונות, ISR, server actions ו-middleware עובדים הכי טוב (לפעמים רק) על ה-host שמספק את ה-adapter של ה-framework.</li>
<li><strong>Auth, טפסים, אנליטיקה.</strong> Netlify Forms, ה-auth המובנה של SWA (<code>/.auth/login/github</code>), Vercel Analytics: נוחים, וכל אחד מהם הוא שכתוב ביום שעוזבים.</li></ol>
<pre># the same SPA fallback, four dialects
# Cloudflare Pages: automatic (no root 404.html); Workers: "not_found_handling": "single-page-application"
# Netlify  _redirects:          /*  /index.html  200
# Vercel   vercel.json:         { "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }] }
# Azure SWA staticwebapp.config.json:
{ "navigationFallback": { "rewrite": "/index.html", "exclude": ["/assets/*"] } }</pre>
<blockquote>💡 מהשטח: lock-in זה בסדר כשבוחרים בו. להריץ אפליקציית Next.js עם ISR על Vercel זה הימור סביר. רק תדע מה המחיר של לעזוב: הערכה בימי עבודה, כתובה ב-design doc.</blockquote>`
        )
      },
      {
        h: T("A decision guide", "מדריך החלטה"),
        body: T(
          `<table><tr><th>If you need...</th><th>Pick</th></tr>
<tr><td>Docs or an open-source project site, zero ops, headers don't matter</td><td>GitHub Pages</td></tr>
<tr><td>A product frontend, PR previews, security headers, unmetered static traffic</td><td>Cloudflare Workers static assets (or an existing Pages project)</td></tr>
<tr><td>A Next.js app using ISR, server actions, image optimization</td><td>Vercel (its home turf), budget for Pro</td></tr>
<tr><td>Simple Jamstack with forms and deploy previews, team not on any cloud</td><td>Netlify</td></tr>
<tr><td>Enterprise on Azure: Entra ID login, private endpoint, Azure Functions API</td><td>Azure Static Web Apps (Standard)</td></tr>
<tr><td>A mobile/web app already using Firebase Auth and Firestore</td><td>Firebase Hosting</td></tr>
<tr><td>AWS shop: same IAM, WAF, CloudTrail, Terraform, private origin</td><td>S3 + CloudFront (or Amplify Hosting for the console path)</td></tr>
<tr><td>Strict data residency or air-gapped</td><td>Your own bucket/CDN or nginx in-region, not a global frontend cloud</td></tr></table>
<p>Questions to ask in this order: <strong>1)</strong> Must it live in our cloud account (compliance, IAM, WAF)? <strong>2)</strong> Is this commercial (rules out some free tiers)? <strong>3)</strong> Do we need server code, and how much? <strong>4)</strong> What happens on a 10x traffic day: pause or bill? <strong>5)</strong> What would it cost to leave?</p>
<blockquote>💡 Real world: a static learning app with no build step and hash routing needs none of the extras, so free GitHub Pages is the right call. The day it needs a CSP header or PR previews, it can move to Cloudflare by pointing a deploy at the same folder.</blockquote>`,
          `<table><tr><th>אם אתה צריך...</th><th>בחר</th></tr>
<tr><td>תיעוד או אתר של פרויקט open source, אפס תפעול, headers לא חשובים</td><td>GitHub Pages</td></tr>
<tr><td>Frontend של מוצר, previews ל-PR, security headers, תעבורה סטטית בלי מדידה</td><td>Cloudflare Workers static assets (או פרויקט Pages קיים)</td></tr>
<tr><td>אפליקציית Next.js עם ISR, server actions ואופטימיזציה של תמונות</td><td>Vercel (המגרש הביתי שלו), עם תקציב ל-Pro</td></tr>
<tr><td>Jamstack פשוט עם טפסים ו-deploy previews, צוות שלא יושב על אף ענן</td><td>Netlify</td></tr>
<tr><td>ארגון ב-Azure: login עם Entra ID, private endpoint, API ב-Azure Functions</td><td>Azure Static Web Apps (Standard)</td></tr>
<tr><td>אפליקציה שכבר משתמשת ב-Firebase Auth וב-Firestore</td><td>Firebase Hosting</td></tr>
<tr><td>ארגון ב-AWS: אותו IAM, WAF, CloudTrail, Terraform, origin פרטי</td><td>S3 ו-CloudFront (או Amplify Hosting לדרך דרך הקונסול)</td></tr>
<tr><td>דרישות מחמירות של data residency או רשת מנותקת</td><td>Bucket ו-CDN משלך או nginx באותו אזור, לא ענן frontend גלובלי</td></tr></table>
<p>השאלות לשאול, לפי הסדר: <strong>1)</strong> האם האתר חייב לחיות בחשבון הענן שלנו (compliance, IAM, WAF)? <strong>2)</strong> האם זה מסחרי (זה פוסל חלק מה-free tiers)? <strong>3)</strong> האם צריך קוד שרת, וכמה? <strong>4)</strong> מה קורה ביום עם פי 10 תעבורה: השהיה או חשבון? <strong>5)</strong> כמה יעלה לעזוב?</p>
<blockquote>💡 מהשטח: אפליקציית לימוד סטטית בלי build ועם hash routing לא צריכה אף אחת מהתוספות, אז GitHub Pages החינמי הוא הבחירה הנכונה. ביום שהיא תצטרך header של CSP או previews ל-PR, היא יכולה לעבור ל-Cloudflare עם deploy שמצביע על אותה תיקייה.</blockquote>`
        )
      },
      {
        h: T("The portable setup: move hosts in an hour", "ה-setup הנייד: להחליף host בתוך שעה"),
        body: T(
          `<p>Five habits keep the exit cheap:</p>
<ol><li><strong>CI builds, the host only serves.</strong> Build in your own pipeline to a plain <code>dist/</code>; deploy with the host's CLI (<code>wrangler pages deploy</code>, <code>netlify deploy --prod --dir=dist</code>, <code>vercel deploy --prebuilt</code>, <code>firebase deploy --only hosting</code>, <code>aws s3 sync</code>). Switching hosts = swapping one deploy step.</li>
<li><strong>Relative paths or a base-path variable</strong>, never a hard-coded host URL.</li>
<li><strong>One source of truth for headers and redirects</strong> in the repo (a small JSON), with a 20-line script that writes <code>_headers</code>/<code>_redirects</code>, <code>vercel.json</code> or <code>staticwebapp.config.json</code>.</li>
<li><strong>Thin functions</strong>: business logic in plain modules that take and return plain data; the host-specific handler only adapts Request/Response. Or put the API on its own domain (<code>api.example.com</code>) so the frontend host doesn't matter.</li>
<li><strong>DNS you control</strong>, low TTL (300 s) a day before a move, and a smoke test that checks headers and deep links.</li></ol>
<pre># .github/workflows/deploy.yml (excerpt): build once, deploy anywhere
- run: npm ci &amp;&amp; npm run build &amp;&amp; node scripts/gen-host-config.mjs dist
- run: npx wrangler pages deploy dist --project-name=my-site --branch=\${{ github.ref_name }}
  env: { CLOUDFLARE_API_TOKEN: \${{ secrets.CF_TOKEN }}, CLOUDFLARE_ACCOUNT_ID: \${{ secrets.CF_ACCOUNT }} }
# moving to Netlify later = replace the last step:
# - run: npx netlify deploy --prod --dir=dist</pre>
<pre># smoke test after any host move
for p in / /settings/billing /assets/app.3f9a1c.js; do
  curl -s -o /dev/null -w "%{http_code} $p\\n" "https://www.example.com$p"
done
curl -sI https://www.example.com/ | grep -iE 'content-security-policy|strict-transport|cache-control'</pre>`,
          `<p>חמישה הרגלים שומרים על יציאה זולה:</p>
<ol><li><strong>ה-CI בונה, וה-host רק מגיש.</strong> בונים ב-pipeline שלך לתיקיית <code>dist/</code> פשוטה, ועושים deploy עם ה-CLI של ה-host (<code>wrangler pages deploy</code>, <code>netlify deploy --prod --dir=dist</code>, <code>vercel deploy --prebuilt</code>, <code>firebase deploy --only hosting</code>, <code>aws s3 sync</code>). החלפת host היא החלפה של צעד deploy אחד.</li>
<li><strong>נתיבים יחסיים או משתנה של base path</strong>, אף פעם לא כתובת host קשיחה.</li>
<li><strong>מקור אמת אחד ל-headers ול-redirects</strong> בתוך ה-repo (JSON קטן), וסקריפט של 20 שורות שכותב ממנו <code>_headers</code> ו-<code>_redirects</code>, <code>vercel.json</code> או <code>staticwebapp.config.json</code>.</li>
<li><strong>Functions דקות</strong>: הלוגיקה העסקית במודולים רגילים שמקבלים ומחזירים נתונים פשוטים, וה-handler הספציפי ל-host רק מתאם Request ו-Response. או לשים את ה-API על דומיין משלו (<code>api.example.com</code>) כדי שה-host של ה-frontend לא ישנה.</li>
<li><strong>DNS בשליטתך</strong>, TTL נמוך (300 s) יום לפני מעבר, ו-smoke test שבודק headers ו-deep links.</li></ol>
<pre># .github/workflows/deploy.yml (excerpt): build once, deploy anywhere
- run: npm ci &amp;&amp; npm run build &amp;&amp; node scripts/gen-host-config.mjs dist
- run: npx wrangler pages deploy dist --project-name=my-site --branch=\${{ github.ref_name }}
  env: { CLOUDFLARE_API_TOKEN: \${{ secrets.CF_TOKEN }}, CLOUDFLARE_ACCOUNT_ID: \${{ secrets.CF_ACCOUNT }} }
# moving to Netlify later = replace the last step:
# - run: npx netlify deploy --prod --dir=dist</pre>
<pre># smoke test after any host move
for p in / /settings/billing /assets/app.3f9a1c.js; do
  curl -s -o /dev/null -w "%{http_code} $p\\n" "https://www.example.com$p"
done
curl -sI https://www.example.com/ | grep -iE 'content-security-policy|strict-transport|cache-control'</pre>`
        )
      }
    ],
    diagram: "            repo (source + hosting.json for headers/redirects)\n                 |\n            CI: build -> dist/ -> gen-host-config (_headers | vercel.json | staticwebapp.config.json)\n                 |\n   +-------------+-------------+--------------+---------------+\n   v             v             v              v               v\nGitHub Pages  Cloudflare    Netlify        Vercel        S3+CloudFront\n(no headers)  (free static) (credits)     (Hobby: non-   (pay per GB,\n                                           commercial)    in your account)\n                 ^\n   DNS you control (low TTL) decides which one users reach",
    handsOn: [
      { cmd: "curl -sI https://www.example.com/ | grep -iE 'server|cf-ray|x-vercel-id|x-nf-request-id|x-github-request-id|x-amz-cf-id|x-azure-ref'", what: T("Fingerprint which platform serves a site from its response headers (Cloudflare, Vercel, Netlify, GitHub, CloudFront, Azure Front Door).", "לזהות איזו פלטפורמה מגישה אתר לפי ה-response headers שלו (Cloudflare, Vercel, Netlify, GitHub, CloudFront, Azure Front Door).") },
      { cmd: "du -sh dist && find dist -type f | wc -l && find dist -type f -size +25M", what: T("Check total size, file count and files over 25 MiB against host limits (1 GB on GitHub Pages, 20,000 files and 25 MiB per file on Cloudflare free).", "לבדוק גודל כולל, מספר קבצים וקבצים מעל 25 MiB מול המגבלות של ה-host (1 GB ב-GitHub Pages, 20,000 קבצים ו-25 MiB לקובץ ב-Cloudflare Free).") },
      { cmd: "npx netlify deploy --dir=dist", what: T("Deploy the same dist/ to Netlify as a draft URL (no --prod) to prove portability without touching production.", "לעשות deploy לאותה תיקיית dist/ ב-Netlify ככתובת טיוטה (בלי --prod), כדי להוכיח ניידות בלי לגעת ב-production.") },
      { cmd: "curl -so /dev/null -w '%{size_download}\\n' https://www.example.com/ --compressed", what: T("Measure bytes per page view; multiply by monthly visits to estimate the bandwidth bill before choosing a host.", "למדוד bytes לכל צפייה בדף, ולהכפיל במספר הביקורים בחודש כדי להעריך את חשבון התעבורה לפני שבוחרים host.") }
    ],
    mnemonic: T(
      "Headers, previews, functions, bill shape, commercial OK? Then keep dist/ plain so you can leave.",
      "Headers, previews, functions, צורת החשבון, מותר מסחרי? ואז שומרים על dist/ פשוט כדי שאפשר יהיה לעזוב."
    ),
    pitfalls: [
      T("Picking by the free-tier headline: a quota that pauses the site and a pay-per-GB bill both look 'free' at 1 GB/month. Model a viral month before you choose.",
        "לבחור לפי הכותרת של ה-free tier: מכסה שמשהה את האתר וחשבון לפי GB נראים שניהם 'חינם' ב-1 GB לחודש. מדמים חודש ויראלי לפני שבוחרים."),
      T("Running a company site on a personal free plan that forbids commercial use (Vercel Hobby) or on GitHub Pages for a SaaS: it works until it gets flagged.",
        "להריץ אתר של חברה על תוכנית חינמית אישית שאוסרת שימוש מסחרי (Vercel Hobby), או SaaS על GitHub Pages: זה עובד עד שמסמנים אותך."),
      T("Letting the host build and writing logic against its edge APIs from day one: the build config and env.* bindings become the migration project nobody budgeted.",
        "לתת ל-host לבנות ולכתוב לוגיקה מול ה-APIs של ה-edge שלו מהיום הראשון: הגדרות ה-build וה-bindings של env.* הופכים לפרויקט מיגרציה שאף אחד לא תקצב."),
      T("Moving hosts without lowering DNS TTL and without a deep-link and header smoke test: half the users hit the old host for a day and nobody notices the missing CSP.",
        "לעבור host בלי להוריד את ה-TTL של ה-DNS ובלי smoke test ל-deep links ול-headers: חצי מהמשתמשים מגיעים ל-host הישן במשך יום, ואף אחד לא שם לב שה-CSP חסר.")
    ],
    interview: [
      { q: T("A startup's marketing site is on a free frontend plan. A launch could bring 3 TB in a week. What do you check?", "אתר השיווק של סטארטאפ יושב על תוכנית frontend חינמית. השקה יכולה להביא 3 TB בשבוע. מה אתה בודק?"),
        a: T("1) The bill shape: does the plan pause at a quota (site down mid-launch), meter per GB (how much), or serve static for free? 2) Whether the free plan even allows commercial use. 3) Bytes per page: shrink images and move video off the page, cache hashed assets for a year. 4) Upgrade or move to an unmetered-static host before launch, with DNS TTL lowered and a smoke test, and set budget alerts.",
             "1) צורת החשבון: האם התוכנית משהה במכסה (האתר נופל באמצע ההשקה), מחייבת לפי GB (כמה), או מגישה סטטי בחינם? 2) האם התוכנית החינמית בכלל מרשה שימוש מסחרי. 3) Bytes לכל דף: לכווץ תמונות, להוציא וידאו מהדף, ולשמור assets עם hash ב-cache לשנה. 4) לשדרג או לעבור ל-host שלא מודד תעבורה סטטית לפני ההשקה, עם TTL נמוך ב-DNS ו-smoke test, ולהגדיר התראות תקציב.") },
      { q: T("How do you keep a frontend portable across Vercel, Netlify and Cloudflare?", "איך שומרים על frontend נייד בין Vercel, Netlify ו-Cloudflare?"),
        a: T("Build in your own CI to a plain dist/ and deploy prebuilt output with each host's CLI; keep headers/redirects in one repo file and generate each host's format; use relative paths or a base variable; keep functions as thin adapters over plain modules or put the API on its own domain; avoid host-only framework features unless you accept and document the exit cost; control DNS and smoke-test deep links and headers after a move.",
             "בונים ב-CI שלך לתיקיית dist/ פשוטה ועושים deploy לפלט בנוי עם ה-CLI של כל host. שומרים headers ו-redirects בקובץ אחד ב-repo ומייצרים ממנו את הפורמט של כל host. משתמשים בנתיבים יחסיים או במשתנה base. ה-functions הן מתאמים דקים מעל מודולים רגילים, או שה-API יושב על דומיין משלו. נמנעים מפיצ'רים של framework שקיימים רק ב-host אחד, אלא אם מקבלים ומתעדים את מחיר היציאה. שולטים ב-DNS ועושים smoke test ל-deep links ול-headers אחרי מעבר.") }
    ],
    quiz: [
      { q: T("Which bandwidth model keeps a static site up and costs nothing extra during a huge traffic spike?", "איזה מודל תעבורה משאיר אתר סטטי באוויר ולא עולה כלום נוסף בזמן spike ענק?"),
        options: [T("A monthly quota that pauses the site", "מכסה חודשית שמשהה את האתר"), T("Pay per GB with budget alerts", "תשלום לכל GB עם התראות תקציב"), T("Free, unmetered static requests (Cloudflare Pages / Workers static assets)", "בקשות סטטיות חינמיות ובלי מדידה (Cloudflare Pages או Workers static assets)"), T("A soft limit enforced by email", "מגבלה רכה שנאכפת במייל")],
        answer: 2,
        explain: T("Cloudflare doesn't meter static asset requests; only Function/Worker invocations count. Quotas pause, pay-per-GB bills; alerts don't cap spending.", "Cloudflare לא מודדים בקשות לקבצים סטטיים, ורק הפעלות של Function או Worker נספרות. מכסות משהות, תשלום לפי GB מגיע כחשבון, והתראות לא עוצרות הוצאה.") },
      { q: T("You need security headers, PR previews, Entra ID login and an API on Azure Functions inside your Azure tenant. Best fit?", "אתה צריך security headers, previews ל-PR, login עם Entra ID ו-API ב-Azure Functions בתוך ה-tenant שלך ב-Azure. מה הכי מתאים?"),
        options: [T("Azure Static Web Apps (Standard)", "Azure Static Web Apps (Standard)"), T("GitHub Pages", "GitHub Pages"), T("Vercel Hobby", "Vercel Hobby"), T("Firebase Spark", "Firebase Spark")],
        answer: 0,
        explain: T("SWA gives headers via staticwebapp.config.json, staging environments per PR, built-in auth with custom provider registrations on Standard, and managed or bring-your-own Functions.", "SWA נותן headers דרך staticwebapp.config.json, סביבות staging לכל PR, auth מובנה עם רישום ספקים משלך ב-Standard, ו-Functions מנוהלות או משלך.") },
      { q: T("What is the main source of lock-in when you host a static frontend?", "מה המקור העיקרי של lock-in כשמארחים frontend סטטי?"),
        options: [T("The HTML and JS files", "קבצי ה-HTML וה-JS"), T("Functions/edge APIs, host config formats and host-only framework features", "Functions ו-APIs של edge, פורמטי ההגדרות של ה-host ופיצ'רים של framework שקיימים רק אצלו"), T("The TLS certificate", "תעודת ה-TLS"), T("Gzip compression", "כיווץ gzip")],
        answer: 1,
        explain: T("Files move anywhere. Bindings like env.KV, middleware signatures, vercel.json vs _redirects, and ISR/image optimization are what you rewrite when you leave.", "קבצים עוברים לכל מקום. Bindings כמו env.KV, חתימות של middleware, vercel.json מול _redirects, ו-ISR או אופטימיזציה של תמונות הם מה שכותבים מחדש כשעוזבים.") },
      { q: T("Which practice makes switching static hosts a one-step change?", "איזה הרגל הופך החלפה של host סטטי לשינוי של צעד אחד?"),
        options: [T("Letting each host build from Git with its own settings", "לתת לכל host לבנות מ-Git עם ההגדרות שלו"), T("Hard-coding the host URL in the bundle", "לכתוב את כתובת ה-host בקוד ה-bundle"), T("Using the host's auth and forms for everything", "להשתמש ב-auth ובטפסים של ה-host לכל דבר"), T("Building dist/ in your own CI and deploying prebuilt output with the host's CLI", "לבנות את dist/ ב-CI שלך ולעשות deploy לפלט הבנוי עם ה-CLI של ה-host")],
        answer: 3,
        explain: T("When the host only receives files, moving means swapping the deploy command (plus generating its header/redirect file).", "כשה-host רק מקבל קבצים, מעבר זה החלפה של פקודת ה-deploy (ועוד יצירה של קובץ ה-headers וה-redirects שלו).") }
    ],
    related: ["static-site-hosting", "gh-pages-deep", "cloudflare-pages-deep", "net-proxies-cdn", "cdn-production", "cicd-platforms-compare", "netlify-deep", "vercel-deep", "azure-static-web-apps-deep", "s3-cloudfront-static-site", "cloudflare-front-door", "firebase-hosting-deep", "amplify-hosting-deep", "gitlab-pages-deep", "edge-compute-compare"]
  });

  // ------------------------------------------------------------------ glossary
  INFRA.glossary.push(
    { term: "Apex domain", track: "cloud", aliases: ["zone apex", "naked domain", "root domain"],
      def: T("The bare domain with no subdomain (example.com). DNS forbids a CNAME there, so hosts use A/AAAA records, ALIAS/ANAME, or CNAME flattening.",
             "הדומיין עצמו בלי תת-דומיין (example.com). ה-DNS לא מרשה שם CNAME, אז hosts משתמשים ברשומות A ו-AAAA, ב-ALIAS/ANAME או ב-CNAME flattening."), lesson: "gh-pages-deep" },
    { term: "Subdomain takeover", track: "cloud", aliases: ["dangling DNS", "domain takeover", "dangling CNAME"],
      def: T("A DNS record still points at a hosting service (GitHub Pages, a bucket, a cloud app) that you no longer claim, so someone else claims it and serves content on your name. Prevent with domain verification and DNS cleanup.",
             "רשומת DNS עדיין מצביעה על שירות hosting (GitHub Pages, bucket, אפליקציה בענן) שכבר לא שלך, ואז מישהו אחר תופס אותו ומגיש תוכן על השם שלך. מונעים באימות דומיין ובניקוי DNS."), lesson: "gh-pages-deep" },
    { term: ".nojekyll", track: "cloud",
      def: T("An empty file at the root of a GitHub Pages branch source that turns off the Jekyll build, so files and folders starting with _ are served.",
             "קובץ ריק בשורש של מקור branch ב-GitHub Pages שמכבה את ה-build של Jekyll, כך שקבצים ותיקיות שמתחילים ב-_ מוגשים."), lesson: "gh-pages-deep" },
    { term: "SPA fallback", track: "cloud", aliases: ["navigation fallback", "history API fallback"],
      def: T("Serving index.html with status 200 for any path that has no file, so a single-page app's client-side router can handle deep links.",
             "הגשה של index.html עם סטטוס 200 לכל נתיב שאין לו קובץ, כדי שה-router בצד הלקוח של SPA יטפל ב-deep links."), lesson: "cloudflare-pages-deep" },
    { term: "_headers file", track: "cloud", aliases: ["_headers"],
      def: T("A plain-text file in the deploy output (Cloudflare Pages/Workers assets, Netlify) that maps URL patterns to response headers, such as CSP or Cache-Control.",
             "קובץ טקסט בתיקיית הפלט של ה-deploy (Cloudflare Pages או Workers assets, Netlify) שממפה תבניות URL ל-response headers, כמו CSP או Cache-Control."), lesson: "cloudflare-pages-deep" },
    { term: "Preview deployment", track: "cloud", aliases: ["deploy preview", "preview URL"],
      def: T("An immutable deploy of a non-production branch or PR on a static host, with its own URL (e.g. <hash>.project.pages.dev); public unless you protect it.",
             "Deploy שלא משתנה של branch שהוא לא production או של PR ב-host סטטי, עם URL משלו (למשל <hash>.project.pages.dev). ציבורי אלא אם מגנים עליו."), lesson: "cloudflare-pages-deep" },
    { term: "Workers static assets", track: "cloud", aliases: ["Workers Static Assets"],
      def: T("Cloudflare's way to serve a static folder from a Worker (assets.directory in wrangler config); static requests are free, and Cloudflare recommends it over Pages for new projects.",
             "הדרך של Cloudflare להגיש תיקייה סטטית מתוך Worker (assets.directory בהגדרות של wrangler). בקשות סטטיות חינמיות, ו-Cloudflare ממליצים עליו במקום Pages לפרויקטים חדשים."), lesson: "cloudflare-pages-deep" }
  );

  // ------------------------------------------------------------------ scenario
  const c = (enL, heL, next, score, enF, heF) => ({ label: T(enL, heL), next, score, feedback: T(enF, heF) });

  INFRA.scenarios.push({
    id: "pages-custom-domain-broke",
    icon: "🌐",
    title: T("Docs site moved to Actions and a new DNS provider: 404s and certificate errors",
             "אתר התיעוד עבר ל-Actions ולספק DNS חדש: שגיאות 404 ותעודה"),
    start: "s1",
    steps: {
      s1: {
        text: T("09:20. Yesterday the team did two things: moved the docs.example.com zone to a new DNS provider, and switched GitHub Pages from 'deploy from a branch' to a GitHub Actions workflow (Vite build). This morning: users report 'Your connection is not private' on docs.example.com, others get a GitHub 404 page, and the uptime check on /guides/install is red. The Actions run is green.",
                "09:20. אתמול הצוות עשה שני דברים: העביר את ה-zone של docs.example.com לספק DNS חדש, והחליף את GitHub Pages מ-'deploy from a branch' ל-workflow של GitHub Actions (build של Vite). הבוקר: משתמשים מדווחים על 'Your connection is not private' ב-docs.example.com, אחרים מקבלים דף 404 של GitHub, וה-uptime check על /guides/install אדום. ההרצה ב-Actions ירוקה."),
        data: `$ curl -sI https://docs.example.com/
curl: (60) SSL: no alternative certificate subject name matches target host name 'docs.example.com'
$ curl -skI https://docs.example.com/ | head -3
HTTP/2 404
server: GitHub.com
content-type: text/html; charset=utf-8`,
        choices: [
          c("Check DNS and the Pages config before touching anything: dig the name, read the Pages settings via the API", "לבדוק DNS ואת הגדרות ה-Pages לפני שנוגעים במשהו: dig על השם, ולקרוא את הגדרות ה-Pages דרך ה-API", "s2", 15,
            "Right. Two changes shipped together; measure which layer broke (DNS, domain claim, certificate, routing).",
            "נכון. שני שינויים יצאו ביחד. מודדים איזו שכבה נשברה (DNS, תפיסת הדומיין, תעודה, routing)."),
          c("Revert the workflow to branch publishing right away", "להחזיר מיד את הפרסום ל-branch", "s1b", -5,
            "Maybe part of it, but you don't know yet. The cert error and the 404 have different causes; reverting blind can add a third change.",
            "אולי זה חלק מהעניין, אבל אתה עוד לא יודע. שגיאת התעודה וה-404 נובעות מסיבות שונות, ו-revert בעיניים עצומות יכול להוסיף שינוי שלישי."),
          c("Tell users to accept the certificate warning for now", "להגיד למשתמשים לאשר בינתיים את אזהרת התעודה", "lose", -20,
            "Training users to click through certificate warnings is how phishing works. Never.",
            "ללמד משתמשים ללחוץ 'המשך' על אזהרת תעודה זה בדיוק איך phishing עובד. אף פעם.")
        ]
      },
      s1b: {
        text: T("You switch the source back to branch. The next build fails: the gh-pages branch hasn't been updated since the switch, and the repo's main has no built files. Nothing improved and the docs are now stale. You go back to diagnosing.",
                "החזרת את המקור ל-branch. ה-build הבא נכשל: ה-branch בשם gh-pages לא התעדכן מאז המעבר, וב-main של ה-repo אין קבצים בנויים. שום דבר לא השתפר, והתיעוד עכשיו ישן. חוזרים לאבחון."),
        choices: [
          c("Switch back to Actions and diagnose DNS and the Pages settings", "לחזור ל-Actions ולאבחן את ה-DNS ואת הגדרות ה-Pages", "s2", 5,
            "Good recovery. Measure first.", "התאוששות טובה. קודם מודדים.")
        ]
      },
      s2: {
        text: T("You look at DNS and the Pages config.", "אתה מסתכל על ה-DNS ועל הגדרות ה-Pages."),
        data: `$ dig docs.example.com +noall +answer
docs.example.com.   3600  IN  A  203.0.113.45        <- old origin IP copied from the old zone export

$ dig docs.example.com @1.1.1.1 +noall +answer CNAME
(no answer)

$ gh api repos/acme/docs/pages --jq '{build_type, cname, https_enforced, status}'
{ "build_type": "workflow", "cname": null, "https_enforced": false, "status": "built" }

$ git show HEAD:CNAME
docs.example.com`,
        choices: [
          c("Two problems: the custom domain is gone from Settings (the CNAME file is ignored in Actions mode) and DNS points at a wrong IP. Re-add the domain in Settings, then fix the record to CNAME docs → acme.github.io", "שתי בעיות: הדומיין נעלם מההגדרות (במצב Actions מתעלמים מקובץ ה-CNAME), וה-DNS מצביע על IP שגוי. מוסיפים מחדש את הדומיין ב-Settings, ואז מתקנים את הרשומה ל-CNAME שמצביע על acme.github.io", "s3", 20,
            "Exactly. Domain claim first, DNS second: the safe order that avoids a takeover window.",
            "בדיוק. קודם תופסים את הדומיין, ואחר כך DNS: הסדר הבטוח שמונע חלון של השתלטות."),
          c("Just fix the DNS record to CNAME acme.github.io; the CNAME file in the repo already has the domain", "רק לתקן את רשומת ה-DNS ל-CNAME acme.github.io, כי בקובץ ה-CNAME ב-repo כבר יש את הדומיין", "s2b", -10,
            "In Actions mode the CNAME file is ignored. DNS would point at GitHub with no repo claiming the name: a 404 and a takeover window.",
            "במצב Actions מתעלמים מקובץ ה-CNAME. ה-DNS יצביע על GitHub בלי שאף repo תופס את השם: 404 וחלון להשתלטות."),
          c("Add a wildcard *.example.com CNAME to acme.github.io so every docs subdomain works", "להוסיף CNAME של wildcard *.example.com ל-acme.github.io כדי שכל תת-דומיין של התיעוד יעבוד", "lose", -25,
            "GitHub explicitly warns wildcard records are an immediate takeover risk, even on a verified domain.",
            "GitHub מזהירים במפורש שרשומות wildcard הן סיכון השתלטות מיידי, גם בדומיין מאומת.")
        ]
      },
      s2b: {
        text: T("DNS now points at GitHub, but every request returns GitHub's 404 'There isn't a GitHub Pages site here.' The name is pointing at Pages with nothing claiming it: anyone could add docs.example.com to their own repo right now.",
                "ה-DNS מצביע עכשיו על GitHub, אבל כל בקשה מחזירה את ה-404 של GitHub 'There isn't a GitHub Pages site here.' השם מצביע על Pages ואף אחד לא תופס אותו: כל אחד יכול להוסיף עכשיו את docs.example.com ל-repo שלו."),
        choices: [
          c("Add docs.example.com under Settings → Pages → Custom domain immediately, and verify example.com at the org level", "להוסיף מיד את docs.example.com תחת Settings ← Pages ← Custom domain, ולאמת את example.com ברמת הארגון", "s3", 5,
            "Closed the window. Verification makes sure only your org's repos can ever claim it.",
            "סגרת את החלון. האימות מבטיח שרק repos של הארגון שלך יוכלו לתפוס אותו.")
        ]
      },
      s3: {
        text: T("Domain saved in Settings, DNS fixed to a CNAME with TTL 300. dig now shows the chain to acme.github.io. But browsers still show the *.github.io certificate, and the Enforce HTTPS checkbox is greyed out.",
                "הדומיין נשמר בהגדרות, וה-DNS תוקן ל-CNAME עם TTL של 300. ה-dig מראה עכשיו את השרשרת ל-acme.github.io. אבל הדפדפנים עדיין מציגים את התעודה של *.github.io, והתיבה של Enforce HTTPS אפורה."),
        data: `$ dig docs.example.com +noall +answer
docs.example.com.    300   IN  CNAME  acme.github.io.
acme.github.io.      3600  IN  A      185.199.110.153
$ dig example.com CAA +short
0 issue "digicert.com"
$ openssl s_client -connect docs.example.com:443 -servername docs.example.com </dev/null 2>/dev/null | openssl x509 -noout -subject
subject=CN = *.github.io`,
        choices: [
          c("The new zone has a CAA record that only allows digicert.com, so Let's Encrypt can't issue. Add a CAA for letsencrypt.org, then remove and re-add the custom domain to restart provisioning", "ב-zone החדש יש רשומת CAA שמרשה רק את digicert.com, אז Let's Encrypt לא יכול להנפיק. מוסיפים CAA ל-letsencrypt.org, ואז מסירים ומוסיפים את הדומיין מחדש כדי להתחיל את ההנפקה מחדש", "s4", 20,
            "Sharp. The old provider didn't have that CAA; the zone import brought a new constraint. Now provisioning can complete.",
            "חד. אצל הספק הקודם לא הייתה רשומת CAA כזו, וייבוא ה-zone הביא אילוץ חדש. עכשיו ההנפקה יכולה להסתיים."),
          c("Upload a certificate you buy from a CA to GitHub Pages", "להעלות ל-GitHub Pages תעודה שקונים מ-CA", "s3b", -10,
            "GitHub Pages doesn't accept uploaded certificates; it only provisions Let's Encrypt certificates itself.",
            "GitHub Pages לא מקבל תעודות שמעלים. הוא רק מנפיק בעצמו תעודות של Let's Encrypt."),
          c("Just wait 24 hours, it always fixes itself", "פשוט לחכות 24 שעות, זה תמיד מסתדר לבד", "s3b", -5,
            "Waiting is right when nothing blocks issuance, but here the CAA record blocks it forever.",
            "לחכות זה נכון כששום דבר לא חוסם את ההנפקה, אבל כאן רשומת ה-CAA חוסמת אותה לתמיד.")
        ]
      },
      s3b: {
        text: T("Nothing changes. Looking closer, you notice the CAA record in the new zone.", "שום דבר לא משתנה. כשאתה מסתכל מקרוב, אתה שם לב לרשומת ה-CAA ב-zone החדש."),
        choices: [
          c("Allow letsencrypt.org in CAA and re-add the domain to restart provisioning", "להרשות את letsencrypt.org ב-CAA ולהוסיף את הדומיין מחדש כדי להתחיל את ההנפקה מחדש", "s4", 5,
            "Found it, a little later than needed.", "מצאת את זה, קצת יותר מאוחר ממה שצריך.")
        ]
      },
      s4: {
        text: T("Twenty minutes later the certificate is issued and you tick Enforce HTTPS. The home page works. But the uptime check on /guides/install is still red, and support says shared links to guides break. The new Vite build uses the History API router (clean URLs) instead of the old Jekyll-generated pages.",
                "עשרים דקות אחר כך התעודה מונפקת ואתה מסמן Enforce HTTPS. דף הבית עובד. אבל ה-uptime check על /guides/install עדיין אדום, והתמיכה אומרת שלינקים ששותפו למדריכים נשברים. ה-build החדש של Vite משתמש ב-router של History API (כתובות נקיות) במקום הדפים שה-Jekyll הישן ייצר."),
        data: `$ curl -s -o /dev/null -w '%{http_code}\\n' https://docs.example.com/
200
$ curl -s -o /dev/null -w '%{http_code}\\n' https://docs.example.com/guides/install
404
$ ls dist/
assets/  index.html`,
        choices: [
          c("Prerender each guide route to its own HTML file in the build (dist/guides/install/index.html), so every deep link is a real file with a 200", "לעשות prerender לכל route של מדריך לקובץ HTML משלו ב-build (dist/guides/install/index.html), כך שכל deep link הוא קובץ אמיתי עם 200", "win", 20,
            "Best fix on GitHub Pages for docs: real files, real 200s, crawlable, monitors happy. (Hash routing would also work, but changes every shared URL.)",
            "הפתרון הכי טוב לתיעוד ב-GitHub Pages: קבצים אמיתיים, 200 אמיתי, נגיש ל-crawlers, והניטור מרוצה. (גם hash routing היה עובד, אבל הוא משנה כל URL ששותף.)"),
          c("Copy index.html to 404.html in the build", "להעתיק את index.html ל-404.html ב-build", "win", 8,
            "Users see the page again, but every guide now answers HTTP 404: the uptime check stays red and search engines drop the pages. A stop-gap, not the fix.",
            "המשתמשים שוב רואים את הדף, אבל כל מדריך עונה עכשיו HTTP 404: ה-uptime check נשאר אדום ומנועי החיפוש מורידים את הדפים. פתרון זמני, לא התיקון."),
          c("Add a _redirects file with /* /index.html 200", "להוסיף קובץ _redirects עם /* /index.html 200", "s4b", -10,
            "That's Netlify/Cloudflare syntax. GitHub Pages has no redirect or rewrite config; the file is just served as text.",
            "זה תחביר של Netlify ושל Cloudflare. ל-GitHub Pages אין הגדרות של redirect או rewrite, והקובץ פשוט מוגש כטקסט.")
        ]
      },
      s4b: {
        text: T("Deep links still 404, and now /_redirects is publicly downloadable. GitHub Pages ignores it.", "Deep links עדיין מחזירים 404, ועכשיו אפשר להוריד את /_redirects באופן ציבורי. GitHub Pages מתעלם ממנו."),
        choices: [
          c("Prerender the guide routes to real HTML files", "לעשות prerender ל-routes של המדריכים לקבצי HTML אמיתיים", "win", 5,
            "Right fix, after a detour.", "התיקון הנכון, אחרי עיקוף."),
          c("Give up and move the zone back to the old DNS provider", "לוותר ולהחזיר את ה-zone לספק ה-DNS הישן", "lose", -15,
            "DNS is already fixed; the deep-link problem is routing in the new build. Moving the zone back re-opens the certificate problem.",
            "ה-DNS כבר תוקן. בעיית ה-deep links היא routing ב-build החדש. החזרת ה-zone פותחת מחדש את בעיית התעודה.")
        ]
      },
      win: {
        text: T("Resolved. Root causes: (1) switching to Actions dropped the custom domain because the CNAME file is ignored in that mode; (2) the zone import carried a wrong A record and a CAA that blocked Let's Encrypt; (3) the new SPA router had no files for deep links on a host without rewrites. Follow-ups: verify example.com at the org level, add a deploy smoke test (home, a deep link, certificate subject), keep DNS in Terraform with the Pages records reviewed, and add 'Pages custom domain + CAA' to the migration checklist.",
                "נפתר. סיבות השורש: (1) המעבר ל-Actions הפיל את הדומיין, כי במצב הזה מתעלמים מקובץ ה-CNAME. (2) ייבוא ה-zone הביא רשומת A שגויה ו-CAA שחסמה את Let's Encrypt. (3) ל-router החדש של ה-SPA לא היו קבצים ל-deep links, על host בלי rewrites. המשך: לאמת את example.com ברמת הארגון, להוסיף smoke test ל-deploy (דף הבית, deep link, ה-subject של התעודה), לנהל את ה-DNS ב-Terraform עם review לרשומות של Pages, ולהוסיף 'דומיין של Pages ו-CAA' ל-checklist של מיגרציות."),
        end: "win"
      },
      lose: {
        text: T("Incident made worse. Either users were taught to ignore certificate warnings, or a wildcard record opened every subdomain to takeover, or a working fix was rolled back. Lessons: measure each layer (DNS, domain claim, certificate, routing), claim the domain before pointing DNS, never use wildcards toward a shared host, and fix SPA deep links with real files or hash routing.",
                "התקלה החמירה. או שלימדת משתמשים להתעלם מאזהרות תעודה, או שרשומת wildcard פתחה כל תת-דומיין להשתלטות, או שתיקון שעבד הוחזר אחורה. הלקחים: מודדים כל שכבה (DNS, תפיסת הדומיין, תעודה, routing), תופסים את הדומיין לפני שמפנים DNS, אף פעם לא wildcard ל-host משותף, ומתקנים deep links של SPA עם קבצים אמיתיים או hash routing."),
        end: "lose"
      }
    },
    lessons: ["gh-pages-deep", "static-site-hosting"]
  });
})();
