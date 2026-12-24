window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };
INFRA.paths = INFRA.paths || [];

// Track "web": Web & JavaScript. From the language core to production frontends.

/* ------------------------------------------------------------------ */
/* 1. JavaScript language core                                          */
/* ------------------------------------------------------------------ */
INFRA.lessons.push({
  id: "js-language-core",
  track: "web",
  order: 1,
  icon: "🟨",
  level: 1,
  minutes: 19,
  title: { en: "JavaScript for Engineers: the 20% That Causes 80% of Bugs", he: "JavaScript למהנדסים: ה-20% שגורמים ל-80% מהבאגים" },
  tldr: {
    en: "JavaScript is small but sharp: use === and know where coercion still happens, never trust a number above 2^53, remember that closures capture variables (not values), that `this` is decided by the call site, that classes are prototypes in a suit, that ESM and CommonJS load differently, and that every promise needs someone who awaits or catches it.",
    he: "JavaScript שפה קטנה אבל חדה: משתמשים ב-=== ויודעים איפה coercion עדיין קורה, לא סומכים על מספר מעל 2^53, זוכרים ש-closure תופס משתנים ולא ערכים, ש-this נקבע לפי מי שקורא לפונקציה, ש-class זה prototype בחליפה, ש-ESM ו-CommonJS נטענים אחרת, ושלכל promise צריך מישהו שיעשה לו await או catch."
  },
  intro: {
    en: `<p>Support sends you a strange case. For most customers the order page works. For a few, it says "order not found", and the order is right there in the database. You compare the ID in the database with the ID in the browser: they are the same, except for the last three digits. Nobody changed them, and there is no error anywhere.</p>
<p>JavaScript changed them, and it followed its own rules exactly. The language is small, but it has a handful of rules that surprise almost everyone who comes from another language. In this lesson we'll go through the five that cause most of the bugs, and begin with the one that broke those orders.</p>`,
    he: `<p>התמיכה שולחת לך מקרה מוזר. אצל רוב הלקוחות עמוד ההזמנה עובד. אצל כמה מהם כתוב "ההזמנה לא נמצאה", והיא נמצאת שם, ב-database. אתה משווה בין המזהה ב-database לבין המזהה בדפדפן: הם זהים, חוץ משלוש הספרות האחרונות. אף אחד לא שינה אותן, ואין שום שגיאה.</p>
<p>JavaScript שינתה אותן, ולפי הכללים שלה היא פעלה בדיוק כמו שצריך. השפה קטנה, אבל יש בה כמה כללים שמפתיעים כמעט כל מי שמגיע משפה אחרת. בשיעור הזה נעבור על החמישה שגורמים לרוב הבאגים, ונתחיל בזה ששבר את ההזמנות.</p>`
  },
  analogy: {
    en: "JavaScript is a friendly city with a few unmarked one-way streets. Tourists (newcomers) drive happily until they hit the same five streets everyone hits: the coercion roundabout where '5' - 1 is 4 but '5' + 1 is '51', the closure alley where every car remembers the same parking spot, the `this` intersection where the sign changes depending on who's driving, the module bridge with two different toll systems, and the promise tunnel where a crash makes no sound. Learn those five streets and the rest of the city is easy.",
    he: "JavaScript היא עיר ידידותית עם כמה רחובות חד-סטריים בלי שלט. תיירים (מתחילים) נוסעים בכיף עד שהם נתקעים באותם חמישה רחובות שכולם נתקעים בהם: כיכר ה-coercion, שבה '5' - 1 זה 4 אבל '5' + 1 זה '51'; סמטת ה-closure, שבה כל המכוניות זוכרות את אותה חניה; צומת ה-this, שבו השלט משתנה לפי מי שנוהג; גשר המודולים עם שתי מערכות אגרה שונות; ומנהרת ה-promise, שבה תאונה לא משמיעה שום קול. תלמד את חמשת הרחובות האלה, ושאר העיר קלה."
  },
  sections: [
    {
      h: { en: "The number that changed by itself", he: "המספר שהשתנה לבד" },
      body: {
        en: `<p><strong>JavaScript has 8 types.</strong> Seven are primitives (<code>undefined</code>, <code>null</code>, <code>boolean</code>, <code>number</code>, <code>bigint</code>, <code>string</code>, <code>symbol</code>), and everything else is an <code>object</code>, including arrays, functions, dates and maps. A primitive is copied by value. With an object you pass around a reference, so two variables can point to the same one.</p>
<p>The surprises begin when types meet. JavaScript prefers to convert a value over complaining, and this is called <strong>coercion</strong>. Try to guess each line before you read its comment:</p>
<pre>typeof null            // "object"   (a 1995 bug kept forever)
typeof []              // "object"   use Array.isArray(x)
0.1 + 0.2              // 0.30000000000000004  (IEEE-754 double)
"5" - 1                // 4      minus forces numbers
"5" + 1                // "51"   plus prefers strings
[] == false            // true   == coerces both sides
NaN === NaN            // false  use Number.isNaN(x)
null ?? "default"      // "default"  (?? only for null/undefined)
0 || "default"         // "default"  (|| also eats 0, "" and false!)</pre>
<p>Three habits cover almost all of this. Always compare with <code>===</code>. Use <code>??</code> for default values, because <code>||</code> also throws away a perfectly good 0. And convert explicitly, with <code>Number(x)</code> or <code>String(x)</code>, at the point where data enters the system.</p>
<p>Now for our orders. There is only one ordinary number type, and every <code>number</code> is a 64-bit float. Whole numbers are exact only up to <code>Number.MAX_SAFE_INTEGER</code>, which is 2^53 − 1 = 9,007,199,254,740,991. A Postgres <code>bigint</code> ID, a Twitter/Snowflake ID or a timestamp in nanoseconds can be larger, and then <code>JSON.parse</code> rounds it:</p>
<pre>JSON.parse('{"id": 1234567890123456789}').id
// 1234567890123456800   &lt;- wrong ID, no error</pre>
<p>The last digits are gone, and nothing warned us. This is exactly what happened to the customers with the newer, longer IDs.</p>
<blockquote>⚠️ Production tip: send 64-bit IDs as <strong>strings</strong> in JSON (that's why many large public APIs return both <code>id</code> and <code>id_str</code>). Use <code>BigInt</code> (<code>123n</code>) only for math; <code>JSON.stringify</code> throws on BigInt unless you convert it. Money: store integer cents, never floats.</blockquote>
<p>So values can surprise us. The next surprise is about variables, and about how long they live.</p>`,
        he: `<p><strong>ב-JavaScript יש 8 טיפוסים.</strong> שבעה מהם פרימיטיביים (<code>undefined</code>, <code>null</code>, <code>boolean</code>, <code>number</code>, <code>bigint</code>, <code>string</code>, <code>symbol</code>), וכל השאר הוא <code>object</code>, כולל מערכים, פונקציות, תאריכים ו-Map. פרימיטיבי מועתק לפי ערך. עם object מעבירים reference, ולכן שני משתנים יכולים להצביע על אותו אחד.</p>
<p>ההפתעות מתחילות כשטיפוסים נפגשים. JavaScript מעדיפה להמיר ערך מאשר להתלונן, ולזה קוראים <strong>coercion</strong>. נסה לנחש כל שורה לפני שאתה קורא את ההערה שלה:</p>
<pre>typeof null            // "object"   (a 1995 bug kept forever)
typeof []              // "object"   use Array.isArray(x)
0.1 + 0.2              // 0.30000000000000004  (IEEE-754 double)
"5" - 1                // 4      minus forces numbers
"5" + 1                // "51"   plus prefers strings
[] == false            // true   == coerces both sides
NaN === NaN            // false  use Number.isNaN(x)
null ?? "default"      // "default"  (?? only for null/undefined)
0 || "default"         // "default"  (|| also eats 0, "" and false!)</pre>
<p>שלושה הרגלים מכסים כמעט את הכול. משווים תמיד עם <code>===</code>. לערכי ברירת מחדל משתמשים ב-<code>??</code>, כי <code>||</code> זורק גם 0 תקין לגמרי. וממירים במפורש, עם <code>Number(x)</code> או <code>String(x)</code>, בנקודה שבה המידע נכנס למערכת.</p>
<p>ועכשיו להזמנות שלנו. יש רק טיפוס מספרי רגיל אחד, וכל <code>number</code> הוא float של 64 ביט. מספרים שלמים מדויקים רק עד <code>Number.MAX_SAFE_INTEGER</code>, שהוא 2^53 − 1 = 9,007,199,254,740,991. מזהה <code>bigint</code> מ-Postgres, מזהה Snowflake או timestamp בננו-שניות יכולים להיות גדולים יותר, ואז <code>JSON.parse</code> מעגל אותם:</p>
<pre>JSON.parse('{"id": 1234567890123456789}').id
// 1234567890123456800   &lt;- wrong ID, no error</pre>
<p>הספרות האחרונות נעלמו, ושום דבר לא הזהיר אותנו. זה בדיוק מה שקרה ללקוחות עם המזהים החדשים והארוכים יותר.</p>
<blockquote>⚠️ טיפ לפרודקשן: שלח מזהים של 64 ביט כ-<strong>מחרוזות</strong> ב-JSON (בגלל זה הרבה APIs ציבוריים גדולים מחזירים גם <code>id</code> וגם <code>id_str</code>). <code>BigInt</code> (<code>123n</code>) רק לחישובים; <code>JSON.stringify</code> זורק שגיאה על BigInt אם לא המרת אותו. כסף: שומרים אגורות כמספר שלם, אף פעם לא float.</blockquote>
<p>אז ערכים יכולים להפתיע. ההפתעה הבאה קשורה למשתנים, ולכמה זמן הם חיים.</p>`
      }
    },
    {
      h: { en: "Functions that remember", he: "פונקציות שזוכרות" },
      body: {
        en: `<p>In JavaScript, a function can keep using the variables that were around it when it was created, even after the outer function has returned. A function together with those variables is called a <strong>closure</strong>. Here is a counter that hides its number:</p>
<pre>function counter() {
  let n = 0;                 // private: nobody outside can touch it
  return () =&gt; ++n;
}
const next = counter();
next(); next();              // 2</pre>
<p><code>counter()</code> finished long ago, but <code>n</code> is still alive because <code>next</code> needs it, and no other code can touch it. Callbacks and React hooks are built on this.</p>
<p>Notice what the closure remembers: the <em>variable</em>, not a copy of its value. That explains the most famous bug in the language. The two loops below look the same and print different things:</p>
<pre>for (var i = 0; i &lt; 3; i++) setTimeout(() =&gt; console.log(i));  // 3 3 3  (one shared i)
for (let i = 0; i &lt; 3; i++) setTimeout(() =&gt; console.log(i));  // 0 1 2  (new i per iteration)</pre>
<p><code>var</code> belongs to the whole function, so all three callbacks share one <code>i</code>, and by the time they run it is already 3. <code>let</code> belongs to the block, so each round of the loop gets its own <code>i</code>.</p>
<p>There's another difference. A <code>var</code> exists from the top of the function with the value <code>undefined</code> (this is called hoisting). With <code>let</code> and <code>const</code>, touching the variable before its line has run throws a <code>ReferenceError</code>, and that stretch of code is known as the "temporal dead zone".</p>
<p>And <code>const</code> protects the <em>name</em>, not the content. <code>const a = []; a.push(1)</code> is perfectly legal. If you want an object whose fields can't change, use <code>Object.freeze</code>, which works on the first level only.</p>
<blockquote>💡 Real world: a closure that captures a big object (a whole HTTP response, a DOM tree) inside a long-lived callback (an event listener, a <code>setInterval</code>, a module-level cache) keeps that object in memory forever. In Node this shows up as heap growing by a few MB per hour until the Pod is OOMKilled; heap snapshots show "(closure)" retaining it. Remove listeners, clear intervals, and capture only the fields you need.</blockquote>
<p>Variables stay with the function, then. There is one special name that doesn't, and it's the next trap.</p>`,
        he: `<p>ב-JavaScript, פונקציה יכולה להמשיך להשתמש במשתנים שהיו סביבה כשהיא נוצרה, גם אחרי שהפונקציה החיצונית כבר חזרה. לפונקציה יחד עם המשתנים האלה קוראים <strong>closure</strong>. הנה מונה שמסתיר את המספר שלו:</p>
<pre>function counter() {
  let n = 0;                 // private: nobody outside can touch it
  return () =&gt; ++n;
}
const next = counter();
next(); next();              // 2</pre>
<p>הפונקציה <code>counter()</code> הסתיימה מזמן, אבל <code>n</code> עדיין חי כי <code>next</code> צריך אותו, ואף קוד אחר לא יכול לגעת בו. state פרטי, callbacks ו-hooks של React בנויים כולם על זה.</p>
<p>שים לב מה ה-closure זוכר: את <em>המשתנה</em>, לא עותק של הערך שלו. זה מסביר את הבאג המפורסם ביותר בשפה. שתי הלולאות כאן נראות אותו דבר ומדפיסות דברים שונים:</p>
<pre>for (var i = 0; i &lt; 3; i++) setTimeout(() =&gt; console.log(i));  // 3 3 3  (one shared i)
for (let i = 0; i &lt; 3; i++) setTimeout(() =&gt; console.log(i));  // 0 1 2  (new i per iteration)</pre>
<p>משתנה <code>var</code> שייך לכל הפונקציה, ולכן שלושת ה-callbacks חולקים <code>i</code> אחד, וכשהם רצים הוא כבר 3. משתנה <code>let</code> שייך לבלוק, ולכן כל סיבוב של הלולאה מקבל <code>i</code> משלו.</p>
<p>יש עוד הבדל. משתנה <code>var</code> קיים מתחילת הפונקציה עם הערך <code>undefined</code> (לזה קוראים hoisting). עם <code>let</code> ו-<code>const</code>, נגיעה במשתנה לפני שהשורה שלו רצה זורקת <code>ReferenceError</code>, ולקטע הקוד הזה קוראים "temporal dead zone".</p>
<p>ו-<code>const</code> מגן על <em>השם</em>, לא על התוכן. הקוד <code>const a = []; a.push(1)</code> חוקי לגמרי. אם אתה רוצה object שאי אפשר לשנות את השדות שלו, השתמש ב-<code>Object.freeze</code>, שעובד רק על הרמה הראשונה.</p>
<blockquote>💡 מהשטח: closure שתופס object גדול (תשובת HTTP שלמה, עץ DOM) בתוך callback שחי הרבה זמן (event listener, <code>setInterval</code>, cache ברמת המודול) מחזיק את ה-object הזה בזיכרון לנצח. ב-Node זה נראה כמו heap שגדל בכמה MB בשעה עד שה-Pod מקבל OOMKill, וב-heap snapshot רואים "(closure)" שמחזיק אותו. תסיר listeners, תנקה intervals, ותתפוס רק את השדות שאתה צריך.</blockquote>
<p>אז המשתנים נשארים עם הפונקציה. יש שם אחד מיוחד שלא נשאר, והוא המלכודת הבאה.</p>`
      }
    },
    {
      h: { en: "this: it depends on who is calling", he: "המילה this: תלוי מי קורא" },
      body: {
        en: `<p>In most languages, <code>this</code> inside a method is always the object. <strong>In JavaScript it is decided by the way the function is called, not by where it is written.</strong> With <code>obj.method()</code>, <code>this</code> is <code>obj</code>. If you call the same function on its own, as <code>fn()</code>, <code>this</code> is <code>undefined</code> in strict mode, and modules and classes are always strict. Watch a method lose its object:</p>
<pre>class Api {
  base = "https://api.shop.com";
  get(path) { return fetch(this.base + path); }
}
const api = new Api();
const g = api.get;
g("/x");                         // TypeError: Cannot read properties of undefined (reading 'base')
setTimeout(api.get, 0, "/x");    // same bug: the method lost its object
setTimeout(() =&gt; api.get("/x")); // OK
const bound = api.get.bind(api); // OK</pre>
<p>The variable <code>g</code> holds the function without the object, so <code>this.base</code> fails. <code>setTimeout(api.get, ...)</code> loses the object in the same way, except that there <code>this</code> is the environment's own object (<code>window</code> in a browser), so instead of an error you quietly get a request to "undefined/x". The fix is to keep the call attached to the object: wrap it in an arrow function, or <code>bind</code> it. Arrow functions work because they have no <code>this</code> of their own and use the one from the code around them.</p>
<p>Where does the method itself live? Every object has a hidden link, <code>[[Prototype]]</code>, to another object. When you read <code>o.x</code>, JavaScript looks in the object, then in its <strong>prototype</strong>, and so on along the chain until it finds <code>x</code> or reaches <code>null</code>. A <code>class</code> is a nicer way to write this: methods are stored once, on <code>Api.prototype</code>, and fields are stored on every instance:</p>
<pre>Object.getPrototypeOf(api) === Api.prototype   // true
Object.hasOwn(api, "base")                     // true  (instance field)
Object.hasOwn(api, "get")                      // false (on the prototype)</pre>
<p>So <code>base</code> belongs to the instance, and <code>get</code> was found one step up the chain.</p>
<p>For real privacy, use <code>#private</code> fields, which the engine enforces. TypeScript's <code>private</code> disappears after compilation. And never write to <code>Object.prototype</code>. If user JSON containing <code>"__proto__"</code> is merged carelessly, it can add properties to every object in the process. This is called <strong>prototype pollution</strong>, and it has led to real RCE bugs in Node libraries.</p>
<blockquote>⚠️ Production tip: when you merge user input into objects, use <code>Object.create(null)</code> or a <code>Map</code>, reject <code>__proto__</code>/<code>constructor</code> keys, and validate with a schema (zod) first.</blockquote>
<p>Classes usually live in files, and files need to import one another. JavaScript has two ways to do that, for historical reasons.</p>`,
        he: `<p>ברוב השפות, <code>this</code> בתוך מתודה הוא תמיד ה-object. <strong>ב-JavaScript הוא נקבע לפי איך שקוראים לפונקציה, ולא לפי איפה שהיא כתובה.</strong> בקריאה <code>obj.method()</code> ה-<code>this</code> הוא <code>obj</code>. אם קוראים לאותה פונקציה לבד, כמו <code>fn()</code>, ה-<code>this</code> הוא <code>undefined</code> ב-strict mode, ומודולים ו-classes הם תמיד strict. ראה איך מתודה מאבדת את ה-object שלה:</p>
<pre>class Api {
  base = "https://api.shop.com";
  get(path) { return fetch(this.base + path); }
}
const api = new Api();
const g = api.get;
g("/x");                         // TypeError: Cannot read properties of undefined (reading 'base')
setTimeout(api.get, 0, "/x");    // same bug: the method lost its object
setTimeout(() =&gt; api.get("/x")); // OK
const bound = api.get.bind(api); // OK</pre>
<p>המשתנה <code>g</code> מחזיק את הפונקציה בלי ה-object, ולכן <code>this.base</code> נכשל. גם <code>setTimeout(api.get, ...)</code> מאבד את ה-object, אלא ששם ה-<code>this</code> הוא object של הסביבה (בדפדפן זה <code>window</code>), ולכן במקום שגיאה יוצאת בשקט בקשה אל "undefined/x". התיקון הוא לשמור את הקריאה מחוברת ל-object: עוטפים אותה ב-arrow function, או משתמשים ב-<code>bind</code>. עם arrow function זה עובד כי אין לה <code>this</code> משלה, והיא משתמשת בזה של הקוד שמסביב.</p>
<p>ואיפה המתודה עצמה יושבת? לכל object יש קישור נסתר, <code>[[Prototype]]</code>, ל-object אחר. כשקוראים <code>o.x</code>, JavaScript מחפשת ב-object עצמו, אחר כך ב-<strong>prototype</strong> שלו, וכן הלאה לאורך השרשרת עד שהיא מוצאת את <code>x</code> או מגיעה ל-<code>null</code>. <code>class</code> הוא דרך נוחה יותר לכתוב את זה: המתודות נשמרות פעם אחת, על <code>Api.prototype</code>, והשדות נשמרים על כל instance:</p>
<pre>Object.getPrototypeOf(api) === Api.prototype   // true
Object.hasOwn(api, "base")                     // true  (instance field)
Object.hasOwn(api, "get")                      // false (on the prototype)</pre>
<p>שתי השורות האחרונות מראות את זה: <code>base</code> שייך ל-instance, ואת <code>get</code> מצאו צעד אחד למעלה בשרשרת.</p>
<p>לפרטיות אמיתית משתמשים בשדות <code>#private</code>, שהמנוע אוכף. ה-<code>private</code> של TypeScript נעלם אחרי הקומפילציה. ולעולם אל תכתוב ל-<code>Object.prototype</code>. אם ממזגים בלי זהירות JSON של משתמש שמכיל <code>"__proto__"</code>, אפשר להוסיף properties לכל object בתהליך. לזה קוראים <strong>prototype pollution</strong>, וזה כבר הוביל לבאגי RCE אמיתיים בספריות Node.</p>
<blockquote>⚠️ טיפ לפרודקשן: כשממזגים קלט של משתמש לתוך objects, תשתמש ב-<code>Object.create(null)</code> או ב-<code>Map</code>, תדחה מפתחות כמו <code>__proto__</code> ו-<code>constructor</code>, ותבדוק קודם מול schema (למשל zod).</blockquote>
<p>classes יושבים בדרך כלל בקבצים, וקבצים צריכים לייבא זה את זה. ל-JavaScript יש שתי דרכים לעשות את זה, מסיבות היסטוריות.</p>`
      }
    },
    {
      h: { en: "Two module systems in one language", he: "שתי מערכות מודולים בשפה אחת" },
      body: {
        en: `<p>For many years JavaScript had no modules, so Node adopted its own: <strong>CommonJS</strong>, with <code>require</code>. Later the language got official ones, <strong>ES Modules</strong>, with <code>import</code>. Both are still around, and you'll meet both in one project:</p>
<table>
<tr><th></th><th>ES Modules (ESM)</th><th>CommonJS (CJS)</th></tr>
<tr><td>Syntax</td><td><code>import x from "./a.js"</code> / <code>export</code></td><td><code>const x = require("./a")</code> / <code>module.exports</code></td></tr>
<tr><td>Loading</td><td>Static graph, parsed before running; async; top-level <code>await</code></td><td>Synchronous, runs when <code>require</code> is called</td></tr>
<tr><td>Where</td><td>Browsers (<code>&lt;script type="module"&gt;</code>), Node, Deno, Bun</td><td>Node only (the historical default)</td></tr>
<tr><td>Tree shaking</td><td>Yes (imports are static)</td><td>Hard (<code>require</code> can be dynamic)</td></tr>
<tr><td>Node picks it when</td><td><code>.mjs</code>, or <code>"type": "module"</code> in package.json</td><td><code>.cjs</code>, or no <code>"type"</code> field</td></tr>
</table>
<p>The row that matters most is "Loading". ESM imports are known before any code runs. That's why a bundler can remove what nobody imports (tree shaking), and why a module can use <code>await</code> at its top level. A <code>require</code> is an ordinary function call that can appear inside an <code>if</code>, so nobody knows the full picture in advance.</p>
<p>A library that wants to serve both worlds declares two entry points:</p>
<pre>// package.json of a modern library: one entry per world
{
  "type": "module",
  "exports": {
    ".": { "import": "./dist/index.js", "require": "./dist/index.cjs" }
  }
}</pre>
<p>Mixing them used to be painful, and the error <code>ERR_REQUIRE_ESM</code> was famous. Modern Node (22.12+ and every current LTS) can <code>require()</code> an ES module as long as it's synchronous. One that uses top-level <code>await</code> still can't be loaded this way. Two small things change when you move to ESM: import paths need the file extension (<code>"./a.js"</code>), and <code>__dirname</code> becomes <code>import.meta.dirname</code>.</p>
<blockquote>💡 Real world: the "dual package hazard": if a library ships both builds and your app loads one copy via <code>import</code> and another via <code>require</code>, you get two instances (two singletons, two caches, <code>instanceof</code> checks that fail). New code: ESM only, and let the bundler or Node handle the rest.</blockquote>
<p>One word appeared here again and again: <code>await</code>. It hides the last trap, and that's the quietest one.</p>`,
        he: `<p>במשך שנים רבות לא היו ל-JavaScript מודולים, ולכן Node אימצה מערכת משלה: <strong>CommonJS</strong>, עם <code>require</code>. אחר כך השפה קיבלה מערכת רשמית, <strong>ES Modules</strong>, עם <code>import</code>. שתיהן עדיין איתנו, ותפגוש את שתיהן באותו פרויקט:</p>
<table>
<tr><th></th><th>ES Modules (ESM)</th><th>CommonJS (CJS)</th></tr>
<tr><td>תחביר</td><td><code>import x from "./a.js"</code> / <code>export</code></td><td><code>const x = require("./a")</code> / <code>module.exports</code></td></tr>
<tr><td>טעינה</td><td>גרף סטטי שמנותח לפני ההרצה; אסינכרוני; <code>await</code> ברמה העליונה</td><td>סינכרוני, רץ ברגע שקוראים ל-<code>require</code></td></tr>
<tr><td>איפה</td><td>דפדפנים (<code>&lt;script type="module"&gt;</code>), Node, Deno, Bun</td><td>רק Node (ברירת המחדל ההיסטורית)</td></tr>
<tr><td>Tree shaking</td><td>כן (ה-imports סטטיים)</td><td>קשה (<code>require</code> יכול להיות דינמי)</td></tr>
<tr><td>מתי Node בוחר בו</td><td>קובץ <code>.mjs</code>, או <code>"type": "module"</code> ב-package.json</td><td>קובץ <code>.cjs</code>, או כשאין שדה <code>"type"</code></td></tr>
</table>
<p>השורה הכי חשובה היא "טעינה". את ה-imports של ESM מכירים לפני שקוד כלשהו רץ. בגלל זה bundler יכול להסיר מה שאף אחד לא מייבא (tree shaking), ובגלל זה מודול יכול להשתמש ב-<code>await</code> ברמה העליונה. <code>require</code> הוא קריאה רגילה לפונקציה, שיכולה להופיע גם בתוך <code>if</code>, ולכן אף אחד לא מכיר את התמונה המלאה מראש.</p>
<p>ספרייה שרוצה לשרת את שני העולמות מצהירה על שתי נקודות כניסה:</p>
<pre>// package.json of a modern library: one entry per world
{
  "type": "module",
  "exports": {
    ".": { "import": "./dist/index.js", "require": "./dist/index.cjs" }
  }
}</pre>
<p>פעם היה כואב לערבב ביניהן, והשגיאה <code>ERR_REQUIRE_ESM</code> הייתה מפורסמת. Node מודרני (22.12 ומעלה, וכל גרסת LTS נוכחית) יודע לעשות <code>require()</code> למודול ES כל עוד הוא סינכרוני. מודול שמשתמש ב-<code>await</code> ברמה העליונה עדיין לא נטען ככה. שני דברים קטנים משתנים כשעוברים ל-ESM: נתיבי import צריכים סיומת קובץ (<code>"./a.js"</code>), ובמקום <code>__dirname</code> יש <code>import.meta.dirname</code>.</p>
<blockquote>💡 מהשטח: "dual package hazard": אם ספרייה מגיעה בשתי גרסאות build והאפליקציה טוענת עותק אחד דרך <code>import</code> ועותק אחר דרך <code>require</code>, מקבלים שני instances (שני singletons, שני caches, בדיקות <code>instanceof</code> שנכשלות). בקוד חדש: רק ESM, ושה-bundler או Node יטפלו בשאר.</blockquote>
<p>מילה אחת הופיעה כאן שוב ושוב: <code>await</code>. היא מסתירה את המלכודת האחרונה, והיא השקטה מכולן.</p>`
      }
    },
    {
      h: { en: "Somebody has to catch it", he: "מישהו צריך לתפוס את זה" },
      body: {
        en: `<p>A <strong>Promise</strong> stands for a value that will arrive later. It starts as pending, and then becomes fulfilled or rejected, exactly once. An <code>async</code> function always returns a promise, and <code>await</code> pauses only that function while the thread goes on to other work. The bugs here are nearly always about one question: <em>who handles the failure?</em> Here are the four you'll see most:</p>
<pre>// 1. Sequential when it could be parallel (3 x 100 ms = 300 ms)
const a = await getUser(); const b = await getCart(); const c = await getPrices();
// parallel: ~100 ms
const [user, cart, prices] = await Promise.all([getUser(), getCart(), getPrices()]);

// 2. forEach ignores promises: "done" prints before anything is saved
items.forEach(async (i) =&gt; await save(i));
for (const i of items) await save(i);          // sequential, correct
await Promise.all(items.map(save));           // parallel (bound it for big lists!)

// 3. Fire-and-forget with no catch
sendEmail(user);   // if it rejects: unhandledRejection, Node exits with code 1

// 4. Timeouts: every outbound call needs one
const res = await fetch(url, { signal: AbortSignal.timeout(2000) });</pre>
<p>The first one is only slow: three calls that don't depend on each other should start together. The second is worse, because <code>forEach</code> ignores the promises that it gets back. The code continues as if everything was saved, and errors have nobody to go to. In the third, the email is sent without an <code>await</code> or a <code>catch</code>, so a failure becomes an unhandled rejection. The fourth is a habit: every outgoing call gets a timeout.</p>
<p>When something does fail, throw an <code>Error</code> object and not a string, because a string has no stack trace. Add context without losing the original error: <code>throw new Error("load cart failed", { cause: err })</code>. And choose the right combination: <code>Promise.all</code> fails on the first rejection, and <code>Promise.allSettled</code> waits and gives you every result.</p>
<blockquote>⚠️ Production tip: since Node 15 an unhandled promise rejection <strong>crashes the process</strong> by default (<code>--unhandled-rejections=throw</code>). That's a feature: a crash restarts a clean Pod, a swallowed error corrupts state quietly. Log it in <code>process.on("unhandledRejection")</code>, but let it exit. The deeper async traps (bounding concurrency, cancellation) are in the async/await lesson.</blockquote>
<p>Let's close the case we started with. The fix for those order IDs isn't in the browser: the API has to send them as strings, from day one. As for the rest, remember the six habits: <code>===</code>, big IDs as strings, closures keep variables, <code>this</code> belongs to the caller, ESM in new code, and always a <code>catch</code>. Next, go deeper into the last trap with <a href="#/lesson/pr-async-await">the async/await lesson</a>, or see what that one thread does all day in <a href="#/lesson/js-runtime-browser">how the browser runs JavaScript</a>.</p>`,
        he: `<p><strong>Promise</strong> מייצג ערך שיגיע אחר כך. הוא מתחיל כ-pending, ואז הופך ל-fulfilled או ל-rejected, פעם אחת בדיוק. פונקציה <code>async</code> תמיד מחזירה promise, ו-<code>await</code> עוצר רק את הפונקציה הזו בזמן שה-thread ממשיך לעבודה אחרת. הבאגים כאן קשורים כמעט תמיד לשאלה אחת: <em>מי מטפל בכישלון?</em> אלה הארבעה שתפגוש הכי הרבה:</p>
<pre>// 1. Sequential when it could be parallel (3 x 100 ms = 300 ms)
const a = await getUser(); const b = await getCart(); const c = await getPrices();
// parallel: ~100 ms
const [user, cart, prices] = await Promise.all([getUser(), getCart(), getPrices()]);

// 2. forEach ignores promises: "done" prints before anything is saved
items.forEach(async (i) =&gt; await save(i));
for (const i of items) await save(i);          // sequential, correct
await Promise.all(items.map(save));           // parallel (bound it for big lists!)

// 3. Fire-and-forget with no catch
sendEmail(user);   // if it rejects: unhandledRejection, Node exits with code 1

// 4. Timeouts: every outbound call needs one
const res = await fetch(url, { signal: AbortSignal.timeout(2000) });</pre>
<p>הראשון הוא רק איטי: שלוש קריאות שלא תלויות זו בזו צריכות להתחיל ביחד. השני גרוע יותר, כי <code>forEach</code> מתעלם מה-promises שהוא מקבל בחזרה. הקוד ממשיך כאילו הכול נשמר, ולשגיאות אין למי ללכת. בשלישי המייל נשלח בלי <code>await</code> ובלי <code>catch</code>, ולכן כישלון הופך ל-unhandled rejection. השורה הרביעית היא לא באג אלא הרגל: כל קריאה יוצאת מקבלת timeout.</p>
<p>כשמשהו כן נכשל, זורקים object מסוג <code>Error</code> ולא מחרוזת, כי למחרוזת אין stack trace. מוסיפים הקשר בלי לאבד את השגיאה המקורית: <code>throw new Error("load cart failed", { cause: err })</code>. ובוחרים את השילוב הנכון: <code>Promise.all</code> נכשל בדחייה הראשונה, ו-<code>Promise.allSettled</code> מחכה ונותן לך את כל התוצאות.</p>
<blockquote>⚠️ טיפ לפרודקשן: מאז Node 15, דחייה של promise שאף אחד לא טיפל בה <strong>מפילה את התהליך</strong> כברירת מחדל (<code>--unhandled-rejections=throw</code>). זה פיצ'ר: קריסה מעלה Pod נקי, ושגיאה שנבלעה משחיתה state בשקט. תרשום ללוג ב-<code>process.on("unhandledRejection")</code>, אבל תן לתהליך לצאת. המלכודות העמוקות יותר של async (הגבלת מקביליות, ביטול) נמצאות בשיעור על async/await.</blockquote>
<p>בוא נסגור את המקרה שפתחנו בו. התיקון למזהי ההזמנות לא נמצא בדפדפן: ה-API צריך לשלוח אותם כמחרוזות, מהיום הראשון. ולגבי השאר, זכור את ששת ההרגלים: <code>===</code>, מזהים גדולים כמחרוזות, closure שומר משתנים, <code>this</code> שייך למי שקורא, ESM בקוד חדש, ותמיד <code>catch</code>. בהמשך אפשר להעמיק במלכודת האחרונה ב<a href="#/lesson/pr-async-await">שיעור על async/await</a>, או לראות מה ה-thread היחיד הזה עושה כל היום ב<a href="#/lesson/js-runtime-browser">שיעור על איך הדפדפן מריץ JavaScript</a>.</p>`
      }
    }
  ],
  handsOn: [
    { cmd: "node -p \"[0.1 + 0.2, '5' - 1, '5' + 1, Number.MAX_SAFE_INTEGER + 2]\"", what: { en: "See float rounding, coercion and the 2^53 limit in one line (the last value prints 9007199254740992, not ...993).", he: "לראות עיגול של float, coercion ואת גבול ה-2^53 בשורה אחת (הערך האחרון מודפס 9007199254740992 ולא ...993)." } },
    { cmd: "node -e \"for (var i=0;i<3;i++) setTimeout(()=>console.log('var',i)); for (let j=0;j<3;j++) setTimeout(()=>console.log('let',j))\"", what: { en: "Reproduce the classic var-in-a-loop closure bug next to the let version.", he: "לשחזר את באג ה-closure הקלאסי של var בלולאה, ליד הגרסה עם let." } },
    { cmd: "node -e \"Promise.reject(new Error('nobody caught me')); setTimeout(()=>console.log('never printed'),100)\"; echo exit=$?", what: { en: "Watch an unhandled rejection kill the process with exit code 1 before the timer fires.", he: "לראות דחייה שלא טופלה הורגת את התהליך עם exit code 1 לפני שה-timer רץ." } },
    { cmd: "node --input-type=module -e \"const r = await fetch('https://example.org', { signal: AbortSignal.timeout(1) }).catch(e => e.name); console.log(r)\"", what: { en: "Top-level await in ESM plus a 1 ms timeout: prints TimeoutError.", he: "await ברמה העליונה ב-ESM ועוד timeout של 1 ms: מודפס TimeoutError." } }
  ],
  mnemonic: {
    en: "\"Triple-equals, safe-integers, closures-keep, call-site-this, ESM-first, always-catch.\" Six habits, most of the bugs gone.",
    he: "\"שלושה שווים, מספרים בטוחים, closure זוכר, this לפי הקורא, ESM קודם, תמיד catch.\" שישה הרגלים, ורוב הבאגים נעלמים."
  },
  pitfalls: [
    { en: "Using || for defaults: `port || 3000` turns a valid 0 into 3000 and `name || 'anon'` eats an empty string on purpose. Use ?? unless you really mean 'any falsy value'.", he: "שימוש ב-|| לברירות מחדל: <code>port || 3000</code> הופך 0 תקין ל-3000, ו-<code>name || 'anon'</code> בולע מחרוזת ריקה שהייתה בכוונה. תשתמש ב-?? אלא אם אתה באמת מתכוון ל-'כל ערך falsy'." },
    { en: "Passing a class method as a callback (`button.addEventListener('click', this.onClick)`) and losing `this`. Use an arrow function, `.bind`, or a class-field arrow method.", he: "העברת מתודה של class כ-callback (<code>button.addEventListener('click', this.onClick)</code>) ואיבוד ה-this. תשתמש ב-arrow function, ב-<code>.bind</code>, או במתודה שמוגדרת כשדה arrow ב-class." },
    { en: "Large integer IDs as JSON numbers. They round silently above 2^53; the bug appears months later when IDs grow. Send them as strings from day one.", he: "מזהים גדולים כמספרים ב-JSON. מעל 2^53 הם מתעגלים בשקט, והבאג מופיע חודשים אחר כך כשהמזהים גדלים. תשלח אותם כמחרוזות מהיום הראשון." },
    { en: "`await` inside `forEach`. forEach doesn't wait for promises, so the function returns before the work is done and errors become unhandled rejections.", he: "<code>await</code> בתוך <code>forEach</code>. ה-forEach לא מחכה ל-promises, אז הפונקציה חוזרת לפני שהעבודה הסתיימה, והשגיאות הופכות ל-unhandled rejections." }
  ],
  interview: [
    {
      q: { en: "What does `this` refer to inside a method passed to setTimeout, and how do you fix it?", he: "על מה מצביע this בתוך מתודה שמועברת ל-setTimeout, ואיך מתקנים?" },
      a: { en: "`this` is set by the call site. setTimeout calls the function without your object: in a browser `this` is `window`, and in Node it's the Timeout object. So `this.base` is quietly undefined. A bare call such as `fn()` in strict code (modules, classes) gives `this === undefined` and the error 'Cannot read properties of undefined'. Fixes: wrap in an arrow (`() => obj.m()`), bind (`obj.m.bind(obj)`), or define the method as a class-field arrow so it captures the instance.", he: "this נקבע לפי מי שקורא לפונקציה. setTimeout קורא לה בלי ה-object שלך: בדפדפן ה-this הוא <code>window</code>, וב-Node הוא ה-object של ה-Timeout. לכן <code>this.base</code> הוא undefined בשקט. קריאה חשופה כמו <code>fn()</code> בקוד strict (מודולים, classes) נותנת <code>this === undefined</code> ואת השגיאה 'Cannot read properties of undefined'. תיקונים: לעטוף ב-arrow (<code>() => obj.m()</code>), לעשות bind (<code>obj.m.bind(obj)</code>), או להגדיר את המתודה כשדה arrow ב-class כך שהיא תופסת את ה-instance." }
    },
    {
      q: { en: "Why would a service lose precision on user IDs, and how do you prevent it?", he: "למה שירות יאבד דיוק במזהי משתמשים, ואיך מונעים את זה?" },
      a: { en: "JS numbers are IEEE-754 doubles, exact only up to 2^53−1. A 64-bit ID parsed with JSON.parse is rounded silently. Prevent it at the contract: serialize 64-bit IDs as strings, or use a parser with BigInt support (or JSON.parse's source-text access) when you can't change the producer. Treat IDs as opaque strings in the frontend.", he: "מספרים ב-JS הם doubles של IEEE-754, מדויקים רק עד 2^53−1. מזהה של 64 ביט שעובר JSON.parse מתעגל בשקט. מונעים את זה בחוזה: מסדרים מזהים של 64 ביט כמחרוזות, או משתמשים ב-parser שתומך ב-BigInt (או בגישה לטקסט המקור של JSON.parse) כשאי אפשר לשנות את הצד ששולח. ב-frontend מתייחסים למזהים כמחרוזות אטומות." }
    },
    {
      q: { en: "ESM vs CommonJS: what actually differs, and what breaks when you mix them?", he: "ESM מול CommonJS: מה באמת שונה, ומה נשבר כשמערבבים?" },
      a: { en: "ESM is static and async (parsed into a graph before running, supports top-level await and tree shaking); CJS is synchronous and evaluated at require time. Mixing causes ERR_REQUIRE_ESM (mostly solved by require(esm) in current Node for modules without top-level await), missing __dirname, default-export interop surprises, and the dual-package hazard where two copies of a library exist at once.", he: "ESM סטטי ואסינכרוני (מנותח לגרף לפני ההרצה, תומך ב-await ברמה העליונה וב-tree shaking); CJS סינכרוני ומורץ ברגע ה-require. ערבוב גורם ל-ERR_REQUIRE_ESM (נפתר ברובו עם require(esm) ב-Node הנוכחי, למודולים בלי await ברמה העליונה), להיעדר __dirname, להפתעות ב-default export, ול-dual package hazard, שבו יש שני עותקים של אותה ספרייה בו זמנית." }
    }
  ],
  quiz: [
    {
      q: { en: "What does `0 || 5` return, and what does `0 ?? 5` return?", he: "מה מחזיר <code>0 || 5</code>, ומה מחזיר <code>0 ?? 5</code>?" },
      options: [
        { en: "5 and 5", he: "5 ו-5" },
        { en: "5 and 0", he: "5 ו-0" },
        { en: "0 and 0", he: "0 ו-0" },
        { en: "0 and 5", he: "0 ו-5" }
      ],
      answer: 1,
      explain: { en: "|| falls through on any falsy value (0, '', false, null, undefined, NaN). ?? falls through only on null or undefined, so a real 0 is kept.", he: "|| עובר הלאה על כל ערך falsy (0, '', false, null, undefined, NaN). ?? עובר הלאה רק על null או undefined, אז 0 אמיתי נשמר." }
    },
    {
      q: { en: "`for (var i = 0; i < 3; i++) setTimeout(() => console.log(i))` prints:", he: "<code>for (var i = 0; i &lt; 3; i++) setTimeout(() =&gt; console.log(i))</code> מדפיס:" },
      options: [
        { en: "0 1 2", he: "0 1 2" },
        { en: "3 3 3", he: "3 3 3" },
        { en: "undefined three times", he: "undefined שלוש פעמים" },
        { en: "A ReferenceError", he: "ReferenceError" }
      ],
      answer: 1,
      explain: { en: "var creates one function-scoped i shared by all three closures; by the time the timers run the loop finished and i is 3. let creates a fresh binding per iteration and prints 0 1 2.", he: "var יוצר i אחד ברמת הפונקציה שמשותף לשלושת ה-closures; כשה-timers רצים הלולאה כבר הסתיימה ו-i שווה 3. let יוצר binding חדש בכל איטרציה ומדפיס 0 1 2." }
    },
    {
      q: { en: "A backend returns `{\"id\": 9007199254740993}`. What does the browser see after JSON.parse?", he: "Backend מחזיר <code>{\"id\": 9007199254740993}</code>. מה הדפדפן רואה אחרי JSON.parse?" },
      options: [
        { en: "A SyntaxError", he: "SyntaxError" },
        { en: "A BigInt 9007199254740993n", he: "BigInt בערך 9007199254740993n" },
        { en: "9007199254740992, silently wrong", he: "9007199254740992, שגוי בשקט" },
        { en: "The string \"9007199254740993\"", he: "המחרוזת \"9007199254740993\"" }
      ],
      answer: 2,
      explain: { en: "It's above Number.MAX_SAFE_INTEGER, so it's rounded to the nearest representable double with no error. Send such IDs as strings.", he: "הוא מעל Number.MAX_SAFE_INTEGER, אז הוא מתעגל ל-double הקרוב ביותר בלי שום שגיאה. מזהים כאלה שולחים כמחרוזות." }
    },
    {
      q: { en: "In Node 24, what happens by default when a promise rejects and nobody handles it?", he: "ב-Node 24, מה קורה כברירת מחדל כש-promise נדחה ואף אחד לא מטפל בו?" },
      options: [
        { en: "Nothing, it's silently ignored", he: "כלום, מתעלמים ממנו בשקט" },
        { en: "A warning is printed and the process keeps running", he: "מודפסת אזהרה והתהליך ממשיך לרוץ" },
        { en: "The process crashes with exit code 1", he: "התהליך קורס עם exit code 1" },
        { en: "The promise is retried once", he: "ה-promise מנוסה שוב פעם אחת" }
      ],
      answer: 2,
      explain: { en: "Since Node 15 the default mode is --unhandled-rejections=throw: the rejection is raised as an uncaught exception and the process exits. Before Node 15 it only warned.", he: "מאז Node 15 ברירת המחדל היא --unhandled-rejections=throw: הדחייה נזרקת כ-exception שלא נתפס והתהליך יוצא. לפני Node 15 הייתה רק אזהרה." }
    }
  ],
  related: ["pr-async-await", "pr-event-loop", "transpilers-bundlers", "ts-platform-toolbox", "js-whats-new"]
});

