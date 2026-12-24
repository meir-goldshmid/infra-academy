// Track: foundations — CPU, memory, storage/IO, processes, Linux toolkit, VMs, latency numbers
window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };
var INFRA = window.INFRA; // explicit binding so the file also runs in non-browser sandboxes (tools/validate.js)

/* ============================== CPU ============================== */
INFRA.lessons.push({
  id: "cpu",
  track: "foundations",
  order: 1,
  icon: "🧠",
  level: 1,
  minutes: 13,
  title: { en: "CPU: cores, threads & why 'load' isn't 'usage'", he: "CPU: ליבות, threads ולמה load זה לא usage" },
  tldr: {
    en: "A CPU core runs one thing at a time, very fast; everything else is waiting in line — and how long that line is (load) matters as much as how busy the core is (CPU%).",
    he: "ליבת CPU מריצה דבר אחד בכל רגע, ממש מהר; כל השאר עומדים בתור — ואורך התור (load) חשוב לא פחות מכמה הליבה עסוקה (CPU%)."
  },
  intro: {
    en: `<p>Users say the API is slow. You open the dashboard, and the CPU graph is almost boring: 30% on average. Someone suggests a bigger machine, just to be safe. The machine is replaced, the bill grows, and the response times stay exactly where they were.</p>
<p>Nobody in this story did anything foolish. They looked at one number, CPU%, and expected it to tell the whole story. In this lesson we'll see what a core really does with its time, why a line of waiting work matters as much as a busy core, and how a service can be starved for CPU while its graph looks calm. By the end you'll know which number to check before you pay for more cores.</p>`,
    he: `<p>המשתמשים אומרים שה-API איטי. אתה פותח את ה-dashboard, וגרף ה-CPU כמעט משעמם: 30% בממוצע. מישהו מציע לעבור למכונה גדולה יותר, ליתר ביטחון. מחליפים מכונה, החשבון גדל, וזמני התגובה נשארים בדיוק איפה שהיו.</p>
<p>אף אחד בסיפור הזה לא עשה שטות. הסתכלו על מספר אחד, CPU%, וציפו שהוא יספר את כל הסיפור. בשיעור הזה נראה מה ליבה באמת עושה עם הזמן שלה, למה התור של העבודה שמחכה חשוב לא פחות מליבה עסוקה, ואיך שירות יכול להיחנק מחוסר CPU בזמן שהגרף נראה רגוע. בסוף תדע איזה מספר לבדוק לפני שמשלמים על עוד ליבות.</p>`
  },
  analogy: {
    en: "Think of a CPU as a kitchen. Each core is a chef; hyperthreading gives each chef a second cutting board so they can switch tasks while one pot boils, but it's still one pair of hands. The clock speed is how fast each chef chops. Load average is the number of orders hanging on the rail — chefs can be at 100% and the rail can still be overflowing.",
    he: "תחשוב על ה-CPU כמו על מטבח של מסעדה. כל core הוא שף; hyperthreading נותן לכל שף קרש חיתוך שני, כדי שיחליף משימה בזמן שהסיר רותח — אבל זה עדיין אותו זוג ידיים. ה-clock speed זה כמה מהר השף חותך. ה-load average זה מספר ההזמנות שתלויות על המסילה — השפים יכולים להיות ב-100% ועדיין המסילה מתפוצצת מהזמנות."
  },
  sections: [
    {
      h: { en: "What are you buying when you buy a vCPU?", he: "מה בעצם קונים כשקונים vCPU?" },
      body: {
        en: `<p>Let's start with the thing that does the work. A <strong>core</strong> is an independent execution unit: it fetches instructions and executes them. A 3 GHz core ticks 3 billion times per second. Thanks to pipelining, which means working on several instructions at different stages at once, it can finish several of them in one tick.</p>
<p>Fast as it is, a core spends a surprising part of its time standing still, because the data it needs hasn't arrived from memory yet. <strong>Hyperthreading</strong> (Intel's name) or SMT (AMD's name) puts that idle time to use. Each physical core presents itself as 2 <em>logical</em> CPUs that share the same execution units. When one thread stalls on memory, the other one can use the core. The real gain is roughly <strong>+15–30%</strong>, not 2x, because there is still only one set of hands.</p>
<p>This matters the moment you open a cloud price list. A machine with "16 vCPU" is usually <strong>8 physical cores × 2 hyperthreads</strong>. To see what you really have, run <code>lscpu</code> and look at three lines: <code>Thread(s) per core</code>, <code>Core(s) per socket</code> and <code>Socket(s)</code>. The shorter command <code>nproc</code> prints only the number of logical CPUs, and that's the number Linux schedules work onto.</p>
<blockquote>💡 Real world: on AWS, 1 vCPU is 1 hyperthread, not a full core. A c6i.large with 2 vCPU is one physical core. Run a benchmark before you promise that "with 2x the vCPUs it'll be 2x faster".</blockquote>
<p>So a machine has a handful of cores, and yet it runs hundreds of processes at the same time. How does that work?</p>`,
        he: `<p>נתחיל ממי שעושה את העבודה. <strong>ליבה</strong> (core) היא יחידת ביצוע עצמאית: היא מביאה הוראות ומריצה אותן. ליבה של 3 GHz מתקתקת 3 מיליארד פעמים בשנייה. בזכות pipelining, כלומר עבודה על כמה הוראות בשלבים שונים בו-זמנית, היא יכולה לסיים כמה מהן בטיק אחד.</p>
<p>למרות המהירות הזו, ליבה עומדת במקום חלק מפתיע מהזמן, כי הנתונים שהיא צריכה עוד לא הגיעו מהזיכרון. <strong>Hyperthreading</strong> (השם של Intel) או SMT (השם של AMD) מנצל את הזמן המת הזה. כל ליבה פיזית מציגה את עצמה כ-2 מעבדים <em>לוגיים</em> שחולקים את אותן יחידות ביצוע. כש-thread אחד תקוע בהמתנה לזיכרון, השני יכול להשתמש בליבה. הרווח האמיתי הוא בערך <strong>15–30%</strong>, לא פי 2, כי עדיין יש שם רק זוג ידיים אחד.</p>
<p>זה נהיה חשוב ברגע שפותחים מחירון של ענן. מכונה עם "16 vCPU" היא בדרך כלל <strong>8 ליבות פיזיות × 2 hyperthreads</strong>. כדי לראות מה באמת יש לך, הרץ <code>lscpu</code> וחפש שלוש שורות: <code>Thread(s) per core</code>, <code>Core(s) per socket</code> ו-<code>Socket(s)</code>. הפקודה הקצרה יותר, <code>nproc</code>, מדפיסה רק את מספר המעבדים הלוגיים, וזה המספר ש-Linux מחלק אליו עבודה.</p>
<blockquote>💡 מהשטח: ב-AWS, כל vCPU הוא hyperthread אחד, לא ליבה מלאה. מכונת c6i.large עם 2 vCPU היא ליבה פיזית אחת. עשה benchmark לפני שאתה מבטיח ש"עם פי 2 vCPU זה ירוץ פי 2 מהר".</blockquote>
<p>אז למכונה יש כמה ליבות בודדות, ובכל זאת רצים עליה מאות תהליכים בו-זמנית. איך זה מסתדר?</p>`
      }
    },
    {
      h: { en: "How a few cores run hundreds of processes", he: "איך כמה ליבות מריצות מאות תהליכים" },
      body: {
        en: `<p>The answer is <strong>time-slicing</strong>. The scheduler, the part of the kernel that hands out CPU time, gives each thread that is ready to run a few milliseconds. Then it saves that thread's registers, loads the registers of another one, and lets it run. The swap is called a <strong>context switch</strong>, and it happens so often that everything seems to run at once.</p>
<p>Each swap costs about 1–5 µs directly, which sounds like nothing. The real cost comes a moment later: the new thread finds the CPU caches full of someone else's data, and has to fill them again with its own.</p>
<p>How many switches are too many? Run <code>vmstat 1</code> and look at the <code>cs</code> column. A healthy server does thousands per second. If you see hundreds of thousands, the machine is spending its time on swapping instead of working. The usual reason is far too many threads, for example a crowd of them fighting over one lock, or a thread pool of 2,000 on a 4-core machine.</p>
<p>To find out who is being swapped, and why, run <code>pidstat -w 1</code>. It separates two kinds. A <em>voluntary</em> switch means the thread stopped by itself, because it's waiting for IO, and that's normal. A <em>non-voluntary</em> switch means it was pushed off the CPU because its slice ended. Many of those are a sign that threads are competing for CPU.</p>
<blockquote>⚠️ Production tip: for work that mostly computes, "more threads = more throughput" stops being true once there are more threads than cores. Size such a pool at about the number of cores. A pool that mostly waits for IO can be larger.</blockquote>
<p>When there are more ready threads than cores, someone has to wait. Linux counts those who wait, and the count has a famous name.</p>`,
        he: `<p>התשובה היא <strong>time-slicing</strong>. ה-scheduler, החלק ב-kernel שמחלק את זמן ה-CPU, נותן לכל thread שמוכן לרוץ כמה מילישניות. אחר כך הוא שומר את ה-registers שלו, טוען את אלה של thread אחר, ונותן לו לרוץ. להחלפה הזו קוראים <strong>context switch</strong>, והיא קורית כל כך הרבה פעמים שנדמה שהכול רץ בבת אחת.</p>
<p>כל החלפה עולה ישירות בערך 1–5 µs, וזה נשמע כמו כלום. המחיר האמיתי מגיע רגע אחרי זה: ה-thread החדש מגלה שה-caches של ה-CPU מלאים בנתונים של מישהו אחר, וצריך למלא אותם מחדש בשלו.</p>
<p>כמה החלפות זה יותר מדי? הרץ <code>vmstat 1</code> והסתכל על העמודה <code>cs</code>. שרת בריא עושה אלפים בשנייה. אם אתה רואה מאות אלפים, המכונה מבזבזת את הזמן על החלפות במקום לעבוד. הסיבה הרגילה היא הרבה יותר מדי threads, למשל קהל שלם שנלחם על lock אחד, או thread pool של 2,000 על מכונה עם 4 ליבות.</p>
<p>כדי לגלות את מי מחליפים, ולמה, הרץ <code>pidstat -w 1</code>. הוא מפריד בין שני סוגים. החלפה <em>voluntary</em> אומרת שה-thread עצר מעצמו כי הוא מחכה ל-IO, וזה תקין. החלפה <em>non-voluntary</em> אומרת שהעיפו אותו מה-CPU כי נגמר לו הזמן. הרבה כאלה הן סימן ש-threads מתחרים על CPU.</p>
<blockquote>⚠️ טיפ לפרודקשן: בעבודה שהיא בעיקר חישוב, "יותר threads = יותר throughput" מפסיק להיות נכון ברגע שיש יותר threads מליבות. pool כזה צריך להיות בערך בגודל של מספר הליבות. pool שבעיקר מחכה ל-IO יכול להיות גדול יותר.</blockquote>
<p>כשיש יותר threads מוכנים מאשר ליבות, מישהו חייב לחכות. Linux סופר את מי שמחכה, ולמספר הזה יש שם מפורסם.</p>`
      }
    },
    {
      h: { en: "The line outside: load average vs CPU%", he: "התור שבחוץ: load average מול CPU%" },
      body: {
        en: `<p>Here are the two numbers that people mix up. <strong>CPU%</strong> answers "how busy were the cores?". <strong>Load average</strong> answers "how many tasks wanted to run, or were stuck in an IO wait that can't be interrupted?", averaged over 1, 5 and 15 minutes. You see both in <code>top</code>, and <code>uptime</code> shows the load.</p>
<p>On its own, a load number says very little. <strong>Divide it by the number of cores</strong> and it starts to speak. On a 4-core machine, a load of 4.0 means fully busy with no line. A load of 12 means that every core is busy <em>and</em> about 8 more tasks are waiting. Users feel that as latency, although CPU% shows "only" 100% and can't go any higher.</p>
<p>Let's read a real example. Look at the load, then at the number of cores, and compare the first load number with the last one:</p>
<pre>$ uptime
 14:02:11 up 12 days,  load average: 7.82, 6.10, 3.95
$ nproc
4          # 7.82 / 4 ≈ 2x oversubscribed, and rising (1m &gt; 15m)</pre>
<p>The first number, 7.82, divided by 4 cores gives about 2: twice as much work as the machine can run. Now read the three numbers as a trend. The 1-minute value is higher than the 15-minute value, so things are getting worse right now. If the order were reversed, you'd be looking at a problem that is already passing.</p>
<p>Linux adds one twist. Load also counts processes in the <code>D</code> state, those that are waiting for a disk or for NFS. So a high load together with a low CPU% usually means an <strong>IO problem</strong>, not a CPU problem, and more cores won't help.</p>
<p>That gives us a good question for any slow service: is it really computing, or is it just waiting?</p>`,
        he: `<p>הנה שני המספרים שאנשים מתבלבלים ביניהם. <strong>CPU%</strong> עונה על "כמה הליבות היו עסוקות?". <strong>Load average</strong> עונה על "כמה משימות רצו לרוץ, או היו תקועות בהמתנה ל-IO שאי אפשר להפריע לה?", בממוצע על 1, 5 ו-15 דקות. את שניהם רואים ב-<code>top</code>, ואת ה-load גם ב-<code>uptime</code>.</p>
<p>לבדו, מספר של load לא אומר הרבה. <strong>חלק אותו במספר הליבות</strong> והוא מתחיל לדבר. על מכונה עם 4 ליבות, load של 4.0 אומר שהיא עסוקה לגמרי ואין תור. load של 12 אומר שכל הליבות עסוקות, <em>ועוד</em> כ-8 משימות מחכות. המשתמשים מרגישים את זה כ-latency, למרות שה-CPU% מראה "רק" 100% ולא יכול לעלות יותר.</p>
<p>בוא נקרא דוגמה אמיתית. הסתכל על ה-load, אחר כך על מספר הליבות, והשווה את מספר ה-load הראשון לאחרון:</p>
<pre>$ uptime
 14:02:11 up 12 days,  load average: 7.82, 6.10, 3.95
$ nproc
4          # 7.82 / 4 ≈ 2x oversubscribed, and rising (1m &gt; 15m)</pre>
<p>המספר הראשון, 7.82, חלקי 4 ליבות נותן בערך 2: פי שניים עבודה ממה שהמכונה יכולה להריץ. עכשיו קרא את שלושת המספרים כמגמה. הערך של הדקה האחרונה גבוה מהערך של 15 הדקות האחרונות, כלומר המצב מחמיר ממש עכשיו. אם הסדר היה הפוך, זו הייתה בעיה שכבר חולפת.</p>
<p>ל-Linux יש כאן טוויסט. ה-load סופר גם תהליכים במצב <code>D</code>, אלה שמחכים לדיסק או ל-NFS. לכן load גבוה ביחד עם CPU% נמוך אומר בדרך כלל <strong>בעיית IO</strong>, לא בעיית CPU, ועוד ליבות לא יעזרו.</p>
<p>מכאן מגיעה שאלה טובה לכל שירות איטי: הוא באמת מחשב, או פשוט מחכה?</p>`
      }
    },
    {
      h: { en: "Is it working, or is it waiting?", he: "הוא עובד, או מחכה?" },
      body: {
        en: `<p>Work that is limited by calculation is called <strong>CPU-bound</strong>: resizing images, parsing huge JSON payloads, compression, encryption, ML inference. Give it more cores or faster ones, and it goes faster.</p>
<p>Work that spends most of its time waiting for a database, an HTTP call or a disk is called <strong>IO-bound</strong>, and most web services are in this group. A typical API handler uses 5 ms of CPU and then waits 95 ms for Postgres. Doubling the cores does nothing for those 95 ms. Fixing the slow query changes everything.</p>
<p>How do you tell which one you have? Look at the process under load. If its CPU% is near 100%, it's CPU-bound. If CPU is low, latency is high and many threads are blocked, it's IO-bound.</p>
<p>The answer decides how you scale, how big your thread pool should be, and whether async code will help. Async (Node.js, goroutines in Go, asyncio in Python) is excellent for IO-bound work, because waiting becomes cheap. It does nothing for CPU-bound work. In Node it can even hurt, since one heavy loop blocks the event loop for everybody.</p>
<blockquote>💡 Real world: "We added 4x CPUs and p99 didn't move" is the classic sign that you were IO-bound all along. Profile before you scale.</blockquote>
<p>This explains many cases of low CPU and high latency, but not all of them. There is one more, and in Kubernetes it's very common: the service does want to compute, and somebody stops it.</p>`,
        he: `<p>עבודה שמוגבלת על ידי חישוב נקראת <strong>CPU-bound</strong>: שינוי גודל של תמונות, פענוח של JSON ענק, דחיסה, הצפנה, ML inference. תן לה יותר ליבות או ליבות מהירות יותר, והיא תרוץ מהר יותר.</p>
<p>עבודה שמחכה רוב הזמן ל-database, לקריאת HTTP או לדיסק נקראת <strong>IO-bound</strong>, ורוב שירותי ה-web נמצאים בקבוצה הזו. handler טיפוסי של API משתמש ב-5 ms של CPU ואז מחכה 95 ms ל-Postgres. הכפלת הליבות לא תעשה כלום ל-95 ms האלה. תיקון של ה-query האיטי ישנה הכול.</p>
<p>איך יודעים מה יש לך? מסתכלים על התהליך תחת עומס. אם ה-CPU% שלו קרוב ל-100%, הוא CPU-bound. אם ה-CPU נמוך, ה-latency גבוה והרבה threads חסומים, הוא IO-bound.</p>
<p>התשובה קובעת איך עושים scaling, כמה גדול צריך להיות ה-thread pool, והאם קוד async יעזור. async (Node.js, goroutines ב-Go, asyncio ב-Python) מצוין לעבודה שהיא IO-bound, כי ההמתנה נהיית זולה. לעבודה שהיא CPU-bound הוא לא עושה כלום. ב-Node הוא אפילו יכול להזיק, כי לולאה כבדה אחת חוסמת את ה-event loop לכולם.</p>
<blockquote>💡 מהשטח: "הוספנו פי 4 CPU וה-p99 לא זז" הוא הסימן הקלאסי לכך שהיית IO-bound כל הזמן. עשה profiling לפני שאתה עושה scaling.</blockquote>
<p>זה מסביר הרבה מקרים של CPU נמוך ו-latency גבוה, אבל לא את כולם. יש עוד אחד, וב-Kubernetes הוא נפוץ מאוד: השירות דווקא רוצה לחשב, ומישהו עוצר אותו.</p>`
      }
    },
    {
      h: { en: "Low CPU on the graph, and still starved", he: "CPU נמוך בגרף, ובכל זאת חנוק" },
      body: {
        en: `<p>Containers measure CPU in <strong>millicores</strong>: <code>1000m</code> is one full CPU, and <code>250m</code> is a quarter of one. It's tempting to read a limit of <code>500m</code> as "half a core, all the time". That isn't what happens.</p>
<p>Linux enforces the limit with a budget, called the CFS quota. In every <strong>period of 100 ms</strong>, your container may use <strong>50 ms</strong> of CPU time in total, across all its threads. With 4 busy threads the budget disappears quickly. It's gone after the first 12.5 ms, and the container is <strong>throttled</strong>: frozen for the remaining 87.5 ms, no matter how idle the machine is.</p>
<p>Now go back to the slow API and its 30% graph. A service can show "30% average CPU" and still have a terrible p99, because it works in bursts: it hits the quota, stops, and continues in the next period. The average hides all of it. To see the truth, check <code>nr_throttled</code> in <code>/sys/fs/cgroup/cpu.stat</code>, or the metric <code>container_cpu_cfs_throttled_periods_total</code>.</p>
<blockquote>⚠️ Production tip: a memory limit kills you (OOM), while a CPU limit only slows you down. Many teams set CPU requests but leave out CPU limits for services that are sensitive to latency.</blockquote>
<p>So before anyone buys a bigger machine, ask three questions. Is there a line, meaning load divided by cores is above 1? Is the service computing or waiting? And is a limit freezing it? Each answer leads to a different fix, and only one of them is "more cores".</p>
<p>Play with the simulator below to see throttling happen. Then continue to <a href="#/lesson/k8s-resources">requests and limits in Kubernetes</a> for the full picture, or to <a href="#/lesson/memory">the memory lesson</a> for the resource that doesn't slow you down but kills you.</p>`,
        he: `<p>בקונטיינרים מודדים CPU ב-<strong>millicores</strong>: <code>1000m</code> הוא CPU שלם, ו-<code>250m</code> הוא רבע. מפתה לקרוא limit של <code>500m</code> כ"חצי ליבה, כל הזמן". זה לא מה שקורה.</p>
<p>Linux אוכף את ה-limit בעזרת תקציב שנקרא CFS quota. בכל <strong>period של 100 ms</strong> הקונטיינר שלך יכול להשתמש ב-<strong>50 ms</strong> של זמן CPU בסך הכול, על כל ה-threads ביחד. עם 4 threads עסוקים התקציב נעלם מהר. הוא נגמר כבר אחרי 12.5 ms, והקונטיינר נכנס ל-<strong>throttling</strong>: הוא קפוא ל-87.5 ה-ms שנשארו, גם אם המכונה עצמה פנויה לגמרי.</p>
<p>עכשיו חזור ל-API האיטי ולגרף של 30%. שירות יכול להראות "30% CPU בממוצע" ועדיין לסבול מ-p99 נורא, כי הוא עובד בפרצים: פוגע ב-quota, נעצר, וממשיך ב-period הבא. הממוצע מסתיר את הכול. כדי לראות את האמת, בדוק את <code>nr_throttled</code> בקובץ <code>/sys/fs/cgroup/cpu.stat</code>, או את המטריקה <code>container_cpu_cfs_throttled_periods_total</code>.</p>
<blockquote>⚠️ טיפ לפרודקשן: memory limit הורג אותך (OOM), ואילו CPU limit רק מאט אותך. הרבה צוותים מגדירים CPU requests אבל מוותרים על CPU limits בשירותים שרגישים ל-latency.</blockquote>
<p>אז לפני שמישהו קונה מכונה גדולה יותר, שאל שלוש שאלות. יש תור, כלומר load חלקי ליבות גדול מ-1? השירות מחשב או מחכה? ויש limit שמקפיא אותו? כל תשובה מובילה לתיקון אחר, ורק אחת מהן היא "עוד ליבות".</p>
<p>שחק עם הסימולטור שלמטה כדי לראות throttling קורה. אחר כך המשך אל <a href="#/lesson/k8s-resources">requests ו-limits ב-Kubernetes</a> כדי לקבל את התמונה המלאה, או אל <a href="#/lesson/memory">שיעור הזיכרון</a>, על המשאב שלא מאט אותך אלא הורג.</p>`
      }
    }
  ],
  diagram: `  4 cores, load 7  ->  4 running + 3 waiting in the run queue

  core0 [T1]   core1 [T2]   core2 [T3]   core3 [T4]
                 run queue: T5  T6  T7   (waiting = latency)

  CFS quota, limit 500m (50ms per 100ms period):
  |####|....................|####|....................|
   50ms used   throttled      50ms used   throttled`,
  handsOn: [
    { cmd: "lscpu | grep -E 'Model name|Socket|Core|Thread|MHz'", what: { en: "See sockets, physical cores, threads per core and clock speed.", he: "לראות sockets, ליבות פיזיות, threads לכל core ו-clock speed." } },
    { cmd: "nproc && uptime", what: { en: "Compare the load average to the number of logical CPUs.", he: "להשוות את ה-load average למספר ה-CPUs הלוגיים." } },
    { cmd: "vmstat 1 5", what: { en: "Watch 'r' (run queue), 'cs' (context switches/s), 'us/sy/id/wa' CPU breakdown.", he: "לצפות ב-'r' (תור הריצה), 'cs' (context switches לשנייה) ובחלוקת ה-CPU ל-us/sy/id/wa." } },
    { cmd: "docker run --rm --cpus=0.5 alpine sh -c 'time sh -c \"i=0; while [ $i -lt 3000000 ]; do i=$((i+1)); done\"'", what: { en: "Run a busy loop capped at 500m and watch it take ~2x longer than uncapped.", he: "להריץ לולאה עסוקה עם הגבלה של 500m ולראות שהיא לוקחת בערך פי 2 זמן מאשר בלי הגבלה." } }
  ],
  mnemonic: {
    en: "\"Load is the LINE, CPU% is the CHEF.\" Divide load by cores: < 1 relaxed, = 1 full, > 1 people are queueing.",
    he: "\"Load זה התור, CPU% זה השף.\" תחלק load בליבות: פחות מ-1 רגוע, 1 מלא, יותר מ-1 — יש תור."
  },
  pitfalls: [
    { en: "Reading load average without dividing by core count. Load 8 is a fire on 2 cores and a nap on 64 cores.", he: "לקרוא load average בלי לחלק במספר הליבות. Load של 8 זו שריפה על 2 ליבות ומנוחה על 64." },
    { en: "Assuming high load = CPU problem. On Linux, processes stuck on disk/NFS (D state) count too — check iowait before buying CPUs.", he: "להניח ש-load גבוה = בעיית CPU. ב-Linux גם תהליכים תקועים על דיסק/NFS (מצב D) נספרים — תבדוק iowait לפני שקונים CPU." },
    { en: "Treating 2 vCPU as 2 cores. In most clouds it's 2 hyperthreads of one physical core.", he: "להתייחס ל-2 vCPU כאל 2 ליבות. ברוב העננים זה 2 hyperthreads של core פיזית אחת." },
    { en: "Ignoring CPU throttling because average CPU looks low. Averages hide bursts; check throttled periods.", he: "להתעלם מ-CPU throttling כי ה-CPU הממוצע נראה נמוך. ממוצעים מחביאים bursts; תבדוק throttled periods." }
  ],
  interview: [
    {
      q: { en: "A server shows load average 20 but CPU usage is only 15%. What's going on?", he: "שרת מראה load average של 20 אבל CPU של 15% בלבד. מה קורה?" },
      a: { en: "On Linux, load includes tasks in uninterruptible sleep (D state), usually waiting on disk or network filesystems. So it's likely an IO bottleneck: check iowait in top/vmstat, iostat -x for disk utilization and await, and look for stuck NFS mounts.", he: "ב-Linux ה-load כולל משימות ב-uninterruptible sleep (מצב D), בדרך כלל מחכות לדיסק או ל-network filesystem. אז כנראה זה צוואר בקבוק של IO: לבדוק iowait ב-top/vmstat, iostat -x בשביל utilization ו-await של הדיסק, ולחפש NFS mounts תקועים." }
    },
    {
      q: { en: "Why might a container with 30% average CPU usage have bad tail latency?", he: "למה קונטיינר עם 30% CPU בממוצע יכול לסבול מ-tail latency גרוע?" },
      a: { en: "CFS throttling. A CPU limit is enforced per 100 ms period; a multi-threaded burst can exhaust the quota early in the period and the container is frozen until the next one. Averages hide it — look at throttled periods, then raise or remove the limit, or reduce parallelism.", he: "CFS throttling. CPU limit נאכף בכל period של 100 ms; burst עם הרבה threads יכול לגמור את ה-quota בתחילת ה-period, והקונטיינר קפוא עד ה-period הבא. ממוצעים מסתירים את זה — להסתכל על throttled periods, ואז להגדיל/להסיר את ה-limit או להוריד מקביליות." }
    }
  ],
  quiz: [
    {
      q: { en: "A 4-core machine has a 1-minute load average of 8. What does it most likely mean?", he: "למכונה עם 4 ליבות יש load average של 8 בדקה האחרונה. מה זה כנראה אומר?" },
      options: [
        { en: "The CPU is at 800% and will crash", he: "ה-CPU ב-800% ועומד לקרוס" },
        { en: "About twice as many tasks want to run (or are blocked on IO) as there are cores", he: "בערך פי 2 משימות רוצות לרוץ (או חסומות על IO) ממספר הליבות" },
        { en: "8 processes exist on the machine", he: "יש 8 תהליכים על המכונה" },
        { en: "Memory is 80% full", he: "הזיכרון מלא ב-80%" }
      ],
      answer: 1,
      explain: { en: "Load counts runnable + uninterruptible tasks. 8 / 4 cores ≈ 2x oversubscribed: half the demand is waiting in line.", he: "Load סופר משימות שמוכנות לרוץ + משימות ב-uninterruptible. 8 חלקי 4 ליבות ≈ פי 2 עומס: חצי מהביקוש מחכה בתור." }
    },
    {
      q: { en: "A container has a CPU limit of 200m. What does Linux actually enforce?", he: "לקונטיינר יש CPU limit של 200m. מה Linux באמת אוכף?" },
      options: [
        { en: "It is pinned to 20% of one specific core", he: "הוא מוצמד ל-20% מ-core ספציפית אחת" },
        { en: "It may run at most 1 thread at a time", he: "הוא יכול להריץ לכל היותר thread אחד בכל רגע" },
        { en: "Up to 20 ms of CPU time per 100 ms period, across all its threads, then it's throttled", he: "עד 20 ms של זמן CPU בכל period של 100 ms, על כל ה-threads יחד, ואז throttling" },
        { en: "It gets killed if it exceeds 200m", he: "הוא נהרג אם הוא עובר את ה-200m" }
      ],
      answer: 2,
      explain: { en: "CFS quota: 0.2 × 100 ms = 20 ms per period. Exceeding it means waiting (throttling), never being killed — killing is what memory limits do.", he: "CFS quota: 0.2 × 100 ms = 20 ms לכל period. מעבר לזה — מחכים (throttling), לא נהרגים. להרוג זה מה ש-memory limit עושה." }
    },
    {
      q: { en: "Your API handler spends 4 ms on CPU and 120 ms waiting for the database. What helps most?", he: "ה-handler שלך מבלה 4 ms על CPU ו-120 ms בהמתנה לדאטאבייס. מה יעזור הכי הרבה?" },
      options: [
        { en: "Moving to a CPU with a higher clock speed", he: "לעבור ל-CPU עם clock speed גבוה יותר" },
        { en: "Doubling the vCPUs", he: "להכפיל את ה-vCPUs" },
        { en: "Enabling hyperthreading", he: "להפעיל hyperthreading" },
        { en: "Fixing the slow query / adding an index or cache", he: "לתקן את ה-query האיטי / להוסיף index או cache" }
      ],
      answer: 3,
      explain: { en: "It's IO-bound: 97% of the time is waiting. Faster CPUs shave a fraction of 4 ms; fixing the DB call attacks the 120 ms.", he: "זה IO-bound: 97% מהזמן זו המתנה. CPU מהיר יותר יחסוך חלק מ-4 ms; תיקון הקריאה לדאטאבייס תוקף את ה-120 ms." }
    }
  ],
  playground: "resources",
  related: ["memory", "linux-toolkit", "k8s-resources", "container-internals"]
});

