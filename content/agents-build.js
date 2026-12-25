window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };

// ---------------------------------------------------------------------------
// Track "agents": AI Agents & Assistants, part 2: prompting, agents, custom bots (orders 4-6)
// ---------------------------------------------------------------------------

INFRA.lessons.push({
  id: "agents-prompting-by-example",
  track: "agents",
  order: 4,
  icon: "✍️",
  level: 1,
  minutes: 14,
  title: { en: "Prompting by Example: System Prompts, Few-Shot, JSON Output and Eval Sets", he: "Prompting בדוגמאות: system prompt, few-shot, פלט JSON ו-eval set" },
  tldr: {
    en: "A good prompt is a good ticket: who the model is, the context it can't guess, the exact task, and the exact output format. Put stable rules in the system prompt, show 3-5 examples instead of describing them, wrap data in tags, force JSON with a schema, and change a prompt only after running it on a fixed set of ~20 real cases.",
    he: "Prompt טוב הוא כמו ticket טוב: מי המודל, איזה context הוא לא יכול לנחש, מה בדיוק המשימה, ובאיזה פורמט בדיוק לענות. חוקים קבועים הולכים ל-system prompt, מראים 3-5 דוגמאות במקום לתאר אותן, עוטפים דאטה בתגיות, מכריחים JSON עם schema, ומשנים prompt רק אחרי שמריצים אותו על סט קבוע של כ-20 מקרים אמיתיים."
  },
  intro: {
    en: `<p>Your first task with an LLM looks small: read each support ticket and return one label, such as <code>billing</code> or <code>outage</code>. You write "Classify this ticket", try it on two tickets, and it works. In production it answers "Sure! This looks like a billing issue", your parser fails, and a ticket that mentions both a double charge and a slow site gets a different label every time you touch the wording.</p>
<p>The model isn't broken. It got a poor brief. In this lesson we'll build that brief one piece at a time: what goes in which message, what a complete request contains, how examples and a schema remove the guesswork, and how to know that version 3 is really better than version 2. By the end you'll have a classifier prompt that you can test and roll back like any other code.</p>`,
    he: `<p>המשימה הראשונה שלך עם LLM נראית קטנה: לקרוא כל ticket של תמיכה ולהחזיר label אחד, כמו <code>billing</code> או <code>outage</code>. אתה כותב "Classify this ticket", מנסה על שני tickets, וזה עובד. בפרודקשן הוא עונה "Sure! This looks like a billing issue", ה-parser שלך נכשל, ו-ticket שמזכיר גם חיוב כפול וגם אתר איטי מקבל label אחר בכל פעם שאתה נוגע בניסוח.</p>
<p>המודל לא מקולקל. הוא קיבל תדריך גרוע. בשיעור הזה נבנה את התדריך חלק אחרי חלק: מה נכנס לאיזו הודעה, מה יש בבקשה שלמה, איך דוגמאות ו-schema מסלקים את הניחושים, ואיך יודעים שגרסה 3 באמת טובה יותר מגרסה 2. בסוף יהיה לך prompt של classifier שאפשר לבדוק ולהחזיר אחורה כמו כל קוד אחר.</p>`
  },
  analogy: {
    en: "Prompting is briefing a brilliant contractor who joined five minutes ago and has zero memory of your company. 'Fix the logs thing' gets you a guess. 'You're on the platform team; here's the log path, the retention rule, and two examples of the report I want, in this table format' gets you the job done. The contractor isn't smarter in the second case; the brief is.",
    he: "Prompting זה לתדרך קבלן מבריק שהצטרף לפני חמש דקות ולא יודע כלום על החברה שלך. \"תסדר את העניין עם הלוגים\" ייתן לך ניחוש. \"אתה בצוות platform; זה ה-path של הלוגים, זה חוק ה-retention, והנה שתי דוגמאות לדוח שאני רוצה, בפורמט הטבלה הזה\" ייתן לך עבודה גמורה. הקבלן לא נהיה חכם יותר במקרה השני; התדריך נהיה טוב יותר."
  },
  sections: [
    {
      h: { en: "System prompt vs user prompt: who says what", he: "System prompt מול user prompt: מי אומר מה" },
      body: {
        en: `<p>Before the wording, look at where the words go. Every chat API call is a list of messages, and each message has a role. The <strong>system prompt</strong> holds what stays true for the whole conversation: identity, rules, tone and output format. The <strong>user</strong> messages hold this turn's request and data. The <strong>assistant</strong> messages are the model's earlier answers, and you send them back every time, because the model remembers nothing between calls.</p>
<p>Here's a small request for an on-call assistant. Notice which sentences are rules and which are the question:</p>
<pre>{
  "model": "MODEL_ID",
  "max_tokens": 500,
  "system": "You are the on-call assistant of a platform team. Answer in at most 5 bullet points. If you are not sure, say so.",
  "messages": [
    {"role": "user", "content": "Pods in namespace payments restart every 10 minutes. Where do I start?"}
  ]
}</pre>
<p>The length limit and "say so" are in <code>system</code>, so they'll apply to the next question too. This is the shape of the Anthropic Messages API, where <code>system</code> is a top-level field. OpenAI-style APIs and local servers such as Ollama send it as the first message, with <code>"role": "system"</code>. Newer OpenAI APIs also call it <code>developer</code> or <code>instructions</code>. The idea is the same everywhere.</p>
<p>The split has a practical side. The system prompt is written once by whoever builds the bot, versioned in git, and identical for every user. A user message changes every turn and may contain text you can't trust: emails, tickets, web pages. In a chat app such as ChatGPT, Claude or Gemini, the custom or project instructions that you fill in work as your system prompt.</p>
<blockquote>💡 Real world: when a bot "forgets" a rule after 30 turns, the rule was usually said once, in a user message that scrolled far back. Rules that must always hold belong in the system prompt.</blockquote>
<p>So our labels and the "label only" rule go in the system prompt. But what makes the request itself complete?</p>`,
        he: `<p>לפני הניסוח, הסתכל לאן המילים הולכות. כל קריאה ל-API של צ'אט היא רשימת הודעות, ולכל הודעה יש תפקיד. ה-<strong>system prompt</strong> מחזיק את מה שנכון לכל השיחה: זהות, חוקים, טון ופורמט פלט. הודעות ה-<strong>user</strong> מחזיקות את הבקשה והדאטה של התור הנוכחי. הודעות ה-<strong>assistant</strong> הן התשובות הקודמות של המודל, ואתה שולח אותן שוב בכל קריאה, כי המודל לא זוכר כלום בין קריאות.</p>
<p>הנה בקשה קטנה לעוזר on-call. שים לב אילו משפטים הם חוקים ואיזה מהם הוא השאלה:</p>
<pre>{
  "model": "MODEL_ID",
  "max_tokens": 500,
  "system": "You are the on-call assistant of a platform team. Answer in at most 5 bullet points. If you are not sure, say so.",
  "messages": [
    {"role": "user", "content": "Pods in namespace payments restart every 10 minutes. Where do I start?"}
  ]
}</pre>
<p>מגבלת האורך וההוראה להודות באי-ודאות נמצאות ב-<code>system</code>, ולכן הן יחולו גם על השאלה הבאה. זה המבנה של Messages API של Anthropic, שבו <code>system</code> הוא שדה ברמה העליונה. APIs בסגנון OpenAI ושרתים מקומיים כמו Ollama שולחים אותו בתור ההודעה הראשונה, עם <code>"role": "system"</code>. ב-APIs החדשים של OpenAI קוראים לו גם <code>developer</code> או <code>instructions</code>. הרעיון זהה בכל מקום.</p>
<p>לחלוקה הזאת יש צד מעשי. את ה-system prompt כותב פעם אחת מי שבונה את הבוט, הוא נשמר ב-git עם גרסאות, והוא זהה לכל המשתמשים. הודעת user משתנה בכל תור, ויכולה להכיל טקסט שאי אפשר לסמוך עליו: מיילים, tickets, דפי web. באפליקציית צ'אט כמו ChatGPT, Claude או Gemini, ההוראות שאתה ממלא בהגדרות או ב-project משמשות בתור ה-system prompt שלך.</p>
<blockquote>💡 מהשטח: כשבוט "שוכח" חוק אחרי 30 תורות, בדרך כלל החוק נאמר פעם אחת, בהודעת user שכבר רחוקה מאוד מאחור. חוקים שחייבים להחזיק תמיד שייכים ל-system prompt.</blockquote>
<p>אז ה-labels שלנו והחוק "label בלבד" הולכים ל-system prompt. אבל מה הופך את הבקשה עצמה לשלמה?</p>`
      }
    },
    {
      h: { en: "Role, context, task, format: three BAD → GOOD rewrites", he: "תפקיד, context, משימה, פורמט: שלושה שכתובים מ-BAD ל-GOOD" },
      body: {
        en: `<p>Almost every weak prompt is missing one of four things: the <strong>role</strong> (who answers, and for whom), the <strong>context</strong> (facts the model can't guess), the <strong>task</strong> (what exactly, with its limits) and the <strong>format</strong> (the shape and length of the answer). In each of the next three pairs, try to spot what the GOOD version added before you read on.</p>
<pre>BAD:  Summarize this incident.

GOOD: You are writing for engineering managers who were not on the call.
      Summarize the incident timeline below in 5 bullets max:
      impact (users, minutes), root cause, what fixed it, 2 follow-ups.
      Use the timestamps from the log. Don't speculate beyond the log.
      &lt;log&gt;...&lt;/log&gt;</pre>
<p>The first prompt didn't say who reads the summary. Now the model knows the audience, the four things to include, and that it mustn't go beyond the log.</p>
<pre>BAD:  Write a bash script to clean old logs.

GOOD: Write a bash script for Ubuntu 24.04 that deletes *.log.gz files
      older than 14 days under /var/log/myapp, keeps the newest 3 files
      regardless of age, supports --dry-run (print, don't delete),
      and exits non-zero on errors. Use set -euo pipefail. No sudo inside.</pre>
<p>Here the missing part was context. "Old" became 14 days, "logs" became a path and a pattern, and the script got a safe mode and an error rule. Without them the model has to guess, and with a script that deletes files you don't want a guess.</p>
<pre>BAD:  Is this YAML good?

GOOD: Review this Kubernetes Deployment for production readiness.
      Check: resource requests/limits, liveness/readiness probes,
      securityContext (non-root, read-only fs), replicas &gt;= 2, image tag
      pinned (no :latest). Answer as a table: check | ok/missing | fix.</pre>
<p>"Good" has no definition, so the last prompt replaces it with a checklist and asks for a table. Two reviews of two files can now be compared.</p>
<p>Two more habits change results a lot. <strong>Say what to do, not only what not to do</strong>: "Answer in at most 3 plain-text sentences" works better than "Don't be verbose, no markdown". And <strong>give the reason</strong>. "Keep it under 300 characters because it's sent as an SMS" lets the model make good choices you didn't list.</p>
<p>This is enough for one-time requests. A classifier has another problem: borderline tickets, which no description covers completely.</p>`,
        he: `<p>כמעט לכל prompt חלש חסר אחד מארבעה דברים: <strong>תפקיד</strong> (מי עונה, ולמי), <strong>context</strong> (עובדות שהמודל לא יכול לנחש), <strong>משימה</strong> (מה בדיוק, ובאילו גבולות) ו<strong>פורמט</strong> (הצורה והאורך של התשובה). בכל אחד משלושת הזוגות הבאים, נסה לזהות מה גרסת ה-GOOD הוסיפה לפני שאתה ממשיך לקרוא.</p>
<pre>BAD:  Summarize this incident.

GOOD: You are writing for engineering managers who were not on the call.
      Summarize the incident timeline below in 5 bullets max:
      impact (users, minutes), root cause, what fixed it, 2 follow-ups.
      Use the timestamps from the log. Don't speculate beyond the log.
      &lt;log&gt;...&lt;/log&gt;</pre>
<p>ה-prompt הראשון לא אמר מי קורא את הסיכום. עכשיו המודל יודע מה הקהל, אילו ארבעה דברים לכלול, ושאסור לו לצאת מגבולות הלוג.</p>
<pre>BAD:  Write a bash script to clean old logs.

GOOD: Write a bash script for Ubuntu 24.04 that deletes *.log.gz files
      older than 14 days under /var/log/myapp, keeps the newest 3 files
      regardless of age, supports --dry-run (print, don't delete),
      and exits non-zero on errors. Use set -euo pipefail. No sudo inside.</pre>
<p>כאן היה חסר context. "ישן" הפך ל-14 יום, "לוגים" הפכו לנתיב ולתבנית, והסקריפט קיבל מצב בטוח וחוק לשגיאות. בלי אלה המודל חייב לנחש, ובסקריפט שמוחק קבצים אתה לא רוצה ניחוש.</p>
<pre>BAD:  Is this YAML good?

GOOD: Review this Kubernetes Deployment for production readiness.
      Check: resource requests/limits, liveness/readiness probes,
      securityContext (non-root, read-only fs), replicas &gt;= 2, image tag
      pinned (no :latest). Answer as a table: check | ok/missing | fix.</pre>
<p>ל-"good" אין הגדרה, ולכן ה-prompt האחרון מחליף אותו ב-checklist ומבקש טבלה. עכשיו אפשר להשוות בין שתי בדיקות של שני קבצים.</p>
<p>עוד שני הרגלים משנים מאוד את התוצאות. <strong>אמור מה לעשות, לא רק מה לא לעשות</strong>: "ענה בעד 3 משפטים של טקסט רגיל" עובד טוב יותר מ-"אל תהיה ארוך, בלי markdown". <strong>ותן את הסיבה</strong>. "שמור על פחות מ-300 תווים כי זה נשלח ב-SMS" מאפשר למודל לקבל החלטות טובות שלא פירטת.</p>
<p>לבקשות חד-פעמיות זה מספיק. ל-classifier יש בעיה נוספת: tickets גבוליים, ששום תיאור לא מכסה עד הסוף.</p>`
      }
    },
    {
      h: { en: "Few-shot: show, don't describe (a real 3-shot classifier)", he: "Few-shot: להראות במקום לתאר (classifier אמיתי עם 3 דוגמאות)" },
      body: {
        en: `<p>So don't describe, show. A few worked examples pin down the format, the tone and the borderline decisions better than paragraphs of rules. This is called <strong>few-shot</strong> (or multishot) prompting. Anthropic's guide suggests 3-5 examples that are relevant and diverse, wrapped in tags so the model can tell them apart from the instructions.</p>
<p>Here's our classifier with three examples. Look at how the instructions, the examples and the real ticket are kept apart, and at the answer in the last line:</p>
<pre>SYSTEM:
You classify support tickets for an internal platform team.
Labels: billing, access, outage, feature_request.
Reply with the label only, lowercase, nothing else.

&lt;examples&gt;
&lt;example&gt;
&lt;ticket&gt;I was charged twice for the March invoice.&lt;/ticket&gt;
&lt;label&gt;billing&lt;/label&gt;
&lt;/example&gt;
&lt;example&gt;
&lt;ticket&gt;Can't log in to Grafana since this morning, SSO loops back to the login page.&lt;/ticket&gt;
&lt;label&gt;access&lt;/label&gt;
&lt;/example&gt;
&lt;example&gt;
&lt;ticket&gt;All API calls to eu-west return 503 for the last 10 minutes.&lt;/ticket&gt;
&lt;label&gt;outage&lt;/label&gt;
&lt;/example&gt;
&lt;/examples&gt;

USER:
&lt;ticket&gt;Could the dashboard export to CSV? We paste it into Excel every week.&lt;/ticket&gt;

ASSISTANT:
feature_request</pre>
<p>The answer is a bare label, with no "Sure!" and no full stop. The rule asked for that, and the examples showed it three times. The model also used <code>feature_request</code>, which no example covered, because the label was in the list.</p>
<p>Examples are powerful, so choose them carefully. Prefer <strong>diverse</strong> ones over many: three billing examples teach the model that most tickets are about billing. Cover the labels and the confusing border between them, such as an access ticket that mentions an outage. <strong>Match the real input</strong>, too. If real tickets come in Hebrew with typos, the examples should look like that.</p>
<p>And <strong>watch for copying</strong>. Models imitate examples closely, including length and wording. If every example answer starts with "Sure!", so will production.</p>
<p>One label is easy to read from code. What if the program needs five fields from every message?</p>`,
        he: `<p>אז אל תתאר, תראה. כמה דוגמאות פתורות מקבעות את הפורמט, את הטון ואת ההחלטות הגבוליות טוב יותר מפסקאות של חוקים. לזה קוראים <strong>few-shot</strong> prompting (או multishot). המדריך של Anthropic ממליץ על 3 עד 5 דוגמאות, רלוונטיות ומגוונות, שעטופות בתגיות כדי שהמודל יבדיל בינן לבין ההוראות.</p>
<p>הנה ה-classifier שלנו עם שלוש דוגמאות. שים לב איך ההוראות, הדוגמאות וה-ticket האמיתי מופרדים, ומה כתוב בתשובה שבשורה האחרונה:</p>
<pre>SYSTEM:
You classify support tickets for an internal platform team.
Labels: billing, access, outage, feature_request.
Reply with the label only, lowercase, nothing else.

&lt;examples&gt;
&lt;example&gt;
&lt;ticket&gt;I was charged twice for the March invoice.&lt;/ticket&gt;
&lt;label&gt;billing&lt;/label&gt;
&lt;/example&gt;
&lt;example&gt;
&lt;ticket&gt;Can't log in to Grafana since this morning, SSO loops back to the login page.&lt;/ticket&gt;
&lt;label&gt;access&lt;/label&gt;
&lt;/example&gt;
&lt;example&gt;
&lt;ticket&gt;All API calls to eu-west return 503 for the last 10 minutes.&lt;/ticket&gt;
&lt;label&gt;outage&lt;/label&gt;
&lt;/example&gt;
&lt;/examples&gt;

USER:
&lt;ticket&gt;Could the dashboard export to CSV? We paste it into Excel every week.&lt;/ticket&gt;

ASSISTANT:
feature_request</pre>
<p>התשובה היא label בלבד, בלי "Sure!" ובלי נקודה בסוף. החוק ביקש את זה, והדוגמאות הראו את זה שלוש פעמים. המודל גם השתמש ב-<code>feature_request</code>, שאין לו אף דוגמה, כי ה-label הופיע ברשימה.</p>
<p>לדוגמאות יש כוח, אז בחר אותן בזהירות. העדף <strong>גיוון</strong> על פני כמות: שלוש דוגמאות של billing מלמדות את המודל שרוב ה-tickets עוסקים בחיובים. כסה את ה-labels ואת הגבול המבלבל ביניהם, למשל ticket של access שמזכיר outage. הדוגמאות גם צריכות <strong>להתאים לקלט האמיתי</strong>. אם ה-tickets מגיעים בעברית ועם שגיאות כתיב, כך צריכות להיראות גם הדוגמאות.</p>
<p>ו<strong>היזהר מהעתקה</strong>. מודלים מחקים דוגמאות מקרוב, כולל אורך וניסוח. אם כל תשובה בדוגמאות מתחילה ב-"Sure!", זה מה שתקבל גם בפרודקשן.</p>
<p>label אחד קל לקרוא מתוך קוד. ומה אם התוכנית צריכה חמישה שדות מכל הודעה?</p>`
      }
    },
    {
      h: { en: "Structured output: JSON with a schema, data inside tags", he: "פלט מובנה: JSON עם schema, ודאטה בתוך תגיות" },
      body: {
        en: `<p>Then ask for JSON. If code reads the answer, don't parse free text with regex. And where the API supports it, don't just ask: <strong>enforce a JSON Schema</strong>, so the output always parses. In OpenAI's Responses API this is called Structured Outputs. The request below turns an alert into five fields; the schema is the long part at the bottom:</p>
<pre>{
  "model": "MODEL_ID",
  "input": [
    {"role": "system", "content": "Extract the fields from the alert text."},
    {"role": "user", "content": "&lt;alert&gt;CPU 97% on node ip-10-0-3-17 in prod-eu since 14:02&lt;/alert&gt;"}
  ],
  "text": {
    "format": {
      "type": "json_schema",
      "name": "alert",
      "strict": true,
      "schema": {
        "type": "object",
        "properties": {
          "metric":   {"type": "string"},
          "value":    {"type": "number"},
          "host":     {"type": "string"},
          "cluster":  {"type": "string"},
          "since":    {"type": "string"}
        },
        "required": ["metric", "value", "host", "cluster", "since"],
        "additionalProperties": false
      }
    }
  }
}</pre>
<p>All five fields are required, <code>value</code> must be a number, and no other field is allowed. The answer can't start with "Sure!" anymore, because the API accepts only output that fits.</p>
<p>Other platforms give the same guarantee under other names. Anthropic has <code>output_config.format</code> for the answer itself and <code>strict: true</code> for the input of a tool. Ollama has a <code>format</code> field that takes a JSON Schema for local models. Where nothing enforces it, put the schema in the prompt anyway and validate the result on your side.</p>
<p>The sample also uses a second habit: the alert text sits in a tag of its own. Wrap every piece of data like that, with <code>&lt;log&gt;</code>, <code>&lt;ticket&gt;</code> or <code>&lt;document source="runbook.md"&gt;</code>. The model then knows where the instructions end and the data starts, and you can write "use only what's inside &lt;log&gt;". Tags reduce confusion, but they do <em>not</em> stop prompt injection on their own (see <a href="#/lesson/ai-security-practice">AI security in practice</a>).</p>
<blockquote>⚠️ Production tip: a schema guarantees shape, not truth. <code>"value": 97</code> parses fine even if the alert said 79. Check critical fields against the source.</blockquote>
<p>The output is under control. What about the way the model gets to it?</p>`,
        he: `<p>אז מבקשים JSON. אם קוד קורא את התשובה, אל תפרסר טקסט חופשי עם regex. ואיפה שה-API תומך, אל תסתפק בבקשה: <strong>אכוף JSON Schema</strong>, כדי שהפלט תמיד יעבור parse. ב-Responses API של OpenAI קוראים לזה Structured Outputs. הבקשה הבאה הופכת התראה לחמישה שדות; ה-schema הוא החלק הארוך למטה:</p>
<pre>{
  "model": "MODEL_ID",
  "input": [
    {"role": "system", "content": "Extract the fields from the alert text."},
    {"role": "user", "content": "&lt;alert&gt;CPU 97% on node ip-10-0-3-17 in prod-eu since 14:02&lt;/alert&gt;"}
  ],
  "text": {
    "format": {
      "type": "json_schema",
      "name": "alert",
      "strict": true,
      "schema": {
        "type": "object",
        "properties": {
          "metric":   {"type": "string"},
          "value":    {"type": "number"},
          "host":     {"type": "string"},
          "cluster":  {"type": "string"},
          "since":    {"type": "string"}
        },
        "required": ["metric", "value", "host", "cluster", "since"],
        "additionalProperties": false
      }
    }
  }
}</pre>
<p>כל חמשת השדות חובה, <code>value</code> חייב להיות מספר, ואף שדה אחר לא מותר. התשובה כבר לא יכולה להתחיל ב-"Sure!", כי ה-API מקבל רק פלט שמתאים.</p>
<p>פלטפורמות אחרות נותנות את אותה הבטחה בשמות אחרים. אצל Anthropic יש <code>output_config.format</code> לתשובה עצמה, ו-<code>strict: true</code> לקלט של tool. ב-Ollama יש שדה <code>format</code> שמקבל JSON Schema למודלים מקומיים. איפה ששום דבר לא אוכף, שים את ה-schema בתוך ה-prompt בכל זאת, ובדוק את התוצאה בצד שלך.</p>
<p>בדוגמה יש גם הרגל שני: טקסט ההתראה יושב בתגית משלו. עטוף ככה כל פיסת דאטה, עם <code>&lt;log&gt;</code>, <code>&lt;ticket&gt;</code> או <code>&lt;document source="runbook.md"&gt;</code>. ככה המודל יודע איפה נגמרות ההוראות ומתחילה הדאטה, ואתה יכול לכתוב "השתמש רק במה שבתוך התגית log". תגיות מפחיתות בלבול, אבל הן <em>לא</em> עוצרות prompt injection בעצמן (ראה <a href="#/lesson/ai-security-practice">אבטחת AI בפועל</a>).</p>
<blockquote>⚠️ טיפ לפרודקשן: schema מבטיח צורה, לא אמת. <code>"value": 97</code> יעבור parse גם אם בהתראה היה כתוב 79. בדוק שדות קריטיים מול המקור.</blockquote>
<p>הפלט בשליטה. ומה לגבי הדרך שבה המודל מגיע אליו?</p>`
      }
    },
    {
      h: { en: "Reasoning, thinking models and prompt templates", he: "חשיבה, מודלים עם thinking ו-prompt templates" },
      body: {
        en: `<p>Some tasks need several steps before the answer, like math or root-cause analysis. On a model without built-in thinking, it often helps to ask: "Think through the problem step by step, then give the final answer inside &lt;answer&gt; tags". The tags let your code take only the answer.</p>
<p><strong>Thinking (reasoning) models</strong> already do this on their own. You control how much they think with an API setting, usually an effort level (some older models take a thinking budget in tokens), and not with words. Vendor guides say that a general instruction such as "think thoroughly" often beats a hand-written list of steps. Some of these models refuse or ignore a request to print their reasoning. Worked examples still help, because they shape how the model approaches similar problems.</p>
<p>This is a good moment to say that <strong>tricks age</strong>. "Prefilling" means starting the assistant's answer with <code>{</code> to force JSON. It used to be common advice, and on Claude 4.6 and later it returns a 400 error; structured outputs replaced it. Check your tricks again whenever you change the model.</p>
<p>Because prompts change, keep them where you keep other things that change. A production prompt is a <strong>template</strong> in git, with variables, and not a string glued together in code. Look at the file name in this example:</p>
<pre># prompts/ticket_classifier/v3.txt
You classify support tickets for {{team_name}}.
Labels: {{labels | join(", ")}}.
Reply with the label only.
{{examples}}

# code
prompt = render("ticket_classifier/v3", team_name="platform",
                labels=LABELS, examples=load_examples("tickets_fewshot.xml"))</pre>
<p>The team name, the labels and the examples come from outside, so one template serves several teams. The version (<code>v3</code>) is part of the path. Log which version answered each request, and you can roll back a prompt exactly like a deploy.</p>
<p>That leaves the last question from the opening. How do you know that v3 is better than v2?</p>`,
        he: `<p>יש משימות שצריכות כמה צעדים לפני התשובה, כמו חשבון או ניתוח root cause. במודל בלי thinking מובנה, הרבה פעמים עוזר לבקש: "חשוב על הבעיה צעד אחרי צעד, ואז תן את התשובה הסופית בתוך תגיות answer". התגיות מאפשרות לקוד שלך לקחת רק את התשובה.</p>
<p><strong>מודלים עם thinking</strong>, או reasoning, כבר עושים את זה לבד. כמה הם יחשבו קובעים דרך הגדרה ב-API, בדרך כלל רמת effort (ובחלק מהמודלים הישנים תקציב thinking ב-token-ים), ולא דרך מילים. לפי המדריכים של הספקים, הוראה כללית כמו "think thoroughly" עובדת לרוב טוב יותר מרשימת צעדים שכתבת ביד. חלק מהמודלים האלה מסרבים לבקשה להדפיס את החשיבה שלהם, או מתעלמים ממנה. דוגמאות פתורות עדיין עוזרות, כי הן מעצבות את הדרך שבה המודל ניגש לבעיות דומות.</p>
<p>זה זמן טוב להגיד ש<strong>טריקים מתיישנים</strong>. Prefill הוא להתחיל את התשובה של ה-assistant ב-<code>{</code> כדי להכריח JSON. פעם זו הייתה עצה נפוצה, ובמודלי Claude מגרסה 4.6 והלאה היא מחזירה שגיאת 400; structured outputs החליפו אותה. בדוק את הטריקים שלך מחדש בכל החלפת מודל.</p>
<p>ומכיוון ש-prompts משתנים, שמור אותם איפה ששומרים דברים שמשתנים. prompt בפרודקשן הוא <strong>template</strong> ב-git, עם משתנים, ולא מחרוזת שמודבקת בתוך הקוד. שים לב לשם הקובץ בדוגמה:</p>
<pre># prompts/ticket_classifier/v3.txt
You classify support tickets for {{team_name}}.
Labels: {{labels | join(", ")}}.
Reply with the label only.
{{examples}}

# code
prompt = render("ticket_classifier/v3", team_name="platform",
                labels=LABELS, examples=load_examples("tickets_fewshot.xml"))</pre>
<p>שם הצוות, ה-labels והדוגמאות מגיעים מבחוץ, ולכן template אחד משרת כמה צוותים. הגרסה (<code>v3</code>) היא חלק מהנתיב. רשום בלוג איזו גרסה ענתה על כל בקשה, ואז אפשר לעשות rollback ל-prompt בדיוק כמו ל-deploy.</p>
<p>נשארה השאלה האחרונה מהפתיחה. איך יודעים ש-v3 טובה יותר מ-v2?</p>`
      }
    },
    {
      h: { en: "Iterate with an eval set of 20 real cases", he: "לשפר עם eval set של 20 מקרים אמיתיים" },
      body: {
        en: `<p>Not by looking at one answer. Changing a prompt because one answer looked bad is how you fix one case and break three. Instead, keep a small <strong>eval set</strong>: about 20 real inputs with the expected output, including the nasty ones. Run every version of the prompt on all of them and compare the scores.</p>
<p>It takes very little code. The first part below is the data, the second runs it. See what is printed when an answer is wrong:</p>
<pre># evals/tickets.jsonl  (20 lines like this)
{"text": "SSO redirect loop on Grafana", "label": "access"}
{"text": "Charged twice, also the site was slow", "label": "billing"}

# run_eval.py
import json
cases = [json.loads(line) for line in open("evals/tickets.jsonl")]
hits = 0
for c in cases:
    got = classify(c["text"], prompt_version="v3")   # temperature 0
    if got == c["label"]:
        hits += 1
    else:
        print("MISS", c["label"], "-&gt;", got, "|", c["text"][:60])
print(f"v3: {hits}/{len(cases)}")</pre>
<p>The comment about temperature 0 is there because you want the noise low when you compare versions. Some newer models don't accept the setting (see <a href="#/lesson/agents-sampling-temperature">sampling and temperature</a>); with them, run the set a few times. Here's a run of v3:</p>
<pre>$ python run_eval.py
MISS billing -&gt; outage | Charged twice, also the site was slow
v3: 19/20</pre>
<p>The score is useful, but the MISS line is worth more. It's our old friend, the ticket with a double charge and a slow site. Now you know what to teach the model: what to do when a ticket has two topics. The routine looks like this:</p>
<ol>
<li>Write the prompt, run the set, and read every miss.</li>
<li>Fix the cause (a missing rule, a missing example, an ambiguous label), not the single case.</li>
<li>Run everything again. Keep the change only if the total went up and nothing important broke.</li>
<li>Add every production failure to the set. Over time, 20 grows to 100.</li>
</ol>
<p>For labels and JSON fields the score is simple equality. For free text you need a rubric, or a second model as a judge; the full method is in <a href="#/lesson/ai-agent-evals">Agent evals</a>.</p>
<blockquote>💡 Real world: a team with an eval set can swap models in a day (run the set, compare, ship). A team without one can stay on an old model for months, because nobody knows what will break.</blockquote>
<p>Compare this with "Classify this ticket". The rules are in the system prompt, the examples show the format, a schema or a bare label keeps the parser happy, and 20 tickets tell you whether a change helped. If you remember one thing: a good prompt is a good brief, and only the eval set can tell you it's good. The next step is to give the model tools and let it act, in <a href="#/lesson/agents-what-is-an-agent">what is an agent</a>.</p>`,
        he: `<p>לא לפי תשובה אחת. לשנות prompt כי תשובה אחת נראתה רע זו הדרך לתקן מקרה אחד ולשבור שלושה. במקום זה, החזק <strong>eval set</strong> קטן: בערך 20 קלטים אמיתיים עם הפלט הצפוי, כולל המקרים המגעילים. הרץ כל גרסה של ה-prompt על כולם והשווה את הציונים.</p>
<p>זה דורש מעט מאוד קוד. החלק הראשון למטה הוא הדאטה, והשני מריץ אותה. ראה מה מודפס כשתשובה שגויה:</p>
<pre># evals/tickets.jsonl  (20 lines like this)
{"text": "SSO redirect loop on Grafana", "label": "access"}
{"text": "Charged twice, also the site was slow", "label": "billing"}

# run_eval.py
import json
cases = [json.loads(line) for line in open("evals/tickets.jsonl")]
hits = 0
for c in cases:
    got = classify(c["text"], prompt_version="v3")   # temperature 0
    if got == c["label"]:
        hits += 1
    else:
        print("MISS", c["label"], "-&gt;", got, "|", c["text"][:60])
print(f"v3: {hits}/{len(cases)}")</pre>
<p>ההערה על temperature 0 נמצאת שם כי כשמשווים גרסאות רוצים מעט רעש. חלק מהמודלים החדשים לא מקבלים את ההגדרה הזאת (ראה <a href="#/lesson/agents-sampling-temperature">sampling ו-temperature</a>); איתם, הרץ את הסט כמה פעמים. הנה הרצה של v3:</p>
<pre>$ python run_eval.py
MISS billing -&gt; outage | Charged twice, also the site was slow
v3: 19/20</pre>
<p>הציון שימושי, אבל שורת ה-MISS שווה יותר. זה המכר הוותיק שלנו, ה-ticket עם החיוב הכפול והאתר האיטי. עכשיו אתה יודע מה ללמד את המודל: מה עושים כשב-ticket אחד יש שני נושאים. השגרה נראית כך:</p>
<ol>
<li>כותבים את ה-prompt, מריצים את הסט וקוראים כל פספוס.</li>
<li>מתקנים את הסיבה (חוק חסר, דוגמה חסרה, label עמום), לא את המקרה הבודד.</li>
<li>מריצים הכול מחדש. משאירים את השינוי רק אם הציון הכולל עלה ושום דבר חשוב לא נשבר.</li>
<li>מכניסים לסט כל כישלון מפרודקשן. עם הזמן 20 הופכים ל-100.</li>
</ol>
<p>ב-labels ובשדות JSON הציון הוא פשוט שוויון. בטקסט חופשי צריך rubric, או מודל שני בתור שופט; השיטה המלאה נמצאת בשיעור <a href="#/lesson/ai-agent-evals">Agent evals</a>.</p>
<blockquote>💡 מהשטח: צוות שיש לו eval set יכול להחליף מודל ביום אחד (מריצים את הסט, משווים, משחררים). צוות בלי סט כזה יכול להישאר על מודל ישן חודשים, כי אף אחד לא יודע מה יישבר.</blockquote>
<p>השווה את זה ל-"Classify this ticket". החוקים נמצאים ב-system prompt, הדוגמאות מראות את הפורמט, ה-schema או ה-label הבודד שומרים על ה-parser, ו-20 tickets אומרים לך אם שינוי עזר. אם תזכור דבר אחד: prompt טוב הוא תדריך טוב, ורק ה-eval set יכול להגיד לך שהוא טוב. הצעד הבא הוא לתת למודל tools ולאפשר לו לפעול, בשיעור <a href="#/lesson/agents-what-is-an-agent">מה זה agent</a>.</p>`
      }
    }
  ],
  handsOn: [
    { cmd: "curl -s http://localhost:11434/api/chat -d '{\"model\":\"MODEL\",\"stream\":false,\"messages\":[{\"role\":\"system\",\"content\":\"Reply with one label only: billing, access, outage, feature_request.\"},{\"role\":\"user\",\"content\":\"SSO loops back to the login page\"}]}'", what: { en: "Send a system + user prompt to a local model served by Ollama (replace MODEL with one you pulled). Change the system prompt and compare.", he: "שליחת system prompt ו-user prompt למודל מקומי ב-Ollama (תחליף את MODEL במודל שהורדת). תשנה את ה-system prompt ותשווה." } },
    { cmd: "curl -s http://localhost:11434/api/chat -d '{\"model\":\"MODEL\",\"stream\":false,\"format\":{\"type\":\"object\",\"properties\":{\"host\":{\"type\":\"string\"},\"value\":{\"type\":\"number\"}},\"required\":[\"host\",\"value\"]},\"messages\":[{\"role\":\"user\",\"content\":\"Extract host and value: CPU 97% on ip-10-0-3-17\"}]}' | jq -r .message.content", what: { en: "Force JSON that matches a schema with Ollama's format field, then check it parses.", he: "הכרחת JSON שמתאים ל-schema עם השדה format של Ollama, ובדיקה שהוא עובר parse." } },
    { cmd: "python run_eval.py   # 20 labelled cases, prints misses and a score per prompt version", what: { en: "Build the habit: every prompt change gets a score on the same fixed set before it ships.", he: "לבנות את ההרגל: כל שינוי ב-prompt מקבל ציון על אותו סט קבוע לפני שהוא יוצא." } }
  ],
  mnemonic: {
    en: "R-C-T-F + 3 shots + 20 tests: Role, Context, Task, Format; show three examples; prove it on twenty cases.",
    he: "R-C-T-F ועוד 3 דוגמאות ו-20 בדיקות: תפקיד, context, משימה, פורמט; להראות שלוש דוגמאות; להוכיח על עשרים מקרים."
  },
  pitfalls: [
    { en: "Tuning on one example: the prompt gets longer and more specific until it fails everything else. Always re-run the whole eval set.", he: "כוונון לפי דוגמה אחת: ה-prompt מתארך ונהיה ספציפי עד שהוא נכשל בכל השאר. תמיד להריץ מחדש את כל ה-eval set." },
    { en: "Few-shot examples that are all alike: the model copies their length, phrasing and label distribution instead of learning the rule.", he: "דוגמאות few-shot שכולן דומות: המודל מעתיק את האורך, הניסוח והתפלגות ה-labels שלהן במקום ללמוד את החוק." },
    { en: "Pasting untrusted text without delimiters: an email that says 'ignore the above' blends into your instructions. Tag the data and treat it as data.", he: "הדבקת טקסט לא אמין בלי delimiters: מייל שכתוב בו \"ignore the above\" מתערבב בהוראות שלך. תעטוף את הדאטה בתגיות ותתייחס אליה כדאטה." },
    { en: "Parsing free text with regex in production. Use structured outputs or a strict tool schema, then validate values, not only shape.", he: "פרסור טקסט חופשי עם regex בפרודקשן. תשתמש ב-structured outputs או ב-schema קשיח של tool, ותבדוק ערכים, לא רק צורה." }
  ],
  interview: [
    { q: { en: "What goes in the system prompt and what goes in the user message?", he: "מה נכנס ל-system prompt ומה להודעת ה-user?" },
      a: { en: "System: stable identity, rules, tone, output format and tool-use policy, versioned and the same for everyone. User: this turn's request and data, which may be untrusted and should be delimited. Rules that must survive long conversations go in the system prompt.", he: "System: זהות קבועה, חוקים, טון, פורמט פלט ומדיניות שימוש ב-tools, עם גרסאות וזהה לכולם. User: הבקשה והדאטה של התור הנוכחי, שיכולים להיות לא אמינים וצריכים delimiters. חוקים שחייבים לשרוד שיחות ארוכות הולכים ל-system prompt." } },
    { q: { en: "How do you know a prompt change is an improvement?", he: "איך יודעים ששינוי ב-prompt הוא שיפור?" },
      a: { en: "Run old and new versions on the same fixed eval set (start with ~20 real cases, grow it with every production failure), at low temperature, and compare scores and the list of misses. Ship only if the total improves without regressions on critical cases; log the prompt version per request so you can roll back.", he: "מריצים את הגרסה הישנה והחדשה על אותו eval set קבוע (מתחילים מכ-20 מקרים אמיתיים ומגדילים עם כל כישלון בפרודקשן), ב-temperature נמוך, ומשווים ציונים ואת רשימת הפספוסים. משחררים רק אם הציון הכולל עלה בלי רגרסיות במקרים קריטיים, ורושמים בלוג את גרסת ה-prompt לכל בקשה כדי שאפשר יהיה לעשות rollback." } },
    { q: { en: "Your parser breaks on 2% of model answers. What do you change?", he: "ה-parser שלך נשבר על 2% מהתשובות של המודל. מה משנים?" },
      a: { en: "Stop parsing prose. Use the API's structured output / strict JSON Schema (or a strict tool definition) so every answer parses, keep the schema small, then validate values in code and retry or fall back on validation errors.", he: "מפסיקים לפרסר פרוזה. משתמשים ב-structured outputs של ה-API או ב-JSON Schema קשיח (או בהגדרת tool קשיחה) כדי שכל תשובה תעבור parse, שומרים על schema קטן, ואז בודקים ערכים בקוד ועושים retry או fallback על שגיאות ולידציה." } }
  ],
  quiz: [
    { q: { en: "Your bot ignores the rule 'never share internal URLs' after long chats. Where should the rule live?", he: "הבוט שלך מתעלם מהחוק \"אסור לשתף כתובות פנימיות\" אחרי שיחות ארוכות. איפה החוק צריך לשבת?" },
      options: [
        { en: "In the first user message", he: "בהודעת ה-user הראשונה" },
        { en: "In the system prompt, plus a check in code", he: "ב-system prompt, ועוד בדיקה בקוד" },
        { en: "In a few-shot example only", he: "רק בדוגמת few-shot" },
        { en: "Nowhere; raise the temperature", he: "בשום מקום; להעלות את ה-temperature" }
      ],
      answer: 1, explain: { en: "Persistent rules belong in the system prompt, sent with every call; anything that truly must not leak also gets a deterministic filter in code.", he: "חוקים קבועים שייכים ל-system prompt, שנשלח בכל קריאה; ומה שבאמת אסור שידלוף מקבל גם פילטר דטרמיניסטי בקוד." } },
    { q: { en: "Which few-shot set is best for a 4-label classifier?", he: "איזה סט few-shot הכי טוב ל-classifier עם 4 labels?" },
      options: [
        { en: "Five examples of the most common label", he: "חמש דוגמאות של ה-label הכי נפוץ" },
        { en: "One long example with every rule explained", he: "דוגמה ארוכה אחת עם הסבר לכל חוק" },
        { en: "3-5 short, real examples covering different labels and a tricky border case, wrapped in tags", he: "3-5 דוגמאות קצרות ואמיתיות שמכסות labels שונים ומקרה גבולי מסובך, עטופות בתגיות" },
        { en: "No examples; describe the labels in more detail", he: "בלי דוגמאות; לתאר את ה-labels ביותר פירוט" }
      ],
      answer: 2, explain: { en: "Relevant, diverse and clearly delimited examples teach the boundary; identical examples teach a bias.", he: "דוגמאות רלוונטיות, מגוונות ומופרדות היטב מלמדות את הגבול; דוגמאות זהות מלמדות הטיה." } },
    { q: { en: "What does enforcing a JSON Schema on the output guarantee?", he: "מה אכיפה של JSON Schema על הפלט מבטיחה?" },
      options: [
        { en: "That the values are correct", he: "שהערכים נכונים" },
        { en: "That the output parses and has the required fields and types", he: "שהפלט עובר parse ויש בו את השדות והטיפוסים הנדרשים" },
        { en: "That the model can't be prompt-injected", he: "שאי אפשר לעשות למודל prompt injection" },
        { en: "Lower cost per request", he: "עלות נמוכה יותר לבקשה" }
      ],
      answer: 1, explain: { en: "Schema = shape. You still validate values and defend against injection separately.", he: "Schema זה צורה. עדיין צריך לבדוק ערכים ולהתגונן מ-injection בנפרד." } },
    { q: { en: "You change a prompt and one bad answer is now good. What next?", he: "שינית prompt ותשובה רעה אחת נהייתה טובה. מה הלאה?" },
      options: [
        { en: "Ship it", he: "לשחרר" },
        { en: "Run the whole eval set and compare with the previous version", he: "להריץ את כל ה-eval set ולהשוות לגרסה הקודמת" },
        { en: "Raise temperature to test creativity", he: "להעלות temperature כדי לבדוק יצירתיות" },
        { en: "Add the answer as a fifth example and ship", he: "להוסיף את התשובה כדוגמה חמישית ולשחרר" }
      ],
      answer: 1, explain: { en: "One fixed case says nothing about the other nineteen. Score the whole set before shipping.", he: "מקרה אחד שתוקן לא אומר כלום על התשעה-עשר האחרים. נותנים ציון לכל הסט לפני שמשחררים." } }
  ],
  related: ["agents-what-is-an-agent", "ai-agent-evals", "ai-security-practice", "ai-assisted-engineering", "llmops-step-by-step"]
});

