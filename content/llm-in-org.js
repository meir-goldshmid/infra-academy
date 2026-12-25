/* LLMs inside a company (tools, do you need a provider), MCP across a company, and running VictoriaMetrics. */
window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };
INFRA.visuals = INFRA.visuals || {};
(function () {
const b = (en, he) => ({ en, he });
const pre = (s) => "<pre>" + s.trim().replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;") + "</pre>";
const sec = (hEn, hHe, en, he) => ({ h: b(hEn, hHe), body: b(en, he) });
const V = (id, ...list) => { INFRA.visuals[id] = (INFRA.visuals[id] || []).concat(list); };
const G = (term, track, lesson, en, he, aliases) => INFRA.glossary.push({ term, track, lesson, def: b(en, he), ...(aliases ? { aliases } : {}) });

// ------------------------------------------------------------------ 1. LLMs inside a company
const ORG_CFG = pre(`
# litellm config.yaml: apps ask for a name, the gateway decides who answers
model_list:
  - model_name: chat-default                 # the name every internal app uses
    litellm_params:
      model: anthropic/claude-sonnet-5-6     # a provider
      api_key: os.environ/ANTHROPIC_API_KEY
  - model_name: chat-private                 # for data that must not leave
    litellm_params:
      model: hosted_vllm/company-model       # your own vLLM server
      api_base: http://vllm.ai-platform:8000/v1
general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
  database_url: os.environ/DATABASE_URL      # Postgres: keys, budgets, spend
`);
const ORG_KEY = pre(`
# One key per app, with its own models and monthly budget in dollars
curl -s http://llm-gateway:4000/key/generate \\
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" -H "Content-Type: application/json" \\
  -d '{"key_alias":"support-bot","models":["chat-default"],"max_budget":200,"budget_duration":"30d"}'
`);
const ORG_MATH = pre(`
300 employees x 20 questions a day x 22 days        = 132,000 questions a month
each one: 3,000 input tokens + 500 output tokens    = 462M tokens a month

API, at an example blended price of $4 per 1M       = about $1,850 a month
Own GPUs: 2 servers x $4 an hour x 730 hours        = about $5,840 a month, before anyone's salary
`);
INFRA.lessons.push({
  id: "ai-llm-in-the-company", track: "ai", order: 0.5, icon: "🏢", level: 2, minutes: 15,
  title: b("LLMs Inside a Company: Which Tools Exist, and Do You Need a Provider?", "LLM בתוך הארגון: אילו כלים יש, והאם צריך ספק?"),
  tldr: b("You need a model and something that runs it. You don't have to have OpenAI or any other AI provider: you can call a provider's API, get the same kind of model through your cloud, or run an open-weights model on your own GPUs. Most companies start with an API, put a gateway in front of it, and run their own model only for data that can't leave or for very steady, high volume.",
          "צריך מודל, ומשהו שמריץ אותו. לא חייבים את OpenAI או ספק AI אחר: אפשר לקרוא ל-API של ספק, לקבל מודל דרך הענן שלך, או להריץ מודל open-weights על GPUs משלך. רוב הארגונים מתחילים עם API, שמים לפניו gateway, ומריצים מודל משלהם רק לנתונים שאסור שייצאו או לנפח גבוה וקבוע."),
  intro: b(`<p>The CTO stops you in the corridor: "Everyone is talking about LLMs. Do we need a contract with OpenAI, or can we run one ourselves?" Meanwhile three teams have already asked for an API key, and somebody in HR pastes documents into a personal chat account.</p>
<p>We'll sort out the options, map the tools, and do the cost calculation with real arithmetic. By the end you'll be able to answer the CTO, choose a first project, and say how you'll know that it works.</p>`,
    `<p>ה-CTO עוצר אותך במסדרון: "כולם מדברים על LLM. צריך חוזה עם OpenAI, או שאפשר להריץ אחד לבד?". בינתיים שלושה צוותים כבר ביקשו API key, ומישהו ב-HR מדביק מסמכים בחשבון צ'אט פרטי.</p>
<p>נעשה סדר באפשרויות, נמפה את הכלים, ונחשב עלות עם מספרים. בסוף תוכל לענות ל-CTO, לבחור פרויקט ראשון, ולהגיד איך יודעים שהוא עובד.</p>`),
  analogy: b("Feeding an office. You can order from a restaurant (provider API), use the caterer your building already has a contract with (your cloud), or build a kitchen and hire a cook (self-hosting). All three put lunch on the table. The kitchen gives you full control over the ingredients, and you pay the cook on days when nobody is hungry. Whatever you pick, one person at reception handles the orders and the budget: that's the gateway.",
             "להאכיל משרד. אפשר להזמין ממסעדה (API של ספק), להשתמש בקייטרינג שלבניין כבר יש איתו חוזה (הענן שלך), או לבנות מטבח ולהעסיק טבח (self-hosting). בכל המקרים יש ארוחת צהריים. המטבח נותן שליטה מלאה במרכיבים, ועל הטבח משלמים גם בימים שאף אחד לא רעב. ובכל בחירה, אדם אחד בקבלה מטפל בהזמנות ובתקציב: זה ה-gateway."),
  sections: [
    sec("Do you need an AI provider?", "האם צריך ספק AI?",
      `<p>No. An LLM is a big file of weights plus a program that runs it, so the real question is who runs that program. There are three answers. Compare what you pay for, and what wakes you up:</p>
<table><tr><th></th><th>Provider API</th><th>Through your cloud</th><th>Self-hosted</th></tr><tr><td>Examples</td><td>OpenAI, Anthropic, Google, Mistral</td><td>Amazon Bedrock, Microsoft Foundry, Google Cloud</td><td>vLLM or SGLang with an open-weights model</td></tr><tr><td>Time to first answer</td><td>Minutes</td><td>Hours to days: access, IAM, quota</td><td>Weeks, for something other people can rely on</td></tr><tr><td>You pay for</td><td>Tokens</td><td>Tokens, on the cloud bill</td><td>GPU hours, used or not, and the people</td></tr><tr><td>Strongest models</td><td>Yes</td><td>Usually, check the region</td><td>Open-weights only: good, and often a step behind</td></tr><tr><td>Where the data goes</td><td>To the provider, under your contract</td><td>To the cloud service. Check who processes it</td><td>Stays with you</td></tr><tr><td>You get paged for</td><td>Rate limits, provider outages</td><td>Quotas, region capacity</td><td>Everything: GPUs, drivers, queues, upgrades</td></tr></table>
<p>Moving to the right gives you more control and more work. If somebody built an internal tool "without a provider", there's still a model somewhere. Ask which one, where it runs, and who owns it at 3 AM.</p>
<blockquote>⚠️ Production tip: a personal chat account isn't a company contract. Consumer plans can have different retention and training rules from the business terms. Read the terms for the exact product and plan you buy.</blockquote>
<p>The model is only one piece, though. What else do people mean when they say "an LLM tool"?</p>`,
      `<p>לא חייבים. LLM הוא קובץ גדול של משקלים ותוכנה שמריצה אותו, ולכן השאלה האמיתית היא מי מריץ את התוכנה. יש שלוש תשובות. השווה על מה משלמים, ועל מה מתעוררים בלילה:</p>
<table><tr><th></th><th>API של ספק</th><th>דרך הענן שלך</th><th>Self-hosted</th></tr><tr><td>דוגמאות</td><td>OpenAI, Anthropic, Google, Mistral</td><td>Amazon Bedrock, Microsoft Foundry, Google Cloud</td><td>vLLM או SGLang עם מודל open-weights</td></tr><tr><td>זמן עד תשובה ראשונה</td><td>דקות</td><td>שעות עד ימים: גישה, IAM, quota</td><td>שבועות, בשביל משהו שאחרים יכולים לסמוך עליו</td></tr><tr><td>על מה משלמים</td><td>על tokens</td><td>על tokens, בחשבון הענן</td><td>על שעות GPU, בשימוש או לא, ועל האנשים</td></tr><tr><td>המודלים החזקים ביותר</td><td>כן</td><td>בדרך כלל, בדוק את ה-region</td><td>רק open-weights: טובים, ולעתים קרובות צעד מאחור</td></tr><tr><td>לאן הנתונים הולכים</td><td>לספק, לפי החוזה שלך</td><td>לשירות הענן. בדוק מי מעבד אותם</td><td>נשארים אצלך</td></tr><tr><td>על מה יעירו אותך</td><td>rate limits, תקלות אצל הספק</td><td>quotas, קיבולת ב-region</td><td>על הכול: GPUs, drivers, תורים, שדרוגים</td></tr></table>
<p>ככל שמתקדמים בטבלה לכיוון self-hosted יש יותר שליטה ויותר עבודה. אם מישהו בנה כלי פנימי "בלי ספק", עדיין יש מודל איפשהו. שאל איזה מודל, איפה הוא רץ, ומי אחראי עליו ב-3 בלילה.</p>
<blockquote>⚠️ טיפ לייצור: חשבון צ'אט פרטי הוא לא חוזה של הארגון. בתוכניות לצרכנים יכולים להיות כללי שמירה ואימון שונים מאלה של התנאים העסקיים. קרא את התנאים של המוצר והתוכנית המדויקים שאתה קונה.</blockquote>
<p>אבל המודל הוא רק חלק אחד. למה עוד אנשים מתכוונים כשהם אומרים "כלי LLM"?</p>`),
    sec("The tool map, layer by layer", "מפת הכלים, שכבה אחרי שכבה",
      `<p>"Which LLM tool should we use?" is really six questions, one for each layer. The examples are from late 2026. Names change fast, the layers don't.</p>
<table><tr><th>#</th><th>Layer</th><th>What it does</th><th>Examples</th></tr><tr><td>1</td><td>Ready-made assistants</td><td>Chat for every employee, with SSO and admin controls</td><td>ChatGPT, Claude, Gemini, Microsoft 365 Copilot (business plans)</td></tr><tr><td>2</td><td>Coding tools</td><td>Write, review and run code</td><td>GitHub Copilot, Cursor, Claude Code, Codex</td></tr><tr><td>3</td><td>Your own chat page</td><td>A chat UI in front of any model you choose</td><td>Open WebUI, LibreChat</td></tr><tr><td>4</td><td>App building</td><td>Workflows, agents, search in your documents</td><td>LangGraph, LlamaIndex, Vercel AI SDK; n8n or Dify for low-code; pgvector, Qdrant or OpenSearch for search</td></tr><tr><td>5</td><td>Gateway</td><td>Keys, budgets, routing, logs, one address</td><td>LiteLLM, Envoy AI Gateway, Kong, Cloudflare AI Gateway</td></tr><tr><td>6</td><td>Model serving</td><td>Runs open-weights models</td><td>vLLM, SGLang; Ollama for a laptop or a small team</td></tr><tr><td></td><td>Beside them all</td><td>Connect tools; test and trace answers</td><td><a href="#/lesson/ai-mcp-across-the-org">MCP</a>; Langfuse, promptfoo, OpenTelemetry</td></tr></table>
<p>Layers 1 and 2 are bought. Layers 3 to 6 are what a platform team runs. Many companies need only 1, 2 and 5 in the first year, so nobody has to build the whole map.</p>
<blockquote>⚠️ Read the licence and the price list before a rollout. "Open source" tools often keep company features in a paid edition. LiteLLM lists SSO and audit logs under Enterprise, and Open WebUI lets you use it free at any size but not remove its branding above 50 users in 30 days without permission.</blockquote>
<p>Which layers you need depends on what people will do with them.</p>`,
      `<p>"באיזה כלי LLM להשתמש?" זו בעצם שש שאלות, אחת לכל שכבה. הדוגמאות נכונות לסוף 2026. השמות משתנים מהר, השכבות לא.</p>
<table><tr><th>#</th><th>שכבה</th><th>מה היא עושה</th><th>דוגמאות</th></tr><tr><td>1</td><td>עוזרים מוכנים</td><td>צ'אט לכל עובד, עם SSO ושליטה של admin</td><td>ChatGPT, Claude, Gemini, Microsoft 365 Copilot (תוכניות עסקיות)</td></tr><tr><td>2</td><td>כלי קוד</td><td>כותבים, בודקים ומריצים קוד</td><td>GitHub Copilot, Cursor, Claude Code, Codex</td></tr><tr><td>3</td><td>דף צ'אט משלך</td><td>ממשק צ'אט לפני כל מודל שתבחר</td><td>Open WebUI, LibreChat</td></tr><tr><td>4</td><td>בניית אפליקציות</td><td>תהליכים, סוכנים, חיפוש במסמכים שלך</td><td>LangGraph, LlamaIndex, Vercel AI SDK; בשביל low-code יש n8n או Dify; לחיפוש יש pgvector, Qdrant או OpenSearch</td></tr><tr><td>5</td><td>Gateway</td><td>מפתחות, תקציבים, ניתוב, לוגים, כתובת אחת</td><td><bdi dir="ltr">LiteLLM, Envoy AI Gateway, Kong, Cloudflare AI Gateway</bdi></td></tr><tr><td>6</td><td>הרצת מודלים</td><td>מריצה מודלים של open-weights</td><td>vLLM, SGLang; ו-Ollama ללפטופ או לצוות קטן</td></tr><tr><td></td><td>לצד כולן</td><td>חיבור כלים; בדיקה ומעקב אחרי תשובות</td><td><a href="#/lesson/ai-mcp-across-the-org">MCP</a>; Langfuse, promptfoo, OpenTelemetry</td></tr></table>
<p>את שכבות 1 ו-2 קונים. את שכבות 3 עד 6 מריץ צוות platform. הרבה ארגונים צריכים בשנה הראשונה רק את שכבות 1 ו-2, ואת ה-gateway, כך שאף אחד לא חייב לבנות את כל המפה.</p>
<blockquote>⚠️ קרא את הרישיון ואת המחירון לפני שמשיקים לכולם. כלים של "קוד פתוח" שומרים לעתים קרובות את היכולות הארגוניות לגרסה בתשלום. אצל LiteLLM היכולות SSO ו-audit logs מופיעות תחת Enterprise, ואת Open WebUI מותר להריץ בחינם בכל גודל, אבל מעל 50 משתמשים ב-30 יום אסור להסיר את המיתוג שלו בלי אישור.</blockquote>
<p>אילו שכבות צריך תלוי במה שאנשים יעשו איתן.</p>`),
    sec("What companies really use it for", "למה ארגונים באמת משתמשים בזה",
      `<p>These are the common uses, from the easiest to the riskiest. The last column can save you a bad first year:</p>
<table><tr><th>Use</th><th>What it needs</th><th>Good first project?</th></tr><tr><td>Writing, summaries, translation</td><td>Layer 1 only</td><td>Yes. Buy it</td></tr><tr><td>Code, tests, reviews</td><td>Layer 2, and rules for repos and secrets</td><td>Yes</td></tr><tr><td>"Ask our docs"</td><td>Search (RAG) that respects each user's permissions</td><td>Yes, with one clean document source</td></tr><tr><td>Support: sort tickets, draft replies</td><td>API, an eval set, a human who sends</td><td>Yes. Easy to measure</td></tr><tr><td>On-call helper</td><td>Read-only tools for logs and metrics</td><td>Yes, read-only</td></tr><tr><td>Agents that change things</td><td>Identity, approvals, audit, undo</td><td>No. Second year</td></tr></table>
<p>Here is how it looks in one company of 300 people. Everyone gets a bought assistant, and developers get a coding tool. The platform team runs one gateway. The support team's bot asks it for <code>chat-default</code>, which goes to a provider. The HR document search asks for <code>chat-private</code>, which goes to a model on two company GPU servers, because those files mustn't leave. In the gateway's configuration, look for these two names:</p>
${ORG_CFG}
<p>The apps know only the name on the left side. Both use the same API shape, and the gateway decides who answers. It also gives each app its own key, with a budget:</p>
${ORG_KEY}
<p>Now the support bot can spend at most $200 in 30 days, and you can cancel its key without touching anyone else. The details are in <a href="#/lesson/ai-gateway-design">Designing an AI Gateway</a>, and the policy side in <a href="#/lesson/aisec-governance">AI Governance</a>. This company runs a model of its own for HR. Would it save money to run everything there?</p>`,
      `<p>אלה השימושים הנפוצים, מהקל ביותר ועד המסוכן ביותר. העמודה האחרונה יכולה לחסוך לך שנה ראשונה גרועה:</p>
<table><tr><th>שימוש</th><th>מה צריך</th><th>פרויקט ראשון טוב?</th></tr><tr><td>כתיבה, סיכומים, תרגום</td><td>רק שכבה 1</td><td>כן. תקנה</td></tr><tr><td>קוד, בדיקות, reviews</td><td>שכבה 2, וכללים ל-repos ולסודות</td><td>כן</td></tr><tr><td>"שאל את המסמכים שלנו"</td><td>חיפוש (RAG) שמכבד את ההרשאות של כל משתמש</td><td>כן, עם מקור מסמכים אחד ונקי</td></tr><tr><td>תמיכה: מיון פניות, טיוטות תשובה</td><td>API, סט של evals, ואדם ששולח</td><td>כן. קל למדוד</td></tr><tr><td>עוזר ל-on-call</td><td>כלי קריאה בלבד ללוגים ולמטריקות</td><td>כן, לקריאה בלבד</td></tr><tr><td>סוכנים שמשנים דברים</td><td>זהות, אישורים, audit, ודרך לבטל</td><td>לא. בשנה השנייה</td></tr></table>
<p>ככה זה נראה בארגון אחד של 300 איש. כולם מקבלים עוזר קנוי, והמפתחים מקבלים כלי קוד. צוות ה-platform מריץ gateway אחד. ה-bot של התמיכה מבקש ממנו <code>chat-default</code>, והבקשה הולכת לספק. החיפוש במסמכי HR מבקש <code>chat-private</code>, והבקשה הולכת למודל על שני שרתי GPU של הארגון, כי אסור שהקבצים האלה ייצאו. חפש את שני השמות בהגדרות של ה-gateway:</p>
${ORG_CFG}
<p>האפליקציות מכירות רק את השם. שתיהן משתמשות באותו מבנה API, וה-gateway מחליט מי עונה. הוא גם נותן לכל אפליקציה מפתח משלה, עם תקציב:</p>
${ORG_KEY}
<p>עכשיו ה-bot של התמיכה יכול להוציא לכל היותר $200 ב-30 יום, ואפשר לבטל את המפתח שלו בלי לגעת באף אחד אחר. הפרטים נמצאים בשיעור <a href="#/lesson/ai-gateway-design">תכנון AI Gateway</a>, וצד המדיניות בשיעור <a href="#/lesson/aisec-governance">AI Governance</a>. הארגון הזה מריץ מודל משלו בשביל HR. האם יחסוך כסף להריץ שם הכול?</p>`),
    sec("Is your own model cheaper?", "האם מודל משלך זול יותר?",
      `<p>Usually not at first. An API bill follows usage, and a GPU bill follows the clock. Here is the same company with both options:</p>
${ORG_MATH}
<p>The prices are examples, so put in your own. Four things move the answer:</p>
<ul><li><strong>Utilisation.</strong> Office hours are about a quarter of the week. A GPU that's idle at night costs the same.</li><li><strong>Two servers, not one.</strong> With one, every upgrade is an outage.</li><li><strong>People.</strong> Drivers, upgrades, capacity and evals take a real part of somebody's job.</li><li><strong>Quality.</strong> If the cheaper model fails more often, count the cost per <em>solved</em> task. See <a href="#/lesson/ai-choosing-a-model">Choosing a Model</a>.</li></ul>
<p>There are good reasons to self-host anyway: data that legally can't leave, a network without internet, constant high volume with a small model, or a fine-tuned model. "We don't want to depend on a vendor" isn't one of them. It's better solved by a gateway and an eval set, which let you switch in a day.</p>
<p>So the costs are clear. What do you get for them?</p>`,
      `<p>בהתחלה בדרך כלל לא. חשבון ה-API הולך אחרי השימוש, וחשבון ה-GPU הולך אחרי השעון. הנה אותו ארגון עם שתי האפשרויות:</p>
${ORG_MATH}
<p>המחירים הם דוגמה, אז הצב את שלך. ארבעה דברים משנים את התשובה:</p>
<ul><li><strong>ניצולת.</strong> שעות העבודה הן בערך רבע מהשבוע. GPU שלא עושה כלום בלילה עולה אותו דבר.</li><li><strong>שני שרתים, לא אחד.</strong> עם אחד, כל שדרוג הוא השבתה.</li><li><strong>אנשים.</strong> drivers, שדרוגים, קיבולת ו-evals תופסים חלק אמיתי מהמשרה של מישהו.</li><li><strong>איכות.</strong> אם המודל הזול נכשל יותר, ספור עלות לכל משימה <em>שנפתרה</em>. ראה <a href="#/lesson/ai-choosing-a-model">איך בוחרים מודל</a>.</li></ul>
<p>ובכל זאת יש סיבות טובות ל-self-hosting: נתונים שלפי החוק אסור שייצאו, רשת בלי אינטרנט, נפח גבוה וקבוע עם מודל קטן, או מודל שעבר fine-tuning. "אנחנו לא רוצים להיות תלויים בספק" היא לא אחת מהן. את זה עדיף לפתור עם gateway וסט של evals, שמאפשרים להחליף ספק ביום אחד.</p>
<p>העלות ברורה. מה מקבלים תמורתה?</p>`),
    sec("How do you know it's working?", "איך יודעים שזה עובד?",
      `<p>Pick the success metrics before the rollout. "Number of prompts" is activity, not value. Each question here needs its own number:</p>
<table><tr><th>Question</th><th>Measure</th></tr><tr><td>Do people use it?</td><td>Weekly active users out of those who have access, and how many are still there after 8 weeks</td></tr><tr><td>Does it help?</td><td>The metric of the process itself: time to resolve a ticket, time from PR to merge. Compare with a baseline from before</td></tr><tr><td>Is it good?</td><td>Pass rate on a fixed eval set, and how often a human rewrites the draft</td></tr><tr><td>Does it hurt?</td><td>Reopened tickets, reverted changes, data incidents</td></tr><tr><td>What does it cost?</td><td>Dollars per solved task and per team, from the gateway</td></tr><tr><td>Is it healthy?</td><td>Error rate, p95 time to first token, 429 responses</td></tr></table>
<p>The last two rows are ordinary infrastructure metrics. vLLM has a Prometheus <code>/metrics</code> endpoint, and gateways can export spend and latency, so they go to the same place as your other metrics, for example <a href="#/lesson/obs-victoriametrics-run">VictoriaMetrics</a>.</p>
<blockquote>💡 Real world: the fastest way to learn is one team, one process, one number, for six weeks. If the number doesn't move, you've paid for six weeks and not for a three-year contract.</blockquote>
<p>So this is the answer for the CTO: no, we don't have to have a provider, but starting with an API behind a gateway is faster and usually cheaper, and we'll host a model only for data that can't leave. HR gets an approved tool this month. When people ask the assistant to read your own systems, continue to <a href="#/lesson/ai-mcp-across-the-org">MCP Across a Company</a>.</p>`,
      `<p>בחר את מדדי ההצלחה לפני שמשיקים. "כמות prompts" היא פעילות, לא ערך. לכל שאלה כאן צריך מספר משלה:</p>
<table><tr><th>השאלה</th><th>מה מודדים</th></tr><tr><td>משתמשים בזה?</td><td>משתמשים פעילים בשבוע מתוך מי שיש לו גישה, וכמה נשארו אחרי 8 שבועות</td></tr><tr><td>זה עוזר?</td><td>המדד של התהליך עצמו: זמן לסגירת פנייה, זמן מ-PR ל-merge. משווים למצב שלפני</td></tr><tr><td>זה טוב?</td><td>אחוז הצלחה על סט evals קבוע, וכמה פעמים אדם כותב את הטיוטה מחדש</td></tr><tr><td>זה מזיק?</td><td>פניות שנפתחו שוב, שינויים שבוטלו, תקלות מידע</td></tr><tr><td>כמה זה עולה?</td><td>דולרים לכל משימה שנפתרה ולכל צוות, מתוך ה-gateway</td></tr><tr><td>זה בריא?</td><td>אחוז שגיאות, זמן p95 עד ה-token הראשון, תשובות 429</td></tr></table>
<p>שתי השורות האחרונות הן מטריקות תשתית רגילות. ל-vLLM יש endpoint של Prometheus בכתובת <code>/metrics</code>, ו-gateways יודעים לייצא עלות ו-latency, כך שהם הולכים לאותו מקום כמו שאר המטריקות שלך, למשל <a href="#/lesson/obs-victoriametrics-run">VictoriaMetrics</a>.</p>
<blockquote>💡 מהשטח: הדרך המהירה ללמוד היא צוות אחד, תהליך אחד ומספר אחד, במשך שישה שבועות. אם המספר לא זז, שילמת על שישה שבועות ולא על חוזה לשלוש שנים.</blockquote>
<p>אז זו התשובה ל-CTO: לא, לא חייבים ספק, אבל להתחיל עם API מאחורי gateway זה מהיר יותר ובדרך כלל זול יותר, ומודל משלנו נארח רק לנתונים שאסור שייצאו. ב-HR מקבלים כלי מאושר כבר החודש. כשאנשים יבקשו מהעוזר לקרוא מהמערכות של הארגון, המשך אל <a href="#/lesson/ai-mcp-across-the-org">MCP בכל הארגון</a>.</p>`)
  ],
  handsOn: [
    { cmd: "ollama run llama3.2 \"Explain DNS in one sentence\"", what: b("A model on your laptop, with no provider and no key. Downloads about 2 GB the first time.", "מודל על הלפטופ שלך, בלי ספק ובלי מפתח. בפעם הראשונה מוריד בערך 2 GB.") },
    { cmd: "curl -s http://localhost:11434/v1/models", what: b("Ollama also speaks the OpenAI API format, so most tools can point at it.", "Ollama מדבר גם בפורמט ה-API של OpenAI, אז רוב הכלים יכולים לפנות אליו.") },
    { cmd: "litellm --config config.yaml --port 4000", what: b("Start a gateway with the config from this lesson.", "מפעיל gateway עם ה-config מהשיעור.") },
    { cmd: "curl -s http://localhost:8000/metrics | grep -E 'num_requests_waiting|time_to_first_token'", what: b("On a vLLM server: is there a queue, and how long until the first token?", "על שרת vLLM: האם יש תור, וכמה זמן עד ה-token הראשון?") }
  ],
  mnemonic: b("Buy the chat, own the gateway, and host a model only when you can say why.", "את הצ'אט קונים, את ה-gateway מחזיקים, ומודל מארחים רק כשיודעים להסביר למה."),
  pitfalls: [
    b("<strong>Buying GPUs first.</strong> You pay for capacity before you know the use. Start with an API and measure the tokens.", "<strong>לקנות GPUs קודם.</strong> משלמים על קיבולת לפני שיודעים מה השימוש. התחל עם API ומדוד tokens."),
    b("<strong>One shared API key for the whole company.</strong> You can't tell who spent the money, and you can't revoke it without breaking everyone. One key per app.", "<strong>API key אחד לכל הארגון.</strong> אי אפשר לדעת מי הוציא את הכסף, ואי אפשר לבטל אותו בלי לשבור את כולם. מפתח לכל אפליקציה."),
    b("<strong>Blocking everything.</strong> People move to personal accounts, and you lose sight of it. Offer an approved tool on the same day as the ban.", "<strong>לחסום הכול.</strong> אנשים עוברים לחשבונות פרטיים, ואתה מפסיק לראות. הצע כלי מאושר באותו יום שבו חוסמים."),
    b("<strong>Thinking self-hosted means safe.</strong> Prompt injection, missing permissions in search and leaky logs work just as well on your own GPUs.", "<strong>לחשוב ש-self-hosted זה בטוח.</strong> prompt injection, הרשאות חסרות בחיפוש ולוגים דולפים עובדים באותה מידה על ה-GPUs שלך.")
  ],
  interview: [
    { q: b("The CTO asks: do we need OpenAI, or can we run it ourselves?", "ה-CTO שואל: צריך את OpenAI, או שאפשר להריץ לבד?"), a: b("Both are possible, so I'd ask three things: which data goes in, how many tokens a month, and how good the answers must be. Without a hard data restriction I'd start with an API, direct or through our cloud, behind a gateway, and build an eval set from real tasks. Then I'd run the same set on an open-weights model. If it passes, and volume is high and steady or the data can't leave, self-hosting makes sense for that use. The gateway makes it a routing change and not a rewrite.", "שניהם אפשריים, אז הייתי שואל שלושה דברים: אילו נתונים נכנסים, כמה tokens בחודש, וכמה טובות התשובות צריכות להיות. בלי מגבלה קשיחה על הנתונים הייתי מתחיל עם API, ישיר או דרך הענן שלנו, מאחורי gateway, ובונה סט evals ממשימות אמיתיות. אחר כך הייתי מריץ את אותו סט על מודל open-weights. אם הוא עובר, והנפח גבוה וקבוע או שאסור לנתונים לצאת, self-hosting מתאים לשימוש הזה. בזכות ה-gateway זה שינוי ניתוב ולא כתיבה מחדש.") },
    { q: b("Ten teams already call LLMs with their own keys. What do you do first?", "עשרה צוותים כבר קוראים ל-LLM עם מפתחות משלהם. מה עושים קודם?"), a: b("Make it visible without stopping them. I'd put up a gateway with the same API shape, give each app a key with a budget, and ask them to change the base URL and the key. That gives cost, errors and models per team in a few weeks. Then I'd rotate the old keys and block direct access to the providers at egress. Only after that come caching, fallbacks and guardrails.", "עושים את זה גלוי בלי לעצור אותם. הייתי מקים gateway עם אותו מבנה API, נותן לכל אפליקציה מפתח עם תקציב, ומבקש להחליף את ה-base URL ואת המפתח. תוך כמה שבועות רואים עלות, שגיאות ומודלים לכל צוות. אחר כך הייתי מחליף את המפתחות הישנים וחוסם ב-egress גישה ישירה לספקים. רק אחרי זה מגיעים caching, fallbacks ו-guardrails.") }
  ],
  quiz: [
    { q: b("A company has no contract with any AI provider. Can it have an internal LLM assistant?", "לארגון אין חוזה עם אף ספק AI. יכול להיות לו עוזר LLM פנימי?"), options: [b("No, every LLM needs a provider's API", "לא, כל LLM צריך API של ספק"), b("Only if it trains a model from scratch", "רק אם הוא מאמן מודל מאפס"), b("Yes, by running an open-weights model itself", "כן, אם הוא מריץ בעצמו מודל open-weights"), b("Only with MCP", "רק עם MCP")], answer: 2, explain: b("Open-weights models are already trained. You need hardware and a serving engine such as vLLM.", "מודלים של open-weights כבר מאומנים. צריך חומרה ומנוע הרצה כמו vLLM.") },
    { q: b("What is the main thing that makes self-hosting expensive for an office tool?", "מה העיקר שמייקר self-hosting של כלי משרדי?"), options: [b("GPUs cost money around the clock, and the office uses them part of the week", "GPUs עולים כסף מסביב לשעון, והמשרד משתמש בהם חלק מהשבוע"), b("Open-weights models charge per token", "מודלים של open-weights גובים לפי token"), b("The OpenAI API format needs a licence", "פורמט ה-API של OpenAI דורש רישיון"), b("vLLM supports one user at a time", "vLLM תומך במשתמש אחד בכל פעם")], answer: 0, explain: b("Fixed cost with low utilisation. Steady, high volume turns the calculation around.", "עלות קבועה עם ניצולת נמוכה. נפח גבוה וקבוע הופך את החישוב.") },
    { q: b("Which number best shows that a support assistant is worth it?", "איזה מספר מראה הכי טוב שעוזר לתמיכה שווה את הכסף?"), options: [b("Prompts per day", "prompts ביום"), b("Tokens per user", "tokens למשתמש"), b("Number of people with access", "מספר האנשים עם גישה"), b("Time to resolve a ticket against the baseline, with reopened tickets next to it", "זמן לסגירת פנייה מול המצב הקודם, ולידו פניות שנפתחו שוב")], answer: 3, explain: b("It measures the process, and the second number catches fast but wrong answers.", "זה מודד את התהליך, והמספר השני תופס תשובות מהירות ושגויות.") }
  ],
  related: ["ai-mcp-across-the-org", "ai-gateway-design", "aisec-governance", "agents-open-weights-local", "ai-choosing-a-model", "ai-process-rollout"]
});
V("ai-llm-in-the-company", {
  kind: "scene", h: 330, after: 1,
  t: b("One gateway, three places a model can run", "gateway אחד, ושלושה מקומות שבהם מודל יכול לרוץ"),
  boxes: [[500, 10, 210, 205, b("Outside the company", "מחוץ לארגון")], [500, 230, 210, 90, b("Your GPUs", "ה-GPUs שלך")]],
  nodes: {
    s: [90, 80, "Support bot", "chat-default", { w: 140 }], h: [90, 250, "HR search", "chat-private", { w: 140 }],
    g: [320, 250, "AI gateway", b("keys, budgets", "מפתחות, תקציבים"), { w: 150 }],
    p: [605, 70, "Provider API", "-", { w: 150 }], c: [605, 160, "Cloud service", "-", { w: 150 }], v: [605, 282, "vLLM", "-", { w: 150 }]
  },
  links: [["s", "g"], ["h", "g"], ["g", "p"], ["g", "c"], ["g", "v"]],
  steps: [
    { go: "s>g", say: b("The support bot asks for a model by an internal name. It has its own key, and doesn't know who will answer.", "ה-bot של התמיכה מבקש מודל לפי שם פנימי. יש לו מפתח משלו, והוא לא יודע מי יענה."), pkt: "model: chat-default" },
    { go: "g>p", say: b("The gateway checks the key and the budget, and sends it to the provider. Only the gateway holds the provider's key.", "ה-gateway בודק את המפתח ואת התקציב, ושולח לספק. רק ה-gateway מחזיק את המפתח של הספק."), set: { p: b("answers", "עונה") } },
    { go: "h>g>v", say: b("The HR search asks for the private name. The text goes to your own server and never leaves.", "החיפוש של HR מבקש את השם הפרטי. הטקסט הולך לשרת שלך ולא יוצא החוצה."), pkt: "model: chat-private", set: { v: b("answers", "עונה") } },
    { go: "g>p", drop: true, dead: ["p"], say: b("The provider has an outage.", "אצל הספק יש תקלה."), pkt: "503 Service Unavailable", set: { p: b("down", "למטה") } },
    { go: "g>c", dead: ["p"], say: b("The gateway sends the next request to a model in your cloud. The bot's code didn't change.", "ה-gateway שולח את הבקשה הבאה למודל בענן שלך. הקוד של ה-bot לא השתנה."), set: { c: b("answers", "עונה") } }
  ]
}, {
  kind: "line", after: 4,
  t: b("API or your own GPUs: monthly cost", "API או GPUs משלך: עלות חודשית"),
  intro: b("Move the prices to yours. The crossing point is where self-hosting starts to pay.", "הזז את המחירים לשלך. בנקודת החיתוך self-hosting מתחיל להשתלם."),
  params: [
    { id: "a", label: b("API price per 1M tokens, blended ($)", "מחיר API למיליון tokens, ממוצע ($)"), min: 0.5, max: 10, step: 0.5, val: 4 },
    { id: "g", label: b("One GPU server, per hour ($)", "שרת GPU אחד, לשעה ($)"), min: 1, max: 30, step: 1, val: 4 },
    { id: "n", label: b("GPU servers", "שרתי GPU"), min: 1, max: 8, step: 1, val: 2 }
  ],
  x: { label: b("Tokens a month (millions)", "Tokens בחודש (מיליונים)"), min: 0, max: 5000, ticks: [0, 1000, 2000, 3000, 4000, 5000] },
  y: { label: b("$ a month", "$ בחודש"), min: 0, max: 40000, ticks: [0, 10000, 20000, 30000, 40000] },
  series: [{ n: "API", f: (x, p) => Math.min(x * p.a, 40000) }, { n: b("Own GPUs", "GPUs משלך"), f: (x, p) => Math.min(p.n * p.g * 730, 40000) }],
  table: [500, 1500, 3000, 5000],
  note: b("API = tokens × price. GPUs = servers × hourly price × 730 hours. Salaries are not included, and the chart doesn't check that these servers can handle the volume. Values are cut at $40,000.", "API = כמות tokens כפול המחיר. GPUs = שרתים כפול מחיר לשעה כפול 730 שעות. בלי משכורות, והגרף לא בודק שהשרתים האלה עומדים בנפח. הערכים נחתכים ב-$40,000.")
});
G("Open-weights model", "ai", "ai-llm-in-the-company", "A trained model whose weights you can download and run yourself. The licence decides what you may do with it.", "מודל מאומן שאפשר להוריד את המשקלים שלו ולהריץ בעצמך. הרישיון קובע מה מותר לעשות איתו.", ["open weights"]);
G("OpenAI-compatible API", "ai", "ai-llm-in-the-company", "The request format that OpenAI made popular. vLLM, Ollama and most gateways accept it, so an app can switch models by changing the address and the model name.", "פורמט הבקשות ש-OpenAI הפכה לנפוץ. vLLM, Ollama ורוב ה-gateways מקבלים אותו, אז אפליקציה יכולה להחליף מודל על ידי שינוי הכתובת ושם המודל.");

// ------------------------------------------------------------------ 2. MCP across a company
const MCP_REQ = pre(`
POST /mcp HTTP/1.1
Host: deploys.mcp.corp.example
Authorization: Bearer <token issued for this server only>
Accept: application/json, text/event-stream
MCP-Protocol-Version: 2026-07-28
Mcp-Method: tools/call
Mcp-Name: get_deploy_status

{"jsonrpc":"2.0","id":7,"method":"tools/call","params":{
  "name":"get_deploy_status","arguments":{"service":"checkout","env":"prod"},
  "_meta":{"io.modelcontextprotocol/protocolVersion":"2026-07-28",
           "io.modelcontextprotocol/clientCapabilities":{}}}}
`);
const MCP_CAT = pre(`
# catalog/deploys.yaml: one reviewed file per server (an in-house format, not part of MCP)
name: com.example.corp/deploys
owner: team-platform            # gets paged, answers questions
url: https://deploys.mcp.corp.example/mcp
version: 1.4.2                  # pinned; an update is a new review
data: internal                  # public | internal | restricted
tools:
  get_deploy_status: { access: read }
  list_recent_deploys: { access: read }
  rollback_deploy: { access: write, approval: required }
allowed_groups: [engineering]
`);
INFRA.lessons.push({
  id: "ai-mcp-across-the-org", track: "ai", order: 6.5, icon: "🧷", level: 3, minutes: 17,
  title: b("MCP Across a Company: Catalog, Gateway, Identity and the 2026 Protocol", "MCP בכל הארגון: קטלוג, gateway, זהות והפרוטוקול של 2026"),
  tldr: b("An MCP server contains no AI. It's a small API that lets any AI app use your systems, so it needs no AI provider: the app brings the model. Across a company the hard part is control: a catalog of approved servers, one gateway for logs and rules, and access that follows the employee's own identity. Since July 2026 the protocol is stateless, so a server runs behind a plain load balancer.",
          "אין שום AI בתוך MCP server. זה API קטן שמאפשר לכל אפליקציית AI להשתמש במערכות שלך, ולכן הוא לא צריך ספק AI: האפליקציה מביאה את המודל. ברמת הארגון החלק הקשה הוא שליטה: קטלוג של servers מאושרים, gateway אחד ללוגים ולכללים, וגישה לפי הזהות של העובד עצמו. מיולי 2026 הפרוטוקול הוא stateless, כך ש-server רץ מאחורי load balancer רגיל."),
  intro: b(`<p>An on-call engineer connects an assistant to the deploy system with a small MCP server they wrote on a Friday. It's great, and within a month there are twenty such servers on people's laptops. Then security asks: "Who can restart production through the AI, and with whose permission?" Nobody knows.</p>
<p>MCP (Model Context Protocol) is a standard way to connect AI apps to your systems. Writing one server is easy. We'll deal with the part that comes after: what the 2026 version changed, how to keep a catalog, and whose permission each call uses. By the end you'll be able to answer the security team.</p>`,
    `<p>מהנדס on-call מחבר עוזר AI למערכת ה-deploy, עם MCP server קטן שכתב ביום שישי. זה מצוין, ותוך חודש יש עשרים servers כאלה על הלפטופים של אנשים. ואז צוות האבטחה שואל: "מי יכול לעשות restart לייצור דרך ה-AI, ובהרשאה של מי?". אף אחד לא יודע.</p>
<p>MCP (Model Context Protocol) הוא דרך סטנדרטית לחבר אפליקציות AI למערכות שלך. לכתוב server אחד זה קל. נטפל במה שבא אחר כך: מה השתנה בגרסה של 2026, איך מחזיקים קטלוג, ובהרשאה של מי נעשית כל קריאה. בסוף תוכל לענות לצוות האבטחה.</p>`),
  analogy: b("An office building and its contractors. MCP is the standard door: any contractor's key card fits the reader. That's convenient, and it's also why you want a reception desk. Reception keeps a list of approved contractors (catalog), writes down who went where (gateway logs), and opens only the doors that the employee who invited them may open (identity). Without reception, everyone hands out copies of the master key.",
             "בניין משרדים והקבלנים שלו. MCP הוא הדלת הסטנדרטית: הכרטיס של כל קבלן מתאים לקורא. זה נוח, וזו גם הסיבה שצריך עמדת קבלה. הקבלה מחזיקה רשימה של קבלנים מאושרים (קטלוג), רושמת מי הלך לאן (הלוגים של ה-gateway), ופותחת רק דלתות שהעובד שהזמין אותם רשאי לפתוח (זהות). בלי קבלה, כולם מחלקים עותקים של מפתח המאסטר."),
  sections: [
    sec("Where the AI is, and where it isn't", "איפה ה-AI נמצא, ואיפה לא",
      `<p>MCP has three parts, and only one of them is connected to a model:</p>
<table><tr><th>Part</th><th>What it is</th><th>Has a model?</th></tr><tr><td>Host</td><td>The AI app: a chat assistant, an IDE, your agent</td><td><strong>Yes</strong>, or it calls one</td></tr><tr><td>Client</td><td>The piece inside the host that talks to one server</td><td>No</td></tr><tr><td>Server</td><td>Your code in front of Jira, Grafana, a database</td><td>No. Plain code</td></tr></table>
<p>Let's follow one question, "did the deploy finish?", through them:</p>
<ol><li>The host asks the server which tools it has, and shows the list to the model.</li><li>The model answers "call <code>get_deploy_status</code> with these arguments". It only writes the request.</li><li>The host checks permission, and the client sends the call.</li><li>The server runs normal code, and returns text or JSON.</li><li>The host gives the result to the model, which writes the answer.</li></ol>
<p>So the same server works with a provider's model today and with your own model tomorrow. The data still matters: <strong>whatever the server returns goes into the model's context</strong>. If the host uses a provider, the provider receives it.</p>
<p>Do you need MCP at all? For one app with three functions, ordinary tool calling in the code is simpler. MCP pays off when several AI apps need the same systems: 4 apps and 6 systems are 24 integrations without it, and 10 with it. And since July 2026, running those servers is easier too.</p>`,
      `<p>ב-MCP יש שלושה חלקים, ורק אחד מהם מחובר למודל:</p>
<table><tr><th>חלק</th><th>מה זה</th><th>יש בו מודל?</th></tr><tr><td>Host</td><td>אפליקציית ה-AI: עוזר צ'אט, IDE, הסוכן שלך</td><td><strong>כן</strong>, או שהוא קורא לאחד</td></tr><tr><td>Client</td><td>החלק בתוך ה-host שמדבר עם server אחד</td><td>לא</td></tr><tr><td>Server</td><td>הקוד שלך לפני Jira, Grafana או database</td><td>לא. קוד רגיל</td></tr></table>
<p>נלווה דרכם שאלה אחת, "ה-deploy הסתיים?":</p>
<ol><li>ה-host שואל את ה-server אילו כלים יש לו, ומראה את הרשימה למודל.</li><li>המודל עונה "תקרא ל-<code>get_deploy_status</code> עם הארגומנטים האלה". הוא רק כותב את הבקשה.</li><li>ה-host בודק הרשאה, וה-client שולח את הקריאה.</li><li>ה-server מריץ קוד רגיל, ומחזיר טקסט או JSON.</li><li>ה-host נותן את התוצאה למודל, והמודל כותב את התשובה.</li></ol>
<p>לכן אותו server עובד היום עם מודל של ספק ומחר עם מודל משלך. הנתונים עדיין חשובים: <strong>כל מה שה-server מחזיר נכנס ל-context של המודל</strong>. אם ה-host משתמש בספק, הספק מקבל את זה.</p>
<p>צריך בכלל MCP? לאפליקציה אחת עם שלוש פונקציות, tool calling רגיל בקוד פשוט יותר. MCP משתלם כשכמה אפליקציות AI צריכות את אותן מערכות: 4 אפליקציות ו-6 מערכות הן 24 אינטגרציות בלעדיו, ו-10 איתו. ומיולי 2026 גם קל יותר להריץ את ה-servers האלה.</p>`),
    sec("What changed in July 2026", "מה השתנה ביולי 2026",
      `<p>The versions of the MCP specification are dates, and <code>2026-07-28</code> is a breaking one. Until then a client opened a session with the server, and every later request belonged to it. Now the session is gone, and each request stands alone:</p>
<table><tr><th></th><th>Up to 2025-11-25</th><th>2026-07-28</th></tr><tr><td>Start</td><td><code>initialize</code> handshake</td><td>None. Version and capabilities travel in each request. <code>server/discover</code> tells what the server supports</td></tr><tr><td>State</td><td><code>Mcp-Session-Id</code>, sticky routing</td><td>No sessions. If you need state, return an id and take it back as a normal tool argument</td></tr><tr><td>Server needs an answer from the user</td><td>Sends its own request to the client</td><td>Returns <code>input_required</code>, and the client calls again with the answer</td></tr><tr><td>Broken stream</td><td>Could be resumed</td><td>Send the request again as a new one. So make writes idempotent</td></tr><tr><td>Routing</td><td>Read the JSON body</td><td>Headers <code>Mcp-Method</code> and <code>Mcp-Name</code></td></tr><tr><td>Tool list</td><td>Asked again and again</td><td>Comes with <code>ttlMs</code> and <code>cacheScope</code>, so it can be cached</td></tr><tr><td>Deprecated</td><td></td><td>Sampling, Roots, Logging, and Dynamic Client Registration (use Client ID Metadata Documents)</td></tr></table>
<p>This is what a request looks like. Notice that the version and the tool name are in the headers, and that there is no session id:</p>
${MCP_REQ}
<p>For operations this is good news. Round-robin load balancing, rolling deploys and scale to zero just work, and a proxy can allow or count a tool by its header. Deprecated features keep working for at least twelve months.</p>
<blockquote>⚠️ Production tip: clients, gateways and servers move at different speeds. Check which versions each one supports, and keep the old version on your server until the hosts you use have moved.</blockquote>
<p>One server is now simple to run. What about the twenty on the laptops?</p>`,
      `<p>הגרסאות של המפרט של MCP הן תאריכים, והגרסה <code>2026-07-28</code> שוברת תאימות. עד אליה client פתח session מול ה-server, וכל בקשה אחר כך הייתה שייכת אליו. עכשיו אין יותר session, וכל בקשה עומדת בפני עצמה:</p>
<table><tr><th></th><th>עד 2025-11-25</th><th>2026-07-28</th></tr><tr><td>התחלה</td><td>handshake של <code>initialize</code></td><td>אין. הגרסה וה-capabilities נוסעים בכל בקשה. הקריאה <code>server/discover</code> אומרת במה ה-server תומך</td></tr><tr><td>State</td><td><code>Mcp-Session-Id</code>, ניתוב sticky</td><td>אין sessions. אם צריך state, מחזירים id ומקבלים אותו בחזרה כארגומנט רגיל של הכלי</td></tr><tr><td>ה-server צריך תשובה מהמשתמש</td><td>שולח בקשה משלו ל-client</td><td>מחזיר <code>input_required</code>, וה-client קורא שוב עם התשובה</td></tr><tr><td>stream שנקטע</td><td>היה אפשר להמשיך אותו</td><td>שולחים את הבקשה מחדש כבקשה חדשה. לכן כתיבות צריכות להיות idempotent</td></tr><tr><td>ניתוב</td><td>לקרוא את גוף ה-JSON</td><td>ה-headers <code>Mcp-Method</code> ו-<code>Mcp-Name</code></td></tr><tr><td>רשימת הכלים</td><td>מבקשים שוב ושוב</td><td>מגיעה עם <code>ttlMs</code> ו-<code>cacheScope</code>, אז אפשר לשמור אותה ב-cache</td></tr><tr><td>Deprecated</td><td></td><td>Sampling, Roots, Logging וגם Dynamic Client Registration (במקומו: Client ID Metadata Documents)</td></tr></table>
<p>ככה נראית בקשה. שים לב שהגרסה ושם הכלי נמצאים ב-headers, ושאין session id:</p>
${MCP_REQ}
<p>בשביל ops אלה חדשות טובות. load balancing של round-robin, rolling deploys ו-scale to zero פשוט עובדים, ו-proxy יכול לאשר או לספור כלי לפי ה-header שלו. יכולות שסומנו deprecated ממשיכות לעבוד לפחות שנים עשר חודשים.</p>
<blockquote>⚠️ טיפ לייצור: clients, gateways ו-servers מתקדמים בקצב שונה. בדוק באילו גרסאות כל אחד תומך, והשאר את הגרסה הישנה ב-server שלך עד שה-hosts שאתה משתמש בהם עברו.</blockquote>
<p>אז server אחד כבר קל להריץ. ומה עם העשרים שעל הלפטופים?</p>`),
    sec("Catalog and gateway", "קטלוג ו-gateway",
      `<p>Without a plan, every developer installs servers from the internet with <code>npx</code>, and each one runs with that developer's permissions. A ban won't help, so give people something better. First decide the rule for each kind of server:</p>
<table><tr><th>Kind of server</th><th>Runs where</th><th>Rule</th></tr><tr><td>Vendor's remote server (GitHub, Atlassian, Datadog)</td><td>At the vendor</td><td>Approve like any SaaS. OAuth per user</td></tr><tr><td>Your own server for internal systems</td><td>In your cluster</td><td>Built from a template, owned by the team that owns the system</td></tr><tr><td>Local server (stdio)</td><td>On the laptop</td><td>Only from the catalog, pinned version, ideally in a container</td></tr></table>
<p>Then write down what is approved. This reviewed list is <strong>the catalog</strong>. The official MCP Registry is for public servers only, and is still in preview, so for internal ones you run your own list. A folder in Git is enough to start. In this file, look at who owns the server and which tools can write:</p>
${MCP_CAT}
<p>The file says what should happen, and <strong>the gateway</strong> enforces it. It's one address in front of the servers. It checks the token, shows each group only its tools, limits rates, masks secrets in results, and logs who called what. Some AI gateways, LiteLLM for example, do this for MCP too. With three servers you don't need one. With thirty you can't answer "who can restart production?" without it.</p>
<p>Keep the tool list short. Definitions take space in the context of every request, and similar tools confuse the model. If a tool definition is about 250 tokens, then 80 tools are 20,000 tokens before the first question.</p>
<p>The gateway knows who is calling. But which permissions does the server use when it turns to the real system?</p>`,
      `<p>בלי תוכנית, כל מפתח מתקין servers מהאינטרנט עם <code>npx</code>, וכל אחד מהם רץ עם ההרשאות של אותו מפתח. איסור לא יעזור, אז תן לאנשים משהו טוב יותר. קודם קבע כלל לכל סוג של server:</p>
<table><tr><th>סוג ה-server</th><th>איפה הוא רץ</th><th>הכלל</th></tr><tr><td>Server מרוחק של ספק, למשל GitHub או Datadog</td><td>אצל הספק</td><td>מאשרים כמו כל SaaS. OAuth לכל משתמש</td></tr><tr><td>Server משלך למערכות פנימיות</td><td>ב-cluster שלך</td><td>נבנה מתבנית, ובאחריות הצוות שמחזיק את המערכת</td></tr><tr><td>Server מקומי (stdio)</td><td>על הלפטופ</td><td>רק מהקטלוג, בגרסה קבועה, ועדיף בתוך container</td></tr></table>
<p>אחר כך רושמים מה מאושר. הרשימה הזאת, שעברה review, היא <strong>הקטלוג</strong>. ה-MCP Registry הרשמי מיועד רק ל-servers ציבוריים, ועדיין נמצא ב-preview, ולכן לפנימיים מחזיקים רשימה משלך. תיקייה ב-Git מספיקה להתחלה. בקובץ הזה, שים לב מי אחראי על ה-server ואילו כלים יכולים לכתוב:</p>
${MCP_CAT}
<p>הקובץ אומר מה צריך לקרות, ו<strong>ה-gateway</strong> אוכף את זה. הוא כתובת אחת לפני כל ה-servers. הוא בודק את ה-token, מראה לכל קבוצה רק את הכלים שלה, מגביל קצב, מסתיר סודות בתוצאות, ורושם מי קרא למה. יש AI gateways שעושים את זה גם ל-MCP, למשל LiteLLM. עם שלושה servers לא צריך אותו. עם שלושים אי אפשר לענות בלעדיו על "מי יכול לעשות restart לייצור?".</p>
<p>שמור על רשימת כלים קצרה. ההגדרות תופסות מקום ב-context של כל בקשה, וכלים דומים מבלבלים את המודל. אם הגדרה של כלי היא בערך 250 tokens, אז 80 כלים הם 20,000 tokens עוד לפני השאלה הראשונה.</p>
<p>ה-gateway יודע מי קורא. אבל באילו הרשאות משתמש ה-server כשהוא פונה למערכת האמיתית?</p>`),
    sec("Whose permission is it?", "של מי ההרשאה?",
      `<p>There are three ways to design this, and the easiest one is the most dangerous:</p>
<table><tr><th>Design</th><th>What happens</th><th>Verdict</th></tr><tr><td>One powerful service account</td><td>Anyone who can chat can read everything it can</td><td>Only for data the whole company may see</td></tr><tr><td>Pass the user's token on to the backend</td><td>A token made for one service is used at another</td><td>Forbidden by the MCP spec</td></tr><tr><td>Act on behalf of the user</td><td>The server checks its own token, then gets a separate one for the backend, for the same user</td><td><strong>The default</strong></td></tr></table>
<p>So each call should act for the person who asked. With plain OAuth, every employee approves every server by hand, and when they leave you have to find all those approvals. The <strong>Enterprise-Managed Authorization</strong> extension moves the decision to your identity provider (IdP):</p>
<ol><li>The employee signs in to the AI app with SSO.</li><li>The app asks the IdP for access to a server. The IdP checks groups and policy, and gives a short signed note called an <strong>ID-JAG</strong>.</li><li>The app trades the note for an access token at the server's authorization server.</li><li>Leaving the company means one change in the IdP: no new tokens.</li></ol>
<p>It's an optional extension, so your AI app, IdP and servers must all support it. Until they do, use normal OAuth with the same IdP behind it, short-lived tokens and groups in the catalog. An access token that was already issued keeps working until it expires, so keep it at minutes and not days.</p>
<p>The OAuth flow itself and the attacks are in <a href="#/lesson/ai-mcp-servers">Building &amp; Securing MCP Servers</a>. We have all the pieces now, and it's time to put them in order.</p>`,
      `<p>יש שלוש דרכים לתכנן את זה, והקלה ביותר היא המסוכנת ביותר:</p>
<table><tr><th>תכנון</th><th>מה קורה</th><th>מסקנה</th></tr><tr><td>service account אחד וחזק</td><td>כל מי שיכול לכתוב בצ'אט קורא כל מה שהחשבון קורא</td><td>רק לנתונים שכל הארגון רשאי לראות</td></tr><tr><td>להעביר את ה-token של המשתמש הלאה ל-backend</td><td>token שנוצר לשירות אחד משמש בשירות אחר</td><td>אסור לפי ה-spec של MCP</td></tr><tr><td>לפעול בשם המשתמש</td><td>ה-server בודק את ה-token שלו, ואז מקבל token נפרד ל-backend בשביל אותו משתמש</td><td><strong>ברירת המחדל</strong></td></tr></table>
<p>כלומר כל קריאה צריכה לפעול בשם האדם ששאל. עם OAuth רגיל כל עובד מאשר כל server ידנית, וכשהוא עוזב צריך למצוא את כל האישורים האלה. ההרחבה <strong>Enterprise-Managed Authorization</strong> מעבירה את ההחלטה ל-identity provider שלך (IdP):</p>
<ol><li>העובד נכנס לאפליקציית ה-AI עם SSO.</li><li>האפליקציה מבקשת מה-IdP גישה ל-server. ה-IdP בודק קבוצות ומדיניות, ונותן פתק חתום קצר שנקרא <strong>ID-JAG</strong>.</li><li>האפליקציה מחליפה את הפתק ב-access token אצל ה-authorization server של אותו server.</li><li>עזיבה של הארגון היא שינוי אחד ב-IdP: אין יותר tokens חדשים.</li></ol>
<p>זו הרחבה אופציונלית, אז אפליקציית ה-AI, ה-IdP וה-servers צריכים כולם לתמוך בה. עד אז, השתמש ב-OAuth רגיל עם אותו IdP מאחוריו, tokens קצרים וקבוצות בקטלוג. access token שכבר הונפק ממשיך לעבוד עד שיפוג, אז תן לו דקות ולא ימים.</p>
<p>ה-flow של OAuth עצמו וההתקפות נמצאים בשיעור <a href="#/lesson/ai-mcp-servers">בניית MCP servers ואבטחה שלהם</a>. עכשיו יש לנו את כל החלקים, וצריך לסדר אותם לפי זמן.</p>`),
    sec("A rollout that works", "השקה שעובדת",
      `<p>Don't start with the gateway. Start by looking at what already exists:</p>
<ol><li><strong>Weeks 1-2: look.</strong> Which servers do people already use? Check the config files of the AI apps and the egress logs.</li><li><strong>Weeks 3-6: two read-only servers.</strong> Pick systems that people ask about all day, for example deploy status and runbooks. One owner each.</li><li><strong>Weeks 7-10: catalog and template.</strong> A repo template with auth, logs, metrics and tests, so that the next team needs a day and not a month.</li><li><strong>Later: writes.</strong> One tool at a time, with a human approval that shows exactly what will change.</li></ol>
<p>Measure, per server and tool: calls, errors, p95 duration, size of results, and denied calls. A tool that nobody used for 60 days goes away.</p>
<p>This is how it looks when it's done. An on-call engineer asks "why is checkout slow?". The assistant calls <code>list_recent_deploys</code> and sees a release from 14:02. It runs a query on the metrics server, and finds that p95 jumped at 14:05. It suggests <code>rollback_deploy</code>. The host shows "checkout: v812 to v811, prod", the engineer approves, and the log keeps the engineer's name, not "the bot".</p>
<blockquote>💡 Real world: VictoriaMetrics, Grafana, GitHub and others publish MCP servers for their products. Try those before writing your own, and start them with a read-only account.</blockquote>
<p>That log line is the answer to the security team: this person, through this tool, with their own permission and an approval. To write a server yourself, continue to <a href="#/lesson/ai-mcp-servers">Building &amp; Securing MCP Servers</a>.</p>`,
      `<p>לא מתחילים מה-gateway. מתחילים מלהסתכל על מה שכבר קיים:</p>
<ol><li><strong>שבועות 1-2: להסתכל.</strong> באילו servers אנשים כבר משתמשים? בדוק את קובצי ה-config של אפליקציות ה-AI ואת הלוגים של ה-egress.</li><li><strong>שבועות 3-6: שני servers לקריאה בלבד.</strong> בחר מערכות ששואלים עליהן כל היום, למשל מצב deploys ו-runbooks. אחראי אחד לכל אחת.</li><li><strong>שבועות 7-10: קטלוג ותבנית.</strong> תבנית repo עם auth, לוגים, מטריקות ובדיקות, כדי שהצוות הבא יצטרך יום ולא חודש.</li><li><strong>אחר כך: כתיבות.</strong> כלי אחד בכל פעם, עם אישור של אדם שרואה בדיוק מה ישתנה.</li></ol>
<p>מדוד, לכל server ולכל כלי: קריאות, שגיאות, משך p95, גודל התוצאות, וקריאות שנדחו. כלי שאף אחד לא השתמש בו 60 יום יורד.</p>
<p>ככה זה נראה בסוף. מהנדס on-call שואל "למה checkout איטי?". העוזר קורא ל-<code>list_recent_deploys</code> ורואה release מ-14:02. הוא מריץ שאילתה על ה-server של המטריקות, ומגלה ש-p95 קפץ ב-14:05. הוא מציע <code>rollback_deploy</code>. ה-host מציג מה ישתנה (השירות, הגרסה והסביבה), המהנדס מאשר, ובלוג נשמר השם של המהנדס ולא "ה-bot".</p>
<blockquote>💡 מהשטח: VictoriaMetrics, Grafana, GitHub ואחרים מפרסמים MCP servers למוצרים שלהם. נסה אותם לפני שאתה כותב משלך, והתחל עם חשבון לקריאה בלבד.</blockquote>
<p>שורת הלוג הזאת היא התשובה לצוות האבטחה: האדם הזה, דרך הכלי הזה, בהרשאה שלו ועם אישור. כדי לכתוב server בעצמך, המשך אל <a href="#/lesson/ai-mcp-servers">בניית MCP servers ואבטחה שלהם</a>.</p>`)
  ],
  handsOn: [
    { cmd: "npx @modelcontextprotocol/inspector", what: b("A web page that lists a server's tools and calls them by hand. No model involved, which shows that the server has no AI in it.", "דף web שמציג את הכלים של server וקורא להם ידנית. אין שם מודל, וזה מראה שאין AI בתוך ה-server.") },
    { cmd: "curl -s 'https://registry.modelcontextprotocol.io/v0/servers?search=github&limit=5'", what: b("Search the public registry. It proves who owns the name, not that the server is safe.", "חיפוש ב-registry הציבורי. הוא מוכיח מי הבעלים של השם, לא שה-server בטוח.") },
    { cmd: "claude mcp list", what: b("In Claude Code: which servers are configured on this machine. Other hosts have a similar screen.", "ב-Claude Code: אילו servers מוגדרים במחשב הזה. ב-hosts אחרים יש מסך דומה.") }
  ],
  mnemonic: b("The host brings the brain, the server brings the hands, and the company keeps the guest list.", "ה-host מביא את המוח, ה-server מביא את הידיים, והארגון מחזיק את רשימת האורחים."),
  pitfalls: [
    b("<strong>Wrapping a whole REST API, one tool per endpoint.</strong> The model drowns in 120 tools. Build a few tools around tasks.", "<strong>לעטוף REST API שלם, כלי לכל endpoint.</strong> המודל טובע ב-120 כלים. בנה מעט כלים סביב משימות."),
    b("<strong>Building on sessions.</strong> Code that keeps state by <code>Mcp-Session-Id</code> doesn't fit the 2026-07-28 protocol. Pass an explicit id.", "<strong>לבנות על sessions.</strong> קוד ששומר state לפי <code>Mcp-Session-Id</code> לא מתאים לפרוטוקול 2026-07-28. העבר id מפורש."),
    b("<strong>Trusting a server because it's listed somewhere.</strong> Its tool descriptions and results are text that your model reads. Review, pin, and watch for changes.", "<strong>לסמוך על server כי הוא מופיע ברשימה.</strong> התיאורים והתוצאות שלו הם טקסט שהמודל שלך קורא. עשה review, קבע גרסה ועקוב אחרי שינויים."),
    b("<strong>Retrying a write after a broken stream.</strong> The first call may have worked. Use an idempotency key.", "<strong>לנסות שוב כתיבה אחרי stream שנקטע.</strong> ייתכן שהקריאה הראשונה הצליחה. השתמש ב-idempotency key.")
  ],
  interview: [
    { q: b("Does an MCP server need an OpenAI key?", "האם MCP server צריך מפתח של OpenAI?"), a: b("No. The server only describes tools and runs them. The model belongs to the host. A server may call a model if its own job needs it, for example to summarise a huge log, and then it has its own key like any other backend. The old way of borrowing the client's model, sampling, is deprecated since the 2026-07-28 spec.", "לא. ה-server רק מתאר כלים ומריץ אותם. המודל שייך ל-host. אם העבודה של ה-server עצמו דורשת מודל, למשל לסכם לוג ענק, הוא יכול לקרוא לאחד, ואז יש לו מפתח משלו כמו לכל backend. הדרך הישנה להשתמש במודל של ה-client, שנקראת sampling, היא deprecated מאז ה-spec של 2026-07-28.") },
    { q: b("How would you let 500 employees use 20 internal MCP servers safely?", "איך היית נותן ל-500 עובדים להשתמש ב-20 MCP servers פנימיים בצורה בטוחה?"), a: b("A catalog where each server has an owner, a data class and read or write marked per tool. A gateway as the only way in, which validates tokens, filters tools by group and logs every call with the user's identity. The servers act on behalf of the user, so the backend's own permissions still apply. SSO through our IdP, with Enterprise-Managed Authorization where the products support it. Read-only first, and writes with a human approval. And egress rules, so that unapproved remote servers aren't reachable.", "קטלוג שבו לכל server יש אחראי, סיווג נתונים, וסימון של קריאה או כתיבה לכל כלי. gateway כדרך הכניסה היחידה, שמאמת tokens, מסנן כלים לפי קבוצה ורושם כל קריאה עם זהות המשתמש. ה-servers פועלים בשם המשתמש, כך שההרשאות של ה-backend עצמו עדיין חלות. SSO דרך ה-IdP שלנו, עם Enterprise-Managed Authorization איפה שהמוצרים תומכים. קודם קריאה בלבד, וכתיבות עם אישור של אדם. וגם כללי egress, כדי שאי אפשר יהיה להגיע ל-servers מרוחקים שלא אושרו.") }
  ],
  quiz: [
    { q: b("Which part of MCP runs the language model?", "איזה חלק ב-MCP מריץ את מודל השפה?"), options: [b("The server", "ה-server"), b("The host, or a model that it calls", "ה-host, או מודל שהוא קורא לו"), b("The registry", "ה-registry"), b("The gateway", "ה-gateway")], answer: 1, explain: b("Servers are ordinary code. That's why they work with any provider, or with none.", "Servers הם קוד רגיל. בגלל זה הם עובדים עם כל ספק, או בלי ספק.") },
    { q: b("Under the 2026-07-28 spec, your server must remember something between two calls. How?", "לפי ה-spec של 2026-07-28, ה-server שלך צריך לזכור משהו בין שתי קריאות. איך?"), options: [b("Sticky sessions on the load balancer", "sticky sessions על ה-load balancer"), b("The Mcp-Session-Id header", "ה-header בשם Mcp-Session-Id"), b("Memory of the Pod that answered first", "הזיכרון של ה-Pod שענה ראשון"), b("Return an id, and take it as a tool argument in the next call", "מחזיר id, ומקבל אותו כארגומנט של הכלי בקריאה הבאה")], answer: 3, explain: b("The state lives in your store under that id, and any replica can serve the next call. Check on each call that the id belongs to this user.", "ה-state נמצא ב-store שלך תחת אותו id, וכל replica יכול לענות לקריאה הבאה. בדוק בכל קריאה שה-id שייך למשתמש הזה.") },
    { q: b("Where do you publish a private, internal MCP server so that colleagues can find it?", "איפה מפרסמים MCP server פנימי ופרטי כדי שעמיתים ימצאו אותו?"), options: [b("In your own catalog or private registry", "בקטלוג או ב-registry פרטי משלך"), b("In the official MCP Registry, marked private", "ב-MCP Registry הרשמי, מסומן כפרטי"), b("On npm, with a secret name", "ב-npm, עם שם סודי"), b("Nowhere, MCP finds servers by itself", "בשום מקום, MCP מוצא servers לבד")], answer: 0, explain: b("The official registry holds only publicly available servers.", "ה-registry הרשמי מכיל רק servers שזמינים לציבור.") }
  ],
  related: ["ai-mcp-servers", "ai-llm-in-the-company", "ai-agent-infra-mcp", "ai-gateway-design", "aisec-agentic-top10", "agents-prod-operations"]
});
V("ai-mcp-across-the-org", {
  kind: "scene", h: 330, after: 3,
  t: b("One question, two tools, one log", "שאלה אחת, שני כלים, לוג אחד"),
  boxes: [[390, 10, 320, 310, b("Company network", "הרשת של הארגון")]],
  nodes: {
    u: [75, 165, b("Engineer", "מהנדס"), "on-call", { w: 110 }], h: [245, 165, "AI app", "host", { w: 130 }], m: [245, 45, b("Model", "מודל"), "-", { w: 130 }],
    g: [465, 165, "MCP gateway", b("calls: 0", "קריאות: 0"), { w: 130 }],
    d: [630, 70, "Deploys", "MCP server", { w: 130 }], q: [630, 165, "Metrics", "MCP server", { w: 130 }], x: [630, 265, "Payroll", "MCP server", { w: 130 }]
  },
  links: [["u", "h"], ["h", "m"], ["h", "g"], ["g", "d"], ["g", "q"], ["g", "x"]],
  steps: [
    { go: "u>h>m", say: b("The engineer asks why checkout is slow. The app sends the question to the model, with the list of tools this engineer may use.", "המהנדס שואל למה checkout איטי. האפליקציה שולחת את השאלה למודל, עם רשימת הכלים שהמהנדס הזה רשאי להשתמש בהם.") },
    { go: "m>h>g>d", say: b("The model asks for a tool. The gateway checks the engineer's token, writes a log line and passes the call on.", "המודל מבקש כלי. ה-gateway בודק את ה-token של המהנדס, כותב שורת לוג ומעביר את הקריאה."), pkt: "Mcp-Name: list_recent_deploys", set: { g: b("calls: 1", "קריאות: 1") } },
    { go: "h>g>q", say: b("A second tool, on another server. No session to keep, so any replica can answer.", "כלי שני, ב-server אחר. אין session לשמור, אז כל replica יכול לענות."), pkt: "Mcp-Name: query_range", set: { g: b("calls: 2", "קריאות: 2") } },
    { go: "h>g", drop: true, hot: ["x"], say: b("A hidden instruction in a document makes the model ask for payroll data. This engineer isn't in that group, so the gateway refuses.", "הוראה נסתרת במסמך גורמת למודל לבקש נתוני שכר. המהנדס הזה לא בקבוצה המתאימה, אז ה-gateway מסרב."), pkt: "403 Forbidden", set: { g: b("denied: 1", "נדחו: 1") } },
    { go: "h>m>h>u", say: b("The results go to the model, and the answer goes to the engineer. The model saw only what this person may see.", "התוצאות הולכות למודל, והתשובה הולכת למהנדס. המודל ראה רק מה שהאדם הזה רשאי לראות.") }
  ]
});
G("MCP gateway", "ai", "ai-mcp-across-the-org", "One address in front of many MCP servers. It checks identity, filters tools by group and logs each call.", "כתובת אחת לפני הרבה MCP servers. בודקת זהות, מסננת כלים לפי קבוצה ורושמת כל קריאה.");
G("MCP Registry", "ai", "ai-mcp-across-the-org", "The official public list of MCP servers: metadata that points at packages or URLs. It accepts only publicly available servers.", "הרשימה הציבורית הרשמית של MCP servers: metadata שמצביע על חבילות או כתובות. מקבלת רק servers שזמינים לציבור.");
G("ID-JAG", "ai", "ai-mcp-across-the-org", "Identity Assertion JWT Authorization Grant: a short signed note from the company's identity provider that an app exchanges for an access token to another service.", "Identity Assertion JWT Authorization Grant: פתק חתום קצר מה-identity provider של הארגון, שאפליקציה מחליפה ב-access token לשירות אחר.", ["Enterprise-Managed Authorization"]);
G("server/discover", "ai", "ai-mcp-across-the-org", "The MCP call that returns a server's supported protocol versions, capabilities and identity. Part of the 2026-07-28 spec, which removed the initialize handshake.", "הקריאה ב-MCP שמחזירה את גרסאות הפרוטוקול, ה-capabilities והזהות של server. חלק מה-spec של 2026-07-28, שהסיר את ה-handshake של initialize.");

// ------------------------------------------------------------------ 3. running VictoriaMetrics
const VM_MATH = pre(`
2,000,000 active series, scraped every 30s

samples a second   2,000,000 / 30             =  66,667
samples a day      66,667 x 86,400            =  5.76 billion
disk a day         5.76 billion x ~1 byte     =  about 5.8 GB
90 days            5.8 GB x 90                =  about 520 GB
+ up to 1 month    old months leave late      =  about 700 GB
+ 20% kept free    700 / 0.8                  =  about 875 GB disk
`);
const VM_HA = pre(`
# The same vmagent, two destinations. Each has its own buffer on disk
vmagent \\
  -promscrape.config=/etc/vmagent/scrape.yml \\
  -remoteWrite.url=http://vm-a:8428/api/v1/write \\
  -remoteWrite.url=http://vm-b:8428/api/v1/write \\
  -remoteWrite.tmpDataPath=/var/lib/vmagent \\
  -remoteWrite.maxDiskUsagePerURL=50GB

# Two identical vmagents scrape the same targets? Remove the doubles in storage
victoria-metrics -retentionPeriod=90d -dedup.minScrapeInterval=30s
`);
const VM_K8S = pre(`
helm repo add vm https://victoriametrics.github.io/helm-charts/
helm upgrade --install vm vm/victoria-metrics-k8s-stack -n monitoring --create-namespace -f values.yaml

# values.yaml
vmsingle:
  spec:
    retentionPeriod: 90d
    storage:
      resources: { requests: { storage: 900Gi } }
`);
const VM_BK = pre(`
# Backup: snapshot first, then copy. Later runs upload only what changed
vmbackup -storageDataPath=/victoria-metrics-data \\
  -snapshot.createURL=http://localhost:8428/snapshot/create \\
  -dst=s3://corp-backups/vm/latest

# Restore: the target must be stopped
vmrestore -src=s3://corp-backups/vm/latest -storageDataPath=/victoria-metrics-data
`);
INFRA.lessons.push({
  id: "obs-victoriametrics-run", track: "observability", order: 23, icon: "🏆", level: 3, minutes: 15,
  title: b("Running VictoriaMetrics: Sizing, High Availability and Day 2", "להריץ VictoriaMetrics: חישוב גודל, high availability והיום שאחרי"),
  tldr: b("VictoriaMetrics stores metrics for a long time and answers Prometheus queries. Start with the single-node version: the docs recommend it below a million samples a second. For high availability run two of them and let vmagent write to both. Choose the cluster when one machine isn't enough or you need tenants. Keep half the RAM free, and watch new series more than samples.",
          "VictoriaMetrics שומר מטריקות לזמן ארוך ועונה לשאילתות של Prometheus. התחל בגרסת single-node: התיעוד ממליץ עליה מתחת למיליון samples בשנייה. בשביל high availability הרץ שניים ותן ל-vmagent לכתוב לשניהם. בחר ב-cluster כשמכונה אחת לא מספיקה או כשצריך tenants. השאר חצי מה-RAM פנוי, ועקוב אחרי series חדשים יותר מאשר אחרי samples."),
  intro: b(`<p>Your Prometheus servers run out of memory again, and this time it happened in the middle of an incident. The team decides to keep metrics in VictoriaMetrics, a database that accepts Prometheus data and answers the same queries. You get the task, with three questions attached: how big should the machine be, what happens when it dies, and who will look after it?</p>
<p>We'll answer them in that order, with numbers. By the end you'll be able to size a server, run two of them without losing data, and know where to look when it slows down.</p>`,
    `<p>לשרתי Prometheus שלך שוב נגמר הזיכרון, והפעם זה קרה באמצע תקלה. הצוות מחליט לשמור את המטריקות ב-VictoriaMetrics, מסד נתונים שמקבל נתונים של Prometheus ועונה לאותן שאילתות. המשימה אצלך, ואיתה שלוש שאלות: כמה גדולה צריכה להיות המכונה, מה קורה כשהיא מתה, ומי יטפל בה?</p>
<p>נענה עליהן לפי הסדר, עם מספרים. בסוף תדע לחשב גודל של שרת, להריץ שניים בלי לאבד נתונים, ולדעת איפה להסתכל כשהוא נהיה איטי.</p>`),
  analogy: b("A newspaper archive. vmagent is the courier who collects the papers, and keeps them in the van if the archive is closed. The storage is the shelves. One big room with good shelves (single-node) serves most towns. For safety you open a second identical archive across town, and the courier delivers to both. Only a big city splits the paper between many rooms with clerks in front (cluster). And what fills the shelves isn't thick papers, it's a new title every day: that's cardinality.",
             "ארכיון עיתונים. vmagent הוא השליח שאוסף את העיתונים, ושומר אותם ברכב אם הארכיון סגור. האחסון הוא המדפים. חדר אחד גדול עם מדפים טובים (single-node) מספיק לרוב הערים. ליתר ביטחון פותחים ארכיון שני זהה בצד השני של העיר, והשליח מוסר לשניהם. רק כרך גדול מחלק את העיתונים בין הרבה חדרים עם פקידים בכניסה (cluster). ומה שממלא את המדפים הוא לא עיתונים עבים, אלא כותר חדש כל יום: זו cardinality."),
  sections: [
    sec("The parts, and which ones you need", "החלקים, ומה מהם צריך",
      `<p>The list of programs looks long, but the third column shows that you need only a few of them to start:</p>
<table><tr><th>Part</th><th>Job</th><th>Needed?</th></tr><tr><td><code>victoria-metrics</code> (port 8428)</td><td>Single-node: write, store and query in one process</td><td>This, or the next three</td></tr><tr><td><code>vminsert</code> (8480), <code>vmselect</code> (8481), <code>vmstorage</code></td><td>Cluster: the same jobs, split</td><td>For big scale or tenants</td></tr><tr><td><code>vmagent</code> (8429)</td><td>Collects from targets, filters, buffers on disk, sends to one or more places</td><td>Recommended</td></tr><tr><td><code>vmalert</code> (8880)</td><td>Runs alert and recording rules. Sends to Alertmanager</td><td>For alerts</td></tr><tr><td><code>vmauth</code> (8427)</td><td>Login, routing and load balancing in front</td><td>When others connect</td></tr><tr><td>Grafana</td><td>Dashboards. Use the Prometheus data source, or the VictoriaMetrics plugin</td><td>Yes</td></tr></table>
<p>A single process plus vmagent, vmalert and Grafana is already a complete system. You can also keep Prometheus: add <code>remote_write</code> to it, and nothing else changes. Many teams do that first, and later replace the scraping with vmagent.</p>
<p>How it compares with Mimir, Thanos and Datadog is in <a href="#/lesson/obs-datadog-victoriametrics">the comparison lesson</a>. Here we continue to the first question: how big?</p>`,
      `<p>רשימת התוכנות נראית ארוכה, אבל העמודה השלישית מראה שכדי להתחיל צריך רק כמה מהן:</p>
<table><tr><th>חלק</th><th>תפקיד</th><th>צריך?</th></tr><tr><td><code>victoria-metrics</code> (port 8428)</td><td>Single-node: כתיבה, אחסון ושאילתות בתהליך אחד</td><td>את זה, או את שלושת הבאים</td></tr><tr><td><code>vminsert</code> (8480), <code>vmselect</code> (8481), <code>vmstorage</code></td><td>Cluster: אותם תפקידים, מחולקים</td><td>לסקייל גדול או ל-tenants</td></tr><tr><td><code>vmagent</code> (8429)</td><td>אוסף מה-targets, מסנן, שומר buffer על הדיסק, ושולח ליעד אחד או יותר</td><td>מומלץ</td></tr><tr><td><code>vmalert</code> (8880)</td><td>מריץ alert rules ו-recording rules. שולח ל-Alertmanager</td><td>בשביל alerts</td></tr><tr><td><code>vmauth</code> (8427)</td><td>כניסה, ניתוב ו-load balancing מלפנים</td><td>כשאחרים מתחברים</td></tr><tr><td>Grafana</td><td>dashboards. השתמש ב-data source של Prometheus, או ב-plugin של VictoriaMetrics</td><td>כן</td></tr></table>
<p>תהליך אחד עם vmagent, vmalert ו-Grafana הוא כבר מערכת שלמה. אפשר גם להשאיר את Prometheus: מוסיפים לו <code>remote_write</code>, ושום דבר אחר לא משתנה. הרבה צוותים עושים קודם את זה, ורק אחר כך מחליפים את האיסוף ב-vmagent.</p>
<p>ההשוואה מול Mimir, Thanos ו-Datadog נמצאת <a href="#/lesson/obs-datadog-victoriametrics">בשיעור ההשוואה</a>. כאן נמשיך לשאלה הראשונה: כמה גדול?</p>`),
    sec("Sizing: series, samples, disk", "חישוב גודל: series, samples, דיסק",
      `<p>A <em>series</em> is one metric with one set of labels, and a <em>sample</em> is one value of it at one moment. From these two numbers you get to the disk. Follow the calculation from top to bottom:</p>
${VM_MATH}
<p>One byte per sample is a careful guess for normal data. The exact way, from the docs: run a day of real traffic, look at the size of the data folder, and multiply. The other resources follow different things:</p>
<ul><li><strong>RAM follows active series</strong> (and how fast new ones appear), not retention. Keep <strong>50% free</strong>. The cache and big queries use it.</li><li><strong>CPU</strong> follows samples a second and queries. Keep 50% spare for spikes.</li><li><strong>Disk</strong> follows samples × retention. Keep at least 20% free, because background merges need room.</li></ul>
<p>Why the extra month in the calculation? Data is kept in monthly partitions, and a partition leaves only when all of it is old. With <code>-retentionPeriod=1</code>, January is deleted on March 1st. One month is also the default, and if you forget the flag, you find out on the day somebody asks about last quarter.</p>
<p>Deduplication and replication are free. <strong>Downsampling and different retention per dataset are Enterprise features</strong>, so in the free version long history costs full price on disk. The usual answer is two instances: raw data for 90 days, and recording rules for two years.</p>
<p>The machine has a size. Now, what happens when it dies?</p>`,
      `<p>כל <em>series</em> הוא מטריקה אחת עם סט אחד של labels, וכל <em>sample</em> הוא ערך אחד שלה ברגע אחד. משני המספרים האלה מגיעים לדיסק. עקוב אחרי החישוב מלמעלה למטה:</p>
${VM_MATH}
<p>byte אחד לכל sample הוא הערכה זהירה לנתונים רגילים. הדרך המדויקת, מתוך התיעוד: מריצים יום של תעבורה אמיתית, מסתכלים על גודל תיקיית הנתונים, ומכפילים. שאר המשאבים הולכים אחרי דברים אחרים:</p>
<ul><li><strong>RAM הולך אחרי active series</strong> (והקצב שבו נוצרים חדשים), לא אחרי retention. השאר <strong>50% פנוי</strong>. ה-cache ושאילתות גדולות משתמשים בו.</li><li><strong>CPU</strong> הולך אחרי samples בשנייה ושאילתות. השאר 50% פנוי לקפיצות.</li><li><strong>דיסק</strong> הולך אחרי samples כפול retention. השאר לפחות 20% פנוי, כי מיזוגים ברקע צריכים מקום.</li></ul>
<p>למה יש בחישוב חודש נוסף? הנתונים נשמרים במחיצות חודשיות, ומחיצה נמחקת רק כשכולה ישנה. עם <code>-retentionPeriod=1</code>, ינואר נמחק ב-1 במרץ. חודש אחד הוא גם ברירת המחדל, ואם שכחת את ה-flag, תגלה את זה ביום שמישהו ישאל על הרבעון הקודם.</p>
<p>deduplication ו-replication הם בחינם. <strong>downsampling ו-retention שונה לכל סוג נתונים הם יכולות Enterprise</strong>, אז בגרסה החינמית היסטוריה ארוכה עולה מחיר מלא בדיסק. הפתרון הרגיל הוא שני instances: נתונים גולמיים ל-90 יום, ו-recording rules לשנתיים.</p>
<p>למכונה יש גודל. ומה קורה כשהיא מתה?</p>`),
    sec("High availability without drama", "high availability בלי דרמה",
      `<p>There are two ways to survive the loss of a machine. Either run two complete servers, or run a cluster that splits the data between nodes. The first row is the important one:</p>
<table><tr><th></th><th>Two single nodes</th><th>One cluster</th></tr><tr><td>A machine dies</td><td>The other has all the data</td><td>Without replication: partial answers. With <code>-replicationFactor=2</code> on vminsert and vmselect: full answers</td></tr><tr><td>Minimum</td><td>2 machines</td><td>3 vmstorage for replication factor 2 (the rule is 2N − 1), and 2 of each of the others</td></tr><tr><td>Growth</td><td>A bigger machine</td><td>More nodes</td></tr><tr><td>Tenants</td><td>No</td><td>Yes, in the URL: <code>/insert/42/prometheus/</code></td></tr><tr><td>Work</td><td>Low</td><td>Higher</td></tr></table>
<p>For most companies two single nodes are enough. In the first command, look at the two <code>-remoteWrite.url</code> lines:</p>
${VM_HA}
<p>If one side is down for an hour, vmagent keeps that hour on disk and sends it when the side is back. The second command is for the case where you also run two vmagents, and it removes the double samples. Put <code>vmauth</code> in front for queries, so Grafana has one address.</p>
<p><strong>Details that save you later:</strong></p>
<ul><li><strong>Deduplication needs identical labels.</strong> Two vmagents with a different <code>replica</code> label create two series, and nothing is removed.</li><li><strong>A cluster belongs in one availability zone.</strong> The docs advise against stretching it. For several zones run a full copy in each, with vmagent writing to all.</li><li><strong>With replication in a cluster,</strong> set <code>-dedup.minScrapeInterval=1ms</code> on vmselect, or copies are counted twice.</li><li><strong>Many small vmstorage nodes are better than a few big ones.</strong> Lose 1 of 10 and the others get 11% more work. Lose 1 of 3 and it's 50%.</li></ul>
<blockquote>⚠️ Replication isn't a backup. A wrong delete or a bad relabel rule is copied to every replica.</blockquote>
<p>So we need a backup too, and somewhere to run all this.</p>`,
      `<p>יש שתי דרכים לשרוד נפילה של מכונה: להריץ שני שרתים שלמים, או להריץ cluster שמחלק את הנתונים בין nodes. השורה הראשונה היא החשובה:</p>
<table><tr><th></th><th>שני single nodes</th><th>cluster אחד</th></tr><tr><td>מכונה מתה</td><td>לשנייה יש את כל הנתונים</td><td>בלי replication: תשובות חלקיות. עם <code>-replicationFactor=2</code> ב-vminsert וב-vmselect: תשובות מלאות</td></tr><tr><td>מינימום</td><td>2 מכונות</td><td>3 vmstorage בשביל replication factor של 2 (הכלל הוא 2N − 1), ו-2 מכל אחד מהאחרים</td></tr><tr><td>גדילה</td><td>מכונה גדולה יותר</td><td>עוד nodes</td></tr><tr><td>Tenants</td><td>אין</td><td>יש, בתוך ה-URL: <code>/insert/42/prometheus/</code></td></tr><tr><td>עבודה</td><td>מעט</td><td>יותר</td></tr></table>
<p>לרוב הארגונים מספיקים שני single nodes. בפקודה הראשונה, הסתכל על שתי השורות של <code>-remoteWrite.url</code>:</p>
${VM_HA}
<p>אם צד אחד למטה שעה, vmagent שומר את השעה הזאת על הדיסק ושולח אותה כשהצד חוזר. הפקודה השנייה מיועדת למצב שבו רצים גם שני vmagents, והיא מסירה את ה-samples הכפולים. שים <code>vmauth</code> לפני השאילתות, כדי של-Grafana תהיה כתובת אחת.</p>
<p><strong>פרטים שיחסכו לך צרות:</strong></p>
<ul><li><strong>deduplication דורש labels זהים.</strong> שני vmagents עם label שונה בשם <code>replica</code> יוצרים שני series, ושום דבר לא מוסר.</li><li><strong>cluster שייך ל-availability zone אחד.</strong> התיעוד ממליץ לא למתוח אותו. לכמה zones מריצים עותק מלא בכל אחד, ו-vmagent כותב לכולם.</li><li><strong>עם replication ב-cluster,</strong> הגדר <code>-dedup.minScrapeInterval=1ms</code> ב-vmselect, אחרת העותקים נספרים פעמיים.</li><li><strong>הרבה vmstorage קטנים עדיפים על מעט גדולים.</strong> כשנופל 1 מתוך 10, האחרים מקבלים 11% יותר עבודה. כשנופל 1 מתוך 3, זה 50%.</li></ul>
<blockquote>⚠️ replication הוא לא גיבוי. מחיקה בטעות או relabel rule גרוע מועתקים לכל ה-replicas.</blockquote>
<p>אז צריך גם גיבוי, וגם מקום להריץ בו את כל זה.</p>`),
    sec("On Kubernetes, with backups", "על Kubernetes, עם גיבויים",
      `<p>On Kubernetes one Helm chart installs everything. The two values to set yourself are the retention and the disk we calculated:</p>
${VM_K8S}
<p>You get an operator, vmagent, vmalert, Alertmanager, Grafana and the usual exporters. The operator can also convert existing Prometheus Operator objects, such as <code>ServiceMonitor</code> and <code>PrometheusRule</code>, so you don't rewrite them. Check the chart's values for your version before you rely on a default.</p>
<p>The backup copies a snapshot to object storage, and the restore is the same path in the other direction:</p>
${VM_BK}
<p>In a cluster, run vmbackup <strong>on each vmstorage node</strong>, with a separate destination for each. Then do the step that most teams skip: restore to an empty machine once a quarter, and compare a graph.</p>
<p>Put together, it can look like this. A company with 4 Kubernetes clusters and 2M active series replaces four Prometheus servers that kept running out of memory. Each cluster gets a vmagent with a 50 GB buffer. Two single-node servers, in different zones, get everything. Grafana goes through vmauth. vmalert runs next to each server, and Alertmanager removes the double alerts. No cluster edition, and one afternoon a month of care. Part of that afternoon is noticing when it slows down.</p>`,
      `<p>על Kubernetes, ה-Helm chart הבא מתקין הכול. שני הערכים שצריך להגדיר לבד הם ה-retention והדיסק שחישבנו:</p>
${VM_K8S}
<p>מקבלים operator, vmagent, vmalert, Alertmanager, Grafana ואת ה-exporters הרגילים. ה-operator יודע גם להמיר אובייקטים קיימים של Prometheus Operator, כמו <code>ServiceMonitor</code> ו-<code>PrometheusRule</code>, כך שלא צריך לכתוב אותם מחדש. בדוק את ה-values של ה-chart בגרסה שלך לפני שאתה סומך על ברירת מחדל.</p>
<p>הגיבוי מעתיק snapshot ל-object storage, והשחזור הוא אותה דרך בכיוון ההפוך:</p>
${VM_BK}
<p>ב-cluster מריצים vmbackup <strong>על כל node של vmstorage</strong>, עם יעד נפרד לכל אחד. אחר כך עושים את השלב שרוב הצוותים מדלגים עליו: פעם ברבעון משחזרים למכונה ריקה, ומשווים גרף.</p>
<p>ביחד זה יכול להיראות כך. ארגון עם 4 clusters של Kubernetes ו-2M active series מחליף ארבעה שרתי Prometheus שכל הזמן נגמר להם הזיכרון. כל cluster מקבל vmagent עם buffer של 50 GB. שני שרתי single-node, ב-zones שונים, מקבלים הכול. Grafana עובר דרך vmauth. ליד כל שרת רץ vmalert, ו-Alertmanager מסיר את ה-alerts הכפולים. בלי גרסת ה-cluster, ועם אחר צהריים אחד בחודש של תחזוקה. חלק מהתחזוקה הוא לשים לב מתי השרת נהיה איטי.</p>`),
    sec("When it slows down", "כשהוא נהיה איטי",
      `<p>Nine times out of ten the cause is too many series, not too many samples. Find your symptom in the first column:</p>
<table><tr><th>You see</th><th>It means</th><th>Do</th></tr><tr><td><code>vm_slow_row_inserts_total</code> growing fast</td><td>The index doesn't fit in memory</td><td>Find the label that explodes. Then add RAM</td></tr><tr><td>New series every deploy</td><td>Churn: Pod names, versions, request ids in labels</td><td>Drop labels with relabeling in vmagent, or aggregate there</td></tr><tr><td>Buffer growing on vmagent</td><td>Storage or network is slower than the input</td><td>Check the storage first. You have time: the data is safe on disk until the limit</td></tr><tr><td>Graphs differ from Prometheus</td><td>MetricsQL calculates <code>rate()</code> and <code>increase()</code> without extrapolation</td><td>Expected. Check alerts with tight thresholds</td></tr><tr><td>Disk almost full</td><td>Retention plus one month wasn't planned</td><td>Add disk. Deleting series isn't a quick way to free space</td></tr></table>
<p>To find the label that explodes, open the built-in page <code>/vmui</code>. It has a cardinality explorer: the metrics and labels with the most series.</p>
<p>As a safety net, <code>-storage.maxHourlySeries</code> drops new series above a limit, and existing ones continue. One bad deploy then loses its own new metrics, and not everybody's monitoring.</p>
<blockquote>💡 Real world: your monitoring needs a monitor. Scrape VictoriaMetrics from a small separate instance, and have one alert that always fires to an outside service. When it goes quiet, you know that the alerting itself is down.</blockquote>
<p>Now the three questions have answers. Size from the series and samples of one real day, with half the RAM free. Two servers in two zones, with vmagent writing to both. And an afternoon a month, with a restore test every quarter. If the series count is your real problem, continue to <a href="#/lesson/obs-prometheus-deep">Prometheus in depth</a>.</p>`,
      `<p>בתשע מתוך עשר פעמים הסיבה היא יותר מדי series, לא יותר מדי samples. מצא את הסימפטום שלך בעמודה הראשונה:</p>
<table><tr><th>מה רואים</th><th>מה זה אומר</th><th>מה עושים</th></tr><tr><td><code>vm_slow_row_inserts_total</code> עולה מהר</td><td>האינדקס לא נכנס לזיכרון</td><td>מוצאים את ה-label שמתפוצץ. אחר כך מוסיפים RAM</td></tr><tr><td>series חדשים בכל deploy</td><td>churn: שמות Pods, גרסאות או request ids בתוך labels</td><td>מסירים labels עם relabeling ב-vmagent, או עושים שם אגרגציה</td></tr><tr><td>ה-buffer של vmagent גדל</td><td>האחסון או הרשת איטיים מהקלט</td><td>בודקים קודם את האחסון. יש זמן: הנתונים שמורים על הדיסק עד המגבלה</td></tr><tr><td>הגרפים שונים מ-Prometheus</td><td>MetricsQL מחשב <code>rate()</code> ו-<code>increase()</code> בלי extrapolation</td><td>צפוי. בודקים alerts עם סף צמוד</td></tr><tr><td>הדיסק כמעט מלא</td><td>לא תכננו retention ועוד חודש</td><td>מוסיפים דיסק. מחיקת series היא לא דרך מהירה לפנות מקום</td></tr></table>
<p>כדי למצוא את ה-label שמתפוצץ, פתח את הדף המובנה <code>/vmui</code>. יש בו cardinality explorer: המטריקות וה-labels עם הכי הרבה series.</p>
<p>בתור רשת ביטחון, <code>-storage.maxHourlySeries</code> זורק series חדשים מעל מגבלה, והקיימים ממשיכים. כך deploy גרוע אחד מאבד את המטריקות החדשות שלו, ולא את הניטור של כולם.</p>
<blockquote>💡 מהשטח: גם הניטור שלך צריך ניטור. אסוף מטריקות של VictoriaMetrics מ-instance קטן ונפרד, והחזק alert אחד שתמיד יורה לשירות חיצוני. כשהוא משתתק, אתה יודע שמערכת ה-alerts עצמה למטה.</blockquote>
<p>עכשיו יש תשובות לשלוש השאלות. גודל לפי ה-series וה-samples של יום אמיתי אחד, עם חצי מה-RAM פנוי. שני שרתים בשני zones, ו-vmagent שכותב לשניהם. ואחר צהריים אחד בחודש, עם בדיקת שחזור בכל רבעון. אם הבעיה האמיתית שלך היא מספר ה-series, המשך אל <a href="#/lesson/obs-prometheus-deep">Prometheus לעומק</a>.</p>`)
  ],
  handsOn: [
    { cmd: "docker run --rm -p 8428:8428 victoriametrics/victoria-metrics -selfScrapeInterval=10s", what: b("A server that monitors itself. Open <code>http://localhost:8428/vmui</code> after a minute.", "שרת שמנטר את עצמו. אחרי דקה פתח את <code>http://localhost:8428/vmui</code>.") },
    { cmd: "curl -s http://localhost:8428/api/v1/status/tsdb", what: b("Which metrics and labels have the most series.", "לאילו מטריקות ו-labels יש הכי הרבה series.") },
    { cmd: "curl -s http://localhost:8428/metrics | grep -E 'vm_slow_row_inserts_total|vm_free_disk_space_bytes'", what: b("Two early warnings: not enough RAM, and not enough disk.", "שתי אזהרות מוקדמות: אין מספיק RAM, ואין מספיק דיסק.") },
    { cmd: "curl -s http://localhost:8428/snapshot/create", what: b("Create an instant snapshot. Delete old ones, they hold disk space.", "יוצר snapshot מיידי. מחק ישנים, הם תופסים מקום בדיסק.") }
  ],
  mnemonic: b("One node until it hurts, two for safety, a cluster for a city. And half the RAM stays free.", "node אחד עד שכואב, שניים לביטחון, cluster לכרך. וחצי מה-RAM נשאר פנוי."),
  pitfalls: [
    b("<strong>Starting with the cluster because it sounds serious.</strong> The docs themselves tell you to think twice. It's more parts and more ways to fail.", "<strong>להתחיל עם cluster כי זה נשמע רציני.</strong> התיעוד עצמו אומר לחשוב פעמיים. יותר חלקים ויותר דרכים להיכשל."),
    b("<strong>Forgetting <code>-retentionPeriod</code>.</strong> The default is one month, and deleted data doesn't come back.", "<strong>לשכוח את <code>-retentionPeriod</code>.</strong> ברירת המחדל היא חודש, ונתונים שנמחקו לא חוזרים."),
    b("<strong>A vmagent buffer on the Pod's temporary disk.</strong> A restart during an outage loses exactly the hour you want to investigate. Use a persistent volume.", "<strong>buffer של vmagent על הדיסק הזמני של ה-Pod.</strong> restart בזמן תקלה מאבד בדיוק את השעה שתרצה לחקור. השתמש ב-persistent volume."),
    b("<strong>Planning long history around downsampling in the free version.</strong> It's an Enterprise feature. Use recording rules to a second instance.", "<strong>לתכנן היסטוריה ארוכה על downsampling בגרסה החינמית.</strong> זו יכולת Enterprise. השתמש ב-recording rules ל-instance שני.")
  ],
  interview: [
    { q: b("Single-node or cluster for 2 million active series?", "single-node או cluster בשביל 2 מיליון active series?"), a: b("At a 30-second interval that's about 67,000 samples a second, far below the million a second where the docs suggest a cluster. So two single nodes in different zones, with vmagent writing to both and vmauth in front. I'd move to a cluster if I needed tenants, or if one machine couldn't hold the series or the query load. I'd check it with a day of real data, because churn and heavy queries matter as much as the series count.", "עם interval של 30 שניות אלה בערך 67,000 samples בשנייה, הרבה מתחת למיליון בשנייה שממנו התיעוד מציע cluster. לכן שני single nodes ב-zones שונים, עם vmagent שכותב לשניהם ו-vmauth מלפנים. הייתי עובר ל-cluster אם צריך tenants, או אם מכונה אחת לא מחזיקה את ה-series או את עומס השאילתות. הייתי בודק עם יום של נתונים אמיתיים, כי churn ושאילתות כבדות חשובים כמו מספר ה-series.") },
    { q: b("One of three vmstorage nodes dies, and there's no replication. What do users see?", "אחד משלושה nodes של vmstorage מת, ואין replication. מה המשתמשים רואים?"), a: b("New data keeps coming in: vminsert sends it to the two healthy nodes, which now do about 50% more work each. Queries still answer by default, but marked partial, because about a third of the old data is missing. That's dangerous for alerts on sums, which drop. Data comes back with the node. To avoid it: replication factor 2 with at least three nodes, or a second full copy, and more, smaller storage nodes.", "נתונים חדשים ממשיכים להיכנס: vminsert שולח אותם לשני ה-nodes הבריאים, וכל אחד עושה עכשיו בערך 50% יותר עבודה. שאילתות עדיין עונות כברירת מחדל, אבל מסומנות כחלקיות, כי חסר בערך שליש מהנתונים הישנים. זה מסוכן ל-alerts על סכומים, שיורדים פתאום. הנתונים חוזרים עם ה-node. כדי למנוע: replication factor של 2 עם לפחות שלושה nodes, או עותק מלא שני, והרבה nodes קטנים יותר.") }
  ],
  quiz: [
    { q: b("You want high availability for 70,000 samples a second, with little work. What fits best?", "אתה רוצה high availability ל-70,000 samples בשנייה, במעט עבודה. מה הכי מתאים?"), options: [b("A 10-node cluster over three zones", "cluster של 10 nodes על פני שלושה zones"), b("One big single node", "single node אחד גדול"), b("Two single nodes, and vmagent writing to both", "שני single nodes, ו-vmagent שכותב לשניהם"), b("One node with a nightly backup", "node אחד עם גיבוי כל לילה")], answer: 2, explain: b("Each has a full copy, and vmagent buffers for the one that's down.", "לכל אחד יש עותק מלא, ו-vmagent שומר buffer בשביל זה שלמטה.") },
    { q: b("<code>-retentionPeriod=1</code> is set. When is January's data deleted?", "הוגדר <code>-retentionPeriod=1</code>. מתי נמחקים הנתונים של ינואר?"), options: [b("March 1st", "1 במרץ"), b("February 1st", "1 בפברואר"), b("Each day, one day at a time", "בכל יום, יום אחד בכל פעם"), b("Never", "אף פעם")], answer: 0, explain: b("Monthly partitions are dropped whole, so the disk must hold retention plus one month.", "מחיצות חודשיות נמחקות בשלמותן, אז הדיסק צריך להחזיק retention ועוד חודש.") },
    { q: b("Two vmagents scrape the same targets, dedup is on, and values are still doubled. Why?", "שני vmagents אוספים מאותם targets, ה-dedup פעיל, והערכים עדיין כפולים. למה?"), options: [b("Deduplication is an Enterprise feature", "deduplication הוא יכולת Enterprise"), b("Their labels differ, so these are different series", "ה-labels שלהם שונים, אז אלה series שונים"), b("vmagent can't run twice", "אי אפשר להריץ vmagent פעמיים"), b("The retention is too long", "ה-retention ארוך מדי")], answer: 1, explain: b("Samples are merged only inside one series. Give both agents identical external labels.", "samples ממוזגים רק בתוך אותו series. תן לשני ה-agents את אותם external labels.") }
  ],
  related: ["obs-datadog-victoriametrics", "obs-prometheus-deep", "obs-landscape", "db-time-series", "obs-telemetry-paths", "ai-llm-in-the-company"]
});
V("obs-victoriametrics-run", {
  kind: "scene", h: 330, after: 3,
  t: b("One side goes down, and no data is lost", "צד אחד נופל, ושום נתון לא הולך לאיבוד"),
  boxes: [[420, 10, 290, 145, "Zone A"], [420, 175, 290, 145, "Zone B"]],
  nodes: {
    t: [75, 165, "Targets", "/metrics", { w: 110 }], a: [265, 165, "vmagent", b("buffer: empty", "buffer: ריק"), { w: 150 }],
    x: [500, 85, "vm-a", "Ready", { w: 120 }], y: [500, 250, "vm-b", "Ready", { w: 120 }], u: [645, 165, "vmauth", "Grafana", { w: 100 }]
  },
  links: [["t", "a"], ["a", "x"], ["a", "y"], ["u", "x"], ["u", "y"]],
  steps: [
    { go: ["t>a>x", "a>y"], say: b("vmagent collects once and writes to both servers. Each one has a full copy.", "vmagent אוסף פעם אחת וכותב לשני השרתים. לכל אחד יש עותק מלא.") },
    { go: "a>y", drop: true, dead: ["y"], say: b("Zone B goes down. Writes to vm-a continue, and samples for vm-b wait on vmagent's disk.", "Zone B נופל. הכתיבה ל-vm-a נמשכת, ו-samples בשביל vm-b מחכים על הדיסק של vmagent."), set: { y: b("down", "למטה"), a: b("buffer: 1 hour", "buffer: שעה") } },
    { go: "u>x", dead: ["y"], say: b("vmauth sends all queries to vm-a. Dashboards and alerts keep working.", "vmauth שולח את כל השאילתות ל-vm-a. ה-dashboards וה-alerts ממשיכים לעבוד.") },
    { go: "a>y", say: b("Zone B is back. vmagent sends the hour that was missing, with the original timestamps.", "Zone B חזר. vmagent שולח את השעה שהייתה חסרה, עם הזמנים המקוריים."), set: { y: "Ready", a: b("buffer: empty", "buffer: ריק") } }
  ]
}, {
  kind: "line", after: 2,
  t: b("How much disk do you need?", "כמה דיסק צריך?"),
  intro: b("Retention on the bottom. Change the series and the scrape interval.", "בציר התחתון ה-retention. שנה את מספר ה-series ואת ה-scrape interval."),
  params: [
    { id: "s", label: b("Active series (millions)", "active series (מיליונים)"), min: 0.5, max: 10, step: 0.5, val: 2 },
    { id: "i", label: b("Scrape interval (seconds)", "scrape interval (שניות)"), min: 10, max: 60, step: 5, val: 30 }
  ],
  x: { label: b("Retention (days)", "retention (ימים)"), min: 0, max: 400, ticks: [0, 100, 200, 300, 400] },
  y: { label: "TB", min: 0, max: 10, ticks: [0, 2, 4, 6, 8, 10] },
  series: [{ n: b("Data only", "רק הנתונים"), f: (x, p) => Math.min(10, p.s / p.i * 86400 * x / 1e6) }, { n: b("Disk to buy", "דיסק לקנות"), f: (x, p) => Math.min(10, p.s / p.i * 86400 * (x + 31) / 1e6 / 0.8) }],
  table: [30, 90, 180, 365],
  note: b("Assumes 1 byte per sample. Disk to buy = (retention + 31 days) ÷ 0.8, which leaves 20% free. Measure your own data for a day before you order. Values are cut at 10 TB.", "לפי הנחה של byte אחד לכל sample. דיסק לקנות = (retention ועוד 31 יום) חלקי 0.8, כדי להשאיר 20% פנוי. מדוד יום אחד של הנתונים שלך לפני שמזמינים. הערכים נחתכים ב-10 TB.")
});
G("Series churn", "observability", "obs-victoriametrics-run", "How fast old time series stop and new ones appear, for example when every deploy changes Pod names in labels. It fills the index and the RAM.", "הקצב שבו time series ישנים נגמרים וחדשים מופיעים, למשל כשכל deploy משנה שמות Pods בתוך labels. זה ממלא את האינדקס ואת ה-RAM.", ["churn rate"]);
G("vmauth", "observability", "obs-victoriametrics-run", "VictoriaMetrics' proxy: login, routing by user and load balancing between servers.", "ה-proxy של VictoriaMetrics: כניסה, ניתוב לפי משתמש ו-load balancing בין שרתים.");
G("vmalert", "observability", "obs-victoriametrics-run", "Runs Prometheus-format alert and recording rules against VictoriaMetrics, and sends alerts to Alertmanager.", "מריץ alert rules ו-recording rules בפורמט של Prometheus מול VictoriaMetrics, ושולח alerts ל-Alertmanager.");
G("Partial response", "observability", "obs-victoriametrics-run", "An answer that a cluster gives when some storage nodes are down. It's marked as partial, and sums may be too low.", "תשובה ש-cluster נותן כשחלק מה-nodes של האחסון למטה. היא מסומנת כחלקית, וסכומים יכולים להיות נמוכים מדי.");
})();