/* ============================== MEMORY ============================== */
INFRA.lessons.push({
  id: "memory",
  track: "foundations",
  order: 2,
  icon: "🧮",
  level: 1,
  minutes: 13,
  title: { en: "Memory: RSS, page cache, swap & the OOM killer", he: "זיכרון: RSS, page cache, swap וה-OOM killer" },
  tldr: {
    en: "Linux uses 'free' RAM as disk cache on purpose; what matters is 'available', and when real memory runs out the OOM killer picks a victim — usually your biggest process.",
    he: "Linux משתמש בכוונה ב-RAM ה'פנוי' כ-cache לדיסק; מה שחשוב זה available, וכשהזיכרון האמיתי נגמר ה-OOM killer בוחר קורבן — בדרך כלל התהליך הכי גדול שלך."
  },
  intro: {
    en: `<p>You log in to a server for the first time, run <code>free -h</code>, and your stomach drops: a machine with 31 GB of memory has only 412 MB free. A colleague offers to restart something. Another one is already looking up the price of more RAM.</p>
<p>In the same week, a container on a different machine keeps disappearing. No error in its log, no farewell message, only the number 137.</p>
<p>The first machine is perfectly healthy, and the second one has a real problem. By the end of this lesson you'll be able to tell such cases apart: what "used" memory really means, why Linux fills RAM on purpose, and what happens in the last second before the kernel kills a process.</p>`,
    he: `<p>אתה נכנס לשרת בפעם הראשונה, מריץ <code>free -h</code>, והבטן מתהפכת: במכונה עם 31 GB זיכרון נשארו רק 412 MB פנויים. עמית אחד מציע לעשות restart למשהו. עמיתה אחרת כבר בודקת כמה עולה עוד RAM.</p>
<p>באותו שבוע, קונטיינר על מכונה אחרת נעלם שוב ושוב. אין שגיאה בלוג, אין הודעת פרידה, רק המספר 137.</p>
<p>המכונה הראשונה בריאה לגמרי, ולשנייה יש בעיה אמיתית. בסוף השיעור תדע להבדיל בין מקרים כאלה: מה באמת אומר זיכרון "בשימוש", למה Linux ממלא את ה-RAM בכוונה, ומה קורה בשנייה האחרונה לפני שה-kernel הורג תהליך.</p>`
  },
  analogy: {
    en: "RAM is your desk; disk is the filing cabinet down the hall. Linux hates an empty desk, so it piles up copies of recently used files (page cache) — but it'll sweep them off the instant you need space. Swap is shoving papers into a drawer under the desk: technically more room, painfully slow to dig through. The OOM killer is the office manager who, when the desk literally collapses, throws out whoever has the biggest mess.",
    he: "ה-RAM זה השולחן שלך; הדיסק זה ארון התיקים בסוף המסדרון. Linux שונא שולחן ריק, אז הוא מערים עליו העתקים של קבצים שהשתמשו בהם לאחרונה (page cache) — אבל מפנה אותם ברגע שאתה צריך מקום. Swap זה לדחוף ניירות למגירה מתחת לשולחן: טכנית יש יותר מקום, אבל לחפש שם זה סיוט. ה-OOM killer הוא מנהל המשרד שכשהשולחן ממש קורס, זורק החוצה את מי שעשה הכי הרבה בלגן."
  },
  sections: [
    {
      h: { en: "Every process lives in a fantasy", he: "כל תהליך חי בפנטזיה" },
      body: {
        en: `<p>We'll begin with a small deception that makes everything else possible. Each process believes it has a huge memory all to itself: a private <strong>virtual address space</strong> of 128 TB on x86-64. No machine has that much, of course. The kernel keeps a map from virtual pages, 4 KB each, to real places in RAM, and it fills in the map only when a page is actually touched.</p>
<p>That's why <code>malloc(1GB)</code> returns immediately and uses almost 0 RAM. Nothing happens until you write to that memory. This is called <strong>lazy allocation</strong>, and it lets Linux <strong>overcommit</strong>: promise more memory than exists, betting that not everyone will collect at the same moment. Remember that bet. It comes back at the end of the lesson.</p>
<p>Because of it, tools such as <code>ps</code> and <code>top</code> show two different sizes for each process:</p>
<ul><li><strong>VSZ / VIRT</strong> is everything that was mapped: reserved heap, shared libraries, files opened with mmap. It's often huge and mostly meaningless. A Java process with 40 GB of VIRT is normal.</li>
<li><strong>RSS / RES</strong> is the pages that really sit in RAM right now. This is what puts pressure on the machine.</li></ul>
<p>One warning about RSS: a shared library is counted in the RSS of every process that uses it. If you sum the RSS of all processes, you'll get more than what is really used.</p>
<p>In containers there is a third number, and it's the one to watch for OOM: the <strong>working set</strong> of the cgroup, the kernel's group that holds the container's processes. Its metric is <code>container_memory_working_set_bytes</code>, and it's roughly RSS plus the active page cache. Page cache? That's exactly what ate the "missing" memory on our first server.</p>`,
        he: `<p>נתחיל מהונאה קטנה שמאפשרת את כל השאר. כל תהליך מאמין שיש לו זיכרון ענק לגמרי לעצמו: <strong>virtual address space</strong> פרטי של 128 TB ב-x86-64. ברור שאין מכונה עם כל כך הרבה. ה-kernel מחזיק מפה מדפים וירטואליים, 4 KB כל אחד, למקומות אמיתיים ב-RAM, וממלא אותה רק כשבאמת נוגעים בדף.</p>
<p>בגלל זה <code>malloc(1GB)</code> חוזר מיד ומשתמש בכמעט 0 RAM. שום דבר לא קורה עד שכותבים לזיכרון הזה. לזה קוראים <strong>lazy allocation</strong>, וזה מאפשר ל-Linux לעשות <strong>overcommit</strong>: להבטיח יותר זיכרון ממה שקיים, בהימור שלא כולם יבואו לגבות באותו רגע. זכור את ההימור הזה, הוא יחזור בסוף השיעור.</p>
<p>זו גם הסיבה שכלים כמו <code>ps</code> ו-<code>top</code> מראים שני גדלים שונים לכל תהליך:</p>
<ul><li><strong>VSZ / VIRT</strong> הוא כל מה שמופה: heap שהוזמן, ספריות משותפות, קבצים שנפתחו עם mmap. הוא לרוב ענק וכמעט חסר משמעות. תהליך Java עם 40 GB של VIRT זה נורמלי.</li>
<li><strong>RSS / RES</strong> הוא הדפים שבאמת יושבים ב-RAM עכשיו. זה מה שלוחץ על המכונה.</li></ul>
<p>אזהרה אחת לגבי RSS: ספרייה משותפת נספרת ב-RSS של כל תהליך שמשתמש בה. אם תסכם את ה-RSS של כל התהליכים, תקבל יותר ממה שבאמת בשימוש.</p>
<p>בקונטיינרים יש מספר שלישי, והוא זה שצריך לעקוב אחריו בשביל OOM: ה-<strong>working set</strong> של ה-cgroup, הקבוצה שבה ה-kernel מחזיק את התהליכים של הקונטיינר. המטריקה שלו היא <code>container_memory_working_set_bytes</code>, והוא בערך RSS ועוד ה-page cache הפעיל. page cache? זה בדיוק מה שאכל את הזיכרון ה"חסר" בשרת הראשון שלנו.</p>`
      }
    },
    {
      h: { en: "Where did all the free memory go?", he: "לאן נעלם כל הזיכרון הפנוי?" },
      body: {
        en: `<p>Every file you read passes through the <strong>page cache</strong>. Linux keeps a copy of it in RAM that nobody else is using, so the second read comes from memory (~100 ns) instead of from the disk (~100 µs or more). From the kernel's point of view, unused RAM is wasted RAM. That's why a healthy server that has been running for a while shows very little "free".</p>
<p>Here is the output that caused the panic. Before you read on, try to decide which column answers the question "how much can my applications still get?":</p>
<pre>$ free -h
               total   used   free   shared  buff/cache   available
Mem:            31Gi   9.1Gi  412Mi   1.2Gi       21Gi        20Gi
Swap:          2.0Gi     0B   2.0Gi</pre>
<p>The panicked reading is "only 412 MB free!". The correct reading is <strong>available = 20 GiB</strong>. That's what applications can still get, because clean cache is dropped the moment somebody needs the space. The other 21Gi under <code>buff/cache</code> isn't lost, it's working for you.</p>
<p>So watch <code>available</code>, not <code>free</code>. The confusion is so common that it has its own website, linuxatemyram.com.</p>
<blockquote>💡 Real world: databases such as PostgreSQL rely on the page cache on purpose. The classic advice is to set <code>shared_buffers</code> to ≈ 25% of RAM and let the kernel cache the rest. Don't "fix" the low free memory on a database server.</blockquote>
<p>Dropping cache is the easy way to get memory back. But what does the kernel do when the cache is already gone and the applications still want more?</p>`,
        he: `<p>כל קובץ שאתה קורא עובר דרך ה-<strong>page cache</strong>. Linux שומר עותק שלו ב-RAM שאף אחד אחר לא משתמש בו, וכך הקריאה השנייה מגיעה מהזיכרון (~100 ns) ולא מהדיסק (~100 µs ומעלה). מבחינת ה-kernel, זיכרון שלא מנוצל הוא זיכרון מבוזבז. לכן שרת בריא שרץ כבר זמן מה מראה מעט מאוד free.</p>
<p>הנה הפלט שגרם לפאניקה. לפני שאתה ממשיך לקרוא, נסה להחליט איזו עמודה עונה על השאלה "כמה האפליקציות שלי עוד יכולות לקבל?":</p>
<pre>$ free -h
               total   used   free   shared  buff/cache   available
Mem:            31Gi   9.1Gi  412Mi   1.2Gi       21Gi        20Gi
Swap:          2.0Gi     0B   2.0Gi</pre>
<p>הקריאה המבוהלת היא "רק 412 MB פנויים!". הקריאה הנכונה היא <code>available = 20 GiB</code>. זה מה שאפליקציות עוד יכולות לקבל, כי cache נקי נזרק ברגע שמישהו צריך את המקום. ה-21Gi שמופיעים תחת <code>buff/cache</code> לא אבדו, הם עובדים בשבילך.</p>
<p>אז הסתכל על <code>available</code>, לא על <code>free</code>. הבלבול הזה כל כך נפוץ שיש לו אתר משלו, linuxatemyram.com.</p>
<blockquote>💡 מהשטח: databases כמו PostgreSQL סומכים על ה-page cache בכוונה. העצה הקלאסית היא להגדיר <code>shared_buffers</code> ≈ 25% מה-RAM ולתת ל-kernel לעשות cache לכל השאר. אל "תתקן" את ה-free הנמוך בשרת של database.</blockquote>
<p>לזרוק cache זו הדרך הקלה להחזיר זיכרון. אבל מה ה-kernel עושה כשה-cache כבר נגמר והאפליקציות עדיין רוצות עוד?</p>`
      }
    },
    {
      h: { en: "Swap: the slow way out", he: "Swap: היציאה האיטית" },
      body: {
        en: `<p>If the machine has <strong>swap</strong>, the kernel can move some memory to disk. It picks pages that haven't been used lately and don't belong to any file, usually old parts of the heap, and writes them out. RAM is freed, and nobody notices, until somebody needs one of those pages back.</p>
<p>Bringing a page back is called a <strong>major page fault</strong>. It takes microseconds on NVMe and milliseconds on HDD, compared with ~100 ns from RAM. For pages that are truly idle this is harmless. The trouble begins when pages constantly go out <em>and</em> come back in. That's <strong>thrashing</strong>: the machine is technically alive, and practically a brick. You'll recognise it in <code>vmstat 1</code>, when the <code>si</code> and <code>so</code> columns are above zero every single second.</p>
<p>The setting <code>vm.swappiness</code> (0–200, default 60) controls how eager the kernel is to swap, compared with dropping page cache. Kubernetes took a harder line: historically it required swap to be <em>off</em> on its nodes, because swapping makes memory limits and latency unpredictable. Newer versions support it in limited modes.</p>
<blockquote>⚠️ Production tip: for services that are sensitive to latency, prefer failing fast (OOM and a restart) over swapping in silence. A process that is 50x slower but "up" is often worse than one that restarts in 3 seconds.</blockquote>
<p>And if there is no swap, or it's full too? Then the bet from the beginning of the lesson is lost, and somebody has to pay.</p>`,
        he: `<p>אם למכונה יש <strong>swap</strong>, ה-kernel יכול להעביר חלק מהזיכרון לדיסק. הוא בוחר דפים שלא השתמשו בהם לאחרונה ולא שייכים לשום קובץ, בדרך כלל חלקים ישנים של ה-heap, וכותב אותם החוצה. ה-RAM מתפנה, ואף אחד לא שם לב, עד שמישהו צריך את אחד הדפים האלה בחזרה.</p>
<p>להחזיר דף כזה נקרא <strong>major page fault</strong>. זה לוקח מיקרו-שניות על NVMe ומילישניות על HDD, לעומת ~100 ns מ-RAM. לדפים שבאמת לא בשימוש זה לא מזיק. הצרות מתחילות כשדפים יוצאים <em>וגם</em> חוזרים כל הזמן. זה <strong>thrashing</strong>: המכונה חיה מבחינה טכנית, ובפועל היא לבנה. מזהים את זה ב-<code>vmstat 1</code>, כשהעמודות <code>si</code> ו-<code>so</code> גדולות מאפס בכל שנייה.</p>
<p>ההגדרה <code>vm.swappiness</code> (0–200, ברירת מחדל 60) קובעת כמה ה-kernel להוט לעשות swap, לעומת לזרוק page cache. Kubernetes נקט קו קשוח יותר: היסטורית הוא דרש ש-swap יהיה <em>כבוי</em> על ה-nodes, כי swap הופך את ה-memory limits ואת ה-latency ללא צפויים. גרסאות חדשות תומכות בו במצבים מוגבלים.</p>
<blockquote>⚠️ טיפ לפרודקשן: בשירותים שרגישים ל-latency עדיף להיכשל מהר (OOM ו-restart) מאשר לעשות swap בשקט. תהליך איטי פי 50 שנמצא "למעלה" הוא לרוב גרוע יותר מתהליך שעולה מחדש תוך 3 שניות.</blockquote>
<p>ואם אין swap, או שגם הוא מלא? אז ההימור מתחילת השיעור נכשל, ומישהו צריך לשלם.</p>`
      }
    },
    {
      h: { en: "137: how a process dies without saying a word", he: "137: איך תהליך מת בלי להגיד מילה" },
      body: {
        en: `<p>When the kernel can't free enough memory, it calls the <strong>OOM killer</strong> (out of memory). Every process has a score in <code>/proc/PID/oom_score</code>, based mostly on how much memory it uses. You can push the score up or down with <code>oom_score_adj</code>, from -1000 to 1000. The process with the highest score receives <strong>SIGKILL</strong>.</p>
<p>SIGKILL can't be caught, so there is no cleanup, no graceful shutdown and no last line in the application log. This is why our second container vanished without a word. When a container reaches the memory limit of its own cgroup, the kill happens only inside that cgroup. You'll see <strong>exit code 137</strong>, and Kubernetes will report <code>OOMKilled</code>.</p>
<p>The application couldn't write anything, but the kernel did. Look for the name of the process and for <code>anon-rss</code>, the memory it really held:</p>
<pre>$ dmesg -T | grep -i -A2 'out of memory'
[Tue Nov 11 03:12:44] Out of memory: Killed process 4121 (java)
  total-vm:9876544kB, anon-rss:7340032kB, oom_score_adj:0</pre>
<p>The victim is a <code>java</code> process with about 7 GB in RAM. Notice that <code>total-vm</code> is larger. That's the virtual size, the fantasy from the first section, and it isn't what killed the process.</p>
<p>Now you need to know whether the limit is simply too low, or the process keeps growing. Draw its RSS over time. A <strong>memory leak</strong> looks like a saw: up, OOM, restart, up again, and it never returns to the baseline by itself. The usual suspects are an in-memory cache or map without a size limit, listeners that are never removed, and global lists that keep growing. Doubling the limit only postpones the next death. Heap profiling (pprof, heap dumps, <code>--inspect</code>) finds the cause.</p>
<blockquote>💡 Real world: old JVMs, before they knew about containers, sized the heap by the RAM of <em>the host</em> and were OOMKilled immediately. Modern JVMs respect the cgroup limit. Use <code>-XX:MaxRAMPercentage=75</code>.</blockquote>
<p>Back to our two machines. The first one, with 412 MB free, needed nothing: <code>available</code> was fine, and the cache was doing its job. The second one needed an investigation, and 137 told us where to start. If you remember one thing, let it be this: look at <code>available</code> for the machine, at the working set for a container, and at RSS over time for a leak.</p>
<p>From here, continue to <a href="#/lesson/processes-linux">processes and signals</a> to see what 137 is made of and how a process can die politely, or to <a href="#/lesson/k8s-resources">requests and limits in Kubernetes</a> to choose the limit itself.</p>`,
        he: `<p>כשה-kernel לא מצליח לפנות מספיק זיכרון, הוא קורא ל-<strong>OOM killer</strong> (קיצור של out of memory). לכל תהליך יש ציון בקובץ <code>/proc/PID/oom_score</code>, שמבוסס בעיקר על כמות הזיכרון שהוא תופס. אפשר להזיז את הציון למעלה או למטה עם <code>oom_score_adj</code>, בטווח שבין -1000 ל-1000. התהליך עם הציון הגבוה ביותר מקבל <strong>SIGKILL</strong>.</p>
<p>את SIGKILL אי אפשר לתפוס, ולכן אין cleanup, אין graceful shutdown ואין שורה אחרונה בלוג של האפליקציה. לכן הקונטיינר השני שלנו נעלם בלי להגיד מילה. כשקונטיינר מגיע ל-memory limit של ה-cgroup שלו, ההריגה קורית רק בתוך אותו cgroup. תראה <strong>exit code 137</strong>, ו-Kubernetes ידווח <code>OOMKilled</code>.</p>
<p>האפליקציה לא הספיקה לכתוב כלום, אבל ה-kernel כן. חפש את שם התהליך ואת <code>anon-rss</code>, הזיכרון שהוא באמת החזיק:</p>
<pre>$ dmesg -T | grep -i -A2 'out of memory'
[Tue Nov 11 03:12:44] Out of memory: Killed process 4121 (java)
  total-vm:9876544kB, anon-rss:7340032kB, oom_score_adj:0</pre>
<p>הקורבן הוא תהליך <code>java</code> עם בערך 7 GB ב-RAM. שים לב ש-<code>total-vm</code> גדול יותר. זה הגודל הווירטואלי, הפנטזיה מהחלק הראשון, ולא הוא שהרג את התהליך.</p>
<p>עכשיו צריך לדעת אם ה-limit פשוט נמוך מדי, או שהתהליך ממשיך לגדול. צייר את ה-RSS שלו לאורך זמן. <strong>דליפת זיכרון</strong> נראית כמו מסור: עולה, OOM, restart, עולה שוב, ואף פעם לא חוזרת לבסיס מעצמה. החשודים הרגילים הם cache או map בזיכרון בלי הגבלת גודל, listeners שאף אחד לא מסיר, ורשימות גלובליות שממשיכות לגדול. הכפלה של ה-limit רק דוחה את המוות הבא. heap profiling (בעזרת pprof, heap dumps או <code>--inspect</code>) מוצא את הסיבה.</p>
<blockquote>💡 מהשטח: JVMs ישנים, מלפני שידעו מה זה קונטיינר, קבעו את ה-heap לפי ה-RAM של <em>ה-host</em> וחטפו OOMKilled מיד. JVMs מודרניים מכבדים את ה-limit של ה-cgroup. השתמש ב-<code>-XX:MaxRAMPercentage=75</code>.</blockquote>
<p>נחזור לשתי המכונות שלנו. הראשונה, עם 412 MB פנויים, לא הייתה צריכה כלום: <code>available</code> היה תקין וה-cache עשה את העבודה שלו. השנייה דרשה חקירה, והמספר 137 אמר לנו מאיפה להתחיל. אם תזכור דבר אחד, שיהיה זה: למכונה מסתכלים על <code>available</code>, לקונטיינר על ה-working set, ובשביל דליפה על ה-RSS לאורך זמן.</p>
<p>מכאן המשך אל <a href="#/lesson/processes-linux">תהליכים ו-signals</a> כדי לראות ממה מורכב ה-137 ואיך תהליך יכול למות בנימוס, או אל <a href="#/lesson/k8s-resources">requests ו-limits ב-Kubernetes</a> כדי לבחור את ה-limit עצמו.</p>`
      }
    }
  ],
  diagram: `  RAM (31 GiB)
  [ used by apps 9G ][ page cache 21G (reclaimable) ][free 0.4G]
                     \\_________ available ≈ 20G _____________/

  memory pressure:  drop cache -> swap cold pages -> OOM killer -> SIGKILL (exit 137)`,
  handsOn: [
    { cmd: "free -h", what: { en: "Read the 'available' column, not 'free'.", he: "לקרוא את עמודת available, לא את free." } },
    { cmd: "ps aux --sort=-rss | head -5", what: { en: "Top memory users by RSS (column 6, in KB) vs VSZ (column 5).", he: "הצרכנים הגדולים לפי RSS (עמודה 6, ב-KB) מול VSZ (עמודה 5)." } },
    { cmd: "docker run --rm -m 64m python:3.12-slim python -c \"x=bytearray(200*1024*1024)\"; echo exit=$?", what: { en: "Allocate 200 MB inside a 64 MB container and watch it die with exit 137.", he: "להקצות 200 MB בתוך קונטיינר של 64 MB ולראות אותו מת עם exit 137." } },
    { cmd: "dmesg -T | grep -i 'killed process'", what: { en: "Find past OOM-killer victims on the host.", he: "למצוא קורבנות קודמים של ה-OOM killer על ה-host." } }
  ],
  mnemonic: {
    en: "\"Free is a lie, Available is the truth, 137 is the funeral.\" (137 = 128 + 9 = SIGKILL)",
    he: "\"free משקר, available אומר אמת, 137 זו הלוויה.\" (137 = 128 + 9 = SIGKILL)"
  },
  pitfalls: [
    { en: "Alerting on low 'free' memory. It's always low on a healthy box because of page cache; alert on 'available' or on the container working set vs its limit.", he: "להתריע על free נמוך. הוא תמיד נמוך בשרת בריא בגלל page cache; תתריע על available או על working set של הקונטיינר מול ה-limit." },
    { en: "Fixing a leak by raising the memory limit. You just moved the OOM from 2 hours to 6 hours.", he: "לתקן דליפה ע\"י הגדלת ה-memory limit. רק הזזת את ה-OOM משעתיים ל-6 שעות." },
    { en: "Looking at VSZ/VIRT and panicking. Virtual size includes reserved-but-unused memory and shared mappings.", he: "להסתכל על VSZ/VIRT ולהיכנס לפאניקה. הגודל הווירטואלי כולל זיכרון שהוזמן ולא בשימוש ומיפויים משותפים." },
    { en: "Setting the runtime heap (e.g. -Xmx) equal to the container limit. Metaspace, thread stacks, and native buffers live outside the heap — leave 20-25% headroom.", he: "להגדיר heap (למשל -Xmx) שווה ל-limit של הקונטיינר. Metaspace, stacks של threads ובאפרים native חיים מחוץ ל-heap — תשאיר 20-25% מרווח." }
  ],
  interview: [
    {
      q: { en: "free shows 300 MB free on a 64 GB server. Is it out of memory?", he: "free מראה 300 MB פנויים על שרת של 64 GB. נגמר לו הזיכרון?" },
      a: { en: "Probably not. Linux uses idle RAM for the page cache, which is reclaimable. Look at the 'available' column, swap activity (vmstat si/so), and whether there were OOM kills in dmesg.", he: "כנראה שלא. Linux משתמש ב-RAM פנוי ל-page cache, שאפשר לפנות. צריך להסתכל על עמודת available, על פעילות swap (si/so ב-vmstat), ואם היו OOM kills ב-dmesg." }
    },
    {
      q: { en: "What's the difference between RSS and VSZ?", he: "מה ההבדל בין RSS ל-VSZ?" },
      a: { en: "VSZ is the total virtual address space mapped by the process, including untouched allocations and shared libraries. RSS is how much is physically resident in RAM. RSS is what consumes real memory; VSZ is mostly bookkeeping.", he: "VSZ הוא כל ה-virtual address space שהתהליך מיפה, כולל הקצאות שלא נגעו בהן וספריות משותפות. RSS זה כמה נמצא פיזית ב-RAM. RSS הוא מה שצורך זיכרון אמיתי; VSZ זה בעיקר הנהלת חשבונות." }
    },
    {
      q: { en: "A pod restarts every few hours with exit code 137. How do you investigate?", he: "Pod עושה restart כל כמה שעות עם exit code 137. איך חוקרים?" },
      a: { en: "137 = 128 + SIGKILL(9). Check kubectl describe pod for 'OOMKilled'. Graph working-set memory over time: a sawtooth climbing to the limit suggests a leak (take heap profiles); a flat line near the limit means the limit is simply too low for the workload.", he: "137 = 128 + SIGKILL(9). לבדוק ב-kubectl describe pod אם כתוב OOMKilled. לשרטט working set לאורך זמן: מסור שמטפס עד ה-limit מרמז על דליפה (לקחת heap profiles); קו שטוח צמוד ל-limit אומר שה-limit פשוט נמוך מדי לעומס." }
    }
  ],
  quiz: [
    {
      q: { en: "free -h shows: free 400Mi, buff/cache 21Gi, available 20Gi. What's the right conclusion?", he: "free -h מראה: free 400Mi, buff/cache 21Gi, available 20Gi. מה המסקנה הנכונה?" },
      options: [
        { en: "The server is about to OOM — add RAM", he: "השרת עומד לחטוף OOM — צריך להוסיף RAM" },
        { en: "Run 'echo 3 > /proc/sys/vm/drop_caches' to free memory", he: "להריץ drop_caches כדי לשחרר זיכרון" },
        { en: "There's ~20 GiB effectively available; the cache is doing its job", he: "יש בפועל כ-20 GiB זמינים; ה-cache עושה את העבודה שלו" },
        { en: "Swap is too small", he: "ה-swap קטן מדי" }
      ],
      answer: 2,
      explain: { en: "Page cache is reclaimable on demand. 'available' estimates what apps can actually get. Dropping caches just makes the next reads slower.", he: "Page cache משתחרר לפי דרישה. available מעריך כמה אפליקציות באמת יכולות לקבל. לזרוק cache רק יאט את הקריאות הבאות." }
    },
    {
      q: { en: "A container exits with code 137. Which is the most likely cause?", he: "קונטיינר יוצא עם קוד 137. מה הסיבה הסבירה ביותר?" },
      options: [
        { en: "It received SIGKILL — commonly from the OOM killer at the memory limit", he: "הוא קיבל SIGKILL — בדרך כלל מה-OOM killer כשהגיע ל-memory limit" },
        { en: "It received SIGTERM and shut down gracefully", he: "הוא קיבל SIGTERM ונסגר יפה" },
        { en: "The image could not be pulled", he: "לא הצליחו למשוך את ה-image" },
        { en: "The CPU limit was exceeded", he: "הוא עבר את ה-CPU limit" }
      ],
      answer: 0,
      explain: { en: "Exit codes above 128 mean 'killed by signal (code - 128)'. 137 - 128 = 9 = SIGKILL. CPU limits throttle, they never kill. SIGTERM would be 143.", he: "קוד יציאה מעל 128 אומר 'נהרג ע\"י signal מספר (קוד פחות 128)'. 137 פחות 128 = 9 = SIGKILL. CPU limit עושה throttling, לא הורג. SIGTERM היה נותן 143." }
    },
    {
      q: { en: "Which metric best reflects real memory pressure from a single process?", he: "איזו מטריקה משקפת הכי טוב לחץ זיכרון אמיתי של תהליך בודד?" },
      options: [
        { en: "VSZ (virtual size)", he: "VSZ (גודל וירטואלי)" },
        { en: "RSS (resident set size)", he: "RSS (resident set size)" },
        { en: "The total of malloc() calls made", he: "סכום כל קריאות ה-malloc()" },
        { en: "Swap total on the host", he: "סך ה-swap על ה-host" }
      ],
      answer: 1,
      explain: { en: "RSS is what's physically in RAM. Allocations aren't backed by RAM until touched, and VSZ includes reserved/shared mappings.", he: "RSS זה מה שנמצא פיזית ב-RAM. הקצאות לא מגובות ב-RAM עד שנוגעים בהן, ו-VSZ כולל מיפויים שמורים ומשותפים." }
    }
  ],
  playground: "resources",
  related: ["cpu", "processes-linux", "k8s-resources", "container-internals"]
});

