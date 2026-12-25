window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };

/* ============================== NAPKIN ESTIMATION ============================== */
INFRA.lessons.push({
  id: "math-napkin-estimation",
  track: "math",
  order: 1,
  icon: "🧻",
  level: 2,
  minutes: 12,
  title: { en: "Back-of-the-envelope estimation: the napkin toolkit", he: "הערכה על גב מפית: ארגז הכלים" },
  tldr: {
    en: "A day is ~10^5 seconds, a month ~2.6 million, 2^10 ≈ 10^3, and 1M requests/day is only ~12 req/s: with a dozen such constants, one significant figure and a peak factor, you can size pods, bandwidth, storage and dollars in five minutes, then check the answer by a second, independent path.",
    he: "ביום יש בערך 10^5 שניות, בחודש בערך 2.6 מיליון, 2^10 ≈ 10^3, ומיליון בקשות ביום הן רק ~12 req/s. עם תריסר קבועים כאלה, ספרה משמעותית אחת ו-peak factor אפשר להעריך Pod-ים, רוחב פס, אחסון וכסף בחמש דקות, ואז לוודא את התשובה בדרך שנייה ובלתי תלויה."
  },
  intro: {
    en: `<p>You're in a planning meeting for a new API. The product manager says, "About two million people will use it every day. What will it cost, and how many servers do we need?" Everyone looks at you. You could answer "I'll check and get back to you", and come back in three days with a spreadsheet. Or you could take a napkin and give a useful answer before the coffee gets cold.</p>
<p>The napkin answer isn't exact and doesn't need to be. It has to be close enough to tell 20 pods from 200, and to show which part of the bill is the big one. By the end you'll be able to turn "two million users" into requests, pods, nodes, terabytes and dollars in about five minutes, and to check the result before anyone builds on it.</p>`,
    he: `<p>אתה בישיבת תכנון של API חדש. מנהל המוצר אומר: "בערך שני מיליון איש ישתמשו בו כל יום. כמה זה יעלה, וכמה שרתים צריך?" כולם מסתכלים עליך. אפשר לענות "אבדוק ואחזור אליכם", ולחזור אחרי שלושה ימים עם גיליון. ואפשר לקחת מפית ולתת תשובה שימושית לפני שהקפה מתקרר.</p>
<p>התשובה שעל המפית לא מדויקת, והיא גם לא צריכה להיות. היא צריכה להיות קרובה מספיק כדי להבדיל בין 20 Pod-ים ל-200, ולהראות איזה חלק בחשבונית הוא הגדול. בסוף השיעור תדע להפוך "שני מיליון משתמשים" לבקשות, Pod-ים, nodes, טרה-בייטים ודולרים בחמש דקות בערך, ולבדוק את התוצאה לפני שמישהו בונה עליה.</p>`
  },
  analogy: {
    en: "A builder looks at a wall and says 'about 2,000 bricks' before measuring anything: 10 meters long, 2 meters high, 100 bricks per square meter. He is never exactly right, but he is never off by 10×, and that is enough to order a truck instead of a wheelbarrow. Napkin math is the same skill for servers: you are not computing the answer, you are ruling out the answers that are wildly wrong.",
    he: "קבלן מסתכל על קיר ואומר \"בערך 2,000 לבנים\" עוד לפני שמדד משהו: 10 מטר אורך, 2 מטר גובה, 100 לבנים למטר רבוע. הוא אף פעם לא מדויק, אבל הוא גם אף פעם לא טועה פי 10, וזה מספיק כדי להזמין משאית ולא מריצה. חשבון על גב מפית הוא אותה מיומנות לשרתים: אתה לא מחשב את התשובה, אתה פוסל את התשובות שרחוקות ממנה בטירוף."
  },
  sections: [
    {
      h: { en: "The constants worth memorizing", he: "הקבועים ששווה לזכור בעל פה" },
      body: {
        en: `<p>Almost every estimate is a chain of multiplications, and the same few constants appear in all of them. If you know these by heart you never have to stop and look something up. The "Napkin value" column is the one to remember, and the last column says what the rounding costs you:</p>
<table><tr><th>Constant</th><th>Exact</th><th>Napkin value</th><th>Error</th></tr>
<tr><td>2^10 (KiB)</td><td>1,024</td><td>10^3</td><td>2.4%</td></tr>
<tr><td>2^20 (MiB)</td><td>1,048,576</td><td>10^6</td><td>5%</td></tr>
<tr><td>2^30 (GiB)</td><td>1,073,741,824</td><td>10^9</td><td>7%</td></tr>
<tr><td>2^40 (TiB)</td><td>1,099,511,627,776</td><td>10^12</td><td>10%</td></tr>
<tr><td>Seconds per day</td><td>86,400</td><td>~10^5</td><td>16%</td></tr>
<tr><td>Seconds per month (avg)</td><td>2,629,800</td><td>~2.6 × 10^6</td><td>1%</td></tr>
<tr><td>Seconds per year</td><td>31,536,000</td><td>~π × 10^7</td><td>&lt;1%</td></tr>
<tr><td>Hours per month</td><td>730</td><td>730</td><td>0</td></tr>
<tr><td>1 Gbps</td><td>125 MB/s</td><td>~100 MB/s usable</td><td>see <a href="#/lesson/bits-bytes-units">bits &amp; bytes</a></td></tr></table>
<p>Look at how the error grows with the power of 2. Calling a KiB "a thousand bytes" is 2.4% off, and calling a TiB 10^12 bytes is 10% off. That's fine for a napkin and not fine for a disk quota.</p>
<p>From these constants come the rates that you'll need every week, because product people talk in requests per day and servers work in requests per second:</p>
<pre>1M req/day   = 1,000,000 / 86,400    ≈ 11.6  ≈ 12 req/s average
1B req/month = 1,000,000,000 / 2.63M ≈ 380   ≈ 400 req/s average
1 req/s      ≈ 86,400/day ≈ 2.6M/month ≈ 31.5M/year
100 req/s    ≈ 8.6M/day   ≈ 260M/month</pre>
<p>The first line surprises most people. A million requests a day sounds like a lot, and it's about a dozen per second.</p>
<p>Should you plan for a dozen per second, then? No, because nobody sends requests evenly around the clock.</p>`,
        he: `<p>כמעט כל הערכה היא שרשרת של הכפלות, ואותם קבועים בודדים מופיעים בכולן. אם אתה יודע אותם בעל פה, אתה אף פעם לא צריך לעצור ולחפש. העמודה "ערך למפית" היא זו שכדאי לזכור, והעמודה האחרונה אומרת כמה עולה לך העיגול:</p>
<table><tr><th>קבוע</th><th>מדויק</th><th>ערך למפית</th><th>טעות</th></tr>
<tr><td>2^10 (KiB)</td><td>1,024</td><td>10^3</td><td>2.4%</td></tr>
<tr><td>2^20 (MiB)</td><td>1,048,576</td><td>10^6</td><td>5%</td></tr>
<tr><td>2^30 (GiB)</td><td>1,073,741,824</td><td>10^9</td><td>7%</td></tr>
<tr><td>2^40 (TiB)</td><td>1,099,511,627,776</td><td>10^12</td><td>10%</td></tr>
<tr><td>שניות ביום</td><td>86,400</td><td>~10^5</td><td>16%</td></tr>
<tr><td>שניות בחודש (ממוצע)</td><td>2,629,800</td><td>~2.6 × 10^6</td><td>1%</td></tr>
<tr><td>שניות בשנה</td><td>31,536,000</td><td>~π × 10^7</td><td>&lt;1%</td></tr>
<tr><td>שעות בחודש</td><td>730</td><td>730</td><td>0</td></tr>
<tr><td>1 Gbps</td><td>125 MB/s</td><td>~100 MB/s בפועל</td><td>ראה <a href="#/lesson/bits-bytes-units">ביטים ובייטים</a></td></tr></table>
<p>ראה איך הטעות גדלה עם החזקה של 2. לקרוא ל-KiB "אלף בייטים" זו טעות של 2.4%, ולקרוא ל-TiB בשם <code>10^12</code> בייטים זו כבר טעות של 10%. זה בסדר למפית, ולא בסדר ל-quota של דיסק.</p>
<p>מהקבועים האלה יוצאים הקצבים שתצטרך כל שבוע, כי אנשי מוצר מדברים בבקשות ליום, ושרתים עובדים בבקשות לשנייה:</p>
<pre>1M req/day   = 1,000,000 / 86,400    ≈ 11.6  ≈ 12 req/s average
1B req/month = 1,000,000,000 / 2.63M ≈ 380   ≈ 400 req/s average
1 req/s      ≈ 86,400/day ≈ 2.6M/month ≈ 31.5M/year
100 req/s    ≈ 8.6M/day   ≈ 260M/month</pre>
<p>השורה הראשונה מפתיעה את רוב האנשים. מיליון בקשות ביום נשמע הרבה, וזה בערך תריסר בשנייה.</p>
<p>אז לתכנן לתריסר בשנייה? לא, כי אף אחד לא שולח בקשות באופן אחיד לאורך כל היממה.</p>`
      }
    },
    {
      h: { en: "Averages lie: the peak-to-average factor", he: "ממוצעים משקרים: ה-peak factor" },
      body: {
        en: `<p>Traffic follows people. It's quiet at 4 am, busy at lunch, and it jumps when a push notification goes out. "1M requests a day" is never 12 req/s all day. You size the system for the <strong>peak</strong>, so you multiply the average by a peak factor, and the factor depends on who sends the traffic:</p>
<table><tr><th>Traffic shape</th><th>Peak ÷ average</th></tr>
<tr><td>Global B2B API, many time zones</td><td>~1.5-2×</td></tr>
<tr><td>Consumer app in one country</td><td>~2-4×</td></tr>
<tr><td>Batch-driven (nightly jobs, cron at :00)</td><td>~5-10×</td></tr>
<tr><td>Events: ticket sales, Black Friday, TV ads</td><td>10× and more</td></tr></table>
<p>If a similar service already exists, don't guess the factor, measure it. This Prometheus query divides the busiest 5 minutes of the last day by the daily mean:</p>
<pre>max_over_time(sum(rate(http_requests_total[5m]))[1d:5m])
  /
avg_over_time(sum(rate(http_requests_total[5m]))[1d:5m])</pre>
<p>The two halves are the same expression. Only <code>max_over_time</code> and <code>avg_over_time</code> differ, so the result is exactly "peak divided by average".</p>
<blockquote>💡 Real world: the cron trap. A fleet of 2,000 agents that "report once an hour" averages 0.56 req/s. If they all fire at minute :00, the server sees 2,000 requests in the first second, which is a peak factor of 3,600. Adding random jitter to the schedule is the cheapest capacity you will ever buy.</blockquote>
<p>Constants and a peak factor cover the arithmetic. But what do you do when the question itself contains things you don't know?</p>`,
        he: `<p>הטראפיק הולך אחרי בני אדם. הוא שקט ב-4 לפנות בוקר, עמוס בצהריים, וקופץ כשיוצא push notification. "מיליון בקשות ביום" אף פעם לא אומר 12 req/s לאורך כל היום. את המערכת מתכננים ל<strong>שיא</strong>, ולכן מכפילים את הממוצע ב-peak factor, והוא תלוי במי ששולח את הטראפיק:</p>
<table><tr><th>צורת הטראפיק</th><th>שיא חלקי ממוצע</th></tr>
<tr><td>API גלובלי של B2B, הרבה אזורי זמן</td><td>פי 1.5-2 בערך</td></tr>
<tr><td>אפליקציה לצרכנים במדינה אחת</td><td>פי 2-4 בערך</td></tr>
<tr><td>מונע batch (jobs לילתיים, cron בדקה 00)</td><td>פי 5-10 בערך</td></tr>
<tr><td>אירועים: מכירת כרטיסים, Black Friday, פרסומת בטלוויזיה</td><td>פי 10 ויותר</td></tr></table>
<p>אם כבר קיים שירות דומה, אל תנחש את הגורם הזה, מדוד אותו. השאילתה הזו ב-Prometheus מחלקת את 5 הדקות הכי עמוסות ביממה האחרונה בממוצע היומי:</p>
<pre>max_over_time(sum(rate(http_requests_total[5m]))[1d:5m])
  /
avg_over_time(sum(rate(http_requests_total[5m]))[1d:5m])</pre>
<p>שני החצאים הם אותו ביטוי. רק <code>max_over_time</code> ו-<code>avg_over_time</code> שונים, ולכן התוצאה היא בדיוק "שיא חלקי ממוצע".</p>
<blockquote>💡 מהשטח: המלכודת של cron. צי של 2,000 agents ש"מדווחים פעם בשעה" נותן ממוצע של 0.56 req/s. אם כולם יורים בדקה 00, השרת רואה 2,000 בקשות בשנייה הראשונה, כלומר peak factor של 3,600. להוסיף jitter אקראי לתזמון זה ה-capacity הכי זול שתקנה אי פעם.</blockquote>
<p>הקבועים וה-peak factor מכסים את החשבון. אבל מה עושים כשבשאלה עצמה יש דברים שאתה לא יודע?</p>`
      }
    },
    {
      h: { en: "Break the question into guesses you can make", he: "לפרק את השאלה לניחושים שאפשר לנחש" },
      body: {
        en: `<p>The physicist Enrico Fermi famously estimated the number of piano tuners in Chicago. Nobody knows that number, so he broke it into factors he <em>could</em> guess: people → households → pianos → tunings per year → tunings per tuner. Some guesses come out too high and some too low, the errors partly cancel, and the product is usually within 2-3× of the truth.</p>
<p>Infrastructure questions break up the same way. In each of these formulas, every factor is something that you can ask, measure or guess:</p>
<pre>requests/day = users × active share × sessions/user × requests/session
bytes/day    = requests/day × bytes/request
storage      = bytes/day × retention days × replicas ÷ compression</pre>
<p>The method is simple, and it still goes wrong in familiar ways. Four rules keep the napkin honest:</p>
<ul><li><strong>Round every factor to 1 significant figure</strong> (1, 2, 3 or 5 × a power of 10). 86,400 becomes 10^5, and 1,157 becomes 1,000. Precision you don't have only hides the factor that matters.</li>
<li><strong>Write the units next to every number.</strong> Half of all napkin mistakes are bits vs bytes, per second vs per day, or GiB vs GB.</li>
<li><strong>Say the answer as a range or an order of magnitude:</strong> "a few thousand req/s at peak", "tens of TB per year".</li>
<li><strong>Find the dominant term.</strong> If egress costs $5,000 and compute $1,700, arguing about the 10% CPU headroom is wasted time.</li></ul>
<p>That last pair of numbers isn't random. It is where our meeting is about to end up.</p>`,
        he: `<p>הפיזיקאי אנריקו פרמי העריך פעם כמה מכווני פסנתרים יש בשיקגו. את המספר הזה אף אחד לא יודע, ולכן הוא פירק אותו לגורמים שהוא <em>כן</em> יכול לנחש: אנשים ← משקי בית ← פסנתרים ← כיוונים בשנה ← כיוונים למכוון. חלק מהניחושים גבוהים מדי וחלק נמוכים מדי, הטעויות מבטלות חלקית זו את זו, והמכפלה בדרך כלל נופלת בטווח של פי 2-3 מהאמת.</p>
<p>שאלות תשתית מתפרקות באותה צורה. בכל אחת מהנוסחאות האלה, כל גורם הוא משהו שאפשר לשאול, למדוד או לנחש:</p>
<pre>requests/day = users × active share × sessions/user × requests/session
bytes/day    = requests/day × bytes/request
storage      = bytes/day × retention days × replicas ÷ compression</pre>
<p>השיטה פשוטה, ועדיין היא משתבשת בדרכים מוכרות. ארבעה כללים שומרים על המפית ישרה:</p>
<ul><li><strong>מעגלים כל גורם לספרה משמעותית אחת</strong> (1, 2, 3 או 5 כפול חזקה של 10). 86,400 הופך ל-<code>10^5</code>, ו-1,157 הופך ל-1,000. דיוק שאין לך רק מסתיר את הגורם שבאמת משנה.</li>
<li><strong>כותבים יחידות ליד כל מספר.</strong> חצי מהטעויות על מפית הן ביטים מול בייטים, לשנייה מול ליום, או GiB מול GB.</li>
<li><strong>אומרים את התשובה כטווח או כסדר גודל:</strong> "כמה אלפי req/s בשיא", "עשרות TB בשנה".</li>
<li><strong>מוצאים את האיבר הדומיננטי.</strong> אם ה-egress עולה $5,000 וה-compute עולה $1,700, ויכוח על 10% headroom ב-CPU הוא בזבוז זמן.</li></ul>
<p>זוג המספרים האחרון לא אקראי. לשם הישיבה שלנו עומדת להגיע.</p>`
      }
    },
    {
      h: { en: "Worked example: from users to pods, nodes, storage and dollars", he: "דוגמה מחושבת: ממשתמשים ל-Pod-ים, nodes, אחסון ודולרים" },
      body: {
        en: `<p>Back to the new API. You ask four questions and get four answers: 2M daily active users, ~50 requests each per day, responses of ~20 KB, and one ~500-byte log line per request. You also have one measurement. A load test showed that one pod (1 vCPU, 2 GiB) handles 250 req/s within the p99 SLO.</p>
<p>That's enough for the whole chain. Go down it step by step, and notice that each step uses the result of an earlier one:</p>
<pre>1. Traffic
   2M users × 50 req          = 100M req/day
   100M / 86,400 s            ≈ 1,157 ≈ 1,200 req/s average
   × peak factor 3            ≈ 3,500 req/s at peak

2. Pods
   3,500 / 250 req/s per pod  = 14 pods at 100%
   run at ~65%: 14 / 0.65     ≈ 21.5 → 22 pods (22 vCPU, 44 GiB)

3. Nodes (8 vCPU / 32 GiB, ~7 vCPU allocatable after system + DaemonSets)
   22 / 7                     ≈ 3.1 → 4 nodes
   survive losing 1 of 3 AZs: 2 per AZ = 6 nodes (4 left if an AZ dies)

4. Bandwidth
   3,500 req/s × 20 KB        = 70 MB/s ≈ 560 Mbps at peak
   100M × 20 KB               = 2 TB/day ≈ 60 TB/month egress

5. Logs
   100M × 500 B               = 50 GB/day raw
   hot search, 30 days × 2 replicas = 50 × 30 × 2 = 3 TB
   archive, ~10× compression  ≈ 5 GB/day ≈ 1.8 TB/year

6. Dollars (illustrative AWS on-demand prices, 2026)
   nodes:  6 × $0.384/h × 730 h ≈ $1,700/month
   egress: 10 TB × $0.09 + 40 TB × $0.085 + 10 TB × $0.07
         = $900 + $3,400 + $700 = $5,000/month</pre>
<p>Three of these steps contain a decision and not only arithmetic. The pods run at ~65%, because a pod at 100% has no room for a burst. The nodes went from 4 to 6, because losing one availability zone must leave enough of them. And the logs are counted twice, once for the searchable copy and once for the cheap archive.</p>
<p>Now look at the last block. <strong>Egress costs about 3× the compute</strong>, and you would never have seen it if you had stopped at "22 pods". The right next step isn't tuning pods. It is a CDN, compression or smaller payloads. The money side has a lesson of its own, <a href="#/lesson/math-cost-arithmetic">cost arithmetic</a>.</p>
<p>It's a nice result, and it hangs on a chain in which one wrong factor ruins everything. How would you know?</p>`,
        he: `<p>נחזור ל-API החדש. אתה שואל ארבע שאלות ומקבל ארבע תשובות: 2M משתמשים פעילים ביום, כל אחד שולח ~50 בקשות ביום, תשובות של ~20 KB, ושורת לוג אחת של ~500 בייט לכל בקשה. יש לך גם מדידה אחת. Load test הראה ש-Pod אחד (1 vCPU, 2 GiB) מחזיק 250 req/s בתוך ה-SLO של p99.</p>
<p>זה מספיק לכל השרשרת. רד בה צעד אחר צעד, ושים לב שכל צעד משתמש בתוצאה של צעד קודם:</p>
<pre>1. Traffic
   2M users × 50 req          = 100M req/day
   100M / 86,400 s            ≈ 1,157 ≈ 1,200 req/s average
   × peak factor 3            ≈ 3,500 req/s at peak

2. Pods
   3,500 / 250 req/s per pod  = 14 pods at 100%
   run at ~65%: 14 / 0.65     ≈ 21.5 → 22 pods (22 vCPU, 44 GiB)

3. Nodes (8 vCPU / 32 GiB, ~7 vCPU allocatable after system + DaemonSets)
   22 / 7                     ≈ 3.1 → 4 nodes
   survive losing 1 of 3 AZs: 2 per AZ = 6 nodes (4 left if an AZ dies)

4. Bandwidth
   3,500 req/s × 20 KB        = 70 MB/s ≈ 560 Mbps at peak
   100M × 20 KB               = 2 TB/day ≈ 60 TB/month egress

5. Logs
   100M × 500 B               = 50 GB/day raw
   hot search, 30 days × 2 replicas = 50 × 30 × 2 = 3 TB
   archive, ~10× compression  ≈ 5 GB/day ≈ 1.8 TB/year

6. Dollars (illustrative AWS on-demand prices, 2026)
   nodes:  6 × $0.384/h × 730 h ≈ $1,700/month
   egress: 10 TB × $0.09 + 40 TB × $0.085 + 10 TB × $0.07
         = $900 + $3,400 + $700 = $5,000/month</pre>
<p>בשלושה מהצעדים האלה יש החלטה ולא רק חשבון. ה-Pod-ים רצים ב-65% בערך, כי ל-Pod שנמצא ב-100% אין מקום לפרץ. ה-nodes עלו מ-4 ל-6, כי אחרי נפילה של availability zone אחד צריכים להישאר מספיק. והלוגים נספרים פעמיים, פעם לעותק שאפשר לחפש בו ופעם לארכיון הזול.</p>
<p>עכשיו הסתכל על הבלוק האחרון. <strong>ה-egress עולה בערך פי 3 מה-compute</strong>, ולא היית רואה את זה אם היית עוצר ב-"22 Pod-ים". הצעד הנכון הבא הוא לא לכוונן Pod-ים, אלא CDN, דחיסה או payloads קטנים יותר. לצד הכספי יש שיעור משלו, <a href="#/lesson/math-cost-arithmetic">חשבון עלויות</a>.</p>
<p>תוצאה יפה, והיא תלויה בשרשרת שבה גורם אחד שגוי הורס הכל. איך תדע?</p>`
      }
    },
    {
      h: { en: "Check it by a second, independent path", he: "לבדוק בדרך שנייה ובלתי תלויה" },
      body: {
        en: `<p>Reach the same number again, from different inputs. The word "different" matters. For example, 1,157 req/s × 2.6M s/month ≈ 3.0B requests a month, and 100M/day × 30 = 3.0B as well. They agree, but both started from the same guess, so this only checks the arithmetic. A real second path brings new information, and there are three good places to find it:</p>
<ul><li><strong>A similar service.</strong> The load balancer of an existing service shows 800 req/s for 1.5M users, so 2M users ≈ 1,100 req/s. Our chain said 1,157. Now two different sources agree.</li>
<li><strong>The bill.</strong> If your estimate says 60 TB/month of egress, last month's bill for a similar service should show a number of that order.</li>
<li><strong>Physics.</strong> 560 Mbps at peak fits comfortably on any cloud NIC. 56 Gbps would not fit on an ordinary instance, and would force a different design.</li></ul>
<p>If the two paths disagree by more than ~3×, one of your factors is wrong. Find it before you present the number, and don't average the two. SRE teams call this habit <em>non-abstract large system design</em>: every box in the diagram gets a real number of machines and bytes.</p>
<blockquote>⚠️ Production tip: write the estimate down with its assumptions ("50 req/user/day, 20 KB, peak 3×") in the design doc. When reality differs in six months, you will know exactly which assumption broke instead of arguing about the whole number.</blockquote>
<p>So this is what you say in the meeting: "At peak it's a few thousand requests per second, about twenty pods on six nodes. The servers are around $1,700 a month, and the traffic out is around $5,000, so let's talk about a CDN." It took five minutes, and the discussion moved to the thing that matters.</p>
<p>Remember the order: decompose, round, multiply by the peak, check by a second path. This estimate is for day one. What happens when the two million become five is the subject of <a href="#/lesson/math-growth-forecasting">growth and forecasting</a>.</p>`,
        he: `<p>מגיעים לאותו מספר שוב, מקלטים אחרים. המילה "אחרים" חשובה. לדוגמה, 1,157 req/s כפול 2.6 מיליון שניות בחודש נותן בערך 3 מיליארד בקשות בחודש, וגם 100M ביום כפול 30 נותן 3 מיליארד. המספרים מסכימים, אבל שניהם התחילו מאותו ניחוש, ולכן זה בודק רק את החשבון. דרך שנייה אמיתית מביאה מידע חדש, ויש שלושה מקומות טובים למצוא אותו:</p>
<ul><li><strong>שירות דומה.</strong> ה-Load Balancer של שירות קיים מראה 800 req/s עבור 1.5M משתמשים, אז ל-2M משתמשים זה בערך 1,100 req/s. השרשרת שלנו אמרה 1,157. עכשיו שני מקורות שונים מסכימים.</li>
<li><strong>החשבונית.</strong> אם ההערכה שלך אומרת 60 TB בחודש של egress, החשבונית של החודש שעבר לשירות דומה צריכה להראות מספר באותו סדר גודל.</li>
<li><strong>הפיזיקה.</strong> 560 Mbps בשיא נכנס בנוחות בכל כרטיס רשת בענן. 56 Gbps לא היה נכנס ב-instance רגיל, והיה מכריח תכנון אחר.</li></ul>
<p>אם שתי הדרכים רחוקות זו מזו ביותר מפי 3 בערך, אחד הגורמים שלך שגוי. מצא אותו לפני שאתה מציג את המספר, ואל תעשה ממוצע בין השתיים. צוותי SRE קוראים להרגל הזה <em>non-abstract large system design</em>: כל קופסה בדיאגרמה מקבלת מספר אמיתי של מכונות ובייטים.</p>
<blockquote>⚠️ טיפ לפרודקשן: כתוב את ההערכה יחד עם ההנחות שלה ("50 בקשות למשתמש ביום, 20 KB, שיא פי 3") ב-design doc. כשהמציאות תהיה שונה בעוד חצי שנה, תדע בדיוק איזו הנחה נשברה, במקום להתווכח על המספר כולו.</blockquote>
<p>אז זה מה שאתה אומר בישיבה: "בשיא אלה כמה אלפי בקשות בשנייה, בערך עשרים Pod-ים על שישה nodes. השרתים עולים סביב $1,700 בחודש, והתעבורה החוצה סביב $5,000, אז בואו נדבר על CDN." זה לקח חמש דקות, והדיון עבר לדבר שבאמת משנה.</p>
<p>זכור את הסדר: לפרק, לעגל, להכפיל בשיא, לבדוק בדרך שנייה. ההערכה הזו היא ליום הראשון. מה קורה כששני המיליון הופכים לחמישה? על זה השיעור <a href="#/lesson/math-growth-forecasting">גדילה ותחזיות</a>.</p>`
      }
    }
  ],
  diagram: `  users ──► req/day ──► avg req/s ──► peak req/s ──► pods ──► nodes ──► $
   2M   ×50   100M  ÷86,400  1,200   ×3    3,500  ÷250÷0.65  22   ÷7, AZs  6

                req/day ──► bytes/day ──► storage/retention ──► $
                 100M   ×20KB   2 TB/day   ×30 days   60 TB/mo  ×$/GB

  check: a 2nd independent path must land within ~3x`,
  handsOn: [
    { cmd: "python3 -c \"print(100e6/86400, 100e6/86400*3/250/0.65)\"", what: { en: "Average req/s for 100M requests/day, then pods needed at peak factor 3, 250 req/s per pod and 65% target utilization.", he: "req/s ממוצע ל-100M בקשות ביום, ואז כמה Pod-ים צריך עם peak factor של 3, 250 req/s ל-Pod ויעד ניצול של 65%." } },
    { cmd: "awk '{print $4}' access.log | cut -c14-18 | sort | uniq -c | sort -rn | head -3", what: { en: "From a combined-format access log, count requests per minute (HH:MM) and show the busiest minutes: your real peak, not a guess.", he: "מתוך access log בפורמט combined, לספור בקשות לכל דקה (HH:MM) ולהציג את הדקות העמוסות ביותר: השיא האמיתי שלך, לא ניחוש." } },
    { cmd: "awk '{n++; b+=$10} END {printf \"%d req, avg %.1f KB, %.2f GB total\\n\", n, b/n/1024, b/1e9}' access.log", what: { en: "Average response size and total bytes from the access log ($10 is the bytes field in the combined format): the 'bytes per request' factor for your napkin.", he: "גודל תשובה ממוצע וסך הבייטים מתוך ה-access log (שדה 10 הוא הבייטים בפורמט combined): הגורם של bytes per request למפית שלך." } },
    { cmd: "kubectl get nodes -o custom-columns=NAME:.metadata.name,CPU:.status.allocatable.cpu,MEM:.status.allocatable.memory", what: { en: "Allocatable (not raw) CPU and memory per node: the number to divide by when you turn pods into nodes.", he: "ה-CPU והזיכרון ה-allocatable (לא הגולמיים) בכל node: המספר שמחלקים בו כשהופכים Pod-ים ל-nodes." } }
  ],
  mnemonic: {
    en: "\"A day is 10^5, a month is 2.6 M, a million a day is a dozen a second.\" Then: decompose, round to one digit, multiply by the peak, check by a second path.",
    he: "\"יום זה 10^5, חודש זה 2.6 מיליון, מיליון ביום זה תריסר בשנייה.\" ואז: לפרק, לעגל לספרה אחת, להכפיל בשיא, ולבדוק בדרך שנייה."
  },
  pitfalls: [
    { en: "Sizing from the daily average. 12 req/s average can be 60 req/s at 9 pm; always multiply by a measured peak factor.", he: "לתכנן לפי הממוצע היומי. ממוצע של 12 req/s יכול להיות 60 req/s בתשע בערב. תמיד מכפילים ב-peak factor שנמדד." },
    { en: "Mixing bits and bytes or GB and GiB in the middle of a chain. Write the unit next to every number; 8× errors hide there.", he: "לערבב ביטים ובייטים, או GB ו-GiB, באמצע השרשרת. כותבים יחידה ליד כל מספר; שם מסתתרות טעויות של פי 8." },
    { en: "False precision: '3,472.2 req/s' sounds rigorous but the inputs were guesses. One significant figure, stated as a range.", he: "דיוק מזויף: \"3,472.2 req/s\" נשמע רציני, אבל הקלטים היו ניחושים. ספרה משמעותית אחת, ומציגים כטווח." },
    { en: "Forgetting the hidden multipliers: replicas (×2-3), indexes and overhead (×1.5), headroom (÷0.65), AZ failure, retention.", he: "לשכוח את המכפילים הנסתרים: replicas (פי 2-3), אינדקסים ו-overhead (פי 1.5), headroom (חלקי 0.65), נפילת AZ, ו-retention." }
  ],
  interview: [
    {
      q: { en: "Estimate the storage needed for one year of logs for a service doing 5,000 req/s average with 1 KB per log line.", he: "תעריך כמה אחסון צריך לשנה של לוגים, לשירות שעושה 5,000 req/s בממוצע עם 1 KB לשורת לוג." },
      a: { en: "5,000 × 1 KB = 5 MB/s. × 86,400 ≈ 432 GB/day, call it ~400-450 GB. × 365 ≈ 160 TB/year raw. With ~10× compression in object storage, ~16 TB/year; a searchable hot tier with 2 replicas for 30 days is 432 × 30 × 2 ≈ 26 TB. Then sanity-check: does today's log cluster ingest about 400 GB/day? If it shows 40, the log-line size or rate assumption is off.", he: "5,000 × 1 KB = 5 MB/s. כפול 86,400 זה ≈ 432 GB ביום, נגיד ~400-450 GB. כפול 365 זה ≈ 160 TB בשנה, גולמי. עם דחיסה של בערך פי 10 ב-object storage, זה ~16 TB בשנה. שכבה חמה עם חיפוש, 2 replicas ל-30 יום, זה 432 × 30 × 2 ≈ 26 TB. ואז בדיקת שפיות: האם ה-cluster של הלוגים היום קולט בערך 400 GB ביום? אם הוא מראה 40, ההנחה על גודל השורה או על הקצב שגויה." }
    },
    {
      q: { en: "Why round to one significant figure instead of keeping the exact numbers?", he: "למה לעגל לספרה משמעותית אחת במקום לשמור על המספרים המדויקים?" },
      a: { en: "Because the inputs (users, requests per user, peak factor) are guesses that are often off by 2×. Extra digits create false confidence and slow the math down. One digit keeps the calculation mental, makes the dominant term obvious, and the result is still good enough to choose between designs that differ by 10×.", he: "כי הקלטים (משתמשים, בקשות למשתמש, peak factor) הם ניחושים שהרבה פעמים טועים פי 2. ספרות נוספות יוצרות ביטחון מזויף ומאטות את החשבון. ספרה אחת משאירה את החישוב בראש, מבליטה את האיבר הדומיננטי, והתוצאה עדיין מספיק טובה כדי לבחור בין תכנונים שנבדלים פי 10." }
    }
  ],
  quiz: [
    {
      q: { en: "A service gets 1 million requests per day. What is the average rate?", he: "שירות מקבל מיליון בקשות ביום. מה הקצב הממוצע?" },
      options: [
        { en: "~1 req/s", he: "~1 req/s" },
        { en: "~12 req/s", he: "~12 req/s" },
        { en: "~120 req/s", he: "~120 req/s" },
        { en: "~1,000 req/s", he: "~1,000 req/s" }
      ],
      answer: 1,
      explain: { en: "1,000,000 / 86,400 ≈ 11.6 req/s. A million a day sounds big but is a dozen per second, before the peak factor.", he: "1,000,000 / 86,400 ≈ 11.6 req/s. מיליון ביום נשמע הרבה, אבל זה תריסר בשנייה, לפני ה-peak factor." }
    },
    {
      q: { en: "Using 10^9 for a GiB introduces roughly what error?", he: "להשתמש ב-10^9 במקום GiB יוצר טעות של בערך כמה?" },
      options: [
        { en: "0.1%", he: "0.1%" },
        { en: "~7%", he: "~7%" },
        { en: "~24%", he: "~24%" },
        { en: "Exactly 0; they are equal", he: "בדיוק 0, הם שווים" }
      ],
      answer: 1,
      explain: { en: "2^30 = 1,073,741,824, about 7% more than 10^9. The gap grows with each power: 2.4% for KiB, 10% for TiB.", he: "2^30 = 1,073,741,824, בערך 7% יותר מ-10^9. הפער גדל עם כל חזקה: 2.4% ל-KiB, ו-10% ל-TiB." }
    },
    {
      q: { en: "Average 1,200 req/s, peak factor 3, one pod handles 250 req/s, target utilization 65%. How many pods?", he: "ממוצע של 1,200 req/s, peak factor של 3, Pod אחד מחזיק 250 req/s, יעד ניצול של 65%. כמה Pod-ים?" },
      options: [
        { en: "5", he: "5" },
        { en: "8", he: "8" },
        { en: "~22", he: "~22" },
        { en: "~60", he: "~60" }
      ],
      answer: 2,
      explain: { en: "1,200 × 3 = 3,600 req/s at peak. 3,600 / 250 = 14.4 pods at 100%. 14.4 / 0.65 ≈ 22. 5 is the average-based answer with no headroom.", he: "1,200 × 3 = 3,600 req/s בשיא. 3,600 / 250 = 14.4 Pod-ים ב-100%. 14.4 / 0.65 ≈ 22. התשובה 5 היא מה שיוצא מהממוצע בלי headroom." }
    },
    {
      q: { en: "Your bottom-up estimate says 50 TB/month of egress; a similar service's bill shows 4 TB. What now?", he: "ההערכה שלך מלמטה למעלה אומרת 50 TB בחודש של egress, והחשבונית של שירות דומה מראה 4 TB. מה עכשיו?" },
      options: [
        { en: "Average the two and use 27 TB", he: "לעשות ממוצע ולהשתמש ב-27 TB" },
        { en: "Trust the estimate; bills are often wrong", he: "לסמוך על ההערכה, החשבוניות טועות הרבה" },
        { en: "Find which factor is off (payload size, cache/CDN hit rate, request count) before using either number", he: "למצוא איזה גורם שגוי (גודל payload, אחוז hit ב-cache או ב-CDN, מספר בקשות) לפני שמשתמשים באחד המספרים" },
        { en: "Ignore it; 12× is within napkin error", he: "להתעלם, פי 12 זה בתוך טעות המפית" }
      ],
      answer: 2,
      explain: { en: "Two independent paths that disagree by more than ~3× mean an assumption is wrong. Often it is a CDN absorbing most bytes or compressed responses. Find the factor; don't average.", he: "שתי דרכים בלתי תלויות שלא מסכימות ביותר מפי 3 בערך אומרות שהנחה כלשהי שגויה. הרבה פעמים זה CDN שסופג את רוב הבייטים, או תשובות דחוסות. מוצאים את הגורם, לא עושים ממוצע." }
    }
  ],
  playground: "mathcalc",
  related: ["latency-numbers", "bits-bytes-units", "perf-throughput-capacity-latency", "rel-capacity-planning", "math-growth-forecasting", "math-cost-arithmetic"]
});

