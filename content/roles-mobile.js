window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };
// Mobile client engineering (iOS, Android, React Native, Flutter) from an infra-aware angle.
// Lessons: mobile-platforms-lifecycle, mobile-release-engineering, mobile-api-offline-sync,
// mobile-crashes-observability-testing. Scenario: mobile-bad-release-no-rollback.
(function () {
const b = (en, he) => ({ en, he });
const sec = (hEn, hHe, en, he) => ({ h: b(hEn, hHe), body: b(en, he) });
const G = (term, lesson, en, he, aliases) => {
  const g = { term, track: "web", def: b(en, he), lesson };
  if (aliases) g.aliases = aliases;
  INFRA.glossary.push(g);
};

// ───────────────────────────── 1. Platforms and lifecycle ─────────────────────────────
const AASA = `<pre>// https://acme.com/.well-known/apple-app-site-association
// HTTPS, no redirects, Content-Type: application/json, no .json extension
{
  "applinks": {
    "details": [{
      "appIDs": ["ABCDE12345.com.acme.shop"],
      "components": [
        { "/": "/orders/*" },
        { "/": "/admin/*", "exclude": true }
      ]
    }]
  }
}</pre>`;
const ASSETLINKS = `<pre>// https://acme.com/.well-known/assetlinks.json
[{
  "relation": ["delegate_permission/common.handle_all_urls"],
  "target": {
    "namespace": "android_app",
    "package_name": "com.acme.shop",
    "sha256_cert_fingerprints": ["14:6D:E9:83:...:C5"]
  }
}]

&lt;!-- AndroidManifest.xml --&gt;
&lt;intent-filter android:autoVerify="true"&gt;
  &lt;action android:name="android.intent.action.VIEW" /&gt;
  &lt;category android:name="android.intent.category.DEFAULT" /&gt;
  &lt;category android:name="android.intent.category.BROWSABLE" /&gt;
  &lt;data android:scheme="https" android:host="acme.com" android:pathPrefix="/orders" /&gt;
&lt;/intent-filter&gt;</pre>`;

INFRA.lessons.push({
  id: "mobile-platforms-lifecycle", track: "web", order: 70, icon: "📱", level: 2, minutes: 17,
  title: b("How a Mobile App Really Runs: Platforms, Lifecycle, Background Limits and Deep Links",
           "איך אפליקציית מובייל באמת רצה: פלטפורמות, lifecycle, מגבלות רקע ו-deep links"),
  tldr: b("A mobile app is a guest in the operating system's house. The OS decides when it runs, when it sleeps and when it dies, to save battery and memory. So: never block the main thread (Android shows an ANR after 5 s), assume the process can be killed at any moment and restore state, schedule background work through the OS (WorkManager, BGTaskScheduler) instead of keeping timers, and prove you own your domain with two small JSON files before links open your app.",
          "אפליקציית מובייל היא אורחת בבית של מערכת ההפעלה. מערכת ההפעלה מחליטה מתי היא רצה, מתי היא ישנה ומתי היא מתה, כדי לחסוך סוללה וזיכרון. לכן: אל תחסום את ה-main thread לעולם (ב-Android יופיע ANR אחרי 5 שניות), תניח שה-process יכול להיהרג בכל רגע ושחזר את המצב, תזמן עבודת רקע דרך מערכת ההפעלה (WorkManager, BGTaskScheduler) במקום להחזיק טיימרים, ותוכיח שהדומיין שלך עם שני קובצי JSON קטנים לפני שקישורים יפתחו את האפליקציה."),
  analogy: b("A hotel guest. You get a room (memory) and the lights (CPU) while you're in it. When you step out, housekeeping may pack your things into a box and give the room to someone else; when you return, you're expected to unpack and look as if nothing happened. If you want a wake-up call, you ask the front desk, you don't set fifty alarms. And to get mail delivered to your room, you must prove to the desk that the name on the envelope is really you.",
             "אורח במלון. אתה מקבל חדר (זיכרון) ואור (CPU) כל עוד אתה בפנים. כשאתה יוצא, צוות הניקיון יכול לארוז את הדברים שלך לקופסה ולתת את החדר למישהו אחר. כשאתה חוזר, מצפים ממך לפרוק ולהיראות כאילו כלום לא קרה. אם אתה רוצה השכמה, אתה מבקש מהקבלה, ולא מכוון חמישים שעונים. וכדי שדואר יגיע לחדר, אתה צריך להוכיח לקבלה שהשם על המעטפה הוא באמת שלך."),
  sections: [
    sec("Four ways to build the same app", "ארבע דרכים לבנות את אותה אפליקציה",
      `<p>Before any code, a team picks how the UI is drawn and how much code is shared. This is the decision table interviewers expect you to reason about (state of late 2026):</p>
<table><tr><th>Approach</th><th>How it draws the screen</th><th>Strong at</th><th>Costs you</th></tr>
<tr><td><strong>Native</strong>: Swift + SwiftUI/UIKit, Kotlin + Jetpack Compose</td><td>The platform's own UI toolkit</td><td>Day-one access to new OS APIs, best performance, widgets, watch, CarPlay</td><td>Two codebases, two teams, features drift apart</td></tr>
<tr><td><strong>React Native</strong> (New Architecture: Fabric, TurboModules, JSI; Hermes engine)</td><td>JavaScript/TypeScript describes the UI, rendered as <em>real native views</em>. JSI lets JS call C++ directly, without the old JSON bridge</td><td>Web/React teams, sharing logic with the website, OTA updates of the JS bundle</td><td>Native modules still need iOS/Android skills; upgrades between RN versions take work</td></tr>
<tr><td><strong>Flutter</strong> (Dart; Impeller renderer)</td><td>Draws every pixel itself on a canvas, like a game engine</td><td>Pixel-identical UI on both platforms, smooth animation, one team</td><td>Platform look-and-feel is imitated, not native; bigger binary; platform channels for OS features</td></tr>
<tr><td><strong>Kotlin Multiplatform</strong> (optionally Compose Multiplatform)</td><td>Shares business logic (networking, storage, rules); UI can stay native</td><td>Gradual adoption in an existing native app</td><td>iOS developers read Kotlin-generated APIs; tooling younger than the others</td></tr></table>
<blockquote>💡 Real world: the choice is mostly about <strong>people and existing code</strong>, not raw speed. A company with a big React web team leans to React Native; a company with strong native teams and a shared-logic problem adds KMP; a startup that wants one designer-perfect UI picks Flutter. None of them saves you from learning how iOS and Android run your process, which is the rest of this lesson.</blockquote>`,
      `<p>לפני כל שורת קוד, הצוות בוחר איך ה-UI מצויר וכמה קוד משותף. זו טבלת ההחלטה שמראיינים מצפים שתדע לנמק (המצב בסוף 2026):</p>
<table><tr><th>גישה</th><th>איך המסך מצויר</th><th>חזקה ב...</th><th>המחיר</th></tr>
<tr><td><strong>Native</strong>: Swift עם SwiftUI או UIKit, Kotlin עם Jetpack Compose</td><td>ערכת ה-UI של הפלטפורמה עצמה</td><td>גישה מהיום הראשון ל-API-ים חדשים, הביצועים הטובים ביותר, widgets, שעון, CarPlay</td><td>שני בסיסי קוד, שני צוותים, פיצ'רים שמתרחקים זה מזה</td></tr>
<tr><td><strong>React Native</strong> (New Architecture: Fabric, TurboModules, JSI; מנוע Hermes)</td><td>JavaScript או TypeScript מתארים את ה-UI, והוא מצויר כ-<em>views אמיתיים של הפלטפורמה</em>. בזכות JSI קוד JS קורא ישירות ל-C++, בלי ה-bridge הישן של JSON</td><td>צוותי web ו-React, שיתוף לוגיקה עם האתר, עדכוני OTA של ה-bundle</td><td>מודולים נייטיב עדיין דורשים ידע ב-iOS וב-Android, ושדרוג בין גרסאות RN לוקח עבודה</td></tr>
<tr><td><strong>Flutter</strong> (Dart; renderer בשם Impeller)</td><td>מצייר כל פיקסל בעצמו על canvas, כמו מנוע משחק</td><td>UI זהה לפיקסל בשתי הפלטפורמות, אנימציות חלקות, צוות אחד</td><td>המראה של הפלטפורמה מחוקה ולא אמיתי, הבינארי גדול יותר, ופיצ'רים של מערכת ההפעלה עוברים דרך platform channels</td></tr>
<tr><td><strong>Kotlin Multiplatform</strong> (אפשר גם עם Compose Multiplatform)</td><td>משתף את הלוגיקה העסקית (רשת, אחסון, כללים), וה-UI יכול להישאר נייטיב</td><td>אימוץ הדרגתי באפליקציה נייטיב קיימת</td><td>מפתחי iOS קוראים API-ים שנוצרו מ-Kotlin, והכלים צעירים יותר</td></tr></table>
<blockquote>💡 מהשטח: הבחירה היא בעיקר עניין של <strong>אנשים וקוד קיים</strong>, לא של מהירות גולמית. חברה עם צוות web גדול ב-React תיטה ל-React Native. חברה עם צוותי נייטיב חזקים ובעיה של לוגיקה כפולה תוסיף KMP. סטארטאפ שרוצה UI אחד ומדויק לפי העיצוב יבחר ב-Flutter. אף אחת מהן לא פוטרת אותך מלהבין איך iOS ו-Android מריצים את ה-process שלך, וזה שאר השיעור.</blockquote>`),
    sec("The lifecycle: your process is not yours", "ה-lifecycle: ה-process שלך לא באמת שלך",
      `<p><strong>iOS</strong> has five app states: <em>not running</em> → <em>inactive</em> (on screen, not receiving events: a call banner, the app switcher) → <em>active</em> → <em>background</em> (a short time to finish work) → <em>suspended</em> (in memory, frozen, zero CPU). A suspended app can be removed from memory <strong>without being told</strong>. With SwiftUI you watch <code>scenePhase</code>; with UIKit, <code>sceneDidEnterBackground</code>.</p>
<p><strong>Android</strong> thinks in components. An Activity goes <code>onCreate → onStart → onResume</code> (visible and interactive) and back through <code>onPause → onStop → onDestroy</code>. Rotating the phone or changing language destroys and recreates the Activity by default. The big one is <strong>process death</strong>: in the background, the system kills your whole process to free memory. When the user comes back, Android recreates the last screen and hands you the saved <code>Bundle</code>, but every variable in memory is gone.</p>
<blockquote>⚠️ Production tip: "the app opens to an empty screen after I come back from the camera" is process death. Keep UI state in a <code>ViewModel</code> with <code>SavedStateHandle</code> (Android) or <code>@SceneStorage</code> (SwiftUI), and real data in a local database. Test it: put the app in the background and run <code>adb shell am kill com.acme.shop</code>, then return to it.</blockquote>`,
      `<p>ל-<strong>iOS</strong> יש חמישה מצבים: <em>not running</em>, אחר כך <em>inactive</em> (על המסך אבל לא מקבל אירועים: באנר של שיחה, מחליף האפליקציות), <em>active</em>, <em>background</em> (זמן קצר לסיים עבודה), ו-<em>suspended</em> (בזיכרון, קפוא, אפס CPU). אפליקציה ב-suspended יכולה להימחק מהזיכרון <strong>בלי שיודיעו לה</strong>. ב-SwiftUI מאזינים ל-<code>scenePhase</code>, וב-UIKit ל-<code>sceneDidEnterBackground</code>.</p>
<p><strong>Android</strong> חושב ברכיבים. Activity עוברת <code>onCreate → onStart → onResume</code> (נראית ואינטראקטיבית) וחוזרת דרך <code>onPause → onStop → onDestroy</code>. סיבוב הטלפון או החלפת שפה הורסים ובונים מחדש את ה-Activity כברירת מחדל. הדבר הגדול הוא <strong>process death</strong>: כשהאפליקציה ברקע, המערכת הורגת את כל ה-process כדי לפנות זיכרון. כשהמשתמש חוזר, Android בונה מחדש את המסך האחרון ונותן לך את ה-<code>Bundle</code> ששמרת, אבל כל משתנה בזיכרון נעלם.</p>
<blockquote>⚠️ טיפ לפרודקשן: "האפליקציה נפתחת למסך ריק אחרי שחזרתי מהמצלמה" זה process death. שמור מצב UI ב-<code>ViewModel</code> עם <code>SavedStateHandle</code> (ב-Android) או ב-<code>@SceneStorage</code> (ב-SwiftUI), ונתונים אמיתיים במסד נתונים מקומי. תבדוק את זה: שלח את האפליקציה לרקע, הרץ <code>adb shell am kill com.acme.shop</code>, וחזור אליה.</blockquote>`),
    sec("Background work: ask the OS, don't keep timers", "עבודת רקע: מבקשים ממערכת ההפעלה, לא מחזיקים טיימרים",
      `<p>Both systems fight apps that drain the battery in the background. The rule is the same: <strong>describe the work and its conditions, and let the OS pick the moment.</strong></p>
<table><tr><th>Need</th><th>iOS</th><th>Android</th></tr>
<tr><td>Finish what the user started (upload a photo)</td><td><code>beginBackgroundTask</code>: about 30 s; background <code>URLSession</code> for transfers, which the system continues even after your app is suspended</td><td><code>WorkManager</code> expedited work, or a foreground service with a declared type and a visible notification</td></tr>
<tr><td>Refresh content sometime</td><td><code>BGAppRefreshTask</code> via <code>BGTaskScheduler</code>: short run, timing decided by the system from usage</td><td><code>PeriodicWorkRequest</code>: minimum interval 15 minutes, deferred by Doze and App Standby Buckets</td></tr>
<tr><td>Heavy maintenance (DB cleanup, ML)</td><td><code>BGProcessingTask</code>: minutes, usually at night while charging</td><td>WorkManager with constraints: charging, unmetered network, device idle</td></tr>
<tr><td>Wake the app from the server</td><td colspan="2">A push notification (see the lesson on <a href="#/lesson/push-notifications-deep">push</a>). Silent pushes are throttled and are a hint, not a schedule</td></tr></table>
<p>WorkManager persists work in its own database, so it survives process death and reboot. That's why "sync later" on Android is a WorkManager job, not a coroutine with <code>delay()</code>.</p>
<blockquote>💡 Real world: product asks for "refresh every 5 minutes in the background". The honest answer: neither platform will do it. Offer a push when data changes, plus a refresh when the app opens.</blockquote>`,
      `<p>שתי המערכות נלחמות באפליקציות שמרוקנות את הסוללה ברקע. הכלל זהה: <strong>תאר את העבודה ואת התנאים שלה, ותן למערכת ההפעלה לבחור את הרגע.</strong></p>
<table><tr><th>צורך</th><th>iOS</th><th>Android</th></tr>
<tr><td>לסיים משהו שהמשתמש התחיל (העלאת תמונה)</td><td><code>beginBackgroundTask</code>: בערך 30 שניות. להעברות קבצים יש <code>URLSession</code> של רקע, שהמערכת ממשיכה גם אחרי שהאפליקציה הוקפאה</td><td>עבודה expedited ב-<code>WorkManager</code>, או foreground service עם type מוצהר והתראה גלויה</td></tr>
<tr><td>לרענן תוכן מתישהו</td><td><code>BGAppRefreshTask</code> דרך <code>BGTaskScheduler</code>: ריצה קצרה, והתזמון נקבע לפי דפוסי השימוש</td><td><code>PeriodicWorkRequest</code>: מרווח מינימלי של 15 דקות, ונדחה בגלל Doze ו-App Standby Buckets</td></tr>
<tr><td>תחזוקה כבדה (ניקוי DB, ML)</td><td><code>BGProcessingTask</code>: כמה דקות, בדרך כלל בלילה בזמן טעינה</td><td>WorkManager עם constraints: טעינה, רשת לא מוגבלת, מכשיר במנוחה</td></tr>
<tr><td>להעיר את האפליקציה מהשרת</td><td colspan="2">התראת push (ראה את השיעור על <a href="#/lesson/push-notifications-deep">push</a>). push שקט מוגבל בקצב, והוא רמז ולא לוח זמנים</td></tr></table>
<p>WorkManager שומר את העבודות במסד נתונים משלו, ולכן הן שורדות process death ו-reboot. בגלל זה "לסנכרן אחר כך" ב-Android הוא job של WorkManager, ולא coroutine עם <code>delay()</code>.</p>
<blockquote>💡 מהשטח: המוצר מבקש "לרענן כל 5 דקות ברקע". התשובה הכנה: אף פלטפורמה לא תעשה את זה. תציע push כשהנתונים משתנים, ורענון כשהאפליקציה נפתחת.</blockquote>`),
    sec("The main thread, ANR and memory pressure", "ה-main thread, ANR ולחץ זיכרון",
      `<p>Every tap, scroll and frame is handled on <strong>one</strong> main (UI) thread. At 60 Hz you have 16.7 ms per frame, at 120 Hz just 8.3 ms. Any disk read, JSON parse of a big response, or synchronous network call on that thread means dropped frames (jank) or worse:</p>
<ul><li><strong>Android ANR</strong> (Application Not Responding): the app didn't handle an input event within <strong>5 seconds</strong>, or a <code>BroadcastReceiver</code> didn't finish in time. The user sees "app isn't responding", and Google Play counts it (see the lesson on <a href="#/lesson/mobile-crashes-observability-testing">crashes and vitals</a>).</li>
<li><strong>iOS watchdog</strong>: if the main thread is blocked too long at launch or when resuming, the system kills the app. The crash log shows exception code <code>0x8badf00d</code> ("ate bad food").</li></ul>
<p><strong>Memory:</strong> a phone has no swap to save you. When RAM is short, the system first kills background apps, then warns you (<code>didReceiveMemoryWarning</code>, <code>onTrimMemory</code>), and finally kills <em>you</em> in the foreground (iOS "jetsam", Android low-memory killer). Big images are the usual cause: a 4000×3000 photo decoded is 48 MB in RAM (4 bytes per pixel), whatever its JPEG size. Downsample to the size you display.</p>
<blockquote>⚠️ Production tip: StrictMode on Android (debug builds) and the Main Thread Checker in Xcode flag disk and network work on the main thread before your users do.</blockquote>`,
      `<p>כל לחיצה, גלילה ו-frame מטופלים ב-thread ראשי <strong>אחד</strong> (ה-UI thread). ב-60 Hz יש לך 16.7 ms ל-frame, וב-120 Hz רק 8.3 ms. כל קריאה מהדיסק, פענוח JSON של תשובה גדולה או קריאת רשת סינכרונית על ה-thread הזה פירושם frames שנופלים (jank) או גרוע מזה:</p>
<ul><li><strong>ANR ב-Android</strong> (Application Not Responding): האפליקציה לא טיפלה באירוע קלט תוך <strong>5 שניות</strong>, או ש-<code>BroadcastReceiver</code> לא סיים בזמן. המשתמש רואה "האפליקציה לא מגיבה", ו-Google Play סופר את זה (ראה את השיעור על <a href="#/lesson/mobile-crashes-observability-testing">crashes ו-vitals</a>).</li>
<li><strong>ה-watchdog של iOS</strong>: אם ה-main thread חסום יותר מדי זמן בהפעלה או בחזרה מהרקע, המערכת הורגת את האפליקציה. ב-crash log מופיע הקוד <code>0x8badf00d</code> ("ate bad food").</li></ul>
<p><strong>זיכרון:</strong> לטלפון אין swap שיציל אותך. כשחסר RAM, המערכת הורגת קודם אפליקציות ברקע, אחר כך מזהירה אותך (<code>didReceiveMemoryWarning</code>, <code>onTrimMemory</code>), ובסוף הורגת <em>אותך</em> גם בחזית (ב-iOS זה נקרא jetsam, וב-Android זה ה-low-memory killer). תמונות גדולות הן הסיבה הרגילה: תמונה של 4000×3000 תופסת אחרי פענוח 48 MB ב-RAM (4 bytes לפיקסל), לא משנה כמה שוקל ה-JPEG. תקטין לגודל שבו אתה מציג.</p>
<blockquote>⚠️ טיפ לפרודקשן: StrictMode ב-Android (ב-debug builds) וה-Main Thread Checker ב-Xcode מסמנים עבודת דיסק ורשת על ה-main thread לפני שהמשתמשים שלך יעשו את זה.</blockquote>`),
    sec("Deep links: Universal Links and App Links", "קישורים עמוקים: Universal Links ו-App Links",
      `<p>A link like <code>https://acme.com/orders/42</code> should open the order screen in the app if it's installed, and the website if not. Custom schemes (<code>acme://</code>) can be claimed by any app, so both platforms verify that <strong>you own the domain</strong>: the OS downloads a file from your site and checks it names your signed app.</p>
${AASA}
${ASSETLINKS}
<ul><li>iOS fetches the file through Apple's CDN, not directly, and caches it, so a change can take a while to reach devices. The app also needs the <code>applinks:acme.com</code> Associated Domains entitlement.</li>
<li>Android 12+ opens the link in the browser unless verification succeeded. The fingerprint must be of the <strong>app signing key</strong> (Play App Signing), not your upload key: the most common reason links "work in debug but not from the store".</li>
<li>This is infra work: the files must be served with HTTP 200, no redirect, correct content type, even behind your CDN, WAF and bot protection.</li></ul>`,
      `<p>קישור כמו <code>https://acme.com/orders/42</code> צריך לפתוח את מסך ההזמנה באפליקציה אם היא מותקנת, ואת האתר אם לא. כל אפליקציה יכולה לתפוס scheme פרטי (<code>acme://</code>), ולכן שתי הפלטפורמות בודקות <strong>שהדומיין באמת שלך</strong>: מערכת ההפעלה מורידה קובץ מהאתר ובודקת שהוא מציין את האפליקציה החתומה שלך.</p>
${AASA}
${ASSETLINKS}
<ul><li>ב-iOS הקובץ נמשך דרך ה-CDN של Apple ולא ישירות, ונשמר שם ב-cache, אז שינוי לוקח זמן להגיע למכשירים. האפליקציה צריכה גם entitlement של Associated Domains עם <code>applinks:acme.com</code>.</li>
<li>מ-Android 12 הקישור נפתח בדפדפן אלא אם האימות הצליח. טביעת האצבע חייבת להיות של <strong>מפתח החתימה של האפליקציה</strong> (Play App Signing) ולא של ה-upload key. זו הסיבה הנפוצה ביותר לקישורים ש"עובדים ב-debug אבל לא מהחנות".</li>
<li>זו עבודת תשתית: הקבצים צריכים לחזור עם HTTP 200, בלי redirect ועם content type נכון, גם מאחורי ה-CDN, ה-WAF וההגנה מבוטים שלך.</li></ul>`),
    sec("Permissions: ask late, survive \"no\"", "הרשאות: לבקש מאוחר, לשרוד \"לא\"",
      `<p>Location, camera, contacts, notifications (Android 13+ and iOS), photos, Bluetooth: each is a runtime prompt the user can refuse, and often you get <strong>one</strong> chance. Modern systems also give partial answers: "approximate location", "allow once", "selected photos only".</p>
<ul><li><strong>Ask in context</strong>, right when the user taps the feature that needs it, after a screen of your own that explains why.</li>
<li><strong>Every feature needs a "denied" path</strong>: type the address instead of location, pick a file instead of the camera. After a permanent "no", the only way back is a button to the system Settings.</li>
<li><strong>Declare and justify</strong>: iOS crashes the app if the <code>Info.plist</code> usage string (<code>NSCameraUsageDescription</code>) is missing; both stores review why you need sensitive permissions, and Apple requires privacy "nutrition labels" and a privacy manifest for the SDKs you ship.</li></ul>
<blockquote>💡 Real world: a permission prompt on the first launch screen is the classic reason notification opt-in sits at 40% instead of 70%.</blockquote>`,
      `<p>מיקום, מצלמה, אנשי קשר, התראות (ב-Android 13 ומעלה וב-iOS), תמונות, Bluetooth: כל אחד מהם הוא בקשה בזמן ריצה שהמשתמש יכול לסרב לה, ולרוב יש לך הזדמנות <strong>אחת</strong>. מערכות חדשות גם עונות חלקית: "מיקום משוער", "רק הפעם", "רק תמונות שנבחרו".</p>
<ul><li><strong>בקש בהקשר</strong>, בדיוק כשהמשתמש לוחץ על הפיצ'ר שצריך את ההרשאה, אחרי מסך משלך שמסביר למה.</li>
<li><strong>לכל פיצ'ר צריך מסלול של "סירוב"</strong>: הקלדת כתובת במקום מיקום, בחירת קובץ במקום מצלמה. אחרי "לא" קבוע, הדרך היחידה חזרה היא כפתור שמוביל להגדרות המערכת.</li>
<li><strong>הצהר ונמק</strong>: iOS מפיל את האפליקציה אם חסרה מחרוזת ההסבר ב-<code>Info.plist</code> (למשל <code>NSCameraUsageDescription</code>). שתי החנויות בודקות למה אתה צריך הרשאות רגישות, ו-Apple דורשת "תווית תזונה" של פרטיות ו-privacy manifest ל-SDK-ים שאתה כולל.</li></ul>
<blockquote>💡 מהשטח: בקשת הרשאה כבר במסך הפתיחה היא הסיבה הקלאסית לכך שאחוז ההסכמה להתראות עומד על 40% במקום 70%.</blockquote>`)
  ],
  diagram: "iOS app states\n\n not running --launch--> inactive <--> active\n                            |          |\n                            |    home / switch app\n                            v          v\n                         background (~30 s to finish work)\n                            |\n                            v\n                         suspended (in RAM, 0 CPU)\n                            |  memory pressure: killed silently\n                            v\n                         not running\n\nAndroid: Activity onCreate -> onStart -> onResume  ...  onPause -> onStop -> onDestroy\n         process in background + low memory => PROCESS DEATH (restore from saved state)",
  handsOn: [
    { cmd: "adb shell am kill com.acme.shop   # with the app in the background, then reopen it", what: b("Simulates process death. If the screen comes back empty or the form lost its text, your state isn't saved properly.", "מדמה process death. אם המסך חוזר ריק או שהטופס איבד את הטקסט, המצב לא נשמר כמו שצריך.") },
    { cmd: "curl -sI https://acme.com/.well-known/apple-app-site-association; curl -s https://acme.com/.well-known/assetlinks.json", what: b("Both must return 200 directly (no 301/302), with application/json. Check this through the same CDN and WAF that real devices hit.", "שניהם חייבים להחזיר 200 ישירות (בלי 301 או 302), עם application/json. תבדוק דרך אותו CDN ו-WAF שמכשירים אמיתיים פוגשים.") },
    { cmd: "adb shell pm verify-app-links --re-verify com.acme.shop && adb shell pm get-app-links com.acme.shop", what: b("Forces Android to verify your domains again and shows the result per domain: 'verified' or an error such as 'legacy_failure'.", "מכריח את Android לאמת שוב את הדומיינים ומציג תוצאה לכל דומיין: verified או שגיאה כמו legacy_failure.") },
    { cmd: "xcrun simctl openurl booted https://acme.com/orders/42", what: b("Opens a Universal Link in the iOS Simulator, so you can test routing to the right screen without sending yourself messages.", "פותח Universal Link בסימולטור של iOS, כך שאפשר לבדוק ניתוב למסך הנכון בלי לשלוח לעצמך הודעות.") },
    { cmd: "adb shell dumpsys deviceidle force-idle   # then: adb shell dumpsys deviceidle unforce", what: b("Pushes an Android device into Doze to see how your background sync and alarms behave when the phone sleeps.", "מכניס מכשיר Android ל-Doze כדי לראות איך הסנכרון ברקע וה-alarms שלך מתנהגים כשהטלפון ישן.") }
  ],
  mnemonic: b("Guest, not owner: don't block the hall (main thread), pack your bags (save state), ask the desk for wake-ups (scheduler), prove your name for mail (domain files).",
              "אורח ולא בעל הבית: לא חוסמים את המסדרון (main thread), אורזים את המזוודה (שומרים מצב), מבקשים השכמה מהקבלה (scheduler), ומוכיחים את השם בשביל הדואר (קובצי הדומיין)."),
  pitfalls: [
    b("<strong>Testing only with the app in the foreground.</strong> Process death, Doze and suspension never happen on a developer's phone that is plugged in and busy, so the bugs first appear in production reviews.", "<strong>לבדוק רק כשהאפליקציה בחזית.</strong> process death, Doze ו-suspension אף פעם לא קורים בטלפון של מפתח שמחובר לחשמל ועסוק, אז הבאגים מופיעים לראשונה בביקורות בחנות."),
    b("<strong>Using the upload key's fingerprint in assetlinks.json.</strong> With Play App Signing, Google re-signs the app with the app signing key; take that fingerprint from Play Console.", "<strong>לשים ב-assetlinks.json את טביעת האצבע של ה-upload key.</strong> עם Play App Signing, Google חותם מחדש את האפליקציה במפתח החתימה שלה, ואת טביעת האצבע הזו לוקחים מ-Play Console."),
    b("<strong>Network or JSON parsing on the main thread.</strong> Fine on office Wi-Fi with a new phone, an ANR on a 4-year-old device on a train.", "<strong>רשת או פענוח JSON על ה-main thread.</strong> עובד מצוין ב-Wi-Fi של המשרד עם טלפון חדש, ו-ANR במכשיר בן ארבע ברכבת."),
    b("<strong>Choosing a cross-platform framework to \"avoid native skills\".</strong> Signing, push, deep links, permissions and crashes in native modules still need people who know both platforms.", "<strong>לבחור framework חוצה פלטפורמות כדי \"לא להצטרך ידע בנייטיב\".</strong> חתימה, push, deep links, הרשאות ו-crashes במודולים נייטיב עדיין דורשים אנשים שמכירים את שתי הפלטפורמות.")
  ],
  interview: [
    { q: b("(Junior) What happens to your app when the user presses Home on iOS?", "(Junior) מה קורה לאפליקציה כשהמשתמש לוחץ Home ב-iOS?"),
      a: b("It goes from active to inactive to background, where it has a short time (about 30 seconds, more with a background URLSession for transfers) to save state and finish work. Then it's suspended: still in memory, but no CPU. If the system needs memory, it removes the suspended app without any callback, so I save what matters when entering the background, not 'on exit'.", "היא עוברת מ-active ל-inactive ואז ל-background, ושם יש לה זמן קצר (בערך 30 שניות, ויותר עם URLSession של רקע להעברות) לשמור מצב ולסיים עבודה. אחר כך היא suspended: עדיין בזיכרון, אבל בלי CPU. אם המערכת צריכה זיכרון, היא מסירה אותה בלי שום callback, ולכן אני שומר את מה שחשוב כשנכנסים לרקע ולא \"ביציאה\".") },
    { q: b("(Mid) Users report the checkout form is empty after they switch to their bank app to approve a payment. Why, and how do you fix it?", "(Mid) משתמשים מדווחים שטופס התשלום ריק אחרי שעברו לאפליקציית הבנק כדי לאשר תשלום. למה, ואיך מתקנים?"),
      a: b("Classic process death on Android (or jetsam on iOS): while the bank app was in front, the system killed our process for memory. On return the screen is recreated but in-memory state is gone. Fix: keep form state in SavedStateHandle or a saved Bundle (SceneStorage or state restoration on iOS), keep the pending order in the local DB, and make the payment result arrive by a deep link or by polling the server, not only through an in-memory callback. I'd reproduce it with 'adb shell am kill' and the 'Don't keep activities' developer option.", "process death קלאסי ב-Android (או jetsam ב-iOS): בזמן שאפליקציית הבנק הייתה בחזית, המערכת הרגה את ה-process שלנו בגלל זיכרון. כשחוזרים, המסך נבנה מחדש אבל המצב שבזיכרון נעלם. התיקון: לשמור את מצב הטופס ב-SavedStateHandle או ב-Bundle שמור (ב-iOS עם SceneStorage או state restoration), לשמור את ההזמנה הממתינה ב-DB המקומי, ולקבל את תוצאת התשלום דרך deep link או בדיקה מול השרת, ולא רק דרך callback בזיכרון. הייתי משחזר עם adb shell am kill ועם האפשרות Don't keep activities באפשרויות המפתח.") },
    { q: b("(Senior) Marketing links open the website instead of the app for about 30% of Android users. How do you debug it?", "(Senior) קישורי שיווק פותחים את האתר במקום את האפליקציה אצל בערך 30% ממשתמשי Android. איך עושים debug?"),
      a: b("First 'adb shell pm get-app-links' on an affected phone to see which host failed. Usual causes: assetlinks.json has the upload key fingerprint instead of the Play app signing key; the file is behind a redirect (apex to www) or blocked by WAF bot rules for Google's verifier; one host in the intent filter (say, links.acme.com from the email provider) has no file, and with autoVerify on older Android versions one failing host fails them all. Link-tracking redirects through another domain also break it. I'd add a synthetic check that fetches both well-known files from outside every few minutes.", "קודם adb shell pm get-app-links בטלפון שנפגע, כדי לראות איזה host נכשל. הסיבות הרגילות: ב-assetlinks.json יש את טביעת האצבע של ה-upload key במקום מפתח החתימה של Play. הקובץ נמצא מאחורי redirect (מה-apex ל-www) או נחסם על ידי כללי בוטים ב-WAF מול המאמת של Google. ל-host אחד ב-intent filter (למשל links.acme.com של ספק המיילים) אין קובץ, ועם autoVerify בגרסאות Android ישנות host אחד שנכשל מפיל את כולם. גם redirects של מעקב קליקים דרך דומיין אחר שוברים את זה. הייתי מוסיף בדיקה סינתטית שמושכת את שני הקבצים מבחוץ כל כמה דקות.") },
    { q: b("(Senior) Product wants the app to sync every five minutes in the background. What do you propose?", "(Senior) המוצר רוצה שהאפליקציה תסנכרן כל חמש דקות ברקע. מה אתה מציע?"),
      a: b("Neither OS allows it: WorkManager periodic work has a 15-minute minimum and is deferred by Doze; iOS app refresh runs when the system decides. A foreground service with a permanent notification would work on Android but hurts battery, Play policy limits it, and it doesn't exist on iOS. So I'd turn it around: the server sends a push (silent or visible) when something changes, the app syncs on open and on resume, and WorkManager/BGTaskScheduler do opportunistic catch-up with network constraints. Then I'd agree on a freshness SLO that's honest, like 'data is fresh within 1 minute of opening the app'.", "אף מערכת לא מאפשרת את זה: עבודה מחזורית ב-WorkManager מוגבלת למינימום של 15 דקות ונדחית בגלל Doze, וב-iOS הרענון רץ מתי שהמערכת מחליטה. foreground service עם התראה קבועה יעבוד ב-Android, אבל פוגע בסוללה, מדיניות Play מגבילה אותו, וב-iOS אין דבר כזה. אז הייתי הופך את הכיוון: השרת שולח push (שקט או גלוי) כשמשהו משתנה, האפליקציה מסנכרנת בפתיחה ובחזרה מהרקע, ו-WorkManager ו-BGTaskScheduler משלימים בהזדמנות עם תנאי רשת. ואז הייתי מסכם SLO כנה של טריות, כמו \"הנתונים עדכניים תוך דקה מפתיחת האפליקציה\".") },
    { q: b("(Principal) Your company has separate iOS and Android teams and a React web team. Leadership asks whether to move to React Native, Flutter or KMP. How do you decide?", "(Principal) בחברה יש צוותי iOS ו-Android נפרדים וצוות web ב-React. ההנהלה שואלת אם לעבור ל-React Native, ל-Flutter או ל-KMP. איך אתה מחליט?"),
      a: b("I start from the actual pain: duplicated business logic and bugs that differ per platform point to KMP (share logic, keep native UI, adopt module by module without a rewrite). Slow feature parity with a web-heavy org points to React Native, adopted screen by screen inside the native apps (brownfield). Flutter makes sense for a new product or a strong brand-UI requirement. I weigh hiring, the share of the app that is platform-specific (camera, Bluetooth, widgets, payments), startup time and binary size budgets, the upgrade cost of the framework, and a reversibility plan. I'd run a time-boxed pilot on one real feature with success metrics (cycle time, crash-free rate, startup time) before any big migration, because rewrites stop feature work for a year.", "אני מתחיל מהכאב האמיתי: לוגיקה עסקית כפולה ובאגים ששונים בין הפלטפורמות מצביעים על KMP (לשתף לוגיקה, להשאיר UI נייטיב, ולאמץ מודול אחרי מודול בלי לכתוב מחדש). פיצ'רים שמגיעים לאט לשתי הפלטפורמות בארגון עם הרבה web מצביעים על React Native, שמאמצים מסך אחרי מסך בתוך האפליקציות הקיימות (brownfield). Flutter מתאים למוצר חדש או לדרישת UI מותגית חזקה. אני שוקל גיוס, כמה מהאפליקציה ספציפי לפלטפורמה (מצלמה, Bluetooth, widgets, תשלומים), תקציבי זמן הפעלה וגודל בינארי, עלות השדרוג של ה-framework, ותוכנית חזרה. לפני הגירה גדולה הייתי מריץ פיילוט מוגבל בזמן על פיצ'ר אמיתי אחד עם מדדי הצלחה (זמן פיתוח, crash-free, זמן הפעלה), כי כתיבה מחדש עוצרת פיתוח פיצ'רים לשנה.") }
  ],
  quiz: [
    { q: b("An Android app does a 7-second database query on the main thread after a tap. What happens?", "אפליקציית Android מריצה query של 7 שניות על ה-main thread אחרי לחיצה. מה קורה?"),
      options: [b("Nothing, Android moves it to a worker thread", "כלום, Android מעביר את זה ל-worker thread"), b("An ANR: no input handled within 5 seconds", "ANR: אף קלט לא טופל תוך 5 שניות"), b("The app is suspended", "האפליקציה עוברת ל-suspended"), b("A NetworkOnMainThreadException", "NetworkOnMainThreadException")],
      answer: 1, explain: b("The input dispatch timeout is 5 s. The exception in option 4 is only for network calls; a DB query just blocks.", "ה-timeout לטיפול בקלט הוא 5 שניות. החריגה באפשרות 4 נזרקת רק על קריאות רשת, ו-query למסד הנתונים פשוט חוסם.") },
    { q: b("Your App Links work for debug builds but fail for the Play Store build. Most likely cause?", "ה-App Links עובדים ב-debug build אבל נכשלים בגרסה מ-Play Store. מה הסיבה הסבירה?"),
      options: [b("The store build is minified", "הגרסה בחנות עברה minify"), b("assetlinks.json lists the debug/upload key, not the Play app signing key", "ב-assetlinks.json רשום מפתח ה-debug או ה-upload ולא מפתח החתימה של Play"), b("Play blocks deep links for new apps", "Play חוסם deep links לאפליקציות חדשות"), b("HTTP/2 is required", "נדרש HTTP/2")],
      answer: 1, explain: b("Play re-signs your app with the app signing key; its SHA-256 fingerprint must be in the file.", "Play חותם מחדש את האפליקציה במפתח החתימה, וטביעת ה-SHA-256 שלו חייבת להופיע בקובץ.") },
    { q: b("What best describes Flutter's rendering compared with React Native's?", "מה מתאר הכי טוב את הציור ב-Flutter לעומת React Native?"),
      options: [b("Both render inside a WebView", "שניהם מציירים בתוך WebView"), b("Flutter draws its own pixels; React Native renders real native views", "Flutter מצייר את הפיקסלים בעצמו, ו-React Native מצייר views נייטיב אמיתיים"), b("React Native draws pixels; Flutter uses native views", "React Native מצייר פיקסלים, ו-Flutter משתמש ב-views נייטיב"), b("Both compile to Swift and Kotlin", "שניהם מתקמפלים ל-Swift ול-Kotlin")],
      answer: 1, explain: b("Flutter's engine (Impeller) paints everything; React Native maps components to UIView/Android View.", "המנוע של Flutter (Impeller) מצייר הכול, ו-React Native ממפה רכיבים ל-UIView ול-View של Android.") },
    { q: b("You need to upload a 200 MB video the user picked, even if they leave the app. Which fits best?", "צריך להעלות וידאו של 200 MB שהמשתמש בחר, גם אם הוא יוצא מהאפליקציה. מה הכי מתאים?"),
      options: [b("A timer that retries every minute", "טיימר שמנסה שוב כל דקה"), b("Background URLSession on iOS and WorkManager (or a typed foreground service) on Android", "URLSession של רקע ב-iOS ו-WorkManager (או foreground service עם type) ב-Android"), b("A silent push every 5 minutes", "push שקט כל 5 דקות"), b("Keep the screen awake", "להשאיר את המסך דלוק")],
      answer: 1, explain: b("The OS runs the transfer for you and survives suspension and process death.", "מערכת ההפעלה מריצה את ההעברה בשבילך ושורדת suspension ו-process death.") }
  ],
  related: ["push-notifications-deep", "pwa-how-it-works", "pr-frontend-frameworks", "mobile-release-engineering", "mobile-api-offline-sync", "roles-software-map"]
});
G("ANR", "mobile-platforms-lifecycle", "Application Not Responding: Android's error when an app doesn't handle an input event within 5 seconds, usually because the main thread is blocked. Google Play tracks the ANR rate.", "Application Not Responding: השגיאה של Android כשאפליקציה לא מטפלת באירוע קלט תוך 5 שניות, בדרך כלל כי ה-main thread חסום. Google Play עוקב אחרי שיעור ה-ANR.", ["Application Not Responding"]);
G("Process death", "mobile-platforms-lifecycle", "The mobile OS killing a background app's whole process to free memory. When the user returns, the screen is recreated and only explicitly saved state survives.", "מערכת ההפעלה בנייד הורגת את כל ה-process של אפליקציה ברקע כדי לפנות זיכרון. כשהמשתמש חוזר, המסך נבנה מחדש ורק מצב שנשמר במפורש שורד.");
G("Universal Links", "mobile-platforms-lifecycle", "Apple's verified deep links: https URLs that open your iOS app, after iOS checks the apple-app-site-association file on your domain.", "ה-deep links המאומתים של Apple: כתובות https שפותחות את אפליקציית ה-iOS שלך, אחרי ש-iOS בודק את הקובץ apple-app-site-association בדומיין שלך.", ["apple-app-site-association", "AASA"]);
G("App Links", "mobile-platforms-lifecycle", "Android's verified deep links: https URLs that open your app directly, after Android checks /.well-known/assetlinks.json on your domain.", "ה-deep links המאומתים של Android: כתובות https שפותחות את האפליקציה ישירות, אחרי ש-Android בודק את /.well-known/assetlinks.json בדומיין שלך.", ["assetlinks.json", "Android App Links"]);
G("WorkManager", "mobile-platforms-lifecycle", "Android Jetpack library for deferrable background work with constraints (network, charging). Jobs are persisted and survive process death and reboot.", "ספריית Jetpack של Android לעבודת רקע שאפשר לדחות, עם תנאים (רשת, טעינה). העבודות נשמרות ושורדות process death ו-reboot.");
G("Hermes", "mobile-platforms-lifecycle", "The JavaScript engine built for React Native: compiles JS to bytecode at build time for faster startup and lower memory. The default engine.", "מנוע JavaScript שנבנה בשביל React Native: מקמפל JS ל-bytecode בזמן ה-build, להפעלה מהירה יותר ופחות זיכרון. מנוע ברירת המחדל.");

// ───────────────────────────── 2. Release engineering ─────────────────────────────
const FASTLANE = `<pre># fastlane/Fastfile
platform :ios do
  lane :beta do
    setup_ci                                   # temporary keychain on the CI runner
    match(type: "appstore", readonly: true)    # certs + profiles from an encrypted git repo
    increment_build_number(build_number: ENV["GITHUB_RUN_NUMBER"])
    build_app(scheme: "Shop", export_method: "app-store")
    upload_to_testflight(skip_waiting_for_build_processing: true)
  end
end

platform :android do
  lane :internal do
    gradle(task: "bundle", build_type: "Release")    # .aab signed with the UPLOAD key
    upload_to_play_store(track: "internal")
  end
end</pre>`;
const MINVER = `<pre>GET /v1/app-config?platform=ios&amp;version=8.4.0
{
  "min_supported": "8.1.0",      // below this: blocking "please update" screen
  "recommended":   "8.4.1",      // below this: dismissible banner
  "flags": { "smart_cart": false, "new_checkout": true },
  "kill": { "reviews_upload": true }
}</pre>`;

INFRA.lessons.push({
  id: "mobile-release-engineering", track: "web", order: 71, icon: "🚢", level: 2, minutes: 18,
  title: b("Shipping Mobile Apps: Signing, Store Review, Phased Rollouts and Life Without Rollback",
           "לשחרר אפליקציית מובייל: חתימה, review בחנות, phased rollout וחיים בלי rollback"),
  tldr: b("On the backend you deploy and can roll back in a minute. On mobile you sign a binary, wait for store review, release it to 1% and grow slowly, and once it's on a phone you can never take it back. So mobile teams buy their safety in advance: every risky feature behind a remote flag, a kill switch, a server-side minimum supported version, and a pipeline that can ship a hotfix the same day.",
          "ב-backend עושים deploy ויכולים לעשות rollback בתוך דקה. במובייל חותמים על בינארי, מחכים ל-review בחנות, משחררים ל-1% וגדלים לאט, וברגע שהגרסה בטלפון אי אפשר לקחת אותה בחזרה. לכן צוותי מובייל קונים את הבטיחות מראש: כל פיצ'ר מסוכן מאחורי flag מרוחק, kill switch, גרסה מינימלית נתמכת שנקבעת בשרת, ו-pipeline שיודע לשחרר hotfix באותו יום."),
  analogy: b("Printing a book instead of editing a web page. Once copies are in readers' homes, you can't fix a typo in them. So publishers print a small first run, read the reviews, and only then print more. And clever authors leave a QR code on page 1 that points to an online page they can still change: that's your remote config.",
             "להדפיס ספר במקום לערוך דף אינטרנט. אחרי שהעותקים בבתים של הקוראים, אי אפשר לתקן בהם שגיאת כתיב. לכן הוצאות לאור מדפיסות מהדורה ראשונה קטנה, קוראות את הביקורות, ורק אז מדפיסות עוד. וסופרים חכמים משאירים בעמוד הראשון קוד QR שמוביל לדף אונליין שעדיין אפשר לשנות: זה ה-remote config שלך."),
  sections: [
    sec("Why mobile release is a different sport", "למה שחרור במובייל הוא ספורט אחר",
      `<p>Compare one change on the backend and on mobile:</p>
<table><tr><th></th><th>Backend service</th><th>Mobile app</th></tr>
<tr><td>Who installs it</td><td>You, on your servers</td><td>Each user, whenever they (or auto-update) decide</td></tr>
<tr><td>Gatekeeper</td><td>Your CI</td><td>Apple and Google review</td></tr>
<tr><td>Rollback</td><td>Minutes</td><td><strong>Impossible.</strong> You can only ship a newer version</td></tr>
<tr><td>Versions in production</td><td>1-2</td><td>Dozens, for years</td></tr></table>
<p>So the general release practices (trunk-based development, build once, release trains: see the lesson on <a href="#/lesson/release-engineering">release engineering</a>) get mobile-specific additions. Most teams run a <strong>release train</strong>: cut a release branch every week or two, stabilise for a few days, submit, phase out. A feature that misses the train waits for the next one, which keeps the schedule predictable for QA, marketing and the backend.</p>
<blockquote>💡 Real world: a typical large app has 5-10% of active users still on versions older than six months. Every backend change must keep them working (see <a href="#/lesson/backward-compat-deep">backward compatibility</a>).</blockquote>`,
      `<p>השווה שינוי אחד ב-backend ובמובייל:</p>
<table><tr><th></th><th>שירות backend</th><th>אפליקציית מובייל</th></tr>
<tr><td>מי מתקין</td><td>אתה, על השרתים שלך</td><td>כל משתמש, מתי שהוא (או העדכון האוטומטי) מחליט</td></tr>
<tr><td>שומר הסף</td><td>ה-CI שלך</td><td>ה-review של Apple ושל Google</td></tr>
<tr><td>Rollback</td><td>דקות</td><td><strong>בלתי אפשרי.</strong> אפשר רק לשחרר גרסה חדשה יותר</td></tr>
<tr><td>גרסאות בפרודקשן</td><td>1-2</td><td>עשרות, במשך שנים</td></tr></table>
<p>לכן הפרקטיקות הכלליות של release (trunk-based, build אחד שמקודם, release trains: ראה את השיעור על <a href="#/lesson/release-engineering">release engineering</a>) מקבלות תוספות של מובייל. רוב הצוותים עובדים עם <strong>release train</strong>: חותכים release branch כל שבוע או שבועיים, מייצבים כמה ימים, מגישים ומשחררים בהדרגה. פיצ'ר שפספס את הרכבת מחכה לבאה, וזה שומר על לוח זמנים צפוי ל-QA, לשיווק ול-backend.</p>
<blockquote>💡 מהשטח: באפליקציה גדולה טיפוסית, 5-10% מהמשתמשים הפעילים עדיין על גרסאות בנות יותר מחצי שנה. כל שינוי ב-backend חייב להמשיך לעבוד בשבילם (ראה <a href="#/lesson/backward-compat-deep">תאימות לאחור</a>).</blockquote>`),
    sec("Signing: who is allowed to publish this binary", "חתימה: מי רשאי לפרסם את הבינארי הזה",
      `<p><strong>iOS:</strong> three pieces must match. A <em>certificate</em> (your private key, signed by Apple: Development or Distribution), an <em>App ID</em> with its capabilities (push, Associated Domains, Sign in with Apple), and a <em>provisioning profile</em> that ties them together and says where the app may run (development devices, ad hoc list, App Store). Distribution certificates expire after a year; profiles too. "It builds on my Mac but not in CI" is almost always a missing certificate or a profile without a new capability.</p>
<p><strong>Android:</strong> with <strong>Play App Signing</strong> (required for new apps, which ship as <code>.aab</code> bundles) there are two keys. You sign uploads with your <em>upload key</em>; Google keeps the <em>app signing key</em> and signs what users download. Lose the upload key and Google can reset it; in the old model, losing the signing key meant you could never update the app again.</p>
<blockquote>⚠️ Production tip: keep signing material out of laptops. Store it in a secrets manager or an encrypted repo (fastlane <code>match</code>), give CI read-only access, use an App Store Connect API key instead of a person's Apple ID with 2FA, and put certificate expiry dates in the same alerting as your TLS certificates.</blockquote>`,
      `<p><strong>iOS:</strong> שלושה חלקים צריכים להתאים. <em>תעודה</em> (המפתח הפרטי שלך, חתום על ידי Apple: Development או Distribution), <em>App ID</em> עם היכולות שלו (push, Associated Domains, Sign in with Apple), ו-<em>provisioning profile</em> שקושר ביניהם ואומר איפה מותר לאפליקציה לרוץ (מכשירי פיתוח, רשימת ad hoc, App Store). תעודות Distribution פגות אחרי שנה, וגם ה-profiles. "זה נבנה אצלי ב-Mac אבל לא ב-CI" זה כמעט תמיד תעודה חסרה או profile בלי יכולת חדשה שהוספת.</p>
<p><strong>Android:</strong> עם <strong>Play App Signing</strong> (חובה לאפליקציות חדשות, שנשלחות כ-bundle מסוג <code>.aab</code>) יש שני מפתחות. אתה חותם את ההעלאות ב-<em>upload key</em>, ו-Google מחזיקה את <em>מפתח החתימה של האפליקציה</em> וחותמת בו את מה שמשתמשים מורידים. אם איבדת את ה-upload key, Google יכולה לאפס אותו. במודל הישן, איבוד מפתח החתימה אמר שלעולם לא תוכל לעדכן את האפליקציה.</p>
<blockquote>⚠️ טיפ לפרודקשן: אל תשאיר חומרי חתימה במחשבים ניידים. שמור אותם במנהל סודות או ב-repo מוצפן (<code>match</code> של fastlane), תן ל-CI גישת קריאה בלבד, השתמש ב-API key של App Store Connect במקום ב-Apple ID של אדם עם 2FA, ותכניס את תאריכי התפוגה של התעודות לאותו alerting של תעודות ה-TLS.</blockquote>`),
    sec("The pipeline: macOS runners, fastlane, build numbers", "ה-pipeline: מכונות macOS, fastlane ומספרי build",
      `<p>iOS builds need macOS and Xcode, so CI uses macOS runners (GitHub Actions, Bitrise, Xcode Cloud, CircleCI). They are slower and cost several times more per minute than Linux runners, so cache dependencies (SwiftPM, CocoaPods, Gradle) and run unit tests on Linux where you can (Android, KMP, JS logic). <strong>fastlane</strong> is the common glue for both stores:</p>
${FASTLANE}
<p><strong>Two numbers per release:</strong> the marketing version the user sees (<code>CFBundleShortVersionString</code> / <code>versionName</code>, e.g. 8.4.0) and a build number that must always increase (<code>CFBundleVersion</code> / <code>versionCode</code>, an integer on Android). Derive the build number from CI, never by hand, or two branches will collide on upload.</p>
<blockquote>💡 Real world: each spring Apple requires new uploads to use a recent Xcode and SDK, and each year Google Play raises the minimum target API level (deadline August 31). Put both in the team calendar: missing them blocks your next release, including hotfixes.</blockquote>`,
      `<p>build של iOS צריך macOS ו-Xcode, ולכן ה-CI משתמש במכונות macOS (GitHub Actions, Bitrise, Xcode Cloud, CircleCI). הן איטיות יותר ועולות פי כמה לדקה ממכונות Linux, אז תשמור cache של התלויות (SwiftPM, CocoaPods, Gradle) ותריץ unit tests על Linux איפה שאפשר (Android, KMP, לוגיקת JS). <strong>fastlane</strong> הוא הדבק הנפוץ לשתי החנויות:</p>
${FASTLANE}
<p><strong>שני מספרים לכל גרסה:</strong> גרסת השיווק שהמשתמש רואה (<code>CFBundleShortVersionString</code> או <code>versionName</code>, למשל 8.4.0), ומספר build שחייב תמיד לעלות (<code>CFBundleVersion</code> או <code>versionCode</code>, מספר שלם ב-Android). גזור את מספר ה-build מה-CI ולא ידנית, אחרת שני branches יתנגשו בהעלאה.</p>
<blockquote>💡 מהשטח: בכל אביב Apple דורשת שהעלאות חדשות ייבנו עם Xcode ו-SDK עדכניים, ובכל שנה Google Play מעלה את רמת ה-target API המינימלית (המועד: 31 באוגוסט). תכניס את שניהם ליומן של הצוות: פספוס חוסם את הגרסה הבאה, כולל hotfixes.</blockquote>`),
    sec("Beta tracks and store review", "מסלולי בטא וה-review בחנות",
      `<table><tr><th></th><th>Apple</th><th>Google Play</th></tr>
<tr><td>Internal testing</td><td>TestFlight internal: up to 100 team members, no review</td><td>Internal track: up to 100 testers, available in minutes</td></tr>
<tr><td>Wider beta</td><td>TestFlight external: up to 10,000 testers by email or public link; the first build of a version goes through beta review. Builds expire after 90 days</td><td>Closed and open tracks. New personal developer accounts must run a closed test with at least 12 testers for 14 days before production</td></tr>
<tr><td>Review time</td><td>Usually within 24-48 hours; rejections cite a guideline number</td><td>Usually hours to a few days; can take longer for new apps or sensitive permissions</td></tr>
<tr><td>Emergency</td><td>Expedited review request for a critical bug fix</td><td>No formal expedite; updates are usually fast</td></tr></table>
<p>Plan for review as a <strong>non-deterministic step</strong> of your pipeline: submit early in the week, never schedule a marketing launch for the same day as submission, and use "manual release after approval" so approval and release are separate decisions.</p>
<blockquote>⚠️ Production tip: the most common rejections are crashes during review, a login the reviewer can't pass (give a demo account in the review notes), missing privacy details, and payments for digital goods outside the store's billing.</blockquote>`,
      `<table><tr><th></th><th>Apple</th><th>Google Play</th></tr>
<tr><td>בדיקות פנימיות</td><td>TestFlight פנימי: עד 100 אנשי צוות, בלי review</td><td>Internal track: עד 100 בודקים, זמין תוך דקות</td></tr>
<tr><td>בטא רחבה</td><td>TestFlight חיצוני: עד 10,000 בודקים במייל או בקישור ציבורי. ה-build הראשון של כל גרסה עובר beta review, ו-builds פגים אחרי 90 יום</td><td>מסלולי closed ו-open. חשבונות מפתח פרטיים חדשים חייבים להריץ closed test עם לפחות 12 בודקים במשך 14 יום לפני production</td></tr>
<tr><td>זמן review</td><td>בדרך כלל תוך 24-48 שעות, ודחייה מציינת מספר של guideline</td><td>בדרך כלל שעות עד כמה ימים, ויכול לקחת יותר לאפליקציות חדשות או להרשאות רגישות</td></tr>
<tr><td>חירום</td><td>בקשת expedited review לתיקון באג קריטי</td><td>אין מסלול מזורז רשמי, ועדכונים בדרך כלל מהירים</td></tr></table>
<p>תתכנן את ה-review כ<strong>שלב לא דטרמיניסטי</strong> ב-pipeline: תגיש בתחילת השבוע, לעולם אל תקבע השקה שיווקית לאותו יום של ההגשה, ותשתמש ב"שחרור ידני אחרי אישור" כדי שהאישור והשחרור יהיו שתי החלטות נפרדות.</p>
<blockquote>⚠️ טיפ לפרודקשן: הדחיות הנפוצות הן crash בזמן ה-review, התחברות שהבודק לא מצליח לעבור (תן חשבון דמו בהערות ל-review), פרטי פרטיות חסרים, ותשלום על מוצרים דיגיטליים מחוץ למערכת החיוב של החנות.</blockquote>`),
    sec("Phased rollout: your only brake", "שחרור הדרגתי (phased rollout): הבלם היחיד שלך",
      `<p><strong>Apple phased release</strong> spreads an update over 7 days to users with automatic updates on: <strong>1%, 2%, 5%, 10%, 20%, 50%, 100%</strong>. You can pause it (up to 30 days in total) or release to everyone at once. Anyone can still update manually from the App Store, and new installs always get the latest version.</p>
<p><strong>Google Play staged rollout</strong> lets you choose any percentage (1%, 5%, 20%…) and raise it when you like. You can <strong>halt</strong> it: no new users get the version, but those who have it keep it.</p>
<p>Make every step a gate, decided by data, not by the calendar:</p>
<pre>day 1  1%   crash-free users ≥ 99.5%?  ANR/startup no worse than previous?  key funnel OK?
day 2  2%   ... same checks, now with enough sessions per OS version
day 4  10%  ... look per OS version and per device model, not only the total
any step:   red → pause/halt → flag off / hotfix</pre>
<blockquote>💡 Real world: at 1% of a million-user app you get ~10,000 users a day: enough to see a crash that hits everyone, not enough for one that hits only Android 12 on one phone brand. That's why the per-segment view matters more than the total.</blockquote>`,
      `<p><strong>Phased release של Apple</strong> פורס עדכון על 7 ימים למשתמשים שהעדכון האוטומטי אצלם פעיל: <strong>1%, 2%, 5%, 10%, 20%, 50%, 100%</strong>. אפשר להשהות (עד 30 יום בסך הכול) או לשחרר לכולם בבת אחת. כל אחד עדיין יכול לעדכן ידנית מה-App Store, והתקנות חדשות תמיד מקבלות את הגרסה האחרונה.</p>
<p><strong>Staged rollout של Google Play</strong> מאפשר לבחור כל אחוז (1%, 5%, 20% וכו') ולהעלות מתי שרוצים. אפשר לעשות לו <strong>halt</strong>: משתמשים חדשים לא יקבלו את הגרסה, אבל מי שכבר קיבל נשאר איתה.</p>
<p>תהפוך כל שלב ל-gate שמחליטים עליו לפי נתונים ולא לפי היומן:</p>
<pre>day 1  1%   crash-free users ≥ 99.5%?  ANR/startup no worse than previous?  key funnel OK?
day 2  2%   ... same checks, now with enough sessions per OS version
day 4  10%  ... look per OS version and per device model, not only the total
any step:   red → pause/halt → flag off / hotfix</pre>
<blockquote>💡 מהשטח: ב-1% של אפליקציה עם מיליון משתמשים מקבלים בערך 10,000 משתמשים ביום: מספיק כדי לראות crash שפוגע בכולם, לא מספיק בשביל crash שפוגע רק ב-Android 12 על מותג טלפון אחד. בגלל זה התצוגה לפי פלח חשובה יותר מהסך הכול.</blockquote>`),
    sec("Life without rollback: flags, kill switches, minimum version, OTA", "חיים בלי rollback: דגלים, מתג כיבוי, גרסה מינימלית ועדכוני OTA",
      `<p>Since you can't pull a binary back, you build the undo button <strong>into the binary</strong>, before you need it:</p>
<ul><li><strong>Feature flags</strong> (see <a href="#/lesson/arch-feature-flags">feature flags</a>): ship the code dark, turn it on from the server, target by app version and OS version.</li>
<li><strong>Kill switch</strong>: a flag whose only job is to turn a feature <em>off</em> fast, and which the app reads early, before the risky code runs. Cache the last value on the device, with a safe default if the config never arrives.</li>
<li><strong>Remote config with a minimum supported version</strong>: the app asks the server on start and shows a blocking "please update" screen below <code>min_supported</code>, or a soft banner below <code>recommended</code>. It must exist in version 1: you can't add it later to apps already in the field.</li>
<li><strong>OTA updates</strong> (React Native with Expo EAS Update, or your own): replace the JS bundle and assets without store review. Both stores allow downloaded interpreted code only if it doesn't change the app's main purpose or add features that bypass review; native code can never change this way. Microsoft App Center, home of CodePush, was retired on March 31, 2025.</li></ul>
${MINVER}
<blockquote>⚠️ Production tip: forced update is a blunt tool. It sends every affected user to the store at once, and people on old OS versions may have no version to update to. Use it for security and broken-protocol cases, and a soft prompt for everything else.</blockquote>`,
      `<p>מכיוון שאי אפשר למשוך בינארי בחזרה, בונים את כפתור ה-undo <strong>בתוך הבינארי</strong>, לפני שצריכים אותו:</p>
<ul><li><strong>Feature flags</strong> (ראה <a href="#/lesson/arch-feature-flags">feature flags</a>): משחררים את הקוד כבוי, מדליקים מהשרת, ומכוונים לפי גרסת אפליקציה וגרסת מערכת הפעלה.</li>
<li><strong>Kill switch</strong>: flag שכל תפקידו לכבות פיצ'ר מהר, והאפליקציה קוראת אותו מוקדם, לפני שהקוד המסוכן רץ. שמור במכשיר את הערך האחרון, עם ברירת מחדל בטוחה למקרה שה-config לא מגיע.</li>
<li><strong>Remote config עם גרסה מינימלית נתמכת</strong>: האפליקציה שואלת את השרת בהפעלה ומציגה מסך חוסם של "צריך לעדכן" מתחת ל-<code>min_supported</code>, או באנר רך מתחת ל-<code>recommended</code>. זה חייב להיות כבר בגרסה 1: אי אפשר להוסיף את זה אחר כך לאפליקציות שכבר בשטח.</li>
<li><strong>עדכוני OTA</strong> (ב-React Native עם Expo EAS Update, או פתרון משלך): מחליפים את ה-bundle של JS ואת ה-assets בלי review בחנות. שתי החנויות מתירות קוד מפורש שהורד רק אם הוא לא משנה את המטרה העיקרית של האפליקציה ולא מוסיף פיצ'רים שעוקפים את ה-review. קוד נייטיב לעולם לא משתנה בדרך הזו. Microsoft App Center, הבית של CodePush, נסגר ב-31 במרץ 2025.</li></ul>
${MINVER}
<blockquote>⚠️ טיפ לפרודקשן: עדכון כפוי הוא כלי גס. הוא שולח את כל המשתמשים שנפגעו לחנות בבת אחת, ולמי שעל מערכת הפעלה ישנה אולי אין בכלל גרסה לעדכן אליה. תשתמש בו למקרי אבטחה ופרוטוקול שבור, ובבקשה רכה לכל השאר.</blockquote>`)
  ],
  diagram: "merge -> release branch (train cut) -> CI: build + sign + tests -> TestFlight / internal track\n   -> store review (hours..days, non-deterministic) -> approved, manual release\n   -> phased: 1% -> 2% -> 5% -> 10% -> 20% -> 50% -> 100%   (gate on crash-free, ANR, funnel)\n                      |\n                  red? pause / halt  ->  flag off (minutes)  ->  hotfix x.y.1 (expedited review)\n\nNo rollback: the binary on the phone stays. Undo must live inside it (flags, kill switch, min version).",
  handsOn: [
    { cmd: "bundle exec fastlane ios beta   # and: bundle exec fastlane android internal", what: b("Runs the lanes above: signs with certificates from match, builds, and uploads to TestFlight or the Play internal track. Run it in CI, not on a laptop.", "מריץ את ה-lanes שלמעלה: חותם עם התעודות מ-match, בונה ומעלה ל-TestFlight או ל-internal track של Play. תריץ ב-CI ולא במחשב נייד.") },
    { cmd: "./gradlew bundleRelease && keytool -printcert -jarfile app/build/outputs/bundle/release/app-release.aab", what: b("Builds the Android App Bundle and prints which certificate signed it: it should be your upload key, not the debug key.", "בונה את ה-App Bundle של Android ומדפיס באיזו תעודה הוא נחתם: זה צריך להיות ה-upload key ולא מפתח ה-debug.") },
    { cmd: "security find-identity -v -p codesigning   # macOS", what: b("Lists the signing identities in the keychain with their names. A missing 'Apple Distribution' line explains most CI signing failures.", "מציג את זהויות החתימה ב-keychain עם השמות שלהן. שורת Apple Distribution חסרה מסבירה את רוב כשלי החתימה ב-CI.") },
    { cmd: "curl -s 'https://api.acme.com/v1/app-config?platform=android&version=8.0.2' | jq '{min_supported, recommended, flags}'", what: b("Checks what an old client will be told on start. Test the update screen with a version below min_supported before you ever need it.", "בודק מה יגידו ללקוח ישן בהפעלה. תבדוק את מסך העדכון עם גרסה מתחת ל-min_supported לפני שאתה צריך אותו באמת.") }
  ],
  mnemonic: b("Sign, Submit, Stage, Switch: the binary is forever, so the off-switch ships inside it.", "חותמים, מגישים, מדרגים, מכבים: הבינארי לנצח, אז מתג הכיבוי נשלח בתוכו."),
  pitfalls: [
    b("<strong>Adding the minimum-version check \"later\".</strong> Versions already installed will never ask, so you can't force them off a broken protocol.", "<strong>להוסיף את בדיקת הגרסה המינימלית \"אחר כך\".</strong> גרסאות שכבר מותקנות לעולם לא ישאלו, ואז אי אפשר להוריד אותן מפרוטוקול שבור."),
    b("<strong>Watching only the total crash rate during rollout.</strong> A crash that hits one OS version or one device model hides inside a healthy average.", "<strong>להסתכל רק על שיעור ה-crash הכולל בזמן ה-rollout.</strong> crash שפוגע בגרסת מערכת הפעלה אחת או בדגם מכשיר אחד מתחבא בתוך ממוצע בריא."),
    b("<strong>Releasing a backend change and the app that needs it on the same day.</strong> Review delays and slow adoption mean the backend must work with both old and new apps for months.", "<strong>לשחרר שינוי ב-backend ואת האפליקציה שצריכה אותו באותו יום.</strong> עיכובים ב-review ואימוץ איטי אומרים שה-backend חייב לעבוד עם אפליקציות ישנות וחדשות במשך חודשים."),
    b("<strong>Signing keys on one engineer's laptop.</strong> When they leave or the laptop dies, nobody can ship a hotfix.", "<strong>מפתחות חתימה במחשב של מהנדס אחד.</strong> כשהוא עוזב או שהמחשב מת, אף אחד לא יכול לשחרר hotfix.")
  ],
  interview: [
    { q: b("(Junior) What's the difference between the version and the build number?", "(Junior) מה ההבדל בין מספר הגרסה למספר ה-build?"),
      a: b("The version (8.4.0) is what users see and what you use in release notes. The build number (CFBundleVersion, versionCode) identifies each uploaded binary and must always increase; you may upload several builds of 8.4.0 to TestFlight. I let CI set the build number so it's unique.", "הגרסה (8.4.0) היא מה שמשתמשים רואים ומה שמופיע ב-release notes. מספר ה-build (CFBundleVersion, versionCode) מזהה כל בינארי שהועלה וחייב תמיד לעלות, ואפשר להעלות כמה builds של 8.4.0 ל-TestFlight. אני נותן ל-CI לקבוע את מספר ה-build כדי שיהיה ייחודי.") },
    { q: b("(Mid) Why can't you roll back a mobile release, and what do you do instead?", "(Mid) למה אי אפשר לעשות rollback לגרסת מובייל, ומה עושים במקום?"),
      a: b("The binary is already on users' phones and stores only accept a higher build number, so 'rollback' means shipping a new version, which takes review time. Instead: phased release so few users get it, pause/halt at the first red signal, remote flags and kill switches to turn off the faulty feature in minutes, and a hotfix with an expedited review. For JS-based apps, an OTA update can replace the bundle.", "הבינארי כבר בטלפונים של המשתמשים, והחנויות מקבלות רק מספר build גבוה יותר, אז \"rollback\" פירושו לשחרר גרסה חדשה, וזה לוקח זמן review. במקום זה: phased release כדי שמעט משתמשים יקבלו אותה, pause או halt בסימן האדום הראשון, flags מרוחקים ו-kill switches כדי לכבות את הפיצ'ר התקול בתוך דקות, ו-hotfix עם expedited review. באפליקציות מבוססות JS, עדכון OTA יכול להחליף את ה-bundle.") },
    { q: b("(Senior) Design the go/no-go gates for a phased rollout.", "(Senior) תכנן את ה-gates של go/no-go ל-phased rollout."),
      a: b("Compare the new version to the previous one on the same days, not to an absolute number: crash-free users and sessions, ANR rate, cold start p90, API error rate by app version, and one or two business funnels (login, checkout). Slice by OS version, device model and country. Require a minimum sample per slice before deciding. Automate it: a job reads Crashlytics/Sentry and the Play/App Store Connect APIs, posts a report, and pauses the rollout automatically on a clear regression. Humans approve going up; automation is allowed to stop.", "להשוות את הגרסה החדשה לקודמת באותם ימים, ולא למספר מוחלט: crash-free users ו-sessions, שיעור ANR, cold start ב-p90, שיעור שגיאות API לפי גרסת אפליקציה, ואחד או שניים מה-funnels העסקיים (login, checkout). לפלח לפי גרסת מערכת הפעלה, דגם מכשיר ומדינה. לדרוש מדגם מינימלי בכל פלח לפני החלטה. לעשות את זה אוטומטי: job שקורא מ-Crashlytics או Sentry ומה-API של Play ושל App Store Connect, מפרסם דוח ומשהה את ה-rollout לבד ברגרסיה ברורה. בני אדם מאשרים לעלות, ולאוטומציה מותר לעצור.") },
    { q: b("(Senior) Your React Native team wants to ship all fixes via OTA updates to skip review. Your view?", "(Senior) צוות ה-React Native רוצה לשחרר את כל התיקונים ב-OTA כדי לדלג על ה-review. מה דעתך?"),
      a: b("OTA is great for JS bug fixes and copy changes, but it has limits: store rules forbid changing the app's purpose or shipping features that would need review, native code and new permissions can't be updated, and each OTA must target the exact native runtime version it was built for. It's also a deploy pipeline of its own, so it needs the same staging, percentage rollout, monitoring and rollback (which OTA does allow). I'd use it for hotfixes with a clear policy, not as the main release channel.", "OTA מצוין לתיקוני באגים ב-JS ולשינויי טקסט, אבל יש לו גבולות: כללי החנויות אוסרים לשנות את מטרת האפליקציה או לשחרר פיצ'רים שהיו צריכים review, אי אפשר לעדכן קוד נייטיב והרשאות חדשות, וכל עדכון OTA חייב להתאים בדיוק ל-runtime הנייטיב שבשבילו נבנה. זה גם pipeline של deploy בפני עצמו, אז צריך בו אותו staging, rollout באחוזים, ניטור ו-rollback (ש-OTA כן מאפשר). הייתי משתמש בו ל-hotfixes עם מדיניות ברורה, ולא כערוץ השחרור הראשי.") },
    { q: b("(Principal) 12% of your users are on app versions over a year old, and they force the backend to keep three API versions alive. What's your strategy?", "(Principal) 12% מהמשתמשים על גרסאות בנות יותר משנה, והם מכריחים את ה-backend להחזיק שלוש גרסאות API בחיים. מה האסטרטגיה שלך?"),
      a: b("First find out why: often they're on OS versions our new builds don't support, or auto-update is off. Then a published support policy (e.g. we support versions from the last 12 months and OS N-2), measured by an app-version dashboard. A soft-update banner for a few months, then raise min_supported in steps while watching support tickets and revenue from those users. On the backend, put translation for old clients in a BFF or adapter layer so the core services move on. The decision is a business trade-off: cost of maintaining old APIs versus users lost by forcing them, and I'd present it that way with numbers.", "קודם להבין למה: לעיתים קרובות הם על גרסאות מערכת הפעלה שה-builds החדשים לא תומכים בהן, או שהעדכון האוטומטי כבוי. אחר כך מדיניות תמיכה מפורסמת (למשל: תומכים בגרסאות מ-12 החודשים האחרונים ובמערכת הפעלה N-2), שנמדדת בדשבורד של גרסאות אפליקציה. באנר עדכון רך לכמה חודשים, ואז להעלות את min_supported בשלבים תוך מעקב אחרי פניות תמיכה והכנסות מהמשתמשים האלה. ב-backend, לשים את התרגום ללקוחות ישנים בשכבת BFF או adapter, כדי שהשירותים המרכזיים יתקדמו. ההחלטה היא trade-off עסקי: עלות התחזוקה של API-ים ישנים מול משתמשים שנאבד אם נכריח אותם, והייתי מציג אותה כך, עם מספרים.") }
  ],
  quiz: [
    { q: b("Day 3 of an Apple phased release (5%). Crashes spike. What does pausing do?", "יום 3 של phased release ב-Apple (5%). יש קפיצה ב-crashes. מה עושה ההשהיה?"),
      options: [b("Uninstalls the version from the 5%", "מסירה את הגרסה מה-5%"), b("Stops automatic updates to more users; the 5% keep it and manual updates still work", "עוצרת עדכונים אוטומטיים למשתמשים נוספים. ה-5% נשארים איתה ועדכון ידני עדיין אפשרי"), b("Reverts everyone to the previous version", "מחזירה את כולם לגרסה הקודמת"), b("Removes the app from the store", "מורידה את האפליקציה מהחנות")],
      answer: 1, explain: b("Pause only stops the automatic spread. That's why you need a flag or a hotfix for those who already have it.", "השהיה רק עוצרת את ההתפשטות האוטומטית. בגלל זה צריך flag או hotfix בשביל מי שכבר קיבל.") },
    { q: b("With Play App Signing, which key do you lose with the least damage?", "עם Play App Signing, איזה מפתח הכי פחות מזיק לאבד?"),
      options: [b("The upload key: Google can reset it", "ה-upload key: Google יכולה לאפס אותו"), b("The app signing key, which you hold", "מפתח החתימה, שנמצא אצלך"), b("Both are fatal", "שניהם קטלניים"), b("Neither matters", "אף אחד מהם לא משנה")],
      answer: 0, explain: b("Google holds the app signing key; you hold only the upload key, which can be replaced through Play Console support.", "Google מחזיקה את מפתח החתימה, ואצלך רק ה-upload key, שאפשר להחליף דרך התמיכה של Play Console.") },
    { q: b("Why must the minimum-supported-version check ship in the first version?", "למה בדיקת הגרסה המינימלית חייבת להיות כבר בגרסה הראשונה?"),
      options: [b("Store rules require it", "כללי החנות מחייבים"), b("Apps already installed can't learn new behaviour without an update", "אפליקציות שכבר מותקנות לא יכולות ללמוד התנהגות חדשה בלי עדכון"), b("It makes the binary smaller", "זה מקטין את הבינארי"), b("Review is faster with it", "ה-review מהיר יותר איתה")],
      answer: 1, explain: b("Only code already on the device can react to the server's answer.", "רק קוד שכבר במכשיר יכול להגיב לתשובה מהשרת.") },
    { q: b("Which change can an OTA update (EAS Update) NOT deliver?", "איזה שינוי עדכון OTA (EAS Update) לא יכול להעביר?"),
      options: [b("A fixed JS function", "פונקציית JS מתוקנת"), b("New text and images", "טקסט ותמונות חדשים"), b("A new native module that needs a new permission", "מודול נייטיב חדש שצריך הרשאה חדשה"), b("A changed screen layout in JS", "פריסת מסך שהשתנתה ב-JS")],
      answer: 2, explain: b("Native code and permissions are part of the signed binary and need a store release.", "קוד נייטיב והרשאות הם חלק מהבינארי החתום, ודורשים שחרור דרך החנות.") }
  ],
  related: ["release-engineering", "arch-feature-flags", "feature-flags-operations", "backward-compat-deep", "mobile-crashes-observability-testing", "mobile-platforms-lifecycle"]
});
G("Provisioning profile", "mobile-release-engineering", "Apple file that ties an app ID, a signing certificate and (for development) a list of devices together, and says where the signed app may run.", "קובץ של Apple שקושר App ID ותעודת חתימה, ובפיתוח גם רשימת מכשירים,, ואומר איפה האפליקציה החתומה רשאית לרוץ.");
G("Play App Signing", "mobile-release-engineering", "Google Play holds your app signing key and signs what users download; you sign uploads with a separate, replaceable upload key.", "Google Play מחזיקה את מפתח החתימה של האפליקציה וחותמת את מה שמשתמשים מורידים, ואתה חותם את ההעלאות ב-upload key נפרד שאפשר להחליף.", ["upload key"]);
G("Phased release", "mobile-release-engineering", "Gradual release of an app update to a growing share of users (Apple: 1% to 100% over 7 days; Google Play: staged rollout by percentage), with pause or halt.", "שחרור הדרגתי של עדכון אפליקציה לחלק הולך וגדל מהמשתמשים (ב-Apple מ-1% ל-100% במשך 7 ימים, וב-Google Play staged rollout לפי אחוזים), עם אפשרות להשהות או לעצור.", ["staged rollout", "phased rollout"]);
G("TestFlight", "mobile-release-engineering", "Apple's beta distribution: up to 100 internal and 10,000 external testers; builds expire after 90 days.", "ההפצה של Apple לגרסאות בטא: עד 100 בודקים פנימיים ו-10,000 חיצוניים. builds פגים אחרי 90 יום.");
G("OTA update", "mobile-release-engineering", "Over-the-air update of an app's JavaScript bundle and assets (e.g. Expo EAS Update) without a store release. Native code can't change this way.", "עדכון over-the-air של ה-bundle של JavaScript ושל ה-assets באפליקציה (למשל Expo EAS Update) בלי שחרור בחנות. קוד נייטיב לא משתנה בדרך הזו.", ["EAS Update", "CodePush"]);
G("Minimum supported version", "mobile-release-engineering", "A value the server returns to the app; versions below it show a blocking update screen. The only way to bound how old the clients in the field are.", "ערך שהשרת מחזיר לאפליקציה. גרסאות מתחתיו מציגות מסך עדכון חוסם. הדרך היחידה להגביל עד כמה ישנים הלקוחות בשטח.", ["forced update", "force update"]);

// ───────────────────────────── 3. API and offline sync ─────────────────────────────
const OUTBOX = `<pre>-- on the device (SQLite / Room / Core Data)
CREATE TABLE outbox (
  id              TEXT PRIMARY KEY,      -- UUID created on the device = idempotency key
  op              TEXT NOT NULL,         -- 'add_to_cart', 'post_comment'
  payload         TEXT NOT NULL,         -- JSON
  base_version    INTEGER,               -- server version the user edited
  attempts        INTEGER DEFAULT 0,
  next_attempt_at INTEGER                -- epoch ms, for backoff
);

POST /v1/cart/items
Idempotency-Key: 7f9c1e2a-...-c41d
If-Match: "v17"
→ 201 Created          first time
→ 201 Created (same)   retry after a lost response: server returns the stored result
→ 409 / 412            someone else changed it: resolve the conflict</pre>`;
INFRA.lessons.push({
  id: "mobile-api-offline-sync", track: "web", order: 72, icon: "📶", level: 3, minutes: 19,
  title: b("APIs and Data for Mobile Clients: Old Versions, Slow Radios, Offline-First and Sync",
           "API ונתונים ללקוחות מובייל: גרסאות ישנות, רדיו איטי, offline-first וסנכרון"),
  tldr: b("Design mobile APIs for three facts: clients you shipped live for years, every round trip on cellular costs 50-300 ms and battery, and the network disappears in elevators. So change APIs only additively, give each screen one call (often through a BFF), keep a local database as the app's truth, send writes through an outbox with idempotency keys, retry with backoff and jitter, and decide in advance who wins a conflict.",
          "מתכננים API למובייל לפי שלוש עובדות: לקוחות ששחררת חיים שנים, כל round trip בסלולר עולה 50-300 ms וסוללה, והרשת נעלמת במעליות. לכן משנים API רק בתוספות, נותנים לכל מסך קריאה אחת (הרבה פעמים דרך BFF), מחזיקים מסד נתונים מקומי כמקור האמת של האפליקציה, שולחים כתיבות דרך outbox עם idempotency keys, עושים retry עם backoff ו-jitter, ומחליטים מראש מי מנצח בקונפליקט."),
  analogy: b("A field reporter with a notebook. They can't phone the editor for every word, so they write everything in the notebook first, and when there's signal they send one bundle of stories, each numbered so the editor never prints the same one twice. If the editor changed a story meanwhile, there's a rule for whose version is printed. And the editor knows some reporters still use last year's notebook format, so the newsroom keeps accepting it.",
             "כתב שטח עם מחברת. הוא לא יכול להתקשר לעורך על כל מילה, אז הוא כותב הכול קודם במחברת, וכשיש קליטה הוא שולח חבילה אחת של כתבות, כל אחת עם מספר כדי שהעורך לעולם לא ידפיס אותה פעמיים. אם העורך שינה כתבה בינתיים, יש כלל של מי הגרסה שמודפסת. והעורך יודע שחלק מהכתבים עדיין עובדים בפורמט של המחברת מהשנה שעברה, אז המערכת ממשיכה לקבל אותו."),
  sections: [
    sec("The client you can't update", "הלקוח שאי אפשר לעדכן",
      `<p>A web frontend and its API deploy together. A mobile app from 18 months ago is still calling you today, with its own idea of every field. That changes API design:</p>
<ul><li><strong>Additive changes only</strong>: add optional fields, never rename or remove, never change a type or a meaning. Unknown enum values must not crash old clients, so clients parse defensively ("unknown" case) from version 1.</li>
<li><strong>Versioned endpoints</strong> (<code>/v2/orders</code>) for real breaks, kept alive until the version-share dashboard says the old clients are gone or below <code>min_supported</code>. The patterns are in <a href="#/lesson/backward-compat-deep">backward compatibility</a>.</li>
<li><strong>Send the app version on every request</strong> (<code>User-Agent: AcmeShop/8.4.0 (iOS 18.5; iPhone15,2)</code> or an <code>X-App-Version</code> header). Then logs, metrics and the server can treat versions differently.</li>
<li><strong>BFF per client</strong>: a thin backend for the mobile app shapes responses per screen, hides service changes, and lets you adapt for old versions in one place.</li></ul>
<blockquote>💡 Real world: server-driven UI (the server sends a screen description, the app renders known components) is how big apps change layouts without a release. It moves the compatibility problem to "which components does this version know?", which you answer by version.</blockquote>`,
      `<p>frontend של web וה-API שלו עולים יחד. אפליקציית מובייל מלפני 18 חודשים עדיין קוראת לך היום, עם הרעיון שלה לגבי כל שדה. זה משנה את תכנון ה-API:</p>
<ul><li><strong>רק שינויים שמוסיפים</strong>: להוסיף שדות אופציונליים, לא לשנות שם ולא להסיר, לא לשנות type או משמעות. ערך enum לא מוכר אסור שיפיל לקוח ישן, ולכן הלקוח מפענח בזהירות (מקרה של unknown) כבר מגרסה 1.</li>
<li><strong>Endpoints עם גרסה</strong> (<code>/v2/orders</code>) לשבירות אמיתיות, שנשארים בחיים עד שדשבורד הגרסאות מראה שהלקוחות הישנים נעלמו או ירדו מתחת ל-<code>min_supported</code>. הדפוסים נמצאים ב<a href="#/lesson/backward-compat-deep">שיעור על תאימות לאחור</a>.</li>
<li><strong>שלח את גרסת האפליקציה בכל בקשה</strong> (<code>User-Agent: AcmeShop/8.4.0 (iOS 18.5; iPhone15,2)</code> או header בשם <code>X-App-Version</code>). כך הלוגים, המטריקות והשרת יכולים להתייחס לגרסאות בצורה שונה.</li>
<li><strong>BFF לכל לקוח</strong>: backend דק לאפליקציית המובייל מעצב את התשובות לפי מסך, מסתיר שינויים בשירותים, ומאפשר להתאים לגרסאות ישנות במקום אחד.</li></ul>
<blockquote>💡 מהשטח: server-driven UI (השרת שולח תיאור של המסך, והאפליקציה מציירת רכיבים שהיא מכירה) הוא הדרך שבה אפליקציות גדולות משנות פריסות בלי שחרור. זה מעביר את בעיית התאימות לשאלה "אילו רכיבים הגרסה הזו מכירה?", ועליה עונים לפי גרסה.</blockquote>`),
    sec("The radio is your bottleneck", "הרדיו הוא צוואר הבקבוק",
      `<p>On 4G/5G a round trip is typically 50-100 ms when the signal is good and 300 ms or more when it isn't, plus a few hundred ms to wake the radio from idle. Ten sequential calls for one screen can mean two seconds of waiting, and every wake-up costs battery. What helps, in order of impact:</p>
<ul><li><strong>Fewer round trips</strong>: one call per screen (BFF or GraphQL), parallel instead of chained requests, HTTP/2 or HTTP/3 to reuse one connection (QUIC also survives switching from Wi-Fi to cellular).</li>
<li><strong>Smaller payloads</strong>: field selection, gzip or Brotli (often 70-90% smaller for JSON), images sized per screen density from a CDN, not the original upload.</li>
<li><strong>GraphQL persisted queries</strong>: the app sends a hash instead of a 4 KB query text, which also lets the server allow only known queries (see <a href="#/lesson/arch-graphql-production">GraphQL in production</a>).</li>
<li><strong>Don't download twice</strong>: <code>ETag</code> + <code>If-None-Match</code> returns <code>304 Not Modified</code> with no body; <code>Cache-Control</code> lets the HTTP client cache answer without the network at all.</li>
<li><strong>Cursor pagination</strong> for feeds (<a href="#/lesson/pr-ids-pagination">IDs and pagination</a>): offsets skip or duplicate items when new ones arrive while the user scrolls.</li>
<li><strong>Batch background chatter</strong>: analytics and logs go in one compressed request every minute or when the app goes to the background, not one per event.</li></ul>`,
      `<p>ב-4G או 5G, round trip לוקח בדרך כלל 50-100 ms כשהקליטה טובה, ו-300 ms ויותר כשהיא לא, ועוד כמה מאות ms כדי להעיר את הרדיו ממצב idle. עשר קריאות ברצף בשביל מסך אחד יכולות להיות שתי שניות של המתנה, וכל התעוררות עולה סוללה. מה עוזר, לפי סדר ההשפעה:</p>
<ul><li><strong>פחות round trips</strong>: קריאה אחת למסך (BFF או GraphQL), בקשות במקביל במקום בשרשרת, ו-HTTP/2 או HTTP/3 כדי להשתמש בחיבור אחד (QUIC גם שורד מעבר מ-Wi-Fi לסלולר).</li>
<li><strong>payloads קטנים</strong>: בחירת שדות, gzip או Brotli (לרוב 70-90% פחות ב-JSON), ותמונות בגודל שמתאים לצפיפות המסך מ-CDN, ולא הקובץ המקורי שהועלה.</li>
<li><strong>Persisted queries ב-GraphQL</strong>: האפליקציה שולחת hash במקום טקסט query של 4 KB, וזה גם מאפשר לשרת להתיר רק queries מוכרים (ראה <a href="#/lesson/arch-graphql-production">GraphQL בפרודקשן</a>).</li>
<li><strong>לא להוריד פעמיים</strong>: <code>ETag</code> יחד עם <code>If-None-Match</code> מחזירים <code>304 Not Modified</code> בלי body, ו-<code>Cache-Control</code> מאפשר ל-HTTP client לענות מה-cache בלי רשת בכלל.</li>
<li><strong>Cursor pagination</strong> ל-feeds (<a href="#/lesson/pr-ids-pagination">מזהים ו-pagination</a>): offsets מדלגים על פריטים או מכפילים אותם כשפריטים חדשים מגיעים בזמן שהמשתמש גולל.</li>
<li><strong>לאגד את הרעש ברקע</strong>: analytics ולוגים נשלחים בבקשה דחוסה אחת כל דקה או כשהאפליקציה יוצאת לרקע, ולא בקשה לכל אירוע.</li></ul>`),
    sec("Offline-first: the local database is the truth for the UI", "גישת offline-first: מסד הנתונים המקומי הוא האמת של ה-UI",
      `<p>The robust pattern: the UI <strong>only reads from the local database</strong> (SQLite through Room on Android, Core Data or SwiftData on iOS, SQLite/Drift in Flutter) and observes it. A sync layer fills the database from the server and sends local changes up. The screen never waits for the network to show something, and a failed request is a sync problem, not a broken screen. The web version of the same idea, with service workers and IndexedDB, is in <a href="#/lesson/pwa-offline-sync-updates">PWA offline and sync</a>; here are the mobile-specific parts.</p>
${OUTBOX}
<ul><li><strong>Writes go to the outbox in the same local transaction</strong> as the optimistic change to the UI data. A worker sends them in order.</li>
<li><strong>The idempotency key is created on the device</strong>, once, when the user acts. Retries after a timeout reuse it, so the server stores the result and never charges or posts twice (see <a href="#/lesson/pr-idempotency">idempotency</a>).</li>
<li><strong>The sender is a WorkManager job or a BGTaskScheduler task</strong> with a "network connected" constraint, plus a try when the app opens. It must survive process death, so the outbox is in the database, never only in memory.</li>
<li><strong>Pulling changes</strong>: ask for "everything since cursor X" (<code>GET /v1/sync?since=c_8812</code>) instead of re-downloading lists, and handle deletes as tombstones.</li></ul>`,
      `<p>הדפוס היציב: ה-UI <strong>קורא רק ממסד הנתונים המקומי</strong> (SQLite דרך Room ב-Android, Core Data או SwiftData ב-iOS, SQLite או Drift ב-Flutter) ומאזין לו. שכבת sync ממלאת את מסד הנתונים מהשרת ושולחת למעלה שינויים מקומיים. המסך אף פעם לא מחכה לרשת כדי להציג משהו, ובקשה שנכשלה היא בעיית sync ולא מסך שבור. הגרסה של אותו רעיון ב-web, עם service workers ו-IndexedDB, נמצאת ב<a href="#/lesson/pwa-offline-sync-updates">שיעור על PWA, offline וסנכרון</a>. כאן החלקים שייחודיים למובייל.</p>
${OUTBOX}
<ul><li><strong>כתיבות נכנסות ל-outbox באותה טרנזקציה מקומית</strong> של השינוי האופטימי בנתוני ה-UI. worker שולח אותן לפי הסדר.</li>
<li><strong>ה-idempotency key נוצר במכשיר</strong>, פעם אחת, ברגע שהמשתמש פעל. retries אחרי timeout משתמשים באותו מפתח, כך שהשרת שומר את התוצאה ואף פעם לא מחייב או מפרסם פעמיים (ראה <a href="#/lesson/pr-idempotency">idempotency</a>).</li>
<li><strong>השולח הוא job של WorkManager או task של BGTaskScheduler</strong> עם תנאי "יש רשת", ועוד ניסיון כשהאפליקציה נפתחת. הוא חייב לשרוד process death, ולכן ה-outbox במסד הנתונים ולא רק בזיכרון.</li>
<li><strong>משיכת שינויים</strong>: מבקשים "הכול מאז cursor X" (<code>GET /v1/sync?since=c_8812</code>) במקום להוריד רשימות מחדש, ומטפלים במחיקות כ-tombstones.</li></ul>`),
    sec("Conflicts and retries", "קונפליקטים ו-retries",
      `<p>The user edited a note on the train; meanwhile they edited it on the tablet. Pick a rule per data type <strong>before</strong> it happens:</p>
<table><tr><th>Rule</th><th>How</th><th>Good for</th></tr>
<tr><td>Server wins</td><td>The write carries <code>If-Match: "v17"</code>; on 412 the app drops its change, reloads and tells the user</td><td>Prices, stock, anything the business owns</td></tr>
<tr><td>Last write wins</td><td>Compare a timestamp or version; the later one replaces</td><td>Settings, profile fields. Use server time, because phone clocks are wrong</td></tr>
<tr><td>Merge per field</td><td>Only fields that both sides changed are a conflict</td><td>Forms with independent fields</td></tr>
<tr><td>Operations / CRDT</td><td>Send "add item", "+1", not the whole object; they combine in any order</td><td>Carts, counters, collaborative text</td></tr></table>
<p><strong>Retries</strong> on mobile need extra care, because a million phones see the same outage at the same time:</p>
<pre>delay = min(cap, base * 2^attempt) * random(0.5 .. 1.0)    # exponential backoff + jitter
base = 1 s, cap = 5 min;  respect Retry-After on 429/503
retry:   timeouts, 5xx, 429, connection errors        (writes only with an idempotency key)
never:   400, 401 (refresh the token first), 403, 404, 409/412 (conflict: resolve)</pre>
<blockquote>⚠️ Production tip: without jitter, an app that retries every 30 s turns a backend blip into synchronized waves from every phone (see <a href="#/lesson/staff-overload-metastable">retry storms</a>). Add a server-controlled switch in remote config that can slow all clients down during an incident.</blockquote>`,
      `<p>המשתמש ערך פתק ברכבת, ובינתיים ערך אותו גם בטאבלט. תבחר כלל לכל סוג נתונים <strong>לפני</strong> שזה קורה:</p>
<table><tr><th>כלל</th><th>איך</th><th>מתאים ל...</th></tr>
<tr><td>השרת מנצח</td><td>הכתיבה נשלחת עם <code>If-Match: "v17"</code>. על 412 האפליקציה מוותרת על השינוי, טוענת מחדש ומודיעה למשתמש</td><td>מחירים, מלאי, כל מה שהעסק הוא הבעלים שלו</td></tr>
<tr><td>הכתיבה האחרונה מנצחת</td><td>משווים זמן או גרסה, והמאוחרת מחליפה</td><td>הגדרות, שדות פרופיל. תשתמש בזמן של השרת, כי השעונים בטלפונים לא מדויקים</td></tr>
<tr><td>מיזוג לפי שדה</td><td>רק שדות ששני הצדדים שינו הם קונפליקט</td><td>טפסים עם שדות בלתי תלויים</td></tr>
<tr><td>פעולות או CRDT</td><td>שולחים "הוסף פריט" או "+1" ולא את כל האובייקט, והן מתחברות בכל סדר</td><td>עגלות, מונים, טקסט שיתופי</td></tr></table>
<p><strong>Retries</strong> במובייל דורשים זהירות מיוחדת, כי מיליון טלפונים רואים את אותה תקלה באותו רגע:</p>
<pre>delay = min(cap, base * 2^attempt) * random(0.5 .. 1.0)    # exponential backoff + jitter
base = 1 s, cap = 5 min;  respect Retry-After on 429/503
retry:   timeouts, 5xx, 429, connection errors        (writes only with an idempotency key)
never:   400, 401 (refresh the token first), 403, 404, 409/412 (conflict: resolve)</pre>
<blockquote>⚠️ טיפ לפרודקשן: בלי jitter, אפליקציה שעושה retry כל 30 שניות הופכת תקלה קטנה ב-backend לגלים מסונכרנים מכל הטלפונים (ראה <a href="#/lesson/staff-overload-metastable">retry storms</a>). תוסיף ל-remote config מתג שבשליטת השרת, שיכול להאט את כל הלקוחות בזמן תקלה.</blockquote>`),
    sec("Tokens and trust on the device", "tokens ואמון על המכשיר",
      `<p><strong>Where secrets live:</strong> access and refresh tokens go in the <strong>iOS Keychain</strong> (with <code>kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly</code>, so background sync works and they don't move to another device in a backup) or in storage encrypted with a key from the <strong>Android Keystore</strong>. Never in <code>UserDefaults</code>, plain <code>SharedPreferences</code> or AsyncStorage. And never ship a server secret or an admin API key in the app: anything in the binary can be extracted. The login flow itself (OAuth 2.0 with PKCE in the system browser) is in <a href="#/lesson/pr-auth">authentication</a> and <a href="#/lesson/flow-login-sso">login and SSO</a>.</p>
<p><strong>Refresh without a stampede:</strong> when the access token expires, five parallel requests get 401 together. Use one <em>single-flight</em> refresh: the first 401 starts it, the others wait for it and retry with the new token. With refresh-token rotation, two refreshes in parallel make the server treat the second as token theft and log the user out.</p>
<p><strong>Certificate pinning:</strong> the app accepts only certain public keys for your API, so a corporate proxy or a fake CA can't read traffic.</p>
<table><tr><th>For</th><th>Against</th></tr>
<tr><td>Protects against mis-issued certificates and interception on managed or compromised devices; often demanded for banking and health apps</td><td>Rotate the wrong key and every installed app stops working until users update; breaks some corporate networks; doesn't stop an attacker who controls the device</td></tr></table>
<p>If you pin: pin the public key (SPKI) of your own key or intermediate CA, always include a backup pin, set an expiration (Android Network Security Config supports it), and keep a remote-config switch to disable it.</p>`,
      `<p><strong>איפה סודות גרים:</strong> access tokens ו-refresh tokens נשמרים ב-<strong>Keychain של iOS</strong> (עם <code>kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly</code>, כדי שסנכרון ברקע יעבוד ושהם לא יעברו למכשיר אחר בגיבוי) או באחסון שמוצפן במפתח מה-<strong>Android Keystore</strong>. אף פעם לא ב-<code>UserDefaults</code>, ב-<code>SharedPreferences</code> רגיל או ב-AsyncStorage. ולעולם אל תכניס לאפליקציה סוד של שרת או API key של אדמין: כל מה שבבינארי אפשר לחלץ. זרימת ההתחברות עצמה (OAuth 2.0 עם PKCE בדפדפן המערכת) נמצאת בשיעורים על <a href="#/lesson/pr-auth">אימות</a> ועל <a href="#/lesson/flow-login-sso">login ו-SSO</a>.</p>
<p><strong>רענון בלי עדר:</strong> כשה-access token פג, חמש בקשות מקבילות מקבלות 401 ביחד. תשתמש ברענון <em>single-flight</em> אחד: ה-401 הראשון מתחיל אותו, והשאר מחכים לו ועושים retry עם ה-token החדש. עם rotation של refresh tokens, שני רענונים במקביל גורמים לשרת לחשוב שהשני הוא גניבה, והוא מנתק את המשתמש.</p>
<p><strong>Certificate pinning:</strong> האפליקציה מקבלת רק מפתחות ציבוריים מסוימים ל-API שלך, כך ש-proxy ארגוני או CA מזויף לא יכולים לקרוא את התעבורה.</p>
<table><tr><th>בעד</th><th>נגד</th></tr>
<tr><td>מגן מפני תעודות שהונפקו בטעות ומפני יירוט במכשירים מנוהלים או פרוצים. בנקים ואפליקציות בריאות דורשים את זה הרבה פעמים</td><td>אם תחליף את המפתח הלא נכון, כל האפליקציות המותקנות מפסיקות לעבוד עד שהמשתמשים יעדכנו. שובר חלק מהרשתות הארגוניות, ולא עוצר תוקף ששולט במכשיר</td></tr></table>
<p>אם אתה עושה pinning: תעשה pin למפתח הציבורי (SPKI) של המפתח שלך או של ה-CA הביניים, תמיד עם pin גיבוי, עם תאריך תפוגה (ה-Network Security Config של Android תומך בזה), ועם מתג ב-remote config שמבטל אותו.</p>`)
  ],
  diagram: "  UI  <-- observes --  local DB (Room / Core Data / SQLite)  <-- sync pull (since=cursor, ETag)\n   |                         ^                                      |\n   | user action             | same transaction                     |\n   v                         |                                      |\n  write ------------------> outbox [id=idempotency key, attempts]   |\n                             |                                      |\n                     WorkManager / BGTask (network constraint)      |\n                             | backoff + jitter, Retry-After        |\n                             v                                      |\n                     BFF / API  --  201 | 201(same) | 412 conflict --+",
  handsOn: [
    { cmd: "curl -s -o /dev/null -w '%{http_code} %{size_download}B %{time_total}s\\n' -H 'Accept-Encoding: br, gzip' https://api.acme.com/v1/home", what: b("Measures one screen's call: status, compressed size and time. Run it again with -H 'If-None-Match: \"<etag>\"' and expect 304 with 0 bytes.", "מודד את הקריאה של מסך אחד: סטטוס, גודל דחוס וזמן. תריץ שוב עם -H 'If-None-Match: \"<etag>\"' ותצפה ל-304 עם 0 bytes.") },
    { cmd: "adb emu network delay umts && adb emu network speed edge", what: b("Makes the Android emulator slow and high-latency, so you feel what ten sequential calls cost. On iOS use the Network Link Conditioner ('Very Bad Network').", "הופך את האמולטור של Android לאיטי ועם latency גבוה, כדי שתרגיש כמה עולות עשר קריאות ברצף. ב-iOS תשתמש ב-Network Link Conditioner (Very Bad Network).") },
    { cmd: "curl -i -X POST https://api.acme.com/v1/cart/items -H 'Idempotency-Key: 7f9c1e2a-test' -H 'Content-Type: application/json' -d '{\"sku\":\"A1\",\"qty\":1}'   # run twice", what: b("The second call must return the same result and not add a second item. If it adds two, every retry after a lost response duplicates the user's action.", "הקריאה השנייה חייבת להחזיר את אותה תוצאה ולא להוסיף פריט שני. אם נוספים שניים, כל retry אחרי תשובה שאבדה מכפיל את הפעולה של המשתמש.") },
    { cmd: "adb shell run-as com.acme.shop sqlite3 databases/app.db 'SELECT op, attempts, next_attempt_at FROM outbox;'", what: b("Looks inside a debug build's outbox: stuck rows with growing attempts show which operation the server keeps rejecting.", "מציץ לתוך ה-outbox ב-debug build: שורות תקועות עם attempts שגדל מראות איזו פעולה השרת ממשיך לדחות.") }
  ],
  mnemonic: b("Old clients, slow radio, no signal: add-only APIs, one call per screen, DB first, outbox with a key, backoff with jitter.", "לקוחות ישנים, רדיו איטי, אין קליטה: API שרק מוסיף, קריאה אחת למסך, DB קודם, outbox עם מפתח, backoff עם jitter."),
  pitfalls: [
    b("<strong>Generating the idempotency key at send time.</strong> Each retry gets a new key, so the server can't detect duplicates. Create it once, when the user acts, and store it in the outbox.", "<strong>ליצור את ה-idempotency key בזמן השליחה.</strong> כל retry מקבל מפתח חדש, והשרת לא יכול לזהות כפילויות. צור אותו פעם אחת, כשהמשתמש פועל, ושמור אותו ב-outbox."),
    b("<strong>Trusting the phone's clock for last-write-wins.</strong> Users set clocks wrong or travel across time zones; use server-assigned versions.", "<strong>לסמוך על השעון של הטלפון ב-last write wins.</strong> משתמשים מכוונים שעון לא נכון או עוברים אזורי זמן. תשתמש בגרסאות שהשרת קובע."),
    b("<strong>Making a required field out of a new one.</strong> Old apps don't send it, so their requests start failing with 400 the day you deploy.", "<strong>להפוך שדה חדש לחובה.</strong> אפליקציות ישנות לא שולחות אותו, אז הבקשות שלהן מתחילות להיכשל ב-400 ביום ה-deploy."),
    b("<strong>Pinning to a leaf certificate without a backup pin.</strong> The certificate renews every few months, and the app goes dark for every user who hasn't updated.", "<strong>לעשות pinning לתעודת leaf בלי pin גיבוי.</strong> התעודה מתחדשת כל כמה חודשים, והאפליקציה מפסיקה לעבוד לכל מי שלא עדכן.")
  ],
  interview: [
    { q: b("(Junior) Why is a mobile app often slower than the same website on the same phone, and what's the first thing you check?", "(Junior) למה אפליקציה הרבה פעמים איטית יותר מאותו אתר באותו טלפון, ומה הדבר הראשון שאתה בודק?"),
      a: b("Usually it's not the CPU but round trips: the screen makes several sequential API calls, each costing 100-300 ms on cellular. I check the network log (Charles, Proxyman, or the IDE's network inspector) for the number of calls, whether they're chained, and the payload sizes and compression.", "בדרך כלל זה לא ה-CPU אלא ה-round trips: המסך עושה כמה קריאות API ברצף, וכל אחת עולה 100-300 ms בסלולר. אני בודק בלוג הרשת (Charles, Proxyman או ה-network inspector של ה-IDE) כמה קריאות יש, האם הן בשרשרת, ומה הגודל והדחיסה של ה-payloads.") },
    { q: b("(Mid) A user taps 'Pay' in a tunnel, the request times out, and they tap again. How do you make sure they're charged once?", "(Mid) משתמש לוחץ \"שלם\" במנהרה, הבקשה נופלת על timeout, והוא לוחץ שוב. איך מוודאים שהוא יחויב פעם אחת?"),
      a: b("The app creates an idempotency key when the order is confirmed and stores it with the pending payment. Every retry, including the second tap, which the UI should also disable, sends the same key. The server records key to result in the same transaction as the charge and returns the stored result for repeats. The app then asks the server for the payment status instead of assuming failure on a timeout.", "האפליקציה יוצרת idempotency key כשההזמנה מאושרת ושומרת אותו עם התשלום הממתין. כל retry, כולל הלחיצה השנייה (שה-UI גם צריך לחסום), שולח את אותו מפתח. השרת רושם מפתח ותוצאה באותה טרנזקציה של החיוב, ומחזיר את התוצאה השמורה לחזרות. אחר כך האפליקציה שואלת את השרת מה מצב התשלום, במקום להניח כישלון בגלל timeout.") },
    { q: b("(Senior) Design offline support for a field-service app where technicians edit work orders without signal for hours.", "(Senior) תכנן תמיכה ב-offline לאפליקציית שירות שטח, שבה טכנאים עורכים הזמנות עבודה בלי קליטה במשך שעות."),
      a: b("Local DB as the source for the UI; pre-download the day's work orders and parts on Wi-Fi in the morning. Every edit is an operation in an outbox with a device-generated ID, sent in order by a WorkManager/BGTask job when the network returns. Each work order has a server version; the API accepts operations with base_version and merges per field, and true conflicts (two people changed the same field) go to a review list instead of silent overwrite. Photos upload separately with background transfers and resumable uploads. Pull with a since-cursor, including tombstones. I'd show sync state in the UI ('3 changes waiting') and alert on outbox age in telemetry.", "DB מקומי כמקור ל-UI, והורדה מראש של הזמנות העבודה והחלקים של היום ב-Wi-Fi בבוקר. כל עריכה היא פעולה ב-outbox עם מזהה שנוצר במכשיר, ונשלחת לפי הסדר על ידי job של WorkManager או BGTask כשהרשת חוזרת. לכל הזמנת עבודה יש גרסה בשרת. ה-API מקבל פעולות עם base_version וממזג לפי שדה, וקונפליקטים אמיתיים (שני אנשים שינו את אותו שדה) הולכים לרשימת בדיקה במקום דריסה שקטה. תמונות עולות בנפרד עם העברות רקע ו-uploads שאפשר להמשיך. משיכה עם since-cursor, כולל tombstones. הייתי מציג מצב סנכרון ב-UI (\"3 שינויים ממתינים\") ומתריע על הגיל של ה-outbox בטלמטריה.") },
    { q: b("(Senior) After a 2-minute backend outage, traffic stays at 5x normal for 20 minutes. What's going on and how do you fix it on the client?", "(Senior) אחרי תקלה של 2 דקות ב-backend, התעבורה נשארת פי 5 מהרגיל במשך 20 דקות. מה קורה ואיך מתקנים בצד הלקוח?"),
      a: b("A retry storm: clients retry on fixed intervals without jitter, every outbox replays at once, and token refreshes multiply. Fix: exponential backoff with full jitter and a cap, honour Retry-After, retry only idempotent or keyed requests, single-flight token refresh, a client-side circuit breaker, and a remote-config knob to slow clients during incidents. On the server, load shedding with 503 + Retry-After. Old app versions without the fix keep doing it, which is another reason for min_supported.", "retry storm: הלקוחות עושים retry במרווחים קבועים בלי jitter, כל ה-outboxes משחזרים בבת אחת, ורענוני ה-tokens מתרבים. התיקון: exponential backoff עם full jitter ותקרה, לכבד Retry-After, retry רק לבקשות idempotent או עם מפתח, רענון token מסוג single-flight, circuit breaker בצד הלקוח, ומתג ב-remote config שמאט את הלקוחות בזמן תקלה. בצד השרת, load shedding עם 503 ו-Retry-After. גרסאות ישנות בלי התיקון ימשיכו לעשות את זה, וזו עוד סיבה ל-min_supported.") },
    { q: b("(Principal) Security asks to add certificate pinning to all apps next sprint. How do you respond?", "(Principal) צוות האבטחה מבקש להוסיף certificate pinning לכל האפליקציות בספרינט הבא. איך אתה מגיב?"),
      a: b("I ask what threat we're addressing: interception on managed or rooted devices, or mis-issued certificates. Certificate Transparency monitoring and CAA records cover much of the second with no client risk. If pinning is needed, I'd pin SPKI of our intermediate or our own key with at least one backup key held offline, add an expiry, a remote kill switch, and reporting of pin failures, and tie it into the certificate rotation runbook with a test that fails CI if a planned rotation would break a pinned version still in the field. I'd also make clear it doesn't protect against a compromised device; that's what server-side checks such as App Attest and Play Integrity are for.", "אני שואל איזה איום אנחנו פותרים: יירוט במכשירים מנוהלים או פרוצים, או תעודות שהונפקו בטעות. ניטור Certificate Transparency ורשומות CAA מכסים הרבה מהמקרה השני בלי סיכון ללקוח. אם צריך pinning, הייתי עושה pin ל-SPKI של ה-CA הביניים שלנו או של המפתח שלנו, עם לפחות מפתח גיבוי אחד שנשמר offline, תאריך תפוגה, kill switch מרוחק ודיווח על כשלי pin, ומחבר את זה ל-runbook של החלפת תעודות, עם בדיקה שמכשילה את ה-CI אם החלפה מתוכננת תשבור גרסה שעדיין בשטח. הייתי גם מבהיר שזה לא מגן מפני מכשיר פרוץ, ובשביל זה יש בדיקות בצד השרת כמו App Attest ו-Play Integrity.") }
  ],
  quiz: [
    { q: b("Where should the idempotency key for an offline 'add to cart' be created?", "איפה צריך להיווצר ה-idempotency key של \"הוסף לעגלה\" במצב offline?"),
      options: [b("On the server, when the request arrives", "בשרת, כשהבקשה מגיעה"), b("On the device, once when the user acts, stored in the outbox", "במכשיר, פעם אחת כשהמשתמש פועל, ונשמר ב-outbox"), b("On the device, fresh for every attempt", "במכשיר, חדש לכל ניסיון"), b("It isn't needed for carts", "לא צריך אותו בעגלות")],
      answer: 1, explain: b("Only a key that stays the same across retries lets the server recognise a repeat.", "רק מפתח שנשאר זהה בין ה-retries מאפשר לשרת לזהות חזרה.") },
    { q: b("Which change is safe for an API used by two-year-old app versions?", "איזה שינוי בטוח ל-API שגרסאות אפליקציה בנות שנתיים משתמשות בו?"),
      options: [b("Renaming 'price' to 'amount'", "לשנות את השם price ל-amount"), b("Adding an optional field 'currency'", "להוסיף שדה אופציונלי currency"), b("Making 'phone' required", "להפוך את phone לחובה"), b("Changing 'id' from number to string", "לשנות את id ממספר למחרוזת")],
      answer: 1, explain: b("Old clients ignore fields they don't know; every other change breaks a parser or a request.", "לקוחות ישנים מתעלמים משדות שהם לא מכירים, וכל שינוי אחר שובר parser או בקשה.") },
    { q: b("Five requests get 401 at the same moment because the access token expired. Best client behaviour?", "חמש בקשות מקבלות 401 באותו רגע כי ה-access token פג. מה ההתנהגות הנכונה של הלקוח?"),
      options: [b("Each request refreshes the token itself", "כל בקשה מרעננת את ה-token בעצמה"), b("Log the user out", "לנתק את המשתמש"), b("One shared refresh; the others wait and retry with the new token", "רענון משותף אחד, והשאר מחכים ועושים retry עם ה-token החדש"), b("Retry all five with the old token", "לעשות retry לכל החמש עם ה-token הישן")],
      answer: 2, explain: b("With refresh-token rotation, parallel refreshes look like theft and revoke the session.", "עם rotation של refresh tokens, רענונים מקבילים נראים כמו גניבה ומבטלים את ה-session.") },
    { q: b("Why multiply the backoff delay by a random factor?", "למה מכפילים את זמן ה-backoff בגורם אקראי?"),
      options: [b("To make retries faster", "כדי שה-retries יהיו מהירים יותר"), b("So millions of clients don't retry in synchronized waves", "כדי שמיליוני לקוחות לא יעשו retry בגלים מסונכרנים"), b("Stores require it", "החנויות דורשות"), b("To save battery only", "רק כדי לחסוך סוללה")],
      answer: 1, explain: b("Jitter spreads the retries over time, so the recovering backend isn't hit all at once.", "ה-jitter מפזר את ה-retries לאורך זמן, כך שה-backend שמתאושש לא נפגע מכולם בבת אחת.") }
  ],
  related: ["pwa-offline-sync-updates", "backward-compat-deep", "pr-idempotency", "pr-ids-pagination", "arch-resilience", "web-frontend-state-data"]
});
G("Offline-first", "mobile-api-offline-sync", "An app design where the UI reads and writes a local database, and a sync layer exchanges changes with the server when there's a network.", "תכנון אפליקציה שבו ה-UI קורא וכותב למסד נתונים מקומי, ושכבת sync מחליפה שינויים עם השרת כשיש רשת.", ["offline first"]);
G("Certificate pinning", "mobile-api-offline-sync", "An app accepting only specific certificates or public keys for its servers, to block interception. Needs backup pins, or a key rotation can lock out every installed app.", "אפליקציה שמקבלת רק תעודות או מפתחות ציבוריים מסוימים לשרתים שלה, כדי לחסום יירוט. צריך pins גיבוי, אחרת החלפת מפתח יכולה לנעול את כל האפליקציות המותקנות.", ["SSL pinning", "public key pinning"]);
G("Keychain", "mobile-api-offline-sync", "Apple's encrypted store for small secrets such as tokens and passwords, protected by the device passcode and Secure Enclave.", "המאגר המוצפן של Apple לסודות קטנים כמו tokens וסיסמאות, שמוגן על ידי קוד המכשיר וה-Secure Enclave.", ["iOS Keychain"]);
G("Android Keystore", "mobile-api-offline-sync", "Android system that keeps cryptographic keys in hardware-backed storage where the app can use them but not extract them.", "מערכת של Android ששומרת מפתחות קריפטוגרפיים באחסון מגובה חומרה, שבו האפליקציה יכולה להשתמש בהם אבל לא לחלץ אותם.");

// ───────────────────────────── 4. Crashes, observability, testing ─────────────────────────────
const MAESTRO = `<pre># flows/checkout.yaml  (Maestro: same flow for iOS and Android)
appId: com.acme.shop
---
- launchApp:
    clearState: true
- tapOn: "Sign in"
- inputText: "qa+demo@acme.test"
- tapOn: "Continue"
- tapOn:
    id: "product_A1"
- tapOn: "Add to cart"
- assertVisible: "1 item"</pre>`;
INFRA.lessons.push({
  id: "mobile-crashes-observability-testing", track: "web", order: 73, icon: "🐞", level: 2, minutes: 18,
  title: b("Knowing Your App Works in the Wild: Crashes, Vitals, Mobile Observability and Testing",
           "לדעת שהאפליקציה עובדת בשטח: crashes, vitals, observability למובייל ובדיקות"),
  tldr: b("Your app runs on thousands of device and OS combinations you'll never hold. You see it through crash reports (only readable with uploaded dSYM and R8 mapping files), rates like crash-free users (aim above 99.5%) and Google Play's vitals thresholds (1.09% crashes, 0.47% ANRs), startup time and network traces from real users. Testing is a pyramid of fast unit tests, a few UI and end-to-end flows, and a device farm for the matrix you can't own.",
          "האפליקציה שלך רצה על אלפי צירופים של מכשירים וגרסאות מערכת הפעלה שלעולם לא תחזיק ביד. אתה רואה אותה דרך דוחות crash (שאפשר לקרוא רק אם העלית קובצי dSYM ו-mapping של R8), מדדים כמו crash-free users (מטרה מעל 99.5%) והספים של Google Play ל-vitals (1.09% crashes, 0.47% ANR), זמן הפעלה ו-traces של רשת ממשתמשים אמיתיים. הבדיקות הן פירמידה: הרבה unit tests מהירים, מעט זרימות UI ו-end-to-end, ו-device farm למטריצה שאין לך."),
  analogy: b("A car maker with cars on every road in the world. They can't ride along, so each car has a black box that records the last seconds before a failure; without the decoder sheet (symbols) the box shows only numbers. They track the share of cars that never broke down, broken out by model and year, and before a new model ships they test a few things on every road surface in a test track they rent.",
             "יצרן רכב עם מכוניות על כל כביש בעולם. הוא לא יכול לנסוע בכל אחת, אז בכל מכונית יש קופסה שחורה שמקליטה את השניות האחרונות לפני תקלה. בלי דף הפענוח (symbols) הקופסה מראה רק מספרים. הוא עוקב אחרי אחוז המכוניות שאף פעם לא התקלקלו, לפי דגם ושנה, ולפני שדגם חדש יוצא הוא בודק כמה דברים על כל סוג כביש במסלול ניסוי שהוא שוכר."),
  sections: [
    sec("Crash reporting and symbolication", "דיווח crashes ו-symbolication",
      `<p>A crash SDK (Firebase Crashlytics, Sentry, Bugsnag, Embrace) catches the crash, writes it to disk, and sends it <strong>on the next launch</strong>. What arrives is a list of memory addresses or obfuscated names:</p>
<pre>0  Shop   0x0000000104a3f2c8  0x104a1c000 + 145096
1  Shop   0x0000000104a3e1b0  0x104a1c000 + 140720

at a.b.c.d(SourceFile:12)
at a.b.e.f(SourceFile:88)</pre>
<p>To turn it into <code>CartViewModel.applyCoupon() line 88</code> you need the matching debug symbols for that exact build:</p>
<ul><li><strong>iOS:</strong> the <code>dSYM</code> files produced by the archive (one for your app and one per embedded framework). Upload them from CI with the crash tool's script.</li>
<li><strong>Android:</strong> R8/ProGuard writes <code>mapping.txt</code>; native (NDK) code needs symbol files too. Upload both per build, or Play Console and your crash tool show <code>a.b.c.d</code>.</li>
<li><strong>React Native / Flutter:</strong> also upload JS source maps (Hermes) or Dart symbols (<code>--split-debug-info</code>).</li></ul>
<blockquote>⚠️ Production tip: make symbol upload a <strong>required CI step</strong> that fails the release if it fails. A crash spike you can't read on day 1 of a rollout wastes the one day when pausing is cheap.</blockquote>`,
      `<p>SDK של crashes (Firebase Crashlytics, Sentry, Bugsnag, Embrace) תופס את ה-crash, כותב אותו לדיסק ושולח אותו <strong>בהפעלה הבאה</strong>. מה שמגיע הוא רשימה של כתובות זיכרון או שמות מוסתרים:</p>
<pre>0  Shop   0x0000000104a3f2c8  0x104a1c000 + 145096
1  Shop   0x0000000104a3e1b0  0x104a1c000 + 140720

at a.b.c.d(SourceFile:12)
at a.b.e.f(SourceFile:88)</pre>
<p>כדי להפוך את זה ל-<code>CartViewModel.applyCoupon() line 88</code> צריך את ה-symbols של ה-debug שתואמים בדיוק ל-build הזה:</p>
<ul><li><strong>iOS:</strong> קובצי ה-<code>dSYM</code> שנוצרים ב-archive (אחד לאפליקציה ואחד לכל framework מוטמע). מעלים אותם מה-CI עם הסקריפט של כלי ה-crashes.</li>
<li><strong>Android:</strong> R8 או ProGuard כותבים <code>mapping.txt</code>, וקוד native (NDK) צריך גם קובצי symbols. תעלה את שניהם לכל build, אחרת Play Console וכלי ה-crashes יציגו <code>a.b.c.d</code>.</li>
<li><strong>React Native ו-Flutter:</strong> צריך להעלות גם source maps של JS (עם Hermes) או symbols של Dart (<code>--split-debug-info</code>).</li></ul>
<blockquote>⚠️ טיפ לפרודקשן: תהפוך את העלאת ה-symbols ל<strong>שלב חובה ב-CI</strong> שמכשיל את ה-release אם הוא נכשל. קפיצה ב-crashes שאי אפשר לקרוא ביום הראשון של rollout מבזבזת את היום היחיד שבו השהיה עולה מעט.</blockquote>`),
    sec("The numbers: crash-free, vitals, and per-segment views", "המספרים: crash-free, vitals ותצוגה לפי פלחים",
      `<table><tr><th>Metric</th><th>Meaning</th><th>Typical target</th></tr>
<tr><td><strong>Crash-free users</strong></td><td>Share of users who didn't crash in the period</td><td>≥ 99.5%; top apps 99.9%+</td></tr>
<tr><td><strong>Crash-free sessions</strong></td><td>Share of sessions without a crash; heavy users count more</td><td>≥ 99.9%</td></tr>
<tr><td><strong>User-perceived crash rate</strong> (Android vitals)</td><td>Daily users who saw a crash while using the app</td><td>Bad behaviour above <strong>1.09%</strong> overall or <strong>8%</strong> on one phone model</td></tr>
<tr><td><strong>User-perceived ANR rate</strong> (Android vitals)</td><td>Daily users who saw an ANR while using the app</td><td>Bad behaviour above <strong>0.47%</strong> overall or <strong>8%</strong> per phone model</td></tr></table>
<p>Above Google's thresholds (28-day average), Play may show fewer people your app and add a warning to your store listing. Android vitals and Crashlytics disagree by design: vitals counts per daily user and sees crashes before your SDK starts; Crashlytics counts per session from users who launched again.</p>
<blockquote>💡 Real world: a 99.8% crash-free total can hide 92% on one Android version with one WebView build. Always break down by app version, OS version, device model and, for a release, compare against the previous version over the same days.</blockquote>`,
      `<table><tr><th>מדד</th><th>משמעות</th><th>יעד טיפוסי</th></tr>
<tr><td><strong>Crash-free users</strong></td><td>אחוז המשתמשים שלא חוו crash בתקופה</td><td>99.5% ומעלה, ובאפליקציות מובילות 99.9% ומעלה</td></tr>
<tr><td><strong>Crash-free sessions</strong></td><td>אחוז ה-sessions בלי crash, ומשתמשים כבדים נספרים יותר</td><td>99.9% ומעלה</td></tr>
<tr><td><strong>User-perceived crash rate</strong> (Android vitals)</td><td>משתמשים יומיים שראו crash בזמן שימוש באפליקציה</td><td>התנהגות רעה מעל <strong>1.09%</strong> בסך הכול או <strong>8%</strong> בדגם טלפון אחד</td></tr>
<tr><td><strong>User-perceived ANR rate</strong> (Android vitals)</td><td>משתמשים יומיים שראו ANR בזמן שימוש באפליקציה</td><td>התנהגות רעה מעל <strong>0.47%</strong> בסך הכול או <strong>8%</strong> לדגם טלפון</td></tr></table>
<p>מעל הספים של Google (ממוצע של 28 יום), Play עלול להציג את האפליקציה לפחות אנשים ולהוסיף אזהרה לדף שלה בחנות. Android vitals ו-Crashlytics לא מסכימים וזה בכוונה: vitals סופר לפי משתמש יומי ורואה crashes לפני שה-SDK שלך עלה, ו-Crashlytics סופר לפי session ממשתמשים שפתחו שוב את האפליקציה.</p>
<blockquote>💡 מהשטח: 99.8% crash-free בסך הכול יכול להסתיר 92% בגרסת Android אחת עם build מסוים של WebView. תמיד תפלח לפי גרסת אפליקציה, גרסת מערכת הפעלה ודגם מכשיר, וב-release תשווה לגרסה הקודמת באותם ימים.</blockquote>`),
    sec("Performance and RUM on real devices", "ביצועים ו-RUM על מכשירים אמיתיים",
      `<p><strong>App start</strong> is the first thing users feel:</p>
<ul><li><strong>Cold start</strong>: the process doesn't exist; the OS creates it, your <code>Application</code>/<code>AppDelegate</code> runs, the first screen draws. Android vitals flags cold starts of 5 s or more as excessive (warm ≥ 2 s, hot ≥ 1.5 s); aim for well under 1-2 s at p90.</li>
<li><strong>Warm/hot start</strong>: the process or Activity survives, so it's faster. Measure them separately or the average lies.</li>
<li>Usual culprits: initialising every SDK on the main thread at launch, synchronous disk reads, a network call before the first frame.</li></ul>
<p><strong>Where the data comes from:</strong> Apple's <strong>MetricKit</strong> delivers daily reports from real devices (launch time, hangs, memory, battery, disk writes) and diagnostic payloads with call stacks; Xcode Organizer shows the same aggregated. On Android, Play Console vitals, Macrobenchmark and Baseline Profiles for startup, and Perfetto traces. Mobile RUM (Firebase Performance, Sentry, Datadog, Embrace, OpenTelemetry SDKs) adds screen load times and <strong>network traces</strong>: duration, status and size of every API call per app version, joined to backend traces through the <code>traceparent</code> header (see <a href="#/lesson/obs-profiling-synthetics">RUM and synthetics</a>).</p>
<blockquote>⚠️ Production tip: mobile logs leave the device and live in a vendor's cloud. Never log tokens, emails, phone numbers, locations or request bodies; scrub URLs with IDs; sample verbose logs; and declare what you collect in the store privacy forms, which reviewers compare with what your SDKs send.</blockquote>`,
      `<p><strong>הפעלת האפליקציה</strong> היא הדבר הראשון שמשתמשים מרגישים:</p>
<ul><li><strong>Cold start</strong>: ה-process לא קיים. מערכת ההפעלה יוצרת אותו, ה-<code>Application</code> או ה-<code>AppDelegate</code> שלך רצים, והמסך הראשון מצויר. Android vitals מסמן cold start של 5 שניות ומעלה כמוגזם (warm מ-2 שניות, hot מ-1.5 שניות). תכוון לפחות מ-1-2 שניות ב-p90.</li>
<li><strong>Warm או hot start</strong>: ה-process או ה-Activity שרדו, אז זה מהיר יותר. תמדוד אותם בנפרד, אחרת הממוצע משקר.</li>
<li>האשמים הרגילים: אתחול של כל ה-SDK-ים על ה-main thread בהפעלה, קריאות דיסק סינכרוניות, וקריאת רשת לפני ה-frame הראשון.</li></ul>
<p><strong>מאיפה הנתונים מגיעים:</strong> <strong>MetricKit</strong> של Apple מעביר דוחות יומיים ממכשירים אמיתיים (זמן הפעלה, תקיעות, זיכרון, סוללה, כתיבות לדיסק) ו-payloads של אבחון עם call stacks, ו-Xcode Organizer מציג את אותו מידע מצטבר. ב-Android יש את ה-vitals ב-Play Console, את Macrobenchmark ו-Baseline Profiles להפעלה, ו-traces של Perfetto. RUM למובייל (Firebase Performance, Sentry, Datadog, Embrace, SDK-ים של OpenTelemetry) מוסיף זמני טעינה של מסכים ו-<strong>network traces</strong>: משך, סטטוס וגודל של כל קריאת API לפי גרסת אפליקציה, שמתחברים ל-traces של ה-backend דרך ה-header בשם <code>traceparent</code> (ראה <a href="#/lesson/obs-profiling-synthetics">RUM ו-synthetics</a>).</p>
<blockquote>⚠️ טיפ לפרודקשן: לוגים של מובייל יוצאים מהמכשיר וחיים בענן של ספק. אף פעם אל תכתוב ללוג tokens, מיילים, מספרי טלפון, מיקומים או bodies של בקשות. תנקה מזהים מכתובות, תעשה sampling ללוגים מפורטים, ותצהיר על מה שאתה אוסף בטפסי הפרטיות של החנויות, שהבודקים משווים למה שה-SDK-ים שלך שולחים.</blockquote>`),
    sec("The mobile testing pyramid", "פירמידת הבדיקות במובייל",
      `<table><tr><th>Layer</th><th>Tools</th><th>Runs</th><th>What it catches</th></tr>
<tr><td><strong>Unit</strong></td><td>XCTest / Swift Testing, JUnit + Robolectric, Jest, <code>flutter test</code></td><td>Seconds, on every commit</td><td>Logic: view models, parsers, sync and conflict rules</td></tr>
<tr><td><strong>Snapshot</strong></td><td>swift-snapshot-testing, Paparazzi / Roborazzi (Compose), golden tests in Flutter</td><td>Seconds, no device</td><td>Layout regressions, dark mode, large fonts, RTL</td></tr>
<tr><td><strong>UI (native)</strong></td><td>XCUITest, Espresso, Compose UI testing</td><td>Minutes, simulator or emulator</td><td>A screen's behaviour with a fake backend</td></tr>
<tr><td><strong>End-to-end, cross-platform</strong></td><td>Maestro (YAML), Detox (React Native), Appium (WebDriver)</td><td>Minutes to an hour</td><td>The 5-10 critical journeys: sign-in, search, checkout, push opening a deep link</td></tr></table>
${MAESTRO}
<p>Keep E2E few and stable: use test IDs (<code>accessibilityIdentifier</code>, <code>testTag</code>) instead of text that translators change, a seeded test account and backend, and no fixed sleeps. General strategy is in <a href="#/lesson/pr-test-strategy">test strategy</a> and <a href="#/lesson/qa-e2e-automation">E2E automation</a>.</p>`,
      `<table><tr><th>שכבה</th><th>כלים</th><th>ריצה</th><th>מה היא תופסת</th></tr>
<tr><td><strong>Unit</strong></td><td>XCTest או Swift Testing, JUnit עם Robolectric, Jest, <code>flutter test</code></td><td>שניות, בכל commit</td><td>לוגיקה: view models, parsers, כללי sync וקונפליקטים</td></tr>
<tr><td><strong>Snapshot</strong></td><td>swift-snapshot-testing, Paparazzi או Roborazzi (Compose), golden tests ב-Flutter</td><td>שניות, בלי מכשיר</td><td>רגרסיות בפריסה, dark mode, פונטים גדולים, RTL</td></tr>
<tr><td><strong>UI (נייטיב)</strong></td><td>XCUITest, Espresso, בדיקות UI של Compose</td><td>דקות, בסימולטור או באמולטור</td><td>ההתנהגות של מסך מול backend מזויף</td></tr>
<tr><td><strong>End-to-end חוצה פלטפורמות</strong></td><td>Maestro (YAML), Detox (ל-React Native), Appium (WebDriver)</td><td>דקות עד שעה</td><td>5-10 המסעות הקריטיים: התחברות, חיפוש, checkout, push שפותח deep link</td></tr></table>
${MAESTRO}
<p>תשאיר מעט בדיקות E2E ויציבות: מזהי בדיקה (<code>accessibilityIdentifier</code>, <code>testTag</code>) במקום טקסט שמתרגמים משנים, חשבון בדיקה ו-backend עם נתונים קבועים, ובלי sleeps קבועים. האסטרטגיה הכללית נמצאת בשיעורים על <a href="#/lesson/pr-test-strategy">אסטרטגיית בדיקות</a> ועל <a href="#/lesson/qa-e2e-automation">אוטומציית E2E</a>.</p>`),
    sec("Device farms and the release QA checklist", "חוות מכשירים ו-checklist של QA לשחרור",
      `<p>You can't own every phone. <strong>Device farms</strong> (Firebase Test Lab, AWS Device Farm, BrowserStack, Sauce Labs) run your instrumented tests or a robo crawler on real devices in a data centre. Pick the matrix from <em>your</em> analytics: the top devices covering ~80% of users, the oldest supported OS on each platform, one small screen, one tablet or foldable, and one low-RAM device.</p>
<p>A release checklist that catches what automation doesn't:</p>
<ul><li>Upgrade from the previous store version with real data (DB migrations!), not only a clean install.</li>
<li>Minimum supported OS version, and the newest beta OS.</li>
<li>Offline, slow network, airplane mode in the middle of checkout.</li>
<li>Process death on the key screens; rotation; dark mode; largest font size; Hebrew/Arabic RTL.</li>
<li>Deep links and push opening the right screen when the app is killed.</li>
<li>Permissions denied; logout and login as another user.</li>
<li>Symbols uploaded, flags for new features default off, the kill switch tested.</li></ul>
<blockquote>💡 Real world: the most expensive mobile bugs are migration bugs: the new version can't open the old version's local database and crashes on launch for everyone who upgrades, but never for QA on a clean install.</blockquote>`,
      `<p>אי אפשר להחזיק כל טלפון. <strong>Device farms</strong> (Firebase Test Lab, AWS Device Farm, BrowserStack, Sauce Labs) מריצות את הבדיקות שלך או סורק אוטומטי (robo) על מכשירים אמיתיים בחוות שרתים. תבחר את המטריצה לפי ה-analytics <em>שלך</em>: המכשירים המובילים שמכסים בערך 80% מהמשתמשים, הגרסה הישנה ביותר שנתמכת בכל פלטפורמה, מסך קטן אחד, טאבלט או מכשיר מתקפל אחד, ומכשיר אחד עם מעט RAM.</p>
<p>checklist לשחרור שתופס מה שהאוטומציה לא תופסת:</p>
<ul><li>שדרוג מהגרסה הקודמת בחנות עם נתונים אמיתיים (migrations של ה-DB!), ולא רק התקנה נקייה.</li>
<li>הגרסה המינימלית הנתמכת של מערכת ההפעלה, וגרסת הבטא החדשה ביותר.</li>
<li>Offline, רשת איטית, מצב טיסה באמצע ה-checkout.</li>
<li>Process death במסכים המרכזיים, סיבוב מסך, dark mode, הפונט הגדול ביותר, ו-RTL בעברית ובערבית.</li>
<li>Deep links ו-push שפותחים את המסך הנכון כשהאפליקציה סגורה לגמרי.</li>
<li>הרשאות שנדחו, logout והתחברות כמשתמש אחר.</li>
<li>ה-symbols הועלו, ה-flags של פיצ'רים חדשים כבויים כברירת מחדל, וה-kill switch נבדק.</li></ul>
<blockquote>💡 מהשטח: הבאגים הכי יקרים במובייל הם באגי migration: הגרסה החדשה לא מצליחה לפתוח את מסד הנתונים המקומי של הגרסה הקודמת, וקורסת בהפעלה לכל מי שמשדרג, אבל אף פעם לא ל-QA בהתקנה נקייה.</blockquote>`)
  ],
  handsOn: [
    { cmd: "sentry-cli debug-files upload --org acme --project shop-ios ./build/Shop.xcarchive/dSYMs", what: b("Uploads all dSYMs from the archive so crash addresses turn into file and line. Crashlytics has the equivalent upload-symbols script; run either as a required CI step.", "מעלה את כל ה-dSYMs מה-archive כך שכתובות ה-crash הופכות לקובץ ושורה. ל-Crashlytics יש סקריפט מקביל בשם upload-symbols. תריץ כל אחד מהם כשלב חובה ב-CI.") },
    { cmd: "retrace app/build/outputs/mapping/release/mapping.txt stacktrace.txt", what: b("De-obfuscates an Android stack trace by hand with R8's retrace tool (Android SDK command-line tools), for a crash you got from a user or from logcat.", "מפענח stack trace של Android ידנית עם כלי ה-retrace של R8 (מכלי שורת הפקודה של Android SDK), בשביל crash שקיבלת ממשתמש או מ-logcat.") },
    { cmd: "adb shell am force-stop com.acme.shop && adb shell am start -W -n com.acme.shop/.MainActivity", what: b("Measures a cold start: look at TotalTime in ms. Run it 10 times on a mid-range device and take the median, not one run on your flagship.", "מודד cold start: תסתכל על TotalTime ב-ms. תריץ 10 פעמים על מכשיר בינוני ותיקח את החציון, לא ריצה אחת על הטלפון החדש שלך.") },
    { cmd: "maestro test flows/checkout.yaml", what: b("Runs the cross-platform checkout flow above on the connected emulator, simulator or device.", "מריץ את זרימת ה-checkout שלמעלה, החוצה פלטפורמות, על האמולטור, הסימולטור או המכשיר המחוברים.") },
    { cmd: "gcloud firebase test android run --type instrumentation --app app-release.apk --test app-androidTest.apk --device model=oriole,version=33 --device model=a10,version=29", what: b("Runs your Espresso tests on real devices in Firebase Test Lab, here a recent Pixel and an old low-end phone. 'gcloud firebase test android models list' shows the IDs.", "מריץ את בדיקות ה-Espresso על מכשירים אמיתיים ב-Firebase Test Lab, כאן Pixel חדש וטלפון ישן וחלש. הפקודה gcloud firebase test android models list מציגה את המזהים.") }
  ],
  mnemonic: b("Symbols, Segments, Starts, Suites: readable crashes, sliced numbers, fast launches, a pyramid of tests.", "ארבעה דברים: symbols, פלחים, הפעלות וחבילות בדיקה. כלומר crashes קריאים, מספרים מפולחים, הפעלה מהירה, ופירמידה של בדיקות."),
  pitfalls: [
    b("<strong>Forgetting the dSYMs of embedded frameworks.</strong> Your app's frames are readable but the crash is inside an SDK that shows only addresses.", "<strong>לשכוח את ה-dSYMs של ה-frameworks.</strong> ה-frames של האפליקציה קריאים, אבל ה-crash בתוך SDK שמראה רק כתובות."),
    b("<strong>Judging a release by the overall crash-free rate.</strong> New versions start on few, enthusiastic users with new phones; compare same-day, same-segment numbers with the previous version.", "<strong>לשפוט release לפי ה-crash-free הכולל.</strong> גרסאות חדשות מתחילות אצל מעט משתמשים נלהבים עם טלפונים חדשים. תשווה מספרים מאותם ימים ואותם פלחים לגרסה הקודמת."),
    b("<strong>E2E tests that find elements by visible text.</strong> The first translation or copy change breaks half the suite; use test IDs.", "<strong>בדיקות E2E שמוצאות רכיבים לפי טקסט גלוי.</strong> התרגום הראשון או שינוי ניסוח שובר חצי מהחבילה. תשתמש במזהי בדיקה."),
    b("<strong>Testing only clean installs.</strong> Real users upgrade with old data; migration crashes hit them all at once.", "<strong>לבדוק רק התקנות נקיות.</strong> משתמשים אמיתיים משדרגים עם נתונים ישנים, וקריסות migration פוגעות בכולם בבת אחת.")
  ],
  interview: [
    { q: b("(Junior) Your crash report shows only hexadecimal addresses. Why, and what do you do?", "(Junior) דוח ה-crash מציג רק כתובות הקסדצימליות. למה, ומה עושים?"),
      a: b("The crash tool has no symbols for that build. On iOS I upload the dSYMs from the archive (or download them from App Store Connect); on Android the R8 mapping.txt and native symbols. Then the tool re-symbolicates the existing reports. And I make the upload part of CI so it doesn't happen again.", "לכלי ה-crashes אין symbols ל-build הזה. ב-iOS אני מעלה את ה-dSYMs מה-archive (או מוריד אותם מ-App Store Connect), וב-Android את ה-mapping.txt של R8 ואת ה-symbols של קוד native. אחר כך הכלי מפענח מחדש את הדוחות הקיימים. ואני מכניס את ההעלאה ל-CI כדי שזה לא יקרה שוב.") },
    { q: b("(Mid) What's the difference between crash-free users and crash-free sessions, and which do you put in an SLO?", "(Mid) מה ההבדל בין crash-free users ל-crash-free sessions, ואיזה מהם נכנס ל-SLO?"),
      a: b("Users: what share of people hit at least one crash; sessions: what share of app uses crashed. A crash that only happens on a rare screen used many times by a few heavy users hurts sessions more. I'd put crash-free users in the SLO (it matches 'how many people had a bad day') with a per-version guardrail on sessions, and watch Android vitals' user-perceived rates because Google enforces them.", "Users: איזה אחוז מהאנשים נתקלו לפחות ב-crash אחד. Sessions: איזה אחוז מהשימושים באפליקציה קרסו. crash שקורה רק במסך נדיר שמעט משתמשים כבדים פותחים הרבה פוגע יותר ב-sessions. הייתי שם ב-SLO את crash-free users (זה מתאים ל\"כמה אנשים היה להם יום רע\") עם מעקה בטיחות לפי גרסה על sessions, ועוקב אחרי המדדים user-perceived של Android vitals, כי Google אוכפת אותם.") },
    { q: b("(Senior) The ANR rate doubled after a release, but no single ANR cluster stands out. How do you investigate?", "(Senior) שיעור ה-ANR הוכפל אחרי release, אבל אין cluster אחד של ANR שבולט. איך חוקרים?"),
      a: b("ANR stacks show what the main thread was doing at the moment of the timeout, which often is a victim, not the cause, so many small clusters are typical. I'd diff the release for new main-thread work: SDK initialisation at startup, SharedPreferences commit, synchronous DB reads, a new lock shared with a background thread, large layouts. Slice by device RAM and Android version; reproduce on a low-end device with StrictMode and a Perfetto trace of startup and the affected screen. Meanwhile, if the change is behind a flag, turn it off for low-RAM devices and confirm the rate falls.", "ה-stacks של ANR מראים מה ה-main thread עשה ברגע ה-timeout, וזה הרבה פעמים קורבן ולא הסיבה, אז הרבה clusters קטנים זה דבר רגיל. הייתי משווה את ה-release לחיפוש עבודה חדשה על ה-main thread: אתחול SDK בהפעלה, commit של SharedPreferences, קריאות DB סינכרוניות, lock חדש שמשותף עם thread ברקע, layouts גדולים. לפלח לפי RAM של המכשיר וגרסת Android, ולשחזר על מכשיר חלש עם StrictMode ו-trace של Perfetto של ההפעלה ושל המסך שנפגע. בינתיים, אם השינוי מאחורי flag, לכבות אותו במכשירים עם מעט RAM ולוודא שהשיעור יורד.") },
    { q: b("(Senior) How do you connect a slow screen in the app to the slow backend call behind it?", "(Senior) איך מחברים מסך איטי באפליקציה לקריאת ה-backend האיטית שמאחוריו?"),
      a: b("Mobile RUM with network instrumentation creates a span per HTTP call and propagates W3C trace context (traceparent) to the API, so the backend trace has the same trace ID. Then in one view I see screen load: 2.4 s, of which 1.9 s is GET /home, of which 1.6 s is one DB query. I'd sample traces (say 1-10% of sessions, 100% of errors) to keep cost and battery in check, and tag spans with app version, OS, network type and region.", "RUM למובייל עם instrumentation של רשת יוצר span לכל קריאת HTTP ומעביר את ה-trace context של W3C (traceparent) ל-API, כך של-trace של ה-backend יש את אותו trace ID. ואז בתצוגה אחת אני רואה: טעינת מסך 2.4 שניות, מתוכן 1.9 שניות של GET /home, ומתוכן 1.6 שניות של query אחד ב-DB. הייתי עושה sampling ל-traces (נניח 1-10% מה-sessions ו-100% מהשגיאות) כדי לשלוט בעלות ובסוללה, ומתייג את ה-spans בגרסת אפליקציה, מערכת הפעלה, סוג רשת ואזור.") },
    { q: b("(Principal) Design the quality system for a mobile org of 8 teams shipping weekly.", "(Principal) תכנן את מערכת האיכות לארגון מובייל של 8 צוותים שמשחרר כל שבוע."),
      a: b("Shared standards with team ownership: every crash and ANR cluster is auto-assigned to a team by code owner. SLOs per app (crash-free users ≥ 99.7%, ANR < 0.3%, cold start p90 < 2 s) with error budgets: when a team burns theirs, their next features ship behind flags at 1% only. CI: unit and snapshot tests on every PR, native UI tests on merge, nightly E2E on a device-farm matrix chosen from analytics, symbol upload as a blocking step. Release: automated phased-rollout gates comparing to the previous version per segment, auto-pause on regressions, a release captain rotation and a weekly quality review with the top 10 crash clusters. And I'd measure the system itself: flaky-test rate, time from crash spike to pause, and the share of incidents resolved by a flag versus a hotfix.", "סטנדרטים משותפים עם בעלות של צוותים: כל cluster של crash ו-ANR משויך אוטומטית לצוות לפי code owner. SLOs לכל אפליקציה (crash-free users מעל 99.7%, ANR מתחת ל-0.3%, cold start ב-p90 מתחת ל-2 שניות) עם error budgets: צוות שמכלה את שלו משחרר את הפיצ'רים הבאים מאחורי flags ב-1% בלבד. ב-CI: unit tests ו-snapshot tests בכל PR, בדיקות UI נייטיב ב-merge, E2E לילי על מטריצת device farm שנבחרה לפי ה-analytics, והעלאת symbols כשלב חוסם. בשחרור: gates אוטומטיים ל-phased rollout שמשווים לגרסה הקודמת לפי פלחים, השהיה אוטומטית ברגרסיה, תורנות של release captain וסקירת איכות שבועית עם 10 ה-clusters המובילים. והייתי מודד את המערכת עצמה: שיעור הבדיקות הלא יציבות, הזמן מקפיצה ב-crashes ועד השהיה, ואחוז התקלות שנפתרו ב-flag לעומת hotfix.") }
  ],
  quiz: [
    { q: b("Google Play's overall bad-behaviour threshold for user-perceived ANR rate is:", "סף ההתנהגות הרעה הכולל של Google Play לשיעור ה-ANR שהמשתמשים חווים הוא:"),
      options: [b("0.047%", "0.047%"), b("0.47%", "0.47%"), b("1.09%", "1.09%"), b("8%", "8%")],
      answer: 1, explain: b("0.47% overall for ANRs, 1.09% for crashes, and 8% for either on a single phone model.", "0.47% בסך הכול ל-ANR, 1.09% ל-crashes, ו-8% לכל אחד מהם בדגם טלפון יחיד.") },
    { q: b("What turns obfuscated Android stack frames like a.b.c.d back into class and method names?", "מה מחזיר frames מוסתרים של Android כמו a.b.c.d לשמות של class ושל method?"),
      options: [b("The dSYM", "ה-dSYM"), b("The R8/ProGuard mapping.txt of that exact build", "ה-mapping.txt של R8 או ProGuard מאותו build בדיוק"), b("The APK signature", "החתימה של ה-APK"), b("Logcat", "Logcat")],
      answer: 1, explain: b("Each build has its own mapping; an older mapping gives wrong names.", "לכל build יש mapping משלו, ו-mapping ישן נותן שמות שגויים.") },
    { q: b("Crash reports from Crashlytics usually arrive when?", "מתי בדרך כלל מגיעים דוחות crash ל-Crashlytics?"),
      options: [b("The instant the app crashes", "ברגע שהאפליקציה קורסת"), b("On the next launch of the app", "בהפעלה הבאה של האפליקציה"), b("Only after the user files a review", "רק אחרי שהמשתמש כותב ביקורת"), b("Once a week", "פעם בשבוע")],
      answer: 1, explain: b("The crashing process can't reliably use the network, so the report is saved and sent on the next start, which is why users who never reopen are under-counted.", "ה-process שקורס לא יכול להשתמש ברשת בצורה אמינה, אז הדוח נשמר ונשלח בהפעלה הבאה. בגלל זה משתמשים שלא פותחים שוב נספרים פחות.") },
    { q: b("Which bug does a clean-install test pass miss most often?", "איזה באג בדיקה בהתקנה נקייה מפספסת הכי הרבה?"),
      options: [b("A typo on the login screen", "שגיאת כתיב במסך ההתחברות"), b("A crash migrating the previous version's local database", "crash ב-migration של מסד הנתונים המקומי מהגרסה הקודמת"), b("A wrong colour in dark mode", "צבע לא נכון ב-dark mode"), b("Slow image loading", "טעינת תמונות איטית")],
      answer: 1, explain: b("Only an upgrade with existing data runs the migration path.", "רק שדרוג עם נתונים קיימים מריץ את מסלול ה-migration.") }
  ],
  related: ["obs-profiling-synthetics", "pr-test-strategy", "qa-e2e-automation", "mobile-release-engineering", "mobile-platforms-lifecycle", "arch-feature-flags"]
});
G("dSYM", "mobile-crashes-observability-testing", "Debug symbol file produced when an iOS app is archived; needed to turn crash addresses into function names and line numbers.", "קובץ symbols של debug שנוצר ב-archive של אפליקציית iOS. צריך אותו כדי להפוך כתובות ב-crash לשמות פונקציות ומספרי שורות.");
G("Symbolication", "mobile-crashes-observability-testing", "Translating raw crash addresses or obfuscated names into readable function, file and line, using the build's symbols or mapping file.", "תרגום של כתובות crash גולמיות או שמות מוסתרים לפונקציה, קובץ ושורה קריאים, בעזרת ה-symbols או קובץ ה-mapping של ה-build.", ["symbolicate", "retrace"]);
G("Crash-free users", "mobile-crashes-observability-testing", "Share of users who didn't experience a crash in a period. A common mobile SLO; 99.5% and above is typical.", "אחוז המשתמשים שלא חוו crash בתקופה. SLO נפוץ במובייל, ו-99.5% ומעלה הוא ערך טיפוסי.", ["crash-free sessions", "crash-free rate"]);
G("Android vitals", "mobile-crashes-observability-testing", "Google Play's quality metrics from real devices: crash and ANR rates, startup, rendering, battery. Above bad-behaviour thresholds, store visibility can drop.", "מדדי האיכות של Google Play ממכשירים אמיתיים: שיעורי crash ו-ANR, הפעלה, ציור ומסך, סוללה. מעל ספי ההתנהגות הרעה, החשיפה בחנות יכולה לרדת.");
G("MetricKit", "mobile-crashes-observability-testing", "Apple framework that delivers daily performance and diagnostic reports (launch time, hangs, memory, crashes) from users' devices to your app.", "framework של Apple שמעביר לאפליקציה דוחות יומיים של ביצועים ואבחון (זמן הפעלה, תקיעות, זיכרון, crashes) ממכשירי המשתמשים.");
G("Device farm", "mobile-crashes-observability-testing", "A cloud service with racks of real phones and tablets that run your automated tests on many models and OS versions.", "שירות ענן עם מדפים של טלפונים וטאבלטים אמיתיים שמריצים את הבדיקות האוטומטיות שלך על הרבה דגמים וגרסאות מערכת הפעלה.", ["Firebase Test Lab", "AWS Device Farm"]);

// ───────────────────────────── On-call scenario ─────────────────────────────
INFRA.scenarios.push({
  id: "mobile-bad-release-no-rollback",
  icon: "📱",
  title: b("A crashing app release you can't roll back", "גרסת אפליקציה קורסת שאי אפשר לעשות לה rollback"),
  start: "s1",
  steps: {
    s1: {
      text: b("Thursday 10:20. iOS 8.4.0 is on day 4 of the App Store phased release (10% of auto-update users). Crashlytics alerts: crash-free users for 8.4.0 dropped to 96.1%. The new 'Smart Cart' recommendations shipped in this version, turned on by the remote flag smart_cart. What do you do first?",
              "יום חמישי 10:20. גרסה 8.4.0 של iOS נמצאת ביום 4 של phased release ב-App Store (10% מהמשתמשים עם עדכון אוטומטי). התראה מ-Crashlytics: crash-free users של 8.4.0 ירד ל-96.1%. ההמלצות החדשות של Smart Cart יצאו בגרסה הזו, ומודלקות על ידי ה-flag המרוחק smart_cart. מה אתה עושה קודם?"),
      data: "Crashlytics  app=Shop iOS  last 6h\n  version  users    crash-free users\n  8.3.2    412,000  99.82%\n  8.4.0     44,300  96.10%\n\n  8.4.0 by OS:   iOS 18.x 99.80%   iOS 17.x 81.40%\n  top issue: EXC_BAD_ACCESS  CartRecommendationsView.render()  -- 97% of 8.4.0 crashes, all iOS 17\n\nApp Store Connect  phased release: Day 4 of 7 (10%)",
      choices: [
        { label: b("Pause the phased release in App Store Connect, then look at the smart_cart flag", "להשהות את ה-phased release ב-App Store Connect, ואז לבדוק את ה-flag של smart_cart"), next: "s2", score: 10,
          feedback: b("Right. Pausing is free and reversible and stops the version from reaching 20% tomorrow. Then you go for the fastest real mitigation.", "נכון. השהיה היא חינמית והפיכה, ומונעת מהגרסה להגיע מחר ל-20%. אחר כך הולכים להקלה האמיתית המהירה ביותר.") },
        { label: b("Wait a few hours to collect more data; it's only 10%", "לחכות כמה שעות לעוד נתונים, זה רק 10%"), next: "s1b", score: 2,
          feedback: b("The data is already clear: one issue, one OS. Every hour, more 8.4.0 users on iOS 17 crash, and tomorrow the release doubles.", "הנתונים כבר ברורים: בעיה אחת, מערכת הפעלה אחת. בכל שעה עוד משתמשי 8.4.0 על iOS 17 קורסים, ומחר השחרור מוכפל.") },
        { label: b("Remove the app from sale in all countries", "להוריד את האפליקציה מהמכירה בכל המדינות"), next: "s1c", score: 0,
          feedback: b("That stops new downloads of every version, hurts all users, and doesn't help the 44,000 who already have 8.4.0.", "זה עוצר הורדות חדשות של כל הגרסאות, פוגע בכל המשתמשים, ולא עוזר ל-44,000 שכבר יש להם 8.4.0.") }
      ]
    },
    s1b: {
      text: b("13:40. Three more hours: 8.4.0 crash-free on iOS 17 is now 79%, App Store reviews mention 'crashes when I open my cart', and customer support has 140 tickets.", "13:40. עברו עוד שלוש שעות: ה-crash-free של 8.4.0 על iOS 17 עומד על 79%, בביקורות ב-App Store כותבים \"קורס כשאני פותח את העגלה\", ולתמיכה הגיעו 140 פניות."),
      choices: [
        { label: b("Pause the phased release now and look at the flag", "להשהות עכשיו את ה-phased release ולבדוק את ה-flag"), next: "s2", score: 3, feedback: b("Done, but later than needed. When a regression is clear and the brake is free, use it at once.", "בוצע, אבל מאוחר מהנדרש. כשרגרסיה ברורה והבלם חינמי, משתמשים בו מיד.") }
      ]
    },
    s1c: {
      text: b("10:45. The app is gone from the store. Marketing is calling, new users can't install, and the 44,000 users on 8.4.0 still crash because removing the app from sale changes nothing on their phones.", "10:45. האפליקציה ירדה מהחנות. השיווק מתקשר, משתמשים חדשים לא יכולים להתקין, ו-44,000 המשתמשים על 8.4.0 עדיין קורסים, כי הורדה מהמכירה לא משנה כלום בטלפונים שלהם."),
      choices: [
        { label: b("Put the app back on sale, pause the phased release instead, and look at the flag", "להחזיר את האפליקציה למכירה, להשהות במקום זה את ה-phased release, ולבדוק את ה-flag"), next: "s2", score: 2, feedback: b("The phased-release pause is the right-sized brake. Now fix the users who already have it.", "השהיית ה-phased release היא הבלם בגודל הנכון. עכשיו צריך לטפל במשתמשים שכבר קיבלו את הגרסה.") }
      ]
    },
    s2: {
      text: b("The phased release is paused. Paused doesn't help the 44,000 users who already have 8.4.0 (and anyone can still update manually). Every crash stack is in the Smart Cart view, which the app only shows when smart_cart is true. What now?", "ה-phased release מושהה. ההשהיה לא עוזרת ל-44,000 המשתמשים שכבר יש להם 8.4.0 (וכל אחד עדיין יכול לעדכן ידנית). כל ה-stacks של ה-crash נמצאים ב-view של Smart Cart, שהאפליקציה מציגה רק כש-smart_cart הוא true. מה עכשיו?"),
      data: "remote config  flag=smart_cart\n  rule 1: platform=ios AND app_version>=8.4.0   -> true   (100%)\n  default                                      -> false\n  clients refresh config: on launch + every 15 min (cached value used offline)",
      choices: [
        { label: b("Turn smart_cart off for iOS below 18 (keep it on for iOS 18), and watch the crash rate for 30 minutes", "לכבות את smart_cart ל-iOS מתחת ל-18 (ולהשאיר דלוק ב-iOS 18), ולעקוב אחרי שיעור ה-crash במשך 30 דקות"), next: "s3", score: 10,
          feedback: b("The smallest change that removes the crash: minutes instead of days, and healthy users keep the feature.", "השינוי הקטן ביותר שמעלים את ה-crash: דקות במקום ימים, ומשתמשים תקינים שומרים על הפיצ'ר.") },
        { label: b("Turn smart_cart off for everyone", "לכבות את smart_cart לכולם"), next: "s3", score: 7,
          feedback: b("Safe and fast. It costs the feature for iOS 18 users who were fine, but it's a reasonable call under pressure.", "בטוח ומהיר. זה לוקח את הפיצ'ר ממשתמשי iOS 18 שהיו בסדר, אבל זו החלטה סבירה תחת לחץ.") },
        { label: b("Set min_supported to 8.3.2 so 8.4.0 users downgrade", "לקבוע min_supported ל-8.3.2 כדי שמשתמשי 8.4.0 ירדו גרסה"), next: "s2b", score: 0,
          feedback: b("There is no downgrade on mobile. 8.4.0 is already above 8.3.2, and the store only offers the newest version.", "אין ירידת גרסה במובייל. 8.4.0 כבר מעל 8.3.2, והחנות מציעה רק את הגרסה החדשה ביותר.") }
      ]
    },
    s2b: {
      text: b("11:30. Nothing changed: 8.4.0 passes the version check and keeps crashing. Someone suggests setting min_supported to 8.4.1, a version that doesn't exist yet.", "11:30. כלום לא השתנה: 8.4.0 עובר את בדיקת הגרסה וממשיך לקרוס. מישהו מציע לקבוע min_supported ל-8.4.1, גרסה שעוד לא קיימת."),
      choices: [
        { label: b("No. Use the flag: turn smart_cart off for iOS below 18", "לא. להשתמש ב-flag: לכבות את smart_cart ל-iOS מתחת ל-18"), next: "s3", score: 3, feedback: b("Right tool now. A forced update to a version that isn't in the store would lock everyone on 8.4.0 out.", "עכשיו זה הכלי הנכון. עדכון כפוי לגרסה שלא קיימת בחנות היה נועל בחוץ את כל מי שעל 8.4.0.") }
      ]
    },
    s3: {
      text: b("12:15. Crash-free for 8.4.0 on iOS 17 is back to 99.7% for sessions that fetched the new config. The cause is found: the view used a layout API whose behaviour differs on iOS 17, and the test matrix only had iOS 18 simulators. How do you ship the fix?", "12:15. ה-crash-free של 8.4.0 על iOS 17 חזר ל-99.7% ב-sessions שמשכו את ה-config החדש. הסיבה נמצאה: ה-view השתמש ב-API של layout שמתנהג אחרת ב-iOS 17, ובמטריצת הבדיקות היו רק סימולטורים של iOS 18. איך משחררים את התיקון?"),
      choices: [
        { label: b("Build 8.4.1 with the fix and a UI test on iOS 17, request expedited review, release it phased, and keep smart_cart off for iOS 17 until 8.4.1 looks healthy there", "לבנות 8.4.1 עם התיקון ועם בדיקת UI על iOS 17, לבקש expedited review, לשחרר ב-phased, ולהשאיר את smart_cart כבוי ל-iOS 17 עד ש-8.4.1 נראית שם בריאה"), next: "s4", score: 10,
          feedback: b("Fix, a test that would have caught it, a fast but still gradual release, and the flag turned back on only by evidence.", "תיקון, בדיקה שהייתה תופסת את זה, שחרור מהיר אבל עדיין הדרגתי, וה-flag נדלק שוב רק לפי ראיות.") },
        { label: b("Ship 8.4.1 to 100% at once and set min_supported to 8.4.1 for all users", "לשחרר את 8.4.1 ל-100% בבת אחת ולקבוע min_supported ל-8.4.1 לכל המשתמשים"), next: "s3b", score: 2,
          feedback: b("The flag already stopped the crash. A forced update sends 450,000 healthy 8.3.2 users to the store for nothing, and an untested hotfix at 100% is the same risk as the original release.", "ה-flag כבר עצר את ה-crash. עדכון כפוי שולח 450,000 משתמשים תקינים על 8.3.2 לחנות בשביל כלום, ו-hotfix לא בדוק ב-100% הוא אותו סיכון כמו השחרור המקורי.") },
        { label: b("Resume the 8.4.0 phased release; the flag protects everyone", "לחדש את ה-phased release של 8.4.0, ה-flag מגן על כולם"), next: "s4", score: 5,
          feedback: b("Defensible, since the crashing code is unreachable, but users offline at first launch use the cached flag value. Shipping the fixed build is cleaner.", "אפשר להגן על זה, כי הקוד הקורס לא נגיש, אבל משתמשים שהיו offline בהפעלה הראשונה משתמשים בערך השמור של ה-flag. שחרור ה-build המתוקן נקי יותר.") }
      ]
    },
    s3b: {
      text: b("Friday. Support is flooded: users on iOS 16 can't install 8.4.1 (it requires iOS 17) and are now blocked by the update screen. Ratings drop by half a star.", "יום שישי. התמיכה מוצפת: משתמשים על iOS 16 לא יכולים להתקין את 8.4.1 (היא דורשת iOS 17) ועכשיו חסומים במסך העדכון. הדירוג יורד בחצי כוכב."),
      choices: [
        { label: b("Lower min_supported back to 8.3.0, apologise, and keep forced updates for security cases only", "להחזיר את min_supported ל-8.3.0, להתנצל, ולהשאיר עדכונים כפויים רק למקרי אבטחה"), next: "lose", score: 1, feedback: b("Recovered, but the forced update hurt more people than the crash did.", "התאוששתם, אבל העדכון הכפוי פגע ביותר אנשים מה-crash עצמו.") }
      ]
    },
    s4: {
      text: b("Monday. 8.4.1 is at 20% with 99.85% crash-free on every OS. The postmortem asks: what change makes this kind of incident smaller next time?", "יום שני. 8.4.1 ב-20% עם 99.85% crash-free בכל מערכות ההפעלה. ה-postmortem שואל: איזה שינוי יקטין תקלה כזו בפעם הבאה?"),
      choices: [
        { label: b("Add the minimum supported iOS to the CI device matrix, gate each phased step automatically on crash-free per OS version vs the previous release, and require every new screen to launch behind a flag with a tested off path", "להוסיף את גרסת ה-iOS המינימלית הנתמכת למטריצת המכשירים ב-CI, להפוך כל שלב ב-phased release ל-gate אוטומטי על crash-free לפי גרסת מערכת הפעלה מול הגרסה הקודמת, ולחייב שכל מסך חדש יעלה מאחורי flag עם מסלול כיבוי שנבדק"), next: "win", score: 10,
          feedback: b("Each layer would have shrunk this incident: the test catches it before release, the gate pauses on day 1, and the flag fixes it in minutes.", "כל שכבה הייתה מקטינה את התקלה: הבדיקה תופסת אותה לפני השחרור, ה-gate משהה ביום הראשון, וה-flag פותר אותה בתוך דקות.") },
        { label: b("Drop support for iOS 17", "להפסיק לתמוך ב-iOS 17"), next: "lose", score: 2,
          feedback: b("That cuts off about one in ten users to avoid adding one simulator to CI. The next regression will be on another OS or device.", "זה מנתק בערך משתמש אחד מכל עשרה כדי לא להוסיף סימולטור אחד ל-CI. הרגרסיה הבאה תהיה על מערכת הפעלה או מכשיר אחרים.") }
      ]
    },
    win: { text: b("Contained in under two hours with no store rollback, because the undo button was built into the app: a pause, a flag, and a gradual hotfix. The new gates make the next one smaller still.", "נבלם בפחות משעתיים בלי rollback בחנות, כי כפתור ה-undo היה בנוי בתוך האפליקציה: השהיה, flag ו-hotfix הדרגתי. ה-gates החדשים יקטינו גם את התקלה הבאה."), end: "win" },
    lose: { text: b("The crash is gone, but the response hurt more users than it had to. On mobile the brakes are the phased-release pause and remote flags; forced updates and pulling the app are blunt tools for rare cases.", "ה-crash נעלם, אבל התגובה פגעה ביותר משתמשים ממה שהיה צריך. במובייל, הבלמים הם השהיית ה-phased release וה-flags המרוחקים. עדכונים כפויים והורדת האפליקציה מהחנות הם כלים גסים למקרים נדירים."), end: "lose" }
  },
  lessons: ["mobile-release-engineering", "mobile-crashes-observability-testing"]
});
})();