/* ============================== STORAGE & IO ============================== */
INFRA.lessons.push({
  id: "storage-io",
  track: "foundations",
  order: 3,
  icon: "💾",
  level: 1,
  minutes: 13,
  title: { en: "Storage & IO: IOPS, throughput, latency", he: "Storage ו-IO: IOPS, throughput ו-latency" },
  tldr: {
    en: "Disks are judged on three different axes — IOPS (how many ops), throughput (how many MB/s) and latency (how long each op takes) — and the cloud bills and throttles you on all three.",
    he: "דיסקים נמדדים בשלושה צירים שונים — IOPS (כמה פעולות), throughput (כמה MB/s) ו-latency (כמה זמן כל פעולה) — והענן מחייב ומגביל אותך על שלושתם."
  },
  intro: {
    en: `<p>An application moves to the cloud, and for a few weeks everything is fine. Then a big sale begins, and every order takes ages to save. The database server has CPU to spare and plenty of memory. "The disk is an SSD," somebody says, "so it can't be the disk."</p>
<p>It can. A disk can be fast in one way and slow in another, and in the cloud it also has limits that you chose, perhaps without noticing, when you created it. In this lesson we'll learn the three numbers that describe any disk, see which kind of storage fits which job, and end with the output that shows exactly what happened to that database.</p>`,
    he: `<p>אפליקציה עוברת לענן, ובמשך כמה שבועות הכול בסדר. ואז מתחיל מבצע גדול, וכל הזמנה נשמרת לאט להחריד. לשרת של ה-database יש CPU פנוי והרבה זיכרון. "הדיסק הוא SSD", מישהו אומר, "אז זה לא יכול להיות הדיסק".</p>
<p>זה יכול. דיסק יכול להיות מהיר במובן אחד ואיטי במובן אחר, ובענן יש לו גם מגבלות שבחרת, אולי בלי לשים לב, כשיצרת אותו. בשיעור הזה נכיר את שלושת המספרים שמתארים כל דיסק, נראה איזה סוג של storage מתאים לאיזו עבודה, ונסיים בפלט שמראה בדיוק מה קרה ל-database הזה.</p>`
  },
  analogy: {
    en: "A disk is a post office. IOPS is how many customers the clerks serve per second; throughput is how many kilos of parcels leave per second; latency is how long you personally stand at the counter. A clerk mailing one huge pallet (big sequential write) moves lots of kilos but serves one customer; a line of people each sending a postcard (small random reads) is all about IOPS. An HDD has one clerk who must walk to the shelf for every request; an NVMe has 64 clerks who teleport.",
    he: "דיסק זה סניף דואר. IOPS זה כמה לקוחות הפקידים משרתים בשנייה; throughput זה כמה קילו חבילות יוצאות בשנייה; latency זה כמה זמן אתה אישית עומד מול הדלפק. פקיד ששולח משטח ענק אחד (כתיבה סדרתית גדולה) מזיז המון קילו אבל משרת לקוח אחד; תור של אנשים שכל אחד שולח גלויה (קריאות random קטנות) — זה כולו IOPS. ל-HDD יש פקיד אחד שצריך ללכת למדף בכל בקשה; ל-NVMe יש 64 פקידים שעושים טלפורטציה."
  },
  sections: [
    {
      h: { en: "From a moving arm to parallel queues", he: "מזרוע שזזה לתורים מקבילים" },
      body: {
        en: `<p>It helps to know what is inside the box. An <strong>HDD</strong> has spinning platters and an arm that moves above them. Every time you ask for data in a random place, the arm has to travel there. This is called a <strong>seek</strong>, it takes ~4–10 ms, and it limits the disk to ~100–200 random operations per second (IOPS). When the data lies in one long sequence the arm hardly moves, so sequential reading is decent, ~150–250 MB/s. An HDD is cheap per TB, and still a good home for backups and archives.</p>
<p>An <strong>SATA SSD</strong> has no moving parts. Its latency is ~0.1 ms and it can do tens of thousands of IOPS, but it speaks through SATA, an old interface that stops at ~550 MB/s. An <strong>NVMe SSD</strong> removes that bottleneck. It talks directly over PCIe, with many queues in parallel, and reaches <strong>500K–1M+ IOPS</strong>, 3–7 GB/s and ~20–100 µs of latency.</p>
<p>Here they are side by side. Look at the "Random IOPS" column first, because that's where the difference is most dramatic:</p>
<table><tr><th>Type</th><th>Random IOPS</th><th>Throughput</th><th>Latency</th></tr>
<tr><td>HDD 7200rpm</td><td>~150</td><td>~200 MB/s</td><td>~5–10 ms</td></tr>
<tr><td>SATA SSD</td><td>~50–90K</td><td>~550 MB/s</td><td>~100 µs</td></tr>
<tr><td>NVMe SSD</td><td>~500K–1M</td><td>3–7 GB/s</td><td>~20–100 µs</td></tr></table>
<p>Between the first row and the last there are thousands of times more random operations, but only tens of times more throughput. So "how much faster is it?" has no single answer. It depends on what you do with the disk.</p>
<blockquote>💡 Real world: a single NVMe drive can outrun the network card in front of it. Moving a database from HDD to NVMe can turn a 2-second query into 20 ms without touching the SQL.</blockquote>`,
        he: `<p>כדאי לדעת מה יש בתוך הקופסה. ב-<strong>HDD</strong> יש פלטות מסתובבות וזרוע שזזה מעליהן. בכל פעם שמבקשים נתונים ממקום אקראי, הזרוע צריכה לנסוע לשם. לזה קוראים <strong>seek</strong>, זה לוקח ~4–10 ms, וזה מגביל את הדיסק ל-~100–200 פעולות אקראיות בשנייה (IOPS). כשהנתונים יושבים ברצף אחד ארוך הזרוע כמעט לא זזה, ולכן קריאה סדרתית היא סבירה, ~150–250 MB/s. ה-HDD זול לכל TB, והוא עדיין בית טוב לגיבויים ולארכיון.</p>
<p>ב-<strong>SATA SSD</strong> אין חלקים זזים. ה-latency שלו הוא ~0.1 ms והוא עושה עשרות אלפי IOPS, אבל הוא מדבר דרך SATA, ממשק ישן שנעצר ב-~550 MB/s. ה-<strong>NVMe SSD</strong> מסיר את צוואר הבקבוק הזה. הוא מדבר ישירות על PCIe, עם הרבה תורים במקביל, ומגיע ל-<strong>500K–1M+ IOPS</strong>, ל-3–7 GB/s ול-latency של ~20–100 µs.</p>
<p>הנה הם זה ליד זה. הסתכל קודם על העמודה Random IOPS, כי שם ההבדל הכי דרמטי:</p>
<table><tr><th>סוג</th><th>Random IOPS</th><th>Throughput</th><th>Latency</th></tr>
<tr><td>HDD 7200rpm</td><td>~150</td><td>~200 MB/s</td><td>~5–10 ms</td></tr>
<tr><td>SATA SSD</td><td>~50–90K</td><td>~550 MB/s</td><td>~100 µs</td></tr>
<tr><td>NVMe SSD</td><td>~500K–1M</td><td>3–7 GB/s</td><td>~20–100 µs</td></tr></table>
<p>בין השורה הראשונה לאחרונה יש פי אלפים פעולות אקראיות, אבל רק פי עשרות throughput. לכן לשאלה "פי כמה הוא מהיר יותר?" אין תשובה אחת. זה תלוי במה שאתה עושה עם הדיסק.</p>
<blockquote>💡 מהשטח: דיסק NVMe בודד יכול להיות מהיר יותר מכרטיס הרשת שלפניו. להעביר database מ-HDD ל-NVMe יכול להפוך query של 2 שניות ל-20 ms, בלי לגעת ב-SQL.</blockquote>`
      }
    },
    {
      h: { en: "Three numbers, one formula", he: "שלושה מספרים, נוסחה אחת" },
      body: {
        en: `<p>We've already used the three numbers. <strong>IOPS</strong> is how many operations the disk completes per second, <strong>throughput</strong> is how much data passes per second, and <strong>latency</strong> is how long a single operation takes. The first two are tied together by one formula: <strong>throughput = IOPS × block size</strong>.</p>
<p>Try it with two examples. 10,000 IOPS of 4 KB are 40 MB/s, while only 1,000 IOPS of 1 MB are 1 GB/s. The second disk moves far more data with a tenth of the operations. So before you ask for a "fast disk", ask what your workload looks like:</p>
<ul><li><strong>OLTP databases</strong>, the ones that serve many small transactions, read and write tiny random pages of 8–16 KB. They need IOPS and low latency.</li>
<li><strong>Log ingestion, video, backups and analytics scans</strong> move long sequential streams. They need throughput.</li>
<li><strong>Workloads with a lot of fsync</strong>, such as database commits or Kafka with strict durability, wait for the disk to confirm every write. For them, write latency is what users feel.</li></ul>
<p>In the cloud there is one more thing to know: each of these numbers has a ceiling. On AWS, a <strong>gp3</strong> volume gives a baseline of <strong>3,000 IOPS and 125 MB/s</strong> regardless of its size, and you pay extra for more (up to 80,000 IOPS / 2,000 MB/s). When you reach the ceiling, nothing fails. Requests simply stand in line, and latency climbs from 1 ms to 50 ms.</p>
<blockquote>⚠️ Production tip: when a cloud database suddenly slows down, compare the volume's IOPS and throughput graphs with the limits you provisioned before you blame the code. On older gp2 volumes, check the balance of burst credits too.</blockquote>
<p>Our order system is an OLTP database, so we have a suspect. But first, is a disk even the right place for everything the application stores?</p>`,
        he: `<p>כבר השתמשנו בשלושת המספרים. <strong>IOPS</strong> הוא כמה פעולות הדיסק משלים בשנייה, <strong>throughput</strong> הוא כמה נתונים עוברים בשנייה, ו-<strong>latency</strong> הוא כמה זמן לוקחת פעולה אחת. את שני הראשונים קושרת נוסחה אחת: <strong>throughput = IOPS × block size</strong>.</p>
<p>נסה אותה על שתי דוגמאות. 10,000 IOPS של 4 KB הם 40 MB/s, ואילו רק 1,000 IOPS של 1 MB הם 1 GB/s. הדיסק השני מזיז הרבה יותר נתונים בעשירית מהפעולות. אז לפני שמבקשים "דיסק מהיר", כדאי לשאול איך נראה העומס:</p>
<ul><li><strong>databases מסוג OLTP</strong>, אלה שמשרתים הרבה טרנזקציות קטנות, קוראים וכותבים דפים אקראיים זעירים של 8–16 KB. הם צריכים IOPS ו-latency נמוך.</li>
<li><strong>קליטת לוגים, וידאו, גיבויים וסריקות analytics</strong> מזיזים זרמים סדרתיים ארוכים. הם צריכים throughput.</li>
<li><strong>עומסים עם הרבה fsync</strong>, כמו commits של database או Kafka עם durability קשיח, מחכים שהדיסק יאשר כל כתיבה. אצלם, ה-latency של הכתיבה הוא מה שהמשתמשים מרגישים.</li></ul>
<p>בענן יש עוד דבר שצריך לדעת: לכל אחד מהמספרים האלה יש תקרה. ב-AWS, כונן <strong>gp3</strong> נותן בסיס של <strong>3,000 IOPS ו-125 MB/s</strong> בלי קשר לגודל שלו, ומשלמים בנפרד על יותר (עד 80,000 IOPS / 2,000 MB/s). כשמגיעים לתקרה, שום דבר לא נכשל. הבקשות פשוט עומדות בתור, וה-latency מטפס מ-1 ms ל-50 ms.</p>
<blockquote>⚠️ טיפ לפרודקשן: כש-database בענן פתאום מאט, השווה את גרפי ה-IOPS וה-throughput של ה-volume למגבלות שהקצית, לפני שאתה מאשים את הקוד. בכונני gp2 ישנים בדוק גם את היתרה של ה-burst credits.</blockquote>
<p>מערכת ההזמנות שלנו היא database מסוג OLTP, אז יש לנו חשוד. אבל קודם, האם דיסק הוא בכלל המקום הנכון לכל מה שהאפליקציה שומרת?</p>`
      }
    },
    {
      h: { en: "A disk, a shared folder, or a URL?", he: "דיסק, תיקייה משותפת או URL?" },
      body: {
        en: `<p>Cloud providers offer dozens of storage products, but nearly all of them belong to one of three families. The easiest way to tell them apart is to ask what your code sees.</p>
<p>With <strong>block storage</strong> (EBS, Azure Disk, a local NVMe) it sees a raw disk. The operating system puts a filesystem on it and owns it, and usually only <strong>one machine at a time</strong> can be attached. In return you get the lowest latency and a real POSIX filesystem, which is what a database needs.</p>
<p>With <strong>file storage</strong> (NFS, EFS, Azure Files, SMB) it sees a shared folder. Many machines mount the same directory over the network, which is convenient for shared uploads and legacy applications. The price is that every operation is a network round trip. Work with a lot of metadata, such as millions of small files or <code>ls</code> on a huge directory, becomes slow.</p>
<p>With <strong>object storage</strong> (S3, GCS, Azure Blob) it sees a URL. You send <code>PUT /bucket/photos/cat.jpg</code> over HTTP, and the whole object is stored under that key. There is no editing in place, there are no real directories, and each request takes tens of ms. But it's effectively infinite, durable to 11 nines, cheap (~$0.023/GB-month for S3 Standard) and serves huge numbers of requests in parallel.</p>
<blockquote>💡 Real world: the default cloud-native arrangement uses two of them. Stateless application containers, a managed database on block storage, and user uploads and backups in object storage. NFS is the choice for "we have a legacy app".</blockquote>
<p>So the orders belong on block storage, and that's where they are. It's time to look at the disk itself.</p>`,
        he: `<p>ספקי הענן מציעים עשרות מוצרי storage, אבל כמעט כולם שייכים לאחת משלוש משפחות. הדרך הקלה להבדיל ביניהן היא לשאול מה הקוד שלך רואה.</p>
<p>ב-<strong>block storage</strong> (EBS, Azure Disk, NVMe מקומי) הוא רואה דיסק גולמי. מערכת ההפעלה שמה עליו filesystem ומחזיקה בו, ובדרך כלל רק <strong>מכונה אחת בכל פעם</strong> יכולה להיות מחוברת. בתמורה מקבלים את ה-latency הנמוך ביותר ו-filesystem אמיתי של POSIX, וזה מה ש-database צריך.</p>
<p>ב-<strong>file storage</strong> (NFS, EFS, Azure Files, SMB) הוא רואה תיקייה משותפת. הרבה מכונות עושות mount לאותה תיקייה דרך הרשת, וזה נוח לקבצים שמשתמשים מעלים ולאפליקציות legacy. המחיר הוא שכל פעולה היא round trip ברשת. עבודה עם הרבה metadata, כמו מיליוני קבצים קטנים או <code>ls</code> על תיקייה ענקית, נהיית איטית.</p>
<p>ב-<strong>object storage</strong> (S3, GCS, Azure Blob) הוא רואה URL. שולחים <code>PUT /bucket/photos/cat.jpg</code> ב-HTTP, והאובייקט כולו נשמר תחת ה-key הזה. אין עריכה במקום, אין באמת תיקיות, וכל בקשה לוקחת עשרות ms. אבל הוא בפועל אינסופי, עם durability של 11 תשיעיות, זול (~$0.023 ל-GB לחודש ב-S3 Standard) ומשרת כמויות עצומות של בקשות במקביל.</p>
<blockquote>💡 מהשטח: הסידור הרגיל ב-cloud-native משתמש בשתיים מהן. קונטיינרים stateless לאפליקציה, database מנוהל על block storage, וקבצים של משתמשים וגיבויים ב-object storage. NFS הוא הבחירה של "יש לנו אפליקציית legacy".</blockquote>
<p>אז המקום של ההזמנות הוא block storage, ושם הן באמת נמצאות. הגיע הזמן להסתכל על הדיסק עצמו.</p>`
      }
    },
    {
      h: { en: "Back to the slow orders: what the disk says", he: "חזרה להזמנות האיטיות: מה הדיסק מספר" },
      body: {
        en: `<p>Between your application and the device sits a <strong>filesystem</strong> (ext4, XFS, btrfs, ZFS). It turns a block device into files and directories, tracks free space, and keeps a <strong>journal</strong> so that a crash doesn't corrupt its metadata. ext4 is the safe default. XFS does especially well with big files and parallel IO, and it's the default on RHEL.</p>
<p>Filesystems have two classic traps, and in both of them "the disk is full" although it doesn't look full. In the first, you run out of <strong>inodes</strong>, the records that describe files. Millions of tiny files can use them all while <code>df -h</code> still says 40% free, so check <code>df -i</code> too. In the second, a file was deleted but a process still holds it open, and the space isn't returned. <code>lsof +L1</code> finds those files.</p>
<p>Our database had space, though. What it had was slow writes, and the first hint for that is <strong>iowait</strong>, shown as <code>wa</code> in top and vmstat. It's the percentage of time when the CPU had nothing to do <em>while</em> disk IO was still outstanding. High iowait means the CPUs are bored, waiting for the disk.</p>
<p>To confirm it, run <code>iostat -x 1</code>. Look at <code>r_await</code> and <code>w_await</code> (ms per request), at <code>aqu-sz</code> (the length of the queue) and at <code>%util</code>:</p>
<pre>$ iostat -x 1
Device   r/s    w/s   rkB/s   wkB/s  r_await w_await aqu-sz %util
nvme0n1  12.0 2950.0   96.0 23600.0    0.4    38.2   112.7  99.8</pre>
<p>Reads are fine at 0.4 ms. Every write waits 38 ms, and ~113 requests stand in the queue. Now look at the number of writes per second: 2950, just below 3,000. That's the baseline of a gp3 volume, so the disk isn't broken. It has most likely reached the limit we gave it, and the sale pushed it there.</p>
<p>The fix is to provision more IOPS, or to write less often. The lesson is wider: ask <em>which</em> of the three numbers ran out. How many operations, how much data, or how long each one takes?</p>
<p>To practise finding such a bottleneck on a live server, continue to <a href="#/lesson/linux-toolkit">the Linux toolkit</a>. To see how a disk compares with memory and with the network, continue to <a href="#/lesson/latency-numbers">the latency numbers</a>.</p>`,
        he: `<p>בין האפליקציה שלך למכשיר עצמו יושב <strong>filesystem</strong> (ext4, XFS, btrfs, ZFS). הוא הופך block device לקבצים ולתיקיות, עוקב אחרי המקום הפנוי, ומחזיק <strong>journal</strong> כדי שקריסה לא תשחית את ה-metadata שלו. ext4 הוא ברירת המחדל הבטוחה. XFS טוב במיוחד עם קבצים גדולים ו-IO מקבילי, והוא ברירת המחדל ב-RHEL.</p>
<p>ל-filesystems יש שתי מלכודות קלאסיות, ובשתיהן "הדיסק מלא" למרות שהוא לא נראה מלא. בראשונה נגמרים ה-<strong>inodes</strong>, הרשומות שמתארות קבצים. מיליוני קבצים זעירים יכולים לגמור את כולם בזמן ש-<code>df -h</code> עדיין מראה 40% פנוי, ולכן בודקים גם <code>df -i</code>. בשנייה, קובץ נמחק אבל תהליך עדיין מחזיק אותו פתוח, והמקום לא חוזר. <code>lsof +L1</code> מוצא את הקבצים האלה.</p>
<p>אבל ל-database שלנו היה מקום. מה שהיה לו זה כתיבות איטיות, והרמז הראשון לזה הוא <strong>iowait</strong>, שמופיע כ-<code>wa</code> ב-top וב-vmstat. זה אחוז הזמן שבו ל-CPU לא היה מה לעשות <em>בזמן</em> שפעולות IO לדיסק עדיין היו פתוחות. iowait גבוה אומר שה-CPUs משועממים ומחכים לדיסק.</p>
<p>כדי לאמת, הרץ <code>iostat -x 1</code>. הסתכל על <code>r_await</code> ועל <code>w_await</code> (כמה ms לבקשה), על <code>aqu-sz</code> (אורך התור) ועל <code>%util</code>:</p>
<pre>$ iostat -x 1
Device   r/s    w/s   rkB/s   wkB/s  r_await w_await aqu-sz %util
nvme0n1  12.0 2950.0   96.0 23600.0    0.4    38.2   112.7  99.8</pre>
<p>הקריאות בסדר, 0.4 ms. כל כתיבה מחכה 38 ms, ובתור עומדות ~113 בקשות. עכשיו הסתכל על מספר הכתיבות בשנייה: 2950, קצת מתחת ל-3,000. זה הבסיס של כונן gp3, כלומר הדיסק לא מקולקל. כנראה שהוא הגיע למגבלה שאנחנו נתנו לו, והמבצע דחף אותו לשם.</p>
<p>התיקון הוא להקצות יותר IOPS, או לכתוב בתדירות נמוכה יותר. הלקח רחב יותר: שאל <em>איזה</em> משלושת המספרים נגמר. כמה פעולות, כמה נתונים, או כמה זמן לוקחת כל אחת?</p>
<p>כדי לתרגל איך מוצאים צוואר בקבוק כזה על שרת חי, המשך אל <a href="#/lesson/linux-toolkit">ארגז הכלים של Linux</a>. כדי לראות איפה הדיסק עומד לעומת הזיכרון והרשת, המשך אל <a href="#/lesson/latency-numbers">מספרי ה-latency</a>.</p>`
      }
    }
  ],
  diagram: `  throughput = IOPS x block size

  4 KB  x 10,000 IOPS =  40 MB/s   (OLTP database: IOPS-bound)
  1 MB  x  1,000 IOPS = 1 GB/s     (backup / video: throughput-bound)

  app -> page cache -> filesystem (ext4/XFS) -> block device -> [ HDD | SSD | NVMe | EBS over network ]`,
  handsOn: [
    { cmd: "lsblk -o NAME,SIZE,ROTA,TYPE,MOUNTPOINT", what: { en: "List disks; ROTA=1 means a spinning HDD, 0 means SSD/NVMe.", he: "לראות דיסקים; ROTA=1 זה HDD מסתובב, 0 זה SSD/NVMe." } },
    { cmd: "df -h && df -i", what: { en: "Check free space AND free inodes — both can run out.", he: "לבדוק מקום פנוי וגם inodes פנויים — שניהם יכולים להיגמר." } },
    { cmd: "iostat -x 1 5", what: { en: "Per-device IOPS, await (latency) and %util. (Package: sysstat.)", he: "IOPS, await (latency) ו-%util לכל דיסק. (חבילה: sysstat.)" } },
    { cmd: "fio --name=randread --rw=randread --bs=4k --size=512M --iodepth=32 --ioengine=libaio --direct=1 --runtime=20", what: { en: "Benchmark random 4K read IOPS and latency, bypassing the page cache.", he: "benchmark ל-IOPS ול-latency של קריאות random בגודל 4K, בלי page cache." } }
  ],
  mnemonic: {
    en: "\"How MANY, how MUCH, how LONG\" — IOPS, throughput, latency. And: Block = a disk, File = a shared folder, Object = a URL.",
    he: "\"כמה פעמים, כמה כמות, כמה זמן\" — IOPS, throughput, latency. ובנוסף: Block = דיסק, File = תיקייה משותפת, Object = URL."
  },
  pitfalls: [
    { en: "Benchmarking with dd or cp and getting amazing numbers — you measured the page cache, not the disk. Use fio with --direct=1.", he: "לעשות benchmark עם dd או cp ולקבל מספרים מדהימים — מדדת את ה-page cache, לא את הדיסק. תשתמש ב-fio עם --direct=1." },
    { en: "Buying a bigger volume for a throughput problem on gp3 — size doesn't raise gp3 IOPS/throughput; you provision them separately.", he: "לקנות volume גדול יותר בשביל בעיית throughput ב-gp3 — הגודל לא מעלה IOPS/throughput ב-gp3; מקצים אותם בנפרד." },
    { en: "Running a database on NFS/EFS. Network latency per op and weak locking semantics make it slow at best and corrupt at worst.", he: "להריץ דאטאבייס על NFS/EFS. ה-latency של הרשת לכל פעולה וסמנטיקת locking חלשה הופכים את זה לאיטי במקרה הטוב ולמושחת במקרה הרע." },
    { en: "Treating object storage like a filesystem (appending to files, renaming 'directories'). A rename in S3 is copy + delete of every object.", he: "להתייחס ל-object storage כמו ל-filesystem (append לקבצים, rename ל'תיקיות'). rename ב-S3 זה copy + delete של כל אובייקט." }
  ],
  interview: [
    {
      q: { en: "What's the relationship between IOPS and throughput?", he: "מה הקשר בין IOPS ל-throughput?" },
      a: { en: "Throughput = IOPS × IO size. Small random IO (databases) exhausts IOPS long before bandwidth; large sequential IO (backups, streaming) exhausts bandwidth with few ops. You size storage on whichever the workload hits first, and latency tells you whether requests are queueing.", he: "Throughput = IOPS × גודל IO. IO רנדומלי קטן (דאטאבייסים) גומר את ה-IOPS הרבה לפני רוחב הפס; IO סדרתי גדול (גיבויים, streaming) גומר את רוחב הפס עם מעט פעולות. מתכננים storage לפי מה שהעומס פוגע בו קודם, וה-latency אומר אם בקשות עומדות בתור." }
    },
    {
      q: { en: "When would you choose block vs file vs object storage?", he: "מתי תבחר block, file או object storage?" },
      a: { en: "Block for single-host low-latency needs like databases. File (NFS/EFS) when several hosts need a shared POSIX directory. Object (S3) for large amounts of unstructured data accessed over HTTP — media, backups, data lakes, static assets — where scale, durability and cost beat latency.", he: "Block לצרכים של host בודד עם latency נמוך, כמו דאטאבייס. File (NFS/EFS) כשכמה hosts צריכים תיקיית POSIX משותפת. Object (S3) לכמויות גדולות של דאטה לא מובנה שניגשים אליו ב-HTTP — מדיה, גיבויים, data lakes, קבצים סטטיים — כשסקייל, durability ועלות חשובים יותר מ-latency." }
    }
  ],
  quiz: [
    {
      q: { en: "A volume does 2,000 IOPS with 64 KB requests. What's its throughput?", he: "Volume עושה 2,000 IOPS עם בקשות של 64 KB. מה ה-throughput?" },
      options: [
        { en: "~2 MB/s", he: "~2 MB/s" },
        { en: "~128 MB/s", he: "~128 MB/s" },
        { en: "~64 MB/s", he: "~64 MB/s" },
        { en: "~1 GB/s", he: "~1 GB/s" }
      ],
      answer: 1,
      explain: { en: "2,000 × 64 KB = 128,000 KB/s ≈ 128 MB/s — right around gp3's default 125 MB/s cap.", he: "2,000 × 64 KB = 128,000 KB/s ≈ 128 MB/s — בדיוק ליד התקרה הדיפולטית של gp3 ב-125 MB/s." }
    },
    {
      q: { en: "df -h shows 40% free but writes fail with 'No space left on device'. Most likely?", he: "df -h מראה 40% פנוי אבל כתיבות נכשלות עם 'No space left on device'. מה הכי סביר?" },
      options: [
        { en: "The disk is failing", he: "הדיסק מתקלקל" },
        { en: "The page cache is full", he: "ה-page cache מלא" },
        { en: "Swap is full", he: "ה-swap מלא" },
        { en: "The filesystem ran out of inodes (too many small files)", he: "נגמרו ל-filesystem ה-inodes (יותר מדי קבצים קטנים)" }
      ],
      answer: 3,
      explain: { en: "Every file needs an inode. Millions of tiny files (sessions, cache entries) can exhaust them while bytes remain. Check df -i.", he: "כל קובץ צריך inode. מיליוני קבצים קטנטנים (sessions, cache) יכולים לגמור אותם כשעוד יש בייטים. תבדוק df -i." }
    },
    {
      q: { en: "Which workload is most sensitive to write latency (fsync time)?", he: "איזה עומס הכי רגיש ל-write latency (זמן fsync)?" },
      options: [
        { en: "A transactional database committing every order", he: "דאטאבייס טרנזקציוני שעושה commit לכל הזמנה" },
        { en: "Nightly backup copying a 500 GB file", he: "גיבוי לילי שמעתיק קובץ של 500 GB" },
        { en: "Serving static images from S3", he: "הגשת תמונות סטטיות מ-S3" },
        { en: "A batch job reading Parquet files", he: "batch job שקורא קבצי Parquet" }
      ],
      answer: 0,
      explain: { en: "Each commit must be durable on disk before acknowledging, so every user request pays the fsync latency. Backups and scans care about throughput.", he: "כל commit חייב להיות שמור בדיסק לפני שמאשרים, אז כל בקשת משתמש משלמת את ה-latency של ה-fsync. גיבויים וסריקות מתעניינים ב-throughput." }
    }
  ],
  related: ["memory", "linux-toolkit", "latency-numbers"]
});

