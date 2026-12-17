window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };
INFRA.visuals = INFRA.visuals || {};

/* Inside the computer: motherboard, CPU vs GPU vs RAM, Arm vs Intel vs AMD, USB and video cables,
   network cables, power and heat. Plus glossary terms, visuals and the scenario slow-link-bad-cable. */
(function () {
  const t = (en, he) => ({ en, he });
  const same = (s) => ({ en: s, he: s });
  const sec = (hEn, hHe, en, he) => ({ h: t(hEn, hHe), body: t(en, he) });
  const q = (en, he, options, answer, exEn, exHe) => ({ q: t(en, he), options: options.map(o => Array.isArray(o) ? t(o[0], o[1]) : same(o)), answer, explain: t(exEn, exHe) });
  const qa = (qEn, qHe, aEn, aHe) => ({ q: t(qEn, qHe), a: t(aEn, aHe) });
  const run = (cmd, en, he) => ({ cmd, what: t(en, he) });

  /* ================================================================ 1. Motherboard */
  INFRA.lessons.push({
    id: "hw-motherboard", track: "foundations", order: 70, icon: "🧩", level: 1, minutes: 9,
    title: t("The Motherboard: How a Computer Fits Together", "לוח האם: איך כל חלקי המחשב מתחברים"),
    tldr: t("The motherboard does no computing. It gives every part power, a place to sit and a path to the CPU. Those paths (memory channels and PCIe lanes) are limited, so the slot you choose can halve the speed of a good part.",
      "לוח האם לא מחשב כלום. הוא נותן לכל רכיב חשמל, מקום לשבת בו ודרך אל ה-CPU. הדרכים האלה (ערוצי זיכרון ו-PCIe lanes) מוגבלות, ולכן בחירה בחריץ הלא נכון יכולה לחתוך בחצי את המהירות של רכיב טוב."),
    analogy: t("Think of a city. The CPU is downtown, RAM is the warehouse next door, and the GPU and SSD are factories. The motherboard is the roads and the power grid. A great factory on a one-lane road still delivers slowly, and two factories that share a road slow each other down.",
      "תחשוב על עיר. ה-CPU הוא מרכז העיר, ה-RAM הוא המחסן הצמוד, וה-GPU וה-SSD הם מפעלים. לוח האם הוא הכבישים ורשת החשמל. גם מפעל מצוין שיושב על כביש עם נתיב אחד מספק לאט, ושני מפעלים שחולקים כביש מאטים זה את זה."),
    sections: [
      sec("What is on the board", "מה יש על הלוח",
        `<p>Open any desktop and you will find the same parts:</p>
<table><tr><th>Part</th><th>What it does</th><th>What to check</th></tr>
<tr><td><strong>CPU socket</strong></td><td>Holds the processor</td><td>It must match exactly: an AMD AM5 chip does not fit an Intel LGA1851 board</td></tr>
<tr><td><strong>DIMM slots</strong></td><td>Hold the RAM sticks</td><td>DDR4 and DDR5 have different notches and are not interchangeable</td></tr>
<tr><td><strong>PCIe slots</strong></td><td>GPU, network and storage cards</td><td>Generation and number of lanes: x1, x4, x8, x16</td></tr>
<tr><td><strong>M.2 slots</strong></td><td>Small SSDs and Wi-Fi cards</td><td>M.2 is only the shape. The slot can carry NVMe or SATA</td></tr>
<tr><td><strong>Chipset</strong></td><td>A hub for slower devices: USB, SATA, extra PCIe</td><td>Everything behind it shares one link to the CPU</td></tr>
<tr><td><strong>VRM</strong></td><td>Turns 12 V from the power supply into about 1 V for the CPU</td><td>A weak VRM overheats and the CPU slows down</td></tr>
<tr><td><strong>Firmware chip + CR2032 battery</strong></td><td>Stores UEFI; the 3 V battery keeps the clock running</td><td>A dead battery means the date resets after a power cut</td></tr></table>
<p>Boards come in standard sizes: ATX (305 × 244 mm), micro-ATX (244 × 244 mm) and Mini-ITX (170 × 170 mm). A smaller board has fewer slots, and it isn't slower.</p>
<p>A <strong>server</strong> board is the same idea with more of everything: often two sockets, 12 memory channels per CPU on recent platforms, redundant power, and a <strong>BMC</strong>, a small computer for remote control (see <a href="#/lesson/datacenter-bare-metal">Data Centers &amp; Bare Metal</a>).</p>`,
        `<p>בכל מחשב שולחני שתפתח תמצא את אותם חלקים:</p>
<table><tr><th>רכיב</th><th>מה הוא עושה</th><th>מה לבדוק</th></tr>
<tr><td><strong>תושבת CPU</strong> (socket)</td><td>מחזיקה את המעבד</td><td>חייבת התאמה מדויקת: מעבד AMD לתושבת AM5 לא נכנס ללוח Intel עם LGA1851</td></tr>
<tr><td><strong>חריצי DIMM</strong></td><td>מחזיקים את מקלות ה-RAM</td><td>ל-DDR4 ול-DDR5 יש חריץ יישור במקום אחר, ואי אפשר להחליף ביניהם</td></tr>
<tr><td><strong>חריצי PCIe</strong></td><td>כרטיסי GPU, רשת ואחסון</td><td>הדור ומספר ה-lanes (בין 1 ל-16)</td></tr>
<tr><td><strong>חריצי M.2</strong></td><td>כונני SSD קטנים וכרטיסי Wi-Fi</td><td>M.2 הוא רק הצורה. בחריץ יכול לעבור NVMe או SATA</td></tr>
<tr><td><strong>Chipset</strong></td><td>רכזת להתקנים איטיים יותר: USB, SATA ו-PCIe נוסף</td><td>כל מה שמחובר אליו חולק קישור אחד אל ה-CPU</td></tr>
<tr><td><strong>VRM</strong></td><td>הופך 12V מספק הכוח לבערך 1V עבור ה-CPU</td><td>VRM חלש מתחמם, וה-CPU מאט</td></tr>
<tr><td><strong>שבב firmware וסוללת CR2032</strong></td><td>שומר את ה-UEFI. הסוללה (3V) מחזיקה את השעון</td><td>סוללה מתה גורמת לתאריך להתאפס אחרי הפסקת חשמל</td></tr></table>
<p>יש גדלים סטנדרטיים: ATX (305 × 244 מ"מ), micro-ATX (244 × 244 מ"מ) ו-Mini-ITX (170 × 170 מ"מ). בלוח קטן יש פחות חריצים, אבל הוא לא איטי יותר.</p>
<p>לוח של <strong>שרת</strong> הוא אותו רעיון עם יותר מהכול: לרוב שתי תושבות, 12 ערוצי זיכרון לכל CPU בפלטפורמות חדשות, אספקת חשמל כפולה ו-<strong>BMC</strong>, מחשב קטן לשליטה מרחוק (ראה <a href="#/lesson/datacenter-bare-metal">Data Centers ו-Bare Metal</a>).</p>`),
      sec("PCIe lanes: the roads", "PCIe lanes: הכבישים",
        `<p><strong>PCIe</strong> connects the CPU to fast devices. A device uses 1, 4, 8 or 16 <strong>lanes</strong>, and every generation doubles the speed of a lane.</p>
<table><tr><th>Generation</th><th>One lane</th><th>x4 (an NVMe SSD)</th><th>x16 (a GPU)</th></tr>
<tr><td>PCIe 3.0</td><td>~1 GB/s</td><td>~4 GB/s</td><td>~16 GB/s</td></tr>
<tr><td>PCIe 4.0</td><td>~2 GB/s</td><td>~8 GB/s</td><td>~32 GB/s</td></tr>
<tr><td>PCIe 5.0</td><td>~4 GB/s</td><td>~16 GB/s</td><td>~63 GB/s</td></tr></table>
<p>Those numbers are per direction. Two rules explain most surprises:</p>
<ul><li><strong>The slower side wins.</strong> A Gen 5 SSD in a Gen 3 slot works, at Gen 3 speed.</li>
<li><strong>Lanes are a budget.</strong> A desktop CPU has roughly 20 to 28 of them, a server CPU such as AMD EPYC has 128. On a desktop, a second SSD can turn the GPU slot from x16 into x8, or switch off two SATA ports. The manual has a table for this.</li></ul>
<blockquote>💡 Real world: this is why GPU servers use server CPUs. Eight GPUs at x16 need 128 lanes before you add a single network card or disk.</blockquote>`,
        `<p><strong>PCIe</strong> מחבר את ה-CPU להתקנים מהירים. כל התקן משתמש במספר קבוע של <strong>lanes</strong> (בין 1 ל-16), וכל דור מכפיל את המהירות של lane.</p>
<table><tr><th>דור</th><th>lane אחד</th><th>x4 (כונן NVMe)</th><th>x16 (כרטיס GPU)</th></tr>
<tr><td>PCIe 3.0</td><td>~1 GB/s</td><td>~4 GB/s</td><td>~16 GB/s</td></tr>
<tr><td>PCIe 4.0</td><td>~2 GB/s</td><td>~8 GB/s</td><td>~32 GB/s</td></tr>
<tr><td>PCIe 5.0</td><td>~4 GB/s</td><td>~16 GB/s</td><td>~63 GB/s</td></tr></table>
<p>המספרים הם לכל כיוון בנפרד. שני כללים מסבירים את רוב ההפתעות:</p>
<ul><li><strong>הצד האיטי קובע.</strong> כונן מדור 5 בחריץ מדור 3 עובד, במהירות של דור 3.</li>
<li><strong>ה-lanes הם תקציב.</strong> למעבד שולחני יש בערך 20 עד 28, ולמעבד שרת כמו AMD EPYC יש 128. במחשב שולחני, SSD שני יכול להוריד את החריץ של ה-GPU מ-x16 ל-x8, או לכבות שני חיבורי SATA. יש על זה טבלה במדריך של הלוח.</li></ul>
<blockquote>💡 מהשטח: זו הסיבה ששרתי GPU בנויים על מעבדי שרת. שמונה כרטיסי GPU ב-x16 צריכים 128 lanes, עוד לפני כרטיס רשת או דיסק אחד.</blockquote>`),
      sec("RAM slots and channels", "חריצי RAM וערוצים",
        `<p>The CPU reads RAM through <strong>channels</strong>, and it uses all of them at the same time. A desktop has two. One stick of DDR5-5600 gives 5600 MT/s × 8 bytes = <strong>44.8 GB/s</strong>. Two sticks in the right slots give <strong>89.6 GB/s</strong>.</p>
<p>So two sticks of 16 GB beat one stick of 32 GB. On most four-slot boards the first pair goes in the 2nd and 4th slots from the CPU (often marked A2 and B2).</p>
<p>New sticks also start at a safe, slow speed. The speed printed on the box is a profile, called XMP (Intel) or EXPO (AMD), that you switch on in UEFI.</p>
<pre>$ sudo dmidecode -t memory | grep -E "Locator|Size|Speed"
        Size: 16 GB
        Locator: DIMM_A2
        Speed: 5600 MT/s
        Configured Memory Speed: 4800 MT/s     # the profile is off</pre>`,
        `<p>ה-CPU קורא מה-RAM דרך <strong>ערוצים</strong>, ומשתמש בכולם במקביל. במחשב שולחני יש שניים. מקל אחד של DDR5-5600 נותן 5600 MT/s כפול 8 bytes, כלומר <strong>44.8 GB/s</strong>. שני מקלות בחריצים הנכונים נותנים <strong>89.6 GB/s</strong>.</p>
<p>לכן שני מקלות של 16 GB עדיפים על מקל אחד של 32 GB. ברוב הלוחות עם ארבעה חריצים, הזוג הראשון נכנס לחריץ השני ולחריץ הרביעי מה-CPU (לרוב מסומנים A2 ו-B2).</p>
<p>מקלות חדשים גם מתחילים במהירות איטית ובטוחה. המהירות שכתובה על הקופסה היא פרופיל שמפעילים ב-UEFI. הוא נקרא XMP אצל Intel ו-EXPO אצל AMD.</p>
<pre>$ sudo dmidecode -t memory | grep -E "Locator|Size|Speed"
        Size: 16 GB
        Locator: DIMM_A2
        Speed: 5600 MT/s
        Configured Memory Speed: 4800 MT/s     # the profile is off</pre>`),
      sec("From the power button to the operating system", "מכפתור ההפעלה ועד מערכת ההפעלה",
        `<ol><li>The power supply reports that its voltages are stable.</li>
<li>The CPU starts running <strong>UEFI</strong> firmware from the chip on the board.</li>
<li><strong>POST</strong>: the firmware tests and configures the RAM, then finds the GPU, disks and USB devices. The first start after a RAM change can take minutes ("memory training").</li>
<li>UEFI reads the boot order and loads a <strong>boot loader</strong> from the EFI partition (GRUB, Windows Boot Manager). With Secure Boot on, it checks the signature first.</li>
<li>The boot loader loads the kernel into RAM, and the operating system takes over.</li></ol>
<p><strong>No picture?</strong> The stage tells you where to look. No fans: power. Fans and no picture: RAM, GPU, or the monitor cable in the wrong socket. UEFI logo and then "no boot device": disk or boot order. Many boards have four small debug LEDs (CPU, DRAM, VGA, BOOT) that point at the stage that failed.</p>
<blockquote>⚠️ Production tip: a firmware update that loses power can leave a board dead. Update servers in small groups, behind a UPS, through the BMC, and read the release notes: many CPU security fixes arrive as microcode inside these updates.</blockquote>`,
        `<ol><li>ספק הכוח מדווח שהמתחים שלו יציבים.</li>
<li>ה-CPU מתחיל להריץ את ה-firmware, כלומר <strong>UEFI</strong>, מהשבב שעל הלוח.</li>
<li><strong>POST</strong>: ה-firmware בודק ומגדיר את ה-RAM, ואז מוצא את ה-GPU, הדיסקים והתקני ה-USB. ההפעלה הראשונה אחרי החלפת RAM יכולה לקחת כמה דקות (memory training).</li>
<li>ה-UEFI קורא את סדר האתחול וטוען <strong>boot loader</strong> ממחיצת ה-EFI (למשל GRUB או Windows Boot Manager). אם Secure Boot פעיל, הוא בודק קודם את החתימה.</li>
<li>ה-boot loader טוען את ה-kernel ל-RAM, ומערכת ההפעלה מקבלת את השליטה.</li></ol>
<p><strong>אין תמונה?</strong> השלב אומר לך איפה לחפש. אין מאווררים: חשמל. יש מאווררים ואין תמונה: RAM, GPU, או כבל מסך בשקע הלא נכון. יש לוגו של UEFI ואז הודעה שאין התקן אתחול: דיסק או סדר אתחול. בלוחות רבים יש ארבע נורות קטנות (CPU, DRAM, VGA, BOOT) שמצביעות על השלב שנכשל.</p>
<blockquote>⚠️ טיפ לפרודקשן: הפסקת חשמל באמצע עדכון firmware יכולה להשבית לוח. עדכן שרתים בקבוצות קטנות, מאחורי UPS, דרך ה-BMC, וקרא את ה-release notes: הרבה תיקוני אבטחה של CPU מגיעים כ-microcode בתוך העדכונים האלה.</blockquote>`)
    ],
    diagram: `            [ RAM ]  2 channels (desktop) / 12 (server)
               |
[ GPU ] ==x16==[ CPU ]==x4==[ NVMe SSD ]
               |
            one shared link
               |
          [ Chipset ]---- USB, SATA, Wi-Fi, LAN, extra M.2`,
    handsOn: [
      run("sudo dmidecode -t baseboard -t bios", "Linux: the board's maker, model and firmware version, without opening the case.", "ב-Linux: היצרן, הדגם וגרסת ה-firmware של הלוח, בלי לפתוח את המארז."),
      run("lspci -tv", "Linux: the PCIe tree. You can see which devices sit directly on the CPU and which are behind the chipset.", "ב-Linux: עץ ה-PCIe. רואים אילו התקנים מחוברים ישירות ל-CPU ואילו נמצאים מאחורי ה-chipset."),
      run("sudo lspci -vv | grep -E 'LnkCap:|LnkSta:'", "What each link can do (LnkCap) and what it does now (LnkSta). A 'downgraded' link can be a wrong slot or just power saving, so check under load.", "מה כל קישור יכול (LnkCap) ומה הוא עושה עכשיו (LnkSta). המילה downgraded יכולה להעיד על חריץ לא נכון או רק על חיסכון בחשמל, אז בדוק בזמן עומס."),
      run("Get-CimInstance Win32_BaseBoard; Get-CimInstance Win32_PhysicalMemory | Select DeviceLocator,Capacity,Speed,ConfiguredClockSpeed", "Windows PowerShell: the same facts about the board and the RAM.", "ב-PowerShell של Windows: אותם פרטים על הלוח ועל ה-RAM.")
    ],
    mnemonic: t("\"Socket, Sticks, Slots, Storage, Supply\": five S's to check before you buy any part.", "\"תושבת, מקלות, חריצים, אחסון, חשמל\": חמישה דברים לבדוק לפני שקונים רכיב."),
    pitfalls: [
      t("Plugging the monitor into the motherboard instead of the graphics card. The picture comes from the CPU's built-in graphics, and the expensive GPU does nothing.", "לחבר את המסך ללוח האם במקום לכרטיס המסך. התמונה מגיעה מהגרפיקה המובנית ב-CPU, וה-GPU היקר לא עושה כלום."),
      t("Buying one large RAM stick. You lose half the memory bandwidth, and integrated graphics suffer most.", "לקנות מקל RAM אחד גדול. מאבדים חצי מרוחב הפס של הזיכרון, והגרפיקה המובנית נפגעת הכי הרבה."),
      t("Assuming that a part that fits also works at full speed. An x16 slot can be wired as x4, and an M.2 slot can support only SATA.", "להניח שרכיב שנכנס למקום גם עובד במהירות מלאה. חריץ בגודל x16 יכול להיות מחווט כ-x4, וחריץ M.2 יכול לתמוך רק ב-SATA.")
    ],
    interview: [
      qa("A new NVMe SSD is rated at 7 GB/s and you measure 3.5 GB/s. Where do you look?", "כונן NVMe חדש מדורג ל-7 GB/s ואתה מודד 3.5 GB/s. איפה תחפש?",
        "Start with the link: lspci -vv shows LnkSta. Gen 3 x4 or Gen 4 x2 gives almost exactly 3.5 GB/s, so the slot, the lane sharing or the CPU generation is the limit. Then check whether the drive sits behind the chipset, whether it overheats, and whether the test uses enough queue depth.",
        "מתחילים מהקישור: הפקודה lspci -vv מציגה LnkSta. דור 3 עם x4 או דור 4 עם x2 נותנים כמעט בדיוק 3.5 GB/s, ואז המגבלה היא החריץ, חלוקת ה-lanes או הדור של ה-CPU. אחר כך בודקים אם הכונן מאחורי ה-chipset, אם הוא מתחמם ואם הבדיקה משתמשת ב-queue depth מספיק."),
      qa("Why do servers have so many memory channels?", "למה לשרתים יש כל כך הרבה ערוצי זיכרון?",
        "Bandwidth must grow with the number of cores. With 96 cores on two channels, each core would get under 1 GB/s. Twelve channels of DDR5-4800 give about 460 GB/s, close to 5 GB/s per core, plus more slots for capacity.",
        "רוחב הפס חייב לגדול עם מספר הליבות. עם 96 ליבות על שני ערוצים, כל ליבה הייתה מקבלת פחות מ-1 GB/s. עם 12 ערוצים של DDR5-4800 מקבלים בערך 460 GB/s, כמעט 5 GB/s לליבה, וגם יותר חריצים לקיבולת.")
    ],
    quiz: [
      q("You have two 16 GB sticks and four slots. What is the best way to install them?", "יש לך שני מקלות של 16 GB וארבעה חריצים. מה הדרך הטובה ביותר להתקין אותם?",
        [["In the two slots closest to the CPU", "בשני החריצים הקרובים ל-CPU"], ["In the slots the manual lists for two sticks, one per channel", "בחריצים שהמדריך מציין לשני מקלות, אחד בכל ערוץ"], ["It makes no difference", "אין הבדל"], ["One stick now, one as a spare", "מקל אחד עכשיו, ואחד בתור רזרבי"]], 1,
        "One stick per channel doubles the bandwidth. Neighboring slots usually share a channel, so follow the manual (usually A2 and B2).", "מקל אחד בכל ערוץ מכפיל את רוחב הפס. חריצים צמודים שייכים לרוב לאותו ערוץ, ולכן הולכים לפי המדריך (לרוב A2 ו-B2)."),
      q("What happens to a PCIe 5.0 SSD in a PCIe 3.0 x4 slot?", "מה קורה לכונן PCIe 5.0 בחריץ PCIe 3.0 x4?",
        [["It does not start", "הוא לא עולה"], ["It can damage the board", "הוא עלול להזיק ללוח"], ["It runs at full speed", "הוא רץ במהירות מלאה"], ["It works at about 4 GB/s at most", "הוא עובד, במקסימום של בערך 4 GB/s"]], 3,
        "PCIe is compatible in both directions. The link settles on the best speed both sides support.", "PCIe תואם לשני הכיוונים. הקישור מתייצב על המהירות הטובה ביותר ששני הצדדים תומכים בה."),
      q("The fans spin, there is no picture, and the DRAM debug LED is lit. What do you try first?", "המאווררים מסתובבים, אין תמונה, והנורה של DRAM דולקת. מה תנסה קודם?",
        [["Reinstall the operating system", "להתקין מחדש את מערכת ההפעלה"], ["Reseat the RAM and test with one stick", "להוציא ולהכניס את ה-RAM, ולבדוק עם מקל אחד"], ["Replace the SSD", "להחליף את ה-SSD"], ["Replace the monitor", "להחליף את המסך"]], 1,
        "The machine stopped at the memory stage of POST. The disk and the operating system come later, so they can't be the cause.", "המחשב נעצר בשלב הזיכרון של ה-POST. הדיסק ומערכת ההפעלה מגיעים מאוחר יותר, ולכן הם לא יכולים להיות הסיבה."),
      q("Why can copying between two SSDs behind the chipset be slower than expected?", "למה העתקה בין שני כונני SSD שמאחורי ה-chipset יכולה להיות איטית מהצפוי?",
        [["They share one link to the CPU", "הם חולקים קישור אחד אל ה-CPU"], ["The chipset compresses the data", "ה-chipset דוחס את הנתונים"], ["M.2 is slower than SATA", "M.2 איטי יותר מ-SATA"], ["The firmware copies one file at a time", "ה-firmware מעתיק קובץ אחד בכל פעם"]], 0,
        "All chipset devices share one uplink. A drive in the M.2 slot that is wired to the CPU has its own lanes.", "כל ההתקנים של ה-chipset חולקים קישור אחד. לכונן בחריץ M.2 שמחווט ישירות ל-CPU יש lanes משלו.")
    ],
    related: ["hw-cpu-gpu-ram", "hw-power-heat", "datacenter-bare-metal", "linux-boot-rescue", "disks-hdd-ssd-nvme"]
  });

  INFRA.visuals["hw-motherboard"] = [{
    kind: "scene", h: 300, after: 4,
    t: t("Power button to kernel", "מכפתור ההפעלה עד ה-kernel"),
    nodes: {
      p: [90, 70, t("Power supply", "ספק כוח"), "off", { w: 140 }],
      c: [360, 70, "CPU", "-", { w: 170 }],
      f: [630, 70, "UEFI", t("firmware chip", "שבב firmware"), { w: 140 }],
      r: [360, 230, "RAM", t("empty", "ריק"), { w: 170 }],
      d: [630, 230, "SSD", "EFI + OS", { w: 140 }]
    },
    links: [["p", "c"], ["c", "f"], ["c", "r"], ["c", "d"]],
    steps: [
      { go: "p>c", say: t("The voltages are stable, so the CPU leaves reset.", "המתחים יציבים, וה-CPU מתחיל לעבוד."), set: { p: "12 V OK" } },
      { go: "f>c", say: t("The first code the CPU runs comes from the firmware chip. The disk isn't involved yet.", "הקוד הראשון שה-CPU מריץ מגיע משבב ה-firmware. הדיסק עוד לא בתמונה."), set: { c: "UEFI" } },
      { go: "c>r>c", say: t("POST tests and tunes the memory. A bad stick stops the machine here, with no picture.", "ה-POST בודק ומכוון את הזיכרון. מקל פגום עוצר את המחשב כאן, בלי תמונה."), set: { c: "POST", r: t("tested", "נבדק") } },
      { go: "d>c>r", say: t("UEFI loads the boot loader from the EFI partition into RAM.", "ה-UEFI טוען את ה-boot loader ממחיצת ה-EFI אל ה-RAM."), set: { c: "boot loader", r: "boot loader" }, pkt: "\\EFI\\ubuntu\\shimx64.efi" },
      { go: "d>c>r", hot: ["r"], say: t("The boot loader loads the kernel. From here the operating system is in charge.", "ה-boot loader טוען את ה-kernel. מכאן מערכת ההפעלה שולטת."), set: { c: "kernel", r: "kernel" }, pkt: "vmlinuz + initramfs" }
    ]
  }];

  /* ================================================================ 2. CPU vs GPU vs RAM */
  INFRA.lessons.push({
    id: "hw-cpu-gpu-ram", track: "foundations", order: 71, icon: "🎛", level: 1, minutes: 9,
    title: t("CPU vs GPU vs RAM vs VRAM: Who Does What", "CPU מול GPU מול RAM מול VRAM: מי עושה מה"),
    tldr: t("The CPU makes decisions quickly, one after another. The GPU does the same simple math on thousands of items at once. RAM and VRAM hold the data they work on. A slow program waits for one of the four, and you can measure which one.",
      "ה-CPU מקבל החלטות מהר, אחת אחרי השנייה. ה-GPU עושה את אותו חישוב פשוט על אלפי פריטים בבת אחת. ה-RAM וה-VRAM מחזיקים את הנתונים שעליהם הם עובדים. תוכנה איטית מחכה לאחד מהארבעה, ואפשר למדוד למי."),
    analogy: t("A kitchen. The CPU is a few expert chefs who can cook anything and change plans mid-recipe. The GPU is 10,000 helpers who can only chop, all in step. RAM is the counter: whatever isn't on it has to come from the fridge (the SSD). VRAM is the helpers' own counter, in another building, and everything must be carried over to it first.",
      "מטבח. ה-CPU הוא כמה שפים מומחים שיודעים לבשל הכול ולשנות תוכנית באמצע המתכון. ה-GPU הוא 10,000 עוזרים שיודעים רק לחתוך, כולם באותו קצב. ה-RAM הוא משטח העבודה: מה שלא נמצא עליו צריך להביא מהמקרר (ה-SSD). ה-VRAM הוא משטח העבודה של העוזרים, בבניין אחר, וקודם צריך לסחוב אליו הכול."),
    sections: [
      sec("CPU and GPU: few and smart, many and simple", "CPU ו-GPU: מעטים וחכמים, רבים ופשוטים",
        `<table><tr><th></th><th>CPU</th><th>GPU</th></tr>
<tr><td><strong>Cores</strong></td><td>4 to 192 large ones</td><td>Thousands of small ones</td></tr>
<tr><td><strong>Goal</strong></td><td>Finish one task soon (latency)</td><td>Finish a huge batch (throughput)</td></tr>
<tr><td><strong>Good at</strong></td><td>Branches, system calls, databases, web servers</td><td>The same operation on many numbers: pixels, matrices, video</td></tr>
<tr><td><strong>Bad at</strong></td><td>Multiplying billions of numbers</td><td>Code full of <code>if</code>s, and small jobs</td></tr>
<tr><td><strong>Memory</strong></td><td>RAM: large, can be expanded</td><td>VRAM: smaller, very fast, soldered</td></tr></table>
<p>The chip area tells the story. Much of a CPU core is cache and logic that guesses what comes next (branch prediction, out-of-order execution). A GPU spends that area on math units and runs threads in groups of 32 (NVIDIA calls a group a <em>warp</em>). When half of a group takes the <code>if</code> and half takes the <code>else</code>, the GPU runs both sides one after the other.</p>
<p>The <strong>GPU never works alone</strong>. A program on the CPU prepares the data, sends it, and tells the GPU what to run.</p>
<p>An <strong>NPU</strong> (in phones and new laptops) is narrower still: it runs small AI models with very little power. Google's TPU is the data center version of that idea.</p>`,
        `<table><tr><th></th><th>CPU</th><th>GPU</th></tr>
<tr><td><strong>ליבות</strong></td><td>4 עד 192 גדולות</td><td>אלפי ליבות קטנות</td></tr>
<tr><td><strong>מטרה</strong></td><td>לסיים משימה אחת מהר (latency)</td><td>לסיים כמות ענקית (throughput)</td></tr>
<tr><td><strong>טוב ב</strong></td><td>תנאים, קריאות למערכת, מסדי נתונים, שרתי web</td><td>אותה פעולה על הרבה מספרים: פיקסלים, מטריצות, וידאו</td></tr>
<tr><td><strong>חלש ב</strong></td><td>הכפלה של מיליארדי מספרים</td><td>קוד מלא ב-<code>if</code> ומשימות קטנות</td></tr>
<tr><td><strong>זיכרון</strong></td><td>RAM: גדול, אפשר להרחיב</td><td>VRAM: קטן יותר, מהיר מאוד, מולחם</td></tr></table>
<p>שטח השבב מספר את הסיפור. חלק גדול מליבת CPU הוא cache ולוגיקה שמנחשת מה יבוא עכשיו (branch prediction, out-of-order execution). ה-GPU משקיע את השטח הזה ביחידות חישוב ומריץ threads בקבוצות של 32 (אצל NVIDIA קבוצה נקראת <em>warp</em>). אם חצי מהקבוצה נכנסת ל-<code>if</code> וחצי ל-<code>else</code>, ה-GPU מריץ את שני הצדדים זה אחרי זה.</p>
<p><strong>ה-GPU אף פעם לא עובד לבד</strong>. תוכנה ב-CPU מכינה את הנתונים, שולחת אותם ואומרת ל-GPU מה להריץ.</p>
<p>שבב <strong>NPU</strong> (בטלפונים ובמחשבים ניידים חדשים) מתמחה עוד יותר: הוא מריץ מודלי AI קטנים במעט מאוד חשמל. ה-TPU של Google הוא אותו רעיון ב-data center.</p>`),
      sec("RAM and VRAM: size and bandwidth", "RAM ו-VRAM: גודל ורוחב פס",
        `<p>Memory has two separate numbers: how much <strong>fits</strong>, and how fast it <strong>flows</strong>.</p>
<table><tr><th>Memory</th><th>Typical size</th><th>Bandwidth</th></tr>
<tr><td>NVMe SSD (PCIe 4.0)</td><td>1 to 4 TB</td><td>~7 GB/s</td></tr>
<tr><td>Desktop RAM, 2 × DDR5-5600</td><td>32 to 64 GB</td><td>~90 GB/s</td></tr>
<tr><td>PCIe 5.0 x16 (RAM to VRAM)</td><td>-</td><td>~63 GB/s</td></tr>
<tr><td>Gaming GPU, GDDR7 (RTX 5090)</td><td>32 GB</td><td>~1,800 GB/s</td></tr>
<tr><td>Data center GPU, HBM3 (H100 SXM)</td><td>80 GB</td><td>~3,350 GB/s</td></tr></table>
<p><strong>Why AI cares about this.</strong> To write one token, an LLM reads all of its weights. The upper limit is bandwidth ÷ model size. For an 8B model in 4-bit (about 5 GB):</p>
<pre>desktop RAM :   90 / 5 =  ~18 tokens/s at most
RTX 5090    : 1800 / 5 = ~360 tokens/s at most</pre>
<p>Real results are lower, but the ratio holds. If the model doesn't fit in VRAM, part of it stays in RAM and the whole thing drops toward RAM speed.</p>
<p>Some machines have <strong>unified memory</strong> (Apple silicon, game consoles): the CPU and GPU share one pool, so there is no copy. That is how a laptop can load a model that doesn't fit in a gaming GPU.</p>
<blockquote>💡 Real world: more RAM does not make a program faster once everything fits. Going from 8 to 16 GB on a machine that swaps feels like a new computer. Going from 64 to 128 GB on a laptop usually changes nothing.</blockquote>`,
        `<p>לזיכרון יש שני מספרים נפרדים: כמה <strong>נכנס</strong> אליו, וכמה מהר הנתונים <strong>זורמים</strong>.</p>
<table><tr><th>זיכרון</th><th>גודל אופייני</th><th>רוחב פס</th></tr>
<tr><td>כונן NVMe (PCIe 4.0)</td><td>1 עד 4 TB</td><td>~7 GB/s</td></tr>
<tr><td>זיכרון שולחני, 2 × DDR5-5600</td><td>32 עד 64 GB</td><td>~90 GB/s</td></tr>
<tr><td>קישור PCIe 5.0 x16 (בין RAM ל-VRAM)</td><td>-</td><td>~63 GB/s</td></tr>
<tr><td>כרטיס גיימינג, GDDR7 (RTX 5090)</td><td>32 GB</td><td>~1,800 GB/s</td></tr>
<tr><td>כרטיס data center, HBM3 (H100 SXM)</td><td>80 GB</td><td>~3,350 GB/s</td></tr></table>
<p><strong>למה זה חשוב ל-AI.</strong> כדי לכתוב token אחד, מודל LLM קורא את כל המשקלים שלו. הגבול העליון הוא רוחב הפס חלקי גודל המודל. עבור מודל של 8B ב-4-bit (בערך 5 GB):</p>
<pre>desktop RAM :   90 / 5 =  ~18 tokens/s at most
RTX 5090    : 1800 / 5 = ~360 tokens/s at most</pre>
<p>במציאות מקבלים פחות, אבל היחס נשמר. אם המודל לא נכנס ל-VRAM, חלק ממנו נשאר ב-RAM והכול יורד לכיוון המהירות של ה-RAM.</p>
<p>יש מחשבים עם <strong>זיכרון משותף</strong> (Apple silicon, קונסולות משחק): ה-CPU וה-GPU חולקים מאגר אחד, ולכן אין העתקה. כך מחשב נייד יכול לטעון מודל שלא נכנס לכרטיס גיימינג.</p>
<blockquote>💡 מהשטח: אחרי שהכול נכנס, עוד RAM לא מאיץ תוכנה. מעבר מ-8 ל-16 GB במחשב שעושה swap מרגיש כמו מחשב חדש. מעבר מ-64 ל-128 GB במחשב נייד לרוב לא משנה כלום.</blockquote>`),
      sec("When the GPU pays off, and when the trip costs more", "מתי ה-GPU משתלם, ומתי הדרך יקרה יותר",
        `<p>Using a GPU has a fixed cost: copy the data there, start the job, copy the result back.</p>
<pre>Adding two arrays of 1,000 numbers
  CPU : under 1 microsecond
  GPU : ~10+ microseconds just to send the work      -> CPU wins

Multiplying two 10,000 x 10,000 matrices
  2 x 10^12 operations
  CPU at 1 TFLOPS  : ~2 s
  GPU at 50 TFLOPS : ~0.04 s, plus ~0.02 s of copying -> GPU wins</pre>
<p>Three questions decide it:</p>
<ol><li>Is it the <strong>same operation</strong> on a lot of data?</li>
<li>Is there <strong>a lot of math for each byte</strong> that you copy?</li>
<li>Does the data <strong>fit in VRAM</strong>?</li></ol>
<p>That is why databases and API servers stay on the CPU, and why training, video, 3D and simulation moved to the GPU.</p>`,
        `<p>לשימוש ב-GPU יש עלות קבועה: להעתיק אליו את הנתונים, להתחיל את העבודה ולהעתיק את התוצאה חזרה.</p>
<pre>Adding two arrays of 1,000 numbers
  CPU : under 1 microsecond
  GPU : ~10+ microseconds just to send the work      -> CPU wins

Multiplying two 10,000 x 10,000 matrices
  2 x 10^12 operations
  CPU at 1 TFLOPS  : ~2 s
  GPU at 50 TFLOPS : ~0.04 s, plus ~0.02 s of copying -> GPU wins</pre>
<p>שלוש שאלות מכריעות:</p>
<ol><li>האם זו <strong>אותה פעולה</strong> על הרבה נתונים?</li>
<li>האם יש <strong>הרבה חישוב על כל byte</strong> שמעתיקים?</li>
<li>האם הנתונים <strong>נכנסים ל-VRAM</strong>?</li></ol>
<p>לכן מסדי נתונים ושרתי API נשארים על ה-CPU, ולכן אימון מודלים, וידאו, תלת-ממד וסימולציות עברו ל-GPU.</p>`),
      sec("Find the bottleneck", "למצוא את צוואר הבקבוק",
        `<table><tr><th>What you see</th><th>What is limiting you</th><th>What helps</th></tr>
<tr><td>One core at 100%, the rest idle</td><td>Single-thread speed</td><td>Faster cores or parallel code. More cores won't help</td></tr>
<tr><td>All cores at 100%</td><td>CPU</td><td>More cores, better code</td></tr>
<tr><td>CPU low, disk busy, <code>si</code>/<code>so</code> above 0 in <code>vmstat</code></td><td>RAM is full and the machine swaps</td><td>More RAM</td></tr>
<tr><td>GPU at 100%</td><td>GPU</td><td>In training, this is what you want</td></tr>
<tr><td>GPU at 30%, one CPU core at 100%</td><td>The CPU can't feed the GPU</td><td>More data loader workers, faster decoding</td></tr>
<tr><td>"CUDA out of memory"</td><td>VRAM size</td><td>Smaller batch, quantization, a larger card</td></tr></table>
<blockquote>⚠️ Production tip: <code>nvidia-smi</code> shows "GPU-Util" as the share of time in which <em>any</em> work ran. A card can show 100% while most of its cores idle. Compare real throughput (tokens/s, images/s) too.</blockquote>`,
        `<table><tr><th>מה רואים</th><th>מה מגביל</th><th>מה עוזר</th></tr>
<tr><td>ליבה אחת ב-100% והשאר פנויות</td><td>מהירות של thread בודד</td><td>ליבות מהירות יותר או קוד מקבילי. עוד ליבות לא יעזרו</td></tr>
<tr><td>כל הליבות ב-100%</td><td>CPU</td><td>עוד ליבות, קוד יעיל יותר</td></tr>
<tr><td>ה-CPU נמוך, הדיסק עמוס, והערכים <code>si</code>/<code>so</code> מעל 0 ב-<code>vmstat</code></td><td>ה-RAM מלא והמחשב עושה swap</td><td>עוד RAM</td></tr>
<tr><td>ה-GPU ב-100%</td><td>GPU</td><td>באימון מודלים זה בדיוק מה שרוצים</td></tr>
<tr><td>ה-GPU ב-30% וליבת CPU אחת ב-100%</td><td>ה-CPU לא מספיק להאכיל את ה-GPU</td><td>עוד workers ל-data loader, פענוח מהיר יותר</td></tr>
<tr><td>השגיאה CUDA out of memory</td><td>גודל ה-VRAM</td><td>batch קטן יותר, quantization או כרטיס גדול יותר</td></tr></table>
<blockquote>⚠️ טיפ לפרודקשן: הערך GPU-Util ב-<code>nvidia-smi</code> הוא אחוז הזמן שבו רצה עבודה <em>כלשהי</em>. כרטיס יכול להציג 100% בזמן שרוב הליבות שלו פנויות. השווה גם את התפוקה האמיתית (tokens/s, תמונות לשנייה).</blockquote>`)
    ],
    handsOn: [
      run("lscpu | grep -E 'Model name|^CPU\\(s\\)|Thread|L3'; free -h", "Linux: your CPU, its threads and cache, and the RAM that is really available.", "ב-Linux: ה-CPU, ה-threads וה-cache שלו, וכמה RAM באמת זמין."),
      run("nvidia-smi dmon -s pucm", "NVIDIA cards: a live line per second with power, utilization, clocks and VRAM.", "בכרטיסי NVIDIA: שורה לכל שנייה עם הספק, ניצולת, תדרים ו-VRAM."),
      run("vmstat 1 5", "Columns si and so are swap in and out. If they stay above 0, you are out of RAM.", "העמודות si ו-so הן swap פנימה והחוצה. אם הן נשארות מעל 0, נגמר ה-RAM."),
      run("python -c \"import os,time;t=time.time();sum(i*i for i in range(10**7));print(os.cpu_count(),'cores, one used:',round(time.time()-t,2),'s')\"", "Run it and watch the CPU graph: one core works, the rest don't. That is a single-thread limit.", "הרץ והסתכל על גרף ה-CPU: ליבה אחת עובדת והשאר לא. זו מגבלה של thread בודד.")
    ],
    mnemonic: t("\"CPU decides, GPU multiplies, RAM holds, VRAM feeds.\"", "\"CPU מחליט, GPU מכפיל, RAM מחזיק, VRAM מאכיל.\""),
    pitfalls: [
      t("Comparing CPUs by GHz. Work per clock differs between generations, so a new 4 GHz core can beat an old 5 GHz one.", "להשוות מעבדים לפי GHz. כמות העבודה בכל מחזור שעון משתנה בין דורות, ולכן ליבה חדשה ב-4 GHz יכולה לנצח ליבה ישנה ב-5 GHz."),
      t("Comparing CPU cores with GPU cores. A 'CUDA core' is closer to one math unit inside a CPU core than to a whole core.", "להשוות בין ליבות CPU לליבות GPU. ליבת CUDA דומה יותר ליחידת חישוב אחת בתוך ליבת CPU מאשר לליבה שלמה."),
      t("Choosing a GPU for AI by speed only. If the model doesn't fit in VRAM, a faster card with less memory is the slower choice.", "לבחור GPU ל-AI רק לפי מהירות. אם המודל לא נכנס ל-VRAM, כרטיס מהיר עם פחות זיכרון הוא הבחירה האיטית.")
    ],
    interview: [
      qa("Why not run everything on GPUs?", "למה לא להריץ הכול על GPU?",
        "Most server code is branchy, does little math per request and waits for I/O. GPU threads move in groups, so branches waste them, and each job pays for a copy over PCIe. GPUs win when the same math runs on large batches that stay in VRAM.",
        "רוב הקוד בשרתים מלא בתנאים, עושה מעט חישוב לכל בקשה ומחכה ל-I/O. ה-threads של GPU מתקדמים בקבוצות, אז תנאים מבזבזים אותם, וכל עבודה משלמת על העתקה דרך PCIe. ה-GPU מנצח כשאותו חישוב רץ על כמויות גדולות שנשארות ב-VRAM."),
      qa("GPU utilization in training is 35%. What do you do?", "הניצולת של ה-GPU באימון היא 35%. מה תעשה?",
        "Find out what the GPU waits for. Profile one step: time spent in data loading, in copying and in compute. Usually the input pipeline is the limit, so add workers, pin memory, prefetch, or store the data already decoded. If the input is fine, try a larger batch.",
        "מבררים למה ה-GPU מחכה. עושים profiling לצעד אחד: כמה זמן הלך על טעינת נתונים, על העתקה ועל חישוב. לרוב המגבלה היא צינור הקלט, ואז מוסיפים workers, משתמשים ב-pinned memory, עושים prefetch או שומרים נתונים מפוענחים מראש. אם הקלט תקין, מנסים batch גדול יותר.")
    ],
    quiz: [
      q("Which job suits a GPU best?", "איזו משימה הכי מתאימה ל-GPU?",
        [["Parsing one large JSON file", "פענוח קובץ JSON אחד גדול"], ["Handling 10,000 open web connections", "טיפול ב-10,000 חיבורי web פתוחים"], ["Multiplying two large matrices", "הכפלה של שתי מטריצות גדולות"], ["Looking up a row by its key", "חיפוש שורה לפי מפתח"]], 2,
        "The same multiply-and-add on a huge number of values, with a lot of math for each byte copied.", "אותה פעולה של כפל וחיבור על כמות ענקית של ערכים, עם הרבה חישוב על כל byte שמעתיקים."),
      q("A 5 GB model reads all its weights for every token. Memory gives 100 GB/s. What is the ceiling?", "מודל של 5 GB קורא את כל המשקלים לכל token. הזיכרון נותן 100 GB/s. מה הגבול העליון?",
        ["5 tokens/s", "20 tokens/s", "100 tokens/s", "500 tokens/s"], 1,
        "100 ÷ 5 = 20. Extra compute can't help when memory bandwidth is the limit.", "100 חלקי 5 הם 20. עוד כוח חישוב לא יעזור כשהמגבלה היא רוחב הפס של הזיכרון."),
      q("A program is slow, one of 16 cores is at 100%, and RAM is half empty. What helps?", "תוכנה איטית, ליבה אחת מתוך 16 ב-100%, וחצי מה-RAM פנוי. מה יעזור?",
        [["More RAM", "עוד RAM"], ["A 32-core CPU", "מעבד עם 32 ליבות"], ["A faster single core, or parallel code", "ליבה בודדת מהירה יותר, או קוד מקבילי"], ["A faster SSD", "SSD מהיר יותר"]], 2,
        "The work runs on one thread. 15 cores are already idle, so adding more changes nothing.", "העבודה רצה על thread אחד. כבר עכשיו 15 ליבות פנויות, ולכן תוספת ליבות לא תשנה כלום.")
    ],
    related: ["cpu", "memory", "memory-hierarchy", "hw-arm-intel-amd", "gpu-frame-rendering", "ai-gpu-clusters", "k8s-gpu-inference"]
  });

  INFRA.visuals["hw-cpu-gpu-ram"] = [{
    kind: "scene", h: 290, after: 3,
    t: t("The trip to the GPU and back", "הדרך אל ה-GPU וחזרה"),
    intro: t("One training step. Watch how many hops happen before any math.", "צעד אימון אחד. שים לב כמה קפיצות יש לפני שמתחיל חישוב."),
    nodes: {
      d: [80, 70, "SSD", "~7 GB/s", { w: 120 }],
      r: [270, 70, "RAM", "~90 GB/s", { w: 130 }],
      c: [270, 220, "CPU", "-", { w: 150 }],
      v: [480, 70, "VRAM", "~1,800 GB/s", { w: 130 }],
      g: [480, 220, "GPU", t("idle", "מחכה"), { w: 150 }]
    },
    links: [["d", "r"], ["r", "c"], ["r", "v"], ["v", "g"]],
    steps: [
      { go: "d>r", say: t("Images come from the SSD into RAM. This is the slowest hop.", "התמונות עוברות מה-SSD ל-RAM. זו הקפיצה האיטית ביותר.") },
      { go: "r>c>r", say: t("The CPU decodes and resizes them. The GPU is still idle, and you still pay for it.", "ה-CPU מפענח ומקטין אותן. ה-GPU עדיין מחכה, ואתה עדיין משלם עליו."), set: { c: t("decoding", "מפענח") } },
      { go: "r>v", say: t("The batch crosses PCIe into VRAM.", "ה-batch עובר דרך PCIe אל ה-VRAM."), pkt: "PCIe 5.0 x16: ~63 GB/s", set: { c: t("next batch", "ה-batch הבא") } },
      { go: ["v>g", "g>v", "v>g"], hot: ["g"], say: t("Now thousands of cores read and write VRAM many times, without leaving the card. This is where the GPU wins.", "עכשיו אלפי ליבות קוראות וכותבות ל-VRAM שוב ושוב, בלי לצאת מהכרטיס. כאן ה-GPU מנצח."), set: { g: t("working", "עובד") } },
      { go: "v>r", say: t("Only a small result returns: a loss value, or one token.", "רק תוצאה קטנה חוזרת: ערך loss, או token אחד."), pkt: "loss = 0.231", set: { g: t("idle", "מחכה") } }
    ]
  }];

  /* ================================================================ 3. Arm vs Intel vs AMD */
  INFRA.lessons.push({
    id: "hw-arm-intel-amd", track: "foundations", order: 72, icon: "🥊", level: 2, minutes: 10,
    title: t("Arm vs Intel vs AMD: Architectures, Servers and Your Docker Images", "Arm מול Intel מול AMD: ארכיטקטורות, שרתים וה-Docker images שלך"),
    tldr: t("Intel and AMD make chips that run the same machine code (x86-64). Arm is a different machine code (arm64), used by phones, Apple Macs and cloud CPUs such as AWS Graviton. A binary for one does not run on the other, so before you move to cheaper Arm servers, build your images for both.",
      "Intel ו-AMD מייצרות שבבים שמריצים את אותו קוד מכונה (x86-64). Arm הוא קוד מכונה אחר (arm64), שמשמש טלפונים, מחשבי Mac ומעבדי ענן כמו AWS Graviton. קובץ הרצה של אחד לא רץ על השני, ולכן לפני שעוברים לשרתי Arm זולים יותר, בונים images לשניהם."),
    analogy: t("Machine code is a language. Intel and AMD are two publishers that print books in the same language, so any reader can switch between them. Arm is another language. Arm Ltd. mostly doesn't print books: it licenses the language and some ready-made chapters, and Apple, Amazon and Qualcomm print their own. An emulator is a live interpreter: you understand everything, slowly.",
      "קוד מכונה הוא שפה. Intel ו-AMD הן שתי הוצאות שמדפיסות ספרים באותה שפה, וכל קורא יכול לעבור ביניהן. Arm היא שפה אחרת. חברת Arm כמעט לא מדפיסה ספרים: היא נותנת רישיון לשפה ולכמה פרקים מוכנים, ו-Apple, Amazon ו-Qualcomm מדפיסות בעצמן. אמולטור הוא מתורגמן חי: מבינים הכול, אבל לאט."),
    sections: [
      sec("Two questions people mix up", "שתי שאלות שאנשים מערבבים",
        `<p><strong>Question 1: which instruction set (ISA)?</strong> This is the list of instructions the chip understands. It decides which binaries run.</p>
<table><tr><th>ISA</th><th>Other names</th><th>Who makes the chips</th><th>Where</th></tr>
<tr><td><strong>x86-64</strong></td><td>amd64, x64</td><td>Intel, AMD</td><td>Most PCs and servers, PlayStation 5, Xbox</td></tr>
<tr><td><strong>arm64</strong></td><td>AArch64</td><td>Apple, Qualcomm, AWS, Google, Microsoft, NVIDIA, Ampere</td><td>Phones, Macs since 2020, cloud servers, Raspberry Pi</td></tr>
<tr><td><strong>RISC-V</strong></td><td>riscv64</td><td>Many, the ISA is open</td><td>Mostly small controllers for now</td></tr></table>
<p><strong>Question 2: which design?</strong> Two chips with the same ISA can differ in speed, power, cache and price. Intel against AMD is <em>only</em> this question: your software runs on both without a change.</p>
<p>The name <code>amd64</code> confuses everyone. AMD designed the 64-bit extension of Intel's x86, and Intel adopted it. So an <code>amd64</code> package is the right one for an Intel CPU.</p>`,
        `<p><strong>שאלה 1: איזה סט פקודות (ISA)?</strong> זו רשימת הפקודות שהשבב מבין. היא קובעת אילו קובצי הרצה ירוצו.</p>
<table><tr><th>ISA</th><th>שמות נוספים</th><th>מי מייצר שבבים</th><th>איפה</th></tr>
<tr><td><strong>x86-64</strong></td><td>amd64, x64</td><td>Intel, AMD</td><td>רוב המחשבים והשרתים, PlayStation 5, Xbox</td></tr>
<tr><td><strong>arm64</strong></td><td>AArch64</td><td>Apple, Qualcomm, AWS, Google, Microsoft, NVIDIA, Ampere</td><td>טלפונים, מחשבי Mac מאז 2020, שרתי ענן, Raspberry Pi</td></tr>
<tr><td><strong>RISC-V</strong></td><td>riscv64</td><td>רבים, ה-ISA פתוח</td><td>בינתיים בעיקר בקרים קטנים</td></tr></table>
<p><strong>שאלה 2: איזה תכנון?</strong> שני שבבים עם אותו ISA יכולים להיות שונים במהירות, בהספק, ב-cache ובמחיר. ההשוואה בין Intel ל-AMD היא <em>רק</em> השאלה הזו: התוכנה שלך רצה על שניהם בלי שינוי.</p>
<p>השם <code>amd64</code> מבלבל את כולם. AMD תכננה את ההרחבה ל-64 bit של x86 של Intel, ו-Intel אימצה אותה. לכן חבילת <code>amd64</code> היא הנכונה גם למעבד Intel.</p>`),
      sec("Is Arm more efficient? CISC, RISC and what really matters", "האם Arm יעיל יותר? CISC, RISC ומה באמת חשוב",
        `<p>The classic answer: x86 is <strong>CISC</strong> (complex instructions of 1 to 15 bytes) and Arm is <strong>RISC</strong> (simple instructions, always 4 bytes). It is true, and it explains less than people think. Modern x86 chips break instructions into small internal operations that look a lot like RISC.</p>
<p>What differs in practice:</p>
<ul><li><strong>Decoding.</strong> Fixed-size instructions are easier to decode many at a time.</li>
<li><strong>Goals.</strong> Arm designs grew up in phones, where every milliwatt counts. Desktop x86 grew up chasing the highest clock.</li>
<li><strong>Integration.</strong> Apple puts the CPU, GPU and memory controller on one chip, on the newest manufacturing process. Much of the Mac's battery life comes from that, not from the ISA.</li>
<li><strong>What a vCPU is.</strong> On most Intel cloud instances a vCPU is one <em>hyperthread</em>, half a core. On Graviton it is a whole core. Recent AMD instances on AWS (M7a and later) also give a whole core. That alone changes a price comparison.</li></ul>
<p><strong>Intel against AMD.</strong> AMD builds large CPUs out of small <em>chiplets</em>, which made high core counts cheaper. Intel mixes fast P-cores with small E-cores on desktops, and sells Xeon 6 as either all P-cores or all E-cores. The lead changes every year or two, so compare the two exact models on your own workload.</p>`,
        `<p>התשובה הקלאסית: x86 הוא <strong>CISC</strong> (פקודות מורכבות באורך 1 עד 15 bytes) ו-Arm הוא <strong>RISC</strong> (פקודות פשוטות, תמיד 4 bytes). זה נכון, ומסביר פחות ממה שחושבים. שבבי x86 מודרניים מפרקים כל פקודה לפעולות פנימיות קטנות שדומות מאוד ל-RISC.</p>
<p>מה באמת שונה:</p>
<ul><li><strong>פענוח.</strong> קל יותר לפענח הרבה פקודות במקביל כשכולן באותו גודל.</li>
<li><strong>מטרות.</strong> תכנוני Arm גדלו בטלפונים, ושם כל מיליוואט חשוב. ה-x86 השולחני גדל במרוץ אחרי התדר הגבוה ביותר.</li>
<li><strong>אינטגרציה.</strong> Apple שמה את ה-CPU, ה-GPU ובקר הזיכרון על שבב אחד, בתהליך הייצור החדש ביותר. חלק גדול מחיי הסוללה של Mac מגיע משם, ולא מה-ISA.</li>
<li><strong>מה זה vCPU.</strong> ב-vCPU של רוב שרתי הענן עם Intel מקבלים <em>hyperthread</em> אחד, כלומר חצי ליבה. ב-Graviton הוא ליבה שלמה. גם שרתי AMD החדשים ב-AWS (M7a ומעלה) נותנים ליבה שלמה. זה לבד משנה השוואת מחירים.</li></ul>
<p><strong>Intel מול AMD.</strong> AMD בונה מעבדים גדולים מהרבה <em>chiplets</em> קטנים, וכך הוזילה מעבדים עם הרבה ליבות. Intel משלבת במחשבים שולחניים ליבות P מהירות עם ליבות E קטנות, ומוכרת את Xeon 6 בגרסה של ליבות P בלבד או E בלבד. ההובלה מתחלפת כל שנה או שנתיים, אז השווה שני דגמים מדויקים על העומס שלך.</p>`),
      sec("Docker on two architectures", "Docker על שתי ארכיטקטורות",
        `<p>This is where most engineers meet the topic. You build an image on a Mac (arm64), deploy it to an x86 node and get:</p>
<pre>exec /app/server: exec format error</pre>
<p>The kernel found a file in a machine code it doesn't speak. The fix is a <strong>multi-platform image</strong>: one tag that points to a separate image for each architecture. Each machine pulls the one that fits.</p>
<pre># what does this tag support?
$ docker buildx imagetools inspect python:3.13-slim | grep Platform
  Platform:    linux/amd64
  Platform:    linux/arm64/v8

# build and push both
$ docker buildx build --platform linux/amd64,linux/arm64 -t registry.example.com/api:1.4 --push .</pre>
<p>Docker documents three ways to do it:</p>
<table><tr><th>Way</th><th>Speed</th><th>When</th></tr>
<tr><td><strong>QEMU emulation</strong></td><td>Slow, above all for compiling</td><td>Small images, interpreted languages</td></tr>
<tr><td><strong>Native nodes</strong></td><td>Fast</td><td>CI that has an amd64 runner and an arm64 runner</td></tr>
<tr><td><strong>Cross-compilation</strong></td><td>Fast</td><td>Go and Rust</td></tr></table>
<pre># Go: the compiler runs natively and writes code for the target
FROM --platform=$BUILDPLATFORM golang:1.26 AS build
ARG TARGETOS TARGETARCH
WORKDIR /src
COPY . .
RUN CGO_ENABLED=0 GOOS=$TARGETOS GOARCH=$TARGETARCH go build -o /server .
FROM gcr.io/distroless/static
COPY --from=build /server /server
ENTRYPOINT ["/server"]</pre>`,
        `<p>כאן רוב המהנדסים פוגשים את הנושא. בונים image על Mac (arm64), עושים deploy ל-node של x86 ומקבלים:</p>
<pre>exec /app/server: exec format error</pre>
<p>ה-kernel מצא קובץ בקוד מכונה שהוא לא מכיר. הפתרון הוא <strong>multi-platform image</strong>: tag אחד שמצביע על image נפרד לכל ארכיטקטורה. כל מכונה מושכת את זה שמתאים לה.</p>
<pre># what does this tag support?
$ docker buildx imagetools inspect python:3.13-slim | grep Platform
  Platform:    linux/amd64
  Platform:    linux/arm64/v8

# build and push both
$ docker buildx build --platform linux/amd64,linux/arm64 -t registry.example.com/api:1.4 --push .</pre>
<p>בתיעוד של Docker יש שלוש דרכים:</p>
<table><tr><th>דרך</th><th>מהירות</th><th>מתי</th></tr>
<tr><td><strong>אמולציה עם QEMU</strong></td><td>איטית, בעיקר בקומפילציה</td><td>images קטנים, שפות interpreted</td></tr>
<tr><td><strong>מכונות native</strong></td><td>מהירה</td><td>CI שיש בו runner של amd64 ו-runner של arm64</td></tr>
<tr><td><strong>Cross-compilation</strong></td><td>מהירה</td><td>Go ו-Rust</td></tr></table>
<pre># Go: the compiler runs natively and writes code for the target
FROM --platform=$BUILDPLATFORM golang:1.26 AS build
ARG TARGETOS TARGETARCH
WORKDIR /src
COPY . .
RUN CGO_ENABLED=0 GOOS=$TARGETOS GOARCH=$TARGETARCH go build -o /server .
FROM gcr.io/distroless/static
COPY --from=build /server /server
ENTRYPOINT ["/server"]</pre>`),
      sec("Moving a service to Arm", "להעביר שירות ל-Arm",
        `<p>AWS says Graviton instances cost up to 20% less than comparable x86 ones. Other clouds have their own Arm CPUs: Google Axion and Azure Cobalt. Managed services (databases, caches, Lambda) are the easiest first step, because there you change a setting, not a binary.</p>
<ol><li><strong>List what you run.</strong> Pure Python, Java, Node and Go code usually just works. Check native parts: Python wheels, Node native modules, JNI libraries, old vendor agents.</li>
<li><strong>Build both architectures</strong>, and run the tests on real arm64 runners.</li>
<li><strong>Check the sidecars.</strong> One DaemonSet (logging, security) without an arm64 image blocks every new node.</li>
<li><strong>Send a small share of traffic</strong> and compare requests per second <em>per dollar</em> at the same p99.</li></ol>
<pre># Kubernetes: keep a service that has only an amd64 image off the Arm nodes
spec:
  nodeSelector:
    kubernetes.io/arch: amd64</pre>
<p><strong>The bug that waits for you.</strong> x86 keeps a fairly strict order of memory writes as other cores see them. Arm is allowed to reorder more. Code with a missing lock or a missing atomic can run for years on x86 and fail once a day on Arm. The bug was always there.</p>
<blockquote>⚠️ Production tip: some Arm Linux kernels use 64 KB memory pages instead of 4 KB. Software built for 4 KB pages (older jemalloc builds, some databases) can crash at start. Check with <code>getconf PAGESIZE</code>.</blockquote>`,
        `<p>לפי AWS, שרתי Graviton עולים עד 20% פחות משרתי x86 דומים. גם לעננים האחרים יש מעבדי Arm משלהם: Axion של Google ו-Cobalt של Azure. שירותים מנוהלים (מסדי נתונים, cache, Lambda) הם הצעד הראשון הקל ביותר, כי שם משנים הגדרה ולא קובץ הרצה.</p>
<ol><li><strong>רשום מה רץ אצלך.</strong> קוד Python, Java, Node ו-Go נקי לרוב פשוט עובד. בדוק חלקים native: חבילות wheel של Python, מודולים native של Node, ספריות JNI ו-agents ישנים של ספקים.</li>
<li><strong>בנה לשתי הארכיטקטורות</strong>, והרץ את הבדיקות על runner אמיתי של arm64.</li>
<li><strong>בדוק את ה-sidecars.</strong> מספיק DaemonSet אחד (לוגים, אבטחה) בלי image של arm64 כדי לתקוע כל node חדש.</li>
<li><strong>העבר חלק קטן מהתעבורה</strong> והשווה בקשות לשנייה <em>לכל דולר</em>, באותו p99.</li></ol>
<pre># Kubernetes: keep a service that has only an amd64 image off the Arm nodes
spec:
  nodeSelector:
    kubernetes.io/arch: amd64</pre>
<p><strong>הבאג שמחכה לך.</strong> ב-x86, ליבות אחרות רואות את הכתיבות לזיכרון בסדר די קפדני. ל-Arm מותר לשנות את הסדר יותר. קוד שחסר בו lock או atomic יכול לרוץ שנים על x86 ולהיכשל פעם ביום על Arm. הבאג תמיד היה שם.</p>
<blockquote>⚠️ טיפ לפרודקשן: יש גרסאות kernel של Linux ל-Arm שעובדות עם דפי זיכרון של 64 KB במקום 4 KB. תוכנה שנבנתה לדפים של 4 KB (גרסאות ישנות של jemalloc, חלק ממסדי הנתונים) יכולה לקרוס בעלייה. בודקים עם <code>getconf PAGESIZE</code>.</blockquote>`)
    ],
    handsOn: [
      run("uname -m", "x86_64 means Intel or AMD. aarch64 (or arm64 on a Mac) means Arm.", "התוצאה x86_64 אומרת Intel או AMD. התוצאה aarch64 (או arm64 ב-Mac) אומרת Arm."),
      run("file $(readlink -f $(which python3))", "Shows the architecture a binary was built for.", "מראה לאיזו ארכיטקטורה נבנה קובץ ההרצה."),
      run("docker buildx imagetools inspect nginx:latest", "Lists every platform behind one tag.", "מציג את כל הפלטפורמות שמאחורי tag אחד."),
      run("docker run --rm --platform linux/arm64 alpine uname -m", "Runs an Arm container. On an x86 machine with Docker Desktop it prints aarch64, through emulation.", "מריץ container של Arm. במחשב x86 עם Docker Desktop זה מדפיס aarch64, דרך אמולציה."),
      run("kubectl get nodes -L kubernetes.io/arch", "Shows the architecture of every node in the cluster.", "מראה את הארכיטקטורה של כל node ב-cluster.")
    ],
    mnemonic: t("\"Intel and AMD: same language, different authors. Arm: a different language.\"", "\"Intel ו-AMD: אותה שפה, סופרים שונים. Arm: שפה אחרת.\""),
    pitfalls: [
      t("Thinking amd64 means 'only for AMD'. It is the name of the 64-bit x86 architecture, Intel included.", "לחשוב ש-amd64 אומר 'רק ל-AMD'. זה השם של ארכיטקטורת x86 ב-64 bit, כולל Intel."),
      t("Comparing price per vCPU. A vCPU can be half a core or a whole core. Measure throughput per dollar.", "להשוות מחיר לפי vCPU. כל vCPU יכול להיות חצי ליבה או ליבה שלמה. מודדים תפוקה לדולר."),
      t("Testing the Arm image only under QEMU. Emulation hides both real speed and memory ordering bugs.", "לבדוק את ה-image של Arm רק תחת QEMU. אמולציה מסתירה גם את המהירות האמיתית וגם באגים של סדר זיכרון."),
      t("Pinning a base image by the digest of one architecture. The build then breaks, or silently emulates, on the other.", "לקבע base image לפי digest של ארכיטקטורה אחת. בארכיטקטורה השנייה ה-build נשבר, או רץ בשקט באמולציה.")
    ],
    interview: [
      qa("A pod crashes with 'exec format error' on some nodes only. Why?", "Pod קורס עם exec format error רק בחלק מה-nodes. למה?",
        "The cluster has nodes of two architectures and the image has one. Compare kubectl get nodes -L kubernetes.io/arch with the platforms in the image. Short term: a nodeSelector on kubernetes.io/arch. Long term: publish a multi-platform image.",
        "ב-cluster יש nodes משתי ארכיטקטורות, וב-image יש רק אחת. משווים את הפלט של kubectl get nodes -L kubernetes.io/arch לפלטפורמות שב-image. לטווח קצר: nodeSelector לפי kubernetes.io/arch. לטווח ארוך: לפרסם multi-platform image."),
      qa("How would you decide whether to move to Graviton?", "איך תחליט אם לעבור ל-Graviton?",
        "Start from the bill: which steady workloads are big enough to matter. Move managed services first. For our own services, check native dependencies and agents, build both architectures, run a canary and compare cost per request at the same p99. Keep both builds so that going back is only a scheduling change.",
        "מתחילים מהחשבון: אילו עומסים קבועים גדולים מספיק כדי שזה ישנה. קודם מעבירים שירותים מנוהלים. בשירותים שלנו בודקים תלויות native ו-agents, בונים לשתי הארכיטקטורות, מריצים canary ומשווים עלות לבקשה באותו p99. שומרים את שני ה-builds, כך שחזרה אחורה היא רק שינוי של scheduling.")
    ],
    quiz: [
      q("You have an Intel laptop. Which Linux package do you download?", "יש לך מחשב נייד עם Intel. איזו חבילת Linux תוריד?",
        ["arm64", "amd64", "riscv64", "aarch64"], 1,
        "amd64 is another name for x86-64, which both Intel and AMD use.", "amd64 הוא שם נוסף ל-x86-64, שמשמש גם את Intel וגם את AMD."),
      q("What does a multi-platform image tag hold?", "מה יש מאחורי tag של multi-platform image?",
        [["One binary that runs everywhere", "קובץ הרצה אחד שרץ בכל מקום"], ["The source code, compiled at start", "קוד המקור, שמתקמפל בעלייה"], ["A list that points to a separate image per platform", "רשימה שמצביעה על image נפרד לכל פלטפורמה"], ["An x86 image with an emulator inside", "image של x86 עם אמולטור בפנים"]], 2,
        "The registry stores an index. The container runtime picks the entry that matches its own platform.", "ה-registry שומר אינדקס. ה-container runtime בוחר את הרשומה שמתאימה לפלטפורמה שלו."),
      q("A race condition appears only after moving to Arm. What is the likely reason?", "race condition מופיע רק אחרי המעבר ל-Arm. מה הסיבה הסבירה?",
        [["Arm CPUs are less reliable", "מעבדי Arm פחות אמינים"], ["Arm may reorder memory operations more, which exposes missing synchronization", "ל-Arm מותר לשנות יותר את סדר הגישות לזיכרון, וזה חושף סנכרון חסר"], ["The compiler for Arm ignores locks", "ה-compiler ל-Arm מתעלם מ-locks"], ["Arm has fewer cores", "ל-Arm יש פחות ליבות"]], 1,
        "x86 hid the missing lock or atomic. The fix belongs in the code.", "ה-x86 הסתיר lock או atomic חסר. התיקון צריך להיות בקוד."),
      q("What is the fastest way to build a Go service for both architectures on one amd64 runner?", "מה הדרך המהירה לבנות שירות Go לשתי הארכיטקטורות על runner אחד של amd64?",
        [["Cross-compile with GOARCH in a multi-stage build", "Cross-compile עם GOARCH ב-multi-stage build"], ["Run the whole build under QEMU", "להריץ את כל ה-build תחת QEMU"], ["Rename the image tag", "לשנות את שם ה-tag"], ["Build on a Raspberry Pi", "לבנות על Raspberry Pi"]], 0,
        "The Go compiler runs at native speed and writes code for the target. QEMU would emulate the compiler itself.", "ה-compiler של Go רץ במהירות native וכותב קוד ליעד. ב-QEMU היו מאמלצים את ה-compiler עצמו.")
    ],
    related: ["hw-cpu-gpu-ram", "compilers-how-code-runs", "linking-binaries", "container-builds-buildkit", "cloud-commitments"]
  });

  /* ================================================================ 4. USB and video cables */
  INFRA.lessons.push({
    id: "hw-usb-video-cables", track: "foundations", order: 73, icon: "🔌", level: 1, minutes: 9,
    title: t("USB, USB-C, Thunderbolt, HDMI and DisplayPort Cables", "כבלי USB, USB-C, Thunderbolt, HDMI ו-DisplayPort"),
    tldr: t("USB-C is only the shape of the plug. Speed, charging power and video are three separate abilities, and the port, the cable and the device must all support the one you need. The weakest of the three decides.",
      "USB-C הוא רק הצורה של התקע. מהירות, הספק טעינה ווידאו הן שלוש יכולות נפרדות, והשקע, הכבל וההתקן צריכים כולם לתמוך ביכולת שאתה צריך. החלש מבין השלושה קובע."),
    analogy: t("A USB-C plug is like a door of a standard size. Behind identical doors you may find a closet, an office or a warehouse. The size of the door tells you that you can walk in. It tells you nothing about what is inside.",
      "תקע USB-C הוא כמו דלת בגודל סטנדרטי. מאחורי דלתות זהות יכולים להיות ארון, משרד או מחסן. גודל הדלת אומר שאפשר להיכנס. הוא לא אומר כלום על מה שיש בפנים."),
    sections: [
      sec("Three separate questions for every cable", "שלוש שאלות נפרדות לכל כבל",
        `<ol><li><strong>Shape:</strong> does the plug fit?</li>
<li><strong>Protocol and speed:</strong> what language runs on the wires, and how fast?</li>
<li><strong>Power:</strong> how many watts can it carry?</li></ol>
<table><tr><th>Connector</th><th>Where you meet it</th></tr>
<tr><td><strong>USB-A</strong></td><td>The classic rectangle on PCs and chargers. Fits one way only</td></tr>
<tr><td><strong>USB-B</strong></td><td>The square one on printers</td></tr>
<tr><td><strong>Mini-B, Micro-B</strong></td><td>Old cameras and phones, cheap gadgets</td></tr>
<tr><td><strong>USB-C</strong></td><td>Phones, laptops, monitors. Fits both ways. 24 pins</td></tr>
<tr><td><strong>Lightning</strong></td><td>iPhones until the iPhone 14</td></tr>
<tr><td><strong>HDMI</strong></td><td>TVs, consoles, monitors</td></tr>
<tr><td><strong>DisplayPort</strong></td><td>PC monitors and graphics cards. Often has a latch</td></tr>
<tr><td><strong>3.5 mm jack</strong></td><td>Analog audio</td></tr></table>
<p>Inside the computer you will also meet <strong>SATA</strong> (a data cable for older disks) and <strong>M.2</strong> (a slot, no cable).</p>`,
        `<ol><li><strong>צורה:</strong> האם התקע נכנס?</li>
<li><strong>פרוטוקול ומהירות:</strong> איזו שפה רצה על החוטים, ובאיזו מהירות?</li>
<li><strong>הספק:</strong> כמה וואט עוברים בכבל?</li></ol>
<table><tr><th>מחבר</th><th>איפה פוגשים אותו</th></tr>
<tr><td><strong>USB-A</strong></td><td>המלבן הקלאסי במחשבים ובמטענים. נכנס רק בכיוון אחד</td></tr>
<tr><td><strong>USB-B</strong></td><td>המחבר המרובע של מדפסות</td></tr>
<tr><td><strong>Mini-B, Micro-B</strong></td><td>מצלמות וטלפונים ישנים, גאדג'טים זולים</td></tr>
<tr><td><strong>USB-C</strong></td><td>טלפונים, מחשבים ניידים ומסכים. נכנס בשני הכיוונים. 24 פינים</td></tr>
<tr><td><strong>Lightning</strong></td><td>מכשירי iPhone עד iPhone 14</td></tr>
<tr><td><strong>HDMI</strong></td><td>טלוויזיות, קונסולות, מסכים</td></tr>
<tr><td><strong>DisplayPort</strong></td><td>מסכי מחשב וכרטיסי מסך. לרוב יש לו תפס</td></tr>
<tr><td><strong>שקע 3.5 מ"מ</strong></td><td>אודיו אנלוגי</td></tr></table>
<p>בתוך המחשב תפגוש גם <strong>SATA</strong> (כבל נתונים לדיסקים ישנים יותר) ו-<strong>M.2</strong> (חריץ, בלי כבל).</p>`),
      sec("USB speeds and their terrible names", "מהירויות USB והשמות הנוראיים שלהן",
        `<p>The same speed has had several names. Ignore the name and read the number in Gbps, which the official logos now print.</p>
<table><tr><th>Speed</th><th>Names you will see</th><th>Real copy speed</th><th>50 GB takes about</th></tr>
<tr><td>480 Mbps</td><td>USB 2.0, Hi-Speed</td><td>~40 MB/s</td><td>21 min</td></tr>
<tr><td>5 Gbps</td><td>USB 3.0 = 3.1 Gen 1 = 3.2 Gen 1</td><td>~450 MB/s</td><td>2 min</td></tr>
<tr><td>10 Gbps</td><td>USB 3.1 Gen 2 = 3.2 Gen 2</td><td>~1,000 MB/s</td><td>50 s</td></tr>
<tr><td>20 Gbps</td><td>USB 3.2 Gen 2x2</td><td>~2,000 MB/s</td><td>25 s</td></tr>
<tr><td>40 Gbps</td><td>USB4, Thunderbolt 3 and 4</td><td>~3,000+ MB/s</td><td>under 20 s</td></tr>
<tr><td>80 Gbps</td><td>USB4 80Gbps, Thunderbolt 5</td><td>~6,000+ MB/s</td><td>under 10 s</td></tr></table>
<p><strong>Bits and bytes:</strong> cables are sold in bits per second, files are measured in bytes. Divide by 8, then lose a little to overhead.</p>
<p><strong>Thunderbolt</strong> is Intel's brand on the same USB-C plug. It can carry PCIe, DisplayPort and USB together, which is why one cable can connect a dock with two monitors, a network port and an external SSD. Thunderbolt 5 gives 80 Gbps both ways, and can move to 120 Gbps in one direction for monitors.</p>
<blockquote>💡 Real world: the USB-C cable in the box of a phone is often USB 2.0 only. It charges well and copies files at 40 MB/s, even between two 10 Gbps ports.</blockquote>`,
        `<p>לאותה מהירות היו כמה שמות. תתעלם מהשם וקרא את המספר ב-Gbps, שמודפס היום גם בלוגו הרשמי.</p>
<table><tr><th>מהירות</th><th>שמות שתראה</th><th>קצב העתקה אמיתי</th><th>זמן ל-50 GB</th></tr>
<tr><td>480 Mbps</td><td>USB 2.0, Hi-Speed</td><td>~40 MB/s</td><td>21 דקות</td></tr>
<tr><td>5 Gbps</td><td>USB 3.0 = 3.1 Gen 1 = 3.2 Gen 1</td><td>~450 MB/s</td><td>2 דקות</td></tr>
<tr><td>10 Gbps</td><td>USB 3.1 Gen 2 = 3.2 Gen 2</td><td>~1,000 MB/s</td><td>50 שניות</td></tr>
<tr><td>20 Gbps</td><td>USB 3.2 Gen 2x2</td><td>~2,000 MB/s</td><td>25 שניות</td></tr>
<tr><td>40 Gbps</td><td>USB4, Thunderbolt 3, Thunderbolt 4</td><td>~3,000 MB/s ויותר</td><td>פחות מ-20 שניות</td></tr>
<tr><td>80 Gbps</td><td>USB4 80Gbps, Thunderbolt 5</td><td>~6,000 MB/s ויותר</td><td>פחות מ-10 שניות</td></tr></table>
<p><strong>Bits ו-bytes:</strong> כבלים נמכרים לפי bits לשנייה, וקבצים נמדדים ב-bytes. מחלקים ב-8 ומאבדים עוד קצת על overhead.</p>
<p><strong>Thunderbolt</strong> הוא מותג של Intel על אותו תקע USB-C. הוא יכול להעביר PCIe, DisplayPort ו-USB ביחד, ולכן כבל אחד מספיק לתחנת עגינה עם שני מסכים, חיבור רשת ו-SSD חיצוני. Thunderbolt 5 נותן 80 Gbps לכל כיוון, ויכול לעבור ל-120 Gbps בכיוון אחד עבור מסכים.</p>
<blockquote>💡 מהשטח: כבל USB-C שמגיע בקופסה של טלפון הוא לעתים קרובות USB 2.0 בלבד. הוא טוען היטב ומעתיק קבצים ב-40 MB/s, גם בין שני שקעים של 10 Gbps.</blockquote>`),
      sec("Charging: USB Power Delivery", "טעינה: USB Power Delivery",
        `<p>Watts = volts × amps. With <strong>USB Power Delivery (PD)</strong> the charger and the device hold a short conversation over the cable and agree on a voltage. Nothing above 5 V is sent before they agree, which is why a 240 W charger is safe for your earbuds.</p>
<pre>charger : I can do 5V/3A, 9V/3A, 15V/3A, 20V/5A
laptop  : give me 20V at 5A          (100 W)
cable   : my chip says I am rated for 5A
charger : OK, switching to 20V</pre>
<table><tr><th>Cable</th><th>Limit</th></tr>
<tr><td>Ordinary USB-C to USB-C</td><td>3 A, so 60 W at 20 V</td></tr>
<tr><td>5 A cable with an <strong>e-marker</strong> chip</td><td>100 W at 20 V (older type), 240 W at 48 V (current type)</td></tr></table>
<p>If the cable has no e-marker, the charger stays at 3 A. Nothing breaks. The laptop says "slow charger" or loses battery under load.</p>`,
        `<p>וואט = וולט × אמפר. עם <strong>USB Power Delivery (PD)</strong> המטען וההתקן מנהלים שיחה קצרה דרך הכבל ומסכימים על מתח. שום דבר מעל 5V לא נשלח לפני שהסכימו, ולכן מטען של 240W בטוח גם לאוזניות שלך.</p>
<pre>charger : I can do 5V/3A, 9V/3A, 15V/3A, 20V/5A
laptop  : give me 20V at 5A          (100 W)
cable   : my chip says I am rated for 5A
charger : OK, switching to 20V</pre>
<table><tr><th>כבל</th><th>מגבלה</th></tr>
<tr><td>כבל USB-C רגיל בשני הצדדים</td><td>3A, כלומר 60W ב-20V</td></tr>
<tr><td>כבל 5A עם שבב <strong>e-marker</strong></td><td>100W ב-20V (הסוג הישן), 240W ב-48V (הסוג הנוכחי)</td></tr></table>
<p>אם אין בכבל e-marker, המטען נשאר על 3A. שום דבר לא נשרף. המחשב הנייד מציג הודעה על מטען איטי, או מאבד סוללה בזמן עומס.</p>`),
      sec("Video: HDMI, DisplayPort and USB-C", "וידאו: HDMI, DisplayPort ו-USB-C",
        `<p>How much does a picture need? Width × height × frames per second × bits per pixel:</p>
<pre>4K at 60 Hz,  8-bit color : 3840 x 2160 x  60 x 24 = ~12 Gbps
4K at 120 Hz, 10-bit color: 3840 x 2160 x 120 x 30 = ~30 Gbps   (plus some overhead)</pre>
<table><tr><th>Standard</th><th>Maximum link rate</th><th>Cable to ask for</th></tr>
<tr><td>HDMI 2.0</td><td>18 Gbps</td><td>Premium High Speed</td></tr>
<tr><td>HDMI 2.1</td><td>48 Gbps</td><td>Ultra High Speed</td></tr>
<tr><td>HDMI 2.2</td><td>96 Gbps</td><td>Ultra96</td></tr>
<tr><td>DisplayPort 1.4</td><td>32.4 Gbps</td><td>DP8K (HBR3)</td></tr>
<tr><td>DisplayPort 2.1</td><td>80 Gbps</td><td>DP80</td></tr></table>
<p>DisplayPort can also compress the stream (DSC) and drive several monitors from one port (MST).</p>
<p><strong>USB-C to a monitor</strong> works when the laptop's port supports <em>DisplayPort Alt Mode</em>, USB4 or Thunderbolt: the port sends real DisplayPort signals on the USB-C pins. If the port is data-only, no adapter of that kind will help.</p>
<p><strong>The direction matters.</strong> A cheap DisplayPort to HDMI cable works from the computer's DisplayPort to a screen's HDMI, and not the other way.</p>
<blockquote>⚠️ Production tip: for meeting rooms, buy labeled, certified cables of one type and keep one tested spare. A long passive cable is a common cause of a screen that flickers or stays at 30 Hz.</blockquote>`,
        `<p>כמה צריכה תמונה? רוחב × גובה × פריימים לשנייה × bits לפיקסל:</p>
<pre>4K at 60 Hz,  8-bit color : 3840 x 2160 x  60 x 24 = ~12 Gbps
4K at 120 Hz, 10-bit color: 3840 x 2160 x 120 x 30 = ~30 Gbps   (plus some overhead)</pre>
<table><tr><th>תקן</th><th>קצב מקסימלי</th><th>איזה כבל לבקש</th></tr>
<tr><td>HDMI 2.0</td><td>18 Gbps</td><td>Premium High Speed</td></tr>
<tr><td>HDMI 2.1</td><td>48 Gbps</td><td>Ultra High Speed</td></tr>
<tr><td>HDMI 2.2</td><td>96 Gbps</td><td>Ultra96</td></tr>
<tr><td>DisplayPort 1.4</td><td>32.4 Gbps</td><td>DP8K (HBR3)</td></tr>
<tr><td>DisplayPort 2.1</td><td>80 Gbps</td><td>DP80</td></tr></table>
<p>תקן DisplayPort יודע גם לדחוס את הזרם (DSC) ולהפעיל כמה מסכים משקע אחד (MST).</p>
<p><strong>חיבור USB-C למסך</strong> עובד כשהשקע במחשב תומך ב-<em>DisplayPort Alt Mode</em>, ב-USB4 או ב-Thunderbolt: השקע שולח אותות DisplayPort אמיתיים על הפינים של USB-C. אם השקע מעביר נתונים בלבד, שום מתאם כזה לא יעזור.</p>
<p><strong>הכיוון חשוב.</strong> כבל זול מ-DisplayPort ל-HDMI עובד מיציאת DisplayPort במחשב לכניסת HDMI במסך, ולא בכיוון ההפוך.</p>
<blockquote>⚠️ טיפ לפרודקשן: לחדרי ישיבות קנה כבלים מסומנים ומאושרים מסוג אחד, ושמור אחד רזרבי שנבדק. כבל פסיבי ארוך הוא סיבה נפוצה למסך שמהבהב או נתקע על 30 Hz.</blockquote>`)
    ],
    handsOn: [
      run("lsusb -t", "Linux: the USB tree with the speed of every device. 480M next to a fast SSD means a USB 2.0 cable or port.", "ב-Linux: עץ ה-USB עם המהירות של כל התקן. הערך 480M ליד SSD מהיר אומר שהכבל או השקע הם USB 2.0."),
      run("system_profiler SPUSBDataType SPThunderboltDataType", "macOS: speeds and power of the connected USB and Thunderbolt devices.", "ב-macOS: מהירות והספק של התקני USB ו-Thunderbolt מחוברים."),
      run("Get-PnpDevice -PresentOnly -Class USB", "Windows PowerShell: connected USB devices and their status.", "ב-PowerShell של Windows: התקני ה-USB המחוברים והמצב שלהם."),
      run("xrandr --query", "Linux with X11: the resolutions and refresh rates the monitor offers. If 120 Hz is missing, suspect the cable.", "ב-Linux עם X11: הרזולוציות וקצבי הרענון שהמסך מציע. אם 120 Hz חסר, חשוד בכבל.")
    ],
    mnemonic: t("\"Shape, Speed, Supply\": the plug fits, the Gbps fit, the watts fit.", "\"צורה, קצב, הספק\": התקע מתאים, ה-Gbps מתאים, הוואטים מתאימים."),
    pitfalls: [
      t("Believing that all USB-C cables are equal. Two identical-looking cables can differ by a factor of 160 in speed (480 Mbps against 80 Gbps).", "להאמין שכל כבלי USB-C זהים. שני כבלים שנראים אותו דבר יכולים להיות שונים פי 160 במהירות (480 Mbps מול 80 Gbps)."),
      t("Copying to a fast SSD through a hub shared with a webcam and a network adapter. They share one link.", "להעתיק ל-SSD מהיר דרך hub שמחוברים אליו גם מצלמה ומתאם רשת. כולם חולקים קישור אחד."),
      t("Plugging unknown USB devices into a work computer. A 'flash drive' can act as a keyboard and type commands.", "לחבר התקן USB לא מוכר למחשב של העבודה. משהו שנראה כמו דיסק-און-קי יכול להתנהג כמו מקלדת ולהקליד פקודות.")
    ],
    interview: [
      qa("An external SSD rated at 1,000 MB/s copies at 40 MB/s. What happened?", "SSD חיצוני שמדורג ל-1,000 MB/s מעתיק ב-40 MB/s. מה קרה?",
        "40 MB/s is the signature of USB 2.0, so some part of the chain dropped to 480 Mbps. Check the negotiated speed with lsusb -t, then swap the cable, then the port, then remove the hub.",
        "קצב של 40 MB/s הוא סימן ההיכר של USB 2.0, כלומר חלק כלשהו בשרשרת ירד ל-480 Mbps. בודקים את המהירות שסוכמה עם lsusb -t, מחליפים כבל, אחר כך שקע, ואחר כך מסירים את ה-hub."),
      qa("Why can a USB-C port charge a laptop and not show a picture?", "למה שקע USB-C יכול לטעון מחשב נייד ולא להעביר תמונה?",
        "Power Delivery and DisplayPort Alt Mode are separate, optional features of a port. The maker chose to wire only one of them. Look for a DisplayPort or Thunderbolt mark, or check the specification.",
        "Power Delivery ו-DisplayPort Alt Mode הן יכולות נפרדות ואופציונליות של השקע. היצרן בחר לחווט רק אחת מהן. מחפשים סימון של DisplayPort או Thunderbolt, או בודקים במפרט.")
    ],
    quiz: [
      q("What does 'USB-C' tell you for certain?", "מה השם USB-C אומר בוודאות?",
        [["The speed is at least 5 Gbps", "המהירות היא לפחות 5 Gbps"], ["The shape of the connector", "את צורת המחבר"], ["It supports 100 W charging", "יש תמיכה בטעינה של 100W"], ["It supports video", "יש תמיכה בווידאו"]], 1,
        "Speed, power and video are separate and optional.", "מהירות, הספק ווידאו הם נפרדים ואופציונליים."),
      q("A 100 W charger and a 100 W laptop are joined by a cable with no e-marker. What do you get?", "מטען של 100W ומחשב נייד של 100W מחוברים בכבל בלי e-marker. מה מקבלים?",
        [["Up to 60 W", "עד 60W"], ["100 W", "100W"], ["The cable burns", "הכבל נשרף"], ["No charging at all", "אין טעינה בכלל"]], 0,
        "Without the chip the limit is 3 A, and 20 V × 3 A = 60 W.", "בלי השבב המגבלה היא 3A, ו-20V כפול 3A הם 60W."),
      q("Roughly how much bandwidth does uncompressed 4K at 60 Hz with 8-bit color need?", "כמה רוחב פס צריך בערך 4K לא דחוס ב-60 Hz עם צבע של 8-bit?",
        ["1 Gbps", "5 Gbps", "12 Gbps", "100 Gbps"], 2,
        "3840 × 2160 × 60 × 24 bits is about 12 Gbps, so HDMI 2.0 (18 Gbps) is enough.", "3840 × 2160 × 60 × 24 bits הם בערך 12 Gbps, ולכן HDMI 2.0 (18 Gbps) מספיק."),
      q("Why can one Thunderbolt cable run monitors, network and an SSD?", "למה כבל Thunderbolt אחד יכול להפעיל מסכים, רשת ו-SSD?",
        [["It has a separate wire for each device", "יש בו חוט נפרד לכל התקן"], ["It carries DisplayPort, PCIe and USB over one link", "הוא מעביר DisplayPort, PCIe ו-USB בקישור אחד"], ["It converts everything to HDMI", "הוא ממיר הכול ל-HDMI"], ["It works over Wi-Fi", "הוא עובד דרך Wi-Fi"]], 1,
        "It tunnels several protocols through the same link and shares the bandwidth between them.", "הוא מעביר כמה פרוטוקולים באותו קישור ומחלק ביניהם את רוחב הפס.")
    ],
    related: ["hw-network-cables", "hw-motherboard", "bits-bytes-units", "disks-hdd-ssd-nvme"]
  });

  INFRA.visuals["hw-usb-video-cables"] = [{
    kind: "bars", log: true, after: 2,
    t: t("Same plug, very different speed", "אותו תקע, מהירות שונה לגמרי"),
    intro: t("Link speed in Gbps, on a logarithmic scale: each grid step is ten times faster.", "מהירות הקישור ב-Gbps, בסולם לוגריתמי: כל צעד הוא פי עשרה."),
    rows: [
      ["USB 2.0", 0.48, t("many charging cables", "הרבה כבלי טעינה"), "0.48 Gbps"],
      ["USB 5Gbps", 5, t("flash drives", "דיסק-און-קי"), "5 Gbps"],
      ["USB 10Gbps", 10, t("external SSDs", "כונני SSD חיצוניים"), "10 Gbps"],
      ["USB4 / TB4", 40, t("docks", "תחנות עגינה"), "40 Gbps"],
      ["USB4 / TB5", 80, t("docks with several 4K screens", "תחנות עגינה עם כמה מסכי 4K"), "80 Gbps"]
    ]
  }];

  /* ================================================================ 5. Network cables */
  INFRA.lessons.push({
    id: "hw-network-cables", track: "foundations", order: 74, icon: "🪢", level: 1, minutes: 9,
    title: t("Network Cables: RJ45, Cat6, Fiber, SFP and PoE", "כבלי רשת: RJ45, Cat6, סיב אופטי, SFP ו-PoE"),
    tldr: t("Copper cables with RJ45 plugs reach 100 meters and can also carry power (PoE). Fiber goes much farther and faster, and plugs in through a small module (SFP). When a link works but is slow, look at the negotiated speed first: one broken wire pair turns 1 Gbps into 100 Mbps.",
      "כבלי נחושת עם תקע RJ45 מגיעים ל-100 מטר ויכולים להעביר גם חשמל (PoE). סיב אופטי מגיע הרבה יותר רחוק ומהר, ומתחבר דרך מודול קטן (SFP). כשקישור עובד אבל איטי, בדוק קודם את המהירות שסוכמה: זוג חוטים אחד קרוע הופך 1 Gbps ל-100 Mbps."),
    analogy: t("Copper is talking in a room: simple and cheap, but noise and distance ruin it. The twists in the wires are like two people who hear the same noise and subtract it. Fiber is a flashlight in a long, dark tunnel: nobody shouting outside can disturb it, and it reaches the next city.",
      "נחושת היא שיחה בחדר: פשוטה וזולה, אבל רעש ומרחק הורסים אותה. הפיתול של החוטים דומה לשני אנשים ששומעים את אותו רעש ומחסירים אותו. סיב אופטי הוא פנס במנהרה ארוכה וחשוכה: אף צעקה מבחוץ לא מפריעה לו, והוא מגיע עד העיר הבאה."),
    sections: [
      sec("Copper: the categories", "נחושת: הקטגוריות",
        `<p>An Ethernet cable holds 8 wires in 4 twisted pairs. The plug is called <strong>RJ45</strong> by everyone (its formal name is 8P8C).</p>
<table><tr><th>Category</th><th>Speed</th><th>Distance at that speed</th><th>Use</th></tr>
<tr><td>Cat5e</td><td>1 Gbps (often 2.5)</td><td>100 m</td><td>Homes, existing walls</td></tr>
<tr><td>Cat6</td><td>1 Gbps / 10 Gbps</td><td>100 m / up to 55 m</td><td>The sensible default for short runs</td></tr>
<tr><td>Cat6a</td><td>10 Gbps</td><td>100 m</td><td>New buildings, Wi-Fi access points</td></tr>
<tr><td>Cat8</td><td>25 or 40 Gbps</td><td>30 m</td><td>Inside data centers, rare</td></tr></table>
<ul><li><strong>UTP</strong> has no shield. <strong>STP/FTP</strong> has foil or braid, for noisy places such as factories, and it has to be grounded to help.</li>
<li><strong>Solid</strong> wire goes inside walls. <strong>Stranded</strong> wire is flexible, for patch cables.</li>
<li>The category covers the whole path: a Cat6a cable with a Cat5e wall socket is a Cat5e link.</li></ul>
<p>Wire order for crimping a plug, <strong>T568B</strong>, pin 1 to pin 8:</p>
<pre>1 white-orange   2 orange   3 white-green   4 blue
5 white-blue     6 green    7 white-brown   8 brown</pre>
<p>Use the same order at both ends. "Crossover" cables are history: modern ports detect and swap the pairs on their own.</p>`,
        `<p>בכבל Ethernet יש 8 חוטים ב-4 זוגות שזורים. לתקע כולם קוראים <strong>RJ45</strong> (השם הרשמי הוא 8P8C).</p>
<table><tr><th>קטגוריה</th><th>מהירות</th><th>מרחק במהירות הזו</th><th>שימוש</th></tr>
<tr><td>Cat5e</td><td>1 Gbps (לעתים קרובות 2.5)</td><td>100 מטר</td><td>בתים, תשתית קיימת בקירות</td></tr>
<tr><td>Cat6</td><td>1 Gbps / 10 Gbps</td><td>100 מטר / עד 55 מטר</td><td>ברירת מחדל הגיונית למרחקים קצרים</td></tr>
<tr><td>Cat6a</td><td>10 Gbps</td><td>100 מטר</td><td>מבנים חדשים, נקודות Wi-Fi</td></tr>
<tr><td>Cat8</td><td>25 או 40 Gbps</td><td>30 מטר</td><td>בתוך data center, נדיר</td></tr></table>
<ul><li>בכבל <strong>UTP</strong> אין סיכוך. בכבל <strong>STP/FTP</strong> יש רדיד או רשת, למקומות רועשים כמו מפעלים, והוא צריך הארקה כדי לעזור.</li>
<li>חוט <strong>קשיח</strong> (solid) עובר בתוך קירות. חוט <strong>גמיש</strong> (stranded) מתאים לכבלי patch.</li>
<li>הקטגוריה חלה על כל הדרך: כבל Cat6a עם שקע קיר של Cat5e הוא קישור Cat5e.</li></ul>
<p>סדר החוטים ללחיצת תקע לפי <strong>T568B</strong>, מפין 1 עד פין 8:</p>
<pre>1 white-orange   2 orange   3 white-green   4 blue
5 white-blue     6 green    7 white-brown   8 brown</pre>
<p>משתמשים באותו סדר בשני הקצוות. כבלי crossover הם היסטוריה: שקעים מודרניים מזהים ומחליפים את הזוגות לבד.</p>`),
      sec("Fiber, SFP modules and DAC", "סיב אופטי, מודולי SFP ו-DAC",
        `<p>A fiber carries light, so electrical noise and lightning don't affect it. Most links use two fibers, one for each direction.</p>
<table><tr><th></th><th>Multi-mode (OM3, OM4)</th><th>Single-mode (OS2)</th></tr>
<tr><td><strong>Jacket</strong></td><td>Usually aqua or violet</td><td>Usually yellow</td></tr>
<tr><td><strong>10 Gbps reach</strong></td><td>300 to 400 m (SR)</td><td>10 km (LR), and more with other optics</td></tr>
<tr><td><strong>Cost</strong></td><td>Cheaper optics</td><td>Cheaper fiber, pricier optics, ready for faster speeds</td></tr></table>
<p>A switch port for fiber is an empty cage. You insert a <strong>transceiver</strong> that matches the speed and the fiber:</p>
<table><tr><th>Module</th><th>Speed</th></tr>
<tr><td>SFP / SFP+ / SFP28</td><td>1 / 10 / 25 Gbps</td></tr>
<tr><td>QSFP+ / QSFP28</td><td>40 / 100 Gbps</td></tr>
<tr><td>QSFP-DD, OSFP</td><td>400 / 800 Gbps</td></tr></table>
<p><strong>Inside a rack</strong> nobody uses fiber for 2 meters. A <strong>DAC</strong> is a copper cable with the modules already attached: cheap, low power, good for about 3 m. An <strong>AOC</strong> is the same idea with fiber, for longer runs.</p>
<p>The two ends must match: same speed, same wavelength, same fiber type. The transmit side of one goes to the receive side of the other. If a new link is dark, swapping the two fibers is the first thing to try.</p>
<blockquote>⚠️ Production tip: never look into a fiber or a module. The light is infrared, so you can't see it, and strong optics can hurt your eyes. Clean every connector before you plug it in: dust is the most common cause of a weak signal.</blockquote>`,
        `<p>בסיב עובר אור, ולכן רעש חשמלי וברקים לא משפיעים עליו. רוב הקישורים משתמשים בשני סיבים, אחד לכל כיוון.</p>
<table><tr><th></th><th>Multi-mode (OM3, OM4)</th><th>Single-mode (OS2)</th></tr>
<tr><td><strong>מעטפת</strong></td><td>לרוב טורקיז או סגול</td><td>לרוב צהוב</td></tr>
<tr><td><strong>מרחק ב-10 Gbps</strong></td><td>300 עד 400 מטר (SR)</td><td>10 ק"מ (LR), ויותר עם מודולים אחרים</td></tr>
<tr><td><strong>עלות</strong></td><td>מודולים זולים יותר</td><td>סיב זול יותר, מודולים יקרים יותר, מוכן למהירויות גבוהות</td></tr></table>
<p>שקע לסיב ב-switch הוא תא ריק. מכניסים אליו <strong>transceiver</strong> שמתאים למהירות ולסיב:</p>
<table><tr><th>מודול</th><th>מהירות</th></tr>
<tr><td>SFP / SFP+ / SFP28</td><td>1 / 10 / 25 Gbps</td></tr>
<tr><td>QSFP+ / QSFP28</td><td>40 / 100 Gbps</td></tr>
<tr><td>QSFP-DD, OSFP</td><td>400 / 800 Gbps</td></tr></table>
<p><strong>בתוך ארון שרתים</strong> לא מושכים סיב בשביל 2 מטר. כבל <strong>DAC</strong> הוא כבל נחושת שהמודולים כבר מחוברים אליו: זול, חסכוני בחשמל, מתאים לבערך 3 מטר. כבל <strong>AOC</strong> הוא אותו רעיון עם סיב, למרחקים ארוכים יותר.</p>
<p>שני הקצוות חייבים להתאים: אותה מהירות, אותו אורך גל, אותו סוג סיב. צד השידור של אחד מתחבר לצד הקליטה של השני. אם קישור חדש לא עולה, הדבר הראשון לנסות הוא להחליף בין שני הסיבים.</p>
<blockquote>⚠️ טיפ לפרודקשן: אל תסתכל אף פעם לתוך סיב או מודול. האור הוא אינפרא אדום, אז לא רואים אותו, ומודולים חזקים יכולים לפגוע בעיניים. נקה כל מחבר לפני שמחברים: אבק הוא הסיבה הנפוצה ביותר לאות חלש.</blockquote>`),
      sec("PoE: power in the same cable", "PoE: חשמל באותו כבל",
        `<p><strong>Power over Ethernet</strong> lets a switch feed cameras, phones and Wi-Fi access points. The switch tests the device first and sends about 48 V only if it asks.</p>
<table><tr><th>Standard</th><th>Name</th><th>From the switch</th><th>Typical device</th></tr>
<tr><td>802.3af</td><td>PoE</td><td>15.4 W</td><td>Phone, simple camera</td></tr>
<tr><td>802.3at</td><td>PoE+</td><td>30 W</td><td>Access point, moving camera</td></tr>
<tr><td>802.3bt</td><td>PoE++</td><td>60 or 90 W</td><td>Fast access point, small screen</td></tr></table>
<p>A switch has a total budget as well. With 24 ports and 370 W, it can give 15.4 W to all of them (370 W), but 30 W to only 12.</p>
<blockquote>💡 Real world: "the camera works by day and restarts at night" is a classic. At night its infrared lights turn on, and the power it draws passes what the port or the budget allows.</blockquote>`,
        `<p><strong>Power over Ethernet</strong> מאפשר ל-switch להזין מצלמות, טלפונים ונקודות Wi-Fi. ה-switch בודק קודם את ההתקן, ושולח בערך 48V רק אם הוא מבקש.</p>
<table><tr><th>תקן</th><th>שם</th><th>הספק מה-switch</th><th>התקן אופייני</th></tr>
<tr><td>802.3af</td><td>PoE</td><td>15.4W</td><td>טלפון, מצלמה פשוטה</td></tr>
<tr><td>802.3at</td><td>PoE+</td><td>30W</td><td>נקודת Wi-Fi, מצלמה ממונעת</td></tr>
<tr><td>802.3bt</td><td>PoE++</td><td>60W או 90W</td><td>נקודת Wi-Fi מהירה, מסך קטן</td></tr></table>
<p>ל-switch יש גם תקציב כולל. עם 24 שקעים ו-370W הוא יכול לתת 15.4W לכולם (370W), אבל 30W רק ל-12 מהם.</p>
<blockquote>💡 מהשטח: "המצלמה עובדת ביום ונופלת בלילה" זו תקלה קלאסית. בלילה נדלקות נורות האינפרא אדום שלה, והצריכה עוברת את מה שהשקע או התקציב מאפשרים.</blockquote>`),
      sec("A slow or dead link: the method", "קישור איטי או מת: השיטה",
        `<ol><li><strong>Is the light on?</strong> No light: cable, port, or the wrong SFP.</li>
<li><strong>What speed was agreed?</strong></li></ol>
<pre>$ ethtool eth0 | grep -E "Speed|Duplex|Link detected"
        Speed: 100Mb/s          # expected 1000Mb/s
        Duplex: Full
        Link detected: yes</pre>
<p>100 Mbps uses 2 wire pairs. 1 Gbps needs all 4. So exactly 100 on gigabit hardware nearly always means one damaged pair.</p>
<ol start="3"><li><strong>Are there errors?</strong> A CRC counter that keeps growing points to the cable, the connector or dirty fiber. Software doesn't cause it.</li></ol>
<pre>$ ethtool -S eth0 | grep -iE "crc|err" | grep -v ": 0"
     rx_crc_errors: 48213
$ sudo ethtool --cable-test eth0        # on network chips that support it
Pair A code OK
Pair B code OK
Pair C code Open Circuit
Pair D code OK
$ sudo ethtool -m eth1 | grep -i power   # fiber: received light
        Receiver signal average optical power : 0.0021 mW / -26.78 dBm</pre>
<p>A 10 km (LR) receiver needs about -14 dBm or better. -26 dBm is nearly dark: dirty, bent or broken fiber.</p>
<p><strong>What speed should you see?</strong> 1 Gbps ÷ 8 = 125 MB/s, about 118 MB/s after headers. If a copy runs at 11 MB/s, you are on a 100 Mbps link.</p>`,
        `<ol><li><strong>האם הנורה דולקת?</strong> אין אור: כבל, שקע או SFP לא מתאים.</li>
<li><strong>על איזו מהירות הסכימו הצדדים?</strong></li></ol>
<pre>$ ethtool eth0 | grep -E "Speed|Duplex|Link detected"
        Speed: 100Mb/s          # expected 1000Mb/s
        Duplex: Full
        Link detected: yes</pre>
<p>במהירות 100 Mbps משתמשים ב-2 זוגות חוטים. ל-1 Gbps צריך את כל 4 הזוגות. לכן בדיוק 100 על חומרה של gigabit אומר כמעט תמיד שזוג אחד פגום.</p>
<ol start="3"><li><strong>האם יש שגיאות?</strong> מונה CRC שממשיך לעלות מצביע על הכבל, המחבר או סיב מלוכלך. תוכנה לא גורמת לזה.</li></ol>
<pre>$ ethtool -S eth0 | grep -iE "crc|err" | grep -v ": 0"
     rx_crc_errors: 48213
$ sudo ethtool --cable-test eth0        # on network chips that support it
Pair A code OK
Pair B code OK
Pair C code Open Circuit
Pair D code OK
$ sudo ethtool -m eth1 | grep -i power   # fiber: received light
        Receiver signal average optical power : 0.0021 mW / -26.78 dBm</pre>
<p>מקלט ל-10 ק"מ (LR) צריך אות של <code>-14 dBm</code> בערך, או חזק יותר. ערך של <code>-26 dBm</code> הוא כמעט חושך: סיב מלוכלך, מכופף או שבור.</p>
<p><strong>איזו מהירות אמורים לראות?</strong> 1 Gbps חלקי 8 הם 125 MB/s, ובערך 118 MB/s אחרי headers. אם העתקה רצה ב-11 MB/s, אתה על קישור של 100 Mbps.</p>`)
    ],
    handsOn: [
      run("ethtool eth0", "Linux: negotiated speed, duplex and the speeds each side offers. Replace eth0 with a name from 'ip link'.", "ב-Linux: המהירות שסוכמה, ה-duplex והמהירויות שכל צד מציע. החלף את eth0 בשם שמופיע ב-ip link."),
      run("ip -s link show eth0", "Packets, errors and drops per interface. Run it twice and see whether errors grow.", "חבילות, שגיאות ו-drops לכל ממשק. הרץ פעמיים ובדוק אם השגיאות עולות."),
      run("Get-NetAdapter | Select Name,LinkSpeed,MediaConnectionState", "Windows PowerShell: the link speed of every adapter.", "ב-PowerShell של Windows: מהירות הקישור של כל מתאם."),
      run("iperf3 -s   # on machine A\niperf3 -c <ip-of-A> -t 10   # on machine B", "Measures the real network speed without disks in the way. A healthy gigabit link shows about 940 Mbits/sec.", "מודד את מהירות הרשת האמיתית בלי השפעה של דיסקים. קישור gigabit תקין מראה בערך 940 Mbits/sec.")
    ],
    mnemonic: t("\"Copper 100 meters, fiber for far, DAC in the rack. Exactly 100 Mbps = a broken pair.\"", "\"נחושת עד 100 מטר, סיב לרחוק, DAC בארון. בדיוק 100 Mbps = זוג קרוע.\""),
    pitfalls: [
      t("Buying 'Cat7' or 'Cat8' patch cables for home. They don't speed up a 1 Gbps port, and Cat6 already handles 10 Gbps on short runs.", "לקנות כבלי Cat7 או Cat8 לבית. הם לא מאיצים שקע של 1 Gbps, ו-Cat6 כבר מספיק ל-10 Gbps במרחקים קצרים."),
      t("Setting the speed by hand on one side only. The other side can't negotiate and may fall to half duplex. Leave auto-negotiation on at both ends.", "לקבע מהירות ידנית רק בצד אחד. הצד השני לא יכול לנהל משא ומתן ועלול לרדת ל-half duplex. השאר auto-negotiation פעיל בשני הצדדים."),
      t("Mixing fiber types or wavelengths: an LR module at one end and an SR module at the other. The link stays down, or works badly.", "לערבב סוגי סיבים או אורכי גל: מודול LR בצד אחד ו-SR בצד השני. הקישור לא עולה, או עובד גרוע.")
    ],
    interview: [
      qa("A server copies files at 11 MB/s on a gigabit network. Walk me through it.", "שרת מעתיק קבצים ב-11 MB/s ברשת של gigabit. איך תחקור?",
        "11 MB/s is about 100 Mbps, so I check the link speed first with ethtool. If it says 100Mb/s, I look at the error counters, run a cable test, replace the cable, then try another switch port. Only if the link says 1000 do I move to iperf3, disks and TCP.",
        "קצב של 11 MB/s הוא בערך 100 Mbps, אז קודם בודקים את מהירות הקישור עם ethtool. אם כתוב 100Mb/s, מסתכלים על מוני השגיאות, מריצים בדיקת כבל, מחליפים כבל ואז מנסים שקע אחר ב-switch. רק אם הקישור מראה 1000 ממשיכים ל-iperf3, לדיסקים ול-TCP."),
      qa("Does fiber have lower latency than copper?", "האם לסיב יש latency נמוך יותר מנחושת?",
        "Barely. Signals move at about two thirds of the speed of light in both, around 5 microseconds per kilometer. Fiber wins on distance, bandwidth and noise. For 10 Gbps, RJ45 ports also add a few microseconds of signal processing that SFP+ links avoid.",
        "כמעט שלא. בשניהם האות נע בערך בשני שלישים ממהירות האור, כ-5 מיקרו-שניות לקילומטר. הסיב מנצח במרחק, ברוחב פס ובעמידות לרעש. ב-10 Gbps, שקעי RJ45 מוסיפים גם כמה מיקרו-שניות של עיבוד אות שאין בקישורי SFP+.")
    ],
    quiz: [
      q("A gigabit link negotiates exactly 100 Mbps. What is the most likely cause?", "קישור gigabit מסכים על בדיוק 100 Mbps. מה הסיבה הסבירה ביותר?",
        [["DNS is slow", "ה-DNS איטי"], ["One of the four wire pairs is damaged", "אחד מארבעת זוגות החוטים פגום"], ["The firewall limits traffic", "ה-firewall מגביל תעבורה"], ["The MTU is too small", "ה-MTU קטן מדי"]], 1,
        "Gigabit needs all 4 pairs. With fewer, the ports fall back to 100 Mbps, which needs 2.", "ל-gigabit צריך את כל 4 הזוגות. כשיש פחות, השקעים יורדים ל-100 Mbps, שצריך רק 2."),
      q("You need 10 Gbps between two buildings 2 km apart. What do you use?", "צריך 10 Gbps בין שני בניינים במרחק 2 ק\"מ. במה תשתמש?",
        ["Cat6a", "DAC", ["Single-mode fiber with LR modules", "סיב single-mode עם מודולי LR"], ["Multi-mode fiber with SR modules", "סיב multi-mode עם מודולי SR"]], 2,
        "Copper ends at 100 m, a DAC at a few meters and multi-mode at 300 to 400 m. LR reaches 10 km.", "נחושת נגמרת ב-100 מטר, DAC בכמה מטרים ו-multi-mode ב-300 עד 400 מטר. מודול LR מגיע ל-10 ק\"מ."),
      q("How many 30 W devices can a switch with a 370 W PoE budget feed?", "כמה התקנים של 30W יכול להזין switch עם תקציב PoE של 370W?",
        ["8", "12", "24", "48"], 1,
        "370 ÷ 30 = 12.3, so 12, no matter how many ports it has.", "370 חלקי 30 הם 12.3, כלומר 12, ולא משנה כמה שקעים יש."),
      q("CRC errors on a port keep growing. Where is the problem?", "מונה שגיאות ה-CRC בשקע ממשיך לעלות. איפה הבעיה?",
        [["In the physical path: cable, connector or module", "בדרך הפיזית: כבל, מחבר או מודול"], ["In the application", "באפליקציה"], ["In the routing table", "בטבלת הניתוב"], ["In the TLS certificate", "בתעודת ה-TLS"]], 0,
        "A failed CRC means that bits changed on the wire.", "כשל ב-CRC אומר ש-bits השתנו בדרך.")
    ],
    related: ["hw-usb-video-cables", "net-osi-tcpip", "datacenter-bare-metal", "net-troubleshooting", "bits-bytes-units"]
  });

  /* ================================================================ 6. Power and heat */
  INFRA.lessons.push({
    id: "hw-power-heat", track: "foundations", order: 75, icon: "🔥", level: 2, minutes: 8,
    title: t("Power and Heat: PSUs, TDP, Throttling and UPS", "חשמל וחום: ספקי כוח, TDP, throttling ו-UPS"),
    tldr: t("Every watt a chip uses becomes heat. If the cooling can't remove it, the chip lowers its own clock, so a hot machine is a slow machine. Choose a power supply with headroom, read watts and temperature before you blame the code, and count electricity in the cost of owning hardware.",
      "כל וואט ששבב צורך הופך לחום. אם הקירור לא מספיק, השבב מוריד את התדר של עצמו, ולכן מחשב חם הוא מחשב איטי. בחר ספק כוח עם רזרבה, בדוק הספק וטמפרטורה לפני שמאשימים את הקוד, וכלול חשמל בעלות של חומרה משלך."),
    analogy: t("A runner in the sun. In a sprint they go at full speed. After a few minutes their body overheats and they slow down, even though the legs are fine. A fan and cold water bring the speed back. A heavier runner, like a bigger chip, needs more water for the same distance.",
      "רץ בשמש. בספרינט הוא רץ במלוא המהירות. אחרי כמה דקות הגוף מתחמם והוא מאט, למרות שהרגליים בסדר. מאוורר ומים קרים מחזירים את המהירות. רץ כבד יותר, כמו שבב גדול יותר, צריך יותר מים לאותו מרחק."),
    sections: [
      sec("Where the watts go", "לאן הולכים הוואטים",
        `<p>The power of a chip grows with voltage <strong>squared</strong> and with clock speed:</p>
<p><code>P ≈ C × V² × f</code></p>
<p>A higher clock also needs a higher voltage, so the last 10% of speed can cost 30% more power. The opposite is useful: a small power limit often costs very little speed.</p>
<table><tr><th>Device</th><th>Typical power under load</th></tr>
<tr><td>Phone chip</td><td>3 to 8 W</td></tr>
<tr><td>Laptop</td><td>15 to 100 W</td></tr>
<tr><td>Desktop CPU</td><td>65 to 250 W</td></tr>
<tr><td>Large gaming GPU (RTX 5090)</td><td>575 W</td></tr>
<tr><td>Data center GPU (H100 SXM)</td><td>700 W</td></tr>
<tr><td>Server with 8 such GPUs</td><td>~10 kW</td></tr></table>
<p><strong>TDP</strong> is the heat that the cooler is designed for. It is not a maximum: a desktop chip sold as 125 W can draw 250 W for short periods.</p>`,
        `<p>ההספק של שבב גדל עם המתח <strong>בריבוע</strong> ועם התדר:</p>
<p><code>P ≈ C × V² × f</code></p>
<p>תדר גבוה יותר דורש גם מתח גבוה יותר, ולכן ה-10% האחרונים של המהירות יכולים לעלות 30% יותר חשמל. הכיוון ההפוך שימושי: הגבלת הספק קטנה עולה לרוב מעט מאוד מהירות.</p>
<table><tr><th>התקן</th><th>הספק אופייני בעומס</th></tr>
<tr><td>שבב של טלפון</td><td>3 עד 8W</td></tr>
<tr><td>מחשב נייד</td><td>15 עד 100W</td></tr>
<tr><td>מעבד שולחני</td><td>65 עד 250W</td></tr>
<tr><td>כרטיס גיימינג גדול (RTX 5090)</td><td>575W</td></tr>
<tr><td>כרטיס ל-data center (H100 SXM)</td><td>700W</td></tr>
<tr><td>שרת עם 8 כרטיסים כאלה</td><td>~10 kW</td></tr></table>
<p><strong>TDP</strong> הוא החום שהקירור תוכנן לפנות. הוא לא מקסימום: מעבד שולחני שנמכר כ-125W יכול לצרוך 250W לזמן קצר.</p>`),
      sec("Choosing a power supply", "איך בוחרים ספק כוח",
        `<p>The <strong>PSU</strong> turns AC from the wall into 12 V DC. Add up the parts, then leave room for short peaks:</p>
<pre>CPU 200 W + GPU 350 W + board, RAM, SSDs, fans 80 W = 630 W
630 W x 1.3 = ~820 W   ->   buy 850 W</pre>
<p>The <strong>80 PLUS</strong> rating is about efficiency, not quality or noise. At half load (115 V): Bronze 85%, Gold 90%, Platinum 92%, Titanium 94%. The rest becomes heat inside the PSU.</p>
<pre>The parts use 400 W, the PSU is 90% efficient
wall power     : 400 / 0.9              = 444 W
month, 24/7    : 0.444 kW x 730 h       = 324 kWh
at $0.15 a kWh : 324 x 0.15             = ~$49 a month</pre>
<p>Servers have <strong>two</strong> PSUs on two separate power feeds. Each one must carry the whole load alone, so in normal times each runs below 50%.</p>
<blockquote>⚠️ Production tip: PSU cables are not interchangeable between models, even from the same brand. The plug fits, the pins differ, and the wrong cable can destroy your disks.</blockquote>`,
        `<p><strong>ספק הכוח</strong> (PSU) הופך את המתח מהקיר ל-12V ישר. מחברים את הצריכה של הרכיבים ומשאירים מקום לקפיצות קצרות:</p>
<pre>CPU 200 W + GPU 350 W + board, RAM, SSDs, fans 80 W = 630 W
630 W x 1.3 = ~820 W   ->   buy 850 W</pre>
<p>דירוג <strong>80 PLUS</strong> מדבר על יעילות, ולא על איכות או רעש. בחצי עומס (115V): דירוג Bronze נותן 85%, דירוג Gold נותן 90%, דירוג Platinum נותן 92% ודירוג Titanium נותן 94%. השאר הופך לחום בתוך הספק.</p>
<pre>The parts use 400 W, the PSU is 90% efficient
wall power     : 400 / 0.9              = 444 W
month, 24/7    : 0.444 kW x 730 h       = 324 kWh
at $0.15 a kWh : 324 x 0.15             = ~$49 a month</pre>
<p>בשרתים יש <strong>שני</strong> ספקי כוח על שתי הזנות חשמל נפרדות. כל אחד חייב להחזיק את כל העומס לבד, ולכן ביום רגיל כל אחד עובד מתחת ל-50%.</p>
<blockquote>⚠️ טיפ לפרודקשן: כבלים של ספקי כוח לא מתחלפים בין דגמים, גם לא של אותו מותג. התקע נכנס, הפינים שונים, וכבל לא נכון יכול להרוס את הדיסקים.</blockquote>`),
      sec("Throttling: when heat becomes latency", "Throttling: כשחום הופך ל-latency",
        `<p>At around 95 to 100 °C a CPU lowers its clock to protect itself. The machine keeps working, 20 to 50% slower, with no error in your application.</p>
<p>Signs: fast for the first minute and then slow; one server slower than its identical neighbors; slow in the afternoon only.</p>
<pre>$ sensors | grep -E "Package|fan"
Package id 0:  +99.0°C  (high = +100.0°C, crit = +100.0°C)
fan1:             0 RPM                       # the fan is dead

$ sudo dmesg | grep -i throttl
CPU12: Package temperature is above threshold, cpu clock is throttled

$ nvidia-smi --query-gpu=temperature.gpu,power.draw,clocks_event_reasons.hw_thermal_slowdown --format=csv
temperature.gpu, power.draw [W], clocks_event_reasons.hw_thermal_slowdown
88, 412.10 W, Active</pre>
<p>Cooling is a chain: chip, thermal paste, heat sink, fan, case, room. One broken link is enough. The usual suspects are dust, a dead fan, dried paste, and hot air that returns to the intake.</p>
<p>A limit on purpose can be smart. This keeps most of a GPU's speed with less heat and noise:</p>
<pre>$ sudo nvidia-smi -pl 450     # cap the card at 450 W</pre>`,
        `<p>בערך ב-95 עד 100 מעלות צלזיוס ה-CPU מוריד את התדר כדי להגן על עצמו. המכונה ממשיכה לעבוד, איטית ב-20 עד 50%, בלי שום שגיאה באפליקציה.</p>
<p>סימנים: מהיר בדקה הראשונה ואז איטי; שרת אחד איטי מהשכנים הזהים לו; איטי רק אחר הצהריים.</p>
<pre>$ sensors | grep -E "Package|fan"
Package id 0:  +99.0°C  (high = +100.0°C, crit = +100.0°C)
fan1:             0 RPM                       # the fan is dead

$ sudo dmesg | grep -i throttl
CPU12: Package temperature is above threshold, cpu clock is throttled

$ nvidia-smi --query-gpu=temperature.gpu,power.draw,clocks_event_reasons.hw_thermal_slowdown --format=csv
temperature.gpu, power.draw [W], clocks_event_reasons.hw_thermal_slowdown
88, 412.10 W, Active</pre>
<p>קירור הוא שרשרת: שבב, משחה תרמית, גוף קירור, מאוורר, מארז, חדר. מספיקה חוליה אחת שבורה. החשודים הרגילים הם אבק, מאוורר מת, משחה יבשה ואוויר חם שחוזר לכניסת האוויר.</p>
<p>לפעמים כדאי להגביל בכוונה. כך שומרים על רוב המהירות של ה-GPU עם פחות חום ורעש:</p>
<pre>$ sudo nvidia-smi -pl 450     # cap the card at 450 W</pre>`),
      sec("UPS: minutes to shut down cleanly", "UPS: כמה דקות לכיבוי מסודר",
        `<p>A <strong>UPS</strong> is a battery between the wall and the machine. Its job is to cover short cuts and to give you time for a clean shutdown, or until a generator starts.</p>
<ul><li><strong>VA is not W.</strong> A "1500 VA" unit may deliver only 900 W. Compare the watts.</li>
<li><strong>Runtime falls quickly with load.</strong> 10 minutes at half load can be 3 or 4 minutes at full load.</li>
<li><strong>Connect the USB or network port</strong> and install a tool such as NUT. Otherwise the battery only delays the crash.</li>
<li><strong>Put the switch and the router on it too.</strong> A live server without a network is down for its users.</li>
<li><strong>Batteries age.</strong> Plan to replace lead-acid ones every 3 to 5 years, and test under load.</li></ul>
<blockquote>💡 Real world: many "the UPS failed" stories are really about a battery nobody tested since the day it was installed.</blockquote>`,
        `<p><strong>UPS</strong> הוא סוללה בין הקיר למכונה. התפקיד שלו הוא לגשר על הפסקות קצרות ולתת זמן לכיבוי מסודר, או עד שגנרטור מתחיל לעבוד.</p>
<ul><li><strong>VA הוא לא W.</strong> יחידה של 1500 VA יכולה לספק רק 900W. השווה לפי וואטים.</li>
<li><strong>זמן הגיבוי יורד מהר עם העומס.</strong> 10 דקות בחצי עומס יכולות להיות 3 או 4 דקות בעומס מלא.</li>
<li><strong>חבר את יציאת ה-USB או הרשת</strong> והתקן כלי כמו NUT. אחרת הסוללה רק דוחה את הנפילה.</li>
<li><strong>חבר אליו גם את ה-switch ואת ה-router.</strong> שרת דולק בלי רשת הוא שרת מושבת מבחינת המשתמשים.</li>
<li><strong>סוללות מתיישנות.</strong> תכנן להחליף סוללות עופרת כל 3 עד 5 שנים, ובדוק אותן בעומס.</li></ul>
<blockquote>💡 מהשטח: הרבה סיפורים על "ה-UPS נכשל" הם בעצם על סוללה שאף אחד לא בדק מיום ההתקנה.</blockquote>`)
    ],
    handsOn: [
      run("watch -n1 sensors", "Linux (package lm-sensors): temperatures and fans, live. Start a heavy job next to it.", "ב-Linux (החבילה lm-sensors): טמפרטורות ומאווררים בזמן אמת. הפעל במקביל עבודה כבדה."),
      run("sudo turbostat --quiet --interval 2 --show Core,Bzy_MHz,PkgTmp,PkgWatt", "Real clock, temperature and watts. If Bzy_MHz falls while PkgTmp stays near the limit, the CPU is throttling.", "תדר אמיתי, טמפרטורה ווואטים. אם Bzy_MHz יורד ו-PkgTmp נשאר ליד הגבול, ה-CPU עושה throttling."),
      run("ipmitool sdr type temperature; ipmitool sdr type fan; ipmitool dcmi power reading", "A server with a BMC: inlet temperature, fans and current power draw.", "בשרת עם BMC: טמפרטורת כניסת האוויר, מאווררים וצריכת החשמל הנוכחית.")
    ],
    mnemonic: t("\"Watts in = heat out. Heat stuck = clocks down.\"", "\"וואט נכנס = חום יוצא. חום תקוע = תדר יורד.\""),
    pitfalls: [
      t("Sizing the PSU by the sum of TDPs. GPUs have peaks of a few milliseconds far above their average, and the PSU may shut down.", "לבחור ספק כוח לפי סכום ה-TDP. ל-GPU יש קפיצות של כמה אלפיות שנייה הרבה מעל הממוצע, והספק עלול להיכבות."),
      t("Running a benchmark for 30 seconds. Throttling shows only after the heat sink warms up. Run at least 10 minutes.", "להריץ benchmark של 30 שניות. ה-throttling מופיע רק אחרי שגוף הקירור מתחמם. הרץ לפחות 10 דקות."),
      t("Loading both PSUs of a server to 80%. When one fails, the other gets 160% and turns off too.", "להעמיס את שני ספקי הכוח של שרת ל-80%. כשאחד נופל, השני מקבל 160% ונכבה גם הוא.")
    ],
    interview: [
      qa("One of 20 identical servers has twice the latency. CPU usage looks the same. What do you check?", "לשרת אחד מתוך 20 זהים יש latency כפול. שימוש ה-CPU נראה אותו דבר. מה תבדוק?",
        "Whether it runs at the same clock. turbostat and dmesg show throttling, sensors or the BMC show a hot chip or a dead fan. CPU percent hides it, because a throttled CPU at 60% does less work than a healthy one at 60%. Drain the server, fix it, and add an alert on throttling.",
        "האם הוא רץ באותו תדר. הכלים turbostat ו-dmesg מראים throttling, ו-sensors או ה-BMC מראים שבב חם או מאוורר מת. אחוז ה-CPU מסתיר את זה, כי CPU מואט ב-60% עושה פחות עבודה מ-CPU תקין ב-60%. מוציאים את השרת מהסבב, מתקנים ומוסיפים alert על throttling."),
      qa("Why does AI change data center design?", "למה AI משנה את התכנון של data center?",
        "Density. A classic rack uses 5 to 15 kW. One server with 8 GPUs uses around 10 kW, and dense GPU racks pass 100 kW. Air can't remove that much heat, so they use liquid cooling, and power becomes the limit before floor space does.",
        "צפיפות. ארון קלאסי צורך 5 עד 15 kW. שרת אחד עם 8 כרטיסי GPU צורך בערך 10 kW, וארונות GPU צפופים עוברים 100 kW. אוויר לא יכול לפנות כל כך הרבה חום, ולכן עוברים לקירור נוזלי, והחשמל נהיה המגבלה לפני השטח.")
    ],
    quiz: [
      q("A job is fast for two minutes, then 40% slower, with no errors. What do you suspect first?", "משימה רצה מהר שתי דקות ואז מאטה ב-40%, בלי שגיאות. במה תחשוד קודם?",
        [["Thermal throttling", "Thermal throttling"], ["A DNS problem", "בעיית DNS"], ["A full disk", "דיסק מלא"], ["An expired certificate", "תעודה שפגה"]], 0,
        "The heat sink needs a minute or two to warm up. After that the chip lowers its clock.", "לגוף הקירור לוקח דקה או שתיים להתחמם. אחרי זה השבב מוריד את התדר."),
      q("Parts use 300 W and the PSU is 90% efficient. What does the wall supply?", "הרכיבים צורכים 300W והספק יעיל ב-90%. כמה מגיע מהקיר?",
        ["270W", "300W", "333W", "390W"], 2,
        "300 ÷ 0.9 = 333 W. The extra 33 W heat the PSU.", "300 חלקי 0.9 הם 333W. ה-33W הנוספים מחממים את הספק."),
      q("Why should each PSU in a redundant pair run below 50%?", "למה כל ספק כוח בזוג יתיר צריך לעבוד מתחת ל-50%?",
        [["To save electricity", "כדי לחסוך בחשמל"], ["So that one can carry the whole load when the other fails", "כדי שאחד יוכל להחזיק את כל העומס כשהשני נופל"], ["The law requires it", "כי החוק מחייב"], ["To reduce noise", "כדי להפחית רעש"]], 1,
        "Above 50% each, the survivor is overloaded and you lose both.", "מעל 50% לכל אחד, זה שנשאר נכנס לעומס יתר ומאבדים את שניהם.")
    ],
    related: ["hw-motherboard", "hw-cpu-gpu-ram", "datacenter-bare-metal", "cpu", "linux-performance-60s"]
  });

  INFRA.visuals["hw-power-heat"] = [{
    kind: "line", after: 2,
    t: t("What a machine costs in electricity", "כמה חשמל עולה מכונה"),
    intro: t("Move the sliders. The power supply's losses are part of the bill.", "הזז את המחוונים. גם ההפסדים של ספק הכוח נכנסים לחשבון."),
    note: t("Cost = watts ÷ efficiency × 730 hours × price. Cooling the room is not included.", "עלות = הספק חלקי יעילות, כפול 730 שעות, כפול מחיר. קירור החדר לא כלול."),
    x: { label: t("Power used by the parts (W)", "הספק של הרכיבים (W)"), min: 0, max: 1000, ticks: [0, 200, 400, 600, 800, 1000] },
    y: { label: t("Cost per month ($)", "עלות לחודש ($)"), min: 0, max: 300, ticks: [0, 50, 100, 150, 200, 250, 300] },
    params: [
      { id: "price", label: t("Price per kWh ($)", "מחיר ל-kWh ($)"), min: 0.05, max: 0.3, step: 0.01, val: 0.15 },
      { id: "eff", label: t("PSU efficiency (%)", "יעילות הספק (%)"), min: 80, max: 96, step: 1, val: 90 }
    ],
    series: [{ n: t("Running 24/7", "עובד 24/7"), f: (x, p) => x / 1000 / (p.eff / 100) * 730 * p.price },
      { n: t("8 hours a day", "8 שעות ביום"), f: (x, p) => x / 1000 / (p.eff / 100) * 730 / 3 * p.price }],
    table: [100, 400, 800]
  }];

  /* ================================================================ Glossary */
  const G = (term, lesson, aliases, en, he) => INFRA.glossary.push({ term, track: "foundations", lesson, aliases, def: t(en, he) });
  G("Motherboard", "hw-motherboard", ["mainboard", "לוח אם", "לוח האם"], "The main circuit board. It connects the CPU, memory, storage and cards, and gives them power.", "לוח המעגלים הראשי. מחבר את ה-CPU, הזיכרון, האחסון והכרטיסים, ומספק להם חשמל.");
  G("PCIe lane", "hw-motherboard", ["PCIe lanes"], "One two-way path between the CPU and a device. Devices use 1, 4, 8 or 16, and every generation doubles the speed of a lane.", "נתיב דו-כיווני אחד בין ה-CPU להתקן. התקנים משתמשים במספר שבין 1 ל-16, וכל דור מכפיל את המהירות של lane.");
  G("Chipset", "hw-motherboard", [], "A hub chip on the motherboard for USB, SATA and extra PCIe. All its devices share one link to the CPU.", "שבב רכזת על לוח האם עבור USB, SATA ו-PCIe נוסף. כל ההתקנים שלו חולקים קישור אחד ל-CPU.");
  G("UEFI", "hw-motherboard", [], "The firmware that starts a computer, tests the hardware and loads the boot loader. It replaced the old BIOS.", "ה-firmware שמפעיל את המחשב, בודק את החומרה וטוען את ה-boot loader. החליף את ה-BIOS הישן.");
  G("VRAM", "hw-cpu-gpu-ram", [], "The graphics card's own memory. Much faster than RAM, and its size decides which AI models or textures fit.", "הזיכרון של כרטיס המסך עצמו. מהיר בהרבה מ-RAM, והגודל שלו קובע אילו מודלי AI או טקסטורות נכנסים.");
  G("NPU", "hw-cpu-gpu-ram", [], "A small chip block that runs AI models with very little power, in phones and laptops.", "יחידה קטנה בשבב שמריצה מודלי AI במעט מאוד חשמל, בטלפונים ובמחשבים ניידים.");
  G("ISA", "hw-arm-intel-amd", ["instruction set"], "Instruction set architecture: the list of instructions a CPU understands, such as x86-64 or arm64. It decides which binaries run.", "סט הפקודות שה-CPU מבין, למשל x86-64 או arm64. הוא קובע אילו קובצי הרצה ירוצו.");
  G("arm64", "hw-arm-intel-amd", ["AArch64"], "The 64-bit Arm instruction set: phones, Apple Macs and cloud CPUs such as Graviton, Axion and Cobalt.", "סט הפקודות של Arm ב-64 bit: טלפונים, מחשבי Mac ומעבדי ענן כמו Graviton, Axion ו-Cobalt.");
  G("x86-64", "hw-arm-intel-amd", ["amd64", "x64"], "The 64-bit instruction set of both Intel and AMD processors. Packages often call it amd64.", "סט הפקודות ב-64 bit של מעבדי Intel ושל AMD. בחבילות הוא נקרא לרוב amd64.");
  G("USB-C", "hw-usb-video-cables", ["USB Type-C", "Type-C"], "A reversible connector shape. Speed, power and video support depend on the port, the cable and the device.", "צורת מחבר שנכנסת בשני הכיוונים. התמיכה במהירות, בהספק ובווידאו תלויה בשקע, בכבל ובהתקן.");
  G("USB Power Delivery", "hw-usb-video-cables", ["USB PD", "USB-PD"], "The protocol in which a charger and a device agree on voltage and current, up to 240 W.", "הפרוטוקול שבו מטען והתקן מסכימים על מתח וזרם, עד 240W.");
  G("Thunderbolt", "hw-usb-video-cables", [], "Intel's fast link on a USB-C plug. Carries PCIe, DisplayPort and USB over one cable.", "הקישור המהיר של Intel על תקע USB-C. מעביר PCIe, DisplayPort ו-USB בכבל אחד.");
  G("RJ45", "hw-network-cables", ["8P8C"], "The common name of the plug on copper Ethernet cables: 8 wires in 4 twisted pairs.", "השם הנפוץ לתקע של כבלי Ethernet מנחושת: 8 חוטים ב-4 זוגות שזורים.");
  G("SFP", "hw-network-cables", ["SFP+", "SFP28", "QSFP28"], "A small module that you plug into a switch or network card. It fits the port to a type of fiber or copper.", "מודול קטן שנכנס ל-switch או לכרטיס רשת ומתאים את השקע לסוג הסיב או הנחושת.");
  G("PoE", "hw-network-cables", ["Power over Ethernet"], "Power sent over a network cable to cameras, phones and access points, 15 to 90 W per port.", "חשמל שעובר בכבל הרשת למצלמות, טלפונים ונקודות Wi-Fi, בין 15 ל-90W לשקע.");
  G("DAC", "hw-network-cables", ["direct attach copper"], "A short copper cable with the network modules already attached. The usual choice inside a rack.", "כבל נחושת קצר שמודולי הרשת כבר מחוברים אליו. הבחירה הרגילה בתוך ארון שרתים.");
  G("Thermal throttling", "hw-power-heat", ["CPU throttled by heat"], "A chip that lowers its own clock because it is too hot. Slower, with no error.", "שבב שמוריד את התדר של עצמו כי הוא חם מדי. איטי יותר, בלי שגיאה.");
  G("TDP", "hw-power-heat", [], "Thermal design power: the heat a cooler must handle. Short peaks can be much higher.", "כמות החום שהקירור צריך לפנות. קפיצות קצרות יכולות להיות גבוהות בהרבה.");

  /* ================================================================ On-call scenario */
  const ch = (en, he, next, score, fEn, fHe) => ({ label: t(en, he), next, score, feedback: t(fEn, fHe) });
  INFRA.scenarios.push({
    id: "slow-link-bad-cable", icon: "🪢",
    title: t("The database replica that can't keep up", "ה-replica שלא מצליחה לעמוד בקצב"),
    start: "s1", lessons: ["hw-network-cables", "datacenter-bare-metal", "db-replication"],
    steps: {
      s1: {
        text: t("02:10. Alert: replication lag on db-replica-2 is 40 minutes and growing. The other replica is fine. Both have the same hardware. The only change today: someone tidied the cables in rack 14 in the afternoon.", "השעה 02:10. התראה: ה-replication lag ב-db-replica-2 הוא 40 דקות וממשיך לעלות. ה-replica השנייה תקינה. לשתיהן אותה חומרה. השינוי היחיד היום: מישהו סידר את הכבלים בארון 14 אחר הצהריים."),
        data: "replica        lag       cpu   disk util   net rx\ndb-replica-1   0.4 s     22%   35%         38 MB/s\ndb-replica-2   2411 s    9%    6%          11 MB/s",
        choices: [
          ch("Check the link speed with ethtool", "לבדוק את מהירות הקישור עם ethtool", "s2", 10, "Good. CPU and disk are idle, and network traffic is stuck at a suspicious 11 MB/s.", "טוב. ה-CPU והדיסק פנויים, ותעבורת הרשת תקועה על מספר חשוד: 11 MB/s."),
          ch("Move the replica to a larger database size", "להגדיל את המכונה של ה-replica", "s1b", 0, "CPU is at 9% and the disk at 6%. More of what is idle won't help.", "ה-CPU ב-9% והדיסק ב-6%. תוספת של משאב פנוי לא תעזור."),
          ch("Rebuild the replica from a backup", "לבנות את ה-replica מחדש מגיבוי", "s1b", 2, "The copy would travel over the same slow path, and take all night.", "ההעתקה תעבור באותה דרך איטית ותיקח כל הלילה.")
        ]
      },
      s1b: {
        text: t("Twenty minutes later the lag is 60 minutes. Incoming traffic is still exactly 11 MB/s.", "אחרי עשרים דקות ה-lag הוא 60 דקות. התעבורה הנכנסת עדיין בדיוק 11 MB/s."),
        choices: [ch("Convert 11 MB/s to Mbps, then check the link", "להמיר 11 MB/s ל-Mbps ואז לבדוק את הקישור", "s2", 6, "11 × 8 = 88 Mbps, the practical ceiling of a 100 Mbps link.", "11 כפול 8 הם 88 Mbps, התקרה המעשית של קישור 100 Mbps.")]
      },
      s2: {
        text: t("There it is. The port should run at 1000Mb/s.", "הנה זה. השקע אמור לרוץ ב-1000Mb/s."),
        data: "$ ethtool eno1 | grep -E 'Speed|Duplex|Link'\n        Speed: 100Mb/s\n        Duplex: Full\n        Link detected: yes\n$ ethtool --cable-test eno1\nPair A code OK\nPair B code OK\nPair C code Open Circuit\nPair D code OK",
        choices: [
          ch("Ask the data center team to replace the cable", "לבקש מצוות ה-data center להחליף את הכבל", "s3", 10, "Yes. One pair is open. Gigabit needs four, so the link fell back to 100 Mbps.", "נכון. זוג אחד מנותק. ל-gigabit צריך ארבעה, ולכן הקישור ירד ל-100 Mbps."),
          ch("Force 1000Mb/s with ethtool -s", "לכפות 1000Mb/s עם ethtool -s", "lose", 0, "Gigabit can't run on three pairs. The link goes down completely.", "gigabit לא יכול לעבוד על שלושה זוגות. הקישור נופל לגמרי."),
          ch("Reboot the server", "לעשות reboot לשרת", "s2", 0, "It comes back at 100Mb/s. A reboot doesn't repair copper.", "הוא חוזר ב-100Mb/s. אתחול לא מתקן נחושת.")
        ]
      },
      s3: {
        text: t("The cable is replaced and the link is at 1000Mb/s. The lag drops. How do you stop this from waking someone again?", "הכבל הוחלף והקישור על 1000Mb/s. ה-lag יורד. איך דואגים שזה לא יעיר שוב מישהו?"),
        choices: [
          ch("Alert when a link runs below its expected speed or CRC errors grow", "להתריע כשקישור רץ מתחת למהירות הצפויה או כששגיאות CRC עולות", "win", 10, "Right. node_exporter has node_network_speed_bytes, so this is one rule.", "נכון. ב-node_exporter יש את node_network_speed_bytes, אז זה כלל אחד."),
          ch("Raise the replication lag threshold", "להעלות את הסף של ה-replication lag", "win", 2, "That hides the symptom. The link alert finds the cause hours earlier.", "זה מסתיר את הסימפטום. alert על הקישור מוצא את הסיבה שעות קודם.")
        ]
      },
      win: { text: t("The replica caught up by 03:00. The note you leave: 11 MB/s is not a random number. It is a 100 Mbps link, and on gigabit hardware that means a damaged pair.", "ה-replica השלימה את הפער עד 03:00. ההערה שאתה משאיר: 11 MB/s הוא לא מספר מקרי. זה קישור של 100 Mbps, ועל חומרה של gigabit זה אומר זוג חוטים פגום."), end: "win" },
      lose: { text: t("The server disappeared from the network. Replication stopped, and now someone has to drive to the data center. If hardware settled on a lower speed, find out why before you force it.", "השרת נעלם מהרשת. ה-replication נעצר, ועכשיו מישהו צריך לנסוע ל-data center. אם החומרה התייצבה על מהירות נמוכה, ברר למה לפני שאתה כופה אחרת."), end: "lose" }
    }
  });
})();