/* ------------------------------------------------------------------ */
/* 2. How the browser runs JavaScript                                   */
/* ------------------------------------------------------------------ */
INFRA.lessons.push({
  id: "js-runtime-browser",
  track: "web",
  order: 2,
  icon: "🖥️",
  level: 2,
  minutes: 20,
  title: { en: "How the Browser Runs JavaScript: Event Loop, Rendering and Core Web Vitals", he: "איך הדפדפן מריץ JavaScript: event loop, רינדור ו-Core Web Vitals" },
  tldr: {
    en: "Your JavaScript, style recalculation, layout and paint all share one main thread. At 60 Hz a frame has 16.7 ms; any task over 50 ms is a long task that delays the next click and hurts INP. Keep tasks short (yield, split, move CPU work to a Web Worker), animate only transform and opacity, and measure LCP ≤ 2.5 s, INP ≤ 200 ms and CLS ≤ 0.1 at p75 from real users.",
    he: "ה-JavaScript שלך, חישוב ה-style, ה-layout וה-paint חולקים כולם main thread אחד. ב-60 Hz יש לפריים 16.7 ms; כל task מעל 50 ms הוא long task שמעכב את הקליק הבא ופוגע ב-INP. תשמור על tasks קצרים (yield, פיצול, עבודת CPU ל-Web Worker), תעשה אנימציה רק ל-transform ול-opacity, ותמדוד LCP ≤ 2.5 s, INP ≤ 200 ms ו-CLS ≤ 0.1 ב-p75 ממשתמשים אמיתיים."
  },
  intro: {
    en: `<p>The Lighthouse score is 98, and somebody has already posted it in the team channel. The same week, users write that the page "freezes" when they click the filter button. You try it on your laptop and it feels fine. You try it on an ordinary phone, and the button really does nothing for a second.</p>
<p>Both reports are true. To see how, we need to know what the browser does between a click and the next picture on the screen. We'll start with the one worker who does everything, learn how to give him shorter jobs, and finish with the metrics that would have shown the problem before the users did.</p>`,
    he: `<p>הציון ב-Lighthouse הוא 98, ומישהו כבר פרסם אותו בערוץ של הצוות. באותו שבוע משתמשים כותבים שהדף "קופא" כשהם לוחצים על כפתור הסינון. אתה מנסה בלפטופ שלך וזה מרגיש בסדר. אתה מנסה בטלפון רגיל, והכפתור באמת לא עושה כלום במשך שנייה.</p>
<p>שני הדיווחים נכונים. כדי להבין איך, צריך לדעת מה הדפדפן עושה בין קליק לבין התמונה הבאה על המסך. נתחיל בעובד היחיד שעושה את הכול, נלמד לתת לו עבודות קצרות יותר, ונסיים במדדים שהיו מראים את הבעיה לפני המשתמשים.</p>`
  },
  analogy: {
    en: "The main thread is a one-person food truck. The same cook takes orders (input), cooks (your JavaScript), plates the dish (style and layout) and hands it out the window (paint). If he spends 400 ms slow-cooking one order, the queue at the window just stands there: nobody gets served and nobody can even place an order. A Web Worker is a second cook in a back kitchen: he can cook, but he can't touch the window; he passes plates through a hatch (postMessage).",
    he: "ה-main thread הוא food truck עם עובד אחד. אותו טבח לוקח הזמנות (input), מבשל (ה-JavaScript שלך), מסדר את המנה בצלחת (style ו-layout) ומגיש מהחלון (paint). אם הוא מבשל הזמנה אחת 400 ms, כל התור ליד החלון פשוט עומד: אף אחד לא מקבל אוכל ואף אחד לא יכול אפילו להזמין. Web Worker הוא טבח שני במטבח האחורי: הוא יכול לבשל, אבל אסור לו לגעת בחלון; הוא מעביר צלחות דרך אשנב (postMessage)."
  },
  sections: [
    {
      h: { en: "One worker does everything", he: "עובד אחד עושה הכול" },
      body: {
        en: `<p>Your JavaScript, the handling of clicks and the drawing of the page share one thread, the <strong>main thread</strong>. The browser gives it work in a loop. In a simplified form, each round goes like this:</p>
<ol>
<li>Take <strong>one task</strong>, such as a click handler, a timer, a network callback or a <code>postMessage</code>, and run it to the end.</li>
<li>Run <strong>all the microtasks</strong> that are waiting: promise reactions, the code after an <code>await</code>, <code>queueMicrotask</code>, MutationObserver.</li>
<li>If it's time for a new frame, run the <code>requestAnimationFrame</code> callbacks, calculate <strong>style, layout and paint</strong>, and hand the layers to the compositor. At 60 Hz that is about every 16.7 ms, and at 120 Hz every 8.3 ms.</li>
</ol>
<p>The important word is <em>between</em>. The page can be drawn only between tasks. While your code runs there is no paint, no response to input and no scrolling on the main thread. That single sentence explains most performance problems, including this one:</p>
<pre>button.onclick = () =&gt; {
  spinner.hidden = false;      // you expect the spinner to show...
  const r = heavySort(rows);   // ...but this takes 800 ms on the main thread
  render(r);
};                             // the spinner is painted AFTER the sort: never seen</pre>
<p>We asked to show a spinner, but the browser had no chance to draw it. By the time the task ended the work was done, and the user saw 800 ms of nothing.</p>
<p>Promises don't help here. All the microtasks run before the frame, so a chain of promises that keeps adding promises blocks the page just as well as a long loop. (The exact order of nextTick, promises and timers, and how Node's libuv phases differ, is in <a href="#/lesson/pr-event-loop">the event loop lesson</a>.)</p>
<blockquote>💡 Real world: a mid-range Android phone runs JavaScript 3 to 5 times slower than a developer's MacBook. A handler that takes 40 ms on your laptop is a 150 ms long task for a big slice of your users. Test with DevTools CPU throttling at 4x or 6x.</blockquote>
<p>This is why the page felt fine on your laptop. Now let's look at step 3, because drawing costs time too.</p>`,
        he: `<p>ה-JavaScript שלך, הטיפול בקליקים והציור של הדף חולקים thread אחד, ה-<strong>main thread</strong>. הדפדפן נותן לו עבודה בלולאה. בפישוט, כל סיבוב נראה כך:</p>
<ol>
<li>לוקחים <strong>task אחד</strong>, כמו handler של קליק, timer, callback של רשת או <code>postMessage</code>, ומריצים אותו עד הסוף.</li>
<li>מריצים את <strong>כל ה-microtasks</strong> שמחכים: תגובות של promise, הקוד שאחרי <code>await</code>, <code>queueMicrotask</code>, MutationObserver.</li>
<li>אם הגיע הזמן לפריים חדש, מריצים את ה-callbacks של <code>requestAnimationFrame</code>, מחשבים <strong>style, layout ו-paint</strong>, ומעבירים את השכבות ל-compositor. ב-60 Hz זה קורה בערך כל 16.7 ms, וב-120 Hz כל 8.3 ms.</li>
</ol>
<p>המילה החשובה היא <em>בין</em>. אפשר לצייר את הדף רק בין tasks. בזמן שהקוד שלך רץ אין paint, אין תגובה ל-input ואין גלילה ב-main thread. המשפט הזה לבדו מסביר את רוב בעיות הביצועים, כולל זו:</p>
<pre>button.onclick = () =&gt; {
  spinner.hidden = false;      // you expect the spinner to show...
  const r = heavySort(rows);   // ...but this takes 800 ms on the main thread
  render(r);
};                             // the spinner is painted AFTER the sort: never seen</pre>
<p>ביקשנו להציג spinner, אבל לדפדפן לא הייתה הזדמנות לצייר אותו. כשה-task הסתיים העבודה כבר נגמרה, והמשתמש ראה 800 ms של כלום.</p>
<p>גם promises לא עוזרים כאן. כל ה-microtasks רצים לפני הפריים, ולכן שרשרת promises שמוסיפה עוד ועוד promises חוסמת את הדף בדיוק כמו לולאה ארוכה. (הסדר המדויק של nextTick, promises ו-timers, ואיך השלבים של libuv ב-Node שונים, נמצא ב<a href="#/lesson/pr-event-loop">שיעור על event loop</a>.)</p>
<blockquote>💡 מהשטח: טלפון Android בינוני מריץ JavaScript פי 3 עד 5 יותר לאט מ-MacBook של מפתח. handler שלוקח 40 ms על הלפטופ שלך הוא long task של 150 ms לחלק גדול מהמשתמשים. תבדוק עם CPU throttling של 4x או 6x ב-DevTools.</blockquote>
<p>בגלל זה הדף הרגיש בסדר בלפטופ שלך. עכשיו נסתכל על צעד 3, כי גם ציור עולה זמן.</p>`
      }
    },
    {
      h: { en: "From HTML to pixels", he: "מ-HTML לפיקסלים" },
      body: {
        en: `<p>The browser turns HTML into a tree called the <strong>DOM</strong>, and CSS into a similar one called the <strong>CSSOM</strong>. From these two it builds each frame in four stages. The right-hand column is the useful one, because it tells you which change wakes up which stage:</p>
<table>
<tr><th>Stage</th><th>What it does</th><th>Triggered by changing</th></tr>
<tr><td>Style</td><td>Which CSS rules apply to each element</td><td>classes, inline styles</td></tr>
<tr><td>Layout</td><td>Geometry: position and size of every box</td><td>width, height, top, font-size, adding DOM nodes</td></tr>
<tr><td>Paint</td><td>Fill pixels into layers (text, colors, shadows)</td><td>color, background, box-shadow</td></tr>
<tr><td>Composite</td><td>GPU stacks the layers, on the compositor thread</td><td><code>transform</code>, <code>opacity</code> only</td></tr>
</table>
<p>The stages run in order, so waking up an early one also pays for those after it. Animating <code>top</code> or <code>width</code> recalculates the layout in every frame. Animating <code>transform</code> or <code>opacity</code> skips layout and paint, and because the compositor has its own thread, it can stay smooth even while the main thread is busy.</p>
<p>There is also a way to pay for layout many times in one frame without noticing. If you change a style and right after it ask for a size (<code>offsetHeight</code>, <code>getBoundingClientRect()</code>), the browser must calculate the layout immediately in order to answer. In a loop this is called <strong>layout thrashing</strong>:</p>
<pre>// BAD: read-write-read-write, forced layout on every iteration
for (const el of cards) el.style.height = el.parentNode.offsetHeight + "px";
// GOOD: batch all reads, then all writes
const hs = cards.map(el =&gt; el.parentNode.offsetHeight);
cards.forEach((el, i) =&gt; { el.style.height = hs[i] + "px"; });</pre>
<p>Both versions do the same thing. The first makes the browser calculate the layout once per card, and the second only once.</p>
<p>Finally, loading can block drawing as well. CSS in the <code>&lt;head&gt;</code> holds back the first paint, and a plain <code>&lt;script src&gt;</code> stops the parsing of the HTML. Add <code>defer</code>, which runs scripts in order after parsing, or use <code>type="module"</code>, which is deferred by default. Keep <code>async</code> for independent scripts such as analytics.</p>
<blockquote>⚠️ Production tip: in the DevTools Performance panel, purple "Recalculate Style / Layout" blocks with a red corner and the warning "Forced reflow" point straight at thrashing code.</blockquote>
<p>Our filter button, though, has no fancy animation. It simply does too much work in one task.</p>`,
        he: `<p>הדפדפן הופך HTML לעץ שנקרא <strong>DOM</strong>, ו-CSS לעץ דומה שנקרא <strong>CSSOM</strong>. משניהם הוא בונה כל פריים בארבעה שלבים. העמודה השלישית היא השימושית, כי היא אומרת איזה שינוי מעיר איזה שלב:</p>
<table>
<tr><th>שלב</th><th>מה הוא עושה</th><th>מה מפעיל אותו</th></tr>
<tr><td>Style</td><td>אילו חוקי CSS חלים על כל אלמנט</td><td>classes, inline styles</td></tr>
<tr><td>Layout</td><td>גאומטריה: מיקום וגודל של כל קופסה</td><td>width, height, top, font-size, הוספת צמתי DOM</td></tr>
<tr><td>Paint</td><td>מילוי פיקסלים בשכבות (טקסט, צבעים, צללים)</td><td>color, background, box-shadow</td></tr>
<tr><td>Composite</td><td>ה-GPU מרכיב את השכבות, ב-compositor thread</td><td>רק <code>transform</code> ו-<code>opacity</code></td></tr>
</table>
<p>השלבים רצים לפי הסדר, ולכן מי שמעיר שלב מוקדם משלם גם על אלה שאחריו. אנימציה של <code>top</code> או <code>width</code> מחשבת את ה-layout מחדש בכל פריים. אנימציה של <code>transform</code> או <code>opacity</code> מדלגת על layout ועל paint, ומכיוון של-compositor יש thread משלו, היא יכולה להישאר חלקה גם כשה-main thread עסוק.</p>
<p>יש גם דרך לשלם על layout הרבה פעמים בפריים אחד בלי לשים לב. אם משנים style ומיד אחר כך שואלים על גודל (<code>offsetHeight</code>, <code>getBoundingClientRect()</code>), הדפדפן חייב לחשב את ה-layout מיד כדי לענות. כשזה קורה בלולאה קוראים לזה <strong>layout thrashing</strong>:</p>
<pre>// BAD: read-write-read-write, forced layout on every iteration
for (const el of cards) el.style.height = el.parentNode.offsetHeight + "px";
// GOOD: batch all reads, then all writes
const hs = cards.map(el =&gt; el.parentNode.offsetHeight);
cards.forEach((el, i) =&gt; { el.style.height = hs[i] + "px"; });</pre>
<p>שתי הגרסאות עושות אותו דבר. בראשונה הדפדפן מחשב layout פעם אחת לכל כרטיס, ובשנייה רק פעם אחת בסך הכול.</p>
<p>ולבסוף, גם טעינה יכולה לחסום ציור. CSS בתוך <code>&lt;head&gt;</code> מעכב את ה-paint הראשון, ו-<code>&lt;script src&gt;</code> רגיל עוצר את ניתוח ה-HTML. הוסף <code>defer</code>, שמריץ את הסקריפטים לפי הסדר אחרי הניתוח, או השתמש ב-<code>type="module"</code>, שהוא deferred כברירת מחדל. את <code>async</code> שומרים לסקריפטים עצמאיים כמו analytics.</p>
<blockquote>⚠️ טיפ לפרודקשן: בפאנל Performance של DevTools, בלוקים סגולים של "Recalculate Style / Layout" עם משולש אדום והאזהרה "Forced reflow" מצביעים ישר על הקוד שעושה thrashing.</blockquote>
<p>אבל לכפתור הסינון שלנו אין שום אנימציה מיוחדת. הוא פשוט עושה יותר מדי עבודה ב-task אחד.</p>`
      }
    },
    {
      h: { en: "Making the long job shorter", he: "לקצר את העבודה הארוכה" },
      body: {
        en: `<p>Any task over <strong>50 ms</strong> is called a <strong>long task</strong>, because a user who clicks during it feels the wait. There are three ways to deal with one, and it's worth trying them in this order.</p>
<p><strong>Do less.</strong> Nobody can read 10,000 rows, so render only those on the screen (virtualization). Wait until the user stops typing before you search (debounce). Don't re-render components that haven't changed.</p>
<p><strong>Take breaks.</strong> If the work is really needed, cut it into pieces and let the browser breathe between them. This is called yielding:</p>
<pre>async function processAll(items) {
  for (let i = 0; i &lt; items.length; i++) {
    process(items[i]);
    if (i % 200 === 0) await yieldToMain();
  }
}
function yieldToMain() {
  if (globalThis.scheduler?.yield) return scheduler.yield(); // keeps priority
  return new Promise(r =&gt; setTimeout(r, 0));                 // fallback
}</pre>
<p>After every 200 items the function stops, and the browser can handle a click or draw a frame before it continues. <code>scheduler.yield</code> is the better choice where it exists, since the rest of your work keeps its priority in the queue. And beware of a popular mistake: <code>await Promise.resolve()</code> is <em>not</em> a break. It's a microtask, so it runs before the browser gets a chance to draw.</p>
<p><strong>Move the work elsewhere.</strong> A <strong>Web Worker</strong> is a real operating system thread with its own event loop. It has no access to the DOM, so it calculates and sends back the answer:</p>
<pre>// main.js
const w = new Worker(new URL("./parse.worker.js", import.meta.url), { type: "module" });
w.postMessage(csvArrayBuffer, [csvArrayBuffer]);   // transfer, not copy
w.onmessage = (e) =&gt; render(e.data);

// parse.worker.js
self.onmessage = (e) =&gt; self.postMessage(parseCsv(e.data));</pre>
<p>Messages sent with <code>postMessage</code> are <em>copied</em> (structured clone), which takes time for large data. That's why the <code>ArrayBuffer</code> also appears in the second argument: it is <em>transferred</em> instead. Nothing is copied, and the main thread loses its access to it.</p>
<blockquote>💡 Real world: <code>SharedArrayBuffer</code> (real shared memory between workers, used by WASM threads and tools like ffmpeg.wasm) is only available on <strong>cross-origin isolated</strong> pages: the server must send <code>Cross-Origin-Opener-Policy: same-origin</code> and <code>Cross-Origin-Embedder-Policy: require-corp</code>. That's a header change on your CDN, not a code change.</blockquote>
<p>We know how to fix the button. But how could we have known about it before the users wrote to us?</p>`,
        he: `<p>כל task שארוך מ-<strong>50 ms</strong> נקרא <strong>long task</strong>, כי מי שלוחץ בזמן שהוא רץ מרגיש את ההמתנה. יש שלוש דרכים לטפל בו, וכדאי לנסות אותן בסדר הזה.</p>
<p><strong>לעשות פחות.</strong> אף אחד לא יכול לקרוא 10,000 שורות, אז מרנדרים רק את אלה שעל המסך (virtualization). מחכים שהמשתמש יפסיק להקליד לפני שמחפשים (debounce). לא מרנדרים מחדש קומפוננטות שלא השתנו.</p>
<p><strong>לקחת הפסקות.</strong> אם העבודה באמת נחוצה, חותכים אותה לחתיכות ונותנים לדפדפן לנשום ביניהן. לזה קוראים yield, כלומר לוותר על התור:</p>
<pre>async function processAll(items) {
  for (let i = 0; i &lt; items.length; i++) {
    process(items[i]);
    if (i % 200 === 0) await yieldToMain();
  }
}
function yieldToMain() {
  if (globalThis.scheduler?.yield) return scheduler.yield(); // keeps priority
  return new Promise(r =&gt; setTimeout(r, 0));                 // fallback
}</pre>
<p>אחרי כל 200 פריטים הפונקציה עוצרת, והדפדפן יכול לטפל בקליק או לצייר פריים לפני שהיא ממשיכה. <code>scheduler.yield</code> עדיף במקומות שבהם הוא קיים, כי המשך העבודה שלך שומר על העדיפות שלו בתור. והיזהר מטעות נפוצה: <code>await Promise.resolve()</code> הוא <em>לא</em> הפסקה. זה microtask, ולכן הוא רץ לפני שלדפדפן יש הזדמנות לצייר.</p>
<p><strong>להעביר את העבודה למקום אחר.</strong> <strong>Web Worker</strong> הוא thread אמיתי של מערכת ההפעלה, עם event loop משלו. אין לו גישה ל-DOM, ולכן הוא מחשב ושולח בחזרה את התשובה:</p>
<pre>// main.js
const w = new Worker(new URL("./parse.worker.js", import.meta.url), { type: "module" });
w.postMessage(csvArrayBuffer, [csvArrayBuffer]);   // transfer, not copy
w.onmessage = (e) =&gt; render(e.data);

// parse.worker.js
self.onmessage = (e) =&gt; self.postMessage(parseCsv(e.data));</pre>
<p>הודעות שנשלחות עם <code>postMessage</code> <em>מועתקות</em> (structured clone), וזה לוקח זמן כשהמידע גדול. בגלל זה ה-<code>ArrayBuffer</code> מופיע גם בארגומנט השני: הוא <em>מועבר</em> (transfer) ולא מועתק. שום דבר לא משוכפל, וה-main thread מאבד את הגישה אליו.</p>
<blockquote>💡 מהשטח: <code>SharedArrayBuffer</code> (זיכרון משותף אמיתי בין workers, ש-WASM threads וכלים כמו ffmpeg.wasm צריכים) זמין רק בדפים שהם <strong>cross-origin isolated</strong>: השרת חייב לשלוח <code>Cross-Origin-Opener-Policy: same-origin</code> ו-<code>Cross-Origin-Embedder-Policy: require-corp</code>. זה שינוי headers ב-CDN, לא שינוי קוד.</blockquote>
<p>אנחנו יודעים איך לתקן את הכפתור. אבל איך היינו יכולים לדעת עליו לפני שהמשתמשים כתבו לנו?</p>`
      }
    },
    {
      h: { en: "Why the score was 98 and the users were right", he: "למה הציון היה 98 והמשתמשים צדקו" },
      body: {
        en: `<p>Google defines three metrics that describe what a user feels, the <strong>Core Web Vitals</strong>. They are judged at the <strong>75th percentile</strong> of real page loads, separately for mobile and desktop. In other words, three visits out of four should be at least this good:</p>
<table>
<tr><th>Metric</th><th>Measures</th><th>Good</th><th>Poor</th><th>Usual fixes</th></tr>
<tr><td>LCP (Largest Contentful Paint)</td><td>When the main content (hero image, headline) is painted</td><td>≤ 2.5 s</td><td>&gt; 4 s</td><td>Fast TTFB/CDN, preload the hero image, <code>fetchpriority="high"</code>, SSR instead of a blank SPA shell</td></tr>
<tr><td>INP (Interaction to Next Paint)</td><td>Worst-ish delay from click/tap/key to the next frame, over the whole visit</td><td>≤ 200 ms</td><td>&gt; 500 ms</td><td>Break long tasks, less JS on load, cheaper re-renders</td></tr>
<tr><td>CLS (Cumulative Layout Shift)</td><td>How much visible content jumps around</td><td>≤ 0.1</td><td>&gt; 0.25</td><td><code>width</code>/<code>height</code> on images, reserve space for ads and banners, <code>font-display</code> + size-adjusted fallback fonts</td></tr>
</table>
<p>The middle one is our button. INP measures the time from an interaction to the next frame, during the whole visit. It replaced an older metric, FID, in March 2024.</p>
<p>Lighthouse didn't show it because it can't. It runs once, on one emulated device, and nobody clicks. That is <strong>lab data</strong>, which is great for debugging. The truth about your users is <strong>field data</strong>. One source is CrUX, which collects from Chrome users over a 28-day window and is what Google Search uses. The other is your own measurement, <strong>RUM</strong> (real user monitoring), and it takes only a few lines:</p>
<pre>import { onLCP, onINP, onCLS } from "web-vitals";
const send = (m) =&gt; navigator.sendBeacon("/rum", JSON.stringify(
  { name: m.name, value: m.value, rating: m.rating, page: location.pathname }));
onLCP(send); onINP(send); onCLS(send);</pre>
<p><code>sendBeacon</code> delivers the numbers even if the user is already leaving the page. INP is the hard one for single-page applications, because hydration and large re-renders right after loading make the <em>first</em> clicks slow. The "attribution" build of web-vitals also tells you which element and which script were responsible.</p>
<blockquote>💡 Real world: Lighthouse score 98 on the CI laptop, CrUX INP at p75 = 380 ms on mobile. The cause: a 600 KB analytics + tag-manager bundle doing work on every click. Moving it behind <code>requestIdleCallback</code> and deferring third-party tags brought INP to 170 ms. Always look at field p75, per device class.</blockquote>
<p>There's one more kind of slowness that no single click reveals. It grows during the day.</p>`,
        he: `<p>Google מגדירה שלושה מדדים שמתארים מה המשתמש מרגיש, ה-<strong>Core Web Vitals</strong>. הם נבחנים ב<strong>אחוזון 75</strong> של טעינות אמיתיות, בנפרד למובייל ולדסקטופ. במילים אחרות, שלושה ביקורים מתוך ארבעה צריכים להיות טובים לפחות כמו המספרים האלה:</p>
<table>
<tr><th>מדד</th><th>מה הוא מודד</th><th>טוב</th><th>גרוע</th><th>תיקונים נפוצים</th></tr>
<tr><td>LCP (Largest Contentful Paint)</td><td>מתי התוכן המרכזי (תמונת ה-hero, הכותרת) מצויר</td><td>≤ 2.5 s</td><td>&gt; 4 s</td><td>TTFB מהיר ו-CDN, preload לתמונת ה-hero, <code>fetchpriority="high"</code>, SSR במקום מעטפת SPA ריקה</td></tr>
<tr><td>INP (Interaction to Next Paint)</td><td>העיכוב (כמעט הגרוע ביותר) מקליק, נגיעה או מקש ועד הפריים הבא, לאורך כל הביקור</td><td>≤ 200 ms</td><td>&gt; 500 ms</td><td>לפרק long tasks, פחות JS בטעינה, רינדור מחדש זול יותר</td></tr>
<tr><td>CLS (Cumulative Layout Shift)</td><td>כמה תוכן גלוי קופץ ממקומו</td><td>≤ 0.1</td><td>&gt; 0.25</td><td><code>width</code>/<code>height</code> לתמונות, לשריין מקום לפרסומות ולבאנרים, <code>font-display</code> ופונטי fallback מותאמי גודל</td></tr>
</table>
<p>המדד האמצעי הוא הכפתור שלנו. INP מודד את הזמן מאינטראקציה ועד הפריים הבא, לאורך כל הביקור. הוא החליף מדד ישן יותר, FID, במרץ 2024.</p>
<p>Lighthouse לא הראה את זה כי הוא לא יכול. הוא רץ פעם אחת, על מכשיר מדומה אחד, ואף אחד לא לוחץ שם. זה <strong>lab data</strong>, והוא מעולה לדיבוג. האמת על המשתמשים שלך היא <strong>field data</strong>. מקור אחד הוא CrUX, שאוסף ממשתמשי Chrome בחלון של 28 יום, וזה מה ש-Google Search משתמש בו. המקור השני הוא מדידה משלך, <strong>RUM</strong> (קיצור של real user monitoring), וצריך בשבילה רק כמה שורות:</p>
<pre>import { onLCP, onINP, onCLS } from "web-vitals";
const send = (m) =&gt; navigator.sendBeacon("/rum", JSON.stringify(
  { name: m.name, value: m.value, rating: m.rating, page: location.pathname }));
onLCP(send); onINP(send); onCLS(send);</pre>
<p>הפונקציה <code>sendBeacon</code> מעבירה את המספרים גם אם המשתמש כבר עוזב את הדף. INP הוא המדד הקשה לאפליקציות SPA, כי hydration ו-re-renders גדולים מיד אחרי הטעינה הופכים את הקליקים <em>הראשונים</em> לאיטיים. גרסת ה-"attribution" של web-vitals גם אומרת לך איזה אלמנט ואיזה script אחראים.</p>
<blockquote>💡 מהשטח: ציון Lighthouse של 98 על הלפטופ של ה-CI, ו-INP ב-p75 של 380 ms במובייל לפי CrUX. הסיבה: bundle של 600 KB של analytics ו-tag manager שעשה עבודה בכל קליק. העברה שלו מאחורי <code>requestIdleCallback</code> ודחיית ה-tags של צד שלישי הורידו את ה-INP ל-170 ms. תמיד תסתכל על p75 מה-field, לפי סוג מכשיר.</blockquote>
<p>יש עוד סוג של איטיות ששום קליק בודד לא מגלה. הוא גדל לאורך היום.</p>`
      }
    },
    {
      h: { en: "The tab that gets slower by lunch", he: "הטאב שנהיה איטי עד הצהריים" },
      body: {
        en: `<p>A single-page application can stay open for hours, so a small leak that a page reload used to clean now has time to grow. Three suspects are behind most of them:</p>
<ul>
<li><strong>Listeners and timers that nobody removed</strong> when a component left the screen: <code>window.addEventListener("resize", ...)</code>, <code>setInterval</code>, WebSocket handlers.</li>
<li><strong>Detached DOM nodes</strong>: an element was removed from the page, but an array or a cache still holds it.</li>
<li><strong>Caches without a limit</strong>: a module-level <code>Map</code> whose keys are URLs only grows. Use an LRU, or a <code>WeakMap</code> whose keys are objects.</li>
</ul>
<p>For the first one there's an elegant cleanup. Give all the listeners one signal, and turn them all off together:</p>
<pre>// AbortController removes many listeners at once on cleanup
const ac = new AbortController();
window.addEventListener("resize", onResize, { signal: ac.signal });
socket.addEventListener("message", onMsg, { signal: ac.signal });
// on unmount:
ac.abort();</pre>
<p>To catch a leak, open the Memory panel in DevTools and take a heap snapshot. Do the suspicious action 10 times, take another snapshot, choose "Comparison" and sort by "# Delta". Whatever grew by a multiple of ten is your suspect. Search for "Detached" to find DOM trees that should have been gone.</p>
<p>To catch jank, use the Performance panel: record, look for long tasks with a red corner on the Main track, and open the bottom-up view to see which function burned the time.</p>
<blockquote>⚠️ Production tip: <code>performance.memory</code> is non-standard; in the field use the <code>PerformanceObserver</code> for <code>longtask</code> and <code>long-animation-frame</code> entries and send counts with your RUM beacon. A rising "long animation frames per session" trend after a release is often the first sign of a regression.</blockquote>
<p>Back to the filter button. The recording shows one long task after the click, so we render fewer rows, yield between chunks, and send the calculation to a worker if it's still heavy. Then we check INP at p75 from real phones, and leave the 98 in the channel. What to remember: one worker, 50 ms per job at most, and believe the field and not the lab. To measure this continuously, go to <a href="#/lesson/obs-profiling-synthetics">profiling and synthetic checks</a>. To see how a framework decides what to render, continue to <a href="#/lesson/react-deep">React in depth</a>.</p>`,
        he: `<p>אפליקציית SPA יכולה להישאר פתוחה שעות, ולכן לדליפה קטנה, שפעם reload של הדף היה מנקה, יש עכשיו זמן לגדול. מאחורי רוב הדליפות עומדים שלושה חשודים:</p>
<ul>
<li><strong>Listeners ו-timers שאף אחד לא הסיר</strong> כשקומפוננטה ירדה מהמסך: <code>window.addEventListener("resize", ...)</code>, <code>setInterval</code>, handlers של WebSocket.</li>
<li><strong>צמתי DOM מנותקים</strong>: אלמנט הוסר מהדף, אבל מערך או cache עדיין מחזיקים אותו.</li>
<li><strong>Caches בלי גבול</strong>: <code>Map</code> ברמת המודול שהמפתחות שלו הם URLs רק גדל. השתמש ב-LRU, או ב-<code>WeakMap</code> שהמפתחות שלו הם objects.</li>
</ul>
<p>לחשוד הראשון יש ניקוי אלגנטי. נותנים לכל ה-listeners signal אחד, ומכבים את כולם ביחד:</p>
<pre>// AbortController removes many listeners at once on cleanup
const ac = new AbortController();
window.addEventListener("resize", onResize, { signal: ac.signal });
socket.addEventListener("message", onMsg, { signal: ac.signal });
// on unmount:
ac.abort();</pre>
<p>כדי לתפוס דליפה, פתח את פאנל Memory ב-DevTools וצלם heap snapshot. עשה את הפעולה החשודה 10 פעמים, צלם עוד אחד, בחר "Comparison" ומיין לפי "# Delta". מה שגדל בכפולה של עשר הוא החשוד שלך. חפש "Detached" כדי למצוא עצי DOM שהיו אמורים להיעלם.</p>
<p>כדי לתפוס גמגומים, השתמש בפאנל Performance: הקלט, חפש long tasks עם משולש אדום ב-track של Main, ופתח את התצוגה bottom-up כדי לראות איזו פונקציה שרפה את הזמן.</p>
<blockquote>⚠️ טיפ לפרודקשן: <code>performance.memory</code> לא סטנדרטי; ב-field תשתמש ב-<code>PerformanceObserver</code> לרשומות <code>longtask</code> ו-<code>long-animation-frame</code> ותשלח ספירות עם ה-beacon של ה-RUM. מגמה עולה של "long animation frames לכל session" אחרי release היא הרבה פעמים הסימן הראשון לרגרסיה.</blockquote>
<p>נחזור לכפתור הסינון. ההקלטה מראה long task אחד אחרי הקליק, ולכן מרנדרים פחות שורות, עושים yield בין חתיכות, ואם זה עדיין כבד שולחים את החישוב ל-worker. אחר כך בודקים INP ב-p75 מטלפונים אמיתיים, ומשאירים את ה-98 בערוץ. מה לזכור: עובד אחד, לכל היותר 50 ms לעבודה, ומאמינים ל-field ולא ל-lab. כדי למדוד את זה באופן קבוע, עבור אל <a href="#/lesson/obs-profiling-synthetics">השיעור על profiling ובדיקות סינתטיות</a>. כדי לראות איך framework מחליט מה לרנדר, המשך אל <a href="#/lesson/react-deep">React לעומק</a>.</p>`
      }
    }
  ],
  diagram: "task (click handler) -> drain microtasks -> [rAF -> style -> layout -> paint] -> composite (GPU)\n        ^ one main thread for all of it ^                         ^ compositor thread\nWeb Worker: own thread, no DOM, talks via postMessage (copy) or transfer (zero-copy)",
  handsOn: [
    { cmd: "npx lighthouse https://your-site.example --only-categories=performance --form-factor=mobile --view", what: { en: "Lab run with mobile emulation and 4x CPU throttling; read LCP, TBT (lab proxy for INP) and CLS, and the 'long main-thread tasks' audit.", he: "הרצת lab עם אמולציית מובייל ו-CPU throttling של 4x; לקרוא LCP, TBT (המקבילה ב-lab ל-INP) ו-CLS, ואת הבדיקה של 'long main-thread tasks'." } },
    { cmd: "new PerformanceObserver(l => l.getEntries().forEach(e => console.log('long task', Math.round(e.duration), 'ms'))).observe({ type: 'longtask', buffered: true })", what: { en: "Paste in the DevTools console of any heavy page, then click around: every task over 50 ms is logged.", he: "להדביק בקונסול של DevTools בכל דף כבד, ואז ללחוץ מסביב: כל task מעל 50 ms נרשם." } },
    { cmd: "curl -s 'https://chromeuxreport.googleapis.com/v1/records:queryRecord?key='\"$CRUX_API_KEY\" -d '{\"origin\":\"https://your-site.example\",\"formFactor\":\"PHONE\"}' | jq '.record.metrics | map_values(.percentiles.p75)'", what: { en: "Get real-user p75 LCP, INP and CLS for your origin from the CrUX API (needs a free Google API key).", he: "לקבל p75 אמיתי של LCP, INP ו-CLS ל-origin שלך מה-API של CrUX (צריך API key חינמי של Google)." } }
  ],
  mnemonic: {
    en: "\"One cook, 16 ms per plate, 50 ms is too long. 2.5 / 200 / 0.1 at p75.\"",
    he: "\"טבח אחד, 16 ms לצלחת, 50 ms זה כבר ארוך. 2.5 / 200 / 0.1 ב-p75.\""
  },
  pitfalls: [
    { en: "Trusting the Lighthouse score. It's one lab run on an emulated phone and doesn't measure INP at all. Ranking and user experience follow field p75 (CrUX and your RUM).", he: "לסמוך על הציון של Lighthouse. זו הרצת lab אחת על טלפון מדומה, והוא בכלל לא מודד INP. הדירוג וחוויית המשתמש נקבעים לפי p75 מה-field (CrUX וה-RUM שלך)." },
    { en: "Thinking `await` or `Promise.resolve()` yields to the browser. Microtasks run before rendering; to let a frame paint you need a task boundary (scheduler.yield, setTimeout, MessageChannel).", he: "לחשוב ש-<code>await</code> או <code>Promise.resolve()</code> מוותרים על התור לטובת הדפדפן. microtasks רצים לפני הרינדור; כדי לתת לפריים להצטייר צריך גבול של task (scheduler.yield, setTimeout, MessageChannel)." },
    { en: "Animating `top`, `left`, `width` or `height`. Each frame re-runs layout and paint on the main thread. Use `transform: translate/scale` and `opacity`.", he: "אנימציה של <code>top</code>, <code>left</code>, <code>width</code> או <code>height</code>. כל פריים מריץ שוב layout ו-paint ב-main thread. תשתמש ב-<code>transform: translate/scale</code> וב-<code>opacity</code>." },
    { en: "Images without width/height and late-injected banners. They push content down after first paint and blow the CLS budget, often only on slow networks you never test.", he: "תמונות בלי width ו-height ובאנרים שמוזרקים מאוחר. הם דוחפים תוכן למטה אחרי ה-paint הראשון ומפוצצים את תקציב ה-CLS, הרבה פעמים רק ברשתות איטיות שאף פעם לא בדקת." }
  ],
  interview: [
    {
      q: { en: "A page feels frozen for a second after every click on 'Filter'. How do you find and fix it?", he: "דף מרגיש קפוא לשנייה אחרי כל קליק על 'סינון'. איך מוצאים ומתקנים?" },
      a: { en: "Record in the Performance panel with 4x CPU throttling, find the long task after the click, read the bottom-up view to see the hot function (often filtering plus re-rendering thousands of rows). Fix by doing less (virtualize the list, memoize, filter on the server), yielding between chunks with scheduler.yield, or moving the computation to a Web Worker. Verify with INP from RUM, not just the lab.", he: "להקליט בפאנל Performance עם CPU throttling של 4x, למצוא את ה-long task שאחרי הקליק, ולקרוא את התצוגה bottom-up כדי לראות את הפונקציה החמה (הרבה פעמים סינון ועוד re-render של אלפי שורות). מתקנים ע\"י לעשות פחות (virtualization של הרשימה, memoization, סינון בשרת), yield בין חתיכות עם scheduler.yield, או העברת החישוב ל-Web Worker. מאמתים עם INP מה-RUM, לא רק ב-lab." }
    },
    {
      q: { en: "Explain the difference between layout, paint and composite, and why it matters for animations.", he: "תסביר את ההבדל בין layout, paint ו-composite, ולמה זה חשוב לאנימציות." },
      a: { en: "Layout computes geometry of boxes; paint fills pixels into layers; composite stacks layers on the GPU on the compositor thread. Changing width re-runs all three on the main thread each frame; changing transform or opacity only re-composites, so the animation stays at 60 fps even if JavaScript is busy.", he: "Layout מחשב את הגאומטריה של הקופסאות; paint ממלא פיקסלים בשכבות; composite מרכיב את השכבות ב-GPU על ה-compositor thread. שינוי של width מריץ את שלושתם מחדש ב-main thread בכל פריים; שינוי של transform או opacity מרכיב מחדש בלבד, ולכן האנימציה נשארת ב-60 fps גם כשה-JavaScript עמוס." }
    }
  ],
  quiz: [
    {
      q: { en: "Which threshold makes a task a 'long task'?", he: "מאיזה סף task נחשב 'long task'?" },
      options: [
        { en: "16.7 ms", he: "16.7 ms" },
        { en: "50 ms", he: "50 ms" },
        { en: "200 ms", he: "200 ms" },
        { en: "1 second", he: "שנייה אחת" }
      ],
      answer: 1,
      explain: { en: "Any main-thread task over 50 ms is a long task. 16.7 ms is the frame budget at 60 Hz, and 200 ms is the 'good' INP threshold.", he: "כל task ב-main thread מעל 50 ms הוא long task. 16.7 ms זה תקציב הפריים ב-60 Hz, ו-200 ms הוא הסף ל-INP 'טוב'." }
    },
    {
      q: { en: "What are the 'good' Core Web Vitals thresholds at p75?", he: "מהם הספים ה'טובים' של Core Web Vitals ב-p75?" },
      options: [
        { en: "LCP ≤ 1 s, INP ≤ 100 ms, CLS ≤ 0.01", he: "LCP ≤ 1 s, INP ≤ 100 ms, CLS ≤ 0.01" },
        { en: "LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1", he: "LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1" },
        { en: "LCP ≤ 4 s, INP ≤ 500 ms, CLS ≤ 0.25", he: "LCP ≤ 4 s, INP ≤ 500 ms, CLS ≤ 0.25" },
        { en: "LCP ≤ 2.5 s, FID ≤ 100 ms, CLS ≤ 0.1", he: "LCP ≤ 2.5 s, FID ≤ 100 ms, CLS ≤ 0.1" }
      ],
      answer: 1,
      explain: { en: "2.5 s / 200 ms / 0.1 is 'good'; 4 s / 500 ms / 0.25 is where 'poor' starts. FID was retired in March 2024 in favor of INP.", he: "2.5 s / 200 ms / 0.1 זה 'טוב'; 4 s / 500 ms / 0.25 זה איפה ש'גרוע' מתחיל. FID הוצא משימוש במרץ 2024 לטובת INP." }
    },
    {
      q: { en: "You loop over 50,000 items and add `await Promise.resolve()` every 500 items. Does the page stay responsive?", he: "אתה עובר בלולאה על 50,000 פריטים ומוסיף <code>await Promise.resolve()</code> כל 500 פריטים. הדף נשאר רספונסיבי?" },
      options: [
        { en: "Yes, every await gives the browser a frame", he: "כן, כל await נותן לדפדפן פריים" },
        { en: "No, it's a microtask; it resumes before any rendering or input handling", he: "לא, זה microtask; הוא ממשיך לפני כל רינדור או טיפול ב-input" },
        { en: "Only in Chrome", he: "רק ב-Chrome" },
        { en: "Only if the function is marked async", he: "רק אם הפונקציה מסומנת async" }
      ],
      answer: 1,
      explain: { en: "Microtasks are drained before the browser renders or handles the next input. Use scheduler.yield() or setTimeout to create a real task boundary.", he: "ה-microtasks מתרוקנים לפני שהדפדפן מרנדר או מטפל ב-input הבא. תשתמש ב-scheduler.yield() או ב-setTimeout כדי ליצור גבול task אמיתי." }
    },
    {
      q: { en: "Why can't a Web Worker update the page directly?", he: "למה Web Worker לא יכול לעדכן את הדף ישירות?" },
      options: [
        { en: "Workers run on the GPU", he: "Workers רצים על ה-GPU" },
        { en: "The DOM is not thread-safe, so it exists only on the main thread; workers send results via postMessage", he: "ה-DOM לא thread-safe, ולכן הוא קיים רק ב-main thread; workers שולחים תוצאות דרך postMessage" },
        { en: "Workers are deprecated", he: "Workers הוצאו משימוש" },
        { en: "They can, with document.write", he: "הם יכולים, עם document.write" }
      ],
      answer: 1,
      explain: { en: "Workers get their own thread and event loop but no DOM. The main thread receives the result and renders it.", he: "Workers מקבלים thread ו-event loop משלהם, אבל בלי DOM. ה-main thread מקבל את התוצאה ומרנדר אותה." }
    }
  ],
  related: ["pr-event-loop", "js-language-core", "obs-profiling-synthetics", "pr-frontend-frameworks", "frontend-production"]
});