/* ============================== PROCESSES ============================== */
INFRA.lessons.push({
  id: "processes-linux",
  track: "foundations",
  order: 4,
  icon: "⚙️",
  level: 2,
  minutes: 15,
  title: { en: "Processes, signals & graceful shutdown", he: "תהליכים, signals ו-graceful shutdown" },
  tldr: {
    en: "A process is a running program with its own memory, PID and file descriptors; how it reacts to SIGTERM decides whether your deploys drop requests.",
    he: "תהליך הוא תוכנית רצה עם זיכרון, PID ו-file descriptors משלו; איך הוא מגיב ל-SIGTERM קובע אם ה-deploys שלך מפילים בקשות."
  },
  intro: {
    en: `<p>Every deploy of your service has the same two symptoms. A few users get a 502 error, always during the rollout and never at any other time. And each old Pod takes exactly 30 seconds to disappear, as if somebody were counting.</p>
<p>Somebody is. When Kubernetes wants a process to stop, it asks politely, waits, and then stops asking. Your application never answered the polite request, perhaps because it never heard it. In this lesson we'll see what a process is, how it receives messages, why the first process in a container is special, and what to change so that a deploy goes unnoticed.</p>`,
    he: `<p>בכל deploy של השירות שלך חוזרים אותם שני סימפטומים. כמה משתמשים מקבלים שגיאת 502, תמיד בזמן ה-rollout ואף פעם לא בזמן אחר. וכל Pod ישן לוקח בדיוק 30 שניות להיעלם, כאילו מישהו סופר.</p>
<p>מישהו באמת סופר. כש-Kubernetes רוצה שתהליך ייעצר, הוא מבקש יפה, מחכה, ואז מפסיק לבקש. האפליקציה שלך אף פעם לא ענתה לבקשה המנומסת, אולי כי היא בכלל לא שמעה אותה. בשיעור הזה נראה מה זה תהליך, איך הוא מקבל הודעות, למה התהליך הראשון בקונטיינר מיוחד, ומה לשנות כדי שאף אחד לא ישים לב ל-deploy.</p>`
  },
  analogy: {
    en: "A process is a restaurant; threads are the waiters sharing the same kitchen and fridge. SIGTERM is the manager saying 'we close in 30 seconds — finish the tables you're serving, take no new ones.' SIGKILL is the fire marshal cutting the power mid-meal. PID 1 is the owner: if the owner leaves, the whole restaurant shuts down — and the owner is also responsible for clearing out the ghosts of dead customers (zombies).",
    he: "תהליך זה מסעדה; ה-threads הם המלצרים שחולקים את אותו מטבח ואותו מקרר. SIGTERM זה המנהל שאומר 'סוגרים בעוד 30 שניות — תסיימו את השולחנות שאתם מגישים, לא לוקחים חדשים.' SIGKILL זה כבאי שמנתק את החשמל באמצע הארוחה. PID 1 הוא הבעלים: אם הוא הולך, כל המסעדה נסגרת — והוא גם אחראי לפנות את רוחות הרפאים של לקוחות מתים (zombies)."
  },
  sections: [
    {
      h: { en: "The restaurant and its waiters", he: "המסעדה והמלצרים שלה" },
      body: {
        en: `<p>A <strong>process</strong> is a running instance of a program. It has its own virtual memory, its own number (PID), its own open file descriptors, environment and user. Processes are isolated from each other, so when one crashes it doesn't damage its neighbour. That isolation has a price: creating a process (<code>fork()</code> + <code>exec()</code>) costs more, and two processes that want to share data need a channel between them, such as a pipe, a socket or shared memory. The general name for these channels is IPC.</p>
<p>A <strong>thread</strong> is a path of execution <em>inside</em> a process. All the threads of a process share its heap and file descriptors, and each has its own registers and stack (typically 1–8 MB reserved). They are cheap to create and can share data immediately. The other side of that coin is that they also share trouble: a segfault in one thread takes all of them down, and a data race can corrupt what everyone is using.</p>
<p>Linux itself hardly cares about the difference. For the kernel, a thread is just a "task" that shares memory with its siblings. You can see threads one by one with <code>ps -eLf</code> or <code>top -H</code>.</p>
<p>You, however, should care, because your language has already chosen for you. Python and Node run your code on one thread per process (because of the GIL and the event loop), so you grow by adding <strong>more processes</strong>: gunicorn workers, Node cluster or simply more Pods. Go and Java use many threads inside one process. Nginx runs one master and a worker process per core.</p>
<p>Whichever way you choose, sooner or later somebody will want the process to stop. How do you tell that to a running program?</p>`,
        he: `<p><strong>תהליך</strong> הוא מופע רץ של תוכנית. יש לו זיכרון וירטואלי משלו, מספר משלו (PID), ו-file descriptors פתוחים, environment ו-user משלו. התהליכים מבודדים זה מזה, ולכן כשאחד קורס הוא לא פוגע בשכן. לבידוד הזה יש מחיר: ליצור תהליך (<code>fork()</code> + <code>exec()</code>) עולה יותר, ושני תהליכים שרוצים לחלוק נתונים צריכים ערוץ ביניהם, כמו pipe, socket או shared memory. השם הכללי לערוצים האלה הוא IPC.</p>
<p><strong>Thread</strong> הוא מסלול ריצה <em>בתוך</em> תהליך. כל ה-threads של תהליך חולקים את ה-heap ואת ה-file descriptors שלו, ולכל אחד יש registers ו-stack משלו (בדרך כלל 1–8 MB שמורים). הם זולים ליצירה ויכולים לחלוק נתונים מיד. הצד השני של המטבע הוא שהם חולקים גם צרות: segfault ב-thread אחד מפיל את כולם, ו-data race יכול להשחית את מה שכולם משתמשים בו.</p>
<p>ל-Linux עצמו ההבדל כמעט לא משנה. מבחינת ה-kernel, thread הוא פשוט "task" שחולק זיכרון עם האחים שלו. אפשר לראות את ה-threads אחד אחד עם <code>ps -eLf</code> או <code>top -H</code>.</p>
<p>לך זה דווקא משנה, כי השפה שלך כבר בחרה בשבילך. Python ו-Node מריצים את הקוד שלך על thread אחד לכל תהליך (בגלל ה-GIL וה-event loop), ולכן גדלים על ידי הוספת <strong>עוד תהליכים</strong>: gunicorn workers, Node cluster או פשוט עוד Pods. Go ו-Java משתמשים בהרבה threads בתוך תהליך אחד. Nginx מריץ master אחד ו-worker process לכל ליבה.</p>
<p>בכל דרך שתבחר, במוקדם או במאוחר מישהו ירצה שהתהליך ייעצר. איך אומרים את זה לתוכנית שרצה?</p>`
      }
    },
    {
      h: { en: "\"Please stop\" and \"stop now\"", he: "\"בבקשה תעצור\" ו\"תעצור עכשיו\"" },
      body: {
        en: `<p>Linux talks to running processes with <strong>signals</strong>, tiny messages that arrive at any moment. Four of them cover almost everything you'll meet:</p>
<ul><li><code>SIGTERM (15)</code> means "please stop". A program can catch it and finish properly. It's the polite default of <code>kill</code>, <code>docker stop</code> and Kubernetes.</li>
<li><code>SIGKILL (9)</code> means "die now". It can't be caught or ignored. The kernel simply removes the process.</li>
<li><code>SIGINT (2)</code> is what Ctrl+C sends.</li>
<li><code>SIGHUP (1)</code> often means "reload your config", for example in nginx.</li></ul>
<p>Now we can read what happens when Kubernetes stops a Pod. The Pod is marked Terminating and removed from the Service endpoints, so that new traffic goes elsewhere. The <code>preStop</code> hook runs, if there is one. Then comes SIGTERM, and Kubernetes waits up to <code>terminationGracePeriodSeconds</code>, <strong>30s</strong> by default. Whoever is still alive after that gets SIGKILL. Here is our mysterious counter.</p>
<p>An application that behaves well uses this time. On SIGTERM it stops accepting new connections, finishes the requests it already has, flushes its buffers, closes its database pools and exits with 0. In Node.js that's only a few lines:</p>
<pre>// Node.js
process.on('SIGTERM', () =&gt; {
  server.close(() =&gt; { db.end(); process.exit(0); });
  setTimeout(() =&gt; process.exit(1), 25000).unref(); // safety net
});</pre>
<p><code>server.close</code> stops accepting connections and calls the function when the last request is done. The timer is a safety net: if some request never ends, the process exits by itself after 25 seconds, before Kubernetes loses patience.</p>
<blockquote>⚠️ Production tip: the removal from the endpoints is asynchronous, so traffic can keep arriving for a few seconds after SIGTERM. A common fix is <code>preStop: sleep 5</code>, which gives the news time to spread before the application starts closing.</blockquote>
<p>So you add the handler, deploy, and the Pod still takes 30 seconds. The code is right, and nobody calls it. How can that be?</p>`,
        he: `<p>Linux מדבר עם תהליכים שרצים בעזרת <strong>signals</strong>, הודעות זעירות שמגיעות בכל רגע. ארבע מהן מכסות כמעט כל מה שתפגוש:</p>
<ul><li><code>SIGTERM (15)</code> אומר "בבקשה תעצור". תוכנית יכולה לתפוס אותו ולסיים כמו שצריך. זו ברירת המחדל המנומסת של <code>kill</code>, של <code>docker stop</code> ושל Kubernetes.</li>
<li><code>SIGKILL (9)</code> אומר "מת עכשיו". אי אפשר לתפוס אותו או להתעלם ממנו. ה-kernel פשוט מסלק את התהליך.</li>
<li><code>SIGINT (2)</code> הוא מה ש-Ctrl+C שולח.</li>
<li><code>SIGHUP (1)</code> אומר הרבה פעמים "טען את ה-config מחדש", למשל ב-nginx.</li></ul>
<p>עכשיו אפשר לקרוא מה קורה כש-Kubernetes עוצר Pod. ה-Pod מסומן כ-Terminating ומוסר מה-endpoints של ה-Service, כדי ש-traffic חדש ילך למקום אחר. ה-hook של <code>preStop</code> רץ, אם יש כזה. אחר כך מגיע SIGTERM, ו-Kubernetes מחכה עד <code>terminationGracePeriodSeconds</code>, כברירת מחדל <strong>30 שניות</strong>. מי שעדיין חי אחרי זה מקבל SIGKILL. הנה המונה המסתורי שלנו.</p>
<p>אפליקציה שמתנהגת יפה מנצלת את הזמן הזה. כשמגיע SIGTERM היא מפסיקה לקבל חיבורים חדשים, מסיימת את הבקשות שכבר אצלה, עושה flush לבאפרים, סוגרת את ה-pools של ה-database ויוצאת עם 0. ב-Node.js אלה רק כמה שורות:</p>
<pre>// Node.js
process.on('SIGTERM', () =&gt; {
  server.close(() =&gt; { db.end(); process.exit(0); });
  setTimeout(() =&gt; process.exit(1), 25000).unref(); // safety net
});</pre>
<p>הפונקציה <code>server.close</code> מפסיקה לקבל חיבורים, וקוראת לפונקציה שנתנו לה כשהבקשה האחרונה מסתיימת. ה-timer הוא רשת ביטחון: אם יש בקשה שלא נגמרת, התהליך יוצא מעצמו אחרי 25 שניות, לפני שנגמרת ל-Kubernetes הסבלנות.</p>
<blockquote>⚠️ טיפ לפרודקשן: ההסרה מה-endpoints היא אסינכרונית, ולכן traffic יכול להמשיך להגיע כמה שניות אחרי ה-SIGTERM. פתרון נפוץ הוא <code>preStop: sleep 5</code>, שנותן לחדשות זמן להתפשט לפני שהאפליקציה מתחילה להיסגר.</blockquote>
<p>אז הוספת את ה-handler, עשית deploy, וה-Pod עדיין לוקח 30 שניות. הקוד נכון, ואף אחד לא קורא לו. איך זה יכול להיות?</p>`
      }
    },
    {
      h: { en: "The first process has special duties", he: "לתהליך הראשון יש תפקידים מיוחדים" },
      body: {
        en: `<p>The process with number 1 isn't like the others. On a regular host <strong>PID 1</strong> is <code>systemd</code>. Inside a container it's <em>whatever you started</em>, usually your application, and it inherits two unusual rules.</p>
<p>The first is about signals. For an ordinary process, a SIGTERM without a handler ends the process. For PID 1 the kernel doesn't apply that default, so if your application doesn't handle SIGTERM explicitly, it <strong>ignores it</strong>, and is killed when the grace period ends.</p>
<p>The second rule is about children. When a process dies, somebody has to collect its exit status. Until then it stays in the process table as a <strong>zombie</strong>. PID 1 is responsible for collecting (<em>reaping</em>) the orphans, and most applications were never written to do that.</p>
<p>Often the application isn't even PID 1, and this is the trap in our story. If the Dockerfile uses the shell form, <code>CMD node server.js</code>, then <code>/bin/sh</code> becomes PID 1, and it doesn't pass SIGTERM on. Your careful handler sits in a child process that hears nothing. The exec form, <code>CMD ["node","server.js"]</code>, runs your application directly. If you also need somebody to collect zombies, use <code>docker run --init</code> or <code>tini</code>, a tiny program that plays PID 1 for you.</p>
<p>When a process ends, it leaves one number behind, the <strong>exit code</strong>. 0 is success, 1–125 is an error that the application defined, 126 means the file isn't executable, and 127 means the command wasn't found. Above that there is a formula: <strong>128+N means it was killed by signal N</strong>. These three are worth knowing by heart:</p>
<table><tr><th>Code</th><th>Meaning</th></tr>
<tr><td>137</td><td>128+9 SIGKILL — OOMKilled or grace period expired</td></tr>
<tr><td>143</td><td>128+15 SIGTERM — stopped, didn't exit cleanly by itself</td></tr>
<tr><td>139</td><td>128+11 SIGSEGV — segmentation fault</td></tr></table>
<p>So the exit code tells you how the story ended. A 137 after a deploy, without an OOM, says that the application was asked to stop and didn't. A 0 says that it heard you.</p>`,
        he: `<p>התהליך שהמספר שלו הוא 1 לא דומה לאחרים. על host רגיל, <strong>PID 1</strong> הוא <code>systemd</code>. בתוך קונטיינר זה <em>מה שהפעלת</em>, בדרך כלל האפליקציה שלך, והיא מקבלת בירושה שני כללים לא רגילים.</p>
<p>הכלל הראשון קשור ל-signals. אצל תהליך רגיל, SIGTERM בלי handler מסיים את התהליך. ל-PID 1 ה-kernel לא מפעיל את ברירת המחדל הזו, ולכן אם האפליקציה לא מטפלת ב-SIGTERM במפורש, היא <strong>מתעלמת ממנו</strong>, ונהרגת כשנגמר ה-grace period.</p>
<p>הכלל השני קשור לילדים. כשתהליך מת, מישהו צריך לאסוף את ה-exit status שלו. עד אז הוא נשאר בטבלת התהליכים בתור <strong>zombie</strong>. התפקיד לאסוף את היתומים (<em>reaping</em>) הוא של PID 1, ורוב האפליקציות אף פעם לא נכתבו לעשות את זה.</p>
<p>הרבה פעמים האפליקציה בכלל לא PID 1, וזו המלכודת בסיפור שלנו. אם ה-Dockerfile משתמש ב-shell form, כלומר <code>CMD node server.js</code>, אז <code>/bin/sh</code> הופך ל-PID 1, והוא לא מעביר את ה-SIGTERM הלאה. ה-handler המושקע שלך יושב בתהליך ילד שלא שומע כלום. ה-exec form, כלומר <code>CMD ["node","server.js"]</code>, מריץ את האפליקציה ישירות. אם צריך גם מישהו שיאסוף zombies, משתמשים ב-<code>docker run --init</code> או ב-<code>tini</code>, תוכנית זעירה שמשחקת את PID 1 בשבילך.</p>
<p>כשתהליך נגמר הוא משאיר אחריו מספר אחד, ה-<strong>exit code</strong>. 0 הוא הצלחה, 1–125 הוא שגיאה שהאפליקציה הגדירה, 126 אומר שהקובץ לא executable, ו-127 אומר שהפקודה לא נמצאה. מעל זה יש נוסחה: <strong>128+N אומר שהתהליך נהרג על ידי signal מספר N</strong>. את שלושת אלה כדאי לזכור בעל פה:</p>
<table><tr><th>קוד</th><th>משמעות</th></tr>
<tr><td>137</td><td>128+9 SIGKILL — OOMKilled או שנגמר ה-grace period</td></tr>
<tr><td>143</td><td>128+15 SIGTERM — נעצר, לא יצא נקי בעצמו</td></tr>
<tr><td>139</td><td>128+11 SIGSEGV — segmentation fault</td></tr></table>
<p>כלומר ה-exit code מספר איך הסיפור נגמר. 137 אחרי deploy, בלי OOM, אומר שביקשו מהאפליקציה לעצור והיא לא עצרה. 0 אומר שהיא שמעה אותך.</p>`
      }
    },
    {
      h: { en: "What a process holds, and who looks after it", he: "במה תהליך מחזיק, ומי שומר עליו" },
      body: {
        en: `<p>A polite shutdown includes closing things. What things? In Unix "everything is a file": open files, sockets, pipes and even epoll handles are all <strong>file descriptors</strong> (FDs), small numbers that belong to one process. 0 is stdin, 1 is stdout and 2 is stderr.</p>
<p>Each process has a limit on how many it may hold. You can see it with <code>ulimit -n</code>, and it's often 1024 by default. A server with 5,000 client connections needs at least 5,000 FDs, and when it crosses the limit it fails with <code>EMFILE: Too many open files</code>.</p>
<p>Raising the limit is right for a busy server. But count first, with <code>ls /proc/PID/fd | wc -l</code>, and count again an hour later. If the number climbs slowly and never goes down, you have a <strong>leak of sockets or files</strong>: a forgotten <code>close()</code>, or HTTP connections that never return to the pool. A higher limit only delays that failure.</p>
<p>On most Linux distributions, the one that sets these limits and looks after services is <strong>systemd</strong>, our PID 1 from before. It starts services, restarts them when they fail and collects their logs into the journal. You describe what you want in a short file:</p>
<pre>[Service]
ExecStart=/usr/local/bin/myapi --port 8080
Restart=on-failure
User=myapi
LimitNOFILE=65536
MemoryMax=1G</pre>
<p>Read it from top to bottom: what to run, when to restart it, under which user, how many FDs it may open and how much memory it may use. To load the file, start the service and keep it enabled after a reboot, run <code>systemctl daemon-reload &amp;&amp; systemctl enable --now myapi</code>. To follow its logs, run <code>journalctl -u myapi -f</code>. In the world of containers, the orchestrator plays this role.</p>
<p>Now back to the deploy from the beginning. The 502 errors came from requests that were cut in the middle, and the 30 seconds were a grace period in which nobody was listening. The fix has three parts: start the application with the exec form, handle SIGTERM, and add a short <code>preStop</code>. The next rollout should end within seconds, and nobody will write to you about it.</p>
<p>Continue to <a href="#/lesson/k8s-pods">Pods</a> to see the full life of a Pod, or to <a href="#/lesson/container-internals">container internals</a> to understand why a container has a PID 1 of its own.</p>`,
        he: `<p>סגירה מנומסת כוללת לסגור דברים. אילו דברים? ב-Unix "הכול הוא קובץ": קבצים פתוחים, sockets, pipes ואפילו handles של epoll הם <strong>file descriptors</strong> (FDs), מספרים קטנים ששייכים לתהליך אחד. <code>0</code> הוא stdin, <code>1</code> הוא stdout ו-<code>2</code> הוא stderr.</p>
<p>לכל תהליך יש מגבלה על כמה מותר לו להחזיק. רואים אותה עם <code>ulimit -n</code>, והיא לרוב 1024 כברירת מחדל. שרת עם 5,000 חיבורים של לקוחות צריך לפחות 5,000 FDs, וכשהוא עובר את המגבלה הוא נכשל עם <code>EMFILE: Too many open files</code>.</p>
<p>להעלות את המגבלה זה נכון לשרת עמוס. אבל קודם ספור, עם <code>ls /proc/PID/fd | wc -l</code>, וספור שוב אחרי שעה. אם המספר מטפס לאט ואף פעם לא יורד, יש לך <strong>דליפה של sockets או קבצים</strong>: <code>close()</code> שנשכח, או חיבורי HTTP שלא חוזרים ל-pool. מגבלה גבוהה יותר רק דוחה את הכישלון הזה.</p>
<p>ברוב ההפצות של Linux, מי שקובע את המגבלות האלה ושומר על השירותים הוא <strong>systemd</strong>, ה-PID 1 שפגשנו קודם. הוא מעלה שירותים, עושה להם restart כשהם נופלים ואוסף את הלוגים שלהם ל-journal. מתארים לו מה רוצים בקובץ קצר:</p>
<pre>[Service]
ExecStart=/usr/local/bin/myapi --port 8080
Restart=on-failure
User=myapi
LimitNOFILE=65536
MemoryMax=1G</pre>
<p>קרא אותו מלמעלה למטה: מה להריץ, מתי לעשות restart, תחת איזה user, כמה FDs מותר לפתוח וכמה זיכרון מותר לתפוס. כדי לטעון את הקובץ, להפעיל את השירות ולהשאיר אותו פעיל גם אחרי reboot, מריצים <code>systemctl daemon-reload &amp;&amp; systemctl enable --now myapi</code>. כדי לעקוב אחרי הלוגים שלו, מריצים <code>journalctl -u myapi -f</code>. בעולם הקונטיינרים, את התפקיד הזה ממלא ה-orchestrator.</p>
<p>ועכשיו חזרה ל-deploy מההתחלה. שגיאות ה-502 הגיעו מבקשות שנחתכו באמצע, ו-30 השניות היו grace period שבו אף אחד לא הקשיב. לתיקון יש שלושה חלקים: להפעיל את האפליקציה ב-exec form, לטפל ב-SIGTERM, ולהוסיף <code>preStop</code> קצר. ה-rollout הבא אמור להסתיים תוך שניות, ואף אחד לא יכתוב לך עליו.</p>
<p>המשך אל <a href="#/lesson/k8s-pods">Pods</a> כדי לראות את החיים המלאים של Pod, או אל <a href="#/lesson/container-internals">מה יש בתוך קונטיינר</a> כדי להבין למה לקונטיינר יש PID 1 משלו.</p>`
      }
    }
  ],
  diagram: `  kubectl delete pod / rolling update
     |
     v
  removed from Service endpoints  +  preStop hook
     |
     v
  SIGTERM --> app: stop accepting, drain in-flight, close pools, exit 0
     |
     |  (terminationGracePeriodSeconds = 30s)
     v
  still alive?  --> SIGKILL  --> exit 137`,
  handsOn: [
    { cmd: "ps -eo pid,ppid,stat,nlwp,rss,cmd --sort=-rss | head", what: { en: "PIDs, parent PIDs, state (Z = zombie, D = IO wait), thread count (nlwp) and RSS.", he: "PIDs, PID של ההורה, מצב (Z = zombie, D = מחכה ל-IO), מספר threads (nlwp) ו-RSS." } },
    { cmd: "sleep 300 & kill -TERM $! ; wait $!; echo exit=$?", what: { en: "Send SIGTERM to a process and see exit code 143 (128+15).", he: "לשלוח SIGTERM לתהליך ולראות exit code 143 (128+15)." } },
    { cmd: "ls /proc/self/fd && ulimit -n", what: { en: "See the FDs of your shell and the per-process FD limit.", he: "לראות את ה-FDs של ה-shell שלך ואת ה-limit לתהליך." } },
    { cmd: "docker run --rm --name t -d alpine sleep 1000 && time docker stop t", what: { en: "sleep as PID 1 ignores SIGTERM, so docker stop waits the full 10s before SIGKILL. Retry with --init.", he: "sleep בתור PID 1 מתעלם מ-SIGTERM, אז docker stop מחכה 10 שניות מלאות לפני SIGKILL. תנסה שוב עם --init." } }
  ],
  mnemonic: {
    en: "\"TERM asks, KILL takes.\" 15 is polite, 9 is final. Exit code = 128 + the signal that got you.",
    he: "\"TERM מבקש, KILL לוקח.\" 15 מנומס, 9 סופי. exit code = 128 ועוד ה-signal שהרג אותך."
  },
  pitfalls: [
    { en: "Using the shell form CMD in a Dockerfile: /bin/sh becomes PID 1, doesn't forward SIGTERM, and every deploy waits 30s then SIGKILLs your app.", he: "להשתמש ב-shell form של CMD ב-Dockerfile: /bin/sh הופך ל-PID 1, לא מעביר SIGTERM, וכל deploy מחכה 30 שניות ואז עושה SIGKILL לאפליקציה." },
    { en: "No SIGTERM handler: in-flight requests get 502s on every rolling update.", he: "אין handler ל-SIGTERM: בקשות שבטיפול מקבלות 502 בכל rolling update." },
    { en: "Using kill -9 as the first move. The app can't flush data or release locks; you may leave corrupted files or stale lock rows.", he: "להשתמש ב-kill -9 כצעד ראשון. האפליקציה לא יכולה לעשות flush לדאטה או לשחרר locks; אתה עלול להשאיר קבצים מושחתים או שורות lock תקועות." },
    { en: "Leaving the default 1024 FD limit on a busy proxy or websocket server — it'll fall over at exactly ~1000 connections.", he: "להשאיר את ה-limit הדיפולטי של 1024 FDs על proxy עמוס או שרת websocket — הוא ייפול בדיוק בסביבות 1000 חיבורים." }
  ],
  interview: [
    {
      q: { en: "Walk me through what happens when Kubernetes terminates a Pod.", he: "תסביר מה קורה כש-Kubernetes עושה terminate ל-Pod." },
      a: { en: "The Pod is set to Terminating and removed from Service endpoints (asynchronously); the preStop hook runs; the container's PID 1 gets SIGTERM; Kubernetes waits up to terminationGracePeriodSeconds (30s default); if the process is still running it gets SIGKILL. The app should drain in-flight work on SIGTERM and exit.", he: "ה-Pod עובר ל-Terminating ומוסר מה-endpoints של ה-Service (אסינכרונית); ה-hook של preStop רץ; ה-PID 1 של הקונטיינר מקבל SIGTERM; Kubernetes מחכה עד terminationGracePeriodSeconds (30 שניות כברירת מחדל); אם התהליך עדיין חי — SIGKILL. האפליקציה צריכה לסיים עבודה שבטיפול ב-SIGTERM ולצאת." }
    },
    {
      q: { en: "Why is PID 1 inside a container special?", he: "למה PID 1 בתוך קונטיינר מיוחד?" },
      a: { en: "The kernel doesn't install default signal actions for PID 1 in a namespace, so unhandled SIGTERM is ignored. PID 1 also inherits orphaned processes and must reap them, otherwise zombies accumulate. Use an init like tini (docker --init) or make sure the app handles signals and is started with exec-form CMD.", he: "ה-kernel לא מתקין פעולות signal דיפולטיות ל-PID 1 ב-namespace, אז SIGTERM שלא מטופל פשוט נבלע. PID 1 גם יורש תהליכים יתומים וחייב לאסוף אותם, אחרת מצטברים zombies. משתמשים ב-init כמו tini (docker --init) או מוודאים שהאפליקציה מטפלת ב-signals ומופעלת עם exec-form CMD." }
    }
  ],
  quiz: [
    {
      q: { en: "Your Pod shows exit code 143. What happened?", he: "ה-Pod שלך מראה exit code 143. מה קרה?" },
      options: [
        { en: "It was OOMKilled", he: "הוא חטף OOMKilled" },
        { en: "It was terminated by SIGTERM (128+15)", he: "הוא נעצר ע\"י SIGTERM (128+15)" },
        { en: "The command was not found", he: "הפקודה לא נמצאה" },
        { en: "It segfaulted", he: "היה segfault" }
      ],
      answer: 1,
      explain: { en: "143 - 128 = 15 = SIGTERM. OOM is 137 (SIGKILL), segfault is 139, command not found is 127.", he: "143 פחות 128 = 15 = SIGTERM. OOM זה 137 (SIGKILL), segfault זה 139, פקודה לא נמצאה זה 127." }
    },
    {
      q: { en: "Every 'docker stop' on your container takes exactly 10 seconds. Most likely cause?", he: "כל 'docker stop' לקונטיינר שלך לוקח בדיוק 10 שניות. מה הסיבה הסבירה?" },
      options: [
        { en: "The disk is slow to unmount", he: "הדיסק איטי ב-unmount" },
        { en: "The container has a CPU limit", he: "לקונטיינר יש CPU limit" },
        { en: "PID 1 doesn't handle SIGTERM, so Docker waits its 10s timeout and sends SIGKILL", he: "PID 1 לא מטפל ב-SIGTERM, אז Docker מחכה את ה-timeout של 10 שניות ושולח SIGKILL" },
        { en: "Docker always waits 10 seconds for safety", he: "Docker תמיד מחכה 10 שניות ליתר ביטחון" }
      ],
      answer: 2,
      explain: { en: "Docker's default stop timeout is 10s. Exactly 10s means SIGTERM was ignored — typical with shell-form CMD or a PID 1 without a handler. A graceful app stops in milliseconds.", he: "ה-timeout הדיפולטי של docker stop הוא 10 שניות. בדיוק 10 אומר ש-SIGTERM נבלע — טיפוסי ל-shell-form CMD או PID 1 בלי handler. אפליקציה שמתנהגת יפה נעצרת תוך מילישניות." }
    },
    {
      q: { en: "A server logs 'Too many open files' after running for 3 days. What's the best first check?", he: "שרת כותב 'Too many open files' אחרי 3 ימי ריצה. מה הבדיקה הראשונה הכי טובה?" },
      options: [
        { en: "Count /proc/PID/fd over time to see if FDs leak", he: "לספור את /proc/PID/fd לאורך זמן ולראות אם יש דליפת FDs" },
        { en: "Add more RAM", he: "להוסיף RAM" },
        { en: "Run fsck on the disk", he: "להריץ fsck על הדיסק" },
        { en: "Increase the CPU limit", he: "להגדיל את ה-CPU limit" }
      ],
      answer: 0,
      explain: { en: "Failing after days (not at startup) smells like a leak of sockets or files. Raising ulimit buys time; finding the missing close() fixes it.", he: "נפילה אחרי ימים (ולא בעלייה) מריחה כמו דליפת sockets או קבצים. הגדלת ulimit קונה זמן; למצוא את ה-close() החסר — מתקן." }
    }
  ],
  related: ["memory", "linux-toolkit", "container-internals", "k8s-pods"]
});

