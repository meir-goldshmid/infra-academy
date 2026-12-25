// Platform interview gaps: security telemetry & detection platform (lesson), three senior design cases,
// one on-call scenario (TLS for one customer behind a CDN/WAF), one coding problem (restarting pods), glossary.
window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };
INFRA.designs = INFRA.designs || [];
INFRA.problems = INFRA.problems || [];

/* ------------------------------------------------------------------ */
/* Lesson: security telemetry & detection platform                     */
/* ------------------------------------------------------------------ */
INFRA.lessons.push({
  id: "sec-detection-platform",
  track: "architecture",
  order: 100,
  icon: "🛡️",
  level: 3,
  minutes: 22,
  title: {
    en: "Building a security telemetry & detection platform (XDR/SIEM style)",
    he: "בניית פלטפורמת טלמטריה וזיהוי איומים (בסגנון XDR/SIEM)"
  },
  tldr: {
    en: "Agents ship events over mTLS to collectors that take the tenant from the certificate; Kafka buffers and allows replay; a stream layer normalizes to one schema (OCSF), enriches and dedupes; detections run as tested code (Sigma + stateful Flink jobs); alerts flow to response. Hot search for 30 days, Parquet on object storage for a year, and the platform itself is hardened like a crown jewel.",
    he: "Agents שולחים אירועים ב-mTLS ל-collectors שלוקחים את ה-tenant מהתעודה; Kafka מחזיק buffer ומאפשר replay; שכבת stream מנרמלת לסכמה אחת (OCSF), מעשירה ומורידה כפילויות; הזיהויים רצים כקוד שנבדק (Sigma ועוד jobs עם state ב-Flink); ההתראות זורמות לתגובה. חיפוש חם ל-30 יום, Parquet על object storage לשנה, ואת הפלטפורמה עצמה מקשיחים כמו את הנכס הכי רגיש בארגון."
  },
  intro: {
    en: `<p>A customer calls: an attacker logged in with a stolen password on Tuesday, and your security product said nothing. The events are all there. But the login records use one format, the process records another, the rule that should have connected them was never tested, and the search for last Tuesday takes 20 minutes.</p>
<p>Products that collect security events and find attacks in them are called SIEM or XDR. In this lesson we'll design one, from the agent on a laptop to the alert, and calculate what it costs to store. By the end you'll be able to draw the pipeline, say what protects each stage, and explain how a new rule reaches production without waking everybody up.</p>`,
    he: `<p>לקוח מתקשר: תוקף התחבר ביום שלישי עם סיסמה גנובה, ומוצר האבטחה שלך לא אמר כלום. כל האירועים נמצאים אצלך. אבל רשומות ההתחברות כתובות בפורמט אחד ורשומות ה-process באחר, החוק שהיה אמור לחבר ביניהן אף פעם לא נבדק, והחיפוש על יום שלישי לוקח 20 דקות.</p>
<p>למוצרים שאוספים אירועי אבטחה ומוצאים בהם מתקפות קוראים SIEM או XDR. בשיעור הזה נתכנן אחד כזה, מה-agent על הלפטופ ועד ההתראה, ונחשב כמה עולה לאחסן הכול. בסוף תוכל לצייר את ה-pipeline, להגיד מה מגן על כל שלב, ולהסביר איך חוק חדש מגיע ל-production בלי להעיר את כולם.</p>`
  },
  analogy: {
    en: "Think of a national weather service. Thousands of stations (agents) send readings in different units and formats; regional hubs (collectors) check each station's badge and bundle the readings; a central conveyor belt (Kafka) keeps a few days of everything so nothing is lost when a forecaster's computer crashes; a translation desk (normalizer) converts everything to Celsius and one format and attaches the station's location; forecasters (detections) look for patterns like 'pressure falling fast for 3 hours'; and a storm alert goes out to the civil-defence team (SOAR). The archive of old readings is kept cheaply in the basement, because one day someone will ask 'did this happen last spring too?'",
    he: "תחשוב על שירות מטאורולוגי ארצי. אלפי תחנות (agents) שולחות מדידות ביחידות ובפורמטים שונים; מרכזים אזוריים (collectors) בודקים את התג של כל תחנה ואורזים את המדידות; מסוע מרכזי (Kafka) שומר כמה ימים של הכל, כך ששום דבר לא הולך לאיבוד כשהמחשב של חזאי קורס; שולחן תרגום (normalizer) ממיר הכל לצלזיוס ולפורמט אחד ומצמיד את המיקום של התחנה; החזאים (detections) מחפשים דפוסים כמו 'לחץ שיורד מהר במשך 3 שעות'; והתרעת סערה יוצאת לצוות פיקוד העורף (SOAR). הארכיון של המדידות הישנות נשמר בזול במרתף, כי יום אחד מישהו ישאל 'זה קרה גם באביב שעבר?'"
  },
  sections: [
    {
      h: { en: "The pipeline end to end", he: "ה-pipeline מקצה לקצה" },
      body: {
        en: `<p>However different these products look from outside, inside there are the same six stages. Name them before you draw anything:</p>
<ol>
<li><strong>Sensors and agents</strong> produce the events: endpoint agents (process, file, network), cloud audit logs (CloudTrail, Azure Activity, GCP Audit), identity provider logs, firewall, DNS and proxy logs, and SaaS APIs.</li>
<li><strong>Collectors</strong> are stateless HTTPS or gRPC endpoints behind a load balancer. They authenticate, validate, batch and write to Kafka. Nothing else.</li>
<li><strong>Kafka</strong> is the shock absorber, and the log you can replay.</li>
<li><strong>Normalize and enrich</strong>: parse each source into one schema, add context, drop duplicates.</li>
<li><strong>Detect</strong>: stateless rules, stateful correlation, ML scoring.</li>
<li><strong>Alert and respond</strong>: group alerts into incidents, notify people, and run SOAR playbooks, automated responses such as isolating a host or disabling a user.</li>
</ol>
<p>Storage hangs off the side. A <strong>hot</strong> search store serves investigations, and a <strong>cold</strong> columnar archive serves hunting and compliance.</p>
<blockquote>💡 Real world: the main design pressure is not the happy path. It's a 10x burst when one tenant gets attacked (or turns on debug logging by mistake), and it arrives exactly when detection must not lag.</blockquote>
<p>That burst hits the collectors first, so let's start there.</p>`,
        he: `<p>המוצרים האלה נראים שונים מבחוץ, אבל מבפנים יש בהם אותם שישה שלבים. תן להם שם לפני שאתה מצייר משהו:</p>
<ol>
<li><strong>חיישנים ו-agents</strong> מייצרים את האירועים: agents על endpoints (אירועי process, קבצים ורשת), audit logs של הענן (CloudTrail, Azure Activity, GCP Audit), לוגים של ספק הזהויות, לוגים של firewall, DNS ו-proxy, וגם APIs של SaaS.</li>
<li><strong>Collectors</strong> הם endpoints של HTTPS או gRPC בלי state, מאחורי load balancer. הם מאמתים, בודקים תקינות, אורזים ל-batches וכותבים ל-Kafka. לא יותר.</li>
<li><strong>Kafka</strong> הוא בולם הזעזועים, והלוג שאפשר לעשות לו replay.</li>
<li><strong>נרמול והעשרה</strong>: מפרקים כל מקור לסכמה אחת, מוסיפים הקשר ומורידים כפילויות.</li>
<li><strong>זיהוי</strong>: חוקים בלי state, קורלציה עם state, וניקוד של ML.</li>
<li><strong>התראה ותגובה</strong>: מאחדים התראות ל-incidents, מודיעים לאנשים, ומריצים playbooks של SOAR, כלומר תגובות אוטומטיות כמו בידוד מחשב או נטרול משתמש.</li>
</ol>
<p>האחסון יושב בצד. store <strong>חם</strong> משרת חיפוש בזמן חקירה, וארכיון <strong>קר</strong> בפורמט עמודות משרת hunting ו-compliance.</p>
<blockquote>💡 מהשטח: הלחץ העיקרי על התכנון הוא לא המסלול השמח. זה burst של פי 10 כש-tenant אחד מותקף (או מדליק בטעות debug logging), והוא מגיע בדיוק כשאסור לזיהוי לפגר.</blockquote>
<p>ה-burst הזה פוגע קודם ב-collectors, אז נתחיל מהם.</p>`
      }
    },
    {
      h: { en: "Collectors: identity from the certificate, backpressure, local buffers", he: "Collectors: זהות מהתעודה, backpressure ו-buffer מקומי" },
      body: {
        en: `<p>The first question about every batch is whose it is. Each agent gets a client certificate when it enrolls, short-lived and rotated automatically. The collector terminates <strong>mTLS</strong>, TLS in which the client proves its identity too, and takes <code>tenant_id</code> and <code>agent_id</code> from the certificate's subject or SAN.</p>
<p>The payload may also contain a <code>tenant_id</code>, but the collector doesn't believe it. If it did, one compromised agent could write fake events into another customer's stream. In the code, look at where <code>tenant</code> comes from:</p>
<pre>// collector, per request
tenant := cert.URIs[0]   // spiffe://ingest/tenant/tenant-42/agent/7f3c
if body.TenantID != "" &amp;&amp; body.TenantID != tenant { return 403 }
batch.Headers["tenant_id"] = tenant
kafka.Produce(topic, key = tenant + ":" + sourceID, batch)</pre>
<p>The identity comes from the certificate, a payload that disagrees gets 403, and the verified tenant travels on in the Kafka header and key.</p>
<p>Next, how the data moves. Agents send compressed <strong>batches</strong>, for example up to 1 MB or 5 s, whichever comes first. The collector writes to Kafka with <code>acks=all</code>, <code>linger.ms=20</code> and <code>compression.type=zstd</code>, and answers <code>202</code> only after the broker confirmed. So a 202 is a promise that the events are safe.</p>
<p>And when it can't keep that promise, it says so. This is <strong>backpressure</strong>: if Kafka is slow or a tenant is over its quota, the collector returns <code>429</code> with <code>Retry-After</code>. The agent keeps the events in a <strong>local disk buffer</strong> (for example 1-2 GB or 24 h) and retries with jitter, so a 20-minute backend incident loses nothing. The quota is per tenant, so one noisy customer can't starve the rest.</p>
<blockquote>⚠️ Production tip: decide what the agent drops first when its buffer fills. Verbose, low-value events (for example every DNS answer) should go before process-creation and authentication events. Make that priority list explicit, and show it in the agent's health metrics.</blockquote>
<p>The events are in Kafka now, but every vendor still speaks its own language.</p>`,
        he: `<p>השאלה הראשונה על כל batch היא של מי הוא. כל agent מקבל client certificate בזמן ה-enrollment, קצר-חיים ומתחלף אוטומטית. ה-collector מסיים את ה-<strong>mTLS</strong>, כלומר TLS שבו גם הלקוח מוכיח את הזהות שלו, ולוקח את <code>tenant_id</code> ואת <code>agent_id</code> מה-subject או מה-SAN של התעודה.</p>
<p>גם ב-payload יכול להיות <code>tenant_id</code>, אבל ה-collector לא מאמין לו. אם היה מאמין, agent אחד שנפרץ היה יכול לכתוב אירועים מזויפים ל-stream של לקוח אחר. בקוד, שים לב מאיפה מגיע <code>tenant</code>:</p>
<pre>// collector, per request
tenant := cert.URIs[0]   // spiffe://ingest/tenant/tenant-42/agent/7f3c
if body.TenantID != "" &amp;&amp; body.TenantID != tenant { return 403 }
batch.Headers["tenant_id"] = tenant
kafka.Produce(topic, key = tenant + ":" + sourceID, batch)</pre>
<p>הזהות מגיעה מהתעודה, payload שלא מסכים איתה מקבל 403, וה-tenant המאומת ממשיך הלאה ב-header וב-key של Kafka.</p>
<p>עכשיו, איך הנתונים זזים. ה-agents שולחים <strong>batches</strong> דחוסים, למשל עד 1 MB או 5 שניות, מה שמגיע קודם. ה-collector כותב ל-Kafka עם <code>acks=all</code>, <code>linger.ms=20</code> ו-<code>compression.type=zstd</code>, ומחזיר <code>202</code> רק אחרי שה-broker אישר. לכן 202 הוא הבטחה שהאירועים שמורים.</p>
<p>וכשהוא לא יכול לעמוד בהבטחה, הוא אומר את זה. זה <strong>backpressure</strong>: אם Kafka איטי או ש-tenant עבר את ה-quota שלו, ה-collector מחזיר <code>429</code> עם <code>Retry-After</code>. ה-agent שומר את האירועים ב-<strong>buffer מקומי על דיסק</strong> (למשל 1-2 GB או 24 שעות) ומנסה שוב עם jitter, ולכן תקלה של 20 דקות ב-backend לא מאבדת כלום. ה-quota היא לכל tenant, ולכן לקוח רועש אחד לא יכול להרעיב את השאר.</p>
<blockquote>⚠️ טיפ מ-production: החלט מראש מה ה-agent זורק קודם כשה-buffer מתמלא. אירועים מפורטים וזולי ערך (למשל כל תשובת DNS) צריכים ללכת לפני אירועים של יצירת process ושל אימות. כתוב את רשימת העדיפויות במפורש, והצג אותה במטריקות הבריאות של ה-agent.</blockquote>
<p>האירועים כבר ב-Kafka, אבל כל vendor עדיין מדבר בשפה שלו.</p>`
      }
    },
    {
      h: { en: "Kafka, normalization and enrichment", he: "Kafka, נרמול והעשרה" },
      body: {
        en: `<p>First, how they lie in Kafka. The topic <code>raw.events</code> is keyed by <code>tenant:source</code>. The tenant alone would be a mistake, because one huge customer would become one hot partition. Each event has three copies (RF=3) with <code>min.insync.replicas=2</code>, and stays for 48-72 h, or longer with tiered storage. Big tenants can get their own topic, so that a burst or a replay touches only them.</p>
<p>That retention is your <strong>replay</strong> window. When a parser bug ships, you fix it, reset the consumer group to a point before the bug, and process everything again. This is why the raw topic is kept separate from the parsed one.</p>
<p>Now the languages. To <strong>normalize</strong> is to translate every source into one schema, so that a single rule works for every vendor. <strong>OCSF</strong> (Open Cybersecurity Schema Framework) defines event classes such as Process Activity, Authentication and Network Activity, with typed fields. Elastic Common Schema is the other common choice. Keep the original event, or a pointer to it, next to the normalized one, because investigators and future parsers will need it.</p>
<p>A normalized event still says little. "User svc_backup logged in from 203.0.113.7" becomes interesting when you know who that is. To <strong>enrich</strong> is to add what the detection will need: the asset (owner, criticality, OS), the user (department, privileged or not), GeoIP and ASN, and matches with threat intel (known bad IPs, domains, hashes). Load these as broadcast state or a local cache that refreshes every few minutes. Never call an external API per event at 2M events/s.</p>
<p>Finally, <strong>dedupe</strong>. Agents retry and collectors retry, so duplicates are normal. Give each event a stable <code>event_uid</code> (agent id plus a sequence number, or a hash of the raw event). A keyed dedupe with a short TTL, a few minutes, catches nearly all of them. Idempotent writes downstream, with <code>event_uid</code> as the document id, catch the rest.</p>
<p>Every event now has one shape, some context and one copy. We can start looking for attackers.</p>`,
        he: `<p>קודם, איך הם מסודרים ב-Kafka. ה-topic שנקרא <code>raw.events</code> מחולק לפי המפתח <code>tenant:source</code>. ה-tenant לבדו היה טעות, כי לקוח ענק אחד היה הופך ל-partition חם אחד. לכל אירוע יש שלושה עותקים (RF=3) עם <code>min.insync.replicas=2</code>, והוא נשמר 48-72 שעות, או יותר עם tiered storage. tenants גדולים יכולים לקבל topic משלהם, כדי ש-burst או replay ייגעו רק בהם.</p>
<p>ה-retention הזה הוא חלון ה-<strong>replay</strong> שלך. כשבאג ב-parser עולה ל-production, מתקנים אותו, מחזירים את ה-consumer group לנקודה שלפני הבאג, ומעבדים הכול מחדש. בגלל זה ה-topic הגולמי נשמר בנפרד מזה שאחרי ה-parsing.</p>
<p>עכשיו לשפות. <strong>נרמול</strong> הוא תרגום של כל מקור לסכמה אחת, כדי שחוק אחד יעבוד על כל ה-vendors. <strong>OCSF</strong> (קיצור של Open Cybersecurity Schema Framework) מגדירה מחלקות אירועים כמו Process Activity, Authentication ו-Network Activity, עם שדות מוגדרים. האפשרות הנפוצה השנייה היא Elastic Common Schema. שמור את האירוע המקורי, או מצביע אליו, ליד המנורמל, כי חוקרים ו-parsers עתידיים יצטרכו אותו.</p>
<p>אירוע מנורמל עדיין לא אומר הרבה. "המשתמש svc_backup התחבר מהכתובת 203.0.113.7" נהיה מעניין כשיודעים מי זה. <strong>העשרה</strong> מוסיפה את מה שהזיהוי יצטרך: הנכס (בעלים, קריטיות, מערכת הפעלה), המשתמש (מחלקה, האם הוא privileged), נתוני GeoIP ו-ASN, והתאמות ל-threat intel (כתובות IP, דומיינים ו-hashes שידועים כזדוניים). טען אותם כ-broadcast state או כ-cache מקומי שמתרענן כל כמה דקות. אף פעם אל תקרא ל-API חיצוני על כל אירוע בקצב של 2M אירועים בשנייה.</p>
<p>ולבסוף, <strong>הורדת כפילויות</strong>. ה-agents עושים retry וה-collectors עושים retry, ולכן כפילויות הן מצב רגיל. תן לכל אירוע <code>event_uid</code> יציב (מזהה ה-agent עם מספר רץ, או hash של האירוע הגולמי). dedupe לפי המפתח הזה עם TTL קצר, של כמה דקות, תופס כמעט את כולן. כתיבה אידמפוטנטית בהמשך, עם <code>event_uid</code> בתור document id, תופסת את השאר.</p>
<p>עכשיו לכל אירוע יש צורה אחת, קצת הקשר ועותק אחד. אפשר להתחיל לחפש תוקפים.</p>`
      }
    },
    {
      h: { en: "Detections as code: Sigma, stateful Flink jobs, replay tests", he: "זיהויים כקוד: Sigma, jobs עם state ב-Flink, ובדיקות replay" },
      body: {
        en: `<p>Treat rules like software. They live in Git, get reviewed in PRs, are tested in CI, and are deployed. The simple ones look at a single event, and for those there's <strong>Sigma</strong>, a YAML format that belongs to no vendor. A converter turns it into the query language of your backend. Try to say in one sentence what this rule finds:</p>
<pre>title: Suspicious whoami execution by a service account
status: experimental
logsource:
  category: process_creation
  product: windows
detection:
  selection:
    Image|endswith: '\\whoami.exe'
    User|startswith: 'svc_'
  condition: selection
level: medium</pre>
<p>It finds a Windows service account that runs <code>whoami</code>. A service account has no reason to ask who it is, but an attacker who just took it over does. One event is enough to see that.</p>
<p>The attack from our story needs more than one event: "10 failed logins, then a success for the same user within 5 minutes, from a new country". Such <strong>stateful detections</strong> run in a stream processor like <strong>Apache Flink</strong>, keyed by <code>(tenant_id, user)</code>. They use windows by event time, with watermarks, so that events that arrive late still count.</p>
<p>All that memory of recent logins has to survive a crash. Flink saves a <strong>checkpoint</strong> of its state to object storage every 30-60 s, together with the matching Kafka offsets. After a crash the job continues from the last one, and no window is lost. Set a TTL on the state, or the per-user state grows forever.</p>
<p><strong>ML</strong> gives scores to anomalies, such as a process that's rare on this host, or impossible travel. It usually feeds the rules as one more signal and doesn't page anyone by itself.</p>
<p>How do you know that a new rule is good? Every rule ships with sample events that should match and samples that shouldn't. Then run it in <strong>shadow mode</strong>, where it writes results but alerts nobody, over the last 7-30 days from the cold archive. Look at the alert volume per tenant. A rule that would have fired 40,000 times last week is not ready.</p>
<blockquote>💡 Real world: alert fatigue kills detection programs. Track the precision of each rule (true positives ÷ alerts), disable or demote rules that stay below a threshold, and group related alerts into one incident per entity.</blockquote>
<p>Shadow mode needs a month of history. How much does it cost to keep one?</p>`,
        he: `<p>התייחס לחוקים כמו לתוכנה. הם חיים ב-Git, עוברים review ב-PRs, נבדקים ב-CI ועולים ב-deploy. הפשוטים מסתכלים על אירוע בודד, ובשבילם יש את <strong>Sigma</strong>, פורמט YAML שלא שייך לאף vendor. converter מתרגם אותו לשפת השאילתות של ה-backend שלך. נסה להגיד במשפט אחד מה החוק הזה מוצא:</p>
<pre>title: Suspicious whoami execution by a service account
status: experimental
logsource:
  category: process_creation
  product: windows
detection:
  selection:
    Image|endswith: '\\whoami.exe'
    User|startswith: 'svc_'
  condition: selection
level: medium</pre>
<p>הוא מוצא service account ב-Windows שמריץ <code>whoami</code>. ל-service account אין סיבה לשאול מי הוא, אבל לתוקף שהרגע השתלט עליו יש. אירוע אחד מספיק כדי לראות את זה.</p>
<p>למתקפה מהסיפור שלנו צריך יותר מאירוע אחד: "10 התחברויות שנכשלו, ואחריהן הצלחה לאותו משתמש תוך 5 דקות, ממדינה חדשה". <strong>זיהויים עם state</strong> כאלה רצים במעבד streams כמו <strong>Apache Flink</strong>, לפי המפתח <code>(tenant_id, user)</code>. הם משתמשים בחלונות לפי event time, עם watermarks, כדי שגם אירועים שמאחרים ייספרו.</p>
<p>כל הזיכרון הזה של התחברויות אחרונות צריך לשרוד קריסה. Flink שומר <strong>checkpoint</strong> של ה-state שלו ב-object storage כל 30-60 שניות, ביחד עם ה-offsets המתאימים של Kafka. אחרי קריסה ה-job ממשיך מהאחרון, ושום חלון לא הולך לאיבוד. הגדר TTL ל-state, אחרת ה-state של כל משתמש גדל לנצח.</p>
<p><strong>ML</strong> נותן ציון לחריגות, למשל process שנדיר במחשב הזה, או impossible travel. בדרך כלל הוא מזין את החוקים כעוד סיגנל, ולא מעיר אף אחד לבד.</p>
<p>איך יודעים שחוק חדש הוא טוב? כל חוק יוצא עם אירועי דוגמה שצריכים להתאים, ועם כאלה שלא. אחר כך מריצים אותו ב-<strong>shadow mode</strong>, שבו הוא כותב תוצאות ולא מתריע לאף אחד, על 7-30 הימים האחרונים מהארכיון הקר. בודקים את כמות ההתראות לכל tenant. חוק שהיה קופץ 40,000 פעם בשבוע שעבר עוד לא מוכן.</p>
<blockquote>💡 מהשטח: alert fatigue הורג תוכניות זיהוי. מדוד את ה-precision של כל חוק (true positives ÷ התראות), כבה או הורד בדרגה חוקים שנשארים מתחת לסף, ואחד התראות קשורות ל-incident אחד לכל ישות.</blockquote>
<p>בשביל shadow mode צריך חודש של היסטוריה. כמה עולה לשמור אותו?</p>`
      }
    },
    {
      h: { en: "Hot vs cold storage, retention and the cost math", he: "אחסון חם מול קר, retention וחשבון העלויות" },
      body: {
        en: `<p>Do the calculation before you choose a database. At the peak we get 2M events/s of about 1 KB each, which is <strong>2 GB/s</strong>. A day has 86,400 seconds, so that's about <strong>170 TB/day raw at peak rate</strong>. Real traffic averages maybe 40% of the peak, so plan for ~70 TB/day. The table turns that number into petabytes, once for each kind of store:</p>
<table>
<tr><th>Tier</th><th>Store</th><th>Retention</th><th>Rough size</th></tr>
<tr><td>Hot (investigate, search in seconds)</td><td>OpenSearch/Elasticsearch, or a columnar store like ClickHouse</td><td>30 days</td><td>Search index ≈ 1x raw per copy → 70 TB × 30 × 2 copies ≈ 4 PB. Columnar with ~8x compression ≈ 0.5 PB</td></tr>
<tr><td>Cold (hunt, compliance, replay tests)</td><td>Parquet (zstd) on S3/GCS/Blob, queried with Athena/Trino/Spark</td><td>1 year+</td><td>~10x compression → 7 TB/day × 365 ≈ 2.5 PB</td></tr>
</table>
<p>The hot row shows the choice that matters. For the same 30 days, a search index needs about 4 PB and a columnar store about 0.5 PB. That's why many platforms moved their hot search from inverted indexes to columnar engines. They keep full-text search only on selected fields, and let tenants pay for longer hot retention.</p>
<p>The cold tier is cheap in comparison. 2.5 PB in S3 Standard is about 2,500,000 GB × $0.023 ≈ <strong>$57k/month</strong> at the first-tier price, and about $53k with the volume tiers. An infrequent-access or archive class cuts it by 2-5x.</p>
<p>Partition the archive by <code>tenant_id/date/event_class</code>. A hunt on one tenant and one week then scans only that slice, and deleting a tenant's data (offboarding, GDPR) is the deletion of a prefix.</p>
<p>We keep putting the tenant in keys, headers and paths. That's no accident.</p>`,
        he: `<p>עשה את החשבון לפני שאתה בוחר database. בשיא מגיעים 2M אירועים בשנייה, כל אחד בערך 1 KB, כלומר <strong>2 GB בשנייה</strong>. ביממה יש 86,400 שניות, ולכן זה בערך <strong>170 TB ליום של נתונים גולמיים בקצב השיא</strong>. התעבורה האמיתית היא בממוצע אולי 40% מהשיא, אז תכנן לפי 70 TB ליום בערך. הטבלה הופכת את המספר הזה ל-petabytes, לכל סוג של store:</p>
<table>
<tr><th>שכבה</th><th>Store</th><th>Retention</th><th>גודל משוער</th></tr>
<tr><td>חם (חקירה, חיפוש בשניות)</td><td>OpenSearch/Elasticsearch, או store בפורמט עמודות כמו ClickHouse</td><td>30 יום</td><td>אינדקס חיפוש תופס בערך פי 1 מהגולמי לכל עותק, עם 2 עותקים: <code>70 TB × 30 × 2 ≈ 4 PB</code>. בפורמט עמודות עם דחיסה של ~פי 8: בערך 0.5 PB</td></tr>
<tr><td>קר: ל-hunting, ל-compliance ולבדיקות replay</td><td>Parquet (zstd) על S3/GCS/Blob, עם שאילתות ב-Athena/Trino/Spark</td><td>שנה ומעלה</td><td>דחיסה של ~פי 10, כלומר 7 TB ליום: <code>7 TB × 365 ≈ 2.5 PB</code></td></tr>
</table>
<p>השורה החמה מראה את הבחירה שחשובה. לאותם 30 יום, אינדקס חיפוש צריך בערך 4 PB ו-store בפורמט עמודות צריך בערך 0.5 PB. לכן הרבה פלטפורמות העבירו את החיפוש החם מ-inverted indexes למנועים בפורמט עמודות. הן משאירות full-text רק על שדות נבחרים, ונותנות ל-tenants לשלם על retention חם ארוך יותר.</p>
<p>השכבה הקרה זולה לעומת זה. 2.5 PB ב-S3 Standard עולים בערך <strong>$57k לחודש</strong> לפי המחיר של המדרגה הראשונה (<code>2,500,000 GB × $0.023</code>), ובערך $53k עם מדרגות הנפח. מחלקה של infrequent access או archive מורידה את זה פי 2-5.</p>
<p>חלק את הארכיון לפי <code>tenant_id/date/event_class</code>. כך hunt על tenant אחד ועל שבוע אחד סורק רק את הפרוסה הזאת, ומחיקת הנתונים של tenant (בגלל offboarding או GDPR) היא מחיקה של prefix.</p>
<p>אנחנו שמים את ה-tenant שוב ושוב במפתחות, ב-headers ובנתיבים. זה לא במקרה.</p>`
      }
    },
    {
      h: { en: "Multi-tenancy, on-prem and securing the platform itself", he: "Multi-tenancy, on-prem ואבטחת הפלטפורמה עצמה" },
      body: {
        en: `<p>A bug that shows one customer the security events of another would end the business. So <strong>tenant isolation</strong> is built in layers. The tenant comes from the certificate at the edge, and <code>tenant_id</code> is in every Kafka header and every row. Big tenants get their own topic and index. Small ones share indices, with routing and document-level security, or the number of shards explodes.</p>
<p>In the cold archive there's a <strong>KMS key per tenant</strong>, so offboarding can be done by destroying a key (crypto-shredding). And one test has to keep running: tenant A tries to read the data of tenant B, and must fail. <a href="#/lesson/pr-tenant-isolation-deep">Tenant isolation in depth</a> shows how to build it.</p>
<p>Some customers (government, defense, critical infrastructure) can't send telemetry out at all. For <strong>hybrid and air-gapped</strong> sites, ship the same platform as a bundle: Helm charts with mirrored and signed images, a small Kafka (3 brokers), one search cluster, and offline updates for rules and threat intel as signed archives. Keep one code base. The on-prem edition is a deployment profile and not a fork. There's more in <a href="#/lesson/cloud-airgapped">air-gapped environments</a>.</p>
<p>Last, <strong>the platform itself is a target</strong>. It holds the most sensitive telemetry of every customer, and often a response channel <em>back</em> to their endpoints. Whoever controls it can blind the defenders or run commands on their machines. So protect it more than anything it watches:</p>
<ul>
<li><strong>Supply chain</strong>: pinned dependencies, SBOMs, images signed with cosign and verified at admission, and signed agent updates with a staged rollout and a kill switch.</li>
<li><strong>Least privilege</strong>: response actions such as isolating a host go through a separate, audited service with approval policies per tenant. Engineers have no standing access to tenant data, only just-in-time access that is logged.</li>
<li><strong>Detect on yourself</strong>: the audit logs of the platform are one more tenant of the platform.</li>
</ul>
<p>Back to the customer who called. In this design their logins and processes share one schema, a stateful rule connects the failed logins to the success, and that rule ran over a month of history before anyone relied on it. The hot store answers about last Tuesday in seconds.</p>
<p>Remember the order: collect, Kafka, normalize, detect, alert, with the identity from the certificate and a replay for every mistake. To go deeper, read about <a href="#/lesson/data-stream-processing">stream processing</a> and about <a href="#/lesson/staff-kafka-deep">Kafka</a>.</p>`,
        he: `<p>באג שמראה ללקוח אחד את אירועי האבטחה של לקוח אחר יכול לגמור את העסק. לכן <strong>בידוד tenants</strong> נבנה בשכבות. ה-tenant מגיע מהתעודה ב-edge, ו-<code>tenant_id</code> נמצא בכל header ב-Kafka ובכל שורה. tenants גדולים מקבלים topic ואינדקס משלהם. הקטנים חולקים אינדקסים, עם routing ועם document-level security, אחרת מספר ה-shards מתפוצץ.</p>
<p>בארכיון הקר יש <strong>מפתח KMS לכל tenant</strong>, ולכן אפשר לעשות offboarding על ידי השמדת מפתח (crypto-shredding). ובדיקה אחת חייבת לרוץ כל הזמן: tenant A מנסה לקרוא נתונים של tenant B, וחייב להיכשל. השיעור על <a href="#/lesson/pr-tenant-isolation-deep">בידוד tenants לעומק</a> מראה איך בונים אותה.</p>
<p>יש לקוחות (ממשלה, ביטחון, תשתיות קריטיות) שבכלל לא יכולים להוציא טלמטריה החוצה. לאתרים <strong>היברידיים ו-air-gapped</strong> שולחים את אותה פלטפורמה כחבילה: Helm charts עם images משוכפלים וחתומים, Kafka קטן (3 brokers), cluster חיפוש אחד, ועדכונים אופליין לחוקים ול-threat intel כארכיונים חתומים. שמור code base אחד. הגרסה ל-on-prem היא פרופיל פריסה ולא fork. יש עוד בשיעור על <a href="#/lesson/cloud-airgapped">סביבות air-gapped</a>.</p>
<p>ולבסוף, <strong>הפלטפורמה עצמה היא מטרה</strong>. היא מחזיקה את הטלמטריה הכי רגישה של כל לקוח, ולעתים קרובות גם ערוץ תגובה <em>חזרה</em> ל-endpoints שלו. מי ששולט בה יכול לעוור את המגינים או להריץ פקודות על המחשבים שלהם. לכן הגן עליה יותר מכל מה שהיא שומרת עליו:</p>
<ul>
<li><strong>שרשרת אספקה</strong>: תלויות מוצמדות, SBOM, images שחתומים עם cosign ונבדקים ב-admission, ועדכוני agent חתומים עם rollout מדורג ו-kill switch.</li>
<li><strong>Least privilege</strong>: פעולות תגובה כמו בידוד מחשב עוברות דרך שירות נפרד עם audit ועם policies של אישור לכל tenant. למהנדסים אין גישה קבועה לנתוני לקוחות, רק גישת just-in-time שנרשמת בלוג.</li>
<li><strong>לזהות גם את עצמך</strong>: ה-audit logs של הפלטפורמה הם עוד tenant של הפלטפורמה.</li>
</ul>
<p>בחזרה ללקוח שהתקשר. בתכנון הזה להתחברויות ול-processes שלו יש סכמה אחת, חוק עם state מחבר בין ההתחברויות שנכשלו להצלחה, והחוק הזה רץ על חודש של היסטוריה לפני שמישהו סמך עליו. ה-store החם עונה על יום שלישי שעבר בשניות.</p>
<p>זכור את הסדר: איסוף, Kafka, נרמול, זיהוי, התראה, כשהזהות מגיעה מהתעודה ויש replay לכל טעות. כדי להעמיק, קרא על <a href="#/lesson/data-stream-processing">עיבוד streams</a> ועל <a href="#/lesson/staff-kafka-deep">Kafka</a>.</p>`
      }
    }
  ],
  diagram: `  endpoint agents   cloud audit logs   IdP / firewall / DNS / SaaS
        | mTLS (disk buffer, retry)    | pull connectors
        v                              v
  +--------------------- collectors (stateless, LB) ------------------+
  | tenant from client cert | per-tenant quota | 429 + Retry-After    |
  +-------------------------------+-----------------------------------+
                                  | acks=all, zstd, key=tenant:source
                                  v
        Kafka  raw.events (RF=3, 72h)   [+ raw.tenant-big-1 ...]
                                  |
                 normalize -> OCSF, enrich (asset, user, geo, TI), dedupe
                                  |
                      Kafka  ocsf.events ------------------+
                       |                  |                |
               Sigma/stateless     Flink stateful       archiver
               rules               (windows, checkpoints)    |
                       \\                /                    v
                        alerts -> incidents -> SOAR     Parquet on S3
                                  |                     (tenant/date/class,
                        hot search store (30d)           KMS key per tenant, 1y)`,
  handsOn: [
    { cmd: "kafka-topics.sh --bootstrap-server localhost:9092 --create --topic raw.events --partitions 64 --replication-factor 3 --config min.insync.replicas=2 --config retention.ms=259200000",
      what: { en: "Create the raw topic: RF=3 with min ISR 2 survives one broker loss without losing acked writes, and 72 h retention is your replay window.", he: "יוצרים את ה-topic הגולמי: RF=3 עם min ISR 2 שורד נפילה של broker בלי לאבד כתיבות שאושרו, ו-retention של 72 שעות הוא חלון ה-replay שלך." } },
    { cmd: "kafka-consumer-groups.sh --bootstrap-server localhost:9092 --group normalizer --topic raw.events --reset-offsets --to-datetime 2026-12-01T09:00:00.000 --execute",
      what: { en: "Replay after a normalizer bug: stop the consumers, rewind the group to just before the bad deploy, start the fixed version. Writes downstream must be idempotent (doc id = event_uid).", he: "Replay אחרי באג ב-normalizer: עוצרים את ה-consumers, מחזירים את ה-group לרגע שלפני ה-deploy הבעייתי, ומעלים את הגרסה המתוקנת. הכתיבה בהמשך חייבת להיות אידמפוטנטית (doc id = event_uid)." } },
    { cmd: "sigma convert -t splunk -p sysmon rules/windows/process_creation/",
      what: { en: "Convert Sigma rules to a backend query with sigma-cli (install the backend plugin first). In CI, run the same conversion plus the rule's sample events.", he: "ממירים חוקי Sigma לשאילתה של backend עם sigma-cli (קודם מתקינים את ה-plugin של ה-backend). ב-CI מריצים את אותה המרה ועוד את אירועי הדוגמה של החוק." } },
    { cmd: "flink stop --savepointPath s3://detections/savepoints <jobId>",
      what: { en: "Upgrade a stateful detection job safely: stop with a savepoint, deploy the new version, start it from the savepoint so windows and counters survive.", he: "משדרגים job של זיהוי עם state בבטחה: עוצרים עם savepoint, מעלים את הגרסה החדשה, ומפעילים אותה מה-savepoint כדי שהחלונות והמונים ישרדו." } }
  ],
  mnemonic: {
    en: "C-K-N-D-A: Collect (identity from the cert), Kafka (buffer + replay), Normalize (one schema), Detect (as code, tested by replay), Alert (deduped, actionable). Hot is for minutes, cold is for months.",
    he: "C-K-N-D-A: Collect (זהות מהתעודה), Kafka (buffer ו-replay), Normalize (סכמה אחת), Detect (כקוד, נבדק ב-replay), Alert (בלי כפילויות, שאפשר לפעול לפיו). חם זה לדקות, קר זה לחודשים."
  },
  pitfalls: [
    { en: "Trusting tenant_id from the payload. The tenant must come from the authenticated identity (client cert or token), or one stolen agent key writes into every tenant.", he: "לסמוך על tenant_id מה-payload. ה-tenant חייב להגיע מהזהות המאומתת (client cert או token), אחרת מפתח agent אחד שנגנב כותב לכל ה-tenants." },
    { en: "Partitioning Kafka by tenant only. The biggest tenant becomes one hot partition and one slow consumer; key by tenant plus source or host.", he: "לחלק את Kafka לפי tenant בלבד. ה-tenant הגדול ביותר הופך ל-partition חם אחד ול-consumer איטי אחד; המפתח צריך להיות tenant ועוד מקור או host." },
    { en: "Enabling a new rule straight to production. Without a shadow run on historical data you find out its false-positive rate from angry customers.", he: "להפעיל חוק חדש ישר ב-production. בלי הרצת shadow על נתונים היסטוריים, את שיעור ה-false positives שלו תגלה מלקוחות כועסים." },
    { en: "Keeping everything hot. A year of searchable index is petabytes; keep 30 days hot and the rest as Parquet that you can query or rehydrate.", he: "להחזיק הכל חם. שנה של אינדקס חיפוש זה petabytes; מחזיקים 30 יום חם ואת השאר כ-Parquet שאפשר לשאול עליו או להחזיר לשכבה החמה." }
  ],
  interview: [
    { q: { en: "A parser bug corrupted the src_ip field for 6 hours. How do you recover?", he: "באג ב-parser השחית את השדה src_ip במשך 6 שעות. איך מתאוששים?" },
      a: { en: "Fix and deploy the parser, then replay: if the window is inside Kafka retention, reset the normalizer's consumer group (or run a second consumer group into a new index version); otherwise reprocess from the raw archive in object storage. Writes are idempotent by event_uid, the corrected index replaces the old one by alias swap, and detections run in backfill mode with alert dedupe so customers are not paged twice.", he: "מתקנים ומעלים את ה-parser, ואז replay: אם החלון בתוך ה-retention של Kafka, מחזירים אחורה את ה-consumer group של ה-normalizer (או מריצים consumer group שני לגרסה חדשה של האינדקס); אחרת מעבדים מחדש מהארכיון הגולמי ב-object storage. הכתיבה אידמפוטנטית לפי event_uid, האינדקס המתוקן מחליף את הישן ע\"י החלפת alias, והזיהויים רצים במצב backfill עם dedupe של התראות כדי שלקוחות לא יקבלו התראה פעמיים." } },
    { q: { en: "Why not exactly-once everywhere?", he: "למה לא exactly-once בכל מקום?" },
      a: { en: "Exactly-once inside Kafka and Flink (transactions plus checkpoints) costs latency and throughput, and it stops at the first external system like a search store. At-least-once with a stable event id and idempotent writes gives the same visible result at a lower cost, so most platforms use it and keep transactions only where a duplicate would matter, for example alert creation.", he: "Exactly-once בתוך Kafka ו-Flink (טרנזקציות ועוד checkpoints) עולה ב-latency ובתפוקה, והוא נעצר במערכת החיצונית הראשונה, כמו store של חיפוש. At-least-once עם event id יציב וכתיבה אידמפוטנטית נותן אותה תוצאה נראית בעלות נמוכה יותר, אז רוב הפלטפורמות עובדות כך ושומרות טרנזקציות רק איפה שכפילות באמת מזיקה, למשל ביצירת התראות." } },
    { q: { en: "One tenant suddenly sends 10x its normal volume. What protects everyone else?", he: "tenant אחד פתאום שולח פי 10 מהנפח הרגיל שלו. מה מגן על כל השאר?" },
      a: { en: "Per-tenant quotas at the collector (429 and the agent buffers locally), a dedicated topic or partitions for big tenants so their lag is their own, consumer autoscaling on lag per tenant, and a priority order in the agent so security-critical events survive if something must be dropped. Alert on per-tenant lag, not just total lag.", he: "Quota לכל tenant ב-collector (429, וה-agent שומר ב-buffer מקומי), topic או partitions ייעודיים ל-tenants גדולים כדי שה-lag שלהם יהיה רק שלהם, autoscaling של ה-consumers לפי lag לכל tenant, וסדר עדיפויות ב-agent כדי שאירועים קריטיים לאבטחה ישרדו אם חייבים לזרוק משהו. מתריעים על lag לכל tenant, לא רק על ה-lag הכולל." } }
  ],
  quiz: [
    { q: { en: "Where should the collector take the tenant id from?", he: "מאיפה ה-collector צריך לקחת את ה-tenant id?" },
      options: [
        { en: "A tenant_id field in the JSON payload", he: "שדה tenant_id ב-payload של ה-JSON" },
        { en: "The verified client certificate (mTLS) of the agent", he: "ה-client certificate המאומת (mTLS) של ה-agent" },
        { en: "The source IP address of the request", he: "כתובת ה-IP של מקור הבקשה" },
        { en: "A query string parameter", he: "פרמטר ב-query string" }
      ], answer: 1,
      explain: { en: "Only the authenticated identity cannot be forged by a compromised or buggy agent. Payload fields can be checked against it, never trusted instead of it.", he: "רק את הזהות המאומתת agent פרוץ או באגי לא יכול לזייף. את שדות ה-payload אפשר להשוות אליה, אף פעם לא לסמוך עליהם במקומה." } },
    { q: { en: "2M events/s at 1 KB each is roughly how much raw data per day?", he: "2M אירועים בשנייה של 1 KB כל אחד הם בערך כמה נתונים גולמיים ביום?" },
      options: [
        { en: "~17 TB", he: "~17 TB" },
        { en: "~170 TB", he: "~170 TB" },
        { en: "~1.7 PB", he: "~1.7 PB" },
        { en: "~1.7 TB", he: "~1.7 TB" }
      ], answer: 1,
      explain: { en: "2 GB/s × 86,400 s ≈ 172,800 GB ≈ 170 TB/day at a sustained peak rate.", he: "בקצב שיא רציף: 2 GB/s כפול 86,400 שניות ביום הם 172,800 GB, כלומר בערך 170 TB ליום." } },
    { q: { en: "What lets a stateful Flink detection resume after a crash without losing open windows?", he: "מה מאפשר לזיהוי עם state ב-Flink להמשיך אחרי קריסה בלי לאבד חלונות פתוחים?" },
      options: [
        { en: "Kafka consumer auto-commit", he: "auto-commit של ה-consumer ב-Kafka" },
        { en: "Checkpoints of operator state plus the Kafka offsets, stored durably", he: "Checkpoints של ה-state של האופרטורים ועוד ה-offsets של Kafka, שנשמרים באחסון עמיד" },
        { en: "Running two copies of the job", he: "להריץ שני עותקים של ה-job" },
        { en: "A bigger heap", he: "heap גדול יותר" }
      ], answer: 1,
      explain: { en: "A checkpoint is a consistent snapshot of state and source positions; restoring both together is what gives exactly-once state semantics.", he: "Checkpoint הוא snapshot עקבי של ה-state ושל מיקומי המקורות; השחזור של שניהם יחד הוא מה שנותן סמנטיקת exactly-once ל-state." } },
    { q: { en: "Best way to test a new detection rule before enabling it?", he: "מה הדרך הכי טובה לבדוק חוק זיהוי חדש לפני שמפעילים אותו?" },
      options: [
        { en: "Enable it for one day and watch the tickets", he: "להפעיל אותו ליום אחד ולראות כמה tickets נפתחים" },
        { en: "Code review only", he: "רק code review" },
        { en: "Unit samples in CI, then a shadow run over historical data and a look at alert volume per tenant", he: "דוגמאות ב-CI, ואז הרצת shadow על נתונים היסטוריים ובדיקת כמות ההתראות לכל tenant" },
        { en: "Ask the customer to test it", he: "לבקש מהלקוח לבדוק אותו" }
      ], answer: 2,
      explain: { en: "Replaying history shows the false-positive volume before anyone is paged; sample events catch logic bugs on every change.", he: "Replay על ההיסטוריה מראה את כמות ה-false positives לפני שמישהו מקבל התראה; אירועי הדוגמה תופסים באגים בלוגיקה בכל שינוי." } }
  ],
  related: ["staff-kafka-deep", "data-stream-processing", "staff-exactly-once", "obs-logging-pipeline", "pr-tenant-isolation-deep", "cloud-airgapped", "staff-supply-chain", "data-lakehouse-formats", "pr-security-ops"]
});

