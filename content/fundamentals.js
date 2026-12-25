// Fundamentals from the ground up — bits & units, TCP vs UDP, the memory hierarchy
window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };
var INFRA = window.INFRA; // explicit binding so the file also runs in non-browser sandboxes (tools/validate.js)

/* ============================== BITS, BYTES & UNITS ============================== */
INFRA.lessons.push({
  id: "bits-bytes-units",
  track: "foundations",
  order: 30,
  icon: "🔢",
  level: 1,
  minutes: 11,
  title: { en: "Bits, Bytes & Units: the math behind every capacity number", he: "Bits, Bytes ויחידות: החשבון שמאחורי כל מספר של קיבולת" },
  tldr: {
    en: "Networks count bits in powers of 1000, RAM counts bytes in powers of 1024, and most unit incidents come from mixing the two: a 1 Gbps link moves ~125 MB/s at best, a '1 TB' disk is 931 GiB, and 1 TB over 1 Gbps takes over 2 hours.",
    he: "רשתות סופרות bits בחזקות של 1000, זיכרון סופר bytes בחזקות של 1024, ורוב התקלות של יחידות באות מערבוב בין השניים: לינק של 1 Gbps מעביר במקרה הטוב בערך 125 MB/s, דיסק של '1 TB' הוא 931 GiB, ו-1 TB על לינק של 1 Gbps לוקח יותר משעתיים."
  },
  intro: {
    en: `<p>You are asked a simple question in a planning meeting: "We have 40 TB in the old data center and a 1 Gbps line to the cloud. Can we move it over the weekend?" Someone divides 40,000 by 1, says "about eleven hours", and the date goes into the calendar. The real answer is close to four days, and the whole mistake is one missing multiplication by 8.</p>
<p>Capacity questions look like arithmetic, but most wrong answers come from units: bits read as bytes, 1000 mixed with 1024, milliseconds taken for seconds. By the end you will be able to answer the weekend question in your head, explain where the "missing" 69 GB of a new disk went, and spot the numbers that break databases years after they were written.</p>`,
    he: `<p>בישיבת תכנון שואלים אותך שאלה פשוטה: "יש לנו 40 TB ב-data center הישן וקו של 1 Gbps לענן. אפשר להעביר את זה בסוף השבוע?" מישהו מחלק 40,000 ב-1, אומר "בערך אחת עשרה שעות", והתאריך נכנס ליומן. התשובה האמיתית היא כמעט ארבעה ימים, וכל הטעות היא כפל אחד ב-8 שנשכח.</p>
<p>שאלות של קיבולת נראות כמו חשבון פשוט, אבל רוב התשובות השגויות מגיעות מהיחידות: bits שנקראו כ-bytes, ערבוב בין 1000 ל-1024, מילי-שניות שנחשבו לשניות. בסוף השיעור תוכל לענות על שאלת סוף השבוע בראש, להסביר לאן נעלמו 69 GB מדיסק חדש, ולזהות את המספרים ששוברים מסדי נתונים שנים אחרי שנכתבו.</p>`
  },
  analogy: {
    en: "A bit is a single light switch: on or off. A byte is a row of 8 switches — enough to spell one English letter. Network people sell you the speed of the conveyor belt in switches per second (bits), storage people sell you the size of the warehouse in rows (bytes), and the marketing department rounds everything to the nearest thousand while your operating system counts in 1024s. Your job is to be the one person in the room who converts before multiplying.",
    he: "Bit זה מתג אור בודד: דלוק או כבוי. Byte זו שורה של 8 מתגים — מספיק כדי לייצג אות אחת באנגלית. אנשי הרשת מוכרים לך את מהירות המסוע במתגים לשנייה (bits), אנשי ה-storage מוכרים לך את גודל המחסן בשורות (bytes), מחלקת השיווק מעגלת הכל לאלפים, ומערכת ההפעלה שלך סופרת ב-1024. התפקיד שלך: להיות האדם היחיד בחדר שממיר יחידות לפני שהוא מכפיל."
  },
  sections: [
    {
      h: { en: "Bits and bytes, and why a 1 TB disk shows 931 GiB", he: "Bits ו-bytes, ולמה דיסק של 1 TB מציג 931 GiB" },
      body: {
        en: `<p>A <strong>bit</strong> (lowercase <code>b</code>) is the smallest piece of information: 0 or 1. Eight of them make a <strong>byte</strong> (uppercase <code>B</code>), which can hold 256 different values, 0 to 255. That one letter, small or capital, separates a network number from a disk number.</p>
<p>Two more names come up. A <strong>nibble</strong> is 4 bits, half a byte, and it matches exactly one hex digit. A <strong>word</strong> is the integer size a CPU works with naturally: 64 bits on x86-64 and ARM64. (Intel assembly still calls 16 bits a "WORD", for historical reasons.)</p>
<p>Bytes are small, so we count them in thousands, and here comes the first trap: there are two kinds of thousand. The SI prefixes (KB, MB, GB) are powers of 1000. The IEC binary prefixes (KiB, MiB, GiB) are powers of 1024, which suits memory because it is built in powers of two. In the table, watch the last column:</p>
<table>
<tr><th>SI (decimal)</th><th>Bytes</th><th>IEC (binary)</th><th>Bytes</th><th>Gap</th></tr>
<tr><td>1 KB</td><td>1,000</td><td>1 KiB</td><td>1,024</td><td>2.4%</td></tr>
<tr><td>1 MB</td><td>1,000,000</td><td>1 MiB</td><td>1,048,576</td><td>4.9%</td></tr>
<tr><td>1 GB</td><td>10^9</td><td>1 GiB</td><td>1,073,741,824</td><td>7.4%</td></tr>
<tr><td>1 TB</td><td>10^12</td><td>1 TiB</td><td>1,099,511,627,776</td><td>10.0%</td></tr>
</table>
<p>The gap grows with every step. A vendor sells you <strong>1 TB</strong> in SI, meaning 10^12 bytes. Your operating system counts in GiB, so it computes 10^12 ÷ 1,073,741,824 = 931.3 and shows <strong>931 GiB</strong>. Nobody stole 69 GB: these are the same bytes measured with a different ruler.</p>
<p>You can see both rulers on one disk. <code>df</code>, the command that shows free disk space, has a flag for each. Compare the Size column in the two outputs:</p>
<pre>$ df -h /data      # -h = powers of 1024 (G means GiB)
Filesystem      Size  Used Avail Use% Mounted on
/dev/nvme1n1    916G  210G  660G  25% /data
$ df -H /data      # -H = powers of 1000 (G means GB)
/dev/nvme1n1    984G  226G  709G  25% /data</pre>
<p>Why 916 GiB and not 931? The filesystem keeps some of the space for its own metadata, the records of which file sits where. On ext4, 5% is also reserved for root, so Used and Avail add up to less than Size.</p>
<blockquote>⚠️ Production tip: in Kubernetes <code>memory: 512M</code> is 512,000,000 bytes and <code>512Mi</code> is 536,870,912 bytes, 4.9% apart. And <code>memory: 512m</code> (lowercase m) means 0.512 <em>bytes</em>: a real typo, and as a limit it gives you containers that cannot start. Always use <code>Mi</code>/<code>Gi</code>.</blockquote>
<p>Disks and memory count bytes. The network counts something else, and that is where the weekend plan went wrong.</p>`,
        he: `<p><strong>Bit</strong> (באות קטנה, <code>b</code>) הוא פיסת המידע הקטנה ביותר: 0 או 1. שמונה כאלה הם <strong>byte</strong> (באות גדולה, <code>B</code>), שיכול להחזיק 256 ערכים שונים, מ-0 עד 255. האות הזאת, קטנה או גדולה, היא ההבדל בין מספר של רשת למספר של דיסק, אז כדאי להתרגל להסתכל עליה.</p>
<p>יש עוד שני שמות שתפגוש. <strong>Nibble</strong> הוא 4 bits, חצי byte, והוא מתאים בדיוק לספרת hex אחת. <strong>Word</strong> הוא גודל המספר השלם שהמעבד עובד איתו באופן טבעי: 64 bits ב-x86-64 וב-ARM64. (ב-assembly של Intel עדיין קוראים ל-16 bits בשם WORD, מסיבות היסטוריות.)</p>
<p>Byte הוא יחידה קטנה, לכן סופרים באלפים, וכאן מגיעה המלכודת הראשונה: יש שני סוגים של "אלף". הקידומות של SI (כמו KB, MB וגם GB) הן חזקות של 1000. הקידומות הבינאריות של IEC (כמו KiB, MiB וגם GiB) הן חזקות של 1024, וזה מתאים לזיכרון כי הוא בנוי בחזקות של שתיים. בטבלה, שים לב לעמודה האחרונה:</p>
<table>
<tr><th>SI (עשרוני)</th><th>Bytes</th><th>IEC (בינארי)</th><th>Bytes</th><th>פער</th></tr>
<tr><td>1 KB</td><td>1,000</td><td>1 KiB</td><td>1,024</td><td>2.4%</td></tr>
<tr><td>1 MB</td><td>1,000,000</td><td>1 MiB</td><td>1,048,576</td><td>4.9%</td></tr>
<tr><td>1 GB</td><td>10^9</td><td>1 GiB</td><td>1,073,741,824</td><td>7.4%</td></tr>
<tr><td>1 TB</td><td>10^12</td><td>1 TiB</td><td>1,099,511,627,776</td><td>10.0%</td></tr>
</table>
<p>הפער גדל בכל מדרגה. היצרן מוכר לך <strong>1 TB</strong> לפי SI, כלומר 10^12 bytes. מערכת ההפעלה סופרת ב-GiB, מחשבת 10^12 חלקי 1,073,741,824 = 931.3 ומציגה <strong>931 GiB</strong>. אף אחד לא גנב לך 69 GB: אלה אותם bytes שנמדדו בסרגל אחר.</p>
<p>אפשר לראות את שני הסרגלים על דיסק אחד. לפקודה <code>df</code>, שמציגה כמה מקום פנוי יש בדיסק, יש דגל לכל אחד מהם. השווה את עמודת ה-Size בשני הפלטים:</p>
<pre>$ df -h /data      # -h = powers of 1024 (G means GiB)
Filesystem      Size  Used Avail Use% Mounted on
/dev/nvme1n1    916G  210G  660G  25% /data
$ df -H /data      # -H = powers of 1000 (G means GB)
/dev/nvme1n1    984G  226G  709G  25% /data</pre>
<p>למה 916 GiB ולא 931? ה-filesystem שומר חלק מהמקום ל-metadata שלו, הרישום של איזה קובץ יושב איפה. ב-ext4 עוד 5% שמורים כברירת מחדל ל-root, ולכן הסכום של Used ושל Avail קטן מ-Size.</p>
<blockquote>⚠️ טיפ לפרודקשן: ב-Kubernetes <code>memory: 512M</code> זה 512,000,000 bytes ו-<code>512Mi</code> זה 536,870,912 bytes, הפרש של 4.9%. ו-<code>memory: 512m</code> (עם m קטנה) זה 0.512 <em>bytes</em>: טעות הקלדה אמיתית, וכשהיא ב-limit הקונטיינר לא מצליח לעלות. השתמש תמיד ב-<code>Mi</code> או ב-<code>Gi</code>.</blockquote>
<p>דיסקים וזיכרון סופרים bytes. הרשת סופרת משהו אחר, ושם התוכנית לסוף השבוע השתבשה.</p>`
      }
    },
    {
      h: { en: "Mbps or MB/s? What a network line really gives you", he: "Mbps או MB/s? מה קו רשת באמת נותן לך" },
      body: {
        en: `<p>Network speeds are quoted in <strong>bits per second</strong>, in decimal: 1 Gbps is 1,000,000,000 bits per second. Files are measured in bytes, so divide by 8: <strong>1 Gbps = 125 MB/s</strong>. That is the theoretical ceiling, called the line rate.</p>
<p>A real copy stays below it, because data travels in packets and each packet carries headers as well as your bytes. On a normal network a packet holds up to 1500 bytes (this limit is the MTU). Out of that come the IP header (20 B) and the TCP header (32 B with timestamps), and Ethernet adds 38 B around it. So of every 1538 bytes on the wire, about 1448 are your data. That is 94%, or <strong>~117 MB/s at most</strong>. The useful part is called goodput, and a real copy usually shows ~110 MB/s.</p>
<p>The same division for other common links. The right column is the one to use when you plan:</p>
<table>
<tr><th>Link</th><th>Line rate</th><th>Realistic TCP copy</th></tr>
<tr><td>100 Mbps</td><td>12.5 MB/s</td><td>~11 MB/s</td></tr>
<tr><td>1 Gbps</td><td>125 MB/s</td><td>~110–117 MB/s</td></tr>
<tr><td>10 Gbps</td><td>1.25 GB/s</td><td>~1.1 GB/s (often disk-bound first)</td></tr>
<tr><td>25 Gbps</td><td>3.125 GB/s</td><td>needs several streams</td></tr>
</table>
<p>From 10 Gbps up, the disk or a single connection often runs out before the line does. So we need three separate words, which people often mix up:</p>
<ul><li><strong>Bandwidth</strong> is the capacity of the pipe, like the width of a highway. It is the number in the brochure.</li>
<li><strong>Throughput</strong> is what actually arrives end to end, like cars per hour. It is never more than the bandwidth, and it is set by the slowest part: a network hop, the disk, the CPU or the TCP window.</li>
<li><strong>Latency</strong> is how long one bit takes to get there, the driving time. A wider highway does not make Tel Aviv to Frankfurt faster than ~25 ms one way, because light in fiber travels at ~200,000 km/s.</li></ul>
<p>Latency can still limit throughput. TCP sends a certain amount of data and then waits for a confirmation, and that amount is the TCP window. To keep a pipe full, the window must cover everything that is on its way during one round trip (RTT). This amount is the <strong>bandwidth-delay product</strong>: for 1 Gbps with an RTT of 100 ms it is 10^9 × 0.1 ÷ 8 = <strong>12.5 MB</strong>. With a smaller window, throughput drops no matter how fast the line is. The details are in <a href="#/lesson/net-tcp-deep">TCP in depth</a>.</p>
<blockquote>💡 Real world: cloud instance specs say "up to 10 Gbps". Those are bits, and "up to" means a burst, not a promise. A single TCP connection is often capped lower: on AWS, 5 Gbps between instances outside a placement group (a setting that places machines close together). So one <code>scp</code> rarely fills the line.</blockquote>
<p>Now we have a speed we can trust. Back to the question from the meeting: how long will the copy take?</p>`,
        he: `<p>מהירות של רשת נמדדת <strong>ב-bits לשנייה</strong>, בספירה עשרונית: 1 Gbps הם 1,000,000,000 bits בשנייה. קבצים נמדדים ב-bytes, אז מחלקים ב-8: <strong>1 Gbps = 125 MB/s</strong>. זו התקרה התיאורטית, והיא נקראת line rate.</p>
<p>העתקה אמיתית נשארת מתחת לתקרה, כי המידע נוסע ב-packets, וכל packet נושא גם headers ולא רק את ה-bytes שלך. ברשת רגילה packet מכיל עד 1500 bytes (המגבלה הזאת היא ה-MTU). מתוכם יורדים ה-header של IP (20 B) וה-header של TCP (32 B עם timestamps), ו-Ethernet מוסיף מסביב עוד 38 B. לכן מכל 1538 bytes על הקו, בערך 1448 הם המידע שלך. אלה 94%, כלומר <strong>לכל היותר ~117 MB/s</strong>. לחלק המועיל קוראים goodput, ובהעתקה אמיתית תראה בדרך כלל ~110 MB/s.</p>
<p>אותו חילוק ללינקים נפוצים אחרים. העמודה האחרונה היא זו שמתכננים לפיה:</p>
<table>
<tr><th>לינק</th><th>Line rate</th><th>העתקת TCP מציאותית</th></tr>
<tr><td>100 Mbps</td><td>12.5 MB/s</td><td>~11 MB/s</td></tr>
<tr><td>1 Gbps</td><td>125 MB/s</td><td>~110–117 MB/s</td></tr>
<tr><td>10 Gbps</td><td>1.25 GB/s</td><td>~1.1 GB/s (לרוב הדיסק נגמר קודם)</td></tr>
<tr><td>25 Gbps</td><td>3.125 GB/s</td><td>צריך כמה streams במקביל</td></tr>
</table>
<p>מ-10 Gbps ומעלה, הדיסק או חיבור בודד נגמרים הרבה פעמים לפני הקו. לכן צריך שלוש מילים נפרדות, שהרבה אנשים מבלבלים ביניהן:</p>
<ul><li><strong>Bandwidth</strong> הוא הקיבולת של הצינור, כמו רוחב של כביש. זה המספר שמופיע בפרוספקט.</li>
<li><strong>Throughput</strong> הוא מה שמגיע בפועל מקצה לקצה, כמו מספר המכוניות בשעה. הוא אף פעם לא גדול מה-bandwidth, וקובע אותו החלק הכי איטי: hop ברשת, הדיסק, ה-CPU או ה-TCP window.</li>
<li><strong>Latency</strong> הוא הזמן שלוקח ל-bit אחד להגיע, כלומר זמן הנסיעה. כביש רחב יותר לא יקצר את הדרך מתל אביב לפרנקפורט אל מתחת ל-25 ms בערך לכל כיוון, כי האור בסיב נע במהירות של כ-200,000 ק"מ בשנייה.</li></ul>
<p>ובכל זאת, latency יכול להגביל את ה-throughput. TCP שולח כמות מסוימת של מידע ואז מחכה לאישור, והכמות הזאת היא ה-TCP window. כדי שהצינור יישאר מלא, ה-window צריך לכסות את כל מה שנמצא בדרך במשך סיבוב אחד הלוך וחזור (RTT). הכמות הזאת נקראת <strong>bandwidth-delay product</strong>: ל-1 Gbps עם RTT של 100 ms היא 10^9 × 0.1 ÷ 8 = <strong>12.5 MB</strong>. עם window קטן יותר, ה-throughput יורד לא משנה כמה הקו מהיר. הפרטים נמצאים בשיעור <a href="#/lesson/net-tcp-deep">TCP לעומק</a>.</p>
<blockquote>💡 מהשטח: במפרט של instance בענן כתוב "up to 10 Gbps". אלה bits, ו-"up to" אומר burst, לא הבטחה. חיבור TCP בודד מוגבל לרוב לפחות מזה: ב-AWS המגבלה היא 5 Gbps בין instances מחוץ ל-placement group (הגדרה שממקמת מכונות קרוב זו לזו). לכן <code>scp</code> אחד כמעט אף פעם לא ממלא את הקו.</blockquote>
<p>עכשיו יש לנו מהירות שאפשר לסמוך עליה. נחזור לשאלה מהישיבה: כמה זמן תיקח ההעתקה?</p>`
      }
    },
    {
      h: { en: "How long will the copy take, and when to ship a disk", he: "כמה זמן תיקח ההעתקה, ומתי עדיף לשלוח דיסק" },
      body: {
        en: `<p>The formula is short: <strong>time = bytes × 8 ÷ bits per second</strong>. Convert everything to SI units before you start. Here is 1 TB over 1 Gbps, first at the theoretical speed and then at the realistic one:</p>
<pre>1 TB over 1 Gbps:
  10^12 B × 8 = 8 × 10^12 bits
  8 × 10^12 ÷ 10^9 bit/s = 8,000 s = 2 h 13 min   (line rate, perfect)
  at a realistic 110 MB/s: 10^12 ÷ 1.1×10^8 = 9,091 s ≈ 2 h 32 min</pre>
<p>So 1 TB is a little over two hours at best. The rest is scaling, ten times the data for ten times the time:</p>
<table>
<tr><th>Data</th><th>1 Gbps</th><th>10 Gbps</th><th>100 Mbps (office uplink)</th></tr>
<tr><td>100 GB</td><td>13 min</td><td>80 s</td><td>2.2 h</td></tr>
<tr><td>1 TB</td><td>2.2 h</td><td>13 min</td><td>22 h</td></tr>
<tr><td>10 TB</td><td>22 h</td><td>2.2 h</td><td>9.3 days</td></tr>
<tr><td>100 TB</td><td>9.3 days</td><td>22 h</td><td>93 days</td></tr>
</table>
<p>These are perfect-pipe numbers. In practice multiply by ~1.25, to cover protocol overhead, retries and the other traffic on the link.</p>
<p>At some point the network is the wrong tool. If the transfer takes more than about a week, or would fill a link that production depends on, <strong>move the disks instead</strong>. Azure Data Box and Google Transfer Appliance are rugged boxes with room for many TB that come by courier. AWS had Snowball for this, but it no longer accepts new customers: AWS now points them to Data Transfer Terminal, a site where you bring your own disks and upload over a fast line. A box that arrives in 2–3 days beats most long-distance links. The old saying is "Never underestimate the bandwidth of a station wagon full of tapes."</p>
<blockquote>⚠️ Production tip: do the math <em>before</em> you promise a migration window. The 40 TB from our meeting, over a 1 Gbps VPN, take 3.7 days at line rate. A copy that starts on Friday evening misses Monday.</blockquote>
<p>So far we used bits only to count. But the same bits also hold addresses, permissions and ports, and for those it helps to read them directly.</p>`,
        he: `<p>הנוסחה קצרה: <strong>זמן = bytes × 8 ÷ bits לשנייה</strong>. המר הכול ליחידות SI לפני שאתה מתחיל. הנה 1 TB על קו של 1 Gbps, קודם במהירות התיאורטית ואחר כך במהירות המציאותית:</p>
<pre>1 TB over 1 Gbps:
  10^12 B × 8 = 8 × 10^12 bits
  8 × 10^12 ÷ 10^9 bit/s = 8,000 s = 2 h 13 min   (line rate, perfect)
  at a realistic 110 MB/s: 10^12 ÷ 1.1×10^8 = 9,091 s ≈ 2 h 32 min</pre>
<p>כלומר 1 TB לוקח קצת יותר משעתיים במקרה הטוב. כל השאר הוא הכפלה, פי עשרה מידע בפי עשרה זמן:</p>
<table>
<tr><th>דאטה</th><th>1 Gbps</th><th>10 Gbps</th><th>100 Mbps (uplink של משרד)</th></tr>
<tr><td>100 GB</td><td>13 דק'</td><td>80 שניות</td><td>2.2 שעות</td></tr>
<tr><td>1 TB</td><td>2.2 שעות</td><td>13 דק'</td><td>22 שעות</td></tr>
<tr><td>10 TB</td><td>22 שעות</td><td>2.2 שעות</td><td>9.3 ימים</td></tr>
<tr><td>100 TB</td><td>9.3 ימים</td><td>22 שעות</td><td>93 ימים</td></tr>
</table>
<p>אלה מספרים של צינור מושלם. בפועל תכפיל בערך ב-1.25, כדי לכסות overhead של פרוטוקולים, retries ותעבורה אחרת על אותו לינק.</p>
<p>בשלב מסוים הרשת היא הכלי הלא נכון. אם ההעברה לוקחת יותר משבוע בערך, או תמלא לינק שפרודקשן תלוי בו, <strong>עדיף להזיז את הדיסקים עצמם</strong>. Azure Data Box ו-Google Transfer Appliance הם קופסאות מחוזקות עם מקום להרבה TB, שמגיעות עם שליח. ל-AWS היה בשביל זה Snowball, אבל הוא כבר לא מקבל לקוחות חדשים: היום AWS מפנה אותם ל-Data Transfer Terminal, אתר שמביאים אליו את הדיסקים ומעלים מהם על קו מהיר. קופסה שמגיעה תוך 2 עד 3 ימים מנצחת את רוב הקווים למרחקים ארוכים. כמו שאומר המשפט הישן: "אל תזלזל אף פעם ב-bandwidth של סטיישן מלא בקלטות".</p>
<blockquote>⚠️ טיפ לפרודקשן: עשה את החשבון <em>לפני</em> שאתה מבטיח חלון מיגרציה. ה-40 TB מהישיבה שלנו, על VPN של 1 Gbps, לוקחים 3.7 ימים ב-line rate. העתקה שמתחילה ביום שישי בערב לא תסתיים עד יום שני.</blockquote>
<p>עד עכשיו השתמשנו ב-bits רק כדי לספור. אבל אותם bits מחזיקים גם כתובות, הרשאות ו-ports, ושם עוזר לדעת לקרוא אותם ישירות.</p>`
      }
    },
    {
      h: { en: "Reading bits directly: chmod, 0xFF, IPv4 and byte order", he: "לקרוא bits ישירות: chmod, 0xFF, IPv4 וסדר ה-bytes" },
      body: {
        en: `<p>Long rows of 0 and 1 are hard to read, so we write them in shorter forms. One <strong>hex</strong> digit (base 16, usually written with <code>0x</code> in front) stands for exactly 4 bits. One <strong>octal</strong> digit (base 8) stands for exactly 3. So you convert one digit at a time. A few values you will meet often:</p>
<table>
<tr><th>Decimal</th><th>Binary</th><th>Hex</th><th>Octal</th><th>Where you meet it</th></tr>
<tr><td>7</td><td>111</td><td>0x7</td><td>7</td><td><code>rwx</code></td></tr>
<tr><td>5</td><td>101</td><td>0x5</td><td>5</td><td><code>r-x</code></td></tr>
<tr><td>255</td><td>1111 1111</td><td>0xFF</td><td>377</td><td>one full byte, <code>/24</code> octet mask</td></tr>
<tr><td>4095</td><td>1111 1111 1111</td><td>0xFFF</td><td>7777</td><td>12-bit VLAN id range is 0–4095</td></tr>
</table>
<p>The first two rows explain a famous command. In <strong>chmod 755</strong>, which sets file permissions on Linux, the number is octal. 7 is <code>111</code>, so read, write and execute (rwx) are all on for the owner. 5 is <code>101</code>, so the group and everyone else get r-x, without write. Together: <code>rwxr-xr-x</code>. Each permission is literally one bit.</p>
<p><strong>An IPv4 address</strong> works the same way. It is one 32-bit integer, printed as 4 bytes. Here is one address in four forms:</p>
<pre>192.168.1.10
= 11000000.10101000.00000001.00001010
= 0xC0A8010A
= 192×2^24 + 168×2^16 + 1×2^8 + 10 = 3,232,235,786</pre>
<p>This explains two facts. There are 2^32 ≈ 4.29 billion IPv4 addresses, because that is how many values 32 bits have. And a <code>/24</code> network fixes the first 24 bits and leaves 8 for hosts, which gives 256 addresses. You can play with other sizes in the <code>cidr</code> simulator.</p>
<p>One question remains when a number takes several bytes: which byte comes first? This order is called <strong>endianness</strong>. x86 and ARM (as normally run) are <strong>little-endian</strong>, lowest byte first. Network protocols are <strong>big-endian</strong>, highest byte first, also called "network byte order". The sample writes four bytes in memory order and asks <code>od</code> to read them as one number, <code>0x12345678</code>:</p>
<pre>$ printf '\\x78\\x56\\x34\\x12' | od -An -tx4   # bytes in memory on x86
 12345678
little-endian memory:  78 56 34 12
big-endian / network:  12 34 56 78</pre>
<p>The bytes went in as 78 56 34 12 and came out as 12345678, because the machine reads the lowest byte first. It bites when you parse packets or binary files by hand: read a port from a raw buffer without <code>ntohs()</code>, the function that converts from network order, and port 80 (<code>0x0050</code>) turns into 20480 (<code>0x5000</code>). Operators that work on single bits are covered in <a href="#/lesson/pr-bitwise">the lesson on bitwise operations</a>.</p>
<p>A fixed number of bits has another consequence: there is always a largest number. What happens when you pass it?</p>`,
        he: `<p>לאנשים קשה לקרוא שורות ארוכות של 0 ו-1, לכן כותבים אותן בצורות קצרות יותר. ספרת <strong>hex</strong> אחת (בסיס 16, בדרך כלל עם <code>0x</code> לפניה) מייצגת בדיוק 4 bits. ספרה <strong>אוקטלית</strong> אחת (בסיס 8) מייצגת בדיוק 3. זה כל הטריק: ממירים ספרה אחרי ספרה. כמה ערכים שתפגוש הרבה:</p>
<table>
<tr><th>עשרוני</th><th>בינארי</th><th>Hex</th><th>אוקטלי</th><th>איפה תפגוש את זה</th></tr>
<tr><td>7</td><td>111</td><td>0x7</td><td>7</td><td><code>rwx</code></td></tr>
<tr><td>5</td><td>101</td><td>0x5</td><td>5</td><td><code>r-x</code></td></tr>
<tr><td>255</td><td>1111 1111</td><td>0xFF</td><td>377</td><td>byte מלא, octet של מסכת <code>/24</code></td></tr>
<tr><td>4095</td><td>1111 1111 1111</td><td>0xFFF</td><td>7777</td><td>טווח VLAN id של 12 bits הוא 0–4095</td></tr>
</table>
<p>שתי השורות הראשונות מסבירות פקודה שכנראה כבר העתקת בלי לחשוב. <strong>ב-chmod 755</strong>, שקובעת הרשאות לקובץ בלינוקס, המספר הוא אוקטלי. 7 הוא <code>111</code>, כלומר קריאה, כתיבה והרצה (rwx) דלוקות לבעלים. 5 הוא <code>101</code>, כלומר הקבוצה וכל השאר מקבלים r-x, בלי כתיבה. ביחד: <code>rwxr-xr-x</code>. כל הרשאה היא ממש bit אחד.</p>
<p><strong>כתובת IPv4</strong> עובדת באותה דרך. היא מספר שלם אחד של 32 bits, שמודפס כ-4 bytes עם נקודות ביניהם. הנה כתובת אחת בארבע צורות:</p>
<pre>192.168.1.10
= 11000000.10101000.00000001.00001010
= 0xC0A8010A
= 192×2^24 + 168×2^16 + 1×2^8 + 10 = 3,232,235,786</pre>
<p>זה מסביר שתי עובדות. יש 2^32 כתובות IPv4, בערך 4.29 מיליארד, כי זה מספר הערכים ש-32 bits יכולים לקבל. ורשת <code>/24</code> מקבעת את 24 ה-bits הראשונים ומשאירה 8 ל-hosts, כלומר 256 כתובות. בסימולטור <code>cidr</code> אפשר לשחק עם גדלים אחרים.</p>
<p>כשמספר תופס כמה bytes נשארת שאלה אחת: איזה byte בא ראשון? לסדר הזה קוראים <strong>endianness</strong>. x86 ו-ARM (במצב הרגיל) הם <strong>little-endian</strong>, כלומר ה-byte הנמוך ראשון. פרוטוקולי רשת הם <strong>big-endian</strong>, כלומר ה-byte הגבוה ראשון, וזה נקרא גם network byte order. הדוגמה כותבת ארבעה bytes לפי הסדר בזיכרון ומבקשת מ-<code>od</code> לקרוא אותם כמספר אחד, <code>0x12345678</code>:</p>
<pre>$ printf '\\x78\\x56\\x34\\x12' | od -An -tx4   # bytes in memory on x86
 12345678
little-endian memory:  78 56 34 12
big-endian / network:  12 34 56 78</pre>
<p>כתבנו קודם את 78 ואחרון את 12, וקיבלנו 12345678, כי המכונה קוראת את ה-byte הנמוך ראשון. תרגיש את זה כשתפרסר packets או קבצים בינאריים ידנית. קרא port מ-buffer גולמי בלי <code>ntohs()</code>, הפונקציה שממירה מהסדר של הרשת, ו-port 80 (<code>0x0050</code>) יהפוך ל-20480 (<code>0x5000</code>). על אופרטורים שעובדים על bits בודדים אפשר לקרוא בשיעור <a href="#/lesson/pr-bitwise">על פעולות bitwise</a>.</p>
<p>למספר קבוע של bits יש עוד תוצאה: תמיד יש מספר גדול ביותר. מה קורה כשעוברים אותו?</p>`
      }
    },
    {
      h: { en: "The largest number: integer sizes, overflow and 2038", he: "המספר הגדול ביותר: גדלים של integers, overflow ו-2038" },
      body: {
        en: `<p>A signed integer (one that can be negative) of n bits holds values from −2^(n−1) to 2^(n−1)−1. An unsigned one starts at 0 and reaches twice as high. The edges are worth recognizing, because they show up in incidents. The last column says where:</p>
<table>
<tr><th>Type</th><th>Max value</th><th>Classic failure</th></tr>
<tr><td>int8 / uint8</td><td>127 / 255</td><td>IP TTL and protocol fields</td></tr>
<tr><td>int16 / uint16</td><td>32,767 / 65,535</td><td>max TCP/UDP port, max IPv4 packet size</td></tr>
<tr><td>int32</td><td><strong>2,147,483,647</strong></td><td>Postgres <code>serial</code>/<code>integer</code> primary key runs out</td></tr>
<tr><td>uint32</td><td>4,294,967,295</td><td>2^32 ms = 49.7 days uptime-counter bugs</td></tr>
<tr><td>int64</td><td>9,223,372,036,854,775,807</td><td>practically never — use it for ids and timestamps</td></tr>
</table>
<p>When a value passes the maximum, one of two things happens. In C, Go and Java the number usually <strong>wraps around</strong> to the most negative value, with no warning. Other systems refuse: Postgres returns <code>ERROR: integer out of range</code>. Python integers simply grow and never overflow. Both have hit real systems:</p>
<ul><li><strong>The int32 primary key.</strong> A busy table that inserts 1,000 rows/s uses up all its ids in 2,147,483,647 ÷ 1,000 ÷ 86,400 ≈ <strong>24.9 days</strong>. At 100/s it takes 248 days. After that every INSERT fails, and moving a huge table to <code>bigint</code> under pressure is a project of several days. Start with <code>bigint</code>.</li>
<li><strong>Boeing 787.</strong> The generators had to be power-cycled every 248 days. A signed 32-bit counter of hundredths of a second overflows after 2^31 ÷ 100 ÷ 86,400 = 248.6 days.</li>
<li><strong>YouTube.</strong> View counts moved to 64-bit in 2014, when "Gangnam Style" approached 2,147,483,647 views.</li>
<li><strong>Y2038.</strong> Unix time counts seconds since 1970. In a signed 32-bit integer it overflows at <strong>2038-01-19 03:14:07 UTC</strong> and wraps to December 1901. 64-bit Linux uses a 64-bit <code>time_t</code>, but old embedded devices, some file formats and database columns (MySQL <code>TIMESTAMP</code>) still have the limit. A 30-year mortgage already computes dates past 2038.</li></ul>
<p>The first command here prints the last second that fits, and the second makes Postgres add 1 to the largest int32:</p>
<pre>$ date -u -d @2147483647
Tue Jan 19 03:14:07 UTC 2038
psql=# SELECT 2147483647::int + 1;
ERROR:  integer out of range</pre>
<p>Notice that Postgres stopped with an error instead of storing a wrong number. That is the better failure.</p>
<p>Numbers have a fixed size. Text does not.</p>`,
        he: `<p>מספר שלם עם סימן (כזה שיכול להיות שלילי) של n bits מחזיק ערכים מ-<code>−2^(n−1)</code> עד <code>2^(n−1)−1</code>. מספר בלי סימן מתחיל ב-0 ומגיע לערך גבוה פי שניים. את הנוסחה לא צריך כל יום, אבל את הקצוות כדאי לזהות, כי הם מופיעים בתקלות. העמודה האחרונה אומרת איפה:</p>
<table>
<tr><th>טיפוס</th><th>ערך מקסימלי</th><th>תקלה קלאסית</th></tr>
<tr><td>int8 / uint8</td><td>127 / 255</td><td>שדות TTL ו-protocol ב-IP</td></tr>
<tr><td>int16 / uint16</td><td>32,767 / 65,535</td><td>ה-port המקסימלי ב-TCP/UDP, גודל packet מקסימלי ב-IPv4</td></tr>
<tr><td>int32</td><td><strong>2,147,483,647</strong></td><td>primary key מסוג <code>serial</code>/<code>integer</code> ב-Postgres נגמר</td></tr>
<tr><td>uint32</td><td>4,294,967,295</td><td>באגים של מונה uptime: 2^32 ms = 49.7 ימים</td></tr>
<tr><td>int64</td><td>9,223,372,036,854,775,807</td><td>כמעט אף פעם — תשתמש בזה ל-ids ול-timestamps</td></tr>
</table>
<p>כשערך עובר את המקסימום קורה אחד משני דברים. ב-C, ב-Go וב-Java המספר בדרך כלל עושה <strong>wrap around</strong>, כלומר קופץ לערך הכי שלילי בלי שום אזהרה. מערכות אחרות מסרבות: Postgres מחזיר <code>ERROR: integer out of range</code>. ב-Python המספרים פשוט גדלים ואין overflow. שניהם כבר פגעו במערכות אמיתיות:</p>
<ul><li><strong>Primary key מסוג int32.</strong> טבלה עמוסה שמכניסה 1,000 שורות בשנייה גומרת את כל ה-ids תוך 2,147,483,647 ÷ 1,000 ÷ 86,400 ≈ <strong>24.9 ימים</strong>. בקצב של 100 בשנייה זה לוקח 248 ימים. אחרי זה כל INSERT נכשל, ומעבר של טבלה ענקית ל-<code>bigint</code> תחת לחץ הוא פרויקט של כמה ימים. התחל מ-<code>bigint</code>.</li>
<li><strong>Boeing 787.</strong> היה צריך לכבות ולהדליק את הגנרטורים כל 248 ימים. מונה של מאיות שנייה ב-32 bits עם סימן עושה overflow אחרי 2^31 ÷ 100 ÷ 86,400 = 248.6 ימים.</li>
<li><strong>YouTube.</strong> מוני הצפיות עברו ל-64 bits ב-2014, כשהקליפ "Gangnam Style" התקרב ל-2,147,483,647 צפיות.</li>
<li><strong>Y2038.</strong> זמן Unix סופר שניות מאז 1970. במספר של 32 bits עם סימן הוא עושה overflow <strong>ב-2038-01-19 03:14:07 UTC</strong> וקופץ לדצמבר 1901. לינוקס של 64 bits משתמש ב-<code>time_t</code> של 64 bits, אבל במכשירי embedded ישנים, בחלק מהפורמטים של קבצים ובעמודות של מסדי נתונים (<code>TIMESTAMP</code> ב-MySQL) המגבלה עדיין קיימת. משכנתא ל-30 שנה כבר מחשבת היום תאריכים אחרי 2038.</li></ul>
<p>אפשר לגעת בשתי המגבלות בעצמך. הפקודה הראשונה מדפיסה את השנייה האחרונה שנכנסת, והשנייה מבקשת מ-Postgres להוסיף 1 ל-int32 הגדול ביותר:</p>
<pre>$ date -u -d @2147483647
Tue Jan 19 03:14:07 UTC 2038
psql=# SELECT 2147483647::int + 1;
ERROR:  integer out of range</pre>
<p>שים לב ש-Postgres עצר עם שגיאה ולא שמר מספר שגוי. זה הכשל העדיף, אבל האפליקציה שלך עדיין צריכה לשרוד אותו.</p>
<p>למספרים יש גודל קבוע. לטקסט אין, וזו היחידה האחרונה שטועים בה.</p>`
      }
    },
    {
      h: { en: "How much space text takes, and the unit mistakes to look for", he: "כמה מקום תופס טקסט, ואילו טעויות יחידות לחפש" },
      body: {
        en: `<p>The oldest common way to store text is <strong>ASCII</strong>: 7 bits per character, kept in 1 byte, enough for English letters, digits and punctuation. The rest of the world's writing needs more room. <strong>UTF-8</strong>, the encoding used almost everywhere today, solves it with a variable length: ASCII characters stay at 1 byte, and others take 2 to 4.</p>
<table>
<tr><th>Characters</th><th>Bytes per char in UTF-8</th><th>Example</th></tr>
<tr><td>ASCII (a–z, 0–9)</td><td>1</td><td><code>A</code> = 41</td></tr>
<tr><td>Hebrew, Arabic, Greek, Cyrillic</td><td>2</td><td><code>א</code> = D7 90</td></tr>
<tr><td>Chinese, Japanese, most other BMP</td><td>3</td><td><code>中</code> = E4 B8 AD</td></tr>
<tr><td>Emoji and rare scripts</td><td>4</td><td>🚀 = F0 9F 9A 80</td></tr>
</table>
<p>Check it with <code>wc -c</code>, which counts bytes and not letters. Before you look, guess the number for the Hebrew word, which has 4 letters:</p>
<pre>$ echo -n "hello" | wc -c
5
$ echo -n "שלום" | wc -c      # 4 letters, 8 bytes
8
$ echo -n "שלום" | xxd
00000000: d7a9 d79c d795 d79d                      ........</pre>
<p>Eight bytes for four letters, and <code>xxd</code> shows each pair. So "max 255 characters" and "max 255 bytes" are different limits: 255 Hebrew characters take 510 bytes, and a string full of emoji can reach 1,020. SMS has the same surprise. A message holds 160 characters in the basic GSM-7 alphabet, but a single Hebrew letter forces the UCS-2 encoding and leaves only 70. More on encodings in <a href="#/lesson/pr-encoding-serialization">the encoding lesson</a>.</p>
<p>Here is how unit mix-ups look in real systems:</p>
<ul><li>An alert threshold is set in MB on a metric exported in bytes (or bits), so the alert never fires, or always fires. Prometheus convention: base units only (<code>_bytes</code>, <code>_seconds</code>).</li>
<li>A capacity plan in Mbps is based on a dashboard that shows MB/s, and comes out 8 times too small.</li>
<li>A Java process gets <code>-Xmx4g</code> (GiB) inside a container limited to <code>4G</code> (GB). The heap alone is allowed to be 7% bigger than the container. In Kubernetes the same trap is <code>M</code>, <code>Mi</code> and <code>m</code>.</li>
<li>Someone writes <code>timeout: 30</code> and means seconds, and the library reads 30 ms.</li>
<li>NASA lost the Mars Climate Orbiter in 1999 because one team used pound-force seconds and another newton-seconds.</li></ul>
<blockquote>💡 Real world: put the unit in the name, as in <code>timeout_ms</code>, <code>size_bytes</code>, <code>bandwidth_mbps</code>. It is the cheapest bug prevention there is.</blockquote>
<p>Back to the meeting. You multiply 40 TB by 8, divide by 1 Gbps, and get 3.7 days before overhead, so the honest answer is "not this weekend, but here are two other ways". If you remember one habit from this lesson, let it be this: check the letter (b or B), convert, and only then calculate. To get a feel for the time side of these numbers, continue to <a href="#/lesson/latency-numbers">latency numbers</a>, and to use the bits of an address, read <a href="#/lesson/net-ip-cidr">IP and CIDR</a>.</p>`,
        he: `<p>הדרך הנפוצה הוותיקה לשמור טקסט היא <strong>ASCII</strong>: 7 bits לכל תו, שנשמרים ב-byte אחד, וזה מספיק לאותיות באנגלית, לספרות ולסימני פיסוק. שאר השפות בעולם צריכות יותר מקום. <strong>UTF-8</strong>, הקידוד שמשתמשים בו היום כמעט בכל מקום, פותר את זה באורך משתנה: תווי ASCII נשארים ב-byte אחד, והאחרים תופסים בין 2 ל-4.</p>
<table>
<tr><th>תווים</th><th>Bytes לתו ב-UTF-8</th><th>דוגמה</th></tr>
<tr><td>ASCII (a–z, 0–9)</td><td>1</td><td><code>A</code> = 41</td></tr>
<tr><td>עברית, ערבית, יוונית, קירילית</td><td>2</td><td><code>א</code> = D7 90</td></tr>
<tr><td>סינית, יפנית ורוב שאר ה-BMP</td><td>3</td><td><code>中</code> = E4 B8 AD</td></tr>
<tr><td>אימוג'י וכתבים נדירים</td><td>4</td><td>🚀 = F0 9F 9A 80</td></tr>
</table>
<p>בדוק את זה עם <code>wc -c</code>, שסופרת bytes ולא אותיות. לפני שאתה מסתכל, נחש את המספר של המילה בעברית, שיש בה 4 אותיות:</p>
<pre>$ echo -n "hello" | wc -c
5
$ echo -n "שלום" | wc -c      # 4 letters, 8 bytes
8
$ echo -n "שלום" | xxd
00000000: d7a9 d79c d795 d79d                      ........</pre>
<p>שמונה bytes לארבע אותיות, ו-<code>xxd</code> מראה כל זוג. לכן "מקסימום 255 תווים" ו"מקסימום 255 bytes" הן מגבלות שונות: 255 תווים בעברית תופסים 510 bytes, ומחרוזת מלאה באימוג'י יכולה להגיע ל-1,020. גם ב-SMS יש הפתעה כזאת. הודעה מכילה 160 תווים באלפבית הבסיסי GSM-7, אבל אות עברית אחת מכריחה קידוד UCS-2 ומשאירה רק 70. עוד על קידודים <a href="#/lesson/pr-encoding-serialization">בשיעור על encoding</a>.</p>
<p>ככה נראים בלבולי יחידות במערכות אמיתיות:</p>
<ul><li>סף של alert מוגדר ב-MB על מטריקה שמיוצאת ב-bytes (או ב-bits), ולכן ה-alert לא קופץ אף פעם, או קופץ תמיד. המוסכמה ב-Prometheus היא רק יחידות בסיס (<code>_bytes</code>, <code>_seconds</code>).</li>
<li>תכנון קיבולת ב-Mbps נשען על dashboard שמראה MB/s, ויוצא קטן פי 8 מהנדרש.</li>
<li>תהליך Java מקבל <code>-Xmx4g</code> (כלומר GiB) בתוך קונטיינר שמוגבל ל-<code>4G</code> (כלומר GB). ל-heap לבדו מותר להיות גדול ב-7% מהקונטיינר. ב-Kubernetes זו אותה מלכודת עם <code>M</code>, עם <code>Mi</code> ועם <code>m</code>.</li>
<li>מישהו כותב <code>timeout: 30</code> ומתכוון לשניות, והספרייה קוראת 30 ms.</li>
<li>NASA איבדה את ה-Mars Climate Orbiter ב-1999 כי צוות אחד עבד ב-pound-force seconds וצוות אחר ב-newton-seconds.</li></ul>
<blockquote>💡 מהשטח: הכנס את היחידה לשם, כמו <code>timeout_ms</code>, <code>size_bytes</code>, <code>bandwidth_mbps</code>. זו מניעת הבאגים הכי זולה שיש.</blockquote>
<p>נחזור לישיבה. אתה מכפיל 40 TB ב-8, מחלק ב-1 Gbps ומקבל 3.7 ימים עוד לפני ה-overhead, אז התשובה הכנה היא "לא בסוף השבוע הזה, אבל יש שתי דרכים אחרות". אם תיקח מהשיעור הרגל אחד, שיהיה זה: בדוק את האות (b או B), המר, ורק אז חשב. כדי לקבל תחושה גם לצד הזמן של המספרים האלה, המשך ל<a href="#/lesson/latency-numbers">מספרי latency</a>, וכדי להשתמש ב-bits של כתובת, קרא על <a href="#/lesson/net-ip-cidr">IP ו-CIDR</a>.</p>`
      }
    }
  ],
  diagram: `  1 byte = 8 bits = 2 nibbles = 2 hex digits
  [1 1 0 0 | 0 0 0 0]  = 0xC0 = 192

  decimal (disks, network)      binary (RAM, OS tools)
  1 KB = 1,000 B                1 KiB = 1,024 B
  1 GB = 10^9 B                 1 GiB = 2^30 B = 1,073,741,824 B
  1 TB disk ---------------->   931 GiB in df -h

  1 Gbps / 8 = 125 MB/s line rate  ->  ~117 MB/s TCP goodput  ->  ~110 MB/s real copy
  1 TB x 8 / 1 Gbps = 8,000 s = 2.2 h`,
  handsOn: [
    { cmd: "df -h / ; df -H /", what: { en: "Same disk in GiB (-h) and GB (-H); notice the ~7% gap.", he: "אותו דיסק ב-GiB (-h) וב-GB (-H); שים לב לפער של בערך 7%." } },
    { cmd: "echo -n \"שלום\" | wc -c ; echo -n \"hello\" | wc -c", what: { en: "Count bytes, not characters: 8 for the Hebrew word, 5 for the English one.", he: "לספור bytes ולא תווים: 8 למילה בעברית, 5 לאנגלית." } },
    { cmd: "printf '%d %x %o\\n' 255 255 255 ; stat -c '%a %A' /usr/bin/ls", what: { en: "255 in decimal/hex/octal, then a real file's octal mode next to its rwx string.", he: "255 בעשרוני, hex ואוקטלי, ואז ה-mode האוקטלי של קובץ אמיתי לצד מחרוזת ה-rwx." } },
    { cmd: "iperf3 -c <server> -t 10    # vs: iperf3 -c <server> -f M", what: { en: "Measure real throughput: default output is Mbits/sec; -f M prints MBytes/sec.", he: "למדוד throughput אמיתי: ברירת המחדל מדפיסה Mbits/sec; -f M מדפיס MBytes/sec." } },
    { cmd: "date -u -d @2147483647", what: { en: "See the exact Y2038 moment: the largest signed 32-bit Unix timestamp.", he: "לראות את רגע ה-Y2038 המדויק: ה-Unix timestamp הגדול ביותר ב-int32 עם סימן." } }
  ],
  mnemonic: {
    en: "\"Little b flows, big B stays\" — bits for the wire, Bytes for the disk; divide by 8 to cross over. And: 1 Gbps ≈ 1 TB in 2¼ hours.",
    he: "\"b קטנה זורמת, B גדולה נשארת\" — bits לקו, Bytes לדיסק; מחלקים ב-8 כדי לעבור ביניהם. ובנוסף: 1 Gbps ≈ 1 TB ב-2¼ שעות."
  },
  pitfalls: [
    { en: "Comparing a network speed in Mbps to a disk or dashboard number in MB/s without dividing by 8. A '100 Mbps' line can never download faster than 12.5 MB/s.", he: "להשוות מהירות רשת ב-Mbps למספר של דיסק או dashboard ב-MB/s בלי לחלק ב-8. קו של '100 Mbps' לא יוריד אף פעם יותר מהר מ-12.5 MB/s." },
    { en: "Using int32 for primary keys, counters or epoch timestamps. 2,147,483,647 sounds huge until a busy table or a millisecond counter eats it in weeks.", he: "להשתמש ב-int32 ל-primary keys, מונים או epoch timestamps. 2,147,483,647 נשמע ענק עד שטבלה עמוסה או מונה של מילי-שניות אוכלים אותו בתוך שבועות." },
    { en: "Assuming one character = one byte. Hebrew is 2 bytes per letter in UTF-8, emoji 4 — byte-limited columns, headers and SMS truncate in the middle of a character.", he: "להניח שתו אחד = byte אחד. עברית היא 2 bytes לאות ב-UTF-8, אימוג'י 4 — עמודות, headers ו-SMS שמוגבלים ב-bytes נחתכים באמצע תו." },
    { en: "Promising a migration window without transfer-time math. Bytes × 8 ÷ bps, then add 25% for reality.", he: "להבטיח חלון מיגרציה בלי חשבון זמן העברה. bytes × 8 ÷ bps, ואז להוסיף 25% בשביל המציאות." }
  ],
  interview: [
    {
      q: { en: "You need to move 50 TB from on-prem to S3 over a 1 Gbps link. How long, and what would you do?", he: "צריך להעביר 50 TB מ-on-prem ל-S3 על לינק של 1 Gbps. כמה זמן זה ייקח ומה היית עושה?" },
      a: { en: "50 × 10^12 × 8 ÷ 10^9 = 400,000 s ≈ 4.6 days at perfect line rate, realistically ~6 days, and it would saturate the link everything else uses. I'd move the bulk on physical disks (a courier appliance such as Azure Data Box, or AWS Data Transfer Terminal now that Snowball is closed to new customers; days, no link impact) and sync the delta online afterwards, or rate-limit the online copy to off-hours if the deadline allows.", he: "50 × 10^12 × 8 ÷ 10^9 = 400,000 שניות ≈ 4.6 ימים ב-line rate מושלם, במציאות בערך 6 ימים, וזה יחנוק את הלינק שכל השאר משתמשים בו. הייתי מעביר את רוב הדאטה על דיסקים פיזיים (מכשיר שמגיע עם שליח כמו Azure Data Box, או AWS Data Transfer Terminal, כי Snowball סגור ללקוחות חדשים; כמה ימים, בלי השפעה על הלינק) ומסנכרן את ה-delta ברשת אחר כך, או מגביל את קצב ההעתקה לשעות שקטות אם הדדליין מאפשר." }
    },
    {
      q: { en: "A customer says their new 2 TB disk 'only has 1.8 TB'. Explain.", he: "לקוח אומר שהדיסק החדש שלו של 2 TB 'יש בו רק 1.8 TB'. תסביר." },
      a: { en: "The vendor sells 2 × 10^12 bytes; the OS reports in binary units, 2 × 10^12 ÷ 2^40 = 1.82 TiB (often labeled 'TB' in the UI). Same bytes, different prefix. Filesystem metadata and reserved blocks take a bit more.", he: "היצרן מוכר 2 × 10^12 bytes; מערכת ההפעלה מדווחת ביחידות בינאריות: 2 × 10^12 ÷ 2^40 = 1.82 TiB (שלרוב מוצג בממשק כ-TB). אותם bytes, קידומת אחרת. ה-metadata של ה-filesystem ובלוקים שמורים לוקחים עוד קצת." }
    },
    {
      q: { en: "Why does an IPv4 address fit in a uint32, and why does that matter?", he: "למה כתובת IPv4 נכנסת ב-uint32, ולמה זה חשוב?" },
      a: { en: "It's 4 octets × 8 bits = 32 bits. Storing it as an integer makes range checks and CIDR matching simple integer/bitmask math (ip & mask == network), and explains the 4.29 billion address limit that drove NAT and IPv6.", he: "זה 4 octets × 8 bits = 32 bits. לשמור את זה כמספר שלם הופך בדיקות טווח ו-CIDR matching לחשבון פשוט של מספרים ו-bitmask (ip & mask == network), ומסביר את המגבלה של 4.29 מיליארד כתובות שהולידה את NAT ו-IPv6." }
    }
  ],
  quiz: [
    {
      q: { en: "Your OS shows a brand-new '1 TB' drive as about 931 G. Why?", he: "מערכת ההפעלה מציגה כונן חדש של '1 TB' כבערך 931 G. למה?" },
      options: [
        { en: "The drive is defective and has bad sectors", he: "הכונן פגום ויש בו bad sectors" },
        { en: "The vendor counts 10^12 bytes; the OS counts GiB (2^30 bytes): 10^12 ÷ 2^30 ≈ 931", he: "היצרן סופר 10^12 bytes; מערכת ההפעלה סופרת GiB (2^30 bytes): 10^12 ÷ 2^30 ≈ 931" },
        { en: "The filesystem compresses 7% of the disk", he: "ה-filesystem דוחס 7% מהדיסק" },
        { en: "1 TB means 1 terabit", he: "1 TB זה טרה-bit אחד" }
      ],
      answer: 1,
      explain: { en: "Same bytes, different ruler. The decimal/binary gap is 2.4% at K, 7.4% at G, 10% at T.", he: "אותם bytes, סרגל אחר. הפער בין עשרוני לבינארי הוא 2.4% ב-K, 7.4% ב-G ו-10% ב-T." }
    },
    {
      q: { en: "What is the fastest file copy you can expect over a dedicated 1 Gbps link?", he: "מה ההעתקה הכי מהירה שאפשר לצפות לה על לינק ייעודי של 1 Gbps?" },
      options: [
        { en: "~1 GB/s", he: "~1 GB/s" },
        { en: "~1,000 MB/s minus 10%", he: "~1,000 MB/s פחות 10%" },
        { en: "~110–117 MB/s (125 MB/s line rate minus protocol overhead)", he: "~110–117 MB/s (125 MB/s line rate פחות overhead של פרוטוקולים)" },
        { en: "~12.5 MB/s", he: "~12.5 MB/s" }
      ],
      answer: 2,
      explain: { en: "1 Gbps ÷ 8 = 125 MB/s. Ethernet/IP/TCP headers take ~6% at MTU 1500, so ~117 MB/s goodput, ~110 in practice. 12.5 MB/s is a 100 Mbps link.", he: "1 Gbps ÷ 8 = 125 MB/s. ה-headers של Ethernet/IP/TCP לוקחים בערך 6% ב-MTU של 1500, אז ~117 MB/s של goodput, ובפועל ~110. 12.5 MB/s זה לינק של 100 Mbps." }
    },
    {
      q: { en: "Roughly how long does copying 10 TB over 1 Gbps take at perfect line rate?", he: "בערך כמה זמן לוקח להעתיק 10 TB על 1 Gbps ב-line rate מושלם?" },
      options: [
        { en: "~22 minutes", he: "~22 דקות" },
        { en: "~2.2 hours", he: "~2.2 שעות" },
        { en: "~22 hours", he: "~22 שעות" },
        { en: "~9 days", he: "~9 ימים" }
      ],
      answer: 2,
      explain: { en: "10^13 B × 8 = 8 × 10^13 bits ÷ 10^9 = 80,000 s ≈ 22.2 h — and longer in reality. 9 days would be 100 TB.", he: "10^13 B × 8 = 8 × 10^13 bits ÷ 10^9 = 80,000 שניות ≈ 22.2 שעות — ובמציאות יותר. 9 ימים זה בשביל 100 TB." }
    },
    {
      q: { en: "How many bytes is the Hebrew word \"שלום\" in UTF-8?", he: "כמה bytes תופסת המילה \"שלום\" ב-UTF-8?" },
      options: [
        { en: "4", he: "4" },
        { en: "8", he: "8" },
        { en: "12", he: "12" },
        { en: "16", he: "16" }
      ],
      answer: 1,
      explain: { en: "Hebrew letters are in U+0590–U+05FF, which UTF-8 encodes in 2 bytes each: 4 letters × 2 = 8 bytes. Only ASCII is 1 byte per char.", he: "אותיות עבריות נמצאות בטווח U+0590–U+05FF, ש-UTF-8 מקודד ב-2 bytes כל אחת: 4 אותיות × 2 = 8 bytes. רק ASCII הוא byte אחד לתו." }
    }
  ],
  playground: "cidr",
  related: ["pr-bitwise", "pr-encoding-serialization", "net-ip-cidr", "latency-numbers", "storage-io"]
});

