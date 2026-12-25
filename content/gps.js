window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };

/* GPS & Navigation, part 1: from zero to working knowledge.
   How GNSS works, trilateration and the clock, coordinates and datums, how a phone gets a fix,
   errors and accuracy, and how a navigator finds a route. Part 2 is content/gps-2.js. */
(function () {
  const t = (en, he) => ({ en, he });
  const same = (s) => ({ en: s, he: s });
  const sec = (hEn, hHe, en, he) => ({ h: t(hEn, hHe), body: t(en, he) });
  const q = (en, he, options, answer, exEn, exHe) => ({ q: t(en, he), options: options.map(o => Array.isArray(o) ? t(o[0], o[1]) : same(o)), answer, explain: t(exEn, exHe) });
  const qa = (qEn, qHe, aEn, aHe) => ({ q: t(qEn, qHe), a: t(aEn, aHe) });
  const run = (cmd, en, he) => ({ cmd, what: t(en, he) });

  /* ================================================================ 1. GPS from zero */
  INFRA.lessons.push({
    id: "gps-how-it-works", track: "gps", order: 1, icon: "🛰", level: 1, minutes: 9,
    title: t("GPS from Zero: Satellites That Only Shout the Time", "GPS מאפס: לוויינים שרק צועקים מה השעה"),
    tldr: t("A GPS satellite never knows where you are. It keeps broadcasting \"I am here, and the time is now\". Your receiver hears four or more of them, measures how late each message arrived, and works out its own position. Nothing is sent back, which is why a billion phones can use it at once.",
      "לוויין GPS אף פעם לא יודע איפה אתה. הוא משדר בלי הפסקה \"אני כאן, והשעה עכשיו היא\". המקלט שלך שומע ארבעה לוויינים או יותר, מודד באיחור של כמה כל הודעה הגיעה, ומחשב מזה את המיקום של עצמו. שום דבר לא נשלח בחזרה, ולכן מיליארד טלפונים יכולים להשתמש בו בבת אחת."),
    intro: t(`<p>You're two weeks into a job at a delivery company, and a customer writes to support: "I don't want your satellites following me around". Your team lead forwards it with one line: "Can you write a short, correct answer?" You start typing, and find out that you aren't sure what the satellites know, or who computes the position.</p>
<p>In this lesson we'll follow one signal from the satellite to the blue dot. By the end you'll be able to answer the customer, explain why the whole thing is really about clocks, and read the raw line of text that a receiver prints.</p>`,
      `<p>אתה שבועיים בעבודה חדשה בחברת משלוחים, ולקוח כותב לתמיכה: "אני לא רוצה שהלוויינים שלכם יעקבו אחריי". ראש הצוות מעביר לך את זה עם שורה אחת: "תוכל לכתוב תשובה קצרה ונכונה?" אתה מתחיל להקליד, ומגלה שאתה לא בטוח מה הלוויינים יודעים, ומי בכלל מחשב את המיקום.</p>
<p>בשיעור הזה נעקוב אחרי אות אחד, מהלוויין ועד הנקודה הכחולה. בסוף תוכל לענות ללקוח, להסביר למה כל הסיפור הוא בעצם שעונים, ולקרוא את שורת הטקסט הגולמית שמקלט מדפיס.</p>`),
    analogy: t("Imagine four lighthouses that each fire a cannon exactly on the hour, and you know where every lighthouse stands. You hear the first bang 3 seconds after the hour and the second after 5: sound travels about 343 m a second, so you are about 1 km from the first and 1.7 km from the second. GPS is the same trick with radio waves, atomic clocks and satellites 20,000 km up.",
      "תדמיין ארבעה מגדלורים שכל אחד מהם יורה בתותח בדיוק בשעה עגולה, ואתה יודע איפה כל מגדלור עומד. את הפיצוץ הראשון שמעת 3 שניות אחרי השעה העגולה, ואת השני אחרי 5. קול עובר בערך 343 מטר בשנייה, אז אתה בערך קילומטר מהראשון ו-1.7 קילומטר מהשני. GPS עושה בדיוק את הטריק הזה, רק עם גלי רדיו, שעונים אטומיים ולוויינים בגובה 20,000 קילומטר."),
    sections: [
      sec("Three segments: space, control, you", "שלושה חלקים: חלל, בקרה ואתה",
        `<p>GPS is a US system, run by the US Space Force. It has three parts, and only one of them is in your hand:</p>
<ul><li><strong>Space segment</strong>: about 31 working satellites in medium Earth orbit (MEO), 20,200 km up, in 6 orbital planes. Each one circles the Earth twice a day (about 11 h 58 min per orbit). The layout makes sure that at least 4, and usually 8 to 12, are above your horizon anywhere on Earth.</li>
<li><strong>Control segment</strong>: a master control station in Colorado and monitoring stations around the world. They track every satellite, compute its exact orbit and clock error, and upload corrections a few times a day.</li>
<li><strong>User segment</strong>: every receiver, in phones, cars, planes, ships, cell towers and stock exchanges. Receivers only listen.</li></ul>
<p>That last sentence is already most of the answer to the customer. The receiver never transmits, so GPS has no capacity limit and no idea who uses it. Tracking happens later, when an <em>app</em> sends the position that the phone computed to a server.</p>
<blockquote>💡 GPS is one <strong>GNSS</strong> (Global Navigation Satellite System). There are four global ones: GPS (US), Galileo (EU), GLONASS (Russia) and BeiDou (China), plus the regional QZSS (Japan) and NavIC (India). A modern phone uses them together, which is why it finds itself faster and more accurately in a city.</blockquote>
<p>If the receiver only listens, everything it needs must be inside the broadcast. So what is in there?</p>`,
        `<p>GPS היא מערכת אמריקאית, שמופעלת על ידי ה-US Space Force. יש לה שלושה חלקים, ורק אחד מהם נמצא אצלך ביד:</p>
<ul><li><strong>מקטע החלל</strong>: בערך 31 לוויינים פעילים במסלול בינוני (MEO), בגובה 20,200 קילומטר, ב-6 מישורי מסלול. כל לוויין מקיף את כדור הארץ פעמיים ביום (הקפה אחת לוקחת בערך 11 שעות ו-58 דקות). הפריסה מבטיחה שלפחות 4, ובדרך כלל 8 עד 12, יהיו מעל האופק בכל נקודה על כדור הארץ.</li>
<li><strong>מקטע הבקרה</strong>: תחנת בקרה ראשית בקולורדו ותחנות ניטור בכל העולם. הן עוקבות אחרי כל לוויין, מחשבות את המסלול המדויק ואת שגיאת השעון שלו, ומעלות אליו תיקונים כמה פעמים ביום.</li>
<li><strong>מקטע המשתמשים</strong>: כל המקלטים, בטלפונים, ברכבים, במטוסים, בספינות, באנטנות סלולריות ובבורסות. המקלטים רק מקשיבים.</li></ul>
<p>המשפט האחרון הוא כבר רוב התשובה ללקוח. המקלט אף פעם לא משדר, ולכן ל-GPS אין מגבלת קיבולת ואין לו מושג מי משתמש בו. המעקב קורה אחר כך, כש<em>אפליקציה</em> שולחת לשרת את המיקום שהטלפון חישב.</p>
<blockquote>💡 GPS היא מערכת <strong>GNSS</strong> אחת (Global Navigation Satellite System). יש ארבע מערכות גלובליות: GPS (ארה"ב), Galileo (האיחוד האירופי), GLONASS (רוסיה) ו-BeiDou (סין), ועוד שתיים אזוריות: QZSS ביפן ו-NavIC בהודו. טלפון מודרני משתמש בהן יחד, ולכן הוא מוצא את עצמו בעיר מהר יותר ובדיוק טוב יותר.</blockquote>
<p>אם המקלט רק מקשיב, כל מה שהוא צריך חייב להיות בתוך השידור. אז מה יש שם?</p>`),
      sec("What a satellite actually sends", "מה לוויין שולח בפועל",
        `<p>All GPS satellites transmit on the same frequencies, mainly <strong>L1 = 1575.42 MHz</strong> (also L2 and the newer L5 = 1176.45 MHz). The receiver can still tell them apart, because each signal carries two things:</p>
<ul><li><strong>A ranging code</strong>: a pseudo-random pattern of 1023 chips (on/off steps) that repeats every millisecond, called the C/A code. Each satellite has its own. The receiver slides its own copy against the signal until the two line up, and the shift tells it <em>when</em> the signal left.</li>
<li><strong>The navigation message</strong>, at only <strong>50 bits per second</strong>: the time on the satellite's atomic clock, corrections for that clock, the satellite's own exact orbit (the <strong>ephemeris</strong>, valid about 4 hours), and a rough map of all the satellites (the <strong>almanac</strong>).</li></ul>
<p>By the time it reaches the ground the signal is about <strong>-130 dBm</strong>, below the radio noise around it. It's like a 50 W bulb seen from 20,000 km away. The receiver finds it only because it knows exactly which code to look for, and adds up many repetitions of it.</p>
<blockquote>⚠️ That weakness explains most GPS behavior: it doesn't work indoors or in a tunnel, a cheap jammer can drown it, and a fake signal only has to be a little louder than the real one.</blockquote>
<p>So the receiver knows when a signal left and when it arrived. The next step turns that delay into meters.</p>`,
        `<p>כל לווייני ה-GPS משדרים באותם תדרים, בעיקר <strong>L1 = 1575.42 MHz</strong> (וגם L2, וה-L5 החדש יותר, 1176.45 MHz). המקלט בכל זאת מבדיל ביניהם, כי כל אות נושא שני דברים:</p>
<ul><li><strong>קוד מדידת מרחק</strong>: תבנית פסאודו-אקראית של 1023 צעדים (chips) שחוזרת כל אלפית שנייה, ונקראת קוד C/A. לכל לוויין יש תבנית משלו. המקלט מזיז עותק שלה מול האות עד שהשניים מתיישרים, וההזזה אומרת לו <em>מתי</em> האות יצא.</li>
<li><strong>הודעת הניווט</strong>, בקצב של <strong>50 ביט לשנייה</strong> בלבד: השעה בשעון האטומי של הלוויין, תיקונים לשעון הזה, המסלול המדויק של הלוויין עצמו (ה-<strong>ephemeris</strong>, תקף בערך 4 שעות), ומפה גסה של כל הלוויינים (ה-<strong>almanac</strong>).</li></ul>
<p>עד שהאות מגיע לקרקע העוצמה שלו היא בערך <strong>-130 dBm</strong>, מתחת לרעש הרדיו שמסביב. תחשוב על נורה של 50 ואט שמסתכלים עליה ממרחק של 20,000 קילומטר. המקלט מוצא את האות רק כי הוא יודע בדיוק איזה קוד לחפש, והוא מחבר הרבה חזרות שלו.</p>
<blockquote>⚠️ החולשה הזאת מסבירה את רוב ההתנהגות של GPS: הוא לא עובד בתוך בניין או במנהרה, jammer זול יכול להטביע אותו, ואות מזויף צריך להיות רק קצת חזק יותר מהאמיתי.</blockquote>
<p>אז המקלט יודע מתי האות יצא ומתי הוא הגיע. בצעד הבא נהפוך את העיכוב הזה למטרים.</p>`),
      sec("Time is distance", "זמן הוא מרחק",
        `<p>Radio travels at the speed of light, 299,792,458 m/s, so distance is simply travel time multiplied by that number. A signal from a satellite right above you takes about <strong>67 ms</strong> to arrive. The catch is how expensive a small mistake in time becomes. Before you read the table, guess what one microsecond costs:</p>
<table><tr><th>Timing error</th><th>Distance error</th></tr>
<tr><td>1 ms</td><td>300 km</td></tr><tr><td>1 µs</td><td>300 m</td></tr><tr><td>1 ns</td><td>30 cm</td></tr></table>
<p>A position to within a few meters therefore needs timing to within about 10 nanoseconds. That's why each satellite carries atomic clocks (rubidium or cesium), and why the control segment keeps correcting them.</p>
<p>At this precision even relativity matters. The satellite clocks run faster than ours by about <strong>38 µs a day</strong>, because the weaker gravity up there has more effect than their speed. Uncorrected, that's over 10 km of error per day, so the clocks are tuned slightly slow before launch.</p>
<p>Now we have all the ingredients. Let's watch a receiver put them together.</p>`,
        `<p>גלי רדיו נעים במהירות האור, 299,792,458 מטר בשנייה, ולכן המרחק הוא פשוט זמן המעבר כפול המספר הזה. אות מלוויין שנמצא בדיוק מעליך מגיע אחרי בערך <strong>67 ms</strong>. הבעיה היא כמה יקרה טעות קטנה בזמן. לפני שאתה מסתכל בטבלה, נסה לנחש כמה עולה מיקרו-שנייה אחת:</p>
<table><tr><th>שגיאה בזמן</th><th>שגיאה במרחק</th></tr>
<tr><td>1 ms</td><td>300 ק"מ</td></tr><tr><td>1 µs</td><td>300 מטר</td></tr><tr><td>1 ns</td><td>30 ס"מ</td></tr></table>
<p>כלומר, מיקום בדיוק של כמה מטרים דורש דיוק זמן של בערך 10 ננו-שניות. בגלל זה כל לוויין נושא שעונים אטומיים (רובידיום או צזיום), ובגלל זה מקטע הבקרה ממשיך לתקן אותם.</p>
<p>ברמת דיוק כזאת אפילו תורת היחסות משפיעה. השעונים בלוויינים מתקדמים מהר יותר משלנו, בערך ב-<strong>38 µs ביום</strong>, כי כוח המשיכה החלש שם למעלה משפיע יותר מהמהירות שלהם. בלי תיקון זו שגיאה של יותר מ-10 קילומטר ביום, ולכן מכוונים את השעונים להיות קצת איטיים עוד לפני השיגור.</p>
<p>עכשיו יש לנו את כל המרכיבים. בוא נראה איך מקלט מחבר אותם.</p>`),
      sec("From signals to a dot on the map", "מאותות לנקודה על המפה",
        `<p>From power-on to a position, a receiver goes through six steps, always in this order:</p>
<ol><li><strong>Acquire</strong>: search for each satellite's code over all possible delays and Doppler shifts (the satellites move at about 3.9 km/s, which shifts the frequency).</li>
<li><strong>Track</strong>: lock onto the code and the carrier wave, and keep following them as they drift.</li>
<li><strong>Decode</strong> the navigation message, to get the time and the ephemeris. At 50 bit/s this alone takes at least 18 to 30 seconds.</li>
<li><strong>Measure</strong> a <em>pseudorange</em> to each satellite: travel time × speed of light. It's "pseudo" because the receiver's own cheap clock is wrong.</li>
<li><strong>Solve</strong> for 4 unknowns: x, y, z and the receiver's clock error. That's why you need 4 satellites.</li>
<li><strong>Output</strong> the fix, once to 10 times a second, usually as NMEA sentences (plain text) or in a binary protocol.</li></ol>
<p>This is what the last step looks like. In this NMEA sentence, look for the time, the position and the number of satellites:</p>
<pre>$GPGGA,123519.00,3204.8510,N,03446.9080,E,1,09,0.9,35.2,M,17.9,M,,*57
         time      latitude       longitude  fix sats HDOP alt   geoid</pre>
<p>At 12:35:19 UTC the receiver used 9 satellites. The latitude <code>3204.8510</code> isn't a decimal number of degrees: it means 32 degrees and 4.8510 minutes, a classic parsing bug. Everything above this line (maps, routes, "you'll arrive at 14:32") is software that uses the dot.</p>
<p>So here is the answer for the customer: the satellites broadcast the time and don't know who is listening. The phone computes its own position, and the only one that can share it is an app you allowed. What to remember: satellites send time, and time is distance. We skipped one question, how four distances become one point, and that's the lesson on <a href="#/lesson/gps-trilateration">trilateration</a>. To see how a phone gets around the 30 seconds of decoding, read <a href="#/lesson/gps-phone-fix">how your phone finds itself</a>.</p>`,
        `<p>מרגע ההדלקה ועד המיקום, מקלט עובר שישה שלבים, תמיד בסדר הזה:</p>
<ol><li><strong>איתור (acquire)</strong>: מחפשים את הקוד של כל לוויין על פני כל העיכובים האפשריים וכל הסטיות של Doppler (הלוויינים נעים במהירות של בערך 3.9 קילומטר בשנייה, וזה מזיז את התדר).</li>
<li><strong>מעקב (track)</strong>: ננעלים על הקוד ועל הגל הנושא, וממשיכים לעקוב אחריהם כשהם זזים.</li>
<li><strong>פענוח</strong> של הודעת הניווט, כדי לקבל את הזמן ואת ה-ephemeris. בקצב של 50 ביט לשנייה, רק זה לוקח לפחות 18 עד 30 שניות.</li>
<li><strong>מדידה</strong> של <em>pseudorange</em> לכל לוויין: זמן המעבר כפול מהירות האור. זה "פסאודו" כי השעון הזול של המקלט עצמו טועה.</li>
<li><strong>פתרון</strong> של 4 נעלמים: x, y, z ושגיאת השעון של המקלט. בגלל זה צריך 4 לוויינים.</li>
<li><strong>פלט</strong> של המיקום, בין פעם אחת לעשר פעמים בשנייה, בדרך כלל במשפטי NMEA (טקסט רגיל) או בפרוטוקול בינארי.</li></ol>
<p>ככה נראה השלב האחרון. במשפט ה-NMEA הזה, חפש את השעה, את המיקום ואת מספר הלוויינים:</p>
<pre>$GPGGA,123519.00,3204.8510,N,03446.9080,E,1,09,0.9,35.2,M,17.9,M,,*57
         time      latitude       longitude  fix sats HDOP alt   geoid</pre>
<p>בשעה 12:35:19 לפי UTC המקלט השתמש ב-9 לוויינים. קו הרוחב <code>3204.8510</code> הוא לא מספר עשרוני של מעלות: הוא אומר 32 מעלות ועוד 4.8510 דקות, וזה באג פענוח קלאסי. כל מה שמעל השורה הזאת (מפות, מסלולים, "תגיע ב-14:32") הוא תוכנה שמשתמשת בנקודה.</p>
<p>אז זו התשובה ללקוח: הלוויינים משדרים את השעה ולא יודעים מי מקשיב. הטלפון מחשב את המיקום של עצמו, והיחידה שיכולה לשתף אותו היא אפליקציה שאישרת. מה לזכור: לוויינים שולחים זמן, וזמן הוא מרחק. דילגנו על שאלה אחת, איך ארבעה מרחקים הופכים לנקודה אחת, ועליה עונה השיעור על <a href="#/lesson/gps-trilateration">trilateration</a>. כדי לראות איך טלפון עוקף את 30 השניות של הפענוח, המשך אל <a href="#/lesson/gps-phone-fix">איך הטלפון מוצא את עצמו</a>.</p>`)
    ],
    diagram: "GPS satellites (MEO, 20,200 km)  --one-way radio, L1/L5-->  receiver  --NMEA / API-->  app  --HTTPS-->  your server\n        ^ corrections\ncontrol segment (monitor stations, master control)",
    handsOn: [
      run(`curl -s "https://celestrak.org/NORAD/elements/gp.php?GROUP=gps-ops&FORMAT=tle" | grep -c "^GPS"`,
        "Count the operational GPS satellites right now, from CelesTrak's public orbit data.",
        "תספור כמה לווייני GPS פעילים יש עכשיו, לפי נתוני המסלולים הציבוריים של CelesTrak."),
      run(`python3 -c "c=299792458; print(round(20200e3/c*1000,1),'ms from overhead;', c*1e-9,'m per ns')"`,
        "Do the travel-time math yourself: how long the signal flies, and how far light goes in a nanosecond.",
        "תעשה בעצמך את החשבון: כמה זמן האות טס, וכמה מטרים האור עובר בננו-שנייה."),
      run("gpspipe -r -n 30 | grep -E '^\\$G.(GGA|GSV)'",
        "With a USB GPS receiver and gpsd: read the raw NMEA. GGA is the fix, GSV lists the satellites in view and their signal strength.",
        "עם מקלט GPS ב-USB ו-gpsd: תקרא את ה-NMEA הגולמי. GGA הוא המיקום, ו-GSV מפרט את הלוויינים שבטווח ואת עוצמת האות שלהם.")
    ],
    mnemonic: t("Satellites shout the time, you do the math. No one listens back.", "הלוויינים צועקים מה השעה, אתה עושה את החשבון. אף אחד לא מקשיב בחזרה."),
    pitfalls: [
      t("Thinking the satellite tracks you. GPS is receive-only; tracking is your app uploading positions. Privacy questions belong to the app and the server, not to GPS.",
        "לחשוב שהלוויין עוקב אחריך. GPS הוא קליטה בלבד; המעקב הוא האפליקציה שלך שמעלה מיקומים. שאלות פרטיות שייכות לאפליקציה ולשרת, לא ל-GPS."),
      t("Calling every satellite position \"GPS\". Your phone mixes GPS, Galileo, GLONASS and BeiDou. When debugging accuracy, look at which constellations and how many satellites were used.",
        "לקרוא לכל מיקום מלוויין \"GPS\". הטלפון שלך משלב GPS, Galileo, GLONASS ו-BeiDou. כשמדבגים דיוק, תבדוק באילו מערכות ובכמה לוויינים השתמשו."),
      t("Expecting it indoors. The signal is weaker than the background noise; a roof or a concrete floor is enough to lose it. Indoor location uses Wi-Fi, Bluetooth beacons or cell data instead.",
        "לצפות שיעבוד בתוך בניין. האות חלש מרעש הרקע, וגג או רצפת בטון מספיקים כדי לאבד אותו. מיקום בתוך מבנים משתמש ב-Wi-Fi, ב-Bluetooth beacons או בנתונים סלולריים במקום.")
    ],
    interview: [
      qa("Why can unlimited users use GPS at the same time?", "למה מספר בלתי מוגבל של משתמשים יכול להשתמש ב-GPS בו-זמנית?",
        "Because it's a one-way broadcast. Satellites transmit time and orbit data; receivers only listen and compute their own position. There is no request, no session and no per-user state on the satellite side, like a radio station.",
        "כי זה שידור חד-כיווני. הלוויינים משדרים זמן ונתוני מסלול; המקלטים רק מקשיבים ומחשבים את המיקום של עצמם. אין בקשה, אין session ואין state לכל משתמש בצד של הלוויין, בדיוק כמו תחנת רדיו."),
      qa("Why do GPS satellites need atomic clocks?", "למה לווייני GPS צריכים שעונים אטומיים?",
        "Position comes from travel time, and light covers 30 cm per nanosecond. Meter-level accuracy needs satellite clocks stable to a few nanoseconds between control uploads. Only atomic clocks do that; relativity (about 38 µs/day) is also corrected.",
        "המיקום מחושב מזמן המעבר, והאור עובר 30 ס\"מ בננו-שנייה. דיוק של מטרים דורש שעונים שיציבים לכמה ננו-שניות בין עדכון לעדכון של מקטע הבקרה. רק שעונים אטומיים יכולים לזה, ובנוסף מתקנים גם את היחסות (בערך 38 µs ביום).")
    ],
    quiz: [
      q("What does a GPS satellite know about your position?", "מה לוויין GPS יודע על המיקום שלך?",
        [["Your rough area, from the cell network", "את האזור הכללי שלך, מהרשת הסלולרית"], ["Nothing: it only broadcasts its time and orbit", "כלום: הוא רק משדר את הזמן ואת המסלול שלו"], ["Your position, after the receiver replies", "את המיקום שלך, אחרי שהמקלט עונה"], ["Your position, but only if you opted in", "את המיקום שלך, אבל רק אם הסכמת"]], 1,
        "GPS is receive-only. The receiver computes its own position from the broadcasts.", "GPS הוא קליטה בלבד. המקלט מחשב את המיקום של עצמו מהשידורים."),
      q("A timing error of 1 microsecond is roughly how much distance error?", "שגיאה של מיקרו-שנייה אחת בזמן היא בערך כמה שגיאה במרחק?",
        [["30 cm", "30 ס\"מ"], ["3 m", "3 מטר"], ["300 m", "300 מטר"], ["300 km", "300 ק\"מ"]], 2,
        "Light travels about 300 m in a microsecond (30 cm per nanosecond).", "האור עובר בערך 300 מטר במיקרו-שנייה (30 ס\"מ בננו-שנייה)."),
      q("Why does GPS fail in a parking garage?", "למה GPS לא עובד בחניון תת-קרקעי?",
        [["The satellites can't see the receiver", "הלוויינים לא רואים את המקלט"], ["The signal arrives far below the noise and concrete blocks the rest", "האות מגיע הרבה מתחת לרעש, והבטון חוסם את מה שנשאר"], ["Garages use a different frequency", "בחניונים משתמשים בתדר אחר"], ["The almanac expires underground", "ה-almanac פג תוקף מתחת לאדמה"]], 1,
        "GPS arrives at about -130 dBm, already below the noise floor. Concrete adds tens of dB of loss.", "אות ה-GPS מגיע בעוצמה של בערך -130 dBm, כבר מתחת לרצפת הרעש. הבטון מוסיף עשרות dB של אובדן.")
    ],
    playground: "trilat",
    related: ["gps-trilateration", "gps-phone-fix", "gps-time-servers"]
  });

  /* ================================================================ 2. Trilateration */
  INFRA.lessons.push({
    id: "gps-trilateration", track: "gps", order: 2, icon: "📐", level: 1, minutes: 9,
    title: t("Trilateration: Why You Need Four Satellites, Not Three", "Trilateration: למה צריך ארבעה לוויינים ולא שלושה"),
    tldr: t("Each satellite gives you a sphere: \"you are this far from me\". Three spheres meet in a point, but your receiver's clock is wrong, so every distance is off by the same unknown amount. That shared error is a fourth unknown, so you need a fourth satellite. The receiver solves all four at once with least squares.",
      "כל לוויין נותן לך כדור: \"אתה במרחק כזה ממני\". שלושה כדורים נפגשים בנקודה, אבל השעון של המקלט שלך טועה, ולכן כל המרחקים שגויים באותה כמות לא ידועה. השגיאה המשותפת הזאת היא נעלם רביעי, ולכן צריך לוויין רביעי. המקלט פותר את כל הארבעה ביחד עם least squares."),
    intro: t(`<p>You're helping with interviews for a navigation team. The candidate draws three circles that meet in one point and says: "three satellites, and you have a position". The interviewer asks: "So why does every receiver insist on four?" The candidate is silent, and you're glad nobody asked you.</p>
<p>We'll add satellites one at a time until the drawing breaks. By the end you'll know what the fourth satellite is for, how the receiver solves the equations, and why eight satellites can give a worse position than five.</p>`,
      `<p>אתה עוזר בראיונות לצוות ניווט. המועמד מצייר שלושה עיגולים שנפגשים בנקודה אחת ואומר: "שלושה לוויינים, ויש מיקום". המראיין שואל רק שאלת המשך אחת: "אז למה כל מקלט מתעקש על ארבעה?" המועמד שותק, ואתה שמח שלא שאלו אותך.</p>
<p>נוסיף לוויינים אחד-אחד עד שהציור יישבר. בסוף תדע בשביל מה צריך את הלוויין הרביעי, איך המקלט פותר את המשוואות, ולמה שמונה לוויינים יכולים לתת מיקום גרוע יותר מחמישה.</p>`),
    analogy: t("Three friends tell you how far they are from you, but every one of them reads the distance off the same broken tape measure that adds an unknown 2 m. With three friends in a flat field you can still find yourself and the error. On a hill (3D) you need a fourth friend. GPS is that, with a broken clock instead of a broken tape.",
      "שלושה חברים אומרים לך מה המרחק שלהם ממך, אבל כולם מודדים עם אותו סרט מידה שבור שמוסיף 2 מטר לא ידועים. עם שלושה חברים במגרש שטוח עוד אפשר למצוא גם את עצמך וגם את השגיאה. על גבעה (בתלת-ממד) צריך חבר רביעי. ב-GPS זה בדיוק ככה, רק עם שעון שבור במקום סרט מידה שבור."),
    sections: [
      sec("One satellite, one sphere", "לוויין אחד, כדור אחד",
        `<p>From one satellite you know two things: where it is (from the ephemeris, the orbit data it broadcasts) and how far away it is (travel time × c, the speed of light). All the points at that distance form a <strong>sphere</strong> around the satellite, and you're somewhere on it.</p>
<p>Each satellite you add leaves fewer possibilities:</p>
<ul><li>Two satellites: the two spheres meet in a <strong>circle</strong>.</li>
<li>Three satellites: the circle cuts the third sphere in <strong>two points</strong>. One of them is usually far out in space or moving impossibly fast, so it's dropped.</li></ul>
<p>This is <strong>trilateration</strong>, which uses distances. Triangulation, the word people often use by mistake, uses angles.</p>
<p>So the candidate's drawing is right on one condition. With perfect clocks, three satellites would be enough, and yours isn't perfect.</p>`,
        `<p>מלוויין אחד אתה יודע שני דברים: איפה הוא נמצא (מה-ephemeris, נתוני המסלול שהוא משדר) ומה המרחק אליו (זמן המעבר כפול c, מהירות האור). כל הנקודות במרחק הזה יוצרות <strong>כדור</strong> סביב הלוויין, ואתה נמצא איפשהו עליו.</p>
<p>כל לוויין נוסף מצמצם את האפשרויות:</p>
<ul><li>שני לוויינים: שני הכדורים נפגשים ב<strong>מעגל</strong>.</li>
<li>שלושה לוויינים: המעגל חותך את הכדור השלישי ב<strong>שתי נקודות</strong>. אחת מהן בדרך כלל רחוק בחלל או נעה במהירות בלתי אפשרית, אז מוותרים עליה.</li></ul>
<p>זה <strong>trilateration</strong>, שיטה שעובדת עם מרחקים. המילה triangulation, שהרבה אנשים אומרים בטעות, מתארת שיטה שעובדת עם זוויות.</p>
<p>אז הציור של המועמד נכון בתנאי אחד. עם שעונים מושלמים, שלושה לוויינים היו מספיקים, והשעון שלך לא מושלם.</p>`),
      sec("The broken clock in your pocket", "השעון השבור שבכיס שלך",
        `<p>Satellites have atomic clocks. Your phone has a quartz crystal that costs cents and can be off by milliseconds. The <em>arrival</em> time is read from that clock, so every distance you measure includes its error, <code>b</code>:</p>
<pre>pseudorange_i = true_distance_i + c · b  (+ noise)</pre>
<p>The letter <code>i</code> is the satellite's number, and notice that <code>b</code> doesn't have one. A 1 ms clock error adds 300 km to <em>every</em> distance, so the spheres no longer meet at one point. But the error is the <strong>same for all satellites</strong> at the same instant, so we can treat it as one more unknown.</p>
<p>The unknowns are now x, y, z and b. Four unknowns need four equations, and that means <strong>four satellites</strong>. That's what the interviewer was waiting for.</p>
<p>There's a bonus too. Once b is solved, your receiver knows the time to within tens of nanoseconds. Cell towers and data centers use GPS receivers as clocks for exactly this reason (see <a href="#/lesson/gps-time-servers">GPS as a clock</a>).</p>
<p>Four equations with four unknowns sound like school algebra, but these aren't straight lines.</p>`,
        `<p>ללוויינים יש שעונים אטומיים. לטלפון שלך יש גביש קוורץ שעולה כמה סנטים ויכול לטעות באלפיות שנייה. כדי למדוד זמן מעבר צריך את זמן ה<em>הגעה</em>, ואותו אתה קורא מהשעון שלך. לכן כל מרחק שאתה מודד כולל את שגיאת השעון שלך, <code>b</code>:</p>
<pre>pseudorange_i = true_distance_i + c · b  (+ noise)</pre>
<p>האות <code>i</code> היא מספר הלוויין, ושים לב שליד <code>b</code> היא לא מופיעה. שגיאת שעון של אלפית שנייה מוסיפה 300 קילומטר לכל מרחק ומרחק, ולכן הכדורים כבר לא נפגשים בנקודה אחת. אבל השגיאה <strong>זהה לכל הלוויינים</strong> באותו רגע, וזה מה שמציל אותנו. אפשר להתייחס אליה כאל עוד נעלם.</p>
<p>עכשיו הנעלמים הם x, y, z ו-b. ארבעה נעלמים צריכים ארבע משוואות, כלומר <strong>ארבעה לוויינים</strong>. זו התשובה שהמראיין חיכה לה.</p>
<p>יש גם בונוס. אחרי שפתרו את b, המקלט שלך יודע את השעה בדיוק של עשרות ננו-שניות. אנטנות סלולריות ו-data centers משתמשים במקלטי GPS בתור שעון בדיוק בגלל זה (ראה <a href="#/lesson/gps-time-servers">GPS בתור שעון</a>).</p>
<p>ארבע משוואות עם ארבעה נעלמים נשמעות כמו אלגברה מבית הספר, אבל אלה לא קווים ישרים.</p>`),
      sec("How the receiver actually solves it", "איך המקלט פותר את זה בפועל",
        `<p>Distance is a square root, so the equations aren't linear and can't be solved in one go. Receivers guess and improve the guess, usually with a method called <strong>Gauss-Newton least squares</strong>:</p>
<ol><li>Start from a guess: the last fix, or even the center of the Earth.</li>
<li>Predict what the pseudorange to each satellite would be from that guess.</li>
<li>Linearize: how would each prediction change if x, y, z or b moved a little? The answers form the <strong>geometry matrix G</strong>, with one row per satellite: the unit vector along its direction, plus a 1 for the clock.</li>
<li>Solve <code>Δ = (GᵀG)⁻¹ Gᵀ · residuals</code>, move the guess by Δ, and repeat. The <em>residuals</em> are the gaps between what was measured and what was predicted. It converges in 3 to 5 steps.</li></ol>
<p>A phone usually uses 20 to 40 satellites across constellations. It has more equations than unknowns, and least squares finds the best compromise. The <strong>residual</strong> that is left at the end says how well the measurements agree. A big one flags a bad satellite, and this is how <strong>RAIM</strong> (receiver autonomous integrity monitoring) catches a faulty or fake signal.</p>
<p>Mixing systems has a price. Each extra constellation has its own clock system, and its offset from GPS time is another unknown. So a GPS + Galileo fix needs at least 5 satellites in total.</p>
<p>More satellites help, then. But the matrix G is made of directions, and those matter too.</p>`,
        `<p>מרחק הוא שורש ריבועי, ולכן המשוואות לא ליניאריות ואי אפשר לפתור אותן במכה אחת. המקלטים מנחשים ומשפרים את הניחוש, בדרך כלל בשיטה שנקראת <strong>Gauss-Newton least squares</strong>:</p>
<ol><li>מתחילים מניחוש: המיקום האחרון, או אפילו מרכז כדור הארץ.</li>
<li>מחשבים מה היה ה-pseudorange לכל לוויין אם הניחוש היה נכון.</li>
<li>מקרבים לקו ישר: כמה כל תחזית תשתנה אם x, y, z או b יזוזו קצת? התשובות יוצרות את <strong>מטריצת הגיאומטריה G</strong>, עם שורה לכל לוויין: וקטור היחידה בכיוון שלו, ועוד 1 בשביל השעון.</li>
<li>פותרים את <code>Δ = (GᵀG)⁻¹ Gᵀ · residuals</code>, מזיזים את הניחוש לפי התוצאה וחוזרים. ה-<em>residuals</em> הם הפערים בין מה שנמדד לבין מה שחזינו. זה מתכנס תוך 3 עד 5 צעדים.</li></ol>
<p>טלפון משתמש בדרך כלל ב-20 עד 40 לוויינים מכל המערכות, כך שיש לו יותר משוואות מנעלמים, ו-least squares מוצא את הפשרה הטובה ביותר. ה-<strong>residual</strong> שנשאר בסוף אומר כמה המדידות מסכימות זו עם זו. ערך גדול מסמן לוויין בעייתי, וככה <strong>RAIM</strong> (receiver autonomous integrity monitoring) תופס אות תקול או מזויף.</p>
<p>לערבוב של מערכות יש מחיר. לכל מערכת לוויינים יש מערכת שעונים משלה, וההפרש בינה לבין זמן GPS הוא עוד נעלם. לכן מיקום שמשלב GPS ו-Galileo צריך לפחות 5 לוויינים בסך הכול.</p>
<p>אז עוד לוויינים עוזרים. אבל המטריצה G בנויה מכיוונים, וגם הם חשובים.</p>`),
      sec("Geometry matters: DOP", "הגיאומטריה חשובה: DOP",
        `<p>The same measurement noise can give a small or a huge position error, depending on <em>where</em> the satellites are. If they are bunched in one corner of the sky, the spheres cross at shallow angles, and a small error in range slides the fix far along them.</p>
<p>The receiver computes this from <code>(GᵀG)⁻¹</code> as one number, the <strong>Dilution of Precision</strong>. It multiplies the typical range error, which is called UERE:</p>
<pre>position error ≈ DOP × range error (UERE)</pre>
<p>With a DOP of 2, a meter of range error becomes about two meters on the map. This is how HDOP, the horizontal version, is usually read:</p>
<table><tr><th>HDOP</th><th>Meaning</th></tr><tr><td>&lt; 1</td><td>Ideal: open sky, many constellations</td></tr><tr><td>1 to 2</td><td>Excellent</td></tr><tr><td>2 to 5</td><td>Good, usable for driving</td></tr><tr><td>5 to 10</td><td>Moderate, an urban canyon</td></tr><tr><td>&gt; 10</td><td>Poor: don't trust the fix</td></tr></table>
<p>The other variants are VDOP (vertical, always worse, because every satellite is above you), PDOP (3D) and TDOP (time). Open the playground, bunch the satellites together, and watch the error grow.</p>
<p>Back to the interview. Your clock is wrong, its error is a fourth unknown, and the fourth satellite pays for it. What to remember: count the unknowns first, then look at the geometry and not only at the number of satellites. The range error itself is the subject of <a href="#/lesson/gps-errors-accuracy">errors and accuracy</a>.</p>`,
        `<p>אותו רעש מדידה יכול לתת שגיאת מיקום קטנה או ענקית, תלוי <em>איפה</em> הלוויינים נמצאים. אם כולם מצטופפים בפינה אחת של השמיים, הכדורים נחתכים בזוויות חדות, ושגיאה קטנה במרחק מחליקה את המיקום רחוק לאורכם.</p>
<p>המקלט מחשב את זה מתוך <code>(GᵀG)⁻¹</code> כמספר אחד, ה-<strong>Dilution of Precision</strong>. המספר הזה מכפיל את שגיאת המרחק הטיפוסית, שנקראת UERE:</p>
<pre>position error ≈ DOP × range error (UERE)</pre>
<p>כלומר, עם DOP של 2, כל מטר של שגיאה במרחק הופך לבערך שני מטרים על המפה. כך נהוג לקרוא את HDOP, הגרסה האופקית:</p>
<table><tr><th>HDOP</th><th>משמעות</th></tr><tr><td>פחות מ-1</td><td>אידיאלי: שמיים פתוחים, הרבה מערכות לוויינים</td></tr><tr><td>1 עד 2</td><td>מצוין</td></tr><tr><td>2 עד 5</td><td>טוב, מספיק לנהיגה</td></tr><tr><td>5 עד 10</td><td>בינוני, רחוב צר בין בניינים גבוהים</td></tr><tr><td>יותר מ-10</td><td>גרוע: אל תסמוך על המיקום</td></tr></table>
<p>הסוגים האחרים הם VDOP (אנכי, תמיד גרוע יותר, כי כל הלוויינים מעליך), PDOP (תלת-ממדי) ו-TDOP (זמן). פתח את ה-playground, צופף את הלוויינים, וראה איך השגיאה גדלה.</p>
<p>נחזור לריאיון. השעון שלך טועה, השגיאה שלו היא נעלם רביעי, והלוויין הרביעי משלם עליה. מה לזכור: קודם סופרים נעלמים, ואז מסתכלים על הגיאומטריה, לא רק על מספר הלוויינים. שגיאת המרחק עצמה היא הנושא של השיעור על <a href="#/lesson/gps-errors-accuracy">שגיאות ודיוק</a>.</p>`)
    ],
    handsOn: [
      run(`python3 - <<'EOF'
import math
sats=[(0,20e6),(15e6,13e6),(-14e6,14e6)]   # 2D toy, meters
rx=(1200.0,0.0); b=0.001*299792458          # 1 ms clock error = 300 km
rho=[math.dist(s,rx)+b for s in sats]
x=[0.0,0.0,0.0]
for _ in range(10):
    G=[];r=[]
    for s,p in zip(sats,rho):
        d=math.dist(s,x[:2]); G.append([(x[0]-s[0])/d,(x[1]-s[1])/d,1]); r.append(p-d-x[2])
    A=[[sum(g[i]*g[j] for g in G) for j in range(3)] for i in range(3)]
    v=[sum(g[i]*q for g,q in zip(G,r)) for i in range(3)]
    import fractions; # solve 3x3 with Cramer's rule
    det=lambda m:m[0][0]*(m[1][1]*m[2][2]-m[1][2]*m[2][1])-m[0][1]*(m[1][0]*m[2][2]-m[1][2]*m[2][0])+m[0][2]*(m[1][0]*m[2][1]-m[1][1]*m[2][0])
    D=det(A); s=[det([[v[k] if c==i else A[k][c] for c in range(3)] for k in range(3)])/D for i in range(3)]
    x=[a+b_ for a,b_ in zip(x,s)]
print("x,y =",[round(c,2) for c in x[:2]],"clock (m) =",round(x[2],1))
EOF`,
        "Solve a toy 2D fix with Gauss-Newton: three satellites, a 1 ms receiver clock error, and see both the position and the clock come out.",
        "תפתור מיקום צעצוע בדו-ממד עם Gauss-Newton: שלושה לוויינים ושגיאת שעון של אלפית שנייה במקלט, ותראה שגם המיקום וגם השעון יוצאים נכון."),
      run("gpspipe -w -n 20 | grep -m1 '\"class\":\"SKY\"' | python3 -m json.tool | grep -E 'dop|nSat|uSat'",
        "With gpsd: read the live DOP values and how many satellites are visible vs used.",
        "עם gpsd: תקרא את ערכי ה-DOP החיים, וכמה לוויינים נראים לעומת כמה בשימוש."),
      run("cgps -s",
        "A live text dashboard of your fix: latitude, longitude, the error estimate and the satellite table.",
        "דשבורד טקסט חי של המיקום שלך: קו רוחב, קו אורך, הערכת השגיאה וטבלת הלוויינים.")
    ],
    mnemonic: t("Three for where, one for when.", "שלושה בשביל איפה, אחד בשביל מתי."),
    pitfalls: [
      t("Saying GPS uses triangulation. It measures distances, not angles: trilateration. Interviewers notice.",
        "להגיד ש-GPS משתמש ב-triangulation. הוא מודד מרחקים, לא זוויות: זה trilateration. מראיינים שמים לב."),
      t("Counting satellites instead of geometry. Eight satellites all low in the south can be worse than five spread across the sky. Check DOP, not just the count.",
        "לספור לוויינים במקום להסתכל על הגיאומטריה. שמונה לוויינים שכולם נמוכים בדרום יכולים להיות גרועים יותר מחמישה שפזורים על פני השמיים. תבדוק DOP, לא רק את הכמות."),
      t("Trusting altitude like latitude. VDOP is always worse than HDOP, so phone altitude is often off by 10 to 30 m. Use a barometer or a terrain model when height matters.",
        "לסמוך על הגובה כמו על קו הרוחב. VDOP תמיד גרוע מ-HDOP, ולכן הגובה בטלפון טועה לעתים קרובות ב-10 עד 30 מטר. כשהגובה חשוב, תשתמש בברומטר או במודל פני שטח.")
    ],
    interview: [
      qa("Why does GPS need four satellites if three spheres meet in a point?", "למה GPS צריך ארבעה לוויינים אם שלושה כדורים נפגשים בנקודה?",
        "Because the receiver clock is unknown. Every pseudorange has the same clock bias added, which is a fourth unknown alongside x, y and z. Four equations solve four unknowns, and the solution also gives precise time.",
        "כי השעון של המקלט לא ידוע. לכל pseudorange מתווספת אותה סטיית שעון, וזה נעלם רביעי לצד x, y ו-z. ארבע משוואות פותרות ארבעה נעלמים, והפתרון נותן גם זמן מדויק."),
      qa("What does DOP tell you and how would you use it in a product?", "מה DOP אומר לך ואיך היית משתמש בו במוצר?",
        "It's the amplification from range error to position error, purely from satellite geometry. In a product I'd log HDOP and satellites used with every fix, drop or down-weight fixes with HDOP above about 5, and show a wider accuracy circle instead of a confident dot.",
        "זה מקדם ההגדלה משגיאת מרחק לשגיאת מיקום, רק בגלל הגיאומטריה של הלוויינים. במוצר הייתי שומר HDOP ומספר לוויינים בשימוש עם כל מיקום, מוריד או מחליש מיקומים עם HDOP מעל בערך 5, ומציג עיגול דיוק רחב יותר במקום נקודה בטוחה בעצמה.")
    ],
    quiz: [
      q("What is the fourth unknown that forces a fourth satellite?", "מהו הנעלם הרביעי שמחייב לוויין רביעי?",
        [["The satellite's clock error", "שגיאת השעון של הלוויין"], ["The receiver's clock error", "שגיאת השעון של המקלט"], ["The ionosphere delay", "העיכוב ביונוספרה"], ["The Earth's rotation", "הסיבוב של כדור הארץ"]], 1,
        "Satellite clock errors are broadcast and corrected. The receiver's cheap clock is unknown and shared by every measurement.", "שגיאות השעון של הלוויינים משודרות ומתוקנות. השעון הזול של המקלט לא ידוע, והוא משותף לכל המדידות."),
      q("All satellites in view are bunched low in the same direction. What happens?", "כל הלוויינים שבטווח מצטופפים נמוך באותו כיוון. מה קורה?",
        [["Nothing, the count is what matters", "כלום, מה שחשוב זה הכמות"], ["High DOP: the same noise gives a much bigger position error", "DOP גבוה: אותו רעש נותן שגיאת מיקום גדולה בהרבה"], ["The receiver can't compute time", "המקלט לא יכול לחשב זמן"], ["Accuracy improves because the signals are similar", "הדיוק משתפר כי האותות דומים"]], 1,
        "Bad geometry dilutes precision. Position error ≈ DOP × range error.", "גיאומטריה גרועה מקלקלת את הדיוק. שגיאת המיקום ≈ DOP כפול שגיאת המרחק."),
      q("A receiver uses GPS and Galileo satellites together. Minimum satellites for a 3D fix?", "מקלט משתמש בלווייני GPS ו-Galileo ביחד. מה המינימום ללוויינים למיקום תלת-ממדי?",
        ["4", "5", "6", "8"], 1,
        "x, y, z, receiver clock, plus one inter-system time offset: 5 unknowns.", "x, y, z, השעון של המקלט, ועוד הפרש זמן אחד בין המערכות: 5 נעלמים."),
      q("What does a large least-squares residual suggest?", "מה מרמז residual גדול ב-least squares?",
        [["Perfect agreement between satellites", "הסכמה מלאה בין הלוויינים"], ["At least one measurement disagrees: a faulty, reflected or fake signal", "לפחות מדידה אחת לא מסתדרת: אות תקול, מוחזר או מזויף"], ["The receiver clock is correct", "השעון של המקלט נכון"], ["Too few satellites", "יש מעט מדי לוויינים"]], 1,
        "This is the basis of RAIM: inconsistency between redundant measurements exposes a bad one.", "זה הבסיס של RAIM: חוסר עקביות בין מדידות עודפות חושף את המדידה הבעייתית.")
    ],
    playground: "trilat",
    related: ["gps-how-it-works", "gps-errors-accuracy", "gnss-jamming-spoofing"]
  });

  /* ================================================================ 3. Coordinates & datums */
  INFRA.lessons.push({
    id: "gps-coordinates-datums", track: "gps", order: 3, icon: "🌐", level: 1, minutes: 10,
    title: t("Coordinates, Datums and Map Projections", "קואורדינטות, Datums והטלות מפה"),
    tldr: t("A GPS fix is latitude, longitude and height on the WGS 84 ellipsoid. Maps flatten that onto a plane (a projection), every country has its own grid (Israel uses ITM), and the order lat,lon vs lon,lat differs between tools. Most location bugs are not GPS bugs: they are a swapped axis, the wrong datum or the wrong height.",
      "מיקום GPS הוא קו רוחב, קו אורך וגובה על האליפסואיד של WGS 84. מפות משטחות את זה למישור (הטלה), לכל מדינה יש רשת משלה (בישראל משתמשים ב-ITM), והסדר lat,lon מול lon,lat משתנה בין כלים. רוב הבאגים במיקום הם לא באגים של GPS: הם ציר שהתהפך, datum לא נכון או גובה לא נכון."),
    intro: t(`<p>The new "stores near me" page goes to staging. You open it, and the map is an empty blue sea. You zoom out and find all forty Tel Aviv stores in the Mediterranean, west of Cyprus. The database is right, the GPS is right, and every number looks reasonable.</p>
<p>Most location bugs are like this one: the measurement is good, and somebody misunderstood the numbers. We'll go through what a coordinate really says: its degrees, the model of the Earth behind them, the flat map, and the order of the numbers. By the end you'll be able to bring those stores home, and to avoid the quieter bugs of the same family.</p>`,
      `<p>הדף החדש "חנויות לידי" עולה ל-staging. אתה פותח אותו, והמפה היא ים כחול וריק. אתה עושה zoom out ומוצא את כל ארבעים החנויות של תל אביב בים התיכון, מערבית לקפריסין. ה-database נכון, ה-GPS נכון, וכל מספר על המסך נראה הגיוני.</p>
<p>רוב הבאגים במיקום נראים ככה: המדידה טובה, ומישהו לא הבין את המספרים. נעבור על מה שקואורדינטה באמת אומרת: המעלות, המודל של כדור הארץ שמאחוריהן, המפה השטוחה, והסדר של המספרים. בסוף תוכל להחזיר את החנויות הביתה, ולהימנע מהבאגים השקטים יותר מאותה משפחה.</p>`),
    analogy: t("Peeling an orange and pressing the peel flat: it tears or stretches somewhere. Every map projection decides where to stretch. Web maps keep angles right and let Greenland look as big as Africa; a national grid keeps one small country almost perfect and doesn't care about the rest of the world.",
      "תקלף תפוז ותנסה ללחוץ את הקליפה שתהיה שטוחה: היא תיקרע או תימתח איפשהו. כל הטלת מפה מחליטה איפה למתוח. מפות ה-web שומרות על זוויות נכונות ונותנות לגרינלנד להיראות גדולה כמו אפריקה; רשת לאומית שומרת על מדינה קטנה אחת כמעט מושלמת, ולא אכפת לה משאר העולם."),
    sections: [
      sec("Latitude and longitude", "קו רוחב וקו אורך",
        `<p><strong>Latitude</strong> is the angle north or south of the equator (-90 to +90). <strong>Longitude</strong> is the angle east or west of the Greenwich meridian (-180 to +180). Tel Aviv is at about <code>32.0853, 34.7818</code>.</p>
<p>How far is one degree on the ground? For latitude it's always about <strong>111 km</strong>. For longitude it depends on where you stand, because the meridians meet at the poles: one degree is 111 km × cos(latitude): 111 km at the equator, about <strong>94 km in Tel Aviv</strong>, and 0 at the poles.</p>
<p>That gives the value of each digit after the decimal point. Compare it with what a phone can really measure:</p>
<table><tr><th>Decimal places</th><th>Precision (latitude)</th><th>Good for</th></tr>
<tr><td>2</td><td>1.1 km</td><td>a city area</td></tr><tr><td>4</td><td>11 m</td><td>a building</td></tr><tr><td>5</td><td>1.1 m</td><td>a phone fix</td></tr><tr><td>6</td><td>11 cm</td><td>survey / RTK</td></tr><tr><td>8+</td><td>about 1 mm or less</td><td>fake precision</td></tr></table>
<p>The type matters too. Use <code>double</code>, or whole numbers in units of 1e-7 degrees. A 32-bit <code>float</code> only keeps about 7 digits in total, so around Israel a value can move only in steps of about 40 cm, and in Japan of more than a meter. That's enough to make vehicles "jitter" on a zoomed-in map.</p>
<p>But these are angles on which shape, exactly?</p>`,
        `<p><strong>קו רוחב</strong> (latitude) הוא הזווית צפונה או דרומה מקו המשווה (בין מינוס 90 לפלוס 90). <strong>קו אורך</strong> (longitude) הוא הזווית מזרחה או מערבה מקו האורך של גריניץ' (בין מינוס 180 לפלוס 180). תל אביב נמצאת בערך ב-<code>32.0853, 34.7818</code>.</p>
<p>אלה זוויות, אז כמה זה מעלה אחת על הקרקע? בקו רוחב התשובה היא תמיד בערך <strong>111 קילומטר</strong>. בקו אורך זה תלוי איפה אתה עומד, כי קווי האורך נפגשים בקטבים. מעלה אחת היא 111 קילומטר כפול cos של קו הרוחב: 111 קילומטר בקו המשווה, בערך <strong>94 קילומטר בתל אביב</strong>, ו-0 בקטבים.</p>
<p>מזה אפשר לחשב כמה שווה כל ספרה אחרי הנקודה. בטבלה, השווה את הדיוק למה שטלפון באמת מסוגל למדוד:</p>
<table><tr><th>ספרות אחרי הנקודה</th><th>דיוק (קו רוחב)</th><th>מתאים ל</th></tr>
<tr><td>2</td><td>1.1 ק"מ</td><td>אזור בעיר</td></tr><tr><td>4</td><td>11 מטר</td><td>בניין</td></tr><tr><td>5</td><td>1.1 מטר</td><td>מיקום מטלפון</td></tr><tr><td>6</td><td>11 ס"מ</td><td>מדידות ו-RTK</td></tr><tr><td>8 ומעלה</td><td>בערך מילימטר או פחות</td><td>דיוק מזויף</td></tr></table>
<p>גם הטיפוס שבו שומרים אותן חשוב. השתמש ב-<code>double</code>, או במספרים שלמים ביחידות של 1e-7 מעלה. <code>float</code> של 32 ביט שומר רק בערך 7 ספרות בסך הכול, ולכן באזור ישראל ערך יכול לזוז רק בקפיצות של בערך 40 ס"מ, וביפן ביותר ממטר. זה מספיק כדי שרכבים "ירעדו" על מפה מוגדלת.</p>
<p>אבל אלה זוויות על איזו צורה, בדיוק?</p>`),
      sec("Datums: which Earth?", "Datums: איזה כדור ארץ?",
        `<p>The Earth isn't a perfect sphere. A <strong>datum</strong> decides what shape we measure on: an ellipsoid (a slightly flattened sphere) and where exactly it sits. GPS uses <strong>WGS 84</strong>, with an equatorial radius of 6,378,137 m, flattened by 1/298.257. Older national datums used other ellipsoids, so the same lat/lon can point to places more than 100 m apart.</p>
<p>The ground also moves. Tectonic plates drift a few centimeters a year (Australia about 7 cm, enough that it shifted its official datum by 1.8 m in 2017). For centimeter-level work you need the datum <em>and</em> the epoch, which is the date the coordinates refer to.</p>
<p><strong>Height</strong> hides the same trap. GPS gives height above the <em>ellipsoid</em>, while maps and pilots use height above <em>mean sea level</em>, a bumpy surface called the geoid. The difference, the geoid undulation, is about +20 m in Israel and from about -106 m to +85 m worldwide. That's the <code>17.9,M</code> field in the GGA sentence from the <a href="#/lesson/gps-how-it-works">first GPS lesson</a>.</p>
<p>So the point is well defined on a curved Earth. The screen, however, is flat.</p>`,
        `<p>כדור הארץ הוא לא כדור מושלם. <strong>Datum</strong> קובע על איזו צורה מודדים: אליפסואיד (כדור קצת פחוס) והמיקום המדויק שלו. GPS משתמש ב-<strong>WGS 84</strong>, עם רדיוס של 6,378,137 מטר בקו המשווה ופחיסות של 1/298.257. datums לאומיים ישנים השתמשו באליפסואידים אחרים, ולכן אותם lat/lon יכולים להצביע על מקומות שרחוקים יותר מ-100 מטר זה מזה.</p>
<p>גם הקרקע זזה. הלוחות הטקטוניים נעים כמה סנטימטרים בשנה. אוסטרליה זזה בערך 7 ס"מ בשנה, מספיק כדי שב-2017 המדינה הזיזה את ה-datum הרשמי שלה ב-1.8 מטר. לעבודה ברמת סנטימטרים צריך את ה-datum <em>וגם</em> את ה-epoch, כלומר התאריך שאליו הקואורדינטות מתייחסות.</p>
<p>ב<strong>גובה</strong> מסתתרת אותה מלכודת. GPS נותן גובה מעל ה<em>אליפסואיד</em>, ומפות וטייסים משתמשים בגובה מעל <em>פני הים הממוצעים</em>, משטח לא אחיד שנקרא geoid. ההפרש ביניהם הוא ה-geoid undulation. בישראל הוא בערך 20 מטר (ה-geoid מעל האליפסואיד), ובעולם הוא נע בין 106 מטר מתחת לאליפסואיד ל-85 מטר מעליו. זה השדה <code>17.9,M</code> במשפט ה-GGA מ<a href="#/lesson/gps-how-it-works">השיעור הראשון על GPS</a>.</p>
<p>עכשיו הנקודה מוגדרת היטב על כדור ארץ מעוגל. אבל המסך שטוח.</p>`),
      sec("Projections: flattening the Earth", "הטלות: לשטח את כדור הארץ",
        `<p>To draw on a flat screen, maps use a <strong>projection</strong>: a formula that turns lat/lon into x/y in meters. Every projection distorts area, angle or distance. Each system has a number, its EPSG code, and these are the four you'll meet:</p>
<table><tr><th>EPSG</th><th>Name</th><th>Where you see it</th></tr>
<tr><td>4326</td><td>WGS 84 lat/lon (degrees, not a projection)</td><td>GPS, GeoJSON, APIs</td></tr>
<tr><td>3857</td><td>Web Mercator</td><td>Google Maps, OpenStreetMap tiles, Leaflet</td></tr>
<tr><td>32636</td><td>UTM zone 36N</td><td>Engineering in Israel and the region (meters)</td></tr>
<tr><td>2039</td><td>Israel TM Grid (ITM)</td><td>Survey of Israel, municipal GIS, govmap</td></tr></table>
<p>Web Mercator keeps angles right, which is good for navigation, but stretches everything toward the poles. So <strong>never measure distance or area in EPSG:3857</strong>. At Israel's latitude a "meter" there is about 0.85 real meters, and in Oslo about 0.5. Use the haversine formula (distance on a sphere), a geography type in the database, or a local projected system such as ITM.</p>
<p>None of this explains the stores in the sea, though. That bug is simpler.</p>`,
        `<p>כדי לצייר על מסך שטוח, מפות משתמשות ב<strong>הטלה</strong> (projection): נוסחה שהופכת lat/lon ל-x/y במטרים. כל הטלה מעוותת שטח, זווית או מרחק. לכל מערכת יש מספר, קוד EPSG, ואלה הארבע שתפגוש:</p>
<table><tr><th>EPSG</th><th>שם</th><th>איפה תראה אותה</th></tr>
<tr><td>4326</td><td>WGS 84 lat/lon (במעלות, לא הטלה)</td><td>GPS, GeoJSON ו-APIs</td></tr>
<tr><td>3857</td><td>Web Mercator</td><td>Google Maps, אריחי OpenStreetMap ו-Leaflet</td></tr>
<tr><td>32636</td><td>UTM zone 36N</td><td>הנדסה בישראל ובאזור (במטרים)</td></tr>
<tr><td>2039</td><td>Israel TM Grid (ITM)</td><td>המרכז למיפוי ישראל, GIS עירוני ו-govmap</td></tr></table>
<p>Web Mercator שומרת על זוויות נכונות, וזה טוב לניווט, אבל מותחת הכול ככל שמתקרבים לקטבים. לכן <strong>אף פעם אל תמדוד מרחק או שטח ב-EPSG:3857</strong>. בקו הרוחב של ישראל "מטר" שם שווה בערך 0.85 מטר אמיתי, ובאוסלו בערך 0.5. במקום זה, השתמש בנוסחת haversine (מרחק על כדור), בטיפוס geography של ה-database, או במערכת מוטלת מקומית כמו ITM.</p>
<p>כל זה עדיין לא מסביר את החנויות שבים. הבאג שלהן פשוט יותר.</p>`),
      sec("lat,lon or lon,lat? The bug everyone ships", "סדר הצירים: הבאג שכולם מעלים לפרודקשן",
        `<p>There is no single convention for which number comes first. People say latitude first, but many tools want x first, and x is the longitude. Look for your own tools in this table:</p>
<table><tr><th>lat, lon (y, x)</th><th>lon, lat (x, y)</th></tr>
<tr><td>Google Maps URLs, most phone APIs, NMEA, spoken coordinates</td><td>GeoJSON (RFC 7946), PostGIS <code>ST_MakePoint</code>, OSRM, Mapbox, Redis <code>GEOADD</code>, WKT <code>POINT(x y)</code></td></tr></table>
<p>Connect one tool from each column and you have the bug. A swapped Tel Aviv store becomes <code>34.78, 32.08</code>. Read as latitude 34.78 and longitude 32.08, that's a legal point in the sea west of Cyprus. Nothing fails, because both numbers are in range. Points in the US are more helpful: they end up in Antarctica or fail validation, because latitude -120 doesn't exist.</p>
<blockquote>⚠️ Production tip: name fields <code>lat</code>/<code>lon</code>, never <code>x</code>/<code>y</code> or <code>coord[0]</code>. Validate ranges on input, and add one test with a point you know well (your office) that asserts the result lands in the right country.</blockquote>
<p>That's what happened to the stores: the database returned lat, lon, and the map read GeoJSON. Swap the order at that one boundary, and they come home. What to remember: when a point is wrong, check its order, datum and height before you blame the GPS. Next: <a href="#/lesson/gps-phone-fix">how a phone gets its position</a>, or <a href="#/lesson/location-platform-scale">a platform that stores millions of points</a>.</p>`,
        `<p>אין מוסכמה אחת איזה מספר בא ראשון. אנשים אומרים קודם קו רוחב, אבל הרבה כלים רוצים קודם x, ו-x הוא קו האורך. חפש את הכלים שלך בטבלה:</p>
<table><tr><th>lat, lon (y, x)</th><th>lon, lat (x, y)</th></tr>
<tr><td>כתובות של Google Maps, רוב ה-APIs בטלפונים, NMEA וקואורדינטות שמקריאים בעל-פה</td><td>GeoJSON (RFC 7946), <code>ST_MakePoint</code> של PostGIS, OSRM, Mapbox, <code>GEOADD</code> של Redis ו-<code>POINT(x y)</code> ב-WKT</td></tr></table>
<p>מספיקה מערכת אחת מכל עמודה כדי ליצור את הבאג. חנות בתל אביב שהתהפכה הופכת ל-<code>34.78, 32.08</code>. כשקוראים את זה כקו רוחב 34.78 וקו אורך 32.08, זו נקודה חוקית בים, מערבית לקפריסין. שום דבר לא נכשל, כי שני המספרים בטווח. נקודות בארה"ב עוזרות יותר: הן מגיעות לאנטארקטיקה או נכשלות בבדיקת תקינות, כי קו רוחב מינוס 120 לא קיים.</p>
<blockquote>⚠️ טיפ לפרודקשן: קרא לשדות <code>lat</code> ו-<code>lon</code>, אף פעם לא <code>x</code> ו-<code>y</code> ולא <code>coord[0]</code>. בדוק טווחים בקלט, והוסף בדיקה אחת עם נקודה שאתה מכיר טוב (המשרד שלך) שמוודאת שהתוצאה נוחתת במדינה הנכונה.</blockquote>
<p>אז זה מה שקרה לחנויות: ה-database החזיר קודם את קו הרוחב, והמפה קראה את הזוג לפי GeoJSON. הופכים את הסדר במעבר האחד הזה, והן חוזרות הביתה. מה לזכור: כשנקודה לא במקום, שאל על הסדר, על ה-datum ועל הגובה לפני שאתה מאשים את ה-GPS. מכאן אפשר להמשיך אל <a href="#/lesson/gps-phone-fix">איך טלפון מקבל את המיקום שלו</a>, או אל <a href="#/lesson/location-platform-scale">פלטפורמת מיקום</a> ששומרת מיליוני נקודות כאלה.</p>`)
    ],
    handsOn: [
      run(`echo "32.0853 34.7818" | cs2cs EPSG:4326 EPSG:2039`,
        "Convert Tel Aviv from GPS lat/lon to the Israeli ITM grid with PROJ. Note: EPSG:4326 in PROJ takes latitude first.",
        "תמיר את תל אביב מ-lat/lon של GPS לרשת ITM הישראלית עם PROJ. שים לב: ב-PROJ, EPSG:4326 מקבל קודם את קו הרוחב."),
      run(`python3 -c "import math; R=6371.0088; a,b=(32.0853,34.7818),(31.7683,35.2137); p=[math.radians(v) for v in a+b]; h=math.sin((p[2]-p[0])/2)**2+math.cos(p[0])*math.cos(p[2])*math.sin((p[3]-p[1])/2)**2; print(round(2*R*math.asin(math.sqrt(h)),1),'km')"`,
        "Haversine distance from Tel Aviv to Jerusalem (about 54 km in a straight line).",
        "מרחק haversine מתל אביב לירושלים (בערך 54 קילומטר בקו ישר)."),
      run("projinfo EPSG:2039 | head -20",
        "See what the ITM definition actually contains: the ellipsoid, the central meridian and the false origin.",
        "תראה מה ההגדרה של ITM מכילה בפועל: האליפסואיד, קו האורך המרכזי ונקודת הראשית המוזזת.")
    ],
    mnemonic: t("GeoJSON goes x-first: longitude leads. If Tel Aviv lands in the sea off Cyprus, you swapped it.", "ב-GeoJSON ה-x הוא ראשון: קו האורך מוביל. אם תל אביב נוחתת בים ליד קפריסין, הפכת את הסדר."),
    pitfalls: [
      t("Measuring distances in Web Mercator meters. They are stretched by 1/cos(latitude): about 18% too long in Israel.",
        "למדוד מרחקים במטרים של Web Mercator. הם מתוחים פי 1 חלקי cos של קו הרוחב: בערך 18% ארוך מדי בישראל."),
      t("Comparing GPS altitude with a map's height. One is above the ellipsoid, the other above sea level: about 20 m apart in Israel.",
        "להשוות גובה מ-GPS לגובה ממפה. אחד הוא מעל האליפסואיד והשני מעל פני הים: בישראל ההפרש בערך 20 מטר."),
      t("Storing 7 decimal digits in a float32. Around Israel the stored values are about 40 cm apart, so the map jitters at high zoom.",
        "לשמור 7 ספרות אחרי הנקודה ב-float32. באזור ישראל יש בערך 40 ס\"מ בין ערך לערך, ולכן המפה רועדת בזום גבוה.")
    ],
    interview: [
      qa("A customer says pins in Israel show up in the sea near Cyprus. Your first guess?", "לקוח אומר שסיכות בישראל מופיעות בים ליד קפריסין. מה הניחוש הראשון שלך?",
        "Swapped axis order: lon,lat read as lat,lon (or the reverse). Israel at 32N 35E becomes 35N 32E, which is the sea west of Cyprus. I'd check every boundary: GeoJSON is lon,lat, Google Maps URLs are lat,lon, PostGIS ST_MakePoint is x,y.",
        "סדר צירים הפוך: lon,lat שנקרא כ-lat,lon (או להפך). ישראל, ב-32 צפון ו-35 מזרח, הופכת ל-35 צפון ו-32 מזרח, וזה בים, מערבית לקפריסין. הייתי בודק כל מעבר בין רכיבים: ב-GeoJSON הסדר הוא lon,lat, בכתובות של Google Maps הוא lat,lon, ו-ST_MakePoint של PostGIS מקבל x,y."),
      qa("How would you compute the distance between two GPS points correctly?", "איך היית מחשב נכון מרחק בין שתי נקודות GPS?",
        "For most apps, haversine on a sphere (error under 0.5%). For survey-grade, Vincenty or Karney's geodesic on WGS 84. In a database, PostGIS geography with ST_Distance. Never Euclidean distance on raw degrees or Web Mercator meters.",
        "לרוב האפליקציות, haversine על כדור (שגיאה מתחת ל-0.5%). לדיוק של מדידות, Vincenty או ה-geodesic של Karney על WGS 84. בתוך database, טיפוס geography של PostGIS עם ST_Distance. אף פעם לא מרחק אוקלידי על מעלות גולמיות או על מטרים של Web Mercator.")
    ],
    quiz: [
      q("What order does GeoJSON use?", "באיזה סדר GeoJSON משתמש?",
        [["lat, lon", "lat, lon"], ["lon, lat", "lon, lat"], ["Either, it's auto-detected", "כל אחד מהם, מזוהה אוטומטית"], ["northing, easting", "northing, easting"]], 1,
        "RFC 7946: positions are [longitude, latitude], x before y.", "RFC 7946: מיקומים הם [longitude, latitude], כלומר x לפני y."),
      q("Roughly how long is one degree of longitude in Tel Aviv (latitude 32°)?", "בערך כמה אורכה מעלה אחת של קו אורך בתל אביב (קו רוחב 32°)?",
        [["111 km", "111 ק\"מ"], ["94 km", "94 ק\"מ"], ["55 km", "55 ק\"מ"], ["32 km", "32 ק\"מ"]], 1,
        "111 km × cos(32°) ≈ 94 km.", "111 ק\"מ כפול cos(32°) ≈ 94 ק\"מ."),
      q("Why is GPS altitude different from the height on a topographic map?", "למה הגובה מ-GPS שונה מהגובה במפה טופוגרפית?",
        [["GPS altitude is always wrong", "הגובה ב-GPS תמיד שגוי"], ["GPS measures above the ellipsoid, maps above sea level (the geoid)", "GPS מודד מעל האליפסואיד, ומפות מעל פני הים (ה-geoid)"], ["Maps use feet", "מפות משתמשות ברגל"], ["Satellites can't measure height", "לוויינים לא יכולים למדוד גובה"]], 1,
        "The geoid undulation (about +20 m in Israel) separates the two.", "ה-geoid undulation (בערך 20 מטר בישראל) הוא ההפרש בין השניים.")
    ],
    related: ["gps-how-it-works", "location-platform-scale", "nav-routing"]
  });

  /* ================================================================ 4. Phone fix */
  INFRA.lessons.push({
    id: "gps-phone-fix", track: "gps", order: 4, icon: "📱", level: 1, minutes: 9,
    title: t("How Your Phone Finds Itself: A-GPS, TTFF and Fused Location", "איך הטלפון מוצא את עצמו: A-GPS, זמן למיקום ראשון ומיקום משולב"),
    tldr: t("A plain GPS receiver needs 30 seconds to many minutes for a first fix, because it must download orbit data at 50 bit/s. Phones cheat: they fetch that data over the internet (A-GPS), start from a rough Wi-Fi or cell position, and blend everything with motion sensors. That's why your blue dot appears in about a second, and why its accuracy circle changes size.",
      "מקלט GPS רגיל צריך בין 30 שניות לכמה דקות עד המיקום הראשון, כי הוא חייב להוריד נתוני מסלול בקצב של 50 ביט לשנייה. טלפונים מרמים: הם מורידים את הנתונים האלה דרך האינטרנט (A-GPS), מתחילים ממיקום גס לפי Wi-Fi או אנטנה סלולרית, ומשלבים הכול עם חיישני תנועה. לכן הנקודה הכחולה מופיעה תוך בערך שנייה, ולכן עיגול הדיוק שלה משנה גודל."),
    intro: t(`<p>Two complaints about your courier app arrive on the same morning. The first: "I open the app and it takes a minute until it finds me". The second: "It empties my battery by lunch". A colleague shrugs: "That's GPS, there's nothing to do".</p>
<p>But the map app on the same phone needs about a second, and doesn't kill the battery. We'll see why a bare receiver is slow, how a phone gets around it, and which settings your app has to choose. By the end you'll have an answer to both complaints.</p>`,
      `<p>באותו בוקר מגיעות שתי תלונות על אפליקציית השליחים שלך. הראשונה: "אני פותח את האפליקציה ולוקח לה דקה למצוא אותי". השנייה: "היא גומרת לי את הסוללה עד הצהריים". קולגה מושך בכתפיים: "זה GPS, אין מה לעשות".</p>
<p>אבל אפליקציית המפות באותו טלפון מוצאת את השליח תוך בערך שנייה, ולא הורגת את הסוללה. נראה למה מקלט לבדו הוא איטי, איך טלפון עוקף את זה, ואילו הגדרות האפליקציה שלך צריכה לבחור. בסוף תהיה לך תשובה לשתי התלונות.</p>`),
    analogy: t("Arriving at a new city without a map: you can walk around reading street signs for half an hour (cold start), or a friend can text you a photo of the map and say \"you're near the train station\" (A-GPS). Same city, same signs, a hundred times faster.",
      "להגיע לעיר חדשה בלי מפה: אפשר להסתובב חצי שעה ולקרוא שלטי רחוב (cold start), או שחבר ישלח לך תמונה של המפה ויגיד \"אתה ליד תחנת הרכבת\" (A-GPS). אותה עיר, אותם שלטים, מהר פי מאה."),
    sections: [
      sec("Cold, warm and hot starts", "שלושה מצבי התחלה של המקלט",
        `<p>The time until the first position is called <strong>TTFF</strong> (time to first fix), and it depends on what the receiver already knows: the <strong>ephemeris</strong> (a satellite's exact orbit) and the <strong>almanac</strong> (a rough map of all the satellites). Compare the first row with the last one:</p>
<table><tr><th>Start</th><th>Knows</th><th>Typical TTFF</th></tr>
<tr><td>Cold</td><td>Nothing: no time, position, almanac or ephemeris</td><td>30 s to several minutes (a full almanac takes 12.5 min)</td></tr>
<tr><td>Warm</td><td>Rough time, position and almanac, but old ephemeris</td><td>about 30 s</td></tr>
<tr><td>Hot</td><td>Valid ephemeris (less than about 4 h old)</td><td>1 to 5 s</td></tr>
<tr><td>A-GPS</td><td>Everything, downloaded from a server</td><td>1 to 5 s, even "cold"</td></tr></table>
<p>The slow part isn't the calculation but the download. Satellites send the navigation message at 50 bit/s, and each one repeats its own ephemeris every 30 s. If a weak signal loses a few bits, the receiver waits for the next round. A phone has a much faster way to download things, and that's the last row.</p>`,
        `<p>הזמן עד המיקום הראשון נקרא <strong>TTFF</strong> (time to first fix), והוא תלוי במה שהמקלט כבר יודע כשהוא מתעורר. שני סוגי נתונים חשובים כאן: ה-<strong>ephemeris</strong>, המסלול המדויק של לוויין אחד, וה-<strong>almanac</strong>, מפה גסה של כל הלוויינים. השווה את השורה הראשונה לאחרונה:</p>
<table><tr><th>התחלה</th><th>מה הוא יודע</th><th>TTFF טיפוסי</th></tr>
<tr><td>Cold</td><td>כלום: לא זמן, לא מיקום, לא almanac ולא ephemeris</td><td>מ-30 שניות ועד כמה דקות (almanac מלא לוקח 12.5 דקות)</td></tr>
<tr><td>Warm</td><td>זמן ומיקום משוערים ו-almanac, אבל ephemeris ישן</td><td>בערך 30 שניות</td></tr>
<tr><td>Hot</td><td>ephemeris בתוקף (פחות מ-4 שעות בערך)</td><td>1 עד 5 שניות</td></tr>
<tr><td>A-GPS</td><td>הכול, אחרי הורדה משרת</td><td>1 עד 5 שניות, גם כשזה "cold"</td></tr></table>
<p>החלק האיטי הוא לא החישוב אלא ההורדה: הלוויינים שולחים את הודעת הניווט בקצב של 50 ביט לשנייה, וכל אחד חוזר על ה-ephemeris שלו כל 30 שניות. כשהאות חלש המקלט יכול לאבד כמה ביטים, ואז הוא מחכה לסיבוב הבא. לטלפון יש דרך הרבה יותר מהירה להוריד דברים, וזו השורה האחרונה.</p>`),
      sec("A-GPS: the internet as a shortcut", "A-GPS: האינטרנט בתור קיצור דרך",
        `<p><strong>Assisted GPS</strong> moves the slow download to the fast network. A server, run by the phone vendor, the chipmaker or the carrier, tracks all the satellites with its own reference stations and sends the phone two kinds of help:</p>
<ul><li>Ephemeris and almanac for every constellation, often <strong>predicted for up to 7 days</strong> ahead (extended ephemeris), so the phone can start fast even offline.</li>
<li>Accurate time and a rough position, from the cell tower or Wi-Fi. The receiver then searches only the codes and Doppler shifts that make sense.</li></ul>
<p>Carriers send this over a protocol called <strong>SUPL</strong> (from OMA, on TCP port 7275, usually over TLS), and phone operating systems also download assistance files over HTTPS. In <em>MS-based</em> mode the phone computes the fix. In <em>MS-assisted</em> mode, used for emergency calls, it sends raw measurements and the server computes it.</p>
<blockquote>💡 Real world: a phone that was off on a long flight lands, and the map takes a minute to find you. The assistance data expired, and the roaming SIM has no data yet. Once data is on, the fix is instant.</blockquote>
<p>That may explain the first complaint: a courier with no data connection gets a real cold start. But the blue dot often appears even before the satellites answer, so something else is helping.</p>`,
        `<p><strong>Assisted GPS</strong> מעביר את ההורדה האיטית לרשת המהירה. שרת, של יצרן הטלפון, יצרן השבב או הספק הסלולרי, עוקב אחרי כל הלוויינים בעזרת תחנות ייחוס משלו, ושולח לטלפון שני סוגי עזרה:</p>
<ul><li>ephemeris ו-almanac לכל מערכות הלוויינים, לעתים קרובות <strong>חזויים עד 7 ימים קדימה</strong> (extended ephemeris), כדי שהטלפון יוכל להתחיל מהר גם בלי רשת.</li>
<li>זמן מדויק ומיקום גס, מהאנטנה הסלולרית או מ-Wi-Fi. בעזרתם המקלט מחפש רק את הקודים ואת סטיות ה-Doppler שהגיוניים.</li></ul>
<p>ספקים סלולריים שולחים את זה בפרוטוקול שנקרא <strong>SUPL</strong> (של OMA, ב-TCP port 7275, בדרך כלל מעל TLS), ומערכות ההפעלה של הטלפונים גם מורידות קבצי עזר ב-HTTPS. במצב <em>MS-based</em> הטלפון מחשב את המיקום בעצמו. במצב <em>MS-assisted</em> הוא שולח מדידות גולמיות והשרת מחשב, וזה משמש לשיחות חירום.</p>
<blockquote>💡 מהשטח: טלפון שהיה כבוי בטיסה ארוכה נוחת, ולמפה לוקח דקה למצוא אותך. נתוני העזר פגו, וה-SIM ב-roaming עוד בלי data. ברגע שיש data, המיקום מגיע מיד.</blockquote>
<p>אולי זה ההסבר לתלונה הראשונה: שליח בלי חיבור data מקבל cold start אמיתי. אבל הנקודה הכחולה מופיעה הרבה פעמים עוד לפני שהלוויינים עונים, אז יש עוד מישהו שעוזר.</p>`),
      sec("Fused location: GPS is just one input", "Fused location: GPS הוא רק קלט אחד",
        `<p>Apps rarely talk to the GNSS chip (the satellite receiver) directly. They ask the operating system, and it <em>fuses</em> several sources into one position. Look at which ones work indoors, and what they cost in power:</p>
<table><tr><th>Source</th><th>Accuracy</th><th>Power</th><th>Works indoors</th></tr>
<tr><td>GNSS</td><td>3 to 5 m open sky, 10 to 50 m in a city</td><td>High</td><td>No</td></tr>
<tr><td>Wi-Fi (known access points)</td><td>10 to 40 m</td><td>Low</td><td>Yes</td></tr>
<tr><td>Cell towers</td><td>100 m to several km</td><td>Very low</td><td>Yes</td></tr>
<tr><td>Motion sensors (accelerometer, gyro, barometer)</td><td>Relative only, drifts</td><td>Very low</td><td>Yes</td></tr></table>
<p>How can Wi-Fi know where you are? The vendor has a database that maps access point MAC addresses (BSSIDs) to locations, collected from millions of phones that saw those networks while they also had GPS.</p>
<p>On Android the service is the <strong>Fused Location Provider</strong>, and on iOS it's <strong>Core Location</strong>. You choose a priority (high accuracy, balanced, low power) and an interval, and the OS decides which radios to turn on.</p>
<p>Every position comes with an <code>accuracy</code>, which is a radius and not a promise. On Android it's the 68% confidence circle, so about a third of the real positions fall <em>outside</em> it.</p>
<p>The power column brings us to the second complaint.</p>`,
        `<p>אפליקציות כמעט אף פעם לא מדברות ישירות עם שבב ה-GNSS (מקלט הלוויינים). הן מבקשות ממערכת ההפעלה, והיא <em>משלבת</em> (fuses) כמה מקורות למיקום אחד. שים לב מי מהם עובד בתוך מבנה, וכמה חשמל הוא עולה:</p>
<table><tr><th>מקור</th><th>דיוק</th><th>צריכת חשמל</th><th>עובד בתוך מבנה</th></tr>
<tr><td>GNSS</td><td>3 עד 5 מטר בשמיים פתוחים, 10 עד 50 מטר בעיר</td><td>גבוהה</td><td>לא</td></tr>
<tr><td>Wi-Fi (נקודות גישה מוכרות)</td><td>10 עד 40 מטר</td><td>נמוכה</td><td>כן</td></tr>
<tr><td>אנטנות סלולריות</td><td>מ-100 מטר ועד כמה קילומטרים</td><td>נמוכה מאוד</td><td>כן</td></tr>
<tr><td>חיישני תנועה (מד תאוצה, gyro, ברומטר)</td><td>יחסי בלבד, נסחף</td><td>נמוכה מאוד</td><td>כן</td></tr></table>
<p>איך Wi-Fi יכול לדעת איפה אתה? ליצרן יש database שממפה כתובות MAC של נקודות גישה (BSSIDs) למיקומים. הוא נאסף ממיליוני טלפונים שראו את הרשתות האלה בזמן שהיה להם גם GPS.</p>
<p>ב-Android השירות הזה הוא ה-<strong>Fused Location Provider</strong>, וב-iOS הוא <strong>Core Location</strong>. אתה בוחר עדיפות (דיוק גבוה, מאוזן, חיסכון בחשמל) ותדירות, ומערכת ההפעלה מחליטה אילו רכיבי רדיו להדליק.</p>
<p>כל מיקום מגיע עם <code>accuracy</code>, וזה רדיוס ולא הבטחה. ב-Android זה עיגול של 68% ביטחון, כלומר בערך שליש מהמיקומים האמיתיים נופלים <em>מחוץ</em> לו.</p>
<p>עמודת החשמל בטבלה מביאה אותנו לתלונה השנייה.</p>`),
      sec("Battery: the real product constraint", "סוללה: המגבלה האמיתית של המוצר",
        `<p>A GNSS receiver that tracks continuously can use tens of milliwatts, and waking the CPU and the radio to upload each fix costs even more. A delivery or fitness app that asks for high accuracy every second can drain a battery in a few hours. Four decisions prevent that:</p>
<ul><li><strong>Match the interval to the need.</strong> Turn-by-turn navigation wants a fix every second. A courier map is fine with 5 to 15 s. "Which city am I in" needs one every few minutes, in low-power mode.</li>
<li><strong>Batch.</strong> Let the OS collect fixes and deliver them together every few minutes (<code>setMaxUpdateDelayMillis</code> on Android).</li>
<li><strong>Use geofences instead of polling.</strong> You define an area, and the OS wakes you only when the device enters or leaves it.</li>
<li><strong>Respect the background limits.</strong> Android and iOS both throttle background location heavily and show the user a permission prompt. Design for it from the start.</li></ul>
<p>Now both complaints have answers. For the slow start: show the rough Wi-Fi or cell position at once, and let its circle shrink when the satellites answer. For the battery: ask every 5 to 15 s during a delivery, and never when the shift is over.</p>
<p>What to remember: a receiver is slow because of a download, and a phone is fast because it gets that data elsewhere. Continue with <a href="#/lesson/gps-errors-accuracy">why the circle stays large in the city</a>, or with <a href="#/lesson/nav-dead-reckoning">what happens in a tunnel</a>.</p>`,
        `<p>מקלט GNSS שעוקב ברציפות יכול לצרוך עשרות מיליוואט, ולהעיר את המעבד ואת הרדיו כדי להעלות כל מיקום עולה עוד יותר. אפליקציית משלוחים או ספורט שמבקשת דיוק גבוה כל שנייה יכולה לרוקן סוללה תוך כמה שעות. ארבע החלטות שומרות על זה בשליטה:</p>
<ul><li><strong>התאם את התדירות לצורך.</strong> ניווט פנייה-אחר-פנייה צריך מיקום כל שנייה. מפה של שליח מסתדרת עם 5 עד 15 שניות. "באיזו עיר אני" צריך מיקום פעם בכמה דקות, במצב חיסכון בחשמל.</li>
<li><strong>Batching.</strong> תן למערכת ההפעלה לאסוף מיקומים ולמסור אותם יחד כל כמה דקות (ב-Android עם <code>setMaxUpdateDelayMillis</code>).</li>
<li><strong>Geofences במקום polling.</strong> אתה מגדיר אזור, ומערכת ההפעלה מעירה אותך רק כשהמכשיר נכנס אליו או יוצא ממנו.</li>
<li><strong>כבד את מגבלות הרקע.</strong> גם Android וגם iOS מגבילים מאוד מיקום ברקע ומציגים למשתמש בקשת הרשאה. תכנן את זה מההתחלה.</li></ul>
<p>עכשיו יש תשובה לשתי התלונות. להתחלה האיטית: הצג מיד את המיקום הגס מ-Wi-Fi או מהאנטנה הסלולרית יחד עם העיגול שלו, ותן לו להתכווץ כשהלוויינים עונים. לסוללה: בקש מיקום כל 5 עד 15 שניות בזמן משלוח, ואף פעם לא אחרי המשמרת.</p>
<p>מה לזכור: המקלט איטי בגלל הורדה, והטלפון מהיר כי הוא מביא את הנתונים האלה ממקום אחר. המשך אל <a href="#/lesson/gps-errors-accuracy">למה העיגול נשאר גדול בעיר</a>, או אל <a href="#/lesson/nav-dead-reckoning">מה קורה בתוך מנהרה</a>.</p>`)
    ],
    handsOn: [
      run(`adb shell dumpsys location | grep -iE "last location|gnss|fused" | head -20`,
        "On an Android phone with USB debugging: see the last fix from each provider and what the GNSS engine is doing.",
        "בטלפון Android עם USB debugging: תראה את המיקום האחרון מכל ספק, ומה מנוע ה-GNSS עושה."),
      run(`gpspipe -r | grep -m 20 -E '^\\$G[PLANB]GSV'`,
        "Watch the satellite list fill in after you power a USB receiver: GP = GPS, GL = GLONASS, GA = Galileo, GB = BeiDou. A cold start shows signal strength before positions.",
        "תסתכל איך רשימת הלוויינים מתמלאת אחרי שאתה מדליק מקלט USB: GP הוא GPS, GL הוא GLONASS, GA הוא Galileo ו-GB הוא BeiDou. ב-cold start רואים עוצמות אות לפני שיש מיקום."),
      run(`gpsctl -x '\\xB5\\x62\\x06\\x04\\x04\\x00\\xFF\\xFF\\x02\\x00' /dev/ttyACM0`,
        "u-blox receivers only: send a cold-start command (UBX-CFG-RST) and time how long the next fix takes. Compare with a hot start.",
        "רק במקלטי u-blox: תשלח פקודת cold start (UBX-CFG-RST) ותמדוד כמה זמן לוקח עד המיקום הבא. תשווה ל-hot start.")
    ],
    mnemonic: t("Cold reads the sky, A-GPS downloads it.", "Cold קורא את השמיים, A-GPS מוריד אותם."),
    pitfalls: [
      t("Treating the accuracy radius as a guarantee. It's a 68% circle on Android; one fix in three is outside it. Show it as a circle, and don't trigger geofences off a single fix.",
        "להתייחס לרדיוס הדיוק כאל התחייבות. ב-Android זה עיגול של 68%; מיקום אחד מכל שלושה נמצא מחוץ לו. תציג אותו כעיגול, ואל תפעיל geofence על סמך מיקום בודד."),
      t("Asking for high accuracy every second in the background. The OS will throttle you, the user will uninstall you, or both.",
        "לבקש דיוק גבוה כל שנייה ברקע. מערכת ההפעלה תגביל אותך, המשתמש ימחק אותך, או שניהם."),
      t("Assuming the first fix is good. The first fixes after a cold start often come from Wi-Fi or cell, 100 m+ off. Wait for the accuracy to settle before you record a start point.",
        "להניח שהמיקום הראשון טוב. המיקומים הראשונים אחרי cold start מגיעים לעתים קרובות מ-Wi-Fi או מאנטנה סלולרית, ורחוקים יותר מ-100 מטר. תחכה שהדיוק יתייצב לפני שאתה רושם נקודת התחלה.")
    ],
    interview: [
      qa("Why does a phone get a fix in 2 seconds when a standalone GPS takes a minute?", "למה טלפון מקבל מיקום תוך 2 שניות כשמקלט GPS עצמאי לוקח דקה?",
        "A-GPS: the phone downloads ephemeris, almanac, time and a rough position over the network instead of decoding them at 50 bit/s from the sky. With a rough position and time, it only searches the codes and Doppler bins that are plausible.",
        "A-GPS: הטלפון מוריד ephemeris, almanac, זמן ומיקום משוער דרך הרשת, במקום לפענח אותם מהשמיים בקצב של 50 ביט לשנייה. עם מיקום וזמן משוערים, הוא מחפש רק את הקודים ואת תחומי ה-Doppler שהגיוניים."),
      qa("You're building a courier-tracking app. How do you choose location settings?", "אתה בונה אפליקציה למעקב אחרי שליחים. איך תבחר את הגדרות המיקום?",
        "Balanced priority with a 5 to 15 s interval while on a job, batching when the screen is off, a high-accuracy burst near the pickup and drop-off points (or a geofence), and nothing when off shift. Upload accuracy, speed and the time of the fix with each point, and filter on the server.",
        "עדיפות מאוזנת עם תדירות של 5 עד 15 שניות בזמן משלוח, batching כשהמסך כבוי, פרץ של דיוק גבוה ליד נקודות האיסוף והמסירה (או geofence), וכלום מחוץ למשמרת. עם כל נקודה מעלים את הדיוק, המהירות וזמן המיקום, ומסננים בצד השרת.")
    ],
    quiz: [
      q("What makes a cold start slow?", "מה הופך cold start לאיטי?",
        [["Satellites are far", "הלוויינים רחוקים"], ["The orbit data comes at only 50 bit/s and must be decoded first", "נתוני המסלול מגיעים בקצב של 50 ביט לשנייה בלבד וצריך לפענח אותם קודם"], ["The receiver must register with the satellites", "המקלט צריך להירשם אצל הלוויינים"], ["The CPU is in power-save mode", "המעבד במצב חיסכון בחשמל"]], 1,
        "Without ephemeris the receiver can't compute satellite positions, and downloading it from the sky is slow.", "בלי ephemeris המקלט לא יכול לחשב איפה הלוויינים, והורדה שלו מהשמיים איטית."),
      q("Android reports accuracy = 10 m. What does that mean?", "Android מדווח accuracy = 10 מטר. מה זה אומר?",
        [["The fix is always within 10 m", "המיקום תמיד בטווח 10 מטר"], ["About 68% chance the true position is within 10 m", "בערך 68% סיכוי שהמיקום האמיתי בטווח 10 מטר"], ["The receiver saw 10 satellites", "המקלט ראה 10 לוויינים"], ["The fix is 10 m off", "המיקום טועה ב-10 מטר"]], 1,
        "Android's accuracy is the radius of a 68% confidence circle.", "ה-accuracy של Android הוא הרדיוס של עיגול עם 68% ביטחון."),
      q("How does Wi-Fi positioning work without GPS?", "איך מיקום לפי Wi-Fi עובד בלי GPS?",
        [["Routers broadcast their GPS position", "נתבים משדרים את מיקום ה-GPS שלהם"], ["A vendor database maps access point MACs to locations, crowd-sourced from phones", "database של היצרן ממפה כתובות MAC של נקודות גישה למיקומים, שנאסף מטלפונים"], ["It measures distance to the ISP", "הוא מודד מרחק לספק האינטרנט"], ["From the IP address only", "רק מכתובת ה-IP"]], 1,
        "Phones with GPS report the BSSIDs they see; later, seeing the same BSSIDs places you without GPS.", "טלפונים עם GPS מדווחים על ה-BSSIDs שהם רואים; אחר כך, כשרואים את אותם BSSIDs, אפשר למקם אותך בלי GPS.")
    ],
    related: ["gps-how-it-works", "gps-errors-accuracy", "nav-dead-reckoning"]
  });

  /* ================================================================ 5. Errors & accuracy */
  INFRA.lessons.push({
    id: "gps-errors-accuracy", track: "gps", order: 5, icon: "🎯", level: 2, minutes: 10,
    title: t("Why GPS Is Off by 5 m (or 50): Errors and Accuracy", "למה GPS טועה ב-5 מטר (או ב-50): שגיאות ודיוק"),
    tldr: t("A fix is wrong by the sum of many small delays: the ionosphere, the troposphere, satellite clock and orbit errors, receiver noise and, in cities, reflections off buildings (multipath). Geometry (DOP) multiplies them. Two frequencies cancel most of the ionosphere, which is why modern dual-band phones do much better downtown.",
      "מיקום טועה בסכום של הרבה עיכובים קטנים: היונוספרה, הטרופוספרה, שגיאות בשעון ובמסלול של הלוויין, רעש במקלט, ובעיר גם החזרות מבניינים (multipath). הגיאומטריה (DOP) מכפילה אותם. שני תדרים מבטלים את רוב השגיאה של היונוספרה, ולכן טלפונים מודרניים עם שני תדרים עובדים הרבה יותר טוב במרכז העיר."),
    intro: t(`<p>In the suburbs, your taxi app's pickup pins are almost perfect. Downtown, riders keep calling the driver: "I'm on the other side of the street". Somebody suggests averaging a few fixes before placing the pin. You try it, and now the pin is wonderfully stable, on the wrong side of the street.</p>
<p>To see why, we need to know where the error comes from. We'll add up its sources, look closely at the one that lives between tall buildings, and see what a second frequency fixes. By the end you'll also know how to read "accurate to 3 m" on a data sheet.</p>`,
      `<p>בפרברים, נקודות האיסוף באפליקציית המוניות שלך כמעט מושלמות. במרכז העיר, נוסעים מתקשרים שוב ושוב לנהג: "אני בצד השני של הרחוב". מישהו מציע למצע כמה מיקומים לפני שמציבים את הסיכה. אתה מנסה, ועכשיו הסיכה יציבה להפליא, בצד הלא נכון של הרחוב.</p>
<p>כדי להבין למה, צריך לדעת מאיפה השגיאה מגיעה. נחבר את המקורות שלה, נסתכל מקרוב על זה שגר בין בניינים גבוהים, ונראה מה תדר שני מתקן. בסוף תדע גם איך לקרוא "דיוק של 3 מטר" במפרט.</p>`),
    analogy: t("Timing a shout across a valley: the air is thicker in some places (atmosphere), your stopwatch is a bit slow (clock), the friend isn't exactly where you think (orbit), and sometimes you hear the echo off a cliff before you hear the real voice (multipath). Each is small. Add them up, and you're meters off.",
      "למדוד זמן של צעקה מעבר לעמק: האוויר סמיך יותר בחלק מהמקומות (אטמוספרה), שעון העצר שלך קצת איטי (שעון), החבר לא בדיוק איפה שאתה חושב (מסלול), ולפעמים אתה שומע את ההד מהצוק לפני הקול האמיתי (multipath). כל אחד מהם קטן. תחבר אותם, ואתה טועה במטרים."),
    sections: [
      sec("The error budget", "תקציב השגיאות",
        `<p>Several small things spoil the distance that a receiver measures to each satellite. These are typical errors (one standard deviation) with one frequency. Look for the line that changes most between a field and a city:</p>
<table><tr><th>Source</th><th>Typical error</th><th>Fixed by</th></tr>
<tr><td>Ionosphere (charged upper atmosphere)</td><td>2 to 10 m, much more in solar storms</td><td>A broadcast model removes about half; a second frequency removes most</td></tr>
<tr><td>Troposphere (weather, humidity)</td><td>about 2.4 m straight up, more at low elevation, mostly modeled</td><td>Models; skip satellites below 10 to 15°</td></tr>
<tr><td>Satellite clock and orbit</td><td>under 1 m today</td><td>Control segment; precise products for PPP</td></tr>
<tr><td>Multipath (reflections)</td><td>0.5 m in the open, 10 to 100 m in an urban canyon</td><td>Antenna design, dual-frequency, 3D city models, sensor fusion</td></tr>
<tr><td>Receiver noise</td><td>0.1 to 1 m</td><td>Better chips, averaging</td></tr></table>
<p>Combine them (root sum of squares) and you get one range error, the <strong>UERE</strong>. Multiply it by DOP, the factor for how well the satellites are spread, and you get the position error. The official GPS standard promises 95% of fixes within about 8 m horizontally as a global average, not counting your local conditions. A smartphone in open sky usually lands within <strong>about 5 m</strong>.</p>
<p>The line that jumps is multipath, from half a meter to 100. That's our downtown.</p>`,
        `<p>כמה דברים קטנים מקלקלים את המרחק שמקלט מודד לכל לוויין. אלה שגיאות טיפוסיות (סטיית תקן אחת) עם תדר אחד. חפש את השורה שמשתנה הכי הרבה בין שדה פתוח לעיר:</p>
<table><tr><th>מקור</th><th>שגיאה טיפוסית</th><th>מה מתקן</th></tr>
<tr><td>יונוספרה (השכבה הטעונה באטמוספרה העליונה)</td><td>2 עד 10 מטר, והרבה יותר בסערות שמש</td><td>מודל שמשודר מוריד בערך חצי; תדר שני מוריד את רובה</td></tr>
<tr><td>טרופוספרה (מזג אוויר, לחות)</td><td>בערך 2.4 מטר ישר למעלה, יותר בזווית נמוכה, ורובה מתוקנת במודל</td><td>מודלים; לוותר על לוויינים מתחת ל-10 עד 15 מעלות</td></tr>
<tr><td>השעון והמסלול של הלוויין</td><td>פחות ממטר היום</td><td>מקטע הבקרה; מוצרים מדויקים עבור PPP</td></tr>
<tr><td>Multipath (החזרות)</td><td>חצי מטר בשטח פתוח, 10 עד 100 מטר ברחוב צר בין בניינים</td><td>תכנון אנטנה, שני תדרים, מודלים תלת-ממדיים של העיר ושילוב חיישנים</td></tr>
<tr><td>רעש במקלט</td><td>0.1 עד 1 מטר</td><td>שבבים טובים יותר, מיצוע</td></tr></table>
<p>מחברים אותם (שורש סכום הריבועים) ומקבלים שגיאת מרחק אחת, ה-<strong>UERE</strong>. מכפילים אותה ב-DOP, המקדם שאומר כמה טוב הלוויינים מפוזרים, ומקבלים את שגיאת המיקום. התקן הרשמי של GPS מבטיח ש-95% מהמיקומים יהיו בטווח של בערך 8 מטר אופקית בממוצע עולמי, בלי לספור את התנאים אצלך. סמארטפון בשמיים פתוחים נוחת בדרך כלל בטווח של <strong>בערך 5 מטר</strong>.</p>
<p>השורה שקופצת היא multipath, מחצי מטר עד 100. זה מרכז העיר שלנו.</p>`),
      sec("Urban canyons and multipath", "רחובות צרים ו-multipath",
        `<p>Between tall buildings, the direct line to many satellites is blocked, and what reaches you is a <strong>reflection</strong> off a glass wall. A reflection travels further, so the measured distance (the pseudorange) is too long. The fix is pushed away from the building, often to the other side of the street or into a block.</p>
<p>The worst case is called <strong>NLOS</strong> (non-line-of-sight): only the reflection arrives, and the error is tens of meters with no warning. The geometry doesn't help either. The satellites you can still see are all along the street's axis, so DOP is bad across the street, exactly the direction that decides which sidewalk you're on.</p>
<p>On a map it looks like this: a runner's track zig-zags between parallel streets, or a pickup pin sits on the wrong side of the road.</p>
<p>Modern phones fight it in three ways. They use a second frequency, because L5/E5a has a sharper code that resists multipath. They use <strong>3D mapping aided</strong> positioning, where the vendor knows the buildings and predicts which satellites are blocked. And they fuse the result with Wi-Fi and motion sensors.</p>
<p>The second frequency was actually built for another line in the table, the ionosphere.</p>`,
        `<p>בין בניינים גבוהים הקו הישיר להרבה לוויינים חסום, ומה שמגיע אליך הוא <strong>החזרה</strong> מקיר זכוכית. ההחזרה עוברת דרך ארוכה יותר, ולכן המרחק שנמדד (ה-pseudorange) ארוך מדי. המיקום נדחף הרחק מהבניין, הרבה פעמים לצד השני של הרחוב או לתוך בלוק בניינים.</p>
<p>המקרה הגרוע נקרא <strong>NLOS</strong> (non-line-of-sight): מגיעה רק ההחזרה, והשגיאה היא עשרות מטרים, בלי שום אזהרה. גם הגיאומטריה לא עוזרת. הלוויינים שעוד רואים נמצאים כולם לאורך ציר הרחוב, ולכן ה-DOP לרוחב הרחוב גרוע, וזה בדיוק הכיוון שקובע על איזו מדרכה אתה עומד.</p>
<p>על מפה זה נראה ככה: מסלול של רץ קופץ בזיגזג בין רחובות מקבילים, או שסיכה של נקודת איסוף נמצאת בצד הלא נכון של הכביש.</p>
<p>טלפונים מודרניים נלחמים בזה בשלוש דרכים. הם משתמשים בתדר שני, כי ל-L5/E5a יש קוד חד יותר שעמיד יותר ל-multipath. הם משתמשים במיקום <strong>בעזרת מיפוי תלת-ממדי</strong>, שבו היצרן מכיר את הבניינים וחוזה אילו לוויינים חסומים. והם משלבים את התוצאה עם Wi-Fi ועם חיישני תנועה.</p>
<p>את התדר השני בנו בעצם בשביל שורה אחרת בטבלה, היונוספרה.</p>`),
      sec("Dual frequency: cancelling the ionosphere", "שני תדרים: לבטל את היונוספרה",
        `<p>The ionosphere delays a signal by an amount proportional to <strong>1/f²</strong>, where f is the frequency, so a lower frequency is delayed more. Measure the same satellite on two frequencies, and the difference between them reveals the delay. In this formula P1 and P2 are the two measured distances:</p>
<pre>P_IF = (f1² · P1 − f2² · P2) / (f1² − f2²)     # "ionosphere-free" combination</pre>
<p>The result removes over 99% of the ionospheric error, the biggest single term in open sky. It's why survey receivers have long been dual-frequency, and why phones since about 2018 with L1 + L5 (GPS) and E1 + E5a (Galileo) do noticeably better.</p>
<p>There's a cost. The combination amplifies noise about 3×, so it works best with clean, strong signals. It pays off most in strong solar storms, when single-frequency users can see errors of tens of meters and dual-frequency users barely notice.</p>
<p>So a dual-band phone is better. How much better? Those numbers are easy to misread.</p>`,
        `<p>היונוספרה מעכבת את האות בכמות שפרופורציונלית ל-<strong>1/f²</strong>, כש-f הוא התדר, ולכן תדר נמוך מתעכב יותר. מודדים את אותו לוויין בשני תדרים, וההפרש ביניהם מגלה מה העיכוב. בנוסחה הזאת P1 ו-P2 הם שני המרחקים שנמדדו:</p>
<pre>P_IF = (f1² · P1 − f2² · P2) / (f1² − f2²)     # "ionosphere-free" combination</pre>
<p>התוצאה מורידה יותר מ-99% מהשגיאה של היונוספרה, הגורם הבודד הגדול ביותר בשמיים פתוחים. בגלל זה מקלטי מדידה עובדים כבר מזמן עם שני תדרים, ובגלל זה טלפונים משנת 2018 בערך עם L1 ו-L5 (ב-GPS), ועם E1 ו-E5a (ב-Galileo), טובים יותר באופן מורגש.</p>
<p>יש לזה מחיר. השילוב מגדיל את הרעש פי 3 בערך, ולכן הוא עובד הכי טוב כשהאותות נקיים וחזקים. הוא משתלם במיוחד בסערות שמש חזקות, כשמשתמשים עם תדר אחד יכולים לראות שגיאות של עשרות מטרים, ומשתמשים עם שני תדרים כמעט לא מרגישים.</p>
<p>אז טלפון עם שני תדרים טוב יותר. כמה יותר? את המספרים האלה קל לקרוא לא נכון.</p>`),
      sec("Reading accuracy numbers honestly", "לקרוא מספרי דיוק ביושר",
        `<p>"Accurate to 3 m" means nothing until you know how many of the fixes it covers. The same receiver has three honest numbers, and the last column shows how far apart they are:</p>
<table><tr><th>Metric</th><th>Meaning</th><th>Relative size</th></tr>
<tr><td>CEP / 50%</td><td>Half of the fixes fall inside</td><td>1×</td></tr>
<tr><td>1σ / RMS / 68%</td><td>Android's "accuracy"</td><td>about 1.2×</td></tr>
<tr><td>95% (2DRMS ≈ 98%)</td><td>Aviation and the GPS standard</td><td>about 2 to 2.5×</td></tr></table>
<p>So a chip sold as "2.5 m CEP" may be 6 m at 95%, and that's in open sky. In a product, measure your own distribution. Log fixes at a surveyed point for a day, or compare against an RTK receiver as ground truth, and report p50 and p95, as you would for latency.</p>
<blockquote>⚠️ Precision is not accuracy. A fix can be very stable (precise) and still 20 m off (inaccurate) if it locked onto a reflection. Averaging helps with noise, never with a bias.</blockquote>
<p>And that's what happened to the pickup pin. Averaging removed the noise and kept the reflection. What helps is information from another source: snap the pin to the road and to the side that fits the direction of travel, use Wi-Fi, and let the rider move it. What to remember: noise shrinks with averaging, a reflection doesn't. Next, see <a href="#/lesson/nav-map-matching-eta">how a navigator snaps you to a road</a>, or <a href="#/lesson/gnss-rtk-ppp">how to reach centimeters</a>.</p>`,
        `<p>"מדויק ל-3 מטר" לא אומר כלום עד שיודעים כמה מהמיקומים זה מכסה. לאותו מקלט יש שלושה מספרים נכונים, והעמודה האחרונה מראה כמה הם רחוקים זה מזה:</p>
<table><tr><th>מדד</th><th>משמעות</th><th>גודל יחסי</th></tr>
<tr><td>CEP / 50%</td><td>חצי מהמיקומים נופלים בפנים</td><td>1×</td></tr>
<tr><td>1σ / RMS / 68%</td><td>ה-"accuracy" של Android</td><td>בערך 1.2×</td></tr>
<tr><td>95% (או 2DRMS, בערך 98%)</td><td>תעופה והתקן של GPS</td><td>בערך 2 עד 2.5×</td></tr></table>
<p>כלומר, שבב שנמכר כ-"2.5 m CEP" יכול להיות 6 מטר ב-95%, וזה בשמיים פתוחים. במוצר, מדוד את ההתפלגות שלך. אסוף מיקומים בנקודה ממופה במשך יום, או השווה מול מקלט RTK כאמת מידה, ודווח p50 ו-p95, כמו שהיית עושה עם latency.</p>
<blockquote>⚠️ יציבות היא לא דיוק. מיקום יכול להיות יציב מאוד (precise) ועדיין לטעות ב-20 מטר (inaccurate) אם הוא ננעל על החזרה. מיצוע עוזר נגד רעש, אף פעם לא נגד הטיה קבועה.</blockquote>
<p>וזה מה שקרה לסיכת האיסוף. המיצוע הסיר את הרעש והשאיר את ההחזרה. מה שעוזר הוא מידע ממקור אחר: להצמיד את הסיכה לכביש ולצד שמתאים לכיוון הנסיעה, להשתמש ב-Wi-Fi, ולתת לנוסע להזיז אותה. מה לזכור: רעש קטן עם מיצוע, החזרה לא. מכאן אפשר להמשיך אל <a href="#/lesson/nav-map-matching-eta">איך אפליקציית ניווט מצמידה אותך לכביש</a>, או אל <a href="#/lesson/gnss-rtk-ppp">איך מגיעים לסנטימטרים</a>.</p>`)
    ],
    handsOn: [
      run(`gpspipe -w -n 300 | grep TPV | python3 -c "import sys,json,math,statistics as s; P=[json.loads(l) for l in sys.stdin]; P=[p for p in P if 'lat' in p]; la=s.mean(p['lat'] for p in P); lo=s.mean(p['lon'] for p in P); d=sorted(math.hypot((p['lat']-la)*111320,(p['lon']-lo)*111320*math.cos(math.radians(la))) for p in P); print('p50 %.1f m  p95 %.1f m' % (d[len(d)//2], d[int(len(d)*.95)]))"`,
        "Leave a receiver still for 5 minutes and measure your own p50 and p95 scatter around the mean.",
        "תשאיר מקלט במקום אחד ל-5 דקות ותמדוד את הפיזור שלך, p50 ו-p95, סביב הממוצע."),
      run(`gpspipe -w | grep -m3 SKY | python3 -c "import sys,json; [print([(s['PRN'],s.get('el'),s.get('ss'),s.get('used')) for s in json.loads(l)['satellites']]) for l in sys.stdin]"`,
        "List each satellite's elevation, signal strength (C/N0 in dB-Hz) and whether it's used. Low elevation and weak signal often go together.",
        "תציג לכל לוויין את הזווית שלו, את עוצמת האות (C/N0 ב-dB-Hz) ואם הוא בשימוש. זווית נמוכה ואות חלש הולכים הרבה פעמים יחד."),
      run(`python3 -c "f1,f2=1575.42e6,1176.45e6; k=f1**2/(f1**2-f2**2); print('iono-free weights:', round(k,3), round(1-k,3))"`,
        "Compute the ionosphere-free weights for L1 and L5. The big weights are why noise grows about 3×.",
        "תחשב את המשקלים של השילוב שמבטל את היונוספרה עבור L1 ו-L5. המשקלים הגדולים הם הסיבה שהרעש גדל בערך פי 3.")
    ],
    mnemonic: t("Error = DOP × UERE. Geometry multiplies, the sky adds.", "שגיאה = DOP כפול UERE. הגיאומטריה מכפילה, השמיים מוסיפים."),
    pitfalls: [
      t("Averaging fixes to remove multipath. Multipath is a bias while you stand in one place, not noise. Averaging makes a wrong answer look confident.",
        "למצע מיקומים כדי להיפטר מ-multipath. כל עוד אתה עומד באותו מקום, multipath הוא הטיה ולא רעש. מיצוע הופך תשובה שגויה לתשובה שנראית בטוחה."),
      t("Comparing vendor accuracy specs without the statistic. CEP, 1σ and 95% differ by more than 2×.",
        "להשוות מפרטי דיוק של יצרנים בלי לדעת איזו סטטיסטיקה. CEP, 1σ ו-95% שונים ביותר מפי 2."),
      t("Ignoring space weather. During strong solar storms single-frequency fleets drift by tens of meters and RTK fails; alerting on fleet-wide accuracy saves a confused on-call.",
        "להתעלם ממזג אוויר בחלל. בזמן סערות שמש חזקות, צי שעובד עם תדר אחד נסחף בעשרות מטרים, ו-RTK נכשל; התראה על הדיוק של כל הצי חוסכת on-call מבולבל.")
    ],
    interview: [
      qa("Your ride-hailing pickups are 30 m off, only downtown. What's going on and what do you do?", "נקודות האיסוף באפליקציית המוניות שלך טועות ב-30 מטר, רק במרכז העיר. מה קורה ומה תעשה?",
        "Urban canyon multipath/NLOS: reflections lengthen pseudoranges and push fixes across the street. Fixes: snap pickups to the road and to the correct side using heading, prefer dual-frequency devices, fuse with Wi-Fi, let the rider adjust the pin, and learn good pickup spots from history.",
        "Multipath ו-NLOS ברחובות צרים: ההחזרות מאריכות את ה-pseudoranges ודוחפות מיקומים לצד השני של הרחוב. פתרונות: להצמיד את נקודת האיסוף לכביש ולצד הנכון לפי כיוון התנועה, להעדיף מכשירים עם שני תדרים, לשלב Wi-Fi, לתת לנוסע להזיז את הסיכה, וללמוד נקודות איסוף טובות מההיסטוריה."),
      qa("Why does dual-frequency help, and what doesn't it fix?", "למה שני תדרים עוזרים, ומה הם לא מתקנים?",
        "The ionospheric delay scales with 1/f², so two frequencies let you solve for it and remove most of the largest error. L5 also has a 10× faster code that's more robust to multipath. It doesn't fix a blocked line of sight, bad geometry, or a reflection-only signal.",
        "העיכוב ביונוספרה פרופורציונלי ל-1/f², כך ששני תדרים מאפשרים לחשב אותו ולהוריד את רוב השגיאה הגדולה ביותר. ל-L5 יש גם קוד מהיר פי 10 שעמיד יותר ל-multipath. הם לא מתקנים קו ראייה חסום, גיאומטריה גרועה או אות שמגיע רק כהחזרה.")
    ],
    quiz: [
      q("Which error does a second frequency remove?", "איזו שגיאה תדר שני מוריד?",
        [["Multipath", "Multipath"], ["Ionospheric delay", "העיכוב ביונוספרה"], ["Satellite orbit error", "שגיאת מסלול הלוויין"], ["Receiver clock bias", "סטיית השעון של המקלט"]], 1,
        "Ionospheric delay depends on frequency (1/f²), so two frequencies can cancel it.", "העיכוב ביונוספרה תלוי בתדר (1/f²), כך ששני תדרים יכולים לבטל אותו."),
      q("A reflected-only (NLOS) signal makes the pseudorange…", "אות שמגיע רק כהחזרה (NLOS) הופך את ה-pseudorange ל…",
        [["Shorter", "קצר יותר"], ["Longer", "ארוך יותר"], ["Unchanged", "ללא שינוי"], ["Negative", "שלילי"]], 1,
        "The reflection travels further than the direct path.", "ההחזרה עוברת דרך ארוכה יותר מהקו הישיר."),
      q("Range error 3 m, HDOP 2. Expected horizontal error?", "שגיאת מרחק 3 מטר, HDOP של 2. מה שגיאת המיקום האופקית הצפויה?",
        [["1.5 m", "1.5 מטר"], ["3 m", "3 מטר"], ["6 m", "6 מטר"], ["9 m", "9 מטר"]], 2,
        "Position error ≈ DOP × UERE = 2 × 3 m.", "שגיאת המיקום ≈ DOP כפול UERE, כלומר 2 כפול 3 מטר."),
      q("A fix is stable to 0.5 m but 15 m from the true point. This is…", "מיקום יציב בטווח של חצי מטר אבל במרחק 15 מטר מהנקודה האמיתית. זה…",
        [["Precise but not accurate", "יציב (precise) אבל לא מדויק (accurate)"], ["Accurate but not precise", "מדויק אבל לא יציב"], ["Both", "גם וגם"], ["Neither", "אף אחד מהם"]], 0,
        "Low scatter (precision) around a biased center (inaccuracy): classic multipath.", "פיזור קטן (precision) סביב מרכז מוטה (חוסר דיוק): multipath קלאסי.")
    ],
    playground: "trilat",
    related: ["gps-trilateration", "gnss-rtk-ppp", "nav-map-matching-eta"]
  });

  /* ================================================================ 6. Routing */
  INFRA.lessons.push({
    id: "nav-routing", track: "gps", order: 6, icon: "🧭", level: 2, minutes: 11,
    title: t("How a Navigator Finds the Fastest Route", "איך אפליקציית ניווט מוצאת את המסלול המהיר"),
    tldr: t("The road network is a graph: intersections are nodes, road segments are edges, and travel time is the weight. Dijkstra finds the fastest path but explores everything; A* aims toward the goal; production routers pre-process the graph (contraction hierarchies, multi-level partitions) so a cross-country route takes milliseconds, and swap in live traffic weights every minute.",
      "רשת הכבישים היא גרף: צמתים הם nodes, קטעי כביש הם edges, וזמן הנסיעה הוא המשקל. Dijkstra מוצא את המסלול המהיר אבל סורק הכול; A* מכוון אל היעד; ומנועי ניווט בפרודקשן מעבדים את הגרף מראש (contraction hierarchies, חלוקה לרמות) כך שמסלול בין שני קצוות של מדינה לוקח מילי-שניות, ומחליפים את המשקלים בנתוני פקקים חיים כל דקה."),
    intro: t(`<p>For a hackathon you build a small navigator. You load the map of your city, run Dijkstra from the algorithms course, and get a correct route in a moment. Then you load all of Europe, ask for a route between two capitals, and wait. The search is still running when you come back with a coffee, while a real navigator answers before you lift your finger.</p>
<p>They use the same map and the same basic idea, so what do they know that you don't? We'll turn a map into a graph, see where Dijkstra wastes its time, and add the tricks that bring an answer in milliseconds, with live traffic. By the end you'll be able to sketch the service behind the "Go" button.</p>`,
      `<p>ב-hackathon אתה בונה אפליקציית ניווט קטנה. אתה טוען את המפה של העיר שלך, מריץ Dijkstra מהקורס באלגוריתמים, ומקבל תוך רגע מסלול נכון. אחר כך אתה טוען את כל אירופה, מבקש מסלול בין שתי ערי בירה, ומחכה. החיפוש עדיין רץ כשאתה חוזר עם קפה, ואפליקציית ניווט אמיתית עונה לפני שהרמת את האצבע.</p>
<p>היא משתמשת באותה מפה ובאותו רעיון בסיסי, אז מה היא יודעת שאתה לא? נהפוך מפה לגרף, נראה איפה Dijkstra מבזבז זמן, ונוסיף את הטריקים שמביאים תשובה תוך מילי-שניות, עם פקקים חיים. בסוף תוכל לשרטט את השירות שמאחורי כפתור ה"סע".</p>`),
    analogy: t("Spilling water at your start point: it spreads down every street at once, and the first drop to reach your destination traced the fastest route (Dijkstra). A* tilts the table toward the destination. Contraction hierarchies are knowing in advance that between cities you always take the highway, so you never pour water into village side streets.",
      "תשפוך מים בנקודת ההתחלה: הם מתפשטים בכל הרחובות בבת אחת, והטיפה הראשונה שמגיעה ליעד עברה במסלול המהיר ביותר (Dijkstra). A* מטה את השולחן לכיוון היעד. Contraction hierarchies זה לדעת מראש שבין ערים תמיד נוסעים בכביש המהיר, ולכן אף פעם לא שופכים מים לסמטאות של כפרים."),
    sections: [
      sec("The road graph", "גרף הכבישים",
        `<p>A routing engine doesn't search on a picture of a map. It first turns the map data, for example from OpenStreetMap, into a <strong>directed, weighted graph</strong>:</p>
<ul><li><strong>Nodes</strong>: intersections, and points where the road's attributes change.</li>
<li><strong>Edges</strong>: road segments, one per direction, so a one-way street has one edge.</li>
<li><strong>Weights</strong>: travel time, which is length ÷ speed. The speed comes from limits, road class and history.</li>
<li><strong>Turn costs and restrictions</strong>: no left turn here, U-turns are slow, traffic lights add seconds. Engines model these as a cost of passing from one edge to the next.</li></ul>
<p>Why time and not distance? Because the shortest route, through a market at 10 km/h, is rarely the fastest. The graph also depends on who is traveling. Each <strong>profile</strong> (car, truck with its height, weight and hazmat rules, bike, foot) produces a different graph from the same map.</p>
<p>Now the size. OpenStreetMap for Israel is a few hundred thousand road nodes, and all of Europe is hundreds of millions. That's the difference between your demo and your coffee break, and it's why the algorithm matters.</p>`,
        `<p>מנוע ניווט לא מחפש על תמונה של מפה. קודם כול הוא הופך את נתוני המפה, למשל מ-OpenStreetMap, ל<strong>גרף מכוון עם משקלים</strong>:</p>
<ul><li><strong>Nodes</strong>: צמתים, ונקודות שבהן תכונות הכביש משתנות.</li>
<li><strong>Edges</strong>: קטעי כביש, אחד לכל כיוון, ולכן לרחוב חד-סטרי יש edge אחד.</li>
<li><strong>משקלים</strong>: זמן נסיעה, כלומר אורך חלקי מהירות. המהירות מגיעה מהמהירות המותרת, מסוג הכביש ומההיסטוריה.</li>
<li><strong>עלויות פנייה ואיסורים</strong>: אין פנייה שמאלה כאן, פרסה איטית, רמזור מוסיף שניות. המנועים ממדלים את זה כמחיר של מעבר מ-edge אחד לבא אחריו.</li></ul>
<p>למה זמן ולא מרחק? כי הדרך הקצרה, דרך שוק ב-10 קמ"ש, היא כמעט אף פעם לא המהירה. הגרף תלוי גם במי שנוסע. כל <strong>פרופיל</strong> (רכב, משאית עם גובה, משקל וחומרים מסוכנים, אופניים, הליכה) נותן גרף אחר מאותה מפה.</p>
<p>ועכשיו הגודל. OpenStreetMap של ישראל הוא כמה מאות אלפי nodes של כבישים, וכל אירופה היא מאות מיליונים. זה ההבדל בין הדמו שלך להפסקת הקפה, ובגלל זה האלגוריתם חשוב.</p>`),
      sec("Dijkstra and A*", "Dijkstra ו-A*",
        `<p><strong>Dijkstra</strong> keeps a priority queue of nodes, ordered by the best time known from the start. It always takes the closest node that isn't settled yet, and checks whether going through it improves its neighbors. When it settles the destination, that time is optimal. The cost is O((V + E) log V). The catch is that it explores a circle around the start, in every direction, until the circle reaches the goal. For a route to the north, it also searches the whole south.</p>
<p><strong>A*</strong> fixes that by ordering the queue by <code>g + h</code>: the time so far, plus a guess of the time left. If the guess never over-estimates, the result is still optimal. A safe guess is the straight-line distance ÷ the fastest speed on the map. The search now leans toward the goal, and typically explores several times fewer nodes.</p>
<p>The code is almost the same for both. Look for the two places where <code>h</code> appears, and imagine it always returns 0:</p>
<pre>while queue:
    node = queue.pop_min()            # by g[node] + h(node)
    if node == goal: return path(node)
    for edge in out_edges(node):
        t = g[node] + edge.seconds + turn_cost(prev[node], edge)
        if t &lt; g.get(edge.to, inf):
            g[edge.to] = t; prev[edge.to] = node
            queue.push(edge.to, t + h(edge.to))</pre>
<p>With <code>h</code> equal to 0 this is exactly Dijkstra. Make the guess too eager (weighted A*) and it's faster, but it may return a worse route. Try all three in the playground.</p>
<p>Several times fewer nodes is nice for one user. A navigation service has a few more than one.</p>`,
        `<p><strong>Dijkstra</strong> מחזיק priority queue של nodes, מסודר לפי הזמן הטוב ביותר הידוע מההתחלה. הוא תמיד לוקח את ה-node הקרוב ביותר שעוד לא נסגר, ובודק אם המעבר דרכו משפר את השכנים. כשהוא סוגר את היעד, הזמן הזה אופטימלי. המחיר הוא O((V + E) log V). הבעיה היא שהוא סורק עיגול סביב נקודת ההתחלה, לכל הכיוונים, עד שהעיגול מגיע ליעד. במסלול צפונה הוא מחפש גם בכל הדרום.</p>
<p><strong>A*</strong> מתקן את זה ומסדר את התור לפי <code>g + h</code>: הזמן עד עכשיו, ועוד ניחוש של הזמן שנשאר. אם הניחוש אף פעם לא מגזים, התוצאה עדיין אופטימלית. ניחוש בטוח הוא המרחק בקו ישר חלקי המהירות הגבוהה ביותר במפה. עכשיו החיפוש נוטה לכיוון היעד, ובדרך כלל סורק פי כמה פחות nodes.</p>
<p>הקוד כמעט זהה לשניהם. חפש את שני המקומות שבהם <code>h</code> מופיע, ודמיין שהוא תמיד מחזיר 0:</p>
<pre>while queue:
    node = queue.pop_min()            # by g[node] + h(node)
    if node == goal: return path(node)
    for edge in out_edges(node):
        t = g[node] + edge.seconds + turn_cost(prev[node], edge)
        if t &lt; g.get(edge.to, inf):
            g[edge.to] = t; prev[edge.to] = node
            queue.push(edge.to, t + h(edge.to))</pre>
<p>כש-<code>h</code> שווה 0 זה בדיוק Dijkstra. אם נותנים לניחוש להגזים (weighted A*), החיפוש מהיר יותר אבל עלול להחזיר מסלול גרוע יותר. נסה את שלושתם ב-playground.</p>
<p>פי כמה פחות nodes זה נחמד למשתמש אחד. לשירות ניווט יש קצת יותר מאחד.</p>`),
      sec("Speed-ups that make it real-time", "האצות שהופכות את זה לזמן אמת",
        `<p>On a continent, A* is still too slow for thousands of requests a second. The way out is to notice that the map hardly changes between requests. So production routers do much of the work once, in advance, and there are two main ways:</p>
<ul><li><strong>Contraction Hierarchies (CH)</strong>. Rank the nodes by importance, then "contract" the unimportant ones, adding <em>shortcut</em> edges that keep the shortest paths intact. A query runs two small searches, one from the start and one from the goal, that only climb toward more important nodes. It takes well under a millisecond on a continent. The downside is that the weights are baked in, and re-processing takes minutes to hours.</li>
<li><strong>Multi-level partitioning (MLD / CRP)</strong>. Cut the map into cells, and the cells into bigger cells, and pre-compute the times across each one between its border points. New weights only need the cell tables recomputed, which takes seconds. This is what makes <strong>live traffic</strong> practical.</li></ul>
<p>A third idea joins either of them: <strong>time-dependent weights</strong>. The highway at 08:00 isn't the highway at 02:00, so the weight becomes a function of the departure time.</p>
<p>These are the well-known open-source engines, and what each one uses:</p>
<table><tr><th>Engine (open source)</th><th>Algorithms</th></tr>
<tr><td>OSRM</td><td>CH or MLD</td></tr><tr><td>GraphHopper</td><td>CH, landmarks (ALT), flexible mode</td></tr><tr><td>Valhalla</td><td>Tiled graph, bidirectional A*, time-dependent</td></tr></table>
<p>So the choice is between the fastest query and the fastest update. Around the search there's still a whole service to build.</p>`,
        `<p>על יבשת שלמה, A* עדיין איטי מדי לאלפי בקשות בשנייה. הפתרון מתחיל בזה שהמפה כמעט לא משתנה בין בקשה לבקשה. לכן מנועי ניווט בפרודקשן עושים חלק גדול מהעבודה פעם אחת, מראש, ויש לזה שתי דרכים עיקריות:</p>
<ul><li><strong>Contraction Hierarchies (CH)</strong>. מדרגים את ה-nodes לפי חשיבות, ואז "מכווצים" את הפחות חשובים ומוסיפים edges של <em>קיצורי דרך</em> ששומרים על המסלולים הקצרים. שאילתה מריצה שני חיפושים קטנים, אחד מההתחלה ואחד מהיעד, שרק מטפסים לכיוון nodes חשובים יותר. זה לוקח הרבה פחות ממילי-שנייה על יבשת שלמה. החיסרון הוא שהמשקלים צרובים פנימה, ועיבוד מחדש לוקח בין דקות לשעות.</li>
<li><strong>חלוקה לרמות (MLD / CRP)</strong>. חותכים את המפה לתאים, ואת התאים לתאים גדולים יותר, ומחשבים מראש את הזמנים לחצות כל תא בין נקודות הגבול שלו. משקלים חדשים דורשים רק לחשב מחדש את הטבלאות של התאים, תוך שניות. זה מה שמאפשר <strong>פקקים בזמן אמת</strong>.</li></ul>
<p>רעיון שלישי מצטרף לשניהם: <strong>משקלים תלויי זמן</strong>. הכביש המהיר ב-08:00 הוא לא הכביש המהיר של 02:00, ולכן המשקל הופך לפונקציה של שעת היציאה.</p>
<p>אלה המנועים המוכרים בקוד פתוח, ומה שכל אחד מהם משתמש בו:</p>
<table><tr><th>מנוע (קוד פתוח)</th><th>אלגוריתמים</th></tr>
<tr><td>OSRM</td><td>CH או MLD</td></tr><tr><td>GraphHopper</td><td>CH, landmarks (ALT) ומצב גמיש</td></tr><tr><td>Valhalla</td><td>גרף באריחים, A* דו-כיווני, תלוי זמן</td></tr></table>
<p>אז הבחירה היא בין השאילתה המהירה ביותר לעדכון המהיר ביותר. ומסביב לחיפוש עוד צריך לבנות שירות שלם.</p>`),
      sec("A routing service in production", "שירות ניווט בפרודקשן",
        `<p>Between tapping "Go" and hearing the first instruction, a request passes through five steps. Only one of them is the algorithm:</p>
<ol><li><strong>Geocode</strong> the destination text into a coordinate, with a search index over addresses and places.</li>
<li><strong>Snap</strong> the start and the end to the nearest suitable edge: not a highway for a pedestrian, and the right side of a divided road.</li>
<li><strong>Route</strong> on the current weights, which are static speeds plus the live traffic layer. Usually it also returns 2 to 3 <strong>alternatives</strong> that are really different, not the same route with one detour.</li>
<li><strong>Build guidance</strong>: turns, lanes and street names, in the user's language.</li>
<li><strong>Return</strong> an encoded polyline (the shape of the route), the ETA and the instructions.</li></ol>
<p>In operation, the graph sits in RAM, tens of GB for a continent with CH. So memory is the limit, and a rollout means loading a new graph file next to the old one and switching. The map data updates daily or weekly, and the traffic weights every 1 to 5 minutes.</p>
<blockquote>💡 Real world: a new bridge opens but the map update is a week away, so the app keeps routing around it. Map freshness is a pipeline SLO, just like data freshness anywhere else.</blockquote>
<p>So the real navigator doesn't have a faster computer than yours. It did most of the search before you asked. What to remember: the map is a graph, the weight is time, A* aims, and pre-processing skips. Next: where the live weights come from, in <a href="#/lesson/nav-map-matching-eta">map matching, ETA and traffic</a>, and how to handle millions of moving points, in <a href="#/lesson/location-platform-scale">building a location platform</a>.</p>`,
        `<p>בין הלחיצה על "סע" להוראה הראשונה, הבקשה עוברת חמישה שלבים. רק אחד מהם הוא האלגוריתם:</p>
<ol><li><strong>Geocoding</strong> של טקסט היעד לקואורדינטה, עם אינדקס חיפוש על כתובות ומקומות.</li>
<li><strong>הצמדה</strong> של ההתחלה והסוף ל-edge המתאים הקרוב ביותר: לא כביש מהיר להולך רגל, והצד הנכון של כביש עם הפרדה.</li>
<li><strong>חישוב מסלול</strong> לפי המשקלים הנוכחיים, כלומר מהירויות קבועות ועוד שכבת הפקקים החיה. בדרך כלל מוחזרות גם 2 עד 3 <strong>חלופות</strong> ששונות באמת, ולא אותו מסלול עם עיקוף אחד.</li>
<li><strong>בניית הנחיות</strong>: פניות, נתיבים ושמות רחובות, בשפה של המשתמש.</li>
<li><strong>החזרה</strong> של polyline מקודד (הצורה של המסלול), זמן ההגעה וההוראות.</li></ol>
<p>בתפעול, הגרף יושב ב-RAM, עשרות GB ליבשת עם CH. לכן הזיכרון הוא המגבלה, ומעלים גרסה חדשה על ידי טעינה של קובץ גרף חדש ליד הישן ומעבר אליו. נתוני המפה מתעדכנים כל יום או כל שבוע, ומשקלי הפקקים כל 1 עד 5 דקות.</p>
<blockquote>💡 מהשטח: גשר חדש נפתח, אבל עדכון המפה רק בעוד שבוע, ולכן האפליקציה ממשיכה לעקוף אותו. רעננות המפה היא SLO של pipeline, בדיוק כמו רעננות של דאטה בכל מקום אחר.</blockquote>
<p>אז לאפליקציה האמיתית אין מחשב מהיר משלך. היא עשתה את רוב החיפוש לפני ששאלת. מה לזכור: המפה היא גרף, המשקל הוא זמן, A* מכוון, ועיבוד מראש מדלג. מאיפה מגיעים המשקלים החיים? על זה השיעור הבא, <a href="#/lesson/nav-map-matching-eta">map matching, זמן הגעה ופקקים</a>. ואיך מטפלים במיליוני נקודות שזזות? על זה השיעור על <a href="#/lesson/location-platform-scale">בניית פלטפורמת מיקום</a>.</p>`)
    ],
    handsOn: [
      run(`curl -s "https://router.project-osrm.org/route/v1/driving/34.7818,32.0853;35.2137,31.7683?overview=false&alternatives=true" | jq '.routes[] | {km: (.distance/1000|floor), min: (.duration/60|floor)}'`,
        "Route Tel Aviv to Jerusalem on the public OSRM demo server (lon,lat order!) and compare the alternatives.",
        "תחשב מסלול מתל אביב לירושלים בשרת ההדגמה הציבורי של OSRM (בסדר lon,lat!) ותשווה בין החלופות."),
      run(`curl -sO https://download.geofabrik.de/asia/israel-and-palestine-latest.osm.pbf && docker run -t -v "$PWD:/data" ghcr.io/project-osrm/osrm-backend osrm-extract -p /opt/car.lua /data/israel-and-palestine-latest.osm.pbf && docker run -t -v "$PWD:/data" ghcr.io/project-osrm/osrm-backend osrm-partition /data/israel-and-palestine-latest.osrm && docker run -t -v "$PWD:/data" ghcr.io/project-osrm/osrm-backend osrm-customize /data/israel-and-palestine-latest.osrm`,
        "Build your own routing graph from OpenStreetMap with the MLD pipeline: extract (graph), partition (cells), customize (weights). Watch how long each step takes.",
        "תבנה גרף ניווט משלך מ-OpenStreetMap עם ה-pipeline של MLD: extract (גרף), partition (תאים) ו-customize (משקלים). תשים לב כמה זמן לוקח כל שלב."),
      run(`docker run -p 5000:5000 -v "$PWD:/data" ghcr.io/project-osrm/osrm-backend osrm-routed --algorithm mld /data/israel-and-palestine-latest.osrm`,
        "Serve it locally, then point the first curl at localhost:5000 and time a request.",
        "תריץ אותו מקומית, תכוון את ה-curl הראשון ל-localhost:5000 ותמדוד כמה זמן לוקחת בקשה.")
    ],
    mnemonic: t("Graph, weight, search, shortcut: the map is a graph, the clock is the weight, A* aims, CH skips.", "גרף, משקל, חיפוש, קיצור: המפה היא גרף, השעון הוא המשקל, A* מכוון ו-CH מדלג."),
    pitfalls: [
      t("Weighting by distance instead of time. The shortest route cuts through slow streets and is rarely what drivers want.",
        "לתת משקל לפי מרחק במקום לפי זמן. המסלול הקצר חותך דרך רחובות איטיים, וזה כמעט אף פעם לא מה שנהגים רוצים."),
      t("An A* heuristic that over-estimates. It looks faster in tests and quietly returns worse routes. Divide straight-line distance by the fastest possible speed.",
        "היוריסטיקה ל-A* שמגזימה. היא נראית מהירה יותר בבדיקות ובשקט מחזירה מסלולים גרועים יותר. תחלק את המרחק בקו ישר במהירות הגבוהה ביותר האפשרית."),
      t("Choosing CH and then promising live traffic. CH re-processing takes too long for minute-level weights; use MLD/CRP or a time-dependent engine.",
        "לבחור ב-CH ואז להבטיח פקקים בזמן אמת. העיבוד מחדש של CH לוקח יותר מדי זמן בשביל משקלים שמתעדכנים כל דקה; תשתמש ב-MLD/CRP או במנוע תלוי זמן.")
    ],
    interview: [
      qa("Design the routing backend for a navigation app with live traffic.", "תתכנן את ה-backend של חישוב המסלולים לאפליקציית ניווט עם פקקים בזמן אמת.",
        "Graph built offline from map data per region; partition-based pre-processing (MLD/CRP) so traffic only re-customizes cell tables. A traffic pipeline aggregates probe speeds per segment every minute and publishes a weight file; routing servers hold the graph in RAM and hot-swap weights. Stateless API behind a load balancer, sharded by region, with a cache for popular origin/destination pairs and a fallback to historical speeds if the live feed is stale.",
        "הגרף נבנה offline מנתוני המפה לכל אזור; עיבוד מראש מבוסס חלוקה לתאים (MLD/CRP) כדי שהפקקים ידרשו רק חישוב מחדש של טבלאות התאים. pipeline של פקקים מאגד מהירויות מטלפונים לכל קטע כביש כל דקה ומפרסם קובץ משקלים; שרתי הניווט מחזיקים את הגרף ב-RAM ומחליפים משקלים בלי עצירה. API בלי state מאחורי load balancer, מחולק לפי אזורים, עם cache לזוגות מוצא-יעד פופולריים ונפילה למהירויות היסטוריות כשהנתונים החיים לא עדכניים."),
      qa("When is A* not better than Dijkstra?", "מתי A* לא עדיף על Dijkstra?",
        "When the heuristic is weak (h ≈ 0, for example with ferries or huge speed differences, or time-dependent costs), when you need one-to-many results like isochrones or distance matrices, or when pre-processing (CH) already makes the search tiny.",
        "כשההיוריסטיקה חלשה (h ≈ 0, למשל עם מעבורות, פערי מהירות ענקיים או עלויות שתלויות בזמן), כשצריך תוצאות מאחד-לרבים כמו isochrones או מטריצות מרחקים, או כשעיבוד מראש (CH) כבר הופך את החיפוש לזעיר.")
    ],
    quiz: [
      q("What is the usual edge weight in a car routing graph?", "מהו המשקל הרגיל של edge בגרף ניווט לרכב?",
        [["Distance", "מרחק"], ["Travel time", "זמן נסיעה"], ["Number of turns", "מספר פניות"], ["Fuel cost only", "רק עלות דלק"]], 1,
        "Drivers want the fastest route, so weights are time (length ÷ speed) plus turn costs.", "נהגים רוצים את המסלול המהיר, ולכן המשקלים הם זמן (אורך חלקי מהירות) ועוד עלויות פנייה."),
      q("When does A* still guarantee the optimal route?", "מתי A* עדיין מבטיח את המסלול האופטימלי?",
        [["Always", "תמיד"], ["When the heuristic never over-estimates the remaining cost", "כשההיוריסטיקה אף פעם לא מגזימה בעלות שנשארה"], ["When the graph is undirected", "כשהגרף לא מכוון"], ["When weights are distances", "כשהמשקלים הם מרחקים"]], 1,
        "An admissible heuristic keeps A* optimal.", "היוריסטיקה שלא מגזימה (admissible) שומרת על A* אופטימלי."),
      q("Why do engines with live traffic prefer MLD/CRP over plain CH?", "למה מנועים עם פקקים חיים מעדיפים MLD/CRP על פני CH רגיל?",
        [["CH gives wrong routes", "CH נותן מסלולים שגויים"], ["New weights only need cell tables recomputed, in seconds", "משקלים חדשים דורשים רק חישוב מחדש של טבלאות התאים, תוך שניות"], ["MLD uses less memory for everything", "MLD צורך פחות זיכרון בכל מקרה"], ["CH can't handle one-way streets", "CH לא מסתדר עם רחובות חד-סטריים"]], 1,
        "CH bakes weights into its shortcuts; MLD separates topology from weights.", "CH צורב את המשקלים לתוך קיצורי הדרך; MLD מפריד בין המבנה למשקלים.")
    ],
    playground: "route",
    related: ["nav-map-matching-eta", "location-platform-scale", "gps-coordinates-datums"]
  });
})();