/* ------------------------------------------------------------------ */
/* 3. What's new in JavaScript: ES2022 to ES2026 and beyond             */
/* ------------------------------------------------------------------ */
INFRA.lessons.push({
  id: "js-whats-new",
  track: "web",
  order: 3,
  icon: "🆕",
  level: 2,
  minutes: 21,
  title: { en: "What's New in JavaScript: ECMAScript 2022 to 2026, and What's Next", he: "מה חדש ב-JavaScript: ECMAScript מ-2022 עד 2026, ומה הלאה" },
  tldr: {
    en: "JavaScript ships a new edition every June. A feature becomes standard when it reaches TC39 stage 4 (two shipping implementations), and engines usually ship it before the edition is published. The ones that change daily code: .at(), Object.hasOwn, top-level await (2022), toSorted/with (2023), Object.groupBy and Promise.withResolvers (2024), Set methods, iterator helpers and JSON imports (2025), Map.getOrInsert, base64 on Uint8Array and Math.sumPrecise (2026). Temporal and `using` are already finished for ES2027.",
    he: "JavaScript מוציאה מהדורה חדשה כל יוני. פיצ'ר נהיה סטנדרט כשהוא מגיע ל-stage 4 ב-TC39 (שני מימושים שכבר ב-production), ומנועים בדרך כלל מוציאים אותו לפני שהמהדורה מתפרסמת. אלה שמשנים קוד יומיומי: .at(), Object.hasOwn, await ברמה העליונה (2022), toSorted ו-with (2023), Object.groupBy ו-Promise.withResolvers (2024), מתודות של Set, iterator helpers ו-import של JSON (2025), Map.getOrInsert, base64 על Uint8Array ו-Math.sumPrecise (2026). Temporal ו-using כבר גמורים ל-ES2027."
  },
  intro: {
    en: `<p>In a code review, one developer writes <code>orders.toSorted(byDate)</code>. Another comments: "Is that even JavaScript? And are we allowed to use it?" A third pastes a link to an article called "What's new in ES2026", and the pull request waits for two days.</p>
<p>The question comes back with every new feature, and it has a clear answer. First we'll see how a feature gets into the language and what the year in its name really promises. Then we'll go through the additions of the last few years, with the problem that each one solves, so that next time you can answer the comment in a minute.</p>`,
    he: `<p>ב-code review מפתח אחד כותב <code>orders.toSorted(byDate)</code>. מפתחת אחרת מגיבה: "זה בכלל JavaScript? ומותר לנו להשתמש בזה?" מישהו שלישי מדביק קישור למאמר בשם "מה חדש ב-ES2026", וה-pull request מחכה יומיים.</p>
<p>השאלה הזו חוזרת עם כל פיצ'ר חדש, ויש לה תשובה ברורה. קודם נראה איך פיצ'ר נכנס לשפה ומה השנה שבשם שלו באמת מבטיחה. אחר כך נעבור על התוספות של השנים האחרונות, עם הבעיה שכל אחת מהן פותרת, כדי שבפעם הבאה תוכל לענות על ההערה תוך דקה.</p>`
  },
  analogy: {
    en: "TC39 is a city planning committee for a road that billions of cars already drive on: it can add lanes but never remove one (\"don't break the web\"). An idea starts as a sketch on a napkin (stage 0), gets a project manager (stage 1), a blueprint (stage 2), a signed-off blueprint with a test plan (2.7), a pilot lane opened in a few cities (stage 3), and once two cities have run it in real traffic, it's painted on the official map for next June (stage 4).",
    he: "TC39 היא ועדת תכנון עירונית לכביש שמיליארדי מכוניות כבר נוסעות עליו: מותר להוסיף נתיבים, אסור אף פעם להוריד נתיב (\"don't break the web\"). רעיון מתחיל כשרבוט על מפית (stage 0), מקבל מנהל פרויקט (stage 1), תוכנית (stage 2), תוכנית חתומה עם תוכנית בדיקות (2.7), נתיב פיילוט שנפתח בכמה ערים (stage 3), וכששתי ערים כבר הריצו אותו בתנועה אמיתית, הוא נצבע על המפה הרשמית של יוני הבא (stage 4)."
  },
  sections: [
    {
      h: { en: "Who decides, and what the year promises", he: "מי מחליט, ומה השנה מבטיחה" },
      body: {
        en: `<p>The standard behind JavaScript is called <strong>ECMAScript</strong> (ECMA-262). A committee named <strong>TC39</strong> writes it, with members from the browser vendors, Node and large companies. Since ES2015 there is one edition a year, approved around June: ES2025 in June 2025, ES2026 in June 2026.</p>
<p>A feature doesn't wait for June to be born. It climbs through stages, and the stage tells you how much you can rely on it:</p>
<table>
<tr><th>Stage</th><th>Meaning</th><th>Should you use it?</th></tr>
<tr><td>0</td><td>Idea</td><td>No</td></tr>
<tr><td>1</td><td>Problem accepted, champion assigned</td><td>No</td></tr>
<tr><td>2</td><td>Preferred solution chosen, draft spec; may still change a lot</td><td>No</td></tr>
<tr><td>2.7</td><td>Spec text complete and approved; tests (Test262) being written</td><td>Experiments only</td></tr>
<tr><td>3</td><td>Recommended for implementation; changes only from real-world feedback</td><td>With a polyfill, if the API is small</td></tr>
<tr><td>4</td><td>Two compatible shipping implementations pass Test262; goes into the next edition</td><td>Yes, once your runtimes have it</td></tr>
</table>
<p>The step to remember is the last one. At stage 4 the feature already runs in at least two real implementations, and the edition only records it. This is why three common beliefs are wrong.</p>
<p><strong>"It's in ES2026, so it's supported."</strong> The edition is a document. Chrome may ship a feature a year before the edition includes it, and Safari a year after. For support, look at MDN's compatibility table or at the Baseline badge.</p>
<p><strong>"It runs in JavaScript, so it's ECMAScript."</strong> <code>fetch</code>, <code>structuredClone</code>, <code>setTimeout</code>, <code>URL</code> and Web Workers come from the web standards of WHATWG and W3C, and not from TC39. Node implements many of them too.</p>
<p><strong>"TypeScript compiled it, so it will run."</strong> The <code>target</code> setting converts new <em>syntax</em> to old. The <code>lib</code> setting only tells the compiler which APIs to <em>believe</em> in. With a wrong <code>lib</code>, the code compiles happily and crashes in an old browser:</p>
<blockquote>💡 Real world: a frontend team set <code>"lib": ["ES2023"]</code>, used <code>toSorted()</code>, and broke checkout for every customer on an old Safari. Either polyfill (core-js) for your browserslist, or set <code>lib</code> to what your oldest supported browser really has.</blockquote>
<p>So the answer to "are we allowed?" depends on where the code runs, and not on the year. With that in mind, let's see what there is to use.</p>`,
        he: `<p>הסטנדרט שמאחורי JavaScript נקרא <strong>ECMAScript</strong> (ECMA-262). כותבת אותו ועדה בשם <strong>TC39</strong>, עם נציגים של יצרני הדפדפנים, של Node ושל חברות גדולות. מאז ES2015 יש מהדורה אחת בשנה, שמאושרת בסביבות יוני: ES2025 ביוני 2025, ו-ES2026 ביוני 2026.</p>
<p>פיצ'ר לא מחכה ליוני כדי להיוולד. הוא מטפס בשלבים, והשלב אומר לך כמה אפשר לסמוך עליו:</p>
<table>
<tr><th>Stage</th><th>משמעות</th><th>להשתמש?</th></tr>
<tr><td>0</td><td>רעיון</td><td>לא</td></tr>
<tr><td>1</td><td>הבעיה התקבלה, יש champion אחראי</td><td>לא</td></tr>
<tr><td>2</td><td>נבחר פתרון מועדף, יש טיוטת spec; עוד יכול להשתנות הרבה</td><td>לא</td></tr>
<tr><td>2.7</td><td>טקסט ה-spec גמור ומאושר; כותבים בדיקות (Test262)</td><td>רק לניסויים</td></tr>
<tr><td>3</td><td>מומלץ למימוש; שינויים רק בעקבות פידבק מהשטח</td><td>עם polyfill, אם ה-API קטן</td></tr>
<tr><td>4</td><td>שני מימושים תואמים ב-production עוברים את Test262; נכנס למהדורה הבאה</td><td>כן, ברגע שה-runtimes שלך תומכים</td></tr>
</table>
<p>הצעד שכדאי לזכור הוא האחרון. ב-stage 4 הפיצ'ר כבר רץ בשני מימושים אמיתיים לפחות, והמהדורה רק מתעדת אותו. בגלל זה שלוש אמונות נפוצות הן שגויות.</p>
<p><strong>"זה ב-ES2026, אז יש תמיכה".</strong> המהדורה היא מסמך. Chrome יכול להוציא פיצ'ר שנה לפני שהוא במהדורה, ו-Safari שנה אחרי. תמיכה בודקים בטבלת התאימות של MDN או בתג Baseline.</p>
<p><strong>"זה רץ ב-JavaScript, אז זה ECMAScript".</strong> את <code>fetch</code>, <code>structuredClone</code>, <code>setTimeout</code>, <code>URL</code> ו-Web Workers הגדירו סטנדרטים של ה-web, של WHATWG ו-W3C, ולא TC39. גם Node מממש הרבה מהם.</p>
<p><strong>"TypeScript קימפל את זה, אז זה ירוץ".</strong> ההגדרה <code>target</code> ממירה <em>תחביר</em> חדש לישן. ההגדרה <code>lib</code> רק אומרת לקומפיילר באילו APIs <em>להאמין</em>. עם <code>lib</code> לא נכון, הקוד מתקמפל בשמחה וקורס בדפדפן ישן:</p>
<blockquote>💡 מהשטח: צוות frontend קבע <code>"lib": ["ES2023"]</code>, השתמש ב-<code>toSorted()</code>, ושבר את ה-checkout לכל לקוח עם Safari ישן. או שעושים polyfill (core-js) לפי ה-browserslist, או שקובעים <code>lib</code> למה שהדפדפן הכי ישן שאתה תומך בו באמת מכיל.</blockquote>
<p>כלומר התשובה ל-"מותר לנו?" תלויה במקום שבו הקוד רץ, ולא בשנה. עם זה בראש, בוא נראה במה יש להשתמש.</p>`
      }
    },
    {
      h: { en: "ES2022 to ES2024: probably in your code already", he: "ES2022 עד ES2024: כנראה כבר בקוד שלך" },
      body: {
        en: `<p>These features have been around for a while, so every up-to-date runtime has them. Read the list as a set of old annoyances that went away. The first group is mostly about access and classes, the second is about not changing arrays, and the third is about grouping and promises:</p>
<pre>// ── ES2022 ──
arr.at(-1);                                   // last element, no arr[arr.length - 1]
Object.hasOwn(obj, "key");                    // safe replacement for obj.hasOwnProperty
const cfg = await loadConfig();               // top-level await (ES modules only)
throw new Error("save failed", { cause: err }); // error chaining
class Pool {
  #conns = [];                                // truly private field
  static #created = 0;                        // private static
  static { /* one-time static init block */ }
  static isPool(o) { return #conns in o; }    // brand check
}
/(?&lt;y&gt;\\d{4})/d.exec("in 2026").indices.groups.y; // [3, 7] match indices

// ── ES2023: change array by copy (no more [...a].sort()) ──
const sorted = prices.toSorted((a, b) =&gt; a - b);   // original untouched
const rev    = list.toReversed();
const next   = list.with(2, "new");                // copy with index 2 replaced
const cut    = list.toSpliced(1, 1);
const lastErr = logs.findLast(l =&gt; l.level === "error");
// also: #!/usr/bin/env node hashbang in the grammar, symbols as WeakMap keys

// ── ES2024 ──
const byStatus = Object.groupBy(orders, o =&gt; o.status);   // { paid: [...], failed: [...] }
const byUser   = Map.groupBy(orders, o =&gt; o.user);         // keys can be objects
const { promise, resolve, reject } = Promise.withResolvers();
/[\\p{L}--[a-z]]/v.test("é");                              // v flag: set subtraction in classes
"\\uD800".isWellFormed();                                  // false: lone surrogate
// also: resizable ArrayBuffer + .transfer(), Atomics.waitAsync</pre>
<p>A few of them deserve a closer look. <code>at(-1)</code> ends the search for <code>arr[arr.length - 1]</code>. The <code>#conns</code> field is private for real, because the engine enforces it. And <code>Object.groupBy</code> replaces a <code>reduce</code> that nobody enjoyed reading.</p>
<p>The method from our code review, <code>toSorted</code>, is more than a matter of style. The old <code>sort()</code> changes the array <em>in place</em>. If that array is a prop or a piece of state, React and Angular's OnPush components compare the reference, see the same array, and decide that nothing changed. That is the classic "the list didn't re-render" bug. <code>toSorted</code>, <code>toReversed</code>, <code>toSpliced</code> and <code>with</code> return a new array, and leave the original alone.</p>
<blockquote>💡 Real world: <code>Promise.withResolvers()</code> replaces the "deferred" pattern you see in every codebase (<code>let resolve; const p = new Promise(r =&gt; resolve = r)</code>), typically for wrapping a callback or event API such as "resolve when the WebSocket opens".</blockquote>
<p>The next edition continues in the same direction, and removes more helpers that you wrote by hand.</p>`,
        he: `<p>הפיצ'רים האלה איתנו כבר זמן מה, ולכן הם קיימים בכל runtime מעודכן. קרא את הרשימה כאוסף של מטרדים ישנים שנעלמו. הקבוצה הראשונה עוסקת בעיקר בגישה וב-classes, השנייה במערכים שלא משתנים, והשלישית בקיבוץ וב-promises:</p>
<pre>// ── ES2022 ──
arr.at(-1);                                   // last element, no arr[arr.length - 1]
Object.hasOwn(obj, "key");                    // safe replacement for obj.hasOwnProperty
const cfg = await loadConfig();               // top-level await (ES modules only)
throw new Error("save failed", { cause: err }); // error chaining
class Pool {
  #conns = [];                                // truly private field
  static #created = 0;                        // private static
  static { /* one-time static init block */ }
  static isPool(o) { return #conns in o; }    // brand check
}
/(?&lt;y&gt;\\d{4})/d.exec("in 2026").indices.groups.y; // [3, 7] match indices

// ── ES2023: change array by copy (no more [...a].sort()) ──
const sorted = prices.toSorted((a, b) =&gt; a - b);   // original untouched
const rev    = list.toReversed();
const next   = list.with(2, "new");                // copy with index 2 replaced
const cut    = list.toSpliced(1, 1);
const lastErr = logs.findLast(l =&gt; l.level === "error");
// also: #!/usr/bin/env node hashbang in the grammar, symbols as WeakMap keys

// ── ES2024 ──
const byStatus = Object.groupBy(orders, o =&gt; o.status);   // { paid: [...], failed: [...] }
const byUser   = Map.groupBy(orders, o =&gt; o.user);         // keys can be objects
const { promise, resolve, reject } = Promise.withResolvers();
/[\\p{L}--[a-z]]/v.test("é");                              // v flag: set subtraction in classes
"\\uD800".isWellFormed();                                  // false: lone surrogate
// also: resizable ArrayBuffer + .transfer(), Atomics.waitAsync</pre>
<p>כמה מהם ראויים למבט נוסף. <code>at(-1)</code> מחליף את <code>arr[arr.length - 1]</code>. השדה <code>#conns</code> פרטי באמת, כי המנוע אוכף את זה. ו-<code>Object.groupBy</code> מחליף <code>reduce</code> שאף אחד לא נהנה לקרוא.</p>
<p>המתודה מה-code review שלנו, <code>toSorted</code>, היא יותר מעניין של סגנון. ה-<code>sort()</code> הישן משנה את המערך <em>במקום</em>. אם המערך הזה הוא prop או חלק מ-state, אז React וקומפוננטות OnPush של Angular משווים את ה-reference, רואים אותו מערך, ומחליטים ששום דבר לא השתנה. זה הבאג הקלאסי של "הרשימה לא התרנדרה מחדש". המתודות <code>toSorted</code>, <code>toReversed</code>, <code>toSpliced</code> ו-<code>with</code> מחזירות מערך חדש, ולא נוגעות במקורי.</p>
<blockquote>💡 מהשטח: <code>Promise.withResolvers()</code> מחליף את תבנית ה-"deferred" שקיימת בכל codebase (<code>let resolve; const p = new Promise(r =&gt; resolve = r)</code>), בדרך כלל כדי לעטוף API של callback או event, למשל "תעשה resolve כשה-WebSocket נפתח".</blockquote>
<p>המהדורה הבאה ממשיכה באותו כיוון, ומוחקת עוד פונקציות עזר שכתבת ביד.</p>`
      }
    },
    {
      h: { en: "ES2025: sets, lazy iterators and safer regexes", he: "ES2025: קבוצות, iterators עצלים ו-regex בטוח יותר" },
      body: {
        en: `<p>Who is an admin and also on call this week? Until recently that took a <code>filter</code> and a <code>has</code>. Now a Set knows how to do it, and the same edition brought several other tools:</p>
<pre>// New Set methods
const admins = new Set(["dana", "omer"]), oncall = new Set(["omer", "noa"]);
admins.union(oncall);               // Set {dana, omer, noa}
admins.intersection(oncall);        // Set {omer}
admins.difference(oncall);          // Set {dana}
admins.symmetricDifference(oncall); // Set {dana, noa}
admins.isSubsetOf(oncall);          // false   (+ isSupersetOf, isDisjointFrom)

// Iterator helpers: lazy, no intermediate arrays
function* lines(text) { for (const l of text.split("\\n")) yield l; }
const firstErrors = lines(log)
  .filter(l =&gt; l.includes("ERROR"))
  .map(l =&gt; l.slice(0, 120))
  .take(10)                          // stops pulling after 10
  .toArray();

// JSON modules via import attributes
import pkg from "./package.json" with { type: "json" };

// Promise.try: run sync-or-async code, always get a promise
const p = Promise.try(() =&gt; mightThrowSyncOrReturnPromise());

// RegExp.escape: user input inside a regex, safely
new RegExp("^" + RegExp.escape(userInput) + "$");

// RegExp modifiers and duplicate named groups
/^(?i:error):/.test("ERROR: disk full");                 // case-insensitive part only
/(?&lt;y&gt;\\d{4})-\\d\\d|\\d\\d\\/(?&lt;y&gt;\\d{4})/;        // same name in both branches

// Float16Array and Math.f16round (ML weights, GPU buffers)
const weights = new Float16Array(1024);</pre>
<p>The most interesting part is the iterator helpers. The chain in <code>firstErrors</code> looks like ordinary array methods, but nothing is calculated in advance. <code>take(10)</code> pulls lines one at a time and stops after ten matches, so a huge log isn't turned into three huge arrays on the way.</p>
<p><code>Promise.try</code> is handy when a function may throw immediately or return a promise. Either way you get a promise, and one <code>catch</code> is enough. And <code>import ... with { type: "json" }</code> lets you import a JSON file without a bundler's help.</p>
<p>Can you use it? Iterator helpers shipped in Chrome 122, Firefox 131, Safari 18.4 and Node 22. <code>RegExp.escape</code> and <code>Float16Array</code> are in Node 24 and in every current major browser. If you target Node 24+ and browsers that update themselves, ES2025 is safe.</p>
<blockquote>⚠️ Production tip: <code>RegExp.escape</code> closes a real bug class: building a regex from user input (<code>new RegExp(query)</code>) is both a crash (<code>"("</code> throws) and a ReDoS risk. Escape it, or don't use a regex at all (<code>includes</code>, <code>startsWith</code>).</blockquote>
<p>The 2026 edition is newer, so there we have to look at the support table more carefully.</p>`,
        he: `<p>מי גם admin וגם on-call השבוע? עד לא מזמן צריך היה <code>filter</code> ועוד <code>has</code>. עכשיו Set יודע לעשות את זה לבד, ואותה מהדורה הביאה עוד כמה כלים:</p>
<pre>// New Set methods
const admins = new Set(["dana", "omer"]), oncall = new Set(["omer", "noa"]);
admins.union(oncall);               // Set {dana, omer, noa}
admins.intersection(oncall);        // Set {omer}
admins.difference(oncall);          // Set {dana}
admins.symmetricDifference(oncall); // Set {dana, noa}
admins.isSubsetOf(oncall);          // false   (+ isSupersetOf, isDisjointFrom)

// Iterator helpers: lazy, no intermediate arrays
function* lines(text) { for (const l of text.split("\\n")) yield l; }
const firstErrors = lines(log)
  .filter(l =&gt; l.includes("ERROR"))
  .map(l =&gt; l.slice(0, 120))
  .take(10)                          // stops pulling after 10
  .toArray();

// JSON modules via import attributes
import pkg from "./package.json" with { type: "json" };

// Promise.try: run sync-or-async code, always get a promise
const p = Promise.try(() =&gt; mightThrowSyncOrReturnPromise());

// RegExp.escape: user input inside a regex, safely
new RegExp("^" + RegExp.escape(userInput) + "$");

// RegExp modifiers and duplicate named groups
/^(?i:error):/.test("ERROR: disk full");                 // case-insensitive part only
/(?&lt;y&gt;\\d{4})-\\d\\d|\\d\\d\\/(?&lt;y&gt;\\d{4})/;        // same name in both branches

// Float16Array and Math.f16round (ML weights, GPU buffers)
const weights = new Float16Array(1024);</pre>
<p>החלק המעניין ביותר הוא ה-iterator helpers. השרשרת ב-<code>firstErrors</code> נראית כמו מתודות רגילות של מערך, אבל שום דבר לא מחושב מראש. <code>take(10)</code> מושך שורה אחת בכל פעם ועוצר אחרי עשר התאמות, ולכן לוג ענק לא הופך בדרך לשלושה מערכים ענקיים.</p>
<p><code>Promise.try</code> נוח כשפונקציה עלולה לזרוק שגיאה מיד או להחזיר promise. בשני המקרים מקבלים promise, ומספיק <code>catch</code> אחד. והתחביר <code>import ... with { type: "json" }</code> מאפשר לייבא קובץ JSON בלי עזרה של bundler.</p>
<p>אפשר להשתמש בזה? iterator helpers יצאו ב-Chrome 122, ב-Firefox 131, ב-Safari 18.4 וב-Node 22. <code>RegExp.escape</code> ו-<code>Float16Array</code> נמצאים ב-Node 24 ובכל דפדפן מרכזי עדכני. אם אתה מכוון ל-Node 24 ומעלה ולדפדפנים שמתעדכנים לבד, ES2025 בטוח.</p>
<blockquote>⚠️ טיפ לפרודקשן: <code>RegExp.escape</code> סוגר משפחה אמיתית של באגים: בניית regex מקלט של משתמש (<code>new RegExp(query)</code>) היא גם קריסה (<code>"("</code> זורק שגיאה) וגם סיכון ReDoS. תעשה escape, או שבכלל לא תשתמש ב-regex (<code>includes</code>, <code>startsWith</code>).</blockquote>
<p>המהדורה של 2026 חדשה יותר, ולכן שם צריך להסתכל על טבלת התמיכה בזהירות רבה יותר.</p>`
      }
    },
    {
      h: { en: "ES2026: small tools for daily work", he: "ES2026: כלים קטנים לעבודה היומיומית" },
      body: {
        en: `<p>This edition reads like a list of utilities that every project has written at least once. Look at the first lines, where a counter in a Map finally becomes one call:</p>
<pre>// Upsert: the "get or create" every cache and counter needs
const hits = new Map();
hits.set(path, (hits.get(path) ?? 0) + 1);                  // before
hits.set(path, hits.getOrInsert(path, 0) + 1);              // now
const conns = pool.getOrInsertComputed(host, h =&gt; connect(h)); // lazy create (also on WeakMap)

// Uint8Array to/from base64 and hex (no more btoa(String.fromCharCode(...)))
const bytes = Uint8Array.fromBase64("aGVsbG8=");             // [104,101,108,108,111]
bytes.toBase64({ alphabet: "base64url", omitPadding: true }); // JWT-style
Uint8Array.fromHex("deadbeef").toHex();

// Math.sumPrecise: exact sum of floats
[0.1, 0.2, 0.3].reduce((a, b) =&gt; a + b);  // 0.6000000000000001
Math.sumPrecise([0.1, 0.2, 0.3]);         // 0.6

// Error.isError: works across realms (iframes, vm contexts), unlike instanceof
Error.isError(errFromIframe);              // true

// Array.fromAsync: collect an async iterable
const rows = await Array.fromAsync(db.streamRows("SELECT ..."));

// Iterator.concat: chain iterators lazily
for (const x of Iterator.concat(page1, page2, page3)) { /* ... */ }

// JSON.parse source text access: big IDs without precision loss
JSON.parse('{"id": 12345678901234567890}',
  (key, val, ctx) =&gt; key === "id" ? BigInt(ctx.source) : val);  // 12345678901234567890n</pre>
<p><code>getOrInsertComputed</code> is the one for caches and pools, because the function that creates the value runs only if the key is missing. <code>Uint8Array.fromBase64</code> replaces the strange dance with <code>btoa</code>. <code>Math.sumPrecise</code> gives 0.6 where adding one by one gives 0.6000000000000001.</p>
<p>The last sample solves a problem from another lesson. An ID larger than 2^53 used to lose its last digits in <code>JSON.parse</code>. Now the function you pass gets <code>ctx.source</code>, the original text, and can turn it into a <code>BigInt</code> with nothing lost.</p>
<p>Here the runtimes are not all in the same place yet:</p>
<table>
<tr><th>Feature</th><th>Chrome</th><th>Firefox</th><th>Safari</th><th>Node</th></tr>
<tr><td>Uint8Array base64/hex</td><td>140</td><td>133</td><td>18.2</td><td>25+ (26 LTS)</td></tr>
<tr><td>Map getOrInsert</td><td>145</td><td>144</td><td>26.2</td><td>26</td></tr>
<tr><td>Iterator.concat</td><td>146</td><td>147</td><td>26.4</td><td>26</td></tr>
<tr><td>Error.isError</td><td>134</td><td>138</td><td>partial (18.4)</td><td>24.3</td></tr>
<tr><td>Math.sumPrecise</td><td>147</td><td>137</td><td>26.2</td><td>not yet</td></tr>
</table>
<blockquote>⚠️ Production tip: the Node LTS lines as of December 2026 are 22, 24 and 26. If your services still run Node 22, half of ES2026 isn't there. Upgrade the runtime first (it's also where the security fixes are), then the syntax.</blockquote>
<p>What about the two features that everyone has been waiting for, sane dates and automatic cleanup? They just missed the deadline.</p>`,
        he: `<p>המהדורה הזו נראית כמו רשימה של פונקציות עזר שכל פרויקט כתב לפחות פעם אחת. הסתכל על השורות הראשונות, שבהן מונה בתוך Map הופך סוף סוף לקריאה אחת:</p>
<pre>// Upsert: the "get or create" every cache and counter needs
const hits = new Map();
hits.set(path, (hits.get(path) ?? 0) + 1);                  // before
hits.set(path, hits.getOrInsert(path, 0) + 1);              // now
const conns = pool.getOrInsertComputed(host, h =&gt; connect(h)); // lazy create (also on WeakMap)

// Uint8Array to/from base64 and hex (no more btoa(String.fromCharCode(...)))
const bytes = Uint8Array.fromBase64("aGVsbG8=");             // [104,101,108,108,111]
bytes.toBase64({ alphabet: "base64url", omitPadding: true }); // JWT-style
Uint8Array.fromHex("deadbeef").toHex();

// Math.sumPrecise: exact sum of floats
[0.1, 0.2, 0.3].reduce((a, b) =&gt; a + b);  // 0.6000000000000001
Math.sumPrecise([0.1, 0.2, 0.3]);         // 0.6

// Error.isError: works across realms (iframes, vm contexts), unlike instanceof
Error.isError(errFromIframe);              // true

// Array.fromAsync: collect an async iterable
const rows = await Array.fromAsync(db.streamRows("SELECT ..."));

// Iterator.concat: chain iterators lazily
for (const x of Iterator.concat(page1, page2, page3)) { /* ... */ }

// JSON.parse source text access: big IDs without precision loss
JSON.parse('{"id": 12345678901234567890}',
  (key, val, ctx) =&gt; key === "id" ? BigInt(ctx.source) : val);  // 12345678901234567890n</pre>
<p><code>getOrInsertComputed</code> מתאים ל-caches ול-pools, כי הפונקציה שיוצרת את הערך רצה רק אם המפתח חסר. <code>Uint8Array.fromBase64</code> מחליף את הריקוד המוזר עם <code>btoa</code>. ו-<code>Math.sumPrecise</code> מחזיר 0.6 במקום שבו חיבור אחד אחד מחזיר 0.6000000000000001.</p>
<p>הדוגמה האחרונה פותרת בעיה משיעור אחר. מזהה שגדול מ-2^53 היה מאבד את הספרות האחרונות שלו ב-<code>JSON.parse</code>. עכשיו הפונקציה שאתה מעביר מקבלת את <code>ctx.source</code>, הטקסט המקורי, ויכולה להפוך אותו ל-<code>BigInt</code> בלי לאבד כלום.</p>
<p>כאן ה-runtimes עדיין לא נמצאים כולם באותו מקום:</p>
<table>
<tr><th>פיצ'ר</th><th>Chrome</th><th>Firefox</th><th>Safari</th><th>Node</th></tr>
<tr><td>Uint8Array base64/hex</td><td>140</td><td>133</td><td>18.2</td><td>25+ (26 LTS)</td></tr>
<tr><td>Map getOrInsert</td><td>145</td><td>144</td><td>26.2</td><td>26</td></tr>
<tr><td>Iterator.concat</td><td>146</td><td>147</td><td>26.4</td><td>26</td></tr>
<tr><td>Error.isError</td><td>134</td><td>138</td><td>חלקי (18.4)</td><td>24.3</td></tr>
<tr><td>Math.sumPrecise</td><td>147</td><td>137</td><td>26.2</td><td>עדיין לא</td></tr>
</table>
<blockquote>⚠️ טיפ לפרודקשן: נכון לדצמבר 2026, קווי ה-LTS של Node הם 22, 24 ו-26. אם השירותים שלך עדיין רצים על Node 22, חצי מ-ES2026 לא שם. קודם משדרגים את ה-runtime (שם נמצאים גם תיקוני האבטחה), ורק אחר כך את התחביר.</blockquote>
<p>ומה עם שני הפיצ'רים שכולם חיכו להם, תאריכים שפויים וניקוי אוטומטי? הם פספסו את המועד ברגע האחרון.</p>`
      }
    },
    {
      h: { en: "Finished and waiting for 2027, and the answer to the review", he: "גמורים ומחכים ל-2027, והתשובה ל-review" },
      body: {
        en: `<p>Several features reached stage 4 during 2026, after the edition was closed. They'll be in the June 2027 edition, and most of them already run. Look for the word <code>using</code> in the first half, and for what is missing from the dates in the second:</p>
<pre>// Explicit resource management: cleanup that can't be forgotten
async function exportReport() {
  await using db = await pool.connect();     // db[Symbol.asyncDispose]() runs at scope exit
  using tmp = openTempFile();                // even if the code below throws
  // ...
}                                            // disposed in reverse order: tmp, then db
const stack = new DisposableStack();         // manual version for dynamic resources

// Temporal: dates and times done right (replaces Date)
const meeting = Temporal.ZonedDateTime.from("2026-12-10T09:00[Asia/Jerusalem]");
meeting.add({ months: 1 }).toString();      // DST- and calendar-aware
Temporal.Now.instant();                     // exact time, nanosecond precision
Temporal.PlainDate.from("2026-02-28").add({ days: 1 }); // 2026-03-01, no time zone at all</pre>
<p>With <code>using</code>, the cleanup is tied to the block. When it ends, whether by return or by an exception, the resources are released in reverse order, and you can't forget the <code>finally</code>. <code>Temporal</code> separates things that <code>Date</code> mixed together: an exact moment, a date without a time, and a meeting in a specific time zone.</p>
<p>Also finished for 2027: joint iteration (<code>Iterator.zip</code>), iterator chunking, includes and join on <code>Iterator</code>, <code>Atomics.pause</code>, and dynamic code brand checks. <strong>Import text</strong> (<code>with { type: "text" }</code>) is finished too, with its edition year still open.</p>
<p>As for support, <code>using</code> and <code>DisposableStack</code> are in Chrome 134, Firefox 141 and Node 24. <code>Temporal</code> is in Firefox 139, Chrome 144 and Node 26. Safari is the last to arrive on both, so check MDN before you drop the polyfill.</p>
<p>One floor below, <strong>at stage 3</strong> in December 2026, are deferred module evaluation (<code>import defer</code>), source phase imports for WebAssembly modules, an error stack accessor, await dictionary, curtailing "thenables" and RegExp buffer boundaries (<code>\\A</code>, <code>\\z</code>). <strong>Decorators</strong> are at stage 2.7. TypeScript has its own implementation, so the ones you write in Angular or NestJS aren't standard JavaScript yet.</p>
<blockquote>💡 Real world: <code>Date</code> bugs (month index from 0, local-time parsing of <code>"2026-12-10"</code> vs UTC, DST gaps) are among the most common bugs in booking and billing systems. Teams adopt Temporal today via the official polyfill and keep <code>Date</code> only at the edges (JSON, DB drivers).</blockquote>
<p>Now you can answer the comment on <code>toSorted</code>. It is ES2023, so it's been standard for a while. Whether <em>we</em> may use it depends on the oldest browser or Node version that we support, and that takes a minute to check. What to remember: stage 4 means it's real, the year is paperwork, and your runtime decides. To see how build tools close the gap for old browsers, continue to <a href="#/lesson/transpilers-bundlers">transpilers and bundlers</a>. If closures or <code>this</code> still feel slippery, go back to <a href="#/lesson/js-language-core">the language core</a>.</p>`,
        he: `<p>כמה פיצ'רים הגיעו ל-stage 4 במהלך 2026, אחרי שהמהדורה נסגרה. הם ייכנסו למהדורה של יוני 2027, ורובם כבר רצים. חפש את המילה <code>using</code> בחצי הראשון, ואת מה שחסר בתאריכים בחצי השני:</p>
<pre>// Explicit resource management: cleanup that can't be forgotten
async function exportReport() {
  await using db = await pool.connect();     // db[Symbol.asyncDispose]() runs at scope exit
  using tmp = openTempFile();                // even if the code below throws
  // ...
}                                            // disposed in reverse order: tmp, then db
const stack = new DisposableStack();         // manual version for dynamic resources

// Temporal: dates and times done right (replaces Date)
const meeting = Temporal.ZonedDateTime.from("2026-12-10T09:00[Asia/Jerusalem]");
meeting.add({ months: 1 }).toString();      // DST- and calendar-aware
Temporal.Now.instant();                     // exact time, nanosecond precision
Temporal.PlainDate.from("2026-02-28").add({ days: 1 }); // 2026-03-01, no time zone at all</pre>
<p>עם <code>using</code>, הניקוי קשור לבלוק. כשהוא נגמר, בין אם ב-return ובין אם ב-exception, המשאבים משתחררים בסדר הפוך, ואי אפשר לשכוח את ה-<code>finally</code>. <code>Temporal</code> מפריד בין דברים ש-<code>Date</code> ערבב: רגע מדויק, תאריך בלי שעה, ופגישה באזור זמן מסוים.</p>
<p>עוד דברים שגמורים ל-2027: איטרציה משותפת (<code>Iterator.zip</code>), חלוקת iterator לחתיכות, includes ו-join על <code>Iterator</code>, <code>Atomics.pause</code>, ובדיקות brand לקוד דינמי. גם <strong>import של טקסט</strong> (<code>with { type: "text" }</code>) גמור, ושנת המהדורה שלו עוד לא נקבעה.</p>
<p>ולגבי תמיכה, <code>using</code> ו-<code>DisposableStack</code> נמצאים ב-Chrome 134, ב-Firefox 141 וב-Node 24. <code>Temporal</code> נמצא ב-Firefox 139, ב-Chrome 144 וב-Node 26. Safari מגיע אחרון בשניהם, אז בדוק ב-MDN לפני שאתה מוריד את ה-polyfill.</p>
<p>קומה אחת מתחת, <strong>ב-stage 3</strong> בדצמבר 2026, נמצאים טעינת מודול דחויה (<code>import defer</code>), source phase imports למודולי WebAssembly, גישה ל-stack של שגיאה, await dictionary, צמצום הכוח של "thenables" וגבולות buffer ב-RegExp (<code>\\A</code>, <code>\\z</code>). <strong>Decorators</strong> נמצאים ב-stage 2.7. ל-TypeScript יש מימוש משלו, ולכן אלה שאתה כותב ב-Angular או ב-NestJS הם עדיין לא JavaScript סטנדרטי.</p>
<blockquote>💡 מהשטח: באגים של <code>Date</code> (חודשים שמתחילים מ-0, ניתוח של <code>"2026-12-10"</code> כזמן מקומי מול UTC, חורים של שעון קיץ) הם מהבאגים הנפוצים ביותר במערכות הזמנות וחיוב. צוותים מאמצים Temporal כבר היום דרך ה-polyfill הרשמי, ומשאירים את <code>Date</code> רק בקצוות (JSON, דרייברים של DB).</blockquote>
<p>עכשיו אפשר לענות על ההערה לגבי <code>toSorted</code>. זה ES2023, כלומר סטנדרט כבר זמן מה. אם <em>לנו</em> מותר להשתמש בו תלוי בדפדפן או בגרסת Node הכי ישנים שאנחנו תומכים בהם, וזה לוקח דקה לבדוק. מה לזכור: stage 4 אומר שזה אמיתי, השנה היא ניירת, וה-runtime שלך מחליט. כדי לראות איך כלי build סוגרים את הפער לדפדפנים ישנים, המשך אל <a href="#/lesson/transpilers-bundlers">השיעור על transpilers ו-bundlers</a>. אם closures או <code>this</code> עדיין מרגישים חמקמקים, חזור אל <a href="#/lesson/js-language-core">יסודות השפה</a>.</p>`
      }
    }
  ],
  handsOn: [
    { cmd: "node -p \"process.versions.v8 + ' ' + process.version\"", what: { en: "Which V8 and Node you run: that, not the ES year, decides which features exist.", he: "איזה V8 ואיזה Node אתה מריץ: זה, ולא שנת ה-ES, קובע אילו פיצ'רים קיימים." } },
    { cmd: "node -p \"[typeof Iterator?.concat, typeof Map.prototype.getOrInsert, typeof Uint8Array.fromBase64, typeof Math.sumPrecise, typeof Temporal]\"", what: { en: "Feature-detect the ES2026/2027 APIs in your runtime (Node 26 prints mostly 'function'; Node 22 mostly 'undefined').", he: "לזהות את ה-APIs של ES2026 ו-ES2027 ב-runtime שלך (Node 26 מדפיס בעיקר 'function'; Node 22 בעיקר 'undefined')." } },
    { cmd: "npx browserslist \"defaults, not dead\"", what: { en: "See the browser versions your build targets; compare with the MDN compatibility table before using a new API without a polyfill.", he: "לראות לאילו גרסאות דפדפן ה-build שלך מכוון; להשוות לטבלת התאימות של MDN לפני שמשתמשים ב-API חדש בלי polyfill." } }
  ],
  mnemonic: {
    en: "\"Stage 4 = two engines shipped; ES year = paperwork; your runtime = truth.\" 2022 at/hasOwn, 2023 toSorted, 2024 groupBy, 2025 Sets & iterators, 2026 getOrInsert & base64, 2027 Temporal & using.",
    he: "\"Stage 4 = שני מנועים כבר שחררו; שנת ה-ES = ניירת; ה-runtime שלך = האמת.\" 2022 at/hasOwn, 2023 toSorted, 2024 groupBy, 2025 Sets ו-iterators, 2026 getOrInsert ו-base64, 2027 Temporal ו-using."
  },
  pitfalls: [
    { en: "Setting TypeScript `lib` to a new ES year without polyfills. It type-checks fine and throws 'is not a function' on older browsers in production.", he: "לקבוע ב-TypeScript <code>lib</code> לשנת ES חדשה בלי polyfills. בדיקת הטיפוסים עוברת, ובפרודקשן זה זורק 'is not a function' בדפדפנים ישנים." },
    { en: "Assuming stage 3 is final. Decorators went through incompatible versions for years; ship stage 3 features only behind a polyfill or a compiler you control.", he: "להניח ש-stage 3 זה סופי. Decorators עברו גרסאות לא תואמות במשך שנים; משתמשים בפיצ'רים של stage 3 רק מאחורי polyfill או קומפיילר שבשליטתך." },
    { en: "Using `sort()`/`reverse()`/`splice()` on state arrays. They mutate in place, so frameworks that compare references don't see a change. Use toSorted/toReversed/toSpliced/with.", he: "שימוש ב-<code>sort()</code>, <code>reverse()</code> או <code>splice()</code> על מערכים של state. הם משנים במקום, ולכן frameworks שמשווים references לא רואים שינוי. תשתמש ב-toSorted, toReversed, toSpliced ו-with." }
  ],
  interview: [
    {
      q: { en: "How does a feature get into JavaScript, and when is it safe to use?", he: "איך פיצ'ר נכנס ל-JavaScript, ומתי בטוח להשתמש בו?" },
      a: { en: "Through TC39's stages: 1 (problem), 2 (draft), 2.7 (spec done, tests), 3 (implement), 4 (two shipping implementations pass Test262), then it's in the next June edition. 'Safe' is a runtime question: check that every browser in your browserslist and your Node LTS ship it (MDN compat or Baseline), or add a polyfill. The ES year alone means nothing for support.", he: "דרך השלבים של TC39: 1 (בעיה), 2 (טיוטה), 2.7 (spec גמור, בדיקות), 3 (מימוש), 4 (שני מימושים ב-production עוברים את Test262), ואז הוא נכנס למהדורה של יוני הבא. 'בטוח' זו שאלה של runtime: לבדוק שכל דפדפן ב-browserslist שלך וגרסת ה-LTS של Node תומכים בו (תאימות ב-MDN או Baseline), או להוסיף polyfill. שנת ה-ES לבדה לא אומרת כלום על תמיכה." }
    },
    {
      q: { en: "Name three recent JavaScript additions you'd use in a backend service and why.", he: "תן שלוש תוספות אחרונות ל-JavaScript שהיית משתמש בהן בשירות backend, ולמה." },
      a: { en: "`await using` for DB connections and file handles, so cleanup runs even on exceptions; `Map.getOrInsertComputed` for caches and per-key pools without get/has/set races in code; `Uint8Array.fromBase64/toBase64` for tokens and binary payloads without Buffer or btoa hacks; `Error.isError` in shared error middleware; `Promise.withResolvers` to wrap event-based APIs. Each removes a hand-written helper that tends to be subtly wrong.", he: "<code>await using</code> לחיבורי DB ול-file handles, כדי שהניקוי ירוץ גם כשיש exception; <code>Map.getOrInsertComputed</code> ל-caches ול-pools לפי מפתח, בלי רצף get/has/set בקוד; <code>Uint8Array.fromBase64/toBase64</code> לטוקנים ול-payloads בינאריים בלי טריקים של Buffer או btoa; <code>Error.isError</code> ב-middleware משותף של שגיאות; <code>Promise.withResolvers</code> לעטיפה של APIs מבוססי events. כל אחד מהם מחליף helper שכתבו ביד ושבדרך כלל שגוי בפרט קטן." }
    }
  ],
  quiz: [
    {
      q: { en: "What does TC39 stage 4 require?", he: "מה דורש stage 4 ב-TC39?" },
      options: [
        { en: "A champion and a GitHub repo", he: "Champion ו-repo ב-GitHub" },
        { en: "Two compatible shipping implementations passing Test262, and an approved spec PR", he: "שני מימושים תואמים ב-production שעוברים את Test262, ו-PR מאושר ל-spec" },
        { en: "Support in every browser", he: "תמיכה בכל דפדפן" },
        { en: "A TypeScript implementation", he: "מימוש ב-TypeScript" }
      ],
      answer: 1,
      explain: { en: "Stage 4 means two shipping implementations and tests, not universal support. Some browsers may still lack it; always check compatibility.", he: "Stage 4 אומר שני מימושים שכבר יצאו ובדיקות, לא תמיכה אוניברסלית. ייתכן שלחלק מהדפדפנים עדיין אין אותו; תמיד בודקים תאימות." }
    },
    {
      q: { en: "Which of these is NOT part of ECMAScript?", he: "מה מהבאים הוא לא חלק מ-ECMAScript?" },
      options: [
        { en: "Object.groupBy", he: "Object.groupBy" },
        { en: "Promise.withResolvers", he: "Promise.withResolvers" },
        { en: "structuredClone", he: "structuredClone" },
        { en: "Array.prototype.toSorted", he: "Array.prototype.toSorted" }
      ],
      answer: 2,
      explain: { en: "structuredClone (like fetch and setTimeout) is defined by the WHATWG HTML standard, not TC39. Node implements it too, but it's a web platform API.", he: "structuredClone (כמו fetch ו-setTimeout) מוגדר בסטנדרט HTML של WHATWG, לא ב-TC39. גם Node מממש אותו, אבל זה API של פלטפורמת ה-web." }
    },
    {
      q: { en: "`const b = a.toSorted()`: what happens to `a`?", he: "<code>const b = a.toSorted()</code>: מה קורה ל-<code>a</code>?" },
      options: [
        { en: "It's sorted in place, b === a", he: "הוא ממוין במקום, b === a" },
        { en: "Nothing; b is a sorted copy", he: "כלום; b הוא עותק ממוין" },
        { en: "It's frozen", he: "הוא מוקפא" },
        { en: "It's emptied", he: "הוא מתרוקן" }
      ],
      answer: 1,
      explain: { en: "toSorted, toReversed, toSpliced and with (ES2023) return new arrays and leave the original untouched, which is what state-based UI frameworks need.", he: "toSorted, toReversed, toSpliced ו-with (ES2023) מחזירים מערכים חדשים ולא נוגעים במקורי, וזה בדיוק מה ש-frameworks של UI מבוססי state צריכים." }
    },
    {
      q: { en: "Which edition will Temporal and `using` be published in?", he: "באיזו מהדורה יתפרסמו Temporal ו-using?" },
      options: [
        { en: "ES2024", he: "ES2024" },
        { en: "ES2025", he: "ES2025" },
        { en: "ES2027 (stage 4 reached in 2026)", he: "ES2027 (הגיעו ל-stage 4 ב-2026)" },
        { en: "They're still stage 2", he: "הם עדיין ב-stage 2" }
      ],
      answer: 2,
      explain: { en: "Both reached stage 4 after the ES2026 cutoff, so TC39 lists them for 2027. Firefox, Chrome and Node already ship them; Safari is the last to arrive.", he: "שניהם הגיעו ל-stage 4 אחרי נקודת החיתוך של ES2026, אז TC39 משייכת אותם ל-2027. Firefox, Chrome ו-Node כבר מספקים אותם; Safari מגיע אחרון." }
    }
  ],
  related: ["js-language-core", "transpilers-bundlers", "compilers-how-code-runs", "pr-async-await"]
});