/* ============================== TCP vs UDP (and QUIC) ============================== */
INFRA.lessons.push({
  id: "net-tcp-vs-udp",
  track: "networking",
  order: 50,
  icon: "📮",
  level: 2,
  minutes: 12,
  title: { en: "TCP vs UDP (and QUIC): choosing the transport", he: "TCP מול UDP (ו-QUIC): לבחור את שכבת ה-transport" },
  tldr: {
    en: "TCP gives you a reliable, ordered, flow- and congestion-controlled byte stream at the cost of a handshake and head-of-line blocking; UDP gives you an 8-byte header and nothing else — so loss, ordering and overload become your problem, and they fail silently.",
    he: "TCP נותן לך stream של bytes אמין, מסודר ועם flow ו-congestion control, במחיר של handshake ו-head-of-line blocking; UDP נותן לך header של 8 bytes ותו לא — אז איבוד, סדר ועומס הופכים לבעיה שלך, והם נכשלים בשקט."
  },
  intro: {
    en: `<p>A team moves its metrics to a new monitoring host. Every application sends small messages over UDP, nobody sees an error, and the graphs look normal. A week later someone compares them with the load balancer logs and finds that the graphs count fewer requests than really arrived. Nothing crashed and nothing was logged. The missing data was simply thrown away.</p>
<p>TCP and UDP are the two main <strong>transport protocols</strong>: the layer that carries data between a program on one machine and a program on another. TCP would have slowed down or reported an error in this story. UDP is allowed to stay silent. By the end of this lesson you will know what each one promises, what the promises cost, when UDP is still the right choice, and how to find packets that disappeared without a trace.</p>`,
    he: `<p>צוות מעביר את המטריקות שלו ל-host חדש של ניטור. כל אפליקציה שולחת הודעות קטנות ב-UDP, אף אחד לא רואה שגיאה, והגרפים נראים רגיל. שבוע אחרי זה מישהו משווה אותם ללוגים של ה-load balancer ומגלה שהגרפים סופרים פחות בקשות ממה שהגיע באמת. שום דבר לא קרס ושום דבר לא נרשם בלוג. המידע החסר פשוט נזרק.</p>
<p>TCP ו-UDP הם שני <strong>פרוטוקולי ה-transport</strong> המרכזיים: השכבה שמעבירה מידע מתוכנה במכונה אחת לתוכנה במכונה אחרת. בסיפור הזה TCP היה מאט או מדווח על שגיאה. ל-UDP מותר לשתוק. בסוף השיעור תדע מה כל אחד מהם מבטיח, כמה ההבטחות עולות, מתי UDP הוא עדיין הבחירה הנכונה, ואיך מוצאים packets שנעלמו בלי להשאיר עקבות.</p>`
  },
  analogy: {
    en: "TCP is a phone call: you dial, the other side says hello, you talk in order, and if a sentence gets garbled they say 'sorry, say that again' — everything pauses until it's repeated. UDP is throwing postcards into a mailbox: no setup, each card stands alone, some arrive out of order, some never arrive, and nobody tells you. QUIC is a courier company that uses postcards as its trucks but adds tracking numbers, receipts and separate lanes per package — so one lost card doesn't hold up the others.",
    he: "TCP זה שיחת טלפון: אתה מחייג, הצד השני עונה, מדברים לפי הסדר, ואם משפט נשמע מקוטע הוא אומר 'סליחה, תחזור על זה' — והכל עוצר עד שחוזרים. UDP זה לזרוק גלויות לתיבת דואר: בלי הכנה, כל גלויה עומדת בפני עצמה, חלק מגיעות לא לפי הסדר, חלק לא מגיעות בכלל, ואף אחד לא מודיע לך. QUIC זו חברת שליחויות שמשתמשת בגלויות בתור משאיות, אבל מוסיפה מספרי מעקב, אישורי מסירה ונתיב נפרד לכל חבילה — כך שגלויה אחת שאבדה לא עוצרת את השאר."
  },
  sections: [
    {
      h: { en: "Two contracts, written in the headers", he: "שני חוזים, והם כתובים ב-headers" },
      body: {
        en: `<p>Both protocols cut data into packets and put a small <strong>header</strong> in front of each one, with the details needed for delivery. The header tells you what the protocol can promise, because every promise needs a field. Compare how many fields each one has:</p>
<pre>UDP header (8 bytes, fixed)
 0               16              31
+---------------+---------------+
|  src port     |  dst port     |
+---------------+---------------+
|  length       |  checksum     |
+---------------+---------------+

TCP header (20 bytes minimum, up to 60 with options)
+---------------+---------------+
|  src port     |  dst port     |
+-------------------------------+
|        sequence number        |   ordering + reliability
+-------------------------------+
|     acknowledgment number     |   "I got everything up to N"
+----+------+---+---------------+
|offs| rsvd |flg|  window size  |   SYN/ACK/FIN/RST + flow control
+----+------+---+---------------+
|  checksum     |  urgent ptr   |
+-------------------------------+
|  options (MSS, SACK, window scale, timestamps)  |
+-------------------------------------------------+</pre>
<p>UDP has only four fields: two <strong>ports</strong> (the numbers that say which program sends and which receives), a length and a checksum. TCP has the same ports and adds sequence numbers, to put data back in order, acknowledgments (ACKs), to know what arrived, and a window, to know how much the receiver can take. The table turns those fields into behavior:</p>
<table>
<tr><th></th><th>TCP</th><th>UDP</th></tr>
<tr><td>Header</td><td>20–60 B (typically 32 with timestamps)</td><td>8 B</td></tr>
<tr><td>Setup</td><td>3-way handshake (1 RTT before data; +1 for TLS 1.3)</td><td>none — first packet carries data</td></tr>
<tr><td>Unit</td><td>byte stream (no message boundaries)</td><td>datagram (each send = one message)</td></tr>
<tr><td>Reliability / order</td><td>yes — ACKs, retransmits, sequence numbers</td><td>no — may drop, duplicate, reorder</td></tr>
<tr><td>Flow control</td><td>yes — receiver window</td><td>no — sender can flood the receiver</td></tr>
<tr><td>Congestion control</td><td>yes — CUBIC/BBR back off on loss</td><td>no — the app must be polite itself</td></tr>
<tr><td>State in kernel</td><td>per connection (ESTABLISHED, TIME_WAIT...)</td><td>none (but firewalls/NAT invent some)</td></tr>
<tr><td>Broadcast / multicast</td><td>no</td><td>yes</td></tr>
</table>
<p>Two rows deserve a second look. <strong>Flow control</strong> protects the receiver from a fast sender. <strong>Congestion control</strong> protects the network between them. UDP has neither.</p>
<p>The "Unit" row surprises many programmers. TCP delivers a stream of bytes with no marks between messages, so three calls to <code>send()</code> can arrive as one <code>recv()</code> or as five. Your program must mark where each message ends, for example with a length in front or a newline. This is called framing. A UDP <strong>datagram</strong>, a single self-contained message, arrives whole or not at all.</p>
<p>TCP clearly gives more. So why not use it for everything?</p>`,
        he: `<p>שני הפרוטוקולים מחלקים את המידע ל-packets ושמים לפני כל אחד <strong>header</strong> קטן, עם הפרטים שצריך בשביל המסירה. ה-header מגלה מה הפרוטוקול יכול להבטיח, כי כל הבטחה צריכה שדה. השווה כמה שדות יש לכל אחד:</p>
<pre>UDP header (8 bytes, fixed)
 0               16              31
+---------------+---------------+
|  src port     |  dst port     |
+---------------+---------------+
|  length       |  checksum     |
+---------------+---------------+

TCP header (20 bytes minimum, up to 60 with options)
+---------------+---------------+
|  src port     |  dst port     |
+-------------------------------+
|        sequence number        |   ordering + reliability
+-------------------------------+
|     acknowledgment number     |   "I got everything up to N"
+----+------+---+---------------+
|offs| rsvd |flg|  window size  |   SYN/ACK/FIN/RST + flow control
+----+------+---+---------------+
|  checksum     |  urgent ptr   |
+-------------------------------+
|  options (MSS, SACK, window scale, timestamps)  |
+-------------------------------------------------+</pre>
<p>ל-UDP יש רק ארבעה שדות: שני <strong>ports</strong> (המספרים שאומרים איזו תוכנה שולחת ואיזו מקבלת), אורך ו-checksum. ל-TCP יש אותם ports, והוא מוסיף מספרים סידוריים כדי להחזיר את המידע לסדר הנכון, אישורים (ACKs) כדי לדעת מה הגיע, ו-window כדי לדעת כמה המקבל מסוגל לקלוט. הטבלה מתרגמת את השדות להתנהגות:</p>
<table>
<tr><th></th><th>TCP</th><th>UDP</th></tr>
<tr><td>Header</td><td>20–60 B (בדרך כלל 32 עם timestamps)</td><td>8 B</td></tr>
<tr><td>הקמה</td><td>3-way handshake (RTT אחד לפני דאטה; עוד אחד ל-TLS 1.3)</td><td>אין — ה-packet הראשון כבר נושא דאטה</td></tr>
<tr><td>יחידה</td><td>stream של bytes (בלי גבולות בין הודעות)</td><td>datagram (כל send = הודעה אחת)</td></tr>
<tr><td>אמינות וסדר</td><td>כן — ACKs, retransmits, sequence numbers</td><td>לא — יכול ליפול, להשתכפל, להתבלגן</td></tr>
<tr><td>Flow control</td><td>כן — ה-window של המקבל</td><td>לא — השולח יכול להציף את המקבל</td></tr>
<tr><td>Congestion control</td><td>כן — CUBIC/BBR מאטים כשיש איבוד</td><td>לא — האפליקציה צריכה להתנהג יפה בעצמה</td></tr>
<tr><td>State ב-kernel</td><td>לכל חיבור (ESTABLISHED, TIME_WAIT...)</td><td>אין (אבל firewalls ו-NAT ממציאים כזה)</td></tr>
<tr><td>Broadcast / multicast</td><td>לא</td><td>כן</td></tr>
</table>
<p>שתי שורות שוות מבט נוסף. <strong>Flow control</strong> מגן על המקבל משולח מהיר מדי. <strong>Congestion control</strong> מגן על הרשת שביניהם. ל-UDP אין אף אחד מהם.</p>
<p>שורת ה"יחידה" מפתיעה הרבה מתכנתים. TCP מוסר stream של bytes בלי סימון בין ההודעות, ולכן שלוש קריאות ל-<code>send()</code> יכולות להגיע כ-<code>recv()</code> אחד או כחמישה. התוכנה שלך צריכה לסמן איפה כל הודעה נגמרת, למשל עם אורך בהתחלה או ירידת שורה. לזה קוראים framing. ב-UDP כל <strong>datagram</strong>, הודעה אחת שעומדת בפני עצמה, מגיע שלם או לא מגיע בכלל.</p>
<p>ברור ש-TCP נותן יותר. אז למה לא להשתמש בו לכל דבר?</p>`
      }
    },
    {
      h: { en: "What TCP's promises cost: handshakes and waiting in line", he: "כמה עולות ההבטחות של TCP: handshakes ועמידה בתור" },
      body: {
        en: `<p>Because reliability is paid for in waiting. The first cost comes from order. The receiver hands bytes to the application <strong>strictly in sequence</strong>. Suppose segment 5 of 10 is lost (a segment is TCP's name for one packet's worth of data). Segments 6–10 arrive, but they sit in the kernel until 5 is sent again. That takes at least one more round trip (RTT), or a full timeout, 200 ms minimum on Linux, if the sender doesn't notice the loss quickly. Data that waits behind a missing piece is called <strong>head-of-line (HOL) blocking</strong>.</p>
<p>For a file download this doesn't matter, because you need every byte anyway. It hurts when one connection carries <em>independent</em> things. HTTP/2 can run 100 streams over one TCP connection, so a single lost packet stalls all 100 (see <a href="#/lesson/pr-http-versions">HTTP versions</a>). A voice call is worse: a piece of audio that arrives 300 ms late is useless, but TCP insists on delivering it before anything newer.</p>
<p>The second cost is setup. Before any data flows, TCP does a three-step handshake, and secure traffic adds a TLS 1.3 handshake on top. Together that is <strong>2 RTTs</strong> before the first byte of the request. From Tel Aviv to us-east-1, with an RTT of ~130 ms, you wait ~260 ms for nothing. Connection pooling and keep-alive exist to pay this once and reuse the connection.</p>
<p>In return you also get congestion control. When packets drop, TCP lowers its rate: Reno cuts it by half, CUBIC by about 30%, and BBR recalculates it from its own measurements. This keeps the internet from collapsing under load. A UDP application that sends at a fixed rate doesn't back off, and can starve every TCP connection on the same link. The internals are in <a href="#/lesson/net-tcp-deep">TCP in depth</a>.</p>
<p>So TCP is a good default, except where waiting is worse than losing. Which applications are those?</p>`,
        he: `<p>כי על אמינות משלמים בהמתנה. המחיר הראשון מגיע מהסדר. המקבל מעביר bytes לאפליקציה <strong>אך ורק לפי הסדר</strong>. נניח ש-segment מספר 5 מתוך 10 אבד (segment הוא השם של TCP למנת מידע של packet אחד). ה-segments שאחריו, 6 עד 10, מגיעים, אבל מחכים ב-kernel עד ש-5 יישלח שוב. זה לוקח לפחות עוד סיבוב אחד הלוך וחזור (RTT), או timeout שלם, מינימום 200 ms בלינוקס, אם השולח לא מזהה את האיבוד מהר. מידע שמחכה מאחורי חתיכה חסרה נקרא <strong>head-of-line (HOL) blocking</strong>.</p>
<p>בהורדת קובץ זה לא משנה, כי אתה צריך כל byte בכל מקרה. זה כואב כשחיבור אחד נושא דברים <em>בלתי תלויים</em>. HTTP/2 יכול להריץ 100 streams על חיבור TCP אחד, ולכן packet אחד שאבד עוצר את כל ה-100 (ראה <a href="#/lesson/pr-http-versions">גרסאות HTTP</a>). בשיחה קולית זה גרוע יותר: קטע אודיו שמגיע באיחור של 300 ms כבר לא שווה כלום, אבל TCP מתעקש למסור אותו לפני כל דבר חדש יותר.</p>
<p>המחיר השני הוא ההקמה. לפני שעובר מידע כלשהו, TCP עושה handshake בשלושה צעדים, ותעבורה מאובטחת מוסיפה מעליו handshake של TLS 1.3. ביחד אלה <strong>שני RTTs</strong> לפני ה-byte הראשון של הבקשה. מתל אביב ל-us-east-1, עם RTT של ~130 ms, אתה מחכה ~260 ms לכלום. Connection pooling ו-keep-alive קיימים כדי לשלם את זה פעם אחת ולהשתמש בחיבור שוב.</p>
<p>בתמורה אתה מקבל גם congestion control. כש-packets אובדים, TCP מוריד את הקצב: Reno חותך אותו בחצי, CUBIC בערך ב-30%, ו-BBR מחשב אותו מחדש לפי המדידות שלו. זה מה ששומר על האינטרנט מקריסה תחת עומס. אפליקציית UDP ששולחת בקצב קבוע לא מאטה, ויכולה להרעיב כל חיבור TCP על אותו לינק. המנגנון הפנימי מוסבר בשיעור <a href="#/lesson/net-tcp-deep">TCP לעומק</a>.</p>
<p>אז TCP הוא ברירת מחדל טובה, חוץ ממקומות שבהם לחכות גרוע יותר מלאבד. אילו אפליקציות אלה?</p>`
      }
    },
    {
      h: { en: "When UDP wins, and how QUIC builds reliability on top of it", he: "מתי UDP מנצח, ואיך QUIC בונה מעליו אמינות" },
      body: {
        en: `<p>Look for a pattern in the right column: in each case the data is tiny, or stale data is worthless, or the application handles reliability itself.</p>
<table>
<tr><th>Use case</th><th>Port</th><th>Why UDP</th></tr>
<tr><td>DNS</td><td>53</td><td>one question, one answer; a handshake would triple the cost. Falls back to TCP for big answers.</td></tr>
<tr><td>VoIP / video (RTP, WebRTC)</td><td>dynamic</td><td>late = useless; the codec hides a lost frame better than waiting for it</td></tr>
<tr><td>Online games</td><td>various</td><td>only the newest position matters</td></tr>
<tr><td>Metrics (StatsD), syslog</td><td>8125, 514</td><td>fire-and-forget; the app must never block on telemetry</td></tr>
<tr><td>NTP, DHCP, SNMP</td><td>123, 67/68, 161</td><td>tiny request/response, or broadcast</td></tr>
<tr><td>VPNs: WireGuard, IPsec NAT-T, OpenVPN</td><td>51820, 4500, 1194</td><td>tunneling TCP inside TCP causes "TCP meltdown"</td></tr>
<tr><td>QUIC / HTTP/3</td><td>443</td><td>a new reliable transport, built in user space</td></tr>
</table>
<p>("TCP meltdown", in the VPN row, is what happens when a tunnel and the traffic inside it both retransmit the same loss and slow each other down.)</p>
<p>The last row is different, because <strong>QUIC</strong> (RFC 9000) <em>is</em> reliable. Its designers liked TCP's ideas, but TCP lives inside every operating system kernel and every network device on the way, so changing it takes years. They built a new transport in user space, as part of the application, and used UDP only as the carrier. Here is what they rebuilt:</p>
<ul><li><strong>Reliability</strong>: every packet gets a number that is never reused, so there is no doubt which copy was acknowledged.</li>
<li><strong>Independent streams</strong>: a loss on stream 3 stalls only stream 3. Head-of-line blocking at the transport level is gone.</li>
<li><strong>Built-in TLS 1.3</strong>: the transport and encryption handshakes run together in <strong>1 RTT</strong>, or 0-RTT when resuming. Most of the header is encrypted too, so network devices can't start depending on it.</li>
<li><strong>Connection IDs</strong>: the connection survives when your phone moves from Wi-Fi to 4G and gets a new IP.</li>
<li><strong>Congestion control</strong> that is upgraded with the application, not with the kernel.</li></ul>
<p>So "TCP or UDP" really means "use the kernel's reliability, or build your own". QUIC built its own with great care. A home-grown "reliable UDP" usually ends up as a worse TCP.</p>
<blockquote>💡 Real world: some corporate firewalls block UDP 443. Browsers then silently fall back to HTTP/2 over TCP, so treat HTTP/3 as an optimization, never as a requirement.</blockquote>
<p>Firewalls are only one of the surprises. Let's see what happens to UDP in production, including our missing metrics.</p>`,
        he: `<p>חפש דפוס בעמודה האחרונה: בכל מקרה המידע קטנטן, או שמידע ישן לא שווה כלום, או שהאפליקציה דואגת לאמינות בעצמה.</p>
<table>
<tr><th>שימוש</th><th>Port</th><th>למה UDP</th></tr>
<tr><td>DNS</td><td>53</td><td>שאלה אחת, תשובה אחת; handshake היה משלש את העלות. עובר ל-TCP לתשובות גדולות.</td></tr>
<tr><td>VoIP / וידאו (RTP, WebRTC)</td><td>דינמי</td><td>מאוחר = חסר ערך; ה-codec מסתיר frame שאבד יותר טוב מאשר לחכות לו</td></tr>
<tr><td>משחקים אונליין</td><td>שונים</td><td>רק המיקום האחרון חשוב</td></tr>
<tr><td>מטריקות (StatsD), syslog</td><td>8125, 514</td><td>fire-and-forget; האפליקציה אסור שתיחסם בגלל telemetry</td></tr>
<tr><td>NTP, DHCP, SNMP</td><td>123, 67/68, 161</td><td>בקשה ותשובה קטנטנות, או broadcast</td></tr>
<tr><td>VPNs: WireGuard, IPsec NAT-T, OpenVPN</td><td>51820, 4500, 1194</td><td>TCP בתוך TCP גורם ל-"TCP meltdown"</td></tr>
<tr><td>QUIC / HTTP/3</td><td>443</td><td>transport אמין חדש, שנבנה ב-user space</td></tr>
</table>
<p>(ה-"TCP meltdown" משורת ה-VPN קורה כשה-tunnel והתעבורה שבתוכו משדרים שוב את אותו איבוד ומאטים זה את זה.)</p>
<p>השורה האחרונה שונה, כי <strong>QUIC</strong> (לפי RFC 9000) <em>כן</em> אמין. המתכננים שלו אהבו את הרעיונות של TCP, אבל TCP חי בתוך כל kernel ובתוך כל ציוד רשת בדרך, ולכן לוקח שנים לשנות אותו. הם בנו transport חדש ב-user space, כחלק מהאפליקציה, והשתמשו ב-UDP רק כמוביל. זה מה שהם בנו מחדש:</p>
<ul><li><strong>אמינות</strong>: כל packet מקבל מספר שלא חוזר על עצמו אף פעם, ולכן אין ספק איזה עותק אושר.</li>
<li><strong>Streams בלתי תלויים</strong>: איבוד ב-stream מספר 3 עוצר רק אותו. אין יותר head-of-line blocking ברמת ה-transport.</li>
<li><strong>TLS 1.3 מובנה</strong>: ה-handshake של ה-transport ושל ההצפנה רצים יחד ב-<code>1 RTT</code>, או ב-<code>0-RTT</code> כשמחדשים חיבור. גם רוב ה-header מוצפן, כך שציוד רשת לא יכול להתחיל להסתמך עליו.</li>
<li><strong>Connection IDs</strong>: החיבור שורד כשהטלפון עובר מ-Wi-Fi ל-4G ומקבל IP חדש.</li>
<li><strong>Congestion control</strong> שמתעדכן יחד עם האפליקציה ולא עם ה-kernel.</li></ul>
<p>כלומר השאלה "TCP או UDP" היא בעצם "להשתמש באמינות של ה-kernel או לבנות אחת משלך". ב-QUIC בנו אותה בזהירות רבה. "UDP אמין" תוצרת בית נגמר בדרך כלל כ-TCP גרוע יותר.</p>
<blockquote>💡 מהשטח: חלק מה-firewalls הארגוניים חוסמים UDP 443. הדפדפנים עוברים אז בשקט ל-HTTP/2 מעל TCP, ולכן HTTP/3 צריך להיות אופטימיזציה ואף פעם לא דרישה.</blockquote>
<p>ה-firewalls הם רק אחת ההפתעות. בוא נראה מה קורה ל-UDP בפרודקשן, כולל המטריקות שנעלמו לנו.</p>`
      }
    },
    {
      h: { en: "UDP in production: forgotten sessions and silent drops", he: "UDP בפרודקשן: sessions שנשכחו ו-drops שקטים" },
      body: {
        en: `<p>The first surprise is on the way. <strong>NAT</strong> devices, which let many private machines share one public address, and firewalls both remember who is talking to whom. With TCP they see a connection open and close. UDP has no such signals, so they guess: an entry is created on the first outbound packet and removed after a quiet period.</p>
<p>Linux tracks this in conntrack, with two defaults: <code>nf_conntrack_udp_timeout = 30</code> seconds for one-way traffic and <code>nf_conntrack_udp_timeout_stream = 120</code> seconds once replies were seen. Home routers often use 30–60 s. A UDP session that stays quiet longer loses its entry, and packets from outside are dropped. This is why WireGuard offers <code>PersistentKeepalive = 25</code>, and why voice calls (VoIP/SIP) send a keepalive every ~20–30 s. A famous Kubernetes bug, "DNS lookups randomly take 5 seconds", came from the same table: two parallel UDP queries, A and AAAA, raced for one entry (see <a href="#/lesson/net-nat-conntrack">NAT and conntrack</a>).</p>
<p>The second surprise is at the destination, and it is the one that ate our metrics. Arriving datagrams wait in the socket's <strong>receive buffer</strong> until the application calls <code>recv()</code>. If they arrive faster than the application reads, the buffer fills and the kernel drops the rest. Neither side gets an error. The only trace is a counter. The first command shows how big the buffer is, and the second one shows the drops:</p>
<pre>$ sysctl net.core.rmem_default net.core.rmem_max
net.core.rmem_default = 212992      # ~208 KiB
net.core.rmem_max = 212992          # apps can't ask for more than this

$ netstat -su        # or: nstat -az | grep -i udp
Udp:
    98123456 packets received
    1203 packets to unknown port received
    4417209 packet receive errors
    51234567 packets sent
    4417209 receive buffer errors      &lt;-- drops: buffer was full
    0 send buffer errors</pre>
<p>More than four million messages were thrown away here, and the only place that says so is the line "receive buffer errors". The default buffer, ~208 KiB, is smaller than it sounds, because each datagram also takes kernel overhead, from hundreds of bytes to a few KiB. So it holds only a few hundred small packets. At 50,000 packets/s that is <strong>a few milliseconds</strong> of slack. One garbage-collection pause in the reader, and thousands of packets vanish.</p>
<p>To find which socket is dropping, ask <code>ss</code> about its memory. Here is port 8125, the usual StatsD port for metrics:</p>
<pre>$ ss -uamn 'sport = :8125'
State  Recv-Q  Send-Q  Local Address:Port  Peer Address:Port
UNCONN 213760  0             0.0.0.0:8125       0.0.0.0:*
	 skmem:(r213760,rb212992,t0,tb212992,f0,w0,o0,bl0,d88231)
#  r = bytes queued now (full!), rb = buffer size, d = packets dropped on this socket</pre>
<p>The queue (r) is as large as the buffer (rb), and d counts 88,231 drops on this socket alone. The fix has three layers. Give it more room: raise the ceiling with <code>sysctl -w net.core.rmem_max=26214400</code> (25 MiB) <em>and</em> make the application ask for it with <code>SO_RCVBUF</code>, which most agents expose as a setting. Read faster, with several reader threads sharing the port through <code>SO_REUSEPORT</code>. And send less, by summing on the client side, or by moving important telemetry to a protocol over TCP, such as OTLP over gRPC.</p>
<blockquote>⚠️ Production tip: alert on the <em>rate</em> of <code>UdpRcvbufErrors</code> (node_exporter: <code>node_netstat_Udp_RcvbufErrors</code>) on every host that receives UDP. It's the only signal you get.</blockquote>
<p>Here the packets were lost because there were too many of them. They can also be lost because each one is too big.</p>`,
        he: `<p>ההפתעה הראשונה מחכה בדרך. מכשירי <strong>NAT</strong>, שמאפשרים להרבה מכונות פרטיות לחלוק כתובת ציבורית אחת, וגם firewalls, זוכרים מי מדבר עם מי. ב-TCP הם רואים חיבור שנפתח ונסגר. ב-UDP אין סימנים כאלה, אז הם מנחשים: רשומה נוצרת עם ה-packet היוצא הראשון ונמחקת אחרי תקופת שקט.</p>
<p>בלינוקס המעקב הזה נקרא conntrack, ויש לו שתי ברירות מחדל: <code>nf_conntrack_udp_timeout = 30</code> שניות לתעבורה חד-כיוונית, ו-<code>nf_conntrack_udp_timeout_stream = 120</code> שניות אחרי שנראו תשובות. בראוטרים ביתיים זה לרוב 30 עד 60 שניות. Session של UDP ששותק יותר מזה מאבד את הרשומה, ו-packets מבחוץ נזרקים. בגלל זה יש ב-WireGuard את ההגדרה <code>PersistentKeepalive = 25</code>, ושיחות קוליות (VoIP/SIP) שולחות keepalive כל 20 עד 30 שניות בערך. גם הבאג המפורסם ב-Kubernetes, "DNS לוקח לפעמים 5 שניות", הגיע מאותה טבלה: שתי שאילתות UDP מקבילות, אחת מסוג A ואחת מסוג AAAA, התחרו על אותה רשומה (ראה <a href="#/lesson/net-nat-conntrack">NAT ו-conntrack</a>).</p>
<p>ההפתעה השנייה מחכה ביעד, והיא זו שאכלה לנו את המטריקות. Datagrams שמגיעים מחכים <strong>ב-receive buffer</strong> של ה-socket עד שהאפליקציה קוראת ל-<code>recv()</code>. אם הם מגיעים מהר יותר מקצב הקריאה, ה-buffer מתמלא וה-kernel זורק את השאר. אף צד לא מקבל שגיאה. העקבות היחידות הן מונה. הפקודה הראשונה מראה את גודל ה-buffer, והשנייה את ה-drops:</p>
<pre>$ sysctl net.core.rmem_default net.core.rmem_max
net.core.rmem_default = 212992      # ~208 KiB
net.core.rmem_max = 212992          # apps can't ask for more than this

$ netstat -su        # or: nstat -az | grep -i udp
Udp:
    98123456 packets received
    1203 packets to unknown port received
    4417209 packet receive errors
    51234567 packets sent
    4417209 receive buffer errors      &lt;-- drops: buffer was full
    0 send buffer errors</pre>
<p>יותר מארבעה מיליון הודעות נזרקו כאן, והמקום היחיד שמספר על זה הוא השורה "receive buffer errors". ה-buffer הדיפולטי, ~208 KiB, קטן ממה שנדמה, כי כל datagram תופס גם overhead של ה-kernel, ממאות bytes עד כמה KiB. לכן הוא מחזיק רק כמה מאות packets קטנים. בקצב של 50,000 packets בשנייה אלה <strong>כמה מילי-שניות</strong> של מרווח. מספיקה עצירה אחת של garbage collection אצל הקורא, ואלפי packets נעלמים.</p>
<p>כדי לגלות איזה socket זורק, שואלים את <code>ss</code> על הזיכרון שלו. הנה port 8125, ה-port הרגיל של StatsD למטריקות:</p>
<pre>$ ss -uamn 'sport = :8125'
State  Recv-Q  Send-Q  Local Address:Port  Peer Address:Port
UNCONN 213760  0             0.0.0.0:8125       0.0.0.0:*
	 skmem:(r213760,rb212992,t0,tb212992,f0,w0,o0,bl0,d88231)
#  r = bytes queued now (full!), rb = buffer size, d = packets dropped on this socket</pre>
<p>התור (r) גדול כמו ה-buffer עצמו (rb), ו-d סופר 88,231 drops על ה-socket הזה בלבד. לתיקון יש שלוש שכבות. קודם לתת יותר מקום: להרים את התקרה עם <code>sysctl -w net.core.rmem_max=26214400</code> (כלומר 25 MiB) <em>וגם</em> לגרום לאפליקציה לבקש אותה עם <code>SO_RCVBUF</code>, שברוב ה-agents הוא הגדרה. אחר כך לקרוא מהר יותר, עם כמה threads שחולקים את ה-port דרך <code>SO_REUSEPORT</code>. ולבסוף לשלוח פחות: לסכם בצד הלקוח, או להעביר telemetry חשוב לפרוטוקול מעל TCP, כמו OTLP על gRPC.</p>
<blockquote>⚠️ טיפ לפרודקשן: הגדר התראה על <em>הקצב</em> של <code>UdpRcvbufErrors</code> (ב-node_exporter: <code>node_netstat_Udp_RcvbufErrors</code>) בכל host שמקבל UDP. זה הסימן היחיד שתקבל.</blockquote>
<p>כאן ה-packets אבדו כי היו יותר מדי מהם. הם יכולים לאבוד גם כי כל אחד מהם גדול מדי.</p>`
      }
    },
    {
      h: { en: "Ports, and packets that are too big", he: "Ports, ו-packets גדולים מדי" },
      body: {
        en: `<p>First, a closer look at ports. A port is a 16-bit number (0–65535), and each protocol has its own set: TCP port 53 and UDP port 53 are <strong>different</strong> ports. A TCP connection is identified by five values together, the 5-tuple: protocol, source IP, source port, destination IP and destination port. When you open an outgoing connection, Linux picks the source port from the ephemeral (temporary) range, <code>net.ipv4.ip_local_port_range</code>, by default <code>32768 60999</code>.</p>
<p>This command lists who is listening on your machine. Compare the State column of the <code>udp</code> rows and the <code>tcp</code> rows:</p>
<pre>$ ss -tulpn
Netid State  Recv-Q Send-Q  Local Address:Port  Peer Address:Port Process
udp   UNCONN 0      0           127.0.0.53%lo:53         0.0.0.0:*     users:(("systemd-resolve",pid=612,fd=13))
udp   UNCONN 0      0             0.0.0.0:8125         0.0.0.0:*     users:(("statsd",pid=2210,fd=7))
tcp   LISTEN 0      4096          0.0.0.0:22           0.0.0.0:*     users:(("sshd",pid=901,fd=3))
tcp   LISTEN 0      511           0.0.0.0:443          0.0.0.0:*     users:(("nginx",pid=1450,fd=6))
# -t tcp, -u udp, -l listening, -p process, -n numeric. UDP shows UNCONN: there is no "LISTEN" without connections.</pre>
<p>TCP sockets are in LISTEN, waiting for connections. UDP sockets show UNCONN, because UDP has no connections to wait for.</p>
<p>Now the size. The <strong>MTU</strong> is the largest packet a link will carry: usually 1500 bytes on Ethernet, and 9001 inside an AWS VPC. The headers take part of it, so the room for your data is smaller. The table does the subtraction:</p>
<table>
<tr><th></th><th>IPv4</th><th>IPv6</th></tr>
<tr><td>UDP payload at MTU 1500</td><td>1500 − 20 (IP) − 8 (UDP) = <strong>1472</strong></td><td>1500 − 40 − 8 = 1452</td></tr>
<tr><td>TCP MSS at MTU 1500</td><td>1500 − 20 − 20 = <strong>1460</strong></td><td>1440</td></tr>
<tr><td>Max UDP datagram</td><td>65,535 − 20 − 8 = 65,507</td><td>65,527 (jumbograms aside)</td></tr>
</table>
<p>TCP takes care of this for you. Each side announces the largest segment it accepts (the MSS), and TCP cuts the stream to fit. UDP sends what you gave it. A datagram larger than the path allows gets <strong>IP-fragmented</strong>, split into pieces that are joined again at the destination, and that is fragile. Lose one piece and the whole datagram is gone. Many firewalls and cloud load balancers drop fragments. And only the first piece carries port numbers, so port-based rules can't match the rest.</p>
<p>DNS learned this the hard way. The recommendation since DNS Flag Day 2020 is to keep UDP answers within <strong>1232 bytes</strong>, and when an answer is cut (the <code>TC</code> bit is set), to ask again over TCP.</p>
<blockquote>⚠️ Production tip: tunnels shrink the MTU, because they add headers of their own: VXLAN takes 50 bytes, WireGuard 60–80, IPsec ~50–70. If small requests work over a VPN but large responses hang, suspect the MTU. <code>ping -M do -s 1472 host</code> sends a full 1500-byte packet that may not be fragmented. Lower the size until it passes, and you have found the real path MTU.</blockquote>
<p>You now know the ways a packet can disappear. How do you find out which one happened to you?</p>`,
        he: `<p>קודם מבט קרוב יותר על ports. Port הוא מספר של 16 bits (מ-0 עד 65535), ולכל פרוטוקול יש סט משלו: port 53 של TCP ו-port 53 של UDP הם ports <strong>שונים</strong>. חיבור TCP מזוהה לפי חמישה ערכים יחד, ה-5-tuple: פרוטוקול, IP מקור, port מקור, IP יעד ו-port יעד. כשאתה פותח חיבור יוצא, לינוקס בוחר את port המקור מהטווח הזמני (ephemeral), <code>net.ipv4.ip_local_port_range</code>, שברירת המחדל שלו היא <code>32768 60999</code>.</p>
<p>הפקודה הזאת מציגה מי מאזין אצלך במכונה. השווה את עמודת ה-State בין השורות של <code>udp</code> לשורות של <code>tcp</code>:</p>
<pre>$ ss -tulpn
Netid State  Recv-Q Send-Q  Local Address:Port  Peer Address:Port Process
udp   UNCONN 0      0           127.0.0.53%lo:53         0.0.0.0:*     users:(("systemd-resolve",pid=612,fd=13))
udp   UNCONN 0      0             0.0.0.0:8125         0.0.0.0:*     users:(("statsd",pid=2210,fd=7))
tcp   LISTEN 0      4096          0.0.0.0:22           0.0.0.0:*     users:(("sshd",pid=901,fd=3))
tcp   LISTEN 0      511           0.0.0.0:443          0.0.0.0:*     users:(("nginx",pid=1450,fd=6))
# -t tcp, -u udp, -l listening, -p process, -n numeric. UDP shows UNCONN: there is no "LISTEN" without connections.</pre>
<p>ה-sockets של TCP נמצאים ב-LISTEN ומחכים לחיבורים. ה-sockets של UDP מראים UNCONN, כי ב-UDP אין חיבורים לחכות להם.</p>
<p>עכשיו לגודל. <strong>MTU</strong> הוא ה-packet הגדול ביותר שלינק מוכן להעביר: בדרך כלל 1500 bytes ב-Ethernet, ו-9001 בתוך VPC של AWS. ה-headers תופסים חלק ממנו, ולכן נשאר פחות מקום למידע שלך. הטבלה עושה את החיסור:</p>
<table>
<tr><th></th><th>IPv4</th><th>IPv6</th></tr>
<tr><td>UDP payload ב-MTU 1500</td><td>1500 − 20 (IP) − 8 (UDP) = <strong>1472</strong></td><td>1500 − 40 − 8 = 1452</td></tr>
<tr><td>TCP MSS ב-MTU 1500</td><td>1500 − 20 − 20 = <strong>1460</strong></td><td>1440</td></tr>
<tr><td>Datagram מקסימלי של UDP</td><td>65,535 − 20 − 8 = 65,507</td><td>65,527 (בלי jumbograms)</td></tr>
</table>
<p>TCP דואג לזה בשבילך. כל צד מודיע מה ה-segment הכי גדול שהוא מקבל (ה-MSS), ו-TCP חותך את ה-stream בהתאם. UDP שולח את מה שנתת לו. Datagram שגדול מדי למסלול עובר <strong>IP fragmentation</strong>, כלומר מתפצל לחתיכות שמתחברות מחדש ביעד, וזה שביר. חתיכה אחת אבדה, וכל ה-datagram הלך. הרבה firewalls ו-load balancers בענן זורקים fragments. ורק החתיכה הראשונה נושאת מספרי port, ולכן חוקים לפי port לא תופסים את השאר.</p>
<p>ב-DNS למדו את זה בדרך הקשה. ההמלצה מאז DNS Flag Day 2020 היא לשמור על תשובות UDP של עד <strong>1232 bytes</strong>, וכשתשובה נחתכה (ה-bit <code>TC</code> דלוק), לשאול שוב מעל TCP.</p>
<blockquote>⚠️ טיפ לפרודקשן: tunnels מקטינים את ה-MTU, כי הם מוסיפים headers משלהם: VXLAN לוקח 50 bytes, ב-WireGuard זה 60 עד 80, וב-IPsec בערך 50 עד 70. אם מעל VPN בקשות קטנות עובדות ותשובות גדולות נתקעות, חשוד ב-MTU. הפקודה <code>ping -M do -s 1472 host</code> שולחת packet מלא של 1500 bytes שאסור לפצל. הקטן את הגודל עד שהוא עובר, ומצאת את ה-MTU האמיתי של המסלול.</blockquote>
<p>עכשיו אתה מכיר את הדרכים שבהן packet נעלם. איך מגלים איזו מהן קרתה לך?</p>`
      }
    },
    {
      h: { en: "Finding the lost packet: nc, tcpdump, dig", he: "למצוא את ה-packet שאבד: nc, tcpdump, dig" },
      body: {
        en: `<p>TCP usually tells you what is wrong. "Connection refused" means the host answered with a reset (RST), because nothing listens there. A timeout means your first packet, the SYN, got no answer, often because a firewall dropped it. With UDP, silence looks the same whether the port is closed, filtered, or the application ignored you. The only hint is an ICMP "port unreachable" message, which comes when the host is reachable and nothing listens.</p>
<p>So with UDP you test each step yourself. The block below checks a TCP port, sends a UDP message by hand, watches DNS packets on the wire, and repeats a DNS query over TCP:</p>
<pre># TCP: is the port open?
$ nc -vz db.internal 5432
Connection to db.internal 5432 port [tcp/postgresql] succeeded!

# UDP: start a listener on one box, send from another
box-a$ nc -u -l 9999
box-b$ echo "hello" | nc -u -w1 box-a 9999      # appears on box-a if UDP gets through

# Watch DNS on the wire (both transports)
$ sudo tcpdump -ni any 'port 53'
10:02:11.120 IP 10.0.1.7.41544 &gt; 10.0.0.2.53: 5512+ A? api.shop.com. (30)
10:02:11.121 IP 10.0.0.2.53 &gt; 10.0.1.7.41544: 5512 1/0/0 A 10.0.3.15 (46)

# Force DNS over TCP to rule out UDP/fragment issues
$ dig +tcp api.shop.com
$ dig +bufsize=1232 example.com DNSKEY</pre>
<p>In the <code>tcpdump</code> output, the first line is a question and the second is its answer, one millisecond later. If you see the question and never the answer, the packet was lost on the way or at the other end. If <code>dig +tcp</code> works where plain <code>dig</code> hangs, suspect UDP filtering or fragments.</p>
<p>When a UDP receiver "loses data", check in the order the packet travels:</p>
<ol><li>Does it reach the machine? Look with <code>tcpdump</code>.</li>
<li>Does the kernel drop it? Look for receive buffer errors in <code>netstat -su</code> and for drops in <code>ss -uam</code>.</li>
<li>Is the conntrack table full? <code>dmesg | grep conntrack</code> would show "table full, dropping packet".</li></ol>
<p>Only then blame the application.</p>
<blockquote>💡 Real world: <code>tcpdump</code> sees the packet before the socket buffer, so "it's in tcpdump but the app never got it" is the fingerprint of receive-buffer drops.</blockquote>
<p>That is how the monitoring team would solve its mystery. The packets show up in <code>tcpdump</code>, the counter in <code>netstat -su</code> climbs, and the answer is a bigger buffer and a faster reader. Remember the rule behind it: TCP makes loss visible as delay, UDP leaves loss for you to measure. For the full TCP picture continue to <a href="#/lesson/net-tcp-deep">TCP in depth</a>, and for a method that works on any connection problem, <a href="#/lesson/net-troubleshooting">network troubleshooting</a>.</p>`,
        he: `<p>TCP בדרך כלל אומר לך מה לא בסדר. "Connection refused" אומר שה-host ענה עם reset (RST), כי אף אחד לא מאזין שם. Timeout אומר שה-packet הראשון שלך, ה-SYN, לא קיבל תשובה, הרבה פעמים כי firewall זרק אותו. ב-UDP שתיקה נראית אותו דבר בין אם ה-port סגור, מסונן, או שהאפליקציה התעלמה ממך. הרמז היחיד הוא הודעת ICMP "port unreachable", שמגיעה כשה-host זמין ואף אחד לא מאזין.</p>
<p>לכן ב-UDP בודקים כל שלב בעצמנו. הבלוק הבא בודק port של TCP, שולח הודעת UDP ידנית, צופה ב-packets של DNS על הקו, וחוזר על שאילתת DNS מעל TCP:</p>
<pre># TCP: is the port open?
$ nc -vz db.internal 5432
Connection to db.internal 5432 port [tcp/postgresql] succeeded!

# UDP: start a listener on one box, send from another
box-a$ nc -u -l 9999
box-b$ echo "hello" | nc -u -w1 box-a 9999      # appears on box-a if UDP gets through

# Watch DNS on the wire (both transports)
$ sudo tcpdump -ni any 'port 53'
10:02:11.120 IP 10.0.1.7.41544 &gt; 10.0.0.2.53: 5512+ A? api.shop.com. (30)
10:02:11.121 IP 10.0.0.2.53 &gt; 10.0.1.7.41544: 5512 1/0/0 A 10.0.3.15 (46)

# Force DNS over TCP to rule out UDP/fragment issues
$ dig +tcp api.shop.com
$ dig +bufsize=1232 example.com DNSKEY</pre>
<p>בפלט של <code>tcpdump</code> השורה הראשונה היא שאלה והשנייה היא התשובה שלה, מילי-שנייה אחת אחרי. אם אתה רואה את השאלה ואף פעם לא את התשובה, ה-packet אבד בדרך או בצד השני. אם <code>dig +tcp</code> עובד במקום ש-<code>dig</code> רגיל נתקע, חשוד בסינון של UDP או ב-fragments.</p>
<p>כשמקבל UDP "מאבד מידע", בודקים לפי הסדר שבו ה-packet נוסע:</p>
<ol><li>האם הוא מגיע למכונה? בודקים עם <code>tcpdump</code>.</li>
<li>האם ה-kernel זורק אותו? מחפשים receive buffer errors בפלט של <code>netstat -su</code> ו-drops בפלט של <code>ss -uam</code>.</li>
<li>האם טבלת ה-conntrack מלאה? הפקודה <code>dmesg | grep conntrack</code> תראה אז "table full, dropping packet".</li></ol>
<p>רק אחרי זה מאשימים את האפליקציה.</p>
<blockquote>💡 מהשטח: <code>tcpdump</code> רואה את ה-packet לפני ה-buffer של ה-socket, ולכן "זה מופיע ב-tcpdump אבל האפליקציה אף פעם לא קיבלה" זו טביעת האצבע של drops ב-receive buffer.</blockquote>
<p>ככה צוות הניטור היה פותר את התעלומה שלו. ה-packets מופיעים ב-<code>tcpdump</code>, המונה ב-<code>netstat -su</code> עולה, והתשובה היא buffer גדול יותר וקורא מהיר יותר. זכור את הכלל שמאחורי זה: TCP הופך איבוד לעיכוב שרואים, ו-UDP משאיר לך למדוד את האיבוד. לתמונה המלאה של TCP המשך ל<a href="#/lesson/net-tcp-deep">שיעור TCP לעומק</a>, ולשיטה שעובדת על כל בעיית חיבור המשך ל<a href="#/lesson/net-troubleshooting">פתרון תקלות רשת</a>.</p>`
      }
    }
  ],
  diagram: `  TCP: SYN -> SYN/ACK -> ACK -> data, ACK, data, ACK ...   (stream, in order, retransmits)
        seg1 seg2 [seg3 LOST] seg4 seg5  -> app gets 1,2 ... waits ... 3,4,5   (HOL blocking)

  UDP: dgram1 dgram2 [dgram3 LOST] dgram4  -> app gets 1,2,4   (nobody notices)

  QUIC over UDP:  stream A: a1 a2 [a3 lost] a4  -> A waits for a3
                  stream B: b1 b2 b3            -> B delivered immediately

  UDP receive path:  NIC -> kernel -> socket rcvbuf (~208 KiB) -> app recv()
                                       full? -> DROP (+1 RcvbufErrors)`,
  handsOn: [
    { cmd: "ss -tulpn", what: { en: "List every listening TCP port and bound UDP socket with its process.", he: "להציג כל port של TCP שמאזין וכל socket של UDP עם התהליך שלו." } },
    { cmd: "netstat -su | grep -iE 'receive|buffer'   # or: nstat -az UdpRcvbufErrors", what: { en: "Check for silent UDP drops: receive buffer errors climbing = socket buffer overflow.", he: "לבדוק drops שקטים ב-UDP: אם receive buffer errors עולה, ה-socket buffer מתפוצץ." } },
    { cmd: "nc -u -l 9999   # second terminal: echo hi | nc -u -w1 127.0.0.1 9999", what: { en: "Send and receive a raw UDP datagram; then stop the listener and send again — no error appears.", he: "לשלוח ולקבל datagram גולמי של UDP; אחר כך לעצור את המאזין ולשלוח שוב — שום שגיאה לא מופיעה." } },
    { cmd: "sudo tcpdump -ni any udp port 53 & dig example.com; dig +tcp example.com", what: { en: "See DNS over UDP, then force the same query over TCP and compare the handshake.", he: "לראות DNS מעל UDP, ואז להכריח את אותה שאילתה מעל TCP ולהשוות את ה-handshake." } },
    { cmd: "ping -M do -s 1472 -c 3 8.8.8.8", what: { en: "Probe path MTU: 1472 + 28 header bytes = 1500. Lower -s until it passes over a VPN.", he: "לבדוק את ה-MTU של המסלול: 1472 ועוד 28 bytes של headers = 1500. מעל VPN תקטין את הגודל עד שזה עובר." } }
  ],
  mnemonic: {
    en: "\"TCP calls, UDP mails, QUIC tracks.\" And: 20 vs 8, 1460 vs 1472.",
    he: "\"TCP מתקשר, UDP שולח גלויה, QUIC עוקב אחרי המשלוח.\" ובנוסף: 20 מול 8, 1460 מול 1472."
  },
  pitfalls: [
    { en: "Assuming UDP delivery because nothing errored. sendto() succeeding only means the packet left your buffer; drops at the receiver are visible only in its netstat -su counters.", he: "להניח ש-UDP הגיע כי לא הייתה שגיאה. sendto() שהצליח אומר רק שה-packet יצא מה-buffer שלך; drops אצל המקבל נראים רק במונים של netstat -su שלו." },
    { en: "Opening only UDP 53 for DNS. Large answers (DNSSEC, many records) set the TC bit and retry over TCP 53 — allow both.", he: "לפתוח רק UDP 53 ל-DNS. תשובות גדולות (DNSSEC, הרבה רשומות) מדליקות את ה-bit של TC ומנסות שוב ב-TCP 53 — תפתח את שניהם." },
    { en: "Raising SO_RCVBUF in the app without raising net.core.rmem_max. The kernel silently caps the request at rmem_max (and reports double the value), so nothing changes.", he: "להגדיל SO_RCVBUF באפליקציה בלי להגדיל את net.core.rmem_max. ה-kernel חותך את הבקשה בשקט ל-rmem_max (ומדווח על פי 2 מהערך), אז כלום לא משתנה." },
    { en: "Building your own reliability on UDP for normal request/response traffic. You will re-implement retransmits, ordering and congestion control worse than TCP or QUIC.", he: "לבנות אמינות משלך מעל UDP לתעבורת request/response רגילה. אתה תממש מחדש retransmits, סדר ו-congestion control יותר גרוע מ-TCP או QUIC." }
  ],
  interview: [
    {
      q: { en: "Why does DNS use UDP, and when does it switch to TCP?", he: "למה DNS משתמש ב-UDP, ומתי הוא עובר ל-TCP?" },
      a: { en: "A query is one small request and one small response; UDP avoids a 1-RTT handshake and per-connection server state, which matters for resolvers handling huge query rates. It switches to TCP when the response doesn't fit (server sets the TC bit), for zone transfers (AXFR/IXFR), and for DNS-over-TLS. Keep EDNS buffers around 1232 bytes to avoid fragmentation.", he: "שאילתה היא בקשה קטנה אחת ותשובה קטנה אחת; UDP חוסך handshake של RTT ו-state לכל חיבור בשרת, וזה קריטי ל-resolvers שמטפלים בכמויות ענק של שאילתות. הוא עובר ל-TCP כשהתשובה לא נכנסת (השרת מדליק את ה-bit של TC), ב-zone transfers (AXFR/IXFR) וב-DNS-over-TLS. כדאי להחזיק EDNS buffer סביב 1232 bytes כדי להימנע מ-fragmentation." }
    },
    {
      q: { en: "Your StatsD dashboards show request counts 20% lower than the load balancer logs. What do you check?", he: "ה-dashboards של StatsD מראים 20% פחות בקשות מהלוגים של ה-load balancer. מה אתה בודק?" },
      a: { en: "UDP drops on the receiver: netstat -su receive buffer errors and ss -uam drop counters on the StatsD host, and the agent's CPU (single-threaded readers saturate). Fix by raising rmem_max and the agent's SO_RCVBUF, adding readers with SO_REUSEPORT, aggregating client-side, or moving to a TCP-based protocol. Also check conntrack table-full messages on any NAT in between.", he: "drops של UDP אצל המקבל: receive buffer errors ב-netstat -su ומוני drops ב-ss -uam על ה-host של StatsD, וגם ה-CPU של ה-agent (קוראים עם thread בודד נחנקים). מתקנים ע\"י הגדלת rmem_max וה-SO_RCVBUF של ה-agent, הוספת קוראים עם SO_REUSEPORT, aggregation בצד הלקוח, או מעבר לפרוטוקול מבוסס TCP. וגם לבדוק הודעות table full של conntrack בכל NAT שבדרך." }
    },
    {
      q: { en: "HTTP/2 already multiplexes streams. Why did HTTP/3 move to UDP?", he: "HTTP/2 כבר מריץ streams במקביל. למה HTTP/3 עבר ל-UDP?" },
      a: { en: "HTTP/2 multiplexes at the application layer but rides one TCP byte stream, so one lost packet blocks every stream (transport HOL blocking). QUIC over UDP gives each stream independent loss recovery, merges the transport and TLS 1.3 handshakes into 1 RTT, supports connection migration via connection IDs, and lives in user space so it can evolve without kernel and middlebox upgrades.", he: "HTTP/2 עושה multiplexing בשכבת האפליקציה אבל רוכב על stream אחד של TCP, אז packet אחד שאבד חוסם את כל ה-streams (HOL blocking ברמת ה-transport). QUIC מעל UDP נותן לכל stream שחזור איבוד עצמאי, מאחד את ה-handshake של ה-transport ושל TLS 1.3 ל-RTT אחד, תומך ב-connection migration דרך connection IDs, וחי ב-user space אז הוא יכול להתפתח בלי לחכות לשדרוג של kernels ו-middleboxes." }
    }
  ],
  quiz: [
    {
      q: { en: "What are the minimum header sizes of TCP and UDP?", he: "מה גודל ה-header המינימלי של TCP ושל UDP?" },
      options: [
        { en: "TCP 8 bytes, UDP 20 bytes", he: "TCP 8 bytes, UDP 20 bytes" },
        { en: "TCP 20 bytes, UDP 8 bytes", he: "TCP 20 bytes, UDP 8 bytes" },
        { en: "Both 20 bytes", he: "שניהם 20 bytes" },
        { en: "TCP 40 bytes, UDP 0 bytes", he: "TCP 40 bytes, UDP 0 bytes" }
      ],
      answer: 1,
      explain: { en: "UDP has 4 fields of 2 bytes (ports, length, checksum). TCP needs sequence/ack numbers, flags and window: 20 bytes, up to 60 with options.", he: "ל-UDP יש 4 שדות של 2 bytes (ports, אורך, checksum). TCP צריך sequence ו-ack numbers, flags ו-window: 20 bytes, ועד 60 עם options." }
    },
    {
      q: { en: "On a UDP receiver, netstat -su shows 'receive buffer errors' climbing fast. What's happening?", he: "על מקבל UDP, netstat -su מראה ש-receive buffer errors עולה מהר. מה קורה?" },
      options: [
        { en: "Packets have bad checksums from a faulty NIC", he: "ל-packets יש checksum שגוי בגלל NIC תקול" },
        { en: "The sender is blocked by a firewall", he: "השולח חסום ע\"י firewall" },
        { en: "The socket's receive buffer is full because the app reads slower than packets arrive, so the kernel drops them", he: "ה-receive buffer של ה-socket מלא כי האפליקציה קוראת לאט יותר מקצב ההגעה, אז ה-kernel זורק packets" },
        { en: "UDP retransmissions are failing", he: "ה-retransmissions של UDP נכשלים" }
      ],
      answer: 2,
      explain: { en: "UDP has no flow control or retransmission. When rcvbuf is full the kernel drops and counts it here. Fix: bigger rmem_max + SO_RCVBUF, faster/multiple readers, less traffic.", he: "ל-UDP אין flow control ואין retransmission. כשה-rcvbuf מלא ה-kernel זורק וסופר את זה כאן. התיקון: rmem_max ו-SO_RCVBUF גדולים יותר, קוראים מהירים או מרובים, פחות תעבורה." }
    },
    {
      q: { en: "Largest UDP payload that fits in one IPv4 packet on a 1500-byte MTU without fragmentation?", he: "מה ה-payload הכי גדול של UDP שנכנס ב-packet אחד של IPv4 ב-MTU של 1500 בלי fragmentation?" },
      options: [
        { en: "1500 bytes", he: "1500 bytes" },
        { en: "1480 bytes", he: "1480 bytes" },
        { en: "1472 bytes", he: "1472 bytes" },
        { en: "1460 bytes", he: "1460 bytes" }
      ],
      answer: 2,
      explain: { en: "1500 − 20 (IPv4 header) − 8 (UDP header) = 1472. 1460 is the TCP MSS (20-byte TCP header instead of 8).", he: "1500 − 20 (header של IPv4) − 8 (header של UDP) = 1472. 1460 זה ה-MSS של TCP (header של 20 bytes במקום 8)." }
    },
    {
      q: { en: "Why does HTTP/3 avoid the head-of-line blocking HTTP/2 suffers from on lossy networks?", he: "למה HTTP/3 נמנע מה-head-of-line blocking ש-HTTP/2 סובל ממנו ברשתות עם איבוד?" },
      options: [
        { en: "It compresses headers better", he: "הוא דוחס headers יותר טוב" },
        { en: "QUIC recovers loss per stream over UDP, so a lost packet only stalls the stream it belongs to", he: "QUIC משחזר איבוד לכל stream בנפרד מעל UDP, אז packet שאבד עוצר רק את ה-stream שלו" },
        { en: "UDP never loses packets", he: "UDP אף פעם לא מאבד packets" },
        { en: "It opens one TCP connection per request", he: "הוא פותח חיבור TCP לכל בקשה" }
      ],
      answer: 1,
      explain: { en: "In TCP all streams share one ordered byte stream. QUIC tracks ordering per stream, so loss on one doesn't block the others.", he: "ב-TCP כל ה-streams חולקים stream מסודר אחד של bytes. QUIC עוקב אחרי הסדר בכל stream בנפרד, אז איבוד באחד לא חוסם את האחרים." }
    }
  ],
  playground: "firewall",
  related: ["net-osi-tcpip", "net-tcp-deep", "pr-http-versions", "net-nat-conntrack", "net-dns", "net-troubleshooting"]
});