/* ------------------------------------------------------------------ */
/* Design case: dedicated customer environment fleet                    */
/* ------------------------------------------------------------------ */
INFRA.designs.push({
  id: "sd-dedicated-env-fleet", icon: "🏘️", level: 3,
  title: { en: "GitOps platform for 50 → 200 dedicated customer environments on EKS, AKS and GKE", he: "פלטפורמת GitOps ל-50 עד 200 סביבות ייעודיות ללקוחות על EKS, AKS ו-GKE" },
  prompt: {
    en: "We sell a product where every enterprise customer gets a dedicated (single-tenant) environment: its own Kubernetes cluster, database and network, in the cloud the customer chooses: AWS, Azure or GCP. We have 50 today, built with copy-pasted scripts, and sales expects 200 within two years. Design the platform that creates, updates and operates this fleet.",
    he: "אנחנו מוכרים מוצר שבו כל לקוח enterprise מקבל סביבה ייעודית (single-tenant): cluster של Kubernetes משלו, database ורשת, בענן שהלקוח בוחר: AWS, Azure או GCP. היום יש 50, שנבנו עם scripts מועתקים, ו-sales מצפים ל-200 תוך שנתיים. תתכנן את הפלטפורמה שיוצרת, מעדכנת ומתפעלת את ה-fleet הזה."
  },
  clarify: [
    { en: "Why dedicated: contractual isolation, data residency, customer-managed keys, or performance? It decides what may be shared (CI, observability, control plane).", he: "למה ייעודי: בידוד חוזי, data residency, מפתחות בניהול הלקוח, או ביצועים? זה קובע מה מותר לשתף (CI, observability, control plane)." },
    { en: "Do environments live in our cloud accounts or in the customer's account/subscription? Can we reach their API servers from a central hub?", he: "הסביבות יושבות בחשבונות הענן שלנו או בחשבון/subscription של הלקוח? אפשר להגיע ל-API servers שלהם מ-hub מרכזי?" },
    { en: "Must all customers run the same version, or do some contracts allow pinning and maintenance windows?", he: "כל הלקוחות חייבים לרוץ על אותה גרסה, או שיש חוזים שמאפשרים להצמיד גרסה ולקבוע חלונות תחזוקה?" },
    { en: "Sizes: are environments t-shirt sized (S/M/L) or fully custom?", he: "גדלים: הסביבות בגדלים קבועים (S/M/L) או מותאמות לגמרי?" },
    { en: "What is the target time from signed contract to a working environment?", he: "מה זמן היעד מחוזה חתום לסביבה עובדת?" }
  ],
  functional: [
    { en: "Onboarding from one PR to a customers.yaml registry: infra, cluster add-ons, the product and DNS come up without manual steps.", he: "Onboarding מ-PR אחד ל-registry בשם customers.yaml: התשתית, ה-add-ons של ה-cluster, המוצר וה-DNS עולים בלי צעדים ידניים." },
    { en: "Progressive release of product versions across the fleet in rings, with automatic halt on failed health gates.", he: "שחרור הדרגתי של גרסאות המוצר על ה-fleet ב-rings, עם עצירה אוטומטית כש-health gate נכשל." },
    { en: "Same interface for all three clouds: a customer's cloud is a field, not a different process.", he: "אותו ממשק לשלושת העננים: הענן של הלקוח הוא שדה, לא תהליך אחר." },
    { en: "Central observability and alerting across all environments, with a customer label on everything.", he: "Observability והתראות מרכזיים על כל הסביבות, עם label של לקוח על הכל." },
    { en: "Fleet-wide Kubernetes version upgrades and offboarding (destroy everything, keep audit evidence).", he: "שדרוגי גרסת Kubernetes על כל ה-fleet, ו-offboarding (מוחקים הכל, שומרים ראיות ל-audit)." }
  ],
  nonFunctional: [
    { en: "Scale: 200 environments, 3 clouds, ~10 regions; a release reaches the whole fleet within one week.", he: "סקייל: 200 סביבות, 3 עננים, ~10 regions; גרסה מגיעה לכל ה-fleet תוך שבוע." },
    { en: "Blast radius: a bad change may hit at most ring0 (internal + ~5 friendly customers) before a gate stops it.", he: "Blast radius: שינוי גרוע יכול לפגוע לכל היותר ב-ring0 (פנימי ועוד ~5 לקוחות ידידותיים) לפני ש-gate עוצר אותו." },
    { en: "Isolation: no shared credentials between environments; a compromise of one environment does not reach another.", he: "בידוד: אין credentials משותפים בין סביבות; פריצה לסביבה אחת לא מגיעה לאחרת." },
    { en: "Operability: a platform team of ~6 runs 200 environments (≈ 33 per engineer), so nothing may be a snowflake.", he: "תפעול: צוות פלטפורמה של ~6 מריץ 200 סביבות (≈ 33 למהנדס), אז שום דבר לא יכול להיות פתית שלג." }
  ],
  estimates: {
    en: `<p><strong>Per-environment floor:</strong> control plane ~$73/month (EKS; AKS Standard tier and GKE Standard similar), 3 small system nodes (~$140 each), 2-6 app nodes, a managed Postgres (~$300-1,000), load balancer and NAT (~$70 + data), backups and logs. A small environment costs ~$1.5-3k/month before the customer's real load.</p>
<p><strong>At 200:</strong> 200 × ~$2.5k ≈ <strong>$500k/month</strong> of mostly fixed cost. Pricing must cover it, so the platform should offer t-shirt sizes and Karpenter/cluster-autoscaler with consolidation to avoid idle nodes.</p>
<p><strong>Change volume:</strong> 200 environments × ~25 platform add-ons + the product ≈ 5,000+ Argo CD Applications. One Argo CD controller handles low thousands; plan for controller sharding or several Argo CD instances.</p>
<p><strong>Upgrade math:</strong> Kubernetes ships ~3 minors a year and each is supported ~14 months on the managed services; 200 clusters × 3 upgrades = 600 cluster upgrades a year ≈ 12 per week. That only works if an upgrade is a pipeline, not a project.</p>`,
    he: `<p><strong>רצפה לכל סביבה:</strong> control plane בערך $73 לחודש (EKS; ה-tier הסטנדרטי של AKS ו-GKE Standard דומים), 3 nodes קטנים למערכת (~$140 כל אחד), 2-6 nodes לאפליקציה, Postgres מנוהל (~$300-1,000), load balancer ו-NAT (~$70 ועוד data), גיבויים ולוגים. סביבה קטנה עולה ~$1.5-3k לחודש עוד לפני העומס האמיתי של הלקוח.</p>
<p><strong>ב-200:</strong> <code>200 × $2.5k ≈ $500k</code>, כלומר <strong>$500k לחודש</strong>, רובו עלות קבועה. התמחור חייב לכסות את זה, אז הפלטפורמה צריכה להציע גדלים קבועים ו-Karpenter/cluster-autoscaler עם consolidation כדי לא להחזיק nodes מתים.</p>
<p><strong>כמות שינויים:</strong> 200 סביבות, בכל אחת ~25 add-ons של הפלטפורמה ועוד המוצר, הן יותר מ-5,000 Applications של Argo CD. controller אחד של Argo CD מחזיק אלפים בודדים; מתכננים sharding של ה-controller או כמה instances של Argo CD.</p>
<p><strong>חשבון שדרוגים:</strong> Kubernetes משחרר ~3 גרסאות minor בשנה, וכל אחת נתמכת ~14 חודשים בשירותים המנוהלים; 200 clusters עם 3 שדרוגים בשנה כל אחד הם 600 שדרוגי cluster בשנה, בערך 12 בשבוע. זה עובד רק אם שדרוג הוא pipeline, לא פרויקט.</p>`
  },
  api: `# The API is Git. customers.yaml in the fleet repo (one entry = one environment)
- name: customer-a
  cloud: aws            # aws | azure | gcp
  region: eu-west-1
  size: m               # s | m | l  -> node pools, DB tier, quotas
  ring: ring1           # ring0 | ring1 | ring2
  k8s_version: "1.34"
  maintenance_window: "sun 02:00-06:00 UTC"
  features: [sso, customer_managed_key]

# Pipeline on merge:
PR(customers.yaml) -> CI: schema check, policy (OPA), terraform plan per changed env
  -> approve -> terraform apply (module per cloud, same inputs/outputs)
  -> register cluster in Argo CD with labels {customer, cloud, ring, size}
  -> ApplicationSets install add-ons + product -> DNS + smoke test -> status to portal`,
  dataModel: `customers.yaml (Git, source of truth): name, cloud, region, size, ring, k8s_version, features
terraform state: one state per environment (s3://tf-state/env/customer-a, azurerm/gcs equivalents)
Argo CD cluster secret: name, server, labels{customer, cloud, ring, size}, annotations{release}
releases(version, created_at, ring0_at, ring1_at, ring2_at, status, halted_reason)
env_status(customer, k8s_version, product_version, last_sync, health, slo_30d)`,
  diagram: `   PR -> fleet repo: customers.yaml, modules/{eks,aks,gke}-env, appsets/, values/<customer>.yaml
                 |                                     |
        CI + terraform apply                   Argo CD hub (sharded controllers)
     (one state per environment)               cluster generator, label ring=ring0/1/2
                 |                                     |
   +-------------+--------------+----------------------+----------------+
   |                            |                                       |
 [customer-a EKS]          [customer-b AKS]                    [customer-z GKE]
  ring0                     ring1                                ring2
  ESO + IRSA/Pod Identity   ESO + Workload Identity              ESO + Workload Identity
  OTel/Prom agent ---+      OTel/Prom agent ---+                 OTel/Prom agent ---+
                     |                         |                                    |
                     +---- central metrics/logs (label customer=...) <-------------+
                                     |
                        alerts routed by customer + ring, fleet dashboards`,
  deepDives: [
    {
      h: { en: "Same interface, three clouds: Terraform modules and registration", he: "ממשק אחד, שלושה עננים: מודולי Terraform ורישום" },
      body: {
        en: `<p>Write three modules (<code>eks-env</code>, <code>aks-env</code>, <code>gke-env</code>) with <strong>identical inputs and outputs</strong>. The inside differs (VPC vs VNet, IRSA vs Azure Workload Identity vs GKE Workload Identity, RDS vs Azure Database vs Cloud SQL); the contract does not.</p>
<pre>module "env" {
  source        = "./modules/\${var.cloud}-env"   # chosen by a thin wrapper per cloud
  name          = "customer-a"
  region        = "eu-west-1"
  size          = "m"
  k8s_version   = "1.34"
}
# outputs every module must provide:
#   cluster_endpoint, cluster_ca, oidc_issuer, db_endpoint, dns_zone_id, kms_key_id</pre>
<p>Terraform cannot pick a module source from a variable, so in practice a small generator (or Terragrunt/Atlantis config) renders one root per environment from <code>customers.yaml</code>. One state per environment keeps plans fast and the blast radius of a bad apply at one customer.</p>
<p>The last apply step registers the cluster in Argo CD (a cluster Secret) with labels <code>customer</code>, <code>cloud</code>, <code>ring</code>, <code>size</code>. From that moment, ApplicationSets do the rest.</p>`,
        he: `<p>כותבים שלושה מודולים (<code>eks-env</code>, <code>aks-env</code>, <code>gke-env</code>) עם <strong>inputs ו-outputs זהים</strong>. מה שבפנים שונה (VPC מול VNet, IRSA מול Azure Workload Identity מול GKE Workload Identity, RDS מול Azure Database מול Cloud SQL); החוזה לא.</p>
<pre>module "env" {
  source        = "./modules/\${var.cloud}-env"   # chosen by a thin wrapper per cloud
  name          = "customer-a"
  region        = "eu-west-1"
  size          = "m"
  k8s_version   = "1.34"
}
# outputs every module must provide:
#   cluster_endpoint, cluster_ca, oidc_issuer, db_endpoint, dns_zone_id, kms_key_id</pre>
<p>Terraform לא יודע לבחור source של מודול ממשתנה, אז בפועל generator קטן (או קונפיגורציה של Terragrunt/Atlantis) מייצר root אחד לכל סביבה מתוך <code>customers.yaml</code>. state אחד לכל סביבה שומר על plans מהירים ועל blast radius של apply גרוע בגודל של לקוח אחד.</p>
<p>הצעד האחרון של ה-apply רושם את ה-cluster ב-Argo CD (cluster Secret) עם ה-labels <code>customer</code>, <code>cloud</code>, <code>ring</code> ו-<code>size</code>. מהרגע הזה ה-ApplicationSets עושים את השאר.</p>`
      }
    },
    {
      h: { en: "ApplicationSet with a cluster generator and rings", he: "ApplicationSet עם cluster generator ו-rings" },
      body: {
        en: `<p>One ApplicationSet per component targets every registered cluster. Each ring follows its own release pointer, kept as an annotation on the cluster secret (set by the release pipeline per ring):</p>
<pre>apiVersion: argoproj.io/v1alpha1
kind: ApplicationSet
metadata: { name: product, namespace: argocd }
spec:
  goTemplate: true
  generators:
  - clusters:
      selector:
        matchExpressions:
        - { key: ring, operator: In, values: [ring0, ring1, ring2] }
  template:
    metadata:
      name: 'product-{{.name}}'
    spec:
      project: customers
      source:
        repoURL: https://git.internal/platform/product-deploy.git
        targetRevision: '{{index .metadata.annotations "release"}}'
        path: chart
        helm:
          valueFiles: ['values/{{index .metadata.labels "size"}}.yaml',
                       'values/customers/{{.name}}.yaml']
      destination: { server: '{{.server}}', namespace: product }
      syncPolicy: { automated: { prune: true, selfHeal: true } }</pre>
<p><strong>Release flow:</strong> tag <code>v2.14.0</code> → set <code>release=v2.14.0</code> on ring0 clusters → gates for 24-48 h (pods healthy, error rate and latency SLOs per customer, synthetic login test) → ring1 (~30%) → bake → ring2 (the rest, including customers with strict change windows). A failed gate stops the pipeline and the rollback is setting the annotation back.</p>
<blockquote>⚠️ Production tip: keep add-on upgrades (CNI, ingress, cert-manager) and product releases on separate ring pipelines. When both move in the same week and something breaks, you lose hours deciding which one did it.</blockquote>`,
        he: `<p>ApplicationSet אחד לכל רכיב מכוון לכל cluster רשום. כל ring עוקב אחרי מצביע גרסה משלו, שנשמר כ-annotation על ה-cluster secret (ה-pipeline של השחרור מעדכן אותו לכל ring):</p>
<pre>apiVersion: argoproj.io/v1alpha1
kind: ApplicationSet
metadata: { name: product, namespace: argocd }
spec:
  goTemplate: true
  generators:
  - clusters:
      selector:
        matchExpressions:
        - { key: ring, operator: In, values: [ring0, ring1, ring2] }
  template:
    metadata:
      name: 'product-{{.name}}'
    spec:
      project: customers
      source:
        repoURL: https://git.internal/platform/product-deploy.git
        targetRevision: '{{index .metadata.annotations "release"}}'
        path: chart
        helm:
          valueFiles: ['values/{{index .metadata.labels "size"}}.yaml',
                       'values/customers/{{.name}}.yaml']
      destination: { server: '{{.server}}', namespace: product }
      syncPolicy: { automated: { prune: true, selfHeal: true } }</pre>
<p><strong>תהליך שחרור:</strong> tag בשם <code>v2.14.0</code>, ואז <code>release=v2.14.0</code> על ה-clusters של ring0, ואז gates למשך 24-48 שעות (pods בריאים, SLOs של error rate ו-latency לכל לקוח, בדיקת login סינתטית), ואז ring1 (~30%), זמן הבשלה, ובסוף ring2 (כל השאר, כולל לקוחות עם חלונות שינוי קשוחים). gate שנכשל עוצר את ה-pipeline, וה-rollback הוא להחזיר את ה-annotation לערך הקודם.</p>
<blockquote>⚠️ טיפ מ-production: תחזיק את שדרוגי ה-add-ons (CNI, ingress, cert-manager) ואת שחרורי המוצר ב-pipelines נפרדים של rings. כששניהם זזים באותו שבוע ומשהו נשבר, אתה מאבד שעות על השאלה מי מהם אשם.</blockquote>`
      }
    },
    {
      h: { en: "Hub vs spoke Argo CD, secrets and identity", he: "Argo CD במודל hub מול spoke, סודות וזהות" },
      body: {
        en: `<table>
<tr><th></th><th>Hub (one central Argo CD)</th><th>Spoke (Argo CD in each cluster)</th></tr>
<tr><td>Visibility</td><td>One UI and API for 200 clusters</td><td>200 UIs; needs an aggregation layer</td></tr>
<tr><td>Network</td><td>Hub must reach every API server (private endpoints, VPN/peering)</td><td>Only outbound to Git/registry: works in customer-owned accounts</td></tr>
<tr><td>Credentials</td><td>Hub holds admin creds for every cluster: crown jewel</td><td>No central admin creds</td></tr>
<tr><td>Blast radius</td><td>A bad hub change or outage affects all deploys</td><td>Per cluster</td></tr>
<tr><td>Scale</td><td>Shard the controller; ~5,000+ apps</td><td>Trivial per cluster, overhead ×200</td></tr>
</table>
<p>A common answer: <strong>hub per region or per ring</strong> for environments in our accounts, <strong>pull-based spoke</strong> (an agent that pulls desired state) for environments inside customer accounts or networks we cannot reach.</p>
<p><strong>Secrets:</strong> nothing secret in Git. External Secrets Operator in each cluster reads from the cloud's secret store (AWS Secrets Manager, Azure Key Vault, GCP Secret Manager) using <strong>workload identity</strong> (IRSA/Pod Identity, Azure Workload Identity, GKE Workload Identity), scoped to that environment's path only. No static cloud keys anywhere, and one environment's identity cannot read another's secrets.</p>`,
        he: `<table>
<tr><th></th><th>Hub (Argo CD מרכזי אחד)</th><th>Spoke (Argo CD בכל cluster)</th></tr>
<tr><td>נראות</td><td>UI ו-API אחד ל-200 clusters</td><td>200 ממשקים; צריך שכבת איחוד</td></tr>
<tr><td>רשת</td><td>ה-hub חייב להגיע לכל API server, דרך private endpoints או VPN/peering</td><td>רק תעבורה יוצאת ל-Git ול-registry: עובד גם בחשבונות של הלקוח</td></tr>
<tr><td>Credentials</td><td>ה-hub מחזיק הרשאות admin לכל cluster: נכס רגיש במיוחד</td><td>אין הרשאות admin מרכזיות</td></tr>
<tr><td>Blast radius</td><td>שינוי גרוע או נפילה של ה-hub פוגעים בכל ה-deploys</td><td>לכל cluster בנפרד</td></tr>
<tr><td>סקייל</td><td>sharding של ה-controller; יותר מ-5,000 apps</td><td>קל בכל cluster, אבל overhead כפול 200</td></tr>
</table>
<p>תשובה נפוצה: <strong>hub לכל region או לכל ring</strong> לסביבות שבחשבונות שלנו, ו-<strong>spoke מבוסס pull</strong> (agent שמושך את ה-desired state) לסביבות שבתוך חשבונות או רשתות של הלקוח שאין לנו גישה אליהן.</p>
<p><strong>סודות:</strong> שום דבר סודי ב-Git. External Secrets Operator בכל cluster קורא מה-secret store של הענן (AWS Secrets Manager, Azure Key Vault, GCP Secret Manager) עם <strong>workload identity</strong> (IRSA/Pod Identity, Azure Workload Identity, GKE Workload Identity), שמוגבל לנתיב של אותה סביבה בלבד. אין מפתחות ענן סטטיים בשום מקום, וזהות של סביבה אחת לא יכולה לקרוא סודות של סביבה אחרת.</p>`
      }
    },
    {
      h: { en: "Observability, fleet upgrades and failure modes", he: "Observability, שדרוגי fleet ו-failure modes" },
      body: {
        en: `<p><strong>Observability:</strong> a small agent per cluster (OpenTelemetry Collector or Prometheus agent mode) adds <code>customer</code>, <code>cloud</code>, <code>ring</code> labels and remote-writes to a central store (Mimir/Thanos/managed Prometheus); logs go the same way with sampling of debug levels. Alerts route by customer and ring; dashboards answer "which customers are on which version and how healthy are they". If a contract forbids data leaving, ship only aggregated health metrics and keep logs in the customer's environment.</p>
<p><strong>Kubernetes upgrades across the fleet:</strong> scan for deprecated APIs (<code>pluto</code>/<code>kubent</code>) against the rendered manifests weeks ahead; upgrade the control plane with Terraform per ring; replace nodes (new node pool or Karpenter drift) instead of upgrading in place; respect each customer's maintenance window; never let the fleet spread across more than 2 minor versions.</p>
<p><strong>Failure modes:</strong> Argo CD hub down (running apps unaffected, deploys pause: keep a break-glass path); a Terraform module change that recreates databases (plan review gate that blocks any destroy of stateful resources); a cloud-specific bug in one module (rings include every cloud early); quota limits per region (check before onboarding); drift from manual hotfixes (selfHeal on, and alert on out-of-sync time).</p>`,
        he: `<p><strong>Observability:</strong> agent קטן בכל cluster (OpenTelemetry Collector או Prometheus במצב agent) מוסיף labels של <code>customer</code>, <code>cloud</code> ו-<code>ring</code> ועושה remote-write ל-store מרכזי (Mimir/Thanos/Prometheus מנוהל); הלוגים עוברים באותה דרך, עם sampling לרמות debug. ההתראות מנותבות לפי לקוח ו-ring; ה-dashboards עונים על "איזה לקוח על איזו גרסה ועד כמה הוא בריא". אם חוזה אוסר על נתונים לצאת, שולחים רק מטריקות בריאות מאוחדות ומשאירים את הלוגים בסביבה של הלקוח.</p>
<p><strong>שדרוגי Kubernetes על ה-fleet:</strong> סורקים APIs שיצאו משימוש (<code>pluto</code>/<code>kubent</code>) על ה-manifests המרונדרים שבועות מראש; משדרגים את ה-control plane עם Terraform לפי ring; מחליפים nodes (node pool חדש או drift של Karpenter) במקום לשדרג במקום; מכבדים את חלון התחזוקה של כל לקוח; ולא נותנים ל-fleet להתפרס על יותר מ-2 גרסאות minor.</p>
<p><strong>Failure modes:</strong> ה-hub של Argo CD נופל (אפליקציות שרצות לא נפגעות, ה-deploys נעצרים: מחזיקים מסלול break-glass); שינוי במודול Terraform שיוצר מחדש databases (gate על ה-plan שחוסם כל destroy של משאב עם state); באג שתלוי בענן מסוים במודול אחד (כל ענן מיוצג כבר ב-rings המוקדמים); מגבלות quota ב-region (בודקים לפני onboarding); drift מתיקונים ידניים (selfHeal דלוק, והתראה על זמן ארוך מחוץ לסנכרון).</p>`
      }
    }
  ],
  tradeoffs: [
    { en: "Dedicated environments vs a shared multi-tenant product: dedicated sells to regulated customers and isolates blast radius, but costs a fixed floor per customer and multiplies upgrades. Price it in.", he: "סביבות ייעודיות מול מוצר multi-tenant משותף: ייעודי נמכר ללקוחות מפוקחים ומבודד blast radius, אבל עולה רצפה קבועה לכל לקוח ומכפיל את השדרוגים. צריך לתמחר את זה." },
    { en: "Hub vs spoke Argo CD: hub gives one view and simpler operations; spoke removes central admin credentials and works where the hub cannot reach.", he: "Argo CD במודל hub מול spoke: hub נותן תמונה אחת ותפעול פשוט יותר; spoke מוריד את ההרשאות המרכזיות ועובד גם איפה שה-hub לא מגיע." },
    { en: "Same version everywhere vs per-customer pinning: pinning keeps a few big customers happy but every pinned version is another branch to patch. Allow delay within a ring, not forever.", he: "אותה גרסה בכל מקום מול הצמדה לכל לקוח: הצמדה משמחת כמה לקוחות גדולים, אבל כל גרסה מוצמדת היא עוד ענף שצריך לתקן. מאפשרים עיכוב בתוך ring, לא לנצח." },
    { en: "One module per cloud vs a cross-cloud abstraction (Crossplane, Cluster API): per-cloud modules are explicit and debuggable; a single abstraction hides differences until they bite.", he: "מודול לכל ענן מול אבסטרקציה חוצת עננים (Crossplane, Cluster API): מודול לכל ענן מפורש וקל לדיבוג; אבסטרקציה אחת מסתירה את ההבדלים עד שהם נושכים." }
  ],
  followUps: [
    { q: { en: "A ring1 customer reports errors 2 hours after v2.14 reached them. What happens?", he: "לקוח ב-ring1 מדווח על שגיאות שעתיים אחרי ש-v2.14 הגיע אליו. מה קורה?" },
      a: { en: "The pipeline halts (no ring2), you set the release annotation for that customer back to v2.13 (Argo syncs within minutes; database migrations must be backward compatible for this to work), then compare with the other ring1 customers: if only one fails, look at its values file, size and cloud.", he: "ה-pipeline נעצר (אין ring2), מחזירים את ה-annotation של אותו לקוח ל-v2.13 (Argo מסנכרן תוך דקות; כדי שזה יעבוד, ה-migrations של ה-database חייבים להיות תואמים לאחור), ואז משווים ללקוחות האחרים ב-ring1: אם רק אחד נכשל, בודקים את קובץ ה-values, הגודל והענן שלו." } },
    { q: { en: "A customer requires that we have no standing access to their environment. How does GitOps still work?", he: "לקוח דורש שלא תהיה לנו גישה קבועה לסביבה שלו. איך GitOps עדיין עובד?" },
      a: { en: "Pull model: an agent in their cluster pulls signed manifests and images from our registry (or a mirror they control), and reports status outbound. Operator access is just-in-time, approved by the customer and recorded.", he: "מודל pull: agent ב-cluster שלהם מושך manifests ו-images חתומים מה-registry שלנו (או מ-mirror בשליטתם), ומדווח סטטוס החוצה. גישה של מפעיל היא just-in-time, באישור הלקוח ועם הקלטה." } },
    { q: { en: "How do you cut the per-environment cost floor?", he: "איך מורידים את רצפת העלות לכל סביבה?" },
      a: { en: "Smaller system node pools, Karpenter consolidation and Spot for stateless parts, shared (but per-customer-encrypted) observability and CI outside the environment, scheduled scale-down of non-prod, and offering a 'pooled' tier for customers who do not really need a silo.", he: "Node pools קטנים יותר למערכת, consolidation של Karpenter ו-Spot לחלקים בלי state, observability ו-CI משותפים מחוץ לסביבה (אבל מוצפנים לכל לקוח), כיבוי מתוזמן של non-prod, והצעת tier משותף ללקוחות שלא באמת צריכים silo." } }
  ],
  related: ["k8s-gitops-at-scale", "k8s-argocd", "k8s-fleet-upgrades", "aws-for-azure-engineers", "staff-terraform-at-scale", "cloud-secrets-management", "k8s-node-autoprovisioning", "pr-tenant-isolation-deep"]
});