/* ------------------------------------------------------------------ */
/* 4. React in depth                                                    */
/* ------------------------------------------------------------------ */
INFRA.lessons.push({
  id: "react-deep",
  track: "web",
  order: 4,
  icon: "⚛️",
  level: 3,
  minutes: 22,
  title: { en: "React in Depth: Rendering, Hooks, the Compiler and Server Components", he: "React לעומק: רינדור, hooks, ה-Compiler ו-Server Components" },
  tldr: {
    en: "A React render is just calling your component function to get a description of the UI; React diffs it by type and key and commits the minimum DOM changes. Most bugs come from effects that shouldn't exist, stale closures and bad keys; most slowness from re-rendering too much, which the React Compiler (1.0 since October 2025) now memoizes for you. React 19 (current: 19.3) adds Actions, use(), useOptimistic and form actions, and Server Components move data fetching to the server, which makes Server Functions public endpoints you must secure.",
    he: "רינדור ב-React הוא פשוט קריאה לפונקציית הקומפוננטה שלך כדי לקבל תיאור של ה-UI; React משווה אותו לפי type ו-key ועושה commit למינימום שינויי DOM. רוב הבאגים מגיעים מ-effects שלא צריכים להתקיים, מ-closures מיושנים ומ-keys גרועים; רוב האיטיות מרינדור מיותר, שה-React Compiler (גרסה 1.0 מאוקטובר 2025) עושה לו עכשיו memoization בשבילך. React 19 (הגרסה הנוכחית 19.3) מוסיף Actions, use(), useOptimistic ו-form actions, ו-Server Components מעבירים את שליפת המידע לשרת, מה שהופך את ה-Server Functions ל-endpoints ציבוריים שחייבים לאבטח."
  },
  intro: {
    en: `<p>A bug report comes with a screen recording. A user types a note into the third row of a list, deletes the first row, and the note jumps to a different task. No error, no warning in the console. The developer watches the recording three times and says, "React is broken."</p>
<p>React did exactly what it was told. It keeps state for you between renders, and it has its own way of deciding which state belongs to which row. In this lesson we'll build that picture in our heads, first what a render is, then hooks, performance and the newer React 19 features, and finally the code that now runs on the server. By the end you'll be able to predict what React will do instead of trying things until it works.</p>`,
    he: `<p>דיווח על באג מגיע עם הקלטת מסך. משתמש מקליד הערה בשורה השלישית של רשימה, מוחק את השורה הראשונה, וההערה קופצת למשימה אחרת. אין שגיאה ואין אזהרה ב-console. המפתח צופה בהקלטה שלוש פעמים ואומר: "React מקולקל".</p>
<p>React עשה בדיוק את מה שאמרו לו. הוא שומר בשבילך state בין רינדורים, ויש לו דרך משלו להחליט איזה state שייך לאיזו שורה. בשיעור הזה נבנה את התמונה הזו בראש: קודם מה זה רינדור, אחר כך hooks, ביצועים והפיצ'רים החדשים של React 19, ולבסוף הקוד שרץ היום בשרת. בסוף תוכל לחזות מה React יעשה, במקום לנסות דברים עד שזה עובד.</p>`
  },
  analogy: {
    en: "React is an architect who never touches bricks. Every time something changes, you (the component) hand him a fresh full blueprint of the house. He lays it over yesterday's blueprint, circles only the differences, and sends a builder (the commit phase) to change just those walls. Keys are the room labels: if you relabel the rooms randomly, he tears down and rebuilds rooms that didn't change, and the furniture inside (state) is lost.",
    he: "React הוא אדריכל שאף פעם לא נוגע בלבנים. בכל פעם שמשהו משתנה, אתה (הקומפוננטה) נותן לו תוכנית מלאה וחדשה של הבית. הוא מניח אותה מעל התוכנית של אתמול, מקיף רק את ההבדלים, ושולח קבלן (שלב ה-commit) לשנות רק את הקירות האלה. ה-keys הם השלטים על החדרים: אם תחליף את השלטים באקראי, הוא יהרוס ויבנה מחדש חדרים שלא השתנו, והרהיטים בפנים (ה-state) ילכו לאיבוד."
  },
  sections: [
    {
      h: { en: "What happens when state changes", he: "מה קורה כש-state משתנה" },
      body: {
        en: `<p>React updates the screen in three steps. <strong>Rendering</strong> means that React calls your function and gets back a description of the UI. The function has to be pure: the same props and state give the same output, with no side effects on the way.</p>
<p><strong>Reconciliation</strong> compares the new description with the previous one. If the same <em>type</em> of component is at the same position, React keeps it together with its state. If the type is different, the whole subtree is unmounted. <strong>Commit</strong> then applies the changes to the DOM and runs the effects.</p>
<p>A component renders again when its state changes, when its parent renders, or when a context that it reads changes. Getting "the same props" doesn't stop it, unless it's memoized.</p>
<p>One consequence surprises everyone once. Inside a render, state is a snapshot and doesn't change:</p>
<pre>function Cart() {
  const [count, setCount] = useState(0);
  function addThree() {
    setCount(count + 1); setCount(count + 1); setCount(count + 1);
  }               // count is a snapshot of THIS render: result is 1, not 3
  function addThreeRight() {
    setCount(c =&gt; c + 1); setCount(c =&gt; c + 1); setCount(c =&gt; c + 1);
  }               // updater functions queue: result is 3
  // all updates in one event are batched into ONE re-render
}</pre>
<p><code>count</code> is 0 in all three calls of the first function, so all three say "set it to 1". The updater form asks React for the latest value each time, and gets to 3.</p>
<p>Now to our jumping note. In a list, the position isn't enough, because rows move. The <strong>key</strong> tells React which row is which:</p>
<pre>{todos.map((t, i) =&gt; &lt;TodoRow key={i} todo={t} /&gt;)}    // BAD: delete row 0 and every row's
                                                     // state (an open editor, an input) shifts
{todos.map(t =&gt; &lt;TodoRow key={t.id} todo={t} /&gt;)}       // GOOD: stable identity
&lt;Profile key={userId} /&gt;   // trick: changing key resets all state inside</pre>
<p>With <code>key={i}</code>, after row 0 is deleted, the old row 1 becomes the new row 0 and receives its state. React compared the keys, found the same numbers, and saw no reason to move anything. With <code>key={t.id}</code> the note stays with its task.</p>
<blockquote>💡 Real world: "I typed into row 3, deleted row 1, and now my text is in the wrong row" is always an index key. So is "the animation plays on the wrong item".</blockquote>
<p>So React remembers things by position and by key. Hooks take this idea one step further.</p>`,
        he: `<p>React מעדכן את המסך בשלושה צעדים. <strong>רינדור</strong> אומר ש-React קורא לפונקציה שלך ומקבל ממנה תיאור של ה-UI. הפונקציה חייבת להיות טהורה: אותם props ואותו state נותנים אותה תוצאה, בלי side effects בדרך.</p>
<p><strong>Reconciliation</strong> משווה את התיאור החדש לקודם. אם אותו <em>type</em> של קומפוננטה נמצא באותו מיקום, React משאיר אותה יחד עם ה-state שלה. אם ה-type שונה, כל תת-העץ יורד (unmount). אחר כך ה-<strong>commit</strong> מחיל את השינויים על ה-DOM ומריץ את ה-effects.</p>
<p>קומפוננטה מתרנדרת שוב כשה-state שלה משתנה, כשההורה שלה מתרנדר, או כש-context שהיא קוראת משתנה. זה שהיא קיבלה "אותם props" לא עוצר את זה, אלא אם היא עברה memoization.</p>
<p>יש לזה תוצאה אחת שמפתיעה כל אחד פעם אחת. בתוך רינדור, ה-state הוא צילום של רגע אחד (snapshot) ולא משתנה:</p>
<pre>function Cart() {
  const [count, setCount] = useState(0);
  function addThree() {
    setCount(count + 1); setCount(count + 1); setCount(count + 1);
  }               // count is a snapshot of THIS render: result is 1, not 3
  function addThreeRight() {
    setCount(c =&gt; c + 1); setCount(c =&gt; c + 1); setCount(c =&gt; c + 1);
  }               // updater functions queue: result is 3
  // all updates in one event are batched into ONE re-render
}</pre>
<p><code>count</code> הוא 0 בשלוש הקריאות של הפונקציה הראשונה, ולכן שלושתן אומרות "קבע אותו ל-1". הצורה עם פונקציית updater מבקשת מ-React את הערך העדכני בכל פעם, ומגיעה ל-3.</p>
<p>ועכשיו להערה הקופצת שלנו. ברשימה המיקום לא מספיק, כי שורות זזות. ה-<strong>key</strong> אומר ל-React איזו שורה היא איזו:</p>
<pre>{todos.map((t, i) =&gt; &lt;TodoRow key={i} todo={t} /&gt;)}    // BAD: delete row 0 and every row's
                                                     // state (an open editor, an input) shifts
{todos.map(t =&gt; &lt;TodoRow key={t.id} todo={t} /&gt;)}       // GOOD: stable identity
&lt;Profile key={userId} /&gt;   // trick: changing key resets all state inside</pre>
<p>עם <code>key={i}</code>, אחרי ששורה 0 נמחקת, שורה 1 הישנה הופכת לשורה 0 החדשה ומקבלת את ה-state שלה. React השווה את ה-keys, מצא אותם מספרים, ולא ראה סיבה להזיז משהו. עם <code>key={t.id}</code> ההערה נשארת עם המשימה שלה.</p>
<blockquote>💡 מהשטח: "הקלדתי בשורה 3, מחקתי את שורה 1, ועכשיו הטקסט שלי בשורה הלא נכונה" זה תמיד key לפי אינדקס. גם "האנימציה רצה על הפריט הלא נכון".</blockquote>
<p>כלומר React זוכר דברים לפי מיקום ולפי key. ה-hooks לוקחים את הרעיון הזה צעד קדימה.</p>`
      }
    },
    {
      h: { en: "Hooks, and the effect you probably don't need", he: "hooks, וה-effect שכנראה לא צריך" },
      body: {
        en: `<p>React doesn't know the names of your state variables. It identifies each hook by the <em>order</em> in which it's called. That's the reason for the <strong>Rules of Hooks</strong>: call them only at the top level of a component or a custom hook, never inside a condition or a loop, or after an early return. The plugin <code>eslint-plugin-react-hooks</code> checks this, and its warnings deserve to be treated as errors.</p>
<p>The hook that causes the most trouble is <strong><code>useEffect</code></strong>. It has one purpose: to synchronize with something <em>outside</em> React, such as a WebSocket, a chart library or <code>document.title</code>. Calculating one value from another isn't that, and neither is reacting to a click:</p>
<pre>// BAD: extra render, and a frame where fullName is stale
const [fullName, setFullName] = useState("");
useEffect(() =&gt; setFullName(first + " " + last), [first, last]);
// GOOD: compute during render
const fullName = first + " " + last;

// BAD: "when submitted, send" via effect
useEffect(() =&gt; { if (submitted) post(form); }, [submitted]);
// GOOD: do it in the event handler that caused it
function onSubmit() { post(form); }</pre>
<p>In the first pair, the bad version draws the screen with an old name and then draws it again. In the second, the request is sent because a variable changed, although what really happened is that a user submitted a form. If you can say what the user did, the code belongs in the event handler.</p>
<p>When you do need an effect, think about the way out as well. The function that you return is the cleanup, and it also solves races:</p>
<pre>useEffect(() =&gt; {
  const ac = new AbortController();
  fetch("/api/user/" + id, { signal: ac.signal })
    .then(r =&gt; r.json()).then(setUser)
    .catch(e =&gt; { if (e.name !== "AbortError") setError(e); });
  return () =&gt; ac.abort();          // id changed fast? the old response can't win
}, [id]);</pre>
<p>If <code>id</code> changes from 5 to 6 while the first request is on its way, the cleanup cancels it, and the late answer about user 5 can't overwrite user 6.</p>
<p>In development, <code>StrictMode</code> mounts, unmounts and mounts again every component once, on purpose. If you see a double request or a double subscription there, a cleanup is missing. There's also <strong><code>useEffectEvent</code></strong> (stable since React 19.2), which lets an effect read the latest props, such as a theme or a logger, without subscribing again whenever they change.</p>
<blockquote>⚠️ Production tip: most production data fetching shouldn't be a raw <code>useEffect</code> at all. Use your framework's loader or Server Components, or TanStack Query/SWR, which handle caching, dedup, retries and race conditions for you.</blockquote>
<p>The code is correct now. Is it also fast?</p>`,
        he: `<p>React לא מכיר את השמות של משתני ה-state שלך. הוא מזהה כל hook לפי <em>הסדר</em> שבו קוראים לו. זו הסיבה ל-<strong>Rules of Hooks</strong>: קוראים להם רק ברמה העליונה של קומפוננטה או של custom hook, ואף פעם לא בתוך תנאי או לולאה, או אחרי return מוקדם. הפלאגין <code>eslint-plugin-react-hooks</code> בודק את זה, וכדאי להתייחס לאזהרות שלו כמו לשגיאות.</p>
<p>ה-hook שעושה הכי הרבה צרות הוא <strong><code>useEffect</code></strong>. יש לו מטרה אחת: לסנכרן עם משהו <em>מחוץ</em> ל-React, כמו WebSocket, ספריית גרפים או <code>document.title</code>. לחשב ערך אחד מתוך אחר זה לא זה, וגם לא להגיב לקליק:</p>
<pre>// BAD: extra render, and a frame where fullName is stale
const [fullName, setFullName] = useState("");
useEffect(() =&gt; setFullName(first + " " + last), [first, last]);
// GOOD: compute during render
const fullName = first + " " + last;

// BAD: "when submitted, send" via effect
useEffect(() =&gt; { if (submitted) post(form); }, [submitted]);
// GOOD: do it in the event handler that caused it
function onSubmit() { post(form); }</pre>
<p>בזוג הראשון, הגרסה הרעה מציירת את המסך עם שם ישן ואז מציירת אותו שוב. בזוג השני הבקשה נשלחת כי משתנה השתנה, למרות שמה שבאמת קרה הוא שמשתמש שלח טופס. אם אתה יכול להגיד מה המשתמש עשה, המקום של הקוד הוא ב-event handler.</p>
<p>כשבאמת צריך effect, חושבים גם על היציאה ממנו. הפונקציה שמחזירים היא ה-cleanup, והיא פותרת גם race conditions:</p>
<pre>useEffect(() =&gt; {
  const ac = new AbortController();
  fetch("/api/user/" + id, { signal: ac.signal })
    .then(r =&gt; r.json()).then(setUser)
    .catch(e =&gt; { if (e.name !== "AbortError") setError(e); });
  return () =&gt; ac.abort();          // id changed fast? the old response can't win
}, [id]);</pre>
<p>אם <code>id</code> משתנה מ-5 ל-6 בזמן שהבקשה הראשונה בדרך, ה-cleanup מבטל אותה, והתשובה המאוחרת על משתמש 5 לא יכולה לדרוס את משתמש 6.</p>
<p>בסביבת פיתוח, <code>StrictMode</code> עושה בכוונה mount, unmount ושוב mount לכל קומפוננטה פעם אחת. אם אתה רואה שם בקשה כפולה או subscription כפול, חסר cleanup. יש גם <strong><code>useEffectEvent</code></strong> (יציב מאז React 19.2), שמאפשר ל-effect לקרוא את ה-props העדכניים, כמו theme או logger, בלי לעשות subscribe מחדש בכל פעם שהם משתנים.</p>
<blockquote>⚠️ טיפ לפרודקשן: רוב שליפת המידע בפרודקשן לא אמורה להיות <code>useEffect</code> חשוף בכלל. תשתמש ב-loader של ה-framework או ב-Server Components, או ב-TanStack Query או SWR, שמטפלים בשבילך ב-caching, dedup, retries וב-race conditions.</blockquote>
<p>עכשיו הקוד נכון. האם הוא גם מהיר?</p>`
      }
    },
    {
      h: { en: "When rendering is too much", he: "כשיש יותר מדי רינדורים" },
      body: {
        en: `<p>By default, when a parent renders, all its children render too. That sounds wasteful and is usually fine, because calling functions is cheap and changing the DOM is the expensive part. It starts to hurt when a big subtree renders again on every keystroke.</p>
<p>The traditional cure is memoization: <code>memo</code> skips a component whose props haven't changed, and <code>useMemo</code> and <code>useCallback</code> keep values and functions the same between renders:</p>
<pre>const Row = memo(function Row({ item, onSelect }) { /* ... */ });
function Table({ items, filter }) {
  const visible = useMemo(() =&gt; items.filter(filter), [items, filter]);
  const onSelect = useCallback(id =&gt; setSelected(id), []);
  return visible.map(i =&gt; &lt;Row key={i.id} item={i} onSelect={onSelect} /&gt;);
}  // without useCallback, onSelect is a new function each render and memo(Row) is useless</pre>
<p>The comment at the end shows how fragile this is. One function without <code>useCallback</code> is a new prop on every render, and the whole effort is lost.</p>
<p>That's a good job for a machine. The <strong>React Compiler</strong> (v1.0, stable since October 2025) is a plugin that runs at build time (Babel, with integrations for Vite, Next.js and Expo) and adds this memoization for you, in smaller pieces than people write by hand. It works only on code that follows the Rules of React: pure rendering, no changing of props or state, hooks at the top level. Code that breaks them is skipped and not compiled wrongly, and the ESLint rules tell you why.</p>
<p>Sometimes the work is really needed, and then the question is what comes first. A <strong>transition</strong> marks an update as not urgent. Typing stays responsive, and the heavy part renders in the background and can be interrupted:</p>
<pre>const [query, setQuery] = useState("");
const deferredQuery = useDeferredValue(query);   // list renders with a lagging value
// or: startTransition(() =&gt; setTab("reports"));
&lt;input value={query} onChange={e =&gt; setQuery(e.target.value)} /&gt;
&lt;SearchResults query={deferredQuery} /&gt;</pre>
<p>The input shows every letter immediately, and the results may be a step behind it. For the user that's much better than an input that gets stuck.</p>
<blockquote>💡 Real world: measure before memoizing. React DevTools Profiler ("Highlight updates when components render") and, since 19.2, React's own tracks in the Chrome Performance panel (Scheduler and Components) show exactly which components re-render and why. A single context provider whose value is a new object on every render is the most common cause of "the whole app re-renders".</blockquote>
<p>So far we've changed state that lives in the browser. Most real updates also have to travel to a server and back.</p>`,
        he: `<p>כברירת מחדל, כשהורה מתרנדר, כל הילדים שלו מתרנדרים גם. זה נשמע בזבזני ובדרך כלל זה בסדר, כי לקרוא לפונקציות זה זול, ולשנות את ה-DOM זה החלק היקר. זה מתחיל לכאוב כשתת-עץ גדול מתרנדר מחדש בכל הקשה על מקש.</p>
<p>התרופה המסורתית היא memoization: <code>memo</code> מדלג על קומפוננטה שה-props שלה לא השתנו, ו-<code>useMemo</code> ו-<code>useCallback</code> שומרים על אותם ערכים ואותן פונקציות בין רינדורים:</p>
<pre>const Row = memo(function Row({ item, onSelect }) { /* ... */ });
function Table({ items, filter }) {
  const visible = useMemo(() =&gt; items.filter(filter), [items, filter]);
  const onSelect = useCallback(id =&gt; setSelected(id), []);
  return visible.map(i =&gt; &lt;Row key={i.id} item={i} onSelect={onSelect} /&gt;);
}  // without useCallback, onSelect is a new function each render and memo(Row) is useless</pre>
<p>ההערה בסוף מראה כמה זה שביר. פונקציה אחת בלי <code>useCallback</code> היא prop חדש בכל רינדור, וכל המאמץ הולך לאיבוד.</p>
<p>זו עבודה טובה למכונה. ה-<strong>React Compiler</strong> (גרסה 1.0, יציבה מאוקטובר 2025) הוא plugin שרץ בזמן build (Babel, עם אינטגרציות ל-Vite, Next.js ו-Expo) ומוסיף את ה-memoization הזה בשבילך, בחתיכות קטנות יותר ממה שאנשים כותבים ביד. הוא עובד רק על קוד ששומר על ה-Rules of React: רינדור טהור, בלי לשנות props או state, ו-hooks ברמה העליונה. על קוד ששובר אותם הוא מדלג ולא מקמפל אותו לא נכון, וחוקי ה-ESLint אומרים לך למה.</p>
<p>לפעמים העבודה באמת נחוצה, ואז השאלה היא מה קודם. <strong>Transition</strong> מסמן עדכון כלא דחוף. ההקלדה נשארת מהירה, והחלק הכבד מתרנדר ברקע ואפשר לקטוע אותו:</p>
<pre>const [query, setQuery] = useState("");
const deferredQuery = useDeferredValue(query);   // list renders with a lagging value
// or: startTransition(() =&gt; setTab("reports"));
&lt;input value={query} onChange={e =&gt; setQuery(e.target.value)} /&gt;
&lt;SearchResults query={deferredQuery} /&gt;</pre>
<p>ה-input מציג כל אות מיד, והתוצאות יכולות לפגר אחריו בצעד. בשביל המשתמש זה הרבה יותר טוב מ-input שנתקע.</p>
<blockquote>💡 מהשטח: מודדים לפני שעושים memoization. ה-Profiler של React DevTools ("Highlight updates when components render") ומאז 19.2 גם ה-tracks של React עצמו בפאנל Performance של Chrome (Scheduler ו-Components) מראים בדיוק אילו קומפוננטות מתרנדרות ולמה. context provider יחיד שה-value שלו הוא object חדש בכל רינדור הוא הסיבה הנפוצה ביותר ל"כל האפליקציה מתרנדרת".</blockquote>
<p>עד עכשיו שינינו state שחי בדפדפן. רוב העדכונים האמיתיים צריכים גם לנסוע לשרת ולחזור.</p>`
      }
    },
    {
      h: { en: "React 19: updates that wait for a server", he: "React 19: עדכונים שמחכים לשרת" },
      body: {
        en: `<p>Every form used to need the same three pieces of state: is it sending, did it fail, and what do we show in the meantime. React 19 (December 2024) took this job over. An <strong>Action</strong> is an async function that runs inside a transition, and React follows its pending state, its errors and its optimistic updates. Here is a form that changes a name:</p>
<pre>function ChangeName({ current }) {
  const [optimisticName, setOptimisticName] = useOptimistic(current);
  const [error, submit, isPending] = useActionState(async (prev, formData) =&gt; {
    const name = formData.get("name");
    setOptimisticName(name);                 // show it right away
    const err = await updateName(name);      // when the action ends, the real value takes over again
    return err ?? null;
  }, null);
  return (
    &lt;form action={submit}&gt;                  {/* form actions: no onSubmit/preventDefault */}
      &lt;p&gt;Hello {optimisticName}&lt;/p&gt;
      &lt;input name="name" /&gt;
      &lt;SubmitButton /&gt;                       {/* uses useFormStatus() for pending */}
      {error &amp;&amp; &lt;p role="alert"&gt;{error}&lt;/p&gt;}
    &lt;/form&gt;
  );
}
const user = use(userPromise);   // use(): read a promise or context, even conditionally; suspends</pre>
<p><code>useActionState</code> returns the last error, the function to give the form, and whether it is still running. <code>useOptimistic</code> shows the new name before the server has answered. When the action ends, React drops the optimistic value and shows <code>current</code> again. If the update succeeded, <code>current</code> should already hold the new name, because the parent refreshed it. If it failed, the old name returns by itself, and this is the automatic rollback.</p>
<p>React 19 also cleaned up some small annoyances. <code>ref</code> is an ordinary prop (no more <code>forwardRef</code>), <code>&lt;title&gt;</code> and <code>&lt;meta&gt;</code> can be rendered anywhere and move to the <code>&lt;head&gt;</code>, stylesheets and scripts aren't loaded twice, and hydration errors are easier to read. The versions since then:</p>
<table>
<tr><th>Version</th><th>Date</th><th>Headline</th></tr>
<tr><td>19.0</td><td>Dec 2024</td><td>Actions, useActionState, useOptimistic, use(), form actions, Server Components stable</td></tr>
<tr><td>19.2</td><td>Oct 2025</td><td><code>&lt;Activity&gt;</code> (hide UI but keep state, pre-render the next screen), useEffectEvent, partial pre-rendering, Performance tracks</td></tr>
<tr><td>19.3</td><td>Sep 2026</td><td><code>&lt;ViewTransition&gt;</code> and Fragment refs stable, <code>addTransitionType</code>, Trusted Types support</td></tr>
</table>
<blockquote>💡 Real world: <code>useOptimistic</code> turns a "like" button from a 300 ms wait into an instant toggle with automatic rollback on error, the same UX pattern every social app hand-rolled for years.</blockquote>
<p>The table mentions one more thing in its first row, and it's the biggest change of all: components that never reach the browser.</p>`,
        he: `<p>פעם כל טופס היה צריך את אותם שלושה חלקי state: האם הוא בשליחה, האם הוא נכשל, ומה מציגים בינתיים. React 19 (דצמבר 2024) לקח על עצמו את העבודה הזו. <strong>Action</strong> היא פונקציה אסינכרונית שרצה בתוך transition, ו-React עוקב אחרי מצב ה-pending שלה, אחרי השגיאות ואחרי העדכונים האופטימיים. הנה טופס שמשנה שם:</p>
<pre>function ChangeName({ current }) {
  const [optimisticName, setOptimisticName] = useOptimistic(current);
  const [error, submit, isPending] = useActionState(async (prev, formData) =&gt; {
    const name = formData.get("name");
    setOptimisticName(name);                 // show it right away
    const err = await updateName(name);      // when the action ends, the real value takes over again
    return err ?? null;
  }, null);
  return (
    &lt;form action={submit}&gt;                  {/* form actions: no onSubmit/preventDefault */}
      &lt;p&gt;Hello {optimisticName}&lt;/p&gt;
      &lt;input name="name" /&gt;
      &lt;SubmitButton /&gt;                       {/* uses useFormStatus() for pending */}
      {error &amp;&amp; &lt;p role="alert"&gt;{error}&lt;/p&gt;}
    &lt;/form&gt;
  );
}
const user = use(userPromise);   // use(): read a promise or context, even conditionally; suspends</pre>
<p><code>useActionState</code> מחזיר את השגיאה האחרונה, את הפונקציה שנותנים לטופס, ואם היא עדיין רצה. <code>useOptimistic</code> מציג את השם החדש לפני שהשרת ענה. כשה-action מסתיים, React זורק את הערך האופטימי וחוזר להציג את <code>current</code>. אם העדכון הצליח, <code>current</code> כבר אמור להכיל את השם החדש, כי ההורה רענן אותו. אם הוא נכשל, השם הישן חוזר לבד, וזה ה-rollback האוטומטי.</p>
<p>React 19 גם סידר כמה מטרדים קטנים. <code>ref</code> הוא prop רגיל (בלי <code>forwardRef</code>), אפשר לרנדר <code>&lt;title&gt;</code> ו-<code>&lt;meta&gt;</code> בכל מקום והם עוברים ל-<code>&lt;head&gt;</code>, stylesheets ו-scripts לא נטענים פעמיים, ושגיאות hydration קלות יותר לקריאה. אלה הגרסאות מאז:</p>
<table>
<tr><th>גרסה</th><th>תאריך</th><th>עיקר</th></tr>
<tr><td>19.0</td><td>דצמבר 2024</td><td>Actions, useActionState, useOptimistic, use(), form actions, Server Components יציבים</td></tr>
<tr><td>19.2</td><td>אוקטובר 2025</td><td><code>&lt;Activity&gt;</code> (להסתיר UI אבל לשמור state, לרנדר מראש את המסך הבא), useEffectEvent, partial pre-rendering, Performance tracks</td></tr>
<tr><td>19.3</td><td>ספטמבר 2026</td><td><code>&lt;ViewTransition&gt;</code> ו-Fragment refs יציבים, <code>addTransitionType</code>, תמיכה ב-Trusted Types</td></tr>
</table>
<blockquote>💡 מהשטח: <code>useOptimistic</code> הופך כפתור "לייק" מהמתנה של 300 ms ל-toggle מיידי עם rollback אוטומטי בשגיאה, אותה תבנית UX שכל אפליקציה חברתית כתבה ביד במשך שנים.</blockquote>
<p>הטבלה מזכירה בשורה הראשונה עוד דבר אחד, והוא השינוי הגדול מכולם: קומפוננטות שאף פעם לא מגיעות לדפדפן.</p>`
      }
    },
    {
      h: { en: "Components on the server, and a door to lock", he: "קומפוננטות בשרת, ודלת שצריך לנעול" },
      body: {
        en: `<p><strong>React Server Components (RSC)</strong> run only on the server, at build time or for each request. They can be <code>async</code>, read the database directly, and send the browser a serialized tree of UI. <strong>Their code and their dependencies never reach the client.</strong> The interactive parts are Client Components, marked with <code>"use client"</code> at the top of the file. An orders page can look like this:</p>
<pre>// app/orders/page.jsx  (Server Component, the default in Next.js App Router)
import { db } from "@/lib/db";
import OrderFilter from "./OrderFilter";      // "use client" inside
export default async function OrdersPage() {
  const orders = await db.order.findMany({ take: 50 });   // no API layer
  return &lt;OrderFilter orders={orders} /&gt;;               // props must be serializable
}

// app/orders/actions.js
"use server";
export async function cancelOrder(orderId) {     // a Server Function
  const user = await requireSession();           // ALWAYS authenticate
  const order = await db.order.findUnique({ where: { id: orderId } });
  if (order.userId !== user.id) throw new Error("forbidden");   // ALWAYS authorize
  await db.order.update({ where: { id: orderId }, data: { status: "cancelled" } });
}</pre>
<p>The page reads 50 orders with no API in between. Then look at <code>cancelOrder</code>. A button in the browser can call it as if it were a local function, and that's the danger. <code>"use server"</code> creates a <strong>public HTTP endpoint</strong>, and anyone can send it a POST with any arguments they like.</p>
<p>So treat it like one. Validate the input (with zod, for example), and check who the user is and what they own inside <em>every</em> such function. Don't return more fields than the client needs either, because the props of Client Components end up in the HTML payload.</p>
<blockquote>⚠️ Production tip: on 3 December 2025 React disclosed CVE-2025-55182 (CVSS 10.0), an unauthenticated remote code execution in the RSC payload handling that affected apps supporting Server Components even without any Server Functions defined (Next.js App Router, the Vite RSC plugin). It was fixed in 19.0.1, 19.1.2 and 19.2.1, but follow-up advisories found denial-of-service and source code exposure bugs in those versions too, so always take the latest patch of your line. RSC means your frontend framework is now server software: patch it on the same SLA as your backend, and keep it in your dependency scanning.</blockquote>
<p>Let's return to the note that jumped to another task. The fix was one word in the key, and it was easy to find once we knew how React decides what belongs to what. What to remember: a render is a snapshot, keys are identity, effects are for the outside world, and <code>"use server"</code> is a public door. To compare with a framework that made other choices, continue to <a href="#/lesson/angular-deep">Angular in depth</a>. To take the app safely to production, see <a href="#/lesson/frontend-production">the frontend production lesson</a>.</p>`,
        he: `<p><strong>React Server Components (RSC)</strong> רצים רק בשרת, בזמן build או לכל בקשה. הם יכולים להיות <code>async</code>, לקרוא ישירות מה-database, ולשלוח לדפדפן עץ UI בצורת serialized. <strong>הקוד שלהם והתלויות שלהם אף פעם לא מגיעים ל-client.</strong> החלקים האינטראקטיביים הם Client Components, שמסומנים ב-<code>"use client"</code> בראש הקובץ. דף הזמנות יכול להיראות כך:</p>
<pre>// app/orders/page.jsx  (Server Component, the default in Next.js App Router)
import { db } from "@/lib/db";
import OrderFilter from "./OrderFilter";      // "use client" inside
export default async function OrdersPage() {
  const orders = await db.order.findMany({ take: 50 });   // no API layer
  return &lt;OrderFilter orders={orders} /&gt;;               // props must be serializable
}

// app/orders/actions.js
"use server";
export async function cancelOrder(orderId) {     // a Server Function
  const user = await requireSession();           // ALWAYS authenticate
  const order = await db.order.findUnique({ where: { id: orderId } });
  if (order.userId !== user.id) throw new Error("forbidden");   // ALWAYS authorize
  await db.order.update({ where: { id: orderId }, data: { status: "cancelled" } });
}</pre>
<p>הדף קורא 50 הזמנות בלי שום API באמצע. ועכשיו הסתכל על <code>cancelOrder</code>. כפתור בדפדפן יכול לקרוא לה כאילו היא פונקציה מקומית, וזו הסכנה. <code>"use server"</code> יוצר <strong>endpoint ציבורי של HTTP</strong>, וכל אחד יכול לשלוח אליו POST עם כל ארגומנט שירצה.</p>
<p>לכן מתייחסים אליו כמו אל endpoint. בודקים את הקלט (למשל עם zod), ובודקים מי המשתמש ומה שייך לו בתוך <em>כל</em> פונקציה כזו. גם לא מחזירים יותר שדות ממה שה-client צריך, כי ה-props של Client Components נכנסים ל-payload של ה-HTML.</p>
<blockquote>⚠️ טיפ לפרודקשן: ב-3 בדצמבר 2025 React פרסמה את CVE-2025-55182 (CVSS 10.0), הרצת קוד מרחוק בלי הזדהות בטיפול ב-payload של RSC, שפגעה באפליקציות שתומכות ב-Server Components גם בלי שהוגדרה אף Server Function (ה-App Router של Next.js, ה-plugin של RSC ל-Vite). זה תוקן ב-19.0.1, 19.1.2 ו-19.2.1, אבל פרסומי המשך מצאו גם בגרסאות האלה באגים של denial of service וחשיפת קוד מקור, ולכן תמיד לוקחים את ה-patch האחרון של הגרסה שלך. RSC אומר שה-framework של ה-frontend הוא עכשיו תוכנת שרת: עשה לו patch באותו SLA כמו ל-backend, והשאר אותו בסריקת התלויות.</blockquote>
<p>נחזור להערה שקפצה למשימה אחרת. התיקון היה מילה אחת ב-key, והיה קל למצוא אותו אחרי שהבנו איך React מחליט מה שייך למה. מה לזכור: רינדור הוא צילום של רגע, key הוא זהות, effects נועדו לעולם שבחוץ, ו-<code>"use server"</code> הוא דלת ציבורית. כדי להשוות ל-framework שבחר אחרת, המשך אל <a href="#/lesson/angular-deep">Angular לעומק</a>. כדי להעביר את האפליקציה לפרודקשן בבטחה, ראה את <a href="#/lesson/frontend-production">השיעור על frontend בפרודקשן</a>.</p>`
      }
    }
  ],
  diagram: "state change -> render (call components, pure) -> reconcile (diff by type + key) -> commit (DOM) -> effects\nServer Components: server renders -> RSC payload -> client merges with Client Components -> hydrate",
  handsOn: [
    { cmd: "npm create vite@latest react-lab -- --template react-ts && cd react-lab && npm i && npm run dev", what: { en: "Spin up a React 19 app; add a list with index keys and an input per row, delete the first row, and watch the inputs shift.", he: "להרים אפליקציית React 19; להוסיף רשימה עם keys לפי אינדקס ושדה קלט בכל שורה, למחוק את השורה הראשונה, ולראות את השדות זזים." } },
    { cmd: "npm i -D babel-plugin-react-compiler eslint-plugin-react-hooks", what: { en: "Add the React Compiler and the hooks lint rules; enable the plugin in vite.config and see which components the compiler optimizes in React DevTools ('Memo ✨' badge).", he: "להוסיף את ה-React Compiler ואת חוקי ה-lint של hooks; להפעיל את ה-plugin ב-vite.config ולראות ב-React DevTools אילו קומפוננטות ה-compiler אופטימז (התג 'Memo ✨')." } },
    { cmd: "npm ls react react-dom react-server-dom-webpack next", what: { en: "Check exactly which React and RSC packages you ship; compare against the patched versions in the React security advisories.", he: "לבדוק בדיוק אילו חבילות React ו-RSC אתה מפיץ; להשוות לגרסאות המתוקנות בהודעות האבטחה של React." } }
  ],
  mnemonic: {
    en: "\"Render is pure, keys are identity, effects sync the outside, the compiler memoizes, server functions are public.\"",
    he: "\"Render טהור, key זה זהות, effect מסנכרן את החוץ, ה-compiler עושה memo, ו-server function זה ציבורי.\""
  },
  pitfalls: [
    { en: "Using useEffect + setState to derive values from props or state. It causes an extra render and a visible stale frame. Compute during render (or useMemo if expensive).", he: "שימוש ב-useEffect ועוד setState כדי לגזור ערכים מ-props או state. זה גורם לרינדור נוסף ולפריים מיושן שרואים. תחשב בזמן הרינדור (או useMemo אם זה יקר)." },
    { en: "Array index as key in lists that can reorder, insert or delete: state and DOM get attached to the wrong items.", he: "אינדקס של מערך כ-key ברשימות שאפשר לסדר מחדש, להוסיף או למחוק בהן: ה-state וה-DOM מתחברים לפריטים הלא נכונים." },
    { en: "Treating a 'use server' function as private code. It's a POST endpoint anyone can call with any arguments: authenticate, authorize and validate inside it.", he: "להתייחס לפונקציה עם 'use server' כקוד פרטי. זה endpoint של POST שכל אחד יכול לקרוא לו עם כל ארגומנט: תבצע בתוכה הזדהות, הרשאה ובדיקת קלט." },
    { en: "A context provider with `value={{ user, setUser }}` created inline: a new object every render re-renders every consumer. Memoize the value or split contexts.", he: "context provider עם <code>value={{ user, setUser }}</code> שנוצר inline: object חדש בכל רינדור מרנדר מחדש כל צרכן. תעשה memo ל-value או תפצל ל-contexts נפרדים." }
  ],
  interview: [
    {
      q: { en: "What happens, step by step, when you call setState in React?", he: "מה קורה, שלב אחרי שלב, כשקוראים ל-setState ב-React?" },
      a: { en: "The update is queued, not applied immediately; updates in the same event are batched. React schedules a render with a priority (urgent vs transition), calls the component and its descendants to get new elements, reconciles them against the previous tree by type and key, commits the minimal DOM changes, then runs layout effects and, after paint, passive effects. The state variable in the current closure keeps its old value until the next render.", he: "העדכון נכנס לתור, לא מוחל מיד; עדכונים באותו event מאוגדים יחד (batching). React מתזמן render עם עדיפות (דחוף מול transition), קורא לקומפוננטה ולצאצאים שלה כדי לקבל אלמנטים חדשים, משווה אותם לעץ הקודם לפי type ו-key, עושה commit למינימום שינויי DOM, ואז מריץ layout effects ואחרי ה-paint את ה-passive effects. משתנה ה-state ב-closure הנוכחי שומר על הערך הישן עד הרינדור הבא." }
    },
    {
      q: { en: "What do React Server Components change for security and operations?", he: "מה React Server Components משנים מבחינת אבטחה ותפעול?" },
      a: { en: "The frontend framework becomes a server: it holds DB credentials, runs per-request code and exposes Server Functions as public POST endpoints. You need auth and authorization inside every server function, input validation, care about what props leak into the payload, patching on a backend SLA (CVE-2025-55182 was CVSS 10), server capacity planning, timeouts and observability (traces through RSC rendering).", he: "ה-framework של ה-frontend הופך לשרת: הוא מחזיק credentials של ה-DB, מריץ קוד לכל בקשה, וחושף Server Functions כ-endpoints ציבוריים של POST. צריך הזדהות והרשאות בתוך כל server function, בדיקת קלט, תשומת לב לאילו props דולפים ל-payload, patching ב-SLA של backend (ה-CVE-2025-55182 היה CVSS 10), תכנון קיבולת של שרתים, timeouts ו-observability (traces שעוברים דרך רינדור ה-RSC)." }
    },
    {
      q: { en: "Do you still need useMemo and useCallback with the React Compiler?", he: "עדיין צריך useMemo ו-useCallback עם ה-React Compiler?" },
      a: { en: "Mostly no: the compiler memoizes values, callbacks and JSX automatically at build time, more precisely than hand-written hooks. You keep them as an escape hatch (for example a value used as an effect dependency where you need exact control) and for code the compiler skips because it breaks the Rules of React. Existing manual memoization can stay; the compiler works alongside it.", he: "ברוב המקרים לא: ה-compiler עושה memoization לערכים, ל-callbacks ול-JSX אוטומטית בזמן build, ובצורה מדויקת יותר מ-hooks שנכתבו ביד. משאירים אותם כפתח מילוט (למשל ערך שמשמש כ-dependency של effect ושצריך עליו שליטה מדויקת) ולקוד שה-compiler מדלג עליו כי הוא שובר את ה-Rules of React. memoization ידני קיים יכול להישאר; ה-compiler עובד לצידו." }
    }
  ],
  quiz: [
    {
      q: { en: "Inside a click handler, `setCount(count + 1)` is called three times. Starting from 0, what's count after the re-render?", he: "בתוך handler של קליק קוראים ל-<code>setCount(count + 1)</code> שלוש פעמים. אם התחלנו מ-0, כמה יהיה count אחרי הרינדור?" },
      options: [
        { en: "3", he: "3" },
        { en: "1", he: "1" },
        { en: "0", he: "0" },
        { en: "It re-renders three times and ends at 3", he: "הוא מתרנדר שלוש פעמים ומסיים ב-3" }
      ],
      answer: 1,
      explain: { en: "count is a snapshot (0) for this render, so all three calls set 1. Updates are batched into one render. Use setCount(c => c + 1) to queue increments.", he: "count הוא תמונת מצב (0) של הרינדור הזה, אז שלוש הקריאות קובעות 1. העדכונים מאוגדים לרינדור אחד. כדי לצבור הגדלות משתמשים ב-setCount(c => c + 1)." }
    },
    {
      q: { en: "What is a function marked \"use server\" from a security point of view?", he: "מה זו פונקציה שמסומנת ב-\"use server\" מבחינת אבטחה?" },
      options: [
        { en: "Private code that only your components can call", he: "קוד פרטי שרק הקומפוננטות שלך יכולות לקרוא לו" },
        { en: "A public HTTP endpoint that anyone can call with arbitrary arguments", he: "endpoint ציבורי של HTTP שכל אחד יכול לקרוא לו עם ארגומנטים שרירותיים" },
        { en: "Code that runs in a Web Worker", he: "קוד שרץ ב-Web Worker" },
        { en: "Code that runs only at build time", he: "קוד שרץ רק בזמן build" }
      ],
      answer: 1,
      explain: { en: "The framework exposes each Server Function behind a POST endpoint. Authenticate, authorize and validate inside every one.", he: "ה-framework חושף כל Server Function מאחורי endpoint של POST. צריך לבצע הזדהות, הרשאה ובדיקת קלט בתוך כל אחת." }
    },
    {
      q: { en: "Which is the correct use of useEffect?", he: "מה מהבאים הוא שימוש נכון ב-useEffect?" },
      options: [
        { en: "Computing a filtered list from props", he: "חישוב רשימה מסוננת מתוך props" },
        { en: "Sending a POST after the user clicks Submit", he: "שליחת POST אחרי שהמשתמש לחץ על Submit" },
        { en: "Subscribing to a WebSocket and unsubscribing on cleanup", he: "subscribe ל-WebSocket ו-unsubscribe ב-cleanup" },
        { en: "Copying a prop into state whenever it changes", he: "העתקה של prop ל-state בכל פעם שהוא משתנה" }
      ],
      answer: 2,
      explain: { en: "Effects synchronize with external systems. Derived data belongs in render, event-driven work in the event handler, and copying props to state is usually a bug.", he: "Effects מסנכרנים עם מערכות חיצוניות. מידע נגזר שייך לרינדור, עבודה שנגרמת מ-event שייכת ל-handler, והעתקת props ל-state היא בדרך כלל באג." }
    },
    {
      q: { en: "What does the React Compiler need from your code to optimize it?", he: "מה ה-React Compiler צריך מהקוד שלך כדי לעשות לו אופטימיזציה?" },
      options: [
        { en: "TypeScript", he: "TypeScript" },
        { en: "Class components", he: "Class components" },
        { en: "Following the Rules of React: pure render, no mutation of props/state, hooks at the top level", he: "לכבד את ה-Rules of React: render טהור, בלי לשנות props או state, hooks ברמה העליונה" },
        { en: "Manual useMemo everywhere", he: "useMemo ידני בכל מקום" }
      ],
      answer: 2,
      explain: { en: "The compiler relies on purity to memoize safely. Components that break the rules are skipped, and the ESLint rules point them out.", he: "ה-compiler נשען על טהרה כדי לעשות memo בבטחה. קומפוננטות ששוברות את החוקים מדולגות, וחוקי ה-ESLint מצביעים עליהן." }
    }
  ],
  related: ["pr-frontend-frameworks", "js-runtime-browser", "angular-deep", "frontend-production", "pr-owasp-2025"]
});

