window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };

/* =========================================================================
   Edge compute compared, and web performance for static sites.
   Lessons: edge-compute-compare (architecture), web-perf-static-sites (web)
   Scenario: edge-function-db-latency
   ========================================================================= */
(function () {
  const T = (en, he) => ({ en, he });

  /* ------------------------------------------------------------------ */
  INFRA.lessons.push({
    id: "edge-compute-compare",
    track: "architecture",
    order: 101,
    icon: "🗺️",
    level: 3,
    minutes: 20,
    title: T(
      "Edge compute compared: Workers, CloudFront Functions, Lambda@Edge, Vercel, Netlify, Fastly, Deno Deploy, Akamai",
      "השוואת edge compute: Workers, CloudFront Functions, Lambda@Edge, Vercel, Netlify, Fastly, Deno Deploy ו-Akamai"
    ),
    tldr: T(
      "Edge platforms differ in three things that decide everything else: the sandbox (V8 isolate, Wasm instance or a Lambda microVM), where it runs (every PoP or a dozen regional caches) and how it is metered (CPU ms, invocations or GB-seconds). Put small, data-free decisions at the edge: redirects, token checks, A/B bucketing, geo routing, header rewrites. Anything that makes several round trips to a database in one region belongs next to that database, or the edge makes you slower.",
      "פלטפורמות edge נבדלות בשלושה דברים שקובעים את כל השאר: ה-sandbox (V8 isolate, instance של Wasm או microVM של Lambda), איפה הוא רץ (בכל PoP או בתריסר caches אזוריים), ואיך מודדים אותו לחיוב (CPU ms, הפעלות או GB-seconds). ב-edge שמים החלטות קטנות שלא צריכות data, כמו redirects, בדיקת tokens, חלוקה ל-A/B, ניתוב לפי מדינה ושכתוב headers. כל מה שעושה כמה round trips ל-database באזור אחד צריך לשבת ליד ה-database, אחרת ה-edge רק מאט אותך."
    ),
    intro: {
      en: `<p>A shop on CloudFront needs three small things: send <code>shop.example</code> to <code>www</code>, check a login token before a page is served, and show a new design to 10% of the visitors. Somebody in the meeting says "let's run it at the edge". Someone else adds, "and move the whole site there, it will be faster". A month later the product page takes 800 ms in Sydney. It used to take 200.</p>
<p>The first idea was good and the second wasn't, and the platform's home page won't tell you which is which. "Edge" is a name for very different products: some give you a full Node.js, and one gives you 10 KB of JavaScript.</p>
<p>We'll compare the big platforms by what they really allow, see where in a request your code runs and how that decides the bill, and do the arithmetic of the Sydney page. By the end you'll be able to pick a place for each of the three tasks, and to write the code so that you can leave.</p>`,
      he: `<p>חנות שיושבת על CloudFront צריכה שלושה דברים קטנים: להעביר את <code>shop.example</code> ל-<code>www</code>, לבדוק token של התחברות לפני שמגישים דף, ולהראות עיצוב חדש ל-10% מהמבקרים. מישהו בישיבה אומר "בוא נריץ את זה ב-edge". מישהו אחר מוסיף "ונעביר לשם את כל האתר, זה יהיה מהיר יותר". חודש אחר כך דף המוצר לוקח 800 ms בסידני. קודם הוא לקח 200.</p>
<p>הרעיון הראשון היה טוב והשני לא, ודף הבית של הפלטפורמה לא יגיד לך מה ההבדל. "Edge" הוא שם של מוצרים שונים מאוד: חלקם נותנים Node.js מלא, ואחד מהם נותן 10 KB של JavaScript.</p>
<p>נשווה את הפלטפורמות הגדולות לפי מה שהן באמת מאפשרות, נראה איפה בדרך של request הקוד שלך רץ ואיך זה קובע את החשבון, ונעשה את החישוב של הדף מסידני. בסוף תוכל לבחור מקום לכל אחת משלוש המשימות, ולכתוב את הקוד כך שתוכל גם לעזוב.</p>`
    },
    analogy: T(
      "Think of a chain of airport kiosks versus the head office. A kiosk at every gate (an edge function) can check your boarding pass, point you to the right gate, or hand you a printed leaflet in seconds. But if every question means phoning head office in another continent, the kiosk is slower than walking to the head office counter. Different chains build their kiosks differently: some share one big room with a key card per clerk (isolates), some print a fresh tiny booth for every customer (Wasm), and some keep a few big offices at major airports only (Lambda@Edge).",
      "תחשוב על רשת קיוסקים בשדה התעופה מול המשרד הראשי. קיוסק בכל שער (edge function) יכול לבדוק כרטיס עלייה למטוס, להפנות אותך לשער הנכון או לתת לך דף מודפס תוך שניות. אבל אם כל שאלה דורשת טלפון למשרד הראשי ביבשת אחרת, הקיוסק איטי יותר מללכת ישר לדלפק של המשרד הראשי. רשתות שונות בונות את הקיוסקים אחרת: יש שחולקות חדר גדול אחד עם כרטיס מגנטי לכל פקיד (isolates), יש שמקימות תא קטן וחדש לכל לקוח (Wasm), ויש שמחזיקות כמה משרדים גדולים רק בשדות הגדולים (Lambda@Edge)."
    ),
    sections: [
      {
        h: T("What \"edge\" means: four engines and two kinds of place", "מה זה בעצם \"edge\": ארבעה מנועים ושני סוגי מיקום"),
        body: T(
          `<p>The lesson <a href="#/lesson/arch-wasm-edge">Wasm and edge compute</a> explains <em>how</em> isolates and Wasm work. This one is the buyer's guide: what each platform gives you in late 2026, and where each one breaks.</p>
<p>The first difference is what runs your code. An <strong>isolate</strong> is a separate compartment inside a running V8 engine, so it starts almost at once but isn't a full Node.js. A <strong>microVM</strong> is a small virtual machine, so it can do everything and starts slowly. In the table, follow the "Start cost" column from top to bottom:</p>
<table>
<tr><th>Model</th><th>Platforms</th><th>Start cost</th><th>What it means for you</th></tr>
<tr><td>V8 isolate</td><td>Cloudflare Workers, Vercel Edge runtime (legacy), Netlify Edge Functions (Deno), Deno Deploy, Akamai EdgeWorkers</td><td>a few ms, often hidden</td><td>Web APIs (<code>fetch</code>, <code>Request</code>, <code>crypto.subtle</code>), partial or no Node.js, CPU metered in ms</td></tr>
<tr><td>Wasm sandbox per request</td><td>Fastly Compute (Wasmtime)</td><td>microseconds (Fastly's own figure)</td><td>Any language that compiles to Wasm (Rust, Go, JS via a bundled engine), no state between requests</td></tr>
<tr><td>Restricted JS interpreter</td><td>CloudFront Functions</td><td>none visible</td><td>Sub-millisecond scripts, 10 KB of code, no libraries</td></tr>
<tr><td>Lambda (Firecracker microVM)</td><td>Lambda@Edge, and in practice Vercel Routing Middleware on Fluid compute (Node.js)</td><td>100s of ms cold, then warm</td><td>Full Node.js or Python, npm packages, AWS SDK, real cold starts</td></tr>
</table>
<p>The more freedom your code gets, the longer it takes to start. <strong>Where it runs</strong> matters just as much. A <strong>PoP</strong> is one of the CDN's many small sites around the world. Workers, CloudFront Functions, Fastly and Akamai run in <em>every</em> PoP, so the code is a few ms from the user. Lambda@Edge runs in CloudFront's <strong>regional edge caches</strong>, a few per continent. Vercel's functions run in a small set of compute regions that you pick, with the CDN in front.</p>
<blockquote>💡 Real world: the market moved in 2025-2026. Vercel now recommends Node.js over its edge runtime (both run on Fluid compute), and Next.js 16.3 deprecated <code>runtime = 'edge'</code>. On 9 October 2026 Deno announced its team is joining Cloudflare; Deno Deploy keeps running for six months before shutting down (so around April 2027), with migration help for paying customers moving to Workers. Build so that moving platforms is a weekend, not a quarter.</blockquote>
<p>With the engines in mind, let's put the platforms next to each other.</p>`,
          `<p>השיעור על <a href="#/lesson/arch-wasm-edge">Wasm ו-edge compute</a> מסביר <em>איך</em> isolates ו-Wasm עובדים. השיעור הזה הוא מדריך קנייה: מה כל פלטפורמה נותנת בסוף 2026, ואיפה כל אחת נשברת.</p>
<p>ההבדל הראשון הוא מה מריץ את הקוד שלך. <strong>Isolate</strong> הוא תא נפרד בתוך מנוע V8 שכבר רץ, ולכן הוא עולה כמעט מיד, אבל הוא לא Node.js מלא. <strong>MicroVM</strong> הוא מכונה וירטואלית קטנה, ולכן הוא יכול לעשות הכול ועולה לאט. בטבלה, עקוב אחרי העמודה "עלות עלייה" מלמעלה למטה:</p>
<table>
<tr><th>מודל</th><th>פלטפורמות</th><th>עלות עלייה</th><th>מה זה אומר בשבילך</th></tr>
<tr><td>V8 isolate</td><td>Cloudflare Workers, ה-Edge runtime של Vercel (legacy), Netlify Edge Functions (Deno), Deno Deploy, Akamai EdgeWorkers</td><td>כמה ms, לרוב מוסתר</td><td>Web APIs (<code>fetch</code>, <code>Request</code>, <code>crypto.subtle</code>), תמיכה חלקית ב-Node.js או בלי, CPU נמדד ב-ms</td></tr>
<tr><td>sandbox של Wasm לכל request</td><td>Fastly Compute (Wasmtime)</td><td>מיקרו-שניות (לפי Fastly עצמה)</td><td>כל שפה שמתקמפלת ל-Wasm (Rust, Go, JS דרך מנוע ארוז), בלי state בין requests</td></tr>
<tr><td>מפרש JS מוגבל</td><td>CloudFront Functions</td><td>אין עלות נראית</td><td>סקריפטים של פחות ממילישנייה, 10 KB קוד, בלי ספריות</td></tr>
<tr><td>Lambda (microVM של Firecracker)</td><td>Lambda@Edge, ובפועל גם Vercel Routing Middleware על Fluid compute (Node.js)</td><td>מאות ms ב-cold, ואז חם</td><td>Node.js או Python מלאים, חבילות npm, AWS SDK, cold starts אמיתיים</td></tr>
</table>
<p>ככל שהקוד שלך מקבל יותר חופש, כך לוקח לו יותר זמן לעלות. <strong>איפה הקוד רץ</strong> חשוב לא פחות. <strong>PoP</strong> הוא אחד מהאתרים הקטנים והרבים של ה-CDN ברחבי העולם. Workers, CloudFront Functions, Fastly ו-Akamai רצים <em>בכל</em> PoP, אז הקוד נמצא כמה ms מהמשתמש. Lambda@Edge רץ ב-<strong>regional edge caches</strong> של CloudFront, כמה בכל יבשת. והפונקציות של Vercel רצות בסט קטן של אזורי compute שאתה בוחר, עם ה-CDN מלפנים.</p>
<blockquote>💡 מהשטח: השוק זז בין 2025 ל-2026. Vercel ממליצה היום על Node.js במקום ה-edge runtime שלה (שניהם רצים על Fluid compute), ומגרסה 16.3 של Next.js ההגדרה <code>runtime = 'edge'</code> הוצאה משימוש (deprecated). ב-9 באוקטובר 2026 Deno הודיעה שהצוות שלה מצטרף ל-Cloudflare. ה-Deno Deploy ימשיך לפעול עוד שישה חודשים ואז ייסגר (כלומר בסביבות אפריל 2027), עם עזרה בהעברה ל-Workers ללקוחות משלמים. בנה כך שמעבר פלטפורמה ייקח סוף שבוע, לא רבעון.</blockquote>
<p>עכשיו, כשהמנועים ברורים, נשים את הפלטפורמות זו ליד זו.</p>`
        )
      },
      {
        h: T("The platforms side by side: runtime, place, start and price", "הפלטפורמות זו ליד זו: runtime, מיקום, עלייה ומחיר"),
        body: T(
          `<p>We checked this table against each vendor's docs in December 2026. "check" means that the vendor doesn't publish the number in its docs, or that it depends on your contract. You don't need to read all of it. Find the CDN you already pay for, and then compare its row with one other:</p>
<table>
<tr><th>Platform</th><th>Runtime</th><th>Where</th><th>Triggers</th><th>Cold start</th><th>Pricing shape</th></tr>
<tr><td>Cloudflare Workers</td><td>V8 isolates: JS/TS, Wasm, Python</td><td>every Cloudflare PoP</td><td>HTTP, Cron, Queues, DO alarms</td><td>isolate, 1 s startup limit for the script</td><td>Paid: $5/month incl. 10M requests + 30M CPU-ms, then $0.30/M requests and $0.02/M CPU-ms. Free: 100k requests/day</td></tr>
<tr><td>CloudFront Functions</td><td>restricted JS (ES 5.1 + runtime 2.0 features)</td><td>every CloudFront edge location</td><td>viewer request, viewer response</td><td>none in practice</td><td>$0.10 per 1M invocations</td></tr>
<tr><td>Lambda@Edge</td><td>Lambda, Node.js or Python, created in us-east-1</td><td>regional edge caches</td><td>viewer req/resp, origin req/resp</td><td>real (100s of ms typical)</td><td>$0.60 per 1M requests + $0.00005001 per GB-s, 1 ms metering</td></tr>
<tr><td>Vercel Routing Middleware</td><td>Node.js (default), Bun or Python on Fluid compute</td><td>globally, before the cache</td><td>every matched request</td><td>Fluid compute reuses warm instances</td><td>Fluid compute (Active CPU + memory), check plan</td></tr>
<tr><td>Vercel Edge runtime (legacy)</td><td>V8 isolate</td><td>region nearest the request, or pinned <code>regions</code></td><td>functions, middleware</td><td>isolate</td><td>Fluid compute pricing</td></tr>
<tr><td>Netlify Edge Functions</td><td>Deno-based isolates</td><td>edge location nearest the user</td><td>declared paths, before or after cache (configurable)</td><td>isolate</td><td>invocations per plan (credits), check</td></tr>
<tr><td>Fastly Compute</td><td>Wasm on Wasmtime, sandbox per request</td><td>every Fastly PoP</td><td>every request to the service</td><td>microseconds</td><td>check (contract or packaged tiers)</td></tr>
<tr><td>Deno Deploy</td><td>Deno (V8)</td><td>check (regions not listed in docs)</td><td>HTTP, cron</td><td>isolate</td><td>shutting down around April 2027</td></tr>
<tr><td>Akamai EdgeWorkers</td><td>JS on V8</td><td>Akamai edge</td><td><code>onClientRequest</code>, <code>onOriginRequest</code>, <code>onOriginResponse</code>, <code>onClientResponse</code>, <code>responseProvider</code></td><td>isolate</td><td>resource tier (Basic / Dynamic Compute) on contract</td></tr>
</table>
<p>For our shop two rows matter, because it's on CloudFront. CloudFront Functions costs $0.10 per million and has no cold start in practice. Lambda@Edge costs six times more per million requests, plus the running time, and it can do much more.</p>
<p>The last column hides one more difference, which is what the meter counts:</p>
<blockquote>⚠️ Production tip: "billed by CPU time" (Workers) and "billed by wall time" (Lambda@Edge GB-seconds) are different worlds. A Worker that waits 300 ms on <code>fetch()</code> pays for maybe 2 ms of CPU. The same wait in Lambda@Edge is billed for all 300 ms at the configured memory.</blockquote>
<p>Price is easy to compare. What usually surprises people after they've chosen is a limit.</p>`,
          `<p>בדקנו את הטבלה הזו מול התיעוד של כל ספק בדצמבר 2026. המילה "check" אומרת שהספק לא מפרסם את המספר בתיעוד, או שהוא תלוי בחוזה שלך. לא צריך לקרוא את כולה. מצא את ה-CDN שאתה כבר משלם עליו, והשווה את השורה שלו לשורה אחת נוספת:</p>
<table>
<tr><th>פלטפורמה</th><th>Runtime</th><th>איפה</th><th>Triggers</th><th>Cold start</th><th>מבנה תמחור</th></tr>
<tr><td>Cloudflare Workers</td><td>V8 isolates: JS/TS, Wasm, Python</td><td>כל PoP של Cloudflare</td><td>HTTP, Cron, Queues, DO alarms</td><td>isolate, מגבלת startup של 1 s לסקריפט</td><td>Paid: $5 לחודש כולל 10M requests ו-30M CPU-ms, ואחר כך $0.30 למיליון requests ו-$0.02 למיליון CPU-ms. Free: 100k requests ליום</td></tr>
<tr><td>CloudFront Functions</td><td>JS מוגבל (ES 5.1 ועוד יכולות של runtime 2.0)</td><td>כל edge location של CloudFront</td><td>viewer request, viewer response</td><td>בפועל אין</td><td>$0.10 למיליון הפעלות</td></tr>
<tr><td>Lambda@Edge</td><td>Lambda, Node.js או Python, נוצר ב-us-east-1</td><td>regional edge caches</td><td>viewer req/resp, origin req/resp</td><td>אמיתי (בדרך כלל מאות ms)</td><td>$0.60 למיליון requests ועוד $0.00005001 ל-GB-s, מדידה ברזולוציה של 1 ms</td></tr>
<tr><td>Vercel Routing Middleware</td><td>Node.js (ברירת מחדל), Bun או Python על Fluid compute</td><td>גלובלי, לפני ה-cache</td><td>כל request שעונה ל-matcher</td><td>Fluid compute ממחזר instances חמים</td><td>Fluid compute (Active CPU וזיכרון), check לפי תוכנית</td></tr>
<tr><td>Vercel Edge runtime (legacy)</td><td>V8 isolate</td><td>האזור הקרוב ל-request, או <code>regions</code> קבועים</td><td>functions, middleware</td><td>isolate</td><td>התמחור של Fluid compute</td></tr>
<tr><td>Netlify Edge Functions</td><td>isolates מבוססי Deno</td><td>ה-edge location הקרוב למשתמש</td><td>נתיבים מוצהרים, לפני או אחרי ה-cache (ניתן להגדרה)</td><td>isolate</td><td>הפעלות לפי תוכנית (credits), check</td></tr>
<tr><td>Fastly Compute</td><td>Wasm על Wasmtime, sandbox לכל request</td><td>כל PoP של Fastly</td><td>כל request ל-service</td><td>מיקרו-שניות</td><td>check (חוזה או חבילות)</td></tr>
<tr><td>Deno Deploy</td><td>Deno (V8)</td><td>check (האזורים לא מפורטים בתיעוד)</td><td>HTTP, cron</td><td>isolate</td><td>ייסגר בסביבות אפריל 2027</td></tr>
<tr><td>Akamai EdgeWorkers</td><td>JS על V8</td><td>ה-edge של Akamai</td><td><code>onClientRequest</code>, <code>onOriginRequest</code>, <code>onOriginResponse</code>, <code>onClientResponse</code>, <code>responseProvider</code></td><td>isolate</td><td>resource tier (Basic / Dynamic Compute) בחוזה</td></tr>
</table>
<p>לחנות שלנו חשובות שתי שורות, כי היא יושבת על CloudFront. CloudFront Functions עולה $0.10 למיליון, ובפועל אין לו cold start. Lambda@Edge עולה פי שישה למיליון requests, ועוד זמן הריצה, והוא יודע לעשות הרבה יותר.</p>
<p>בעמודה האחרונה מסתתר עוד הבדל, והוא מה בדיוק המונה סופר:</p>
<blockquote>⚠️ טיפ לפרודקשן: חיוב לפי זמן CPU (כמו ב-Workers) וחיוב לפי זמן שעון (כמו GB-seconds של Lambda@Edge) הם שני עולמות. Worker שמחכה 300 ms ל-<code>fetch()</code> משלם על אולי 2 ms של CPU. אותה המתנה ב-Lambda@Edge מחויבת על כל ה-300 ms, בזיכרון שהגדרת.</blockquote>
<p>מחיר קל להשוות. מה שמפתיע אנשים אחרי שכבר בחרו הוא בדרך כלל מגבלה.</p>`
        )
      },
      {
        h: T("The limits you meet after you've chosen", "המגבלות שפוגשים אחרי שכבר בחרת"),
        body: T(
          `<p>Two kinds of time appear here. <strong>CPU time</strong> is time your code really computes, and <strong>wall time</strong> is time on the clock, waiting included. Again, start with your own platform's row and look for the smallest number in it:</p>
<table>
<tr><th>Platform</th><th>CPU / wall time</th><th>Memory</th><th>Code size</th><th>Request / response bodies</th><th>Network from the function</th></tr>
<tr><td>Cloudflare Workers</td><td>CPU 10 ms (Free); 30 s default, up to 5 min (Paid). Wall: no limit while the client is connected</td><td>128 MB per isolate</td><td>64 MiB uncompressed (Free and Paid); no compressed limit</td><td>incoming body by zone plan: 100 MB Free/Pro, 200 MB Business, more on Enterprise</td><td>50 subrequests (Free), 10,000 default (Paid)</td></tr>
<tr><td>CloudFront Functions</td><td>sub-millisecond, reported as compute utilization 0-100</td><td>2 MB</td><td>10 KB</td><td>no access to the request body</td><td>1 call per invocation (<code>cf.fetch()</code>), only to an origin on the same distribution, 1 s timeout, 10 KB bodies</td></tr>
<tr><td>Lambda@Edge</td><td>up to 30 s for both viewer and origin events (older guides say 5 s for viewer events)</td><td>viewer 128 MB, origin up to 10,240 MB</td><td>50 MB compressed</td><td>body exposed: 40 KB viewer, 1 MB origin; generated response: 40 KB viewer, 1 MB origin</td><td>any destination, but no VPC access</td></tr>
<tr><td>Vercel Routing Middleware</td><td>Fluid compute limits, check plan</td><td>check plan</td><td>check</td><td>URL 14 KB, request body 4 MB, 64 headers</td><td>yes</td></tr>
<tr><td>Vercel Edge runtime</td><td>must start responding within 25 s, can stream up to 300 s</td><td>check</td><td>1 / 2 / 4 MB gzipped (Hobby / Pro / Enterprise)</td><td>check</td><td>yes (<code>fetch</code>)</td></tr>
<tr><td>Netlify Edge Functions</td><td>50 ms CPU per request (waiting on I/O doesn't count); response headers within 40 s</td><td>512 MB per set of deployed edge functions</td><td>20 MB compressed</td><td>check</td><td>yes (<code>fetch</code>)</td></tr>
<tr><td>Fastly Compute</td><td>50 ms CPU, 2 min wall (60 s on trials)</td><td>128 MB heap, 1 MB stack</td><td>100 MB compiled package</td><td>not published; headers up to 128 KB each</td><td>32 backend requests per execution</td></tr>
<tr><td>Deno Deploy</td><td>check</td><td>512 MB per application</td><td>1 GB per deployment</td><td>check</td><td>yes</td></tr>
<tr><td>Akamai EdgeWorkers</td><td>Basic: 10 ms CPU, 4 s wall per handler (<code>responseProvider</code>: 100 ms CPU); Dynamic: 20 ms / 5.5 s (200 ms / 8 s)</td><td>Basic 1.5 MB, Dynamic 2.5 MB (<code>responseProvider</code> 2 / 4 MB)</td><td>512 KB compressed</td><td><code>respondWith()</code> body 16 KB; sub-request response 5 MB streamed</td><td><code>httpRequest()</code> sub-requests</td></tr>
</table>
<p>Now use the table to make decisions, one task at a time:</p>
<ul>
<li><strong>A JWT check</strong> needs about 1 ms of CPU and no body. Anything works.</li>
<li><strong>Resizing a 4 MB image</strong> needs hundreds of ms of CPU and big buffers. CloudFront Functions, Akamai's normal handlers and Workers Free are out. Lambda@Edge on an origin event is in, and so is a dedicated image service.</li>
<li><strong>Reading a POST body to route it</strong>: CloudFront Functions can't see the body, and Lambda@Edge sees only the first 40 KB on viewer events.</li>
</ul>
<blockquote>⚠️ Production tip: CloudFront Functions got network calls (<code>cf.fetch()</code>), so older guides that say "no network access" are out of date. It is still one call, to your own origin, with a 1 s timeout and 10 KB bodies: enough to ask an auth origin "is this session valid?", not enough to build an API.</blockquote>
<p>"Viewer event" and "origin event" keep coming up. They're the points in a request where your code can run, and choosing the wrong one costs real money.</p>`,
          `<p>יש כאן שני סוגים של זמן. <strong>זמן CPU</strong> הוא הזמן שבו הקוד שלך באמת מחשב, <strong>וזמן שעון</strong> הוא כל הזמן שעבר, כולל המתנה. גם כאן, התחל מהשורה של הפלטפורמה שלך וחפש בה את המספר הכי קטן:</p>
<table>
<tr><th>פלטפורמה</th><th>CPU / זמן שעון</th><th>זיכרון</th><th>גודל קוד</th><th>Bodies של request ו-response</th><th>רשת מתוך הפונקציה</th></tr>
<tr><td>Cloudflare Workers</td><td>CPU של 10 ms (Free); ברירת מחדל 30 s, עד 5 דקות (Paid). זמן שעון: בלי מגבלה כל עוד הלקוח מחובר</td><td>128 MB ל-isolate</td><td>64 MiB לא דחוס (Free ו-Paid); אין מגבלה על הגודל הדחוס</td><td>body נכנס לפי תוכנית ה-zone: 100 MB ב-Free/Pro, 200 MB ב-Business, יותר ב-Enterprise</td><td>50 subrequests (Free), 10,000 כברירת מחדל (Paid)</td></tr>
<tr><td>CloudFront Functions</td><td>פחות ממילישנייה, מדווח כ-compute utilization בין 0 ל-100</td><td>2 MB</td><td>10 KB</td><td>אין גישה ל-body של ה-request</td><td>קריאה אחת להפעלה (<code>cf.fetch()</code>), רק ל-origin באותו distribution, timeout של 1 s, bodies של 10 KB</td></tr>
<tr><td>Lambda@Edge</td><td>עד 30 s גם ב-viewer events וגם ב-origin events (מדריכים ישנים כותבים 5 s ל-viewer)</td><td>viewer 128 MB, origin עד 10,240 MB</td><td>50 MB דחוס</td><td>body חשוף: 40 KB ב-viewer, 1 MB ב-origin; response שהפונקציה מייצרת: 40 KB ב-viewer, 1 MB ב-origin</td><td>לכל יעד, אבל בלי גישה ל-VPC</td></tr>
<tr><td>Vercel Routing Middleware</td><td>המגבלות של Fluid compute, check לפי תוכנית</td><td>check לפי תוכנית</td><td>check</td><td>URL 14 KB, body של 4 MB, 64 headers</td><td>כן</td></tr>
<tr><td>Vercel Edge runtime</td><td>חייב להתחיל לענות תוך 25 s, ויכול להזרים עד 300 s</td><td>check</td><td>1 / 2 / 4 MB אחרי gzip (Hobby / Pro / Enterprise)</td><td>check</td><td>כן (<code>fetch</code>)</td></tr>
<tr><td>Netlify Edge Functions</td><td>50 ms CPU ל-request (המתנה ל-I/O לא נספרת); headers של response תוך 40 s</td><td>512 MB לכל סט edge functions שפרוס</td><td>20 MB דחוס</td><td>check</td><td>כן (<code>fetch</code>)</td></tr>
<tr><td>Fastly Compute</td><td>50 ms CPU, 2 דקות זמן שעון (60 s בחשבון ניסיון)</td><td>128 MB heap, 1 MB stack</td><td>package מקומפל של 100 MB</td><td>לא מפורסם; כל header עד 128 KB</td><td>32 backend requests להרצה</td></tr>
<tr><td>Deno Deploy</td><td>check</td><td>512 MB לאפליקציה</td><td>1 GB ל-deployment</td><td>check</td><td>כן</td></tr>
<tr><td>Akamai EdgeWorkers</td><td>ב-Basic יש 10 ms CPU ו-4 s זמן שעון ל-handler (ב-<code>responseProvider</code> יש 100 ms CPU); ב-Dynamic יש 20 ms ו-5.5 s (או 200 ms ו-8 s)</td><td>Basic 1.5 MB, Dynamic 2.5 MB (<code>responseProvider</code> 2 / 4 MB)</td><td>512 KB דחוס</td><td>body של <code>respondWith()</code> עד 16 KB; response של sub-request עד 5 MB בהזרמה</td><td>sub-requests עם <code>httpRequest()</code></td></tr>
</table>
<p>עכשיו השתמש בטבלה כדי להחליט, משימה אחת בכל פעם:</p>
<ul>
<li><strong>בדיקת JWT</strong> צריכה בערך 1 ms של CPU, ובלי body. הכול מתאים.</li>
<li><strong>שינוי גודל של תמונה</strong> של 4 MB צריך מאות ms של CPU ו-buffers גדולים. CloudFront Functions, ה-handlers הרגילים של Akamai ו-Workers Free בחוץ. Lambda@Edge על origin event בפנים, וגם שירות תמונות ייעודי.</li>
<li><strong>קריאת body של POST כדי לנתב אותו</strong>: CloudFront Functions לא רואה את ה-body, ו-Lambda@Edge רואה רק את 40 ה-KB הראשונים ב-viewer events.</li>
</ul>
<blockquote>⚠️ טיפ לפרודקשן: ל-CloudFront Functions נוספו קריאות רשת (<code>cf.fetch()</code>), אז מדריכים ישנים שאומרים "אין גישה לרשת" כבר לא מעודכנים. זו עדיין קריאה אחת, ל-origin שלך, עם timeout של 1 s ו-bodies של 10 KB: מספיק כדי לשאול origin של auth אם ה-session תקף, לא מספיק כדי לבנות API.</blockquote>
<p>המילים "viewer event" ו-"origin event" חוזרות שוב ושוב. אלה הנקודות בדרך של request שבהן הקוד שלך יכול לרוץ, ובחירה בנקודה הלא נכונה עולה כסף אמיתי.</p>`
        )
      },
      {
        h: T("Before the cache or behind it? Four places to run code", "לפני ה-cache או מאחוריו? ארבע נקודות להרצת קוד"),
        body: T(
          `<p>The cache stands in the middle, and your code can sit on either side of it. CloudFront lets you attach code at four points, and Akamai has the same four phases. <strong>Viewer</strong> events run on <em>every</em> request, cache hits included. <strong>Origin</strong> events run only on a cache <em>miss</em>, and their result is cached.</p>
<table>
<tr><th>Event</th><th>Runs</th><th>Typical job</th><th>Who can run it</th></tr>
<tr><td>viewer request</td><td>every request, before the cache lookup</td><td>redirects, URL rewrite (<code>/about</code> to <code>/about/index.html</code>), token check, normalize the cache key</td><td>CF Functions, Lambda@Edge</td></tr>
<tr><td>origin request</td><td>cache miss only</td><td>pick an origin by country or header, sign a request to a private origin</td><td>Lambda@Edge</td></tr>
<tr><td>origin response</td><td>cache miss only, before caching</td><td>fix <code>Cache-Control</code>, generate a resized image once</td><td>Lambda@Edge</td></tr>
<tr><td>viewer response</td><td>every response, after the cache</td><td>security headers, set an A/B cookie</td><td>CF Functions, Lambda@Edge</td></tr>
</table>
<p>All three tasks of our shop are decided by who the visitor is, so they belong on "viewer request". Here are two of them in one CloudFront Function, the redirect to <code>www</code> and the 10% test. Notice that the function answers by itself in the first case, and passes the request on in the second:</p>
<pre>// CloudFront Function (runtime 2.0), viewer request: A/B bucketing + www redirect
function handler(event) {
  var req = event.request;
  if (req.headers.host.value === 'shop.example') {
    return { statusCode: 301, statusDescription: 'Moved Permanently',
             headers: { location: { value: 'https://www.shop.example' + req.uri } } };
  }
  var c = req.cookies['ab'];
  var bucket = c ? c.value : (Math.random() &lt; 0.1 ? 'b' : 'a');
  req.headers['x-ab-bucket'] = { value: bucket };   // add it to the cache key policy
  return req;
}</pre>
<p>A <code>return</code> with a <code>statusCode</code> ends the request at the edge. A <code>return req</code> lets it continue, now with a header that says which design to show.</p>
<p>And image resizing? There the result is the same for everyone, so it can be cached. The rule of thumb: if the work can be cached, do it on an <strong>origin</strong> event and let the cache absorb the repeats. A resize of 50 ms on origin response runs once per variant. On viewer response it runs on every view.</p>
<blockquote>⚠️ Production tip: anything a viewer-request function adds to the request (like <code>x-ab-bucket</code>) must also be in the cache policy's cache key, or bucket A users get bucket B's cached page. The full cache-key story is in <a href="#/lesson/cdn-production">the CDN in production lesson</a>.</blockquote>
<p>So the small tasks work well at the edge. What about "the whole site"?</p>`,
          `<p>ה-cache עומד באמצע, והקוד שלך יכול לשבת בכל אחד מהצדדים שלו. CloudFront מאפשר לחבר קוד בארבע נקודות, וב-Akamai יש אותם ארבעה שלבים. אירועי <strong>viewer</strong> רצים על <em>כל</em> request, כולל cache hits. אירועי <strong>origin</strong> רצים רק ב-cache <em>miss</em>, והתוצאה שלהם נשמרת ב-cache.</p>
<table>
<tr><th>Event</th><th>מתי רץ</th><th>תפקיד טיפוסי</th><th>מי יכול להריץ</th></tr>
<tr><td>viewer request</td><td>כל request, לפני החיפוש ב-cache</td><td>redirects, שכתוב URL (מ-<code>/about</code> ל-<code>/about/index.html</code>), בדיקת token, נרמול cache key</td><td>CF Functions, Lambda@Edge</td></tr>
<tr><td>origin request</td><td>רק ב-cache miss</td><td>בחירת origin לפי מדינה או header, חתימה על request ל-origin פרטי</td><td>Lambda@Edge</td></tr>
<tr><td>origin response</td><td>רק ב-cache miss, לפני השמירה ב-cache</td><td>תיקון <code>Cache-Control</code>, יצירת תמונה מוקטנת פעם אחת</td><td>Lambda@Edge</td></tr>
<tr><td>viewer response</td><td>כל response, אחרי ה-cache</td><td>security headers, הצבת cookie של A/B</td><td>CF Functions, Lambda@Edge</td></tr>
</table>
<p>את שלוש המשימות של החנות שלנו קובעת השאלה מי המבקר, ולכן הן שייכות ל-"viewer request". הנה שתיים מהן בתוך CloudFront Function אחת, ה-redirect ל-<code>www</code> והניסוי של ה-10%. שים לב שבמקרה הראשון הפונקציה עונה בעצמה, ובשני היא מעבירה את ה-request הלאה:</p>
<pre>// CloudFront Function (runtime 2.0), viewer request: A/B bucketing + www redirect
function handler(event) {
  var req = event.request;
  if (req.headers.host.value === 'shop.example') {
    return { statusCode: 301, statusDescription: 'Moved Permanently',
             headers: { location: { value: 'https://www.shop.example' + req.uri } } };
  }
  var c = req.cookies['ab'];
  var bucket = c ? c.value : (Math.random() &lt; 0.1 ? 'b' : 'a');
  req.headers['x-ab-bucket'] = { value: bucket };   // add it to the cache key policy
  return req;
}</pre>
<p>כשמחזירים אובייקט עם <code>statusCode</code>, ה-request נגמר ב-edge. כשמחזירים את <code>req</code> הוא ממשיך, ועכשיו יש בו header שאומר איזה עיצוב להראות.</p>
<p>ומה עם שינוי גודל של תמונות? שם התוצאה זהה לכולם, ולכן אפשר לשמור אותה ב-cache. כלל האצבע: אם אפשר לשמור את העבודה ב-cache, עשה אותה ב-event של <strong>origin</strong> ותן ל-cache לספוג את החזרות. שינוי גודל של 50 ms ב-origin response רץ פעם אחת לכל וריאנט. ב-viewer response הוא רץ על כל צפייה.</p>
<blockquote>⚠️ טיפ לפרודקשן: כל מה שפונקציית viewer request מוסיפה ל-request (כמו <code>x-ab-bucket</code>) חייב להיכנס גם ל-cache key של ה-cache policy, אחרת משתמשי קבוצה A יקבלו את הדף של קבוצה B מה-cache. הסיפור המלא של cache keys נמצא כאן: <a href="#/lesson/cdn-production">השיעור על CDN בפרודקשן</a>.</blockquote>
<p>אז המשימות הקטנות עובדות טוב ב-edge. ומה עם "כל האתר"?</p>`
        )
      },
      {
        h: T("Why the product page got slower in Sydney", "למה דף המוצר נהיה איטי יותר בסידני"),
        body: T(
          `<p>Work fits the edge when it needs only the request itself, and maybe a bit of config that was copied there in advance. It stops fitting when it needs your database. Compare the left half of the table with the right half:</p>
<table>
<tr><th>Good at the edge</th><th>Why</th><th>Bad at the edge</th><th>Why</th></tr>
<tr><td>Redirects, rewrites, trailing slashes</td><td>pure function of the URL</td><td>SSR that runs 3-6 queries</td><td>each query crosses an ocean</td></tr>
<tr><td>JWT / signed-cookie checks</td><td>a public key and <code>crypto.subtle</code>, no DB</td><td>session lookup in a regional DB</td><td>one RTT to the DB on every request</td></tr>
<tr><td>A/B bucketing, feature flags from a pushed config</td><td>config is replicated to the edge</td><td>transactions, inventory, payments</td><td>need one source of truth</td></tr>
<tr><td>Geo routing, country blocks, header rewrites</td><td>the CDN already knows the country</td><td>heavy CPU (PDFs, ML inference)</td><td>CPU limits of 10-50 ms</td></tr>
<tr><td>Image resizing with cached results</td><td>done once per variant</td><td>anything regulated to one region</td><td>code runs in every country</td></tr>
</table>
<p><strong>Here is the trap in numbers.</strong> The user is in Sydney, the Postgres primary is in us-east-1, and the page runs 4 queries one after another. Count how many times each version crosses the ocean:</p>
<pre>Regional function in us-east-1:
  user -> us-east-1               ~200 ms RTT (once)
  4 queries x ~1 ms (same region) =   4 ms
  total                           ~ 205 ms

Edge function in Sydney:
  user -> Sydney PoP              ~  5 ms
  4 queries x ~200 ms RTT         = 800 ms   (+ TLS/auth to the DB if no pool)
  total                           ~ 805 ms</pre>
<p>The regional version crosses it once. The edge version is close to the user, but crosses it four times, once per query. That's how 200 ms became 800.</p>
<p>So the edge wins only when the work needs <strong>zero or one</strong> round trip to the origin. If you're already in the trap, these are the ways out, from the cheapest:</p>
<ol>
<li>Keep data out of the edge layer, and let the regional app do the queries.</li>
<li>Batch the queries into one call, meaning one RPC or one SQL statement.</li>
<li>Cache reads at the edge, with <code>s-maxage</code> and <code>stale-while-revalidate</code>, or in KV.</li>
<li>Add read replicas near the users.</li>
<li>Run the function <em>near the data</em>: Cloudflare <strong>Smart Placement</strong> or a <code>placement</code> hint, or Vercel function <code>regions</code> next to the DB.</li>
</ol>
<blockquote>💡 Real world: "edge" sells as "faster", but the fastest SSR in most stacks is a regional function next to its database with a CDN in front for everything cacheable. The edge layer is the bouncer at the door, not the kitchen.</blockquote>
<p>What remains at the edge is a thin layer. It still needs a bit of state, someone will have to debug it at night, and one day you may want to move it.</p>`,
          `<p>עבודה מתאימה ל-edge כשהיא צריכה רק את ה-request עצמו, ואולי קצת config שהועתק לשם מראש. היא מפסיקה להתאים כשהיא צריכה את ה-database שלך. השווה את שתי העמודות הראשונות בטבלה לשתיים האחרונות:</p>
<table>
<tr><th>טוב ב-edge</th><th>למה</th><th>רע ב-edge</th><th>למה</th></tr>
<tr><td>Redirects, rewrites, סלאשים בסוף URL</td><td>פונקציה טהורה של ה-URL</td><td>SSR שמריץ 3-6 queries</td><td>כל query חוצה אוקיינוס</td></tr>
<tr><td>בדיקות JWT ו-signed cookies</td><td>מפתח ציבורי ו-<code>crypto.subtle</code>, בלי DB</td><td>חיפוש session ב-DB אזורי</td><td>RTT אחד ל-DB בכל request</td></tr>
<tr><td>חלוקה ל-A/B ו-feature flags מ-config שנדחף</td><td>ה-config משוכפל ל-edge</td><td>טרנזקציות, מלאי, תשלומים</td><td>צריכים מקור אמת אחד</td></tr>
<tr><td>ניתוב לפי מדינה, חסימת מדינות, שכתוב headers</td><td>ה-CDN כבר יודע מה המדינה</td><td>CPU כבד (PDF, הסקה של ML)</td><td>מגבלות CPU של 10-50 ms</td></tr>
<tr><td>שינוי גודל תמונות עם תוצאות ב-cache</td><td>קורה פעם אחת לכל וריאנט</td><td>כל דבר שרגולציה מחייבת להשאיר באזור אחד</td><td>הקוד רץ בכל מדינה</td></tr>
</table>
<p><strong>והנה המלכודת במספרים.</strong> המשתמש בסידני, ה-primary של Postgres נמצא ב-us-east-1, והדף מריץ 4 queries אחד אחרי השני. ספור כמה פעמים כל גרסה חוצה את האוקיינוס:</p>
<pre>Regional function in us-east-1:
  user -> us-east-1               ~200 ms RTT (once)
  4 queries x ~1 ms (same region) =   4 ms
  total                           ~ 205 ms

Edge function in Sydney:
  user -> Sydney PoP              ~  5 ms
  4 queries x ~200 ms RTT         = 800 ms   (+ TLS/auth to the DB if no pool)
  total                           ~ 805 ms</pre>
<p>הגרסה האזורית חוצה אותו פעם אחת. גרסת ה-edge קרובה למשתמש, אבל חוצה אותו ארבע פעמים, פעם לכל query. ככה 200 ms הפכו ל-800.</p>
<p>כלומר ה-edge מנצח רק כשהעבודה צריכה <strong>אפס או round trip אחד</strong> ל-origin. אם אתה כבר בתוך המלכודת, אלה הדרכים החוצה, מהזולה ליקרה:</p>
<ol>
<li>להשאיר את ה-data מחוץ לשכבת ה-edge, ולתת לאפליקציה האזורית להריץ את ה-queries.</li>
<li>לאחד את ה-queries לקריאה אחת, כלומר RPC אחד או משפט SQL אחד.</li>
<li>לשמור קריאות ב-cache ב-edge, עם <code>s-maxage</code> ו-<code>stale-while-revalidate</code>, או ב-KV.</li>
<li>להוסיף read replicas קרוב למשתמשים.</li>
<li>להריץ את הפונקציה <em>ליד ה-data</em>: עם <strong>Smart Placement</strong> של Cloudflare או רמז <code>placement</code>, או עם <code>regions</code> של Vercel ליד ה-DB.</li>
</ol>
<blockquote>💡 מהשטח: "edge" נמכר בתור "מהיר יותר", אבל ה-SSR המהיר ביותר ברוב ה-stacks הוא פונקציה אזורית ליד ה-database שלה, עם CDN מלפנים לכל מה שאפשר לשמור ב-cache. שכבת ה-edge היא הסלקטור בכניסה, לא המטבח.</blockquote>
<p>מה שנשאר ב-edge הוא שכבה דקה. גם היא צריכה קצת state, מישהו יצטרך לדבג אותה בלילה, ויום אחד אולי תרצה להעביר אותה.</p>`
        )
      },
      {
        h: T("Living with it: state, logs, and a way out", "לחיות עם זה: state, logs ודרך החוצה"),
        body: T(
          `<p><strong>State at the edge</strong> always comes from a service of the platform, connected to your code by a "binding". Cloudflare has Workers KV, Durable Objects and D1. CloudFront has KeyValueStore (5 MB per store, 1 KB values, read-only from the function). Fastly has KV Store and Config Store, Akamai has EdgeKV, and Netlify has Blobs. This is where lock-in lives, because no two of them have the same API. And a global variable in an isolate isn't an alternative. It's a cache that can vanish at any moment, never a database.</p>
<p><strong>Debugging</strong> has one classic trap, the logs of Lambda@Edge. They land in CloudWatch <em>in the region that ran the function</em>, in a log group named <code>/aws/lambda/us-east-1.&lt;function&gt;</code>. For European users look in eu-west-1 and not in us-east-1. Other platforms have a live tail: <code>npx wrangler tail</code>, <code>netlify logs</code>, <code>fastly log-tail</code>. On all of them, add a <code>Server-Timing</code> header with your own phases (<code>edge;dur=2, auth;dur=1, origin;dur=143</code>), and pass the W3C <code>traceparent</code> header on to the origin. Then one trace shows edge time and origin time side by side.</p>
<p><strong>Portability</strong> is possible thanks to a standard. WinterCG, the W3C community group for server-side JS runtimes, moved to Ecma as <strong>TC55, WinterTC</strong>. It defines a <em>Minimum Common Web API</em>: <code>fetch</code>, <code>Request</code>, <code>Response</code>, <code>Headers</code>, <code>URL</code>, streams, <code>TextEncoder</code>, <code>crypto.subtle</code> and <code>AbortController</code>. Code that uses only these runs on Workers, Deno, Netlify, Vercel, Bun and Node.</p>
<p>So put the logic in one file that uses only this set, and give each platform a small adapter. In the sample, check what the first file imports:</p>
<pre>// core.ts: no platform imports, only Web APIs
export async function handle(req: Request, cfg: { jwks: string }): Promise&lt;Response | null&gt; {
  const url = new URL(req.url);
  if (url.pathname === '/old') return Response.redirect(new URL('/new', url), 301);
  return null;                                  // null = pass through to the origin
}

// worker.ts (Cloudflare adapter)
export default { fetch: async (req: Request, env: Env) =&gt;
  (await handle(req, { jwks: env.JWKS_URL })) ?? fetch(req) };

// netlify/edge-functions/gate.ts (Netlify adapter)
export default async (req: Request, ctx: Context) =&gt;
  (await handle(req, { jwks: Netlify.env.get('JWKS_URL')! })) ?? ctx.next();</pre>
<p>It imports nothing. The adapters are the only files that know about <code>env</code> or <code>Netlify</code>, and each is a line or two. CloudFront Functions and Lambda@Edge don't take a <code>Request</code>; they take a CloudFront event object, so they need a thin adapter of their own. Multi-runtime frameworks such as Hono do the adapter work for you.</p>
<blockquote>💡 Real world: two vendor shifts in two years (an edge runtime de-emphasized, a platform sunset) are the argument for this layout. The team that kept its edge logic as Web-API functions behind 20-line adapters moved in a day; the team with KV calls and platform globals in every file rewrote.</blockquote>
<p>Back to the shop. The redirect, the token check and the 10% test go to a CloudFront Function on viewer request, and the product page returns to its region, next to the database, behind the CDN. For every new idea ask one question: how many times will it cross the ocean? To go deeper into one of these platforms see <a href="#/lesson/cloudflare-workers-edge-stack">Cloudflare Workers and its stack</a>, and for the regional side see <a href="#/lesson/faas-vs-container-serverless">functions versus containers</a>.</p>`,
          `<p><strong>State ב-edge</strong> תמיד מגיע משירות של הפלטפורמה, שמחובר לקוד שלך דרך "binding". ב-Cloudflare יש Workers KV, Durable Objects ו-D1. ב-CloudFront יש KeyValueStore (עד 5 MB ל-store, ערכים של 1 KB, קריאה בלבד מהפונקציה). ב-Fastly יש KV Store ו-Config Store, ב-Akamai יש EdgeKV, וב-Netlify יש Blobs. שם בדיוק יושב ה-lock-in, כי אין שניים עם אותו API. ומשתנה גלובלי ב-isolate הוא לא תחליף. הוא cache שיכול להיעלם בכל רגע, אף פעם לא database.</p>
<p><strong>בדיבוג</strong> יש מלכודת קלאסית אחת, ה-logs של Lambda@Edge. הם נוחתים ב-CloudWatch <em>באזור שהריץ את הפונקציה</em>, ב-log group בשם <code>/aws/lambda/us-east-1.&lt;function&gt;</code>. למשתמשים באירופה מחפשים ב-eu-west-1 ולא ב-us-east-1. בפלטפורמות אחרות יש tail חי: <code>npx wrangler tail</code>, <code>netlify logs</code>, <code>fastly log-tail</code>. בכולן, הוסף header של <code>Server-Timing</code> עם השלבים שלך (<code>edge;dur=2, auth;dur=1, origin;dur=143</code>), והעבר הלאה ל-origin את ה-header של W3C בשם <code>traceparent</code>. כך trace אחד מראה את זמן ה-edge ואת זמן ה-origin זה לצד זה.</p>
<p><strong>ניידות</strong> אפשרית בזכות תקן. WinterCG, קבוצת הקהילה של W3C ל-runtimes של JS בצד השרת, עברה ל-Ecma בתור <strong>TC55, WinterTC</strong>. היא מגדירה <em>Minimum Common Web API</em>: <code>fetch</code>, <code>Request</code>, <code>Response</code>, <code>Headers</code>, <code>URL</code>, streams, <code>TextEncoder</code>, <code>crypto.subtle</code> ו-<code>AbortController</code>. קוד שמשתמש רק באלה רץ על Workers, Deno, Netlify, Vercel, Bun ו-Node.</p>
<p>לכן שים את הלוגיקה בקובץ אחד שמשתמש רק בסט הזה, ותן לכל פלטפורמה adapter קטן. בדוגמה, בדוק מה הקובץ הראשון מייבא:</p>
<pre>// core.ts: no platform imports, only Web APIs
export async function handle(req: Request, cfg: { jwks: string }): Promise&lt;Response | null&gt; {
  const url = new URL(req.url);
  if (url.pathname === '/old') return Response.redirect(new URL('/new', url), 301);
  return null;                                  // null = pass through to the origin
}

// worker.ts (Cloudflare adapter)
export default { fetch: async (req: Request, env: Env) =&gt;
  (await handle(req, { jwks: env.JWKS_URL })) ?? fetch(req) };

// netlify/edge-functions/gate.ts (Netlify adapter)
export default async (req: Request, ctx: Context) =&gt;
  (await handle(req, { jwks: Netlify.env.get('JWKS_URL')! })) ?? ctx.next();</pre>
<p>הוא לא מייבא כלום. ה-adapters הם הקבצים היחידים שמכירים את <code>env</code> או את <code>Netlify</code>, וכל אחד מהם הוא שורה או שתיים. CloudFront Functions ו-Lambda@Edge לא מקבלים <code>Request</code> אלא event object של CloudFront, אז צריך להם adapter דק משלהם. יש frameworks שרצים על כמה runtimes, כמו Hono, והם עושים את עבודת ה-adapter בשבילך.</p>
<blockquote>💡 מהשטח: שני שינויים אצל ספקים בשנתיים (edge runtime שירד בעדיפות, פלטפורמה שנסגרת) הם הנימוק למבנה הזה. הצוות שהשאיר את לוגיקת ה-edge כפונקציות של Web API מאחורי adapters של 20 שורות עבר ביום אחד. הצוות עם קריאות KV ומשתנים גלובליים של הפלטפורמה בכל קובץ כתב הכול מחדש.</blockquote>
<p>ובחזרה לחנות. ה-redirect, בדיקת ה-token והניסוי של ה-10% הולכים ל-CloudFront Function על viewer request, ודף המוצר חוזר לאזור שלו, ליד ה-database ומאחורי ה-CDN. על כל רעיון חדש שאל שאלה אחת: כמה פעמים הוא יחצה את האוקיינוס? כדי להעמיק באחת הפלטפורמות ראה את <a href="#/lesson/cloudflare-workers-edge-stack">השיעור על Cloudflare Workers</a>, ולצד האזורי ראה את <a href="#/lesson/faas-vs-container-serverless">ההשוואה בין פונקציות ל-containers</a>.</p>`
        )
      }
    ],
    diagram: `viewer --> [viewer request] --> CloudFront cache --HIT--> [viewer response] --> viewer
                                       |
                                     MISS
                                       v
                             [origin request] --> origin --> [origin response] --> cache

CloudFront Functions: viewer request / viewer response only, every edge location, every request
Lambda@Edge:          all four; origin events run only on a cache MISS, at regional edge caches

Latency trap:  user --5 ms--> edge PoP ==(N x 200 ms)==> DB in one region   (bad when N > 1)
Better:        user --> edge (auth, redirect, cache) --> regional app --(N x 1 ms)--> DB`,
    handsOn: [
      { cmd: "npx wrangler dev --remote && npx wrangler tail --format pretty",
        what: T("Run a Worker against real Cloudflare infrastructure, then stream its live logs, including CPU time and exceptions per request.",
                "להריץ Worker מול התשתית האמיתית של Cloudflare, ואז להזרים את ה-logs החיים שלו, כולל זמן CPU וחריגות לכל request.") },
      { cmd: "aws cloudfront test-function --name ab-redirect --if-match ETVPDKIKX0DER --stage DEVELOPMENT --event-object fileb://viewer-request.json",
        what: T("Test a CloudFront Function with a sample viewer-request event; the output shows the result and its ComputeUtilization (0-100).",
                "לבדוק CloudFront Function עם event לדוגמה של viewer request; הפלט מראה את התוצאה ואת ה-ComputeUtilization (0-100).") },
      { cmd: "aws logs describe-log-groups --region eu-west-1 --log-group-name-prefix /aws/lambda/us-east-1.",
        what: T("Find Lambda@Edge logs where they really are: in the region that served the request, prefixed with us-east-1.",
                "למצוא את ה-logs של Lambda@Edge איפה שהם באמת נמצאים: באזור ששירת את ה-request, עם הקידומת us-east-1.") },
      { cmd: "curl -s -o /dev/null -D - https://www.shop.example/product/42 | grep -iE 'server-timing|cf-ray|x-amz-cf-pop|x-vercel-id|x-served-by|age'",
        what: T("See which PoP answered and how the time split between edge and origin (if the app sets Server-Timing).",
                "לראות איזה PoP ענה ואיך הזמן התחלק בין ה-edge ל-origin (אם האפליקציה מחזירה Server-Timing).") },
      { cmd: "curl -s -o /dev/null -w 'connect=%{time_connect} tls=%{time_appconnect} ttfb=%{time_starttransfer} total=%{time_total}\\n' https://www.shop.example/api/cart",
        what: T("Compare TTFB for an edge route and a regional route from the same machine; a high TTFB with a fast connect points at origin or DB round trips.",
                "להשוות TTFB של route ב-edge ושל route אזורי מאותה מכונה; TTFB גבוה עם connect מהיר מצביע על round trips ל-origin או ל-DB.") }
    ],
    mnemonic: T(
      "Edge is the bouncer, not the kitchen: check the ticket at the door, cook next to the fridge.",
      "ה-edge הוא הסלקטור, לא המטבח: בודקים כרטיס בכניסה, מבשלים ליד המקרר."
    ),
    pitfalls: [
      T("Moving SSR with several DB queries to an edge runtime while the DB stays in one region: p95 gets worse for far-away users because every query pays the full RTT.",
        "להעביר SSR עם כמה queries ל-edge runtime כשה-DB נשאר באזור אחד: ה-p95 מחמיר למשתמשים רחוקים, כי כל query משלם את כל ה-RTT."),
      T("Doing expensive work (image resize, HTML transform) on a viewer event instead of an origin event: it runs on every request instead of once per cached variant.",
        "לעשות עבודה יקרה (שינוי גודל תמונה, טרנספורמציה של HTML) ב-viewer event במקום ב-origin event: היא רצה על כל request במקום פעם אחת לכל וריאנט ב-cache."),
      T("Adding a header or cookie in an edge function that changes the response but leaving it out of the cache key: users get each other's variants.",
        "להוסיף ב-edge function header או cookie שמשנים את ה-response בלי להכניס אותם ל-cache key: משתמשים מקבלים את הווריאנטים אחד של השני."),
      T("Writing edge code against platform globals everywhere: when the vendor changes direction (it happened twice in 2025-2026), you rewrite instead of swapping an adapter.",
        "לכתוב קוד edge שתלוי במשתנים גלובליים של הפלטפורמה בכל מקום: כשהספק משנה כיוון (זה קרה פעמיים ב-2025-2026), כותבים מחדש במקום להחליף adapter.")
    ],
    interview: [
      {
        q: T("CloudFront Functions or Lambda@Edge for a JWT check on every request?",
             "במה תשתמש לבדיקת JWT על כל request, ב-CloudFront Functions או ב-Lambda@Edge?"),
        a: T("CloudFront Functions on viewer request, if the check is signature verification with a key you can embed or keep in KeyValueStore: sub-millisecond, runs in every edge location, $0.10 per million. Lambda@Edge only if you need libraries, the request body, more than one network call, or more CPU: it costs 6x per request plus duration, runs at regional edge caches and has cold starts.",
           "הייתי בוחר ב-CloudFront Functions על viewer request, אם הבדיקה היא אימות חתימה עם מפתח שאפשר להטמיע או לשמור ב-KeyValueStore: פחות ממילישנייה, רץ בכל edge location, $0.10 למיליון. Lambda@Edge רק אם צריך ספריות, את ה-body של ה-request, יותר מקריאת רשת אחת או יותר CPU: הוא עולה פי 6 ל-request ועוד משך זמן, רץ ב-regional edge caches ויש לו cold starts.")
      },
      {
        q: T("A team moved its API to the edge and p95 doubled. What do you suspect and how do you prove it?",
             "צוות העביר את ה-API שלו ל-edge וה-p95 הוכפל. מה אתה חושד ואיך מוכיחים?"),
        a: T("Sequential round trips from far PoPs to a single-region database. Prove it with Server-Timing phases or a trace: DB spans of ~RTT each, multiplied by the query count, and latency growing with the user's distance from the DB region. Fix by running the function near the data (placement, regions), batching queries, or caching reads at the edge.",
           "round trips סדרתיים מ-PoP-ים רחוקים ל-database באזור אחד. מוכיחים עם שלבים ב-Server-Timing או עם trace, שבו רואים spans של DB שכל אחד בערך RTT, כפול מספר ה-queries, ו-latency שגדל עם המרחק של המשתמש מאזור ה-DB. מתקנים בהרצת הפונקציה ליד ה-data (placement, regions), באיחוד queries, או ב-cache לקריאות ב-edge.")
      },
      {
        q: T("How do you keep edge code portable between vendors?",
             "איך שומרים על קוד edge נייד בין ספקים?"),
        a: T("Write the logic against the WinterTC minimum common Web API (Request, Response, fetch, URL, crypto.subtle), keep state access behind an interface, and give each platform a thin adapter for its entry point and bindings. CloudFront's event-object functions need their own adapter. Test the core with plain Request objects in CI.",
           "כותבים את הלוגיקה מול ה-minimum common Web API של WinterTC (Request, Response, fetch, URL, crypto.subtle), שמים את הגישה ל-state מאחורי interface, ונותנים לכל פלטפורמה adapter דק לנקודת הכניסה ול-bindings שלה. הפונקציות של CloudFront, שמקבלות event object, צריכות adapter משלהן. בודקים את הליבה ב-CI עם אובייקטי Request רגילים.")
      }
    ],
    quiz: [
      {
        q: T("Which CloudFront trigger runs only on a cache miss?", "איזה trigger של CloudFront רץ רק ב-cache miss?"),
        options: [T("Viewer request", "Viewer request"), T("Viewer response", "Viewer response"), T("Origin request", "Origin request"), T("All four run on every request", "כל הארבעה רצים על כל request")],
        answer: 2,
        explain: T("Origin request and origin response run only when CloudFront has to go to the origin; their results can then be cached. Viewer events run on every request, hits included.",
                   "אירועי origin request ו-origin response רצים רק כש-CloudFront צריך ללכת ל-origin, והתוצאה שלהם יכולה להישמר ב-cache. אירועי viewer רצים על כל request, כולל hits.")
      },
      {
        q: T("A Worker waits 300 ms on a fetch() to the origin and uses 2 ms of CPU. On Workers Paid, what is it billed for?",
             "Worker מחכה 300 ms ל-fetch() ל-origin ומשתמש ב-2 ms של CPU. על מה הוא מחויב ב-Workers Paid?"),
        options: [T("The request plus about 2 ms of CPU time", "ה-request ועוד בערך 2 ms של CPU"), T("300 ms of wall time at 128 MB", "300 ms של זמן שעון ב-128 MB"), T("Nothing, waiting is free and requests are unlimited", "כלום, המתנה חינם ו-requests בלי הגבלה"), T("A fixed fee per subrequest", "תשלום קבוע לכל subrequest")],
        answer: 0,
        explain: T("Workers bills requests plus CPU milliseconds; time spent waiting on I/O is not CPU time. Lambda@Edge, by contrast, bills GB-seconds of duration, so the 300 ms wait would be charged.",
                   "Workers מחייב על requests ועל מילישניות CPU; זמן המתנה ל-I/O הוא לא זמן CPU. Lambda@Edge, לעומת זאת, מחייב GB-seconds של משך, אז ההמתנה של 300 ms הייתה מחויבת.")
      },
      {
        q: T("An SSR page runs 4 sequential queries to a DB in us-east-1. Users are in Sydney (~200 ms RTT). Where should the SSR run?",
             "דף SSR מריץ 4 queries סדרתיים ל-DB ב-us-east-1. המשתמשים בסידני (RTT של ~200 ms). איפה ה-SSR צריך לרוץ?"),
        options: [T("At the Sydney edge, it is closest to the user", "ב-edge בסידני, הכי קרוב למשתמש"), T("In CloudFront Functions on viewer request", "ב-CloudFront Functions על viewer request"), T("Anywhere, the query count does not matter", "בכל מקום, מספר ה-queries לא משנה"), T("In a regional function next to the DB, with the edge handling caching and auth", "בפונקציה אזורית ליד ה-DB, כשה-edge מטפל ב-cache וב-auth")],
        answer: 3,
        explain: T("At the edge: ~5 ms + 4 x 200 ms = ~805 ms. Next to the DB: ~200 ms once + 4 x 1 ms = ~205 ms. Several round trips to data must happen near the data.",
                   "ב-edge: ~5 ms ועוד 4 פעמים 200 ms, כלומר ~805 ms. ליד ה-DB: ~200 ms פעם אחת ועוד 4 פעמים 1 ms, כלומר ~205 ms. כמה round trips ל-data חייבים לקרות ליד ה-data.")
      },
      {
        q: T("What does WinterTC (Ecma TC55) standardize?", "מה WinterTC (Ecma TC55) מתקנן?"),
        options: [T("A shared KV store protocol between CDNs", "פרוטוקול KV משותף בין CDN-ים"), T("A minimum common set of Web APIs for server-side JS runtimes", "סט מינימלי ומשותף של Web APIs ל-runtimes של JS בצד השרת"), T("The WebAssembly component model", "את ה-component model של WebAssembly"), T("CDN cache-key syntax", "את התחביר של cache keys ב-CDN")],
        answer: 1,
        explain: T("WinterTC (formerly the WinterCG community group) defines the minimum common API (fetch, Request/Response, URL, streams, crypto.subtle...) so the same code runs across Workers, Deno, Node, Bun and others. Wasm components are the Bytecode Alliance/W3C world.",
                   "ה-WinterTC (לשעבר קבוצת הקהילה WinterCG) מגדיר את ה-minimum common API (fetch, Request/Response, URL, streams, crypto.subtle ועוד), כדי שאותו קוד ירוץ על Workers, Deno, Node, Bun ואחרים. ה-components של Wasm שייכים לעולם של Bytecode Alliance ו-W3C.")
      }
    ],
    related: ["arch-wasm-edge", "cloudflare-workers-edge-stack", "cdn-production", "s3-cloudfront-static-site", "vercel-deep", "netlify-deep", "faas-vs-container-serverless", "static-platforms-compare"]
  });

  /* ------------------------------------------------------------------ */
  INFRA.lessons.push({
    id: "web-perf-static-sites",
    track: "web",
    order: 7,
    icon: "🏎️",
    level: 2,
    minutes: 18,
    title: T(
      "Web performance for static sites: what infra controls (compression, HTTP/3, caching, images, fonts, Lighthouse CI)",
      "ביצועי web לאתרים סטטיים: מה התשתית שולטת בו (דחיסה, HTTP/3, caching, תמונות, פונטים, Lighthouse CI)"
    ),
    tldr: T(
      "On a static host most of LCP and CLS is infrastructure: Brotli for text, HTTP/2 or HTTP/3 from the CDN, hashed assets cached for a year and a high edge hit ratio for a low TTFB, preconnect and preload for the LCP image and fonts, AVIF/WebP with srcset and explicit width/height, and a Lighthouse CI budget that fails the build. Judge it by field data (CrUX, RUM) at p75, debug it with lab data (Lighthouse).",
      "באתר סטטי רוב ה-LCP וה-CLS הם תשתית: Brotli לטקסט, HTTP/2 או HTTP/3 מה-CDN, assets עם hash שנשמרים ב-cache לשנה ו-hit ratio גבוה ב-edge בשביל TTFB נמוך, preconnect ו-preload לתמונת ה-LCP ולפונטים, AVIF/WebP עם srcset ו-width/height מפורשים, ותקציב ב-Lighthouse CI שמפיל את ה-build. שופטים לפי field data (CrUX, RUM) ב-p75, ומדבגים עם lab data (Lighthouse)."
    ),
    intro: {
      en: `<p>The marketing site is static: HTML, CSS and images behind a CDN. Lighthouse in your pipeline gives it 97. Then the marketing manager forwards a report from Google saying that the pages are slow on phones, and asks what you're going to do about it. The frontend team says the code is fine, and they're right.</p>
<p>A static site has no server code to blame, so most of what's left belongs to infrastructure: how many bytes go over the wire, how many connections open first, how often the CDN has the page ready, and how the images are served.</p>
<p>We'll start with the measurement, because 97 and "slow" can both be true. Then we'll follow the bytes from the server to the screen and fix one layer at a time. By the end you'll be able to read those numbers, find the layer that wastes the time, and add a check that stops the next pull request from slowing the site down again.</p>`,
      he: `<p>אתר השיווק הוא סטטי: HTML, CSS ותמונות מאחורי CDN. ה-Lighthouse ב-pipeline שלך נותן לו 97. ואז מנהל השיווק מעביר לך דוח של Google שאומר שהדפים איטיים בטלפונים, ושואל מה אתה מתכוון לעשות. צוות ה-frontend אומר שהקוד בסדר, והם צודקים.</p>
<p>באתר סטטי אין קוד שרת להאשים, ולכן רוב מה שנשאר שייך לתשתית: כמה בתים עוברים ברשת, כמה חיבורים נפתחים קודם, כמה פעמים הדף כבר מוכן ב-CDN, ואיך מגישים את התמונות.</p>
<p>נתחיל מהמדידה, כי גם 97 וגם "איטי" יכולים להיות נכונים יחד. אחר כך נעקוב אחרי הבתים מהשרת ועד המסך ונתקן שכבה אחת בכל פעם. בסוף תוכל לקרוא את המספרים האלה, למצוא את השכבה שמבזבזת את הזמן, ולהוסיף בדיקה שתעצור את ה-pull request הבא שמאט את האתר.</p>`
    },
    analogy: T(
      "A static site is a newspaper delivery route. Compression is folding the paper so it fits the letterbox. HTTP/2 and HTTP/3 are one van carrying every paper instead of one bike per paper. The CDN is a printing press in every neighbourhood, and the hit ratio is how often the local press already has today's edition. Preload is telling the driver which house is first. And width/height on images is reserving the space on the doorstep so the paper doesn't knock over the milk bottles when it lands.",
      "אתר סטטי הוא מסלול חלוקת עיתונים. דחיסה היא לקפל את העיתון כך שייכנס לתיבת הדואר. HTTP/2 ו-HTTP/3 הם ואן אחד שמוביל את כל העיתונים במקום אופניים לכל עיתון. ה-CDN הוא בית דפוס בכל שכונה, וה-hit ratio הוא כמה פעמים לבית הדפוס המקומי כבר יש את המהדורה של היום. Preload הוא להגיד לנהג איזה בית ראשון. ו-width/height לתמונות זה לשריין מקום על מפתן הדלת, כדי שהעיתון לא יפיל את בקבוקי החלב כשהוא נוחת."
    ),
    sections: [
      {
        h: T("97 in the lab, slow in real life: which number do you trust?", "97 במעבדה, איטי במציאות: לאיזה מספר מאמינים?"),
        body: T(
          `<p>There are two kinds of measurement. <strong>Lab data</strong> is one machine loading the page under fixed conditions. <strong>Field data</strong> is what the browsers of real visitors reported. Field data decides whether you have a problem, and lab data helps to explain it.</p>
<p>Both use the same metrics: LCP (when the largest element appears) up to 2.5 s, INP (how fast the page answers a click) up to 200 ms, and CLS (how much the layout jumps) up to 0.1. All of them are judged at p75, meaning that 75% of the visits are at least that good, separately for each class of device. The lesson <a href="#/lesson/js-runtime-browser">on the browser runtime</a> explains them in depth. These are the tools, and the "Data" column tells you which kind each one gives:</p>
<table>
<tr><th>Tool</th><th>Data</th><th>Use it for</th></tr>
<tr><td>CrUX (Chrome UX Report)</td><td>field, real Chrome users, rolling 28 days, by origin or URL and PHONE / DESKTOP / TABLET</td><td>the number Google Search uses; trend after a release (lags ~2 days, then 28 days to settle)</td></tr>
<tr><td>PageSpeed Insights</td><td>CrUX field data + one Lighthouse lab run</td><td>a quick public check of any URL</td></tr>
<tr><td>Lighthouse (DevTools, CLI, CI)</td><td>lab, one emulated mid-range phone on a throttled connection</td><td>debugging and regression gates; not the truth</td></tr>
<tr><td><code>web-vitals</code> JS library</td><td>field, your own RUM beacons</td><td>per-route, per-release, per-country p75 today, not in 28 days</td></tr>
</table>
<p>So the 97 came from the third row, and Google's report from the first. Let's ask CrUX directly for the numbers of real phones. In the answer, compare each value with the thresholds above:</p>
<pre># CrUX API: p75 for your origin on phones
curl -s "https://chromeuxreport.googleapis.com/v1/records:queryRecord?key=$CRUX_KEY" \\
  -H 'Content-Type: application/json' \\
  -d '{"origin":"https://www.shop.example","formFactor":"PHONE",
       "metrics":["largest_contentful_paint","interaction_to_next_paint",
                  "cumulative_layout_shift","experimental_time_to_first_byte"]}' \\
| jq '.record.metrics | map_values(.percentiles.p75)'
{
  "largest_contentful_paint": 2890,
  "interaction_to_next_paint": 142,
  "cumulative_layout_shift": "0.04",
  "experimental_time_to_first_byte": 1210
}</pre>
<p>INP and CLS are fine, LCP fails at 2.9 s, and TTFB, the time until the first byte arrives, is 1.2 s. On a <em>static</em> site that's almost never JavaScript. It's the edge: cache misses, a far origin, slow TLS or redirects. TTFB has no Core Web Vital threshold, but web.dev's guidance is about 0.8 s or less at p75. And LCP can't be better than TTFB plus the time to fetch the LCP resource, so a late start delays everything.</p>
<blockquote>💡 Real world: Lighthouse scored 97 on the CI runner in Frankfurt; CrUX phone LCP was 3.4 s. The users were in South America and every HTML request was a cache miss because a <code>utm_*</code> query string was in the cache key. Field data per country found it; the lab never would have.</blockquote>
<p>We know that the time is lost before the page draws. The simplest thing to check first is how many bytes we're sending.</p>`,
          `<p>יש שני סוגים של מדידה. <strong>Lab data</strong> הוא מכונה אחת שטוענת את הדף בתנאים קבועים. <strong>Field data</strong> הוא מה שהדפדפנים של מבקרים אמיתיים דיווחו. ה-field data מחליט אם יש לך בעיה, וה-lab data עוזר להסביר אותה.</p>
<p>שניהם משתמשים באותם מדדים: LCP (מתי מופיע האלמנט הכי גדול) עד 2.5 s, INP (כמה מהר הדף עונה לקליק) עד 200 ms, ו-CLS (כמה ה-layout קופץ) עד 0.1. את כולם שופטים ב-p75, כלומר 75% מהביקורים טובים לפחות כמו המספר הזה, ולכל סוג מכשיר בנפרד. השיעור <a href="#/lesson/js-runtime-browser">על ה-runtime של הדפדפן</a> מסביר אותם לעומק. אלה הכלים, והעמודה "Data" אומרת איזה סוג כל אחד נותן:</p>
<table>
<tr><th>כלי</th><th>Data</th><th>למה משתמשים בו</th></tr>
<tr><td>CrUX (Chrome UX Report)</td><td>field, משתמשי Chrome אמיתיים, חלון מתגלגל של 28 יום, לפי origin או URL ולפי PHONE / DESKTOP / TABLET</td><td>המספר ש-Google Search משתמש בו; מגמה אחרי release (באיחור של ~2 ימים, ואז 28 יום להתייצב)</td></tr>
<tr><td>PageSpeed Insights</td><td>field data של CrUX ועוד ריצת lab אחת של Lighthouse</td><td>בדיקה ציבורית מהירה של כל URL</td></tr>
<tr><td>Lighthouse (DevTools, CLI, CI)</td><td>lab, טלפון בינוני מדומה אחד על חיבור מוגבל</td><td>דיבוג ושערי רגרסיה; לא האמת</td></tr>
<tr><td>ספריית <code>web-vitals</code></td><td>field, ה-beacons של ה-RUM שלך</td><td>p75 לפי route, release ומדינה היום, לא בעוד 28 יום</td></tr>
</table>
<p>כלומר ה-97 הגיע מהשורה השלישית, והדוח של Google מהראשונה. בוא נשאל את CrUX ישירות על המספרים של טלפונים אמיתיים. בתשובה, השווה כל ערך לספים שלמעלה:</p>
<pre># CrUX API: p75 for your origin on phones
curl -s "https://chromeuxreport.googleapis.com/v1/records:queryRecord?key=$CRUX_KEY" \\
  -H 'Content-Type: application/json' \\
  -d '{"origin":"https://www.shop.example","formFactor":"PHONE",
       "metrics":["largest_contentful_paint","interaction_to_next_paint",
                  "cumulative_layout_shift","experimental_time_to_first_byte"]}' \\
| jq '.record.metrics | map_values(.percentiles.p75)'
{
  "largest_contentful_paint": 2890,
  "interaction_to_next_paint": 142,
  "cumulative_layout_shift": "0.04",
  "experimental_time_to_first_byte": 1210
}</pre>
<p>ה-INP וה-CLS בסדר, ה-LCP נכשל עם 2.9 s, וה-TTFB, הזמן עד שמגיע הבית הראשון, הוא 1.2 s. באתר <em>סטטי</em> זה כמעט אף פעם לא JavaScript. זה ה-edge: cache misses, origin רחוק, TLS איטי או redirects. ל-TTFB אין סף של Core Web Vital, אבל ההנחיה של web.dev היא בערך 0.8 s או פחות ב-p75. וה-LCP לא יכול להיות טוב יותר מה-TTFB ועוד הזמן להביא את משאב ה-LCP, ולכן התחלה מאוחרת מעכבת הכול.</p>
<blockquote>💡 מהשטח: Lighthouse נתן 97 על ה-runner של ה-CI בפרנקפורט, וה-LCP בטלפונים ב-CrUX היה 3.4 s. המשתמשים היו בדרום אמריקה, וכל request ל-HTML היה cache miss כי query string של <code>utm_*</code> נכנס ל-cache key. field data לפי מדינה מצא את זה, וה-lab לא היה מוצא אף פעם.</blockquote>
<p>עכשיו ידוע שהזמן הולך לאיבוד לפני שהדף מצויר. הדבר הכי פשוט לבדוק קודם הוא כמה בתים אנחנו שולחים.</p>`
        )
      },
      {
        h: T("Send fewer bytes: compression, done once in the build", "לשלוח פחות בתים: דחיסה, פעם אחת בזמן ה-build"),
        body: T(
          `<p>The browser sends <code>Accept-Encoding: gzip, deflate, br, zstd</code>, the list of compressions it understands. The server or the CDN picks one, and answers with <code>Content-Encoding</code> and <code>Vary: Accept-Encoding</code>. Text (HTML, JS, CSS, JSON, SVG) shrinks by 70-90%. Images, video, WOFF2 fonts and zip files are already compressed, so compressing them again only wastes CPU.</p>
<p>There are three algorithms to choose from. For a static site the "Best use" row is the answer:</p>
<table>
<tr><th></th><th>gzip</th><th>Brotli</th><th>zstd</th></tr>
<tr><td>Browser support</td><td>everything</td><td>every modern browser, HTTPS only</td><td>Chromium, Firefox, and Safari from 26.3</td></tr>
<tr><td>Size vs gzip (JS/CSS)</td><td>baseline</td><td>typically 15-25% smaller at max level</td><td>close to Brotli at fast levels</td></tr>
<tr><td>Best use</td><td>fallback</td><td>static assets pre-compressed at level 11</td><td>dynamic responses where CPU matters</td></tr>
</table>
<p><strong>Pre-compress at build time.</strong> A CDN that compresses on the fly uses a fast, lower level, so that it doesn't add latency. Your build can afford Brotli level 11, because it does the work once, and then you upload <code>app.js.br</code> next to <code>app.js</code>. Hosts that support pre-compressed files serve them directly: nginx with <code>brotli_static</code> and <code>gzip_static</code>, many static hosts, and S3 with a <code>Content-Encoding</code> per object.</p>
<p>The first command does the compression. The three after it ask the CDN for the same file in three ways and print the size. Compare the last three lines:</p>
<pre># build step
find dist -type f \\( -name '*.js' -o -name '*.css' -o -name '*.html' -o -name '*.svg' -o -name '*.json' \\) \\
  -exec brotli -q 11 -k {} \\; -exec gzip -9 -k {} \\;

# verify what the CDN actually sends, and how many bytes
curl -s -o /dev/null -H 'Accept-Encoding: br' -w '%{size_download} bytes br\\n' https://www.shop.example/assets/app-3f9a1c.js
curl -s -o /dev/null -H 'Accept-Encoding: gzip' -w '%{size_download} bytes gzip\\n' https://www.shop.example/assets/app-3f9a1c.js
curl -s -o /dev/null -w '%{size_download} bytes raw\\n' https://www.shop.example/assets/app-3f9a1c.js
  61840 bytes br
  74210 bytes gzip
 248930 bytes raw</pre>
<p>The same JavaScript is 249 KB raw and 62 KB with Brotli. If the first number you get is the same as the third, the CDN isn't compressing at all.</p>
<blockquote>⚠️ Production tip: CloudFront compresses only objects between 1,000 and 10,000,000 bytes, only when the cache policy enables Gzip/Brotli, and not if the origin already set a <code>Content-Encoding</code>. If <code>curl -sI -H 'Accept-Encoding: br' URL</code> shows no <code>content-encoding</code>, check those three before blaming the browser.</blockquote>
<p>Small files help only after the connection is open, and opening it takes longer than you might think.</p>`,
          `<p>הדפדפן שולח <code>Accept-Encoding: gzip, deflate, br, zstd</code>, רשימת הדחיסות שהוא מבין. השרת או ה-CDN בוחרים אחת ועונים עם <code>Content-Encoding</code> ועם <code>Vary: Accept-Encoding</code>. טקסט (HTML, JS, CSS, JSON, SVG) קטן ב-70% עד 90%. תמונות, וידאו, פונטים ב-WOFF2 וקבצי zip כבר דחוסים, ולדחוס אותם שוב זה רק בזבוז CPU.</p>
<p>יש שלושה אלגוריתמים לבחור מהם. לאתר סטטי, התשובה נמצאת בשורה "השימוש הטוב":</p>
<table>
<tr><th></th><th>gzip</th><th>Brotli</th><th>zstd</th></tr>
<tr><td>תמיכה בדפדפנים</td><td>הכול</td><td>כל דפדפן מודרני, רק ב-HTTPS</td><td>Chromium, Firefox, ו-Safari מגרסה 26.3</td></tr>
<tr><td>גודל מול gzip (JS/CSS)</td><td>בסיס</td><td>בדרך כלל קטן ב-15-25% ברמה המקסימלית</td><td>קרוב ל-Brotli ברמות מהירות</td></tr>
<tr><td>השימוש הטוב</td><td>fallback</td><td>assets סטטיים דחוסים מראש ברמה 11</td><td>responses דינמיים, כשה-CPU חשוב</td></tr>
</table>
<p><strong>דוחסים מראש, בזמן ה-build.</strong> CDN שדוחס תוך כדי תנועה משתמש ברמה מהירה ונמוכה, כדי לא להוסיף latency. ה-build שלך יכול להרשות לעצמו Brotli ברמה 11, כי הוא עושה את העבודה פעם אחת, ואז מעלים את <code>app.js.br</code> ליד <code>app.js</code>. יש שרתים שתומכים בקבצים דחוסים מראש ומגישים אותם ישירות: nginx עם <code>brotli_static</code> ו-<code>gzip_static</code>, הרבה hosts סטטיים, ו-S3 עם <code>Content-Encoding</code> לכל אובייקט.</p>
<p>הפקודה הראשונה עושה את הדחיסה. שלוש הפקודות שאחריה מבקשות מה-CDN את אותו קובץ בשלוש דרכים ומדפיסות את הגודל. השווה את שלוש השורות האחרונות:</p>
<pre># build step
find dist -type f \\( -name '*.js' -o -name '*.css' -o -name '*.html' -o -name '*.svg' -o -name '*.json' \\) \\
  -exec brotli -q 11 -k {} \\; -exec gzip -9 -k {} \\;

# verify what the CDN actually sends, and how many bytes
curl -s -o /dev/null -H 'Accept-Encoding: br' -w '%{size_download} bytes br\\n' https://www.shop.example/assets/app-3f9a1c.js
curl -s -o /dev/null -H 'Accept-Encoding: gzip' -w '%{size_download} bytes gzip\\n' https://www.shop.example/assets/app-3f9a1c.js
curl -s -o /dev/null -w '%{size_download} bytes raw\\n' https://www.shop.example/assets/app-3f9a1c.js
  61840 bytes br
  74210 bytes gzip
 248930 bytes raw</pre>
<p>אותו JavaScript שוקל 249 KB בלי דחיסה ו-62 KB עם Brotli. אם המספר הראשון שאתה מקבל זהה לשלישי, ה-CDN לא דוחס בכלל.</p>
<blockquote>⚠️ טיפ לפרודקשן: CloudFront דוחס רק אובייקטים בין 1,000 ל-10,000,000 בתים, רק כשה-cache policy מאפשר Gzip ו-Brotli, ולא אם ה-origin כבר החזיר <code>Content-Encoding</code>. אם <code>curl -sI -H 'Accept-Encoding: br' URL</code> לא מראה <code>content-encoding</code>, בדוק את שלושת אלה לפני שאתה מאשים את הדפדפן.</blockquote>
<p>קבצים קטנים עוזרים רק אחרי שהחיבור פתוח, ולפתוח אותו לוקח יותר זמן ממה שנדמה.</p>`
        )
      },
      {
        h: T("Open fewer connections, and open the important ones early", "לפתוח פחות חיבורים, ואת החשובים לפתוח מוקדם"),
        body: T(
          `<p>Every new origin (a different host name) costs DNS, TCP and TLS before the first byte arrives. On a phone with a round trip of 150 ms that's 300-450 ms of waiting. So infrastructure has three moves: <strong>use fewer origins</strong>, <strong>reuse connections</strong>, and <strong>start the unavoidable ones early</strong>.</p>
<p>The version of HTTP decides how well a connection is used:</p>
<ul>
<li><strong>HTTP/2</strong> sends all the requests to one origin over a single TCP connection. Old tricks such as domain sharding and sprite sheets are obsolete. But one lost packet stalls every stream on that connection.</li>
<li><strong>HTTP/3</strong> runs over QUIC (UDP 443). TLS 1.3 is built into a handshake of one round trip, streams don't block each other on loss, and a connection survives the switch from Wi-Fi to 4G. The CDN advertises it with <code>alt-svc: h3=":443"; ma=86400</code>, and the browser tries it on the next connection. The gain is biggest on lossy mobile networks.</li>
<li><strong>TTFB</strong> on a static host is DNS + connect + TLS + edge lookup, plus an origin fetch on a miss. Redirects add to it. Going from <code>http</code> to <code>https</code> and then to <code>www</code> is two extra round trips, and HSTS preload removes the first.</li>
</ul>
<p>To start early, you tell the browser in the <code>&lt;head&gt;</code> what it's going to need. <code>preconnect</code> only opens a connection, and <code>preload</code> already downloads the file:</p>
<pre>&lt;!-- in &lt;head&gt;, before anything else that is render-critical --&gt;
&lt;link rel="preconnect" href="https://img.shop-cdn.example" crossorigin&gt;
&lt;link rel="preload" as="image" href="/hero-1200.avif" fetchpriority="high"
      imagesrcset="/hero-800.avif 800w, /hero-1200.avif 1200w" imagesizes="100vw"&gt;
&lt;link rel="preload" as="font" type="font/woff2" href="/fonts/inter-latin-var.woff2" crossorigin&gt;</pre>
<p>Now check what the CDN really gives. Each command has the expected answer in the comment beside it:</p>
<pre># which protocol did we get, and does the CDN offer h3?
curl -sI --http2 https://www.shop.example/ -o /dev/null -w '%{http_version}\\n'      # 2
curl -sI https://www.shop.example/ | grep -i alt-svc                                # alt-svc: h3=":443"; ma=86400
curl --http3-only -sI https://www.shop.example/ -o /dev/null -w '%{http_version}\\n' # 3 (needs curl built with HTTP/3)</pre>
<p>If <code>alt-svc</code> is missing, HTTP/3 is probably off in the CDN settings.</p>
<blockquote>⚠️ Production tip: preconnect only to the 2-3 origins the first screen needs; every preconnect costs a TLS handshake that may be wasted. And preload only the LCP image and 1-2 fonts: preloading everything means nothing is prioritized. Some CDNs (Cloudflare, among others) can also send <strong>103 Early Hints</strong>, so the browser starts these fetches before the HTML even arrives.</blockquote>
<p>A fast connection to the nearest edge location is worth little if the page isn't there. How often is it?</p>`,
          `<p>כל origin חדש (כלומר שם host אחר) עולה DNS, TCP ו-TLS לפני שמגיע הבית הראשון. בטלפון עם round trip של 150 ms זו המתנה של 300 עד 450 ms. לכן לתשתית יש שלושה מהלכים: <strong>להשתמש בפחות origins</strong>, <strong>להשתמש שוב בחיבורים</strong>, <strong>ולהתחיל מוקדם את אלה שאי אפשר בלעדיהם</strong>.</p>
<p>הגרסה של HTTP קובעת כמה טוב מנצלים חיבור:</p>
<ul>
<li><strong>HTTP/2</strong> שולח את כל ה-requests ל-origin אחד על חיבור TCP יחיד. טריקים ישנים כמו domain sharding ו-sprite sheets כבר מיותרים. אבל packet אחד שאבד עוצר את כל ה-streams על החיבור הזה.</li>
<li><strong>HTTP/3</strong> רץ על QUIC (ב-UDP 443). ה-TLS 1.3 מובנה ב-handshake של round trip אחד, streams לא חוסמים אחד את השני כשיש איבוד, וחיבור שורד מעבר מ-Wi-Fi ל-4G. ה-CDN מפרסם אותו עם <code>alt-svc: h3=":443"; ma=86400</code>, והדפדפן מנסה אותו בחיבור הבא. הרווח הכי גדול ברשתות מובייל עם איבוד packets.</li>
<li><strong>TTFB</strong> ב-host סטטי הוא DNS ועוד connect ועוד TLS ועוד חיפוש ב-edge, וב-miss גם הבאה מה-origin. גם redirects מתווספים אליו. מעבר מ-<code>http</code> ל-<code>https</code> ואז ל-<code>www</code> הוא שני round trips נוספים, ו-HSTS preload מוריד את הראשון.</li>
</ul>
<p>כדי להתחיל מוקדם, אומרים לדפדפן כבר ב-<code>&lt;head&gt;</code> מה הוא עומד לצטרך. <code>preconnect</code> רק פותח חיבור, ו-<code>preload</code> כבר מוריד את הקובץ:</p>
<pre>&lt;!-- in &lt;head&gt;, before anything else that is render-critical --&gt;
&lt;link rel="preconnect" href="https://img.shop-cdn.example" crossorigin&gt;
&lt;link rel="preload" as="image" href="/hero-1200.avif" fetchpriority="high"
      imagesrcset="/hero-800.avif 800w, /hero-1200.avif 1200w" imagesizes="100vw"&gt;
&lt;link rel="preload" as="font" type="font/woff2" href="/fonts/inter-latin-var.woff2" crossorigin&gt;</pre>
<p>עכשיו בדוק מה ה-CDN נותן באמת. ליד כל פקודה, התשובה הצפויה כתובה בהערה:</p>
<pre># which protocol did we get, and does the CDN offer h3?
curl -sI --http2 https://www.shop.example/ -o /dev/null -w '%{http_version}\\n'      # 2
curl -sI https://www.shop.example/ | grep -i alt-svc                                # alt-svc: h3=":443"; ma=86400
curl --http3-only -sI https://www.shop.example/ -o /dev/null -w '%{http_version}\\n' # 3 (needs curl built with HTTP/3)</pre>
<p>אם <code>alt-svc</code> חסר, HTTP/3 כנראה כבוי בהגדרות של ה-CDN.</p>
<blockquote>⚠️ טיפ לפרודקשן: עשה preconnect רק לשניים או שלושה origins שהמסך הראשון צריך, כי כל preconnect עולה handshake של TLS שאולי ילך לפח. ועשה preload רק לתמונת ה-LCP ולפונט אחד או שניים: אם עושים preload להכול, שום דבר לא מקבל עדיפות. חלק מה-CDN-ים (בהם Cloudflare) יודעים גם לשלוח <strong>103 Early Hints</strong>, כך שהדפדפן מתחיל להביא את המשאבים האלה עוד לפני שה-HTML הגיע.</blockquote>
<p>חיבור מהיר ל-edge הקרוב לא שווה הרבה אם הדף לא נמצא שם. כמה פעמים הוא כן נמצא?</p>`
        )
      },
      {
        h: T("Is the page already at the edge? Read it in the headers", "האם הדף כבר ב-edge? קוראים את זה ב-headers"),
        body: T(
          `<p>The rules for the headers are in the lesson <a href="#/lesson/frontend-production">frontend in production</a>: hashed assets get <code>max-age=31536000, immutable</code>, and HTML gets <code>no-cache</code>. Here the question is a different one: <strong>how often does the edge answer without the origin?</strong> That share is called the hit ratio. Every miss on HTML adds the trip from the edge to the origin to that visitor's TTFB.</p>
<p>You don't have to guess, because the CDN tells you in the response. The name of the header depends on the vendor:</p>
<table>
<tr><th>CDN</th><th>Header</th><th>Values</th></tr>
<tr><td>Cloudflare</td><td><code>cf-cache-status</code></td><td>HIT, MISS, EXPIRED, REVALIDATED, DYNAMIC (not eligible for cache), BYPASS</td></tr>
<tr><td>CloudFront</td><td><code>x-cache</code>, <code>x-amz-cf-pop</code></td><td>Hit from cloudfront, Miss from cloudfront, RefreshHit from cloudfront</td></tr>
<tr><td>Vercel</td><td><code>x-vercel-cache</code></td><td>HIT, MISS, STALE, PRERENDER, REVALIDATED</td></tr>
<tr><td>Fastly / Netlify and others</td><td><code>x-cache</code> or the standard <code>cache-status</code> (RFC 9211)</td><td>HIT / MISS, plus details per cache layer</td></tr>
<tr><td>All</td><td><code>age</code></td><td>seconds the object has been in a shared cache; missing or 0 on a miss</td></tr>
</table>
<p>Ask for the same page three times and watch the status change:</p>
<pre>for i in 1 2 3; do
  curl -s -o /dev/null -D - https://www.shop.example/ | grep -iE '^(cf-cache-status|x-cache|age|cache-control):'
done
cache-control: public, max-age=0, s-maxage=300, stale-while-revalidate=86400
cf-cache-status: MISS
cf-cache-status: HIT
age: 2</pre>
<p>The first request was a miss and filled the cache, the next one was a hit, and <code>age: 2</code> says that the copy was two seconds old. If all your requests say MISS or DYNAMIC, the page isn't being cached at all, and that alone can explain a TTFB of 1.2 s.</p>
<p>The <code>cache-control</code> line in this output is a good choice for static HTML. <code>s-maxage</code> lets the CDN keep the page, while browsers still ask again each time, and you purge the CDN on deploy. <code>stale-while-revalidate</code> serves the cached copy at once and fetches a fresh one in the background. Realistic targets are a hit ratio of about 99% for hashed assets, and 90% or more for HTML on a site that purges on deploy.</p>
<blockquote>⚠️ Production tip: the most common hit-ratio killer is the cache key. Marketing links add <code>?utm_source=...&amp;fbclid=...</code>, and each unique URL is a new cache entry and a new miss. Strip tracking parameters from the cache key (cache policy query-string allowlist, a Cloudflare cache rule, or a viewer-request function) and the miss rate drops overnight.</blockquote>
<p>Now the HTML arrives quickly. But the visitor is waiting for the big picture at the top of the page.</p>`,
          `<p>הכללים של ה-headers נמצאים בשיעור <a href="#/lesson/frontend-production">על frontend בפרודקשן</a>: assets עם hash מקבלים <code>max-age=31536000, immutable</code>, ו-HTML מקבל <code>no-cache</code>. כאן השאלה אחרת: <strong>כמה פעמים ה-edge עונה בלי ה-origin?</strong> החלק הזה נקרא hit ratio. כל miss על HTML מוסיף ל-TTFB של אותו מבקר את הדרך מה-edge ל-origin.</p>
<p>לא צריך לנחש, כי ה-CDN אומר לך את זה ב-response. השם של ה-header תלוי בספק:</p>
<table>
<tr><th>CDN</th><th>Header</th><th>ערכים</th></tr>
<tr><td>Cloudflare</td><td><code>cf-cache-status</code></td><td>HIT, MISS, EXPIRED, REVALIDATED, DYNAMIC (לא מתאים ל-cache), BYPASS</td></tr>
<tr><td>CloudFront</td><td><code>x-cache</code>, <code>x-amz-cf-pop</code></td><td>Hit from cloudfront, Miss from cloudfront, RefreshHit from cloudfront</td></tr>
<tr><td>Vercel</td><td><code>x-vercel-cache</code></td><td>HIT, MISS, STALE, PRERENDER, REVALIDATED</td></tr>
<tr><td>Fastly / Netlify ואחרים</td><td><code>x-cache</code> או <code>cache-status</code> הסטנדרטי (RFC 9211)</td><td>HIT / MISS, ועוד פרטים לכל שכבת cache</td></tr>
<tr><td>כולם</td><td><code>age</code></td><td>כמה שניות האובייקט נמצא ב-cache משותף; חסר או 0 ב-miss</td></tr>
</table>
<p>בקש את אותו דף שלוש פעמים והסתכל איך הסטטוס משתנה:</p>
<pre>for i in 1 2 3; do
  curl -s -o /dev/null -D - https://www.shop.example/ | grep -iE '^(cf-cache-status|x-cache|age|cache-control):'
done
cache-control: public, max-age=0, s-maxage=300, stale-while-revalidate=86400
cf-cache-status: MISS
cf-cache-status: HIT
age: 2</pre>
<p>ה-request הראשון היה miss ומילא את ה-cache, הבא היה hit, ו-<code>age: 2</code> אומר שהעותק היה בן שתי שניות. אם כל ה-requests שלך מחזירים MISS או DYNAMIC, הדף לא נשמר ב-cache בכלל, וכבר זה לבד יכול להסביר TTFB של 1.2 s.</p>
<p>השורה <code>cache-control</code> בפלט הזה היא בחירה טובה ל-HTML סטטי. <code>s-maxage</code> מאפשר ל-CDN לשמור את הדף, בזמן שהדפדפנים עדיין שואלים מחדש בכל פעם, ואתה עושה purge ל-CDN בכל deploy. <code>stale-while-revalidate</code> מגיש מיד את העותק מה-cache ומביא עותק טרי ברקע. יעדים ריאליים הם hit ratio של בערך 99% ל-assets עם hash, ו-90% ומעלה ל-HTML באתר שעושה purge ב-deploy.</p>
<blockquote>⚠️ טיפ לפרודקשן: הרוצח הנפוץ ביותר של hit ratio הוא ה-cache key. לינקים של שיווק מוסיפים <code>?utm_source=...&amp;fbclid=...</code>, וכל URL ייחודי הוא רשומה חדשה ב-cache ו-miss חדש. הורד פרמטרים של tracking מה-cache key (רשימת query strings מותרים ב-cache policy, cache rule ב-Cloudflare, או פונקציית viewer request), וה-miss rate ירד תוך לילה.</blockquote>
<p>עכשיו ה-HTML מגיע מהר. אבל המבקר מחכה לתמונה הגדולה שבראש הדף.</p>`
        )
      },
      {
        h: T("Images and fonts: the biggest file, and the text that jumps", "תמונות ופונטים: הקובץ הכי גדול, והטקסט שקופץ"),
        body: T(
          `<p>On most content and marketing pages the LCP element is an image. And most of the layout shift comes from images without dimensions and from fonts that load late. So these two file types usually give you the largest win for the least work.</p>
<p>Here are two images from the same page, the hero at the top and a product further down. Look for the attributes that appear in one and not in the other:</p>
<pre>&lt;!-- hero (the LCP element): never lazy, highest priority --&gt;
&lt;picture&gt;
  &lt;source type="image/avif" srcset="/hero-800.avif 800w, /hero-1200.avif 1200w, /hero-2000.avif 2000w" sizes="100vw"&gt;
  &lt;source type="image/webp" srcset="/hero-800.webp 800w, /hero-1200.webp 1200w, /hero-2000.webp 2000w" sizes="100vw"&gt;
  &lt;img src="/hero-1200.jpg" width="1200" height="600" alt="Spring sale"
       fetchpriority="high" decoding="async"&gt;
&lt;/picture&gt;

&lt;!-- below the fold: lazy, still with dimensions so nothing jumps --&gt;
&lt;img src="/p/42-400.webp" srcset="/p/42-400.webp 400w, /p/42-800.webp 800w"
     sizes="(min-width: 768px) 33vw, 100vw" width="400" height="400" loading="lazy" alt="Blue mug"&gt;</pre>
<p>The hero has <code>fetchpriority="high"</code>, and the product has <code>loading="lazy"</code>. Swapping them is a common and expensive mistake. Here's what each part does:</p>
<ul>
<li><strong>Formats</strong>: AVIF is usually the smallest, WebP is the safe second, and JPEG or PNG is the fallback. Every current major browser decodes both AVIF and WebP.</li>
<li><strong><code>srcset</code> and <code>sizes</code></strong>: a phone downloads the 800 px file and not the 2000 px one. That often makes the LCP image 4 times smaller.</li>
<li><strong><code>width</code> and <code>height</code></strong> (or CSS <code>aspect-ratio</code>): the browser reserves the box before the bytes arrive, so CLS stays near 0.</li>
<li><strong><code>loading="lazy"</code></strong> on the LCP image is the most common self-inflicted LCP regression. The browser waits for layout before it even starts the download.</li>
<li><strong>Image CDNs</strong> resize the image and pick the format from the <code>Accept</code> header, so you don't build 9 files per image. Examples are Cloudflare Images (Image Transformations), Vercel Image Optimization, Netlify Image CDN, and CloudFront with an image-handler function. The response must carry <code>Vary: Accept</code>, or the wrong browser gets the wrong format.</li>
</ul>
<p>With fonts there are two problems, text that's invisible until the font arrives, and text that jumps when it's replaced. In the CSS, one line handles the first and the second <code>@font-face</code> handles the other:</p>
<pre>/* fonts: self-hosted WOFF2, subset, no invisible text, no big jump */
@font-face {
  font-family: "Inter";
  src: url("/fonts/inter-latin-var.woff2") format("woff2");
  font-weight: 100 900;
  font-display: swap;                 /* or optional: never swap after first paint */
  unicode-range: U+0000-00FF, U+2000-206F;
}
@font-face {                          /* metric-matched fallback reduces CLS on swap */
  font-family: "Inter Fallback"; src: local("Arial"); size-adjust: 107%;
}
body { font-family: "Inter", "Inter Fallback", sans-serif; }</pre>
<p><code>font-display: swap</code> shows the text at once in a fallback font. <code>size-adjust</code> stretches that fallback to about the size of the real one, so the swap barely moves anything. The file is on our own host, so there's no extra connection to open.</p>
<blockquote>💡 Real world: a landing page with LCP 3.6 s at p75: a 1.4 MB PNG hero with <code>loading="lazy"</code> from a template, and Google Fonts loaded from a third-party origin. AVIF at 180 KB with <code>srcset</code>, <code>fetchpriority="high"</code>, removing <code>lazy</code>, and self-hosted WOFF2 brought it to 1.9 s with zero code changes in the app.</blockquote>
<p>The site is fast today. How do you keep it that way when forty people push changes to it?</p>`,
          `<p>ברוב דפי התוכן והשיווק אלמנט ה-LCP הוא תמונה. ורוב הקפיצות של ה-layout מגיעות מתמונות בלי מידות ומפונטים שנטענים מאוחר. לכן שני סוגי הקבצים האלה נותנים בדרך כלל את הרווח הכי גדול בהכי מעט עבודה.</p>
<p>הנה שתי תמונות מאותו דף, תמונת ה-hero שלמעלה ומוצר בהמשך הדף. חפש את המאפיינים שמופיעים באחת ולא בשנייה:</p>
<pre>&lt;!-- hero (the LCP element): never lazy, highest priority --&gt;
&lt;picture&gt;
  &lt;source type="image/avif" srcset="/hero-800.avif 800w, /hero-1200.avif 1200w, /hero-2000.avif 2000w" sizes="100vw"&gt;
  &lt;source type="image/webp" srcset="/hero-800.webp 800w, /hero-1200.webp 1200w, /hero-2000.webp 2000w" sizes="100vw"&gt;
  &lt;img src="/hero-1200.jpg" width="1200" height="600" alt="Spring sale"
       fetchpriority="high" decoding="async"&gt;
&lt;/picture&gt;

&lt;!-- below the fold: lazy, still with dimensions so nothing jumps --&gt;
&lt;img src="/p/42-400.webp" srcset="/p/42-400.webp 400w, /p/42-800.webp 800w"
     sizes="(min-width: 768px) 33vw, 100vw" width="400" height="400" loading="lazy" alt="Blue mug"&gt;</pre>
<p>ל-hero יש <code>fetchpriority="high"</code>, ולמוצר יש <code>loading="lazy"</code>. להחליף ביניהם זו טעות נפוצה ויקרה. זה מה שכל חלק עושה:</p>
<ul>
<li><strong>פורמטים</strong>: AVIF בדרך כלל הכי קטן, WebP הוא השני הבטוח, ו-JPEG או PNG הם ה-fallback. כל הדפדפנים הגדולים העדכניים מפענחים גם AVIF וגם WebP.</li>
<li><strong><code>srcset</code> ו-<code>sizes</code></strong>: טלפון מוריד את הקובץ של 800 px, ולא את זה של 2000 px. הרבה פעמים זה מקטין את תמונת ה-LCP פי 4.</li>
<li><strong><code>width</code> ו-<code>height</code></strong> (או <code>aspect-ratio</code> ב-CSS): הדפדפן משריין את המקום לפני שהבתים מגיעים, וכך ה-CLS נשאר קרוב ל-0.</li>
<li><strong><code>loading="lazy"</code></strong> על תמונת ה-LCP היא הרגרסיה הנפוצה ביותר שאנחנו גורמים לעצמנו. הדפדפן מחכה ל-layout לפני שהוא בכלל מתחיל להוריד.</li>
<li><strong>Image CDNs</strong> משנים את גודל התמונה ובוחרים פורמט לפי ה-header של <code>Accept</code>, כך שלא צריך לבנות 9 קבצים לכל תמונה. דוגמאות: Cloudflare Images (עם Image Transformations), Vercel Image Optimization, Netlify Image CDN, וגם CloudFront עם פונקציית image handler. ה-response חייב לכלול <code>Vary: Accept</code>, אחרת הדפדפן הלא נכון מקבל את הפורמט הלא נכון.</li>
</ul>
<p>בפונטים יש שתי בעיות, טקסט שלא רואים עד שהפונט מגיע, וטקסט שקופץ כשהפונט מתחלף. ב-CSS, שורה אחת מטפלת בראשונה, וה-<code>@font-face</code> השני מטפל באחרת:</p>
<pre>/* fonts: self-hosted WOFF2, subset, no invisible text, no big jump */
@font-face {
  font-family: "Inter";
  src: url("/fonts/inter-latin-var.woff2") format("woff2");
  font-weight: 100 900;
  font-display: swap;                 /* or optional: never swap after first paint */
  unicode-range: U+0000-00FF, U+2000-206F;
}
@font-face {                          /* metric-matched fallback reduces CLS on swap */
  font-family: "Inter Fallback"; src: local("Arial"); size-adjust: 107%;
}
body { font-family: "Inter", "Inter Fallback", sans-serif; }</pre>
<p>השורה <code>font-display: swap</code> מראה את הטקסט מיד בפונט חלופי. <code>size-adjust</code> מותח את החלופי בערך לגודל של האמיתי, וכך ההחלפה כמעט לא מזיזה כלום. והקובץ יושב על ה-host שלנו, אז אין עוד חיבור לפתוח.</p>
<blockquote>💡 מהשטח: דף נחיתה עם LCP של 3.6 s ב-p75: תמונת hero בפורמט PNG של 1.4 MB עם <code>loading="lazy"</code> שהגיע מ-template, ו-Google Fonts שנטענו מ-origin חיצוני. AVIF של 180 KB עם <code>srcset</code>, <code>fetchpriority="high"</code>, הורדת ה-<code>lazy</code> ופונטים ב-WOFF2 מהשרת שלנו הביאו אותו ל-1.9 s, בלי לשנות שורת קוד באפליקציה.</blockquote>
<p>היום האתר מהיר. איך שומרים על זה כשארבעים אנשים דוחפים אליו שינויים?</p>`
        )
      },
      {
        h: T("Keeping it fast: a budget that fails the build", "לשמור על המהירות: תקציב שמפיל את ה-build"),
        body: T(
          `<p>Performance gets worse one innocent pull request at a time. A budget turns "the site feels slower" into a red check on the pull request that added 300 KB. The tool is Lighthouse CI (LHCI), which runs Lighthouse on your build and compares the results with limits you wrote down.</p>
<p>In the config, read the <code>assertions</code> block. <code>error</code> fails the build, and <code>warn</code> only prints:</p>
<pre>// lighthouserc.json
{
  "ci": {
    "collect": {
      "staticDistDir": "./dist",
      "url": ["http://localhost/", "http://localhost/product/42/"],
      "numberOfRuns": 3
    },
    "assert": {
      "assertions": {
        "categories:performance":     ["error", { "minScore": 0.9 }],
        "largest-contentful-paint":   ["error", { "maxNumericValue": 2500 }],
        "cumulative-layout-shift":    ["error", { "maxNumericValue": 0.1 }],
        "total-blocking-time":        ["warn",  { "maxNumericValue": 200 }],
        "resource-summary:script:size": ["error", { "maxNumericValue": 180000 }],
        "resource-summary:image:size":  ["warn",  { "maxNumericValue": 400000 }],
        "document-latency-insight": "error",
        "image-delivery-insight": "warn"
      }
    },
    "upload": { "target": "temporary-public-storage" }
  }
}</pre>
<p>The first four lines are results the visitor feels, the next two limit the bytes, and the last two are Lighthouse's own checks of the document (redirects, server response, compression) and of the images. The pipeline needs only one more step:</p>
<pre># .github/workflows/perf.yml (the step)
- run: npm ci &amp;&amp; npm run build
- run: npx @lhci/cli autorun
  env:
    LHCI_GITHUB_APP_TOKEN: \${{ secrets.LHCI_GITHUB_APP_TOKEN }}   # optional: status check on the PR</pre>
<p>Four things will save you confusion when the first red check arrives:</p>
<ul>
<li><strong>Several runs</strong>: lab numbers vary by 5-15% from run to run. LHCI asserts on the median by default, so use 3-5 runs.</li>
<li><strong>TBT, not INP</strong>: a lab run has no real user clicking, so Total Blocking Time stands in for INP.</li>
<li><strong>Sizes in bytes</strong>: <code>resource-summary</code> assertions use bytes. The separate <code>budget.json</code> format uses KB. It's loaded with <code>budgetsFile</code>, which can't be mixed with other assert options.</li>
<li><strong><code>staticDistDir</code></strong> tests the build output with a local server. To include what the real CDN does (compression, HTTP/3, cache), run LHCI against the preview deploy URL too.</li>
</ul>
<blockquote>⚠️ Production tip: a lab budget prevents regressions; it does not prove users are fine. Pair it with a field alert: CrUX or RUM LCP p75 per device class, checked weekly, with a ticket when it crosses 2.5 s.</blockquote>
<p>So what do you answer the marketing manager? Both numbers were true. The 97 came from a fast machine near the CDN, and the report came from phones that waited 1.2 s for the first byte. Work in the order of the request: bytes, connections, cache, images, and look at the field data again after 28 days. To go deeper into the cache part, continue to <a href="#/lesson/cdn-production">CDN in production</a>, and for the pictures see <a href="#/lesson/image-compression">image compression</a>.</p>`,
          `<p>ביצועים נשחקים pull request תמים אחד בכל פעם. תקציב הופך את "האתר מרגיש איטי יותר" ל-check אדום על ה-pull request שהוסיף 300 KB. הכלי הוא Lighthouse CI (או LHCI), שמריץ את Lighthouse על ה-build שלך ומשווה את התוצאות לגבולות שכתבת.</p>
<p>בקובץ ההגדרות, קרא את הבלוק <code>assertions</code>. המילה <code>error</code> מפילה את ה-build, ו-<code>warn</code> רק מדפיסה אזהרה:</p>
<pre>// lighthouserc.json
{
  "ci": {
    "collect": {
      "staticDistDir": "./dist",
      "url": ["http://localhost/", "http://localhost/product/42/"],
      "numberOfRuns": 3
    },
    "assert": {
      "assertions": {
        "categories:performance":     ["error", { "minScore": 0.9 }],
        "largest-contentful-paint":   ["error", { "maxNumericValue": 2500 }],
        "cumulative-layout-shift":    ["error", { "maxNumericValue": 0.1 }],
        "total-blocking-time":        ["warn",  { "maxNumericValue": 200 }],
        "resource-summary:script:size": ["error", { "maxNumericValue": 180000 }],
        "resource-summary:image:size":  ["warn",  { "maxNumericValue": 400000 }],
        "document-latency-insight": "error",
        "image-delivery-insight": "warn"
      }
    },
    "upload": { "target": "temporary-public-storage" }
  }
}</pre>
<p>ארבע השורות הראשונות הן תוצאות שהמבקר מרגיש, השתיים הבאות מגבילות את הבתים, והשתיים האחרונות הן בדיקות של Lighthouse עצמו למסמך (redirects, תגובת השרת, דחיסה) ולתמונות. ב-pipeline צריך רק עוד צעד אחד:</p>
<pre># .github/workflows/perf.yml (the step)
- run: npm ci &amp;&amp; npm run build
- run: npx @lhci/cli autorun
  env:
    LHCI_GITHUB_APP_TOKEN: \${{ secrets.LHCI_GITHUB_APP_TOKEN }}   # optional: status check on the PR</pre>
<p>ארבעה דברים יחסכו לך בלבול כשיגיע ה-check האדום הראשון:</p>
<ul>
<li><strong>כמה ריצות</strong>: מספרי lab משתנים ב-5% עד 15% בין ריצות. LHCI בודק את החציון כברירת מחדל, אז הרץ 3 עד 5 פעמים.</li>
<li><strong>TBT, לא INP</strong>: בריצת lab אין משתמש אמיתי שלוחץ, ולכן Total Blocking Time מחליף את ה-INP.</li>
<li><strong>גדלים בבתים</strong>: הבדיקות של <code>resource-summary</code> הן בבתים. הפורמט הנפרד של <code>budget.json</code> הוא ב-KB. טוענים אותו עם <code>budgetsFile</code>, שאי אפשר לשלב עם אפשרויות assert אחרות.</li>
<li><strong><code>staticDistDir</code></strong> בודק את תוצר ה-build עם שרת מקומי. כדי לכלול את מה שה-CDN האמיתי עושה (דחיסה, HTTP/3, cache), הרץ את LHCI גם מול ה-URL של ה-preview deploy.</li>
</ul>
<blockquote>⚠️ טיפ לפרודקשן: תקציב lab מונע רגרסיות, והוא לא מוכיח שלמשתמשים טוב. הצמד אליו התראה מה-field על ה-LCP ב-p75, מ-CrUX או מ-RUM לכל סוג מכשיר: בדיקה כל שבוע, ו-ticket כשהוא עובר 2.5 s.</blockquote>
<p>אז מה עונים למנהל השיווק? שני המספרים היו נכונים. ה-97 הגיע ממכונה מהירה שקרובה ל-CDN, והדוח הגיע מטלפונים שחיכו 1.2 s לבית הראשון. עבוד לפי הסדר של ה-request: בתים, חיבורים, cache, תמונות, והסתכל שוב על ה-field data אחרי 28 יום. כדי להעמיק בחלק של ה-cache, המשך אל <a href="#/lesson/cdn-production">השיעור על CDN בפרודקשן</a>, ולתמונות ראה את <a href="#/lesson/image-compression">השיעור על דחיסת תמונות</a>.</p>`
        )
      }
    ],
    diagram: `phone (150 ms RTT) ---DNS---TCP+TLS (h2) or QUIC 1-RTT (h3)---> CDN PoP
   GET /            <-- HTML  [cf-cache-status: HIT, br]          TTFB ~ 0.2 s
   preconnect img.cdn, preload hero.avif (fetchpriority=high), preload font.woff2
   GET /hero-800.avif   <-- 60 KB [Vary: Accept]   ==> LCP  (good <= 2.5 s p75)
   GET /assets/app-3f9a1c.js <-- br, immutable     ==> hydrate ==> INP
   <img width height> reserved boxes                ==> CLS ~ 0

field:  CrUX (28 days) + web-vitals RUM (today)  -> the truth
lab:    Lighthouse / LHCI budgets on every PR    -> the alarm`,
    handsOn: [
      { cmd: "curl -sI -H 'Accept-Encoding: br, gzip' https://www.shop.example/assets/app.js | grep -iE 'content-encoding|vary|cache-control'",
        what: T("Check that JS is served with Brotli, varies on Accept-Encoding and is cached as immutable.",
                "לבדוק ש-JS מוגש עם Brotli, עם Vary על Accept-Encoding, ונשמר ב-cache כ-immutable.") },
      { cmd: "curl -s -o /dev/null -w 'http=%{http_version} dns=%{time_namelookup} connect=%{time_connect} tls=%{time_appconnect} ttfb=%{time_starttransfer} size=%{size_download}\\n' https://www.shop.example/",
        what: T("Break TTFB into DNS, connect and TLS from your machine, and see the protocol version you got.",
                "לפרק את ה-TTFB ל-DNS, connect ו-TLS מהמכונה שלך, ולראות באיזו גרסת פרוטוקול קיבלת.") },
      { cmd: "for i in 1 2 3; do curl -s -o /dev/null -D - 'https://www.shop.example/?utm_source=test' | grep -iE 'cf-cache-status|x-cache|x-vercel-cache|age'; done",
        what: T("See whether a tracking parameter turns HTML into a cache miss: MISS on every new utm value means it is in the cache key.",
                "לראות אם פרמטר tracking הופך HTML ל-cache miss. אם כל ערך utm חדש מחזיר MISS, הפרמטר נמצא בתוך ה-cache key.") },
      { cmd: "curl -s 'https://www.googleapis.com/pagespeedonline/v5/runPagespeed?url=https://www.shop.example/&strategy=mobile&category=performance' | jq '.loadingExperience.metrics | map_values(.percentile)'",
        what: T("Pull CrUX field p75 values through the PageSpeed Insights API (no key needed for light use).",
                "למשוך את ערכי ה-p75 מה-field של CrUX דרך ה-API של PageSpeed Insights (לשימוש קל לא צריך key).") },
      { cmd: "npx @lhci/cli autorun --collect.numberOfRuns=3",
        what: T("Run Lighthouse CI locally with the lighthouserc.json in the repo: collect, assert against the budgets, upload the report.",
                "להריץ Lighthouse CI מקומית עם ה-lighthouserc.json שב-repo: איסוף, בדיקה מול התקציבים, העלאת הדוח.") }
    ],
    mnemonic: T(
      "Squeeze, reuse, cache, size, budget: Brotli the text, one fast connection, HIT at the edge, right-size every image, and let CI say no.",
      "לדחוס, למחזר, לשמור, להתאים, לתקצב: Brotli לטקסט, חיבור מהיר אחד, HIT ב-edge, גודל נכון לכל תמונה, ו-CI שיודע להגיד לא."
    ),
    pitfalls: [
      T("Putting loading=\"lazy\" on the hero image: the LCP image waits for layout before downloading, often adding 0.5-1 s.",
        "לשים loading=\"lazy\" על תמונת ה-hero: תמונת ה-LCP מחכה ל-layout לפני שהיא מתחילה לרדת, והרבה פעמים זה מוסיף 0.5-1 s."),
      T("Trusting one Lighthouse score from a fast CI runner: the lab is one device on one network; decide with CrUX or RUM p75 per device and country.",
        "לסמוך על ציון Lighthouse אחד מ-runner מהיר של CI: ה-lab הוא מכשיר אחד ברשת אחת; מחליטים לפי p75 מ-CrUX או מ-RUM לכל מכשיר ומדינה."),
      T("Leaving tracking query strings in the CDN cache key: every marketing click becomes a cache miss and TTFB jumps for exactly the users you paid to bring.",
        "להשאיר query strings של tracking ב-cache key של ה-CDN: כל קליק משיווק הופך ל-cache miss, וה-TTFB קופץ בדיוק למשתמשים ששילמת כדי להביא."),
      T("Images without width/height or aspect-ratio, and web fonts without a matched fallback: content jumps when they arrive and CLS goes above 0.1.",
        "תמונות בלי width/height או aspect-ratio, ופונטים בלי fallback מותאם: התוכן קופץ כשהם מגיעים וה-CLS עובר את 0.1.")
    ],
    interview: [
      {
        q: T("CrUX says LCP p75 is 3.2 s on phones for a static marketing site. Where do you look, in order?",
             "CrUX אומר שה-LCP ב-p75 הוא 3.2 s בטלפונים באתר שיווק סטטי. איפה אתה מסתכל, ולפי איזה סדר?"),
        a: T("TTFB first (CrUX TTFB p75, curl timings, cache-status headers): misses, redirects, a far origin. Then the LCP resource: which element it is, its bytes (format, srcset), whether it is lazy or discovered late (needs preload / fetchpriority), and whether it comes from a third-party origin without preconnect. Then render-blocking CSS and fonts. JS is rarely the main LCP cause on a static page.",
           "קודם TTFB (TTFB ב-p75 מ-CrUX, תזמונים של curl, headers של cache status), ומחפשים misses, redirects ו-origin רחוק. אחר כך משאב ה-LCP: איזה אלמנט זה, כמה בתים (פורמט, srcset), האם הוא lazy או מתגלה מאוחר (צריך preload או fetchpriority), והאם הוא מגיע מ-origin חיצוני בלי preconnect. אחר כך CSS ופונטים שחוסמים רינדור. בדף סטטי JS הוא רק לעיתים רחוקות הסיבה העיקרית ל-LCP.")
      },
      {
        q: T("Why pre-compress with Brotli at build time if the CDN can compress for you?",
             "למה לדחוס מראש עם Brotli בזמן ה-build אם ה-CDN יכול לדחוס בשבילך?"),
        a: T("The CDN compresses on the fly at a fast, lower level to keep latency down. A build can spend seconds per file on level 11 once, giving smaller files on every download, with zero CPU at request time. Hashed assets never change, so the cost is paid once.",
           "ה-CDN דוחס תוך כדי ברמה מהירה ונמוכה כדי לשמור על latency נמוך. build יכול להשקיע שניות לכל קובץ ברמה 11 פעם אחת, ולקבל קבצים קטנים יותר בכל הורדה, בלי CPU בזמן ה-request. assets עם hash לא משתנים, אז משלמים פעם אחת.")
      }
    ],
    quiz: [
      {
        q: T("Which source should decide whether a release made users' LCP worse?", "איזה מקור צריך להכריע אם release החמיר את ה-LCP של המשתמשים?"),
        options: [T("One Lighthouse run in CI", "ריצת Lighthouse אחת ב-CI"), T("Field data at p75 (RUM with web-vitals, then CrUX)", "field data ב-p75 (RUM עם web-vitals, ואחר כך CrUX)"), T("The CDN's average response time", "זמן התגובה הממוצע של ה-CDN"), T("The bundle size report", "דוח גודל ה-bundle")],
        answer: 1,
        explain: T("Core Web Vitals are judged on real users at p75. RUM sees it within hours; CrUX confirms it over its 28-day window. Lighthouse is one emulated device: good for gates and debugging.",
                   "Core Web Vitals נשפטים על משתמשים אמיתיים ב-p75. RUM רואה את זה תוך שעות; CrUX מאשר את זה לאורך חלון של 28 יום. Lighthouse הוא מכשיר מדומה אחד: טוב לשערים ולדיבוג.")
      },
      {
        q: T("Which header tells the browser that an HTTP/3 endpoint is available?", "איזה header אומר לדפדפן שיש endpoint של HTTP/3?"),
        options: [T("Upgrade: h3", "Upgrade: h3"), T("Content-Encoding: quic", "Content-Encoding: quic"), T("Vary: Alt-Protocol", "Vary: Alt-Protocol"), T("alt-svc: h3=\":443\"; ma=86400", "alt-svc: h3=\":443\"; ma=86400")],
        answer: 3,
        explain: T("The server advertises HTTP/3 with Alt-Svc; the browser keeps the hint for ma seconds and tries QUIC on UDP 443 for later connections.",
                   "השרת מפרסם HTTP/3 עם Alt-Svc; הדפדפן שומר את הרמז ל-ma שניות ומנסה QUIC על UDP 443 בחיבורים הבאים.")
      },
      {
        q: T("The hero image is the LCP element. What should it NOT have?", "תמונת ה-hero היא אלמנט ה-LCP. מה אסור שיהיה לה?"),
        options: [T("loading=\"lazy\"", "loading=\"lazy\""), T("width and height attributes", "מאפייני width ו-height"), T("fetchpriority=\"high\"", "fetchpriority=\"high\""), T("an AVIF source with srcset", "מקור AVIF עם srcset")],
        answer: 0,
        explain: T("Lazy loading delays the download until layout decides the image is near the viewport, which pushes LCP later. The other three all help LCP or CLS.",
                   "Lazy loading מעכב את ההורדה עד שה-layout מחליט שהתמונה קרובה ל-viewport, וזה דוחף את ה-LCP מאוחר יותר. שלושת האחרים עוזרים ל-LCP או ל-CLS.")
      },
      {
        q: T("Lighthouse CI runs in a lab with no real clicks. Which metric is the lab stand-in for INP?", "Lighthouse CI רץ ב-lab בלי קליקים אמיתיים. איזה מדד מחליף שם את INP?"),
        options: [T("First Contentful Paint", "First Contentful Paint"), T("Speed Index", "Speed Index"), T("Total Blocking Time", "Total Blocking Time"), T("Cumulative Layout Shift", "Cumulative Layout Shift")],
        answer: 2,
        explain: T("TBT sums the blocking part of long main-thread tasks during load; long tasks are what make interactions slow, so TBT tracks INP risk in the lab.",
                   "TBT סוכם את החלק החוסם של long tasks ב-main thread בזמן הטעינה; long tasks הם מה שהופך אינטראקציות לאיטיות, אז TBT מייצג ב-lab את הסיכון ל-INP.")
      }
    ],
    related: ["js-runtime-browser", "frontend-production", "cdn-production", "net-http-caching", "pr-http-versions", "s3-cloudfront-static-site", "static-platforms-compare", "obs-profiling-synthetics", "compression-in-infra", "image-compression"]
  });

  /* ------------------------------------------------------------------ */
  INFRA.glossary.push(
    { term: "WinterTC", track: "architecture", aliases: ["WinterCG", "TC55"],
      def: T("Ecma TC55, the successor of the WinterCG community group: standardizes a minimum common Web API (fetch, Request/Response, URL, streams, crypto.subtle) for server-side JavaScript runtimes so code ports between them.",
             "הוועדה TC55 של Ecma, היורשת של קבוצת הקהילה WinterCG: מתקננת minimum common Web API (fetch, Request/Response, URL, streams, crypto.subtle) ל-runtimes של JavaScript בצד השרת, כדי שקוד יעבור ביניהם."),
      lesson: "edge-compute-compare" },
    { term: "Smart Placement", track: "architecture",
      def: T("A Cloudflare Workers setting that runs the Worker near the backend it talks to most, instead of near the user, when that cuts total latency (e.g. several DB round trips).",
             "הגדרה של Cloudflare Workers שמריצה את ה-Worker ליד ה-backend שהוא מדבר איתו הכי הרבה, במקום ליד המשתמש, כשזה מקצר את ה-latency הכולל (למשל כמה round trips ל-DB)."),
      lesson: "edge-compute-compare" },
    { term: "Server-Timing", track: "observability", aliases: ["Server-Timing header"],
      def: T("An HTTP response header that reports named server-side phases and durations (edge;dur=2, db;dur=180); DevTools and the Resource Timing API show it, so you can see where TTFB went.",
             "header של HTTP response שמדווח על שלבים בצד השרת עם שמות ומשכים (edge;dur=2, db;dur=180); ה-DevTools וה-Resource Timing API מציגים אותו, כך שרואים לאן הלך ה-TTFB."),
      lesson: "edge-compute-compare" },
    { term: "CrUX", track: "web", aliases: ["Chrome UX Report", "Chrome User Experience Report"],
      def: T("Google's public dataset of real Chrome users' Core Web Vitals and TTFB, aggregated over a rolling 28 days per origin or URL and form factor; it is the field data Google Search uses.",
             "ה-dataset הציבורי של Google עם Core Web Vitals ו-TTFB של משתמשי Chrome אמיתיים, מצטבר על חלון מתגלגל של 28 יום לפי origin או URL ולפי סוג מכשיר; זה ה-field data ש-Google Search משתמש בו."),
      lesson: "web-perf-static-sites" },
    { term: "103 Early Hints", track: "web", aliases: ["Early Hints"],
      def: T("An informational HTTP status the server or CDN sends before the final response, listing Link preload/preconnect headers so the browser starts fetching critical assets while the HTML is still being produced.",
             "סטטוס HTTP אינפורמטיבי שהשרת או ה-CDN שולחים לפני ה-response הסופי, עם headers של Link ל-preload או preconnect, כדי שהדפדפן יתחיל להביא משאבים קריטיים בזמן שה-HTML עוד נבנה."),
      lesson: "web-perf-static-sites" },
    { term: "Lighthouse CI", track: "web", aliases: ["LHCI"],
      def: T("A CLI (lhci autorun) that runs Lighthouse several times per URL in CI and fails the build when assertions or budgets (LCP, CLS, TBT, bytes per resource type) are exceeded.",
             "CLI (lhci autorun) שמריץ Lighthouse כמה פעמים לכל URL ב-CI ומפיל את ה-build כשחורגים מ-assertions או מתקציבים (LCP, CLS, TBT, בתים לכל סוג משאב)."),
      lesson: "web-perf-static-sites" }
  );

  /* ------------------------------------------------------------------ */
  INFRA.scenarios.push({
    id: "edge-function-db-latency",
    icon: "🌏",
    title: T("SSR moved to the edge, and p95 got worse", "SSR עבר ל-edge, וה-p95 החמיר"),
    start: "s1",
    steps: {
      s1: {
        text: T(
          "Thursday 11:05. Yesterday the web team moved product-page SSR and the /api/cart route from a regional Node service in us-east-1 to an edge runtime, to be \"closer to users\". The latency SLO alert fires: p95 for /product/* went from 310 ms to 940 ms. Errors are flat. Product managers in Sydney and Frankfurt say pages \"hang\" before showing anything.",
          "יום חמישי, 11:05. אתמול צוות ה-web העביר את ה-SSR של דפי המוצר ואת ה-route של /api/cart משירות Node אזורי ב-us-east-1 ל-edge runtime, כדי להיות \"קרוב יותר למשתמשים\". התראת SLO על latency קופצת: ה-p95 של /product/* עלה מ-310 ms ל-940 ms. השגיאות יציבות. מנהלי מוצר בסידני ובפרנקפורט אומרים שהדפים \"נתקעים\" לפני שמשהו מופיע."
        ),
        data: `p95 latency /product/*  (by client region, before -> after deploy)
  us-east   180 ms ->  160 ms
  eu-west   290 ms ->  690 ms
  ap-sydney 520 ms -> 1480 ms
error rate 0.2% -> 0.2%      CPU per request (edge) p95: 6 ms
DB: Postgres primary in us-east-1, no read replicas`,
        choices: [
          { label: T("Get a per-phase breakdown: Server-Timing headers and a trace for a slow Sydney request", "לקבל פירוק לפי שלבים: headers של Server-Timing ו-trace של request איטי מסידני"), next: "s2", score: 15,
            feedback: T("Right. Latency that grows with distance from us-east-1, while us-east itself got faster, is a strong hint. Confirm where the time goes before changing anything.", "נכון. latency שגדל עם המרחק מ-us-east-1, כשב-us-east עצמו הוא דווקא השתפר, הוא רמז חזק. קודם מאשרים לאן הולך הזמן, ורק אז משנים משהו.") },
          { label: T("Scale the Postgres instance up two sizes", "להגדיל את ה-instance של Postgres בשתי מדרגות"), next: "s2", score: -10,
            feedback: T("The DB isn't the bottleneck: us-east users got faster and CPU is low. A bigger DB costs money and changes nothing about the distance.", "ה-DB הוא לא צוואר הבקבוק: משתמשי us-east דווקא קיבלו שיפור, וה-CPU נמוך. DB גדול יותר עולה כסף ולא משנה כלום במרחק.") },
          { label: T("Roll back to the regional service right away", "לעשות rollback לשירות האזורי מיד"), next: "s2", score: 5,
            feedback: T("A valid mitigation if the SLO burn is severe, but grab a trace first (one minute) so the team learns why, or the same move will be tried again next quarter.", "mitigation לגיטימי אם קצב שריפת ה-SLO חמור, אבל קודם תתפוס trace (דקה אחת), כדי שהצוות ילמד למה. אחרת ינסו את אותו מהלך שוב ברבעון הבא.") }
        ]
      },
      s2: {
        text: T(
          "You curl a product page from a Sydney test box and pull the matching trace.",
          "אתה מריץ curl על דף מוצר מתיבת בדיקה בסידני, ומושך את ה-trace התואם."
        ),
        data: `$ curl -s -o /dev/null -D - https://www.shop.example/product/42 | grep -iE 'server-timing|x-edge-pop'
x-edge-pop: SYD
server-timing: edge;dur=3, db-connect;dur=612, q-product;dur=204, q-price;dur=201, q-stock;dur=206, q-reviews;dur=203, render;dur=9

trace 7f3c...  GET /product/42   total 1441 ms   (edge PoP: SYD)
  |- db.connect  (TCP + TLS + SCRAM auth to db.us-east-1)   612 ms
  |- SELECT product ...                                     204 ms
  |- SELECT price ...       (starts after product returns)  201 ms
  |- SELECT stock ...       (starts after price returns)    206 ms
  |- SELECT reviews ...                                     203 ms
  '- render                                                   9 ms`,
        choices: [
          { label: T("Sequential round trips from Sydney to us-east-1, plus a fresh DB connection per request: ~3 RTTs to connect and 4 queries x ~200 ms", "round trips סדרתיים מסידני ל-us-east-1, ועוד חיבור DB חדש בכל request: ~3 RTTs לחיבור ו-4 queries כפול ~200 ms"), next: "s3", score: 15,
            feedback: T("Exactly. Edge CPU is 3 + 9 ms; everything else is the ocean, paid 7 times per request. The old regional service paid it once (user to us-east-1) and had a warm pool.", "בדיוק. ה-CPU ב-edge הוא 3 ועוד 9 ms; כל השאר הוא האוקיינוס, שמשלמים עליו 7 פעמים בכל request. השירות האזורי הישן שילם עליו פעם אחת (מהמשתמש ל-us-east-1) והיה לו pool חם.") },
          { label: T("Cold starts on the edge runtime", "cold starts ב-edge runtime"), next: "s3", score: -5,
            feedback: T("Edge isolates start in milliseconds and the trace shows 3 ms of edge time. The time is in db.connect and the queries.", "isolates ב-edge עולים במילישניות, וה-trace מראה 3 ms של זמן edge. הזמן נמצא ב-db.connect וב-queries.") },
          { label: T("Slow SQL: add indexes", "SQL איטי: להוסיף אינדקסים"), next: "s3", score: -5,
            feedback: T("Each query takes ~200 ms from Sydney and ~1 ms from us-east (where p95 improved). That's network RTT, not query plans.", "כל query לוקח ~200 ms מסידני ו-~1 ms מ-us-east (שם ה-p95 השתפר). זה RTT של רשת, לא query plans.") }
        ]
      },
      s3: {
        text: T(
          "You need p95 back under the SLO today, without throwing away the edge work. What is the first fix?",
          "צריך להחזיר את ה-p95 מתחת ל-SLO היום, בלי לזרוק את העבודה על ה-edge. מה התיקון הראשון?"
        ),
        data: `options on the table
  a) run the SSR function in/near us-east-1 (placement / regions pin), keep the edge for routing + auth + cache
  b) put a connection pooler in front of Postgres (removes db-connect, keeps 4 x RTT)
  c) raise the edge CPU limit
  d) move Postgres to ap-southeast-2`,
        choices: [
          { label: T("(a) Run the data-heavy function next to the DB: Smart Placement / regions pin, and keep the edge layer data-free", "(a) להריץ את הפונקציה כבדת ה-data ליד ה-DB בעזרת Smart Placement או הצמדת regions, ולהשאיר את שכבת ה-edge בלי data"), next: "s4", score: 15,
            feedback: T("One long hop (user to edge to us-east-1) instead of seven. Sydney goes back to ~one RTT plus a few ms of queries over a warm pool.", "קפיצה ארוכה אחת (משתמש ל-edge ול-us-east-1) במקום שבע. סידני חוזרת לבערך RTT אחד ועוד כמה ms של queries על pool חם.") },
          { label: T("(b) Only add a pooler (Hyperdrive, PgBouncer, RDS Proxy)", "(b) רק להוסיף pooler (Hyperdrive, PgBouncer, RDS Proxy)"), next: "s4", score: 5,
            feedback: T("It removes the ~600 ms connect, a real win, but 4 sequential queries still cost ~800 ms from Sydney. Good together with batching or placement, not alone.", "זה מוריד את ה-connect של ~600 ms, רווח אמיתי, אבל 4 queries סדרתיים עדיין עולים ~800 ms מסידני. טוב ביחד עם איחוד queries או placement, לא לבד.") },
          { label: T("(c) Raise the CPU limit", "(c) להעלות את מגבלת ה-CPU"), next: "lose", score: -15,
            feedback: T("CPU per request is 12 ms. More CPU budget does nothing for 1.4 s of waiting on the network.", "CPU ל-request הוא 12 ms. עוד תקציב CPU לא עושה כלום ל-1.4 s של המתנה לרשת.") },
          { label: T("(d) Move the primary to Sydney", "(d) להעביר את ה-primary לסידני"), next: "lose", score: -15,
            feedback: T("Now Frankfurt and us-east pay the ocean instead, and you've started a database migration during an incident.", "עכשיו פרנקפורט ו-us-east משלמים על האוקיינוס במקום, והתחלת מיגרציה של database באמצע אירוע.") }
        ]
      },
      s4: {
        text: T(
          "p95 is back to 300 ms. In the postmortem, what do you propose so product pages are fast everywhere for the long term?",
          "ה-p95 חזר ל-300 ms. ב-postmortem, מה אתה מציע כדי שדפי המוצר יהיו מהירים בכל מקום לאורך זמן?"
        ),
        data: `after fix: p95 us-east 170 ms | eu-west 280 ms | ap-sydney 470 ms
product pages: 92% of traffic is anonymous, product data changes a few times a day`,
        choices: [
          { label: T("Cache anonymous product pages at the edge (s-maxage + stale-while-revalidate, purge on product change), batch the 4 queries into one, and add Server-Timing to every route", "לשמור דפי מוצר אנונימיים ב-cache ב-edge (s-maxage ועוד stale-while-revalidate, purge כשמוצר משתנה), לאחד את 4 ה-queries לאחד, ולהוסיף Server-Timing לכל route"), next: "win", score: 15,
            feedback: T("92% of requests then never leave the PoP, the rest pay one RTT, and the next regression is visible in a header.", "כך 92% מה-requests לא יוצאים מה-PoP בכלל, השאר משלמים RTT אחד, והרגרסיה הבאה נראית ב-header.") },
          { label: T("Declare the edge a failure and remove the CDN layer", "להכריז שה-edge נכשל ולהוריד את שכבת ה-CDN"), next: "lose", score: -10,
            feedback: T("The CDN and edge auth/routing were never the problem. Throwing them away gives up the biggest win: cached pages for anonymous users.", "ה-CDN וה-auth והניתוב ב-edge אף פעם לא היו הבעיה. לזרוק אותם זה לוותר על הרווח הכי גדול: דפים מה-cache למשתמשים אנונימיים.") }
        ]
      },
      win: {
        text: T(
          "Resolved. You proved the cause with Server-Timing and a trace (sequential cross-ocean round trips plus per-request DB connects), moved the data-heavy code next to the data, kept the edge for auth, routing and caching, and turned most product traffic into edge cache hits. The postmortem rule: count round trips to data before moving code to the edge.",
          "נפתר. הוכחת את הסיבה עם Server-Timing ו-trace (round trips סדרתיים מעבר לאוקיינוס ועוד חיבור DB חדש בכל request), העברת את הקוד כבד ה-data ליד ה-data, השארת את ה-edge ל-auth, ניתוב ו-cache, והפכת את רוב תעבורת המוצרים ל-cache hits ב-edge. הכלל מה-postmortem: סופרים round trips ל-data לפני שמעבירים קוד ל-edge."
        ),
        end: "win"
      },
      lose: {
        text: T(
          "Latency is still bad, or the fix created a new problem. The cause was never CPU, DB size or the CDN: it was how many times each request crossed an ocean to reach one database. Measure the phases, then move compute to the data or the data (cached) to the edge.",
          "ה-latency עדיין גרוע, או שהתיקון יצר בעיה חדשה. הסיבה אף פעם לא הייתה CPU, גודל ה-DB או ה-CDN: היא הייתה כמה פעמים כל request חצה אוקיינוס כדי להגיע ל-database אחד. מודדים את השלבים, ואז מזיזים את ה-compute ל-data, או את ה-data (ב-cache) ל-edge."
        ),
        end: "lose"
      }
    },
    lessons: ["edge-compute-compare", "cloudflare-workers-edge-stack", "web-perf-static-sites"]
  });
})();