/* ============================== LINUX TOOLKIT ============================== */
INFRA.lessons.push({
  id: "linux-toolkit",
  track: "foundations",
  order: 5,
  icon: "🩺",
  level: 2,
  minutes: 15,
  title: { en: "The Linux toolkit: a doctor's checkup for servers", he: "ארגז הכלים של Linux: בדיקה רפואית לשרת" },
  tldr: {
    en: "When a box is 'slow', check vitals in a fixed order — load & CPU, memory, disk, network, then the logs — using top, free, df, iostat, vmstat, ss, lsof, strace, journalctl and dmesg.",
    he: "כששרת 'איטי', בודקים סימנים חיוניים בסדר קבוע — load ו-CPU, זיכרון, דיסק, רשת, ואז לוגים — עם top, free, df, iostat, vmstat, ss, lsof, strace, journalctl ו-dmesg."
  },
  intro: {
    en: `<p>"The server is slow." That's the whole message. No error, no graph, no hint about which part is slow. You connect with SSH, the cursor blinks, and you know about thirty commands that might be useful. Which one do you type first?</p>
<p>Experienced people don't guess better than you do. They have an order, and they follow it every time, even when they're sure they already know the answer. In this lesson we'll build that order together. We'll examine the server the way a doctor examines a patient, from the quick checks to the expensive ones, and for each command you'll learn which line to read and where it sends you next.</p>`,
    he: `<p>"השרת איטי". זו כל ההודעה. אין שגיאה, אין גרף, אין רמז איזה חלק איטי. אתה מתחבר ב-SSH, הסמן מהבהב, ואתה מכיר בערך שלושים פקודות שאולי יעזרו. איזו מהן מקלידים קודם?</p>
<p>אנשים מנוסים לא מנחשים טוב יותר ממך. יש להם סדר, והם הולכים לפיו בכל פעם, גם כשהם בטוחים שהם כבר יודעים את התשובה. בשיעור הזה נבנה את הסדר הזה ביחד. נבדוק את השרת כמו שרופא בודק חולה, מהבדיקות המהירות אל היקרות, ובכל פקודה תלמד איזו שורה לקרוא ולאן היא שולחת אותך.</p>`
  },
  analogy: {
    en: "You're an ER doctor. You don't start with an MRI; you take pulse (uptime/top), blood pressure (free), check the lungs (df, iostat), listen to the heart (ss), and read the patient's chart (journalctl, dmesg). Only if the vitals don't explain it do you order the expensive scan (strace, perf). Same order every time, so you never skip the obvious thing at 3 AM.",
    he: "אתה רופא במיון. לא מתחילים עם MRI; מודדים דופק (uptime/top), לחץ דם (free), בודקים ריאות (df, iostat), מקשיבים ללב (ss), וקוראים את התיק הרפואי (journalctl, dmesg). רק אם הסימנים החיוניים לא מסבירים את זה — מזמינים סריקה יקרה (strace, perf). אותו סדר כל פעם, כדי שב-3 בלילה לא תפספס את הדבר הכי ברור."
  },
  sections: [
    {
      h: { en: "Step 1: take the pulse (uptime, top, vmstat)", he: "שלב 1: בודקים דופק (uptime, top, vmstat)" },
      body: {
        en: `<p>Begin with <code>uptime</code>. It shows the load averages, and you compare them with the number of cores from <code>nproc</code>. If the load is well above the number of cores, work is standing in line, and now you want to know why.</p>
<p>For that, open <code>top</code>, or the friendlier <code>htop</code>. Near the top of the screen there is one line that divides the CPU time into categories, and it's worth more than the whole table below it. Try to find what is unusual here:</p>
<pre>%Cpu(s): 12.0 us, 3.1 sy, 0.0 ni, 40.2 id, 44.5 wa, 0.0 hi, 0.2 si, 0.0 st</pre>
<p>The number that stands out is 44.5 next to <code>wa</code>. Nearly half of the time, the CPU had nothing to do except wait for a disk. Here is what each important category tells you when it's high:</p>
<ul><li><code>us</code> is user code, meaning your application. The application is CPU-bound.</li>
<li><code>sy</code> is the kernel. Look for a storm of system calls, a lot of networking or many context switches.</li>
<li><code>wa</code> is iowait. The bottleneck is a disk, so go to step 3.</li>
<li><code>st</code> is steal. The hypervisor gave your vCPU to another VM, a "noisy neighbour".</li></ul>
<p>A few keys make <code>top</code> much more useful: <code>P</code> sorts by CPU, <code>M</code> sorts by memory, <code>1</code> shows every core separately and <code>H</code> shows threads.</p>
<p>To see how things change, run <code>vmstat 1</code>, which prints a line every second. Watch <code>r</code> (tasks in the run queue), <code>b</code> (tasks blocked on IO), <code>si/so</code> (swap) and <code>cs</code> (context switches). Ignore the first line, because it's an average since the machine started and not what is happening now.</p>`,
        he: `<p>מתחילים עם <code>uptime</code>. הוא מראה את ה-load averages, ואותם משווים למספר הליבות שמחזיר <code>nproc</code>. אם ה-load גבוה בהרבה ממספר הליבות, יש עבודה שעומדת בתור, ועכשיו רוצים לדעת למה.</p>
<p>בשביל זה פותחים את <code>top</code>, או את <code>htop</code> הידידותי יותר. ליד ראש המסך יש שורה אחת שמחלקת את זמן ה-CPU לקטגוריות, והיא שווה יותר מכל הטבלה שמתחתיה. נסה למצוא מה חריג כאן:</p>
<pre>%Cpu(s): 12.0 us, 3.1 sy, 0.0 ni, 40.2 id, 44.5 wa, 0.0 hi, 0.2 si, 0.0 st</pre>
<p>המספר שבולט הוא 44.5 ליד <code>wa</code>. כמעט חצי מהזמן ל-CPU לא היה מה לעשות חוץ מלחכות לדיסק. הנה מה שכל קטגוריה חשובה אומרת לך כשהיא גבוהה:</p>
<ul><li><code>us</code> הוא קוד user, כלומר האפליקציה שלך. האפליקציה היא CPU-bound.</li>
<li><code>sy</code> הוא ה-kernel. חפש סערה של system calls, המון networking או הרבה context switches.</li>
<li><code>wa</code> הוא iowait. צוואר הבקבוק הוא דיסק, אז עבור לשלב 3.</li>
<li><code>st</code> הוא steal. ה-hypervisor נתן את ה-vCPU שלך ל-VM אחר, "שכן רועש".</li></ul>
<p>כמה מקשים הופכים את <code>top</code> להרבה יותר שימושי: <code>P</code> ממיין לפי CPU, <code>M</code> ממיין לפי זיכרון, <code>1</code> מראה כל ליבה בנפרד ו-<code>H</code> מראה threads.</p>
<p>כדי לראות איך הדברים משתנים, הרץ <code>vmstat 1</code>, שמדפיס שורה בכל שנייה. עקוב אחרי <code>r</code> (משימות בתור הריצה), <code>b</code> (משימות שחסומות על IO), <code>si/so</code> (כלומר swap) ו-<code>cs</code> (כלומר context switches). התעלם מהשורה הראשונה, כי היא ממוצע מאז שהמכונה עלתה ולא מה שקורה עכשיו.</p>`
      }
    },
    {
      h: { en: "Steps 2-3: is something full? (free, df, du, iostat)", he: "שלבים 2-3: משהו מלא? (free, df, du, iostat)" },
      body: {
        en: `<p>Next come two resources that can simply run out. For memory, run <code>free -h</code> and look at <strong>available</strong>, and at whether swap is in use.</p>
<p>For disk space, run <code>df -h</code> and look for a filesystem at 100%. A full <code>/</code> or <code>/var</code> breaks things in strange ways that don't look like a disk problem at all: the database refuses writes, logs stop in the middle, Docker can't pull an image. Run <code>df -i</code> as well, because inodes can run out while there is still free space.</p>
<p>Suppose <code>/var</code> is full. To find what filled it, ask <code>du</code> for the size of each directory, and sort the answer so that the largest comes last:</p>
<pre>$ sudo du -xh --max-depth=2 /var | sort -h | tail -5
1.2G  /var/cache
3.4G  /var/lib/apt
48G   /var/lib/docker      # old images &amp; container logs
51G   /var/lib
52G   /var</pre>
<p>Here Docker holds 48G of the 52G, mostly old images and container logs. This is so common that it's worth remembering the pair of commands that solves it.</p>
<blockquote>💡 Real world: <code>docker system df</code> to see what is taking space, and then <code>docker system prune</code> to clean it, have rescued more full CI runners than any other command in history.</blockquote>
<p>Sometimes <code>df</code> says the disk is full, and the totals of <code>du</code> don't come close. That means a process is holding a deleted file open. The classic case is a log that logrotate deleted while the application was still writing to it. <code>lsof +L1</code> finds such files, and a restart of that process returns the space.</p>
<p>A disk can also have plenty of space and still be too busy. <code>iostat -x 1</code> shows it: when <code>%util</code> is near 100 and <code>await</code> is in the tens of ms on an SSD, the disk is saturated.</p>
<p>By now you've checked CPU, memory and disk. If all three look healthy, the problem may not be inside the machine but in the way it talks to others.</p>`,
        he: `<p>עכשיו שני משאבים שפשוט יכולים להיגמר. בשביל זיכרון, הרץ <code>free -h</code> והסתכל על <strong>available</strong>, ועל השאלה אם יש שימוש ב-swap.</p>
<p>בשביל מקום בדיסק, הרץ <code>df -h</code> וחפש filesystem שהגיע ל-100%. כש-<code>/</code> או <code>/var</code> מלאים, דברים נשברים בדרכים מוזרות שבכלל לא נראות כמו בעיית דיסק: ה-database מסרב לכתוב, הלוגים נעצרים באמצע, Docker לא מצליח לעשות pull ל-image. הרץ גם <code>df -i</code>, כי inodes יכולים להיגמר כשעדיין יש מקום פנוי.</p>
<p>נניח ש-<code>/var</code> מלא. כדי למצוא מה מילא אותו, מבקשים מ-<code>du</code> את הגודל של כל תיקייה, וממיינים כך שהגדולה ביותר תהיה אחרונה:</p>
<pre>$ sudo du -xh --max-depth=2 /var | sort -h | tail -5
1.2G  /var/cache
3.4G  /var/lib/apt
48G   /var/lib/docker      # old images &amp; container logs
51G   /var/lib
52G   /var</pre>
<p>כאן Docker מחזיק 48G מתוך 52G, בעיקר images ישנים ולוגים של קונטיינרים. זה כל כך נפוץ, שכדאי לזכור את צמד הפקודות שפותר את זה.</p>
<blockquote>💡 מהשטח: הפקודה <code>docker system df</code>, שמראה מה תופס מקום, ואחריה <code>docker system prune</code>, שמנקה, הצילו יותר CI runners מלאים מכל פקודה אחרת בהיסטוריה.</blockquote>
<p>לפעמים <code>df</code> אומר שהדיסק מלא, והסכומים של <code>du</code> לא מתקרבים לזה. זה אומר שתהליך מחזיק פתוח קובץ שכבר נמחק. המקרה הקלאסי הוא לוג ש-logrotate מחק בזמן שהאפליקציה עדיין כותבת אליו. <code>lsof +L1</code> מוצא קבצים כאלה, ו-restart לתהליך הזה מחזיר את המקום.</p>
<p>לדיסק יכול להיות גם הרבה מקום, ועדיין הוא עסוק מדי. <code>iostat -x 1</code> מראה את זה: כש-<code>%util</code> קרוב ל-100 ו-<code>await</code> הוא עשרות ms על SSD, הדיסק רווי.</p>
<p>עד כאן בדקת CPU, זיכרון ודיסק. אם שלושתם נראים בריאים, אולי הבעיה היא לא בתוך המכונה אלא בדרך שבה היא מדברת עם אחרים.</p>`
      }
    },
    {
      h: { en: "Step 4: who is it talking to? (ss, lsof)", he: "שלב 4: עם מי הוא מדבר? (ss, lsof)" },
      body: {
        en: `<p>The tool for connections is <code>ss</code>, the modern <code>netstat</code>. It answers three questions, and it's easiest to remember it by them.</p>
<p><strong>Is my application listening, and to whom?</strong> Run <code>ss -tlnp</code> and look at the address. <code>0.0.0.0:8080</code> means all interfaces. <code>127.0.0.1:8080</code> means only this machine, or only this container. That's the classic bug behind "it works locally, but I can't reach it in Docker".</p>
<p><strong>How many connections are there, and in what state?</strong> Run <code>ss -s</code> for a summary, or <code>ss -tan state time-wait | wc -l</code> to count one state. Tens of thousands in <code>TIME-WAIT</code> mean that you open a new connection for every request, so use keep-alive or a connection pool.</p>
<p><strong>Who is connected to Postgres?</strong> Filter by port: <code>ss -tnp dst :5432</code>.</p>
<p>Its partner is <code>lsof</code>, which lists open files, and in Linux a socket is a file too. <code>lsof -p 4121</code> shows everything that process 4121 holds. <code>lsof -i :8080</code> shows who owns the port, which ends every "address already in use" argument. And you've already met <code>lsof +L1</code>, for files that were deleted but are still open.</p>
<blockquote>⚠️ Production tip: a lot of sockets in <code>CLOSE-WAIT</code> mean that the other side finished and sent a FIN, and <em>your</em> application never called close(). It's a bug in your code, not in the network.</blockquote>
<p>All of these tools show the present. But what if the interesting thing happened at night, and the process that suffered no longer exists?</p>`,
        he: `<p>הכלי לחיבורים הוא <code>ss</code>, ה-<code>netstat</code> המודרני. הוא עונה על שלוש שאלות, והכי קל לזכור אותו לפיהן.</p>
<p><strong>האפליקציה שלי מאזינה, ולמי?</strong> הרץ <code>ss -tlnp</code> והסתכל על הכתובת. <code>0.0.0.0:8080</code> אומר כל ה-interfaces. <code>127.0.0.1:8080</code> אומר רק המכונה הזו, או רק הקונטיינר הזה. זה הבאג הקלאסי שמאחורי "אצלי זה עובד, אבל ב-Docker אי אפשר להגיע לזה".</p>
<p><strong>כמה חיבורים יש, ובאיזה מצב?</strong> הרץ <code>ss -s</code> כדי לקבל סיכום, או <code>ss -tan state time-wait | wc -l</code> כדי לספור מצב אחד. עשרות אלפים במצב <code>TIME-WAIT</code> אומרים שאתה פותח חיבור חדש לכל בקשה, אז השתמש ב-keep-alive או ב-connection pool.</p>
<p><strong>מי מחובר ל-Postgres?</strong> מסננים לפי פורט: <code>ss -tnp dst :5432</code>.</p>
<p>בן הזוג שלו הוא <code>lsof</code>, שמציג קבצים פתוחים, וב-Linux גם socket הוא קובץ. <code>lsof -p 4121</code> מראה את כל מה שתהליך 4121 מחזיק. <code>lsof -i :8080</code> מראה מי תופס את הפורט, וסוגר כל ויכוח על "address already in use". ואת <code>lsof +L1</code> כבר פגשת, בשביל קבצים שנמחקו ועדיין פתוחים.</p>
<blockquote>⚠️ טיפ לפרודקשן: הרבה sockets במצב <code>CLOSE-WAIT</code> אומרים שהצד השני סיים ושלח FIN, ושהאפליקציה <em>שלך</em> אף פעם לא קראה ל-close(). זה באג בקוד שלך, לא ברשת.</blockquote>
<p>כל הכלים האלה מראים את ההווה. אבל מה אם הדבר המעניין קרה בלילה, והתהליך שנפגע כבר לא קיים?</p>`
      }
    },
    {
      h: { en: "Step 5: read the patient's chart (journalctl, dmesg, strace)", he: "שלב 5: קוראים את התיק הרפואי (journalctl, dmesg, strace)" },
      body: {
        en: `<p>For history we have logs. <code>journalctl</code> reads the logs that systemd collects, and a few options turn it into a precise tool. <code>journalctl -u nginx --since "10 min ago"</code> shows one service in a window of time, <code>-f</code> follows new lines, and <code>-p err</code> keeps only errors. <code>-b -1</code> shows the previous boot, so you can find out what happened just before that mysterious reboot.</p>
<p><code>dmesg -T</code> is the log of the kernel itself. It holds the things that your application can't write about, because they happened <em>to</em> it: OOM kills, disk errors (<code>I/O error, dev nvme0n1</code>), resets of the network card, segfaults and full conntrack tables. If a process "just vanished", look here first.</p>
<p>Only when all the vital signs look normal do we order the expensive scan. <code>strace</code> shows every system call that a process makes. Attach it to a hung process with <code>strace -f -tt -p PID</code>, and the last line often gives the answer. The process may be stuck in <code>connect()</code> to an IP that doesn't respond, waiting for a lock in <code>futex()</code>, or looking for a config file that doesn't exist. <code>strace -c -p PID</code> gives a summary by system call. It slows the process significantly, so in production use it only for a moment.</p>
<blockquote>💡 Real world: Brendan Gregg's famous list, "Linux performance analysis in 60 seconds", is exactly this kind of checkup: uptime, dmesg | tail, vmstat 1, mpstat -P ALL 1, pidstat 1, iostat -xz 1, free -m, sar -n DEV 1, sar -n TCP,ETCP 1, top. It's worth learning by heart.</blockquote>
<p>Now return to the blinking cursor. "The server is slow" is no longer a riddle, it's a route: pulse, memory, disk, network, logs, and only then the scan. The order matters more than any single command, because it protects you from two mistakes: missing something obvious, and restarting the service before you've seen the evidence.</p>
<p>Practise it in the terminal below until your fingers know it. Then continue to <a href="#/lesson/obs-metrics">metrics</a>, to see these vital signs on a graph before anyone writes to you, or back to <a href="#/lesson/storage-io">storage and IO</a> if the disk was the one to blame.</p>`,
        he: `<p>בשביל ההיסטוריה יש לנו לוגים. <code>journalctl</code> קורא את הלוגים ש-systemd אוסף, וכמה אפשרויות הופכות אותו לכלי מדויק. <code>journalctl -u nginx --since "10 min ago"</code> מראה שירות אחד בחלון זמן, <code>-f</code> עוקב אחרי שורות חדשות, ו-<code>-p err</code> משאיר רק שגיאות. <code>-b -1</code> מראה את ה-boot הקודם, כך שאפשר לגלות מה קרה רגע לפני ה-reboot המסתורי ההוא.</p>
<p><code>dmesg -T</code> הוא הלוג של ה-kernel עצמו. יש בו את הדברים שהאפליקציה לא יכולה לכתוב עליהם, כי הם קרו <em>לה</em>: OOM kills, שגיאות דיסק (<code>I/O error, dev nvme0n1</code>), resets של כרטיס הרשת, segfaults וטבלאות conntrack מלאות. אם תהליך "פשוט נעלם", חפש קודם כאן.</p>
<p>רק כשכל הסימנים החיוניים נראים תקינים מזמינים את הסריקה היקרה. <code>strace</code> מראה כל system call שתהליך עושה. מחברים אותו לתהליך תקוע עם <code>strace -f -tt -p PID</code>, והרבה פעמים השורה האחרונה היא התשובה. אולי התהליך תקוע ב-<code>connect()</code> אל IP שלא עונה, מחכה ל-lock ב-<code>futex()</code>, או מחפש קובץ config שלא קיים. <code>strace -c -p PID</code> נותן סיכום לפי system call. הוא מאט את התהליך משמעותית, ולכן בפרודקשן משתמשים בו רק לרגע.</p>
<blockquote>💡 מהשטח: הרשימה המפורסמת של Brendan Gregg, "Linux performance analysis in 60 seconds", היא בדיוק בדיקה כזו: uptime, dmesg | tail, vmstat 1, mpstat -P ALL 1, pidstat 1, iostat -xz 1, free -m, sar -n DEV 1, sar -n TCP,ETCP 1, top. שווה ללמוד אותה בעל פה.</blockquote>
<p>עכשיו חזור לסמן המהבהב. "השרת איטי" הוא כבר לא חידה אלא מסלול: דופק, זיכרון, דיסק, רשת, לוגים, ורק אז הסריקה. הסדר חשוב יותר מכל פקודה בודדת, כי הוא שומר עליך משתי טעויות: לפספס משהו ברור, ולעשות restart לשירות לפני שראית את הראיות.</p>
<p>תרגל את זה בטרמינל שלמטה עד שהאצבעות יזכרו. אחר כך המשך אל <a href="#/lesson/obs-metrics">מטריקות</a>, כדי לראות את הסימנים החיוניים האלה על גרף לפני שמישהו כותב לך, או חזור אל <a href="#/lesson/storage-io">storage ו-IO</a> אם הדיסק היה האשם.</p>`
      }
    }
  ],
  diagram: `  "the server is slow"  -- checkup order --

  1 PULSE     uptime, top/htop, vmstat 1      load? us/sy/wa/st?
  2 BLOOD     free -h                          available? swapping?
  3 LUNGS     df -h / df -i, du, iostat -x 1   full? %util / await?
  4 HEART     ss -tlnp, ss -s, lsof -i         listening? conn states?
  5 CHART     journalctl -u X, dmesg -T        OOM? IO errors? crashes?
  6 MRI       strace -p PID                    what is it stuck on?`,
  handsOn: [
    { cmd: "uptime; nproc; vmstat 1 5", what: { en: "Pulse: load vs cores, run queue, swap, iowait.", he: "דופק: load מול ליבות, תור ריצה, swap, iowait." } },
    { cmd: "free -h; df -h; df -i", what: { en: "Memory availability, disk space and inodes in one go.", he: "זמינות זיכרון, מקום בדיסק ו-inodes בבת אחת." } },
    { cmd: "sudo ss -tlnp; ss -s", what: { en: "Listening ports with owning processes, plus connection state summary.", he: "פורטים מאזינים עם התהליך שמחזיק אותם, וסיכום מצבי חיבורים." } },
    { cmd: "journalctl -p err -b --no-pager | tail -20; sudo dmesg -T | tail -20", what: { en: "Recent errors from services and from the kernel.", he: "שגיאות אחרונות מהשירותים ומה-kernel." } },
    { cmd: "strace -f -e trace=network,file curl -s https://example.com -o /dev/null", what: { en: "Watch every file open and network syscall curl makes.", he: "לראות כל פתיחת קובץ וכל syscall רשתי ש-curl עושה." } }
  ],
  mnemonic: {
    en: "\"Pulse, Blood, Lungs, Heart, Chart, MRI\" → top, free, df/iostat, ss, journalctl/dmesg, strace.",
    he: "\"דופק, דם, ריאות, לב, תיק, MRI\" ← top, free, df/iostat, ss, journalctl/dmesg, strace."
  },
  pitfalls: [
    { en: "Jumping straight to strace or restarting the service before checking basic vitals — you destroy the evidence and maybe miss a full disk.", he: "לקפוץ ישר ל-strace או לעשות restart לשירות לפני בדיקת סימנים חיוניים — אתה הורס ראיות ואולי מפספס דיסק מלא." },
    { en: "Reading the first line of vmstat/iostat as 'current'. It's the average since boot; read lines 2+.", he: "לקרוא את השורה הראשונה של vmstat/iostat כ'עכשיו'. זה ממוצע מאז ה-boot; תקרא משורה 2 והלאה." },
    { en: "Deleting a huge log file that's still open and wondering why df doesn't change. Truncate it (: > file) or restart the writer.", he: "למחוק קובץ לוג ענק שעדיין פתוח ולתהות למה df לא משתנה. תעשה לו truncate (: > file) או restart למי שכותב אליו." },
    { en: "Forgetting 'st' (steal) on cloud VMs: your code didn't get slower, the neighbour got louder.", he: "לשכוח את st (steal) על VMs בענן: הקוד שלך לא נהיה איטי, השכן נהיה רועש." }
  ],
  interview: [
    {
      q: { en: "You SSH into a 'slow' Linux server. What do you run in the first 60 seconds?", he: "נכנסת ב-SSH לשרת Linux 'איטי'. מה אתה מריץ ב-60 השניות הראשונות?" },
      a: { en: "uptime (load trend), dmesg -T | tail (OOM, IO errors), vmstat 1 (run queue, swap, iowait), top (top consumers, us/sy/wa/st), free -h (available, swap), df -h (full disks), iostat -x 1 (disk saturation), ss -s (connection counts). That narrows it to CPU, memory, disk or network before any deep dive.", he: "uptime (מגמת load), dmesg -T | tail (OOM, שגיאות IO), vmstat 1 (תור ריצה, swap, iowait), top (צרכנים מובילים, us/sy/wa/st), free -h (available, swap), df -h (דיסקים מלאים), iostat -x 1 (רוויית דיסק), ss -s (מספר חיבורים). זה מצמצם ל-CPU, זיכרון, דיסק או רשת לפני כל צלילה לעומק." }
    },
    {
      q: { en: "df says the disk is 100% full but du only finds 30% used. Why?", he: "df אומר שהדיסק מלא ב-100% אבל du מוצא רק 30% בשימוש. למה?" },
      a: { en: "Deleted files still held open by a process: the directory entry is gone (du can't see it) but the blocks are allocated until the last FD closes. Find with lsof +L1, then restart or signal the process to reopen its logs.", he: "קבצים מחוקים שתהליך עדיין מחזיק פתוחים: הרשומה בתיקייה נעלמה (du לא רואה) אבל הבלוקים תפוסים עד שה-FD האחרון נסגר. מוצאים עם lsof +L1, ואז restart לתהליך או signal שיפתח את הלוגים מחדש." }
    }
  ],
  quiz: [
    {
      q: { en: "top shows: 5 us, 2 sy, 45 id, 48 wa. Where do you look next?", he: "top מראה: 5 us, 2 sy, 45 id, 48 wa. לאן מסתכלים עכשיו?" },
      options: [
        { en: "Profile the app's CPU hot paths", he: "לעשות profiling ל-hot paths של ה-CPU באפליקציה" },
        { en: "iostat -x to see which disk is saturated", he: "iostat -x כדי לראות איזה דיסק רווי" },
        { en: "ss -s to count TCP connections", he: "ss -s כדי לספור חיבורי TCP" },
        { en: "Nothing, 45% idle means the box is healthy", he: "כלום, 45% idle אומר שהשרת בריא" }
      ],
      answer: 1,
      explain: { en: "48% iowait means CPUs are idle waiting on disk IO. iostat -x shows per-device await and %util.", he: "48% iowait אומר שה-CPUs יושבים ומחכים ל-IO של הדיסק. iostat -x מראה await ו-%util לכל דיסק." }
    },
    {
      q: { en: "Your app runs in Docker but you can't reach it. ss -tlnp inside shows 127.0.0.1:3000. What's wrong?", he: "האפליקציה רצה ב-Docker ואי אפשר להגיע אליה. ss -tlnp בפנים מראה 127.0.0.1:3000. מה הבעיה?" },
      options: [
        { en: "The port mapping is missing -p", he: "חסר port mapping עם -p" },
        { en: "The firewall blocks port 3000", he: "ה-firewall חוסם את פורט 3000" },
        { en: "The app binds only to localhost inside the container; it must listen on 0.0.0.0", he: "האפליקציה מאזינה רק ל-localhost בתוך הקונטיינר; היא חייבת להאזין ל-0.0.0.0" },
        { en: "DNS is misconfigured", he: "ה-DNS מוגדר לא נכון" }
      ],
      answer: 2,
      explain: { en: "Inside a container, 127.0.0.1 is the container's own loopback; traffic forwarded via -p arrives on its eth0. Bind to 0.0.0.0.", he: "בתוך קונטיינר, 127.0.0.1 הוא ה-loopback של הקונטיינר עצמו; traffic שמגיע דרך -p נכנס דרך eth0 שלו. צריך להאזין על 0.0.0.0." }
    },
    {
      q: { en: "A process silently disappeared overnight with no app logs. Best first command?", he: "תהליך נעלם בלילה בשקט בלי לוגים באפליקציה. מה הפקודה הראשונה הכי טובה?" },
      options: [
        { en: "strace -p on the dead PID", he: "strace -p על ה-PID המת" },
        { en: "df -h", he: "df -h" },
        { en: "ss -tlnp", he: "ss -tlnp" },
        { en: "dmesg -T | grep -i -E 'killed|oom|segfault'", he: "dmesg -T | grep -i -E 'killed|oom|segfault'" }
      ],
      answer: 3,
      explain: { en: "If the kernel killed it (OOM) or it segfaulted, the app couldn't log anything — but the kernel did. You can't strace a dead process.", he: "אם ה-kernel הרג אותו (OOM) או שהיה segfault, האפליקציה לא הספיקה לכתוב כלום — אבל ה-kernel כן. ואי אפשר לעשות strace לתהליך מת." }
    }
  ],
  playground: "terminal",
  related: ["cpu", "memory", "storage-io", "processes-linux", "obs-metrics"]
});