/* ------------------------------------------------------------------ */
/* 5. Angular in depth                                                  */
/* ------------------------------------------------------------------ */
INFRA.lessons.push({
  id: "angular-deep",
  track: "web",
  order: 5,
  icon: "🅰️",
  level: 3,
  minutes: 21,
  title: { en: "Angular in Depth: Signals, Zoneless, Control Flow, DI and SSR", he: "Angular לעומק: signals, zoneless, control flow, DI ו-SSR" },
  tldr: {
    en: "Modern Angular (v22, June 2026) is signal-first: state lives in signal/computed/linkedSignal, async data in resource/httpResource (stable in v22), forms in Signal Forms (stable in v22). Change detection is zoneless by default since v21 and new components are OnPush by default since v22, so the UI updates when a signal changes, not when any setTimeout fires. Templates use @if/@for/@defer, DI uses inject() and the new @Service(), and SSR hydrates incrementally by default.",
    he: "Angular המודרני (v22, יוני 2026) בנוי קודם כול על signals: ה-state יושב ב-signal, computed ו-linkedSignal, מידע אסינכרוני ב-resource ו-httpResource (יציבים מ-v22), וטפסים ב-Signal Forms (יציבים מ-v22). ה-change detection הוא zoneless כברירת מחדל מ-v21, וקומפוננטות חדשות הן OnPush כברירת מחדל מ-v22, אז ה-UI מתעדכן כש-signal משתנה, לא כשאיזה setTimeout רץ. בתבניות משתמשים ב-@if, @for ו-@defer, ב-DI משתמשים ב-inject() וב-@Service() החדש, ו-SSR עושה hydration הדרגתי כברירת מחדל."
  },
  intro: {
    en: `<p>An Angular application was upgraded, and the team decided to go zoneless, as new applications do. The tests pass and the bundle is smaller. Then somebody opens the reports page: the data has arrived, you can see it in the network tab, and the spinner keeps spinning. Then you click the filter button next to it, and it disappears.</p>
<p>If you learned Angular a few years ago, this looks impossible. The variable changed, so why didn't the screen? Something basic in Angular has changed since then, and it's the idea of <em>who tells whom</em> that there is something new to draw. We'll follow this idea from the templates to signals and change detection, then look at forms, dependency injection and server rendering, and fix the spinner on the way.</p>`,
    he: `<p>אפליקציית Angular עברה שדרוג, והצוות החליט לעבור ל-zoneless, כמו שעושות אפליקציות חדשות. הבדיקות עוברות וה-bundle קטן יותר. ואז מישהו פותח את דף הדוחות: המידע הגיע, רואים אותו בלשונית network, וה-spinner ממשיך להסתובב. ואז אתה לוחץ על כפתור הסינון שלידו, והוא נעלם.</p>
<p>אם למדת Angular לפני כמה שנים, זה נראה בלתי אפשרי. המשתנה השתנה, אז למה המסך לא? משהו בסיסי ב-Angular השתנה מאז, והוא הרעיון של <em>מי אומר למי</em> שיש משהו חדש לצייר. נעקוב אחרי הרעיון הזה מהתבניות אל signals ואל change detection, אחר כך נסתכל על טפסים, על dependency injection ועל רינדור בשרת, ובדרך נתקן את ה-spinner.</p>`
  },
  analogy: {
    en: "Old Angular was a building with a night guard (zone.js) who, every time any door opened anywhere, walked every floor checking every room. Signals are motion sensors wired into each room: when something changes, only that room's light turns on. Zoneless means you fired the night guard; OnPush by default means every room now trusts its own sensor instead of being re-checked.",
    he: "Angular הישן היה בניין עם שומר לילה (zone.js) שבכל פעם שדלת כלשהי נפתחה, בכל מקום, עבר על כל הקומות ובדק כל חדר. Signals הם חיישני תנועה שמחוברים לכל חדר: כשמשהו משתנה, נדלק האור רק בחדר הזה. Zoneless אומר שפיטרת את שומר הלילה; OnPush כברירת מחדל אומר שכל חדר סומך עכשיו על החיישן שלו במקום שיבדקו אותו שוב ושוב."
  },
  sections: [
    {
      h: { en: "The Angular you may not recognize", he: "ה-Angular שאולי לא תזהה" },
      body: {
        en: `<p>First, where are we? Each major version of Angular gets a period of active support and then LTS, with only security and critical fixes. As of December 2026, <strong>v22</strong> (released in June 2026) is active until June 2027, with LTS until June 2028. <strong>v21</strong> (November 2025) is in LTS until June 2027, and v20 and older are no longer supported.</p>
<p>Check the official releases page before you plan an upgrade. The <code>ng update</code> command migrates most breaking changes for you. These are the versions that changed the way you write code:</p>
<table>
<tr><th>Version</th><th>What changed the way you write code</th></tr>
<tr><td>v17</td><td>Built-in control flow (<code>@if</code>, <code>@for</code>, <code>@switch</code>), <code>@defer</code>, esbuild/Vite-based builder</td></tr>
<tr><td>v19</td><td>Standalone is the default (no NgModules needed)</td></tr>
<tr><td>v20</td><td>Core signal APIs stable (effect, linkedSignal, toSignal)</td></tr>
<tr><td>v21</td><td>Zoneless change detection is the default for new apps; Vitest as the default test runner</td></tr>
<tr><td>v22</td><td>Signal Forms and resource/httpResource stable, OnPush default, <code>@Service()</code>, HttpClient uses fetch by default, TypeScript 6 required</td></tr>
</table>
<p>The first change you'll notice is in the templates. Conditions and loops are now part of the language, not directives on an element. Here is an orders page with a loading state, an error, an empty list and a chart that loads later:</p>
<pre>&lt;!-- orders.html: the built-in control flow --&gt;
@if (orders.isLoading()) {
  &lt;app-spinner /&gt;
} @else if (orders.error()) {
  &lt;app-error [error]="orders.error()" /&gt;
} @else {
  @for (o of orders.value(); track o.id) {        &lt;!-- track is required --&gt;
    &lt;app-order-row [order]="o" /&gt;
  } @empty {
    &lt;p&gt;No orders yet&lt;/p&gt;
  }
}
@defer (on viewport; prefetch on idle) {           &lt;!-- separate lazy chunk --&gt;
  &lt;app-sales-chart [data]="stats()" /&gt;
} @placeholder {
  &lt;div class="chart-skeleton"&gt;&lt;/div&gt;
}</pre>
<p>You can read it from top to bottom like ordinary code. The <code>track</code> in <code>@for</code> is required, and it does the job that a key does in React. At the end, <code>@defer</code> puts the chart in a separate file that is downloaded only when it's needed.</p>
<blockquote>💡 Real world: <code>@for</code> requires <code>track</code>, which fixes the old <code>*ngFor</code> performance bug where forgetting <code>trackBy</code> made Angular destroy and recreate every row on each refresh. <code>@defer</code> is the cheapest bundle-size win in Angular: wrap below-the-fold widgets and the chart library leaves the initial bundle.</blockquote>
<p>The template calls <code>orders.isLoading()</code> and <code>stats()</code> with parentheses. Those aren't ordinary fields, and they are the heart of the new Angular.</p>`,
        he: `<p>קודם כול, איפה אנחנו? כל גרסה ראשית של Angular מקבלת תקופת תמיכה פעילה ואחריה LTS, עם תיקוני אבטחה ותיקונים קריטיים בלבד. נכון לדצמבר 2026, <strong>v22</strong> (יצאה ביוני 2026) פעילה עד יוני 2027, וב-LTS עד יוני 2028. <strong>v21</strong> (נובמבר 2025) נמצאת ב-LTS עד יוני 2027, ו-v20 ומטה כבר לא נתמכות.</p>
<p>לפני שמתכננים שדרוג, בודקים בדף ה-releases הרשמי. הפקודה <code>ng update</code> מעבירה בשבילך את רוב השינויים השוברים (בעזרת schematics). אלה הגרסאות ששינו את הדרך שבה כותבים קוד:</p>
<table>
<tr><th>גרסה</th><th>מה שינה את הדרך שבה כותבים קוד</th></tr>
<tr><td>v17</td><td>Control flow מובנה (<code>@if</code>, <code>@for</code>, <code>@switch</code>), <code>@defer</code>, builder מבוסס esbuild ו-Vite</td></tr>
<tr><td>v19</td><td>Standalone הוא ברירת המחדל (לא צריך NgModules)</td></tr>
<tr><td>v20</td><td>ה-APIs המרכזיים של signals יציבים (effect, linkedSignal, toSignal)</td></tr>
<tr><td>v21</td><td>Change detection בלי zone הוא ברירת המחדל לאפליקציות חדשות; Vitest כ-test runner ברירת מחדל</td></tr>
<tr><td>v22</td><td>Signal Forms ו-resource/httpResource יציבים, OnPush כברירת מחדל, <code>@Service()</code>, HttpClient משתמש ב-fetch כברירת מחדל, חובה TypeScript 6</td></tr>
</table>
<p>את השינוי הראשון תראה בתבניות. תנאים ולולאות הם עכשיו חלק מהשפה, ולא directives על אלמנט. הנה דף הזמנות עם מצב טעינה, שגיאה, רשימה ריקה וגרף שנטען אחר כך:</p>
<pre>&lt;!-- orders.html: the built-in control flow --&gt;
@if (orders.isLoading()) {
  &lt;app-spinner /&gt;
} @else if (orders.error()) {
  &lt;app-error [error]="orders.error()" /&gt;
} @else {
  @for (o of orders.value(); track o.id) {        &lt;!-- track is required --&gt;
    &lt;app-order-row [order]="o" /&gt;
  } @empty {
    &lt;p&gt;No orders yet&lt;/p&gt;
  }
}
@defer (on viewport; prefetch on idle) {           &lt;!-- separate lazy chunk --&gt;
  &lt;app-sales-chart [data]="stats()" /&gt;
} @placeholder {
  &lt;div class="chart-skeleton"&gt;&lt;/div&gt;
}</pre>
<p>אפשר לקרוא את זה מלמעלה למטה כמו קוד רגיל. ה-<code>track</code> בתוך <code>@for</code> הוא חובה, והוא עושה את העבודה ש-key עושה ב-React. בסוף, <code>@defer</code> שם את הגרף בקובץ נפרד שיורד רק כשצריך אותו.</p>
<blockquote>💡 מהשטח: <code>@for</code> מחייב <code>track</code>, וזה מתקן את באג הביצועים הישן של <code>*ngFor</code>, שבו שכחה של <code>trackBy</code> גרמה ל-Angular להרוס ולבנות מחדש כל שורה בכל רענון. <code>@defer</code> הוא הרווח הכי זול בגודל ה-bundle ב-Angular: עוטפים את הווידג'טים שמתחת לקפל, וספריית הגרפים יוצאת מה-bundle הראשוני.</blockquote>
<p>התבנית קוראת ל-<code>orders.isLoading()</code> ול-<code>stats()</code> עם סוגריים. אלה לא שדות רגילים, והם הלב של Angular החדש.</p>`
      }
    },
    {
      h: { en: "Signals: values that know who is reading them", he: "Signals: ערכים שיודעים מי קורא אותם" },
      body: {
        en: `<p>A <strong>signal</strong> is a value that knows who reads it. When it changes, only the templates and the <code>computed</code> values that read it are evaluated again, and nothing else is checked. The following component is the class behind the orders page:</p>
<pre>import { Component, signal, computed, linkedSignal, effect, inject } from "@angular/core";
import { httpResource } from "@angular/common/http";

@Component({ selector: "app-orders", templateUrl: "./orders.html" })
export class OrdersPage {
  status = signal&lt;"all" | "paid" | "failed"&gt;("all");
  page   = linkedSignal({ source: this.status, computation: () =&gt; 1 }); // resets when status changes
  orders = httpResource&lt;Order[]&gt;(() =&gt;
    "/api/orders?status=" + this.status() + "&amp;page=" + this.page());  // refetches, cancels the old request
  total  = computed(() =&gt; (this.orders.value() ?? []).reduce((s, o) =&gt; s + o.amount, 0));

  constructor() {
    effect(() =&gt; localStorage.setItem("orders.status", this.status())); // side effects only
  }
  next() { this.page.update(p =&gt; p + 1); }
}</pre>
<p>Suppose the user picks "failed" in the filter. <code>status</code> changes, so <code>page</code> goes back to 1, the request is sent again and the previous one is cancelled, and <code>total</code> is recalculated once the data arrives. Nobody wrote code to connect these steps. Each value simply reads the ones it depends on.</p>
<p>There are five tools in that example, and each one has its own job:</p>
<table>
<tr><th>API</th><th>Use it for</th></tr>
<tr><td><code>signal</code></td><td>Writable local state (<code>set</code>, <code>update</code>)</td></tr>
<tr><td><code>computed</code></td><td>Derived, read-only, cached, lazy</td></tr>
<tr><td><code>linkedSignal</code></td><td>Derived but locally writable (a selection that resets when the list changes)</td></tr>
<tr><td><code>resource</code> / <code>httpResource</code> / <code>rxResource</code></td><td>Async data driven by signals, with <code>value()</code>, <code>isLoading()</code>, <code>error()</code>, <code>reload()</code>; stable in v22</td></tr>
<tr><td><code>effect</code></td><td>Syncing to the outside (localStorage, logging, a non-Angular widget). Not for setting other signals.</td></tr>
</table>
<p>What about RxJS? The two don't compete. A signal holds <em>state</em>, a value that exists right now, and RxJS describes <em>events over time</em>. Keep RxJS for a search with debounce, WebSocket streams, retries with backoff and cancelling with <code>switchMap</code>, and connect the worlds with <code>toSignal(obs$)</code> and <code>toObservable(sig)</code>. Most component state that used a <code>BehaviorSubject</code> with the <code>async</code> pipe is simpler as signals.</p>
<blockquote>⚠️ Production tip: signals compare by identity. <code>this.items().push(x)</code> mutates the array in place and nothing updates; write <code>this.items.update(list =&gt; [...list, x])</code>. The same rule as React state.</blockquote>
<p>So a signal can tell Angular that something changed. An ordinary field can't, and now we're close to our spinner.</p>`,
        he: `<p><strong>Signal</strong> הוא ערך שיודע מי קורא אותו. כשהוא משתנה, רק התבניות וערכי ה-<code>computed</code> שקוראים אותו מחושבים מחדש, ושום דבר אחר לא נבדק. הקומפוננטה הבאה היא ה-class שמאחורי דף ההזמנות:</p>
<pre>import { Component, signal, computed, linkedSignal, effect, inject } from "@angular/core";
import { httpResource } from "@angular/common/http";

@Component({ selector: "app-orders", templateUrl: "./orders.html" })
export class OrdersPage {
  status = signal&lt;"all" | "paid" | "failed"&gt;("all");
  page   = linkedSignal({ source: this.status, computation: () =&gt; 1 }); // resets when status changes
  orders = httpResource&lt;Order[]&gt;(() =&gt;
    "/api/orders?status=" + this.status() + "&amp;page=" + this.page());  // refetches, cancels the old request
  total  = computed(() =&gt; (this.orders.value() ?? []).reduce((s, o) =&gt; s + o.amount, 0));

  constructor() {
    effect(() =&gt; localStorage.setItem("orders.status", this.status())); // side effects only
  }
  next() { this.page.update(p =&gt; p + 1); }
}</pre>
<p>נניח שהמשתמש בוחר "failed" בסינון. <code>status</code> משתנה, ולכן <code>page</code> חוזר ל-1, הבקשה נשלחת שוב והקודמת מתבטלת, ו-<code>total</code> מחושב מחדש כשהמידע מגיע. אף אחד לא כתב קוד שמחבר בין הצעדים האלה. כל ערך פשוט קורא את אלה שהוא תלוי בהם.</p>
<p>יש בדוגמה חמישה כלים, ולכל אחד יש עבודה משלו:</p>
<table>
<tr><th>API</th><th>משתמשים בו ל-</th></tr>
<tr><td><code>signal</code></td><td>State מקומי שאפשר לכתוב אליו (<code>set</code>, <code>update</code>)</td></tr>
<tr><td><code>computed</code></td><td>ערך נגזר, לקריאה בלבד, שמור ב-cache ומחושב בעצלות</td></tr>
<tr><td><code>linkedSignal</code></td><td>ערך נגזר שאפשר לכתוב אליו מקומית (בחירה שמתאפסת כשהרשימה משתנה)</td></tr>
<tr><td><code>resource</code> / <code>httpResource</code> / <code>rxResource</code></td><td>מידע אסינכרוני שמונע מ-signals, עם <code>value()</code>, <code>isLoading()</code>, <code>error()</code>, <code>reload()</code>; יציבים מ-v22</td></tr>
<tr><td><code>effect</code></td><td>סנכרון החוצה (localStorage, לוגים, widget שלא של Angular). לא כדי לקבוע signals אחרים.</td></tr>
</table>
<p>ומה עם RxJS? השניים לא מתחרים. signal מחזיק <em>state</em>, ערך שקיים ברגע זה, ו-RxJS מתאר <em>events לאורך זמן</em>. משאירים RxJS לחיפוש עם debounce, ל-streams של WebSocket, ל-retries עם backoff ולביטול עם <code>switchMap</code>, ומחברים בין העולמות עם <code>toSignal(obs$)</code> ו-<code>toObservable(sig)</code>. רוב ה-state של קומפוננטות שהשתמש ב-<code>BehaviorSubject</code> עם <code>async</code> pipe פשוט יותר כ-signals.</p>
<blockquote>⚠️ טיפ לפרודקשן: signals משווים לפי זהות. <code>this.items().push(x)</code> משנה את המערך במקום ושום דבר לא מתעדכן; כותבים <code>this.items.update(list =&gt; [...list, x])</code>. אותו חוק כמו ב-state של React.</blockquote>
<p>אז signal יכול להגיד ל-Angular שמשהו השתנה. שדה רגיל לא יכול, ועכשיו אנחנו קרובים ל-spinner שלנו.</p>`
      }
    },
    {
      h: { en: "Why the spinner never stops", he: "למה ה-spinner לא עוצר" },
      body: {
        en: `<p><strong>The old model</strong> was generous. A library called zone.js replaced every async API in the browser (<code>setTimeout</code>, <code>addEventListener</code>, XHR, promises) with its own version. Whenever one of them finished, Angular checked the <em>whole</em> component tree and compared every binding. You could change any field anywhere, and the screen followed. The price was ~30 KB of polyfill, extra work on every tick of a timer, and stack traces that nobody could read.</p>
<p><strong>Zoneless</strong>, the default for new apps since v21, has no such spy. Angular checks for changes only when it's told about one, and there are four ways to tell it:</p>
<ul>
<li>a signal that a template reads gets a new value,</li>
<li>an event handler in a template runs, such as <code>(click)</code>,</li>
<li>somebody calls <code>markForCheck()</code> (the <code>async</code> pipe does it for you),</li>
<li>an input changes or a view is attached.</li>
</ul>
<p>Our spinner was a plain field, set to false in a callback. None of the four happened, so Angular had no reason to look. The click on the filter, which has a handler in the template, was the second item on the list.</p>
<p>There's a related change in v22: components without an explicit strategy are now <strong>OnPush</strong>. The old "always check" strategy was renamed to <code>ChangeDetectionStrategy.Eager</code>, and <code>ng update</code> adds <code>Eager</code> to your existing components, so nothing changes until you choose to. An application that isn't ready to give up zone.js says so explicitly:</p>
<pre>// app.config.ts (an app migrating from zone.js keeps it explicitly until it's ready)
export const appConfig: ApplicationConfig = {
  providers: [
    provideZoneChangeDetection({ eventCoalescing: true }),  // remove this line to go zoneless
    provideRouter(routes),
    provideHttpClient(),          // fetch-based by default in v22
  ],
};</pre>
<p>Deleting that one line is the whole switch. The real work is what comes before it, turning fields into signals.</p>
<blockquote>💡 Real world: the classic zoneless migration bug is a plain field set inside a callback Angular doesn't know about: <code>setTimeout(() =&gt; this.loading = false)</code>, a third-party SDK callback, a <code>.subscribe()</code> that assigns to a field. With zone.js it "just worked"; zoneless, the spinner spins forever. The fix is to make that field a signal. Teams report smaller bundles and noticeably fewer change-detection cycles per interaction after the switch.</blockquote>
<p>With <code>loading</code> as a signal, the spinner stops. Let's see what else a component needs: services to work with, and forms.</p>`,
        he: `<p><strong>המודל הישן</strong> היה נדיב. ספרייה בשם zone.js החליפה כל API אסינכרוני בדפדפן (<code>setTimeout</code>, <code>addEventListener</code>, XHR, promises) בגרסה משלה. בכל פעם שאחד מהם הסתיים, Angular בדק את <em>כל</em> עץ הקומפוננטות והשווה כל binding. יכולת לשנות כל שדה בכל מקום, והמסך התעדכן. המחיר היה ~30 KB של polyfill, עבודה נוספת בכל tick של timer, ו-stack traces שאף אחד לא הצליח לקרוא.</p>
<p>ב-<strong>Zoneless</strong>, ברירת המחדל לאפליקציות חדשות מאז v21, אין מרגל כזה. Angular בודק שינויים רק כשמספרים לו על שינוי, ויש ארבע דרכים לספר לו:</p>
<ul>
<li>signal שתבנית קוראת מקבל ערך חדש,</li>
<li>event handler בתבנית רץ, כמו <code>(click)</code>,</li>
<li>מישהו קורא ל-<code>markForCheck()</code> (ה-pipe בשם <code>async</code> עושה את זה בשבילך),</li>
<li>input משתנה או view מחובר.</li>
</ul>
<p>ה-spinner שלנו היה שדה רגיל, שקיבל false בתוך callback. שום דבר מהארבעה לא קרה, ולכן ל-Angular לא הייתה סיבה להסתכל. הקליק על הסינון, שיש לו handler בתבנית, היה הפריט השני ברשימה.</p>
<p>יש שינוי קשור ב-v22: קומפוננטות בלי אסטרטגיה מפורשת הן עכשיו <strong>OnPush</strong>. האסטרטגיה הישנה, "תמיד לבדוק", קיבלה את השם <code>ChangeDetectionStrategy.Eager</code>, ו-<code>ng update</code> מוסיף <code>Eager</code> לקומפוננטות הקיימות שלך, כך ששום דבר לא משתנה עד שתבחר בזה. אפליקציה שעוד לא מוכנה לוותר על zone.js אומרת את זה במפורש:</p>
<pre>// app.config.ts (an app migrating from zone.js keeps it explicitly until it's ready)
export const appConfig: ApplicationConfig = {
  providers: [
    provideZoneChangeDetection({ eventCoalescing: true }),  // remove this line to go zoneless
    provideRouter(routes),
    provideHttpClient(),          // fetch-based by default in v22
  ],
};</pre>
<p>מחיקה של השורה האחת הזו היא כל המעבר. העבודה האמיתית היא מה שבא לפניה, להפוך שדות ל-signals.</p>
<blockquote>💡 מהשטח: הבאג הקלאסי במעבר ל-zoneless הוא שדה רגיל שמקבל ערך בתוך callback ש-Angular לא יודע עליו: <code>setTimeout(() =&gt; this.loading = false)</code>, callback של SDK צד שלישי, או <code>.subscribe()</code> שמציב ערך בשדה. עם zone.js זה "פשוט עבד"; בלי zone, ה-spinner מסתובב לנצח. התיקון הוא להפוך את השדה ל-signal. צוותים מדווחים על bundles קטנים יותר ועל הרבה פחות סבבי change detection לכל אינטראקציה אחרי המעבר.</blockquote>
<p>כש-<code>loading</code> הוא signal, ה-spinner עוצר. בוא נראה מה עוד קומפוננטה צריכה: שירותים לעבוד איתם, וטפסים.</p>`
      }
    },
    {
      h: { en: "Who gives a component its services, and forms as data", he: "מי נותן לקומפוננטה את ה-services, וטפסים כמידע" },
      body: {
        en: `<p>A component doesn't create its services, it asks for them. This is <strong>dependency injection (DI)</strong>, and in Angular it has levels. The root injector holds the singletons of the whole application. A route or a component can supply its own instance, and everything below it gets that one instead of the parent's.</p>
<p>Today you ask with the <code>inject()</code> function rather than in the constructor. In v22, <code>@Service()</code> is a short way to write <code>@Injectable({ providedIn: "root" })</code>. The example shows a configuration value, a root service that uses it, and a component with an instance of its own:</p>
<pre>// config as a token, not a global
export const API_URL = new InjectionToken&lt;string&gt;("API_URL");

@Service()                                     // v22; root singleton, tree-shakable
export class OrdersApi {
  private http = inject(HttpClient);
  private base = inject(API_URL);
  list(status: string) { return this.http.get&lt;Order[]&gt;(this.base + "/orders", { params: { status } }); }
}

// app.config.ts
providers: [{ provide: API_URL, useValue: "/api" }]

// a component-scoped instance: every &lt;app-wizard&gt; gets its own state
@Component({ selector: "app-wizard", providers: [WizardState], templateUrl: "./wizard.html" })
export class Wizard { state = inject(WizardState); }</pre>
<p><code>OrdersApi</code> exists once for everyone. <code>WizardState</code> is created anew for each <code>&lt;app-wizard&gt;</code> on the page, so two wizards don't mix up their answers. Both are correct, as long as you chose on purpose.</p>
<p>Forms have moved to the same idea as everything else. <strong>Signal Forms</strong> (stable in v22) describe a form as a signal with your data, plus a schema of validators, instead of a tree of <code>FormControl</code> objects:</p>
<pre>import { form, required, email, minLength } from "@angular/forms/signals";
signup = signal({ email: "", password: "" });
signupForm = form(this.signup, (p) =&gt; {
  required(p.email); email(p.email);
  required(p.password); minLength(p.password, 12);
});
// signupForm.email().valid(), .errors(), .touched() are all signals</pre>
<p>Your data stays a plain object, and whether the email is valid, touched or has errors is just another signal that the template can read.</p>
<blockquote>⚠️ Production tip: a service provided in a component's <code>providers</code> is a <em>new instance per component</em>. "My cache is empty on every page" or "two sidebars show different user state" is usually a service accidentally provided twice. Provide app-wide state once, at the root.</blockquote>
<p>All of this runs in the browser, and the browser first has to download it. Angular can also begin on the server.</p>`,
        he: `<p>קומפוננטה לא יוצרת את ה-services שלה, היא מבקשת אותם. זה <strong>dependency injection (DI)</strong>, וב-Angular יש לו רמות. ה-injector של ה-root מחזיק את ה-singletons של כל האפליקציה. route או קומפוננטה יכולים לספק instance משלהם, וכל מה שמתחתיהם מקבל אותו במקום את זה של ההורה.</p>
<p>היום מבקשים עם הפונקציה <code>inject()</code> ולא ב-constructor. ב-v22, הסימון <code>@Service()</code> הוא דרך קצרה לכתוב <code>@Injectable({ providedIn: "root" })</code>. הדוגמה מראה ערך config, service ברמת ה-root שמשתמש בו, וקומפוננטה עם instance משלה:</p>
<pre>// config as a token, not a global
export const API_URL = new InjectionToken&lt;string&gt;("API_URL");

@Service()                                     // v22; root singleton, tree-shakable
export class OrdersApi {
  private http = inject(HttpClient);
  private base = inject(API_URL);
  list(status: string) { return this.http.get&lt;Order[]&gt;(this.base + "/orders", { params: { status } }); }
}

// app.config.ts
providers: [{ provide: API_URL, useValue: "/api" }]

// a component-scoped instance: every &lt;app-wizard&gt; gets its own state
@Component({ selector: "app-wizard", providers: [WizardState], templateUrl: "./wizard.html" })
export class Wizard { state = inject(WizardState); }</pre>
<p><code>OrdersApi</code> קיים פעם אחת בשביל כולם. <code>WizardState</code> נוצר מחדש לכל <code>&lt;app-wizard&gt;</code> בדף, ולכן שני אשפים לא מערבבים את התשובות שלהם. שתי האפשרויות נכונות, כל עוד בחרת בכוונה.</p>
<p>גם הטפסים עברו לאותו רעיון. <strong>Signal Forms</strong> (יציבים מאז v22) מתארים טופס כ-signal עם המידע שלך, ועוד schema של validators, במקום עץ של objects מסוג <code>FormControl</code>:</p>
<pre>import { form, required, email, minLength } from "@angular/forms/signals";
signup = signal({ email: "", password: "" });
signupForm = form(this.signup, (p) =&gt; {
  required(p.email); email(p.email);
  required(p.password); minLength(p.password, 12);
});
// signupForm.email().valid(), .errors(), .touched() are all signals</pre>
<p>המידע שלך נשאר object פשוט, והשאלה אם האימייל תקין, אם נגעו בו ואם יש בו שגיאות היא עוד signal שהתבנית יכולה לקרוא.</p>
<blockquote>⚠️ טיפ לפרודקשן: service שמסופק ב-<code>providers</code> של קומפוננטה הוא <em>instance חדש לכל קומפוננטה</em>. "ה-cache שלי ריק בכל דף" או "שני sidebars מראים state שונה של המשתמש" זה בדרך כלל service שסופק בטעות פעמיים. state של כל האפליקציה מספקים פעם אחת, ב-root.</blockquote>
<p>כל זה רץ בדפדפן, והדפדפן צריך קודם להוריד את זה. Angular יכול גם להתחיל בשרת.</p>`
      }
    },
    {
      h: { en: "Starting on the server", he: "להתחיל בשרת" },
      body: {
        en: `<p>With <code>ng new my-app --ssr</code>, or <code>ng add @angular/ssr</code> in an existing project, you get rendering on a Node/Express server, and also prerendering at build time for static pages. You choose for each route:</p>
<pre>// app.routes.server.ts
export const serverRoutes: ServerRoute[] = [
  { path: "",            renderMode: RenderMode.Prerender },  // SSG at build time
  { path: "product/:id", renderMode: RenderMode.Server },     // SSR per request
  { path: "account/**",  renderMode: RenderMode.Client },     // plain SPA behind login
];
// app.config.ts
provideClientHydration(withEventReplay())   // clicks before hydration are replayed, not lost</pre>
<p>The home page is the same for everybody, so it's built once. A product page is rendered per request. The account area is behind a login, so it stays an ordinary SPA. The last line makes sure that a click before the page is ready isn't lost, but replayed.</p>
<p>What happens when the JavaScript arrives? <strong>Hydration</strong> takes over the DOM that the server sent, instead of destroying it and building it again. <strong>Incremental hydration</strong>, the default in v22, goes further with <code>@defer</code> blocks: it hydrates them only when needed, and until then their JavaScript isn't even downloaded:</p>
<pre>@defer (hydrate on viewport) {
  &lt;app-reviews [productId]="id()" /&gt;
}</pre>
<p>Here the reviews are visible in the HTML from the start, and their code is downloaded when the user scrolls to them. The <strong>HTTP transfer cache</strong> saves another trip: the responses that <code>HttpClient</code> got on the server are sent inside the HTML, so the browser doesn't ask for the same data again.</p>
<blockquote>⚠️ Production tip: code that touches <code>window</code>, <code>document</code> or <code>localStorage</code> in a constructor crashes on the server ("window is not defined") or, worse, renders different HTML than the client and causes a hydration mismatch (NG0500 errors). Put browser-only code in <code>afterNextRender()</code>. And an SSR server is a real server: set timeouts on outbound calls, cap memory, and watch event-loop lag like any Node service.</blockquote>
<p>Back to the reports page. The variable had changed, and nobody told Angular. With zone.js a spy reported everything, and today the value itself makes the report. What to remember: put state in signals, change them without mutating, use RxJS for events over time, and provide shared services once at the root. For the same questions with different answers, read <a href="#/lesson/react-deep">React in depth</a>. For bundles, caching and headers, continue to <a href="#/lesson/frontend-production">the frontend production lesson</a>.</p>`,
        he: `<p>עם <code>ng new my-app --ssr</code>, או <code>ng add @angular/ssr</code> בפרויקט קיים, מקבלים רינדור על שרת Node/Express (SSR), וגם prerendering בזמן build לדפים סטטיים (SSG). בוחרים לכל route בנפרד:</p>
<pre>// app.routes.server.ts
export const serverRoutes: ServerRoute[] = [
  { path: "",            renderMode: RenderMode.Prerender },  // SSG at build time
  { path: "product/:id", renderMode: RenderMode.Server },     // SSR per request
  { path: "account/**",  renderMode: RenderMode.Client },     // plain SPA behind login
];
// app.config.ts
provideClientHydration(withEventReplay())   // clicks before hydration are replayed, not lost</pre>
<p>דף הבית זהה לכולם, ולכן בונים אותו פעם אחת. דף מוצר מרונדר לכל בקשה. אזור החשבון נמצא מאחורי login, ולכן הוא נשאר SPA רגיל. השורה האחרונה דואגת שקליק שקרה לפני שהדף מוכן לא ילך לאיבוד, אלא יופעל שוב.</p>
<p>מה קורה כשה-JavaScript מגיע? <strong>Hydration</strong> לוקח פיקוד על ה-DOM שהשרת שלח, במקום להרוס אותו ולבנות אותו מחדש. <strong>Hydration הדרגתי</strong>, ברירת המחדל ב-v22, הולך רחוק יותר עם בלוקים של <code>@defer</code>: הוא עושה להם hydration רק כשצריך, ועד אז ה-JavaScript שלהם אפילו לא יורד:</p>
<pre>@defer (hydrate on viewport) {
  &lt;app-reviews [productId]="id()" /&gt;
}</pre>
<p>כאן הביקורות מופיעות ב-HTML מההתחלה, והקוד שלהן יורד כשהמשתמש גולל אליהן. ה-<strong>HTTP transfer cache</strong> חוסך עוד נסיעה: התשובות ש-<code>HttpClient</code> קיבל בשרת נשלחות בתוך ה-HTML, ולכן הדפדפן לא מבקש שוב את אותו מידע.</p>
<blockquote>⚠️ טיפ לפרודקשן: קוד שנוגע ב-<code>window</code>, <code>document</code> או <code>localStorage</code> ב-constructor קורס בשרת ("window is not defined") או, גרוע יותר, מרנדר HTML שונה מה-client וגורם ל-hydration mismatch (שגיאות NG0500). קוד שרץ רק בדפדפן שמים ב-<code>afterNextRender()</code>. ושרת SSR הוא שרת אמיתי: תגדיר timeouts לקריאות יוצאות, תגביל זיכרון, ותעקוב אחרי event-loop lag כמו בכל שירות Node.</blockquote>
<p>נחזור לדף הדוחות. המשתנה השתנה, ואף אחד לא סיפר ל-Angular. עם zone.js היה מרגל שדיווח על הכול, והיום הערך עצמו מדווח. מה לזכור: state שמים ב-signals, משנים אותם בלי mutation, משתמשים ב-RxJS ל-events לאורך זמן, ו-services משותפים מספקים פעם אחת ב-root. לאותן שאלות עם תשובות אחרות, קרא את <a href="#/lesson/react-deep">React לעומק</a>. על bundles, caching ו-headers, המשך אל <a href="#/lesson/frontend-production">השיעור על frontend בפרודקשן</a>.</p>`
      }
    }
  ],
  handsOn: [
    { cmd: "npx @angular/cli@latest new shop --ssr --style=css && cd shop && npx ng serve", what: { en: "Create a current Angular app with SSR; open app.config.ts and notice there's no zone.js provider.", he: "ליצור אפליקציית Angular עדכנית עם SSR; לפתוח את app.config.ts ולשים לב שאין provider של zone.js." } },
    { cmd: "npx ng update @angular/core @angular/cli", what: { en: "See which migrations would run (control flow, inject(), Eager change detection, withXhr) before upgrading a real app one major at a time.", he: "לראות אילו migrations ירוצו (control flow, inject(), Eager change detection, withXhr) לפני שמשדרגים אפליקציה אמיתית, גרסה ראשית אחת בכל פעם." } },
    { cmd: "npx ng build --stats-json && npx esbuild-visualizer --metadata dist/shop/stats.json --open", what: { en: "Find what's in the initial bundle and which widgets should move into @defer blocks.", he: "למצוא מה נמצא ב-bundle הראשוני ואילו ווידג'טים כדאי להעביר לבלוקים של @defer." } }
  ],
  mnemonic: {
    en: "\"Signals for state, resources for data, RxJS for streams; no zone, OnPush, @defer the heavy stuff, hydrate on demand.\"",
    he: "\"Signals ל-state, resources למידע, RxJS ל-streams; בלי zone, OnPush, @defer לדברים הכבדים, hydration לפי דרישה.\""
  },
  pitfalls: [
    { en: "Assigning plain fields from timers, SDK callbacks or subscribe() in a zoneless app: the view never updates. Make the field a signal (or use the async pipe).", he: "הצבה לשדות רגילים מתוך timers, callbacks של SDK או subscribe() באפליקציה בלי zone: ה-view לא מתעדכן אף פעם. תהפוך את השדה ל-signal (או תשתמש ב-async pipe)." },
    { en: "Using effect() to copy one signal into another. It creates glitches and loops; use computed() or linkedSignal() for derived state.", he: "שימוש ב-effect() כדי להעתיק signal אחד לאחר. זה יוצר גליצ'ים ולולאות; ל-state נגזר משתמשים ב-computed() או ב-linkedSignal()." },
    { en: "Touching window/document/localStorage during server rendering. It crashes SSR or causes hydration mismatches; move it to afterNextRender().", he: "גישה ל-window, document או localStorage בזמן רינדור בשרת. זה מפיל את ה-SSR או גורם ל-hydration mismatch; תעביר את זה ל-afterNextRender()." },
    { en: "Skipping majors on upgrade. ng update migrations are written for one major at a time; jumping v18 to v22 in one go means doing the migrations by hand.", he: "דילוג על גרסאות ראשיות בשדרוג. ה-migrations של ng update נכתבו לגרסה אחת בכל פעם; קפיצה מ-v18 ל-v22 בבת אחת אומרת לעשות את ה-migrations ביד." }
  ],
  interview: [
    {
      q: { en: "How does change detection work in a zoneless Angular app, and what breaks when you migrate?", he: "איך change detection עובד באפליקציית Angular בלי zone, ומה נשבר במעבר?" },
      a: { en: "Without zone.js nothing patches async APIs, so Angular only schedules a check when a template-read signal changes, a template event fires, markForCheck is called (the async pipe does it) or inputs change. What breaks: state stored in plain fields and updated from setTimeout, third-party callbacks or manual subscriptions; the view goes stale. Fix by moving state to signals, use toSignal for observables, and test with zoneless TestBed (the default).", he: "בלי zone.js אף אחד לא עוטף את ה-APIs האסינכרוניים, אז Angular מתזמן בדיקה רק כש-signal שתבנית קוראת משתנה, כש-event בתבנית רץ, כשקוראים ל-markForCheck (ה-async pipe עושה את זה) או כש-inputs משתנים. מה נשבר: state ששמור בשדות רגילים ומתעדכן מ-setTimeout, מ-callbacks של צד שלישי או מ-subscriptions ידניים; ה-view נשאר מיושן. מתקנים ע\"י העברת ה-state ל-signals, toSignal ל-observables, ובדיקות עם TestBed בלי zone (ברירת המחדל)." }
    },
    {
      q: { en: "When would you still choose RxJS over signals in Angular?", he: "מתי עדיין תבחר ב-RxJS על פני signals ב-Angular?" },
      a: { en: "When the problem is a stream of events over time rather than a current value: typeahead with debounceTime + switchMap (cancel stale requests), WebSocket or SSE streams, retry with exponential backoff, combining multiple async sources with timing semantics. Signals represent state; I convert at the boundary with toSignal so templates read signals.", he: "כשהבעיה היא זרם של events לאורך זמן ולא ערך נוכחי: השלמה אוטומטית עם debounceTime ועוד switchMap (ביטול בקשות מיושנות), streams של WebSocket או SSE, retry עם backoff אקספוננציאלי, שילוב של כמה מקורות אסינכרוניים עם סמנטיקה של זמן. Signals מייצגים state; ממירים בגבול עם toSignal, כך שהתבניות קוראות signals." }
    }
  ],
  quiz: [
    {
      q: { en: "In a zoneless Angular app, `setTimeout(() => this.loading = false, 500)` on a plain field. What happens?", he: "באפליקציית Angular בלי zone, <code>setTimeout(() =&gt; this.loading = false, 500)</code> על שדה רגיל. מה קורה?" },
      options: [
        { en: "The view updates after 500 ms", he: "ה-view מתעדכן אחרי 500 ms" },
        { en: "The view isn't updated, because nothing tells Angular a change happened", he: "ה-view לא מתעדכן, כי שום דבר לא אומר ל-Angular שהיה שינוי" },
        { en: "Angular throws ExpressionChangedAfterItHasBeenChecked", he: "Angular זורק ExpressionChangedAfterItHasBeenChecked" },
        { en: "zone.js is loaded automatically", he: "zone.js נטען אוטומטית" }
      ],
      answer: 1,
      explain: { en: "Without zone.js, timers don't trigger change detection. Make loading a signal (loading = signal(true); loading.set(false)).", he: "בלי zone.js, timers לא מפעילים change detection. תהפוך את loading ל-signal (loading = signal(true); loading.set(false))." }
    },
    {
      q: { en: "Which API fits 'selected item that resets to the first item whenever the list changes, but the user can change it'?", he: "איזה API מתאים ל'פריט נבחר שמתאפס לפריט הראשון בכל פעם שהרשימה משתנה, אבל המשתמש יכול לשנות אותו'?" },
      options: [
        { en: "computed", he: "computed" },
        { en: "effect", he: "effect" },
        { en: "linkedSignal", he: "linkedSignal" },
        { en: "BehaviorSubject", he: "BehaviorSubject" }
      ],
      answer: 2,
      explain: { en: "linkedSignal is derived from a source (so it resets) but stays writable. computed is read-only; effect is for side effects.", he: "linkedSignal נגזר ממקור (ולכן מתאפס) אבל נשאר ניתן לכתיבה. computed לקריאה בלבד; effect נועד ל-side effects." }
    },
    {
      q: { en: "What does `@defer (hydrate on viewport)` do in an SSR app?", he: "מה עושה <code>@defer (hydrate on viewport)</code> באפליקציית SSR?" },
      options: [
        { en: "Skips server rendering of the block", he: "מדלג על רינדור הבלוק בשרת" },
        { en: "Renders the block on the server, and downloads and hydrates its JavaScript only when it scrolls into view", he: "מרנדר את הבלוק בשרת, ומוריד ועושה hydration ל-JavaScript שלו רק כשהוא נכנס לתצוגה" },
        { en: "Loads the block in a Web Worker", he: "טוען את הבלוק ב-Web Worker" },
        { en: "Caches the block in the CDN", he: "שומר את הבלוק ב-CDN" }
      ],
      answer: 1,
      explain: { en: "Incremental hydration: the HTML is there from the server for fast LCP; the code arrives only when needed, which helps INP and bundle size.", he: "Hydration הדרגתי: ה-HTML מגיע מהשרת בשביל LCP מהיר; הקוד מגיע רק כשצריך, וזה עוזר ל-INP ולגודל ה-bundle." }
    }
  ],
  related: ["pr-frontend-frameworks", "react-deep", "js-runtime-browser", "frontend-production"]
});