/* ------------------------------------------------------------------ */
/* Design case: multi-tenant security telemetry ingestion              */
/* ------------------------------------------------------------------ */
INFRA.designs.push({
  id: "sd-security-telemetry-ingestion", icon: "📡", level: 3,
  title: { en: "Multi-tenant ingestion for a security detection platform", he: "Ingestion רב-tenant לפלטפורמת זיהוי איומים" },
  prompt: {
    en: "Design the ingestion and detection pipeline for a security platform: endpoint agents and cloud connectors from 100 tenants send up to 2M events/s at peak. An alert must reach the customer less than one minute after the event. Keep 30 days searchable and 1 year in cold storage. Some tenants run the platform on-prem.",
    he: "תתכנן את ה-pipeline של ה-ingestion והזיהוי בפלטפורמת אבטחה: agents על endpoints ו-connectors לענן מ-100 tenants שולחים עד 2M אירועים בשנייה בשיא. התראה צריכה להגיע ללקוח פחות מדקה אחרי האירוע. שומרים 30 יום לחיפוש ושנה באחסון קר. חלק מה-tenants מריצים את הפלטפורמה on-prem."
  },
  clarify: [
    { en: "How skewed are tenants? Is the biggest one 1% or 30% of the traffic?", he: "כמה ה-tenants לא מאוזנים? הגדול ביותר הוא 1% מהתעבורה או 30%?" },
    { en: "Is 2M/s the sustained peak or a burst? What is the daily average?", he: "2M בשנייה זה שיא רציף או burst? מה הממוצע היומי?" },
    { en: "What may be lost: is dropping debug-level telemetry under pressure acceptable, or is every event evidence?", he: "מה מותר לאבד: מקובל לזרוק טלמטריה ברמת debug תחת עומס, או שכל אירוע הוא ראיה?" },
    { en: "Do tenants need data residency (EU data stays in the EU)?", he: "ה-tenants צריכים data residency (נתוני EU נשארים ב-EU)?" },
    { en: "What do on-prem tenants share with us: nothing, health metrics only, or detections content updates?", he: "מה tenants ב-on-prem חולקים איתנו: כלום, רק מטריקות בריאות, או עדכוני תוכן של זיהויים?" }
  ],
  functional: [
    { en: "Authenticated ingestion from agents and connectors, with per-tenant quotas and backpressure.", he: "Ingestion מאומת מ-agents ומ-connectors, עם quota לכל tenant ו-backpressure." },
    { en: "Normalize to one schema (OCSF), enrich, dedupe; keep the raw event.", he: "נרמול לסכמה אחת (OCSF), העשרה, הורדת כפילויות; שומרים את האירוע הגולמי." },
    { en: "Run stateless and stateful detections; create, dedupe and route alerts.", he: "הרצת זיהויים עם state ובלי state; יצירה, איחוד וניתוב של התראות." },
    { en: "Search 30 days hot, hunt 1 year cold, and replay history for new rules or after bugs.", he: "חיפוש ב-30 יום חמים, hunting בשנה קרה, ו-replay של היסטוריה לחוקים חדשים או אחרי באגים." }
  ],
  nonFunctional: [
    { en: "Event to alert p99 under 60 s, including during a 3x burst of one tenant.", he: "מאירוע להתראה p99 מתחת ל-60 שניות, גם בזמן burst של פי 3 אצל tenant אחד." },
    { en: "No loss of acknowledged events: durable before ack, RF=3.", he: "אין אובדן של אירועים שאושרו: נשמרים באופן עמיד לפני ה-ack, RF=3." },
    { en: "Strict tenant isolation: no cross-tenant read, write or noisy-neighbour starvation.", he: "בידוד tenants קשוח: אין קריאה או כתיבה בין tenants, ואין הרעבה של שכנים רועשים." },
    { en: "Ingestion availability 99.9%; agents buffer locally to ride out short outages.", he: "זמינות ingestion של 99.9%; ה-agents שומרים ב-buffer מקומי כדי לשרוד תקלות קצרות." }
  ],
  estimates: {
    en: `<p><strong>Throughput:</strong> 2M events/s × 1 KB = 2 GB/s raw at peak; with zstd (~4x on JSON) ≈ 500 MB/s into Kafka, ×3 replicas ≈ 1.5 GB/s of broker disk writes. At ~100-150 MB/s per broker sustained, that is ~12 brokers + headroom ≈ <strong>15-18 brokers</strong>. 72 h retention: 500 MB/s × 259,200 s ≈ 130 TB × 3 ≈ 390 TB (or tiered storage to object storage).</p>
<p><strong>Collectors:</strong> ~50k events/s (50 MB/s) per pod → 40 at peak, ~60 with headroom, autoscaled on CPU and in-flight bytes.</p>
<p><strong>Partitions:</strong> 500 MB/s ÷ ~5 MB/s per partition ≈ 100; round up to 256 so consumers can scale out.</p>
<p><strong>Storage:</strong> average ~40% of peak ≈ 70 TB/day raw. Hot 30 days in a columnar store at ~8x ≈ 9 TB/day × 30 × 2 replicas ≈ 0.5 PB. Cold 1 year as Parquet at ~10x ≈ 2.5 PB ≈ $57k/month on S3 Standard.</p>
<p><strong>Latency budget (p99, 60 s):</strong> agent batch 5 s + network/collector 1 s + Kafka &lt; 0.1 s + normalize/enrich 2 s + detection 5-30 s (window-dependent) + alert routing 2 s; leave the rest for lag during bursts.</p>`,
    he: `<p><strong>תפוקה:</strong> בשיא נכנסים <code>2M/s × 1 KB = 2 GB/s</code> גולמי. עם zstd (בערך פי 4 על JSON) נשארים 500 MB/s לתוך Kafka, ועם 3 replicas זה 1.5 GB/s של כתיבה לדיסקים של ה-brokers. בקצב רציף של ~100-150 MB/s ל-broker צריך ~12 brokers, ועם מרווח <strong>15-18 brokers</strong>. Retention של 72 שעות: <code>500 MB/s × 259,200 s ≈ 130 TB</code>, ועם 3 replicas בערך 390 TB (או tiered storage ל-object storage).</p>
<p><strong>Collectors:</strong> ~50k אירועים בשנייה (50 MB/s) ל-pod, כלומר 40 בשיא ו-~60 עם מרווח, עם autoscaling לפי CPU ולפי bytes בטיפול.</p>
<p><strong>Partitions:</strong> בערך 5 MB/s ל-partition, אז <code>500 MB/s ÷ 5 MB/s ≈ 100</code>; מעגלים ל-256 כדי שה-consumers יוכלו לגדול.</p>
<p><strong>אחסון:</strong> הממוצע הוא ~40% מהשיא, כלומר 70 TB גולמי ביום. 30 יום חמים ב-store בפורמט עמודות עם דחיסה של ~פי 8: <code>9 TB × 30 × 2 replicas ≈ 0.5 PB</code>. שנה קרה כ-Parquet עם דחיסה של ~פי 10 היא 2.5 PB, בערך $57k לחודש ב-S3 Standard.</p>
<p><strong>תקציב latency (p99, 60 שניות):</strong> batch ב-agent של 5 שניות, רשת ו-collector שנייה, Kafka פחות מ-0.1 שנייה, נרמול והעשרה 2 שניות, זיהוי 5-30 שניות (תלוי בחלון), ניתוב התראה 2 שניות; את השאר משאירים ל-lag בזמן bursts.</p>`
  },
  api: `POST /v1/ingest            (mTLS; tenant + agent from client cert)
     Content-Encoding: zstd; body: NDJSON batch, each {event_uid, source, time, payload}
     -> 202 {accepted: 812, seq: 99121}         (after Kafka acks=all)
     -> 429 Retry-After: 5                      (tenant quota or backpressure)
     -> 400 {rejected: [{event_uid, reason}]}   (schema errors; valid ones accepted)
POST /v1/connectors        {type: aws_cloudtrail|azure_activity|okta, auth_ref}   -> 201
GET  /v1/alerts?status=open&since=...           (tenant from user token)
POST /v1/search            {query, from, to}    -> async job id for long ranges (cold)
Rules: not an API. Git PR -> CI (samples + replay) -> shadow -> enforce`,
  dataModel: `Kafka raw.events          key=tenant:source, headers{tenant_id, agent_id, schema}, value=batch
Kafka ocsf.events         key=tenant:entity (host/user), value=OCSF event + raw_ref
events_hot (columnar)     tenant_id, time, class_uid, event_uid, device_id, user, src_ip, dst_ip,
                          process, hash, raw_ref     ORDER BY (tenant_id, class_uid, time)
s3://archive/tenant_id=t42/date=2026-12-10/class=process/part-*.parquet  (KMS key per tenant)
alerts(alert_id, tenant_id, rule_id, rule_version, severity, entity_keys, first_seen,
       last_seen, count, dedupe_key UNIQUE(tenant_id, dedupe_key), status, incident_id)
rules(rule_id, version, source: sigma|flink|ml, state: shadow|enforce|disabled, precision_30d)`,
  diagram: `agents (disk buffer) --mTLS--> LB --> collectors x60 --acks=all--> Kafka raw.events (RF3, 72h)
connectors (pull APIs) -------^      tenant from cert, quotas,         |   big tenants: own topics
                                     429 Retry-After                   v
                                   normalizers (Flink/consumers): OCSF, enrich, dedupe(event_uid)
                                                                       |
                                                     Kafka ocsf.events (key tenant:entity)
                     +----------------------+--------------------------+-----------------+
                     |                      |                          |                 |
              stateless rules       Flink stateful jobs          hot sink           archiver
              (Sigma compiled)      (windows, checkpoints        (columnar or        Parquet ->
                     |               to S3 every 30s)            search, 30d)        S3, 1y
                     +--------> alerts (dedupe_key) --> incidents --> notify / SOAR

on-prem tenant: same charts, 3-broker Kafka, 1 search cluster, signed offline rule bundles`,
  deepDives: [
    {
      h: { en: "Isolation: index per tenant vs shared", he: "בידוד: אינדקס לכל tenant מול משותף" },
      body: {
        en: `<p>Tenant comes from the cert, rides in Kafka headers, and is the first column of every key and sort order. Physical separation scales with size:</p>
<table>
<tr><th>Tenant size</th><th>Kafka</th><th>Hot store</th><th>Cold</th></tr>
<tr><td>Top ~10 (most of the volume)</td><td>Own topic</td><td>Own index / own table partitions, own quotas</td><td>Own prefix + own KMS key</td></tr>
<tr><td>Long tail (~90)</td><td>Shared topic, key tenant:source</td><td>Shared index with tenant routing + document-level security (search), or tenant_id first in ORDER BY + row policy (columnar)</td><td>Own prefix + own KMS key</td></tr>
</table>
<p>Index per tenant for everyone sounds clean, but 100 tenants × daily indices × 30 days × several shards is tens of thousands of shards, and search clusters degrade long before that. Shared storage is fine if every query path is forced through a tenant filter and a cross-tenant test runs in CI and production.</p>`,
        he: `<p>ה-tenant מגיע מהתעודה, נוסע ב-headers של Kafka, והוא העמודה הראשונה בכל מפתח ובכל סדר מיון. ההפרדה הפיזית תלויה בגודל:</p>
<table>
<tr><th>גודל tenant</th><th>Kafka</th><th>Store חם</th><th>קר</th></tr>
<tr><td>~10 הגדולים (רוב הנפח)</td><td>topic משלו</td><td>אינדקס משלו או partitions משלו בטבלה, עם quotas משלו</td><td>prefix משלו ומפתח KMS משלו</td></tr>
<tr><td>הזנב הארוך (~90)</td><td>topic משותף, מפתח tenant:source</td><td>אינדקס משותף עם routing לפי tenant ו-document-level security (בחיפוש), או tenant_id ראשון ב-ORDER BY ועוד row policy (בפורמט עמודות)</td><td>prefix משלו ומפתח KMS משלו</td></tr>
</table>
<p>אינדקס לכל tenant לכולם נשמע נקי, אבל 100 tenants, לכל אחד אינדקס יומי ל-30 יום וכמה shards לכל אינדקס, זה עשרות אלפי shards, ו-clusters של חיפוש נחלשים הרבה לפני זה. אחסון משותף בסדר, בתנאי שכל מסלול שאילתה מאולץ לעבור דרך פילטר tenant, ובדיקה בין tenants רצה ב-CI וב-production.</p>`
      }
    },
    {
      h: { en: "Backpressure end to end", he: "Backpressure מקצה לקצה" },
      body: {
        en: `<ul>
<li><strong>Agent:</strong> disk buffer (1-2 GB), exponential backoff with jitter, priority classes so security-critical events go first and verbose ones are dropped first.</li>
<li><strong>Collector:</strong> token bucket per tenant (sized from the contract, with burst), bounded in-flight bytes per pod; when Kafka produce latency rises, stop accepting (429) instead of buffering in memory and OOMing.</li>
<li><strong>Kafka:</strong> absorbs bursts; consumer lag per tenant is the key SLI.</li>
<li><strong>Consumers:</strong> autoscale on lag (KEDA), but partitions cap parallelism, so provision partitions ahead.</li>
<li><strong>Detection:</strong> when lag grows, run detections first and let the hot-store sink lag; the alert SLO matters more than search freshness.</li>
</ul>`,
        he: `<ul>
<li><strong>Agent:</strong> buffer על דיסק (1-2 GB), exponential backoff עם jitter, ומחלקות עדיפות כך שאירועים קריטיים לאבטחה יוצאים ראשונים והמפורטים נזרקים ראשונים.</li>
<li><strong>Collector:</strong> token bucket לכל tenant (בגודל שנגזר מהחוזה, עם burst), ומגבלה על bytes בטיפול לכל pod; כש-latency של הכתיבה ל-Kafka עולה, מפסיקים לקבל (429) במקום לאגור בזיכרון ולקבל OOM.</li>
<li><strong>Kafka:</strong> בולע את ה-bursts; ה-lag של ה-consumers לכל tenant הוא ה-SLI המרכזי.</li>
<li><strong>Consumers:</strong> autoscaling לפי lag (KEDA), אבל מספר ה-partitions מגביל את המקביליות, אז מקצים partitions מראש.</li>
<li><strong>זיהוי:</strong> כשה-lag גדל, מריצים קודם את הזיהויים ונותנים ל-sink של ה-store החם לפגר; ה-SLO של ההתראות חשוב יותר מהטריות של החיפוש.</li>
</ul>`
      }
    },
    {
      h: { en: "Stateful detections and replay after a normalizer bug", he: "זיהויים עם state ו-replay אחרי באג ב-normalizer" },
      body: {
        en: `<p>Stateful rules run in Flink keyed by <code>(tenant_id, entity)</code>, event-time windows with a bounded watermark (for example 30 s of out-of-orderness), checkpoints every 30 s to object storage, state TTL per rule. Upgrades go through savepoints. One job per rule family, not per rule, keeps the operator count sane.</p>
<p><strong>Replay after a normalizer bug</strong> (for example src_ip parsed as dst_ip for 6 hours):</p>
<ol>
<li>Fix, deploy, and record the bad window.</li>
<li>Reprocess the window: from Kafka (reset a <em>separate</em> consumer group) if inside retention, else from the raw archive.</li>
<li>Write to a new index version / partition; idempotent by <code>event_uid</code>; swap the alias.</li>
<li>Re-run detections in backfill mode: alerts dedupe on <code>dedupe_key</code>, are marked "late", and only new findings notify.</li>
</ol>`,
        he: `<p>חוקים עם state רצים ב-Flink עם מפתח <code>(tenant_id, entity)</code>, חלונות לפי event time עם watermark חסום (למשל 30 שניות של אי-סדר), checkpoints כל 30 שניות ל-object storage, ו-TTL ל-state לכל חוק. שדרוגים עוברים דרך savepoints. job אחד לכל משפחת חוקים, לא לכל חוק, שומר על מספר אופרטורים סביר.</p>
<p><strong>Replay אחרי באג ב-normalizer</strong> (למשל src_ip שפורש כ-dst_ip במשך 6 שעות):</p>
<ol>
<li>מתקנים, מעלים, ומתעדים את החלון הבעייתי.</li>
<li>מעבדים מחדש את החלון: מ-Kafka (מחזירים אחורה consumer group <em>נפרד</em>) אם הוא בתוך ה-retention, אחרת מהארכיון הגולמי.</li>
<li>כותבים לגרסה חדשה של האינדקס או ה-partition; אידמפוטנטי לפי <code>event_uid</code>; מחליפים alias.</li>
<li>מריצים שוב את הזיהויים במצב backfill: ההתראות מתאחדות לפי <code>dedupe_key</code>, מסומנות כמאוחרות, ורק ממצאים חדשים שולחים הודעה.</li>
</ol>`
      }
    },
    {
      h: { en: "The on-prem bundle", he: "החבילה ל-on-prem" },
      body: {
        en: `<p>Same code, different profile: Helm umbrella chart with a <code>profile: onprem-small|onprem-large</code> values file, images mirrored to the customer's registry and verified by signature, 3-broker Kafka (or Redpanda), one search/columnar cluster, MinIO or the customer's S3-compatible storage for cold data. Rules and threat intel arrive as signed, versioned bundles (online pull or USB in air-gapped sites). Health metrics (no event data) can flow back if allowed. Test the bundle in CI on a disconnected cluster, or it will break silently.</p>`,
        he: `<p>אותו קוד, פרופיל אחר: Helm umbrella chart עם קובץ values של <code>profile: onprem-small|onprem-large</code>, images משוכפלים ל-registry של הלקוח ונבדקים לפי חתימה, Kafka של 3 brokers (או Redpanda), cluster אחד של חיפוש או עמודות, ו-MinIO או אחסון תואם S3 של הלקוח לנתונים הקרים. חוקים ו-threat intel מגיעים כחבילות חתומות עם גרסה (pull אונליין, או USB באתרים מנותקים). מטריקות בריאות (בלי נתוני אירועים) יכולות לחזור אלינו אם מותר. בודקים את החבילה ב-CI על cluster מנותק, אחרת היא תישבר בשקט.</p>`
      }
    }
  ],
  tradeoffs: [
    { en: "Index per tenant vs shared: per-tenant is easier to reason about and delete, but explodes shard counts; use dedicated storage for the biggest tenants and shared storage with forced tenant filters for the rest.", he: "אינדקס לכל tenant מול משותף: לכל tenant קל יותר להבין ולמחוק, אבל מספר ה-shards מתפוצץ; נותנים אחסון ייעודי ל-tenants הגדולים, ואחסון משותף עם פילטר tenant מאולץ לכל השאר." },
    { en: "Exactly-once vs at-least-once + dedupe: exactly-once in Kafka/Flink costs latency and ends at external sinks; at-least-once with stable event ids and idempotent writes is cheaper and gives the same result.", he: "Exactly-once מול at-least-once ועוד dedupe: exactly-once ב-Kafka/Flink עולה ב-latency ונגמר ב-sinks חיצוניים; at-least-once עם event ids יציבים וכתיבה אידמפוטנטית זול יותר ונותן אותה תוצאה." },
    { en: "Search engine vs columnar store for hot data: inverted indexes give fast free-text search; columnar engines are 5-10x cheaper per TB and faster for aggregations. Many platforms index only key fields.", he: "מנוע חיפוש מול store בפורמט עמודות לנתונים החמים: inverted indexes נותנים חיפוש טקסט חופשי מהיר; מנועי עמודות זולים פי 5-10 ל-TB ומהירים יותר באגרגציות. הרבה פלטפורמות מאנדקסות רק שדות מפתח." },
    { en: "Agent-side filtering vs central: filtering on the agent saves bandwidth and cost but loses data you may need later for hunting; keep filters conservative and configurable per tenant.", he: "סינון ב-agent מול סינון מרכזי: סינון ב-agent חוסך רוחב פס ועלות, אבל מאבד נתונים שאולי תצטרך אחר כך ל-hunting; שומרים על פילטרים שמרניים וניתנים להגדרה לכל tenant." }
  ],
  followUps: [
    { q: { en: "One tenant's events arrive 2 hours late after their network outage. What happens to windows and alerts?", he: "האירועים של tenant אחד מגיעים באיחור של שעתיים אחרי תקלת רשת אצלו. מה קורה לחלונות ולהתראות?" },
      a: { en: "They are behind the watermark, so normal windows would drop them. Route late events (side output) to a late-data path that evaluates them with their own event time, raise alerts marked late, and write them to storage normally. Watermarks per tenant/source avoid one late source holding back everyone.", he: "הם מאחורי ה-watermark, אז חלונות רגילים יזרקו אותם. מנתבים אירועים מאוחרים (side output) למסלול נפרד שמעריך אותם לפי ה-event time שלהם, מקפיץ התראות שמסומנות כמאוחרות, וכותב אותם לאחסון כרגיל. watermark לכל tenant או מקור מונע ממקור מאוחר אחד לעכב את כולם." } },
    { q: { en: "How do you prove to an auditor that tenant A can never read tenant B's events?", he: "איך מוכיחים ל-auditor ש-tenant A לעולם לא יכול לקרוא את האירועים של tenant B?" },
      a: { en: "Show the chain: tenant from cert/token only, tenant filter enforced in the query layer (not in the UI), per-tenant KMS keys in cold storage, and an automated cross-tenant test that runs continuously in production and fails loudly; plus access logs for support staff.", he: "מראים את השרשרת: tenant רק מתעודה או token, פילטר tenant שנאכף בשכבת השאילתות (לא ב-UI), מפתחות KMS לכל tenant באחסון הקר, ובדיקה אוטומטית בין tenants שרצה כל הזמן ב-production ונכשלת ברעש; ובנוסף לוגי גישה לאנשי התמיכה." } },
    { q: { en: "Cost is 2x the budget. Where do you cut first?", he: "העלות פי 2 מהתקציב. איפה חותכים קודם?" },
      a: { en: "Hot storage: move from full-text index to columnar or index fewer fields, shorten default hot retention and sell longer as an add-on. Then volume: drop or sample low-value event types at the agent with tenant consent. Kafka: tiered storage for retention.", he: "האחסון החם: עוברים מאינדקס full-text לפורמט עמודות או מאנדקסים פחות שדות, מקצרים את ברירת המחדל של retention חם ומוכרים retention ארוך כתוספת. אחר כך נפח: זורקים או דוגמים סוגי אירועים זולי ערך ב-agent בהסכמת ה-tenant. ב-Kafka: tiered storage ל-retention." } }
  ],
  related: ["sec-detection-platform", "staff-kafka-deep", "data-stream-processing", "staff-exactly-once", "obs-logging-pipeline", "pr-tenant-isolation-deep", "cloud-airgapped", "data-lakehouse-formats"]
});