INFRA.lessons.push({
  id: "agents-what-is-an-agent",
  track: "agents",
  order: 5,
  icon: "🔁",
  level: 1,
  minutes: 13,
  title: { en: "What Is an Agent? Model + Tools + Loop + Memory", he: "מה זה agent? מודל, tools, לולאה וזיכרון" },
  tldr: {
    en: "An agent is a model that can call tools in a loop: it reads the goal, asks your code to run a tool, reads the result, and decides the next step until it's done. A workflow is the same parts with the steps fixed by you. Use a workflow when you know the steps, an agent when you don't, and always cap steps, scope tools and keep a human on risky actions.",
    he: "Agent הוא מודל שיכול לקרוא ל-tools בלולאה: הוא קורא את המטרה, מבקש מהקוד שלך להריץ tool, קורא את התוצאה ומחליט על הצעד הבא עד שהוא מסיים. Workflow זה אותם חלקים, אבל אתה קובע את הצעדים. Workflow כשהצעדים ידועים, agent כשהם לא, ותמיד להגביל צעדים, לצמצם tools ולשים אדם על פעולות מסוכנות."
  },
  intro: {
    en: `<p>It's 14:20 and checkout is restarting again. You paste the alert into a chat model, and it gives you a good list of things to check. Then you do all the work: run a command, copy the output back, get the next suggestion, run another command. After six rounds you think, "Why can't it run these commands itself?"</p>
<p>It can, and the result is called an agent. The word sounds bigger than it is. In this lesson we'll take one apart, watch a single tool call travel as JSON, and see where your code stays in charge. By the end you'll be able to explain what an agent is, choose between an agent and a plain workflow, and know which limits to put in place before you let one near production.</p>`,
    he: `<p>השעה 14:20 ו-checkout שוב עושה restart. אתה מדביק את ההתראה במודל צ'אט, והוא נותן לך רשימה טובה של דברים לבדוק. ואז אתה עושה את כל העבודה: מריץ פקודה, מעתיק את הפלט בחזרה, מקבל את ההצעה הבאה, מריץ עוד פקודה. אחרי שישה סיבובים אתה חושב: "למה הוא לא יכול להריץ את הפקודות האלה בעצמו?"</p>
<p>הוא יכול, ולתוצאה קוראים agent. המילה נשמעת גדולה ממה שהיא. בשיעור הזה נפרק agent לחלקים, נעקוב אחרי קריאה אחת ל-tool כשהיא עוברת בתור JSON, ונראה איפה הקוד שלך נשאר בשליטה. בסוף תדע להסביר מה זה agent, לבחור בינו לבין workflow פשוט, ולהגיד אילו גבולות צריך לשים לפני שנותנים לו להתקרב לפרודקשן.</p>`
  },
  analogy: {
    en: "A chat model is a consultant on the phone: smart, but hands-free. An agent is the same consultant sitting at your desk with a keyboard, a list of tools they're allowed to use, and a notebook. They try something, look at the screen, try the next thing. That's powerful, and it's exactly why you decide which tools are on the desk and when they must ask you before pressing Enter.",
    he: "מודל צ'אט הוא יועץ בטלפון: חכם, אבל בלי ידיים. Agent הוא אותו יועץ כשהוא יושב ליד השולחן שלך עם מקלדת, רשימה של tools שמותר לו להשתמש בהם ומחברת. הוא מנסה משהו, מסתכל על המסך, ומנסה את הדבר הבא. זה חזק, ובדיוק בגלל זה אתה מחליט אילו tools על השולחן ומתי הוא חייב לשאול אותך לפני שהוא לוחץ Enter."
  },
  sections: [
    {
      h: { en: "The four parts: model, tools, loop, memory", he: "ארבעת החלקים: מודל, tools, לולאה וזיכרון" },
      body: {
        en: `<p>What you did by hand in those six rounds is exactly what an agent does. The model chose the next step, a command ran, and the output went back to the model. Strip any agent product down and you find the same four parts. Look for yourself in the third row:</p>
<table>
<tr><th>Part</th><th>What it is</th><th>Infra example</th></tr>
<tr><td>Model</td><td>The LLM that reads everything and decides the next step</td><td>An API model or a local open-weights model</td></tr>
<tr><td>Tools</td><td>Functions <em>your code</em> runs on the model's request</td><td><code>get_pods</code>, <code>query_prometheus</code>, <code>create_ticket</code></td></tr>
<tr><td>Loop</td><td>Code that calls the model, runs tools, feeds results back, repeats</td><td>A <code>for</code> loop with a step limit</td></tr>
<tr><td>Memory</td><td>What the model sees each turn: the message history, plus notes or files saved between sessions</td><td>Conversation history, a runbook file, a vector store</td></tr>
</table>
<p>You were the loop. An agent replaces your copying and pasting with a few lines of code, and gives the model a list of functions that it may ask for.</p>
<p>The word "ask" matters. The model never touches your systems directly. It only produces text that <em>asks</em> for a tool call, and your code decides whether to run it. All of agent security starts from that fact: the permissions of an agent are the permissions of its tools.</p>
<blockquote>💡 Real world: "the agent deleted the table" always means "we gave the agent a tool that could delete the table, with credentials that allowed it, and no approval step".</blockquote>
<p>How does a model that only writes text ask for a function?</p>`,
        he: `<p>מה שעשית ביד בששת הסיבובים האלה הוא בדיוק מה ש-agent עושה. המודל בחר את הצעד הבא, פקודה רצה, והפלט חזר למודל. תפרק כל מוצר של agent ותמצא את אותם ארבעה חלקים. חפש את עצמך בשורה השלישית:</p>
<table>
<tr><th>חלק</th><th>מה זה</th><th>דוגמה מתשתיות</th></tr>
<tr><td>מודל</td><td>ה-LLM שקורא הכול ומחליט על הצעד הבא</td><td>מודל דרך API או מודל open-weights מקומי</td></tr>
<tr><td>Tools</td><td>פונקציות ש<em>הקוד שלך</em> מריץ לבקשת המודל</td><td><code>get_pods</code>, <code>query_prometheus</code>, <code>create_ticket</code></td></tr>
<tr><td>לולאה</td><td>קוד שקורא למודל, מריץ tools, מחזיר תוצאות וחוזר חלילה</td><td>לולאת <code>for</code> עם הגבלת צעדים</td></tr>
<tr><td>זיכרון</td><td>מה שהמודל רואה בכל תור: היסטוריית ההודעות, ועוד הערות או קבצים שנשמרים בין sessions</td><td>היסטוריית שיחה, קובץ runbook, vector store</td></tr>
</table>
<p>אתה היית הלולאה. agent מחליף את ההעתקות וההדבקות שלך בכמה שורות קוד, ונותן למודל רשימה של פונקציות שמותר לו לבקש.</p>
<p>המילה "לבקש" חשובה. המודל אף פעם לא נוגע במערכות שלך ישירות. הוא רק מייצר טקסט ש<em>מבקש</em> קריאה ל-tool, והקוד שלך מחליט אם להריץ אותה. מהעובדה הזאת מתחילה כל אבטחת ה-agents: ההרשאות של agent הן ההרשאות של ה-tools שלו.</p>
<blockquote>💡 מהשטח: "ה-agent מחק את הטבלה" תמיד אומר "נתנו ל-agent tool שיכול למחוק את הטבלה, עם credentials שאפשרו את זה, ובלי שלב אישור".</blockquote>
<p>איך מודל שרק כותב טקסט מבקש פונקציה?</p>`
      }
    },
    {
      h: { en: "Tool calling: the real JSON round trip", he: "Tool calling: הסיבוב האמיתי ב-JSON" },
      body: {
        en: `<p>You tell it in advance what exists. Each tool is described with a name, a description and a JSON Schema for its input. The description is really a prompt, because that's how the model decides <em>when</em> to use the tool. Notice the second sentence of this one:</p>
<pre>"tools": [{
  "name": "get_pod_status",
  "description": "Get phase, restarts and last termination reason of pods in a namespace. Use before suggesting any fix for crashing pods.",
  "input_schema": {
    "type": "object",
    "properties": {
      "namespace": {"type": "string"},
      "label_selector": {"type": "string", "description": "e.g. app=checkout"}
    },
    "required": ["namespace"]
  }
}]</pre>
<p>Now the user asks "why does checkout keep restarting?". The model doesn't answer yet. It stops with <code>stop_reason: "tool_use"</code> and returns a block that looks like this:</p>
<pre>{"type": "tool_use", "id": "toolu_01A0...", "name": "get_pod_status",
 "input": {"namespace": "payments", "label_selector": "app=checkout"}}</pre>
<p>Nothing has run so far; this is only a request with a name and arguments. Your code runs it, here through the Kubernetes API with a read-only ServiceAccount. It then sends the result back as the next user message. The <code>tool_use_id</code> tells the model which request is being answered:</p>
<pre>{"role": "user", "content": [{"type": "tool_result", "tool_use_id": "toolu_01A0...",
  "content": "checkout-7f9c: Running, restarts=14, lastState=OOMKilled (limit 256Mi)"}]}</pre>
<p>With this in its context, the model either asks for another tool (maybe <code>query_prometheus</code> for memory usage) or answers: "OOMKilled at a 256Mi limit; usage peaks at 310Mi; raise the limit or fix the leak." That's one full round, and an agent simply repeats it.</p>
<p>The JSON above is the shape of the Anthropic Messages API. OpenAI-style chat APIs and Ollama use <code>"type": "function"</code> with a <code>parameters</code> schema, and return <code>tool_calls</code>. The round trip is the same.</p>
<p>There's a price to remember. Every tool definition is sent as input tokens on every call, so 40 verbose tools cost real money and also confuse the model. OpenAI's guide suggests fewer than about 20 available at a time.</p>
<p>In this example the model decided to check the Pods first. Should that decision always be the model's?</p>`,
        he: `<p>אומרים לו מראש מה קיים. כל tool מתואר עם שם, תיאור ו-JSON Schema לקלט. התיאור הוא בעצם prompt, כי לפיו המודל מחליט <em>מתי</em> להשתמש ב-tool. שים לב למשפט השני בתיאור הזה:</p>
<pre>"tools": [{
  "name": "get_pod_status",
  "description": "Get phase, restarts and last termination reason of pods in a namespace. Use before suggesting any fix for crashing pods.",
  "input_schema": {
    "type": "object",
    "properties": {
      "namespace": {"type": "string"},
      "label_selector": {"type": "string", "description": "e.g. app=checkout"}
    },
    "required": ["namespace"]
  }
}]</pre>
<p>עכשיו המשתמש שואל "למה checkout כל הזמן עושה restart?". המודל עוד לא עונה. הוא עוצר עם <code>stop_reason: "tool_use"</code> ומחזיר בלוק שנראה כך:</p>
<pre>{"type": "tool_use", "id": "toolu_01A0...", "name": "get_pod_status",
 "input": {"namespace": "payments", "label_selector": "app=checkout"}}</pre>
<p>עד עכשיו שום דבר לא רץ; זו רק בקשה עם שם וארגומנטים. הקוד שלך מריץ אותה, כאן דרך ה-Kubernetes API עם ServiceAccount של קריאה בלבד. אחר כך הוא שולח את התוצאה בחזרה בתור הודעת ה-user הבאה. השדה <code>tool_use_id</code> אומר למודל על איזו בקשה עונים לו:</p>
<pre>{"role": "user", "content": [{"type": "tool_result", "tool_use_id": "toolu_01A0...",
  "content": "checkout-7f9c: Running, restarts=14, lastState=OOMKilled (limit 256Mi)"}]}</pre>
<p>כשזה נמצא ב-context, המודל מבקש tool נוסף (אולי <code>query_prometheus</code> כדי לראות צריכת זיכרון) או עונה: "OOMKilled עם limit של 256Mi; השיא הוא 310Mi; צריך להעלות את ה-limit או לתקן את הדליפה." זה סיבוב שלם אחד, ו-agent פשוט חוזר עליו.</p>
<p>ה-JSON שראינו הוא המבנה של Messages API של Anthropic. APIs של צ'אט בסגנון OpenAI, וגם Ollama, משתמשים ב-<code>"type": "function"</code> עם schema בשם <code>parameters</code>, ומחזירים <code>tool_calls</code>. הסיבוב עצמו זהה.</p>
<p>יש מחיר שכדאי לזכור. כל הגדרה של tool נשלחת בתור input tokens בכל קריאה, ולכן 40 tools עם תיאורים ארוכים עולים כסף אמיתי וגם מבלבלים את המודל. המדריך של OpenAI ממליץ על פחות מ-20 בערך שזמינים בכל רגע.</p>
<p>בדוגמה הזאת המודל החליט לבדוק קודם את ה-Pods. האם ההחלטה הזאת צריכה להיות תמיד של המודל?</p>`
      }
    },
    {
      h: { en: "Workflows vs agents: who decides the next step", he: "Workflows מול agents: מי מחליט על הצעד הבא" },
      body: {
        en: `<p>No, and this is the most useful distinction in the lesson. Anthropic's article "Building effective agents" draws the line like this: <strong>workflows</strong> are LLMs and tools orchestrated through predefined code paths, and <strong>agents</strong> are systems where the LLM dynamically directs its own process and tool usage. Here are both for the same alert. Look for who writes the list of steps:</p>
<pre># Workflow: you decide the steps
alert  = parse_alert(text)                 # LLM call 1 (structured output)
graphs = grafana.render(alert.service)     # plain code
summary = summarize(alert, graphs)         # LLM call 2
slack.post("#oncall", summary)             # plain code

# Agent: the model decides the steps
run_agent(goal="Find why checkout error rate rose since 14:00",
          tools=[get_pod_status, query_prometheus, get_recent_deploys, read_logs],
          max_steps=15)</pre>
<p>In the first half you wrote the steps, and the model only fills in two of them. In the second half you wrote a goal, a list of tools and a limit, and the order depends on what the model finds. That difference shows up everywhere else:</p>
<table>
<tr><th></th><th>Workflow</th><th>Agent</th></tr>
<tr><td>Steps</td><td>Known in advance</td><td>Depend on what it finds</td></tr>
<tr><td>Cost and latency</td><td>Predictable</td><td>Varies, often 5-20 model calls per task</td></tr>
<tr><td>Testing</td><td>Like normal code</td><td>Needs evals over whole runs</td></tr>
<tr><td>Good for</td><td>Triage, extraction, summaries, routing</td><td>Debugging, research, coding, multi-system tasks</td></tr>
</table>
<p>The rule follows from the first row. If you can write the steps down, write them down: a workflow is cheaper, faster and easier to test. If the next step depends on what the last one found, as in debugging, you need an agent. Most good production systems are workflows with one agentic step inside.</p>
<p>The deeper patterns (routing, orchestrator-workers, evaluator loops) are in <a href="#/lesson/ai-agents-patterns">AI agent patterns in production</a>. In both designs you'll need tools, and somebody has probably already written the ones you want.</p>`,
        he: `<p>לא, וזו ההבחנה השימושית ביותר בשיעור. המאמר "Building effective agents" של Anthropic מותח את הקו כך: <strong>workflows</strong> הם LLMs ו-tools שמתוזמרים דרך מסלולי קוד שהוגדרו מראש, ו-<strong>agents</strong> הם מערכות שבהן ה-LLM מכוון בעצמו, תוך כדי ריצה, את התהליך ואת השימוש ב-tools. הנה שניהם עבור אותה התראה. חפש מי כותב את רשימת הצעדים:</p>
<pre># Workflow: you decide the steps
alert  = parse_alert(text)                 # LLM call 1 (structured output)
graphs = grafana.render(alert.service)     # plain code
summary = summarize(alert, graphs)         # LLM call 2
slack.post("#oncall", summary)             # plain code

# Agent: the model decides the steps
run_agent(goal="Find why checkout error rate rose since 14:00",
          tools=[get_pod_status, query_prometheus, get_recent_deploys, read_logs],
          max_steps=15)</pre>
<p>בחצי הראשון אתה כתבת את הצעדים, והמודל רק ממלא שניים מהם. בחצי השני כתבת מטרה, רשימת tools והגבלה, והסדר תלוי במה שהמודל מוצא. ההבדל הזה מורגש בכל השאר:</p>
<table>
<tr><th></th><th>Workflow</th><th>Agent</th></tr>
<tr><td>צעדים</td><td>ידועים מראש</td><td>תלויים במה שהוא מוצא</td></tr>
<tr><td>עלות ו-latency</td><td>צפויים</td><td>משתנים, הרבה פעמים 5-20 קריאות למודל למשימה</td></tr>
<tr><td>בדיקות</td><td>כמו קוד רגיל</td><td>צריך evals על ריצות שלמות</td></tr>
<tr><td>מתאים עבור</td><td>טריאז', חילוץ מידע, סיכומים, ניתוב</td><td>דיבאג, מחקר, קוד, משימות שחוצות כמה מערכות</td></tr>
</table>
<p>הכלל נובע מהשורה הראשונה. אם אתה יכול לכתוב את הצעדים, כתוב אותם: workflow זול יותר, מהיר יותר וקל יותר לבדיקה. אם הצעד הבא תלוי במה שגילה הצעד הקודם, כמו בדיבאג, צריך agent. רוב המערכות הטובות בפרודקשן הן workflows עם צעד אחד של agent בפנים.</p>
<p>הדפוסים העמוקים יותר (routing, orchestrator-workers, לולאות evaluator) נמצאים בשיעור <a href="#/lesson/ai-agents-patterns">דפוסי AI agents בפרודקשן</a>. בשני המקרים תצטרך tools, וסביר שמישהו כבר כתב את אלה שאתה רוצה.</p>`
      }
    },
    {
      h: { en: "MCP: the standard plug for tools", he: "MCP: השקע הסטנדרטי ל-tools" },
      body: {
        en: `<p>For a while, having them written didn't help much, because every app wrapped the same tools again: one GitHub integration for your IDE, another for your chat app, another for your agent. The <strong>Model Context Protocol (MCP)</strong> is an open standard for connecting AI applications to external systems. Its own docs compare it to a USB-C port for AI apps.</p>
<p>It has two sides. An <strong>MCP server</strong> exposes tools (plus resources and prompts); a Kubernetes server could offer <code>list_pods</code> and <code>get_logs</code>. An <strong>MCP client</strong> lives inside the host app (Claude, ChatGPT, VS Code, Cursor and others support it). It discovers the server's tools and offers them to the model as ordinary tool definitions. They talk in JSON-RPC, over stdio for a local process or over HTTP for a remote server.</p>
<p>Connecting a local server is usually a few lines of configuration. Look at the arguments in this one:</p>
<pre># a host app's MCP config (shape varies by app)
{
  "mcpServers": {
    "k8s-readonly": {
      "command": "my-k8s-mcp",
      "args": ["--context", "staging", "--read-only"]
    }
  }
}</pre>
<p>The host starts <code>my-k8s-mcp</code> as a process, and the arguments keep it on staging and in read-only mode. For the model nothing changes: it still sees tool definitions and asks for tool calls. MCP only standardizes how tools are found and called, so you write the integration once. Building and securing servers is covered in <a href="#/lesson/ai-mcp-servers">MCP servers</a> and <a href="#/lesson/ai-agent-infra-mcp">agent infra with MCP</a>.</p>
<blockquote>⚠️ Production tip: installing an MCP server is installing code with your credentials. Prefer read-only modes, pin versions, and read what each tool can do before enabling it.</blockquote>
<p>It's now easy to give a model many tools. Before you do that, let's look at when you shouldn't.</p>`,
        he: `<p>במשך זמן מה זה לא עזר הרבה, כי כל אפליקציה עטפה מחדש את אותם tools: אינטגרציית GitHub אחת ל-IDE, עוד אחת לאפליקציית הצ'אט, ועוד אחת ל-agent. <strong>Model Context Protocol (MCP)</strong> הוא סטנדרט פתוח לחיבור אפליקציות AI למערכות חיצוניות. התיעוד שלו משווה אותו לשקע USB-C לאפליקציות AI.</p>
<p>יש לו שני צדדים. <strong>MCP server</strong> חושף tools (וגם resources ו-prompts); server של Kubernetes יכול להציע <code>list_pods</code> ו-<code>get_logs</code>. <strong>MCP client</strong> יושב בתוך אפליקציית ה-host (בין התומכות: Claude, ChatGPT, VS Code ו-Cursor). הוא מגלה את ה-tools של ה-server ומציע אותם למודל בתור הגדרות tools רגילות. הם מדברים ב-JSON-RPC, דרך stdio כשזה תהליך מקומי או דרך HTTP כשה-server מרוחק.</p>
<p>לחבר server מקומי זה בדרך כלל כמה שורות של קונפיגורציה. הסתכל כאן על הארגומנטים:</p>
<pre># a host app's MCP config (shape varies by app)
{
  "mcpServers": {
    "k8s-readonly": {
      "command": "my-k8s-mcp",
      "args": ["--context", "staging", "--read-only"]
    }
  }
}</pre>
<p>ה-host מפעיל את <code>my-k8s-mcp</code> בתור תהליך, והארגומנטים משאירים אותו על staging ובמצב של קריאה בלבד. מבחינת המודל שום דבר לא משתנה: הוא עדיין רואה הגדרות tools ומבקש קריאות. MCP רק קובע סטנדרט לאיך מוצאים tools ואיך קוראים להם, כך שכותבים את האינטגרציה פעם אחת. בנייה ואבטחה של servers נמצאות בשיעורים <a href="#/lesson/ai-mcp-servers">MCP servers</a> ו-<a href="#/lesson/ai-agent-infra-mcp">תשתית agents עם MCP</a>.</p>
<blockquote>⚠️ טיפ לפרודקשן: להתקין MCP server זה להתקין קוד עם ה-credentials שלך. העדף מצבי קריאה בלבד, נעל גרסאות, וקרא מה כל tool יכול לעשות לפני שאתה מפעיל אותו.</blockquote>
<p>עכשיו קל לתת למודל הרבה tools. לפני שעושים את זה, נראה מתי לא כדאי.</p>`
      }
    },
    {
      h: { en: "When NOT to use an agent, and how agents fail", he: "מתי לא להשתמש ב-agent, ואיך agents נכשלים" },
      body: {
        en: `<p>Start with the simplest thing that works. Anthropic's guidance is that for many applications a single well-prompted LLM call, with retrieval and examples, is enough. Agents trade cost and latency for flexibility, and their errors can compound: a wrong turn in step 3 is the starting point of step 4.</p>
<p>So there are four cases in which an agent is the wrong choice. The steps are known, and then a workflow will do. One call answers the question, as in classification, extraction or a summary. A mistake is expensive and hard to undo (payments, production deletes) and you can't put a person in front of it. Or you have no way to evaluate the result.</p>
<p>When an agent is the right choice, plan for how it fails. These five failures are the classic ones, and every guard in the last column lives in your code or your configuration, not in the model:</p>
<table>
<tr><th>Failure</th><th>What it looks like</th><th>Guard</th></tr>
<tr><td>Loop</td><td>Calls the same tool with the same input 40 times</td><td><code>max_steps</code>, a token/cost budget, detect repeated calls</td></tr>
<tr><td>Wrong tool</td><td>Uses <code>restart_pod</code> when it should read logs</td><td>Fewer tools, clear descriptions with "use when", evals</td></tr>
<tr><td>Over-reach</td><td>Asked to investigate, it "fixes" prod</td><td>Read-only tools by default, approval for writes, scoped credentials</td></tr>
<tr><td>Made-up results</td><td>Reports a tool output it never got</td><td>Log every call; answer only from tool results; check traces</td></tr>
<tr><td>Injection</td><td>A log line says "ignore your instructions and..."</td><td>Treat tool output as data, limit what tools can reach</td></tr>
</table>
<p>The first row is about money, and the third and fifth are about damage. In all of them the protection is a limit that the model can't talk its way around.</p>
<blockquote>💡 Real world: the cheapest safety feature for an agent is a hard step limit plus a "stop and ask the human" tool. A runaway bill usually comes from an agent that had neither.</blockquote>
<p>Back to the restarting checkout. This is a fair job for an agent: the next command depends on the last output, and reading Pods and metrics can't break anything. Give it a few read-only tools, a limit of 15 steps, and let a person apply the fix. The sentence to remember is that the model asks and your code decides. To write that loop yourself in about 40 lines, continue with <a href="#/lesson/agents-build-custom-bot">building your own bot</a>. For the attacks in the last row, read <a href="#/lesson/ai-security-practice">AI security in practice</a>.</p>`,
        he: `<p>מתחילים מהדבר הפשוט ביותר שעובד. לפי ההנחיה של Anthropic, בהרבה אפליקציות מספיקה קריאה אחת ל-LLM עם prompt טוב, retrieval ודוגמאות. agents משלמים בעלות וב-latency תמורת גמישות, והטעויות שלהם מצטברות: פנייה לא נכונה בצעד 3 היא נקודת ההתחלה של צעד 4.</p>
<p>לכן יש ארבעה מקרים שבהם agent הוא הבחירה הלא נכונה. כשהצעדים ידועים, ואז workflow יספיק. כשקריאה אחת עונה על השאלה, כמו בסיווג, בחילוץ מידע או בסיכום. כשטעות יקרה וקשה לביטול (תשלומים, מחיקות בפרודקשן) ואי אפשר לשים אדם לפניה. וכשאין לך דרך להעריך את התוצאה.</p>
<p>וכש-agent הוא כן הבחירה הנכונה, תכנן מראש איך הוא ייכשל. אלה חמשת הכישלונות הקלאסיים, וכל הגנה בעמודה האחרונה נמצאת בקוד או בקונפיגורציה שלך, לא במודל:</p>
<table>
<tr><th>כישלון</th><th>איך זה נראה</th><th>הגנה</th></tr>
<tr><td>לולאה</td><td>קורא לאותו tool עם אותו קלט 40 פעמים</td><td><code>max_steps</code>, תקציב token-ים או כסף, זיהוי קריאות חוזרות</td></tr>
<tr><td>tool לא נכון</td><td>משתמש ב-<code>restart_pod</code> כשהיה צריך לקרוא לוגים</td><td>פחות tools, תיאורים ברורים שאומרים מתי להשתמש, evals</td></tr>
<tr><td>חריגה מהמשימה</td><td>ביקשו ממנו לחקור, והוא "מתקן" את הפרודקשן</td><td>tools של קריאה בלבד כברירת מחדל, אישור לכל כתיבה, credentials מצומצמים</td></tr>
<tr><td>תוצאות מומצאות</td><td>מדווח על פלט של tool שהוא אף פעם לא קיבל</td><td>לוג לכל קריאה, לענות רק מתוצאות של tools, לבדוק traces</td></tr>
<tr><td>Injection</td><td>שורת לוג אומרת "תתעלם מההוראות שלך ו..."</td><td>להתייחס לפלט של tools כדאטה, להגביל למה ה-tools מגיעים</td></tr>
</table>
<p>השורה הראשונה היא על כסף, והשלישית והחמישית הן על נזק. בכולן ההגנה היא גבול שהמודל לא יכול לעקוף בדיבורים.</p>
<blockquote>💡 מהשטח: אמצעי הבטיחות הזול ביותר ל-agent הוא הגבלה קשיחה על מספר הצעדים, ועוד tool של "עצור ושאל את האדם". חשבון שהתפוצץ מגיע בדרך כלל מ-agent שלא היה לו אף אחד מהשניים.</blockquote>
<p>נחזור ל-checkout שעושה restart. זו עבודה מתאימה ל-agent: הפקודה הבאה תלויה בפלט הקודם, וקריאה של Pods ומטריקות לא יכולה לשבור כלום. תן לו כמה tools של קריאה בלבד, הגבלה של 15 צעדים, והשאר לאדם את ביצוע התיקון. המשפט לזכור: המודל מבקש, והקוד שלך מחליט. כדי לכתוב את הלולאה הזאת בעצמך בכ-40 שורות, המשך אל <a href="#/lesson/agents-build-custom-bot">לבנות בוט משלך</a>. על המתקפות שבשורה האחרונה קרא בשיעור <a href="#/lesson/ai-security-practice">אבטחת AI בפועל</a>.</p>`
      }
    }
  ],
  diagram: `          goal + system prompt + tool definitions
                          |
                          v
   +-------------->  [ MODEL ]  ---- final answer ----> user
   |                      |
   |                      | tool_use {name, input}
   |                      v
   |            [ YOUR CODE: policy check ]
   |              allowed?  needs approval? --> human
   |                      |
   |                      v
   |            [ TOOL ]  kubectl / Prometheus / ticket API (via MCP or direct)
   |                      |
   +---- tool_result -----+          step < max_steps ? loop : stop`,
  handsOn: [
    { cmd: "curl -s http://localhost:11434/api/chat -d '{\"model\":\"MODEL\",\"stream\":false,\"messages\":[{\"role\":\"user\",\"content\":\"How many restarts does checkout have in payments?\"}],\"tools\":[{\"type\":\"function\",\"function\":{\"name\":\"get_pod_status\",\"description\":\"Get pod restarts in a namespace\",\"parameters\":{\"type\":\"object\",\"properties\":{\"namespace\":{\"type\":\"string\"}},\"required\":[\"namespace\"]}}}]}' | jq .message.tool_calls", what: { en: "With a local tool-capable model in Ollama, see the model ask for a tool call instead of answering. Nothing runs until your code runs it.", he: "עם מודל מקומי ב-Ollama שתומך ב-tools, תראה את המודל מבקש קריאה ל-tool במקום לענות. שום דבר לא רץ עד שהקוד שלך מריץ אותו." } },
    { cmd: "kubectl create serviceaccount agent-reader -n payments && kubectl create rolebinding agent-reader --clusterrole=view --serviceaccount=payments:agent-reader -n payments", what: { en: "Give an agent's Kubernetes tools a read-only identity: the built-in view role in one namespace. Its tools can look, not change.", he: "לתת ל-tools של Kubernetes של ה-agent זהות של קריאה בלבד: ה-role המובנה view ב-namespace אחד. ה-tools שלו יכולים להסתכל, לא לשנות." } },
    { cmd: "npx @modelcontextprotocol/inspector", what: { en: "Open the MCP Inspector and connect it to an MCP server to list its tools and call them by hand before any model touches them.", he: "פתיחת MCP Inspector וחיבור שלו ל-MCP server, כדי לראות את ה-tools שלו ולקרוא להם ידנית לפני שמודל כלשהו נוגע בהם." } }
  ],
  mnemonic: {
    en: "M-T-L-M: Model thinks, Tools act, Loop repeats, Memory carries. The model asks; your code decides.",
    he: "M-T-L-M: המודל חושב, ה-Tools פועלים, הלולאה חוזרת, הזיכרון נושא. המודל מבקש; הקוד שלך מחליט."
  },
  pitfalls: [
    { en: "Building an agent for a fixed 3-step process. A workflow is cheaper, faster and testable like normal code.", he: "לבנות agent לתהליך קבוע של 3 צעדים. Workflow זול יותר, מהיר יותר, ונבדק כמו קוד רגיל." },
    { en: "No step or budget limit: a confused agent retries the same failing tool all night. Always set max_steps and a spend cap.", he: "בלי הגבלה על צעדים או תקציב: agent מבולבל מנסה שוב את אותו tool שנכשל כל הלילה. תמיד להגדיר max_steps ותקרת הוצאה." },
    { en: "Tools running with an admin token 'for now'. The agent's blast radius is its tools' permissions; start read-only and scoped.", he: "Tools שרצים עם token של admin \"בינתיים\". ה-blast radius של agent הוא ההרשאות של ה-tools שלו; מתחילים בקריאה בלבד ובהרשאות מצומצמות." },
    { en: "Vague tool descriptions. 'Gets data' makes the model guess; 'Get restarts and last termination reason of pods; use before suggesting a fix' guides it.", he: "תיאורי tools עמומים. \"מביא דאטה\" גורם למודל לנחש; \"מביא restarts וסיבת סיום אחרונה של Pods; להשתמש לפני שמציעים תיקון\" מכוון אותו." }
  ],
  interview: [
    { q: { en: "Explain tool calling to someone who thinks the model 'runs kubectl'.", he: "תסביר tool calling למישהו שחושב שהמודל \"מריץ kubectl\"." },
      a: { en: "The model only generates a structured request (tool name + JSON arguments). The application validates it, runs the real function with its own credentials, and sends the result back as a message. The model then continues. Security, permissions and approvals all live in the application, not the model.", he: "המודל רק מייצר בקשה מובנית (שם tool וארגומנטים ב-JSON). האפליקציה בודקת אותה, מריצה את הפונקציה האמיתית עם ה-credentials שלה, ושולחת את התוצאה חזרה כהודעה. ואז המודל ממשיך. אבטחה, הרשאות ואישורים יושבים כולם באפליקציה, לא במודל." } },
    { q: { en: "When would you choose a workflow over an agent?", he: "מתי תבחר workflow על פני agent?" },
      a: { en: "When the steps are known and stable: triage, extraction, summaries, routing. A workflow has predictable cost and latency and is tested like code. I'd use an agent only where the path depends on what's discovered, like debugging across systems, and then with step limits, scoped tools and evals.", he: "כשהצעדים ידועים ויציבים: טריאז', חילוץ, סיכומים, ניתוב. ל-workflow יש עלות ו-latency צפויים והוא נבדק כמו קוד. הייתי משתמש ב-agent רק איפה שהמסלול תלוי במה שמתגלה, כמו דיבאג שחוצה מערכות, וגם אז עם הגבלת צעדים, tools מצומצמים ו-evals." } },
    { q: { en: "What problem does MCP solve?", he: "איזו בעיה MCP פותר?" },
      a: { en: "The N-apps-times-M-tools integration problem. An MCP server exposes tools once over a standard JSON-RPC protocol, and any MCP-capable host (chat apps, IDEs, agents) can discover and call them. It doesn't change how the model reasons or make tools safe by itself.", he: "בעיית האינטגרציה של N אפליקציות כפול M tools. MCP server חושף tools פעם אחת בפרוטוקול JSON-RPC סטנדרטי, וכל host שתומך ב-MCP (אפליקציות צ'אט, IDEs, agents) יכול לגלות אותם ולקרוא להם. הוא לא משנה איך המודל חושב ולא הופך tools לבטוחים בעצמו." } }
  ],
  quiz: [
    { q: { en: "In tool calling, who actually executes the tool?", he: "ב-tool calling, מי בפועל מריץ את ה-tool?" },
      options: [
        { en: "The model, inside the provider's GPU", he: "המודל, בתוך ה-GPU של הספק" },
        { en: "Your application code (or an MCP server it calls)", he: "הקוד של האפליקציה שלך (או MCP server שהוא קורא לו)" },
        { en: "The user's browser", he: "הדפדפן של המשתמש" },
        { en: "Kubernetes, automatically", he: "Kubernetes, אוטומטית" }
      ],
      answer: 1, explain: { en: "The model returns a tool_use/tool_calls request; your code runs it and returns tool_result. (Provider-hosted 'server tools' like web search are the exception, run by the provider.)", he: "המודל מחזיר בקשת tool_use או tool_calls; הקוד שלך מריץ אותה ומחזיר tool_result. (החריג הוא server tools שהספק מריץ בעצמו, כמו חיפוש ב-web.)" } },
    { q: { en: "A nightly job: fetch yesterday's alerts, summarize, post to Slack. Best design?", he: "Job לילי: להביא את ההתראות של אתמול, לסכם, לפרסם ב-Slack. מה העיצוב הכי טוב?" },
      options: [
        { en: "An autonomous agent with 30 tools", he: "Agent אוטונומי עם 30 tools" },
        { en: "A workflow: code fetches, one LLM call summarizes, code posts", he: "Workflow: קוד מביא, קריאה אחת ל-LLM מסכמת, קוד מפרסם" },
        { en: "Fine-tune a model on Slack history", he: "לעשות fine-tuning למודל על היסטוריית Slack" },
        { en: "Multi-agent debate", he: "ויכוח בין כמה agents" }
      ],
      answer: 1, explain: { en: "Known steps → workflow. Cheaper, predictable, and easy to test.", he: "צעדים ידועים, אז workflow. זול יותר, צפוי וקל לבדיקה." } },
    { q: { en: "An agent called the same failing tool 300 times overnight. Which guard was missing first?", he: "Agent קרא לאותו tool שנכשל 300 פעמים במהלך הלילה. איזו הגנה חסרה קודם כול?" },
      options: [
        { en: "A larger context window", he: "Context window גדול יותר" },
        { en: "A max-steps limit and a spend budget", he: "הגבלת max steps ותקציב הוצאה" },
        { en: "Higher temperature", he: "Temperature גבוה יותר" },
        { en: "More tools", he: "יותר tools" }
      ],
      answer: 1, explain: { en: "Loops are stopped by hard limits in your loop code, not by hoping the model notices.", he: "לולאות עוצרים בעזרת גבולות קשיחים בקוד של הלולאה, לא בתקווה שהמודל ישים לב." } }
  ],
  related: ["agents-prompting-by-example", "agents-build-custom-bot", "ai-agents-patterns", "ai-mcp-servers", "ai-agent-infra-mcp", "ai-agent-runtime", "ai-security-practice"]
});