/* ------------------------------------------------------------------ */
/* 6. Shipping a frontend to production                                 */
/* ------------------------------------------------------------------ */
INFRA.lessons.push({
  id: "frontend-production",
  track: "web",
  order: 6,
  icon: "🚀",
  level: 3,
  minutes: 21,
  title: { en: "Shipping a Frontend: Bundles, Caching, Runtime Config, Monitoring and Security Headers", he: "לשחרר frontend לפרודקשן: bundles, caching, config בזמן ריצה, ניטור ו-security headers" },
  tldr: {
    en: "A production frontend is a build artifact plus an operations plan: a JS budget enforced in CI and route-level code splitting; hashed assets cached for a year and index.html never; old chunks kept around after deploy; one build promoted across environments with config loaded at runtime; private source maps for error tracking, RUM for Core Web Vitals, client-side feature flags with a kill switch; and a strict CSP plus the standard security headers, rolled out in report-only first.",
    he: "Frontend בפרודקשן הוא artifact של build ועוד תוכנית תפעול: תקציב JS שנאכף ב-CI ו-code splitting לפי route; assets עם hash שנשמרים ב-cache לשנה, ו-index.html אף פעם; chunks ישנים שנשארים אחרי deploy; build אחד שמקודם בין סביבות, עם config שנטען בזמן ריצה; source maps פרטיים ל-error tracking, RUM ל-Core Web Vitals, feature flags בצד הלקוח עם kill switch; ו-CSP קשוח ועוד ה-security headers הסטנדרטיים, שנפרסים קודם ב-report-only."
  },
  intro: {
    en: `<p>The deploy went out at 14:00 and everything is green. At 14:10 the first messages arrive: "I clicked on Reports and got a white page." You open the site and Reports works. You ask the user to refresh, and it works for them too. Then three more people write.</p>
<p>The new version is fine, and so was the old one. What broke is the hour in which both of them are alive, one on your server and the other in tabs that people opened before lunch. On a server you replace the old process. In a browser, you can't. This lesson is about everything that changes once your code runs on other people's machines: its size, its caching, its configuration, how you see its errors, and how you protect it.</p>`,
    he: `<p>ה-deploy יצא ב-14:00 והכול ירוק. ב-14:10 מגיעות ההודעות הראשונות: "לחצתי על דוחות וקיבלתי דף לבן". אתה פותח את האתר והדוחות עובדים. אתה מבקש מהמשתמש לרענן, וגם אצלו זה עובד. ואז עוד שלושה אנשים כותבים.</p>
<p>הגרסה החדשה תקינה, וגם הישנה הייתה תקינה. מה שנשבר הוא השעה שבה שתיהן חיות, אחת בשרת שלך והשנייה בטאבים שאנשים פתחו לפני הצהריים. בשרת מחליפים את ה-process הישן. בדפדפן אי אפשר. השיעור הזה עוסק בכל מה שמשתנה כשהקוד שלך רץ על מכונות של אחרים: הגודל שלו, ה-caching, ההגדרות, איך רואים את השגיאות שלו ואיך מגינים עליו.</p>`
  },
  analogy: {
    en: "Shipping a frontend is like publishing a magazine that readers keep open for days. The cover (index.html) must always be the latest, but the pages it points to (hashed chunks) are printed once and never change. If you pulp last week's pages the moment the new issue ships, everyone still reading last week's copy gets blank pages: that's the ChunkLoadError after a deploy.",
    he: "לשחרר frontend זה כמו להוציא מגזין שהקוראים משאירים פתוח כמה ימים. השער (index.html) חייב להיות תמיד העדכני, אבל העמודים שהוא מפנה אליהם (chunks עם hash) מודפסים פעם אחת ולא משתנים לעולם. אם תגרוס את העמודים של השבוע שעבר ברגע שהגיליון החדש יוצא, כל מי שעדיין קורא את העותק של שבוע שעבר יקבל עמודים ריקים: זה ה-ChunkLoadError אחרי deploy."
  },
  sections: [
    {
      h: { en: "Every kilobyte is paid for by the user", he: "על כל קילובייט המשתמש משלם" },
      body: {
        en: `<p>JavaScript is the most expensive byte on the web. An image is downloaded and shown. JavaScript is downloaded, parsed, compiled and executed, all of it on the user's device and most of it on the main thread. That's why teams set a <strong>budget</strong> for what the first page loads, commonly ≤ 150–200 KB of compressed JS on mobile, and fail the CI when it grows.</p>
<p>The most effective way to stay inside the budget is not to load what isn't on the screen. Splitting by route takes one line, a dynamic <code>import</code>, and Angular can also check the budget for you:</p>
<pre>// vite: route-level code splitting is just dynamic import
const Reports = lazy(() =&gt; import("./pages/Reports"));      // React
{ path: "reports", loadComponent: () =&gt; import("./reports").then(m =&gt; m.Reports) }  // Angular

// angular.json: the build fails past the error threshold
"budgets": [{ "type": "initial", "maximumWarning": "500kB", "maximumError": "1mb" }]</pre>
<p>With this, the code of the reports page becomes a separate file, a <strong>chunk</strong>, that is downloaded when somebody goes there. Remember this file, because it's going to be the one that disappears.</p>
<p>If the first load is still heavy, the usual suspects are a date or chart library imported on the landing page, a complete set of icons, <code>lodash</code> instead of single functions from <code>lodash-es</code>, polyfills for browsers you don't support, and two versions of the same package (check with <code>npm ls &lt;pkg&gt;</code>). Three more habits help:</p>
<ul>
<li>Serve with <strong>Brotli</strong>, which is typically 15–20% smaller than gzip for JS, over HTTP/2 or HTTP/3 from the CDN.</li>
<li>Put vendor code that rarely changes in its own chunk, so a one-line change in the app doesn't invalidate it.</li>
<li>Load the next route's chunk in advance with <code>&lt;link rel="modulepreload"&gt;</code>, on hover or when the browser is idle.</li>
</ul>
<blockquote>💡 Real world: a bundle analyzer (rollup-plugin-visualizer, source-map-explorer) on a "slow" SPA found 380 KB of moment.js locales and a PDF library imported by a settings page but pulled into the main chunk through a shared barrel file (<code>index.ts</code> re-exporting everything). Fixing the import path cut the initial JS by half and LCP on mobile by 1.1 s.</blockquote>
<p>We've split the application into many small files. Now let's see what happens to them on the day of a deploy.</p>`,
        he: `<p>JavaScript הוא ה-byte הכי יקר ב-web. תמונה מורידים ומציגים. את JavaScript מורידים, מנתחים, מקמפלים ומריצים, הכול על המכשיר של המשתמש ורובו על ה-main thread. לכן צוותים קובעים <strong>תקציב</strong> למה שהדף הראשון טוען, בדרך כלל עד 150–200 KB של JS דחוס במובייל, ומכשילים את ה-CI כשהוא גדל.</p>
<p>הדרך היעילה ביותר להישאר בתקציב היא לא לטעון את מה שלא על המסך. חלוקה לפי route דורשת שורה אחת, <code>import</code> דינמי, ו-Angular יכול גם לבדוק את התקציב בשבילך:</p>
<pre>// vite: route-level code splitting is just dynamic import
const Reports = lazy(() =&gt; import("./pages/Reports"));      // React
{ path: "reports", loadComponent: () =&gt; import("./reports").then(m =&gt; m.Reports) }  // Angular

// angular.json: the build fails past the error threshold
"budgets": [{ "type": "initial", "maximumWarning": "500kB", "maximumError": "1mb" }]</pre>
<p>כך הקוד של דף הדוחות הופך לקובץ נפרד, <strong>chunk</strong>, שיורד רק כשמישהו מגיע לשם. זכור את הקובץ הזה, כי הוא זה שעומד להיעלם.</p>
<p>אם הטעינה הראשונה עדיין כבדה, החשודים הרגילים הם ספריית תאריכים או גרפים שמיובאת בדף הנחיתה, סט אייקונים שלם, <code>lodash</code> במקום פונקציות בודדות מ-<code>lodash-es</code>, polyfills לדפדפנים שאתה לא תומך בהם, ושתי גרסאות של אותה חבילה (בודקים עם <code>npm ls &lt;pkg&gt;</code>). עוד שלושה הרגלים עוזרים:</p>
<ul>
<li>מגישים עם <strong>Brotli</strong>, שבדרך כלל קטן ב-15–20% מ-gzip ל-JS, דרך HTTP/2 או HTTP/3 מה-CDN.</li>
<li>שמים קוד vendor שכמעט לא משתנה ב-chunk משלו, כדי ששינוי של שורה אחת באפליקציה לא יבטל אותו ב-cache.</li>
<li>טוענים מראש את ה-chunk של ה-route הבא עם <code>&lt;link rel="modulepreload"&gt;</code>, ב-hover או כשהדפדפן פנוי.</li>
</ul>
<blockquote>💡 מהשטח: bundle analyzer (rollup-plugin-visualizer, source-map-explorer) על SPA "איטי" מצא 380 KB של locales של moment.js וספריית PDF שמיובאת בדף ההגדרות, אבל נמשכה ל-chunk הראשי דרך barrel file משותף (<code>index.ts</code> שמייצא מחדש את הכול). תיקון נתיב ה-import חתך את ה-JS הראשוני בחצי ואת ה-LCP במובייל ב-1.1 שניות.</blockquote>
<p>חילקנו את האפליקציה להרבה קבצים קטנים. עכשיו נראה מה קורה להם ביום של deploy.</p>`
      }
    },
    {
      h: { en: "The hour when two versions are alive", he: "השעה שבה שתי גרסאות חיות" },
      body: {
        en: `<p>Each built file has a hash of its content in its name, so a changed file gets a new name. This gives us a simple caching rule: <strong>files with a hash are cached forever, and the HTML never is</strong>.</p>
<pre># assets/index-3f9a1c.js, assets/vendor-b71e02.css  (content hash in the name)
Cache-Control: public, max-age=31536000, immutable

# index.html (and service-worker.js, and /config.json)
Cache-Control: no-cache          # may be stored, but revalidated every time (ETag -&gt; 304)</pre>
<p>A visitor gets a fresh <code>index.html</code>, and it points to the exact files of the current version. Files that haven't changed are already in the browser's cache.</p>
<p>Now our white page. A user opened the app at 13:00 and got the old <code>index.html</code>. At 14:00 the deploy replaced all the files. At 14:10 the user clicked Reports, and the old router asked for <code>reports-OLDHASH.js</code>, a file that no longer exists. The result is <code>ChunkLoadError</code>, or "Failed to fetch dynamically imported module", and an empty screen. A refresh fixed it because it loaded the new <code>index.html</code>.</p>
<p>Two rules prevent this. <strong>Upload the new assets first, and only then switch <code>index.html</code></strong>, so no page ever points to a file that isn't there yet. And <strong>don't delete the chunks of the previous release</strong>. Keep the last 2–3 releases, or a few days of them, and let a lifecycle rule in the bucket remove the older ones. As a last line of defence, the page can reload itself once:</p>
<pre>// last line of defense: reload once on a chunk failure
window.addEventListener("vite:preloadError", (e) =&gt; {
  if (!sessionStorage.getItem("reloaded")) { sessionStorage.setItem("reloaded", "1"); location.reload(); }
});</pre>
<p>The flag in <code>sessionStorage</code> is important, because without it a file that is really missing would reload the page in an endless loop.</p>
<p>A CDN in front of a private bucket gives you TLS close to the user, compression, HTTP/3 and protection from traffic spikes. On a deploy, purge only <code>index.html</code> and never the files with a hash. (The full setup is in <a href="#/lesson/static-site-hosting">the static sites lesson</a>, and the headers are explained in <a href="#/lesson/net-http-caching">HTTP caching</a>.)</p>
<blockquote>⚠️ Production tip: if you ever cached <code>index.html</code> with a long <code>max-age</code>, users are stuck on the old version until it expires, and no purge reaches their browser cache. That mistake can take a week to fully undo. Check with <code>curl -sI https://app/ | grep -i cache-control</code> after every infra change.</blockquote>
<p>So the same files should live for a long time. That's a problem if a different build is needed for each environment.</p>`,
        he: `<p>לכל קובץ שנבנה יש בשם hash של התוכן שלו, ולכן קובץ שהשתנה מקבל שם חדש. זה נותן לנו כלל caching פשוט: <strong>קבצים עם hash נשמרים לנצח, ו-HTML אף פעם לא</strong>.</p>
<pre># assets/index-3f9a1c.js, assets/vendor-b71e02.css  (content hash in the name)
Cache-Control: public, max-age=31536000, immutable

# index.html (and service-worker.js, and /config.json)
Cache-Control: no-cache          # may be stored, but revalidated every time (ETag -&gt; 304)</pre>
<p>מבקר מקבל <code>index.html</code> טרי, והוא מצביע בדיוק על הקבצים של הגרסה הנוכחית. קבצים שלא השתנו כבר נמצאים ב-cache של הדפדפן.</p>
<p>ועכשיו לדף הלבן שלנו. משתמש פתח את האפליקציה ב-13:00 וקיבל את ה-<code>index.html</code> הישן. ב-14:00 ה-deploy החליף את כל הקבצים. ב-14:10 המשתמש לחץ על דוחות, וה-router הישן ביקש את <code>reports-OLDHASH.js</code>, קובץ שכבר לא קיים. התוצאה היא <code>ChunkLoadError</code>, או "Failed to fetch dynamically imported module", ומסך ריק. רענון תיקן את זה כי הוא טען את ה-<code>index.html</code> החדש.</p>
<p>שני כללים מונעים את זה. <strong>קודם מעלים את ה-assets החדשים, ורק אז מחליפים את <code>index.html</code></strong>, כדי שאף דף לא יצביע על קובץ שעוד לא שם. ו<strong>לא מוחקים את ה-chunks של ה-release הקודם</strong>. שומרים את 2–3 ה-releases האחרונים, או כמה ימים שלהם, ונותנים ל-lifecycle rule ב-bucket להסיר את הישנים יותר. כקו הגנה אחרון, הדף יכול לטעון את עצמו מחדש פעם אחת:</p>
<pre>// last line of defense: reload once on a chunk failure
window.addEventListener("vite:preloadError", (e) =&gt; {
  if (!sessionStorage.getItem("reloaded")) { sessionStorage.setItem("reloaded", "1"); location.reload(); }
});</pre>
<p>הסימון ב-<code>sessionStorage</code> חשוב, כי בלעדיו קובץ שבאמת חסר היה טוען את הדף מחדש בלולאה אינסופית.</p>
<p>CDN לפני bucket פרטי נותן לך TLS קרוב למשתמש, דחיסה, HTTP/3 והגנה מקפיצות תעבורה. ב-deploy עושים purge רק ל-<code>index.html</code>, ואף פעם לא לקבצים עם hash. (ההקמה המלאה נמצאת ב<a href="#/lesson/static-site-hosting">שיעור על אתרים סטטיים</a>, וה-headers מוסברים ב<a href="#/lesson/net-http-caching">שיעור על HTTP caching</a>.)</p>
<blockquote>⚠️ טיפ לפרודקשן: אם פעם שמרת את <code>index.html</code> ב-cache עם <code>max-age</code> ארוך, המשתמשים תקועים בגרסה הישנה עד שהוא פג, ושום purge לא מגיע ל-cache של הדפדפן שלהם. לתקן את הטעות הזו לגמרי יכול לקחת שבוע. תבדוק עם <code>curl -sI https://app/ | grep -i cache-control</code> אחרי כל שינוי תשתית.</blockquote>
<p>כלומר אותם קבצים צריכים לחיות הרבה זמן. זו בעיה אם צריך build אחר לכל סביבה.</p>`
      }
    },
    {
      h: { en: "One build for every environment", he: "build אחד לכל הסביבות" },
      body: {
        en: `<p>Bundlers write environment variables <strong>into</strong> the code at build time. <code>import.meta.env.VITE_API_URL</code> becomes a plain string in the JavaScript. So staging and production need two different builds, and the artifact that you tested is <em>not</em> the one that you ship.</p>
<p>The way out is to build once and let the application ask for its settings when it starts:</p>
<pre>// public/config.json is NOT in the bundle; each environment serves its own
// (from a ConfigMap, a K8s volume, or written by the container entrypoint)
{ "apiUrl": "https://api.shop.com", "sentryDsn": "https://...", "flagsKey": "client-abc" }

// main.ts
const cfg = await fetch("/config.json", { cache: "no-store" }).then(r =&gt; r.json());
startApp(cfg);</pre>
<p>The build is the same everywhere, and only <code>config.json</code> differs. In a container, you can create this file at startup from environment variables:</p>
<pre># nginx container alternative: render the file at startup
# docker-entrypoint.d/40-config.sh
envsubst &lt; /usr/share/nginx/html/config.template.json \\
         &gt; /usr/share/nginx/html/config.json</pre>
<p>Now <code>envsubst</code> replaces the placeholders in the template each time the container starts, and the image itself stays the same in all environments.</p>
<p>One rule has no exceptions: <strong>never put secrets in frontend configuration</strong>. Everything that you send to a browser is public. The keys there must be the kind that was designed for it, such as a publishable payments key, a Maps key restricted by HTTP referrer, or a client-side key for flags. Everything else goes through your backend.</p>
<blockquote>💡 Real world: a team rotated a leaked backend token that had been in <code>VITE_ADMIN_TOKEN</code> for a year; it was visible to anyone who opened DevTools ➜ Sources and searched for "token". Secret scanners (gitleaks, GitHub secret scanning) should run on the <em>built</em> <code>dist/</code> folder too, not just the repo.</blockquote>
<p>The application is out there, with the right settings. How will you know if it's failing?</p>`,
        he: `<p>Bundlers כותבים משתני סביבה <strong>לתוך</strong> הקוד בזמן ה-build. <code>import.meta.env.VITE_API_URL</code> הופך למחרוזת פשוטה ב-JavaScript. לכן staging ו-production צריכים שני builds שונים, וה-artifact שבדקת הוא <em>לא</em> זה שאתה שולח.</p>
<p>הפתרון הוא לבנות פעם אחת ולתת לאפליקציה לבקש את ההגדרות שלה כשהיא עולה:</p>
<pre>// public/config.json is NOT in the bundle; each environment serves its own
// (from a ConfigMap, a K8s volume, or written by the container entrypoint)
{ "apiUrl": "https://api.shop.com", "sentryDsn": "https://...", "flagsKey": "client-abc" }

// main.ts
const cfg = await fetch("/config.json", { cache: "no-store" }).then(r =&gt; r.json());
startApp(cfg);</pre>
<p>ה-build זהה בכל מקום, ורק <code>config.json</code> שונה. ב-container אפשר ליצור את הקובץ הזה בעלייה מתוך משתני סביבה:</p>
<pre># nginx container alternative: render the file at startup
# docker-entrypoint.d/40-config.sh
envsubst &lt; /usr/share/nginx/html/config.template.json \\
         &gt; /usr/share/nginx/html/config.json</pre>
<p>עכשיו <code>envsubst</code> מחליף את ה-placeholders בתבנית בכל פעם שה-container עולה, וה-image עצמו נשאר זהה בכל הסביבות.</p>
<p>לכלל אחד אין יוצאים מן הכלל: <strong>לעולם לא שמים סודות בהגדרות של frontend</strong>. כל מה שנשלח לדפדפן הוא ציבורי. המפתחות שם חייבים להיות מהסוג שתוכנן לזה, כמו מפתח publishable של סליקה, מפתח Maps שמוגבל לפי HTTP referrer, או מפתח flags לצד הלקוח. כל השאר עובר דרך ה-backend שלך.</p>
<blockquote>💡 מהשטח: צוות החליף token של backend שדלף אחרי שישב שנה ב-<code>VITE_ADMIN_TOKEN</code>; הוא היה גלוי לכל מי שפתח את Sources ב-DevTools וחיפש "token". סורקי סודות (gitleaks, GitHub secret scanning) צריכים לרוץ גם על תיקיית <code>dist/</code> אחרי ה-build, לא רק על ה-repo.</blockquote>
<p>האפליקציה בחוץ, עם ההגדרות הנכונות. איך תדע אם היא נכשלת?</p>`
      }
    },
    {
      h: { en: "Seeing what happens on other people's machines", he: "לראות מה קורה על מכונות של אחרים" },
      body: {
        en: `<p>Your backend has logs. Your frontend runs on a million machines that you can't SSH into, and most users don't write to support, they just leave. You need three sources of information.</p>
<ol>
<li><strong>Errors.</strong> An error tracker (Sentry, Datadog, or the OpenTelemetry browser SDK) catches uncaught exceptions and unhandled rejections, together with breadcrumbs: the clicks, navigations and failed fetches that came before. Tag every event with the <strong>release</strong> (the git SHA), so you can say "this started with release 4f2a".</li>
<li><strong>Source maps.</strong> A stack trace that says <code>a.js:1:48213</code> helps nobody. Generate source maps in CI, <strong>upload them to the tracker, and don't serve them to the public</strong>. In Vite, <code>build.sourcemap: "hidden"</code> creates maps without the <code>sourceMappingURL</code> comment.</li>
<li><strong>RUM.</strong> Collect Core Web Vitals and your own timings from real sessions, by route, device class and release. A release that moves INP p75 from 160 ms to 260 ms is a regression even if nothing threw an error.</li>
</ol>
<p>In CI, the second one takes three commands:</p>
<pre># CI after build (Sentry CLI as an example)
npx @sentry/cli sourcemaps inject ./dist
npx @sentry/cli sourcemaps upload --release "$GIT_SHA" ./dist
find dist -name "*.map" -delete      # don't ship them to the CDN</pre>
<p>The last command deletes the maps from the output, so they reach the tracker and not the CDN.</p>
<p>When you do see a problem, you want to turn the feature off and not wait for a new deploy. <strong>Feature flags</strong> separate the two: the code goes out hidden, you enable it for 1%, then 10%, then 100%, and you can kill it in seconds. Put the flag values in the page or in <code>config.json</code>, so that the UI doesn't jump from "old" to "new" after the first paint. And evaluate sensitive rules on the server, because client-side flags can be seen and changed by the user.</p>
<blockquote>⚠️ Production tip: frontend error rates are noisy (browser extensions, bots, flaky mobile networks). Alert on <em>change</em> per release (new issue types, error-free session rate dropping below e.g. 99.5%), not on raw counts, or the alert will be muted within a week.</blockquote>
<p>The user can change things in the browser, and so can an attacker. That's our last topic.</p>`,
        he: `<p>ל-backend שלך יש לוגים. ה-frontend שלך רץ על מיליון מכונות שאי אפשר לעשות אליהן SSH, ורוב המשתמשים לא כותבים לתמיכה, הם פשוט עוזבים. צריך שלושה מקורות מידע.</p>
<ol>
<li><strong>שגיאות.</strong> כלי error tracking (Sentry, Datadog, או ה-SDK של OpenTelemetry לדפדפן) תופס exceptions שלא נתפסו ו-rejections שלא טופלו, יחד עם breadcrumbs: הקליקים, הניווטים ובקשות ה-fetch שנכשלו לפני כן. מתייגים כל event עם ה-<strong>release</strong> (ה-git SHA), כדי שתוכל להגיד "זה התחיל ב-release 4f2a".</li>
<li><strong>Source maps.</strong> stack trace שכתוב בו <code>a.js:1:48213</code> לא עוזר לאף אחד. מייצרים source maps ב-CI, <strong>מעלים אותם לכלי ה-tracking, ולא מגישים אותם לציבור</strong>. ב-Vite, ההגדרה <code>build.sourcemap: "hidden"</code> מייצרת maps בלי ההערה <code>sourceMappingURL</code>.</li>
<li><strong>RUM.</strong> אוספים Core Web Vitals ותזמונים משלך מ-sessions אמיתיים, לפי route, סוג מכשיר ו-release. שחרור שמזיז את ה-INP ב-p75 מ-160 ms ל-260 ms הוא רגרסיה גם אם שום דבר לא זרק שגיאה.</li>
</ol>
<p>ב-CI, המקור השני דורש שלוש פקודות:</p>
<pre># CI after build (Sentry CLI as an example)
npx @sentry/cli sourcemaps inject ./dist
npx @sentry/cli sourcemaps upload --release "$GIT_SHA" ./dist
find dist -name "*.map" -delete      # don't ship them to the CDN</pre>
<p>הפקודה האחרונה מוחקת את ה-maps מהתוצר, כך שהם מגיעים לכלי ה-tracking ולא ל-CDN.</p>
<p>כשאתה כן רואה בעיה, אתה רוצה לכבות את הפיצ'ר ולא לחכות ל-deploy חדש. <strong>Feature flags</strong> מפרידים בין השניים: הקוד יוצא מוסתר, מפעילים אותו ל-1%, אחר כך ל-10% ואז ל-100%, ואפשר להרוג אותו תוך שניות. שים את ערכי ה-flags בדף או ב-<code>config.json</code>, כדי שה-UI לא יקפוץ מ"ישן" ל"חדש" אחרי ה-paint הראשון. ואת הכללים הרגישים חשב בשרת, כי המשתמש יכול לראות ולשנות flags בצד הלקוח.</p>
<blockquote>⚠️ טיפ לפרודקשן: שיעורי השגיאות ב-frontend רועשים (תוספי דפדפן, בוטים, רשתות מובייל לא יציבות). תתריע על <em>שינוי</em> לפי release (סוגי issues חדשים, ירידה בשיעור ה-sessions בלי שגיאות מתחת ל-99.5%, למשל), לא על ספירות גולמיות, אחרת ההתראה תושתק תוך שבוע.</blockquote>
<p>המשתמש יכול לשנות דברים בדפדפן, וגם תוקף יכול. זה הנושא האחרון שלנו.</p>`
      }
    },
    {
      h: { en: "Headers that limit the damage, and back to 14:10", he: "headers שמגבילים את הנזק, וחזרה ל-14:10" },
      body: {
        en: `<p>XSS is the SQL injection of the frontend. One injected script can read every token and act as the user. Frameworks escape output by default, so the holes are in the places that go around them: <code>dangerouslySetInnerHTML</code> or <code>[innerHTML]</code>, <code>href="javascript:..."</code>, third-party scripts, and markdown or HTML that comes from users.</p>
<p>A <strong>Content Security Policy</strong> is the seatbelt. It doesn't prevent the accident, but it limits what an injected script can do. It is sent as a header, together with a few smaller ones:</p>
<pre>Content-Security-Policy:
  default-src 'self';
  script-src 'nonce-R4nd0m' 'strict-dynamic';      # only scripts carrying this request's nonce
  style-src 'self' 'nonce-R4nd0m';
  img-src 'self' data: https://cdn.shop.com;
  connect-src 'self' https://api.shop.com https://o123.ingest.sentry.io;
  object-src 'none'; base-uri 'none'; frame-ancestors 'none';
  report-to csp-endpoint
Strict-Transport-Security: max-age=63072000; includeSubDomains; preload
X-Content-Type-Options: nosniff
Referrer-Policy: strict-origin-when-cross-origin
Permissions-Policy: camera=(), microphone=(), geolocation=()</pre>
<p>The most important line is <code>script-src</code>. Only scripts that carry the nonce of this response may run, and an injected one doesn't have it. A few things to know before you copy this:</p>
<ul>
<li>The nonce must be <strong>random in every response</strong>, and that takes a server or an edge function. For a purely static SPA, use <code>'sha256-...'</code> hashes of your inline scripts instead.</li>
<li>Start with <code>Content-Security-Policy-Report-Only</code> for a week or two, read the reports, and only then enforce. A CSP that nobody tested is a classic outage that you cause yourself.</li>
<li><code>frame-ancestors 'none'</code> stops clickjacking, and it supersedes <code>X-Frame-Options</code>.</li>
<li>For scripts from someone else's CDN, pin the content with <strong>Subresource Integrity</strong> (<code>integrity="sha384-..."</code>), or host them yourself.</li>
<li>Keep the session in an <code>HttpOnly; Secure; SameSite=Lax</code> cookie and not in <code>localStorage</code>, which any XSS can read.</li>
</ul>
<blockquote>💡 Real world: in 2024 the polyfill.io domain changed owners and started serving malicious code to the 100,000+ sites that loaded <code>&lt;script src="https://cdn.polyfill.io/..."&gt;</code>. Sites with a strict CSP allow-list, SRI or self-hosted polyfills were unaffected. Every third-party script tag is a supply-chain dependency with production access to your users.</blockquote>
<p>Back to 14:10 and the white pages. The old chunks stay in the bucket now, new assets go up before <code>index.html</code>, and if something still goes missing, the error tracker shows it with the release that caused it. What to remember: load little, cache hashes forever and HTML never, build once, watch every release, and send no secrets. To understand what the user feels while all this loads, go to <a href="#/lesson/js-runtime-browser">how the browser runs JavaScript</a>. For the attacks behind the headers, continue to <a href="#/lesson/pr-owasp-2025">the OWASP lesson</a>.</p>`,
        he: `<p>XSS הוא ה-SQL injection של ה-frontend. script אחד שהוזרק יכול לקרוא כל token ולפעול בשם המשתמש. Frameworks עושים escape לפלט כברירת מחדל, ולכן החורים נמצאים במקומות שעוקפים אותם: <code>dangerouslySetInnerHTML</code> או <code>[innerHTML]</code>, <code>href="javascript:..."</code>, scripts של צד שלישי, ו-markdown או HTML שמגיעים ממשתמשים.</p>
<p>ה-<strong>Content Security Policy</strong> היא חגורת הבטיחות. היא לא מונעת את התאונה, אבל מגבילה מה script מוזרק יכול לעשות. שולחים אותה כ-header, יחד עם כמה headers קטנים יותר:</p>
<pre>Content-Security-Policy:
  default-src 'self';
  script-src 'nonce-R4nd0m' 'strict-dynamic';      # only scripts carrying this request's nonce
  style-src 'self' 'nonce-R4nd0m';
  img-src 'self' data: https://cdn.shop.com;
  connect-src 'self' https://api.shop.com https://o123.ingest.sentry.io;
  object-src 'none'; base-uri 'none'; frame-ancestors 'none';
  report-to csp-endpoint
Strict-Transport-Security: max-age=63072000; includeSubDomains; preload
X-Content-Type-Options: nosniff
Referrer-Policy: strict-origin-when-cross-origin
Permissions-Policy: camera=(), microphone=(), geolocation=()</pre>
<p>השורה הכי חשובה היא <code>script-src</code>. רק scripts שנושאים את ה-nonce של התשובה הזו יכולים לרוץ, ול-script מוזרק אין אותו. כמה דברים שכדאי לדעת לפני שמעתיקים את זה:</p>
<ul>
<li>ה-nonce חייב להיות <strong>אקראי בכל תשובה</strong>, וזה דורש שרת או edge function. ב-SPA סטטי לגמרי משתמשים במקום זה ב-hashes מסוג <code>'sha256-...'</code> של ה-scripts המוטמעים שלך.</li>
<li>מתחילים עם <code>Content-Security-Policy-Report-Only</code> לשבוע או שבועיים, קוראים את הדיווחים, ורק אז אוכפים. CSP שאף אחד לא בדק הוא תקלה קלאסית שגורמים לעצמך.</li>
<li><code>frame-ancestors 'none'</code> עוצר clickjacking, ומחליף את <code>X-Frame-Options</code>.</li>
<li>ל-scripts מ-CDN של מישהו אחר נועלים את התוכן עם <strong>Subresource Integrity</strong> (<code>integrity="sha384-..."</code>), או מגישים אותם מהשרת שלך.</li>
<li>את ה-session שומרים ב-cookie עם <code>HttpOnly; Secure; SameSite=Lax</code> ולא ב-<code>localStorage</code>, שכל XSS יכול לקרוא.</li>
</ul>
<blockquote>💡 מהשטח: ב-2024 הדומיין polyfill.io עבר בעלות והתחיל להגיש קוד זדוני ליותר מ-100,000 אתרים שטענו <code>&lt;script src="https://cdn.polyfill.io/..."&gt;</code>. אתרים עם CSP קשוח שמבוסס רשימה מותרת, עם SRI, או עם polyfills שהוגשו מהשרת שלהם, לא נפגעו. כל תגית script של צד שלישי היא תלות בשרשרת האספקה עם גישת production למשתמשים שלך.</blockquote>
<p>נחזור ל-14:10 ולדפים הלבנים. ה-chunks הישנים נשארים עכשיו ב-bucket, ה-assets החדשים עולים לפני <code>index.html</code>, ואם משהו בכל זאת הולך לאיבוד, כלי ה-error tracking מראה את זה עם ה-release שגרם לזה. מה לזכור: טוענים מעט, קבצים עם hash נשמרים לנצח ו-HTML אף פעם לא, בונים פעם אחת, עוקבים אחרי כל release, ולא שולחים סודות. כדי להבין מה המשתמש מרגיש בזמן שכל זה נטען, עבור אל <a href="#/lesson/js-runtime-browser">השיעור על איך הדפדפן מריץ JavaScript</a>. על ההתקפות שמאחורי ה-headers, המשך אל <a href="#/lesson/pr-owasp-2025">השיעור על OWASP</a>.</p>`
      }
    }
  ],
  diagram: "CI: build -> analyze budget -> upload source maps (private) -> upload hashed assets -> switch index.html -> purge index.html only\nBrowser: index.html (no-cache) -> /config.json (runtime) -> hashed chunks (1y immutable) -> RUM + errors -> your backend",
  handsOn: [
    { cmd: "curl -sI https://your-site.example/ | grep -iE 'cache-control|content-security-policy|strict-transport|x-content-type'", what: { en: "Check that index.html is no-cache and the security headers are actually there.", he: "לבדוק ש-index.html הוא no-cache ושה-security headers באמת שם." } },
    { cmd: "curl -sI https://your-site.example/assets/$(curl -s https://your-site.example/ | grep -oE 'index-[A-Za-z0-9_-]+\\.js' | head -1) | grep -i cache-control", what: { en: "Confirm the hashed bundle is served with max-age=31536000, immutable.", he: "לוודא שה-bundle עם ה-hash מוגש עם max-age=31536000, immutable." } },
    { cmd: "npx vite build && npx vite-bundle-visualizer", what: { en: "Build and open a treemap of what's in each chunk; look for big libraries on the first route and duplicates.", he: "לבנות ולפתוח treemap של מה שיש בכל chunk; לחפש ספריות גדולות ב-route הראשון ועותקים כפולים." } },
    { cmd: "grep -rIl -iE 'secret|token|password|BEGIN PRIVATE' dist/ ; ls dist/assets/*.map 2>/dev/null", what: { en: "Before uploading: no secrets inlined into the bundle and no .map files left in the deploy folder.", he: "לפני ההעלאה: אין סודות שהושתלו ב-bundle ואין קבצי .map שנשארו בתיקיית ה-deploy." } }
  ],
  mnemonic: {
    en: "\"Budget it, hash it, keep the old chunks, config at runtime, maps private, measure real users, CSP report-only first.\"",
    he: "\"תקציב, hash, לשמור chunks ישנים, config בזמן ריצה, maps פרטיים, למדוד משתמשים אמיתיים, CSP קודם ב-report-only.\""
  },
  pitfalls: [
    { en: "Deleting the previous release's assets on deploy. Open tabs lazy-load old chunk names and get ChunkLoadError and a blank page. Keep a few releases' assets around.", he: "מחיקת ה-assets של ה-release הקודם ב-deploy. טאבים פתוחים טוענים בעצלות שמות chunks ישנים ומקבלים ChunkLoadError ודף ריק. תשאיר את ה-assets של כמה releases." },
    { en: "Building a separate bundle per environment with inlined env vars. Production runs an artifact nobody tested. Build once and load config at runtime.", he: "build נפרד לכל סביבה עם משתני סביבה מושתלים. בפרודקשן רץ artifact שאף אחד לא בדק. תעשה build אחד ותטען config בזמן ריצה." },
    { en: "Serving source maps publicly or not uploading them at all. Public maps expose your source; missing maps make every stack trace unreadable. Upload privately, delete from the deploy.", he: "להגיש source maps לציבור, או לא להעלות אותם בכלל. maps ציבוריים חושפים את הקוד שלך; בלי maps אי אפשר לקרוא אף stack trace. מעלים באופן פרטי ומוחקים מה-deploy." },
    { en: "Enforcing a new CSP without a report-only period. It blocks your own analytics, fonts or payment iframe in production. Report-only first, then enforce.", he: "אכיפה של CSP חדש בלי תקופה של report-only. הוא חוסם בפרודקשן את ה-analytics, את הפונטים או את ה-iframe של הסליקה שלך. קודם report-only, ואז אכיפה." }
  ],
  interview: [
    {
      q: { en: "After every frontend deploy, error tracking shows a spike of 'Failed to fetch dynamically imported module' for about an hour. Why, and how do you fix it?", he: "אחרי כל deploy של ה-frontend, כלי ה-error tracking מראה קפיצה של 'Failed to fetch dynamically imported module' למשך בערך שעה. למה, ואיך מתקנים?" },
      a: { en: "Users with the app already open run the old index.html and router; when they navigate, they request old hashed chunks that the deploy deleted (or the CDN returns index.html for the missing path). Fix: keep previous releases' assets for days (lifecycle rule), upload assets before switching index.html, make sure missing assets return 404 not the SPA fallback, and add a one-time reload on chunk-load failure as a last resort.", he: "משתמשים שהאפליקציה כבר פתוחה אצלם מריצים את ה-index.html וה-router הישנים; כשהם מנווטים, הם מבקשים chunks ישנים עם hash שה-deploy מחק (או שה-CDN מחזיר index.html לנתיב החסר). תיקון: לשמור את ה-assets של releases קודמים כמה ימים (lifecycle rule), להעלות assets לפני החלפת index.html, לוודא ש-asset חסר מחזיר 404 ולא את ה-fallback של ה-SPA, ולהוסיף reload חד-פעמי בכישלון טעינת chunk כמוצא אחרון." }
    },
    {
      q: { en: "How do you deploy the same frontend build to dev, staging and production?", he: "איך עושים deploy לאותו build של frontend ל-dev, staging ו-production?" },
      a: { en: "Never inline environment values at build time. Serve a small config.json (or inject window.__ENV in index.html) per environment, from a ConfigMap or the container entrypoint, fetched before the app starts and cached with no-cache. The hashed bundle is identical everywhere, so what you tested is what you ship. Only public values go there; secrets stay in the backend.", he: "לעולם לא משתילים ערכי סביבה בזמן build. מגישים config.json קטן (או מזריקים window.__ENV ב-index.html) לכל סביבה, מ-ConfigMap או מה-entrypoint של הקונטיינר, שנשלף לפני שהאפליקציה עולה ונשמר עם no-cache. ה-bundle עם ה-hash זהה בכל מקום, אז מה שבדקת זה מה שאתה שולח. רק ערכים ציבוריים נכנסים לשם; סודות נשארים ב-backend." }
    }
  ],
  quiz: [
    {
      q: { en: "What's the right Cache-Control for `assets/app-8c1f2e.js` and for `index.html`?", he: "מה ה-Cache-Control הנכון ל-<code>assets/app-8c1f2e.js</code> ול-<code>index.html</code>?" },
      options: [
        { en: "Both max-age=3600", he: "לשניהם max-age=3600" },
        { en: "Asset: max-age=31536000, immutable; HTML: no-cache", he: "ל-asset: max-age=31536000, immutable; ל-HTML: no-cache" },
        { en: "Asset: no-store; HTML: max-age=31536000", he: "ל-asset: no-store; ל-HTML: max-age=31536000" },
        { en: "Both no-store", he: "לשניהם no-store" }
      ],
      answer: 1,
      explain: { en: "A hashed name never changes content, so cache it forever. HTML points to the current hashes and must be revalidated on every load.", he: "לשם עם hash אף פעם לא משתנה התוכן, אז שומרים אותו ב-cache לנצח. ה-HTML מצביע על ה-hashes הנוכחיים וחייב להיבדק מחדש בכל טעינה." }
    },
    {
      q: { en: "Why is `import.meta.env.VITE_API_URL` a problem for 'build once, deploy everywhere'?", he: "למה <code>import.meta.env.VITE_API_URL</code> בעייתי בגישה של 'build אחד, deploy לכל מקום'?" },
      options: [
        { en: "It's read from the server on every request", he: "הוא נקרא מהשרת בכל בקשה" },
        { en: "It's replaced with a string literal at build time, so each environment needs its own build", he: "הוא מוחלף במחרוזת קבועה בזמן build, אז כל סביבה צריכה build משלה" },
        { en: "It only works in development", he: "הוא עובד רק בפיתוח" },
        { en: "It's encrypted", he: "הוא מוצפן" }
      ],
      answer: 1,
      explain: { en: "Vite statically replaces VITE_* variables in the bundle. Load per-environment values at runtime (config.json) instead.", he: "Vite מחליף סטטית משתני VITE_* בתוך ה-bundle. ערכים לפי סביבה טוענים בזמן ריצה (config.json) במקום זה." }
    },
    {
      q: { en: "What's the safest way to introduce a strict CSP to an existing production app?", he: "מה הדרך הבטוחה ביותר להכניס CSP קשוח לאפליקציה קיימת בפרודקשן?" },
      options: [
        { en: "Enforce it on Friday evening", he: "לאכוף אותו ביום שישי בערב" },
        { en: "Ship it as Content-Security-Policy-Report-Only, collect violation reports, fix, then enforce", he: "לשחרר אותו כ-Content-Security-Policy-Report-Only, לאסוף דיווחי הפרות, לתקן, ואז לאכוף" },
        { en: "Add 'unsafe-inline' and 'unsafe-eval' to be safe", he: "להוסיף 'unsafe-inline' ו-'unsafe-eval' ליתר ביטחון" },
        { en: "Put it in a meta tag only", he: "לשים אותו רק בתגית meta" }
      ],
      answer: 1,
      explain: { en: "Report-only shows what would break without breaking it. 'unsafe-inline' defeats the purpose of a script CSP.", he: "Report-only מראה מה היה נשבר, בלי לשבור. 'unsafe-inline' מבטל את כל הטעם של CSP ל-scripts." }
    }
  ],
  related: ["static-site-hosting", "net-http-caching", "cdn-production", "transpilers-bundlers", "obs-profiling-synthetics", "arch-feature-flags", "pr-owasp-2025", "js-runtime-browser"]
});