/* ------------------------------------------------------------------ */
/* Design case: Kubernetes rightsizing service                          */
/* ------------------------------------------------------------------ */
INFRA.designs.push({
  id: "sd-k8s-rightsizing-service", icon: "📐", level: 3,
  title: { en: "Automatic Kubernetes rightsizing across hundreds of clusters", he: "Rightsizing אוטומטי ל-Kubernetes על פני מאות clusters" },
  prompt: {
    en: "Our 300 Kubernetes clusters run at ~20% average CPU utilization because teams over-request. Design a service that automatically recommends and applies CPU and memory requests/limits for every workload, safely, without breaking HPA or GitOps, and turns the savings into fewer nodes.",
    he: "300 ה-clusters שלנו של Kubernetes רצים בניצולת CPU ממוצעת של ~20%, כי הצוותים מבקשים יותר מדי. תתכנן שירות שממליץ ומחיל אוטומטית requests/limits של CPU וזיכרון לכל workload, בבטחה, בלי לשבור את ה-HPA או את ה-GitOps, ושהופך את החיסכון לפחות nodes."
  },
  clarify: [
    { en: "Are manifests managed by GitOps (Argo CD/Flux)? Then changes must go to Git or be invisible to drift detection.", he: "ה-manifests מנוהלים ב-GitOps (Argo CD/Flux)? אם כן, השינויים חייבים ללכת ל-Git או להיות שקופים לזיהוי ה-drift." },
    { en: "Which workloads have an HPA, and on which metric?", he: "לאילו workloads יש HPA, ועל איזו מטריקה?" },
    { en: "Which Kubernetes versions run in the fleet (in-place resize needs a recent version)?", he: "אילו גרסאות Kubernetes רצות ב-fleet (in-place resize דורש גרסה עדכנית)?" },
    { en: "Do teams want auto-apply, or recommendations with one-click PRs first?", he: "הצוותים רוצים החלה אוטומטית, או קודם המלצות עם PR בלחיצה אחת?" },
    { en: "How are nodes provisioned: Karpenter, cluster-autoscaler, fixed node groups?", he: "איך מוקצים nodes: Karpenter, cluster-autoscaler, או node groups קבועים?" }
  ],
  functional: [
    { en: "Collect per-container CPU and memory usage percentiles, throttling and OOM events from every cluster.", he: "לאסוף אחוזונים של שימוש ב-CPU ובזיכרון לכל container, וגם throttling ואירועי OOM, מכל cluster." },
    { en: "Recommend requests/limits per workload with a confidence score and a reason.", he: "להמליץ על requests/limits לכל workload, עם ציון ביטחון וסיבה." },
    { en: "Apply in one of three modes per namespace: PR to Git, admission mutation, or in-place resize.", he: "להחיל באחד משלושה מצבים לכל namespace: PR ל-Git, mutation ב-admission, או in-place resize." },
    { en: "Watch every change and roll back automatically on OOMs, throttling or SLO burn.", he: "לעקוב אחרי כל שינוי ולעשות rollback אוטומטי כשיש OOM, throttling או שריפת SLO." }
  ],
  nonFunctional: [
    { en: "Safety first: a rightsizing change must never cause an outage; max one step per workload per day.", he: "בטיחות קודם: שינוי rightsizing לעולם לא יכול לגרום להשבתה; לכל היותר צעד אחד ל-workload ביום." },
    { en: "Scale: 300 clusters, ~150k workloads, ~600k pods.", he: "סקייל: 300 clusters, ~150k workloads, ~600k pods." },
    { en: "The service being down must not block deploys (fail open).", he: "נפילה של השירות לא יכולה לחסום deploys (fail open)." },
    { en: "Show realized savings in dollars, not only in cores.", he: "להראות חיסכון בפועל בדולרים, לא רק ב-cores." }
  ],
  estimates: {
    en: `<p><strong>Data:</strong> the in-cluster agent keeps decaying histograms locally (like the VPA recommender) and ships a compact summary per container every 5 min: ~225k containers × 12/hour × ~300 B ≈ 0.8 GB/hour ≈ 20 GB/day. Small; one Postgres or ClickHouse is enough.</p>
<p><strong>Savings:</strong> requests at ~3x real P95 use is typical. Bringing CPU requests to P95 + headroom cuts requested CPU 40-50%; with Karpenter consolidation that becomes ~30-40% fewer nodes. On $2M/month of compute ≈ <strong>$600-800k/month</strong>. Without consolidation, the saving is zero: empty space on nodes you still pay for.</p>
<p><strong>Change rate:</strong> 150k workloads, max one change per workload per day, most stable after 2-3 steps → peak ~10-20k changes/day in the first weeks, then hundreds.</p>`,
    he: `<p><strong>נתונים:</strong> ה-agent שבתוך ה-cluster מחזיק histograms דועכים מקומית (כמו ה-recommender של VPA) ושולח סיכום קומפקטי לכל container כל 5 דקות: <code>225k containers × 12/h × 300 B ≈ 0.8 GB/h ≈ 20 GB/day</code>. קטן; Postgres או ClickHouse אחד מספיק.</p>
<p><strong>חיסכון:</strong> requests שהם פי 3 מה-P95 האמיתי זה מצב נפוץ. הורדת requests של CPU ל-P95 ועוד מרווח מקצצת 40-50% מה-CPU המבוקש; עם consolidation של Karpenter זה הופך ל-~30-40% פחות nodes. על $2M לחודש של compute ≈ <strong>$600-800k לחודש</strong>. בלי consolidation החיסכון הוא אפס: מקום ריק על nodes שאתה עדיין משלם עליהם.</p>
<p><strong>קצב שינויים:</strong> 150k workloads, לכל היותר שינוי אחד ל-workload ביום, ורובם מתייצבים אחרי 2-3 צעדים, כלומר שיא של ~10-20k שינויים ביום בשבועות הראשונים, ואחר כך מאות.</p>`
  },
  api: `GET  /v1/recommendations?cluster=prod-eu-3&namespace=payments
     -> [{workload: "deploy/api", container: "app", cpu_req: "450m", mem_req: "900Mi",
          mem_limit: "1100Mi", confidence: 0.92, reason: "p95 cpu 380m over 14d", mode: "pr"}]
POST /v1/policies   {namespaceSelector, mode: off|recommend|pr|admission|inplace,
                     maxStepPct: 30, minCpu: "50m", excludeHpaCpu: true}
POST /v1/workloads/{key}/apply     -> 202 {change_id}
POST /v1/changes/{id}/rollback     -> 202
GET  /v1/savings?window=30d        -> {cpu_cores_freed, nodes_removed, usd_month}`,
  dataModel: `workloads(key PK = cluster/ns/kind/name/container, team, class: web|jvm|batch|stateful,
          hpa_metric, gitops_managed, policy_mode)
usage_daily(key, day, cpu_p50, cpu_p90, cpu_p95, cpu_max, mem_p99, mem_max,
            throttle_ratio, oom_count, restarts)
recommendations(key, created_at, cpu_req, mem_req, mem_limit, confidence, reason)
changes(change_id, key, before, after, mode, applied_at, state: applied|verified|rolled_back,
        rollback_reason)`,
  diagram: `  each cluster (x300)                                   central (per region)
 +------------------------------------+               +------------------------------+
 | agent: cAdvisor/metrics API ->     |  summaries    | ingest -> usage store        |
 |   decaying histograms per container|  every 5 min  |   (Postgres/ClickHouse)      |
 |   + OOMKilled / throttling events  | ------------> | recommender (per class rules)|
 |                                    |               | policy engine (modes, limits)|
 | applier:                           | <------------ | change log + savings report  |
 |   a) PR bot -> Git -> Argo CD      |  desired      +------------------------------+
 |   b) mutating webhook (Ignore)     |  changes
 |   c) in-place resize (pods/resize) |
 | guardian: OOM/throttle watcher ->  |
 |   auto-rollback                    |
 | Karpenter consolidation -> fewer nodes
 +------------------------------------+`,
  deepDives: [
    {
      h: { en: "The recommender: percentiles per workload class", he: "ה-recommender: אחוזונים לפי סוג workload" },
      body: {
        en: `<table>
<tr><th>Class</th><th>CPU request</th><th>Memory request / limit</th><th>Notes</th></tr>
<tr><td>Web / API</td><td>P90-P95 over 7-14 days + 10-15%</td><td>max over window + 15-20%; limit = request</td><td>Usually no CPU limit (avoid CFS throttling), or limit ≥ 2x request</td></tr>
<tr><td>JVM</td><td>P95, keep startup burst in mind</td><td>From heap settings: -XX:MaxRAMPercentage, not observed RSS alone</td><td>Lower memory only with restart; the heap size is fixed at start</td></tr>
<tr><td>Batch / CronJob</td><td>Per run peak, not P95 across idle time</td><td>Max of recent runs + 20%</td><td>Look at runs, not wall-clock percentiles</td></tr>
<tr><td>Stateful (DB, Kafka)</td><td>Recommend only</td><td>Recommend only</td><td>Page cache matters; never auto-shrink</td></tr>
</table>
<p>Require enough data (at least 7 days and a weekly peak), skip workloads that restarted with OOM in the window (raise instead), and never go below a floor (for example 50m CPU, 64Mi memory).</p>`,
        he: `<table>
<tr><th>סוג</th><th>CPU request</th><th>Request / limit לזיכרון</th><th>הערות</th></tr>
<tr><td>Web / API</td><td>P90-P95 על 7-14 ימים ועוד 10-15%</td><td>המקסימום בחלון ועוד 15-20%; limit = request</td><td>בדרך כלל בלי CPU limit (כדי להימנע מ-CFS throttling), או limit של לפחות פי 2 מה-request</td></tr>
<tr><td>JVM</td><td>P95, עם תשומת לב ל-burst של עלייה</td><td>לפי הגדרות ה-heap (<code>-XX:MaxRAMPercentage</code>), לא רק לפי ה-RSS שנמדד</td><td>מורידים זיכרון רק עם restart; גודל ה-heap נקבע בעלייה</td></tr>
<tr><td>Batch / CronJob</td><td>השיא בכל ריצה, לא P95 על זמן מת</td><td>המקסימום של הריצות האחרונות ועוד 20%</td><td>מסתכלים על ריצות, לא על אחוזונים של זמן שעון</td></tr>
<tr><td>עם state: DB, Kafka</td><td>רק המלצה</td><td>רק המלצה</td><td>ה-page cache משנה; לעולם לא מקטינים אוטומטית</td></tr>
</table>
<p>דורשים מספיק נתונים (לפחות 7 ימים ושיא שבועי), מדלגים על workloads שעשו restart בגלל OOM בחלון (שם מגדילים), ולא יורדים מתחת לרצפה (למשל 50m CPU ו-64Mi זיכרון).</p>`
      }
    },
    {
      h: { en: "Applying: PR, webhook or in-place resize, without fighting GitOps", he: "החלה: PR, webhook או in-place resize, בלי להילחם ב-GitOps" },
      body: {
        en: `<ul>
<li><strong>PR to Git</strong> (best for GitOps teams): the bot edits the values file and opens a PR with the evidence graph; auto-merge for small steps if the team opts in. Git stays the truth.</li>
<li><strong>Mutating webhook on Pods</strong> (not on Deployments): changes requests at pod creation, so the Deployment in Git never changes and Argo CD sees no drift. Use <code>failurePolicy: Ignore</code>, <code>timeoutSeconds: 2</code>, and exclude <code>kube-system</code>: if the service is down, pods are created with their original values.</li>
<li><strong>In-place resize</strong> (GA in Kubernetes 1.35): change a running pod's resources through the <code>resize</code> subresource, no restart for CPU. Pair it with <code>resizePolicy</code> (<code>RestartContainer</code> for memory on JVMs).</li>
</ul>
<pre>kubectl patch pod api-7d9f6c-x2k4 --subresource resize --patch \\
  '{"spec":{"containers":[{"name":"app","resources":{"requests":{"cpu":"450m"}}}]}}'</pre>
<blockquote>⚠️ Production tip: mutating Deployments directly in a GitOps cluster starts a tug of war: Argo CD reverts, your controller re-applies, every few minutes, forever. Either change Git or change Pods at admission.</blockquote>`,
        he: `<ul>
<li><strong>PR ל-Git</strong> (הכי טוב לצוותים עם GitOps): ה-bot עורך את קובץ ה-values ופותח PR עם גרף הראיות; merge אוטומטי לצעדים קטנים אם הצוות בחר בזה. Git נשאר מקור האמת.</li>
<li><strong>Mutating webhook על Pods</strong> (לא על Deployments): משנה את ה-requests ביצירת ה-pod, כך שה-Deployment ב-Git לא משתנה ו-Argo CD לא רואה drift. משתמשים ב-<code>failurePolicy: Ignore</code> וב-<code>timeoutSeconds: 2</code>, ומחריגים את <code>kube-system</code>: אם השירות נפל, ה-pods נוצרים עם הערכים המקוריים.</li>
<li><strong>In-place resize</strong> (GA ב-Kubernetes 1.35): משנים את המשאבים של pod רץ דרך ה-subresource בשם <code>resize</code>, בלי restart ל-CPU. משלבים עם <code>resizePolicy</code> (<code>RestartContainer</code> לזיכרון ב-JVM).</li>
</ul>
<pre>kubectl patch pod api-7d9f6c-x2k4 --subresource resize --patch \\
  '{"spec":{"containers":[{"name":"app","resources":{"requests":{"cpu":"450m"}}}]}}'</pre>
<blockquote>⚠️ טיפ מ-production: לשנות Deployments ישירות ב-cluster עם GitOps מתחיל משיכת חבל: Argo CD מחזיר, ה-controller שלך מחיל שוב, כל כמה דקות, לנצח. או שמשנים את Git, או שמשנים Pods ב-admission.</blockquote>`
      }
    },
    {
      h: { en: "HPA awareness and safety guardrails", he: "מודעות ל-HPA ומעקות בטיחות" },
      body: {
        en: `<p>HPA on CPU computes utilization as <code>usage ÷ request</code>. Lower the request and utilization jumps, so HPA adds replicas; raise it and HPA removes them. Running VPA and HPA on the same CPU metric makes them fight. Rules:</p>
<ul>
<li>Workload has HPA on CPU/memory: rightsize the <em>other</em> resource only, or change request and HPA target together so that replicas × request stays the same at the same load.</li>
<li>HPA on custom metrics (RPS, queue lag): safe to rightsize CPU and memory.</li>
</ul>
<p><strong>Guardrails:</strong> max step (for example -30% down, +100% up per day), down only after 7+ days of data, up immediately on OOM; a guardian watches every change for 24 h (OOMKilled, CPU throttling above 20%, restarts, the service's SLO burn) and rolls back automatically; a per-namespace opt-out label; change freezes respected.</p>
<p><strong>Real savings</strong> appear only when nodes go away: Karpenter consolidation (<code>consolidationPolicy: WhenEmptyOrUnderutilized</code>) or cluster-autoscaler scale-down bin-packs the freed space. Report "nodes removed × price", not "cores recommended".</p>`,
        he: `<p>HPA על CPU מחשב ניצולת כ-<code>usage ÷ request</code>. מורידים את ה-request והניצולת קופצת, אז ה-HPA מוסיף replicas; מעלים אותו וה-HPA מוריד. VPA ו-HPA על אותה מטריקת CPU נלחמים זה בזה. הכללים:</p>
<ul>
<li>ל-workload יש HPA על CPU או זיכרון: עושים rightsizing רק למשאב ה<em>שני</em>, או משנים את ה-request ואת יעד ה-HPA יחד, כך ש-replicas × request נשאר זהה באותו עומס.</li>
<li>HPA על מטריקות custom (RPS, lag של תור): בטוח לעשות rightsizing ל-CPU ולזיכרון.</li>
</ul>
<p><strong>מעקות:</strong> צעד מקסימלי (למשל עד 30% למטה ועד 100% למעלה ביום), הורדה רק אחרי 7 ימים ומעלה של נתונים, העלאה מיידית אחרי OOM; guardian שעוקב אחרי כל שינוי 24 שעות (OOMKilled, CPU throttling מעל 20%, restarts, שריפת ה-SLO של השירות) ועושה rollback אוטומטי; label לכל namespace שמאפשר לצאת מהתוכנית; וכיבוד של הקפאות שינויים.</p>
<p><strong>חיסכון אמיתי</strong> מופיע רק כש-nodes נעלמים: consolidation של Karpenter (<code>consolidationPolicy: WhenEmptyOrUnderutilized</code>) או scale-down של cluster-autoscaler אורזים מחדש את המקום שהתפנה. מדווחים "nodes שהוסרו × מחיר", לא "cores שהומלצו".</p>`
      }
    }
  ],
  tradeoffs: [
    { en: "Auto-apply vs recommend: auto-apply captures savings at fleet scale; recommendations alone are ignored by most teams. Start with PRs and opt-in auto-apply, then default-on for stateless workloads with guardrails.", he: "החלה אוטומטית מול המלצות: החלה אוטומטית תופסת חיסכון בסקייל של fleet; המלצות לבד רוב הצוותים מתעלמים מהן. מתחילים עם PRs והחלה אוטומטית למי שבוחר בה, ואז ברירת מחדל פעילה ל-workloads בלי state, עם מעקות." },
    { en: "Admission mutation vs Git PRs: mutation is instant and invisible to GitOps but makes Git lie about what runs; PRs keep Git honest but are slower and need review.", he: "Mutation ב-admission מול PRs ל-Git: mutation מיידי ושקוף ל-GitOps, אבל גורם ל-Git לשקר לגבי מה שרץ; PRs שומרים על Git אמין, אבל איטיים יותר וצריכים review." },
    { en: "Tight vs generous headroom: tight saves more but raises OOM/throttle risk at traffic peaks; class-specific margins and fast rollback are the compromise.", he: "מרווח צר מול נדיב: צר חוסך יותר, אבל מעלה את הסיכון ל-OOM ול-throttling בשיאי תעבורה; מרווחים לפי סוג workload ו-rollback מהיר הם הפשרה." },
    { en: "CPU limits vs no limits: limits make throttling likely even with idle cores; many platforms drop CPU limits and keep memory limit = request.", he: "CPU limits מול בלי limits: limits גורמים ל-throttling גם כשיש cores פנויים; הרבה פלטפורמות מוותרות על CPU limits ומשאירות memory limit = request." }
  ],
  followUps: [
    { q: { en: "After a rightsizing change, a service OOMs every Monday at 09:00. What went wrong?", he: "אחרי שינוי rightsizing, שירות מקבל OOM כל יום שני ב-09:00. מה השתבש?" },
      a: { en: "The window or percentile missed a weekly peak (a Monday batch or report). Use at least 14 days or a weekly max for memory, raise immediately on OOM, and mark the workload as having a weekly pattern so recommendations use the peak.", he: "החלון או האחוזון פספסו שיא שבועי (batch או דוח של יום שני). משתמשים בלפחות 14 ימים או במקסימום שבועי לזיכרון, מעלים מיד אחרי OOM, ומסמנים שה-workload הוא בעל דפוס שבועי, כדי שההמלצות ישתמשו בשיא." } },
    { q: { en: "Requests dropped 40% but the bill did not move. Why?", he: "ה-requests ירדו ב-40% אבל החשבון לא זז. למה?" },
      a: { en: "Nodes were not removed: no consolidation, PDBs or local storage blocking eviction, fixed node groups, or pods with anti-affinity that pin nodes. Check Karpenter consolidation events and what blocks disruption.", he: "ה-nodes לא הוסרו: אין consolidation, PDBs או local storage שחוסמים eviction, node groups קבועים, או pods עם anti-affinity שתופסים nodes. בודקים את אירועי ה-consolidation של Karpenter ומה חוסם disruption." } },
    { q: { en: "Why not just turn on VPA in Auto mode everywhere?", he: "למה לא פשוט להדליק VPA במצב Auto בכל מקום?" },
      a: { en: "Classic VPA evicts pods to apply changes, conflicts with HPA on CPU, and fights GitOps if it edits controllers. It also has no fleet view, savings reporting or per-class policy. Its recommender is a fine building block; the service adds policy, safety and the apply path.", he: "VPA הקלאסי עושה eviction ל-pods כדי להחיל שינויים, מתנגש עם HPA על CPU, ונלחם ב-GitOps אם הוא עורך controllers. אין לו גם תמונה של כל ה-fleet, דוח חיסכון או policy לפי סוג. ה-recommender שלו הוא אבן בניין טובה; השירות מוסיף policy, בטיחות ומסלול החלה." } }
  ],
  related: ["k8s-resources", "k8s-hpa-deep", "k8s-cost", "k8s-node-autoprovisioning", "k8s-gitops-at-scale", "k8s-argocd", "k8s-security-policy"]
});