/* ============================== GROWTH FORECASTING ============================== */
INFRA.lessons.push({
  id: "math-growth-forecasting",
  track: "math",
  order: 2,
  icon: "📈",
  level: 2,
  minutes: 13,
  title: { en: "Growth and forecasting: when will we run out?", he: "גדילה ותחזיות: מתי ייגמר לנו המקום?" },
  tldr: {
    en: "Decide first whether a resource grows linearly (GB per day) or compounds (% per month): 10% a month is 3.1× a year and doubles every ~7 months (rule of 70). Compute time-to-full, subtract the lead time to get more capacity plus a safety margin, and that is the day you must act.",
    he: "קודם מחליטים אם המשאב גדל לינארית (GB ליום) או בריבית דריבית (% לחודש): 10% בחודש זה פי 3.1 בשנה, והכפלה כל ~7 חודשים (כלל ה-70). מחשבים זמן עד מלא, מורידים את ה-lead time להשגת קיבולת נוספת ומרווח ביטחון, וזה היום שבו חייבים לפעול."
  },
  intro: {
    en: `<p>The disk graph of the main database looks calm. It climbs a little every week, and a straight line drawn on it says there's room for more than two years. You close the tab. Sixteen months later the volume is full, and the project that was supposed to fix it takes six months.</p>
<p>The graph wasn't wrong. It showed growth by percentage, and the line you drew was for growth by a fixed amount. In this lesson you'll learn to tell the two apart, to say in seconds how long until something doubles, and to compute the date that really matters: not the day the disk is full, but the last day on which you can still start. You'll also do it in Prometheus and in a few lines of awk or Python.</p>`,
    he: `<p>גרף הדיסק של ה-database הראשי נראה רגוע. הוא מטפס קצת כל שבוע, וקו ישר שמותחים עליו אומר שיש מקום ליותר משנתיים. אתה סוגר את הטאב. שישה עשר חודשים אחר כך ה-volume מלא, והפרויקט שהיה אמור לפתור את זה לוקח חצי שנה.</p>
<p>הגרף לא טעה. הוא הראה גדילה באחוזים, והקו שציירת עליו מתאים לגדילה בכמות קבועה. בשיעור הזה תלמד להבדיל בין השתיים, להגיד תוך שניות תוך כמה זמן משהו מוכפל, ולחשב את התאריך שבאמת חשוב: לא היום שבו הדיסק מלא, אלא היום האחרון שבו עוד אפשר להתחיל. תעשה את זה גם ב-Prometheus, וגם בכמה שורות של awk או Python.</p>`
  },
  analogy: {
    en: "Driving on a highway with the fuel light on. A linear driver asks 'how many km per liter?' and divides. But if the car burns more fuel the further you go (a growing trailer of passengers), the tank empties far sooner than the dashboard estimate. And knowing you run dry in 80 km is useless if the next gas station is 100 km away: you had to decide at the previous exit.",
    he: "נוסעים בכביש עם נורת דלק דולקת. נהג לינארי שואל \"כמה ק\"מ לליטר?\" ומחלק. אבל אם האוטו שורף יותר דלק ככל שנוסעים (נגרר שמתמלא בנוסעים), המיכל מתרוקן הרבה לפני ההערכה של לוח המחוונים. ולדעת שהדלק נגמר בעוד 80 ק\"מ לא שווה כלום אם תחנת הדלק הבאה בעוד 100 ק\"מ: היית צריך להחליט ביציאה הקודמת."
  },
  sections: [
    {
      h: { en: "Linear or compound? Ask what drives the growth", he: "לינארי או ריבית דריבית? תשאל מה מניע את הגדילה" },
      body: {
        en: `<p>A forecast begins with one decision, the shape of the growth. You can't read it off the chart, because over a few weeks all shapes look like a line. It comes from the cause: ask what makes the number go up. The middle column has the formula, and the last one helps you recognize your case:</p>
<table><tr><th>Shape</th><th>Formula</th><th>Typical drivers</th></tr>
<tr><td><strong>Linear</strong>: same amount per period</td><td><code>U(t) = U0 + r × t</code></td><td>Disk of a DB whose write rate is flat, logs at constant traffic, backups with fixed retention until it fills</td></tr>
<tr><td><strong>Compound</strong>: same <em>percentage</em> per period</td><td><code>U(t) = U0 × (1 + g)^t</code></td><td>Traffic of a growing product, data when both users and data per user grow, anything tied to customer count</td></tr>
<tr><td><strong>Plateau</strong></td><td>flat after retention</td><td>Logs or metrics with a fixed retention: storage = daily ingest × retention days</td></tr></table>
<p>The <em>compound</em> row is the one that fools people. Take a database that stores everything forever, fed by traffic that grows 5% a month. Every day adds a bit more than the day before, so it grows in a compound way, even though each day's chart looks like a straight line.</p>
<p>How much does the difference matter? Before you look, guess what 10% a month adds up to in a year:</p>
<pre>monthly growth  ×12 months         yearly multiplier
 2%             1.02^12 = 1.27     +27%
 3%             1.03^12 = 1.43     +43%
 5%             1.05^12 = 1.80     +80%
10%             1.10^12 = 3.14     +214%   (not +120%!)</pre>
<p>If you guessed 120%, you added where you should have multiplied. Each month's 10% is taken from a bigger number than the month before, and a year of that is more than three times the starting point.</p>
<p>Nobody computes twelfth powers in a meeting. There's a shortcut.</p>`,
        he: `<p>תחזית מתחילה בהחלטה אחת, הצורה של הגדילה. אי אפשר לקרוא אותה מהגרף, כי לאורך כמה שבועות כל הצורות נראות כמו קו. היא נגזרת מהסיבה: שאל מה גורם למספר לעלות. בעמודה האמצעית נמצאת הנוסחה, והאחרונה עוזרת לזהות את המקרה שלך:</p>
<table><tr><th>צורה</th><th>נוסחה</th><th>מה מניע אותה בדרך כלל</th></tr>
<tr><td><strong>לינארית</strong>: אותה כמות בכל תקופה</td><td><code>U(t) = U0 + r × t</code></td><td>דיסק של DB שקצב הכתיבה אליו קבוע, לוגים בטראפיק קבוע, גיבויים עם retention קבוע עד שהם מתמלאים</td></tr>
<tr><td><strong>ריבית דריבית</strong>: אותו <em>אחוז</em> בכל תקופה</td><td><code>U(t) = U0 × (1 + g)^t</code></td><td>טראפיק של מוצר שגדל, דאטה כשגם המשתמשים וגם הדאטה לכל משתמש גדלים, כל מה שקשור למספר הלקוחות</td></tr>
<tr><td><strong>רוויה (plateau)</strong></td><td>שטוח אחרי ה-retention</td><td>לוגים או מטריקות עם retention קבוע: אחסון = קליטה יומית × ימי retention</td></tr></table>
<p>השורה של <em>ריבית דריבית</em> היא זו שמטעה אנשים. קח database ששומר הכל לנצח, ומוזן מטראפיק שגדל ב-5% בחודש. כל יום מוסיף קצת יותר מהיום שלפניו, ולכן הוא גדל בריבית דריבית, למרות שהגרף של כל יום בנפרד נראה כמו קו ישר.</p>
<p>כמה ההבדל משנה? לפני שתסתכל, נחש לכמה מצטברים 10% בחודש אחרי שנה:</p>
<pre>monthly growth  ×12 months         yearly multiplier
 2%             1.02^12 = 1.27     +27%
 3%             1.03^12 = 1.43     +43%
 5%             1.05^12 = 1.80     +80%
10%             1.10^12 = 3.14     +214%   (not +120%!)</pre>
<p>אם ניחשת 120%, חיברת במקום להכפיל. ה-10% של כל חודש נלקחים ממספר גדול יותר מזה של החודש הקודם, ואחרי שנה כזו מגיעים ליותר מפי שלושה מנקודת ההתחלה.</p>
<p>אף אחד לא מחשב חזקה שתים-עשרה באמצע ישיבה. יש קיצור דרך.</p>`
      }
    },
    {
      h: { en: "Doubling time: the rule of 70 (and 72)", he: "זמן הכפלה: כלל ה-70 (וה-72)" },
      body: {
        en: `<p>Ask how long it takes to double. For compound growth of r% per period, the answer is about <strong>70 / r</strong> periods. At 7% a month that's ten months, and you can do it in your head. The rule comes from <code>ln 2 ≈ 0.693</code> together with <code>ln(1 + g) ≈ g</code> for small g.</p>
<p>Some people use 72 instead, because it divides evenly by 2, 3, 4, 6, 8, 9 and 12 and is slightly more accurate around 8-10%. The CS unit on <a href="#/cs/unit/exp-log">exponents and logs</a> does. Compare both shortcuts with the exact value on the right:</p>
<pre>growth / month   70 / r    72 / r    exact ln2 / ln(1+g)
 3%              23.3      24        23.4 months
 5%              14        14.4      14.2 months
10%               7         7.2       7.3 months</pre>
<p>Both are within a few percent, so pick one and stay with it. The doubling time is also the most useful number to say out loud in a planning meeting: "at 10% a month, the cluster we have today must be twice as big in about seven months, and four times as big in about fifteen."</p>
<p>Doubling is only one target. Usually there is a specific limit C, and you want the time from today's usage U0 until you reach it. Each shape has its own formula:</p>
<pre>linear:    t = (C − U0) / r
compound:  t = ln(C / U0) / ln(1 + g)</pre>
<p>The compound one asks "how many times bigger is the limit?" and then "how many growth steps is that?". Let's put real numbers in it.</p>`,
        he: `<p>שואלים תוך כמה זמן זה מוכפל. בגדילה בריבית דריבית של r% לתקופה, התשובה היא בערך <strong>70 / r</strong> תקופות. ב-7% לחודש אלה עשרה חודשים, ואפשר לעשות את זה בראש. הכלל מגיע מ-<code>ln 2 ≈ 0.693</code> יחד עם <code>ln(1 + g) ≈ g</code> כש-g קטן.</p>
<p>יש מי שמשתמשים ב-72 במקום, כי הוא מתחלק יפה ב-2, 3, 4, 6, 8, 9 ו-12, וקצת יותר מדויק סביב 8-10%. כך עושה היחידה בתואר על <a href="#/cs/unit/exp-log">חזקות ולוגריתמים</a>. השווה את שני הקיצורים לערך המדויק שמימין:</p>
<pre>growth / month   70 / r    72 / r    exact ln2 / ln(1+g)
 3%              23.3      24        23.4 months
 5%              14        14.4      14.2 months
10%               7         7.2       7.3 months</pre>
<p>שניהם מדויקים עד כדי כמה אחוזים, אז בחר אחד והישאר איתו. זמן ההכפלה הוא גם המספר הכי שימושי להגיד בקול בישיבת תכנון: "ב-10% לחודש, ה-cluster שיש לנו היום צריך להיות כפול בעוד שבעה חודשים בערך, ופי ארבעה בעוד חמישה עשר בערך."</p>
<p>הכפלה היא רק יעד אחד. בדרך כלל יש גבול מסוים C, ואתה רוצה לדעת כמה זמן ייקח להגיע אליו מהשימוש של היום U0. לכל צורה יש נוסחה משלה:</p>
<pre>linear:    t = (C − U0) / r
compound:  t = ln(C / U0) / ln(1 + g)</pre>
<p>הנוסחה של ריבית דריבית שואלת "פי כמה הגבול גדול יותר?" ואז "כמה צעדי גדילה זה?". נכניס בה מספרים אמיתיים.</p>`
      }
    },
    {
      h: { en: "Worked example: the day the disk is full, and the day you must act", he: "דוגמה מחושבת: היום שבו הדיסק מלא, והיום שבו חייבים לפעול" },
      body: {
        en: `<p>This is the database from the beginning. The PostgreSQL volume holds 800 GB and grows 7% a month, because it follows the customer count. The practical limit is 2.4 TB: that's 80% of a 3 TB volume, and beyond it vacuum and backups get painful. The fix is moving to a sharded setup, a 6-month project. Compare the first two blocks, which describe the same disk:</p>
<pre>compound:  t = ln(2,400 / 800) / ln(1.07)
             = ln(3) / ln(1.07)
             = 1.099 / 0.0677 ≈ 16 months

naive linear (this month's +56 GB forever):
           t = (2,400 − 800) / 56 ≈ 29 months   ← 13 months too optimistic

act at:    time-to-full − lead time − safety
           16 − 6 (project) − 2 (safety) = start within 8 months</pre>
<p>The straight line said 29 months and the real answer is 16. The third block matters even more. "16 months" sounds like plenty of time, but the project takes 6 and you want 2 of safety, so the decision has to be made within 8.</p>
<p>The lead time is often the biggest term, and it isn't always engineering time. It can be somebody's approval, or a truck:</p>
<table><tr><th>What you need</th><th>Typical lead time</th></tr>
<tr><td>Bigger EBS volume / autoscaling group max</td><td>minutes</td></tr>
<tr><td>Cloud quota increase (vCPU, IPs, GPUs)</td><td>hours to weeks; GPUs can take much longer</td></tr>
<tr><td>Reserved capacity / Savings Plan purchase approval</td><td>days to weeks (finance)</td></tr>
<tr><td>On-prem hardware procurement</td><td>8-16 weeks, more in shortages</td></tr>
<tr><td>Re-architecture: sharding, new storage engine</td><td>months</td></tr></table>
<p>So the same "full in 6 weeks" is nothing for an EBS volume and an emergency for hardware. Always write the lead time next to the forecast.</p>
<p>That was one database, computed by hand. For hundreds of disks you want something that computes it all the time.</p>`,
        he: `<p>זה ה-database מההתחלה. ה-volume של PostgreSQL מחזיק 800 GB וגדל ב-7% בחודש, כי הוא צמוד למספר הלקוחות. הגבול המעשי הוא 2.4 TB: אלה 80% מ-volume של 3 TB, ומעבר לזה vacuum וגיבויים נהיים כואבים. הפתרון הוא מעבר ל-sharding, פרויקט של 6 חודשים. השווה בין שני הבלוקים הראשונים, שמתארים את אותו דיסק:</p>
<pre>compound:  t = ln(2,400 / 800) / ln(1.07)
             = ln(3) / ln(1.07)
             = 1.099 / 0.0677 ≈ 16 months

naive linear (this month's +56 GB forever):
           t = (2,400 − 800) / 56 ≈ 29 months   ← 13 months too optimistic

act at:    time-to-full − lead time − safety
           16 − 6 (project) − 2 (safety) = start within 8 months</pre>
<p>הקו הישר אמר 29 חודשים, והתשובה האמיתית היא 16. הבלוק השלישי חשוב עוד יותר. "16 חודשים" נשמע המון זמן, אבל הפרויקט לוקח 6 ואתה רוצה 2 של מרווח ביטחון, ולכן צריך להחליט בתוך 8.</p>
<p>ה-lead time הוא הרבה פעמים האיבר הכי גדול, והוא לא תמיד זמן הנדסה. הוא יכול להיות אישור של מישהו, או משאית:</p>
<table><tr><th>מה צריך</th><th>Lead time טיפוסי</th></tr>
<tr><td>להגדיל volume של EBS או את ה-max של autoscaling group</td><td>דקות</td></tr>
<tr><td>הגדלת quota בענן (vCPU, כתובות IP, GPU)</td><td>שעות עד שבועות; ל-GPU יכול לקחת הרבה יותר</td></tr>
<tr><td>אישור רכישה של reserved capacity או Savings Plan</td><td>ימים עד שבועות (כספים)</td></tr>
<tr><td>רכש חומרה on-prem</td><td>8-16 שבועות, יותר בזמן מחסור</td></tr>
<tr><td>שינוי ארכיטקטורה: sharding, מנוע אחסון חדש</td><td>חודשים</td></tr></table>
<p>לכן אותו "מלא בעוד 6 שבועות" הוא כלום ל-volume של EBS, ומצב חירום לחומרה. כתוב תמיד את ה-lead time ליד התחזית.</p>
<p>זה היה database אחד, בחישוב ידני. למאות דיסקים כדאי שמשהו יחשב את זה כל הזמן.</p>`
      }
    },
    {
      h: { en: "In Prometheus: predict_linear and deriv", he: "ב-Prometheus: predict_linear ו-deriv" },
      body: {
        en: `<p>For linear forecasts over a short time, Prometheus does the fitting for you. <code>predict_linear(v[range], seconds)</code> draws the best line through the samples in the range and returns the value it expects <em>seconds</em> from now. The classic use is an alert that wakes you before the disk is full. It has two conditions, so ask yourself why the second one is there:</p>
<pre># fires if, at the rate of the last 6 h, the filesystem is full within 4 h
predict_linear(node_filesystem_avail_bytes{fstype!~"tmpfs|overlay"}[6h], 4*3600) &lt; 0
  and
node_filesystem_avail_bytes / node_filesystem_size_bytes &lt; 0.4</pre>
<p>The first condition says "at this rate, free space goes below zero in 4 hours". Alone, it would also page on a nearly empty disk that had one big burst of writes. The second one requires that less than 40% is really free.</p>
<p><code>deriv(v[range])</code> gives the slope of the same line, in units per second. Divide the free space by it, and you can show "hours until full" on a dashboard:</p>
<pre>node_filesystem_avail_bytes
  / -(deriv(node_filesystem_avail_bytes[6h]) &lt; 0)
  / 3600</pre>
<p>The minus sign is there because free space goes down, and <code>&lt; 0</code> hides disks that aren't filling at all.</p>
<p>Pick the range to match the horizon. A 6 h window that predicts 4 h ahead is reasonable, while a 1 h window that predicts a week ahead extrapolates noise. For capacity months ahead, take daily peaks with a subquery, for example <code>max_over_time(sum(rate(http_requests_total[5m]))[1d:5m])</code>, export them, and fit the trend outside Prometheus.</p>
<blockquote>⚠️ Production tip: use <code>deriv</code> and <code>predict_linear</code> only on gauges. For counters (<code>_total</code>) use <code>rate()</code>, which handles counter resets.</blockquote>
<p>Fitting it yourself takes one line of awk. Choosing which days go into the file is harder.</p>`,
        he: `<p>לתחזיות לינאריות בטווח קצר, Prometheus עושה את ההתאמה בשבילך. הפונקציה <code>predict_linear(v[range], seconds)</code> מעבירה את הקו הטוב ביותר דרך הדגימות בחלון, ומחזירה את הערך שהיא מצפה לו בעוד <em>seconds</em> שניות. השימוש הקלאסי הוא התראה שמעירה אותך לפני שהדיסק מלא. יש בה שני תנאים, אז שאל את עצמך למה צריך את השני:</p>
<pre># fires if, at the rate of the last 6 h, the filesystem is full within 4 h
predict_linear(node_filesystem_avail_bytes{fstype!~"tmpfs|overlay"}[6h], 4*3600) &lt; 0
  and
node_filesystem_avail_bytes / node_filesystem_size_bytes &lt; 0.4</pre>
<p>התנאי הראשון אומר "בקצב הזה, המקום הפנוי יורד מתחת לאפס בעוד 4 שעות". לבדו, הוא היה מעיר גם על דיסק כמעט ריק שהיה בו פרץ אחד גדול של כתיבות. התנאי השני דורש שבאמת נשארו פחות מ-40% פנויים.</p>
<p>הפונקציה <code>deriv(v[range])</code> נותנת את השיפוע של אותו קו, ביחידות לשנייה. מחלקים בו את המקום הפנוי, ואפשר להציג ב-dashboard "שעות עד מלא":</p>
<pre>node_filesystem_avail_bytes
  / -(deriv(node_filesystem_avail_bytes[6h]) &lt; 0)
  / 3600</pre>
<p>סימן המינוס נמצא שם כי המקום הפנוי יורד, והתנאי <code>&lt; 0</code> מסתיר דיסקים שלא מתמלאים בכלל.</p>
<p>את החלון בוחרים לפי האופק. חלון של 6 שעות שחוזה 4 שעות קדימה זה סביר, וחלון של שעה שחוזה שבוע קדימה רק מאריך רעש. לתכנון קיבולת של חודשים קדימה, לוקחים שיאים יומיים עם subquery, למשל <code>max_over_time(sum(rate(http_requests_total[5m]))[1d:5m])</code>, מייצאים אותם, ומתאימים את המגמה מחוץ ל-Prometheus.</p>
<blockquote>⚠️ טיפ לפרודקשן: השתמש ב-<code>deriv</code> וב-<code>predict_linear</code> רק על gauges. על counters (<code>_total</code>) משתמשים ב-<code>rate()</code>, שמטפל באיפוסים של ה-counter.</blockquote>
<p>להתאים את המגמה לבד זו שורה אחת של awk. לבחור אילו ימים נכנסים לקובץ זה קשה יותר.</p>`
      }
    },
    {
      h: { en: "Fitting a trend yourself, and why 3 days of data lie", he: "להתאים מגמה בעצמך, ולמה 3 ימים של דאטה משקרים" },
      body: {
        en: `<p>The usual way to fit a line is called least squares, and it's only five sums. Given a file with one <code>day value</code> pair per line (the daily peak, or GB used), this awk program prints the slope and the day on which you hit the limit:</p>
<pre>awk -v LIMIT=2400 '{n++; sx+=$1; sy+=$2; sxx+=$1*$1; sxy+=$1*$2}
  END {b=(n*sxy-sx*sy)/(n*sxx-sx*sx); a=(sy-b*sx)/n;
       printf "slope %.2f/day, full at day %.0f\\n", b, (LIMIT-a)/b}' usage.txt</pre>
<p>In the END block, <code>b</code> is the slope, <code>a</code> is where the line starts, and <code>(LIMIT-a)/b</code> is the linear formula from before.</p>
<p>For compound growth there's a neat trick: fit the same line to <code>log(value)</code>. Percentage growth becomes a straight line on a log scale, and its slope is <code>ln(1 + g)</code> per day. Python's standard library does it without numpy (3.10+):</p>
<pre>python3 -c "
import math, statistics as s
d=[l.split() for l in open('usage.txt')]
x=[float(a) for a,_ in d]; y=[math.log(float(b)) for _,b in d]
r=s.linear_regression(x,y); g=math.exp(r.slope)-1
print(f'{g*100:.2f}%/day, {(math.exp(r.slope*30)-1)*100:.1f}%/month')"</pre>
<p>The last line turns the slope back into percentages, per day and per 30 days.</p>
<p>Both programs give an answer for any file, including a misleading one. These four mistakes come from real incidents:</p>
<ul><li><strong>Three days is not a trend.</strong> Monday to Wednesday after a launch, a backfill, or a debug log level left on can show 4× the normal slope. Use at least several weeks, and ideally a full year for a seasonal business.</li>
<li><strong>Weekly cycles.</strong> A fit from Friday to Sunday predicts shrinking traffic. Always use whole weeks, or compare week over week (<code>offset 1w</code>).</li>
<li><strong>Seasonality.</strong> Plan the peaks of Black Friday, holidays, end of quarter and tax deadlines from last year's peak × growth, not from the trend line. The interview question <a href="#/interview/top/top-infra-capacity-planning">preparing for a 5× Black Friday peak</a> walks through the full playbook.</li>
<li><strong>Step changes.</strong> A new big customer or a retention change is a jump, not a slope. Fit only the data after the step.</li></ul>
<p>Let's go back to the calm graph. With one question, "what drives it?", you would have known that it follows customers and therefore compounds. ln(3) / ln(1.07) would have said 16 months instead of 29, and subtracting the lead time would have put a date in the calendar while there was still time.</p>
<p>Remember three steps: 70 over r to double, ln over ln to fill, minus the lead time to act. To turn the forecast into a plan with headroom, continue with <a href="#/lesson/rel-capacity-planning">capacity planning</a>, and to put a price on it, with <a href="#/lesson/math-cost-arithmetic">cost arithmetic</a>.</p>`,
        he: `<p>הדרך המקובלת להתאים קו נקראת least squares, והיא בסך הכל חמישה סכומים. אם יש לך קובץ עם זוג <code>day value</code> בכל שורה (השיא היומי, או GB בשימוש), תוכנית ה-awk הזו מדפיסה את השיפוע ואת היום שבו מגיעים לגבול:</p>
<pre>awk -v LIMIT=2400 '{n++; sx+=$1; sy+=$2; sxx+=$1*$1; sxy+=$1*$2}
  END {b=(n*sxy-sx*sy)/(n*sxx-sx*sx); a=(sy-b*sx)/n;
       printf "slope %.2f/day, full at day %.0f\\n", b, (LIMIT-a)/b}' usage.txt</pre>
<p>בבלוק ה-END, <code>b</code> הוא השיפוע, <code>a</code> הוא המקום שבו הקו מתחיל, ו-<code>(LIMIT-a)/b</code> היא הנוסחה הלינארית מקודם.</p>
<p>לריבית דריבית יש טריק יפה: מתאימים את אותו קו ל-<code>log(value)</code>. גדילה באחוזים הופכת לקו ישר בסקאלה לוגריתמית, והשיפוע שלו הוא <code>ln(1 + g)</code> ליום. הספרייה הסטנדרטית של Python עושה את זה בלי numpy (מגרסה 3.10):</p>
<pre>python3 -c "
import math, statistics as s
d=[l.split() for l in open('usage.txt')]
x=[float(a) for a,_ in d]; y=[math.log(float(b)) for _,b in d]
r=s.linear_regression(x,y); g=math.exp(r.slope)-1
print(f'{g*100:.2f}%/day, {(math.exp(r.slope*30)-1)*100:.1f}%/month')"</pre>
<p>השורה האחרונה הופכת את השיפוע בחזרה לאחוזים, ליום ול-30 יום.</p>
<p>שתי התוכניות נותנות תשובה לכל קובץ, גם לקובץ מטעה. ארבע הטעויות האלה מגיעות מאירועים אמיתיים:</p>
<ul><li><strong>שלושה ימים זו לא מגמה.</strong> שני עד רביעי אחרי השקה, backfill, או log level של debug שנשכח דלוק יכולים להראות שיפוע פי 4 מהרגיל. השתמש לפחות בכמה שבועות, ועדיף בשנה שלמה בעסק עונתי.</li>
<li><strong>מחזוריות שבועית.</strong> התאמה משישי עד ראשון חוזה טראפיק שמתכווץ. תמיד לוקחים שבועות שלמים, או משווים שבוע מול שבוע (<code>offset 1w</code>).</li>
<li><strong>עונתיות.</strong> את השיאים של Black Friday, חגים, סוף רבעון ומועדי הגשה למס מתכננים לפי השיא של שנה שעברה כפול הגדילה, לא לפי קו המגמה. את כל התהליך תמצא בשאלת הראיון <a href="#/interview/top/top-infra-capacity-planning">הכנה ל-Black Friday עם שיא של פי 5</a>.</li>
<li><strong>קפיצות מדרגה.</strong> לקוח גדול חדש או שינוי ב-retention הם קפיצה, לא שיפוע. מתאימים קו רק ל-data שאחרי הקפיצה.</li></ul>
<p>נחזור לגרף הרגוע. שאלה אחת, "מה מניע אותו?", הייתה מגלה שהוא צמוד ללקוחות, ולכן גדל בריבית דריבית. החישוב <code>ln(3) / ln(1.07)</code> היה אומר 16 חודשים ולא 29, והורדת ה-lead time הייתה שמה תאריך ביומן כשעוד היה זמן.</p>
<p>זכור שלושה צעדים: 70 חלקי r להכפלה, ln חלקי ln למילוי, ופחות ה-lead time לפעולה. כדי להפוך את התחזית לתוכנית עם headroom, המשך לשיעור על <a href="#/lesson/rel-capacity-planning">תכנון קיבולת</a>, וכדי לשים עליה מחיר, לשיעור על <a href="#/lesson/math-cost-arithmetic">חשבון עלויות</a>.</p>`
      }
    }
  ],
  diagram: `  usage
    |                                     compound
    |                                       *
  C +- - - - - - - - - - - - - - - - - -*- - - - - - - - - - limit
    |                                *              .. linear
    |                            *         .....
    |                      *  ......
    |   U0  *  *   * .....
    +----+--------------------+---------+-----------> time
        now                act here   full
                             |<-------->|
                         lead time + safety

  linear:   t = (C - U0) / r          compound: t = ln(C/U0) / ln(1+g)
  doubling: ~70 / r%                  act at:   t - lead time - safety`,
  handsOn: [
    { cmd: "python3 -c \"import math; print(math.log(2400/800)/math.log(1.07), 70/7)\"", what: { en: "Months until 800 GB reaches 2.4 TB at 7%/month, next to the rule-of-70 doubling time for the same rate.", he: "כמה חודשים עד ש-800 GB מגיעים ל-2.4 TB ב-7% לחודש, ליד זמן ההכפלה לפי כלל ה-70 לאותו קצב." } },
    { cmd: "promtool query instant http://localhost:9090 'predict_linear(node_filesystem_avail_bytes{mountpoint=\"/\"}[6h], 4*3600)'", what: { en: "Ask Prometheus where free space on / will be in 4 hours at the current 6-hour trend; negative means full.", he: "לשאול את Prometheus כמה מקום פנוי יהיה ב-/ בעוד 4 שעות לפי המגמה של 6 השעות האחרונות; שלילי אומר מלא." } },
    { cmd: "df -BG --output=used / | tail -1 | tr -d 'G ' | xargs -I{} sh -c 'echo \"$(date +%s) {}\" >> ~/disk-usage.log'", what: { en: "Append a timestamped GB-used sample; run it daily from cron and you have the input file for the awk least-squares fit.", he: "להוסיף דגימה עם timestamp של GB בשימוש. תריץ את זה יומית מ-cron ויש לך קובץ קלט ל-least squares ב-awk." } },
    { cmd: "aws service-quotas get-service-quota --service-code ec2 --quota-code L-1216C47A", what: { en: "Check the On-Demand Standard instances vCPU quota: a growth forecast must stay under it, and raising it has its own lead time.", he: "לבדוק את ה-quota של vCPU ל-On-Demand Standard instances: התחזית חייבת להישאר מתחתיו, ולהעלות אותו יש lead time משלו." } }
  ],
  mnemonic: {
    en: "\"70 over r to double, ln over ln to fill, minus lead time to act.\" And: 10% a month is π a year.",
    he: "\"70 חלקי r להכפלה, ln חלקי ln למילוי, פחות lead time לפעולה.\" ובנוסף: 10% בחודש זה π בשנה."
  },
  pitfalls: [
    { en: "Fitting a straight line to compound growth. It looks fine for weeks, then underestimates by months; in the example above, 29 months vs a real 16.", he: "להתאים קו ישר לגדילה בריבית דריבית. זה נראה בסדר במשך שבועות, ואז מפספס בחודשים; בדוגמה למעלה 29 חודשים מול 16 אמיתיים." },
    { en: "Extrapolating a few days of data, a weekend, or the week after a launch. Use whole weeks and enough history to see the real slope.", he: "להאריך כמה ימים של דאטה, סוף שבוע, או את השבוע שאחרי השקה. לוקחים שבועות שלמים ומספיק היסטוריה כדי לראות את השיפוע האמיתי." },
    { en: "Computing time-to-full and forgetting lead time. 'Full in 6 weeks' is an emergency if the quota or hardware takes 8.", he: "לחשב זמן עד מלא ולשכוח את ה-lead time. \"מלא בעוד 6 שבועות\" זה מצב חירום אם ה-quota או החומרה לוקחים 8." },
    { en: "Forecasting from averages. Capacity breaks at the peak, so trend the daily or weekly peak, not the mean.", he: "לעשות תחזית מממוצעים. הקיבולת נשברת בשיא, לכן עוקבים אחרי מגמה של השיא היומי או השבועי, לא של הממוצע." }
  ],
  interview: [
    {
      q: { en: "Traffic grows 6% per month. Roughly how long until it doubles, and how much bigger is it in a year?", he: "הטראפיק גדל ב-6% בחודש. בערך תוך כמה זמן הוא מוכפל, ובכמה הוא גדל בשנה?" },
      a: { en: "Rule of 70: 70 / 6 ≈ 11.7 months to double (exact ln2 / ln1.06 ≈ 11.9). In a year: 1.06^12 ≈ 2.0×, which agrees: a year is about one doubling. Not 72% (6 × 12), which is the linear mistake.", he: "כלל ה-70: 70 / 6 ≈ 11.7 חודשים להכפלה (מדויק: ln2 / ln1.06 ≈ 11.9). בשנה: 1.06^12 ≈ פי 2.0, וזה מסתדר: שנה היא בערך הכפלה אחת. לא 72% (6 × 12), שזו טעות לינארית." }
    },
    {
      q: { en: "How would you build an alert that pages before a disk fills, without paging on every burst?", he: "איך היית בונה התראה שמעירה לפני שדיסק מתמלא, בלי להעיר על כל פרץ?" },
      a: { en: "Use <code>predict_linear(...) &lt; 0</code> over a window that matches the horizon (e.g. 6h window, 4h ahead), ANDed with a static condition like less than 40% free, and a 'for: 30m' so a single burst does not page. Add a slower ticket-level alert (e.g. 24h window, 7 days ahead) for capacity work during office hours.", he: "משתמשים ב-<code>predict_linear(...) &lt; 0</code> על חלון שמתאים לאופק (למשל חלון של 6 שעות, 4 שעות קדימה), עם AND לתנאי קבוע כמו פחות מ-40% פנוי, ו-'for: 30m' כדי שפרץ בודד לא יעיר. בנוסף, התראה איטית ברמת ticket (למשל חלון של 24 שעות, 7 ימים קדימה) לעבודת קיבולת בשעות העבודה." }
    }
  ],
  quiz: [
    {
      q: { en: "Usage grows 10% per month. By how much does it grow in 12 months?", he: "השימוש גדל ב-10% בחודש. בכמה הוא גדל תוך 12 חודשים?" },
      options: [
        { en: "×1.2 (+20%)", he: "פי 1.2 (+20%)" },
        { en: "×2.2 (+120%)", he: "פי 2.2 (+120%)" },
        { en: "×3.1 (+214%)", he: "פי 3.1 (+214%)" },
        { en: "×12", he: "פי 12" }
      ],
      answer: 2,
      explain: { en: "1.1^12 ≈ 3.14. Adding 12 × 10% = 120% is the linear mistake; compounding makes it far bigger.", he: "1.1^12 ≈ 3.14. לחבר 12 × 10% = 120% זו הטעות הלינארית; הריבית דריבית הופכת את זה להרבה יותר גדול." }
    },
    {
      q: { en: "By the rule of 70, at 5% monthly growth capacity doubles in about:", he: "לפי כלל ה-70, בגדילה של 5% בחודש הקיבולת מוכפלת בערך תוך:" },
      options: [
        { en: "5 months", he: "5 חודשים" },
        { en: "14 months", he: "14 חודשים" },
        { en: "20 months", he: "20 חודשים" },
        { en: "35 months", he: "35 חודשים" }
      ],
      answer: 1,
      explain: { en: "70 / 5 = 14 months (exact: ln2 / ln1.05 ≈ 14.2).", he: "70 / 5 = 14 חודשים (מדויק: ln2 / ln1.05 ≈ 14.2)." }
    },
    {
      q: { en: "Time-to-full is 10 weeks, a quota increase plus migration takes 6 weeks, and you keep a 2-week safety margin. When must you start?", he: "הזמן עד מלא הוא 10 שבועות, הגדלת quota ומיגרציה לוקחות 6 שבועות, ואתה שומר מרווח ביטחון של שבועיים. מתי חייבים להתחיל?" },
      options: [
        { en: "In 10 weeks", he: "בעוד 10 שבועות" },
        { en: "In 8 weeks", he: "בעוד 8 שבועות" },
        { en: "Within 2 weeks", he: "תוך שבועיים" },
        { en: "Only when the alert fires", he: "רק כשההתראה קופצת" }
      ],
      answer: 2,
      explain: { en: "10 − 6 − 2 = 2 weeks. Lead time and safety are subtracted from the runway.", he: "10 − 6 − 2 = שבועיים. ה-lead time ומרווח הביטחון יורדים מהזמן שנשאר." }
    },
    {
      q: { en: "What does <code>predict_linear(node_filesystem_avail_bytes[6h], 4*3600)</code> return?", he: "מה מחזיר <code>predict_linear(node_filesystem_avail_bytes[6h], 4*3600)</code>?" },
      options: [
        { en: "The average free bytes over the last 6 hours", he: "הממוצע של הבייטים הפנויים ב-6 השעות האחרונות" },
        { en: "The free bytes predicted 4 hours from now, from a linear fit over the last 6 hours", he: "הבייטים הפנויים החזויים בעוד 4 שעות, לפי קו שהותאם ל-6 השעות האחרונות" },
        { en: "The number of seconds until the disk is full", he: "מספר השניות עד שהדיסק מתמלא" },
        { en: "The per-second rate of change of free bytes", he: "קצב השינוי לשנייה של הבייטים הפנויים" }
      ],
      answer: 1,
      explain: { en: "It fits a least-squares line to the 6h range and evaluates it 14,400 s ahead. <code>deriv()</code> is the rate; seconds-to-full needs a division.", he: "היא מתאימה קו least squares לחלון של 6 שעות ומחשבת אותו 14,400 שניות קדימה. הקצב זה <code>deriv()</code>, ושניות עד מלא דורשות חילוק." }
    }
  ],
  playground: "mathcalc",
  related: ["rel-capacity-planning", "math-napkin-estimation", "math-cost-arithmetic"]
});

