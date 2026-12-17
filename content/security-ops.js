window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };

/* Security & SecOps track: EDR, SOC, detection engineering, vulnerability management,
   plus NOC vs SOC vs SRE (reliability track). */
(function () {
  const T = (en, he) => ({ en, he });

  // ------------------------------------------------------------------ 1. EDR in depth
  INFRA.lessons.push({
    id: "sec-edr-deep",
    track: "security",
    order: 1,
    icon: "🛡️",
    level: 2,
    minutes: 16,
    title: T("EDR in depth: what an endpoint agent really does", "EDR לעומק: מה סוכן ה-endpoint באמת עושה"),
    tldr: T(
      "An EDR agent hooks into the OS (kernel callbacks, minifilters and ETW on Windows; eBPF, fanotify and audit on Linux; Endpoint Security on macOS), streams process, file, network and login telemetry to a cloud backend that runs detections, and can block, kill, quarantine or isolate a host. It runs with the highest privilege on every machine, so its own updates, content included, need the same staged rollout as code: July 19, 2024 proved it.",
      "סוכן EDR מתחבר למערכת ההפעלה (kernel callbacks, minifilters ו-ETW ב-Windows; eBPF, fanotify ו-audit ב-Linux; Endpoint Security ב-macOS), שולח telemetry של תהליכים, קבצים, רשת וכניסות ל-backend בענן שמריץ detections, ויכול לחסום, להרוג תהליך, להעביר קובץ להסגר או לבודד מכונה. הוא רץ עם ההרשאה הכי גבוהה על כל מכונה, ולכן כל עדכון שלו, כולל עדכוני תוכן, צריך staged rollout בדיוק כמו קוד. ה-19 ביולי 2024 הוכיח את זה."
    ),
    analogy: T(
      "Old antivirus is a bouncer with a list of banned faces: if you're not on the list, you walk in. EDR is the building's CCTV system plus a security control room: cameras in every corridor (sensors) record who opened which door and when, the recordings stream to a control room (cloud analytics) where analysts and software look for suspicious patterns, and the control room can lock a floor remotely (host isolation). The catch: the cameras are wired into the building's electrical panel. Install one faulty camera firmware in every building at once and you black out the whole city.",
      "אנטי-וירוס קלאסי הוא סלקטור עם רשימה של פרצופים אסורים: אם אתה לא ברשימה, אתה נכנס. EDR הוא מערך מצלמות האבטחה של הבניין יחד עם חדר בקרה: מצלמות בכל מסדרון (sensors) מתעדות מי פתח איזו דלת ומתי, ההקלטות זורמות לחדר הבקרה (analytics בענן) שבו אנשים ותוכנה מחפשים דפוסים חשודים, וחדר הבקרה יכול לנעול קומה מרחוק (בידוד מכונה). הבעיה: המצלמות מחוברות ללוח החשמל של הבניין. תתקין firmware פגום במצלמות של כל הבניינים בבת אחת, ותחשיך עיר שלמה."
    ),
    sections: [
      {
        h: T("Sensors: where the agent plugs into each OS", "Sensors: איפה הסוכן מתחבר לכל מערכת הפעלה"),
        body: T(
          `<p>An EDR is only as good as what it can see. Every vendor uses the same small set of OS hooks:</p>
<table>
<tr><th>OS</th><th>Hook</th><th>What it sees / can do</th></tr>
<tr><td>Windows</td><td>Kernel callbacks: <code>PsSetCreateProcessNotifyRoutineEx</code>, <code>PsSetLoadImageNotifyRoutine</code>, <code>ObRegisterCallbacks</code>, <code>CmRegisterCallbackEx</code></td><td>every process start (can deny it), DLL/driver load, handle opens to <code>lsass.exe</code> (credential theft), registry writes</td></tr>
<tr><td>Windows</td><td>File system minifilter (Filter Manager, has an "altitude")</td><td>file create/write/rename; blocks ransomware-style mass encryption</td></tr>
<tr><td>Windows</td><td>ETW, including the Threat-Intelligence provider; AMSI for scripts</td><td>memory allocation tricks, injected code, de-obfuscated PowerShell</td></tr>
<tr><td>Windows</td><td>WFP (Windows Filtering Platform) callout</td><td>network connections per process; host isolation</td></tr>
<tr><td>Linux</td><td>eBPF on tracepoints, kprobes and LSM hooks</td><td>exec, file, network, privilege changes, with no kernel module</td></tr>
<tr><td>Linux</td><td>fanotify (with permission events), auditd / audit netlink</td><td>file open/exec with allow/deny; syscall audit trail</td></tr>
<tr><td>macOS</td><td>Endpoint Security framework (system extension), Network Extension</td><td>AUTH events (allow/deny exec, open) and NOTIFY events; kexts are deprecated</td></tr>
</table>
<p>Two families: <strong>kernel-mode drivers</strong> (Windows, legacy Linux modules) are powerful and fast but a bug there crashes the whole machine. <strong>User-space sensors on top of an OS-provided API</strong> (eBPF with the in-kernel verifier, macOS Endpoint Security) are safer: a crash kills the agent, not the host.</p>
<blockquote>💡 Real world: see the eBPF lessons for why the verifier matters: an eBPF program that would read out of bounds is rejected at load time instead of panicking the kernel at 3 AM.</blockquote>`,
          `<p>EDR טוב בדיוק כמו מה שהוא מסוגל לראות. כל היצרנים משתמשים באותה קבוצה קטנה של hooks במערכת ההפעלה:</p>
<table>
<tr><th>מערכת</th><th>Hook</th><th>מה הוא רואה / יכול לעשות</th></tr>
<tr><td>Windows</td><td>Kernel callbacks: <code>PsSetCreateProcessNotifyRoutineEx</code>, <code>PsSetLoadImageNotifyRoutine</code>, <code>ObRegisterCallbacks</code>, <code>CmRegisterCallbackEx</code></td><td>כל הפעלת תהליך (ויכול לחסום אותה), טעינת DLL או driver, פתיחת handle ל-<code>lsass.exe</code> (גניבת credentials), כתיבות ל-registry</td></tr>
<tr><td>Windows</td><td>Minifilter של מערכת הקבצים (Filter Manager, עם "altitude")</td><td>יצירה, כתיבה ושינוי שם של קבצים; חוסם הצפנה המונית בסגנון ransomware</td></tr>
<tr><td>Windows</td><td>ETW, כולל ה-provider של Threat-Intelligence; AMSI לסקריפטים</td><td>טריקים בהקצאת זיכרון, קוד מוזרק, PowerShell אחרי פענוח</td></tr>
<tr><td>Windows</td><td>WFP (Windows Filtering Platform) callout</td><td>חיבורי רשת לפי תהליך; בידוד מכונה</td></tr>
<tr><td>Linux</td><td>eBPF על tracepoints, kprobes ו-LSM hooks</td><td>exec, קבצים, רשת ושינויי הרשאות, בלי kernel module</td></tr>
<tr><td>Linux</td><td>fanotify (עם permission events), auditd / audit netlink</td><td>פתיחה והרצה של קבצים עם אישור או חסימה; תיעוד של syscalls</td></tr>
<tr><td>macOS</td><td>Endpoint Security framework (system extension), Network Extension</td><td>אירועי AUTH (אישור או חסימה של exec ו-open) ואירועי NOTIFY; kexts יצאו משימוש</td></tr>
</table>
<p>יש שתי משפחות. <strong>Drivers במצב kernel</strong> (Windows, ומודולים ישנים ב-Linux) חזקים ומהירים, אבל באג שם מפיל את כל המכונה. <strong>Sensors ב-user space מעל API שמערכת ההפעלה נותנת</strong> (eBPF עם ה-verifier שבתוך ה-kernel, Endpoint Security ב-macOS) בטוחים יותר: קריסה הורגת את הסוכן, לא את המכונה.</p>
<blockquote>💡 מהשטח: בשיעורי ה-eBPF תראה למה ה-verifier כל כך חשוב: תוכנית eBPF שהייתה קוראת מחוץ לגבולות נדחית כבר בטעינה, במקום להפיל את ה-kernel בשלוש בלילה.</blockquote>`
        )
      },
      {
        h: T("The pipeline: telemetry, cloud analytics, detection, response", "ה-pipeline: telemetry, analytics בענן, detection ותגובה"),
        body: T(
          `<p>The sensor is the small part. The product is the loop around it:</p>
<ol>
<li><strong>Collect</strong>: every process start with its parent, command line, user, hash and signer; file writes; DNS and network connections; logons. A busy server easily produces tens of thousands of events per hour; agents filter and compress before sending.</li>
<li><strong>Local prevention</strong>: on-host ML models, signatures and behavior rules decide in milliseconds, before the cloud sees anything ("block <code>winword.exe</code> spawning <code>powershell.exe -enc</code>").</li>
<li><strong>Cloud analytics</strong>: the backend joins events across hosts and time (the same hash on 40 machines, a login from a new country followed by a new service install) and raises an <strong>alert</strong> with a process tree.</li>
<li><strong>Response</strong>: kill a process, quarantine a file, roll back changes (some vendors), collect a forensic package, open a remote shell (Live Response / RTR), or <strong>network-isolate</strong> the host: all traffic is dropped except the channel to the EDR cloud, so analysts can still investigate.</li>
</ol>
<table>
<tr><th>Term</th><th>Meaning</th></tr>
<tr><td>AV / EPP</td><td>prevent known-bad on the endpoint: signatures, reputation, ML on files</td></tr>
<tr><td>EDR</td><td>record behavior, detect, investigate, respond on endpoints</td></tr>
<tr><td>XDR</td><td>EDR plus other sources from the same vendor (email, identity, cloud, network) correlated in one console</td></tr>
<tr><td>MDR</td><td>a service: an outside team watches your EDR/XDR 24/7 and responds for you</td></tr>
</table>
<blockquote>⚠️ Production tip: isolation is the most useful button and the most dangerous one on servers. Isolating a domain controller or a database primary is an outage. Agree in advance, per asset class, who may isolate what (see the SOC lesson).</blockquote>`,
          `<p>ה-sensor הוא החלק הקטן. המוצר הוא הלולאה שמסביבו:</p>
<ol>
<li><strong>איסוף</strong>: כל הפעלת תהליך עם ה-parent, ה-command line, המשתמש, ה-hash והחותם; כתיבות לקבצים; DNS וחיבורי רשת; כניסות משתמשים. שרת עמוס מייצר בקלות עשרות אלפי אירועים בשעה, והסוכנים מסננים ודוחסים לפני השליחה.</li>
<li><strong>מניעה מקומית</strong>: מודלי ML, חתימות וחוקי התנהגות על המכונה עצמה מחליטים תוך מילישניות, עוד לפני שהענן רואה משהו (למשל לחסום <code>winword.exe</code> שמפעיל <code>powershell.exe -enc</code>).</li>
<li><strong>Analytics בענן</strong>: ה-backend מחבר אירועים בין מכונות ולאורך זמן (אותו hash על 40 מכונות, כניסה ממדינה חדשה ואחריה התקנת service חדש) ומעלה <strong>alert</strong> עם עץ תהליכים.</li>
<li><strong>תגובה</strong>: להרוג תהליך, להעביר קובץ להסגר, לגלגל אחורה שינויים (אצל חלק מהיצרנים), לאסוף חבילה פורנזית, לפתוח shell מרוחק (Live Response או RTR), או <strong>לבודד את המכונה מהרשת</strong>: כל התעבורה נחסמת חוץ מהערוץ לענן של ה-EDR, כך שאנליסטים עדיין יכולים לחקור.</li>
</ol>
<table>
<tr><th>מונח</th><th>משמעות</th></tr>
<tr><td>AV / EPP</td><td>מניעה של קוד זדוני מוכר על ה-endpoint: חתימות, מוניטין, ML על קבצים</td></tr>
<tr><td>EDR</td><td>תיעוד התנהגות, זיהוי, חקירה ותגובה על endpoints</td></tr>
<tr><td>XDR</td><td>EDR ועוד מקורות של אותו יצרן (מייל, זהות, ענן, רשת) עם קורלציה בקונסולה אחת</td></tr>
<tr><td>MDR</td><td>שירות: צוות חיצוני מנטר את ה-EDR או ה-XDR שלך 24/7 ומגיב בשבילך</td></tr>
</table>
<blockquote>⚠️ טיפ לפרודקשן: בידוד הוא הכפתור הכי שימושי והכי מסוכן על שרתים. בידוד של domain controller או של primary של DB הוא תקלה לכל דבר. סכם מראש, לכל סוג נכס, מי מורשה לבודד מה (ראה את השיעור על ה-SOC).</blockquote>`
        )
      },
      {
        h: T("Servers, containers and Kubernetes nodes", "שרתים, קונטיינרים ו-nodes של Kubernetes"),
        body: T(
          `<p>Laptops get EDR by default. Servers and clusters are where teams cut corners, and where attackers live longest.</p>
<ul>
<li><strong>VMs</strong>: the same agent as laptops, usually installed by the golden image or a cloud extension (Defender for Servers, the CrowdStrike Falcon sensor, SentinelOne agent). Prevention policies are tuned less aggressively for servers.</li>
<li><strong>Kubernetes nodes</strong>: one agent per node as a <strong>DaemonSet</strong> (or on the host). It must understand containers: a process event is useful only with the Pod, namespace, image and container ID attached. Commercial examples: Defender for Containers sensor, Falcon container/node sensor, SentinelOne for Kubernetes.</li>
<li><strong>Open-source runtime detection</strong>: <strong>Falco</strong> (CNCF graduated) reads syscalls through eBPF and matches YAML rules; <strong>Tetragon</strong> (Cilium) uses eBPF with in-kernel filtering and can even kill a process synchronously. They detect; they don't give you a managed backend, a SOC console or a 24/7 team.</li>
<li><strong>Serverless / Fargate</strong>: no host for you to install on; vendors offer sidecars or rely on the cloud provider's threat detection (GuardDuty runtime monitoring, Defender for Containers).</li>
</ul>
<pre># Falco rule: interactive shell inside a container
- rule: Shell in container
  desc: A shell was spawned inside a container
  condition: &gt;
    spawned_process and container
    and proc.name in (bash, sh, zsh, ash)
    and proc.tty != 0
  output: &gt;
    Shell in container (user=%user.name pod=%k8s.pod.name
    ns=%k8s.ns.name image=%container.image.repository cmd=%proc.cmdline)
  priority: WARNING
  tags: [container, shell, mitre_execution]</pre>
<blockquote>💡 Real world: on immutable container workloads, "a shell started in a production Pod" or "a binary that was not in the image ran" are among the highest-signal detections you can have. Containers are supposed to be boring.</blockquote>`,
          `<p>לפטופים מקבלים EDR כברירת מחדל. בשרתים וב-clusters צוותים חוסכים, ושם תוקפים מסתובבים הכי הרבה זמן.</p>
<ul>
<li><strong>VMs</strong>: אותו סוכן כמו בלפטופים, בדרך כלל מותקן דרך ה-golden image או extension של הענן (Defender for Servers, ה-sensor של CrowdStrike Falcon, הסוכן של SentinelOne). את מדיניות המניעה מכווננים בשרתים פחות אגרסיבית.</li>
<li><strong>Nodes של Kubernetes</strong>: סוכן אחד לכל node בתור <strong>DaemonSet</strong> (או ישירות על ה-host). הוא חייב להבין קונטיינרים: אירוע תהליך שווה משהו רק כשמוצמדים אליו ה-Pod, ה-namespace, ה-image וה-container ID. דוגמאות מסחריות: ה-sensor של Defender for Containers, ה-sensor של Falcon ל-nodes ולקונטיינרים, SentinelOne ל-Kubernetes.</li>
<li><strong>Runtime detection בקוד פתוח</strong>: <strong>Falco</strong> (פרויקט graduated ב-CNCF) קורא syscalls דרך eBPF ומתאים אותם לחוקי YAML; <strong>Tetragon</strong> (של Cilium) משתמש ב-eBPF עם סינון בתוך ה-kernel ויכול אפילו להרוג תהליך באופן סינכרוני. הם מזהים, אבל לא נותנים לך backend מנוהל, קונסולת SOC או צוות 24/7.</li>
<li><strong>Serverless / Fargate</strong>: אין לך host להתקין עליו; היצרנים מציעים sidecars, או שנשענים על ה-threat detection של ספק הענן (GuardDuty runtime monitoring, Defender for Containers) במקום סוכן על ה-host.</li>
</ul>
<pre># Falco rule: interactive shell inside a container
- rule: Shell in container
  desc: A shell was spawned inside a container
  condition: &gt;
    spawned_process and container
    and proc.name in (bash, sh, zsh, ash)
    and proc.tty != 0
  output: &gt;
    Shell in container (user=%user.name pod=%k8s.pod.name
    ns=%k8s.ns.name image=%container.image.repository cmd=%proc.cmdline)
  priority: WARNING
  tags: [container, shell, mitre_execution]</pre>
<blockquote>💡 מהשטח: בעומסי עבודה של קונטיינרים immutable, "shell נפתח בתוך Pod של פרודקשן" או "רץ binary שלא היה ב-image" הם מה-detections עם הסיגנל הכי גבוה שיש. קונטיינרים אמורים להיות משעממים.</blockquote>`
        )
      },
      {
        h: T("Performance and exclusions done right", "ביצועים ו-exclusions בצורה נכונה"),
        body: T(
          `<p>A file-scanning sensor sits in the I/O path. On a database, build server or log shipper, that can mean real latency: every <code>open()</code> waits for a verdict. The fix is <strong>narrow, documented exclusions</strong>, not turning the agent off.</p>
<table>
<tr><th>Do</th><th>Don't</th></tr>
<tr><td>Exclude a specific data path from <em>on-access file scanning</em>: <code>/var/lib/postgresql/16/main</code>, <code>*.mdf</code> in the SQL data folder</td><td>Exclude <code>/</code>, <code>/tmp</code>, <code>C:\\Users</code> or <code>*.exe</code></td></tr>
<tr><td>Exclude by full path of a trusted signed process, for scanning only</td><td>Exclude a process name (<code>python</code>) that an attacker can copy</td></tr>
<tr><td>Keep behavior monitoring (EDR telemetry) on, even where AV scanning is excluded</td><td>Use one global "exclude everything noisy" policy for all servers</td></tr>
<tr><td>Keep exclusions in Git, reviewed, with an owner and an expiry date</td><td>Add them by hand in the console during an incident and forget them</td></tr>
</table>
<pre># Microsoft Defender for Endpoint on Linux
mdatp health --field real_time_protection_enabled
mdatp exclusion folder add --path /var/lib/postgresql/16/main/
mdatp exclusion list
# see which processes cause the most scans before you exclude anything
mdatp diagnostic real-time-protection-statistics --output json | head -40</pre>
<blockquote>⚠️ Production tip: attackers read the vendor docs too. Malware that drops itself into a common exclusion folder (a build cache, a backup directory) runs unscanned. Measure first, exclude the minimum, and alert on new executables written into excluded paths.</blockquote>`,
          `<p>Sensor שסורק קבצים יושב בתוך מסלול ה-I/O. על DB, שרת build או log shipper זה יכול להיות latency אמיתי: כל <code>open()</code> מחכה להחלטה. הפתרון הוא <strong>exclusions צרים ומתועדים</strong>, לא לכבות את הסוכן.</p>
<table>
<tr><th>כן</th><th>לא</th></tr>
<tr><td>להחריג נתיב data ספציפי מ<em>סריקת קבצים בזמן גישה</em>: <code>/var/lib/postgresql/16/main</code>, קבצי <code>*.mdf</code> בתיקיית ה-data של SQL</td><td>להחריג את <code>/</code>, את <code>/tmp</code>, את <code>C:\\Users</code> או את <code>*.exe</code></td></tr>
<tr><td>להחריג לפי נתיב מלא של תהליך חתום ומהימן, לסריקה בלבד</td><td>להחריג לפי שם תהליך (<code>python</code>) שתוקף יכול להעתיק</td></tr>
<tr><td>להשאיר את ניטור ההתנהגות (ה-telemetry של ה-EDR) פעיל גם כשסריקת ה-AV מוחרגת</td><td>להשתמש במדיניות גלובלית אחת של "תחריג כל מה שרועש" לכל השרתים</td></tr>
<tr><td>לשמור את ה-exclusions ב-Git, עם review, בעלים ותאריך תפוגה</td><td>להוסיף אותם ידנית בקונסולה באמצע תקלה ולשכוח מהם</td></tr>
</table>
<pre># Microsoft Defender for Endpoint on Linux
mdatp health --field real_time_protection_enabled
mdatp exclusion folder add --path /var/lib/postgresql/16/main/
mdatp exclusion list
# see which processes cause the most scans before you exclude anything
mdatp diagnostic real-time-protection-statistics --output json | head -40</pre>
<blockquote>⚠️ טיפ לפרודקשן: גם תוקפים קוראים את התיעוד של היצרן. Malware שמניח את עצמו בתיקייה מוחרגת נפוצה (cache של build, תיקיית גיבוי) רץ בלי סריקה. קודם מודדים, מחריגים את המינימום, ומתריעים על כל קובץ הרצה חדש שנכתב לנתיב מוחרג.</blockquote>`
        )
      },
      {
        h: T("July 19, 2024: a content update that crashed ~8.5 million hosts", "19 ביולי 2024: עדכון תוכן שהפיל כ-8.5 מיליון מכונות"),
        body: T(
          `<p>At 04:09 UTC CrowdStrike shipped a <strong>Rapid Response Content</strong> update, Channel File 291, to Falcon sensors on Windows. It was not new code: it was data (detection templates) read by the existing kernel driver. The new template defined 21 input fields while the sensor code supplied 20; the content validator passed it, and the driver did an <strong>out-of-bounds memory read</strong> in kernel mode. Result: BSOD, and because the driver loads at boot, a boot loop. The file was reverted at 05:27 UTC, 78 minutes later, but machines that had already crashed could not boot far enough to receive the fix. Microsoft estimated ~8.5 million Windows devices were affected; macOS and Linux hosts were not.</p>
<p>Recovery was manual, per machine: boot into Safe Mode or WinRE, delete <code>C-00000291*.sys</code> under <code>%WINDIR%\\System32\\drivers\\CrowdStrike</code>, reboot. With BitLocker that first needed the recovery key, which many companies stored... on servers that were also down. In the cloud, the trick was to detach the OS disk, attach it to a healthy rescue VM, delete the file, and reattach.</p>
<p><strong>Lessons for any team that runs agents, config or policy at fleet scale</strong> (see the lesson on safe config changes):</p>
<ul>
<li><strong>Content and config are code.</strong> Same canary rings, same bake time, same automatic halt on crash signals. CrowdStrike afterwards added staged rings for content and gave customers control over when content arrives.</li>
<li><strong>Parsers must reject bad input, not crash on it</strong>, especially in the kernel.</li>
<li><strong>Prefer user-space sensors where possible.</strong> Microsoft has since been working on letting security vendors run more of their logic outside the Windows kernel; on Linux, eBPF already gives you a verifier.</li>
<li><strong>Your own blast radius</strong>: use the vendor's update-policy controls to put a small "canary" group of servers on N, and critical tiers on N-1.</li>
<li><strong>Recovery prerequisites</strong>: BitLocker keys reachable when everything is down, documented rescue-VM procedure, out-of-band console access.</li>
</ul>`,
          `<p>ב-04:09 UTC שחררה CrowdStrike עדכון <strong>Rapid Response Content</strong>, ה-Channel File 291, ל-sensors של Falcon ב-Windows. זה לא היה קוד חדש: זה היה data (תבניות detection) שה-driver הקיים ב-kernel קורא. התבנית החדשה הגדירה 21 שדות קלט, בזמן שקוד ה-sensor סיפק 20. ה-content validator אישר אותה, וה-driver ביצע <strong>קריאת זיכרון מחוץ לגבולות</strong> במצב kernel. התוצאה: מסך כחול, ומכיוון שה-driver נטען בזמן ה-boot, גם לולאת אתחול. הקובץ הוחלף ב-05:27 UTC, 78 דקות אחר כך, אבל מכונות שכבר קרסו לא עלו מספיק כדי לקבל את התיקון. לפי הערכת Microsoft נפגעו כ-8.5 מיליון מכשירי Windows; מכונות macOS ו-Linux לא נפגעו.</p>
<p>ההתאוששות הייתה ידנית, מכונה אחרי מכונה: לעלות ל-Safe Mode או ל-WinRE, למחוק את <code>C-00000291*.sys</code> מתוך <code>%WINDIR%\\System32\\drivers\\CrowdStrike</code>, ולאתחל. עם BitLocker היה צריך קודם את מפתח השחזור, שהרבה חברות שמרו... על שרתים שגם הם היו למטה. בענן הטריק היה לנתק את דיסק מערכת ההפעלה, לחבר אותו ל-VM תקין לחילוץ, למחוק את הקובץ ולחבר אותו חזרה.</p>
<p><strong>לקחים לכל צוות שמפעיל סוכנים, קונפיגורציה או policy בקנה מידה של צי</strong> (ראה את השיעור על שינויי קונפיגורציה בטוחים):</p>
<ul>
<li><strong>תוכן וקונפיגורציה הם קוד.</strong> אותן טבעות canary, אותו זמן המתנה, אותה עצירה אוטומטית כשמופיעים סימני קריסה. אחרי האירוע CrowdStrike הוסיפה טבעות הדרגתיות גם לתוכן ונתנה ללקוחות שליטה מתי התוכן מגיע.</li>
<li><strong>Parser חייב לדחות קלט פגום, לא לקרוס עליו</strong>, ובטח שלא ב-kernel.</li>
<li><strong>עדיף sensors ב-user space כשאפשר.</strong> מאז Microsoft עובדת על כך שיצרני אבטחה יוכלו להריץ יותר מהלוגיקה שלהם מחוץ ל-kernel של Windows; ב-Linux ה-eBPF כבר נותן לך verifier.</li>
<li><strong>ה-blast radius שלך</strong>: השתמש בבקרות מדיניות העדכון של היצרן כדי לשים קבוצת שרתים קטנה כ-canary על N, ואת השכבות הקריטיות על N-1.</li>
<li><strong>תנאים מוקדמים להתאוששות</strong>: מפתחות BitLocker נגישים גם כשהכול למטה, נוהל מתועד ל-VM חילוץ, גישת console מחוץ לרשת הרגילה.</li>
</ul>`
        )
      }
    ],
    diagram: `   endpoint (laptop / VM / k8s node)                     vendor cloud
 ┌──────────────────────────────────────┐        ┌──────────────────────────┐
 │ kernel: callbacks, minifilter, WFP   │        │ ingest -> enrich ->      │
 │   or eBPF / fanotify / ES framework  │ events │ detections (ML + rules)  │
 │        │                             │ ─────▶ │ -> alert + process tree  │
 │ agent (user space): local ML, rules, │        │                          │
 │   block / kill / quarantine          │ ◀───── │ response: isolate, kill, │
 │                                      │ action │ RTR shell, content/config│
 └──────────────────────────────────────┘        └──────────────────────────┘
          ▲ content updates must ship in rings: canary -> early -> broad`,
    handsOn: [
      { cmd: "fltmc filters", what: T("Windows (admin shell): list file system minifilters with their altitude. Your AV/EDR driver appears here next to Microsoft's own filters.", "Windows (shell של admin): מציג את ה-minifilters של מערכת הקבצים עם ה-altitude שלהם. ה-driver של ה-AV או ה-EDR שלך יופיע כאן ליד ה-filters של Microsoft.") },
      { cmd: "sudo bpftool prog list | head -30 && cat /sys/kernel/security/lsm", what: T("Linux: see which eBPF programs are loaded (an eBPF-based sensor shows up here) and which LSMs are active (look for 'bpf').", "Linux: מראה אילו תוכניות eBPF טעונות (sensor שמבוסס eBPF יופיע כאן) ואילו LSMs פעילים (חפש את 'bpf').") },
      { cmd: "helm repo add falcosecurity https://falcosecurity.github.io/charts && helm install falco falcosecurity/falco -n falco --create-namespace", what: T("Install Falco as a DaemonSet on a test cluster, then run kubectl exec -it some-pod -- sh and watch kubectl logs -n falco -l app.kubernetes.io/name=falco for the shell alert.", "מתקין את Falco בתור DaemonSet על cluster לבדיקות. אחר כך הרץ kubectl exec -it some-pod -- sh ותראה את ההתראה על ה-shell ב-kubectl logs -n falco -l app.kubernetes.io/name=falco.") },
      { cmd: "mdatp health && mdatp exclusion list", what: T("On a Linux host with Defender for Endpoint: check agent health, real-time protection and the exclusions currently in effect.", "על host של Linux עם Defender for Endpoint מותקן: בודק את בריאות הסוכן, את ההגנה בזמן אמת ואת ה-exclusions שבתוקף כרגע.") }
    ],
    mnemonic: T(
      "See, Send, Spot, Stop: sensors see, telemetry is sent, the cloud spots, the agent stops. And the agent's own updates go canary first.",
      "רואה, שולח, מזהה, עוצר: ה-sensors רואים, ה-telemetry נשלח, הענן מזהה, הסוכן עוצר. והעדכונים של הסוכן עצמו עוברים קודם ב-canary."
    ),
    pitfalls: [
      T("Treating vendor content/signature updates as 'not a change'. They run in the kernel on every host; put servers into update rings (canary on N, critical tiers on N-1) where the product allows it.", "להתייחס לעדכוני תוכן או חתימות של היצרן כאילו הם 'לא שינוי'. הם רצים ב-kernel על כל מכונה; שים את השרתים בטבעות עדכון (canary על N, שכבות קריטיות על N-1) איפה שהמוצר מאפשר."),
      T("Broad exclusions added to fix performance (whole /tmp, a process name). They become the attacker's favorite hiding place; exclude narrowly, from scanning only, with an owner and expiry.", "Exclusions רחבים שנוספו כדי לפתור בעיית ביצועים (כל ה-/tmp, שם של תהליך). הם הופכים למחבוא האהוב על תוקפים; החרג בצמצום, מסריקה בלבד, עם בעלים ותאריך תפוגה."),
      T("EDR on laptops but not on servers, CI runners and Kubernetes nodes. Attackers go where nobody is watching, and the build server holds the signing keys.", "EDR על הלפטופים אבל לא על השרתים, על ה-CI runners ועל ה-nodes של Kubernetes. תוקפים הולכים לאן שאף אחד לא מסתכל, ובשרת ה-build נמצאים מפתחות החתימה."),
      T("Storing BitLocker recovery keys only in systems that depend on the same Windows fleet. On July 19, 2024 many teams could not reach the keys they needed to recover.", "לשמור את מפתחות השחזור של BitLocker רק במערכות שתלויות באותו צי Windows. ב-19 ביולי 2024 הרבה צוותים לא הצליחו להגיע למפתחות שהיו צריכים כדי להתאושש.")
    ],
    interview: [
      {
        q: T("What is the difference between AV, EDR, XDR and MDR?", "מה ההבדל בין AV, EDR, XDR ו-MDR?"),
        a: T("AV/EPP prevents known-bad files on the endpoint. EDR records endpoint behavior (process, file, network, logon) and lets you detect, investigate and respond (kill, quarantine, isolate). XDR extends that correlation to other sources such as email, identity and cloud, usually from one vendor. MDR is not a technology but a service: an external team operates the EDR/XDR 24/7 and responds.", "AV/EPP מונע קבצים זדוניים מוכרים על ה-endpoint. EDR מתעד התנהגות על ה-endpoint (תהליכים, קבצים, רשת, כניסות) ומאפשר לזהות, לחקור ולהגיב (להרוג תהליך, להסגיר קובץ, לבודד מכונה). XDR מרחיב את הקורלציה למקורות נוספים כמו מייל, זהות וענן, בדרך כלל מאותו יצרן. MDR הוא לא טכנולוגיה אלא שירות: צוות חיצוני מפעיל את ה-EDR או ה-XDR מסביב לשעון ומגיב.")
      },
      {
        q: T("Why did a 'content update' take down millions of machines in July 2024, and what would you change in your own fleet?", "למה 'עדכון תוכן' הפיל מיליוני מכונות ביולי 2024, ומה היית משנה בצי שלך?"),
        a: T("The data file was parsed by a kernel driver that read out of bounds on a malformed template; kernel faults crash the OS, and the driver loads at boot, so hosts boot-looped. The content was pushed to everyone at once with validation that missed the mismatch. In my fleet: use update rings for agent versions and content where the vendor allows, keep critical tiers on N-1, prefer user-space/eBPF sensors, keep BitLocker keys and break-glass access outside the affected fleet, and rehearse rescue-VM recovery in the cloud.", "קובץ ה-data נקרא על ידי driver ב-kernel שביצע קריאה מחוץ לגבולות על תבנית פגומה. תקלה ב-kernel מפילה את מערכת ההפעלה, וה-driver נטען בזמן ה-boot, אז המכונות נכנסו ללולאת אתחול. התוכן נשלח לכולם בבת אחת, עם בדיקה שפספסה את אי ההתאמה. בצי שלי: טבעות עדכון לגרסאות הסוכן ולתוכן איפה שהיצרן מאפשר, שכבות קריטיות על N-1, העדפה של sensors ב-user space או ב-eBPF, מפתחות BitLocker וגישת break-glass מחוץ לצי שנפגע, ותרגול של התאוששות עם VM חילוץ בענן.")
      }
    ],
    quiz: [
      {
        q: T("Which Linux mechanism lets an EDR observe exec, file and network events without loading a kernel module, with a verifier that rejects unsafe programs?", "איזה מנגנון ב-Linux מאפשר ל-EDR לראות אירועי exec, קבצים ורשת בלי לטעון kernel module, עם verifier שדוחה תוכניות לא בטוחות?"),
        options: [T("eBPF", "eBPF"), T("cron", "cron"), T("iptables", "iptables"), T("systemd-journald", "systemd-journald")],
        answer: 0,
        explain: T("eBPF programs attach to tracepoints, kprobes and LSM hooks; the in-kernel verifier checks them at load time, so a bug fails to load instead of crashing the kernel.", "תוכניות eBPF מתחברות ל-tracepoints, kprobes ו-LSM hooks; ה-verifier שבתוך ה-kernel בודק אותן בטעינה, כך שבאג פשוט לא נטען במקום להפיל את ה-kernel.")
      },
      {
        q: T("A suspected compromised host must stop talking to the network, but analysts still need to investigate it. What do you do?", "מכונה שחשודה כפרוצה צריכה להפסיק לתקשר עם הרשת, אבל האנליסטים עדיין צריכים לחקור אותה. מה עושים?"),
        options: [T("Power it off immediately", "מכבים אותה מיד"), T("Delete it and restore from backup", "מוחקים אותה ומשחזרים מגיבוי"), T("Use EDR network isolation: all traffic is blocked except the channel to the EDR cloud", "משתמשים בבידוד רשת של ה-EDR: כל התעבורה נחסמת חוץ מהערוץ לענן של ה-EDR"), T("Add an antivirus exclusion", "מוסיפים exclusion ל-antivirus")],
        answer: 2,
        explain: T("Isolation contains the host while keeping the agent connected for Live Response and forensics. Powering off destroys memory evidence; on servers, agree in advance who may isolate which tier.", "בידוד מכיל את המכונה ומשאיר את הסוכן מחובר ל-Live Response ולפורנזיקה. כיבוי הורס ראיות שבזיכרון. בשרתים, סכם מראש מי מורשה לבודד איזו שכבה.")
      },
      {
        q: T("What was the root cause class of the July 19, 2024 Falcon incident?", "מה היה סוג שורש הבעיה באירוע של Falcon ב-19 ביולי 2024?"),
        options: [T("A cyberattack on the vendor", "מתקפת סייבר על היצרן"), T("A new sensor binary with a memory leak", "binary חדש של ה-sensor עם דליפת זיכרון"), T("A Windows Update from Microsoft", "עדכון Windows של Microsoft"), T("A content (data) file, pushed to all hosts at once, triggered an out-of-bounds read in the existing kernel driver", "קובץ תוכן (data) שנשלח לכל המכונות בבת אחת גרם לקריאה מחוץ לגבולות ב-driver הקיים ב-kernel")],
        answer: 3,
        explain: T("Channel File 291 was data, not code. The template expected 21 inputs, the sensor supplied 20, validation missed it, and the kernel driver read out of bounds. Lesson: stage content and config like code.", "Channel File 291 היה data, לא קוד. התבנית ציפתה ל-21 קלטים, ה-sensor סיפק 20, הבדיקה פספסה את זה, וה-driver ב-kernel קרא מחוץ לגבולות. הלקח: לשחרר תוכן וקונפיגורציה בהדרגה כמו קוד.")
      },
      {
        q: T("A PostgreSQL server is slow because on-access scanning checks every data file read. What is the right fix?", "שרת PostgreSQL איטי כי הסריקה בזמן גישה בודקת כל קריאה של קובץ data. מה התיקון הנכון?"),
        options: [T("Uninstall the EDR agent on database servers", "להסיר את סוכן ה-EDR משרתי DB"), T("Exclude the specific data directory from file scanning, keep behavior monitoring on, and track the exclusion in Git with an owner", "להחריג את תיקיית ה-data הספציפית מסריקת קבצים, להשאיר את ניטור ההתנהגות פעיל, ולנהל את ה-exclusion ב-Git עם בעלים"), T("Exclude the process name 'postgres' from all monitoring", "להחריג את שם התהליך 'postgres' מכל ניטור"), T("Exclude the whole root filesystem", "להחריג את כל מערכת הקבצים מה-root")],
        answer: 1,
        explain: T("Narrow path exclusions from scanning fix the latency while the EDR still sees process and network behavior. Process-name and broad exclusions create blind spots attackers use.", "Exclusion צר לפי נתיב, מסריקה בלבד, פותר את ה-latency בזמן שה-EDR עדיין רואה את התנהגות התהליכים והרשת. Exclusions לפי שם תהליך או רחבים יוצרים נקודות עיוורות שתוקפים מנצלים.")
      }
    ],
    related: ["sec-ndr-network-detection", "sec-detection-platform", "ebpf-fundamentals", "ebpf-ecosystem", "container-security", "rel-safe-config-changes", "aws-detective-security"]
  });

  // ------------------------------------------------------------------ 2. SOC operations
  INFRA.lessons.push({
    id: "sec-soc-operations",
    track: "security",
    order: 2,
    icon: "🛰️",
    level: 2,
    minutes: 16,
    title: T("How a SOC actually runs: tiers, SIEM, SOAR and the metrics", "איך SOC באמת עובד: tiers, SIEM, SOAR והמדדים"),
    tldr: T(
      "A SOC is a 24/7 pipeline: log sources feed a SIEM, detections create alerts, L1 triages, L2 investigates, L3 hunts and handles incident response, and SOAR playbooks automate the boring steps. It lives or dies on false-positive rate, MTTD/MTTR and on infra teams giving it clean logs, an asset inventory and a real on-call contact.",
      "SOC הוא pipeline שעובד 24/7: מקורות לוגים מזינים SIEM, ה-detections יוצרים alerts, L1 עושה triage, L2 חוקר, L3 עושה threat hunting ו-incident response, ו-playbooks של SOAR עושים אוטומציה לצעדים המשעממים. הוא חי או מת לפי שיעור ה-false positives, לפי MTTD ו-MTTR, ולפי זה שצוותי התשתית נותנים לו לוגים נקיים, רשימת נכסים ואיש קשר on-call אמיתי."
    ),
    analogy: T(
      "A hospital emergency room. The triage nurse (L1) sees everyone who walks in and decides in two minutes: send home, or a doctor now. The ER doctor (L2) runs tests and diagnoses. Specialists (L3) take the hard cases and look for an outbreak before patients show up. The monitors on every bed are the SIEM, and the standing orders that let a nurse give oxygen without calling a doctor are SOAR playbooks. If the monitors beep for every patient all night, the staff stop listening, and that is alert fatigue.",
      "חדר מיון. האחות בטריאז' (L1) רואה כל מי שנכנס ומחליטה תוך שתי דקות: הביתה, או לרופא עכשיו. רופא המיון (L2) מזמין בדיקות ומאבחן. המומחים (L3) לוקחים את המקרים הקשים ומחפשים התפרצות עוד לפני שמגיעים חולים. המוניטורים ליד כל מיטה הם ה-SIEM, וההוראות הקבועות שמאפשרות לאחות לתת חמצן בלי להתקשר לרופא הן playbooks של SOAR. אם המוניטורים מצפצפים על כל חולה כל הלילה, הצוות מפסיק להקשיב, וזה alert fatigue."
    ),
    sections: [
      {
        h: T("Who does what: L1, L2, L3 and IR", "מי עושה מה: L1, L2, L3 ו-IR"),
        body: T(
          `<table>
<tr><th>Tier</th><th>Job</th><th>Typical decision</th><th>Time budget</th></tr>
<tr><td>L1 triage</td><td>work the alert queue, enrich, close false positives, escalate</td><td>benign / suspicious / confirmed</td><td>minutes per alert</td></tr>
<tr><td>L2 investigation</td><td>scope the incident: which hosts, users, data; contain</td><td>isolate host, disable user, declare incident</td><td>hours</td></tr>
<tr><td>L3 / threat hunting</td><td>hypothesis-driven hunts for what no rule caught; malware analysis</td><td>new detection, new hunt</td><td>days</td></tr>
<tr><td>Incident response (IR)</td><td>run major incidents end to end: containment, eradication, recovery, lessons</td><td>rebuild, rotate secrets, notify regulators</td><td>days to weeks</td></tr>
<tr><td>Detection engineering</td><td>write, test and tune rules (next lesson)</td><td>ship / tune / retire a rule</td><td>continuous</td></tr>
</table>
<p>The incident lifecycle most SOCs follow is NIST's (SP 800-61; Rev. 3 from 2025 maps it to the CSF 2.0 functions): <strong>prepare, detect and analyze, contain, eradicate, recover, learn</strong>. A <strong>case</strong> moves through states such as <code>New</code> → <code>Triaged</code> → <code>Investigating</code> → <code>Contained</code> → <code>Closed</code>, with a closing classification (true positive, benign true positive, false positive) that feeds back into tuning.</p>
<blockquote>💡 Real world: "benign true positive" matters. The rule fired correctly (someone really ran <code>mimikatz</code>) but it was the authorized red team. Tracking it separately keeps you from "tuning away" a rule that works.</blockquote>`,
          `<table>
<tr><th>Tier</th><th>תפקיד</th><th>החלטה טיפוסית</th><th>תקציב זמן</th></tr>
<tr><td>L1 triage</td><td>עובד על תור ה-alerts, מעשיר, סוגר false positives, מסלים</td><td>תקין / חשוד / מאומת</td><td>דקות לכל alert</td></tr>
<tr><td>L2 חקירה</td><td>תוחם את האירוע: אילו מכונות, משתמשים ו-data; מכיל</td><td>בידוד מכונה, נטרול משתמש, הכרזה על אירוע</td><td>שעות</td></tr>
<tr><td>L3 / threat hunting</td><td>ציד מבוסס השערה אחרי מה שאף חוק לא תפס; ניתוח malware</td><td>detection חדש, ציד חדש</td><td>ימים</td></tr>
<tr><td>Incident response (IR)</td><td>מנהל אירועים גדולים מתחילתם ועד סופם: הכלה, ניקוי, התאוששות, לקחים</td><td>בנייה מחדש, החלפת סודות, דיווח לרגולטור</td><td>ימים עד שבועות</td></tr>
<tr><td>Detection engineering</td><td>כותב, בודק ומכוונן חוקים (השיעור הבא)</td><td>לשחרר / לכוונן / להוציא חוק משימוש</td><td>רציף</td></tr>
</table>
<p>מחזור החיים של אירוע שרוב ה-SOC-ים עובדים לפיו הוא של NIST (SP 800-61; ה-Rev. 3 מ-2025 ממפה אותו לפונקציות של CSF 2.0): <strong>הכנה, זיהוי וניתוח, הכלה, ניקוי, התאוששות, הפקת לקחים</strong>. <strong>Case</strong> עובר בין מצבים כמו <code>New</code> ← <code>Triaged</code> ← <code>Investigating</code> ← <code>Contained</code> ← <code>Closed</code>, ונסגר עם סיווג (true positive, benign true positive, false positive) שמוזן חזרה לכיוונון.</p>
<blockquote>💡 מהשטח: "benign true positive" חשוב. החוק עבד נכון (מישהו באמת הריץ <code>mimikatz</code>), אבל זה היה ה-red team המורשה. כשסופרים את זה בנפרד, לא "מכווננים החוצה" חוק שעובד.</blockquote>`
        )
      },
      {
        h: T("SIEM: where every log lands, and a real query", "SIEM: לאן כל לוג מגיע, ושאילתה אמיתית"),
        body: T(
          `<p>The SIEM stores security-relevant logs, normalizes them, runs scheduled and streaming detections, and gives analysts a query language. Examples: Microsoft Sentinel (KQL on Log Analytics), Splunk (SPL), Elastic Security (ES|QL, EQL), Google SecOps / Chronicle (YARA-L). The design choices are the same everywhere: <strong>what to ingest, how long to keep it hot, and what it costs per GB</strong>. See the detection-platform design lesson for how such a system is built.</p>
<pre>// Sentinel KQL: password spray, one IP failing against many users
SigninLogs
| where TimeGenerated &gt; ago(1h)
| where ResultType != "0"                 // non-zero = failed sign-in
| summarize Failures = count(),
            Users = dcount(UserPrincipalName),
            SampleUsers = make_set(UserPrincipalName, 5)
            by IPAddress
| where Users &gt;= 15 and Failures &gt;= 30
| order by Users desc</pre>
<p>Typical "must have" sources, in order of value: identity provider sign-ins (Entra ID, Okta), EDR telemetry, cloud control plane (CloudTrail, Azure Activity, GCP Audit Logs), Kubernetes audit logs, VPN/ZTNA, email security, firewall/DNS, critical app logs.</p>
<blockquote>⚠️ Production tip: ingest cost scales with GB, not with value. Verbose firewall "allow" logs and debug app logs can be 70% of the bill and 1% of detections. Route them to cheap storage tiers (Sentinel Basic/Auxiliary logs, object storage) and keep the hot tier for sources detections actually query.</blockquote>`,
          `<p>ה-SIEM שומר לוגים רלוונטיים לאבטחה, מנרמל אותם, מריץ detections מתוזמנים וב-streaming, ונותן לאנליסטים שפת שאילתות. דוגמאות: Microsoft Sentinel (KQL על Log Analytics), Splunk (SPL), Elastic Security (ES|QL, EQL), Google SecOps / Chronicle (YARA-L). ההחלטות התכנוניות זהות בכולם: <strong>מה להכניס, כמה זמן להחזיק חם, וכמה זה עולה לכל GB</strong>. בשיעור על תכנון פלטפורמת detection תראה איך מערכת כזו נבנית.</p>
<pre>// Sentinel KQL: password spray, one IP failing against many users
SigninLogs
| where TimeGenerated &gt; ago(1h)
| where ResultType != "0"                 // non-zero = failed sign-in
| summarize Failures = count(),
            Users = dcount(UserPrincipalName),
            SampleUsers = make_set(UserPrincipalName, 5)
            by IPAddress
| where Users &gt;= 15 and Failures &gt;= 30
| order by Users desc</pre>
<p>מקורות "חובה" טיפוסיים, לפי סדר הערך שלהם: כניסות מה-identity provider (Entra ID, Okta), ה-telemetry של ה-EDR, ה-control plane של הענן (CloudTrail, Azure Activity, GCP Audit Logs), ה-audit logs של Kubernetes, VPN או ZTNA, אבטחת מייל, firewall ו-DNS, ולוגים של אפליקציות קריטיות.</p>
<blockquote>⚠️ טיפ לפרודקשן: עלות ה-ingest גדלה לפי GB, לא לפי ערך. לוגי "allow" מפורטים של ה-firewall ולוגי debug של אפליקציות יכולים להיות 70% מהחשבון ו-1% מה-detections. נתב אותם לשכבות אחסון זולות (Basic/Auxiliary logs ב-Sentinel, object storage) ושמור את השכבה החמה למקורות שה-detections באמת שואלים.</blockquote>`
        )
      },
      {
        h: T("SOAR: playbooks that do the first ten minutes", "SOAR: playbooks שעושים את עשר הדקות הראשונות"),
        body: T(
          `<p>SOAR (Security Orchestration, Automation and Response) runs playbooks when an alert or incident is created: enrich, decide, act, notify. Examples: Sentinel playbooks (Logic Apps) and automation rules, Splunk SOAR, Cortex XSOAR, Google SecOps SOAR, Tines, Torq. Rule of thumb: <strong>automate enrichment fully, automate containment only for high-confidence cases, and put a human approval step before anything destructive.</strong></p>
<pre># Playbook outline: "Suspicious sign-in + EDR alert on the same user"
trigger:  incident created, severity &gt;= Medium, entity type = Account
enrich:
  - user: department, manager, MFA methods, last password change (IdP)
  - IP: geo, ASN, reputation, seen before for this user? (TI + SIEM)
  - device: EDR risk score, open alerts in last 24h
decide:
  - if IP is known-bad OR device has High alert:
      contain:
        - revoke all sign-in sessions / refresh tokens
        - require password reset at next sign-in
        - EDR: isolate device   # laptops only; servers -&gt; ask on-call
  - else: add comment with enrichment, set severity, assign to L2
notify:  post to #soc-incidents with a link, page L2 if contained
record:  every action written back to the case timeline</pre>
<p>What usually gets automated first: phishing mailbox triage (detonate URL, search and purge the same email from all mailboxes), impossible-travel enrichment, blocking known-bad hashes across the fleet, and opening a ticket to the owning team with the asset's details.</p>
<blockquote>💡 Real world: the biggest SOAR win is rarely "auto-remediate". It's that L1 opens an alert that already has user, device, IP reputation and history attached, so triage takes 3 minutes instead of 15.</blockquote>`,
          `<p>מערכת SOAR (Security Orchestration, Automation and Response) מריצה playbooks כשנוצר alert או אירוע: מעשירה, מחליטה, פועלת, מודיעה. דוגמאות: playbooks של Sentinel (מבוססי Logic Apps) ו-automation rules, Splunk SOAR, Cortex XSOAR, Google SecOps SOAR, Tines, Torq. כלל אצבע: <strong>אוטומציה מלאה להעשרה, אוטומציה של הכלה רק במקרים עם ודאות גבוהה, ושלב אישור אנושי לפני כל פעולה הרסנית.</strong></p>
<pre># Playbook outline: "Suspicious sign-in + EDR alert on the same user"
trigger:  incident created, severity &gt;= Medium, entity type = Account
enrich:
  - user: department, manager, MFA methods, last password change (IdP)
  - IP: geo, ASN, reputation, seen before for this user? (TI + SIEM)
  - device: EDR risk score, open alerts in last 24h
decide:
  - if IP is known-bad OR device has High alert:
      contain:
        - revoke all sign-in sessions / refresh tokens
        - require password reset at next sign-in
        - EDR: isolate device   # laptops only; servers -&gt; ask on-call
  - else: add comment with enrichment, set severity, assign to L2
notify:  post to #soc-incidents with a link, page L2 if contained
record:  every action written back to the case timeline</pre>
<p>מה בדרך כלל עובר לאוטומציה קודם: triage של תיבת דיווחי ה-phishing (פיצוץ ה-URL בסביבה מבודדת, חיפוש ומחיקה של אותו מייל מכל התיבות), העשרה של impossible travel, חסימת hashes זדוניים מוכרים בכל הצי, ופתיחת טיקט לצוות הבעלים עם פרטי הנכס.</p>
<blockquote>💡 מהשטח: הרווח הכי גדול מ-SOAR הוא כמעט אף פעם לא "תיקון אוטומטי". הוא בזה ש-L1 פותח alert שכבר מגיע עם המשתמש, המכשיר, המוניטין של ה-IP וההיסטוריה, וה-triage לוקח 3 דקות במקום 15.</blockquote>`
        )
      },
      {
        h: T("Metrics and the false-positive math", "מדדים והמתמטיקה של false positives"),
        body: T(
          `<table>
<tr><th>Metric</th><th>Clock starts</th><th>Clock stops</th></tr>
<tr><td>MTTD (detect)</td><td>malicious activity begins (known later, from the investigation)</td><td>first alert or detection</td></tr>
<tr><td>MTTA (acknowledge)</td><td>alert created</td><td>an analyst picks it up</td></tr>
<tr><td>MTTC / MTTR (contain / respond)</td><td>alert or incident declared</td><td>threat contained / resolved</td></tr>
<tr><td>False-positive rate</td><td>per rule: FP alerts / all closed alerts</td><td>review the worst 10 rules weekly</td></tr>
</table>
<p>Why alert fatigue happens, in numbers. A rule looks at <strong>10 million</strong> process events a day and wrongly matches <strong>0.01%</strong> of benign ones. That is <strong>1,000 false alerts a day</strong>. If a real attack hits that rule once a week, the precision is about 1 in 7,000. At 10 minutes per alert that one rule needs ~170 analyst-hours a day. Nobody does that, so people bulk-close, and the real one gets bulk-closed too.</p>
<pre>alerts/day   = events/day x FP rate          = 10,000,000 x 0.0001 = 1,000
precision    = TP / (TP + FP)                = (1/7) / (1/7 + 1000) ~ 0.014%
analyst load = 1,000 x 10 min                = ~167 hours/day</pre>
<p>Fixes: tighter conditions and allowlists (from the detection-engineering lesson), <strong>risk-based alerting</strong> (low-confidence signals add risk points to a user or host; only a total above a threshold creates an alert), and dropping rules nobody acts on.</p>
<blockquote>⚠️ Production tip: never measure analysts by "alerts closed per hour". You get exactly what you measure: fast closes, not correct ones. Measure quality by sampling closed cases.</blockquote>`,
          `<table>
<tr><th>מדד</th><th>השעון מתחיל</th><th>השעון עוצר</th></tr>
<tr><td>MTTD (זיהוי)</td><td>הפעילות הזדונית מתחילה (יודעים את זה מאוחר יותר, מהחקירה)</td><td>ה-alert או ה-detection הראשון</td></tr>
<tr><td>MTTA (אישור קבלה)</td><td>ה-alert נוצר</td><td>אנליסט לוקח אותו</td></tr>
<tr><td>MTTC / MTTR (הכלה / תגובה)</td><td>ה-alert נוצר או הוכרז אירוע</td><td>האיום הוכל או נפתר</td></tr>
<tr><td>שיעור false positives</td><td>לכל חוק: alerts שגויים חלקי כל ה-alerts שנסגרו</td><td>עוברים כל שבוע על 10 החוקים הגרועים</td></tr>
</table>
<p>למה alert fatigue קורה, במספרים. חוק בודק <strong>10 מיליון</strong> אירועי תהליך ביום ומתאים בטעות ל-<strong>0.01%</strong> מהאירועים התקינים. זה <strong>1,000 התראות שווא ביום</strong>. אם מתקפה אמיתית מפעילה את החוק פעם בשבוע, ה-precision הוא בערך 1 ל-7,000. ב-10 דקות לכל alert, החוק הזה לבד צריך כ-170 שעות אנליסט ביום. אף אחד לא עושה את זה, אז סוגרים בכמויות, וגם האמיתי נסגר בכמות.</p>
<pre>alerts/day   = events/day x FP rate          = 10,000,000 x 0.0001 = 1,000
precision    = TP / (TP + FP)                = (1/7) / (1/7 + 1000) ~ 0.014%
analyst load = 1,000 x 10 min                = ~167 hours/day</pre>
<p>הפתרונות: תנאים הדוקים יותר ו-allowlists (מהשיעור על detection engineering), <strong>risk-based alerting</strong> (סיגנלים חלשים מוסיפים נקודות סיכון למשתמש או למכונה, ורק סכום מעל סף יוצר alert), והורדה של חוקים שאף אחד לא פועל לפיהם.</p>
<blockquote>⚠️ טיפ לפרודקשן: אף פעם אל תמדוד אנליסטים לפי "alerts שנסגרו בשעה". תקבל בדיוק את מה שאתה מודד: סגירות מהירות, לא נכונות. מודדים איכות על ידי דגימה של cases סגורים.</blockquote>`
        )
      },
      {
        h: T("In-house vs MDR, handover, and how infra teams plug in", "SOC פנימי מול MDR, החלפת משמרות, ואיך צוותי תשתית מתחברים"),
        body: T(
          `<p><strong>24/7 coverage needs about 5 to 6 people per seat</strong> once you count three shifts, weekends, vacations and sickness. That is why many companies buy MDR for nights and L1, and keep a small in-house team for L2/L3, detection engineering and knowledge of the business. MDR knows attackers; it doesn't know that <code>batch-07</code> runs a weird script every Sunday. You have to tell it.</p>
<p><strong>Shift handover</strong> is written, not verbal: open incidents with current state and next action, containment actions in effect (isolated hosts, disabled users), noisy rules muted and until when, and pending asks to other teams.</p>
<p><strong>What the SOC needs from infra / SRE teams</strong> (this is where most SOCs are blind):</p>
<ul>
<li><strong>Log source onboarding</strong>: every new account, cluster or SaaS ships its audit logs to the SIEM before go-live. Put it in the platform's "definition of done" and in Terraform modules.</li>
<li><strong>Asset inventory with owners</strong>: the SOC must answer in seconds "what is <code>10.42.7.19</code>, who owns it, is it prod, can I isolate it?" Tags on cloud resources (<code>owner</code>, <code>env</code>, <code>data-class</code>) feed this.</li>
<li><strong>A real on-call contact per service</strong>, reachable through the same paging tool, and a pre-agreed list of what the SOC may do alone (isolate a laptop: yes; isolate a payment DB node: call first).</li>
<li><strong>Heads-up on planned weird activity</strong>: pen tests, mass credential rotations, migration scripts that look like exfiltration.</li>
<li><strong>Logs that never stop silently</strong>: alert on "no events from source X for 30 minutes". A dead log pipeline looks exactly like a quiet night.</li>
</ul>`,
          `<p><strong>כיסוי 24/7 דורש בערך 5 עד 6 אנשים לכל עמדה</strong>, כשסופרים שלוש משמרות, סופי שבוע, חופשות ומחלות. בגלל זה הרבה חברות קונות MDR ללילות ול-L1, ומשאירות צוות פנימי קטן ל-L2/L3, ל-detection engineering ולהיכרות עם העסק. ה-MDR מכיר תוקפים; הוא לא יודע ש-<code>batch-07</code> מריץ סקריפט מוזר כל יום ראשון. אתה צריך להגיד לו.</p>
<p><strong>החלפת משמרת</strong> נעשית בכתב, לא בעל פה: אירועים פתוחים עם המצב הנוכחי והצעד הבא, פעולות הכלה שבתוקף (מכונות מבודדות, משתמשים מנוטרלים), חוקים רועשים שהושתקו ועד מתי, ובקשות פתוחות לצוותים אחרים.</p>
<p><strong>מה ה-SOC צריך מצוותי התשתית וה-SRE</strong> (כאן רוב ה-SOC-ים עיוורים):</p>
<ul>
<li><strong>חיבור מקורות לוגים</strong>: כל account, cluster או SaaS חדש שולח את ה-audit logs שלו ל-SIEM לפני העלייה לאוויר. שים את זה ב-"definition of done" של הפלטפורמה ובמודולי ה-Terraform.</li>
<li><strong>רשימת נכסים עם בעלים</strong>: ה-SOC חייב לענות תוך שניות "מה זה <code>10.42.7.19</code>, של מי זה, האם זה prod, מותר לי לבודד?". תגיות על משאבי הענן (<code>owner</code>, <code>env</code>, <code>data-class</code>) מזינות את זה.</li>
<li><strong>איש קשר on-call אמיתי לכל שירות</strong>, זמין דרך אותו כלי paging, ורשימה מוסכמת מראש של מה ה-SOC רשאי לעשות לבד (לבודד לפטופ: כן; לבודד node של DB התשלומים: קודם מתקשרים).</li>
<li><strong>עדכון מראש על פעילות מוזרה מתוכננת</strong>: מבדקי חדירה, החלפה המונית של credentials, סקריפטים של מיגרציה שנראים כמו הוצאת מידע.</li>
<li><strong>לוגים שלא נעצרים בשקט</strong>: התראה על "אין אירועים ממקור X כבר 30 דקות". Pipeline לוגים מת נראה בדיוק כמו לילה שקט.</li>
</ul>`
        )
      }
    ],
    diagram: `log sources (IdP, EDR, cloud audit, k8s audit, FW/DNS, apps)
        │
        ▼
   SIEM: normalize -> store (hot/cold) -> detections ──▶ alert
                                                         │
                         SOAR playbook: enrich, maybe contain, notify
                                                         │
        L1 triage ──▶ L2 investigation ──▶ IR (major incident)
            │               │                   │
         close FP      contain / scope      eradicate, recover, lessons
            └───────────────┴──── tuning feedback ──▶ detection engineering`,
    handsOn: [
      { cmd: "SigninLogs | where TimeGenerated > ago(1d) | summarize count() by ResultType, ResultDescription | top 10 by count_", what: T("In a Sentinel / Log Analytics workspace: see the most common sign-in result codes. Most failures are expired passwords and MFA prompts, which is your baseline before writing a spray rule.", "ב-workspace של Sentinel או Log Analytics: מראה את קודי התוצאה הנפוצים של כניסות. רוב הכישלונות הם סיסמאות שפגו ובקשות MFA, וזה ה-baseline שלך לפני שכותבים חוק password spray.") },
      { cmd: "Usage | where TimeGenerated > ago(30d) | summarize GB = sum(Quantity)/1024 by DataType | top 15 by GB", what: T("Which tables cost the most ingest in the last 30 days. Compare with which tables your analytics rules actually query.", "אילו טבלאות עלו הכי הרבה ingest ב-30 הימים האחרונים. השווה מול הטבלאות שחוקי ה-analytics שלך באמת שואלים.") },
      { cmd: "aws cloudtrail describe-trails --query 'trailList[].{name:Name,multi:IsMultiRegionTrail,org:IsOrganizationTrail}'", what: T("Check that an organization-wide, multi-region trail exists: the first log source a SOC needs from an AWS estate.", "בודק שקיים trail ברמת הארגון שמכסה את כל האזורים: מקור הלוגים הראשון ש-SOC צריך מסביבת AWS.") },
      { cmd: "kubectl get --raw /metrics | grep apiserver_audit_event_total", what: T("On a self-managed cluster: confirm the API server is emitting audit events (managed clusters expose audit logs through the provider's logging instead).", "על cluster בניהול עצמי: מוודא שה-API server מייצר audit events (ב-clusters מנוהלים ה-audit logs זמינים דרך שירות הלוגים של הספק).") }
    ],
    mnemonic: T(
      "Triage, Investigate, Hunt, Respond, and never trust a quiet night: check that the logs are still flowing.",
      "Triage, חקירה, ציד, תגובה, ואל תסמוך על לילה שקט: תבדוק שהלוגים עדיין זורמים."
    ),
    pitfalls: [
      T("Ingesting everything into the hot SIEM tier. Cost explodes and the team starts dropping the sources that matter to stay on budget; tier by detection value instead.", "להכניס הכול לשכבה החמה של ה-SIEM. העלות מתפוצצת והצוות מתחיל להוריד דווקא את המקורות החשובים כדי לעמוד בתקציב. חלק לשכבות לפי הערך ל-detections."),
      T("No asset inventory or owners. L1 spends 20 minutes finding out what a host is, or isolates a production database because nobody said it was one.", "אין רשימת נכסים ובעלים. L1 מבזבז 20 דקות כדי להבין מה זו מכונה, או מבודד DB של פרודקשן כי אף אחד לא אמר שזה DB."),
      T("Buying MDR and assuming you're covered. MDR needs your context (crown jewels, normal weird behavior, who to call at 3 AM) and authority to act; without it, it forwards alerts back to you.", "לקנות MDR ולהניח שאתה מכוסה. ה-MDR צריך את ההקשר שלך (נכסי הליבה, מה ההתנהגות המוזרה הרגילה, למי מתקשרים בשלוש בלילה) וסמכות לפעול. בלי זה הוא פשוט מעביר לך את ה-alerts בחזרה."),
      T("Silent log source failures. An agent update or an expired token stops the feed, and detections on that source go quiet without anyone noticing; monitor ingestion freshness per source.", "מקור לוגים שנופל בשקט. עדכון סוכן או token שפג עוצרים את הזרימה, וה-detections על המקור הזה משתתקים בלי שמישהו שם לב. נטר את רעננות ה-ingest לכל מקור.")
    ],
    interview: [
      {
        q: T("Your SOC gets 3,000 alerts a day and analysts are burning out. What do you do?", "ה-SOC שלך מקבל 3,000 alerts ביום והאנליסטים נשחקים. מה אתה עושה?"),
        a: T("Measure first: alerts and FP rate per rule, and which rules ever led to a true positive. Usually 10 rules make most of the noise. Tune or retire them, add allowlists for known-good automation, move weak signals to risk-based alerting, automate enrichment with SOAR so triage is faster, and fix missing context (asset inventory, owners). Track precision per rule and time-to-triage afterwards to prove it worked.", "קודם מודדים: כמות alerts ושיעור FP לכל חוק, ואילו חוקים אי פעם הובילו ל-true positive. בדרך כלל 10 חוקים עושים את רוב הרעש. מכווננים אותם או מוציאים אותם משימוש, מוסיפים allowlists לאוטומציה מוכרת ותקינה, מעבירים סיגנלים חלשים ל-risk-based alerting, עושים אוטומציה של ההעשרה עם SOAR כדי שה-triage יהיה מהיר יותר, ומשלימים הקשר חסר (רשימת נכסים, בעלים). אחר כך עוקבים אחרי precision לכל חוק ואחרי זמן ה-triage כדי להוכיח שזה עבד.")
      },
      {
        q: T("What does a SOC need from an SRE/platform team?", "מה SOC צריך מצוות SRE או פלטפורמה?"),
        a: T("Audit logs from every account, cluster and SaaS onboarded before go-live; an asset inventory with owner/env tags; an on-call contact per service and an agreed list of containment actions the SOC may take alone; warnings about planned unusual activity; and monitoring that log pipelines haven't silently stopped.", "Audit logs מכל account, cluster ו-SaaS שמחוברים לפני העלייה לאוויר; רשימת נכסים עם תגיות owner ו-env; איש קשר on-call לכל שירות ורשימה מוסכמת של פעולות הכלה שה-SOC רשאי לבצע לבד; התראה מראש על פעילות חריגה מתוכננת; וניטור שמוודא שה-pipelines של הלוגים לא נעצרו בשקט.")
      }
    ],
    quiz: [
      {
        q: T("A rule scans 5 million benign events a day with a 0.02% false-match rate. About how many false alerts per day?", "חוק סורק 5 מיליון אירועים תקינים ביום עם שיעור התאמה שגויה של 0.02%. בערך כמה התראות שווא ביום?"),
        options: [T("10", "10"), T("100", "100"), T("1,000", "1,000"), T("10,000", "10,000")],
        answer: 2,
        explain: T("5,000,000 x 0.0002 = 1,000. Tiny FP rates times huge event volumes is the core reason for alert fatigue.", "5,000,000 x 0.0002 = 1,000. שיעור FP זעיר כפול נפח אירועים עצום זו הסיבה המרכזית ל-alert fatigue.")
      },
      {
        q: T("Which tier usually runs hypothesis-driven hunts for activity no existing rule detects?", "איזה tier בדרך כלל עושה ציד מבוסס השערה אחרי פעילות שאף חוק קיים לא מזהה?"),
        options: [T("L1 triage", "L1 triage"), T("L3 / threat hunting", "L3 / threat hunting"), T("The help desk", "ה-help desk"), T("The SOAR engine", "מנוע ה-SOAR")],
        answer: 1,
        explain: T("L1 works the alert queue; L3 hunts proactively and turns findings into new detections.", "L1 עובד על תור ה-alerts; L3 צד באופן יזום והופך ממצאים ל-detections חדשים.")
      },
      {
        q: T("Which SOAR action is safest to fully automate?", "איזו פעולת SOAR הכי בטוח להפוך לאוטומטית לגמרי?"),
        options: [T("Enriching the alert with user, device and IP reputation data", "העשרת ה-alert בנתוני משתמש, מכשיר ומוניטין של IP"), T("Isolating any server that triggers a Medium alert", "בידוד כל שרת שמפעיל alert ברמת Medium"), T("Deleting user accounts after a failed login", "מחיקת חשבונות משתמש אחרי כניסה כושלת"), T("Shutting down the cloud account", "כיבוי ה-cloud account")],
        answer: 0,
        explain: T("Enrichment is read-only and saves the most analyst time. Containment should be automated only for high-confidence cases, with human approval for destructive or production-impacting steps.", "העשרה היא קריאה בלבד וחוסכת הכי הרבה זמן אנליסט. הכלה כדאי להפוך לאוטומטית רק במקרים עם ודאות גבוהה, ועם אישור אנושי לצעדים הרסניים או כאלה שמשפיעים על פרודקשן.")
      },
      {
        q: T("The SIEM shows zero alerts from the Kubernetes audit source overnight. What should you check first?", "ה-SIEM מראה אפס alerts ממקור ה-audit של Kubernetes כל הלילה. מה בודקים קודם?"),
        options: [T("Nothing, a quiet night is good news", "כלום, לילה שקט זה חדשות טובות"), T("Retire the Kubernetes detections", "להוציא משימוש את ה-detections של Kubernetes"), T("Whether events from that source are still arriving at all (ingestion freshness)", "האם אירועים מהמקור הזה בכלל עדיין מגיעים (רעננות ה-ingest)"), T("Raise the severity of all rules", "להעלות את החומרה של כל החוקים")],
        answer: 2,
        explain: T("A broken pipeline looks identical to a quiet night. Monitor 'no events from source X for N minutes' per source.", "Pipeline שבור נראה בדיוק כמו לילה שקט. נטר 'אין אירועים ממקור X כבר N דקות' לכל מקור.")
      }
    ],
    related: ["sec-edr-deep", "sec-detection-platform", "pr-security-ops", "rel-incident-management", "rel-runbooks-oncall", "aws-detective-security"]
  });

  // ------------------------------------------------------------------ 3. Detection engineering
  INFRA.lessons.push({
    id: "sec-detection-engineering",
    track: "security",
    order: 3,
    icon: "🎯",
    level: 3,
    minutes: 17,
    title: T("Detection engineering: ATT&CK, Sigma, Atomic tests and CI for rules", "Detection engineering: ATT&CK, Sigma, בדיקות Atomic ו-CI לחוקים"),
    tldr: T(
      "Treat detections like software: start from an ATT&CK technique and the data source it needs, write the rule once in Sigma, convert it to your SIEM's language, prove it fires with an Atomic Red Team test and stays quiet on a week of real data, ship it through CI, and keep measuring precision and coverage.",
      "מתייחסים ל-detections כמו לתוכנה: מתחילים מטכניקה של ATT&CK ומה-data source שהיא צריכה, כותבים את החוק פעם אחת ב-Sigma, ממירים אותו לשפה של ה-SIEM שלך, מוכיחים שהוא נדלק עם בדיקת Atomic Red Team ונשאר שקט על שבוע של data אמיתי, משחררים דרך CI, וממשיכים למדוד precision וכיסוי."
    ),
    analogy: T(
      "A smoke detector company. ATT&CK is the catalog of ways fires start (kitchen grease, electrical, cigarettes). Sigma is the design of a detector written once and manufactured for any ceiling brand. Atomic Red Team is the can of test smoke you spray at the detector to prove it beeps. CI is the factory line that tests every unit before it ships. And tuning is moving the detector away from the toaster so it stops screaming every breakfast, without making it blind to real fires.",
      "חברה שמייצרת גלאי עשן. ATT&CK הוא הקטלוג של הדרכים שבהן שריפות מתחילות (שמן במטבח, חשמל, סיגריות). Sigma הוא תכנון של גלאי שנכתב פעם אחת ומיוצר לכל סוג תקרה. ה-Atomic Red Team הוא תרסיס עשן הבדיקה שמרססים על הגלאי כדי להוכיח שהוא מצפצף. ה-CI הוא פס הייצור שבודק כל יחידה לפני שהיא יוצאת. והכיוונון הוא להזיז את הגלאי רחוק מהטוסטר כדי שיפסיק לצרוח כל בוקר, בלי שיתעוור לשריפות אמיתיות."
    ),
    sections: [
      {
        h: T("Start from ATT&CK and the data source, not from a cool query", "מתחילים מ-ATT&CK ומה-data source, לא משאילתה מגניבה"),
        body: T(
          `<p>MITRE ATT&amp;CK organizes attacker behavior into <strong>tactics</strong> (the why: Initial Access, Execution, Persistence, Privilege Escalation, Defense Evasion, Credential Access, Discovery, Lateral Movement, Collection, Command and Control, Exfiltration, Impact, plus Reconnaissance and Resource Development) and <strong>techniques</strong> (the how: <code>T1059.001</code> PowerShell, <code>T1003.001</code> LSASS memory, <code>T1078</code> Valid Accounts). Every technique page lists how to detect it and which telemetry you need.</p>
<p>The workflow of a detection engineer:</p>
<ol>
<li><strong>Pick a technique</strong> that matters to your threat model (threat intel, a recent incident, a red-team finding).</li>
<li><strong>Check the data</strong>: do you actually collect the events? This is where most ideas die.</li>
<li><strong>Write, test, ship, tune</strong> (the rest of this lesson).</li>
</ol>
<table>
<tr><th>Technique</th><th>Data source you need</th><th>Often missing because</th></tr>
<tr><td>T1059.001 PowerShell</td><td>process creation with command line (Sysmon 1 or Security 4688), Script Block Logging 4104</td><td>4688 command-line auditing and 4104 are off by default</td></tr>
<tr><td>T1003.001 LSASS dump</td><td>process access to lsass (Sysmon 10) or EDR telemetry</td><td>no Sysmon config for event 10</td></tr>
<tr><td>T1530 data from cloud storage</td><td>S3 object-level <em>data events</em> in CloudTrail</td><td>data events are optional and cost extra</td></tr>
<tr><td>T1609 container admin command</td><td>Kubernetes audit log for <code>pods/exec</code></td><td>audit policy logs Metadata only, or not at all</td></tr>
</table>
<blockquote>💡 Real world: a coverage heatmap with every ATT&amp;CK cell green is a red flag, not a win. "We have a rule for it" is not the same as "we tested that it fires on our data and someone acts on it".</blockquote>`,
          `<p>MITRE ATT&amp;CK מארגן התנהגות של תוקפים ל-<strong>tactics</strong> (ה"למה": Initial Access, Execution, Persistence, Privilege Escalation, Defense Evasion, Credential Access, Discovery, Lateral Movement, Collection, Command and Control, Exfiltration, Impact, ועוד Reconnaissance ו-Resource Development) ול-<strong>techniques</strong> (ה"איך": <code>T1059.001</code> PowerShell, <code>T1003.001</code> זיכרון של LSASS, <code>T1078</code> Valid Accounts). בכל עמוד של טכניקה יש הסבר איך לזהות אותה ואיזה telemetry צריך.</p>
<p>סדר העבודה של detection engineer:</p>
<ol>
<li><strong>בוחרים טכניקה</strong> שרלוונטית ל-threat model שלך (מודיעין, אירוע אחרון, ממצא של red team).</li>
<li><strong>בודקים את ה-data</strong>: אתה בכלל אוסף את האירועים האלה? כאן רוב הרעיונות מתים.</li>
<li><strong>כותבים, בודקים, משחררים ומכווננים</strong> (שאר השיעור).</li>
</ol>
<table>
<tr><th>טכניקה</th><th>ה-data source שצריך</th><th>למה הוא חסר בדרך כלל</th></tr>
<tr><td>T1059.001 PowerShell</td><td>יצירת תהליכים עם command line (Sysmon 1 או Security 4688), Script Block Logging 4104</td><td>תיעוד ה-command line ב-4688 ו-4104 כבויים כברירת מחדל</td></tr>
<tr><td>T1003.001 dump של LSASS</td><td>גישה של תהליך ל-lsass (Sysmon 10) או telemetry של EDR</td><td>אין קונפיגורציית Sysmon לאירוע 10</td></tr>
<tr><td>T1530 data מאחסון בענן</td><td><em>data events</em> ברמת האובייקט של S3 ב-CloudTrail</td><td>data events הם אופציונליים ועולים כסף</td></tr>
<tr><td>T1609 פקודת ניהול בקונטיינר</td><td>Audit log של Kubernetes עבור <code>pods/exec</code></td><td>ה-audit policy רושם רק Metadata, או לא רושם בכלל</td></tr>
</table>
<blockquote>💡 מהשטח: heatmap של כיסוי שבו כל תא ב-ATT&amp;CK ירוק הוא דגל אדום, לא הישג. "יש לנו חוק לזה" זה לא כמו "בדקנו שהוא נדלק על ה-data שלנו ושמישהו פועל לפיו".</blockquote>`
        )
      },
      {
        h: T("Write it once in Sigma", "כותבים את זה פעם אחת ב-Sigma"),
        body: T(
          `<p>Sigma is the vendor-neutral YAML rule format (the detection-platform lesson shows a minimal one). A production-grade rule has an ID, ATT&amp;CK tags, named selections, explicit filters and documented false positives:</p>
<pre>title: PowerShell Started With an Encoded Command
id: 5b1f0a9e-3c4d-4a51-9a7e-2f6c1d8e7b10
status: test
description: PowerShell launched with a Base64-encoded command, common in droppers and C2 stagers
references:
  - https://attack.mitre.org/techniques/T1059/001/
author: Platform Security
date: 2026-11-30
tags:
  - attack.execution
  - attack.t1059.001
  - attack.defense-evasion
  - attack.t1027
logsource:
  category: process_creation
  product: windows
detection:
  selection_img:
    - Image|endswith:
        - '\\powershell.exe'
        - '\\pwsh.exe'
    - OriginalFileName:
        - 'PowerShell.EXE'
        - 'pwsh.dll'
  selection_cli:
    CommandLine|contains|windash:
      - ' -enc '
      - ' -encodedcommand '
  filter_main_sccm:
    ParentImage|endswith: '\\CcmExec.exe'
  condition: all of selection_* and not 1 of filter_main_*
falsepositives:
  - Some management agents and installers pass encoded commands
level: high</pre>
<ul>
<li><code>OriginalFileName</code> catches a renamed <code>powershell.exe</code>, a classic evasion.</li>
<li><code>|windash</code> also matches <code>/enc</code> and Unicode dash variants attackers use to dodge string matches.</li>
<li>Filters are named and explicit, so reviewers see exactly what was allowlisted and why.</li>
</ul>
<blockquote>⚠️ Production tip: field values are matched case-insensitively by default in Sigma, but the <em>backend</em> decides how that is implemented. Always look at the converted query once before trusting it.</blockquote>`,
          `<p>Sigma הוא פורמט חוקים ב-YAML שלא תלוי ביצרן (בשיעור על פלטפורמת ה-detection יש דוגמה מינימלית). לחוק ברמת פרודקשן יש ID, תגיות ATT&amp;CK, selections עם שמות, filters מפורשים ותיעוד של false positives:</p>
<pre>title: PowerShell Started With an Encoded Command
id: 5b1f0a9e-3c4d-4a51-9a7e-2f6c1d8e7b10
status: test
description: PowerShell launched with a Base64-encoded command, common in droppers and C2 stagers
references:
  - https://attack.mitre.org/techniques/T1059/001/
author: Platform Security
date: 2026-11-30
tags:
  - attack.execution
  - attack.t1059.001
  - attack.defense-evasion
  - attack.t1027
logsource:
  category: process_creation
  product: windows
detection:
  selection_img:
    - Image|endswith:
        - '\\powershell.exe'
        - '\\pwsh.exe'
    - OriginalFileName:
        - 'PowerShell.EXE'
        - 'pwsh.dll'
  selection_cli:
    CommandLine|contains|windash:
      - ' -enc '
      - ' -encodedcommand '
  filter_main_sccm:
    ParentImage|endswith: '\\CcmExec.exe'
  condition: all of selection_* and not 1 of filter_main_*
falsepositives:
  - Some management agents and installers pass encoded commands
level: high</pre>
<ul>
<li><code>OriginalFileName</code> תופס <code>powershell.exe</code> ששינו לו את השם, טריק התחמקות קלאסי.</li>
<li><code>|windash</code> תופס גם <code>/enc</code> וגרסאות של מקף ב-Unicode שתוקפים משתמשים בהן כדי לעקוף התאמת מחרוזות.</li>
<li>ה-filters מקבלים שם ומוגדרים במפורש, כך שמי שעושה review רואה בדיוק מה הוכנס ל-allowlist ולמה.</li>
</ul>
<blockquote>⚠️ טיפ לפרודקשן: ב-Sigma ערכי שדות מותאמים כברירת מחדל בלי תלות באותיות גדולות וקטנות, אבל ה-<em>backend</em> מחליט איך לממש את זה. תמיד תסתכל פעם אחת על השאילתה המומרת לפני שאתה סומך עליה.</blockquote>`
        )
      },
      {
        h: T("Convert with sigma-cli, prove it with Atomic Red Team", "ממירים עם sigma-cli, ובודקים עם Atomic Red Team שזה עובד"),
        body: T(
          `<p><strong>sigma-cli</strong> (built on the pySigma library) converts rules with a <strong>backend</strong> (target query language) and a <strong>processing pipeline</strong> (field-name mapping for your data, e.g. Sysmon fields vs Defender tables):</p>
<pre>pip install sigma-cli
sigma plugin install splunk
sigma plugin install kusto
sigma check rules/                                  # lint: schema, tags, ids
sigma convert -t splunk -p sysmon rules/windows/proc_creation_ps_encoded.yml
sigma convert -t kusto  -p microsoft_xdr rules/windows/   # Defender / Sentinel tables</pre>
<p>Then <strong>prove it fires</strong>. Atomic Red Team is a library of small, safe-ish tests, one per ATT&amp;CK technique, runnable with the Invoke-AtomicRedTeam PowerShell module. Run them on a <em>lab</em> VM that ships telemetry to a test SIEM workspace:</p>
<pre>Invoke-AtomicTest T1059.001 -ShowDetailsBrief          # list tests for the technique
Invoke-AtomicTest T1059.001 -TestNumbers 1 -CheckPrereqs
Invoke-AtomicTest T1059.001 -TestNumbers 1             # execute
Invoke-AtomicTest T1059.001 -TestNumbers 1 -Cleanup    # undo</pre>
<p>Pass criteria: within N minutes, the converted rule produced exactly one alert with the right host and user. Fail means one of three things: no telemetry (fix collection), field mapping wrong (fix the pipeline), or logic wrong (fix the rule). Each is useful to know.</p>
<blockquote>⚠️ Production tip: Atomic tests do real things (dump credentials, add users, change registry). Never run them on production or on a machine that syncs to your real identity provider, and tell the SOC before you run them, or you'll get a very real incident.</blockquote>`,
          `<p><strong>sigma-cli</strong> (שבנוי על ספריית pySigma) ממיר חוקים בעזרת <strong>backend</strong> (שפת השאילתות של היעד) ו-<strong>processing pipeline</strong> (מיפוי שמות שדות ל-data שלך, למשל שדות של Sysmon מול הטבלאות של Defender):</p>
<pre>pip install sigma-cli
sigma plugin install splunk
sigma plugin install kusto
sigma check rules/                                  # lint: schema, tags, ids
sigma convert -t splunk -p sysmon rules/windows/proc_creation_ps_encoded.yml
sigma convert -t kusto  -p microsoft_xdr rules/windows/   # Defender / Sentinel tables</pre>
<p>אחר כך <strong>מוכיחים שהוא נדלק</strong>. ספריית Atomic Red Team היא אוסף של בדיקות קטנות ובטוחות יחסית, אחת לכל טכניקה של ATT&amp;CK, שמריצים עם מודול ה-PowerShell שנקרא Invoke-AtomicRedTeam. מריצים אותן על VM של <em>מעבדה</em> ששולח telemetry ל-workspace של SIEM לבדיקות:</p>
<pre>Invoke-AtomicTest T1059.001 -ShowDetailsBrief          # list tests for the technique
Invoke-AtomicTest T1059.001 -TestNumbers 1 -CheckPrereqs
Invoke-AtomicTest T1059.001 -TestNumbers 1             # execute
Invoke-AtomicTest T1059.001 -TestNumbers 1 -Cleanup    # undo</pre>
<p>תנאי ההצלחה: תוך N דקות, החוק המומר יצר alert אחד בדיוק, עם המכונה והמשתמש הנכונים. כישלון אומר אחד משלושה דברים: אין telemetry (מתקנים את האיסוף), מיפוי השדות שגוי (מתקנים את ה-pipeline), או שהלוגיקה שגויה (מתקנים את החוק). כל אחד מהם שווה לדעת.</p>
<blockquote>⚠️ טיפ לפרודקשן: בדיקות Atomic עושות דברים אמיתיים (שולפות credentials, מוסיפות משתמשים, משנות registry). אף פעם אל תריץ אותן על פרודקשן או על מכונה שמסונכרנת ל-identity provider האמיתי שלך, ותעדכן את ה-SOC לפני שאתה מריץ, אחרת תקבל אירוע אמיתי לגמרי.</blockquote>`
        )
      },
      {
        h: T("CI for detections, tuning and the lifecycle", "CI ל-detections, כיוונון ומחזור החיים"),
        body: T(
          `<p>A detection repo looks like any service repo: rules, test events, pipelines and a deploy job.</p>
<pre># .github/workflows/detections.yml (essentials)
on: [pull_request, push]
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@&lt;pinned-sha&gt;
      - run: pip install sigma-cli &amp;&amp; sigma plugin install kusto
      - run: sigma check rules/
      - run: sigma convert -t kusto -p microsoft_xdr rules/ -o build/rules.kql
      # unit tests: each rule has tests/&lt;id&gt;/match.json and nomatch.json
      - run: python tools/run_rule_tests.py --rules rules/ --tests tests/
      # backtest: how many alerts would this have produced over the last 7 days?
      - run: python tools/backtest.py --days 7 --max-alerts-per-day 20
  deploy:
    if: github.ref == 'refs/heads/main'
    needs: test
    # deploy via the SIEM API or Terraform (e.g. azurerm_sentinel_alert_rule_scheduled)</pre>
<p><strong>Lifecycle states</strong>: <code>experimental</code> (runs silently, results go to a dashboard) → <code>test</code> (alerts to the detection team only) → <code>stable</code> (alerts to the SOC queue). Promotion requires a passing Atomic test and a backtest under the alert budget.</p>
<p><strong>Tuning without going blind</strong>: allowlist the narrowest stable attribute (signed binary path + parent, a specific service account), not a broad field (<code>User contains "admin"</code>). Every filter has a comment, an owner and a review date. When a filter grows past a few entries, the rule is probably wrong, not the environment.</p>`,
          `<p>Repo של detections נראה כמו repo של כל שירות: חוקים, אירועי בדיקה, pipelines ו-job של deploy.</p>
<pre># .github/workflows/detections.yml (essentials)
on: [pull_request, push]
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@&lt;pinned-sha&gt;
      - run: pip install sigma-cli &amp;&amp; sigma plugin install kusto
      - run: sigma check rules/
      - run: sigma convert -t kusto -p microsoft_xdr rules/ -o build/rules.kql
      # unit tests: each rule has tests/&lt;id&gt;/match.json and nomatch.json
      - run: python tools/run_rule_tests.py --rules rules/ --tests tests/
      # backtest: how many alerts would this have produced over the last 7 days?
      - run: python tools/backtest.py --days 7 --max-alerts-per-day 20
  deploy:
    if: github.ref == 'refs/heads/main'
    needs: test
    # deploy via the SIEM API or Terraform (e.g. azurerm_sentinel_alert_rule_scheduled)</pre>
<p><strong>מצבי מחזור החיים</strong>: <code>experimental</code> (רץ בשקט, התוצאות הולכות ל-dashboard) ← <code>test</code> (התראות רק לצוות ה-detection) ← <code>stable</code> (התראות לתור של ה-SOC). קידום דורש בדיקת Atomic שעוברת ו-backtest מתחת לתקציב ההתראות.</p>
<p><strong>כיוונון בלי להתעוור</strong>: מכניסים ל-allowlist את המאפיין היציב והצר ביותר (נתיב של binary חתום יחד עם ה-parent, service account ספציפי), לא שדה רחב (<code>User contains "admin"</code>). לכל filter יש הערה, בעלים ותאריך לבדיקה חוזרת. כש-filter גדל מעבר לכמה ערכים, כנראה שהחוק שגוי, לא הסביבה.</p>`
        )
      },
      {
        h: T("Coverage metrics that mean something", "מדדי כיסוי שבאמת אומרים משהו"),
        body: T(
          `<table>
<tr><th>Metric</th><th>Why it's honest</th></tr>
<tr><td><strong>Tested coverage</strong>: priority techniques with at least one rule that passed an Atomic/purple-team test in the last 90 days</td><td>counts only what is proven to fire on your data</td></tr>
<tr><td><strong>Data-source coverage</strong>: % of assets sending each required source (Sysmon/EDR, 4104, CloudTrail data events, K8s audit)</td><td>a rule on 40% of hosts is 40% of a rule</td></tr>
<tr><td><strong>Precision per rule</strong>: TP / alerts over 30 days</td><td>shows which rules waste the SOC's time</td></tr>
<tr><td><strong>Intel-to-detection time</strong>: new technique or advisory to stable rule</td><td>measures the engineering loop speed</td></tr>
<tr><td><strong>Detection test pass rate</strong> in a scheduled regression run</td><td>catches rules silently broken by agent or schema changes</td></tr>
</table>
<p>Data you will need to turn on, typically:</p>
<pre># Kubernetes audit policy: keep volume sane, catch the dangerous verbs
apiVersion: audit.k8s.io/v1
kind: Policy
rules:
  - level: None
    resources: [{ group: "", resources: ["events"] }]
  - level: RequestResponse
    resources: [{ group: "", resources: ["pods/exec", "pods/attach", "pods/portforward"] }]
  - level: RequestResponse
    resources: [{ group: "rbac.authorization.k8s.io" }]
  - level: Metadata
    resources: [{ group: "", resources: ["secrets", "configmaps"] }]   # never log secret bodies
  - level: Metadata</pre>
<blockquote>💡 Real world: run the whole Atomic regression suite on a schedule, not just at rule creation. EDR agent updates, a renamed log table or a changed parser silently break rules more often than attackers evade them.</blockquote>`,
          `<table>
<tr><th>מדד</th><th>למה הוא כן</th></tr>
<tr><td><strong>כיסוי שנבדק</strong>: טכניקות בעדיפות גבוהה שיש להן לפחות חוק אחד שעבר בדיקת Atomic או purple team ב-90 הימים האחרונים</td><td>סופר רק את מה שהוכח שנדלק על ה-data שלך</td></tr>
<tr><td><strong>כיסוי data sources</strong>: אחוז הנכסים ששולחים כל מקור נדרש (Sysmon או EDR, 4104, data events של CloudTrail, audit של K8s)</td><td>חוק שרץ על 40% מהמכונות הוא 40% של חוק</td></tr>
<tr><td><strong>Precision לכל חוק</strong>: TP חלקי alerts לאורך 30 יום</td><td>מראה אילו חוקים מבזבזים את הזמן של ה-SOC</td></tr>
<tr><td><strong>זמן ממודיעין ל-detection</strong>: מטכניקה חדשה או advisory ועד חוק stable</td><td>מודד את המהירות של הלולאה ההנדסית</td></tr>
<tr><td><strong>שיעור הצלחה של בדיקות detection</strong> בהרצת regression מתוזמנת</td><td>תופס חוקים שנשברו בשקט בגלל שינויים בסוכן או ב-schema</td></tr>
</table>
<p>ה-data שבדרך כלל תצטרך להדליק:</p>
<pre># Kubernetes audit policy: keep volume sane, catch the dangerous verbs
apiVersion: audit.k8s.io/v1
kind: Policy
rules:
  - level: None
    resources: [{ group: "", resources: ["events"] }]
  - level: RequestResponse
    resources: [{ group: "", resources: ["pods/exec", "pods/attach", "pods/portforward"] }]
  - level: RequestResponse
    resources: [{ group: "rbac.authorization.k8s.io" }]
  - level: Metadata
    resources: [{ group: "", resources: ["secrets", "configmaps"] }]   # never log secret bodies
  - level: Metadata</pre>
<blockquote>💡 מהשטח: תריץ את כל חבילת ה-regression של Atomic באופן מתוזמן, לא רק כשנוצר חוק. עדכוני סוכן EDR, טבלת לוגים ששינתה שם או parser שהשתנה שוברים חוקים בשקט יותר פעמים ממה שתוקפים מתחמקים מהם.</blockquote>`
        )
      }
    ],
    diagram: `threat intel / incident / red team
        │
        ▼
 ATT&CK technique ──▶ data source present? ──no──▶ fix collection first
        │ yes
        ▼
 Sigma rule (Git, PR) ─▶ sigma check ─▶ convert (backend + pipeline)
        │
        ▼
 unit tests (match / nomatch) ─▶ 7-day backtest ─▶ Atomic test in lab
        │
        ▼
 experimental -> test -> stable ─▶ SOC queue ─▶ precision & FP feedback ─┐
        ▲                                                               │
        └──────────────────────────── tune / retire ◀───────────────────┘`,
    handsOn: [
      { cmd: "pip install sigma-cli && sigma plugin list", what: T("Install sigma-cli and see the available backends (Splunk, Kusto, Elasticsearch, and more) and pipelines.", "מתקין את sigma-cli ומראה את ה-backends הזמינים (Splunk, Kusto, Elasticsearch ועוד) ואת ה-pipelines.") },
      { cmd: "git clone --depth 1 https://github.com/SigmaHQ/sigma && sigma plugin install splunk && sigma convert -t splunk -p sysmon sigma/rules/windows/process_creation/proc_creation_win_powershell_base64_encoded_cmd.yml", what: T("Convert a real community rule to SPL and read the output. If the file name changed upstream, pick any rule under rules/windows/process_creation.", "ממיר חוק אמיתי מהקהילה ל-SPL ומאפשר לקרוא את הפלט. אם שם הקובץ השתנה, בחר כל חוק תחת rules/windows/process_creation.") },
      { cmd: "Invoke-AtomicTest T1059.001 -ShowDetailsBrief", what: T("On a lab Windows VM with Invoke-AtomicRedTeam installed: list the PowerShell technique tests before running any of them.", "על VM של Windows במעבדה עם Invoke-AtomicRedTeam מותקן: מציג את הבדיקות של טכניקת ה-PowerShell לפני שמריצים אחת מהן.") },
      { cmd: "aws cloudtrail get-event-selectors --trail-name org-trail", what: T("Check whether S3 data events are enabled on your trail: without them, detections for data theft from buckets have nothing to read.", "בודק אם data events של S3 מופעלים ב-trail שלך. בלעדיהם ל-detections של גניבת data מ-buckets אין מה לקרוא.") }
    ],
    mnemonic: T(
      "Technique, Telemetry, Test, Tune: no rule ships until the test smoke made it beep.",
      "טכניקה, telemetry, בדיקה, כיוונון: שום חוק לא יוצא עד שעשן הבדיקה גרם לו לצפצף."
    ),
    pitfalls: [
      T("Writing rules for data you don't collect. The rule deploys green and never fires; check the data source exists on most assets before writing logic.", "לכתוב חוקים על data שאתה לא אוסף. החוק עולה ירוק ואף פעם לא נדלק. ודא שה-data source קיים ברוב הנכסים לפני שאתה כותב לוגיקה."),
      T("Measuring coverage as 'number of ATT&CK cells with a rule'. Count only techniques with a rule that passed a test on your data recently.", "למדוד כיסוי כ'מספר התאים ב-ATT&CK שיש להם חוק'. ספור רק טכניקות שיש להן חוק שעבר לאחרונה בדיקה על ה-data שלך."),
      T("Tuning with broad allowlists (a whole user group, a process name). The attacker who lands as that user or renames a binary walks past; filter on narrow, stable attributes.", "לכוונן עם allowlists רחבים (קבוצת משתמשים שלמה, שם של תהליך). תוקף שנכנס בתור המשתמש הזה או משנה שם ל-binary עובר בלי בעיה. סנן לפי מאפיינים צרים ויציבים."),
      T("Running Atomic Red Team without telling the SOC or on production machines. The tests do real attacker actions.", "להריץ Atomic Red Team בלי לעדכן את ה-SOC, או על מכונות פרודקשן. הבדיקות מבצעות פעולות תוקף אמיתיות.")
    ],
    interview: [
      {
        q: T("How do you know a detection actually works?", "איך אתה יודע ש-detection באמת עובד?"),
        a: T("Three proofs: it matches positive test events and not negative ones in unit tests; a backtest over a week of real data stays under an alert budget; and an emulation (Atomic Red Team or a purple-team exercise) on a lab host produces exactly one alert end to end in the SIEM. Then I keep re-running the emulation on a schedule, because agent and schema changes break rules silently.", "שלוש הוכחות: ב-unit tests הוא תופס אירועי בדיקה חיוביים ולא תופס שליליים; backtest על שבוע של data אמיתי נשאר מתחת לתקציב ההתראות; ואמולציה (Atomic Red Team או תרגיל purple team) על מכונת מעבדה מייצרת alert אחד בדיוק, מקצה לקצה, ב-SIEM. אחר כך אני ממשיך להריץ את האמולציה באופן מתוזמן, כי שינויים בסוכן וב-schema שוברים חוקים בשקט.")
      },
      {
        q: T("Why write rules in Sigma instead of directly in your SIEM's language?", "למה לכתוב חוקים ב-Sigma ולא ישירות בשפה של ה-SIEM שלך?"),
        a: T("Portability (SIEM migrations, MSSPs, multiple backends), access to thousands of community rules, a reviewable YAML format with ATT&CK tags and documented false positives, and tooling for linting and CI. The trade-off: complex correlations and stateful logic often still need native queries, and you must check each backend's converted output.", "ניידות (מעבר בין SIEM-ים, MSSP, כמה backends), גישה לאלפי חוקים של הקהילה, פורמט YAML שקל לעשות לו review עם תגיות ATT&CK ותיעוד של false positives, וכלים ל-lint ול-CI. המחיר: קורלציות מורכבות ולוגיקה עם state עדיין דורשות לעתים קרובות שאילתות native, וחייבים לבדוק את הפלט המומר של כל backend.")
      }
    ],
    quiz: [
      {
        q: T("What does a Sigma processing pipeline (e.g. -p sysmon) do during conversion?", "מה עושה processing pipeline של Sigma (למשל -p sysmon) בזמן ההמרה?"),
        options: [T("Runs the rule against live data", "מריץ את החוק על data חי"), T("Maps generic Sigma fields and log sources to the field and table names of your actual data", "ממפה את השדות ומקורות הלוגים הגנריים של Sigma לשמות השדות והטבלאות של ה-data שלך בפועל"), T("Encrypts the rule", "מצפין את החוק"), T("Assigns ATT&CK tags automatically", "מוסיף תגיות ATT&CK אוטומטית")],
        answer: 1,
        explain: T("The backend picks the query language; the pipeline adapts field names and log sources to how your data is actually stored.", "ה-backend בוחר את שפת השאילתות; ה-pipeline מתאים את שמות השדות ומקורות הלוגים לאופן שבו ה-data שלך באמת שמור.")
      },
      {
        q: T("A new rule for kubectl exec into Pods never fires, even during a test. What is the most likely cause?", "חוק חדש ל-kubectl exec לתוך Pod-ים אף פעם לא נדלק, גם לא בזמן בדיקה. מה הסיבה הכי סבירה?"),
        options: [T("Kubernetes doesn't support exec", "Kubernetes לא תומך ב-exec"), T("Sigma can't express it", "Sigma לא יכול לבטא את זה"), T("The audit policy doesn't log pods/exec, or audit logs aren't shipped to the SIEM", "ה-audit policy לא רושם את pods/exec, או שה-audit logs לא נשלחים ל-SIEM"), T("The rule level is too low", "רמת החוק נמוכה מדי")],
        answer: 2,
        explain: T("Data first: if pods/exec isn't in the audit log, or the log never reaches the SIEM, no rule logic can help.", "קודם ה-data: אם pods/exec לא נמצא ב-audit log, או שהלוג לא מגיע ל-SIEM, שום לוגיקה בחוק לא תעזור.")
      },
      {
        q: T("Which coverage claim is the most trustworthy?", "איזו טענת כיסוי הכי אמינה?"),
        options: [T("'80% of ATT&CK cells have a rule'", "'ל-80% מהתאים ב-ATT&CK יש חוק'"), T("'We bought an XDR, so we cover everything'", "'קנינו XDR, אז אנחנו מכוסים בהכול'"), T("'We have 2,000 rules enabled'", "'יש לנו 2,000 חוקים פעילים'"), T("'35 of our 40 priority techniques have a rule that passed an emulation test this quarter'", "'ל-35 מתוך 40 הטכניקות בעדיפות שלנו יש חוק שעבר בדיקת אמולציה ברבעון הזה'")],
        answer: 3,
        explain: T("Only tested, recent, prioritized coverage reflects what will actually fire. Rule counts and heatmaps measure effort, not protection.", "רק כיסוי שנבדק לאחרונה ומתועדף משקף מה באמת יידלק. ספירת חוקים ו-heatmaps מודדות מאמץ, לא הגנה.")
      },
      {
        q: T("Why include OriginalFileName in a PowerShell detection?", "למה לכלול את OriginalFileName ב-detection של PowerShell?"),
        options: [T("To catch a renamed powershell.exe", "כדי לתפוס powershell.exe ששינו לו את השם"), T("To make the query faster", "כדי שהשאילתה תהיה מהירה יותר"), T("It is required by Sigma", "Sigma דורש את זה"), T("To reduce log ingestion cost", "כדי להוריד את עלות ה-ingest של הלוגים")],
        answer: 0,
        explain: T("OriginalFileName comes from the PE header and survives a file rename, a common trick to evade Image|endswith matches.", "OriginalFileName מגיע מה-PE header ונשאר גם אחרי שינוי שם של הקובץ, טריק נפוץ כדי לעקוף התאמות של Image|endswith.")
      }
    ],
    related: ["sec-soc-operations", "sec-detection-platform", "sec-edr-deep", "k8s-events-audit", "pr-security-ops"]
  });

  // ------------------------------------------------------------------ 4. Vulnerability management at scale
  INFRA.lessons.push({
    id: "sec-vuln-management",
    track: "security",
    order: 4,
    icon: "🩹",
    level: 3,
    minutes: 17,
    title: T("Vulnerability management at scale: CVSS 4.0, EPSS, KEV and patch pipelines", "ניהול פגיעויות בקנה מידה: CVSS 4.0, EPSS, KEV ו-patch pipelines"),
    tldr: T(
      "You will always have thousands of open CVEs; the job is to fix the few that matter fast and the rest on a schedule. Rank by exploitation (KEV, EPSS) times exposure times asset criticality, not by CVSS alone; fix most findings by rebuilding images and rolling node/OS images through an automated pipeline; track exceptions with expiry; and measure time-to-remediate and SLA compliance.",
      "תמיד יהיו לך אלפי CVEs פתוחים; התפקיד הוא לתקן מהר את המעטים שחשובים, ואת השאר לפי לוח זמנים. מדרגים לפי ניצול בפועל (KEV, EPSS) כפול חשיפה כפול קריטיות הנכס, ולא לפי CVSS לבד; מתקנים את רוב הממצאים על ידי בנייה מחדש של images והחלפה של images של nodes ומערכות הפעלה דרך pipeline אוטומטי; מנהלים חריגות עם תאריך תפוגה; ומודדים זמן תיקון ועמידה ב-SLA."
    ),
    analogy: T(
      "A city's building inspection department. CVSS is how bad a defect could be in theory (a cracked load-bearing wall scores high). EPSS is the weather forecast: how likely a storm hits that kind of crack this month. KEV is the list of buildings that have already collapsed from this exact defect somewhere. Asset criticality is whether the building is a hospital or a shed. A good inspector sends crews to the cracked hospital in storm season first, not to every shed with a high theoretical score.",
      "מחלקת הפיקוח על בניינים בעירייה. CVSS אומר כמה ליקוי יכול להיות חמור בתיאוריה (סדק בקיר נושא מקבל ציון גבוה). EPSS הוא תחזית מזג האוויר: מה הסיכוי שסערה תפגע בסדק מהסוג הזה החודש. KEV היא רשימת הבניינים שכבר קרסו בגלל הליקוי הזה בדיוק, איפשהו. קריטיות הנכס היא השאלה אם זה בית חולים או מחסן. מפקח טוב שולח צוותים קודם לבית החולים הסדוק בעונת הסערות, ולא לכל מחסן עם ציון תיאורטי גבוה."
    ),
    sections: [
      {
        h: T("CVSS v3.1 vs v4.0: what changed and what it still isn't", "CVSS v3.1 מול v4.0: מה השתנה ומה הוא עדיין לא"),
        body: T(
          `<p>CVSS measures <strong>severity</strong> of a vulnerability in isolation. It is not risk. Version 4.0 (FIRST, November 2023) fixed some v3.1 pain points:</p>
<table>
<tr><th>Area</th><th>v3.1</th><th>v4.0</th></tr>
<tr><td>Typical critical vector</td><td><code>AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:H</code> = 9.8</td><td><code>AV:N/AC:L/AT:N/PR:N/UI:N/VC:H/VI:H/VA:H/SC:N/SI:N/SA:N</code> = 9.3</td></tr>
<tr><td>Scope</td><td><code>S:U/C</code>, confusing</td><td>removed; impact split into the <em>vulnerable</em> system (VC/VI/VA) and <em>subsequent</em> systems (SC/SI/SA)</td></tr>
<tr><td>Preconditions</td><td>folded into Attack Complexity</td><td>new <strong>Attack Requirements</strong> (AT): a race condition or a non-default config</td></tr>
<tr><td>User interaction</td><td>None / Required</td><td>None / Passive / Active</td></tr>
<tr><td>Threat</td><td>Temporal metrics, rarely used</td><td><strong>Exploit Maturity</strong> (Attacked / POC / Unreported); names make it explicit: CVSS-B, CVSS-BT, CVSS-BE, CVSS-BTE</td></tr>
<tr><td>Extras</td><td>none</td><td>Supplemental metrics (Safety, Automatable, Recovery, ...) that don't change the score</td></tr>
</table>
<p>What both versions still miss: whether anyone is exploiting it, whether the vulnerable code is reachable in <em>your</em> deployment, and whether the asset matters. Most scanners show the vendor's or NVD's <strong>base</strong> score (CVSS-B), which is the worst-case number.</p>
<blockquote>💡 Real world: the CVE pipeline itself is fragile. NVD has had an enrichment backlog since 2024, and in April 2025 the contract funding MITRE's CVE program nearly lapsed before a last-minute extension. Mature programs pull from several sources (vendor advisories, OSV, GitHub Advisories, distro trackers), not NVD alone.</blockquote>`,
          `<p>CVSS מודד את <strong>החומרה</strong> של פגיעות בפני עצמה. זה לא סיכון. גרסה 4.0 (של FIRST, נובמבר 2023) תיקנה כמה כאבים של v3.1:</p>
<table>
<tr><th>תחום</th><th>v3.1</th><th>v4.0</th></tr>
<tr><td>וקטור critical טיפוסי</td><td><code>AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:H</code> = 9.8</td><td><code>AV:N/AC:L/AT:N/PR:N/UI:N/VC:H/VI:H/VA:H/SC:N/SI:N/SA:N</code> = 9.3</td></tr>
<tr><td>Scope</td><td><code>S:U/C</code>, מבלבל</td><td>הוסר; ההשפעה מפוצלת למערכת ה<em>פגיעה</em> (VC/VI/VA) ולמערכות ה<em>המשך</em> (SC/SI/SA)</td></tr>
<tr><td>תנאים מוקדמים</td><td>מקופלים בתוך Attack Complexity</td><td>מדד חדש של <strong>Attack Requirements</strong> (AT): race condition או קונפיגורציה לא דיפולטית</td></tr>
<tr><td>פעולת משתמש</td><td>None / Required</td><td>None / Passive / Active</td></tr>
<tr><td>איום</td><td>Temporal metrics, כמעט לא בשימוש</td><td><strong>Exploit Maturity</strong> (Attacked / POC / Unreported); השמות מבהירים מה נכלל: CVSS-B, CVSS-BT, CVSS-BE, CVSS-BTE</td></tr>
<tr><td>תוספות</td><td>אין</td><td>Supplemental metrics (Safety, Automatable, Recovery ועוד) שלא משנים את הציון</td></tr>
</table>
<p>מה ששתי הגרסאות עדיין לא אומרות: האם מישהו מנצל את זה, האם הקוד הפגיע נגיש בפריסה <em>שלך</em>, והאם הנכס חשוב. רוב הסורקים מציגים את ציון ה-<strong>base</strong> של היצרן או של NVD (CVSS-B), שהוא המספר של התרחיש הגרוע.</p>
<blockquote>💡 מהשטח: גם ה-pipeline של ה-CVEs עצמו שביר. ל-NVD יש backlog בהעשרה מאז 2024, ובאפריל 2025 החוזה שמממן את תוכנית ה-CVE של MITRE כמעט פקע עד שהוארך ברגע האחרון. תוכניות בשלות מושכות מכמה מקורות (advisories של יצרנים, OSV, GitHub Advisories, trackers של ההפצות), ולא רק מ-NVD.</blockquote>`
        )
      },
      {
        h: T("EPSS, KEV and reachability: the signals that change the order", "EPSS, KEV ו-reachability: הסיגנלים שמשנים את הסדר"),
        body: T(
          `<ul>
<li><strong>EPSS</strong> (FIRST): a daily, data-driven probability (0 to 1) that a CVE sees exploitation activity in the next 30 days, plus a percentile. The large majority of CVEs score below 0.01; a small tail scores very high.</li>
<li><strong>CISA KEV</strong>: a curated catalog of CVEs with confirmed exploitation in the wild, about 1,800 entries by late 2026, each with <code>dateAdded</code>, a <code>dueDate</code> (US federal agencies must remediate by it) and <code>knownRansomwareCampaignUse</code>. Small enough that "zero KEV CVEs on internet-facing assets" is an achievable goal.</li>
<li><strong>Reachability</strong>: is the vulnerable package loaded at runtime, is the vulnerable function called, is the port exposed? Answered by SCA call-graph analysis, runtime (eBPF) "package in use" data, and network exposure from your cloud inventory.</li>
<li><strong>VEX</strong> (Vulnerability Exploitability eXchange): a machine-readable statement "CVE-X is <code>not_affected</code> in product Y because the vulnerable code is not present". Scanners like Trivy can consume it, so a justified "not affected" stops reappearing in every scan.</li>
</ul>
<pre>$ curl -s "https://api.first.org/data/v1/epss?cve=CVE-2021-44228"
{"status":"OK", ..., "data":[{"cve":"CVE-2021-44228","epss":"0.999990000",
  "percentile":"1.000000000","date":"2026-12-12"}]}

$ curl -s https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json \\
  | jq '.vulnerabilities[] | select(.cveID=="CVE-2021-44228") | {dateAdded, dueDate, knownRansomwareCampaignUse}'
{ "dateAdded": "2021-12-10", "dueDate": "2021-12-24", "knownRansomwareCampaignUse": "Known" }</pre>
<blockquote>⚠️ Production tip: EPSS is a probability across the whole internet, not for your host. Use it to rank the long tail, never to dismiss a KEV entry or a CVE in a service you know is targeted.</blockquote>`,
          `<ul>
<li><strong>EPSS</strong> (של FIRST): הסתברות יומית מבוססת data (בין 0 ל-1) ש-CVE יראה פעילות ניצול ב-30 הימים הקרובים, ועוד אחוזון. הרוב הגדול של ה-CVEs מקבל פחות מ-0.01; זנב קטן מקבל ציון גבוה מאוד.</li>
<li><strong>CISA KEV</strong>: קטלוג מנוהל של CVEs עם ניצול מאומת בשטח, כ-1,800 רשומות בסוף 2026, לכל אחת <code>dateAdded</code>, <code>dueDate</code> (סוכנויות פדרליות בארה"ב חייבות לתקן עד אליו) ו-<code>knownRansomwareCampaignUse</code>. הקטלוג קטן מספיק כדי ש"אפס CVEs מ-KEV על נכסים שפונים לאינטרנט" יהיה יעד בר השגה.</li>
<li><strong>Reachability</strong>: האם החבילה הפגיעה נטענת בזמן ריצה, האם הפונקציה הפגיעה נקראת, האם ה-port חשוף? עונים על זה עם ניתוח call graph של SCA, עם data של "חבילה בשימוש" מזמן ריצה (eBPF), ועם החשיפה לרשת מתוך ה-inventory של הענן.</li>
<li><strong>VEX</strong> (Vulnerability Exploitability eXchange): הצהרה קריאה למכונה בנוסח "CVE-X הוא <code>not_affected</code> במוצר Y כי הקוד הפגיע לא קיים בו". סורקים כמו Trivy יודעים לצרוך אותה, כך ש"לא מושפע" מנומק מפסיק לחזור בכל סריקה.</li>
</ul>
<pre>$ curl -s "https://api.first.org/data/v1/epss?cve=CVE-2021-44228"
{"status":"OK", ..., "data":[{"cve":"CVE-2021-44228","epss":"0.999990000",
  "percentile":"1.000000000","date":"2026-12-12"}]}

$ curl -s https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json \\
  | jq '.vulnerabilities[] | select(.cveID=="CVE-2021-44228") | {dateAdded, dueDate, knownRansomwareCampaignUse}'
{ "dateAdded": "2021-12-10", "dueDate": "2021-12-24", "knownRansomwareCampaignUse": "Known" }</pre>
<blockquote>⚠️ טיפ לפרודקשן: EPSS הוא הסתברות על פני כל האינטרנט, לא עבור המכונה שלך. השתמש בו כדי לדרג את הזנב הארוך, ואף פעם לא כדי לבטל רשומה מ-KEV או CVE בשירות שאתה יודע שמכוונים אליו.</blockquote>`
        )
      },
      {
        h: T("A prioritization formula and SLAs you can defend", "נוסחת תעדוף ו-SLAs שאפשר להגן עליהם"),
        body: T(
          `<p>Make the ranking explicit and code it, so nobody argues CVE by CVE. One workable model:</p>
<pre>exploit  = 1.0 if in KEV
           0.7 if EPSS &gt;= 0.10 or vendor says "exploited"
           0.4 if public PoC
           0.1 otherwise
exposure = 1.0 internet-facing | 0.6 reachable from corp network | 0.3 isolated / not loaded
asset    = 1.0 crown jewels (payments, identity, CI signing) | 0.6 prod | 0.3 non-prod
severity = CVSS base / 10

risk = exploit x exposure x asset x (0.5 + 0.5 x severity)</pre>
<table>
<tr><th>Bucket</th><th>Example</th><th>SLA (fix or mitigate)</th></tr>
<tr><td>Emergency (risk ≥ 0.6)</td><td>KEV, internet-facing, prod</td><td>48-72 hours, page the owner</td></tr>
<tr><td>High (0.3 to 0.6)</td><td>high EPSS on internal prod service</td><td>14 days</td></tr>
<tr><td>Medium (0.1 to 0.3)</td><td>critical CVSS, no exploitation signal</td><td>30-60 days</td></tr>
<tr><td>Low (&lt; 0.1)</td><td>everything else</td><td>next scheduled image/OS refresh (≤ 90 days)</td></tr>
</table>
<p>Pair SLAs with a <strong>mitigation path</strong>: if a fix doesn't exist yet, a WAF rule, disabling the feature, a NetworkPolicy or removing internet exposure stops the clock with a documented compensating control (see the principal-level security-ops lesson for the simpler P0 to P3 version of this table).</p>
<blockquote>💡 Real world: the numbers above are a starting point, not a standard. What matters is that the model is written down, versioned, applied by a script to every finding, and reviewed after each real incident.</blockquote>`,
          `<p>תעשה את הדירוג מפורש ותכתוב אותו כקוד, כדי שאף אחד לא יתווכח על כל CVE בנפרד. מודל אחד שעובד:</p>
<pre>exploit  = 1.0 if in KEV
           0.7 if EPSS &gt;= 0.10 or vendor says "exploited"
           0.4 if public PoC
           0.1 otherwise
exposure = 1.0 internet-facing | 0.6 reachable from corp network | 0.3 isolated / not loaded
asset    = 1.0 crown jewels (payments, identity, CI signing) | 0.6 prod | 0.3 non-prod
severity = CVSS base / 10

risk = exploit x exposure x asset x (0.5 + 0.5 x severity)</pre>
<table>
<tr><th>קטגוריה</th><th>דוגמה</th><th>SLA (תיקון או מיטיגציה)</th></tr>
<tr><td>חירום (risk ≥ 0.6)</td><td>ב-KEV, פונה לאינטרנט, prod</td><td>48-72 שעות, מקפיצים את הבעלים</td></tr>
<tr><td>גבוה (0.3 עד 0.6)</td><td>EPSS גבוה על שירות prod פנימי</td><td>14 יום</td></tr>
<tr><td>בינוני (0.1 עד 0.3)</td><td>CVSS קריטי, בלי סיגנל של ניצול</td><td>30-60 יום</td></tr>
<tr><td>נמוך (&lt; 0.1)</td><td>כל השאר</td><td>הרענון המתוזמן הבא של ה-image או מערכת ההפעלה (עד 90 יום)</td></tr>
</table>
<p>מצמידים ל-SLAs גם <strong>מסלול מיטיגציה</strong>: אם עדיין אין תיקון, חוק WAF, כיבוי הפיצ'ר, NetworkPolicy או הסרת החשיפה לאינטרנט עוצרים את השעון עם בקרה מפצה מתועדת (בשיעור ה-security ops ברמת principal יש גרסה פשוטה יותר של הטבלה, עם P0 עד P3).</p>
<blockquote>💡 מהשטח: המספרים למעלה הם נקודת התחלה, לא תקן. מה שחשוב הוא שהמודל כתוב, מנוהל בגרסאות, מופעל על ידי סקריפט על כל ממצא, ונבדק מחדש אחרי כל אירוע אמיתי.</blockquote>`
        )
      },
      {
        h: T("Containers and OS: fix by rebuilding, through a pipeline", "קונטיינרים ומערכות הפעלה: מתקנים על ידי בנייה מחדש, דרך pipeline"),
        body: T(
          `<p>At scale you almost never "patch a server". You <strong>rebuild the artifact and roll it out</strong>:</p>
<ul>
<li><strong>Container images</strong>: scan in CI and in the registry (new CVEs appear for images you built last month). Deduplicate findings by <strong>image digest</strong>, not by Pod: 300 Pods of one digest are one fix. Most findings live in the base image, so a minimal, frequently rebuilt base (distroless, Wolfi/Chainguard, slim) plus Renovate/Dependabot bumping the base tag removes the bulk.</li>
<li><strong>Nodes and VMs</strong>: bake golden images (Packer, EC2 Image Builder, Azure Image Builder) on a weekly cadence; roll Kubernetes node pools to the new image (managed node image upgrades, Karpenter drift, AKS node OS auto-upgrade channels). For long-lived VMs: unattended-upgrades / dnf-automatic, AWS Systems Manager Patch Manager, Azure Update Manager, and a controlled reboot strategy (kured for Kubernetes nodes).</li>
<li><strong>Language dependencies</strong>: lockfile bumps via bots, auto-merge for patch versions with green tests.</li>
</ul>
<pre># CI gate: fail only on what is fixable and serious
trivy image --severity HIGH,CRITICAL --ignore-unfixed --exit-code 1 \\
  --vex ./vex/openvex.json registry.internal/shop/checkout@sha256:4f1c...

# same idea with Grype
grype registry.internal/shop/checkout@sha256:4f1c... --only-fixed --fail-on high

# full report (all severities) goes to the vuln platform, not to the developer's face
trivy image --format json -o checkout.trivy.json registry.internal/shop/checkout@sha256:4f1c...</pre>
<blockquote>⚠️ Production tip: a scanner on the registry finds the CVE; it doesn't tell you which clusters still run that digest. Join scan results with runtime inventory (what is actually deployed, where, exposed how) or you will prioritize images nobody runs.</blockquote>`,
          `<p>בקנה מידה גדול כמעט אף פעם לא "מתקנים שרת". <strong>בונים מחדש את ה-artifact ומפיצים אותו</strong>:</p>
<ul>
<li><strong>Images של קונטיינרים</strong>: סורקים ב-CI וגם ב-registry (CVEs חדשים מתגלים ב-images שבנית לפני חודש). מאחדים ממצאים לפי <strong>image digest</strong>, לא לפי Pod: 300 Pod-ים של אותו digest הם תיקון אחד. רוב הממצאים יושבים ב-base image, אז base מינימלי שנבנה מחדש לעתים קרובות (distroless, Wolfi/Chainguard, slim), יחד עם Renovate או Dependabot שמקדמים את התג של ה-base, מורידים את רוב הכמות.</li>
<li><strong>Nodes ו-VMs</strong>: אופים golden images (Packer, EC2 Image Builder, Azure Image Builder) בקצב שבועי; מחליפים את ה-node pools של Kubernetes ל-image החדש (שדרוגי node image מנוהלים, drift של Karpenter, ערוצי השדרוג האוטומטי של מערכת ההפעלה ב-AKS). ל-VMs ארוכי חיים: unattended-upgrades או dnf-automatic, AWS Systems Manager Patch Manager, Azure Update Manager, ואסטרטגיית reboot מבוקרת (kured ל-nodes של Kubernetes).</li>
<li><strong>תלויות של שפות</strong>: קידום lockfiles דרך bots, עם auto-merge לגרסאות patch כשהבדיקות ירוקות.</li>
</ul>
<pre># CI gate: fail only on what is fixable and serious
trivy image --severity HIGH,CRITICAL --ignore-unfixed --exit-code 1 \\
  --vex ./vex/openvex.json registry.internal/shop/checkout@sha256:4f1c...

# same idea with Grype
grype registry.internal/shop/checkout@sha256:4f1c... --only-fixed --fail-on high

# full report (all severities) goes to the vuln platform, not to the developer's face
trivy image --format json -o checkout.trivy.json registry.internal/shop/checkout@sha256:4f1c...</pre>
<blockquote>⚠️ טיפ לפרודקשן: סורק על ה-registry מוצא את ה-CVE; הוא לא אומר לך באילו clusters ה-digest הזה עדיין רץ. חבר את תוצאות הסריקה ל-inventory של זמן ריצה (מה באמת פרוס, איפה, ואיך הוא חשוף), אחרת תתעדף images שאף אחד לא מריץ.</blockquote>`
        )
      },
      {
        h: T("Exceptions, risk acceptance and the metrics", "חריגות, קבלת סיכון והמדדים"),
        body: T(
          `<p>Some findings can't be fixed on time: no patch exists, the fix breaks a vendor appliance, the system is being decommissioned. Handle them as <strong>time-boxed exceptions</strong>, never as silent ignores:</p>
<pre># exceptions/CVE-2025-XXXXX-legacy-billing.yaml
cve: CVE-2025-XXXXX
asset: legacy-billing (vm group)
reason: vendor appliance, patch scheduled in vendor release 7.4
compensating_controls:
  - no internet exposure (SG allows 10.20.0.0/16 only)
  - WAF virtual patch rule 100231 in block mode
risk_owner: director-of-payments     # a person who can accept business risk
approved_by: security-risk-review
expires: 2027-02-28                  # scanner re-opens the finding after this date</pre>
<table>
<tr><th>Metric</th><th>Definition</th><th>Healthy looks like</th></tr>
<tr><td>MTTR (remediate) per bucket</td><td>median days from first detection to fixed, per risk bucket</td><td>emergency in days, not weeks</td></tr>
<tr><td>SLA compliance</td><td>% of findings closed within SLA, per team</td><td>&gt; 90% for emergency and high</td></tr>
<tr><td>KEV exposure</td><td>open KEV CVEs on internet-facing assets</td><td>0, and time-to-zero after a new KEV entry</td></tr>
<tr><td>Age of the oldest critical</td><td>max days open</td><td>no surprises older than the SLA</td></tr>
<tr><td>Exceptions</td><td>count, and how many expired without renewal</td><td>small and shrinking</td></tr>
<tr><td>Scan coverage</td><td>% of running images / hosts scanned in the last 24 h</td><td>near 100%; unscanned assets are invisible risk</td></tr>
</table>
<blockquote>💡 Real world: "number of open vulnerabilities" is the worst headline metric. It goes up every time you add a scanner or a CVE feed improves. Report remediation speed for what matters, and coverage.</blockquote>`,
          `<p>חלק מהממצאים אי אפשר לתקן בזמן: אין עדיין patch, התיקון שובר appliance של יצרן, המערכת בדרך להיסגר. מטפלים בהם כ-<strong>חריגות מוגבלות בזמן</strong>, אף פעם לא כהתעלמות שקטה:</p>
<pre># exceptions/CVE-2025-XXXXX-legacy-billing.yaml
cve: CVE-2025-XXXXX
asset: legacy-billing (vm group)
reason: vendor appliance, patch scheduled in vendor release 7.4
compensating_controls:
  - no internet exposure (SG allows 10.20.0.0/16 only)
  - WAF virtual patch rule 100231 in block mode
risk_owner: director-of-payments     # a person who can accept business risk
approved_by: security-risk-review
expires: 2027-02-28                  # scanner re-opens the finding after this date</pre>
<table>
<tr><th>מדד</th><th>הגדרה</th><th>איך נראה מצב בריא</th></tr>
<tr><td>MTTR (תיקון) לכל קטגוריה</td><td>חציון הימים מהזיהוי הראשון ועד התיקון, לכל קטגוריית סיכון</td><td>חירום בימים, לא בשבועות</td></tr>
<tr><td>עמידה ב-SLA</td><td>אחוז הממצאים שנסגרו בתוך ה-SLA, לכל צוות</td><td>מעל 90% בחירום ובגבוה</td></tr>
<tr><td>חשיפה ל-KEV</td><td>CVEs פתוחים מ-KEV על נכסים שפונים לאינטרנט</td><td>0, ומדידה של הזמן עד אפס אחרי רשומת KEV חדשה</td></tr>
<tr><td>הגיל של ה-critical הכי ישן</td><td>מקסימום ימים פתוח</td><td>אין הפתעות ישנות יותר מה-SLA</td></tr>
<tr><td>חריגות</td><td>כמה יש, וכמה פגו בלי חידוש</td><td>מעט, ומצטמצם</td></tr>
<tr><td>כיסוי סריקה</td><td>אחוז ה-images וה-hosts שרצים ונסרקו ב-24 השעות האחרונות</td><td>קרוב ל-100%; נכסים שלא נסרקו הם סיכון בלתי נראה</td></tr>
</table>
<blockquote>💡 מהשטח: "מספר הפגיעויות הפתוחות" הוא מדד הכותרת הכי גרוע. הוא עולה בכל פעם שמוסיפים סורק או שפיד CVE משתפר. תדווח על מהירות התיקון של מה שחשוב, ועל כיסוי.</blockquote>`
        )
      }
    ],
    handsOn: [
      { cmd: "trivy image --severity HIGH,CRITICAL --ignore-unfixed nginx:1.25", what: T("Scan an older public image and count fixable High/Critical findings; then scan nginx:stable-alpine or a distroless image and compare.", "סורק image ציבורי ישן וסופר ממצאי High ו-Critical שיש להם תיקון; אחר כך סרוק את nginx:stable-alpine או image של distroless והשווה.") },
      { cmd: "grype nginx:1.25 --only-fixed -o table | head -20", what: T("The same scan with Grype: compare the counts with Trivy (different vulnerability databases and matching rules give different numbers).", "אותה סריקה עם Grype: השווה את הכמויות מול Trivy (מאגרי פגיעויות וחוקי התאמה שונים נותנים מספרים שונים).") },
      { cmd: "curl -s \"https://api.first.org/data/v1/epss?cve=CVE-2021-44228,CVE-2024-3094\" | jq '.data[] | {cve, epss, percentile}'", what: T("Look up EPSS scores for two famous CVEs (Log4Shell and the xz backdoor).", "בודק ציוני EPSS לשני CVEs מפורסמים (Log4Shell והדלת האחורית ב-xz).") },
      { cmd: "curl -s https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json | jq '.count, ([.vulnerabilities[] | select(.dateAdded >= \"2026-11-01\")] | length)'", what: T("Pull the KEV feed: total entries and how many were added since November 1. Join this list with your scanner output to find KEV exposure.", "מושך את הפיד של KEV: כמה רשומות יש בסך הכול וכמה נוספו מאז 1 בנובמבר. חבר את הרשימה לפלט של הסורק שלך כדי למצוא חשיפה ל-KEV.") }
    ],
    mnemonic: T(
      "Exploited, Exposed, Essential: fix the three-E findings first, rebuild for the rest.",
      "מנוצל, חשוף, חיוני: קודם מתקנים את הממצאים שעונים על שלושתם, ואת השאר פותרים בבנייה מחדש."
    ),
    pitfalls: [
      T("Ranking by CVSS alone. Thousands of 'criticals' with no exploitation signal bury the handful of KEV entries on internet-facing services.", "לדרג רק לפי CVSS. אלפי 'קריטיים' בלי שום סיגנל של ניצול קוברים את הקומץ של רשומות KEV על שירותים שפונים לאינטרנט."),
      T("Counting findings per Pod or per host instead of per image digest / golden image. The backlog looks 100x worse than the real amount of work.", "לספור ממצאים לכל Pod או לכל host במקום לכל image digest או golden image. ה-backlog נראה גרוע פי 100 מכמות העבודה האמיתית."),
      T("Exceptions without an expiry date or a named risk owner. They become permanent, invisible holes.", "חריגות בלי תאריך תפוגה או בעלים של הסיכון עם שם. הן הופכות לחורים קבועים ובלתי נראים."),
      T("Failing CI on every unfixed CVE. Developers can't fix what has no patch, so they learn to bypass the gate; block on fixable and serious only.", "להכשיל את ה-CI על כל CVE שאין לו תיקון. מפתחים לא יכולים לתקן מה שאין לו patch, אז הם לומדים לעקוף את ה-gate. חסום רק על מה שחמור ויש לו תיקון.")
    ],
    interview: [
      {
        q: T("You have 40,000 open CVE findings across the company. Where do you start?", "יש לך 40,000 ממצאי CVE פתוחים בכל החברה. מאיפה אתה מתחיל?"),
        a: T("Deduplicate by image digest and golden image to see the real number of fixes. Enrich with KEV, EPSS, runtime reachability and exposure from the cloud inventory, plus asset criticality from tags. Fix KEV on internet-facing assets as an emergency. Then attack volume structurally: move to minimal, auto-rebuilt base images and a weekly node-image pipeline, which closes most findings without per-CVE work. Put SLAs per bucket, time-boxed exceptions, and report MTTR and SLA compliance rather than open counts.", "מאחדים לפי image digest ולפי golden image כדי לראות את המספר האמיתי של התיקונים. מעשירים ב-KEV, EPSS, reachability בזמן ריצה וחשיפה מתוך ה-inventory של הענן, ובקריטיות הנכס מתוך התגיות. מתקנים KEV על נכסים שפונים לאינטרנט כמצב חירום. אחר כך תוקפים את הכמות בצורה מבנית: מעבר ל-base images מינימליים שנבנים מחדש אוטומטית ו-pipeline שבועי ל-images של nodes, מה שסוגר את רוב הממצאים בלי עבודה פר CVE. מגדירים SLA לכל קטגוריה, חריגות מוגבלות בזמן, ומדווחים על MTTR ועל עמידה ב-SLA במקום על כמות פתוחה.")
      },
      {
        q: T("What does CVSS 4.0 change compared with 3.1, and does it solve prioritization?", "מה CVSS 4.0 משנה לעומת 3.1, והאם הוא פותר את התעדוף?"),
        a: T("It removes Scope and splits impact into vulnerable vs subsequent systems, adds Attack Requirements, refines User Interaction into Passive/Active, makes threat explicit with Exploit Maturity and the CVSS-B/BT/BE/BTE naming, and adds supplemental metrics. It does not solve prioritization: most feeds still publish base scores only, and you still need exploitation data (KEV/EPSS), reachability and asset context.", "הוא מסיר את Scope ומפצל את ההשפעה למערכת הפגיעה ולמערכות ההמשך, מוסיף Attack Requirements, מחלק את User Interaction ל-Passive ו-Active, הופך את האיום למפורש עם Exploit Maturity ועם השמות CVSS-B/BT/BE/BTE, ומוסיף supplemental metrics. הוא לא פותר את התעדוף: רוב הפידים עדיין מפרסמים רק ציוני base, ועדיין צריך data על ניצול (KEV, EPSS), reachability והקשר של הנכס.")
      }
    ],
    quiz: [
      {
        q: T("Which finding should be fixed first?", "איזה ממצא צריך לתקן קודם?"),
        options: [T("CVSS 9.8, EPSS 0.002, in a batch job with no network exposure", "CVSS 9.8, EPSS 0.002, ב-batch job בלי חשיפה לרשת"), T("CVSS 7.5, listed in CISA KEV, on the internet-facing API gateway", "CVSS 7.5, רשום ב-CISA KEV, על ה-API gateway שפונה לאינטרנט"), T("CVSS 10.0 in a library present in the image but never loaded, in a dev cluster", "CVSS 10.0 בספרייה שקיימת ב-image אבל אף פעם לא נטענת, ב-cluster של dev"), T("CVSS 5.3 on an internal wiki", "CVSS 5.3 על wiki פנימי")],
        answer: 1,
        explain: T("Confirmed exploitation plus internet exposure on a critical path beats a higher theoretical score with no exploitation or reachability.", "ניצול מאומת יחד עם חשיפה לאינטרנט במסלול קריטי גוברים על ציון תיאורטי גבוה יותר בלי ניצול ובלי reachability.")
      },
      {
        q: T("What does an EPSS score of 0.85 mean?", "מה המשמעות של ציון EPSS של 0.85?"),
        options: [T("The vulnerability's severity is 8.5 out of 10", "החומרה של הפגיעות היא 8.5 מתוך 10"), T("85% of your hosts are vulnerable", "85% מהמכונות שלך פגיעות"), T("An estimated 85% probability of exploitation activity in the next 30 days", "הסתברות מוערכת של 85% לפעילות ניצול ב-30 הימים הקרובים"), T("It was added to KEV 85 days ago", "היא נוספה ל-KEV לפני 85 יום")],
        answer: 2,
        explain: T("EPSS is a probability of exploitation activity in the next 30 days, computed daily by FIRST. It is not severity and not specific to your environment.", "EPSS היא הסתברות לפעילות ניצול ב-30 הימים הקרובים, ש-FIRST מחשבת כל יום. זו לא חומרה וזה לא ספציפי לסביבה שלך.")
      },
      {
        q: T("300 Pods across 5 clusters run the same vulnerable image digest. How many remediation work items is that?", "300 Pod-ים ב-5 clusters מריצים את אותו image digest פגיע. כמה פריטי עבודה של תיקון זה?"),
        options: [T("One: rebuild the image and roll it out", "אחד: לבנות מחדש את ה-image ולהפיץ אותו"), T("300, one per Pod", "300, אחד לכל Pod"), T("5, one per cluster", "5, אחד לכל cluster"), T("None, containers are immutable", "אף אחד, קונטיינרים הם immutable")],
        answer: 0,
        explain: T("Deduplicate by digest. One rebuild and rollout fixes every Pod; counting per Pod inflates the backlog and hides the real work.", "מאחדים לפי digest. בנייה מחדש והפצה אחת מתקנות כל Pod; ספירה לפי Pod מנפחת את ה-backlog ומסתירה את העבודה האמיתית.")
      },
      {
        q: T("What makes a vulnerability exception acceptable?", "מה הופך חריגה של פגיעות לקבילה?"),
        options: [T("A Jira comment saying 'won't fix'", "הערה ב-Jira שאומרת 'לא נתקן'"), T("Adding the CVE to a global ignore file", "הוספת ה-CVE לקובץ ignore גלובלי"), T("Lowering the CVSS score manually", "הורדה ידנית של ציון ה-CVSS"), T("A documented compensating control, a named risk owner, approval and an expiry date after which the finding reopens", "בקרה מפצה מתועדת, בעלים של הסיכון עם שם, אישור, ותאריך תפוגה שאחריו הממצא נפתח מחדש")],
        answer: 3,
        explain: T("Exceptions must be visible, justified, owned and time-boxed; otherwise they turn into permanent unmanaged risk.", "חריגות חייבות להיות גלויות, מנומקות, עם בעלים ומוגבלות בזמן. אחרת הן הופכות לסיכון קבוע שאף אחד לא מנהל.")
      }
    ],
    related: ["pr-security-ops", "container-sbom-101", "container-slim-images", "container-security", "linux-patching-packages", "sec-edr-deep"]
  });

  // ------------------------------------------------------------------ 5. NOC vs SOC vs SRE vs help desk
  INFRA.lessons.push({
    id: "ops-noc-soc-sre",
    track: "reliability",
    order: 188,
    icon: "🏢",
    level: 2,
    minutes: 14,
    title: T("NOC vs SOC vs SRE vs help desk: who watches what, and who calls whom", "NOC מול SOC מול SRE מול help desk: מי מסתכל על מה, ומי מתקשר למי"),
    tldr: T(
      "The help desk serves users, the NOC watches availability of networks and infrastructure, the SOC watches for attackers, and SRE engineers reliability into services and owns their on-call. They fail when escalation paths are vague; they work when each knows its signals, its runbooks, when to hand off, and who leads when an outage is also a security incident.",
      "ה-help desk משרת משתמשים, ה-NOC מסתכל על הזמינות של הרשת והתשתית, ה-SOC מחפש תוקפים, וה-SRE מהנדס אמינות לתוך השירותים ואחראי על ה-on-call שלהם. הם נכשלים כשמסלולי ההסלמה מעורפלים, ועובדים כשכל אחד מכיר את הסיגנלים שלו, את ה-runbooks שלו, מתי להעביר הלאה, ומי מוביל כשתקלה היא גם אירוע אבטחה."
    ),
    analogy: T(
      "A city's emergency services. The 106 municipal hotline (help desk) takes calls from residents about anything. The traffic control center (NOC) watches every junction camera and power line and dispatches crews when a light goes dark. The police (SOC) look for crime, and sometimes the dark traffic light is vandalism. The city engineers (SRE) redesign the junctions so they stop failing. When a bridge collapses during a riot, everyone shows up, and the first thing they agree on is who is in command.",
      "שירותי החירום של עיר. המוקד העירוני 106 (help desk) מקבל פניות מתושבים על כל דבר. מרכז בקרת התנועה (NOC) מסתכל על כל מצלמת צומת וכל קו חשמל, ושולח צוותים כשרמזור כבה. המשטרה (SOC) מחפשת פשיעה, ולפעמים הרמזור שכבה הוא ונדליזם. מהנדסי העירייה (SRE) מתכננים מחדש את הצמתים כדי שיפסיקו להתקלקל. כשגשר קורס באמצע מהומות, כולם מגיעים, והדבר הראשון שהם מסכמים הוא מי מפקד."
    ),
    sections: [
      {
        h: T("Four centers, four questions", "ארבעה מרכזים, ארבע שאלות"),
        body: T(
          `<table>
<tr><th></th><th>Help desk / service desk</th><th>NOC</th><th>SOC</th><th>SRE</th></tr>
<tr><td>Question</td><td>Can this person work?</td><td>Is the infrastructure up?</td><td>Is someone attacking us?</td><td>Is the service meeting its SLO, and how do we make it fail less?</td></tr>
<tr><td>Watches</td><td>tickets, calls, chat</td><td>links, devices, circuits, hosts, ping/SNMP, synthetic checks, big dashboards</td><td>SIEM alerts, EDR, identity, cloud audit</td><td>SLIs, error budgets, latency/error dashboards, deploys</td></tr>
<tr><td>Tools</td><td>ServiceNow, Jira Service Management, Zendesk</td><td>Zabbix, PRTG, SolarWinds, Datadog, carrier portals</td><td>Sentinel, Splunk, Google SecOps, SOAR, EDR console</td><td>Prometheus, Grafana, OpenTelemetry, PagerDuty, CI/CD, IaC</td></tr>
<tr><td>Metrics</td><td>first-contact resolution, time to resolve, CSAT</td><td>uptime, MTTA, MTTR, tickets per shift</td><td>MTTD, MTTR, false-positive rate</td><td>SLO attainment, error budget burn, toil %, MTTR</td></tr>
<tr><td>Typical action</td><td>reset MFA, fix laptop, route ticket</td><td>follow runbook, restart, fail over link, call carrier, escalate</td><td>triage, isolate host, disable user, IR</td><td>roll back, scale, fix root cause, automate the runbook away</td></tr>
<tr><td>Staffing</td><td>shifts, often outsourced L1</td><td>24/7 shifts, eyes on glass</td><td>24/7 shifts or MDR</td><td>engineers with on-call rotations, not shifts</td></tr>
</table>
<p>The key structural difference: NOC and SOC are <strong>shift-based operations centers</strong>; SRE is an <strong>engineering team that carries a pager</strong> for systems it can change. A NOC operator follows a runbook; an SRE is expected to rewrite it, or delete the need for it.</p>`,
          `<table>
<tr><th></th><th>Help desk / service desk</th><th>NOC</th><th>SOC</th><th>SRE</th></tr>
<tr><td>השאלה</td><td>האם האדם הזה יכול לעבוד?</td><td>האם התשתית למעלה?</td><td>האם מישהו תוקף אותנו?</td><td>האם השירות עומד ב-SLO, ואיך גורמים לו להיכשל פחות?</td></tr>
<tr><td>מסתכל על</td><td>טיקטים, שיחות, צ'אט</td><td>קווים, ציוד, מעגלים, hosts, ping ו-SNMP, בדיקות synthetic, מסכי ענק</td><td>alerts של ה-SIEM, EDR, זהות, audit של הענן</td><td>SLIs, error budgets, dashboards של latency ושגיאות, deploys</td></tr>
<tr><td>כלים</td><td>ServiceNow, Jira Service Management, Zendesk</td><td>Zabbix, PRTG, SolarWinds, Datadog, פורטלים של ספקי תקשורת</td><td>Sentinel, Splunk, Google SecOps, SOAR, קונסולת EDR</td><td>Prometheus, Grafana, OpenTelemetry, PagerDuty, CI/CD, IaC</td></tr>
<tr><td>מדדים</td><td>פתרון בפנייה ראשונה, זמן פתרון, שביעות רצון</td><td>uptime, MTTA, MTTR, טיקטים למשמרת</td><td>MTTD, MTTR, שיעור false positives</td><td>עמידה ב-SLO, קצב שריפת ה-error budget, אחוז toil, MTTR</td></tr>
<tr><td>פעולה טיפוסית</td><td>איפוס MFA, תיקון לפטופ, ניתוב טיקט</td><td>לפעול לפי runbook, restart, מעבר לקו גיבוי, להתקשר לספק, להסלים</td><td>triage, בידוד מכונה, נטרול משתמש, IR</td><td>rollback, scale, תיקון שורש הבעיה, אוטומציה שמעלימה את ה-runbook</td></tr>
<tr><td>איוש</td><td>משמרות, הרבה פעמים L1 במיקור חוץ</td><td>משמרות 24/7, עיניים על המסכים</td><td>משמרות 24/7 או MDR</td><td>מהנדסים עם תורנויות on-call, לא משמרות</td></tr>
</table>
<p>ההבדל המבני העיקרי: NOC ו-SOC הם <strong>מרכזי תפעול מבוססי משמרות</strong>; SRE הוא <strong>צוות הנדסה שמחזיק pager</strong> למערכות שהוא יכול לשנות. מפעיל NOC פועל לפי runbook; מ-SRE מצפים לכתוב אותו מחדש, או לבטל את הצורך בו.</p>`
        )
      },
      {
        h: T("Escalation paths: the handoffs that break", "מסלולי הסלמה: ההעברות שנשברות"),
        body: T(
          `<p>Incidents cross centers all the time. Write the handoffs down, with a trigger and a channel:</p>
<table>
<tr><th>From</th><th>To</th><th>Trigger (example)</th><th>How</th></tr>
<tr><td>Help desk</td><td>NOC / SRE</td><td>&gt; 5 tickets in 15 min about the same app or site</td><td>auto-correlation in ITSM opens a major-incident ticket and pages</td></tr>
<tr><td>Help desk</td><td>SOC</td><td>user reports a phishing email, MFA prompts they didn't start</td><td>"report phishing" button, SOC queue</td></tr>
<tr><td>NOC</td><td>SRE / service owner</td><td>runbook step failed, or no runbook for this alert</td><td>page the service on-call, never "email the team"</td></tr>
<tr><td>NOC</td><td>SOC</td><td>traffic spike to an unknown destination, config change nobody scheduled, DDoS pattern</td><td>SOC hotline + ticket with graphs</td></tr>
<tr><td>SOC</td><td>SRE / NOC</td><td>containment will cause impact: isolate a prod host, block an IP range, rotate a shared secret</td><td>call service on-call before acting, unless pre-approved</td></tr>
<tr><td>SRE</td><td>SOC</td><td>unexplained crash after unusual process, unknown container image, data egress anomaly</td><td>open a security incident; preserve evidence first</td></tr>
</table>
<blockquote>⚠️ Production tip: the most expensive handoff failure is the "both sides think the other one has it" case. Every cross-team escalation gets an <strong>acknowledgement with a name</strong>, in the incident channel, within a set time (for example 10 minutes), or it escalates again.</blockquote>`,
          `<p>אירועים חוצים מרכזים כל הזמן. תכתוב את ההעברות, עם טריגר וערוץ:</p>
<table>
<tr><th>מ-</th><th>אל</th><th>טריגר (דוגמה)</th><th>איך</th></tr>
<tr><td>Help desk</td><td>NOC / SRE</td><td>יותר מ-5 טיקטים ב-15 דקות על אותה אפליקציה או אתר</td><td>קורלציה אוטומטית במערכת ה-ITSM פותחת טיקט של major incident ומקפיצה</td></tr>
<tr><td>Help desk</td><td>SOC</td><td>משתמש מדווח על מייל phishing, או על בקשות MFA שהוא לא יזם</td><td>כפתור "דווח על phishing", תור של ה-SOC</td></tr>
<tr><td>NOC</td><td>SRE / בעל השירות</td><td>צעד ב-runbook נכשל, או שאין runbook ל-alert הזה</td><td>הקפצה של ה-on-call של השירות, אף פעם לא "מייל לצוות"</td></tr>
<tr><td>NOC</td><td>SOC</td><td>קפיצת traffic ליעד לא מוכר, שינוי קונפיגורציה שאף אחד לא תזמן, דפוס של DDoS</td><td>הקו החם של ה-SOC וטיקט עם גרפים</td></tr>
<tr><td>SOC</td><td>SRE / NOC</td><td>ההכלה תגרום להשפעה: בידוד מכונת prod, חסימת טווח IP, החלפת סוד משותף</td><td>להתקשר ל-on-call של השירות לפני הפעולה, אלא אם זה אושר מראש</td></tr>
<tr><td>SRE</td><td>SOC</td><td>קריסה לא מוסברת אחרי תהליך חריג, image לא מוכר, חריגה ביציאת data</td><td>לפתוח אירוע אבטחה; קודם לשמר ראיות</td></tr>
</table>
<blockquote>⚠️ טיפ לפרודקשן: כשל ההעברה הכי יקר הוא המצב שבו "כל צד חושב שהשני מטפל". כל הסלמה בין צוותים מקבלת <strong>אישור קבלה עם שם</strong>, בערוץ האירוע, בתוך זמן מוגדר (למשל 10 דקות), אחרת היא מוסלמת שוב.</blockquote>`
        )
      },
      {
        h: T("Follow-the-sun and runbooks a NOC operator can run", "Follow-the-sun ו-runbooks שמפעיל NOC יכול להריץ"),
        body: T(
          `<p><strong>Follow-the-sun</strong> means two or three teams in time zones roughly 8 hours apart (for example Israel, US West, APAC) each covering their daytime, so nobody is woken at 3 AM. It needs a written <strong>handover</strong> at each boundary (open incidents, mitigations in place, what to watch) and shared tooling. It fails for small teams: three sites of two people is six people with no depth and three cultures.</p>
<p>A NOC runbook is not an SRE runbook. It must be executable by someone who doesn't know the system's internals, with explicit stop-and-escalate points:</p>
<pre>ALERT: edge-lb-01 health check failing (synthetic HTTPS from 3 regions)
1. Confirm: open dashboard "Edge / LB health". Are &gt;= 2 regions red?
   - No  -&gt; likely probe issue. Ack, add note, re-check in 10 min.
   - Yes -&gt; continue.
2. Check status page of the cloud provider / carrier for the region.
   - Known provider incident -&gt; link it in the ticket, page SRE (P2), post in #status.
3. Run the safe action:  failover DNS weight to edge-lb-02
   (button "Failover edge" in the ops portal; it is idempotent)
4. Verify within 5 min: error rate &lt; 1% on "Edge / 5xx".
   - Not recovered -&gt; STOP. Page SRE on-call (P1). Do not restart anything else.
5. Record every action with timestamps in the incident ticket.</pre>
<blockquote>💡 Real world: the best NOC runbooks have one or two <em>safe, idempotent</em> actions behind a button, and everything else is "escalate with this data". The worst ones say "investigate the logs".</blockquote>`,
          `<p><strong>Follow-the-sun</strong> פירושו שניים או שלושה צוותים באזורי זמן שרחוקים בערך 8 שעות זה מזה (למשל ישראל, החוף המערבי בארה"ב, APAC), שכל אחד מהם מכסה את שעות היום שלו, כך שאף אחד לא מתעורר בשלוש בלילה. זה דורש <strong>handover</strong> כתוב בכל מעבר (אירועים פתוחים, מיטיגציות שבתוקף, על מה לשים עין) וכלים משותפים. זה נכשל בצוותים קטנים: שלושה אתרים של שני אנשים זה שישה אנשים בלי עומק ועם שלוש תרבויות.</p>
<p>Runbook של NOC הוא לא runbook של SRE. הוא חייב להיות בר ביצוע על ידי מי שלא מכיר את הפנים של המערכת, עם נקודות מפורשות של "עצור והסלם":</p>
<pre>ALERT: edge-lb-01 health check failing (synthetic HTTPS from 3 regions)
1. Confirm: open dashboard "Edge / LB health". Are &gt;= 2 regions red?
   - No  -&gt; likely probe issue. Ack, add note, re-check in 10 min.
   - Yes -&gt; continue.
2. Check status page of the cloud provider / carrier for the region.
   - Known provider incident -&gt; link it in the ticket, page SRE (P2), post in #status.
3. Run the safe action:  failover DNS weight to edge-lb-02
   (button "Failover edge" in the ops portal; it is idempotent)
4. Verify within 5 min: error rate &lt; 1% on "Edge / 5xx".
   - Not recovered -&gt; STOP. Page SRE on-call (P1). Do not restart anything else.
5. Record every action with timestamps in the incident ticket.</pre>
<blockquote>💡 מהשטח: ב-runbooks הכי טובים של NOC יש פעולה בטוחה ו-idempotent אחת או שתיים מאחורי כפתור, וכל השאר הוא "הסלם עם ה-data הזה". הגרועים ביותר אומרים "תחקור את הלוגים".</blockquote>`
        )
      },
      {
        h: T("Why many companies evolve NOC into SRE", "למה הרבה חברות הופכות את ה-NOC ל-SRE"),
        body: T(
          `<p>Classic NOCs grew up watching physical networks where "restart, fail over, call the carrier" fixed most things. Modern systems change many times a day, and a human watching 40 dashboards misses what SLO-based alerting catches. The usual evolution:</p>
<ol>
<li><strong>Alert on symptoms, not on every metric</strong>: SLO burn-rate alerts replace "CPU &gt; 80%" walls. Fewer, better pages go straight to the owning team.</li>
<li><strong>Automate the runbook</strong>: if a NOC runbook always ends in the same safe action, make it a self-healing job or a ChatOps button. Google's SRE book caps operational work at 50% of an SRE's time; the rest goes to engineering that removes toil.</li>
<li><strong>Move ownership to service teams</strong> ("you build it, you run it"), with SRE as the platform and practice owner.</li>
<li><strong>Keep what a 24/7 center is genuinely good at</strong>: first response and acknowledgement, major-incident coordination and comms, carrier/vendor/datacenter escalations, change-window supervision, physical sites.</li>
</ol>
<blockquote>💡 Real world: many companies end up with a small "command center" or "incident operations" function instead of a classic NOC. It runs the incident process and comms for everyone, while engineers fix. That is a NOC that stopped watching graphs and started running incidents.</blockquote>`,
          `<p>NOC-ים קלאסיים גדלו על ניטור של רשתות פיזיות, שבהן "restart, מעבר לגיבוי, להתקשר לספק" פתרו את רוב הבעיות. מערכות מודרניות משתנות הרבה פעמים ביום, ובן אדם שמסתכל על 40 dashboards מפספס את מה ש-alerting מבוסס SLO תופס. האבולוציה הרגילה:</p>
<ol>
<li><strong>להתריע על סימפטומים, לא על כל מדד</strong>: alerts של burn rate על ה-SLO מחליפים קירות של "CPU מעל 80%". הקפצות מעטות וטובות יותר מגיעות ישר לצוות הבעלים.</li>
<li><strong>לעשות אוטומציה ל-runbook</strong>: אם runbook של NOC תמיד נגמר באותה פעולה בטוחה, תהפוך אותו ל-job של self-healing או לכפתור ב-ChatOps. ספר ה-SRE של Google מגביל את העבודה התפעולית ל-50% מהזמן של SRE; השאר הולך להנדסה שמעלימה toil.</li>
<li><strong>להעביר בעלות לצוותי השירות</strong> ("you build it, you run it"), כש-SRE הוא הבעלים של הפלטפורמה ושל הפרקטיקה.</li>
<li><strong>לשמור את מה שמרכז 24/7 באמת טוב בו</strong>: תגובה ראשונה ואישור קבלה, תיאום ותקשורת של major incidents, הסלמה לספקי תקשורת, ליצרנים ולדאטה סנטר, פיקוח על חלונות שינויים, אתרים פיזיים.</li>
</ol>
<blockquote>💡 מהשטח: הרבה חברות מגיעות בסוף לפונקציה קטנה של "command center" או "incident operations" במקום NOC קלאסי. היא מנהלת את תהליך האירוע והתקשורת בשביל כולם, בזמן שהמהנדסים מתקנים. זה NOC שהפסיק להסתכל על גרפים והתחיל לנהל אירועים.</blockquote>`
        )
      },
      {
        h: T("RACI: an outage that is also a security incident", "RACI: תקלה שהיא גם אירוע אבטחה"),
        body: T(
          `<p>Scenario: checkout is down, and the cause looks like an attacker who deployed a modified image through a compromised CI token. Restoring fast and preserving evidence now pull in opposite directions. Decide the roles <em>before</em> this happens. R = responsible (does it), A = accountable (one per row, decides), C = consulted, I = informed.</p>
<table>
<tr><th>Activity</th><th>Incident Commander (SRE)</th><th>Security lead (SOC/IR)</th><th>Service owner</th><th>NOC / command center</th><th>Help desk</th><th>Comms / legal</th></tr>
<tr><td>Declare incident, open bridge</td><td>A</td><td>C</td><td>I</td><td>R</td><td>I</td><td>I</td></tr>
<tr><td>Decide "is this a security incident?"</td><td>C</td><td>A/R</td><td>C</td><td>I</td><td>-</td><td>I</td></tr>
<tr><td>Preserve evidence (snapshots, logs, image digests) before changes</td><td>C</td><td>A</td><td>R</td><td>I</td><td>-</td><td>-</td></tr>
<tr><td>Contain (revoke CI token, block registry push, isolate nodes)</td><td>C</td><td>A</td><td>R</td><td>I</td><td>-</td><td>-</td></tr>
<tr><td>Restore service (roll back to a known-good digest, rebuild)</td><td>A</td><td>C</td><td>R</td><td>I</td><td>-</td><td>-</td></tr>
<tr><td>Status page and customer updates</td><td>C</td><td>C</td><td>I</td><td>R</td><td>I</td><td>A</td></tr>
<tr><td>Internal user comms and ticket deflection</td><td>I</td><td>I</td><td>-</td><td>C</td><td>R</td><td>A</td></tr>
<tr><td>Regulator / customer breach notification decision</td><td>I</td><td>R</td><td>C</td><td>-</td><td>-</td><td>A</td></tr>
<tr><td>Postmortem (blameless) and follow-ups</td><td>A</td><td>R</td><td>R</td><td>C</td><td>I</td><td>I</td></tr>
</table>
<p>Two rules make this work: <strong>one incident commander</strong> runs the bridge (the security lead runs the investigation track inside it, not a parallel bridge), and <strong>the security lead can veto destructive actions</strong> (wiping nodes, deleting the bad image) until evidence is captured, while the IC owns the clock and asks for a decision within minutes, not hours.</p>
<blockquote>⚠️ Production tip: if you suspect the attacker can read your chat, move the security track to an out-of-band channel. Posting "we found their backdoor on node X" in a compromised Slack tells them to burn it.</blockquote>`,
          `<p>התרחיש: ה-checkout למטה, והסיבה נראית כמו תוקף שפרס image מותאם דרך token של CI שנפרץ. שחזור מהיר ושימור ראיות מושכים עכשיו לכיוונים הפוכים. מחליטים על התפקידים <em>לפני</em> שזה קורה. R = responsible (מבצע), A = accountable (אחד לכל שורה, מחליט), C = consulted (מתייעצים איתו), I = informed (מעדכנים אותו).</p>
<table>
<tr><th>פעילות</th><th>Incident Commander (SRE)</th><th>מוביל אבטחה (SOC/IR)</th><th>בעל השירות</th><th>NOC / command center</th><th>Help desk</th><th>תקשורת / משפטי</th></tr>
<tr><td>הכרזה על אירוע ופתיחת bridge</td><td>A</td><td>C</td><td>I</td><td>R</td><td>I</td><td>I</td></tr>
<tr><td>להחליט "האם זה אירוע אבטחה?"</td><td>C</td><td>A/R</td><td>C</td><td>I</td><td>-</td><td>I</td></tr>
<tr><td>שימור ראיות (snapshots, לוגים, image digests) לפני שינויים</td><td>C</td><td>A</td><td>R</td><td>I</td><td>-</td><td>-</td></tr>
<tr><td>הכלה (ביטול ה-token של ה-CI, חסימת push ל-registry, בידוד nodes)</td><td>C</td><td>A</td><td>R</td><td>I</td><td>-</td><td>-</td></tr>
<tr><td>שחזור השירות (rollback ל-digest תקין, בנייה מחדש)</td><td>A</td><td>C</td><td>R</td><td>I</td><td>-</td><td>-</td></tr>
<tr><td>Status page ועדכונים ללקוחות</td><td>C</td><td>C</td><td>I</td><td>R</td><td>I</td><td>A</td></tr>
<tr><td>תקשורת למשתמשים פנימיים והפחתת טיקטים</td><td>I</td><td>I</td><td>-</td><td>C</td><td>R</td><td>A</td></tr>
<tr><td>ההחלטה על דיווח דליפה לרגולטור וללקוחות</td><td>I</td><td>R</td><td>C</td><td>-</td><td>-</td><td>A</td></tr>
<tr><td>Postmortem (בלי האשמות) ומשימות המשך</td><td>A</td><td>R</td><td>R</td><td>C</td><td>I</td><td>I</td></tr>
</table>
<p>שני כללים גורמים לזה לעבוד: <strong>incident commander אחד</strong> מנהל את ה-bridge (מוביל האבטחה מנהל את מסלול החקירה בתוכו, לא bridge מקביל), ו<strong>למוביל האבטחה יש וטו על פעולות הרסניות</strong> (מחיקת nodes, מחיקת ה-image הזדוני) עד שהראיות נשמרו, בזמן שה-IC אחראי על השעון ודורש החלטה תוך דקות, לא שעות.</p>
<blockquote>⚠️ טיפ לפרודקשן: אם אתה חושד שהתוקף יכול לקרוא את הצ'אט שלך, תעביר את מסלול האבטחה לערוץ חיצוני. לכתוב "מצאנו את ה-backdoor שלהם על node X" ב-Slack פרוץ זה להגיד להם לשרוף אותו.</blockquote>`
        )
      }
    ],
    diagram: `            users                       infrastructure / services
              │                                  │
        Help desk ── many tickets ──▶  NOC ◀── alerts ── monitoring
              │                         │  runbook fails / no runbook
        phishing report                 ▼
              │                   SRE / service on-call ◀──── SLO burn alerts
              ▼                         ▲   │
             SOC ── containment impact ─┘   └── suspicious crash / egress ──▶ SOC
              │
     outage + security = one bridge: IC (SRE) + security lead (IR) + comms`,
    handsOn: [
      { cmd: "curl -s -o /dev/null -w '%{http_code} %{time_total}s\\n' https://your-service.example.internal/healthz", what: T("The simplest NOC-style synthetic check: status code and total time. Run it from two networks to tell 'service down' from 'my network is down'.", "בדיקת synthetic הכי פשוטה בסגנון NOC: קוד סטטוס וזמן כולל. הרץ אותה משתי רשתות כדי להבדיל בין 'השירות למטה' ל'הרשת שלי למטה'.") },
      { cmd: "grep -c 'runbook_url' alerts/*.yaml; grep -L 'runbook_url' alerts/*.yaml", what: T("In a Prometheus rules repo: count alerts that link a runbook, and list rule files where none do. Those are the alerts a NOC operator can't act on.", "ב-repo של חוקי Prometheus: סופר alerts שמקשרים ל-runbook, ומציג קבצי חוקים שאין בהם אף אחד. אלה ה-alerts שמפעיל NOC לא יכול לפעול לפיהם.") },
      { cmd: "TZ=Asia/Jerusalem date; TZ=America/Los_Angeles date; TZ=Asia/Singapore date", what: T("Sketch a follow-the-sun rotation: see the local time at three sites right now and find where the handover boundaries fall.", "סקיצה של סבב follow-the-sun: רואה את השעה המקומית בשלושה אתרים עכשיו, ומוצא איפה נופלים גבולות ה-handover.") }
    ],
    mnemonic: T(
      "Help desk helps people, NOC keeps it up, SOC keeps them out, SRE makes it fail less. One bridge, one commander.",
      "ה-help desk עוזר לאנשים, ה-NOC שומר שזה למעלה, ה-SOC שומר שהם בחוץ, ה-SRE גורם לזה להיכשל פחות. Bridge אחד, מפקד אחד."
    ),
    pitfalls: [
      T("Running a security incident and an outage on two separate bridges. Teams undo each other's actions (SRE restores the bad image while IR is collecting it); one IC, two tracks.", "לנהל את אירוע האבטחה ואת התקלה בשני bridges נפרדים. הצוותים מבטלים אחד לשני את הפעולות (ה-SRE משחזר את ה-image הזדוני בזמן שה-IR אוסף אותו). IC אחד, שני מסלולים."),
      T("NOC runbooks that say 'check the logs and fix'. Operators either escalate everything or improvise in production; give them safe actions and clear stop points.", "Runbooks של NOC שאומרים 'תבדוק את הלוגים ותתקן'. המפעילים או מסלימים הכול או מאלתרים בפרודקשן. תן להם פעולות בטוחות ונקודות עצירה ברורות."),
      T("Escalating by email or 'to the team'. Without a named acknowledgement in a set time, cross-team handoffs silently die.", "להסלים במייל או 'לצוות'. בלי אישור קבלה עם שם בזמן מוגדר, העברות בין צוותים מתות בשקט."),
      T("Renaming the NOC to SRE without changing the work. If nobody has time or access to remove toil, it is still a NOC, just with a different title.", "לשנות את השם של ה-NOC ל-SRE בלי לשנות את העבודה. אם לאף אחד אין זמן או גישה כדי להעלים toil, זה עדיין NOC, רק עם תואר אחר.")
    ],
    interview: [
      {
        q: T("What is the difference between a NOC and an SRE team?", "מה ההבדל בין NOC לצוות SRE?"),
        a: T("A NOC is a shift-based center that watches infrastructure availability and executes runbooks, escalating when they don't work. SRE is an engineering team that owns service reliability: defines SLOs, carries the pager for systems it can change, fixes root causes and automates toil, with a cap on how much time goes to operations. Many companies move NOC work into SLO-based alerting, automation and service ownership, and keep a small command-center function for coordination and comms.", "NOC הוא מרכז מבוסס משמרות שמסתכל על זמינות התשתית ומריץ runbooks, ומסלים כשהם לא עובדים. SRE הוא צוות הנדסה שאחראי על האמינות של השירותים: מגדיר SLOs, מחזיק pager למערכות שהוא יכול לשנות, מתקן את שורש הבעיה ועושה אוטומציה ל-toil, עם תקרה על כמה זמן הולך לתפעול. הרבה חברות מעבירות את עבודת ה-NOC ל-alerting מבוסס SLO, לאוטומציה ולבעלות של צוותי השירות, ומשאירות פונקציית command center קטנה לתיאום ולתקשורת.")
      },
      {
        q: T("An outage turns out to be caused by an attacker. How do you run the incident?", "מתברר שתקלה נגרמה על ידי תוקף. איך מנהלים את האירוע?"),
        a: T("Keep one bridge and one incident commander; add a security lead who owns the investigation track and is accountable for containment and evidence. Preserve evidence (snapshots, logs, digests) before destructive changes, then contain (revoke credentials, block the path), then restore from known-good artifacts. Move sensitive discussion out of band if chat may be compromised, and let legal/comms own notifications. Agree these roles in advance in a RACI.", "שומרים bridge אחד ו-incident commander אחד; מוסיפים מוביל אבטחה שאחראי על מסלול החקירה, על ההכלה ועל הראיות. משמרים ראיות (snapshots, לוגים, digests) לפני שינויים הרסניים, אחר כך מכילים (ביטול credentials, חסימת המסלול), ואז משחזרים מ-artifacts תקינים. מעבירים דיון רגיש לערוץ חיצוני אם הצ'אט אולי פרוץ, ונותנים לגורמי המשפט והתקשורת להחליט על הדיווחים. את התפקידים האלה מסכמים מראש ב-RACI.")
      }
    ],
    quiz: [
      {
        q: T("Which center is primarily responsible for detecting an attacker using stolen credentials?", "איזה מרכז אחראי בעיקר לזהות תוקף שמשתמש ב-credentials גנובים?"),
        options: [T("Help desk", "Help desk"), T("NOC", "NOC"), T("SOC", "SOC"), T("Facilities", "אחזקה")],
        answer: 2,
        explain: T("The SOC watches identity, EDR and cloud audit signals for malicious activity; the help desk may receive the first user report and must route it to the SOC.", "ה-SOC מסתכל על סיגנלים של זהות, EDR ו-audit של הענן כדי למצוא פעילות זדונית. ה-help desk אולי יקבל את הדיווח הראשון ממשתמש, וחייב להעביר אותו ל-SOC.")
      },
      {
        q: T("A NOC runbook step fails and the service is still down. What should the operator do?", "צעד ב-runbook של NOC נכשל והשירות עדיין למטה. מה המפעיל צריך לעשות?"),
        options: [T("Stop, page the service's on-call with the data collected, and record actions", "לעצור, להקפיץ את ה-on-call של השירות עם ה-data שנאסף, ולתעד את הפעולות"), T("Restart every server in the cluster", "לעשות restart לכל השרתים ב-cluster"), T("Wait for the morning shift", "לחכות למשמרת הבוקר"), T("Email the team distribution list", "לשלוח מייל לרשימת התפוצה של הצוות")],
        answer: 0,
        explain: T("A good NOC runbook has explicit stop-and-escalate points. Improvising destructive actions or escalating by email makes incidents longer.", "ל-runbook טוב של NOC יש נקודות מפורשות של עצירה והסלמה. אלתור של פעולות הרסניות או הסלמה במייל מאריכים את האירוע.")
      },
      {
        q: T("In a combined outage and security incident, who should be able to block wiping the compromised nodes?", "באירוע משולב של תקלה ואבטחה, למי צריכה להיות סמכות לחסום מחיקה של ה-nodes הפרוצים?"),
        options: [T("The help desk", "ל-help desk"), T("The security lead, until evidence is preserved", "למוביל האבטחה, עד שהראיות נשמרו"), T("Nobody, restore speed always wins", "לאף אחד, מהירות השחזור תמיד מנצחת"), T("The customer", "ללקוח")],
        answer: 1,
        explain: T("Evidence preservation comes before destructive changes; the security lead holds that veto while the IC keeps the clock and forces a quick decision.", "שימור ראיות קודם לשינויים הרסניים. למוביל האבטחה יש את הוטו הזה, בזמן שה-IC אחראי על השעון ומכריח החלטה מהירה.")
      },
      {
        q: T("What is the main structural difference between SRE and a NOC?", "מה ההבדל המבני העיקרי בין SRE ל-NOC?"),
        options: [T("SRE only works nights", "SRE עובד רק בלילות"), T("NOCs don't use dashboards", "NOC לא משתמש ב-dashboards"), T("SRE never carries a pager", "SRE אף פעם לא מחזיק pager"), T("SRE is an engineering team that changes the systems it is on call for and automates toil; a NOC is a shift-based center that executes runbooks", "SRE הוא צוות הנדסה שמשנה את המערכות שהוא on-call עליהן ועושה אוטומציה ל-toil; NOC הוא מרכז מבוסס משמרות שמריץ runbooks")],
        answer: 3,
        explain: T("Ownership and the ability to change the system are the difference: SREs remove the need for runbooks, NOC operators follow them.", "הבעלות והיכולת לשנות את המערכת הם ההבדל: SRE-ים מעלימים את הצורך ב-runbooks, ומפעילי NOC פועלים לפיהם.")
      }
    ],
    related: ["rel-incident-management", "rel-runbooks-oncall", "rel-incident-comms", "staff-large-incidents", "sec-soc-operations", "sec-security-roles", "flow-alert-to-postmortem"]
  });

  // ------------------------------------------------------------------ glossary
  INFRA.glossary.push(
    { term: "EDR", track: "security", lesson: "sec-edr-deep", aliases: ["Endpoint Detection and Response"],
      def: T("Endpoint Detection and Response: an agent that records process, file, network and logon activity on hosts, sends it to analytics for detection, and can kill, quarantine or isolate.", "Endpoint Detection and Response: סוכן שמתעד פעילות של תהליכים, קבצים, רשת וכניסות על מכונות, שולח אותה ל-analytics לזיהוי, ויכול להרוג תהליך, להסגיר קובץ או לבודד מכונה.") },
    { term: "MDR", track: "security", lesson: "sec-soc-operations", aliases: ["Managed Detection and Response"],
      def: T("Managed Detection and Response: a service where an external team monitors your EDR/XDR 24/7, investigates and responds on your behalf.", "Managed Detection and Response: שירות שבו צוות חיצוני מנטר את ה-EDR או ה-XDR שלך 24/7, חוקר ומגיב בשמך.") },
    { term: "Sigma rule", track: "security", lesson: "sec-detection-engineering", aliases: ["Sigma rules", "Sigma"],
      def: T("A vendor-neutral YAML detection rule (log source, selections, condition, ATT&CK tags) that tools like sigma-cli convert into a SIEM's query language.", "חוק detection ב-YAML שלא תלוי ביצרן (מקור לוגים, selections, condition, תגיות ATT&CK), שכלים כמו sigma-cli ממירים לשפת השאילתות של ה-SIEM.") },
    { term: "MITRE ATT&CK", track: "security", lesson: "sec-detection-engineering", aliases: ["ATT&CK"],
      def: T("MITRE's public knowledge base of attacker tactics and techniques (e.g. T1059.001 PowerShell), used to map detections, coverage and threat intel.", "בסיס הידע הציבורי של MITRE על tactics ו-techniques של תוקפים (למשל T1059.001 PowerShell), שמשמש למיפוי detections, כיסוי ומודיעין.") },
    { term: "CVSS", track: "security", lesson: "sec-vuln-management", aliases: ["Common Vulnerability Scoring System"],
      def: T("Common Vulnerability Scoring System (FIRST): a 0-10 severity score from a metric vector; v4.0 (2023) adds Attack Requirements and Exploit Maturity. Severity, not risk.", "Common Vulnerability Scoring System (של FIRST): ציון חומרה בין 0 ל-10 שמחושב מוקטור של מדדים; גרסה 4.0 (2023) מוסיפה Attack Requirements ו-Exploit Maturity. זו חומרה, לא סיכון.") },
    { term: "NOC", track: "reliability", lesson: "ops-noc-soc-sre", aliases: ["Network Operations Center"],
      def: T("Network Operations Center: a shift-based 24/7 team that watches network and infrastructure availability, runs runbooks and escalates to service owners.", "Network Operations Center: צוות 24/7 מבוסס משמרות שמנטר את הזמינות של הרשת והתשתית, מריץ runbooks ומסלים לבעלי השירותים.") },
    { term: "Atomic Red Team", track: "security", lesson: "sec-detection-engineering",
      def: T("An open-source library of small attack emulation tests mapped to ATT&CK techniques, run (in a lab) to prove detections actually fire.", "ספריית קוד פתוח של בדיקות קטנות שמדמות תקיפה, ממופות לטכניקות של ATT&CK, שמריצים (במעבדה) כדי להוכיח ש-detections באמת נדלקים.") },
    { term: "MTTD", track: "security", lesson: "sec-soc-operations", aliases: ["mean time to detect"],
      def: T("Mean Time To Detect: average time from when malicious activity (or a failure) starts to the first alert. Usually measured after the fact, from the investigation timeline.", "Mean Time To Detect: הזמן הממוצע מתחילת הפעילות הזדונית (או התקלה) ועד ה-alert הראשון. בדרך כלל נמדד בדיעבד, מציר הזמן של החקירה.") }
  );

  // ------------------------------------------------------------------ scenario
  INFRA.scenarios.push({
    id: "edr-content-update-bsod",
    icon: "💥",
    title: T("02:10: Windows servers boot-looping after a security-agent update", "02:10: שרתי Windows בלולאת אתחול אחרי עדכון של סוכן אבטחה"),
    start: "s1",
    steps: {
      s1: {
        text: T(
          "02:10. PagerDuty fires a storm: 180 Windows VMs failing health checks across two regions, more every minute. The payments API is degraded, internal SSO is flapping. Linux nodes look fine. The serial console of one VM shows a blue screen, then a reboot, then the same blue screen. What do you do first?",
          "02:10. PagerDuty מקפיץ סערה: 180 VMs של Windows נכשלים ב-health checks בשני regions, ועוד מצטרפים כל דקה. ה-API של התשלומים במצב degraded, ה-SSO הפנימי מהבהב. ה-nodes של Linux נראים תקינים. ב-serial console של אחד ה-VMs רואים מסך כחול, אחר כך reboot, ואז שוב אותו מסך כחול. מה אתה עושה קודם?"
        ),
        data: `02:10:42 [ALERT] win-health-check FAILING  count=183 (+27/min)  regions=westeurope,northeurope
02:10:44 [ALERT] payments-api 5xx=18% p99=4.2s
02:11:03 serial-console vm-pay-app-014:
  Your device ran into a problem and needs to restart.
  Stop code: PAGE_FAULT_IN_NONPAGED_AREA
  What failed: secagent.sys
  ... rebooting ...
  Stop code: PAGE_FAULT_IN_NONPAGED_AREA   What failed: secagent.sys
02:11:20 linux fleet: 0 health-check failures`,
        choices: [
          { label: T("Look for a common recent change: OS patches, deploys, agent updates in the last hour", "לחפש שינוי משותף אחרון: patches של מערכת ההפעלה, deploys, עדכוני סוכנים בשעה האחרונה"), next: "s2", score: 10,
            feedback: T("Right instinct. Windows-only, same stop code, same driver name: something changed on every Windows host at once. Find it before touching anything.", "אינסטינקט נכון. רק Windows, אותו stop code, אותו שם driver: משהו השתנה על כל מכונת Windows בבת אחת. תמצא אותו לפני שאתה נוגע במשהו.") },
          { label: T("Restart all affected VMs from the cloud console", "לעשות restart לכל ה-VMs שנפגעו מקונסולת הענן"), next: "s1b", score: -5,
            feedback: T("They are already rebooting by themselves. A restart without removing the cause just loops again and burns time.", "הם כבר עושים reboot בעצמם. Restart בלי להסיר את הגורם פשוט חוזר ללולאה ושורף זמן.") },
          { label: T("Declare a cyberattack and use the EDR console to network-isolate every Windows host", "להכריז על מתקפת סייבר ולבודד מהרשת את כל מכונות ה-Windows דרך קונסולת ה-EDR"), next: "lose", score: -15,
            feedback: T("The crashing component is the EDR agent itself, so isolation commands can't even reach the hosts, and the healthy ones you just cut off were serving traffic. You turned a partial outage into a full one.", "הרכיב שקורס הוא סוכן ה-EDR עצמו, אז פקודות הבידוד אפילו לא מגיעות למכונות, ואת המכונות התקינות שניתקת עכשיו שירתו traffic. הפכת תקלה חלקית לתקלה מלאה.") }
        ]
      },
      s1b: {
        text: T(
          "02:18. You restarted 60 VMs. All 60 are back in the boot loop within two minutes. The failing count is now 240. A colleague in the incident channel pastes the agent's update log from one of the few hosts that hasn't crashed yet.",
          "02:18. עשית restart ל-60 VMs. כל ה-60 חזרו ללולאת האתחול תוך שתי דקות. כמות הכושלים עכשיו 240. עמית בערוץ האירוע מדביק את לוג העדכונים של הסוכן מאחת המכונות הבודדות שעוד לא קרסו."
        ),
        data: `C:\\ProgramData\\SecAgent\\logs\\update.log  (vm-batch-022, still up)
01:52:07 content channel 'behavior-rules' update available: v2026.12.12.0151
01:52:09 downloaded 41 KB, signature OK
01:52:10 loading content into kernel component...
-- (log ends: host crashed at 01:52:11 on other machines with same sequence)`,
        choices: [
          { label: T("That's the cause: a content update at 01:52. Go stop it from spreading", "זה הגורם: עדכון תוכן ב-01:52. לך לעצור את ההתפשטות שלו"), next: "s2", score: 5,
            feedback: T("Good recovery. Late, but you found the change.", "התאוששות טובה. מאוחר, אבל מצאת את השינוי.") },
          { label: T("Keep restarting: maybe they'll come up on the next try", "להמשיך לעשות restart: אולי בניסיון הבא הם יעלו"), next: "lose", score: -10,
            feedback: T("Repeating an action that already failed 60 times is not a plan. The cause is still on disk.", "לחזור על פעולה שכבר נכשלה 60 פעמים זו לא תוכנית. הגורם עדיין נמצא על הדיסק.") }
        ]
      },
      s2: {
        text: T(
          "02:22. Confirmed: at 01:51 the EDR vendor pushed a new content (rules) file to all hosts in your 'servers' policy. Hosts that pulled it crash on boot when the agent's driver loads it. About 30% of Windows servers haven't pulled it yet (they poll every ~60 minutes). The vendor's status page says 'investigating'. What now?",
          "02:22. אומת: ב-01:51 יצרן ה-EDR דחף קובץ תוכן (חוקים) חדש לכל המכונות במדיניות 'servers' שלך. מכונות שמשכו אותו קורסות ב-boot כשה-driver של הסוכן טוען אותו. כ-30% משרתי ה-Windows עוד לא משכו אותו (הם בודקים בערך כל 60 דקות). ה-status page של היצרן אומר 'investigating'. מה עכשיו?"
        ),
        data: `EDR console > Policies > servers
  content updates: AUTOMATIC (latest)          hosts: 1,140 Windows
  hosts on new content 2026.12.12.0151: 790    status: offline (crash loop): 412 and rising
  hosts not yet updated: 350
  options: [Pause content updates] [Pin content to N-1] [Move hosts to policy...]`,
        choices: [
          { label: T("Pause content updates / pin to N-1 for the policy so the remaining 350 hosts don't pull the file, and open a P1 with the vendor", "לעצור עדכוני תוכן או לקבע ל-N-1 במדיניות, כדי ש-350 המכונות שנשארו לא ימשכו את הקובץ, ולפתוח P1 מול היצרן"), next: "s3", score: 15,
            feedback: T("Stop the bleeding first. Every host you keep off the bad content is one fewer manual recovery.", "קודם עוצרים את הדימום. כל מכונה שאתה מרחיק מהתוכן הפגום היא שחזור ידני אחד פחות.") },
          { label: T("Push a GPO to uninstall the agent from all Windows servers", "לדחוף GPO שמסיר את הסוכן מכל שרתי ה-Windows"), next: "s3", score: -5,
            feedback: T("Crashed hosts never boot far enough to apply it, and the healthy ones lose all protection during a chaotic night, which is exactly when attackers like to move. The policy-level pause was the precise tool.", "מכונות שקרסו אף פעם לא עולות מספיק כדי להחיל אותו, והתקינות מאבדות כל הגנה באמצע לילה כאוטי, בדיוק כשתוקפים אוהבים לזוז. העצירה ברמת המדיניות הייתה הכלי המדויק.") },
          { label: T("Wait for the vendor to publish a fix before doing anything", "לחכות שהיצרן יפרסם תיקון לפני שעושים משהו"), next: "s3", score: -5,
            feedback: T("While you waited, another 120 hosts pulled the file. You own your blast radius even when the bug is the vendor's.", "בזמן שחיכית, עוד 120 מכונות משכו את הקובץ. ה-blast radius שלך באחריותך גם כשהבאג של היצרן.") }
        ]
      },
      s3: {
        text: T(
          "02:55. The vendor reverted the bad file and published a workaround: boot into Safe Mode or attach the disk elsewhere, delete the content file matching C-0000731*.sys under the agent's driver folder, reboot. You have ~450 crashed VMs, including both domain controllers in one region, the payments app tier, and many batch workers. Disks are encrypted with BitLocker. How do you sequence recovery?",
          "02:55. היצרן החליף את הקובץ הפגום ופרסם workaround: לעלות ל-Safe Mode או לחבר את הדיסק למכונה אחרת, למחוק את קובץ התוכן שתואם ל-C-0000731*.sys בתיקיית ה-driver של הסוכן, ולאתחל. יש לך כ-450 VMs שקרסו, כולל שני ה-domain controllers ב-region אחד, שכבת האפליקציה של התשלומים והרבה batch workers. הדיסקים מוצפנים ב-BitLocker. באיזה סדר אתה משחזר?"
        ),
        data: `crashed by tier:
  identity (DCs, ADFS)      4   -> SSO, Kerberos, RDP to everything else
  key vault access proxy    2   -> BitLocker recovery keys are fetched through it
  payments-app             36
  internal apps            90
  batch workers           318   (stateless, rebuilt nightly from image)`,
        choices: [
          { label: T("By dependency: identity and the key-access path first, then payments, then internal apps; just redeploy the stateless batch workers from the image", "לפי תלות: קודם זהות והמסלול לגישה למפתחות, אחר כך התשלומים, אחר כך אפליקציות פנימיות; את ה-batch workers חסרי ה-state פשוט לפרוס מחדש מה-image"), next: "s4", score: 15,
            feedback: T("Recovering what everything else depends on first (identity, key access) unblocks the rest; rebuilding stateless workers is faster than repairing them one by one.", "לשחזר קודם את מה שכל השאר תלוי בו (זהות, גישה למפתחות) משחרר את כל השאר. בנייה מחדש של workers חסרי state מהירה יותר מתיקון אחד אחד.") },
          { label: T("Alphabetically by VM name, so nothing is missed", "לפי סדר אלפביתי של שם ה-VM, כדי ששום דבר לא יתפספס"), next: "s4", score: 0,
            feedback: T("Fair, nothing is missed, but payments waits behind 200 batch workers and BitLocker keys may be unreachable until the key proxy is back.", "הוגן, שום דבר לא מתפספס, אבל התשלומים מחכים מאחורי 200 batch workers, ומפתחות ה-BitLocker אולי לא נגישים עד שה-proxy של המפתחות חוזר.") },
          { label: T("Payments first, it's revenue", "קודם התשלומים, זה הכסף"), next: "s4", score: 5,
            feedback: T("Understandable, but the payments VMs need BitLocker keys and SSO-backed access that live on the identity tier you haven't recovered yet. Dependencies first.", "מובן, אבל ה-VMs של התשלומים צריכים מפתחות BitLocker וגישה שנשענת על SSO, שנמצאים בשכבת הזהות שעוד לא שחזרת. קודם התלויות.") }
        ]
      },
      s4: {
        text: T(
          "03:20. Identity is back. Now 126 stateful VMs need the file removed. In the cloud you can't press F8 for Safe Mode on every one. Which recovery method do you use?",
          "03:20. הזהות חזרה. עכשיו ל-126 VMs עם state צריך למחוק את הקובץ. בענן אי אפשר ללחוץ F8 ל-Safe Mode על כל אחד. באיזו שיטת שחזור אתה משתמש?"
        ),
        data: `# per VM, scripted (Azure example)
az vm repair create  -g rg-pay -n vm-pay-app-014 --unlock-encrypted-vm --verbose
#   -> creates a rescue VM, attaches a copy of the OS disk, unlocks BitLocker
#   run the fix on the attached disk (delete C-0000731*.sys), then:
az vm repair restore -g rg-pay -n vm-pay-app-014 --verbose
#   -> swaps the fixed OS disk back onto the original VM

# AWS equivalent: stop instance -> detach root volume -> attach to rescue instance
# -> delete file -> detach -> reattach as root -> start`,
        choices: [
          { label: T("Script the rescue-VM disk swap, run it in batches of 10-20 with a health check after each batch, payments first", "לכתוב סקריפט ל-disk swap עם VM חילוץ, להריץ אותו ב-batches של 10-20 עם health check אחרי כל batch, התשלומים קודם"), next: "s5", score: 15,
            feedback: T("Automated, parallel, and still verified per batch. The same staged-rollout discipline the vendor skipped.", "אוטומטי, מקבילי, ועדיין עם אימות אחרי כל batch. בדיוק אותה משמעת של שחרור הדרגתי שהיצרן דילג עליה.") },
          { label: T("Have engineers open the serial console of each VM and fix them one by one", "שמהנדסים יפתחו את ה-serial console של כל VM ויתקנו אחד אחד"), next: "s5", score: 5,
            feedback: T("It works and it's safe, but at ~15 minutes each it takes most of the day without a lot of people. Automate once you've done it by hand twice.", "זה עובד וזה בטוח, אבל בכ-15 דקות לכל אחד זה לוקח את רוב היום בלי הרבה אנשים. אחרי שעשית את זה ידנית פעמיים, תעשה אוטומציה.") },
          { label: T("Run the script on all 126 VMs at once, no checks, to finish faster", "להריץ את הסקריפט על כל 126 ה-VMs בבת אחת, בלי בדיקות, כדי לסיים מהר"), next: "s5", score: -5,
            feedback: T("A typo in the delete path would now hit every stateful server simultaneously. You just repeated the vendor's mistake with your own script.", "טעות הקלדה בנתיב המחיקה הייתה פוגעת עכשיו בכל השרתים עם state בו זמנית. בדיוק חזרת על הטעות של היצרן עם הסקריפט שלך.") }
        ]
      },
      s5: {
        text: T(
          "04:40. Payments recovered, internal apps at 70%, batch workers redeployed. Executives and customers are asking what happened, and the SOC asks whether the security agent is fully running again. What do you communicate?",
          "04:40. התשלומים חזרו, האפליקציות הפנימיות ב-70%, ה-batch workers נפרסו מחדש. הנהלה ולקוחות שואלים מה קרה, וה-SOC שואל אם סוכן האבטחה רץ שוב במלואו. מה אתה מתקשר?"
        ),
        choices: [
          { label: T("Factual status: cause (faulty security-agent content update, not an attack), impact, what's restored, ETA for the rest; tell the SOC which hosts still have content pinned or the agent degraded so they can watch the gap", "סטטוס עובדתי: הגורם (עדכון תוכן פגום של סוכן אבטחה, לא מתקפה), ההשפעה, מה שוחזר, ETA לשאר; ולעדכן את ה-SOC אילו מכונות עדיין עם תוכן מקובע או סוכן במצב degraded, כדי שישימו עין על הפער"), next: "win", score: 15,
            feedback: T("Clear, honest and actionable. And you closed the security loop: a night with reduced EDR coverage is a night the SOC must know about.", "ברור, כן ובר פעולה. וגם סגרת את המעגל מול האבטחה: לילה עם כיסוי EDR מופחת הוא לילה שה-SOC חייב לדעת עליו.") },
          { label: T("Tell customers it was a sophisticated cyberattack, which sounds less embarrassing", "להגיד ללקוחות שזו הייתה מתקפת סייבר מתוחכמת, זה נשמע פחות מביך"), next: "lose", score: -20,
            feedback: T("False breach statements trigger regulatory, legal and customer consequences you can't take back. Never guess the cause in public, and never invent one.", "הצהרה שקרית על פריצה מפעילה השלכות רגולטוריות, משפטיות ומול לקוחות שאי אפשר להחזיר. אף פעם לא מנחשים את הגורם בפומבי, ובטח שלא ממציאים אחד.") },
          { label: T("Say nothing until everything is fixed", "לא להגיד כלום עד שהכול מתוקן"), next: "win", score: 0,
            feedback: T("You recovered, but silence for hours fills the vacuum with rumors and the SOC doesn't know its coverage was degraded. Regular updates are part of the fix.", "התאוששת, אבל שתיקה של שעות ממלאת את הוואקום בשמועות, וה-SOC לא יודע שהכיסוי שלו היה מופחת. עדכונים קבועים הם חלק מהתיקון.") }
        ]
      },
      win: {
        text: T(
          "Recovered by 06:30. In the postmortem you add: update rings for the security agent and its content (canary servers on N, critical tiers on N-1, where the vendor allows it), BitLocker keys reachable from a path that doesn't depend on the Windows fleet, a tested rescue-VM runbook as code, and a vendor-change entry in your change calendar. Well handled.",
          "השחזור הסתיים ב-06:30. ב-postmortem אתה מוסיף: טבעות עדכון לסוכן האבטחה ולתוכן שלו (שרתי canary על N, שכבות קריטיות על N-1, איפה שהיצרן מאפשר), מפתחות BitLocker נגישים ממסלול שלא תלוי בצי ה-Windows, runbook לחילוץ עם VM שנבדק ונכתב כקוד, ורשומה לשינויים של יצרנים בלוח השינויים שלכם. טיפול טוב."
        ),
        end: "win"
      },
      lose: {
        text: T(
          "The outage stretched past noon and the damage grew beyond the original bug. Lessons: find the common change before acting, stop the spread at the policy level, recover by dependency order with automation in verified batches, and communicate facts, never guesses.",
          "התקלה נמשכה עד אחרי הצהריים והנזק גדל מעבר לבאג המקורי. הלקחים: למצוא את השינוי המשותף לפני שפועלים, לעצור את ההתפשטות ברמת המדיניות, לשחזר לפי סדר התלויות עם אוטומציה ב-batches מאומתים, ולתקשר עובדות, אף פעם לא ניחושים."
        ),
        end: "lose"
      }
    },
    lessons: ["sec-edr-deep", "rel-safe-config-changes", "rel-incident-comms", "rel-incident-management", "ops-noc-soc-sre"]
  });
})();