/* ------------------------------------------------------------------ */
/* On-call scenario: TLS fails for one customer behind a CDN/WAF       */
/* ------------------------------------------------------------------ */
INFRA.scenarios.push({
  id: "tls-one-customer-behind-cdn",
  icon: "🧩",
  title: { en: "TLS fails for only one customer behind a CDN/WAF", he: "TLS נכשל רק ללקוח אחד מאחורי CDN/WAF" },
  start: "s1",
  steps: {
    s1: {
      text: {
        en: "08:40. Support escalates: customer acme says every call to api.yourproduct.io fails with 'SSL handshake failed' since last night. No other customer complains. The API sits behind a CDN/WAF (Cloudflare); edge dashboards are green and global error rate is normal.",
        he: "08:40. התמיכה מסלימה: הלקוח acme אומר שכל קריאה ל-api.yourproduct.io נכשלת עם 'SSL handshake failed' מאז אתמול בלילה. אף לקוח אחר לא מתלונן. ה-API יושב מאחורי CDN/WAF (Cloudflare); ה-dashboards של ה-edge ירוקים וה-error rate הגלובלי נורמלי."
      },
      data: `ticket #4471 (acme): "nightly sync job fails since ~01:00"
error from their side:
  System.Net.WebException: The request was aborted:
  Could not create SSL/TLS secure channel.
edge: 5xx rate 0.02% (normal)   origin: healthy   cert: valid until 2027-03-14`,
      choices: [
        { label: { en: "Scope it first: which client, which network, which tool, since when exactly?", he: "קודם להגדיר היקף: איזה client, מאיזו רשת, באיזה כלי, ומתי בדיוק זה התחיל?" }, next: "s2", score: 10,
          feedback: { en: "Right. 'Only one customer' means something is specific to their client or path. Narrow it before touching anything shared.", he: "נכון. 'רק לקוח אחד' אומר שמשהו ספציפי ל-client או למסלול שלהם. מצמצמים לפני שנוגעים במשהו משותף." } },
        { label: { en: "Lower the zone's minimum TLS version to 1.0 to unblock them now", he: "להוריד את גרסת ה-TLS המינימלית של ה-zone ל-1.0 כדי לשחרר אותם עכשיו" }, next: "lose", score: -20,
          feedback: { en: "You weakened TLS for every customer to guess at one customer's problem, and you don't even know it is a version issue yet.", he: "החלשת את ה-TLS לכל הלקוחות כדי לנחש את הבעיה של לקוח אחד, ואתה עוד לא יודע אם זו בכלל בעיית גרסה." } },
        { label: { en: "Disable the WAF globally in case it blocks them", he: "לכבות את ה-WAF גלובלית, למקרה שהוא חוסם אותם" }, next: "s1b", score: -15,
          feedback: { en: "A WAF block is an HTTP 403 after the handshake, not a handshake failure. You removed protection for everyone and nothing changed.", he: "חסימה של WAF היא HTTP 403 אחרי ה-handshake, לא כשל ב-handshake. הורדת הגנה לכולם ושום דבר לא השתנה." } }
      ]
    },
    s1b: {
      text: { en: "WAF off for 10 minutes, acme still fails, and the security team asks why bot traffic just spiked. You turn the WAF back on.", he: "ה-WAF כבוי 10 דקות, acme עדיין נכשל, וצוות האבטחה שואל למה תעבורת ה-bots קפצה עכשיו. אתה מדליק את ה-WAF בחזרה." },
      choices: [
        { label: { en: "Go back and scope the problem properly", he: "לחזור ולהגדיר את היקף הבעיה כמו שצריך" }, next: "s2", score: 0,
          feedback: { en: "Better. Change nothing shared until you know what is different about this one client.", he: "יותר טוב. לא משנים שום דבר משותף עד שיודעים מה שונה ב-client הזה." } }
      ]
    },
    s2: {
      text: { en: "Scoping call with acme: browsers in their office work fine. Only their nightly sync job fails: a .NET Framework 4.5 service on Windows Server 2012 R2, untouched for years. It started failing at the 01:00 run. What next?", he: "שיחת היקף עם acme: דפדפנים במשרד שלהם עובדים. רק ה-sync job הלילי שלהם נכשל: שירות .NET Framework 4.5 על Windows Server 2012 R2 שאף אחד לא נגע בו שנים. הוא התחיל להיכשל בריצה של 01:00. מה הלאה?" },
      choices: [
        { label: { en: "Reproduce the handshake per TLS version with openssl and curl, and check edge logs and recent edge config changes", he: "לשחזר את ה-handshake לפי גרסת TLS עם openssl ו-curl, ולבדוק את הלוגים של ה-edge ושינויי קונפיגורציה אחרונים ב-edge" }, next: "s3", score: 15,
          feedback: { en: "Yes: same network works in a browser, old client fails, so compare what each client offers in the ClientHello.", he: "כן: אותה רשת עובדת בדפדפן, ה-client הישן נכשל, אז משווים מה כל client מציע ב-ClientHello." } },
        { label: { en: "It must be their corporate TLS inspection proxy; tell them to fix it", he: "זה בטח ה-proxy של TLS inspection בארגון שלהם; להגיד להם לתקן" }, next: "s2b", score: -5,
          feedback: { en: "Possible in general, but their browsers go through the same proxy and work. Don't push the problem back without evidence.", he: "אפשרי באופן כללי, אבל הדפדפנים שלהם עוברים דרך אותו proxy ועובדים. לא מחזירים את הבעיה ללקוח בלי ראיות." } }
      ]
    },
    s2b: {
      text: { en: "acme's network team replies that the sync server bypasses the proxy, and they are annoyed. You lost an hour.", he: "צוות הרשת של acme עונה שהשרת של ה-sync עוקף את ה-proxy, והם לא מרוצים. הפסדת שעה." },
      choices: [
        { label: { en: "Reproduce with openssl and check edge logs", he: "לשחזר עם openssl ולבדוק את הלוגים של ה-edge" }, next: "s3", score: 5,
          feedback: { en: "Back on the evidence path.", he: "חזרת למסלול של הראיות." } }
      ]
    },
    s3: {
      text: { en: "Here is what you find. What does it tell you?", he: "זה מה שמצאת. מה זה אומר לך?" },
      data: `$ openssl s_client -connect api.yourproduct.io:443 -servername api.yourproduct.io -tls1_2 </dev/null | grep -E 'Protocol|Verify'
    Protocol  : TLSv1.2
    Verify return code: 0 (ok)
$ openssl s_client -connect api.yourproduct.io:443 -servername api.yourproduct.io -tls1 </dev/null
    ...:error:0A00042E:SSL routines::tlsv1 alert protocol version
$ curl -v --tls-max 1.1 https://api.yourproduct.io/health
    * TLSv1.1 (IN), TLS alert, protocol version (582)
    * error:0A00042E:SSL routines::tlsv1 alert protocol version

edge firewall/TLS analytics, client IP 203.0.113.40 (acme sync server), last 12h:
    handshake failures: 1,912   negotiated: none   client max version: TLSv1.0
edge config audit log:
    Tue 00:30 UTC  zone setting min_tls_version 1.0 -> 1.2  (change SEC-311, "PCI hardening")`,
      choices: [
        { label: { en: "The min TLS change at 00:30 broke a client that only speaks TLS 1.0. 525/526 would mean an edge-to-origin problem and would hit every customer, so the origin is not involved.", he: "השינוי של min TLS ב-00:30 שבר client שמדבר רק TLS 1.0. 525/526 היו אומרים בעיה בין ה-edge ל-origin ופוגעים בכל הלקוחות, אז ה-origin לא מעורב." }, next: "s4", score: 15,
          feedback: { en: "Exactly. Client-side handshake failures with 'protocol version' = version mismatch on the client-to-edge leg. 525 is 'edge could not handshake with origin', 526 is 'origin cert invalid' in strict mode; both are global.", he: "בדיוק. כשלי handshake בצד ה-client עם 'protocol version' = אי-התאמת גרסה בקטע שבין ה-client ל-edge. 525 הוא 'ה-edge לא הצליח לעשות handshake עם ה-origin', ו-526 הוא 'התעודה של ה-origin לא תקינה' במצב strict; שניהם גלובליים." } },
        { label: { en: "It's a 526: the origin certificate is invalid. Reissue the origin cert.", he: "זה 526: התעודה של ה-origin לא תקינה. להנפיק מחדש את תעודת ה-origin." }, next: "s3b", score: -10,
          feedback: { en: "526 is edge-to-origin and would break every client, and openssl with TLS 1.2 verifies fine. The data points at the client's TLS version.", he: "526 הוא בין ה-edge ל-origin והיה שובר את כל ה-clients, ו-openssl עם TLS 1.2 עובר אימות. הנתונים מצביעים על גרסת ה-TLS של ה-client." } },
        { label: { en: "Missing intermediate certificate in the chain", he: "חסרה תעודת intermediate בשרשרת" }, next: "s3b", score: -5,
          feedback: { en: "That gives a verification error after the handshake (unable to get local issuer), not a protocol-version alert, and it would hit many clients.", he: "זה נותן שגיאת אימות אחרי ה-handshake (unable to get local issuer), לא alert של protocol version, והיה פוגע בהרבה clients." } }
      ]
    },
    s3b: {
      text: { en: "Reissuing changes nothing; acme still fails. Look at the protocol alert again.", he: "ההנפקה מחדש לא משנה כלום; acme עדיין נכשל. תסתכל שוב על ה-alert של הפרוטוקול." },
      choices: [
        { label: { en: "Connect the failures to the min TLS change at 00:30", he: "לחבר את הכשלים לשינוי של min TLS ב-00:30" }, next: "s4", score: 5,
          feedback: { en: "Yes. The timeline and the alert agree.", he: "כן. ציר הזמן וה-alert מסכימים." } }
      ]
    },
    s4: {
      text: { en: "The TLS 1.2 minimum is required for compliance. acme's job must run tonight. How do you fix it?", he: "המינימום של TLS 1.2 נדרש בגלל compliance. ה-job של acme חייב לרוץ הלילה. איך מתקנים?" },
      choices: [
        { label: { en: "Give acme the client fix (enable TLS 1.2 in .NET: SchUseStrongCrypto registry keys or target 4.7+), and only if they can't make it tonight, a separate legacy hostname with its own TLS policy, allowlisted to their IP, with an expiry date and an owner", he: "לתת ל-acme את התיקון בצד ה-client (להפעיל TLS 1.2 ב-.NET: מפתחות registry של SchUseStrongCrypto, או לעבור ל-4.7 ומעלה), ורק אם הם לא מספיקים הלילה, hostname נפרד ל-legacy עם policy משלו, עם allowlist ל-IP שלהם, תאריך תפוגה ובעלים" }, next: "s5", score: 15,
          feedback: { en: "The real fix is on the client, often a registry change and a restart. Any exception is narrow, visible and temporary.", he: "התיקון האמיתי בצד ה-client, לרוב שינוי registry ו-restart. כל חריגה היא צרה, גלויה וזמנית." } },
        { label: { en: "Revert min TLS to 1.0 for the whole zone until acme upgrades", he: "להחזיר את min TLS ל-1.0 לכל ה-zone עד ש-acme ישדרגו" }, next: "lose", score: -20,
          feedback: { en: "Every customer loses the hardening and the compliance finding comes back, for one client that can usually be fixed with a registry key.", he: "כל הלקוחות מאבדים את ההקשחה וממצא ה-compliance חוזר, בשביל client אחד שבדרך כלל אפשר לתקן עם מפתח registry." } }
      ]
    },
    s5: {
      text: { en: "acme applies the registry change and the 01:00 run passes. Postmortem: how do you stop the next TLS policy change from surprising a customer?", he: "acme מחילים את שינוי ה-registry והריצה של 01:00 עוברת. Postmortem: איך מונעים משינוי ה-TLS policy הבא להפתיע לקוח?" },
      choices: [
        { label: { en: "Before raising the minimum, look at TLS version analytics per client and notify the ones still on old versions; keep a TLS policy changelog customers can subscribe to; add synthetic checks per key customer integration", he: "לפני שמעלים את המינימום, לבדוק analytics של גרסאות TLS לכל client ולהודיע למי שעדיין על גרסאות ישנות; לנהל changelog של TLS policy שלקוחות יכולים להירשם אליו; ולהוסיף בדיקות סינתטיות לכל אינטגרציה חשובה של לקוח" }, next: "win", score: 15,
          feedback: { en: "The data to predict this existed: acme's TLS 1.0 handshakes were visible for months. Measure, announce, then enforce.", he: "הנתונים שהיו מנבאים את זה היו קיימים: ה-handshakes של acme ב-TLS 1.0 נראו חודשים. מודדים, מודיעים, ורק אז אוכפים." } },
        { label: { en: "Freeze all edge TLS settings from now on", he: "להקפיא מעכשיו את כל הגדרות ה-TLS ב-edge" }, next: "lose", score: -10,
          feedback: { en: "Then you can never harden again. The problem was the missing data and notice, not the change.", he: "אז לעולם לא תוכל להקשיח שוב. הבעיה הייתה חוסר בנתונים ובהודעה מראש, לא השינוי עצמו." } }
      ]
    },
    win: {
      text: { en: "Resolved. You scoped to one client, reproduced per TLS version, read the edge analytics and the config audit log, ruled out 525/526 and chain issues with evidence, fixed the client instead of weakening TLS for everyone, and made the next policy change predictable.", he: "נפתר. צמצמת ל-client אחד, שחזרת לפי גרסת TLS, קראת את ה-analytics של ה-edge ואת ה-audit log של הקונפיגורציה, שללת 525/526 ובעיות שרשרת עם ראיות, תיקנת את ה-client במקום להחליש את ה-TLS לכולם, והפכת את שינוי ה-policy הבא לצפוי." },
      end: "win"
    },
    lose: {
      text: { en: "acme works again, but TLS is weaker for every customer (or frozen forever), the compliance finding is reopened, and the actual cause, one outdated client, is still there.", he: "acme עובדים שוב, אבל ה-TLS חלש יותר לכל הלקוחות (או קפוא לתמיד), ממצא ה-compliance נפתח מחדש, והסיבה האמיתית, client מיושן אחד, עדיין שם." },
      end: "lose"
    }
  },
  lessons: ["net-https-errors", "net-http-tls", "cdn-production", "net-ddos-edge", "pr-applied-crypto-pki"]
});

