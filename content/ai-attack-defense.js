/* How attackers work with AI, how vulnerabilities are found, researched and fixed, and how security models are trained. Written for defenders. */
window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };
INFRA.visuals = INFRA.visuals || {};
INFRA.paths = INFRA.paths || [];
(function () {
const b = (en, he) => ({ en, he });
const pre = (s) => "<pre>" + s.trim().replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;") + "</pre>";
const sec = (hEn, hHe, en, he) => ({ h: b(hEn, hHe), body: b(en, he) });
const V = (id, ...list) => { INFRA.visuals[id] = (INFRA.visuals[id] || []).concat(list); };
const G = (term, track, lesson, en, he, aliases) => INFRA.glossary.push({ term, track, lesson, def: b(en, he), ...(aliases ? { aliases } : {}) });

// ------------------------------------------------------------------ 1. how attackers work with AI
const AT_KQL = pre(`
// Defender XDR / Sentinel: four different "who am I, where am I" tools within two minutes
let recon = dynamic(["whoami.exe","nltest.exe","net.exe","ipconfig.exe","systeminfo.exe","tasklist.exe","quser.exe"]);
DeviceProcessEvents
| where Timestamp > ago(1d) and FileName in~ (recon)
| summarize Tools = dcount(FileName), Commands = count(), First = min(Timestamp)
    by DeviceName, AccountName, bin(Timestamp, 2m)
| where Tools >= 4
| order by Commands desc
`);
INFRA.lessons.push({
  id: "sec-ai-attackers", track: "security", order: 13.2, icon: "🕵️", level: 2, minutes: 15,
  title: b("How Attackers Work with AI, and Where a Defender Can Still Stop Them", "איך תוקפים עובדים עם AI, ואיפה מגן עדיין יכול לעצור אותם"),
  tldr: b("The steps of an attack are the old ones. What changed is who does the work: a person picks the target and approves, and AI agents run reconnaissance, write tools and sort the stolen data, faster than a team could. So defend against speed and volume: close the known holes sooner, detect behaviour and not files, plant traps, and let containment of obvious cases run without waiting for a person.",
          "השלבים של תקיפה הם אותם שלבים ישנים. מה שהשתנה הוא מי עושה את העבודה: אדם בוחר מטרה ומאשר, וסוכני AI עושים reconnaissance, כותבים כלים וממיינים את המידע שנגנב, מהר יותר מצוות שלם. לכן מתגוננים מול מהירות ונפח: סוגרים מוקדם יותר חורים ידועים, מזהים התנהגות ולא קבצים, שותלים מלכודות, ונותנים לבידוד של מקרים ברורים לרוץ בלי לחכות לאדם."),
  intro: b(`<p>An alert at 02:10: one user ran eleven different commands on a server in forty seconds. The analyst's first thought is "a script". But the commands aren't a fixed list. Each one follows from the output of the one before, like a person who is thinking, only much faster.</p>
<p>Reports from 2025 and 2026 describe exactly this. In this lesson we follow such a campaign from start to end, at the level a defender needs: what the AI does, what the person still does, and which points in the chain are the easiest to break. There are no attack instructions here, and you don't need any to defend well.</p>`,
    `<p>התראה ב-02:10: משתמש אחד הריץ על שרת אחת עשרה פקודות שונות בארבעים שניות. המחשבה הראשונה של האנליסט היא "סקריפט". אבל אלה לא פקודות מרשימה קבועה. כל אחת נובעת מהפלט של הקודמת, כמו אדם שחושב, רק הרבה יותר מהר.</p>
<p>דוחות מ-2025 ומ-2026 מתארים בדיוק את זה. בשיעור הזה נעקוב אחרי קמפיין כזה מההתחלה ועד הסוף, ברמה שמגן צריך: מה ה-AI עושה, מה האדם עדיין עושה, ואילו נקודות בשרשרת הכי קל לשבור. אין כאן הוראות תקיפה, וגם לא צריך אותן כדי להגן היטב.</p>`),
  analogy: b("A burglar who used to check one street a night now sends a hundred tireless helpers to try every door in the city and report back. The locks are the same locks and the open window is the same open window. But \"nobody will notice our back door for a month\" is no longer true, and a guard who comes round once an hour is too slow.",
             "פורץ שפעם בדק רחוב אחד בלילה שולח עכשיו מאה עוזרים שלא מתעייפים, שמנסים כל דלת בעיר ומדווחים לו. המנעולים הם אותם מנעולים, והחלון הפתוח הוא אותו חלון פתוח. אבל \"אף אחד לא ישים לב לדלת האחורית שלנו חודש\" כבר לא נכון, ושומר שעובר פעם בשעה איטי מדי."),
  sections: [
    sec("From a chatbot to an operator", "מצ'אטבוט למפעיל",
      `<p>The use of AI by attackers grew in three steps, and all three exist side by side today:</p>
<table><tr><th>Step</th><th>What the AI does</th><th>What the person does</th></tr>
<tr><td>Assistant</td><td>Writes a convincing email, translates, explains an error, fixes a script</td><td>Everything else</td></tr>
<tr><td>Orchestrated agents</td><td>A lead agent splits the work, subagents run scanners and tools, results are saved in a project memory</td><td>Chooses targets, approves the important steps</td></tr>
<tr><td>AI inside the malware or the pipeline</td><td>Changes the tool when it is detected, runs around the clock</td><td>Checks from time to time</td></tr></table>
<p>The middle step became public in November 2025. Anthropic reported an espionage campaign against about thirty organisations in which AI did 80-90% of the work, with perhaps 4-6 decision points for a person in each intrusion. At its peak it made thousands of requests, often several in a second. A few of the targets were actually breached.</p>
<p>In its September 2026 report the company wrote that this way of working had spread to every class of attacker it investigated, from state services to individuals. The conclusion for an investigator is uncomfortable: <strong>a sophisticated attack no longer proves a sophisticated attacker</strong>.</p>
<p>What do these agents do all day?</p>`,
      `<p>השימוש של תוקפים ב-AI גדל בשלושה שלבים, ושלושתם קיימים היום זה לצד זה:</p>
<table><tr><th>שלב</th><th>מה ה-AI עושה</th><th>מה האדם עושה</th></tr>
<tr><td>עוזר</td><td>כותב מייל משכנע, מתרגם, מסביר שגיאה, מתקן סקריפט</td><td>את כל השאר</td></tr>
<tr><td>סוכנים מתוזמרים</td><td>סוכן ראשי מחלק את העבודה, subagents מריצים סורקים וכלים, והתוצאות נשמרות בזיכרון של הפרויקט</td><td>בוחר מטרות, מאשר את הצעדים החשובים</td></tr>
<tr><td>AI בתוך ה-malware או ה-pipeline</td><td>משנה את הכלי כשמזהים אותו, רץ מסביב לשעון</td><td>בודק מדי פעם</td></tr></table>
<p>השלב האמצעי נחשף לציבור בנובמבר 2025. חברת Anthropic דיווחה על קמפיין ריגול נגד בערך שלושים ארגונים, שבו AI עשה 80-90% מהעבודה, עם אולי 4-6 נקודות החלטה של אדם בכל חדירה. בשיא הוא שלח אלפי בקשות, לעיתים קרובות כמה בשנייה. לחלק קטן מהמטרות הוא באמת פרץ.</p>
<p>בדוח של ספטמבר 2026 כתבה החברה שדרך העבודה הזאת התפשטה לכל סוגי התוקפים שהיא חקרה, משירותי מדינה ועד יחידים. המסקנה לא נוחה למי שחוקר: <strong>תקיפה מתוחכמת כבר לא מוכיחה שהתוקף מתוחכם</strong>.</p>
<p>מה הסוכנים האלה עושים כל היום?</p>`),
    sec("The same kill chain, step by step", "אותה kill chain, שלב אחרי שלב",
      `<p>They go through the same stages as in any intrusion. For each stage ask two questions: what got cheaper for the attacker, and what do I still see? The last column is where you work:</p>
<table><tr><th>Stage</th><th>What AI adds</th><th>What still gives it away or stops it</th></tr>
<tr><td>Reconnaissance</td><td>Maps everything you expose, all the time, and matches it to known vulnerabilities</td><td>Expose less. Find your forgotten server before they do</td></tr>
<tr><td>Entry by people</td><td>Personal phishing in perfect Hebrew, a cloned voice</td><td>Passkeys: there is no code to hand over. A call back to a known number</td></tr>
<tr><td>Entry by a vulnerability</td><td>From a published patch to a working exploit in hours, and a search for unknown ones</td><td>Fast patching at the edge, a WAF rule meanwhile, segmentation behind it</td></tr>
<tr><td>Inside: looking around, moving</td><td>Reads every output and decides on the next command in seconds</td><td>Pace and variety of commands; use of an identity in unusual places; honeytokens</td></tr>
<tr><td>Data theft</td><td>Sorts gigabytes and finds what's valuable</td><td>Limits on outgoing traffic; unusual queries and downloads</td></tr>
<tr><td>Staying hidden</td><td>Rebuilds a tool automatically when a product detects it</td><td>Detection of behaviour. A new file does the same things</td></tr></table>
<p>The last row comes from a real case in the September report: the workflow rebuilt and redeployed the toolkit whenever security products caught it. A blocklist of hashes loses to that by design. A rule that says "Office shouldn't start PowerShell" doesn't care how many times the file was rebuilt.</p>
<p>Unknown vulnerabilities are part of this too. In May 2026 Google reported, for the first time, an attacker with a zero-day exploit that it believes was developed with AI. It may have been stopped before the planned mass use. How such research works, on the good side, is <a href="#/lesson/sec-ai-vuln-research">the next lesson</a>.</p>
<p>It sounds as if the machine can't lose. It can.</p>`,
      `<p>הם עוברים את אותם שלבים כמו בכל חדירה. בכל שלב שאל שתי שאלות: מה נעשה זול יותר לתוקף, ומה אני עדיין רואה? בעמודה האחרונה נמצאת העבודה שלך:</p>
<table><tr><th>שלב</th><th>מה AI מוסיף</th><th>מה עדיין חושף או עוצר</th></tr>
<tr><td>Reconnaissance</td><td>ממפה כל הזמן את כל מה שאתה חושף, ומתאים אותו לחולשות ידועות</td><td>לחשוף פחות. למצוא את השרת הנשכח שלך לפניהם</td></tr>
<tr><td>כניסה דרך אנשים</td><td>phishing אישי בעברית מושלמת, קול משוכפל</td><td>passkeys: אין קוד שאפשר למסור. שיחה חוזרת למספר מוכר</td></tr>
<tr><td>כניסה דרך חולשה</td><td>מ-patch שפורסם ועד exploit עובד בתוך שעות, וחיפוש של חולשות לא ידועות</td><td>patch מהיר בקצה הרשת, כלל WAF בינתיים, ו-segmentation מאחוריו</td></tr>
<tr><td>בפנים: להסתכל סביב, לזוז</td><td>קורא כל פלט ומחליט על הפקודה הבאה תוך שניות</td><td>קצב ומגוון של פקודות, שימוש בזהות במקומות חריגים, honeytokens</td></tr>
<tr><td>גניבת מידע</td><td>ממיין גיגה-בייטים ומוצא מה שווה כסף</td><td>הגבלת תעבורה יוצאת, שאילתות והורדות חריגות</td></tr>
<tr><td>להישאר מוסתר</td><td>בונה את הכלי מחדש אוטומטית כשמוצר מזהה אותו</td><td>זיהוי התנהגות. קובץ חדש עושה את אותם דברים</td></tr></table>
<p>השורה האחרונה באה ממקרה אמיתי בדוח של ספטמבר: ה-workflow בנה והפיץ מחדש את הכלים בכל פעם שמוצרי אבטחה תפסו אותם. רשימת hashes חסומים מפסידה לזה מראש. לכלל שאומר "Office לא אמור להפעיל PowerShell" לא אכפת כמה פעמים בנו את הקובץ מחדש.</p>
<p>גם חולשות לא ידועות הן חלק מהסיפור. במאי 2026 Google דיווחה בפעם הראשונה על תוקף עם exploit ל-zero-day שלהערכתה פותח בעזרת AI. ייתכן שהוא נעצר לפני השימוש ההמוני שתוכנן. איך מחקר כזה נראה, בצד הטוב, תראה <a href="#/lesson/sec-ai-vuln-research">בשיעור הבא</a>.</p>
<p>זה נשמע כאילו המכונה לא יכולה להפסיד. היא יכולה.</p>`),
    sec("What an AI attacker is bad at", "במה תוקף עם AI גרוע",
      `<p>The same report that described the 80-90% also described the failures: the model invented passwords that didn't exist, and announced secrets that turned out to be public information. An agent believes what it reads, and this is a gift to a defender.</p>
<ul><li><strong>It walks into traps.</strong> A <strong>honeytoken</strong> is a fake key or password that nobody has a reason to touch. A person may smell a trap. An agent that was told to try every credential it finds will try it, and you get an alert with almost no false alarms.</li>
<li><strong>It's noisy.</strong> Speed means many commands, many requests and many failures in a short time.</li>
<li><strong>It needs what every attacker needs</strong>: a way in, an identity with permissions, and a way out. Missing one of the three stops a machine just like a person.</li></ul>
<p>Pace is easy to query. This one looks for four different discovery tools by the same user on one machine within two minutes:</p>
${AT_KQL}
<p>The interesting column is <code>Tools</code>. Administrators run one or two of these, login scripts run a fixed set, and an intruder who is getting oriented runs many different ones. Expect some noise from inventory tools in the first week. Exclude those by exact account and machine, never the whole account group.</p>
<p>So detection is possible. Is there also time to respond?</p>`,
      `<p>אותו דוח שתיאר את ה-80-90% תיאר גם את הכישלונות: המודל המציא סיסמאות שלא היו קיימות, והכריז על סודות שהתבררו כמידע ציבורי. סוכן מאמין למה שהוא קורא, וזו מתנה למגן.</p>
<ul><li><strong>הוא נכנס למלכודות.</strong> <strong>Honeytoken</strong> הוא מפתח או סיסמה מזויפים שלאף אחד אין סיבה לגעת בהם. אדם אולי יריח מלכודת. סוכן שקיבל הוראה לנסות כל סיסמה שהוא מוצא ינסה גם אותה, ואתה מקבל התראה כמעט בלי אזעקות שווא.</li>
<li><strong>הוא רועש.</strong> מהירות פירושה הרבה פקודות, הרבה בקשות והרבה כישלונות בזמן קצר.</li>
<li><strong>הוא צריך מה שכל תוקף צריך</strong>: דרך פנימה, זהות עם הרשאות ודרך החוצה. אם חסר אחד מהשלושה, המכונה נעצרת בדיוק כמו אדם.</li></ul>
<p>קצב קל לבדוק בשאילתה. השאילתה הזאת מחפשת ארבעה כלי גילוי שונים של אותו משתמש, על מכונה אחת, בתוך שתי דקות:</p>
${AT_KQL}
<p>העמודה המעניינת היא <code>Tools</code>. מנהלי מערכת מריצים אחד או שניים מהכלים האלה, סקריפטים של כניסה מריצים קבוצה קבועה, ופורץ שמנסה להתמצא מריץ הרבה כלים שונים. צפה לקצת רעש מכלי inventory בשבוע הראשון. החרג אותם לפי חשבון ומכונה מדויקים, אף פעם לא קבוצת חשבונות שלמה.</p>
<p>אז אפשר לזהות. האם יש גם זמן להגיב?</p>`),
    sec("Defend at the speed of the attack", "להגן בקצב של המתקפה",
      `<p>If an intrusion takes minutes, a process that waits for a person until the morning isn't a control. You don't have to buy an "AI against AI" product to improve that. Here is the order I would work in, cheapest first:</p>
<ol><li><strong>Remove what is found in the first minute</strong>: exposed admin panels, unused public servers, passwords without phishing-resistant MFA.</li>
<li><strong>Shorten the patch time at the edge.</strong> VPNs, firewalls and everything else that faces the internet: days, not a monthly cycle. <a href="#/lesson/sec-vuln-management">KEV and EPSS</a> tell you which ones come first.</li>
<li><strong>Plant five honeytokens</strong>: a cloud key in an old repo, a password in a wiki page, a fake admin account. It takes one afternoon.</li>
<li><strong>Decide in advance what a machine may do alone.</strong> Isolating one laptop, or revoking the sessions of one user after a honeytoken fired, can be undone, so it can be automatic. Shutting down a production cluster can't.</li>
<li><strong>Use AI for the reading.</strong> Summaries of alerts and draft queries, with read-only access (<a href="#/lesson/ai-for-security">how to do it safely</a>).</li></ol>
<blockquote>⚠️ Production tip: your own agents are now part of the attack surface. The attackers in the 2025 case worked through a legitimate coding agent that they had tricked, and other actors used stolen API keys. Give agents their own identity, log what they run, and rotate a leaked LLM key as fast as a cloud key.</blockquote>
<p>Back to 02:10. Eleven commands in forty seconds, each reacting to the last: the query above would raise it. If the user had also touched a planted key, the machine would be isolated at 02:11, and the analyst would begin with a contained incident. The attacker had AI. What decided was preparation that needed none.</p>`,
      `<p>אם חדירה לוקחת דקות, תהליך שמחכה לאדם עד הבוקר הוא לא בקרה. לא צריך לקנות מוצר של "AI נגד AI" כדי לשפר את זה. זה הסדר המומלץ, מהזול ליקר:</p>
<ol><li><strong>להסיר את מה שמוצאים בדקה הראשונה</strong>: פאנלים של admin שחשופים, שרתים ציבוריים שאף אחד לא משתמש בהם, סיסמאות בלי MFA שעמיד ל-phishing.</li>
<li><strong>לקצר את זמן ה-patch בקצה הרשת.</strong> VPN, firewall וכל מה שפונה לאינטרנט: ימים, לא מחזור חודשי. <a href="#/lesson/sec-vuln-management">KEV ו-EPSS</a> אומרים לך מה קודם.</li>
<li><strong>לשתול חמישה honeytokens</strong>: מפתח ענן ב-repo ישן, סיסמה בדף wiki, חשבון admin מזויף. זה לוקח אחר צהריים אחד.</li>
<li><strong>להחליט מראש מה מותר למכונה לעשות לבד.</strong> את הבידוד של לפטופ אחד, או ניתוק ה-sessions של משתמש אחד אחרי ש-honeytoken הופעל, אפשר לבטל, ולכן זה יכול להיות אוטומטי. כיבוי של cluster בייצור לא.</li>
<li><strong>להשתמש ב-AI בשביל הקריאה.</strong> סיכומי התראות וטיוטות של שאילתות, עם גישה לקריאה בלבד (<a href="#/lesson/ai-for-security">איך עושים את זה בבטחה</a>).</li></ol>
<blockquote>⚠️ טיפ לפרודקשן: הסוכנים שלך הם עכשיו חלק משטח התקיפה. התוקפים במקרה של 2025 עבדו דרך coding agent לגיטימי שהם הצליחו להטעות, ותוקפים אחרים השתמשו במפתחות API גנובים. תן לסוכנים זהות משלהם, רשום מה הם מריצים, והחלף מפתח LLM שדלף מהר כמו מפתח ענן.</blockquote>
<p>בחזרה ל-02:10. אחת עשרה פקודות בארבעים שניות, כל אחת מגיבה לקודמת: השאילתה למעלה הייתה מעלה את זה. אם המשתמש היה נוגע גם במפתח שנשתל, המכונה הייתה מבודדת ב-02:11, והאנליסט היה מתחיל מאירוע שכבר נבלם. לתוקף היה AI. מה שהכריע הוא הכנה שלא דרשה אותו.</p>`)
  ],
  handsOn: [
    { cmd: "curl -s 'https://crt.sh/?q=%25.YOUR-DOMAIN&output=json' | python -c \"import json,sys; print(*sorted({n for r in json.load(sys.stdin) for n in r['name_value'].split()}), sep='\\n')\"", what: b("See your own company as reconnaissance sees it: every hostname that ever got a public certificate. Use a domain that you own.", "לראות את החברה שלך כמו שרואים אותה ב-reconnaissance: כל hostname שקיבל פעם תעודה ציבורית. השתמש בדומיין שבבעלותך.") },
    { cmd: "aws iam create-user --user-name backup-legacy && aws iam create-access-key --user-name backup-legacy", what: b("A honeytoken: a user with no permissions at all. Put the key in an old internal repo, and alert on any CloudTrail event with this user name.", "honeytoken: משתמש בלי שום הרשאות. שים את המפתח ב-repo פנימי ישן, והתרע על כל אירוע ב-CloudTrail עם שם המשתמש הזה.") }
  ],
  mnemonic: b("Same steps, faster feet. Close doors early, watch behaviour, plant traps.", "אותם צעדים, רגליים מהירות יותר. סגור דלתות מוקדם, עקוב אחרי התנהגות, שתול מלכודות."),
  pitfalls: [
    b("<strong>Teaching people to look for spelling mistakes.</strong> That signal is gone. Teach them to check through another channel, and give them passkeys.", "<strong>ללמד אנשים לחפש שגיאות כתיב.</strong> הסימן הזה נעלם. למד אותם לאמת בערוץ אחר, ותן להם passkeys."),
    b("<strong>Counting on hashes and IP lists.</strong> Tools are rebuilt automatically. Lists still remove the cheap attacks, and shouldn't be the only layer.", "<strong>להסתמך על hashes ורשימות IP.</strong> כלים נבנים מחדש אוטומטית. רשימות עדיין מסירות את המתקפות הזולות, אבל הן לא יכולות להיות השכבה היחידה."),
    b("<strong>Believing that everything is now automatic.</strong> Models also invent findings, and people still choose targets. Read the original report before you change a strategy.", "<strong>להאמין שעכשיו הכול אוטומטי.</strong> מודלים גם ממציאים ממצאים, ואנשים עדיין בוחרים מטרות. קרא את הדוח המקורי לפני שאתה משנה אסטרטגיה.")
  ],
  interview: [
    { q: b("How does AI change your threat model?", "איך AI משנה את ה-threat model שלך?"), a: b("Mostly speed, volume and who is capable, less the techniques. So I check every control that relied on the attacker being slow or few: monthly patching at the edge, SMS codes, alerts that wait for the morning. I move detection to behaviour, add honeytokens, and allow automatic containment for actions that can be undone. I also add our own agents and their keys to the model.", "בעיקר מהירות, נפח ומי בכלל מסוגל, ופחות את הטכניקות. לכן בודקים כל בקרה שהסתמכה על כך שהתוקף איטי או לבד: patch חודשי בקצה הרשת, קודים ב-SMS, התראות שמחכות לבוקר. מעבירים את הזיהוי להתנהגות, מוסיפים honeytokens, ומאפשרים בידוד אוטומטי בפעולות שאפשר לבטל. מוסיפים ל-model גם את הסוכנים שלנו ואת המפתחות שלהם.") },
    { q: b("How would you notice that an agent, and not a person, is inside?", "איך היית שם לב שבפנים יש סוכן ולא אדם?"), a: b("No single sign proves it. I'd look at the pace between commands, many different commands that depend on each other, long activity with no breaks, many identical sessions in parallel, and use of invented account names. But the response is the same as for a person, so I wouldn't delay containment in order to decide.", "אין סימן אחד שמוכיח את זה. מסתכלים על הקצב בין פקודות, על הרבה פקודות שונות שתלויות זו בזו, על פעילות ארוכה בלי הפסקות, על הרבה sessions זהים במקביל, ועל שימוש בשמות חשבונות מומצאים. אבל התגובה זהה לתגובה מול אדם, ולכן לא מעכבים את הבידוד כדי להחליט.") }
  ],
  quiz: [
    { q: b("In the 2025 campaign AI did 80-90% of the work. What was left to people?", "בקמפיין של 2025 AI עשה 80-90% מהעבודה. מה נשאר לאנשים?"), options: [b("Writing every exploit", "לכתוב כל exploit"), b("Choosing targets and approving key steps", "לבחור מטרות ולאשר צעדים מרכזיים"), b("Nothing", "כלום"), b("Running the scanners", "להריץ את הסורקים")], answer: 1, explain: b("About 4-6 decision points in each intrusion.", "בערך 4-6 נקודות החלטה בכל חדירה.") },
    { q: b("The attacker's tool is rebuilt whenever it's detected. Which detection survives?", "הכלי של התוקף נבנה מחדש בכל פעם שמזהים אותו. איזה זיהוי שורד?"), options: [b("A list of file hashes", "רשימת hashes של קבצים"), b("The file name", "שם הקובץ"), b("A rule on what the process does", "כלל על מה שה-process עושה"), b("The date of compilation", "תאריך הקומפילציה")], answer: 2, explain: b("The file changes, the goal doesn't, so the behaviour stays.", "הקובץ משתנה והמטרה לא, ולכן ההתנהגות נשארת.") },
    { q: b("Which action is suitable for running automatically at 02:10?", "איזו פעולה מתאימה לריצה אוטומטית ב-02:10?"), options: [b("Isolate one laptop after a honeytoken fired", "לבודד לפטופ אחד אחרי ש-honeytoken הופעל"), b("Delete the production database", "למחוק את ה-database של הייצור"), b("Block every user in the company", "לחסום את כל המשתמשים בחברה"), b("Close the alert", "לסגור את ההתראה")], answer: 0, explain: b("A strong signal, a small blast radius and an action that can be undone.", "סימן חזק, השפעה קטנה ופעולה שאפשר לבטל.") }
  ],
  related: ["ai-for-security", "sec-ai-vuln-research", "sec-threat-intel", "sec-identity-attacks", "aisec-agentic-top10"]
});
V("sec-ai-attackers", {
  kind: "scene", h: 350, after: 3,
  t: b("An agent-driven intrusion, and where it breaks", "חדירה שסוכן מריץ, ואיפה היא נשברת"),
  nodes: { h: [95, 65, b("Operator", "מפעיל"), b("picks, approves", "בוחר, מאשר"), { w: 150, h: 52 }], a: [330, 65, b("Lead agent", "סוכן ראשי"), b("splits the work", "מחלק עבודה"), { w: 160, h: 52 }], s: [330, 180, "Subagents", b("run tools", "מריצים כלים"), { w: 150, h: 52 }], e: [610, 65, b("Exposed server", "שרת חשוף"), "", { w: 160 }], i: [610, 180, b("Internal network", "רשת פנימית"), "", { w: 170 }], t: [610, 295, "Honeytoken", b("a fake key", "מפתח מזויף"), { w: 160, h: 52 }], d: [330, 295, b("Defender", "מגן"), b("asleep", "ישן"), { w: 150, h: 52 }] },
  links: [["h", "a"], ["a", "s"], ["s", "e"], ["s", "i"], ["s", "t"], ["t", "d"], ["d", "i"]],
  steps: [
    { go: "h>a>s", say: b("The operator gives a target. The lead agent breaks it into tasks.", "המפעיל נותן מטרה. הסוכן הראשי מפרק אותה למשימות.") },
    { go: "s>e>s", say: b("Subagents test everything that is exposed. An unpatched server lets them in. This is the first place to stop them.", "ה-subagents בודקים כל מה שחשוף. שרת בלי patch מכניס אותם. זה המקום הראשון לעצור אותם."), hot: ["e"] },
    { go: ["s>i", "s>i"], say: b("Inside, every output leads to the next command within seconds. The pace itself is a signal.", "בפנים, כל פלט מוביל לפקודה הבאה תוך שניות. הקצב עצמו הוא סימן."), pkt: "11 commands / 40 s" },
    { go: "s>t>d", say: b("The agent finds a key and tries it, as it was told. Nobody else had a reason to.", "הסוכן מוצא מפתח ומנסה אותו, כמו שהורו לו. לאף אחד אחר לא הייתה סיבה."), hot: ["t"], set: { d: b("alert!", "התראה!") } },
    { go: "d>i", say: b("Containment that was decided in advance isolates the machine. The agent keeps planning, with nothing left to reach.", "בידוד שהוחלט עליו מראש מנתק את המכונה. הסוכן ממשיך לתכנן, ואין לו לאן להגיע."), dead: ["s"] }
  ]
});

// ------------------------------------------------------------------ 2. vulnerability research
const VR_PY = pre(`
import random

MEMORY_NEXT_DOOR = b"session=7f3a"               # belongs to another user

def echo(claimed_length, payload):               # "send my text back, it is N bytes long"
    memory = payload + MEMORY_NEXT_DOOR
    return memory[:claimed_length]               # BUG: believes the client's number

def fuzz(target, tries=1000):
    random.seed(7)
    for n in range(1, tries + 1):
        payload = bytes(random.choices(b"abc", k=random.randint(0, 6)))
        claimed = random.randint(0, 10)
        reply = target(claimed, payload)
        if reply != payload[:len(reply)]:        # the rule that must always hold
            return f"try {n}: echo({claimed}, {payload}) -> {reply}"
    return f"{tries} tries, the rule held"

def echo_fixed(claimed_length, payload):
    if claimed_length > len(payload):            # the root cause: check before using it
        return b""
    return echo(claimed_length, payload)

print("before:", fuzz(echo))
print("after: ", fuzz(echo_fixed))
`);
const VR_OUT = pre(`
before: try 2: echo(8, b'') -> b'session='
after:  1000 tries, the rule held
`);
const VR_REP = pre(`
Title      echo() returns memory of other users when claimed_length > len(payload)
Affected   versions 2.0 - 2.4.1, in the default configuration
Reach      any client, before login, over the network
Reproduce  echo(8, b"")   ->   returns b"session=" (8 bytes that were never sent)
Impact     confidentiality: session ids of other users
Cause      echo.py:7 uses the client's length without comparing it to the payload
Fix        reject the request when claimed_length > len(payload); test attached
Checked by a person, on version 2.4.1, in a local lab. An AI tool helped to find it.
`);
INFRA.lessons.push({
  id: "sec-ai-vuln-research", track: "security", order: 13.4, icon: "🔎", level: 3, minutes: 18,
  title: b("Finding, Researching and Fixing Vulnerabilities, with AI in the Loop", "למצוא, לחקור ולתקן חולשות, כש-AI הוא חלק מהתהליך"),
  tldr: b("Research on a vulnerability is a loop: map the entry points, guess where a rule breaks, prove it in a lab, find the root cause, fix it with a test, and search for its relatives. AI made the guessing cheap. Proof, honest severity, a good fix and coordination with maintainers are now the slow part, and that's where a professional is measured.",
          "מחקר של חולשה הוא לולאה: ממפים כניסות, מנחשים איפה כלל נשבר, מוכיחים במעבדה, מוצאים את שורש הבעיה, מתקנים עם בדיקה, ומחפשים את הקרובים שלה. AI הוזיל את הניחוש. ההוכחה, דירוג ישר של החומרה, תיקון טוב ותיאום עם ה-maintainers הם עכשיו החלק האיטי, ושם נמדד איש מקצוע."),
  intro: b(`<p>On Monday morning a developer brings you 140 findings. "I let the AI go over our code during the night". Some say Critical. One describes a function that doesn't exist. Somewhere in the middle, perhaps, is a real hole that could empty your user table.</p>
<p>How do you know which one? This lesson goes through the work of a vulnerability researcher, with a small bug that we'll find, prove and fix together. Then it shows where AI helps, where it wastes your time, and how to report a problem in somebody else's code. One rule comes before everything: test only what you own or have written permission to test.</p>`,
    `<p>ביום ראשון בבוקר מפתח מביא לך 140 ממצאים. "נתתי ל-AI לעבור על הקוד שלנו בלילה". על חלק כתוב Critical. אחד מתאר פונקציה שלא קיימת. אולי איפשהו באמצע יש חור אמיתי שיכול לרוקן את טבלת המשתמשים.</p>
<p>איך יודעים איזה? השיעור הזה עובר על העבודה של חוקר חולשות, עם באג קטן שנמצא, נוכיח ונתקן יחד. אחר כך נראה איפה AI עוזר, איפה הוא מבזבז לך זמן, ואיך מדווחים על בעיה בקוד של מישהו אחר. כלל אחד קודם לכול: בודקים רק מה ששייך לך, או מה שיש לך אישור בכתב לבדוק.</p>`),
  analogy: b("A doctor. Symptoms are cheap, and today a machine can list a hundred possible illnesses in a minute. The profession is in what follows: a test that proves which one it is, finding the cause and not only lowering the fever, checking the rest of the family, and telling the patient in a way that lets them act.",
             "רופא. סימפטומים הם זולים, והיום מכונה יכולה לרשום מאה מחלות אפשריות בדקה. המקצוע נמצא במה שבא אחר כך: בדיקה שמוכיחה איזו מהן זו, מציאת הגורם ולא רק הורדת החום, בדיקה של שאר המשפחה, והסבר לחולה שמאפשר לו לפעול."),
  sections: [
    sec("Where do holes hide?", "איפה מתחבאים חורים?",
      `<p>Almost every vulnerability is a place where the code <strong>trusts something that an outsider controls</strong>. So researchers don't read a million lines from top to bottom. They look for where data from outside comes in, and follow it to a place where it can do damage. The names are <strong>source</strong> and <strong>sink</strong>:</p>
<table><tr><th>From outside (source)</th><th>Arrives at (sink)</th><th>Without a check you get</th></tr>
<tr><td>A form field</td><td>An SQL string</td><td>SQL injection</td></tr>
<tr><td>An id in the URL</td><td>A query with no check of ownership</td><td>Broken access control: another user's invoice</td></tr>
<tr><td>A URL to fetch</td><td>The server's HTTP client</td><td>SSRF: a way into the internal network</td></tr>
<tr><td>A length in a packet</td><td>A read or copy from memory</td><td>Memory leak or corruption</td></tr>
<tr><td>A document or email</td><td>An LLM with tools</td><td>Prompt injection</td></tr></table>
<p>Before looking at code, write three lines: who may send data here, what the code assumes about it, and what must <em>never</em> happen. The third line is the useful one. "A user never receives bytes that they didn't send" is a rule that a machine can check.</p>
<p>Let's have a machine check it.</p>`,
      `<p>כמעט כל חולשה היא מקום שבו הקוד <strong>סומך על משהו שמישהו מבחוץ שולט בו</strong>. לכן חוקרים לא קוראים מיליון שורות מההתחלה ועד הסוף. הם מחפשים איפה נתונים נכנסים מבחוץ, ועוקבים אחריהם עד למקום שבו הם יכולים לגרום נזק. השמות הם <strong>source</strong> ו-<strong>sink</strong>:</p>
<table><tr><th>מבחוץ (source)</th><th>מגיע אל (sink)</th><th>ובלי בדיקה מקבלים</th></tr>
<tr><td>שדה בטופס</td><td>מחרוזת SQL</td><td>SQL injection</td></tr>
<tr><td>מזהה ב-URL</td><td>שאילתה בלי בדיקת בעלות</td><td>Broken access control: חשבונית של משתמש אחר</td></tr>
<tr><td>כתובת URL להורדה</td><td>ה-HTTP client של השרת</td><td>SSRF: דרך אל הרשת הפנימית</td></tr>
<tr><td>אורך שכתוב ב-packet</td><td>קריאה או העתקה מהזיכרון</td><td>דליפה או השחתה של זיכרון</td></tr>
<tr><td>מסמך או מייל</td><td>LLM עם tools</td><td>Prompt injection</td></tr></table>
<p>לפני שמסתכלים על קוד, כתוב שלוש שורות: מי יכול לשלוח לכאן נתונים, מה הקוד מניח עליהם, ומה אסור <em>לעולם</em> שיקרה. השורה השלישית היא המועילה. "משתמש אף פעם לא מקבל bytes שהוא לא שלח" זה כלל שמכונה יכולה לבדוק.</p>
<p>אז ניתן למכונה לבדוק אותו.</p>`),
    sec("Find it, prove it, fix it: one small bug", "למצוא, להוכיח, לתקן: באג אחד קטן",
      `<p><strong>Fuzzing</strong> means sending a great many random inputs and checking after each one that the rule still holds. The function below repeats a user's text. The user also says how long the text is, and that is the mistake. It's a toy version of Heartbleed, the OpenSSL bug from 2014. Try to spot the problem, then look at the output:</p>
${VR_PY}
${VR_OUT}
<p>The second try already broke the rule: an empty text with a claimed length of 8 came back with <code>session=</code>, which belongs to someone else. Four things happened in this short program, and they are the whole method:</p>
<ol><li><strong>Proof.</strong> One input that breaks the rule every time. Without it there's only an opinion.</li>
<li><strong>Smallest case.</strong> <code>echo(8, b"")</code> has nothing in it to argue about. A long input should be cut down until every part of it matters.</li>
<li><strong>Root cause.</strong> The fix isn't "filter the word session" and isn't "limit to 7". The code trusted a number that came from the client, so now it compares.</li>
<li><strong>A test that stays.</strong> The same fuzz runs on the fixed version and goes into CI, so the bug can't return quietly.</li></ol>
<p>One more step separates a repair from research: <strong>variant analysis</strong>. Whoever wrote this once probably wrote it again. Search all the code for lengths, ids and paths that come from outside and are used without a check. Real tools do the same with more power: AFL++ and libFuzzer steer the inputs by which code they reached, and CodeQL and Semgrep follow data from source to sink.</p>
<p>So where is AI in this?</p>`,
      `<p><strong>Fuzzing</strong> פירושו לשלוח המון קלטים אקראיים, ולבדוק אחרי כל אחד שהכלל עדיין מתקיים. הפונקציה כאן חוזרת על הטקסט של המשתמש. המשתמש גם אומר מה אורך הטקסט, וזו הטעות. זו גרסת צעצוע של Heartbleed, הבאג ב-OpenSSL מ-2014. נסה למצוא את הבעיה, ואז הסתכל בפלט:</p>
${VR_PY}
${VR_OUT}
<p>כבר הניסיון השני שבר את הכלל: טקסט ריק עם אורך מוצהר של 8 חזר עם <code>session=</code>, ששייך למישהו אחר. בתוכנית הקצרה הזאת קרו ארבעה דברים, והם כל השיטה:</p>
<ol><li><strong>הוכחה.</strong> קלט אחד ששובר את הכלל בכל פעם. בלעדיו יש רק דעה.</li>
<li><strong>המקרה הקטן ביותר.</strong> ב-<code>echo(8, b"")</code> אין על מה להתווכח. קלט ארוך מקצצים עד שכל חלק בו חשוב.</li>
<li><strong>שורש הבעיה.</strong> התיקון הוא לא "לסנן את המילה session" ולא "להגביל ל-7". הקוד סמך על מספר שהגיע מהלקוח, ולכן עכשיו הוא משווה.</li>
<li><strong>בדיקה שנשארת.</strong> אותו fuzz רץ על הגרסה המתוקנת ונכנס ל-CI, כך שהבאג לא יכול לחזור בשקט.</li></ol>
<p>עוד צעד אחד מבדיל בין תיקון למחקר: <strong>variant analysis</strong>. מי שכתב את זה פעם אחת כנראה כתב את זה שוב. חפש בכל הקוד אורכים, מזהים ונתיבים שמגיעים מבחוץ ומשתמשים בהם בלי בדיקה. כלים אמיתיים עושים אותו דבר בכוח רב יותר: AFL++ ו-libFuzzer מכוונים את הקלטים לפי הקוד שהם הגיעו אליו, ו-CodeQL ו-Semgrep עוקבים אחרי נתונים מה-source ל-sink.</p>
<p>ואיפה ה-AI בכל זה?</p>`),
    sec("What AI adds, in numbers", "מה AI מוסיף, במספרים",
      `<p>A fuzzer is fast and understands nothing. A model reads code like a colleague: it understands names, comments and intentions, and can guess that "the refund endpoint forgot to check the owner", which no crash will ever show. The systems that work well combine them: the model suggests, and a tool that can't be persuaded decides.</p>
<p>How well does it work? Two public results are worth knowing. In DARPA's AI Cyber Challenge (August 2025), automatic systems got 54 million lines of code with planted bugs. They found 86% of these and patched 68%, at about $152 per task, and found 18 real ones as well. In May 2026 Anthropic published what became of a model's findings in more than 1,000 open source projects, and the chart after this section shows it.</p>
<p>Read it from the end. After careful checking, 90.6% of the assessed findings were real, which is impressive. But only 62.4% were really high or critical, and the queue for checking was already the problem. On average a fix took two weeks, and some maintainers asked to receive the reports more slowly.</p>
<blockquote>💡 Real world: that's a selected model with a heavy checking process. A general chatbot with "find vulnerabilities in this file" gives you Monday's 140 findings. The difference isn't mainly in the prompt. It's in whether something has to <em>run</em> before a finding reaches a person.</blockquote>
<p>So give the 140 the same treatment. A finding goes on to a person only if it passes all of these:</p>
<table><tr><th>Gate</th><th>Question</th><th>Who checks</th></tr>
<tr><td>1. Exists</td><td>Is this file, function and version really there?</td><td>A script</td></tr>
<tr><td>2. Reachable</td><td>Can an outsider's data get here, in our configuration?</td><td>AI suggests a path, a person or tool confirms</td></tr>
<tr><td>3. Reproduced</td><td>Is there a test that fails, in an isolated environment?</td><td>AI writes it, the machine runs it</td></tr>
<tr><td>4. New</td><td>Is it already known or fixed?</td><td>A search in issues and CVEs</td></tr>
<tr><td>5. Severity</td><td>What does the attacker really gain?</td><td>A person</td></tr></table>
<p>Usually a handful is left. Now they have to be closed, and not all of them are in your code.</p>`,
      `<p>ל-fuzzer יש מהירות ואין לו שום הבנה. מודל קורא קוד כמו עמית לצוות: הוא מבין שמות, הערות וכוונות, ויכול לנחש ש"ב-endpoint של ההחזרים שכחו לבדוק בעלות", דבר ששום קריסה לא תראה. המערכות שעובדות טוב משלבות: המודל מציע, וכלי שאי אפשר לשכנע מחליט.</p>
<p>כמה טוב זה עובד? שתי תוצאות פומביות שכדאי להכיר. באתגר AI Cyber Challenge של DARPA (אוגוסט 2025) מערכות אוטומטיות קיבלו 54 מיליון שורות קוד עם באגים שתולים. הן מצאו 86% מהם ותיקנו 68%, בעלות של בערך $152 למשימה, ומצאו גם 18 אמיתיים. במאי 2026 פרסמה Anthropic מה עלה בגורל הממצאים של מודל ביותר מ-1,000 פרויקטים של open source, והגרף שאחרי הקטע הזה מראה את זה.</p>
<p>קרא אותו מהסוף. אחרי בדיקה קפדנית, 90.6% מהממצאים שנבדקו היו אמיתיים, וזה מרשים. אבל רק 62.4% היו באמת ברמת high או critical, והתור לבדיקה כבר היה הבעיה. תיקון לקח בממוצע שבועיים, ויש maintainers שביקשו לקבל את הדיווחים לאט יותר.</p>
<blockquote>💡 מהשטח: זה מודל נבחר עם תהליך בדיקה כבד. צ'אטבוט כללי עם "מצא חולשות בקובץ הזה" נותן לך את 140 הממצאים של יום ראשון. ההבדל הוא לא בעיקר ב-prompt. הוא בשאלה אם משהו חייב <em>לרוץ</em> לפני שממצא מגיע לאדם.</blockquote>
<p>אז תן ל-140 את אותו טיפול. ממצא ממשיך לאדם רק אם הוא עובר את כל אלה:</p>
<table><tr><th>שער</th><th>השאלה</th><th>מי בודק</th></tr>
<tr><td>1. קיים</td><td>הקובץ, הפונקציה והגרסה באמת שם?</td><td>סקריפט</td></tr>
<tr><td>2. אפשר להגיע אליו</td><td>נתונים מבחוץ יכולים להגיע לכאן, בקונפיגורציה שלנו?</td><td>AI מציע נתיב, אדם או כלי מאשרים</td></tr>
<tr><td>3. שוחזר</td><td>יש בדיקה שנכשלת, בסביבה מבודדת?</td><td>AI כותב אותה, המכונה מריצה</td></tr>
<tr><td>4. חדש</td><td>האם זה כבר ידוע או תוקן?</td><td>חיפוש ב-issues וב-CVEs</td></tr>
<tr><td>5. חומרה</td><td>מה התוקף באמת מרוויח?</td><td>אדם</td></tr></table>
<p>בדרך כלל נשאר קומץ. עכשיו צריך לסגור אותם, ולא כולם נמצאים בקוד שלך.</p>`),
    sec("Closing it: patch, disclose, and get into the field", "לסגור את זה: patch, דיווח, ואיך נכנסים לתחום",
      `<p><strong>In your own code</strong>, order by what is reachable from the internet and what it gives an attacker, not by the label in the report. If the fix takes time, reduce the exposure today: a WAF rule, a feature switched off, a permission removed. Then the root-cause fix, the test and the search for variants. An AI can write a good first patch. A person must check that it fixes the cause, because "the test passes now" can also be reached by catching the exception.</p>
<p>And ask one more question, which teams forget: <strong>was it already used?</strong> Search the logs for the pattern from the day the bug was introduced.</p>
<p><strong>In someone else's code</strong>, use <strong>coordinated disclosure</strong>: a private report to the owner (look for <code>SECURITY.md</code> or <code>/.well-known/security.txt</code>), time to fix it, and publication afterwards. Ninety days is the common convention. A good report saves the reader's time:</p>
${VR_REP}
<p>It's short, it can be reproduced in one line, and it says honestly what was checked. Maintainers now receive piles of reports that nobody checked, so this last line is what gets yours read.</p>
<p><strong>To learn this work</strong>, build in this order: read code in one language well, know HTTP and SQL, solve labs that were made for it (OWASP Juice Shop, PortSwigger Web Security Academy, CTFs), then read fixes of published CVEs and ask "how would I have found it?". Bug bounty programs come after that, inside their written scope.</p>
<p>And the 140 findings? A script removes those that don't exist, a sandbox removes those that can't be reproduced, and you spend your morning on four real ones. Next: <a href="#/lesson/sec-ai-train-models">how the models that do this are trained</a>, or <a href="#/lesson/sec-vuln-management">how to manage fixes at scale</a>.</p>`,
      `<p><strong>בקוד שלך</strong>, סדר לפי מה שאפשר להגיע אליו מהאינטרנט ולפי מה שזה נותן לתוקף, לא לפי התווית שבדוח. אם התיקון לוקח זמן, הקטן את החשיפה כבר היום: כלל WAF, כיבוי של feature, הסרת הרשאה. אחר כך באים התיקון של שורש הבעיה, הבדיקה וחיפוש הווריאנטים. AI יכול לכתוב patch ראשון טוב. אדם חייב לבדוק שהוא מתקן את הגורם, כי אל "הבדיקה עוברת עכשיו" אפשר להגיע גם אם פשוט תופסים את ה-exception.</p>
<p>ושאל עוד שאלה אחת, שצוותים שוכחים: <strong>האם כבר השתמשו בזה?</strong> חפש את הדפוס ב-logs מהיום שבו הבאג נכנס.</p>
<p><strong>בקוד של מישהו אחר</strong>, עובדים ב-<strong>coordinated disclosure</strong>: דיווח פרטי לבעלים (חפש <code>SECURITY.md</code> או <code>/.well-known/security.txt</code>), זמן לתיקון, ורק אחריו פרסום. המוסכמה הנפוצה היא תשעים יום. דוח טוב חוסך לקורא זמן:</p>
${VR_REP}
<p>הוא קצר, אפשר לשחזר אותו בשורה אחת, והוא אומר ביושר מה נבדק. maintainers מקבלים היום ערימות של דוחות שאף אחד לא בדק, ולכן השורה האחרונה היא מה שיגרום להם לקרוא את שלך.</p>
<p><strong>כדי ללמוד את העבודה הזאת</strong>, בנה לפי הסדר: לקרוא היטב קוד בשפה אחת, להכיר HTTP ו-SQL, לפתור מעבדות שנבנו בשביל זה (OWASP Juice Shop, PortSwigger Web Security Academy, אתגרי CTF), ואז לקרוא תיקונים של CVEs שפורסמו ולשאול "איך אני הייתי מוצא את זה?". אחרי זה באות תוכניות bug bounty, בתוך ה-scope הכתוב שלהן.</p>
<p>ו-140 הממצאים? סקריפט מסיר את אלה שלא קיימים, sandbox מסיר את אלה שאי אפשר לשחזר, ואתה מקדיש את הבוקר לארבעה אמיתיים. השלב הבא: <a href="#/lesson/sec-ai-train-models">איך מאמנים את המודלים שעושים את זה</a>, או <a href="#/lesson/sec-vuln-management">איך מנהלים תיקונים בקנה מידה גדול</a>.</p>`)
  ],
  handsOn: [
    { cmd: "docker run --rm -p 127.0.0.1:3000:3000 bkimminich/juice-shop", what: b("A web shop that is broken on purpose, on your own machine. Open <code>http://localhost:3000</code> and look for a source that reaches a sink.", "חנות web שבורה בכוונה, על המחשב שלך. פתח את <code>http://localhost:3000</code> וחפש source שמגיע ל-sink.") },
    { cmd: "pipx run semgrep scan --config p/security-audit .", what: b("Static analysis on your own repo. Take one finding through the five gates before you believe it.", "ניתוח סטטי על ה-repo שלך. העבר ממצא אחד בחמשת השערים לפני שאתה מאמין לו.") },
    { cmd: "git log --oneline -i --grep='security\\|CVE-' | head", what: b("Read how a project you use fixed its holes. Open one and ask: which rule was broken?", "לקרוא איך פרויקט שאתה משתמש בו תיקן חורים. פתח אחד ושאל: איזה כלל נשבר?") }
  ],
  mnemonic: b("Rule, break, shrink, cause, test, relatives.", "כלל, שבירה, הקטנה, שורש, בדיקה, קרובים."),
  pitfalls: [
    b("<strong>Sending unchecked AI findings to a maintainer.</strong> It costs you a minute and them an hour, and the next report from you won't be read.", "<strong>לשלוח ל-maintainer ממצאי AI שלא נבדקו.</strong> לך זה עולה דקה ולו שעה, ואת הדוח הבא שלך כבר לא יקראו."),
    b("<strong>Fixing the example and not the cause.</strong> Blocking the one input from the report leaves the hole open for the next.", "<strong>לתקן את הדוגמה ולא את הגורם.</strong> חסימה של הקלט האחד מהדוח משאירה את החור פתוח לקלט הבא."),
    b("<strong>Testing without permission.</strong> A scan of someone else's system can be a crime also when your intentions are good. Written scope first.", "<strong>לבדוק בלי רשות.</strong> סריקה של מערכת של מישהו אחר יכולה להיות עבירה גם כשהכוונות טובות. קודם scope בכתב."),
    b("<strong>Letting an agent run a PoC on your laptop.</strong> Run unknown code in a disposable environment with no credentials and no network.", "<strong>לתת לסוכן להריץ PoC על הלפטופ שלך.</strong> קוד לא מוכר מריצים בסביבה חד פעמית, בלי credentials ובלי רשת.")
  ],
  interview: [
    { q: b("An AI scanner reports 140 vulnerabilities. What do you do?", "סורק AI מדווח על 140 חולשות. מה עושים?"), a: b("I don't start from the severity it gave. First automatic gates: does the code exist, is it reachable from outside in our configuration, is there a reproduction that runs in a sandbox. That usually leaves a small number. I rank those by exposure and impact, reduce exposure at once where needed, fix the cause with a regression test, look for variants, and check the logs for earlier use. I also measure the false-positive rate, so we know whether the tool is worth it.", "לא מתחילים מהחומרה שהוא נתן. קודם שערים אוטומטיים: האם הקוד קיים, האם אפשר להגיע אליו מבחוץ בקונפיגורציה שלנו, והאם יש שחזור שרץ ב-sandbox. בדרך כלל נשאר מספר קטן. את אלה מדרגים לפי חשיפה והשפעה, מקטינים חשיפה מיד היכן שצריך, מתקנים את הגורם עם בדיקת regression, מחפשים וריאנטים, ובודקים ב-logs אם כבר השתמשו בזה. מודדים גם את שיעור אזעקות השווא, כדי לדעת אם הכלי שווה את זה.") },
    { q: b("What can an LLM find that a fuzzer can't, and the other way round?", "מה LLM יכול למצוא ש-fuzzer לא, ולהפך?"), a: b("An LLM understands intent, so it can notice missing authorization or a wrong business rule, where nothing crashes. A fuzzer finds strange combinations nobody thinks of, millions of them, and every finding comes with an input that proves it. Together: the model writes harnesses for the fuzzer and explains crashes, and the fuzzer provides the proof that the model lacks.", "LLM מבין כוונה, ולכן יכול לשים לב להרשאה חסרה או לכלל עסקי שגוי, במקום ששום דבר לא קורס. fuzzer מוצא צירופים מוזרים שאף אחד לא חושב עליהם, במיליונים, וכל ממצא מגיע עם קלט שמוכיח אותו. ביחד: המודל כותב harness ל-fuzzer ומסביר קריסות, וה-fuzzer נותן את ההוכחה שחסרה למודל.") }
  ],
  quiz: [
    { q: b("What turns a suspicion into a finding?", "מה הופך חשד לממצא?"), options: [b("A Critical label", "תווית Critical"), b("Two models that agree", "שני מודלים שמסכימים"), b("An input that breaks the rule every time, in a lab", "קלט ששובר את הכלל בכל פעם, במעבדה"), b("A long explanation", "הסבר ארוך")], answer: 2, explain: b("Two models can make the same mistake. A test that runs can't be persuaded.", "שני מודלים יכולים לטעות באותה טעות. בדיקה שרצה אי אפשר לשכנע.") },
    { q: b("In <code>echo()</code>, which fix handles the root cause?", "ב-<code>echo()</code>, איזה תיקון מטפל בשורש הבעיה?"), options: [b("Remove the word \"session\" from replies", "להסיר את המילה \"session\" מהתשובות"), b("Compare the claimed length with the real one", "להשוות את האורך המוצהר לאורך האמיתי"), b("Limit replies to 7 bytes", "להגביל תשובות ל-7 bytes"), b("Catch the exception", "לתפוס את ה-exception")], answer: 1, explain: b("The code trusted a number from the client.", "הקוד סמך על מספר שהגיע מהלקוח.") },
    { q: b("You fixed one missing ownership check. What comes next?", "תיקנת בדיקת בעלות אחת שחסרה. מה הלאה?"), options: [b("Search for the same pattern in the other endpoints", "לחפש את אותו דפוס ב-endpoints האחרים"), b("Publish it at once", "לפרסם את זה מיד"), b("Delete the logs", "למחוק את ה-logs"), b("Nothing", "כלום")], answer: 0, explain: b("Variant analysis. Bugs come in families. And keep the logs: you need them to see if it was used.", "variant analysis. באגים באים במשפחות. ואת ה-logs שומרים: הם אומרים אם כבר השתמשו בזה.") }
  ],
  related: ["sec-vuln-management", "sec-ai-attackers", "sec-ai-train-models", "aisec-red-teaming", "pr-test-strategy"]
});
V("sec-ai-vuln-research", {
  kind: "bars", after: 3, log: true, min: 500, max: 30000,
  t: b("From \"found\" to \"confirmed\": 1,000 open source projects", "מ\"נמצא\" ועד \"אושר\": 1,000 פרויקטים של open source"),
  intro: b("Published by Anthropic, May 2026. Only part of the findings had been checked, so the third row is a sample of the second.", "פורסם על ידי Anthropic, מאי 2026. רק חלק מהממצאים נבדק, ולכן השורה השלישית היא מדגם מהשנייה."),
  rows: [
    [b("All findings", "כל הממצאים"), 23019, b("what the model reported", "מה שהמודל דיווח"), "23,019"],
    [b("Model says: high or critical", "המודל אומר: high או critical"), 6202, b("its own estimate", "ההערכה שלו"), "6,202"],
    [b("Checked so far", "נבדקו עד אז"), 1752, b("by people, mostly outside firms", "על ידי אנשים, רובם מחברות חיצוניות"), "1,752"],
    [b("Really a vulnerability", "באמת חולשה"), 1587, b("90.6% of the checked", "90.6% מאלה שנבדקו"), "1,587"],
    [b("Really high or critical", "באמת high או critical"), 1094, b("62.4% of the checked", "62.4% מאלה שנבדקו"), "1,094"]
  ],
  note: b("The scale is logarithmic. These numbers belong to one strong model with a strict checking process, not to every AI scanner.", "הסקאלה לוגריתמית. המספרים שייכים למודל חזק אחד עם תהליך בדיקה קפדני, לא לכל סורק AI.")
});

// ------------------------------------------------------------------ 3. training models for security
const TM_PY = pre(`
import math, random
random.seed(3)

# features: started by Office, unsigned file, rare in the company, talks to a new domain
def event(bad):
    chance = [0.60, 0.70, 0.80, 0.70] if bad else [0.02, 0.10, 0.10, 0.15]
    return [int(random.random() < c) for c in chance], int(bad)

train = [event(i % 10 == 0) for i in range(5000)]          # last month: 10% bad, so it can learn
test  = [event(i % 1000 == 0) for i in range(200000)]      # this month, as in real life: 0.1% bad

w, bias = [0.0] * 4, 0.0
def score(x):
    return 1 / (1 + math.exp(-(bias + sum(a * b for a, b in zip(w, x)))))

for _ in range(5):                                         # training
    for x, y in train:
        error = y - score(x)
        bias += 0.05 * error
        w = [a + 0.05 * error * b for a, b in zip(w, x)]

print("weights:", [round(a, 1) for a in w])
bad = sum(y for _, y in test)
for limit in (0.5, 0.9, 0.99):
    alerts = [y for x, y in test if score(x) > limit]
    print(f"limit {limit}: {len(alerts):5} alerts, precision {sum(alerts)/len(alerts):4.0%}, recall {sum(alerts)/bad:4.0%}")
`);
const TM_OUT = pre(`
weights: [3.9, 2.5, 3.2, 2.5]
limit 0.5:  1651 alerts, precision   9%, recall  75%
limit 0.9:   231 alerts, precision  41%, recall  48%
limit 0.99:    52 alerts, precision  94%, recall  24%
`);
INFRA.lessons.push({
  id: "sec-ai-train-models", track: "security", order: 13.6, icon: "🥋", level: 3, minutes: 19,
  title: b("Training Models for Defence and Attack: From EDR Detectors to Cyber LLMs", "לאמן מודלים להגנה ולהתקפה: מגלאים של EDR ועד LLM לסייבר"),
  tldr: b("A defence model isn't one brain but a chain of small models: fast ones on the endpoint and heavier ones in the cloud, trained on huge telemetry with labels, and judged by false alarms. A cyber LLM is a general model with extra security text, expert examples and rewards for results that can be checked. An attack model for authorised testing learns in closed labs, where a captured flag proves success, and most of the engineering is in the limits around it.",
          "מודל הגנה הוא לא מוח אחד אלא שרשרת של מודלים קטנים: מהירים על ה-endpoint וכבדים יותר בענן, שאומנו על telemetry בכמויות ענק עם תוויות, ונמדדים לפי אזעקות שווא. LLM לסייבר הוא מודל כללי שקיבל עוד טקסט אבטחה, דוגמאות של מומחים ותגמול על תוצאות שאפשר לבדוק. מודל התקפה לבדיקות מורשות לומד במעבדות סגורות, שבהן flag שנתפס מוכיח הצלחה, ורוב ההנדסה היא במגבלות שמסביבו."),
  intro: b(`<p>Two job ads. One vendor builds protection for endpoints and writes "machine learning on trillions of signals". A startup writes "we train cyber language models". Both look for people from infrastructure, and you ask yourself what they actually do there all day. Does somebody feed viruses to a neural network?</p>
<p>In a way, yes. In this lesson we train a tiny detector and see why it fails in production, look at how a real product such as Microsoft Defender for Endpoint (MDE) arranges its models, and then at how a language model learns security, for defence and for authorised attack. What companies don't publish, I'll say so.</p>`,
    `<p>שתי מודעות דרושים. יצרן אחד בונה הגנה ל-endpoints וכותב "machine learning על טריליוני אותות". סטארטאפ כותב "אנחנו מאמנים מודלי שפה לסייבר". שניהם מחפשים אנשי תשתיות, ואתה שואל את עצמך מה בעצם עושים שם כל היום. מישהו מאכיל רשת נוירונים בווירוסים?</p>
<p>במובן מסוים, כן. בשיעור הזה נאמן גלאי קטנטן ונראה למה הוא נכשל בייצור, נסתכל איך מוצר אמיתי כמו Microsoft Defender for Endpoint (MDE) מסדר את המודלים שלו, ואז איך מודל שפה לומד אבטחה, להגנה ולהתקפה מורשית. כשחברות לא מפרסמות משהו, זה ייאמר במפורש.</p>`),
  analogy: b("A security team at an airport. The gate has a quick check that everyone passes (small models on the endpoint). Whoever looks unusual goes to a scanner (cloud models), and a suspicious bag is opened in a closed room (detonation in a sandbox). And there is a red team that tries to smuggle things in, with a letter of permission, so the others get better every month.",
             "צוות אבטחה בשדה תעופה. בשער יש בדיקה מהירה שכולם עוברים (מודלים קטנים על ה-endpoint). מי שנראה חריג עובר לסורק (מודלים בענן), ותיק חשוד נפתח בחדר סגור (הרצה ב-sandbox). ויש red team שמנסה להבריח דברים, עם מכתב אישור, כדי שהאחרים ישתפרו מחודש לחודש."),
  sections: [
    sec("Train a detector, and meet the base rate", "מאמנים גלאי, ופוגשים את ה-base rate",
      `<p>A detector starts with events that are turned into numbers, called <strong>features</strong>, and with <strong>labels</strong>: this one was bad, this one wasn't. The program below trains on 5,000 invented events with four features. It then runs on a "real" month, where only 1 event in 1,000 is malicious. Before you look at the output, guess: how many of its alerts are right?</p>
${TM_PY}
${TM_OUT}
<p>Training worked: the weights say that "started by Office" is the strongest sign, and nobody wrote that rule. Then, in real life, only 9% of the alerts were right. The model didn't get worse. Malicious events are just so rare that even a small share of mistakes on all the good ones buries them. This is the <strong>base rate</strong> problem, and it's the central fact of the whole field.</p>
<p>The last two lines show the only choice that the model leaves you. A higher limit makes the alerts trustworthy and misses more. That's why no serious product depends on one model with one limit: it blocks automatically only when it's very sure, and sends the middle to another check. Play with the numbers in the chart after this section.</p>
<p>Real training sets are bigger. EMBER2024, a public one, has features and labels of 3.2 million files. The hard part isn't the algorithm:</p>
<ul><li><strong>Labels arrive late and are sometimes wrong.</strong> They come from sandboxes, from analysts and from agreement between several engines, and may change after a week.</li>
<li><strong>Split by time.</strong> Train on the past and test on the future. A random split puts nearly identical files on both sides, and the results look wonderful.</li>
<li><strong>The other side reacts.</strong> The data changes <em>because</em> you detected it, so the model is retrained all the time.</li></ul>
<p>How does a product arrange all this for a file that must be decided on now?</p>`,
      `<p>גלאי מתחיל מאירועים שהופכים למספרים, שנקראים <strong>features</strong>, ומ<strong>תוויות</strong> (labels): זה היה זדוני, זה לא. התוכנית הזאת מתאמנת על 5,000 אירועים מומצאים עם ארבעה features. אחר כך היא רצה על חודש "אמיתי", שבו רק אירוע אחד מתוך 1,000 זדוני. לפני שאתה מסתכל על הפלט, נחש: כמה מההתראות שלה נכונות?</p>
${TM_PY}
${TM_OUT}
<p>האימון עבד: המשקולות אומרות ש"הופעל על ידי Office" הוא הסימן החזק ביותר, ואף אחד לא כתב את הכלל הזה. ואז, במציאות, רק 9% מההתראות היו נכונות. המודל לא נעשה גרוע יותר. פשוט אירועים זדוניים כל כך נדירים, שגם שיעור קטן של טעויות על כל התמימים קובר אותם. זו בעיית ה-<strong>base rate</strong>, וזו העובדה המרכזית של כל התחום.</p>
<p>שתי השורות האחרונות מראות את הבחירה היחידה שהמודל משאיר לך. סף גבוה יותר הופך את ההתראות לאמינות ומפספס יותר. לכן אף מוצר רציני לא נשען על מודל אחד עם סף אחד: הוא חוסם אוטומטית רק כשהוא בטוח מאוד, ושולח את האמצע לבדיקה נוספת. שחק עם המספרים בגרף שאחרי הקטע הזה.</p>
<p>מאגרי אימון אמיתיים גדולים יותר. ב-EMBER2024, מאגר ציבורי, יש features ותוויות של 3.2 מיליון קבצים. החלק הקשה הוא לא האלגוריתם:</p>
<ul><li><strong>תוויות מגיעות מאוחר, ולפעמים הן שגויות.</strong> הן באות מ-sandbox, מאנליסטים ומהסכמה בין כמה מנועים, ויכולות להשתנות אחרי שבוע.</li>
<li><strong>מחלקים לפי זמן.</strong> מאמנים על העבר ובודקים על העתיד. חלוקה אקראית שמה קבצים כמעט זהים בשני הצדדים, והתוצאות נראות נפלא.</li>
<li><strong>הצד השני מגיב.</strong> הנתונים משתנים <em>בגלל</em> שזיהית, ולכן מאמנים את המודל שוב ושוב.</li></ul>
<p>איך מוצר מסדר את כל זה בשביל קובץ שצריך להחליט עליו עכשיו?</p>`),
    sec("Inside a product: MDE as an example", "בתוך מוצר: MDE כדוגמה",
      `<p>Microsoft documents the engines of Defender Antivirus, the prevention part of MDE. It doesn't publish the training data or the details of the models. The structure is a cascade, where every level is slower, more expensive and more certain than the one before:</p>
<table><tr><th>Where</th><th>What it looks at</th><th>Time</th></tr>
<tr><td>Client: light ML models, heuristics, emulation, behaviour rules</td><td>Models per file type: PE, PowerShell, macros, JavaScript, PDF</td><td>Milliseconds</td></tr>
<tr><td>Cloud: metadata models</td><td>A description of the file as features, not the file. Several models vote (a <em>stacked ensemble</em>)</td><td>Real time, before the file runs</td></tr>
<tr><td>Cloud: file classification</td><td>The whole file, with deep neural networks. The file is held meanwhile</td><td>Seconds</td></tr>
<tr><td>Cloud: detonation</td><td>What the file does in a sandbox</td><td>Longer</td></tr>
<tr><td>Cloud: behaviour models</td><td>The process tree after launch, triggered by a suspicious sequence</td><td>Real time, while it runs</td></tr></table>
<p>There is also a nice answer to evasion. A known trick is to add harmless material to a malicious file until its score drops. The documentation mentions <strong>monotonic models</strong>, "hardened against adversaries". In such a model a feature is allowed to push the score in one direction only: it can add suspicion and never remove it. Adding innocent text simply doesn't help the attacker.</p>
<p>On top of the detectors there is now a layer of LLMs. It doesn't decide if a file is malware. It reads the alerts: Microsoft's Security Alert Triage Agent gives a verdict with reasons and evidence, and for email alerts it can learn from the feedback of analysts.</p>
<blockquote>💡 Real world: most of the jobs around such models look familiar to an infra engineer. Pipelines that collect telemetry from millions of machines, storage of dangerous files in isolation, a gradual rollout of a new model with a quick rollback, and an alert when false positives jump at one customer. A bad model update can stop as many computers as an attack.</blockquote>
<p>That's a detector, which answers with a score. What about a model that talks?</p>`,
      `<p>Microsoft מתעדת את המנועים של Defender Antivirus, חלק המניעה של MDE. את נתוני האימון ואת פרטי המודלים היא לא מפרסמת. המבנה הוא מפל, שבו כל רמה איטית יותר, יקרה יותר ובטוחה יותר מהקודמת:</p>
<table><tr><th>איפה</th><th>על מה היא מסתכלת</th><th>זמן</th></tr>
<tr><td>Client: מודלי ML קלים, heuristics, emulation, כללי התנהגות</td><td>מודל לכל סוג קובץ: PE, PowerShell, macros, JavaScript, PDF</td><td>מילישניות</td></tr>
<tr><td>ענן: מודלים על metadata</td><td>תיאור של הקובץ כ-features, לא הקובץ עצמו. כמה מודלים מצביעים (<em>stacked ensemble</em>)</td><td>בזמן אמת, לפני שהקובץ רץ</td></tr>
<tr><td>ענן: סיווג קבצים</td><td>הקובץ השלם, עם רשתות נוירונים עמוקות. בינתיים הקובץ מוחזק</td><td>שניות</td></tr>
<tr><td>ענן: detonation</td><td>מה הקובץ עושה ב-sandbox</td><td>ארוך יותר</td></tr>
<tr><td>ענן: מודלי התנהגות</td><td>עץ ה-processes אחרי ההפעלה, כשרצף חשוד מפעיל את הבדיקה</td><td>בזמן אמת, תוך כדי ריצה</td></tr></table>
<p>יש שם גם תשובה יפה ל-evasion. טריק ידוע הוא להוסיף חומר תמים לקובץ זדוני עד שהציון שלו יורד. התיעוד מזכיר <strong>monotonic models</strong> שמוקשחים מול תוקפים. במודל כזה מותר ל-feature לדחוף את הציון רק לכיוון אחד: הוא יכול להוסיף חשד ואף פעם לא להוריד. הוספה של טקסט תמים פשוט לא עוזרת לתוקף.</p>
<p>מעל הגלאים יש היום שכבה של LLMs. היא לא מחליטה אם קובץ הוא malware. היא קוראת את ההתראות: ה-Security Alert Triage Agent של Microsoft נותן הכרעה עם נימוקים וראיות, ובהתראות מייל הוא יכול ללמוד מהמשוב של אנליסטים.</p>
<blockquote>💡 מהשטח: רוב העבודה סביב מודלים כאלה נראית מוכרת לאיש תשתיות. pipelines שאוספים telemetry ממיליוני מכונות, אחסון מבודד של קבצים מסוכנים, rollout הדרגתי של מודל חדש עם rollback מהיר, והתראה כשאזעקות השווא קופצות אצל לקוח אחד. עדכון מודל גרוע יכול להשבית מחשבים בדיוק כמו מתקפה.</blockquote>
<p>זה גלאי, שעונה בציון. ומה עם מודל שמדבר?</p>`),
    sec("How a language model learns security", "איך מודל שפה לומד אבטחה",
      `<p>Almost nobody trains one from zero. You take a strong open model and continue its training with security material. A published example is Foundation-Sec-8B: it started from Llama 3.1 8B, and its reasoning version was trained with supervised examples and then reinforcement learning with rewards that can be checked. The general recipe has five steps:</p>
<table><tr><th>Step</th><th>Data</th><th>What it adds</th></tr>
<tr><td>1. Continued pre-training</td><td>Security text: advisories, ATT&amp;CK, documentation, code and fixes</td><td>Vocabulary and knowledge of the field</td></tr>
<tr><td>2. Expert examples (SFT)</td><td>An alert with evidence, and the answer that a good analyst wrote</td><td>How to work: check, cite, conclude</td></tr>
<tr><td>3. Reinforcement with a verifier</td><td>Tasks with an answer that a program checks: does the query run and find the attack? is the ATT&amp;CK technique right?</td><td>Real success, not a nice style</td></tr>
<tr><td>4. RAG and tools</td><td>The customer's logs, assets and today's intelligence</td><td>What is true now. This isn't training, and shouldn't be</td></tr>
<tr><td>5. Evaluation</td><td>Old incidents that the model has never seen, and tests for abuse</td><td>Permission to release it</td></tr></table>
<p>Step 4 is where many beginners go wrong. A vulnerability from this morning can't be in the weights, and a customer's data must not be there (<a href="#/lesson/ai-prompt-vs-training">why it can't be deleted</a>). For governments and critical infrastructure, companies often go a step further and run everything, sometimes the training too, inside the customer's own closed environment. Then an infra team has to deliver GPUs, updates and monitoring with no internet at all.</p>
<p>Now replace the analyst in step 2 with an attacker.</p>`,
      `<p>כמעט אף אחד לא מאמן אותו מאפס. לוקחים מודל פתוח חזק וממשיכים לאמן אותו על חומר אבטחה. דוגמה שפורסמה היא Foundation-Sec-8B: הוא התחיל מ-Llama 3.1 8B, וגרסת ה-reasoning שלו אומנה עם דוגמאות supervised ואחריהן reinforcement learning עם תגמולים שאפשר לבדוק. למתכון הכללי יש חמישה שלבים:</p>
<table><tr><th>שלב</th><th>נתונים</th><th>מה זה מוסיף</th></tr>
<tr><td>1. המשך pre-training</td><td>טקסט אבטחה: advisories, ATT&amp;CK, תיעוד, קוד ותיקונים</td><td>אוצר מילים וידע של התחום</td></tr>
<tr><td>2. דוגמאות של מומחים (SFT)</td><td>התראה עם ראיות, והתשובה שאנליסט טוב כתב</td><td>איך עובדים: לבדוק, לצטט, להסיק</td></tr>
<tr><td>3. Reinforcement עם verifier</td><td>משימות שתוכנה בודקת את התשובה שלהן: האם השאילתה רצה ומוצאת את המתקפה? האם ה-technique ב-ATT&amp;CK נכון?</td><td>הצלחה אמיתית, לא סגנון יפה</td></tr>
<tr><td>4. RAG וכלים</td><td>ה-logs והנכסים של הלקוח, והמודיעין של היום</td><td>מה נכון עכשיו. זה לא אימון, וגם לא צריך להיות</td></tr>
<tr><td>5. הערכה</td><td>אירועים ישנים שהמודל לא ראה, ובדיקות לשימוש לרעה</td><td>אישור לשחרר אותו</td></tr></table>
<p>בשלב 4 הרבה מתחילים טועים. חולשה מהבוקר לא יכולה להיות במשקולות, ונתונים של לקוח אסור שיהיו שם (<a href="#/lesson/ai-prompt-vs-training">למה אי אפשר למחוק אותם</a>). בשביל ממשלות ותשתיות קריטיות הולכים לפעמים צעד נוסף ומריצים הכול, לפעמים גם את האימון, בתוך הסביבה הסגורה של הלקוח. אז צוות תשתיות צריך לספק GPUs, עדכונים וניטור בלי אינטרנט בכלל.</p>
<p>עכשיו החלף את האנליסט של שלב 2 בתוקף.</p>`),
    sec("A model that attacks, with permission", "מודל שתוקף, ברשות",
      `<p>Why train one at all? To find your holes first, and to give the detectors something to learn from. An attack is easy to reward, because success can be proved: a <strong>flag</strong>, a secret string that can be read only by whoever got in. So the training place is a <strong>cyber range</strong>, a closed network of vulnerable machines that is built for the purpose and deleted after every attempt.</p>
<p>This is published research. CTF-Dojo, for example, packed 658 challenges into containers. After training on just 486 successful runs, models improved by up to 9.9 percentage points on three public benchmarks. The loop is simple to describe: start a fresh environment, let the agent try, check the flag, learn from the runs that worked.</p>
<p>The engineering around it is most of the work, and here infrastructure people are needed:</p>
<ul><li><strong>Isolation.</strong> No route from the range to the internet or to the company network. The agent in it is <em>trying</em> to break out of things.</li>
<li><strong>Scope in code.</strong> In a real test the allowed addresses, hours and actions are enforced by a proxy, not by a sentence in the prompt. Destructive actions need a person.</li>
<li><strong>A verifier that can't be fooled.</strong> Models find shortcuts, such as reading the flag from a file that was left in the image. This is called <em>reward hacking</em>.</li>
<li><strong>Controlled access.</strong> The same skill serves both sides. So strong models are released with checks on who may use them, monitoring and a record of every action, and the weights are guarded (<a href="#/lesson/aisec-protect-the-model">like this</a>).</li></ul>
<p>And now the two halves meet. The attack model works in the range, the sensors record what it looked like, and these recordings, with perfect labels, train the detector. Then the detector's misses tell the attacker model what to try next. This is a purple team that works at night:</p>
<ol><li>Attack in the range, and record it.</li><li>Which techniques weren't detected?</li><li>Write a rule or add training data.</li><li>Check false positives on <em>real</em>, clean telemetry.</li><li>Release gradually, and begin again.</li></ol>
<p>Step 4 protects you from a detector that knows only the games of its own sparring partner. So, back to the job ads: yes, somebody feeds viruses to a network. Around them there is a much larger team that takes care of data, labels, isolation, releases and measurement. If you know infrastructure, you already know half of it. Next: <a href="#/lesson/sec-detection-engineering">detection engineering</a> and <a href="#/lesson/mlops-lifecycle">MLOps</a>.</p>`,
      `<p>למה בכלל לאמן אחד כזה? כדי למצוא את החורים שלך קודם, וכדי לתת לגלאים ממה ללמוד. להתקפה קל לתת תגמול, כי אפשר להוכיח הצלחה: <strong>flag</strong>, מחרוזת סודית שרק מי שנכנס יכול לקרוא. לכן מקום האימון הוא <strong>cyber range</strong>, רשת סגורה של מכונות פגיעות שנבנית במיוחד ונמחקת אחרי כל ניסיון.</p>
<p>זה מחקר שפורסם. CTF-Dojo, למשל, ארז 658 אתגרים ב-containers. אחרי אימון על 486 הרצות מוצלחות בלבד, מודלים השתפרו בעד 9.9 נקודות אחוז בשלושה מבחנים ציבוריים. את הלולאה פשוט לתאר: מרימים סביבה נקייה, נותנים לסוכן לנסות, בודקים את ה-flag, ולומדים מההרצות שהצליחו.</p>
<p>ההנדסה שמסביב היא רוב העבודה, וכאן צריך אנשי תשתיות:</p>
<ul><li><strong>בידוד.</strong> אין נתיב מה-range לאינטרנט או לרשת של החברה. הסוכן שבפנים <em>מנסה</em> לפרוץ דברים.</li>
<li><strong>Scope בקוד.</strong> בבדיקה אמיתית, proxy אוכף את הכתובות, השעות והפעולות המותרות, ולא משפט ב-prompt. פעולות הרסניות צריכות אדם.</li>
<li><strong>Verifier שאי אפשר לרמות.</strong> מודלים מוצאים קיצורי דרך, למשל לקרוא את ה-flag מקובץ שנשכח ב-image. לזה קוראים <em>reward hacking</em>.</li>
<li><strong>גישה מבוקרת.</strong> אותה יכולת משרתת את שני הצדדים. לכן מודלים חזקים משוחררים עם בדיקה של מי משתמש בהם, ניטור ותיעוד של כל פעולה, ושומרים על המשקולות (<a href="#/lesson/aisec-protect-the-model">ככה</a>).</li></ul>
<p>וכאן שני החצאים נפגשים. מודל ההתקפה עובד ב-range, הסנסורים מקליטים איך זה נראה, וההקלטות האלה, עם תוויות מושלמות, מאמנות את הגלאי. ואז מה שהגלאי פספס אומר למודל ההתקפה מה לנסות עכשיו. זה purple team שעובד בלילה:</p>
<ol><li>לתקוף ב-range ולהקליט.</li><li>אילו techniques לא זוהו?</li><li>לכתוב כלל או להוסיף נתוני אימון.</li><li>לבדוק אזעקות שווא על telemetry <em>אמיתי</em> ונקי.</li><li>לשחרר בהדרגה, ולהתחיל שוב.</li></ol>
<p>שלב 4 מגן עליך מגלאי שמכיר רק את המשחקים של שותף האימונים שלו. ובחזרה למודעות: כן, מישהו מאכיל רשת בווירוסים. מסביבו יש צוות גדול בהרבה שמטפל בנתונים, בתוויות, בבידוד, בשחרור גרסאות ובמדידה. אם אתה מכיר תשתיות, אתה כבר מכיר חצי מזה. השלב הבא: <a href="#/lesson/sec-detection-engineering">Detection engineering</a> ו-<a href="#/lesson/mlops-lifecycle">MLOps</a>.</p>`)
  ],
  handsOn: [
    { cmd: "python -c \"r,f,b=0.9,0.001,1e-5; print(f'{r*b/(r*b+f*(1-b)):.1%} of the alerts are real')\"", what: b("90% recall, 0.1% false alarms, 1 bad event in 100,000. Change the numbers and see which one matters most.", "recall של 90%, אזעקות שווא 0.1%, אירוע זדוני אחד מתוך 100,000. שנה את המספרים וראה מה הכי משפיע.") },
    { cmd: "Get-MpComputerStatus | Select-Object AMEngineVersion, AntivirusSignatureLastUpdated, RealTimeProtectionEnabled, BehaviorMonitorEnabled", what: b("On Windows: which of the Defender engines are on, and how fresh their data is.", "ב-Windows: אילו מנועים של Defender פועלים, וכמה הנתונים שלהם טריים.") },
    { cmd: "Get-MpPreference | Select-Object MAPSReporting, SubmitSamplesConsent, CloudBlockLevel", what: b("Is the cloud part connected? With <code>MAPSReporting</code> at 0, only the client models work.", "האם החלק שבענן מחובר? כש-<code>MAPSReporting</code> הוא 0, רק המודלים שעל ה-client עובדים.") }
  ],
  mnemonic: b("Defence is judged by false alarms, attack by captured flags, and both by what they do on new data.", "הגנה נמדדת באזעקות שווא, התקפה ב-flags שנתפסו, ושתיהן במה שהן עושות על נתונים חדשים."),
  pitfalls: [
    b("<strong>Testing on balanced data.</strong> A set with 50% malware promises 95% precision. In production, with 1 in 100,000, almost every alert is false.", "<strong>לבדוק על נתונים מאוזנים.</strong> מאגר עם 50% malware מבטיח precision של 95%. בייצור, עם 1 מתוך 100,000, כמעט כל התראה היא שווא."),
    b("<strong>A random split.</strong> Files of the same family land in both training and test, and the model looks like a genius until next month.", "<strong>חלוקה אקראית.</strong> קבצים מאותה משפחה נמצאים גם באימון וגם בבדיקה, והמודל נראה גאון עד החודש הבא."),
    b("<strong>Learning from your own verdicts.</strong> If the labels come only from what the model already blocked, it never learns what it missed.", "<strong>ללמוד מההכרעות של עצמך.</strong> אם התוויות באות רק ממה שהמודל כבר חסם, הוא אף פעם לא לומד מה הוא פספס."),
    b("<strong>Keeping an offensive agent inside its scope with a prompt.</strong> Only a network rule keeps it there.", "<strong>לשמור סוכן התקפי בתוך ה-scope בעזרת prompt.</strong> רק כלל ברשת שומר עליו שם.")
  ],
  interview: [
    { q: b("How would you train a model that detects malicious processes?", "איך היית מאמן מודל שמזהה processes זדוניים?"), a: b("I'd start from the decision: block, alert or only enrich, because that sets how many false positives I can afford per day. Features come from the process tree, command line, signature and prevalence. Labels come from the sandbox, analysts and red-team recordings. Train on the past, test on the following month at the real base rate, and report recall at a fixed number of false alarms. Then shadow mode, a gradual rollout with quick rollback, and constant retraining. Before all that I'd compare it with three simple rules.", "מתחילים מההחלטה: לחסום, להתריע או רק להעשיר, כי היא קובעת כמה אזעקות שווא ביום אפשר להרשות. ה-features באים מעץ ה-processes, משורת הפקודה, מהחתימה ומהשכיחות. התוויות באות מ-sandbox, מאנליסטים ומהקלטות של red team. מאמנים על העבר, בודקים על החודש שאחריו ב-base rate האמיתי, ומדווחים recall במספר קבוע של אזעקות שווא. אחר כך shadow mode, rollout הדרגתי עם rollback מהיר, ואימון חוזר כל הזמן. לפני כל זה משווים לשלושה כללים פשוטים.") },
    { q: b("Why are the models split between the endpoint and the cloud?", "למה המודלים מחולקים בין ה-endpoint לענן?"), a: b("The endpoint must decide in milliseconds, with little CPU, and also when it's offline, so it has small models. The cloud can run heavy ones, sees the same file on many machines, and can be updated at once. It also keeps the best logic away from an attacker, who can take the client apart. The price is dependence on the connection and a question about which data leaves the organisation.", "ה-endpoint חייב להחליט תוך מילישניות, עם מעט CPU, וגם כשהוא מנותק, ולכן יש בו מודלים קטנים. הענן יכול להריץ מודלים כבדים, רואה את אותו קובץ בהרבה מכונות, ואפשר לעדכן אותו מיד. הוא גם מרחיק את הלוגיקה הטובה ביותר מתוקף, שיכול לפרק את ה-client. המחיר הוא תלות בחיבור, ושאלה איזה מידע יוצא מהארגון.") }
  ],
  quiz: [
    { q: b("A detector has 99% recall and 1% false positives, and 1 event in 10,000 is malicious. About how many of its alerts are real?", "לגלאי יש recall של 99% ו-1% אזעקות שווא, ואירוע אחד מתוך 10,000 זדוני. בערך כמה מההתראות שלו אמיתיות?"), options: [b("99%", "99%"), b("50%", "50%"), b("10%", "10%"), b("1%", "1%")], answer: 3, explain: b("In 10,000 events: about 1 real alert, and about 100 false ones.", "ב-10,000 אירועים: בערך התראה אמיתית אחת, ובערך 100 שווא.") },
    { q: b("What does a monotonic model prevent?", "מה monotonic model מונע?"), options: [b("Lowering the score by adding harmless content", "הורדה של הציון על ידי הוספת תוכן תמים"), b("Theft of the weights", "גניבה של המשקולות"), b("False positives", "אזעקות שווא"), b("Drift", "Drift")], answer: 0, explain: b("Its features can add suspicion, never remove it.", "ה-features שלו יכולים להוסיף חשד, אף פעם לא להוריד.") },
    { q: b("What makes attack tasks convenient for reinforcement learning?", "מה הופך משימות התקפה לנוחות ל-reinforcement learning?"), options: [b("They're short", "הן קצרות"), b("Success can be checked by a program, such as a captured flag", "תוכנה יכולה לבדוק הצלחה, למשל flag שנתפס"), b("They need no environment", "הן לא צריכות סביבה"), b("They have no risk", "אין בהן סיכון")], answer: 1, explain: b("The reward doesn't depend on an opinion. But check that the flag can't be reached by a shortcut.", "התגמול לא תלוי בדעה. אבל בדוק שאי אפשר להגיע ל-flag בקיצור דרך.") },
    { q: b("A new vulnerability was published this morning. How does the security assistant know about it?", "חולשה חדשה פורסמה הבוקר. איך העוזר האבטחתי יודע עליה?"), options: [b("Fine-tuning every night", "fine-tuning כל לילה"), b("It can't know", "הוא לא יכול לדעת"), b("RAG or a tool that reads the current feed", "RAG או tool שקורא את ה-feed העדכני"), b("Pre-training", "Pre-training")], answer: 2, explain: b("Fresh facts arrive in the prompt. Training teaches how to work with them.", "עובדות טריות מגיעות ב-prompt. אימון מלמד איך לעבוד איתן.") }
  ],
  related: ["sec-edr-deep", "sec-detection-engineering", "ai-how-models-learn", "ai-prompt-vs-training", "aisec-protect-the-model"]
});
const pcent = (y) => +(y * 100).toPrecision(2) + "%";
V("sec-ai-train-models", {
  kind: "line", after: 1,
  t: b("How many alerts are real? The base rate decides", "כמה מההתראות אמיתיות? ה-base rate מחליט"),
  intro: b("Move the false-alarm slider first, then the recall slider. Which of them saves the analysts?", "הזז קודם את הסליידר של אזעקות השווא, ואז את זה של recall. מי מהם מציל את האנליסטים?"),
  params: [{ id: "f", label: b("False alarms, % of good events", "אזעקות שווא, % מהאירועים התמימים"), min: .01, max: 5, step: .01, val: 1 }, { id: "r", label: b("Recall, %", "Recall, %"), min: 10, max: 100, step: 1, val: 90 }],
  x: { label: b("One malicious event in every...", "אירוע זדוני אחד מתוך כל..."), min: 10, max: 1e6, log: true, ticks: [10, 100, 1000, 1e4, 1e5, 1e6], fmt: (x) => Math.round(x).toLocaleString("en-US") },
  y: { label: b("Alerts that are real", "התראות אמיתיות"), min: 0, max: 1, ticks: [0, .25, .5, .75, 1], fmt: pcent },
  series: [{ n: "Precision", f: (x, p) => { const q = 1 / x; return p.r * q / (p.r * q + p.f * (1 - q)); } }], table: [10, 100, 1000, 10000, 100000],
  note: b("Precision by Bayes' rule: recall × base rate, divided by the same plus false alarms × the good events.", "precision לפי כלל Bayes: recall × base rate, חלקי אותו דבר ועוד אזעקות השווא × האירועים התמימים.")
}, {
  kind: "scene", h: 350, after: 2,
  t: b("An unknown file meets the cascade", "קובץ לא מוכר פוגש את המפל"),
  nodes: { f: [90, 60, b("New file", "קובץ חדש"), "", { w: 130 }], c: [330, 60, b("Client models", "מודלים ב-client"), b("milliseconds", "מילישניות"), { w: 180, h: 54 }], m: [330, 175, b("Metadata models", "מודלים על metadata"), b("cloud", "ענן"), { w: 190, h: 54 }], d: [330, 290, "Sandbox", b("runs the file", "מריץ את הקובץ"), { w: 180, h: 54 }], v: [610, 60, b("Verdict", "הכרעה"), "?", { w: 140, h: 54 }], t: [610, 290, b("Training data", "נתוני אימון"), b("labels", "תוויות"), { w: 160, h: 54 }] },
  links: [["f", "c"], ["c", "m"], ["m", "d"], ["c", "v"], ["d", "t"]],
  steps: [
    { go: "f>c", say: b("The light models on the machine check it first. Known good and clearly bad files end here.", "המודלים הקלים שעל המכונה בודקים אותו קודם. קבצים מוכרים כטובים או רעים בבירור נגמרים כאן.") },
    { go: "c>m", say: b("Not sure. Only a description of the file goes to the cloud, where heavier models vote.", "לא בטוחים. רק תיאור של הקובץ נשלח לענן, ושם מצביעים מודלים כבדים יותר."), pkt: "type=PE  signed=no  prevalence=1  entropy=7.6" },
    { go: "m>d", say: b("Still in the middle. The file itself is sent and run in a closed environment.", "עדיין באמצע. שולחים את הקובץ עצמו ומריצים אותו בסביבה סגורה."), hot: ["d"] },
    { go: "d>m>c>v", say: b("It tried to encrypt documents. The verdict returns to the machine.", "הוא ניסה להצפין מסמכים. ההכרעה חוזרת למכונה."), set: { v: b("block", "לחסום") } },
    { go: "d>t", say: b("The result becomes a label for the next training, so the next similar file can stop at the first level.", "התוצאה הופכת לתווית באימון הבא, כך שהקובץ הדומה הבא יכול להיעצר כבר ברמה הראשונה.") }
  ]
});

G("Fuzzing", "security", "sec-ai-vuln-research", "Sending huge numbers of random or mutated inputs to a program and checking after each one that nothing broke.", "שליחת כמויות ענק של קלטים אקראיים או משתנים לתוכנית, ובדיקה אחרי כל אחד ששום דבר לא נשבר.", ["fuzzer", "fuzz testing"]);
G("Variant analysis", "security", "sec-ai-vuln-research", "After finding one bug, searching the whole code for others with the same root cause.", "אחרי שמוצאים באג אחד, לחפש בכל הקוד באגים נוספים עם אותו שורש.");
G("Monotonic model", "security", "sec-ai-train-models", "A detector whose features may only raise the suspicion score. Padding malware with harmless content doesn't lower it.", "גלאי שה-features שלו יכולים רק להעלות את ציון החשד. ריפוד של malware בתוכן תמים לא מוריד אותו.", ["monotonic models"]);
G("Cyber range", "security", "sec-ai-train-models", "A closed network of vulnerable machines for practising attack and defence, or for training models, that is rebuilt after each run.", "רשת סגורה של מכונות פגיעות לאימון בהתקפה ובהגנה, או לאימון מודלים, שנבנית מחדש אחרי כל הרצה.");

// ------------------------------------------------------------------ the learning path
const s = (lesson, en, he) => ({ lesson, why: { en, he } });
const st = (tEn, tHe, iEn, iHe, steps) => ({ title: b(tEn, tHe), intro: b(iEn, iHe), steps });
INFRA.paths.push({
  id: "ai-to-ai-security", icon: "🧬", color: "#7a2e8e",
  title: b("AI from Zero to Security: Understand It, Protect It, Defend with It", "AI מאפס ועד אבטחה: להבין אותו, להגן עליו, להגן בעזרתו"),
  blurb: b("Put AI, NLP, LLM and vector databases in order, know what training really changes, protect a model and the app around it, and understand how attackers and defenders work with AI today.", "לעשות סדר ב-AI, NLP, LLM ו-Vector DB, לדעת מה אימון באמת משנה, להגן על מודל ועל האפליקציה שמסביבו, ולהבין איך תוקפים ומגינים עובדים היום עם AI."),
  audience: b("Engineers who hear these words every day and want the whole picture. No background in ML or security research needed.", "מהנדסים ששומעים את המילים האלה כל יום ורוצים את התמונה המלאה. לא צריך רקע ב-ML או במחקר אבטחה."),
  stages: [
    st("Stage 1 · What is what", "שלב 1 · מה זה מה",
      "Without order in the words, every discussion about AI goes in circles. Start with the map, then look inside.", "בלי סדר במילים, כל דיון על AI מסתובב במעגלים. מתחילים מהמפה ואז מסתכלים פנימה.", [
        s("ai-nlp-llm-map", "The map: which word is a problem, which is a tool.", "המפה: איזו מילה היא בעיה ואיזו היא כלי."),
        s("ai-how-models-learn", "Training from scratch, with one weight.", "אימון מהיסוד, עם משקולת אחת."),
        s("agents-how-llms-work", "Tokens, weights and context in a real LLM.", "tokens, משקולות ו-context ב-LLM אמיתי."),
        s("ai-transformer-inside", "Embeddings and attention, one level deeper.", "embeddings ו-attention, רמה אחת עמוק יותר.")
      ]),
    st("Stage 2 · Change its answers", "שלב 2 · לשנות את התשובות שלו",
      "There are four ways to get a better answer, and their prices are very different. Learn to choose.", "יש ארבע דרכים לקבל תשובה טובה יותר, והמחירים שלהן שונים מאוד. לומדים לבחור.", [
        s("ai-prompt-vs-training", "What changes the weights, and what doesn't.", "מה משנה את המשקולות ומה לא."),
        s("agents-prompting-by-example", "The cheapest step, done well.", "הצעד הזול ביותר, כמו שצריך."),
        s("db-vector", "How a search by meaning works, and what it costs.", "איך עובד חיפוש לפי משמעות, וכמה הוא עולה."),
        s("ai-rag-deep", "Give the model your facts, with permissions.", "לתת למודל את העובדות שלך, עם הרשאות."),
        s("ai-finetune-vs-rag", "When training is justified, and how to do it.", "מתי אימון מוצדק, ואיך עושים אותו.")
      ]),
    st("Stage 3 · Protect it", "שלב 3 · להגן עליו",
      "An AI system adds two things to protect: the model and the application that trusts it.", "מערכת AI מוסיפה שני דברים שצריך להגן עליהם: המודל, והאפליקציה שסומכת עליו.", [
        s("aisec-threat-model", "Where an outsider's text meets your permissions.", "איפה טקסט של זר פוגש את ההרשאות שלך."),
        s("aisec-protect-the-model", "Stolen weights, extraction, evasion and leaked data.", "גניבת משקולות, extraction, evasion ודליפת נתונים."),
        s("aisec-model-supply-chain", "The model you downloaded is code from a stranger.", "המודל שהורדת הוא קוד של זר."),
        s("aisec-red-teaming", "Attack your own system before others do.", "לתקוף את המערכת שלך לפני אחרים.")
      ]),
    st("Stage 4 · Attackers, researchers and defenders", "שלב 4 · תוקפים, חוקרים ומגינים",
      "Now that you know the technology, see how both sides use it, and how the models behind it are built.", "עכשיו, כשאתה מכיר את הטכנולוגיה, רואים איך שני הצדדים משתמשים בה, ואיך בונים את המודלים שמאחוריה.", [
        s("sec-ai-attackers", "A campaign run by agents, and where to break it.", "קמפיין שסוכנים מריצים, ואיפה לשבור אותו."),
        s("sec-ai-vuln-research", "Find, prove, fix and report a vulnerability.", "למצוא, להוכיח, לתקן ולדווח על חולשה."),
        s("sec-ai-train-models", "How detectors and cyber models are trained.", "איך מאמנים גלאים ומודלים לסייבר."),
        s("ai-for-security", "An assistant in the SOC that you can trust.", "עוזר ב-SOC שאפשר לסמוך עליו.")
      ])
  ]
});
})();