/* ------------------------------------------------------------------ */
/* Official sources                                                     */
/* ------------------------------------------------------------------ */
/* ------------------------------------------------------------------ */
/* Glossary                                                             */
/* ------------------------------------------------------------------ */
INFRA.glossary.push(
  { term: "TC39", track: "web", def: { en: "The Ecma committee that evolves JavaScript (ECMAScript) through stages 0-4 and publishes a new edition every June.", he: "הוועדה של Ecma שמפתחת את JavaScript (ECMAScript) דרך שלבים 0 עד 4 ומפרסמת מהדורה חדשה כל יוני." }, lesson: "js-whats-new" },
  { term: "Type coercion", track: "web", aliases: ["coercion"], def: { en: "JavaScript converting a value to another type implicitly ('5' - 1 = 4, '5' + 1 = '51', == comparisons). Avoid with === and explicit conversion.", he: "המרה אוטומטית של ערך לטיפוס אחר ב-JavaScript ('5' - 1 = 4, '5' + 1 = '51', השוואות עם ==). נמנעים ממנה עם === והמרה מפורשת." }, lesson: "js-language-core" },
  { term: "ESM", track: "web", aliases: ["ES modules", "ES module"], def: { en: "ECMAScript modules: static import/export, async loading, top-level await and tree shaking; the standard module system in browsers and modern Node (vs CommonJS require).", he: "מודולים של ECMAScript: import/export סטטיים, טעינה אסינכרונית, await ברמה העליונה ו-tree shaking; מערכת המודולים הסטנדרטית בדפדפנים וב-Node מודרני (לעומת require של CommonJS)." }, lesson: "js-language-core" },
  { term: "Core Web Vitals", track: "web", def: { en: "Google's three field metrics for user experience, judged at p75: LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1.", he: "שלושת המדדים של Google לחוויית משתמש מה-field, שנבחנים ב-p75: LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1." }, lesson: "js-runtime-browser" },
  { term: "INP", track: "web", aliases: ["Interaction to Next Paint"], def: { en: "Interaction to Next Paint: how long the page takes to visibly respond to clicks, taps and keys over the whole visit. Good ≤ 200 ms, poor > 500 ms. Replaced FID in 2024.", he: "Interaction to Next Paint: כמה זמן לוקח לדף להגיב באופן גלוי לקליקים, נגיעות ומקשים לאורך כל הביקור. טוב עד 200 ms, גרוע מעל 500 ms. החליף את FID ב-2024." }, lesson: "js-runtime-browser" },
  { term: "CLS", track: "web", aliases: ["Cumulative Layout Shift"], def: { en: "Cumulative Layout Shift: how much visible content unexpectedly moves. Good ≤ 0.1, poor > 0.25. Fixed by sizing images and reserving space.", he: "Cumulative Layout Shift: כמה תוכן גלוי זז בלי שציפו לזה. טוב עד 0.1, גרוע מעל 0.25. מתקנים ע\"י הגדרת גודל לתמונות ושריון מקום." }, lesson: "js-runtime-browser" },
  { term: "Web Worker", track: "web", aliases: ["Web Workers"], def: { en: "A background thread in the browser with its own event loop and no DOM access; talks to the page with postMessage. Used to keep CPU work off the main thread.", he: "thread ברקע בדפדפן עם event loop משלו ובלי גישה ל-DOM; מדבר עם הדף דרך postMessage. משתמשים בו כדי להוציא עבודת CPU מה-main thread." }, lesson: "js-runtime-browser" },
  { term: "React Server Components", track: "web", aliases: ["RSC"], def: { en: "React components that run only on the server, can read data directly, and ship no JavaScript to the browser; interactive parts are 'use client' components.", he: "קומפוננטות React שרצות רק בשרת, יכולות לקרוא מידע ישירות, ולא שולחות JavaScript לדפדפן; החלקים האינטראקטיביים הם קומפוננטות עם 'use client'." }, lesson: "react-deep" },
  { term: "Zoneless", track: "web", aliases: ["zoneless change detection"], def: { en: "Angular change detection without zone.js: views update only when signals change, template events fire or markForCheck is called. Default for new apps since Angular v21.", he: "Change detection של Angular בלי zone.js: ה-views מתעדכנים רק כש-signals משתנים, כש-events בתבנית רצים או כשקוראים ל-markForCheck. ברירת המחדל לאפליקציות חדשות מ-Angular v21." }, lesson: "angular-deep" },
  { term: "Content Security Policy", track: "web", aliases: ["CSP"], def: { en: "An HTTP response header that tells the browser which scripts, styles, frames and connections a page may use; the main defense-in-depth against XSS.", he: "Header בתשובת HTTP שאומר לדפדפן באילו scripts, styles, frames ו-connections מותר לדף להשתמש; שכבת ההגנה העיקרית נגד XSS." }, lesson: "frontend-production" }
);