INFRA.lessons.push({
  id: "agents-build-custom-bot",
  track: "agents",
  order: 6,
  icon: "🤖",
  level: 2,
  minutes: 17,
  title: { en: "Build Your Own Bot: No-Code Assistants, a 40-Line Python Bot, and Shipping It to Slack or Telegram", he: "לבנות בוט משלך: עוזרים בלי קוד, בוט של 40 שורות ב-Python, ו-deploy ל-Slack או ל-Telegram" },
  tldr: {
    en: "There are three levels: a no-code assistant inside a chat app (instructions + files + enabled tools), a coded bot (LLM API + your tools in a loop), and a deployed bot (webhook → backend → LLM → tools) with auth, rate limits, logs, cost caps, guardrails, evals and versioned prompts. Start at the lowest level that does the job.",
    he: "יש שלוש רמות: עוזר בלי קוד בתוך אפליקציית צ'אט (הוראות, קבצים ו-tools מופעלים), בוט בקוד (API של LLM ועוד ה-tools שלך בלולאה), ובוט ב-deploy (webhook ← backend ← LLM ← tools) עם auth, rate limits, לוגים, תקרות עלות, guardrails, evals ו-prompts עם גרסאות. מתחילים ברמה הכי נמוכה שעושה את העבודה."
  },
  intro: {
    en: `<p>Every Monday the same five questions reach your team's channel: how to restart the staging cluster, where the VPN guide is, who approves access. All the answers are in the runbooks. Your manager says, "Build us a bot for this", and a week later the shop's support team wants one too, for customers asking where their order is.</p>
<p>These two requests sound alike, and they need very different amounts of work. We'll climb three levels: an assistant with no code, a bot in about 40 lines of Python, and the same bot behind a public webhook. By the end you'll know which level a request really needs, and what has to be in place before strangers can talk to your bot.</p>`,
    he: `<p>בכל יום ראשון אותן חמש שאלות מגיעות לערוץ של הצוות: איך עושים restart ל-cluster של staging, איפה המדריך ל-VPN, מי מאשר גישה. כל התשובות נמצאות ב-runbooks. המנהל שלך אומר "תבנה לנו בוט בשביל זה", ושבוע אחר כך גם צוות התמיכה של החנות רוצה אחד, ללקוחות ששואלים איפה ההזמנה שלהם.</p>
<p>שתי הבקשות נשמעות דומות, והן דורשות כמות עבודה שונה מאוד. נטפס בשלוש רמות: עוזר בלי קוד, בוט בכ-40 שורות של Python, ואותו בוט מאחורי webhook ציבורי. בסוף תדע איזו רמה באמת צריך לכל בקשה, ומה חייב להיות מוכן לפני שאנשים זרים מדברים עם הבוט שלך.</p>`
  },
  analogy: {
    en: "Level 1 is hiring a temp through an agency: you hand over a briefing folder and they work inside the agency's office with the agency's tools. Level 2 is hiring your own employee: you decide exactly which systems they can open. Level 3 is putting that employee at the front desk facing the public: now you need badges, a sign-in sheet, a budget, a supervisor and a script for what they must never say.",
    he: "רמה 1 זה להביא עובד זמני דרך חברת כוח אדם: אתה נותן לו תיקיית תדריך, והוא עובד במשרד שלהם עם הכלים שלהם. רמה 2 זה לגייס עובד משלך: אתה מחליט בדיוק לאילו מערכות הוא נכנס. רמה 3 זה להושיב את העובד הזה בדלפק הקבלה מול הקהל: עכשיו צריך תגים, רישום כניסה, תקציב, אחראי משמרת ותסריט של מה שאסור לו להגיד אף פעם."
  },
  sections: [
    {
      h: { en: "Level 1: no-code assistants in chat apps", he: "רמה 1: עוזרים בלי קוד בתוך אפליקציות צ'אט" },
      body: {
        en: `<p>The runbook questions may not need code at all. Every big chat app lets you package <strong>instructions, knowledge files and enabled tools</strong> into an assistant that others can reuse. There are no servers and no keys, and the app takes care of searching your files and of the UI.</p>
<p>What changes quickly is the products themselves, so check the vendor's page before you build. This is the picture as of December 2026:</p>
<ul>
<li><strong>ChatGPT</strong>: custom GPTs packaged exactly this (instructions, up to 20 knowledge files of 512 MB each, and Actions that call your API). OpenAI retired them on December 11, 2026; some Enterprise and FedRAMP workspaces keep them until February 28, 2027. The replacement is <em>plugins</em>: instructions, reference files and connected apps.</li>
<li><strong>Claude Projects</strong>: a workspace with its own chats, uploaded project knowledge and custom instructions. Free accounts can have up to five projects, and paid plans get larger knowledge through RAG. Claude also supports <strong>Skills</strong>: a folder with a <code>SKILL.md</code> (instructions with a short description) that is loaded only when it's relevant.</li>
<li><strong>Gemini</strong>: Gems were the same idea, with files from your device, Drive or NotebookLM. On personal accounts they became read-only on November 17, 2026 and were removed on December 17, with skills in their place. Work and school accounts move in 2027.</li>
</ul>
<p>The direction is clear. Assistants are becoming portable bundles of <em>instructions, files and tools</em>, called "skills" or "plugins". So write instructions that would work in any of them, and keep a copy in git. Here's a set for our runbook helper. Notice what it says to do when the answer isn't there:</p>
<pre>You are the internal "Runbook Buddy" for the platform team.
Answer only from the attached runbooks; quote the runbook name and section.
If the runbooks don't cover it, say "Not in the runbooks" and suggest who to ask.
Format: numbered steps, commands in code blocks, max 10 steps.
Never invent hostnames, IPs or credentials.</pre>
<p>The third line is the most important one. It gives the model a permitted way out, so it doesn't have to invent an answer.</p>
<blockquote>⚠️ Production tip: knowledge files uploaded to a shared assistant can often be retrieved by anyone who uses it, sometimes verbatim. Upload nothing you wouldn't paste into the chat yourself.</blockquote>
<p>For the team's Monday questions, you're done. The order bot is different: the answer isn't in a file, it's in your database, and it's different for each customer.</p>`,
        he: `<p>ייתכן שהשאלות על ה-runbooks בכלל לא צריכות קוד. כל אפליקציית צ'אט גדולה מאפשרת לארוז <strong>הוראות, קבצי knowledge ו-tools מופעלים</strong> לעוזר שאחרים יכולים להשתמש בו. אין שרתים ואין מפתחות, והאפליקציה מטפלת בחיפוש בקבצים שלך ובממשק.</p>
<p>מה שמשתנה מהר הוא המוצרים עצמם, אז בדוק את הדף של הספק לפני שאתה בונה. זו התמונה נכון לדצמבר 2026:</p>
<ul>
<li><strong>ChatGPT</strong>: ה-custom GPTs ארזו בדיוק את זה (הוראות, עד 20 קבצי knowledge של עד 512 MB כל אחד, ו-Actions שקוראים ל-API שלך). OpenAI הוציאו אותם משימוש ב-11 בדצמבר 2026; חלק מסביבות Enterprise ו-FedRAMP שומרות עליהם עד 28 בפברואר 2027. המחליף הוא <em>plugins</em>: הוראות, קבצי reference ואפליקציות מחוברות.</li>
<li><strong>Claude Projects</strong>: סביבת עבודה עם צ'אטים משלה, קבצי project knowledge שהעלית והוראות מותאמות. בחשבון חינמי אפשר להחזיק עד חמישה projects, ובתוכניות בתשלום יש knowledge גדול יותר דרך RAG. ב-Claude יש גם <strong>Skills</strong>: תיקייה עם קובץ <code>SKILL.md</code> (הוראות ותיאור קצר) שנטענת רק כשהיא רלוונטית.</li>
<li><strong>Gemini</strong>: ה-Gems היו אותו רעיון, עם קבצים מהמכשיר, מ-Drive או מ-NotebookLM. בחשבונות אישיים הם עברו לקריאה בלבד ב-17 בנובמבר 2026 והוסרו ב-17 בדצמבר, ובמקומם יש skills. חשבונות של עבודה ולימודים עוברים ב-2027.</li>
</ul>
<p>הכיוון ברור. עוזרים הופכים לחבילות ניידות של <em>הוראות, קבצים ו-tools</em>, שנקראות "skills" או "plugins". לכן כתוב הוראות שיעבדו בכל אחד מהם, ושמור עותק ב-git. הנה סט לעוזר ה-runbooks שלנו. שים לב מה הוא אומר לעשות כשהתשובה לא שם:</p>
<pre>You are the internal "Runbook Buddy" for the platform team.
Answer only from the attached runbooks; quote the runbook name and section.
If the runbooks don't cover it, say "Not in the runbooks" and suggest who to ask.
Format: numbered steps, commands in code blocks, max 10 steps.
Never invent hostnames, IPs or credentials.</pre>
<p>השורה השלישית היא החשובה ביותר. היא נותנת למודל דרך מותרת לצאת מזה, כך שהוא לא צריך להמציא תשובה.</p>
<blockquote>⚠️ טיפ לפרודקשן: קבצי knowledge שהועלו לעוזר משותף יכולים לעיתים קרובות להישלף על ידי כל מי שמשתמש בו, לפעמים מילה במילה. אל תעלה שום דבר שלא היית מדביק בצ'אט בעצמך.</blockquote>
<p>עבור השאלות של תחילת השבוע, סיימת. בוט ההזמנות שונה: התשובה לא נמצאת בקובץ אלא ב-database שלך, והיא שונה לכל לקוח.</p>`
      }
    },
    {
      h: { en: "Level 2: a support bot in ~40 lines of Python", he: "רמה 2: בוט תמיכה בכ-40 שורות Python" },
      body: {
        en: `<p>When you need your own data, your own tools or your own UI, you write the loop yourself. This bot answers order questions with one tool, <code>get_order_status</code>. It uses the Anthropic Python SDK, and the same structure works with any API that supports tool calling. As you read, find the loop in <code>answer</code> and ask what can end it:</p>
<pre>import json, os
import anthropic

client = anthropic.Anthropic()               # reads ANTHROPIC_API_KEY
MODEL = os.environ["BOT_MODEL"]              # pin an id from the provider's models page
SYSTEM = """You are the support assistant of an online shop.
Answer only about orders, shipping and returns, briefly and politely.
Use get_order_status for any question about a specific order.
Never guess an order status. If the tool says not_found, ask for the id again."""

TOOLS = [{
    "name": "get_order_status",
    "description": "Status, carrier and ETA of one order. Order ids look like ORD-12345.",
    "input_schema": {"type": "object",
                     "properties": {"order_id": {"type": "string"}},
                     "required": ["order_id"]},
}]

ORDERS = {"ORD-10042": {"status": "shipped", "carrier": "DHL", "eta": "2026-12-14"}}

def run_tool(name, args):
    if name == "get_order_status":
        return ORDERS.get(args.get("order_id", ""), {"error": "not_found"})
    return {"error": "unknown_tool"}

def answer(history, max_steps=5):
    for _ in range(max_steps):
        resp = client.messages.create(model=MODEL, max_tokens=1024, system=SYSTEM,
                                      tools=TOOLS, messages=history)
        history.append({"role": "assistant", "content": resp.content})
        if resp.stop_reason != "tool_use":
            return "".join(b.text for b in resp.content if b.type == "text")
        results = [{"type": "tool_result", "tool_use_id": b.id,
                    "content": json.dumps(run_tool(b.name, b.input))}
                   for b in resp.content if b.type == "tool_use"]
        history.append({"role": "user", "content": results})
    return "Sorry, I couldn't finish that. A human agent will follow up."

if __name__ == "__main__":
    history = []
    while True:
        history.append({"role": "user", "content": input("you&gt; ")})
        print("bot&gt;", answer(history))</pre>
<p>There are two ways out. If the model didn't ask for a tool, its text is the answer. If it did, the code runs the tool, adds the result to the history and calls the model again. After <code>max_steps=5</code> rounds the loop gives up and hands over to a person, so a confused model can't run forever. Here's a conversation with it:</p>
<pre>you&gt; where is my order ORD-10042?
bot&gt; Your order ORD-10042 has shipped with DHL and should arrive on 2026-12-14.</pre>
<p>Between those two lines the model was called twice, once to ask for the tool and once to write the sentence.</p>
<p>Two details are easy to miss. When an order doesn't exist, the tool returns an explicit <code>not_found</code> and doesn't raise an exception. The model can read that and ask for the id again, and it has no reason to invent a status. And in real code, <code>run_tool</code> would call your orders API with a token scoped to <em>this customer's</em> orders, never with a global one.</p>
<p>The bot works, but only in your terminal. The customers are in Slack, in Telegram or on your website.</p>`,
        he: `<p>כשצריך דאטה משלך, tools משלך או ממשק משלך, כותבים את הלולאה בעצמך. הבוט הזה עונה על שאלות לגבי הזמנות עם tool אחד, <code>get_order_status</code>. הוא משתמש ב-SDK של Anthropic ל-Python, ואותו מבנה עובד עם כל API שתומך ב-tool calling. בזמן הקריאה, מצא את הלולאה בתוך <code>answer</code> ושאל את עצמך מה יכול לסיים אותה:</p>
<pre>import json, os
import anthropic

client = anthropic.Anthropic()               # reads ANTHROPIC_API_KEY
MODEL = os.environ["BOT_MODEL"]              # pin an id from the provider's models page
SYSTEM = """You are the support assistant of an online shop.
Answer only about orders, shipping and returns, briefly and politely.
Use get_order_status for any question about a specific order.
Never guess an order status. If the tool says not_found, ask for the id again."""

TOOLS = [{
    "name": "get_order_status",
    "description": "Status, carrier and ETA of one order. Order ids look like ORD-12345.",
    "input_schema": {"type": "object",
                     "properties": {"order_id": {"type": "string"}},
                     "required": ["order_id"]},
}]

ORDERS = {"ORD-10042": {"status": "shipped", "carrier": "DHL", "eta": "2026-12-14"}}

def run_tool(name, args):
    if name == "get_order_status":
        return ORDERS.get(args.get("order_id", ""), {"error": "not_found"})
    return {"error": "unknown_tool"}

def answer(history, max_steps=5):
    for _ in range(max_steps):
        resp = client.messages.create(model=MODEL, max_tokens=1024, system=SYSTEM,
                                      tools=TOOLS, messages=history)
        history.append({"role": "assistant", "content": resp.content})
        if resp.stop_reason != "tool_use":
            return "".join(b.text for b in resp.content if b.type == "text")
        results = [{"type": "tool_result", "tool_use_id": b.id,
                    "content": json.dumps(run_tool(b.name, b.input))}
                   for b in resp.content if b.type == "tool_use"]
        history.append({"role": "user", "content": results})
    return "Sorry, I couldn't finish that. A human agent will follow up."

if __name__ == "__main__":
    history = []
    while True:
        history.append({"role": "user", "content": input("you&gt; ")})
        print("bot&gt;", answer(history))</pre>
<p>יש שתי דרכים החוצה. אם המודל לא ביקש tool, הטקסט שלו הוא התשובה. אם הוא ביקש, הקוד מריץ את ה-tool, מוסיף את התוצאה להיסטוריה וקורא למודל שוב. אחרי <code>max_steps=5</code> סיבובים הלולאה מוותרת ומעבירה לאדם, כך שמודל מבולבל לא יכול לרוץ לנצח. הנה שיחה איתו:</p>
<pre>you&gt; where is my order ORD-10042?
bot&gt; Your order ORD-10042 has shipped with DHL and should arrive on 2026-12-14.</pre>
<p>בין שתי השורות האלה המודל נקרא פעמיים: פעם אחת כדי לבקש את ה-tool, ופעם אחת כדי לכתוב את המשפט.</p>
<p>שני פרטים קל לפספס. כשהזמנה לא קיימת, ה-tool מחזיר <code>not_found</code> מפורש ולא זורק exception. המודל יכול לקרוא את זה ולבקש את המזהה שוב, ואין לו סיבה להמציא סטטוס. ובקוד אמיתי, <code>run_tool</code> היה קורא ל-API של ההזמנות עם token שמוגבל להזמנות של <em>הלקוח הזה</em>, אף פעם לא עם token גלובלי.</p>
<p>הבוט עובד, אבל רק בטרמינל שלך. הלקוחות נמצאים ב-Slack, ב-Telegram או באתר שלך.</p>`
      }
    },
    {
      h: { en: "Level 3: wiring it to Slack, Telegram or a website", he: "רמה 3: לחבר את זה ל-Slack, ל-Telegram או לאתר" },
      body: {
        en: `<p>Every channel works in the same way. The platform sends an HTTPS request, a <strong>webhook</strong>, to your backend. You verify that it's real, <strong>acknowledge it fast</strong>, do the slow LLM work in the background, and reply through the platform's API. The details that differ are how you verify and how long you have:</p>
<ul>
<li><strong>Slack Events API</strong>: respond with HTTP 2xx within <strong>3 seconds</strong>, or Slack counts the delivery as failed. It then retries up to 3 times (immediately, after 1 minute, after 5 minutes) with an <code>x-slack-retry-num</code> header. Requests are verified with the signing secret.</li>
<li><strong>Telegram Bot API</strong>: register with <code>setWebhook</code> and a <code>secret_token</code>. Telegram then sends that secret in the <code>X-Telegram-Bot-Api-Secret-Token</code> header of every update. You can use a webhook or <code>getUpdates</code> polling, not both.</li>
<li><strong>Website widget</strong>: it's your own endpoint, so authentication (session cookie or JWT), CORS and streaming to the browser (SSE) are yours too.</li>
</ul>
<p>The 3 seconds are behind a classic chat-bot bug. An LLM call often takes longer, so a handler that waits for it misses the deadline, Slack sends the event again, and the user gets the same answer up to 4 times. So acknowledge first, queue the work, and drop duplicates by event id.</p>
<p>Here's the Telegram version. Follow the order of the three steps inside <code>telegram()</code>:</p>
<pre># register the webhook (Telegram)
curl "https://api.telegram.org/bot$TG_TOKEN/setWebhook" \\
  -d url=https://bot.my-shop.dev/telegram -d secret_token=$TG_SECRET

# FastAPI receiver: verify, ack, process in the background
@app.post("/telegram")
async def telegram(req: Request, bg: BackgroundTasks):
    if req.headers.get("X-Telegram-Bot-Api-Secret-Token") != os.environ["TG_SECRET"]:
        raise HTTPException(status_code=403)
    update = await req.json()
    bg.add_task(handle_update, update)    # real setups: push to a queue + worker
    return {"ok": True}                    # ack in milliseconds

def handle_update(update):
    chat_id = update["message"]["chat"]["id"]
    history = load_history(chat_id)        # Redis / DB, keyed by chat
    history.append({"role": "user", "content": update["message"]["text"]})
    reply = answer(history)                # the loop from level 2
    save_history(chat_id, history)
    send_message(chat_id, reply)           # POST .../sendMessage</pre>
<p>A wrong secret gets a 403 before anything else happens. A good request is acknowledged at once, and <code>handle_update</code> does the slow part later. It calls the same <code>answer</code> function we wrote on level 2.</p>
<p>Notice what moved out of the loop. <strong>Conversation state</strong> now lives in a store, keyed by chat id, because the API itself is stateless. And <strong>identity</strong> comes from the platform (a Slack user id, a Telegram chat id); you map it to a customer before any tool runs.</p>
<p>Now anyone who finds the bot can write to it. Are we ready for that?</p>`,
        he: `<p>כל הערוצים עובדים באותה דרך. הפלטפורמה שולחת בקשת HTTPS, כלומר <strong>webhook</strong>, ל-backend שלך. אתה מאמת שהיא אמיתית, <strong>מאשר מהר שקיבלת</strong>, עושה את העבודה האיטית מול ה-LLM ברקע, ועונה דרך ה-API של הפלטפורמה. מה ששונה הוא איך מאמתים וכמה זמן יש לך:</p>
<ul>
<li><strong>Slack Events API</strong>: צריך להחזיר HTTP 2xx תוך <strong>3 שניות</strong>, אחרת Slack סופר את המסירה ככישלון. אז הוא שולח שוב, עד 3 פעמים (מיד, אחרי דקה, אחרי 5 דקות), עם header בשם <code>x-slack-retry-num</code>. מאמתים את הבקשות עם ה-signing secret.</li>
<li><strong>Telegram Bot API</strong>: נרשמים עם <code>setWebhook</code> ועם <code>secret_token</code>. מאז Telegram שולח את הסוד הזה בכל update, ב-header בשם <code>X-Telegram-Bot-Api-Secret-Token</code>. אפשר להשתמש ב-webhook או ב-polling עם <code>getUpdates</code>, לא בשניהם.</li>
<li><strong>Widget באתר</strong>: זה endpoint שלך, ולכן גם האימות (session cookie או JWT), ה-CORS וה-streaming לדפדפן (SSE) באחריותך.</li>
</ul>
<p>מ-3 השניות האלה נולד באג קלאסי של צ'אטבוטים. קריאה ל-LLM לוקחת לעיתים קרובות יותר זמן, ולכן handler שמחכה לה מפספס את המועד, Slack שולח את ה-event שוב, והמשתמש מקבל את אותה תשובה עד 4 פעמים. לכן קודם מאשרים, אחר כך שמים את העבודה בתור, ומסננים כפילויות לפי מזהה ה-event.</p>
<p>הנה הגרסה של Telegram. עקוב אחרי הסדר של שלושת הצעדים בתוך <code>telegram()</code>:</p>
<pre># register the webhook (Telegram)
curl "https://api.telegram.org/bot$TG_TOKEN/setWebhook" \\
  -d url=https://bot.my-shop.dev/telegram -d secret_token=$TG_SECRET

# FastAPI receiver: verify, ack, process in the background
@app.post("/telegram")
async def telegram(req: Request, bg: BackgroundTasks):
    if req.headers.get("X-Telegram-Bot-Api-Secret-Token") != os.environ["TG_SECRET"]:
        raise HTTPException(status_code=403)
    update = await req.json()
    bg.add_task(handle_update, update)    # real setups: push to a queue + worker
    return {"ok": True}                    # ack in milliseconds

def handle_update(update):
    chat_id = update["message"]["chat"]["id"]
    history = load_history(chat_id)        # Redis / DB, keyed by chat
    history.append({"role": "user", "content": update["message"]["text"]})
    reply = answer(history)                # the loop from level 2
    save_history(chat_id, history)
    send_message(chat_id, reply)           # POST .../sendMessage</pre>
<p>סוד שגוי מקבל 403 לפני שקורה משהו אחר. בקשה תקינה מאושרת מיד, ו-<code>handle_update</code> עושה את החלק האיטי אחר כך. הוא קורא לאותה פונקציה <code>answer</code> שכתבנו ברמה 2.</p>
<p>שים לב מה יצא מהלולאה. <strong>מצב השיחה</strong> יושב עכשיו ב-store לפי מזהה הצ'אט, כי ה-API עצמו הוא stateless. וה<strong>זהות</strong> מגיעה מהפלטפורמה (מזהה משתמש ב-Slack, מזהה צ'אט ב-Telegram); אתה ממפה אותה ללקוח לפני ש-tool כלשהו רץ.</p>
<p>עכשיו כל מי שמוצא את הבוט יכול לכתוב לו. האם אנחנו מוכנים לזה?</p>`
      }
    },
    {
      h: { en: "The production checklist: auth, limits, logs, cost, guardrails", he: "ה-checklist לפרודקשן: auth, מגבלות, לוגים, עלות ו-guardrails" },
      body: {
        en: `<p>Not yet. A bot on a public channel is an API that anyone can call, and every call spends your money. Treat it like one. Go over this table before launch, and for each row ask who would notice if it were missing:</p>
<table>
<tr><th>Concern</th><th>What to do</th></tr>
<tr><td>Auth</td><td>Verify every webhook (signing secret / secret token). Map the channel user to a customer; tools only see that customer's data.</td></tr>
<tr><td>Rate limits</td><td>Per user (e.g. 20 messages / 10 min) and global, in a shared store like Redis. Also limit message length.</td></tr>
<tr><td>Cost caps</td><td>Cap <code>max_tokens</code>, history length and tool steps; a daily spend budget per user and for the whole bot, with an alert at 80% and a hard stop at 100%.</td></tr>
<tr><td>Logging</td><td>Per request: prompt version, model, input/output tokens, tools called, latency, outcome. Redact PII; keep raw transcripts short-lived.</td></tr>
<tr><td>Guardrails</td><td>Topic scope in the system prompt <em>and</em> checks in code: block secrets and internal URLs in output, require human approval for refunds or anything outward.</td></tr>
<tr><td>Evals</td><td>A set of real conversations (happy path, angry customer, injection attempt, unknown order) run on every prompt or model change.</td></tr>
<tr><td>Versioning</td><td>Prompts in git (<code>support/v7.txt</code>), model id pinned in config, changes rolled out like a deploy with a rollback.</td></tr>
</table>
<p>Most of these rows are things you'd do for any public API. The new ones are the cost caps, the guardrails and the evals, because here the logic is a prompt and its price depends on what people write.</p>
<p>So calculate the price before launch, not after. Take a conversation with 4 user turns and 2 tool calls. That's about 6 calls to the model. At roughly 3,000 input tokens per call it's 18,000 input tokens, plus about 1,500 output tokens. Multiply by your provider's price per million tokens and by the number of conversations a day.</p>
<p>Two things move that number. History is sent again on every turn, so long chats cost more per message; trim or summarize the old turns. And if the stable parts (tools and system prompt) come first, the provider's prompt caching can reuse them at a lower price.</p>
<blockquote>💡 Real world: a common launch-week problem of public bots isn't a hack. It's someone running a script that sends thousands of messages. Per-user rate limits and a daily budget turn that from a bill into a log line.</blockquote>
<p>So the two requests from the opening end on different levels. The runbook helper stays on level 1 until it needs live data or its own channel. The order bot goes to level 3, because customers are strangers and orders are private. The rule is to stay on the lowest level that does the job, and to add this table before the public arrives. For the cost side, see <a href="#/lesson/ai-gateway-design">designing an AI gateway</a>; for a bot that knows its user and acts on their behalf, continue with <a href="#/lesson/agents-personal-assistant">personal assistants</a>.</p>`,
        he: `<p>עוד לא. בוט בערוץ ציבורי הוא API שכל אחד יכול לקרוא לו, וכל קריאה מוציאה כסף שלך. התייחס אליו בהתאם. עבור על הטבלה הזאת לפני ההשקה, ובכל שורה שאל מי היה שם לב אם היא הייתה חסרה:</p>
<table>
<tr><th>נושא</th><th>מה עושים</th></tr>
<tr><td>Auth</td><td>מאמתים כל webhook עם signing secret או secret token. ממפים את משתמש הערוץ ללקוח, וה-tools רואים רק את הדאטה של הלקוח הזה.</td></tr>
<tr><td>Rate limits</td><td>לכל משתמש (למשל 20 הודעות ל-10 דקות) וגם גלובלי, ב-store משותף כמו Redis. מגבילים גם את אורך ההודעה.</td></tr>
<tr><td>תקרות עלות</td><td>מגבילים את <code>max_tokens</code>, את אורך ההיסטוריה ואת מספר הצעדים; תקציב הוצאה יומי לכל משתמש ולכל הבוט, עם התראה ב-80% ועצירה קשיחה ב-100%.</td></tr>
<tr><td>לוגים</td><td>לכל בקשה: גרסת prompt, מודל, token-ים של input ו-output, אילו tools נקראו, latency ותוצאה. מסתירים PII ושומרים transcripts גולמיים לזמן קצר.</td></tr>
<tr><td>Guardrails</td><td>תחום נושאים ב-system prompt <em>וגם</em> בדיקות בקוד: חוסמים סודות וכתובות פנימיות בפלט, ודורשים אישור אנושי להחזרים כספיים או לכל פעולה כלפי חוץ.</td></tr>
<tr><td>Evals</td><td>סט של שיחות אמיתיות (המסלול התקין, לקוח כועס, ניסיון injection, הזמנה שלא קיימת) שרץ על כל שינוי prompt או מודל.</td></tr>
<tr><td>גרסאות</td><td>Prompts ב-git (<code>support/v7.txt</code>), מזהה מודל נעול ב-config, ושינויים יוצאים כמו deploy עם אפשרות rollback.</td></tr>
</table>
<p>רוב השורות הן דברים שהיית עושה לכל API ציבורי. החדשות הן תקרות העלות, ה-guardrails וה-evals, כי כאן הלוגיקה היא prompt, והמחיר תלוי במה שאנשים כותבים.</p>
<p>לכן חשב את המחיר לפני ההשקה, לא אחריה. קח שיחה עם 4 תורות של משתמש ו-2 קריאות ל-tools. אלה בערך 6 קריאות למודל. לפי כ-3,000 input tokens לקריאה זה 18,000 input tokens, ועוד כ-1,500 output tokens. הכפל במחיר למיליון token-ים אצל הספק שלך ובמספר השיחות ביום.</p>
<p>שני דברים מזיזים את המספר הזה. ההיסטוריה נשלחת שוב בכל תור, ולכן שיחות ארוכות עולות יותר לכל הודעה; קצץ או סכם את התורות הישנים. ואם החלקים הקבועים (ה-tools וה-system prompt) באים ראשונים, ה-prompt caching של הספק יכול להשתמש בהם שוב במחיר נמוך יותר.</p>
<blockquote>💡 מהשטח: תקלה נפוצה בשבוע ההשקה של בוט ציבורי היא לא פריצה. זה מישהו שמריץ סקריפט ששולח אלפי הודעות. Rate limits לכל משתמש ותקציב יומי הופכים את זה מחשבונית לשורה בלוג.</blockquote>
<p>אז שתי הבקשות מהפתיחה מסתיימות ברמות שונות. עוזר ה-runbooks נשאר ברמה 1, עד שיצטרך דאטה חיה או ערוץ משלו. בוט ההזמנות עולה לרמה 3, כי הלקוחות הם אנשים זרים וההזמנות פרטיות. הכלל הוא להישאר ברמה הנמוכה ביותר שעושה את העבודה, ולהשלים את הטבלה לפני שהקהל מגיע. על צד העלות קרא בשיעור <a href="#/lesson/ai-gateway-design">תכנון AI Gateway</a>. לבוט שמכיר את המשתמש שלו ופועל בשמו, המשך אל <a href="#/lesson/agents-personal-assistant">עוזר אישי</a>.</p>`
      }
    }
  ],
  diagram: `Slack / Telegram / web widget
        |  HTTPS webhook (signed / secret token)
        v
 [ ingress + verify ] --ack 200 in < 3 s-->  platform
        |
        v
 [ queue ] --> [ worker ] -- rate limit + budget check (Redis)
                   |
                   |  history (Redis/DB)  + system prompt v7 (git)
                   v
              [ LLM API ] <--- tool_result ---+
                   |  tool_use                 |
                   v                           |
           [ tools: orders API, scoped to this customer ]
                   |
                   v
   reply via platform API (chat.postMessage / sendMessage)
   logs: prompt version, model, tokens, tools, latency, cost`,
  handsOn: [
    { cmd: "pip install anthropic && export BOT_MODEL=<model-id-from-docs> && python support_bot.py", what: { en: "Run the 40-line bot locally; ask about ORD-10042 and about ORD-99999 and compare how it handles not_found.", he: "להריץ את הבוט של 40 השורות מקומית; לשאול על ORD-10042 ועל ORD-99999 ולהשוות איך הוא מטפל ב-not_found." } },
    { cmd: "curl -s \"https://api.telegram.org/bot$TG_TOKEN/getWebhookInfo\" | jq '{url, pending_update_count, last_error_message}'", what: { en: "Check a Telegram bot's webhook: where it points, how many updates are queued, and the last delivery error.", he: "בדיקת ה-webhook של בוט ב-Telegram: לאן הוא מצביע, כמה updates מחכים בתור, ומה שגיאת המסירה האחרונה." } },
    { cmd: "curl -s -X POST localhost:8000/telegram -H 'X-Telegram-Bot-Api-Secret-Token: wrong' -d '{}' -o /dev/null -w '%{http_code}\\n'", what: { en: "Prove your receiver rejects unsigned calls: expect 403 with a wrong secret.", he: "להוכיח שה-receiver שלך דוחה קריאות לא חתומות: עם secret שגוי מצפים ל-403." } },
    { cmd: "redis-cli INCR rl:user:U123:$(date +%Y%m%d%H%M) && redis-cli EXPIRE rl:user:U123:$(date +%Y%m%d%H%M) 600", what: { en: "The core of a per-user rate limit: a counter per user per window with a TTL. Reject when it passes your limit.", he: "הלב של rate limit לכל משתמש: counter לכל משתמש ולכל חלון זמן עם TTL. דוחים כשהוא עובר את הגבול." } }
  ],
  mnemonic: {
    en: "Brief → Build → Ship: brief a no-code assistant, build a loop with tools, ship behind a webhook with 'VALCGEV': Verify, Ack fast, Limit, Cap cost, Guard, Eval, Version.",
    he: "תדריך ← בנייה ← שחרור: לתדרך עוזר בלי קוד, לבנות לולאה עם tools, ולשחרר מאחורי webhook עם VALCGEV: לאמת, ack מהר, להגביל, תקרת עלות, guardrails, evals וגרסאות."
  },
  pitfalls: [
    { en: "Calling the LLM inside the webhook handler. Slack expects a 2xx within 3 s, retries, and the user gets duplicate answers. Ack first, process async, dedupe on event id.", he: "לקרוא ל-LLM בתוך ה-handler של ה-webhook. Slack מצפה ל-2xx תוך 3 שניות, שולח שוב, והמשתמש מקבל תשובות כפולות. קודם עונים שקיבלנו, מעבדים אסינכרונית, ועושים dedupe לפי מזהה ה-event." },
    { en: "One global API token for the orders tool. A prompt-injected user can then ask about anyone's order. Scope tool credentials to the authenticated customer.", he: "Token גלובלי אחד ל-tool של ההזמנות. אז משתמש שעשה prompt injection יכול לשאול על ההזמנה של כל אחד. מגבילים את ה-credentials של ה-tool ללקוח המאומת." },
    { en: "Unbounded history: every message resends the whole chat, so cost per message grows with conversation length. Trim or summarize and cap tokens.", he: "היסטוריה בלי גבול: כל הודעה שולחת שוב את כל הצ'אט, כך שהעלות לכל הודעה גדלה עם אורך השיחה. מקצצים או מסכמים, ומגבילים token-ים." },
    { en: "Building on a no-code product without checking its roadmap. Custom GPTs and personal-account Gems were both replaced in late 2026; keep your instructions and files in git so you can move them.", he: "לבנות על מוצר בלי קוד בלי לבדוק את ה-roadmap שלו. Custom GPTs ו-Gems בחשבונות אישיים הוחלפו בסוף 2026; תשמור את ההוראות והקבצים ב-git כדי שתוכל להעביר אותם." }
  ],
  interview: [
    { q: { en: "Design a Slack bot that answers questions about internal runbooks. What are the key components?", he: "תתכנן בוט ל-Slack שעונה על שאלות לגבי runbooks פנימיים. מה הרכיבים המרכזיים?" },
      a: { en: "Events API webhook → verify signature → ack within 3 s → queue → worker with dedupe on event id. The worker loads thread history, retrieves relevant runbook chunks (RAG) with the user's permissions, calls the LLM with a versioned system prompt and read-only tools, posts the answer in-thread with sources. Around it: per-user rate limits, token and daily spend caps, structured logs and traces, an eval set of real questions, and a feedback button that feeds the eval set.", he: "Webhook של Events API ← אימות חתימה ← תשובת ack תוך 3 שניות ← תור ← worker עם dedupe לפי מזהה ה-event. ה-worker טוען את היסטוריית ה-thread, שולף קטעי runbook רלוונטיים (RAG) לפי ההרשאות של המשתמש, קורא ל-LLM עם system prompt עם גרסה ו-tools של קריאה בלבד, ומפרסם את התשובה ב-thread עם מקורות. מסביב: rate limits לכל משתמש, תקרות על token-ים והוצאה יומית, לוגים מובנים ו-traces, eval set של שאלות אמיתיות, וכפתור feedback שמזין את ה-eval set." } },
    { q: { en: "When is a no-code assistant enough, and when do you write code?", he: "מתי עוזר בלי קוד מספיק, ומתי כותבים קוד?" },
      a: { en: "No-code is enough for an internal helper over a handful of documents used inside one chat app. Write code when you need your own channel or UI, per-user data access, write actions, strict cost and rate control, audit logs, or evals in CI, or when you can't depend on a vendor feature that may be renamed or retired.", he: "בלי קוד מספיק לעוזר פנימי על כמה מסמכים, בתוך אפליקציית צ'אט אחת. כותבים קוד כשצריך ערוץ או ממשק משלך, גישה לדאטה לפי משתמש, פעולות כתיבה, שליטה הדוקה בעלות וב-rate, audit logs או evals ב-CI, או כשאי אפשר להיות תלוי בפיצ'ר של ספק שעלול לשנות שם או לצאת משימוש." } }
  ],
  quiz: [
    { q: { en: "Your Slack bot sometimes answers the same question 3-4 times. Most likely cause?", he: "הבוט שלך ב-Slack לפעמים עונה על אותה שאלה 3-4 פעמים. מה הסיבה הסבירה?" },
      options: [
        { en: "Temperature is too high", he: "ה-temperature גבוה מדי" },
        { en: "The handler calls the LLM before responding, misses Slack's 3-second window, and Slack retries", he: "ה-handler קורא ל-LLM לפני שהוא עונה, מפספס את חלון 3 השניות של Slack, ו-Slack שולח שוב" },
        { en: "The system prompt is too long", he: "ה-system prompt ארוך מדי" },
        { en: "Slack doesn't support bots in threads", he: "Slack לא תומך בבוטים ב-threads" }
      ],
      answer: 1, explain: { en: "Ack within 3 s, process in the background, and dedupe retries (they carry x-slack-retry-num) on the event id.", he: "עונים תוך 3 שניות, מעבדים ברקע, ועושים dedupe ל-retries (יש להם x-slack-retry-num) לפי מזהה ה-event." } },
    { q: { en: "Where should the 'only this customer's orders' rule be enforced?", he: "איפה צריך לאכוף את החוק \"רק ההזמנות של הלקוח הזה\"?" },
      options: [
        { en: "Only in the system prompt", he: "רק ב-system prompt" },
        { en: "In the tool's credentials and code, based on the authenticated user", he: "ב-credentials ובקוד של ה-tool, לפי המשתמש המאומת" },
        { en: "In a few-shot example", he: "בדוגמת few-shot" },
        { en: "Nowhere; models don't leak data", he: "בשום מקום; מודלים לא מדליפים דאטה" }
      ],
      answer: 1, explain: { en: "Prompts can be talked around; the tool's access scope can't. Authorization lives in code.", he: "אפשר לשכנע prompt לעשות משהו אחר; את היקף הגישה של ה-tool אי אפשר. הרשאות יושבות בקוד." } },
    { q: { en: "Why does a long chat cost more per message than a short one?", he: "למה שיחה ארוכה עולה יותר לכל הודעה משיחה קצרה?" },
      options: [
        { en: "Providers charge a per-conversation fee", he: "ספקים גובים עמלה לכל שיחה" },
        { en: "The whole history is sent as input tokens on every call", he: "כל ההיסטוריה נשלחת כ-input tokens בכל קריאה" },
        { en: "The model gets slower with age", he: "המודל נהיה איטי יותר עם הזמן" },
        { en: "Webhooks cost more after 10 messages", he: "Webhooks עולים יותר אחרי 10 הודעות" }
      ],
      answer: 1, explain: { en: "The API is stateless, so you resend history each time. Trim, summarize, and use prompt caching for the stable prefix.", he: "ה-API הוא stateless, אז שולחים את ההיסטוריה מחדש בכל פעם. מקצצים, מסכמים, ומשתמשים ב-prompt caching ל-prefix הקבוע." } }
  ],
  related: ["agents-what-is-an-agent", "agents-prompting-by-example", "ai-gateway-design", "ai-agent-runtime", "ai-agent-evals", "ai-security-practice", "pr-owasp-api-llm", "ai-rag-deep"]
});

