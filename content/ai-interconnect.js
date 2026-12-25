/* Why GPU training needs InfiniBand and RDMA: the entry-level "why" before ai-gpu-clusters goes deep. Lesson + glossary + visuals + refs. */
window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };
INFRA.visuals = INFRA.visuals || {};
(function () {
  const t = (en, he) => ({ en, he });
  const sec = (hEn, hHe, en, he) => ({ h: t(hEn, hHe), body: t(en, he) });
  const q = (en, he, options, answer, exEn, exHe) => ({ q: t(en, he), options: options.map(o => t(o[0], o[1])), answer, explain: t(exEn, exHe) });
  const qa = (qEn, qHe, aEn, aHe) => ({ q: t(qEn, qHe), a: t(aEn, aHe) });
  const run = (cmd, en, he) => ({ cmd, what: t(en, he) });
  const L = (id, en) => `<a href="#/lesson/${id}">${en}</a>`;

  INFRA.lessons.push({
    id: "ai-why-infiniband", track: "ai", order: 156, icon: "🔗", level: 2, minutes: 15,
    title: t("Why AI Training Needs InfiniBand and RDMA", "למה אימון AI צריך InfiniBand ו-RDMA"),
    tldr: t("A model too big for one GPU is split across, say, 64 GPUs. Each computes its part, but after every step they must exchange and average their results (all-reduce), and the whole job waits for the slowest exchange. With gigabytes per step, a normal TCP network leaves the GPUs idle most of the time. InfiniBand gives 400-800 Gb/s per GPU, lossless delivery and RDMA: the network card writes straight into the other machine's (or GPU's) memory, with no CPU or kernel in the way.",
      "מודל שגדול מדי ל-GPU אחד מחולק, נגיד, על 64 GPUs. כל אחד מחשב את החלק שלו, אבל אחרי כל צעד הם חייבים להחליף ולמצע את התוצאות (all-reduce), וכל העבודה מחכה להחלפה האיטית ביותר. כשמדובר בג'יגה-בייטים בכל צעד, רשת TCP רגילה משאירה את ה-GPUs רוב הזמן בהמתנה. InfiniBand נותן 400 עד 800 Gb/s לכל GPU, מסירה בלי אובדן, ו-RDMA: כרטיס הרשת כותב ישר לזיכרון של המכונה (או ה-GPU) השנייה, בלי CPU ובלי kernel בדרך."),
    intro: t(`<p>A team rents 64 GPUs to train a model, and the dashboard shows something strange: the GPUs are busy less than 20% of the time. The code is fine and nothing fails. The servers are connected with ordinary 25 Gb/s Ethernet, and somebody says "we should have taken InfiniBand". Is that really worth the money?</p>
<p>We'll calculate what those GPUs are waiting for, see why it takes a special network to fix it, and what RDMA does differently from TCP. By the end you'll be able to explain the choice with numbers, and to check whether a cluster really uses its fast network.</p>`,
      `<p>צוות שוכר 64 GPUs לאימון מודל, וה-dashboard מראה משהו מוזר: ה-GPUs עסוקים פחות מ-20% מהזמן. הקוד תקין ושום דבר לא נכשל. השרתים מחוברים ב-Ethernet רגיל של 25 Gb/s, ומישהו אומר "היינו צריכים לקחת InfiniBand". זה באמת שווה את הכסף?</p>
<p>נחשב למה ה-GPUs האלה מחכים, נראה למה צריך רשת מיוחדת כדי לפתור את זה, ומה RDMA עושה אחרת מ-TCP. בסוף תדע להסביר את הבחירה עם מספרים, ולבדוק אם cluster באמת משתמש ברשת המהירה שלו.</p>`),
    analogy: t("64 accountants each total one part of a huge ledger, and nobody may start the next page until everyone has everyone's totals. If they pass notes through the office mail (TCP through the kernel), the accountants spend most of the day waiting for mail. InfiniBand with RDMA is a pneumatic tube from each desk straight into every other desk's inbox: no mailroom, nothing lost, almost instant.",
      "64 רואי חשבון מסכמים כל אחד חלק מפנקס ענק, ואסור להתחיל את העמוד הבא עד שכל אחד מחזיק את הסיכומים של כולם. אם הם מעבירים פתקים בדואר הפנימי של המשרד (TCP דרך ה-kernel), רואי החשבון מבלים את רוב היום בהמתנה לדואר. InfiniBand עם RDMA הוא צינור שואב מכל שולחן ישר לתיבה של כל שולחן אחר: בלי חדר דואר, בלי אבידות, כמעט מיד."),
    sections: [
      sec("64 GPUs that must talk all the time", "64 GPUs שחייבים לדבר כל הזמן",
        `<p>When a model is too big, or too slow to train, on one GPU, you split the work across many: here 64 GPUs (8 servers × 8 GPUs). There are three ways to split, and each of them needs communication:</p>
<ul>
<li><strong>Data parallel:</strong> each GPU holds a copy of the model and trains on different data. After each backward pass every GPU has its own gradients, and they must be <em>averaged across all 64</em> before anyone takes the next step. That operation is called <strong>all-reduce</strong>, and it happens on every step, thousands of times an hour.</li>
<li><strong>Sharded (FSDP/ZeRO):</strong> each GPU stores only a slice of the weights, so before each layer it must <em>gather</em> the rest from the others, then scatter the gradients back.</li>
<li><strong>Tensor and pipeline parallel:</strong> a single layer, or the stack of layers, is split across GPUs, so they exchange activations in the middle of the computation.</li>
</ul>
<p>How much data is that? Take plain data parallel. A 7-billion-parameter model with 16-bit gradients produces <strong>14 GB of gradients per step</strong>. A ring all-reduce makes each GPU send and receive about <code>2 × (N-1)/N × 14 GB ≈ 28 GB</code> every step. Over 25 Gb/s Ethernet that's about 9 seconds; over 400 Gb/s InfiniBand, about half a second.</p>
<p>If the computation itself takes 1.5 seconds, the slow network leaves the GPUs idle more than 80% of the time. That's exactly our dashboard. All the ways to split a model are in ${L("ai-gpu-clusters", "GPU clusters for training")}. But couldn't we just overlap the waiting with other work, as web servers do?</p>`,
        `<p>כשמודל גדול מדי, או איטי מדי לאימון, על GPU אחד, מחלקים את העבודה על הרבה: כאן 64 GPUs (8 שרתים עם 8 GPUs כל אחד). יש שלוש דרכים לחלק, וכל אחת דורשת תקשורת:</p>
<ul>
<li><strong>חלוקת הנתונים (data parallel):</strong> לכל GPU יש עותק של המודל, והוא מתאמן על נתונים אחרים. אחרי כל backward pass לכל GPU יש gradients משלו, וצריך <em>למצע אותם על פני כל ה-64</em> לפני שמישהו עושה את הצעד הבא. הפעולה הזו נקראת <strong>all-reduce</strong>, והיא קורית בכל צעד, אלפי פעמים בשעה.</li>
<li><strong>חלוקת המשקלים (FSDP או ZeRO):</strong> כל GPU שומר רק פרוסה מהמשקלים, ולכן לפני כל שכבה הוא צריך <em>לאסוף</em> את השאר מהאחרים, ואחר כך לפזר את ה-gradients בחזרה.</li>
<li><strong>חלוקת השכבות (tensor ו-pipeline parallel):</strong> שכבה אחת, או ערימת השכבות, מחולקת בין GPUs, ולכן הם מחליפים activations באמצע החישוב.</li>
</ul>
<p>בכמה נתונים מדובר? ניקח data parallel פשוט. מודל של 7 מיליארד פרמטרים עם gradients של 16 ביט מייצר <strong>14 GB של gradients בכל צעד</strong>. ב-ring all-reduce כל GPU שולח ומקבל בערך <code>2 × (N-1)/N × 14 GB ≈ 28 GB</code> בכל צעד. ב-Ethernet של 25 Gb/s זה בערך 9 שניות. ב-InfiniBand של 400 Gb/s זה בערך חצי שנייה.</p>
<p>אם החישוב עצמו לוקח 1.5 שניות, הרשת האיטית משאירה את ה-GPUs בהמתנה יותר מ-80% מהזמן. זה בדיוק ה-dashboard שלנו. כל הדרכים לחלק מודל נמצאות בשיעור ${L("ai-gpu-clusters", "clusters של GPU לאימון")}. אבל אולי אפשר פשוט לעשות עבודה אחרת בזמן ההמתנה, כמו ששרתי web עושים?</p>`),
      sec("Why the network decides the speed", "למה הרשת קובעת את המהירות",
        `<p>Only partly, because training traffic is different from web traffic in three ways:</p>
<ol>
<li><strong>It's synchronous.</strong> All 64 GPUs wait at the same barrier. One slow link, one dropped packet that needs a retransmission, one cable that negotiated half speed, and all 64 GPUs wait for it. The job runs at the speed of the <em>worst</em> link, not the average.</li>
<li><strong>It's huge and bursty.</strong> Every GPU sends at full rate at the same moment, every step. That pattern (many senders to many receivers at once) is exactly what makes ordinary networks drop packets.</li>
<li><strong>Latency adds up.</strong> Collectives (operations that all GPUs do together, such as all-reduce) are many small rounds. A ring over 64 GPUs has 126 rounds per all-reduce. Tens of microseconds per round through the kernel's TCP stack become milliseconds per step.</li>
</ol>
<p>And idle GPUs are expensive. 64 GPUs at about $2-4 per GPU-hour is $130-250 an hour, and if the network halves the efficiency, half of it pays for waiting. This is why AI clouds sell "the fabric", the network between the GPU servers, as a product feature (more in ${L("ai-neoclouds", "Neoclouds")}).</p>
<p>So we need a network that is fast, doesn't drop packets and doesn't go through the kernel. Start with the last one.</p>`,
        `<p>רק חלקית, כי תעבורת אימון שונה מתעבורת web בשלושה דברים:</p>
<ol>
<li><strong>היא סינכרונית.</strong> כל 64 ה-GPUs מחכים באותו מחסום. קישור איטי אחד, packet אחד שנפל וצריך retransmission, כבל אחד שהתחבר בחצי מהירות, וכל ה-64 מחכים לו. העבודה רצה במהירות של הקישור <em>הגרוע ביותר</em>, לא של הממוצע.</li>
<li><strong>היא ענקית ומגיעה בפרצים.</strong> כל GPU שולח בקצב מלא באותו רגע, בכל צעד. הדפוס הזה (הרבה שולחים להרבה מקבלים בבת אחת) הוא בדיוק מה שגורם לרשתות רגילות להפיל packets.</li>
<li><strong>ה-latency מצטבר.</strong> פעולות collective (פעולות שכל ה-GPUs עושים יחד, כמו all-reduce) הן הרבה סבבים קטנים. ring על פני 64 GPUs עושה 126 סבבים בכל all-reduce. עשרות מיקרו-שניות לכל סבב דרך ה-TCP stack של ה-kernel הופכות למילי-שניות בכל צעד.</li>
</ol>
<p>ו-GPUs שמחכים עולים הרבה. 64 GPUs במחיר של בערך $2-4 לשעת GPU הם $130-250 לשעה, ואם הרשת חוצה את היעילות, חצי מהסכום משלם על המתנה. בגלל זה ענני AI מוכרים את ה-fabric, הרשת שבין שרתי ה-GPU, כתכונה של המוצר (עוד על זה בשיעור ${L("ai-neoclouds", "Neoclouds")}).</p>
<p>אז צריך רשת מהירה, שלא מפילה packets ולא עוברת דרך ה-kernel. נתחיל מהתנאי האחרון.</p>`),
      sec("RDMA: Remote Direct Memory Access", "מה זה RDMA",
        `<p><strong>RDMA</strong> lets a network card (NIC) read or write the memory of another machine directly, without involving either machine's CPU or operating system kernel on the data path. Compare how many stops the data makes in each case:</p>
<pre>TCP:   app buffer -> syscall -> kernel TCP/IP stack (copies, interrupts) -> NIC
                    ---- wire ----
       NIC -> kernel stack -> copy -> app buffer          ~10-50 µs, CPU busy

RDMA:  app registers memory once; NIC  ===== wire =====>  remote NIC writes into
       the registered remote buffer directly              ~1-2 µs, CPU idle</pre>
<p>With TCP, every message goes through the kernel and is copied on both sides. With RDMA, the application registers a piece of memory once. After that it posts work requests straight to the NIC (through the <code>libibverbs</code> API), with no system call per message, and this is called <strong>kernel bypass</strong>. It's also <strong>zero copy</strong>, from registered memory to registered memory. Segmentation, ordering and reliability happen in the NIC's hardware, so the CPU stays free.</p>
<p>For us there's one more step. With <strong>GPUDirect RDMA</strong> the NIC reads and writes <em>GPU memory</em> directly over PCIe, so gradients go from GPU to GPU across servers without ever touching host RAM or the CPU.</p>
<p>RDMA is a capability, not a cable. It runs over <strong>InfiniBand</strong> (designed for it), over Ethernet as <strong>RoCE v2</strong>, and AWS's EFA gives a similar kernel-bypass path with its own protocol. You rarely program it yourself: <strong>NCCL</strong>, the library that PyTorch uses for all-reduce, picks the RDMA transport automatically when it finds it.</p>
<p>If RDMA also runs over Ethernet, what is InfiniBand for?</p>`,
        `<p>הטכנולוגיה <strong>RDMA</strong> (Remote Direct Memory Access) מאפשרת לכרטיס רשת (NIC) לקרוא או לכתוב ישירות לזיכרון של מכונה אחרת, בלי שה-CPU או ה-kernel של אף אחת מהמכונות יהיו במסלול של הנתונים. השווה כמה תחנות הנתונים עוברים בכל מקרה:</p>
<pre>TCP:   app buffer -> syscall -> kernel TCP/IP stack (copies, interrupts) -> NIC
                    ---- wire ----
       NIC -> kernel stack -> copy -> app buffer          ~10-50 µs, CPU busy

RDMA:  app registers memory once; NIC  ===== wire =====>  remote NIC writes into
       the registered remote buffer directly              ~1-2 µs, CPU idle</pre>
<p>ב-TCP כל הודעה עוברת דרך ה-kernel ומועתקת בשני הצדדים. ב-RDMA האפליקציה רושמת קטע זיכרון פעם אחת. אחרי זה היא שולחת בקשות עבודה ישר לכרטיס הרשת (דרך ה-API של <code>libibverbs</code>), בלי system call לכל הודעה, ולזה קוראים <strong>kernel bypass</strong>. זה גם <strong>zero copy</strong>, כלומר מזיכרון רשום לזיכרון רשום בלי העתקות בדרך. חלוקה ל-packets, סדר ואמינות קורים בחומרה של הכרטיס, כך שה-CPU נשאר פנוי.</p>
<p>בשבילנו יש עוד צעד. עם <strong>GPUDirect RDMA</strong> כרטיס הרשת קורא וכותב ישירות ל<em>זיכרון של ה-GPU</em> דרך PCIe, ולכן ה-gradients עוברים מ-GPU ל-GPU בין שרתים בלי לגעת בכלל ב-RAM של השרת או ב-CPU.</p>
<p>RDMA היא יכולת, לא כבל. היא רצה מעל <strong>InfiniBand</strong> (שתוכנן בשבילה), מעל Ethernet בתור <strong>RoCE v2</strong>, ו-EFA של AWS נותן מסלול דומה שעוקף את ה-kernel עם פרוטוקול משלו. כמעט אף פעם לא מתכנתים אותה בעצמך: <strong>NCCL</strong>, הספרייה ש-PyTorch משתמש בה ל-all-reduce, בוחרת את התעבורה של RDMA אוטומטית כשהיא מוצאת אותה.</p>
<p>אם RDMA רצה גם מעל Ethernet, בשביל מה צריך InfiniBand?</p>`),
      sec("What InfiniBand adds on top", "מה InfiniBand מוסיף מעל זה",
        `<p>For the other two conditions: speed, and a network that doesn't drop packets.</p>
<p>The speed comes first. An NDR port is 400 Gb/s and an XDR port is 800 Gb/s, and training servers usually have <strong>one NIC per GPU</strong>: 8 × 400 Gb/s = 3.2 Tb/s per server.</p>
<p>The second is <strong>lossless by design</strong>. A sender transmits only when the receiver has told it that there is buffer space (credit-based flow control), so the fabric doesn't drop packets under congestion. Ethernet drops and retransmits. That's fine for web traffic and terrible for a barrier.</p>
<p>InfiniBand is also managed as one system. A <em>subnet manager</em> computes all the routes centrally, and switches use adaptive routing to spread flows over parallel paths. The topology is a non-blocking fat-tree, often <em>rail-optimized</em>: GPU 0 of every server is on the same leaf switch, GPU 1 on the next, and so on, so the common traffic crosses the fewest switches. Switches can even do part of the all-reduce themselves, summing data as it passes (<strong>SHARP</strong>), which halves the traffic for some collectives.</p>
<p>All this is <em>between</em> servers. Inside one server, GPUs talk over <strong>NVLink</strong>, which is faster still (around 900 GB/s per H100). So a training cluster typically has four networks: NVLink inside the node, the InfiniBand (or RoCE) compute fabric between nodes, a storage network for data and checkpoints, and ordinary Ethernet for management and users.</p>
<p>It's impressive, and it isn't the only option.</p>`,
        `<p>בשביל שני התנאים האחרים: מהירות, ורשת שלא מפילה packets.</p>
<p>קודם המהירות. port של NDR הוא 400 Gb/s ו-port של XDR הוא 800 Gb/s, ובשרתי אימון יש בדרך כלל <strong>כרטיס רשת אחד לכל GPU</strong>: 8 כפול 400 Gb/s נותן 3.2 Tb/s לכל שרת.</p>
<p>התנאי השני הוא <strong>רשת בלי אובדן, מהתכנון</strong>. שולח משדר רק אחרי שהמקבל הודיע שיש לו מקום ב-buffer (בקרת זרימה מבוססת קרדיטים), ולכן ה-fabric לא מפיל packets בעומס. Ethernet מפיל ושולח שוב. זה בסדר לתעבורת web, ונורא כשכולם מחכים במחסום.</p>
<p>InfiniBand גם מנוהל כמערכת אחת. <em>subnet manager</em> מחשב את כל המסלולים באופן מרכזי, והמתגים משתמשים ב-adaptive routing כדי לפזר זרימות על מסלולים מקבילים. הטופולוגיה היא fat-tree בלי חסימה, הרבה פעמים <em>rail-optimized</em>: ה-GPU הראשון של כל שרת על אותו leaf switch, השני על הבא, וכן הלאה, כך שהתעבורה הנפוצה עוברת דרך הכי מעט מתגים. המתגים יכולים אפילו לבצע חלק מה-all-reduce בעצמם ולסכם נתונים בזמן שהם עוברים (<strong>SHARP</strong>), מה שחוצה את התעבורה בחלק מהפעולות.</p>
<p>כל זה קורה <em>בין</em> שרתים. בתוך שרת אחד ה-GPUs מדברים דרך <strong>NVLink</strong>, שמהיר עוד יותר (בערך 900 GB/s ל-H100). לכן ב-cluster של אימון יש בדרך כלל ארבע רשתות: NVLink בתוך ה-node, ה-fabric של InfiniBand (או RoCE) בין ה-nodes, רשת אחסון לנתונים ול-checkpoints, ו-Ethernet רגיל לניהול ולמשתמשים.</p>
<p>זה מרשים, וזו לא האפשרות היחידה.</p>`),
      sec("InfiniBand, RoCE or EFA", "InfiniBand, RoCE או EFA",
        `<p>All the options below bypass the kernel. They differ in who sells them and in how much work it takes to keep them fast:</p>
<table><tr><th>Fabric</th><th>What it is</th><th>Trade-off</th></tr>
<tr><td>InfiniBand</td><td>A separate network built for RDMA; NVIDIA (ex-Mellanox) is the main vendor</td><td>The most predictable performance; a separate fabric, its own tools and skills, one vendor</td></tr>
<tr><td>RoCE v2</td><td>RDMA inside UDP/IP over Ethernet switches</td><td>Familiar Ethernet and many vendors; must be tuned to be lossless (PFC, ECN, DCQCN) or it collapses under incast</td></tr>
<tr><td>AWS EFA</td><td>AWS's own kernel-bypass network (the SRD protocol)</td><td>Only on AWS; tolerant of packet loss by design; NCCL uses it through a plugin</td></tr>
<tr><td>Ultra Ethernet</td><td>An industry spec to make Ethernet fit AI and HPC natively</td><td>New; the direction many Ethernet vendors are heading</td></tr></table>
<p>The row to be careful with is RoCE. It looks like ordinary Ethernet, and under load it isn't: without tuning, many senders to one receiver (incast) bring it down.</p>
<p>As a rule of thumb, the larger and more tightly coupled the training job, the more the fabric pays for itself. Inference of one model on one server barely uses it. Pre-training across thousands of GPUs lives or dies by it. And once you've paid for it, somebody has to make sure it's really used.</p>`,
        `<p>כל האפשרויות בטבלה עוקפות את ה-kernel. הן נבדלות במי מוכר אותן, ובכמה עבודה צריך כדי שיישארו מהירות:</p>
<table><tr><th>Fabric</th><th>מה זה</th><th>השיקול</th></tr>
<tr><td>InfiniBand</td><td>רשת נפרדת שנבנתה בשביל RDMA; NVIDIA (לשעבר Mellanox) היא הספקית העיקרית</td><td>הביצועים הכי צפויים; fabric נפרד, כלים וידע משלו, ספק אחד</td></tr>
<tr><td>RoCE v2</td><td>RDMA בתוך UDP/IP מעל מתגי Ethernet</td><td>Ethernet מוכר והרבה ספקים; חייבים לכוונן אותו כדי שלא יאבד packets (PFC, ECN, DCQCN), אחרת הוא קורס בעומס של incast</td></tr>
<tr><td>AWS EFA</td><td>הרשת של AWS שעוקפת את ה-kernel (פרוטוקול SRD)</td><td>רק ב-AWS; סובלני לאובדן packets מהתכנון; NCCL משתמש בו דרך plugin</td></tr>
<tr><td>Ultra Ethernet</td><td>מפרט של התעשייה שמטרתו להתאים את Ethernet ל-AI ול-HPC</td><td>חדש; הכיוון שהרבה ספקי Ethernet הולכים אליו</td></tr></table>
<p>השורה שצריך להיזהר בה היא RoCE. הוא נראה כמו Ethernet רגיל, ובעומס הוא לא: בלי כיוונון, הרבה שולחים למקבל אחד (incast) מפילים אותו.</p>
<p>כלל אצבע: ככל שעבודת האימון גדולה יותר והחלקים שלה תלויים יותר זה בזה, ה-fabric משתלם יותר. inference של מודל אחד על שרת אחד כמעט לא משתמש בו. pre-training על אלפי GPUs חי או מת בגללו. ואחרי ששילמת עליו, מישהו צריך לוודא שבאמת משתמשים בו.</p>`),
      sec("What it means for the people who run it", "מה זה אומר למי שמתפעל את זה",
        `<p>For an SRE on a GPU cloud, the fabric is part of the product, and its failures look like slow training, not like errors. These commands go from the cable up to the training job:</p>
<pre>ibstat | grep -E "State|Rate"           # every port Active at 400 (NDR)?
ibv_devinfo                              # RDMA devices the OS sees
nvidia-smi topo -m                       # which NIC sits closest to which GPU
NCCL_DEBUG=INFO torchrun ...             # look for "NET/IB" (RDMA) vs "NET/Socket" (TCP fallback!)
./all_reduce_perf -b 8 -e 8G -f 2 -g 1   # nccl-tests: compare busbw with the fleet baseline</pre>
<p>The most important line is the fourth. If the log says <code>NET/Socket</code>, NCCL didn't find RDMA and quietly went back to TCP. That's the first thing to check when a job is 3× slower than yesterday with no errors. The second is a port that runs at half speed.</p>
<p>One flapping cable slows every job that spans it, so clouds test new nodes under load (burn-in), run nccl-tests periodically, and quarantine a node that falls behind. The scheduler has a part too: it must place a job's nodes close together in the topology (same leaf or pod), or cross-spine traffic eats the bandwidth.</p>
<p>Now you can answer the team from the beginning. Their GPUs spend about 9 seconds of each step waiting and 1.5 computing, so a faster fabric is worth more than faster GPUs. Continue to ${L("ai-gpu-clusters", "GPU clusters for training")} for the numbers and NCCL in depth, and to ${L("ai-gpu-fleet-operations", "operating a GPU fleet")} for burn-in and health checks.</p>`,
        `<p>בשביל SRE בענן של GPUs, ה-fabric הוא חלק מהמוצר, והתקלות שלו נראות כמו אימון איטי, לא כמו שגיאות. הפקודות האלה הולכות מהכבל ועד עבודת האימון:</p>
<pre>ibstat | grep -E "State|Rate"           # every port Active at 400 (NDR)?
ibv_devinfo                              # RDMA devices the OS sees
nvidia-smi topo -m                       # which NIC sits closest to which GPU
NCCL_DEBUG=INFO torchrun ...             # look for "NET/IB" (RDMA) vs "NET/Socket" (TCP fallback!)
./all_reduce_perf -b 8 -e 8G -f 2 -g 1   # nccl-tests: compare busbw with the fleet baseline</pre>
<p>השורה החשובה ביותר היא הרביעית. אם בלוג כתוב <code>NET/Socket</code>, אז NCCL לא מצא RDMA וחזר בשקט ל-TCP. זה הדבר הראשון שבודקים כשעבודה איטית פי 3 מאתמול, בלי שגיאות. הדבר השני הוא port שרץ בחצי מהירות.</p>
<p>כבל אחד שמתנתק ומתחבר מאט כל עבודה שעוברת דרכו, ולכן עננים בודקים nodes חדשים בעומס (burn-in), מריצים nccl-tests באופן קבוע, ומוציאים מהשימוש node שמפגר אחרי האחרים. גם ל-scheduler יש חלק: הוא חייב למקם את ה-nodes של עבודה קרוב זה לזה בטופולוגיה (אותו leaf או pod), אחרת תעבורה דרך ה-spine אוכלת את רוחב הפס.</p>
<p>עכשיו אפשר לענות לצוות מההתחלה. ה-GPUs שלהם מחכים בערך 9 שניות בכל צעד ומחשבים 1.5, ולכן fabric מהיר יותר שווה יותר מ-GPUs מהירים יותר. המשך אל ${L("ai-gpu-clusters", "clusters של GPU לאימון")} בשביל המספרים ו-NCCL לעומק, ואל ${L("ai-gpu-fleet-operations", "תפעול צי של GPUs")} בשביל burn-in ו-health checks.</p>`)
    ],
    diagram: "            leaf (rail 0)   leaf (rail 1)  ...  leaf (rail 7)      <- InfiniBand, 400 Gb/s per GPU\n               |    |          |    |                |    |\n  server A:  GPU0 NIC0      GPU1 NIC1   ...       GPU7 NIC7   } NVLink/NVSwitch inside the server\n  server B:  GPU0 NIC0      GPU1 NIC1   ...       GPU7 NIC7   }\n  all-reduce every step: gradients GPU -> NIC -> fabric -> NIC -> GPU (GPUDirect RDMA, no CPU)",
    handsOn: [
      run("python3 -c \"P=7e9; S=P*2; N=64\nfor gbps in (25,100,400):\n  bw=gbps/8*1e9; t=2*(N-1)/N*S/bw\n  print(f'{gbps:>4} Gb/s per GPU: all-reduce ~{t:.2f} s per step')\"",
        "Napkin math: how long one all-reduce of 14 GB of gradients takes at different network speeds.",
        "חשבון על גב מעטפה: כמה זמן לוקח all-reduce אחד של 14 GB של gradients במהירויות רשת שונות."),
      run("ibstat; ibv_devinfo | grep -E 'hca_id|state|active_mtu'; nvidia-smi topo -m",
        "On a GPU node: are the InfiniBand ports up at full rate, and which NIC is near which GPU?",
        "על node עם GPUs: האם ה-ports של InfiniBand למעלה במהירות מלאה, ואיזה כרטיס רשת קרוב לאיזה GPU?"),
      run("NCCL_DEBUG=INFO NCCL_DEBUG_SUBSYS=INIT,NET torchrun --nproc_per_node 8 train.py 2>&1 | grep -E 'NET/|via'",
        "Confirm NCCL uses RDMA (NET/IB) and not the TCP socket fallback.",
        "תוודא ש-NCCL משתמש ב-RDMA (NET/IB) ולא בגיבוי של TCP sockets.")
    ],
    mnemonic: t("Training is a team that waits for its slowest member; InfiniBand and RDMA make sure the slowest member is the math, not the mail.",
      "אימון הוא צוות שמחכה לחבר האיטי ביותר שלו; InfiniBand ו-RDMA מוודאים שהאיטי ביותר יהיה החישוב, לא הדואר."),
    pitfalls: [
      t("Silent TCP fallback: a missing driver or a wrong NCCL setting makes NCCL use sockets. The job runs, just several times slower.",
        "גיבוי שקט ל-TCP: driver חסר או הגדרה לא נכונה של NCCL גורמים ל-NCCL להשתמש ב-sockets. העבודה רצה, רק איטית פי כמה."),
      t("Judging the fabric by average utilization. Synchronous training runs at the speed of the worst link; one bad cable matters more than the mean.",
        "לשפוט את ה-fabric לפי ניצולת ממוצעת. אימון סינכרוני רץ במהירות של הקישור הגרוע ביותר; כבל תקול אחד חשוב יותר מהממוצע."),
      t("Running RoCE without lossless tuning (PFC/ECN). It benchmarks fine on two nodes and collapses at 64.",
        "להריץ RoCE בלי כיוונון שמונע אובדן (PFC/ECN). הוא נראה מצוין בבדיקה על שני nodes, וקורס ב-64.")
    ],
    interview: [
      qa("Why can't you just train across 64 GPUs over normal 25 Gb/s Ethernet?", "למה אי אפשר פשוט לאמן על 64 GPUs מעל Ethernet רגיל של 25 Gb/s?",
        "Every step ends in an all-reduce of the gradients that all GPUs wait for. For a 7B model that's ~28 GB sent per GPU per step: ~9 s at 25 Gb/s versus ~0.5 s at 400 Gb/s, against ~1.5 s of compute. Add TCP's kernel overhead, packet loss under incast and retransmissions, and the GPUs would sit idle most of the time.",
        "כל צעד נגמר ב-all-reduce של ה-gradients שכל ה-GPUs מחכים לו. במודל של 7B זה בערך 28 GB שכל GPU שולח בכל צעד: בערך 9 שניות ב-25 Gb/s לעומת חצי שנייה ב-400 Gb/s, מול בערך 1.5 שניות של חישוב. מוסיפים את התקורה של ה-kernel ב-TCP, אובדן packets בעומס של incast ו-retransmissions, וה-GPUs יושבים רוב הזמן בהמתנה."),
      qa("What is RDMA, and why does it matter for GPUs?", "מה זה RDMA, ולמה זה חשוב ל-GPUs?",
        "Remote Direct Memory Access: the NIC reads or writes a remote machine's registered memory directly, bypassing the kernel and the CPU, with zero copies and ~1-2 µs latency. With GPUDirect RDMA the memory is the GPU's own, so gradients go GPU to GPU across servers without touching host RAM. It runs over InfiniBand, RoCE v2, or similar paths like AWS EFA.",
        "Remote Direct Memory Access: כרטיס הרשת קורא או כותב ישירות לזיכרון רשום של מכונה מרוחקת, עוקף את ה-kernel ואת ה-CPU, בלי העתקות ועם latency של בערך 1-2 מיקרו-שניות. עם GPUDirect RDMA הזיכרון הוא של ה-GPU עצמו, ולכן ה-gradients עוברים מ-GPU ל-GPU בין שרתים בלי לגעת ב-RAM של השרת. זה רץ מעל InfiniBand, RoCE v2, או מסלולים דומים כמו EFA של AWS.")
    ],
    quiz: [
      q("In data-parallel training, what must happen after every backward pass?", "באימון data parallel, מה חייב לקרות אחרי כל backward pass?",
        [["Each GPU saves a checkpoint", "כל GPU שומר checkpoint"], ["Gradients are averaged across all GPUs (all-reduce)", "ממצעים את ה-gradients על פני כל ה-GPUs (all-reduce)"], ["The model is copied from disk", "מעתיקים את המודל מהדיסק"], ["Nothing: GPUs are independent", "כלום: ה-GPUs עצמאיים"]], 1,
        "Every replica must apply the same averaged gradient, or the copies drift apart.", "כל עותק חייב להפעיל את אותו gradient ממוצע, אחרת העותקים מתרחקים זה מזה."),
      q("What does RDMA remove from the data path?", "מה RDMA מוציא מהמסלול של הנתונים?",
        [["The network cable", "את כבל הרשת"], ["The CPU and the OS kernel", "את ה-CPU ואת ה-kernel של מערכת ההפעלה"], ["The GPU", "את ה-GPU"], ["Encryption", "את ההצפנה"]], 1,
        "The NIC moves data between registered memory regions directly.", "כרטיס הרשת מעביר נתונים ישירות בין אזורי זיכרון רשומים."),
      q("Why is a single half-speed link so harmful to a 64-GPU job?", "למה קישור אחד בחצי מהירות כל כך מזיק לעבודה של 64 GPUs?",
        [["It uses more power", "הוא צורך יותר חשמל"], ["Synchronous collectives wait for the slowest participant", "פעולות collective סינכרוניות מחכות למשתתף האיטי ביותר"], ["It corrupts gradients", "הוא משחית gradients"], ["It disables NVLink", "הוא משבית את NVLink"]], 1,
        "The step finishes only when every GPU has every piece.", "הצעד מסתיים רק כשלכל GPU יש כל חלק."),
      q("Which runs RDMA over ordinary Ethernet switches?", "מה מריץ RDMA מעל מתגי Ethernet רגילים?",
        [["NVLink", "NVLink"], ["RoCE v2", "RoCE v2"], ["VXLAN", "VXLAN"], ["PCIe", "PCIe"]], 1,
        "RoCE v2 carries InfiniBand transport inside UDP/IP; it needs lossless tuning.", "RoCE v2 מעביר את התעבורה של InfiniBand בתוך UDP/IP; הוא צריך כיוונון שמונע אובדן.")
    ],
    related: ["ai-gpu-clusters", "ai-gpu-fleet-operations", "ai-neoclouds", "mlops-training-pipelines", "hw-cpu-gpu-ram", "net-tcp-deep"]
  });

  const G = (term, aliases, en, he) => INFRA.glossary.push({ term, track: "ai", lesson: "ai-why-infiniband", aliases, def: t(en, he) });
  G("RDMA", ["Remote Direct Memory Access"], "Remote Direct Memory Access: a network card reads or writes a remote machine's registered memory directly, bypassing the CPU and the kernel, with zero copies and microsecond latency.", "Remote Direct Memory Access: כרטיס רשת קורא או כותב ישירות לזיכרון רשום של מכונה מרוחקת, עוקף את ה-CPU ואת ה-kernel, בלי העתקות ועם latency של מיקרו-שניות.");
  G("InfiniBand", ["IB", "NDR", "XDR"], "A lossless, credit-based network built for RDMA, used as the compute fabric between GPU servers; NDR is 400 Gb/s and XDR 800 Gb/s per port.", "רשת בלי אובדן, מבוססת קרדיטים, שנבנתה בשביל RDMA ומשמשת כ-fabric בין שרתי GPU; NDR הוא 400 Gb/s ו-XDR הוא 800 Gb/s לכל port.");
  G("All-reduce", ["allreduce", "ring all-reduce"], "A collective operation where every participant contributes data and every participant ends up with the combined result (e.g. averaged gradients). The heartbeat of data-parallel training.", "פעולה קבוצתית שבה כל משתתף תורם נתונים, וכל משתתף מקבל בסוף את התוצאה המשולבת (למשל gradients ממוצעים). הדופק של אימון data parallel.");
  G("RoCE", ["RoCE v2", "RDMA over Converged Ethernet"], "RDMA over Converged Ethernet: InfiniBand transport inside UDP/IP on Ethernet switches. Needs lossless tuning (PFC, ECN) to perform under load.", "RDMA over Converged Ethernet: התעבורה של InfiniBand בתוך UDP/IP על מתגי Ethernet. צריך כיוונון שמונע אובדן (PFC, ECN) כדי לעבוד טוב בעומס.");
  G("GPUDirect RDMA", ["GPUDirect"], "Lets a NIC read and write GPU memory directly over PCIe, so data moves GPU to GPU across servers without touching host memory or the CPU.", "מאפשר לכרטיס רשת לקרוא ולכתוב ישירות לזיכרון של GPU דרך PCIe, כך שנתונים עוברים מ-GPU ל-GPU בין שרתים בלי לגעת בזיכרון של השרת או ב-CPU.");
  G("NVLink", ["NVSwitch"], "NVIDIA's GPU-to-GPU interconnect inside a server or rack, much faster than PCIe or the network (about 900 GB/s per H100). The scale-up network; InfiniBand is the scale-out one.", "החיבור של NVIDIA בין GPUs בתוך שרת או ארון, מהיר בהרבה מ-PCIe או מהרשת (בערך 900 GB/s ל-H100). רשת ה-scale-up; InfiniBand היא רשת ה-scale-out.");

  /* visuals */
  const b = t;
  const V = (id, ...list) => { INFRA.visuals[id] = (INFRA.visuals[id] || []).concat(list); };
  V("ai-why-infiniband", {
    kind: "scene", h: 300, after: 1,
    t: b("Ring all-reduce: four GPUs average their gradients", "Ring all-reduce: ארבעה GPUs ממצעים את ה-gradients"),
    nodes: {
      g0: [160, 60, "GPU 0", b("chunks A B C D", "חלקים A B C D"), { w: 150 }],
      g1: [560, 60, "GPU 1", b("chunks A B C D", "חלקים A B C D"), { w: 150 }],
      g2: [560, 240, "GPU 2", b("chunks A B C D", "חלקים A B C D"), { w: 150 }],
      g3: [160, 240, "GPU 3", b("chunks A B C D", "חלקים A B C D"), { w: 150 }]
    },
    links: [["g0", "g1"], ["g1", "g2"], ["g2", "g3"], ["g3", "g0"]],
    steps: [
      { hot: ["g0", "g1", "g2", "g3"], say: b("After the backward pass each GPU holds its own gradients, split into 4 chunks. Nobody may take the next step yet.", "אחרי ה-backward pass לכל GPU יש gradients משלו, מחולקים ל-4 חלקים. אף אחד עוד לא יכול לעשות את הצעד הבא.") },
      { go: ["g0>g1", "g1>g2", "g2>g3", "g3>g0"], say: b("Reduce-scatter: every GPU sends one chunk to its neighbor, which adds it to its own. All links are busy at once.", "Reduce-scatter: כל GPU שולח חלק אחד לשכן שלו, שמוסיף אותו לחלק שלו. כל הקישורים עסוקים בבת אחת."), pkt: "send 1/4 of the gradients, add, pass on" },
      { go: ["g0>g1", "g1>g2", "g2>g3", "g3>g0"], set: { g0: b("owns sum of B", "מחזיק את הסכום של B"), g1: b("owns sum of C", "מחזיק את הסכום של C"), g2: b("owns sum of D", "מחזיק את הסכום של D"), g3: b("owns sum of A", "מחזיק את הסכום של A") }, say: b("After N-1 rounds, each GPU owns the complete sum of one chunk.", "אחרי N-1 סבבים, כל GPU מחזיק את הסכום המלא של חלק אחד.") },
      { go: ["g0>g1", "g1>g2", "g2>g3", "g3>g0"], set: { g0: b("all sums", "כל הסכומים"), g1: b("all sums", "כל הסכומים"), g2: b("all sums", "כל הסכומים"), g3: b("all sums", "כל הסכומים") }, say: b("All-gather: N-1 more rounds pass the finished sums around. Now every GPU has every averaged chunk.", "All-gather: עוד N-1 סבבים מעבירים את הסכומים המוכנים הלאה. עכשיו לכל GPU יש כל חלק ממוצע."), pkt: "each GPU sent 2 × (N-1)/N of the data" },
      { hot: ["g2"], say: b("The catch: every round waits for every link. If the link into GPU 2 is slow or drops a packet, all four GPUs wait. With 64 GPUs there are 126 rounds per step.", "הבעיה: כל סבב מחכה לכל הקישורים. אם הקישור אל GPU 2 איטי או מפיל packet, כל ארבעת ה-GPUs מחכים. עם 64 GPUs יש 126 סבבים בכל צעד.") }
    ]
  }, {
    kind: "lanes", unit: " s", ml: 120, max: 12, ticks: [0, 2, 4, 6, 8, 10, 12], after: 1,
    t: b("One training step: compute, then wait for the network", "צעד אימון אחד: חישוב, ואז המתנה לרשת"),
    intro: b("7B parameters, 16-bit gradients, 64 GPUs, plain data parallel, no overlap. Change the compute time per step.", "מודל של 7B פרמטרים עם gradients של 16 ביט על 64 GPUs, בחלוקת נתונים פשוטה ובלי חפיפה. שנה את זמן החישוב לכל צעד."),
    params: [{ id: "c", label: b("Compute per step (s)", "חישוב לכל צעד (שניות)"), min: .5, max: 4, step: .5, val: 1.5 }],
    legend: [["run", b("GPU computing", "ה-GPU מחשב")], ["wait", b("All-reduce over the network", "all-reduce דרך הרשת")]],
    data(p) {
      const S = 14e9, N = 64, sends = 2 * (N - 1) / N * S;
      const mk = (n, gbps) => { const net = sends / (gbps / 8 * 1e9); return { n, s: [[0, p.c, "run"], [p.c, Math.min(12, p.c + net), "wait"]], net }; };
      const rows = [mk("25 GbE", 25), mk("100 GbE", 100), mk("IB 400G", 400), mk("IB 800G", 800)];
      const eff = (r) => Math.round(100 * p.c / (p.c + r.net));
      return { rows, say: b(`GPU busy: <b>${eff(rows[0])}%</b> on 25 Gb/s, <b>${eff(rows[2])}%</b> on 400 Gb/s InfiniBand.`, `ה-GPU עסוק רק <b>${eff(rows[0])}%</b> מהזמן עם Ethernet של 25 Gb/s, לעומת <b>${eff(rows[2])}%</b> עם InfiniBand של 400 Gb/s.`) };
    },
    note: b("Bandwidth only; latency, congestion and retransmissions make the slow networks worse. Real jobs overlap communication with compute and shard differently.", "רק רוחב פס; latency, עומס ו-retransmissions מחמירים את הרשתות האיטיות. עבודות אמיתיות חופפות תקשורת עם חישוב ומחלקות אחרת.")
  });

})();