/* ============================== COST ARITHMETIC ============================== */
INFRA.lessons.push({
  id: "math-cost-arithmetic",
  track: "math",
  order: 3,
  icon: "💰",
  level: 2,
  minutes: 14,
  title: { en: "Cost arithmetic: $/hour to $/month to cost per request", he: "חשבון עלויות: מ-$ לשעה ל-$ לחודש ועד עלות לבקשה" },
  tldr: {
    en: "Multiply $/hour by 730 for a month, divide the bill by traffic for cost per 1M requests, buy a commitment only if the machine runs more than (1 − discount) of the time, and find the request rate where serverless stops being cheaper than an always-on box. The prices change; the formulas don't.",
    he: "מכפילים $ לשעה ב-730 כדי לקבל חודש, מחלקים את החשבונית בטראפיק כדי לקבל עלות ל-1M בקשות, קונים התחייבות רק אם המכונה רצה יותר מ-(1 פחות ההנחה) מהזמן, ומוצאים את קצב הבקשות שבו serverless מפסיק להיות זול יותר משרת שרץ כל הזמן. המחירים משתנים, הנוסחאות לא."
  },
  intro: {
    en: `<p>The finance team sends you a screenshot: the cloud bill went up 40% in a quarter. "What happened?" You look at the traffic, and it went up 50% in the same time. So is this bad news or good news? In the same week a developer wants to move a service to Lambda "because it's cheaper", and somebody proposes a three-year commitment "because it's 60% off".</p>
<p>All three questions are answered with multiplication and division, and most of the arguments about them end once somebody does it. By the end you'll be able to turn an hourly price into a monthly one, find the cost of a million requests, say when a commitment pays off, find the traffic at which serverless stops being cheap, and put a dollar amount on CPU that nobody uses.</p>
<p><em>All prices in this lesson are illustrative AWS us-east-1 list prices as of 2026. They differ by region, provider and over time, so check the provider's pricing page before deciding.</em></p>`,
    he: `<p>מחלקת הכספים שולחת לך צילום מסך: חשבון הענן עלה ב-40% ברבעון. "מה קרה?" אתה מסתכל על הטראפיק, והוא עלה באותו זמן ב-50%. אז אלה חדשות רעות או טובות? באותו שבוע מפתח רוצה להעביר שירות ל-Lambda "כי זה יותר זול", ומישהו מציע התחייבות לשלוש שנים "כי יש 60% הנחה".</p>
<p>על שלוש השאלות עונים עם כפל וחילוק, ורוב הוויכוחים עליהן נגמרים כשמישהו פשוט עושה את זה. בסוף השיעור תדע להפוך מחיר לשעה למחיר לחודש, למצוא כמה עולים מיליון בקשות, להגיד מתי התחייבות משתלמת, למצוא את הטראפיק שבו serverless מפסיק להיות זול, ולשים סכום בדולרים על CPU שאף אחד לא משתמש בו.</p>
<p><em>כל המחירים בשיעור הזה הם מחירון להמחשה של AWS ב-us-east-1, נכון ל-2026. הם שונים בין regions וספקים ומשתנים עם הזמן, אז בדוק בדף המחירים של הספק לפני שאתה מחליט.</em></p>`
  },
  analogy: {
    en: "Renting a car. Per-hour rental (on-demand) is great for a weekend. A yearly lease (reserved) is cheaper per day but you pay even when it is parked. A taxi (serverless) costs nothing while you sleep and a lot if you ride it all day. A car-share that can be recalled with two minutes' notice (spot) is the cheapest of all, if you can step out mid-trip. Which is cheapest depends only on how many hours you actually drive.",
    he: "השכרת רכב. השכרה לפי שעה (on-demand) מעולה לסוף שבוע. ליסינג שנתי (reserved) זול יותר ליום, אבל משלמים גם כשהאוטו חונה. מונית (serverless) לא עולה כלום כשאתה ישן, ועולה המון אם נוסעים בה כל היום. רכב שיתופי שיכולים לקחת ממך בהתראה של שתי דקות (spot) הוא הכי זול, אם אתה מסוגל לרדת באמצע הדרך. מה הכי משתלם תלוי רק בכמה שעות אתה באמת נוסע."
  },
  sections: [
    {
      h: { en: "Two conversions: hours to months, and the bill to one request", he: "שתי המרות: משעות לחודש, ומהחשבונית לבקשה אחת" },
      body: {
        en: `<p>Cloud prices come in many units: per hour, per GB-month, per GB transferred, per million requests. Your budget is per month, and the business thinks per customer. Two conversions cover most of the distance between them. The first turns an hourly price into a monthly one, and the second turns a monthly bill into the cost of a unit of work:</p>
<pre>hours per month = 8,760 h/year / 12 = 730
$/month         = $/hour × 730
  e.g. 8 vCPU / 32 GiB node at $0.384/h → $0.384 × 730 = $280/month

cost per 1M requests = monthly cost / (monthly requests / 1,000,000)
  e.g. $18,000/month for 1.2B requests → 18,000 / 1,200 = $15 per 1M</pre>
<p>The number 730 is worth remembering. It turns any price per hour that you see on a pricing page into a monthly cost.</p>
<p>The second conversion, called unit economics, answers the finance team. If the bill grew 40% and the traffic grew 50%, the cost per 1M requests went from $15 to $14. The system became <em>cheaper</em>, and the bill grew because the business did. So track this number per service and set alerts on it, not only on the total.</p>
<blockquote>💡 Real world: unit cost catches regressions that totals hide. A release that doubles payload size or adds a chatty cross-AZ call shows up as a step in $/1M requests the same week, months before anyone reads the bill. Practice it in the on-call drill <a href="#/oncall/cost-spike">Who tripled the cloud bill?</a></blockquote>
<p>Now you know what an hour costs. The provider offers a discount if you promise to buy many of them. Should you?</p>`,
        he: `<p>מחירים בענן מגיעים בהרבה יחידות: לשעה, ל-GB לחודש, ל-GB שעבר ברשת, ולמיליון בקשות. התקציב שלך הוא לחודש, והביזנס חושב ללקוח. שתי המרות מכסות את רוב המרחק ביניהם. הראשונה הופכת מחיר לשעה למחיר לחודש, והשנייה הופכת חשבונית חודשית לעלות של יחידת עבודה:</p>
<pre>hours per month = 8,760 h/year / 12 = 730
$/month         = $/hour × 730
  e.g. 8 vCPU / 32 GiB node at $0.384/h → $0.384 × 730 = $280/month

cost per 1M requests = monthly cost / (monthly requests / 1,000,000)
  e.g. $18,000/month for 1.2B requests → 18,000 / 1,200 = $15 per 1M</pre>
<p>את המספר 730 שווה לזכור. הוא הופך כל מחיר לשעה שתראה בדף מחירים לעלות חודשית.</p>
<p>ההמרה השנייה, שנקראת unit economics, עונה למחלקת הכספים. אם החשבונית גדלה ב-40% והטראפיק גדל ב-50%, העלות ל-1M בקשות ירדה מ-$15 ל-$14. המערכת נהייתה <em>זולה יותר</em>, והחשבונית גדלה כי העסק גדל. לכן עקוב אחרי המספר הזה לכל שירות והגדר עליו התראות, לא רק על הסכום הכולל.</p>
<blockquote>💡 מהשטח: עלות ליחידה תופסת רגרסיות שהסכום הכולל מסתיר. גרסה שמכפילה את גודל ה-payload או מוסיפה קריאה פטפטנית בין AZs מופיעה כקפיצה במחיר ל-1M בקשות כבר באותו שבוע, חודשים לפני שמישהו קורא את החשבונית. אפשר לתרגל את זה בתרגיל ה-on-call <a href="#/oncall/cost-spike">מי שילש את חשבון הענן?</a></blockquote>
<p>עכשיו אתה יודע כמה עולה שעה. הספק מציע הנחה אם תבטיח לקנות הרבה כאלה. האם כדאי?</p>`
      }
    },
    {
      h: { en: "Commitments: how many hours must it run to pay off?", he: "התחייבויות: כמה שעות צריך לרוץ כדי שזה ישתלם?" },
      body: {
        en: `<p>Reserved Instances and Savings Plans give you a discount <strong>d</strong>, and in exchange you pay for every hour of the term, used or not. On-demand costs <code>p × hours used</code>. So everything depends on <strong>u</strong>, the share of the hours in which the machine really runs. Write both costs side by side, and most of it cancels out:</p>
<pre>(1 − d) × p × 730  &lt;  u × p × 730
            1 − d  &lt;  u

discount 40% → worth it if the machine runs &gt; 60% of the time
discount 30% → &gt; 70%      discount 60% → &gt; 40%

check with real numbers ($0.384/h on-demand, 40% off):
  committed:  0.6 × 0.384 × 730 = $168.19/month, always
  on-demand at 60%: 0.6 × $280.32 = $168.19  ← break-even</pre>
<p>The rule that's left is short: the commitment wins when you run more than <code>1 − d</code> of the time. With 40% off, that's 60% of the hours. The check at the bottom shows both options landing on exactly $168.19 at that point.</p>
<p>In practice, commit to the <strong>floor</strong> of your usage. That is the capacity that runs 24/7 even at the quietest hour, so look at the minimum of the last 30-90 days. Leave the daily peaks on on-demand or spot. A Compute Savings Plan commits you to <em>dollars per hour</em> and not to an instance type, so it survives a move between instance families, which is why most teams prefer it over RIs today.</p>
<p>Combining instance sizes to reach a target is also a classic coding exercise. Try <a href="#/interview/code/fewest-instances-capacity-target">fewest instances to hit a capacity target</a> and <a href="#/interview/code/instance-mix-exact-budget">instance mixes that exactly fit a budget</a>.</p>
<blockquote>⚠️ Production tip: a 3-year commitment at a deeper discount is cheaper only if you'll still need that capacity in year 3. If you're halfway through a migration to ARM or to a managed service, the cheap rate on capacity that you stop using is the most expensive option.</blockquote>
<p>A commitment is for machines that always run. The developer with Lambda proposes the opposite: pay only when a request arrives.</p>`,
        he: `<p>גם Reserved Instances וגם Savings Plans נותנים לך הנחה <strong>d</strong>, ובתמורה אתה משלם על כל שעה בתקופה, בשימוש או לא. On-demand עולה <code>p × hours used</code>. לכן הכל תלוי ב-<strong>u</strong>, החלק מהשעות שבהן המכונה באמת רצה. כשכותבים את שתי העלויות זו מול זו, הרוב מצטמצם:</p>
<pre>(1 − d) × p × 730  &lt;  u × p × 730
            1 − d  &lt;  u

discount 40% → worth it if the machine runs &gt; 60% of the time
discount 30% → &gt; 70%      discount 60% → &gt; 40%

check with real numbers ($0.384/h on-demand, 40% off):
  committed:  0.6 × 0.384 × 730 = $168.19/month, always
  on-demand at 60%: 0.6 × $280.32 = $168.19  ← break-even</pre>
<p>הכלל שנשאר קצר: ההתחייבות מנצחת כשהמכונה רצה יותר מ-<code>1 − d</code> מהזמן. עם 40% הנחה, אלה 60% מהשעות. הבדיקה בתחתית מראה ששתי האפשרויות נוחתות בנקודה הזו בדיוק על $168.19.</p>
<p>בפועל, התחייב על <strong>הרצפה</strong> של השימוש. זו הקיבולת שרצה 24/7 גם בשעה הכי שקטה, אז הסתכל על המינימום של 30-90 הימים האחרונים. את השיאים היומיים השאר על on-demand או spot. ב-Compute Savings Plan ההתחייבות היא על <em>דולרים לשעה</em> ולא על סוג instance, ולכן הוא שורד מעבר בין משפחות instances. זו הסיבה שרוב הצוותים היום מעדיפים אותו על פני RI.</p>
<p>לשלב גדלים של instances כדי להגיע ליעד זה גם תרגיל קוד קלאסי. נסה את <a href="#/interview/code/fewest-instances-capacity-target">הכי מעט instances כדי להגיע ליעד</a>, וגם את <a href="#/interview/code/instance-mix-exact-budget">שילובי instances שנכנסים בדיוק בתקציב</a>.</p>
<blockquote>⚠️ טיפ לפרודקשן: התחייבות ל-3 שנים בהנחה עמוקה יותר זולה רק אם הקיבולת הזו עדיין תהיה נחוצה בשנה השלישית. אם אתה באמצע מעבר ל-ARM או לשירות מנוהל, המחיר הזול על קיבולת שתפסיק להשתמש בה הוא האופציה הכי יקרה.</blockquote>
<p>התחייבות מתאימה למכונות שרצות תמיד. המפתח עם ה-Lambda מציע את ההפך: לשלם רק כשמגיעה בקשה.</p>`
      }
    },
    {
      h: { en: "Serverless vs always-on: find the crossover", he: "Serverless מול שרת שרץ תמיד: למצוא את נקודת החיתוך" },
      body: {
        en: `<p>That may be right, and it depends on the traffic. Lambda pricing has two parts: compute in GB-seconds (memory × duration) and a fee per request. Both grow with every request, while an instance costs the same at zero traffic and at full load. So there is a rate at which the two lines cross, and this is how to find it. Work out the price of one request, then divide:</p>
<pre>Lambda (x86, illustrative 2026): $0.0000166667 per GB-s + $0.20 per 1M requests
function: 512 MB, 100 ms average

compute per request = 0.5 GB × 0.1 s × $0.0000166667 = $0.000000833
request fee         = $0.20 / 1,000,000            = $0.000000200
total per request                                   ≈ $0.00000103
                                                    ≈ $1.03 per 1M requests

always-on: one $0.096/h instance (2 vCPU / 8 GiB) × 730 = $70.08/month

crossover = $70.08 / $1.03 per 1M ≈ 68M requests/month
          ≈ 68,000,000 / 2,628,000 s ≈ 26 req/s average

with 2 instances for HA ($140.16): ≈ 136M/month ≈ 52 req/s</pre>
<p>One request costs almost nothing, and about 68 million of them cost the same as one small instance. That's an average of only 26 per second. With two instances, which you need for high availability anyway, the crossover moves to 52.</p>
<p>So below a few tens of req/s on average, or with very spiky traffic, serverless is cheaper and scaling comes for free. Above that, a steady service on instances (or containers on a shared cluster) wins, and the gap grows with the traffic. Before you use these numbers for your own service, check what moves the crossover:</p>
<ul><li><strong>Duration and memory</strong> multiply the compute part. For a function of 1 s and 1 GB it is 20× the example, and the whole request costs about 16× more.</li>
<li><strong>Front door costs</strong>: API Gateway or a load balancer adds its own per-request or per-hour charges on top.</li>
<li><strong>Free tiers</strong> (1M requests and 400,000 GB-s per month on Lambda) matter only for small workloads.</li>
<li><strong>People cost</strong>: patching and running instances isn't free either.</li></ul>
<p>There is one more kind of capacity, much cheaper than all of these, that can be taken from you in the middle of the work.</p>`,
        he: `<p>ייתכן שזה נכון, וזה תלוי בטראפיק. התמחור של Lambda בנוי משני חלקים: compute ב-GB-seconds (זיכרון × משך) ועמלה לכל בקשה. שניהם גדלים עם כל בקשה, ואילו instance עולה אותו דבר בלי טראפיק ובעומס מלא. לכן יש קצב שבו שני הקווים נחתכים, וככה מוצאים אותו. מחשבים את המחיר של בקשה אחת, ואז מחלקים:</p>
<pre>Lambda (x86, illustrative 2026): $0.0000166667 per GB-s + $0.20 per 1M requests
function: 512 MB, 100 ms average

compute per request = 0.5 GB × 0.1 s × $0.0000166667 = $0.000000833
request fee         = $0.20 / 1,000,000            = $0.000000200
total per request                                   ≈ $0.00000103
                                                    ≈ $1.03 per 1M requests

always-on: one $0.096/h instance (2 vCPU / 8 GiB) × 730 = $70.08/month

crossover = $70.08 / $1.03 per 1M ≈ 68M requests/month
          ≈ 68,000,000 / 2,628,000 s ≈ 26 req/s average

with 2 instances for HA ($140.16): ≈ 136M/month ≈ 52 req/s</pre>
<p>בקשה אחת עולה כמעט כלום, ובערך 68 מיליון כאלה עולות כמו instance קטן אחד. זה ממוצע של 26 בשנייה בלבד. עם שני instances, שצריך ממילא בשביל high availability, נקודת החיתוך זזה ל-52.</p>
<p>כלומר, מתחת לכמה עשרות req/s בממוצע, או עם טראפיק מאוד קופצני, serverless זול יותר ו-scaling בא בחינם. מעל זה, שירות יציב על instances (או containers על cluster משותף) מנצח, והפער גדל עם הטראפיק. לפני שתשתמש במספרים האלה לשירות שלך, בדוק מה מזיז את נקודת החיתוך:</p>
<ul><li><strong>משך וזיכרון</strong> מכפילים את חלק ה-compute. בפונקציה של שנייה ו-1 GB הוא גדול פי 20 מהדוגמה, והבקשה כולה עולה בערך פי 16.</li>
<li><strong>עלויות הכניסה</strong>: API Gateway או Load Balancer מוסיפים חיובים משלהם, לבקשה או לשעה.</li>
<li><strong>Free tier</strong> (מיליון בקשות ו-400,000 GB-s בחודש ב-Lambda) משנה רק לעומסים קטנים.</li>
<li><strong>עלות אנשים</strong>: גם לעשות patching ולתפעל instances זה לא בחינם.</li></ul>
<p>יש עוד סוג אחד של קיבולת, זול בהרבה מכל אלה, שיכולים לקחת לך באמצע העבודה.</p>`
      }
    },
    {
      h: { en: "Spot interruptions: is the discount worth the risk?", he: "הפסקות spot: האם ההנחה שווה את הסיכון?" },
      body: {
        en: `<p>Spot capacity is often 60-90% cheaper, but AWS can reclaim it with a 2-minute notice. That sounds scary, so people ask "will it be interrupted?". It will. The useful question is "what does an interruption cost me?", and it has a formula. In this example, compare the waste with the size of the fleet:</p>
<pre>wasted work per interruption = (checkpoint interval / 2) + restart time
monthly waste = interruptions/month × wasted work per interruption

batch fleet: 100 spot instances × 730 h = 73,000 instance-hours/month
interruption frequency 5-10% (Spot Instance Advisor bucket) → ~10 per month
checkpoint every 30 min, restart 5 min → 15 + 5 = 20 min lost each

waste   = 10 × 20 min = 200 min ≈ 3.3 instance-hours
share   = 3.3 / 73,000 ≈ 0.005%
saving  = ~65% of the fleet cost</pre>
<p>All the interruptions in a month waste about 3.3 hours, out of 73,000 that you bought at a third of the price. On average each one loses half a checkpoint interval, because it can come at any moment between two checkpoints.</p>
<p>So for batch with checkpoints, CI runners and stateless web pods behind a load balancer, spot is close to free money. It gets expensive when an interruption loses hours of work that wasn't saved, or takes down a single replica that holds state. Spread the fleet across several instance types and AZs, so that one capacity pool running dry doesn't take everything at once.</p>
<p>So far we've looked for a cheaper price per hour. The last two items on the bill are things you pay for and don't use.</p>`,
        he: `<p>קיבולת spot זולה בדרך כלל ב-60-90%, אבל AWS יכולה לקחת אותה בחזרה בהתראה של 2 דקות. זה נשמע מפחיד, ולכן שואלים "האם תהיה הפסקה?". תהיה. השאלה המועילה היא "כמה הפסקה עולה לי?", ויש לה נוסחה. בדוגמה הזו, השווה את הבזבוז לגודל הצי:</p>
<pre>wasted work per interruption = (checkpoint interval / 2) + restart time
monthly waste = interruptions/month × wasted work per interruption

batch fleet: 100 spot instances × 730 h = 73,000 instance-hours/month
interruption frequency 5-10% (Spot Instance Advisor bucket) → ~10 per month
checkpoint every 30 min, restart 5 min → 15 + 5 = 20 min lost each

waste   = 10 × 20 min = 200 min ≈ 3.3 instance-hours
share   = 3.3 / 73,000 ≈ 0.005%
saving  = ~65% of the fleet cost</pre>
<p>כל ההפסקות בחודש מבזבזות בערך 3.3 שעות, מתוך 73,000 שקנית בשליש מהמחיר. כל הפסקה מאבדת בממוצע חצי מהזמן שבין שני checkpoints, כי היא יכולה להגיע בכל רגע ביניהם.</p>
<p>לכן ל-batch עם checkpoints, ל-CI runners ול-Pod-ים stateless מאחורי Load Balancer, spot הוא כמעט כסף חינם. הוא נהיה יקר כשהפסקה מאבדת שעות של עבודה שלא נשמרה, או מפילה replica יחיד עם state. פזר את הצי על כמה סוגי instances ו-AZs, כדי ש-pool קיבולת אחד שמתרוקן לא יפיל הכל בבת אחת.</p>
<p>עד כאן חיפשנו מחיר זול יותר לשעה. שני הסעיפים האחרונים בחשבונית הם דברים שמשלמים עליהם ולא משתמשים בהם.</p>`
      }
    },
    {
      h: { en: "Paying for what nobody uses: old logs and idle requests", he: "לשלם על מה שאף אחד לא צריך: לוגים ישנים ו-requests מבוזבזים" },
      body: {
        en: `<p><strong>Storage at steady state is ingest × retention.</strong> Once the retention period has passed, every day adds one day of data and deletes one, and the bill stays flat. Here are 200 GB/day of compressed logs, kept for a year, first all in one place and then with old logs moved to a colder tier:</p>
<pre>all in S3 Standard:  200 × 365 = 73,000 GB × $0.023  = $1,679/month
tiered:
  days 1-30 Standard:      6,000 GB × $0.023          = $  138
  days 31-365 Glacier IR: 67,000 GB × $0.004          = $  268
                                                total ≈ $  406/month</pre>
<p>One lifecycle rule cuts the cost by ~75%, because 335 of the 365 days are almost never read. Look at the fine print before you celebrate. Colder tiers have minimum storage durations (30-180 days), per-GB retrieval fees and a 128 KB minimum billable object size. Every object that moves costs a transition request, and by default S3 lifecycle rules don't move objects under 128 KB at all, so combine tiny objects first. Egress follows the same "GB × $/GB" shape, and its price map is in <a href="#/lesson/cloud-data-transfer-costs">data transfer and egress costs</a>.</p>
<p>The second item hides better. <strong>In Kubernetes you pay for requests, not for usage.</strong> The scheduler places Pods by the CPU they request, and nodes are added until all the requests fit. CPU that was requested and sits idle is still capacity you pay for:</p>
<pre>requested: 400 vCPU    used (avg): 120 vCPU    idle: 280 vCPU
price per vCPU-hour ≈ $0.384 / 8 = $0.048 (node price incl. its memory)
waste = 280 × $0.048 × 730 ≈ $9,800/month</pre>
<p>Almost ten thousand dollars a month, for cores that do nothing. This query finds them in your own cluster, by subtracting what is used from what was requested:</p>
<pre>sum(kube_pod_container_resource_requests{resource="cpu"})
  - sum(rate(container_cpu_usage_seconds_total{container!=""}[5m]))</pre>
<p>Multiply the result by your vCPU-hour price and by 730, and put the number on a dashboard. How to bring it down with rightsizing, consolidation and spot is covered in <a href="#/lesson/k8s-cost">Kubernetes cost</a>.</p>
<p>Now you can answer all three questions from the beginning. The bill grew because the business grew, and the cost per million requests went down. Lambda is right for the developer's service if it averages less than a few dozen requests per second. And 60% off for three years pays only for capacity that runs more than 40% of the hours, counted over all three years.</p>
<p>The prices in this lesson will change, and the formulas won't. To estimate the traffic that goes into them, see <a href="#/lesson/math-napkin-estimation">back-of-the-envelope estimation</a>.</p>`,
        he: `<p><strong>אחסון במצב יציב הוא קליטה כפול retention.</strong> אחרי שתקופת ה-retention עברה, כל יום מוסיף יום אחד של data ומוחק יום אחד, והחשבון נשאר שטוח. הנה 200 GB ביום של לוגים דחוסים שנשמרים שנה, קודם כולם במקום אחד, ואז כשהלוגים הישנים עוברים לשכבה קרה יותר:</p>
<pre>all in S3 Standard:  200 × 365 = 73,000 GB × $0.023  = $1,679/month
tiered:
  days 1-30 Standard:      6,000 GB × $0.023          = $  138
  days 31-365 Glacier IR: 67,000 GB × $0.004          = $  268
                                                total ≈ $  406/month</pre>
<p>חוק lifecycle אחד חותך את העלות בכ-75%, כי 335 מתוך 365 הימים כמעט אף פעם לא נקראים. הסתכל על האותיות הקטנות לפני שאתה חוגג. לשכבות קרות יש זמן אחסון מינימלי (30-180 יום), עמלת שליפה לכל GB, וגודל מינימלי לחיוב של 128 KB לאובייקט. כל אובייקט שעובר שכבה עולה בקשת מעבר, וכברירת מחדל חוקי lifecycle ב-S3 בכלל לא מעבירים אובייקטים קטנים מ-128 KB, אז אחד קודם אובייקטים קטנים. גם egress בנוי באותה צורה, GB כפול מחיר ל-GB, ומפת המחירים נמצאת בשיעור <a href="#/lesson/cloud-data-transfer-costs">עלויות data transfer ו-egress</a>.</p>
<p>הסעיף השני מסתתר טוב יותר. <strong>ב-Kubernetes משלמים על requests, לא על שימוש.</strong> ה-scheduler ממקם Pod-ים לפי ה-CPU שהם מבקשים, ומוסיפים nodes עד שכל ה-requests נכנסים. CPU שבוקש ועומד בטל הוא עדיין קיבולת שמשלמים עליה:</p>
<pre>requested: 400 vCPU    used (avg): 120 vCPU    idle: 280 vCPU
price per vCPU-hour ≈ $0.384 / 8 = $0.048 (node price incl. its memory)
waste = 280 × $0.048 × 730 ≈ $9,800/month</pre>
<p>כמעט עשרת אלפים דולר בחודש, על cores שלא עושים כלום. השאילתה הזו מוצאת אותם ב-cluster שלך, כשהיא מחסירה את מה שבשימוש ממה שבוקש:</p>
<pre>sum(kube_pod_container_resource_requests{resource="cpu"})
  - sum(rate(container_cpu_usage_seconds_total{container!=""}[5m]))</pre>
<p>הכפל את התוצאה במחיר ל-vCPU לשעה וב-730, ושים את המספר ב-dashboard. איך מורידים אותו עם rightsizing, consolidation ו-spot תקרא בשיעור <a href="#/lesson/k8s-cost">עלויות Kubernetes</a>.</p>
<p>עכשיו אפשר לענות על שלוש השאלות מההתחלה. החשבונית גדלה כי העסק גדל, והעלות למיליון בקשות ירדה. Lambda מתאים לשירות של המפתח אם הממוצע שלו נמוך מכמה עשרות בקשות בשנייה. והנחה של 60% לשלוש שנים משתלמת רק על קיבולת שתרוץ יותר מ-40% מהשעות, בחישוב על כל שלוש השנים.</p>
<p>המחירים בשיעור הזה ישתנו, והנוסחאות לא. כדי להעריך את הטראפיק שנכנס אליהן, ראה את השיעור <a href="#/lesson/math-napkin-estimation">הערכה על גב מפית</a>.</p>`
      }
    }
  ],
  diagram: `  $/month
    |                                       / serverless ($1.03 per 1M req)
    |                                     /
    |                                   /
140 |- - - - - - - - - - - - - - - - -/- - - - - - - 2 instances (HA)
    |                               / |
    |                             /   |
 70 |- - - - - - - - - - - - -/- -|- -|- - - - - - - 1 instance
    |                       /     |   |
    |                     /       |   |
    |                   /         |   |
    +-----------------/-----------+---+----------------> req/s (avg)
                                 26   52
          serverless cheaper  <--|-->  always-on cheaper`,
  handsOn: [
    { cmd: "python3 -c \"p=0.5*0.1*0.0000166667+0.2e-6; print(p*1e6, 70.08/(p*1e6), 70.08/(p*1e6)*1e6/2628000)\"", what: { en: "Lambda cost per 1M requests (512 MB, 100 ms), the monthly requests where one $70 instance breaks even, and that as average req/s. Change memory and duration to see the crossover move.", he: "עלות Lambda ל-1M בקשות (512 MB, 100 ms), כמה בקשות בחודש שבהן instance אחד של $70 מאוזן, ואותו דבר כ-req/s ממוצע. תשנה זיכרון ומשך ותראה את נקודת החיתוך זזה." } },
    { cmd: "aws ce get-cost-and-usage --time-period Start=2026-11-01,End=2026-12-01 --granularity MONTHLY --metrics UnblendedCost --group-by Type=DIMENSION,Key=SERVICE", what: { en: "Last month's cost per service from Cost Explorer: the numerator of your cost-per-request calculation.", he: "העלות של החודש שעבר לכל שירות מתוך Cost Explorer: המונה בחישוב העלות לבקשה." } },
    { cmd: "aws ec2 describe-spot-price-history --instance-types m6i.2xlarge --product-descriptions Linux/UNIX --max-items 5", what: { en: "Recent spot prices per AZ for an instance type; compare with the on-demand price to get the real discount.", he: "מחירי spot אחרונים לכל AZ לסוג instance; משווים למחיר ה-on-demand כדי לקבל את ההנחה האמיתית." } },
    { cmd: "kubectl top pods -A --sort-by=cpu | head -20", what: { en: "Actual CPU usage of the busiest pods; compare with their requests (kubectl describe) to find the idle requested cores you are paying for.", he: "שימוש ה-CPU בפועל של ה-Pod-ים העמוסים ביותר; משווים ל-requests שלהם (kubectl describe) כדי למצוא את ה-cores שבוקשו, עומדים בטלים ועולים לך כסף." } }
  ],
  mnemonic: {
    en: "\"730 hours, divide by traffic, commit above 1 − d, serverless until a few dozen req/s.\" Prices age; formulas don't.",
    he: "\"730 שעות, מחלקים בטראפיק, מתחייבים מעל 1 פחות d, ו-serverless עד כמה עשרות req/s.\" המחירים מתיישנים, הנוסחאות לא."
  },
  pitfalls: [
    { en: "Committing to peak capacity. Reservations bought for the daily peak sit idle half the day; commit only to the 24/7 floor.", he: "להתחייב על קיבולת השיא. Reservations שנקנו לשיא היומי עומדות בטלות חצי יום. מתחייבים רק על הרצפה שרצה 24/7." },
    { en: "Comparing serverless to an instance on compute price only, ignoring the API gateway/load balancer, HA (at least 2 instances) and the people running it.", he: "להשוות serverless ל-instance רק לפי מחיר ה-compute, ולהתעלם מה-API gateway או ה-Load Balancer, מ-HA (לפחות 2 instances) ומהאנשים שמתפעלים אותו." },
    { en: "Tiering storage to a cold class without checking minimum durations, retrieval fees and object counts; millions of small objects can make the 'cheap' tier cost more.", he: "להעביר אחסון לשכבה קרה בלי לבדוק זמן אחסון מינימלי, עמלות שליפה ומספר אובייקטים. מיליוני אובייקטים קטנים יכולים להפוך את השכבה ה\"זולה\" ליקרה יותר." },
    { en: "Tracking only the total bill. Without cost per request or per customer you cannot tell healthy growth from a cost regression.", he: "לעקוב רק אחרי סך החשבונית. בלי עלות לבקשה או ללקוח אי אפשר להבדיל בין גדילה בריאה לרגרסיה בעלויות." }
  ],
  interview: [
    {
      q: { en: "A Savings Plan offers 35% off. Your batch cluster runs 14 hours a day. Should you commit to its full size?", he: "Savings Plan מציע 35% הנחה. ה-cluster של ה-batch שלך רץ 14 שעות ביום. להתחייב על כל הגודל שלו?" },
      a: { en: "Break-even utilization is 1 − 0.35 = 65%. 14 / 24 ≈ 58%, below break-even, so committing the whole cluster loses money. Commit only to the part that runs 24/7 (if any), and run the batch hours on on-demand or, better, spot with checkpoints.", he: "ניצול ה-break-even הוא 1 − 0.35 = 65%. 14 / 24 ≈ 58%, מתחת ל-break-even, אז התחייבות על כל ה-cluster מפסידה כסף. מתחייבים רק על החלק שרץ 24/7 (אם יש כזה), ואת שעות ה-batch מריצים על on-demand, או עדיף על spot עם checkpoints." }
    },
    {
      q: { en: "How would you decide between Lambda and a container service for a new API?", he: "איך היית מחליט בין Lambda לשירות containers עבור API חדש?" },
      a: { en: "Compute cost per request (memory × duration × GB-s price + request fee, plus the gateway), and the always-on cost with HA. Divide to get the crossover in req/s. Then compare with expected average and peak traffic and its spikiness, and add non-price factors: cold starts vs latency SLO, max duration, connection pooling to the DB, and the team's ops load. Revisit when traffic grows past the crossover.", he: "מחשבים עלות לבקשה (זיכרון × משך × מחיר GB-s ועוד עמלת בקשה, ועוד ה-gateway), ואת העלות של שירות שרץ תמיד עם HA. מחלקים ומקבלים את נקודת החיתוך ב-req/s. משווים לטראפיק הממוצע והשיא הצפויים ולכמה הוא קופצני, ומוסיפים שיקולים שאינם מחיר: cold starts מול ה-SLO של latency, משך מקסימלי, connection pooling ל-DB ועומס התפעול על הצוות. בוחנים שוב כשהטראפיק עובר את נקודת החיתוך." }
    }
  ],
  quiz: [
    {
      q: { en: "An instance costs $0.20/hour. About how much per month on-demand?", he: "Instance עולה $0.20 לשעה. בערך כמה לחודש ב-on-demand?" },
      options: [
        { en: "$48", he: "$48" },
        { en: "$146", he: "$146" },
        { en: "$600", he: "$600" },
        { en: "$1,752", he: "$1,752" }
      ],
      answer: 1,
      explain: { en: "$0.20 × 730 = $146. $48 is just 10 days of it; $1,752 is a full year (8,760 hours).", he: "$0.20 × 730 = $146. $48 זה רק 10 ימים, ו-$1,752 זו עלות של שנה שלמה (8,760 שעות)." }
    },
    {
      q: { en: "A 1-year commitment gives 40% off. Above what utilization is it cheaper than on-demand?", he: "התחייבות לשנה נותנת 40% הנחה. מעל איזה ניצול היא זולה יותר מ-on-demand?" },
      options: [
        { en: "40%", he: "40%" },
        { en: "50%", he: "50%" },
        { en: "60%", he: "60%" },
        { en: "Always, a discount is a discount", he: "תמיד, הנחה זו הנחה" }
      ],
      answer: 2,
      explain: { en: "You pay 60% of the price for every hour. On-demand costs u × price. Break-even at u = 1 − 0.4 = 60%.", he: "משלמים 60% מהמחיר על כל שעה. On-demand עולה u כפול המחיר. ה-break-even הוא ב-u = 1 − 0.4 = 60%." }
    },
    {
      q: { en: "A function at 512 MB and 100 ms costs about $1.03 per 1M requests. One always-on instance costs $70/month. Where is the crossover?", he: "פונקציה של 512 MB ו-100 ms עולה בערך $1.03 ל-1M בקשות. Instance אחד שרץ תמיד עולה $70 לחודש. איפה נקודת החיתוך?" },
      options: [
        { en: "~2.6 req/s", he: "~2.6 req/s" },
        { en: "~26 req/s", he: "~26 req/s" },
        { en: "~260 req/s", he: "~260 req/s" },
        { en: "There is none; serverless is always cheaper", he: "אין כזו, serverless תמיד זול יותר" }
      ],
      answer: 1,
      explain: { en: "70 / 1.03 ≈ 68M requests/month; 68M / 2.63M seconds ≈ 26 req/s average. Above that, the instance is cheaper.", he: "70 / 1.03 ≈ 68M בקשות בחודש; 68M / 2.63M שניות ≈ 26 req/s בממוצע. מעל זה ה-instance זול יותר." }
    },
    {
      q: { en: "A cluster requests 400 vCPU but uses 120 on average. Why does the bill reflect 400?", he: "Cluster מבקש 400 vCPU אבל משתמש בממוצע ב-120. למה החשבונית משקפת 400?" },
      options: [
        { en: "The cloud bills Kubernetes per request object", he: "הענן מחייב את Kubernetes לפי אובייקט request" },
        { en: "The scheduler places pods by requests, so nodes must exist for all 400 vCPU", he: "ה-scheduler ממקם Pod-ים לפי requests, אז חייבים להיות nodes לכל 400 ה-vCPU" },
        { en: "Limits are billed, not requests", he: "מחייבים לפי limits, לא לפי requests" },
        { en: "It doesn't; you pay for the 120 used", he: "היא לא, משלמים על ה-120 שבשימוש" }
      ],
      answer: 1,
      explain: { en: "Nodes are paid per hour whether busy or idle, and the scheduler needs room for every request. 280 idle requested vCPU × ~$0.048 × 730 ≈ $9,800/month.", he: "על nodes משלמים לפי שעה, עמוסים או לא, וה-scheduler צריך מקום לכל request. 280 vCPU שבוקשו ועומדים בטלים × ~$0.048 × 730 ≈ $9,800 בחודש." }
    }
  ],
  playground: "mathcalc",
  related: ["cloud-data-transfer-costs", "k8s-cost", "math-napkin-estimation", "math-growth-forecasting"]
});