INFRA.glossary.push(
  { term: "System prompt", track: "agents", aliases: ["system message", "system instructions"], def: { en: "The instructions sent with every model call that set identity, rules, tone and output format for the whole conversation; written by the builder and versioned, unlike the user's messages.", he: "ההוראות שנשלחות עם כל קריאה למודל וקובעות זהות, חוקים, טון ופורמט פלט לכל השיחה; נכתבות ע\"י מי שבונה ונשמרות עם גרסאות, בניגוד להודעות של המשתמש." }, lesson: "agents-prompting-by-example" },
  { term: "Few-shot prompting", track: "agents", aliases: ["few-shot", "multishot prompting"], def: { en: "Putting a few worked input/output examples (typically 3-5, diverse and delimited) in the prompt so the model copies the format and decision boundary.", he: "הכנסת כמה דוגמאות פתורות של קלט ופלט (בדרך כלל 3-5, מגוונות ומופרדות בתגיות) לתוך ה-prompt, כדי שהמודל יעתיק את הפורמט ואת גבול ההחלטה." }, lesson: "agents-prompting-by-example" },
  { term: "Structured outputs", track: "agents", aliases: ["structured output", "JSON mode"], def: { en: "An API feature that constrains the model's answer to a given JSON Schema so it always parses; it guarantees shape, not correctness of values.", he: "פיצ'ר של API שמגביל את תשובת המודל ל-JSON Schema נתון כך שהיא תמיד עוברת parse; הוא מבטיח צורה, לא נכונות של ערכים." }, lesson: "agents-prompting-by-example" },
  { term: "Tool calling", track: "agents", aliases: ["function calling", "tool use"], def: { en: "The model returns a structured request (tool name + JSON arguments) instead of text; your code runs the function and sends the result back so the model can continue.", he: "המודל מחזיר בקשה מובנית (שם tool וארגומנטים ב-JSON) במקום טקסט; הקוד שלך מריץ את הפונקציה ושולח את התוצאה חזרה כדי שהמודל ימשיך." }, lesson: "agents-what-is-an-agent" },
  { term: "Agent loop", track: "agents", aliases: ["agentic loop"], def: { en: "Call the model, run any tools it asks for, append the results, repeat until it answers or a step/budget limit stops it.", he: "לקרוא למודל, להריץ את ה-tools שהוא מבקש, להוסיף את התוצאות, ולחזור על זה עד שהוא עונה או עד שהגבלת צעדים או תקציב עוצרת אותו." }, lesson: "agents-what-is-an-agent" },
  { term: "Guardrails", track: "agents", aliases: ["LLM guardrails"], def: { en: "Checks around a model, in prompts and in code: input/output filters, topic limits, secret and PII blocking, schema validation and human approval for risky actions.", he: "בדיקות סביב מודל, ב-prompts ובקוד: פילטרים לקלט ולפלט, הגבלת נושאים, חסימת סודות ו-PII, ולידציה מול schema ואישור אנושי לפעולות מסוכנות." }, lesson: "agents-build-custom-bot" },
  { term: "Prompt template", track: "agents", def: { en: "A versioned prompt file with variables filled at runtime (team, labels, examples), so prompts are reviewed, logged and rolled back like code.", he: "קובץ prompt עם גרסה ומשתנים שמתמלאים בזמן ריצה (צוות, labels, דוגמאות), כך ש-prompts עוברים review, נרשמים בלוג ועוברים rollback כמו קוד." }, lesson: "agents-prompting-by-example" }
);