/* ------------------------------------------------------------------ */
/* On-call scenario                                                     */
/* ------------------------------------------------------------------ */
INFRA.scenarios.push({
  id: "frontend-blank-page-after-deploy",
  icon: "🧩",
  title: { en: "Blank screens right after a frontend deploy", he: "מסכים ריקים מיד אחרי deploy של ה-frontend" },
  start: "s1",
  steps: {
    s1: {
      text: { en: "14:05, ten minutes after the 14:00 frontend release. Support says some users get a white screen when they open 'Reports'. Error tracking shows a spike. Fresh page loads work fine for you.", he: "14:05, עשר דקות אחרי ה-release של ה-frontend ב-14:00. התמיכה מדווחת שחלק מהמשתמשים מקבלים מסך לבן כשהם פותחים את 'דוחות'. ב-error tracking יש קפיצה. אצלך, טעינה טרייה של הדף עובדת מצוין." },
      data: "TypeError: Failed to fetch dynamically imported module:\n  https://app.shop.com/assets/Reports-4b1d9e.js\nrelease: 7c3e21 (previous)   events: 1,840 in 5 min   users: 912\ncurrent index.html references: Reports-a90f33.js",
      choices: [
        { label: { en: "Roll back the release immediately", he: "לעשות rollback ל-release מיד" }, next: "s_rollback", score: 3, feedback: { en: "Rolling back swaps the problem: now users on the NEW version will miss new chunks if the rollback deletes them. Look at the release tag first.", he: "Rollback רק מחליף את הבעיה: עכשיו המשתמשים בגרסה החדשה יפספסו chunks חדשים אם ה-rollback ימחק אותם. קודם תסתכל על תג ה-release." } },
        { label: { en: "Notice the errors come from the PREVIOUS release and check whether old chunks still exist", he: "לשים לב שהשגיאות מגיעות מה-release הקודם, ולבדוק אם ה-chunks הישנים עדיין קיימים" }, next: "s2", score: 10, feedback: { en: "Exactly: open tabs still run the old index.html and ask for old hashed chunks.", he: "בדיוק: טאבים פתוחים עדיין מריצים את ה-index.html הישן ומבקשים chunks ישנים עם hash." } }
      ]
    },
    s_rollback: {
      text: { en: "You roll back. Errors drop for old-tab users, but now users who loaded the new version in the last 10 minutes get white screens. You're chasing your tail.", he: "עשית rollback. השגיאות ירדו למשתמשים עם טאבים ישנים, אבל עכשיו משתמשים שטענו את הגרסה החדשה ב-10 הדקות האחרונות מקבלים מסכים לבנים. אתה רודף אחרי הזנב של עצמך." },
      choices: [
        { label: { en: "Check what the deploy does with old assets", he: "לבדוק מה ה-deploy עושה עם assets ישנים" }, next: "s2", score: 5, feedback: { en: "Better late than never.", he: "עדיף מאוחר מאשר אף פעם." } }
      ]
    },
    s2: {
      text: { en: "`curl -sI https://app.shop.com/assets/Reports-4b1d9e.js` returns 200 with content-type text/html. The deploy script runs `aws s3 sync dist/ s3://app --delete`, and the CDN serves index.html for any missing path (SPA fallback).", he: "<code>curl -sI https://app.shop.com/assets/Reports-4b1d9e.js</code> מחזיר 200 עם content-type של text/html. סקריפט ה-deploy מריץ <code>aws s3 sync dist/ s3://app --delete</code>, וה-CDN מגיש index.html לכל נתיב חסר (SPA fallback)." },
      choices: [
        { label: { en: "Re-upload the previous release's assets/ folder (no index.html) from the last build artifact, now", he: "להעלות מחדש עכשיו את תיקיית ה-assets/ של ה-release הקודם (בלי index.html) מה-artifact של ה-build האחרון" }, next: "s3", score: 10, feedback: { en: "Old and new hashed files can live side by side; that's the point of hashing. Old tabs recover immediately.", he: "קבצים ישנים וחדשים עם hash יכולים לחיות זה לצד זה; זו כל המטרה של ה-hash. טאבים ישנים מתאוששים מיד." } },
        { label: { en: "Purge the whole CDN cache", he: "לעשות purge לכל ה-cache של ה-CDN" }, next: "s_purge", score: 0, feedback: { en: "The files are gone from the origin; purging just moves load to the origin and makes it worse.", he: "הקבצים כבר לא נמצאים ב-origin; purge רק מעביר עומס ל-origin ומחמיר את המצב." } }
      ]
    },
    s_purge: {
      text: { en: "The purge doubles origin traffic and changes nothing: the old chunks are still deleted. Errors continue.", he: "ה-purge מכפיל את התעבורה ל-origin ולא משנה כלום: ה-chunks הישנים עדיין מחוקים. השגיאות ממשיכות." },
      choices: [
        { label: { en: "Restore the previous assets from the build artifact", he: "לשחזר את ה-assets הקודמים מה-artifact של ה-build" }, next: "s3", score: 5, feedback: { en: "Right fix, a few minutes later.", he: "התיקון הנכון, כמה דקות מאוחר יותר." } }
      ]
    },
    s3: {
      text: { en: "Errors fall to zero within two minutes. What's the permanent fix?", he: "השגיאות יורדות לאפס תוך שתי דקות. מה התיקון הקבוע?" },
      choices: [
        { label: { en: "Drop --delete, expire old assets with a 7-day lifecycle rule, upload assets before index.html, and make /assets/* return 404 instead of the SPA fallback", he: "להוריד את ה---delete, למחוק assets ישנים עם lifecycle rule של 7 ימים, להעלות assets לפני index.html, ולגרום ל-/assets/* להחזיר 404 במקום ה-SPA fallback" }, next: "win", score: 10, feedback: { en: "That's the full fix: old chunks survive, and a truly missing chunk fails fast with a real 404 that the reload-on-error handler can catch.", he: "זה התיקון המלא: chunks ישנים שורדים, ו-chunk שבאמת חסר נכשל מהר עם 404 אמיתי שה-handler של reload-on-error יכול לתפוס." } },
        { label: { en: "Ask users to hard-refresh after each release", he: "לבקש מהמשתמשים לעשות hard refresh אחרי כל release" }, next: "lose", score: 0, feedback: { en: "Users won't, and support will get the same tickets every release.", he: "המשתמשים לא יעשו את זה, והתמיכה תקבל את אותן פניות בכל release." } }
      ]
    },
    win: { text: { en: "Postmortem written: deploys are now additive, old assets expire after a week, and a release-tagged alert on chunk-load errors was added. Next deploy: zero white screens.", he: "נכתב postmortem: ה-deploys עכשיו רק מוסיפים, assets ישנים נמחקים אחרי שבוע, ונוספה התראה על שגיאות טעינת chunks לפי release. ב-deploy הבא: אפס מסכים לבנים." }, end: "win" },
    lose: { text: { en: "The same incident repeats on the next three releases. Real fix: keep old hashed assets and stop deleting on sync.", he: "אותה תקלה חוזרת בשלושת ה-releases הבאים. התיקון האמיתי: לשמור assets ישנים עם hash ולהפסיק למחוק ב-sync." }, end: "lose" }
  },
  lessons: ["frontend-production", "static-site-hosting", "net-http-caching"]
});

/* ------------------------------------------------------------------ */
/* Learning path                                                        */
/* ------------------------------------------------------------------ */
INFRA.paths.push({
  id: "web-js-steps",
  icon: "🧩",
  color: "#b85a00",
  title: { en: "Web & JavaScript, Step by Step", he: "Web ו-JavaScript, צעד אחרי צעד" },
  blurb: {
    en: "From JavaScript's sharp edges to running React or Angular frontends in production: you'll reason about the event loop and Core Web Vitals, use modern ECMAScript confidently, and ship, cache, monitor and secure a frontend like a backend service.",
    he: "מהקצוות החדים של JavaScript ועד הרצה של frontends ב-React או Angular בפרודקשן: תבין את ה-event loop ואת Core Web Vitals, תשתמש ב-ECMAScript מודרני בביטחון, ותשחרר, תשמור ב-cache, תנטר ותאבטח frontend כמו כל שירות backend."
  },
  audience: {
    en: "Backend, DevOps and full-stack engineers who write or operate JavaScript. Basic programming is enough; no framework experience needed.",
    he: "מהנדסי backend, DevOps ו-full-stack שכותבים או מתפעלים JavaScript. מספיק ידע בסיסי בתכנות; לא צריך ניסיון עם framework."
  },
  stages: [
    {
      title: { en: "Stage 1 · The language", he: "שלב 1 · השפה" },
      intro: {
        en: "Everything later (frameworks, performance, Node services) assumes you know how JavaScript values, scopes and promises behave. Start with the bugs everyone hits.",
        he: "כל מה שבא אחר כך (frameworks, ביצועים, שירותי Node) מניח שאתה יודע איך ערכים, scopes ו-promises מתנהגים ב-JavaScript. מתחילים מהבאגים שכולם נתקלים בהם."
      },
      steps: [
        { lesson: "js-language-core", why: { en: "Coercion, closures, this, modules and promises are the source of most JS bugs; learn them first.", he: "Coercion, closures, this, מודולים ו-promises הם המקור לרוב הבאגים ב-JS; לומדים אותם קודם." } },
        { lesson: "pr-async-await", why: { en: "Goes deeper into async: sequential awaits, bounding concurrency and cancellation, which you'll use everywhere next.", he: "צולל עמוק יותר ל-async: awaits ברצף, הגבלת מקביליות וביטול, שתשתמש בהם בכל מקום מכאן והלאה." } }
      ]
    },
    {
      title: { en: "Stage 2 · The runtime", he: "שלב 2 · ה-runtime" },
      intro: {
        en: "Now that the language is clear, see where it runs: one thread, an event loop, and a browser that must also paint. This explains every 'frozen page' and 'slow click'.",
        he: "עכשיו כשהשפה ברורה, רואים איפה היא רצה: thread אחד, event loop, ודפדפן שצריך גם לצייר. זה מסביר כל 'דף קפוא' וכל 'קליק איטי'."
      },
      steps: [
        { lesson: "pr-event-loop", why: { en: "The event-loop model and the microtask ordering puzzle, shared by Node and the browser.", he: "מודל ה-event loop וחידת הסדר של microtasks, שמשותפים ל-Node ולדפדפן." } },
        { lesson: "js-runtime-browser", why: { en: "Applies the event loop to the browser: rendering pipeline, long tasks, Web Workers and Core Web Vitals.", he: "מחיל את ה-event loop על הדפדפן: צינור הרינדור, long tasks, Web Workers ו-Core Web Vitals." } },
        { lesson: "pr-garbage-collection", why: { en: "SPAs and Node services live for hours; understanding GC explains leaks and pauses you'll hunt in DevTools.", he: "SPA ושירותי Node חיים שעות; הבנה של GC מסבירה את הדליפות וההשהיות שתצוד ב-DevTools." } }
      ]
    },
    {
      title: { en: "Stage 3 · Modern JavaScript and tooling", he: "שלב 3 · JavaScript מודרני וכלי build" },
      intro: {
        en: "With the fundamentals in place, catch up on what the language added each year, and on the build pipeline that decides which of it reaches users.",
        he: "כשהיסודות במקום, משלימים את מה שהשפה הוסיפה כל שנה, ואת צינור ה-build שקובע מה מזה מגיע למשתמשים."
      },
      steps: [
        { lesson: "js-whats-new", why: { en: "ES2022 to ES2026 feature by feature, plus how TC39 stages and runtime support really work.", he: "ES2022 עד ES2026 פיצ'ר אחרי פיצ'ר, ועוד איך השלבים של TC39 והתמיכה ב-runtimes עובדים באמת." } },
        { lesson: "transpilers-bundlers", why: { en: "Targets, polyfills, tree shaking and source maps: the bridge between modern syntax and old browsers.", he: "Targets, polyfills, tree shaking ו-source maps: הגשר בין תחביר מודרני לדפדפנים ישנים." } }
      ]
    },
    {
      title: { en: "Stage 4 · Frameworks", he: "שלב 4 · Frameworks" },
      intro: {
        en: "First the map of the landscape and rendering modes, then the two frameworks most teams actually run, in depth.",
        he: "קודם המפה של התחום ושל מצבי הרינדור, ואז, לעומק, שני ה-frameworks שרוב הצוותים באמת מריצים."
      },
      steps: [
        { lesson: "pr-frontend-frameworks", why: { en: "React vs Vue vs Angular vs Svelte and CSR/SSR/SSG/ISR, so the deep dives have context.", he: "React מול Vue מול Angular מול Svelte, ו-CSR/SSR/SSG/ISR, כדי שלצלילות לעומק יהיה הקשר." } },
        { lesson: "react-deep", why: { en: "Rendering, hooks, the React Compiler, React 19 and Server Components, with their security cost.", he: "רינדור, hooks, ה-React Compiler, React 19 ו-Server Components, כולל המחיר שלהם באבטחה." } },
        { lesson: "angular-deep", why: { en: "Signals, zoneless, control flow, DI and SSR: how modern Angular differs from what you may remember.", he: "Signals, zoneless, control flow, DI ו-SSR: במה Angular המודרני שונה ממה שאולי אתה זוכר." } }
      ]
    },
    {
      title: { en: "Stage 5 · Shipping and operating the frontend", he: "שלב 5 · לשחרר ולתפעל את ה-frontend" },
      intro: {
        en: "An app is only done when it's served fast, cached correctly, observable and secure. This stage turns a build folder into a production service.",
        he: "אפליקציה גמורה רק כשהיא מוגשת מהר, נשמרת ב-cache נכון, אפשר לנטר אותה והיא מאובטחת. השלב הזה הופך תיקיית build לשירות production."
      },
      steps: [
        { lesson: "net-http-caching", why: { en: "Cache-Control, ETags and cache keys: the rules every frontend deploy depends on.", he: "Cache-Control, ETags ו-cache keys: החוקים שכל deploy של frontend תלוי בהם." } },
        { lesson: "static-site-hosting", why: { en: "Where the files live: private bucket plus CDN, and deploys that don't break pages.", he: "איפה הקבצים יושבים: bucket פרטי ועוד CDN, ו-deploys שלא שוברים דפים." } },
        { lesson: "frontend-production", why: { en: "Budgets, runtime config, source maps, RUM, feature flags and CSP: the whole production checklist.", he: "תקציבים, config בזמן ריצה, source maps, RUM, feature flags ו-CSP: כל רשימת הבדיקות של פרודקשן." } },
        { lesson: "obs-profiling-synthetics", why: { en: "RUM and synthetic checks in the wider observability picture, so frontend regressions page someone.", he: "RUM ובדיקות סינתטיות בתמונת ה-observability הרחבה, כדי שרגרסיות ב-frontend יעירו מישהו." } },
        { lesson: "arch-feature-flags", why: { en: "Progressive delivery and kill switches, so a bad UI change is a toggle, not a redeploy.", he: "Progressive delivery ו-kill switches, כך ששינוי UI גרוע הוא לחיצה על מתג ולא deploy חדש." } },
        { lesson: "pr-owasp-2025", why: { en: "XSS, injection and supply-chain risks with fixes, the threats your CSP and headers defend against.", he: "XSS, injection וסיכוני שרשרת אספקה עם תיקונים, האיומים שה-CSP וה-headers שלך מגינים מפניהם." } }
      ]
    },
    {
      title: { en: "Stage 6 · JavaScript on the server", he: "שלב 6 · JavaScript בשרת" },
      intro: {
        en: "SSR and Server Components already put your frontend on a server; finish by running Node services the way you'd run any backend.",
        he: "SSR ו-Server Components כבר שמו את ה-frontend שלך על שרת; מסיימים בהרצה של שירותי Node כמו שמריצים כל backend."
      },
      steps: [
        { lesson: "node-web-frameworks", why: { en: "Express, Fastify, NestJS and Hono, plus the event-loop, keep-alive and shutdown issues they all share.", he: "Express, Fastify, NestJS ו-Hono, ועוד בעיות ה-event loop, ה-keep-alive וה-shutdown שמשותפות לכולם." } },
        { lesson: "ts-platform-toolbox", why: { en: "The libraries a production TypeScript backend actually uses: zod, pino, OpenTelemetry, queues.", he: "הספריות ש-backend של TypeScript בפרודקשן באמת משתמש בהן: zod, pino, OpenTelemetry, תורים." } },
        { lesson: "pr-platforms", why: { en: "Closes the loop: when Node is the right runtime and when another platform fits better.", he: "סוגר את המעגל: מתי Node הוא ה-runtime הנכון ומתי פלטפורמה אחרת מתאימה יותר." } }
      ]
    }
  ]
});