/* ============================== VMS ============================== */
INFRA.lessons.push({
  id: "vms",
  track: "foundations",
  order: 6,
  icon: "🖥️",
  level: 1,
  minutes: 12,
  title: { en: "Virtual machines & hypervisors", he: "מכונות וירטואליות ו-hypervisors" },
  tldr: {
    en: "A VM is a full fake computer with its own kernel, carved out of a real one by a hypervisor — heavier than a container, but with a much stronger isolation wall.",
    he: "VM זה מחשב מזויף שלם עם kernel משלו, שה-hypervisor חוצב מתוך מחשב אמיתי — כבד יותר מקונטיינר, אבל עם קיר בידוד הרבה יותר חזק."
  },
  intro: {
    en: `<p>Your product is about to get a new feature: customers will upload small scripts, and you'll run them on your servers. The plan is simple. Every script gets its own container. Then, in the design review, somebody asks a quiet question: "And what separates one customer from another?"</p>
<p>"The container" is an answer, but how strong is that wall? To judge it, you need to know the older and heavier alternative, the virtual machine. In this lesson we'll see how one computer pretends to be many, compare the two walls honestly, find out why your VM sometimes slows down because of somebody else, and come back to the review with a decision.</p>`,
    he: `<p>המוצר שלך עומד לקבל פיצ'ר חדש: לקוחות יעלו סקריפטים קטנים, ואתם תריצו אותם על השרתים שלכם. התוכנית פשוטה. כל סקריפט מקבל קונטיינר משלו. ואז, ב-design review, מישהו שואל שאלה שקטה: "ומה מפריד בין לקוח אחד לאחר?"</p>
<p>"הקונטיינר" זו תשובה, אבל כמה חזק הקיר הזה? כדי לשפוט צריך להכיר את החלופה הוותיקה והכבדה יותר, המכונה הווירטואלית. בשיעור הזה נראה איך מחשב אחד מתחזה להרבה מחשבים, נשווה ביושר בין שני הקירות, נגלה למה ה-VM שלך מאטה לפעמים בגלל מישהו אחר, ונחזור ל-review עם החלטה.</p>`
  },
  analogy: {
    en: "A physical server is a building. VMs are separate apartments: each has its own front door, kitchen, plumbing and electricity meter (its own kernel and OS). Containers are rooms in a shared apartment: private doors, but one kitchen and one plumbing system (the host kernel). The hypervisor is the building management that splits the utilities — and sometimes oversells parking spots, betting not everyone comes home at once.",
    he: "שרת פיזי זה בניין. VMs הן דירות נפרדות: לכל אחת דלת כניסה, מטבח, צנרת ומונה חשמל משלה (kernel ומערכת הפעלה משלה). קונטיינרים הם חדרים בדירת שותפים: דלתות פרטיות, אבל מטבח אחד וצנרת אחת (ה-kernel של ה-host). ה-hypervisor הוא ועד הבית שמחלק את התשתיות — ולפעמים מוכר יותר חניות ממה שיש, בהימור שלא כולם יחזרו הביתה באותו זמן."
  },
  sections: [
    {
      h: { en: "One computer that pretends to be many", he: "מחשב אחד שמתחזה להרבה" },
      body: {
        en: `<p>The software that performs this trick is called a <strong>hypervisor</strong>. It creates and runs VMs, and gives each one virtual CPUs, RAM, disks and network cards. The operating system inside, called the <em>guest</em>, believes that it owns a real computer.</p>
<p>You might expect such a trick to be slow. It isn't, because modern CPUs help with special extensions (Intel VT-x, AMD-V). The guest's code runs directly on the processor at nearly full speed, and only privileged operations stop and pass through the hypervisor.</p>
<p>Hypervisors come in two types, and the difference is what they stand on:</p>
<ul><li><strong>Type 1 (bare-metal)</strong> runs directly on the hardware: VMware ESXi, Microsoft Hyper-V, Xen, and <strong>KVM</strong>, a kernel module that turns Linux itself into a hypervisor. AWS's Nitro is based on KVM, and GCP uses KVM too. This is what runs the cloud.</li>
<li><strong>Type 2 (hosted)</strong> is an application on top of a normal operating system: VirtualBox, VMware Workstation, Parallels. It's great for laptops and labs, but it adds overhead and isn't meant for production.</li></ul>
<p>On a modern Type 1 hypervisor you usually pay a few % of CPU. Storage and network IO used to be the expensive part, until drivers that know they're inside a VM (virtio) and dedicated hardware (the AWS Nitro cards) took over most of that work.</p>
<blockquote>💡 Real world: you may be running a VM right now without knowing it. Containers need a Linux kernel, so Docker Desktop on Mac and Windows quietly starts a small Linux VM (with the Apple Virtualization framework, or WSL2 on Hyper-V).</blockquote>
<p>That last detail is a good hint about the real difference between the two.</p>`,
        he: `<p>לתוכנה שעושה את הטריק הזה קוראים <strong>hypervisor</strong>. היא יוצרת ומריצה VMs, ונותנת לכל אחת CPUs וירטואליים, RAM, דיסקים וכרטיסי רשת. מערכת ההפעלה שבפנים, שנקראת <em>guest</em>, מאמינה שיש לה מחשב אמיתי.</p>
<p>היית מצפה שטריק כזה יהיה איטי. הוא לא, כי מעבדים מודרניים עוזרים עם הרחבות מיוחדות (Intel VT-x, AMD-V). הקוד של ה-guest רץ ישירות על המעבד כמעט במהירות מלאה, ורק פעולות privileged נעצרות ועוברות דרך ה-hypervisor.</p>
<p>יש שני סוגים של hypervisors, וההבדל ביניהם הוא על מה הם עומדים:</p>
<ul><li><strong>Type 1 (bare-metal)</strong> רץ ישירות על החומרה: VMware ESXi, Microsoft Hyper-V, Xen, ו-<strong>KVM</strong>, מודול של ה-kernel שהופך את Linux עצמו ל-hypervisor. Nitro של AWS מבוסס על KVM, וגם GCP משתמש ב-KVM. זה מה שמריץ את הענן.</li>
<li><strong>Type 2 (hosted)</strong> הוא אפליקציה מעל מערכת הפעלה רגילה: VirtualBox, VMware Workstation, Parallels. הוא מעולה ללפטופים ולמעבדות, אבל מוסיף overhead ולא מיועד לפרודקשן.</li></ul>
<p>על hypervisor מודרני מסוג Type 1 משלמים בדרך כלל כמה אחוזי CPU. IO של storage ושל רשת היה פעם החלק היקר, עד שדרייברים שיודעים שהם בתוך VM (כלומר virtio) וחומרה ייעודית (כרטיסי Nitro של AWS) לקחו על עצמם את רוב העבודה.</p>
<blockquote>💡 מהשטח: אולי רצה אצלך VM ממש עכשיו בלי שידעת. קונטיינרים צריכים kernel של Linux, ולכן Docker Desktop ב-Mac וב-Windows מפעיל בשקט VM קטנה של Linux (עם Apple Virtualization framework, או WSL2 על Hyper-V).</blockquote>
<p>הפרט האחרון הזה הוא רמז טוב להבדל האמיתי בין השניים.</p>`
      }
    },
    {
      h: { en: "Two walls: VM and container", he: "שני קירות: VM וקונטיינר" },
      body: {
        en: `<p>A VM pretends to be <em>hardware</em>, so it brings a kernel of its own. A container is a group of ordinary processes with restricted sight, and all the containers on a machine share the kernel of the host. Nearly everything in this table follows from the first row:</p>
<table><tr><th></th><th>VM</th><th>Container</th></tr>
<tr><td>Kernel</td><td>Own guest kernel</td><td>Shares the host kernel</td></tr>
<tr><td>Boot time</td><td>~30 s – minutes</td><td>~100 ms – seconds</td></tr>
<tr><td>Size</td><td>GBs (full OS)</td><td>MBs (app + libs)</td></tr>
<tr><td>Isolation</td><td>Hardware-enforced, strong</td><td>Kernel features (namespaces/cgroups), weaker</td></tr>
<tr><td>Density</td><td>Tens per host</td><td>Hundreds per host</td></tr>
<tr><td>Different OS?</td><td>Yes (Windows on Linux host)</td><td>No — Linux containers need a Linux kernel</td></tr></table>
<p>The container wins on weight: it starts in a moment, takes little space, and hundreds fit on one host. The VM wins on isolation. A bug in the kernel that is exploited from inside a container can reach the host, and from there the other containers. Escaping from a VM requires a bug in the hypervisor, and those are much rarer.</p>
<p>In daily life you don't have to choose, because the two <strong>stack</strong>. Your Kubernetes nodes are VMs (EC2, GCE), and containers run inside them. The VM gives the cloud provider a hard wall between customers, and the container gives you fast, dense packaging for applications that trust each other.</p>
<blockquote>💡 Real world: AWS Lambda and Fargate run each customer's code in <strong>Firecracker microVMs</strong>, small VMs that boot in ~125 ms with ~5 MB of overhead. You get nearly the speed of a container with the isolation of a VM.</blockquote>
<p>Keep that example in mind for the design review. But first, there's something that even a strong wall doesn't block: noise.</p>`,
        he: `<p>VM מתחזה ל<em>חומרה</em>, ולכן היא מביאה איתה kernel משלה. קונטיינר הוא קבוצה של תהליכים רגילים עם שדה ראייה מוגבל, וכל הקונטיינרים על מכונה חולקים את ה-kernel של ה-host. כמעט כל מה שיש בטבלה הזו נובע מהשורה הראשונה:</p>
<table><tr><th></th><th>VM</th><th>קונטיינר</th></tr>
<tr><td>Kernel</td><td>kernel משלה (guest)</td><td>חולק את ה-kernel של ה-host</td></tr>
<tr><td>זמן עלייה</td><td>~30 שניות עד דקות</td><td>~100 ms עד שניות</td></tr>
<tr><td>גודל</td><td>GBs (מערכת הפעלה מלאה)</td><td>MBs (אפליקציה + ספריות)</td></tr>
<tr><td>בידוד</td><td>נאכף בחומרה, חזק</td><td>פיצ'רים של ה-kernel (namespaces/cgroups), חלש יותר</td></tr>
<tr><td>צפיפות</td><td>עשרות ל-host</td><td>מאות ל-host</td></tr>
<tr><td>מערכת הפעלה אחרת?</td><td>כן (Windows על host של Linux)</td><td>לא — קונטיינרים של Linux צריכים kernel של Linux</td></tr></table>
<p>הקונטיינר מנצח במשקל: הוא עולה תוך רגע, תופס מעט מקום, ומאות כאלה נכנסים על host אחד. ה-VM מנצחת בבידוד. באג ב-kernel שמנוצל מתוך קונטיינר יכול להגיע ל-host, ומשם לשאר הקונטיינרים. כדי לברוח מ-VM צריך באג ב-hypervisor, ואלה הרבה יותר נדירים.</p>
<p>ביומיום לא חייבים לבחור, כי השניים <strong>נערמים</strong> זה על זה. ה-nodes של Kubernetes שלך הם VMs (EC2, GCE), והקונטיינרים רצים בתוכם. ה-VM נותנת לספק הענן קיר קשיח בין לקוחות, והקונטיינר נותן לך אריזה מהירה וצפופה לאפליקציות שסומכות זו על זו.</p>
<blockquote>💡 מהשטח: AWS Lambda ו-Fargate מריצים את הקוד של כל לקוח בתוך <strong>Firecracker microVMs</strong>, VMs קטנות שעולות תוך ~125 ms עם overhead של ~5 MB. מקבלים כמעט את המהירות של קונטיינר עם הבידוד של VM.</blockquote>
<p>שמור את הדוגמה הזו בראש בשביל ה-design review. אבל קודם, יש משהו שגם קיר חזק לא עוצר: רעש.</p>`
      }
    },
    {
      h: { en: "Why is my VM slow when I did nothing?", he: "למה ה-VM שלי איטית כשלא עשיתי כלום?" },
      body: {
        en: `<p>The neighbours behind the wall still use the same building. A <strong>vCPU</strong> is a thread that the hypervisor schedules onto a physical core, usually onto one hyperthread. The hypervisor may <strong>overcommit</strong>: sell 64 vCPUs on a host that has 32 hyperthreads, betting that most VMs do nothing most of the time. The same can be done with RAM. It's excellent for utilization and risky for performance.</p>
<p>When everyone becomes busy at once, you meet a <strong>noisy neighbour</strong>. Your VM wants to run, and the physical core is serving somebody else. Linux reports this as <strong>steal time</strong>, the <code>st</code> value in top. If it stays above ~5–10%, you're paying for CPU that you don't receive. Shared disks and network cards have noisy neighbours of their own.</p>
<p>The cloud sells this bet openly, too. <strong>Burstable</strong> instances (t3/t4g on AWS) are cheap because they promise only a baseline, for example 20%, plus CPU credits for short efforts. Run hot for too long, and either you're held back to the baseline (standard mode) or you pay extra for the CPU you use above it (unlimited mode, the default on t3). Families such as c7i and m7i don't overcommit CPU, and "dedicated hosts" give you the whole machine.</p>
<blockquote>⚠️ Production tip: never run a latency-critical database on a t3 "because it's cheap". The credits will run out at 2 PM on launch day. In standard mode it drops to 20% of a vCPU, and in unlimited mode the bill stops being cheap.</blockquote>
<p>So when a VM slows down and your code hasn't changed, look at <code>st</code> before you start profiling. The remaining question is where these machines come from, and when it's worth having one at all.</p>`,
        he: `<p>השכנים שמעבר לקיר עדיין משתמשים באותו בניין. <strong>vCPU</strong> הוא thread שה-hypervisor מתזמן על ליבה פיזית, בדרך כלל על hyperthread אחד. ה-hypervisor יכול לעשות <strong>overcommit</strong>: למכור 64 vCPUs על host שיש לו 32 hyperthreads, בהימור שרוב ה-VMs לא עושות כלום רוב הזמן. אפשר לעשות את זה גם עם RAM. זה מצוין לניצולת ומסוכן לביצועים.</p>
<p>כשכולם נהיים עסוקים בבת אחת, פוגשים <strong>שכן רועש</strong> (noisy neighbour). ה-VM שלך רוצה לרוץ, והליבה הפיזית משרתת מישהו אחר. Linux מדווח על זה בתור <strong>steal time</strong>, הערך <code>st</code> ב-top. אם הוא נשאר מעל ~5–10%, אתה משלם על CPU שאתה לא מקבל. גם לדיסקים ולכרטיסי רשת משותפים יש שכנים רועשים משלהם.</p>
<p>הענן גם מוכר את ההימור הזה בגלוי. מכונות <strong>burstable</strong> (t3/t4g ב-AWS) הן זולות כי הן מבטיחות רק baseline, למשל 20%, ועוד CPU credits למאמצים קצרים. אם תרוץ חזק יותר מדי זמן, או שתורד חזרה ל-baseline (מצב standard) או שתשלם תוספת על ה-CPU שמעליו (מצב unlimited, ברירת המחדל ב-t3). משפחות כמו c7i ו-m7i לא עושות overcommit ל-CPU, ו-"dedicated hosts" נותנים לך את כל המכונה.</p>
<blockquote>⚠️ טיפ לפרודקשן: לעולם אל תריץ database קריטי ל-latency על t3 "כי זה זול". ה-credits ייגמרו ב-14:00 ביום ההשקה. במצב standard הוא ירד ל-20% של vCPU, ובמצב unlimited החשבון כבר לא יהיה זול.</blockquote>
<p>אז כש-VM מאטה והקוד שלך לא השתנה, הסתכל על <code>st</code> לפני שאתה מתחיל profiling. נשארה השאלה מאיפה המכונות האלה מגיעות, ומתי בכלל שווה להחזיק אחת.</p>`
      }
    },
    {
      h: { en: "Back to the review: when a VM is still the right answer", he: "חזרה ל-review: מתי VM היא עדיין התשובה הנכונה" },
      body: {
        en: `<p>A VM starts its life as an <strong>image</strong>: a snapshot of a full disk with the operating system, packages and configuration (an AMI on AWS, or a qcow2/VMDK file). Teams "bake" such images with <strong>Packer</strong>, so that a new VM boots ready to serve. These are known as "golden images". The details that differ from one machine to another, such as the hostname, SSH keys and the script that joins the cluster, are added on the first boot by <strong>cloud-init</strong>. Autoscaling groups then launch as many copies as they need.</p>
<p>With images, replacing a VM takes minutes, so weight alone is no longer a reason to avoid it. Here is when it's still the better choice:</p>
<ul><li><strong>You need strong isolation between tenants</strong>, because the code comes from customers you don't trust.</li>
<li><strong>You need another kernel or operating system</strong>: Windows, custom kernel modules or a specific kernel version.</li>
<li><strong>The machine is special and lives long</strong>: a big database on dedicated NVMe, software with a licence tied to the machine, or a legacy application that nobody dares to put in a container.</li>
<li><strong>You need something at hardware level</strong>: GPU passthrough, SR-IOV networking, or compliance rules that demand VM boundaries.</li></ul>
<p>The first item is our design review, almost word for word. Scripts from different customers shouldn't share a kernel, so a plain container isn't enough of a wall. Give each customer a VM, or a microVM like the one Lambda uses, and run the container inside it if you like the packaging.</p>
<p>And if everything you run is your own code, in containers? You still manage VMs, because they are your nodes. Know how to read their steal time, and choose their instance family on purpose.</p>
<p>To see exactly what a container is made of, and why its wall is thinner, continue to <a href="#/lesson/container-internals">container internals</a>. If you're still asking why containers won anyway, go to <a href="#/lesson/docker-why">why Docker</a>.</p>`,
        he: `<p>VM מתחילה את החיים שלה בתור <strong>image</strong>: snapshot של דיסק שלם עם מערכת ההפעלה, החבילות וה-config (למשל AMI ב-AWS, או קובץ qcow2/VMDK). צוותים "אופים" images כאלה עם <strong>Packer</strong>, כדי ש-VM חדשה תעלה מוכנה לעבודה. קוראים להם "golden images". את הפרטים שמשתנים ממכונה למכונה, כמו hostname, מפתחות SSH והסקריפט שמצטרף ל-cluster, מוסיף <strong>cloud-init</strong> ב-boot הראשון. אחר כך autoscaling groups מרימות כמה עותקים שצריך.</p>
<p>עם images, החלפה של VM לוקחת דקות, ולכן המשקל לבדו הוא כבר לא סיבה להימנע ממנה. הנה מתי היא עדיין הבחירה הטובה יותר:</p>
<ul><li><strong>צריך בידוד חזק בין לקוחות</strong> (multi-tenant), כי הקוד מגיע מלקוחות שאתה לא סומך עליהם.</li>
<li><strong>צריך kernel אחר או מערכת הפעלה אחרת</strong>: Windows, מודולים מותאמים של ה-kernel או גרסת kernel ספציפית.</li>
<li><strong>המכונה מיוחדת וחיה הרבה זמן</strong>: database גדול על NVMe ייעודי, תוכנה עם רישיון שקשור למכונה, או אפליקציית legacy שאף אחד לא מעז להכניס לקונטיינר.</li>
<li><strong>צריך משהו ברמת החומרה</strong>: GPU passthrough, SR-IOV לרשת, או דרישות compliance שמחייבות גבולות של VM.</li></ul>
<p>הסעיף הראשון הוא ה-design review שלנו, כמעט מילה במילה. סקריפטים של לקוחות שונים לא צריכים לחלוק kernel, ולכן קונטיינר רגיל הוא לא קיר מספיק. תן לכל לקוח VM, או microVM כמו זו ש-Lambda משתמשת בה, והרץ בתוכה את הקונטיינר אם האריזה נוחה לך.</p>
<p>ואם כל מה שאתה מריץ הוא קוד שלך, בקונטיינרים? אתה עדיין מנהל VMs, כי הן ה-nodes שלך. דע לקרוא את ה-steal time שלהן, ובחר את ה-instance family שלהן בכוונה.</p>
<p>כדי לראות ממה בדיוק עשוי קונטיינר, ולמה הקיר שלו דק יותר, המשך אל <a href="#/lesson/container-internals">מה יש בתוך קונטיינר</a>. ואם אתה עדיין שואל למה הקונטיינרים ניצחו בכל זאת, עבור אל <a href="#/lesson/docker-why">למה Docker</a>.</p>`
      }
    }
  ],
  diagram: `   VMs (Type 1)                         Containers
  +--------+ +--------+            +-----+ +-----+ +-----+
  | App A  | | App B  |            |App A| |App B| |App C|
  | libs   | | libs   |            |libs | |libs | |libs |
  | Guest  | | Guest  |            +-----+ +-----+ +-----+
  | kernel | | kernel |            | container runtime     |
  +--------+ +--------+            | HOST kernel (shared)  |
  |   Hypervisor (KVM)  |          +-----------------------+
  |   Hardware          |          | (usually itself a VM!) |`,
  handsOn: [
    { cmd: "systemd-detect-virt", what: { en: "Are you on a VM (kvm, amazon, microsoft), in a container (docker), or on bare metal (none)?", he: "אתה על VM (kvm, amazon, microsoft), בתוך קונטיינר (docker), או על bare metal (none)?" } },
    { cmd: "grep -E -c 'vmx|svm' /proc/cpuinfo", what: { en: "Non-zero = the CPU exposes hardware virtualization (needed to run VMs/KVM).", he: "לא אפס = ה-CPU חושף virtualization בחומרה (נדרש כדי להריץ VMs/KVM)." } },
    { cmd: "top -bn1 | grep Cpu", what: { en: "Look at 'st' — steal time stolen by the hypervisor for other VMs.", he: "להסתכל על st — זמן שה-hypervisor 'גנב' בשביל VMs אחרות." } },
    { cmd: "multipass launch --name lab 22.04 && multipass shell lab", what: { en: "Spin up a real Ubuntu VM on your laptop in under a minute (Canonical Multipass).", he: "להרים VM אמיתית של Ubuntu על הלפטופ בפחות מדקה (Canonical Multipass)." } }
  ],
  mnemonic: {
    en: "\"VMs fake the HARDWARE, containers fake the OS.\" Type 1 sits on the metal, Type 2 sits on your desktop.",
    he: "\"VM מזייפת את החומרה, קונטיינר מזייף את מערכת ההפעלה.\" Type 1 יושב על הברזל, Type 2 יושב על הדסקטופ."
  },
  pitfalls: [
    { en: "Assuming containers give VM-level isolation. They share the kernel; for hostile multi-tenancy use VMs, gVisor or Kata/Firecracker.", he: "להניח שקונטיינרים נותנים בידוד ברמת VM. הם חולקים kernel; ל-multi-tenancy עוין משתמשים ב-VMs, gVisor או Kata/Firecracker." },
    { en: "Running sustained workloads on burstable instances and blaming the code when CPU credits run out.", he: "להריץ עומסים קבועים על מכונות burstable ולהאשים את הקוד כשה-CPU credits נגמרים." },
    { en: "Hand-configuring VMs via SSH (snowflake servers). Bake images or use config management so any VM can be replaced in minutes.", he: "להגדיר VMs ידנית דרך SSH (snowflake servers). 'אופים' images או משתמשים ב-config management כדי שכל VM תהיה ניתנת להחלפה תוך דקות." }
  ],
  interview: [
    {
      q: { en: "What's the fundamental difference between a VM and a container?", he: "מה ההבדל המהותי בין VM לקונטיינר?" },
      a: { en: "A VM virtualizes hardware and runs its own kernel on a hypervisor; a container is an isolated process sharing the host kernel, using namespaces and cgroups. VMs: stronger isolation, any OS, heavier and slower to start. Containers: lightweight, fast, dense, but a kernel vulnerability is shared.", he: "VM מבצעת וירטואליזציה לחומרה ומריצה kernel משלה מעל hypervisor; קונטיינר הוא תהליך מבודד שחולק את ה-kernel של ה-host, בעזרת namespaces ו-cgroups. VMs: בידוד חזק יותר, כל מערכת הפעלה, כבדות ואיטיות לעלות. קונטיינרים: קלים, מהירים, צפופים, אבל חולשה ב-kernel משותפת לכולם." }
    },
    {
      q: { en: "What is CPU steal time and what does a high value tell you?", he: "מה זה CPU steal time ומה ערך גבוה אומר?" },
      a: { en: "The percentage of time your vCPU was ready to run but the hypervisor was serving another guest. High sustained steal means contention on the physical host (noisy neighbour or an overcommitted/burstable instance). Fix by moving to a larger or non-burstable instance, or a dedicated host.", he: "אחוז הזמן שה-vCPU שלך היה מוכן לרוץ אבל ה-hypervisor שירת guest אחר. steal גבוה לאורך זמן אומר תחרות על ה-host הפיזי (שכן רועש או instance עם overcommit/burstable). פותרים במעבר ל-instance גדול יותר או לא-burstable, או ל-dedicated host." }
    }
  ],
  quiz: [
    {
      q: { en: "Which is a Type 1 hypervisor?", he: "מה מהבאים הוא hypervisor מסוג 1?" },
      options: [
        { en: "VirtualBox", he: "VirtualBox" },
        { en: "Docker", he: "Docker" },
        { en: "KVM", he: "KVM" },
        { en: "VMware Workstation", he: "VMware Workstation" }
      ],
      answer: 2,
      explain: { en: "KVM turns the Linux kernel itself into a bare-metal hypervisor (it powers AWS Nitro and GCP). VirtualBox and Workstation are Type 2; Docker isn't a hypervisor at all.", he: "KVM הופך את ה-kernel של Linux עצמו ל-hypervisor על הברזל (הוא מריץ את AWS Nitro ו-GCP). VirtualBox ו-Workstation הם Type 2; Docker הוא בכלל לא hypervisor." }
    },
    {
      q: { en: "You need to run untrusted code from many customers on shared hardware. Safest choice?", he: "צריך להריץ קוד לא אמין מהרבה לקוחות על חומרה משותפת. מה הבחירה הכי בטוחה?" },
      options: [
        { en: "One container per customer on the same host", he: "קונטיינר לכל לקוח על אותו host" },
        { en: "A microVM (e.g. Firecracker) or VM per customer", he: "microVM (למשל Firecracker) או VM לכל לקוח" },
        { en: "One process per customer with different Unix users", he: "תהליך לכל לקוח עם Unix users שונים" },
        { en: "One Kubernetes namespace per customer", he: "Kubernetes namespace לכל לקוח" }
      ],
      answer: 1,
      explain: { en: "Containers and namespaces share the host kernel — one kernel bug breaks the wall. Hardware virtualization gives a much stronger boundary, which is why Lambda uses Firecracker.", he: "קונטיינרים ו-namespaces חולקים את ה-kernel — באג אחד ב-kernel שובר את הקיר. וירטואליזציה בחומרה נותנת גבול הרבה יותר חזק, ובגלל זה Lambda משתמשת ב-Firecracker." }
    },
    {
      q: { en: "top on a cloud VM shows 'st' at 25%. What does it mean?", he: "top על VM בענן מראה st של 25%. מה זה אומר?" },
      options: [
        { en: "25% of the time your vCPU wanted to run but the hypervisor gave the core to others", he: "25% מהזמן ה-vCPU שלך רצה לרוץ אבל ה-hypervisor נתן את ה-core לאחרים" },
        { en: "25% of CPU is spent on storage IO", he: "25% מה-CPU הולך על IO של storage" },
        { en: "A process is stealing memory", he: "תהליך גונב זיכרון" },
        { en: "25% of CPU is in kernel mode", he: "25% מה-CPU במצב kernel" }
      ],
      answer: 0,
      explain: { en: "Steal time = CPU time taken away by the hypervisor. 25% is severe: noisy neighbours or exhausted burst credits. Kernel time is 'sy', IO wait is 'wa'.", he: "Steal time = זמן CPU שה-hypervisor לקח ממך. 25% זה חמור: שכנים רועשים או burst credits שנגמרו. זמן kernel זה sy, המתנה ל-IO זה wa." }
    }
  ],
  related: ["cpu", "docker-why", "container-internals", "k8s-architecture"]
});

