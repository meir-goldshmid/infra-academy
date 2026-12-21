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
    analogy: t("Imagine four lighthouses that each fire a cannon exactly on the hour, and you know where every lighthouse stands. You hear the first bang 3 seconds after the hour and the second after 5: sound travels about 343 m a second, so you are about 1 km from the first and 1.7 km from the second. GPS is the same trick with radio waves, atomic clocks and satellites 20,000 km up.",
      "תדמיין ארבעה מגדלורים שכל אחד מהם יורה בתותח בדיוק בשעה עגולה, ואתה יודע איפה כל מגדלור עומד. את הפיצוץ הראשון שמעת 3 שניות אחרי השעה העגולה, ואת השני אחרי 5. קול עובר בערך 343 מטר בשנייה, אז אתה בערך קילומטר מהראשון ו-1.7 קילומטר מהשני. GPS עושה בדיוק את הטריק הזה, רק עם גלי רדיו, שעונים אטומיים ולוויינים בגובה 20,000 קילומטר."),
    sections: [
      sec("Three segments: space, control, you", "שלושה חלקים: חלל, בקרה ואתה",
        `<p>GPS is a US system run by the US Space Force. It has three parts:</p>
<ul><li><strong>Space segment</strong>: about 31 working satellites in medium Earth orbit (MEO), 20,200 km up, in 6 orbital planes. Each one circles the Earth twice a day (about 11 h 58 min). The layout makes sure at least 4, usually 8 to 12, are above your horizon anywhere on Earth.</li>
<li><strong>Control segment</strong>: a master control station in Colorado and monitoring stations around the world. They track every satellite, compute its exact orbit and clock error, and upload corrections a few times a day.</li>
<li><strong>User segment</strong>: every receiver: phones, cars, planes, ships, cell towers, stock exchanges. Receivers only listen.</li></ul>
<p>Because the receiver never transmits, GPS has no capacity limit and no idea who uses it. Location tracking happens later, when an <em>app</em> sends the position it computed to a server.</p>
<blockquote>💡 GPS is one <strong>GNSS</strong> (Global Navigation Satellite System). There are four global ones: GPS (US), Galileo (EU), GLONASS (Russia) and BeiDou (China), plus regional QZSS (Japan) and NavIC (India). A modern phone uses all of them together, which is why it finds itself faster and more accurately in a city.</blockquote>`,
        `<p>GPS היא מערכת אמריקאית שמופעלת על ידי ה-US Space Force. יש לה שלושה חלקים:</p>
<ul><li><strong>מקטע החלל</strong>: בערך 31 לוויינים פעילים במסלול בינוני (MEO), בגובה 20,200 קילומטר, ב-6 מישורי מסלול. כל לוויין מקיף את כדור הארץ פעמיים ביום (בערך 11 שעות ו-58 דקות). הפריסה מבטיחה שלפחות 4, ובדרך כלל 8 עד 12, יהיו מעל האופק בכל נקודה על כדור הארץ.</li>
<li><strong>מקטע הבקרה</strong>: תחנת בקרה ראשית בקולורדו ותחנות ניטור בכל העולם. הן עוקבות אחרי כל לוויין, מחשבות את המסלול המדויק שלו ואת שגיאת השעון שלו, ומעלות תיקונים כמה פעמים ביום.</li>
<li><strong>מקטע המשתמשים</strong>: כל מקלט: טלפונים, רכבים, מטוסים, ספינות, אנטנות סלולריות ובורסות. המקלטים רק מקשיבים.</li></ul>
<p>מכיוון שהמקלט אף פעם לא משדר, ל-GPS אין מגבלת קיבולת ואין לו מושג מי משתמש בו. המעקב אחרי מיקום קורה אחר כך, כשאפליקציה שולחת לשרת את המיקום שהיא חישבה.</p>
<blockquote>💡 GPS היא מערכת <strong>GNSS</strong> אחת (Global Navigation Satellite System). יש ארבע מערכות גלובליות: GPS (ארה"ב), Galileo (האיחוד האירופי), GLONASS (רוסיה) ו-BeiDou (סין), ועוד מערכות אזוריות: QZSS ביפן ו-NavIC בהודו. טלפון מודרני משתמש בכולן יחד, ולכן הוא מוצא את עצמו מהר יותר ובדיוק טוב יותר בעיר.</blockquote>`),
      sec("What a satellite actually sends", "מה לוויין שולח בפועל",
        `<p>Every GPS satellite transmits on the same frequencies, mainly <strong>L1 = 1575.42 MHz</strong> (also L2 and the newer L5 = 1176.45 MHz). Each signal carries:</p>
<ul><li><strong>A ranging code</strong>: a pseudo-random pattern of 1023 chips that repeats every millisecond (the C/A code), unique to each satellite. The receiver slides its own copy against the signal until they line up. The shift tells it <em>when</em> the signal left.</li>
<li><strong>The navigation message</strong>, at only <strong>50 bits per second</strong>: the time on the satellite's atomic clock, the satellite's own exact orbit (<strong>ephemeris</strong>, valid about 4 hours), corrections for its clock, and a rough map of every satellite (<strong>almanac</strong>).</li></ul>
<p>The signal is incredibly weak: about <strong>-130 dBm</strong> at the ground, below the radio noise around it. It's like hearing a 50 W bulb 20,000 km away. The receiver finds it only because it knows the exact code to look for and adds up many repetitions of it.</p>
<blockquote>⚠️ That weakness explains most GPS behavior: it doesn't work indoors or in a tunnel, a cheap jammer can drown it, and a fake signal only has to be a little louder than the real one.</blockquote>`,
        `<p>כל לווייני ה-GPS משדרים באותם תדרים, בעיקר <strong>L1 = 1575.42 MHz</strong> (וגם L2, וה-L5 החדש יותר, 1176.45 MHz). כל אות נושא:</p>
<ul><li><strong>קוד מדידת מרחק</strong>: תבנית פסאודו-אקראית של 1023 ביטים שחוזרת כל אלפית שנייה (קוד C/A), ייחודית לכל לוויין. המקלט מזיז עותק משלו מול האות עד שהם מתיישרים. ההזזה אומרת לו <em>מתי</em> האות יצא.</li>
<li><strong>הודעת הניווט</strong>, בקצב של <strong>50 ביט לשנייה</strong> בלבד: השעה בשעון האטומי של הלוויין, המסלול המדויק של הלוויין עצמו (<strong>ephemeris</strong>, תקף בערך 4 שעות), תיקונים לשעון שלו, ומפה גסה של כל הלוויינים (<strong>almanac</strong>).</li></ul>
<p>האות חלש בצורה מטורפת: בערך <strong>-130 dBm</strong> על הקרקע, מתחת לרעש הרדיו שמסביבו. זה כמו לראות נורה של 50 ואט ממרחק של 20,000 קילומטר. המקלט מוצא אותו רק כי הוא יודע בדיוק איזה קוד לחפש, והוא מחבר הרבה חזרות שלו.</p>
<blockquote>⚠️ החולשה הזאת מסבירה את רוב ההתנהגות של GPS: הוא לא עובד בתוך בניין או במנהרה, jammer זול יכול להטביע אותו, ואות מזויף צריך להיות רק קצת חזק יותר מהאמיתי.</blockquote>`),
      sec("Time is distance", "זמן הוא מרחק",
        `<p>Radio travels at the speed of light, 299,792,458 m/s. The signal from a satellite overhead takes about <strong>67 ms</strong> to arrive. So:</p>
<table><tr><th>Timing error</th><th>Distance error</th></tr>
<tr><td>1 ms</td><td>300 km</td></tr><tr><td>1 µs</td><td>300 m</td></tr><tr><td>1 ns</td><td>30 cm</td></tr></table>
<p>A position to within a few meters needs timing to within about 10 nanoseconds. That's why each satellite carries atomic clocks (rubidium or cesium), and why the control segment corrects them all the time.</p>
<p>Even Einstein shows up. The satellite clocks run faster than ours by about <strong>38 µs a day</strong> (weaker gravity up there wins over their speed). Uncorrected, that's over 10 km of error per day. The fix is built into the hardware: the satellite clocks are tuned slightly slow before launch.</p>`,
        `<p>גלי רדיו נעים במהירות האור, 299,792,458 מטר בשנייה. אות מלוויין שנמצא מעליך מגיע אחרי בערך <strong>67 ms</strong>. ולכן:</p>
<table><tr><th>שגיאה בזמן</th><th>שגיאה במרחק</th></tr>
<tr><td>1 ms</td><td>300 ק"מ</td></tr><tr><td>1 µs</td><td>300 מטר</td></tr><tr><td>1 ns</td><td>30 ס"מ</td></tr></table>
<p>כדי לקבל מיקום בדיוק של כמה מטרים צריך דיוק זמן של בערך 10 ננו-שניות. בגלל זה כל לוויין נושא שעונים אטומיים (רובידיום או צזיום), ובגלל זה מקטע הבקרה מתקן אותם כל הזמן.</p>
<p>אפילו איינשטיין מופיע כאן. השעונים בלוויינים מתקדמים מהר יותר משלנו, בערך ב-<strong>38 µs ביום</strong> (כוח המשיכה החלש שם למעלה מנצח את השפעת המהירות שלהם). בלי תיקון, זה יותר מ-10 קילומטר שגיאה ביום. התיקון בנוי בחומרה: מכוונים את השעונים בלוויינים להיות קצת איטיים לפני השיגור.</p>`),
      sec("From signals to a dot on the map", "מאותות לנקודה על המפה",
        `<p>Here is the whole pipeline inside a receiver, in order:</p>
<ol><li><strong>Acquire</strong>: search for each satellite's code over possible delays and Doppler shifts (the satellites move at about 3.9 km/s).</li>
<li><strong>Track</strong>: lock onto the code and carrier, and keep following them as they drift.</li>
<li><strong>Decode</strong> the navigation message: time and ephemeris. At 50 bit/s this alone takes at least 18 to 30 seconds.</li>
<li><strong>Measure</strong> a <em>pseudorange</em> to each satellite: travel time × speed of light (\"pseudo\" because the receiver's own cheap clock is wrong).</li>
<li><strong>Solve</strong> for 4 unknowns: x, y, z and the receiver's clock error. That's why you need 4 satellites (next lesson).</li>
<li><strong>Output</strong> the fix, usually as NMEA sentences or a binary protocol, once to 10 times a second.</li></ol>
<pre>$GPGGA,123519.00,3204.8510,N,03446.9080,E,1,09,0.9,35.2,M,17.9,M,,*4B
         time      latitude       longitude  fix sats HDOP alt   geoid</pre>
<p>Everything above the receiver (maps, routes, \"you'll arrive at 14:32\") is software that uses this dot. The next lessons cover both halves.</p>`,
        `<p>זה כל התהליך בתוך מקלט, לפי הסדר:</p>
<ol><li><strong>איתור (acquire)</strong>: מחפשים את הקוד של כל לוויין על פני כל העיכובים האפשריים וכל הסטיות של Doppler (הלוויינים נעים במהירות של בערך 3.9 קילומטר בשנייה).</li>
<li><strong>מעקב (track)</strong>: ננעלים על הקוד ועל הגל הנושא, וממשיכים לעקוב אחריהם כשהם זזים.</li>
<li><strong>פענוח</strong> של הודעת הניווט: הזמן וה-ephemeris. בקצב של 50 ביט לשנייה, רק זה לוקח לפחות 18 עד 30 שניות.</li>
<li><strong>מדידה</strong> של <em>pseudorange</em> לכל לוויין: זמן המעבר כפול מהירות האור (\"פסאודו\" כי השעון הזול של המקלט עצמו טועה).</li>
<li><strong>פתרון</strong> של 4 נעלמים: x, y, z ושגיאת השעון של המקלט. בגלל זה צריך 4 לוויינים (בשיעור הבא).</li>
<li><strong>פלט</strong> של המיקום, בדרך כלל במשפטי NMEA או בפרוטוקול בינארי, בין פעם לעשר פעמים בשנייה.</li></ol>
<pre>$GPGGA,123519.00,3204.8510,N,03446.9080,E,1,09,0.9,35.2,M,17.9,M,,*4B
         time      latitude       longitude  fix sats HDOP alt   geoid</pre>
<p>כל מה שמעל המקלט (מפות, מסלולים, \"תגיע ב-14:32\") הוא תוכנה שמשתמשת בנקודה הזאת. השיעורים הבאים מכסים את שני החצאים.</p>`)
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
    analogy: t("Three friends tell you how far they are from you, but every one of them reads the distance off the same broken tape measure that adds an unknown 2 m. With three friends in a flat field you can still find yourself and the error. On a hill (3D) you need a fourth friend. GPS is that, with a broken clock instead of a broken tape.",
      "שלושה חברים אומרים לך מה המרחק שלהם ממך, אבל כולם מודדים עם אותו סרט מידה שבור שמוסיף 2 מטר לא ידועים. עם שלושה חברים במגרש שטוח עוד אפשר למצוא גם את עצמך וגם את השגיאה. על גבעה (בתלת-ממד) צריך חבר רביעי. ב-GPS זה בדיוק ככה, רק עם שעון שבור במקום סרט מידה שבור."),
    sections: [
      sec("One satellite, one sphere", "לוויין אחד, כדור אחד",
        `<p>From one satellite you know: its position (from the ephemeris) and the distance to it (travel time × c). That puts you somewhere on a <strong>sphere</strong> around the satellite.</p>
<ul><li>Two satellites: two spheres meet in a <strong>circle</strong>.</li>
<li>Three satellites: the circle cuts the third sphere in <strong>two points</strong>. One is usually far out in space or moving impossibly fast, so it's dropped.</li></ul>
<p>This is <strong>trilateration</strong> (distances), not triangulation (angles). With perfect clocks, three satellites would be enough.</p>`,
        `<p>מלוויין אחד אתה יודע שני דברים: איפה הוא נמצא (מה-ephemeris) ומה המרחק אליו (זמן המעבר כפול c). זה שם אותך איפשהו על <strong>כדור</strong> סביב הלוויין.</p>
<ul><li>שני לוויינים: שני כדורים נפגשים ב<strong>מעגל</strong>.</li>
<li>שלושה לוויינים: המעגל חותך את הכדור השלישי ב<strong>שתי נקודות</strong>. אחת מהן בדרך כלל רחוק בחלל או נעה במהירות בלתי אפשרית, אז מוותרים עליה.</li></ul>
<p>זה <strong>trilateration</strong> (לפי מרחקים), לא triangulation (לפי זוויות). עם שעונים מושלמים, שלושה לוויינים היו מספיקים.</p>`),
      sec("The broken clock in your pocket", "השעון השבור שבכיס שלך",
        `<p>Satellites have atomic clocks. Your phone has a quartz crystal that costs cents and can be off by milliseconds. To measure travel time you need the <em>arrival</em> time on your clock, so every measured distance includes your clock error <code>b</code>:</p>
<pre>pseudorange_i = true_distance_i + c · b  (+ noise)</pre>
<p>A 1 ms clock error adds 300 km to <em>every</em> distance. The spheres no longer meet at one point. But the error is the <strong>same for all satellites</strong> at the same instant, so treat it as an unknown:</p>
<ul><li>Unknowns: x, y, z and b. Four unknowns need four equations, so <strong>four satellites</strong>.</li>
<li>Bonus: once b is solved, your receiver knows the time to within tens of nanoseconds. Cell towers and data centers use GPS receivers as clocks for exactly this reason (see <a href="#/lesson/gps-time-servers">GPS as a clock</a>).</li></ul>`,
        `<p>ללוויינים יש שעונים אטומיים. לטלפון שלך יש גביש קוורץ שעולה כמה סנטים ויכול לטעות באלפיות שנייה. כדי למדוד זמן מעבר צריך את זמן ה<em>הגעה</em> לפי השעון שלך, ולכן כל מרחק שנמדד כולל את שגיאת השעון שלך, <code>b</code>:</p>
<pre>pseudorange_i = true_distance_i + c · b  (+ noise)</pre>
<p>שגיאת שעון של אלפית שנייה מוסיפה 300 קילומטר ל<em>כל</em> מרחק. הכדורים כבר לא נפגשים בנקודה אחת. אבל השגיאה <strong>זהה לכל הלוויינים</strong> באותו רגע, אז מתייחסים אליה כנעלם:</p>
<ul><li>הנעלמים: x, y, z ו-b. ארבעה נעלמים צריכים ארבע משוואות, כלומר <strong>ארבעה לוויינים</strong>.</li>
<li>בונוס: אחרי שפתרו את b, המקלט שלך יודע את השעה בדיוק של עשרות ננו-שניות. אנטנות סלולריות ו-data centers משתמשים במקלטי GPS בתור שעון בדיוק בגלל זה (ראה <a href="#/lesson/gps-time-servers">GPS בתור שעון</a>).</li></ul>`),
      sec("How the receiver actually solves it", "איך המקלט פותר את זה בפועל",
        `<p>The equations aren't linear (distance is a square root), so receivers iterate, usually with <strong>Gauss-Newton least squares</strong>:</p>
<ol><li>Start from a guess (the last fix, or the center of the Earth).</li>
<li>Predict the pseudorange to each satellite from the guess.</li>
<li>Linearize: how would each prediction change if x, y, z or b moved a little? That's the <strong>geometry matrix G</strong>: one row per satellite, the unit vector toward it plus a 1 for the clock.</li>
<li>Solve <code>Δ = (GᵀG)⁻¹ Gᵀ · residuals</code>, move the guess, repeat. It converges in 3 to 5 steps.</li></ol>
<p>With <strong>more than four</strong> satellites (a phone usually uses 20 to 40 across constellations), the system is over-determined. Least squares gives the best compromise, and the leftover <strong>residual</strong> says how well the measurements agree. A big residual flags a bad satellite: this is how <strong>RAIM</strong> (receiver autonomous integrity monitoring) catches a faulty or fake signal.</p>
<p>Each extra constellation adds one more unknown, a time offset between its clock system and GPS time, so a GPS + Galileo fix needs at least 5 satellites in total.</p>`,
        `<p>המשוואות לא ליניאריות (מרחק הוא שורש ריבועי), ולכן המקלטים פותרים באיטרציות, בדרך כלל עם <strong>Gauss-Newton least squares</strong>:</p>
<ol><li>מתחילים מניחוש (המיקום האחרון, או מרכז כדור הארץ).</li>
<li>מחשבים מהניחוש מה ה-pseudorange הצפוי לכל לוויין.</li>
<li>מקרבים לקו ישר: כמה כל תחזית תשתנה אם x, y, z או b יזוזו קצת? זו <strong>מטריצת הגיאומטריה G</strong>: שורה לכל לוויין, עם וקטור היחידה לכיוונו ועם 1 עבור השעון.</li>
<li>פותרים את <code>Δ = (GᵀG)⁻¹ Gᵀ · residuals</code>, מזיזים את הניחוש וחוזרים. זה מתכנס תוך 3 עד 5 צעדים.</li></ol>
<p>עם <strong>יותר מארבעה</strong> לוויינים (טלפון משתמש בדרך כלל ב-20 עד 40, מכל המערכות), יש יותר משוואות מנעלמים. ה-least squares נותן את הפשרה הטובה ביותר, וה-<strong>residual</strong> שנשאר אומר כמה המדידות מסכימות זו עם זו. residual גדול מסמן לוויין בעייתי: ככה <strong>RAIM</strong> (receiver autonomous integrity monitoring) תופס אות תקול או מזויף.</p>
<p>כל מערכת לוויינים נוספת מוסיפה עוד נעלם אחד: הפרש הזמן בין מערכת השעונים שלה לבין זמן GPS. לכן מיקום שמשלב GPS ו-Galileo צריך לפחות 5 לוויינים בסך הכול.</p>`),
      sec("Geometry matters: DOP", "הגיאומטריה חשובה: DOP",
        `<p>The same measurement noise can give a small or a huge position error, depending on <em>where</em> the satellites are. If they are bunched in one corner of the sky, the spheres cross at shallow angles and a small range error slides the fix far along them.</p>
<p>The receiver measures this from <code>(GᵀG)⁻¹</code> as the <strong>Dilution of Precision</strong>:</p>
<pre>position error ≈ DOP × range error (UERE)</pre>
<table><tr><th>HDOP</th><th>Meaning</th></tr><tr><td>&lt; 1</td><td>Ideal: open sky, many constellations</td></tr><tr><td>1 to 2</td><td>Excellent</td></tr><tr><td>2 to 5</td><td>Good, usable for driving</td></tr><tr><td>5 to 10</td><td>Moderate, an urban canyon</td></tr><tr><td>&gt; 10</td><td>Poor: don't trust the fix</td></tr></table>
<p>Variants: HDOP (horizontal), VDOP (vertical, always worse, because every satellite is above you), PDOP (3D), TDOP (time). Open the trilateration playground below and bunch the satellites to see it.</p>`,
        `<p>אותו רעש מדידה יכול לתת שגיאת מיקום קטנה או ענקית, תלוי <em>איפה</em> הלוויינים נמצאים. אם כולם מצטופפים בפינה אחת של השמיים, הכדורים נחתכים בזוויות חדות, ושגיאת מרחק קטנה מחליקה את המיקום רחוק לאורכם.</p>
<p>המקלט מודד את זה מתוך <code>(GᵀG)⁻¹</code> בתור <strong>Dilution of Precision</strong>:</p>
<pre>position error ≈ DOP × range error (UERE)</pre>
<table><tr><th>HDOP</th><th>משמעות</th></tr><tr><td>&lt; 1</td><td>אידיאלי: שמיים פתוחים, הרבה מערכות לוויינים</td></tr><tr><td>1 עד 2</td><td>מצוין</td></tr><tr><td>2 עד 5</td><td>טוב, מספיק לנהיגה</td></tr><tr><td>5 עד 10</td><td>בינוני, רחוב צר בין בניינים גבוהים</td></tr><tr><td>&gt; 10</td><td>גרוע: אל תסמוך על המיקום</td></tr></table>
<p>יש כמה סוגים: HDOP (אופקי), VDOP (אנכי, תמיד גרוע יותר, כי כל הלוויינים מעליך), PDOP (תלת-ממדי) ו-TDOP (זמן). תפתח את ה-playground של trilateration למטה ותצופף את הלוויינים כדי לראות את זה.</p>`)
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
    analogy: t("Peeling an orange and pressing the peel flat: it tears or stretches somewhere. Every map projection decides where to stretch. Web maps keep angles right and let Greenland look as big as Africa; a national grid keeps one small country almost perfect and doesn't care about the rest of the world.",
      "תקלף תפוז ותנסה ללחוץ את הקליפה שתהיה שטוחה: היא תיקרע או תימתח איפשהו. כל הטלת מפה מחליטה איפה למתוח. מפות ה-web שומרות על זוויות נכונות ונותנות לגרינלנד להיראות גדולה כמו אפריקה; רשת לאומית שומרת על מדינה קטנה אחת כמעט מושלמת, ולא אכפת לה משאר העולם."),
    sections: [
      sec("Latitude and longitude", "קו רוחב וקו אורך",
        `<p><strong>Latitude</strong> is the angle north or south of the equator (-90 to +90). <strong>Longitude</strong> is the angle east or west of the Greenwich meridian (-180 to +180). Tel Aviv is about <code>32.0853, 34.7818</code>.</p>
<p>How far is a degree?</p>
<ul><li>One degree of latitude is always about <strong>111 km</strong>.</li>
<li>One degree of longitude is 111 km × cos(latitude): 111 km at the equator, about <strong>94 km in Tel Aviv</strong>, 0 at the poles.</li></ul>
<table><tr><th>Decimal places</th><th>Precision (latitude)</th><th>Good for</th></tr>
<tr><td>2</td><td>1.1 km</td><td>a city area</td></tr><tr><td>4</td><td>11 m</td><td>a building</td></tr><tr><td>5</td><td>1.1 m</td><td>a phone fix</td></tr><tr><td>6</td><td>11 cm</td><td>survey / RTK</td></tr><tr><td>8+</td><td>&lt; 1 mm</td><td>fake precision</td></tr></table>
<p>Store coordinates as <code>double</code> (or fixed-point integers like 1e-7 degrees). A 32-bit <code>float</code> only keeps about 7 digits, which is 1 to 2 m around Israel: enough to make vehicles \"jitter\" on a zoomed-in map.</p>`,
        `<p><strong>קו רוחב</strong> (latitude) הוא הזווית צפונה או דרומה מקו המשווה (בין מינוס 90 לפלוס 90). <strong>קו אורך</strong> (longitude) הוא הזווית מזרחה או מערבה מקו האורך של גריניץ' (בין מינוס 180 לפלוס 180). תל אביב נמצאת בערך ב-<code>32.0853, 34.7818</code>.</p>
<p>כמה זה מעלה אחת?</p>
<ul><li>מעלה אחת של קו רוחב היא תמיד בערך <strong>111 קילומטר</strong>.</li>
<li>מעלה אחת של קו אורך היא 111 קילומטר כפול cos של קו הרוחב: 111 קילומטר בקו המשווה, בערך <strong>94 קילומטר בתל אביב</strong>, ו-0 בקטבים.</li></ul>
<table><tr><th>ספרות אחרי הנקודה</th><th>דיוק (קו רוחב)</th><th>מתאים ל</th></tr>
<tr><td>2</td><td>1.1 ק"מ</td><td>אזור בעיר</td></tr><tr><td>4</td><td>11 מטר</td><td>בניין</td></tr><tr><td>5</td><td>1.1 מטר</td><td>מיקום מטלפון</td></tr><tr><td>6</td><td>11 ס"מ</td><td>מדידות ו-RTK</td></tr><tr><td>8 ומעלה</td><td>פחות ממילימטר</td><td>דיוק מזויף</td></tr></table>
<p>תשמור קואורדינטות כ-<code>double</code> (או כמספרים שלמים בנקודה קבועה, למשל ביחידות של 1e-7 מעלה). <code>float</code> של 32 ביט שומר רק בערך 7 ספרות, שזה 1 עד 2 מטר באזור ישראל: מספיק כדי שרכבים \"ירעדו\" על מפה מוגדלת.</p>`),
      sec("Datums: which Earth?", "Datums: איזה כדור ארץ?",
        `<p>The Earth is not a sphere. A <strong>datum</strong> defines the shape (an ellipsoid) and where it sits. GPS uses <strong>WGS 84</strong>: equatorial radius 6,378,137 m, flattened by 1/298.257. Older national datums used different ellipsoids, so the same lat/lon can point to places 100+ m apart.</p>
<p>The ground also moves. Plates drift a few centimeters a year (Australia about 7 cm/yr, enough that the country moved its official datum by 1.8 m in 2017). For cm-level work you need the datum <em>and</em> the epoch (date) of the coordinates.</p>
<p><strong>Height</strong> has the same trap. GPS gives height above the <em>ellipsoid</em>. Maps and pilots use height above <em>mean sea level</em> (the geoid). The difference, the geoid undulation, is about +20 m in Israel and ranges from about -106 m to +85 m worldwide. That's the <code>17.9,M</code> field in the GGA sentence of the previous lesson.</p>`,
        `<p>כדור הארץ הוא לא כדור. <strong>Datum</strong> מגדיר את הצורה (אליפסואיד) ואת המיקום שלה. GPS משתמש ב-<strong>WGS 84</strong>: רדיוס במשווה של 6,378,137 מטר, ופחיסות של 1/298.257. datums לאומיים ישנים השתמשו באליפסואידים אחרים, ולכן אותם lat/lon יכולים להצביע על מקומות שרחוקים יותר מ-100 מטר זה מזה.</p>
<p>גם הקרקע זזה. הלוחות הטקטוניים נעים כמה סנטימטרים בשנה (אוסטרליה בערך 7 ס"מ בשנה, מספיק כדי שהמדינה הזיזה את ה-datum הרשמי שלה ב-1.8 מטר ב-2017). לעבודה ברמת סנטימטרים צריך את ה-datum <em>וגם</em> את ה-epoch (התאריך) של הקואורדינטות.</p>
<p>ב<strong>גובה</strong> יש את אותה מלכודת. GPS נותן גובה מעל ה<em>אליפסואיד</em>. מפות וטייסים משתמשים בגובה מעל <em>פני הים הממוצעים</em> (ה-geoid). ההפרש ביניהם, ה-geoid undulation, הוא בערך 20 מטר בישראל (ה-geoid מעל האליפסואיד), ובעולם הוא נע בין 106 מטר מתחת לאליפסואיד ל-85 מטר מעליו. זה השדה <code>17.9,M</code> במשפט ה-GGA מהשיעור הקודם.</p>`),
      sec("Projections: flattening the Earth", "הטלות: לשטח את כדור הארץ",
        `<p>Screens are flat, so maps use a <strong>projection</strong> from lat/lon to x/y meters. Every projection distorts area, angle or distance. The ones you will meet, by EPSG code:</p>
<table><tr><th>EPSG</th><th>Name</th><th>Where you see it</th></tr>
<tr><td>4326</td><td>WGS 84 lat/lon (degrees, not a projection)</td><td>GPS, GeoJSON, APIs</td></tr>
<tr><td>3857</td><td>Web Mercator</td><td>Google Maps, OpenStreetMap tiles, Leaflet</td></tr>
<tr><td>32636</td><td>UTM zone 36N</td><td>Engineering in Israel and the region (meters)</td></tr>
<tr><td>2039</td><td>Israel TM Grid (ITM)</td><td>Survey of Israel, municipal GIS, govmap</td></tr></table>
<p>Web Mercator keeps angles (good for navigation) but stretches area toward the poles. <strong>Never measure distance or area in EPSG:3857</strong>: at Israel's latitude a \"meter\" there is about 0.85 real meters, and in Oslo about 0.5. Use the haversine formula, a geography type, or a local projected system like ITM.</p>`,
        `<p>מסכים הם שטוחים, ולכן מפות משתמשות ב<strong>הטלה</strong> (projection) מ-lat/lon ל-x/y במטרים. כל הטלה מעוותת שטח, זווית או מרחק. אלה שתפגוש, לפי קוד EPSG:</p>
<table><tr><th>EPSG</th><th>שם</th><th>איפה תראה אותה</th></tr>
<tr><td>4326</td><td>WGS 84 lat/lon (במעלות, לא הטלה)</td><td>GPS, GeoJSON ו-APIs</td></tr>
<tr><td>3857</td><td>Web Mercator</td><td>Google Maps, אריחי OpenStreetMap ו-Leaflet</td></tr>
<tr><td>32636</td><td>UTM zone 36N</td><td>הנדסה בישראל ובאזור (במטרים)</td></tr>
<tr><td>2039</td><td>Israel TM Grid (ITM)</td><td>המרכז למיפוי ישראל, GIS עירוני ו-govmap</td></tr></table>
<p>Web Mercator שומרת על זוויות (טוב לניווט), אבל מותחת שטחים ככל שמתקרבים לקטבים. <strong>אף פעם אל תמדוד מרחק או שטח ב-EPSG:3857</strong>: בקו הרוחב של ישראל \"מטר\" שם שווה בערך 0.85 מטר אמיתי, ובאוסלו בערך 0.5. תשתמש בנוסחת haversine, בטיפוס geography, או במערכת מוטלת מקומית כמו ITM.</p>`),
      sec("lat,lon or lon,lat? The bug everyone ships", "סדר הצירים: הבאג שכולם מעלים לפרודקשן",
        `<p>There is no single convention:</p>
<table><tr><th>lat, lon (y, x)</th><th>lon, lat (x, y)</th></tr>
<tr><td>Google Maps URLs, most phone APIs, NMEA, spoken coordinates</td><td>GeoJSON (RFC 7946), PostGIS <code>ST_MakePoint</code>, OSRM, Mapbox, Redis <code>GEOADD</code>, WKT <code>POINT(x y)</code></td></tr></table>
<p>The symptom is easy to recognize once you know it: Israeli points swapped become <code>34.78, 32.08</code> read as latitude 34.78, longitude 32.08, which lands in Turkey. Points in the US end up in Antarctica or fail validation (latitude 120 doesn't exist).</p>
<blockquote>⚠️ Production tip: name fields <code>lat</code>/<code>lon</code>, never <code>x</code>/<code>y</code> or <code>coord[0]</code>. Validate ranges on input, and add one test with a point you know well (your office) that asserts the result lands in the right country.</blockquote>`,
        `<p>אין מוסכמה אחת:</p>
<table><tr><th>lat, lon (y, x)</th><th>lon, lat (x, y)</th></tr>
<tr><td>כתובות של Google Maps, רוב ה-APIs בטלפונים, NMEA וקואורדינטות שמקריאים בעל-פה</td><td>GeoJSON (RFC 7946), <code>ST_MakePoint</code> של PostGIS, OSRM, Mapbox, <code>GEOADD</code> של Redis ו-<code>POINT(x y)</code> ב-WKT</td></tr></table>
<p>הסימפטום קל לזיהוי ברגע שמכירים אותו: נקודות בישראל שהתהפכו הופכות ל-<code>34.78, 32.08</code>, שנקרא כקו רוחב 34.78 וקו אורך 32.08, וזה נוחת בטורקיה. נקודות בארה"ב מגיעות לאנטארקטיקה או נכשלות בבדיקת תקינות (קו רוחב 120 לא קיים).</p>
<blockquote>⚠️ טיפ לפרודקשן: תקרא לשדות <code>lat</code> ו-<code>lon</code>, אף פעם לא <code>x</code> ו-<code>y</code> ולא <code>coord[0]</code>. תבדוק טווחים בקלט, ותוסיף בדיקה אחת עם נקודה שאתה מכיר טוב (המשרד שלך) שמוודאת שהתוצאה נוחתת במדינה הנכונה.</blockquote>`)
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
    mnemonic: t("GeoJSON goes x-first: longitude leads. If Tel Aviv lands in Turkey, you swapped it.", "GeoJSON הולך x קודם: קו האורך מוביל. אם תל אביב נוחתת בטורקיה, הפכת את הסדר."),
    pitfalls: [
      t("Measuring distances in Web Mercator meters. They are stretched by 1/cos(latitude): about 18% too long in Israel.",
        "למדוד מרחקים במטרים של Web Mercator. הם מתוחים פי 1 חלקי cos של קו הרוחב: בערך 18% ארוך מדי בישראל."),
      t("Comparing GPS altitude with a map's height. One is above the ellipsoid, the other above sea level: about 20 m apart in Israel.",
        "להשוות גובה מ-GPS לגובה ממפה. אחד הוא מעל האליפסואיד והשני מעל פני הים: בישראל ההפרש בערך 20 מטר."),
      t("Storing 7 decimal digits in a float32. You lose a meter or two, and the map jitters at high zoom.",
        "לשמור 7 ספרות אחרי הנקודה ב-float32. אתה מאבד מטר או שניים, והמפה רועדת בזום גבוה.")
    ],
    interview: [
      qa("A customer says pins in Israel show up in Turkey. Your first guess?", "לקוח אומר שסיכות בישראל מופיעות בטורקיה. מה הניחוש הראשון שלך?",
        "Swapped axis order: lon,lat read as lat,lon (or the reverse). Israel at 32N 35E becomes 35N 32E, which is Turkey. I'd check every boundary: GeoJSON is lon,lat, Google Maps URLs are lat,lon, PostGIS ST_MakePoint is x,y.",
        "סדר צירים הפוך: lon,lat שנקרא כ-lat,lon (או להפך). ישראל, ב-32 צפון ו-35 מזרח, הופכת ל-35 צפון ו-32 מזרח, שזו טורקיה. הייתי בודק כל מעבר בין רכיבים: ב-GeoJSON הסדר הוא lon,lat, בכתובות של Google Maps הוא lat,lon, ו-ST_MakePoint של PostGIS מקבל x,y."),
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
    analogy: t("Arriving at a new city without a map: you can walk around reading street signs for half an hour (cold start), or a friend can text you a photo of the map and say \"you're near the train station\" (A-GPS). Same city, same signs, a hundred times faster.",
      "להגיע לעיר חדשה בלי מפה: אפשר להסתובב חצי שעה ולקרוא שלטי רחוב (cold start), או שחבר ישלח לך תמונה של המפה ויגיד \"אתה ליד תחנת הרכבת\" (A-GPS). אותה עיר, אותם שלטים, מהר פי מאה."),
    sections: [
      sec("Cold, warm and hot starts", "שלושה מצבי התחלה של המקלט",
        `<p><strong>TTFF</strong> (time to first fix) depends on what the receiver already knows:</p>
<table><tr><th>Start</th><th>Knows</th><th>Typical TTFF</th></tr>
<tr><td>Cold</td><td>Nothing: no time, position, almanac or ephemeris</td><td>30 s to several minutes (a full almanac takes 12.5 min)</td></tr>
<tr><td>Warm</td><td>Rough time, position and almanac, but old ephemeris</td><td>about 30 s</td></tr>
<tr><td>Hot</td><td>Valid ephemeris (less than about 4 h old)</td><td>1 to 5 s</td></tr>
<tr><td>A-GPS</td><td>Everything, downloaded from a server</td><td>1 to 5 s, even \"cold\"</td></tr></table>
<p>The slow part is the 50 bit/s navigation message: each satellite sends its own ephemeris every 30 s, and a weak signal may lose bits and have to wait for the next round.</p>`,
        `<p><strong>TTFF</strong> (time to first fix) תלוי במה שהמקלט כבר יודע:</p>
<table><tr><th>התחלה</th><th>מה הוא יודע</th><th>TTFF טיפוסי</th></tr>
<tr><td>Cold</td><td>כלום: לא זמן, לא מיקום, לא almanac ולא ephemeris</td><td>מ-30 שניות ועד כמה דקות (almanac מלא לוקח 12.5 דקות)</td></tr>
<tr><td>Warm</td><td>זמן ומיקום משוערים ו-almanac, אבל ephemeris ישן</td><td>בערך 30 שניות</td></tr>
<tr><td>Hot</td><td>ephemeris בתוקף (פחות מ-4 שעות בערך)</td><td>1 עד 5 שניות</td></tr>
<tr><td>A-GPS</td><td>הכול, שהורד משרת</td><td>1 עד 5 שניות, גם כשזה \"cold\"</td></tr></table>
<p>החלק האיטי הוא הודעת הניווט בקצב של 50 ביט לשנייה: כל לוויין שולח את ה-ephemeris שלו כל 30 שניות, ואות חלש יכול לאבד ביטים ולחכות לסיבוב הבא.</p>`),
      sec("A-GPS: the internet as a shortcut", "A-GPS: האינטרנט בתור קיצור דרך",
        `<p><strong>Assisted GPS</strong> moves the slow download to the fast network. A server (run by the phone vendor, chipmaker or carrier) tracks every satellite with reference stations and sends:</p>
<ul><li>Ephemeris and almanac for every constellation, often <strong>predicted for up to 7 days</strong> (extended ephemeris), so the phone can start fast even offline.</li>
<li>Accurate time and a rough position (from the cell tower or Wi-Fi), so the receiver searches only the codes and Doppler shifts that make sense.</li></ul>
<p>Carriers use the <strong>SUPL</strong> protocol (OMA, TCP port 7275, usually over TLS); phone OSes also download assistance files over HTTPS. In <em>MS-based</em> mode the phone computes the fix; in <em>MS-assisted</em> mode it sends raw measurements and the server computes it (used for emergency calls).</p>
<blockquote>💡 Real world: a phone that was off on a long flight lands, and the map takes a minute to find you. The assistance data expired, and the roaming SIM has no data yet. Once data is on, the fix is instant.</blockquote>`,
        `<p><strong>Assisted GPS</strong> מעביר את ההורדה האיטית לרשת המהירה. שרת (של יצרן הטלפון, יצרן השבב או הספק הסלולרי) עוקב אחרי כל הלוויינים בעזרת תחנות ייחוס ושולח:</p>
<ul><li>ephemeris ו-almanac לכל מערכות הלוויינים, לעתים קרובות <strong>חזויים עד 7 ימים קדימה</strong> (extended ephemeris), כדי שהטלפון יוכל להתחיל מהר גם בלי רשת.</li>
<li>זמן מדויק ומיקום גס (מהאנטנה הסלולרית או מ-Wi-Fi), כדי שהמקלט יחפש רק את הקודים ואת סטיות ה-Doppler שהגיוניות.</li></ul>
<p>ספקים סלולריים משתמשים בפרוטוקול <strong>SUPL</strong> (של OMA, ב-TCP port 7275, בדרך כלל מעל TLS); מערכות ההפעלה של הטלפונים גם מורידות קבצי עזר ב-HTTPS. במצב <em>MS-based</em> הטלפון מחשב את המיקום; במצב <em>MS-assisted</em> הוא שולח מדידות גולמיות והשרת מחשב (משמש לשיחות חירום).</p>
<blockquote>💡 מהשטח: טלפון שהיה כבוי בטיסה ארוכה נוחת, והמפה לוקחת דקה למצוא אותך. נתוני העזר פגו, וה-SIM ב-roaming עוד בלי data. ברגע שיש data, המיקום מגיע מיד.</blockquote>`),
      sec("Fused location: GPS is just one input", "Fused location: GPS הוא רק קלט אחד",
        `<p>Apps rarely talk to the GNSS chip directly. They ask the OS, which <em>fuses</em> several sources:</p>
<table><tr><th>Source</th><th>Accuracy</th><th>Power</th><th>Works indoors</th></tr>
<tr><td>GNSS</td><td>3 to 5 m open sky, 10 to 50 m in a city</td><td>High</td><td>No</td></tr>
<tr><td>Wi-Fi (known access points)</td><td>10 to 40 m</td><td>Low</td><td>Yes</td></tr>
<tr><td>Cell towers</td><td>100 m to several km</td><td>Very low</td><td>Yes</td></tr>
<tr><td>Motion sensors (accelerometer, gyro, barometer)</td><td>Relative only, drifts</td><td>Very low</td><td>Yes</td></tr></table>
<p>Wi-Fi positioning works because the vendor has a database that maps access point MAC addresses (BSSIDs) to locations, collected from millions of phones that saw the same networks together with GPS.</p>
<p>On Android this is the <strong>Fused Location Provider</strong>; on iOS, <strong>Core Location</strong>. You choose a priority (high accuracy, balanced, low power) and an interval, and the OS decides which radios to turn on. The reported <code>accuracy</code> is a radius: on Android it is the 68% confidence circle, so about a third of real positions fall <em>outside</em> it.</p>`,
        `<p>אפליקציות כמעט אף פעם לא מדברות ישירות עם שבב ה-GNSS. הן מבקשות ממערכת ההפעלה, וזו <em>משלבת</em> (fuses) כמה מקורות:</p>
<table><tr><th>מקור</th><th>דיוק</th><th>צריכת חשמל</th><th>עובד בתוך מבנה</th></tr>
<tr><td>GNSS</td><td>3 עד 5 מטר בשמיים פתוחים, 10 עד 50 מטר בעיר</td><td>גבוהה</td><td>לא</td></tr>
<tr><td>Wi-Fi (נקודות גישה מוכרות)</td><td>10 עד 40 מטר</td><td>נמוכה</td><td>כן</td></tr>
<tr><td>אנטנות סלולריות</td><td>מ-100 מטר ועד כמה קילומטרים</td><td>נמוכה מאוד</td><td>כן</td></tr>
<tr><td>חיישני תנועה (מד תאוצה, gyro, ברומטר)</td><td>יחסי בלבד, נסחף</td><td>נמוכה מאוד</td><td>כן</td></tr></table>
<p>מיקום לפי Wi-Fi עובד כי ליצרן יש database שממפה כתובות MAC של נקודות גישה (BSSIDs) למיקומים. הוא נאסף ממיליוני טלפונים שראו את אותן רשתות יחד עם GPS.</p>
<p>ב-Android זה ה-<strong>Fused Location Provider</strong>, וב-iOS זה <strong>Core Location</strong>. אתה בוחר עדיפות (דיוק גבוה, מאוזן, חיסכון בחשמל) ותדירות, ומערכת ההפעלה מחליטה אילו רכיבי רדיו להדליק. ה-<code>accuracy</code> שמדווח הוא רדיוס: ב-Android זה עיגול של 68% ביטחון, כלומר בערך שליש מהמיקומים האמיתיים נופלים <em>מחוץ</em> לו.</p>`),
      sec("Battery: the real product constraint", "סוללה: המגבלה האמיתית של המוצר",
        `<p>A GNSS receiver tracking continuously can use tens of milliwatts, and waking the CPU and radio to upload each fix costs more. A delivery or fitness app that asks for high accuracy every second can drain a battery in a few hours.</p>
<ul><li><strong>Match the interval to the need</strong>: turn-by-turn wants 1 s; a delivery courier map is fine with 5 to 15 s; \"which city am I in\" wants minutes and low-power mode.</li>
<li><strong>Batch</strong>: let the OS collect fixes and deliver them every few minutes (Android <code>setMaxUpdateDelayMillis</code>).</li>
<li><strong>Geofences</strong> instead of polling: the OS wakes you only when the device enters or leaves an area.</li>
<li><strong>Background limits</strong>: both Android and iOS throttle background location heavily and show the user a permission prompt. Design for it from the start.</li></ul>`,
        `<p>מקלט GNSS שעוקב ברציפות יכול לצרוך עשרות מיליוואט, ולהעיר את המעבד ואת הרדיו כדי להעלות כל מיקום עולה עוד יותר. אפליקציית משלוחים או ספורט שמבקשת דיוק גבוה כל שנייה יכולה לרוקן סוללה תוך כמה שעות.</p>
<ul><li><strong>תתאים את התדירות לצורך</strong>: ניווט פנייה-אחר-פנייה צריך שנייה; מפה של שליח מסתדרת עם 5 עד 15 שניות; \"באיזו עיר אני\" צריך דקות ומצב חיסכון בחשמל.</li>
<li><strong>Batching</strong>: תן למערכת ההפעלה לאסוף מיקומים ולמסור אותם כל כמה דקות (ב-Android עם <code>setMaxUpdateDelayMillis</code>).</li>
<li><strong>Geofences</strong> במקום polling: מערכת ההפעלה מעירה אותך רק כשהמכשיר נכנס לאזור או יוצא ממנו.</li>
<li><strong>מגבלות רקע</strong>: גם Android וגם iOS מגבילים מאוד מיקום ברקע ומציגים למשתמש בקשת הרשאה. תתכנן את זה מההתחלה.</li></ul>`)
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
    analogy: t("Timing a shout across a valley: the air is thicker in some places (atmosphere), your stopwatch is a bit slow (clock), the friend isn't exactly where you think (orbit), and sometimes you hear the echo off a cliff before you hear the real voice (multipath). Each is small. Add them up, and you're meters off.",
      "למדוד זמן של צעקה מעבר לעמק: האוויר סמיך יותר בחלק מהמקומות (אטמוספרה), שעון העצר שלך קצת איטי (שעון), החבר לא בדיוק איפה שאתה חושב (מסלול), ולפעמים אתה שומע את ההד מהצוק לפני הקול האמיתי (multipath). כל אחד מהם קטן. תחבר אותם, ואתה טועה במטרים."),
    sections: [
      sec("The error budget", "תקציב השגיאות",
        `<p>Typical one-sigma range errors for a single-frequency receiver:</p>
<table><tr><th>Source</th><th>Typical error</th><th>Fixed by</th></tr>
<tr><td>Ionosphere (charged upper atmosphere)</td><td>2 to 10 m, much more in solar storms</td><td>A broadcast model removes about half; a second frequency removes most</td></tr>
<tr><td>Troposphere (weather, humidity)</td><td>about 2.4 m straight up, more at low elevation, mostly modeled</td><td>Models; skip satellites below 10 to 15°</td></tr>
<tr><td>Satellite clock and orbit</td><td>under 1 m today</td><td>Control segment; precise products for PPP</td></tr>
<tr><td>Multipath (reflections)</td><td>0.5 m in the open, 10 to 100 m in an urban canyon</td><td>Antenna design, dual-frequency, 3D city models, sensor fusion</td></tr>
<tr><td>Receiver noise</td><td>0.1 to 1 m</td><td>Better chips, averaging</td></tr></table>
<p>Combine them (root sum of squares) into a range error, the <strong>UERE</strong>, then multiply by DOP. The official GPS standard promises 95% of fixes within about 9 m horizontally worldwide; a smartphone in open sky usually lands within <strong>about 5 m</strong>.</p>`,
        `<p>שגיאות מרחק טיפוסיות (סטיית תקן אחת) למקלט עם תדר אחד:</p>
<table><tr><th>מקור</th><th>שגיאה טיפוסית</th><th>מה מתקן</th></tr>
<tr><td>יונוספרה (השכבה הטעונה באטמוספרה העליונה)</td><td>2 עד 10 מטר, והרבה יותר בסערות שמש</td><td>מודל שמשודר מוריד בערך חצי; תדר שני מוריד את רובה</td></tr>
<tr><td>טרופוספרה (מזג אוויר, לחות)</td><td>בערך 2.4 מטר ישר למעלה, יותר בזווית נמוכה, ובעיקר ממודלת</td><td>מודלים; לוותר על לוויינים מתחת ל-10 עד 15 מעלות</td></tr>
<tr><td>השעון והמסלול של הלוויין</td><td>פחות ממטר היום</td><td>מקטע הבקרה; מוצרים מדויקים עבור PPP</td></tr>
<tr><td>Multipath (החזרות)</td><td>חצי מטר בשטח פתוח, 10 עד 100 מטר ברחוב צר בין בניינים</td><td>תכנון אנטנה, שני תדרים, מודלים תלת-ממדיים של העיר ושילוב חיישנים</td></tr>
<tr><td>רעש במקלט</td><td>0.1 עד 1 מטר</td><td>שבבים טובים יותר, מיצוע</td></tr></table>
<p>מחברים אותם (שורש סכום הריבועים) לשגיאת מרחק אחת, ה-<strong>UERE</strong>, ומכפילים ב-DOP. התקן הרשמי של GPS מבטיח ש-95% מהמיקומים יהיו בטווח של בערך 9 מטר אופקית בכל העולם; סמארטפון בשמיים פתוחים נוחת בדרך כלל בטווח של <strong>בערך 5 מטר</strong>.</p>`),
      sec("Urban canyons and multipath", "רחובות צרים ו-multipath",
        `<p>Between tall buildings, the direct line to many satellites is blocked, and what reaches you is a <strong>reflection</strong> off a glass wall. A reflection travels further, so the pseudorange is too long, and the fix is pushed away from the building, often to the other side of the street or into a block.</p>
<ul><li><strong>NLOS</strong> (non-line-of-sight): only the reflection arrives. The worst case: tens of meters, with no warning.</li>
<li>Remaining satellites are all along the street axis, so DOP across the street is bad.</li>
<li>Typical symptom: a runner's track zig-zags between parallel streets; a ride-hailing pickup pin is on the wrong side of the road.</li></ul>
<p>Mitigations in modern phones: dual-frequency (L5/E5a has a sharper code that resists multipath), <strong>3D mapping aided</strong> positioning (the vendor knows the buildings and predicts which satellites are blocked), and fusing with Wi-Fi and motion sensors.</p>`,
        `<p>בין בניינים גבוהים, הקו הישיר להרבה לוויינים חסום, ומה שמגיע אליך הוא <strong>החזרה</strong> מקיר זכוכית. ההחזרה עוברת דרך ארוכה יותר, אז ה-pseudorange ארוך מדי, והמיקום נדחף הרחק מהבניין, הרבה פעמים לצד השני של הרחוב או לתוך בלוק בניינים.</p>
<ul><li><strong>NLOS</strong> (non-line-of-sight): מגיעה רק ההחזרה. המקרה הגרוע: עשרות מטרים, בלי שום אזהרה.</li>
<li>הלוויינים שנשארו נמצאים כולם לאורך ציר הרחוב, אז ה-DOP לרוחב הרחוב גרוע.</li>
<li>סימפטום טיפוסי: מסלול של רץ קופץ בזיגזג בין רחובות מקבילים; סיכה של נקודת איסוף במונית נמצאת בצד הלא נכון של הכביש.</li></ul>
<p>מה טלפונים מודרניים עושים נגד זה: שני תדרים (ל-L5/E5a יש קוד חד יותר שעמיד יותר ל-multipath), מיקום <strong>בעזרת מיפוי תלת-ממדי</strong> (היצרן מכיר את הבניינים וחוזה אילו לוויינים חסומים), ושילוב עם Wi-Fi וחיישני תנועה.</p>`),
      sec("Dual frequency: cancelling the ionosphere", "שני תדרים: לבטל את היונוספרה",
        `<p>The ionosphere delays a signal by an amount proportional to <strong>1/f²</strong>. Measure the same satellite on two frequencies and the difference tells you the delay:</p>
<pre>P_IF = (f1² · P1 − f2² · P2) / (f1² − f2²)     # "ionosphere-free" combination</pre>
<p>That removes over 99% of the ionospheric error, the biggest single term. It's why survey receivers have always been dual-frequency, and why phones since about 2018 with L1 + L5 (GPS) and E1 + E5a (Galileo) do noticeably better.</p>
<p>The cost: the combination amplifies noise about 3×, so it shines with clean, strong signals. In space weather events (strong solar storms) single-frequency users can see errors of tens of meters; dual-frequency users barely notice.</p>`,
        `<p>היונוספרה מעכבת את האות בכמות שפרופורציונלית ל-<strong>1/f²</strong>. מודדים את אותו לוויין בשני תדרים, וההפרש אומר מה העיכוב:</p>
<pre>P_IF = (f1² · P1 − f2² · P2) / (f1² − f2²)     # "ionosphere-free" combination</pre>
<p>זה מוריד יותר מ-99% מהשגיאה של היונוספרה, הגורם הבודד הגדול ביותר. בגלל זה מקלטי מדידה תמיד עבדו עם שני תדרים, ובגלל זה טלפונים משנת 2018 בערך עם L1 ו-L5 (ב-GPS), ועם E1 ו-E5a (ב-Galileo), עובדים טוב יותר באופן מורגש.</p>
<p>המחיר: השילוב מגדיל את הרעש פי 3 בערך, אז הוא מצטיין כשהאותות נקיים וחזקים. בזמן סערות שמש חזקות, משתמשים עם תדר אחד יכולים לראות שגיאות של עשרות מטרים; משתמשים עם שני תדרים כמעט לא מרגישים.</p>`),
      sec("Reading accuracy numbers honestly", "לקרוא מספרי דיוק ביושר",
        `<p>\"Accurate to 3 m\" means nothing until you know the statistic:</p>
<table><tr><th>Metric</th><th>Meaning</th><th>Relative size</th></tr>
<tr><td>CEP / 50%</td><td>Half of the fixes fall inside</td><td>1×</td></tr>
<tr><td>1σ / RMS / 68%</td><td>Android's \"accuracy\"</td><td>about 1.2×</td></tr>
<tr><td>95% (2DRMS ≈ 98%)</td><td>Aviation and the GPS standard</td><td>about 2 to 2.5×</td></tr></table>
<p>So a chip sold as \"2.5 m CEP\" may be 6 m at 95%, in open sky. In a product, measure your own distribution: log fixes at a surveyed point for a day, or compare against RTK ground truth, and report p50 and p95, like you would for latency.</p>
<blockquote>⚠️ Precision is not accuracy. A fix can be very stable (precise) and still 20 m off (inaccurate) if it locked onto a reflection. Averaging helps with noise, never with a bias.</blockquote>`,
        `<p>\"מדויק ל-3 מטר\" לא אומר כלום עד שיודעים לאיזו סטטיסטיקה מתכוונים:</p>
<table><tr><th>מדד</th><th>משמעות</th><th>גודל יחסי</th></tr>
<tr><td>CEP / 50%</td><td>חצי מהמיקומים נופלים בפנים</td><td>1×</td></tr>
<tr><td>1σ / RMS / 68%</td><td>ה-\"accuracy\" של Android</td><td>בערך 1.2×</td></tr>
<tr><td>95% (או 2DRMS, בערך 98%)</td><td>תעופה והתקן של GPS</td><td>בערך 2 עד 2.5×</td></tr></table>
<p>כלומר, שבב שנמכר כ-\"2.5 m CEP\" יכול להיות 6 מטר ב-95%, וזה בשמיים פתוחים. במוצר, תמדוד את ההתפלגות שלך: תאסוף מיקומים בנקודה ממופה במשך יום, או תשווה מול RTK כאמת מידה, ותדווח p50 ו-p95, כמו שהיית עושה עם latency.</p>
<blockquote>⚠️ יציבות היא לא דיוק. מיקום יכול להיות יציב מאוד (precise) ועדיין לטעות ב-20 מטר (inaccurate) אם הוא ננעל על החזרה. מיצוע עוזר נגד רעש, אף פעם לא נגד הטיה קבועה.</blockquote>`)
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
    analogy: t("Spilling water at your start point: it spreads down every street at once, and the first drop to reach your destination traced the fastest route (Dijkstra). A* tilts the table toward the destination. Contraction hierarchies are knowing in advance that between cities you always take the highway, so you never pour water into village side streets.",
      "תשפוך מים בנקודת ההתחלה: הם מתפשטים בכל הרחובות בבת אחת, והטיפה הראשונה שמגיעה ליעד עברה במסלול המהיר ביותר (Dijkstra). A* מטה את השולחן לכיוון היעד. Contraction hierarchies זה לדעת מראש שבין ערים תמיד נוסעים בכביש המהיר, ולכן אף פעם לא שופכים מים לסמטאות של כפרים."),
    sections: [
      sec("The road graph", "גרף הכבישים",
        `<p>A routing engine first turns map data (for example OpenStreetMap) into a <strong>directed, weighted graph</strong>:</p>
<ul><li><strong>Nodes</strong>: intersections and points where road attributes change.</li>
<li><strong>Edges</strong>: road segments, one per direction (a one-way street has one edge).</li>
<li><strong>Weights</strong>: travel time = length ÷ speed, from speed limits, road class and history. Not distance: the shortest route through a market at 10 km/h is rarely the fastest.</li>
<li><strong>Turn costs and restrictions</strong>: no left turn here, U-turns are slow, traffic lights add seconds. Engines model these as edge-to-edge transitions.</li>
<li><strong>Profiles</strong>: car, truck (height, weight, hazmat), bike, foot: the same map gives a different graph.</li></ul>
<p>Scale: OpenStreetMap for Israel is a few hundred thousand road nodes; all of Europe is hundreds of millions. That's why the algorithm matters.</p>`,
        `<p>מנוע ניווט קודם כול הופך נתוני מפה (למשל OpenStreetMap) ל<strong>גרף מכוון עם משקלים</strong>:</p>
<ul><li><strong>Nodes</strong>: צמתים ונקודות שבהן תכונות הכביש משתנות.</li>
<li><strong>Edges</strong>: קטעי כביש, אחד לכל כיוון (לרחוב חד-סטרי יש edge אחד).</li>
<li><strong>משקלים</strong>: זמן נסיעה, כלומר אורך חלקי מהירות, לפי המהירות המותרת, סוג הכביש וההיסטוריה. לא מרחק: הדרך הקצרה דרך שוק ב-10 קמ"ש היא כמעט אף פעם לא המהירה.</li>
<li><strong>עלויות פנייה ואיסורים</strong>: אין פנייה שמאלה כאן, פרסה איטית, רמזור מוסיף שניות. המנועים ממדלים את זה כמעבר בין edge ל-edge.</li>
<li><strong>פרופילים</strong>: רכב, משאית (גובה, משקל, חומרים מסוכנים), אופניים, הליכה: אותה מפה נותנת גרף אחר.</li></ul>
<p>סדרי גודל: OpenStreetMap של ישראל הוא כמה מאות אלפי nodes של כבישים; כל אירופה היא מאות מיליונים. בגלל זה האלגוריתם חשוב.</p>`),
      sec("Dijkstra and A*", "Dijkstra ו-A*",
        `<p><strong>Dijkstra</strong> keeps a priority queue of nodes by \"best known time from the start\". It always settles the closest unsettled node and relaxes its edges. When it settles the destination, that time is optimal. Cost: O((V + E) log V). The catch: it explores a circle around the start, in every direction, until the circle reaches the goal.</p>
<p><strong>A*</strong> orders the queue by <code>g + h</code>: the known time so far plus a guess of the time left. If the guess never over-estimates (for example, straight-line distance ÷ the fastest speed on the map), the result is still optimal and the search leans toward the goal. Typically it explores several times fewer nodes.</p>
<pre>while queue:
    node = queue.pop_min()            # by g[node] + h(node)
    if node == goal: return path(node)
    for edge in out_edges(node):
        t = g[node] + edge.seconds + turn_cost(prev[node], edge)
        if t &lt; g.get(edge.to, inf):
            g[edge.to] = t; prev[edge.to] = node
            queue.push(edge.to, t + h(edge.to))</pre>
<p>Make the guess too eager (weighted A*) and it's faster but may return a worse route. Try all three in the playground.</p>`,
        `<p><strong>Dijkstra</strong> מחזיק priority queue של nodes לפי \"הזמן הטוב ביותר הידוע מההתחלה\". הוא תמיד סוגר את ה-node הקרוב ביותר שעוד לא נסגר ומעדכן את ה-edges שלו. כשהוא סוגר את היעד, הזמן הזה אופטימלי. המחיר: O((V + E) log V). הבעיה: הוא סורק עיגול סביב נקודת ההתחלה, לכל הכיוונים, עד שהעיגול מגיע ליעד.</p>
<p><strong>A*</strong> מסדר את התור לפי <code>g + h</code>: הזמן הידוע עד עכשיו ועוד ניחוש של הזמן שנשאר. אם הניחוש אף פעם לא מגזים (למשל, מרחק בקו ישר חלקי המהירות הגבוהה ביותר במפה), התוצאה עדיין אופטימלית, והחיפוש נוטה לכיוון היעד. בדרך כלל הוא סורק פי כמה פחות nodes.</p>
<pre>while queue:
    node = queue.pop_min()            # by g[node] + h(node)
    if node == goal: return path(node)
    for edge in out_edges(node):
        t = g[node] + edge.seconds + turn_cost(prev[node], edge)
        if t &lt; g.get(edge.to, inf):
            g[edge.to] = t; prev[edge.to] = node
            queue.push(edge.to, t + h(edge.to))</pre>
<p>אם תהפוך את הניחוש לאופטימי מדי (weighted A*), החיפוש יהיה מהיר יותר אבל עלול להחזיר מסלול גרוע יותר. תנסה את שלושתם ב-playground.</p>`),
      sec("Speed-ups that make it real-time", "האצות שהופכות את זה לזמן אמת",
        `<p>A* on a continent is still too slow for thousands of requests a second. Production routers pre-process:</p>
<ul><li><strong>Contraction Hierarchies (CH)</strong>: rank nodes by importance, then \"contract\" unimportant ones, adding <em>shortcut</em> edges that keep shortest paths intact. A query runs two small searches, up from the start and up from the goal, that only climb toward more important nodes. Queries take well under a millisecond on a continent. Downside: weights are baked in, and re-processing takes minutes to hours.</li>
<li><strong>Multi-level partitioning (MLD / CRP)</strong>: cut the map into cells, cells into bigger cells, and pre-compute times across each cell's border. New weights only need the cell tables recomputed, in seconds. This is what makes <strong>live traffic</strong> practical.</li>
<li><strong>Time-dependent weights</strong>: the speed on the highway at 08:00 differs from 02:00. Weights become functions of departure time.</li></ul>
<table><tr><th>Engine (open source)</th><th>Algorithms</th></tr>
<tr><td>OSRM</td><td>CH or MLD</td></tr><tr><td>GraphHopper</td><td>CH, landmarks (ALT), flexible mode</td></tr><tr><td>Valhalla</td><td>Tiled graph, bidirectional A*, time-dependent</td></tr></table>`,
        `<p>A* על יבשת שלמה עדיין איטי מדי לאלפי בקשות בשנייה. מנועי ניווט בפרודקשן מעבדים את הגרף מראש:</p>
<ul><li><strong>Contraction Hierarchies (CH)</strong>: מדרגים את ה-nodes לפי חשיבות, ואז \"מכווצים\" את אלה שפחות חשובים ומוסיפים edges של <em>קיצורי דרך</em> ששומרים על המסלולים הקצרים. שאילתה מריצה שני חיפושים קטנים, אחד מההתחלה ואחד מהיעד, שרק מטפסים לכיוון nodes חשובים יותר. שאילתות לוקחות הרבה פחות ממילי-שנייה על יבשת שלמה. החיסרון: המשקלים צרובים פנימה, ועיבוד מחדש לוקח בין דקות לשעות.</li>
<li><strong>חלוקה לרמות (MLD / CRP)</strong>: חותכים את המפה לתאים, ואת התאים לתאים גדולים יותר, ומחשבים מראש זמנים לאורך הגבול של כל תא. משקלים חדשים דורשים רק לחשב מחדש את הטבלאות של התאים, תוך שניות. זה מה שמאפשר <strong>פקקים בזמן אמת</strong>.</li>
<li><strong>משקלים תלויי זמן</strong>: המהירות בכביש המהיר ב-08:00 שונה מזו של 02:00. המשקלים הופכים לפונקציות של שעת היציאה.</li></ul>
<table><tr><th>מנוע (קוד פתוח)</th><th>אלגוריתמים</th></tr>
<tr><td>OSRM</td><td>CH או MLD</td></tr><tr><td>GraphHopper</td><td>CH, landmarks (ALT) ומצב גמיש</td></tr><tr><td>Valhalla</td><td>גרף באריחים, A* דו-כיווני, תלוי זמן</td></tr></table>`),
      sec("A routing service in production", "שירות ניווט בפרודקשן",
        `<p>What sits behind the \"Go\" button:</p>
<ol><li><strong>Geocode</strong> the destination text to a coordinate (a search index over addresses and places).</li>
<li><strong>Snap</strong> start and end to the nearest suitable edge (not a highway for a pedestrian, the right side of a divided road).</li>
<li><strong>Route</strong> on the current weights: static speeds plus the live traffic layer. Usually also 2 to 3 <strong>alternatives</strong> that are meaningfully different, not the same route with one detour.</li>
<li><strong>Build guidance</strong>: turn instructions, lanes, street names, in the user's language.</li>
<li><strong>Return</strong> a polyline (encoded), the ETA and the instructions.</li></ol>
<p>Operational facts: the graph is held in RAM (tens of GB for a continent with CH), so routing servers are memory-bound and are rolled out by loading a new graph file next to the old one and switching. Map data updates daily or weekly; traffic weights every 1 to 5 minutes.</p>
<blockquote>💡 Real world: a new bridge opens but the map update is a week away, so the app keeps routing around it. Map freshness is a pipeline SLO, just like data freshness anywhere else.</blockquote>`,
        `<p>מה יושב מאחורי כפתור ה-\"סע\":</p>
<ol><li><strong>Geocoding</strong> של טקסט היעד לקואורדינטה (אינדקס חיפוש על כתובות ומקומות).</li>
<li><strong>הצמדה</strong> של ההתחלה והסוף ל-edge המתאים הקרוב ביותר (לא כביש מהיר להולך רגל, הצד הנכון של כביש עם הפרדה).</li>
<li><strong>חישוב מסלול</strong> לפי המשקלים הנוכחיים: מהירויות קבועות ועוד שכבת הפקקים החיה. בדרך כלל גם 2 עד 3 <strong>חלופות</strong> ששונות באמת, לא אותו מסלול עם עיקוף אחד.</li>
<li><strong>בניית הנחיות</strong>: הוראות פנייה, נתיבים ושמות רחובות, בשפה של המשתמש.</li>
<li><strong>החזרה</strong> של polyline (מקודד), זמן ההגעה וההוראות.</li></ol>
<p>עובדות תפעוליות: הגרף מוחזק ב-RAM (עשרות GB ליבשת עם CH), ולכן שרתי ניווט מוגבלים בזיכרון, ומעלים גרסה חדשה על ידי טעינה של קובץ גרף חדש ליד הישן ומעבר אליו. נתוני המפה מתעדכנים כל יום או כל שבוע; משקלי הפקקים כל 1 עד 5 דקות.</p>
<blockquote>💡 מהשטח: גשר חדש נפתח, אבל עדכון המפה רק בעוד שבוע, ולכן האפליקציה ממשיכה לעקוף אותו. רעננות המפה היא SLO של pipeline, בדיוק כמו רעננות של דאטה בכל מקום אחר.</blockquote>`)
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
