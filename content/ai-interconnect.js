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
    analogy: t("64 accountants each total one part of a huge ledger, and nobody may start the next page until everyone has everyone's totals. If they pass notes through the office mail (TCP through the kernel), the accountants spend most of the day waiting for mail. InfiniBand with RDMA is a pneumatic tube from each desk straight into every other desk's inbox: no mailroom, nothing lost, almost instant.",
      "64 רואי חשבון מסכמים כל אחד חלק מפנקס ענק, ואסור להתחיל את העמוד הבא עד שכל אחד מחזיק את הסיכומים של כולם. אם הם מעבירים פתקים בדואר הפנימי של המשרד (TCP דרך ה-kernel), רואי החשבון מבלים את רוב היום בהמתנה לדואר. InfiniBand עם RDMA הוא צינור שואב מכל שולחן ישר לתיבה של כל שולחן אחר: בלי חדר דואר, בלי אבידות, כמעט מיד."),
    sections: [
      sec("64 GPUs that must talk all the time", "64 GPUs שחייבים לדבר כל הזמן",
        `<p>Suppose a model is too big, or too slow to train, on one GPU, so you split the work across 64 GPUs (8 servers × 8 GPUs). Every split needs communication:</p>
<ul>
<li><strong>Data parallel:</strong> each GPU holds a copy of the model and trains on different data. After each backward pass every GPU has its own gradients, and they must be <em>averaged across all 64</em> before anyone takes the next step. That operation is called <strong>all-reduce</strong>, and it happens on every step, thousands of times an hour.</li>
<li><strong>Sharded (FSDP/ZeRO):</strong> each GPU stores only a slice of the weights, so before each layer it must <em>gather</em> the rest from the others, then scatter the gradients back.</li>
<li><strong>Tensor and pipeline parallel:</strong> a single layer, or the stack of layers, is split across GPUs, so they exchange activations in the middle of the computation.</li>
</ul>
<p>Napkin math for plain data parallel: a 7-billion-parameter model with 16-bit gradients produces <strong>14 GB of gradients per step</strong>. A ring all-reduce makes each GPU send and receive about <code>2 × (N-1)/N × 14 GB ≈ 28 GB</code> every step. Over 25 Gb/s Ethernet that's about 9 seconds; over 400 Gb/s InfiniBand, about half a second. If the computation itself takes 1.5 seconds, the slow network leaves the GPUs idle more than 80% of the time. The full parallelism menu: ${L("ai-gpu-clusters", "GPU clusters for training")}.</p>`,
        `<p>נניח שמודל גדול מדי, או איטי מדי לאימון, על GPU אחד, ולכן מחלקים את העבודה על 64 GPUs (8 שרתים עם 8 GPUs כל אחד). כל חלוקה דורשת תקשורת:</p>
<ul>
<li><strong>חלוקת הנתונים (data parallel):</strong> לכל GPU יש עותק של המודל, והוא מתאמן על נתונים אחרים. אחרי כל backward pass לכל GPU יש gradients משלו, וצריך <em>למצע אותם על פני כל ה-64</em> לפני שמישהו עושה את הצעד הבא. הפעולה הזו נקראת <strong>all-reduce</strong>, והיא קורית בכל צעד, אלפי פעמים בשעה.</li>
<li><strong>חלוקת המשקלים (FSDP או ZeRO):</strong> כל GPU שומר רק פרוסה מהמשקלים, ולכן לפני כל שכבה הוא צריך <em>לאסוף</em> את השאר מהאחרים, ואחר כך לפזר את ה-gradients בחזרה.</li>
<li><strong>חלוקת השכבות (tensor ו-pipeline parallel):</strong> שכבה אחת, או ערימת השכבות, מחולקת בין GPUs, ולכן הם מחליפים activations באמצע החישוב.</li>
</ul>
<p>חשבון על גב מעטפה ל-data parallel פשוט: מודל של 7 מיליארד פרמטרים עם gradients של 16 ביט מייצר <strong>14 GB של gradients בכל צעד</strong>. ב-ring all-reduce כל GPU שולח ומקבל בערך <code>2 × (N-1)/N × 14 GB ≈ 28 GB</code> בכל צעד. ב-Ethernet של 25 Gb/s זה בערך 9 שניות; ב-InfiniBand של 400 Gb/s, בערך חצי שנייה. אם החישוב עצמו לוקח 1.5 שניות, הרשת האיטית משאירה את ה-GPUs בהמתנה יותר מ-80% מהזמן. כל אפשרויות החלוקה: ${L("ai-gpu-clusters", "clusters של GPU לאימון")}.</p>`),
      sec("Why the network decides the speed", "למה הרשת קובעת את המהירות",
        `<p>Three properties make training traffic unlike web traffic:</p>
<ol>
<li><strong>It's synchronous.</strong> All 64 GPUs wait at the same barrier. One slow link, one dropped packet that needs a retransmission, one cable that negotiated half speed, and all 64 GPUs wait for it. The job runs at the speed of the <em>worst</em> link, not the average.</li>
<li><strong>It's huge and bursty.</strong> Every GPU sends at full rate at the same moment, every step. That pattern (many senders to many receivers at once) is exactly what makes ordinary networks drop packets.</li>
<li><strong>Latency adds up.</strong> Collectives are many small rounds; a ring over 64 GPUs has 126 hops per all-reduce. Tens of microseconds per hop through the kernel's TCP stack become milliseconds per step.</li>
</ol>
<p>And idle GPUs are expensive. 64 GPUs at about $2-4 per GPU-hour is $130-250 an hour; at 50% network-bound efficiency, half of it pays for waiting. This is why AI clouds sell \"the fabric\" as a product feature. ${L("ai-neoclouds", "Neoclouds")}</p>`,
        `<p>שלוש תכונות מבדילות תעבורת אימון מתעבורת web:</p>
<ol>
<li><strong>היא סינכרונית.</strong> כל 64 ה-GPUs מחכים באותו מחסום. קישור איטי אחד, packet אחד שנפל וצריך retransmission, כבל אחד שהתחבר בחצי מהירות, וכל ה-64 מחכים לו. העבודה רצה במהירות של הקישור <em>הגרוע ביותר</em>, לא של הממוצע.</li>
<li><strong>היא ענקית ומגיעה בפרצים.</strong> כל GPU שולח בקצב מלא באותו רגע, בכל צעד. הדפוס הזה (הרבה שולחים להרבה מקבלים בבת אחת) הוא בדיוק מה שגורם לרשתות רגילות להפיל packets.</li>
<li><strong>ה-latency מצטבר.</strong> פעולות collective הן הרבה סבבים קטנים; ring על פני 64 GPUs עושה 126 קפיצות בכל all-reduce. עשרות מיקרו-שניות לכל קפיצה דרך ה-TCP stack של ה-kernel הופכות למילי-שניות בכל צעד.</li>
</ol>
<p>ו-GPUs שמחכים עולים הרבה. 64 GPUs במחיר של בערך $2-4 לשעת GPU הם $130-250 לשעה; ביעילות של 50% בגלל הרשת, חצי מהסכום משלם על המתנה. בגלל זה ענני AI מוכרים את \"ה-fabric\" כתכונה של המוצר. ${L("ai-neoclouds", "Neoclouds")}</p>`),
      sec("RDMA: Remote Direct Memory Access", "מה זה RDMA",
        `<p><strong>RDMA</strong> lets a network card read or write the memory of another machine directly, without involving either machine's CPU or operating system kernel on the data path.</p>
<pre>TCP:   app buffer -> syscall -> kernel TCP/IP stack (copies, interrupts) -> NIC
                    ---- wire ----
       NIC -> kernel stack -> copy -> app buffer          ~10-50 µs, CPU busy

RDMA:  app registers memory once; NIC  ===== wire =====>  remote NIC writes into
       the registered remote buffer directly              ~1-2 µs, CPU idle</pre>
<ul>
<li><strong>Kernel bypass:</strong> after setup, the application posts work requests straight to the NIC (through the <code>libibverbs</code> API); no system call per message.</li>
<li><strong>Zero copy:</strong> data moves from registered memory to registered memory, with no extra copies into kernel buffers.</li>
<li><strong>The NIC handles the transport:</strong> segmentation, ordering and reliability happen in hardware, so the CPU stays free.</li>
<li><strong>GPUDirect RDMA:</strong> the NIC reads and writes <em>GPU memory</em> directly over PCIe, so gradients go GPU → NIC → wire → NIC → GPU without ever touching host RAM or the CPU.</li>
</ul>
<p>RDMA is a capability, not a cable. It runs over <strong>InfiniBand</strong> (designed for it), over Ethernet as <strong>RoCE v2</strong>, and AWS's EFA gives a similar kernel-bypass path with its own protocol. You rarely program it yourself: <strong>NCCL</strong>, the library that PyTorch uses for all-reduce, picks the RDMA transport automatically when it finds it.</p>`,
        `<p>הטכנולוגיה <strong>RDMA</strong> (Remote Direct Memory Access) מאפשרת לכרטיס רשת לקרוא או לכתוב ישירות לזיכרון של מכונה אחרת, בלי שה-CPU או ה-kernel של אף אחת מהמכונות יהיו במסלול של הנתונים.</p>
<pre>TCP:   app buffer -> syscall -> kernel TCP/IP stack (copies, interrupts) -> NIC
                    ---- wire ----
       NIC -> kernel stack -> copy -> app buffer          ~10-50 µs, CPU busy

RDMA:  app registers memory once; NIC  ===== wire =====>  remote NIC writes into
       the registered remote buffer directly              ~1-2 µs, CPU idle</pre>
<ul>
<li><strong>עקיפת ה-kernel:</strong> אחרי ההגדרה הראשונית, האפליקציה שולחת בקשות עבודה ישר לכרטיס הרשת (דרך ה-API של <code>libibverbs</code>); אין system call לכל הודעה.</li>
<li><strong>בלי העתקות:</strong> הנתונים עוברים מזיכרון רשום לזיכרון רשום, בלי העתקות נוספות ל-buffers של ה-kernel.</li>
<li><strong>כרטיס הרשת מנהל את התעבורה:</strong> חלוקה ל-packets, סדר ואמינות קורים בחומרה, כך שה-CPU נשאר פנוי.</li>
<li><strong>גישה ישירה ל-GPU (GPUDirect RDMA):</strong> כרטיס הרשת קורא וכותב ישירות ל<em>זיכרון של ה-GPU</em> דרך PCIe, ולכן ה-gradients עוברים מ-GPU לכרטיס, לחוט, לכרטיס ול-GPU בלי לגעת בכלל ב-RAM של השרת או ב-CPU.</li>
</ul>
<p>RDMA היא יכולת, לא כבל. היא רצה מעל <strong>InfiniBand</strong> (שתוכנן בשבילה), מעל Ethernet בתור <strong>RoCE v2</strong>, ו-EFA של AWS נותן מסלול דומה שעוקף את ה-kernel עם פרוטוקול משלו. כמעט אף פעם לא מתכנתים אותה בעצמך: <strong>NCCL</strong>, הספרייה ש-PyTorch משתמש בה ל-all-reduce, בוחרת את התעבורה של RDMA אוטומטית כשהיא מוצאת אותה.</p>`),
      sec("What InfiniBand adds on top", "מה InfiniBand מוסיף מעל זה",
        `<ul>
<li><strong>Speed per port:</strong> NDR is 400 Gb/s and XDR 800 Gb/s per port. Training servers usually have <strong>one NIC per GPU</strong>: 8 × 400 Gb/s = 3.2 Tb/s per server.</li>
<li><strong>Lossless by design:</strong> credit-based flow control: a sender transmits only when the receiver has buffer space, so the fabric doesn't drop packets under congestion. Ethernet drops and retransmits; that's fine for web traffic and terrible for a barrier.</li>
<li><strong>A fabric, not a network of boxes:</strong> a <em>subnet manager</em> computes all the routes centrally; switches use adaptive routing to spread flows over parallel paths; topologies are non-blocking fat-trees, often <em>rail-optimized</em> (GPU 0 of every server on the same leaf switch, GPU 1 on the next, and so on), so the common traffic crosses the fewest switches.</li>
<li><strong>In-network computing (SHARP):</strong> switches can do part of the all-reduce themselves, summing data as it passes, which halves the traffic for some collectives.</li>
</ul>
<p>Inside one server, GPUs talk over <strong>NVLink</strong>, which is faster still (around 900 GB/s per H100). InfiniBand is the <em>scale-out</em> network between servers. A training cluster typically has four networks: NVLink inside the node, the InfiniBand (or RoCE) compute fabric between nodes, a storage network for data and checkpoints, and ordinary Ethernet for management and users.</p>`,
        `<ul>
<li><strong>מהירות לכל port:</strong> NDR הוא 400 Gb/s ו-XDR הוא 800 Gb/s לכל port. בשרתי אימון יש בדרך כלל <strong>כרטיס רשת אחד לכל GPU</strong>: 8 כפול 400 Gb/s = 3.2 Tb/s לכל שרת.</li>
<li><strong>בלי אובדן, מהתכנון:</strong> בקרת זרימה מבוססת קרדיטים: שולח משדר רק כשלמקבל יש מקום ב-buffer, ולכן ה-fabric לא מפיל packets בעומס. Ethernet מפיל ושולח שוב; זה בסדר לתעבורת web, ונורא כשכולם מחכים במחסום.</li>
<li><strong>Fabric, לא אוסף של קופסאות:</strong> <em>subnet manager</em> מחשב את כל המסלולים באופן מרכזי; המתגים משתמשים ב-adaptive routing כדי לפזר זרימות על מסלולים מקבילים; הטופולוגיות הן fat-tree בלי חסימה, הרבה פעמים <em>rail-optimized</em> (ה-GPU הראשון של כל שרת על אותו leaf switch, השני על הבא, וכן הלאה), כך שהתעבורה הנפוצה עוברת דרך הכי מעט מתגים.</li>
<li><strong>חישוב בתוך הרשת (SHARP):</strong> המתגים יכולים לבצע חלק מה-all-reduce בעצמם, ולסכם נתונים בזמן שהם עוברים, מה שחוצה את התעבורה בחלק מהפעולות.</li>
</ul>
<p>בתוך שרת אחד ה-GPUs מדברים דרך <strong>NVLink</strong>, שמהיר עוד יותר (בערך 900 GB/s ל-H100). InfiniBand היא רשת ה-<em>scale-out</em> בין השרתים. ב-cluster של אימון יש בדרך כלל ארבע רשתות: NVLink בתוך ה-node, ה-fabric של InfiniBand (או RoCE) בין ה-nodes, רשת אחסון לנתונים ול-checkpoints, ו-Ethernet רגיל לניהול ולמשתמשים.</p>`),
      sec("InfiniBand, RoCE or EFA", "InfiniBand, RoCE או EFA",
        `<table><tr><th>Fabric</th><th>What it is</th><th>Trade-off</th></tr>
<tr><td>InfiniBand</td><td>A separate network built for RDMA; NVIDIA (ex-Mellanox) is the main vendor</td><td>The most predictable performance; a separate fabric, its own tools and skills, one vendor</td></tr>
<tr><td>RoCE v2</td><td>RDMA inside UDP/IP over Ethernet switches</td><td>Familiar Ethernet and many vendors; must be tuned to be lossless (PFC, ECN, DCQCN) or it collapses under incast</td></tr>
<tr><td>AWS EFA</td><td>AWS's own kernel-bypass network (the SRD protocol)</td><td>Only on AWS; tolerant of packet loss by design; NCCL uses it through a plugin</td></tr>
<tr><td>Ultra Ethernet</td><td>An industry spec to make Ethernet fit AI and HPC natively</td><td>New; the direction many Ethernet vendors are heading</td></tr></table>
<p>Rule of thumb: the larger and more tightly coupled the training job, the more the fabric pays for itself. Inference of one model on one server barely uses it; pre-training across thousands of GPUs lives or dies by it.</p>`,
        `<table><tr><th>Fabric</th><th>מה זה</th><th>השיקול</th></tr>
<tr><td>InfiniBand</td><td>רשת נפרדת שנבנתה בשביל RDMA; NVIDIA (לשעבר Mellanox) היא הספקית העיקרית</td><td>הביצועים הכי צפויים; fabric נפרד, כלים וידע משלו, ספק אחד</td></tr>
<tr><td>RoCE v2</td><td>RDMA בתוך UDP/IP מעל מתגי Ethernet</td><td>Ethernet מוכר והרבה ספקים; חייבים לכוונן אותו כדי שלא יאבד packets (PFC, ECN, DCQCN), אחרת הוא קורס בעומס של incast</td></tr>
<tr><td>AWS EFA</td><td>הרשת של AWS שעוקפת את ה-kernel (פרוטוקול SRD)</td><td>רק ב-AWS; סובלני לאובדן packets מהתכנון; NCCL משתמש בו דרך plugin</td></tr>
<tr><td>Ultra Ethernet</td><td>מפרט של התעשייה שמטרתו להתאים את Ethernet ל-AI ול-HPC</td><td>חדש; הכיוון שהרבה ספקי Ethernet הולכים אליו</td></tr></table>
<p>כלל אצבע: ככל שעבודת האימון גדולה יותר והחלקים שלה תלויים יותר זה בזה, ה-fabric משתלם יותר. inference של מודל אחד על שרת אחד כמעט לא משתמש בו; pre-training על אלפי GPUs חי או מת בגללו.</p>`),
      sec("What it means for the people who run it", "מה זה אומר למי שמתפעל את זה",
        `<p>For an SRE on a GPU cloud, the fabric is part of the product, and its failures look like slow training, not like errors:</p>
<pre>ibstat | grep -E "State|Rate"           # every port Active at 400 (NDR)?
ibv_devinfo                              # RDMA devices the OS sees
nvidia-smi topo -m                       # which NIC sits closest to which GPU
NCCL_DEBUG=INFO torchrun ...             # look for "NET/IB" (RDMA) vs "NET/Socket" (TCP fallback!)
./all_reduce_perf -b 8 -e 8G -f 2 -g 1   # nccl-tests: compare busbw with the fleet baseline</pre>
<ul>
<li>A job 3× slower than yesterday with no errors: check whether NCCL fell back to <code>NET/Socket</code>, or a port runs at half speed.</li>
<li>One flapping cable slows every job that spans it: burn-in and periodic nccl-tests, then quarantine the node.</li>
<li>The scheduler must place a job's nodes close together in the topology (same leaf or pod), or cross-spine traffic eats the bandwidth.</li>
</ul>
<p>Next: ${L("ai-gpu-clusters", "GPU clusters for training")} for the numbers and NCCL in depth, and ${L("ai-gpu-fleet-operations", "operating a GPU fleet")} for burn-in and health checks.</p>`,
        `<p>בשביל SRE בענן של GPUs, ה-fabric הוא חלק מהמוצר, והתקלות שלו נראות כמו אימון איטי, לא כמו שגיאות:</p>
<pre>ibstat | grep -E "State|Rate"           # every port Active at 400 (NDR)?
ibv_devinfo                              # RDMA devices the OS sees
nvidia-smi topo -m                       # which NIC sits closest to which GPU
NCCL_DEBUG=INFO torchrun ...             # look for "NET/IB" (RDMA) vs "NET/Socket" (TCP fallback!)
./all_reduce_perf -b 8 -e 8G -f 2 -g 1   # nccl-tests: compare busbw with the fleet baseline</pre>
<ul>
<li>עבודה שאיטית פי 3 מאתמול, בלי שגיאות: בודקים אם NCCL נפל חזרה ל-<code>NET/Socket</code>, או ש-port רץ בחצי מהירות.</li>
<li>כבל אחד שמתנתק ומתחבר מאט כל עבודה שעוברת דרכו: burn-in ו-nccl-tests תקופתיים, ואז הוצאת ה-node מהשימוש.</li>
<li>ה-scheduler חייב למקם את ה-nodes של עבודה קרוב זה לזה בטופולוגיה (אותו leaf או pod), אחרת תעבורה דרך ה-spine אוכלת את רוחב הפס.</li>
</ul>
<p>הצעד הבא: ${L("ai-gpu-clusters", "clusters של GPU לאימון")} למספרים ול-NCCL לעומק, ו-${L("ai-gpu-fleet-operations", "תפעול צי של GPUs")} בשביל burn-in ו-health checks.</p>`)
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
