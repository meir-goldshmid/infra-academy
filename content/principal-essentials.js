/* Principal Engineer Playbook — essentials: time, auth, IDs, tenancy, security, races, frontend, hashing, bits, encoding. */
window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };

/* ------------------------------------------------------------------ */
INFRA.lessons.push({
  id: "pr-time-timestamps",
  track: "principal",
  order: 70,
  icon: "🕰️",
  level: 2,
  minutes: 13,
  title: { en: "Time & Timestamps: UTC, Time Zones, DST and Clocks", he: "זמן ו-Timestamps: UTC, אזורי זמן, שעון קיץ ושעונים" },
  tldr: {
    en: "Store instants in UTC, store future human events as local time + IANA zone, measure durations with a monotonic clock, and never trust two machines to agree on 'now'.",
    he: "שומרים רגעים ב-UTC, אירועים אנושיים עתידיים כשעה מקומית + אזור IANA, מודדים משכי זמן עם שעון מונוטוני, ולעולם לא סומכים ששתי מכונות מסכימות מה זה 'עכשיו'."
  },
  intro: {
    en: `<p>A clinic calls support: next month's appointments all moved by one hour. Nobody touched the calendar code. On the same day a colleague shows you a latency graph with a request that took minus 40 ms, and asks if your service can travel in time.</p>
<p>Both bugs come from the same assumption, that "a time" is one simple thing. It's really several things: a moment in history, a promise about a clock on a wall, and a length of time. Each one is stored and measured differently. By the end you'll know which is which, what to put in the database, and which clock to ask.</p>`,
    he: `<p>מרפאה מתקשרת לתמיכה: כל התורים של החודש הבא זזו בשעה. אף אחד לא נגע בקוד של היומן. באותו יום קולגה מראה לך גרף latency עם בקשה שלקחה מינוס 40 ms, ושואל אם השירות שלך יודע לנסוע בזמן.</p>
<p>שני הבאגים נולדו מאותה הנחה, ש"זמן" הוא דבר אחד פשוט. בפועל אלה כמה דברים שונים: רגע בהיסטוריה, הבטחה לגבי שעון על הקיר, ומשך זמן. כל אחד מהם נשמר ונמדד אחרת. בסוף השיעור תדע להבדיל ביניהם, מה לשמור ב-DB, ואת איזה שעון לשאול.</p>`
  },
  analogy: {
    en: "UTC is the single master clock at the train company's HQ; every station shows local time on its wall, but the timetable database is written in HQ time. A dentist appointment is different: 'Tuesday 10:00 in Tel Aviv' must stay 10:00 even if the government moves DST next year — so you store the wall-clock promise, not the HQ instant. And a stopwatch (monotonic clock) doesn't care what the wall clock says; if someone adjusts the wall clock mid-race, your stopwatch still measures the race correctly.",
    he: "UTC זה השעון הראשי במטה של רכבת ישראל; בכל תחנה תלוי שעון מקומי, אבל לוח הזמנים ב-DB כתוב בשעון המטה. תור לרופא שיניים זה סיפור אחר: 'שלישי 10:00 בתל אביב' חייב להישאר 10:00 גם אם הממשלה תזיז את שעון הקיץ בשנה הבאה — אז שומרים את ההבטחה בשעון הקיר, לא את הרגע במטה. ו-stopwatch (שעון מונוטוני) לא מתעניין מה שעון הקיר אומר; אם מישהו מכוון את שעון הקיר באמצע ריצה, ה-stopwatch עדיין מודד נכון."
  },
  sections: [
    {
      h: { en: "A moment, or a promise about the wall clock?", he: "רגע, או הבטחה לגבי שעון הקיר?" },
      body: {
        en: `<p>People use the word "time" for two different things, and the clinic's bug is what happens when you mix them.</p>
<p>The first is an <strong>instant</strong>: one point on the universal timeline. "The payment happened at <code>2026-11-13T08:15:02Z</code>" is the same moment in every country, whatever the clocks there show. Logs, events, <code>created_at</code> and expiry times are all instants. Store them in UTC, or as an epoch number.</p>
<p>The second is <strong>civil time</strong>, also called wall-clock time: what a person reads on a clock in a certain place. "The meeting is every Monday at 09:00 Asia/Jerusalem." To turn that into an instant you need the time-zone rules <em>at that future date</em>, and governments change them. So you can't compute the instant today and forget the rest.</p>
<p>When you design a column, ask which of the two it holds. The table gives the answer for the common cases:</p>
<table>
<tr><th>Data</th><th>Store as</th></tr>
<tr><td>Log line, event, created_at</td><td>UTC instant (<code>timestamptz</code>)</td></tr>
<tr><td>Token expiry, TTL</td><td>UTC instant / epoch seconds</td></tr>
<tr><td>Future appointment</td><td>local datetime + IANA zone</td></tr>
<tr><td>Birthday, holiday</td><td>plain date (no time, no zone)</td></tr>
<tr><td>Store opening hours</td><td>local time + zone</td></tr>
</table>
<blockquote>💡 Real world: Israel changed its DST rules in 2013, and countries like Egypt, Mexico and Brazil have changed theirs too, sometimes with only weeks of notice. An app that stored future meetings as UTC instants shifted them by an hour. The IANA tz database (<code>tzdata</code>) ships several releases a year because of this.</blockquote>
<p>Now that you know what you're storing, how do you write it down so that nobody misreads it?</p>`,
        he: `<p>המילה "זמן" משמשת לשני דברים שונים, והבאג של המרפאה הוא מה שקורה כשמערבבים ביניהם.</p>
<p>הראשון הוא <strong>רגע (instant)</strong>: נקודה אחת על ציר הזמן האוניברסלי. "התשלום קרה ב-<code>2026-11-13T08:15:02Z</code>" זה אותו רגע בכל מדינה, לא משנה מה השעונים שם מראים. לוגים, events, השדה <code>created_at</code> וזמני תפוגה הם כולם רגעים. שמור אותם ב-UTC או כמספר epoch.</p>
<p>השני הוא <strong>שעון קיר (civil time)</strong>: מה שאדם קורא על שעון במקום מסוים. "הפגישה כל יום שני ב-09:00 לפי Asia/Jerusalem". כדי להפוך את זה לרגע צריך את חוקי אזור הזמן <em>בתאריך העתידי ההוא</em>, וממשלות משנות אותם. לכן אי אפשר לחשב את הרגע היום ולשכוח מכל השאר.</p>
<p>כשאתה מתכנן עמודה, שאל איזה מהשניים היא מחזיקה. הטבלה עונה על המקרים הנפוצים:</p>
<table>
<tr><th>מידע</th><th>שומרים כ-</th></tr>
<tr><td>שורת לוג, event, created_at</td><td>UTC instant (<code>timestamptz</code>)</td></tr>
<tr><td>תפוגת token, TTL</td><td>UTC instant / epoch seconds</td></tr>
<tr><td>תור עתידי</td><td>local datetime + IANA zone</td></tr>
<tr><td>יום הולדת, חג</td><td>תאריך בלבד (בלי שעה ובלי zone)</td></tr>
<tr><td>שעות פתיחה של חנות</td><td>שעה מקומית + zone</td></tr>
</table>
<blockquote>💡 מהשטח: ישראל שינתה את חוקי שעון הקיץ ב-2013, וגם מדינות כמו מצרים, מקסיקו וברזיל שינו את שלהן, לפעמים בהתראה של שבועות בלבד. אפליקציה ששמרה פגישות עתידיות כרגעים ב-UTC הזיזה אותן בשעה. בגלל שינויים כאלה יוצאות כמה גרסאות בשנה ל-tz database של IANA (<code>tzdata</code>).</blockquote>
<p>עכשיו ברור מה שומרים. איך כותבים את זה כך שאף אחד לא יקרא לא נכון?</p>`
      }
    },
    {
      h: { en: "Writing it down: RFC 3339, ISO 8601 and epoch", he: "איך כותבים את זה: RFC 3339, ISO 8601 ו-epoch" },
      body: {
        en: `<p>The first four lines below are the same moment. The last one is a string that different readers will understand differently:</p>
<pre>RFC 3339 / ISO 8601   2026-11-13T08:15:02.123Z
with offset           2026-11-13T10:15:02.123+02:00
Unix epoch (s)        1794557702
Unix epoch (ms)       1794557702123   (JS Date.now())
Bad: ambiguous        11/03/2026 10:15   (Nov 3 or Mar 11?)</pre>
<p><strong>In APIs, use RFC 3339</strong>, a strict profile of ISO 8601. It's unambiguous, it always carries a <code>Z</code> or an offset, and strings that all end in <code>Z</code> with the same precision sort correctly as plain text.</p>
<p>The second line hides a trap: <strong>an offset is not a zone</strong>. <code>+02:00</code> describes the offset at this instant. It doesn't say that the user is in Jerusalem, since Cairo and Johannesburg also use +02:00 at least part of the year. If you'll need the rules later, store the IANA name (<code>Asia/Jerusalem</code>).</p>
<p>The two epoch lines differ only in their <strong>unit</strong>. Read seconds as milliseconds and you get a date in 1970. Read milliseconds as seconds and you land around the year 58,000. Put the unit in the field name, as in <code>expires_at_ms</code>, and the mistake becomes visible in code review.</p>
<p>Epoch has one more limit, the <strong>year 2038</strong>. A signed 32-bit <code>time_t</code> overflows at <code>2038-01-19T03:14:07Z</code>, which is 2^31 − 1 seconds after 1970. A 64-bit integer solves it, so check the places where 32 bits remain: embedded devices, MySQL <code>TIMESTAMP</code> columns and old file formats.</p>
<p>The format is settled for the wire. The database has its own surprise waiting in a type name.</p>`,
        he: `<p>ארבע השורות הראשונות כאן הן אותו רגע בדיוק. האחרונה היא מחרוזת שכל קורא יבין אחרת:</p>
<pre>RFC 3339 / ISO 8601   2026-11-13T08:15:02.123Z
with offset           2026-11-13T10:15:02.123+02:00
Unix epoch (s)        1794557702
Unix epoch (ms)       1794557702123   (JS Date.now())
Bad: ambiguous        11/03/2026 10:15   (Nov 3 or Mar 11?)</pre>
<p><strong>ב-APIs השתמש ב-RFC 3339</strong>, פרופיל קפדני של ISO 8601. הוא חד-משמעי, תמיד יש בו <code>Z</code> או offset, ומחרוזות שכולן נגמרות ב-<code>Z</code> ובאותה רמת דיוק מתמיינות נכון כטקסט רגיל.</p>
<p>בשורה השנייה מסתתרת מלכודת: <strong>offset הוא לא zone</strong>. הערך <code>+02:00</code> מתאר את ההפרש ברגע הזה. הוא לא אומר שהמשתמש בירושלים, כי גם קהיר ויוהנסבורג נמצאות ב-<code>+02:00</code> לפחות בחלק מהשנה. אם תצטרך את החוקים בהמשך, שמור את השם של IANA (<code>Asia/Jerusalem</code>).</p>
<p>שתי שורות ה-epoch נבדלות רק <strong>ביחידה</strong>. אם קוראים שניות בתור מילישניות מקבלים תאריך ב-1970. אם קוראים מילישניות בתור שניות נוחתים בערך בשנת 58,000. כתוב את היחידה בשם השדה, למשל <code>expires_at_ms</code>, והטעות תבלוט כבר ב-code review.</p>
<p>ל-epoch יש עוד גבול, <strong>שנת 2038</strong>. <code>time_t</code> חתום של 32 ביט גולש ב-<code>2038-01-19T03:14:07Z</code>, שהם 2^31 − 1 שניות אחרי 1970. מספר של 64 ביט פותר את זה, ולכן בדוק איפה נשארו 32 ביט: מכשירים embedded, עמודות <code>TIMESTAMP</code> ב-MySQL ופורמטים ישנים של קבצים.</p>
<p>הפורמט סגור. ל-DB יש הפתעה משלו, והיא מסתתרת בשם של טיפוס.</p>`
      }
    },
    {
      h: { en: "Postgres: timestamp vs timestamptz", he: "Postgres: timestamp מול timestamptz" },
      body: {
        en: `<p>Postgres has two types with almost the same name. You'd expect <code>timestamptz</code> ("with time zone") to remember the zone, but it does <em>not</em>. It converts the input to UTC and stores the instant. When you read it, Postgres shows it in the session's <code>TimeZone</code>. The other type, plain <code>timestamp</code>, stores the digits as they came and has no idea which instant they mean.</p>
<p>In the sample, look first at what happens to 02:30 on the night Israel moves to summer time. Then compare the two tables: one for events, one for appointments.</p>
<pre>SET TimeZone = 'Asia/Jerusalem';
SELECT '2026-03-27 02:30'::timestamptz;
-- DST gap in Israel: 02:00 jumps to 03:00
-- result: 2026-03-27 03:30:00+03

CREATE TABLE events (
  id          bigint PRIMARY KEY,
  happened_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE appointments (
  id        bigint PRIMARY KEY,
  local_at  timestamp NOT NULL,     -- 2027-05-04 10:00
  tz        text NOT NULL           -- 'Asia/Jerusalem'
);
-- compute the instant at read time with current rules:
SELECT local_at AT TIME ZONE tz AS starts_at FROM appointments;</pre>
<p>There was no 02:30 that night, because the clock jumped from 02:00 to 03:00, so Postgres moved it forward to 03:30. The <code>events</code> table uses <code>timestamptz</code>, since an event is an instant. The <code>appointments</code> table uses a plain <code>timestamp</code> on purpose, with the zone in a column beside it, and the last query computes the instant when it's needed, with the rules that are valid now. That is the fix for the clinic.</p>
<blockquote>⚠️ Production tip: Set servers, containers and DB sessions to UTC (<code>TZ=UTC</code>). Convert to the user's zone only at the edge, in the UI or the email template. A server in local time logs the same hour twice every autumn, when DST ends.</blockquote>
<p>So the stored values are right. But where does "now" come from, and can you trust it?</p>`,
        he: `<p>ב-Postgres יש שני טיפוסים עם שם כמעט זהה. היית מצפה ש-<code>timestamptz</code> (כלומר "with time zone") יזכור את האזור, אבל הוא <em>לא</em>. הוא ממיר את הקלט ל-UTC ושומר את הרגע. בקריאה, Postgres מציג אותו לפי ה-<code>TimeZone</code> של ה-session. הטיפוס השני, <code>timestamp</code> רגיל, שומר את הספרות כמו שהגיעו ואין לו מושג לאיזה רגע הן מתכוונות.</p>
<p>בדוגמה, הסתכל קודם על מה שקורה לשעה 02:30 בלילה שבו ישראל עוברת לשעון קיץ. אחר כך השווה בין שתי הטבלאות: אחת לאירועים, אחת לתורים.</p>
<pre>SET TimeZone = 'Asia/Jerusalem';
SELECT '2026-03-27 02:30'::timestamptz;
-- DST gap in Israel: 02:00 jumps to 03:00
-- result: 2026-03-27 03:30:00+03

CREATE TABLE events (
  id          bigint PRIMARY KEY,
  happened_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE appointments (
  id        bigint PRIMARY KEY,
  local_at  timestamp NOT NULL,     -- 2027-05-04 10:00
  tz        text NOT NULL           -- 'Asia/Jerusalem'
);
-- compute the instant at read time with current rules:
SELECT local_at AT TIME ZONE tz AS starts_at FROM appointments;</pre>
<p>באותו לילה לא הייתה בכלל שעה 02:30, כי השעון קפץ מ-02:00 ל-03:00, ולכן Postgres הזיז אותה ל-03:30. הטבלה <code>events</code> משתמשת ב-<code>timestamptz</code>, כי אירוע הוא רגע. הטבלה <code>appointments</code> משתמשת בכוונה ב-<code>timestamp</code> רגיל עם האזור בעמודה לידו, והשאילתה האחרונה מחשבת את הרגע כשצריך אותו, לפי החוקים שתקפים עכשיו. זה התיקון למרפאה.</p>
<blockquote>⚠️ טיפ לפרודקשן: הגדר שרתים, קונטיינרים ו-sessions של DB על UTC (<code>TZ=UTC</code>). המר לאזור של המשתמש רק בקצה, ב-UI או בתבנית המייל. שרת בשעון מקומי רושם את אותה שעה פעמיים בכל סתיו, כששעון הקיץ נגמר.</blockquote>
<p>הערכים ששמרנו נכונים. אבל מאיפה מגיע "עכשיו", ואפשר לסמוך עליו?</p>`
      }
    },
    {
      h: { en: "The request that took minus 40 ms: wall clock, monotonic clock and NTP", he: "הבקשה שלקחה מינוס 40 ms: שעון קיר, שעון מונוטוני ו-NTP" },
      body: {
        en: `<p>A computer has at least two clocks. The <strong>wall clock</strong> (<code>CLOCK_REALTIME</code>, <code>Date.now()</code>, <code>time.time()</code>) tells you what time it is, and it can jump in either direction when NTP corrects it or an admin changes it. The <strong>monotonic clock</strong> (<code>CLOCK_MONOTONIC</code>, <code>performance.now()</code>, <code>time.monotonic()</code>, Go's <code>time.Since</code>) doesn't know the date at all. It only moves forward, and that's exactly what you need for durations, timeouts and latency metrics.</p>
<p>The two halves of this sample look alike. The only difference is which clock they ask:</p>
<pre># Python: measuring a request
start = time.monotonic()
call_service()
elapsed_ms = (time.monotonic() - start) * 1000

# WRONG: may be negative after an NTP step
start = time.time(); ...; time.time() - start</pre>
<p>If NTP moves the wall clock back while the request is running, the end is "earlier" than the start and you get a negative number. That was the request on your colleague's graph. The monotonic version can't do that.</p>
<p>Who moves the wall clock? <strong>NTP</strong>, usually through chrony, compares each server with a time source. In a good datacenter it keeps them within ~1-10 ms, and cloud providers offer a local source (AWS Time Sync at 169.254.169.123, NTP on Google's metadata server). Without it, a VM can drift by seconds per day.</p>
<p>A few milliseconds still matter. The difference between two machines is called <strong>clock skew</strong>, and because of it you can't order events from different hosts by timestamp alone: two writes 2 ms apart on different nodes may be recorded in the wrong order. For order, use logical or hybrid clocks, or a single sequencer. The lesson on <a href="#/lesson/staff-time-ordering">time and ordering</a> is about exactly this.</p>
<p>Two smaller facts complete the picture. <strong>Leap seconds</strong> were a famous source of outages, so Google and AWS "smear" the extra second over 24 h and their clocks never show 23:59:60. They end on 20 May 2027, when UTC becomes continuous. And <strong>client clocks lie</strong>: a phone can be hours off. Don't use its time for expiry, rate limiting or ordering, and record the time the server received the request as well.</p>
<p>With these rules you can already explain most date bugs. Let's test that.</p>`,
        he: `<p>במחשב יש לפחות שני שעונים. <strong>שעון הקיר</strong> (<code>CLOCK_REALTIME</code>, <code>Date.now()</code>, <code>time.time()</code>) אומר מה השעה, והוא יכול לקפוץ לשני הכיוונים כש-NTP מתקן אותו או כשאדמין משנה אותו. <strong>השעון המונוטוני</strong> (<code>CLOCK_MONOTONIC</code>, <code>performance.now()</code>, <code>time.monotonic()</code>, וב-Go <code>time.Since</code>) לא יודע בכלל מה התאריך. הוא רק מתקדם, וזה בדיוק מה שצריך למשכי זמן, ל-timeouts ולמדדי latency.</p>
<p>שני החצאים של הדוגמה נראים דומים. ההבדל היחיד הוא את איזה שעון הם שואלים:</p>
<pre># Python: measuring a request
start = time.monotonic()
call_service()
elapsed_ms = (time.monotonic() - start) * 1000

# WRONG: may be negative after an NTP step
start = time.time(); ...; time.time() - start</pre>
<p>אם NTP מזיז את שעון הקיר אחורה בזמן שהבקשה רצה, הסוף "מוקדם" מההתחלה ומתקבל מספר שלילי. זאת הייתה הבקשה בגרף של הקולגה. לגרסה המונוטונית זה לא יכול לקרות.</p>
<p>מי מזיז את שעון הקיר? <strong>NTP</strong>, בדרך כלל דרך chrony, משווה כל שרת למקור זמן. בדאטה-סנטר טוב הוא מחזיק את השרתים בטווח של בערך 1 עד 10 ms. ספקי הענן נותנים מקור מקומי (ב-AWS זה Time Sync בכתובת 169.254.169.123, וב-Google זה NTP בשרת ה-metadata). בלי זה VM יכול לסטות בשניות ביום.</p>
<p>גם כמה מילישניות משנות. ההפרש בין שתי מכונות נקרא <strong>clock skew</strong>, ובגללו אי אפשר לסדר אירועים מ-hosts שונים לפי timestamp בלבד: שתי כתיבות בהפרש של 2 ms על nodes שונים עלולות להירשם בסדר הפוך. בשביל סדר משתמשים בשעונים לוגיים או היברידיים, או ב-sequencer יחיד. השיעור על <a href="#/lesson/staff-time-ordering">זמן וסדר</a> עוסק בדיוק בזה.</p>
<p>שתי עובדות קטנות משלימות את התמונה. <strong>Leap seconds</strong> היו מקור ידוע לתקלות, ולכן Google וגם AWS "מורחות" (smear) את השנייה הנוספת על 24 שעות, והשעונים שלהן אף פעם לא מראים 23:59:60. הן מתבטלות ב-20 במאי 2027, ומאז UTC רציף. ו<strong>שעונים של לקוחות משקרים</strong>: טלפון יכול להיות בפער של שעות. אל תשתמש בזמן שלו לתפוגה, ל-rate limiting או לסדר, ורשום גם את הזמן שבו השרת קיבל את הבקשה.</p>
<p>עם הכללים האלה אפשר כבר להסביר את רוב הבאגים של תאריכים. בוא נבדוק.</p>`
      }
    },
    {
      h: { en: "A gallery of date bugs you can now explain", he: "גלריית באגים של תאריכים שכבר תדע להסביר" },
      body: {
        en: `<p>Cover the two right columns and try to guess the cause of each bug before you read it:</p>
<table>
<tr><th>Bug</th><th>Cause</th><th>Fix</th></tr>
<tr><td>Nightly job ran twice / skipped</td><td>Cron at 02:30 local on DST change day</td><td>Schedule cron in UTC</td></tr>
<tr><td>"Today's" report missing 2 h</td><td>Day boundary computed in UTC, user in +02:00</td><td>Compute day range in the user's zone</td></tr>
<tr><td>Token valid until 1970</td><td>Seconds parsed as ms</td><td>Units in field names, validate ranges</td></tr>
<tr><td>Adding 1 day = 23 h</td><td>Adding 86400 s across DST</td><td>Use calendar arithmetic in a zone-aware lib</td></tr>
<tr><td>Month +1 from Jan 31</td><td>Feb 31 doesn't exist</td><td>Define clamping rule (Feb 28/29)</td></tr>
<tr><td>Events out of order</td><td>Clock skew across hosts</td><td>Sequence numbers / HLC</td></tr>
<tr><td>Wrong week number</td><td>ISO week vs US week</td><td>Be explicit: ISO 8601 weeks</td></tr>
</table>
<p>Almost every row is one of the mix-ups from this lesson. The cron job and the missing two hours confuse a wall clock with an instant. The token is a unit mistake. "Adding a day" by adding 86,400 seconds treats a calendar step as a duration, and on the day of a DST change those are not the same.</p>
<blockquote>💡 Real world: A good library makes the right choice easy, because it has separate types for these ideas. In JS prefer <code>Temporal</code> (now shipping in browsers) or <code>date-fns-tz</code>/<code>Luxon</code> over the legacy <code>Date</code>. In Java use <code>java.time</code> (<code>Instant</code>, <code>ZonedDateTime</code>). In Python use <code>datetime</code> with <code>zoneinfo</code>, never naive datetimes.</blockquote>
<p>Back to the two tickets. The appointments were stored as UTC instants, so they need a local time plus an IANA zone. The negative request was measured with the wall clock, so it needs the monotonic one. If you remember one thing, make it the question: is this a moment, a promise, or a duration?</p>
<p>From here, <a href="#/lesson/staff-time-ordering">time and ordering in distributed systems</a> goes deeper into skew, and <a href="#/lesson/pr-ids-pagination">IDs and pagination</a> shows what you gain when the time is built into the ID.</p>`,
        he: `<p>הסתר את שתי העמודות האחרונות, ונסה לנחש את הסיבה של כל באג לפני שאתה קורא אותה:</p>
<table>
<tr><th>באג</th><th>סיבה</th><th>תיקון</th></tr>
<tr><td>Job לילי רץ פעמיים / דילג</td><td>Cron ב-02:30 שעון מקומי ביום מעבר שעון</td><td>מתזמנים cron ב-UTC</td></tr>
<tr><td>בדוח "של היום" חסרות שעתיים</td><td>גבולות היום חושבו ב-UTC, המשתמש ב-+02:00</td><td>מחשבים טווח יום באזור של המשתמש</td></tr>
<tr><td>Token בתוקף עד 1970</td><td>שניות פוענחו כמילישניות</td><td>יחידות בשם השדה, בדיקת טווחים</td></tr>
<tr><td>הוספת יום = 23 שעות</td><td>הוספת 86400 שניות על פני DST</td><td>חשבון קלנדרי בספרייה מודעת zone</td></tr>
<tr><td>חודש +1 מ-31 בינואר</td><td>אין 31 בפברואר</td><td>מגדירים כלל clamp (28/29 בפברואר)</td></tr>
<tr><td>Events לא בסדר</td><td>Clock skew בין hosts</td><td>מספרי sequence / HLC</td></tr>
<tr><td>מספר שבוע שגוי</td><td>שבוע ISO מול שבוע אמריקאי</td><td>מפורשים: שבועות ISO 8601</td></tr>
</table>
<p>כמעט כל שורה היא אחד הבלבולים מהשיעור. ה-cron והשעתיים החסרות מבלבלים בין שעון קיר לרגע. ה-token הוא טעות ביחידות. "להוסיף יום" על ידי הוספת 86,400 שניות מתייחס לצעד בלוח השנה כאילו היה משך זמן, וביום של מעבר שעון אלה שני דברים שונים.</p>
<blockquote>💡 מהשטח: ספרייה טובה מקלה על הבחירה הנכונה, כי יש בה טיפוס נפרד לכל אחד מהרעיונות האלה. ב-JS עדיף <code>Temporal</code> (כבר מגיע לדפדפנים) או <code>date-fns-tz</code>/<code>Luxon</code> על פני ה-<code>Date</code> הישן. ב-Java השתמש ב-<code>java.time</code> (<code>Instant</code>, <code>ZonedDateTime</code>). ב-Python השתמש ב-<code>datetime</code> עם <code>zoneinfo</code>, ואף פעם לא בתאריכים naive, כלומר בלי אזור.</blockquote>
<p>נחזור לשתי הפניות. התורים נשמרו כרגעים ב-UTC, ולכן צריך לשמור שעה מקומית ואזור IANA. הבקשה השלילית נמדדה בשעון הקיר, ולכן צריך את המונוטוני. אם תזכור דבר אחד, שתהיה זו השאלה: זה רגע, הבטחה או משך?</p>
<p>מכאן אפשר להמשיך לשיעור על <a href="#/lesson/staff-time-ordering">זמן וסדר במערכות מבוזרות</a>, שנכנס לעומק של skew, ולשיעור על <a href="#/lesson/pr-ids-pagination">מזהים ו-pagination</a>, שמראה מה מרוויחים כשהזמן נמצא בתוך המזהה.</p>`
      }
    }
  ],
  diagram: `user in Tel Aviv            server (TZ=UTC)            DB
 "Mon 09:00"  --local+zone-->  API  --UTC instant-->  timestamptz
     ^                          |
     +--- render in user zone --+

wall clock:  10:00:00 --NTP step back--> 09:59:58   (can jump!)
monotonic :  1500.000 ---------------->  1502.003   (only forward)`,
  handsOn: [
    { cmd: "date -u +%Y-%m-%dT%H:%M:%SZ && date +%s", what: { en: "Print the current UTC time in RFC 3339 and epoch seconds.", he: "מדפיס את הזמן הנוכחי ב-UTC בפורמט RFC 3339 וב-epoch seconds." } },
    { cmd: "TZ=Asia/Jerusalem date -d @2147483647", what: { en: "See the Year-2038 moment (max signed 32-bit epoch) in Israeli time.", he: "רואים את רגע 2038 (ה-epoch המקסימלי ב-32 ביט חתום) בשעון ישראל." } },
    { cmd: "chronyc tracking", what: { en: "Check how far this host's clock is from its NTP source (System time offset).", he: "בודקים כמה השעון של ה-host רחוק ממקור ה-NTP (System time offset)." } },
    { cmd: "psql -c \"SET TimeZone='Asia/Jerusalem'; SELECT now(), now() AT TIME ZONE 'UTC';\"", what: { en: "See how timestamptz renders in a session zone vs UTC.", he: "רואים איך timestamptz מוצג באזור ה-session מול UTC." } }
  ],
  mnemonic: {
    en: "\"Store UTC, show local, schedule with zone, time with monotonic.\"",
    he: "\"שומרים UTC, מציגים מקומי, מתזמנים עם zone, מודדים עם מונוטוני.\""
  },
  pitfalls: [
    { en: "Storing future appointments as UTC instants — a DST rule change silently moves them by an hour.", he: "שמירת תורים עתידיים כ-UTC instants — שינוי בחוקי שעון הקיץ מזיז אותם בשקט בשעה." },
    { en: "Measuring latency with Date.now()/time.time() — NTP adjustments produce negative or huge durations.", he: "מדידת latency עם Date.now()/time.time() — תיקוני NTP מייצרים משכים שליליים או ענקיים." },
    { en: "Running servers or cron in local time — duplicate/missing hours on DST transitions.", he: "שרתים או cron בשעון מקומי — שעות כפולות/חסרות במעברי שעון." },
    { en: "Ordering events from different hosts by timestamp and assuming it's the true order.", he: "סידור events ממכונות שונות לפי timestamp והנחה שזה הסדר האמיתי." }
  ],
  interview: [
    {
      q: { en: "How would you store a recurring weekly meeting at 09:00 for users in different countries?", he: "איך תשמור פגישה שבועית ב-09:00 למשתמשים במדינות שונות?" },
      a: { en: "Store the rule (RRULE: weekly on Monday), the local time 09:00 and the organizer's IANA zone. Expand occurrences to UTC instants at read/notify time with current tzdata, and render each attendee's view in their own zone. Never pre-store years of UTC instants — DST rule changes would break them.", he: "שומרים את החוק (RRULE: שבועי בשני), את השעה המקומית 09:00 ואת אזור ה-IANA של המארגן. פורשים מופעים ל-UTC instants בזמן קריאה/שליחת התראה עם tzdata עדכני, ומציגים לכל משתתף באזור שלו. לא שומרים מראש שנים של UTC instants — שינוי בחוקי DST ישבור אותם." }
    },
    {
      q: { en: "Why can't you rely on timestamps to order writes across nodes?", he: "למה אי אפשר לסמוך על timestamps לסדר כתיבות בין nodes?" },
      a: { en: "Clocks skew by milliseconds even with NTP, and can step backwards. Two causally related writes on different nodes can get inverted timestamps, and last-write-wins would drop the newer one. Use a single sequencer, Lamport/vector clocks, hybrid logical clocks (CockroachDB) or bounded-uncertainty clocks (Spanner TrueTime).", he: "שעונים זזים במילישניות גם עם NTP, ויכולים לקפוץ אחורה. שתי כתיבות תלויות על nodes שונים יכולות לקבל timestamps הפוכים, ו-last-write-wins יזרוק את החדשה. משתמשים ב-sequencer יחיד, Lamport/vector clocks, hybrid logical clocks (CockroachDB) או שעונים עם אי-ודאות חסומה (Spanner TrueTime)." }
    }
  ],
  quiz: [
    {
      q: { en: "What does Postgres timestamptz actually store?", he: "מה Postgres timestamptz שומר בפועל?" },
      options: [
        { en: "The value plus the original time zone name", he: "את הערך ואת שם אזור הזמן המקורי" },
        { en: "A UTC instant; zone is applied only on display", he: "UTC instant; ה-zone מוחל רק בתצוגה" },
        { en: "The local digits without any conversion", he: "את הספרות המקומיות בלי המרה" },
        { en: "Epoch milliseconds as text", he: "epoch במילישניות כטקסט" }
      ],
      answer: 1,
      explain: { en: "timestamptz normalizes to UTC on input and renders in the session TimeZone on output; it does not remember the input zone.", he: "timestamptz מנרמל ל-UTC בקלט ומציג לפי ה-TimeZone של ה-session בפלט; הוא לא זוכר את אזור הקלט." }
    },
    {
      q: { en: "Which clock should you use to measure a request's latency?", he: "באיזה שעון למדוד latency של בקשה?" },
      options: [
        { en: "Wall clock (Date.now)", he: "שעון קיר (Date.now)" },
        { en: "The client's clock", he: "השעון של הלקוח" },
        { en: "Monotonic clock", he: "שעון מונוטוני" },
        { en: "The DB server's now()", he: "now() של שרת ה-DB" }
      ],
      answer: 2,
      explain: { en: "Monotonic clocks never jump backwards, so durations are always correct.", he: "שעון מונוטוני לא קופץ אחורה, אז משכי הזמן תמיד נכונים." }
    },
    {
      q: { en: "Why is '+02:00' not enough to know a user's time zone?", he: "למה '+02:00' לא מספיק כדי לדעת את אזור הזמן של משתמש?" },
      options: [
        { en: "Offsets are not valid in ISO 8601", he: "Offsets לא חוקיים ב-ISO 8601" },
        { en: "Many zones share an offset, and the offset changes with DST", he: "הרבה אזורים חולקים offset, וה-offset משתנה עם DST" },
        { en: "Offsets are always in minutes", he: "Offsets תמיד בדקות" },
        { en: "Browsers can't parse offsets", he: "דפדפנים לא יודעים לפענח offsets" }
      ],
      answer: 1,
      explain: { en: "An offset describes one instant. The IANA zone (Asia/Jerusalem) carries the rules for all dates.", he: "Offset מתאר רגע אחד. אזור IANA (Asia/Jerusalem) נושא את החוקים לכל התאריכים." }
    },
    {
      q: { en: "When does a signed 32-bit Unix time overflow?", he: "מתי Unix time של 32 ביט חתום גולש?" },
      options: [
        { en: "2000-01-01", he: "2000-01-01" },
        { en: "2038-01-19", he: "2038-01-19" },
        { en: "2106-02-07", he: "2106-02-07" },
        { en: "Never", he: "אף פעם" }
      ],
      answer: 1,
      explain: { en: "2^31−1 seconds after 1970 is 2038-01-19T03:14:07Z. (2106 is the unsigned 32-bit limit.)", he: "2^31−1 שניות אחרי 1970 זה 2038-01-19T03:14:07Z. (2106 זה הגבול של 32 ביט לא חתום.)" }
    }
  ],
  related: ["staff-time-ordering", "pr-ids-pagination", "pr-observability-plan", "pr-encoding-serialization"]
});

/* ------------------------------------------------------------------ */
INFRA.lessons.push({
  id: "pr-auth",
  track: "principal",
  order: 71,
  icon: "🔐",
  level: 3,
  minutes: 15,
  title: { en: "Authentication & Authorization: Sessions, JWT, OAuth/OIDC, RBAC", he: "אימות והרשאות: Sessions, JWT, OAuth/OIDC, RBAC" },
  tldr: {
    en: "AuthN proves who you are, AuthZ decides what you may do; pick sessions or short-lived JWTs deliberately, delegate login to OIDC, hash passwords with argon2/bcrypt, and model permissions (RBAC/ABAC/ReBAC) before you need them.",
    he: "AuthN מוכיח מי אתה, AuthZ מחליט מה מותר לך; בוחרים במודע בין sessions ל-JWT קצרי חיים, מאצילים login ל-OIDC, עושים hash לסיסמאות עם argon2/bcrypt, וממדלים הרשאות (RBAC/ABAC/ReBAC) לפני שצריך."
  },
  intro: {
    en: `<p>An employee leaves the company at noon. At one o'clock someone notices that their token still works, and it will keep working until tomorrow. A week later a customer changes the number in the address bar from invoice 1043 to 1044 and sees another customer's invoice, while logged in with a perfectly valid account.</p>
<p>The first problem is about proving who you are (authentication, AuthN), the second about what you're allowed to do (authorization, AuthZ). By the end you'll be able to choose between a session and a JWT, follow an OIDC login step by step, store passwords safely, and pick a permission model that fits your product.</p>`,
    he: `<p>עובד עוזב את החברה ב-12:00. שעה אחר כך מישהו שם לב שה-token שלו עדיין עובד, ושהוא ימשיך לעבוד עד מחר. שבוע לאחר מכן לקוח משנה בשורת הכתובת את מספר החשבונית מ-1043 ל-1044 ורואה חשבונית של לקוח אחר, כשהוא מחובר עם חשבון תקין לגמרי.</p>
<p>הבעיה הראשונה היא איך מוכיחים מי אתה (אימות, AuthN), והשנייה היא מה מותר לך לעשות (הרשאה, AuthZ). בסוף השיעור תדע לבחור בין session ל-JWT, לעקוב אחרי login של OIDC צעד אחר צעד, לשמור סיסמאות בבטחה, ולבחור מודל הרשאות שמתאים למוצר שלך.</p>`
  },
  analogy: {
    en: "At a hotel, the front desk checks your passport (authentication) and gives you a key card (session/token). The card opens your room and the gym but not the staff kitchen (authorization). A session cookie is a card the hotel can deactivate centrally at any moment; a JWT is a signed wristband at a festival — any gate can verify it without calling HQ, but you can't easily take it back until it expires. OAuth is a valet key: you let the parking service drive your car without giving them the house keys.",
    he: "במלון, הקבלה בודקת את הדרכון (אימות) ונותנת כרטיס-מפתח (session/token). הכרטיס פותח את החדר ואת חדר הכושר אבל לא את המטבח של הצוות (הרשאה). Session cookie זה כרטיס שהמלון יכול לבטל מרכזית בכל רגע; JWT זה צמיד חתום בפסטיבל — כל שער יכול לאמת אותו בלי להתקשר למטה, אבל קשה לקחת אותו בחזרה עד שהוא פג. OAuth זה מפתח ואלה: נותנים לשירות החניה לנהוג ברכב בלי לתת לו את מפתחות הבית."
  },
  sections: [
    {
      h: { en: "After the login: a session or a JWT?", he: "אחרי ה-login: session או JWT?" },
      body: {
        en: `<p>HTTP remembers nothing, so after the login every request has to prove again who sent it. There are two ways. With a <strong>server session</strong>, the browser holds a random id and the server looks up what it means. With a <strong>JWT</strong>, the token itself carries the facts, and a signature proves that nobody changed them. The row to look for in the table is "Revoke now":</p>
<table>
<tr><th></th><th>Server session + cookie</th><th>JWT (self-contained)</th></tr>
<tr><td>Where is state</td><td>Server store (Redis/DB)</td><td>Inside the token, signed</td></tr>
<tr><td>Verify cost</td><td>Lookup per request</td><td>Signature check, no lookup</td></tr>
<tr><td>Revoke now</td><td>Delete the session — easy</td><td>Hard: wait for expiry or keep a denylist</td></tr>
<tr><td>Size</td><td>~32-byte id</td><td>0.5–2 KB on every request</td></tr>
<tr><td>Best for</td><td>Browser apps, one domain</td><td>Service-to-service, APIs, federation</td></tr>
</table>
<p>Here is what's inside one. It has three Base64url parts: a header, a payload whose fields are called claims, and a signature.</p>
<pre>header : {"alg":"RS256","kid":"2026-11"}
payload: {"sub":"u-42","iss":"https://id.acme.io",
          "aud":"orders-api","exp":1794558602,
          "scope":"orders:read"}
sig    : RSA-SHA256(header.payload, private_key)</pre>
<p>To verify it, a service checks the signature with the issuer's public key, which it fetches from a JWKS endpoint and caches by <code>kid</code>. Then it checks <code>exp</code> (not expired), <code>iss</code> (the issuer you trust) and <code>aud</code> (the token was meant for this service).</p>
<p>How do you get revocation back? Keep access tokens short, 5–15 minutes, and give the client a <strong>refresh token</strong> to obtain new ones. The refresh token lives long, is recorded on the server, and is replaced on each use. Cancel it, and the stolen or forgotten access token dies within minutes.</p>
<blockquote>⚠️ Production tip: Reject <code>alg: none</code>, and never let the token choose between HS256 and RS256 (this is the algorithm confusion attack). Pin the expected algorithm in the verifier. A JWT payload is encoded, not encrypted, so never put secrets or PII in it.</blockquote>
<p>How does a user get from a login page to a signed token like this one?</p>
`,
        he: `<p>HTTP לא זוכר כלום, ולכן אחרי ה-login כל בקשה צריכה להוכיח מחדש מי שלח אותה. יש שתי דרכים. ב-<strong>session בשרת</strong> הדפדפן מחזיק מזהה אקראי, והשרת בודק למי הוא שייך. ב-<strong>JWT</strong> ה-token עצמו נושא את העובדות, וחתימה מוכיחה שאף אחד לא שינה אותן. השורה שכדאי לחפש בטבלה היא "ביטול מיידי":</p>
<table>
<tr><th></th><th>Session בשרת + cookie</th><th>JWT (עצמאי)</th></tr>
<tr><td>איפה ה-state</td><td>Store בשרת (Redis/DB)</td><td>בתוך ה-token, חתום</td></tr>
<tr><td>עלות אימות</td><td>Lookup לכל בקשה</td><td>בדיקת חתימה, בלי lookup</td></tr>
<tr><td>ביטול מיידי</td><td>מוחקים את ה-session — קל</td><td>קשה: מחכים לתפוגה או מחזיקים denylist</td></tr>
<tr><td>גודל</td><td>id של ~32 בתים</td><td>0.5–2 KB בכל בקשה</td></tr>
<tr><td>הכי מתאים ל-</td><td>אפליקציות דפדפן, domain אחד</td><td>Service-to-service, APIs, federation</td></tr>
</table>
<p>ככה הוא נראה מבפנים. יש בו שלושה חלקים ב-Base64url: ה-header, ה-payload (השדות שלו נקראים claims) והחתימה.</p>
<pre>header : {"alg":"RS256","kid":"2026-11"}
payload: {"sub":"u-42","iss":"https://id.acme.io",
          "aud":"orders-api","exp":1794558602,
          "scope":"orders:read"}
sig    : RSA-SHA256(header.payload, private_key)</pre>
<p>כדי לאמת אותו, השירות בודק את החתימה עם המפתח הציבורי של ה-issuer. את המפתח הוא מביא מ-endpoint של JWKS ושומר ב-cache לפי <code>kid</code>. אחר כך הוא בודק את <code>exp</code> (לא פג תוקף), את <code>iss</code> (ה-issuer שאתה סומך עליו) ואת <code>aud</code> (ה-token נועד לשירות הזה).</p>
<p>איך מקבלים בחזרה את יכולת הביטול? מחזיקים access tokens קצרים, 5–15 דקות, ונותנים ללקוח <strong>refresh token</strong> שבעזרתו הוא מבקש חדשים. ה-refresh token חי הרבה זמן, רשום בשרת, ומתחלף בכל שימוש. מבטלים אותו, וה-access token שנגנב או נשכח מת תוך דקות.</p>
<blockquote>⚠️ טיפ לפרודקשן: דחה <code>alg: none</code>, ואל תיתן ל-token לבחור בין HS256 ל-RS256 (זו התקפה בשם algorithm confusion). קבע מראש ב-verifier את האלגוריתם הצפוי. ה-payload של JWT מקודד ולא מוצפן, אז אף פעם אל תשים בו סודות או PII.</blockquote>
<p>איך משתמש מגיע ממסך login ל-token חתום כזה?</p>
`
      }
    },
    {
      h: { en: "\"Login with Google\": OAuth 2.0 and OpenID Connect", he: "\"Login with Google\": OAuth 2.0 ו-OpenID Connect" },
      body: {
        en: `<p>Two standards share this job. <strong>OAuth 2.0</strong> is about delegated <em>authorization</em>: an app gets an access token so that it can call an API on a user's behalf. <strong>OIDC</strong> adds the <em>authentication</em> on top, in the form of an <code>id_token</code>, a JWT that describes the user. "Login with Google" is OIDC.</p>
<p>The sample shows the two flows you'll meet most. In the first one, follow <code>code_verifier</code>: it's created in step 1 and shown only in step 4.</p>
<pre>Authorization Code + PKCE (browser/mobile apps)
1. app makes code_verifier (random), sends
   code_challenge = SHA256(verifier) to /authorize
2. user logs in at IdP, consents
3. IdP redirects back: ?code=abc
4. app POST /token {code, code_verifier}
5. IdP checks SHA256(verifier) == challenge
   -&gt; {access_token, id_token, refresh_token}

Client Credentials (service to service, no user)
POST /token grant_type=client_credentials
     client_id=billing&amp;client_secret=***
-&gt; {access_token, expires_in: 3600}</pre>
<p>The code comes back through a redirect, where another app on the phone could catch it. That's why the app first sent only a hash of the verifier. Whoever steals the code doesn't have the verifier and can't exchange it. This protection is called PKCE.</p>
<p>The <strong>implicit flow and the password grant are deprecated</strong>, and the OAuth 2.1 draft leaves them out. Use Auth Code + PKCE for every public client, meaning a client that can't keep a secret, such as a browser or a mobile app.</p>
<p>Around these flows you'll hear a few more names:</p>
<ul>
<li><strong>SSO:</strong> enterprises connect with SAML 2.0 (XML assertions) or OIDC to an identity provider, an IdP, such as Okta, Entra ID, Google Workspace or Keycloak. SCIM is added to create and remove users automatically, which is what should have happened to our employee at noon.</li>
<li><strong>Service identity:</strong> mTLS (SPIFFE IDs in a mesh) or workload identity (IRSA on EKS, GKE Workload Identity), so that no service holds a long-lived secret.</li>
<li><strong>API keys:</strong> fine for identifying one server to another. Store only a hash, show the key once, support rotation, and use a prefix (<code>sk_live_</code>) so that secret scanners catch leaks.</li>
</ul>
<p>With OIDC, somebody else keeps the passwords. If that somebody is you, the next section is for you.</p>`,
        he: `<p>שני תקנים מתחלקים בעבודה. <strong>OAuth 2.0</strong> עוסק ב<em>הרשאה</em> מואצלת: אפליקציה מקבלת access token כדי לקרוא ל-API בשם משתמש. <strong>OIDC</strong> מוסיף מעליו את ה<em>אימות</em>, בדמות <code>id_token</code>, שהוא JWT שמתאר את המשתמש. הכפתור "Login with Google" הוא OIDC.</p>
<p>בדוגמה יש את שני ה-flows שתפגוש הכי הרבה. בראשון, עקוב אחרי <code>code_verifier</code>: הוא נוצר בצעד 1 ונחשף רק בצעד 4.</p>
<pre>Authorization Code + PKCE (browser/mobile apps)
1. app makes code_verifier (random), sends
   code_challenge = SHA256(verifier) to /authorize
2. user logs in at IdP, consents
3. IdP redirects back: ?code=abc
4. app POST /token {code, code_verifier}
5. IdP checks SHA256(verifier) == challenge
   -&gt; {access_token, id_token, refresh_token}

Client Credentials (service to service, no user)
POST /token grant_type=client_credentials
     client_id=billing&amp;client_secret=***
-&gt; {access_token, expires_in: 3600}</pre>
<p>ה-code חוזר דרך redirect, ושם אפליקציה אחרת בטלפון יכולה לתפוס אותו. לכן האפליקציה שלחה בהתחלה רק hash של ה-verifier. מי שגונב את ה-code לא מחזיק ב-verifier, ולא יכול להמיר אותו ל-token. ההגנה הזו נקראת PKCE.</p>
<p><strong>ה-implicit flow וה-password grant הוצאו משימוש</strong>, וטיוטת OAuth 2.1 כבר לא כוללת אותם. השתמש ב-Auth Code + PKCE לכל public client, כלומר לקוח שלא יכול לשמור סוד, כמו דפדפן או אפליקציית מובייל.</p>
<p>מסביב ל-flows האלה תשמע עוד כמה שמות:</p>
<ul>
<li><strong>SSO:</strong> ארגונים מתחברים עם SAML 2.0 (assertions ב-XML) או עם OIDC לספק זהויות, IdP, כמו Okta, Entra ID, Google Workspace או Keycloak. מוסיפים SCIM שמקים ומסיר משתמשים אוטומטית, וזה מה שהיה צריך לקרות לעובד שלנו ב-12:00.</li>
<li><strong>זהות של שירותים:</strong> mTLS (עם SPIFFE IDs ב-mesh) או workload identity (IRSA ב-EKS, או GKE Workload Identity), כך שאף שירות לא מחזיק סוד ארוך חיים.</li>
<li><strong>API keys:</strong> בסדר לזיהוי של שרת מול שרת. שמור רק hash, הצג את המפתח פעם אחת, תמוך ב-rotation, והשתמש בקידומת (<code>sk_live_</code>) כדי ש-secret scanners יתפסו דליפות.</li>
</ul>
<p>עם OIDC מישהו אחר שומר את הסיסמאות. אם המישהו הזה הוא אתה, החלק הבא בשבילך.</p>`
      }
    },
    {
      h: { en: "If you must store passwords, and what replaces them", he: "אם אתה חייב לשמור סיסמאות, ומה מחליף אותן" },
      body: {
        en: `<p>Assume that one day your users table leaks. So you never store the password itself, only a <strong>slow, salted hash</strong> made for passwords: <strong>argon2id</strong> is the first choice, then bcrypt (cost 12+) or scrypt. The salt is a random value per user, so equal passwords get different hashes.</p>
<p>Why slow? Because the attacker guesses. SHA-256 is excellent for files and wrong here: it's so fast that a GPU tries ~10 billion guesses per second. In the sample, <code>time_cost</code> and <code>memory_cost</code> are the two parameters that make each guess expensive:</p>
<pre># Python, argon2-cffi
from argon2 import PasswordHasher
ph = PasswordHasher(time_cost=3, memory_cost=65536)
h = ph.hash("correct horse")    # $argon2id$v=19$m=65536...
ph.verify(h, "correct horse")   # True or raises</pre>
<p>A good hash protects the database, not the user who typed the password into a fake site. For that you need a second factor. For <strong>MFA</strong>, TOTP apps beat SMS (which falls to SIM swap), and push with number matching beats plain push (MFA fatigue).</p>
<p><strong>Passkeys (WebAuthn)</strong> go further and remove the shared secret. The device keeps a private key per site in its secure hardware, and the server stores only the public key. They resist phishing because the browser ties the signature to the origin.</p>
<p>And <strong>harden the login itself</strong>: rate-limit per account and per IP, check new passwords against known breaches (the HIBP k-anonymity API), and answer every failure with the same "invalid credentials", so that nobody can find out which accounts exist.</p>
<p>Now you know who the user is. That still didn't stop the customer who opened invoice 1044.</p>`,
        he: `<p>צא מהנחה שיום אחד טבלת המשתמשים שלך תדלוף. לכן אף פעם לא שומרים את הסיסמה עצמה, אלא <strong>hash איטי עם salt</strong> שתוכנן לסיסמאות: <strong>argon2id</strong> הוא הבחירה הראשונה, ואחריו bcrypt (עם cost 12+) או scrypt. ה-salt הוא ערך אקראי לכל משתמש, כך שסיסמאות זהות מקבלות hash שונה.</p>
<p>למה איטי? כי התוקף מנחש. SHA-256 מצוין לקבצים ולא מתאים כאן: הוא כל כך מהיר ש-GPU מנסה בערך 10 מיליארד ניחושים בשנייה. בדוגמה, <code>time_cost</code> ו-<code>memory_cost</code> הם שני הפרמטרים שמייקרים כל ניחוש:</p>
<pre># Python, argon2-cffi
from argon2 import PasswordHasher
ph = PasswordHasher(time_cost=3, memory_cost=65536)
h = ph.hash("correct horse")    # $argon2id$v=19$m=65536...
ph.verify(h, "correct horse")   # True or raises</pre>
<p>hash טוב מגן על ה-DB, לא על משתמש שהקליד את הסיסמה באתר מזויף. בשביל זה צריך גורם שני. ב-<strong>MFA</strong>, אפליקציות TOTP עדיפות על SMS (שנופל ל-SIM swap), ו-push עם number matching עדיף על push רגיל (MFA fatigue).</p>
<p><strong>Passkeys (WebAuthn)</strong> הולכים צעד קדימה ומוותרים על הסוד המשותף. המכשיר שומר מפתח פרטי לכל אתר בחומרה המאובטחת שלו, והשרת שומר רק את המפתח הציבורי. הם עמידים ל-phishing כי הדפדפן קושר את החתימה ל-origin.</p>
<p>וגם <strong>הקשח את ה-login עצמו</strong>: הפעל rate limit לפי חשבון ולפי IP, בדוק סיסמאות חדשות מול דליפות ידועות (ה-API של HIBP עם k-anonymity), וענה על כל כישלון באותה הודעה, "פרטים שגויים", כדי שאי אפשר יהיה לגלות אילו חשבונות קיימים.</p>
<p>עכשיו אתה יודע מי המשתמש. זה עדיין לא עצר את הלקוח שפתח את חשבונית 1044.</p>`
      }
    },
    {
      h: { en: "Who may do what: RBAC, ABAC and ReBAC", he: "למי מותר מה: RBAC, ABAC ו-ReBAC" },
      body: {
        en: `<p>That customer was authenticated correctly. What was missing is a check of <strong>this user against this object</strong>. Always enforce it on the server and per object: "is this user allowed to read <em>this</em> invoice id?", not just "is the user logged in?".</p>
<p>How do you express such rules once there are many of them? There are three common models, and they differ in what a rule talks about:</p>
<table>
<tr><th>Model</th><th>Rule looks like</th><th>Good for</th></tr>
<tr><td>RBAC</td><td>role <code>admin</code> can <code>delete:invoice</code></td><td>Internal tools, simple SaaS</td></tr>
<tr><td>ABAC</td><td>allow if user.dept == doc.dept and time in office hours</td><td>Compliance, context rules</td></tr>
<tr><td>ReBAC</td><td>user can edit doc if user is editor of doc's folder</td><td>Google-Docs-like sharing, orgs/teams</td></tr>
</table>
<p>ReBAC, which follows relationships between objects, is the least familiar of the three, so here is an example. Try to see why the answer in the last line is true:</p>
<pre># OpenFGA / Zanzibar-style relation tuples
folder:plans#editor@user:dana
doc:q4-roadmap#parent@folder:plans
# model: doc.editor = editor from parent
check(user:dana, editor, doc:q4-roadmap) -&gt; true</pre>
<p>Nobody gave Dana a permission on the document. It comes from the folder: editors of the parent are editors of the child.</p>
<p>When many services share the same policy, keep it in one place (OPA/Rego, Cedar, OpenFGA) instead of copying <code>if</code> statements between repos.</p>
<blockquote>💡 Real world: Google's Zanzibar handles trillions of ACL tuples for Drive, YouTube and Calendar. OpenFGA (CNCF), SpiceDB and Amazon Verified Permissions (Cedar) bring the same kind of central authorization to everyone.</blockquote>
<p>One thing is still open. All of this depends on a token or a session id that sits in the browser. Is it safe there?</p>`,
        he: `<p>הלקוח ההוא עבר אימות תקין. מה שחסר הוא בדיקה של <strong>המשתמש הזה מול האובייקט הזה</strong>. אכוף אותה תמיד בשרת ולכל אובייקט: "האם המשתמש הזה רשאי לקרוא את החשבונית <em>הזו</em>?", ולא רק "האם המשתמש מחובר?".</p>
<p>איך מבטאים כללים כאלה כשיש הרבה מהם? יש שלושה מודלים נפוצים, וההבדל ביניהם הוא על מה הכלל מדבר:</p>
<table>
<tr><th>מודל</th><th>איך חוק נראה</th><th>מתאים ל-</th></tr>
<tr><td>RBAC</td><td>תפקיד <code>admin</code> יכול <code>delete:invoice</code></td><td>כלים פנימיים, SaaS פשוט</td></tr>
<tr><td>ABAC</td><td>מותר אם user.dept == doc.dept ובשעות עבודה</td><td>Compliance, חוקים לפי הקשר</td></tr>
<tr><td>ReBAC</td><td>משתמש יכול לערוך מסמך אם הוא editor בתיקייה של המסמך</td><td>שיתוף בסגנון Google Docs, ארגונים/צוותים</td></tr>
</table>
<p>ReBAC, שהולך לפי יחסים בין אובייקטים, הוא הכי פחות מוכר מבין השלושה, אז הנה דוגמה. נסה להבין למה התשובה בשורה האחרונה היא true:</p>
<pre># OpenFGA / Zanzibar-style relation tuples
folder:plans#editor@user:dana
doc:q4-roadmap#parent@folder:plans
# model: doc.editor = editor from parent
check(user:dana, editor, doc:q4-roadmap) -&gt; true</pre>
<p>אף אחד לא נתן לדנה הרשאה על המסמך. ההרשאה מגיעה מהתיקייה: מי שהוא editor של ה-parent הוא גם editor של הילד.</p>
<p>כשהרבה שירותים חולקים את אותה policy, החזק אותה במקום אחד (OPA/Rego, Cedar, OpenFGA) במקום להעתיק משפטי <code>if</code> בין repos.</p>
<blockquote>💡 מהשטח: Zanzibar של Google מטפל בטריליוני tuples של ACL עבור Drive, YouTube ו-Calendar. הכלים OpenFGA (CNCF), SpiceDB ו-Amazon Verified Permissions (עם Cedar) מביאים לכולם הרשאות מרכזיות מאותו סוג.</blockquote>
<p>נשאר דבר אחד פתוח. כל זה תלוי ב-token או ב-session id שיושב בדפדפן. הוא בטוח שם?</p>`
      }
    },
    {
      h: { en: "Keeping the token safe in the browser: cookies, CSRF and XSS", he: "לשמור על ה-token בדפדפן: cookies, CSRF ו-XSS" },
      body: {
        en: `<p>Two attacks aim at it. In <strong>XSS</strong>, foreign JavaScript runs inside your page and reads whatever your own code can read. In <strong>CSRF</strong>, a malicious site makes the user's browser send a request to you, and the browser helpfully adds your cookies. Most of the defence fits in one response header. Look for the three flags:</p>
<pre>Set-Cookie: sid=9f2c...; Path=/; HttpOnly; Secure;
            SameSite=Lax; Max-Age=86400</pre>
<p><strong>HttpOnly</strong> means that JavaScript can't read the cookie, so an XSS can't steal the session. <strong>Secure</strong> sends it only over HTTPS. <strong>SameSite=Lax</strong> (or <code>Strict</code>) keeps it out of cross-site POSTs, and it's the main CSRF defense today. For requests that change state, add CSRF tokens too (synchronizer or double-submit).</p>
<p>A single-page app often keeps its tokens in <code>localStorage</code>, where any XSS can read them. Prefer the BFF pattern (backend for frontend): the backend holds the tokens, and the browser has only an HttpOnly session cookie.</p>
<p>Now the two stories have an ending. The employee's token should have lived 15 minutes, with a refresh token that is cancelled at noon. The invoice needed one more condition: it must belong to the customer who asks. In one line: prove who it is once, check what they may do on every object.</p>
<p>Next, see how these checks fit into the whole picture in <a href="#/lesson/pr-security-owasp">application security and the OWASP Top 10</a>, and how to extend them to customers who share one database in <a href="#/lesson/pr-multi-tenancy">multi-tenancy</a>.</p>`,
        he: `<p>שתי התקפות מכוונות אליו. ב-<strong>XSS</strong>, קוד JavaScript זר רץ בתוך הדף שלך וקורא כל מה שהקוד שלך יכול לקרוא. ב-<strong>CSRF</strong>, אתר זדוני גורם לדפדפן של המשתמש לשלוח אליך בקשה, והדפדפן מצרף באדיבותו את ה-cookies שלך. רוב ההגנה נכנסת ב-header אחד בתשובה. חפש בו את שלושת הדגלים:</p>
<pre>Set-Cookie: sid=9f2c...; Path=/; HttpOnly; Secure;
            SameSite=Lax; Max-Age=86400</pre>
<p>הדגל <strong>HttpOnly</strong> אומר ש-JavaScript לא יכול לקרוא את ה-cookie, ולכן XSS לא יכול לגנוב את ה-session. הדגל <strong>Secure</strong> שולח אותו רק מעל HTTPS. הדגל <strong>SameSite=Lax</strong> (או <code>Strict</code>) משאיר אותו מחוץ לבקשות POST שמגיעות מאתר אחר, וזו ההגנה העיקרית מ-CSRF היום. לבקשות שמשנות state הוסף גם CSRF tokens (בשיטת synchronizer או double-submit).</p>
<p>אפליקציית SPA שומרת לא פעם את ה-tokens ב-<code>localStorage</code>, וכל XSS יכול לקרוא אותם משם. עדיפה תבנית BFF (backend for frontend): ה-backend מחזיק את ה-tokens, ולדפדפן יש רק session cookie עם HttpOnly.</p>
<p>עכשיו יש סוף לשני הסיפורים. ה-token של העובד היה צריך לחיות 15 דקות, עם refresh token שמבטלים ברגע העזיבה. לחשבונית היה חסר עוד תנאי אחד: שהיא שייכת ללקוח שמבקש. במשפט אחד: מוכיחים פעם אחת מי זה, ובודקים מה מותר לו בכל אובייקט.</p>
<p>המשך לשיעור על <a href="#/lesson/pr-security-owasp">אבטחת אפליקציות ו-OWASP Top 10</a> כדי לראות איך הבדיקות האלה משתלבות בתמונה המלאה, ולשיעור על <a href="#/lesson/pr-multi-tenancy">multi-tenancy</a> כדי להרחיב אותן ללקוחות שחולקים DB אחד.</p>`
      }
    }
  ],
  diagram: `browser --login--> IdP (OIDC) --code--> app backend (BFF)
   ^                                       | code+verifier
   | HttpOnly cookie                       v
   +----------------------------------- /token -> access(15m)+refresh
backend --Bearer access--> API gateway --verify JWKS--> orders-api
                                                 \\-> authz: OpenFGA check`,
  handsOn: [
    { cmd: "echo 'eyJhbGciOiJSUzI1NiJ9.eyJzdWIiOiJ1LTQyIn0.x' | cut -d. -f2 | base64 -d 2>/dev/null; echo", what: { en: "Decode a JWT payload — proof that it's encoded, not encrypted.", he: "מפענחים payload של JWT — הוכחה שהוא מקודד, לא מוצפן." } },
    { cmd: "curl -s https://accounts.google.com/.well-known/openid-configuration | head -c 600", what: { en: "Look at a real OIDC discovery document: issuer, endpoints, jwks_uri.", he: "מסתכלים על discovery document אמיתי של OIDC: issuer, endpoints, jwks_uri." } },
    { cmd: "curl -sI https://github.com | grep -i set-cookie", what: { en: "Inspect real cookie flags (HttpOnly, Secure, SameSite).", he: "בודקים דגלים אמיתיים של cookies (HttpOnly, Secure, SameSite)." } },
    { cmd: "python -c \"import hashlib,os;print(hashlib.scrypt(b'pw',salt=os.urandom(16),n=2**14,r=8,p=1).hex()[:32])\"", what: { en: "Hash a password with a memory-hard KDF from the standard library.", he: "עושים hash לסיסמה עם KDF שדורש זיכרון, מהספרייה הסטנדרטית." } }
  ],
  mnemonic: {
    en: "\"N is for Name (who), Z is for Zone of access (what). Short tokens, rotating refresh, slow hashes, per-object checks.\"",
    he: "\"AuthN = מי אתה, AuthZ = מה מותר לך. Tokens קצרים, refresh מתחלף, hash איטי, בדיקה לכל אובייקט.\""
  },
  pitfalls: [
    { en: "Long-lived JWTs with no revocation path — a stolen token works for days.", he: "JWT ארוכי חיים בלי דרך ביטול — token גנוב עובד ימים." },
    { en: "Checking only 'is logged in' and not 'owns this object' — IDOR, the #1 web vuln.", he: "בדיקה רק של 'מחובר' ולא 'הבעלים של האובייקט' — IDOR, הפגיעות מספר 1 ב-web." },
    { en: "Hashing passwords with SHA-256/MD5 — fast hashes are cracked at billions per second.", he: "Hash לסיסמאות עם SHA-256/MD5 — hash מהיר נפרץ במיליארדים בשנייה." },
    { en: "Storing tokens in localStorage in an app that has any XSS risk.", he: "שמירת tokens ב-localStorage באפליקציה עם סיכון XSS כלשהו." }
  ],
  interview: [
    {
      q: { en: "How do you revoke a JWT before it expires?", he: "איך מבטלים JWT לפני שהוא פג?" },
      a: { en: "Keep access tokens short (5–15 min) so expiry is the main revocation; revoke the refresh token server-side so no new access tokens are issued; for urgent cases keep a small denylist of jti values (in Redis, TTL = remaining lifetime) or bump a per-user token version checked at the gateway.", he: "מחזיקים access tokens קצרים (5–15 דקות) כך שתפוגה היא מנגנון הביטול העיקרי; מבטלים את ה-refresh token בשרת כך שלא יונפקו חדשים; למקרים דחופים מחזיקים denylist קטן של ערכי jti (ב-Redis, TTL = זמן החיים שנותר) או מעלים token version למשתמש שנבדק ב-gateway." }
    },
    {
      q: { en: "Why does a mobile app need PKCE?", he: "למה אפליקציית מובייל צריכה PKCE?" },
      a: { en: "A public client can't keep a client secret, and another app could intercept the redirect with the code. PKCE binds the code to a random verifier only the real app knows, so a stolen code is useless.", he: "Public client לא יכול לשמור client secret, ואפליקציה אחרת יכולה ליירט את ה-redirect עם ה-code. PKCE קושר את ה-code ל-verifier אקראי שרק האפליקציה האמיתית יודעת, אז code גנוב חסר תועלת." }
    }
  ],
  quiz: [
    {
      q: { en: "What does OIDC add on top of OAuth 2.0?", he: "מה OIDC מוסיף מעל OAuth 2.0?" },
      options: [
        { en: "Encryption of access tokens", he: "הצפנת access tokens" },
        { en: "An id_token that authenticates the user", he: "id_token שמאמת את המשתמש" },
        { en: "Rate limiting", he: "Rate limiting" },
        { en: "Password storage", he: "שמירת סיסמאות" }
      ],
      answer: 1,
      explain: { en: "OAuth is authorization; OIDC adds identity via the id_token and userinfo endpoint.", he: "OAuth זה הרשאה; OIDC מוסיף זהות דרך id_token ו-endpoint של userinfo." }
    },
    {
      q: { en: "Best algorithm to store user passwords?", he: "האלגוריתם הכי טוב לשמירת סיסמאות?" },
      options: [
        { en: "SHA-256 with salt", he: "SHA-256 עם salt" },
        { en: "AES encryption", he: "הצפנת AES" },
        { en: "argon2id", he: "argon2id" },
        { en: "Base64", he: "Base64" }
      ],
      answer: 2,
      explain: { en: "argon2id is slow and memory-hard by design; encryption is reversible and SHA-256 is too fast.", he: "argon2id איטי ודורש זיכרון בכוונה; הצפנה הפיכה ו-SHA-256 מהיר מדי." }
    },
    {
      q: { en: "Which cookie flag prevents JavaScript from reading the session cookie?", he: "איזה דגל cookie מונע מ-JavaScript לקרוא את ה-session cookie?" },
      options: [
        { en: "Secure", he: "Secure" },
        { en: "SameSite", he: "SameSite" },
        { en: "HttpOnly", he: "HttpOnly" },
        { en: "Path", he: "Path" }
      ],
      answer: 2,
      explain: { en: "HttpOnly hides the cookie from document.cookie, blunting XSS session theft.", he: "HttpOnly מסתיר את ה-cookie מ-document.cookie ומקהה גניבת session דרך XSS." }
    },
    {
      q: { en: "'A user can edit a doc if they are an editor of its parent folder' is which model?", he: "'משתמש יכול לערוך מסמך אם הוא editor בתיקיית האב' — איזה מודל?" },
      options: [
        { en: "RBAC", he: "RBAC" },
        { en: "ReBAC", he: "ReBAC" },
        { en: "MAC", he: "MAC" },
        { en: "DAC with ACL only", he: "DAC עם ACL בלבד" }
      ],
      answer: 1,
      explain: { en: "Permissions derived from relationships between objects = relationship-based access control.", he: "הרשאות שנגזרות מיחסים בין אובייקטים = relationship-based access control." }
    }
  ],
  related: ["cloud-iam-security", "staff-zero-trust-secrets", "net-http-tls", "pr-security-owasp", "pr-multi-tenancy"]
});

/* ------------------------------------------------------------------ */
INFRA.lessons.push({
  id: "pr-ids-pagination",
  track: "principal",
  order: 72,
  icon: "🆔",
  level: 2,
  minutes: 12,
  title: { en: "IDs & Pagination: UUID v7, Snowflake, Cursors", he: "מזהים ו-Pagination: UUID v7, Snowflake, Cursors" },
  tldr: {
    en: "Choose IDs that are unique without coordination, sort by time for index locality (UUID v7/ULID/Snowflake), never leak counts with sequential public IDs, and paginate with keyset cursors instead of OFFSET.",
    he: "בוחרים מזהים ייחודיים בלי תיאום, ממוינים לפי זמן לטובת locality באינדקס (UUID v7/ULID/Snowflake), לא חושפים כמויות עם מזהים רציפים ציבוריים, ועושים pagination עם keyset cursors במקום OFFSET."
  },
  intro: {
    en: `<p>A customer exports their orders through your API, 20 at a time. The first pages take a few milliseconds. By page 5,000 each one takes almost half a second, and when the export ends, some orders appear twice and a few are missing. No error anywhere.</p>
<p>In the same review someone asks why the order numbers are 1, 2, 3, and whether that's fine for a public URL. The two questions are connected: the ID decides how rows are ordered in the index, and that order is what lets you turn pages quickly. By the end you'll be able to choose an ID type for a new table and build pagination that stays fast and correct at any depth.</p>`,
    he: `<p>לקוח מייצא את ההזמנות שלו דרך ה-API שלך, 20 בכל פעם. העמודים הראשונים לוקחים כמה מילישניות. בעמוד 5,000 כל אחד כבר לוקח כמעט חצי שנייה, וכשהייצוא נגמר, חלק מההזמנות מופיעות פעמיים וכמה חסרות. בלי שום שגיאה.</p>
<p>באותו review מישהו שואל למה מספרי ההזמנות הם 1, 2, 3, ואם זה בסדר ב-URL ציבורי. שתי השאלות קשורות: המזהה קובע איך השורות מסודרות באינדקס, והסדר הזה הוא מה שמאפשר לדפדף מהר. בסוף השיעור תדע לבחור סוג מזהה לטבלה חדשה, ולבנות pagination שנשאר מהיר ונכון בכל עומק.</p>`
  },
  analogy: {
    en: "Auto-increment IDs are the deli ticket machine: perfectly ordered, but there's one machine everyone must queue at, and a competitor who takes ticket #4,812 today and #4,950 tomorrow knows how many customers you had. UUID v4 is everyone rolling their own random lottery number — no queue, but the numbers land all over the filing cabinet. UUID v7 is a lottery number prefixed with the time — no queue, and new tickets go at the back of the cabinet. OFFSET pagination is reading page 500 of a book by counting every line from page 1; a cursor is a bookmark.",
    he: "מזהי auto-increment זה מכונת המספרים בדלפק הגבינות: סדר מושלם, אבל יש מכונה אחת שכולם עומדים בתור אליה, ומתחרה שלוקח היום מספר 4,812 ומחר 4,950 יודע כמה לקוחות היו לך. UUID v4 זה כל אחד מגריל לעצמו מספר — אין תור, אבל המספרים נופלים בכל מקום בארון התיקים. UUID v7 זה מספר מוגרל עם קידומת של הזמן — אין תור, וכרטיסים חדשים הולכים לסוף הארון. OFFSET pagination זה לקרוא את עמוד 500 בספר ע\"י ספירת כל השורות מעמוד 1; cursor זה סימנייה."
  },
  sections: [
    {
      h: { en: "Seven ways to make an ID", he: "שבע דרכים לייצר מזהה" },
      body: {
        en: `<p>An ID must be unique. Beyond that, ask two things: does anyone have to coordinate, and do new IDs come out in time order? Read the "Sortable" and "Coordination" columns first:</p>
<table>
<tr><th>ID</th><th>Size</th><th>Sortable</th><th>Coordination</th><th>Notes</th></tr>
<tr><td>BIGSERIAL</td><td>8 B</td><td>Yes</td><td>One DB sequence</td><td>Leaks volume; hard to merge/shard</td></tr>
<tr><td>UUID v4</td><td>16 B</td><td>No</td><td>None</td><td>Random → B-tree page splits</td></tr>
<tr><td>UUID v7</td><td>16 B</td><td>By ms</td><td>None</td><td>RFC 9562 (2024); best default</td></tr>
<tr><td>ULID</td><td>16 B</td><td>By ms</td><td>None</td><td>26-char Crockford Base32</td></tr>
<tr><td>Snowflake</td><td>8 B</td><td>By ms</td><td>Worker id</td><td>Fits bigint; Twitter, Discord</td></tr>
<tr><td>KSUID</td><td>20 B</td><td>By s</td><td>None</td><td>Segment; 128-bit random</td></tr>
<tr><td>Nano ID</td><td>~21 ch</td><td>No</td><td>None</td><td>URL-friendly short public IDs</td></tr>
</table>
<p>A sequence is sorted but needs one database to count. UUID v4 needs nobody but has no order. UUID v7, ULID and Snowflake give you both, with one idea: the time comes first and something unique follows. You can see it in the bits:</p>
<pre>UUID v4  9b2e4c1a-7f3d-4e8b-a1c2-5d6e7f8a9b0c  random
UUID v7  0193247e-8a3c-7b12-9f4d-2c8e1a6b5d3f
         |-48-bit ms time-| v |---- random ----|
Snowflake (64 bits)
 0 | 41 bits ms since epoch | 10 bits worker | 12 bits seq
   ~69 years               1024 nodes       4096/ms/node</pre>
<p>UUID v7 fills what is left with random bits. Snowflake is half the size, because it uses a worker number and a counter instead. Why does the order matter so much? A primary key lives in a B-tree, which keeps its keys sorted. Random keys land on random pages, and full pages have to split.</p>
<blockquote>💡 Real world: Random v4 keys as a clustered primary key (MySQL InnoDB, SQL Server) scatter inserts across the whole index. At 100M+ rows insert throughput can drop several-fold, and the buffer pool keeps loading and evicting pages. Time-ordered IDs append at the right edge of the B-tree, like a sequence does.</blockquote>
<p>That's the view from inside the database. What about the people who see the ID from outside?</p>`,
        he: `<p>מזהה חייב להיות ייחודי. מעבר לזה שואלים שני דברים: האם מישהו צריך לתאם, והאם מזהים חדשים יוצאים לפי סדר הזמן. קרא קודם את העמודות "ממוין" ו"תיאום":</p>
<table>
<tr><th>ID</th><th>גודל</th><th>ממוין</th><th>תיאום</th><th>הערות</th></tr>
<tr><td>BIGSERIAL</td><td>8 B</td><td>כן</td><td>Sequence אחד ב-DB</td><td>חושף נפח; קשה למזג/לעשות shard</td></tr>
<tr><td>UUID v4</td><td>16 B</td><td>לא</td><td>אין</td><td>אקראי ← page splits ב-B-tree</td></tr>
<tr><td>UUID v7</td><td>16 B</td><td>לפי ms</td><td>אין</td><td>RFC 9562 (2024); ברירת המחדל הכי טובה</td></tr>
<tr><td>ULID</td><td>16 B</td><td>לפי ms</td><td>אין</td><td>26 תווים ב-Crockford Base32</td></tr>
<tr><td>Snowflake</td><td>8 B</td><td>לפי ms</td><td>Worker id</td><td>נכנס ל-bigint; Twitter, Discord</td></tr>
<tr><td>KSUID</td><td>20 B</td><td>לפי s</td><td>אין</td><td>Segment; 128 ביט אקראי</td></tr>
<tr><td>Nano ID</td><td>~21 תווים</td><td>לא</td><td>אין</td><td>מזהים ציבוריים קצרים ל-URL</td></tr>
</table>
<p>sequence הוא ממוין, אבל צריך DB אחד שיספור. UUID v4 לא צריך אף אחד, אבל אין לו סדר. UUID v7, ULID ו-Snowflake נותנים את שניהם באותו רעיון: קודם הזמן, ואחריו משהו ייחודי. רואים את זה בביטים:</p>
<pre>UUID v4  9b2e4c1a-7f3d-4e8b-a1c2-5d6e7f8a9b0c  random
UUID v7  0193247e-8a3c-7b12-9f4d-2c8e1a6b5d3f
         |-48-bit ms time-| v |---- random ----|
Snowflake (64 bits)
 0 | 41 bits ms since epoch | 10 bits worker | 12 bits seq
   ~69 years               1024 nodes       4096/ms/node</pre>
<p>UUID v7 ממלא את השאר בביטים אקראיים. Snowflake קטן פי שניים, כי במקומם יש בו מספר worker ומונה. ולמה הסדר כל כך חשוב? primary key חי ב-B-tree, ששומר את המפתחות ממוינים. מפתחות אקראיים נוחתים בדפים אקראיים, ודפים מלאים צריכים להתפצל.</p>
<blockquote>💡 מהשטח: מפתחות v4 אקראיים בתור clustered primary key (ב-MySQL InnoDB או ב-SQL Server) מפזרים את ההכנסות על כל האינדקס. ב-100M+ שורות קצב ההכנסה יכול לרדת פי כמה, וה-buffer pool טוען ומפנה דפים בלי סוף. מזהים שממוינים לפי זמן נוספים בקצה הימני של ה-B-tree, כמו sequence.</blockquote>
<p>זה המבט מתוך ה-DB. ומה עם מי שרואה את המזהה מבחוץ?</p>`
      }
    },
    {
      h: { en: "One ID for the database, another for the world", he: "מזהה אחד ל-DB, ואחר לעולם" },
      body: {
        en: `<p>Start with the URL from the review. <strong>Don't expose sequential IDs publicly.</strong> <code>/invoices/1043</code> invites anyone to try 1044 (enumeration, used to probe for IDOR holes). It also reveals how much business you do: two IDs taken a week apart are enough (the "German tank problem").</p>
<p>The usual answer is to hold two IDs. A <code>bigint</code> primary key stays inside for joins, and a UUID v7 or a prefixed public ID (<code>inv_01HZX...</code>) goes into URLs and APIs. The prefix, a habit made popular by Stripe, means that a log line or a support ticket tells you by itself what kind of object it mentions. The sample below is a simpler variant, with a UUID v7 as the primary key:</p>
<pre>-- Postgres 18 has uuidv7(); earlier: extension or app-side
CREATE TABLE orders (
  id         uuid PRIMARY KEY DEFAULT uuidv7(),
  public_id  text UNIQUE NOT NULL,  -- 'ord_01JC...'
  created_at timestamptz NOT NULL DEFAULT now()
);</pre>
<p>Here the database creates the ID. Sometimes it's better to <strong>generate it in the app</strong>: when a create must be idempotent, or when you need the ID before the insert, as with outbox events or a mobile app that works offline.</p>
<p><strong>Snowflake does need care.</strong> Each worker must have a unique id, assigned from a StatefulSet ordinal in k8s, a lease in etcd or Redis, or ZooKeeper. Two workers with the same id produce duplicates. And if the clock moves backwards, the generator must wait or advance the sequence, otherwise it can hand out the same ID again.</p>
<p>Now the table has a good key. Let's go back to the export that got slower with every page.</p>`,
        he: `<p>נתחיל מה-URL שעלה ב-review. <strong>אל תחשוף מזהים רציפים החוצה.</strong> הכתובת <code>/invoices/1043</code> מזמינה כל אחד לנסות 1044 (זה נקרא enumeration, וככה מחפשים חורי IDOR). היא גם חושפת כמה עסקים אתה עושה: מספיקים שני מזהים בהפרש של שבוע ("בעיית הטנקים הגרמניים").</p>
<p>התשובה המקובלת היא להחזיק שני מזהים. primary key מסוג <code>bigint</code> נשאר בפנים בשביל joins, ומזהה ציבורי, UUID v7 או מזהה עם קידומת (<code>inv_01HZX...</code>), יוצא ל-URLs ול-APIs. הקידומת, הרגל ש-Stripe הפכה לנפוץ, גורמת לכך ששורת לוג או פנייה לתמיכה אומרות לבד באיזה סוג אובייקט מדובר. הדוגמה כאן היא גרסה פשוטה יותר, עם UUID v7 בתור ה-primary key:</p>
<pre>-- Postgres 18 has uuidv7(); earlier: extension or app-side
CREATE TABLE orders (
  id         uuid PRIMARY KEY DEFAULT uuidv7(),
  public_id  text UNIQUE NOT NULL,  -- 'ord_01JC...'
  created_at timestamptz NOT NULL DEFAULT now()
);</pre>
<p>כאן ה-DB יוצר את המזהה. לפעמים עדיף <strong>לייצר אותו באפליקציה</strong>: כש-create חייב להיות idempotent, או כשצריך את המזהה לפני ה-insert, כמו ב-outbox events או באפליקציית מובייל שעובדת offline.</p>
<p><strong>Snowflake כן דורש זהירות.</strong> לכל worker חייב להיות id ייחודי, שמגיע מה-ordinal של StatefulSet ב-k8s, מ-lease ב-etcd או ב-Redis, או מ-ZooKeeper. שני workers עם אותו id מייצרים כפילויות. ואם השעון חוזר אחורה, המחולל חייב לחכות או לקדם את ה-sequence, אחרת הוא עלול לחלק שוב את אותו מזהה.</p>
<p>לטבלה יש עכשיו מפתח טוב. נחזור לייצוא שהאט עם כל עמוד.</p>`
      }
    },
    {
      h: { en: "Why page 5,000 is slow: OFFSET vs a cursor", he: "למה עמוד 5,000 איטי: OFFSET מול cursor" },
      body: {
        en: `<p>The export asked for "20 rows, after skipping 100,000". The database can't jump to row 100,001, so it reads all the skipped rows and throws them away. The second query asks something different: "20 rows after <em>this one</em>". That's a <strong>keyset</strong>, or cursor, query:</p>
<pre>-- OFFSET: DB reads and throws away 100,000 rows
SELECT * FROM orders
ORDER BY created_at DESC
LIMIT 20 OFFSET 100000;     -- ~400 ms, grows linearly

-- Keyset: jump straight via the index
SELECT * FROM orders
WHERE (created_at, id) &lt; (:last_created_at, :last_id)
ORDER BY created_at DESC, id DESC
LIMIT 20;                   -- ~1 ms at any depth
-- index: (created_at DESC, id DESC)</pre>
<p>The index has the same two columns, so the database goes straight to the last row you saw and reads 20 from there.</p>
<table>
<tr><th></th><th>OFFSET</th><th>Keyset / cursor</th></tr>
<tr><td>Deep pages</td><td>O(offset), slow</td><td>O(log n), constant</td></tr>
<tr><td>Inserts during paging</td><td>Duplicates / skipped rows</td><td>Stable</td></tr>
<tr><td>Jump to page 37</td><td>Yes</td><td>No (next/prev only)</td></tr>
<tr><td>Best for</td><td>Small admin tables</td><td>Feeds, APIs, infinite scroll, exports</td></tr>
</table>
<p>The second row of the table explains the wrong data in the export. While the customer was paging, new orders came in at the top and pushed everything down, so the row that closed one page opened the next one. A cursor holds on to a row and not to a position, so nothing shifts. The price is that you can't jump to page 37.</p>
<p>One detail is easy to miss: always add a <strong>unique tie-breaker</strong> (<code>id</code>) to the sort. Two orders with the same <code>created_at</code> have no fixed order between them, and one of them could be skipped or repeated at a page border.</p>
<p>The query is ready. How do you give it to clients without telling them about your columns?</p>`,
        he: `<p>הייצוא ביקש "20 שורות, אחרי דילוג על 100,000". ה-DB לא יכול לקפוץ לשורה 100,001, ולכן הוא קורא את כל השורות שמדלגים עליהן וזורק אותן. השאילתה השנייה מבקשת דבר אחר: "20 שורות אחרי <em>השורה הזו</em>". זו שאילתת <strong>keyset</strong>, או cursor:</p>
<pre>-- OFFSET: DB reads and throws away 100,000 rows
SELECT * FROM orders
ORDER BY created_at DESC
LIMIT 20 OFFSET 100000;     -- ~400 ms, grows linearly

-- Keyset: jump straight via the index
SELECT * FROM orders
WHERE (created_at, id) &lt; (:last_created_at, :last_id)
ORDER BY created_at DESC, id DESC
LIMIT 20;                   -- ~1 ms at any depth
-- index: (created_at DESC, id DESC)</pre>
<p>האינדקס ממוין לפי אותן שתי עמודות, ולכן ה-DB מגיע ישר לשורה האחרונה שראית וקורא 20 משם.</p>
<table>
<tr><th></th><th>OFFSET</th><th>Keyset / cursor</th></tr>
<tr><td>עמודים עמוקים</td><td>O(offset), איטי</td><td>O(log n), קבוע</td></tr>
<tr><td>הכנסות תוך כדי דפדוף</td><td>כפילויות / שורות שדולגו</td><td>יציב</td></tr>
<tr><td>קפיצה לעמוד 37</td><td>כן</td><td>לא (רק הבא/הקודם)</td></tr>
<tr><td>מתאים ל-</td><td>טבלאות admin קטנות</td><td>Feeds, APIs, infinite scroll, exports</td></tr>
</table>
<p>השורה השנייה בטבלה מסבירה את הנתונים השגויים בייצוא. בזמן שהלקוח דפדף, הזמנות חדשות נכנסו למעלה ודחפו את הכול למטה, ולכן השורה שסגרה עמוד אחד פתחה את הבא אחריו. ה-cursor נאחז בשורה ולא במיקום, ולכן כלום לא זז. המחיר הוא שאי אפשר לקפוץ לעמוד 37.</p>
<p>פרט אחד קל לפספס: הוסף תמיד למיון <strong>tie-breaker ייחודי</strong> (<code>id</code>). בין שתי הזמנות עם אותו <code>created_at</code> אין סדר קבוע, ואחת מהן יכולה להידלג או לחזור פעמיים בגבול בין עמודים.</p>
<p>השאילתה מוכנה. איך נותנים אותה ללקוחות בלי לספר להם על העמודות שלך?</p>`
      }
    },
    {
      h: { en: "The API around it: opaque cursors and \"how many in total?\"", he: "ה-API שמסביב: cursors אטומים והשאלה \"כמה יש בסך הכול?\"" },
      body: {
        en: `<p>You wrap the last row's values in one string and call it <code>next_cursor</code>. The client sends it back as it is. In the sample, compare the string in the response with the last lines, which show what's inside:</p>
<pre>GET /v1/orders?limit=20
200 {
  "data": [ ... 20 items ... ],
  "next_cursor": "eyJjIjoiMjAyNi0xMS0xM1QwODox..."
}
GET /v1/orders?limit=20&amp;cursor=eyJjIjoi...

cursor = base64url(json({"c":"2026-11-13T08:15:02Z",
                         "i":"0193247e-..."}))  # + HMAC</pre>
<p>The cursor is <strong>opaque</strong>: Base64url of a small JSON, optionally signed or encrypted. Base64 hides nothing from a curious reader, but it tells clients not to build cursors by hand, and it leaves you free to change what's inside.</p>
<p>Then somebody asks for "page 1 of 5,213". <strong><code>COUNT(*)</code> on a big table is expensive</strong> in Postgres, because MVCC makes it check which rows are visible to your transaction. Show "1,000+", take an estimate from <code>pg_class.reltuples</code>, or return <code>has_more</code> instead of a total.</p>
<p>And cap <code>limit</code>, for example at 100. An unbounded limit is a DoS vector.</p>
<blockquote>⚠️ Production tip: For bulk exports, don't paginate an API at all. Stream the data (COPY or a server-side cursor) to a file in object storage and hand back a pre-signed URL.</blockquote>
<p>That's the best answer for our customer. If they still page through the API, a cursor over <code>(created_at, id)</code> makes page 5,000 as fast as page 1, with no duplicates. The rule to remember: put the time first in the ID, and use a bookmark, not a page number.</p>
<p>To see why the index makes this work, read about <a href="#/lesson/db-indexes">database indexes</a>. The shifts and masks that build a Snowflake are in <a href="#/lesson/pr-bitwise">bitwise operations</a>.</p>`,
        he: `<p>עוטפים את הערכים של השורה האחרונה במחרוזת אחת וקוראים לה <code>next_cursor</code>. הלקוח שולח אותה בחזרה כמו שהיא. בדוגמה, השווה את המחרוזת שבתשובה לשורות האחרונות, שמראות מה יש בפנים:</p>
<pre>GET /v1/orders?limit=20
200 {
  "data": [ ... 20 items ... ],
  "next_cursor": "eyJjIjoiMjAyNi0xMS0xM1QwODox..."
}
GET /v1/orders?limit=20&amp;cursor=eyJjIjoi...

cursor = base64url(json({"c":"2026-11-13T08:15:02Z",
                         "i":"0193247e-..."}))  # + HMAC</pre>
<p>ה-cursor הוא <strong>אטום</strong>: Base64url של JSON קטן, ואפשר גם לחתום עליו או להצפין אותו. Base64 לא מסתיר כלום מקורא סקרן, אבל הוא מסמן ללקוחות לא לבנות cursors ביד, ומשאיר לך חופש לשנות את מה שבפנים.</p>
<p>ואז מישהו מבקש "עמוד 1 מתוך 5,213". <strong>הפעולה <code>COUNT(*)</code> על טבלה גדולה יקרה</strong> ב-Postgres, כי בגלל MVCC הוא צריך לבדוק אילו שורות גלויות לטרנזקציה שלך. הצג "1,000+", קח הערכה מ-<code>pg_class.reltuples</code>, או החזר <code>has_more</code> במקום סכום כולל.</p>
<p>והגבל את <code>limit</code>, למשל ל-100. ערך בלי גבול הוא וקטור DoS.</p>
<blockquote>⚠️ טיפ לפרודקשן: לייצוא של כמויות גדולות אל תעשה pagination על API בכלל. הזרם את הנתונים (עם COPY או server-side cursor) לקובץ ב-object storage, והחזר pre-signed URL.</blockquote>
<p>הטיפ הזה הוא התשובה האמיתית ללקוח שלנו. אם הוא בכל זאת מדפדף דרך ה-API, שימוש ב-cursor על <code>(created_at, id)</code> הופך את עמוד 5,000 למהיר כמו עמוד 1, ובלי כפילויות. הכלל לזכור: במזהה הזמן בא ראשון, ובדפדוף משתמשים בסימנייה ולא במספר עמוד.</p>
<p>כדי להבין למה האינדקס מאפשר את זה, קרא על <a href="#/lesson/db-indexes">אינדקסים ב-DB</a>. ה-shifts וה-masks שבונים Snowflake מוסברים בשיעור על <a href="#/lesson/pr-bitwise">פעולות bitwise</a>.</p>`
      }
    }
  ],
  diagram: `B-tree insert pattern
 UUID v4 : [..x....x..x...x.....x..]   random pages -> splits
 UUID v7 : [.......................xxxx] append at right edge

Keyset paging
 page1 -> last=(08:15:02, 0193..)
       -> WHERE (c,id) < last -> page2 -> ...`,
  handsOn: [
    { cmd: "python -c \"import uuid;print(uuid.uuid4())\"", what: { en: "Generate a random UUID v4 (Python 3.14 adds uuid.uuid7()).", he: "מייצרים UUID v4 אקראי (ב-Python 3.14 נוסף uuid.uuid7())." } },
    { cmd: "psql -c \"EXPLAIN ANALYZE SELECT * FROM orders ORDER BY created_at DESC LIMIT 20 OFFSET 100000;\"", what: { en: "See how many rows OFFSET reads and discards; then compare with the keyset query.", he: "רואים כמה שורות OFFSET קורא וזורק; ואז משווים ל-query של keyset." } },
    { cmd: "node -e \"const ms=BigInt(Date.now()-1288834974657);console.log(((ms<<22n)|(5n<<12n)|7n).toString())\"", what: { en: "Build a Snowflake-style ID by bit-shifting time, worker 5, sequence 7.", he: "בונים ID בסגנון Snowflake ע\"י הזזת ביטים: זמן, worker 5, sequence 7." } }
  ],
  mnemonic: {
    en: "\"Time-first IDs, random tail; bookmarks, not page numbers.\"",
    he: "\"מזהים שמתחילים בזמן ונגמרים באקראי; סימנייה ולא מספר עמוד.\""
  },
  pitfalls: [
    { en: "UUID v4 as clustered primary key on a huge table — random inserts, page splits, bloated indexes.", he: "UUID v4 כ-clustered primary key בטבלה ענקית — הכנסות אקראיות, page splits, אינדקסים מנופחים." },
    { en: "OFFSET pagination on an API used for sync/exports — slower per page and skips rows when data changes.", he: "OFFSET pagination ב-API שמשמש ל-sync/export — מאט עם כל עמוד ומדלג על שורות כשהמידע משתנה." },
    { en: "Sorting by a non-unique column without a tie-breaker — rows appear twice or vanish between pages.", he: "מיון לפי עמודה לא ייחודית בלי tie-breaker — שורות מופיעות פעמיים או נעלמות בין עמודים." }
  ],
  interview: [
    {
      q: { en: "Design an ID generator for 1M IDs/sec across 200 nodes, sortable by time.", he: "תכנן מחולל IDs ל-1M מזהים בשנייה על 200 nodes, ממוין לפי זמן." },
      a: { en: "Snowflake-like 64-bit: 41 bits ms timestamp, 10 bits worker id (1024 workers, assigned via leases), 12 bits sequence (4096/ms/node ≈ 4M/s/node). No coordination on the hot path. Handle clock rollback by waiting or refusing; monitor sequence exhaustion. Alternatively UUID v7 if 128 bits is fine and you want no worker ids.", he: "64 ביט בסגנון Snowflake: 41 ביט ms, 10 ביט worker id (1024 workers, מוקצים ב-leases), 12 ביט sequence (4096 ל-ms ל-node ≈ 4M/s ל-node). אין תיאום בנתיב החם. מטפלים בשעון שחוזר אחורה ע\"י המתנה או סירוב; מנטרים מיצוי sequence. לחלופין UUID v7 אם 128 ביט בסדר ולא רוצים worker ids." }
    },
    {
      q: { en: "Why is deep OFFSET pagination slow, and what replaces it?", he: "למה OFFSET עמוק איטי ומה מחליף אותו?" },
      a: { en: "The DB must produce and discard all skipped rows, so cost grows with the offset. Keyset pagination uses WHERE (sort_key, id) &lt; last-seen values on a matching index, giving constant-time pages and stability under inserts.", he: "ה-DB חייב לייצר ולזרוק את כל השורות שמדלגים עליהן, אז העלות גדלה עם ה-offset. Keyset pagination משתמש ב-WHERE (sort_key, id) &lt; הערכים האחרונים שנראו, על אינדקס תואם — עמודים בזמן קבוע ויציבות מול הכנסות." }
    }
  ],
  quiz: [
    {
      q: { en: "Main advantage of UUID v7 over v4 as a primary key?", he: "היתרון העיקרי של UUID v7 על v4 כ-primary key?" },
      options: [
        { en: "Shorter", he: "קצר יותר" },
        { en: "Time-ordered, so inserts append to the index", he: "ממוין בזמן, אז הכנסות נוספות לסוף האינדקס" },
        { en: "Guaranteed sequential with no gaps", he: "רציף מובטח בלי חורים" },
        { en: "Encrypted", he: "מוצפן" }
      ],
      answer: 1,
      explain: { en: "The 48-bit millisecond prefix keeps new keys near each other in the B-tree.", he: "קידומת ה-48 ביט של מילישניות שומרת מפתחות חדשים קרובים זה לזה ב-B-tree." }
    },
    {
      q: { en: "In Snowflake, what limits IDs per node per millisecond?", he: "ב-Snowflake, מה מגביל את כמות ה-IDs ל-node למילישנייה?" },
      options: [
        { en: "The 41-bit timestamp", he: "ה-timestamp של 41 ביט" },
        { en: "The 10-bit worker id", he: "ה-worker id של 10 ביט" },
        { en: "The 12-bit sequence (4096)", he: "ה-sequence של 12 ביט (4096)" },
        { en: "The sign bit", he: "ביט הסימן" }
      ],
      answer: 2,
      explain: { en: "12 bits = 4096 values per ms per worker.", he: "12 ביט = 4096 ערכים ל-ms ל-worker." }
    },
    {
      q: { en: "Why add 'id' to ORDER BY created_at in keyset pagination?", he: "למה להוסיף 'id' ל-ORDER BY created_at ב-keyset pagination?" },
      options: [
        { en: "For security", he: "לאבטחה" },
        { en: "As a unique tie-breaker so equal timestamps aren't skipped or duplicated", he: "כ-tie-breaker ייחודי כדי ש-timestamps זהים לא ידולגו או יוכפלו" },
        { en: "To make COUNT faster", he: "כדי להאיץ COUNT" },
        { en: "SQL requires it", he: "SQL דורש את זה" }
      ],
      answer: 1,
      explain: { en: "The cursor must identify a unique position in a total order.", he: "ה-cursor חייב לזהות מיקום ייחודי בסדר מלא." }
    },
    {
      q: { en: "What's the risk of /invoices/1043 style public URLs?", he: "מה הסיכון ב-URLs ציבוריים כמו /invoices/1043?" },
      options: [
        { en: "URLs too long", he: "URLs ארוכים מדי" },
        { en: "Enumeration attacks and leaking business volume", he: "התקפות enumeration וחשיפת נפח עסקי" },
        { en: "Slower DB lookups", he: "חיפושים איטיים ב-DB" },
        { en: "Browser caching issues", he: "בעיות cache בדפדפן" }
      ],
      answer: 1,
      explain: { en: "Sequential IDs are guessable and reveal growth; use opaque public IDs plus per-object authz.", he: "מזהים רציפים ניתנים לניחוש וחושפים צמיחה; משתמשים במזהים ציבוריים אטומים + הרשאה לכל אובייקט." }
    }
  ],
  related: ["db-indexes", "pr-bitwise", "pr-time-timestamps", "pr-security-owasp", "pr-idempotency"]
});

/* ------------------------------------------------------------------ */
INFRA.lessons.push({
  id: "pr-multi-tenancy",
  track: "principal",
  order: 73,
  icon: "🏢",
  level: 3,
  minutes: 13,
  title: { en: "Multi-Tenancy: Silo, Pool, Bridge and Isolation", he: "Multi-Tenancy: Silo, Pool, Bridge ובידוד" },
  tldr: {
    en: "Decide per layer how much tenants share (silo / pool / bridge), enforce isolation in the data layer (RLS or separate DBs), cap every tenant's resources to stop noisy neighbors, and tag every cost and log with tenant_id.",
    he: "מחליטים לכל שכבה כמה ה-tenants חולקים (silo / pool / bridge), אוכפים בידוד בשכבת המידע (RLS או DBs נפרדים), מגבילים משאבים לכל tenant כדי לעצור noisy neighbors, ומתייגים כל עלות ולוג ב-tenant_id."
  },
  intro: {
    en: `<p>Your SaaS has 400 small customers on one database, and everything is fine. Then two things happen in the same month. A bank wants to sign, but only if its data is "completely separate". And one existing customer starts a huge export at 10:00, which slows the product for the other 399.</p>
<p>Every customer here is a <strong>tenant</strong>, and both events ask the same question: how much should tenants share? By the end you'll be able to say yes to the bank without forking the product, let the database itself keep tenants apart, and stop one of them from hurting the rest.</p>`,
    he: `<p>ל-SaaS שלך יש 400 לקוחות קטנים על DB אחד, והכול בסדר. ואז קורים שני דברים באותו חודש. בנק רוצה לחתום, אבל רק אם המידע שלו יהיה "נפרד לגמרי". ולקוח קיים אחד מפעיל ב-10:00 ייצוא ענק, שמאט את המוצר ל-399 האחרים.</p>
<p>כל לקוח כאן הוא <strong>tenant</strong>, ושני האירועים שואלים אותה שאלה: כמה ה-tenants צריכים לחלוק? בסוף השיעור תוכל להגיד לבנק כן בלי לפצל את המוצר, לתת ל-DB עצמו להפריד בין tenants, ולמנוע מאחד מהם לפגוע בשאר.</p>`
  },
  analogy: {
    en: "Silo is a row of private houses: each tenant has its own walls, plumbing and electricity — very isolated, very expensive. Pool is an apartment building: one structure, shared pipes, each family behind its own locked door — cheap, but one family's loud party (noisy neighbor) or a burst pipe affects everyone. Bridge is a building with a shared lobby and elevators but a private penthouse for the VIP client.",
    he: "Silo זה שורה של בתים פרטיים: לכל tenant קירות, צנרת וחשמל משלו — מבודד מאוד ויקר מאוד. Pool זה בניין דירות: מבנה אחד, צנרת משותפת, לכל משפחה דלת נעולה משלה — זול, אבל המסיבה הרועשת של משפחה אחת (noisy neighbor) או צינור שהתפוצץ משפיעים על כולם. Bridge זה בניין עם לובי ומעליות משותפים אבל פנטהאוז פרטי ללקוח ה-VIP."
  },
  sections: [
    {
      h: { en: "Silo, pool or bridge: how much do they share?", he: "Silo, pool או bridge: כמה חולקים?" },
      body: {
        en: `<p>There are two extremes and a middle. In a <strong>silo</strong> each tenant gets a full stack of its own. In a <strong>pool</strong> all tenants live on the same stack, and only the code tells them apart. A <strong>bridge</strong> shares some layers and separates others. As you read the table, notice how isolation and cost move together:</p>
<table>
<tr><th></th><th>Silo</th><th>Pool</th><th>Bridge (hybrid)</th></tr>
<tr><td>Infra</td><td>Stack per tenant</td><td>Shared stack</td><td>Shared compute, per-tenant data (or vice versa)</td></tr>
<tr><td>Isolation</td><td>Strongest</td><td>Logical only</td><td>Mixed</td></tr>
<tr><td>Cost / tenant</td><td>High (idle capacity)</td><td>Lowest</td><td>Medium</td></tr>
<tr><td>Ops</td><td>N deploys, N upgrades</td><td>One deploy</td><td>Tiered</td></tr>
<tr><td>Fits</td><td>Banks, gov, regulated, huge tenants</td><td>SMB SaaS, freemium</td><td>"Enterprise tier" on top of pool</td></tr>
</table>
<p>So you don't have to pick one for the whole company. Most mature SaaS products end up <strong>tiered</strong>: free and pro tenants in the pool, enterprise tenants on a dedicated database or a dedicated cell (a full copy of the stack that serves a group of tenants). The code is the same everywhere, and a small routing table says where each tenant lives. That's the offer for the bank.</p>
<blockquote>💡 Real world: Salesforce pins each customer org to one instance/pod (a full copy of the stack), so a bad deploy or a noisy tenant hurts only that pod's customers. (Slack's "cells", by contrast, are availability zones, not groups of tenants.)</blockquote>
<p>The other 400 stay together. What keeps one of them from reading another's rows?</p>`,
        he: `<p>יש שני קצוות ואמצע. ב-<strong>silo</strong> כל tenant מקבל stack שלם משלו. ב-<strong>pool</strong> כל ה-tenants חיים על אותו stack, ורק הקוד מבדיל ביניהם. ב-<strong>bridge</strong> חולקים חלק מהשכבות ומפרידים אחרות. כשאתה קורא את הטבלה, שים לב שהבידוד והעלות זזים יחד:</p>
<table>
<tr><th></th><th>Silo</th><th>Pool</th><th>Bridge (היברידי)</th></tr>
<tr><td>תשתית</td><td>Stack לכל tenant</td><td>Stack משותף</td><td>Compute משותף, מידע לכל tenant (או הפוך)</td></tr>
<tr><td>בידוד</td><td>הכי חזק</td><td>לוגי בלבד</td><td>מעורב</td></tr>
<tr><td>עלות ל-tenant</td><td>גבוהה (קיבולת מבוזבזת)</td><td>הכי נמוכה</td><td>בינונית</td></tr>
<tr><td>תפעול</td><td>N deploys, N שדרוגים</td><td>Deploy אחד</td><td>לפי שכבות</td></tr>
<tr><td>מתאים ל-</td><td>בנקים, ממשלה, רגולציה, tenants ענקיים</td><td>SaaS ל-SMB, freemium</td><td>"Enterprise tier" מעל pool</td></tr>
</table>
<p>לכן לא חייבים לבחור מודל אחד לכל החברה. רוב מוצרי ה-SaaS הבוגרים מגיעים ל<strong>מדרג</strong>: tenants של free ו-pro נמצאים ב-pool, ו-tenants של enterprise על DB ייעודי או על cell ייעודי (עותק מלא של ה-stack שמשרת קבוצת tenants). הקוד זהה בכל מקום, וטבלת ניתוב קטנה אומרת איפה כל tenant גר. זו ההצעה לבנק.</p>
<blockquote>💡 מהשטח: Salesforce מצמידה כל org של לקוח ל-instance/pod אחד (עותק מלא של ה-stack), ולכן deploy גרוע או tenant רועש פוגעים רק בלקוחות של אותו pod. (ה-cells של Slack, לעומת זאת, הם availability zones ולא קבוצות של tenants.)</blockquote>
<p>שאר ה-400 נשארים יחד. מה מונע מאחד מהם לקרוא שורות של אחר?</p>`
      }
    },
    {
      h: { en: "Keeping the data apart: a database, a schema or a row", he: "להפריד את המידע: DB, schema או שורה" },
      body: {
        en: `
<p>You can draw the line in three places:</p>
<ul>
<li><strong>A database per tenant</strong> makes backup, restore, deletion, encryption and region simple to do per tenant. It hurts at 10,000 tenants, when connections and migrations are multiplied by 10,000.</li>
<li><strong>A schema per tenant</strong> is a middle ground. Beyond a few thousand schemas the Postgres catalog bloats.</li>
<li><strong>Shared tables with a <code>tenant_id</code> column</strong> scale to millions of tenants, but the isolation now depends on every query having the right filter.</li>
</ul>
<p>In the third option one forgotten <code>WHERE</code> leaks one customer's data to another. So don't leave it to memory: let the database enforce it with <strong>Row-Level Security</strong> (RLS). In the sample, look at the last query, which has no filter at all:</p>
<pre>ALTER TABLE invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE invoices FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON invoices
  USING (tenant_id =
    current_setting('app.tenant_id')::uuid);

-- per request, inside the transaction:
SET LOCAL app.tenant_id = '0193...';
SELECT * FROM invoices;  -- only this tenant's rows</pre>
<p>The policy adds the condition to every query on the table. The app only has to say, once per transaction, who the tenant is. <code>SET LOCAL</code> ends with the transaction, so the value doesn't stay on a pooled connection for the next request.</p>
<p>Put <code>tenant_id</code> first in composite indexes and in the primary key: <code>(tenant_id, id)</code>. Later it becomes your natural shard key (Citus distributes by it).</p>
<blockquote>⚠️ Production tip: The app's DB role must not be a superuser or have BYPASSRLS, because those always bypass RLS. It also should not own the tables, since owners bypass RLS unless FORCE is set. Add a CI test that runs a query as tenant A and asserts zero rows from tenant B.</blockquote>
<p>Now nobody reads a neighbour's data. They can still take the neighbour's CPU.</p>`,
        he: `
<p>אפשר להעביר את הקו בשלושה מקומות:</p>
<ul>
<li><strong>DB לכל tenant</strong> מפשט גיבוי, שחזור, מחיקה, הצפנה ו-region לכל tenant בנפרד. הוא כואב ב-10,000 tenants, כשה-connections והמיגרציות מוכפלים ב-10,000.</li>
<li><strong>schema לכל tenant</strong> היא דרך ביניים. מעבר לכמה אלפי schemas ה-catalog של Postgres מתנפח.</li>
<li><strong>טבלאות משותפות עם עמודת <code>tenant_id</code></strong> מגיעות למיליוני tenants, אבל עכשיו הבידוד תלוי בכך שבכל query יש את הסינון הנכון.</li>
</ul>
<p>באפשרות השלישית, <code>WHERE</code> אחד שנשכח מדליף מידע של לקוח אחד ללקוח אחר. אז אל תסמוך על הזיכרון של מפתחים: תן ל-DB לאכוף את זה עם <strong>Row-Level Security</strong> (RLS). בדוגמה, הסתכל על השאילתה האחרונה, שאין בה שום סינון:</p>
<pre>ALTER TABLE invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE invoices FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON invoices
  USING (tenant_id =
    current_setting('app.tenant_id')::uuid);

-- per request, inside the transaction:
SET LOCAL app.tenant_id = '0193...';
SELECT * FROM invoices;  -- only this tenant's rows</pre>
<p>ה-policy מוסיפה את התנאי לכל שאילתה על הטבלה. האפליקציה רק צריכה להגיד, פעם אחת בטרנזקציה, מי ה-tenant. הפקודה <code>SET LOCAL</code> נגמרת עם הטרנזקציה, ולכן הערך לא נשאר על connection מה-pool עבור הבקשה הבאה.</p>
<p>שים את <code>tenant_id</code> ראשון באינדקסים מורכבים וב-primary key: <code>(tenant_id, id)</code>. בהמשך הוא הופך ל-shard key הטבעי שלך (Citus מפזר לפיו).</p>
<blockquote>⚠️ טיפ לפרודקשן: ה-role של האפליקציה ב-DB לא יכול להיות superuser או בעל BYPASSRLS, כי אלה תמיד עוקפים RLS. הוא גם לא צריך להיות הבעלים של הטבלאות, כי בעלים עוקפים RLS אלא אם מוגדר FORCE. הוסף בדיקה ב-CI שמריצה query בתור tenant A ומוודאת אפס שורות של tenant B.</blockquote>
<p>עכשיו אף אחד לא קורא מידע של שכן. אבל הוא עדיין יכול לקחת לשכן את ה-CPU.</p>`
      }
    },
    {
      h: { en: "The export at 10:00: noisy neighbors and fair limits", he: "הייצוא של 10:00: noisy neighbors ומגבלות הוגנות" },
      body: {
        en: `<p>In a pool, one tenant that exports 10M rows can saturate the database for everyone. This is a <strong>noisy neighbor</strong>, and there's no single switch against it. You put a limit in every layer the tenant passes through:</p>
<ul>
<li><strong>API:</strong> rate and concurrency limits per tenant (a token bucket keyed by <code>tenant_id</code>), set by plan.</li>
<li><strong>Queues:</strong> a queue per tenant, or fair scheduling that goes round-robin between tenants, plus a cap on in-flight jobs. One tenant's 1M jobs then don't starve the others.</li>
<li><strong>DB:</strong> statement timeouts and a cap on connections per tenant. Move the heaviest tenants to their own shard.</li>
<li><strong>Storage:</strong> quotas per tenant (rows, GB, seats), enforced at write time.</li>
</ul>
<p>Limits handle a tenant that asks for too much. They don't help when a tenant sends something that crashes the worker. For that there's <strong>shuffle sharding</strong>: give each tenant a small random subset of the workers. The sample counts how many different subsets there are:</p>
<pre>workers=8, shard size=2 -&gt; C(8,2) = 28 combinations
A poison tenant kills its 2 workers; only tenants
on exactly that pair (~1/28) lose ALL capacity.
workers=100, size=5 -&gt; 75 million combinations.</pre>
<p>A tenant that shares only one worker with the bad one still has a second worker and keeps going. With 100 workers and 5 per tenant there are so many combinations that almost nobody shares the full set.</p>
<p>Every rule so far starts with "per tenant". So how does the system know which tenant a request belongs to?</p>`,
        he: `<p>ב-pool מספיק ש-tenant אחד ייצא 10M שורות כדי להביא את ה-DB לרוויה לכולם. זה <strong>noisy neighbor</strong>, ואין מתג אחד נגדו. שמים מגבלה בכל שכבה שה-tenant עובר בה:</p>
<ul>
<li><strong>API:</strong> מגבלות קצב ומקביליות לכל tenant (token bucket לפי <code>tenant_id</code>), בהתאם לתוכנית שלו.</li>
<li><strong>תורים:</strong> תור לכל tenant, או תזמון הוגן בשיטת round-robin בין tenants, ועם זה תקרה ל-jobs בטיפול. ככה מיליון jobs של tenant אחד לא מרעיבים את האחרים.</li>
<li><strong>DB:</strong> מגדירים statement timeouts ותקרת connections לכל tenant. את ה-tenants הכבדים ביותר מעבירים ל-shard משלהם.</li>
<li><strong>אחסון:</strong> מכסות לכל tenant (שורות, GB, משתמשים), שנאכפות בזמן הכתיבה.</li>
</ul>
<p>מגבלות מטפלות ב-tenant שמבקש יותר מדי. הן לא עוזרות כש-tenant שולח משהו שמפיל את ה-worker. בשביל זה יש <strong>shuffle sharding</strong>: נותנים לכל tenant תת-קבוצה קטנה ואקראית של workers. הדוגמה סופרת כמה תת-קבוצות שונות יש:</p>
<pre>workers=8, shard size=2 -&gt; C(8,2) = 28 combinations
A poison tenant kills its 2 workers; only tenants
on exactly that pair (~1/28) lose ALL capacity.
workers=100, size=5 -&gt; 75 million combinations.</pre>
<p>tenant שחולק רק worker אחד עם הבעייתי עדיין מחזיק ב-worker שני וממשיך לעבוד. עם 100 workers, מתוכם 5 לכל tenant, יש כל כך הרבה צירופים שכמעט אף אחד לא חולק את כל הקבוצה.</p>
<p>כל כלל עד עכשיו התחיל ב"לכל tenant". אז איך המערכת יודעת לאיזה tenant שייכת בקשה?</p>`
      }
    },
    {
      h: { en: "From the first request to deletion: routing, keys and cost", he: "מהבקשה הראשונה ועד המחיקה: ניתוב, מפתחות ועלות" },
      body: {
        en: `<p>Identify the tenant <strong>once, at the edge</strong>: from the subdomain (<code>acme.app.com</code>), a claim in the token (<code>tid</code>) or the API key. Then pass it along in the request context. Never trust a tenant id from the request body, because the client can write anything there.</p>
<p>Next the router asks where this tenant lives. The answer is in a <strong>placement directory</strong>, a small and highly available table, <code>tenant_id → cell/shard/region</code>, cached at the router. It's what lets you move a tenant between shards, put the bank on its own cell, or keep EU tenants in the EU.</p>
<p>Large customers also ask about <strong>keys</strong>, sometimes their own (BYOK, bring your own key). With envelope encryption and a KMS key per tenant, deleting the key makes the tenant's data unreadable everywhere, even in backups. This is called crypto-shredding. It covers only data that the app encrypted with that tenant's key, so the disk encryption of a shared database doesn't count.</p>
<p>Tenants also arrive and leave. Automate the <strong>onboarding</strong> (IaC for silo tenants), and build and test a deletion pipeline with a grace period. Deletion is an obligation in contracts and under GDPR.</p>
<p>Finally, <strong>cost</strong>. Emit usage with <code>tenant_id</code> (requests, CPU-seconds, GB stored), and you'll find the tenants you lose money on. Send it to logs or a usage pipeline and not to a Prometheus label, where thousands of tenants mean high cardinality.</p>
<p>So the bank gets a dedicated cell with its own key, from the same code and the same pipeline, and the price covers its idle capacity. The export gets a limit at the API and in the queue. The rule to remember: share by default, separate where someone pays for it, and let the database, not a developer's memory, keep tenants apart.</p>
<p>Continue with <a href="#/lesson/staff-cells-blast-radius">cells and blast radius</a> for the architecture behind placement, and with <a href="#/lesson/pr-rate-limiters">rate limiters</a> for the limits themselves.</p>`,
        he: `<p>זהה את ה-tenant <strong>פעם אחת, בקצה</strong>: מתת-הדומיין (<code>acme.app.com</code>), מ-claim ב-token (<code>tid</code>) או מה-API key. משם העבר אותו הלאה ב-context של הבקשה. אף פעם אל תסמוך על tenant id מגוף הבקשה, כי הלקוח יכול לכתוב שם כל דבר.</p>
<p>אחר כך ה-router שואל איפה ה-tenant הזה גר. התשובה נמצאת ב-<strong>placement directory</strong>, טבלה קטנה וזמינה מאוד, <code>tenant_id → cell/shard/region</code>, שנשמרת ב-cache ב-router. היא מאפשרת להעביר tenant בין shards, לשים את הבנק על cell משלו, או להשאיר tenants מאירופה באירופה.</p>
<p>לקוחות גדולים שואלים גם על <strong>מפתחות</strong>, ולפעמים רוצים להביא מפתח משלהם (BYOK, bring your own key). עם envelope encryption ומפתח KMS לכל tenant, מחיקת המפתח הופכת את המידע שלו ללא קריא בכל מקום, גם בגיבויים. זה נקרא crypto-shredding. זה עובד רק על מידע שהאפליקציה הצפינה עם המפתח של ה-tenant, ולכן הצפנת הדיסק של DB משותף לא נחשבת.</p>
<p>tenants גם מגיעים ועוזבים. הפוך את ה-<strong>onboarding</strong> לאוטומטי (IaC ל-tenants ב-silo), ובנה ובדוק תהליך מחיקה עם תקופת חסד. מחיקה היא התחייבות בחוזים וגם לפי GDPR.</p>
<p>ולבסוף, <strong>עלות</strong>. הוצא מדדי שימוש עם <code>tenant_id</code> (בקשות, CPU-seconds, GB באחסון), ותגלה על אילו tenants אתה מפסיד כסף. שלח אותם ללוגים או לצינור usage, ולא ל-label ב-Prometheus, כי אלפי tenants שם הם cardinality גבוה.</p>
<p>אז הבנק מקבל cell ייעודי עם מפתח משלו, מאותו קוד ומאותו pipeline, במחיר שמכסה את הקיבולת הלא מנוצלת. הייצוא מקבל מגבלה ב-API ובתור. הכלל לזכור: חולקים כברירת מחדל, מפרידים איפה שמישהו משלם על זה, ונותנים ל-DB, ולא לזיכרון של מפתח, להפריד בין tenants.</p>
<p>המשך לשיעור על <a href="#/lesson/staff-cells-blast-radius">cells ו-blast radius</a> בשביל הארכיטקטורה שמאחורי ה-placement, ולשיעור על <a href="#/lesson/pr-rate-limiters">rate limiters</a> בשביל המגבלות עצמן.</p>`
      }
    }
  ],
  diagram: `request (acme.app.com)
   |
 edge/router --lookup--> tenant directory: acme -> cell-1
   |
   +--> cell-1 [api|workers|db]  pool tenants A..M
   +--> cell-2 [api|workers|db]  pool tenants N..Z
   +--> silo   [api|workers|db]  BigBank only (own KMS key)`,
  handsOn: [
    { cmd: "psql -c \"SET app.tenant_id='00000000-0000-0000-0000-000000000001'; SELECT count(*) FROM invoices;\"", what: { en: "With RLS enabled (and a non-owner role), confirm you only see one tenant's rows.", he: "עם RLS פעיל (ו-role שאינו הבעלים), מוודאים שרואים רק שורות של tenant אחד." } },
    { cmd: "psql -c \"SELECT relname, relrowsecurity, relforcerowsecurity FROM pg_class WHERE relrowsecurity;\"", what: { en: "List the tables that actually have RLS turned on — audit for gaps.", he: "מציגים אילו טבלאות באמת עם RLS — ביקורת על חורים." } },
    { cmd: "python -c \"from math import comb;print(comb(8,2), comb(100,5))\"", what: { en: "Count shuffle-shard combinations: 8 workers/2 per tenant vs 100 workers/5.", he: "סופרים צירופי shuffle-shard: 8 workers/2 לכל tenant מול 100 workers/5." } }
  ],
  mnemonic: {
    en: "\"House, apartment, penthouse — and every door is locked by the database, not by a developer's promise.\"",
    he: "\"בית, דירה, פנטהאוז — וכל דלת ננעלת ע\"י ה-DB, לא ע\"י הבטחה של מפתח.\""
  },
  pitfalls: [
    { en: "Relying on developers to remember WHERE tenant_id = ? — one missed query leaks data across customers.", he: "להסתמך על מפתחים שיזכרו WHERE tenant_id = ? — query אחד שנשכח מדליף מידע בין לקוחות." },
    { en: "Cache keys without tenant_id — tenant B gets tenant A's cached response.", he: "מפתחות cache בלי tenant_id — tenant B מקבל את התשובה של tenant A." },
    { en: "No per-tenant limits — the biggest customer's batch job becomes everyone's outage.", he: "אין מגבלות לכל tenant — ה-batch של הלקוח הכי גדול הופך לתקלה של כולם." }
  ],
  interview: [
    {
      q: { en: "A big enterprise customer wants isolation, but you run a pooled SaaS. What do you offer?", he: "לקוח enterprise גדול רוצה בידוד אבל אתה מריץ SaaS ב-pool. מה מציעים?" },
      a: { en: "A bridge/tier model: same code, but place them on a dedicated cell or database (optionally in their region with their own KMS key), driven by the tenant placement directory. Price the tier to cover the idle capacity. Keep one deploy pipeline so the silo never becomes a fork.", he: "מודל bridge/מדרג: אותו קוד, אבל ממקמים אותם על cell או DB ייעודי (אפשר גם ב-region שלהם ועם מפתח KMS משלהם), דרך ה-placement directory. מתמחרים את ה-tier כך שיכסה קיבולת לא מנוצלת. שומרים pipeline אחד כדי שה-silo לא יהפוך ל-fork." }
    },
    {
      q: { en: "How do you guarantee tenant A never sees tenant B's data in a shared DB?", he: "איך מבטיחים ש-tenant A לעולם לא יראה מידע של tenant B ב-DB משותף?" },
      a: { en: "Defense in depth: tenant resolved from the authenticated token, Postgres RLS with FORCE and a non-owner role, tenant_id in every cache key and object-storage prefix, per-object authz checks, automated cross-tenant tests in CI, and periodic audits.", he: "הגנה בשכבות: tenant מזוהה מה-token המאומת, RLS ב-Postgres עם FORCE ו-role שאינו בעלים, tenant_id בכל מפתח cache וב-prefix באחסון, בדיקות הרשאה לכל אובייקט, בדיקות חוצות-tenants אוטומטיות ב-CI, וביקורות תקופתיות." }
    }
  ],
  quiz: [
    {
      q: { en: "Which model has the lowest cost per tenant?", he: "לאיזה מודל העלות הכי נמוכה ל-tenant?" },
      options: [
        { en: "Silo", he: "Silo" },
        { en: "Pool", he: "Pool" },
        { en: "Bridge", he: "Bridge" },
        { en: "All equal", he: "כולם שווים" }
      ],
      answer: 1,
      explain: { en: "Pool shares all infrastructure, so idle capacity is amortized across tenants.", he: "Pool חולק את כל התשתית, אז קיבולת לא מנוצלת מתחלקת בין tenants." }
    },
    {
      q: { en: "Who bypasses Postgres RLS by default?", he: "מי עוקף RLS ב-Postgres כברירת מחדל?" },
      options: [
        { en: "Read-only users", he: "משתמשי קריאה בלבד" },
        { en: "Table owners and superusers", he: "בעלי הטבלה ו-superusers" },
        { en: "Users with SELECT", he: "משתמשים עם SELECT" },
        { en: "Nobody", he: "אף אחד" }
      ],
      answer: 1,
      explain: { en: "Owners skip policies unless FORCE ROW LEVEL SECURITY is set; superusers and BYPASSRLS roles always skip.", he: "בעלים מדלגים על policies אלא אם FORCE ROW LEVEL SECURITY; superusers ו-roles עם BYPASSRLS תמיד מדלגים." }
    },
    {
      q: { en: "What does shuffle sharding reduce?", he: "מה shuffle sharding מקטין?" },
      options: [
        { en: "Storage cost", he: "עלות אחסון" },
        { en: "The blast radius of a bad tenant", he: "את ה-blast radius של tenant רע" },
        { en: "DNS latency", he: "Latency של DNS" },
        { en: "The number of tenants", he: "מספר ה-tenants" }
      ],
      answer: 1,
      explain: { en: "Each tenant gets a nearly unique subset of workers, so few others share its full fate.", he: "כל tenant מקבל תת-קבוצה כמעט ייחודית של workers, אז מעטים חולקים את גורלו המלא." }
    },
    {
      q: { en: "Deleting a tenant's KMS key so their data is unreadable everywhere is called…", he: "מחיקת מפתח ה-KMS של tenant כדי שהמידע שלו לא יהיה קריא בשום מקום נקראת…" },
      options: [
        { en: "Sharding", he: "Sharding" },
        { en: "Crypto-shredding", he: "Crypto-shredding" },
        { en: "Tokenization", he: "Tokenization" },
        { en: "Hashing", he: "Hashing" }
      ],
      answer: 1,
      explain: { en: "Without the key, ciphertext in DBs and backups is useless — deletion by destroying the key.", he: "בלי המפתח, ה-ciphertext ב-DBs ובגיבויים חסר תועלת — מחיקה ע\"י השמדת המפתח." }
    }
  ],
  related: ["staff-cells-blast-radius", "pr-rate-limiters", "pr-auth", "pr-privacy", "db-sharding"]
});

/* ------------------------------------------------------------------ */
INFRA.lessons.push({
  id: "pr-security-owasp",
  track: "principal",
  order: 74,
  icon: "🛡️",
  level: 3,
  minutes: 15,
  title: { en: "Application Security: OWASP Top 10 with Fixes", he: "אבטחת אפליקציות: OWASP Top 10 עם תיקונים" },
  tldr: {
    en: "Most breaches are boring: missing per-object authorization, injection, SSRF, misconfiguration and old dependencies. Know each class, its one-line fix, and layer defenses so one mistake isn't a breach.",
    he: "רוב הפריצות משעממות: חוסר הרשאה לכל אובייקט, injection, SSRF, קונפיגורציה שגויה ותלויות ישנות. מכירים כל סוג, את התיקון שלו בשורה אחת, ובונים הגנה בשכבות כך שטעות אחת לא תהיה פריצה."
  },
  intro: {
    en: `<p>A product manager asks for a small feature: the user pastes a URL, and the server imports the image. Ten lines of code. A week later the security team shows you that a user pasted an address which exists only inside your cloud, and the server politely returned its credentials.</p>
<p>Nobody broke any encryption. Most breaches look like this, an ordinary feature with one missing check, and the same few kinds of mistake come back every year. By the end you'll recognise the common ones in a code review, know the fix for each, and be able to design that import safely.</p>`,
    he: `<p>מנהל מוצר מבקש פיצ'ר קטן: המשתמש מדביק URL, והשרת מייבא את התמונה. עשר שורות קוד. שבוע אחר כך צוות האבטחה מראה לך שמשתמש הדביק כתובת שקיימת רק בתוך הענן שלך, והשרת החזיר לו בנימוס את ה-credentials שלו.</p>
<p>אף אחד לא פרץ שום הצפנה. רוב הפריצות נראות ככה, פיצ'ר רגיל שחסרה בו בדיקה אחת, ואותם סוגי טעויות חוזרים כל שנה. בסוף השיעור תזהה את הנפוצים שבהם ב-code review, תדע את התיקון לכל אחד, ותוכל לתכנן את הייבוא הזה בצורה בטוחה.</p>`
  },
  analogy: {
    en: "Securing an app is securing a castle. Injection is a messenger whose letter says 'and also open the gate' — and the guard obeys because he reads instructions and data from the same paper. IDOR is a cloakroom where any ticket number gets you any coat. SSRF is tricking the castle's own servant into fetching the treasury key for you, because the servant is trusted inside the walls. Defense in depth is moat + wall + gate + guard + locked vault: each one can fail; all of them failing together is unlikely.",
    he: "לאבטח אפליקציה זה לאבטח טירה. Injection זה שליח שהמכתב שלו אומר 'וגם תפתח את השער' — והשומר מציית כי הוא קורא הוראות ומידע מאותו דף. IDOR זה מלתחה שבה כל מספר כרטיס נותן לך כל מעיל. SSRF זה לעבוד על המשרת של הטירה עצמה שיביא לך את מפתח האוצר, כי סומכים עליו בתוך החומות. Defense in depth זה חפיר + חומה + שער + שומר + כספת נעולה: כל אחד יכול להיכשל; שכולם ייכשלו יחד — לא סביר."
  },
  sections: [
    {
      h: { en: "The mistakes that keep coming back: OWASP Top 10", he: "הטעויות שחוזרות: OWASP Top 10" },
      body: {
        en: `<p>OWASP collects data from many real applications and publishes a list of the ten most important classes of risk. This is the 2025 edition. Don't try to memorise it. Read the right column, and notice how ordinary the fixes are:</p>
<table>
<tr><th>#</th><th>Class</th><th>One-line fix</th></tr>
<tr><td>A01</td><td>Broken access control (IDOR, and now SSRF)</td><td>Check ownership of every object on the server; allow-list egress, block metadata IPs, IMDSv2</td></tr>
<tr><td>A02</td><td>Security misconfiguration</td><td>Hardened defaults, IaC scanning, no debug in prod</td></tr>
<tr><td>A03</td><td>Software supply chain failures</td><td>SBOM, Dependabot/Renovate, patch SLAs</td></tr>
<tr><td>A04</td><td>Cryptographic failures</td><td>TLS everywhere, AES-GCM, KMS, argon2 for passwords</td></tr>
<tr><td>A05</td><td>Injection (SQL, command, XSS)</td><td>Parameterize; encode output; never concatenate</td></tr>
<tr><td>A06</td><td>Insecure design</td><td>Threat model before coding</td></tr>
<tr><td>A07</td><td>Authentication failures</td><td>MFA, rate-limit login, OIDC, short sessions</td></tr>
<tr><td>A08</td><td>Software or data integrity failures</td><td>Signed artifacts, no unsafe deserialization</td></tr>
<tr><td>A09</td><td>Security logging &amp; alerting failures</td><td>Audit logs + alerts on auth anomalies</td></tr>
<tr><td>A10</td><td>Mishandling of exceptional conditions</td><td>Fail closed, no internal details in error messages</td></tr>
</table>
<p>The numbers change between editions. In the 2021 list, SSRF was a class of its own (A10), and injection was A03.</p>
<blockquote>💡 Real world: The 2019 Capital One breach (~100M customers) chained a WAF misconfiguration with SSRF to steal IAM credentials from the EC2 metadata service, and then used over-privileged S3 access. Three "small" issues, one huge breach.</blockquote>
<p>Let's look at the ones you meet most in code, starting with injection.</p>
`,
        he: `<p>OWASP אוספת נתונים מהרבה אפליקציות אמיתיות ומפרסמת רשימה של עשרת סוגי הסיכון החשובים ביותר. זו מהדורת 2025. אל תנסה לשנן אותה. קרא את העמודה האחרונה, ושים לב כמה התיקונים רגילים:</p>
<table>
<tr><th>#</th><th>סוג</th><th>תיקון בשורה אחת</th></tr>
<tr><td>A01</td><td>Broken access control (IDOR, ועכשיו גם SSRF)</td><td>בודקים בעלות על כל אובייקט בשרת; allow-list ליציאה, חסימת IPs של metadata, IMDSv2</td></tr>
<tr><td>A02</td><td>Security misconfiguration</td><td>ברירות מחדל מוקשחות, סריקת IaC, בלי debug בפרוד</td></tr>
<tr><td>A03</td><td>כשלים ב-supply chain של תוכנה</td><td>SBOM, Dependabot/Renovate, SLA לטלאים</td></tr>
<tr><td>A04</td><td>כשלים קריפטוגרפיים</td><td>TLS בכל מקום, AES-GCM, KMS, argon2 לסיסמאות</td></tr>
<tr><td>A05</td><td>Injection (SQL, command, XSS)</td><td>פרמטרים; encoding בפלט; אף פעם לא שרשור</td></tr>
<tr><td>A06</td><td>Insecure design</td><td>Threat model לפני שכותבים קוד</td></tr>
<tr><td>A07</td><td>כשלי אימות</td><td>MFA, rate limit על login, OIDC, sessions קצרים</td></tr>
<tr><td>A08</td><td>כשלים בשלמות תוכנה או מידע</td><td>Artifacts חתומים, בלי deserialization לא בטוח</td></tr>
<tr><td>A09</td><td>כשלי לוגים והתראות אבטחה</td><td>Audit logs + התראות על אנומליות באימות</td></tr>
<tr><td>A10</td><td>טיפול לקוי במצבים חריגים</td><td>Fail closed, בלי פרטים פנימיים בהודעות שגיאה</td></tr>
</table>
<p>המספרים משתנים בין מהדורות. ברשימה של 2021 היה SSRF סוג בפני עצמו (A10), ו-injection היה A03.</p>
<blockquote>💡 מהשטח: הפריצה ל-Capital One ב-2019 (~100M לקוחות) שרשרה קונפיגורציה שגויה של WAF עם SSRF כדי לגנוב IAM credentials משירות ה-metadata של EC2, ואז ניצלה הרשאות S3 מופרזות. שלוש בעיות "קטנות", פריצה ענקית אחת.</blockquote>
<p>נסתכל על אלה שפוגשים הכי הרבה בקוד, ונתחיל מ-injection.</p>
`
      }
    },
    {
      h: { en: "When data becomes code: injection and XSS", he: "כשמידע הופך לקוד: injection ו-XSS" },
      body: {
        en: `<p>Injection happens when you glue user input into a string that some other program will execute: SQL, a shell command, HTML. The input stops being data and becomes part of the instructions. In the sample, compare each vulnerable line with its fix, and look for the place where the string is glued:</p>
<pre># SQL injection — VULNERABLE
q = "SELECT * FROM users WHERE email = '" + email + "'"
# email = "' OR '1'='1"  -&gt; returns every user

# FIXED — parameterized, driver sends data separately
cur.execute("SELECT * FROM users WHERE email = %s",
            (email,))

# Command injection — VULNERABLE
os.system("convert " + filename + " out.png")
# filename = "x.png; rm -rf /"
# FIXED
subprocess.run(["convert", filename, "out.png"])</pre>
<p>In both fixes nothing is glued. The SQL text and the value travel separately, so a quote in the email is just a character. <code>subprocess.run</code> with a list starts the program directly, without a shell that would understand <code>;</code>.</p>
<p><strong>XSS</strong> is the same mistake in HTML. User input that's rendered as markup runs JavaScript in the browsers of other users:</p>
<pre>// VULNERABLE
el.innerHTML = comment;   // "&lt;img src=x onerror=steal()&gt;"
// FIXED
el.textContent = comment; // rendered as text</pre>
<p>React, Vue and Angular escape by default, so today XSS comes back through their escape hatches: <code>dangerouslySetInnerHTML</code>, <code>v-html</code>, <code>bypassSecurityTrustHtml</code>. If you really must render HTML, sanitize it with DOMPurify, and add a <strong>Content-Security-Policy</strong> as a safety net.</p>
<p>In injection the input itself is hostile. The next two problems work with input that looks perfectly legal: a number, and a URL.</p>`,
        he: `<p>Injection קורה כשמדביקים קלט של משתמש לתוך מחרוזת שתוכנה אחרת תריץ: SQL, פקודת shell, HTML. הקלט מפסיק להיות מידע והופך לחלק מההוראות. בדוגמה, השווה כל שורה פגיעה לתיקון שלה, וחפש את המקום שבו המחרוזת מודבקת:</p>
<pre># SQL injection — VULNERABLE
q = "SELECT * FROM users WHERE email = '" + email + "'"
# email = "' OR '1'='1"  -&gt; returns every user

# FIXED — parameterized, driver sends data separately
cur.execute("SELECT * FROM users WHERE email = %s",
            (email,))

# Command injection — VULNERABLE
os.system("convert " + filename + " out.png")
# filename = "x.png; rm -rf /"
# FIXED
subprocess.run(["convert", filename, "out.png"])</pre>
<p>בשני התיקונים לא מדביקים כלום. טקסט ה-SQL והערך נוסעים בנפרד, ולכן גרש באימייל הוא סתם תו. <code>subprocess.run</code> עם רשימה מפעיל את התוכנה ישירות, בלי shell שמבין מה זה <code>;</code>.</p>
<p><strong>XSS</strong> הוא אותה טעות ב-HTML. קלט של משתמש שמוצג כ-markup מריץ JavaScript בדפדפנים של משתמשים אחרים:</p>
<pre>// VULNERABLE
el.innerHTML = comment;   // "&lt;img src=x onerror=steal()&gt;"
// FIXED
el.textContent = comment; // rendered as text</pre>
<p>React, Vue ו-Angular עושים escape כברירת מחדל, ולכן היום XSS חוזר דרך פתחי המילוט שלהם: <code>dangerouslySetInnerHTML</code>, <code>v-html</code>, <code>bypassSecurityTrustHtml</code>. אם אתה באמת חייב להציג HTML, עשה לו sanitize עם DOMPurify, והוסף <strong>Content-Security-Policy</strong> כרשת ביטחון.</p>
<p>ב-injection הקלט עצמו עוין. שתי הבעיות הבאות עובדות עם קלט שנראה חוקי לגמרי: מספר, ו-URL.</p>`
      }
    },
    {
      h: { en: "A legal number and a legal URL: IDOR and SSRF", he: "מספר חוקי ו-URL חוקי: IDOR ו-SSRF" },
      body: {
        en: `<p>The first is <strong>IDOR</strong>, insecure direct object reference. The code below checks that the user is logged in and then returns whichever invoice they asked for:</p>
<pre># IDOR — VULNERABLE: any logged-in user reads any invoice
@app.get("/invoices/{id}")
def get_invoice(id, user=Depends(auth)):
    return db.get(Invoice, id)

# FIXED: scope by owner/tenant in the query itself
    inv = db.query(Invoice).filter_by(
        id=id, tenant_id=user.tenant_id).first()
    if not inv: raise HTTPException(404)  # not 403</pre>
<p>The fix doesn't add an <code>if</code> after the query. It puts the tenant into the query itself, so another customer's invoice is simply not found. The answer is 404 and not 403, because a 403 would confirm that the invoice exists and help enumeration.</p>
<p>The second is <strong>SSRF</strong>, server-side request forgery, and it's what happened to our image import. Your server fetches a URL that the attacker controls. The same danger sits in webhooks, PDF renderers and image previews. The attacker points it at an address that only your server can reach:</p>
<pre>POST /import  {"url": "http://169.254.169.254/latest/
                       meta-data/iam/security-credentials/"}</pre>
<p>That address is the cloud's metadata service, which hands temporary IAM credentials to whoever asks from inside the machine. The one asking is your server, so it gets them. Close it in three layers:</p>
<ul>
<li>Enforce <strong>IMDSv2</strong> on AWS (session token required, hop limit 1). This alone blocks the classic metadata theft.</li>
<li>Resolve the hostname and reject private and link-local ranges (10/8, 172.16/12, 192.168/16, 127/8, 169.254/16, ::1, fc00::/7). Then connect to the address you checked, because a second lookup may return another one (DNS rebinding), and repeat the check after every redirect.</li>
<li>Run the fetcher in an isolated network or behind an egress proxy with an allow-list.</li>
</ul>
<p>Those were bugs in code you wrote. A lot of risk arrives in code you didn't.</p>
`,
        he: `<p>הראשונה היא <strong>IDOR</strong> (insecure direct object reference). הקוד הבא בודק שהמשתמש מחובר, ואז מחזיר כל חשבונית שהוא ביקש:</p>
<pre># IDOR — VULNERABLE: any logged-in user reads any invoice
@app.get("/invoices/{id}")
def get_invoice(id, user=Depends(auth)):
    return db.get(Invoice, id)

# FIXED: scope by owner/tenant in the query itself
    inv = db.query(Invoice).filter_by(
        id=id, tenant_id=user.tenant_id).first()
    if not inv: raise HTTPException(404)  # not 403</pre>
<p>התיקון לא מוסיף <code>if</code> אחרי השאילתה. הוא מכניס את ה-tenant לשאילתה עצמה, ולכן חשבונית של לקוח אחר פשוט לא נמצאת. התשובה היא 404 ולא 403, כי 403 היה מאשר שהחשבונית קיימת ועוזר ל-enumeration.</p>
<p>השנייה היא <strong>SSRF</strong> (server-side request forgery), וזה מה שקרה לייבוא התמונות שלנו. השרת שלך מביא URL שהתוקף שולט בו. אותה סכנה קיימת ב-webhooks, ביצירת PDF ובתצוגה מקדימה של תמונות. התוקף מכוון אותו לכתובת שרק השרת שלך יכול להגיע אליה:</p>
<pre>POST /import  {"url": "http://169.254.169.254/latest/
                       meta-data/iam/security-credentials/"}</pre>
<p>הכתובת הזו היא שירות ה-metadata של הענן, שנותן IAM credentials זמניים לכל מי ששואל מתוך המכונה. מי ששואל הוא השרת שלך, ולכן הוא מקבל. סוגרים את זה בשלוש שכבות:</p>
<ul>
<li>אכוף <strong>IMDSv2</strong> ב-AWS (נדרש session token, עם hop limit 1). זה לבד חוסם את גניבת ה-metadata הקלאסית.</li>
<li>פענח את ה-hostname ודחה טווחים פרטיים ו-link-local (10/8, 172.16/12, 192.168/16, 127/8, 169.254/16, ::1, fc00::/7). אחר כך התחבר לכתובת שבדקת, כי פענוח שני יכול להחזיר כתובת אחרת (DNS rebinding), וחזור על הבדיקה אחרי כל redirect.</li>
<li>הרץ את ה-fetcher ברשת מבודדת או מאחורי egress proxy עם allow-list.</li>
</ul>
<p>אלה היו באגים בקוד שלך. הרבה מהסיכון מגיע בקוד של אחרים.</p>
`
      }
    },
    {
      h: { en: "What you didn't write, and what you left lying around", he: "מה שלא אתה כתבת, ומה שהשארת בחוץ" },
      body: {
        en: `<p><strong>Insecure deserialization</strong> turns bytes into live objects, and some formats let those bytes run code on the way: <code>pickle.loads</code>, Java native serialization, <code>yaml.load</code> with an unsafe loader, .NET BinaryFormatter. For input you don't trust use JSON or Protobuf, <code>yaml.safe_load</code>, and never let the input decide which type gets created.</p>
<p><strong>Vulnerable dependencies</strong> are the same risk by delivery. Log4Shell (Dec 2021, CVSS 10) was one JNDI lookup inside a logging library that was used everywhere. You can only fix what you can find, so keep an SBOM (a list of the components in each build), automatic update PRs, and a patch SLA (critical: 48 h).</p>
<p><strong>Secrets</strong> don't belong in git, in images or in env dumps. Use a secret manager (Vault, AWS Secrets Manager) or workload identity, rotate them, and scan commits (gitleaks, GitHub push protection).</p>
<p><strong>Logging</strong> decides whether you find out at all. Record auth events, permission denials and admin actions with user, IP and request id. Never record passwords, tokens or full card numbers.</p>
<p>One more defence costs only configuration. These response headers tell the browser to be strict on your behalf:</p>
<pre># Security headers worth sending
Strict-Transport-Security: max-age=63072000; includeSubDomains
Content-Security-Policy: default-src 'self'; object-src 'none'
X-Content-Type-Options: nosniff
Referrer-Policy: strict-origin-when-cross-origin
Frame-ancestors via CSP (replaces X-Frame-Options)</pre>
<p>These are many separate fixes. What do you do so that forgetting one of them isn't a breach?</p>`,
        he: `<p><strong>Deserialization לא בטוח</strong> הופך בתים לאובייקטים חיים, ובחלק מהפורמטים הבתים יכולים להריץ קוד בדרך: <code>pickle.loads</code>, ה-serialization המובנה של Java, <code>yaml.load</code> עם loader לא בטוח, ו-BinaryFormatter של .NET. לקלט שאתה לא סומך עליו השתמש ב-JSON או ב-Protobuf, ב-<code>yaml.safe_load</code>, ואף פעם אל תיתן לקלט להחליט איזה טיפוס ייווצר.</p>
<p><strong>תלויות פגיעות</strong> הן אותו סיכון במשלוח. Log4Shell (דצמבר 2021, CVSS 10) היה JNDI lookup אחד בתוך ספריית לוגים שהייתה בשימוש בכל מקום. אפשר לתקן רק מה שיודעים איפה הוא נמצא, ולכן החזק SBOM (רשימת הרכיבים בכל build), עדכונים אוטומטיים דרך PRs, ו-SLA לטלאים (קריטי: 48 שעות).</p>
<p><strong>סודות</strong> לא שייכים ל-git, ל-images או ל-dump של env. השתמש ב-secret manager (Vault, AWS Secrets Manager) או ב-workload identity, החלף אותם, וסרוק commits (gitleaks, GitHub push protection).</p>
<p><strong>לוגים</strong> קובעים אם בכלל תגלה. רשום אירועי אימות, דחיות הרשאה ופעולות admin עם user, IP ו-request id. אף פעם אל תרשום סיסמאות, tokens או מספרי כרטיס מלאים.</p>
<p>יש עוד הגנה שעולה רק קונפיגורציה. ה-headers האלה בתשובה אומרים לדפדפן להיות קפדן בשבילך:</p>
<pre># Security headers worth sending
Strict-Transport-Security: max-age=63072000; includeSubDomains
Content-Security-Policy: default-src 'self'; object-src 'none'
X-Content-Type-Options: nosniff
Referrer-Policy: strict-origin-when-cross-origin
Frame-ancestors via CSP (replaces X-Frame-Options)</pre>
<p>אלה הרבה תיקונים נפרדים. מה עושים כדי ששכחה של אחד מהם לא תהיה פריצה?</p>`
      }
    },
    {
      h: { en: "Assume one layer will fail: the habits of a principal", he: "להניח ששכבה אחת תיכשל: ההרגלים של Principal" },
      body: {
        en: `<p>You work on the assumption that every layer fails at some point, and you make sure that no layer is alone. This is <strong>defense in depth</strong>: WAF, input validation, parameterized queries, a DB user with few privileges, egress control and monitoring. In the Capital One case, narrower S3 permissions alone would have shrunk the damage.</p>
<p>Four habits keep the layers in place:</p>
<ul>
<li><strong>Threat model every new design.</strong> Go through STRIDE (Spoofing, Tampering, Repudiation, Info disclosure, DoS, Elevation) for 30 minutes in the design review. It catches what pen-tests would find months later.</li>
<li><strong>Least privilege.</strong> Each service has its own identity with only the actions it needs. DB users can't DROP, and CI can deploy only its own app.</li>
<li><strong>Shift left, verify right.</strong> SAST and secret scanning in PRs, DAST against staging, bug bounty and pen-tests in prod.</li>
<li><strong>Fail closed.</strong> If the authorization service is down, deny.</li>
</ul>
<p>Now back to the import. Thirty minutes with STRIDE would have asked "what if the URL points inside?". The answer is an isolated worker behind an egress proxy, blocked private ranges, IMDSv2, and a machine role that can do very little even if it's stolen. That's what to remember: fix the bug, then ask what would have limited it.</p>
<p>For each class in the current edition in more detail, read <a href="#/lesson/pr-owasp-2025">OWASP Top 10:2025</a>. For the dependency side, continue with <a href="#/lesson/staff-supply-chain">supply chain security</a>.</p>`,
        he: `<p>עובדים בהנחה שכל שכבה תיכשל מתישהו, ומוודאים שאף שכבה לא נמצאת לבד. זה <strong>defense in depth</strong>, כלומר שכבות כמו WAF, ולידציה לקלט, שאילתות עם פרמטרים, משתמש DB עם מעט הרשאות, בקרת יציאה וניטור. במקרה של Capital One, הרשאות S3 מצומצמות יותר היו מספיקות כדי להקטין את הנזק.</p>
<p>ארבעה הרגלים שומרים על השכבות במקומן:</p>
<ul>
<li><strong>Threat model לכל design חדש.</strong> עבור על STRIDE (Spoofing, Tampering, Repudiation, Info disclosure, DoS, Elevation) במשך 30 דקות ב-design review. זה תופס את מה ש-pen-tests היו מוצאים חודשים אחר כך.</li>
<li><strong>Least privilege.</strong> לכל שירות יש זהות משלו עם הפעולות שהוא צריך בלבד. משתמשי DB לא יכולים לעשות DROP, ו-CI יכול לעשות deploy רק לאפליקציה שלו.</li>
<li><strong>Shift left, verify right.</strong> מריצים SAST וסריקת סודות ב-PRs, בדיקות DAST מול staging, ו-bug bounty ו-pen-tests בפרוד.</li>
<li><strong>Fail closed.</strong> אם שירות ההרשאות למטה, דוחים.</li>
</ul>
<p>נחזור לייבוא. שלושים דקות עם STRIDE היו מעלות את השאלה "מה אם ה-URL מצביע פנימה?". התשובה היא worker מבודד מאחורי egress proxy, חסימה של טווחים פרטיים, IMDSv2, ו-role של המכונה שיכול לעשות מעט מאוד גם אם נגנב. זה מה שכדאי לזכור: תקן את הבאג, ואז שאל מה היה מגביל אותו.</p>
<p>לפירוט של כל סוג במהדורה הנוכחית, קרא את <a href="#/lesson/pr-owasp-2025">OWASP Top 10:2025</a>. לצד של התלויות, המשך לשיעור על <a href="#/lesson/staff-supply-chain">אבטחת supply chain</a>.</p>`
      }
    }
  ],
  diagram: `attacker
   | WAF / rate limit        (layer 1)
   v
 API: authN -> authZ per object   (layer 2)
   | validated, parameterized       (layer 3)
   v
 DB user: least privilege          (layer 4)
 egress proxy: allow-list, no 169.254.169.254 (layer 5)
 audit logs + alerts               (layer 6)`,
  handsOn: [
    { cmd: "curl -sI https://github.com | grep -iE 'strict-transport|content-security|x-content-type'", what: { en: "Inspect the security headers a mature site sends.", he: "בודקים את ה-security headers שאתר בוגר שולח." } },
    { cmd: "npm audit --omit=dev || pip-audit", what: { en: "List known-vulnerable dependencies in a Node or Python project.", he: "מציגים תלויות עם פגיעויות ידועות בפרויקט Node או Python." } },
    { cmd: "gitleaks git . --no-banner", what: { en: "Scan a repo's history for committed secrets.", he: "סורקים את ההיסטוריה של repo לסודות שנכנסו ל-commits." } },
    { cmd: "aws ec2 modify-instance-metadata-options --instance-id i-0abc --http-tokens required --http-put-response-hop-limit 1", what: { en: "Enforce IMDSv2 on an EC2 instance to blunt SSRF credential theft.", he: "אוכפים IMDSv2 על instance ב-EC2 כדי לנטרל גניבת credentials דרך SSRF." } }
  ],
  mnemonic: {
    en: "\"Never mix code and data, check every object, block the metadata, patch the deps, log the denials.\"",
    he: "\"לא מערבבים קוד ומידע, בודקים כל אובייקט, חוסמים metadata, מעדכנים תלויות, רושמים דחיות.\""
  },
  pitfalls: [
    { en: "Trusting the frontend to hide buttons — the API must enforce authorization itself.", he: "לסמוך על ה-frontend שיסתיר כפתורים — ה-API חייב לאכוף הרשאה בעצמו." },
    { en: "Blocklisting 'bad' URLs for SSRF — attackers use decimal IPs, IPv6, redirects and DNS rebinding. Allow-list instead.", he: "Blocklist ל-URLs 'רעים' נגד SSRF — תוקפים משתמשים ב-IP עשרוני, IPv6, redirects ו-DNS rebinding. עושים allow-list." },
    { en: "Logging full request bodies — passwords and tokens end up in your log vendor.", he: "רישום גוף בקשה מלא — סיסמאות ו-tokens נוחתים אצל ספק הלוגים." }
  ],
  interview: [
    {
      q: { en: "You're adding 'import image from URL'. What security controls do you design in?", he: "מוסיפים 'ייבוא תמונה מ-URL'. אילו בקרות אבטחה תתכנן?" },
      a: { en: "SSRF controls: fetch from an isolated worker through an egress proxy; only http/https; resolve DNS and block private/link-local/metadata ranges, re-validate after each redirect, cap redirects, size and time; IMDSv2 on hosts; validate the content type by magic bytes; process images in a sandbox (ImageMagick has a CVE history); store in object storage with a random key; log and rate-limit per user.", he: "בקרות SSRF: מביאים מ-worker מבודד דרך egress proxy; רק http/https; מפענחים DNS וחוסמים טווחים פרטיים/link-local/metadata, בודקים שוב אחרי כל redirect, מגבילים redirects, גודל וזמן; IMDSv2 על ה-hosts; מוודאים סוג קובץ לפי magic bytes; מעבדים תמונות ב-sandbox (ל-ImageMagick היסטוריה של CVEs); שומרים ב-object storage עם מפתח אקראי; לוג ו-rate limit לכל משתמש." }
    },
    {
      q: { en: "What is IDOR and how do you prevent it systematically?", he: "מה זה IDOR ואיך מונעים אותו באופן שיטתי?" },
      a: { en: "Insecure Direct Object Reference: the API trusts an id from the request without checking the caller may access it. Prevent by scoping every query by owner/tenant (repository layer that requires a principal), central policy checks, RLS in the DB, non-guessable ids as a bonus, and automated tests that call each endpoint with another user's ids.", he: "Insecure Direct Object Reference: ה-API סומך על id מהבקשה בלי לבדוק שהקורא רשאי לגשת. מונעים ע\"י הגבלת כל query לבעלים/tenant (שכבת repository שמחייבת principal), בדיקות policy מרכזיות, RLS ב-DB, מזהים לא ניתנים לניחוש כבונוס, ובדיקות אוטומטיות שקוראות לכל endpoint עם מזהים של משתמש אחר." }
    }
  ],
  quiz: [
    {
      q: { en: "Correct fix for SQL injection?", he: "התיקון הנכון ל-SQL injection?" },
      options: [
        { en: "Escape quotes manually", he: "לעשות escape לגרשיים ידנית" },
        { en: "Parameterized queries / prepared statements", he: "Queries עם פרמטרים / prepared statements" },
        { en: "A WAF only", he: "רק WAF" },
        { en: "Hide error messages", he: "להסתיר הודעות שגיאה" }
      ],
      answer: 1,
      explain: { en: "Parameters keep data out of the SQL grammar entirely; the others are partial at best.", he: "פרמטרים מוציאים את המידע לגמרי מהדקדוק של SQL; השאר חלקיים במקרה הטוב." }
    },
    {
      q: { en: "Which IP is the classic SSRF target in the cloud?", he: "איזה IP הוא המטרה הקלאסית של SSRF בענן?" },
      options: [
        { en: "8.8.8.8", he: "8.8.8.8" },
        { en: "169.254.169.254", he: "169.254.169.254" },
        { en: "10.0.0.1", he: "10.0.0.1" },
        { en: "255.255.255.255", he: "255.255.255.255" }
      ],
      answer: 1,
      explain: { en: "The instance metadata service hands out temporary IAM credentials.", he: "שירות ה-metadata של ה-instance מחלק IAM credentials זמניים." }
    },
    {
      q: { en: "React escapes output by default. Where does XSS still sneak in?", he: "React עושה escape לפלט כברירת מחדל. איפה XSS עדיין מתגנב?" },
      options: [
        { en: "useState", he: "useState" },
        { en: "dangerouslySetInnerHTML", he: "dangerouslySetInnerHTML" },
        { en: "className", he: "className" },
        { en: "useEffect", he: "useEffect" }
      ],
      answer: 1,
      explain: { en: "It renders raw HTML; sanitize with DOMPurify and enforce CSP.", he: "הוא מציג HTML גולמי; עושים sanitize עם DOMPurify ואוכפים CSP." }
    },
    {
      q: { en: "Why return 404 instead of 403 for another user's object?", he: "למה להחזיר 404 ולא 403 לאובייקט של משתמש אחר?" },
      options: [
        { en: "404 is faster", he: "404 מהיר יותר" },
        { en: "It doesn't confirm the object exists", he: "הוא לא מאשר שהאובייקט קיים" },
        { en: "Browsers cache 403", he: "דפדפנים שומרים 403 ב-cache" },
        { en: "HTTP spec requires it", he: "ה-spec של HTTP מחייב" }
      ],
      answer: 1,
      explain: { en: "403 leaks existence and aids enumeration.", he: "403 חושף קיום ועוזר ל-enumeration." }
    }
  ],
  related: ["pr-auth", "staff-supply-chain", "staff-zero-trust-secrets", "cloud-iam-security", "pr-validate-yourself"]
});

/* ------------------------------------------------------------------ */
INFRA.lessons.push({
  id: "pr-race-deadlock",
  track: "principal",
  order: 75,
  icon: "🔒",
  level: 3,
  minutes: 16,
  title: { en: "Race Conditions & Deadlocks: in Code and in the Database", he: "Race Conditions ו-Deadlocks: בקוד וב-Database" },
  tldr: {
    en: "A race is two actors doing read-then-write on shared state; fix it with atomic operations, locks, or optimistic versions. A deadlock is two actors each holding what the other needs; fix it with consistent lock ordering, short transactions and retries.",
    he: "Race זה שני גורמים שעושים קריאה-ואז-כתיבה על state משותף; מתקנים עם פעולות אטומיות, נעילות או גרסאות אופטימיות. Deadlock זה שני גורמים שכל אחד מחזיק במה שהשני צריך; מתקנים עם סדר נעילה עקבי, טרנזקציות קצרות ו-retries."
  },
  intro: {
    en: `<p>Two people book seat 14C on the same flight, and both get a confirmation email. You add a lock. The double bookings stop, and a few days later the log shows a new line, a few times an hour: <code>deadlock detected</code>.</p>
<p>These two bugs are a pair. A race happens when two actors don't wait for each other and should. A deadlock happens when they wait for each other forever. Both pass every test on your laptop, because they need two things to happen at the same moment. By the end you'll be able to spot both in code and in SQL, choose the right fix, and prevent the first without causing the second.</p>`,
    he: `<p>שני אנשים מזמינים את מושב 14C באותה טיסה, ושניהם מקבלים מייל אישור. אתה מוסיף נעילה. ההזמנות הכפולות נפסקות, וכמה ימים אחר כך מופיעה בלוג שורה חדשה, כמה פעמים בשעה: <code>deadlock detected</code>.</p>
<p>שני הבאגים האלה הם זוג. Race קורה כששני גורמים לא מחכים זה לזה, וצריכים לחכות. Deadlock קורה כשהם מחכים זה לזה לנצח. שניהם עוברים כל בדיקה על הלפטופ שלך, כי הם צריכים שני דברים שקורים באותו רגע. בסוף השיעור תדע לזהות את שניהם בקוד וב-SQL, לבחור את התיקון הנכון, ולמנוע את הראשון בלי לגרום לשני.</p>`
  },
  analogy: {
    en: "A race condition: two people share one bank card; both check the ATM balance (₪100) at the same moment in different branches, both withdraw ₪100, and the bank lost ₪100 because each acted on a stale reading. A deadlock: two cars meet on a one-lane bridge from opposite sides — each waits for the other to back up, forever. The fix for the bridge is a rule ('northbound always yields') — that's lock ordering.",
    he: "Race condition: שני אנשים חולקים כרטיס בנק אחד; שניהם בודקים יתרה בכספומט (₪100) באותו רגע בסניפים שונים, שניהם מושכים ₪100, והבנק הפסיד ₪100 כי כל אחד פעל לפי קריאה ישנה. Deadlock: שתי מכוניות נפגשות על גשר חד-נתיבי משני הצדדים — כל אחת מחכה שהשנייה תיסוג, לנצח. התיקון לגשר הוא חוק ('מי שנוסע צפונה תמיד מפנה') — זה lock ordering."
  },
  sections: [
    {
      h: { en: "Two threads, one seat: check-then-act", he: "שני threads ומושב אחד: check-then-act" },
      body: {
        en: `<p>Start with the smallest race there is. <code>count += 1</code> looks like one step, but it's three: read, add, write. Another thread can enter between them. Read the comment about the result before the fix:</p>
<pre># Python threads — counter race
count = 0
def work():
    global count
    for _ in range(100_000):
        count += 1      # read, add, write: 3 steps
# 4 threads -&gt; expected 400000, got 287413

# FIX: lock (or an atomic / per-thread sum)
lock = threading.Lock()
def work():
    global count
    for _ in range(100_000):
        with lock:
            count += 1</pre>
<p>Two threads read the same value, both add 1, and both write the same result, so one addition is lost. The exact number changes from run to run. On some Python versions this loop even prints 400000 every time, because the interpreter happens not to switch threads inside the line. That's an implementation detail and not a guarantee.</p>
<p>The double booking has the same shape. Here the read is a check, and the write is the booking:</p>
<pre>// Go — double booking (check-then-act)
if !seatTaken[s] {        // T1 and T2 both see false
    seatTaken[s] = true   // both "book" seat 14C
    book(user, s)
}
// FIX: mu.Lock(); defer mu.Unlock() around both,
// or an atomic CompareAndSwap on the seat state.
// Detect: go test -race ./...</pre>
<p>A race needs three ingredients: <strong>shared mutable state, concurrency, and a read-modify-write that isn't atomic</strong>. Remove one and the race is gone. Make the state immutable, or let one goroutine or actor own it and send it messages. Or serialize the access with a lock. Or use an atomic primitive (CAS, <code>AtomicInteger</code>, <code>Interlocked</code>).</p>
<p>Most people reach for the lock. With one lock that's fine. What about two?</p>`,
        he: `<p>נתחיל מה-race הכי קטן שיש. <code>count += 1</code> נראה כמו צעד אחד, אבל הוא שלושה: קריאה, חיבור, כתיבה. thread אחר יכול להיכנס באמצע. לפני התיקון, קרא את ההערה על התוצאה:</p>
<pre># Python threads — counter race
count = 0
def work():
    global count
    for _ in range(100_000):
        count += 1      # read, add, write: 3 steps
# 4 threads -&gt; expected 400000, got 287413

# FIX: lock (or an atomic / per-thread sum)
lock = threading.Lock()
def work():
    global count
    for _ in range(100_000):
        with lock:
            count += 1</pre>
<p>שני threads קוראים את אותו ערך, שניהם מוסיפים 1, ושניהם כותבים את אותה תוצאה, ולכן חיבור אחד הולך לאיבוד. המספר המדויק משתנה מריצה לריצה. בחלק מגרסאות Python הלולאה הזו אפילו מדפיסה 400000 בכל פעם, כי במקרה ה-interpreter לא מחליף thread באמצע השורה. זה פרט מימוש ולא הבטחה.</p>
<p>להזמנה הכפולה יש אותה צורה. כאן הקריאה היא בדיקה, והכתיבה היא ההזמנה:</p>
<pre>// Go — double booking (check-then-act)
if !seatTaken[s] {        // T1 and T2 both see false
    seatTaken[s] = true   // both "book" seat 14C
    book(user, s)
}
// FIX: mu.Lock(); defer mu.Unlock() around both,
// or an atomic CompareAndSwap on the seat state.
// Detect: go test -race ./...</pre>
<p>race צריך שלושה מרכיבים: <strong>state משותף שאפשר לשנות, מקביליות, ו-read-modify-write שאינו אטומי</strong>. הורד אחד מהם וה-race נעלם. אפשר להפוך את ה-state ל-immutable, או לתת ל-goroutine או actor אחד להחזיק בו ולשלוח לו הודעות. אפשר לסדר את הגישה בתור עם נעילה. ואפשר להשתמש ב-primitive אטומי (CAS, <code>AtomicInteger</code>, <code>Interlocked</code>).</p>
<p>רוב האנשים בוחרים בנעילה. עם נעילה אחת זה בסדר. ומה עם שתיים?</p>`
      }
    },
    {
      h: { en: "Two locks, two threads, no way out", he: "שתי נעילות, שני threads ואין יציאה" },
      body: {
        en: `<p>A bank transfer locks both accounts. Now run <code>transfer(a, b)</code> and <code>transfer(b, a)</code> together, and follow the comments on the two <code>synchronized</code> lines:</p>
<pre>// Java — transfer(a, b) and transfer(b, a) concurrently
void transfer(Account from, Account to, long amt) {
  synchronized (from) {        // T1 locks A, T2 locks B
    synchronized (to) {        // T1 waits B, T2 waits A
      from.debit(amt); to.credit(amt);
    }
  }
}

// FIX: global lock order (e.g. by account id)
Account first  = from.id &lt; to.id ? from : to;
Account second = from.id &lt; to.id ? to : from;
synchronized (first) { synchronized (second) { ... } }</pre>
<p>Each thread holds one lock and waits for the other one, forever. The fix changes only the order: both threads now lock the account with the smaller id first, so the second thread waits at the first lock while it holds nothing.</p>
<p>In general a deadlock needs four things together, the <strong>Coffman conditions</strong>: mutual exclusion, hold-and-wait, no preemption and circular wait. Break any one. Ordered locking breaks the circle. <code>tryLock(timeout)</code> with a back-off gives up instead of waiting forever, which breaks no preemption. Taking all the locks at once breaks hold-and-wait.</p>
<blockquote>💡 Real world: <code>jstack &lt;pid&gt;</code> prints "Found one Java-level deadlock" with both threads and the monitors they hold. Go's runtime crashes with "all goroutines are asleep - deadlock!", but only when every goroutine is blocked.</blockquote>
<p>All of this happened inside one process. In most services the shared state is in the database, and the same two bugs live there too.</p>`,
        he: `<p>העברה בנקאית נועלת את שני החשבונות. עכשיו הרץ יחד <code>transfer(a, b)</code> ו-<code>transfer(b, a)</code>, ועקוב אחרי ההערות בשתי שורות ה-<code>synchronized</code>:</p>
<pre>// Java — transfer(a, b) and transfer(b, a) concurrently
void transfer(Account from, Account to, long amt) {
  synchronized (from) {        // T1 locks A, T2 locks B
    synchronized (to) {        // T1 waits B, T2 waits A
      from.debit(amt); to.credit(amt);
    }
  }
}

// FIX: global lock order (e.g. by account id)
Account first  = from.id &lt; to.id ? from : to;
Account second = from.id &lt; to.id ? to : from;
synchronized (first) { synchronized (second) { ... } }</pre>
<p>כל thread מחזיק נעילה אחת ומחכה לשנייה, לנצח. התיקון משנה רק את הסדר: עכשיו שני ה-threads נועלים קודם את החשבון עם ה-id הקטן, ולכן השני מחכה כבר בנעילה הראשונה כשהוא לא מחזיק כלום.</p>
<p>באופן כללי deadlock צריך ארבעה דברים יחד, <strong>תנאי Coffman</strong>, והם mutual exclusion, hold-and-wait, no preemption וגם circular wait. שבור אחד מהם. נעילה בסדר קבוע שוברת את המעגל. <code>tryLock(timeout)</code> עם נסיגה מוותר במקום לחכות לנצח, וזה שובר את no preemption. לקיחה של כל הנעילות בבת אחת שוברת את hold-and-wait.</p>
<blockquote>💡 מהשטח: <code>jstack &lt;pid&gt;</code> מדפיס "Found one Java-level deadlock" עם שני ה-threads וה-monitors שהם מחזיקים. ה-runtime של Go קורס עם "all goroutines are asleep - deadlock!", אבל רק כשכל ה-goroutines חסומים.</blockquote>
<p>כל זה קרה בתוך process אחד. ברוב השירותים ה-state המשותף נמצא ב-DB, ושני הבאגים האלה חיים גם שם.</p>`
      }
    },
    {
      h: { en: "The same race in SQL: the lost update and four fixes", he: "אותו race ב-SQL, בשם lost update, וארבעה תיקונים" },
      body: {
        en: `<p>Two requests withdraw 80 from an account that holds 100. Each statement here is correct by itself. Watch what T2 still believes when it writes:</p>
<pre>-- balance = 100. Two requests withdraw 80 at once.
T1: SELECT balance FROM acc WHERE id=1;  -- 100
T2: SELECT balance FROM acc WHERE id=1;  -- 100
T1: UPDATE acc SET balance=20 WHERE id=1; -- 100-80
T2: UPDATE acc SET balance=20 WHERE id=1; -- 100-80
-- both succeed: 160 paid out, balance 20. LOST UPDATE</pre>
<p>T2 wrote a value it calculated from an old read. This is a <strong>lost update</strong>, and wrapping it in a transaction doesn't help at the default isolation level of Postgres. There are four ways to fix it. For each one, ask who has to wait and who has to try again:</p>
<pre>-- Fix 1: atomic update + guard (best when possible)
UPDATE acc SET balance = balance - 80
 WHERE id = 1 AND balance &gt;= 80;   -- 0 rows = refuse

-- Fix 2: pessimistic lock
BEGIN;
SELECT balance FROM acc WHERE id=1 FOR UPDATE;
-- T2 blocks here until T1 commits
UPDATE acc SET balance = 20 WHERE id=1;
COMMIT;

-- Fix 3: optimistic locking (version column)
UPDATE acc SET balance=20, version=version+1
 WHERE id=1 AND version=7;  -- 0 rows -&gt; reload, retry

-- Fix 4: SERIALIZABLE isolation + retry on
-- ERROR: could not serialize access (SQLSTATE 40001)</pre>
<p>The first fix is the best when the logic fits in it, because there's no gap between the read and the write. In the second, T2 waits. In the third and the fourth nobody takes a lock in advance, but the loser finds out and must retry, so without retry code they only turn a wrong balance into an error.</p>
<table>
<tr><th>Fix</th><th>Use when</th></tr>
<tr><td>Atomic UPDATE</td><td>Logic fits in one statement</td></tr>
<tr><td>FOR UPDATE</td><td>High contention, short transactions</td></tr>
<tr><td>Optimistic version</td><td>Low contention, long user edits (forms, ETag/If-Match)</td></tr>
<tr><td>SERIALIZABLE</td><td>Complex invariants across rows; you have retry logic</td></tr>
</table>
<p>Fix 2 takes a lock. You already know what happens when two transactions take two locks.</p>`,
        he: `<p>שתי בקשות מושכות 80 מחשבון שיש בו 100. כל פקודה כאן נכונה בפני עצמה. שים לב במה T2 עדיין מאמין ברגע שהוא כותב:</p>
<pre>-- balance = 100. Two requests withdraw 80 at once.
T1: SELECT balance FROM acc WHERE id=1;  -- 100
T2: SELECT balance FROM acc WHERE id=1;  -- 100
T1: UPDATE acc SET balance=20 WHERE id=1; -- 100-80
T2: UPDATE acc SET balance=20 WHERE id=1; -- 100-80
-- both succeed: 160 paid out, balance 20. LOST UPDATE</pre>
<p>T2 כתב ערך שהוא חישב מקריאה ישנה. זה <strong>lost update</strong>, ולעטוף את זה בטרנזקציה לא עוזר ברמת הבידוד שהיא ברירת המחדל של Postgres. יש ארבע דרכים לתקן. בכל אחת, שאל מי צריך לחכות ומי צריך לנסות שוב:</p>
<pre>-- Fix 1: atomic update + guard (best when possible)
UPDATE acc SET balance = balance - 80
 WHERE id = 1 AND balance &gt;= 80;   -- 0 rows = refuse

-- Fix 2: pessimistic lock
BEGIN;
SELECT balance FROM acc WHERE id=1 FOR UPDATE;
-- T2 blocks here until T1 commits
UPDATE acc SET balance = 20 WHERE id=1;
COMMIT;

-- Fix 3: optimistic locking (version column)
UPDATE acc SET balance=20, version=version+1
 WHERE id=1 AND version=7;  -- 0 rows -&gt; reload, retry

-- Fix 4: SERIALIZABLE isolation + retry on
-- ERROR: could not serialize access (SQLSTATE 40001)</pre>
<p>התיקון הראשון הוא הטוב ביותר כשהלוגיקה נכנסת בו, כי אין רווח בין הקריאה לכתיבה. בשני, T2 מחכה. בשלישי וברביעי אף אחד לא נועל מראש, אבל המפסיד מגלה את זה וחייב לנסות שוב, ולכן בלי קוד של retry הם רק הופכים יתרה שגויה לשגיאה.</p>
<table>
<tr><th>תיקון</th><th>מתי</th></tr>
<tr><td>UPDATE אטומי</td><td>הלוגיקה נכנסת ב-statement אחד</td></tr>
<tr><td>FOR UPDATE</td><td>תחרות גבוהה, טרנזקציות קצרות</td></tr>
<tr><td>Version אופטימי</td><td>תחרות נמוכה, עריכות ארוכות של משתמש (טפסים, ETag/If-Match)</td></tr>
<tr><td>SERIALIZABLE</td><td>Invariants מורכבים על כמה שורות; יש לוגיקת retry</td></tr>
</table>
<p>תיקון 2 לוקח נעילה. אתה כבר יודע מה קורה כששתי טרנזקציות לוקחות שתי נעילות.</p>`
      }
    },
    {
      h: { en: "The new line in the log: database deadlocks and write skew", he: "השורה החדשה בלוג: deadlocks ב-DB ו-write skew" },
      body: {
        en: `<p>An <code>UPDATE</code> locks its row until the transaction ends. So two transfers in opposite directions are the Java example again, with one difference that you'll see at the end:</p>
<pre>T1: BEGIN; UPDATE acc SET b=b-10 WHERE id=1; -- locks row 1
T2: BEGIN; UPDATE acc SET b=b-10 WHERE id=2; -- locks row 2
T1: UPDATE acc SET b=b+10 WHERE id=2;  -- waits for T2
T2: UPDATE acc SET b=b+10 WHERE id=1;  -- waits for T1
-- after deadlock_timeout (1 s) Postgres picks a victim:
ERROR:  deadlock detected
DETAIL: Process 4211 waits for ShareLock on transaction
        9182; blocked by process 4207.
        Process 4207 waits for ShareLock on transaction
        9183; blocked by process 4211.
HINT:  See server log for query details.</pre>
<p>Unlike Java, Postgres notices the circle and cancels one of the two, so the other can finish. That was the line in our log.</p>
<p>The <strong>fix</strong> has three parts. Touch rows in a consistent order, by sorting on <code>id</code> before a batch of updates or with <code>SELECT ... WHERE id IN (1,2) ORDER BY id FOR UPDATE</code>. Keep transactions short, with no HTTP calls inside. And <strong>retry the victim</strong> (SQLSTATE 40P01) with backoff, because now and then one will still happen.</p>
<p>There's also a race that no row lock sees, called <strong>write skew</strong>. The rule is "at least one doctor on call". Alice and Bob each read "2 on call", and each one removes only themselves. They changed different rows, so nothing conflicts under snapshot isolation, both commit, and there are zero doctors. Fix it with <code>SERIALIZABLE</code>, with <code>SELECT ... FOR UPDATE</code> on all the on-call rows, or by turning the rule into one counter row that both must update.</p>
<blockquote>⚠️ Production tip: Set <code>log_lock_waits = on</code> (the default since PostgreSQL 19), and <code>lock_timeout</code> and <code>statement_timeout</code> per app role. A migration that needs an ACCESS EXCLUSIVE lock and waits behind a long query blocks every other query on that table, so use <code>SET lock_timeout = '3s'</code> in migrations.</blockquote>
<p>The database can referee because everybody goes through it. What if the shared thing isn't a row?</p>`,
        he: `<p><code>UPDATE</code> נועל את השורה עד סוף הטרנזקציה. לכן שתי העברות בכיוונים הפוכים הן שוב הדוגמה מ-Java, עם הבדל אחד שתראה בסוף:</p>
<pre>T1: BEGIN; UPDATE acc SET b=b-10 WHERE id=1; -- locks row 1
T2: BEGIN; UPDATE acc SET b=b-10 WHERE id=2; -- locks row 2
T1: UPDATE acc SET b=b+10 WHERE id=2;  -- waits for T2
T2: UPDATE acc SET b=b+10 WHERE id=1;  -- waits for T1
-- after deadlock_timeout (1 s) Postgres picks a victim:
ERROR:  deadlock detected
DETAIL: Process 4211 waits for ShareLock on transaction
        9182; blocked by process 4207.
        Process 4207 waits for ShareLock on transaction
        9183; blocked by process 4211.
HINT:  See server log for query details.</pre>
<p>בניגוד ל-Java, כאן Postgres מזהה את המעגל ומבטל אחת מהשתיים, כדי שהשנייה תוכל לסיים. זו הייתה השורה בלוג שלנו.</p>
<p>ל<strong>תיקון</strong> יש שלושה חלקים. גע בשורות בסדר עקבי, על ידי מיון לפי <code>id</code> לפני סדרה של עדכונים או עם <code>SELECT ... WHERE id IN (1,2) ORDER BY id FOR UPDATE</code>. שמור על טרנזקציות קצרות, בלי קריאות HTTP בפנים. ו<strong>עשה retry לקורבן</strong> (SQLSTATE 40P01) עם backoff, כי מדי פעם זה עדיין יקרה.</p>
<p>יש גם race ששום נעילת שורה לא רואה, והוא נקרא <strong>write skew</strong>. הכלל הוא "לפחות רופא אחד בתורנות". אליס ובוב קוראים כל אחד "2 בתורנות", וכל אחד מוריד רק את עצמו. הם שינו שורות שונות, ולכן אין שום התנגשות תחת snapshot isolation, שניהם עושים commit, ונשארים אפס רופאים. מתקנים עם <code>SERIALIZABLE</code>, עם <code>SELECT ... FOR UPDATE</code> על כל שורות התורנות, או על ידי הפיכת הכלל לשורת מונה אחת ששניהם חייבים לעדכן.</p>
<blockquote>⚠️ טיפ לפרודקשן: הגדר <code>log_lock_waits = on</code> (ברירת המחדל מ-PostgreSQL 19), וגם <code>lock_timeout</code> ו-<code>statement_timeout</code> לכל role של אפליקציה. מיגרציה שצריכה ACCESS EXCLUSIVE lock ומחכה מאחורי query ארוך חוסמת כל query אחר על הטבלה, אז השתמש ב-<code>SET lock_timeout = '3s'</code> במיגרציות.</blockquote>
<p>ה-DB יכול להיות השופט כי כולם עוברים דרכו. ומה אם הדבר המשותף הוא לא שורה?</p>`
      }
    },
    {
      h: { en: "Ten pods, one seat: locks across machines", he: "עשרה pods ומושב אחד: נעילות בין מכונות" },
      body: {
        en: `<p>With 10 pods, a mutex inside the process protects nothing, because each pod has its own. These are the options, best first:</p>
<ul>
<li><strong>Let the DB enforce it.</strong> With a unique index (<code>UNIQUE (flight_id, seat)</code>) the second insert fails with 23505. The conditional UPDATE from before works too, and so does <code>INSERT ... ON CONFLICT DO NOTHING</code>.</li>
<li><strong>Advisory locks.</strong> <code>SELECT pg_try_advisory_xact_lock(hashtext('report:2026-11'))</code> lets one runner work per key, even when there's no row to lock.</li>
<li><strong>A distributed lock</strong>, such as Redis <code>SET key val NX PX 30000</code> or an etcd lease. A paused process (GC, VM stall) can wake up after its lease expired and still believe it holds the lock. Protect the resource with a <strong>fencing token</strong>, a number that only grows, so that the storage can reject the older holder.</li>
<li><strong>A single writer.</strong> Partition by key, for example a Kafka topic keyed by account, so that only one consumer touches each entity.</li>
</ul>
<p>Files have the same bug under another name, <strong>TOCTOU</strong> (time-of-check to time-of-use). In <code>if os.path.exists(p): open(p)</code> the file can change between the two calls, which is how symlink attacks in /tmp work. Use one atomic operation: <code>open(p, O_CREAT|O_EXCL)</code>, or write to a temp file and <code>rename()</code> it (atomic on POSIX).</p>
<p>When something is stuck right now in Postgres, this query shows who waits (<code>pid</code>) and who holds them up (<code>blocked_by</code>):</p>
<pre>-- see who blocks whom right now (Postgres)
SELECT pid, pg_blocking_pids(pid) AS blocked_by,
       wait_event_type, left(query, 60)
FROM pg_stat_activity
WHERE cardinality(pg_blocking_pids(pid)) &gt; 0;</pre>
<p>Back to seat 14C. It needs no application lock at all, only a unique index on the flight and the seat, and the second person gets a polite "already taken". Without the extra lock, the deadlocks go too. The rule to remember: close the gap between the check and the write, and when you must take two locks, always take them in the same order.</p>
<p>To understand the isolation levels behind these fixes, read about <a href="#/lesson/db-transactions">transactions</a>. For retries that don't book twice, continue with <a href="#/lesson/pr-idempotency">idempotency</a>.</p>`,
        he: `<p>כשיש 10 pods, נעילת mutex בתוך ה-process לא מגינה על כלום, כי לכל pod יש אחת משלו. אלה האפשרויות, מהטובה ביותר:</p>
<ul>
<li><strong>לתת ל-DB לאכוף.</strong> עם unique index (<code>UNIQUE (flight_id, seat)</code>) ה-insert השני נכשל עם 23505. גם ה-UPDATE המותנה מקודם עובד, וגם <code>INSERT ... ON CONFLICT DO NOTHING</code>.</li>
<li><strong>Advisory locks.</strong> הפקודה <code>SELECT pg_try_advisory_xact_lock(hashtext('report:2026-11'))</code> נותנת למריץ אחד לעבוד על כל מפתח, גם כשאין שורה לנעול.</li>
<li><strong>נעילה מבוזרת</strong>, כמו <code>SET key val NX PX 30000</code> ב-Redis או lease ב-etcd. אבל process שנעצר (GC, או VM תקוע) יכול להתעורר אחרי שה-lease שלו פג ועדיין להאמין שהנעילה אצלו. הגן על המשאב עם <strong>fencing token</strong>, מספר שרק עולה, כדי שהאחסון יוכל לדחות את המחזיק הישן.</li>
<li><strong>כותב יחיד.</strong> חלק לפי מפתח, למשל topic ב-Kafka שהמפתח שלו הוא החשבון, כך שרק consumer אחד נוגע בכל ישות.</li>
</ul>
<p>לקבצים יש אותו באג בשם אחר, <strong>TOCTOU</strong> (time-of-check to time-of-use). בקוד <code>if os.path.exists(p): open(p)</code> הקובץ יכול להשתנות בין שתי הקריאות, וככה עובדות התקפות symlink בתיקייה <code>/tmp</code>. השתמש בפעולה אטומית אחת: <code>open(p, O_CREAT|O_EXCL)</code>, או כתיבה לקובץ זמני ואז <code>rename()</code> (אטומי ב-POSIX).</p>
<p>כשמשהו תקוע ברגע זה ב-Postgres, השאילתה הזו מראה מי מחכה (<code>pid</code>) ומי מעכב אותו (<code>blocked_by</code>):</p>
<pre>-- see who blocks whom right now (Postgres)
SELECT pid, pg_blocking_pids(pid) AS blocked_by,
       wait_event_type, left(query, 60)
FROM pg_stat_activity
WHERE cardinality(pg_blocking_pids(pid)) &gt; 0;</pre>
<p>נחזור למושב 14C. הוא בכלל לא צריך נעילה באפליקציה, רק unique index על הטיסה והמושב, והאדם השני מקבל תשובה מנומסת, "המושב כבר תפוס". בלי הנעילה הנוספת גם ה-deadlocks נעלמים. הכלל לזכור: סגור את הרווח בין הבדיקה לכתיבה, וכשאתה חייב לקחת שתי נעילות, קח אותן תמיד באותו סדר.</p>
<p>כדי להבין את רמות הבידוד שמאחורי התיקונים האלה, קרא על <a href="#/lesson/db-transactions">טרנזקציות</a>. בשביל retries שלא מזמינים פעמיים, המשך לשיעור על <a href="#/lesson/pr-idempotency">idempotency</a>.</p>`
      }
    }
  ],
  diagram: `RACE (lost update)            DEADLOCK (circular wait)
T1 read 100                    T1 holds A ---wants---> B
T2 read 100                       ^                    |
T1 write 20                       |                    v
T2 write 20   (T1 lost)        A <---wants--- T2 holds B
fix: atomic / lock / version   fix: same order A then B`,
  handsOn: [
    { cmd: "python -c \"import threading as t;c=[0]\ndef w():\n for _ in range(10**6):c[0]+=1\nts=[t.Thread(target=w) for _ in range(4)];[x.start() for x in ts];[x.join() for x in ts];print(c[0])\"", what: { en: "Run a 4-thread counter; on some Python versions the total is below 4,000,000 (lost updates), on others you get the full number by luck.", he: "מריצים מונה עם 4 threads; בחלק מגרסאות Python הסכום נמוך מ-4,000,000 (עדכונים אבודים), ובאחרות יוצא המספר המלא במקרה." } },
    { cmd: "go test -race ./...", what: { en: "Go's race detector flags unsynchronized concurrent memory access in tests.", he: "ה-race detector של Go מסמן גישה מקבילית לא מסונכרנת לזיכרון בבדיקות." } },
    { cmd: "psql -c \"SELECT locktype, relation::regclass, mode, granted, pid FROM pg_locks WHERE NOT granted;\"", what: { en: "List locks that are waiting — the first step in a blocking investigation.", he: "מציגים נעילות שממתינות — הצעד הראשון בחקירת חסימה." } },
    { cmd: "jstack $(pgrep -f java | head -1) | grep -A 20 'deadlock'", what: { en: "Dump JVM threads and look for the 'Found one Java-level deadlock' report.", he: "עושים dump ל-threads של ה-JVM ומחפשים את הדיווח 'Found one Java-level deadlock'." } }
  ],
  mnemonic: {
    en: "\"Race = read-modify-write without a fence. Deadlock = a circle of waiting. Fence the write, break the circle.\"",
    he: "\"Race = קריאה-שינוי-כתיבה בלי גדר. Deadlock = מעגל של המתנה. גודרים את הכתיבה, שוברים את המעגל.\""
  },
  pitfalls: [
    { en: "Using an in-memory lock to protect a resource shared by multiple pods — it protects nothing.", he: "שימוש בנעילה בזיכרון כדי להגן על משאב שחולקים כמה pods — היא לא מגינה על כלום." },
    { en: "Making HTTP calls inside a DB transaction that holds row locks — lock duration becomes network latency.", he: "קריאות HTTP בתוך טרנזקציה שמחזיקה row locks — משך הנעילה הופך ל-latency של הרשת." },
    { en: "Using SERIALIZABLE without retry logic — serialization failures become user-facing errors.", he: "SERIALIZABLE בלי לוגיקת retry — כשלי serialization הופכים לשגיאות למשתמש." },
    { en: "Trusting a Redis lock alone for correctness — a GC pause can make two holders; use fencing tokens or DB constraints.", he: "להסתמך רק על נעילת Redis לנכונות — GC pause יכול ליצור שני מחזיקים; משתמשים ב-fencing tokens או אילוצי DB." }
  ],
  interview: [
    {
      q: { en: "Design seat booking so two users can never book the same seat.", he: "תכנן הזמנת מושבים כך ששני משתמשים לעולם לא יזמינו אותו מושב." },
      a: { en: "Make the database the arbiter: a seats table with status and a conditional UPDATE seats SET status='HELD', holder=?, held_until=now()+10min WHERE id=? AND status='FREE' (0 rows = taken), or a UNIQUE(flight, seat) on bookings. Holds expire via a sweeper. No app-level locks needed; idempotency key on the booking request handles retries.", he: "ה-DB הוא הבורר: טבלת seats עם status ו-UPDATE מותנה SET status='HELD', holder=?, held_until=now()+10min WHERE id=? AND status='FREE' (0 שורות = תפוס), או UNIQUE(flight, seat) על bookings. Holds פגים דרך sweeper. לא צריך נעילות באפליקציה; idempotency key על בקשת ההזמנה מטפל ב-retries." }
    },
    {
      q: { en: "Your service logs 'deadlock detected' a few times an hour. What do you do?", he: "השירות שלך רושם 'deadlock detected' כמה פעמים בשעה. מה עושים?" },
      a: { en: "Read the server log DETAIL to find both statements; usually two code paths update the same rows in different orders (or batch updates in unsorted order). Fix the ordering (sort keys before batch updates), shorten transactions, add retry on 40P01 with jitter, and add a metric/alert for deadlock count (pg_stat_database.deadlocks).", he: "קוראים את ה-DETAIL בלוג השרת כדי למצוא את שני ה-statements; בדרך כלל שני נתיבי קוד מעדכנים את אותן שורות בסדר שונה (או batch updates לא ממוינים). מתקנים את הסדר (ממיינים מפתחות לפני batch), מקצרים טרנזקציות, מוסיפים retry על 40P01 עם jitter, ומוסיפים מדד/התראה למספר deadlocks (pg_stat_database.deadlocks)." }
    }
  ],
  quiz: [
    {
      q: { en: "Which single statement prevents the lost-update on withdrawals?", he: "איזה statement יחיד מונע lost update במשיכות?" },
      options: [
        { en: "SELECT balance; then UPDATE balance = :new", he: "SELECT balance; ואז UPDATE balance = :new" },
        { en: "UPDATE acc SET balance = balance - 80 WHERE id=1 AND balance >= 80", he: "UPDATE acc SET balance = balance - 80 WHERE id=1 AND balance >= 80" },
        { en: "SELECT ... with READ UNCOMMITTED", he: "SELECT ... עם READ UNCOMMITTED" },
        { en: "Adding an index on balance", he: "הוספת אינדקס על balance" }
      ],
      answer: 1,
      explain: { en: "The read-modify-write happens atomically inside the DB, with the guard in the WHERE.", he: "ה-read-modify-write קורה אטומית בתוך ה-DB, עם השמירה ב-WHERE." }
    },
    {
      q: { en: "Which Coffman condition does 'always lock accounts in id order' break?", he: "איזה תנאי Coffman שובר 'תמיד לנעול חשבונות לפי סדר id'?" },
      options: [
        { en: "Mutual exclusion", he: "Mutual exclusion" },
        { en: "Hold and wait", he: "Hold and wait" },
        { en: "No preemption", he: "No preemption" },
        { en: "Circular wait", he: "Circular wait" }
      ],
      answer: 3,
      explain: { en: "A global order makes a cycle of waits impossible.", he: "סדר גלובלי הופך מעגל המתנות לבלתי אפשרי." }
    },
    {
      q: { en: "Two doctors each go off-call under snapshot isolation, leaving none. This anomaly is…", he: "שני רופאים יוצאים מתורנות תחת snapshot isolation ולא נשאר אף אחד. האנומליה הזו היא…" },
      options: [
        { en: "Dirty read", he: "Dirty read" },
        { en: "Write skew", he: "Write skew" },
        { en: "Phantom insert only", he: "רק Phantom insert" },
        { en: "Deadlock", he: "Deadlock" }
      ],
      answer: 1,
      explain: { en: "Each transaction writes a different row based on a shared read; only SERIALIZABLE or explicit locking prevents it.", he: "כל טרנזקציה כותבת שורה אחרת על סמך קריאה משותפת; רק SERIALIZABLE או נעילה מפורשת מונעים את זה." }
    },
    {
      q: { en: "Why add a fencing token to a Redis-based distributed lock?", he: "למה להוסיף fencing token לנעילה מבוזרת מבוססת Redis?" },
      options: [
        { en: "To make Redis faster", he: "כדי להאיץ את Redis" },
        { en: "So storage rejects writes from a holder whose lease already expired", he: "כדי שהאחסון ידחה כתיבות ממחזיק שה-lease שלו כבר פג" },
        { en: "To encrypt the lock", he: "כדי להצפין את הנעילה" },
        { en: "To avoid using TTLs", he: "כדי לא להשתמש ב-TTL" }
      ],
      answer: 1,
      explain: { en: "A paused process can wake up believing it still holds the lock; the monotonic token lets the resource detect stale holders.", he: "Process שנעצר יכול להתעורר ולחשוב שהוא עדיין מחזיק בנעילה; המספר העולה מאפשר למשאב לזהות מחזיקים ישנים." }
    }
  ],
  related: ["db-transactions", "pr-concurrency-parallelism", "staff-consensus-consistency", "pr-idempotency", "pr-cap-pacelc"]
});

/* ------------------------------------------------------------------ */
INFRA.lessons.push({
  id: "pr-frontend-frameworks",
  track: "principal",
  order: 76,
  icon: "🖼️",
  level: 2,
  minutes: 15,
  title: { en: "Frontend Frameworks: React vs Vue vs Angular (and Svelte)", he: "Frontend Frameworks: React מול Vue מול Angular (ו-Svelte)" },
  tldr: {
    en: "React is a UI library with a huge ecosystem you assemble yourself; Angular is a batteries-included enterprise framework; Vue sits in between with the gentlest curve; Svelte/Solid compile away the runtime. The rendering mode (CSR/SSR/SSG/ISR) often matters more than the framework.",
    he: "React זו ספריית UI עם אקוסיסטם ענק שמרכיבים לבד; Angular זה framework ארגוני עם הכול בפנים; Vue באמצע עם עקומת הלמידה הכי נוחה; Svelte/Solid מקמפלים את ה-runtime החוצה. מצב הרינדור (CSR/SSR/SSG/ISR) הרבה פעמים חשוב יותר מה-framework."
  },
  intro: {
    en: `<p>The company starts a new product, and the first architecture meeting is about the frontend. One engineer wants React because everybody knows it, another wants Angular because "it has everything", and a third just read that Svelte is faster. After an hour nobody has asked what the product is: a dashboard behind a login, or public pages that must appear in Google.</p>
<p>You don't need to be a frontend developer to lead this meeting well. By the end you'll know how these frameworks differ inside, why the place where the HTML is built often matters more than the name on the box, and which questions lead to a decision.</p>`,
    he: `<p>החברה מתחילה מוצר חדש, ופגישת הארכיטקטורה הראשונה היא על ה-frontend. מהנדס אחד רוצה React כי כולם מכירים, אחר רוצה Angular כי "יש בו הכול", והשלישי בדיוק קרא ש-Svelte מהיר יותר. אחרי שעה עוד אף אחד לא שאל מה המוצר: dashboard מאחורי login, או דפים ציבוריים שחייבים להופיע בגוגל.</p>
<p>לא צריך להיות מפתח frontend כדי להוביל את הפגישה הזו היטב. בסוף השיעור תדע במה ה-frameworks האלה שונים מבפנים, למה המקום שבו נבנה ה-HTML חשוב הרבה פעמים יותר מהשם שעל הקופסה, ואילו שאלות מובילות להחלטה.</p>`
  },
  analogy: {
    en: "React is IKEA parts: excellent pieces, you pick the router, state store and form library and assemble your own kitchen. Angular is a fully built kitchen from one contractor: every cabinet, appliance and rule included and standardized — heavier, but every team's kitchen looks the same. Vue is a modular kitchen kit: official router and store in the box, easy instructions, still flexible. Svelte is a kitchen where the contractor pre-cut everything at the factory, so there's almost no tooling left in your house (no runtime).",
    he: "React זה חלקים של IKEA: חלקים מצוינים, בוחרים לבד router, state store וספריית טפסים ומרכיבים מטבח משלך. Angular זה מטבח שלם מקבלן אחד: כל ארון, מכשיר וחוק כלולים ואחידים — כבד יותר, אבל המטבח של כל צוות נראה אותו דבר. Vue זה ערכת מטבח מודולרית: router ו-store רשמיים בקופסה, הוראות קלות, ועדיין גמיש. Svelte זה מטבח שהקבלן חתך הכול מראש במפעל, אז כמעט לא נשארים כלים בבית (בלי runtime)."
  },
  sections: [
    {
      h: { en: "How does the screen know that something changed?", he: "איך המסך יודע שמשהו השתנה?" },
      body: {
        en: `<p>All of these tools do the same job: you describe the screen as a function of some data (the state), and they keep the page in step with it. They differ in how much comes in the box, and in how they find out what to update. Those are the "Type" and "Reactivity" rows:</p>
<table>
<tr><th></th><th>React</th><th>Vue 3</th><th>Angular</th><th>Svelte 5 / Solid</th></tr>
<tr><td>Type</td><td>UI library</td><td>Progressive framework</td><td>Full framework</td><td>Compiler-first</td></tr>
<tr><td>Templates</td><td>JSX (JS-first)</td><td>HTML templates (SFC) or JSX</td><td>HTML templates + decorators</td><td>HTML-ish templates / JSX</td></tr>
<tr><td>Reactivity</td><td>Re-render + virtual DOM diff</td><td>Proxy-based refs, VDOM</td><td>Signals (zoneless by default since v21)</td><td>Fine-grained signals, no VDOM</td></tr>
<tr><td>State</td><td>useState, Zustand, Redux Toolkit, TanStack Query</td><td>Pinia</td><td>Signals, NgRx, services + DI</td><td>Runes / stores</td></tr>
<tr><td>Meta-framework</td><td>Next.js, Remix/React Router</td><td>Nuxt</td><td>Angular SSR</td><td>SvelteKit, SolidStart</td></tr>
<tr><td>Backed by</td><td>Meta</td><td>Community (Evan You)</td><td>Google</td><td>Vercel / community</td></tr>
</table>
<p>The "Reactivity" row has two main ideas behind it. With a <strong>virtual DOM</strong>, a change of state runs the component again and produces a new tree. The framework compares it with the old tree (a diff) and patches only the differences into the real page. The model is easy to think about, but the work grows with the size of the tree. That's why React has <code>memo</code>, and a React Compiler that adds memoization for you.</p>
<p>With <strong>signals</strong>, each value knows which DOM nodes use it. When it changes, only they are updated, and there's nothing to compare. The industry is moving in this direction: Angular signals, Vue's refs, Svelte runes, Solid, and a TC39 proposal to add signals to JavaScript itself.</p>
<p>How different does this feel when you write code? Less than you'd expect.</p>`,
        he: `<p>כל הכלים האלה עושים אותה עבודה: אתה מתאר את המסך כפונקציה של מידע (ה-state), והם דואגים שהדף יישאר מתואם איתו. הם נבדלים בכמה דברים מגיעים בקופסה, ובדרך שבה הם מגלים מה לעדכן. אלה השורות "סוג" ו-"Reactivity":</p>
<table>
<tr><th></th><th>React</th><th>Vue 3</th><th>Angular</th><th>Svelte 5 / Solid</th></tr>
<tr><td>סוג</td><td>ספריית UI</td><td>Framework פרוגרסיבי</td><td>Framework מלא</td><td>קודם כול קומפיילר</td></tr>
<tr><td>תבניות</td><td>JSX (JS קודם)</td><td>HTML templates (SFC) או JSX</td><td>HTML templates + decorators</td><td>תבניות דמויות HTML / JSX</td></tr>
<tr><td>Reactivity</td><td>Re-render + diff של virtual DOM</td><td>Refs מבוססי Proxy, VDOM</td><td>Signals (zoneless כברירת מחדל מ-v21)</td><td>Signals מדויקים, בלי VDOM</td></tr>
<tr><td>State</td><td>useState, Zustand, Redux Toolkit, TanStack Query</td><td>Pinia</td><td>Signals, NgRx, services + DI</td><td>Runes / stores</td></tr>
<tr><td>Meta-framework</td><td>Next.js, Remix/React Router</td><td>Nuxt</td><td>Angular SSR</td><td>SvelteKit, SolidStart</td></tr>
<tr><td>מאחוריו</td><td>Meta</td><td>קהילה (Evan You)</td><td>Google</td><td>Vercel / קהילה</td></tr>
</table>
<p>מאחורי השורה "Reactivity" יש שני רעיונות עיקריים. עם <strong>virtual DOM</strong>, שינוי ב-state מריץ שוב את הקומפוננטה ומייצר עץ חדש. ה-framework משווה אותו לעץ הישן (diff) ומעדכן בדף האמיתי רק את ההבדלים. קל לחשוב על המודל הזה, אבל העבודה גדלה עם גודל העץ. לכן ב-React יש <code>memo</code>, וגם React Compiler שמוסיף memoization בשבילך.</p>
<p>עם <strong>signals</strong>, כל ערך יודע אילו צמתים ב-DOM משתמשים בו. כשהוא משתנה, רק הם מתעדכנים, ואין מה להשוות. התעשייה הולכת בכיוון הזה: signals ב-Angular, ה-refs של Vue, ה-runes של Svelte, הספרייה Solid, והצעה ב-TC39 להוסיף signals ל-JavaScript עצמה.</p>
<p>כמה זה מרגיש שונה כשכותבים קוד? פחות ממה שנדמה.</p>`
      }
    },
    {
      h: { en: "The same counter, four times", he: "אותו counter, ארבע פעמים" },
      body: {
        en: `<p>Here is one button that counts clicks, in each of the four. In every version look for two things: where the number is kept, and what a click does to it. First, React:</p>
<pre>// React (JSX)
function Counter() {
  const [n, setN] = useState(0);
  return &lt;button onClick={() =&gt; setN(n + 1)}&gt;
    Clicked {n}
  &lt;/button&gt;;
}</pre>
<p><code>useState</code> returns the value and a function that replaces it. Calling <code>setN</code> makes React run <code>Counter</code> again. In Vue there's no such function:</p>
<pre>&lt;!-- Vue 3 SFC --&gt;
&lt;script setup&gt;
import { ref } from 'vue'
const n = ref(0)
&lt;/script&gt;
&lt;template&gt;
  &lt;button @click="n++"&gt;Clicked {{ n }}&lt;/button&gt;
&lt;/template&gt;</pre>
<p>You change <code>n</code> directly, and Vue notices because <code>ref</code> wraps the value. The template is close to plain HTML. Angular looks heavier, with a class and a decorator:</p>
<pre>// Angular (standalone + signals)
@Component({
  selector: 'app-counter',
  template: \`&lt;button (click)="inc()"&gt;
    Clicked {{ n() }}&lt;/button&gt;\`
})
export class Counter {
  n = signal(0);
  inc() { this.n.update(v =&gt; v + 1); }
}</pre>
<p>The number is a signal, read by calling it, <code>n()</code>, and changed with <code>update</code>. In Svelte almost nothing is left:</p>
<pre>&lt;!-- Svelte 5 --&gt;
&lt;script&gt; let n = $state(0); &lt;/script&gt;
&lt;button onclick={() =&gt; n++}&gt;Clicked {n}&lt;/button&gt;</pre>
<p><code>$state</code> isn't a normal function. It's a mark for the compiler, which generates the code that updates the button.</p>
<p>A good developer learns any of these in weeks. So the syntax isn't what will make the product fast or slow. What will?</p>`,
        he: `<p>הנה כפתור אחד שסופר לחיצות, בכל אחד מהארבעה. בכל גרסה חפש שני דברים: איפה המספר נשמר, ומה לחיצה עושה לו. קודם React:</p>
<pre>// React (JSX)
function Counter() {
  const [n, setN] = useState(0);
  return &lt;button onClick={() =&gt; setN(n + 1)}&gt;
    Clicked {n}
  &lt;/button&gt;;
}</pre>
<p>הפונקציה <code>useState</code> מחזירה את הערך ופונקציה שמחליפה אותו. קריאה ל-<code>setN</code> גורמת ל-React להריץ שוב את <code>Counter</code>. ב-Vue אין פונקציה כזו:</p>
<pre>&lt;!-- Vue 3 SFC --&gt;
&lt;script setup&gt;
import { ref } from 'vue'
const n = ref(0)
&lt;/script&gt;
&lt;template&gt;
  &lt;button @click="n++"&gt;Clicked {{ n }}&lt;/button&gt;
&lt;/template&gt;</pre>
<p>אתה משנה את <code>n</code> ישירות, ו-Vue שם לב כי <code>ref</code> עוטף את הערך. התבנית קרובה ל-HTML רגיל. Angular נראה כבד יותר, עם class ו-decorator:</p>
<pre>// Angular (standalone + signals)
@Component({
  selector: 'app-counter',
  template: \`&lt;button (click)="inc()"&gt;
    Clicked {{ n() }}&lt;/button&gt;\`
})
export class Counter {
  n = signal(0);
  inc() { this.n.update(v =&gt; v + 1); }
}</pre>
<p>המספר הוא signal. קוראים אותו בעזרת קריאה לפונקציה, <code>n()</code>, ומשנים אותו עם <code>update</code>. ב-Svelte כמעט לא נשאר כלום:</p>
<pre>&lt;!-- Svelte 5 --&gt;
&lt;script&gt; let n = $state(0); &lt;/script&gt;
&lt;button onclick={() =&gt; n++}&gt;Clicked {n}&lt;/button&gt;</pre>
<p>הסימון <code>$state</code> הוא לא פונקציה רגילה. הוא סימן לקומפיילר, שמייצר את הקוד שמעדכן את הכפתור.</p>
<p>מפתח טוב לומד כל אחד מאלה תוך שבועות. אז לא התחביר יקבע אם המוצר מהיר או איטי. מה כן?</p>`
      }
    },
    {
      h: { en: "Where is the HTML built? CSR, SSR, SSG, ISR and streaming", he: "איפה נבנה ה-HTML? ההבדל בין CSR, SSR, SSG, ISR ו-streaming" },
      body: {
        en: `<p>The user sees nothing until there's HTML. It can be built in the browser, on the server for each request, or ahead of time during the build, and all the frameworks above support several of these modes. Read the table with our product in mind: is it a dashboard, or public pages?</p>
<table>
<tr><th>Mode</th><th>HTML built</th><th>Good for</th><th>Cost</th></tr>
<tr><td>CSR (SPA)</td><td>In the browser</td><td>Dashboards behind login</td><td>Blank page until JS loads; weak SEO</td></tr>
<tr><td>SSR</td><td>Per request on server</td><td>Personalized, SEO pages</td><td>Server compute per request</td></tr>
<tr><td>SSG</td><td>At build time</td><td>Docs, blogs, marketing</td><td>Rebuild to update</td></tr>
<tr><td>ISR</td><td>Build + revalidate every N s</td><td>Large catalogs</td><td>Stale for up to N s</td></tr>
<tr><td>Streaming SSR / RSC</td><td>Server streams chunks</td><td>Fast first paint with slow data</td><td>Complexity</td></tr>
</table>
<p>Server-built HTML has a hidden cost called <strong>hydration</strong>. The page arrives and looks ready, but the browser still has to download the JS and attach the event handlers. Until then buttons don't respond. Several ideas reduce this cost: islands (Astro) and partial hydration wake up only the interactive parts, resumability (Qwik) avoids repeating the work, and React Server Components send no JS at all for components that run only on the server.</p>
<blockquote>💡 Real world: Core Web Vitals (LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1 at p75) affect Google ranking and conversions. They measure when the main content appears, how quickly the page responds, and how much it jumps around. A 1 MB JS bundle on a mid-range phone can take 2–4 s just to parse and execute, so SSR/SSG and code-splitting usually beat switching frameworks.</blockquote>
<p>Now there's enough to run the meeting.</p>`,
        he: `<p>המשתמש לא רואה כלום עד שיש HTML. אפשר לבנות אותו בדפדפן, בשרת לכל בקשה, או מראש בזמן ה-build, וכל ה-frameworks שראינו תומכים בכמה מהמצבים האלה. קרא את הטבלה כשהמוצר שלנו בראש: זה dashboard, או דפים ציבוריים?</p>
<table>
<tr><th>מצב</th><th>איפה ה-HTML נבנה</th><th>מתאים ל-</th><th>מחיר</th></tr>
<tr><td>CSR (SPA)</td><td>בדפדפן</td><td>דשבורדים מאחורי login</td><td>דף ריק עד שה-JS נטען; SEO חלש</td></tr>
<tr><td>SSR</td><td>לכל בקשה בשרת</td><td>דפים מותאמים אישית, SEO</td><td>Compute בשרת לכל בקשה</td></tr>
<tr><td>SSG</td><td>בזמן build</td><td>תיעוד, בלוגים, שיווק</td><td>צריך build מחדש לעדכון</td></tr>
<tr><td>ISR</td><td>Build + revalidate כל N שניות</td><td>קטלוגים גדולים</td><td>מיושן עד N שניות</td></tr>
<tr><td>Streaming SSR / RSC</td><td>השרת מזרים חלקים</td><td>Paint ראשון מהיר עם מידע איטי</td><td>מורכבות</td></tr>
</table>
<p>ל-HTML שנבנה בשרת יש מחיר נסתר בשם <strong>hydration</strong>. הדף מגיע ונראה מוכן, אבל הדפדפן עוד צריך להוריד את ה-JS ולחבר את ה-event handlers. עד אז הכפתורים לא מגיבים. כמה רעיונות מקטינים את המחיר: islands (ב-Astro) ו-partial hydration מעירים רק את החלקים האינטראקטיביים, resumability (ב-Qwik) נמנע מלחזור על העבודה, ו-React Server Components לא שולחים JS בכלל לקומפוננטות שרצות רק בשרת.</p>
<blockquote>💡 מהשטח: Core Web Vitals (LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1 ב-p75) משפיעים על הדירוג בגוגל ועל המרות. הם מודדים מתי מופיע התוכן העיקרי, כמה מהר הדף מגיב, וכמה הוא קופץ. bundle של 1 MB JS בטלפון בינוני יכול לקחת 2–4 שניות רק ל-parse ולהרצה, ולכן SSR/SSG ו-code-splitting עדיפים בדרך כלל על החלפת framework.</blockquote>
<p>עכשיו יש מספיק כדי לנהל את הפגישה.</p>`
      }
    },
    {
      h: { en: "Back to the meeting: how to decide", he: "בחזרה לפגישה: איך מחליטים" },
      body: {
        en: `<p>Begin with the situation and not with the tool. Find the row that's closest to yours:</p>
<table>
<tr><th>Situation</th><th>Lean towards</th><th>Why</th></tr>
<tr><td>Big enterprise, many teams, long-lived app</td><td>Angular</td><td>One way to do everything: DI, router, forms, HttpClient, testing built in</td></tr>
<tr><td>Hiring at scale, rich ecosystem, React Native for mobile</td><td>React + Next.js</td><td>Largest talent pool and library ecosystem</td></tr>
<tr><td>Small team, fast onboarding, existing server-rendered pages</td><td>Vue + Nuxt</td><td>Gentle curve, progressive adoption</td></tr>
<tr><td>Performance-critical widgets, small bundles</td><td>Svelte / Solid</td><td>No VDOM runtime, tiny output</td></tr>
<tr><td>Content site, SEO</td><td>Astro / SSG with any</td><td>Ship HTML, hydrate only islands</td></tr>
</table>
<p>"Lean towards" is meant literally. The last column holds the reason, and if the reason doesn't apply to you, neither does the recommendation.</p>
<p>In a large organization somebody will also suggest <strong>micro-frontends</strong> (Module Federation, single-spa), where each team deploys its own part of the UI. It works, and it costs duplicated code in the bundles and a user experience that drifts apart. Choose it when the structure of the organization demands it, not by default.</p>
<p>And remember how long the choice lasts. A framework is a <strong>10-year hiring and maintenance decision</strong>. The team's skills, the design system, how you test, and how painful upgrades are weigh more than a micro-benchmark.</p>
<p>So the first question for the room is what kind of pages these are, and the second is who will maintain them. A dashboard behind a login can be a plain SPA in whatever the team knows best. Public pages need SSR or SSG, and then every one of the three candidates can do the job. What to remember: choose the rendering mode first, then the framework.</p>
<p>If you want to look inside one of them, continue with <a href="#/lesson/react-deep">React in depth</a> or <a href="#/lesson/vue-deep">Vue in depth</a>.</p>`,
        he: `<p>התחל מהמצב ולא מהכלי. מצא את השורה הכי קרובה אליך:</p>
<table>
<tr><th>מצב</th><th>נוטים ל-</th><th>למה</th></tr>
<tr><td>ארגון גדול, הרבה צוותים, אפליקציה ארוכת חיים</td><td>Angular</td><td>דרך אחת לכל דבר: DI, router, forms, HttpClient, בדיקות מובנות</td></tr>
<tr><td>גיוס בהיקף, אקוסיסטם עשיר, React Native למובייל</td><td>React + Next.js</td><td>מאגר המפתחים והספריות הכי גדול</td></tr>
<tr><td>צוות קטן, onboarding מהיר, דפים קיימים שמרונדרים בשרת</td><td>Vue + Nuxt</td><td>עקומה נוחה, אימוץ הדרגתי</td></tr>
<tr><td>ווידג'טים קריטיים לביצועים, bundles קטנים</td><td>Svelte / Solid</td><td>בלי runtime של VDOM, פלט זעיר</td></tr>
<tr><td>אתר תוכן, SEO</td><td>Astro / SSG עם כל אחד</td><td>שולחים HTML, hydrate רק ל-islands</td></tr>
</table>
<p>הכותרת "נוטים ל-" נבחרה בכוונה. בעמודה האחרונה נמצאת הסיבה, ואם הסיבה לא מתאימה לך, גם ההמלצה לא.</p>
<p>בארגון גדול מישהו יציע גם <strong>micro-frontends</strong> (Module Federation, single-spa), שבהם כל צוות עושה deploy לחלק שלו ב-UI. זה עובד, והמחיר הוא קוד כפול ב-bundles וחוויית משתמש שמתפצלת לאט לאט. בחר בזה כשמבנה הארגון דורש את זה, לא כברירת מחדל.</p>
<p>וזכור כמה זמן הבחירה נשארת. framework הוא <strong>החלטת גיוס ותחזוקה ל-10 שנים</strong>. הכישורים של הצוות, ה-design system, הדרך שבה בודקים וכמה כואב לשדרג שוקלים יותר מ-micro-benchmark.</p>
<p>לכן השאלה הראשונה בחדר היא איזה סוג דפים אלה, והשנייה היא מי יתחזק אותם. dashboard מאחורי login יכול להיות SPA פשוט במה שהצוות מכיר הכי טוב. דפים ציבוריים צריכים SSR או SSG, ואז כל אחד משלושת המועמדים יכול לעשות את העבודה. מה לזכור: קודם בוחרים את מצב הרינדור, ואז את ה-framework.</p>
<p>אם תרצה להסתכל פנימה לתוך אחד מהם, המשך לשיעור <a href="#/lesson/react-deep">React לעומק</a> או לשיעור <a href="#/lesson/vue-deep">Vue לעומק</a>.</p>`
      }
    }
  ],
  diagram: `VDOM (React/Vue)                Signals (Solid/Svelte/Angular)
state change                    signal.set(5)
  -> re-run component              -> notify subscribers
  -> new tree                      -> update exactly 1 text node
  -> diff old vs new
  -> patch DOM

SSR timeline: request -> HTML (visible) -> JS loads -> hydrate (interactive)`,
  handsOn: [
    { cmd: "npm create vite@latest demo -- --template react-ts", what: { en: "Scaffold a React+TS app (swap template for vue-ts or svelte-ts to compare).", he: "מקימים אפליקציית React+TS (מחליפים template ל-vue-ts או svelte-ts להשוואה)." } },
    { cmd: "npx @angular/cli new demo --ssr --style=css", what: { en: "Create an Angular app with SSR and look at how much structure you get out of the box.", he: "יוצרים אפליקציית Angular עם SSR ורואים כמה מבנה מקבלים מהקופסה." } },
    { cmd: "npx vite build && du -sh dist/assets/*.js", what: { en: "Compare production bundle sizes between frameworks for the same component.", he: "משווים גדלי bundle בפרודקשן בין frameworks לאותה קומפוננטה." } },
    { cmd: "npx lighthouse https://example.com --only-categories=performance --view", what: { en: "Measure LCP and CLS in the lab. INP needs real users, so Lighthouse shows Total Blocking Time (TBT) as a stand-in.", he: "מודדים LCP ו-CLS במעבדה. INP דורש משתמשים אמיתיים, ולכן Lighthouse מציג במקומו Total Blocking Time (TBT)." } }
  ],
  mnemonic: {
    en: "\"React = pick your parts, Angular = the whole kitchen, Vue = the friendly kit, Svelte = pre-cut at the factory. Rendering mode beats framework.\"",
    he: "\"React = בוחרים חלקים, Angular = המטבח כולו, Vue = הערכה הידידותית, Svelte = חתוך מראש במפעל. מצב רינדור מנצח framework.\""
  },
  pitfalls: [
    { en: "Choosing a CSR-only SPA for a public, SEO-driven site — blank HTML for crawlers and slow first paint on phones.", he: "בחירת SPA של CSR בלבד לאתר ציבורי שתלוי ב-SEO — HTML ריק לסורקים ו-paint ראשון איטי בטלפונים." },
    { en: "Putting all server data in a global store (Redux) instead of a server-cache library (TanStack Query/SWR) — manual cache invalidation bugs.", he: "לשים את כל המידע מהשרת ב-store גלובלי (Redux) במקום ספריית server-cache (TanStack Query/SWR) — באגים של invalidation ידני." },
    { en: "Rewriting in a new framework to fix performance that is really caused by bundle size, images and waterfalls.", he: "לשכתב ל-framework חדש כדי לתקן ביצועים שבאמת נגרמים מגודל bundle, תמונות ו-waterfalls." }
  ],
  interview: [
    {
      q: { en: "What is hydration and why can it hurt INP?", he: "מה זה hydration ולמה הוא יכול לפגוע ב-INP?" },
      a: { en: "After SSR, the client must download and execute the component JS to attach event handlers and rebuild state. During that time the main thread is busy, so taps are delayed (bad INP) even though the page looks ready. Mitigate with code-splitting, islands/partial hydration, server components, and deferring non-critical JS.", he: "אחרי SSR הלקוח חייב להוריד ולהריץ את ה-JS של הקומפוננטות כדי לחבר event handlers ולבנות state. בזמן הזה ה-main thread עסוק, אז לחיצות מתעכבות (INP רע) למרות שהדף נראה מוכן. מקלים עם code-splitting, islands/partial hydration, server components ודחיית JS לא קריטי." }
    },
    {
      q: { en: "Virtual DOM vs signals — what's the trade-off?", he: "Virtual DOM מול signals — מה ה-trade-off?" },
      a: { en: "VDOM re-renders a component subtree and diffs, which is simple and predictable but does work proportional to the subtree; you optimize with memoization. Signals track dependencies per value and update only affected nodes — less work, but a different mental model (reading inside tracking scopes, derived values).", he: "VDOM מרנדר מחדש תת-עץ של קומפוננטה ועושה diff — פשוט וצפוי אבל עושה עבודה ביחס לגודל התת-עץ; מייעלים עם memoization. Signals עוקבים אחרי תלויות לכל ערך ומעדכנים רק צמתים מושפעים — פחות עבודה, אבל מודל מחשבתי אחר (קריאה בתוך tracking scope, ערכים נגזרים)." }
    }
  ],
  quiz: [
    {
      q: { en: "Which is a full, batteries-included framework with built-in DI?", he: "איזה מהם framework מלא עם DI מובנה?" },
      options: [
        { en: "React", he: "React" },
        { en: "Angular", he: "Angular" },
        { en: "Svelte", he: "Svelte" },
        { en: "jQuery", he: "jQuery" }
      ],
      answer: 1,
      explain: { en: "Angular ships DI, router, forms, HTTP client and testing tools as one framework.", he: "Angular מגיע עם DI, router, forms, HTTP client וכלי בדיקות כ-framework אחד." }
    },
    {
      q: { en: "Best rendering mode for a marketing site that changes weekly?", he: "מצב הרינדור הכי מתאים לאתר שיווק שמשתנה פעם בשבוע?" },
      options: [
        { en: "CSR", he: "CSR" },
        { en: "SSG", he: "SSG" },
        { en: "SSR on every request", he: "SSR לכל בקשה" },
        { en: "WebSockets", he: "WebSockets" }
      ],
      answer: 1,
      explain: { en: "Static HTML from a CDN is fastest and cheapest; rebuild weekly.", he: "HTML סטטי מ-CDN הכי מהיר וזול; build מחדש פעם בשבוע." }
    },
    {
      q: { en: "What do signals avoid compared with a virtual DOM?", he: "ממה signals נמנעים לעומת virtual DOM?" },
      options: [
        { en: "Components", he: "קומפוננטות" },
        { en: "Diffing whole component trees on each change", he: "Diff של עצי קומפוננטות שלמים בכל שינוי" },
        { en: "Event handlers", he: "Event handlers" },
        { en: "TypeScript", he: "TypeScript" }
      ],
      answer: 1,
      explain: { en: "Signals update only the dependents of the changed value.", he: "Signals מעדכנים רק את מי שתלוי בערך שהשתנה." }
    },
    {
      q: { en: "Core Web Vitals 'good' threshold for LCP at p75?", he: "סף 'טוב' של LCP ב-p75 ב-Core Web Vitals?" },
      options: [
        { en: "≤ 0.5 s", he: "≤ 0.5 s" },
        { en: "≤ 2.5 s", he: "≤ 2.5 s" },
        { en: "≤ 5 s", he: "≤ 5 s" },
        { en: "≤ 10 s", he: "≤ 10 s" }
      ],
      answer: 1,
      explain: { en: "LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1.", he: "LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1." }
    }
  ],
  related: ["net-proxies-cdn", "pr-http-versions", "pr-platforms", "pr-security-owasp", "pr-design-patterns"]
});

/* ------------------------------------------------------------------ */
INFRA.lessons.push({
  id: "pr-checksums-hashing",
  track: "principal",
  order: 77,
  icon: "🧾",
  level: 2,
  minutes: 14,
  title: { en: "Checksums, Hashes, HMACs and Signatures", he: "Checksums, Hashes, HMAC וחתימות" },
  tldr: {
    en: "A checksum catches accidents, a cryptographic hash fingerprints content, an HMAC proves the sender knows a shared secret, a signature proves who signed with a private key, and encryption hides content. Pick by threat: noise, tampering, or forgery.",
    he: "Checksum תופס תקלות, hash קריפטוגרפי הוא טביעת אצבע של תוכן, HMAC מוכיח שהשולח יודע סוד משותף, חתימה מוכיחה מי חתם עם מפתח פרטי, והצפנה מסתירה תוכן. בוחרים לפי האיום: רעש, שינוי זדוני או זיוף."
  },
  intro: {
    en: `<p>Your service receives a webhook: "payment 881 succeeded, ship the goods". It came over HTTPS, the JSON is valid, and the amount is right. But the endpoint is a public URL. How do you know the payment provider sent it, and not someone who read the provider's documentation?</p>
<p>A colleague suggests adding a hash of the body. It sounds secure, and it wouldn't help at all. Checksum, hash, HMAC, signature and encryption all turn data into strange-looking strings, and each one answers a different question. By the end you'll be able to choose by the threat you have, and to verify that webhook correctly.</p>`,
    he: `<p>השירות שלך מקבל webhook: "תשלום 881 הצליח, שלח את הסחורה". הוא הגיע ב-HTTPS, ה-JSON תקין והסכום נכון. אבל ה-endpoint הוא URL ציבורי. איך אתה יודע שספק התשלומים שלח אותו, ולא מישהו שקרא את התיעוד של הספק?</p>
<p>קולגה מציע להוסיף hash של ה-body. זה נשמע מאובטח, ולא היה עוזר בכלל. checksum, hash, HMAC, חתימה והצפנה הופכים כולם מידע למחרוזות מוזרות, וכל אחד מהם עונה על שאלה אחרת. בסוף השיעור תדע לבחור לפי האיום שמולך, ולאמת את ה-webhook הזה נכון.</p>`
  },
  analogy: {
    en: "A checksum is counting the boxes when the delivery arrives — you'll notice one fell off the truck, but a thief could swap contents and keep the count. A cryptographic hash is a fingerprint: change one grain and it's a different fingerprint, and you can't rebuild the person from it. An HMAC is a wax seal pressed with a stamp only you and the recipient own. A digital signature is a notarized signature: anyone can verify it with the public registry, but only you can produce it.",
    he: "Checksum זה לספור את הקרטונים כשהמשלוח מגיע — תשים לב שאחד נפל מהמשאית, אבל גנב יכול להחליף תוכן ולשמור על הספירה. Hash קריפטוגרפי זה טביעת אצבע: משנים גרגר אחד וזו טביעה אחרת, ואי אפשר לשחזר את האדם ממנה. HMAC זה חותם שעווה עם חותמת שרק לך ולמקבל יש. חתימה דיגיטלית זה חתימה אצל נוטריון: כל אחד יכול לאמת מול המרשם הציבורי, אבל רק אתה יכול לייצר אותה."
  },
  sections: [
    {
      h: { en: "Seven tools, seven different threats", he: "שבעה כלים, שבעה איומים שונים" },
      body: {
        en: `<p>Before you ask "which algorithm?", ask "what am I afraid of?". A bad cable that flips a bit, a person who changes the file, and a person who pretends to be someone else are three different problems. Read the second column first, and then check who holds a key:</p>
<table>
<tr><th>Tool</th><th>Protects against</th><th>Key?</th><th>Examples</th></tr>
<tr><td>Parity / checksum / CRC</td><td>Random corruption</td><td>No</td><td>CRC32 in Ethernet, ZIP, PNG; TCP checksum</td></tr>
<tr><td>Fast non-crypto hash</td><td>Nothing adversarial; speed</td><td>No</td><td>xxHash, MurmurHash (hash tables, sharding)</td></tr>
<tr><td>Cryptographic hash</td><td>Tampering if the hash is trusted</td><td>No</td><td>SHA-256, SHA-3, BLAKE3</td></tr>
<tr><td>HMAC</td><td>Tampering + forgery (shared secret)</td><td>Symmetric</td><td>Webhook signatures, JWT HS256, AWS SigV4</td></tr>
<tr><td>Digital signature</td><td>Forgery, non-repudiation</td><td>Private/public</td><td>RSA, ECDSA, Ed25519, code signing, TLS certs</td></tr>
<tr><td>Password hash (KDF)</td><td>Offline guessing</td><td>Salt</td><td>argon2id, bcrypt, scrypt</td></tr>
<tr><td>Encryption</td><td>Disclosure (confidentiality)</td><td>Yes</td><td>AES-GCM, ChaCha20-Poly1305</td></tr>
</table>
<p>The key is what separates the rows. Without a key anyone can compute the value, so an attacker who changes the data simply computes a new one. That's why a plain hash of the webhook body proves nothing.</p>
<p>Two words are often mixed up. Hashing is one-way: there's no way back from the result. Encryption is two-way, for whoever has the key. "Hashing a password with SHA-256" is neither of the things people hope for: too fast to be a safe password hash, and not encryption.</p>
<p>Let's walk down the table, from accidents to attackers.</p>`,
        he: `<p>לפני שאתה שואל "איזה אלגוריתם?", שאל "ממה אני חושש?". כבל פגום שהופך ביט, אדם שמשנה את הקובץ, ואדם שמתחזה למישהו אחר הם שלוש בעיות שונות. קרא קודם את העמודה השנייה, ואז בדוק מי מחזיק מפתח:</p>
<table>
<tr><th>כלי</th><th>מגן מפני</th><th>מפתח?</th><th>דוגמאות</th></tr>
<tr><td>Parity / checksum / CRC</td><td>השחתה אקראית</td><td>לא</td><td>CRC32 ב-Ethernet, ZIP, PNG; TCP checksum</td></tr>
<tr><td>Hash מהיר לא קריפטוגרפי</td><td>שום דבר זדוני; מהירות</td><td>לא</td><td>xxHash, MurmurHash (hash tables, sharding)</td></tr>
<tr><td>Hash קריפטוגרפי</td><td>שינוי, אם ה-hash עצמו אמין</td><td>לא</td><td>SHA-256, SHA-3, BLAKE3</td></tr>
<tr><td>HMAC</td><td>שינוי + זיוף (סוד משותף)</td><td>סימטרי</td><td>חתימות webhook, JWT HS256, AWS SigV4</td></tr>
<tr><td>חתימה דיגיטלית</td><td>זיוף, אי-התכחשות</td><td>פרטי/ציבורי</td><td>RSA, ECDSA, Ed25519, code signing, תעודות TLS</td></tr>
<tr><td>Password hash (KDF)</td><td>ניחוש offline</td><td>Salt</td><td>argon2id, bcrypt, scrypt</td></tr>
<tr><td>הצפנה</td><td>חשיפה (סודיות)</td><td>כן</td><td>AES-GCM, ChaCha20-Poly1305</td></tr>
</table>
<p>המפתח הוא מה שמבדיל בין השורות. בלי מפתח כל אחד יכול לחשב את הערך, ולכן תוקף שמשנה את המידע פשוט מחשב ערך חדש. לכן hash רגיל של ה-body ב-webhook לא מוכיח כלום.</p>
<p>יש שתי מילים שמתבלבלים ביניהן. hashing הוא חד-כיווני: אין דרך חזרה מהתוצאה. הצפנה היא דו-כיוונית, למי שיש לו את המפתח. "לעשות hash לסיסמה עם SHA-256" הוא לא אף אחד מהדברים שמקווים לקבל: מהיר מדי בשביל hash בטוח של סיסמאות, וגם לא הצפנה.</p>
<p>נרד לאורך הטבלה, מתקלות ועד תוקפים.</p>`
      }
    },
    {
      h: { en: "Accidents: parity, checksums and CRC", he: "תקלות: parity, checksums ו-CRC" },
      body: {
        en: `<p>Bits flip on cables, in memory and on disks. The simplest protection is a <strong>parity bit</strong>, one extra bit that detects any single flip. RAM uses it, and RAID 5 uses the same idea across disks. <strong>ECC memory</strong> goes one step further and corrects single-bit errors. Servers use it because at scale cosmic rays and bit rot really happen.</p>
<p><strong>CRC32</strong> is the common choice for blocks of data. It treats them as one long polynomial and keeps the remainder of a division, which catches every burst of errors up to 32 bits. You'll find it in Ethernet frames, ZIP, PNG, gzip, Kafka record batches and S3 (CRC32C checksums).</p>
<p>TCP and UDP have a checksum too, but a weak one, a 16-bit ones'-complement sum. In real networks some corrupted data still passes it. That's why applications add their own check: the MAC in TLS, the CRC in Kafka, Content-MD5 in S3.</p>
<p>In practice you'll do it like this. The first part compares a download with the digest its publisher announced. The second asks S3 to check that what arrived is what you sent:</p>
<pre># verify a download against the published digest
$ sha256sum kubectl
3f6b...a91c  kubectl
$ echo "3f6b...a91c  kubectl" | sha256sum --check
kubectl: OK

# S3 end-to-end integrity
aws s3api put-object --bucket b --key k --body f \\
  --checksum-algorithm CRC32C</pre>
<p>"OK" means that the file matches the digest. It's worth exactly as much as the place where you got the digest: if both came from the same hacked server, the attacker replaced both.</p>
<blockquote>💡 Real world: ZFS and Btrfs checksum every block and detect silent disk corruption ("bit rot") that hardware RAID doesn't notice. With redundancy they also repair it, on read or during a scrub.</blockquote>
<p>That sample already used SHA-256 and not CRC. What does a cryptographic hash add?</p>`,
        he: `<p>ביטים מתהפכים בכבלים, בזיכרון ובדיסקים. ההגנה הפשוטה ביותר היא <strong>parity bit</strong>, ביט אחד נוסף שמזהה כל היפוך של ביט בודד. הוא קיים ב-RAM, ו-RAID 5 משתמש באותו רעיון על פני דיסקים. <strong>זיכרון ECC</strong> הולך צעד קדימה ומתקן שגיאות של ביט בודד. שרתים משתמשים בו כי בסקייל גדול קרניים קוסמיות ו-bit rot באמת קורים.</p>
<p><strong>CRC32</strong> הוא הבחירה הנפוצה לבלוקים של מידע. הוא מתייחס אליהם כפולינום אחד ארוך ושומר את השארית של חילוק, וזה תופס כל רצף שגיאות (burst) עד 32 ביט. תמצא אותו ב-frames של Ethernet, ב-ZIP, ב-PNG, ב-gzip, ב-record batches של Kafka וב-S3 (checksums מסוג CRC32C).</p>
<p>גם ל-TCP ול-UDP יש checksum, אבל חלש, סכום של 16 ביט. ברשתות אמיתיות חלק מהמידע המושחת עדיין עובר אותו. לכן אפליקציות מוסיפות בדיקה משלהן: ה-MAC של TLS, ה-CRC של Kafka, ו-Content-MD5 ב-S3.</p>
<p>בפועל עושים את זה ככה. החלק הראשון משווה הורדה ל-digest שהמפיץ פרסם. החלק השני מבקש מ-S3 לבדוק שמה שהגיע הוא מה ששלחת:</p>
<pre># verify a download against the published digest
$ sha256sum kubectl
3f6b...a91c  kubectl
$ echo "3f6b...a91c  kubectl" | sha256sum --check
kubectl: OK

# S3 end-to-end integrity
aws s3api put-object --bucket b --key k --body f \\
  --checksum-algorithm CRC32C</pre>
<p>התשובה "OK" אומרת שהקובץ תואם ל-digest. היא שווה בדיוק כמו המקום שממנו לקחת את ה-digest: אם שניהם הגיעו מאותו שרת פרוץ, התוקף החליף את שניהם.</p>
<blockquote>💡 מהשטח: ZFS ו-Btrfs עושים checksum לכל בלוק ומזהים השחתה שקטה בדיסק ("bit rot") ש-RAID בחומרה לא שם לב אליה. עם יתירות הם גם מתקנים אותה, בקריאה או בזמן scrub.</blockquote>
<p>הדוגמה כבר השתמשה ב-SHA-256 ולא ב-CRC. מה מוסיף hash קריפטוגרפי?</p>`
      }
    },
    {
      h: { en: "A fingerprint you can use as a name", he: "טביעת אצבע שאפשר להשתמש בה כשם" },
      body: {
        en: `<p>A cryptographic hash turns input of any size into a fixed-size fingerprint. The same input always gives the same output, and one changed bit flips about 50% of the output bits (the avalanche effect). Two more properties make it cryptographic: you can't find an input for a given hash (preimage resistance), and you can't find two inputs with the same hash (collision resistance).</p>
<p><strong>MD5 and SHA-1 lost that last property.</strong> The Flame malware (2012) used an MD5 collision to forge a Microsoft certificate, and SHAttered (2017) showed one for SHA-1. They're fine for catching accidents, and never for signatures or against an attacker.</p>
<p>If a hash identifies content, you can use it as the content's name. This is <strong>content addressing</strong>, and you use it every day: Git objects (SHA-1, moving to SHA-256), Docker image digests, IPFS, the Nix store, build caches such as Bazel's. In production pin the digest (<code>sha256:...</code>) and not the tag, because a tag can move and a digest can't. Two other uses follow from the same idea:</p>
<ul>
<li><strong>Dedupe:</strong> backup tools (restic, borg) cut files into chunks and store each chunk once, under its hash.</li>
<li><strong>ETags:</strong> a value that identifies the response, often its hash. The client sends it back in <code>If-None-Match</code>, and <code>304 Not Modified</code> saves the download.</li>
</ul>
<p>What if two replicas hold a billion keys and you want to know where they differ? Hash the blocks, then hash the hashes, up to a single root. This is a <strong>Merkle tree</strong>:</p>
<pre>            root = H(H12 + H34)
           /                    \\
     H12 = H(H1+H2)        H34 = H(H3+H4)
      /        \\             /        \\
   H1(blk1) H2(blk2)    H3(blk3)  H4(blk4)
replicas disagree? compare root -&gt; H34 -&gt; H4 -&gt; sync blk4 only</pre>
<p>Equal roots mean equal data, checked with one comparison. If the roots differ, you go down only into the branch that differs, until you reach the block to copy. Cassandra and Dynamo repair replicas this way, and the same structure is in Git, ZFS, Certificate Transparency and blockchains.</p>
<p>A fingerprint tells you what the content is. It still doesn't tell you who sent it.</p>`,
        he: `<p>hash קריפטוגרפי הופך קלט בכל גודל לטביעת אצבע בגודל קבוע. אותו קלט נותן תמיד אותו פלט, ושינוי של ביט אחד הופך בערך 50% מהביטים בפלט (אפקט המפולת). עוד שתי תכונות הופכות אותו לקריפטוגרפי: אי אפשר למצוא קלט ל-hash נתון (עמידות ל-preimage), ואי אפשר למצוא שני קלטים עם אותו hash (עמידות להתנגשויות).</p>
<p><strong>MD5 ו-SHA-1 איבדו את התכונה האחרונה.</strong> הנוזקה Flame (2012) השתמשה בהתנגשות ב-MD5 כדי לזייף תעודה של Microsoft, ו-SHAttered (2017) הדגימה התנגשות ב-SHA-1. הם בסדר כדי לתפוס תקלות, ואף פעם לא לחתימות או מול תוקף.</p>
<p>אם hash מזהה תוכן, אפשר להשתמש בו בתור השם של התוכן. זה <strong>content addressing</strong>, ואתה משתמש בו כל יום: אובייקטים ב-Git (SHA-1, במעבר ל-SHA-256), ה-digests של Docker images, הקבצים ב-IPFS, ה-store של Nix, ו-build caches כמו זה של Bazel. בפרודקשן הצמד את ה-digest (<code>sha256:...</code>) ולא את ה-tag, כי tag יכול לזוז ו-digest לא. עוד שני שימושים נובעים מאותו רעיון:</p>
<ul>
<li><strong>Dedupe:</strong> כלי גיבוי (restic, borg) חותכים קבצים ל-chunks ושומרים כל chunk פעם אחת, תחת ה-hash שלו.</li>
<li><strong>ETags:</strong> ערך שמזהה את התשובה, הרבה פעמים ה-hash שלה. הלקוח שולח אותו בחזרה ב-<code>If-None-Match</code>, ותשובת <code>304 Not Modified</code> חוסכת את ההורדה.</li>
</ul>
<p>ומה אם שתי replicas מחזיקות מיליארד מפתחות, ואתה רוצה לדעת איפה הן שונות? עושים hash לבלוקים, ואז hash ל-hashes, עד שורש אחד. זה <strong>Merkle tree</strong>:</p>
<pre>            root = H(H12 + H34)
           /                    \\
     H12 = H(H1+H2)        H34 = H(H3+H4)
      /        \\             /        \\
   H1(blk1) H2(blk2)    H3(blk3)  H4(blk4)
replicas disagree? compare root -&gt; H34 -&gt; H4 -&gt; sync blk4 only</pre>
<p>שורשים שווים אומרים מידע שווה, בהשוואה אחת. אם השורשים שונים, יורדים רק לענף ששונה, עד שמגיעים לבלוק שצריך להעתיק. Cassandra ו-Dynamo מתקנות replicas בדרך הזו, ואותו מבנה נמצא ב-Git, ב-ZFS, ב-Certificate Transparency ובבלוקצ'יין.</p>
<p>טביעת אצבע אומרת מה התוכן. היא עדיין לא אומרת מי שלח אותו.</p>`
      }
    },
    {
      h: { en: "Who sent this webhook? HMAC done right", he: "מי שלח את ה-webhook? איך עושים HMAC כמו שצריך" },
      body: {
        en: `<p>To prove the sender, mix a secret into the hash. The provider and you share a key, and an <strong>HMAC</strong> is a hash that only someone with the key can compute. In the sample the sender signs the timestamp and the body together, and the receiver computes the same value and compares:</p>
<pre># sender (e.g. Stripe/GitHub style)
ts  = str(int(time.time()))
sig = hmac.new(SECRET, f"{ts}.{body}".encode(),
               hashlib.sha256).hexdigest()
headers = {"X-Signature": f"t={ts},v1={sig}"}

# receiver
expected = hmac.new(SECRET, f"{ts}.{raw_body}".encode(),
                    hashlib.sha256).hexdigest()
if not hmac.compare_digest(expected, received_sig):
    return 401
if abs(time.time() - int(ts)) &gt; 300:   # replay window
    return 401</pre>
<p>An attacker can read the documentation and copy the format, but without <code>SECRET</code> they can't produce the signature. Four details decide whether this is really secure:</p>
<ul>
<li>Sign and verify the <strong>raw bytes</strong> you received, before you parse the JSON. Parsing and serializing again changes spaces and key order, and valid signatures start to fail.</li>
<li>Compare in <strong>constant time</strong> (<code>hmac.compare_digest</code>, <code>crypto.timingSafeEqual</code>). A normal <code>==</code> stops at the first difference, and the time it takes leaks how much was right.</li>
<li>Include a <strong>timestamp</strong> and reject old ones, here after 300 seconds. Otherwise someone can record a valid request and send it again (a replay attack). During rotation, accept <strong>two active secrets</strong>.</li>
<li>Don't invent your own MAC as <code>SHA256(secret + message)</code>. It's open to a length-extension attack, and HMAC was designed to avoid it.</li>
</ul>
<p>An HMAC has one limit: whoever can verify can also sign. If many parties must verify, or you need proof for a third party, use a digital signature such as Ed25519.</p>
<p>One question is left about all these fingerprints. Can two different things end up with the same one?</p>`,
        he: `<p>כדי להוכיח מי השולח, מערבבים סוד לתוך ה-hash. לך ולספק יש מפתח משותף, ו-<strong>HMAC</strong> הוא hash שרק מי שמחזיק במפתח יכול לחשב. בדוגמה השולח חותם על ה-timestamp ועל ה-body יחד, והמקבל מחשב את אותו ערך ומשווה:</p>
<pre># sender (e.g. Stripe/GitHub style)
ts  = str(int(time.time()))
sig = hmac.new(SECRET, f"{ts}.{body}".encode(),
               hashlib.sha256).hexdigest()
headers = {"X-Signature": f"t={ts},v1={sig}"}

# receiver
expected = hmac.new(SECRET, f"{ts}.{raw_body}".encode(),
                    hashlib.sha256).hexdigest()
if not hmac.compare_digest(expected, received_sig):
    return 401
if abs(time.time() - int(ts)) &gt; 300:   # replay window
    return 401</pre>
<p>תוקף יכול לקרוא את התיעוד ולהעתיק את הפורמט, אבל בלי <code>SECRET</code> הוא לא יכול לייצר את החתימה. ארבעה פרטים קובעים אם זה באמת מאובטח:</p>
<ul>
<li>חתום ואמת על <strong>הבתים הגולמיים</strong> שקיבלת, לפני שאתה עושה parse ל-JSON. פעולת parse ואחריה serialization מחדש משנים רווחים וסדר מפתחות, וחתימות תקינות מתחילות להיכשל.</li>
<li>השווה <strong>בזמן קבוע</strong> (<code>hmac.compare_digest</code>, <code>crypto.timingSafeEqual</code>). <code>==</code> רגיל עוצר בהבדל הראשון, והזמן שלקח לו מדליף כמה היה נכון.</li>
<li>הוסף <strong>timestamp</strong> ודחה ישנים, כאן אחרי 300 שניות. אחרת מישהו יכול להקליט בקשה תקינה ולשלוח אותה שוב (התקפת replay). בזמן rotation קבל <strong>שני סודות פעילים</strong>.</li>
<li>אל תמציא MAC משלך בצורת <code>SHA256(secret + message)</code>. הוא חשוף להתקפת length-extension, ו-HMAC תוכנן כדי להימנע ממנה.</li>
</ul>
<p>ל-HMAC יש מגבלה אחת: מי שיכול לאמת יכול גם לחתום. אם הרבה גורמים צריכים לאמת, או שצריך הוכחה מול צד שלישי, השתמש בחתימה דיגיטלית כמו Ed25519.</p>
<p>נשארה שאלה אחת על כל טביעות האצבע האלה. האם שני דברים שונים יכולים לקבל את אותה אחת?</p>`
      }
    },
    {
      h: { en: "How long is long enough? The birthday paradox", he: "כמה ארוך זה מספיק? פרדוקס יום ההולדת" },
      body: {
        en: `<p>They can, and sooner than you'd guess. In a room of 23 people there's a 50% chance that two share a birthday, because you compare every pair and not one person with the rest. For the same reason, a hash of n bits gives its first collision after about <strong>2^(n/2)</strong> random inputs, and not after 2^n:</p>
<pre>p(collision) ≈ k² / (2 · 2^n)     k = number of items
32-bit  hash: 50% at ~77,000 items   (CRC32 as an ID = bad)
64-bit  hash: 50% at ~5.1 billion
128-bit (UUID v4, 122 random bits):
        1 billion IDs/sec for 85 years -&gt; ~50%
256-bit (SHA-256): 2^128 work -&gt; infeasible</pre>
<p>With 32 bits, 77,000 items are enough for an even chance. With 256 bits it won't happen by accident. So a short hash is fine for <em>sharding</em>, where collisions are expected, and wrong for <em>identity</em>.</p>
<p>Two structures build on this difference. A <strong>Bloom filter</strong> sets bits in an array with k hash functions and answers "definitely not present" or "maybe present". Cassandra and RocksDB use it to skip disk reads, and ~10 bits per item give ~1% false positives. <strong>Consistent hashing</strong> maps keys to nodes so that adding a node moves only ~1/N of the keys. You can build one in the <a href="#/interview/code/consistent-hashing">coding problem</a>.</p>
<p>Back to payment 881. A plain hash would have proved only that the body matches the hash, and anyone can make such a pair. An HMAC over the raw body and a timestamp proves that it came from someone who holds the secret, recently. The question to keep: am I afraid of noise, of a change, or of a forgery?</p>
<p>The same signatures protect your builds in <a href="#/lesson/staff-supply-chain">supply chain security</a>, and the password row of the table gets its full explanation in <a href="#/lesson/pr-auth">authentication and authorization</a>.</p>`,
        he: `<p>כן, ומוקדם ממה שהיית מנחש. בחדר עם 23 אנשים יש סיכוי של 50% ששניים חולקים יום הולדת, כי משווים כל זוג ולא אדם אחד מול השאר. מאותה סיבה, hash של n ביט נותן התנגשות ראשונה אחרי בערך <strong>2^(n/2)</strong> קלטים אקראיים, ולא אחרי 2^n:</p>
<pre>p(collision) ≈ k² / (2 · 2^n)     k = number of items
32-bit  hash: 50% at ~77,000 items   (CRC32 as an ID = bad)
64-bit  hash: 50% at ~5.1 billion
128-bit (UUID v4, 122 random bits):
        1 billion IDs/sec for 85 years -&gt; ~50%
256-bit (SHA-256): 2^128 work -&gt; infeasible</pre>
<p>עם 32 ביט, מספיקים 77,000 פריטים לסיכוי של חצי. עם 256 ביט זה לא יקרה במקרה. לכן hash קצר בסדר ל-<em>sharding</em>, שבו התנגשויות צפויות, ולא מתאים ל<em>זהות</em>.</p>
<p>שני מבנים נבנים על ההבדל הזה. <strong>Bloom filter</strong> מדליק ביטים במערך בעזרת k פונקציות hash, ועונה "בטוח לא קיים" או "אולי קיים". Cassandra ו-RocksDB משתמשים בו כדי לחסוך קריאות מהדיסק, ובערך 10 ביט לפריט נותנים בערך 1% של false positives. השיטה <strong>Consistent hashing</strong> ממפה מפתחות ל-nodes כך שהוספת node מזיזה רק ~1/N מהמפתחות. אפשר לבנות אחד ב<a href="#/interview/code/consistent-hashing">בעיית הקוד</a>.</p>
<p>נחזור לתשלום 881. עם hash רגיל היינו מוכיחים רק שה-body תואם ל-hash, וכל אחד יכול לייצר זוג כזה. HMAC על ה-body הגולמי ועל timestamp מוכיח שההודעה הגיעה ממי שמחזיק בסוד, ולאחרונה. השאלה שכדאי לשמור: אני חושש מרעש, משינוי או מזיוף?</p>
<p>אותן חתימות מגנות על ה-builds שלך בשיעור על <a href="#/lesson/staff-supply-chain">אבטחת supply chain</a>, והשורה של הסיסמאות בטבלה מוסברת במלואה בשיעור על <a href="#/lesson/pr-auth">אימות והרשאות</a>.</p>`
      }
    }
  ],
  diagram: `accident?  -> checksum / CRC32        (no key)
fingerprint? -> SHA-256 / BLAKE3        (no key, trusted digest)
who sent it (shared secret)? -> HMAC-SHA256
who signed it (anyone verifies)? -> Ed25519 / RSA signature
keep it secret? -> AES-GCM encryption
store a password? -> argon2id (slow + salt)`,
  handsOn: [
    { cmd: "echo -n hello | sha256sum; echo -n hellp | sha256sum", what: { en: "See the avalanche effect: one letter changes the entire digest.", he: "רואים את אפקט המפולת: אות אחת משנה את כל ה-digest." } },
    { cmd: "echo -n '1700000000.{\"id\":1}' | openssl dgst -sha256 -hmac 'whsec_test'", what: { en: "Compute an HMAC-SHA256 webhook signature by hand.", he: "מחשבים חתימת webhook של HMAC-SHA256 ידנית." } },
    { cmd: "docker buildx imagetools inspect nginx:1.27 | head -5", what: { en: "Get the immutable sha256 digest behind a mutable tag — pin that in production.", he: "מקבלים את ה-digest הבלתי משתנה מאחורי tag משתנה — אותו מצמידים בפרודקשן." } },
    { cmd: "git cat-file -p HEAD && git rev-parse HEAD^{tree}", what: { en: "Explore Git's content-addressed Merkle structure: commit → tree hashes.", he: "חוקרים את מבנה ה-Merkle של Git לפי תוכן: commit ← hashes של tree." } }
  ],
  mnemonic: {
    en: "\"Count the boxes (checksum), fingerprint the goods (hash), seal with our stamp (HMAC), notarize (signature), lock the truck (encryption).\"",
    he: "\"סופרים קרטונים (checksum), טביעת אצבע לסחורה (hash), חותם משותף (HMAC), נוטריון (חתימה), נועלים את המשאית (הצפנה).\""
  },
  pitfalls: [
    { en: "Using MD5/SHA-1 or CRC32 where an attacker can craft input — collisions are cheap.", he: "שימוש ב-MD5/SHA-1 או CRC32 איפה שתוקף יכול לבנות קלט — התנגשויות זולות." },
    { en: "Comparing signatures with == — timing side channel; use constant-time compare.", he: "השוואת חתימות עם == — ערוץ צד של זמן; משתמשים בהשוואה בזמן קבוע." },
    { en: "Verifying a webhook HMAC over re-serialized JSON instead of the raw body — valid signatures fail randomly.", he: "אימות HMAC של webhook על JSON שעבר serialization מחדש במקום הגוף הגולמי — חתימות תקינות נכשלות אקראית." },
    { en: "Publishing the checksum on the same compromised server as the file — sign releases (cosign, GPG) instead.", he: "פרסום ה-checksum על אותו שרת פרוץ של הקובץ — חותמים על releases (cosign, GPG) במקום." }
  ],
  interview: [
    {
      q: { en: "How do two replicas with 1 billion keys find which keys differ without sending everything?", he: "איך שני replicas עם מיליארד מפתחות מוצאים אילו מפתחות שונים בלי לשלוח הכול?" },
      a: { en: "Build a Merkle tree over key ranges on each replica. Exchange root hashes; if equal, done. Otherwise recurse only into child ranges whose hashes differ, and finally stream just the differing leaves. Bandwidth is proportional to the differences × log(n). Cassandra repair and Amazon's Dynamo design use this.", he: "בונים Merkle tree על טווחי מפתחות בכל replica. מחליפים hashes של השורש; אם שווים — סיימנו. אחרת יורדים רקורסיבית רק לטווחים שה-hashes שלהם שונים, ולבסוף מזרימים רק את העלים השונים. רוחב הפס פרופורציונלי להבדלים × log(n). כך עובדים Cassandra repair והתכנון של Dynamo מבית Amazon." }
    },
    {
      q: { en: "HMAC vs digital signature for webhooks — when each?", he: "HMAC מול חתימה דיגיטלית ל-webhooks — מתי כל אחד?" },
      a: { en: "HMAC when sender and each receiver share a per-endpoint secret: fast and simple (Stripe, GitHub). Signatures (Ed25519) when many parties must verify without being able to forge, or when you don't want to distribute secrets — receivers fetch your public key (JWKS). Signatures also give non-repudiation.", he: "HMAC כשהשולח וכל מקבל חולקים סוד לכל endpoint: מהיר ופשוט (Stripe, GitHub). חתימות (Ed25519) כשהרבה צדדים צריכים לאמת בלי יכולת לזייף, או כשלא רוצים להפיץ סודות — המקבלים מושכים את המפתח הציבורי (JWKS). חתימות נותנות גם אי-התכחשות." }
    }
  ],
  quiz: [
    {
      q: { en: "Which detects accidental corruption but NOT deliberate tampering?", he: "מה מזהה השחתה מקרית אבל לא שינוי זדוני?" },
      options: [
        { en: "HMAC-SHA256", he: "HMAC-SHA256" },
        { en: "CRC32", he: "CRC32" },
        { en: "Ed25519 signature", he: "חתימת Ed25519" },
        { en: "AES-GCM", he: "AES-GCM" }
      ],
      answer: 1,
      explain: { en: "Anyone can recompute a CRC after modifying data.", he: "כל אחד יכול לחשב מחדש CRC אחרי שינוי המידע." }
    },
    {
      q: { en: "Roughly how many random 32-bit hashes before a 50% chance of collision?", he: "בערך כמה hashes אקראיים של 32 ביט עד סיכוי של 50% להתנגשות?" },
      options: [
        { en: "~77,000", he: "~77,000" },
        { en: "~4 billion", he: "~4 מיליארד" },
        { en: "~2 billion", he: "~2 מיליארד" },
        { en: "32", he: "32" }
      ],
      answer: 0,
      explain: { en: "Birthday bound ≈ 1.18 · 2^16 ≈ 77k.", he: "חסם יום ההולדת ≈ 1.18 · 2^16 ≈ 77 אלף." }
    },
    {
      q: { en: "Why use hmac.compare_digest instead of ==?", he: "למה hmac.compare_digest ולא ==?" },
      options: [
        { en: "It's faster", he: "הוא מהיר יותר" },
        { en: "Constant time, so no timing leak", he: "זמן קבוע, אז אין דליפת זמן" },
        { en: "It supports Unicode", he: "הוא תומך ב-Unicode" },
        { en: "It decrypts the signature", he: "הוא מפענח את החתימה" }
      ],
      answer: 1,
      explain: { en: "== returns early at the first mismatch, revealing how many bytes matched.", he: "== חוזר מוקדם באי-ההתאמה הראשונה וחושף כמה בתים תאמו." }
    },
    {
      q: { en: "What lets replicas find differences by comparing a single root hash?", he: "מה מאפשר ל-replicas למצוא הבדלים ע\"י השוואת hash שורש אחד?" },
      options: [
        { en: "Bloom filter", he: "Bloom filter" },
        { en: "Merkle tree", he: "Merkle tree" },
        { en: "CRC32", he: "CRC32" },
        { en: "Consistent hashing", he: "Consistent hashing" }
      ],
      answer: 1,
      explain: { en: "A Merkle tree's root summarizes all data; mismatches are localized by descending.", he: "השורש של Merkle tree מסכם את כל המידע; ההבדלים ממוקמים ע\"י ירידה בעץ." }
    }
  ],
  related: ["infra-data-structures", "staff-supply-chain", "pr-auth", "pr-integration-styles", "pr-bitwise"]
});

/* ------------------------------------------------------------------ */
INFRA.lessons.push({
  id: "pr-bitwise",
  track: "principal",
  order: 78,
  icon: "🔢",
  level: 2,
  minutes: 13,
  title: { en: "Bitwise Operations: Masks, Flags, CIDR and Bitmaps", he: "פעולות Bitwise: Masks, Flags, CIDR ו-Bitmaps" },
  tldr: {
    en: "AND keeps, OR sets, XOR flips, NOT inverts, shifts multiply/divide by 2. With those five you read Unix permissions, compute subnets, pack IDs, count daily active users in a few MB, and build Bloom filters.",
    he: "AND שומר, OR מדליק, XOR הופך, NOT מהפך הכול, shifts כופלים/מחלקים ב-2. עם החמישה האלה קוראים הרשאות Unix, מחשבים subnets, אורזים IDs, סופרים משתמשים פעילים ביום בכמה MB ובונים Bloom filters."
  },
  intro: {
    en: `<p>You open a file you need to understand and meet <code>(id &gt;&gt; 12) &amp; 0x3FF</code>. The same week a pod can't reach a database, and the question is whether 10.20.37.130 is inside a certain /20. Then somebody asks how to count daily active users for 100 million people without a huge table.</p>
<p>All three are the same skill, reading a number as a row of bits. There are only a few operators, and you already use them whenever you type <code>chmod 755</code>. By the end you'll be able to read such expressions, compute a subnet by hand, and know when a bitmap is the cheap solution.</p>`,
    he: `<p>אתה פותח קובץ שצריך להבין ופוגש את <code>(id &gt;&gt; 12) &amp; 0x3FF</code>. באותו שבוע Pod לא מצליח להגיע ל-DB, והשאלה היא אם 10.20.37.130 נמצאת בתוך <code>/20</code> מסוים. ואז מישהו שואל איך סופרים משתמשים פעילים ביום עבור 100 מיליון אנשים בלי טבלה ענקית.</p>
<p>שלושתם הם אותה מיומנות: לקרוא מספר כשורה של ביטים. יש רק כמה אופרטורים, ואתה כבר משתמש בהם בכל פעם שאתה כותב <code>chmod 755</code>. בסוף השיעור תדע לקרוא ביטויים כאלה, לחשב subnet ביד, ולזהות מתי bitmap הוא הפתרון הזול.</p>`
  },
  analogy: {
    en: "Think of a row of light switches. OR with a mask is 'turn these lights ON, leave the rest'; AND with a mask is a stencil — only lights under the holes stay as they are, everything else goes dark; XOR is 'flip these switches'. Shifting left is sliding the whole row one place to the left — every value doubles. A subnet mask is a stencil laid over an IP address that keeps only the 'street name' (network) and hides the 'house number' (host).",
    he: "תחשוב על שורה של מתגי אור. OR עם mask זה 'תדליק את האורות האלה, את השאר תשאיר'; AND עם mask זה שבלונה — רק אורות מתחת לחורים נשארים כמו שהם, כל השאר נכבים; XOR זה 'תהפוך את המתגים האלה'. Shift שמאלה זה להזיז את כל השורה מקום אחד שמאלה — כל ערך מוכפל. Subnet mask זה שבלונה על כתובת IP שמשאירה רק את 'שם הרחוב' (network) ומסתירה את 'מספר הבית' (host)."
  },
  sections: [
    {
      h: { en: "A row of switches: AND, OR, XOR and shifts", he: "שורה של מתגים: AND, OR, XOR ו-shifts" },
      body: {
        en: `<p>Three operators compare two numbers bit by bit. AND gives 1 only if both bits are 1, OR if at least one is, and XOR if they differ:</p>
<table>
<tr><th>a</th><th>b</th><th>a AND b</th><th>a OR b</th><th>a XOR b</th></tr>
<tr><td>0</td><td>0</td><td>0</td><td>0</td><td>0</td></tr>
<tr><td>0</td><td>1</td><td>0</td><td>1</td><td>1</td></tr>
<tr><td>1</td><td>0</td><td>0</td><td>1</td><td>1</td></tr>
<tr><td>1</td><td>1</td><td>1</td><td>1</td><td>0</td></tr>
</table>
<p>In practice one side is your data and the other is a <strong>mask</strong>, a number you build to choose which bits to touch. In the sample, look at the mask and guess the result before you read it:</p>
<pre>    1100 1010   (0xCA = 202)
AND 0000 1111   mask low nibble
  = 0000 1010   (10)        keep bits under mask
OR  0001 0000
  = 1101 1010               set bit 4
XOR 1111 1111
  = 0011 0101               flip all 8 bits
x &lt;&lt; 3  = x * 8      x &gt;&gt; 1 = x / 2 (floor)</pre>
<p>AND kept only the bits under the mask, OR switched one on, and XOR flipped them. A shift moves the whole row: each step left doubles the number, and each step right halves it.</p>
<p>Almost everything else is a combination of these. You'll meet the following ones in real code. The mask is usually <code>1 &lt;&lt; k</code>, a single 1 in position k:</p>
<table>
<tr><th>Trick</th><th>Code</th></tr>
<tr><td>Set bit k</td><td><code>x | (1 &lt;&lt; k)</code></td></tr>
<tr><td>Clear bit k</td><td><code>x &amp; ~(1 &lt;&lt; k)</code></td></tr>
<tr><td>Toggle bit k</td><td><code>x ^ (1 &lt;&lt; k)</code></td></tr>
<tr><td>Test bit k</td><td><code>(x &gt;&gt; k) &amp; 1</code></td></tr>
<tr><td>Power of two?</td><td><code>x &gt; 0 &amp;&amp; (x &amp; (x - 1)) == 0</code></td></tr>
<tr><td>Lowest set bit</td><td><code>x &amp; -x</code></td></tr>
<tr><td>Count set bits</td><td><code>popcount(x)</code> / <code>bin(x).count("1")</code></td></tr>
<tr><td>x mod 2^k</td><td><code>x &amp; ((1 &lt;&lt; k) - 1)</code> (ring buffers, hash buckets)</td></tr>
</table>
<p>Where do such masks live in systems you already know?</p>`,
        he: `<p>שלושה אופרטורים משווים שני מספרים ביט אחרי ביט. AND נותן 1 רק אם שני הביטים הם 1. האופרטור OR נותן 1 אם לפחות אחד מהם הוא 1, ו-XOR נותן 1 אם הם שונים:</p>
<table>
<tr><th>a</th><th>b</th><th>a AND b</th><th>a OR b</th><th>a XOR b</th></tr>
<tr><td>0</td><td>0</td><td>0</td><td>0</td><td>0</td></tr>
<tr><td>0</td><td>1</td><td>0</td><td>1</td><td>1</td></tr>
<tr><td>1</td><td>0</td><td>0</td><td>1</td><td>1</td></tr>
<tr><td>1</td><td>1</td><td>1</td><td>1</td><td>0</td></tr>
</table>
<p>בפועל צד אחד הוא המידע שלך והצד השני הוא <strong>mask</strong>, מספר שאתה בונה כדי לבחור באילו ביטים לגעת. בדוגמה, הסתכל על ה-mask ונחש את התוצאה לפני שאתה קורא אותה:</p>
<pre>    1100 1010   (0xCA = 202)
AND 0000 1111   mask low nibble
  = 0000 1010   (10)        keep bits under mask
OR  0001 0000
  = 1101 1010               set bit 4
XOR 1111 1111
  = 0011 0101               flip all 8 bits
x &lt;&lt; 3  = x * 8      x &gt;&gt; 1 = x / 2 (floor)</pre>
<p>AND השאיר רק את הביטים שמתחת ל-mask, הפעולה OR הדליקה אחד, ו-XOR הפכה אותם. shift מזיז את כל השורה: כל צעד שמאלה מכפיל את המספר, וכל צעד ימינה חוצה אותו.</p>
<p>כמעט כל השאר הוא שילוב של אלה. את השילובים הבאים תפגוש בקוד אמיתי. ה-mask הוא בדרך כלל <code>1 &lt;&lt; k</code>, ביט 1 יחיד במקום k:</p>
<table>
<tr><th>טריק</th><th>קוד</th></tr>
<tr><td>הדלקת ביט k</td><td><code>x | (1 &lt;&lt; k)</code></td></tr>
<tr><td>כיבוי ביט k</td><td><code>x &amp; ~(1 &lt;&lt; k)</code></td></tr>
<tr><td>היפוך ביט k</td><td><code>x ^ (1 &lt;&lt; k)</code></td></tr>
<tr><td>בדיקת ביט k</td><td><code>(x &gt;&gt; k) &amp; 1</code></td></tr>
<tr><td>חזקה של 2?</td><td><code>x &gt; 0 &amp;&amp; (x &amp; (x - 1)) == 0</code></td></tr>
<tr><td>הביט הדולק הנמוך</td><td><code>x &amp; -x</code></td></tr>
<tr><td>ספירת ביטים דולקים</td><td><code>popcount(x)</code> / <code>bin(x).count("1")</code></td></tr>
<tr><td>x mod 2^k</td><td><code>x &amp; ((1 &lt;&lt; k) - 1)</code> (ring buffers, hash buckets)</td></tr>
</table>
<p>איפה masks כאלה נמצאים במערכות שאתה כבר מכיר?</p>`
      }
    },
    {
      h: { en: "chmod 755 and other flags", he: "chmod 755 ועוד flags" },
      body: {
        en: `<p>A Unix mode is nine switches in three groups, and an octal digit is exactly three bits. Read each digit as a sum of 4, 2 and 1:</p>
<pre>Unix mode 0755 (octal: 3 bits per digit)
 owner  group  other
  rwx    r-x    r-x
  111    101    101   = 7 5 5
r=4 (100)  w=2 (010)  x=1 (001)

# can group write?   (mode &gt;&gt; 3) &amp; 2   -&gt; 0, no
# chmod g+w           mode | 0o020     -&gt; 0775
# umask 022 clears group/other write:
#   0666 &amp; ~0022 = 0644 for new files</pre>
<p>So 7 is rwx and 5 is r-x. <code>umask</code> is the "clear bits" trick from the table: the bits set in it are removed from every new file. You can pack flags of your own in the same way:</p>
<pre>// Feature/permission flags packed in one integer
const READ = 1 &lt;&lt; 0, WRITE = 1 &lt;&lt; 1,
      DELETE = 1 &lt;&lt; 2, ADMIN = 1 &lt;&lt; 3;
let perms = READ | WRITE;        // 0b0011 = 3
const canDelete = (perms &amp; DELETE) !== 0; // false
perms |= DELETE;                 // grant
perms &amp;= ~WRITE;                 // revoke</pre>
<p>One integer holds four permissions, and checking, granting and revoking are one operation each. You'll see the pattern in many places: TCP flags (SYN=0x02, ACK=0x10, as in <code>tcpdump 'tcp[13] &amp; 2 != 0'</code>), Linux <code>open()</code> flags (<code>O_CREAT|O_EXCL</code>), Discord permission integers, epoll event masks, and CPU affinity (<code>taskset 0x3</code> means CPUs 0 and 1).</p>
<p>The most famous mask of all has its own name: the subnet mask.</p>`,
        he: `<p>הרשאה ב-Unix היא תשעה מתגים בשלוש קבוצות, וספרה אוקטלית היא בדיוק שלושה ביטים. קרא כל ספרה כסכום של 4, של 2 ושל 1:</p>
<pre>Unix mode 0755 (octal: 3 bits per digit)
 owner  group  other
  rwx    r-x    r-x
  111    101    101   = 7 5 5
r=4 (100)  w=2 (010)  x=1 (001)

# can group write?   (mode &gt;&gt; 3) &amp; 2   -&gt; 0, no
# chmod g+w           mode | 0o020     -&gt; 0775
# umask 022 clears group/other write:
#   0666 &amp; ~0022 = 0644 for new files</pre>
<p>לכן 7 הוא <code>rwx</code>, והספרה 5 היא <code>r-x</code>. הערך <code>umask</code> הוא טריק "כיבוי ביט" מהטבלה: הביטים שדולקים בו מוסרים מכל קובץ חדש. אפשר לארוז flags משלך באותה דרך:</p>
<pre>// Feature/permission flags packed in one integer
const READ = 1 &lt;&lt; 0, WRITE = 1 &lt;&lt; 1,
      DELETE = 1 &lt;&lt; 2, ADMIN = 1 &lt;&lt; 3;
let perms = READ | WRITE;        // 0b0011 = 3
const canDelete = (perms &amp; DELETE) !== 0; // false
perms |= DELETE;                 // grant
perms &amp;= ~WRITE;                 // revoke</pre>
<p>מספר אחד מחזיק ארבע הרשאות, ובדיקה, הענקה ושלילה הן פעולה אחת כל אחת. תראה את התבנית בהרבה מקומות: דגלי TCP (SYN=0x02, ACK=0x10, כמו ב-<code>tcpdump 'tcp[13] &amp; 2 != 0'</code>), דגלי <code>open()</code> ב-Linux (<code>O_CREAT|O_EXCL</code>), מספרי ההרשאות של Discord, ה-event masks של epoll, ו-CPU affinity (הפקודה <code>taskset 0x3</code> בוחרת את CPU 0 ואת CPU 1).</p>
<p>ל-mask המפורסם מכולם יש שם משלו: subnet mask.</p>`
      }
    },
    {
      h: { en: "Is 10.20.37.130 in that subnet?", he: "האם 10.20.37.130 נמצאת ב-subnet הזה?" },
      body: {
        en: `<p>An IPv4 address is a 32-bit number, and <code>/20</code> means "the first 20 bits are the network". The mask has 1 in those positions, so one AND gives you the network address. Watch the third octet, where the border falls in the middle:</p>
<pre>IP      10.20.37.130  = 00001010.00010100.00100101.10000010
/20 mask 255.255.240.0 = 11111111.11111111.11110000.00000000
network = IP AND mask  = 10.20.32.0
broadcast = network OR ~mask = 10.20.47.255
hosts = 2^(32-20) = 4096 addresses (AWS keeps 5 per subnet)

same subnet?  (ipA &amp; mask) == (ipB &amp; mask)</pre>
<p>37 is <code>0010 0101</code>. The mask keeps the four left bits, and <code>0010 0000</code> is 32. So the network runs from 10.20.32.0 to 10.20.47.255, and the address is inside. The last line answers the question for any two addresses: same masked value, same subnet.</p>
<p>Python has a library for this, and the second half of the sample does the same by hand:</p>
<pre># Python
import ipaddress
n = ipaddress.ip_network("10.20.37.130/20", strict=False)
print(n, n.num_addresses)   # 10.20.32.0/20 4096
# by hand
ip = int(ipaddress.IPv4Address("10.20.37.130"))
mask = (0xFFFFFFFF &lt;&lt; (32 - 20)) &amp; 0xFFFFFFFF
print(ipaddress.IPv4Address(ip &amp; mask))  # 10.20.32.0</pre>
<p>Routers use the same test for longest-prefix match: of all the routes whose (prefix, mask) matches the address, the one with the most leading bits wins.</p>
<p>So far a number held a few flags. What if it held a million?</p>`,
        he: `<p>כתובת IPv4 היא מספר של 32 ביט, ו-<code>/20</code> אומר "20 הביטים הראשונים הם הרשת". ב-mask יש 1 במקומות האלה, ולכן AND אחד נותן את כתובת הרשת. עקוב אחרי האוקטט השלישי, ששם הגבול נופל באמצע:</p>
<pre>IP      10.20.37.130  = 00001010.00010100.00100101.10000010
/20 mask 255.255.240.0 = 11111111.11111111.11110000.00000000
network = IP AND mask  = 10.20.32.0
broadcast = network OR ~mask = 10.20.47.255
hosts = 2^(32-20) = 4096 addresses (AWS keeps 5 per subnet)

same subnet?  (ipA &amp; mask) == (ipB &amp; mask)</pre>
<p>37 הוא <code>0010 0101</code>. ה-mask משאיר את ארבעת הביטים השמאליים, ו-<code>0010 0000</code> הוא 32. לכן הרשת מתחילה ב-10.20.32.0 ונגמרת ב-10.20.47.255, והכתובת בפנים. השורה האחרונה עונה על השאלה לכל שתי כתובות: אותו ערך אחרי ה-mask, אותו subnet.</p>
<p>ל-Python יש ספרייה לזה, והחצי השני של הדוגמה עושה אותו דבר ביד:</p>
<pre># Python
import ipaddress
n = ipaddress.ip_network("10.20.37.130/20", strict=False)
print(n, n.num_addresses)   # 10.20.32.0/20 4096
# by hand
ip = int(ipaddress.IPv4Address("10.20.37.130"))
mask = (0xFFFFFFFF &lt;&lt; (32 - 20)) &amp; 0xFFFFFFFF
print(ipaddress.IPv4Address(ip &amp; mask))  # 10.20.32.0</pre>
<p>נתבים משתמשים באותה בדיקה בשביל longest-prefix match: מכל ה-routes שה-(prefix, mask) שלהם מתאים לכתובת, מנצח זה שתואם הכי הרבה ביטים מובילים.</p>
<p>עד עכשיו מספר החזיק כמה flags. ומה אם הוא יחזיק מיליון?</p>`
      }
    },
    {
      h: { en: "One bit per user: bitmaps, Bloom filters and packed IDs", he: "ביט אחד למשתמש: bitmaps, Bloom filters ו-IDs ארוזים" },
      body: {
        en: `<p>To count active users you need one yes-or-no answer per user per day, and that's one bit. Use the user's id as the position in a long row of bits. Look at the size in the last line:</p>
<pre># Daily active users with a Redis bitmap
SETBIT dau:2026-11-13 4815162 1     # user id = bit offset
BITCOUNT dau:2026-11-13             # -&gt; 1,204,331
# active on BOTH days:
BITOP AND both dau:2026-11-12 dau:2026-11-13
BITCOUNT both
# 100M users = 100M bits = 12.5 MB per day</pre>
<p>12.5 MB for 100M users, and "active on both days" is a single AND. The same idea appears in several forms:</p>
<ul>
<li><strong>Bitmap indexes</strong> (ClickHouse, Druid, Roaring bitmaps in Elasticsearch/Lucene) answer "country=IL AND plan=pro" with one AND over compressed bitsets.</li>
<li>A <strong>Bloom filter</strong> has m bits and k hash functions. Adding an item sets k bits, and checking asks if all k are set. With 10 bits per item and k=7 you get ≈ 1% false positives, and never a false negative.</li>
<li><strong>Packed IDs</strong> put several fields in one number. A Snowflake is <code>(ms &lt;&lt; 22) | (worker &lt;&lt; 12) | seq</code>, and <code>worker = (id &gt;&gt; 12) &amp; 0x3FF</code> takes the worker out: shift the field to the right edge, then keep 10 bits. That's the line from the opening.</li>
<li><strong>XOR</strong> cancels itself: <code>a ^ a = 0</code> and <code>a ^ 0 = a</code>. XOR a list of numbers and only the one without a pair remains. RAID 5 parity is the XOR of the data blocks, so a lost block is the XOR of the rest.</li>
</ul>
<p>All of this is simple on paper. In real languages the number of bits is limited, and one of them may be a sign.</p>`,
        he: `<p>כדי לספור משתמשים פעילים צריך תשובה אחת של כן או לא לכל משתמש ליום, וזה ביט אחד. השתמש ב-id של המשתמש בתור המיקום בשורה ארוכה של ביטים. הסתכל על הגודל בשורה האחרונה:</p>
<pre># Daily active users with a Redis bitmap
SETBIT dau:2026-11-13 4815162 1     # user id = bit offset
BITCOUNT dau:2026-11-13             # -&gt; 1,204,331
# active on BOTH days:
BITOP AND both dau:2026-11-12 dau:2026-11-13
BITCOUNT both
# 100M users = 100M bits = 12.5 MB per day</pre>
<p>12.5 MB ל-100M משתמשים, ו"פעיל בשני הימים" הוא AND אחד. אותו רעיון מופיע בכמה צורות:</p>
<ul>
<li><strong>Bitmap indexes</strong> (ClickHouse, Druid, ו-Roaring bitmaps ב-Elasticsearch/Lucene) עונים על "country=IL AND plan=pro" עם AND אחד על bitsets דחוסים.</li>
<li>ל-<strong>Bloom filter</strong> יש m ביטים ו-k פונקציות hash. הוספה מדליקה k ביטים, ובדיקה שואלת אם כל ה-k דולקים. עם 10 ביט לפריט ועם k=7 מקבלים ≈ 1% של false positives, ואף פעם לא false negative.</li>
<li><strong>IDs ארוזים</strong> שמים כמה שדות במספר אחד. Snowflake הוא <code>(ms &lt;&lt; 22) | (worker &lt;&lt; 12) | seq</code>, והביטוי <code>worker = (id &gt;&gt; 12) &amp; 0x3FF</code> מוציא ממנו את ה-worker: מזיזים את השדה לקצה הימני, ואז משאירים 10 ביטים. זו השורה מהפתיחה.</li>
<li><strong>XOR</strong> מבטל את עצמו: <code>a ^ a = 0</code> וגם <code>a ^ 0 = a</code>. עשה XOR לרשימת מספרים ויישאר רק זה שאין לו זוג. ה-parity של RAID 5 הוא XOR של בלוקי המידע, ולכן בלוק שאבד הוא XOR של השאר.</li>
</ul>
<p>על הנייר כל זה פשוט. בשפות אמיתיות מספר הביטים מוגבל, ואחד מהם יכול להיות סימן.</p>`
      }
    },
    {
      h: { en: "Where it bites: signs, byte order and JavaScript", he: "איפה זה נושך: סימן, סדר בתים ו-JavaScript" },
      body: {
        en: `<p>Negative numbers are stored as <strong>two's complement</strong>: <code>-x = ~x + 1</code>. So in 8 bits 127 + 1 = -128. An int32 that counts bytes overflows at 2 GiB, a classic bug in file sizes and metrics. A right shift must also decide what to do with the sign. <code>-8 &gt;&gt; 1 = -4</code> keeps it (arithmetic shift), while <code>-8 &gt;&gt;&gt; 1</code> in JS and Java treats it as an ordinary bit and gives 2147483644 (logical shift).</p>
<p><strong>Endianness</strong> is the order of the bytes. x86 and (usually) ARM are little-endian and store <code>0x12345678</code> as <code>78 56 34 12</code>, while network byte order is big-endian. When you read a binary protocol, say which one you mean: <code>htonl/ntohl</code>, <code>struct.pack("!I")</code>, or <code>DataView</code> with explicit endianness.</p>
<p><strong>JavaScript</strong> converts to <strong>signed 32-bit</strong> before every bitwise operation: <code>(2**32 | 0) === 0</code> and <code>(0xFFFFFFFF | 0) === -1</code>. Use <code>&gt;&gt;&gt; 0</code> for an unsigned result, and <code>BigInt</code> (<code>1n &lt;&lt; 40n</code>) for 64-bit IDs. <strong>Python</strong> has the opposite surprise: its integers have no fixed width, so <code>~5 == -6</code>, and you mask with <code>&amp; 0xFFFFFFFF</code> to imitate 32 bits.</p>
<blockquote>⚠️ Production tip: A 64-bit Snowflake ID sent as a JSON number loses precision in JavaScript beyond 2^53. Twitter's API returns <code>id_str</code> for exactly this reason. Send big IDs as strings.</blockquote>
<p>Now the three tasks from the opening are one line each: shift and mask, AND with the subnet mask, one bit per user. When you meet the next strange expression, write the bits on paper and ask which ones the mask keeps.</p>
<p>To practise subnets, continue with <a href="#/lesson/net-ip-cidr">IP and CIDR</a>. For what a packed ID gives a database, read <a href="#/lesson/pr-ids-pagination">IDs and pagination</a>.</p>`,
        he: `<p>מספרים שליליים נשמרים בשיטת <strong>two's complement</strong>: <code>-x = ~x + 1</code>. לכן ב-8 ביט <code>127 + 1 = -128</code>. מונה בתים מסוג int32 גולש ב-2 GiB, באג קלאסי בגדלי קבצים ובמדדים. גם shift ימינה צריך להחליט מה לעשות עם הסימן. <code>-8 &gt;&gt; 1 = -4</code> שומר אותו (shift אריתמטי), ואילו <code>-8 &gt;&gt;&gt; 1</code> ב-JS וב-Java מתייחס אליו כביט רגיל ונותן 2147483644 (shift לוגי).</p>
<p><strong>Endianness</strong> הוא סדר הבתים. x86 וגם ARM (בדרך כלל) הם little-endian ושומרים את <code>0x12345678</code> בתור <code>78 56 34 12</code>, ואילו network byte order הוא big-endian. כשאתה קורא פרוטוקול בינארי, ציין למה אתה מתכוון: <code>htonl/ntohl</code>, <code>struct.pack("!I")</code>, או <code>DataView</code> עם endianness מפורש.</p>
<p><strong>JavaScript</strong> ממירה ל-<strong>32 ביט עם סימן</strong> לפני כל פעולת bitwise: <code>(2**32 | 0) === 0</code> וגם <code>(0xFFFFFFFF | 0) === -1</code>. השתמש ב-<code>&gt;&gt;&gt; 0</code> לתוצאה בלי סימן, וב-<code>BigInt</code> (<code>1n &lt;&lt; 40n</code>) בשביל IDs של 64 ביט. ב-<strong>Python</strong> ההפתעה הפוכה: למספרים אין רוחב קבוע, ולכן <code>~5 == -6</code>, וכדי לדמות 32 ביט עושים mask עם <code>&amp; 0xFFFFFFFF</code>.</p>
<blockquote>⚠️ טיפ לפרודקשן: Snowflake ID של 64 ביט שנשלח כמספר ב-JSON מאבד דיוק ב-JavaScript מעבר ל-2^53. ה-API של Twitter מחזיר <code>id_str</code> בדיוק בגלל זה. שלח IDs גדולים כמחרוזות.</blockquote>
<p>עכשיו כל אחת משלוש המשימות מהפתיחה היא שורה אחת: shift ו-mask, פעולת AND עם ה-subnet mask, וביט אחד למשתמש. כשתפגוש את הביטוי המוזר הבא, כתוב את הביטים על דף ושאל אילו מהם ה-mask משאיר.</p>
<p>כדי לתרגל subnets, המשך לשיעור על <a href="#/lesson/net-ip-cidr">IP ו-CIDR</a>. כדי לראות מה ID ארוז נותן ל-DB, קרא על <a href="#/lesson/pr-ids-pagination">מזהים ו-pagination</a>.</p>`
      }
    }
  ],
  diagram: `IP    00001010.00010100.0010|0101.10000010   10.20.37.130
mask  11111111.11111111.1111|0000.00000000   /20
AND   00001010.00010100.0010|0000.00000000   10.20.32.0  (network)
      <------ network ------>|<-- host -->

Snowflake: [0][41 bits time][10 worker][12 seq]
           id >> 22 = time;  (id >> 12) & 0x3FF = worker`,
  handsOn: [
    { cmd: "python -c \"x=0b1100_1010;print(bin(x&0x0F),bin(x|0x10),bin(x^0xFF),x&(x-1)==0)\"", what: { en: "Try AND/OR/XOR masks and the power-of-two test.", he: "מנסים masks של AND/OR/XOR ואת בדיקת חזקת ה-2." } },
    { cmd: "python -c \"import ipaddress as i;n=i.ip_network('10.20.37.130/20',strict=False);print(n,n.netmask,n.broadcast_address,n.num_addresses)\"", what: { en: "Compute network, mask, broadcast and size of a CIDR block.", he: "מחשבים network, mask, broadcast וגודל של בלוק CIDR." } },
    { cmd: "redis-cli SETBIT dau:today 42 1 && redis-cli BITCOUNT dau:today", what: { en: "Track daily active users with one bit per user.", he: "עוקבים אחרי משתמשים פעילים ביום עם ביט אחד למשתמש." } },
    { cmd: "node -e \"console.log(2**32|0, 0xFFFFFFFF|0, -8>>>1, 2**53+1)\"", what: { en: "See JavaScript's 32-bit signed bitwise and 2^53 precision gotchas.", he: "רואים את ה-gotchas של JavaScript: bitwise של 32 ביט עם סימן ודיוק 2^53." } }
  ],
  mnemonic: {
    en: "\"AND = stencil, OR = switch on, XOR = flip, shift = ×2. Mask the IP, keep the street.\"",
    he: "\"AND = שבלונה, OR = הדלקה, XOR = היפוך, shift = ×2. עושים mask ל-IP, נשאר הרחוב.\""
  },
  pitfalls: [
    { en: "Using JS bitwise operators on numbers above 2^31 — silently truncated to signed 32-bit.", he: "שימוש באופרטורי bitwise של JS על מספרים מעל 2^31 — נחתכים בשקט ל-32 ביט עם סימן." },
    { en: "Reading binary protocols without specifying endianness — works on your laptop, garbage across platforms.", he: "קריאת פרוטוקולים בינאריים בלי לציין endianness — עובד על הלפטופ, זבל בין פלטפורמות." },
    { en: "Operator precedence: in C and JS, x & 1 == 0 parses as x & (1 == 0) (Python reads it the way you meant). Always parenthesize.", he: "קדימות אופרטורים: ב-C/JS, x & 1 == 0 מתפרש כ-x & (1 == 0) — תמיד שמים סוגריים." }
  ],
  interview: [
    {
      q: { en: "Count users active on 30 consecutive days among 200M users, cheaply.", he: "לספור משתמשים שפעילים 30 ימים ברצף מתוך 200M משתמשים, בזול." },
      a: { en: "One bitmap per day (200M bits = 25 MB, compressed much smaller with Roaring). AND the 30 bitmaps and popcount the result. Redis BITOP AND + BITCOUNT, or Roaring bitmaps in ClickHouse. O(N/64) word operations per day — milliseconds.", he: "Bitmap לכל יום (200M ביט = 25 MB, דחוס הרבה פחות עם Roaring). עושים AND ל-30 ה-bitmaps ו-popcount לתוצאה. Redis BITOP AND + BITCOUNT, או Roaring bitmaps ב-ClickHouse. O(N/64) פעולות מילה ליום — מילישניות." }
    },
    {
      q: { en: "How do you check whether two IPs are in the same subnet?", he: "איך בודקים אם שתי כתובות IP באותו subnet?" },
      a: { en: "Convert both to 32-bit integers, build the mask from the prefix length ((0xFFFFFFFF &lt;&lt; (32 - p)) & 0xFFFFFFFF), and compare (a & mask) == (b & mask).", he: "ממירים את שתיהן למספרים של 32 ביט, בונים mask מאורך ה-prefix ((0xFFFFFFFF &lt;&lt; (32 - p)) & 0xFFFFFFFF), ומשווים (a & mask) == (b & mask)." }
    }
  ],
  quiz: [
    {
      q: { en: "What does (x & (x - 1)) == 0 (with x > 0) test?", he: "מה בודק (x & (x - 1)) == 0 (עם x > 0)?" },
      options: [
        { en: "x is even", he: "x זוגי" },
        { en: "x is a power of two", he: "x חזקה של 2" },
        { en: "x is prime", he: "x ראשוני" },
        { en: "x is negative", he: "x שלילי" }
      ],
      answer: 1,
      explain: { en: "x-1 flips the single set bit and everything below it; AND is zero only if there was exactly one set bit.", he: "x-1 הופך את הביט הדולק היחיד ואת כל מה שמתחתיו; ה-AND יוצא אפס רק אם היה בדיוק ביט דולק אחד." }
    },
    {
      q: { en: "Network address of 10.20.37.130/20?", he: "כתובת ה-network של 10.20.37.130/20?" },
      options: [
        { en: "10.20.37.0", he: "10.20.37.0" },
        { en: "10.20.32.0", he: "10.20.32.0" },
        { en: "10.20.0.0", he: "10.20.0.0" },
        { en: "10.20.36.0", he: "10.20.36.0" }
      ],
      answer: 1,
      explain: { en: "37 = 0010 0101; the /20 mask keeps the top 4 bits of the 3rd octet: 0010 0000 = 32.", he: "37 = 0010 0101; mask של /20 שומר את 4 הביטים העליונים של האוקטט השלישי: 0010 0000 = 32." }
    },
    {
      q: { en: "Unix mode 0640 means…", he: "הרשאה 0640 ב-Unix פירושה…" },
      options: [
        { en: "owner rw, group r, other none", he: "owner rw, group r, other כלום" },
        { en: "owner rwx, group r, other none", he: "owner rwx, group r, other כלום" },
        { en: "owner r, group rw, other none", he: "owner r, group rw, other כלום" },
        { en: "everyone read", he: "כולם קוראים" }
      ],
      answer: 0,
      explain: { en: "6 = 4+2 = rw, 4 = r, 0 = nothing.", he: "6 = 4+2 = rw, 4 = r, 0 = כלום." }
    },
    {
      q: { en: "In JavaScript, what is 0xFFFFFFFF | 0?", he: "ב-JavaScript, מה זה 0xFFFFFFFF | 0?" },
      options: [
        { en: "4294967295", he: "4294967295" },
        { en: "-1", he: "-1" },
        { en: "0", he: "0" },
        { en: "NaN", he: "NaN" }
      ],
      answer: 1,
      explain: { en: "Bitwise ops coerce to signed 32-bit; all ones = -1 in two's complement.", he: "פעולות bitwise ממירות ל-32 ביט עם סימן; כל הביטים דולקים = -1 ב-two's complement." }
    }
  ],
  related: ["net-ip-cidr", "pr-ids-pagination", "pr-checksums-hashing", "linux-permissions-users", "infra-data-structures"]
});

/* ------------------------------------------------------------------ */
INFRA.lessons.push({
  id: "pr-encoding-serialization",
  track: "principal",
  order: 79,
  icon: "🔤",
  level: 2,
  minutes: 14,
  title: { en: "Encoding & Serialization: UTF-8, Base64, JSON vs Protobuf, Floats", he: "Encoding ו-Serialization: UTF-8, Base64, JSON מול Protobuf, Floats" },
  tldr: {
    en: "Bytes are not text until you name the encoding (use UTF-8 everywhere); Base64 is for carrying bytes through text channels, not security; choose JSON for humans and Protobuf/Avro for schemas and speed; never store money in floats.",
    he: "בתים הם לא טקסט עד שקובעים encoding (UTF-8 בכל מקום); Base64 נועד להעביר בתים בערוצי טקסט, לא לאבטחה; JSON לבני אדם ו-Protobuf/Avro בשביל schemas ומהירות; לעולם לא שומרים כסף ב-float."
  },
  intro: {
    en: `<p>A customer named שלום opens an account, and your email greets them with <code>×©×œ×•×</code>. The same day an order with id 1234567890123456789 can't be found, because the browser asked for 1234567890123456800. And finance reports that the monthly total is off by a few cents.</p>
<p>Nothing was hacked and nothing crashed. In all three, one side wrote bytes and the other side read them by different rules. By the end you'll be able to find where text broke, know what Base64 does and doesn't do, choose between JSON and Protobuf, and store money so that it adds up.</p>`,
    he: `<p>לקוח בשם שלום פותח חשבון, והמייל שלך מברך אותו בתור <code>×©×œ×•×</code>. באותו יום אי אפשר למצוא הזמנה עם מזהה <code>1234567890123456789</code>, כי הדפדפן ביקש את <code>1234567890123456800</code>. ומחלקת הכספים מדווחת שהסכום החודשי סוטה בכמה סנטים.</p>
<p>אף אחד לא פרץ, ושום דבר לא קרס. בשלושת המקרים צד אחד כתב בתים והצד השני קרא אותם לפי כללים אחרים. בסוף השיעור תדע למצוא איפה הטקסט נשבר, מה Base64 עושה ומה לא, איך לבחור בין JSON ל-Protobuf, ואיך לשמור כסף כך שהסכומים יסתדרו.</p>`
  },
  analogy: {
    en: "Unicode is a giant phone book giving every character on Earth a number (א = U+05D0, 😀 = U+1F600). UTF-8 is the packing method for shipping those numbers as bytes: small boxes for English letters (1 byte), medium for Hebrew (2), bigger for emoji (4). Mojibake is opening a Hebrew box with English instructions — you get gibberish. Base64 is shrink-wrapping a fragile object so it survives a conveyor belt built for paper (email, JSON, URLs): bigger, not safer. Serialization is choosing between writing a letter (JSON: anyone can read it) and filling a pre-printed form (Protobuf: compact, both sides must have the same form).",
    he: "Unicode זה ספר טלפונים ענק שנותן לכל תו בעולם מספר (א = U+05D0, 😀 = U+1F600). UTF-8 זו שיטת האריזה לשלוח את המספרים האלה כבתים: קופסה קטנה לאותיות באנגלית (בית אחד), בינונית לעברית (2), גדולה לאימוג'י (4). Mojibake זה לפתוח קופסה בעברית עם הוראות באנגלית — מקבלים ג'יבריש. Base64 זה לעטוף חפץ שביר בניילון כדי שישרוד מסוע שנבנה לנייר (מייל, JSON, URLs): גדול יותר, לא בטוח יותר. Serialization זה לבחור בין לכתוב מכתב (JSON: כל אחד יכול לקרוא) לבין למלא טופס מודפס מראש (Protobuf: קומפקטי, שני הצדדים חייבים אותו טופס)."
  },
  sections: [
    {
      h: { en: "How long is \"שלום\"? Characters, code points and bytes", he: "מה האורך של \"שלום\"? תווים, code points ובתים" },
      body: {
        en: `<p>Text goes through two steps. <strong>Unicode</strong> gives every character a number, its code point. An <strong>encoding</strong> such as UTF-8 turns that number into bytes. Look at how the number of bytes grows down the table:</p>
<table>
<tr><th>Char</th><th>Code point</th><th>UTF-8 bytes</th><th>UTF-16 units</th></tr>
<tr><td>A</td><td>U+0041</td><td>41 (1)</td><td>1</td></tr>
<tr><td>é</td><td>U+00E9</td><td>C3 A9 (2)</td><td>1</td></tr>
<tr><td>ש</td><td>U+05E9</td><td>D7 A9 (2)</td><td>1</td></tr>
<tr><td>€</td><td>U+20AC</td><td>E2 82 AC (3)</td><td>1</td></tr>
<tr><td>😀</td><td>U+1F600</td><td>F0 9F 98 80 (4)</td><td>2 (surrogate pair)</td></tr>
</table>
<p>So "length" has more than one meaning. Try to guess each result here:</p>
<pre>"שלום".length          // JS: 4 (UTF-16 units)
new TextEncoder().encode("שלום").length   // 8 bytes
"😀".length            // 2 !  [..."😀"].length -&gt; 1
"👨‍👩‍👧".length         // 8 — 3 emoji + 2 zero-width joiners
len("שלום".encode())   # Python: 8 bytes, len("שלום") = 4</pre>
<p>JavaScript counts UTF-16 units, Python counts code points, and the disk counts bytes. The family is one picture for the user and 8 for <code>.length</code>. When you see "VARCHAR(255)", "160 chars per SMS" or "max 1 KB header", ask what's being counted: bytes, code units, code points, or what the user sees (grapheme clusters).</p>
<p><strong>Use UTF-8 everywhere.</strong> It's compatible with ASCII, a reader can find the next character even from the middle of a stream, and ~99% of websites use it. One trap: in MySQL ask for <code>utf8mb4</code>, because plain <code>utf8</code> there has at most 3 bytes per character and can't store emoji.</p>
<p>Characters can also look the same and differ. "é" is either one code point (NFC) or an e with a combining accent (NFD). <strong>Normalize</strong> to NFC before you compare usernames or hash them.</p>
<p>That's the theory. What went wrong in the email?</p>`,
        he: `<p>טקסט עובר שני שלבים. <strong>Unicode</strong> נותן לכל תו מספר, ה-code point שלו. <strong>encoding</strong> כמו UTF-8 הופך את המספר הזה לבתים. שים לב איך מספר הבתים גדל לאורך הטבלה:</p>
<table>
<tr><th>תו</th><th>Code point</th><th>בתים ב-UTF-8</th><th>יחידות UTF-16</th></tr>
<tr><td>A</td><td>U+0041</td><td>41 (1)</td><td>1</td></tr>
<tr><td>é</td><td>U+00E9</td><td>C3 A9 (2)</td><td>1</td></tr>
<tr><td>ש</td><td>U+05E9</td><td>D7 A9 (2)</td><td>1</td></tr>
<tr><td>€</td><td>U+20AC</td><td>E2 82 AC (3)</td><td>1</td></tr>
<tr><td>😀</td><td>U+1F600</td><td>F0 9F 98 80 (4)</td><td>2 (surrogate pair)</td></tr>
</table>
<p>לכן ל"אורך" יש יותר ממשמעות אחת. נסה לנחש כל תוצאה כאן:</p>
<pre>"שלום".length          // JS: 4 (UTF-16 units)
new TextEncoder().encode("שלום").length   // 8 bytes
"😀".length            // 2 !  [..."😀"].length -&gt; 1
"👨‍👩‍👧".length         // 8 — 3 emoji + 2 zero-width joiners
len("שלום".encode())   # Python: 8 bytes, len("שלום") = 4</pre>
<p>JavaScript סופרת יחידות UTF-16, השפה Python סופרת code points, והדיסק סופר בתים. המשפחה היא תמונה אחת למשתמש, אבל 8 עבור <code>.length</code>. כשאתה רואה "VARCHAR(255)", "160 תווים ל-SMS" או "header עד 1 KB", שאל מה סופרים: בתים, code units, code points, או מה שהמשתמש רואה (grapheme clusters).</p>
<p><strong>השתמש ב-UTF-8 בכל מקום.</strong> הוא תואם ל-ASCII, קורא יכול למצוא את התו הבא גם מאמצע של stream, ובערך 99% מהאתרים משתמשים בו. מלכודת אחת: ב-MySQL בקש <code>utf8mb4</code>, כי <code>utf8</code> רגיל שם מוגבל ל-3 בתים לתו ולא יכול לשמור אימוג'י.</p>
<p>תווים יכולים גם להיראות אותו דבר ולהיות שונים. "é" הוא code point אחד (NFC), או האות e עם סימן מצטרף (NFD). <strong>נרמל</strong> ל-NFC לפני שאתה משווה שמות משתמש או עושה להם hash.</p>
<p>זו התיאוריה. מה השתבש במייל?</p>`
      }
    },
    {
      h: { en: "The name that became gibberish: mojibake", he: "השם שהפך לג'יבריש: mojibake" },
      body: {
        en: `<p>Bytes carry no label that says how to read them. Here are the same eight bytes, read by three different rules:</p>
<pre>bytes D7 A9 D7 9C D7 95 D7 9D  ("שלום" in UTF-8)
decoded as UTF-8        -&gt; שלום
decoded as Windows-1252 -&gt; ×©×œ×•×   &lt;- mojibake
decoded as Windows-1255 -&gt; garbage again</pre>
<p>The second result is what our customer saw. It's called <strong>mojibake</strong>, and notice that the bytes are fine. Somebody decoded UTF-8 as Windows-1252. So the fix is never to replace characters, but to find the place where the declaration is missing.</p>
<p>Declare it wherever text crosses a border: <code>Content-Type: application/json; charset=utf-8</code>, <code>&lt;meta charset="utf-8"&gt;</code>, the charset of the database and of the connection, and <code>open(p, encoding="utf-8")</code> in Python, which on Windows used the locale's code page by default before 3.15.</p>
<p>Two more things turn up with Hebrew files. A <strong>BOM</strong> (<code>EF BB BF</code>) at the start helps Excel open a CSV correctly, and breaks shells, JSON parsers and <code>#!</code> scripts. And old government and bank files still come in Windows-1255 or ISO-8859-8 (in visual order!). Convert them once, at the border of your system, with <code>iconv</code>.</p>
<p>Some channels can't carry arbitrary bytes at all. What do you do with an image inside JSON?</p>`,
        he: `<p>על בתים אין תווית שאומרת איך לקרוא אותם. הנה אותם שמונה בתים, שנקראים לפי שלושה כללים שונים:</p>
<pre>bytes D7 A9 D7 9C D7 95 D7 9D  ("שלום" in UTF-8)
decoded as UTF-8        -&gt; שלום
decoded as Windows-1252 -&gt; ×©×œ×•×   &lt;- mojibake
decoded as Windows-1255 -&gt; garbage again</pre>
<p>התוצאה השנייה היא מה שהלקוח שלנו ראה. קוראים לזה <strong>mojibake</strong>, ושים לב שהבתים תקינים. מישהו פענח UTF-8 בתור Windows-1252. לכן התיקון הוא אף פעם לא להחליף תווים, אלא למצוא את המקום שבו חסרה ההצהרה.</p>
<p>הצהר בכל מקום שבו טקסט עובר גבול: <code>Content-Type: application/json; charset=utf-8</code>, <code>&lt;meta charset="utf-8"&gt;</code>, ה-charset של ה-DB ושל ה-connection, ו-<code>open(p, encoding="utf-8")</code> ב-Python, שב-Windows השתמשה כברירת מחדל ב-code page של ה-locale לפני גרסה 3.15.</p>
<p>עם קבצים בעברית צצים עוד שני דברים. <strong>BOM</strong> (<code>EF BB BF</code>) בתחילת הקובץ עוזר ל-Excel לפתוח CSV נכון, ושובר shells, JSON parsers וסקריפטים עם <code>#!</code>. וקבצים ישנים של ממשלה ובנקים עדיין מגיעים ב-Windows-1255 או ב-ISO-8859-8 (בסדר ויזואלי!). המר אותם פעם אחת, בגבול של המערכת שלך, עם <code>iconv</code>.</p>
<p>יש ערוצים שבכלל לא יכולים להעביר בתים שרירותיים. מה עושים עם תמונה בתוך JSON?</p>`
      }
    },
    {
      h: { en: "Bytes in a text channel: Base64, hex and URL encoding", he: "בתים בערוץ של טקסט: Base64, hex ו-URL encoding" },
      body: {
        en: `<p>You rewrite the bytes with a small set of safe characters. The price is size, so compare the second column:</p>
<table>
<tr><th>Encoding</th><th>Overhead</th><th>Used for</th></tr>
<tr><td>Hex</td><td>×2</td><td>Hashes, debugging bytes (<code>sha256sum</code>)</td></tr>
<tr><td>Base64</td><td>×4/3 (+33%)</td><td>Email attachments (MIME), data: URIs, binary in JSON, k8s Secrets</td></tr>
<tr><td>Base64url</td><td>+33%</td><td>JWT, URLs, filenames (<code>-</code> <code>_</code> instead of <code>+</code> <code>/</code>, no padding)</td></tr>
<tr><td>Percent (URL)</td><td>up to ×3</td><td>Query strings: space → <code>%20</code>, ש → <code>%D7%A9</code></td></tr>
</table>
<p>Base64 turns every 3 bytes into 4 characters. There's no key and no secret in it, as the last command here shows:</p>
<pre>$ echo -n 'hi!' | base64           # aGkh
$ echo -n 'secret' | base64        # c2VjcmV0
$ kubectl get secret db -o jsonpath='{.data.password}' \\
    | base64 -d                    # anyone with read can decode</pre>
<blockquote>⚠️ Production tip: Kubernetes Secrets are Base64-encoded, <strong>not encrypted</strong>. Enable encryption at rest (KMS provider), restrict RBAC on secrets, or use External Secrets / Sealed Secrets.</blockquote>
<p>Now single values can travel. How do you send a whole record?</p>`,
        he: `<p>כותבים את הבתים מחדש בעזרת קבוצה קטנה של תווים בטוחים. המחיר הוא גודל, אז השווה את העמודה השנייה:</p>
<table>
<tr><th>Encoding</th><th>תוספת גודל</th><th>שימוש</th></tr>
<tr><td>Hex</td><td>×2</td><td>Hashes, דיבאג של בתים (<code>sha256sum</code>)</td></tr>
<tr><td>Base64</td><td>×4/3 (+33%)</td><td>קבצים מצורפים במייל (MIME), data: URIs, בינארי בתוך JSON, Secrets ב-k8s</td></tr>
<tr><td>Base64url</td><td>+33%</td><td>JWT, URLs, שמות קבצים (<code>-</code> <code>_</code> במקום <code>+</code> <code>/</code>, בלי padding)</td></tr>
<tr><td>Percent (URL)</td><td>עד ×3</td><td>Query strings: רווח ← <code>%20</code>, ש ← <code>%D7%A9</code></td></tr>
</table>
<p>Base64 הופך כל 3 בתים ל-4 תווים. אין בו מפתח ואין בו סוד, כמו שמראה הפקודה האחרונה כאן:</p>
<pre>$ echo -n 'hi!' | base64           # aGkh
$ echo -n 'secret' | base64        # c2VjcmV0
$ kubectl get secret db -o jsonpath='{.data.password}' \\
    | base64 -d                    # anyone with read can decode</pre>
<blockquote>⚠️ טיפ לפרודקשן: Secrets ב-Kubernetes מקודדים ב-Base64, <strong>לא מוצפנים</strong>. הפעל encryption at rest (עם KMS provider), הגבל RBAC על secrets, או השתמש ב-External Secrets או ב-Sealed Secrets.</blockquote>
<p>עכשיו ערכים בודדים יכולים לנסוע. איך שולחים רשומה שלמה?</p>`
      }
    },
    {
      h: { en: "A letter or a form: JSON, Protobuf and friends", he: "מכתב או טופס: JSON, Protobuf וחבריהם" },
      body: {
        en: `<p>Serialization formats differ in one main question: does the message describe itself, or do both sides hold a <strong>schema</strong>? JSON repeats the field names in every record, so anyone can read it. Protobuf sends only field numbers, so it's small, and unreadable without the form:</p>
<table>
<tr><th>Format</th><th>Human-readable</th><th>Schema</th><th>Size*</th><th>Typical use</th></tr>
<tr><td>JSON</td><td>Yes</td><td>Optional (JSON Schema)</td><td>100%</td><td>Public REST APIs, config, logs</td></tr>
<tr><td>Protobuf</td><td>No</td><td>Required (.proto, field numbers)</td><td>~30-50%</td><td>gRPC, internal RPC, storage</td></tr>
<tr><td>Avro</td><td>No</td><td>Required, sent/registered with data</td><td>~30-50%</td><td>Kafka + schema registry, Hadoop</td></tr>
<tr><td>MessagePack / CBOR</td><td>No</td><td>No</td><td>~70-80%</td><td>Compact JSON-like, Redis, IoT</td></tr>
<tr><td>XML</td><td>Yes</td><td>XSD</td><td>~150%+</td><td>SOAP, banking, SAML, legacy</td></tr>
<tr><td>Parquet</td><td>No</td><td>Yes, columnar</td><td>Tiny w/ compression</td><td>Analytics files, data lakes</td></tr>
</table>
<p>*Size is relative to the same record in JSON, before compression.</p>
<p>In Protobuf the number is the contract. Look at field 3, which was deleted:</p>
<pre>// Protobuf: the field NUMBER is the contract
message Order {
  string id          = 1;
  int64  total_cents = 2;
  // reserved 3;  // deleted field: never reuse
  string currency    = 4;   // added later: old readers ignore
}</pre>
<p>An old message may still carry a field 3. If you gave that number to something new, the old value would be read into the wrong field. So the rules for <strong>changing a schema</strong> are: add only optional fields with defaults, never change a type or a number, and mark deleted numbers as <code>reserved</code>. Renaming is safe in Protobuf's binary format, which has only numbers, but not in JSON or Avro, which use names. Let CI check it (<code>buf breaking</code>, or BACKWARD compatibility in a schema registry).</p>
<p>Two of our three bugs are still open, and both are about numbers.</p>`,
        he: `<p>פורמטים של serialization נבדלים בשאלה מרכזית אחת: האם ההודעה מתארת את עצמה, או ששני הצדדים מחזיקים <strong>schema</strong>? ב-JSON שמות השדות חוזרים בכל רשומה, ולכן כל אחד יכול לקרוא אותו. Protobuf שולח רק מספרי שדות, ולכן הוא קטן, ולא קריא בלי הטופס:</p>
<table>
<tr><th>פורמט</th><th>קריא לבני אדם</th><th>Schema</th><th>גודל*</th><th>שימוש נפוץ</th></tr>
<tr><td>JSON</td><td>כן</td><td>אופציונלי (JSON Schema)</td><td>100%</td><td>REST APIs ציבוריים, config, לוגים</td></tr>
<tr><td>Protobuf</td><td>לא</td><td>חובה (.proto, מספרי שדות)</td><td>~30-50%</td><td>gRPC, RPC פנימי, אחסון</td></tr>
<tr><td>Avro</td><td>לא</td><td>חובה, נשלח/רשום עם המידע</td><td>~30-50%</td><td>Kafka + schema registry, Hadoop</td></tr>
<tr><td>MessagePack / CBOR</td><td>לא</td><td>לא</td><td>~70-80%</td><td>דמוי JSON קומפקטי, Redis, IoT</td></tr>
<tr><td>XML</td><td>כן</td><td>XSD</td><td>~150%+</td><td>SOAP, בנקאות, SAML, legacy</td></tr>
<tr><td>Parquet</td><td>לא</td><td>כן, עמודתי</td><td>זעיר עם דחיסה</td><td>קבצי אנליטיקה, data lakes</td></tr>
</table>
<p>*הגודל הוא יחסית לאותה רשומה ב-JSON, לפני דחיסה.</p>
<p>ב-Protobuf המספר הוא החוזה. הסתכל על שדה 3, שנמחק:</p>
<pre>// Protobuf: the field NUMBER is the contract
message Order {
  string id          = 1;
  int64  total_cents = 2;
  // reserved 3;  // deleted field: never reuse
  string currency    = 4;   // added later: old readers ignore
}</pre>
<p>הודעה ישנה יכולה עדיין לשאת שדה 3. אם היית נותן את המספר הזה למשהו חדש, הערך הישן היה נקרא לתוך השדה הלא נכון. לכן אלה הכללים <strong>לשינוי schema</strong>: מוסיפים רק שדות אופציונליים עם ברירות מחדל, אף פעם לא משנים טיפוס או מספר, ומסמנים מספרים שנמחקו כ-<code>reserved</code>. שינוי שם בטוח בפורמט הבינארי של Protobuf, שיש בו רק מספרים, אבל לא ב-JSON או ב-Avro, שמשתמשים בשמות. תן ל-CI לבדוק את זה (<code>buf breaking</code>, או תאימות BACKWARD ב-schema registry).</p>
<p>שניים משלושת הבאגים שלנו עדיין פתוחים, ושניהם עוסקים במספרים.</p>`
      }
    },
    {
      h: { en: "The missing order and the missing cents", he: "ההזמנה שנעלמה והסנטים שחסרים" },
      body: {
        en: `<p>JavaScript keeps every number as an IEEE-754 double. That gives two surprises, and here are both:</p>
<pre>0.1 + 0.2              // 0.30000000000000004
0.1 + 0.2 === 0.3      // false
Number.MAX_SAFE_INTEGER   // 9007199254740991 (2^53 - 1)
JSON.parse('{"id":1234567890123456789}').id
                       // 1234567890123456800  (corrupted!)</pre>
<p>A double can't hold 0.1 exactly, just as you can't write 1/3 exactly in decimal, and small errors add up over many rows. So for <strong>money</strong> store integers in the smallest unit (<code>total_cents BIGINT</code>) or <code>NUMERIC(19,4)</code>/<code>decimal</code>, keep the currency next to the amount, and decide how you round (for example banker's rounding). When you do compare floats, use a tolerance, <code>abs(a-b) &lt; 1e-9</code>, and never <code>==</code>. Even NaN != NaN.</p>
<p>The second surprise is size. Above 2^53 - 1 a double skips integers, and that's what happened to the order id. JSON itself has no such limit, but JS parsers do. Send 64-bit IDs as strings (<code>"id_str"</code>) or use a <code>BigInt</code>-aware parser. <strong>Dates</strong> have no JSON type at all, so agree on RFC 3339 strings.</p>
<blockquote>💡 Real world: Stripe's API represents every amount as an integer in the smallest currency unit (<code>"amount": 1999</code> = $19.99). Zero-decimal currencies (JPY) have no cents at all, so the currency defines the exponent.</blockquote>
<p>So the three bugs have three short fixes: declare UTF-8 where the email is built, send the id as a string, and keep money in cents. The common rule is to agree on how to read before you send.</p>
<p>For the date strings, see <a href="#/lesson/pr-time-timestamps">time and timestamps</a>. For contracts between services that change over time, continue with <a href="#/lesson/pr-integration-styles">integration styles</a>.</p>`,
        he: `<p>JavaScript שומרת כל מספר בתור double לפי IEEE-754. מזה נולדות שתי הפתעות, והנה שתיהן:</p>
<pre>0.1 + 0.2              // 0.30000000000000004
0.1 + 0.2 === 0.3      // false
Number.MAX_SAFE_INTEGER   // 9007199254740991 (2^53 - 1)
JSON.parse('{"id":1234567890123456789}').id
                       // 1234567890123456800  (corrupted!)</pre>
<p>double לא יכול להחזיק 0.1 בדיוק, כמו שאי אפשר לכתוב שליש בדיוק בשבר עשרוני, ושגיאות קטנות מצטברות על פני הרבה שורות. לכן <strong>כסף</strong> שומרים כמספר שלם ביחידה הקטנה ביותר (<code>total_cents BIGINT</code>) או כ-<code>NUMERIC(19,4)</code>/<code>decimal</code>, שומרים את המטבע ליד הסכום, ומחליטים איך מעגלים (למשל banker's rounding). כשבכל זאת משווים floats, משתמשים בסבולת, <code>abs(a-b) &lt; 1e-9</code>, ואף פעם לא ב-<code>==</code>. אפילו <code>NaN != NaN</code>.</p>
<p>ההפתעה השנייה היא הגודל. מעל <code>2^53 - 1</code> ה-double מדלג על מספרים שלמים, וזה מה שקרה למזהה ההזמנה. ל-JSON עצמו אין מגבלה כזו, אבל ל-parsers של JS יש. שלח IDs של 64 ביט כמחרוזות (<code>"id_str"</code>) או השתמש ב-parser שמכיר <code>BigInt</code>. ל<strong>תאריכים</strong> אין ב-JSON טיפוס בכלל, אז הסכימו על מחרוזות RFC 3339.</p>
<blockquote>💡 מהשטח: ה-API של Stripe מייצג כל סכום כמספר שלם ביחידת המטבע הקטנה ביותר (<code>"amount": 1999</code> הוא $19.99). במטבעות כמו JPY אין בכלל סנטים, ולכן המטבע קובע את החזקה.</blockquote>
<p>אז לשלושת הבאגים יש שלושה תיקונים קצרים: להצהיר על UTF-8 במקום שבו בונים את המייל, לשלוח את המזהה כמחרוזת, ולשמור כסף בסנטים. הכלל המשותף הוא להסכים איך קוראים לפני ששולחים.</p>
<p>למחרוזות של תאריכים, ראה את השיעור על <a href="#/lesson/pr-time-timestamps">זמן ו-timestamps</a>. לחוזים בין שירותים שמשתנים עם הזמן, המשך לשיעור על <a href="#/lesson/pr-integration-styles">סגנונות אינטגרציה</a>.</p>`
      }
    }
  ],
  diagram: `text "ש😀"
  | Unicode code points: U+05E9, U+1F600
  v UTF-8 encode
bytes D7 A9 F0 9F 98 80   (6 bytes; JS .length = 3)
  | Base64 (for a text channel)
  v
"16nwn5iA"               (+33%, NOT encryption)

record {id, total_cents} -> JSON 41 B | Protobuf ~14 B | Avro ~12 B`,
  handsOn: [
    { cmd: "printf 'שלום' | xxd", what: { en: "See the raw UTF-8 bytes of a Hebrew word (2 bytes per letter).", he: "רואים את בתי ה-UTF-8 הגולמיים של מילה בעברית (2 בתים לאות)." } },
    { cmd: "printf 'שלום' | iconv -f utf-8 -t windows-1255 | xxd && printf 'שלום' | iconv -f windows-1252 -t utf-8", what: { en: "Convert to the legacy Hebrew code page, then produce mojibake on purpose.", he: "ממירים ל-code page הישן של עברית, ואז מייצרים mojibake בכוונה." } },
    { cmd: "node -e \"console.log(0.1+0.2, 2**53+1, '😀'.length, [...'😀'].length, Buffer.from('ש').toString('base64'))\"", what: { en: "Float error, 2^53 limit, UTF-16 length vs code points, and Base64 in one line.", he: "שגיאת float, גבול 2^53, אורך UTF-16 מול code points, ו-Base64 בשורה אחת." } },
    { cmd: "python -c \"import unicodedata as u;a='é';b='e\\u0301';print(a==b, u.normalize('NFC',a)==u.normalize('NFC',b))\"", what: { en: "Two identical-looking strings that differ until normalized to NFC.", he: "שתי מחרוזות שנראות זהות ושונות עד שמנרמלים ל-NFC." } }
  ],
  mnemonic: {
    en: "\"Name your bytes (UTF-8), wrap don't hide (Base64), numbers are the contract (Protobuf), cents not floats.\"",
    he: "\"נותנים שם לבתים (UTF-8), עוטפים ולא מסתירים (Base64), המספרים הם החוזה (Protobuf), אגורות ולא floats.\""
  },
  pitfalls: [
    { en: "MySQL 'utf8' (3-byte) instead of utf8mb4 — inserts with emoji fail or get truncated.", he: "'utf8' של MySQL (3 בתים) במקום utf8mb4 — הכנסות עם אימוג'י נכשלות או נחתכות." },
    { en: "Treating Base64 as encryption — Kubernetes Secrets, 'obfuscated' API keys in apps.", he: "להתייחס ל-Base64 כהצפנה — Secrets ב-Kubernetes, מפתחות API 'מוסתרים' באפליקציות." },
    { en: "Reusing a deleted Protobuf field number — old messages decode into the wrong field.", he: "שימוש חוזר במספר שדה Protobuf שנמחק — הודעות ישנות מתפענחות לשדה הלא נכון." },
    { en: "Storing prices as FLOAT/DOUBLE — rounding drift in totals and reconciliation failures.", he: "שמירת מחירים כ-FLOAT/DOUBLE — סטיות עיגול בסכומים וכשלי התאמה." }
  ],
  interview: [
    {
      q: { en: "Why might a username limit of 20 characters break for some users, and how do you define it?", he: "למה מגבלת שם משתמש של 20 תווים יכולה להישבר אצל חלק מהמשתמשים, ואיך מגדירים אותה?" },
      a: { en: "Bytes, UTF-16 units, code points and graphemes differ: an emoji family is 1 visible character but 8 UTF-16 units and 18 bytes. Define limits in grapheme clusters for UX, enforce a byte limit for storage, normalize to NFC first, and validate the same way on client and server.", he: "בתים, יחידות UTF-16, code points ו-graphemes שונים: אימוג'י של משפחה הוא תו נראה אחד אבל 8 יחידות UTF-16 ו-18 בתים. מגדירים מגבלה ב-grapheme clusters ל-UX, אוכפים מגבלת בתים לאחסון, מנרמלים ל-NFC קודם, ומאמתים אותו דבר בלקוח ובשרת." }
    },
    {
      q: { en: "JSON or Protobuf for a new internal service-to-service API?", he: "JSON או Protobuf ל-API פנימי חדש בין שירותים?" },
      a: { en: "Protobuf (with gRPC or Connect) for internal high-volume calls: enforced schema, codegen, 2-3× smaller and faster to parse, safe evolution via field numbers with buf breaking checks. JSON for public/partner APIs and debugging-friendliness; many teams expose JSON at the edge via a gateway transcoding from gRPC.", he: "Protobuf (עם gRPC או Connect) לקריאות פנימיות בנפח גבוה: schema נאכף, codegen, קטן ומהיר לפענוח פי 2-3, התפתחות בטוחה לפי מספרי שדות עם בדיקות buf breaking. JSON ל-APIs ציבוריים/שותפים ולנוחות דיבאג; הרבה צוותים חושפים JSON בקצה דרך gateway שמתרגם מ-gRPC." }
    }
  ],
  quiz: [
    {
      q: { en: "How many UTF-8 bytes is the Hebrew letter ש?", he: "כמה בתים ב-UTF-8 תופסת האות ש?" },
      options: [
        { en: "1", he: "1" },
        { en: "2", he: "2" },
        { en: "3", he: "3" },
        { en: "4", he: "4" }
      ],
      answer: 1,
      explain: { en: "Hebrew (U+0590–U+05FF) encodes in 2 bytes in UTF-8.", he: "עברית (U+0590–U+05FF) מקודדת ב-2 בתים ב-UTF-8." }
    },
    {
      q: { en: "Base64 increases size by about…", he: "Base64 מגדיל את הגודל בערך ב-…" },
      options: [
        { en: "10%", he: "10%" },
        { en: "33%", he: "33%" },
        { en: "100%", he: "100%" },
        { en: "0%", he: "0%" }
      ],
      answer: 1,
      explain: { en: "Every 3 bytes become 4 ASCII characters.", he: "כל 3 בתים הופכים ל-4 תווי ASCII." }
    },
    {
      q: { en: "In Protobuf, what must never change for an existing field?", he: "ב-Protobuf, מה אסור לשנות לשדה קיים?" },
      options: [
        { en: "Its name", he: "השם שלו" },
        { en: "Its field number", he: "מספר השדה" },
        { en: "Its comment", he: "ההערה שלו" },
        { en: "Its position in the file", he: "המיקום שלו בקובץ" }
      ],
      answer: 1,
      explain: { en: "The wire format identifies fields by number; names are only for code.", he: "פורמט ה-wire מזהה שדות לפי מספר; השמות רק בשביל הקוד." }
    },
    {
      q: { en: "Best way to store $19.99?", he: "הדרך הכי טובה לשמור $19.99?" },
      options: [
        { en: "FLOAT 19.99", he: "FLOAT 19.99" },
        { en: "Integer 1999 cents + currency USD", he: "מספר שלם 1999 סנט + מטבע USD" },
        { en: "String '$19.99'", he: "מחרוזת '$19.99'" },
        { en: "DOUBLE 19.99", he: "DOUBLE 19.99" }
      ],
      answer: 1,
      explain: { en: "Integers in minor units (or DECIMAL) avoid binary floating-point rounding errors.", he: "מספרים שלמים ביחידות קטנות (או DECIMAL) נמנעים משגיאות עיגול של נקודה צפה בינארית." }
    }
  ],
  related: ["pr-integration-styles", "pr-time-timestamps", "pr-bitwise", "pr-email-sms", "pr-checksums-hashing"]
});

/* ------------------------------------------------------------------ */
INFRA.glossary.push(
  { term: "RFC 3339", track: "principal", def: { en: "Strict ISO 8601 timestamp profile for APIs, e.g. 2026-11-13T08:15:02Z.", he: "פרופיל קפדני של ISO 8601 ל-APIs, למשל 2026-11-13T08:15:02Z." }, lesson: "pr-time-timestamps" },
  { term: "OIDC", track: "principal", def: { en: "OpenID Connect: identity layer on OAuth 2.0 that issues an id_token about the user.", he: "OpenID Connect: שכבת זהות מעל OAuth 2.0 שמנפיקה id_token על המשתמש." }, lesson: "pr-auth" },
  { term: "UUID v7", track: "principal", def: { en: "128-bit ID with a 48-bit millisecond timestamp prefix: unique without coordination and index-friendly.", he: "מזהה 128 ביט עם קידומת timestamp של 48 ביט במילישניות: ייחודי בלי תיאום וידידותי לאינדקס." }, lesson: "pr-ids-pagination" },
  { term: "Keyset pagination", track: "principal", def: { en: "Paging with WHERE (sort_key, id) < last-seen values instead of OFFSET; constant cost at any depth.", he: "Pagination עם WHERE (sort_key, id) < הערכים האחרונים במקום OFFSET; עלות קבועה בכל עומק." }, lesson: "pr-ids-pagination" },
  { term: "Row-Level Security", track: "principal", def: { en: "Database policies that filter rows per session (e.g. by tenant_id) regardless of the query.", he: "Policies ב-DB שמסננות שורות לכל session (למשל לפי tenant_id) בלי קשר ל-query." }, lesson: "pr-multi-tenancy" },
  { term: "SSRF", track: "principal", def: { en: "Server-Side Request Forgery: tricking a server into fetching internal URLs such as cloud metadata.", he: "Server-Side Request Forgery: לגרום לשרת להביא URLs פנימיים כמו metadata של הענן." }, lesson: "pr-security-owasp" },
  { term: "Lost update", track: "principal", def: { en: "Two concurrent read-modify-write transactions where the second overwrites the first's change.", he: "שתי טרנזקציות read-modify-write מקבילות שבהן השנייה דורסת את השינוי של הראשונה." }, lesson: "pr-race-deadlock" },
  { term: "Hydration", track: "principal", def: { en: "Attaching client-side JS and event handlers to server-rendered HTML.", he: "חיבור JS ו-event handlers בצד הלקוח ל-HTML שרונדר בשרת." }, lesson: "pr-frontend-frameworks" },
  { term: "HMAC", track: "principal", def: { en: "Keyed hash proving integrity and authenticity with a shared secret (e.g. webhook signatures).", he: "Hash עם מפתח שמוכיח שלמות ואותנטיות עם סוד משותף (למשל חתימות webhook)." }, lesson: "pr-checksums-hashing" },
  { term: "Bitmask", track: "principal", def: { en: "An integer whose bits are flags; combine with OR, test with AND, clear with AND NOT.", he: "מספר שלם שהביטים שלו הם דגלים; משלבים עם OR, בודקים עם AND, מכבים עם AND NOT." }, lesson: "pr-bitwise" },
  { term: "UTF-8", track: "principal", def: { en: "Variable-length (1-4 byte) Unicode encoding, ASCII-compatible; the default for the web.", he: "Encoding של Unicode באורך משתנה (1-4 בתים), תואם ASCII; ברירת המחדל של ה-web." }, lesson: "pr-encoding-serialization" },
  { term: "Mojibake", track: "principal", def: { en: "Garbled text from decoding bytes with the wrong character encoding.", he: "טקסט משובש שנוצר מפענוח בתים עם encoding שגוי." }, lesson: "pr-encoding-serialization" }
);
