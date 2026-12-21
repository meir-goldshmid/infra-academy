// Visual explainers for the GPS & Navigation track. Format: CONTENT_SCHEMA.md ("Visual explainer")
window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };
INFRA.visuals = INFRA.visuals || {};
(function () {
  const b = (en, he) => ({ en, he });
  const V = (id, ...list) => { INFRA.visuals[id] = (INFRA.visuals[id] || []).concat(list); };
  const num = (d) => (x) => String(+(+x).toFixed(d));

  V("gps-how-it-works", {
    kind: "scene", h: 300,
    t: b("One-way: satellites shout, the receiver does the math", "בכיוון אחד: הלוויינים צועקים, המקלט מחשב"),
    nodes: {
      s1: [110, 50, "GPS sat 1", "L1 + L5"], s2: [360, 50, "GPS sat 2", "L1 + L5"], s3: [610, 50, "Galileo sat", "E1 + E5a"],
      cs: [110, 250, b("Control", "בקרה"), b("monitor + upload", "ניטור והעלאה"), { w: 150 }],
      rx: [360, 250, b("Receiver", "מקלט"), b("phone / car", "טלפון / רכב"), { w: 140 }],
      app: [610, 250, "App", b("map + server", "מפה ושרת"), { w: 140 }]
    },
    links: [["s1", "rx"], ["s2", "rx"], ["s3", "rx"], ["cs", "s1"], ["rx", "app"]],
    steps: [
      { go: "s1>rx", say: b("A satellite broadcasts its atomic-clock time and its own orbit. It has no idea who is listening.", "לוויין משדר את השעה מהשעון האטומי שלו ואת המסלול של עצמו. אין לו מושג מי מקשיב."), pkt: "PRN 07  t=08:00:00.000000  + ephemeris" },
      { go: ["s2>rx", "s3>rx"], say: b("Every satellite does the same, on the same frequencies, all the time. The receiver hears 8 to 40 of them at once.", "כל הלוויינים עושים אותו דבר, באותם תדרים, כל הזמן. המקלט שומע בין 8 ל-40 מהם בבת אחת.") },
      { hot: ["rx"], set: { rx: "4+ pseudoranges" }, say: b("The receiver measures how late each message arrived and solves four unknowns: x, y, z and its own clock error.", "המקלט מודד באיחור של כמה כל הודעה הגיעה, ופותר ארבעה נעלמים: x, y, z ושגיאת השעון של עצמו."), pkt: "solve x, y, z, b   (67 ms of flight ≈ 20,000 km)" },
      { go: "cs>s1", say: b("A few times a day the control segment uploads corrected orbits and clock offsets to each satellite.", "כמה פעמים ביום מקטע הבקרה מעלה לכל לוויין מסלולים מתוקנים ותיקוני שעון.") },
      { go: "rx>app", say: b("Only now does a position leave the device, and only if an app sends it. GPS itself never knew.", "רק עכשיו מיקום יוצא מהמכשיר, ורק אם אפליקציה שולחת אותו. ה-GPS עצמו אף פעם לא ידע."), pkt: "POST /v1/location {lat, lon, accuracy}" }
    ]
  });

  V("gps-trilateration", {
    kind: "line", after: 4,
    t: b("Same noise, different geometry: position error = DOP × range error", "אותו רעש, גיאומטריה אחרת: שגיאת מיקום = DOP כפול שגיאת מרחק"),
    intro: b("Drag the range error (UERE). The curve shows how satellite geometry multiplies it.", "הזז את שגיאת המרחק (UERE). העקומה מראה איך הגיאומטריה של הלוויינים מכפילה אותה."),
    params: [{ id: "u", label: b("Range error UERE (m)", "שגיאת מרחק UERE (מטר)"), min: .5, max: 10, step: .5, val: 3 }],
    x: { label: "HDOP", min: .5, max: 10, ticks: [.5, 2, 4, 6, 8, 10], fmt: num(1) },
    y: { label: b("Horizontal error (m)", "שגיאה אופקית (מטר)"), min: 0, max: 60, ticks: [0, 10, 20, 30, 40, 50, 60], fmt: num(1) },
    refs: [{ x: 5, label: b("above 5: poor", "מעל 5: גרוע") }],
    series: [{ n: b("Typical (1σ)", "טיפוסי (1σ)"), f: (d, p) => d * p.u }, { n: b("95% of fixes (about 2×)", "95% מהמיקומים (בערך פי 2)"), f: (d, p) => 2 * d * p.u }],
    table: [.8, 1.5, 3, 5, 8],
    note: b("A rule of thumb that assumes equal, independent errors on every satellite.", "כלל אצבע שמניח שגיאות שוות ובלתי תלויות בכל הלוויינים.")
  });

  V("gps-coordinates-datums", {
    kind: "line", after: 1,
    t: b("How long is one degree?", "כמה ארוכה מעלה אחת?"),
    intro: b("A degree of latitude is almost constant. A degree of longitude shrinks toward the poles.", "מעלה של קו רוחב כמעט קבועה. מעלה של קו אורך מתכווצת ככל שמתקרבים לקטבים."),
    x: { label: b("Latitude (°)", "קו רוחב (מעלות)"), min: 0, max: 80, ticks: [0, 20, 32, 50, 65, 80], fmt: num(1) },
    y: { label: b("Kilometers per degree", "קילומטרים למעלה"), min: 0, max: 120, ticks: [0, 20, 40, 60, 80, 100, 120], fmt: num(1) },
    series: [
      { n: b("1° of latitude", "מעלה של קו רוחב"), f: (l) => { const r = l * Math.PI / 180; return 111.132954 - 0.559822 * Math.cos(2 * r) + 0.001175 * Math.cos(4 * r); } },
      { n: b("1° of longitude", "מעלה של קו אורך"), f: (l) => { const r = l * Math.PI / 180; return 111.412840 * Math.cos(r) - 0.09350 * Math.cos(3 * r) + 0.00012 * Math.cos(5 * r); } }
    ],
    refs: [{ x: 32.08, label: b("Tel Aviv", "תל אביב") }],
    table: [0, 29.56, 32.08, 33.28, 51.5, 60],
    note: b("WGS 84 series expansions. Table rows: equator, Eilat, Tel Aviv, Metula, London, Oslo.", "פיתוח בטור על WGS 84. שורות הטבלה: קו המשווה, אילת, תל אביב, מטולה, לונדון ואוסלו.")
  });

  V("gps-phone-fix", {
    kind: "lanes", unit: " s", ml: 110, max: 100, ticks: [0, 20, 40, 60, 80, 100],
    t: b("Time to first fix: cold, warm, hot and assisted", "הזמן עד המיקום הראשון בכל מצב התחלה"),
    intro: b("A weak signal loses bits of the 50 bit/s message, and each lost piece waits for the next 30-second round.", "אות חלש מאבד ביטים מההודעה של 50 ביט לשנייה, וכל חלק שאבד מחכה לסיבוב הבא של 30 שניות."),
    params: [{ id: "l", label: b("Bits lost to a weak signal (%)", "ביטים שאבדו בגלל אות חלש (%)"), min: 0, max: 60, step: 10, val: 0 }],
    legend: [["wait", b("Search for satellites", "חיפוש לוויינים")], ["run", b("Decode orbit data from the sky", "פענוח נתוני מסלול מהשמיים")], ["alt", b("Download over the network", "הורדה דרך הרשת")], ["warm", b("First fix", "מיקום ראשון")]],
    data(p) {
      const rounds = 1 + Math.round(p.l / 20), dec = 30 * rounds;
      const rows = [
        { n: "Cold", s: [[0, 10, "wait"], [10, 10 + dec, "run"], [10 + dec, 12 + dec, "warm"]] },
        { n: "Warm", s: [[0, 3, "wait"], [3, 3 + dec, "run"], [3 + dec, 5 + dec, "warm"]] },
        { n: "Hot", s: [[0, 1.5, "wait"], [1.5, 3, "warm"]] },
        { n: "A-GPS", s: [[0, 1, "alt"], [1, 2.5, "wait"], [2.5, 4, "warm"]] }
      ];
      return { rows, say: b(`Cold start: about <b>${12 + dec} s</b>. With A-GPS: about 4 s, whatever the signal, because nothing has to be decoded from the sky.`, `התחלה קרה (cold start): בערך <b>${12 + dec} שניות</b>. עם A-GPS: בערך 4 שניות, בלי קשר לאות, כי לא צריך לפענח כלום מהשמיים.`) };
    },
    note: b("Rounded, typical values; real receivers differ.", "ערכים טיפוסיים ומעוגלים; מקלטים אמיתיים שונים זה מזה.")
  });

  V("gps-errors-accuracy", {
    kind: "bars", log: true, min: .05, max: 100,
    t: b("The error budget, one source at a time", "תקציב השגיאות, מקור אחר מקור"),
    intro: b("Typical range errors for one satellite measurement. Note the log scale: the city is a different world.", "שגיאות מרחק טיפוסיות למדידה אחת מלוויין אחד. שים לב לסקאלה הלוגריתמית: העיר היא עולם אחר."),
    rows: [
      [b("Ionosphere, single frequency", "יונוספרה, תדר אחד"), 5, b("after the broadcast model, quiet sun", "אחרי המודל המשודר, שמש שקטה"), "2–10 m"],
      [b("Ionosphere, dual frequency", "יונוספרה, שני תדרים"), .1, b("cancelled by the 1/f² trick", "מבוטלת בעזרת הטריק של 1/f²"), "~0.1 m"],
      [b("Troposphere (modeled)", "טרופוספרה (ממודלת)"), .5, b("more at low elevation", "יותר בזווית נמוכה"), "~0.5 m"],
      [b("Satellite clock and orbit", "השעון והמסלול של הלוויין"), .6, null, "< 1 m"],
      [b("Receiver noise", "רעש במקלט"), .3, null, "0.1–1 m"],
      [b("Multipath, open sky", "Multipath, שמיים פתוחים"), .5, null, "~0.5 m"],
      [b("Multipath / NLOS, urban canyon", "Multipath ו-NLOS, רחוב צר"), 30, b("reflections off glass and concrete", "החזרות מזכוכית ובטון"), "10–100 m"]
    ],
    note: b("Rounded one-sigma values. Position error is roughly these combined, times DOP.", "ערכי סטיית תקן מעוגלים. שגיאת המיקום היא בערך השילוב שלהם, כפול DOP.")
  });

  V("nav-routing", {
    kind: "scene", h: 250, after: 4,
    t: b("Behind the Go button", "מאחורי כפתור ה-\"סע\""),
    nodes: {
      app: [80, 120, "App", b("Go!", "סע!")],
      geo: [240, 60, "Geocoder", b("text to lat,lon", "טקסט לקואורדינטה"), { w: 140 }],
      snap: [240, 190, "Snap", b("nearest edge", "ה-edge הקרוב"), { w: 140 }],
      rt: [420, 120, "Router", "MLD + traffic", { w: 140 }],
      tr: [610, 50, b("Traffic", "פקקים"), b("weights every min", "משקלים כל דקה"), { w: 150 }],
      gd: [610, 190, b("Guidance", "הנחיות"), b("turns, lanes", "פניות ונתיבים"), { w: 150 }]
    },
    links: [["app", "geo"], ["app", "snap"], ["geo", "rt"], ["snap", "rt"], ["tr", "rt"], ["rt", "gd"], ["app", "rt"]],
    steps: [
      { go: "app>geo", say: b("The destination text becomes a coordinate, through a search index of addresses and places.", "טקסט היעד הופך לקואורדינטה, דרך אינדקס חיפוש של כתובות ומקומות."), pkt: "\"Dizengoff Center\" -> 32.0754, 34.7752" },
      { go: "app>snap", say: b("Start and end snap to the right edge: not the highway above you, the correct side of a divided road.", "ההתחלה והסוף מוצמדים ל-edge הנכון: לא לכביש המהיר שמעליך, ולצד הנכון של כביש עם הפרדה.") },
      { go: "tr>rt", say: b("The router already holds the graph in RAM. Every minute it swaps in fresh traffic weights, cell by cell.", "ה-router כבר מחזיק את הגרף ב-RAM. כל דקה הוא מחליף משקלי פקקים טריים, תא אחר תא."), set: { rt: "weights v1842" } },
      { go: ["geo>rt", "snap>rt"], hot: ["rt"], say: b("A bidirectional search over the pre-processed graph: milliseconds, plus 2 alternatives that are really different.", "חיפוש דו-כיווני על הגרף שעובד מראש: מילי-שניות, ועוד 2 חלופות ששונות באמת."), pkt: "query 3.1 ms, alternatives: 2" },
      { go: "rt>gd", say: b("The path becomes instructions: turns, lanes and street names, in your language.", "המסלול הופך להוראות: פניות, נתיבים ושמות רחובות, בשפה שלך.") },
      { go: "rt>app", say: b("Back to the phone: an encoded polyline, the ETA and the steps. From here the app follows you and asks again only when you leave the route.", "חזרה לטלפון: polyline מקודד, ה-ETA והצעדים. מכאן האפליקציה עוקבת אחריך ומבקשת שוב רק כשאתה יוצא מהמסלול."), pkt: "{polyline, eta: 47 min, steps: 23}" }
    ]
  });

  V("nav-map-matching-eta", {
    kind: "scene", h: 250, after: 3,
    t: b("Every driver is a traffic sensor", "כל נהג הוא חיישן תנועה"),
    nodes: {
      ph: [70, 120, b("Phones", "טלפונים"), b("1 fix / s", "מיקום בשנייה"), { w: 110 }],
      kf: [205, 120, "Kafka", "key = device", { w: 120 }],
      mm: [345, 120, "Map match", "HMM / Viterbi", { w: 130 }],
      ag: [500, 60, b("Aggregate", "אגרגציה"), b("median / segment", "חציון לכל קטע"), { w: 150 }],
      hist: [500, 190, b("History", "היסטוריה"), b("weekday × hour", "יום × שעה"), { w: 150 }],
      rt: [645, 120, "Routing", b("new weights", "משקלים חדשים"), { w: 120 }]
    },
    links: [["ph", "kf"], ["kf", "mm"], ["mm", "ag"], ["hist", "ag"], ["ag", "rt"]],
    steps: [
      { go: "ph>kf", say: b("Phones in navigation send fixes. Keyed by device, so each trace stays in order.", "טלפונים במצב ניווט שולחים מיקומים. המפתח הוא המכשיר, כדי שכל מסלול יישאר מסודר.") },
      { go: "kf>mm", say: b("Each noisy trace is snapped to roads, and turned into time spent on each segment.", "כל מסלול רועש מוצמד לכבישים, והופך לזמן שהרכב בילה על כל קטע."), pkt: "segment 88213: 41 s  (26 km/h)" },
      { go: "mm>ag", say: b("Per segment and 2-minute window: the median of many cars, with a minimum count. One parked courier can't paint a jam.", "לכל קטע ולכל חלון של 2 דקות: החציון של הרבה רכבים, עם מספר מינימלי. שליח אחד שחונה לא יכול לצבוע פקק."), set: { ag: "median 24 km/h" } },
      { go: "hist>ag", say: b("Few probes? Lean on the historical profile for this weekday and hour.", "מעט probes? נשענים על הפרופיל ההיסטורי של היום והשעה האלה.") },
      { go: "ag>rt", hot: ["rt"], say: b("Fresh weights reach the router. Routes, ETAs and the red lines on the map all change together.", "משקלים טריים מגיעים ל-router. המסלולים, זמני ההגעה והקווים האדומים על המפה משתנים יחד.") }
    ]
  });

  V("nav-dead-reckoning", {
    kind: "line", after: 1,
    t: b("Drift without GPS: why cars count wheel turns", "סחיפה בלי GPS: למה רכבים סופרים סיבובי גלגלים"),
    intro: b("Integrating an accelerometer twice grows with time squared. Wheel speed grows only with distance.", "אינטגרציה כפולה של מד תאוצה גדלה עם ריבוע הזמן. מהירות גלגלים גדלה רק עם המרחק."),
    params: [{ id: "bias", label: b("Accelerometer bias (mg)", "הטיה של מד התאוצה (mg)"), min: .1, max: 10, step: .1, val: 1 }, { id: "d", label: b("Wheel + gyro drift (% of distance)", "סחיפה של גלגלים ו-gyro (% מהמרחק)"), min: .5, max: 5, step: .5, val: 2 }],
    x: { label: b("Seconds without GPS (car at 50 km/h)", "שניות בלי GPS (רכב ב-50 קמ\"ש)"), min: 0, max: 300, ticks: [0, 60, 120, 180, 240, 300], fmt: num(0) },
    y: { label: b("Position error (m)", "שגיאת מיקום (מטר)"), min: 0, max: 200, ticks: [0, 50, 100, 150, 200], fmt: num(1) },
    refs: [{ y: 3.5, label: b("one lane", "נתיב אחד") }],
    series: [{ n: b("Accelerometer, double-integrated", "מד תאוצה, אינטגרציה כפולה"), f: (t, p) => .5 * p.bias * .00981 * t * t }, { n: b("Wheel speed + gyro", "מהירות גלגלים ו-gyro"), f: (t, p) => p.d / 100 * 13.9 * t }],
    table: [10, 30, 60, 120, 300],
    note: b("Error = ½·b·t² for a constant bias; dead reckoning error = drift × distance. Real filters also learn the bias while GPS is good.", "שגיאה = ½·b·t² עבור הטיה קבועה; שגיאת dead reckoning = סחיפה כפול מרחק. filters אמיתיים גם לומדים את ההטיה כשה-GPS טוב.")
  });

  V("gnss-rtk-ppp", {
    kind: "line", after: 2,
    t: b("RTK accuracy grows with distance from the base", "הדיוק של RTK יורד עם המרחק מהבסיס"),
    params: [{ id: "ppm", label: b("Distance-dependent error (ppm)", "שגיאה שתלויה במרחק (ppm)"), min: .5, max: 2, step: .5, val: 1 }],
    x: { label: b("Baseline to the base station (km)", "מרחק לתחנת הבסיס (ק\"מ)"), min: 0, max: 60, ticks: [0, 10, 20, 30, 40, 50, 60], fmt: num(0) },
    y: { label: b("Error (cm)", "שגיאה (ס\"מ)"), min: 0, max: 30, ticks: [0, 5, 10, 15, 20, 25, 30], fmt: num(1) },
    refs: [{ x: 20, label: b("typical single-base range", "טווח טיפוסי לבסיס בודד") }],
    series: [{ n: b("Horizontal", "אופקי"), f: (d, p) => 1 + p.ppm * d * .1 }, { n: b("Vertical (about 2×)", "אנכי (בערך פי 2)"), f: (d, p) => 2 * (1 + p.ppm * d * .1) }],
    table: [1, 5, 10, 20, 40],
    note: b("Typical spec: 1 cm + 1 ppm of the baseline (1 ppm of 1 km is 1 mm). Past ~40 km the ambiguities often won't fix at all.", "מפרט טיפוסי: 1 ס\"מ ועוד 1 ppm מה-baseline (1 ppm מקילומטר הוא מילימטר). מעבר ל-40 ק\"מ בערך, ה-ambiguities הרבה פעמים לא ננעלות בכלל.")
  });

  V("gnss-jamming-spoofing", {
    kind: "scene", h: 300, after: 2,
    t: b("A spoofing takeover, and how to catch it", "השתלטות של spoofing, ואיך תופסים אותה"),
    nodes: {
      s1: [100, 50, "GPS sat"], s2: [300, 50, "Galileo sat"],
      sp: [600, 60, "Spoofer", b("fake sky, +3 dB", "שמיים מזויפים"), { w: 150 }],
      rx: [300, 230, b("Receiver", "מקלט"), "lat 32.81", { w: 140 }],
      chk: [560, 230, b("Cross-checks", "הצלבות"), "IMU · Wi-Fi · OSNMA", { w: 170 }]
    },
    links: [["s1", "rx"], ["s2", "rx"], ["sp", "rx"], ["rx", "chk"]],
    steps: [
      { go: ["s1>rx", "s2>rx"], say: b("Normal: real satellites from all over the sky, weak signals of different strengths.", "מצב רגיל: לוויינים אמיתיים מכל השמיים, אותות חלשים בעוצמות שונות.") },
      { go: "sp>rx", drop: true, say: b("A transmitter sends the same public codes for every satellite, a little stronger than the real ones.", "משדר שולח את אותם קודים ציבוריים לכל הלוויינים, קצת יותר חזק מהאמיתיים."), pkt: "C/N0: every satellite 52 dB-Hz" },
      { hot: ["rx"], set: { rx: "lat 33.82 (BEY)" }, say: b("The receiver locks onto the stronger signals and reports Beirut airport, with an excellent accuracy number.", "המקלט ננעל על האותות החזקים ומדווח על שדה התעופה בביירות, עם מספר דיוק מצוין."), pkt: "accuracy: 4 m   (it's lying)" },
      { go: "rx>chk", hot: ["chk"], set: { chk: "MISMATCH" }, say: b("The checks disagree: 113 km in 5 seconds, the IMU felt no motion, Wi-Fi still sees the same access points, Galileo signatures fail.", "ההצלבות לא מסכימות: 113 ק\"מ ב-5 שניות, ה-IMU לא הרגיש תנועה, ה-Wi-Fi עדיין רואה את אותן נקודות גישה, והחתימות של Galileo נכשלות."), pkt: "jump 113 km in 5 s -> reject" },
      { dead: ["sp"], set: { rx: "degraded: DR" }, say: b("Fall back: last good fix plus dead reckoning and network location, flagged as degraded, and no automatic actions until it clears.", "נפילה לגיבוי: המיקום הטוב האחרון עם dead reckoning ומיקום לפי הרשת, מסומן כפגוע, ובלי פעולות אוטומטיות עד שזה עובר.") }
    ]
  });

  V("gps-time-servers", {
    kind: "line", after: 3,
    t: b("Holdover: how fast each oscillator drifts without GNSS", "Holdover: כמה מהר כל מתנד נסחף בלי GNSS"),
    x: { label: b("Hours without GNSS", "שעות בלי GNSS"), min: 0, max: 48, ticks: [0, 8, 16, 24, 32, 40, 48], fmt: num(1) },
    y: { label: b("Time error (µs)", "שגיאת זמן (µs)"), min: .01, max: 100000, log: true, ticks: [.01, 1, 100, 10000], fmt: (x) => x >= 1000 ? (x / 1000) + " ms" : String(+(+x).toPrecision(2)) },
    refs: [{ y: 1.5, label: b("5G TDD limit 1.5 µs", "הגבול של 5G TDD, 1.5 µs") }],
    series: [{ n: "TCXO (50 ppb)", f: (h) => 50 * h * 3.6 }, { n: "OCXO (1 ppb)", f: (h) => 1 * h * 3.6 }, { n: b("Rubidium (0.03 ppb)", "רובידיום (0.03 ppb)"), f: (h) => .03 * h * 3.6 }],
    table: [1, 4, 8, 24, 48],
    note: b("Frequency offset only: error = ppb × seconds / 1000. Real oscillators also age and react to temperature, so the curves bend up.", "רק סטיית תדר: שגיאה = ppb כפול שניות חלקי 1000. מתנדים אמיתיים גם מזדקנים ומגיבים לטמפרטורה, ולכן העקומות מתעקמות למעלה.")
  });

  V("location-platform-scale", {
    kind: "bars", log: true, min: 1, max: 100000, after: 2,
    t: b("Geohash: each character makes the cell about 6 to 8 times smaller", "Geohash: כל תו מקטין את התא פי 6 עד 8 בערך"),
    rows: [
      [b("4 characters", "4 תווים"), 39100, b("a region", "אזור"), "39 × 19.5 km"],
      [b("5 characters", "5 תווים"), 4890, b("a town", "עיר קטנה"), "4.9 × 4.9 km"],
      [b("6 characters", "6 תווים"), 1220, b("a neighborhood", "שכונה"), "1.2 × 0.6 km"],
      [b("7 characters", "7 תווים"), 153, b("a few blocks", "כמה בלוקים"), "153 × 153 m"],
      [b("8 characters", "8 תווים"), 38.2, b("a building", "בניין"), "38 × 19 m"],
      [b("9 characters", "9 תווים"), 4.8, b("a parking spot", "מקום חניה"), "4.8 × 4.8 m"]
    ],
    note: b("Cell widths at the equator; cells get narrower east-west toward the poles.", "רוחב התאים בקו המשווה; לכיוון הקטבים התאים נעשים צרים יותר במזרח-מערב.")
  });
})();
