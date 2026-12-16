/* Progressive Web Apps: how they work, limits against native apps, caching, offline sync and updates.
   Plus a path that joins PWA, HTTP status codes, network errors and real-time protocols. */
window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };
(function () {
const b = (en, he) => ({ en, he });
const pre = (s) => "<pre>" + s.trim().replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;") + "</pre>";
const sec = (hEn, hHe, en, he) => ({ h: b(hEn, hHe), body: b(en, he) });
const G = (term, track, lesson, en, he) => INFRA.glossary.push({ term, track, lesson, def: b(en, he) });

const MANIFEST = pre(`
<link rel="manifest" href="/manifest.webmanifest">

{
  "name": "Field Reports",
  "short_name": "Reports",
  "id": "/",
  "start_url": "/?source=app",
  "display": "standalone",
  "theme_color": "#006b4a",
  "background_color": "#ffffff",
  "icons": [
    { "src": "/icon-192.png", "sizes": "192x192", "type": "image/png" },
    { "src": "/icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any maskable" }
  ]
}`);
const SW = pre(`
// sw.js, served from the root so that it controls the whole site
const VERSION = "v42";                        // the build writes this
const SHELL = ["/", "/offline.html", "/app.3f9c.js", "/style.81aa.css"];

self.addEventListener("install", e =>
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL))));

self.addEventListener("activate", e =>
  e.waitUntil(caches.keys().then(keys =>
    Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))));

self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.pathname.startsWith("/api/")) return;  // go to the network
  if (e.request.mode === "navigate") {                    // pages: network first
    e.respondWith(fetch(e.request).catch(() => caches.match("/offline.html")));
    return;
  }
  e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request)));  // files: cache first
});`);
const UPDATE = pre(`
// page code
const reg = await navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" });

const offer = w => showBanner("A new version is ready", () => w.postMessage("activate-now"));
if (reg.waiting && navigator.serviceWorker.controller) offer(reg.waiting);
reg.addEventListener("updatefound", () => {
  const w = reg.installing;
  w.addEventListener("statechange", () => {
    if (w.state === "installed" && navigator.serviceWorker.controller) offer(w);
  });
});
const hadController = !!navigator.serviceWorker.controller;
let reloading = false;
navigator.serviceWorker.addEventListener("controllerchange", () => {
  if (hadController && !reloading) { reloading = true; location.reload(); }
});
setInterval(() => reg.update(), 60 * 60 * 1000);   // for tabs that stay open all day

// sw.js
self.addEventListener("message", e => { if (e.data === "activate-now") self.skipWaiting(); });`);
const OUTBOX = pre(`
async function saveReport(report) {
  const op = { id: crypto.randomUUID(), type: "report.create", body: report,
               createdAt: Date.now(), tries: 0 };
  await db.transaction(["reports", "outbox"], tx => {      // both or none
    tx.put("reports", { ...report, sync: "pending" });
    tx.put("outbox", op);
  });
  flush();                                                 // try now, don't wait for it
}

async function flush() {
  for (const op of await db.getAll("outbox", { orderBy: "createdAt" })) {
    let res;
    try {
      res = await fetch("/api/ops", { method: "POST", signal: AbortSignal.timeout(10000),
        headers: { "Content-Type": "application/json", "Idempotency-Key": op.id },
        body: JSON.stringify(op) });
    } catch { return retryLater(); }                       // no network: keep everything
    if (res.ok)                  await db.done(op);
    else if (res.status === 401) return askLogin();        // keep the work
    else if (res.status === 409) await db.markConflict(op, await res.json());
    else if (res.status === 429 || res.status >= 500) return retryLater(res);
    else                         await db.markFailed(op);  // 400, 422: show it to the user
  }
}
window.addEventListener("online", flush);
document.addEventListener("visibilitychange", () => document.visibilityState === "visible" && flush());`);

INFRA.lessons.push({
  id: "pwa-how-it-works", track: "web", order: 61, icon: "📲", level: 2, minutes: 12,
  title: b("PWA: How a Website Becomes an App, and Where It Stops", "PWA: איך אתר הופך לאפליקציה, ואיפה זה נגמר"),
  tldr: b("A PWA is a website with three additions: HTTPS, a manifest (name, icon, no browser bar) and a service worker, a small script that sits between the page and the network. The worker can answer from a cache, so the app opens without internet. You ship once for all devices and without a store. The price is less access to the device, above all on iPhone.",
          "PWA הוא אתר עם שלוש תוספות: HTTPS, קובץ manifest (שם, אייקון, בלי שורת דפדפן) ו-service worker, סקריפט קטן שיושב בין הדף לרשת. ה-worker יכול לענות מתוך cache, ולכן האפליקציה נפתחת גם בלי אינטרנט. מפתחים פעם אחת לכל המכשירים ובלי חנות. המחיר הוא פחות גישה למכשיר, בעיקר ב-iPhone."),
  analogy: b("A restaurant with a waiter who remembers. The first time, the waiter goes to the kitchen for everything. Later the waiter brings water and bread from the side table at once, and walks to the kitchen only for today's fish. If the kitchen closes, you still get bread.",
             "מסעדה עם מלצר שזוכר. בפעם הראשונה הוא הולך למטבח בשביל הכול. אחר כך הוא מביא מים ולחם מהשולחן הצדדי מיד, והולך למטבח רק בשביל הדג של היום. אם המטבח נסגר, עדיין מקבלים לחם."),
  sections: [
    sec("Three parts", "שלושה חלקים",
      `<table><tr><th>Part</th><th>Gives</th></tr><tr><td><strong>HTTPS</strong></td><td>Permission to use a service worker. Only localhost is excepted.</td></tr><tr><td><strong>Manifest</strong></td><td>Name, icon, colours, opening in its own window</td></tr><tr><td><strong>Service worker</strong></td><td>Offline, caching, push</td></tr></table>${MANIFEST}<p>Chrome and Edge can show an install button. On iPhone and iPad there is no such prompt: the user opens Share and chooses Add to Home Screen. Explain that in the app itself.</p>`,
      `<table><tr><th>חלק</th><th>מה הוא נותן</th></tr><tr><td><strong>HTTPS</strong></td><td>אישור להשתמש ב-service worker. רק localhost יוצא מן הכלל.</td></tr><tr><td><strong>Manifest</strong></td><td>שם, אייקון, צבעים, פתיחה בחלון משלה</td></tr><tr><td><strong>Service worker</strong></td><td>עבודה offline, cache ו-push</td></tr></table>${MANIFEST}<p>Chrome ו-Edge יכולים להציג כפתור התקנה. ב-iPhone וב-iPad אין הצעה כזו: המשתמש פותח את תפריט השיתוף ובוחר הוספה למסך הבית. מסבירים את זה בתוך האפליקציה עצמה.</p>`),
    sec("The service worker", "ה-service worker",
      `<p>It's a script without a page. It can't touch the DOM. The browser starts it when there's an event and stops it when it's idle, so don't keep state in variables.</p>${pre(`
register -> install (fill the cache) -> waiting -> activate (clean old caches) -> fetch events`)}${SW}<p>On the first visit the page loads without it. It normally takes control from the next load.</p>`,
      `<p>זה סקריפט בלי דף. הוא לא יכול לגעת ב-DOM. הדפדפן מפעיל אותו כשיש אירוע ועוצר אותו כשאין, ולכן לא שומרים state במשתנים.</p>${pre(`
register -> install (fill the cache) -> waiting -> activate (clean old caches) -> fetch events`)}${SW}<p>בביקור הראשון הדף נטען בלעדיו. בדרך כלל הוא לוקח שליטה מהטעינה הבאה.</p>`),
    sec("Which answer for which request", "איזו תשובה לאיזו בקשה",
      `<table><tr><th>Strategy</th><th>How</th><th>Use for</th></tr><tr><td>Cache first</td><td>From the cache, and from the network only if missing</td><td>Files with a hash in the name, fonts, icons</td></tr><tr><td>Network first</td><td>Network, and the cache if it fails</td><td>The HTML page, fresh lists</td></tr><tr><td>Stale while revalidate</td><td>Cache at once, and refresh in the background</td><td>Avatars, settings, articles</td></tr><tr><td>Network only</td><td>Never from a cache</td><td>Payments, login, any POST</td></tr></table><p>Network first needs a time limit, for example 3 seconds. On a weak signal the request doesn't fail, it just hangs, and the user stares at a white screen while a good copy sits in the cache.</p><p>In a real project, use a library such as <strong>Workbox</strong>. It writes the file list and the versions for you.</p>`,
      `<table><tr><th>אסטרטגיה</th><th>איך</th><th>בשביל מה</th></tr><tr><td>Cache first</td><td>מה-cache, ומהרשת רק אם חסר</td><td>קבצים עם hash בשם, פונטים, אייקונים</td></tr><tr><td>Network first</td><td>מהרשת, ומה-cache אם היא נכשלת</td><td>דף ה-HTML, רשימות עדכניות</td></tr><tr><td>Stale while revalidate</td><td>מיד מה-cache, ומרעננים ברקע</td><td>תמונות פרופיל, הגדרות, כתבות</td></tr><tr><td>Network only</td><td>אף פעם לא מ-cache</td><td>תשלומים, התחברות, כל POST</td></tr></table><p>ל-network first צריך מגבלת זמן, למשל 3 שניות. בקליטה חלשה הבקשה לא נכשלת, היא פשוט נתקעת, והמשתמש מסתכל על מסך לבן בזמן שעותק טוב יושב ב-cache.</p><p>בפרויקט אמיתי משתמשים בספרייה כמו <strong>Workbox</strong>. היא כותבת בשבילך את רשימת הקבצים ואת הגרסאות.</p>`),
    sec("PWA or native?", "PWA או native?",
      `<table><tr><th></th><th>PWA</th><th>Native app</th></tr><tr><td>Code</td><td>One for all</td><td>One for each system, or React Native or Flutter</td></tr><tr><td>Getting an update out</td><td>Minutes, with a deploy</td><td>Store review, and users who don't update</td></tr><tr><td>Found by</td><td>A link, a search engine</td><td>A store</td></tr><tr><td>Offline</td><td>Yes, if you build it</td><td>Yes, if you build it</td></tr><tr><td>Push</td><td>Yes. On iPhone only after adding to the home screen.</td><td>Yes</td></tr><tr><td>Work in the background</td><td>Very limited</td><td>Good, within the system's rules</td></tr><tr><td>Bluetooth, NFC, USB</td><td>Partly in Chrome, not in Safari</td><td>Yes</td></tr><tr><td>Widgets, health data, location in the background</td><td>No, or close to it</td><td>Yes</td></tr><tr><td>Storage</td><td>The browser may delete it</td><td>Yours until the app is removed</td></tr><tr><td>Heavy 3D, video editing</td><td>Possible with WebGPU and WebAssembly, and harder</td><td>Best</td></tr></table><p><strong>Rule of thumb:</strong> forms, dashboards, internal tools, content and shops do well as a PWA. Choose native for background location, devices over Bluetooth, or when the store is how customers find you. You can also wrap a PWA for a store with Capacitor or a Trusted Web Activity.</p>`,
      `<table><tr><th></th><th>PWA</th><th>אפליקציית native</th></tr><tr><td>קוד</td><td>אחד לכולם</td><td>אחד לכל מערכת, או React Native או Flutter</td></tr><tr><td>הוצאת עדכון</td><td>דקות, עם deploy</td><td>בדיקה של החנות, ומשתמשים שלא מעדכנים</td></tr><tr><td>איך מוצאים אותה</td><td>קישור, מנוע חיפוש</td><td>חנות</td></tr><tr><td>Offline</td><td>כן, אם בונים את זה</td><td>כן, אם בונים את זה</td></tr><tr><td>Push</td><td>כן. ב-iPhone רק אחרי הוספה למסך הבית.</td><td>כן</td></tr><tr><td>עבודה ברקע</td><td>מוגבלת מאוד</td><td>טובה, לפי כללי המערכת</td></tr><tr><td>Bluetooth, NFC, USB</td><td>חלקית ב-Chrome, לא ב-Safari</td><td>כן</td></tr><tr><td>Widgets, נתוני בריאות, מיקום ברקע</td><td>לא, או כמעט לא</td><td>כן</td></tr><tr><td>אחסון</td><td>הדפדפן יכול למחוק אותו</td><td>שלך עד שמסירים את האפליקציה</td></tr><tr><td>תלת-ממד כבד, עריכת וידאו</td><td>אפשרי עם WebGPU ו-WebAssembly, וקשה יותר</td><td>הכי טוב</td></tr></table><p><strong>כלל אצבע:</strong> טפסים, דשבורדים, כלים פנימיים, תוכן וחנויות עובדים טוב בתור PWA. בוחרים native בשביל מיקום ברקע, מכשירי Bluetooth, או כשהחנות היא הדרך שבה לקוחות מוצאים אותך. אפשר גם לעטוף PWA לחנות עם Capacitor או Trusted Web Activity.</p>`),
    sec("What iPhone changes", "מה משתנה ב-iPhone",
      `<ul><li><strong>Push</strong> works from iOS 16.4, only for an app on the home screen, and each push must show a notification.</li><li><strong>No Background Sync.</strong> Work waits until the app is opened again.</li><li><strong>Storage:</strong> Safari may delete a site's data after seven days of browser use without a visit. Apps on the home screen are treated separately. Even so, the only safe copy is on the server.</li><li><strong>Other browsers</strong> on iPhone are mostly built on the same engine, so switching to Chrome there doesn't help.</li></ul><p>These rules change between versions. Test on a real iPhone, as an emulated one in Chrome doesn't show them.</p>`,
      `<ul><li><strong>Push</strong> עובד מ-iOS 16.4, רק לאפליקציה שעל מסך הבית, וכל push חייב להציג התראה.</li><li><strong>אין Background Sync.</strong> העבודה מחכה עד שפותחים שוב את האפליקציה.</li><li><strong>אחסון:</strong> Safari יכול למחוק נתונים של אתר אחרי שבעה ימי שימוש בדפדפן בלי ביקור. לאפליקציות שעל מסך הבית יש יחס נפרד. בכל זאת, העותק הבטוח היחיד נמצא בשרת.</li><li><strong>דפדפנים אחרים</strong> ב-iPhone בנויים ברובם על אותו מנוע, ולכן מעבר ל-Chrome שם לא עוזר.</li></ul><p>הכללים האלה משתנים בין גרסאות. בודקים על iPhone אמיתי, כי האמולציה ב-Chrome לא מראה אותם.</p>`)
  ],
  diagram: "page  --fetch-->  service worker  --cache hit-->  answer in 5 ms\n                       |\n                       '--miss-->  HTTP cache --> CDN --> server\n\nmanifest = how it looks      service worker = how it behaves",
  handsOn: [
    { cmd: "curl -sI https://example.com/sw.js | grep -i cache-control", what: b("It should say no-cache. With an old sw.js in a CDN, users stay on the old version.", "צריך להיות כתוב no-cache. עם sw.js ישן ב-CDN, המשתמשים נשארים בגרסה הישנה.") },
    { cmd: "await navigator.storage.estimate()", what: b("In the browser console: how much is used, and how much is allowed.", "ב-console של הדפדפן: כמה בשימוש וכמה מותר.") },
    { cmd: "(await navigator.serviceWorker.getRegistrations()).map(r => [r.scope, r.active?.state, !!r.waiting])", what: b("Is a worker active, and is a new one waiting?", "האם יש worker פעיל, והאם חדש מחכה?") }
  ],
  mnemonic: b("Manifest is the face, the worker is the waiter.", "ה-manifest הוא הפנים, ה-worker הוא המלצר."),
  pitfalls: [
    b("Cache first for the HTML. Users are stuck on an old version, and your fix never reaches them.", "Cache first ל-HTML. המשתמשים תקועים בגרסה ישנה, והתיקון שלך לא מגיע אליהם."),
    b("Caching answers of <code>/api/me</code>. After logout, the next person on the same device sees them. Clear caches on logout.", "לשמור ב-cache תשובות של <code>/api/me</code>. אחרי logout, האדם הבא על אותו מכשיר רואה אותן. מנקים caches ב-logout."),
    b("No way to switch it off. Prepare a worker that deletes the caches and unregisters itself, before you need it.", "בלי דרך לכבות אותו. מכינים worker שמוחק את ה-caches ומבטל את הרישום של עצמו, לפני שצריך אותו.")
  ],
  interview: [
    { q: b("The team wants an app for field workers with poor reception. PWA or native?", "הצוות רוצה אפליקציה לעובדי שטח עם קליטה חלשה. PWA או native?"), a: b("I'd ask what has to happen while the app is closed. Forms and photos that go out when the worker opens the app again: a PWA is enough and much cheaper. Tracking location all day, or uploading in the background on iPhone: native. I'd also ask if the devices are managed by the company, since then we can choose the browser and the system.", "שואלים מה חייב לקרות כשהאפליקציה סגורה. טפסים ותמונות שיוצאים כשהעובד פותח שוב את האפליקציה: PWA מספיק והרבה יותר זול. מעקב מיקום כל היום, או העלאה ברקע ב-iPhone: native. שואלים גם אם המכשירים מנוהלים על ידי החברה, כי אז אפשר לבחור את הדפדפן ואת המערכת.") }
  ],
  quiz: [
    { q: b("What lets a PWA open without internet?", "מה מאפשר ל-PWA להיפתח בלי אינטרנט?"), options: [b("The manifest", "ה-manifest"), b("HTTPS", "HTTPS"), b("The service worker with a cache", "ה-service worker עם cache"), b("The icon", "האייקון")], answer: 2, explain: b("It catches the request and answers from the cache.", "הוא תופס את הבקשה ועונה מה-cache.") },
    { q: b("Which strategy fits app.3f9c.js?", "איזו אסטרטגיה מתאימה ל-app.3f9c.js?"), options: [b("Cache first", "Cache first"), b("Network only", "Network only"), b("Network first", "Network first"), b("None, it can't be cached", "אף אחת, אי אפשר לשמור אותו")], answer: 0, explain: b("New content gets a new name, so a cached copy is never wrong.", "תוכן חדש מקבל שם חדש, ולכן העותק ב-cache אף פעם לא שגוי.") },
    { q: b("What's needed for push on iPhone?", "מה צריך בשביל push ב-iPhone?"), options: [b("Chrome", "Chrome"), b("The App Store", "App Store"), b("Nothing", "כלום"), b("The app on the home screen, and permission", "אפליקציה על מסך הבית, ואישור")], answer: 3, explain: b("From iOS 16.4. In an ordinary Safari tab it isn't available.", "מ-iOS 16.4. בלשונית רגילה של Safari זה לא זמין.") }
  ],
  related: ["pwa-offline-sync-updates", "frontend-production", "pr-realtime-protocols", "http-status-codes-complete"]
});

INFRA.lessons.push({
  id: "pwa-offline-sync-updates", track: "web", order: 62, icon: "🔄", level: 3, minutes: 14,
  title: b("Offline, Sync and New Versions: the Hard Half of a PWA", "Offline, סנכרון וגרסאות חדשות: החצי הקשה של PWA"),
  tldr: b("Three questions decide if an offline app can be trusted. Where is my work? In a local database with an outbox, and sent again until the server confirms. What if two people changed the same thing? The server detects it by a version number, and you chose a rule beforehand. How does it update? The browser compares <code>sw.js</code> byte by byte, installs the new one beside the old, and waits for you to switch.",
          "שלוש שאלות קובעות אם אפשר לסמוך על אפליקציה שעובדת offline. איפה העבודה שלי? ב-DB מקומי עם outbox, והיא נשלחת שוב עד שהשרת מאשר. מה אם שני אנשים שינו אותו דבר? השרת מזהה את זה לפי מספר גרסה, והכלל נבחר מראש. איך היא מתעדכנת? הדפדפן משווה את <code>sw.js</code> בייט בבייט, מתקין את החדש ליד הישן, ומחכה שתחליף."),
  analogy: b("A notebook on a hike. You write every day, and post the pages when you reach a village. Each page has a number, so the post office ignores a page that arrives twice. And if a friend edited page 7 at home, somebody has to decide which page 7 stays.",
             "מחברת בטיול. כותבים כל יום, ושולחים את הדפים בדואר כשמגיעים לכפר. לכל דף יש מספר, ולכן הדואר מתעלם מדף שהגיע פעמיים. ואם חבר ערך את דף 7 בבית, מישהו צריך להחליט איזה דף 7 נשאר."),
  sections: [
    sec("Where data lives", "איפה הנתונים גרים",
      `<table><tr><th>Storage</th><th>For</th><th>Note</th></tr><tr><td>Cache Storage</td><td>Files: HTML, JS, images</td><td>Request and response pairs</td></tr><tr><td><strong>IndexedDB</strong></td><td>The user's data and the outbox</td><td>A real database with transactions, also open to the worker</td></tr><tr><td>localStorage</td><td>A small setting</td><td>Blocks the page, about 5 MB, not available in the worker</td></tr><tr><td>Cookies</td><td>The session</td><td>Sent with each request</td></tr></table><p>All of it may be deleted when the disk is full. <code>navigator.storage.persist()</code> asks the browser to keep it, and the answer may be no. Show the user what hasn't been sent yet.</p>`,
      `<table><tr><th>אחסון</th><th>בשביל מה</th><th>הערה</th></tr><tr><td>Cache Storage</td><td>קבצים: HTML, JS, תמונות</td><td>זוגות של בקשה ותשובה</td></tr><tr><td><strong>IndexedDB</strong></td><td>נתוני המשתמש וה-outbox</td><td>DB אמיתי עם transactions, פתוח גם ל-worker</td></tr><tr><td>localStorage</td><td>הגדרה קטנה</td><td>חוסם את הדף, בערך 5 MB, לא זמין ב-worker</td></tr><tr><td>Cookies</td><td>ה-session</td><td>נשלחים עם כל בקשה</td></tr></table><p>הכול יכול להימחק כשהדיסק מלא. <code>navigator.storage.persist()</code> מבקש מהדפדפן לשמור, והתשובה יכולה להיות לא. מראים למשתמש מה עדיין לא נשלח.</p>`),
    sec("Writing offline: the outbox", "לכתוב בלי רשת: ה-outbox",
      `<p>Save locally first, show it at once, and send later. The code uses a small helper <code>db</code> around IndexedDB.</p>${OUTBOX}<ul><li><strong>The id is created on the device.</strong> If the answer got lost, the same id is sent again and the server doesn't create a second report.</li><li><strong>Don't trust <code>navigator.onLine</code>.</strong> True means only that there's some network, perhaps a hotel login page. The real test is a request that succeeds.</li><li><strong>Background Sync</strong> can send after the tab is closed, in Chrome and Edge. Safari and Firefox don't have it, so also send on opening.</li><li>Only one tab should send at a time. <code>navigator.locks.request("outbox", flush)</code> takes care of it.</li></ul>`,
      `<p>קודם שומרים מקומית, מציגים מיד, ושולחים אחר כך. הקוד משתמש בעטיפה קטנה בשם <code>db</code> מעל IndexedDB.</p>${OUTBOX}<ul><li><strong>ה-id נוצר על המכשיר.</strong> אם התשובה הלכה לאיבוד, נשלח שוב אותו id והשרת לא יוצר דוח שני.</li><li><strong>לא סומכים על <code>navigator.onLine</code>.</strong> הערך true אומר רק שיש רשת כלשהי, אולי דף התחברות של מלון. הבדיקה האמיתית היא בקשה שמצליחה.</li><li><strong>Background Sync</strong> יכול לשלוח אחרי שהלשונית נסגרה, ב-Chrome וב-Edge. ב-Safari וב-Firefox הוא לא קיים, ולכן שולחים גם בפתיחה.</li><li>רק לשונית אחת צריכה לשלוח בכל רגע. <code>navigator.locks.request("outbox", flush)</code> דואג לזה.</li></ul>`),
    sec("Two people, one record", "שני אנשים, רשומה אחת",
      `<p>Each record has a version. The client sends the version that it started from, and the server refuses if it has moved on:</p>${pre(`
PUT /api/reports/81      If-Match: "v7"
-> 412 Precondition Failed      the server is already at v9`)}<table><tr><th>Rule</th><th>Good for</th><th>Risk</th></tr><tr><td>Last write wins</td><td>A status, a setting</td><td>One change disappears silently</td></tr><tr><td>Merge by field</td><td>Forms: Dana changed the phone, Yossi the address</td><td>Fields that depend on each other</td></tr><tr><td>Ask the user</td><td>Text, prices</td><td>People click anything to get on</td></tr><tr><td>Send actions and not results</td><td>\"Add 3\" and not \"stock = 12\"</td><td>More design</td></tr><tr><td>CRDT (Yjs, Automerge)</td><td>Editing a document together</td><td>Size and complexity</td></tr></table><p>Don't decide by the device's clock. It may be wrong by hours. Let the server give the order.</p><p>For reading changes, ask \"what's new since cursor 5531?\" and not for the whole list. The server must also report <strong>deletions</strong>, otherwise deleted records live forever on devices.</p>`,
      `<p>לכל רשומה יש גרסה. ה-client שולח את הגרסה שממנה הוא התחיל, והשרת מסרב אם הוא כבר התקדם:</p>${pre(`
PUT /api/reports/81      If-Match: "v7"
-> 412 Precondition Failed      the server is already at v9`)}<table><tr><th>כלל</th><th>מתאים ל</th><th>סיכון</th></tr><tr><td>האחרון מנצח</td><td>סטטוס, הגדרה</td><td>שינוי אחד נעלם בשקט</td></tr><tr><td>מיזוג לפי שדה</td><td>טפסים: דנה שינתה טלפון, יוסי שינה כתובת</td><td>שדות שתלויים זה בזה</td></tr><tr><td>שואלים את המשתמש</td><td>טקסט, מחירים</td><td>אנשים לוחצים על משהו רק כדי להמשיך</td></tr><tr><td>שולחים פעולות ולא תוצאות</td><td>\"להוסיף 3\" ולא \"מלאי = 12\"</td><td>יותר תכנון</td></tr><tr><td>CRDT (Yjs, Automerge)</td><td>עריכה משותפת של מסמך</td><td>גודל ומורכבות</td></tr></table><p>לא מחליטים לפי השעון של המכשיר. הוא יכול לטעות בשעות. נותנים לשרת לקבוע את הסדר.</p><p>כדי לקרוא שינויים שואלים \"מה חדש מאז cursor 5531?\" ולא מבקשים את כל הרשימה. השרת חייב לדווח גם על <strong>מחיקות</strong>, אחרת רשומות שנמחקו חיות לנצח על המכשירים.</p>`),
    sec("How does it know there's a new version?", "איך היא יודעת שיש גרסה חדשה?",
      `<ol><li>On navigation, and at least once in 24 hours when something wakes it, the browser downloads <code>sw.js</code> again.</li><li>It compares the bytes with the ones it has. <strong>One different byte is a new version.</strong> That's why the build writes a version or a file list into it.</li><li>The new worker installs and fills its own cache. The old one goes on serving.</li><li>The new one <strong>waits</strong> until all tabs of the old one are closed. A reload isn't enough.</li><li>Or you offer a button, and it takes over now.</li></ol>${UPDATE}<p>Don't switch without asking while somebody fills in a form. And don't call <code>skipWaiting()</code> blindly: an old page with a new worker may ask for a file that no longer exists.</p><p><strong>Old versions stay alive.</strong> Somebody opens a tab after three weeks. So the API must serve old clients for a while, and files of previous builds should stay on the server for some weeks. When a client is too old, the server may answer <code>426</code> or a code of your own, and the app shows \"please refresh\".</p>`,
      `<ol><li>בכל ניווט, ולפחות פעם ב-24 שעות כשמשהו מעיר אותו, הדפדפן מוריד שוב את <code>sw.js</code>.</li><li>הוא משווה את הבייטים למה שיש לו. <strong>בייט אחד שונה הוא גרסה חדשה.</strong> לכן ה-build כותב לתוכו מספר גרסה או רשימת קבצים.</li><li>ה-worker החדש מותקן וממלא cache משלו. הישן ממשיך לשרת.</li><li>החדש <strong>מחכה</strong> עד שכל הלשוניות של הישן נסגרות. טעינה מחדש לא מספיקה.</li><li>או שמציעים כפתור, והוא לוקח פיקוד עכשיו.</li></ol>${UPDATE}<p>לא מחליפים בלי לשאול בזמן שמישהו ממלא טופס. ולא קוראים ל-<code>skipWaiting()</code> באופן עיוור: דף ישן עם worker חדש יכול לבקש קובץ שכבר לא קיים.</p><p><strong>גרסאות ישנות ממשיכות לחיות.</strong> מישהו פותח לשונית אחרי שלושה שבועות. לכן ה-API חייב לשרת clients ישנים למשך זמן מה, וקבצים של builds קודמים צריכים להישאר בשרת כמה שבועות. כש-client ישן מדי, השרת יכול לענות <code>426</code> או קוד משלך, והאפליקציה מציגה \"צריך לרענן\".</p>`),
    sec("Getting news from the server: SSE, WebSocket, push", "לקבל חדשות מהשרת: SSE, WebSocket, push",
      `<table><tr><th></th><th>Direction</th><th>App closed?</th><th>Use for</th></tr><tr><td>Polling</td><td>Asks again and again</td><td>No</td><td>Once a minute is enough</td></tr><tr><td><strong>SSE</strong></td><td>Server to client</td><td>No</td><td>Notifications, progress, AI text. Plain HTTP, reconnects by itself.</td></tr><tr><td><strong>WebSocket</strong></td><td>Both</td><td>No</td><td>Chat, games, editing together. You write reconnecting and catching up.</td></tr><tr><td><strong>Web Push</strong></td><td>Server to device</td><td><strong>Yes</strong></td><td>\"A new order arrived\"</td></tr></table><p>Start with SSE unless the client also sends many small messages. All four can lose messages while you're disconnected, so after each reconnect ask for what's new since your cursor. Treat the message as \"something changed\" and the API as the truth.</p>`,
      `<table><tr><th></th><th>כיוון</th><th>כשהאפליקציה סגורה?</th><th>בשביל מה</th></tr><tr><td>Polling</td><td>שואל שוב ושוב</td><td>לא</td><td>כשפעם בדקה מספיק</td></tr><tr><td><strong>SSE</strong></td><td>מהשרת ל-client</td><td>לא</td><td>התראות, התקדמות, טקסט של AI. זה HTTP רגיל, ומתחבר מחדש לבד.</td></tr><tr><td><strong>WebSocket</strong></td><td>שני הכיוונים</td><td>לא</td><td>צ'אט, משחקים, עריכה משותפת. את החיבור מחדש ואת ההשלמה כותבים לבד.</td></tr><tr><td><strong>Web Push</strong></td><td>מהשרת למכשיר</td><td><strong>כן</strong></td><td>\"הגיעה הזמנה חדשה\"</td></tr></table><p>מתחילים עם SSE, אלא אם גם ה-client שולח הרבה הודעות קטנות. כל הארבעה יכולים לאבד הודעות בזמן ניתוק, ולכן אחרי כל חיבור מחדש שואלים מה חדש מאז ה-cursor. מתייחסים להודעה בתור \"משהו השתנה\", ול-API בתור האמת.</p>`),
    sec("Errors: what the app should do", "שגיאות: מה האפליקציה צריכה לעשות",
      `<table><tr><th>You get</th><th>Meaning</th><th>Do</th></tr><tr><td><code>TypeError: Failed to fetch</code></td><td>No answer at all: offline, DNS, TLS or CORS. JavaScript isn't told which.</td><td>Keep the work and try later</td></tr><tr><td><code>TimeoutError</code> or <code>AbortError</code></td><td>Too slow. The server may have done it.</td><td>Try again with the same id</td></tr><tr><td>304</td><td>Nothing changed</td><td>Use your copy</td></tr><tr><td>400, 422</td><td>The data is wrong</td><td>Show it. Don't repeat.</td></tr><tr><td>401</td><td>Session ended</td><td>Log in, and keep the outbox</td></tr><tr><td>403, 404</td><td>Not allowed, or gone</td><td>Show it. Don't repeat.</td></tr><tr><td>409, 412</td><td>Somebody changed it</td><td>Your conflict rule</td></tr><tr><td>429</td><td>Too many requests</td><td>Wait as <code>Retry-After</code> says</td></tr><tr><td>500, 502, 503, 504</td><td>The server or something on the way</td><td>Try again after 1, 2, 4, 8 seconds plus a random part</td></tr></table><p><code>fetch</code> doesn't throw on 404 or 500. Check <code>res.ok</code>, otherwise an error page is saved as data. For every code, see <a href="#/lesson/http-status-codes-complete">the full status list</a>, and for errors below HTTP see <a href="#/lesson/network-status-catalog">the network error catalogue</a>.</p>`,
      `<table><tr><th>מה מקבלים</th><th>משמעות</th><th>מה עושים</th></tr><tr><td><code>TypeError: Failed to fetch</code></td><td>אין תשובה בכלל: offline, DNS, TLS או CORS. ל-JavaScript לא אומרים איזו.</td><td>שומרים את העבודה ומנסים אחר כך</td></tr><tr><td><code>TimeoutError</code> או <code>AbortError</code></td><td>איטי מדי. אולי השרת כבר ביצע.</td><td>מנסים שוב עם אותו id</td></tr><tr><td>304</td><td>שום דבר לא השתנה</td><td>משתמשים בעותק שלך</td></tr><tr><td>400, 422</td><td>הנתונים שגויים</td><td>מציגים. לא חוזרים.</td></tr><tr><td>401</td><td>ה-session נגמר</td><td>מתחברים, ושומרים את ה-outbox</td></tr><tr><td>403, 404</td><td>אסור, או לא קיים</td><td>מציגים. לא חוזרים.</td></tr><tr><td>409, 412</td><td>מישהו שינה את זה</td><td>כלל ההתנגשות שלך</td></tr><tr><td>429</td><td>יותר מדי בקשות</td><td>מחכים לפי <code>Retry-After</code></td></tr><tr><td>500, 502, 503, 504</td><td>השרת או משהו בדרך</td><td>מנסים שוב אחרי 1, 2, 4, 8 שניות ועוד תוספת אקראית</td></tr></table><p><code>fetch</code> לא זורק שגיאה על 404 או 500. בודקים את <code>res.ok</code>, אחרת דף שגיאה נשמר בתור נתונים. לכל הקודים ראה <a href="#/lesson/http-status-codes-complete">את רשימת הסטטוסים המלאה</a>, ולשגיאות שמתחת ל-HTTP ראה <a href="#/lesson/network-status-catalog">את קטלוג שגיאות הרשת</a>.</p>`)
  ],
  diagram: "tap Save\n   |\n   v\nIndexedDB: report (pending) + outbox (id 9f1c)   <- the screen updates now\n   |\n   v  when there is a network\nPOST /api/ops   Idempotency-Key: 9f1c\n   |-- 2xx      -> remove from outbox, mark synced\n   |-- 409      -> conflict rule\n   |-- 429, 5xx -> wait, then the same id again\n   '-- no answer -> the same id again",
  handsOn: [
    { cmd: "DevTools > Application > Service workers: tick Offline, then reload", what: b("The basic test. Then turn on airplane mode on a real phone.", "הבדיקה הבסיסית. אחר כך מפעילים מצב טיסה בטלפון אמיתי.") },
    { cmd: "curl -s https://example.com/sw.js | sha256sum", what: b("Run it before and after a deploy. If it's equal, no user will get the update.", "מריצים לפני deploy ואחריו. אם זה זהה, אף משתמש לא יקבל את העדכון.") },
    { cmd: "(await navigator.serviceWorker.getRegistration()).update()", what: b("In the console: check for a new version now.", "ב-console: לבדוק עכשיו אם יש גרסה חדשה.") }
  ],
  mnemonic: b("Save here, send later, same id. One new byte is a new version.", "שומרים כאן, שולחים אחר כך, אותו id. בייט חדש אחד הוא גרסה חדשה."),
  pitfalls: [
    b("\"Saved ✓\" when it's only on the device. Show two states: saved here, and sent.", "\"נשמר ✓\" כשזה רק על המכשיר. מראים שני מצבים: נשמר כאן, ונשלח."),
    b("Deleting files of the previous build at deploy. Open tabs ask for them and get a 404 and a blank screen.", "למחוק ב-deploy את הקבצים של ה-build הקודם. לשוניות פתוחות מבקשות אותם ומקבלות 404 ומסך לבן."),
    b("All devices sending at the same second when the network returns. Add a random delay.", "כל המכשירים שולחים באותה שנייה כשהרשת חוזרת. מוסיפים השהיה אקראית."),
    b("A changed IndexedDB structure without a migration from every old version. Some users skip five versions.", "שינוי מבנה ב-IndexedDB בלי migration מכל גרסה ישנה. יש משתמשים שמדלגים על חמש גרסאות.")
  ],
  interview: [
    { q: b("Design offline mode for a checklist app that several people share.", "תכנן מצב offline לאפליקציית צ'קליסט שכמה אנשים חולקים."), a: b("Each device keeps the list in IndexedDB and an outbox of actions, such as \"item 12 checked by Dana\", each with its own id. The server applies every id once, gives a sequence number and stores it. Clients ask for everything after their last number, deletions included. Conflicts are by item and by field, and checking twice does no harm. SSE only says \"there's news\". I'd show what's waiting to be sent, and test with a device that was offline for a week.", "כל מכשיר מחזיק את הרשימה ב-IndexedDB ו-outbox של פעולות, כמו \"דנה סימנה את פריט 12\", לכל אחת id משלה. השרת מבצע כל id פעם אחת, נותן מספר סידורי ושומר. ה-clients מבקשים כל מה שאחרי המספר האחרון שלהם, כולל מחיקות. התנגשויות נפתרות לפי פריט ושדה, וסימון כפול לא מזיק. ה-SSE רק אומר \"יש חדשות\". מראים מה מחכה לשליחה, ובודקים עם מכשיר שהיה offline שבוע.") }
  ],
  quiz: [
    { q: b("How does the browser know that there's a new version?", "איך הדפדפן יודע שיש גרסה חדשה?"), options: [b("It compares sw.js byte by byte", "הוא משווה את sw.js בייט בבייט"), b("It reads package.json", "הוא קורא את package.json"), b("The store tells it", "החנות אומרת לו"), b("It checks every image", "הוא בודק כל תמונה")], answer: 0, explain: b("So a deploy that doesn't change sw.js reaches nobody who has cached files.", "לכן deploy שלא משנה את sw.js לא מגיע למי שהקבצים שמורים אצלו ב-cache.") },
    { q: b("A POST timed out. What now?", "POST הסתיים ב-timeout. מה עושים?"), options: [b("Send with a new id", "שולחים עם id חדש"), b("Tell the user that it failed", "אומרים למשתמש שזה נכשל"), b("Delete it", "מוחקים אותו"), b("Send again with the same id", "שולחים שוב עם אותו id")], answer: 3, explain: b("The server may have done it already. The same id makes the repeat safe.", "אולי השרת כבר ביצע. אותו id הופך את החזרה לבטוחה.") },
    { q: b("Only the server sends updates, and the app is open. What do you choose first?", "רק השרת שולח עדכונים, והאפליקציה פתוחה. במה בוחרים קודם?"), options: [b("WebSocket", "WebSocket"), b("SSE", "SSE"), b("Web Push", "Web Push"), b("FTP", "FTP")], answer: 1, explain: b("One direction over plain HTTP, with reconnecting built in.", "כיוון אחד מעל HTTP רגיל, עם חיבור מחדש מובנה.") }
  ],
  related: ["pwa-how-it-works", "pr-realtime-protocols", "pr-idempotency", "http-status-codes-complete", "network-status-catalog", "net-errors-by-layer"]
});

INFRA.paths = INFRA.paths || [];
const s = (lesson, en, he) => ({ lesson, why: b(en, he) });
const st = (tEn, tHe, iEn, iHe, steps) => ({ title: b(tEn, tHe), intro: b(iEn, iHe), steps });
INFRA.paths.push({
  id: "web-app-connections", icon: "📲", color: "#1f5f99",
  title: b("From Domain to Offline App, Step by Step", "מ-domain ועד אפליקציה שעובדת offline, צעד אחר צעד"),
  blurb: b("Where a request goes, every answer it can get, live updates, and an app that works with no network.", "לאן בקשה הולכת, כל תשובה שהיא יכולה לקבל, עדכונים חיים, ואפליקציה שעובדת בלי רשת."),
  audience: b("Full-stack and infra engineers who run their own web apps.", "מהנדסי full-stack ותשתיות שמפעילים אפליקציות web משלהם."),
  stages: [
    st("Stage 1 · Reaching the right app", "שלב 1 · להגיע לאפליקציה הנכונה", "From a name to a container.", "משם ועד קונטיינר.", [
      s("cdn-cloudflare-pages-diff", "Who does what in front of your site.", "מי עושה מה לפני האתר שלך."),
      s("one-ip-many-apps", "One IP and many containers.", "IP אחד והרבה קונטיינרים."),
      s("cloudflare-front-door", "The settings that matter.", "ההגדרות שחשובות.")]),
    st("Stage 2 · Every answer", "שלב 2 · כל התשובות", "Read an error and know who is at fault.", "לקרוא שגיאה ולדעת אצל מי הבעיה.", [
      s("http-status-codes-complete", "All codes, including those outside the standard.", "כל הקודים, כולל אלה שמחוץ לתקן."),
      s("net-errors-by-layer", "Refused, timed out, reset: what each one means.", "refused, timed out, reset: מה כל אחד אומר."),
      s("network-status-catalog", "Browser, DNS and kernel errors.", "שגיאות של דפדפן, DNS ו-kernel.")]),
    st("Stage 3 · Live and offline", "שלב 3 · חי ו-offline", "Updates at once, and work without a network.", "עדכונים מיידיים, ועבודה בלי רשת.", [
      s("pr-realtime-protocols", "SSE, WebSocket and the others.", "SSE, WebSocket והאחרים."),
      s("pwa-how-it-works", "How a site becomes an app.", "איך אתר הופך לאפליקציה."),
      s("push-notifications-deep", "Reach the user when the app is closed.", "להגיע למשתמש כשהאפליקציה סגורה."),
      s("pwa-offline-sync-updates", "Sync, conflicts and new versions.", "סנכרון, התנגשויות וגרסאות חדשות."),
      s("pr-idempotency", "Make repeats safe on the server.", "לעשות חזרות בטוחות בצד השרת.")])
  ]
});

G("PWA (Progressive Web App)", "web", "pwa-how-it-works", "A website that can be installed, opens in its own window and can work offline.", "אתר שאפשר להתקין, נפתח בחלון משלו ויכול לעבוד offline.");
G("Service worker", "web", "pwa-how-it-works", "A script in the browser that sits between the page and the network and can answer from a cache.", "סקריפט בדפדפן שיושב בין הדף לרשת ויכול לענות מתוך cache.");
G("Web app manifest", "web", "pwa-how-it-works", "A JSON file with the name, icons and look of an installed web app.", "קובץ JSON עם השם, האייקונים והמראה של אפליקציית web מותקנת.");
G("IndexedDB", "web", "pwa-offline-sync-updates", "A database inside the browser, for data that must survive without a network.", "DB בתוך הדפדפן, לנתונים שחייבים להישמר גם בלי רשת.");
G("Background Sync", "web", "pwa-offline-sync-updates", "A browser feature that sends waiting work when the network returns. Not in Safari or Firefox.", "יכולת של הדפדפן לשלוח עבודה שמחכה כשהרשת חוזרת. לא קיימת ב-Safari וב-Firefox.");
})();