/* ------------------------------------------------------------------ */
/* Coding problem: restarting pods from kubectl JSON                   */
/* ------------------------------------------------------------------ */
INFRA.problems.push({
  id: "k8s-restarting-pods",
  icon: "🔁",
  difficulty: "easy",
  tags: ["json", "scripting", "kubernetes"],
  title: { en: "Find restarting containers from kubectl JSON", he: "למצוא containers שעושים restart מתוך JSON של kubectl" },
  statement: {
    en: `<p>You get the output of <code>kubectl get pods -A -o json</code> on stdin and a threshold <code>N</code> as the first argument (default 3). Print every container (including init containers) whose <code>restartCount</code> is greater than <code>N</code>, sorted by restarts (highest first, ties by namespace, pod, container), with:</p>
<ul>
<li>namespace, pod, container, restart count;</li>
<li>the <strong>last termination reason</strong> and <strong>exit code</strong> from <code>lastState.terminated</code> (or <code>-</code> if missing).</li>
</ul>
<p>Exit with code 1 if anything was printed (so a CronJob or CI step can alert), 0 otherwise. Missing fields must not crash the script.</p>`,
    he: `<p>אתה מקבל ב-stdin את הפלט של <code>kubectl get pods -A -o json</code>, ואת הסף <code>N</code> כארגומנט ראשון (ברירת מחדל 3). תדפיס כל container (כולל init containers) שה-<code>restartCount</code> שלו גדול מ-<code>N</code>, ממוין לפי מספר ה-restarts (הגבוה ראשון, ובתיקו לפי namespace, pod, container), עם:</p>
<ul>
<li>namespace, pod, container ומספר ה-restarts;</li>
<li><strong>סיבת הסיום האחרונה</strong> ו-<strong>קוד היציאה</strong> מתוך <code>lastState.terminated</code> (או <code>-</code> אם חסר).</li>
</ul>
<p>תצא עם קוד 1 אם הודפס משהו (כדי ש-CronJob או שלב ב-CI יוכלו להתריע), ו-0 אחרת. שדות חסרים לא אמורים להפיל את הסקריפט.</p>`
  },
  examples: `Input (trimmed):
{"items": [
  {"metadata": {"namespace": "payments", "name": "api-7d9f-x2k4"},
   "status": {"containerStatuses": [
     {"name": "app", "restartCount": 14,
      "lastState": {"terminated": {"reason": "OOMKilled", "exitCode": 137}}}]}},
  {"metadata": {"namespace": "web", "name": "front-5c8b-q1"},
   "status": {"containerStatuses": [
     {"name": "nginx", "restartCount": 5,
      "lastState": {"terminated": {"reason": "Error", "exitCode": 1}}},
     {"name": "sidecar", "restartCount": 0, "lastState": {}}]}}
]}

$ kubectl get pods -A -o json | python3 restarts.py 3
NAMESPACE  POD            CONTAINER  RESTARTS  REASON     EXIT
payments   api-7d9f-x2k4  app        14        OOMKilled  137
web        front-5c8b-q1  nginx      5         Error      1
$ echo $?
1`,
  hints: [
    { en: "Pods are in data['items']; container statuses are in status.containerStatuses and status.initContainerStatuses. Either may be missing (a Pending pod has none).", he: "ה-Pods נמצאים ב-data['items']; הסטטוסים של ה-containers ב-status.containerStatuses וב-status.initContainerStatuses. כל אחד מהם יכול לחסור (ל-Pod במצב Pending אין)." },
    { en: "Use .get() with defaults ({} / []) at every level, and 'or {}' for keys that exist but are null.", he: "תשתמש ב-.get() עם ערכי ברירת מחדל ({} / []) בכל רמה, וב-'or {}' למפתחות שקיימים אבל הם null." },
    { en: "Sort with a key tuple: (-restarts, namespace, pod, container).", he: "תמיין עם tuple בתור key, בסדר הזה: מינוס restarts, ואז namespace, pod ו-container." }
  ],
  solution: String.raw`#!/usr/bin/env python3
"""List containers with restartCount > N from 'kubectl get pods -A -o json' on stdin."""
import json
import sys
from typing import Any, Dict, List


def restarting_containers(pods: Dict[str, Any], threshold: int) -> List[Dict[str, Any]]:
    rows = []
    for pod in pods.get("items", []):
        meta = pod.get("metadata", {})
        status = pod.get("status", {}) or {}
        statuses = (status.get("initContainerStatuses") or []) + (status.get("containerStatuses") or [])
        for cs in statuses:
            restarts = cs.get("restartCount", 0)
            if restarts <= threshold:
                continue
            # lastState may be {} or {"terminated": null}; guard every level
            term = (cs.get("lastState") or {}).get("terminated") or {}
            rows.append({
                "namespace": meta.get("namespace", "-"),
                "pod": meta.get("name", "-"),
                "container": cs.get("name", "-"),
                "restarts": restarts,
                "reason": term.get("reason", "-"),
                "exit_code": term.get("exitCode", "-"),
            })
    rows.sort(key=lambda r: (-r["restarts"], r["namespace"], r["pod"], r["container"]))
    return rows


def main(argv: List[str]) -> int:
    threshold = int(argv[1]) if len(argv) > 1 else 3
    try:
        data = json.load(sys.stdin)
    except json.JSONDecodeError as e:
        print(f"invalid JSON on stdin: {e}", file=sys.stderr)
        return 2
    rows = restarting_containers(data, threshold)
    if not rows:
        return 0
    headers = ["NAMESPACE", "POD", "CONTAINER", "RESTARTS", "REASON", "EXIT"]
    keys = ["namespace", "pod", "container", "restarts", "reason", "exit_code"]
    table = [headers] + [[str(r[k]) for k in keys] for r in rows]
    widths = [max(len(row[i]) for row in table) for i in range(len(headers))]
    for row in table:
        print("  ".join(cell.ljust(w) for cell, w in zip(row, widths)).rstrip())
    return 1  # something is restarting: non-zero so a CronJob/CI step can alert


if __name__ == "__main__":
    sys.exit(main(sys.argv))
`,
  explain: {
    en: `<p>It is a flat scan: for each pod, concatenate init and regular container statuses, keep those above the threshold, pull <code>lastState.terminated</code> safely, then sort once. The real skill tested is <strong>defensive JSON handling</strong>: Pending pods have no statuses, a container that never died has <code>lastState: {}</code>, and some fields are <code>null</code>.</p>
<p><strong>Reading the exit codes:</strong></p>
<ul>
<li><strong>137 + OOMKilled</strong>: 128 + 9 (SIGKILL). The kernel OOM killer killed the container because it hit its memory <em>limit</em>. Fix: raise the limit or fix the leak; for JVMs, size the heap with <code>-XX:MaxRAMPercentage</code>. 137 <em>without</em> OOMKilled is a SIGKILL from elsewhere, for example a liveness probe failure after the grace period.</li>
<li><strong>143</strong>: 128 + 15 (SIGTERM), a normal shutdown request that the app honored.</li>
<li><strong>1 + Error</strong>: the application itself exited with an error (bad config, failed DB connection, unhandled exception). Read <code>kubectl logs --previous</code>.</li>
</ul>`,
    he: `<p>זו סריקה שטוחה: לכל pod מחברים את הסטטוסים של ה-init containers ושל הרגילים, משאירים את אלה שמעל הסף, שולפים את <code>lastState.terminated</code> בזהירות, וממיינים פעם אחת. המיומנות האמיתית שנבדקת היא <strong>טיפול הגנתי ב-JSON</strong>: ל-Pods במצב Pending אין סטטוסים, ל-container שמעולם לא מת יש <code>lastState: {}</code>, ויש שדות שהם <code>null</code>.</p>
<p><strong>איך קוראים את קודי היציאה:</strong></p>
<ul>
<li><strong>137 עם OOMKilled</strong>: 128 + 9 (SIGKILL). ה-OOM killer של ה-kernel הרג את ה-container כי הוא הגיע ל-<em>limit</em> של הזיכרון. התיקון: להעלות את ה-limit או לתקן את הדליפה; ב-JVM, לקבוע את גודל ה-heap עם <code>-XX:MaxRAMPercentage</code>. 137 <em>בלי</em> OOMKilled הוא SIGKILL ממקור אחר, למשל כשל ב-liveness probe אחרי ה-grace period.</li>
<li><strong>143</strong>: 128 + 15 (SIGTERM), בקשת כיבוי רגילה שהאפליקציה כיבדה.</li>
<li><strong>1 עם Error</strong>: האפליקציה עצמה יצאה עם שגיאה (קונפיגורציה שגויה, חיבור ל-DB שנכשל, exception שלא טופל). קוראים את <code>kubectl logs --previous</code>.</li>
</ul>`
  },
  complexity: "Time O(C log C) for C matching containers (scan is O(total containers)), Space O(C)",
  whyInfra: {
    en: "This is the first thing you script on a new cluster during an incident or a cleanup: which containers are crash-looping and why. The same logic powers kube-state-metrics alerts (kube_pod_container_status_restarts_total, kube_pod_container_status_last_terminated_reason) and fleet health reports across many clusters.",
    he: "זה הדבר הראשון שכותבים כסקריפט על cluster חדש בזמן תקלה או ניקוי: אילו containers נמצאים ב-crash loop ולמה. אותה לוגיקה עומדת מאחורי ההתראות של kube-state-metrics (kube_pod_container_status_restarts_total, kube_pod_container_status_last_terminated_reason) ומאחורי דוחות בריאות של fleet על פני הרבה clusters."
  },
  followUps: [
    { q: { en: "Write it as a jq one-liner.", he: "תכתוב את זה כ-one-liner של jq." },
      a: { en: `<pre>kubectl get pods -A -o json | jq -r --argjson n 3 '
  .items[] | . as $p
  | ((.status.initContainerStatuses // []) + (.status.containerStatuses // []))[]
  | select(.restartCount &gt; $n)
  | [.restartCount, $p.metadata.namespace, $p.metadata.name, .name,
     (.lastState.terminated.reason // "-"), (.lastState.terminated.exitCode // "-")]
  | @tsv' | sort -rn</pre>`,
           he: `<pre>kubectl get pods -A -o json | jq -r --argjson n 3 '
  .items[] | . as $p
  | ((.status.initContainerStatuses // []) + (.status.containerStatuses // []))[]
  | select(.restartCount &gt; $n)
  | [.restartCount, $p.metadata.namespace, $p.metadata.name, .name,
     (.lastState.terminated.reason // "-"), (.lastState.terminated.exitCode // "-")]
  | @tsv' | sort -rn</pre>` } },
    { q: { en: "Run it every 15 minutes in the cluster and alert. What do you need?", he: "להריץ את זה כל 15 דקות בתוך ה-cluster ולהתריע. מה צריך?" },
      a: { en: "A CronJob with a ServiceAccount bound to a ClusterRole that can only get/list pods, the script in a small image, and an alert on non-zero exit (or post to Slack/PagerDuty from the script). Remember restartCount is cumulative: compare with the previous run (store it in a ConfigMap) or alert on the rate, which is what kube-state-metrics + Prometheus does better: increase(kube_pod_container_status_restarts_total[15m]) > 2.", he: "CronJob עם ServiceAccount שמקושר ל-ClusterRole שיכול רק get/list על pods, הסקריפט ב-image קטן, והתראה על קוד יציאה שאינו 0 (או שליחה ל-Slack/PagerDuty מתוך הסקריפט). תזכור ש-restartCount מצטבר: משווים לריצה הקודמת (שומרים ב-ConfigMap) או מתריעים על הקצב, ואת זה kube-state-metrics עם Prometheus עושים טוב יותר: increase(kube_pod_container_status_restarts_total[15m]) > 2." } },
    { q: { en: "Do it with the kubernetes Python client instead of piping kubectl.", he: "תעשה את זה עם ה-client של kubernetes ל-Python במקום pipe מ-kubectl." },
      a: { en: "config.load_incluster_config() (or load_kube_config() locally), then CoreV1Api().list_pod_for_all_namespaces(limit=500) and page with _continue on big clusters. The objects are typed (pod.status.container_statuses, cs.last_state.terminated.exit_code), so the None checks remain.", he: "config.load_incluster_config() (או load_kube_config() מקומית), ואז CoreV1Api().list_pod_for_all_namespaces(limit=500), ועוברים בין עמודים עם _continue ב-clusters גדולים. האובייקטים מוגדרים כ-typed (pod.status.container_statuses, cs.last_state.terminated.exit_code), אז הבדיקות ל-None נשארות." } }
  ]
});