/* ============================== MEMORY HIERARCHY & VIRTUAL MEMORY ============================== */
INFRA.lessons.push({
  id: "memory-hierarchy",
  track: "foundations",
  order: 31,
  icon: "🏔️",
  level: 2,
  minutes: 13,
  title: { en: "The Memory Hierarchy & Virtual Memory: caches, pages, TLBs and NUMA", he: "היררכיית הזיכרון ו-Virtual Memory: caches, pages, TLB ו-NUMA" },
  tldr: {
    en: "Memory is a pyramid — a few KiB of registers at 0.3 ns down to TBs of disk at milliseconds — and the CPU moves data in 64-byte cache lines and 4 KiB pages; code that respects locality runs 10-100× faster than code that doesn't, on the same hardware.",
    he: "הזיכרון הוא פירמידה — כמה KiB של registers ב-0.3 ns ועד TBs של דיסק במילי-שניות — וה-CPU מזיז דאטה ב-cache lines של 64 bytes וב-pages של 4 KiB; קוד שמכבד locality רץ מהר פי 10 עד 100 מקוד שלא, על אותה חומרה בדיוק."
  },
  intro: {
    en: `<p>Two functions add up the same million integers. Both do one million additions, and the textbook gives both the same grade, O(n). One finishes in under half a millisecond. The other needs about a hundred. The code of the slow one has no bug: its numbers are simply scattered around memory instead of lying next to each other.</p>
<p>The explanation is in the hardware. Between the CPU and the disk there is a chain of memories, each larger and slower than the one before, and a program is as fast as the level where its data happens to be. After this lesson you will know the few sizes and times that matter, and you will be able to tell whether a "busy" server is computing or just waiting for memory.</p>`,
    he: `<p>שתי פונקציות מסכמות את אותו מיליון מספרים. שתיהן עושות מיליון פעולות חיבור, ובספר הלימוד שתיהן מקבלות אותו ציון, <code>O(n)</code>. אחת מסיימת בפחות מחצי מילי-שנייה. השנייה צריכה בערך מאה. בקוד של האיטית אין שום באג: המספרים שלה פשוט מפוזרים בזיכרון במקום לשבת זה ליד זה.</p>
<p>ההסבר נמצא בחומרה. בין ה-CPU לדיסק יש שרשרת של זיכרונות, כל אחד גדול ואיטי מקודמו, ותוכנית מהירה כמו הרמה שבה המידע שלה נמצא במקרה. אחרי השיעור תכיר את הגדלים והזמנים המעטים שחשובים, ותדע להגיד אם שרת "עסוק" באמת מחשב או רק מחכה לזיכרון.</p>`
  },
  analogy: {
    en: "You're a chef. Registers are the ingredients in your hands. L1 is the cutting board, L2 the counter, L3 the shared fridge in the kitchen, RAM is the walk-in freezer down the corridor, SSD is the supplier across town, HDD is a farm in another country. You never fetch one carrot from the freezer — you bring the whole tray (a cache line), and you keep the tray near you because you'll probably need the next carrot too (locality). The page table is the kitchen map that says which shelf in the freezer is 'yours', and the TLB is the sticky note with the shelves you used most recently.",
    he: "אתה שף. ה-registers הם המצרכים שבידיים שלך. L1 זה קרש החיתוך, L2 השיש, L3 המקרר המשותף במטבח, ה-RAM זה חדר הקירור בסוף המסדרון, SSD זה הספק בצד השני של העיר, ו-HDD זו חווה בחו\"ל. אף פעם לא מביאים גזר אחד מחדר הקירור — מביאים את כל המגש (cache line), ומחזיקים אותו קרוב כי כנראה תצטרך גם את הגזר הבא (locality). ה-page table זו מפת המטבח שאומרת איזה מדף בחדר הקירור 'שלך', וה-TLB זה הפתק הצהוב עם המדפים שהשתמשת בהם לאחרונה."
  },
  sections: [
    {
      h: { en: "The pyramid: every level is bigger and slower", he: "הפירמידה: כל רמה גדולה יותר ואיטית יותר" },
      body: {
        en: `<p>Fast memory is expensive and has to sit close to the CPU, so there is little of it. That is why computers use several levels. At the top are the <strong>registers</strong>, a few values the CPU works on right now. Below them are the <strong>caches</strong>, L1, L2 and L3, small memories on the CPU chip that keep copies of recently used data. Then comes <strong>DRAM</strong>, the ordinary RAM you buy in GiB, and finally the disks.</p>
<p>Each level is roughly 10× bigger and 3–10× slower than the one above it. These are typical numbers for a modern server, per core unless the row says otherwise. A cycle is one tick of the CPU clock:</p>
<table>
<tr><th>Level</th><th>Size</th><th>Latency</th><th>Cycles @ 3.5 GHz</th></tr>
<tr><td>Registers</td><td>~16 general + 32 vector, a few KiB</td><td>~0.3 ns</td><td>1</td></tr>
<tr><td>L1d cache</td><td>32–48 KiB</td><td>~1 ns</td><td>4–5</td></tr>
<tr><td>L2 cache</td><td>1–2 MiB</td><td>~3–5 ns</td><td>~14</td></tr>
<tr><td>L3 cache (shared)</td><td>32–384 MiB per socket</td><td>~10–20 ns</td><td>40–70</td></tr>
<tr><td>DRAM</td><td>64 GiB – several TiB</td><td>~80–120 ns</td><td>~300–400</td></tr>
<tr><td>NVMe SSD</td><td>TBs</td><td>~20–100 µs</td><td>~100,000+</td></tr>
<tr><td>HDD</td><td>tens of TB</td><td>~5–10 ms</td><td>~25,000,000</td></tr>
</table>
<p>The row to remember is DRAM. When data is not in any cache (a <strong>cache miss</strong>), the CPU waits ~300 cycles. A modern core can finish 4 or more instructions per cycle, so one miss costs about <strong>1,000 instructions of lost work</strong>.</p>
<p>So "the CPU is at 100%" often means that it is 100% busy waiting for memory. To check, run <code>perf stat</code> and look at IPC, instructions per cycle: below 1 usually means waiting. For the same numbers on a human time scale, see <a href="#/lesson/latency-numbers">latency numbers</a>.</p>
<p>You can ask a Linux machine what its own pyramid looks like. In this output, look at how many separate pieces ("instances") each cache has:</p>
<pre>$ lscpu | grep -E 'Model name|^CPU\\(s\\)|L1d|L2|L3|NUMA node\\(s\\)'
CPU(s):                  64
Model name:              AMD EPYC 9354 32-Core Processor
L1d cache:               1 MiB (32 instances)      # 32 KiB per core
L2 cache:                32 MiB (32 instances)     # 1 MiB per core
L3 cache:                256 MiB (8 instances)     # 32 MiB per 4-core CCD
NUMA node(s):            1
$ getconf LEVEL1_DCACHE_LINESIZE
64</pre>
<p>L1 and L2 have 32 instances, one per core. L3 has only 8, so cores share it in groups of four.</p>
<blockquote>💡 Real world: those 8 L3 slices of 32 MiB sit on 8 separate small chips (chiplets). A thread on chiplet 0 that reads data cached on chiplet 5 pays almost as much as going to RAM. "L3 = 256 MiB" is true, but not equally close to everyone.</blockquote>
<p>So the goal is to have data already in the cache when you need it. Part of that is up to you, and it depends on how data travels between the levels.</p>`,
        he: `<p>זיכרון מהיר הוא יקר וחייב לשבת קרוב ל-CPU, ולכן יש ממנו מעט. בגלל זה מחשבים משתמשים בכמה רמות. למעלה נמצאים <strong>ה-registers</strong>, ערכים בודדים שה-CPU עובד עליהם ברגע זה. מתחתיהם <strong>ה-caches</strong>, כלומר L1, L2 וגם L3, זיכרונות קטנים על השבב של ה-CPU ששומרים עותקים של מידע שהשתמשו בו לאחרונה. אחריהם בא <strong>ה-DRAM</strong>, ה-RAM הרגיל שקונים ב-GiB, ובסוף הדיסקים.</p>
<p>כל רמה גדולה בערך פי 10 מזו שמעליה, ואיטית ממנה פי 3 עד 10. אלה מספרים טיפוסיים לשרת מודרני, לכל core אלא אם כתוב אחרת. Cycle הוא תקתוק אחד של שעון ה-CPU:</p>
<table>
<tr><th>רמה</th><th>גודל</th><th>Latency</th><th>Cycles ב-3.5 GHz</th></tr>
<tr><td>Registers</td><td>~16 כלליים ועוד 32 וקטוריים, כמה KiB</td><td>~0.3 ns</td><td>1</td></tr>
<tr><td>L1d cache</td><td>32–48 KiB</td><td>~1 ns</td><td>4–5</td></tr>
<tr><td>L2 cache</td><td>1–2 MiB</td><td>~3–5 ns</td><td>~14</td></tr>
<tr><td>L3 cache (משותף)</td><td>32–384 MiB לכל socket</td><td>~10–20 ns</td><td>40–70</td></tr>
<tr><td>DRAM</td><td>64 GiB עד כמה TiB</td><td>~80–120 ns</td><td>~300–400</td></tr>
<tr><td>NVMe SSD</td><td>TBs</td><td>~20–100 µs</td><td>~100,000+</td></tr>
<tr><td>HDD</td><td>עשרות TB</td><td>~5–10 ms</td><td>~25,000,000</td></tr>
</table>
<p>השורה שכדאי לזכור היא DRAM. כשהמידע לא נמצא באף cache (זה נקרא <strong>cache miss</strong>), ה-CPU מחכה בערך 300 cycles. Core מודרני יכול לסיים 4 פקודות ומעלה בכל cycle, ולכן miss אחד עולה בערך <strong>1,000 פקודות של עבודה שהלכה לאיבוד</strong>.</p>
<p>זה משנה את הדרך שבה קוראים גרף של ניטור. "ה-CPU ב-100%" אומר הרבה פעמים שהוא עסוק ב-100% בלחכות לזיכרון. כדי לבדוק, הרץ <code>perf stat</code> והסתכל על IPC, מספר הפקודות לכל cycle: ערך מתחת ל-1 אומר בדרך כלל המתנה. את אותם מספרים בקנה מידה אנושי תמצא בשיעור על <a href="#/lesson/latency-numbers">מספרי latency</a>.</p>
<p>אפשר לשאול מכונת לינוקס איך נראית הפירמידה שלה. בפלט הזה, הסתכל כמה חלקים נפרדים (instances) יש לכל cache:</p>
<pre>$ lscpu | grep -E 'Model name|^CPU\\(s\\)|L1d|L2|L3|NUMA node\\(s\\)'
CPU(s):                  64
Model name:              AMD EPYC 9354 32-Core Processor
L1d cache:               1 MiB (32 instances)      # 32 KiB per core
L2 cache:                32 MiB (32 instances)     # 1 MiB per core
L3 cache:                256 MiB (8 instances)     # 32 MiB per 4-core CCD
NUMA node(s):            1
$ getconf LEVEL1_DCACHE_LINESIZE
64</pre>
<p>ל-L1 ול-L2 יש 32 instances, אחד לכל core. ל-L3 יש רק 8, כלומר cores חולקים אותו בקבוצות של ארבעה.</p>
<blockquote>💡 מהשטח: אותן 8 פרוסות L3 של 32 MiB יושבות על 8 שבבים קטנים נפרדים (chiplets). Thread על chiplet 0 שקורא מידע שנמצא ב-cache של chiplet 5 משלם כמעט כמו גישה ל-RAM. "L3 = 256 MiB" זה נכון, אבל לא קרוב לכולם באותה מידה.</blockquote>
<p>המטרה היא אם כן שהמידע כבר יהיה ב-cache כשצריך אותו. חלק מזה תלוי בך, וזה קשור לדרך שבה מידע עובר בין הרמות.</p>`
      }
    },
    {
      h: { en: "Cache lines: why the scattered numbers were slow", he: "Cache lines: למה המספרים המפוזרים היו איטיים" },
      body: {
        en: `<p>The CPU never reads one byte from RAM. It reads a <strong>cache line</strong>, a block of 64 bytes (128 on Apple M-series). If you use the rest of the block, you got it for free. Programs that do so are said to have good <strong>locality</strong>, and there are two kinds:</p>
<ul><li><strong>Spatial</strong>: you will soon use the neighbors. Reading <code>int32</code> values in order uses all 16 values in each line. The CPU also has a <strong>prefetcher</strong>, which notices the pattern and fetches the next lines before you ask.</li>
<li><strong>Temporal</strong>: you will soon use the same data again, while it is still in L1 or L2.</li></ul>
<p>Now we can explain the two functions from the opening. One reads an array, where the numbers lie side by side. The other follows a linked list, where each element holds the address of the next one. The calculation:</p>
<pre>Array (4 MB contiguous):
  4 MB ÷ 64 B = 62,500 cache lines, streamed by the prefetcher
  at ~10–15 GB/s per core  -&gt;  ~0.3–0.4 ms

Linked list (1M nodes scattered across the heap):
  each node = a dependent pointer chase -&gt; a cache miss the prefetcher can't predict
  1,000,000 × ~100 ns  -&gt;  ~100 ms        (≈ 250× slower, same Big-O: O(n))</pre>
<p>The array pays for 62,500 lines that arrive in advance. The list may pay a full trip to RAM for every element, because the CPU can't know the next address until the current one arrives. Real benchmarks land between 10× and over 100×, depending on how scattered the elements are.</p>
<p>Big-O counts operations, but the hardware charges per cache miss. This is why <code>std::vector</code>, Go slices and Java's <code>ArrayList</code> beat linked lists even in many programs that insert in the middle. It is also why columnar databases (Parquet, ClickHouse) scan fast, and why database indexes use B-trees with wide nodes.</p>
<p>Lines can also hurt when several cores write. Say two threads update two <em>different</em> counters that happen to sit on the <em>same</em> line. Each write cancels the copy in the other core's cache (the rule is called MESI), so the line jumps between cores at ~50–100 ns a time. This is <strong>false sharing</strong>, and it can make two "independent" counters run 10× slower than a single thread. The fix is to give each one its own line:</p>
<pre>// Go — per-worker counters on one line: false sharing
type counters struct{ a, b uint64 }            // 16 bytes, same 64-byte line
// fix: pad each hot field to its own line
type padded struct{ v uint64; _ [56]byte }    // 64 bytes each
// Java: @jdk.internal.vm.annotation.Contended   C++: alignas(64)</pre>
<p>The padding wastes 56 bytes per counter and removes the fight.</p>
<p>So far we spoke of "addresses" as if they were places in RAM. They aren't, and translating them has its own cost.</p>`,
        he: `<p>ה-CPU אף פעם לא קורא byte אחד מה-RAM. הוא קורא <strong>cache line</strong>, בלוק של 64 bytes (או 128 ב-Apple M-series). אם אתה משתמש גם בשאר הבלוק, קיבלת אותו בחינם. על תוכנית כזאת אומרים שיש לה <strong>locality</strong> טובה, ויש שני סוגים:</p>
<ul><li><strong>במרחב (spatial)</strong>: בקרוב תשתמש בשכנים. קריאה של ערכי <code>int32</code> לפי הסדר מנצלת את כל 16 הערכים בכל line. ל-CPU יש גם <strong>prefetcher</strong>, שמזהה את הדפוס ומביא את ה-lines הבאים לפני שביקשת.</li>
<li><strong>בזמן (temporal)</strong>: בקרוב תשתמש שוב באותו מידע, בזמן שהוא עדיין ב-L1 או ב-L2.</li></ul>
<p>עכשיו אפשר להסביר את שתי הפונקציות מהפתיחה. אחת קוראת מערך, שבו המספרים יושבים זה ליד זה. השנייה הולכת לאורך רשימה מקושרת, שבה כל איבר מחזיק את הכתובת של הבא. החישוב:</p>
<pre>Array (4 MB contiguous):
  4 MB ÷ 64 B = 62,500 cache lines, streamed by the prefetcher
  at ~10–15 GB/s per core  -&gt;  ~0.3–0.4 ms

Linked list (1M nodes scattered across the heap):
  each node = a dependent pointer chase -&gt; a cache miss the prefetcher can't predict
  1,000,000 × ~100 ns  -&gt;  ~100 ms        (≈ 250× slower, same Big-O: O(n))</pre>
<p>המערך משלם על 62,500 lines שמגיעים מראש. הרשימה עלולה לשלם נסיעה מלאה ל-RAM על כל איבר, כי ה-CPU לא יכול לדעת את הכתובת הבאה עד שהנוכחית מגיעה. במדידות אמיתיות ההבדל הוא בין פי 10 ליותר מפי 100, תלוי כמה האיברים מפוזרים.</p>
<p>Big-O סופר פעולות, אבל החומרה גובה תשלום לפי cache miss. בגלל זה <code>std::vector</code>, וגם slices ב-Go ו-<code>ArrayList</code> ב-Java, מנצחים רשימות מקושרות אפילו בהרבה תוכניות שמכניסות איברים באמצע. בגלל זה גם מסדי נתונים עמודתיים (Parquet, ClickHouse) סורקים מהר, ואינדקסים במסדי נתונים בנויים כ-B-trees עם nodes רחבים.</p>
<p>ה-lines יכולים גם להזיק, כשכמה cores כותבים. נניח ששני threads מעדכנים שני מונים <em>שונים</em> שבמקרה יושבים על <em>אותו</em> line. כל כתיבה מבטלת את העותק ב-cache של ה-core השני (לפי פרוטוקול בשם MESI), וה-line קופץ בין ה-cores, בעלות של 50 עד 100 ns בכל פעם. זה נקרא <strong>false sharing</strong>, והוא יכול לגרום לשני מונים "בלתי תלויים" לרוץ לאט פי 10 מ-thread בודד. התיקון הוא לתת לכל אחד line משלו:</p>
<pre>// Go — per-worker counters on one line: false sharing
type counters struct{ a, b uint64 }            // 16 bytes, same 64-byte line
// fix: pad each hot field to its own line
type padded struct{ v uint64; _ [56]byte }    // 64 bytes each
// Java: @jdk.internal.vm.annotation.Contended   C++: alignas(64)</pre>
<p>הריפוד מבזבז 56 bytes לכל מונה ומבטל את המריבה.</p>
<p>עד עכשיו דיברנו על "כתובות" כאילו הן מקומות ב-RAM. הן לא, ולתרגום שלהן יש מחיר משלו.</p>`
      }
    },
    {
      h: { en: "Virtual memory: every address must be translated", he: "זיכרון וירטואלי: כל כתובת צריכה תרגום" },
      body: {
        en: `<p>Every address your program uses is <strong>virtual</strong>. The operating system gives each process the illusion of its own private memory, and a part of the CPU called the MMU translates each address to the real, physical one. It doesn't do this byte by byte, but in <strong>pages</strong> of 4 KiB on x86-64 (<code>getconf PAGESIZE</code> → 4096; some ARM distros use 16 or 64 KiB).</p>
<p>The translations are kept in RAM, in a <strong>page table</strong>. On x86-64 it is a tree with 4 levels for 48-bit addresses, or 5 levels for 57-bit addresses on the newest CPUs. Looking up an address there is a <strong>page walk</strong>: up to 4 memory reads, each waiting for the previous one, before the read you wanted.</p>
<p>That is too slow for every access, so the CPU keeps recent translations in a small cache of its own, the <strong>TLB</strong> (Translation Lookaside Buffer). It has ~64 entries at the first level and ~1,500–2,000 at the second. How much memory can those entries cover? Multiply them by the page size, and you get the <strong>TLB reach</strong>:</p>
<table>
<tr><th>Page size</th><th>Reach with 1,536 entries</th><th>Good for</th></tr>
<tr><td>4 KiB</td><td>1,536 × 4 KiB = <strong>6 MiB</strong></td><td>default, small processes</td></tr>
<tr><td>2 MiB (huge page)</td><td>1,536 × 2 MiB = <strong>3 GiB</strong></td><td>DB buffer pools, JVM heaps, DPDK</td></tr>
<tr><td>1 GiB (gigantic)</td><td>hundreds of GiB (fewer entries)</td><td>VM memory, giant in-memory datasets</td></tr>
</table>
<p>With 4 KiB pages the TLB covers 6 MiB. A process that touches 100 GiB at random misses it on nearly every access. Larger pages, called <strong>huge pages</strong>, let the same TLB cover far more and make the page table smaller. For databases and VMs that is often worth 5–20% of throughput.</p>
<p>Linux offers them in two ways, and this output shows both. <code>HugePages_*</code> are the ones reserved by hand, and <code>AnonHugePages</code> are the automatic ones:</p>
<pre>$ grep -i huge /proc/meminfo
AnonHugePages:   4194304 kB      # THP currently in use
HugePages_Total:    8192         # explicitly reserved 2 MiB pages (16 GiB)
HugePages_Free:     1024
Hugepagesize:       2048 kB
$ cat /sys/kernel/mm/transparent_hugepage/enabled
always [madvise] never</pre>
<p><strong>Explicit huge pages</strong> are reserved up front with <code>vm.nr_hugepages</code> and used by programs that ask for them, such as Oracle, PostgreSQL (<code>huge_pages=on</code>) and DPDK. With <strong>Transparent Huge Pages</strong> (THP) the kernel joins small pages into large ones by itself, which needs no change in the program.</p>
<p>The automatic way has a cost. A background thread, <code>khugepaged</code>, rearranges memory to make room, and that can cause latency spikes and inflate memory use. The advice depends on the program: Redis tells you to disable THP, and many database vendors recommend <code>madvise</code> (only for programs that ask) or <code>never</code>. MongoDB used to say the same, but since version 8.0 it recommends enabling THP. Check the documentation of your version.</p>
<p>What if the page table has no translation at all for an address?</p>`,
        he: `<p>כל כתובת שהתוכנית שלך משתמשת בה היא <strong>וירטואלית</strong>. מערכת ההפעלה נותנת לכל תהליך אשליה של זיכרון פרטי, וחלק ב-CPU שנקרא MMU מתרגם כל כתובת לכתובת האמיתית, הפיזית. התרגום לא נעשה לכל byte בנפרד אלא ביחידות של <strong>pages</strong>, בגודל 4 KiB ב-x86-64 (הפקודה <code>getconf PAGESIZE</code> מחזירה 4096; בחלק מההפצות ל-ARM הגודל הוא 16 או 64 KiB).</p>
<p>התרגומים נשמרים ב-RAM, בתוך <strong>page table</strong>. ב-x86-64 זה עץ של 4 רמות לכתובות של 48 bits, או 5 רמות לכתובות של 57 bits במעבדים החדשים ביותר. חיפוש כתובת בעץ נקרא <strong>page walk</strong>: עד 4 קריאות זיכרון, שכל אחת מחכה לקודמת, לפני הקריאה שבאמת רצית.</p>
<p>לעשות את זה בכל פעם היה נורא, ולכן ה-CPU שומר תרגומים אחרונים ב-cache קטן משלו, <strong>ה-TLB</strong> (ראשי תיבות של Translation Lookaside Buffer). יש בו בערך 64 רשומות ברמה הראשונה, ו-1,500 עד 2,000 בשנייה. כמה זיכרון הרשומות האלה מכסות? הכפל אותן בגודל ה-page ותקבל את <strong>ה-TLB reach</strong>:</p>
<table>
<tr><th>גודל page</th><th>Reach עם 1,536 רשומות</th><th>מתאים ל-</th></tr>
<tr><td>4 KiB</td><td>1,536 × 4 KiB = <strong>6 MiB</strong></td><td>ברירת מחדל, תהליכים קטנים</td></tr>
<tr><td>2 MiB (huge page)</td><td>1,536 × 2 MiB = <strong>3 GiB</strong></td><td>buffer pools של DB, heaps של JVM, DPDK</td></tr>
<tr><td>1 GiB (gigantic)</td><td>מאות GiB (פחות רשומות)</td><td>זיכרון של VMs, datasets ענקיים בזיכרון</td></tr>
</table>
<p>עם pages של 4 KiB ה-TLB מכסה 6 MiB. תהליך שנוגע באקראי ב-100 GiB מפספס אותו כמעט בכל גישה. Pages גדולים יותר, שנקראים <strong>huge pages</strong>, מאפשרים לאותו TLB לכסות הרבה יותר, וגם מקטינים את ה-page table. במסדי נתונים וב-VMs זה שווה לא פעם 5 עד 20 אחוז של throughput.</p>
<p>בלינוקס יש שתי דרכים לקבל אותם, והפלט הזה מראה את שתיהן. <code>HugePages_*</code> הם אלה ששמרו ידנית, ו-<code>AnonHugePages</code> הם האוטומטיים:</p>
<pre>$ grep -i huge /proc/meminfo
AnonHugePages:   4194304 kB      # THP currently in use
HugePages_Total:    8192         # explicitly reserved 2 MiB pages (16 GiB)
HugePages_Free:     1024
Hugepagesize:       2048 kB
$ cat /sys/kernel/mm/transparent_hugepage/enabled
always [madvise] never</pre>
<p><strong>Huge pages מפורשים</strong> נשמרים מראש עם <code>vm.nr_hugepages</code>, ומשתמשות בהם תוכנות שמבקשות אותם, כמו Oracle, כמו PostgreSQL (עם <code>huge_pages=on</code>) וכמו DPDK. <strong>ב-Transparent Huge Pages</strong> (בקיצור THP) ה-kernel מאחד בעצמו pages קטנים לגדולים, בלי שום שינוי בתוכנית.</p>
<p>לדרך האוטומטית יש מחיר. Thread ברקע בשם <code>khugepaged</code> מסדר מחדש את הזיכרון כדי לפנות מקום, וזה יכול לגרום לקפיצות latency ולנפח את השימוש בזיכרון. ההמלצה תלויה בתוכנה: Redis אומר לכבות THP, והרבה יצרני DB ממליצים על <code>madvise</code> (רק לתוכניות שמבקשות) או על <code>never</code>. גם MongoDB אמר ככה בעבר, אבל מגרסה 8.0 הוא ממליץ להפעיל THP. בדוק את התיעוד של הגרסה שלך.</p>
<p>ומה קורה אם ב-page table אין בכלל תרגום לכתובת?</p>`
      }
    },
    {
      h: { en: "Page faults: when the page isn't there", he: "Page faults: כשה-page לא נמצא שם" },
      body: {
        en: `<p>Then the CPU stops the program and calls the kernel. This is a <strong>page fault</strong>, and despite the name it is usually not an error. When a program asks for memory, the kernel only makes a promise, and it hands out each real page at the first touch. What matters is whether the data is already in RAM:</p>
<table>
<tr><th></th><th>Minor fault</th><th>Major fault</th></tr>
<tr><td>What</td><td>page is already in RAM (fresh zeroed page, page cache, shared lib) — just map it</td><td>data must be read from disk (swap or a file not in page cache)</td></tr>
<tr><td>Cost</td><td>~0.1–1 µs</td><td>~50–100 µs on NVMe, ~5–10 ms on HDD</td></tr>
<tr><td>Worry when</td><td>millions/s right after start (warm-up) — usually fine</td><td>steadily non-zero on a latency-sensitive service</td></tr>
</table>
<p>A <strong>minor</strong> fault costs less than a microsecond or so. A <strong>major</strong> fault waits for the disk, about a hundred times longer even on NVMe. You can count both, for one run of a command or for a process that is already running:</p>
<pre>$ /usr/bin/time -v ./build-index 2&gt;&amp;1 | grep -i 'page faults'
	Major (requiring I/O) page faults: 3812
	Minor (reclaiming a frame) page faults: 1048213
$ ps -o pid,min_flt,maj_flt,rss,cmd -p $(pgrep -d, java)
    PID  MINFL  MAJFL    RSS CMD
   4121 9.8e6    211 7340032 java -Xmx8g ...</pre>
<p>The build had about a million minor faults, which is normal for a program that fills memory, and 3,812 major ones, which are 3,812 waits for the disk. For a running service, take <code>ps</code> twice: what matters is whether MAJFL keeps growing.</p>
<p>Some programs use page faults on purpose. <strong>mmap</strong> maps a file into the address space, so that reading the memory <em>is</em> reading the file. The kernel brings pages in through faults and keeps them in the page cache, its store of recently used file data. The program saves the <code>read()</code> calls and an extra copy, and several processes can share the same pages.</p>
<p><strong>Elasticsearch and OpenSearch</strong> map their index files, which is why they need <code>vm.max_map_count=262144</code> at least: with the old Linux default of 65530 a production node refuses to start, and Elastic now recommends 1048576. <strong>Prometheus</strong>, LMDB and Kafka's index files work the same way, and so does every shared library (<code>.so</code>) you load.</p>
<blockquote>⚠️ Production tip: when the data an mmap-based database uses is larger than RAM, every cold read becomes a major fault inside an ordinary memory access. There is no slow-query log and no visible I/O call in the application, only mysterious latency. Watch <code>maj_flt</code>, and the <code>bi</code> column of <code>vmstat 1</code>.</blockquote>
<p>We treated RAM as one place with one speed. On big servers it isn't.</p>`,
        he: `<p>אז ה-CPU עוצר את התוכנית וקורא ל-kernel. זה <strong>page fault</strong>, ולמרות השם זו בדרך כלל לא שגיאה. כשתוכנית מבקשת זיכרון, ה-kernel רק מבטיח אותו, ונותן כל page אמיתי בנגיעה הראשונה. מה שחשוב הוא אם המידע כבר נמצא ב-RAM:</p>
<table>
<tr><th></th><th>Minor fault</th><th>Major fault</th></tr>
<tr><td>מה</td><td>ה-page כבר ב-RAM (page חדש מאופס, page cache, ספרייה משותפת) — רק צריך למפות</td><td>צריך לקרוא את הדאטה מהדיסק (swap או קובץ שלא ב-page cache)</td></tr>
<tr><td>עלות</td><td>~0.1–1 µs</td><td>~50–100 µs על NVMe, ~5–10 ms על HDD</td></tr>
<tr><td>מתי לדאוג</td><td>מיליונים בשנייה מיד אחרי עלייה (warm-up) — בדרך כלל בסדר</td><td>כשהם לא אפס באופן קבוע בשירות רגיש ל-latency</td></tr>
</table>
<p>Fault מסוג <strong>minor</strong> עולה בערך מיקרו-שנייה או פחות. Fault מסוג <strong>major</strong> מחכה לדיסק, בערך פי מאה יותר זמן אפילו ב-NVMe. אפשר לספור את שניהם, להרצה אחת של פקודה או לתהליך שכבר רץ:</p>
<pre>$ /usr/bin/time -v ./build-index 2&gt;&amp;1 | grep -i 'page faults'
	Major (requiring I/O) page faults: 3812
	Minor (reclaiming a frame) page faults: 1048213
$ ps -o pid,min_flt,maj_flt,rss,cmd -p $(pgrep -d, java)
    PID  MINFL  MAJFL    RSS CMD
   4121 9.8e6    211 7340032 java -Xmx8g ...</pre>
<p>ל-build היו בערך מיליון minor faults, וזה רגיל לתוכנית שממלאת זיכרון, ו-3,812 major faults, כלומר 3,812 המתנות לדיסק. בשירות שרץ, הפעל את <code>ps</code> פעמיים: מה שחשוב הוא אם MAJFL ממשיך לעלות.</p>
<p>יש תוכנות שמשתמשות ב-page faults בכוונה. <strong>mmap</strong> ממפה קובץ לתוך מרחב הכתובות, כך שלקרוא את הזיכרון <em>זה</em> לקרוא את הקובץ. ה-kernel מביא pages דרך faults ושומר אותם ב-page cache, המאגר שלו למידע מקבצים שהשתמשו בו לאחרונה. התוכנית חוסכת את קריאות ה-<code>read()</code> ועותק נוסף, וכמה תהליכים יכולים לחלוק את אותם pages.</p>
<p><strong>Elasticsearch ו-OpenSearch</strong> ממפים ככה את קבצי האינדקס שלהם, ולכן הם צריכים לפחות <code>vm.max_map_count=262144</code>: עם ברירת המחדל הוותיקה של לינוקס, 65530, ה-node בפרודקשן מסרב לעלות, והיום Elastic כבר ממליצה על 1048576. גם <strong>Prometheus</strong>, LMDB וקבצי האינדקס של Kafka עובדים ככה, וכך גם כל ספרייה משותפת (<code>.so</code>) שאתה טוען.</p>
<blockquote>⚠️ טיפ לפרודקשן: כשהמידע שדאטאבייס מבוסס mmap עובד איתו גדול מה-RAM, כל קריאה קרה הופכת ל-major fault בתוך גישה רגילה לזיכרון. אין slow-query log ואין קריאת I/O שרואים באפליקציה, רק latency מסתורי. עקוב אחרי <code>maj_flt</code> ואחרי העמודה <code>bi</code> של <code>vmstat 1</code>.</blockquote>
<p>התייחסנו ל-RAM כמקום אחד עם מהירות אחת. בשרתים גדולים גם זה לא נכון.</p>`
      }
    },
    {
      h: { en: "Near memory, far memory, and how much fits through the pipe", he: "זיכרון קרוב, זיכרון רחוק, וכמה עובר בצינור" },
      body: {
        en: `<p>A server with two CPU sockets has RAM attached to each one. Reading from your own socket's RAM is <strong>local</strong>. Reading from the other socket's is <strong>remote</strong>: ~1.5–2× the latency, over a link that everyone shares. This is <strong>NUMA</strong> (Non-Uniform Memory Access), and each socket with its memory is a node. In this output, compare the free memory of the two nodes:</p>
<pre>$ numactl -H
available: 2 nodes (0-1)
node 0 cpus: 0-31 64-95
node 0 size: 257652 MB
node 0 free: 12034 MB          &lt;-- node 0 almost full
node 1 cpus: 32-63 96-127
node 1 size: 258017 MB
node 1 free: 201877 MB
node distances:
node   0   1
  0:  10  21                   # remote ≈ 2.1× the "cost" of local
  1:  21  10
$ numastat -p $(pgrep -o postgres)     # per-node memory of a process</pre>
<p>Node 0 is almost full while node 1 is almost empty. New memory for a process on node 0 will spill over to node 1, and its latency rises although no code changed. The usual fix is to pin a latency-critical process and its memory to one node, with <code>numactl --cpunodebind=0 --membind=0</code>, or in Kubernetes with the Topology Manager policy <code>single-numa-node</code>. For a big shared cache do the opposite and spread it evenly with <code>--interleave=all</code>.</p>
<p>Distance is only one limit. The other is <strong>bandwidth</strong>: how many bytes per second memory can deliver. Latency has barely improved in 20 years and is still ~100 ns, but bandwidth keeps growing:</p>
<table>
<tr><th>Memory</th><th>Bandwidth</th><th>Typical use</th></tr>
<tr><td>DDR5-4800, 1 channel</td><td>4,800 MT/s × 8 B = <strong>38.4 GB/s</strong></td><td>servers, desktops</td></tr>
<tr><td>DDR5-4800, 12 channels (one EPYC socket)</td><td>12 × 38.4 = <strong>460.8 GB/s</strong></td><td>big-memory servers</td></tr>
<tr><td>HBM3 (NVIDIA H100 SXM, 80 GB)</td><td><strong>~3.35 TB/s</strong></td><td>GPUs / AI accelerators</td></tr>
</table>
<p>Can one thread use all of it? Little's Law answers: data in flight = rate × waiting time. To stream 38.4 GB/s with 100 ns latency you need 38.4 × 10^9 × 100 × 10^-9 = 3,840 bytes on the way at any moment, or <strong>60 cache lines</strong>. A single core can wait for only ~10–20 misses at once, so one thread tops out around 10–15 GB/s. Using all the bandwidth takes many cores.</p>
<p>The last row of the table is why AI runs on GPUs with <strong>HBM</strong>, memory stacked right next to the chip. To produce one token (roughly a piece of a word), a language model that serves one request at a time reads all its weights from memory. A model with 8 billion parameters at 2 bytes each (FP16) is 16 GB. So an H100 is capped at 3.35 TB/s ÷ 16 GB ≈ <strong>209 tokens/s</strong>, and a full DDR5 socket at 460.8 GB/s ÷ 16 GB ≈ 29. The limit is memory bandwidth, not computing power. Batching helps because many requests share each read of the weights.</p>
<p>All of this assumes that memory returns what you wrote. Usually it does.</p>`,
        he: `<p>בשרת עם שני sockets של CPU, לכל אחד מחובר RAM משלו. קריאה מה-RAM של ה-socket שלך היא <strong>local</strong>. קריאה מזה של השני היא <strong>remote</strong>: פי 1.5 עד 2 ב-latency, ועל לינק שכולם חולקים. זה <strong>NUMA</strong> (ראשי תיבות של Non-Uniform Memory Access), וכל socket עם הזיכרון שלו הוא node. בפלט הזה, השווה את הזיכרון הפנוי של שני ה-nodes:</p>
<pre>$ numactl -H
available: 2 nodes (0-1)
node 0 cpus: 0-31 64-95
node 0 size: 257652 MB
node 0 free: 12034 MB          &lt;-- node 0 almost full
node 1 cpus: 32-63 96-127
node 1 size: 258017 MB
node 1 free: 201877 MB
node distances:
node   0   1
  0:  10  21                   # remote ≈ 2.1× the "cost" of local
  1:  21  10
$ numastat -p $(pgrep -o postgres)     # per-node memory of a process</pre>
<p>Node 0 כמעט מלא בזמן ש-node 1 כמעט ריק. זיכרון חדש לתהליך על node 0 יגלוש ל-node 1, וה-latency שלו יעלה בלי ששינית שורת קוד. התיקון הרגיל הוא לקבע תהליך רגיש ל-latency ואת הזיכרון שלו ל-node אחד, עם <code>numactl --cpunodebind=0 --membind=0</code>, או ב-Kubernetes עם ה-policy של Topology Manager בשם <code>single-numa-node</code>. ל-cache גדול ומשותף עושים הפוך ומפזרים אותו שווה בשווה עם <code>--interleave=all</code>.</p>
<p>המרחק הוא רק מגבלה אחת. השנייה היא <strong>bandwidth</strong>: כמה bytes בשנייה הזיכרון מסוגל לספק. ה-latency כמעט לא השתפר ב-20 שנה ועדיין עומד על ~100 ns, אבל ה-bandwidth ממשיך לגדול:</p>
<table>
<tr><th>זיכרון</th><th>Bandwidth</th><th>שימוש טיפוסי</th></tr>
<tr><td>DDR5-4800, ערוץ אחד</td><td>4,800 MT/s × 8 B = <strong>38.4 GB/s</strong></td><td>שרתים, מחשבים שולחניים</td></tr>
<tr><td>DDR5-4800, 12 ערוצים (socket אחד של EPYC)</td><td>12 × 38.4 = <strong>460.8 GB/s</strong></td><td>שרתים עם הרבה זיכרון</td></tr>
<tr><td>HBM3 (NVIDIA H100 SXM, 80 GB)</td><td><strong>~3.35 TB/s</strong></td><td>GPUs ומאיצי AI</td></tr>
</table>
<p>האם thread אחד יכול לנצל את הכול? חוק Little עונה: מידע שנמצא בדרך = קצב × זמן המתנה. כדי להזרים 38.4 GB/s עם latency של 100 ns צריך 38.4 × 10^9 × 100 × 10^-9 = 3,840 bytes בדרך בכל רגע, כלומר <strong>60 cache lines</strong>. Core בודד יכול לחכות רק ל-10 עד 20 misses בבת אחת, ולכן thread אחד נעצר סביב 10 עד 15 GB/s. כדי לנצל את כל ה-bandwidth צריך הרבה cores.</p>
<p>השורה האחרונה בטבלה היא הסיבה ש-AI רץ על GPUs עם <strong>HBM</strong>, זיכרון שמוערם ממש ליד השבב. כדי לייצר token אחד (בערך חתיכה של מילה), מודל שפה שמטפל בבקשה אחת בכל פעם קורא מהזיכרון את כל ה-weights שלו. מודל של 8 מיליארד פרמטרים, 2 bytes כל אחד (FP16), שוקל 16 GB. לכן התקרה של H100 היא 3.35 TB/s ÷ 16 GB ≈ <strong>209 tokens בשנייה</strong>, ושל socket מלא ב-DDR5 היא 460.8 GB/s ÷ 16 GB ≈ 29. המגבלה היא ה-bandwidth של הזיכרון ולא כוח החישוב. Batching עוזר כי הרבה בקשות חולקות כל קריאה של ה-weights.</p>
<p>כל זה מניח שהזיכרון מחזיר את מה שכתבת בו. בדרך כלל זה נכון.</p>`
      }
    },
    {
      h: { en: "When memory lies: bit flips and ECC", he: "כשהזיכרון משקר: bit flips ו-ECC" },
      body: {
        en: `<p>DRAM stores each bit as a tiny electric charge. Cosmic rays, electrical noise, heat and age can flip it. How common is that? Google's 2009 field study (Schroeder et al.) found that about a third of its machines, and more than 8% of the memory modules (DIMMs), saw at least one such error in a year.</p>
<p>Servers use <strong>ECC</strong> memory to handle this. It keeps 8 check bits for every 64 data bits, with a code that <strong>corrects any single-bit error and detects double-bit errors</strong> (SECDED). Stronger schemes, such as Chipkill, survive the failure of a whole memory chip. Without ECC, a flipped bit in a pointer or in a cached copy of a file is <strong>silent data corruption</strong>: a wrong result, and no crash to warn you.</p>
<p>ECC also counts what it fixes. In this output, CE are correctable errors and UE are uncorrectable ones:</p>
<pre>$ ras-mc-ctl --error-count          # rasdaemon
Label               CE      UE
mc#0csrow#2channel#1 1874    0      &lt;-- one DIMM accumulating corrected errors
mc#0csrow#0channel#0 0       0
$ grep . /sys/devices/system/edac/mc/mc*/ce_count
/sys/devices/system/edac/mc/mc0/ce_count:1874</pre>
<p>One module has corrected 1,874 errors and its neighbor none. Correctable errors do no harm by themselves, but a count that keeps rising on one DIMM predicts failure, so schedule a replacement. An uncorrectable error is different: the CPU raises a Machine Check Exception, and the kernel kills the affected process or panics, because continuing with bad data would be worse.</p>
<p>Two things are easy to misread here. DDR5 advertises "on-die ECC", but it protects only the bits inside the chip and is <em>not</em> a replacement for ECC DIMMs. And flips are not always accidents: the Rowhammer attack flips bits on purpose, by reading one row of memory again and again until its neighbor changes.</p>
<blockquote>💡 Real world: cloud providers run ECC everywhere and move VMs off hosts whose CE counts rise. It is one reason you sometimes get a "scheduled maintenance" or "instance retirement" notice.</blockquote>
<p>Back to our two functions. The fast one won because its data came in full lines, in an order the CPU could predict. The same idea works at every level: use what you already fetched, and keep the data you work on small enough for the level you want. When a server looks busy, ask first whether it computes or waits. To go on, see how the operating system hands out <a href="#/lesson/memory">Memory</a>, or what happens one level down in <a href="#/lesson/storage-io">storage I/O</a>.</p>`,
        he: `<p>DRAM שומר כל bit כמטען חשמלי זעיר. קרינה קוסמית, רעש חשמלי, חום וגיל יכולים להפוך אותו. כמה זה נפוץ? מחקר השטח של Google מ-2009 (Schroeder ואחרים) מצא שבערך שליש מהמכונות, ויותר מ-8% ממודולי הזיכרון (DIMMs), ראו לפחות שגיאה אחת כזאת בשנה.</p>
<p>שרתים משתמשים בזיכרון <strong>ECC</strong> כדי להתמודד עם זה. הוא שומר 8 bits של בדיקה לכל 64 bits של מידע, עם קוד <strong>שמתקן כל שגיאה של bit בודד ומזהה שגיאות של שני bits</strong> (SECDED). שיטות חזקות יותר, כמו Chipkill, שורדות כשל של שבב זיכרון שלם. בלי ECC, כל bit שהתהפך ב-pointer או בעותק של קובץ ב-cache הוא <strong>silent data corruption</strong>: תוצאה שגויה, בלי crash שיזהיר אותך.</p>
<p>ECC גם סופר את מה שהוא מתקן. בפלט הזה, CE הן שגיאות שאפשר לתקן ו-UE הן שגיאות שאי אפשר:</p>
<pre>$ ras-mc-ctl --error-count          # rasdaemon
Label               CE      UE
mc#0csrow#2channel#1 1874    0      &lt;-- one DIMM accumulating corrected errors
mc#0csrow#0channel#0 0       0
$ grep . /sys/devices/system/edac/mc/mc*/ce_count
/sys/devices/system/edac/mc/mc0/ce_count:1874</pre>
<p>מודול אחד תיקן 1,874 שגיאות והשכן שלו אפס. שגיאות שתוקנו לא מזיקות בעצמן, אבל מונה שממשיך לעלות על DIMM אחד מנבא כשל, אז תזמן החלפה. שגיאה שאי אפשר לתקן היא סיפור אחר: ה-CPU מרים Machine Check Exception, וה-kernel הורג את התהליך שנפגע או עושה panic, כי להמשיך עם מידע שגוי גרוע יותר.</p>
<p>שני דברים קל להבין כאן לא נכון. ב-DDR5 מפרסמים "on-die ECC", אבל הוא מגן רק על ה-bits בתוך השבב, והוא <em>לא</em> תחליף ל-DIMMs עם ECC. וההיפוכים הם לא תמיד תאונה: מתקפת Rowhammer הופכת bits בכוונה, על ידי קריאה של שורה אחת בזיכרון שוב ושוב עד שהשורה השכנה משתנה.</p>
<blockquote>💡 מהשטח: ספקי ענן מריצים ECC בכל מקום ומעבירים VMs מ-hosts שמוני ה-CE שלהם עולים. זו אחת הסיבות שלפעמים אתה מקבל הודעה כמו "scheduled maintenance" או "instance retirement".</blockquote>
<p>נחזור לשתי הפונקציות. המהירה ניצחה כי המידע שלה הגיע ב-lines מלאים, בסדר שה-CPU ידע לנחש. הרעיון הזה חוזר בכל רמה בשיעור: השתמש במה שכבר הבאת, ושמור את המידע שאתה עובד עליו קטן מספיק לרמה שאתה רוצה. כששרת נראה עסוק, שאל קודם אם הוא מחשב או מחכה. מכאן אפשר להמשיך לדרך שבה מערכת ההפעלה מחלקת <a href="#/lesson/memory">זיכרון</a>, או לרמה אחת למטה, <a href="#/lesson/storage-io">storage I/O</a>.</p>`
      }
    }
  ],
  diagram: `            /\\        registers      ~0.3 ns    KiB
           /  \\       L1  32-48 KiB  ~1 ns
          /    \\      L2  1-2 MiB    ~4 ns
         /      \\     L3  32-384 MiB ~15 ns     (shared per socket)
        /        \\    DRAM GiB-TiB   ~100 ns    (local vs remote NUMA)
       /          \\   NVMe TBs       ~20-100 us
      /____________\\  HDD  tens TB   ~5-10 ms

  virtual addr --[TLB hit: ~1 cycle]--> physical addr --> cache line (64 B) --> L1/L2/L3/RAM
              \\--[TLB miss: page walk, up to 4 memory reads]--/
              \\--[no mapping: page fault -> kernel: minor (map) | major (disk I/O)]`,
  handsOn: [
    { cmd: "lscpu | grep -iE 'cache|numa' ; getconf PAGESIZE ; getconf LEVEL1_DCACHE_LINESIZE", what: { en: "Your cache sizes, NUMA layout, page size (4096) and cache line size (64).", he: "גדלי ה-cache, מבנה ה-NUMA, גודל ה-page (4096) וגודל ה-cache line (64) אצלך." } },
    { cmd: "grep -iE 'huge|MemAvailable' /proc/meminfo ; cat /sys/kernel/mm/transparent_hugepage/enabled", what: { en: "See huge page reservations, THP usage and the current THP mode.", he: "לראות הזמנות של huge pages, שימוש ב-THP ואת מצב ה-THP הנוכחי." } },
    { cmd: "perf stat -e cycles,instructions,cache-references,cache-misses,dTLB-load-misses -- sort -n big.txt > /dev/null", what: { en: "Measure IPC, cache-miss % and TLB misses of a real command. IPC below 1 usually means memory-bound.", he: "למדוד IPC, אחוז cache misses ו-TLB misses של פקודה אמיתית. IPC מתחת ל-1 אומר בדרך כלל חסימה על זיכרון." } },
    { cmd: "/usr/bin/time -v python3 -c \"x=bytearray(500*1024*1024)\" 2>&1 | grep -i fault", what: { en: "Allocate and zero 500 MB: ~128,000 minor faults (500 MiB ÷ 4 KiB), zero major ones.", he: "להקצות ולאפס 500 MB: בערך 128,000 minor faults (500 MiB ÷ 4 KiB), ואפס major." } },
    { cmd: "numactl -H ; numastat -m | head -20", what: { en: "NUMA nodes, their free memory and distances; spot one full node while another is idle.", he: "ה-NUMA nodes, הזיכרון הפנוי והמרחקים שלהם; לזהות node אחד מלא בזמן שאחר ריק." } }
  ],
  mnemonic: {
    en: "\"64 bytes, 4 KiB, 100 ns.\" Line, page, RAM — the three numbers that explain most performance surprises.",
    he: "\"64 bytes, 4 KiB, 100 ns.\" Line, page, RAM — שלושת המספרים שמסבירים את רוב ההפתעות בביצועים."
  },
  pitfalls: [
    { en: "Trusting Big-O alone. A pointer-chasing O(n) structure can be 100× slower than a contiguous O(n) one because each step is a cache miss.", he: "לסמוך רק על Big-O. מבנה O(n) שקופץ בין pointers יכול להיות איטי פי 100 ממבנה O(n) רציף, כי כל צעד הוא cache miss." },
    { en: "Per-thread counters or locks packed into one struct. They share a cache line and serialize through cache-coherence traffic (false sharing) — pad to 64 bytes.", he: "מונים או locks של threads שונים ארוזים ב-struct אחד. הם חולקים cache line ומסתנכרנים דרך תעבורת cache coherence (false sharing) — תרפד ל-64 bytes." },
    { en: "Leaving THP on 'always' for latency-sensitive stores such as Redis. khugepaged compaction and copy-on-write of 2 MiB pages cause latency spikes and RSS bloat.", he: "להשאיר THP על always ב-stores רגישים ל-latency כמו Redis. ה-compaction של khugepaged ו-copy-on-write של pages של 2 MiB גורמים לקפיצות latency ולניפוח RSS." },
    { en: "Ignoring NUMA on big boxes: one node's memory fills, allocations spill to the remote node, and latency rises ~2× with no change in your code.", he: "להתעלם מ-NUMA במכונות גדולות: הזיכרון של node אחד מתמלא, הקצאות גולשות ל-node המרוחק, וה-latency עולה פי 2 בערך בלי ששינית שורת קוד." }
  ],
  interview: [
    {
      q: { en: "What is a TLB miss and how do huge pages help?", he: "מה זה TLB miss ואיך huge pages עוזרים?" },
      a: { en: "The TLB caches virtual-to-physical translations. On a miss the CPU walks the page table — up to 4 dependent memory reads on x86-64. With ~1,500 entries and 4 KiB pages the TLB covers ~6 MiB; with 2 MiB pages it covers ~3 GiB, so large working sets (DB buffer pools, JVM heaps, VMs) miss far less and the page table is smaller.", he: "ה-TLB שומר תרגומים מכתובת וירטואלית לפיזית. ב-miss ה-CPU עובר על ה-page table — עד 4 קריאות זיכרון תלויות ב-x86-64. עם כ-1,500 רשומות ו-pages של 4 KiB ה-TLB מכסה בערך 6 MiB; עם pages של 2 MiB הוא מכסה בערך 3 GiB, אז working sets גדולים (buffer pools של DB, heaps של JVM, VMs) מפספסים הרבה פחות וה-page table קטן יותר." }
    },
    {
      q: { en: "Minor vs major page fault — which one should worry you on a production DB?", he: "Minor מול major page fault — מה צריך להדאיג אותך ב-DB בפרודקשן?" },
      a: { en: "Minor faults just map a page already in RAM (~sub-microsecond) and are normal during warm-up. Major faults require disk I/O (tens of µs on NVMe, ms on HDD); a steady major-fault rate means the working set doesn't fit in RAM — swapping or mmap'd data being evicted from page cache — and shows up as latency spikes.", he: "Minor faults רק ממפים page שכבר ב-RAM (פחות ממיקרו-שנייה) והם נורמליים ב-warm-up. Major faults דורשים I/O לדיסק (עשרות µs ב-NVMe, מילי-שניות ב-HDD); קצב קבוע של major faults אומר שה-working set לא נכנס ב-RAM — swap או דאטה ב-mmap שנזרק מה-page cache — וזה מופיע כקפיצות latency." }
    },
    {
      q: { en: "Why is LLM inference on GPUs described as memory-bandwidth-bound?", he: "למה אומרים ש-inference של LLM על GPUs חסום ע\"י memory bandwidth?" },
      a: { en: "Generating each token at small batch size requires reading all model weights from memory once, while doing relatively few FLOPs per byte. An 8B FP16 model (16 GB) on 3.35 TB/s HBM caps out near 209 tokens/s regardless of compute. Batching, quantization (fewer bytes per weight) and KV-cache efficiency raise effective throughput.", he: "ייצור כל token ב-batch קטן דורש לקרוא את כל ה-weights של המודל מהזיכרון פעם אחת, עם מעט FLOPs יחסית לכל byte. מודל 8B ב-FP16 (16 GB) על HBM של 3.35 TB/s נעצר סביב 209 tokens בשנייה בלי קשר לכוח החישוב. Batching, quantization (פחות bytes לכל weight) ויעילות של ה-KV cache מעלים את ה-throughput האפקטיבי." }
    }
  ],
  quiz: [
    {
      q: { en: "What is the cache line size on virtually all x86-64 CPUs?", he: "מה גודל ה-cache line כמעט בכל מעבדי x86-64?" },
      options: [
        { en: "8 bytes", he: "8 bytes" },
        { en: "64 bytes", he: "64 bytes" },
        { en: "4 KiB", he: "4 KiB" },
        { en: "2 MiB", he: "2 MiB" }
      ],
      answer: 1,
      explain: { en: "Caches move data in 64-byte lines. 4 KiB is the default page size; 2 MiB is a huge page; 8 bytes is a 64-bit word.", he: "Caches מזיזים דאטה ב-lines של 64 bytes. 4 KiB זה גודל ה-page הדיפולטי; 2 MiB זה huge page; 8 bytes זה word של 64 bits." }
    },
    {
      q: { en: "A second-level TLB has 1,536 entries. How much memory can it map with 2 MiB huge pages?", he: "ל-TLB של הרמה השנייה יש 1,536 רשומות. כמה זיכרון הוא יכול למפות עם huge pages של 2 MiB?" },
      options: [
        { en: "6 MiB", he: "6 MiB" },
        { en: "64 MiB", he: "64 MiB" },
        { en: "3 GiB", he: "3 GiB" },
        { en: "1.5 TiB", he: "1.5 TiB" }
      ],
      answer: 2,
      explain: { en: "1,536 × 2 MiB = 3,072 MiB = 3 GiB. With 4 KiB pages the same TLB reaches only 6 MiB — a 512× difference.", he: "1,536 × 2 MiB = 3,072 MiB = 3 GiB. עם pages של 4 KiB אותו TLB מגיע רק ל-6 MiB — הבדל של פי 512." }
    },
    {
      q: { en: "Which event costs the most time?", he: "איזה אירוע עולה הכי הרבה זמן?" },
      options: [
        { en: "An L2 cache hit", he: "Hit ב-L2 cache" },
        { en: "A TLB miss that finds the page table entries in cache", he: "TLB miss שמוצא את רשומות ה-page table ב-cache" },
        { en: "A minor page fault", he: "Minor page fault" },
        { en: "A major page fault on NVMe", he: "Major page fault על NVMe" }
      ],
      answer: 3,
      explain: { en: "Major faults need disk I/O: ~50–100 µs on NVMe. A minor fault is ~0.1–1 µs, a cached page walk tens of ns, an L2 hit ~4 ns.", he: "Major fault צריך I/O לדיסק: ~50–100 µs ב-NVMe. minor fault זה ~0.1–1 µs, page walk מה-cache עשרות ns, ו-hit ב-L2 בערך 4 ns." }
    },
    {
      q: { en: "Two threads each increment their own counter, but the counters are adjacent fields in one struct. Throughput is terrible. Why?", he: "שני threads מעלים כל אחד מונה משלו, אבל המונים הם שדות צמודים באותו struct. ה-throughput נוראי. למה?" },
      options: [
        { en: "The compiler adds a lock around each field", he: "הקומפיילר מוסיף lock סביב כל שדה" },
        { en: "False sharing: both fields sit on one cache line, which bounces between cores on every write", he: "False sharing: שני השדות יושבים על אותו cache line, שקופץ בין ה-cores בכל כתיבה" },
        { en: "Integer overflow", he: "Integer overflow" },
        { en: "The TLB can't hold two addresses on the same page", he: "ה-TLB לא יכול להחזיק שתי כתובות באותו page" }
      ],
      answer: 1,
      explain: { en: "Coherence works per cache line. Each write invalidates the other core's copy. Padding each counter to its own 64-byte line fixes it.", he: "ה-coherence עובד לפי cache line. כל כתיבה מבטלת את העותק של ה-core השני. ריפוד של כל מונה ל-line משלו של 64 bytes פותר את זה." }
    }
  ],
  playground: "cache",
  related: ["memory", "cpu", "latency-numbers", "storage-io", "linux-kernel-tuning", "ai-llm-serving"]
});

