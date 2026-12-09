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
  analogy: {
    en: "Prompting is briefing a brilliant contractor who joined five minutes ago and has zero memory of your company. 'Fix the logs thing' gets you a guess. 'You're on the platform team; here's the log path, the retention rule, and two examples of the report I want, in this table format' gets you the job done. The contractor isn't smarter in the second case; the brief is.",
    he: "Prompting זה לתדרך קבלן מבריק שהצטרף לפני חמש דקות ולא יודע כלום על החברה שלך. \"תסדר את העניין עם הלוגים\" ייתן לך ניחוש. \"אתה בצוות platform; זה ה-path של הלוגים, זה חוק ה-retention, והנה שתי דוגמאות לדוח שאני רוצה, בפורמט הטבלה הזה\" ייתן לך עבודה גמורה. הקבלן לא נהיה חכם יותר במקרה השני; התדריך נהיה טוב יותר."
  },
  sections: [
    {
      h: { en: "System prompt vs user prompt: who says what", he: "System prompt מול user prompt: מי אומר מה" },
      body: {
        en: `<p>Every chat API call is a list of messages with roles. The <strong>system prompt</strong> holds what stays true for the whole conversation: identity, rules, tone, output format. The <strong>user</strong> messages hold this turn's request and data. The <strong>assistant</strong> messages are the model's previous answers, which you send back every time, because the model itself remembers nothing between calls.</p>
<pre>{
  "model": "MODEL_ID",
  "max_tokens": 500,
  "system": "You are the on-call assistant of a platform team. Answer in at most 5 bullet points. If you are not sure, say so.",
  "messages": [
    {"role": "user", "content": "Pods in namespace payments restart every 10 minutes. Where do I start?"}
  ]
}</pre>
<p>That's the Anthropic Messages API shape (<code>system</code> is a top-level field). OpenAI-style APIs and local servers such as Ollama put it as the first message with <code>"role": "system"</code> (newer OpenAI APIs also call it <code>developer</code> or <code>instructions</code>). Same idea everywhere.</p>
<ul>
<li><strong>System</strong>: written once by the builder, versioned in git, the same for every user.</li>
<li><strong>User</strong>: changes every turn; may contain untrusted text (emails, tickets, web pages).</li>
<li>In a chat app (ChatGPT, Claude, Gemini) the "custom instructions" or project instructions you set are effectively your system prompt.</li>
</ul>
<blockquote>💡 Real world: when a bot "forgets" a rule after 30 turns, the rule was usually said once in a user message that scrolled far back. Rules that must always hold belong in the system prompt.</blockquote>`,
        he: `<p>כל קריאה ל-API של צ'אט היא רשימת הודעות עם תפקידים. ה-<strong>system prompt</strong> מחזיק את מה שנכון לכל השיחה: זהות, חוקים, טון ופורמט פלט. הודעות ה-<strong>user</strong> מחזיקות את הבקשה והדאטה של התור הנוכחי. הודעות ה-<strong>assistant</strong> הן התשובות הקודמות של המודל, ואתה שולח אותן שוב בכל קריאה, כי המודל עצמו לא זוכר כלום בין קריאות.</p>
<pre>{
  "model": "MODEL_ID",
  "max_tokens": 500,
  "system": "You are the on-call assistant of a platform team. Answer in at most 5 bullet points. If you are not sure, say so.",
  "messages": [
    {"role": "user", "content": "Pods in namespace payments restart every 10 minutes. Where do I start?"}
  ]
}</pre>
<p>זה המבנה של Messages API של Anthropic, שבו <code>system</code> הוא שדה ברמה העליונה. ב-API בסגנון OpenAI ובשרתים מקומיים כמו Ollama הוא ההודעה הראשונה עם <code>"role": "system"</code> (ב-API החדשים של OpenAI קוראים לו גם <code>developer</code> או <code>instructions</code>). אותו רעיון בכל מקום.</p>
<ul>
<li><strong>System</strong>: נכתב פעם אחת ע"י מי שבונה, נשמר ב-git עם גרסאות, זהה לכל המשתמשים.</li>
<li><strong>User</strong>: משתנה בכל תור, ויכול להכיל טקסט לא אמין (מיילים, tickets, דפי web).</li>
<li>באפליקציית צ'אט (ChatGPT, Claude, Gemini) ה-custom instructions או ההוראות של ה-project הן בפועל ה-system prompt שלך.</li>
</ul>
<blockquote>💡 מהשטח: כשבוט "שוכח" חוק אחרי 30 תורות, בדרך כלל החוק נאמר פעם אחת בהודעת user שכבר רחוקה מאוד אחורה. חוקים שחייבים להחזיק תמיד שייכים ל-system prompt.</blockquote>`
      }
    },
    {
      h: { en: "Role, context, task, format: three BAD → GOOD rewrites", he: "תפקיד, context, משימה, פורמט: שלושה שכתובים מ-BAD ל-GOOD" },
      body: {
        en: `<p>Almost every weak prompt is missing one of four things: <strong>role</strong> (who answers), <strong>context</strong> (facts the model can't guess), <strong>task</strong> (what exactly, with limits), <strong>format</strong> (shape and length of the answer).</p>
<pre>BAD:  Summarize this incident.

GOOD: You are writing for engineering managers who were not on the call.
      Summarize the incident timeline below in 5 bullets max:
      impact (users, minutes), root cause, what fixed it, 2 follow-ups.
      Use the timestamps from the log. Don't speculate beyond the log.
      &lt;log&gt;...&lt;/log&gt;</pre>
<pre>BAD:  Write a bash script to clean old logs.

GOOD: Write a bash script for Ubuntu 24.04 that deletes *.log.gz files
      older than 14 days under /var/log/myapp, keeps the newest 3 files
      regardless of age, supports --dry-run (print, don't delete),
      and exits non-zero on errors. Use set -euo pipefail. No sudo inside.</pre>
<pre>BAD:  Is this YAML good?

GOOD: Review this Kubernetes Deployment for production readiness.
      Check: resource requests/limits, liveness/readiness probes,
      securityContext (non-root, read-only fs), replicas &gt;= 2, image tag
      pinned (no :latest). Answer as a table: check | ok/missing | fix.</pre>
<p>Two more habits that change results a lot:</p>
<ul>
<li><strong>Say what to do, not only what not to do.</strong> "Don't be verbose, no markdown" works worse than "Answer in at most 3 plain-text sentences."</li>
<li><strong>Give the why.</strong> "Keep it under 300 characters because it's sent as an SMS" lets the model make good choices you didn't list.</li>
</ul>`,
        he: `<p>כמעט לכל prompt חלש חסר אחד מארבעה דברים: <strong>תפקיד</strong> (מי עונה), <strong>context</strong> (עובדות שהמודל לא יכול לנחש), <strong>משימה</strong> (מה בדיוק, ועם אילו גבולות), <strong>פורמט</strong> (הצורה והאורך של התשובה).</p>
<pre>BAD:  Summarize this incident.

GOOD: You are writing for engineering managers who were not on the call.
      Summarize the incident timeline below in 5 bullets max:
      impact (users, minutes), root cause, what fixed it, 2 follow-ups.
      Use the timestamps from the log. Don't speculate beyond the log.
      &lt;log&gt;...&lt;/log&gt;</pre>
<pre>BAD:  Write a bash script to clean old logs.

GOOD: Write a bash script for Ubuntu 24.04 that deletes *.log.gz files
      older than 14 days under /var/log/myapp, keeps the newest 3 files
      regardless of age, supports --dry-run (print, don't delete),
      and exits non-zero on errors. Use set -euo pipefail. No sudo inside.</pre>
<pre>BAD:  Is this YAML good?

GOOD: Review this Kubernetes Deployment for production readiness.
      Check: resource requests/limits, liveness/readiness probes,
      securityContext (non-root, read-only fs), replicas &gt;= 2, image tag
      pinned (no :latest). Answer as a table: check | ok/missing | fix.</pre>
<p>עוד שני הרגלים שמשנים תוצאות מאוד:</p>
<ul>
<li><strong>תגיד מה לעשות, לא רק מה לא לעשות.</strong> "אל תהיה ארוך, בלי markdown" עובד פחות טוב מ-"ענה בעד 3 משפטים של טקסט רגיל".</li>
<li><strong>תן את הסיבה.</strong> "תשמור על פחות מ-300 תווים כי זה נשלח ב-SMS" נותן למודל לקבל החלטות טובות שלא פירטת.</li>
</ul>`
      }
    },
    {
      h: { en: "Few-shot: show, don't describe (a real 3-shot classifier)", he: "Few-shot: להראות במקום לתאר (classifier אמיתי עם 3 דוגמאות)" },
      body: {
        en: `<p>Describing a label set in prose leaves edge cases open. A few worked examples pin down format, tone and borderline decisions better than paragraphs of rules. This is <strong>few-shot</strong> (or multishot) prompting. Anthropic's guide suggests 3-5 examples that are relevant, diverse, and wrapped in tags so the model can tell them apart from instructions.</p>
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
<ul>
<li><strong>Diverse, not just more.</strong> Three billing examples teach "most tickets are billing". Cover each label and the confusing border (an "access" ticket that mentions an outage).</li>
<li><strong>Match the real input.</strong> If real tickets are in Hebrew with typos, your examples should be too.</li>
<li><strong>Watch for copying.</strong> Models imitate examples closely, including length and wording. If every example answer starts with "Sure!", so will production.</li>
</ul>`,
        he: `<p>תיאור של רשימת labels בפרוזה משאיר מקרי קצה פתוחים. כמה דוגמאות פתורות מקבעות פורמט, טון והחלטות גבוליות יותר טוב מפסקאות של חוקים. זה נקרא <strong>few-shot</strong> (או multishot) prompting. המדריך של Anthropic ממליץ על 3-5 דוגמאות רלוונטיות ומגוונות, עטופות בתגיות כדי שהמודל יבדיל בינן לבין ההוראות.</p>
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
<ul>
<li><strong>מגוון, לא רק כמות.</strong> שלוש דוגמאות של billing מלמדות "רוב ה-tickets הם billing". תכסה כל label ואת הגבול המבלבל (ticket של access שמזכיר outage).</li>
<li><strong>שיתאים לקלט האמיתי.</strong> אם ה-tickets האמיתיים בעברית ועם שגיאות כתיב, גם הדוגמאות צריכות להיות כאלה.</li>
<li><strong>תיזהר מהעתקה.</strong> מודלים מחקים דוגמאות מקרוב, כולל אורך וניסוח. אם כל תשובה בדוגמאות מתחילה ב-"Sure!", גם בפרודקשן זה יקרה.</li>
</ul>`
      }
    },
    {
      h: { en: "Structured output: JSON with a schema, data inside tags", he: "פלט מובנה: JSON עם schema, ודאטה בתוך תגיות" },
      body: {
        en: `<p>If code reads the answer, don't parse free text with regex. Ask for JSON, and where the API supports it, <strong>enforce a JSON Schema</strong> so the output always parses. OpenAI's Responses API calls it Structured Outputs:</p>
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
<p>Other ways to get the same guarantee: Anthropic's <code>strict: true</code> on a tool definition, and Ollama's <code>format</code> field that takes a JSON Schema for local models. Without enforcement, still give the schema in the prompt and validate on your side.</p>
<p><strong>Delimiters.</strong> Wrap every piece of data in its own tag: <code>&lt;log&gt;</code>, <code>&lt;ticket&gt;</code>, <code>&lt;document source="runbook.md"&gt;</code>. The model then knows where instructions end and data starts, and you can say "use only what's inside &lt;log&gt;". Tags reduce confusion; they do <em>not</em> stop prompt injection on their own (see <a href="#/lesson/ai-security-practice">AI security in practice</a>).</p>
<blockquote>⚠️ Production tip: a schema guarantees shape, not truth. <code>"value": 97</code> parses fine even if the alert said 79. Check critical fields against the source.</blockquote>`,
        he: `<p>אם קוד קורא את התשובה, אל תפרסר טקסט חופשי עם regex. תבקש JSON, ואיפה שה-API תומך, <strong>תאכוף JSON Schema</strong> כדי שהפלט תמיד יעבור parse. ב-Responses API של OpenAI זה נקרא Structured Outputs:</p>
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
<p>דרכים נוספות לקבל את אותה הבטחה: <code>strict: true</code> על הגדרת tool אצל Anthropic, והשדה <code>format</code> של Ollama שמקבל JSON Schema למודלים מקומיים. בלי אכיפה, עדיין תן את ה-schema בתוך ה-prompt ותבדוק אותו בצד שלך.</p>
<p><strong>Delimiters.</strong> כל פיסת דאטה נעטפת בתגית משלה: <code>&lt;log&gt;</code>, <code>&lt;ticket&gt;</code>, <code>&lt;document source="runbook.md"&gt;</code>. ככה המודל יודע איפה נגמרות ההוראות ומתחילה הדאטה, ואתה יכול לכתוב "תשתמש רק במה שבתוך התגית log". תגיות מפחיתות בלבול; הן <em>לא</em> עוצרות prompt injection לבד (ראה <a href="#/lesson/ai-security-practice">אבטחת AI בפועל</a>).</p>
<blockquote>⚠️ טיפ לפרודקשן: schema מבטיח צורה, לא אמת. <code>"value": 97</code> יעבור parse גם אם בהתראה היה כתוב 79. תבדוק שדות קריטיים מול המקור.</blockquote>`
      }
    },
    {
      h: { en: "Reasoning, thinking models and prompt templates", he: "חשיבה, מודלים עם thinking ו-prompt templates" },
      body: {
        en: `<p><strong>Asking for reasoning.</strong> On a model without built-in thinking, "Think through the problem step by step, then give the final answer inside &lt;answer&gt; tags" often improves multi-step tasks (math, root-cause analysis), and the tags let code extract just the answer.</p>
<p><strong>Thinking / reasoning models</strong> already reason before answering, and you control it with an API setting (effort or a thinking budget) rather than with words. For them, vendor guides say a general instruction such as "think thoroughly" often beats a hand-written step list, and some models refuse or ignore prompts that ask them to print their reasoning. Worked examples still help: they shape how the model approaches similar problems.</p>
<p><strong>Old tricks that age out.</strong> "Prefilling" (starting the assistant's answer with <code>{</code> to force JSON) returns a 400 error on newer Anthropic models; use structured outputs instead. Re-check tricks when you change model.</p>
<p><strong>Templates with variables.</strong> A production prompt is a template in git, not a string glued in code:</p>
<pre># prompts/ticket_classifier/v3.txt
You classify support tickets for {{team_name}}.
Labels: {{labels | join(", ")}}.
Reply with the label only.
{{examples}}

# code
prompt = render("ticket_classifier/v3", team_name="platform",
                labels=LABELS, examples=load_examples("tickets_fewshot.xml"))</pre>
<p>Version it (<code>v3</code>), log which version answered each request, and you can roll back a prompt exactly like a deploy.</p>`,
        he: `<p><strong>לבקש reasoning.</strong> במודל בלי thinking מובנה, "תחשוב על הבעיה צעד אחרי צעד, ואז תן את התשובה הסופית בתוך תגיות answer" משפר לעיתים קרובות משימות מרובות שלבים (חשבון, ניתוח root cause), והתגיות מאפשרות לקוד לחלץ רק את התשובה.</p>
<p><strong>מודלים עם thinking או reasoning</strong> כבר חושבים לפני שהם עונים, ושולטים בזה דרך הגדרה ב-API (effort או תקציב thinking) ולא דרך מילים. אצלם, לפי המדריכים של הספקים, הוראה כללית כמו "think thoroughly" עובדת לרוב טוב יותר מרשימת צעדים שכתבת ביד, וחלק מהמודלים מסרבים או מתעלמים מבקשה להדפיס את החשיבה שלהם. דוגמאות פתורות עדיין עוזרות: הן מעצבות את הדרך שבה המודל ניגש לבעיות דומות.</p>
<p><strong>טריקים ישנים שמתיישנים.</strong> Prefill (להתחיל את התשובה של ה-assistant ב-<code>{</code> כדי להכריח JSON) מחזיר שגיאת 400 במודלים החדשים של Anthropic; משתמשים ב-structured outputs במקום. תבדוק טריקים מחדש בכל החלפת מודל.</p>
<p><strong>Templates עם משתנים.</strong> Prompt בפרודקשן הוא template ב-git, לא string שמודבק בקוד:</p>
<pre># prompts/ticket_classifier/v3.txt
You classify support tickets for {{team_name}}.
Labels: {{labels | join(", ")}}.
Reply with the label only.
{{examples}}

# code
prompt = render("ticket_classifier/v3", team_name="platform",
                labels=LABELS, examples=load_examples("tickets_fewshot.xml"))</pre>
<p>תן לו גרסה (<code>v3</code>), תרשום בלוג איזו גרסה ענתה על כל בקשה, ואז אפשר לעשות rollback ל-prompt בדיוק כמו ל-deploy.</p>`
      }
    },
    {
      h: { en: "Iterate with an eval set of 20 real cases", he: "לשפר עם eval set של 20 מקרים אמיתיים" },
      body: {
        en: `<p>Changing a prompt because one answer looked bad is how you fix one case and break three. Instead, keep a small <strong>eval set</strong>: ~20 real inputs with the expected output, including the nasty ones. Run every prompt version on all of them and compare scores.</p>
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
<pre>$ python run_eval.py
MISS billing -&gt; outage | Charged twice, also the site was slow
v3: 19/20</pre>
<ol>
<li>Write the prompt; run the set; read every miss.</li>
<li>Fix the cause (missing rule, missing example, ambiguous label), not the single case.</li>
<li>Re-run everything. Keep the change only if the total went up and nothing important broke.</li>
<li>Add every production failure to the set. 20 grows to 100 over time.</li>
</ol>
<p>For exact-match tasks (labels, JSON fields) the score is just equality. For free text, use a rubric or a second model as a judge; the full method is in <a href="#/lesson/ai-agent-evals">Agent evals</a>.</p>
<blockquote>💡 Real world: teams that keep an eval set swap models in a day (run the set, compare, ship). Teams without one stay on an old model for months because nobody knows what will break.</blockquote>`,
        he: `<p>לשנות prompt כי תשובה אחת נראתה רע זו הדרך לתקן מקרה אחד ולשבור שלושה. במקום זה, תחזיק <strong>eval set</strong> קטן: כ-20 קלטים אמיתיים עם הפלט הצפוי, כולל המקרים המגעילים. מריצים כל גרסה של ה-prompt על כולם ומשווים ציונים.</p>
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
<pre>$ python run_eval.py
MISS billing -&gt; outage | Charged twice, also the site was slow
v3: 19/20</pre>
<ol>
<li>כותבים את ה-prompt, מריצים את הסט וקוראים כל פספוס.</li>
<li>מתקנים את הסיבה (חוק חסר, דוגמה חסרה, label עמום), לא את המקרה הבודד.</li>
<li>מריצים הכול מחדש. משאירים את השינוי רק אם הציון הכולל עלה ושום דבר חשוב לא נשבר.</li>
<li>כל כישלון מפרודקשן נכנס לסט. עם הזמן 20 הופכים ל-100.</li>
</ol>
<p>במשימות של התאמה מדויקת (labels, שדות JSON) הציון הוא פשוט שוויון. בטקסט חופשי משתמשים ב-rubric או במודל שני בתור שופט; השיטה המלאה נמצאת ב-<a href="#/lesson/ai-agent-evals">Agent evals</a>.</p>
<blockquote>💡 מהשטח: צוותים שמחזיקים eval set מחליפים מודל ביום אחד (מריצים את הסט, משווים, משחררים). צוותים בלי סט כזה נשארים על מודל ישן חודשים, כי אף אחד לא יודע מה יישבר.</blockquote>`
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
  analogy: {
    en: "A chat model is a consultant on the phone: smart, but hands-free. An agent is the same consultant sitting at your desk with a keyboard, a list of tools they're allowed to use, and a notebook. They try something, look at the screen, try the next thing. That's powerful, and it's exactly why you decide which tools are on the desk and when they must ask you before pressing Enter.",
    he: "מודל צ'אט הוא יועץ בטלפון: חכם, אבל בלי ידיים. Agent הוא אותו יועץ כשהוא יושב ליד השולחן שלך עם מקלדת, רשימה של tools שמותר לו להשתמש בהם ומחברת. הוא מנסה משהו, מסתכל על המסך, ומנסה את הדבר הבא. זה חזק, ובדיוק בגלל זה אתה מחליט אילו tools על השולחן ומתי הוא חייב לשאול אותך לפני שהוא לוחץ Enter."
  },
  sections: [
    {
      h: { en: "The four parts: model, tools, loop, memory", he: "ארבעת החלקים: מודל, tools, לולאה וזיכרון" },
      body: {
        en: `<p>Strip any agent product down and you find four parts:</p>
<table>
<tr><th>Part</th><th>What it is</th><th>Infra example</th></tr>
<tr><td>Model</td><td>The LLM that reads everything and decides the next step</td><td>An API model or a local open-weights model</td></tr>
<tr><td>Tools</td><td>Functions <em>your code</em> runs on the model's request</td><td><code>get_pods</code>, <code>query_prometheus</code>, <code>create_ticket</code></td></tr>
<tr><td>Loop</td><td>Code that calls the model, runs tools, feeds results back, repeats</td><td>A <code>for</code> loop with a step limit</td></tr>
<tr><td>Memory</td><td>What the model sees each turn: the message history, plus notes or files saved between sessions</td><td>Conversation history, a runbook file, a vector store</td></tr>
</table>
<p>The model never touches your systems directly. It only produces text that <em>asks</em> for a tool call; your code decides whether to run it. That one fact is the base of all agent security: the permissions of an agent are the permissions of its tools.</p>
<blockquote>💡 Real world: "the agent deleted the table" always means "we gave the agent a tool that could delete the table, with credentials that allowed it, and no approval step".</blockquote>`,
        he: `<p>תפרק כל מוצר של agent ותמצא ארבעה חלקים:</p>
<table>
<tr><th>חלק</th><th>מה זה</th><th>דוגמה מתשתיות</th></tr>
<tr><td>מודל</td><td>ה-LLM שקורא הכול ומחליט על הצעד הבא</td><td>מודל דרך API או מודל open-weights מקומי</td></tr>
<tr><td>Tools</td><td>פונקציות ש<em>הקוד שלך</em> מריץ לבקשת המודל</td><td><code>get_pods</code>, <code>query_prometheus</code>, <code>create_ticket</code></td></tr>
<tr><td>לולאה</td><td>קוד שקורא למודל, מריץ tools, מחזיר תוצאות וחוזר חלילה</td><td>לולאת <code>for</code> עם הגבלת צעדים</td></tr>
<tr><td>זיכרון</td><td>מה שהמודל רואה בכל תור: היסטוריית ההודעות, ועוד הערות או קבצים שנשמרים בין sessions</td><td>היסטוריית שיחה, קובץ runbook, vector store</td></tr>
</table>
<p>המודל אף פעם לא נוגע במערכות שלך ישירות. הוא רק מייצר טקסט ש<em>מבקש</em> קריאה ל-tool, והקוד שלך מחליט אם להריץ אותה. העובדה הזאת היא הבסיס של כל אבטחת agents: ההרשאות של agent הן ההרשאות של ה-tools שלו.</p>
<blockquote>💡 מהשטח: "ה-agent מחק את הטבלה" תמיד אומר "נתנו ל-agent tool שיכול למחוק את הטבלה, עם credentials שאפשרו את זה, ובלי שלב אישור".</blockquote>`
      }
    },
    {
      h: { en: "Tool calling: the real JSON round trip", he: "Tool calling: הסיבוב האמיתי ב-JSON" },
      body: {
        en: `<p>You describe each tool with a name, a description and a JSON Schema for its input. The description is a prompt: it's how the model decides <em>when</em> to use the tool.</p>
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
<p><strong>1.</strong> The user asks "why does checkout keep restarting?". <strong>2.</strong> The model replies with <code>stop_reason: "tool_use"</code> and a block:</p>
<pre>{"type": "tool_use", "id": "toolu_01A0...", "name": "get_pod_status",
 "input": {"namespace": "payments", "label_selector": "app=checkout"}}</pre>
<p><strong>3.</strong> Your code runs it (here: the Kubernetes API with a read-only ServiceAccount) and sends the result back as the next user message:</p>
<pre>{"role": "user", "content": [{"type": "tool_result", "tool_use_id": "toolu_01A0...",
  "content": "checkout-7f9c: Running, restarts=14, lastState=OOMKilled (limit 256Mi)"}]}</pre>
<p><strong>4.</strong> The model either calls another tool (maybe <code>query_prometheus</code> for memory usage) or answers: "OOMKilled at a 256Mi limit; usage peaks at 310Mi; raise the limit or fix the leak."</p>
<p>That's the Anthropic Messages API shape. OpenAI-style APIs and Ollama use <code>"type": "function"</code> with a <code>parameters</code> schema and return <code>tool_calls</code>; the round trip is identical. Every tool definition is sent as input tokens on every call, so 40 verbose tools cost real money and confuse the model. OpenAI's guide suggests keeping fewer than ~20 available at a time.</p>`,
        he: `<p>מתארים כל tool עם שם, תיאור ו-JSON Schema לקלט. התיאור הוא prompt: ככה המודל מחליט <em>מתי</em> להשתמש ב-tool.</p>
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
<p><strong>1.</strong> המשתמש שואל "למה checkout כל הזמן עושה restart?". <strong>2.</strong> המודל עונה עם <code>stop_reason: "tool_use"</code> ובלוק כזה:</p>
<pre>{"type": "tool_use", "id": "toolu_01A0...", "name": "get_pod_status",
 "input": {"namespace": "payments", "label_selector": "app=checkout"}}</pre>
<p><strong>3.</strong> הקוד שלך מריץ את זה (כאן: Kubernetes API עם ServiceAccount של קריאה בלבד) ושולח את התוצאה בתור הודעת ה-user הבאה:</p>
<pre>{"role": "user", "content": [{"type": "tool_result", "tool_use_id": "toolu_01A0...",
  "content": "checkout-7f9c: Running, restarts=14, lastState=OOMKilled (limit 256Mi)"}]}</pre>
<p><strong>4.</strong> המודל או קורא ל-tool נוסף (אולי <code>query_prometheus</code> כדי לראות צריכת זיכרון) או עונה: "OOMKilled ב-limit של 256Mi; השיא הוא 310Mi; תעלה את ה-limit או תתקן את הדליפה."</p>
<p>זה המבנה של Messages API של Anthropic. ב-API בסגנון OpenAI וב-Ollama משתמשים ב-<code>"type": "function"</code> עם schema בשם <code>parameters</code>, ומקבלים חזרה <code>tool_calls</code>; הסיבוב זהה. כל הגדרת tool נשלחת כ-input tokens בכל קריאה, אז 40 tools עם תיאורים ארוכים עולים כסף אמיתי ומבלבלים את המודל. המדריך של OpenAI ממליץ להשאיר פחות מכ-20 זמינים בכל רגע.</p>`
      }
    },
    {
      h: { en: "Workflows vs agents: who decides the next step", he: "Workflows מול agents: מי מחליט על הצעד הבא" },
      body: {
        en: `<p>Anthropic's "Building effective agents" draws the line cleanly: <strong>workflows</strong> are LLMs and tools orchestrated through predefined code paths; <strong>agents</strong> are systems where the LLM dynamically directs its own process and tool usage.</p>
<pre># Workflow: you decide the steps
alert  = parse_alert(text)                 # LLM call 1 (structured output)
graphs = grafana.render(alert.service)     # plain code
summary = summarize(alert, graphs)         # LLM call 2
slack.post("#oncall", summary)             # plain code

# Agent: the model decides the steps
run_agent(goal="Find why checkout error rate rose since 14:00",
          tools=[get_pod_status, query_prometheus, get_recent_deploys, read_logs],
          max_steps=15)</pre>
<table>
<tr><th></th><th>Workflow</th><th>Agent</th></tr>
<tr><td>Steps</td><td>Known in advance</td><td>Depend on what it finds</td></tr>
<tr><td>Cost and latency</td><td>Predictable</td><td>Varies, often 5-20 model calls per task</td></tr>
<tr><td>Testing</td><td>Like normal code</td><td>Needs evals over whole runs</td></tr>
<tr><td>Good for</td><td>Triage, extraction, summaries, routing</td><td>Debugging, research, coding, multi-system tasks</td></tr>
</table>
<p>Most good production systems are workflows with one agentic step inside. The deeper patterns (routing, orchestrator-workers, evaluator loops) are in <a href="#/lesson/ai-agents-patterns">AI agent patterns in production</a>.</p>`,
        he: `<p>המאמר "Building effective agents" של Anthropic מותח את הקו בצורה נקייה: <strong>workflows</strong> הם LLMs ו-tools שמתוזמרים דרך מסלולי קוד מוגדרים מראש; <strong>agents</strong> הם מערכות שבהן ה-LLM מכוון בעצמו ובאופן דינמי את התהליך ואת השימוש ב-tools.</p>
<pre># Workflow: you decide the steps
alert  = parse_alert(text)                 # LLM call 1 (structured output)
graphs = grafana.render(alert.service)     # plain code
summary = summarize(alert, graphs)         # LLM call 2
slack.post("#oncall", summary)             # plain code

# Agent: the model decides the steps
run_agent(goal="Find why checkout error rate rose since 14:00",
          tools=[get_pod_status, query_prometheus, get_recent_deploys, read_logs],
          max_steps=15)</pre>
<table>
<tr><th></th><th>Workflow</th><th>Agent</th></tr>
<tr><td>צעדים</td><td>ידועים מראש</td><td>תלויים במה שהוא מוצא</td></tr>
<tr><td>עלות ו-latency</td><td>צפויים</td><td>משתנים, הרבה פעמים 5-20 קריאות למודל למשימה</td></tr>
<tr><td>בדיקות</td><td>כמו קוד רגיל</td><td>צריך evals על ריצות שלמות</td></tr>
<tr><td>מתאים עבור</td><td>טריאז', חילוץ מידע, סיכומים, ניתוב</td><td>דיבאג, מחקר, קוד, משימות שחוצות כמה מערכות</td></tr>
</table>
<p>רוב המערכות הטובות בפרודקשן הן workflows עם צעד אחד של agent בפנים. הדפוסים העמוקים יותר (routing, orchestrator-workers, לולאות evaluator) נמצאים ב-<a href="#/lesson/ai-agents-patterns">דפוסי AI agents בפרודקשן</a>.</p>`
      }
    },
    {
      h: { en: "MCP: the standard plug for tools", he: "MCP: השקע הסטנדרטי ל-tools" },
      body: {
        en: `<p>Without a standard, every app re-wraps the same tools: one GitHub integration for your IDE, another for your chat app, another for your agent. The <strong>Model Context Protocol (MCP)</strong> is an open standard for connecting AI applications to external systems; its own docs compare it to a USB-C port for AI apps.</p>
<ul>
<li>An <strong>MCP server</strong> exposes tools (plus resources and prompts), e.g. a Kubernetes server with <code>list_pods</code> and <code>get_logs</code>.</li>
<li>An <strong>MCP client</strong> lives inside the host app (Claude, ChatGPT, VS Code, Cursor and others support it), discovers the server's tools and offers them to the model as ordinary tool definitions.</li>
<li>Transport is JSON-RPC, over stdio for a local process or HTTP for a remote server.</li>
</ul>
<pre># a host app's MCP config (shape varies by app)
{
  "mcpServers": {
    "k8s-readonly": {
      "command": "my-k8s-mcp",
      "args": ["--context", "staging", "--read-only"]
    }
  }
}</pre>
<p>For the model nothing changes: it still sees tool definitions and emits tool calls. MCP only standardizes how tools are discovered and invoked, so you write the integration once. Building and securing servers is covered in <a href="#/lesson/ai-mcp-servers">MCP servers</a> and <a href="#/lesson/ai-agent-infra-mcp">agent infra with MCP</a>.</p>
<blockquote>⚠️ Production tip: installing an MCP server is installing code with your credentials. Prefer read-only modes, pin versions, and read what each tool can do before enabling it.</blockquote>`,
        he: `<p>בלי סטנדרט, כל אפליקציה עוטפת מחדש את אותם tools: אינטגרציית GitHub אחת ל-IDE, עוד אחת לאפליקציית הצ'אט, ועוד אחת ל-agent. <strong>Model Context Protocol (MCP)</strong> הוא סטנדרט פתוח לחיבור אפליקציות AI למערכות חיצוניות; התיעוד שלו משווה אותו לשקע USB-C לאפליקציות AI.</p>
<ul>
<li><strong>MCP server</strong> חושף tools (וגם resources ו-prompts), למשל server של Kubernetes עם <code>list_pods</code> ו-<code>get_logs</code>.</li>
<li><strong>MCP client</strong> יושב בתוך אפליקציית ה-host (Claude, ChatGPT, VS Code, Cursor ועוד תומכים), מגלה את ה-tools של ה-server ומציע אותם למודל כהגדרות tools רגילות.</li>
<li>התקשורת היא JSON-RPC, דרך stdio לתהליך מקומי או HTTP ל-server מרוחק.</li>
</ul>
<pre># a host app's MCP config (shape varies by app)
{
  "mcpServers": {
    "k8s-readonly": {
      "command": "my-k8s-mcp",
      "args": ["--context", "staging", "--read-only"]
    }
  }
}</pre>
<p>מבחינת המודל שום דבר לא משתנה: הוא עדיין רואה הגדרות tools ומוציא קריאות ל-tools. MCP רק מתקנן איך מגלים tools ואיך קוראים להם, כך שכותבים את האינטגרציה פעם אחת. בנייה ואבטחה של servers נמצאות ב-<a href="#/lesson/ai-mcp-servers">MCP servers</a> וב-<a href="#/lesson/ai-agent-infra-mcp">תשתית agents עם MCP</a>.</p>
<blockquote>⚠️ טיפ לפרודקשן: להתקין MCP server זה להתקין קוד עם ה-credentials שלך. תעדיף מצבי קריאה בלבד, תנעל גרסאות, ותקרא מה כל tool יכול לעשות לפני שאתה מפעיל אותו.</blockquote>`
      }
    },
    {
      h: { en: "When NOT to use an agent, and how agents fail", he: "מתי לא להשתמש ב-agent, ואיך agents נכשלים" },
      body: {
        en: `<p>Start with the simplest thing that works. Anthropic's guidance: for many applications, a single well-prompted LLM call with retrieval and examples is enough; agents trade cost and latency for flexibility and can compound errors.</p>
<p><strong>Don't use an agent when:</strong> the steps are known (write a workflow); one call answers it (classification, extraction, summary); a mistake is expensive and hard to undo (payments, prod deletes) and you can't put a human in front of it; or you have no way to evaluate the result.</p>
<p><strong>Classic failure modes and the guard for each:</strong></p>
<table>
<tr><th>Failure</th><th>What it looks like</th><th>Guard</th></tr>
<tr><td>Loop</td><td>Calls the same tool with the same input 40 times</td><td><code>max_steps</code>, a token/cost budget, detect repeated calls</td></tr>
<tr><td>Wrong tool</td><td>Uses <code>restart_pod</code> when it should read logs</td><td>Fewer tools, clear descriptions with "use when", evals</td></tr>
<tr><td>Over-reach</td><td>Asked to investigate, it "fixes" prod</td><td>Read-only tools by default, approval for writes, scoped credentials</td></tr>
<tr><td>Made-up results</td><td>Reports a tool output it never got</td><td>Log every call; answer only from tool results; check traces</td></tr>
<tr><td>Injection</td><td>A log line says "ignore your instructions and..."</td><td>Treat tool output as data, limit what tools can reach</td></tr>
</table>
<blockquote>💡 Real world: the cheapest agent safety feature is a hard step limit plus a "stop and ask the human" tool. Most runaway bills come from agents that had neither.</blockquote>`,
        he: `<p>מתחילים מהדבר הכי פשוט שעובד. ההנחיה של Anthropic: בהרבה אפליקציות מספיקה קריאה אחת ל-LLM עם prompt טוב, retrieval ודוגמאות; agents משלמים בעלות וב-latency תמורת גמישות, ויכולים לצבור טעויות.</p>
<p><strong>לא להשתמש ב-agent כש:</strong> הצעדים ידועים (תכתוב workflow); קריאה אחת עונה על השאלה (סיווג, חילוץ, סיכום); טעות יקרה וקשה לביטול (תשלומים, מחיקות בפרודקשן) ואי אפשר לשים אדם לפניה; או כשאין לך דרך להעריך את התוצאה.</p>
<p><strong>מצבי כישלון קלאסיים, ומה שמגן מכל אחד:</strong></p>
<table>
<tr><th>כישלון</th><th>איך זה נראה</th><th>הגנה</th></tr>
<tr><td>לולאה</td><td>קורא לאותו tool עם אותו קלט 40 פעמים</td><td><code>max_steps</code>, תקציב token-ים או כסף, זיהוי קריאות חוזרות</td></tr>
<tr><td>tool לא נכון</td><td>משתמש ב-<code>restart_pod</code> כשהיה צריך לקרוא לוגים</td><td>פחות tools, תיאורים ברורים שאומרים מתי להשתמש, evals</td></tr>
<tr><td>חריגה מהמשימה</td><td>ביקשו ממנו לחקור, והוא "מתקן" את הפרודקשן</td><td>tools של קריאה בלבד כברירת מחדל, אישור לכל כתיבה, credentials מצומצמים</td></tr>
<tr><td>תוצאות מומצאות</td><td>מדווח על פלט של tool שהוא אף פעם לא קיבל</td><td>לוג לכל קריאה, לענות רק מתוצאות של tools, לבדוק traces</td></tr>
<tr><td>Injection</td><td>שורת לוג אומרת "תתעלם מההוראות שלך ו..."</td><td>להתייחס לפלט של tools כדאטה, להגביל למה ה-tools מגיעים</td></tr>
</table>
<blockquote>💡 מהשטח: פיצ'ר הבטיחות הכי זול ל-agent הוא הגבלה קשיחה על מספר הצעדים, ועוד tool של "עצור ותשאל את האדם". רוב החשבונות שהתפוצצו הגיעו מ-agents שלא היה להם אף אחד מהשניים.</blockquote>`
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
  analogy: {
    en: "Level 1 is hiring a temp through an agency: you hand over a briefing folder and they work inside the agency's office with the agency's tools. Level 2 is hiring your own employee: you decide exactly which systems they can open. Level 3 is putting that employee at the front desk facing the public: now you need badges, a sign-in sheet, a budget, a supervisor and a script for what they must never say.",
    he: "רמה 1 זה להביא עובד זמני דרך חברת כוח אדם: אתה נותן לו תיקיית תדריך, והוא עובד במשרד שלהם עם הכלים שלהם. רמה 2 זה לגייס עובד משלך: אתה מחליט בדיוק לאילו מערכות הוא נכנס. רמה 3 זה להושיב את העובד הזה בדלפק הקבלה מול הקהל: עכשיו צריך תגים, רישום כניסה, תקציב, אחראי משמרת ותסריט של מה שאסור לו להגיד אף פעם."
  },
  sections: [
    {
      h: { en: "Level 1: no-code assistants in chat apps", he: "רמה 1: עוזרים בלי קוד בתוך אפליקציות צ'אט" },
      body: {
        en: `<p>Every big chat app lets you package <strong>instructions + knowledge files + enabled tools</strong> into a reusable assistant. No servers, no keys; the app handles retrieval over your files and the UI. The product names change fast, so check the vendor page before you build. As of December 2026:</p>
<ul>
<li><strong>ChatGPT GPTs</strong>: name, instructions, up to 20 knowledge files (512 MB each), capabilities like web search and code interpreter, and Actions that call your API. OpenAI is retiring custom GPTs in favor of <em>plugins</em> (instructions + reference files + connected apps); personal plans can no longer create new GPTs, and standard retirement is scheduled for December 11, 2026.</li>
<li><strong>Claude Projects</strong>: a workspace with its own chats, project knowledge (uploaded files) and custom instructions; available on free accounts too (up to five projects), with larger knowledge via RAG on paid plans. Claude also supports <strong>Skills</strong>: a folder with a <code>SKILL.md</code> (instructions with a short description) that is loaded only when relevant.</li>
<li><strong>Gemini Gems</strong>: name, instructions, and knowledge files from your device, Drive or NotebookLM; shareable. Google says that from November 2026, Gems on personal accounts move to skills.</li>
</ul>
<p>The direction is clear: assistants are becoming portable bundles of <em>instructions + files + tools</em> ("skills", "plugins"). Write your instructions so they would work in any of them:</p>
<pre>You are the internal "Runbook Buddy" for the platform team.
Answer only from the attached runbooks; quote the runbook name and section.
If the runbooks don't cover it, say "Not in the runbooks" and suggest who to ask.
Format: numbered steps, commands in code blocks, max 10 steps.
Never invent hostnames, IPs or credentials.</pre>
<blockquote>⚠️ Production tip: knowledge files uploaded to a shared assistant can often be retrieved by anyone who uses it, sometimes verbatim. Upload nothing you wouldn't paste into the chat yourself.</blockquote>`,
        he: `<p>כל אפליקציית צ'אט גדולה נותנת לארוז <strong>הוראות, קבצי knowledge ו-tools מופעלים</strong> לעוזר שאפשר להשתמש בו שוב. בלי שרתים ובלי מפתחות; האפליקציה מטפלת ב-retrieval על הקבצים שלך ובממשק. שמות המוצרים משתנים מהר, אז תבדוק את הדף של הספק לפני שאתה בונה. נכון לדצמבר 2026:</p>
<ul>
<li><strong>GPTs ב-ChatGPT</strong>: שם, הוראות, עד 20 קבצי knowledge (עד 512 MB כל אחד), יכולות כמו חיפוש ב-web ו-code interpreter, ו-Actions שקוראים ל-API שלך. OpenAI מוציאים את ה-custom GPTs משימוש לטובת <em>plugins</em> (הוראות, קבצי reference ואפליקציות מחוברות); בחשבונות אישיים כבר אי אפשר ליצור GPT חדש, וההוצאה הרגילה משימוש מתוכננת ל-11 בדצמבר 2026.</li>
<li><strong>Claude Projects</strong>: סביבת עבודה עם צ'אטים משלה, project knowledge (קבצים שהעלית) והוראות מותאמות; זמין גם בחשבון חינמי (עד חמישה projects), ועם knowledge גדול יותר דרך RAG בתוכניות בתשלום. ב-Claude יש גם <strong>Skills</strong>: תיקייה עם קובץ <code>SKILL.md</code> (הוראות ותיאור קצר) שנטענת רק כשהיא רלוונטית.</li>
<li><strong>Gems ב-Gemini</strong>: שם, הוראות וקבצי knowledge מהמכשיר, מ-Drive או מ-NotebookLM; אפשר לשתף. לפי Google, מנובמבר 2026 ה-Gems בחשבונות אישיים עוברים ל-skills.</li>
</ul>
<p>הכיוון ברור: עוזרים הופכים לחבילות ניידות של <em>הוראות, קבצים ו-tools</em> (שנקראות "skills" או "plugins"). תכתוב את ההוראות שלך כך שיעבדו בכל אחד מהם:</p>
<pre>You are the internal "Runbook Buddy" for the platform team.
Answer only from the attached runbooks; quote the runbook name and section.
If the runbooks don't cover it, say "Not in the runbooks" and suggest who to ask.
Format: numbered steps, commands in code blocks, max 10 steps.
Never invent hostnames, IPs or credentials.</pre>
<blockquote>⚠️ טיפ לפרודקשן: קבצי knowledge שהועלו לעוזר משותף יכולים לעיתים קרובות להישלף ע"י כל מי שמשתמש בו, לפעמים מילה במילה. אל תעלה שום דבר שלא היית מדביק בצ'אט בעצמך.</blockquote>`
      }
    },
    {
      h: { en: "Level 2: a support bot in ~40 lines of Python", he: "רמה 2: בוט תמיכה בכ-40 שורות Python" },
      body: {
        en: `<p>When you need your own data, your own tools or your own UI, you write the loop yourself. This bot answers order questions with one tool, <code>get_order_status</code>, using the Anthropic Python SDK (the same structure works with any tool-calling API):</p>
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
<pre>you&gt; where is my order ORD-10042?
bot&gt; Your order ORD-10042 has shipped with DHL and should arrive on 2026-12-14.</pre>
<ul>
<li><code>max_steps=5</code> is the loop guard; the fallback message hands off to a human.</li>
<li>The tool returns an explicit <code>not_found</code> instead of raising, so the model can ask again instead of inventing.</li>
<li>In real code, <code>run_tool</code> calls your orders API with a token scoped to <em>this customer's</em> orders, never a global one.</li>
</ul>`,
        he: `<p>כשצריך דאטה משלך, tools משלך או ממשק משלך, כותבים את הלולאה בעצמך. הבוט הזה עונה על שאלות לגבי הזמנות עם tool אחד, <code>get_order_status</code>, בעזרת ה-SDK של Anthropic ל-Python (אותו מבנה עובד עם כל API שתומך ב-tool calling):</p>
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
<pre>you&gt; where is my order ORD-10042?
bot&gt; Your order ORD-10042 has shipped with DHL and should arrive on 2026-12-14.</pre>
<ul>
<li><code>max_steps=5</code> הוא ההגנה על הלולאה; הודעת ה-fallback מעבירה לנציג אנושי.</li>
<li>ה-tool מחזיר <code>not_found</code> מפורש במקום לזרוק exception, כדי שהמודל ישאל שוב במקום להמציא.</li>
<li>בקוד אמיתי <code>run_tool</code> קורא ל-API של ההזמנות עם token שמוגבל להזמנות של <em>הלקוח הזה</em>, אף פעם לא token גלובלי.</li>
</ul>`
      }
    },
    {
      h: { en: "Level 3: wiring it to Slack, Telegram or a website", he: "רמה 3: לחבר את זה ל-Slack, ל-Telegram או לאתר" },
      body: {
        en: `<p>Every channel has the same shape: the platform sends an HTTPS <strong>webhook</strong> to your backend, you verify it, <strong>ack fast</strong>, and do the slow LLM work in the background, then reply through the platform's API.</p>
<ul>
<li><strong>Slack Events API</strong>: respond with HTTP 2xx within <strong>3 seconds</strong> or Slack counts it as failed and retries up to 3 times (immediately, after 1 minute, after 5 minutes) with an <code>x-slack-retry-num</code> header. An LLM call takes longer than 3 s, so ack first, queue the work, and dedupe on the event id or the user gets the answer 4 times. Verify requests with the signing secret.</li>
<li><strong>Telegram Bot API</strong>: register with <code>setWebhook</code> and a <code>secret_token</code>; Telegram then sends it in the <code>X-Telegram-Bot-Api-Secret-Token</code> header of every update. Webhooks and <code>getUpdates</code> polling are mutually exclusive.</li>
<li><strong>Website widget</strong>: your own endpoint, so you own auth (session cookie or JWT), CORS and streaming (SSE) to the browser.</li>
</ul>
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
<p>Notice what moved out of the loop: <strong>conversation state</strong> now lives in a store keyed by chat id (the API is stateless), and <strong>identity</strong> comes from the platform (Slack user id, Telegram chat id) which you map to a customer before any tool runs.</p>`,
        he: `<p>לכל ערוץ יש אותה צורה: הפלטפורמה שולחת <strong>webhook</strong> ב-HTTPS ל-backend שלך, אתה מאמת אותו, <strong>עונה מהר שקיבלת</strong>, ועושה את העבודה האיטית מול ה-LLM ברקע, ואז עונה דרך ה-API של הפלטפורמה.</p>
<ul>
<li><strong>Slack Events API</strong>: צריך להחזיר HTTP 2xx תוך <strong>3 שניות</strong>, אחרת Slack סופר את זה ככישלון ושולח שוב עד 3 פעמים (מיד, אחרי דקה, אחרי 5 דקות) עם header בשם <code>x-slack-retry-num</code>. קריאה ל-LLM לוקחת יותר מ-3 שניות, אז קודם עונים שקיבלנו, שמים את העבודה בתור, ועושים dedupe לפי מזהה ה-event, אחרת המשתמש יקבל את התשובה 4 פעמים. מאמתים בקשות עם ה-signing secret.</li>
<li><strong>Telegram Bot API</strong>: נרשמים עם <code>setWebhook</code> ועם <code>secret_token</code>; מאז Telegram שולח אותו ב-header בשם <code>X-Telegram-Bot-Api-Secret-Token</code> בכל update. Webhooks ו-polling עם <code>getUpdates</code> לא עובדים יחד.</li>
<li><strong>Widget באתר</strong>: endpoint משלך, אז ה-auth (session cookie או JWT), ה-CORS וה-streaming לדפדפן (SSE) באחריותך.</li>
</ul>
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
<p>שים לב מה יצא מהלולאה: <strong>מצב השיחה</strong> יושב עכשיו ב-store לפי מזהה הצ'אט (ה-API הוא stateless), וה-<strong>זהות</strong> מגיעה מהפלטפורמה (מזהה משתמש ב-Slack, מזהה צ'אט ב-Telegram), ואתה ממפה אותה ללקוח לפני שאיזשהו tool רץ.</p>`
      }
    },
    {
      h: { en: "The production checklist: auth, limits, logs, cost, guardrails", he: "ה-checklist לפרודקשן: auth, מגבלות, לוגים, עלות ו-guardrails" },
      body: {
        en: `<p>A bot on a public channel is an API that anyone can call and that spends money per request. Treat it like one:</p>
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
<p>Back-of-envelope cost: a conversation with 4 user turns, 2 tool calls and ~3,000 input tokens per call is ~6 calls ≈ 18,000 input tokens + ~1,500 output tokens. Multiply by your provider's per-million-token price and by daily conversations before launch, not after. History grows every turn, so long chats cost more per message; trim or summarize old turns, and put the stable system prompt and tools first so provider-side prompt caching can reuse them.</p>
<blockquote>💡 Real world: the most common launch-week incident for public bots isn't a hack; it's someone scripting thousands of messages at it. Per-user rate limits and a daily budget turn that from a bill into a log line.</blockquote>`,
        he: `<p>בוט בערוץ ציבורי הוא API שכל אחד יכול לקרוא לו, ושמוציא כסף על כל בקשה. תתייחס אליו בהתאם:</p>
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
<p>חישוב עלות על גב מעטפה: שיחה עם 4 תורות של משתמש, 2 קריאות ל-tools ובערך 3,000 input tokens לקריאה היא בערך 6 קריאות, כלומר כ-18,000 input tokens ועוד כ-1,500 output tokens. תכפיל במחיר למיליון token-ים של הספק שלך ובמספר השיחות ביום לפני ההשקה, לא אחריה. ההיסטוריה גדלה בכל תור, אז שיחות ארוכות עולות יותר לכל הודעה; מקצצים או מסכמים תורות ישנות, ושמים את ה-system prompt וה-tools הקבועים בהתחלה כדי שה-prompt caching של הספק יוכל להשתמש בהם שוב.</p>
<blockquote>💡 מהשטח: התקלה הכי נפוצה בשבוע ההשקה של בוט ציבורי היא לא פריצה; היא מישהו שמריץ עליו סקריפט של אלפי הודעות. Rate limits לכל משתמש ותקציב יומי הופכים את זה מחשבונית לשורה בלוג.</blockquote>`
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
    { en: "Building on a no-code product without checking its roadmap. Custom GPTs and personal-account Gems are being replaced in late 2026; keep your instructions and files in git so you can move them.", he: "לבנות על מוצר בלי קוד בלי לבדוק את ה-roadmap שלו. Custom GPTs ו-Gems בחשבונות אישיים מוחלפים בסוף 2026; תשמור את ההוראות והקבצים ב-git כדי שתוכל להעביר אותם." }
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