/* ------------------------------------------------------------------ */
/* Glossary                                                            */
/* ------------------------------------------------------------------ */
[
  ["OCSF", "architecture", "Open Cybersecurity Schema Framework: an open, vendor-neutral schema for security events (classes like Process Activity, Authentication, Network Activity) so one detection works across sources.", "Open Cybersecurity Schema Framework: סכמה פתוחה שלא תלויה ב-vendor לאירועי אבטחה (מחלקות כמו Process Activity, Authentication, Network Activity), כדי שזיהוי אחד יעבוד על כל המקורות.", "sec-detection-platform", ["Open Cybersecurity Schema Framework"]],
  ["Sigma", "architecture", "A generic YAML format for log-based detection rules; converters turn a Sigma rule into the query language of a specific SIEM or search backend.", "פורמט YAML גנרי לחוקי זיהוי על לוגים; converters מתרגמים חוק Sigma לשפת השאילתות של SIEM או backend חיפוש מסוים.", "sec-detection-platform", ["Sigma rule", "Sigma rules"]],
  ["SIEM", "architecture", "Security Information and Event Management: collects, normalizes, stores and correlates security logs from many sources to detect and investigate threats.", "Security Information and Event Management: אוסף, מנרמל, שומר ומצליב לוגים של אבטחה מהרבה מקורות כדי לזהות ולחקור איומים.", "sec-detection-platform", []],
  ["XDR", "architecture", "Extended Detection and Response: detection and response across endpoints, cloud, identity and network telemetry in one platform, usually with built-in response actions.", "Extended Detection and Response: זיהוי ותגובה על טלמטריה של endpoints, ענן, זהויות ורשת בפלטפורמה אחת, בדרך כלל עם פעולות תגובה מובנות.", "sec-detection-platform", []],
  ["SOAR", "architecture", "Security Orchestration, Automation and Response: runs playbooks on alerts (enrich, ticket, isolate a host, disable a user), automatically or with an analyst's approval.", "Security Orchestration, Automation and Response: מריץ playbooks על התראות (העשרה, ticket, בידוד מחשב, נטרול משתמש), אוטומטית או באישור של אנליסט.", "sec-detection-platform", []],
  ["Detection as code", "architecture", "Managing detection rules like software: in Git, reviewed in PRs, unit-tested with sample events, replayed against history and deployed by CI.", "ניהול חוקי זיהוי כמו תוכנה: ב-Git, עם review ב-PRs, בדיקות עם אירועי דוגמה, replay מול היסטוריה ו-deploy דרך CI.", "sec-detection-platform", ["detections as code"]]
].forEach(function (g) {
  var t = { term: g[0], track: g[1], def: { en: g[2], he: g[3] }, lesson: g[4] };
  if (g[5].length) t.aliases = g[5];
  INFRA.glossary.push(t);
});