/* ============================== GLOSSARY ============================== */
INFRA.glossary.push(
  { term: "KiB / MiB / GiB", track: "foundations", def: { en: "Binary (IEC) units: 1 KiB = 1,024 bytes, 1 GiB = 2^30 bytes. KB/GB are decimal (powers of 1000), which is why a '1 TB' disk shows as 931 GiB.", he: "יחידות בינאריות (IEC): 1 KiB = 1,024 bytes, 1 GiB = 2^30 bytes. KB/GB הם עשרוניים (חזקות של 1000), ובגלל זה דיסק של '1 TB' מופיע כ-931 GiB." }, lesson: "bits-bytes-units" },
  { term: "Endianness", track: "foundations", def: { en: "The byte order of multi-byte numbers in memory: little-endian (x86, ARM) stores the lowest byte first; network protocols use big-endian ('network byte order').", he: "סדר ה-bytes של מספר בן כמה bytes בזיכרון: little-endian (x86, ARM) שומר את ה-byte הנמוך ראשון; פרוטוקולי רשת משתמשים ב-big-endian (network byte order)." }, lesson: "bits-bytes-units" },
  { term: "Bandwidth-delay product", track: "networking", def: { en: "Bandwidth × RTT: how many bytes must be in flight to fill a link. 1 Gbps × 100 ms = 12.5 MB; a smaller TCP window caps throughput.", he: "Bandwidth כפול RTT: כמה bytes צריכים להיות באוויר כדי למלא לינק. 1 Gbps × 100 ms = 12.5 MB; TCP window קטן מזה מגביל את ה-throughput." }, lesson: "bits-bytes-units" },
  { term: "Datagram", track: "networking", def: { en: "A self-contained UDP message: delivered whole or not at all, with no ordering, retransmission or connection.", he: "הודעת UDP עצמאית: מגיעה שלמה או לא מגיעה בכלל, בלי סדר, בלי retransmission ובלי חיבור." }, lesson: "net-tcp-vs-udp" },
  { term: "Socket receive buffer", track: "networking", def: { en: "Kernel queue of received data waiting for the app to read (SO_RCVBUF, capped by net.core.rmem_max). When a UDP socket's buffer is full, packets are dropped silently ('receive buffer errors').", he: "תור ב-kernel של דאטה שהתקבל ומחכה שהאפליקציה תקרא (SO_RCVBUF, עם תקרה של net.core.rmem_max). כשה-buffer של socket של UDP מלא, packets נזרקים בשקט (receive buffer errors)." }, lesson: "net-tcp-vs-udp" },
  { term: "IP fragmentation", track: "networking", def: { en: "Splitting a packet larger than the path MTU into fragments. Losing any fragment loses the whole datagram, and many firewalls drop fragments — keep UDP payloads under ~1472 bytes (1232 for DNS).", he: "פיצול של packet שגדול מה-MTU של המסלול ל-fragments. איבוד של fragment אחד מאבד את כל ה-datagram, והרבה firewalls זורקים fragments — תשמור payload של UDP מתחת ל-1472 bytes בערך (1232 ל-DNS)." }, lesson: "net-tcp-vs-udp" },
  { term: "Cache line", track: "foundations", def: { en: "The unit CPU caches move between memory levels — 64 bytes on x86-64. Locality and false sharing are both about cache lines.", he: "היחידה שה-caches של ה-CPU מזיזים בין רמות הזיכרון — 64 bytes ב-x86-64. Locality ו-false sharing שניהם עוסקים ב-cache lines." }, lesson: "memory-hierarchy" },
  { term: "TLB", track: "foundations", def: { en: "Translation Lookaside Buffer: the CPU's cache of virtual-to-physical page translations. A miss triggers a page-table walk; huge pages extend its reach.", he: "Translation Lookaside Buffer: ה-cache של ה-CPU לתרגומי pages מווירטואלי לפיזי. miss מפעיל page walk; huge pages מגדילים את הכיסוי שלו." }, lesson: "memory-hierarchy" },
  { term: "Page fault", track: "foundations", def: { en: "A trap to the kernel when a virtual page has no valid mapping. Minor: page already in RAM, just mapped (~µs). Major: must be read from disk (swap or file), far slower.", he: "מעבר ל-kernel כשאין ל-page וירטואלי מיפוי תקין. Minor: ה-page כבר ב-RAM ורק ממופה (~µs). Major: צריך לקרוא אותו מהדיסק (swap או קובץ), הרבה יותר איטי." }, lesson: "memory-hierarchy" }
);

