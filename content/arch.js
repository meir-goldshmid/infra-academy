/* Architecture maps of the system design cases: INFRA.archs[designId]. Drawn by js/arch.js. Format: CONTENT_SCHEMA.md ("Architecture map").
   New maps: use the /diagram skill. */
window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };
(function () {
  const A = INFRA.archs = INFRA.archs || {};
  const t = (en, he) => ({ en, he });
  // kind (ext | svc | queue | data), name, what it does in 2-5 words, why it is there, what happens when it fails or is missing
  const n = (k, name, s, why, fail) => ({ k, n: name, s, why, fail });

  A["sd-log-insights-ai"] = {
    t: t("From logs to AI insights", "מלוגים לתובנות AI"),
    rows: [["apps"], ["agent"], ["queue"], ["hot", "arc"], ["detect"], ["ai"], ["dash", "act"]],
    nodes: {
      apps: n("svc", t("Services on Kubernetes", "שירותים ב-Kubernetes"), t("JSON to stdout", "JSON ל-stdout"),
        t("A service only writes a line to stdout. It doesn't know who collects it, so a logging problem never slows a request.", "השירות רק כותב שורה ל-stdout. הוא לא יודע מי אוסף אותה, ולכן בעיה בלוגים אף פעם לא מאטה בקשה."),
        t("Free text instead of JSON means regular expressions on every line, and fields that break when someone edits a message.", "טקסט חופשי במקום JSON אומר regex על כל שורה, ושדות שנשברים כשמישהו עורך הודעה.")),
      agent: n("svc", "Fluent Bit", t("one per node", "אחד בכל node"),
        t("A DaemonSet reads the log files on its own node, adds the Pod and namespace, and masks secrets before anything leaves the node.", "DaemonSet קורא את קובצי הלוג ב-node שלו, מוסיף את ה-Pod וה-namespace, ומסתיר סודות לפני שמשהו יוצא מה-node."),
        t("One node goes blind, not all of them. The files wait on the node until rotation deletes them.", "node אחד מתעוור, לא כולם. הקבצים מחכים על ה-node עד שה-rotation מוחק אותם.")),
      queue: n("queue", "Kafka / Event Hubs", t("absorbs bursts", "סופג עומסים"),
        t("During an incident everyone logs at once. The queue takes the burst, and the store reads at its own pace.", "בזמן תקלה כולם כותבים לוגים ביחד. התור סופג את הפרץ, והאחסון קורא בקצב שלו."),
        t("Without it the store slows down exactly when you need it. At a few GB a day, disk buffers in the agents are enough and you can skip it.", "בלעדיו האחסון מאט בדיוק כשצריך אותו. בכמה GB ליום מספיקים buffers על הדיסק של ה-agents, ואפשר לוותר עליו.")),
      hot: n("data", "ADX / ClickHouse", t("30 days, fast queries", "30 יום, שאילתות מהירות"),
        t("A columnar store counts and groups billions of lines quickly. Retention deletes everything older than 30 days.", "אחסון עמודתי סופר ומקבץ מיליארדי שורות מהר. ה-retention מוחק כל מה שישן מ-30 יום."),
        t("No detection, no investigation and no evidence links. The queue keeps the data until it is back.", "אין זיהוי, אין חקירה ואין קישורים לראיות. התור שומר את המידע עד שהוא חוזר.")),
      arc: n("data", t("Archive in Blob", "ארכיון ב-Blob"), t("Parquet, optional", "Parquet, אופציונלי"),
        t("Cheap storage for audits. If a month is all you need, leave it out and say so in the interview.", "אחסון זול לצורכי audit. אם צריך רק חודש, מוותרים עליו ואומרים את זה בראיון."),
        t("Nothing breaks today. You can't answer a question about something older than 30 days.", "שום דבר לא נשבר היום. אי אפשר לענות על שאלה על משהו שקרה לפני יותר מ-30 יום.")),
      detect: n("svc", t("Reduce and detect", "צמצום וזיהוי חריגות"), t("templates, counts, baseline", "תבניות, ספירה, שגרה"),
        t("A plain job turns 100 million lines into a few dozen findings: it groups lines by template, counts, and compares with normal. This is what makes the AI affordable.", "job רגיל הופך 100 מיליון שורות לכמה עשרות ממצאים: מקבץ שורות לפי תבנית, סופר ומשווה לשגרה. זה מה שהופך את ה-AI לאפשרי מבחינת מחיר."),
        t("Without it the model reads raw logs: about 12.5 billion tokens a day, and most of them say that everything is fine.", "בלעדיו המודל קורא לוגים גולמיים: בערך 12.5 מיליארד tokens ביום, ורובם אומרים שהכול בסדר.")),
      ai: n("svc", t("AI agent", "סוכן AI"), t("investigates with queries", "חוקר בעזרת שאילתות"),
        t("It gets one finding, runs read-only queries, looks at recent deploys, and returns a cause, a confidence level and links to the lines that prove it.", "הוא מקבל ממצא אחד, מריץ שאילתות לקריאה בלבד, בודק deploys אחרונים, ומחזיר סיבה, רמת ביטחון וקישורים לשורות שמוכיחות אותה."),
        t("The findings still arrive, without an explanation. That is a good way to fail, so keep it possible.", "הממצאים עדיין מגיעים, רק בלי הסבר. זו דרך טובה ליפול, ולכן כדאי לשמור עליה.")),
      dash: n("ext", t("Insights", "תובנות"), t("dashboard and alerts", "dashboard והתראות"),
        t("People see what happened, why, and the evidence. They also mark wrong answers, and that is your evaluation set.", "אנשים רואים מה קרה, למה, ומה הראיות. הם גם מסמנים תשובות שגויות, וזה סט ההערכה שלך."),
        t("Nobody can check the model, so nobody trusts it.", "אף אחד לא יכול לבדוק את המודל, ולכן אף אחד לא סומך עליו.")),
      act: n("svc", t("Action gate", "שער הפעולות"), t("closed list of actions", "רשימת פעולות סגורה"),
        t("Code, not the prompt, decides what is allowed. A reversible, low-risk action runs alone; the rest waits for a person.", "הקוד מחליט מה מותר, לא ה-prompt. פעולה הפיכה בסיכון נמוך רצה לבד, והשאר מחכות לאדם."),
        t("Anyone who can write a log line can try to give your agent orders (prompt injection).", "כל מי שיכול לכתוב שורת לוג יכול לנסות לתת הוראות לסוכן שלך (prompt injection)."))
    },
    links: [["apps", "agent", "async"], ["agent", "queue", "async"], ["queue", "hot", "async"], ["queue", "arc", "async"], ["hot", "detect"], ["detect", "ai"], ["ai", "dash"], ["ai", "act"]],
    steps: [
      { at: ["apps", "agent"], say: t("A payment fails. The service writes one JSON line, and the agent on the same node picks it up and adds the Pod name.", "תשלום נכשל. השירות כותב שורת JSON אחת, וה-agent באותו node אוסף אותה ומוסיף את שם ה-Pod.") },
      { at: ["agent", "queue", "hot"], say: t("The line travels through the queue to the store. A few seconds later you can search for it.", "השורה עוברת דרך התור אל האחסון. אחרי כמה שניות אפשר לחפש אותה.") },
      { at: ["hot", "detect"], say: t("Every 5 minutes a job counts errors per template. This one appeared 400 times. Normal is 3.", "כל 5 דקות job סופר שגיאות לפי תבנית. התבנית הזאת הופיעה 400 פעם. בשגרה זה 3.") },
      { at: ["detect", "ai"], say: t("Only now does the AI wake up, with one finding instead of 100 million lines.", "רק עכשיו ה-AI מתעורר, עם ממצא אחד במקום 100 מיליון שורות.") },
      { at: ["ai", "dash", "act"], say: t("It finds a deploy from two minutes before the first error. The insight goes to the on-call with evidence, and a rollback waits for approval.", "הוא מוצא deploy משתי דקות לפני השגיאה הראשונה. התובנה מגיעה ל-on-call עם ראיות, ו-rollback מחכה לאישור.") }
    ]
  };

  A["sd-url-shortener"] = {
    t: t("URL shortener", "מקצר קישורים"),
    rows: [["user"], ["cdn"], ["lb"], ["write", "read"], ["ids", "cache", "bus"], ["kv", "olap"]],
    nodes: {
      user: n("ext", t("Browser", "דפדפן"), "", t("Clicks a short link and expects to land in a few tens of milliseconds.", "לוחץ על קישור קצר ומצפה להגיע תוך כמה עשרות אלפיות שנייה."), t("Most traffic is reads, often 100 for each link created. The whole design follows from that.", "רוב התעבורה היא קריאות, הרבה פעמים 100 על כל קישור שנוצר. כל התכנון נובע מזה.")),
      cdn: n("ext", "CDN", t("hot redirects", "הפניות חמות"), t("Answers the most popular links near the user, before they reach you.", "עונה על הקישורים הפופולריים קרוב למשתמש, לפני שהם מגיעים אליך."), t("One viral link lands on your servers. Caching here also hides clicks from your analytics.", "קישור ויראלי אחד נוחת על השרתים שלך. מצד שני, cache כאן מסתיר קליקים מה-analytics.")),
      lb: n("svc", "Load balancer", "", t("Spreads requests over stateless servers and sends reads and writes to different services.", "מפזר בקשות בין שרתים stateless, ושולח קריאות וכתיבות לשירותים שונים."), t("One dead server would mean failed clicks.", "שרת אחד שנופל היה הופך לקליקים שנכשלים.")),
      write: n("svc", "Write API", t("creates a code", "יוצר קוד"), t("Checks the long URL, takes an ID, and saves the pair. It is separate, so a wave of new links can't slow the redirects.", "בודק את ה-URL הארוך, לוקח ID ושומר את הזוג. הוא נפרד, כדי שגל של קישורים חדשים לא יאט את ההפניות."), t("Nobody can create links, but every existing link still works.", "אי אפשר ליצור קישורים, אבל כל הקישורים הקיימים ממשיכים לעבוד.")),
      read: n("svc", "Redirect", "GET /{code}", t("Looks up the code and answers with 301 or 302. This is the path to protect.", "מחפש את הקוד ועונה 301 או 302. זה המסלול שצריך להגן עליו."), t("Every link on the Internet that uses you is broken.", "כל קישור באינטרנט שמשתמש בך שבור.")),
      ids: n("data", t("ID ranges", "טווחי ID"), "etcd / PG", t("Each server takes a block of numbers, so codes never collide and no request waits for a central counter.", "כל שרת לוקח בלוק של מספרים, ולכן קודים לא מתנגשים ואף בקשה לא מחכה למונה מרכזי."), t("Servers go on with the block they already hold. A crash only wastes numbers.", "השרתים ממשיכים עם הבלוק שכבר בידם. קריסה רק מבזבזת מספרים.")),
      cache: n("data", "Redis", t("popular codes", "קודים פופולריים"), t("A small share of links gets most of the clicks, so memory answers most reads.", "חלק קטן מהקישורים מקבל את רוב הקליקים, ולכן הזיכרון עונה על רוב הקריאות."), t("Every read falls on the database at once. Size it for that moment, or limit the load.", "כל הקריאות נופלות בבת אחת על ה-database. צריך לתכנן אותו לרגע הזה, או להגביל את העומס.")),
      bus: n("queue", "Kafka", t("click events", "אירועי קליק"), t("The click is recorded after the user was already sent on. Counting never delays a redirect.", "הקליק נרשם אחרי שהמשתמש כבר הופנה. הספירה אף פעם לא מעכבת הפניה."), t("You lose statistics, not links. That is the right thing to lose.", "מאבדים סטטיסטיקה, לא קישורים. זה הדבר הנכון לאבד.")),
      kv: n("data", "KV store", "code -> URL", t("The only question is \"what is behind this code?\", so a key-value store partitioned by code is enough and grows sideways.", "השאלה היחידה היא \"מה מאחורי הקוד הזה?\", ולכן מספיק key-value store שמחולק לפי קוד וגדל לרוחב."), t("With three copies, one lost machine changes nothing.", "עם שלושה עותקים, מכונה אחת שנופלת לא משנה כלום.")),
      olap: n("data", "ClickHouse", t("analytics", "analytics"), t("Counts clicks by country and day. That is a different kind of query, so it gets its own store.", "סופר קליקים לפי מדינה ויום. זה סוג אחר של שאילתה, ולכן יש לו אחסון משלו."), t("Reports are late. The events wait in Kafka.", "הדוחות מתעכבים. האירועים מחכים ב-Kafka."))
    },
    links: [["user", "cdn"], ["cdn", "lb"], ["lb", "write"], ["lb", "read"], ["write", "ids"], ["read", "cache"], ["read", "bus", "async"], ["write", "kv"], ["cache", "kv"], ["bus", "olap", "async"]],
    steps: [
      { at: ["user", "cdn", "lb", "write"], say: t("Creating a link: the request goes through to the Write API.", "יצירת קישור: הבקשה עוברת עד ל-Write API.") },
      { at: ["write", "ids", "kv"], say: t("It takes the next number from its block, turns it into a short code, and saves code and URL.", "הוא לוקח את המספר הבא מהבלוק שלו, הופך אותו לקוד קצר, ושומר קוד ו-URL.") },
      { at: ["user", "cdn", "lb", "read"], say: t("A click: a popular link may be answered by the CDN. The rest reach Redirect.", "קליק: קישור פופולרי יכול לקבל תשובה כבר מה-CDN. השאר מגיעים ל-Redirect.") },
      { at: ["read", "cache", "kv"], say: t("Redis first. On a miss the KV store answers, and the result goes into Redis for the next one.", "קודם Redis. ב-miss עונה ה-KV store, והתוצאה נכנסת ל-Redis בשביל הבא בתור.") },
      { at: ["read", "bus", "olap"], say: t("The user is already on the way. Only now is the click sent to analytics.", "המשתמש כבר בדרך. רק עכשיו הקליק נשלח ל-analytics.") }
    ]
  };

  A["sd-rate-limiter"] = {
    t: t("Distributed rate limiter", "Rate limiter מבוזר"),
    rows: [["client"], ["waf"], ["gw", "rules"], ["redis", "svc"], ["metrics"]],
    nodes: {
      client: n("ext", t("Clients", "לקוחות"), "", t("Some are buggy and some are hostile. Both look the same at first.", "חלקם עם באגים וחלקם עוינים. בהתחלה שניהם נראים אותו דבר."), t("A client that ignores Retry-After makes an overload worse.", "לקוח שמתעלם מ-Retry-After מחמיר עומס.")),
      waf: n("ext", "CDN / WAF", t("rough limits per IP", "הגבלה גסה לפי IP"), t("Stops floods before they cost you anything.", "עוצר הצפות לפני שהן עולות לך משהו."), t("The gateways must absorb a DDoS alone.", "ה-gateways צריכים לספוג DDoS לבד.")),
      gw: n("svc", "API gateway", t("checks every request", "בודק כל בקשה"), t("It knows who is calling, and it can say 429 before any service does work.", "הוא יודע מי קורא, ויכול להחזיר 429 לפני ששירות כלשהו עושה עבודה."), t("Limits inside each service mean many versions of the same rule.", "הגבלות בתוך כל שירות הן הרבה גרסאות של אותו חוק.")),
      rules: n("data", t("Rules", "חוקים"), t("refresh every 30 s", "רענון כל 30 שניות"), t("Limits change without a deploy. Gateways keep a copy in memory, so a request never waits for this store.", "ההגבלות משתנות בלי deploy. ל-gateways יש עותק בזיכרון, ולכן בקשה אף פעם לא מחכה לאחסון הזה."), t("The gateways go on with the last rules they have.", "ה-gateways ממשיכים עם החוקים האחרונים שיש להם.")),
      redis: n("data", "Redis Cluster", t("shared counters", "מונים משותפים"), t("20 gateways must share one count. A Lua script reads and updates it in one atomic step, in about 1 ms.", "20 gateways צריכים לחלוק ספירה אחת. סקריפט Lua קורא ומעדכן אותה בצעד אטומי אחד, בערך ב-1 ms."), t("Decide in advance: let requests in (fail open) for a normal API, or refuse (fail closed) for login attempts.", "מחליטים מראש: להכניס בקשות (fail open) ב-API רגיל, או לסרב (fail closed) בניסיונות login.")),
      svc: n("svc", t("Your services", "השירותים שלך"), "", t("What all of this protects. They see only traffic they can handle.", "מה שכל זה מגן עליו. הם רואים רק תעבורה שהם יכולים לעמוד בה."), t("A local limit in each instance is the last line of defence.", "הגבלה מקומית בכל instance היא קו ההגנה האחרון.")),
      metrics: n("data", "Prometheus", t("429 per customer", "429 לפי לקוח"), t("A wrong rule looks like an outage to one customer. You want to see it before they call.", "חוק שגוי נראה ללקוח אחד כמו השבתה. אתה רוצה לראות את זה לפני שהוא מתקשר."), t("You learn about bad limits from support tickets.", "אתה לומד על הגבלות שגויות מפניות לתמיכה."))
    },
    links: [["client", "waf"], ["waf", "gw"], ["rules", "gw", "async"], ["gw", "redis", "both"], ["gw", "svc"], ["redis", "metrics", "async"]],
    steps: [
      { at: ["client", "waf", "gw"], say: t("A request passes the rough limit and reaches the gateway, which finds the customer's API key.", "בקשה עוברת את ההגבלה הגסה ומגיעה ל-gateway, שמזהה את מפתח ה-API של הלקוח.") },
      { at: ["rules", "gw"], say: t("The rule for this customer is already in memory: 100 requests a second, bursts up to 200.", "החוק של הלקוח הזה כבר בזיכרון: 100 בקשות בשנייה, ופרצים של עד 200.") },
      { at: ["gw", "redis"], say: t("One atomic call takes a token from the bucket. Read and then write in two calls would let two gateways use the same token.", "קריאה אטומית אחת לוקחת token מה-bucket. קריאה ואז כתיבה בשני צעדים היו נותנות לשני gateways להשתמש באותו token.") },
      { at: ["gw", "svc"], say: t("There was a token, so the request goes on. If not: 429 with Retry-After.", "היה token, אז הבקשה ממשיכה. אם לא: 429 עם Retry-After.") }
    ]
  };

  A["sd-notification-system"] = {
    t: t("Notification system", "מערכת התראות"),
    rows: [["callers"], ["api", "idem"], ["bus"], ["router", "prefs"], ["push", "email", "sms"], ["prov"], ["status"]],
    nodes: {
      callers: n("ext", t("Callers", "המערכות השולחות"), t("orders, auth, marketing", "הזמנות, auth, שיווק"), t("They say what happened. They don't choose a provider or a time.", "הן אומרות מה קרה. הן לא בוחרות ספק או שעה."), t("If every team sends by itself, a user gets five messages at 3 AM.", "אם כל צוות שולח בעצמו, משתמש מקבל חמש הודעות ב-3 בלילה.")),
      api: n("svc", "Notification API", t("check, save, queue", "בדיקה, שמירה, תור"), t("Accepts fast with 202 and lets the slow work happen later.", "מקבל מהר עם 202, ומשאיר את העבודה האיטית לאחר כך."), t("Callers must retry, so every request carries an idempotency key.", "השולחים צריכים לנסות שוב, ולכן כל בקשה נושאת idempotency key.")),
      idem: n("data", "Redis", t("seen keys", "מפתחות שנראו"), t("Remembers keys, so a retry doesn't send a second message.", "זוכר מפתחות, כדי שניסיון חוזר לא ישלח הודעה שנייה."), t("Some duplicates get through. For an OTP that is fine; for a payment receipt it is annoying.", "חלק מהכפילויות עוברות. ב-OTP זה בסדר, בקבלה על תשלום זה מציק.")),
      bus: n("queue", "Kafka", t("high / normal / bulk", "high / normal / bulk"), t("A separate topic for each priority. Ten million marketing mails can't stand in front of a login code.", "topic נפרד לכל עדיפות. עשרה מיליון מיילים שיווקיים לא יכולים לעמוד לפני קוד כניסה."), t("With one queue, the login code arrives after it has expired.", "עם תור אחד, קוד הכניסה מגיע אחרי שפג תוקפו.")),
      router: n("svc", "Router", t("who, when, which channel", "למי, מתי, באיזה ערוץ"), t("Checks preferences and quiet hours, fills the template, and makes one job per channel.", "בודק העדפות ושעות שקטות, ממלא את התבנית, ויוצר משימה אחת לכל ערוץ."), t("Messages wait in Kafka. Nothing is lost.", "ההודעות מחכות ב-Kafka. שום דבר לא הולך לאיבוד.")),
      prefs: n("data", t("Preferences", "העדפות"), "Postgres + cache", t("Opt-out is a legal duty in many places, so it is checked just before sending.", "הסרה מרשימה היא חובה חוקית בהרבה מקומות, ולכן בודקים אותה ממש לפני השליחה."), t("When in doubt, hold marketing and send security messages.", "כשיש ספק, עוצרים שיווק ושולחים הודעות אבטחה.")),
      push: n("svc", "Push", "", t("Each channel has its own workers, speed and retries.", "לכל ערוץ יש workers, קצב וניסיונות חוזרים משלו."), t("Email and SMS go on as usual.", "אימייל ו-SMS ממשיכים כרגיל.")),
      email: n("svc", "Email", "", t("Sends slowly from a new domain, because mail providers judge your reputation.", "שולח לאט מ-domain חדש, כי ספקי דואר שופטים את המוניטין שלך."), t("Bad reputation means the spam folder, also for your important mail.", "מוניטין רע אומר תיקיית ספאם, גם למיילים החשובים שלך.")),
      sms: n("svc", "SMS", "", t("Costs money for every message, so it has the strictest limits.", "עולה כסף על כל הודעה, ולכן יש לו את ההגבלות הכי קשוחות."), t("Without limits, a bot that asks for codes writes your bill.", "בלי הגבלות, bot שמבקש קודים כותב לך את החשבון.")),
      prov: n("ext", t("Providers", "ספקים"), "APNs, SES, Twilio", t("They own the last mile. You control only how fast you call and what you do on an error.", "הקילומטר האחרון שלהם. אתה שולט רק בקצב הקריאות ובמה שעושים בשגיאה."), t("A circuit breaker stops the calls, and a second provider takes over for SMS and email.", "circuit breaker עוצר את הקריאות, וספק שני נכנס במקום ל-SMS ולאימייל.")),
      status: n("data", t("Delivery status", "סטטוס מסירה"), "Cassandra", t("Providers report back later by webhook. This answers \"did the user get it?\".", "הספקים מדווחים אחר כך ב-webhook. כאן נמצאת התשובה ל\"המשתמש קיבל?\"."), t("\"Sent\" is all you know, and sent isn't delivered.", "אתה יודע רק \"נשלח\", ונשלח זה לא נמסר."))
    },
    links: [["callers", "api"], ["api", "idem"], ["api", "bus", "async"], ["bus", "router", "async"], ["router", "prefs"], ["router", "push", "async"], ["router", "email", "async"], ["router", "sms", "async"], ["push", "prov"], ["email", "prov"], ["sms", "prov"], ["prov", "status", "async"]],
    steps: [
      { at: ["callers", "api", "idem"], say: t("Auth asks for a login code. The key is new, so the API accepts it and answers 202.", "ה-auth מבקש קוד כניסה. המפתח חדש, ולכן ה-API מקבל אותו ועונה 202.") },
      { at: ["api", "bus", "router"], say: t("It goes into the high topic. The marketing campaign is in bulk, in another line.", "הוא נכנס ל-topic של high. הקמפיין השיווקי נמצא ב-bulk, בתור אחר.") },
      { at: ["router", "prefs"], say: t("Quiet hours don't apply to login codes. The user chose SMS.", "שעות שקטות לא חלות על קודי כניסה. המשתמש בחר SMS.") },
      { at: ["router", "sms", "prov"], say: t("The SMS worker calls the provider. On a timeout it tries again with a growing delay, then switches provider.", "ה-worker של SMS קורא לספק. ב-timeout הוא מנסה שוב בהשהיה שגדלה, ואז מחליף ספק.") },
      { at: ["prov", "status"], say: t("Seconds later the provider's webhook says: delivered.", "כמה שניות אחר כך ה-webhook של הספק אומר: נמסר.") }
    ]
  };

  A["sd-chat"] = {
    t: t("Chat like WhatsApp", "צ'אט בסגנון WhatsApp"),
    rows: [["users"], ["lb"], ["gw", "sess"], ["chat", "db"], ["bus"], ["fan"], ["push"]],
    nodes: {
      users: n("ext", t("Phones and browsers", "טלפונים ודפדפנים"), "WebSocket", t("They keep one open connection, so the server can speak first.", "הם מחזיקים חיבור פתוח אחד, כדי שהשרת יוכל לדבר ראשון."), t("Phones disconnect all the time. The design treats that as normal.", "טלפונים מתנתקים כל הזמן. התכנון מתייחס לזה כמצב רגיל.")),
      lb: n("svc", "L4 load balancer", "", t("Places each new connection on a gateway and leaves it there.", "מניח כל חיבור חדש על gateway ומשאיר אותו שם."), t("After a gateway restart, thousands reconnect together. Clients must wait a random time.", "אחרי restart של gateway אלפים מתחברים ביחד. הלקוחות חייבים לחכות זמן אקראי.")),
      gw: n("svc", "Gateways", t("hold the sockets", "מחזיקים את ה-sockets"), t("Their only job is connections. The logic is elsewhere, so you can deploy it without disconnecting anyone.", "התפקיד היחיד שלהם הוא חיבורים. הלוגיקה במקום אחר, ולכן אפשר לעשות לה deploy בלי לנתק אף אחד."), t("Its users reconnect to another gateway and ask for what they missed.", "המשתמשים שלו מתחברים ל-gateway אחר ומבקשים את מה שפספסו.")),
      sess: n("data", "Redis", t("user -> gateway", "user -> gateway"), t("Among 1,000 gateways, it says which one holds Dana's socket.", "מבין 1,000 gateways, הוא אומר מי מחזיק את ה-socket של דנה."), t("Messages are still saved. Users get them on reconnect instead of at once.", "ההודעות עדיין נשמרות. המשתמשים מקבלים אותן בחיבור הבא ולא מיד.")),
      chat: n("svc", "Chat service", t("order, save, ack", "סדר, שמירה, אישור"), t("Gives each message a number inside its conversation, and says \"sent\" only after it was saved.", "נותן לכל הודעה מספר בתוך השיחה שלה, ואומר \"נשלח\" רק אחרי שהיא נשמרה."), t("The phone sends again with the same message ID, so there is no duplicate.", "הטלפון שולח שוב עם אותו message ID, ולכן אין כפילות.")),
      db: n("data", "Cassandra", t("by conversation", "לפי שיחה"), t("Heavy writes, and one main read: the last messages of a conversation.", "הרבה כתיבות, וקריאה עיקרית אחת: ההודעות האחרונות של שיחה."), t("No save, no \"sent\". Better a waiting clock than a lost message.", "אין שמירה, אין \"נשלח\". עדיף שעון שמחכה מהודעה שאבדה.")),
      bus: n("queue", "Kafka", "key = conv_id", t("The conversation is the key, so its messages stay in order.", "השיחה היא המפתח, ולכן ההודעות שלה נשארות בסדר."), t("Messages are safe in the database, and delivery is late.", "ההודעות בטוחות ב-database, והמסירה מתעכבת.")),
      fan: n("svc", "Fan-out workers", t("find the recipients", "מאתרים את הנמענים"), t("A group of 500 is 500 deliveries. The sender shouldn't wait for them.", "קבוצה של 500 היא 500 מסירות. השולח לא צריך לחכות להן."), t("Lag grows in Kafka. Add workers and it goes down.", "ה-lag גדל ב-Kafka. מוסיפים workers והוא יורד.")),
      push: n("ext", "APNs / FCM", t("offline users", "משתמשים לא מחוברים"), t("Wakes a phone that has no open connection.", "מעיר טלפון שאין לו חיבור פתוח."), t("The message appears when the app is opened.", "ההודעה מופיעה כשפותחים את האפליקציה."))
    },
    links: [["users", "lb", "both"], ["lb", "gw", "both"], ["gw", "sess"], ["gw", "chat"], ["chat", "db"], ["chat", "bus", "async"], ["bus", "fan", "async"], ["fan", "gw", "async"], ["fan", "push", "async"]],
    steps: [
      { at: ["users", "lb", "gw", "sess"], say: t("Dana opens the app. Her socket lands on gateway 17, and Redis writes that down.", "דנה פותחת את האפליקציה. ה-socket שלה נוחת על gateway 17, ו-Redis רושם את זה.") },
      { at: ["gw", "chat", "db"], say: t("Yossi writes to her. The chat service numbers the message, saves it, and only then shows him one check mark.", "יוסי כותב לה. ה-chat service ממספר את ההודעה, שומר אותה, ורק אז מראה לו סימן אחד.") },
      { at: ["chat", "bus", "fan"], say: t("Delivery is a separate job in the background.", "המסירה היא עבודה נפרדת ברקע.") },
      { at: ["fan", "gw"], say: t("Dana is on gateway 17, so the message goes there and down her socket.", "דנה על gateway 17, אז ההודעה הולכת לשם ויורדת ב-socket שלה.") },
      { at: ["fan", "push"], say: t("If she were offline, a push would wake the phone, and the app would ask for everything after the last number it has.", "אם היא לא הייתה מחוברת, push היה מעיר את הטלפון, והאפליקציה הייתה מבקשת כל מה שאחרי המספר האחרון שיש לה.") }
    ]
  };

  A["sd-news-feed"] = {
    t: t("News feed", "News feed"),
    rows: [["user"], ["gw"], ["post", "feed"], ["db", "cache"], ["bus", "fan"]],
    nodes: {
      user: n("ext", t("Clients", "לקוחות"), "", t("They open the feed far more often than they post. Reads must be cheap.", "הם פותחים את ה-feed הרבה יותר משהם מפרסמים. הקריאה חייבת להיות זולה."), t("If the feed takes 3 seconds, people close the app.", "אם ה-feed לוקח 3 שניות, אנשים סוגרים את האפליקציה.")),
      gw: n("svc", "API gateway", "", t("One entry for login, limits and routing. Pictures and video go through a CDN, not here.", "כניסה אחת ל-login, הגבלות וניתוב. תמונות ווידאו עוברים דרך CDN, לא כאן."), t("Everything is down, so it runs in several zones.", "הכול למטה, ולכן הוא רץ בכמה zones.")),
      post: n("svc", "Post service", t("saves a post", "שומר פוסט"), t("Saves once and returns. It doesn't wait until followers have it.", "שומר פעם אחת וחוזר. הוא לא מחכה עד שהפוסט יגיע לעוקבים."), t("You can't post, and you can still read.", "אי אפשר לפרסם, ועדיין אפשר לקרוא.")),
      feed: n("svc", "Feed service", t("builds the page", "בונה את העמוד"), t("Reads a ready list of IDs, adds posts of celebrities, loads the content and ranks it.", "קורא רשימה מוכנה של מזהים, מוסיף פוסטים של מפורסמים, טוען את התוכן ומדרג."), t("If ranking is slow, show newest first. Users hardly notice.", "אם הדירוג איטי, מציגים לפי זמן. המשתמשים כמעט לא שמים לב.")),
      db: n("data", "Posts DB", t("the truth", "מקור האמת"), t("Every post once, sharded. All the lists elsewhere can be rebuilt from here.", "כל פוסט פעם אחת, ב-shards. את כל הרשימות האחרות אפשר לבנות מחדש מכאן."), t("Loss here is real loss, so it is replicated and backed up.", "אובדן כאן הוא אובדן אמיתי, ולכן יש לו replicas וגיבויים.")),
      cache: n("data", "Redis feeds", t("a ready list per user", "רשימה מוכנה לכל משתמש"), t("Opening the feed is one read, not a query over 500 people you follow.", "פתיחת ה-feed היא קריאה אחת, ולא שאילתה על 500 אנשים שאתה עוקב אחריהם."), t("Rebuild a user's list when they come back. Nothing is lost.", "בונים מחדש את הרשימה כשהמשתמש חוזר. שום דבר לא אבד.")),
      bus: n("queue", "Kafka", "post_created", t("Separates \"saved\" from \"in everyone's feed\".", "מפריד בין \"נשמר\" לבין \"נמצא ב-feed של כולם\"."), t("New posts reach feeds late.", "פוסטים חדשים מגיעים ל-feeds באיחור.")),
      fan: n("svc", "Fan-out workers", t("write into the lists", "כותבים לרשימות"), t("Put the post ID into each follower's list. They skip celebrities: 50 million writes for one post is too many, so those are read on demand.", "מכניסים את מזהה הפוסט לרשימה של כל עוקב. הם מדלגים על מפורסמים: 50 מיליון כתיבות לפוסט אחד זה יותר מדי, ולכן אותם קוראים לפי דרישה."), t("Lag grows. The author sees the post, and followers see it later.", "ה-lag גדל. הכותב רואה את הפוסט, והעוקבים רואים אותו מאוחר יותר."))
    },
    links: [["user", "gw"], ["gw", "post"], ["gw", "feed"], ["post", "db"], ["feed", "cache"], ["feed", "db"], ["db", "bus", "async"], ["bus", "fan", "async"], ["fan", "cache", "async"]],
    steps: [
      { at: ["user", "gw", "post", "db"], say: t("A post is saved once, and the author gets an answer.", "פוסט נשמר פעם אחת, והכותב מקבל תשובה.") },
      { at: ["db", "bus", "fan"], say: t("An event wakes the fan-out workers, and they fetch the list of followers.", "אירוע מעיר את ה-fan-out workers, והם מביאים את רשימת העוקבים.") },
      { at: ["fan", "cache"], say: t("300 followers are 300 small writes. With 50 million followers, they skip this step.", "300 עוקבים הם 300 כתיבות קטנות. עם 50 מיליון עוקבים, מדלגים על הצעד הזה.") },
      { at: ["user", "gw", "feed", "cache"], say: t("A follower opens the feed. The list is already waiting.", "עוקב פותח את ה-feed. הרשימה כבר מחכה.") },
      { at: ["feed", "db"], say: t("Posts of celebrities are added now, at read time. This mix is the answer interviewers look for.", "פוסטים של מפורסמים מתווספים עכשיו, בזמן הקריאה. השילוב הזה הוא התשובה שמראיינים מחפשים.") }
    ]
  };

  A["sd-logging-pipeline"] = {
    t: t("Logging pipeline for 1,000 services", "Logging pipeline ל-1,000 שירותים"),
    rows: [["pods"], ["agent"], ["bus"], ["idx", "l2m", "arch"], ["hot", "prom", "cold"], ["q"]],
    nodes: {
      pods: n("svc", "Pods", "stdout", t("They write to a local file through stdout, so logging can't block them.", "הם כותבים לקובץ מקומי דרך stdout, ולכן הלוגים לא יכולים לחסום אותם."), t("A Pod in an error loop can write 50,000 lines a second. Limit it per Pod.", "Pod בלולאת שגיאות יכול לכתוב 50,000 שורות בשנייה. מגבילים לכל Pod.")),
      agent: n("svc", t("Node agent", "Agent על ה-node"), "Fluent Bit / Vector", t("Reads the files, adds labels, removes personal data and drops debug lines. Whatever you drop here you never pay for.", "קורא את הקבצים, מוסיף labels, מסיר מידע אישי וזורק שורות debug. על מה שזורקים כאן אף פעם לא משלמים."), t("One node is blind. If it is only slow, rotation deletes files it hasn't read.", "node אחד עיוור. אם הוא רק איטי, ה-rotation מוחק קבצים שהוא עוד לא קרא.")),
      bus: n("queue", "Kafka", t("24 h of replay", "replay של 24 שעות"), t("Absorbs a burst of 10 times, and lets three kinds of readers use the same stream.", "סופג פרץ של פי 10, ונותן לשלושה סוגי קוראים להשתמש באותו stream."), t("Agents buffer to disk for a while, then drop debug before errors.", "ה-agents שומרים על הדיסק זמן מה, ואז זורקים debug לפני שגיאות.")),
      idx: n("svc", "Indexers", "", t("Turn lines into something you can search, at their own speed.", "הופכים שורות למשהו שאפשר לחפש בו, בקצב שלהם."), t("Search lags. The lag in seconds is the number to alert on.", "החיפוש מפגר. ה-lag בשניות הוא המספר שעליו מתריעים.")),
      l2m: n("svc", t("Logs to metrics", "Logs ל-metrics"), "", t("Counts errors as they pass. A counter costs far less than keeping a million equal lines.", "סופר שגיאות תוך כדי מעבר. מונה עולה הרבה פחות משמירה של מיליון שורות זהות."), t("Alerts based on logs go quiet, so alert on missing data too.", "התראות שמבוססות על לוגים משתתקות, ולכן מתריעים גם על מידע חסר.")),
      arch: n("svc", "Archiver", "", t("Packs lines into compressed Parquet files.", "אורז שורות לקובצי Parquet דחוסים."), t("It continues from its place in Kafka, if it is back within 24 hours.", "הוא ממשיך מהמקום שלו ב-Kafka, אם הוא חוזר תוך 24 שעות.")),
      hot: n("data", t("Search store", "אחסון לחיפוש"), t("Loki / ClickHouse, 30 d", "Loki / ClickHouse, 30 יום"), t("Indexing labels instead of every word is the biggest saving in the whole design.", "אינדוקס של labels במקום כל מילה הוא החיסכון הכי גדול בכל התכנון."), t("Nobody can search during an incident. Run it apart from what it watches.", "אי אפשר לחפש בזמן תקלה. מריצים אותו בנפרד ממה שהוא מנטר.")),
      prom: n("data", "Prometheus", "", t("Keeps the counts for alerts and dashboards.", "שומר את הספירות בשביל התראות ו-dashboards."), t("You lose alerts, and the logs are still there.", "מאבדים התראות, והלוגים עדיין שם.")),
      cold: n("data", "S3 Glacier", t("years, for audits", "שנים, ל-audit"), t("Very cheap, and slow to read. Remove personal data before it gets here.", "זול מאוד, ואיטי לקריאה. מסירים מידע אישי לפני שהוא מגיע לכאן."), t("Nothing happens today. The auditor will ask in a year.", "היום לא קורה כלום. ה-auditor ישאל בעוד שנה.")),
      q: n("svc", "Queriers + Grafana", "", t("Search in parallel, with a limit per team, so one heavy query can't stop everyone.", "מחפשים במקביל, עם הגבלה לכל צוות, כדי ששאילתה כבדה אחת לא תעצור את כולם."), t("The data is safe and nobody can see it. kubectl logs is the fallback.", "המידע בטוח ואף אחד לא רואה אותו. הגיבוי הוא kubectl logs."))
    },
    links: [["pods", "agent", "async"], ["agent", "bus", "async"], ["bus", "idx", "async"], ["bus", "l2m", "async"], ["bus", "arch", "async"], ["idx", "hot"], ["l2m", "prom"], ["arch", "cold"], ["q", "hot"], ["q", "prom"]],
    steps: [
      { at: ["pods", "agent"], say: t("The app writes a line and forgets it. The agent reads it, adds labels and removes personal data.", "האפליקציה כותבת שורה ושוכחת ממנה. ה-agent קורא אותה, מוסיף labels ומסיר מידע אישי.") },
      { at: ["agent", "bus"], say: t("It goes to Kafka, and from here on nobody upstream has to wait.", "היא נכנסת ל-Kafka, ומכאן אף אחד לפני זה לא צריך לחכות.") },
      { at: ["bus", "idx", "l2m", "arch"], say: t("Three readers take the same line, each at its own pace and for its own purpose.", "שלושה קוראים לוקחים את אותה שורה, כל אחד בקצב שלו ולמטרה שלו.") },
      { at: ["idx", "hot", "q"], say: t("An engineer searches by service and time. Those are exactly the labels that were indexed.", "מהנדס מחפש לפי שירות וזמן. אלה בדיוק ה-labels שנכנסו לאינדקס.") }
    ]
  };

  A["sd-payments-ledger"] = {
    t: t("Payments and ledger", "תשלומים ו-ledger"),
    rows: [["client"], ["api"], ["orch", "proc"], ["db"], ["relay", "recon"], ["bus"]],
    nodes: {
      client: n("ext", t("Client", "לקוח"), "Idempotency-Key", t("Sends the same key on every retry of the same payment.", "שולח את אותו מפתח בכל ניסיון חוזר של אותו תשלום."), t("After a timeout, the client can't know if it paid. The key makes a retry safe.", "אחרי timeout הלקוח לא יודע אם שילם. המפתח הופך ניסיון חוזר לבטוח.")),
      api: n("svc", "Payments API", t("one key, one payment", "מפתח אחד, תשלום אחד"), t("Writes the key first. If it is already there, it returns the stored answer.", "כותב קודם את המפתח. אם הוא כבר קיים, מחזיר את התשובה השמורה."), t("Clients retry later, without a double charge.", "הלקוחות מנסים שוב אחר כך, בלי חיוב כפול.")),
      orch: n("svc", "Orchestrator", t("state machine", "state machine"), t("Moves a payment through known states, so after a crash it knows where to continue.", "מעביר תשלום בין מצבים ידועים, ולכן אחרי קריסה הוא יודע מאיפה להמשיך."), t("Another instance reads the state and goes on.", "instance אחר קורא את המצב וממשיך.")),
      proc: n("ext", t("Card processor", "חברת הסליקה"), "", t("Moves the real money. It gets its own idempotency key.", "מעבירה את הכסף האמיתי. היא מקבלת idempotency key משלה."), t("A timeout isn't a failure. Ask for the status before you try again.", "timeout הוא לא כישלון. שואלים מה הסטטוס לפני שמנסים שוב.")),
      db: n("data", "Postgres ledger", t("append only", "רק מוסיפים"), t("State, balanced entries and the event are saved in one transaction. Mistakes are fixed with a new entry, never an update.", "מצב, רישומים מאוזנים והאירוע נשמרים ב-transaction אחת. טעות מתקנים ברישום חדש, אף פעם לא ב-update."), t("Stop taking payments. Here being correct comes before being available.", "מפסיקים לקבל תשלומים. כאן נכונות קודמת לזמינות.")),
      relay: n("svc", "Outbox relay", "", t("Reads saved events and publishes them. This solves \"saved, but the event was never sent\".", "קורא אירועים שנשמרו ומפרסם אותם. זה פותר את \"נשמר, אבל האירוע אף פעם לא נשלח\"."), t("Events are late, not lost. Some may arrive twice.", "האירועים מתעכבים, לא אובדים. חלק יכולים להגיע פעמיים.")),
      recon: n("svc", "Reconciler", t("every night", "כל לילה"), t("Compares your ledger with the files of the processor and the bank. It finds what every other part missed.", "משווה את ה-ledger שלך לקבצים של הסליקה והבנק. הוא מוצא את מה שכל השאר פספסו."), t("Differences pile up quietly until an accountant finds them.", "הפרשים מצטברים בשקט עד שרואה חשבון מוצא אותם.")),
      bus: n("queue", "Kafka", "payment.captured", t("Orders, mails and payouts learn about the payment without slowing it.", "הזמנות, מיילים והעברות לומדים על התשלום בלי להאט אותו."), t("The money is correct, and the order confirmation is late.", "הכסף נכון, ואישור ההזמנה מתעכב."))
    },
    links: [["client", "api"], ["api", "orch"], ["orch", "proc", "both"], ["orch", "db"], ["db", "relay", "async"], ["db", "recon", "async"], ["relay", "bus", "async"]],
    steps: [
      { at: ["client", "api"], say: t("The user presses Pay twice. Same key, so there is one payment.", "המשתמש לוחץ על תשלום פעמיים. אותו מפתח, ולכן יש תשלום אחד.") },
      { at: ["api", "orch", "proc"], say: t("The state is saved as \"authorizing\" before the call to the processor. If we crash now, we know what to check.", "המצב נשמר כ-\"authorizing\" לפני הקריאה לסליקה. אם נקרוס עכשיו, נדע מה לבדוק.") },
      { at: ["orch", "db"], say: t("Approved. One transaction writes the state, two entries that add up to zero, and the event.", "אושר. transaction אחת כותבת את המצב, שני רישומים שמסתכמים באפס, ואת האירוע.") },
      { at: ["db", "relay", "bus"], say: t("The relay publishes the event, and the order moves on.", "ה-relay מפרסם את האירוע, וההזמנה מתקדמת.") },
      { at: ["db", "recon"], say: t("At night everything is compared with the bank. In payments, you prove it and don't assume it.", "בלילה הכול מושווה מול הבנק. בתשלומים מוכיחים, לא מניחים.") }
    ]
  };

  A["sd-web-crawler"] = {
    t: t("Web crawler", "Web crawler"),
    rows: [["seeds"], ["front"], ["fetch", "dns"], ["web"], ["parse"], ["seen", "raw", "bus"]],
    nodes: {
      seeds: n("ext", t("Seeds and sitemaps", "Seeds ו-sitemaps"), "", t("The first URLs, and the ones that are due for another visit.", "ה-URLs הראשונים, ואלה שהגיע זמנם לביקור נוסף."), t("Pages that nobody links to are never found.", "דפים שאף אחד לא מקשר אליהם אף פעם לא נמצאים.")),
      front: n("queue", "URL frontier", t("what is next, and when", "מה הבא, ומתי"), t("Two questions in one place: which page matters most, and is this site allowed to get a request now?", "שתי שאלות במקום אחד: איזה דף הכי חשוב, והאם מותר עכשיו לשלוח בקשה לאתר הזה?"), t("With a plain queue you hit one site with 1,000 requests and get blocked.", "עם תור רגיל אתה שולח 1,000 בקשות לאתר אחד ונחסם.")),
      fetch: n("svc", "Fetchers", t("async I/O", "async I/O"), t("They mostly wait for the network, so each one holds about 500 connections.", "הם בעיקר מחכים לרשת, ולכן כל אחד מחזיק בערך 500 חיבורים."), t("Its lease on the URL expires and another fetcher takes it.", "ה-lease שלו על ה-URL פג, ו-fetcher אחר לוקח אותו.")),
      dns: n("data", "DNS + robots", t("cache", "cache"), t("At this rate DNS is a bottleneck. robots.txt says what you may read.", "בקצב הזה DNS הוא צוואר בקבוק. robots.txt אומר מה מותר לקרוא."), t("No robots.txt because of a server error means: wait, don't crawl.", "אין robots.txt בגלל שגיאת שרת? מחכים, לא סורקים.")),
      web: n("ext", t("The Internet", "האינטרנט"), "", t("Slow, broken and sometimes hostile. Every answer has a limit on size and time.", "איטי, שבור ולפעמים עוין. לכל תשובה יש הגבלה על גודל וזמן."), t("Without limits, one endless page holds a worker forever.", "בלי הגבלות, דף אינסופי אחד תופס worker לתמיד.")),
      parse: n("svc", "Parser", t("text, links, SimHash", "טקסט, קישורים, SimHash"), t("Takes out text and links, and recognises a page that is almost the same as another one.", "מוציא טקסט וקישורים, ומזהה דף שכמעט זהה לדף אחר."), t("Raw pages are saved, so you can parse again after fixing a bug.", "הדפים הגולמיים נשמרים, ולכן אפשר לעשות parse שוב אחרי תיקון באג.")),
      seen: n("data", "Bloom filter", t("seen this URL?", "ראינו את ה-URL?"), t("Answers for billions of URLs from little memory. New links go back to the frontier.", "עונה על מיליארדי URLs מזיכרון קטן. קישורים חדשים חוזרים ל-frontier."), t("It can wrongly say \"seen\", and you miss a page. It never says \"new\" about a URL it has seen.", "הוא יכול לטעות ולהגיד \"ראינו\", ואז מפספסים דף. הוא אף פעם לא אומר \"חדש\" על URL שראה.")),
      raw: n("data", "S3", "WARC", t("Keeps the page as it arrived.", "שומר את הדף כמו שהגיע."), t("Every parser bug would mean crawling again.", "כל באג ב-parser היה דורש סריקה מחדש.")),
      bus: n("queue", "Kafka", "crawl.pages", t("Feeds the search index and the link graph.", "מזין את אינדקס החיפוש ואת גרף הקישורים."), t("The index is late, and the crawl goes on.", "האינדקס מתעכב, והסריקה ממשיכה."))
    },
    links: [["seeds", "front"], ["front", "fetch"], ["fetch", "dns"], ["fetch", "web", "both"], ["web", "parse"], ["parse", "seen"], ["parse", "raw"], ["parse", "bus", "async"], ["seen", "front", "async"]],
    steps: [
      { at: ["seeds", "front"], say: t("URLs enter the frontier with a priority. Each site has its own line.", "URLs נכנסים ל-frontier עם עדיפות. לכל אתר יש תור משלו.") },
      { at: ["front", "fetch", "dns"], say: t("A URL is handed out only when its site may get another request. The fetcher checks robots.txt.", "URL יוצא רק כשמותר לשלוח לאתר שלו עוד בקשה. ה-fetcher בודק את robots.txt.") },
      { at: ["fetch", "web", "parse"], say: t("The page arrives, within limits on size and time, and goes to the parser.", "הדף מגיע, בתוך הגבלות של גודל וזמן, ועובר ל-parser.") },
      { at: ["parse", "raw", "bus"], say: t("The raw page is stored, and an event tells the index that there is something new.", "הדף הגולמי נשמר, ואירוע אומר לאינדקס שיש משהו חדש.") },
      { at: ["parse", "seen", "front"], say: t("Links that weren't seen go back to the frontier. This loop is the crawler.", "קישורים שעוד לא נראו חוזרים ל-frontier. הלולאה הזאת היא ה-crawler.") }
    ]
  };

  A["sd-ticket-booking"] = {
    t: t("Ticket booking", "הזמנת כרטיסים"),
    rows: [["fans"], ["cdn"], ["wait"], ["gw"], ["seats", "book", "order"], ["bitmap", "db", "pay"], ["bus"]],
    nodes: {
      fans: n("ext", t("2 million fans", "2 מיליון מעריצים"), t("at 10:00 sharp", "בדיוק ב-10:00"), t("Everyone arrives in the same second, for 50,000 seats.", "כולם מגיעים באותה שנייה, ל-50,000 מקומות."), t("Autoscaling is too slow for this. You must plan the wave.", "autoscaling איטי מדי לזה. חייבים לתכנן את הגל.")),
      cdn: n("ext", "CDN / WAF", t("static page, bots out", "דף סטטי, בלי bots"), t("Serves the waiting page without touching your servers and stops simple bots.", "מגיש את דף ההמתנה בלי לגעת בשרתים שלך, ועוצר bots פשוטים."), t("2 million page loads fall on you.", "2 מיליון טעינות דף נופלות עליך.")),
      wait: n("queue", "Waiting room", t("lets N in per minute", "מכניס N בדקה"), t("Turns a wave into a steady flow and gives a signed token to those who may enter.", "הופך גל לזרם קבוע, ונותן token חתום למי שמותר לו להיכנס."), t("The database becomes the queue, and it is bad at it.", "ה-database הופך לתור, והוא גרוע בזה.")),
      gw: n("svc", "API gateway", t("checks the token", "בודק את ה-token"), t("No token, no entry. That also closes the back door for scripts.", "אין token, אין כניסה. זה סוגר גם את הדלת האחורית לסקריפטים."), t("People skip the line by calling the API directly.", "אנשים עוקפים את התור בקריאה ישירה ל-API.")),
      seats: n("svc", "Seat map", t("may be a bit old", "יכול להיות קצת ישן"), t("Shows what is free. It is read constantly, so it comes from a cache.", "מראה מה פנוי. קוראים אותו כל הזמן, ולכן הוא מגיע מ-cache."), t("A stale map is fine: the booking service has the last word.", "מפה לא עדכנית זה בסדר: המילה האחרונה היא של ה-booking.")),
      book: n("svc", "Booking", t("holds a seat", "שומר מקום"), t("Takes a seat for a few minutes with one conditional update: only if it is still free.", "תופס מקום לכמה דקות ב-update מותנה אחד: רק אם הוא עדיין פנוי."), t("Without the condition, two people buy seat 14.", "בלי התנאי, שני אנשים קונים את מקום 14.")),
      order: n("svc", "Checkout", "", t("Extends the hold, charges once, and turns the hold into a sale.", "מאריך את השמירה, מחייב פעם אחת, והופך את השמירה למכירה."), t("Holds expire and the seats go back on sale.", "השמירות פגות והמקומות חוזרים למכירה.")),
      bitmap: n("data", "Redis", t("one bit per seat", "ביט לכל מקום"), t("50,000 seats fit in about 6 KB, so the whole map is one small read.", "50,000 מקומות נכנסים בערך ב-6 KB, ולכן כל המפה היא קריאה קטנה אחת."), t("Rebuild it from Postgres.", "בונים אותו מחדש מ-Postgres.")),
      db: n("data", "Postgres", t("sharded by event", "shards לפי אירוע"), t("The only place that decides who has a seat. Correct before fast.", "המקום היחיד שמחליט למי יש מקום. קודם נכון, אחר כך מהיר."), t("Stop selling. Never guess about seats.", "עוצרים את המכירה. אף פעם לא מנחשים לגבי מקומות.")),
      pay: n("ext", t("Payment provider", "ספק תשלומים"), "webhook", t("Slow and outside your control, so the hold must last longer than a payment.", "איטי ולא בשליטתך, ולכן השמירה חייבת להימשך יותר מתשלום."), t("If the hold ended before the payment did: check the seat again, or refund.", "השמירה נגמרה לפני התשלום? בודקים שוב את המקום, או מחזירים כסף.")),
      bus: n("queue", "Kafka", t("tickets, mail, seat map", "כרטיסים, מייל, מפה"), t("Issues the ticket and updates the map after the sale.", "מנפיק את הכרטיס ומעדכן את המפה אחרי המכירה."), t("The seat is yours, and the mail is late.", "המקום שלך, והמייל מתעכב."))
    },
    links: [["fans", "cdn"], ["cdn", "wait"], ["wait", "gw"], ["gw", "seats"], ["gw", "book"], ["gw", "order"], ["seats", "bitmap"], ["book", "db"], ["order", "db"], ["order", "pay", "both"], ["db", "bus", "async"]],
    steps: [
      { at: ["fans", "cdn", "wait"], say: t("At 10:00 two million people get a static page and a place in line.", "ב-10:00 שני מיליון אנשים מקבלים דף סטטי ומקום בתור.") },
      { at: ["wait", "gw", "seats", "bitmap"], say: t("A few thousand a minute come in and see the map. It may be two seconds old.", "כמה אלפים בדקה נכנסים ורואים את המפה. היא יכולה להיות ישנה בשתי שניות.") },
      { at: ["gw", "book", "db"], say: t("Two people press seat 14. Postgres updates one row, and the other one gets \"already taken\".", "שני אנשים לוחצים על מקום 14. Postgres מעדכן שורה אחת, והשני מקבל \"כבר נתפס\".") },
      { at: ["gw", "order", "pay"], say: t("The winner pays while the seat is held.", "מי שזכה משלם בזמן שהמקום שמור.") },
      { at: ["order", "db", "bus"], say: t("Held becomes sold, and everything else happens in the background.", "\"שמור\" הופך ל\"נמכר\", וכל השאר קורה ברקע.") }
    ]
  };
})();
