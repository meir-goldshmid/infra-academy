/* Static-hosting config translator: one goal (SPA fallback, redirects, headers, cache, proxy, 404, clean URLs,
   password-protected previews) written for GitHub Pages, Cloudflare, Netlify, Vercel, Azure SWA, Firebase and
   S3 + CloudFront; the traps of each host; and a short quiz that picks a host. As of late 2026. */
(function () {
  "use strict";
  const I = window.INFRA;
  I.sims = I.sims || {};
  const esc = (s) => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const T = (H) => (en, he) => H.lang === "he" ? he : en;
  const B = (en, he) => ({ en, he });

  // ---------------------------------------------------------------- hosts
  const HOSTS = {
    gh: { name: "GitHub Pages", icon: "🐙", lesson: "gh-pages-deep" },
    cf: { name: "Cloudflare (Pages / Workers)", icon: "🟠", lesson: "cloudflare-pages-deep" },
    netlify: { name: "Netlify", icon: "🟢", lesson: "netlify-deep" },
    vercel: { name: "Vercel", icon: "▲", lesson: "vercel-deep" },
    swa: { name: "Azure Static Web Apps", icon: "🔷", lesson: "azure-static-web-apps-deep" },
    firebase: { name: "Firebase Hosting", icon: "🔥", lesson: "firebase-hosting-deep" },
    aws: { name: "S3 + CloudFront", icon: "🟧", lesson: "s3-cloudfront-static-site" }
  };
  const HOST_IDS = Object.keys(HOSTS);

  const STATUS = {
    yes: { ic: "✅", l: B("Built in", "מובנה") },
    part: { ic: "🟡", l: B("Partly / with extra work", "חלקית או עם עבודה נוספת") },
    no: { ic: "❌", l: B("Not possible here: workaround", "לא אפשרי כאן: עקיפה") }
  };

  // C(status, [[file, code], ...], noteEn, noteHe, verify?)
  const C = (s, snips, en, he, verify) => ({ s, snips, note: B(en, he), verify: !!verify });

  // ---------------------------------------------------------------- goals
  const GOALS = [
    { id: "spa", icon: "🧭", name: B("SPA fallback to /index.html", "הגשת index.html לכל נתיב (SPA fallback)"),
      what: B("A deep link like /settings/billing has no file. The host must answer with /index.html and status 200 so the client-side router can take over, while real missing assets still return 404.",
        "ל-deep link כמו /settings/billing אין קובץ. ה-host צריך להחזיר את /index.html עם סטטוס 200 כדי שה-router בצד הלקוח ימשיך משם, ושקבצים שבאמת חסרים עדיין יחזירו 404."),
      cells: {
        gh: C("no", [["build step (no config file exists)", `# GitHub Pages has no rewrites. Two ways out:
# 1) hash routing: https://example.com/#/settings/billing
#    the server only ever sees "/", works on any host and file://
# 2) the 404.html trick, in the build:
cp dist/index.html dist/404.html

$ curl -s -o /dev/null -w '%{http_code}\\n' https://example.com/settings/billing
404     # the page renders, but the status is an error`]],
          "The 404.html trick renders the app, but every deep link answers 404: crawlers, link checkers and uptime monitors see an error. Hash routing is the honest fix on Pages.",
          "הטריק של 404.html מציג את האפליקציה, אבל כל deep link מחזיר 404: סורקים, בודקי קישורים ומוניטורים רואים שגיאה. Hash routing הוא הפתרון הנקי ב-GitHub Pages."),
        cf: C("yes", [["Pages: nothing to write", `# Cloudflare Pages: SPA fallback is AUTOMATIC
# when the output has NO top-level 404.html:
#   unknown path  ->  /index.html, status 200
# so: do not ship dist/404.html for a SPA`],
          ["wrangler.jsonc (Workers static assets)", `{
  "name": "my-site",
  "compatibility_date": "2026-12-01",
  "assets": {
    "directory": "./dist",
    "not_found_handling": "single-page-application"
  }
}`]],
          "On Pages, adding a root 404.html switches the automatic fallback off and every deep link 404s. On Workers it is one explicit setting.",
          "ב-Pages, הוספה של 404.html בשורש מכבה את ה-fallback האוטומטי, וכל deep link מחזיר 404. ב-Workers זו הגדרה מפורשת אחת."),
        netlify: C("yes", [["_redirects (in the publish dir)", `# keep it the LAST line
/*    /index.html    200`],
          ["netlify.toml", `[[redirects]]
  from   = "/*"
  to     = "/index.html"
  status = 200`]],
          "Safe for assets: a real file shadows the rule, so /assets/app.js is still served. The file must end up in the publish folder (put it in public/ with Vite).",
          "בטוח ל-assets: קובץ שקיים באמת גובר על החוק, אז /assets/app.js עדיין מוגש. הקובץ חייב להגיע לתיקיית ה-publish (עם Vite שים אותו ב-public/)."),
        vercel: C("yes", [["vercel.json", `{
  "$schema": "https://openapi.vercel.sh/vercel.json",
  "rewrites": [
    { "source": "/(.*)", "destination": "/index.html" }
  ]
}`]],
          "The filesystem is checked before rewrites, so assets win. Only for plain SPAs (Vite, CRA): in Next.js, routing belongs in next.config.js.",
          "מערכת הקבצים נבדקת לפני ה-rewrites, אז ה-assets מנצחים. מתאים רק ל-SPA פשוט (Vite, CRA). ב-Next.js הניתוב שייך ל-next.config.js."),
        swa: C("yes", [["staticwebapp.config.json", `{
  "navigationFallback": {
    "rewrite": "/index.html",
    "exclude": ["/assets/*", "/*.{png,jpg,svg,ico,json}"]
  }
}`]],
          "Excluded paths return a real 404 when the file is missing, which is what you want for chunks. Route rules are not applied to requests answered by the fallback.",
          "נתיבים ב-exclude מחזירים 404 אמיתי כשהקובץ חסר, וזה בדיוק מה שרוצים ל-chunks. חוקי ה-routes לא חלים על בקשות שה-fallback עונה עליהן."),
        firebase: C("yes", [["firebase.json", `{
  "hosting": {
    "public": "dist",
    "ignore": ["firebase.json", "**/.*", "**/node_modules/**"],
    "rewrites": [
      { "source": "**", "destination": "/index.html" }
    ]
  }
}`]],
          "Exact-match static files are served before rewrites, so assets are safe. Put more specific rewrites (like /api/**) above the ** catch-all.",
          "קבצים סטטיים בהתאמה מדויקת מוגשים לפני ה-rewrites, אז ה-assets בטוחים. rewrites ספציפיים יותר (כמו /api/**) צריכים לבוא לפני ה-catch-all של **."),
        aws: C("part", [["spa-rewrite.js (CloudFront Function, viewer-request)", `// runtime cloudfront-js-2.0
function handler(event) {
  var req = event.request;
  if (req.uri.startsWith('/api/')) return req;        // other behaviors untouched
  if (!req.uri.includes('.')) req.uri = '/index.html'; // no file extension = a route
  return req;
}`],
          ["main.tf", `resource "aws_cloudfront_function" "rewrite" {
  name    = "spa-rewrite"
  runtime = "cloudfront-js-2.0"
  publish = true
  code    = file("\${path.module}/spa-rewrite.js")
}

# in aws_cloudfront_distribution, default_cache_behavior:
function_association {
  event_type   = "viewer-request"
  function_arn = aws_cloudfront_function.rewrite.arn
}`]],
          "default_root_object covers only /. Avoid the 'map 403/404 to /index.html' error pages: they are distribution-wide and turn missing chunks and API errors into 200 HTML.",
          "default_root_object מכסה רק את /. עדיף לא למפות שגיאות 403/404 לנתיב /index.html: המיפוי חל על כל ה-distribution, והופך chunks חסרים ושגיאות API ל-HTML עם 200.")
      } },

    { id: "redirect", icon: "↪️", name: B("301 redirect: old path to new", "הפניית 301 מנתיב ישן לחדש"),
      what: B("/old-pricing moved to /pricing for good. A permanent redirect keeps bookmarks and search ranking.",
        "הדף /old-pricing עבר לתמיד לכתובת /pricing. הפניה קבועה שומרת על סימניות ועל הדירוג בחיפוש."),
      cells: {
        gh: C("no", [["old-pricing/index.html (a placeholder page)", `<!doctype html>
<meta charset="utf-8">
<title>Moved</title>
<link rel="canonical" href="https://example.com/pricing">
<meta http-equiv="refresh" content="0; url=/pricing">
<a href="/pricing">This page moved to /pricing</a>`]],
          "No server-side redirects. A meta refresh page answers 200, not 301; the canonical link helps search engines. Jekyll sites can generate these pages with the jekyll-redirect-from plugin.",
          "אין redirects בצד השרת. דף עם meta refresh מחזיר 200, לא 301; ה-canonical עוזר למנועי חיפוש. באתרי Jekyll אפשר לייצר דפים כאלה עם הפלאגין jekyll-redirect-from."),
        cf: C("yes", [["_redirects (in the output dir)", `# source         destination              status
/old-pricing     /pricing                  301
/blog/*          /posts/:splat             301
/products/:id    /p/:id                    308`]],
          "The default status is 302, so write 301 or 308. First match wins; limit 2,000 static + 100 dynamic rules (use Bulk Redirects above that). Same file and syntax on Workers static assets.",
          "סטטוס ברירת המחדל הוא 302, אז כתוב 301 או 308. ההתאמה הראשונה מנצחת; המגבלה היא 2,000 חוקים סטטיים ו-100 דינמיים (מעבר לזה Bulk Redirects). אותו קובץ ואותו תחביר גם ב-Workers static assets."),
        netlify: C("yes", [["_redirects", `/old-pricing        /pricing          301
/blog/:year/:slug   /posts/:slug      301
/docs/*             /guide/:splat     301`],
          ["netlify.toml", `[[redirects]]
  from   = "/old-pricing"
  to     = "/pricing"
  status = 301`]],
          "Default status is 301. If a file still exists at /old-pricing, it shadows the rule and nothing happens: delete the file or force it with 301!.",
          "סטטוס ברירת המחדל הוא 301. אם עדיין קיים קובץ בנתיב /old-pricing, הוא גובר על החוק ושום דבר לא קורה: מחק את הקובץ או הכרח את החוק עם 301!."),
        vercel: C("yes", [["vercel.json", `{
  "redirects": [
    { "source": "/old-pricing", "destination": "/pricing", "permanent": true },
    { "source": "/blog/:slug",  "destination": "/posts/:slug", "statusCode": 301 }
  ]
}`]],
          "permanent: true sends 308 (false sends 307), the method-preserving codes. Use statusCode when a tool insists on exactly 301.",
          "permanent: true שולח 308 (ו-false שולח 307), הקודים ששומרים על ה-method. השתמש ב-statusCode כשכלי מסוים מתעקש על 301 בדיוק."),
        swa: C("yes", [["staticwebapp.config.json", `{
  "routes": [
    { "route": "/old-pricing", "redirect": "/pricing", "statusCode": 301 }
  ]
}`]],
          "Without statusCode a redirect is 302. Routes are evaluated in order, the first match wins, and wildcards are allowed only at the end.",
          "בלי statusCode ה-redirect הוא 302. ה-routes נבדקים לפי הסדר, ההתאמה הראשונה מנצחת, ו-wildcard מותר רק בסוף.", true),
        firebase: C("yes", [["firebase.json", `{
  "hosting": {
    "redirects": [
      { "source": "/old-pricing", "destination": "/pricing", "type": 301 },
      { "source": "/blog/:slug",  "destination": "/posts/:slug", "type": 301 }
    ]
  }
}`]],
          "Redirects are checked before static files, so they win even if the old file is still deployed. Within the list, the first matching rule wins.",
          "ה-redirects נבדקים לפני הקבצים הסטטיים, אז הם מנצחים גם אם הקובץ הישן עדיין קיים. בתוך הרשימה, החוק הראשון שמתאים מנצח."),
        aws: C("part", [["redirects.js (CloudFront Function, viewer-request)", `// runtime cloudfront-js-2.0
var MOVED = {
  '/old-pricing': '/pricing',
  '/docs': '/docs/getting-started'
};
function handler(event) {
  var req = event.request, to = MOVED[req.uri];
  if (to) {
    return { statusCode: 301, statusDescription: 'Moved Permanently',
             headers: { location: { value: to } } };
  }
  return req;
}`]],
          "A behavior takes one viewer-request function, so merge this with the SPA rewrite and the www redirect. For hundreds of redirects, keep the map in a CloudFront KeyValueStore.",
          "לכל behavior יש פונקציית viewer-request אחת, אז מאחדים את זה עם ה-rewrite של ה-SPA ועם ה-redirect של www. למאות redirects שומרים את המפה ב-CloudFront KeyValueStore.")
      } },

    { id: "www", icon: "🌐", name: B("Redirect www to the apex domain", "הפניה מ-www לדומיין ה-apex"),
      what: B("One canonical host: www.example.com/any/path answers 301 to https://example.com/any/path.",
        "Host קנוני אחד: www.example.com/any/path מחזיר 301 אל https://example.com/any/path."),
      cells: {
        gh: C("yes", [["DNS + Settings > Pages > Custom domain", `# Settings > Pages > Custom domain: example.com  (+ Enforce HTTPS)
example.com.      A      185.199.108.153
example.com.      A      185.199.109.153
example.com.      A      185.199.110.153
example.com.      A      185.199.111.153
www.example.com.  CNAME  my-user.github.io.
# with both records in place, GitHub redirects www -> apex itself`]],
          "Automatic once both records exist. Verify the domain for your account or org first, and never point a wildcard record at Pages.",
          "אוטומטי ברגע ששתי הרשומות קיימות. קודם אמת את הדומיין לחשבון או לארגון, ואף פעם אל תפנה רשומת wildcard ל-GitHub Pages."),
        cf: C("part", [["Rules > Redirect Rules (zone on Cloudflare)", `# Template: "Redirect from WWW to root"
When incoming requests match:
  (http.host eq "www.example.com")
Then: Dynamic redirect
  URL:    concat("https://example.com", http.request.uri.path)
  Status: 301, preserve query string
# www needs a PROXIED DNS record (orange cloud) or the rule never runs`]],
          "_redirects can't match on the host (no domain-level redirects), so this lives in the zone, not in the deploy. Bulk Redirects is the other option.",
          "ב-_redirects אי אפשר להתאים לפי host (אין redirects ברמת דומיין), אז זה יושב ב-zone ולא ב-deploy. האפשרות השנייה היא Bulk Redirects."),
        netlify: C("yes", [["Domain management (primary domain)", `# Domain management: primary domain = example.com, alias = www.example.com
# Netlify redirects the alias to the primary domain automatically.`],
          ["_redirects (explicit form)", `https://www.example.com/*   https://example.com/:splat   301!`]],
          "Usually nothing to write: set the primary domain. The explicit rule needs ! because a file exists for most paths.",
          "בדרך כלל אין מה לכתוב: מגדירים primary domain. החוק המפורש צריך ! כי לרוב הנתיבים יש קובץ."),
        vercel: C("yes", [["Project > Settings > Domains", `# add example.com and www.example.com
# www.example.com -> "Redirect to example.com" (choose 301 or 308)`],
          ["vercel.json (host-based, if you need it in code)", `{
  "redirects": [
    {
      "source": "/:path(.*)",
      "has": [{ "type": "host", "value": "www.example.com" }],
      "destination": "https://example.com/:path",
      "permanent": true
    }
  ]
}`]],
          "The Domains setting is the usual way and covers every path. The has/host rule works too, but then two places define the canonical host.",
          "הגדרת ה-Domains היא הדרך הרגילה והיא מכסה כל נתיב. גם חוק עם has ו-host עובד, אבל אז שני מקומות מגדירים את ה-host הקנוני."),
        swa: C("yes", [["Portal > Custom domains > Set default", `# add example.com and www.example.com as custom domains, then:
az staticwebapp hostname list -n swa-site -g rg-site -o table
# Portal: Custom domains > example.com > "Set default"
# requests to the other domains now redirect to example.com`]],
          "Only one custom domain can be the default. The apex needs an ALIAS-type record (Azure DNS alias, or your provider's flattening) plus TXT validation.",
          "רק דומיין אחד יכול להיות ברירת המחדל. ה-apex צריך רשומה מסוג ALIAS (alias של Azure DNS או flattening אצל הספק שלך) ואימות TXT.", true),
        firebase: C("yes", [["Console > Hosting > Add custom domain", `# Add custom domain: www.example.com
#   [x] Redirect www.example.com to an existing website
#       -> example.com
# firebase.json can't match on host: redirects are path-only`]],
          "Done in the console when you connect the domain. Certificates for both names are provisioned automatically.",
          "נעשה בקונסול כשמחברים את הדומיין. תעודות לשני השמות מונפקות אוטומטית.", true),
        aws: C("part", [["www.js (CloudFront Function, viewer-request)", `// runtime cloudfront-js-2.0
function handler(event) {
  var req = event.request;
  var host = req.headers.host.value;
  if (host.startsWith('www.')) {
    return { statusCode: 301, statusDescription: 'Moved Permanently',
             headers: { location: { value: 'https://' + host.slice(4) + req.uri } } };
  }
  return req;
}
// both names must be in the distribution's aliases and the ACM cert (us-east-1)`]],
          "This drops the query string; append it from req.querystring if you need it. Route 53 alias records (A and AAAA) for both names point at the distribution.",
          "הקוד הזה מוריד את ה-query string; אם צריך, הוסף אותו מ-req.querystring. רשומות alias ב-Route 53 (A ו-AAAA) לשני השמות מצביעות על ה-distribution.")
      } },

    { id: "headers", icon: "🛡️", name: B("Security headers (HSTS, CSP, nosniff, frame-ancestors)", "הוספת security headers (כמו HSTS, CSP, nosniff ו-frame-ancestors)"),
      what: B("Send Strict-Transport-Security, Content-Security-Policy with frame-ancestors, X-Content-Type-Options and Referrer-Policy on every page.",
        "לשלוח Strict-Transport-Security, Content-Security-Policy עם frame-ancestors, X-Content-Type-Options ו-Referrer-Policy בכל דף."),
      cells: {
        gh: C("no", [["index.html (partial: meta tag)", `<!-- the only lever on GitHub Pages: a CSP meta tag -->
<meta http-equiv="Content-Security-Policy"
      content="default-src 'self'; img-src 'self' data:">
<!-- frame-ancestors, HSTS, nosniff and Referrer-Policy headers
     can't be set from a meta tag that browsers honor -->`]],
          "Pages has no config for response headers. For a pentest finding (HSTS, frame-ancestors), put Cloudflare in front (Transform Rules / response header modification) or move hosts.",
          "ל-GitHub Pages אין הגדרה ל-response headers. בשביל ממצא של pentest (HSTS, frame-ancestors) שים את Cloudflare לפניו (Transform Rules לשינוי response headers) או עבור host."),
        cf: C("yes", [["_headers (in the output dir)", `/*
  Strict-Transport-Security: max-age=31536000; includeSubDomains
  Content-Security-Policy: default-src 'self'; img-src 'self' data:; frame-ancestors 'none'
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin`]],
          "Applies to static responses only: Pages Functions and Worker responses must set their own headers in code. Same file on Workers static assets.",
          "חל רק על תשובות סטטיות: Pages Functions ותשובות של Worker צריכים לקבוע headers בקוד. אותו קובץ גם ב-Workers static assets."),
        netlify: C("yes", [["_headers", `/*
  Strict-Transport-Security: max-age=31536000; includeSubDomains
  Content-Security-Policy: default-src 'self'; frame-ancestors 'none'
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin`],
          ["netlify.toml", `[[headers]]
  for = "/*"
  [headers.values]
    Strict-Transport-Security = "max-age=31536000; includeSubDomains"
    Content-Security-Policy = "default-src 'self'; frame-ancestors 'none'"
    X-Content-Type-Options = "nosniff"
    Referrer-Policy = "strict-origin-when-cross-origin"`]],
          "Pick one place (file or toml) so reviewers see one truth. Functions set their own headers on the Response.",
          "בחר מקום אחד (קובץ או toml) כדי שמי שעושה review יראה אמת אחת. Functions קובעות headers משלהן על ה-Response."),
        vercel: C("yes", [["vercel.json", `{
  "headers": [
    {
      "source": "/(.*)",
      "headers": [
        { "key": "Strict-Transport-Security", "value": "max-age=31536000; includeSubDomains" },
        { "key": "Content-Security-Policy", "value": "default-src 'self'; frame-ancestors 'none'" },
        { "key": "X-Content-Type-Options", "value": "nosniff" },
        { "key": "Referrer-Policy", "value": "strict-origin-when-cross-origin" }
      ]
    }
  ]
}`]],
          "Headers are applied before the filesystem and rewrites, so they also reach rewritten SPA routes. In Next.js you can set them in next.config.js instead.",
          "ה-headers מוחלים לפני מערכת הקבצים וה-rewrites, אז הם מגיעים גם לנתיבים של ה-SPA שעברו rewrite. ב-Next.js אפשר לקבוע אותם ב-next.config.js במקום."),
        swa: C("yes", [["staticwebapp.config.json", `{
  "globalHeaders": {
    "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
    "Content-Security-Policy": "default-src 'self'; frame-ancestors 'none'",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "strict-origin-when-cross-origin"
  }
}`]],
          "globalHeaders don't touch API responses: the Functions must send their own. A route's headers override a global header with the same name.",
          "globalHeaders לא נוגעים בתשובות של ה-API: ה-Functions צריכות לשלוח headers משלהן. headers של route דורסים header גלובלי עם אותו שם."),
        firebase: C("yes", [["firebase.json", `{
  "hosting": {
    "headers": [
      {
        "source": "**",
        "headers": [
          { "key": "Strict-Transport-Security", "value": "max-age=31536000; includeSubDomains" },
          { "key": "Content-Security-Policy", "value": "default-src 'self'; frame-ancestors 'none'" },
          { "key": "X-Content-Type-Options", "value": "nosniff" },
          { "key": "Referrer-Policy", "value": "strict-origin-when-cross-origin" }
        ]
      }
    ]
  }
}`]],
          "source is a glob (** and extglob like **/*.@(js|css)), not a regex. Check with curl -sI that rewritten routes get the headers too.",
          "source הוא glob (** ו-extglob כמו **/*.@(js|css)), לא regex. בדוק עם curl -sI שגם נתיבים שעברו rewrite מקבלים את ה-headers."),
        aws: C("yes", [["main.tf (response headers policy)", `resource "aws_cloudfront_response_headers_policy" "sec" {
  name = "site-security"
  security_headers_config {
    strict_transport_security {
      access_control_max_age_sec = 63072000
      include_subdomains         = true
      override                   = true
    }
    content_security_policy {
      content_security_policy = "default-src 'self'; frame-ancestors 'none'"
      override                = true
    }
    content_type_options {
      override = true
    }
    referrer_policy {
      referrer_policy = "strict-origin-when-cross-origin"
      override        = true
    }
  }
}
# default_cache_behavior { response_headers_policy_id = aws_cloudfront_response_headers_policy.sec.id }`]],
          "Managed-SecurityHeadersPolicy covers HSTS, nosniff, X-Frame-Options and Referrer-Policy but no CSP; CSP is site-specific, so you write your own policy.",
          "Managed-SecurityHeadersPolicy מכסה HSTS, nosniff, X-Frame-Options ו-Referrer-Policy, אבל לא CSP. ה-CSP ספציפי לכל אתר, אז כותבים policy משלך.")
      } },

    { id: "cache", icon: "⚡", name: B("Long cache for /assets/*, no-cache for HTML", "שמירה ארוכה ב-cache ל-assets, ובלי cache ל-HTML"),
      what: B("Hashed files (app.3f9a1c.js) never change: cache them for a year. HTML must be revalidated on every visit so a deploy shows up at once.",
        "קבצים עם hash (app.3f9a1c.js) לא משתנים אף פעם: שומרים אותם ב-cache לשנה. את ה-HTML צריך לאמת מחדש בכל ביקור, כדי ש-deploy יופיע מיד."),
      cells: {
        gh: C("no", [["(nothing to configure)", `# GitHub Pages sends a fixed value on every file:
$ curl -sI https://example.com/assets/app.3f9a1c.js | grep -i cache-control
cache-control: max-age=600
# hashed names still prevent broken pages, they just can't be cached for a year`]],
          "Fixed at 10 minutes (observed, not a setting). For long caching put Cloudflare in front with a Cache Rule for /assets/*, or move hosts.",
          "קבוע על 10 דקות (נצפה בפועל, לא הגדרה). בשביל cache ארוך שים את Cloudflare לפניו עם Cache Rule לנתיב /assets/*, או עבור host."),
        cf: C("yes", [["_headers", `/assets/*
  Cache-Control: public, max-age=31536000, immutable

# HTML needs nothing: the default on static assets is
#   Cache-Control: public, max-age=0, must-revalidate  (+ ETag, cheap 304s)`]],
          "Every matching _headers rule applies and duplicate headers are joined with a comma. A second Cache-Control on /* gives conflicting directives: use '! Cache-Control' in the narrower rule, placed after the broad one.",
          "כל חוק ב-_headers שמתאים מוחל, ו-headers כפולים מתחברים עם פסיק. Cache-Control נוסף על /* ייתן הוראות סותרות: השתמש ב-'! Cache-Control' בחוק הצר, שבא אחרי הרחב."),
        netlify: C("yes", [["_headers", `/assets/*
  Cache-Control: public, max-age=31536000, immutable

# HTML: Netlify's default is public, max-age=0, must-revalidate,
# and its CDN is purged on every deploy`]],
          "Only give a year-long cache to files whose name changes with their content. A logo.png with a fixed name and immutable is stuck in browsers for a year.",
          "Cache לשנה רק לקבצים שהשם שלהם משתנה עם התוכן. logo.png עם שם קבוע ו-immutable נתקע בדפדפנים לשנה."),
        vercel: C("yes", [["vercel.json", `{
  "headers": [
    {
      "source": "/assets/(.*)",
      "headers": [
        { "key": "Cache-Control", "value": "public, max-age=31536000, immutable" }
      ]
    }
  ]
}`]],
          "HTML already defaults to public, max-age=0, must-revalidate. Next.js serves /_next/static/* as immutable by itself; this rule is for Vite-style /assets/.",
          "ל-HTML כבר יש ברירת מחדל של public, max-age=0, must-revalidate. Next.js מגיש את /_next/static/* כ-immutable בעצמו; החוק הזה מיועד לנתיב /assets/ בסגנון Vite."),
        swa: C("yes", [["staticwebapp.config.json", `{
  "globalHeaders": {
    "Cache-Control": "no-cache"
  },
  "routes": [
    { "route": "/assets/*",
      "headers": { "Cache-Control": "public, max-age=31536000, immutable" } }
  ]
}`]],
          "The route header overrides the global one for /assets/*; everything else, including fallback HTML, gets no-cache. Check it with curl -sI after the deploy.",
          "ה-header של ה-route דורס את הגלובלי עבור /assets/*; כל השאר, כולל ה-HTML של ה-fallback, מקבל no-cache. בדוק עם curl -sI אחרי ה-deploy.", true),
        firebase: C("yes", [["firebase.json", `{
  "hosting": {
    "headers": [
      { "source": "/assets/**",
        "headers": [{ "key": "Cache-Control", "value": "public, max-age=31536000, immutable" }] },
      { "source": "**/*.html",
        "headers": [{ "key": "Cache-Control", "value": "no-cache" }] }
    ]
  }
}`]],
          "Firebase purges its CDN on every deploy, but browsers keep whatever max-age you sent. Confirm that routes served through cleanUrls or rewrites get the HTML rule.",
          "Firebase מנקה את ה-CDN שלו בכל deploy, אבל דפדפנים שומרים לפי ה-max-age ששלחת. ודא שגם נתיבים שמוגשים דרך cleanUrls או rewrites מקבלים את החוק של ה-HTML.", true),
        aws: C("yes", [["deploy step (two passes)", `# 1) assets first: hashed names, a year, keep old files (no --delete)
aws s3 sync dist/ s3://example-com-site --exclude "*.html" \\
  --cache-control "public,max-age=31536000,immutable"
# 2) HTML last (the switch): always revalidate
aws s3 sync dist/ s3://example-com-site --exclude "*" --include "*.html" \\
  --cache-control "no-cache" --content-type "text/html; charset=utf-8"
# 3) purge the entry points at the edge
aws cloudfront create-invalidation --distribution-id E1ABCDEF2GHIJ --paths "/index.html" "/"`]],
          "Without --cache-control, S3 sends none and Managed-CachingOptimized keeps index.html at the edge for its 24-hour default. Order matters: assets before HTML.",
          "בלי --cache-control, ה-S3 לא שולח כלום, ו-Managed-CachingOptimized שומר את index.html ב-edge לפי ברירת המחדל של 24 שעות. הסדר חשוב: assets לפני HTML.")
      } },

    { id: "proxy", icon: "🔀", name: B("Proxy /api/* to a backend", "העברת בקשות API ל-backend (proxy)"),
      what: B("The browser calls /api/orders on the same origin (no CORS); the host forwards it to https://api.example.com.",
        "הדפדפן קורא לנתיב /api/orders על אותו origin (בלי CORS), וה-host מעביר את הבקשה ל-https://api.example.com."),
      cells: {
        gh: C("no", [["your frontend code (call the API directly)", `// GitHub Pages can't proxy. Call the API on its own domain
const r = await fetch("https://api.example.com/v1/orders", {
  credentials: "include"
});
// and allow it on the API side:
// Access-Control-Allow-Origin: https://example.com
// Access-Control-Allow-Credentials: true`]],
          "No server code at all. Either the API sends CORS headers for your origin, or a CDN/Worker in front routes /api/* (which means Pages is no longer the only host).",
          "אין שום קוד שרת. או שה-API שולח CORS headers ל-origin שלך, או ש-CDN או Worker מלפנים מנתבים את /api/* (ואז GitHub Pages כבר לא ה-host היחיד)."),
        cf: C("part", [["functions/api/[[path]].js (Pages Functions)", `// _redirects can't proxy to another domain: a 200 rule only rewrites
// to paths on the same site. A Function does the forwarding:
export async function onRequest({ request }) {
  const url = new URL(request.url);
  url.hostname = "api.example.com";   // same path + query
  return fetch(new Request(url, request));
}`],
          ["wrangler.jsonc + src/index.js (Workers static assets)", `{
  "name": "my-site",
  "main": "src/index.js",
  "compatibility_date": "2026-12-01",
  "assets": {
    "directory": "./dist",
    "not_found_handling": "single-page-application",
    "run_worker_first": ["/api/*"]
  }
}
// src/index.js
export default {
  async fetch(request) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith("/api/")) return new Response("Not found", { status: 404 });
    url.hostname = "api.example.com";
    return fetch(new Request(url, request));
  }
};`]],
          "Each API call is now a Function/Worker invocation and counts against the free daily quota; static requests stay free.",
          "כל קריאת API היא עכשיו הפעלה של Function או Worker, והיא נספרת במכסה היומית החינמית; בקשות סטטיות נשארות חינם."),
        netlify: C("yes", [["_redirects", `# 200 to an https:// URL = proxy. Put it ABOVE the SPA fallback
/api/*   https://api.example.com/:splat   200
/*       /index.html                      200`]],
          "Same origin, so no CORS. Netlify streams the answer back; a dedicated Function is only needed when you must add secrets or logic.",
          "אותו origin, אז אין CORS. Netlify מעביר את התשובה בזרימה; Function נפרדת צריך רק כשחייבים להוסיף סודות או לוגיקה."),
        vercel: C("yes", [["vercel.json", `{
  "rewrites": [
    { "source": "/api/:path*", "destination": "https://api.example.com/:path*" },
    { "source": "/(.*)", "destination": "/index.html" }
  ]
}`]],
          "For projects created on or after April 6, 2026, Vercel honors the upstream's Cache-Control: an API that sends max-age by mistake gets cached at the CDN.",
          "בפרויקטים שנוצרו מ-6 באפריל 2026 והלאה, Vercel מכבד את ה-Cache-Control של ה-upstream: API ששולח max-age בטעות נשמר ב-cache של ה-CDN."),
        swa: C("part", [["api/ folder (managed Functions) or a linked backend (Standard)", `# SWA proxies /api/* only to Azure backends, not to any URL:
#   Free:     managed Azure Functions from the api/ folder
#   Standard: link an existing backend
az staticwebapp backends link \\
  --name swa-site --resource-group rg-site \\
  --backend-resource-id /subscriptions/<sub>/resourceGroups/rg-site/providers/Microsoft.Web/sites/func-api \\
  --backend-region westeurope`]],
          "Linked backends: Functions, App Service, Container Apps or API Management. For an API elsewhere, put API Management in front of it or call it directly with CORS.",
          "Backends מקושרים: Functions, App Service, Container Apps או API Management. ל-API שיושב במקום אחר, שים לפניו API Management או קרא לו ישירות עם CORS."),
        firebase: C("part", [["firebase.json", `{
  "hosting": {
    "rewrites": [
      { "source": "/api/**", "run": { "serviceId": "api", "region": "europe-west1" } },
      { "source": "**", "destination": "/index.html" }
    ]
  }
}`]],
          "Rewrites reach Cloud Run services or Cloud Functions (in the same project), not arbitrary URLs. For an external API, run a tiny Cloud Run proxy or use CORS.",
          "Rewrites מגיעים ל-Cloud Run או ל-Cloud Functions (באותו פרויקט), לא לכל URL. ל-API חיצוני הרץ proxy קטן ב-Cloud Run או השתמש ב-CORS."),
        aws: C("yes", [["main.tf (second origin + ordered behavior)", `data "aws_cloudfront_cache_policy" "disabled" { name = "Managed-CachingDisabled" }
data "aws_cloudfront_origin_request_policy" "api" { name = "Managed-AllViewerExceptHostHeader" }

# inside resource "aws_cloudfront_distribution" "site":
origin {
  origin_id   = "api"
  domain_name = "api.example.com"
  custom_origin_config {
    http_port              = 80
    https_port             = 443
    origin_protocol_policy = "https-only"
    origin_ssl_protocols   = ["TLSv1.2"]
  }
}
ordered_cache_behavior {
  path_pattern             = "/api/*"
  target_origin_id         = "api"
  viewer_protocol_policy   = "redirect-to-https"
  allowed_methods          = ["GET", "HEAD", "OPTIONS", "PUT", "POST", "PATCH", "DELETE"]
  cached_methods           = ["GET", "HEAD"]
  cache_policy_id          = data.aws_cloudfront_cache_policy.disabled.id
  origin_request_policy_id = data.aws_cloudfront_origin_request_policy.api.id
}`]],
          "The path is forwarded unchanged: the backend receives /api/orders, not /orders. Distribution-wide custom error pages also rewrite this backend's 403/404.",
          "הנתיב מועבר כמו שהוא: ה-backend מקבל /api/orders ולא /orders. דפי שגיאה מותאמים חלים על כל ה-distribution, ולכן גם על 403/404 של ה-backend הזה.")
      } },

    { id: "notfound", icon: "🚫", name: B("Custom 404 page", "דף 404 מותאם"),
      what: B("A friendly /404.html for paths that really don't exist, sent with status 404 (not 200).",
        "דף /404.html ידידותי לנתיבים שבאמת לא קיימים, שנשלח עם סטטוס 404 (לא 200)."),
      cells: {
        gh: C("yes", [["404.html (at the site root)", `# just ship it at the root of the published folder
dist/404.html
# GitHub Pages serves it with status 404 for any missing path`]],
          "The same file is the SPA trick, so a SPA on Pages can't have both a real 404 page and deep links (use hash routing).",
          "אותו קובץ הוא גם הטריק של ה-SPA, אז SPA ב-GitHub Pages לא יכול לקבל גם דף 404 אמיתי וגם deep links (השתמש ב-hash routing)."),
        cf: C("yes", [["Pages: 404.html", `# Pages: ship dist/404.html; the nearest 404.html up the tree is used
# (this also turns OFF the automatic SPA fallback)`],
          ["wrangler.jsonc (Workers static assets)", `{
  "assets": {
    "directory": "./dist",
    "not_found_handling": "404-page"
  }
}`]],
          "Pick one per site: 404-page or single-page-application. A SPA renders its own not-found view inside the app instead.",
          "בוחרים אחד לכל אתר: 404-page או single-page-application. SPA מציג מסך not-found משלו בתוך האפליקציה."),
        netlify: C("yes", [["404.html (in the publish dir)", `# dist/404.html is served automatically with status 404
# per-section pages, in _redirects:
/docs/*   /docs/404.html   404`]],
          "With a /* /index.html 200 SPA fallback no path is ever missing, so the 404 page never shows: handle not-found in the app.",
          "עם SPA fallback של /* /index.html 200 אף נתיב לא חסר, אז דף ה-404 לא מופיע לעולם: מטפלים ב-not-found בתוך האפליקציה."),
        vercel: C("yes", [["404.html (in the output dir)", `# static output: ship dist/404.html, Vercel serves it with status 404
# Next.js: app/not-found.tsx (App Router) or pages/404.tsx`]],
          "A catch-all /(.*) rewrite to index.html means no 404 ever reaches this page.",
          "Rewrite של /(.*) ל-index.html אומר שאף 404 לא יגיע לדף הזה.", true),
        swa: C("yes", [["staticwebapp.config.json", `{
  "responseOverrides": {
    "404": { "rewrite": "/404.html" }
  }
}`]],
          "With navigationFallback, only paths in exclude can 404. responseOverrides exist for 400, 401, 403 and 404 only.",
          "עם navigationFallback, רק נתיבים שב-exclude יכולים להחזיר 404. responseOverrides קיימים רק ל-400, 401, 403 ו-404."),
        firebase: C("yes", [["404.html (in the public dir)", `# dist/404.html is used automatically for missing paths, status 404
# (with a "**" -> /index.html rewrite, nothing is missing)`]],
          "In the priority order the custom 404 comes after redirects, static files and rewrites.",
          "בסדר העדיפויות, ה-404 המותאם בא אחרי redirects, קבצים סטטיים ו-rewrites."),
        aws: C("part", [["main.tf (custom error responses)", `# inside aws_cloudfront_distribution:
custom_error_response {
  error_code            = 403   # S3 behind OAC answers 403 for a missing key
  response_code         = 404
  response_page_path    = "/404.html"
  error_caching_min_ttl = 10
}
custom_error_response {
  error_code            = 404
  response_code         = 404
  response_page_path    = "/404.html"
  error_caching_min_ttl = 10
}`]],
          "Error responses are distribution-wide: a 403 from /api/* also becomes the HTML 404 page. Keep the status 404 so monitoring still sees misses.",
          "תשובות השגיאה חלות על כל ה-distribution: גם 403 מהנתיב /api/* יהפוך לדף ה-404 ב-HTML. השאר את הסטטוס 404 כדי שהניטור ימשיך לראות פספוסים.")
      } },

    { id: "slash", icon: "🔗", name: B("Clean URLs and trailing slash", "כתובות נקיות ו-trailing slash"),
      what: B("/about serves about.html (or about/index.html), the .html URL redirects to the clean one, and one form (with or without the slash) is canonical.",
        "/about מגיש את about.html (או about/index.html), כתובת ה-.html מפנה לכתובת הנקייה, וצורה אחת (עם slash או בלי) היא הקנונית."),
      cells: {
        gh: C("part", [["(fixed behavior, nothing to configure)", `# /about        -> serves about.html if it exists
# /docs         -> 301 to /docs/ when docs/ is a folder
# /docs/        -> serves docs/index.html
# not configurable: pick your file layout to get the URLs you want`]],
          "You get pretty URLs for free but can't choose the canonical form. Generate the layout that matches your links (about/index.html for slash URLs).",
          "Clean URLs מגיעים בחינם, אבל אי אפשר לבחור את הצורה הקנונית. צור את מבנה הקבצים שמתאים לקישורים שלך (about/index.html לכתובות עם slash).", true),
        cf: C("yes", [["Pages: automatic", `# Pages: /about.html -> redirect to /about ; about/index.html -> /about/
# not configurable on Pages`],
          ["wrangler.jsonc (Workers static assets)", `{
  "assets": {
    "directory": "./dist",
    "html_handling": "drop-trailing-slash"
  }
}
// options: "auto-trailing-slash" (default), "force-trailing-slash",
//          "drop-trailing-slash", "none"`]],
          "Workers redirect with 307 to the canonical form. Matching is case-sensitive: /About won't find about.html.",
          "ב-Workers ה-redirect לצורה הקנונית הוא 307. ההתאמה רגישה לאותיות: /About לא ימצא את about.html."),
        netlify: C("part", [["_redirects (force one form per path)", `# Netlify serves about.html at /about and about/index.html at /about/
# there is no global switch; force a canonical form where it matters:
/about/    /about    301!`]],
          "Netlify's slash handling depends on how files are laid out; test the forms you link to with curl -sI before adding forced rules (a wrong ! rule can loop).",
          "הטיפול של Netlify ב-slash תלוי במבנה הקבצים; בדוק עם curl -sI את הצורות שאתה מקשר אליהן לפני שמוסיפים חוקים עם ! (חוק ! שגוי יכול ליצור לולאה).", true),
        vercel: C("yes", [["vercel.json", `{
  "cleanUrls": true,
  "trailingSlash": false
}`]],
          "cleanUrls serves /about.html at /about and redirects the .html URL; trailingSlash false redirects /about/ to /about (308).",
          "cleanUrls מגיש את /about.html בכתובת /about ומפנה את כתובת ה-.html; trailingSlash false מפנה את /about/ לנתיב /about (308)."),
        swa: C("yes", [["staticwebapp.config.json", `{
  "trailingSlash": "never"
}
// "auto": slash for folders, none for files
// "always": /about -> /about/
// "never":  /about/ -> /about`]],
          "SWA already drops .html (routes match /about to about.html); this setting only picks the slash form.",
          "SWA כבר מוריד את ה-.html (route של /about מתאים ל-about.html); ההגדרה הזו רק בוחרת את צורת ה-slash.", true),
        firebase: C("yes", [["firebase.json", `{
  "hosting": {
    "cleanUrls": true,
    "trailingSlash": false
  }
}`]],
          "trailingSlash doesn't affect rewrites to Cloud Run or Cloud Functions.",
          "trailingSlash לא משפיע על rewrites ל-Cloud Run או ל-Cloud Functions."),
        aws: C("part", [["pretty-urls.js (CloudFront Function, viewer-request)", `// runtime cloudfront-js-2.0 (the AWS sample)
function handler(event) {
  var request = event.request;
  var uri = request.uri;
  if (uri.endsWith('/')) {
    request.uri += 'index.html';      // /about/ -> /about/index.html
  } else if (!uri.includes('.')) {
    request.uri += '/index.html';     // /about  -> /about/index.html
  }
  return request;
}`]],
          "This replaces what the S3 website endpoint used to do, while the bucket stays private behind OAC. It is a rewrite, not a redirect: add a 301 if you need one canonical form.",
          "זה מחליף את מה שה-website endpoint של S3 עשה, וה-bucket נשאר פרטי מאחורי OAC. זה rewrite ולא redirect: הוסף 301 אם צריך צורה קנונית אחת.")
      } },

    { id: "auth", icon: "🔒", name: B("Password-protect previews (basic auth)", "הגנה על previews בסיסמה או ב-login"),
      what: B("Preview deploys of unreleased features must not be public. Require a login or at least a shared password.",
        "Deploys של preview עם פיצ'רים שעוד לא שוחררו לא אמורים להיות ציבוריים. דרוש login, או לפחות סיסמה משותפת."),
      cells: {
        gh: C("no", [["(not available)", `# GitHub Pages sites are public, even from a private repo.
# Access-controlled Pages (org members only) = GitHub Enterprise Cloud.
# Workarounds:
#   - deploy previews to a host that protects them (Cloudflare, Vercel, Netlify)
#   - or put Cloudflare Access in front of the custom domain`]],
          "There is no basic auth and no per-branch preview. Don't put anything on Pages that only some people may see.",
          "אין basic auth ואין preview לכל branch. אל תשים ב-GitHub Pages שום דבר שרק חלק מהאנשים מורשים לראות."),
        cf: C("yes", [["Pages: Settings > General > Enable access policy", `# Cloudflare Access (Zero Trust) for *.my-site.pages.dev previews:
#   only members of your account can open them.
# Production / custom domains: add an Access application for the hostname.`],
          ["functions/_middleware.js (basic auth fallback)", `export async function onRequest({ request, env, next }) {
  const expected = "Basic " + btoa("preview:" + env.PREVIEW_PASSWORD);
  if (request.headers.get("Authorization") === expected) return next();
  return new Response("Authentication required", {
    status: 401,
    headers: { "WWW-Authenticate": 'Basic realm="preview"' }
  });
}`]],
          "Previews are public (noindex only) until you turn Access on. Middleware basic auth works but makes every static request a Function invocation.",
          "Previews ציבוריים (רק עם noindex) עד שמפעילים Access. Basic auth ב-middleware עובד, אבל הופך כל בקשה סטטית להפעלה של Function."),
        netlify: C("part", [["Project configuration > Visibility / Password Protection", `# Credit-based Pro: Project visibility -> password, or private (team login)
#   applies to all deploys or only to Deploy Previews
# Credit-based Free and Personal: no password option; make the project private
# Legacy / Enterprise plans: Password Protection (basic password or team login)`]],
          "Plan-dependent: check your plan's page before promising it. The shared password is one secret for everyone, so rotate it when people leave.",
          "תלוי תוכנית: בדוק בדף התוכנית שלך לפני שאתה מבטיח את זה. הסיסמה המשותפת היא סוד אחד לכולם, אז החלף אותה כשאנשים עוזבים."),
        vercel: C("yes", [["Project > Settings > Deployment Protection", `# Vercel Authentication (all plans): only team members open previews
#   new projects: on for preview + generated deployment URLs
# Password Protection: paid Pro add-on (Enterprise included)
# CI end-to-end tests against a protected preview:
curl -H "x-vercel-protection-bypass: $VERCEL_AUTOMATION_BYPASS_SECRET" \\
  https://my-app-git-feat-x-team.vercel.app/`]],
          "Protection covers preview and generated URLs, not your production domain, unless you change the scope.",
          "ההגנה חלה על previews ועל כתובות שנוצרו אוטומטית, לא על דומיין ה-production, אלא אם משנים את ההיקף."),
        swa: C("yes", [["Portal > Configuration > General settings > Password protection", `# Standard plan (preview feature):
#   "Protect staging environments only" or "Protect both production and staging"
#   visitor password: 8+ chars, upper, lower, digit, symbol`],
          ["staticwebapp.config.json (real login instead)", `{
  "routes": [
    { "route": "/*", "allowedRoles": ["authenticated"] }
  ],
  "responseOverrides": {
    "401": { "redirect": "/.auth/login/aad", "statusCode": 302 }
  }
}`]],
          "The built-in 'authenticated' role accepts any Microsoft account. To limit it to your tenant, register a custom Entra ID provider (Standard) or use invitations.",
          "ה-role המובנה 'authenticated' מקבל כל חשבון Microsoft. כדי להגביל ל-tenant שלך, רשום ספק Entra ID משלך (ב-Standard) או השתמש בהזמנות."),
        firebase: C("no", [["preview channels (public, expiring)", `firebase hosting:channel:deploy pr-42 --expires 3d
# -> https://my-app--pr-42-abc123.web.app   public, expires in 3 days
# no basic auth on Hosting. Options:
#   - gate the app with Firebase Auth (protect DATA with Security Rules)
#   - serve previews through Cloud Run with your own auth`]],
          "Preview channel URLs are hard to guess and expire (7 days by default, up to 30), but anyone with the link can open them.",
          "קשה לנחש כתובות של preview channel, והן פגות (7 ימים כברירת מחדל, עד 30), אבל כל מי שיש לו את הקישור יכול לפתוח אותן."),
        aws: C("part", [["basic-auth.js (CloudFront Function on the preview distribution)", `// runtime cloudfront-js-2.0, viewer-request
var EXPECTED = 'Basic cHJldmlldzpzM2NyM3Q=';   // base64("preview:s3cr3t")
function handler(event) {
  var h = event.request.headers.authorization;
  if (h && h.value === EXPECTED) return event.request;
  return { statusCode: 401, statusDescription: 'Unauthorized',
           headers: { 'www-authenticate': { value: 'Basic realm="preview"' } } };
}`]],
          "The secret sits in the function code: keep it in a KeyValueStore and rotate it. For real users use Cognito (Lambda@Edge) or a WAF IP allow-list.",
          "הסוד יושב בקוד של הפונקציה: שמור אותו ב-KeyValueStore והחלף אותו מדי פעם. למשתמשים אמיתיים השתמש ב-Cognito (עם Lambda@Edge) או ב-IP allow-list של WAF.")
      } }
  ];

  // ---------------------------------------------------------------- gotchas per host
  const GOTCHAS = {
    gh: [
      B("No config file for responses: no custom headers, no server redirects or rewrites, and a fixed Cache-Control: max-age=600.", "אין קובץ הגדרות לתשובות: אין headers משלך, אין redirects או rewrites בצד השרת, ו-Cache-Control קבוע של max-age=600."),
      B("Branch deploys run Jekyll: folders starting with _ (_app, _next) disappear unless the root has an empty .nojekyll file.", "Deploy מ-branch מריץ Jekyll: תיקיות שמתחילות ב-_ (כמו _app או _next) נעלמות, אלא אם יש בשורש קובץ .nojekyll ריק."),
      B("Project sites live under /<repo>/: set the bundler's base path or every asset 404s.", "אתרי פרויקט יושבים תחת /<repo>/: הגדר את ה-base path ב-bundler, אחרת כל asset מחזיר 404."),
      B("404.html is both the custom 404 page and the SPA trick, and the trick answers deep links with status 404.", "404.html הוא גם דף ה-404 המותאם וגם הטריק של ה-SPA, והטריק עונה ל-deep links עם סטטוס 404."),
      B("In Actions mode the CNAME file is ignored: the custom domain lives only in Settings.", "במצב Actions קובץ ה-CNAME לא נקרא: הדומיין המותאם קיים רק ב-Settings."),
      B("Commits pushed with GITHUB_TOKEN don't trigger a branch build: the bot 'deploys' and nothing changes.", "Commits שנדחפים עם GITHUB_TOKEN לא מפעילים build של branch: הבוט 'עושה deploy' ושום דבר לא משתנה.")
    ],
    cf: [
      B("_headers and _redirects must be in the OUTPUT folder (for Vite: public/, copied to dist/).", "_headers ו-_redirects חייבים להיות בתיקיית הפלט (ב-Vite: ב-public/, שמועתקת ל-dist/)."),
      B("_redirects: first match wins, default status 302, a 200 rule only rewrites to paths on the same site, and host-based rules aren't supported (use Redirect Rules or Bulk Redirects).", "ב-_redirects: ההתאמה הראשונה מנצחת, סטטוס ברירת המחדל הוא 302, חוק 200 עושה rewrite רק לנתיבים באותו אתר, ואין חוקים לפי host (בשביל זה יש Redirect Rules או Bulk Redirects)."),
      B("_headers: every matching rule applies and duplicate headers are joined with a comma; detach with '! Header-Name' in a rule placed after the broader one.", "ב-_headers: כל חוק שמתאים מוחל, ו-headers כפולים מתחברים עם פסיק; מנתקים עם '! Header-Name' בחוק שבא אחרי החוק הרחב."),
      B("Redirects run before headers, and neither file applies to Pages Functions or Worker responses.", "Redirects רצים לפני headers, ואף אחד מהקבצים לא חל על תשובות של Pages Functions או של Worker."),
      B("Pages: the SPA fallback is automatic only when there is no top-level 404.html. Workers: set not_found_handling explicitly.", "ב-Pages: ה-SPA fallback אוטומטי רק כשאין 404.html בשורש. ב-Workers: מגדירים not_found_handling במפורש."),
      B("Preview URLs are public (noindex only) until you enable the Access policy.", "כתובות preview ציבוריות (רק עם noindex) עד שמפעילים את ה-Access policy."),
      B("Limits: 25 MiB per file and 20,000 files on Free; 2,000 static + 100 dynamic redirects.", "מגבלות: 25 MiB לקובץ ו-20,000 קבצים ב-Free; 2,000 redirects סטטיים ו-100 דינמיים.")
    ],
    netlify: [
      B("Rules are read top to bottom (_redirects first, then netlify.toml) and the first match wins: the SPA catch-all goes last.", "החוקים נקראים מלמעלה למטה (קודם _redirects, אחר כך netlify.toml), וההתאמה הראשונה מנצחת: ה-catch-all של ה-SPA הולך בסוף."),
      B("Shadowing: an existing file beats a rule unless you add ! (or force = true). That's why /* /index.html 200 is safe, and why a redirect from a path that still has a file does nothing.", "Shadowing: קובץ קיים גובר על חוק, אלא אם מוסיפים ! (או force = true). בגלל זה /* /index.html 200 בטוח, ובגלל זה redirect מנתיב שעדיין יש בו קובץ לא עושה כלום."),
      B("A _redirects file in the repo root isn't copied to dist/: put it in public/ and check ls dist/_redirects in CI.", "קובץ _redirects בשורש ה-repo לא מועתק ל-dist/: שים אותו ב-public/ ובדוק ls dist/_redirects ב-CI."),
      B("[[redirects]] and [[headers]] in netlify.toml apply to every deploy context; generate files per context if previews need other rules.", "[[redirects]] ו-[[headers]] ב-netlify.toml חלים על כל deploy context; אם previews צריכים חוקים אחרים, צור קבצים לכל context."),
      B("Default status in _redirects is 301; 200 to https://... is a proxy; Edge Functions run before redirects.", "סטטוס ברירת המחדל ב-_redirects הוא 301; 200 לכתובת https://... הוא proxy; Edge Functions רצות לפני ה-redirects."),
      B("Rollback without 'Lock to stop auto publishing': the next merge quietly undoes it.", "Rollback בלי 'Lock to stop auto publishing': ה-merge הבא מבטל אותו בשקט.")
    ],
    vercel: [
      B("Order: redirects and headers, then the filesystem, then rewrites. A file beats any rewrite; among rewrites the first match wins.", "הסדר: redirects ו-headers, אחר כך מערכת הקבצים, ואז rewrites. קובץ גובר על כל rewrite; בין ה-rewrites ההתאמה הראשונה מנצחת."),
      B("permanent: true is 308 and false is 307; set statusCode for an exact 301.", "permanent: true זה 308 ו-false זה 307; בשביל 301 מדויק מגדירים statusCode."),
      B("The /(.*) to /index.html rewrite is for plain SPAs; in Next.js it hijacks pages and API routes.", "ה-rewrite של /(.*) לנתיב /index.html מיועד ל-SPA פשוט; ב-Next.js הוא חוטף דפים ונתיבי API."),
      B("External rewrites honor the upstream Cache-Control for projects created on or after April 6, 2026.", "Rewrites חיצוניים מכבדים את ה-Cache-Control של ה-upstream בפרויקטים שנוצרו מ-6 באפריל 2026 והלאה."),
      B("A rollback turns off automatic production promotion until you undo it.", "Rollback מכבה את הקידום האוטומטי ל-production עד שמבטלים אותו."),
      B("Hobby is for personal, non-commercial use, and a team over its monthly limits can be paused.", "Hobby מיועד לשימוש אישי ולא מסחרי, ו-team שעובר את המגבלות החודשיות יכול להיות מושהה.")
    ],
    swa: [
      B("staticwebapp.config.json must land at the root of output_location; with skip_app_build copy it into dist/ yourself. Max 20 KB.", "staticwebapp.config.json חייב להגיע לשורש של output_location; עם skip_app_build תעתיק אותו ל-dist/ בעצמך. עד 20 KB."),
      B("Routes: first match wins and a request matches at most one rule; wildcards only at the end; /admin* covers /admin, /admin/* doesn't.", "Routes: ההתאמה הראשונה מנצחת ובקשה מתאימה לחוק אחד לכל היותר; wildcard רק בסוף; /admin* מכסה את /admin, והנתיב /admin/* לא."),
      B("Route rules don't apply to requests answered by navigationFallback; exclude assets so a missing chunk 404s.", "חוקי route לא חלים על בקשות שה-navigationFallback עונה עליהן; הכנס assets ל-exclude כדי ש-chunk חסר יחזיר 404."),
      B("globalHeaders don't touch API responses; responseOverrides exist for 400, 401, 403 and 404 only.", "globalHeaders לא נוגעים בתשובות API; responseOverrides קיימים רק ל-400, 401, 403 ו-404."),
      B("The 'authenticated' role means any Microsoft account; route rules hide the page shell, the API must check roles itself.", "ה-role 'authenticated' פירושו כל חשבון Microsoft; חוקי route מסתירים את מעטפת הדף, וה-API חייב לבדוק roles בעצמו."),
      B("swa deploy defaults to a preview environment (pass --env production), and PR environments are public.", "swa deploy הולך כברירת מחדל לסביבת preview (צריך --env production), וסביבות של PR ציבוריות.")
    ],
    firebase: [
      B("Priority: reserved /__/* paths, redirects, exact static files, rewrites, custom 404, default 404. A file always beats a rewrite.", "סדר העדיפויות: נתיבי /__/* השמורים, redirects, קבצים סטטיים בהתאמה מדויקת, rewrites, 404 מותאם, 404 ברירת מחדל. קובץ תמיד גובר על rewrite."),
      B("Inside redirects and inside rewrites, the first matching rule wins: put specific rules above the ** catch-all.", "בתוך redirects ובתוך rewrites, החוק הראשון שמתאים מנצח: חוקים ספציפיים מעל ה-catch-all של **."),
      B("source is a glob (**, extglob like *.@(js|css)) or a :segment pattern, not a regex.", "source הוא glob (**, extglob כמו *.@(js|css)) או תבנית עם :segment, לא regex."),
      B("Rewrites go to Cloud Run or Cloud Functions, not to arbitrary external URLs.", "Rewrites הולכים ל-Cloud Run או ל-Cloud Functions, לא לכל URL חיצוני."),
      B("public must be the build output folder, and the default ignore list skips dotfiles.", "public חייב להיות תיקיית הפלט של ה-build, ורשימת ה-ignore של ברירת המחדל מדלגת על קבצים שמתחילים בנקודה."),
      B("Preview channels are public and expire (7 days by default, 30 at most).", "Preview channels ציבוריים ופגים (7 ימים כברירת מחדל, 30 לכל היותר).")
    ],
    aws: [
      B("default_root_object covers only /; a deep link gets 403 from S3 (CloudFront has no s3:ListBucket).", "default_root_object מכסה רק את /; deep link מקבל 403 מ-S3 (ל-CloudFront אין s3:ListBucket)."),
      B("Custom error responses are distribution-wide: mapping 403/404 to /index.html with 200 hides API errors and missing chunks.", "דפי שגיאה מותאמים (custom error responses) חלים על כל ה-distribution: מיפוי של 403/404 לנתיב /index.html עם 200 מסתיר שגיאות API ו-chunks חסרים."),
      B("One CloudFront Function per event type per behavior (10 KB max): merge SPA rewrite, www redirect and path redirects into one viewer-request function.", "פונקציית CloudFront אחת לכל סוג אירוע בכל behavior (עד 10 KB): מאחדים את ה-rewrite של ה-SPA, ה-redirect של www וה-redirects של נתיבים לפונקציית viewer-request אחת."),
      B("The ACM certificate for CloudFront must be in us-east-1, whatever region the bucket is in.", "תעודת ה-ACM ל-CloudFront חייבת להיות ב-us-east-1, לא משנה באיזה region ה-bucket."),
      B("aws s3 sync without --cache-control leaves index.html stale at the edge for 24 h; upload assets first, HTML last, then invalidate /index.html.", "aws s3 sync בלי --cache-control משאיר את index.html ישן ב-edge ל-24 שעות; מעלים assets קודם, HTML אחרון, ואז invalidation לנתיב /index.html."),
      B("Managed-CachingOptimized drops query strings from the cache key: version files by name (app.3f9a1c.js), not ?v=42.", "Managed-CachingOptimized מוריד query strings מה-cache key: מסמנים גרסה בשם הקובץ (app.3f9a1c.js), לא ב-?v=42."),
      B("Path-pattern behaviors forward the path unchanged: the backend sees /api/orders.", "Behaviors לפי path pattern מעבירים את הנתיב כמו שהוא: ה-backend רואה /api/orders.")
    ]
  };

  // ---------------------------------------------------------------- "which host?" quiz
  // each option: label + score deltas per host
  const QS = [
    { q: B("Do you need server code?", "צריך קוד שרת?"), opts: [
      { l: B("No, only static files", "לא, רק קבצים סטטיים"), d: { gh: 2, cf: 1, netlify: 1, vercel: 1, swa: 1, firebase: 1, aws: 1 } },
      { l: B("A few API endpoints", "כמה endpoints של API"), d: { gh: -5, cf: 2, netlify: 2, vercel: 2, swa: 2, firebase: 2, aws: 1 } },
      { l: B("A full SSR framework (Next.js with ISR, server actions)", "Framework מלא עם SSR (Next.js עם ISR, server actions)"), d: { gh: -6, cf: 1, netlify: 2, vercel: 5, swa: 0, firebase: 0, aws: -1 } }
    ] },
    { q: B("Do you need your own response headers (CSP, HSTS, long cache)?", "צריך response headers משלך (CSP, HSTS, cache ארוך)?"), opts: [
      { l: B("Yes, a pentest or policy requires them", "כן, pentest או מדיניות דורשים אותם"), d: { gh: -5 } },
      { l: B("No, defaults are fine", "לא, ברירות המחדל מספיקות"), d: { gh: 1 } }
    ] },
    { q: B("Is this commercial, and do you want it on a free plan?", "האתר מסחרי, ואתה רוצה אותו בתוכנית חינמית?"), opts: [
      { l: B("Commercial, and it should stay free", "מסחרי, וצריך להישאר חינם"), d: { gh: -3, vercel: -5, swa: -2, cf: 2, netlify: 1 } },
      { l: B("Personal, docs or open source", "אישי, תיעוד או open source"), d: { gh: 2, vercel: 1 } },
      { l: B("Commercial, and we'll pay for a plan", "מסחרי, ונשלם על תוכנית"), d: { vercel: 1, netlify: 1, swa: 1, aws: 1, firebase: 1 } }
    ] },
    { q: B("Is the company already on a cloud?", "החברה כבר יושבת על ענן?"), opts: [
      { l: B("No cloud yet", "עדיין אין ענן"), d: { gh: 1, cf: 1, netlify: 1, vercel: 1 } },
      { l: "AWS", d: { aws: 5 } },
      { l: "Azure", d: { swa: 5 } },
      { l: B("Google Cloud / Firebase", "Google Cloud או Firebase"), d: { firebase: 5 } }
    ] },
    { q: B("Do you need a preview URL for every PR?", "צריך כתובת preview לכל PR?"), opts: [
      { l: B("Yes", "כן"), d: { gh: -2, aws: -2, cf: 2, netlify: 2, vercel: 2, swa: 1, firebase: 1 } },
      { l: B("No", "לא"), d: {} }
    ] },
    { q: B("Traffic per month?", "כמה תעבורה בחודש?"), opts: [
      { l: B("Small (well under 100 GB)", "קטנה (הרבה מתחת ל-100 GB)"), d: { gh: 1 } },
      { l: B("Large or spiky (TBs on a launch day)", "גדולה או בקפיצות (TB-ים ביום השקה)"), d: { cf: 4, aws: 1, gh: -2, vercel: -2, netlify: -2, firebase: -1, swa: -1 } }
    ] }
  ];
  const WHY = {
    gh: B("Free, zero ops, deploy from a branch or an Actions workflow. Best for docs, portfolios, open-source and learning sites that need no headers, redirects or server code.", "חינם, אפס תפעול, deploy מ-branch או מ-workflow של Actions. הכי מתאים לתיעוד, תיק עבודות, open source ואתרי לימוד שלא צריכים headers, redirects או קוד שרת."),
    cf: B("Static requests are free and unmetered, _headers and _redirects live in the deploy, previews per branch, and a Worker handles the API. Start new projects on Workers static assets.", "בקשות סטטיות חינמיות ובלי מדידה, _headers ו-_redirects נמצאים בתוך ה-deploy, preview לכל branch, ו-Worker מטפל ב-API. פרויקטים חדשים מתחילים ב-Workers static assets."),
    netlify: B("Simple Jamstack: deploy previews, proxy rules in _redirects, Forms and Functions, no cloud account needed. Watch the credit-based plan math.", "Jamstack פשוט: deploy previews, חוקי proxy ב-_redirects, Forms ו-Functions, בלי צורך בחשבון ענן. שים לב לחשבון של התוכנית מבוססת ה-credits."),
    vercel: B("Next.js home turf: ISR, image optimization, middleware and previews on every push. Budget for Pro: Hobby is non-commercial and can pause.", "המגרש הביתי של Next.js: ISR, אופטימיזציה של תמונות, middleware ו-preview בכל push. תתקצב Pro: Hobby לא מסחרי ויכול להיות מושהה."),
    swa: B("Lives in your Azure subscription: built-in auth with Entra ID, managed or linked Functions/Container Apps behind /api, private endpoint on Standard.", "יושב בתוך ה-subscription שלך ב-Azure: auth מובנה עם Entra ID, Functions או Container Apps מנוהלים או מקושרים מאחורי /api, ו-private endpoint ב-Standard."),
    firebase: B("Fits apps already on Firebase Auth and Firestore: one CLI, preview channels, and rewrites to Cloud Run or Cloud Functions.", "מתאים לאפליקציות שכבר על Firebase Auth ו-Firestore: CLI אחד, preview channels, ו-rewrites ל-Cloud Run או ל-Cloud Functions."),
    aws: B("Inside your AWS account: same IAM, WAF, CloudTrail and Terraform, private bucket behind OAC. You pay per GB and build previews yourself.", "בתוך חשבון ה-AWS שלך: אותו IAM, WAF, CloudTrail ו-Terraform, ו-bucket פרטי מאחורי OAC. משלמים לפי GB ובונים previews לבד.")
  };

  // ---------------------------------------------------------------- UI
  I.sims.hostcfg = {
    icon: "🧳", track: "cloud",
    title: { en: "Static-hosting config translator: one goal, seven hosts", he: "מתרגם הגדרות ל-static hosting: מטרה אחת, שבעה hosts" },
    desc: { en: "Pick a goal (SPA fallback, redirects, www to apex, security headers, caching, /api proxy, 404, clean URLs, protected previews) and see the exact file for GitHub Pages, Cloudflare, Netlify, Vercel, Azure Static Web Apps, Firebase and S3 + CloudFront side by side, including what a host can't do and the workaround. Then read each host's traps and answer six questions to get a host recommendation.",
      he: "בחר מטרה (SPA fallback, redirects, הפניה מ-www ל-apex, security headers, cache, proxy לנתיב /api, דף 404, clean URLs, previews מוגנים) וראה את הקובץ המדויק ל-GitHub Pages, Cloudflare, Netlify, Vercel, Azure Static Web Apps, Firebase ו-S3 עם CloudFront זה לצד זה, כולל מה ש-host לא יודע לעשות ואיך עוקפים. אחר כך קרא את המלכודות של כל host וענה על שש שאלות כדי לקבל המלצה." },
    mount(el, H) {
      const t = T(H), L = (o) => (typeof o === "string" ? o : o[H.lang] || o.en);
      const st = { tab: "tr", goal: "spa", a: "netlify", b: "vercel", all: false, gh: "all", ans: {} };
      const tabs = [["tr", "🔁", t("Translate", "תרגום")], ["gotchas", "⚠️", t("Gotchas", "מלכודות")], ["pick", "🧭", t("Which host?", "איזה host?")]];
      el.innerHTML = `<div class="row" style="gap:6px;flex-wrap:wrap;margin-bottom:10px">${tabs.map(([k, ic, lb]) => `<button class="btn small" data-tab="${k}">${ic} ${esc(lb)}</button>`).join("")}</div><div id="hcBody"></div>`;
      const $ = (s) => el.querySelector(s), body = $("#hcBody");
      const goalOf = (id) => GOALS.find(g => g.id === id) || GOALS[0];
      const lessonLink = (h) => `<a href="#/lesson/${esc(HOSTS[h].lesson)}">📘 ${t("Lesson", "שיעור")}</a>`;
      const badge = (s) => `<span class="tag" title="${esc(L(STATUS[s].l))}">${STATUS[s].ic} ${esc(L(STATUS[s].l))}</span>`;

      const cellCard = (g, h) => {
        const c = g.cells[h];
        return `<div class="card" style="padding:12px;min-width:0">
          <div class="row" style="gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:6px"><b dir="ltr">${HOSTS[h].icon} ${esc(HOSTS[h].name)}</b>${badge(c.s)}${c.verify ? `<span class="tag" title="${esc(t("Check the vendor docs before relying on this detail", "בדוק בתיעוד של הספק לפני שאתה סומך על הפרט הזה"))}">🔎 ${t("verify", "לאמת")}</span>` : ""}</div>
          ${c.snips.map(([file, code]) => `<div style="margin-top:6px"><span class="tag" dir="ltr">${esc(file)}</span>
            <pre style="max-height:360px;overflow:auto;font-size:.8em;margin:4px 0 0">${esc(code)}</pre></div>`).join("")}
          <p style="margin:8px 0 4px">💡 ${esc(L(c.note))}</p>
          <div class="muted small">${lessonLink(h)}</div></div>`;
      };

      const views = {
        tr() {
          const g = goalOf(st.goal);
          if (st.a === st.b) st.b = HOST_IDS.find(x => x !== st.a);
          const hostSel = (id, v) => `<select id="${id}">${HOST_IDS.map(h => `<option value="${h}" ${h === v ? "selected" : ""}>${HOSTS[h].icon} ${esc(HOSTS[h].name)}</option>`).join("")}</select>`;
          const shown = st.all ? HOST_IDS : [st.a, st.b];
          body.innerHTML = `<div class="sim-controls">
              <label>${t("Goal", "מטרה")}<select id="hcGoal">${GOALS.map(x => `<option value="${x.id}" ${x.id === g.id ? "selected" : ""}>${x.icon} ${esc(L(x.name))}</option>`).join("")}</select></label>
              ${st.all ? "" : `<label>${t("Host A", "Host ראשון")}${hostSel("hcA", st.a)}</label><label>${t("Host B", "Host שני")}${hostSel("hcB", st.b)}</label>`}
              <label style="flex-direction:row;align-items:center;gap:6px"><input type="checkbox" id="hcAll" ${st.all ? "checked" : ""}> ${t("Show all seven hosts", "הצג את כל שבעת ה-hosts")}</label>
            </div>
            <div class="sim-lesson" style="margin-bottom:10px">${g.icon} ${esc(L(g.what))}</div>
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(${st.all ? 300 : 320}px,1fr));gap:12px">${shown.map(h => cellCard(g, h)).join("")}</div>
            <h4 style="margin:16px 0 6px">🗺️ ${t("Every goal × every host (click a row)", "כל מטרה מול כל host (לחץ על שורה)")}</h4>
            <div style="overflow-x:auto"><table style="width:100%"><tr><th>${t("Goal", "מטרה")}</th>${HOST_IDS.map(h => `<th dir="ltr" title="${esc(HOSTS[h].name)}">${HOSTS[h].icon} ${esc(HOSTS[h].name.split(" (")[0])}</th>`).join("")}</tr>
              ${GOALS.map(x => `<tr data-goal="${x.id}" style="cursor:pointer;${x.id === g.id ? "font-weight:600" : ""}"><td>${x.icon} ${esc(L(x.name))}</td>${HOST_IDS.map(h => `<td style="text-align:center" title="${esc(L(STATUS[x.cells[h].s].l))}">${STATUS[x.cells[h].s].ic}</td>`).join("")}</tr>`).join("")}</table></div>
            <p class="muted small">${Object.values(STATUS).map(s => `${s.ic} ${esc(L(s.l))}`).join(" · ")} · 🔎 ${t("a detail worth checking in the vendor docs", "פרט שכדאי לאמת בתיעוד של הספק")}. ${t("As of late 2026.", "נכון לסוף 2026.")}</p>`;
          $("#hcGoal").onchange = (e) => { st.goal = e.target.value; render(); };
          $("#hcAll").onchange = (e) => { st.all = e.target.checked; render(); };
          if (!st.all) {
            $("#hcA").onchange = (e) => { if (e.target.value === st.b) st.b = st.a; st.a = e.target.value; render(); };
            $("#hcB").onchange = (e) => { if (e.target.value === st.a) st.a = st.b; st.b = e.target.value; render(); };
          }
          body.querySelectorAll("tr[data-goal]").forEach(r => r.onclick = () => { st.goal = r.dataset.goal; render(); });
        },
        gotchas() {
          const list = st.gh === "all" ? HOST_IDS : [st.gh];
          body.innerHTML = `<div class="sim-controls"><label>${t("Host", "Host")}<select id="hcGh"><option value="all" ${st.gh === "all" ? "selected" : ""}>${t("All hosts", "כל ה-hosts")}</option>${HOST_IDS.map(h => `<option value="${h}" ${h === st.gh ? "selected" : ""}>${HOSTS[h].icon} ${esc(HOSTS[h].name)}</option>`).join("")}</select></label></div>
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:12px">${list.map(h => `<div class="card" style="padding:12px;min-width:0">
              <b dir="ltr">${HOSTS[h].icon} ${esc(HOSTS[h].name)}</b>
              <ul style="margin:6px 0">${GOTCHAS[h].map(x => `<li>${esc(L(x))}</li>`).join("")}</ul>
              <div class="muted small">${lessonLink(h)}</div></div>`).join("")}</div>
            <div class="sim-lesson">${t("🧠 Three questions predict most surprises on any host: <b>does a real file beat my rule?</b> <b>first match or most specific?</b> <b>did the config file actually land in the output folder?</b>",
              "🧠 שלוש שאלות מנבאות את רוב ההפתעות בכל host: <b>האם קובץ אמיתי גובר על החוק שלי?</b> <b>ההתאמה הראשונה או הספציפית ביותר?</b> <b>האם קובץ ההגדרות באמת הגיע לתיקיית הפלט?</b>")}</div>`;
          $("#hcGh").onchange = (e) => { st.gh = e.target.value; render(); };
        },
        pick() {
          const answered = QS.filter((_, i) => st.ans[i] != null).length;
          const score = Object.fromEntries(HOST_IDS.map(h => [h, 0]));
          QS.forEach((q, i) => { const o = q.opts[st.ans[i]]; if (o) Object.entries(o.d).forEach(([h, v]) => { score[h] += v; }); });
          const ranked = HOST_IDS.slice().sort((x, y) => score[y] - score[x]);
          const top = ranked[0], max = Math.max(1, ...HOST_IDS.map(h => Math.abs(score[h])));
          const reasons = (h, sign) => QS.map((q, i) => { const o = q.opts[st.ans[i]]; return o && sign * (o.d[h] || 0) > 0 ? L(o.l) : null; }).filter(Boolean);
          body.innerHTML = `<p class="muted">${t("Answer the questions; the ranking updates as you go. It's a starting point for the design doc, not a verdict.", "ענה על השאלות; הדירוג מתעדכן תוך כדי. זו נקודת פתיחה ל-design doc, לא פסק דין.")}</p>
            ${QS.map((q, i) => `<div class="card" style="padding:10px 12px;margin:8px 0"><b>${i + 1}. ${esc(L(q.q))}</b>
              <div class="row" style="gap:6px;flex-wrap:wrap;margin-top:6px">${q.opts.map((o, j) => `<button class="btn small ${st.ans[i] === j ? "primary" : ""}" data-q="${i}" data-o="${j}">${esc(L(o.l))}</button>`).join("")}</div></div>`).join("")}
            ${answered ? `<h4 style="margin:14px 0 6px">🏆 ${t("Ranking", "דירוג")} <span class="muted small">(${answered}/${QS.length})</span></h4>
              <div>${ranked.map(h => `<div class="row" style="gap:8px;align-items:center;margin:3px 0"><span dir="ltr" style="min-width:210px">${HOSTS[h].icon} ${esc(HOSTS[h].name)}</span>
                <div style="flex:1;max-width:340px;height:10px;border-radius:6px;background:var(--surface-2);overflow:hidden"><div style="height:100%;width:${Math.max(0, Math.round(score[h] / max * 100))}%;background:${h === top ? "var(--accent)" : "var(--muted)"}"></div></div>
                <span class="tag">${score[h]}</span></div>`).join("")}</div>
              <div class="sim-lesson"><b dir="ltr">${HOSTS[top].icon} ${esc(HOSTS[top].name)}</b>: ${esc(L(WHY[top]))}
                ${reasons(top, 1).length ? `<div style="margin-top:6px">✔ ${t("Matched your answers", "התאים לתשובות שלך")}: ${reasons(top, 1).map(esc).join(" · ")}</div>` : ""}
                ${reasons(top, -1).length ? `<div style="margin-top:4px">⚠️ ${t("Counted against it", "נספר נגדו")}: ${reasons(top, -1).map(esc).join(" · ")}</div>` : ""}
                <div style="margin-top:6px">${lessonLink(top)} · <a href="#/lesson/static-platforms-compare">🧭 ${t("Compare all hosts", "השוואה בין כל ה-hosts")}</a></div></div>
              <div class="row" style="margin-top:8px"><button class="btn small" id="hcReset">↺ ${t("Start over", "להתחיל מחדש")}</button></div>` : ""}`;
          body.querySelectorAll("button[data-q]").forEach(b => b.onclick = () => { st.ans[+b.dataset.q] = +b.dataset.o; render(); });
          const r = $("#hcReset"); if (r) r.onclick = () => { st.ans = {}; render(); };
        }
      };
      const render = () => {
        el.querySelectorAll("[data-tab]").forEach(b => b.classList.toggle("primary", b.dataset.tab === st.tab));
        views[st.tab]();
      };
      el.querySelectorAll("[data-tab]").forEach(b => b.onclick = () => { st.tab = b.dataset.tab; render(); });
      render();
      return () => {};
    }
  };
})();