/* ============================== LATENCY NUMBERS ============================== */
INFRA.lessons.push({
  id: "latency-numbers",
  track: "foundations",
  order: 7,
  icon: "⏱️",
  level: 2,
  minutes: 10,
  title: { en: "Latency numbers every engineer should know", he: "מספרי latency שכל מהנדס חייב להכיר" },
  tldr: {
    en: "RAM is ~100x slower than L1 cache, SSD ~1,000x slower than RAM, and a cross-ocean round trip is ~150 ms of pure physics — design by these orders of magnitude, not by vibes.",
    he: "RAM איטי פי ~100 מ-L1 cache, SSD איטי פי ~1,000 מ-RAM, ו-round trip מעבר לאוקיינוס זה ~150 ms של פיזיקה טהורה — מתכננים לפי סדרי הגודל האלה, לא לפי תחושות בטן."
  },
  intro: {
    en: `<p>A page shows a list of 500 orders. On your laptop it opens at once. In staging, where the database sits on another machine, the same page takes a noticeable moment, and nobody changed a line of code. The CPU is idle, the database says that every query is fast, and both of them are telling the truth.</p>
<p>The answer is in a short table of numbers that every engineer should have in their head. You don't need them exactly. You need to know that one thing is a hundred times slower than another, and a third is a million times slower. By the end of this lesson you'll be able to explain that page with one multiplication, and to spot such problems before the code is written.</p>`,
    he: `<p>עמוד אחד מציג רשימה של 500 הזמנות. על הלפטופ שלך הוא נפתח מיד. ב-staging, שם ה-database יושב על מכונה אחרת, אותו עמוד לוקח רגע מורגש, ואף אחד לא שינה שורת קוד. ה-CPU פנוי, ה-database אומר שכל query מהיר, ושניהם אומרים אמת.</p>
<p>התשובה נמצאת בטבלה קצרה של מספרים שכל מהנדס צריך להחזיק בראש. לא צריך לדעת אותם במדויק. צריך לדעת שדבר אחד איטי פי מאה מדבר אחר, ודבר שלישי איטי פי מיליון. בסוף השיעור תוכל להסביר את העמוד הזה בפעולת כפל אחת, ולזהות בעיות כאלה עוד לפני שהקוד נכתב.</p>`
  },
  analogy: {
    en: "Imagine your CPU is a chef who needs an ingredient. L1 cache: it's already in hand. RAM: walk to the fridge across the kitchen. SSD: drive to the supermarket. Disk seek: order it from abroad. A cross-continent network call: send a letter by ship and wait for the reply. If you knew the chef would ship letters across the ocean for every egg, you'd redesign the recipe — that's what caching and batching are.",
    he: "תדמיין שה-CPU הוא שף שצריך מצרך. L1 cache: כבר ביד. RAM: ללכת למקרר בצד השני של המטבח. SSD: לנסוע לסופר. Disk seek: להזמין מחו\"ל. קריאת רשת חוצת יבשות: לשלוח מכתב באונייה ולחכות לתשובה. אם היית יודע שהשף שולח מכתב מעבר לים בשביל כל ביצה, היית מעצב את המתכון מחדש — זה בדיוק מה ש-caching ו-batching הם."
  },
  sections: [
    {
      h: { en: "How long does everything take?", he: "כמה זמן לוקח כל דבר?" },
      body: {
        en: `<p>Here is the table, with approximate values for modern hardware. Don't memorize it now. Move your eyes down the right column and notice where the unit changes, from ns to µs and from µs to ms:</p>
<table><tr><th>Operation</th><th>Latency</th></tr>
<tr><td>L1 cache reference</td><td>~1 ns</td></tr>
<tr><td>Branch mispredict</td><td>~3 ns</td></tr>
<tr><td>L2 cache reference</td><td>~4 ns</td></tr>
<tr><td>Mutex lock/unlock (uncontended)</td><td>~17 ns</td></tr>
<tr><td>Main memory (RAM) reference</td><td>~100 ns</td></tr>
<tr><td>Compress 1 KB (fast codec)</td><td>~2 µs</td></tr>
<tr><td>Read 1 MB sequentially from RAM</td><td>~10–50 µs</td></tr>
<tr><td>NVMe SSD random 4K read</td><td>~20–100 µs</td></tr>
<tr><td>Round trip within same datacenter/AZ</td><td>~0.5 ms</td></tr>
<tr><td>Read 1 MB sequentially from SSD</td><td>~0.2–1 ms</td></tr>
<tr><td>Round trip between AZs in a region</td><td>~1–2 ms</td></tr>
<tr><td>HDD seek</td><td>~5–10 ms</td></tr>
<tr><td>Round trip US East ↔ US West</td><td>~60–70 ms</td></tr>
<tr><td>Round trip Tel Aviv ↔ Frankfurt</td><td>~50–60 ms</td></tr>
<tr><td>Round trip US East ↔ Europe</td><td>~80–90 ms</td></tr>
<tr><td>Round trip California ↔ Netherlands / Tel Aviv ↔ US West</td><td>~150 ms</td></tr></table>
<p>Each change of unit is a factor of a thousand. Roughly speaking, the top of the table is what happens inside the processor, then comes memory, then disks and the network inside a data center, and at the bottom is the distance between continents.</p>
<p>Exact values move with the hardware, so what you should remember is the <strong>ratios</strong>. As you go down, the table jumps by roughly an order of magnitude again and again. The trouble is that all of these numbers feel the same to us: very small. Let's fix that.</p>`,
        he: `<p>הנה הטבלה, עם ערכים בקירוב לחומרה מודרנית. אל תשנן אותה עכשיו. עבור עם העיניים על עמודת ה-latency מלמעלה למטה ושים לב איפה היחידה מתחלפת, מ-ns ל-µs ומ-µs ל-ms:</p>
<table><tr><th>פעולה</th><th>Latency</th></tr>
<tr><td>גישה ל-L1 cache</td><td>~1 ns</td></tr>
<tr><td>Branch mispredict</td><td>~3 ns</td></tr>
<tr><td>גישה ל-L2 cache</td><td>~4 ns</td></tr>
<tr><td>Mutex lock/unlock (בלי תחרות)</td><td>~17 ns</td></tr>
<tr><td>גישה לזיכרון ראשי (RAM)</td><td>~100 ns</td></tr>
<tr><td>דחיסת 1 KB (codec מהיר)</td><td>~2 µs</td></tr>
<tr><td>קריאת 1 MB סדרתית מ-RAM</td><td>~10–50 µs</td></tr>
<tr><td>קריאת 4K רנדומלית מ-NVMe SSD</td><td>~20–100 µs</td></tr>
<tr><td>Round trip בתוך אותו datacenter/AZ</td><td>~0.5 ms</td></tr>
<tr><td>קריאת 1 MB סדרתית מ-SSD</td><td>~0.2–1 ms</td></tr>
<tr><td>Round trip בין AZs באותו region</td><td>~1–2 ms</td></tr>
<tr><td>HDD seek</td><td>~5–10 ms</td></tr>
<tr><td>Round trip בין מזרח למערב ארה"ב</td><td>~60–70 ms</td></tr>
<tr><td>Round trip תל אביב ↔ פרנקפורט</td><td>~50–60 ms</td></tr>
<tr><td>Round trip מזרח ארה"ב ↔ אירופה</td><td>~80–90 ms</td></tr>
<tr><td>Round trip קליפורניה ↔ הולנד / תל אביב ↔ מערב ארה"ב</td><td>~150 ms</td></tr></table>
<p>כל החלפה של יחידה היא פי אלף. באופן גס, החלק העליון של הטבלה הוא מה שקורה בתוך המעבד, אחריו הזיכרון, אחריו הדיסקים והרשת בתוך data center, ולמטה נמצא המרחק בין יבשות.</p>
<p>הערכים המדויקים זזים עם החומרה, ולכן מה שצריך לזכור הוא <strong>היחסים</strong>. ככל שיורדים, הטבלה קופצת שוב ושוב בערך בסדר גודל. הבעיה היא שכל המספרים האלה מרגישים לנו אותו דבר: קטנים מאוד. בוא נתקן את זה.</p>`
      }
    },
    {
      h: { en: "What if one nanosecond were a second?", he: "מה אם ננו-שנייה אחת הייתה שנייה?" },
      body: {
        en: `<p>Multiply everything by a billion, so that 1 ns becomes 1 second. Now imagine that you are the processor, and you've just asked for a piece of data:</p>
<ul><li><strong>L1 cache</strong>: 1 second, a heartbeat.</li>
<li><strong>L2 cache</strong>: 4 seconds, a deep breath.</li>
<li><strong>RAM</strong>: ~1.5 minutes, enough to make instant coffee.</li>
<li><strong>NVMe read</strong>: ~1 day, like waiting for a delivery.</li>
<li><strong>Network round trip in the same data center</strong>: ~6 days, a work week.</li>
<li><strong>Round trip between AZs</strong>: ~2–3 weeks, a vacation.</li>
<li><strong>HDD seek</strong>: ~3–4 months, a semester.</li>
<li><strong>US East ↔ Europe</strong>: ~2.7 years, a full degree.</li>
<li><strong>Round trip to the other side of the planet (150 ms)</strong>: ~4.8 years.</li>
<li><strong>Rebooting a server (~1 min)</strong>: ~1,900 years, since the Roman Empire.</li></ul>
<p>Now look at our list of 500 orders. The code loads the list, and then asks the database about each order separately. This pattern is called <strong>N+1 queries</strong>. Every query is fast, but each one is a round trip: 500 × 0.5 ms = 250 ms. The CPU spends a <em>work week</em> waiting, and then does it again, 500 times.</p>
<p>On the laptop the database was on the same machine, so the trip cost almost nothing and the problem was invisible. Meanwhile, a loop over 1 million items in memory, the kind that makes reviewers nervous, takes only milliseconds.</p>
<blockquote>💡 Real world: light travels through fiber at ~200,000 km/s, so every 1,000 km costs ~10 ms of round trip <em>at minimum</em>. No engineering beats physics. The only solution is to move the data closer, with a CDN, an edge location or regional replicas.</blockquote>
<p>So we know what hurts. What do we do differently tomorrow?</p>`,
        he: `<p>נכפיל הכול במיליארד, כך ש-1 ns הופך לשנייה אחת. עכשיו דמיין שאתה המעבד, והרגע ביקשת פיסת מידע:</p>
<ul><li><strong>L1 cache</strong>: שנייה 1, פעימת לב.</li>
<li><strong>L2 cache</strong>: 4 שניות, נשימה עמוקה.</li>
<li><strong>RAM</strong>: ~דקה וחצי, מספיק כדי להכין נס קפה.</li>
<li><strong>קריאה מ-NVMe</strong>: ~יום, כמו לחכות למשלוח.</li>
<li><strong>Round trip ברשת באותו data center</strong>: ~6 ימים, שבוע עבודה.</li>
<li><strong>Round trip בין AZs</strong>: ~2–3 שבועות, חופשה.</li>
<li><strong>HDD seek</strong>: ~3–4 חודשים, סמסטר.</li>
<li><strong>מזרח ארה"ב ↔ אירופה</strong>: ~2.7 שנים, תואר שלם.</li>
<li><strong>Round trip לצד השני של העולם (150 ms)</strong>: ~4.8 שנים.</li>
<li><strong>Reboot לשרת (~דקה)</strong>: ~1,900 שנה, מאז האימפריה הרומית.</li></ul>
<p>עכשיו הסתכל על הרשימה שלנו, 500 הזמנות. הקוד טוען את הרשימה, ואז שואל את ה-database על כל הזמנה בנפרד. לדפוס הזה קוראים <strong>N+1 queries</strong>. כל query מהיר, אבל כל אחד הוא round trip. החשבון פשוט: 500 × 0.5 ms = 250 ms. ה-CPU מבלה <em>שבוע עבודה</em> בהמתנה, ואז עושה את זה שוב, 500 פעמים.</p>
<p>על הלפטופ ה-database היה על אותה מכונה, ולכן הנסיעה כמעט לא עלתה כלום והבעיה הייתה בלתי נראית. לעומת זאת, לולאה על מיליון איברים בזיכרון, מהסוג שמלחיץ reviewers, לוקחת רק מילישניות.</p>
<blockquote>💡 מהשטח: האור נע בסיב אופטי במהירות של ~200,000 ק"מ לשנייה, ולכן כל 1,000 ק"מ עולים ~10 ms של round trip <em>לכל הפחות</em>. שום הנדסה לא מנצחת פיזיקה. הפתרון היחיד הוא לקרב את הנתונים, עם CDN, עם edge או עם replicas אזוריים.</blockquote>
<p>אז אנחנו יודעים מה כואב. מה עושים אחרת ממחר?</p>`
      }
    },
    {
      h: { en: "From numbers to decisions", he: "מהמספרים להחלטות" },
      body: {
        en: `<p>The nice thing about these numbers is that they turn an argument about architecture into arithmetic. Let's go through the decisions they make for you.</p>
<p><strong>Batch the network calls.</strong> One query that returns 500 rows beats 500 queries, and that's the fix for our page: one round trip instead of hundreds. The same is true for Redis, where <code>MGET</code> or pipelining replaces 500 separate <code>GET</code> commands.</p>
<p><strong>Cache close to the consumer.</strong> A cache inside the process answers in ~100 ns, Redis in the same AZ in ~0.5 ms, a database that reads from disk in several ms, and another region in tens of ms. Every step away from the code is a jump, not a small addition.</p>
<p><strong>Count the hops between services.</strong> A request that passes through 6 services one after the other, at 2 ms each, spends 12 ms on travel before anyone has done any work. If the calls don't depend on each other, run them in parallel.</p>
<p><strong>Keep synchronous calls inside one region.</strong> A synchronous call to another region on the hot path adds 70–150 ms to every user request. Replicate the data asynchronously instead.</p>
<p><strong>Write a latency budget.</strong> Suppose your SLO is p99 &lt; 200 ms and the user is 150 ms away. You have ~50 ms left for everything else, and no optimization in the code will change that. A closer region or a CDN will.</p>
<blockquote>⚠️ Production tip: traffic between AZs isn't only slower (~1–2 ms), it's also <strong>billed</strong> (~$0.01/GB in each direction on AWS). Services that talk a lot across AZs can cost real money.</blockquote>
<p>Next time somebody suggests a design, ask one question before any other: <em>how many round trips is this, and how long is each one?</em> That question would have caught our slow page in the review, with a multiplication on a napkin.</p>
<p>From here, continue to <a href="#/lesson/net-osi-tcpip">the network layers</a> to see what happens during one of those round trips, or to <a href="#/lesson/storage-io">storage and IO</a> for the disk rows of the table.</p>`,
        he: `<p>היופי במספרים האלה הוא שהם הופכים ויכוח על ארכיטקטורה לחשבון. בוא נעבור על ההחלטות שהם מקבלים בשבילך.</p>
<p><strong>אחד את קריאות הרשת (batching).</strong> query אחד שמחזיר 500 שורות מנצח 500 queries, וזה גם התיקון לעמוד שלנו: round trip אחד במקום מאות. אותו דבר נכון ב-Redis, שם <code>MGET</code> או pipelining מחליפים 500 פקודות <code>GET</code> נפרדות.</p>
<p><strong>שים את ה-cache קרוב לצרכן.</strong> cache בתוך התהליך עונה תוך ~100 ns. אחריו Redis באותו AZ תוך ~0.5 ms, אחר כך database שקורא מהדיסק תוך כמה ms, ו-region אחר תוך עשרות ms. כל צעד שמתרחק מהקוד הוא קפיצה, לא תוספת קטנה.</p>
<p><strong>ספור את ה-hops בין השירותים.</strong> בקשה שעוברת דרך 6 שירותים בזה אחר זה, 2 ms כל אחד, מבזבזת 12 ms על נסיעות לפני שמישהו עשה עבודה כלשהי. אם הקריאות לא תלויות זו בזו, הרץ אותן במקביל.</p>
<p><strong>השאר קריאות סינכרוניות בתוך region אחד.</strong> קריאה סינכרונית ל-region אחר ב-hot path מוסיפה 70–150 ms לכל בקשה של משתמש. עדיף לשכפל את הנתונים בצורה אסינכרונית.</p>
<p><strong>כתוב latency budget.</strong> נניח שה-SLO שלך הוא p99 &lt; 200 ms והמשתמש נמצא במרחק 150 ms. נשארו לך ~50 ms לכל השאר, ושום אופטימיזציה בקוד לא תשנה את זה. region קרוב יותר או CDN כן ישנו.</p>
<blockquote>⚠️ טיפ לפרודקשן: תעבורה בין AZs היא לא רק איטית יותר (~1–2 ms), היא גם <strong>עולה כסף</strong> (~$0.01 ל-GB לכל כיוון ב-AWS). שירותים שמדברים הרבה בין AZs יכולים לעלות כסף אמיתי.</blockquote>
<p>בפעם הבאה שמישהו מציע תכנון, שאל שאלה אחת לפני כל האחרות: <em>כמה round trips יש כאן, וכמה זמן לוקח כל אחד?</em> השאלה הזו הייתה תופסת את העמוד האיטי שלנו כבר ב-review, עם פעולת כפל על מפית.</p>
<p>מכאן המשך אל <a href="#/lesson/net-osi-tcpip">שכבות הרשת</a> כדי לראות מה קורה בזמן round trip אחד כזה, או אל <a href="#/lesson/storage-io">storage ו-IO</a> בשביל השורות של הדיסקים בטבלה.</p>`
      }
    }
  ],
  diagram: `  log scale (each step ~10x)
  1ns   L1        |
  10ns  L2/mutex  |#
  100ns RAM       |##
  10us  RAM 1MB   |####
  100us NVMe      |#####
  0.5ms same DC   |######
  10ms  HDD seek  |########
  80ms  US<->EU   |#########
  150ms antipodal |##########`,
  handsOn: [
    { cmd: "ping -c 5 1.1.1.1", what: { en: "Measure your round trip to a nearby anycast edge (often single-digit ms).", he: "למדוד round trip ל-edge קרוב עם anycast (לרוב ms בודדים)." } },
    { cmd: "curl -o /dev/null -s -w 'dns:%{time_namelookup} connect:%{time_connect} tls:%{time_appconnect} ttfb:%{time_starttransfer} total:%{time_total}\\n' https://example.com", what: { en: "Break a request into DNS, TCP connect, TLS handshake and time-to-first-byte.", he: "לפרק בקשה ל-DNS, TCP connect, TLS handshake ו-time-to-first-byte." } },
    { cmd: "redis-cli --latency -h localhost", what: { en: "See sub-millisecond latency to a local Redis; compare with a remote one.", he: "לראות latency של פחות ממילישנייה ל-Redis מקומי; להשוות ל-Redis מרוחק." } }
  ],
  mnemonic: {
    en: "\"1, 100, 100K, 500K, 150M\" (ns): L1, RAM, SSD, same-DC, other side of the planet. Or: heartbeat, coffee, delivery, work week, a degree.",
    he: "\"1, 100, 100K, 500K, 150M\" (ns): L1, RAM, SSD, אותו DC, הצד השני של העולם. או: פעימת לב, נס קפה, משלוח, שבוע עבודה, תואר."
  },
  pitfalls: [
    { en: "N+1 queries: looping over 1,000 items and calling the DB for each. 1,000 × 0.5 ms = 500 ms of pure waiting.", he: "N+1 queries: לולאה על 1,000 איברים וקריאה ל-DB לכל אחד. 1,000 × 0.5 ms = 500 ms של המתנה טהורה." },
    { en: "Putting the app in one region and its database in another 'for now'. Every query pays a 60-150 ms round trip.", he: "לשים את האפליקציה ב-region אחד ואת הדאטאבייס באחר 'בינתיים'. כל query משלם round trip של 60-150 ms." },
    { en: "Micro-optimizing CPU code while the request spends 95% of its time in network hops.", he: "לעשות micro-optimization לקוד CPU כשהבקשה מבלה 95% מהזמן ב-hops ברשת." }
  ],
  interview: [
    {
      q: { en: "Roughly how much slower is a same-datacenter network round trip than a RAM access?", he: "בערך פי כמה round trip ברשת באותו datacenter איטי יותר מגישה ל-RAM?" },
      a: { en: "About 5,000x: ~100 ns for RAM vs ~0.5 ms for a network round trip. That's why in-process caches and batching matter so much, and why chatty service-to-service calls dominate latency.", he: "בערך פי 5,000: ~100 ns ל-RAM מול ~0.5 ms ל-round trip ברשת. בגלל זה cache בתוך התהליך ו-batching חשובים כל כך, ובגלל זה קריאות פטפטניות בין שירותים שולטות ב-latency." }
    },
    {
      q: { en: "Users in Israel complain your US-West-hosted app is slow even though server time is 20 ms. Why, and what do you do?", he: "משתמשים בישראל מתלוננים שהאפליקציה שמאוחסנת ב-US-West איטית, למרות שזמן השרת הוא 20 ms. למה, ומה עושים?" },
      a: { en: "Physics: ~150 ms per round trip, and a fresh HTTPS page load needs several (TCP, TLS, request, assets). Serve static content via a CDN, terminate TLS at the edge, keep connections alive, and for dynamic data consider a closer region (e.g. Europe or il-central-1) with replicated data.", he: "פיזיקה: ~150 ms לכל round trip, וטעינת עמוד HTTPS חדש דורשת כמה כאלה (TCP, TLS, הבקשה, ה-assets). להגיש תוכן סטטי מ-CDN, לסיים TLS ב-edge, לשמור חיבורים פתוחים (keep-alive), ולדאטה דינמי לשקול region קרוב יותר (אירופה או il-central-1) עם דאטה משוכפל." }
    }
  ],
  quiz: [
    {
      q: { en: "If an L1 cache hit took 1 second, a RAM access would take about…", he: "אם גישה ל-L1 cache הייתה לוקחת שנייה, גישה ל-RAM הייתה לוקחת בערך…" },
      options: [
        { en: "2 seconds", he: "2 שניות" },
        { en: "1.5 minutes", he: "דקה וחצי" },
        { en: "1 day", he: "יום" },
        { en: "1 year", he: "שנה" }
      ],
      answer: 1,
      explain: { en: "RAM ≈ 100 ns ≈ 100x L1. 100 seconds ≈ 1.5 minutes. A day is closer to an NVMe read.", he: "RAM ≈ 100 ns ≈ פי 100 מ-L1. 100 שניות ≈ דקה וחצי. יום זה יותר קרוב לקריאה מ-NVMe." }
    },
    {
      q: { en: "A page makes 200 sequential DB queries at 0.5 ms each plus 10 ms of rendering. What's the biggest win?", he: "עמוד מבצע 200 queries רצופים ל-DB ב-0.5 ms כל אחד ועוד 10 ms של רינדור. מה השיפור הכי גדול?" },
      options: [
        { en: "A faster CPU for rendering", he: "CPU מהיר יותר לרינדור" },
        { en: "Moving the DB to NVMe", he: "להעביר את ה-DB ל-NVMe" },
        { en: "Batching into one or a few queries", he: "לאחד ל-query אחד או כמה בודדים" },
        { en: "Enabling HTTP/2", he: "להפעיל HTTP/2" }
      ],
      answer: 2,
      explain: { en: "200 × 0.5 ms = 100 ms of network waiting vs 10 ms rendering. Removing round trips cuts ~100 ms; nothing else comes close.", he: "200 × 0.5 ms = 100 ms של המתנה לרשת מול 10 ms רינדור. ביטול ה-round trips חוסך ~100 ms; שום דבר אחר לא מתקרב." }
    },
    {
      q: { en: "What's the theoretical minimum round trip over fiber between two points 3,000 km apart?", he: "מה ה-round trip המינימלי התאורטי בסיב אופטי בין שתי נקודות במרחק 3,000 ק\"מ?" },
      options: [
        { en: "~30 ms", he: "~30 ms" },
        { en: "~3 ms", he: "~3 ms" },
        { en: "~0.3 ms", he: "~0.3 ms" },
        { en: "~300 ms", he: "~300 ms" }
      ],
      answer: 0,
      explain: { en: "Light in fiber ≈ 200,000 km/s → 6,000 km round trip ≈ 30 ms. Real routes add more (non-straight paths, routers).", he: "אור בסיב ≈ 200,000 ק\"מ לשנייה ← round trip של 6,000 ק\"מ ≈ 30 ms. מסלולים אמיתיים מוסיפים עוד (לא בקו ישר, נתבים)." }
    }
  ],
  related: ["storage-io", "memory", "net-osi-tcpip"]
});

