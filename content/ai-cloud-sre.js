/* SRE on a GPU cloud: why one failed node in a 1,000-GPU job is different from a failed Pod in SaaS, and the eight layers that fail. */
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
    id: "ai-cloud-sre-failures", track: "ai", order: 157, icon: "🧯", level: 2, minutes: 14,
    title: t("SRE on a GPU Cloud: When One Node Stops 1,000 GPUs", "אמינות בענן של GPUs: כש-node אחד עוצר 1,000 GPUs"),
    tldr: t("In a SaaS cluster a dead Pod is replaced in seconds and users barely notice. In a GPU cloud, one failed node in a 1,000-GPU training job can hang the whole job, idle the other 992 healthy GPUs and throw away all work since the last checkpoint. The SRE's job: detect the bad node fast, tell a local fault from a fabric-wide one, swap in a healthy node and restart from a checkpoint, across eight layers from power and cooling up to inference latency.",
      "ב-cluster של SaaS, כש-Pod מת הוא מוחלף תוך שניות, והמשתמשים כמעט לא מרגישים. בענן של GPUs, node אחד שנכשל בעבודת אימון של 1,000 GPUs יכול לתקוע את כל העבודה, להשאיר 992 GPUs תקינים בלי עבודה, ולזרוק את כל מה שנעשה מאז ה-checkpoint האחרון. התפקיד של ה-SRE: לזהות מהר את ה-node התקול, להבדיל בין תקלה מקומית לתקלה ברשת כולה, להכניס node תקין במקומו ולהפעיל מחדש מ-checkpoint, לאורך שמונה שכבות, מחשמל וקירור ועד latency של inference."),
    intro: t(`<p>You've run web services for years. When a server dies, the load balancer skips it, Kubernetes starts new Pods, and you read about it in the morning. Now it's your first week at a GPU cloud, and one server out of 125 has died. This time a customer is on the phone: their training job, 1,000 GPUs, has stopped completely.</p>
<p>How can one server stop all the others? We'll follow such a failure from the first second to the restart, map the eight layers where it can begin, and see how to make the next one cheaper. By the end you'll have an order of questions to ask when "the training is stuck".</p>`,
      `<p>שנים תפעלת שירותי web. כששרת מת, ה-load balancer מדלג עליו, Kubernetes מפעיל Pods חדשים, ואתה קורא על זה בבוקר. עכשיו זה השבוע הראשון שלך בענן של GPUs, ושרת אחד מתוך 125 מת. הפעם לקוח נמצא על הקו: עבודת האימון שלו, 1,000 GPUs, נעצרה לגמרי.</p>
<p>איך שרת אחד עוצר את כל האחרים? נלווה תקלה כזאת מהשנייה הראשונה ועד ההפעלה מחדש, נמפה את שמונה השכבות שבהן היא יכולה להתחיל, ונראה איך להפוך את הבאה לזולה יותר. בסוף יהיה לך סדר של שאלות לרגע שבו "האימון תקוע".</p>`),
    analogy: t("A rowing team of 1,000 rowers in one boat, all pulling in rhythm. In a taxi fleet (SaaS) one broken taxi doesn't stop the others. In the boat, one rower who stops or loses the rhythm stops the boat. You need to spot him fast, put a reserve rower in his seat, and restart from the last buoy you passed (the checkpoint), not from the start line.",
      "צוות חתירה של 1,000 חותרים בסירה אחת, כולם חותרים בקצב. בצי מוניות (SaaS) מונית אחת שהתקלקלה לא עוצרת את האחרות. בסירה, חותר אחד שנעצר או מאבד את הקצב עוצר את הסירה. צריך לזהות אותו מהר, להושיב חותר מחליף במקומו, ולהתחיל מחדש מהמצוף האחרון שהסירה עברה (ה-checkpoint), לא מקו הזינוק."),
    sections: [
      sec("A failed Pod in SaaS vs a failed node in training", "Pod שנפל ב-SaaS מול node שנפל באימון",
        `<p>The difference is in the unit of work. Web requests don't know about each other, while the GPUs of a training job exchange results after every step. Compare the same failure in both worlds (a <em>rank</em> is one GPU's process in the job):</p>
<table><tr><th></th><th>SaaS web service</th><th>Large training job</th></tr>
<tr><td>Unit of work</td><td>Independent requests</td><td>One job across 1,000 GPUs that step together</td></tr>
<tr><td>One node dies</td><td>Load balancer skips it, Kubernetes reschedules Pods; a few errors</td><td>Every other rank blocks in the next collective; the whole job stalls or crashes</td></tr>
<tr><td>Recovery</td><td>Seconds, automatic</td><td>Find the node, replace it, restart every rank from the last checkpoint: minutes to an hour</td></tr>
<tr><td>Cost of the failure</td><td>Some failed requests</td><td>All work since the checkpoint × 1,000 GPUs, plus idle time while recovering</td></tr>
<tr><td>Typical symptom</td><td>Errors and latency</td><td>Silence: GPU utilization drops to 0% everywhere, then an NCCL timeout</td></tr></table>
<p>And failures are frequent: at this scale hardware breaks every few hours. A published report of a 16,000-GPU training run counted 419 unexpected interruptions in 54 days, about one every 3 hours, most of them GPU or GPU-memory faults.</p>
<p>So reliability engineering for training is about making each failure cheap, not making failures rare. ${L("ai-gpu-fleet-operations", "Operating a GPU fleet")} covers the daily work. Here we look at one failure up close.</p>`,
        `<p>ההבדל הוא ביחידת העבודה. בקשות web לא מכירות זו את זו, ואילו ה-GPUs של עבודת אימון מחליפים תוצאות אחרי כל צעד. השווה את אותה תקלה בשני העולמות (<em>rank</em> הוא התהליך של GPU אחד בעבודה):</p>
<table><tr><th></th><th>שירות web של SaaS</th><th>עבודת אימון גדולה</th></tr>
<tr><td>יחידת העבודה</td><td>בקשות עצמאיות</td><td>עבודה אחת על 1,000 GPUs שמתקדמים יחד</td></tr>
<tr><td>node אחד מת</td><td>ה-load balancer מדלג עליו, Kubernetes משבץ מחדש את ה-Pods; כמה שגיאות</td><td>כל שאר ה-ranks נחסמים ב-collective הבא; כל העבודה נתקעת או קורסת</td></tr>
<tr><td>התאוששות</td><td>שניות, אוטומטית</td><td>למצוא את ה-node, להחליף אותו, להפעיל מחדש את כל ה-ranks מה-checkpoint האחרון: מדקות עד שעה</td></tr>
<tr><td>המחיר של התקלה</td><td>כמה בקשות שנכשלו</td><td>כל העבודה מאז ה-checkpoint כפול 1,000 GPUs, ועוד זמן ההמתנה בהתאוששות</td></tr>
<tr><td>הסימפטום הטיפוסי</td><td>שגיאות ו-latency</td><td>שקט: ניצולת ה-GPU יורדת ל-0% בכל מקום, ואז timeout של NCCL</td></tr></table>
<p>והתקלות תכופות: בקנה המידה הזה חומרה נשברת כל כמה שעות. דיווח שפורסם על אימון על 16,000 GPUs ספר 419 הפרעות לא מתוכננות ב-54 יום, בערך אחת לכל 3 שעות, רובן תקלות של GPU או של הזיכרון שלו.</p>
<p>לכן הנדסת אמינות לאימון עוסקת בלהפוך כל תקלה לזולה, לא בלהפוך תקלות לנדירות. העבודה היומיומית מתוארת בשיעור ${L("ai-gpu-fleet-operations", "תפעול צי של GPUs")}. כאן נסתכל על תקלה אחת מקרוב.</p>`),
      sec("One node fails mid-job: what happens, step by step", "כש-node אחד נכשל באמצע: מה קורה, צעד אחרי צעד",
        `<p>This is the call from the intro, in order:</p>
<ol>
<li><strong>The job stalls or dies.</strong> The failed ranks stop answering, and the others wait inside an all-reduce, the operation that averages everyone's results. Without a timeout they hang forever; PyTorch's NCCL process group times out after 10 minutes by default and the job crashes.</li>
<li><strong>The other GPUs sit idle.</strong> With 8 GPUs in a node, 992 healthy GPUs, paid for by the customer, produce nothing until recovery. Every minute of detection is about 1,000 GPU-minutes.</li>
<li><strong>Find the bad node.</strong> Which rank stopped first? Look for a Xid error (NVIDIA's GPU error codes) in the kernel log, a GPU that fell off the bus, an ECC error, an InfiniBand port that went down, a node that stopped reporting. Training frameworks log the rank, and the rank maps to a host.</li>
<li><strong>Replace or restart?</strong> Cordon the node so the scheduler never places work there again, pull a <em>hot spare</em> into the job, and restart every rank from the last checkpoint (torchrun's elastic restarts, or the scheduler requeues the job). Send the bad node to the remediation pipeline: GPU reset, reboot, reimage, or hardware replacement.</li>
<li><strong>Local or wider?</strong> One node with a Xid error is local. Many jobs slowing at once, nodes on the same leaf switch, rack or power unit, or NCCL bandwidth dropping across the fleet, point to a shared cause: a switch, the subnet manager, cooling, power or storage. Wider problems need a different response: stop sending work to that zone, page the network or facilities team.</li>
</ol>
<p>The number that sums all this up is <strong>goodput</strong>: the share of paid GPU time that turned into training progress. Every minute you save in these steps raises it. Step 3 needs the most knowledge, so where do you look first?</p>`,
        `<p>זו השיחה מהפתיחה, לפי הסדר:</p>
<ol>
<li><strong>העבודה נתקעת או מתה.</strong> ה-ranks שנכשלו מפסיקים לענות, והאחרים מחכים בתוך all-reduce, הפעולה שממצעת את התוצאות של כולם. בלי timeout הם נתקעים לנצח; ה-process group של NCCL ב-PyTorch נכנע אחרי 10 דקות כברירת מחדל, והעבודה קורסת.</li>
<li><strong>שאר ה-GPUs יושבים בלי עבודה.</strong> כשיש 8 GPUs בכל node, נשארים 992 GPUs תקינים שהלקוח משלם עליהם, והם לא מייצרים כלום עד ההתאוששות. כל דקה של זיהוי היא בערך 1,000 דקות GPU.</li>
<li><strong>מוצאים את ה-node התקול.</strong> איזה rank נעצר ראשון? מחפשים שגיאת Xid (קודי השגיאה של NVIDIA ל-GPU) בלוג של ה-kernel, GPU שנפל מה-bus, שגיאת ECC, port של InfiniBand שירד, node שהפסיק לדווח. מסגרות האימון רושמות את ה-rank, וה-rank ממופה ל-host.</li>
<li><strong>להחליף או להפעיל מחדש?</strong> עושים cordon ל-node כדי שה-scheduler לא ישבץ שם עבודה שוב, מכניסים לעבודה <em>node מחליף שמחכה מוכן</em> (hot spare), ומפעילים מחדש את כל ה-ranks מה-checkpoint האחרון (restarts אלסטיים של torchrun, או שה-scheduler מחזיר את העבודה לתור). את ה-node התקול שולחים לתהליך התיקון: reset ל-GPU, reboot, התקנה מחדש או החלפת חומרה.</li>
<li><strong>מקומי או רחב יותר?</strong> node אחד עם שגיאת Xid זו תקלה מקומית. הרבה עבודות שמאטות בבת אחת, nodes על אותו leaf switch, ארון או יחידת חשמל, או ירידה ברוחב הפס של NCCL בכל הצי, מצביעים על סיבה משותפת: switch, ה-subnet manager, קירור, חשמל או אחסון. בעיה רחבה דורשת תגובה אחרת: מפסיקים לשלוח עבודה לאזור הזה ומעירים את צוות הרשת או צוות התשתיות הפיזיות.</li>
</ol>
<p>המספר שמסכם את כל זה הוא ה-<strong>goodput</strong>: החלק מזמן ה-GPU שנקנה שהפך להתקדמות באימון. כל דקה שחוסכים בצעדים האלה מעלה אותו. צעד 3 דורש הכי הרבה ידע, אז איפה מסתכלים קודם?</p>`),
      sec("Eight layers that can fail", "שמונה שכבות שיכולות להיכשל",
        `<p>The same symptom, "training is slow or stuck", can start in very different places. Read the table from the building up to the user. The third column is what you'll see, and the last is where to look first:</p>
<table><tr><th>Layer</th><th>Example failure</th><th>How it shows up</th><th>First look</th></tr>
<tr><td>Data center</td><td>Power or cooling problem</td><td>A whole rack or row throttles or goes down at once</td><td>PDU and cooling alarms, GPU temperatures and clock throttling (DCGM)</td></tr>
<tr><td>Hardware</td><td>Faulty GPU, memory errors, a bad optic</td><td>Xid errors, ECC errors, one rank much slower</td><td><code>dmesg | grep -i xid</code>, <code>nvidia-smi -q</code>, <code>dcgmi diag</code></td></tr>
<tr><td>Operating system</td><td>Kernel panic, driver mismatch</td><td>Node stops reporting, NotReady</td><td>Serial console, <code>journalctl -k -b -1</code>, driver and firmware versions</td></tr>
<tr><td>Networking</td><td>InfiniBand port down, flapping link, subnet manager issue</td><td>NCCL timeouts, bandwidth drops, jobs slow on one switch</td><td><code>ibstat</code>, port error counters, nccl-tests busbw</td></tr>
<tr><td>Kubernetes</td><td>Pod not scheduled</td><td>Job Pending: not enough GPUs, gang can't be placed, taints</td><td><code>kubectl describe pod</code>, queue (Kueue/Slurm) state, device plugin</td></tr>
<tr><td>Storage</td><td>Slow or unavailable disk or file system</td><td>Data loader starves GPUs, checkpoint writes take minutes or fail</td><td>File system latency and throughput, client errors, checkpoint duration</td></tr>
<tr><td>Platform</td><td>Provisioning failure</td><td>A customer's cluster or node pool never comes up; quota or API errors</td><td>Control plane logs, provisioning SLO, the state machine of each node</td></tr>
<tr><td>Inference</td><td>Rising request latency</td><td>p99 time-to-first-token up, queueing, timeouts</td><td>Batch size, KV-cache memory, GPU saturation, autoscaling lag</td></tr></table>
<p>The skill is moving between layers quickly. A "slow training job" can be a hot rack (data center), one bad GPU (hardware), a flapping cable (network) or a slow checkpoint store (storage). Start from the symptom, ask "one node or many?", and let the answer pick the layer.</p>
<p>That makes finding the fault faster. Can the failure itself cost less?</p>`,
        `<p>אותו סימפטום, "האימון איטי או תקוע", יכול להתחיל במקומות שונים מאוד. קרא את הטבלה מהבניין ועד המשתמש. העמודה השלישית היא מה שתראה, והאחרונה היא איפה להסתכל קודם:</p>
<table><tr><th>שכבה</th><th>דוגמה לתקלה</th><th>איך זה נראה</th><th>איפה מסתכלים קודם</th></tr>
<tr><td>Data center</td><td>בעיה בחשמל או בקירור</td><td>ארון או שורה שלמה מאטים או נופלים בבת אחת</td><td>התראות של PDU וקירור, טמפרטורות של GPU והאטה של השעון (DCGM)</td></tr>
<tr><td>חומרה</td><td>GPU תקול, שגיאות זיכרון, רכיב אופטי פגום</td><td>שגיאות Xid, שגיאות ECC, rank אחד איטי בהרבה</td><td><code>dmesg | grep -i xid</code>, <code>nvidia-smi -q</code>, <code>dcgmi diag</code></td></tr>
<tr><td>מערכת ההפעלה</td><td>קריסת kernel (kernel panic), אי-התאמה של drivers</td><td>ה-node מפסיק לדווח, NotReady</td><td>קונסולה טורית (serial console), <code>journalctl -k -b -1</code>, גרסאות של drivers ו-firmware</td></tr>
<tr><td>רשת</td><td>port של InfiniBand למטה, קישור שמתנתק ומתחבר, בעיה ב-subnet manager</td><td>timeouts של NCCL, ירידה ברוחב הפס, עבודות איטיות על switch אחד</td><td><code>ibstat</code>, מוני שגיאות של ports, busbw ב-nccl-tests</td></tr>
<tr><td>Kubernetes</td><td>Pod שלא משובץ</td><td>עבודה ב-Pending: אין מספיק GPUs, אי אפשר למקם את כל הקבוצה יחד, taints</td><td>מצב התור (Kueue/Slurm), <code>kubectl describe pod</code>, ה-device plugin</td></tr>
<tr><td>אחסון</td><td>דיסק או מערכת קבצים איטיים או לא זמינים</td><td>טעינת הנתונים מרעיבה את ה-GPUs, כתיבת checkpoint לוקחת דקות או נכשלת</td><td>latency ו-throughput של מערכת הקבצים, שגיאות בצד הלקוח, משך ה-checkpoint</td></tr>
<tr><td>פלטפורמה</td><td>כשל ב-provisioning</td><td>cluster או node pool של לקוח לא עולים; שגיאות quota או API</td><td>לוגים של ה-control plane, ה-SLO של provisioning, מכונת המצבים של כל node</td></tr>
<tr><td>Inference</td><td>עלייה ב-latency של בקשות</td><td>ה-p99 של הזמן עד ה-token הראשון עולה, תורים, timeouts</td><td>גודל ה-batch, הזיכרון של ה-KV cache, רוויה של ה-GPU, איחור ב-autoscaling</td></tr></table>
<p>המיומנות היא לעבור בין השכבות מהר. "עבודת אימון איטית" יכולה להיות ארון חם (data center), GPU תקול אחד (חומרה), כבל שמתנתק ומתחבר (רשת) או מקום checkpoints איטי (אחסון). מתחילים מהסימפטום, שואלים "node אחד או הרבה?", ונותנים לתשובה לבחור את השכבה.</p>
<p>כך מוצאים את התקלה מהר יותר. האם גם התקלה עצמה יכולה לעלות פחות?</p>`),
      sec("Making each failure cheap", "להפוך כל תקלה לזולה",
        `<p>Yes, because its price has two parts: the work lost since the last checkpoint, and the time until training runs again.</p>
<p><strong>For the lost work, checkpoint often, and fast.</strong> Lost work per failure averages half the checkpoint interval × the number of GPUs. Asynchronous checkpoints (write to local NVMe or memory first, upload in the background) let you checkpoint every few minutes without stalling training.</p>
<p><strong>For the recovery time,</strong> remove every step that waits for a person or a timeout:</p>
<ul>
<li><strong>Detect in seconds, not at the NCCL timeout.</strong> Health agents on every node watch Xid errors, ECC, NIC state and heartbeats, and mark the node bad before the job notices.</li>
<li><strong>Keep hot spares.</strong> A few burned-in nodes (tested under load) per cluster waiting to join, so recovery doesn't wait for a repair.</li>
<li><strong>Automate the restart.</strong> Elastic launchers and job controllers restart all ranks from the last checkpoint without a human.</li>
<li><strong>Remediate the node offline.</strong> A state machine takes it through reset, reboot, reimage, diagnostics and hardware replacement, then burn-in before it rejoins.</li>
</ul>
<p>Then <strong>measure it</strong> in the customer's terms: goodput, time to replace a node, available GPU-hours, time to provision a cluster, and inference p99.</p>
<p>So when that customer calls, you have an order: is it really stuck, which rank stopped first, one node or many, replace, restart from the checkpoint. And afterwards one more question: why did they notice before we did? Continue to ${L("ai-gpu-fleet-operations", "operating a GPU fleet")} for health checks and burn-in, and to ${L("ai-why-infiniband", "why training needs InfiniBand")} for the network that makes all the GPUs wait.</p>`,
        `<p>כן, כי למחיר שלה יש שני חלקים: העבודה שאבדה מאז ה-checkpoint האחרון, והזמן עד שהאימון רץ שוב.</p>
<p><strong>בשביל העבודה שאובדת, עושים checkpoint לעיתים קרובות, ומהר.</strong> העבודה שאובדת בכל תקלה היא בממוצע חצי מהמרווח בין checkpoints, כפול מספר ה-GPUs. checkpoints אסינכרוניים (כותבים קודם ל-NVMe מקומי או לזיכרון, ומעלים ברקע) מאפשרים לשמור כל כמה דקות בלי לעצור את האימון.</p>
<p><strong>בשביל זמן ההתאוששות,</strong> מורידים כל שלב שמחכה לאדם או ל-timeout:</p>
<ul>
<li><strong>לזהות תוך שניות, לא כשה-timeout של NCCL מגיע.</strong> agents של בריאות על כל node עוקבים אחרי שגיאות Xid, ECC, מצב כרטיס הרשת ו-heartbeats, ומסמנים את ה-node כתקול לפני שהעבודה שמה לב.</li>
<li><strong>להחזיק nodes מחליפים.</strong> כמה nodes שעברו burn-in (בדיקה בעומס) בכל cluster ומחכים להצטרף, כדי שההתאוששות לא תחכה לתיקון.</li>
<li><strong>להפוך את ההפעלה מחדש לאוטומטית.</strong> launchers אלסטיים ו-controllers של עבודות מפעילים מחדש את כל ה-ranks מה-checkpoint האחרון בלי בן אדם.</li>
<li><strong>לתקן את ה-node בצד.</strong> מכונת מצבים מעבירה אותו דרך reset, reboot, התקנה מחדש, בדיקות והחלפת חומרה, ואז burn-in לפני שהוא חוזר.</li>
</ul>
<p>ואז <strong>מודדים</strong> במונחים של הלקוח: goodput, זמן החלפת node, שעות GPU זמינות, זמן הקמת cluster, וה-p99 של inference.</p>
<p>אז כשהלקוח הזה מתקשר, יש לך סדר: האם זה באמת תקוע, איזה rank נעצר ראשון, node אחד או הרבה, להחליף, ולהפעיל מחדש מה-checkpoint. ואחר כך עוד שאלה אחת: למה הלקוח שם לב לפנינו? המשך אל ${L("ai-gpu-fleet-operations", "תפעול צי של GPUs")} בשביל health checks ו-burn-in, ואל השיעור ${L("ai-why-infiniband", "למה אימון צריך InfiniBand")} בשביל הרשת שגורמת לכל ה-GPUs לחכות.</p>`)
    ],
    diagram: "SaaS:     req -> LB -> [pod][pod][pod X]   one dies -> LB skips it, K8s replaces it, users barely notice\n\nTraining: rank0 rank1 ... rank999   all-reduce every step\n                      X              one dies -> all ranks block -> NCCL timeout -> job dies\n          detect -> cordon -> hot spare -> restart all ranks from last checkpoint\n          lost = (time since checkpoint + recovery time) x 1,000 GPUs",
    handsOn: [
      run("python3 -c \"G=1000; ckpt=30; rec=15; price=2.5\nlost=(ckpt/2+rec)/60*G\nprint(f'~{lost:.0f} GPU-hours (~${lost*price:,.0f}) lost per failure; one failure every 3 h')\"",
        "The cost of one failure: half the checkpoint interval plus recovery time, times the number of GPUs.",
        "המחיר של תקלה אחת: חצי מהמרווח בין checkpoints ועוד זמן ההתאוששות, כפול מספר ה-GPUs."),
      run("dmesg -T | grep -iE 'xid|nvrm' | tail; nvidia-smi --query-gpu=index,temperature.gpu,clocks_event_reasons.active,ecc.errors.uncorrected.volatile.total --format=csv; ibstat | grep -E 'State|Rate'",
        "First look on a suspect node: GPU errors, throttling, memory errors and InfiniBand links.",
        "מבט ראשון על node חשוד: שגיאות GPU, האטה, שגיאות זיכרון וקישורי InfiniBand."),
      run("kubectl cordon NODE && kubectl label node NODE gpu-health=suspect --overwrite && kubectl get nodes -l gpu-health=suspect",
        "Take a suspect node out of scheduling and mark it for the remediation pipeline.",
        "תוציא node חשוד מהשיבוץ ותסמן אותו לתהליך התיקון.")
    ],
    mnemonic: t("SaaS replaces the Pod; training replaces the node and rewinds to the checkpoint.", "ב-SaaS מחליפים Pod; באימון מחליפים node וחוזרים ל-checkpoint."),
    pitfalls: [
      t("Waiting for the NCCL timeout to learn a node is dead: 10 minutes × 1,000 idle GPUs. Detect with node health signals instead.",
        "לחכות ל-timeout של NCCL כדי לגלות ש-node מת: 10 דקות כפול 1,000 GPUs בלי עבודה. מזהים בעזרת אותות בריאות של ה-node."),
      t("Putting a repaired node straight back into a big job. Burn it in first, or the same fault kills the next job.",
        "להחזיר node מתוקן ישר לעבודה גדולה. קודם burn-in, אחרת אותה תקלה הורגת את העבודה הבאה."),
      t("Treating a fabric-wide problem as many single-node failures. If several nodes on one switch or rack fail together, stop draining nodes and look at the shared component.",
        "לטפל בבעיה ברשת כולה כאילו היא הרבה תקלות של nodes בודדים. אם כמה nodes על אותו switch או ארון נכשלים יחד, מפסיקים לרוקן nodes ובודקים את הרכיב המשותף.")
    ],
    interview: [
      qa("A customer's 1,000-GPU training job stopped making progress. Walk me through it.", "עבודת אימון של לקוח על 1,000 GPUs הפסיקה להתקדם. תעביר אותי דרך זה.",
        "Confirm the symptom (GPU utilization at 0, no new steps, NCCL waiting). Find the first rank that stopped and its host; check that node's Xid/ECC errors, NIC state and heartbeats. Ask: one node or many? If one, cordon it, bring in a hot spare and restart from the last checkpoint, then send the node to remediation. If many, correlate by switch, rack, power and storage before touching nodes. Keep the customer updated, and afterwards ask why detection took as long as it did.",
        "מאשרים את הסימפטום (ניצולת GPU על 0, אין צעדים חדשים, NCCL מחכה). מוצאים את ה-rank הראשון שנעצר ואת ה-host שלו; בודקים ב-node הזה שגיאות Xid או ECC, את מצב כרטיס הרשת ואת ה-heartbeats. שואלים: node אחד או הרבה? אם אחד, עושים לו cordon, מכניסים node מחליף ומפעילים מחדש מה-checkpoint האחרון, ושולחים את ה-node לתיקון. אם הרבה, מצליבים לפי switch, ארון, חשמל ואחסון לפני שנוגעים ב-nodes. מעדכנים את הלקוח, ואחר כך שואלים למה הזיהוי לקח כמה שהוא לקח."),
      qa("How is an SLO for an AI cloud different from one for a SaaS API?", "במה SLO של ענן AI שונה מ-SLO של API ב-SaaS?",
        "It's measured in what the customer bought: GPU-hours available, goodput (useful training time out of paid time), time to replace a failed node, and time to provision capacity, plus classic latency SLOs for inference. A 99.9% API availability says little when one failed node can stop a whole 1,000-GPU job.",
        "מודדים אותו לפי מה שהלקוח קנה: שעות GPU זמינות, goodput (זמן אימון מועיל מתוך הזמן ששולם), זמן החלפה של node שנכשל, וזמן הקמת קיבולת, ועוד SLOs קלאסיים של latency ל-inference. זמינות של 99.9% ל-API אומרת מעט כש-node אחד יכול לעצור עבודה שלמה של 1,000 GPUs.")
    ],
    quiz: [
      q("One node in a 1,000-GPU synchronous training job dies. Its 8 GPUs stop. What do the other 992 GPUs do by default?", "node אחד בעבודת אימון סינכרונית של 1,000 GPUs מת, ואיתו 8 GPUs. מה שאר 992 ה-GPUs עושים כברירת מחדל?",
        [["Continue without it", "ממשיכים בלעדיו"], ["Block in the next collective until a timeout", "נחסמים ב-collective הבא עד timeout"], ["Take over its work automatically", "לוקחים על עצמם את העבודה שלו אוטומטית"], ["Restart from scratch", "מתחילים מההתחלה"]], 1,
        "Synchronous collectives need every rank; without detection they wait for the NCCL timeout.", "פעולות collective סינכרוניות צריכות את כל ה-ranks; בלי זיהוי הם מחכים ל-timeout של NCCL."),
      q("Checkpoints every 60 minutes, 1,000 GPUs. Average work lost per failure, before recovery time?", "Checkpoint כל 60 דקות, 1,000 GPUs. כמה עבודה אובדת בממוצע בכל תקלה, לפני זמן ההתאוששות?",
        [["About 1,000 GPU-hours", "בערך 1,000 שעות GPU"], ["About 500 GPU-hours", "בערך 500 שעות GPU"], ["About 60 GPU-hours", "בערך 60 שעות GPU"], ["Nothing", "כלום"]], 1,
        "On average half the interval: 0.5 h × 1,000 GPUs.", "בממוצע חצי מהמרווח: 0.5 שעה כפול 1,000 GPUs."),
      q("Twelve nodes on the same leaf switch report NCCL timeouts within a minute. Best next step?", "שנים-עשר nodes על אותו leaf switch מדווחים על timeouts של NCCL בתוך דקה. מה הצעד הבא הנכון?",
        [["Drain all twelve and send them to repair", "לרוקן את כל ה-12 ולשלוח אותם לתיקון"], ["Investigate the shared switch and fabric first", "לבדוק קודם את ה-switch המשותף ואת ה-fabric"], ["Restart the jobs immediately on the same nodes", "להפעיל מחדש את העבודות מיד על אותם nodes"], ["Increase the NCCL timeout", "להגדיל את ה-timeout של NCCL"]], 1,
        "A correlated failure points to the shared component, not twelve bad nodes.", "תקלה מתואמת מצביעה על הרכיב המשותף, לא על 12 nodes תקולים.")
    ],
    related: ["ai-gpu-fleet-operations", "ai-why-infiniband", "ai-neoclouds", "ai-gpu-clusters", "k8s-kueue-gpu-sharing", "rel-incident-management"]
  });

  INFRA.glossary.push({ term: "Goodput", track: "ai", lesson: "ai-cloud-sre-failures", aliases: ["training goodput"],
    def: t("The share of paid GPU time that became useful training progress, after subtracting failures, lost work since the last checkpoint, restarts and stalls.",
      "החלק מזמן ה-GPU ששולם עליו שהפך להתקדמות מועילה באימון, אחרי שמורידים תקלות, עבודה שאבדה מאז ה-checkpoint האחרון, הפעלות מחדש ותקיעות.") });

  const b = t;
  INFRA.visuals["ai-cloud-sre-failures"] = (INFRA.visuals["ai-cloud-sre-failures"] || []).concat([{
    kind: "line", after: 1,
    t: b("GPU-hours lost per failure vs checkpoint interval", "שעות GPU שאובדות בכל תקלה, לפי המרווח בין checkpoints"),
    intro: b("Lost work = (half the interval + recovery time) × GPUs. Change the job size and how long recovery takes.", "עבודה שאובדת = (חצי מהמרווח + זמן ההתאוששות) כפול מספר ה-GPUs. שנה את גודל העבודה ואת זמן ההתאוששות."),
    params: [
      { id: "g", label: b("GPUs in the job", "GPUs בעבודה"), min: 64, max: 2048, step: 64, val: 1024 },
      { id: "r", label: b("Recovery time (min)", "זמן התאוששות (דקות)"), min: 2, max: 60, step: 2, val: 10 }
    ],
    x: { label: b("Checkpoint interval (min)", "מרווח בין checkpoints (דקות)"), min: 5, max: 180, ticks: [5, 30, 60, 90, 120, 180], fmt: (x) => String(Math.round(x)) },
    y: { label: b("GPU-hours lost per failure", "שעות GPU שאובדות בכל תקלה"), min: 0, max: 5000, ticks: [0, 1000, 2000, 3000, 4000, 5000], fmt: (y) => String(Math.round(y)) },
    series: [
      { n: b("Lost work + recovery", "עבודה שאבדה ועוד התאוששות"), f: (x, p) => (x / 2 + p.r) / 60 * p.g },
      { n: b("Recovery alone", "רק ההתאוששות"), f: (x, p) => p.r / 60 * p.g }
    ],
    table: [5, 15, 30, 60, 120],
    note: b("Averages over a failure landing at a random time. Checkpointing itself also costs time, which is why fast asynchronous checkpoints matter.", "ממוצעים לתקלה שקורית בזמן אקראי. גם השמירה עצמה עולה זמן, ולכן checkpoints אסינכרוניים ומהירים חשובים.")
  }]);

})();
