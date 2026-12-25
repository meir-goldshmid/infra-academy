window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };

/* GPS & Navigation, part 2: from working knowledge to expert.
   Map matching and ETA, dead reckoning and Kalman filters, RTK and PPP, jamming and spoofing,
   GPS as the clock of data centers, and building a location platform at scale.
   Plus the glossary for the whole track and the on-call scenario gps-fleet-teleport. */
(function () {
  const t = (en, he) => ({ en, he });
  const same = (s) => ({ en: s, he: s });
  const sec = (hEn, hHe, en, he) => ({ h: t(hEn, hHe), body: t(en, he) });
  const q = (en, he, options, answer, exEn, exHe) => ({ q: t(en, he), options: options.map(o => Array.isArray(o) ? t(o[0], o[1]) : same(o)), answer, explain: t(exEn, exHe) });
  const qa = (qEn, qHe, aEn, aHe) => ({ q: t(qEn, qHe), a: t(aEn, aHe) });
  const run = (cmd, en, he) => ({ cmd, what: t(en, he) });

  /* ================================================================ 7. Map matching, rerouting, ETA, traffic */
  INFRA.lessons.push({
    id: "nav-map-matching-eta", track: "gps", order: 7, icon: "🚦", level: 2, minutes: 11,
    title: t("Map Matching, Rerouting, ETA and Live Traffic", "Map Matching, חישוב מחדש, זמן הגעה ופקקים חיים"),
    tldr: t("A navigator never shows the raw GPS dot. It snaps your noisy track to the most likely road (map matching), notices when you left the route, and predicts arrival from historical and live segment speeds. Those live speeds come from the same snapped tracks of thousands of other drivers: every user is also a traffic sensor.",
      "אפליקציית ניווט אף פעם לא מציגה את נקודת ה-GPS הגולמית. היא מצמידה את המסלול הרועש שלך לכביש הסביר ביותר (map matching), מזהה כשסטית מהמסלול, וחוזה את זמן ההגעה ממהירויות היסטוריות וחיות לכל קטע כביש. המהירויות החיות מגיעות מהמסלולים המוצמדים של אלפי נהגים אחרים: כל משתמש הוא גם חיישן תנועה."),
    intro: t(`<p>You're driving north on a highway, and a service road runs beside it, 12 meters away. The navigator shows you calmly in the right lane. Then you open the raw log of the drive, and a third of the points are on the service road, two are in a field, and one is on the bridge above you.</p>
<p>So how did the app know? We'll follow that noisy trace from the phone to the arrival time on the screen. By the end you'll be able to explain how an app picks the right road, when it should reroute, and how the drivers themselves become the traffic report.</p>`,
      `<p>אתה נוסע צפונה בכביש מהיר, ולידו, במרחק 12 מטר, עובר כביש שירות. אפליקציית הניווט מציגה אותך רגוע בנתיב הנכון. ואז אתה פותח את הלוג הגולמי של הנסיעה: שליש מהנקודות נמצאות על כביש השירות, שתיים בתוך שדה, ואחת על הגשר שמעליך.</p>
<p>אז איך האפליקציה ידעה? נלווה את המסלול הרועש הזה מהטלפון ועד זמן ההגעה שעל המסך. בסוף תדע להסביר איך אפליקציה בוחרת את הכביש הנכון, מתי היא צריכה לחשב מסלול מחדש, ואיך הנהגים עצמם הופכים לדיווח התנועה.</p>`),
    analogy: t("Following footprints in the snow that the wind has partly blown around: one print alone could be anywhere, but a line of them obviously follows the path. Map matching reads the whole line, not one print. And when a hundred people's footprints slow down in the same place, there's a puddle there: that's live traffic.",
      "ללכת אחרי עקבות בשלג שהרוח פיזרה חלקית: עקבה בודדת יכולה להיות בכל מקום, אבל שורה של עקבות ברור שהולכת לאורך השביל. map matching קורא את כל השורה, לא עקבה אחת. וכשהעקבות של מאה אנשים מאטות באותו מקום, יש שם שלולית: אלה פקקים חיים."),
    sections: [
      sec("Map matching: which road am I on?", "Map matching: על איזה כביש אני?",
        `<p>The obvious idea is to snap each point to the nearest road. It fails exactly where you need it: a fix with 10 m error near an interchange could be on the highway, the off-ramp or the parallel road.</p>
<p>One point can't settle it, but a <strong>sequence</strong> can. You were on the highway two seconds ago and there was no exit since, so you're still on it. Real matchers turn that reasoning into math, usually with a <strong>Hidden Markov Model</strong> (HMM), where the true state is hidden and we only see noisy signs of it:</p>
<ul><li><strong>Hidden states</strong> are the possible answers: the road segments within about 30 to 50 m of each fix.</li>
<li><strong>Emission probability</strong> asks how likely this fix is if you were on that segment. It's a Gaussian on the distance.</li>
<li><strong>Transition probability</strong> asks how plausible it is to drive from candidate A to candidate B in the time between fixes. The route distance between them should be close to the straight-line distance; a 3 km detour in 2 seconds is impossible.</li>
<li>The <strong>Viterbi</strong> algorithm combines the two and finds the most likely sequence of segments for the whole window.</li></ul>
<p>The transition part solves our service road: jumping there and back would need a long drive through the next junction, so those points are treated as noise.</p>
<p>Live navigation runs this online over a short window, and may revise the last few seconds; offline matching for analytics uses the full trip. OSRM's <code>/match</code> and Valhalla's Meili are open implementations.</p>
<p>Now the app knows which road you're on. Sometimes it's not the road it told you to take.</p>`,
        `<p>הרעיון המתבקש הוא להצמיד כל נקודה לכביש הקרוב ביותר. הוא נכשל בדיוק במקום שבו צריך אותו: מיקום עם שגיאה של 10 מטר ליד מחלף יכול להיות על הכביש המהיר, על רמפת היציאה או על הכביש המקביל.</p>
<p>נקודה אחת לא יכולה להכריע, אבל <strong>רצף</strong> של נקודות יכול. לפני שתי שניות היית על הכביש המהיר, ומאז לא הייתה יציאה, אז אתה עדיין עליו. מערכות אמיתיות הופכות את ההיגיון הזה לחישוב, בדרך כלל עם <strong>Hidden Markov Model</strong> (בקיצור HMM), מודל שבו המצב האמיתי נסתר ורואים רק סימנים רועשים שלו:</p>
<ul><li><strong>מצבים נסתרים</strong> הם התשובות האפשריות: קטעי הכביש בטווח של בערך 30 עד 50 מטר מכל מיקום.</li>
<li><strong>הסתברות פליטה</strong> שואלת כמה סביר המיקום הזה אם היית על הקטע הזה. זו התפלגות גאוסיאנית לפי המרחק.</li>
<li><strong>הסתברות מעבר</strong> שואלת כמה סביר לנסוע ממועמד אחד למועמד הבא בזמן שעבר בין שני מיקומים. המרחק לאורך הכביש ביניהם צריך להיות קרוב למרחק בקו ישר, ועיקוף של 3 קילומטר ב-2 שניות הוא בלתי אפשרי.</li>
<li>האלגוריתם <strong>Viterbi</strong> משלב את השניים, ומוצא את רצף הקטעים הסביר ביותר לכל החלון.</li></ul>
<p>הסתברות המעבר היא מה שמציל אותנו מכביש השירות. כדי לקפוץ לשם ולחזור צריך נסיעה ארוכה דרך המחלף הבא, ולכן הנקודות התועות נחשבות לרעש.</p>
<p>ניווט חי מריץ את זה online על חלון קצר, ולפעמים מתקן את השניות האחרונות. matching שרץ offline לצורכי ניתוח משתמש בכל הנסיעה. ה-<code>/match</code> של OSRM וה-Meili של Valhalla הם מימושים פתוחים.</p>
<p>עכשיו האפליקציה יודעת על איזה כביש אתה. לפעמים זה לא הכביש שהיא אמרה לך לקחת.</p>`),
      sec("You missed the turn: when to reroute", "פספסת את הפנייה: מתי לחשב מחדש",
        `<p>Rerouting too eagerly is as bad as too late. If every fix that jumps across the street starts a new calculation, the voice nags the driver and the servers burn capacity.</p>
<p>So the app waits for evidence. It declares you off-route only after the matched position is more than about 30 to 50 m from the route <em>and</em> the heading disagrees, for several consecutive fixes (a few seconds). In tunnels and urban canyons it keeps moving you along the route with dead reckoning instead, the subject of the next lesson.</p>
<p>When a reroute is needed, the request carries your current position, heading and speed. Without the heading, the server could answer with a U-turn in the middle of a highway.</p>
<p>The server can also take the initiative. Every few minutes it checks whether traffic changed enough that another route is now clearly faster (for example, more than a few minutes and a few percent better), and offers it.</p>
<blockquote>⚠️ Production tip: a bad map edit (a road marked closed) can cause a reroute storm: every driver near it asks for a new route at once. Rate-limit reroutes per client and watch the reroute rate per region as an SLI.</blockquote>
<p>"Traffic changed" is an easy sentence to write. Where does the server get it from?</p>`,
        `<p>חישוב מחדש להוט מדי גרוע בדיוק כמו חישוב מאוחר מדי. אם כל נקודה שקופצת לצד השני של הרחוב מפעילה חישוב חדש, הקול מציק לנהג והשרתים שורפים קיבולת.</p>
<p>לכן האפליקציה מחכה לראיות. היא מכריזה על סטייה רק אחרי שהמיקום המוצמד רחוק מהמסלול ביותר מ-30 עד 50 מטר בערך <em>וגם</em> הכיוון לא מתאים, במשך כמה מיקומים רצופים, כלומר כמה שניות. במנהרות וברחובות צרים בין בניינים גבוהים היא פשוט ממשיכה להזיז אותך לאורך המסלול בעזרת dead reckoning, הנושא של השיעור הבא.</p>
<p>כשבאמת צריך חישוב מחדש, הבקשה כוללת את המיקום, הכיוון והמהירות הנוכחיים. בלי הכיוון, השרת עלול לענות עם פרסה באמצע כביש מהיר.</p>
<p>היוזמה יכולה להגיע גם מהשרת. כל כמה דקות הוא בודק אם הפקקים השתנו מספיק כדי שמסלול אחר יהיה עכשיו מהיר בבירור (למשל, ביותר מכמה דקות ובכמה אחוזים), ומציע אותו.</p>
<blockquote>⚠️ טיפ לפרודקשן: עריכה גרועה במפה (כביש שסומן כסגור) יכולה לגרום לסערת חישובים מחדש: כל הנהגים לידו מבקשים מסלול חדש באותו רגע. הגבל את קצב החישובים מחדש לכל לקוח, ועקוב אחרי הקצב בכל אזור בתור SLI.</blockquote>
<p>קל לכתוב "הפקקים השתנו". אבל מאיפה השרת יודע את זה?</p>`),
      sec("Every driver is a traffic sensor", "כל נהג הוא חיישן תנועה",
        `<p>From the drivers. In the language of the field each phone is a <strong>probe</strong>, and live traffic is a <strong>streaming aggregation</strong> over anonymous probe data. Follow it from the phone to the red line on the map:</p>
<ol><li>Phones in navigation send a fix every second or every few seconds: position, speed, heading and time.</li>
<li>The pipeline map-matches each trace and computes the time spent on each segment.</li>
<li>For each segment and time window (say 1 to 5 minutes) it aggregates speeds from many vehicles, with a robust statistic (median, trimmed mean) that drops the one driver who stopped for coffee.</li>
<li>It blends the live speed with the historical profile for that segment, weekday and hour, weighted by how many probes it has. Two cars aren't enough to declare a jam.</li>
<li>It publishes a weight file or stream to the routing servers, and to the map tiles that paint roads red.</li></ol>
<p>Reports from users, road authorities and construction feeds are layered on top.</p>
<blockquote>💡 Real world: in 2020 an artist pulled a cart with 99 phones running navigation slowly down an empty Berlin street, and the map painted it as a traffic jam. Probe-based traffic trusts that phones are cars; robust systems check for that (speed variance, account diversity, device signals).</blockquote>
<p>With a fresh speed for every segment, can we just add up the times to get the arrival time?</p>`,
        `<p>מהנהגים. בשפה של התחום כל טלפון הוא <strong>probe</strong>, ופקקים חיים הם <strong>אגרגציה של stream</strong> על נתוני probe אנונימיים. ככה הם עוברים מהטלפון ועד הקו האדום במפה:</p>
<ol><li>טלפונים במצב ניווט שולחים מיקום כל שנייה או כל כמה שניות: מיקום, מהירות, כיוון וזמן.</li>
<li>ה-pipeline מריץ map matching על כל מסלול, ומחשב כמה זמן כל רכב בילה על כל קטע.</li>
<li>לכל קטע ולכל חלון זמן (נגיד 1 עד 5 דקות) הוא מאגד מהירויות מהרבה רכבים עם סטטיסטיקה עמידה (חציון או ממוצע חתוך), כדי שהנהג האחד שעצר לקפה לא ישפיע.</li>
<li>הוא משלב את המהירות החיה עם הפרופיל ההיסטורי של אותו קטע, באותו יום ובאותה שעה, לפי כמה probes יש לו. שני רכבים לא מספיקים כדי להכריז על פקק.</li>
<li>הוא מפרסם קובץ משקלים או stream לשרתי הניווט, ולאריחי המפה שצובעים כבישים באדום.</li></ol>
<p>מעל זה מוסיפים דיווחים ממשתמשים, מרשויות הכבישים ומעדכוני עבודות בכביש.</p>
<blockquote>💡 מהשטח: ב-2020 אמן משך לאט ברחוב ריק בברלין עגלה עם 99 טלפונים שהריצו ניווט, והמפה צבעה את הרחוב כפקק. פקקים שמבוססים על probes סומכים על כך שטלפונים הם רכבים. מערכות עמידות בודקות את זה (פיזור מהירויות, גיוון חשבונות, סימנים מהמכשיר).</blockquote>
<p>יש לנו עכשיו מהירות טרייה לכל קטע. האם מספיק לחבר את הזמנים כדי לקבל את זמן ההגעה?</p>`),
      sec("Predicting arrival time (ETA)", "חיזוי זמן ההגעה (ETA)",
        `<p>Summing the current segment times is wrong for long trips: by the time you reach a segment 40 minutes away, its traffic will have changed. Better ETAs add three things:</p>
<ul><li><strong>Time dependence.</strong> Use the speed expected when you'll <em>reach</em> each segment: the historical profile, plus the current deviation from it, which decays over time.</li>
<li><strong>Turn and junction delays.</strong> A left turn at a busy light costs far more than going straight on.</li>
<li><strong>Learned corrections.</strong> A model trained on actual trip times (gradient boosting, or graph neural networks at large providers) fixes systematic errors such as school zones, parking search at the destination and weather.</li></ul>
<p>To know whether it helped, measure ETA like an SLO: the error distribution (|predicted − actual| ÷ actual) at p50 and p90, per trip length and region. Users forgive a constant 2-minute buffer far more than a random ±10 minutes.</p>
<p>Back to the highway and the service road. The app never trusted a single dot. It matched the whole line, waited for evidence before rerouting, and learned about the jam from the matched lines of the drivers ahead of you. Remember it for any noisy data: the sequence knows more than the point.</p>
<p>In a tunnel there are no points at all, and the arrow keeps moving. The lesson on <a href="#/lesson/nav-dead-reckoning">dead reckoning and the Kalman filter</a> explains how. For the servers behind all this, see <a href="#/lesson/location-platform-scale">building a location platform</a>.</p>`,
        `<p>חיבור של הזמנים הנוכחיים טועה בנסיעות ארוכות: עד שתגיע לקטע שנמצא 40 דקות קדימה, הפקקים בו כבר ישתנו. ETA טוב יותר מוסיף שלושה דברים:</p>
<ul><li><strong>תלות בזמן.</strong> משתמשים במהירות שצפויה ברגע שבו <em>תגיע</em> לכל קטע: הפרופיל ההיסטורי, ועוד הסטייה הנוכחית ממנו, שדועכת עם הזמן.</li>
<li><strong>עיכובים בפניות ובצמתים.</strong> פנייה שמאלה ברמזור עמוס עולה הרבה יותר מנסיעה ישר.</li>
<li><strong>תיקונים נלמדים.</strong> מודל שמאומן על זמני נסיעה אמיתיים (gradient boosting, או graph neural networks אצל ספקים גדולים) מתקן שגיאות שיטתיות, כמו אזורי בתי ספר, חיפוש חניה ביעד ומזג אוויר.</li></ul>
<p>כדי לדעת אם משהו מזה עזר, מדוד ETA כמו SLO. קח את גודל השגיאה, כלומר ההפרש בין הזמן החזוי לזמן בפועל, חלקי הזמן בפועל, והסתכל על ה-p50 ועל ה-p90 שלה לפי אורך הנסיעה ולפי אזור. משתמשים סולחים על מרווח קבוע של 2 דקות הרבה יותר מאשר על סטייה אקראית של 10 דקות לכל כיוון.</p>
<p>נחזור לכביש המהיר ולכביש השירות. האפליקציה אף פעם לא סמכה על נקודה אחת. היא הצמידה את כל הקו, חיכתה לראיות לפני שחישבה מחדש, ולמדה על הפקק מהקווים המוצמדים של הנהגים שלפניך. זכור את זה לגבי כל מידע רועש: הרצף יודע יותר מהנקודה.</p>
<p>במנהרה אין נקודות בכלל, והחץ ממשיך לזוז. השיעור על <a href="#/lesson/nav-dead-reckoning">dead reckoning ומסנן Kalman</a> מסביר איך. על השרתים שמאחורי כל זה תקרא בשיעור על <a href="#/lesson/location-platform-scale">בניית פלטפורמת מיקום</a>.</p>`)
    ],
    handsOn: [
      run(`curl -s "https://router.project-osrm.org/match/v1/driving/34.7818,32.0853;34.7822,32.0866;34.7826,32.0879;34.7829,32.0893?radiuses=20;20;20;20&timestamps=0;10;20;30" | jq '.matchings[0] | {confidence, km: (.distance/1000)}, (.tracepoints[] | .name)'`,
        "Map-match a short noisy trace with OSRM's /match service: see the confidence and the street name each point snapped to.",
        "תריץ map matching על מסלול קצר ורועש עם שירות ה-/match של OSRM: תראה את רמת הביטחון ואת שם הרחוב שכל נקודה הוצמדה אליו."),
      run(`curl -s "https://router.project-osrm.org/table/v1/driving/34.7818,32.0853;35.2137,31.7683;34.9896,32.7940?annotations=duration" | jq '.durations | map(map(./60|floor))'`,
        "A duration matrix (minutes) between Tel Aviv, Jerusalem and Haifa: the building block of dispatch and delivery planning.",
        "מטריצת זמנים (בדקות) בין תל אביב, ירושלים וחיפה: אבן הבניין של שיבוץ נהגים ותכנון משלוחים."),
      run(`python3 -c "import statistics as s; v=[52,48,55,3,50,47,51]; print('mean',round(s.mean(v)),'median',s.median(v))"`,
        "Why traffic uses robust statistics: one stopped car (3 km/h) drags the mean but not the median.",
        "למה פקקים משתמשים בסטטיסטיקה עמידה: רכב אחד שעומד (3 קמ\"ש) מוריד את הממוצע, אבל לא את החציון.")
    ],
    mnemonic: t("Snap the line, not the dot. Every driver is a sensor.", "תצמיד את הקו, לא את הנקודה. כל נהג הוא חיישן."),
    pitfalls: [
      t("Snapping each fix to the nearest road. At interchanges and parallel roads it flips between them; use HMM matching over a window.",
        "להצמיד כל מיקום לכביש הקרוב ביותר. במחלפים ובכבישים מקבילים הוא מדלג ביניהם; תשתמש ב-HMM matching על חלון."),
      t("Painting a jam from two probes. Low-volume roads need the historical profile and a minimum sample size, or one parked courier turns a street red.",
        "לצבוע פקק לפי שני probes. כבישים עם מעט תנועה צריכים פרופיל היסטורי ומספר דגימות מינימלי, אחרת שליח אחד שחונה צובע רחוב שלם באדום."),
      t("Keeping raw traces forever. Probe data is personal data; aggregate quickly, drop identifiers, and trim the start and end of trips (home and work).",
        "לשמור מסלולים גולמיים לנצח. נתוני probes הם מידע אישי; תאגד מהר, תוריד מזהים, ותחתוך את ההתחלה והסוף של נסיעות (בית ועבודה).")
    ],
    interview: [
      qa("How would you build live traffic from phone GPS data?", "איך היית בונה פקקים חיים מנתוני GPS של טלפונים?",
        "Ingest probes into a stream (Kafka, keyed by device), map-match each trace with an HMM, emit segment traversal times, aggregate per segment in 1 to 5 minute windows with a robust statistic and a minimum count, blend with historical profiles, and publish weights to routing and tiles. Anonymize early, and watch for fake probes.",
        "קולטים probes ל-stream (Kafka, עם מפתח לפי מכשיר), מריצים map matching עם HMM על כל מסלול, מוציאים זמני מעבר לכל קטע, מאגדים לכל קטע בחלונות של 1 עד 5 דקות עם סטטיסטיקה עמידה ומספר דגימות מינימלי, משלבים עם פרופילים היסטוריים, ומפרסמים משקלים לשרתי הניווט ולאריחי המפה. מבצעים אנונימיזציה מוקדם, ושמים עין על probes מזויפים."),
      qa("Why is an ETA for a 2-hour drive harder than for a 10-minute drive?", "למה ETA לנסיעה של שעתיים קשה יותר מאשר לנסיעה של 10 דקות?",
        "Because the traffic on later segments will be different when you get there. You need time-dependent prediction: the historical profile for the arrival time at each segment plus a decaying current deviation, then a learned correction. Short trips are mostly current conditions.",
        "כי הפקקים בקטעים המאוחרים יהיו שונים כשתגיע אליהם. צריך חיזוי תלוי זמן: הפרופיל ההיסטורי לשעת ההגעה לכל קטע ועוד הסטייה הנוכחית שדועכת, ואחר כך תיקון נלמד. בנסיעות קצרות זה בעיקר המצב הנוכחי.")
    ],
    quiz: [
      q("What does the transition probability in HMM map matching capture?", "מה הסתברות המעבר ב-HMM map matching מבטאת?",
        [["How close a fix is to a road", "כמה מיקום קרוב לכביש"], ["Whether driving from one candidate road to the next in that time is plausible", "האם סביר לנסוע ממועמד אחד לבא אחריו בזמן הזה"], ["The GPS accuracy", "את הדיוק של ה-GPS"], ["The speed limit", "את המהירות המותרת"]], 1,
        "Route distance between candidates should match the straight-line distance between fixes.", "המרחק לאורך הכביש בין המועמדים צריך להתאים למרחק בקו ישר בין המיקומים."),
      q("Why use the median speed per segment?", "למה משתמשים בחציון של המהירות לכל קטע?",
        [["It's faster to compute", "מהיר יותר לחשב"], ["Outliers like a parked car don't drag it", "ערכים חריגים, כמו רכב חונה, לא מושכים אותו"], ["The mean is illegal for traffic", "אסור להשתמש בממוצע לפקקים"], ["It needs fewer probes", "הוא צריך פחות probes"]], 1,
        "Robust statistics keep one odd vehicle from painting a jam.", "סטטיסטיקה עמידה מונעת מרכב חריג אחד לצבוע פקק."),
      q("A road is wrongly marked closed and thousands of drivers reroute at once. What protects the backend?", "כביש סומן בטעות כסגור ואלפי נהגים מחשבים מסלול מחדש באותו רגע. מה מגן על ה-backend?",
        [["Bigger servers only", "רק שרתים גדולים יותר"], ["Per-client reroute rate limits and a reroute-rate SLI with alerting", "הגבלת קצב לחישוב מחדש לכל לקוח, ו-SLI של קצב החישובים מחדש עם התראה"], ["Disabling map matching", "לכבות את ה-map matching"], ["Longer GPS intervals", "מרווחים ארוכים יותר בין מיקומי GPS"]], 1,
        "Treat reroutes like retries: bound them and watch them.", "תתייחס לחישובים מחדש כמו ל-retries: תגביל אותם ותעקוב אחריהם.")
    ],
    playground: "route",
    related: ["nav-routing", "nav-dead-reckoning", "location-platform-scale"]
  });

  /* ================================================================ 8. Dead reckoning & Kalman */
  INFRA.lessons.push({
    id: "nav-dead-reckoning", track: "gps", order: 8, icon: "🚇", level: 2, minutes: 11,
    title: t("Dead Reckoning, IMUs and the Kalman Filter", "כש-GPS נעלם: dead reckoning, חיישני תנועה ומסנן Kalman"),
    tldr: t("When GPS disappears (tunnels, parking garages, canyons), you estimate position from motion: wheel speed and heading in a car, step counting on foot, or accelerometers and gyros (an IMU). That estimate drifts, and the error grows with time. A Kalman filter blends the smooth-but-drifting motion estimate with noisy-but-unbiased GPS, weighting each by how much it currently trusts it.",
      "כש-GPS נעלם (מנהרות, חניונים, רחובות צרים), מעריכים את המיקום מהתנועה: מהירות הגלגלים וכיוון ברכב, ספירת צעדים ברגל, או מדי תאוצה ו-gyros (IMU). ההערכה הזאת נסחפת, והשגיאה גדלה עם הזמן. Kalman filter משלב את הערכת התנועה, שהיא חלקה אבל נסחפת, עם GPS, שהוא רועש אבל לא מוטה, ונותן לכל אחד משקל לפי כמה הוא סומך עליו באותו רגע."),
    intro: t(`<p>You drive into the Carmel Tunnels in Haifa. The phone loses every satellite within a second, and still the arrow keeps moving at your speed, and even takes the curve with you. You come out on the other side, the arrow jumps a few meters sideways, and everything is back to normal.</p>
<p>By the end you'll be able to explain the moving arrow, the small jump at the exit, and the filter behind both.</p>`,
      `<p>אתה נכנס למנהרות הכרמל בחיפה. הטלפון מאבד את כל הלוויינים תוך שנייה, ובכל זאת החץ ממשיך לזוז במהירות שלך, ואפילו לוקח איתך את העיקול. אתה יוצא בצד השני, החץ קופץ כמה מטרים הצידה, והכול חוזר לשגרה.</p>
<p>בסוף השיעור תדע להסביר את החץ שזז, את הקפיצה הקטנה ביציאה, ואת ה-filter שמאחורי שניהם.</p>`),
    analogy: t("Walking across a dark room with your eyes closed: you count steps and keep your direction, and you're fine for a few meters, then you drift. Every time someone flashes a light for a second you correct, a lot if you were unsure, a little if you were confident. That's dead reckoning plus a Kalman filter.",
      "ללכת בחדר חשוך עם עיניים עצומות: אתה סופר צעדים ושומר על כיוון, וזה עובד כמה מטרים, ואז אתה נסחף. בכל פעם שמישהו מדליק אור לשנייה אתה מתקן, הרבה אם לא היית בטוח, ומעט אם היית בטוח. זה dead reckoning יחד עם Kalman filter."),
    sections: [
      sec("Dead reckoning: position from motion", "Dead reckoning: מיקום מתוך תנועה",
        `<p>If you know where you started, how far you went and in which direction, you know where you are. That's <strong>dead reckoning</strong>, and sailors did it with a log line and a compass. Today sensors do it, and the choice of sensor decides how fast the estimate <strong>drifts</strong> from the truth. Compare the last column:</p>
<table><tr><th>Setting</th><th>Distance from</th><th>Direction from</th><th>Typical drift</th></tr>
<tr><td>Car navigation</td><td>Wheel speed (CAN bus) or GNSS speed</td><td>Gyro (yaw rate)</td><td>1 to 3% of distance driven</td></tr>
<tr><td>Phone on foot (PDR)</td><td>Step count × step length</td><td>Magnetometer + gyro</td><td>2 to 5% of distance, worse near steel</td></tr>
<tr><td>Pure IMU (accelerometer integrated twice)</td><td>Acceleration</td><td>Gyro</td><td>Grows with time squared: meters within tens of seconds for MEMS</td></tr></table>
<p>The last row stands out. An <strong>IMU</strong> is a chip with accelerometers and gyros. Integrating acceleration once gives speed and twice gives distance, but the double integration also turns a tiny bias into a huge error. A bias of 0.01 m/s² (about 1 mg) gives <code>½ · b · t²</code> = 18 m after 60 s and 450 m after 5 minutes.</p>
<p>That's why cars use the wheels. Their speed is measured directly, so only the heading drifts. But it still drifts, and every so often a GPS fix arrives with its own noise. Which of the two should we believe?</p>`,
        `<p>אם אתה יודע מאיפה יצאת, כמה התקדמת ולאיזה כיוון, אתה יודע איפה אתה. זה <strong>dead reckoning</strong>, ומלחים עשו אותו עם חבל מדידה ומצפן. היום עושים את זה חיישנים, ובחירת החיישן קובעת כמה מהר ההערכה <strong>נסחפת</strong> מהאמת. השווה את העמודה האחרונה:</p>
<table><tr><th>מצב</th><th>המרחק מגיע מ...</th><th>הכיוון מגיע מ...</th><th>סחיפה טיפוסית</th></tr>
<tr><td>ניווט ברכב</td><td>מהירות הגלגלים (CAN bus) או מהירות מ-GNSS</td><td>gyro (קצב סיבוב)</td><td>1 עד 3% מהמרחק שנסעת</td></tr>
<tr><td>טלפון בהליכה (PDR)</td><td>מספר צעדים כפול אורך צעד</td><td>מגנטומטר ו-gyro</td><td>2 עד 5% מהמרחק, וגרוע יותר ליד פלדה</td></tr>
<tr><td>IMU בלבד (אינטגרציה כפולה של התאוצה)</td><td>תאוצה</td><td>gyro</td><td>גדלה עם ריבוע הזמן: מטרים בתוך עשרות שניות עם חיישני MEMS</td></tr></table>
<p>השורה האחרונה בולטת. <strong>IMU</strong> הוא שבב עם מדי תאוצה ו-gyros. אינטגרציה אחת של התאוצה נותנת מהירות ושתיים נותנות מרחק, אבל האינטגרציה הכפולה גם הופכת הטיה זעירה לשגיאה ענקית. הטיה של 0.01 מטר לשנייה בריבוע (בערך 1 mg) נותנת <code>½ · b · t²</code>, כלומר 18 מטר אחרי 60 שניות ו-450 מטר אחרי 5 דקות.</p>
<p>לכן רכבים משתמשים בגלגלים. את המהירות שלהם מודדים ישירות, ורק הכיוון נסחף. אבל הוא עדיין נסחף, ומדי פעם מגיע מיקום GPS עם רעש משלו. למי משניהם להאמין?</p>`),
      sec("The Kalman filter: how much to believe each source", "Kalman filter: כמה להאמין לכל מקור",
        `<p>To both, in proportion to how sure each one is. That's the whole idea of the <strong>Kalman filter</strong>. It keeps a <strong>state</strong> x (position, velocity, heading, sensor biases) and a <strong>covariance</strong> P, which says how unsure it is about each of them. Then it loops over two steps. Read the comments first, the algebra can wait:</p>
<pre>predict:  x = f(x, motion)          P = F·P·Fᵀ + Q      # move, and become less sure
update:   K = P·Hᵀ·(H·P·Hᵀ + R)⁻¹                      # how much to trust this fix
          x = x + K·(z − H·x)        P = (I − K·H)·P    # correct, and become more sure</pre>
<p>Three letters carry the meaning:</p>
<ul><li><strong>Q</strong> is how noisy the motion model is. A cheap gyro means a big Q.</li>
<li><strong>R</strong> is how noisy the measurement is: GPS σ², taken from its accuracy or HDOP.</li>
<li><strong>K</strong>, the Kalman gain, is the result: 0 means ignore the fix, 1 means jump to it.</li></ul>
<p>Now the jump at the tunnel exit makes sense. Inside there are only predict steps, so P keeps growing. The first fix outside gets a big K and pulls the arrow to it.</p>
<p>Turning isn't linear, so real systems use the <strong>Extended</strong> (EKF) or <strong>Unscented</strong> (UKF) version. They also estimate the sensor biases as part of the state: the filter learns your gyro's offset while GPS is good, and uses it when GPS is gone.</p>
<p>All this assumes the fix is noisy but honest. What if it's simply wrong?</p>`,
        `<p>לשניהם, לפי כמה כל אחד בטוח בעצמו. זה כל הרעיון של <strong>Kalman filter</strong>. הוא מחזיק <strong>state</strong> בשם x (מיקום, מהירות, כיוון וההטיות של החיישנים) ו-<strong>covariance</strong> בשם P, שאומר כמה הוא לא בטוח בכל אחד מהם. אחר כך הוא חוזר על שני צעדים. קרא קודם את ההערות, האלגברה יכולה לחכות:</p>
<pre>predict:  x = f(x, motion)          P = F·P·Fᵀ + Q      # move, and become less sure
update:   K = P·Hᵀ·(H·P·Hᵀ + R)⁻¹                      # how much to trust this fix
          x = x + K·(z − H·x)        P = (I − K·H)·P    # correct, and become more sure</pre>
<p>שלוש אותיות נושאות את המשמעות:</p>
<ul><li><strong>Q</strong> אומר כמה רועש מודל התנועה. gyro זול אומר Q גדול.</li>
<li><strong>R</strong> אומר כמה רועשת המדידה: ה-σ² של ה-GPS, לפי ה-accuracy או ה-HDOP.</li>
<li><strong>K</strong>, ה-Kalman gain, הוא התוצאה: 0 אומר להתעלם מהמיקום, ו-1 אומר לקפוץ אליו.</li></ul>
<p>עכשיו הקפיצה ביציאה מהמנהרה מובנת. בפנים יש רק צעדי predict, ולכן P רק גדל. המיקום הראשון בחוץ מקבל K גדול, ומושך אליו את החץ.</p>
<p>פנייה היא לא תנועה ליניארית, ולכן מערכות אמיתיות משתמשות בגרסת <strong>Extended</strong> (EKF) או בגרסת <strong>Unscented</strong> (UKF). הן גם מעריכות את ההטיות של החיישנים כחלק מה-state: ה-filter לומד את ההטיה של ה-gyro שלך כשה-GPS טוב, ומשתמש בה כשה-GPS נעלם.</p>
<p>כל זה מניח שהמיקום רועש, אבל לא משקר. ומה אם הוא פשוט שגוי?</p>`),
      sec("Gating: when not to believe GPS", "Gating: מתי לא להאמין ל-GPS",
        `<p>The filter comes with a lie detector. Before using a fix, compute the <strong>innovation</strong> y, the fix minus the prediction, and its expected spread <code>S = H·P·Hᵀ + R</code>. Together they say how surprising the fix is, as a normalized distance <code>d² = yᵀ·S⁻¹·y</code>.</p>
<p>That number follows a chi-square distribution, so we can put a limit on it. For a 2D fix, d² above about 9.2 happens only 1% of the time by chance, and we reject it. This is called <strong>gating</strong>. It catches multipath jumps, wrong Wi-Fi fixes, and the first fixes of a spoofing attack, when the position teleports 5 km.</p>
<p>But don't reject forever. After several rejections in a row, the filter itself may be the one that's wrong, so inflate P and accept again. To see the difference, turn on "City multipath jumps" in the playground with and without gating.</p>
<p>Who actually uses all this?</p>`,
        `<p>ל-filter יש גלאי שקרים מובנה. לפני שמשתמשים במיקום, מחשבים את ה-<strong>innovation</strong> שנקרא y, כלומר המיקום פחות התחזית, ואת הפיזור הצפוי שלו, <code>S = H·P·Hᵀ + R</code>. ביחד הם אומרים כמה המיקום מפתיע, בתור מרחק מנורמל <code>d² = yᵀ·S⁻¹·y</code>.</p>
<p>המספר הזה מתפלג chi-square, ולכן אפשר לקבוע לו גבול. במיקום דו-ממדי, d² מעל בערך 9.2 קורה במקרה רק ב-1% מהפעמים, ואז דוחים את המיקום. לזה קוראים <strong>gating</strong>. הוא תופס קפיצות של multipath, מיקומי Wi-Fi שגויים, ואת המיקומים הראשונים של מתקפת spoofing, כשהמיקום משתגר 5 קילומטר.</p>
<p>אבל לא דוחים לנצח. אחרי כמה דחיות ברצף, אולי ה-filter הוא זה שטועה, ולכן מגדילים את P ומקבלים שוב. כדי לראות את ההבדל, הפעל "קפיצות multipath בעיר" ב-playground, עם gating ובלי.</p>
<p>מי משתמש בכל זה בפועל?</p>`),
      sec("Where you meet this in practice", "איפה פוגשים את זה בפועל",
        `<p>The better the sensors, the longer a device can go without satellites:</p>
<ul><li><strong>Phones</strong>: the fused location provider blends GNSS, Wi-Fi and sensors, which is why the blue dot keeps moving for a few seconds when you walk into a mall.</li>
<li><strong>Car head units and phones in cars</strong>: "untethered" dead reckoning chips (GNSS + IMU in one module) keep the arrow moving through tunnels, in Tel Aviv as in Haifa.</li>
<li><strong>Drones and robots</strong>: PX4 and ArduPilot run an EKF with IMU, GNSS, barometer, magnetometer and optical flow; ROS has <code>robot_localization</code>.</li>
<li><strong>Aircraft and ships</strong>: high-grade inertial systems (ring laser or fiber gyros) drift under about 1.8 km per hour of flight. They are the backup when GNSS is jammed.</li></ul>
<blockquote>💡 For a backend engineer the same idea is everywhere: smooth a noisy metric with an estimate of the trend, and treat a point far outside the expected band as suspect, not as truth.</blockquote>
<p>So in the Carmel Tunnels, motion sensors moved the arrow while the uncertainty grew, and at the exit one good fix got most of the trust. Remember the rhythm: predict and doubt, measure and trust.</p>
<p>R depends on <a href="#/lesson/gps-errors-accuracy">where GPS errors come from</a>. For fixes that lie on purpose, continue to <a href="#/lesson/gnss-jamming-spoofing">jamming and spoofing</a>.</p>`,
        `<p>ככל שהחיישנים טובים יותר, המכשיר מחזיק יותר זמן בלי לוויינים:</p>
<ul><li><strong>טלפונים</strong>: ה-fused location provider משלב GNSS, Wi-Fi וחיישנים, ולכן הנקודה הכחולה ממשיכה לזוז כמה שניות כשאתה נכנס לקניון.</li>
<li><strong>מערכות מולטימדיה וטלפונים ברכב</strong>: שבבי dead reckoning "עצמאיים" (GNSS ו-IMU במודול אחד) ממשיכים להזיז את החץ בתוך מנהרות, בתל אביב כמו בחיפה.</li>
<li><strong>רחפנים ורובוטים</strong>: PX4 ו-ArduPilot מריצים EKF עם IMU, GNSS, ברומטר, מגנטומטר ו-optical flow; ב-ROS יש את <code>robot_localization</code>.</li>
<li><strong>מטוסים וספינות</strong>: מערכות אינרציאליות ברמה גבוהה (ring laser או fiber gyros) נסחפות בפחות מ-1.8 קילומטר בערך לכל שעת טיסה. הן הגיבוי כש-GNSS משובש.</li></ul>
<blockquote>💡 למהנדס backend אותו רעיון נמצא בכל מקום: מחליקים מדד רועש בעזרת הערכה של המגמה, ומתייחסים לנקודה שרחוקה מאוד מהטווח הצפוי כחשודה, לא כאמת.</blockquote>
<p>אז במנהרות הכרמל חיישני התנועה הזיזו את החץ בזמן שאי-הוודאות גדלה, וביציאה מיקום טוב אחד קיבל את רוב האמון. זכור את הקצב: חוזים ומטילים ספק, מודדים וסומכים.</p>
<p>הערך של R תלוי בשאלה <a href="#/lesson/gps-errors-accuracy">מאיפה מגיעות השגיאות של GPS</a>. ועל מיקום שמשקר בכוונה תקרא בשיעור על <a href="#/lesson/gnss-jamming-spoofing">jamming ו-spoofing</a>.</p>`)
    ],
    handsOn: [
      run(`python3 -c "b=0.01; print({t: round(.5*b*t*t,1) for t in (10,60,300)}, 'meters of drift from a 1 mg accelerometer bias')"`,
        "See why nobody double-integrates a phone accelerometer for long: drift grows with time squared.",
        "תראה למה אף אחד לא עושה אינטגרציה כפולה למד התאוצה של הטלפון לאורך זמן: הסחיפה גדלה עם ריבוע הזמן."),
      run(`python3 - <<'EOF'
import random
x, P, Q, R = 0.0, 1.0, 0.5, 25.0          # 1D: position, variance, motion noise, GPS variance (5 m sigma)
truth = 0.0
for t in range(30):
    truth += 10; x += 10; P += Q          # predict: we moved 10 m
    if 10 <= t < 20: print(t, 'tunnel', round(abs(x-truth),1), 'P', round(P,1)); continue
    z = truth + random.gauss(0, 5)        # update with a noisy fix
    K = P / (P + R); x += K * (z - x); P *= (1 - K)
    print(t, 'K', round(K,2), 'err', round(abs(x-truth),1))
EOF`,
        "A 1D Kalman filter in 10 lines: watch K shrink while GPS is steady, P grow in the tunnel, and K jump on exit.",
        "Kalman filter חד-ממדי ב-10 שורות: תראה איך K קטן כשה-GPS יציב, איך P גדל במנהרה, ואיך K קופץ ביציאה."),
      run(`adb shell dumpsys sensorservice | grep -iE "accel|gyro|magnet" | head`,
        "List the motion sensors on an Android phone and their rates: the inputs a fused location provider has to work with.",
        "תציג את חיישני התנועה בטלפון Android ואת הקצבים שלהם: הקלטים שה-fused location provider עובד איתם.")
    ],
    mnemonic: t("Predict and doubt, measure and trust. P grows in the dark, K jumps at the light.", "חוזים ומטילים ספק, מודדים וסומכים. P גדל בחושך, K קופץ באור."),
    pitfalls: [
      t("Double-integrating a phone accelerometer for indoor navigation. MEMS bias turns into tens of meters in a minute; use steps, Wi-Fi or beacons.",
        "לעשות אינטגרציה כפולה למד התאוצה של טלפון לניווט בתוך מבנה. ההטיה של MEMS הופכת לעשרות מטרים תוך דקה; תשתמש בצעדים, ב-Wi-Fi או ב-beacons."),
      t("Hard-coding R. GPS noise changes from 3 m to 50 m between open road and downtown; feed the reported accuracy into R.",
        "לקבע את R בקוד. הרעש של GPS משתנה מ-3 מטר ל-50 מטר בין כביש פתוח למרכז העיר; תכניס את ה-accuracy המדווח ל-R."),
      t("Gating without a way back. If the filter rejects every fix after a real jump (a ferry, a car on a train), it never recovers. Reset after N rejections.",
        "לעשות gating בלי דרך חזרה. אם ה-filter דוחה כל מיקום אחרי קפיצה אמיתית (מעבורת, רכב על רכבת), הוא לעולם לא מתאושש. תאפס אחרי N דחיות.")
    ],
    interview: [
      qa("Explain the Kalman gain to a non-specialist.", "תסביר את ה-Kalman gain למישהו שהוא לא מומחה.",
        "It's the trust ratio between your prediction and the new measurement. If you're very sure of where you are and the sensor is noisy, K is small and you barely move. If you've been guessing for a while (a tunnel) and the sensor is good, K is near 1 and you jump to the measurement.",
        "זה יחס האמון בין התחזית שלך למדידה החדשה. אם אתה מאוד בטוח איפה אתה והחיישן רועש, K קטן וכמעט לא זזים. אם ניחשת כבר הרבה זמן (מנהרה) והחיישן טוב, K קרוב ל-1 וקופצים למדידה."),
      qa("Why do cars use wheel speed instead of integrating the accelerometer?", "למה רכבים משתמשים במהירות הגלגלים במקום לעשות אינטגרציה למד התאוצה?",
        "Position from acceleration needs two integrations, so a constant bias grows with t²: a 1 mg bias is 18 m after a minute. Wheel speed measures velocity directly, so only one integration, and the error grows linearly and slowly (scale error of about 1%).",
        "מיקום מתאוצה דורש שתי אינטגרציות, אז הטיה קבועה גדלה עם t²: הטיה של 1 mg היא 18 מטר אחרי דקה. מהירות הגלגלים מודדת מהירות ישירות, אז יש רק אינטגרציה אחת, והשגיאה גדלה ליניארית ולאט (שגיאת קנה מידה של בערך 1%).")
    ],
    quiz: [
      q("In a long tunnel, what happens to the Kalman filter's uncertainty P?", "במנהרה ארוכה, מה קורה לאי-הוודאות P של ה-Kalman filter?",
        [["It shrinks", "קטנה"], ["It grows with every predict step", "גדלה בכל צעד predict"], ["It stays fixed", "נשארת קבועה"], ["It resets to zero", "מתאפסת"]], 1,
        "Predict adds Q each step and there are no updates to reduce it.", "כל predict מוסיף Q, ואין עדכונים שיקטינו אותה."),
      q("An accelerometer bias of 0.01 m/s². Error after 60 s of pure integration?", "הטיה של 0.01 מטר לשנייה בריבוע במד התאוצה. מה השגיאה אחרי 60 שניות של אינטגרציה בלבד?",
        [["0.6 m", "0.6 מטר"], ["6 m", "6 מטר"], ["18 m", "18 מטר"], ["36 m", "36 מטר"]], 2,
        "½ · 0.01 · 60² = 18 m.", "½ · 0.01 · 60² = 18 מטר."),
      q("A fix lands 400 m from the prediction with a small S. What should gating do?", "מיקום נוחת 400 מטר מהתחזית, כש-S קטן. מה ה-gating צריך לעשות?",
        [["Accept it fully", "לקבל אותו במלואו"], ["Reject it as an outlier (for now)", "לדחות אותו כחריג (בינתיים)"], ["Average it with the last fix", "למצע אותו עם המיקום הקודם"], ["Restart the receiver", "להפעיל מחדש את המקלט"]], 1,
        "A huge normalized innovation is unlikely by chance: multipath, a bad Wi-Fi fix or spoofing.", "innovation מנורמל ענקי לא סביר במקרה: multipath, מיקום Wi-Fi שגוי או spoofing.")
    ],
    playground: "fusion",
    related: ["gps-errors-accuracy", "nav-map-matching-eta", "gnss-jamming-spoofing"]
  });

  /* ================================================================ 9. RTK & PPP */
  INFRA.lessons.push({
    id: "gnss-rtk-ppp", track: "gps", order: 9, icon: "📏", level: 3, minutes: 11,
    title: t("Centimeter GNSS: RTK, PPP and Correction Services", "GNSS ברמת סנטימטר: RTK, PPP ושירותי תיקונים"),
    tldr: t("Ordinary GNSS measures the code and gets meters. Precision GNSS measures the carrier wave itself (19 cm wavelength on L1) and gets centimeters, once it figures out the whole number of wavelengths. RTK does that with a nearby base station streaming corrections over the internet (NTRIP); PPP does it alone with precise satellite orbits and clocks, but needs minutes to converge.",
      "GNSS רגיל מודד את הקוד ומקבל דיוק של מטרים. GNSS מדויק מודד את הגל הנושא עצמו (אורך גל של 19 ס\"מ ב-L1) ומקבל סנטימטרים, אחרי שהוא מבין כמה אורכי גל שלמים יש בדרך. RTK עושה את זה עם תחנת בסיס קרובה שמזרימה תיקונים דרך האינטרנט (NTRIP); PPP עושה את זה לבד עם מסלולים ושעונים מדויקים של הלוויינים, אבל צריך דקות כדי להתכנס."),
    intro: t(`<p>A farmer asks why the tractor drives itself along rows a few centimeters apart, while the phone in the same cab can't decide which side of the fence it's on. Both listen to the same satellites. The tractor's receiver isn't simply "more expensive", it measures something else.</p>
<p>By the end you'll know what it measures, why it needs help from outside, how to choose between the kinds of help, and what to monitor once centimeters are part of your production system.</p>`,
      `<p>חקלאי שואל למה הטרקטור נוסע לבד לאורך שורות במרחק של כמה סנטימטרים, בזמן שהטלפון באותו תא נהג לא מצליח להחליט באיזה צד של הגדר הוא. שניהם מקשיבים לאותם לוויינים. המקלט של הטרקטור הוא לא סתם "יקר יותר", הוא מודד משהו אחר.</p>
<p>בסוף השיעור תדע מה הוא מודד, למה הוא צריך עזרה מבחוץ, איך בוחרים בין סוגי העזרה, ומה לנטר כשסנטימטרים הם חלק ממערכת הפרודקשן שלך.</p>`),
    analogy: t("Measuring a hallway with a tape that has only meter marks (code) versus counting floor tiles (carrier phase): tiles are far more precise, but only if you know how many whole tiles you skipped at the start. RTK is a friend at the other end of the hallway who already counted them and calls you with the number.",
      "למדוד מסדרון עם סרט מידה שיש עליו רק סימני מטרים (קוד) לעומת לספור מרצפות (carrier phase): המרצפות מדויקות בהרבה, אבל רק אם אתה יודע כמה מרצפות שלמות דילגת עליהן בהתחלה. RTK הוא חבר בקצה השני של המסדרון שכבר ספר אותן ומתקשר להגיד לך את המספר."),
    sections: [
      sec("Measuring the wave instead of the code", "למדוד את הגל במקום את הקוד",
        `<p>A phone measures the C/A code, a pattern of chips each about 293 m long. A good receiver aligns to about 1% of a chip, so even at its best it has a few decimeters of noise. Under the code there is a finer ruler, the <strong>carrier</strong> wave itself. Its wavelength is only <strong>19.0 cm</strong> on L1 (24.4 cm on L2, 25.5 cm on L5), and a receiver can track its phase to a millimeter or two.</p>
<p>The catch is that all waves look alike. The receiver knows precisely the <em>fraction</em> of a wavelength, but not how many <em>whole</em> wavelengths lie between it and the satellite. That unknown integer is the <strong>ambiguity N</strong>, and it sits in the middle of the equation:</p>
<pre>phase_range = distance + clock terms + atmosphere − λ·N + noise(mm)</pre>
<p>Solve N correctly (a "fixed" solution) and the millimeter noise gives you centimeters. Get it wrong and you're off by multiples of 19 cm, with full confidence. And if the receiver loses lock for a moment, under a bridge or a tree, that's a <strong>cycle slip</strong> and N must be solved again.</p>
<p>To find N, the clock and atmosphere terms have to go away first. The simplest way is to have a friend nearby.</p>`,
        `<p>טלפון מודד את קוד ה-C/A, תבנית של chips באורך של בערך 293 מטר כל אחד. מקלט טוב מתיישר בדיוק של בערך 1% מ-chip, ולכן גם במקרה הטוב יש לו כמה דצימטרים של רעש. מתחת לקוד יש סרגל עדין יותר, <strong>הגל הנושא</strong> עצמו. אורך הגל שלו הוא רק <strong>19.0 ס"מ</strong> ב-L1 (24.4 ס"מ ב-L2 ו-25.5 ס"מ ב-L5), ומקלט יכול לעקוב אחרי הפאזה שלו בדיוק של מילימטר או שניים.</p>
<p>הבעיה היא שכל הגלים נראים אותו דבר. המקלט יודע בדיוק את ה<em>שבר</em> של אורך הגל, אבל לא כמה אורכי גל <em>שלמים</em> יש בינו לבין הלוויין. המספר השלם הלא ידוע הזה הוא ה-<strong>ambiguity N</strong>, והוא יושב באמצע המשוואה:</p>
<pre>phase_range = distance + clock terms + atmosphere − λ·N + noise(mm)</pre>
<p>אם פותרים את N נכון (פתרון "fixed"), רעש המילימטרים נותן סנטימטרים. אם טועים, הסטייה היא בכפולות של 19 ס"מ, והמקלט בטוח בעצמו לגמרי. ואם המקלט מאבד את הנעילה לרגע, מתחת לגשר או לעץ, זה <strong>cycle slip</strong>, וצריך לפתור את N מחדש.</p>
<p>כדי למצוא את N צריך קודם להיפטר משגיאות השעון והאטמוספרה. הדרך הפשוטה ביותר היא חבר בסביבה.</p>`),
      sec("RTK: a base station next door", "RTK: תחנת בסיס בשכונה",
        `<p>In <strong>Real-Time Kinematic</strong> the friend is a <strong>base station</strong> at a precisely known point. It and your receiver, called the <strong>rover</strong>, see the same satellites through almost the same atmosphere. Subtract one's measurements from the other's, and satellite clock, orbit and most of the atmospheric error cancel. What's left is small enough to resolve N in seconds.</p>
<p>The result is about <strong>1 cm + 1 ppm</strong> of the baseline (the distance to the base) horizontally, so 2 cm at 10 km, and roughly double vertically. It works best within 10 to 20 km. Beyond about 40 km the two atmospheres differ too much, so networks of reference stations (CORS) compute a <strong>virtual reference station</strong> near you.</p>
<p>The corrections travel in a binary format, <strong>RTCM 3</strong>, streamed over HTTP from a server called an <strong>NTRIP</strong> caster (traditionally port 2101). A rover needs about 1 kB/s of mobile data. To know what you're really getting, watch the <code>fix type</code>: 4 is RTK fixed (cm), 5 is RTK float, where N isn't settled yet (decimeters), and 1 is standalone.</p>
<p>That's what steers the tractor. Surveying, construction machine control, drone mapping and, more and more, lane-level car navigation work the same way. But what about a ship with no base for 1,000 km?</p>`,
        `<p>ב-<strong>Real-Time Kinematic</strong> החבר הוא <strong>תחנת בסיס</strong> בנקודה ידועה בדיוק. היא והמקלט שלך, שנקרא <strong>rover</strong>, רואים את אותם לוויינים דרך כמעט אותה אטמוספרה. כשמחסרים את המדידות זו מזו, שגיאות השעון והמסלול של הלוויינים ורוב השגיאה של האטמוספרה מתבטלות. מה שנשאר קטן מספיק כדי לפתור את N תוך שניות.</p>
<p>התוצאה היא בערך <strong>1 ס"מ ועוד 1 ppm</strong> מה-baseline (המרחק לבסיס) אופקית, כלומר 2 ס"מ ב-10 קילומטר, ובערך פי 2 אנכית. זה עובד הכי טוב בטווח של 10 עד 20 קילומטר. מעבר ל-40 קילומטר בערך האטמוספרה כבר שונה מדי, ולכן רשתות של תחנות ייחוס (CORS) מחשבות <strong>תחנת ייחוס וירטואלית</strong> לידך.</p>
<p>התיקונים עוברים בפורמט בינארי, <strong>RTCM 3</strong>, שמוזרם ב-HTTP משרת שנקרא caster של <strong>NTRIP</strong> (בדרך כלל ב-port 2101). rover צריך בערך 1 kB לשנייה של data סלולרי. כדי לדעת מה אתה באמת מקבל, עקוב אחרי ה-<code>fix type</code>: 4 הוא RTK fixed (סנטימטרים), 5 הוא RTK float, שבו N עוד לא נקבע (דצימטרים), ו-1 הוא עצמאי.</p>
<p>זה מה שמנהג את הטרקטור. גם מדידות, שליטה בכלים הנדסיים באתרי בנייה, מיפוי ברחפנים, ויותר ויותר ניווט ברמת נתיב ברכבים עובדים ככה. אבל מה עושה ספינה שאין לה בסיס ברדיוס של 1,000 קילומטר?</p>`),
      sec("PPP and SBAS: corrections from the sky", "PPP ו-SBAS: תיקונים מהשמיים",
        `<p><strong>Precise Point Positioning</strong> needs no base. Instead of cancelling the errors it models them, with precise orbit and clock data (from IGS, or a commercial or government service) and carrier phase on two frequencies. It gives a few centimeters to a decimeter, anywhere on Earth.</p>
<p>The price is <strong>convergence</strong>. Without a nearby base the ambiguities resolve slowly, classically in 20 to 30 minutes. PPP-RTK, which adds regional atmospheric corrections, gets it to about a minute. Galileo's free <strong>High Accuracy Service (HAS)</strong> broadcasts PPP corrections on the E6 signal and over the internet, targeting about 20 cm.</p>
<p><strong>SBAS</strong> (WAAS in North America, EGNOS in Europe, and others) is the older, coarser cousin. Geostationary satellites broadcast corrections and integrity warnings on L1, giving about 1 to 2 m with a guarantee. Aviation flies approaches with it; it isn't for centimeters. To choose, read this table from right to left: how long can you wait, what can you connect to, and what accuracy is left?</p>
<table><tr><th>Method</th><th>Accuracy</th><th>Needs</th><th>Time to accuracy</th></tr>
<tr><td>Standalone</td><td>2 to 5 m</td><td>Nothing</td><td>Seconds</td></tr>
<tr><td>SBAS</td><td>1 to 2 m</td><td>SBAS coverage</td><td>Seconds</td></tr>
<tr><td>PPP</td><td>3 to 10 cm</td><td>Correction stream, dual-frequency</td><td>Minutes to 30 min</td></tr>
<tr><td>RTK</td><td>1 to 2 cm</td><td>Base within ~20 km + data link</td><td>Seconds</td></tr></table>
<p>Both centimeter methods depend on a stream of data. When you run a fleet, that stream becomes your problem.</p>`,
        `<p><strong>Precise Point Positioning</strong> לא צריך תחנת בסיס. במקום לבטל את השגיאות הוא ממדל אותן, בעזרת נתוני מסלול ושעון מדויקים (מ-IGS, או משירות מסחרי או ממשלתי) ו-carrier phase בשני תדרים. הוא נותן דיוק של כמה סנטימטרים עד דצימטר, בכל מקום על כדור הארץ.</p>
<p>המחיר הוא <strong>התכנסות</strong>. בלי בסיס קרוב ה-ambiguities נפתרות לאט, בשיטה הקלאסית תוך 20 עד 30 דקות. PPP-RTK, שמוסיף תיקוני אטמוספרה אזוריים, מוריד את זה לדקה בערך. שירות ה-<strong>High Accuracy Service (HAS)</strong> החינמי של Galileo משדר תיקוני PPP באות E6 וגם דרך האינטרנט, עם יעד של בערך 20 ס"מ.</p>
<p><strong>SBAS</strong> (WAAS בצפון אמריקה, EGNOS באירופה, ועוד) הוא בן הדוד הוותיק והגס יותר. לוויינים גיאוסטציונריים משדרים ב-L1 תיקונים ואזהרות אמינות, ונותנים בערך 1 עד 2 מטר עם התחייבות. התעופה משתמשת בו לגישות נחיתה, והוא לא מיועד לסנטימטרים. כדי לבחור, קרא את הטבלה מהסוף להתחלה: כמה זמן אפשר לחכות, למה אפשר להתחבר, ואיזה דיוק נשאר?</p>
<table><tr><th>שיטה</th><th>דיוק</th><th>מה צריך</th><th>זמן עד דיוק</th></tr>
<tr><td>עצמאי</td><td>2 עד 5 מטר</td><td>כלום</td><td>שניות</td></tr>
<tr><td>SBAS</td><td>1 עד 2 מטר</td><td>כיסוי של SBAS</td><td>שניות</td></tr>
<tr><td>PPP</td><td>3 עד 10 ס"מ</td><td>stream של תיקונים, שני תדרים</td><td>מדקות ועד 30 דקות</td></tr>
<tr><td>RTK</td><td>1 עד 2 ס"מ</td><td>בסיס בטווח של כ-20 ק"מ וקישור data</td><td>שניות</td></tr></table>
<p>שתי השיטות של הסנטימטרים תלויות ב-stream של נתונים. כשאתה מפעיל צי, ה-stream הזה הופך לבעיה שלך.</p>`),
      sec("Running corrections as a service", "להפעיל תיקונים כשירות",
        `<p>With a fleet of RTK rovers (drones, robots, machines), <strong>the caster is a production dependency</strong>. If NTRIP goes down, rovers fall from fixed (cm) to float or standalone (m) within seconds to a minute, and nothing crashes. So monitor caster uptime, the age of corrections (alert above about 5 s) and the fraction of rovers in fixed mode. Have a second caster or base, or PPP as a fallback, and let the robot slow down when accuracy degrades.</p>
<p>Two failures are quieter still. The first is the <strong>datum</strong>: the base's coordinates define your whole map. A base surveyed in a different frame or epoch shifts every rover by the same few centimeters to decimeters, and nothing alarms. The second is a wrong N. A falsely fixed ambiguity is worse than an honest float, so safety-critical systems check <strong>integrity</strong>, not just accuracy: they compute protection levels and cross-check with an IMU.</p>
<p>So the answer to the farmer is short. The phone reads the code and gets meters. The tractor counts waves and gets centimeters, as long as someone helps it find the whole number and keeps the help flowing.</p>
<p>If the word datum was new, read <a href="#/lesson/gps-coordinates-datums">coordinates and datums</a>. If you're wondering what a hostile transmitter does to all this precision, continue to <a href="#/lesson/gnss-jamming-spoofing">jamming and spoofing</a>.</p>`,
        `<p>עם צי של rovers שעובדים עם RTK (רחפנים, רובוטים, כלים הנדסיים), <strong>ה-caster הוא dependency של הפרודקשן</strong>. אם ה-NTRIP נופל, ה-rovers יורדים מ-fixed (סנטימטרים) ל-float או לעצמאי (מטרים) תוך שניות עד דקה, ושום דבר לא קורס. לכן נטר את הזמינות של ה-caster, את הגיל של התיקונים (התראה מעל 5 שניות בערך) ואת אחוז ה-rovers במצב fixed. החזק caster או בסיס שני, או PPP כגיבוי, ותן לרובוט להאט כשהדיוק יורד.</p>
<p>שתי תקלות שקטות עוד יותר. הראשונה היא ה-<strong>datum</strong>: הקואורדינטות של הבסיס מגדירות את כל המפה שלך. בסיס שנמדד במסגרת ייחוס או ב-epoch אחרים מזיז כל rover באותם כמה סנטימטרים עד דצימטרים, ושום דבר לא מתריע. השנייה היא N שגוי. ambiguity שנקבעה בטעות גרועה יותר מ-float שמודה שהוא לא בטוח, ולכן מערכות שבהן בטיחות קריטית בודקות <strong>אמינות</strong> ולא רק דיוק: הן מחשבות protection levels ומצליבות עם IMU.</p>
<p>אז התשובה לחקלאי קצרה. הטלפון קורא את הקוד ומקבל מטרים. הטרקטור סופר גלים ומקבל סנטימטרים, כל עוד מישהו עוזר לו למצוא את המספר השלם והעזרה ממשיכה לזרום.</p>
<p>אם המילה datum חדשה לך, קרא את השיעור על <a href="#/lesson/gps-coordinates-datums">קואורדינטות ו-datums</a>. ואם אתה תוהה מה משדר עוין עושה לכל הדיוק הזה, המשך אל <a href="#/lesson/gnss-jamming-spoofing">jamming ו-spoofing</a>.</p>`)
    ],
    handsOn: [
      run(`curl -s http://rtk2go.com:2101/ | grep -m 10 "^STR"`,
        "Read the source table of a public NTRIP caster: every mount point is a base station streaming RTCM corrections, with its format and location.",
        "תקרא את טבלת המקורות של caster ציבורי של NTRIP: כל mount point הוא תחנת בסיס שמזרימה תיקוני RTCM, עם הפורמט והמיקום שלה."),
      run(`str2str -in ntrip://:@rtk2go.com:2101/MOUNTPOINT -out file://corr.rtcm3 & sleep 30; kill %1; convbin -r rtcm3 corr.rtcm3 -o corr.obs && head -30 corr.obs`,
        "With RTKLIB: record 30 seconds of corrections from a base near you (pick a mount point from the table) and convert them to readable RINEX.",
        "עם RTKLIB: תקליט 30 שניות של תיקונים מבסיס קרוב אליך (תבחר mount point מהטבלה) ותמיר אותם ל-RINEX קריא."),
      run(`python3 -c "c=299792458; [print(n, round(c/f*100,1),'cm') for n,f in (('L1',1575.42e6),('L2',1227.60e6),('L5',1176.45e6))]"`,
        "Compute the carrier wavelengths: the 'tiles' that RTK counts.",
        "תחשב את אורכי הגל של הגלים הנושאים: ה\"מרצפות\" ש-RTK סופר.")
    ],
    mnemonic: t("Code gets meters, carrier gets centimeters, the integer is the price.", "קוד נותן מטרים, carrier נותן סנטימטרים, והמספר השלם הוא המחיר."),
    pitfalls: [
      t("Trusting RTK float as if it were fixed. Float is decimeters; log the fix type and refuse precision work without it.",
        "לסמוך על RTK float כאילו הוא fixed. float זה דצימטרים; תרשום את סוג הפתרון ותסרב לעבודה מדויקת בלעדיו."),
      t("Forgetting the reference frame. Mixing coordinates from different frames or epochs gives cm-to-dm shifts that look like a hardware fault.",
        "לשכוח את מסגרת הייחוס. ערבוב של קואורדינטות ממסגרות או מ-epochs שונים נותן הזזות של סנטימטרים עד דצימטרים, שנראות כמו תקלת חומרה."),
      t("No alert on correction age. Rovers silently degrade when the stream stalls; correction latency is an SLI.",
        "לא להתריע על הגיל של התיקונים. rovers מתדרדרים בשקט כשה-stream נתקע; ה-latency של התיקונים הוא SLI.")
    ],
    interview: [
      qa("How does RTK get centimeter accuracy from the same satellites as a phone?", "איך RTK מקבל דיוק של סנטימטרים מאותם לוויינים שהטלפון רואה?",
        "It measures carrier phase (19 cm wavelength, mm noise) instead of only code, and uses a nearby base at a known point so that differencing cancels the shared errors. With the errors cancelled, it can resolve the integer number of wavelengths and get a fixed solution.",
        "הוא מודד carrier phase (אורך גל של 19 ס\"מ, רעש של מילימטרים) במקום קוד בלבד, ומשתמש בבסיס קרוב בנקודה ידועה כדי שהחיסור יבטל את השגיאות המשותפות. כשהשגיאות מבוטלות, הוא יכול לפתור את מספר אורכי הגל השלמים ולקבל פתרון fixed."),
      qa("RTK vs PPP: when would you choose each?", "RTK מול PPP: מתי תבחר בכל אחד?",
        "RTK when there's a base or network within about 20 km and you need cm in seconds (surveying, machine control, drones). PPP when you're far from infrastructure (offshore, remote farms, global fleets) and can tolerate convergence time or decimeter accuracy.",
        "RTK כשיש בסיס או רשת בטווח של בערך 20 קילומטר וצריך סנטימטרים תוך שניות (מדידות, שליטה בכלים, רחפנים). PPP כשרחוקים מתשתית (בים, חוות מרוחקות, צי גלובלי) ואפשר לחיות עם זמן התכנסות או עם דיוק של דצימטר.")
    ],
    quiz: [
      q("What is the 'ambiguity' in carrier-phase positioning?", "מה ה-\"ambiguity\" במיקום לפי carrier phase?",
        [["The satellite ID", "המזהה של הלוויין"], ["The unknown whole number of wavelengths to the satellite", "מספר אורכי הגל השלמים הלא ידוע עד הלוויין"], ["The clock error", "שגיאת השעון"], ["The datum", "ה-datum"]], 1,
        "The receiver measures the fractional phase precisely but not the integer count.", "המקלט מודד בדיוק את הפאזה החלקית, אבל לא את המספר השלם."),
      q("RTK accuracy of 1 cm + 1 ppm at a 20 km baseline is about…", "דיוק RTK של 1 ס\"מ ועוד 1 ppm, ב-baseline של 20 קילומטר, הוא בערך…",
        [["1 cm", "1 ס\"מ"], ["3 cm", "3 ס\"מ"], ["20 cm", "20 ס\"מ"], ["1 m", "1 מטר"]], 1,
        "1 ppm of 20 km is 2 cm, plus 1 cm.", "1 ppm מ-20 קילומטר זה 2 ס\"מ, ועוד 1 ס\"מ."),
      q("The NTRIP caster goes down. What happens to RTK rovers?", "ה-caster של NTRIP נופל. מה קורה ל-rovers עם RTK?",
        [["Nothing", "כלום"], ["They degrade from fixed (cm) to float or standalone (m)", "הם יורדים מ-fixed (סנטימטרים) ל-float או לעצמאי (מטרים)"], ["They stop outputting positions", "הם מפסיקים להוציא מיקומים"], ["They switch to PPP automatically, always", "הם עוברים ל-PPP אוטומטית, תמיד"]], 1,
        "Without fresh corrections the differencing breaks down within seconds to a minute.", "בלי תיקונים טריים, החיסור מפסיק לעבוד תוך שניות עד דקה.")
    ],
    related: ["gps-errors-accuracy", "gps-coordinates-datums", "gnss-jamming-spoofing"]
  });

  /* ================================================================ 10. Jamming & spoofing */
  INFRA.lessons.push({
    id: "gnss-jamming-spoofing", track: "gps", order: 10, icon: "📡", level: 3, minutes: 11,
    title: t("GNSS Jamming and Spoofing: When the Sky Lies", "Jamming ו-Spoofing של GNSS: כשהשמיים משקרים"),
    tldr: t("GNSS signals are weaker than background noise and, for civilians, not authenticated. Jamming drowns them (you lose the fix); spoofing replaces them with fake ones (you get a confident, wrong fix). Since 2023 both are everyday reality around conflict zones, including Israel, where phones and planes regularly show positions in Beirut or Cairo. Systems that depend on GNSS need detection, cross-checks and a fallback.",
      "אותות GNSS חלשים מרעש הרקע, ולאזרחים הם לא מאומתים. Jamming מטביע אותם (מאבדים את המיקום); spoofing מחליף אותם באותות מזויפים (מקבלים מיקום שגוי ובטוח בעצמו). מאז 2023 שניהם מציאות יומיומית סביב אזורי עימות, כולל ישראל, שבה טלפונים ומטוסים מראים שוב ושוב מיקום בביירות או בקהיר. מערכות שתלויות ב-GNSS צריכות זיהוי, הצלבות ומנגנון גיבוי."),
    intro: t(`<p>Support opens a ticket: "The app says our couriers in Haifa are at Beirut airport." You check the code, then one phone, and both are fine. The phone reports an accuracy of 4 meters. It's simply 4 meters around the wrong place.</p>
<p>Nothing is broken except the assumption that GPS tells the truth. By the end you'll be able to tell a lost signal from a fake one, and design a system that keeps working when the sky lies.</p>`,
      `<p>התמיכה פותחת ticket: "האפליקציה אומרת שהשליחים שלנו בחיפה נמצאים בשדה התעופה של ביירות". אתה בודק את הקוד, ואז טלפון אחד, ושניהם תקינים. הטלפון מדווח על דיוק של 4 מטר. אלה פשוט 4 מטר סביב המקום הלא נכון.</p>
<p>שום דבר לא מקולקל, חוץ מההנחה ש-GPS אומר אמת. בסוף השיעור תדע להבדיל בין אות שאבד לאות מזויף, ולתכנן מערכת שממשיכה לעבוד גם כשהשמיים משקרים.</p>`),
    analogy: t("Jamming is someone blasting a siren while you try to hear a whisper: you know something's wrong. Spoofing is someone whispering a different message in exactly the same voice, slightly louder: you don't know anything is wrong unless you compare it with what your eyes and your watch tell you.",
      "Jamming זה מישהו שמפעיל צופר כשאתה מנסה לשמוע לחישה: אתה יודע שמשהו לא בסדר. Spoofing זה מישהו שלוחש מסר אחר בדיוק באותו קול, רק קצת יותר חזק: אתה לא יודע שמשהו לא בסדר, אלא אם תשווה למה שהעיניים והשעון שלך אומרים."),
    sections: [
      sec("Jamming: drowning the whisper", "Jamming: להטביע את הלחישה",
        `<p>Start with the simple attack. A GNSS signal reaches the ground at about -130 dBm, weaker than the background noise, and a receiver finds it only because it knows the pattern to look for. A <strong>jammer</strong> just raises the noise in the GNSS band until that search fails.</p>
<p>A cheap 12 V "privacy" jammer in a truck, illegal almost everywhere, can knock out receivers within hundreds of meters, including those at the airports and cell towers it drives past. Military and state jammers reach tens to hundreds of kilometers.</p>
<p>The receiver notices. C/N0, the signal-to-noise figure of each satellite, drops on <em>all</em> of them together. The automatic gain control (AGC) changes, satellites drop out, and the fix is lost. It's annoying, but at least it's obvious. Our couriers didn't lose their fix, so something else happened to them.</p>`,
        `<p>נתחיל מההתקפה הפשוטה. אות GNSS מגיע לקרקע בעוצמה של בערך -130 dBm, חלש יותר מרעש הרקע, והמקלט מוצא אותו רק כי הוא יודע איזו תבנית לחפש. <strong>jammer</strong> פשוט מעלה את הרעש בתחום התדרים של GNSS עד שהחיפוש נכשל.</p>
<p>jammer זול של "פרטיות" שמחובר ל-12V במשאית, לא חוקי כמעט בכל מקום, יכול להשבית מקלטים בטווח של מאות מטרים, כולל בשדות תעופה ובאנטנות סלולריות שהוא חולף לידן. jammers צבאיים ומדינתיים מגיעים לעשרות עד מאות קילומטרים.</p>
<p>המקלט מרגיש בזה. ה-C/N0, יחס האות לרעש של כל לוויין, יורד ב<em>כולם</em> יחד. בקרת ההגבר האוטומטית (AGC) משתנה, לוויינים נעלמים והמיקום אובד. זה מעצבן, אבל לפחות ברור. השליחים שלנו לא איבדו מיקום, אז קרה להם משהו אחר.</p>`),
      sec("Spoofing: a confident lie", "Spoofing: שקר בטוח בעצמו",
        `<p>Civil GPS signals have a published structure and no signature. A <strong>spoofer</strong> generates signals for every satellite, consistent with a fake position and time, and transmits them a bit stronger than the real ones. Receivers lock onto the stronger signal and report the fake position, often with excellent accuracy numbers. That's the 4 meters in our ticket.</p>
<p>It isn't rare. <strong>Since late 2023, the eastern Mediterranean</strong> has seen wide-area interference: drivers in Israel see their navigator place them at Beirut airport, aircraft report spoofed positions and time, and aviation authorities (EASA, FAA) published safety bulletins on it.</p>
<p>Spoofing hits <strong>time</strong> as well as position. A spoofed time can jump hours, or years, which breaks TLS certificates, logs and anything that syncs its clock from GNSS. Other side effects surprise engineers too: a wrong timezone, delivery apps flagging couriers as abroad, fitness apps recording 200 km/h runs, car systems refusing updates, phones reverting to cell-based location. If the receiver itself is convinced, how can we notice?</p>`,
        `<p>לאותות GPS האזרחיים יש מבנה מפורסם ואין חתימה. <strong>spoofer</strong> מייצר אותות לכל הלוויינים, עקביים עם מיקום וזמן מזויפים, ומשדר אותם קצת יותר חזק מהאמיתיים. המקלטים ננעלים על האות החזק ומדווחים את המיקום המזויף, הרבה פעמים עם מספרי דיוק מצוינים. אלה ה-4 מטר מה-ticket שלנו.</p>
<p>זה לא נדיר. <strong>מאז סוף 2023, במזרח הים התיכון</strong> יש הפרעות בשטח רחב: נהגים בישראל רואים שהניווט ממקם אותם בשדה התעופה של ביירות, מטוסים מדווחים מיקום וזמן מזויפים, ורשויות התעופה (EASA ו-FAA) פרסמו על זה הודעות בטיחות.</p>
<p>Spoofing פוגע גם ב<strong>זמן</strong>, ולא רק במיקום. זמן מזויף יכול לקפוץ בשעות, או בשנים, וזה שובר תעודות TLS, לוגים, וכל דבר שמסנכרן את השעון שלו מ-GNSS. יש עוד תופעות לוואי שמפתיעות מהנדסים: אזור זמן שגוי, אפליקציות משלוחים שמסמנות שליחים כאילו הם בחו"ל, אפליקציות כושר שרושמות ריצות של 200 קמ"ש, מערכות ברכב שמסרבות לעדכונים, וטלפונים שחוזרים למיקום לפי אנטנות סלולריות. אם המקלט עצמו משוכנע, איך אפשר לשים לב?</p>`),
      sec("How to catch the lie", "איך תופסים את השקר",
        `<p>By comparing its story with something the attacker doesn't control: physics, another sensor, another constellation. No single check is enough, so combine several. In the table, notice which checks need special hardware and which you could run in a backend today:</p>
<table><tr><th>Check</th><th>Catches</th></tr>
<tr><td>C/N0 and AGC: all satellites suddenly equally strong, or the noise floor jumps</td><td>Jamming, crude spoofing</td></tr>
<tr><td>Position or time jump, impossible speed</td><td>Spoofing takeover ("teleport")</td></tr>
<tr><td>Disagreement with other sources: Wi-Fi/cell location, IMU/dead reckoning, the network's NTP time</td><td>Spoofing, even smooth spoofing</td></tr>
<tr><td>Constellation consistency: GPS says one place, Galileo another; RAIM residuals (measurements that don't agree with each other)</td><td>Partial spoofing</td></tr>
<tr><td>Signal authentication: Galileo <strong>OSNMA</strong> signs the navigation message</td><td>Forged navigation data</td></tr>
<tr><td>Antenna direction: real satellites come from all over the sky, a spoofer from one direction (multi-element antennas)</td><td>Spoofing</td></tr></table>
<p>The second and third rows need nothing but data you probably already have, and they would have caught our couriers.</p>
<p>OSNMA is the newest tool. It reached initial service in 2025 and is free, and a receiver that supports it can tell an authentic Galileo message from a forged one. By itself it doesn't stop a genuine signal that was recorded and replayed ("meaconing"), so timing checks still matter.</p>
<p>Once you notice, what should the system do?</p>`,
        `<p>משווים את הסיפור שלו למשהו שהתוקף לא שולט בו: פיזיקה, חיישן אחר, מערכת לוויינים אחרת. אין בדיקה אחת שמספיקה, ולכן משלבים כמה. שים לב בטבלה אילו בדיקות דורשות חומרה מיוחדת, ואילו אפשר להריץ ב-backend כבר היום:</p>
<table><tr><th>בדיקה</th><th>מה היא תופסת</th></tr>
<tr><td>C/N0 ו-AGC: כל הלוויינים פתאום חזקים באותה מידה, או שרצפת הרעש קופצת</td><td>Jamming ו-spoofing גס</td></tr>
<tr><td>קפיצה במיקום או בזמן, מהירות בלתי אפשרית</td><td>השתלטות של spoofing ("שיגור")</td></tr>
<tr><td>אי-התאמה למקורות אחרים: מיקום לפי Wi-Fi או אנטנות, IMU או dead reckoning, זמן NTP מהרשת</td><td>Spoofing, גם כשהוא חלק והדרגתי</td></tr>
<tr><td>עקביות בין מערכות: GPS אומר מקום אחד ו-Galileo מקום אחר, או residuals של RAIM (מדידות שלא מסתדרות זו עם זו)</td><td>Spoofing חלקי</td></tr>
<tr><td>אימות אות: <strong>OSNMA</strong> של Galileo חותם על הודעת הניווט</td><td>נתוני ניווט מזויפים</td></tr>
<tr><td>כיוון האנטנה: לוויינים אמיתיים מגיעים מכל השמיים, spoofer מכיוון אחד (אנטנות עם כמה אלמנטים)</td><td>Spoofing</td></tr></table>
<p>השורה השנייה והשלישית דורשות רק נתונים שכנראה כבר יש לך, והן היו תופסות את המקרה של השליחים.</p>
<p>הכלי החדש ביותר הוא OSNMA. הוא הגיע לשירות ראשוני ב-2025, הוא חינמי, ומקלט שתומך בו יודע להבדיל בין הודעת Galileo אמיתית למזויפת. לבדו הוא לא עוצר אות אמיתי שהוקלט ושודר מחדש (meaconing), ולכן בדיקות זמן עדיין חשובות.</p>
<p>ואחרי ששמים לב, מה המערכת צריכה לעשות?</p>`),
      sec("Designing systems that survive it", "לתכנן מערכות ששורדות את זה",
        `<p>Assume GNSS will lie sometimes, and decide in advance what each component does then.</p>
<p><strong>Apps and backends</strong> need plausibility filters on ingest: maximum speed, maximum jump, a sanity check on country or geofence. When a fix fails, fall back to network location and store a "GNSS degraded" flag, instead of silently saving a position in another country. And never let a single fix trigger money or safety actions such as billing, fraud flags or auto-dispatch.</p>
<p><strong>Clocks</strong> that follow GNSS must be able to run on their own for a while (holdover), must reject time jumps, and should be compared with independent NTP/PTP sources. <strong>Vehicles and drones</strong> add IMU fusion with gating, receivers with several constellations and frequencies, OSNMA, and CRPA antennas (which can ignore a direction) on high-value platforms. They also need a defined behavior when spoofing is detected: hold, land or return.</p>
<p><strong>Observability</strong> ties it together. Aggregate GNSS health across your fleet by region. One device jumping is a bug; a thousand jumping in the north at once is interference, and it should page someone with that context.</p>
<p>With that dashboard, the ticket from the opening would have been an alert that says "interference in the north", and the couriers would have kept working on network location. Remember that accuracy is the receiver's confidence in itself, not proof.</p>
<p>The time side of the story continues in <a href="#/lesson/gps-time-servers">GPS as the clock of the internet</a>, and the gating math is in <a href="#/lesson/nav-dead-reckoning">dead reckoning and the Kalman filter</a>.</p>`,
        `<p>הנח ש-GNSS ישקר לפעמים, והחלט מראש מה כל רכיב עושה אז.</p>
<p><strong>אפליקציות ו-backends</strong> צריכים מסנני סבירות בקליטה: מהירות מקסימלית, קפיצה מקסימלית, בדיקת שפיות של מדינה או geofence. כשמיקום נכשל בבדיקה, עבור למיקום לפי הרשת ושמור דגל של "GNSS פגוע", במקום לשמור בשקט מיקום במדינה אחרת. ואף פעם אל תיתן למיקום בודד להפעיל פעולות של כסף או בטיחות, כמו חיוב, סימון הונאה או שיבוץ אוטומטי.</p>
<p><strong>שעונים</strong> שמסונכרנים מ-GNSS חייבים לדעת לרוץ לבד לזמן מה (holdover) ולדחות קפיצות זמן, וכדאי להשוות אותם למקורות NTP או PTP בלתי תלויים. <strong>רכבים ורחפנים</strong> מוסיפים שילוב של IMU עם gating, מקלטים עם כמה מערכות לוויינים וכמה תדרים, OSNMA, ואנטנות CRPA (שיודעות להתעלם מכיוון מסוים) בפלטפורמות יקרות. הם צריכים גם התנהגות מוגדרת כשמזהים spoofing: לעצור, לנחות או לחזור.</p>
<p>ה-<strong>observability</strong> מחבר את הכול. אגד את בריאות ה-GNSS של כל הצי שלך לפי אזור. מכשיר אחד שקופץ הוא באג. אלף מכשירים שקופצים בצפון באותו רגע הם הפרעה, וזה צריך להעיר מישהו עם ההקשר הזה.</p>
<p>עם דשבורד כזה, ה-ticket מהפתיחה היה מגיע כהתראה שאומרת "הפרעה בצפון", והשליחים היו ממשיכים לעבוד עם מיקום לפי הרשת. זכור: ה-accuracy הוא הביטחון של המקלט בעצמו, לא הוכחה.</p>
<p>הצד של הזמן ממשיך בשיעור על <a href="#/lesson/gps-time-servers">GPS בתור השעון של האינטרנט</a>, והחישוב של gating נמצא בשיעור על <a href="#/lesson/nav-dead-reckoning">dead reckoning ומסנן Kalman</a>.</p>`)
    ],
    handsOn: [
      run(`gpspipe -w | grep -m 5 SKY | python3 -c "import sys,json; [print(sorted(s.get('ss',0) for s in json.loads(l)['satellites'] if s.get('used'))) for l in sys.stdin]"`,
        "Print the signal strengths of the satellites in use. Real skies show a spread (low satellites weaker); a crude spoofer often makes them all suspiciously equal.",
        "תדפיס את עוצמות האות של הלוויינים שבשימוש. שמיים אמיתיים מראים פיזור (לוויינים נמוכים חלשים יותר); spoofer גס הרבה פעמים הופך את כולם לשווים באופן חשוד."),
      run(`python3 - <<'EOF'
import math
def jump_ok(p, q, dt, vmax=70):        # m/s; 70 m/s = 252 km/h
    la1,lo1,la2,lo2 = map(math.radians,(p[0],p[1],q[0],q[1]))
    d = 6371000*2*math.asin(math.sqrt(math.sin((la2-la1)/2)**2+math.cos(la1)*math.cos(la2)*math.sin((lo2-lo1)/2)**2))
    return d/dt <= vmax, round(d/1000,1)
print(jump_ok((32.79,35.00),(33.82,35.49),5))   # Haifa -> Beirut airport in 5 s
EOF`,
        "A plausibility gate for an ingest pipeline: reject a fix that implies an impossible speed since the last one.",
        "שער סבירות ל-pipeline של קליטה: לדחות מיקום שמשתמע ממנו מהירות בלתי אפשרית מאז המיקום הקודם."),
      run(`chronyc sources -v | head -15 && chronyc tracking | grep -E "System time|Leap"`,
        "If a server takes time from GNSS, check it against independent NTP sources: a spoofed time shows up as a source that disagrees with all the others.",
        "אם שרת לוקח זמן מ-GNSS, תבדוק אותו מול מקורות NTP בלתי תלויים: זמן מזויף מופיע כמקור שלא מסכים עם כל השאר.")
    ],
    mnemonic: t("Jamming you notice, spoofing you must check. Trust, but cross-check.", "Jamming שמים לב אליו, spoofing צריך לבדוק. לסמוך, אבל להצליב."),
    pitfalls: [
      t("Treating a spoofed fix as a user problem. Thousands of 'teleports' in one region at once is interference; detect it at the fleet level.",
        "להתייחס למיקום מזויף כבעיה של המשתמש. אלפי \"שיגורים\" באזור אחד באותו רגע הם הפרעה; תזהה את זה ברמת הצי."),
      t("Letting a GNSS time source step the system clock. A spoofed time jump breaks TLS validity, token expiry and log ordering. Slew, cap steps, and cross-check.",
        "לתת למקור זמן של GNSS להקפיץ את שעון המערכת. קפיצת זמן מזויפת שוברת את התוקף של TLS, את התפוגה של tokens ואת סדר הלוגים. תעשה slew, תגביל קפיצות ותצליב."),
      t("Assuming a high accuracy value means a true fix. Spoofed fixes often report excellent accuracy; accuracy is the receiver's self-confidence, not proof.",
        "להניח שערך accuracy גבוה אומר מיקום אמיתי. מיקומים מזויפים מדווחים הרבה פעמים על דיוק מצוין; ה-accuracy הוא הביטחון העצמי של המקלט, לא הוכחה.")
    ],
    interview: [
      qa("Your delivery app shows couriers in the north suddenly located in Lebanon. What do you do?", "אפליקציית המשלוחים שלך מראה פתאום שליחים בצפון כאילו הם בלבנון. מה אתה עושה?",
        "Recognize regional GNSS spoofing, not a bug: correlate by region and time across devices. Mitigate: plausibility gate on ingest (impossible jumps, country sanity), fall back to network location or last good fix plus dead reckoning, pause automated actions (fraud flags, ETA-based dispatch) in that region, and show the user a degraded-location state. Long term: fleet-level GNSS health dashboards and alerts.",
        "לזהות שזה spoofing אזורי של GNSS ולא באג: להצליב לפי אזור וזמן בין מכשירים. מיתון: שער סבירות בקליטה (קפיצות בלתי אפשריות, בדיקת מדינה), נפילה למיקום לפי הרשת או למיקום הטוב האחרון עם dead reckoning, השהיה של פעולות אוטומטיות באזור (סימוני הונאה, שיבוץ לפי ETA), והצגת מצב של מיקום פגוע למשתמש. לטווח הארוך: דשבורדים והתראות על בריאות ה-GNSS ברמת הצי."),
      qa("What is OSNMA and what doesn't it solve?", "מה זה OSNMA ומה הוא לא פותר?",
        "Galileo's Open Service Navigation Message Authentication: the navigation data is signed (TESLA keys), so a receiver can verify it came from Galileo. It doesn't authenticate the ranging signal timing itself, so a delayed replay (meaconing) can still shift position or time; you still need cross-checks.",
        "Open Service Navigation Message Authentication של Galileo: נתוני הניווט חתומים (מפתחות TESLA), כך שמקלט יכול לוודא שהם הגיעו מ-Galileo. הוא לא מאמת את התזמון של אות המדידה עצמו, ולכן שידור חוזר עם עיכוב (meaconing) עדיין יכול להזיז מיקום או זמן; עדיין צריך הצלבות.")
    ],
    quiz: [
      q("What's the key difference between jamming and spoofing?", "מה ההבדל המרכזי בין jamming ל-spoofing?",
        [["Jamming is legal", "Jamming חוקי"], ["Jamming causes loss of fix; spoofing causes a wrong fix that looks fine", "Jamming גורם לאובדן מיקום; spoofing גורם למיקום שגוי שנראה תקין"], ["Spoofing only affects time", "Spoofing משפיע רק על הזמן"], ["Jamming only affects GPS, not Galileo", "Jamming משפיע רק על GPS ולא על Galileo"]], 1,
        "Jamming is noise; spoofing is a convincing fake signal.", "Jamming הוא רעש; spoofing הוא אות מזויף משכנע."),
      q("A sign of crude spoofing in the satellite table:", "סימן ל-spoofing גס בטבלת הלוויינים:",
        [["Low satellites weaker than high ones", "לוויינים נמוכים חלשים מגבוהים"], ["All satellites with nearly identical, high C/N0", "כל הלוויינים עם C/N0 גבוה וכמעט זהה"], ["HDOP of 1.2", "HDOP של 1.2"], ["Only GPS satellites in view", "רק לווייני GPS בטווח"]], 1,
        "One transmitter produces one power level for every 'satellite'.", "משדר אחד מייצר רמת עוצמה אחת לכל ה\"לוויינים\"."),
      q("Best backend defense against spoofed positions in ingested data?", "ההגנה הטובה ביותר ב-backend נגד מיקומים מזויפים בנתונים שנקלטים?",
        [["Trust the accuracy field", "לסמוך על שדה ה-accuracy"], ["Plausibility gates (speed, jump, region) plus fleet-level anomaly detection", "שערי סבירות (מהירות, קפיצה, אזור) ועוד זיהוי חריגות ברמת הצי"], ["Drop all data from affected regions forever", "למחוק לתמיד את כל הנתונים מאזורים שנפגעו"], ["Ask users to restart their phones", "לבקש מהמשתמשים להפעיל מחדש את הטלפון"]], 1,
        "Accuracy can be faked; physics (speed) and correlation across devices can't.", "את ה-accuracy אפשר לזייף; את הפיזיקה (מהירות) ואת המתאם בין מכשירים אי אפשר.")
    ],
    playground: "fusion",
    related: ["gps-trilateration", "nav-dead-reckoning", "gps-time-servers"]
  });

  /* ================================================================ 11. GPS as a clock */
  INFRA.lessons.push({
    id: "gps-time-servers", track: "gps", order: 11, icon: "⏱", level: 3, minutes: 11,
    title: t("GPS as the Clock of the Internet: PPS, PTP and Leap Seconds", "GPS בתור השעון של האינטרנט: PPS, PTP ושניות מעוברות"),
    tldr: t("Solving the fix also solves time, to tens of nanoseconds. That's why cell networks, power grids, stock exchanges and data centers put GPS antennas on the roof: a GNSS receiver drives a grandmaster clock, which feeds PTP or NTP to every server. The traps are holdover when the antenna fails, the 18-second gap between GPS time and UTC, leap seconds, and the week-number rollover.",
      "פתרון המיקום פותר גם את הזמן, בדיוק של עשרות ננו-שניות. בגלל זה רשתות סלולריות, רשתות חשמל, בורסות ו-data centers שמים אנטנות GPS על הגג: מקלט GNSS מזין grandmaster clock, והוא מעביר PTP או NTP לכל השרתים. המלכודות הן holdover כשהאנטנה נופלת, הפער של 18 שניות בין זמן GPS ל-UTC, שניות מעוברות, וגלגול מספר השבוע."),
    intro: t(`<p>You're on a tour of the data center, and on the roof, next to the air conditioning, stands a white mushroom-shaped antenna. "GPS," says the guide. You look at rows of servers that haven't moved in four years. Who exactly needs to know where they are?</p>
<p>Nobody. They need to know <em>when</em> they are. By the end of this lesson you'll be able to follow a pulse from that antenna to a server's clock, work out how long the site survives when the antenna fails, and avoid the date traps that have already taken production down.</p>`,
      `<p>אתה בסיור ב-data center, ועל הגג, ליד המזגנים, עומדת אנטנה לבנה בצורת פטרייה. "GPS", אומר המדריך. אתה מסתכל על שורות של שרתים שלא זזו ארבע שנים. מי בדיוק צריך לדעת איפה הם?</p>
<p>אף אחד. הם צריכים לדעת <em>מתי</em> הם. בסוף השיעור תדע לעקוב אחרי פולס מהאנטנה הזאת עד לשעון של שרת, לחשב כמה זמן האתר מחזיק כשהאנטנה נופלת, ולהימנע ממלכודות התאריכים שכבר הפילו פרודקשן.</p>`),
    analogy: t("A town that sets every clock by the church bell. The bell ringer (GPS receiver) listens to the cathedral far away (the satellites). If the ringer goes deaf for a while, he keeps ringing by his own pocket watch (holdover), and how good that watch is decides how wrong the town is by the time he hears again.",
      "עיירה שמכוונת את כל השעונים לפי פעמון הכנסייה. מצלצל הפעמון (מקלט ה-GPS) מקשיב לקתדרלה רחוקה (הלוויינים). אם המצלצל מתחרש לזמן מה, הוא ממשיך לצלצל לפי שעון הכיס שלו (holdover), והאיכות של השעון הזה קובעת כמה העיירה תטעה עד שהוא ישמע שוב."),
    sections: [
      sec("Why infrastructure needs nanoseconds", "למה תשתיות צריכות ננו-שניות",
        `<p>To compute a position, a receiver has to solve for the exact time as well, so every GPS receiver is also a very good clock. For some systems that's the only part that matters. Look at how different their needs are:</p>
<table><tr><th>User</th><th>Needs</th><th>Why</th></tr>
<tr><td>4G/5G base stations (TDD)</td><td>±1.5 µs between neighbors</td><td>They transmit and receive in shared time slots; drift means interference</td></tr>
<tr><td>Financial trading (EU MiFID II)</td><td>100 µs to UTC for high-frequency trading</td><td>Regulators reconstruct the order of trades</td></tr>
<tr><td>Power grid phasor units</td><td>about 1 µs</td><td>Comparing the phase of the grid across hundreds of km</td></tr>
<tr><td>Distributed databases</td><td>Bounded clock error</td><td>Google Spanner's TrueTime waits out the uncertainty (a few ms) to order commits; smaller error = faster commits</td></tr>
<tr><td>Logs and traces</td><td>A millisecond or better</td><td>Ordering events across machines</td></tr></table>
<p>GNSS is the cheapest way to get UTC to within 50 ns anywhere with a view of the sky. The other options, atomic clocks of your own or fiber from a national lab, cost much more. But 50 ns on the roof isn't 50 ns in a server.</p>`,
        `<p>כדי לחשב מיקום, המקלט חייב לפתור גם את הזמן המדויק, ולכן כל מקלט GPS הוא גם שעון טוב מאוד. למערכות מסוימות זה החלק היחיד שחשוב. שים לב כמה הדרישות שלהן שונות:</p>
<table><tr><th>מי</th><th>מה צריך</th><th>למה</th></tr>
<tr><td>אנטנות 4G/5G (TDD)</td><td>עד 1.5 µs לכל כיוון בין שכנות</td><td>הן משדרות וקולטות בחלונות זמן משותפים; סחיפה פירושה הפרעות</td></tr>
<tr><td>מסחר פיננסי (MiFID II באירופה)</td><td>100 µs מ-UTC במסחר בתדירות גבוהה</td><td>הרגולטורים משחזרים את סדר העסקאות</td></tr>
<tr><td>יחידות phasor ברשת החשמל</td><td>בערך 1 µs</td><td>השוואה של הפאזה ברשת על פני מאות קילומטרים</td></tr>
<tr><td>databases מבוזרים</td><td>שגיאת שעון חסומה</td><td>ה-TrueTime של Google Spanner מחכה שאי-הוודאות (כמה ms) תעבור כדי לסדר commits. ככל שהשגיאה קטנה, ה-commits מהירים יותר</td></tr>
<tr><td>לוגים ו-traces</td><td>מילי-שנייה או טוב יותר</td><td>סידור אירועים בין מכונות</td></tr></table>
<p>GNSS היא הדרך הזולה ביותר לקבל UTC בדיוק של 50 ns בכל מקום שרואה את השמיים. האפשרויות האחרות, שעונים אטומיים משלך או סיב אופטי ממעבדה לאומית, עולות הרבה יותר. אבל 50 ns על הגג הם לא 50 ns בתוך שרת.</p>`),
      sec("From antenna to server", "מהאנטנה לשרת",
        `<p>Between the two there's a chain, and each link has to pass the time on without adding much error:</p>
<ol><li>The <strong>antenna</strong> has a clear sky view and a long cable down, with an amplifier and lightning protection.</li>
<li>The <strong>GNSS timing receiver</strong> doesn't move and knows its exact position, so it uses every satellite to solve only for time. It outputs the time of day and a <strong>1 PPS</strong> signal: one pulse per second, its edge aligned to UTC within about 20 to 50 ns.</li>
<li>The <strong>grandmaster clock</strong> disciplines a local oscillator (OCXO or rubidium) to that pulse, and serves time on the network.</li>
<li><strong>Distribution</strong> is over <strong>PTP</strong> (IEEE 1588) or <strong>NTP</strong>. PTP, with hardware timestamping on NICs and switches, gets sub-microsecond accuracy. NTP over ordinary networks gets roughly 0.1 to 10 ms.</li>
<li>On the <strong>server</strong>, <code>ptp4l</code> syncs the NIC's hardware clock, and <code>phc2sys</code> or chrony syncs the system clock from it.</li></ol>
<p>In one line, from the sky to <code>date</code>:</p>
<pre>GNSS ─▶ timing receiver ─1PPS + ToD─▶ grandmaster (OCXO/Rb) ─PTP─▶ boundary clock (switch) ─PTP─▶ NIC PHC ─phc2sys─▶ system clock</pre>
<p>In the cloud someone else runs this chain: AWS's Time Sync Service (<code>169.254.169.123</code>, plus a PTP hardware clock on many Nitro instances), and host-provided time at Google and Azure. On-premises it's yours, including the day a link breaks.</p>`,
        `<p>בין שניהם יש שרשרת, וכל חוליה צריכה להעביר את הזמן הלאה בלי להוסיף הרבה שגיאה:</p>
<ol><li>ל<strong>אנטנה</strong> יש קו ראייה פתוח לשמיים וכבל ארוך למטה, עם מגבר והגנת ברקים.</li>
<li><strong>מקלט GNSS לתזמון</strong> לא זז ויודע את המיקום המדויק שלו, ולכן הוא משתמש בכל הלוויינים כדי לפתור רק את הזמן. הוא מוציא את השעה ואות <strong>1 PPS</strong>: פולס אחד בשנייה, שהקצה שלו מיושר ל-UTC בדיוק של בערך 20 עד 50 ns.</li>
<li>ה-<strong>grandmaster clock</strong> מכוונן מתנד מקומי (OCXO או רובידיום) לפי הפולס הזה, ומגיש זמן ברשת.</li>
<li><strong>ההפצה</strong> היא דרך <strong>PTP</strong> (IEEE 1588) או דרך <strong>NTP</strong>. הראשון, עם hardware timestamping בכרטיסי רשת ובמתגים, מגיע לדיוק של פחות ממיקרו-שנייה. השני, על רשתות רגילות, מגיע לדיוק של בערך 0.1 עד 10 ms.</li>
<li>על ה<strong>שרת</strong>, <code>ptp4l</code> מסנכרן את השעון בחומרה של כרטיס הרשת, ו-<code>phc2sys</code> או chrony מסנכרנים ממנו את שעון המערכת.</li></ol>
<p>בשורה אחת, מהשמיים ועד הפקודה <code>date</code>:</p>
<pre>GNSS ─▶ timing receiver ─1PPS + ToD─▶ grandmaster (OCXO/Rb) ─PTP─▶ boundary clock (switch) ─PTP─▶ NIC PHC ─phc2sys─▶ system clock</pre>
<p>בענן מישהו אחר מפעיל את השרשרת: ה-Time Sync Service של AWS (<code>169.254.169.123</code>, ועוד שעון חומרה של PTP בהרבה מכונות Nitro), והזמן שמגיע מה-host אצל Google ו-Azure. ב-on-premises היא שלך, כולל היום שבו חוליה נשברת.</p>`),
      sec("Holdover: when the antenna goes quiet", "Holdover: כשהאנטנה משתתקת",
        `<p>And it will. Roofers cut a cable, a jammer drives by, or spoofing is detected and the receiver has to be ignored. The grandmaster then runs freely on its own oscillator, a state called <strong>holdover</strong>. Nothing fails at first; the time just drifts, at a rate set by the oscillator's frequency offset in parts per billion:</p>
<pre>error (µs) ≈ offset (ppb) × elapsed time (s) / 1000      # 1 ppb for 1 hour = 3.6 µs</pre>
<p>Put a full day into that formula, and you see what the price difference between oscillators buys:</p>
<table><tr><th>Oscillator</th><th>Typical offset in holdover</th><th>Error after 24 h</th></tr>
<tr><td>TCXO (cheap)</td><td>tens to hundreds of ppb</td><td>milliseconds</td></tr>
<tr><td>OCXO</td><td>about 1 ppb, plus aging</td><td>tens of µs to ~100 µs</td></tr>
<tr><td>Rubidium</td><td>about 0.01 to 0.05 ppb</td><td>about 1 to 4 µs</td></tr></table>
<p>So choose the oscillator by how long you must stay within spec without GNSS. Base stations often need 1.5 µs for 24 h, which means rubidium. Have two grandmasters with independent antennas, and alert on loss of GNSS lock and on the time offset between sources, not just on "service up".</p>
<p>Holdover is a slow error. The next kind arrives all at once, on a date known years ahead.</p>`,
        `<p>וזה יקרה. אנשי גגות חותכים כבל, jammer חולף בכביש, או שמזהים spoofing וצריך להתעלם מהמקלט. אז ה-grandmaster ממשיך לרוץ לבד על המתנד שלו, מצב שנקרא <strong>holdover</strong>. בהתחלה שום דבר לא נכשל. הזמן רק נסחף, בקצב שקובעת סטיית התדר של המתנד, שנמדדת בחלקים למיליארד (ppb):</p>
<pre>error (µs) ≈ offset (ppb) × elapsed time (s) / 1000      # 1 ppb for 1 hour = 3.6 µs</pre>
<p>הצב בנוסחה יום שלם, ותראה מה קונים בהפרש המחיר בין המתנדים:</p>
<table><tr><th>מתנד</th><th>סטייה טיפוסית ב-holdover</th><th>שגיאה אחרי 24 שעות</th></tr>
<tr><td>TCXO (זול)</td><td>עשרות עד מאות ppb</td><td>מילי-שניות</td></tr>
<tr><td>OCXO</td><td>בערך 1 ppb, ועוד הזדקנות</td><td>עשרות µs עד כ-100 µs</td></tr>
<tr><td>רובידיום</td><td>בערך 0.01 עד 0.05 ppb</td><td>בערך 1 עד 4 µs</td></tr></table>
<p>לכן בוחרים מתנד לפי כמה זמן צריך להישאר בתוך הדרישה בלי GNSS. אנטנות סלולריות צריכות הרבה פעמים 1.5 µs למשך 24 שעות, כלומר רובידיום. החזק שני grandmasters עם אנטנות בלתי תלויות, והתרע על אובדן נעילה ל-GNSS ועל הפרש זמן בין מקורות, לא רק על "השירות למעלה".</p>
<p>holdover הוא שגיאה איטית. הסוג הבא מגיע בבת אחת, בתאריך שידוע שנים מראש.</p>`),
      sec("GPS time, UTC, leap seconds and rollovers", "זמן GPS, UTC, שניות מעוברות וגלגולים",
        `<p>The first trap is that <strong>GPS time</strong> isn't UTC. It started at 00:00 UTC on 6 January 1980 and never adds leap seconds. UTC has added 18 since, so today <code>GPS = UTC + 18 s</code>. The satellites broadcast that offset, and software that forgets to apply it is 18 seconds wrong.</p>
<p>The second is the <strong>leap second</strong> itself, the extra 23:59:60 that UTC inserts now and then to follow the Earth's rotation. The one in 2012 hung Java and MySQL servers via a Linux timer bug, and the one in 2016 broke some DNS servers. Hyperscalers use <strong>leap smearing</strong>, spreading the second over 24 hours, but mixing smeared and non-smeared sources gives you up to a half-second disagreement. This trap is closing: the CGPM decided in 2022 to end the practice by 2035, and in 2026 it brought the date forward. From 20 May 2027 UTC is continuous.</p>
<p>The third is the <strong>week rollover</strong>. The legacy navigation message counts weeks in 10 bits, so the count wraps every 1024 weeks (about 19.6 years). It wrapped in August 1999 and April 2019, and old receivers jumped back 1024 weeks. The next is in <strong>November 2038</strong>, the same year as the Unix 32-bit time problem. Newer messages use 13 bits.</p>
<blockquote>💡 Real world: after the April 2019 rollover, some flight systems, older car navigators and city infrastructure reported dates in 1999. Ask vendors how their firmware handles the 2038 rollover now, not in 2038.</blockquote>
<p>So the mushroom on the roof is there for the time, not the place. Remember what to ask about it: how many antennas there are, how long the oscillator holds, and who handles the 18 seconds.</p>
<p>To see how the receiver gets the time in the first place, read <a href="#/lesson/gps-trilateration">why you need four satellites</a>. An attacker can also move the clock on purpose, as shown in <a href="#/lesson/gnss-jamming-spoofing">jamming and spoofing</a>.</p>`,
        `<p>המלכודת הראשונה היא ש<strong>זמן GPS</strong> הוא לא UTC. הוא התחיל בשעה 00:00 לפי UTC, ב-6 בינואר 1980, ואף פעם לא מוסיף שניות מעוברות. מאז UTC הוסיף 18, ולכן היום <code>GPS = UTC + 18 s</code>. הלוויינים משדרים את ההפרש הזה, ותוכנה ששוכחת להחיל אותו טועה ב-18 שניות.</p>
<p>השנייה היא ה<strong>שנייה המעוברת</strong> עצמה, ה-23:59:60 הנוספת ש-UTC מכניס מדי פעם כדי לעקוב אחרי סיבוב כדור הארץ. זו של 2012 תקעה שרתי Java ו-MySQL בגלל באג בטיימרים של Linux, וזו של 2016 שברה חלק משרתי ה-DNS. ספקי הענן הגדולים משתמשים ב-<strong>leap smearing</strong>, פריסה של השנייה על פני 24 שעות, אבל ערבוב של מקורות עם smear ובלי smear נותן אי-הסכמה של עד חצי שנייה. המלכודת הזאת נסגרת: ב-2022 החליט ה-CGPM להפסיק עם זה עד 2035, וב-2026 הוא הקדים את התאריך. החל מ-20 במאי 2027 הזמן של UTC רציף.</p>
<p>השלישית היא <strong>גלגול השבועות</strong>. הודעת הניווט הישנה סופרת שבועות ב-10 ביטים, ולכן הספירה מתגלגלת כל 1024 שבועות (בערך 19.6 שנים). זה קרה באוגוסט 1999 ובאפריל 2019, ומקלטים ישנים קפצו 1024 שבועות אחורה. הגלגול הבא הוא ב<strong>נובמבר 2038</strong>, באותה שנה של בעיית הזמן של Unix ב-32 ביט. הודעות חדשות יותר משתמשות ב-13 ביטים.</p>
<blockquote>💡 מהשטח: אחרי הגלגול של אפריל 2019, חלק ממערכות הטיסה, מערכות ניווט ישנות ברכבים ותשתיות עירוניות דיווחו על תאריכים ב-1999. שאל ספקים עכשיו איך ה-firmware שלהם מטפל בגלגול של 2038, לא ב-2038.</blockquote>
<p>אז הפטרייה על הגג נמצאת שם בשביל הזמן, לא בשביל המקום. זכור מה לשאול עליה: כמה אנטנות יש, כמה זמן המתנד מחזיק, ומי מטפל ב-18 השניות.</p>
<p>כדי לראות איך המקלט מקבל את הזמן מלכתחילה, קרא <a href="#/lesson/gps-trilateration">למה צריך ארבעה לוויינים</a>. תוקף יכול גם להזיז את השעון בכוונה, כמו שרואים בשיעור על <a href="#/lesson/gnss-jamming-spoofing">jamming ו-spoofing</a>.</p>`)
    ],
    handsOn: [
      run(`chronyc tracking && chronyc sources -v`,
        "See which source your server trusts, its stratum, and the current offset and frequency error (in ppm) of the system clock.",
        "תראה באיזה מקור השרת שלך סומך, מה ה-stratum שלו, ומה ההפרש וסטיית התדר (ב-ppm) הנוכחיים של שעון המערכת."),
      run(`ethtool -T eth0 | grep -E "hardware|PTP" ; sudo ptp4l -i eth0 -m -s 2>&1 | head -20`,
        "Check whether the NIC supports hardware timestamping, then run a PTP slave and read the offset to the grandmaster in nanoseconds.",
        "תבדוק אם כרטיס הרשת תומך ב-hardware timestamping, ואז תריץ PTP slave ותקרא את ההפרש מה-grandmaster בננו-שניות."),
      run(`python3 -c "import datetime as d; now=d.datetime.now(d.timezone.utc); g=now-d.datetime(1980,1,6,tzinfo=d.timezone.utc)+d.timedelta(seconds=18); w=g.days//7; print('GPS week', w, 'legacy 10-bit week', w%1024, 'next rollover', d.datetime(1980,1,6)+d.timedelta(weeks=1024*3))"`,
        "Compute today's GPS week, what an old 10-bit receiver sees, and the date of the next rollover.",
        "תחשב את שבוע ה-GPS של היום, מה מקלט ישן עם 10 ביטים רואה, ואת התאריך של הגלגול הבא.")
    ],
    mnemonic: t("One pulse per second, eighteen seconds ahead, 1024 weeks to wrap.", "פולס אחד בשנייה, שמונה-עשרה שניות קדימה, 1024 שבועות עד הגלגול."),
    pitfalls: [
      t("One antenna, one grandmaster. A single cut cable makes the whole site drift; use two receivers with separate antennas and alert on lock loss.",
        "אנטנה אחת, grandmaster אחד. כבל אחד שנחתך גורם לכל האתר להיסחף; תשתמש בשני מקלטים עם אנטנות נפרדות ותתריע על אובדן נעילה."),
      t("Mixing smeared and non-smeared time sources around a leap second. Pick one policy for the fleet.",
        "לערבב מקורות זמן עם smear ובלי smear סביב שנייה מעוברת. תבחר מדיניות אחת לכל הצי."),
      t("Treating GPS time as UTC. They differ by 18 s today; logs from GNSS devices often show it.",
        "להתייחס לזמן GPS כאל UTC. ההפרש ביניהם היום הוא 18 שניות; לוגים ממכשירי GNSS מראים את זה הרבה פעמים.")
    ],
    interview: [
      qa("How would you give a data center sub-microsecond time?", "איך היית נותן ל-data center זמן בדיוק של פחות ממיקרו-שנייה?",
        "Two GNSS timing receivers with independent antennas feeding grandmasters with OCXO or rubidium oscillators; PTP with hardware timestamping across PTP-aware switches (boundary or transparent clocks); ptp4l and phc2sys on hosts; monitoring of offset, lock state and holdover duration; and a cross-check against independent NTP to catch spoofing or a bad grandmaster.",
        "שני מקלטי GNSS לתזמון עם אנטנות בלתי תלויות, שמזינים grandmasters עם מתנדי OCXO או רובידיום; PTP עם hardware timestamping דרך מתגים שתומכים ב-PTP (boundary או transparent clocks); ptp4l ו-phc2sys על השרתים; ניטור של ההפרש, מצב הנעילה ומשך ה-holdover; והצלבה מול NTP בלתי תלוי כדי לתפוס spoofing או grandmaster תקול."),
      qa("What happened with leap seconds in production, and how do you avoid it?", "מה קרה עם שניות מעוברות בפרודקשן, ואיך נמנעים מזה?",
        "The 2012 leap second triggered a Linux hrtimer bug that spun Java and MySQL at 100% CPU, and other events hit DNS and databases. Mitigation: leap smearing from a single consistent source fleet-wide, testing with a simulated leap second, and making code tolerant of non-monotonic wall clocks (use monotonic clocks for durations).",
        "השנייה המעוברת של 2012 הפעילה באג ב-hrtimer של Linux שגרם ל-Java ול-MySQL לרוץ ב-100% CPU, ואירועים אחרים פגעו ב-DNS וב-databases. מיתון: leap smearing ממקור אחד עקבי לכל הצי, בדיקה עם שנייה מעוברת מדומה, וכתיבת קוד שעמיד לשעון קיר שלא עולה באופן מונוטוני (משתמשים בשעון מונוטוני כדי למדוד משכי זמן).")
    ],
    quiz: [
      q("What is the offset between GPS time and UTC today?", "מה ההפרש בין זמן GPS ל-UTC היום?",
        [["0 s", "0 שניות"], ["18 s", "18 שניות"], ["37 s", "37 שניות"], ["1 hour", "שעה"]], 1,
        "GPS time has no leap seconds; UTC added 18 since 1980.", "בזמן GPS אין שניות מעוברות; UTC הוסיף 18 מאז 1980."),
      q("An OCXO with a 1 ppb offset runs in holdover for 1 hour. Time error?", "OCXO עם סטייה של 1 ppb רץ ב-holdover במשך שעה. מה שגיאת הזמן?",
        [["3.6 ns", "3.6 ns"], ["3.6 µs", "3.6 µs"], ["3.6 ms", "3.6 ms"], ["1 s", "שנייה"]], 1,
        "1e-9 × 3600 s = 3.6 µs.", "1e-9 כפול 3600 שניות = 3.6 µs."),
      q("When is the next GPS 10-bit week number rollover?", "מתי גלגול מספר השבוע הבא של GPS ב-10 ביטים?",
        [["2026", "2026"], ["2030", "2030"], ["2038", "2038"], ["2099", "2099"]], 2,
        "Every 1024 weeks: 1999, 2019, then November 2038.", "כל 1024 שבועות: 1999, 2019, ואז נובמבר 2038."),
      q("What carries sub-microsecond time to servers in a data center?", "מה מעביר זמן בדיוק של פחות ממיקרו-שנייה לשרתים ב-data center?",
        [["NTP over the internet", "NTP דרך האינטרנט"], ["PTP with hardware timestamping", "PTP עם hardware timestamping"], ["DNS", "DNS"], ["The BIOS clock", "השעון של ה-BIOS"]], 1,
        "PTP with NIC and switch hardware timestamps removes software and queuing delays.", "PTP עם חותמות זמן בחומרה של כרטיס הרשת והמתג מבטל עיכובים של תוכנה ושל תורים.")
    ],
    related: ["gps-trilateration", "gnss-jamming-spoofing", "gps-how-it-works"]
  });

  /* ================================================================ 12. Location platform at scale */
  INFRA.lessons.push({
    id: "location-platform-scale", track: "gps", order: 12, icon: "🗺", level: 3, minutes: 12,
    title: t("Building a Location Platform: Ingest, Geo-Indexes and Privacy", "לבנות פלטפורמת מיקום: קליטה, אינדקסים גיאוגרפיים ופרטיות"),
    tldr: t("A location backend ingests a stream of noisy fixes, cleans them, answers \"who is near this point\" in milliseconds, and keeps history for analytics. The core trick is turning 2D space into 1D keys (geohash, S2, H3) so ordinary databases, caches and Kafka partitions can index it. The core risk is that location is the most identifying data you'll ever store.",
      "backend של מיקום קולט stream של מיקומים רועשים, מנקה אותם, עונה על \"מי קרוב לנקודה הזאת\" תוך מילי-שניות, ושומר היסטוריה לניתוח. הטריק המרכזי הוא להפוך מרחב דו-ממדי למפתחות חד-ממדיים (geohash, S2, H3), כך ש-databases, caches ו-partitions של Kafka רגילים יוכלו לאנדקס אותו. הסיכון המרכזי הוא שמיקום הוא המידע הכי מזהה שאי פעם תשמור."),
    intro: t(`<p>The delivery app started in one city, with one table: <code>drivers(id, lat, lon, updated_at)</code>. To find the nearest courier, the query computes the distance to every row. With 200 couriers nobody noticed. The plan for next year says 100,000.</p>
<p>We'll grow that table into a location platform. By the end you'll be able to size the stream, answer "who is near this point" in milliseconds, pick a store for each question, and keep the data from becoming your biggest liability.</p>`,
      `<p>אפליקציית המשלוחים התחילה בעיר אחת ועם טבלה אחת: <code>drivers(id, lat, lon, updated_at)</code>. כדי למצוא את השליח הקרוב, השאילתה מחשבת מרחק לכל שורה. עם 200 שליחים אף אחד לא הרגיש. בתוכנית לשנה הבאה כתוב 100,000.</p>
<p>בשיעור הזה נגדל את הטבלה הזאת לפלטפורמת מיקום. בסוף תדע לחשב את גודל ה-stream, לענות על "מי קרוב לנקודה הזאת" תוך מילי-שניות, לבחור אחסון לכל שאלה, ולמנוע מהנתונים להפוך לסיכון הכי גדול שלך.</p>`),
    analogy: t("A post office can't search the whole country for each letter. It splits the country into zones, zones into cities, cities into streets: the postal code. Geohash, S2 and H3 are postal codes for any point on Earth, at any size you like, so finding \"nearby\" becomes looking up a few neighboring codes.",
      "דואר לא יכול לחפש בכל המדינה בשביל כל מכתב. הוא מחלק את המדינה לאזורים, אזורים לערים וערים לרחובות: המיקוד. Geohash, S2 ו-H3 הם מיקודים לכל נקודה על כדור הארץ, בכל גודל שתרצה, כך שמציאת \"קרוב\" הופכת לחיפוש של כמה מיקודים שכנים."),
    sections: [
      sec("The shape of the system", "הצורה של המערכת",
        `<p>First, the size. 100,000 active drivers sending a fix every 4 seconds are <strong>25,000 writes a second</strong>, and more at peak. That's too much for one table that also answers queries, so the stream is split by consumer. Look at the three branches after Kafka:</p>
<pre>phones ─HTTPS/MQTT─▶ edge ingest ─▶ Kafka (key = driver_id)
                                       ├─▶ live state: driver → last fix, indexed by cell (Redis / in-memory)
                                       ├─▶ map matching + trip builder ─▶ trips DB
                                       └─▶ cold storage (Parquet by day/region) ─▶ analytics, traffic, ETA training</pre>
<p>The top branch answers "where is everyone now". It's small, one row of kilobytes per active driver, so it lives in memory. The bottom one is the full history. It's huge and lives in columnar storage. Three decisions at the entrance keep both of them correct:</p>
<ul><li><strong>Key by entity</strong> (driver, vehicle), so each one's fixes stay ordered in one partition.</li>
<li><strong>Clean on ingest.</strong> Drop fixes with bad accuracy, impossible speed (it may be spoofing) or timestamps from the future, and dedupe retries with an idempotency key of device + fix time.</li>
<li><strong>Order by device time, not server time.</strong> Phones buffer fixes while offline and send them late.</li></ul>
<p>The slow query is still there, though. We need a way to skip the drivers who are obviously far away.</p>`,
        `<p>קודם כול, הגודל. 100,000 נהגים פעילים ששולחים מיקום כל 4 שניות הם <strong>25,000 כתיבות בשנייה</strong>, ויותר בשיא. זה יותר מדי לטבלה אחת שגם עונה על שאילתות, ולכן מפצלים את ה-stream לפי הצרכנים. הסתכל על שלושת הענפים אחרי Kafka:</p>
<pre>phones ─HTTPS/MQTT─▶ edge ingest ─▶ Kafka (key = driver_id)
                                       ├─▶ live state: driver → last fix, indexed by cell (Redis / in-memory)
                                       ├─▶ map matching + trip builder ─▶ trips DB
                                       └─▶ cold storage (Parquet by day/region) ─▶ analytics, traffic, ETA training</pre>
<p>הענף העליון עונה על "איפה כולם עכשיו". הוא קטן, שורה של קילובייטים לכל נהג פעיל, ולכן הוא יושב בזיכרון. התחתון הוא ההיסטוריה המלאה. היא ענקית, ויושבת באחסון עמודתי. שלוש החלטות בכניסה שומרות על שניהם נכונים:</p>
<ul><li><strong>מפתח לפי ישות</strong> (נהג, רכב), כדי שהמיקומים של כל אחד יישארו מסודרים ב-partition אחד.</li>
<li><strong>ניקוי בקליטה.</strong> זרוק מיקומים עם accuracy גרוע, מהירות בלתי אפשרית (ייתכן שזה spoofing) או חותמות זמן מהעתיד, והורד כפילויות של retries בעזרת מפתח idempotency שמורכב מהמכשיר ומזמן המיקום.</li>
<li><strong>סידור לפי זמן המכשיר, לא לפי זמן השרת.</strong> טלפונים צוברים מיקומים כשאין רשת, ושולחים אותם באיחור.</li></ul>
<p>אבל השאילתה האיטית עדיין שם. צריך דרך לדלג על הנהגים שברור שהם רחוקים.</p>`),
      sec("A postal code for every point: geohash, S2 and H3", "מיקוד לכל נקודה: geohash, S2 ו-H3",
        `<p>Databases are great at exact keys and one-dimensional ranges, and a location has two dimensions. The trick is to divide the Earth into cells and give each cell one ID, so "near" becomes a key lookup. Three schemes are common, and they differ mainly in the shape of the cell:</p>
<table><tr><th>Scheme</th><th>Cells</th><th>Strengths</th><th>Watch out</th></tr>
<tr><td><strong>Geohash</strong></td><td>Rectangles; each character refines (base32)</td><td>Simple, string prefix = containment, Redis GEO uses it inside</td><td>Neighbors across a cell edge can have totally different prefixes; cells stretch near the poles</td></tr>
<tr><td><strong>S2</strong> (Google)</td><td>Quadrilaterals on a cube projected onto the sphere, 31 levels, along a Hilbert curve</td><td>Good locality, cover any polygon with a set of cell ranges</td><td>Cells aren't equal area or shape</td></tr>
<tr><td><strong>H3</strong> (Uber)</td><td>Hexagons, 16 resolutions</td><td>Every neighbor at about the same distance: great for aggregation, heatmaps, surge pricing</td><td>Hexagons don't nest perfectly; children approximate the parent</td></tr></table>
<p>Take geohash as the example. The longer the string, the smaller the cell: 5 characters ≈ 4.9 × 4.9 km, 6 ≈ 1.2 × 0.6 km, 7 ≈ 153 × 153 m, 8 ≈ 38 × 19 m. To find nearby drivers, compute the rider's cell, look up that cell <em>and its 8 neighbors</em>, then filter by true distance.</p>
<p>The neighbors aren't optional: a driver 10 m away, just across a cell edge, can have a completely different prefix.</p>
<p>Any of these IDs can be a column in almost any database. Which database should it be?</p>`,
        `<p>databases מצוינים במפתחות מדויקים ובטווחים חד-ממדיים, ולמיקום יש שני ממדים. הטריק הוא לחלק את כדור הארץ לתאים ולתת לכל תא מזהה אחד, ואז "קרוב" הופך לחיפוש לפי מפתח. יש שלוש שיטות נפוצות, והן נבדלות בעיקר בצורה של התא:</p>
<table><tr><th>שיטה</th><th>תאים</th><th>יתרונות</th><th>ממה להיזהר</th></tr>
<tr><td><strong>Geohash</strong></td><td>מלבנים; כל תו מעדן (base32)</td><td>פשוט, prefix של מחרוזת אומר הכלה, ו-Redis GEO משתמש בו בפנים</td><td>שכנים משני צדי הגבול של תא יכולים לקבל prefixes שונים לגמרי; התאים נמתחים ליד הקטבים</td></tr>
<tr><td><strong>S2</strong> (של Google)</td><td>מרובעים על קובייה שמוטלת על הכדור, 31 רמות, לאורך עקומת Hilbert</td><td>מקומיות טובה, אפשר לכסות כל פוליגון בקבוצה של טווחי תאים</td><td>התאים לא שווים בשטח או בצורה</td></tr>
<tr><td><strong>H3</strong> (של Uber)</td><td>משושים, 16 רזולוציות</td><td>כל השכנים בערך באותו מרחק: מצוין לאגרגציה, למפות חום ולתמחור דינמי</td><td>משושים לא מתחלקים בצורה מושלמת; הילדים רק מקרבים את ההורה</td></tr></table>
<p>ניקח את geohash כדוגמה. ככל שהמחרוזת ארוכה יותר, התא קטן יותר. 5 תווים הם תא של בערך 4.9 על 4.9 ק"מ, 6 תווים הם 1.2 על 0.6 ק"מ, 7 תווים הם 153 על 153 מטר, ו-8 תווים הם 38 על 19 מטר. כדי למצוא נהגים קרובים, חשב את התא של הנוסע, חפש בתא הזה <em>וב-8 השכנים שלו</em>, ואז סנן לפי המרחק האמיתי.</p>
<p>השכנים הם חובה: נהג במרחק 10 מטר, ממש מעבר לגבול התא, יכול לקבל prefix שונה לגמרי.</p>
<p>כל אחד מהמזהים האלה יכול להיות עמודה כמעט בכל database. באיזה מהם לבחור?</p>`),
      sec("Picking the store", "לבחור את האחסון",
        `<p>It depends on the question, and a location platform usually has several. Find your question in the first column:</p>
<table><tr><th>Need</th><th>Good fit</th><th>Example</th></tr>
<tr><td>Live "nearest drivers" with constant updates</td><td>Redis GEO (sorted set of 52-bit geohashes), or an in-memory grid sharded by region</td><td><code>GEOSEARCH drivers FROMLONLAT 34.78 32.08 BYRADIUS 2 km ASC COUNT 10</code></td></tr>
<tr><td>Polygons, geofences, joins with business data</td><td>PostgreSQL + PostGIS with GiST indexes</td><td><code>ST_DWithin(geog, ST_MakePoint(34.78,32.08)::geography, 2000)</code></td></tr>
<tr><td>Huge history, analytics</td><td>Columnar (BigQuery, Athena/Trino, ClickHouse) with H3/S2 columns, partitioned by day</td><td><code>GROUP BY h3_cell, hour</code> for a demand heatmap</td></tr>
<tr><td>Search by name and distance</td><td>Elasticsearch/OpenSearch <code>geo_point</code></td><td>"pizza within 1 km, sorted by rating"</td></tr></table>
<p>For our couriers that means Redis for the live query and PostGIS for delivery zones. In PostGIS, use the <code>geography</code> type (meters on the spheroid) for distance and radius queries, and <code>geometry</code> in a projected system such as ITM for heavy polygon math.</p>
<p>Then test with a crowded cell, not an average one. A stadium after a match can put 10% of your fleet in one cell, so shard by region and check that the busiest shard survives.</p>
<p>The system is fast now. It also knows where 100,000 people sleep.</p>`,
        `<p>זה תלוי בשאלה, ולפלטפורמת מיקום יש בדרך כלל כמה כאלה. מצא את השאלה שלך בעמודה הראשונה:</p>
<table><tr><th>צורך</th><th>מה מתאים</th><th>דוגמה</th></tr>
<tr><td>"הנהגים הקרובים" בזמן אמת עם עדכונים כל הזמן</td><td>Redis GEO (sorted set של geohashes ב-52 ביט), או grid בזיכרון שמחולק לפי אזורים</td><td><code>GEOSEARCH drivers FROMLONLAT 34.78 32.08 BYRADIUS 2 km ASC COUNT 10</code></td></tr>
<tr><td>פוליגונים, geofences ו-joins עם נתונים עסקיים</td><td>PostgreSQL עם PostGIS ואינדקסים מסוג GiST</td><td><code>ST_DWithin(geog, ST_MakePoint(34.78,32.08)::geography, 2000)</code></td></tr>
<tr><td>היסטוריה ענקית וניתוח</td><td>אחסון עמודתי (BigQuery או ClickHouse, וגם Athena ו-Trino) עם עמודות H3 או S2, מחולק לפי יום</td><td><code>GROUP BY h3_cell, hour</code> למפת חום של ביקוש</td></tr>
<tr><td>חיפוש לפי שם ומרחק</td><td>השדה <code>geo_point</code> ב-Elasticsearch או ב-OpenSearch</td><td>"פיצה בטווח 1 ק"מ, ממוין לפי דירוג"</td></tr></table>
<p>אצל השליחים שלנו זה אומר Redis לשאילתה החיה ו-PostGIS לאזורי המשלוח. ב-PostGIS השתמש בטיפוס <code>geography</code> (מטרים על הספרואיד) לשאילתות של מרחק ורדיוס, וב-<code>geometry</code> במערכת מוטלת כמו ITM לחישובי פוליגונים כבדים.</p>
<p>אחר כך בדוק עם תא צפוף, לא עם תא ממוצע. אצטדיון אחרי משחק יכול לשים 10% מהצי שלך בתא אחד, אז חלק לפי אזורים, וודא שה-shard העמוס ביותר מחזיק.</p>
<p>עכשיו המערכת מהירה. היא גם יודעת איפה ישנים 100,000 אנשים.</p>`),
      sec("Privacy: location is identity", "פרטיות: מיקום הוא זהות",
        `<p>Removing the names doesn't solve it. A famous study of mobile data found that <strong>4 points in space and time are enough to uniquely identify 95% of people</strong>. Where a phone spends the night and the working day is a home and an employer. So treat raw traces like passwords:</p>
<ul><li><strong>Collect less</strong>: only while the feature needs it (on a trip, not all day), at the coarsest resolution that works.</li>
<li><strong>Separate</strong> identity from traces: pseudonymous IDs, rotated, with the mapping in a different, tightly controlled store.</li>
<li><strong>Trim</strong> the start and end of trips before analytics, because they're homes.</li>
<li><strong>Expire</strong> raw traces in days to weeks. For the long term keep aggregates, per H3 cell and hour, with a minimum count such as <code>k ≥ 10</code>.</li></ul>
<p>The law asks for it too. Under GDPR and Israel's Privacy Protection Law, precise location is personal data, and access to it should be logged and justified. A location dataset in a leaked bucket is a headline.</p>
<p>The one table from the beginning is now a stream, a small live index, a long history and rules about who may look. For "near", remember the order: flatten space into keys, check the neighbors, then measure the real distance.</p>
<p>For what to do with the raw points, read <a href="#/lesson/nav-map-matching-eta">map matching, ETA and live traffic</a>. For <code>geography</code> against a projected system, see <a href="#/lesson/gps-coordinates-datums">coordinates and datums</a>.</p>`,
        `<p>להוריד את השמות לא פותר את זה. מחקר מפורסם על נתונים סלולריים מצא ש-<strong>4 נקודות במרחב ובזמן מספיקות כדי לזהות באופן ייחודי 95% מהאנשים</strong>. המקום שבו טלפון מבלה את הלילה ואת יום העבודה הוא בית ומעסיק. לכן התייחס למסלולים גולמיים כמו לסיסמאות:</p>
<ul><li><strong>לאסוף פחות</strong>: רק כשהפיצ'ר צריך (בזמן נסיעה, לא כל היום), וברזולוציה הגסה ביותר שעובדת.</li>
<li><strong>להפריד</strong> בין זהות למסלולים: מזהים פסאודונימיים שמתחלפים, והמיפוי ביניהם במאגר אחר ומבוקר היטב.</li>
<li><strong>לחתוך</strong> את ההתחלה והסוף של נסיעות לפני ניתוח, כי אלה בתים.</li>
<li><strong>למחוק</strong> מסלולים גולמיים תוך ימים עד שבועות. לטווח הארוך שומרים אגרגציות לפי תא H3 ושעה, עם מספר מינימלי של אנשים כמו <code>k ≥ 10</code>.</li></ul>
<p>גם החוק דורש את זה. לפי GDPR וחוק הגנת הפרטיות בישראל, מיקום מדויק הוא מידע אישי, וכל גישה אליו צריכה להירשם ולהיות מוצדקת. dataset של מיקומים ב-bucket שדלף הוא כותרת בעיתון.</p>
<p>הטבלה האחת מההתחלה היא עכשיו stream, אינדקס חי קטן, היסטוריה ארוכה וכללים שקובעים למי מותר להסתכל. לגבי "קרוב", זכור את הסדר: לשטח את המרחב למפתחות, לבדוק את השכנים, ואז למדוד את המרחק האמיתי.</p>
<p>על מה שעושים עם הנקודות הגולמיות תקרא בשיעור על <a href="#/lesson/nav-map-matching-eta">map matching, זמן הגעה ופקקים חיים</a>. על ההבדל בין <code>geography</code> למערכת מוטלת תקרא בשיעור על <a href="#/lesson/gps-coordinates-datums">קואורדינטות ו-datums</a>.</p>`)
    ],
    handsOn: [
      run(`redis-cli GEOADD drivers 34.7818 32.0853 d1 34.7900 32.0800 d2 35.2137 31.7683 d3 && redis-cli GEOSEARCH drivers FROMLONLAT 34.78 32.08 BYRADIUS 3 km ASC WITHDIST`,
        "Live 'nearest drivers' with Redis GEO (lon,lat order): the Jerusalem driver is filtered out by radius.",
        "\"הנהגים הקרובים\" בזמן אמת עם Redis GEO (בסדר lon,lat): הנהג בירושלים מסונן החוצה לפי הרדיוס."),
      run(`psql -c "CREATE EXTENSION IF NOT EXISTS postgis; SELECT round(ST_Distance(ST_MakePoint(34.7818,32.0853)::geography, ST_MakePoint(35.2137,31.7683)::geography)) AS meters;"`,
        "Distance on the spheroid with PostGIS geography: compare with the haversine result from the coordinates lesson.",
        "מרחק על הספרואיד עם geography של PostGIS: תשווה לתוצאת ה-haversine משיעור הקואורדינטות."),
      run(`pip install h3 && python3 -c "import h3; c=h3.latlng_to_cell(32.0853,34.7818,9); print(c, round(h3.cell_area(c,'m^2')), 'm2', len(h3.grid_disk(c,1)), 'cells in the ring')"`,
        "Index a point into an H3 resolution-9 hexagon (about 0.1 km²) and get its neighbors: the building block for heatmaps and surge zones.",
        "תאנדקס נקודה למשושה של H3 ברזולוציה 9 (בערך 0.1 קמ\"ר) ותקבל את השכנים שלו: אבן הבניין של מפות חום ואזורי תמחור דינמי.")
    ],
    mnemonic: t("Flatten space into keys, check the neighbors, keep the crowd not the person.", "תשטח את המרחב למפתחות, תבדוק את השכנים, תשמור את הקהל ולא את האדם."),
    pitfalls: [
      t("Searching one geohash cell for 'nearby'. A driver 10 m away across the cell edge is missed. Always include the neighbors and filter by real distance.",
        "לחפש בתא geohash אחד בשביל \"קרוב\". נהג שנמצא 10 מטר משם, מעבר לגבול התא, מתפספס. תמיד תכלול את השכנים ותסנן לפי מרחק אמיתי."),
      t("Ordering fixes by arrival time. Offline phones upload late batches; order by device time and handle late data in windows.",
        "לסדר מיקומים לפי זמן ההגעה לשרת. טלפונים שהיו בלי רשת מעלים קבוצות באיחור; תסדר לפי זמן המכשיר ותטפל בנתונים מאוחרים בחלונות."),
      t("Keeping raw traces 'for ML later'. It's the most sensitive data you hold; aggregate and expire, or justify and lock down.",
        "לשמור מסלולים גולמיים \"בשביל ML בהמשך\". זה המידע הכי רגיש שאתה מחזיק; תאגד ותמחק, או תצדיק ותנעל.")
    ],
    interview: [
      qa("Design 'find the nearest available drivers' for 100k drivers updating every 4 s.", "תתכנן \"מצא את הנהגים הפנויים הקרובים\" ל-100 אלף נהגים שמתעדכנים כל 4 שניות.",
        "25k writes/s into Kafka keyed by driver; a consumer keeps live state in memory or Redis GEO, sharded by region (city or H3 res-5 parent), with a TTL so stale drivers disappear. A query computes the rider's cell, reads the cell and its ring of neighbors from the right shard, filters by availability and real distance, then ranks by ETA from the routing service rather than straight-line distance. Hot cells (events) get finer sharding.",
        "25 אלף כתיבות בשנייה ל-Kafka עם מפתח לפי נהג; consumer מחזיק state חי בזיכרון או ב-Redis GEO, מחולק לפי אזור (עיר או הורה ברזולוציה 5 של H3), עם TTL כדי שנהגים שלא עדכנו ייעלמו. שאילתה מחשבת את התא של הנוסע, קוראת את התא ואת טבעת השכנים שלו מה-shard הנכון, מסננת לפי זמינות ומרחק אמיתי, ואז מדרגת לפי ETA משירות הניווט ולא לפי מרחק בקו ישר. תאים חמים (אירועים) מקבלים חלוקה עדינה יותר."),
      qa("Geohash vs H3: when would you use each?", "Geohash מול H3: מתי תשתמש בכל אחד?",
        "Geohash when you want simple string keys and prefix queries, or you use a store that has it built in (Redis, Elasticsearch). H3 for aggregation and analytics: equal-distance neighbors make heatmaps, demand forecasting and pricing zones cleaner. S2 for covering arbitrary polygons with cell ranges.",
        "Geohash כשרוצים מפתחות מחרוזת פשוטים ושאילתות prefix, או כשמשתמשים במאגר שזה מובנה בו (Redis, Elasticsearch). H3 לאגרגציה וניתוח: שכנים במרחק שווה הופכים מפות חום, חיזוי ביקוש ואזורי תמחור לנקיים יותר. S2 לכיסוי של פוליגונים כלשהם בטווחים של תאים.")
    ],
    quiz: [
      q("Why search the 8 neighboring geohash cells too?", "למה לחפש גם ב-8 תאי ה-geohash השכנים?",
        [["To use more CPU", "כדי לנצל יותר CPU"], ["Points just across a cell edge can be very close but have a different prefix", "נקודות שנמצאות ממש מעבר לגבול התא יכולות להיות קרובות מאוד, אבל עם prefix אחר"], ["Geohash cells overlap", "תאי geohash חופפים"], ["Redis requires it", "Redis דורש את זה"]], 1,
        "Prefix similarity implies closeness, not the other way around.", "דמיון ב-prefix מעיד על קרבה, אבל לא להפך."),
      q("Which ID makes a good Kafka partition key for location fixes?", "איזה מזהה הוא מפתח partition טוב ב-Kafka למיקומים?",
        [["Random", "אקראי"], ["The driver/vehicle ID", "המזהה של הנהג או הרכב"], ["The geohash", "ה-geohash"], ["The server that received it", "השרת שקיבל אותו"]], 1,
        "Per-entity ordering is what trip building and map matching need; geohash keys would split one driver across partitions.", "סדר לכל ישות הוא מה שבניית נסיעות ו-map matching צריכים; מפתח לפי geohash יפצל נהג אחד בין partitions."),
      q("How many spatio-temporal points uniquely identified 95% of people in the well-known mobility study?", "כמה נקודות במרחב ובזמן זיהו באופן ייחודי 95% מהאנשים במחקר הניידות המפורסם?",
        ["2", "4", "20", "100"], 1,
        "Four points were enough, which is why raw traces are personal data even without a name.", "ארבע נקודות הספיקו, ולכן מסלולים גולמיים הם מידע אישי גם בלי שם.")
    ],
    related: ["gps-coordinates-datums", "nav-map-matching-eta", "nav-routing"]
  });

  /* ================================================================ Glossary */
  const G = (term, lesson, aliases, en, he) => INFRA.glossary.push({ term, track: "gps", lesson, aliases, def: t(en, he) });
  G("GNSS", "gps-how-it-works", ["Global Navigation Satellite System"], "Global Navigation Satellite System: the family of satellite positioning systems: GPS, Galileo, GLONASS, BeiDou, plus regional QZSS and NavIC.", "Global Navigation Satellite System: משפחת מערכות המיקום הלווייניות: GPS, Galileo, GLONASS ו-BeiDou, ועוד QZSS ו-NavIC האזוריות.");
  G("Galileo", "gps-how-it-works", [], "The EU's global satellite navigation system, interoperable with GPS, with a free authentication service (OSNMA) and a high-accuracy service (HAS).", "מערכת הניווט הלווייני הגלובלית של האיחוד האירופי, שעובדת יחד עם GPS, עם שירות אימות חינמי (OSNMA) ושירות דיוק גבוה (HAS).");
  G("Ephemeris", "gps-how-it-works", ["ephemerides"], "The precise orbit parameters a satellite broadcasts about itself, valid for about 4 hours; needed to compute where the satellite was when it sent the signal.", "פרמטרי המסלול המדויקים שלוויין משדר על עצמו, תקפים בערך 4 שעות; צריך אותם כדי לחשב איפה הלוויין היה כששלח את האות.");
  G("Almanac", "gps-phone-fix", [], "A coarse orbit table of every satellite, broadcast slowly by all of them; tells a receiver which satellites should be visible.", "טבלת מסלולים גסה של כל הלוויינים, שכולם משדרים לאט; אומרת למקלט אילו לוויינים אמורים להיראות.");
  G("Pseudorange", "gps-trilateration", ["pseudoranges"], "Measured signal travel time × the speed of light, which still includes the receiver's unknown clock error.", "זמן המעבר שנמדד כפול מהירות האור, שעדיין כולל את שגיאת השעון הלא ידועה של המקלט.");
  G("Trilateration", "gps-trilateration", [], "Finding a position from distances to known points (GPS), as opposed to triangulation, which uses angles.", "מציאת מיקום לפי מרחקים לנקודות ידועות (כמו ב-GPS), בניגוד ל-triangulation שמשתמש בזוויות.");
  G("DOP", "gps-trilateration", ["HDOP", "PDOP", "VDOP", "Dilution of Precision"], "Dilution of Precision: how much satellite geometry amplifies range error into position error. Low is good; above about 5 is poor.", "Dilution of Precision: כמה הגיאומטריה של הלוויינים מגדילה שגיאת מרחק לשגיאת מיקום. נמוך זה טוב; מעל בערך 5 זה גרוע.");
  G("RAIM", "gps-trilateration", [], "Receiver Autonomous Integrity Monitoring: using redundant satellites and residuals to detect (and exclude) a faulty measurement.", "Receiver Autonomous Integrity Monitoring: שימוש בלוויינים עודפים וב-residuals כדי לזהות (ולהוציא) מדידה תקולה.");
  G("WGS 84", "gps-coordinates-datums", ["WGS84", "EPSG:4326"], "The datum and ellipsoid GPS uses for latitude, longitude and ellipsoidal height; EPSG:4326 for lat/lon.", "ה-datum והאליפסואיד ש-GPS משתמש בהם לקו רוחב, קו אורך וגובה מעל האליפסואיד; EPSG:4326 עבור lat/lon.");
  G("Web Mercator", "gps-coordinates-datums", ["EPSG:3857"], "The map projection of web map tiles. Keeps angles, stretches area and distance by 1/cos(latitude).", "הטלת המפה של אריחי מפות ה-web. שומרת על זוויות, ומותחת שטח ומרחק פי 1 חלקי cos של קו הרוחב.");
  G("ITM", "gps-coordinates-datums", ["Israel TM Grid", "EPSG:2039"], "Israeli Transverse Mercator grid (EPSG:2039): the national projected coordinate system in meters, used by the Survey of Israel and municipal GIS.", "רשת Israeli Transverse Mercator (EPSG:2039): מערכת הקואורדינטות הלאומית המוטלת במטרים, שמשמשת את המרכז למיפוי ישראל ומערכות GIS עירוניות.");
  G("Geoid", "gps-coordinates-datums", [], "The mean-sea-level surface of the Earth; map heights are above it, GPS heights above the ellipsoid (about 20 m apart in Israel).", "פני הים הממוצעים של כדור הארץ; גבהים במפות הם מעליו, וגבהים ב-GPS מעל האליפסואיד (בישראל ההפרש בערך 20 מטר).");
  G("TTFF", "gps-phone-fix", ["time to first fix"], "Time to first fix: from receiver start to the first position. Seconds when hot or assisted, up to minutes when cold.", "Time to first fix: הזמן מהדלקת המקלט ועד המיקום הראשון. שניות במצב hot או עם A-GPS, ועד דקות במצב cold.");
  G("A-GPS", "gps-phone-fix", ["Assisted GPS", "AGNSS", "SUPL"], "Assisted GPS: the phone downloads ephemeris, time and a rough position over the network to get a fix in seconds.", "Assisted GPS: הטלפון מוריד ephemeris, זמן ומיקום משוער דרך הרשת כדי לקבל מיקום תוך שניות.");
  G("Fused Location Provider", "gps-phone-fix", [], "Android's location API that blends GNSS, Wi-Fi, cell and motion sensors according to the requested priority and interval.", "ה-API של מיקום ב-Android שמשלב GNSS, Wi-Fi, אנטנות סלולריות וחיישני תנועה, לפי העדיפות והתדירות שביקשת.");
  G("NMEA 0183", "gps-how-it-works", ["NMEA", "GGA", "RMC"], "The plain-text sentence format most GNSS receivers output ($GPGGA, $GPRMC...).", "פורמט המשפטים בטקסט פשוט שרוב מקלטי ה-GNSS מוציאים ($GPGGA, $GPRMC...).");
  G("Multipath", "gps-errors-accuracy", ["NLOS"], "Signals reflected off buildings or ground reaching the antenna, lengthening the measured range; the main error in cities.", "אותות שמוחזרים מבניינים או מהקרקע ומגיעים לאנטנה, ומאריכים את המרחק שנמדד; השגיאה העיקרית בערים.");
  G("C/N0", "gps-errors-accuracy", ["carrier-to-noise density"], "Carrier-to-noise density ratio in dB-Hz: the signal strength of each satellite. Open sky is about 35 to 50 dB-Hz.", "יחס בין הגל הנושא לצפיפות הרעש ב-dB-Hz: עוצמת האות של כל לוויין. בשמיים פתוחים בערך 35 עד 50 dB-Hz.");
  G("Contraction Hierarchies", "nav-routing", ["CH"], "A routing speed-up that pre-processes the road graph with shortcut edges so continental queries take under a millisecond.", "האצה לחישוב מסלולים שמעבדת את גרף הכבישים מראש עם edges של קיצורי דרך, כך ששאילתות ברמת יבשת לוקחות פחות ממילי-שנייה.");
  G("A* search", "nav-routing", ["A-star"], "Dijkstra with a guess of the remaining cost added to each node's priority; optimal if the guess never over-estimates.", "Dijkstra עם ניחוש של העלות שנשארה שמתווסף לעדיפות של כל node; אופטימלי אם הניחוש אף פעם לא מגזים.");
  G("OSRM", "nav-routing", ["Open Source Routing Machine"], "Open Source Routing Machine: a fast open-source routing engine for OpenStreetMap data (CH or MLD).", "Open Source Routing Machine: מנוע ניווט מהיר בקוד פתוח לנתוני OpenStreetMap (עם CH או MLD).");
  G("Map matching", "nav-map-matching-eta", [], "Snapping a noisy GPS trace to the most likely sequence of road segments, usually with a Hidden Markov Model.", "הצמדה של מסלול GPS רועש לרצף קטעי הכביש הסביר ביותר, בדרך כלל עם Hidden Markov Model.");
  G("Dead reckoning", "nav-dead-reckoning", ["PDR"], "Estimating position from a known start plus measured speed and heading, without external fixes; it drifts over time.", "הערכת מיקום מנקודת התחלה ידועה ועוד מהירות וכיוון שנמדדו, בלי מיקום חיצוני; היא נסחפת עם הזמן.");
  G("IMU", "nav-dead-reckoning", ["inertial measurement unit"], "Inertial measurement unit: accelerometers and gyroscopes (often plus a magnetometer) that measure motion.", "Inertial measurement unit: מדי תאוצה ו-gyroscopes (והרבה פעמים גם מגנטומטר) שמודדים תנועה.");
  G("Kalman filter", "nav-dead-reckoning", ["EKF", "UKF"], "A recursive estimator that blends a motion prediction with noisy measurements, weighting each by its uncertainty.", "מעריך רקורסיבי שמשלב תחזית תנועה עם מדידות רועשות, ונותן לכל אחת משקל לפי אי-הוודאות שלה.");
  G("RTK", "gnss-rtk-ppp", ["Real-Time Kinematic"], "Real-Time Kinematic: carrier-phase GNSS with corrections from a nearby base station, giving 1 to 2 cm accuracy.", "Real-Time Kinematic: GNSS לפי carrier phase עם תיקונים מתחנת בסיס קרובה, שנותן דיוק של 1 עד 2 ס\"מ.");
  G("NTRIP", "gnss-rtk-ppp", ["RTCM"], "Networked Transport of RTCM via Internet Protocol: HTTP-based streaming of GNSS corrections from a caster to rovers.", "Networked Transport of RTCM via Internet Protocol: הזרמה מבוססת HTTP של תיקוני GNSS מ-caster אל ה-rovers.");
  G("PPP", "gnss-rtk-ppp", ["Precise Point Positioning"], "Precise Point Positioning: cm-to-dm accuracy with precise orbits and clocks, no local base, but minutes of convergence.", "Precise Point Positioning: דיוק של סנטימטרים עד דצימטרים בעזרת מסלולים ושעונים מדויקים, בלי בסיס מקומי, אבל עם דקות של התכנסות.");
  G("SBAS", "gnss-rtk-ppp", ["WAAS", "EGNOS"], "Satellite-Based Augmentation System: geostationary satellites broadcasting GNSS corrections and integrity data (WAAS, EGNOS).", "Satellite-Based Augmentation System: לוויינים גיאוסטציונריים שמשדרים תיקוני GNSS ונתוני אמינות (WAAS, EGNOS).");
  G("GNSS spoofing", "gnss-jamming-spoofing", ["spoofing", "meaconing"], "Transmitting fake GNSS signals so receivers compute a false position or time.", "שידור אותות GNSS מזויפים כדי שמקלטים יחשבו מיקום או זמן שגויים.");
  G("GNSS jamming", "gnss-jamming-spoofing", ["jamming", "jammer"], "Transmitting noise in the GNSS bands so receivers lose the satellites.", "שידור רעש בתחומי התדרים של GNSS כדי שמקלטים יאבדו את הלוויינים.");
  G("OSNMA", "gnss-jamming-spoofing", [], "Galileo Open Service Navigation Message Authentication: signed navigation data so receivers can detect forged messages.", "Open Service Navigation Message Authentication של Galileo: נתוני ניווט חתומים, כדי שמקלטים יזהו הודעות מזויפות.");
  G("1PPS", "gps-time-servers", ["PPS", "pulse per second"], "A once-per-second electrical pulse from a timing receiver, aligned to UTC within tens of nanoseconds.", "פולס חשמלי פעם בשנייה ממקלט תזמון, שמיושר ל-UTC בדיוק של עשרות ננו-שניות.");
  G("Grandmaster clock", "gps-time-servers", ["grandmaster"], "The top time source in a PTP network, usually disciplined by GNSS.", "מקור הזמן העליון ברשת PTP, בדרך כלל מכוונן לפי GNSS.");
  G("Holdover", "gps-time-servers", [], "A clock running on its own oscillator after losing its reference (e.g. GNSS), drifting at the oscillator's rate.", "שעון שרץ על המתנד שלו אחרי שאיבד את מקור הייחוס (למשל GNSS), ונסחף בקצב של המתנד.");
  G("GPS week rollover", "gps-time-servers", ["week number rollover"], "The 10-bit GPS week counter wrapping every 1024 weeks (1999, 2019, next November 2038).", "מונה השבועות של GPS ב-10 ביטים, שמתגלגל כל 1024 שבועות (1999, 2019, והבא בנובמבר 2038).");

  /* ================================================================ On-call scenario */
  INFRA.scenarios.push({
    id: "gps-fleet-teleport",
    icon: "📍",
    title: t("Couriers teleporting to Beirut", "שליחים שמשתגרים לביירות"),
    start: "s1",
    steps: {
      s1: {
        text: t("08:40. Support is flooded: couriers in Haifa and the Galilee are 'in Lebanon' on the dispatcher map, ETAs show 4 hours, and the fraud system just auto-suspended 37 courier accounts for 'impossible travel'. Couriers in Tel Aviv look fine.",
          "08:40. התמיכה מוצפת: שליחים בחיפה ובגליל \"נמצאים בלבנון\" במפת השיבוץ, ה-ETAs מראים 4 שעות, ומערכת ההונאות השעתה עכשיו אוטומטית 37 חשבונות של שליחים בגלל \"נסיעה בלתי אפשרית\". שליחים בתל אביב נראים תקינים."),
        data: "courier=c-1182  t=08:39:57  lat=32.8105 lon=34.9893 acc=6m\ncourier=c-1182  t=08:40:02  lat=33.8209 lon=35.4884 acc=4m   # Beirut airport\ncourier=c-1182  t=08:40:07  lat=33.8211 lon=35.4881 acc=4m\nregion=north  fixes_rejected_last_10m=0   devices_jumped=412",
        choices: [
          { label: t("Roll back yesterday's app release; it must be a bug", "לעשות rollback לגרסת האפליקציה של אתמול; זה בטח באג"), next: "s_rollback", score: 0,
            feedback: t("412 devices on different app versions jumped to the same airport within seconds, only in one region. That's not a code path; it's the radio environment.", "412 מכשירים עם גרסאות אפליקציה שונות קפצו לאותו שדה תעופה תוך שניות, ורק באזור אחד. זה לא נתיב בקוד; זו סביבת הרדיו.") },
          { label: t("Correlate jumps by region and time: is this GNSS spoofing?", "להצליב קפיצות לפי אזור וזמן: האם זה spoofing של GNSS?"), next: "s2", score: 10,
            feedback: t("Right. Same destination, same minute, one region, accuracy 'excellent': classic wide-area spoofing.", "נכון. אותו יעד, אותה דקה, אזור אחד, ו-accuracy \"מצוין\": spoofing קלאסי בשטח רחב.") }
        ]
      },
      s_rollback: {
        text: t("The rollback takes 40 minutes and changes nothing. The fraud system suspended another 60 couriers meanwhile, and lunch orders are piling up in the north.",
          "ה-rollback לוקח 40 דקות ולא משנה כלום. מערכת ההונאות השעתה בינתיים עוד 60 שליחים, והזמנות הצהריים נערמות בצפון."),
        choices: [{ label: t("Go back and look at the data", "לחזור ולהסתכל על הנתונים"), next: "s2", score: 0, feedback: t("Data first, then changes.", "קודם נתונים, אחר כך שינויים.") }]
      },
      s2: {
        text: t("It's spoofing, confirmed by the regional pattern and couriers' screenshots. The damage is downstream: suspended accounts, wrong ETAs, the dispatcher sending far couriers. What first?",
          "זה spoofing, ומאושר לפי התבנית האזורית ולפי צילומי מסך של שליחים. הנזק נמצא בהמשך הזרם: חשבונות מושעים, ETAs שגויים, ומערכת השיבוץ ששולחת שליחים רחוקים. מה קודם?"),
        choices: [
          { label: t("Pause automated fraud suspensions for 'impossible travel' in the north and restore the 97 accounts", "להשהות את ההשעיות האוטומטיות בגלל \"נסיעה בלתי אפשרית\" בצפון ולהחזיר את 97 החשבונות"), next: "s3", score: 10,
            feedback: t("Stop the harm to people first. A single location signal should never auto-suspend someone's income.", "קודם עוצרים את הנזק לאנשים. אות מיקום בודד אף פעם לא צריך להשעות אוטומטית את הפרנסה של מישהו.") },
          { label: t("Tell couriers to restart their phones", "להגיד לשליחים להפעיל מחדש את הטלפון"), next: "s3", score: 2,
            feedback: t("The spoofer is still transmitting; a restart re-locks onto it. Meanwhile accounts stay suspended.", "ה-spoofer עדיין משדר; הפעלה מחדש פשוט ננעלת עליו שוב. ובינתיים החשבונות נשארים מושעים.") }
        ]
      },
      s3: {
        text: t("Accounts are back. Now positions: dispatch and ETAs still consume the fake fixes. What's the best quick mitigation in the ingest pipeline?",
          "החשבונות חזרו. עכשיו המיקומים: השיבוץ וה-ETAs עדיין צורכים את המיקומים המזויפים. מה המיתון המהיר הטוב ביותר ב-pipeline של הקליטה?"),
        choices: [
          { label: t("Plausibility gate: reject fixes implying >250 km/h since the last good fix, keep the last good fix + dead reckoning, and fall back to network location; mark them 'degraded'", "שער סבירות: לדחות מיקומים שמשתמעת מהם מהירות מעל 250 קמ\"ש מאז המיקום הטוב האחרון, להחזיק את המיקום הטוב האחרון עם dead reckoning, ולעבור למיקום לפי הרשת; לסמן אותם כ\"פגועים\""), next: "s4", score: 10,
            feedback: t("Physics can't be spoofed. The map shows couriers where they plausibly are, with a wider circle.", "את הפיזיקה אי אפשר לזייף. המפה מראה את השליחים איפה שהם כנראה נמצאים, עם עיגול רחב יותר.") },
          { label: t("Drop all fixes from the north", "לזרוק את כל המיקומים מהצפון"), next: "s4", score: 3,
            feedback: t("Dispatch goes blind in the whole region; plausibility filtering keeps the good fixes.", "השיבוץ מתעוור בכל האזור; סינון סבירות שומר את המיקומים הטובים.") }
        ]
      },
      s4: {
        text: t("The north stabilizes. What do you put in the postmortem so this pages the right person in minutes next time?",
          "הצפון מתייצב. מה אתה כותב ב-postmortem כדי שבפעם הבאה זה יעיר את האדם הנכון תוך דקות?"),
        choices: [
          { label: t("A fleet-level GNSS health SLI per region (jump rate, rejected fixes, devices on network location) with an alert and a runbook; fraud and dispatch treat location as one signal, never the only one", "SLI של בריאות GNSS ברמת הצי לכל אזור (קצב קפיצות, מיקומים שנדחו, מכשירים על מיקום לפי הרשת) עם התראה ו-runbook; ההונאות והשיבוץ מתייחסים למיקום כאות אחד ואף פעם לא כאות היחיד"), next: "win", score: 10,
            feedback: t("Detect at the fleet level, degrade gracefully, and never let one sensor act alone.", "לזהות ברמת הצי, להתדרדר בעדינות, ואף פעם לא לתת לחיישן אחד לפעול לבד.") },
          { label: t("Ask the platform team to block spoofing", "לבקש מצוות הפלטפורמה לחסום spoofing"), next: "lose", score: 0,
            feedback: t("Nobody in your company can switch off a radio transmitter. You can only detect and degrade.", "אף אחד בחברה שלך לא יכול לכבות משדר רדיו. אפשר רק לזהות ולהתדרדר בעדינות.") }
        ]
      },
      win: { text: t("Resolved. Location went from 'truth' to 'evidence': gated on ingest, cross-checked, watched per region. The next interference event is a dashboard blip, not 97 suspended couriers.", "נפתר. המיקום הפך מ\"אמת\" ל\"ראיה\": נבדק בקליטה, מוצלב, ומנוטר לפי אזור. אירוע ההפרעה הבא יהיה קפיצה קטנה בדשבורד, ולא 97 שליחים מושעים."), end: "win" },
      lose: { text: t("The next spoofing wave hits on Friday and the same thing happens. Interference isn't fixable from your side; resilience is.", "גל ה-spoofing הבא מגיע ביום שישי, ואותו דבר קורה שוב. את ההפרעה אי אפשר לתקן מהצד שלך; את החוסן אפשר."), end: "lose" }
    },
    lessons: ["gnss-jamming-spoofing", "nav-dead-reckoning", "location-platform-scale"]
  });
})();