/* ============================== SCENARIO ============================== */
INFRA.scenarios.push({
  id: "udp-packet-loss-metrics",
  icon: "📉",
  title: { en: "The metrics say traffic dropped. The business says it doubled.", he: "המטריקות אומרות שהתעבורה ירדה. הביזנס אומר שהיא הוכפלה." },
  start: "s1",
  steps: {
    s1: {
      text: {
        en: "20:45, peak of the biggest sale of the year. Alert: 'checkout_orders_per_min dropped 35% vs last week'. The VP of Sales is in the channel asking why the dashboard looks like an outage while the warehouse says orders are pouring in. All services report healthy.",
        he: "20:45, השיא של המבצע הכי גדול של השנה. Alert: 'checkout_orders_per_min dropped 35% vs last week'. סמנכ\"ל המכירות בערוץ ושואל למה ה-dashboard נראה כמו outage, בזמן שהמחסן אומר שההזמנות זורמות בלי הפסקה. כל השירותים מדווחים healthy."
      },
      data: `Grafana (StatsD -> statsd_exporter -> Prometheus)
  checkout_orders_per_min     last week 20:45: 4,120    now: 2,680  (-35%)
  http_requests_per_sec (app) last week: 9,800           now: 7,100  (-28%)
ALB metrics (CloudWatch)
  RequestCount per sec        last week: 9,750           now: 15,900 (+63%)
Last deploy: 3 days ago`,
      choices: [
        { label: { en: "Cross-check against an independent source: ALB numbers and an order count straight from the DB", he: "להצליב מול מקור בלתי תלוי: המספרים של ה-ALB וספירת הזמנות ישירות מה-DB" }, next: "s2", score: 15,
          feedback: { en: "Exactly. Two sources disagree — before fixing anything, find out which one is lying.", he: "בדיוק. שני מקורות לא מסכימים — לפני שמתקנים משהו, צריך להבין מי מהם משקר." } },
        { label: { en: "Declare an incident and roll back the last deploy", he: "להכריז על incident ולעשות rollback לדיפלוי האחרון" }, next: "s2b", score: -10,
          feedback: { en: "The deploy is 3 days old and nothing else indicates customer impact. A rollback during peak adds risk without evidence.", he: "הדיפלוי בן 3 ימים ושום דבר אחר לא מצביע על פגיעה בלקוחות. rollback באמצע השיא מוסיף סיכון בלי ראיות." } },
        { label: { en: "Restart the StatsD agent on the metrics host", he: "לעשות restart ל-agent של StatsD על ה-host של המטריקות" }, next: "s2c", score: 0,
          feedback: { en: "A guess. It might change the symptom briefly, but you still don't know the cause.", he: "ניחוש. זה אולי ישנה את הסימפטום לרגע, אבל עדיין אתה לא יודע מה הסיבה." } }
      ]
    },
    s2b: {
      text: {
        en: "20 minutes later the rollback is done. The dashboard still shows -35%. Customers were never affected; you burned time and change budget during peak.",
        he: "אחרי 20 דקות ה-rollback הסתיים. ה-dashboard עדיין מראה מינוס 35%. הלקוחות אף פעם לא נפגעו; שרפת זמן ותקציב שינויים באמצע השיא."
      },
      choices: [
        { label: { en: "Now compare with the ALB and the database", he: "עכשיו להשוות מול ה-ALB ומול הדאטאבייס" }, next: "s2", score: 5,
          feedback: { en: "Better late than never: verify the signal before acting on it.", he: "עדיף מאוחר מאשר אף פעם: לאמת את הסיגנל לפני שפועלים לפיו." } }
      ]
    },
    s2c: {
      text: {
        en: "The agent restarts. For about 40 seconds the graphs jump back to normal, then sag again to -35%. Interesting — an empty agent keeps up for a moment, then falls behind.",
        he: "ה-agent עולה מחדש. בערך 40 שניות הגרפים קופצים בחזרה לנורמלי, ואז צונחים שוב למינוס 35%. מעניין — agent ריק עומד בקצב לרגע, ואז מפגר."
      },
      choices: [
        { label: { en: "Stop guessing: cross-check the numbers against the ALB and the DB", he: "להפסיק לנחש: להצליב את המספרים מול ה-ALB וה-DB" }, next: "s2", score: 5,
          feedback: { en: "Good. And note the 'recovers then degrades' pattern — it smells like a queue filling up.", he: "טוב. ותזכור את הדפוס של 'מתאושש ואז מידרדר' — זה מריח כמו תור שמתמלא." } }
      ]
    },
    s2: {
      text: {
        en: "The database and ALB agree: real traffic and orders are up ~60%. The metrics pipeline is under-counting. The apps send StatsD over UDP to an agent on a dedicated host.",
        he: "הדאטאבייס וה-ALB מסכימים: התעבורה וההזמנות האמיתיות עלו בכ-60%. ה-pipeline של המטריקות סופר פחות מהמציאות. האפליקציות שולחות StatsD מעל UDP ל-agent על host ייעודי."
      },
      data: `psql=# SELECT count(*) FROM orders WHERE created_at > now() - interval '1 minute';
 count
-------
  6612
(1 row)
# dashboard says 2,680/min; reality is 6,612/min  -> ~60% of metric packets lost`,
      choices: [
        { label: { en: "Check the kernel UDP counters and socket on the metrics host", he: "לבדוק את מוני ה-UDP של ה-kernel ואת ה-socket על ה-host של המטריקות" }, next: "s3", score: 15,
          feedback: { en: "Right layer. UDP loss is invisible to the sender; only the receiving kernel knows.", he: "השכבה הנכונה. איבוד ב-UDP שקוף לשולח; רק ה-kernel של המקבל יודע." } },
        { label: { en: "Look for StatsD client errors in the application logs", he: "לחפש שגיאות של ה-StatsD client בלוגים של האפליקציה" }, next: "s3b", score: 0,
          feedback: { en: "Reasonable instinct, wrong protocol. With UDP the client never learns about drops.", he: "אינסטינקט סביר, פרוטוקול לא נכון. ב-UDP ה-client אף פעם לא יודע על drops." } }
      ]
    },
    s3b: {
      text: {
        en: "Application logs are clean: 'statsd client: 0 send errors'. Of course — sendto() succeeds as soon as the packet leaves the local buffer.",
        he: "הלוגים של האפליקציה נקיים: 'statsd client: 0 send errors'. ברור — sendto() מצליח ברגע שה-packet יוצא מה-buffer המקומי."
      },
      choices: [
        { label: { en: "Go to the metrics host and check netstat -su and ss", he: "לעבור ל-host של המטריקות ולבדוק netstat -su ו-ss" }, next: "s3", score: 5,
          feedback: { en: "Yes — the receiver is where UDP drops are counted.", he: "כן — אצל המקבל סופרים drops של UDP." } }
      ]
    },
    s3: {
      text: {
        en: "Found it. The receive-buffer error counter climbs by ~90,000 per minute, the socket's queue is pinned at its 208 KiB limit, and the agent is a single thread at 100% of one core.",
        he: "מצאת. המונה של receive buffer errors עולה בכ-90,000 בדקה, התור של ה-socket תקוע על התקרה של 208 KiB, וה-agent הוא thread יחיד ב-100% של core אחד."
      },
      data: `$ netstat -su | grep -i 'buffer errors'; sleep 60; netstat -su | grep -i 'buffer errors'
    18403311 receive buffer errors
    18494127 receive buffer errors          # +90,816 in 60 s
$ ss -uamn 'sport = :8125'
UNCONN 213760 0  0.0.0.0:8125  0.0.0.0:*
	 skmem:(r213760,rb212992,t0,tb212992,f0,w0,o0,bl0,d18494127)
$ top -H -p $(pgrep statsd)
  PID USER  %CPU COMMAND
 2210 statsd 99.7 statsd-recv
$ sysctl net.core.rmem_max
net.core.rmem_max = 212992`,
      choices: [
        { label: { en: "Raise net.core.rmem_max to 25 MiB, set the agent's receive buffer to match, and run 4 reader workers with SO_REUSEPORT", he: "להעלות את net.core.rmem_max ל-25 MiB, להגדיר את ה-receive buffer של ה-agent בהתאם, ולהריץ 4 workers קוראים עם SO_REUSEPORT" }, next: "s4", score: 20,
          feedback: { en: "Both halves of the problem: more slack for bursts and more read capacity. Either alone wouldn't hold at this rate.", he: "שני חצאי הבעיה: יותר מרווח ל-bursts ויותר יכולת קריאה. כל אחד לבד לא היה מחזיק בקצב הזה." } },
        { label: { en: "Move the agent to a bigger instance with 4× the cores", he: "להעביר את ה-agent ל-instance גדול יותר עם פי 4 cores" }, next: "s4b", score: -5,
          feedback: { en: "The reader is single-threaded — extra cores sit idle, and the buffer is still 208 KiB.", he: "הקורא הוא thread יחיד — ה-cores הנוספים יושבים בטל, וה-buffer עדיין 208 KiB." } },
        { label: { en: "Switch every service to send metrics over TCP right now", he: "להעביר את כל השירותים לשלוח מטריקות מעל TCP עכשיו" }, next: "s4b", score: -5,
          feedback: { en: "Maybe the right long-term direction, but a fleet-wide client change during peak is a bigger risk than lossy metrics.", he: "אולי הכיוון הנכון לטווח ארוך, אבל שינוי client בכל הצי באמצע השיא הוא סיכון גדול יותר ממטריקות שמאבדות." } }
      ]
    },
    s4b: {
      text: {
        en: "Half an hour later nothing improved: the drops continue, and the change-freeze owner is asking why you're deploying during peak.",
        he: "חצי שעה אחר כך שום דבר לא השתפר: ה-drops ממשיכים, והאחראי על ה-change freeze שואל למה אתה עושה דיפלוי באמצע השיא."
      },
      choices: [
        { label: { en: "Go back and fix the receiver: bigger buffer plus more readers", he: "לחזור ולתקן את המקבל: buffer גדול יותר ויותר קוראים" }, next: "s4", score: 5,
          feedback: { en: "Fix the bottleneck you measured, with the smallest safe change.", he: "לתקן את צוואר הבקבוק שמדדת, עם השינוי הבטוח הקטן ביותר." } }
      ]
    },
    s4: {
      text: {
        en: "Within two minutes the drop counter goes flat and the dashboard matches the database again (6,600 orders/min). Peak continues. What do you do before closing the incident?",
        he: "תוך שתי דקות מונה ה-drops מתיישר והדאשבורד שוב תואם לדאטאבייס (6,600 הזמנות בדקה). השיא ממשיך. מה אתה עושה לפני שסוגרים את ה-incident?"
      },
      data: `$ nstat -az UdpRcvbufErrors      # sampled 60 s apart
UdpRcvbufErrors   18511940
UdpRcvbufErrors   18511940     # +0
$ ss -uamn 'sport = :8125' | grep -o 'r[0-9]*,rb[0-9]*'
r0,rb52428800                   # kernel doubles the requested 25 MiB`,
      choices: [
        { label: { en: "Persist the sysctl, alert on rate(node_netstat_Udp_RcvbufErrors), and plan client-side aggregation / OTLP over TCP for business metrics", he: "לקבע את ה-sysctl, להוסיף alert על rate(node_netstat_Udp_RcvbufErrors), ולתכנן aggregation בצד הלקוח או OTLP מעל TCP למטריקות עסקיות" }, next: "win", score: 15,
          feedback: { en: "This turns a silent failure into a paged one, and stops business KPIs depending on a lossy transport.", he: "זה הופך כשל שקט לכשל שמעיר מישהו, ומפסיק את התלות של KPIs עסקיים בתעבורה שמאבדת." } },
        { label: { en: "It works — close the incident, the sysctl change is enough", he: "זה עובד — לסגור את ה-incident, השינוי ב-sysctl מספיק" }, next: "lose", score: -10,
          feedback: { en: "The runtime sysctl is lost on reboot, there's still no alert on drops, and next year's peak will be bigger.", he: "ה-sysctl שהוגדר בזמן ריצה ייעלם ב-reboot, עדיין אין alert על drops, והשיא של השנה הבאה יהיה גדול יותר." } }
      ]
    },
    win: {
      text: {
        en: "Resolved. Postmortem: metrics over UDP dropped silently once traffic exceeded what one reader thread and a 208 KiB buffer could absorb. Actions shipped: persisted sysctl, SO_REUSEPORT readers, a drop alert on every UDP receiver, and order KPIs now come from the DB/OTLP, not fire-and-forget packets.",
        he: "נפתר. ב-postmortem: מטריקות מעל UDP נזרקו בשקט ברגע שהתעבורה עברה את מה ש-thread קורא אחד ו-buffer של 208 KiB יכלו לספוג. מה יצא לפועל: sysctl קבוע, קוראים עם SO_REUSEPORT, alert על drops בכל מקבל UDP, ו-KPIs של הזמנות מגיעים עכשיו מה-DB או מ-OTLP, לא מ-packets של fire-and-forget."
      },
      end: "win"
    },
    lose: {
      text: {
        en: "Three weeks later the metrics host is replaced during routine patching. The sysctl is gone, nobody alerts on RcvbufErrors, and at the next sale the dashboards under-count again — this time Finance makes a stock decision based on them.",
        he: "שלושה שבועות אחר כך ה-host של המטריקות מוחלף במסגרת patching שגרתי. ה-sysctl נעלם, אף אחד לא מתריע על RcvbufErrors, ובמבצע הבא ה-dashboards שוב סופרים פחות — והפעם מחלקת הכספים מקבלת החלטת מלאי לפיהם."
      },
      end: "lose"
    }
  },
  lessons: ["net-tcp-vs-udp", "obs-metrics", "linux-kernel-tuning", "bits-bytes-units"]
});
