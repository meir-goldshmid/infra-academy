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
  intro: b(`<p>You're a backend engineer, and you've joined a team that ships a mobile app. In the first week you get three tickets. "The checkout form is empty when I come back from my bank's app." "Background sync works on my phone and on nobody else's." "The link in the email opens the website, although the app is installed." In the code everything looks right.</p>
<p>On a server your process runs until you stop it. On a phone it runs until the operating system decides otherwise, and it decides often, to save battery and memory. Almost everything strange about mobile follows from that one difference.</p>
<p>By the end you'll be able to explain all three tickets, compare the ways to build an app, and know which work the phone will let you do in the background.</p>`,
    `<p>אתה מהנדס backend, והצטרפת לצוות שמשחרר אפליקציית מובייל. בשבוע הראשון הגיעו אליך שלושה tickets. "טופס התשלום ריק כשאני חוזר מהאפליקציה של הבנק." "הסנכרון ברקע עובד בטלפון שלי ואצל אף אחד אחר." "הקישור במייל פותח את האתר, למרות שהאפליקציה מותקנת." בקוד הכול נראה תקין.</p>
<p>בשרת, ה-process שלך רץ עד שאתה עוצר אותו. בטלפון הוא רץ עד שמערכת ההפעלה מחליטה אחרת, והיא מחליטה הרבה, כדי לחסוך סוללה וזיכרון. כמעט כל מה שמוזר במובייל נובע מההבדל הזה.</p>
<p>בסוף השיעור תדע להסביר את שלושת ה-tickets, להשוות בין הדרכים לבנות אפליקציה, ולהגיד איזו עבודה הטלפון ירשה לך לעשות ברקע.</p>`),
  analogy: b("A hotel guest. You get a room (memory) and the lights (CPU) while you're in it. When you step out, housekeeping may pack your things into a box and give the room to someone else; when you return, you're expected to unpack and look as if nothing happened. If you want a wake-up call, you ask the front desk, you don't set fifty alarms. And to get mail delivered to your room, you must prove to the desk that the name on the envelope is really you.",
             "אורח במלון. אתה מקבל חדר (זיכרון) ואור (CPU) כל עוד אתה בפנים. כשאתה יוצא, צוות הניקיון יכול לארוז את הדברים שלך לקופסה ולתת את החדר למישהו אחר. כשאתה חוזר, מצפים ממך לפרוק ולהיראות כאילו כלום לא קרה. אם אתה רוצה השכמה, אתה מבקש מהקבלה, ולא מכוון חמישים שעונים. וכדי שדואר יגיע לחדר, אתה צריך להוכיח לקבלה שהשם על המעטפה הוא באמת שלך."),
  sections: [
    sec("Four ways to build the same app", "ארבע דרכים לבנות את אותה אפליקציה",
      `<p>First, what are you looking at? "A mobile app" can be built in four ways, and they differ in two things: who draws the screen, and how much code iOS and Android share. As you read the table (state of late 2026), pay attention to the second column, because most of the strengths and costs come from it:</p>
<table><tr><th>Approach</th><th>How it draws the screen</th><th>Strong at</th><th>Costs you</th></tr>
<tr><td><strong>Native</strong>: Swift + SwiftUI/UIKit, Kotlin + Jetpack Compose</td><td>The platform's own UI toolkit</td><td>Day-one access to new OS APIs, best performance, widgets, watch, CarPlay</td><td>Two codebases, two teams, features drift apart</td></tr>
<tr><td><strong>React Native</strong> (New Architecture: Fabric, TurboModules, JSI; Hermes engine)</td><td>JavaScript/TypeScript describes the UI, rendered as <em>real native views</em>. JSI lets JS call C++ directly, without the old JSON bridge</td><td>Web/React teams, sharing logic with the website, OTA updates of the JS bundle</td><td>Native modules still need iOS/Android skills; upgrades between RN versions take work</td></tr>
<tr><td><strong>Flutter</strong> (Dart; Impeller renderer)</td><td>Draws every pixel itself on a canvas, like a game engine</td><td>Pixel-identical UI on both platforms, smooth animation, one team</td><td>Platform look-and-feel is imitated, not native; bigger binary; platform channels for OS features</td></tr>
<tr><td><strong>Kotlin Multiplatform</strong> (optionally Compose Multiplatform)</td><td>Shares business logic (networking, storage, rules); UI can stay native</td><td>Gradual adoption in an existing native app</td><td>iOS developers read Kotlin-generated APIs; tooling younger than the others</td></tr></table>
<p>Native uses the platform's own toolkit, so it gets everything first and is written twice. React Native writes the UI once and still puts real platform views on the screen. Flutter ignores those views and paints by itself. Kotlin Multiplatform shares only the logic underneath.</p>
<blockquote>💡 Real world: the choice is mostly about <strong>people and existing code</strong>, not raw speed. A company with a big React web team leans to React Native. A company with strong native teams and duplicated logic adds KMP. A startup that wants one UI, exact to the design, picks Flutter.</blockquote>
<p>None of the four saves you from the operating system. The empty form ran inside a process that iOS or Android controls. How do they control it?</p>`,
      `<p>קודם כול, על מה אתה מסתכל? אפשר לבנות "אפליקציית מובייל" בארבע דרכים, והן נבדלות בשני דברים: מי מצייר את המסך, וכמה קוד משותף ל-iOS ול-Android. כשאתה קורא את הטבלה (המצב בסוף 2026), שים לב לעמודה השנייה, כי ממנה מגיעים רוב היתרונות והמחירים:</p>
<table><tr><th>גישה</th><th>איך המסך מצויר</th><th>חזקה ב...</th><th>המחיר</th></tr>
<tr><td><strong>Native</strong>: Swift עם SwiftUI או UIKit, Kotlin עם Jetpack Compose</td><td>ערכת ה-UI של הפלטפורמה עצמה</td><td>גישה מהיום הראשון ל-API-ים חדשים, הביצועים הטובים ביותר, widgets, שעון, CarPlay</td><td>שני בסיסי קוד, שני צוותים, פיצ'רים שמתרחקים זה מזה</td></tr>
<tr><td><strong>React Native</strong> (New Architecture: Fabric, TurboModules, JSI; מנוע Hermes)</td><td>JavaScript או TypeScript מתארים את ה-UI, והוא מצויר כ-<em>views אמיתיים של הפלטפורמה</em>. בזכות JSI קוד JS קורא ישירות ל-C++, בלי ה-bridge הישן של JSON</td><td>צוותי web ו-React, שיתוף לוגיקה עם האתר, עדכוני OTA של ה-bundle</td><td>מודולים נייטיב עדיין דורשים ידע ב-iOS וב-Android, ושדרוג בין גרסאות RN לוקח עבודה</td></tr>
<tr><td><strong>Flutter</strong> (Dart; renderer בשם Impeller)</td><td>מצייר כל פיקסל בעצמו על canvas, כמו מנוע משחק</td><td>UI זהה לפיקסל בשתי הפלטפורמות, אנימציות חלקות, צוות אחד</td><td>המראה של הפלטפורמה מחוקה ולא אמיתי, הבינארי גדול יותר, ופיצ'רים של מערכת ההפעלה עוברים דרך platform channels</td></tr>
<tr><td><strong>Kotlin Multiplatform</strong> (אפשר גם עם Compose Multiplatform)</td><td>משתף את הלוגיקה העסקית (רשת, אחסון, כללים), וה-UI יכול להישאר נייטיב</td><td>אימוץ הדרגתי באפליקציה נייטיב קיימת</td><td>מפתחי iOS קוראים API-ים שנוצרו מ-Kotlin, והכלים צעירים יותר</td></tr></table>
<p>Native משתמש בערכת הכלים של הפלטפורמה, אז הוא מקבל הכול ראשון ונכתב פעמיים. ב-React Native כותבים את ה-UI פעם אחת, ועדיין מופיעים על המסך views אמיתיים של הפלטפורמה. Flutter מתעלם מה-views האלה ומצייר בעצמו. Kotlin Multiplatform משתף רק את הלוגיקה שמתחת.</p>
<blockquote>💡 מהשטח: הבחירה היא בעיקר עניין של <strong>אנשים וקוד קיים</strong>, לא של מהירות גולמית. חברה עם צוות web גדול ב-React תיטה ל-React Native. חברה עם צוותי נייטיב חזקים ולוגיקה כפולה תוסיף KMP. סטארטאפ שרוצה UI אחד, מדויק לפי העיצוב, יבחר ב-Flutter.</blockquote>
<p>אף אחת מהארבע לא פוטרת אותך ממערכת ההפעלה. הטופס הריק רץ בתוך process ש-iOS או Android שולטים בו. איך הם שולטים בו?</p>`),
    sec("The form that came back empty: your process isn't yours", "הטופס שחזר ריק: ה-process שלך לא באמת שלך",
      `<p>On <strong>iOS</strong> an app moves between five states: <em>not running</em> → <em>inactive</em> (on the screen but not receiving events, for example under a call banner or in the app switcher) → <em>active</em> → <em>background</em> (a short time to finish work) → <em>suspended</em> (still in memory, frozen, zero CPU). A suspended app can be removed from memory <strong>without being told</strong>. So the moment to save is on the way to the background, not "at exit". In SwiftUI you watch <code>scenePhase</code>, and in UIKit <code>sceneDidEnterBackground</code>.</p>
<p><strong>Android</strong> thinks in components. A screen is an Activity, which goes through <code>onCreate → onStart → onResume</code> until it's visible and interactive, and leaves through <code>onPause → onStop → onDestroy</code>. Rotating the phone or changing the language destroys the Activity and creates it again by default, and that's the mild case.</p>
<p>The serious case is <strong>process death</strong>. While your app is in the background, the system may kill the whole process to free memory. When the user returns, Android recreates the last screen and hands you the <code>Bundle</code> you saved, and every variable that was only in memory is gone. That's the first ticket. The bank's app needed memory, our process paid for it, and the form was rebuilt with nothing in it.</p>
<p>The fix is to decide what must survive. Keep the state of the screen in a <code>ViewModel</code> with <code>SavedStateHandle</code> (Android) or in <code>@SceneStorage</code> (SwiftUI), and real data in a local database.</p>
<blockquote>⚠️ Production tip: you'll never see this on a phone that's plugged in and busy with your app, so cause it on purpose. Put the app in the background, run <code>adb shell am kill com.acme.shop</code>, and return to it. An empty screen is a bug.</blockquote>
<p>If the process may vanish at any moment, then a timer inside it isn't worth much either. How does anything get done while the user is elsewhere?</p>`,
      `<p>ב-<strong>iOS</strong> אפליקציה עוברת בין חמישה מצבים. היא מתחילה ב-<em>not running</em>, עוברת ל-<em>inactive</em> (על המסך אבל לא מקבלת אירועים, למשל מתחת לבאנר של שיחה או במחליף האפליקציות), ואז ל-<em>active</em>. כשעוזבים אותה היא ב-<em>background</em> (זמן קצר לסיים עבודה), ואחר כך <em>suspended</em> (עדיין בזיכרון, קפואה, אפס CPU). אפליקציה במצב suspended יכולה להימחק מהזיכרון <strong>בלי שיודיעו לה</strong>. לכן שומרים בדרך לרקע, ולא "ביציאה". ב-SwiftUI מאזינים ל-<code>scenePhase</code>, וב-UIKit ל-<code>sceneDidEnterBackground</code>.</p>
<p><strong>Android</strong> חושב ברכיבים. מסך הוא Activity, שעוברת <code>onCreate → onStart → onResume</code> עד שהיא נראית ואינטראקטיבית, ויוצאת דרך <code>onPause → onStop → onDestroy</code>. סיבוב הטלפון או החלפת שפה הורסים את ה-Activity ובונים אותה מחדש כברירת מחדל, וזה המקרה הקל.</p>
<p>המקרה הרציני הוא <strong>process death</strong>. כשהאפליקציה שלך ברקע, המערכת רשאית להרוג את כל ה-process כדי לפנות זיכרון. כשהמשתמש חוזר, Android בונה מחדש את המסך האחרון ונותן לך את ה-<code>Bundle</code> ששמרת, וכל משתנה שהיה רק בזיכרון נעלם. זה ה-ticket הראשון. האפליקציה של הבנק הייתה צריכה זיכרון, ה-process שלנו שילם על זה, והטופס נבנה מחדש בלי כלום.</p>
<p>התיקון הוא להחליט מה חייב לשרוד. את מצב המסך שומרים ב-<code>ViewModel</code> עם <code>SavedStateHandle</code> (ב-Android) או ב-<code>@SceneStorage</code> (ב-SwiftUI), ונתונים אמיתיים במסד נתונים מקומי.</p>
<blockquote>⚠️ טיפ לפרודקשן: בטלפון שמחובר לחשמל ועסוק באפליקציה שלך לא תראה את זה אף פעם, אז תגרום לזה בכוונה. שלח את האפליקציה לרקע, הרץ <code>adb shell am kill com.acme.shop</code>, וחזור אליה. מסך ריק הוא באג.</blockquote>
<p>אם ה-process יכול להיעלם בכל רגע, גם טיימר שרץ בתוכו לא שווה הרבה. אז איך משהו מתבצע כשהמשתמש במקום אחר?</p>`),
    sec("Sync that works only on your phone: ask the OS, don't keep timers", "סנכרון שעובד רק אצלך: מבקשים ממערכת ההפעלה, לא מחזיקים טיימרים",
      `<p>Both systems fight apps that drain the battery in the background, and both accept the same deal: <strong>describe the work and its conditions, and let the OS pick the moment.</strong> The right tool depends on what the work is, so find your need in the first column:</p>
<table><tr><th>Need</th><th>iOS</th><th>Android</th></tr>
<tr><td>Finish what the user started (upload a photo)</td><td><code>beginBackgroundTask</code>: about 30 s; background <code>URLSession</code> for transfers, which the system continues even after your app is suspended</td><td><code>WorkManager</code> expedited work, or a foreground service with a declared type and a visible notification</td></tr>
<tr><td>Refresh content sometime</td><td><code>BGAppRefreshTask</code> via <code>BGTaskScheduler</code>: short run, timing decided by the system from usage</td><td><code>PeriodicWorkRequest</code>: minimum interval 15 minutes, deferred by Doze and App Standby Buckets</td></tr>
<tr><td>Heavy maintenance (DB cleanup, ML)</td><td><code>BGProcessingTask</code>: minutes, usually at night while charging</td><td>WorkManager with constraints: charging, unmetered network, device idle</td></tr>
<tr><td>Wake the app from the server</td><td colspan="2">A push notification (see the lesson on <a href="#/lesson/push-notifications-deep">push</a>). Silent pushes are throttled and are a hint, not a schedule</td></tr></table>
<p>Notice how little is promised. On iOS the system chooses when to refresh, by how often the user opens the app. On Android the shortest period is 15 minutes, and Doze, the deep sleep of an idle phone, can push it further. That's the second ticket: the developer opens the app fifty times a day, so the system is generous to that phone and to no other.</p>
<p>WorkManager does promise one important thing. It keeps the jobs in a database of its own, so they survive process death and a reboot. That's why "sync later" on Android is a WorkManager job, and not a coroutine with <code>delay()</code>.</p>
<blockquote>💡 Real world: product asks for "refresh every 5 minutes in the background". The honest answer is that neither platform will do it. Offer a push when the data changes, plus a refresh when the app opens.</blockquote>
<p>That covers an app nobody is looking at. While somebody is looking, the rule is different: be quick.</p>`,
      `<p>שתי המערכות נלחמות באפליקציות שמרוקנות את הסוללה ברקע, ושתיהן מציעות את אותה עסקה: <strong>תאר את העבודה ואת התנאים שלה, ותן למערכת ההפעלה לבחור את הרגע.</strong> הכלי הנכון תלוי בסוג העבודה, אז חפש את הצורך שלך בעמודה הראשונה:</p>
<table><tr><th>צורך</th><th>iOS</th><th>Android</th></tr>
<tr><td>לסיים משהו שהמשתמש התחיל (העלאת תמונה)</td><td><code>beginBackgroundTask</code>: בערך 30 שניות. להעברות קבצים יש <code>URLSession</code> של רקע, שהמערכת ממשיכה גם אחרי שהאפליקציה הוקפאה</td><td>עבודה expedited ב-<code>WorkManager</code>, או foreground service עם type מוצהר והתראה גלויה</td></tr>
<tr><td>לרענן תוכן מתישהו</td><td><code>BGAppRefreshTask</code> דרך <code>BGTaskScheduler</code>: ריצה קצרה, והתזמון נקבע לפי דפוסי השימוש</td><td><code>PeriodicWorkRequest</code>: מרווח מינימלי של 15 דקות, ונדחה בגלל Doze ו-App Standby Buckets</td></tr>
<tr><td>תחזוקה כבדה (ניקוי DB, ML)</td><td><code>BGProcessingTask</code>: כמה דקות, בדרך כלל בלילה בזמן טעינה</td><td>WorkManager עם constraints: טעינה, רשת לא מוגבלת, מכשיר במנוחה</td></tr>
<tr><td>להעיר את האפליקציה מהשרת</td><td colspan="2">התראת push (ראה את השיעור על <a href="#/lesson/push-notifications-deep">push</a>). push שקט מוגבל בקצב, והוא רמז ולא לוח זמנים</td></tr></table>
<p>שים לב כמה מעט מובטח. ב-iOS המערכת בוחרת מתי לרענן, לפי כמה פעמים המשתמש פותח את האפליקציה. ב-Android המרווח הקצר ביותר הוא 15 דקות, ו-Doze, השינה העמוקה של טלפון שלא בשימוש, יכול לדחות אותו עוד. זה ה-ticket השני: המפתח פותח את האפליקציה חמישים פעם ביום, אז המערכת נדיבה לטלפון שלו ולא לאף טלפון אחר.</p>
<p>דבר חשוב אחד WorkManager כן מבטיח. הוא שומר את העבודות במסד נתונים משלו, ולכן הן שורדות process death ו-reboot. בגלל זה "לסנכרן אחר כך" ב-Android הוא job של WorkManager, ולא coroutine עם <code>delay()</code>.</p>
<blockquote>💡 מהשטח: המוצר מבקש "לרענן כל 5 דקות ברקע". התשובה הכנה היא שאף פלטפורמה לא תעשה את זה. תציע push כשהנתונים משתנים, ורענון כשהאפליקציה נפתחת.</blockquote>
<p>זה מכסה אפליקציה שאף אחד לא מסתכל עליה. כשמישהו כן מסתכל, הכלל אחר: להיות מהיר.</p>`),
    sec("One thread for every tap: jank, ANR and memory", "thread אחד לכל לחיצה: jank, ANR וזיכרון",
      `<p>Every tap, scroll and frame is handled on <strong>one</strong> thread, the main (UI) thread. At 60 Hz it has 16.7 ms for each frame, and at 120 Hz only 8.3 ms. If you read from the disk, parse a big JSON response or wait for the network on that thread, frames are dropped and the scroll stutters. That's called jank. Block it for longer, and the system steps in:</p>
<ul><li><strong>Android shows an ANR</strong> (Application Not Responding) when the app didn't handle an input event within <strong>5 seconds</strong>, or when a <code>BroadcastReceiver</code> didn't finish in time. The user sees "app isn't responding", and Google Play counts it (see <a href="#/lesson/mobile-crashes-observability-testing">crashes and vitals</a>).</li>
<li><strong>iOS has a watchdog.</strong> If the main thread is blocked too long at launch or on the way back from the background, the system kills the app. The crash log shows the exception code <code>0x8badf00d</code> ("ate bad food").</li></ul>
<p>The second way to be killed while on the screen is <strong>memory</strong>. A phone has no swap to save you. When RAM is short the system first kills background apps, then warns you (<code>didReceiveMemoryWarning</code>, <code>onTrimMemory</code>), and in the end kills <em>you</em>, even in the foreground. On iOS this is called jetsam, and on Android the low-memory killer.</p>
<p>The usual cause is images. A JPEG is small on disk, but on the screen every pixel takes 4 bytes, so a 4000×3000 photo is 48 MB in RAM. Ten of them in a list are half a gigabyte. Downsample each image to the size you display.</p>
<blockquote>⚠️ Production tip: let the tools find it before your users do. StrictMode on Android (debug builds) flags disk and network work on the main thread. In Xcode the Main Thread Checker catches the opposite mistake, UI calls from another thread.</blockquote>
<p>We've explained two tickets out of three. The third one isn't a problem in the app at all. It's in your infrastructure.</p>`,
      `<p>כל לחיצה, גלילה ו-frame מטופלים ב-thread <strong>אחד</strong>, ה-main thread (שנקרא גם UI thread). ב-60 Hz יש לו 16.7 ms לכל frame, וב-120 Hz רק 8.3 ms. אם אתה קורא מהדיסק, מפענח JSON של תשובה גדולה או מחכה לרשת על ה-thread הזה, frames נופלים והגלילה מגמגמת. לזה קוראים jank. אם חוסמים אותו ליותר זמן, המערכת מתערבת:</p>
<ul><li><strong>ב-Android מופיע ANR</strong> (Application Not Responding) כשהאפליקציה לא טיפלה באירוע קלט תוך <strong>5 שניות</strong>, או כש-<code>BroadcastReceiver</code> לא סיים בזמן. המשתמש רואה "האפליקציה לא מגיבה", ו-Google Play סופר את זה (ראה את השיעור על <a href="#/lesson/mobile-crashes-observability-testing">crashes ו-vitals</a>).</li>
<li><strong>ל-iOS יש watchdog.</strong> אם ה-main thread חסום יותר מדי זמן בהפעלה או בחזרה מהרקע, המערכת הורגת את האפליקציה. ב-crash log מופיע הקוד <code>0x8badf00d</code> ("ate bad food").</li></ul>
<p>הדרך השנייה למות בזמן שאתה על המסך היא <strong>זיכרון</strong>. לטלפון אין swap שיציל אותך. כשחסר RAM, המערכת הורגת קודם אפליקציות ברקע, אחר כך מזהירה אותך (<code>didReceiveMemoryWarning</code>, <code>onTrimMemory</code>), ובסוף הורגת <em>אותך</em>, גם בחזית. ב-iOS זה נקרא jetsam, וב-Android זה ה-low-memory killer.</p>
<p>הסיבה הרגילה היא תמונות. קובץ JPEG קטן בדיסק, אבל על המסך כל פיקסל תופס 4 bytes, ולכן תמונה של 4000×3000 היא 48 MB ב-RAM. עשר כאלה ברשימה הן חצי ג'יגה. הקטן כל תמונה לגודל שבו אתה מציג אותה.</p>
<blockquote>⚠️ טיפ לפרודקשן: תן לכלים למצוא את זה לפני המשתמשים שלך. StrictMode ב-Android (ב-debug builds) מסמן עבודת דיסק ורשת על ה-main thread. ב-Xcode, ה-Main Thread Checker תופס את הטעות ההפוכה, קריאות UI מ-thread אחר.</blockquote>
<p>הסברנו שני tickets מתוך שלושה. השלישי הוא בכלל לא בעיה באפליקציה. הוא נמצא בתשתית שלך.</p>`),
    sec("The link that opens the website: proving you own the domain", "הקישור שפותח את האתר: להוכיח שהדומיין שלך",
      `<p>A link like <code>https://acme.com/orders/42</code> should open the order screen if the app is installed, and the website if not. The older way, a custom scheme such as <code>acme://</code>, can be claimed by any app, including a hostile one. So for real https links both platforms ask for proof that <strong>you own the domain</strong>. The OS downloads a small file from your site and checks that it names your signed app.</p>
<p>The feature is called Universal Links on iOS and App Links on Android. Here are the two files. In each one look for the line that identifies the app, <code>appIDs</code> in the first and the fingerprint in the second:</p>
${AASA}
${ASSETLINKS}
<p>The Apple file also says which paths open the app: orders do, the admin pages don't. On Android the paths are in the app's own manifest. A few details decide whether it works in practice:</p>
<ul><li>iOS gets the file through Apple's CDN, not directly from you, and it's cached there, so a change can take a while to reach devices. The app also needs the Associated Domains entitlement with <code>applinks:acme.com</code>.</li>
<li>Android 12+ opens the link in the browser unless the verification succeeded. The fingerprint must be of the <strong>app signing key</strong> that Google Play holds, not of your upload key. This is the most common reason that links "work in debug but not from the store".</li>
<li>The files must return HTTP 200 with the right content type and without a redirect, also when the request passes your CDN, WAF and bot protection.</li></ul>
<p>That's the third ticket, and it's yours: a redirect from <code>acme.com</code> to <code>www</code>, or a bot rule that blocks the verifier, is enough to send every user to the website.</p>
<p>The app now opens in the right place. One thing can still stop it there, and it's the user.</p>`,
      `<p>קישור כמו <code>https://acme.com/orders/42</code> צריך לפתוח את מסך ההזמנה אם האפליקציה מותקנת, ואת האתר אם לא. הדרך הישנה, scheme פרטי כמו <code>acme://</code>, פתוחה לכל אפליקציה, גם לעוינת. לכן, בקישורי https אמיתיים שתי הפלטפורמות דורשות הוכחה <strong>שהדומיין באמת שלך</strong>. מערכת ההפעלה מורידה קובץ קטן מהאתר שלך, ובודקת שהוא מציין את האפליקציה החתומה שלך.</p>
<p>ב-iOS קוראים לזה Universal Links, וב-Android קוראים לזה App Links. אלה שני הקבצים. בכל אחד מהם חפש את השורה שמזהה את האפליקציה, <code>appIDs</code> בראשון וטביעת האצבע בשני:</p>
${AASA}
${ASSETLINKS}
<p>הקובץ של Apple אומר גם אילו נתיבים פותחים את האפליקציה: ההזמנות כן, דפי הניהול לא. ב-Android הנתיבים נמצאים ב-manifest של האפליקציה עצמה. כמה פרטים קובעים אם זה עובד במציאות:</p>
<ul><li>ב-iOS הקובץ מגיע דרך ה-CDN של Apple ולא ישירות ממך, ונשמר שם ב-cache, אז לשינוי לוקח זמן להגיע למכשירים. האפליקציה צריכה גם entitlement של Associated Domains עם <code>applinks:acme.com</code>.</li>
<li>מ-Android 12 הקישור נפתח בדפדפן, אלא אם האימות הצליח. טביעת האצבע חייבת להיות של <strong>מפתח החתימה של האפליקציה</strong>, שנמצא אצל Google Play, ולא של ה-upload key. זו הסיבה הנפוצה ביותר לקישורים ש"עובדים ב-debug אבל לא מהחנות".</li>
<li>הקבצים חייבים לחזור עם HTTP 200, עם content type נכון ובלי redirect, גם כשהבקשה עוברת דרך ה-CDN, ה-WAF וההגנה מבוטים שלך.</li></ul>
<p>זה ה-ticket השלישי, והוא שלך: redirect מ-<code>acme.com</code> אל <code>www</code>, או כלל בוטים שחוסם את המאמת, מספיקים כדי לשלוח כל משתמש לאתר.</p>
<p>עכשיו האפליקציה נפתחת במקום הנכון. עוד דבר אחד יכול לעצור אותה שם, והוא המשתמש.</p>`),
    sec("Permissions: ask late, survive \"no\"", "הרשאות: לבקש מאוחר, לשרוד \"לא\"",
      `<p>Location, camera, contacts, photos, Bluetooth, notifications (on iOS, and on Android since 13): each needs a prompt at run time, and the user may refuse. Often you get <strong>one</strong> chance to ask. Newer systems also allow half an answer, such as "approximate location", "allow once" or "selected photos only", so your code can't assume a plain yes or no.</p>
<p>Three habits follow from this:</p>
<ul><li><strong>Ask in context.</strong> The right moment is when the user taps the feature that needs the permission, after a screen of your own that explains why.</li>
<li><strong>Give every feature a path for "no".</strong> Let people type an address instead of sharing a location, or pick a file instead of using the camera. After a permanent refusal the only way back is a button to the system Settings.</li>
<li><strong>Declare and justify.</strong> iOS crashes the app if the explanation in <code>Info.plist</code> is missing (<code>NSCameraUsageDescription</code>, for example). Both stores check why you need sensitive permissions, and Apple also requires privacy "nutrition labels" and a privacy manifest for the SDKs you ship.</li></ul>
<blockquote>💡 Real world: a permission prompt on the first screen after launch is the classic reason notification opt-in sits at 40% instead of 70%. People say no to a question they don't understand yet.</blockquote>
<p>Back to your three tickets. The empty form was process death, and saved state fixes it. The sync ran on the system's schedule and not on yours, and a push when the data changes fixes it. The link failed a check of a file on your own domain. None of them was a bug in the logic. In all three the code assumed that it was in charge.</p>
<p>What to remember: the app is a guest. Don't block the main thread, save on the way out, ask the scheduler, and prove your domain. What happens when you want to fix such a bug in an app that's already on people's phones is the subject of <a href="#/lesson/mobile-release-engineering">shipping mobile apps</a>. For the data side, continue with <a href="#/lesson/mobile-api-offline-sync">APIs and offline sync</a>.</p>`,
      `<p>מיקום, מצלמה, אנשי קשר, תמונות, Bluetooth, התראות (ב-iOS, וב-Android מגרסה 13): כל אחד מהם דורש בקשה בזמן ריצה, והמשתמש יכול לסרב. לרוב יש לך הזדמנות <strong>אחת</strong> לשאול. מערכות חדשות מאפשרות גם חצי תשובה, כמו "מיקום משוער", "רק הפעם" או "רק תמונות שנבחרו", ולכן הקוד לא יכול להניח שיש רק כן או לא.</p>
<p>מזה נובעים שלושה הרגלים:</p>
<ul><li><strong>בקש בהקשר.</strong> הרגע הנכון הוא כשהמשתמש לוחץ על הפיצ'ר שצריך את ההרשאה, אחרי מסך משלך שמסביר למה.</li>
<li><strong>תן לכל פיצ'ר מסלול של "לא".</strong> אפשר להקליד כתובת במקום לשתף מיקום, או לבחור קובץ במקום להשתמש במצלמה. אחרי סירוב קבוע, הדרך היחידה חזרה היא כפתור שמוביל להגדרות המערכת.</li>
<li><strong>הצהר ונמק.</strong> iOS מפיל את האפליקציה אם ההסבר חסר ב-<code>Info.plist</code> (למשל <code>NSCameraUsageDescription</code>). שתי החנויות בודקות למה אתה צריך הרשאות רגישות, ו-Apple דורשת גם "תווית תזונה" של פרטיות ו-privacy manifest ל-SDK-ים שאתה כולל.</li></ul>
<blockquote>💡 מהשטח: בקשת הרשאה כבר במסך הראשון אחרי ההפעלה היא הסיבה הקלאסית לכך שאחוז ההסכמה להתראות עומד על 40% במקום 70%. אנשים עונים "לא" לשאלה שהם עוד לא מבינים.</blockquote>
<p>נחזור לשלושת ה-tickets. הטופס הריק היה process death, ושמירת מצב מתקנת אותו. הסנכרון רץ לפי לוח הזמנים של המערכת ולא לפי שלך, ו-push כשהנתונים משתנים מתקן אותו. הקישור נכשל בבדיקה של קובץ בדומיין שלך. אף אחד מהם לא היה באג בלוגיקה. בשלושתם הקוד הניח שהוא זה שמחליט.</p>
<p>מה לזכור: האפליקציה היא אורחת. לא חוסמים את ה-main thread, שומרים בדרך החוצה, מבקשים מה-scheduler, ומוכיחים שהדומיין שלך. מה קורה כשרוצים לתקן באג כזה באפליקציה שכבר נמצאת בטלפונים של אנשים, על זה השיעור על <a href="#/lesson/mobile-release-engineering">שחרור אפליקציות מובייל</a>. על צד הנתונים המשך לשיעור על <a href="#/lesson/mobile-api-offline-sync">API וסנכרון offline</a>.</p>`)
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
  intro: b(`<p>It's Tuesday morning, and version 8.4.0 of the app crashes for some of the people who open the cart. On the backend you'd roll back and then look for the bug. Here there is no rollback. The version is on the phones, and it stays there.</p>
<p>What you can do this morning depends on decisions made weeks ago. Did the release reach everyone or 1% of the users? Is the new cart behind a flag? Can your pipeline produce a signed fix today, or is the certificate on the laptop of someone on vacation?</p>
<p>By the end you'll be able to follow a version from the merge to the phone, stop it halfway, and build into the app the switches you'll need on such a morning.</p>`,
    `<p>יום שלישי בבוקר, וגרסה 8.4.0 של האפליקציה קורסת אצל חלק מהאנשים שפותחים את העגלה. ב-backend היית עושה rollback ואז מחפש את הבאג. כאן אין rollback. הגרסה נמצאת בטלפונים, והיא נשארת שם.</p>
<p>מה שאפשר לעשות הבוקר תלוי בהחלטות מלפני שבועות. הגרסה הגיעה לכולם או ל-1% מהמשתמשים? העגלה החדשה נמצאת מאחורי flag? ה-pipeline יכול להוציא היום תיקון חתום, או שהתעודה נמצאת במחשב של מישהו שבחופשה?</p>
<p>בסוף השיעור תדע לעקוב אחרי גרסה מה-merge ועד הטלפון, לעצור אותה באמצע, ולבנות בתוך האפליקציה את המתגים שתצטרך בבוקר כזה.</p>`),
  analogy: b("Printing a book instead of editing a web page. Once copies are in readers' homes, you can't fix a typo in them. So publishers print a small first run, read the reviews, and only then print more. And clever authors leave a QR code on page 1 that points to an online page they can still change: that's your remote config.",
             "להדפיס ספר במקום לערוך דף אינטרנט. אחרי שהעותקים בבתים של הקוראים, אי אפשר לתקן בהם שגיאת כתיב. לכן הוצאות לאור מדפיסות מהדורה ראשונה קטנה, קוראות את הביקורות, ורק אז מדפיסות עוד. וסופרים חכמים משאירים בעמוד הראשון קוד QR שמוביל לדף אונליין שעדיין אפשר לשנות: זה ה-remote config שלך."),
  sections: [
    sec("Why there's no rollback on mobile", "למה אין rollback במובייל",
      `<p>Take one change and ship it twice, once in a backend service and once in an app. The table compares what happens to it. The row to stop at is the third:</p>
<table><tr><th></th><th>Backend service</th><th>Mobile app</th></tr>
<tr><td>Who installs it</td><td>You, on your servers</td><td>Each user, whenever they (or auto-update) decide</td></tr>
<tr><td>Gatekeeper</td><td>Your CI</td><td>Apple and Google review</td></tr>
<tr><td>Rollback</td><td>Minutes</td><td><strong>Impossible.</strong> You can only ship a newer version</td></tr>
<tr><td>Versions in production</td><td>1-2</td><td>Dozens, for years</td></tr></table>
<p>The user installs the app, so the user decides when to update, and nobody can take a version off their phone. So dozens of versions are alive at the same time, and your backend talks to all of them.</p>
<p>General release practices still apply (small merges to trunk, building once and promoting that build; see <a href="#/lesson/release-engineering">release engineering</a>). Mobile adds a schedule on top. Most teams run a <strong>release train</strong>: every week or two they cut a release branch, stabilise it for a few days, submit it, and release it gradually. A feature that misses the train waits for the next one. That keeps the dates predictable for QA, marketing and the backend.</p>
<blockquote>💡 Real world: in a typical large app 5-10% of active users are still on versions older than six months. Every backend change must keep working for them (see <a href="#/lesson/backward-compat-deep">backward compatibility</a>).</blockquote>
<p>The train leaves only with a signed build. So what is being signed, and by whom?</p>`,
      `<p>קח שינוי אחד ושחרר אותו פעמיים, פעם בשירות backend ופעם באפליקציה. הטבלה משווה מה קורה לו. השורה שכדאי לעצור בה היא השלישית:</p>
<table><tr><th></th><th>שירות backend</th><th>אפליקציית מובייל</th></tr>
<tr><td>מי מתקין</td><td>אתה, על השרתים שלך</td><td>כל משתמש, מתי שהוא (או העדכון האוטומטי) מחליט</td></tr>
<tr><td>שומר הסף</td><td>ה-CI שלך</td><td>ה-review של Apple ושל Google</td></tr>
<tr><td>Rollback</td><td>דקות</td><td><strong>בלתי אפשרי.</strong> אפשר רק לשחרר גרסה חדשה יותר</td></tr>
<tr><td>גרסאות בפרודקשן</td><td>1-2</td><td>עשרות, במשך שנים</td></tr></table>
<p>המשתמש הוא שמתקין את האפליקציה, ולכן הוא מחליט מתי לעדכן, ואף אחד לא יכול להוריד לו גרסה מהטלפון. לכן עשרות גרסאות חיות באותו זמן, וה-backend שלך מדבר עם כולן.</p>
<p>הפרקטיקות הכלליות של release עדיין תקפות (merges קטנים ל-trunk, ו-build אחד שמקדמים בין הסביבות, ראה את השיעור על <a href="#/lesson/release-engineering">release engineering</a>). מובייל מוסיף מעליהן לוח זמנים. רוב הצוותים עובדים עם <strong>release train</strong>: כל שבוע או שבועיים חותכים release branch, מייצבים כמה ימים, מגישים, ומשחררים בהדרגה. פיצ'ר שפספס את הרכבת מחכה לבאה. כך התאריכים צפויים ל-QA, לשיווק ול-backend.</p>
<blockquote>💡 מהשטח: באפליקציה גדולה טיפוסית, בין 5% ל-10% מהמשתמשים הפעילים עדיין על גרסאות בנות יותר מחצי שנה. כל שינוי ב-backend חייב להמשיך לעבוד בשבילם (ראה את השיעור על <a href="#/lesson/backward-compat-deep">תאימות לאחור</a>).</blockquote>
<p>הרכבת יוצאת רק עם build חתום. אז מה חותמים, ומי חותם?</p>`),
    sec("Signing: proving who may publish this app", "חתימה: להוכיח מי רשאי לפרסם את האפליקציה",
      `<p>A phone installs an update only if it can prove that it comes from the same publisher. The signature is the proof, and each platform arranges its keys differently.</p>
<p>On <strong>iOS</strong> three pieces must match. The <em>certificate</em> is your private key with Apple's signature on it, for Development or for Distribution. The <em>App ID</em> names the app and lists its capabilities, such as push, Associated Domains and Sign in with Apple. The <em>provisioning profile</em> ties the two together and says where the app may run: development devices, a fixed list (ad hoc), or the App Store. Distribution certificates expire after a year, and so do profiles. "It builds on my Mac but not in CI" is almost always a missing certificate, or a profile that doesn't know about a capability you've just added.</p>
<p>On <strong>Android</strong> there are two keys. New apps must use <strong>Play App Signing</strong> and ship as <code>.aab</code> bundles. You sign what you upload with your <em>upload key</em>. Google holds the <em>app signing key</em>, and signs with it what the users download. If you lose the upload key, Google can reset it. In the old model you held the only key, and losing it meant that you could never update the app again.</p>
<blockquote>⚠️ Production tip: keep signing material off laptops. Store it in a secrets manager or in an encrypted repo (fastlane <code>match</code>), and give CI read-only access. Use an App Store Connect API key instead of a person's Apple ID with 2FA. Put the certificate expiry dates into the same alerts as your TLS certificates.</blockquote>
<p>With the keys in place, a machine can do the rest.</p>`,
      `<p>טלפון מתקין עדכון רק אם אפשר להוכיח שהוא מגיע מאותו מפרסם. החתימה היא ההוכחה, וכל פלטפורמה מסדרת את המפתחות שלה אחרת.</p>
<p>ב-<strong>iOS</strong> שלושה חלקים צריכים להתאים. ה<em>תעודה</em> היא המפתח הפרטי שלך עם חתימה של Apple, מסוג Development או Distribution. ה-<em>App ID</em> נותן שם לאפליקציה ומפרט את היכולות שלה, כמו push, Associated Domains ו-Sign in with Apple. ה-<em>provisioning profile</em> קושר ביניהם ואומר איפה מותר לאפליקציה לרוץ: מכשירי פיתוח, רשימה קבועה (ad hoc) או ה-App Store. תעודות Distribution פגות אחרי שנה, וגם ה-profiles. "זה נבנה אצלי ב-Mac אבל לא ב-CI" זו כמעט תמיד תעודה חסרה, או profile שלא מכיר יכולת שהוספת עכשיו.</p>
<p>ב-<strong>Android</strong> יש שני מפתחות. אפליקציות חדשות חייבות להשתמש ב-<strong>Play App Signing</strong> ונשלחות כ-bundle מסוג <code>.aab</code>. את מה שאתה מעלה אתה חותם ב-<em>upload key</em>. Google מחזיקה את <em>מפתח החתימה של האפליקציה</em>, וחותמת בו את מה שהמשתמשים מורידים. אם איבדת את ה-upload key, Google יכולה לאפס אותו. במודל הישן המפתח היחיד היה אצלך, ומי שאיבד אותו לא יכול היה לעדכן את האפליקציה יותר לעולם.</p>
<blockquote>⚠️ טיפ לפרודקשן: אל תשאיר חומרי חתימה במחשבים ניידים. שמור אותם במנהל סודות או ב-repo מוצפן (<code>match</code> של fastlane), ותן ל-CI גישת קריאה בלבד. השתמש ב-API key של App Store Connect במקום ב-Apple ID של אדם עם 2FA. הכנס את תאריכי התפוגה של התעודות לאותן התראות של תעודות ה-TLS.</blockquote>
<p>כשהמפתחות במקום הנכון, מכונה יכולה לעשות את השאר.</p>`),
    sec("The pipeline: macOS runners, fastlane, build numbers", "ה-pipeline: מכונות macOS, fastlane ומספרי build",
      `<p>iOS builds need macOS and Xcode, so your CI needs macOS runners (GitHub Actions, Bitrise, Xcode Cloud, CircleCI). They're slower than Linux runners and cost several times more per minute. So cache the dependencies (SwiftPM, CocoaPods, Gradle), and run on Linux whatever doesn't need a Mac: Android, KMP and JS logic.</p>
<p>The common tool for both stores is <strong>fastlane</strong>. You describe each way to ship as a "lane". In the file below, find where the signing material comes from and where the build number comes from:</p>
${FASTLANE}
<p>In the iOS lane <code>match</code> brings the certificates from the encrypted repo in read-only mode, so nothing depends on somebody's laptop. The Android lane signs with the upload key only, because Google adds the real signature later.</p>
<p>The build number comes from the CI run, because every release has <strong>two numbers</strong>. The marketing version is what users see (<code>CFBundleShortVersionString</code> / <code>versionName</code>, for example 8.4.0). The build number must always go up (<code>CFBundleVersion</code> / <code>versionCode</code>, an integer on Android). Set by hand, two branches will one day pick the same number, and the upload fails.</p>
<blockquote>💡 Real world: every spring Apple requires new uploads to be built with a recent Xcode and SDK, and every year Google Play raises the minimum target API level (the deadline is August 31). Put both in the team calendar. Missing them blocks your next release, hotfixes included.</blockquote>
<p>Now the build is in the hands of the stores, and for the first time in the process you aren't the one who decides.</p>`,
      `<p>build של iOS צריך macOS ו-Xcode, ולכן ה-CI שלך צריך מכונות macOS (GitHub Actions, Bitrise, Xcode Cloud או CircleCI). הן איטיות יותר ממכונות Linux ועולות פי כמה לדקה. לכן שומרים cache של התלויות (SwiftPM, CocoaPods, Gradle), ומריצים על Linux כל מה שלא צריך Mac: את Android, את KMP ואת הלוגיקה של JS.</p>
<p>הכלי הנפוץ לשתי החנויות הוא <strong>fastlane</strong>. מתארים בו כל דרך לשחרר בתור "lane". בקובץ הבא, מצא מאיפה מגיעים חומרי החתימה ומאיפה מגיע מספר ה-build:</p>
${FASTLANE}
<p>ב-lane של iOS, הפקודה <code>match</code> מביאה את התעודות מה-repo המוצפן במצב קריאה בלבד, ולכן שום דבר לא תלוי במחשב של מישהו. ה-lane של Android חותם רק ב-upload key, כי Google מוסיפה את החתימה האמיתית אחר כך.</p>
<p>מספר ה-build מגיע מהריצה של ה-CI, כי לכל גרסה יש <strong>שני מספרים</strong>. גרסת השיווק היא מה שהמשתמשים רואים (<code>CFBundleShortVersionString</code> או <code>versionName</code>, למשל 8.4.0). מספר ה-build חייב תמיד לעלות (<code>CFBundleVersion</code> או <code>versionCode</code>, מספר שלם ב-Android). אם אנשים קובעים אותו ידנית, במוקדם או במאוחר שני branches יבחרו את אותו מספר, וההעלאה תיכשל.</p>
<blockquote>💡 מהשטח: בכל אביב Apple דורשת שהעלאות חדשות ייבנו עם Xcode ו-SDK עדכניים, ובכל שנה Google Play מעלה את רמת ה-target API המינימלית (המועד הוא 31 באוגוסט). הכנס את שניהם ליומן של הצוות. פספוס חוסם את הגרסה הבאה, כולל hotfixes.</blockquote>
<p>עכשיו ה-build בידיים של החנויות, ובפעם הראשונה בתהליך אתה לא זה שמחליט.</p>`),
    sec("Testers first, then a review you don't control", "קודם בודקים, ואז review שלא בשליטתך",
      `<p>Before the public gets the app, it passes through testers and a review by the store. The numbers here matter when you plan dates:</p>
<table><tr><th></th><th>Apple</th><th>Google Play</th></tr>
<tr><td>Internal testing</td><td>TestFlight internal: up to 100 team members, no review</td><td>Internal track: up to 100 testers, available in minutes</td></tr>
<tr><td>Wider beta</td><td>TestFlight external: up to 10,000 testers by email or public link; the first build of a version goes through beta review. Builds expire after 90 days</td><td>Closed and open tracks. New personal developer accounts must run a closed test with at least 12 testers for 14 days before production</td></tr>
<tr><td>Review time</td><td>Usually within 24-48 hours; rejections cite a guideline number</td><td>Usually hours to a few days; can take longer for new apps or sensitive permissions</td></tr>
<tr><td>Emergency</td><td>Expedited review request for a critical bug fix</td><td>No formal expedite; updates are usually fast</td></tr></table>
<p>Notice the row about new personal accounts: a first app on Google Play needs two weeks of testing before it can go public.</p>
<p>Treat the review as a <strong>non-deterministic step</strong> of the pipeline. Usually it's a day, sometimes a rejection. So submit early in the week, never plan a marketing launch for the day of the submission, and choose "manual release after approval". Then being approved and being released are two separate decisions, and the second is yours.</p>
<blockquote>⚠️ Production tip: the most common rejections are a crash during the review, a login that the reviewer can't pass (give a demo account in the review notes), missing privacy details, and payments for digital goods outside the store's billing.</blockquote>
<p>The version is approved. Releasing it to everyone at once would be the mistake from the opening. What's the alternative?</p>`,
      `<p>לפני שהציבור מקבל את האפליקציה, היא עוברת דרך בודקים ודרך review של החנות. המספרים כאן חשובים כשמתכננים תאריכים:</p>
<table><tr><th></th><th>Apple</th><th>Google Play</th></tr>
<tr><td>בדיקות פנימיות</td><td>TestFlight פנימי: עד 100 אנשי צוות, בלי review</td><td>Internal track: עד 100 בודקים, זמין תוך דקות</td></tr>
<tr><td>בטא רחבה</td><td>TestFlight חיצוני: עד 10,000 בודקים במייל או בקישור ציבורי. ה-build הראשון של כל גרסה עובר beta review, ו-builds פגים אחרי 90 יום</td><td>מסלולי closed ו-open. חשבונות מפתח פרטיים חדשים חייבים להריץ closed test עם לפחות 12 בודקים במשך 14 יום לפני production</td></tr>
<tr><td>זמן review</td><td>בדרך כלל בין 24 ל-48 שעות, ודחייה מציינת מספר של guideline</td><td>בדרך כלל שעות עד כמה ימים, ויכול לקחת יותר לאפליקציות חדשות או להרשאות רגישות</td></tr>
<tr><td>חירום</td><td>בקשת expedited review לתיקון באג קריטי</td><td>אין מסלול מזורז רשמי, ועדכונים בדרך כלל מהירים</td></tr></table>
<p>שים לב לשורה על חשבונות פרטיים חדשים: אפליקציה ראשונה ב-Google Play צריכה שבועיים של בדיקות לפני שהיא יכולה לצאת לציבור.</p>
<p>התייחס ל-review כאל <strong>שלב לא דטרמיניסטי</strong> ב-pipeline. בדרך כלל זה יום, ולפעמים זו דחייה. לכן מגישים בתחילת השבוע, אף פעם לא קובעים השקה שיווקית ליום ההגשה, ובוחרים "שחרור ידני אחרי אישור". כך האישור והשחרור הם שתי החלטות נפרדות, והשנייה היא שלך.</p>
<blockquote>⚠️ טיפ לפרודקשן: הדחיות הנפוצות הן crash בזמן ה-review, התחברות שהבודק לא מצליח לעבור (תן חשבון דמו בהערות ל-review), פרטי פרטיות חסרים, ותשלום על מוצרים דיגיטליים מחוץ למערכת החיוב של החנות.</blockquote>
<p>הגרסה אושרה. לשחרר אותה לכולם בבת אחת תהיה הטעות מתחילת השיעור. מה החלופה?</p>`),
    sec("1% first: the only brake you have", "קודם 1%: הבלם היחיד שיש לך",
      `<p>You can't take a version back, but you can release it to a growing share of the users, so that few people have it when you discover the problem.</p>
<p>In an <strong>Apple phased release</strong> the steps are fixed. Over 7 days the update reaches <strong>1%, 2%, 5%, 10%, 20%, 50%, 100%</strong> of the users who have automatic updates on. You can pause it, for up to 30 days in total, or release it to everyone at once. Anyone can still update by hand from the App Store, and new installs always get the latest version.</p>
<p>In a <strong>Google Play staged rollout</strong> you choose the percentage (1%, 5%, 20%…) and raise it when you like. You can also <strong>halt</strong> it. New users stop getting the version, and those who already have it keep it.</p>
<p>A slow rollout helps only if somebody looks before each step. So make every step a gate that is decided by data and not by the calendar:</p>
<pre>day 1  1%   crash-free users ≥ 99.5%?  ANR/startup no worse than previous?  key funnel OK?
day 2  2%   ... same checks, now with enough sessions per OS version
day 4  10%  ... look per OS version and per device model, not only the total
any step:   red → pause/halt → flag off / hotfix</pre>
<p>The question is always "worse than the previous version?", and it's asked per OS version and per device. The last line is for a bad morning: stop, switch the feature off, and only then fix.</p>
<blockquote>💡 Real world: 1% of an app with a million users is ~10,000 users a day. That's enough to see a crash that hits everyone, and not enough for one that hits only Android 12 on one phone brand. This is why the per-segment view matters more than the total.</blockquote>
<p>The brake protects the 99% who don't have the version yet. What about the 1% who do?</p>`,
      `<p>אי אפשר לקחת גרסה בחזרה, אבל אפשר לשחרר אותה לחלק הולך וגדל מהמשתמשים, כך שהיא תהיה אצל מעט אנשים כשמגלים את הבעיה.</p>
<p>ב-<strong>phased release של Apple</strong> השלבים קבועים. במשך 7 ימים העדכון מגיע ל-<strong>1%, 2%, 5%, 10%, 20%, 50%, 100%</strong> מהמשתמשים שהעדכון האוטומטי אצלם פעיל. אפשר להשהות אותו, עד 30 יום בסך הכול, או לשחרר לכולם בבת אחת. כל אחד עדיין יכול לעדכן ידנית מה-App Store, והתקנות חדשות תמיד מקבלות את הגרסה האחרונה.</p>
<p>ב-<strong>staged rollout של Google Play</strong> אתה בוחר את האחוז (1%, 5%, 20% וכן הלאה) ומעלה אותו מתי שתרצה. אפשר גם לעשות לו <strong>halt</strong>. משתמשים חדשים מפסיקים לקבל את הגרסה, ומי שכבר קיבל נשאר איתה.</p>
<p>שחרור איטי עוזר רק אם מישהו מסתכל לפני כל שלב. לכן הופכים כל שלב ל-gate, שמחליטים עליו לפי נתונים ולא לפי היומן:</p>
<pre>day 1  1%   crash-free users ≥ 99.5%?  ANR/startup no worse than previous?  key funnel OK?
day 2  2%   ... same checks, now with enough sessions per OS version
day 4  10%  ... look per OS version and per device model, not only the total
any step:   red → pause/halt → flag off / hotfix</pre>
<p>השאלה היא תמיד "גרוע יותר מהגרסה הקודמת?", ושואלים אותה לכל גרסת מערכת הפעלה ולכל דגם מכשיר. השורה האחרונה היא התוכנית לבוקר רע: קודם עוצרים, אחר כך מכבים את הפיצ'ר, ורק אז מתקנים.</p>
<blockquote>💡 מהשטח: 1% מאפליקציה עם מיליון משתמשים הוא בערך 10,000 משתמשים ביום. זה מספיק כדי לראות crash שפוגע בכולם, ולא מספיק בשביל crash שפוגע רק ב-Android 12 על מותג טלפון אחד. לכן התצוגה לפי פלח חשובה יותר מהסך הכול.</blockquote>
<p>הבלם מגן על ה-99% שעוד לא קיבלו את הגרסה. ומה עם ה-1% שכן?</p>`),
    sec("The undo button ships inside the app", "כפתור ה-undo נשלח בתוך האפליקציה",
      `<p>For them the only code that can help is code that's already on the phone. So you build the undo button <strong>into the binary</strong>, before you need it. There are four kinds:</p>
<ul><li><strong>Feature flags</strong> (see <a href="#/lesson/arch-feature-flags">feature flags</a>): ship the code switched off, turn it on from the server, and target it by app version and OS version.</li>
<li><strong>A kill switch</strong>: a flag whose only job is to turn a feature <em>off</em> fast. The app reads it early, before the risky code runs. Keep the last value on the device, with a safe default in case the config never arrives.</li>
<li><strong>A minimum supported version</strong> in the remote config: the app asks the server at start. Below <code>min_supported</code> it shows a blocking "please update" screen, and below <code>recommended</code> a soft banner. This must exist in version 1, because you can't add it later to apps that are already out there.</li>
<li><strong>OTA updates</strong> (over the air; in React Native with Expo EAS Update, or your own): replace the JS bundle and the assets without a store review. Both stores allow downloaded interpreted code only if it doesn't change the app's main purpose or add features that bypass the review. Native code can never change this way. Microsoft App Center, the home of CodePush, was retired on March 31, 2025.</li></ul>
<p>The first three fit in one small response that the app fetches at start. Read it as the phone that crashes on the cart would:</p>
${MINVER}
<p>This client runs 8.4.0. It's above <code>min_supported</code>, so it isn't blocked. It's below <code>recommended</code>, so it sees a banner. And <code>smart_cart</code> is <code>false</code>, so the code that crashes doesn't run.</p>
<blockquote>⚠️ Production tip: a forced update is a blunt tool. It sends every affected user to the store at once, and people on an old OS may have no version to update to. Use it for security problems and a broken protocol, and a soft prompt for everything else.</blockquote>
<p>So here is Tuesday morning with the preparation done. The gate at 1% went red, and the rollout was paused. The flag turned the new cart off within minutes, also for those who already had the version. The pipeline built a signed 8.4.1 the same day, and you asked for an expedited review.</p>
<p>What to remember: the binary is forever, so the off switch ships inside it. To know that the gate went red you need readable crashes and good numbers, which is the subject of <a href="#/lesson/mobile-crashes-observability-testing">crashes, vitals and testing</a>. For the flags themselves, continue with <a href="#/lesson/feature-flags-operations">operating feature flags</a>.</p>`,
      `<p>בשבילם, הקוד היחיד שיכול לעזור הוא קוד שכבר נמצא בטלפון. לכן בונים את כפתור ה-undo <strong>בתוך הבינארי</strong>, לפני שצריכים אותו. יש ארבעה סוגים:</p>
<ul><li><strong>Feature flags</strong> (ראה את השיעור על <a href="#/lesson/arch-feature-flags">feature flags</a>): משחררים את הקוד כבוי, מדליקים אותו מהשרת, ומכוונים לפי גרסת אפליקציה וגרסת מערכת הפעלה.</li>
<li><strong>Kill switch</strong>: flag שכל תפקידו לכבות פיצ'ר מהר. האפליקציה קוראת אותו מוקדם, לפני שהקוד המסוכן רץ. שמור במכשיר את הערך האחרון, עם ברירת מחדל בטוחה למקרה שה-config לא מגיע.</li>
<li><strong>גרסה מינימלית נתמכת</strong> ב-remote config: האפליקציה שואלת את השרת בהפעלה. מתחת ל-<code>min_supported</code> היא מציגה מסך חוסם של "צריך לעדכן", ומתחת ל-<code>recommended</code> באנר רך. זה חייב להיות כבר בגרסה 1, כי אי אפשר להוסיף את זה אחר כך לאפליקציות שכבר בשטח.</li>
<li><strong>עדכוני OTA</strong> (קיצור של over the air. ב-React Native עם Expo EAS Update, או פתרון משלך): מחליפים את ה-bundle של JS ואת ה-assets בלי review בחנות. שתי החנויות מתירות קוד מפורש שהורד רק אם הוא לא משנה את המטרה העיקרית של האפליקציה ולא מוסיף פיצ'רים שעוקפים את ה-review. קוד נייטיב לעולם לא משתנה בדרך הזו. Microsoft App Center, הבית של CodePush, נסגר ב-31 במרץ 2025.</li></ul>
<p>שלושת הראשונים נכנסים בתשובה קטנה אחת שהאפליקציה מביאה בהפעלה. קרא אותה כמו הטלפון שקורס בעגלה:</p>
${MINVER}
<p>הלקוח הזה מריץ 8.4.0. הוא מעל <code>min_supported</code>, אז הוא לא נחסם. הוא מתחת ל-<code>recommended</code>, אז הוא רואה באנר. ו-<code>smart_cart</code> הוא <code>false</code>, אז הקוד שקורס לא רץ.</p>
<blockquote>⚠️ טיפ לפרודקשן: עדכון כפוי הוא כלי גס. הוא שולח את כל המשתמשים שנפגעו לחנות בבת אחת, ולמי שנמצא על מערכת הפעלה ישנה אולי אין בכלל גרסה לעדכן אליה. השתמש בו לבעיות אבטחה ולפרוטוקול שבור, ובבקשה רכה לכל השאר.</blockquote>
<p>אז כך נראה יום שלישי בבוקר כשההכנות נעשו. ה-gate ב-1% נהיה אדום, וה-rollout הושהה. ה-flag כיבה את העגלה החדשה תוך דקות, גם אצל מי שכבר קיבל את הגרסה. ה-pipeline בנה באותו יום 8.4.1 חתומה, וביקשת expedited review.</p>
<p>מה לזכור: הבינארי הוא לנצח, אז מתג הכיבוי נשלח בתוכו. כדי לדעת שה-gate נהיה אדום צריך crashes קריאים ומספרים טובים, ועל זה השיעור על <a href="#/lesson/mobile-crashes-observability-testing">crashes, vitals ובדיקות</a>. על ה-flags עצמם, המשך לשיעור על <a href="#/lesson/feature-flags-operations">תפעול של feature flags</a>.</p>`)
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
G("Provisioning profile", "mobile-release-engineering", "Apple file that ties an app ID, a signing certificate and (for development) a list of devices together, and says where the signed app may run.", "קובץ של Apple שקושר App ID ותעודת חתימה, ובפיתוח גם רשימת מכשירים, ואומר איפה האפליקציה החתומה רשאית לרוץ.");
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
          "מתכננים API למובייל לפי שלוש עובדות: לקוחות ששחררת חיים שנים, כל round trip בסלולר עולה בין 50 ל-300 ms, וגם סוללה, והרשת נעלמת במעליות. לכן משנים API רק בתוספות, נותנים לכל מסך קריאה אחת (הרבה פעמים דרך BFF), מחזיקים מסד נתונים מקומי כמקור האמת של האפליקציה, שולחים כתיבות דרך outbox עם idempotency keys, עושים retry עם backoff ו-jitter, ומחליטים מראש מי מנצח בקונפליקט."),
  intro: b(`<p>A user is on the train, adds an item to the cart, and enters a tunnel. The app spins for thirty seconds and shows an error. They tap again when the signal returns, and now there are two items in the cart. The next day the backend team renames one field in the API, all their tests pass, and support gets a wave of complaints from people whose app is a year old.</p>
<p>Your API was designed for a client that's always connected and always up to date, and a phone is neither.</p>
<p>By the end you'll be able to change an API without breaking old apps, make a screen fast on a bad connection, and design an app that keeps working in the tunnel and settles things with the server afterwards.</p>`,
    `<p>משתמש נוסע ברכבת, מוסיף פריט לעגלה ונכנס למנהרה. האפליקציה מסתובבת חצי דקה ומציגה שגיאה. כשהקליטה חוזרת הוא לוחץ שוב, ועכשיו יש בעגלה שני פריטים. למחרת צוות ה-backend משנה שם של שדה אחד ב-API, כל ה-tests שלהם עוברים, והתמיכה מקבלת גל של תלונות מאנשים שהאפליקציה שלהם בת שנה.</p>
<p>ה-API שלך תוכנן ללקוח שתמיד מחובר ותמיד מעודכן, וטלפון הוא לא זה ולא זה.</p>
<p>בסוף השיעור תדע לשנות API בלי לשבור אפליקציות ישנות, להפוך מסך למהיר גם בחיבור גרוע, ולתכנן אפליקציה שממשיכה לעבוד במנהרה ומסדרת את העניינים עם השרת אחר כך.</p>`),
  analogy: b("A field reporter with a notebook. They can't phone the editor for every word, so they write everything in the notebook first, and when there's signal they send one bundle of stories, each numbered so the editor never prints the same one twice. If the editor changed a story meanwhile, there's a rule for whose version is printed. And the editor knows some reporters still use last year's notebook format, so the newsroom keeps accepting it.",
             "כתב שטח עם מחברת. הוא לא יכול להתקשר לעורך על כל מילה, אז הוא כותב הכול קודם במחברת, וכשיש קליטה הוא שולח חבילה אחת של כתבות, כל אחת עם מספר כדי שהעורך לעולם לא ידפיס אותה פעמיים. אם העורך שינה כתבה בינתיים, יש כלל של מי הגרסה שמודפסת. והעורך יודע שחלק מהכתבים עדיין עובדים בפורמט של המחברת מהשנה שעברה, אז המערכת ממשיכה לקבל אותו."),
  sections: [
    sec("The renamed field: a client you can't update", "השדה ששינה שם: לקוח שאי אפשר לעדכן",
      `<p>Start with the second day. A web frontend is deployed together with its API, so you change both and nobody notices. A mobile app from 18 months ago is still calling you today, and it still believes in every field as it was then. Four habits let you move forward without breaking it:</p>
<ul><li><strong>Only add.</strong> New optional fields are fine. Don't rename, don't remove, and don't change a type or a meaning. The client has a part in this too: an enum value it doesn't know must not crash it, so it needs an "unknown" case from version 1.</li>
<li><strong>When you really must break something, add a version.</strong> Put the new behaviour in <code>/v2/orders</code>, and keep the old endpoint until the version dashboard shows that the old clients are gone or below <code>min_supported</code>. The patterns are in <a href="#/lesson/backward-compat-deep">backward compatibility</a>.</li>
<li><strong>Send the app version with every request</strong>, in <code>User-Agent: AcmeShop/8.4.0 (iOS 18.5; iPhone15,2)</code> or in an <code>X-App-Version</code> header. The dashboard is built from it.</li>
<li><strong>Put a BFF in front</strong> (backend for frontend): a thin service only for the mobile app. It shapes a response for each screen, hides changes in the services behind it, and gives you one place to adapt answers for old versions.</li></ul>
<blockquote>💡 Real world: in server-driven UI the server sends a description of the screen and the app renders components it knows. Big apps change a layout this way without a release, but now they must track which components each version knows.</blockquote>
<p>The BFF helps with something else as well. It can answer a whole screen in one call, and on a phone the number of calls matters more than you'd expect.</p>`,
      `<p>נתחיל מהיום השני. frontend של web עולה יחד עם ה-API שלו, אז משנים את שניהם ואף אחד לא מרגיש. אפליקציית מובייל מלפני 18 חודשים עדיין קוראת לך היום, ועדיין מאמינה בכל שדה כמו שהיה אז. ארבעה הרגלים מאפשרים להתקדם בלי לשבור אותה:</p>
<ul><li><strong>רק מוסיפים.</strong> שדות אופציונליים חדשים הם בסדר. לא משנים שם, לא מסירים, ולא משנים type או משמעות. גם ללקוח יש חלק בזה: ערך enum שהוא לא מכיר לא אמור להפיל אותו, ולכן הוא צריך מקרה של unknown כבר מגרסה 1.</li>
<li><strong>כשבאמת חייבים לשבור משהו, מוסיפים גרסה.</strong> שמים את ההתנהגות החדשה ב-<code>/v2/orders</code>, ומשאירים את ה-endpoint הישן עד שדשבורד הגרסאות מראה שהלקוחות הישנים נעלמו או ירדו מתחת ל-<code>min_supported</code>. הדפוסים נמצאים בשיעור על <a href="#/lesson/backward-compat-deep">תאימות לאחור</a>.</li>
<li><strong>שולחים את גרסת האפליקציה בכל בקשה</strong>, בתוך <code>User-Agent: AcmeShop/8.4.0 (iOS 18.5; iPhone15,2)</code> או ב-header בשם <code>X-App-Version</code>. הדשבורד נבנה מזה.</li>
<li><strong>שמים BFF מלפנים</strong> (backend for frontend): שירות דק רק בשביל אפליקציית המובייל. הוא מעצב תשובה לכל מסך, מסתיר שינויים בשירותים שמאחוריו, ונותן מקום אחד להתאים בו תשובות לגרסאות ישנות.</li></ul>
<blockquote>💡 מהשטח: ב-server-driven UI השרת שולח תיאור של המסך, והאפליקציה מציירת רכיבים שהיא מכירה. ככה אפליקציות גדולות משנות פריסה בלי שחרור, אבל עכשיו הן חייבות לעקוב אילו רכיבים כל גרסה מכירה.</blockquote>
<p>ה-BFF עוזר גם בדבר אחר. הוא יכול לענות על מסך שלם בקריאה אחת, ובטלפון מספר הקריאות חשוב יותר ממה שנדמה.</p>`),
    sec("Ten calls for one screen: the radio is the bottleneck", "עשר קריאות למסך אחד: הרדיו הוא צוואר הבקבוק",
      `<p>On 4G/5G a round trip to the server typically takes 50-100 ms with a good signal, and 300 ms or more without one. Waking the radio from idle adds a few hundred ms. Do the sum for a screen that makes ten calls one after the other: up to a second on a good day, and three on a bad one, even if the server answers instantly. Every wake-up also costs battery.</p>
<p>So talk less. In order of impact:</p>
<ul><li><strong>Fewer round trips.</strong> One call per screen (BFF or GraphQL), parallel requests instead of a chain, and HTTP/2 or HTTP/3 to reuse one connection. QUIC, the transport under HTTP/3, also survives the switch from Wi-Fi to cellular.</li>
<li><strong>Smaller answers.</strong> Send only the fields the screen needs, compress with gzip or Brotli (JSON often shrinks by 70-90%), and serve images from a CDN at the size of the screen, not the original upload.</li>
<li><strong>Persisted queries in GraphQL.</strong> The app sends a hash instead of a 4 KB query text, and the server can then allow only queries it knows (see <a href="#/lesson/arch-graphql-production">GraphQL in production</a>).</li>
<li><strong>No second download.</strong> With <code>ETag</code> and <code>If-None-Match</code> the server answers <code>304 Not Modified</code> without a body. With <code>Cache-Control</code> the HTTP client can answer from its cache, without the network at all.</li>
<li><strong>Cursor pagination for feeds</strong> (see <a href="#/lesson/pr-ids-pagination">IDs and pagination</a>). With offsets, items are skipped or shown twice when new ones arrive while the user scrolls.</li>
<li><strong>Batched background chatter.</strong> Send analytics and logs in one compressed request every minute, or when the app goes to the background, and not one request per event.</li></ul>
<p>Now the screen is as fast as the network allows. In the tunnel there's no network, so the answer must already be on the phone.</p>`,
      `<p>ברשת 4G או 5G, סבב לשרת וחזרה לוקח בדרך כלל בין 50 ל-100 ms כשהקליטה טובה, ו-300 ms ויותר כשהיא לא. להעיר את הרדיו ממצב idle מוסיף עוד כמה מאות ms. עשה את החשבון למסך שעושה עשר קריאות אחת אחרי השנייה: עד שנייה ביום טוב ושלוש שניות ביום רע, גם אם השרת עונה מיד. כל התעוררות גם עולה סוללה.</p>
<p>לכן הרווח הגדול הוא לדבר פחות. לפי סדר ההשפעה:</p>
<ul><li><strong>פחות round trips.</strong> קריאה אחת למסך (BFF או GraphQL), בקשות במקביל במקום בשרשרת, ו-HTTP/2 או HTTP/3 כדי להשתמש שוב באותו חיבור. QUIC, שכבת התעבורה של HTTP/3, גם שורד מעבר מ-Wi-Fi לסלולר.</li>
<li><strong>תשובות קטנות יותר.</strong> שולחים רק את השדות שהמסך צריך, דוחסים עם gzip או Brotli (לרוב JSON מתכווץ בין 70% ל-90%), ומגישים תמונות מ-CDN בגודל של המסך, ולא את הקובץ המקורי שהועלה.</li>
<li><strong>Persisted queries ב-GraphQL.</strong> האפליקציה שולחת hash במקום טקסט query של 4 KB, ואז השרת יכול להתיר רק queries שהוא מכיר (ראה את השיעור על <a href="#/lesson/arch-graphql-production">GraphQL בפרודקשן</a>).</li>
<li><strong>לא מורידים פעמיים.</strong> עם <code>ETag</code> ו-<code>If-None-Match</code> השרת עונה <code>304 Not Modified</code> בלי body. עם <code>Cache-Control</code> ה-HTTP client יכול לענות מה-cache שלו, בלי רשת בכלל.</li>
<li><strong>Cursor pagination ל-feeds</strong> (ראה את השיעור על <a href="#/lesson/pr-ids-pagination">מזהים ו-pagination</a>). עם offsets, פריטים נעלמים או מופיעים פעמיים כשפריטים חדשים מגיעים בזמן שהמשתמש גולל.</li>
<li><strong>מאגדים את הרעש ברקע.</strong> שולחים analytics ולוגים בבקשה דחוסה אחת כל דקה, או כשהאפליקציה יוצאת לרקע, ולא בקשה לכל אירוע.</li></ul>
<p>עכשיו המסך מהיר ככל שהרשת מאפשרת. במנהרה אין רשת, ולכן התשובה חייבת כבר להיות בטלפון.</p>`),
    sec("Working in the tunnel: local database and outbox", "לעבוד בתוך המנהרה: מסד נתונים מקומי ו-outbox",
      `<p>This is the idea of offline-first: the UI <strong>reads only from a local database</strong> and never directly from the network. On Android that's usually SQLite through Room, on iOS Core Data or SwiftData, and in Flutter SQLite or Drift. A sync layer works behind it, filling the database from the server and sending local changes up. The screen always has something to show.</p>
<p>For writes you need a list of things that the user did and the server doesn't know yet, called an <strong>outbox</strong>. Here is such a table, and the request that is sent for each row. Follow the <code>id</code> from the table to the header:</p>
${OUTBOX}
<p>On our train, the tap creates one row, with one id. The request goes out, the server adds the item, and the answer is lost in the tunnel. The app tries again <em>with the same id</em>, and the server recognises it and returns the stored result. There's one item in the cart. Four rules keep it that way:</p>
<ul><li><strong>The row is written in the same local transaction</strong> as the optimistic change on the screen, so you never have one without the other. A worker sends the rows in order.</li>
<li><strong>The key is created on the device, once</strong>, when the user acts. A key created at sending time would be new on every attempt, and the server couldn't recognise a repeat (see <a href="#/lesson/pr-idempotency">idempotency</a>).</li>
<li><strong>The sender is a system job</strong>, WorkManager or a BGTaskScheduler task, with a "network connected" condition, plus an attempt when the app opens. It survives process death, and so does an outbox in the database.</li>
<li><strong>Changes come down with a cursor.</strong> Ask for "everything since X" (<code>GET /v1/sync?since=c_8812</code>) instead of downloading lists again. A deleted item must arrive as a small "this was deleted" record, a tombstone, or the phone will keep showing it.</li></ul>
<p>The web version of the same idea, with service workers and IndexedDB, is in <a href="#/lesson/pwa-offline-sync-updates">PWA offline and sync</a>.</p>
<p>Look again at the last line of the sample. <code>409 / 412</code> means that while you were in the tunnel, somebody else changed the same thing.</p>`,
      `<p>זה הרעיון של offline-first: ה-UI <strong>קורא רק ממסד נתונים מקומי</strong>, ואף פעם לא ישירות מהרשת. ב-Android זה בדרך כלל SQLite דרך Room, ב-iOS זה Core Data או SwiftData, וב-Flutter זה SQLite או Drift. מאחוריו עובדת שכבת sync, שממלאת את מסד הנתונים מהשרת ושולחת למעלה שינויים מקומיים. למסך תמיד יש מה להציג.</p>
<p>בשביל כתיבות צריך רשימה של דברים שהמשתמש עשה והשרת עוד לא יודע עליהם, ולרשימה הזאת קוראים <strong>outbox</strong>. זו טבלה כזאת, והבקשה שנשלחת עבור כל שורה בה. עקוב אחרי ה-<code>id</code> מהטבלה אל ה-header:</p>
${OUTBOX}
<p>ברכבת שלנו, הלחיצה יוצרת שורה אחת, עם מזהה אחד. הבקשה יוצאת, השרת מוסיף את הפריט, והתשובה הולכת לאיבוד במנהרה. האפליקציה מנסה שוב <em>עם אותו מזהה</em>, והשרת מזהה אותו ומחזיר את התוצאה השמורה. בעגלה יש פריט אחד. ארבעה כללים שומרים על זה:</p>
<ul><li><strong>השורה נכתבת באותה טרנזקציה מקומית</strong> של השינוי האופטימי על המסך, כך שאף פעם אין אחד בלי השני. worker שולח את השורות לפי הסדר.</li>
<li><strong>המפתח נוצר במכשיר, פעם אחת</strong>, ברגע שהמשתמש פעל. מפתח שנוצר בזמן השליחה היה חדש בכל ניסיון, והשרת לא היה מזהה חזרה (ראה את השיעור על <a href="#/lesson/pr-idempotency">idempotency</a>).</li>
<li><strong>השולח הוא job של המערכת</strong>, WorkManager או task של BGTaskScheduler, עם תנאי של "יש רשת", ועוד ניסיון כשהאפליקציה נפתחת. הוא שורד process death, וגם outbox שנמצא במסד הנתונים שורד.</li>
<li><strong>שינויים יורדים עם cursor.</strong> מבקשים "הכול מאז X" (<code>GET /v1/sync?since=c_8812</code>) במקום להוריד רשימות מחדש. פריט שנמחק חייב להגיע כרשומה קטנה של "זה נמחק", שנקראת tombstone, אחרת הטלפון ימשיך להציג אותו.</li></ul>
<p>הגרסה של אותו רעיון ב-web, עם service workers ו-IndexedDB, נמצאת בשיעור על <a href="#/lesson/pwa-offline-sync-updates">PWA, offline וסנכרון</a>.</p>
<p>הסתכל שוב על השורה האחרונה בדוגמה. <code>409 / 412</code> אומר שבזמן שהיית במנהרה, מישהו אחר שינה את אותו דבר.</p>`),
    sec("Two edits, one note: conflicts and polite retries", "שתי עריכות, פתק אחד: קונפליקטים ו-retries מנומסים",
      `<p>That somebody is often the same person, who edited the note earlier on the tablet at home. There's no general right answer, so choose a rule for each type of data <strong>before</strong> it happens:</p>
<table><tr><th>Rule</th><th>How</th><th>Good for</th></tr>
<tr><td>Server wins</td><td>The write carries <code>If-Match: "v17"</code>; on 412 the app drops its change, reloads and tells the user</td><td>Prices, stock, anything the business owns</td></tr>
<tr><td>Last write wins</td><td>Compare a timestamp or version; the later one replaces</td><td>Settings, profile fields. Use server time, because phone clocks are wrong</td></tr>
<tr><td>Merge per field</td><td>Only fields that both sides changed are a conflict</td><td>Forms with independent fields</td></tr>
<tr><td>Operations / CRDT</td><td>Send "add item", "+1", not the whole object; they combine in any order</td><td>Carts, counters, collaborative text</td></tr></table>
<p>Read the last column as a question: what would the user lose if we got it wrong? For a cart, sending the operation "add this item" is better than sending the whole cart, because two additions don't contradict each other.</p>
<p>The other thing that happens after a tunnel is a <strong>retry</strong>. When your backend goes down for a minute, a million phones see it in the same minute, and all of them want to try again. Look at two things in the rule below: the random factor, and the list of answers that are never retried:</p>
<pre>delay = min(cap, base * 2^attempt) * random(0.5 .. 1.0)    # exponential backoff + jitter
base = 1 s, cap = 5 min;  respect Retry-After on 429/503
retry:   timeouts, 5xx, 429, connection errors        (writes only with an idempotency key)
never:   400, 401 (refresh the token first), 403, 404, 409/412 (conflict: resolve)</pre>
<p>Each attempt waits twice as long as the one before it, up to five minutes, and the random part (jitter) spreads the phones over time. The <code>never</code> line holds the errors that another attempt can't fix. A <code>400</code> stays a <code>400</code>. A <code>401</code> needs a new token first, and a conflict needs a decision.</p>
<blockquote>⚠️ Production tip: without jitter, an app that retries every 30 s turns a small backend blip into synchronized waves from every phone (see <a href="#/lesson/staff-overload-metastable">retry storms</a>). Add a switch in the remote config that lets the server slow down all the clients during an incident.</blockquote>
<p>The <code>401</code> deserves a closer look, because the token behind it lives on a device you don't control.</p>`,
      `<p>המישהו הזה הוא הרבה פעמים אותו אדם, שערך את הפתק קודם בטאבלט בבית. אין תשובה נכונה אחת לכולם, אז בוחרים כלל לכל סוג נתונים <strong>לפני</strong> שזה קורה:</p>
<table><tr><th>כלל</th><th>איך</th><th>מתאים ל...</th></tr>
<tr><td>השרת מנצח</td><td>הכתיבה נשלחת עם <code>If-Match: "v17"</code>. על 412 האפליקציה מוותרת על השינוי, טוענת מחדש ומודיעה למשתמש</td><td>מחירים, מלאי, כל מה שהעסק הוא הבעלים שלו</td></tr>
<tr><td>הכתיבה האחרונה מנצחת</td><td>משווים זמן או גרסה, והמאוחרת מחליפה</td><td>הגדרות, שדות פרופיל. תשתמש בזמן של השרת, כי השעונים בטלפונים לא מדויקים</td></tr>
<tr><td>מיזוג לפי שדה</td><td>רק שדות ששני הצדדים שינו הם קונפליקט</td><td>טפסים עם שדות בלתי תלויים</td></tr>
<tr><td>פעולות או CRDT</td><td>שולחים "הוסף פריט" או "+1" ולא את כל האובייקט, והן מתחברות בכל סדר</td><td>עגלות, מונים, טקסט שיתופי</td></tr></table>
<p>קרא את העמודה האחרונה כשאלה: מה המשתמש יפסיד אם נטעה? בעגלה, עדיף לשלוח את הפעולה "הוסף את הפריט הזה" ולא את כל העגלה, כי שתי הוספות לא סותרות זו את זו.</p>
<p>הדבר השני שקורה אחרי מנהרה הוא <strong>retry</strong>. כשה-backend שלך נופל לדקה, מיליון טלפונים רואים את זה באותה דקה, וכולם רוצים לנסות שוב. הסתכל על שני דברים בכלל שלמטה: הגורם האקראי, ורשימת התשובות שאף פעם לא מנסים אחריהן שוב:</p>
<pre>delay = min(cap, base * 2^attempt) * random(0.5 .. 1.0)    # exponential backoff + jitter
base = 1 s, cap = 5 min;  respect Retry-After on 429/503
retry:   timeouts, 5xx, 429, connection errors        (writes only with an idempotency key)
never:   400, 401 (refresh the token first), 403, 404, 409/412 (conflict: resolve)</pre>
<p>כל ניסיון מחכה פי שניים מהקודם, עד חמש דקות, והחלק האקראי (jitter) מפזר את הטלפונים על פני זמן. בשורה <code>never</code> נמצאות השגיאות שניסיון נוסף לא יכול לתקן. מי שקיבל <code>400</code> יקבל <code>400</code> גם בפעם הבאה. אחרי <code>401</code> צריך קודם token חדש, וקונפליקט צריך החלטה.</p>
<blockquote>⚠️ טיפ לפרודקשן: בלי jitter, אפליקציה שעושה retry כל 30 שניות הופכת תקלה קטנה ב-backend לגלים מסונכרנים מכל הטלפונים (ראה את השיעור על <a href="#/lesson/staff-overload-metastable">retry storms</a>). הוסף ל-remote config מתג שמאפשר לשרת להאט את כל הלקוחות בזמן תקלה.</blockquote>
<p>ל-<code>401</code> שברשימה הזאת מגיע מבט קרוב יותר, כי ה-token שמאחוריו גר על מכשיר שלא בשליטתך.</p>`),
    sec("Tokens on a device you don't control", "ה-tokens על מכשיר שלא בשליטתך",
      `<p><strong>Where should it live?</strong> Access and refresh tokens go in the <strong>iOS Keychain</strong>, or on Android in storage encrypted with a key from the <strong>Android Keystore</strong>. On iOS choose <code>kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly</code>. With it background sync works while the phone is locked, and the token doesn't move to another device in a backup. Never use <code>UserDefaults</code>, plain <code>SharedPreferences</code> or AsyncStorage for this.</p>
<p>And never ship a server secret or an admin API key inside the app, because anything in the binary can be extracted. The login flow itself, OAuth 2.0 with PKCE in the system browser, is in <a href="#/lesson/pr-auth">authentication</a> and <a href="#/lesson/flow-login-sso">login and SSO</a>.</p>
<p><strong>Who refreshes it?</strong> When the access token expires, five parallel requests get a 401 together. If each of them refreshes, you have a problem. With refresh-token rotation every refresh token works once, so the server sees the second refresh as a stolen token and logs the user out. Use one shared, <em>single-flight</em> refresh: the first 401 starts it, and the others wait and retry with the new token.</p>
<p><strong>Who are we talking to?</strong> TLS already checks the server's certificate against the authorities that the phone trusts. <strong>Certificate pinning</strong> goes further: the app accepts only specific public keys for your API, so a corporate proxy or a fake CA can't read the traffic. It protects, and it carries a risk of its own:</p>
<table><tr><th>For</th><th>Against</th></tr>
<tr><td>Protects against mis-issued certificates and interception on managed or compromised devices; often demanded for banking and health apps</td><td>Rotate the wrong key and every installed app stops working until users update; breaks some corporate networks; doesn't stop an attacker who controls the device</td></tr></table>
<p>If you do pin, pin the public key (SPKI) of your own server or of the intermediate CA. Always include a backup pin, set an expiration date (Android's Network Security Config supports it), and keep a switch in the remote config that turns pinning off.</p>
<p>Let's return to the train. The tap in the tunnel goes into the outbox, the screen shows the item at once, and when the signal is back a system job sends it with the same key. One item. The next day the backend team adds a new field beside the old one instead of renaming it, and the year-old apps don't notice.</p>
<p>What to remember: only add to the API, one call per screen, the local database first, one key per action, and jitter on every retry. For the server's side of the same problem continue with <a href="#/lesson/arch-resilience">resilience patterns</a>. For how it behaves on real phones, see <a href="#/lesson/mobile-crashes-observability-testing">crashes and observability</a>.</p>`,
      `<p><strong>איפה הוא צריך לגור?</strong> access tokens ו-refresh tokens נשמרים ב-<strong>Keychain של iOS</strong>, וב-Android באחסון שמוצפן במפתח מה-<strong>Android Keystore</strong>. ב-iOS בחר <code>kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly</code>. כך סנכרון ברקע עובד גם כשהטלפון נעול, וה-token לא עובר למכשיר אחר בגיבוי. אף פעם לא משתמשים בשביל זה ב-<code>UserDefaults</code>, ב-<code>SharedPreferences</code> רגיל או ב-AsyncStorage.</p>
<p>ואף פעם לא מכניסים לאפליקציה סוד של שרת או API key של אדמין, כי כל מה שבבינארי אפשר לחלץ. זרימת ההתחברות עצמה, OAuth 2.0 עם PKCE בדפדפן המערכת, נמצאת בשיעורים על <a href="#/lesson/pr-auth">אימות</a> ועל <a href="#/lesson/flow-login-sso">login ו-SSO</a>.</p>
<p><strong>מי מרענן אותו?</strong> כשה-access token פג, חמש בקשות מקבילות מקבלות 401 ביחד. אם כל אחת מהן מרעננת, יש בעיה. עם rotation, כל refresh token עובד פעם אחת, ולכן השרת רואה ברענון השני token גנוב ומנתק את המשתמש. השתמש ברענון משותף אחד, <em>single-flight</em>: ה-401 הראשון מתחיל אותו, והשאר מחכים ועושים retry עם ה-token החדש.</p>
<p><strong>עם מי אנחנו מדברים?</strong> TLS כבר בודק את התעודה של השרת מול הגופים שהטלפון סומך עליהם. <strong>Certificate pinning</strong> הולך צעד נוסף: האפליקציה מקבלת רק מפתחות ציבוריים מסוימים ל-API שלך, כך ש-proxy ארגוני או CA מזויף לא יכולים לקרוא את התעבורה. ההגנה אמיתית, וגם הסיכון:</p>
<table><tr><th>בעד</th><th>נגד</th></tr>
<tr><td>מגן מפני תעודות שהונפקו בטעות ומפני יירוט במכשירים מנוהלים או פרוצים. בנקים ואפליקציות בריאות דורשים את זה הרבה פעמים</td><td>אם תחליף את המפתח הלא נכון, כל האפליקציות המותקנות מפסיקות לעבוד עד שהמשתמשים יעדכנו. שובר חלק מהרשתות הארגוניות, ולא עוצר תוקף ששולט במכשיר</td></tr></table>
<p>אם אתה כן עושה pinning, עשה pin למפתח הציבורי (SPKI) של השרת שלך או של CA ביניים. תמיד הוסף pin גיבוי, קבע תאריך תפוגה (ה-Network Security Config של Android תומך בזה), והחזק ב-remote config מתג שמכבה את ה-pinning.</p>
<p>נחזור לרכבת. הלחיצה במנהרה נכנסת ל-outbox, המסך מציג את הפריט מיד, וכשהקליטה חוזרת job של המערכת שולח אותו עם אותו מפתח. פריט אחד. למחרת צוות ה-backend מוסיף שדה חדש ליד הישן במקום לשנות לו שם, והאפליקציות בנות השנה לא מרגישות כלום.</p>
<p>מה לזכור: ל-API רק מוסיפים, קריאה אחת למסך, מסד הנתונים המקומי קודם, מפתח אחד לכל פעולה, ו-jitter על כל retry. על הצד של השרת באותה בעיה המשך לשיעור על <a href="#/lesson/arch-resilience">דפוסי resilience</a>. על ההתנהגות בטלפונים אמיתיים קרא בשיעור על <a href="#/lesson/mobile-crashes-observability-testing">crashes ו-observability</a>.</p>`)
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
  intro: b(`<p>The new version has been out for two days, to 5% of the users. The dashboard says 99.8% crash-free. At the same time the store fills with one-star reviews: "crashes as soon as I open it". The crash report says only <code>a.b.c.d(SourceFile:12)</code>.</p>
<p>A server that fails is yours, and you can log in to it. An app fails in somebody's pocket, on one of thousands of combinations of model and OS version. You know only what the app was built to tell you.</p>
<p>By the end you'll be able to make a crash report readable, tell when a good average hides a disaster, measure what users feel, and choose the tests that would have caught this before the release.</p>`,
    `<p>הגרסה החדשה בחוץ כבר יומיים, אצל 5% מהמשתמשים. הדשבורד מראה 99.8% crash-free. באותו זמן החנות מתמלאת בביקורות של כוכב אחד: "קורסת ברגע שאני פותח". אתה פותח את דוח ה-crash, וכל מה שכתוב בו הוא <code>a.b.c.d(SourceFile:12)</code>.</p>
<p>שרת שנופל הוא שלך, ואפשר להתחבר אליו. אפליקציה נופלת בכיס של מישהו, על צירוף אחד מתוך אלפים של דגם וגרסת מערכת הפעלה. אתה יודע רק מה שהאפליקציה נבנתה לספר לך.</p>
<p>בסוף השיעור תדע להפוך דוח crash לקריא, לזהות מתי ממוצע טוב מסתיר אסון, למדוד מה המשתמשים מרגישים, ולבחור את הבדיקות שהיו תופסות את זה לפני השחרור.</p>`),
  analogy: b("A car maker with cars on every road in the world. They can't ride along, so each car has a black box that records the last seconds before a failure; without the decoder sheet (symbols) the box shows only numbers. They track the share of cars that never broke down, broken out by model and year, and before a new model ships they test a few things on every road surface in a test track they rent.",
             "יצרן רכב עם מכוניות על כל כביש בעולם. הוא לא יכול לנסוע בכל אחת, אז בכל מכונית יש קופסה שחורה שמקליטה את השניות האחרונות לפני תקלה. בלי דף הפענוח (symbols) הקופסה מראה רק מספרים. הוא עוקב אחרי אחוז המכוניות שאף פעם לא התקלקלו, לפי דגם ושנה, ולפני שדגם חדש יוצא הוא בודק כמה דברים על כל סוג כביש במסלול ניסוי שהוא שוכר."),
  sections: [
    sec("From a.b.c.d to a line of code", "איך a.b.c.d הופך לשורת קוד",
      `<p>A crash SDK in the app (Firebase Crashlytics, Sentry, Bugsnag, Embrace) catches the crash and writes it to the disk. A dying process can't be trusted to use the network, so the report is sent <strong>on the next launch</strong>. What arrives isn't readable. The first two lines below are from an iPhone, and the last two from Android:</p>
<pre>0  Shop   0x0000000104a3f2c8  0x104a1c000 + 145096
1  Shop   0x0000000104a3e1b0  0x104a1c000 + 140720

at a.b.c.d(SourceFile:12)
at a.b.e.f(SourceFile:88)</pre>
<p>The iPhone sent addresses in memory. Android sent names that were shortened on purpose when the release was built, because that makes the app smaller. To turn either into <code>CartViewModel.applyCoupon() line 88</code> you need the debug symbols, a dictionary that was created together with <em>that exact build</em>. This step is called symbolication, and each platform has its own files:</p>
<ul><li><strong>iOS:</strong> the <code>dSYM</code> files that the archive step produces, one for your app and one for each embedded framework. Upload them from CI with the script of your crash tool.</li>
<li><strong>Android:</strong> R8 or ProGuard writes <code>mapping.txt</code>, and native (NDK) code needs symbol files too. Upload both for every build, or Play Console and your crash tool will keep showing <code>a.b.c.d</code>.</li>
<li><strong>React Native and Flutter:</strong> also the source maps of the JS code (with Hermes), or the Dart symbols (<code>--split-debug-info</code>).</li></ul>
<blockquote>⚠️ Production tip: make the symbol upload a <strong>required CI step</strong> that fails the release when it fails. A crash spike you can't read on the first day of a rollout wastes the one day on which pausing is cheap.</blockquote>
<p>Now the report points at a line. It still doesn't explain how a version that crashes "as soon as I open it" shows 99.8%.</p>`,
      `<p>SDK של crashes באפליקציה (Firebase Crashlytics, Sentry, Bugsnag או Embrace) תופס את ה-crash וכותב אותו לדיסק. על process שמת אי אפשר לסמוך שישתמש ברשת, ולכן הדוח נשלח <strong>בהפעלה הבאה</strong>. מה שמגיע לא קריא. שתי השורות הראשונות כאן הן מ-iPhone, ושתי האחרונות מ-Android:</p>
<pre>0  Shop   0x0000000104a3f2c8  0x104a1c000 + 145096
1  Shop   0x0000000104a3e1b0  0x104a1c000 + 140720

at a.b.c.d(SourceFile:12)
at a.b.e.f(SourceFile:88)</pre>
<p>ה-iPhone שלח כתובות בזיכרון. Android שלח שמות שקוצרו בכוונה כשנבנתה גרסת ה-release, כי זה מקטין את האפליקציה. כדי להפוך כל אחד מהם ל-<code>CartViewModel.applyCoupon() line 88</code> צריך את ה-debug symbols, מילון שנוצר יחד עם <em>אותו build בדיוק</em>. לשלב הזה קוראים symbolication, ולכל פלטפורמה יש קבצים משלה:</p>
<ul><li><strong>iOS:</strong> קובצי ה-<code>dSYM</code> ששלב ה-archive מייצר, אחד לאפליקציה ואחד לכל framework מוטמע. מעלים אותם מה-CI עם הסקריפט של כלי ה-crashes.</li>
<li><strong>Android:</strong> R8 או ProGuard כותבים <code>mapping.txt</code>, וקוד native (NDK) צריך גם קובצי symbols. מעלים את שניהם לכל build, אחרת Play Console וכלי ה-crashes ימשיכו להציג <code>a.b.c.d</code>.</li>
<li><strong>React Native ו-Flutter:</strong> גם ה-source maps של קוד ה-JS (עם Hermes), או ה-symbols של Dart (<code>--split-debug-info</code>).</li></ul>
<blockquote>⚠️ טיפ לפרודקשן: הפוך את העלאת ה-symbols ל<strong>שלב חובה ב-CI</strong>, שמכשיל את ה-release כשהוא נכשל. קפיצה ב-crashes שאי אפשר לקרוא ביום הראשון של rollout מבזבזת את היום היחיד שבו ההשהיה זולה.</blockquote>
<p>עכשיו הדוח מצביע על שורה. הוא עדיין לא מסביר איך גרסה שקורסת "ברגע שאני פותח" מראה 99.8%.</p>`),
    sec("99.8% crash-free, and full of one-star reviews", "99.8% crash-free, והחנות מלאה בכוכב אחד",
      `<p>There are several such percentages, and they're easy to mix up. As you read, notice who measures each one and what it counts:</p>
<table><tr><th>Metric</th><th>Meaning</th><th>Typical target</th></tr>
<tr><td><strong>Crash-free users</strong></td><td>Share of users who didn't crash in the period</td><td>≥ 99.5%; top apps 99.9%+</td></tr>
<tr><td><strong>Crash-free sessions</strong></td><td>Share of sessions without a crash; heavy users count more</td><td>≥ 99.9%</td></tr>
<tr><td><strong>User-perceived crash rate</strong> (Android vitals)</td><td>Daily users who saw a crash while using the app</td><td>Bad behaviour above <strong>1.09%</strong> overall or <strong>8%</strong> on one phone model</td></tr>
<tr><td><strong>User-perceived ANR rate</strong> (Android vitals)</td><td>Daily users who saw an ANR while using the app</td><td>Bad behaviour above <strong>0.47%</strong> overall or <strong>8%</strong> per phone model</td></tr></table>
<p>Google looks at a 28-day average. Above its thresholds Play may show your app to fewer people and add a warning to your store page. Don't expect the numbers to match those of Crashlytics. Vitals counts per daily user, and also sees crashes that happen before your SDK has started. Crashlytics hears only from users who launched the app again.</p>
<p>That's what hid our crash. An app that dies at launch, before the SDK is up, reports nothing, and the rest was averaged away.</p>
<blockquote>💡 Real world: a total of 99.8% crash-free can hide 92% on one Android version with one WebView build. Always break the number down by app version, OS version and device model. For a new release, compare it with the previous version over the same days.</blockquote>
<p>Many unhappy users never crash, though. They wait.</p>`,
      `<p>יש כמה אחוזים כאלה, וקל לבלבל ביניהם. תוך כדי קריאה, שים לב מי מודד כל אחד ומה הוא סופר:</p>
<table><tr><th>מדד</th><th>משמעות</th><th>יעד טיפוסי</th></tr>
<tr><td><strong>Crash-free users</strong></td><td>אחוז המשתמשים שלא חוו crash בתקופה</td><td>99.5% ומעלה, ובאפליקציות מובילות 99.9% ומעלה</td></tr>
<tr><td><strong>Crash-free sessions</strong></td><td>אחוז ה-sessions בלי crash, ומשתמשים כבדים נספרים יותר</td><td>99.9% ומעלה</td></tr>
<tr><td><strong>User-perceived crash rate</strong> (Android vitals)</td><td>משתמשים יומיים שראו crash בזמן שימוש באפליקציה</td><td>התנהגות רעה מעל <strong>1.09%</strong> בסך הכול או <strong>8%</strong> בדגם טלפון אחד</td></tr>
<tr><td><strong>User-perceived ANR rate</strong> (Android vitals)</td><td>משתמשים יומיים שראו ANR בזמן שימוש באפליקציה</td><td>התנהגות רעה מעל <strong>0.47%</strong> בסך הכול או <strong>8%</strong> לדגם טלפון</td></tr></table>
<p>Google מסתכלת על ממוצע של 28 יום. מעל הספים שלה, Play עלול להציג את האפליקציה לפחות אנשים ולהוסיף אזהרה לדף שלה בחנות. אל תצפה שהמספרים יתאימו לאלה של Crashlytics. ה-vitals סופרים לפי משתמש יומי, ורואים גם crashes שקורים לפני שה-SDK שלך עלה. Crashlytics שומע רק ממשתמשים שהפעילו את האפליקציה שוב.</p>
<p>זה מה שהסתיר את ה-crash שלנו. אפליקציה שמתה בהפעלה, לפני שה-SDK עלה, לא מדווחת כלום, והשאר נבלע בממוצע.</p>
<blockquote>💡 מהשטח: סך הכול של 99.8% crash-free יכול להסתיר 92% בגרסת Android אחת עם build מסוים של WebView. תמיד פלח את המספר לפי גרסת אפליקציה, גרסת מערכת הפעלה ודגם מכשיר. בגרסה חדשה, השווה לגרסה הקודמת באותם ימים.</blockquote>
<p>אבל הרבה משתמשים לא מרוצים בכלל לא חווים crash. הם מחכים.</p>`),
    sec("What users feel: startup, slow screens and the calls behind them", "מה המשתמשים מרגישים: הפעלה, מסכים איטיים והקריאות שמאחוריהם",
      `<p>The first thing they wait for is <strong>app start</strong>, and there's more than one kind. In a <strong>cold start</strong> the process doesn't exist yet. The OS creates it, your <code>Application</code> or <code>AppDelegate</code> runs, and the first screen is drawn. In a <strong>warm or hot start</strong> the process, or even the Activity, is still there, so it's much faster. Measure them separately, or the average lies.</p>
<p>Android vitals calls a cold start excessive from 5 s (warm from 2 s, hot from 1.5 s). Those are limits, not a target; aim for well under 1-2 s at p90. The usual culprits: every SDK initialised on the main thread at launch, synchronous reads from the disk, and a network call before the first frame.</p>
<p>Take these numbers from real devices. On iOS, Apple's <strong>MetricKit</strong> delivers daily reports from users' devices (launch time, hangs, memory, battery, disk writes) with call stacks for diagnosis, and Xcode Organizer shows the same data aggregated. On Android you have the vitals in Play Console, Macrobenchmark and Baseline Profiles for startup, and Perfetto traces for a deep look.</p>
<p>To learn which screen is slow and why, add mobile <strong>RUM</strong>, real user monitoring (Firebase Performance, Sentry, Datadog, Embrace, OpenTelemetry SDKs). It records how long screens take to load, and a <strong>network trace</strong> of every API call: its duration, status and size, per app version. When the app sends the <code>traceparent</code> header, that call joins the backend's trace, and "the home screen is slow" becomes one query in one service. More on this in <a href="#/lesson/obs-profiling-synthetics">RUM and synthetics</a>.</p>
<blockquote>⚠️ Production tip: mobile logs leave the device and live in a vendor's cloud. Never log tokens, emails, phone numbers, locations or request bodies. Remove IDs from URLs, and sample verbose logs. Declare what you collect in the privacy forms of the stores, because reviewers compare them with what your SDKs really send.</blockquote>
<p>All of this comes after users have met the problem. What could have found it earlier?</p>`,
      `<p>הדבר הראשון שהם מחכים לו הוא <strong>הפעלת האפליקציה</strong>, ויש יותר מסוג אחד. ב-<strong>cold start</strong> ה-process עוד לא קיים. מערכת ההפעלה יוצרת אותו, ה-<code>Application</code> או ה-<code>AppDelegate</code> שלך רצים, והמסך הראשון מצויר. ב-<strong>warm start או hot start</strong> ה-process, או אפילו ה-Activity, עדיין שם, ולכן זה הרבה יותר מהיר. מודדים אותם בנפרד, אחרת הממוצע משקר.</p>
<p>לפי Android vitals, cold start הוא מוגזם החל מ-5 שניות (warm החל מ-2 שניות, hot החל מ-1.5 שניות). אלה גבולות, לא היעד. ב-p90 כוון להרבה פחות מ-2 שניות, ורצוי מתחת ל-1. האשמים הרגילים: אתחול של כל ה-SDK-ים על ה-main thread בהפעלה, קריאות סינכרוניות מהדיסק, וקריאת רשת לפני ה-frame הראשון.</p>
<p>את המספרים האלה לוקחים ממכשירים אמיתיים. ב-iOS, הכלי <strong>MetricKit</strong> של Apple מעביר דוחות יומיים מהמכשירים של המשתמשים (זמן הפעלה, תקיעות, זיכרון, סוללה, כתיבות לדיסק) עם call stacks לאבחון, ו-Xcode Organizer מציג את אותם נתונים מצטברים. ב-Android יש את ה-vitals ב-Play Console, את Macrobenchmark ו-Baseline Profiles בשביל ההפעלה, ו-traces של Perfetto למבט לעומק.</p>
<p>כדי לדעת איזה מסך איטי ולמה, מוסיפים <strong>RUM</strong> למובייל, כלומר ניטור של משתמשים אמיתיים (Firebase Performance, Sentry, Datadog, Embrace או SDK-ים של OpenTelemetry). הוא רושם כמה זמן לוקח למסכים להיטען, ו-<strong>network trace</strong> של כל קריאת API: כמה זמן לקחה, הסטטוס שלה והגודל שלה, לפי גרסת אפליקציה. כשהאפליקציה שולחת את ה-header בשם <code>traceparent</code>, הקריאה הזאת מתחברת ל-trace של ה-backend, ו"מסך הבית איטי" הופך ל-query אחד בשירות אחד. עוד על זה בשיעור על <a href="#/lesson/obs-profiling-synthetics">RUM ו-synthetics</a>.</p>
<blockquote>⚠️ טיפ לפרודקשן: לוגים של מובייל יוצאים מהמכשיר וחיים בענן של ספק. אף פעם אל תכתוב ללוג tokens, מיילים, מספרי טלפון, מיקומים או bodies של בקשות. נקה מזהים מכתובות URL, ועשה sampling ללוגים מפורטים. הצהר על מה שאתה אוסף בטפסי הפרטיות של החנויות, כי הבודקים משווים אותם למה שה-SDK-ים שלך באמת שולחים.</blockquote>
<p>כל אלה מספרים לך על בעיה אחרי שמשתמשים כבר פגשו אותה. מה היה יכול למצוא אותה קודם?</p>`),
    sec("Many small tests, a few long journeys", "הרבה בדיקות קטנות, מעט מסעות ארוכים",
      `<p>Mobile tests form a pyramid: many fast ones that need no device, and a few that act like a user on a real screen. Going down the table they get slower and break more easily:</p>
<table><tr><th>Layer</th><th>Tools</th><th>Runs</th><th>What it catches</th></tr>
<tr><td><strong>Unit</strong></td><td>XCTest / Swift Testing, JUnit + Robolectric, Jest, <code>flutter test</code></td><td>Seconds, on every commit</td><td>Logic: view models, parsers, sync and conflict rules</td></tr>
<tr><td><strong>Snapshot</strong></td><td>swift-snapshot-testing, Paparazzi / Roborazzi (Compose), golden tests in Flutter</td><td>Seconds, no device</td><td>Layout regressions, dark mode, large fonts, RTL</td></tr>
<tr><td><strong>UI (native)</strong></td><td>XCUITest, Espresso, Compose UI testing</td><td>Minutes, simulator or emulator</td><td>A screen's behaviour with a fake backend</td></tr>
<tr><td><strong>End-to-end, cross-platform</strong></td><td>Maestro (YAML), Detox (React Native), Appium (WebDriver)</td><td>Minutes to an hour</td><td>The 5-10 critical journeys: sign-in, search, checkout, push opening a deep link</td></tr></table>
<p>The snapshot layer compares a picture of a screen with an approved one, so a layout broken in dark mode, a large font or RTL is caught on every commit.</p>
<p>A whole journey can be written once for both platforms. This Maestro flow signs in, adds a product and checks the cart. Compare how it finds the product with how it finds the buttons:</p>
${MAESTRO}
<p>The product is found by a test ID, and the buttons by the text on them. Text breaks on the day somebody translates or rewords it, so in the real suite prefer IDs (<code>accessibilityIdentifier</code>, <code>testTag</code>). Use a seeded test account and backend, don't put fixed sleeps in the flow, and keep the number of flows small. The general strategy is in <a href="#/lesson/pr-test-strategy">test strategy</a> and <a href="#/lesson/qa-e2e-automation">E2E automation</a>.</p>
<p>All of these run on an emulator or on your own phone. Our crash happened on neither.</p>`,
      `<p>בדיקות במובייל הן פירמידה: הרבה בדיקות מהירות שלא צריכות מכשיר, ומעט בדיקות שמתנהגות כמו משתמש מול מסך אמיתי. ככל שיורדים בטבלה הן איטיות יותר ונשברות בקלות רבה יותר:</p>
<table><tr><th>שכבה</th><th>כלים</th><th>ריצה</th><th>מה היא תופסת</th></tr>
<tr><td><strong>Unit</strong></td><td>XCTest או Swift Testing, JUnit עם Robolectric, Jest, <code>flutter test</code></td><td>שניות, בכל commit</td><td>לוגיקה: view models, parsers, כללי sync וקונפליקטים</td></tr>
<tr><td><strong>Snapshot</strong></td><td>swift-snapshot-testing, Paparazzi או Roborazzi (Compose), golden tests ב-Flutter</td><td>שניות, בלי מכשיר</td><td>רגרסיות בפריסה, dark mode, פונטים גדולים, RTL</td></tr>
<tr><td><strong>UI (נייטיב)</strong></td><td>XCUITest, Espresso, בדיקות UI של Compose</td><td>דקות, בסימולטור או באמולטור</td><td>ההתנהגות של מסך מול backend מזויף</td></tr>
<tr><td><strong>End-to-end חוצה פלטפורמות</strong></td><td>Maestro (YAML), Detox (ל-React Native), Appium (WebDriver)</td><td>דקות עד שעה</td><td>בין 5 ל-10 המסעות הקריטיים: התחברות, חיפוש, checkout, push שפותח deep link</td></tr></table>
<p>שכבת ה-snapshot משווה תמונה של מסך לתמונה מאושרת, ולכן פריסה שבורה ב-dark mode, בפונט גדול או ב-RTL נתפסת בכל commit.</p>
<p>מסע שלם אפשר לכתוב פעם אחת לשתי הפלטפורמות. הזרימה הזאת ב-Maestro מתחברת, מוסיפה מוצר ובודקת את העגלה. השווה איך היא מוצאת את המוצר ואיך היא מוצאת את הכפתורים:</p>
${MAESTRO}
<p>המוצר נמצא לפי מזהה בדיקה, והכפתורים לפי הטקסט שעליהם. טקסט נשבר ביום שמישהו מתרגם אותו או משנה את הניסוח, ולכן בחבילה האמיתית העדף מזהים (<code>accessibilityIdentifier</code>, <code>testTag</code>). השתמש בחשבון בדיקה וב-backend עם נתונים קבועים, אל תשים בזרימה sleeps קבועים, ושמור על מספר קטן של זרימות. האסטרטגיה הכללית נמצאת בשיעורים על <a href="#/lesson/pr-test-strategy">אסטרטגיית בדיקות</a> ועל <a href="#/lesson/qa-e2e-automation">אוטומציית E2E</a>.</p>
<p>כל אלה רצות על אמולטור או על הטלפון שעל השולחן שלך. ה-crash שלנו לא קרה באף אחד מהם.</p>`),
    sec("Phones you don't own, and a checklist before release", "טלפונים שאין לך, ו-checklist לפני שחרור",
      `<p><strong>Device farms</strong> (Firebase Test Lab, AWS Device Farm, BrowserStack, Sauce Labs) keep real phones in a data centre and run your tests on them, or let a robot tap through the app by itself. You can't test on every model, so choose the matrix from <em>your</em> analytics: the top devices that cover ~80% of your users, the oldest OS you support on each platform, one small screen, one tablet or foldable, and one device with little RAM.</p>
<p>Go over this list before every release:</p>
<ul><li>Upgrade from the previous store version with real data in it (DB migrations!), and not only a clean install.</li>
<li>The minimum supported OS version, and the newest beta.</li>
<li>Offline, a slow network, and airplane mode in the middle of checkout.</li>
<li>Process death on the key screens, rotation, dark mode, the largest font size, and RTL in Hebrew and Arabic.</li>
<li>Deep links and push that open the right screen when the app isn't running.</li>
<li>Permissions denied, and logout followed by login as another user.</li>
<li>Symbols uploaded, flags of new features off by default, and the kill switch tested.</li></ul>
<blockquote>💡 Real world: the most expensive mobile bugs are migration bugs. The new version can't open the local database of the old one, and crashes on launch for everyone who upgrades. QA, on a clean install, never sees it.</blockquote>
<p>That was our crash. Users with an old local database upgraded, the migration failed, and the app died at launch. Many of them never sent a report, new installs were fine, and the average stayed at 99.8%. A breakdown by segment would have shown it on the first day, and one upgrade test would have prevented it.</p>
<p>What to remember: upload the symbols, slice the numbers, measure startup on real phones, and test the upgrade. What to do about such a crash in the middle of a rollout is in <a href="#/lesson/mobile-release-engineering">shipping mobile apps</a>. For process death, see <a href="#/lesson/mobile-platforms-lifecycle">how a mobile app really runs</a>.</p>`,
      `<p><strong>Device farms</strong> (Firebase Test Lab, AWS Device Farm, BrowserStack או Sauce Labs) מחזיקות טלפונים אמיתיים בחוות שרתים ומריצות עליהם את הבדיקות שלך, או נותנות לרובוט ללחוץ לבד על כל דבר באפליקציה. אי אפשר לבדוק על כל דגם, אז בוחרים את המטריצה לפי ה-analytics <em>שלך</em>: המכשירים המובילים שמכסים בערך 80% מהמשתמשים, גרסת מערכת ההפעלה הישנה ביותר שאתה תומך בה בכל פלטפורמה, מסך קטן אחד, טאבלט או מכשיר מתקפל אחד, ומכשיר אחד עם מעט RAM.</p>
<p>עבור על הרשימה הזאת לפני כל שחרור:</p>
<ul><li>שדרוג מהגרסה הקודמת בחנות עם נתונים אמיתיים בתוכה (migrations של ה-DB!), ולא רק התקנה נקייה.</li>
<li>הגרסה המינימלית הנתמכת של מערכת ההפעלה, וגרסת הבטא החדשה ביותר.</li>
<li>מצב offline, רשת איטית, ומצב טיסה באמצע ה-checkout.</li>
<li>process death במסכים המרכזיים, סיבוב מסך, dark mode, הפונט הגדול ביותר, ו-RTL בעברית ובערבית.</li>
<li>deep links ו-push שפותחים את המסך הנכון כשהאפליקציה לא רצה.</li>
<li>הרשאות שנדחו, ו-logout שאחריו התחברות כמשתמש אחר.</li>
<li>ה-symbols הועלו, ה-flags של פיצ'רים חדשים כבויים כברירת מחדל, וה-kill switch נבדק.</li></ul>
<blockquote>💡 מהשטח: הבאגים היקרים ביותר במובייל הם באגי migration. הגרסה החדשה לא מצליחה לפתוח את מסד הנתונים המקומי של הישנה, וקורסת בהפעלה אצל כל מי שמשדרג. ה-QA, בהתקנה נקייה, אף פעם לא רואה את זה.</blockquote>
<p>זה היה ה-crash שלנו. משתמשים עם מסד נתונים מקומי ישן שדרגו, ה-migration נכשל, והאפליקציה מתה בהפעלה. רבים מהם אף פעם לא שלחו דוח, התקנות חדשות עבדו, והממוצע נשאר על 99.8%. פילוח לפי קבוצות היה מראה את זה כבר ביום הראשון, ובדיקת שדרוג אחת הייתה עוצרת את זה עוד לפני כן.</p>
<p>מה לזכור: מעלים symbols, מפלחים את המספרים, מודדים הפעלה בטלפונים אמיתיים, ובודקים את השדרוג. מה עושים כשמוצאים crash כזה באמצע rollout, על זה השיעור על <a href="#/lesson/mobile-release-engineering">שחרור אפליקציות מובייל</a>. על process death קרא בשיעור על <a href="#/lesson/mobile-platforms-lifecycle">איך אפליקציית מובייל באמת רצה</a>.</p>`)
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