/* ============================== GLOSSARY ============================== */
[
  { term: "Core", def: { en: "An independent physical execution unit in a CPU; runs one thread at a time (two with SMT).", he: "יחידת ביצוע פיזית עצמאית ב-CPU; מריצה thread אחד בכל רגע (שניים עם SMT)." }, lesson: "cpu" },
  { term: "Hyperthreading (SMT)", def: { en: "Exposes one physical core as two logical CPUs sharing execution units; ~15-30% extra throughput, not 2x.", he: "חושף core פיזית אחת כשני CPUs לוגיים שחולקים יחידות ביצוע; ~15-30% throughput נוסף, לא פי 2." }, lesson: "cpu" },
  { term: "Context switch", def: { en: "The kernel saving one thread's state and loading another's on a CPU; costs microseconds plus cache pollution.", he: "ה-kernel שומר מצב של thread אחד וטוען של אחר על CPU; עולה מיקרו-שניות ועוד 'זיהום' של ה-cache." }, lesson: "cpu" },
  { term: "Load average", def: { en: "Average number of runnable + uninterruptible (IO-blocked) tasks over 1/5/15 minutes; compare to core count.", he: "ממוצע מספר המשימות שמוכנות לרוץ + חסומות על IO, על פני 1/5/15 דקות; משווים למספר הליבות." }, lesson: "cpu" },
  { term: "Millicore", def: { en: "1/1000 of a CPU; Kubernetes CPU unit (500m = half a CPU).", he: "1/1000 של CPU; יחידת ה-CPU של Kubernetes (500m = חצי CPU)." }, lesson: "cpu" },
  { term: "CPU throttling", def: { en: "CFS quota pausing a cgroup that used its CPU budget for the current 100 ms period; causes latency spikes.", he: "ה-CFS quota עוצר cgroup שגמר את תקציב ה-CPU שלו ל-period הנוכחי של 100 ms; גורם לקפיצות latency." }, lesson: "cpu" },
  { term: "RSS", def: { en: "Resident Set Size: memory of a process physically in RAM right now.", he: "Resident Set Size: הזיכרון של תהליך שנמצא פיזית ב-RAM כרגע." }, lesson: "memory" },
  { term: "Page cache", def: { en: "Kernel cache of file contents in otherwise-free RAM; reclaimable on demand.", he: "cache של ה-kernel לתוכן קבצים ב-RAM שאחרת היה פנוי; משתחרר לפי דרישה." }, lesson: "memory" },
  { term: "Swap", def: { en: "Disk space used to hold evicted memory pages; far slower than RAM.", he: "שטח דיסק שמחזיק דפי זיכרון שפונו מה-RAM; הרבה יותר איטי מ-RAM." }, lesson: "memory" },
  { term: "OOM killer", def: { en: "Kernel mechanism that SIGKILLs a process when memory (host or cgroup) is exhausted; shows as exit 137.", he: "מנגנון של ה-kernel ששולח SIGKILL לתהליך כשנגמר הזיכרון (ב-host או ב-cgroup); מופיע כ-exit 137." }, lesson: "memory" },
  { term: "IOPS", def: { en: "Input/output operations per second a storage device can serve.", he: "מספר פעולות קלט/פלט בשנייה שמכשיר storage יכול לשרת." }, lesson: "storage-io" },
  { term: "iowait", def: { en: "% of time CPUs sat idle while disk IO was outstanding; high = disk bottleneck.", he: "אחוז הזמן שה-CPUs היו idle בזמן שהיה IO פתוח לדיסק; גבוה = צוואר בקבוק בדיסק." }, lesson: "storage-io" },
  { term: "Object storage", def: { en: "Flat key-to-blob storage over HTTP (S3, GCS, Azure Blob): huge, durable, cheap, higher latency.", he: "אחסון שטוח של key ל-blob על HTTP (S3, GCS, Azure Blob): ענק, עמיד, זול, latency גבוה יותר." }, lesson: "storage-io" },
  { term: "SIGTERM", def: { en: "Signal 15: polite, catchable request to shut down; sent by docker stop and Kubernetes.", he: "Signal 15: בקשה מנומסת לסגירה שאפשר לתפוס; נשלח ע\"י docker stop ו-Kubernetes." }, lesson: "processes-linux" },
  { term: "SIGKILL", def: { en: "Signal 9: immediate, uncatchable kill by the kernel; exit code 137.", he: "Signal 9: הריגה מיידית ע\"י ה-kernel שאי אפשר לתפוס; exit code 137." }, lesson: "processes-linux" },
  { term: "File descriptor", def: { en: "Per-process integer handle to an open file, socket or pipe; limited by ulimit -n.", he: "מספר שמזהה קובץ, socket או pipe פתוח בתהליך; מוגבל ע\"י ulimit -n." }, lesson: "processes-linux" },
  { term: "Hypervisor", def: { en: "Software that runs VMs; Type 1 on bare metal (KVM, ESXi), Type 2 on a host OS (VirtualBox).", he: "תוכנה שמריצה VMs; Type 1 על הברזל (KVM, ESXi), Type 2 מעל מערכת הפעלה (VirtualBox)." }, lesson: "vms" },
  { term: "Steal time", def: { en: "CPU time a VM wanted but the hypervisor gave to other guests ('st' in top).", he: "זמן CPU שה-VM רצתה אבל ה-hypervisor נתן ל-guests אחרים (st ב-top)." }, lesson: "vms" },
  { term: "strace", def: { en: "Linux tool that traces every system call a process makes; the 'MRI' for stuck processes.", he: "כלי Linux שעוקב אחרי כל system call שתהליך עושה; ה-MRI לתהליכים תקועים." }, lesson: "linux-toolkit" },
  { term: "Round-trip time (RTT)", def: { en: "Time for a packet to go to a destination and back; ~0.5 ms in a DC, ~80 ms US-Europe.", he: "הזמן שלוקח לפקטה להגיע ליעד ולחזור; ~0.5 ms בתוך DC, ~80 ms ארה\"ב-אירופה." }, lesson: "latency-numbers" }
].forEach(g => INFRA.glossary.push(Object.assign({ track: "foundations" }, g)));
