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
    analogy: t("Following footprints in the snow that the wind has partly blown around: one print alone could be anywhere, but a line of them obviously follows the path. Map matching reads the whole line, not one print. And when a hundred people's footprints slow down in the same place, there's a puddle there: that's live traffic.",
      "ללכת אחרי עקבות בשלג שהרוח פיזרה חלקית: עקבה בודדת יכולה להיות בכל מקום, אבל שורה של עקבות ברור שהולכת לאורך השביל. map matching קורא את כל השורה, לא עקבה אחת. וכשהעקבות של מאה אנשים מאטות באותו מקום, יש שם שלולית: אלה פקקים חיים."),
    sections: [
      sec("Map matching: which road am I on?", "Map matching: על איזה כביש אני?",
        `<p>A fix with 10 m error near an interchange could be on the highway, the off-ramp or the parallel road. Snapping each point to the nearest road gets this wrong all the time. Real matchers use the <strong>sequence</strong>, usually as a <strong>Hidden Markov Model</strong>:</p>
<ul><li><strong>Hidden states</strong>: candidate road segments within about 30 to 50 m of each fix.</li>
<li><strong>Emission probability</strong>: how likely this fix is if you were on that segment (a Gaussian on the distance).</li>
<li><strong>Transition probability</strong>: how plausible it is to drive from candidate A to candidate B in the time between fixes. The route distance between them should be close to the straight-line distance; a 3 km detour in 2 seconds is impossible.</li>
<li><strong>Viterbi</strong> finds the most likely sequence of segments for the whole window.</li></ul>
<p>Live navigation runs it online over a short window (it may revise the last few seconds); offline matching for analytics uses the full trip. OSRM's <code>/match</code> and Valhalla's Meili are open implementations.</p>`,
        `<p>מיקום עם שגיאה של 10 מטר ליד מחלף יכול להיות על הכביש המהיר, על רמפת היציאה או על הכביש המקביל. הצמדה של כל נקודה לכביש הכי קרוב טועה כאן כל הזמן. מערכות אמיתיות משתמשות ב<strong>רצף</strong>, בדרך כלל בתור <strong>Hidden Markov Model</strong>:</p>
<ul><li><strong>מצבים נסתרים</strong>: קטעי כביש מועמדים בטווח של בערך 30 עד 50 מטר מכל מיקום.</li>
<li><strong>הסתברות פליטה</strong>: כמה סביר המיקום הזה אם היית על הקטע הזה (התפלגות גאוסיאנית לפי המרחק).</li>
<li><strong>הסתברות מעבר</strong>: כמה סביר לנסוע ממועמד A למועמד B בזמן שעבר בין שני מיקומים. המרחק לאורך הכביש ביניהם צריך להיות קרוב למרחק בקו ישר; עיקוף של 3 קילומטר ב-2 שניות הוא בלתי אפשרי.</li>
<li>אלגוריתם <strong>Viterbi</strong> מוצא את רצף הקטעים הסביר ביותר לכל החלון.</li></ul>
<p>ניווט חי מריץ את זה online על חלון קצר (ולפעמים מתקן את השניות האחרונות); matching offline לצורכי ניתוח משתמש בכל הנסיעה. ה-<code>/match</code> של OSRM וה-Meili של Valhalla הם מימושים פתוחים.</p>`),
      sec("Off-route detection and rerouting", "זיהוי סטייה וחישוב מחדש",
        `<p>Rerouting too eagerly is as bad as too late: a reroute every time the fix jumps across the street makes the voice nag and burns server capacity. Typical rules:</p>
<ul><li>Off-route only after the matched position is more than about 30 to 50 m from the route <em>and</em> the heading disagrees, for several consecutive fixes (a few seconds).</li>
<li>Tunnels and urban canyons: keep projecting along the route with dead reckoning instead of declaring off-route (next lesson).</li>
<li>Reroute requests from the client carry the current position, heading and speed, so the server doesn't route you into a U-turn on a highway.</li></ul>
<p>Servers also <strong>proactively</strong> reroute: every few minutes they check if traffic changed enough that another route is now clearly faster (for example, more than a few minutes and a few percent better), and offer it.</p>
<blockquote>⚠️ Production tip: a bad map edit (a road marked closed) can cause a reroute storm: every driver near it asks for a new route at once. Rate-limit reroutes per client and watch the reroute rate per region as an SLI.</blockquote>`,
        `<p>חישוב מחדש להוט מדי גרוע בדיוק כמו חישוב מאוחר מדי: חישוב מחדש בכל פעם שהמיקום קופץ לצד השני של הרחוב גורם לקול להציק ושורף קיבולת בשרתים. כללים טיפוסיים:</p>
<ul><li>מכריזים על סטייה רק אחרי שהמיקום המוצמד רחוק מהמסלול ביותר מ-30 עד 50 מטר בערך <em>וגם</em> הכיוון לא מתאים, במשך כמה מיקומים רצופים (כמה שניות).</li>
<li>במנהרות וברחובות צרים: ממשיכים להתקדם לאורך המסלול עם dead reckoning במקום להכריז על סטייה (בשיעור הבא).</li>
<li>בקשת חישוב מחדש מהלקוח כוללת את המיקום, הכיוון והמהירות הנוכחיים, כדי שהשרת לא ישלח אותך לפרסה באמצע כביש מהיר.</li></ul>
<p>השרתים גם מחשבים מחדש <strong>ביוזמתם</strong>: כל כמה דקות הם בודקים אם הפקקים השתנו מספיק כדי שמסלול אחר יהיה עכשיו מהיר בבירור (למשל, ביותר מכמה דקות ובכמה אחוזים), ומציעים אותו.</p>
<blockquote>⚠️ טיפ לפרודקשן: עריכה גרועה במפה (כביש שסומן כסגור) יכולה לגרום לסערת חישובים מחדש: כל הנהגים לידו מבקשים מסלול חדש באותו רגע. תגביל את קצב החישובים מחדש לכל לקוח, ותעקוב אחרי קצב החישובים מחדש לכל אזור בתור SLI.</blockquote>`),
      sec("Where live traffic comes from", "מאיפה מגיעים הפקקים החיים",
        `<p>Traffic is a <strong>streaming aggregation</strong> over anonymous probe data:</p>
<ol><li>Phones in navigation send fixes every second or few (position, speed, heading, time).</li>
<li>The pipeline map-matches each trace and computes the time spent on each segment.</li>
<li>Per segment and time window (say 1 to 5 minutes), it aggregates speeds from many vehicles, using a robust statistic (median, trimmed mean) to drop the one driver who stopped for coffee.</li>
<li>It blends live speed with the historical profile for that segment, weekday and hour, weighted by how many probes it has. Two cars aren't enough to declare a jam.</li>
<li>It publishes a weight file or stream to the routing servers and the map tiles that paint roads red.</li></ol>
<p>Incident reports from users, road authorities and construction feeds are layered on top.</p>
<blockquote>💡 Real world: in 2020 an artist pulled a cart with 99 phones running navigation slowly down an empty Berlin street, and the map painted it as a traffic jam. Probe-based traffic trusts that phones are cars; robust systems check for that (speed variance, account diversity, device signals).</blockquote>`,
        `<p>פקקים הם <strong>אגרגציה של stream</strong> על נתוני probe אנונימיים:</p>
<ol><li>טלפונים במצב ניווט שולחים מיקומים כל שנייה או כל כמה שניות (מיקום, מהירות, כיוון וזמן).</li>
<li>ה-pipeline מריץ map matching על כל מסלול ומחשב כמה זמן כל רכב בילה על כל קטע.</li>
<li>לכל קטע ולכל חלון זמן (נגיד 1 עד 5 דקות) הוא מאגד מהירויות מהרבה רכבים, עם סטטיסטיקה עמידה (חציון, ממוצע חתוך) כדי להוריד את הנהג האחד שעצר לקפה.</li>
<li>הוא משלב את המהירות החיה עם הפרופיל ההיסטורי של אותו קטע, באותו יום ובאותה שעה, לפי כמה probes יש. שני רכבים לא מספיקים כדי להכריז על פקק.</li>
<li>הוא מפרסם קובץ משקלים או stream לשרתי הניווט ולאריחי המפה שצובעים כבישים באדום.</li></ol>
<p>מעל זה מוסיפים דיווחים על תקלות ממשתמשים, מרשויות הכבישים ומעדכוני עבודות בכביש.</p>
<blockquote>💡 מהשטח: ב-2020 אמן משך ברחוב ריק בברלין עגלה עם 99 טלפונים שהריצו ניווט, לאט, והמפה צבעה את הרחוב כפקק. פקקים שמבוססים על probes סומכים על כך שטלפונים הם רכבים; מערכות עמידות בודקות את זה (פיזור מהירויות, גיוון חשבונות, סימנים מהמכשיר).</blockquote>`),
      sec("Predicting arrival time (ETA)", "חיזוי זמן הגעה (ETA)",
        `<p>A naive ETA adds up current segment speeds. That's wrong for long trips: by the time you reach a segment 40 minutes away, its traffic will have changed. Better ETAs:</p>
<ul><li><strong>Time-dependent</strong>: use the speed expected when you'll <em>reach</em> each segment (historical profile + current deviation that decays over time).</li>
<li><strong>Turn and junction delays</strong>: left turns at busy lights cost far more than straight on.</li>
<li><strong>Learned corrections</strong>: a model (gradient boosting or graph neural networks at large providers) trained on actual trip times fixes systematic errors: school zones, parking search at the destination, weather.</li></ul>
<p>Measure ETA like an SLO: the error distribution (|predicted − actual| ÷ actual) at p50 and p90, per trip length and region. Users forgive a constant 2-minute buffer far more than a random ±10 minutes.</p>`,
        `<p>ETA נאיבי מחבר את המהירויות הנוכחיות של הקטעים. בנסיעות ארוכות זה לא נכון: עד שתגיע לקטע שנמצא 40 דקות קדימה, הפקקים בו כבר ישתנו. ETAs טובים יותר:</p>
<ul><li><strong>תלויי זמן</strong>: משתמשים במהירות שצפויה ברגע שבו <em>תגיע</em> לכל קטע (פרופיל היסטורי ועוד הסטייה הנוכחית, שדועכת עם הזמן).</li>
<li><strong>עיכובים בפניות ובצמתים</strong>: פנייה שמאלה ברמזור עמוס עולה הרבה יותר מנסיעה ישר.</li>
<li><strong>תיקונים נלמדים</strong>: מודל (gradient boosting, או graph neural networks אצל ספקים גדולים) שמאומן על זמני נסיעה אמיתיים ומתקן שגיאות שיטתיות: אזורי בתי ספר, חיפוש חניה ביעד ומזג אוויר.</li></ul>
<p>תמדוד ETA כמו SLO: התפלגות השגיאה (|חזוי − בפועל| חלקי בפועל) ב-p50 וב-p90, לפי אורך הנסיעה ולפי אזור. משתמשים סולחים על מרווח קבוע של 2 דקות הרבה יותר מאשר על ±10 דקות אקראיות.</p>`)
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
    analogy: t("Walking across a dark room with your eyes closed: you count steps and keep your direction, and you're fine for a few meters, then you drift. Every time someone flashes a light for a second you correct, a lot if you were unsure, a little if you were confident. That's dead reckoning plus a Kalman filter.",
      "ללכת בחדר חשוך עם עיניים עצומות: אתה סופר צעדים ושומר על כיוון, וזה עובד כמה מטרים, ואז אתה נסחף. בכל פעם שמישהו מדליק אור לשנייה אתה מתקן, הרבה אם לא היית בטוח, ומעט אם היית בטוח. זה dead reckoning יחד עם Kalman filter."),
    sections: [
      sec("Dead reckoning: position from motion", "Dead reckoning: מיקום מתוך תנועה",
        `<p>Known start + how far + which direction = new position. Sailors did it with a log line and a compass. Today:</p>
<table><tr><th>Setting</th><th>Distance from</th><th>Direction from</th><th>Typical drift</th></tr>
<tr><td>Car navigation</td><td>Wheel speed (CAN bus) or GNSS speed</td><td>Gyro (yaw rate)</td><td>1 to 3% of distance driven</td></tr>
<tr><td>Phone on foot (PDR)</td><td>Step count × step length</td><td>Magnetometer + gyro</td><td>2 to 5% of distance, worse near steel</td></tr>
<tr><td>Pure IMU (accelerometer integrated twice)</td><td>Acceleration</td><td>Gyro</td><td>Grows with time squared: meters within tens of seconds for MEMS</td></tr></table>
<p>The reason cars use wheels: integrating acceleration twice turns a tiny bias into a huge error. A 0.01 m/s² accelerometer bias (about 1 mg) gives <code>½ · b · t²</code> = 18 m after 60 s and 450 m after 5 minutes. Wheel speed is measured directly, so only heading drifts.</p>`,
        `<p>נקודת התחלה ידועה, ועוד כמה רחוק, ועוד לאיזה כיוון, שווה מיקום חדש. מלחים עשו את זה עם חבל מדידה ומצפן. היום:</p>
<table><tr><th>מצב</th><th>המרחק מגיע מ</th><th>הכיוון מגיע מ</th><th>סחיפה טיפוסית</th></tr>
<tr><td>ניווט ברכב</td><td>מהירות הגלגלים (CAN bus) או מהירות מ-GNSS</td><td>gyro (קצב סיבוב)</td><td>1 עד 3% מהמרחק שנסעת</td></tr>
<tr><td>טלפון בהליכה (PDR)</td><td>מספר צעדים כפול אורך צעד</td><td>מגנטומטר ו-gyro</td><td>2 עד 5% מהמרחק, וגרוע יותר ליד פלדה</td></tr>
<tr><td>IMU בלבד (אינטגרציה כפולה של התאוצה)</td><td>תאוצה</td><td>gyro</td><td>גדלה עם ריבוע הזמן: מטרים בתוך עשרות שניות עם חיישני MEMS</td></tr></table>
<p>הסיבה שרכבים משתמשים בגלגלים: אינטגרציה כפולה של תאוצה הופכת הטיה זעירה לשגיאה ענקית. הטיה של 0.01 מטר לשנייה בריבוע במד התאוצה (בערך 1 mg) נותנת <code>½ · b · t²</code>, כלומר 18 מטר אחרי 60 שניות ו-450 מטר אחרי 5 דקות. את מהירות הגלגלים מודדים ישירות, ולכן רק הכיוון נסחף.</p>`),
      sec("The Kalman filter in one picture", "Kalman filter בתמונה אחת",
        `<p>The filter keeps a <strong>state</strong> (position, velocity, heading, sensor biases) and a <strong>covariance</strong> P (how unsure it is about each). It loops two steps:</p>
<pre>predict:  x = f(x, motion)          P = F·P·Fᵀ + Q      # move, and become less sure
update:   K = P·Hᵀ·(H·P·Hᵀ + R)⁻¹                      # how much to trust this fix
          x = x + K·(z − H·x)        P = (I − K·H)·P    # correct, and become more sure</pre>
<ul><li><strong>Q</strong>: how noisy the motion model is (a cheap gyro = big Q).</li>
<li><strong>R</strong>: how noisy the measurement is (GPS σ², from its accuracy or HDOP).</li>
<li><strong>K</strong>, the Kalman gain: between 0 (ignore the fix) and 1 (jump to it). Long in a tunnel, P has grown, so the first fix after it gets a big K: that's the \"snap\" at the tunnel exit.</li></ul>
<p>Motion is non-linear (turning), so real systems use the <strong>Extended</strong> (EKF) or <strong>Unscented</strong> (UKF) Kalman filter, and also estimate the sensor biases as part of the state, so the filter learns your gyro's offset while GPS is good and uses it when GPS is gone.</p>`,
        `<p>ה-filter מחזיק <strong>state</strong> (מיקום, מהירות, כיוון וההטיות של החיישנים) ו-<strong>covariance</strong> P (כמה הוא לא בטוח בכל אחד מהם). הוא חוזר על שני צעדים:</p>
<pre>predict:  x = f(x, motion)          P = F·P·Fᵀ + Q      # move, and become less sure
update:   K = P·Hᵀ·(H·P·Hᵀ + R)⁻¹                      # how much to trust this fix
          x = x + K·(z − H·x)        P = (I − K·H)·P    # correct, and become more sure</pre>
<ul><li><strong>Q</strong>: כמה רועש מודל התנועה (gyro זול אומר Q גדול).</li>
<li><strong>R</strong>: כמה רועשת המדידה (σ² של ה-GPS, לפי ה-accuracy או ה-HDOP).</li>
<li><strong>K</strong>, ה-Kalman gain: בין 0 (להתעלם מהמיקום) ל-1 (לקפוץ אליו). אחרי זמן ארוך במנהרה, P גדל, ולכן המיקום הראשון אחריה מקבל K גדול: זו ה\"קפיצה\" ביציאה מהמנהרה.</li></ul>
<p>התנועה לא ליניארית (פניות), ולכן מערכות אמיתיות משתמשות ב-<strong>Extended</strong> Kalman filter (EKF) או ב-<strong>Unscented</strong> (UKF), ומעריכות גם את ההטיות של החיישנים כחלק מה-state. כך ה-filter לומד את ההטיה של ה-gyro שלך כשה-GPS טוב, ומשתמש בה כשה-GPS נעלם.</p>`),
      sec("Gating: when not to believe GPS", "Gating: מתי לא להאמין ל-GPS",
        `<p>The filter also gives you a lie detector. Before using a fix, compute the <strong>innovation</strong> (fix − prediction) and its expected spread <code>S = H·P·Hᵀ + R</code>. The normalized distance <code>d² = yᵀ·S⁻¹·y</code> follows a chi-square distribution:</p>
<ul><li>For a 2D fix, d² above about 9.2 happens only 1% of the time by chance. Reject it.</li>
<li>This catches multipath jumps, wrong Wi-Fi fixes, and the first fixes of a spoofing attack (a position that teleports 5 km).</li>
<li>Don't reject forever: after several rejections in a row, the filter itself may be wrong. Inflate P and re-accept.</li></ul>
<p>Turn on \"City multipath jumps\" in the playground with and without gating to see the difference.</p>`,
        `<p>ה-filter נותן לך גם גלאי שקרים. לפני שמשתמשים במיקום, מחשבים את ה-<strong>innovation</strong> (המיקום פחות התחזית) ואת הפיזור הצפוי שלו, <code>S = H·P·Hᵀ + R</code>. המרחק המנורמל <code>d² = yᵀ·S⁻¹·y</code> מתפלג chi-square:</p>
<ul><li>במיקום דו-ממדי, d² מעל בערך 9.2 קורה במקרה רק ב-1% מהפעמים. דוחים אותו.</li>
<li>זה תופס קפיצות של multipath, מיקומי Wi-Fi שגויים, ואת המיקומים הראשונים של מתקפת spoofing (מיקום שמשתגר 5 קילומטר).</li>
<li>לא דוחים לנצח: אחרי כמה דחיות ברצף, אולי ה-filter עצמו טועה. מגדילים את P ומקבלים שוב.</li></ul>
<p>תפעיל \"קפיצות multipath בעיר\" ב-playground, עם gating ובלי, ותראה את ההבדל.</p>`),
      sec("Where you meet this in practice", "איפה פוגשים את זה בפועל",
        `<ul><li><strong>Car head units and phones in cars</strong>: \"untethered\" dead reckoning chips (GNSS + IMU in one module) keep the arrow moving through tunnels like the ones under Tel Aviv or Haifa's Carmel Tunnels.</li>
<li><strong>Phones</strong>: the fused location provider blends GNSS, Wi-Fi and sensors, which is why the blue dot keeps moving when you walk into a mall for a few seconds.</li>
<li><strong>Drones and robots</strong>: PX4 and ArduPilot run an EKF with IMU, GNSS, barometer, magnetometer and optical flow; ROS has <code>robot_localization</code>.</li>
<li><strong>Aircraft and ships</strong>: high-grade inertial systems (ring laser or fiber gyros) drift under about 1.8 km per hour of flight. They are the backup when GNSS is jammed.</li></ul>
<blockquote>💡 For a backend engineer the same idea is everywhere: smooth a noisy metric with an estimate of the trend, and treat a point far outside the expected band as suspect, not as truth.</blockquote>`,
        `<ul><li><strong>מערכות מולטימדיה ברכב וטלפונים ברכב</strong>: שבבי dead reckoning \"עצמאיים\" (GNSS ו-IMU במודול אחד) ממשיכים להזיז את החץ בתוך מנהרות, כמו אלה שמתחת לתל אביב או מנהרות הכרמל בחיפה.</li>
<li><strong>טלפונים</strong>: ה-fused location provider משלב GNSS, Wi-Fi וחיישנים, ולכן הנקודה הכחולה ממשיכה לזוז כשאתה נכנס לקניון לכמה שניות.</li>
<li><strong>רחפנים ורובוטים</strong>: PX4 ו-ArduPilot מריצים EKF עם IMU, GNSS, ברומטר, מגנטומטר ו-optical flow; ב-ROS יש את <code>robot_localization</code>.</li>
<li><strong>מטוסים וספינות</strong>: מערכות אינרציאליות ברמה גבוהה (ring laser או fiber gyros) נסחפות בפחות מ-1.8 קילומטר בערך לכל שעת טיסה. הן הגיבוי כש-GNSS משובש.</li></ul>
<blockquote>💡 למהנדס backend אותו רעיון נמצא בכל מקום: מחליקים מדד רועש בעזרת הערכה של המגמה, ומתייחסים לנקודה שרחוקה מאוד מהטווח הצפוי כחשודה, לא כאמת.</blockquote>`)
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
    analogy: t("Measuring a hallway with a tape that has only meter marks (code) versus counting floor tiles (carrier phase): tiles are far more precise, but only if you know how many whole tiles you skipped at the start. RTK is a friend at the other end of the hallway who already counted them and calls you with the number.",
      "למדוד מסדרון עם סרט מידה שיש עליו רק סימני מטרים (קוד) לעומת לספור מרצפות (carrier phase): המרצפות מדויקות בהרבה, אבל רק אם אתה יודע כמה מרצפות שלמות דילגת עליהן בהתחלה. RTK הוא חבר בקצה השני של המסדרון שכבר ספר אותן ומתקשר להגיד לך את המספר."),
    sections: [
      sec("Code vs carrier phase", "קוד מול carrier phase",
        `<p>The C/A code has chips about 293 m long; a good receiver aligns to about 1% of a chip: a few decimeters of noise at best. The <strong>carrier</strong> under it has a wavelength of only <strong>19.0 cm</strong> on L1 (24.4 cm on L2, 25.5 cm on L5), and the receiver can track its phase to a millimeter or two.</p>
<p>The catch: the receiver measures the <em>fraction</em> of a wavelength precisely, but not how many <em>whole</em> wavelengths lie between it and the satellite. That unknown integer is the <strong>ambiguity N</strong>:</p>
<pre>phase_range = distance + clock terms + atmosphere − λ·N + noise(mm)</pre>
<p>Solve N correctly (\"fixed\" solution) and you get centimeters. Get it wrong and you are confidently off by 19 cm multiples. Lose lock for a moment (a bridge, a tree) and you have a <strong>cycle slip</strong>: N must be solved again.</p>`,
        `<p>לקוד ה-C/A יש ביטים באורך של בערך 293 מטר; מקלט טוב מתיישר בדיוק של בערך 1% מביט: במקרה הטוב כמה דצימטרים של רעש. ל<strong>גל הנושא</strong> שמתחתיו יש אורך גל של <strong>19.0 ס"מ</strong> בלבד ב-L1 (24.4 ס"מ ב-L2 ו-25.5 ס"מ ב-L5), והמקלט יכול לעקוב אחרי הפאזה שלו בדיוק של מילימטר או שניים.</p>
<p>הבעיה: המקלט מודד בדיוק את ה<em>שבר</em> של אורך הגל, אבל לא כמה אורכי גל <em>שלמים</em> יש בינו לבין הלוויין. המספר השלם הלא ידוע הזה הוא ה-<strong>ambiguity N</strong>:</p>
<pre>phase_range = distance + clock terms + atmosphere − λ·N + noise(mm)</pre>
<p>אם פותרים את N נכון (פתרון \"fixed\") מקבלים סנטימטרים. אם טועים, הטעות היא בכפולות של 19 ס"מ, והמקלט בטוח בעצמו. אם מאבדים את הנעילה לרגע (גשר, עץ), יש <strong>cycle slip</strong>: צריך לפתור את N מחדש.</p>`),
      sec("RTK: a base station next door", "RTK: תחנת בסיס בשכונה",
        `<p><strong>Real-Time Kinematic</strong> uses a <strong>base station</strong> at a precisely known point. Base and rover (your receiver) see the same satellites through almost the same atmosphere, so differencing their measurements cancels satellite clock, orbit and most atmospheric error. What's left is small enough to resolve N in seconds.</p>
<ul><li>Accuracy: about <strong>1 cm + 1 ppm</strong> of the baseline horizontally (so 2 cm at 10 km), roughly double vertically.</li>
<li>Range: best within 10 to 20 km; beyond about 40 km the atmosphere differs too much. Networks of reference stations (CORS) build a <strong>virtual reference station</strong> near you.</li>
<li>Delivery: corrections in the <strong>RTCM 3</strong> binary format, streamed over HTTP by an <strong>NTRIP</strong> caster (traditionally port 2101). A rover needs about 1 kB/s of mobile data.</li>
<li>Status to watch: <code>fix type</code> = 4 (RTK fixed, cm) vs 5 (RTK float, decimeters) vs 1 (standalone).</li></ul>
<p>Users: surveying, construction machine control, precision agriculture (auto-steer tractors), drone mapping, and more and more lane-level car navigation.</p>`,
        `<p><strong>Real-Time Kinematic</strong> משתמש ב<strong>תחנת בסיס</strong> שנמצאת בנקודה ידועה בדיוק. הבסיס וה-rover (המקלט שלך) רואים את אותם לוויינים דרך כמעט אותה אטמוספרה, ולכן חיסור בין המדידות שלהם מבטל את שגיאות השעון והמסלול של הלוויינים ואת רוב השגיאה של האטמוספרה. מה שנשאר קטן מספיק כדי לפתור את N תוך שניות.</p>
<ul><li>דיוק: בערך <strong>1 ס"מ ועוד 1 ppm</strong> מאורך ה-baseline אופקית (כלומר 2 ס"מ ב-10 קילומטר), ובערך פי 2 אנכית.</li>
<li>טווח: הכי טוב בטווח של 10 עד 20 קילומטר; מעבר ל-40 קילומטר בערך האטמוספרה כבר שונה מדי. רשתות של תחנות ייחוס (CORS) בונות <strong>תחנת ייחוס וירטואלית</strong> לידך.</li>
<li>העברה: תיקונים בפורמט הבינארי <strong>RTCM 3</strong>, שמוזרמים ב-HTTP מ-caster של <strong>NTRIP</strong> (בדרך כלל ב-port 2101). rover צריך בערך 1 kB לשנייה של data סלולרי.</li>
<li>הסטטוס שצריך לעקוב אחריו: <code>fix type</code> = 4 (RTK fixed, סנטימטרים), לעומת 5 (RTK float, דצימטרים) ו-1 (עצמאי).</li></ul>
<p>מי משתמש: מדידות, שליטה בכלים הנדסיים באתרי בנייה, חקלאות מדויקת (טרקטורים עם היגוי אוטומטי), מיפוי ברחפנים, ויותר ויותר ניווט ברמת נתיב ברכבים.</p>`),
      sec("PPP and SBAS: corrections from the sky", "PPP ו-SBAS: תיקונים מהשמיים",
        `<p><strong>Precise Point Positioning</strong> needs no base. It uses precise orbit and clock products (from IGS, or a commercial or government service) and dual-frequency carrier phase, and models everything else.</p>
<ul><li>Accuracy: a few centimeters to a decimeter, anywhere on Earth.</li>
<li>Catch: <strong>convergence</strong>. Without a nearby base, ambiguities resolve slowly: classically 20 to 30 minutes; PPP-RTK with regional atmospheric corrections gets it to about a minute.</li>
<li>Galileo's free <strong>High Accuracy Service (HAS)</strong> broadcasts PPP corrections on the E6 signal and over the internet, targeting about 20 cm.</li></ul>
<p><strong>SBAS</strong> (WAAS in North America, EGNOS in Europe, and others) is the older, coarser cousin: geostationary satellites broadcast corrections and integrity warnings on L1, giving about 1 to 2 m with a guarantee. Aviation uses it to fly approaches; it isn't for centimeters.</p>
<table><tr><th>Method</th><th>Accuracy</th><th>Needs</th><th>Time to accuracy</th></tr>
<tr><td>Standalone</td><td>2 to 5 m</td><td>Nothing</td><td>Seconds</td></tr>
<tr><td>SBAS</td><td>1 to 2 m</td><td>SBAS coverage</td><td>Seconds</td></tr>
<tr><td>PPP</td><td>3 to 10 cm</td><td>Correction stream, dual-frequency</td><td>Minutes to 30 min</td></tr>
<tr><td>RTK</td><td>1 to 2 cm</td><td>Base within ~20 km + data link</td><td>Seconds</td></tr></table>`,
        `<p><strong>Precise Point Positioning</strong> לא צריך תחנת בסיס. הוא משתמש במוצרי מסלול ושעון מדויקים (מ-IGS, או משירות מסחרי או ממשלתי) וב-carrier phase בשני תדרים, וממדל את כל השאר.</p>
<ul><li>דיוק: בין כמה סנטימטרים לדצימטר, בכל מקום על כדור הארץ.</li>
<li>הבעיה: <strong>התכנסות</strong>. בלי בסיס קרוב, ה-ambiguities נפתרות לאט: בשיטה הקלאסית 20 עד 30 דקות; PPP-RTK עם תיקוני אטמוספרה אזוריים מוריד את זה לדקה בערך.</li>
<li>שירות ה-<strong>High Accuracy Service (HAS)</strong> החינמי של Galileo משדר תיקוני PPP באות E6 וגם דרך האינטרנט, עם יעד של בערך 20 ס"מ.</li></ul>
<p><strong>SBAS</strong> (WAAS בצפון אמריקה, EGNOS באירופה, ועוד) הוא בן הדוד הוותיק והגס יותר: לוויינים גיאוסטציונריים משדרים ב-L1 תיקונים ואזהרות אמינות, ונותנים בערך 1 עד 2 מטר עם התחייבות. התעופה משתמשת בו לגישות נחיתה; הוא לא מיועד לסנטימטרים.</p>
<table><tr><th>שיטה</th><th>דיוק</th><th>מה צריך</th><th>זמן עד דיוק</th></tr>
<tr><td>עצמאי</td><td>2 עד 5 מטר</td><td>כלום</td><td>שניות</td></tr>
<tr><td>SBAS</td><td>1 עד 2 מטר</td><td>כיסוי של SBAS</td><td>שניות</td></tr>
<tr><td>PPP</td><td>3 עד 10 ס"מ</td><td>stream של תיקונים, שני תדרים</td><td>מדקות ועד 30 דקות</td></tr>
<tr><td>RTK</td><td>1 עד 2 ס"מ</td><td>בסיס בטווח של כ-20 ק"מ וקישור data</td><td>שניות</td></tr></table>`),
      sec("Running corrections as a service", "להפעיל תיקונים כשירות",
        `<p>If you run a fleet of RTK rovers (drones, robots, machines), the corrections are now part of your production path:</p>
<ul><li><strong>The caster is a dependency</strong>: if NTRIP is down, rovers fall from fixed (cm) to float or standalone (m) within seconds to a minute. Monitor caster uptime, the age of corrections (alert above about 5 s) and the fraction of rovers in fixed mode.</li>
<li><strong>Two sources</strong>: a second caster or base, or PPP as a fallback, with the robot slowing down when accuracy degrades.</li>
<li><strong>Datum consistency</strong>: the base's coordinates define your whole map. A base surveyed in a different frame or epoch shifts every rover by the same few centimeters to decimeters, and nothing alarms.</li>
<li><strong>Integrity, not just accuracy</strong>: a wrong fixed ambiguity is worse than a float. Safety-critical systems check protection levels and cross-check with an IMU.</li></ul>`,
        `<p>אם אתה מפעיל צי של rovers עם RTK (רחפנים, רובוטים, כלים הנדסיים), התיקונים הם עכשיו חלק מהנתיב של הפרודקשן שלך:</p>
<ul><li><strong>ה-caster הוא dependency</strong>: אם ה-NTRIP נופל, ה-rovers יורדים מ-fixed (סנטימטרים) ל-float או לעצמאי (מטרים) תוך שניות עד דקה. תנטר את הזמינות של ה-caster, את הגיל של התיקונים (התראה מעל בערך 5 שניות) ואת אחוז ה-rovers במצב fixed.</li>
<li><strong>שני מקורות</strong>: caster או בסיס שני, או PPP כגיבוי, עם רובוט שמאט כשהדיוק יורד.</li>
<li><strong>עקביות ב-datum</strong>: הקואורדינטות של הבסיס מגדירות את כל המפה שלך. בסיס שנמדד במסגרת ייחוס או ב-epoch אחרים מזיז כל rover באותם כמה סנטימטרים עד דצימטרים, ושום דבר לא מתריע.</li>
<li><strong>אמינות, לא רק דיוק</strong>: ambiguity שנקבעה בטעות גרועה יותר מ-float. מערכות שבהן בטיחות קריטית בודקות protection levels ומצליבות עם IMU.</li></ul>`)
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
    analogy: t("Jamming is someone blasting a siren while you try to hear a whisper: you know something's wrong. Spoofing is someone whispering a different message in exactly the same voice, slightly louder: you don't know anything is wrong unless you compare it with what your eyes and your watch tell you.",
      "Jamming זה מישהו שמפעיל צופר כשאתה מנסה לשמוע לחישה: אתה יודע שמשהו לא בסדר. Spoofing זה מישהו שלוחש מסר אחר בדיוק באותו קול, רק קצת יותר חזק: אתה לא יודע שמשהו לא בסדר, אלא אם תשווה למה שהעיניים והשעון שלך אומרים."),
    sections: [
      sec("Jamming: drowning the whisper", "Jamming: להטביע את הלחישה",
        `<p>The signal arrives at about -130 dBm. A jammer only needs to raise the noise in the GNSS band enough that receivers can't correlate:</p>
<ul><li>A cheap 12 V \"privacy\" jammer in a truck (illegal almost everywhere) can knock out receivers within hundreds of meters, including at airports and cell towers it drives past.</li>
<li>Military and state jammers reach tens to hundreds of kilometers.</li>
<li>Symptoms: C/N0 (signal-to-noise) drops on <em>all</em> satellites together, the receiver's AGC (automatic gain control) changes, satellites drop out, the fix is lost. Annoying, but at least it's obvious.</li></ul>`,
        `<p>האות מגיע בעוצמה של בערך -130 dBm. jammer צריך רק להעלות את הרעש בתחום התדרים של GNSS מספיק כדי שהמקלטים לא יצליחו למצוא קורלציה:</p>
<ul><li>jammer זול של \"פרטיות\" שמחובר ל-12V במשאית (לא חוקי כמעט בכל מקום) יכול להשבית מקלטים בטווח של מאות מטרים, כולל בשדות תעופה ובאנטנות סלולריות שהוא חולף לידן.</li>
<li>jammers צבאיים ומדינתיים מגיעים לעשרות עד מאות קילומטרים.</li>
<li>סימפטומים: ה-C/N0 (יחס אות לרעש) יורד ב<em>כל</em> הלוויינים יחד, ה-AGC (בקרת ההגבר האוטומטית) של המקלט משתנה, לוויינים נעלמים, והמיקום אובד. מעצבן, אבל לפחות ברור.</li></ul>`),
      sec("Spoofing: a confident lie", "Spoofing: שקר בטוח בעצמו",
        `<p>Civil GPS signals have a published structure and no signature. A spoofer generates signals for every satellite, consistent with a fake position and time, and transmits them a bit stronger than the real ones. Receivers lock onto the stronger signal and report the fake position, often with excellent accuracy numbers.</p>
<ul><li><strong>Since late 2023, the eastern Mediterranean</strong> has seen wide-area interference: drivers in Israel see their navigator place them at Beirut airport, aircraft report spoofed positions and time, and aviation authorities (EASA, FAA) published safety bulletins on it.</li>
<li>Spoofing hits <strong>time</strong> as well as position: a spoofed time can jump hours, or years, which breaks TLS certificates, logs and anything that syncs its clock from GNSS.</li>
<li>Side effects that surprise engineers: wrong timezone, delivery apps flagging couriers as abroad, fitness apps recording 200 km/h runs, car systems refusing updates, phones reverting to cell-based location.</li></ul>`,
        `<p>לאותות GPS האזרחיים יש מבנה מפורסם ואין חתימה. spoofer מייצר אותות לכל הלוויינים, עקביים עם מיקום וזמן מזויפים, ומשדר אותם קצת יותר חזק מהאמיתיים. המקלטים ננעלים על האות החזק ומדווחים את המיקום המזויף, הרבה פעמים עם מספרי דיוק מצוינים.</p>
<ul><li><strong>מאז סוף 2023, במזרח הים התיכון</strong> יש הפרעות בשטח רחב: נהגים בישראל רואים שהניווט ממקם אותם בשדה התעופה של ביירות, מטוסים מדווחים מיקום וזמן מזויפים, ורשויות התעופה (EASA ו-FAA) פרסמו על זה הודעות בטיחות.</li>
<li>Spoofing פוגע גם ב<strong>זמן</strong>, לא רק במיקום: זמן מזויף יכול לקפוץ בשעות, או בשנים, וזה שובר תעודות TLS, לוגים, וכל דבר שמסנכרן את השעון שלו מ-GNSS.</li>
<li>תופעות לוואי שמפתיעות מהנדסים: אזור זמן שגוי, אפליקציות משלוחים שמסמנות שליחים כאילו הם בחו"ל, אפליקציות כושר שרושמות ריצות של 200 קמ"ש, מערכות ברכב שמסרבות לעדכונים, וטלפונים שחוזרים למיקום לפי אנטנות סלולריות.</li></ul>`),
      sec("Detection: how to notice", "זיהוי: איך שמים לב",
        `<p>No single check is enough; combine several:</p>
<table><tr><th>Check</th><th>Catches</th></tr>
<tr><td>C/N0 and AGC: all satellites suddenly equally strong, or the noise floor jumps</td><td>Jamming, crude spoofing</td></tr>
<tr><td>Position or time jump, impossible speed</td><td>Spoofing takeover (\"teleport\")</td></tr>
<tr><td>Disagreement with other sources: Wi-Fi/cell location, IMU/dead reckoning, the network's NTP time</td><td>Spoofing, even smooth spoofing</td></tr>
<tr><td>Constellation consistency: GPS says one place, Galileo another; RAIM residuals</td><td>Partial spoofing</td></tr>
<tr><td>Signal authentication: Galileo <strong>OSNMA</strong> signs the navigation message</td><td>Forged navigation data</td></tr>
<tr><td>Antenna direction: real satellites come from all over the sky, a spoofer from one direction (multi-element antennas)</td><td>Spoofing</td></tr></table>
<p>Galileo OSNMA reached initial service in 2025 and is free; receivers that support it can tell an authentic Galileo message from a forged one. It doesn't stop a replayed (\"meaconing\") signal by itself, so timing checks still matter.</p>`,
        `<p>אין בדיקה אחת שמספיקה; משלבים כמה:</p>
<table><tr><th>בדיקה</th><th>מה היא תופסת</th></tr>
<tr><td>C/N0 ו-AGC: כל הלוויינים פתאום חזקים באותה מידה, או שרצפת הרעש קופצת</td><td>Jamming ו-spoofing גס</td></tr>
<tr><td>קפיצה במיקום או בזמן, מהירות בלתי אפשרית</td><td>השתלטות של spoofing (\"שיגור\")</td></tr>
<tr><td>אי-התאמה למקורות אחרים: מיקום לפי Wi-Fi או אנטנות, IMU או dead reckoning, זמן NTP מהרשת</td><td>Spoofing, גם spoofing חלק</td></tr>
<tr><td>עקביות בין מערכות: GPS אומר מקום אחד ו-Galileo מקום אחר; residuals של RAIM</td><td>Spoofing חלקי</td></tr>
<tr><td>אימות אות: <strong>OSNMA</strong> של Galileo חותם על הודעת הניווט</td><td>נתוני ניווט מזויפים</td></tr>
<tr><td>כיוון האנטנה: לוויינים אמיתיים מגיעים מכל השמיים, spoofer מכיוון אחד (אנטנות עם כמה אלמנטים)</td><td>Spoofing</td></tr></table>
<p>OSNMA של Galileo הגיע לשירות ראשוני ב-2025, והוא חינמי; מקלטים שתומכים בו יודעים להבדיל בין הודעת Galileo אמיתית למזויפת. הוא לבד לא עוצר אות שמשודר מחדש (meaconing), ולכן בדיקות זמן עדיין חשובות.</p>`),
      sec("Designing systems that survive it", "לתכנן מערכות ששורדות את זה",
        `<p>Assume GNSS will lie sometimes, and decide what each component does then:</p>
<ul><li><strong>Apps and backends</strong>: plausibility filters on ingest (max speed, max jump, country or geofence sanity), fallback to network location, and a \"GNSS degraded\" flag instead of silently storing a fix in another country. Never let a single fix trigger money or safety actions (billing, fraud flags, auto-dispatch).</li>
<li><strong>Time</strong>: a GNSS-disciplined clock must have holdover and must reject time jumps; compare against independent NTP/PTP sources (next lesson).</li>
<li><strong>Vehicles and drones</strong>: IMU fusion with gating, multi-constellation and multi-frequency receivers, OSNMA, CRPA antennas for high-value platforms, and a defined behavior (hold, land, return) on detected spoofing.</li>
<li><strong>Observability</strong>: aggregate GNSS health across your fleet by region. One device jumping is a bug; a thousand jumping in the north at once is interference, and it should page someone with that context.</li></ul>`,
        `<p>תניח ש-GNSS ישקר לפעמים, ותחליט מה כל רכיב עושה אז:</p>
<ul><li><strong>אפליקציות ו-backends</strong>: מסנני סבירות בקליטה (מהירות מקסימלית, קפיצה מקסימלית, בדיקת שפיות של מדינה או geofence), נפילה למיקום לפי הרשת, ודגל של \"GNSS פגוע\" במקום לשמור בשקט מיקום במדינה אחרת. אף פעם אל תיתן למיקום בודד להפעיל פעולות של כסף או בטיחות (חיוב, סימון הונאה, שיבוץ אוטומטי).</li>
<li><strong>זמן</strong>: שעון שמסונכרן מ-GNSS חייב holdover וחייב לדחות קפיצות זמן; תשווה מול מקורות NTP/PTP בלתי תלויים (בשיעור הבא).</li>
<li><strong>רכבים ורחפנים</strong>: שילוב IMU עם gating, מקלטים עם כמה מערכות לוויינים וכמה תדרים, OSNMA, אנטנות CRPA לפלטפורמות יקרות, והתנהגות מוגדרת (לעצור, לנחות, לחזור) כשמזהים spoofing.</li>
<li><strong>Observability</strong>: תאגד את בריאות ה-GNSS של כל הצי שלך לפי אזור. מכשיר אחד שקופץ הוא באג; אלף מכשירים שקופצים בצפון באותו רגע הם הפרעה, וזה צריך להעיר מישהו עם ההקשר הזה.</li></ul>`)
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
    analogy: t("A town that sets every clock by the church bell. The bell ringer (GPS receiver) listens to the cathedral far away (the satellites). If the ringer goes deaf for a while, he keeps ringing by his own pocket watch (holdover), and how good that watch is decides how wrong the town is by the time he hears again.",
      "עיירה שמכוונת את כל השעונים לפי פעמון הכנסייה. מצלצל הפעמון (מקלט ה-GPS) מקשיב לקתדרלה רחוקה (הלוויינים). אם המצלצל מתחרש לזמן מה, הוא ממשיך לצלצל לפי שעון הכיס שלו (holdover), והאיכות של השעון הזה קובעת כמה העיירה תטעה עד שהוא ישמע שוב."),
    sections: [
      sec("Why infrastructure needs nanoseconds", "למה תשתיות צריכות ננו-שניות",
        `<table><tr><th>User</th><th>Needs</th><th>Why</th></tr>
<tr><td>4G/5G base stations (TDD)</td><td>±1.5 µs between neighbors</td><td>They transmit and receive in shared time slots; drift means interference</td></tr>
<tr><td>Financial trading (EU MiFID II)</td><td>100 µs to UTC for high-frequency trading</td><td>Regulators reconstruct the order of trades</td></tr>
<tr><td>Power grid phasor units</td><td>about 1 µs</td><td>Comparing the phase of the grid across hundreds of km</td></tr>
<tr><td>Distributed databases</td><td>Bounded clock error</td><td>Google Spanner's TrueTime waits out the uncertainty (a few ms) to order commits; smaller error = faster commits</td></tr>
<tr><td>Logs and traces</td><td>A millisecond or better</td><td>Ordering events across machines</td></tr></table>
<p>GNSS is the cheapest way to get UTC to within 50 ns anywhere with a view of the sky. The other options (atomic clocks of your own, or fiber from a national lab) cost much more.</p>`,
        `<table><tr><th>מי</th><th>מה צריך</th><th>למה</th></tr>
<tr><td>אנטנות 4G/5G (TDD)</td><td>±1.5 µs בין שכנות</td><td>הן משדרות וקולטות בחלונות זמן משותפים; סחיפה פירושה הפרעות</td></tr>
<tr><td>מסחר פיננסי (MiFID II באירופה)</td><td>100 µs מ-UTC במסחר בתדירות גבוהה</td><td>הרגולטורים משחזרים את סדר העסקאות</td></tr>
<tr><td>יחידות phasor ברשת החשמל</td><td>בערך 1 µs</td><td>השוואה של הפאזה ברשת על פני מאות קילומטרים</td></tr>
<tr><td>databases מבוזרים</td><td>שגיאת שעון חסומה</td><td>ה-TrueTime של Google Spanner מחכה שאי-הוודאות (כמה ms) תעבור כדי לסדר commits; שגיאה קטנה יותר = commits מהירים יותר</td></tr>
<tr><td>לוגים ו-traces</td><td>מילי-שנייה או טוב יותר</td><td>סידור אירועים בין מכונות</td></tr></table>
<p>GNSS היא הדרך הזולה ביותר לקבל UTC בדיוק של 50 ns בכל מקום שרואה את השמיים. האפשרויות האחרות (שעונים אטומיים משלך, או סיב אופטי ממעבדה לאומית) עולות הרבה יותר.</p>`),
      sec("From antenna to server", "מהאנטנה לשרת",
        `<ol><li><strong>Antenna</strong> on the roof with a clear sky view, a long cable down (with an amplifier and lightning protection).</li>
<li><strong>GNSS timing receiver</strong>: a stationary receiver that knows its exact position, so it uses every satellite to solve only for time. It outputs a <strong>1 PPS</strong> pulse (one pulse per second, edge aligned to UTC within about 20 to 50 ns) and the time of day.</li>
<li><strong>Grandmaster clock</strong>: disciplines a local oscillator (OCXO or rubidium) to the PPS and serves time on the network.</li>
<li><strong>Distribution</strong>: <strong>PTP</strong> (IEEE 1588) with hardware timestamping on NICs and switches gets sub-microsecond accuracy; <strong>NTP</strong> over ordinary networks gets roughly 0.1 to 10 ms.</li>
<li><strong>Servers</strong>: <code>ptp4l</code> syncs the NIC's hardware clock, <code>phc2sys</code> or chrony syncs the system clock from it.</li></ol>
<pre>GNSS ─▶ timing receiver ─1PPS + ToD─▶ grandmaster (OCXO/Rb) ─PTP─▶ boundary clock (switch) ─PTP─▶ NIC PHC ─phc2sys─▶ system clock</pre>
<p>Cloud providers run this for you: AWS's Time Sync Service (<code>169.254.169.123</code>, plus a PTP hardware clock on many Nitro instances), Google's and Azure's host-provided time. On-premises, it's your problem.</p>`,
        `<ol><li><strong>אנטנה</strong> על הגג עם קו ראייה פתוח לשמיים, וכבל ארוך למטה (עם מגבר והגנת ברקים).</li>
<li><strong>מקלט GNSS לתזמון</strong>: מקלט נייח שיודע את המיקום המדויק שלו, ולכן משתמש בכל הלוויינים כדי לפתור רק את הזמן. הוא מוציא פולס <strong>1 PPS</strong> (פולס אחד בשנייה, שהקצה שלו מיושר ל-UTC בדיוק של בערך 20 עד 50 ns) ואת השעה.</li>
<li><strong>Grandmaster clock</strong>: מכוונן מתנד מקומי (OCXO או רובידיום) לפי ה-PPS ומגיש זמן ברשת.</li>
<li><strong>הפצה</strong>: <strong>PTP</strong> (IEEE 1588) עם hardware timestamping בכרטיסי רשת ובמתגים מגיע לדיוק של פחות ממיקרו-שנייה; <strong>NTP</strong> על רשתות רגילות מגיע לדיוק של בערך 0.1 עד 10 ms.</li>
<li><strong>שרתים</strong>: <code>ptp4l</code> מסנכרן את השעון בחומרה של כרטיס הרשת, ו-<code>phc2sys</code> או chrony מסנכרנים ממנו את שעון המערכת.</li></ol>
<pre>GNSS ─▶ timing receiver ─1PPS + ToD─▶ grandmaster (OCXO/Rb) ─PTP─▶ boundary clock (switch) ─PTP─▶ NIC PHC ─phc2sys─▶ system clock</pre>
<p>ספקי הענן מפעילים את זה בשבילך: ה-Time Sync Service של AWS (<code>169.254.169.123</code>, ועוד שעון חומרה של PTP בהרבה מכונות Nitro), והזמן שמגיע מה-host אצל Google ו-Azure. ב-on-premises, זו הבעיה שלך.</p>`),
      sec("Holdover: when the antenna goes quiet", "Holdover: כשהאנטנה משתתקת",
        `<p>Antennas fail: a cable gets cut by roofers, a jammer drives by, spoofing is detected and the receiver is ignored. The grandmaster then free-runs on its oscillator, in <strong>holdover</strong>. Time error grows with the oscillator's frequency offset:</p>
<pre>error (µs) ≈ offset (ppb) × elapsed time (s) / 1000      # 1 ppb for 1 hour = 3.6 µs</pre>
<table><tr><th>Oscillator</th><th>Typical offset in holdover</th><th>Error after 24 h</th></tr>
<tr><td>TCXO (cheap)</td><td>tens to hundreds of ppb</td><td>milliseconds</td></tr>
<tr><td>OCXO</td><td>about 1 ppb, plus aging</td><td>tens of µs to ~100 µs</td></tr>
<tr><td>Rubidium</td><td>about 0.01 to 0.05 ppb</td><td>about 1 to 4 µs</td></tr></table>
<p>Design: choose the oscillator by how long you must stay within spec without GNSS (base stations often need 1.5 µs for 24 h, which means rubidium), have two grandmasters with independent antennas, alert on loss of GNSS lock and on time offset between sources, not just on \"service up\".</p>`,
        `<p>אנטנות נופלות: אנשי גגות חותכים כבל, jammer חולף בכביש, מזהים spoofing ומתעלמים מהמקלט. אז ה-grandmaster ממשיך לרוץ לבד על המתנד שלו, במצב <strong>holdover</strong>. שגיאת הזמן גדלה לפי סטיית התדר של המתנד:</p>
<pre>error (µs) ≈ offset (ppb) × elapsed time (s) / 1000      # 1 ppb for 1 hour = 3.6 µs</pre>
<table><tr><th>מתנד</th><th>סטייה טיפוסית ב-holdover</th><th>שגיאה אחרי 24 שעות</th></tr>
<tr><td>TCXO (זול)</td><td>עשרות עד מאות ppb</td><td>מילי-שניות</td></tr>
<tr><td>OCXO</td><td>בערך 1 ppb, ועוד הזדקנות</td><td>עשרות µs עד כ-100 µs</td></tr>
<tr><td>רובידיום</td><td>בערך 0.01 עד 0.05 ppb</td><td>בערך 1 עד 4 µs</td></tr></table>
<p>תכנון: בוחרים מתנד לפי כמה זמן צריך להישאר בתוך הדרישה בלי GNSS (אנטנות סלולריות צריכות הרבה פעמים 1.5 µs למשך 24 שעות, כלומר רובידיום), מחזיקים שני grandmasters עם אנטנות בלתי תלויות, ומתריעים על אובדן נעילה ל-GNSS ועל הפרש זמן בין מקורות, לא רק על \"השירות למעלה\".</p>`),
      sec("GPS time, UTC, leap seconds and rollovers", "זמן GPS, UTC, שניות מעוברות וגלגולים",
        `<ul><li><strong>GPS time</strong> started at 00:00 UTC on 6 January 1980 and never adds leap seconds. UTC has added 18 since, so today <code>GPS = UTC + 18 s</code>. The satellites broadcast that offset; software that forgets to apply it is 18 seconds wrong.</li>
<li><strong>Leap seconds</strong> (UTC's 23:59:60) have broken production more than once: the 2012 leap second hung Java and MySQL servers via a Linux timer bug, and the 2016 one broke some DNS servers. Hyperscalers use <strong>leap smearing</strong> (spreading the second over 24 hours), but mixing smeared and non-smeared sources gives you up to a half-second disagreement. The CGPM decided in 2022 to stop adding leap seconds by 2035.</li>
<li><strong>Week rollover</strong>: the legacy navigation message counts weeks in 10 bits, so it wraps every 1024 weeks (about 19.6 years). Old receivers jumped back to 1999 or 2019 on the last rollovers (August 1999, April 2019). The next is in <strong>November 2038</strong>, the same year as the Unix 32-bit time problem. Newer messages use 13 bits.</li></ul>
<blockquote>💡 Real world: after the April 2019 rollover, some flight systems, older car navigators and city infrastructure reported dates in 1999. Ask vendors how their firmware handles the 2038 rollover now, not in 2038.</blockquote>`,
        `<ul><li><strong>זמן GPS</strong> התחיל ב-00:00 UTC ב-6 בינואר 1980, ואף פעם לא מוסיף שניות מעוברות. מאז UTC הוסיף 18, ולכן היום <code>GPS = UTC + 18 s</code>. הלוויינים משדרים את ההפרש הזה; תוכנה ששוכחת להחיל אותו טועה ב-18 שניות.</li>
<li><strong>שניות מעוברות</strong> (ה-23:59:60 של UTC) הפילו פרודקשן יותר מפעם אחת: השנייה המעוברת של 2012 תקעה שרתי Java ו-MySQL בגלל באג בטיימרים של Linux, וזו של 2016 שברה חלק משרתי ה-DNS. ספקי הענן הגדולים משתמשים ב-<strong>leap smearing</strong> (פריסה של השנייה על פני 24 שעות), אבל ערבוב של מקורות עם smear ובלי smear נותן אי-הסכמה של עד חצי שנייה. ב-2022 החליט ה-CGPM להפסיק להוסיף שניות מעוברות עד 2035.</li>
<li><strong>גלגול שבועות</strong>: הודעת הניווט הישנה סופרת שבועות ב-10 ביטים, ולכן היא מתגלגלת כל 1024 שבועות (בערך 19.6 שנים). מקלטים ישנים קפצו אחורה ל-1999 או ל-2019 בגלגולים האחרונים (אוגוסט 1999 ואפריל 2019). הגלגול הבא הוא ב-<strong>נובמבר 2038</strong>, באותה שנה של בעיית הזמן של Unix ב-32 ביט. הודעות חדשות יותר משתמשות ב-13 ביטים.</li></ul>
<blockquote>💡 מהשטח: אחרי הגלגול של אפריל 2019, חלק ממערכות הטיסה, מערכות ניווט ישנות ברכבים ותשתיות עירוניות דיווחו על תאריכים ב-1999. תשאל ספקים עכשיו איך ה-firmware שלהם מטפל בגלגול של 2038, לא ב-2038.</blockquote>`)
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
    analogy: t("A post office can't search the whole country for each letter. It splits the country into zones, zones into cities, cities into streets: the postal code. Geohash, S2 and H3 are postal codes for any point on Earth, at any size you like, so finding \"nearby\" becomes looking up a few neighboring codes.",
      "דואר לא יכול לחפש בכל המדינה בשביל כל מכתב. הוא מחלק את המדינה לאזורים, אזורים לערים וערים לרחובות: המיקוד. Geohash, S2 ו-H3 הם מיקודים לכל נקודה על כדור הארץ, בכל גודל שתרצה, כך שמציאת \"קרוב\" הופכת לחיפוש של כמה מיקודים שכנים."),
    sections: [
      sec("The shape of the system", "הצורה של המערכת",
        `<p>Take a ride-hailing or delivery platform with 100,000 active drivers sending a fix every 4 seconds: <strong>25,000 writes a second</strong>, peaking higher.</p>
<pre>phones ─HTTPS/MQTT─▶ edge ingest ─▶ Kafka (key = driver_id)
                                       ├─▶ live state: driver → last fix, indexed by cell (Redis / in-memory)
                                       ├─▶ map matching + trip builder ─▶ trips DB
                                       └─▶ cold storage (Parquet by day/region) ─▶ analytics, traffic, ETA training</pre>
<ul><li><strong>Key by entity</strong> (driver, vehicle) so each one's fixes stay ordered in one partition.</li>
<li><strong>Clean on ingest</strong>: drop fixes with bad accuracy, impossible speed (see spoofing), or timestamps from the future; dedupe retries (idempotency key = device + fix time).</li>
<li><strong>Use device time, not server time</strong>, for ordering: phones buffer fixes offline and send them late.</li>
<li><strong>Live state is small</strong> (one row per active driver, kilobytes each) and lives in memory; history is huge and lives in columnar storage.</li></ul>`,
        `<p>ניקח פלטפורמת מוניות או משלוחים עם 100,000 נהגים פעילים ששולחים מיקום כל 4 שניות: <strong>25,000 כתיבות בשנייה</strong>, ויותר בשיא.</p>
<pre>phones ─HTTPS/MQTT─▶ edge ingest ─▶ Kafka (key = driver_id)
                                       ├─▶ live state: driver → last fix, indexed by cell (Redis / in-memory)
                                       ├─▶ map matching + trip builder ─▶ trips DB
                                       └─▶ cold storage (Parquet by day/region) ─▶ analytics, traffic, ETA training</pre>
<ul><li><strong>מפתח לפי ישות</strong> (נהג, רכב), כדי שהמיקומים של כל אחד יישארו מסודרים ב-partition אחד.</li>
<li><strong>ניקוי בקליטה</strong>: לזרוק מיקומים עם accuracy גרוע, מהירות בלתי אפשרית (ראה spoofing) או חותמות זמן מהעתיד; להוריד כפילויות של retries (מפתח idempotency = מכשיר ועוד זמן המיקום).</li>
<li><strong>זמן המכשיר, לא זמן השרת</strong>, לסידור: טלפונים צוברים מיקומים כשאין רשת ושולחים אותם באיחור.</li>
<li><strong>ה-state החי קטן</strong> (שורה לכל נהג פעיל, קילובייטים לכל אחד) ויושב בזיכרון; ההיסטוריה ענקית ויושבת באחסון עמודתי.</li></ul>`),
      sec("Geo-indexes: geohash, S2 and H3", "אינדקסים גיאוגרפיים: geohash, S2 ו-H3",
        `<p>Databases are great at 1D ranges and exact keys. These schemes map a 2D point to a cell ID:</p>
<table><tr><th>Scheme</th><th>Cells</th><th>Strengths</th><th>Watch out</th></tr>
<tr><td><strong>Geohash</strong></td><td>Rectangles; each character refines (base32)</td><td>Simple, string prefix = containment, Redis GEO uses it inside</td><td>Neighbors across a cell edge can have totally different prefixes; cells stretch near the poles</td></tr>
<tr><td><strong>S2</strong> (Google)</td><td>Quadrilaterals on a cube projected onto the sphere, 31 levels, along a Hilbert curve</td><td>Good locality, cover any polygon with a set of cell ranges</td><td>Cells aren't equal area or shape</td></tr>
<tr><td><strong>H3</strong> (Uber)</td><td>Hexagons, 16 resolutions</td><td>Every neighbor at the same distance: great for aggregation, heatmaps, surge pricing</td><td>Hexagons don't nest perfectly; children approximate the parent</td></tr></table>
<p>Geohash sizes: 5 characters ≈ 4.9 × 4.9 km, 6 ≈ 1.2 × 0.6 km, 7 ≈ 153 × 153 m, 8 ≈ 38 × 19 m. To find nearby drivers: compute the cell of the rider, look up that cell and its 8 neighbors, then filter by true distance. Never trust the prefix alone, because of the edge problem.</p>`,
        `<p>databases מצוינים בטווחים חד-ממדיים ובמפתחות מדויקים. השיטות האלה ממפות נקודה דו-ממדית למזהה של תא:</p>
<table><tr><th>שיטה</th><th>תאים</th><th>יתרונות</th><th>ממה להיזהר</th></tr>
<tr><td><strong>Geohash</strong></td><td>מלבנים; כל תו מעדן (base32)</td><td>פשוט, prefix של מחרוזת = הכלה, ו-Redis GEO משתמש בו בפנים</td><td>שכנים משני צדי הגבול של תא יכולים לקבל prefixes שונים לגמרי; התאים נמתחים ליד הקטבים</td></tr>
<tr><td><strong>S2</strong> (של Google)</td><td>מרובעים על קובייה שמוטלת על הכדור, 31 רמות, לאורך עקומת Hilbert</td><td>מקומיות טובה, אפשר לכסות כל פוליגון בקבוצה של טווחי תאים</td><td>התאים לא שווים בשטח או בצורה</td></tr>
<tr><td><strong>H3</strong> (של Uber)</td><td>משושים, 16 רזולוציות</td><td>כל השכנים באותו מרחק: מצוין לאגרגציה, למפות חום ולתמחור דינמי</td><td>משושים לא מתחלקים בצורה מושלמת; הילדים רק מקרבים את ההורה</td></tr></table>
<p>גדלים ב-geohash: 5 תווים ≈ 4.9 × 4.9 ק"מ, 6 ≈ 1.2 × 0.6 ק"מ, 7 ≈ 153 × 153 מטר, 8 ≈ 38 × 19 מטר. כדי למצוא נהגים קרובים: מחשבים את התא של הנוסע, מחפשים בתא הזה וב-8 השכנים שלו, ואז מסננים לפי המרחק האמיתי. אף פעם לא סומכים על ה-prefix לבד, בגלל בעיית הגבולות.</p>`),
      sec("Picking the store", "לבחור את האחסון",
        `<table><tr><th>Need</th><th>Good fit</th><th>Example</th></tr>
<tr><td>Live \"nearest drivers\" with constant updates</td><td>Redis GEO (sorted set of 52-bit geohashes), or an in-memory grid sharded by region</td><td><code>GEOSEARCH drivers FROMLONLAT 34.78 32.08 BYRADIUS 2 km ASC COUNT 10</code></td></tr>
<tr><td>Polygons, geofences, joins with business data</td><td>PostgreSQL + PostGIS with GiST indexes</td><td><code>ST_DWithin(geog, ST_MakePoint(34.78,32.08)::geography, 2000)</code></td></tr>
<tr><td>Huge history, analytics</td><td>Columnar (BigQuery, Athena/Trino, ClickHouse) with H3/S2 columns, partitioned by day</td><td><code>GROUP BY h3_cell, hour</code> for a demand heatmap</td></tr>
<tr><td>Search by name and distance</td><td>Elasticsearch/OpenSearch <code>geo_point</code></td><td>\"pizza within 1 km, sorted by rating\"</td></tr></table>
<p>Use PostGIS's <code>geography</code> type (meters on the spheroid) for distance and radius queries, and <code>geometry</code> in a projected system (like ITM) for heavy polygon math. Hot spots are real: a stadium after a match puts 10% of your fleet in one cell. Shard by region and test with a crowded cell.</p>`,
        `<table><tr><th>צורך</th><th>מה מתאים</th><th>דוגמה</th></tr>
<tr><td>\"הנהגים הקרובים\" בזמן אמת עם עדכונים כל הזמן</td><td>Redis GEO (sorted set של geohashes ב-52 ביט), או grid בזיכרון שמחולק לפי אזורים</td><td><code>GEOSEARCH drivers FROMLONLAT 34.78 32.08 BYRADIUS 2 km ASC COUNT 10</code></td></tr>
<tr><td>פוליגונים, geofences ו-joins עם נתונים עסקיים</td><td>PostgreSQL עם PostGIS ואינדקסים מסוג GiST</td><td><code>ST_DWithin(geog, ST_MakePoint(34.78,32.08)::geography, 2000)</code></td></tr>
<tr><td>היסטוריה ענקית וניתוח</td><td>אחסון עמודתי (BigQuery, Athena/Trino, ClickHouse) עם עמודות H3 או S2, מחולק לפי יום</td><td><code>GROUP BY h3_cell, hour</code> למפת חום של ביקוש</td></tr>
<tr><td>חיפוש לפי שם ומרחק</td><td><code>geo_point</code> של Elasticsearch/OpenSearch</td><td>\"פיצה בטווח קילומטר, ממוין לפי דירוג\"</td></tr></table>
<p>תשתמש בטיפוס <code>geography</code> של PostGIS (מטרים על הספרואיד) לשאילתות של מרחק ורדיוס, וב-<code>geometry</code> במערכת מוטלת (כמו ITM) לחישובי פוליגונים כבדים. נקודות חמות הן אמיתיות: אצטדיון אחרי משחק שם 10% מהצי שלך בתא אחד. תחלק לפי אזורים ותבדוק עם תא צפוף.</p>`),
      sec("Privacy: location is identity", "פרטיות: מיקום הוא זהות",
        `<p>A famous study of mobile data found that <strong>4 points in space and time are enough to uniquely identify 95% of people</strong>. Where a phone spends the night and the working day is a home and an employer. Treat raw traces like passwords:</p>
<ul><li><strong>Collect less</strong>: only while the feature needs it (on a trip, not all day), at the coarsest resolution that works.</li>
<li><strong>Separate</strong> identity from traces: pseudonymous IDs, rotated; the mapping in a different, tightly controlled store.</li>
<li><strong>Expire</strong> raw traces quickly (days to weeks); keep aggregates (per H3 cell and hour, with a minimum count like k ≥ 10) for the long term.</li>
<li><strong>Trim</strong> the start and end of trips before analytics; they're homes.</li>
<li><strong>Law</strong>: under GDPR and Israel's Privacy Protection Law, precise location is personal data, and access to it should be logged and justified. A location dataset in a leaked bucket is a headline.</li></ul>`,
        `<p>מחקר מפורסם על נתונים סלולריים מצא ש-<strong>4 נקודות במרחב ובזמן מספיקות כדי לזהות באופן ייחודי 95% מהאנשים</strong>. המקום שבו טלפון מבלה את הלילה ואת יום העבודה הוא בית ומעסיק. תתייחס למסלולים גולמיים כמו לסיסמאות:</p>
<ul><li><strong>לאסוף פחות</strong>: רק כשהפיצ'ר צריך (בזמן נסיעה, לא כל היום), ברזולוציה הגסה ביותר שעובדת.</li>
<li><strong>להפריד</strong> בין זהות למסלולים: מזהים פסאודונימיים שמתחלפים, והמיפוי ביניהם במאגר אחר ומבוקר היטב.</li>
<li><strong>למחוק</strong> מסלולים גולמיים מהר (ימים עד שבועות); לשמור לטווח הארוך אגרגציות (לפי תא H3 ושעה, עם מספר מינימלי כמו k ≥ 10).</li>
<li><strong>לחתוך</strong> את ההתחלה והסוף של נסיעות לפני ניתוח; אלה בתים.</li>
<li><strong>חוק</strong>: לפי GDPR וחוק הגנת הפרטיות בישראל, מיקום מדויק הוא מידע אישי, וכל גישה אליו צריכה להירשם ולהיות מוצדקת. dataset של מיקומים ב-bucket שדלף הוא כותרת בעיתון.</li></ul>`)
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
