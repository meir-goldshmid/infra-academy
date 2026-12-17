window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };
INFRA.visuals = INFRA.visuals || {};

/* 3D game engines: the engine and its loop, how the GPU draws a frame, multiplayer game servers. */
(function () {
  const t = (en, he) => ({ en, he });
  const same = (s) => ({ en: s, he: s });
  const sec = (hEn, hHe, en, he) => ({ h: t(hEn, hHe), body: t(en, he) });
  const q = (en, he, options, answer, exEn, exHe) => ({ q: t(en, he), options: options.map(o => Array.isArray(o) ? t(o[0], o[1]) : same(o)), answer, explain: t(exEn, exHe) });
  const qa = (qEn, qHe, aEn, aHe) => ({ q: t(qEn, qHe), a: t(aEn, aHe) });
  const run = (cmd, en, he) => ({ cmd, what: t(en, he) });

  /* ================================================================ 1. The engine */
  INFRA.lessons.push({
    id: "game-engine-3d", track: "foundations", order: 76, icon: "🎮", level: 2, minutes: 10,
    title: t("3D Game Engines: What's Inside Unity, Unreal and Godot", "מנועי משחק בתלת-ממד: מה יש בתוך Unity, Unreal ו-Godot"),
    tldr: t("A game engine is a loop that runs 60 or more times a second: read input, move the world, draw it. Around the loop it gives you physics, animation, sound, asset tools and export to many platforms, so you write only the game. All of it has to fit in 16.7 ms per frame.",
      "מנוע משחק הוא לולאה שרצה 60 פעמים בשנייה או יותר: לקרוא קלט, להזיז את העולם, לצייר אותו. סביב הלולאה הוא נותן פיזיקה, אנימציה, סאונד, כלים לנכסים וייצוא להרבה פלטפורמות, ואתה כותב רק את המשחק. הכול חייב להיכנס ל-16.7 ms לפריים."),
    analogy: t("A theater that puts on a new scene 60 times a second. The scripts tell the actors what to do, physics makes sure nobody walks through walls, the stage crew moves the props, and the camera operator takes one photo. Then everything starts again. If one worker is late, the whole photo is late, and the audience sees a stutter.",
      "תיאטרון שמעלה סצנה חדשה 60 פעמים בשנייה. הסקריפטים אומרים לשחקנים מה לעשות, הפיזיקה דואגת שאף אחד לא יעבור דרך קירות, צוות הבמה מזיז את האביזרים והצלם מצלם תמונה אחת. ואז הכול מתחיל מחדש. אם עובד אחד מאחר, כל התמונה מאחרת, והקהל רואה קפיצה."),
    sections: [
      sec("The game loop and the frame budget", "לולאת המשחק ותקציב הפריים",
        `<p>A web server sleeps until a request arrives. A game never sleeps:</p>
<pre>let last = now(), bank = 0;
const STEP = 1 / 60;                    // physics always moves in equal steps

while (running) {
  const t = now();
  bank += Math.min(t - last, 0.25);     // time that has to be simulated
  last = t;

  readInput();
  while (bank &gt;= STEP) {                // 0, 1 or several steps per frame
    physics(STEP);
    bank -= STEP;
  }
  updateScripts();
  render(bank / STEP);                  // blend between the last two physics states
}</pre>
<table><tr><th>Target</th><th>Time for everything</th></tr>
<tr><td>30 FPS</td><td>33.3 ms</td></tr><tr><td>60 FPS</td><td>16.7 ms</td></tr>
<tr><td>90 FPS (VR)</td><td>11.1 ms</td></tr><tr><td>120 FPS</td><td>8.3 ms</td></tr></table>
<p><strong>Two clocks run side by side.</strong> Drawing is as fast as the machine allows. Physics runs at a fixed rate: 60 per second by default in Godot, 50 in Unity. With equal steps, a jump reaches the same height on a slow laptop and on a fast PC.</p>
<p><strong>Delta time.</strong> Code that runs once per frame must multiply by the time that passed. <code>x += 5</code> runs twice as fast at 120 FPS. <code>x += 300 * delta</code> is the same everywhere.</p>
<blockquote>💡 Real world: the <code>Math.min(…, 0.25)</code> above stops the "spiral of death". Without it, one slow frame needs more physics steps, which make the next frame slower, until the game freezes. It is the same shape as a retry storm in a backend.</blockquote>`,
        `<p>שרת web ישן עד שמגיעה בקשה. משחק אף פעם לא ישן:</p>
<pre>let last = now(), bank = 0;
const STEP = 1 / 60;                    // physics always moves in equal steps

while (running) {
  const t = now();
  bank += Math.min(t - last, 0.25);     // time that has to be simulated
  last = t;

  readInput();
  while (bank &gt;= STEP) {                // 0, 1 or several steps per frame
    physics(STEP);
    bank -= STEP;
  }
  updateScripts();
  render(bank / STEP);                  // blend between the last two physics states
}</pre>
<table><tr><th>יעד</th><th>הזמן שיש לכל העבודה</th></tr>
<tr><td>30 FPS</td><td>33.3 ms</td></tr><tr><td>60 FPS</td><td>16.7 ms</td></tr>
<tr><td>90 FPS (VR)</td><td>11.1 ms</td></tr><tr><td>120 FPS</td><td>8.3 ms</td></tr></table>
<p><strong>שני שעונים רצים במקביל.</strong> הציור רץ מהר ככל שהמחשב מאפשר. הפיזיקה רצה בקצב קבוע: כברירת מחדל 60 פעמים בשנייה ב-Godot ו-50 ב-Unity. כשהצעדים שווים, קפיצה מגיעה לאותו גובה במחשב נייד איטי ובמחשב מהיר.</p>
<p><strong>Delta time.</strong> קוד שרץ פעם אחת בפריים חייב להכפיל בזמן שעבר. השורה <code>x += 5</code> רצה פי שניים מהר ב-120 FPS. השורה <code>x += 300 * delta</code> זהה בכל מקום.</p>
<blockquote>💡 מהשטח: ה-<code>Math.min(…, 0.25)</code> שלמעלה עוצר את "ספירלת המוות". בלעדיו, פריים איטי אחד דורש יותר צעדי פיזיקה, שמאטים את הפריים הבא, עד שהמשחק קופא. זו אותה צורה כמו retry storm ב-backend.</blockquote>`),
      sec("What the engine gives you", "מה המנוע נותן לך",
        `<table><tr><th>Part</th><th>Its job</th></tr>
<tr><td><strong>Scene</strong></td><td>A tree of objects. Move the car and its wheels move too</td></tr>
<tr><td><strong>Renderer</strong></td><td>Turns the scene into a picture on the GPU (<a href="#/lesson/gpu-frame-rendering">next lesson</a>)</td></tr>
<tr><td><strong>Physics</strong></td><td>Gravity, collisions, joints. Runs on simple invisible shapes, not on the detailed models</td></tr>
<tr><td><strong>Animation</strong></td><td>Moves a skeleton, and blends walking into running</td></tr>
<tr><td><strong>Scripting</strong></td><td>Your rules: C#, C++, GDScript, or visual blocks</td></tr>
<tr><td><strong>Audio, UI, input</strong></td><td>3D sound, menus, keyboard, touch and controllers</td></tr>
<tr><td><strong>Asset pipeline</strong></td><td>Converts models, images and sounds to a fast format for each platform</td></tr>
<tr><td><strong>Editor and export</strong></td><td>Build the world by hand, then package it for PC, phone, console or web</td></tr></table>
<p><strong>Objects or data?</strong> There are two ways to organize thousands of things:</p>
<ul><li><strong>Objects with components:</strong> an "Enemy" holds Health, Mesh and AI. Easy to think about, and the default in most engines.</li>
<li><strong>ECS (Entity Component System):</strong> an entity is just a number, all positions sit in one array, all healths in another, and systems run over the arrays. The CPU cache loves it (see <a href="#/lesson/memory-hierarchy">The Memory Hierarchy</a>), so it can move tens of thousands of units.</li></ul>
<pre>objects : [pos hp mesh ai] [pos hp mesh ai] [pos hp mesh ai]    load everything, use pos
ECS     : pos pos pos pos pos pos | hp hp hp hp | mesh ...       load only pos</pre>
<p>If that looks familiar: it is the row store against column store idea from databases.</p>`,
        `<table><tr><th>חלק</th><th>התפקיד שלו</th></tr>
<tr><td><strong>סצנה</strong></td><td>עץ של אובייקטים. מזיזים את המכונית וגם הגלגלים זזים</td></tr>
<tr><td><strong>Renderer</strong></td><td>הופך את הסצנה לתמונה בעזרת ה-GPU (<a href="#/lesson/gpu-frame-rendering">בשיעור הבא</a>)</td></tr>
<tr><td><strong>פיזיקה</strong></td><td>כבידה, התנגשויות, מפרקים. עובדת על צורות פשוטות ובלתי נראות, ולא על המודלים המפורטים</td></tr>
<tr><td><strong>אנימציה</strong></td><td>מזיזה שלד, ומחברת בצורה חלקה בין הליכה לריצה</td></tr>
<tr><td><strong>סקריפטים</strong></td><td>החוקים שלך: C#, C++, GDScript או בלוקים ויזואליים</td></tr>
<tr><td><strong>אודיו, UI, קלט</strong></td><td>סאונד תלת-ממדי, תפריטים, מקלדת, מגע ושלטים</td></tr>
<tr><td><strong>צינור הנכסים</strong></td><td>ממיר מודלים, תמונות וצלילים לפורמט מהיר לכל פלטפורמה</td></tr>
<tr><td><strong>עורך וייצוא</strong></td><td>בונים את העולם ביד, ואז אורזים למחשב, טלפון, קונסולה או web</td></tr></table>
<p><strong>אובייקטים או נתונים?</strong> יש שתי דרכים לארגן אלפי דברים:</p>
<ul><li><strong>אובייקטים עם רכיבים:</strong> "אויב" מחזיק חיים, מודל ו-AI. קל לחשוב על זה, וזו ברירת המחדל ברוב המנועים.</li>
<li><strong>ECS (Entity Component System):</strong> ישות היא רק מספר, כל המיקומים יושבים במערך אחד, כל החיים במערך אחר, ומערכות עוברות על המערכים. ה-cache של ה-CPU אוהב את זה (ראה <a href="#/lesson/memory-hierarchy">היררכיית הזיכרון</a>), ולכן אפשר להזיז עשרות אלפי יחידות.</li></ul>
<pre>objects : [pos hp mesh ai] [pos hp mesh ai] [pos hp mesh ai]    load everything, use pos
ECS     : pos pos pos pos pos pos | hp hp hp hp | mesh ...       load only pos</pre>
<p>אם זה נראה מוכר: זה הרעיון של row store מול column store ממסדי נתונים.</p>`),
      sec("Unity, Unreal, Godot: how to choose", "Unity, Unreal, Godot: איך בוחרים",
        `<table><tr><th></th><th>Unity</th><th>Unreal Engine</th><th>Godot</th></tr>
<tr><td><strong>Language</strong></td><td>C#</td><td>C++ and Blueprints (visual)</td><td>GDScript, C#, C++</td></tr>
<tr><td><strong>Strong at</strong></td><td>Mobile, 2D and 3D, VR, huge asset store</td><td>Realistic 3D, large worlds, film</td><td>2D, small and medium 3D, fast start</td></tr>
<tr><td><strong>Source code</strong></td><td>Closed (the C# part is readable)</td><td>Available to licensees</td><td>Open source, MIT</td></tr>
<tr><td><strong>Cost</strong></td><td>Free below $200K yearly revenue or funding, then a paid plan per person</td><td>Free to start. Commercial terms depend on your revenue, so read the license page</td><td>Free, always</td></tr>
<tr><td><strong>Editor</strong></td><td>Several GB</td><td>Tens of GB</td><td>~150 MB</td></tr></table>
<p>Terms change. In 2023 Unity announced a fee per install, and it cancelled it a year later after developers protested. Read the license yourself before you build a business on an engine.</p>
<p><strong>Not only games.</strong> The same engines run car dashboards, architecture walkthroughs, film sets, surgery training and simulations that train robots.</p>
<p><strong>On the web</strong>, <code>three.js</code> and Babylon.js draw 3D in the browser with WebGL or WebGPU. They are mostly rendering libraries, so you bring your own physics and tools.</p>
<blockquote>💡 Real world: write your own engine to learn. Use an existing one to finish a game.</blockquote>`,
        `<table><tr><th></th><th>Unity</th><th>Unreal Engine</th><th>Godot</th></tr>
<tr><td><strong>שפה</strong></td><td>C#</td><td>C++ ו-Blueprints (ויזואלי)</td><td>GDScript, C#, C++</td></tr>
<tr><td><strong>חזק ב</strong></td><td>מובייל, 2D ו-3D, מציאות מדומה (VR), חנות נכסים ענקית</td><td>תלת-ממד ריאליסטי, עולמות גדולים, קולנוע</td><td>2D, תלת-ממד קטן ובינוני, התחלה מהירה</td></tr>
<tr><td><strong>קוד המקור</strong></td><td>סגור (את החלק של C# אפשר לקרוא)</td><td>זמין לבעלי רישיון</td><td>קוד פתוח, MIT</td></tr>
<tr><td><strong>עלות</strong></td><td>חינם מתחת ל-200 אלף דולר הכנסות או מימון בשנה, ואחר כך תוכנית בתשלום לכל אדם</td><td>חינם בהתחלה. התנאים המסחריים תלויים בהכנסות, אז קרא את עמוד הרישיון</td><td>תמיד חינם</td></tr>
<tr><td><strong>גודל העורך</strong></td><td>כמה GB</td><td>עשרות GB</td><td>~150 MB</td></tr></table>
<p>התנאים משתנים. בשנת 2023 חברת Unity הכריזה על תשלום לכל התקנה, וביטלה אותו שנה אחר כך אחרי מחאה של מפתחים. קרא את הרישיון בעצמך לפני שאתה בונה עסק על מנוע.</p>
<p><strong>לא רק משחקים.</strong> אותם מנועים מפעילים לוחות מחוונים ברכב, סיורים במבנים שעוד לא נבנו, אתרי צילום, אימון מנתחים וסימולציות שמאמנות רובוטים.</p>
<p><strong>ב-web</strong>, הספריות <code>three.js</code> ו-Babylon.js מציירות תלת-ממד בדפדפן עם WebGL או WebGPU. אלה בעיקר ספריות ציור, אז פיזיקה וכלים צריך להביא לבד.</p>
<blockquote>💡 מהשטח: כתוב מנוע משלך כדי ללמוד. השתמש במנוע קיים כדי לסיים משחק.</blockquote>`),
      sec("How a game is built: compilers everywhere", "איך בונים משחק: compilers בכל מקום",
        `<p>Games use almost every kind of translator that you met in <a href="#/lesson/compilers-how-code-runs">Compilers, Interpreters &amp; JITs</a> and <a href="#/lesson/transpilers-bundlers">Transpilers &amp; Bundlers</a>:</p>
<pre>Unity, IL2CPP build
  C#  --compiler--&gt;  IL (bytecode)  --transpiler--&gt;  C++  --compiler--&gt;  arm64 machine code

Shaders
  HLSL / GLSL  --compiler--&gt;  SPIR-V or DXIL  --the GPU driver--&gt;  code for your exact GPU</pre>
<ul><li><strong>Compiler:</strong> goes down a level, for example from C++ to machine code.</li>
<li><strong>Transpiler:</strong> stays at a similar level, from source to source. IL2CPP produces C++ because every console and phone already has a good C++ compiler.</li>
<li><strong>The last shader step happens on the player's machine.</strong> If it runs in the middle of the game, the player sees a hitch. That is the reason for the "compiling shaders" screen at first start.</li></ul>
<p><strong>CI for games</strong> is heavier than for web apps: repositories of hundreds of GB, builds of an hour, and a separate build for every platform.</p>
<ul><li>Large binary files go to Git LFS or Perforce, with <em>locks</em>, because two people can't merge a 3D model.</li>
<li>Build machines keep the cache of converted assets on a local disk. Without it, every build converts everything again.</li>
<li>iOS builds need a Mac. Console builds need a licensed SDK.</li></ul>
<blockquote>⚠️ Production tip: test a <em>release</em> build on the weakest device you support, early and often. The editor on a developer's PC hides memory limits, slow storage and heat.</blockquote>`,
        `<p>משחקים משתמשים כמעט בכל סוגי המתרגמים שפגשת בשיעורים <a href="#/lesson/compilers-how-code-runs">Compilers, Interpreters ו-JITs</a> ו-<a href="#/lesson/transpilers-bundlers">Transpilers ו-Bundlers</a>:</p>
<pre>Unity, IL2CPP build
  C#  --compiler--&gt;  IL (bytecode)  --transpiler--&gt;  C++  --compiler--&gt;  arm64 machine code

Shaders
  HLSL / GLSL  --compiler--&gt;  SPIR-V or DXIL  --the GPU driver--&gt;  code for your exact GPU</pre>
<ul><li><strong>Compiler:</strong> יורד רמה, למשל מ-C++ לקוד מכונה.</li>
<li><strong>Transpiler:</strong> נשאר ברמה דומה, מקוד מקור לקוד מקור. הכלי IL2CPP מייצר C++ כי לכל קונסולה וטלפון כבר יש compiler טוב ל-C++.</li>
<li><strong>השלב האחרון של ה-shaders קורה במחשב של השחקן.</strong> אם הוא רץ באמצע המשחק, השחקן רואה קפיצה. זו הסיבה למסך "compiling shaders" בהפעלה הראשונה.</li></ul>
<p><strong>CI למשחקים</strong> כבד יותר מאשר ל-web: מאגרים של מאות GB, זמן build של שעה, ו-build נפרד לכל פלטפורמה.</p>
<ul><li>קבצים בינאריים גדולים הולכים ל-Git LFS או ל-Perforce, עם <em>נעילות</em>, כי שני אנשים לא יכולים לעשות merge למודל תלת-ממד.</li>
<li>מכונות ה-build שומרות על דיסק מקומי את ה-cache של הנכסים שהומרו. בלעדיו כל build ממיר הכול מחדש.</li>
<li>ל-iOS צריך Mac. לקונסולות צריך SDK ברישיון.</li></ul>
<blockquote>⚠️ טיפ לפרודקשן: בדוק build של <em>release</em> על המכשיר החלש ביותר שאתה תומך בו, מוקדם והרבה. העורך במחשב של המפתח מסתיר מגבלות זיכרון, אחסון איטי וחום.</blockquote>`)
    ],
    diagram: `        +-------------------- one frame, 16.7 ms --------------------+
input ->| physics steps | scripts / AI | animation | culling | draw  |-> screen
        +------------------------- CPU ------------------------------+
                                                     \\-> GPU draws while
                                                         the CPU starts the next frame`,
    handsOn: [
      run("godot --version   # after downloading the single file from godotengine.org", "Godot is one small file. Open it, create a project and press F5: the fastest way to see a game loop.", "Godot הוא קובץ קטן אחד. פתח אותו, צור פרויקט ולחץ F5: הדרך המהירה ביותר לראות לולאת משחק."),
      run("func _process(delta):\n    position.x += 300 * delta", "GDScript on a Sprite2D. Remove '* delta', change the FPS limit, and watch the speed change.", "קוד GDScript על Sprite2D. מחק את '* delta', שנה את מגבלת ה-FPS, וראה איך המהירות משתנה."),
      run("let n=0,t0=performance.now();(function f(t){n++;if(t-t0>1000){console.log(n,'fps');n=0;t0=t}requestAnimationFrame(f)})(t0)", "Paste into the browser console: a game loop in one line that prints your real FPS.", "הדבק ב-console של הדפדפן: לולאת משחק בשורה אחת שמדפיסה את ה-FPS האמיתי."),
      run("git lfs install && git lfs track '*.fbx' '*.png' '*.wav'", "Keeps large binary assets out of the normal Git history.", "משאיר נכסים בינאריים גדולים מחוץ להיסטוריה הרגילה של Git.")
    ],
    mnemonic: t("\"Read, Move, Draw, in 16.7.\"", "\"לקרוא, להזיז, לצייר, ב-16.7.\""),
    pitfalls: [
      t("Moving things by a fixed amount per frame. The game then runs at a different speed on every machine. Multiply by delta time.", "להזיז דברים במרחק קבוע לכל פריים. אז המשחק רץ במהירות אחרת בכל מחשב. הכפל ב-delta time."),
      t("Watching only the average FPS. 59 fast frames and one of 200 ms still feel broken. Look at the slowest 1%, like p99 in a service.", "להסתכל רק על ממוצע ה-FPS. גם 59 פריימים מהירים ואחד של 200 ms מרגישים שבורים. הסתכל על ה-1% האיטיים, כמו p99 בשירות."),
      t("Creating and destroying many objects during play in a garbage-collected language. The collector then stops a frame. Reuse objects from a pool.", "ליצור ולמחוק הרבה אובייקטים תוך כדי משחק בשפה עם garbage collector. האיסוף עוצר פריים. השתמש שוב באובייקטים מתוך pool.")
    ],
    interview: [
      qa("Why does physics use a fixed time step?", "למה הפיזיקה משתמשת בצעד זמן קבוע?",
        "Results depend on the step size. With large, uneven steps a fast object can pass through a wall, and the same jump ends differently at 30 and at 144 FPS. Fixed steps make it stable and repeatable. Rendering then blends between the last two states.",
        "התוצאה תלויה בגודל הצעד. עם צעדים גדולים ולא שווים, אובייקט מהיר יכול לעבור דרך קיר, ואותה קפיצה נגמרת אחרת ב-30 וב-144 FPS. צעדים קבועים נותנים יציבות ותוצאה שחוזרת על עצמה. הציור מחשב ערך ביניים בין שני המצבים האחרונים."),
      qa("What does a game engine have in common with a low-latency service?", "מה משותף למנוע משחק ולשירות עם latency נמוך?",
        "Both have a deadline and a budget per unit of work, and the tail matters more than the average. The tools are the same: avoid allocations, keep data close together, do slow work in the background, and drop quality before you miss the deadline.",
        "לשניהם יש דדליין ותקציב לכל יחידת עבודה, והזנב חשוב יותר מהממוצע. גם הכלים זהים: להימנע מהקצאות, לשמור נתונים קרובים, להעביר עבודה איטית לרקע, ולהוריד איכות לפני שמפספסים את הדדליין.")
    ],
    quiz: [
      q("How much time does a frame have at 60 FPS?", "כמה זמן יש לפריים ב-60 FPS?",
        ["6 ms", "16.7 ms", "33.3 ms", "60 ms"], 1, "1000 ms ÷ 60 = 16.7 ms for input, physics, scripts and drawing.", "1000 ms חלקי 60 הם 16.7 ms לקלט, פיזיקה, סקריפטים וציור."),
      q("A character runs twice as fast on a 120 Hz monitor as on a 60 Hz one. What is missing?", "דמות רצה פי שניים מהר במסך של 120 Hz לעומת 60 Hz. מה חסר?",
        [["A faster GPU", "GPU מהיר יותר"], ["Multiplying the movement by delta time", "הכפלת התנועה ב-delta time"], ["More RAM", "עוד RAM"], ["A physics engine", "מנוע פיזיקה"]], 1,
        "The code moves a fixed distance per frame, so more frames mean more distance.", "הקוד מזיז מרחק קבוע בכל פריים, ולכן יותר פריימים הם יותר מרחק."),
      q("Unity's IL2CPP turns compiled C# into C++ source. What kind of tool is that closest to?", "הכלי IL2CPP של Unity הופך C# מקומפל לקוד מקור ב-C++. לאיזה סוג כלי זה הכי קרוב?",
        [["A transpiler", "Transpiler"], ["A linker", "Linker"], ["An interpreter", "Interpreter"], ["A debugger", "Debugger"]], 0,
        "Its output is source code in another language, which a normal C++ compiler then compiles.", "הפלט שלו הוא קוד מקור בשפה אחרת, ו-compiler רגיל של C++ מקמפל אותו אחר כך."),
      q("Why can ECS update more units per frame?", "למה ECS מצליח לעדכן יותר יחידות בפריים?",
        [["It runs on the server", "הוא רץ בשרת"], ["It skips physics", "הוא מדלג על הפיזיקה"], ["The data it needs sits together in memory, so there are fewer cache misses", "הנתונים שהוא צריך יושבים ביחד בזיכרון, ולכן יש פחות cache misses"], ["It compresses the data", "הוא דוחס את הנתונים"]], 2,
        "Each 64-byte cache line is full of values the loop is about to use.", "כל cache line של 64 bytes מלא בערכים שהלולאה עומדת להשתמש בהם.")
    ],
    related: ["gpu-frame-rendering", "game-multiplayer-servers", "hw-cpu-gpu-ram", "compilers-how-code-runs", "transpilers-bundlers", "memory-hierarchy"]
  });

  INFRA.visuals["game-engine-3d"] = [{
    kind: "lanes", after: 1,
    t: t("Two clocks: frames and physics", "שני שעונים: פריימים ופיזיקה"),
    intro: t("Physics moves in equal steps of 16.7 ms. Change how long a frame takes and count how many steps each frame runs.", "הפיזיקה מתקדמת בצעדים שווים של 16.7 ms. שנה את משך הפריים וספור כמה צעדים כל פריים מריץ."),
    note: t("A simplified model: every frame takes the same time, and the steps themselves cost nothing.", "מודל פשוט: כל הפריימים באותו אורך, והצעדים עצמם לא עולים זמן."),
    params: [{ id: "ms", label: t("Frame time (ms)", "משך פריים (ms)"), min: 7, max: 50, step: 1, val: 33 }],
    legend: [["run", t("frame", "פריים")], ["alt", t("physics step", "צעד פיזיקה")]],
    data: (p) => {
      const max = 150, S = 1000 / 60, frames = [], steps = [];
      let bank = 0, i = 0, done = 0;
      const per = [];
      for (let x = 0; x + p.ms <= max + 0.01; x += p.ms, i++) {
        frames.push([x, x + p.ms - 0.8, "run", "frame " + (i + 1)]);
        bank += p.ms; let k = 0;
        while (bank >= S - 1e-9) { bank -= S; steps.push([done * S, (done + 1) * S - 0.8, "alt", "step " + (done + 1)]); done++; k++; }
        per.push(k);
      }
      const list = per.join(", ");
      return {
        rows: [{ n: t("Drawing", "ציור"), s: frames }, { n: t("Physics", "פיזיקה"), s: steps }],
        max, ticks: [0, 50, 100, 150],
        say: t(`About ${Math.round(1000 / p.ms)} FPS. Physics steps in each frame: ${list}. The game speed is the same.`, `בערך ${Math.round(1000 / p.ms)} FPS. מספר צעדי הפיזיקה בכל פריים: ${list}. מהירות המשחק נשארת זהה.`)
      };
    }
  }];

  /* ================================================================ 2. Drawing a frame */
  INFRA.lessons.push({
    id: "gpu-frame-rendering", track: "foundations", order: 77, icon: "🔺", level: 2, minutes: 10,
    title: t("How a GPU Draws a 3D Frame: Triangles, Shaders, Ray Tracing", "איך GPU מצייר פריים בתלת-ממד: משולשים, shaders ו-ray tracing"),
    tldr: t("Everything in a 3D scene is triangles. The GPU moves their corners to the right place on the screen, finds which pixels they cover, keeps the nearest one and runs a small program (a shader) to color each pixel. When it is slow, first find out whether the CPU or the GPU is late.",
      "כל דבר בסצנת תלת-ממד בנוי ממשולשים. ה-GPU מזיז את הפינות שלהם למקום הנכון על המסך, מוצא אילו פיקסלים הם מכסים, שומר את הקרוב ביותר ומריץ תוכנית קטנה (shader) שצובעת כל פיקסל. כשזה איטי, קודם בודקים מי מאחר: ה-CPU או ה-GPU."),
    analogy: t("A paint-by-numbers factory. First, workers place the corners of every shape on the canvas. Then a machine marks which squares each shape covers. A guard keeps only the shape in front. Finally thousands of painters color one square each, all at once, from a short recipe. The recipe is the shader.",
      "מפעל של ציור לפי מספרים. קודם עובדים מניחים את הפינות של כל צורה על הבד. אחר כך מכונה מסמנת אילו משבצות כל צורה מכסה. שומר משאיר רק את הצורה שנמצאת מקדימה. בסוף אלפי ציירים צובעים משבצת אחת כל אחד, כולם בבת אחת, לפי מתכון קצר. המתכון הוא ה-shader."),
    sections: [
      sec("What a 3D object is made of", "ממה בנוי אובייקט תלת-ממדי",
        `<ul><li><strong>Mesh:</strong> a list of points (<em>vertices</em>) and the triangles between them. A crate has 12 triangles, a main character 50,000 or more.</li>
<li><strong>Texture:</strong> an image wrapped around the mesh. Each vertex stores UV coordinates that say where on the image it sits.</li>
<li><strong>Material:</strong> how the surface reacts to light: color, roughness, metal or not.</li>
<li><strong>Light and camera:</strong> where the light comes from and where we look from.</li></ul>
<p><strong>Why triangles?</strong> Three points are always flat, any shape can be built from them, and the hardware is built for exactly this.</p>
<p>Textures fill the VRAM. One 4096 × 4096 texture with 4 bytes per pixel is 64 MB, and about 85 MB with its <em>mipmaps</em> (smaller copies for distant objects). GPU formats such as BC7 cut that to a quarter, and the GPU reads them without unpacking the whole image.</p>`,
        `<ul><li><strong>Mesh:</strong> רשימה של נקודות (<em>vertices</em>) והמשולשים שביניהן. בארגז יש 12 משולשים, ובדמות ראשית 50,000 ויותר.</li>
<li><strong>Texture:</strong> תמונה שעוטפת את ה-mesh. כל vertex שומר קואורדינטות UV שאומרות איפה הוא נמצא על התמונה.</li>
<li><strong>Material:</strong> איך המשטח מגיב לאור: צבע, חספוס, מתכת או לא.</li>
<li><strong>אור ומצלמה:</strong> מאיפה מגיע האור, ומאיפה אנחנו מסתכלים.</li></ul>
<p><strong>למה משולשים?</strong> שלוש נקודות תמיד נמצאות על מישור אחד, אפשר לבנות מהן כל צורה, והחומרה בנויה בדיוק לזה.</p>
<p>ה-textures ממלאים את ה-VRAM. תמונה אחת של 4096 × 4096 עם 4 bytes לפיקסל היא 64 MB, ובערך 85 MB עם ה-<em>mipmaps</em> שלה (עותקים קטנים לאובייקטים רחוקים). פורמטים של GPU כמו BC7 מקטינים את זה לרבע, וה-GPU קורא אותם בלי לפתוח את כל התמונה.</p>`),
      sec("The pipeline, stage by stage", "ה-pipeline, שלב אחרי שלב",
        `<ol><li><strong>CPU: cull and submit.</strong> Skip what the camera can't see, then send <em>draw calls</em>: "draw this mesh with this material".</li>
<li><strong>Vertex shader.</strong> Runs once per vertex. Multiplies its position by matrices: object, then world, then camera, then screen.</li>
<li><strong>Rasterization.</strong> Fixed hardware finds the pixels that each triangle covers.</li>
<li><strong>Depth test.</strong> A depth buffer remembers the nearest distance for each pixel. Anything behind it is dropped, ideally before it is colored.</li>
<li><strong>Fragment (pixel) shader.</strong> Runs once per covered pixel: reads textures, computes light, returns a color.</li>
<li><strong>Post-processing.</strong> Work on the finished picture: glow, color, smoothing of edges.</li>
<li><strong>Present.</strong> Swap the finished image to the monitor.</li></ol>
<p>A complete fragment shader (GLSL) for simple light:</p>
<pre>#version 330 core
in vec3 normal;  in vec2 uv;
uniform sampler2D albedo;  uniform vec3 sunDir;
out vec4 color;

void main() {
  float light = max(dot(normalize(normal), -sunDir), 0.0);   // facing the sun? 1. facing away? 0
  color = vec4(texture(albedo, uv).rgb * (0.1 + light), 1.0);
}</pre>
<p><strong>The scale:</strong> 4K has 8.3 million pixels. At 60 FPS that is about 500 million shader runs a second, before overlap and effects. That is why it needs thousands of cores, and why a GPU ended up so good at AI: both multiply many small vectors by matrices.</p>`,
        `<ol><li><strong>CPU: סינון ושליחה.</strong> מדלג על מה שהמצלמה לא רואה, ואז שולח <em>draw calls</em>: "צייר את ה-mesh הזה עם ה-material הזה".</li>
<li><strong>Vertex shader.</strong> רץ פעם אחת לכל vertex. מכפיל את המיקום במטריצות: אובייקט, אחר כך עולם, אחר כך מצלמה, אחר כך מסך.</li>
<li><strong>Rasterization.</strong> חומרה ייעודית מוצאת אילו פיקסלים כל משולש מכסה.</li>
<li><strong>בדיקת עומק.</strong> ה-depth buffer זוכר את המרחק הקרוב ביותר לכל פיקסל. מה שמאחוריו נזרק, ורצוי לפני שצובעים אותו.</li>
<li><strong>Fragment shader</strong> (נקרא גם pixel shader). רץ פעם אחת לכל פיקסל מכוסה: קורא textures, מחשב אור ומחזיר צבע.</li>
<li><strong>Post-processing.</strong> עבודה על התמונה המוכנה: זוהר, צבעים, החלקת קצוות.</li>
<li><strong>Present.</strong> מעביר את התמונה המוכנה למסך.</li></ol>
<p>זה fragment shader שלם (GLSL) לאור פשוט:</p>
<pre>#version 330 core
in vec3 normal;  in vec2 uv;
uniform sampler2D albedo;  uniform vec3 sunDir;
out vec4 color;

void main() {
  float light = max(dot(normalize(normal), -sunDir), 0.0);   // facing the sun? 1. facing away? 0
  color = vec4(texture(albedo, uv).rgb * (0.1 + light), 1.0);
}</pre>
<p><strong>סדר הגודל:</strong> ב-4K יש 8.3 מיליון פיקסלים. ב-60 FPS אלה בערך 500 מיליון הרצות shader בשנייה, עוד לפני חפיפות ואפקטים. לכן צריך אלפי ליבות, ולכן GPU התגלה כטוב כל כך ל-AI: בשני המקרים מכפילים הרבה וקטורים קטנים במטריצות.</p>`),
      sec("Ray tracing, upscaling and generated frames", "Ray tracing, upscaling ופריימים מיוצרים",
        `<p>Rasterization asks: <em>which pixels does this triangle cover?</em> It is fast, but each object knows nothing about the others, so shadows and reflections need tricks.</p>
<p><strong>Ray tracing</strong> asks the opposite: <em>what does this pixel see?</em> It sends a ray from the camera, finds what it hits, then sends more rays toward lights and reflections. Shadows, mirrors and soft light come out right by nature. It is expensive, so the scene is stored in a tree of boxes (a <strong>BVH</strong>) that finds a hit in a few dozen tests, and modern GPUs have special hardware for it.</p>
<p>Most games mix the two: rasterize the scene, trace a few rays per pixel for light, and clean up the noise.</p>
<p><strong>Upscaling</strong> (DLSS, FSR, XeSS) draws at a low resolution and builds the large picture from several past frames, often with a neural network. Drawing 1440p for a 4K screen is 2.25 times fewer pixels.</p>
<p><strong>Frame generation</strong> adds frames that the game never computed. Motion looks smoother, but the game doesn't react faster: 120 shown frames built from 60 real ones still feel like 60 to your hand.</p>`,
        `<p>בשיטת rasterization שואלים: <em>אילו פיקסלים המשולש הזה מכסה?</em> זה מהיר, אבל כל אובייקט לא יודע כלום על האחרים, ולכן צללים והשתקפויות דורשים טריקים.</p>
<p><strong>Ray tracing</strong> שואל הפוך: <em>מה הפיקסל הזה רואה?</em> שולחים קרן מהמצלמה, מוצאים במה היא פוגעת, ושולחים עוד קרניים אל האורות וההשתקפויות. צללים, מראות ואור רך יוצאים נכון באופן טבעי. זה יקר, ולכן הסצנה נשמרת בעץ של קופסאות (<strong>BVH</strong>) שמוצא פגיעה בכמה עשרות בדיקות, וב-GPU מודרני יש לזה חומרה מיוחדת.</p>
<p>רוב המשחקים משלבים: מציירים את הסצנה ב-rasterization, שולחים כמה קרניים לפיקסל בשביל האור, ומנקים את הרעש.</p>
<p><strong>Upscaling</strong> (DLSS, FSR, XeSS) מצייר ברזולוציה נמוכה ובונה את התמונה הגדולה מכמה פריימים קודמים, לרוב עם רשת נוירונים. ציור ב-1440p למסך 4K הוא פי 2.25 פחות פיקסלים.</p>
<p><strong>Frame generation</strong> מוסיף פריימים שהמשחק לא חישב. התנועה נראית חלקה יותר, אבל המשחק לא מגיב מהר יותר: 120 פריימים על המסך שנבנו מ-60 אמיתיים עדיין מרגישים ליד כמו 60.</p>`),
      sec("Slow frames: is it the CPU or the GPU?", "פריימים איטיים: ה-CPU או ה-GPU?",
        `<p>The CPU prepares the next frame while the GPU draws the current one. The slower of the two sets the FPS.</p>
<p><strong>The one-minute test: lower the resolution.</strong> If the FPS jumps, the GPU was the limit (fewer pixels to color). If nothing changes, it is the CPU.</p>
<table><tr><th>Limit</th><th>Common causes</th><th>Fixes</th></tr>
<tr><td><strong>CPU</strong></td><td>Thousands of draw calls, heavy scripts, physics, garbage collection</td><td>Batching and instancing, fewer objects, object pools</td></tr>
<tr><td><strong>GPU, pixels</strong></td><td>Resolution, long shaders, layers of smoke and glass (<em>overdraw</em>)</td><td>Upscaling, simpler shaders, less transparency</td></tr>
<tr><td><strong>GPU, triangles</strong></td><td>Detailed models far away</td><td>LOD: simpler versions at a distance. Unreal's Nanite does it automatically</td></tr>
<tr><td><strong>VRAM</strong></td><td>Too many large textures</td><td>Compressed formats, streaming, lower texture quality</td></tr></table>
<p><strong>Instancing</strong> is the best trick to know: 10,000 trees in one draw call, "this mesh, at these 10,000 positions", instead of 10,000 calls.</p>
<p><strong>Tearing and VSync.</strong> If the image is swapped in the middle of a screen refresh, you see two halves of different frames. VSync waits for the refresh, at the cost of some delay. Variable refresh rate (G-Sync, FreeSync) makes the monitor wait for the GPU instead.</p>
<blockquote>⚠️ Production tip: measure in milliseconds, not FPS. From 30 to 40 FPS you gain 8.3 ms per frame. From 130 to 140 you gain 0.5 ms. Both are "+10 FPS".</blockquote>`,
        `<p>ה-CPU מכין את הפריים הבא בזמן שה-GPU מצייר את הפריים הנוכחי. האיטי מביניהם קובע את ה-FPS.</p>
<p><strong>בדיקה של דקה: הורד את הרזולוציה.</strong> אם ה-FPS קופץ, ה-GPU היה המגבלה (יש פחות פיקסלים לצבוע). אם שום דבר לא משתנה, זה ה-CPU.</p>
<table><tr><th>המגבלה</th><th>סיבות נפוצות</th><th>פתרונות</th></tr>
<tr><td><strong>CPU</strong></td><td>אלפי draw calls, סקריפטים כבדים, פיזיקה, garbage collection</td><td>batching ו-instancing, פחות אובייקטים, object pools</td></tr>
<tr><td><strong>GPU, פיקסלים</strong></td><td>רזולוציה, shaders ארוכים, שכבות של עשן וזכוכית (<em>overdraw</em>)</td><td>upscaling, פחות שקיפות, shaders פשוטים יותר</td></tr>
<tr><td><strong>GPU, משולשים</strong></td><td>מודלים מפורטים שנמצאים רחוק</td><td>LOD: גרסאות פשוטות למרחק. הטכנולוגיה Nanite של Unreal עושה את זה לבד</td></tr>
<tr><td><strong>VRAM</strong></td><td>יותר מדי textures גדולים</td><td>פורמטים דחוסים, streaming, איכות texture נמוכה יותר</td></tr></table>
<p><strong>Instancing</strong> הוא הטריק שהכי כדאי להכיר: 10,000 עצים ב-draw call אחד, "ה-mesh הזה, ב-10,000 המיקומים האלה", במקום 10,000 קריאות.</p>
<p><strong>Tearing ו-VSync.</strong> אם התמונה מתחלפת באמצע רענון של המסך, רואים שני חצאים של פריימים שונים. VSync מחכה לרענון, במחיר של קצת עיכוב. קצב רענון משתנה (G-Sync, FreeSync) גורם למסך לחכות ל-GPU.</p>
<blockquote>⚠️ טיפ לפרודקשן: מדוד ב-ms ולא ב-FPS. מ-30 ל-40 FPS מרוויחים 8.3 ms לפריים. מ-130 ל-140 מרוויחים 0.5 ms. בשני המקרים זה "עוד 10 FPS".</blockquote>`)
    ],
    handsOn: [
      run("chrome://gpu", "Open it in Chrome: is WebGL / WebGPU hardware accelerated on this machine?", "פתח ב-Chrome: האם WebGL ו-WebGPU מקבלים האצת חומרה במחשב הזה?"),
      run("const g=document.createElement('canvas').getContext('webgl2');const e=g.getExtension('WEBGL_debug_renderer_info');console.log(g.getParameter(e?e.UNMASKED_RENDERER_WEBGL:g.RENDERER),g.getParameter(g.MAX_TEXTURE_SIZE))", "Browser console: which GPU draws this page, and the largest texture it accepts. 'SwiftShader' means the CPU is doing it.", "ב-console של הדפדפן: איזה GPU מצייר את העמוד, ומה ה-texture הגדול ביותר שהוא מקבל. אם כתוב SwiftShader, ה-CPU עושה את העבודה."),
      run("vulkaninfo --summary", "Linux or Windows with the Vulkan tools: GPUs, driver and API version.", "ב-Linux או Windows עם כלי Vulkan: כרטיסי ה-GPU, ה-driver וגרסת ה-API."),
      run("nvidia-smi dmon -s um", "Run it next to a 3D app and change the resolution. Watch utilization and VRAM move.", "הרץ ליד אפליקציית תלת-ממד ושנה רזולוציה. ראה איך הניצולת וה-VRAM זזים.")
    ],
    mnemonic: t("\"Place, Cover, Compare, Color\": vertex, raster, depth, fragment.", "\"למקם, לכסות, להשוות, לצבוע\": vertex, raster, depth, fragment."),
    pitfalls: [
      t("Buying a faster GPU when the game is CPU-limited. Do the resolution test first.", "לקנות GPU מהיר יותר כשהמשחק מוגבל ב-CPU. עשה קודם את בדיקת הרזולוציה."),
      t("Running 3D in a VM or container with no GPU. It falls back to software rendering on the CPU, tens of times slower, and often with no error.", "להריץ תלת-ממד ב-VM או ב-container בלי GPU. הוא עובר לציור בתוכנה על ה-CPU, איטי פי עשרות, ולרוב בלי שגיאה."),
      t("Judging smoothness by generated frames. The counter shows 120, and the controls respond like 60.", "לשפוט חלקות לפי פריימים מיוצרים. המונה מראה 120, והשליטה מגיבה כמו ב-60.")
    ],
    interview: [
      qa("What is a shader?", "מה זה shader?",
        "A small program that the GPU runs in parallel, once per vertex, per pixel or per compute item. Each run works on its own data and can't see its neighbors, and that independence is what lets thousands run together.",
        "תוכנית קטנה שה-GPU מריץ במקביל, פעם אחת לכל vertex, לכל פיקסל או לכל פריט חישוב. כל הרצה עובדת על הנתונים שלה ולא רואה את השכנות, והעצמאות הזו מאפשרת לאלפים לרוץ יחד."),
      qa("The scene has 5,000 identical crates and the CPU is the limit. What do you do?", "בסצנה יש 5,000 ארגזים זהים וה-CPU הוא המגבלה. מה תעשה?",
        "Use instancing: one mesh, one material, a buffer of 5,000 transforms and a single draw call. Then cull the groups outside the camera's view. The GPU draws the same triangles, and the CPU no longer repeats setup 5,000 times.",
        "עושים instancing עם mesh אחד, material אחד, buffer של 5,000 מיקומים ו-draw call יחיד. אחר כך מסננים קבוצות שמחוץ לשדה הראייה. ה-GPU מצייר את אותם משולשים, וה-CPU כבר לא חוזר על ההכנה 5,000 פעמים.")
    ],
    quiz: [
      q("You halve the resolution and the FPS stays the same. What limits the game?", "הורדת את הרזולוציה לחצי וה-FPS לא השתנה. מה מגביל את המשחק?",
        [["The GPU", "ה-GPU"], ["The CPU", "ה-CPU"], ["The monitor cable", "כבל המסך"], ["The SSD", "ה-SSD"]], 1,
        "Fewer pixels make the GPU's work lighter. If nothing improves, the GPU was already waiting for the CPU. (Check that VSync isn't capping the FPS.)", "פחות פיקסלים מקלים על ה-GPU. אם שום דבר לא השתפר, ה-GPU כבר חיכה ל-CPU. (ודא ש-VSync לא מגביל את ה-FPS.)"),
      q("What does the depth buffer do?", "מה עושה ה-depth buffer?",
        [["Stores textures", "שומר textures"], ["Keeps the distance of the nearest surface for each pixel", "שומר לכל פיקסל את המרחק של המשטח הקרוב ביותר"], ["Counts triangles", "סופר משולשים"], ["Sorts draw calls", "ממיין draw calls"]], 1,
        "A new fragment is kept only if it is nearer than what is already stored.", "פיקסל חדש נשמר רק אם הוא קרוב יותר ממה שכבר שמור."),
      q("What is the main idea of ray tracing?", "מה הרעיון המרכזי של ray tracing?",
        [["Follow rays from the camera to see what each pixel sees", "לעקוב אחרי קרניים מהמצלמה כדי לדעת מה כל פיקסל רואה"], ["Draw triangles in order of distance", "לצייר משולשים לפי מרחק"], ["Compress textures with light", "לדחוס textures בעזרת אור"], ["Send frames over fiber", "לשלוח פריימים בסיב אופטי"]], 0,
        "It starts from the pixel. Rasterization starts from the triangle.", "הוא מתחיל מהפיקסל. ב-rasterization מתחילים מהמשולש."),
      q("A 4K screen has 8.3 million pixels. If each is shaded once per frame at 60 FPS, how many shader runs per second is that?", "ב-4K יש 8.3 מיליון פיקסלים. אם צובעים כל אחד פעם אחת בפריים, ב-60 FPS, כמה הרצות shader יש בשנייה?",
        [["About 8 million", "בערך 8 מיליון"], ["About 60 million", "בערך 60 מיליון"], ["About 500 million", "בערך 500 מיליון"], ["About 50 billion", "בערך 50 מיליארד"]], 2,
        "8.3 million × 60 ≈ 500 million.", "8.3 מיליון כפול 60 הם בערך 500 מיליון.")
    ],
    related: ["game-engine-3d", "hw-cpu-gpu-ram", "hw-usb-video-cables", "ai-gpu-clusters"]
  });

  INFRA.visuals["gpu-frame-rendering"] = [{
    kind: "scene", h: 300, after: 2,
    t: t("One triangle becomes pixels", "משולש אחד הופך לפיקסלים"),
    nodes: {
      c: [80, 80, "CPU", "-", { w: 130 }],
      v: [270, 80, "Vertex shader", "-", { w: 150 }],
      r: [460, 80, "Rasterizer", "-", { w: 150 }],
      d: [640, 80, "Depth test", "-", { w: 130 }],
      f: [460, 230, "Fragment shader", "-", { w: 180 }],
      s: [180, 230, t("Screen image", "תמונת המסך"), "-", { w: 170 }]
    },
    links: [["c", "v"], ["v", "r"], ["r", "d"], ["d", "f"], ["f", "s"]],
    steps: [
      { go: "c>v", say: t("The CPU sends one draw call: this mesh, with this material.", "ה-CPU שולח draw call אחד: ה-mesh הזה, עם ה-material הזה."), set: { c: "1 draw call" }, pkt: "vkCmdDrawIndexed(cmd, 3, 1, 0, 0, 0)" },
      { go: "v>r", say: t("The vertex shader runs 3 times, once per corner, and gives each corner a place on the screen.", "ה-vertex shader רץ 3 פעמים, פעם לכל פינה, ונותן לכל פינה מקום על המסך."), set: { v: "3 runs" } },
      { go: "r>d", say: t("The rasterizer finds that the triangle covers 2,000 pixels.", "ה-rasterizer מוצא שהמשולש מכסה 2,000 פיקסלים."), set: { r: "2,000 px" } },
      { go: "r>d", drop: true, say: t("For 800 of them, a wall drawn earlier is nearer. They are dropped before any color is computed.", "ב-800 מהם יש קיר שצויר קודם ונמצא קרוב יותר. הם נזרקים לפני שמחשבים צבע."), set: { d: "1,200 pass" } },
      { go: "d>f>s", hot: ["f"], say: t("The fragment shader runs 1,200 times in parallel. 3 vertex runs, 1,200 pixel runs: this is why resolution is so expensive.", "ה-fragment shader רץ 1,200 פעמים במקביל. 3 הרצות לפינות, 1,200 הרצות לפיקסלים: לכן רזולוציה כל כך יקרה."), set: { f: "1,200 runs", s: t("triangle drawn", "המשולש צויר") } }
    ]
  }];

  /* ================================================================ 3. Multiplayer servers */
  INFRA.lessons.push({
    id: "game-multiplayer-servers", track: "foundations", order: 78, icon: "🕹", level: 3, minutes: 10,
    title: t("Multiplayer Game Servers: Ticks, Prediction and Running Them on Kubernetes", "שרתי משחק מרובי משתתפים: ticks, prediction והרצה על Kubernetes"),
    tldr: t("In a fast multiplayer game one server owns the truth and updates the world 20 to 128 times a second over UDP. Clients hide the network delay by guessing ahead. Each server process holds a live match in memory, so you can't treat it like a stateless web Pod.",
      "במשחק רשת מהיר, שרת אחד מחזיק את האמת ומעדכן את העולם 20 עד 128 פעמים בשנייה מעל UDP. הלקוחות מסתירים את העיכוב ברשת בעזרת ניחוש קדימה. כל תהליך שרת מחזיק בזיכרון משחק חי, ולכן אי אפשר להתייחס אליו כמו ל-Pod של web בלי state."),
    analogy: t("A referee on the phone with ten players. Each player says what they want to do. Only the referee decides what happened, and tells everyone many times a second. Because the line has a delay, each player starts moving at once and corrects if the referee disagrees. You can't replace the referee in the middle of a match: the score is in their head.",
      "שופט בשיחת טלפון עם עשרה שחקנים. כל שחקן אומר מה הוא רוצה לעשות. רק השופט מחליט מה קרה, ומודיע לכולם הרבה פעמים בשנייה. בגלל העיכוב בקו, כל שחקן מתחיל לזוז מיד ומתקן אם השופט לא מסכים. אי אפשר להחליף שופט באמצע משחק: התוצאה נמצאת אצלו בראש."),
    sections: [
      sec("Who decides: the authoritative server", "מי מחליט: השרת הסמכותי",
        `<p>If every client reported its own position, cheating would be trivial. So clients send <strong>inputs</strong> ("forward is pressed"), and the server runs the same simulation and sends back the <strong>state</strong>.</p>
<pre>client -&gt; server   60x a second : { seq: 4711, keys: W, aim: 93.2 }
server             each tick    : check, simulate, record
server -&gt; clients  each tick    : { tick: 88012, lastSeq: 4711, players: [...] }</pre>
<table><tr><th>Model</th><th>Who runs the world</th><th>Fits</th></tr>
<tr><td><strong>Dedicated server</strong></td><td>A machine you pay for</td><td>Competitive shooters, fair and hard to cheat</td></tr>
<tr><td><strong>Listen server</strong></td><td>One of the players</td><td>Co-op with friends. If the host leaves, the game ends or moves</td></tr>
<tr><td><strong>Lockstep / rollback</strong></td><td>Every player runs the same simulation, only inputs travel</td><td>Strategy and fighting games</td></tr>
<tr><td><strong>Plain requests</strong></td><td>A normal backend and a database</td><td>Turn-based and idle games</td></tr></table>
<p><strong>Tick rate</strong> is how often the server moves the world. At 64 ticks it has 15.6 ms per tick, the same kind of budget as a frame. Slow games are fine with 10 to 20.</p>`,
        `<p>אם כל לקוח היה מדווח על המיקום של עצמו, היה קל מאוד לרמות. לכן הלקוחות שולחים <strong>קלט</strong> ("קדימה לחוץ"), והשרת מריץ את אותה סימולציה ומחזיר את <strong>המצב</strong>.</p>
<pre>client -&gt; server   60x a second : { seq: 4711, keys: W, aim: 93.2 }
server             each tick    : check, simulate, record
server -&gt; clients  each tick    : { tick: 88012, lastSeq: 4711, players: [...] }</pre>
<table><tr><th>מודל</th><th>מי מריץ את העולם</th><th>מתאים ל</th></tr>
<tr><td><strong>Dedicated server</strong></td><td>מכונה שאתה משלם עליה</td><td>משחקי ירי תחרותיים, הוגן וקשה לרמות</td></tr>
<tr><td><strong>Listen server</strong></td><td>אחד השחקנים</td><td>משחק משותף עם חברים. אם המארח יוצא, המשחק נגמר או עובר</td></tr>
<tr><td><strong>Lockstep / rollback</strong></td><td>כל שחקן מריץ את אותה סימולציה, ורק הקלט עובר ברשת</td><td>משחקי אסטרטגיה ומשחקי מכות</td></tr>
<tr><td><strong>בקשות רגילות</strong></td><td>שירות backend רגיל ומסד נתונים</td><td>משחקי תורות ומשחקי idle</td></tr></table>
<p><strong>Tick rate</strong> הוא מספר הפעמים בשנייה שהשרת מקדם את העולם. ב-64 ticks יש לו 15.6 ms לכל tick, אותו סוג תקציב כמו של פריים. למשחקים איטיים מספיקים 10 עד 20.</p>`),
      sec("Hiding the delay", "להסתיר את העיכוב",
        `<p>With a 60 ms round trip, waiting for the server would make every key press feel heavy. Three tricks solve it:</p>
<ol><li><strong>Client prediction.</strong> Your own character moves at once. When the server's answer arrives, the client compares, and if it was wrong it goes back to the server's state and replays the newer inputs (<em>reconciliation</em>). Usually you see nothing. When the server disagrees a lot, you "rubber-band".</li>
<li><strong>Interpolation.</strong> Other players are shown slightly in the past, for example 50 to 100 ms, moving smoothly between two known states. So one lost packet is invisible.</li>
<li><strong>Lag compensation.</strong> When you shoot, the server rewinds the world to what you saw at that moment and checks the hit there. The cost: sometimes you are hit just after you stepped behind a wall.</li></ol>
<p><strong>Why UDP?</strong> With TCP, one lost packet holds back everything after it. In a game, an old position is worthless, because the next one is already here. So state goes over UDP with sequence numbers, and only important events (chat, score) get their own retries. In the browser the options are WebRTC data channels and WebTransport. WebSocket runs over TCP, and is good enough for slower games.</p>`,
        `<p>עם round trip של 60 ms, המתנה לשרת הייתה גורמת לכל לחיצה להרגיש כבדה. שלושה טריקים פותרים את זה:</p>
<ol><li><strong>Client prediction.</strong> הדמות שלך זזה מיד. כשמגיעה תשובה מהשרת, הלקוח משווה, ואם טעה הוא חוזר למצב של השרת ומריץ שוב את הקלט החדש יותר (<em>reconciliation</em>). לרוב לא רואים כלום. כשהפער גדול, הדמות קופצת אחורה, וזה נקרא rubber-banding.</li>
<li><strong>Interpolation.</strong> שחקנים אחרים מוצגים קצת בעבר, למשל 50 עד 100 ms, בתנועה חלקה בין שני מצבים ידועים. כך חבילה אחת שאבדה לא נראית.</li>
<li><strong>Lag compensation.</strong> כשאתה יורה, השרת מחזיר את העולם לאחור למה שראית באותו רגע ובודק שם את הפגיעה. המחיר: לפעמים פוגעים בך רגע אחרי שנכנסת מאחורי קיר.</li></ol>
<p><strong>למה UDP?</strong> ב-TCP, חבילה אחת שאבדה מעכבת את כל מה שאחריה. במשחק, מיקום ישן לא שווה כלום, כי הבא כבר כאן. לכן המצב עובר ב-UDP עם מספרים סידוריים, ורק אירועים חשובים (צ'אט, ניקוד) מקבלים ניסיונות חוזרים. בדפדפן האפשרויות הן WebRTC data channels ו-WebTransport. פרוטוקול WebSocket עובד מעל TCP, והוא מספיק טוב למשחקים איטיים יותר.</p>`),
      sec("Running the servers: Agones", "להריץ את השרתים: Agones",
        `<p>A match is a process that lives 10 to 40 minutes, holds its state in memory, and needs its own UDP address. A normal Deployment is wrong for it: a rollout or a scale-down would kill games in the middle, and a load balancer would send a player to the wrong match.</p>
<p><strong>Agones</strong> is an open source project that teaches Kubernetes about game servers:</p>
<pre>apiVersion: agones.dev/v1
kind: Fleet
metadata: { name: arena }
spec:
  replicas: 20                       # warm servers, waiting for players
  template:
    spec:
      ports:
      - name: game
        containerPort: 7777
        protocol: UDP                # portPolicy Dynamic: each gets a free port on its node
      template:
        spec:
          containers:
          - name: arena
            image: registry.example.com/arena:2.8
            resources: { requests: { cpu: 500m, memory: 512Mi } }</pre>
<ol><li>The matchmaker finds 10 players and creates a <code>GameServerAllocation</code>.</li>
<li>Agones marks one Ready server as <strong>Allocated</strong> and returns <code>node-ip:port</code>. Scale-downs and updates leave allocated servers alone.</li>
<li>Players connect <strong>directly</strong> to the node. No load balancer on the way.</li>
<li>When the match ends, the process calls <code>Shutdown()</code> in the SDK and a fresh server takes its place.</li></ol>
<blockquote>⚠️ Production tip: Agones protects servers from itself, not from your cluster autoscaler, node upgrades or spot interruptions. Use a separate node pool, let nodes empty before you upgrade them, and keep the maximum match length in mind.</blockquote>`,
        `<p>משחק הוא תהליך שחי 10 עד 40 דקות, מחזיק את המצב בזיכרון וצריך כתובת UDP משלו. Deployment רגיל לא מתאים: rollout או scale-down היו הורגים משחקים באמצע, ו-load balancer היה שולח שחקן למשחק הלא נכון.</p>
<p><strong>Agones</strong> הוא פרויקט קוד פתוח שמלמד את Kubernetes מה זה שרת משחק:</p>
<pre>apiVersion: agones.dev/v1
kind: Fleet
metadata: { name: arena }
spec:
  replicas: 20                       # warm servers, waiting for players
  template:
    spec:
      ports:
      - name: game
        containerPort: 7777
        protocol: UDP                # portPolicy Dynamic: each gets a free port on its node
      template:
        spec:
          containers:
          - name: arena
            image: registry.example.com/arena:2.8
            resources: { requests: { cpu: 500m, memory: 512Mi } }</pre>
<ol><li>ה-matchmaker מוצא 10 שחקנים ויוצר <code>GameServerAllocation</code>.</li>
<li>Agones מסמן שרת אחד במצב Ready כ-<strong>Allocated</strong> ומחזיר <code>node-ip:port</code>. פעולות scale-down ועדכונים לא נוגעים בשרתים שהוקצו.</li>
<li>השחקנים מתחברים <strong>ישירות</strong> ל-node. אין load balancer בדרך.</li>
<li>כשהמשחק נגמר, התהליך קורא ל-<code>Shutdown()</code> ב-SDK ושרת חדש תופס את מקומו.</li></ol>
<blockquote>⚠️ טיפ לפרודקשן: Agones מגן על השרתים מפני עצמו, ולא מפני ה-cluster autoscaler, שדרוגי nodes או הפסקות של spot. השתמש ב-node pool נפרד, תן ל-nodes להתרוקן לפני שדרוג, וקח בחשבון את אורך המשחק המקסימלי.</blockquote>`),
      sec("The numbers: CPU, bandwidth, regions", "המספרים: CPU, רוחב פס, regions",
        `<p>A 10-player match, 60 updates a second, about 200 bytes per update after compression:</p>
<pre>out per player : 60 x 200 B            = 12 KB/s
out per match  : 12 KB/s x 10          = 120 KB/s  (~1 Mbps)
1,000 matches  : 120 MB/s              = ~1 Gbps

per match-hour : 120 KB/s x 3600       = 0.43 GB
at $0.09 a GB  : ~$0.04 for traffic
at 0.5 vCPU, $0.04 per vCPU-hour       = ~$0.02 for compute</pre>
<p><strong>Traffic costs more than compute</strong> here, which surprises people who come from web services. That is why game companies mix clouds with bare metal providers that include bandwidth.</p>
<ul><li><strong>Send less.</strong> Send only what changed (delta), and only what the player can see (interest management). The second also stops wall hacks. With 100 players it is a must, because "everyone about everyone" grows with the square of the player count.</li>
<li><strong>Place servers near people.</strong> Physics sets the floor: about 5 ms each way per 1,000 km of fiber. Measure each player's ping to several regions and match inside a region.</li>
<li><strong>Keep warm servers.</strong> Loading a map can take 30 seconds, so scale on "how many Ready servers are left", not on CPU.</li>
<li><strong>Expect attacks.</strong> Game servers are a favorite target of UDP floods. Use provider protection, and hide server addresses until a match starts.</li></ul>
<p><strong>What to watch:</strong> tick duration at p99 (a tick over budget is lag for everyone), Ready servers left, packet loss and ping per region, and matches that ended badly.</p>`,
        `<p>משחק של 10 שחקנים, 60 עדכונים בשנייה, בערך 200 bytes לעדכון אחרי דחיסה:</p>
<pre>out per player : 60 x 200 B            = 12 KB/s
out per match  : 12 KB/s x 10          = 120 KB/s  (~1 Mbps)
1,000 matches  : 120 MB/s              = ~1 Gbps

per match-hour : 120 KB/s x 3600       = 0.43 GB
at $0.09 a GB  : ~$0.04 for traffic
at 0.5 vCPU, $0.04 per vCPU-hour       = ~$0.02 for compute</pre>
<p><strong>התעבורה עולה כאן יותר מה-compute</strong>, וזה מפתיע את מי שמגיע משירותי web. לכן חברות משחקים משלבות ענן עם ספקי bare metal שכוללים רוחב פס במחיר.</p>
<ul><li><strong>לשלוח פחות.</strong> שולחים רק מה שהשתנה (delta), ורק מה שהשחקן יכול לראות (interest management). זה גם מונע רמאויות שמראות שחקנים מעבר לקיר. עם 100 שחקנים זה חובה, כי "כולם על כולם" גדל לפי ריבוע מספר השחקנים.</li>
<li><strong>למקם שרתים ליד האנשים.</strong> הפיזיקה קובעת את הרצפה: בערך 5 ms לכל כיוון על כל 1,000 ק"מ של סיב. מודדים את ה-ping של כל שחקן לכמה regions ומשבצים בתוך region אחד.</li>
<li><strong>להחזיק שרתים חמים.</strong> טעינת מפה יכולה לקחת 30 שניות, ולכן עושים scaling לפי "כמה שרתי Ready נשארו" ולא לפי CPU.</li>
<li><strong>לצפות להתקפות.</strong> שרתי משחק הם יעד אהוב להצפות UDP. משתמשים בהגנה של הספק, ומסתירים את כתובות השרתים עד שמתחיל משחק.</li></ul>
<p><strong>אחרי מה לעקוב:</strong> משך tick ב-p99 (tick שחורג מהתקציב הוא lag לכולם), כמה שרתי Ready נשארו, אובדן חבילות ו-ping לכל region, ומשחקים שהסתיימו בצורה לא תקינה.</p>`)
    ],
    diagram: `players --HTTPS--> matchmaker --allocate--> Agones (Kubernetes)
   |                    |                        |
   |<---- ip:port ------+                        v
   |                                   node: [match A :7301] [match B :7588]
   +--------------- UDP, 60x/s ----------------->^`,
    handsOn: [
      run("helm repo add agones https://agones.dev/chart/stable && helm install agones agones/agones -n agones-system --create-namespace", "Install Agones on a test cluster (kind or minikube is enough).", "מתקין את Agones על cluster לבדיקות (מספיק kind או minikube)."),
      run("kubectl get gameservers -o wide", "Each game server with its state, address and port. Watch one move from Ready to Allocated.", "כל שרת משחק עם המצב, הכתובת והשקע שלו. ראה אחד עובר מ-Ready ל-Allocated."),
      run("sudo tc qdisc add dev eth0 root netem delay 60ms 10ms loss 2%   # undo: sudo tc qdisc del dev eth0 root", "Linux: simulate a bad network on a test machine. Then play, and see whether prediction hides it.", "ב-Linux: מדמה רשת גרועה במכונת בדיקה. אחר כך שחק, ובדוק אם ה-prediction מסתיר אותה.")
    ],
    mnemonic: t("\"Server decides, client guesses, UDP forgets.\"", "\"השרת מחליט, הלקוח מנחש, UDP שוכח.\""),
    pitfalls: [
      t("Trusting the client: 'I hit him' or 'I have 999 gold'. Send inputs and let the server decide.", "לסמוך על הלקוח: 'פגעתי בו' או 'יש לי 999 זהב'. שולחים קלט, והשרת מחליט."),
      t("Scaling game servers by CPU with a normal HPA. It kills live matches on the way down, and notices a wave of players too late on the way up.", "לעשות scaling לשרתי משחק לפי CPU עם HPA רגיל. בירידה הוא הורג משחקים חיים, ובעלייה הוא מבחין בגל שחקנים מאוחר מדי."),
      t("Testing only on a local network. At 1 ms everything works. Add 60 to 150 ms and 2% loss from the first week.", "לבדוק רק ברשת מקומית. ב-1 ms הכול עובד. הוסף 60 עד 150 ms ו-2% אובדן חבילות מהשבוע הראשון.")
    ],
    interview: [
      qa("How do you deploy a new server version without stopping matches?", "איך עושים deploy לגרסת שרת חדשה בלי לעצור משחקים?",
        "Running matches finish on the old version. A Fleet update replaces only Ready servers, and new matches go to the new ones. Since clients update at different times, the matchmaker groups players by protocol version and both versions run side by side. Roll back by allocating from the old fleet.",
        "משחקים פעילים מסתיימים בגרסה הישנה. עדכון של Fleet מחליף רק שרתים במצב Ready, ומשחקים חדשים הולכים לגרסה החדשה. הלקוחות מתעדכנים בזמנים שונים, ולכן ה-matchmaker מקבץ שחקנים לפי גרסת פרוטוקול, ושתי הגרסאות רצות במקביל. ב-rollback מקצים שוב מה-Fleet הישן."),
      qa("Players in one region complain about lag and ping looks normal. What do you check?", "שחקנים ב-region אחד מתלוננים על lag, וה-ping נראה תקין. מה תבדוק?",
        "Tick duration on those servers. If p99 is over budget, the server is late even with a perfect network: noisy neighbors on the node, CPU throttling from a low limit, or a garbage collection pause. Then check packet loss and jitter, which an average ping hides.",
        "את משך ה-tick בשרתים האלה. אם ה-p99 חורג מהתקציב, השרת מאחר גם עם רשת מושלמת: שכנים רועשים על ה-node, האטה של ה-CPU בגלל limit נמוך, או עצירה של garbage collection. אחר כך בודקים אובדן חבילות ו-jitter, שממוצע ה-ping מסתיר.")
    ],
    quiz: [
      q("Why do clients send inputs and not positions?", "למה הלקוחות שולחים קלט ולא מיקומים?",
        [["Inputs are encrypted", "הקלט מוצפן"], ["So that the server can decide what is legal", "כדי שהשרת יחליט מה חוקי"], ["UDP can't carry positions", "UDP לא יכול להעביר מיקומים"], ["To use more bandwidth", "כדי להשתמש ביותר רוחב פס"]], 1,
        "A client that reports its own position can teleport. The server simulates and stays the only source of truth.", "לקוח שמדווח על המיקום של עצמו יכול לעשות טלפורט. השרת מריץ את הסימולציה ונשאר מקור האמת היחיד."),
      q("Why is a normal Deployment with an HPA a bad fit for match servers?", "למה Deployment רגיל עם HPA לא מתאים לשרתי משחק?",
        [["Kubernetes doesn't support UDP", "Kubernetes לא תומך ב-UDP"], ["Containers are too slow", "containers איטיים מדי"], ["Scale-down and rollouts can kill a Pod with a live match in memory", "scale-down ו-rollouts יכולים להרוג Pod עם משחק חי בזיכרון"], ["HPA works only with GPUs", "HPA עובד רק עם GPU"]], 2,
        "Every Pod looks replaceable to a Deployment. Agones adds the state Allocated, which is not touched.", "מבחינת Deployment כל Pod ניתן להחלפה. Agones מוסיף מצב Allocated, שלא נוגעים בו."),
      q("What does client prediction do?", "מה עושה client prediction?",
        [["Applies your input at once and corrects when the server answers", "מפעיל את הקלט שלך מיד ומתקן כשהשרת עונה"], ["Predicts who will win", "מנבא מי ינצח"], ["Compresses packets", "דוחס חבילות"], ["Chooses the nearest region", "בוחר את ה-region הקרוב"]], 0,
        "It hides the round trip for your own character.", "הוא מסתיר את ה-round trip עבור הדמות שלך."),
      q("A 64-tick server has a p99 tick duration of 22 ms. What do players feel?", "בשרת של 64 ticks, משך ה-tick ב-p99 הוא 22 ms. מה השחקנים מרגישים?",
        [["Nothing, 22 ms is fast", "כלום, 22 ms זה מהיר"], ["Lag for everyone in the match, at the moments when ticks run late", "lag לכל מי שבמשחק, ברגעים שבהם ה-ticks מאחרים"], ["Lag only for players with high ping", "lag רק לשחקנים עם ping גבוה"], ["Lower graphics quality", "איכות גרפיקה נמוכה יותר"]], 1,
        "The budget is 1000 ÷ 64 = 15.6 ms. A late tick delays the whole world.", "התקציב הוא 1000 חלקי 64, כלומר 15.6 ms. כל tick שמאחר מעכב את כל העולם.")
    ],
    related: ["game-engine-3d", "net-tcp-vs-udp", "pr-realtime-protocols", "k8s-autoscaling", "k8s-node-pools"]
  });

  INFRA.visuals["game-multiplayer-servers"] = [{
    kind: "scene", h: 300, after: 2,
    t: t("Prediction, agreement and correction", "ניחוש, הסכמה ותיקון"),
    nodes: {
      a: [120, 150, t("Your client", "הלקוח שלך"), "x = 10", { w: 180 }],
      s: [370, 150, t("Server", "שרת"), "A: x = 10", { w: 180 }],
      b: [610, 150, t("Other player", "שחקן אחר"), t("sees A at 10", "רואה את A ב-10"), { w: 180 }]
    },
    links: [["a", "s"], ["s", "b"]],
    steps: [
      { go: "a>s", say: t("You press forward. Your character moves to 11 at once, before the server knows.", "אתה לוחץ קדימה. הדמות שלך זזה מיד ל-11, לפני שהשרת יודע."), pkt: "{ seq: 1, keys: W }", set: { a: t("x = 11 (guess)", "x = 11 (ניחוש)") } },
      { go: ["s>a", "s>b"], say: t("The server agrees and tells both. On your screen nothing changes. The other player sees the move a little later.", "השרת מסכים ומעדכן את שניכם. אצלך שום דבר לא משתנה. השחקן האחר רואה את התנועה קצת אחר כך."), pkt: "{ tick: 500, lastSeq: 1, A: 11 }", set: { a: "x = 11", s: "A: x = 11", b: t("sees A at 11", "רואה את A ב-11") } },
      { go: "a>s", say: t("You press forward again and guess 12. The server knows something you don't: a door has just closed.", "אתה לוחץ שוב קדימה ומנחש 12. השרת יודע משהו שאתה לא: דלת נסגרה עכשיו."), pkt: "{ seq: 2, keys: W }", set: { a: t("x = 12 (guess)", "x = 12 (ניחוש)"), s: t("A: 11, door shut", "A: 11, הדלת סגורה") } },
      { go: "s>a", hot: ["a"], say: t("The server says 11. Your client goes back to 11. If the gap is large, you see a jump: rubber-banding.", "השרת אומר 11. הלקוח שלך חוזר ל-11. אם הפער גדול רואים קפיצה, וזה ה-rubber-banding."), pkt: "{ tick: 501, lastSeq: 2, A: 11 }", set: { a: "x = 11" } },
      { go: "s>b", drop: true, say: t("This update to the other player is lost. Nobody sends it again: the next tick is 16 ms away, and interpolation hides the hole.", "העדכון הזה לשחקן האחר אבד. אף אחד לא שולח אותו שוב: ה-tick הבא מגיע בעוד 16 ms, וה-interpolation מסתיר את החור."), pkt: "{ tick: 502, ... }" }
    ]
  }];

  /* ================================================================ Glossary */
  const G = (term, lesson, aliases, en, he) => INFRA.glossary.push({ term, track: "foundations", lesson, aliases, def: t(en, he) });
  G("Game engine", "game-engine-3d", ["game engines", "מנוע משחק", "מנועי משחק"], "Software that runs the game loop and supplies rendering, physics, animation, sound and tools, such as Unity, Unreal and Godot.", "תוכנה שמריצה את לולאת המשחק ומספקת ציור, פיזיקה, אנימציה, סאונד וכלים, למשל Unity, Unreal ו-Godot.");
  G("Delta time", "game-engine-3d", [], "The time since the previous frame. Multiplying movement by it keeps the game speed equal on every machine.", "הזמן שעבר מהפריים הקודם. הכפלה של התנועה בו שומרת על אותה מהירות משחק בכל מחשב.");
  G("ECS (game engines)", "game-engine-3d", ["Entity Component System"], "A way to store game data in arrays by type of component, so that systems run over it with few cache misses.", "דרך לשמור נתוני משחק במערכים לפי סוג רכיב, כך שמערכות עוברות עליהם עם מעט cache misses.");
  G("Shader", "gpu-frame-rendering", ["shaders"], "A small program that the GPU runs in parallel, for example once per vertex or per pixel.", "תוכנית קטנה שה-GPU מריץ במקביל, למשל פעם אחת לכל vertex או לכל פיקסל.");
  G("Rasterization", "gpu-frame-rendering", ["rasterizer"], "Finding which screen pixels each triangle covers.", "מציאת הפיקסלים במסך שכל משולש מכסה.");
  G("Ray tracing", "gpu-frame-rendering", [], "Drawing by following rays from the camera into the scene. Gives natural shadows and reflections, at a high cost.", "ציור בעזרת קרניים שיוצאות מהמצלמה אל הסצנה. נותן צללים והשתקפויות טבעיים, במחיר גבוה.");
  G("Draw call", "gpu-frame-rendering", ["draw calls"], "One command from the CPU to the GPU: draw this mesh with this material. Too many of them overload the CPU.", "פקודה אחת מה-CPU ל-GPU: צייר את ה-mesh הזה עם ה-material הזה. יותר מדי כאלה מעמיסות על ה-CPU.");
  G("Tick rate", "game-multiplayer-servers", [], "How many times a second a game server updates the world, usually 20 to 128.", "כמה פעמים בשנייה שרת משחק מעדכן את העולם, לרוב 20 עד 128.");
  G("Client prediction", "game-multiplayer-servers", ["client-side prediction"], "The client shows the result of your input at once and corrects it when the server answers.", "הלקוח מציג מיד את תוצאת הקלט שלך ומתקן כשהשרת עונה.");
  G("Agones", "game-multiplayer-servers", [], "An open source project for running dedicated game servers on Kubernetes without stopping live matches.", "פרויקט קוד פתוח להרצת שרתי משחק ייעודיים על Kubernetes בלי לעצור משחקים חיים.");
})();
