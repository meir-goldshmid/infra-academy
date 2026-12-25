window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };

/* ============================================================
   Principal v4: AI systems design + data modeling
   ============================================================ */

INFRA.lessons.push({
  id: "pr-ai-systems-design",
  track: "principal",
  order: 122,
  icon: "🤖",
  level: 3,
  minutes: 20,
  title: { en: "AI Systems Design: RAG, Evals, Guardrails, Cost & Latency", he: "תכנון מערכות AI: RAG, Evals, Guardrails, עלות ו-latency" },
  tldr: {
    en: "Treat the LLM as an unreliable, expensive, slow dependency: climb the ladder (prompt → RAG → fine-tune → agent) only as far as you must, prove quality with evals, fence it with guardrails, and budget tokens like you budget latency.",
    he: "מתייחסים ל-LLM כמו ל-dependency לא אמין, יקר ואיטי: עולים בסולם (prompt ← RAG ← fine-tune ← agent) רק כמה שחייבים, מוכיחים איכות עם evals, מגדרים עם guardrails, ומתקצבים tokens כמו שמתקצבים latency."
  },
  intro: {
    en: `<p>The demo took one afternoon. Someone connected a language model to your help articles, the CEO asked it three questions, and it answered all three beautifully. Now it's on the roadmap, and you're asked to design the real thing: 500 business customers, 2 million documents, and a budget that finance will look at.</p>
<p>The distance between that demo and production is engineering you already know, applied to a strange new dependency. It's slow, it's expensive, and sometimes it's confidently wrong. In this lesson you'll decide how much AI the problem needs, design the retrieval behind the answers, measure quality, and calculate the monthly bill before it arrives.</p>`,
    he: `<p>הדמו לקח אחר צהריים אחד. מישהו חיבר מודל שפה למאמרי העזרה שלכם, המנכ"ל שאל אותו שלוש שאלות, והוא ענה יפה על כולן. עכשיו זה ב-roadmap, ואתה מתבקש לתכנן את הדבר האמיתי: 500 לקוחות עסקיים, 2 מיליון מסמכים, ותקציב שמחלקת הכספים תסתכל עליו.</p>
<p>המרחק בין הדמו לפרודקשן הוא הנדסה שאתה כבר מכיר, רק על dependency חדש ומוזר. הוא איטי, הוא יקר, ולפעמים הוא טועה בביטחון מלא. בשיעור הזה תחליט כמה AI הבעיה צריכה, תתכנן את ה-retrieval שמאחורי התשובות, תמדוד איכות, ותחשב את החשבון החודשי לפני שהוא מגיע.</p>`
  },
  analogy: {
    en: "An LLM is a brilliant new hire with no memory of your company and a habit of confidently making things up. Prompting is giving clear instructions. RAG is handing them the right folder before each question. Fine-tuning is sending them to a month-long course. An agent is giving them your credit card and the keys to the office: only after they've proven themselves, with spending limits and someone checking their work. Evals are their performance review, done every week, not once.",
    he: "LLM הוא עובד חדש מבריק, בלי שום זיכרון על החברה שלך, עם הרגל להמציא דברים בביטחון מלא. Prompting זה לתת לו הוראות ברורות. RAG זה לתת לו את התיקייה הנכונה לפני כל שאלה. Fine-tuning זה לשלוח אותו לקורס של חודש. Agent זה לתת לו את כרטיס האשראי ואת המפתחות למשרד: רק אחרי שהוכיח את עצמו, עם תקרת הוצאות ומישהו שבודק את העבודה שלו. Evals הם הערכת הביצועים שלו, כל שבוע ולא פעם אחת."
  },
  sections: [
    {
      h: { en: "How much AI does this need? The decision ladder", he: "כמה AI זה צריך? סולם ההחלטות" },
      body: {
        en: `<p>Before you choose a model, ask whether you need one. Rules, search, a classifier or an SQL query may solve 90% of the problem, always give the same answer, and cost almost nothing. LLMs win where the language is fuzzy: summarizing, extracting fields from messy text, answering over documents, writing drafts. They lose at exact math, at strict consistency, and wherever the answer must be guaranteed.</p>
<p>If you do need one, there's a ladder with four rungs. Each rung changes something else, and costs more than the one below it:</p>
<table>
<tr><th>Rung</th><th>What you change</th><th>Use when</th><th>Cost / effort</th></tr>
<tr><td>1. Prompting</td><td>Instructions, examples, output schema</td><td>The model already knows the domain</td><td>Hours</td></tr>
<tr><td>2. RAG</td><td>What the model sees at query time</td><td>Answers depend on your private or fresh data</td><td>Days to weeks</td></tr>
<tr><td>3. Fine-tuning</td><td>Model weights (style, format, narrow task)</td><td>Consistent format/tone at scale, cheaper smaller model</td><td>Weeks + data pipeline</td></tr>
<tr><td>4. Agents</td><td>The model chooses tools and steps</td><td>Multi-step tasks with real actions</td><td>Highest risk; needs strong guardrails</td></tr>
</table>
<p>People often confuse rungs 2 and 3. Fine-tuning teaches <em>behavior</em>, not <em>facts</em>. "The model doesn't know our refund policy" is a missing fact, so it's a job for RAG (retrieval-augmented generation): find the policy and put it in the prompt. Climb only as high as your measurements show that you must. The rung that people jump to too early has a lesson of its own, <a href="#/lesson/ai-finetune-vs-rag">Prompting vs RAG vs Fine-tuning</a>.</p>
<blockquote>💡 Real world: most production "AI features" are rung 1-2 with structured output (JSON schema) and a deterministic system around them. The LLM is one function call inside a normal service with retries, timeouts and a fallback.</blockquote>
<p>Our assistant answers from private documents that change, so it belongs on rung 2. Then most of its quality is decided before the model is even called.</p>`,
        he: `<p>לפני שבוחרים מודל, שואלים אם צריך אחד. כללים, search, classifier או שאילתת SQL יכולים לפתור 90% מהבעיה, לתת תמיד אותה תשובה, ולעלות כמעט כלום. LLMs מנצחים איפה שהשפה עמומה: סיכום, חילוץ שדות מטקסט מבולגן, תשובות על בסיס מסמכים, כתיבת טיוטות. הם מפסידים בחישוב מדויק, בעקביות קשיחה, ובכל מקום שבו התשובה חייבת להיות מובטחת.</p>
<p>אם בכל זאת צריך, יש סולם עם ארבעה שלבים. כל שלב משנה משהו אחר, ועולה יותר מזה שמתחתיו:</p>
<table>
<tr><th>שלב</th><th>מה משנים</th><th>מתי</th><th>עלות / מאמץ</th></tr>
<tr><td>1. Prompting</td><td>הוראות, דוגמאות, output schema</td><td>המודל כבר מכיר את הדומיין</td><td>שעות</td></tr>
<tr><td>2. RAG</td><td>מה המודל רואה בזמן ה-query</td><td>התשובה תלויה במידע פרטי או עדכני שלך</td><td>ימים עד שבועות</td></tr>
<tr><td>3. Fine-tuning</td><td>משקלות המודל (סגנון, פורמט, משימה צרה)</td><td>פורמט/טון עקבי בסקייל, מודל קטן וזול יותר</td><td>שבועות + data pipeline</td></tr>
<tr><td>4. Agents</td><td>המודל בוחר tools וצעדים</td><td>משימות מרובות שלבים עם פעולות אמיתיות</td><td>הסיכון הכי גבוה; דורש guardrails חזקים</td></tr>
</table>
<p>הרבה פעמים מתבלבלים בין שלב 2 לשלב 3. Fine-tuning מלמד <em>התנהגות</em>, לא <em>עובדות</em>. "המודל לא מכיר את מדיניות ההחזרים שלנו" זו עובדה חסרה, אז זו עבודה ל-RAG (retrieval-augmented generation): מוצאים את המדיניות ושמים אותה ב-prompt. עולים בסולם רק כמה שהמדידות מראות שחייבים. על השלב שאנשים קופצים אליו מוקדם מדי יש שיעור משלו, <a href="#/lesson/ai-finetune-vs-rag">Prompting מול RAG מול Fine-tuning</a>.</p>
<blockquote>💡 מהשטח: רוב "פיצ'רי ה-AI" בפרודקשן הם שלב 1-2 עם structured output (JSON schema) ומערכת דטרמיניסטית מסביב. ה-LLM הוא קריאה אחת לפונקציה בתוך service רגיל, עם retries, timeouts ו-fallback.</blockquote>
<p>העוזר שלנו עונה מתוך מסמכים פרטיים שמשתנים, אז הוא שייך לשלב 2. ואז רוב האיכות שלו נקבעת עוד לפני שקוראים למודל.</p>`
      }
    },
    {
      h: { en: "RAG: if it wasn't found, it can't be answered", he: "RAG: מה שלא נמצא, אי אפשר לענות עליו" },
      body: {
        en: `<p>If the right passage isn't retrieved, no model can answer correctly. So design retrieval as you would design a search engine. Follow a document from the moment it's written until it reaches the prompt.</p>
<p>First it's cut into <strong>chunks</strong> of 300-800 tokens, with 10-15% overlap. Cut at headings and paragraphs, and keep the title and the section path inside each chunk, so that "the limit is 30 days" still says what it's about. Then each chunk becomes an <strong>embedding</strong>, a vector that represents its meaning. Documents and queries must use the same embedding model. If you change it, embed everything again, which is why each row stores the model version.</p>
<p>When a question arrives, search in two ways and merge the results: vector similarity for meaning, and BM25 keyword search for exact IDs, error codes and names, which embeddings blur. That's <strong>hybrid search</strong>, and reciprocal rank fusion is the usual way to merge. Then <strong>rerank</strong>: fetch the top 50 cheaply, and let a cross-encoder, a slower model that reads the question and the chunk together, choose the best 5. It's usually the biggest single quality win.</p>
<p>Two rules keep the results correct. <strong>Freshness</strong>: changes in the source system trigger a re-index through CDC or events, and deleted documents leave the index, because a stale answer is a bug. <strong>Permissions</strong>: tenant and access filters run <em>inside</em> the query, never after it.</p>
<p>In pgvector, the vector half of this fits in one query. Look at where the tenant and the user's groups are checked:</p>
<pre>-- pgvector: hybrid-ready, tenant-filtered retrieval
SELECT id, title, chunk
FROM doc_chunks
WHERE tenant_id = $1
  AND acl && $2::text[]          -- user's groups
ORDER BY embedding &lt;=&gt; $3       -- cosine distance
LIMIT 50;                         -- then rerank to 5</pre>
<p>The filter sits in the <code>WHERE</code>, next to the search. A chunk of another customer never leaves the database, so it can never appear in an answer.</p>
<blockquote>⚠️ Production tip: log the retrieved chunk IDs with every answer. When a user reports a wrong answer, the first question is "was the right chunk retrieved?" Without that log you can't tell a retrieval bug from a generation bug.</blockquote>
<p>You improve the chunking, and the answers feel better. Are they?</p>`,
        he: `<p>אם הקטע הנכון לא נשלף, שום מודל לא יענה נכון. לכן מתכננים retrieval כמו שמתכננים מנוע חיפוש. בוא נלווה מסמך מהרגע שנכתב ועד שהוא מגיע ל-prompt.</p>
<p>קודם חותכים אותו ל-<strong>chunks</strong> של 300-800 tokens, עם overlap של 10-15%. חותכים בכותרות ובפסקאות, ושומרים בתוך כל chunk את הכותרת ואת מסלול הסעיף, כדי ש"המגבלה היא 30 יום" עדיין יגיד על מה מדובר. אחר כך כל chunk הופך ל-<strong>embedding</strong>, וקטור שמייצג את המשמעות שלו. המסמכים וה-queries חייבים לעבור באותו מודל embedding. אם מחליפים אותו, עושים embed לכול מחדש, ולכן כל שורה שומרת את גרסת המודל.</p>
<p>כשמגיעה שאלה, מחפשים בשתי דרכים וממזגים: דמיון וקטורי בשביל המשמעות, וחיפוש מילות מפתח עם BM25 בשביל IDs מדויקים, קודי שגיאה ושמות, ש-embeddings מטשטשים. זה <strong>hybrid search</strong>, והדרך המקובלת למזג היא reciprocal rank fusion. אחר כך עושים <strong>rerank</strong>: שולפים top 50 בזול, ונותנים ל-cross-encoder, מודל איטי יותר שקורא את השאלה ואת ה-chunk ביחד, לבחור את 5 הטובים. בדרך כלל זה השיפור הבודד הכי גדול באיכות.</p>
<p>שני כללים שומרים על תוצאות נכונות. <strong>טריות</strong>: שינויים במערכת המקור מפעילים re-index דרך CDC או events, ומסמכים שנמחקו יוצאים מה-index, כי תשובה מיושנת היא באג. <strong>הרשאות</strong>: פילטרים של tenant ושל גישה רצים <em>בתוך</em> ה-query, אף פעם לא אחריו.</p>
<p>ב-pgvector, החצי הווקטורי של כל זה נכנס ל-query אחד. הסתכל איפה בודקים את ה-tenant ואת הקבוצות של המשתמש:</p>
<pre>-- pgvector: hybrid-ready, tenant-filtered retrieval
SELECT id, title, chunk
FROM doc_chunks
WHERE tenant_id = $1
  AND acl && $2::text[]          -- user's groups
ORDER BY embedding &lt;=&gt; $3       -- cosine distance
LIMIT 50;                         -- then rerank to 5</pre>
<p>הפילטר יושב ב-<code>WHERE</code>, לצד החיפוש. chunk של לקוח אחר לא יוצא מה-database, ולכן הוא לא יכול להופיע בתשובה.</p>
<blockquote>⚠️ טיפ לפרודקשן: תרשום ב-log את ה-IDs של ה-chunks שנשלפו עם כל תשובה. כשמשתמש מדווח על תשובה שגויה, השאלה הראשונה היא "האם ה-chunk הנכון נשלף?" בלי ה-log הזה אי אפשר להבדיל בין באג ב-retrieval לבאג ב-generation.</blockquote>
<p>שיפרת את ה-chunking, והתשובות מרגישות טובות יותר. האם הן באמת?</p>`
      }
    },
    {
      h: { en: "Evals: the tests of a system that never answers the same way twice", he: "Evals: הטסטים של מערכת שלא עונה פעמיים אותו דבר" },
      body: {
        en: `<p>The output of an LLM is non-deterministic, and a small change in the prompt can fix one case and silently break five others. A feeling won't catch that. <strong>Evals</strong> are the unit tests of this world, and they're built from three parts.</p>
<p>The first is a <strong>golden set</strong>: 100-500 real questions with expected answers or a grading rubric. Include the unpleasant ones: ambiguous, out of scope, adversarial.</p>
<p>The second is the <strong>graders</strong>. Where you can, use an exact match or a JSON-schema check. For open answers use <strong>LLM-as-judge</strong>, another model that scores by a strict rubric. A judge can be wrong too, so first compare it with human labels, and aim for 85%+ agreement.</p>
<p>The third is <strong>a gate in CI</strong>. Every change to a prompt, a model or the retrieval runs the suite, and a drop in the score blocks the merge. In this file, look at the last two lines:</p>
<pre># evals.yaml - run on every PR that touches prompts/
suite: support-answers
dataset: evals/golden_v7.jsonl      # 320 cases
graders:
  - type: json_schema
  - type: llm_judge
    rubric: evals/rubric_grounded.md
    judge_model: large-model
gate:
  min_score: 0.86
  max_regression: 0.02</pre>
<p><code>min_score</code> is the floor. <code>max_regression</code> catches something else: a change that's still above the floor, but worse than yesterday.</p>
<p>A golden set can't predict everything, so follow <strong>online metrics</strong> as well: thumbs up and down, how often users ask for a human, how much they edit the answer, the rate of "no answer", and the cost and latency of each request.</p>
<blockquote>💡 Real world: teams that ship reliable AI features treat the eval dataset as a product asset: every production failure becomes a new eval case. After a few months the golden set encodes the business better than any spec.</blockquote>
<p>Quality is now measured. That leaves three things users and finance will notice first: safety, speed and price.</p>`,
        he: `<p>הפלט של LLM לא דטרמיניסטי, ושינוי קטן ב-prompt יכול לתקן מקרה אחד ולשבור בשקט חמישה אחרים. תחושת בטן לא תתפוס את זה. <strong>Evals</strong> הם ה-unit tests של העולם הזה, והם בנויים משלושה חלקים.</p>
<p>הראשון הוא <strong>golden set</strong>: 100-500 שאלות אמיתיות עם תשובות צפויות או rubric לציון. מכניסים גם את הלא נעימות: עמומות, מחוץ ל-scope, עוינות.</p>
<p>השני הוא ה-<strong>graders</strong>. איפה שאפשר, משתמשים ב-exact match או בבדיקת JSON schema. לתשובות פתוחות משתמשים ב-<strong>LLM-as-judge</strong>, מודל אחר שנותן ציון לפי rubric קשיח. גם שופט יכול לטעות, אז קודם משווים אותו לתיוג אנושי, ומכוונים להסכמה של 85%+.</p>
<p>השלישי הוא <strong>שער ב-CI</strong>. כל שינוי ב-prompt, במודל או ב-retrieval מריץ את הסוויטה, וירידה בציון חוסמת את ה-merge. בקובץ הזה, הסתכל על שתי השורות האחרונות:</p>
<pre># evals.yaml - run on every PR that touches prompts/
suite: support-answers
dataset: evals/golden_v7.jsonl      # 320 cases
graders:
  - type: json_schema
  - type: llm_judge
    rubric: evals/rubric_grounded.md
    judge_model: large-model
gate:
  min_score: 0.86
  max_regression: 0.02</pre>
<p><code>min_score</code> הוא הרצפה. <code>max_regression</code> תופס משהו אחר: שינוי שעדיין מעל הרצפה, אבל גרוע יותר מאתמול.</p>
<p>Golden set לא יכול לחזות הכל, אז עוקבים גם אחרי <strong>מדדים online</strong>: אגודל למעלה או למטה, כמה פעמים משתמשים מבקשים נציג אנושי, כמה הם עורכים את התשובה, שיעור "אין תשובה", והעלות וה-latency של כל בקשה.</p>
<blockquote>💡 מהשטח: צוותים שמשחררים פיצ'רי AI אמינים מתייחסים ל-dataset של ה-evals כנכס של המוצר: כל כשל בפרודקשן הופך ל-case חדש. אחרי כמה חודשים ה-golden set מקודד את הביזנס יותר טוב מכל spec.</blockquote>
<p>האיכות נמדדת. נשארו שלושה דברים שהמשתמשים ומחלקת הכספים ישימו לב אליהם קודם: בטיחות, מהירות ומחיר.</p>`
      }
    },
    {
      h: { en: "Safe, fast and affordable: guardrails, latency and the bill", he: "בטוח, מהיר ובמחיר סביר: guardrails, latency והחשבון" },
      body: {
        en: `<p><strong>Guardrails</strong> start from one assumption: everything the model reads is untrusted, including retrieved documents and tool results. Screen for prompt injection, and validate the output against a schema. Give tools the least privilege, read-only by default and limited to the user's tenant. Irreversible actions (payments, deletes, emails to customers) wait for a person. The attacks behind these rules are in <a href="#/lesson/pr-owasp-api-llm">OWASP for APIs and LLMs</a>.</p>
<p><strong>Latency</strong> is mostly a matter of feeling. Users notice the <em>time to first token</em> (TTFT), not the total time, so stream the answer over SSE. Keep the beginning of the prompt stable, so that <strong>prompt caching</strong> can work. The part that's served from the cache is often 50-90% cheaper and also faster. For questions that repeat, a <strong>semantic cache</strong> returns a stored answer when a new question is close enough, with an embedding similarity above ~0.95.</p>
<p><strong>Cost</strong> is a multiplication, so do it before finance does. The prices here are an example. Look at which line is the biggest, and why:</p>
<pre>requests/day        = 200,000
input tokens/req    = 3,000  (system + 5 chunks + history)
output tokens/req   = 300
price (example)     = $3 / 1M input, $15 / 1M output

input  = 200k * 3,000 = 600M tok  -&gt; $1,800/day
output = 200k * 300   =  60M tok  -&gt;   $900/day
total ~ $2,700/day ~ $81k/month

with 70% prompt-cache hits on input (90% off):
input ~ $1,800 * (0.3 + 0.7*0.1) = $666/day
total ~ $666 + $900 = $1,566/day
route 60% easy queries to a model 10x cheaper:
$1,566 * (0.4 + 0.6*0.1) ~ $720/day ~ $22k/month</pre>
<p>The input costs twice as much as the output, although each input token is five times cheaper, because five chunks and the history travel with every question. So the first saving is on the input, with the cache. The second is <strong>model routing</strong>: a small, fast model for classification and easy questions, and the large one for the hard ones. Together they take the bill from about $81k to about $22k a month, with the same users.</p>
<p>Routing also gives you a <strong>fallback</strong>. Put a second provider behind the same interface, and an outage or a rate limit becomes a slower answer instead of an error (see <a href="#/lesson/pr-third-party-deps">third-party dependencies</a>).</p>
<blockquote>⚠️ Production tip: put a per-tenant and per-user token budget in the gateway. One runaway agent loop or one abusive user can burn a month's budget in an afternoon (OWASP LLM "unbounded consumption").</blockquote>
<p>With numbers like these, someone will ask: why pay per token at all, why not run the model ourselves?</p>`,
        he: `<p><strong>Guardrails</strong> מתחילים מהנחה אחת: כל מה שהמודל קורא הוא לא אמין, כולל מסמכים שנשלפו ותוצאות של tools. סורקים prompt injection, ובודקים את הפלט מול schema. נותנים ל-tools מינימום הרשאות, read-only כברירת מחדל ומוגבל ל-tenant של המשתמש. פעולות בלתי הפיכות (תשלומים, מחיקות, מיילים ללקוחות) מחכות לבן אדם. המתקפות שמאחורי הכללים האלה נמצאות ב-<a href="#/lesson/pr-owasp-api-llm">OWASP ל-APIs ול-LLMs</a>.</p>
<p><strong>Latency</strong> הוא בעיקר עניין של תחושה. משתמשים מרגישים את <em>הזמן עד ה-token הראשון</em> (TTFT), לא את הזמן הכולל, אז עושים streaming לתשובה ב-SSE. שומרים על התחלה קבועה של ה-prompt, כדי ש-<strong>prompt caching</strong> יוכל לעבוד. החלק שמוגש מה-cache הוא לרוב זול ב-50-90% וגם מהיר יותר. לשאלות שחוזרות, <strong>semantic cache</strong> מחזיר תשובה שמורה כשהשאלה החדשה מספיק קרובה, עם דמיון embedding מעל ~0.95.</p>
<p><strong>עלות</strong> היא פעולת כפל, אז עשה אותה לפני שמחלקת הכספים תעשה. המחירים כאן הם דוגמה. הסתכל איזו שורה הכי גדולה, ולמה:</p>
<pre>requests/day        = 200,000
input tokens/req    = 3,000  (system + 5 chunks + history)
output tokens/req   = 300
price (example)     = $3 / 1M input, $15 / 1M output

input  = 200k * 3,000 = 600M tok  -&gt; $1,800/day
output = 200k * 300   =  60M tok  -&gt;   $900/day
total ~ $2,700/day ~ $81k/month

with 70% prompt-cache hits on input (90% off):
input ~ $1,800 * (0.3 + 0.7*0.1) = $666/day
total ~ $666 + $900 = $1,566/day
route 60% easy queries to a model 10x cheaper:
$1,566 * (0.4 + 0.6*0.1) ~ $720/day ~ $22k/month</pre>
<p>ה-input עולה פי שניים מה-output, למרות שכל token של input זול פי חמישה, כי חמישה chunks וההיסטוריה נוסעים עם כל שאלה. לכן החיסכון הראשון הוא על ה-input, עם ה-cache. השני הוא <strong>model routing</strong>: מודל קטן ומהיר ל-classification ולשאלות קלות, והגדול לקשות. ביחד הם מורידים את החשבון מ-$81k בערך ל-$22k בערך בחודש, עם אותם משתמשים.</p>
<p>ה-routing נותן גם <strong>fallback</strong>. שמים ספק שני מאחורי אותו interface, ואז תקלה או rate limit הופכים לתשובה איטית יותר במקום לשגיאה (ראה <a href="#/lesson/pr-third-party-deps">תלות בצד שלישי</a>).</p>
<blockquote>⚠️ טיפ לפרודקשן: שים תקציב tokens לכל tenant ולכל משתמש ב-gateway. לולאה אחת של agent שיצא משליטה או משתמש אחד שמנצל לרעה יכולים לשרוף תקציב של חודש בצהריים אחד (OWASP LLM "unbounded consumption").</blockquote>
<p>עם מספרים כאלה מישהו ישאל: למה בכלל לשלם לפי token, ולמה לא להריץ את המודל בעצמנו?</p>`
      }
    },
    {
      h: { en: "Who runs the model, what you record, and what you must not", he: "מי מריץ את המודל, מה רושמים, ומה אסור לרשום" },
      body: {
        en: `<p>Here are the two options side by side. The cost row decides more projects than the quality row:</p>
<table>
<tr><th></th><th>Hosted API</th><th>Self-hosted (vLLM on GPUs)</th></tr>
<tr><td>Time to start</td><td>Minutes</td><td>Weeks (capacity, drivers, autoscaling)</td></tr>
<tr><td>Cost shape</td><td>Per token, scales to zero</td><td>Per GPU-hour, cheap only at high steady utilization</td></tr>
<tr><td>Quality</td><td>Frontier models</td><td>Open-weight models, usually a step behind</td></tr>
<tr><td>Data control</td><td>Contract + region + zero-retention options</td><td>Full, stays in your VPC</td></tr>
<tr><td>Ops burden</td><td>Rate limits, provider outages</td><td>GPU scarcity, batching, upgrades, on-call</td></tr>
</table>
<p>An API costs nothing when nobody asks. A GPU costs the same when it's idle. With continuous batching (vLLM), one modern GPU can produce thousands of tokens/second across many concurrent requests, so self-hosting pays off when the load is high and steady. Our assistant works in office hours and sleeps at night, so it starts with an API. What running it yourself involves is described in <a href="#/lesson/k8s-gpu-inference">GPU inference on Kubernetes</a>.</p>
<p>In both cases you need <strong>observability</strong>. Keep one trace per user request, with a span for the retrieval, for each model call (model, prompt version, input and output tokens, TTFT, cost), for each tool call, and for each guardrail decision. Once a week, run the evals on a sample of live traffic, and you'll see quality drift before the customers report it.</p>
<p>Those traces hold what people typed, and that brings us to <strong>privacy</strong>. Redact PII before it reaches prompts and logs. Choose a provider with zero data retention and the right region. Never put secrets in a prompt. And remember that an embedding of personal data is personal data too, so a deletion request must also reach the vector index.</p>
<p>So this is the design that you bring back, in one breath: RAG with tenant filters inside the query, a reranker, a golden set that guards every merge, read-only tools, streaming, prompt caching, a router with a second provider, a token budget per tenant, and a trace for every request. The model itself is one line in it.</p>
<p>What to remember: treat the LLM as an unreliable, slow and expensive dependency, and climb only as high as evals prove. To see the whole trip of one question, open <a href="#/lesson/flow-llm-request">the path of an LLM request</a>. To go deeper into retrieval, read <a href="#/lesson/ai-rag-deep">RAG in depth</a>.</p>`,
        he: `<p>הנה שתי האפשרויות זו לצד זו. שורת העלות מכריעה יותר פרויקטים משורת האיכות:</p>
<table>
<tr><th></th><th>API מנוהל</th><th>Self-hosted (vLLM על GPUs)</th></tr>
<tr><td>זמן התחלה</td><td>דקות</td><td>שבועות (capacity, drivers, autoscaling)</td></tr>
<tr><td>מבנה עלות</td><td>לפי token, יורד לאפס</td><td>לפי GPU-hour, זול רק בניצולת גבוהה ויציבה</td></tr>
<tr><td>איכות</td><td>מודלי frontier</td><td>מודלי open-weight, בדרך כלל צעד מאחור</td></tr>
<tr><td>שליטה במידע</td><td>חוזה + region + אפשרויות zero-retention</td><td>מלאה, נשאר ב-VPC שלך</td></tr>
<tr><td>עומס תפעולי</td><td>Rate limits, תקלות של הספק</td><td>מחסור ב-GPU, batching, שדרוגים, on-call</td></tr>
</table>
<p>API לא עולה כלום כשאף אחד לא שואל. GPU עולה אותו דבר גם כשהוא בטל. עם continuous batching (vLLM), GPU מודרני אחד יכול להפיק אלפי tokens בשנייה על פני הרבה בקשות במקביל, אז self-hosting משתלם כשהעומס גבוה ויציב. העוזר שלנו עובד בשעות המשרד וישן בלילה, אז הוא מתחיל עם API. מה צריך כדי להריץ לבד מתואר ב-<a href="#/lesson/k8s-gpu-inference">GPU inference על Kubernetes</a>.</p>
<p>בשני המקרים צריך <strong>observability</strong>. שומרים trace אחד לכל בקשת משתמש, עם span ל-retrieval, לכל קריאה למודל (מודל, גרסת prompt, tokens של input ושל output, TTFT, עלות), לכל קריאת tool, ולכל החלטה של guardrail. פעם בשבוע מריצים את ה-evals על דגימה מה-traffic החי, ורואים ירידה באיכות לפני שהלקוחות מדווחים עליה.</p>
<p>ב-traces האלה יש מה שאנשים הקלידו, וזה מביא אותנו ל<strong>פרטיות</strong>. מסירים PII לפני שהוא מגיע ל-prompts ול-logs. בוחרים ספק עם zero data retention וב-region הנכון. אף פעם לא שמים secrets ב-prompt. וזוכרים ש-embedding של מידע אישי הוא מידע אישי בעצמו, אז בקשת מחיקה חייבת להגיע גם ל-vector index.</p>
<p>אז זה התכנון שאתה חוזר איתו, בנשימה אחת: RAG עם פילטרים של tenant בתוך ה-query, reranker, golden set ששומר על כל merge, tools לקריאה בלבד, streaming, prompt caching, router עם ספק שני, תקציב tokens לכל tenant, ו-trace לכל בקשה. המודל עצמו הוא שורה אחת בתוכו.</p>
<p>מה לזכור: מתייחסים ל-LLM כמו ל-dependency לא אמין, איטי ויקר, ועולים בסולם רק כמה שה-evals מוכיחים. כדי לראות את כל המסע של שאלה אחת, פתח את <a href="#/lesson/flow-llm-request">הדרך של בקשת LLM</a>. כדי להעמיק ב-retrieval, קרא את <a href="#/lesson/ai-rag-deep">RAG לעומק</a>.</p>`
      }
    }
  ],
  diagram: `user -> gateway (auth, tenant, token budget, rate limit)
          |
          v
   input guardrails (PII redact, injection screen)
          |
          v
   retrieval: hybrid search (vector + BM25, tenant filter)
          |  top 50
          v
   reranker -> top 5 chunks
          |
          v
   router --easy--> small model --+
          \\--hard--> large model --+--> output guardrails
                                    |    (schema, policy)
                                    v
                           stream tokens (SSE) -> user
   every hop -> trace: tokens, cost, TTFT, chunk ids
   nightly   -> evals on golden set + live sample`,
  handsOn: [
    { cmd: "python -c \"import tiktoken;e=tiktoken.get_encoding('cl100k_base');print(len(e.encode(open('prompt.txt').read())))\"", what: { en: "Count the tokens in your real prompt before estimating cost. Most teams underestimate input size by 2-3x once history and chunks are added.", he: "סופרים tokens ב-prompt האמיתי שלך לפני שמעריכים עלות. רוב הצוותים מעריכים בחסר את גודל ה-input פי 2-3 אחרי שמוסיפים history ו-chunks." } },
    { cmd: "psql -c \"CREATE EXTENSION IF NOT EXISTS vector; CREATE INDEX ON doc_chunks USING hnsw (embedding vector_cosine_ops);\"", what: { en: "Enable pgvector and add an HNSW index: often all the vector database you need below tens of millions of chunks.", he: "מפעילים pgvector ומוסיפים HNSW index: לרוב זה כל ה-vector database שצריך מתחת לעשרות מיליוני chunks." } },
    { cmd: "curl -N https://api.example.com/v1/chat -H 'Accept: text/event-stream' -d '{\"q\":\"reset password\",\"stream\":true}'", what: { en: "Watch a streamed answer arrive token by token (-N disables buffering). Measure TTFT, not just total time.", he: "רואים תשובה ב-streaming מגיעה token אחרי token (-N מבטל buffering). מודדים TTFT, לא רק זמן כולל." } },
    { cmd: "vllm serve meta-llama/Llama-3.1-8B-Instruct --max-num-seqs 128", what: { en: "Serve an open-weight model with continuous batching on your own GPU, behind an OpenAI-compatible API.", he: "מגישים מודל open-weight עם continuous batching על GPU משלך, מאחורי API תואם OpenAI." } }
  ],
  mnemonic: {
    en: "LADDER, then PROVE, FENCE, BUDGET: climb only as high as needed, prove it with evals, fence it with guardrails, budget tokens like latency.",
    he: "סולם, אז להוכיח, לגדר, לתקצב: עולים רק כמה שצריך, מוכיחים עם evals, מגדרים עם guardrails, ומתקצבים tokens כמו latency."
  },
  pitfalls: [
    { en: "Fine-tuning to teach facts. Facts change and fine-tuned facts can't be cited or updated quickly; use RAG for knowledge and fine-tuning only for behavior and format.", he: "Fine-tuning כדי ללמד עובדות. עובדות משתנות, ואי אפשר לצטט או לעדכן מהר עובדות שנכנסו ב-fine-tuning; משתמשים ב-RAG לידע וב-fine-tuning רק להתנהגות ולפורמט." },
    { en: "Shipping prompt changes without evals. 'It looked good on my three examples' is how regressions reach production; gate prompt PRs on a golden set.", he: "לשחרר שינויי prompt בלי evals. 'זה נראה טוב על שלוש הדוגמאות שלי' זו הדרך שבה רגרסיות מגיעות לפרודקשן; חוסמים PRs של prompts על golden set." },
    { en: "Filtering tenant data after retrieval. If tenant B's chunk entered the prompt, it can leak in the answer even if you hide the citation; filter inside the vector query.", he: "לסנן מידע של tenant אחרי ה-retrieval. אם chunk של tenant B נכנס ל-prompt, הוא יכול לדלוף בתשובה גם אם מסתירים את הציטוט; מסננים בתוך ה-vector query." }
  ],
  interview: [
    {
      q: { en: "Design a support assistant that answers from 2M internal documents for 500 enterprise tenants. What are your key decisions?", he: "תכנן עוזר תמיכה שעונה מתוך 2M מסמכים פנימיים עבור 500 tenants ארגוניים. מה ההחלטות המרכזיות שלך?" },
      a: { en: "RAG, not fine-tuning, because knowledge changes and must be tenant-scoped. Ingestion via CDC with structure-aware chunking and a stored embedding model version. Hybrid retrieval with tenant and ACL filters inside the query, then a reranker. Structured output with citations. Evals: a golden set per major tenant segment, regression gate in CI, online thumbs and escalation rate. Guardrails: injection screening on retrieved text, read-only tools. Cost: prompt caching on the stable system prefix, routing easy questions to a small model, per-tenant token budgets. Observability: a trace per request with chunk IDs, tokens and cost. Privacy: zero-retention provider in the right region, deletion propagates to the index.", he: "RAG ולא fine-tuning, כי הידע משתנה וחייב להיות מוגבל ל-tenant. Ingestion דרך CDC עם chunking שמכבד מבנה ושמירת גרסת מודל ה-embedding. Hybrid retrieval עם פילטרים של tenant ו-ACL בתוך ה-query, ואחריו reranker. Structured output עם ציטוטים. Evals: golden set לכל סגמנט מרכזי של tenants, gate של רגרסיה ב-CI, ואגודלים ושיעור העברה לנציג online. Guardrails: סריקת injection על טקסט שנשלף, tools ב-read-only. עלות: prompt caching על ה-prefix היציב, ניתוב שאלות קלות למודל קטן, תקציב tokens לכל tenant. Observability: trace לכל בקשה עם chunk IDs, tokens ועלות. פרטיות: ספק עם zero-retention ב-region הנכון, ומחיקה שמגיעה גם ל-index." }
    },
    {
      q: { en: "Answers got worse after a model upgrade. How do you find out why and protect against it next time?", he: "התשובות נהיו גרועות יותר אחרי שדרוג מודל. איך תבין למה ואיך תגן מפני זה בפעם הבאה?" },
      a: { en: "Re-run the golden set on both models and diff per category to localize the drop. Check whether retrieval changed (same chunk IDs?) to separate retrieval from generation. Look at format failures (schema validation rate) since new models often change verbosity. Fix with prompt adjustments or keep the old model pinned. Next time: pin model versions explicitly, run the eval suite as a gate on any model change, canary the new model on a slice of traffic with online metrics, and keep a fallback route to the previous model.", he: "מריצים את ה-golden set על שני המודלים ועושים diff לפי קטגוריה כדי למקם את הירידה. בודקים אם ה-retrieval השתנה (אותם chunk IDs?) כדי להפריד בין retrieval ל-generation. בודקים כשלי פורמט (שיעור ה-schema validation), כי מודלים חדשים משנים הרבה פעמים את אורך התשובה. מתקנים עם התאמות prompt או נשארים עם המודל הישן מקובע. בפעם הבאה: מקבעים גרסאות מודל במפורש, מריצים את סוויטת ה-evals כ-gate על כל החלפת מודל, עושים canary למודל החדש על חלק מה-traffic עם מדדים online, ושומרים route של fallback למודל הקודם." }
    }
  ],
  quiz: [
    {
      q: { en: "Your assistant doesn't know the company's new refund policy. What's the right fix?", he: "העוזר שלך לא מכיר את מדיניות ההחזרים החדשה של החברה. מה התיקון הנכון?" },
      options: [
        { en: "Fine-tune the model on the policy", he: "לעשות fine-tune למודל על המדיניות" },
        { en: "Retrieve the policy document at query time (RAG)", he: "לשלוף את מסמך המדיניות בזמן ה-query (RAG)" },
        { en: "Switch to a bigger model", he: "לעבור למודל גדול יותר" },
        { en: "Increase the temperature", he: "להעלות את ה-temperature" }
      ],
      answer: 1,
      explain: { en: "Fine-tuning teaches behavior, not facts. Knowledge that changes belongs in retrieval, where it can be updated instantly and cited.", he: "Fine-tuning מלמד התנהגות, לא עובדות. ידע שמשתנה שייך ל-retrieval, שם אפשר לעדכן אותו מיד ולצטט אותו." }
    },
    {
      q: { en: "Where must tenant filtering happen in a multi-tenant RAG system?", he: "איפה חייב לקרות הסינון לפי tenant במערכת RAG מרובת tenants?" },
      options: [
        { en: "In the UI, by hiding other tenants' citations", he: "ב-UI, ע\"י הסתרת ציטוטים של tenants אחרים" },
        { en: "After generation, by checking the answer", he: "אחרי ה-generation, ע\"י בדיקת התשובה" },
        { en: "Inside the retrieval query, before anything reaches the prompt", he: "בתוך ה-retrieval query, לפני שמשהו מגיע ל-prompt" },
        { en: "Only in the system prompt instructions", he: "רק בהוראות של ה-system prompt" }
      ],
      answer: 2,
      explain: { en: "Once another tenant's text is in the prompt, it can leak into the answer. Filter in the query itself, like row-level security.", he: "ברגע שטקסט של tenant אחר נמצא ב-prompt, הוא יכול לדלוף לתשובה. מסננים ב-query עצמו, כמו row-level security." }
    },
    {
      q: { en: "Which metric best reflects how fast a streamed chat answer feels?", he: "איזה מדד הכי משקף כמה מהירה מרגישה תשובת צ'אט ב-streaming?" },
      options: [
        { en: "Total generation time", he: "זמן ה-generation הכולל" },
        { en: "Time to first token (TTFT)", he: "הזמן עד ה-token הראשון (TTFT)" },
        { en: "Tokens per request", he: "Tokens לבקשה" },
        { en: "GPU utilization", he: "ניצולת ה-GPU" }
      ],
      answer: 1,
      explain: { en: "With streaming, the user starts reading at the first token; TTFT dominates perceived speed.", he: "עם streaming המשתמש מתחיל לקרוא מה-token הראשון; TTFT קובע את תחושת המהירות." }
    },
    {
      q: { en: "What's the main purpose of a golden set?", he: "מה המטרה העיקרית של golden set?" },
      options: [
        { en: "Training data for fine-tuning", he: "Training data ל-fine-tuning" },
        { en: "A fixed suite of real cases to catch quality regressions on every change", he: "סוויטה קבועה של מקרים אמיתיים שתופסת רגרסיות באיכות בכל שינוי" },
        { en: "A cache of popular answers", he: "Cache של תשובות פופולריות" },
        { en: "A list of banned words", he: "רשימת מילים אסורות" }
      ],
      answer: 1,
      explain: { en: "The golden set is the eval suite: real questions with expected answers or rubrics, run on every prompt, model or retrieval change.", he: "ה-golden set הוא סוויטת ה-evals: שאלות אמיתיות עם תשובות צפויות או rubrics, שרצה על כל שינוי ב-prompt, מודל או retrieval." }
    }
  ],
  related: ["flow-llm-request", "pr-owasp-api-llm", "ai-agent-infra-mcp", "k8s-gpu-inference", "pr-third-party-deps", "pr-db-landscape", "pr-privacy", "pr-tenant-isolation-deep"]
});

INFRA.lessons.push({
  id: "pr-data-modeling",
  track: "principal",
  order: 123,
  icon: "🧩",
  level: 3,
  minutes: 18,
  title: { en: "Data Modeling & Schema Design: From Access Patterns to Online Migrations", he: "Data modeling ותכנון schema: מ-access patterns ועד מיגרציות online" },
  tldr: {
    en: "Model from the questions the system must answer, normalize by default, denormalize on purpose, index for real queries, keep history explicitly, and evolve the schema with expand/contract so you never need downtime.",
    he: "ממדלים לפי השאלות שהמערכת צריכה לענות עליהן, עושים normalization כברירת מחדל ו-denormalization בכוונה, בונים indexes ל-queries אמיתיים, שומרים היסטוריה במפורש, ומשנים schema עם expand/contract כדי שלא יהיה צורך ב-downtime."
  },
  intro: {
    en: `<p>You're building an order system. On the whiteboard there are three neat boxes, Customer, Order and Product, with lines between them. Everybody agrees, somebody writes the <code>CREATE TABLE</code> statements, and it works. A year later the most popular page joins five tables, support asks which plan a customer had in March and nobody can tell, and a column with a bad name can't be renamed because "the table is too big to touch".</p>
<p>None of that was visible on the whiteboard, because it showed what exists and not what people will ask. In this lesson you'll model from the questions: which tables and keys they lead to, how to keep history, what changes in DynamoDB and MongoDB, and how to change a schema while the system is running.</p>`,
    he: `<p>אתה בונה מערכת הזמנות. על הלוח יש שלוש קופסאות מסודרות, לקוח, הזמנה ומוצר, וקווים ביניהן. כולם מסכימים, מישהו כותב את פקודות ה-<code>CREATE TABLE</code>, וזה עובד. שנה אחר כך הדף הכי פופולרי עושה join של חמש טבלאות, התמיכה שואלת באיזו תוכנית היה לקוח במרץ ואף אחד לא יודע, ועמודה עם שם גרוע נשארת ככה כי "הטבלה גדולה מכדי לגעת בה".</p>
<p>שום דבר מזה לא נראה על הלוח, כי הלוח הראה מה קיים ולא מה ישאלו. בשיעור הזה תמדל מתוך השאלות: לאילו טבלאות ו-keys הן מובילות, איך שומרים היסטוריה, מה משתנה ב-DynamoDB וב-MongoDB, ואיך משנים schema בזמן שהמערכת רצה.</p>`
  },
  analogy: {
    en: "A schema is the layout of a warehouse. Normalization is storing each product on exactly one shelf, so a price change happens in one place. Denormalization is keeping a pre-packed box of the 20 best sellers by the door because 80% of orders want exactly that. Indexes are the aisle signs. And you never rebuild the warehouse overnight: you open the new aisle first, move stock gradually, then close the old one (expand/contract).",
    he: "Schema זה תכנון של מחסן. Normalization זה לשים כל מוצר על מדף אחד בדיוק, כך ששינוי מחיר קורה במקום אחד. Denormalization זה להחזיק ליד הדלת קופסה ארוזה מראש של 20 המוצרים הנמכרים, כי 80% מההזמנות רוצות בדיוק את זה. Indexes הם השלטים במעברים. ואף פעם לא בונים את המחסן מחדש בלילה אחד: פותחים קודם את המעבר החדש, מעבירים סחורה בהדרגה, ורק אז סוגרים את הישן (expand/contract)."
  },
  sections: [
    {
      h: { en: "Start from the questions, not from the boxes", he: "מתחילים מהשאלות, לא מהקופסאות" },
      body: {
        en: `<p>Before you draw a table, write down the questions the system has to answer. Who reads what, how often, with which filters, in what order, and what must be consistent together. These are the <strong>access patterns</strong>, and they decide your keys, your indexes, and even whether a relational database or a key-value store fits.</p>
<p>Here is the list for our order system. Look at the frequencies, because they aren't equal, and at the last row, which has a different shape from the others:</p>
<table>
<tr><th>#</th><th>Access pattern</th><th>Freq</th><th>Shape</th></tr>
<tr><td>1</td><td>Get order by id</td><td>5k/s</td><td>point read</td></tr>
<tr><td>2</td><td>List a customer's orders, newest first</td><td>800/s</td><td>range, paginated</td></tr>
<tr><td>3</td><td>Orders by status for ops dashboard</td><td>20/s</td><td>filter + sort</td></tr>
<tr><td>4</td><td>Revenue per day per region</td><td>hourly</td><td>aggregate (OLAP)</td></tr>
</table>
<p>With the list in hand, <strong>normalize by default</strong>: each fact lives in one place. This is roughly what's called third normal form (3NF). There are no repeating groups (1NF), every column depends on the whole key (2NF), and no column depends on another column that isn't a key (3NF). When a customer changes an email, one row changes.</p>
<p>Then <strong>denormalize on purpose</strong>, where a hot read pays for it. A copy has a price, so write down who keeps it in sync: a trigger, the application code, or an event consumer.</p>
<p>The normalized core looks like this. Compare the index at the end with row 2 of the list:</p>
<pre>-- normalized core
CREATE TABLE customers (
  id          bigint PRIMARY KEY,
  tenant_id   bigint NOT NULL,
  email       text   NOT NULL,
  UNIQUE (tenant_id, email)
);
CREATE TABLE orders (
  id          bigint PRIMARY KEY,
  tenant_id   bigint NOT NULL,
  customer_id bigint NOT NULL REFERENCES customers(id),
  status      text   NOT NULL,
  total_cents bigint NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now()
);
-- index driven by access pattern #2
CREATE INDEX orders_by_customer
  ON orders (tenant_id, customer_id, created_at DESC);</pre>
<p>The index has the filter first (tenant, customer) and the sort order last (<code>created_at DESC</code>). The database walks straight to the customer's newest order and reads on from there, with no sorting. The question wrote the index.</p>
<blockquote>💡 Real world: pattern #4 (aggregates over all orders) is the one that kills OLTP databases. Don't index your way out of it; stream changes to a warehouse or OLAP store (link <code>pr-db-landscape</code>).</blockquote>
<p>A few columns in this code were chosen without any explanation: a number as the key, a <code>UNIQUE</code> pair, <code>tenant_id</code> everywhere. Why?</p>`,
        he: `<p>לפני שמציירים טבלה, כותבים את השאלות שהמערכת צריכה לענות עליהן. מי קורא מה, באיזו תדירות, עם אילו פילטרים, באיזה סדר, ומה חייב להיות עקבי יחד. אלה ה-<strong>access patterns</strong>, והם קובעים את ה-keys, את ה-indexes, ואפילו אם מתאים database רלציוני או key-value store.</p>
<p>הנה הרשימה של מערכת ההזמנות שלנו. הסתכל על התדירויות, כי הן לא שוות, ועל השורה האחרונה, שהצורה שלה שונה מהאחרות:</p>
<table>
<tr><th>#</th><th>Access pattern</th><th>תדירות</th><th>צורה</th></tr>
<tr><td>1</td><td>הזמנה לפי id</td><td>5k/s</td><td>point read</td></tr>
<tr><td>2</td><td>ההזמנות של לקוח, מהחדשה לישנה</td><td>800/s</td><td>range, עם pagination</td></tr>
<tr><td>3</td><td>הזמנות לפי סטטוס לדשבורד של ops</td><td>20/s</td><td>filter + sort</td></tr>
<tr><td>4</td><td>הכנסות ליום לכל region</td><td>כל שעה</td><td>aggregate (OLAP)</td></tr>
</table>
<p>עם הרשימה ביד, <strong>עושים normalization כברירת מחדל</strong>: כל עובדה גרה במקום אחד. זה בערך מה שנקרא third normal form (3NF). אין קבוצות חוזרות (1NF), כל עמודה תלויה בכל ה-key (2NF), ואף עמודה לא תלויה בעמודה אחרת שאינה key (3NF). כשלקוח מחליף מייל, משתנה שורה אחת.</p>
<p>אחר כך <strong>עושים denormalization בכוונה</strong>, איפה שקריאה חמה מצדיקה את זה. לעותק יש מחיר, אז כותבים מי שומר עליו מסונכרן: trigger, קוד האפליקציה, או event consumer.</p>
<p>הליבה המנורמלת נראית ככה. השווה את ה-index שבסוף לשורה 2 ברשימה:</p>
<pre>-- normalized core
CREATE TABLE customers (
  id          bigint PRIMARY KEY,
  tenant_id   bigint NOT NULL,
  email       text   NOT NULL,
  UNIQUE (tenant_id, email)
);
CREATE TABLE orders (
  id          bigint PRIMARY KEY,
  tenant_id   bigint NOT NULL,
  customer_id bigint NOT NULL REFERENCES customers(id),
  status      text   NOT NULL,
  total_cents bigint NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now()
);
-- index driven by access pattern #2
CREATE INDEX orders_by_customer
  ON orders (tenant_id, customer_id, created_at DESC);</pre>
<p>ב-index הפילטר בא קודם (tenant ולקוח), וסדר המיון בסוף (<code>created_at DESC</code>). ה-database הולך ישר להזמנה החדשה ביותר של הלקוח וקורא משם הלאה, בלי מיון. השאלה כתבה את ה-index.</p>
<blockquote>💡 מהשטח: pattern #4 (aggregates על כל ההזמנות) הוא זה שהורג databases של OLTP. לא פותרים אותו עם עוד indexes; מזרימים את השינויים ל-warehouse או ל-OLAP store (ראה <code>pr-db-landscape</code>).</blockquote>
<p>כמה עמודות בקוד הזה נבחרו בלי שום הסבר: מספר בתור key, זוג עם <code>UNIQUE</code>, ו-<code>tenant_id</code> בכל מקום. למה?</p>`
      }
    },
    {
      h: { en: "Keys, relationships, JSON columns and tenants", he: "Keys, קשרים, עמודות JSON ו-tenants" },
      body: {
        en: `<p><strong>The primary key is a number with no meaning</strong>, called a surrogate key: a bigint or a UUIDv7 (see <a href="#/lesson/pr-ids-pagination">IDs and pagination</a>). It's tempting to use the email. But emails, SKUs and tax IDs change, and a primary key that other tables point to shouldn't. The natural rule, "one email per tenant", is kept by a separate <code>UNIQUE</code> constraint.</p>
<p><strong>Many-to-many needs a table of its own.</strong> An order has many products, and a product is in many orders, so there's a join table with its own columns: <code>order_items(order_id, product_id, qty, unit_price_cents)</code>. The price is copied there at the moment of purchase. That isn't duplication. It's history, because tomorrow's price shouldn't change yesterday's order.</p>
<p><strong>JSONB is for what you read as a whole.</strong> It suits sparse data without a fixed schema, such as payloads of integrations or custom fields per tenant. It's a bad home for anything that you often filter, join or aggregate, or that needs constraints. When one key in the JSON becomes hot, first index it, and then consider making it a real column. The second statement here is that first step:</p>
<pre>-- per-tenant custom fields: JSONB is fine here
ALTER TABLE customers
  ADD COLUMN attrs jsonb NOT NULL DEFAULT '{}';
-- one hot key queried a lot: index it explicitly
CREATE INDEX customers_tier
  ON customers ((attrs-&gt;&gt;'tier'));</pre>
<p><strong>In a multi-tenant system, <code>tenant_id</code> is in every table that a tenant owns</strong>, and it comes first in the composite indexes and in the unique constraints. Row-level security (RLS) in the database then enforces the separation, so that a forgotten <code>WHERE</code> doesn't leak another customer's data (see <a href="#/lesson/pr-tenant-isolation-deep">tenant isolation</a>).</p>
<p>And four designs to reject in review. EAV tables (<code>entity, attribute, value</code>) turn every query into a pivot. Polymorphic foreign keys (<code>commentable_type, commentable_id</code>) can't be enforced by the database. "God tables" have 150 nullable columns. And money stored as a float slowly loses cents.</p>
<p>All of these tables describe the present. Support asked about March.</p>`,
        he: `<p><strong>ה-primary key הוא מספר בלי משמעות</strong>, שנקרא surrogate key: bigint או UUIDv7 (ראה <a href="#/lesson/pr-ids-pagination">IDs ו-pagination</a>). מפתה להשתמש במייל. אבל מיילים, SKUs ומספרי עוסק משתנים, ו-primary key שטבלאות אחרות מצביעות עליו לא אמור להשתנות. על הכלל הטבעי, "מייל אחד לכל tenant", שומר constraint נפרד של <code>UNIQUE</code>.</p>
<p><strong>קשר many-to-many צריך טבלה משלו.</strong> בהזמנה יש הרבה מוצרים, ומוצר נמצא בהרבה הזמנות, אז יש join table עם עמודות משלה: <code>order_items(order_id, product_id, qty, unit_price_cents)</code>. המחיר מועתק לשם ברגע הרכישה. זו לא כפילות. זו היסטוריה, כי המחיר של מחר לא צריך לשנות את ההזמנה של אתמול.</p>
<p><strong>JSONB הוא למה שקוראים כשלם.</strong> הוא מתאים לנתונים דלילים בלי schema קבוע, כמו payloads של אינטגרציות או שדות מותאמים לכל tenant. הוא בית גרוע לכל מה שמסננים, עושים עליו join או aggregate לעתים קרובות, או שצריך constraints. כש-key אחד ב-JSON נהיה חם, קודם עושים לו index, ואז שוקלים להפוך אותו לעמודה אמיתית. הפקודה השנייה כאן היא הצעד הראשון הזה:</p>
<pre>-- per-tenant custom fields: JSONB is fine here
ALTER TABLE customers
  ADD COLUMN attrs jsonb NOT NULL DEFAULT '{}';
-- one hot key queried a lot: index it explicitly
CREATE INDEX customers_tier
  ON customers ((attrs-&gt;&gt;'tier'));</pre>
<p><strong>במערכת multi-tenant, <code>tenant_id</code> נמצא בכל טבלה ששייכת ל-tenant</strong>, והוא ראשון ב-indexes המורכבים וב-unique constraints. אחר כך row-level security (RLS) ב-database אוכף את ההפרדה, כדי ש-<code>WHERE</code> שנשכח לא ידליף מידע של לקוח אחר (ראה <a href="#/lesson/pr-tenant-isolation-deep">בידוד tenants</a>).</p>
<p>וארבעה תכנונים שדוחים ב-review. טבלאות EAV (<code>entity, attribute, value</code>) הופכות כל query ל-pivot. Polymorphic foreign keys (<code>commentable_type, commentable_id</code>) הם משהו שה-database לא יכול לאכוף. ב-"god tables" יש 150 עמודות nullable. וכסף שנשמר כ-float מאבד לאט אגורות.</p>
<p>כל הטבלאות האלה מתארות את ההווה. התמיכה שאלה על מרץ.</p>`
      }
    },
    {
      h: { en: "\"What was true in March?\": keeping history", he: "\"מה היה נכון במרץ?\": לשמור היסטוריה" },
      body: {
        en: `<p>Every business asks this question in the end, and an <code>UPDATE</code> destroys the answer. Decide in advance which kind of history you need. There are three, and each answers something else:</p>
<ul>
<li><strong>An audit table</strong> is an append-only log of changes: who, when, old value, new value. A trigger or the application writes it. It answers "who changed this?".</li>
<li><strong>SCD Type 2</strong> (slowly changing dimension) keeps every version of a row with the dates in which it was valid. It answers "which plan did the customer have on that date?".</li>
<li><strong>Event sourcing</strong> stores the events themselves as the source of truth. Use it where the history <em>is</em> the domain (see <a href="#/lesson/arch-event-driven">event-driven architecture</a>).</li>
</ul>
<p>Support needs the second one. In the table, look at <code>valid_to</code>, and then at how the query uses both dates:</p>
<pre>CREATE TABLE customer_plan_history (
  customer_id bigint NOT NULL,
  plan        text   NOT NULL,
  valid_from  timestamptz NOT NULL,
  valid_to    timestamptz,          -- NULL = current
  PRIMARY KEY (customer_id, valid_from)
);
-- plan on a given date
SELECT plan FROM customer_plan_history
WHERE customer_id = 42
  AND valid_from &lt;= '2026-03-03'
  AND (valid_to IS NULL OR valid_to &gt; '2026-03-03');</pre>
<p>A change of plan closes the old row and opens a new one, and nothing is overwritten. The row whose range contains March 3 is the answer. The end of the range is exclusive (<code>valid_to &gt;</code>), so at the moment of the change exactly one row matches.</p>
<blockquote>⚠️ Production tip: soft delete (<code>deleted_at</code>) looks free but leaks everywhere: every query, every unique constraint (use a partial index <code>WHERE deleted_at IS NULL</code>) and every privacy erasure request. Prefer moving deleted rows to an archive table, or hard delete plus an audit record.</blockquote>
<p>So far we've relied on one thing: any table can be joined with any other. What if the database can't join?</p>`,
        he: `<p>כל עסק שואל את השאלה הזו בסוף, ו-<code>UPDATE</code> משמיד את התשובה. מחליטים מראש איזה סוג של היסטוריה צריך. יש שלושה, וכל אחד עונה על משהו אחר:</p>
<ul>
<li><strong>Audit table</strong> היא log של שינויים שרק מוסיפים לו: מי, מתי, ערך ישן, ערך חדש. כותב אותה trigger או האפליקציה. היא עונה על "מי שינה את זה?".</li>
<li><strong>SCD Type 2</strong> (slowly changing dimension) שומר כל גרסה של שורה עם התאריכים שבהם היא הייתה בתוקף. הוא עונה על "באיזו תוכנית היה הלקוח בתאריך הזה?".</li>
<li><strong>Event sourcing</strong> שומר את האירועים עצמם כמקור האמת. משתמשים בו איפה שההיסטוריה <em>היא</em> הדומיין (ראה <a href="#/lesson/arch-event-driven">ארכיטקטורה מונעת אירועים</a>).</li>
</ul>
<p>התמיכה צריכה את השני. בטבלה, הסתכל על <code>valid_to</code>, ואחר כך על האופן שבו ה-query משתמש בשני התאריכים:</p>
<pre>CREATE TABLE customer_plan_history (
  customer_id bigint NOT NULL,
  plan        text   NOT NULL,
  valid_from  timestamptz NOT NULL,
  valid_to    timestamptz,          -- NULL = current
  PRIMARY KEY (customer_id, valid_from)
);
-- plan on a given date
SELECT plan FROM customer_plan_history
WHERE customer_id = 42
  AND valid_from &lt;= '2026-03-03'
  AND (valid_to IS NULL OR valid_to &gt; '2026-03-03');</pre>
<p>שינוי תוכנית סוגר את השורה הישנה ופותח חדשה, ושום דבר לא נדרס. השורה שהטווח שלה מכיל את 3 במרץ היא התשובה. סוף הטווח לא נכלל בו (<code>valid_to &gt;</code>), אז ברגע השינוי מתאימה בדיוק שורה אחת.</p>
<blockquote>⚠️ טיפ לפרודקשן: soft delete (<code>deleted_at</code>) נראה בחינם אבל דולף לכל מקום: לכל query, לכל unique constraint (צריך partial index עם <code>WHERE deleted_at IS NULL</code>) ולכל בקשת מחיקה לפי חוקי פרטיות. עדיף להעביר שורות שנמחקו לטבלת archive, או למחוק באמת ולשמור רשומת audit.</blockquote>
<p>עד עכשיו הסתמכנו על דבר אחד: אפשר לעשות join בין כל שתי טבלאות. מה אם ה-database לא יודע לעשות join?</p>`
      }
    },
    {
      h: { en: "Without joins: DynamoDB and MongoDB", he: "בלי joins: DynamoDB ו-MongoDB" },
      body: {
        en: `<p>In a key-value store the join happens before you write. You <strong>pre-join through the design of the keys</strong>, so that things that are read together sit together. In DynamoDB's single-table design, items of different types share one table. The partition key (PK) groups them, and the sort key (SK) orders them inside the group.</p>
<p>These are the same orders as before. Notice what shares the key <code>CUST#42</code>:</p>
<pre>PK            SK                      attrs
CUST#42       PROFILE                 email, tier
CUST#42       ORDER#2026-11-02#o81    total, status
CUST#42       ORDER#2026-11-09#o93    total, status
ORDER#o81     ITEM#MUG-1              qty, price
GSI1PK=STATUS#PENDING  GSI1SK=2026-11-09#o93</pre>
<p>The customer's profile and orders are neighbours, so one query reads them together. Because the date is part of the sort key, the orders are already in order. The last line belongs to a GSI, a second index with other keys, which exists only for the question about pending orders. Now each access pattern becomes one request:</p>
<table>
<tr><th>Access pattern</th><th>Query</th></tr>
<tr><td>Customer profile</td><td>GetItem PK=CUST#42, SK=PROFILE</td></tr>
<tr><td>Customer's orders, newest first</td><td>Query PK=CUST#42, SK begins_with ORDER#, ScanIndexForward=false</td></tr>
<tr><td>Order with items</td><td>Query PK=ORDER#o81</td></tr>
<tr><td>Pending orders by date</td><td>Query GSI1 PK=STATUS#PENDING</td></tr>
</table>
<p>It's fast at any size, and the price is flexibility. A new question may need a new GSI or a data migration. So it works when the patterns are known and stable. If they aren't, a relational database is the safer default.</p>
<p><strong>MongoDB</strong> asks a similar question: embed or reference? <em>Embed</em> what's read together and has a limited size, such as order lines inside an order. <em>Reference</em> what's shared, what grows without a limit, or what changes separately: the customer of many orders, the comments on a viral post. A document is limited to 16 MB, and an array that grows forever is the classic failure in production.</p>
<p>Whichever database you choose, the model you draw today will be wrong about something. The last skill is changing it.</p>`,
        he: `<p>ב-key-value store ה-join קורה לפני הכתיבה. <strong>עושים pre-join דרך תכנון ה-keys</strong>, כך שדברים שנקראים יחד יושבים יחד. ב-single-table design של DynamoDB, פריטים מסוגים שונים חולקים טבלה אחת. ה-partition key (PK) מקבץ אותם, וה-sort key (SK) ממיין אותם בתוך הקבוצה.</p>
<p>אלה אותן הזמנות כמו קודם. שים לב מה חולק את ה-key <code>CUST#42</code>:</p>
<pre>PK            SK                      attrs
CUST#42       PROFILE                 email, tier
CUST#42       ORDER#2026-11-02#o81    total, status
CUST#42       ORDER#2026-11-09#o93    total, status
ORDER#o81     ITEM#MUG-1              qty, price
GSI1PK=STATUS#PENDING  GSI1SK=2026-11-09#o93</pre>
<p>הפרופיל וההזמנות של הלקוח הם שכנים, אז query אחד קורא אותם יחד. התאריך הוא חלק מה-sort key, ולכן ההזמנות כבר ממוינות. השורה האחרונה שייכת ל-GSI, index שני עם keys אחרים, שקיים רק בשביל השאלה על הזמנות pending. עכשיו כל access pattern הופך לבקשה אחת:</p>
<table>
<tr><th>Access pattern</th><th>Query</th></tr>
<tr><td>פרופיל לקוח</td><td>GetItem PK=CUST#42, SK=PROFILE</td></tr>
<tr><td>ההזמנות של לקוח, מהחדשה לישנה</td><td>Query PK=CUST#42, SK begins_with ORDER#, ScanIndexForward=false</td></tr>
<tr><td>הזמנה עם הפריטים</td><td>Query PK=ORDER#o81</td></tr>
<tr><td>הזמנות pending לפי תאריך</td><td>Query GSI1 PK=STATUS#PENDING</td></tr>
</table>
<p>זה מהיר בכל גודל, והמחיר הוא גמישות. שאלה חדשה עלולה לדרוש GSI חדש או מיגרציית נתונים. לכן זה עובד כשה-patterns ידועים ויציבים. אם הם לא, database רלציוני הוא ברירת המחדל הבטוחה יותר.</p>
<p><strong>MongoDB</strong> שואל שאלה דומה: embed או reference? עושים <em>embed</em> למה שנקרא יחד והגודל שלו מוגבל, כמו שורות הזמנה בתוך הזמנה. עושים <em>reference</em> למה שמשותף, למה שגדל בלי גבול, או למה שמשתנה בנפרד: הלקוח של הרבה הזמנות, התגובות על פוסט ויראלי. מסמך מוגבל ל-16 MB, ומערך שגדל לנצח הוא הכשל הקלאסי בפרודקשן.</p>
<p>לא משנה איזה database תבחר, המודל שתצייר היום יטעה במשהו. המיומנות האחרונה היא לשנות אותו.</p>`
      }
    },
    {
      h: { en: "Changing the schema while it runs: expand and contract", he: "לשנות את ה-schema תוך כדי ריצה: expand ו-contract" },
      body: {
        en: `<p>During every deploy, the old and the new version of the application run side by side. If you rename <code>customers.name</code> to <code>full_name</code> in one step, the old pods still ask for <code>name</code> and crash. So each step has to work with <em>both</em> versions. You first add, then move, and remove only at the end. As you read the steps, check that at each point you could stop, or go back:</p>
<pre>1 EXPAND   ALTER TABLE customers ADD COLUMN full_name text;
2 DUAL     app v2 writes name AND full_name
3 BACKFILL UPDATE customers SET full_name = name
           WHERE full_name IS NULL AND id BETWEEN $1 AND $2;
           -- in batches of ~5k rows, throttled
4 READ     app v3 reads full_name (fallback to name)
5 VERIFY   SELECT count(*) WHERE full_name IS NULL -&gt; 0
6 CONTRACT app v4 stops writing name;
           later: ALTER TABLE customers DROP COLUMN name;</pre>
<p>The rename became six small steps over several releases, with no downtime. Dropping the column comes last, and it's the only step you can't undo.</p>
<p>The steps are safe for the application. A single <code>ALTER</code> can still hurt the database, through locks. On Postgres, create indexes with <code>CREATE INDEX CONCURRENTLY</code>, and add constraints as <code>NOT VALID</code> and then run <code>VALIDATE CONSTRAINT</code>. Set a short <code>lock_timeout</code>, so that a blocked ALTER fails quickly instead of making all the traffic wait behind it. On MySQL use online DDL, and for big tables gh-ost or pt-online-schema-change, which build a shadow table, replay the changes from the binlog or with triggers, and swap the tables at the end.</p>
<p>In review, ask four questions about every migration: which lock does it take, how big is the table, how do we go back, and does the old code still work?</p>
<blockquote>💡 Real world: most "the database went down during deploy" incidents are an innocent ALTER waiting for a lock while every new query queues behind it. <code>SET lock_timeout = '3s'</code> in the migration session turns an outage into a retried deploy step.</blockquote>
<p>Back to the three boxes on the whiteboard. The popular page became a query with an index made for it, March is a range in a history table, and the badly named column is a plan of six steps. What to remember: questions first, each fact once, copies on purpose, history explicit, and changes in two moves, expand and then contract.</p>
<p>Next, see how indexes really work in <a href="#/lesson/db-indexes">database indexes</a>, or go through real migrations step by step in <a href="#/lesson/staff-zero-downtime-migrations">zero-downtime migrations</a>.</p>`,
        he: `<p>בכל deploy, הגרסה הישנה והחדשה של האפליקציה רצות זו לצד זו. אם תשנה את <code>customers.name</code> ל-<code>full_name</code> בצעד אחד, ה-Pods הישנים עדיין יבקשו את <code>name</code> ויקרסו. לכן כל צעד חייב לעבוד עם <em>שתי</em> הגרסאות. קודם מוסיפים, אחר כך מעבירים, ורק בסוף מוחקים. כשאתה קורא את הצעדים, בדוק שבכל נקודה אפשר לעצור או לחזור אחורה:</p>
<pre>1 EXPAND   ALTER TABLE customers ADD COLUMN full_name text;
2 DUAL     app v2 writes name AND full_name
3 BACKFILL UPDATE customers SET full_name = name
           WHERE full_name IS NULL AND id BETWEEN $1 AND $2;
           -- in batches of ~5k rows, throttled
4 READ     app v3 reads full_name (fallback to name)
5 VERIFY   SELECT count(*) WHERE full_name IS NULL -&gt; 0
6 CONTRACT app v4 stops writing name;
           later: ALTER TABLE customers DROP COLUMN name;</pre>
<p>שינוי השם הפך לשישה צעדים קטנים על פני כמה releases, בלי downtime. מחיקת העמודה באה אחרונה, והיא הצעד היחיד שאי אפשר לבטל.</p>
<p>הצעדים בטוחים לאפליקציה. <code>ALTER</code> בודד עדיין יכול לפגוע ב-database, דרך locks. ב-Postgres יוצרים indexes עם <code>CREATE INDEX CONCURRENTLY</code>, ומוסיפים constraints כ-<code>NOT VALID</code> ואז מריצים <code>VALIDATE CONSTRAINT</code>. מגדירים <code>lock_timeout</code> קצר, כדי ש-ALTER חסום ייכשל מהר ולא יגרום לכל ה-traffic לחכות מאחוריו. ב-MySQL משתמשים ב-online DDL, ולטבלאות גדולות ב-gh-ost או ב-pt-online-schema-change, שבונים shadow table, מעתיקים אליה את השינויים מה-binlog או עם triggers, ומחליפים בין הטבלאות בסוף.</p>
<p>ב-review שואלים ארבע שאלות על כל מיגרציה: איזה lock היא לוקחת, כמה הטבלה גדולה, איך חוזרים אחורה, והאם הקוד הישן עדיין עובד?</p>
<blockquote>💡 מהשטח: רוב התקלות של "ה-database נפל באמצע deploy" הן ALTER תמים שמחכה ל-lock בזמן שכל query חדש עומד בתור מאחוריו. <code>SET lock_timeout = '3s'</code> ב-session של המיגרציה הופך outage לצעד deploy שעושה retry.</blockquote>
<p>נחזור לשלוש הקופסאות על הלוח. הדף הפופולרי הפך ל-query עם index שנבנה בשבילו, מרץ הוא טווח בטבלת היסטוריה, והעמודה עם השם הגרוע היא תוכנית של שישה צעדים. מה לזכור: קודם השאלות, כל עובדה פעם אחת, עותקים רק בכוונה, היסטוריה במפורש, ושינויים בשני מהלכים, expand ואז contract.</p>
<p>מכאן, ראה איך indexes באמת עובדים ב-<a href="#/lesson/db-indexes">indexes ב-database</a>, או עבור על מיגרציות אמיתיות צעד אחרי צעד ב-<a href="#/lesson/staff-zero-downtime-migrations">מיגרציות בלי downtime</a>.</p>`
      }
    }
  ],
  diagram: `access patterns (who reads what, how often)
        |
        v
 entities + invariants  -> normalize (~3NF) by default
        |
        +--> hot read path?  -> denormalize on purpose
        |                       (+ owner that keeps it in sync)
        +--> history needed? -> audit table / SCD2 / events
        +--> aggregates?     -> stream to OLAP, not OLTP
        |
        v
 keys: surrogate PK + UNIQUE natural key, tenant_id first
        |
        v
 indexes = exactly the queries you listed
        |
        v
 change it later: EXPAND -> DUAL WRITE -> BACKFILL
                  -> READ NEW -> VERIFY -> CONTRACT`,
  handsOn: [
    { cmd: "psql -c \"EXPLAIN (ANALYZE, BUFFERS) SELECT * FROM orders WHERE tenant_id=7 AND customer_id=42 ORDER BY created_at DESC LIMIT 20;\"", what: { en: "Check that access pattern #2 uses the composite index (Index Scan, no Sort node) before you call the model done.", he: "בודקים ש-access pattern #2 משתמש ב-index המורכב (Index Scan, בלי צומת Sort) לפני שמכריזים שהמודל גמור." } },
    { cmd: "psql -c \"SET lock_timeout='3s'; CREATE INDEX CONCURRENTLY orders_status_created ON orders (status, created_at);\"", what: { en: "Add an index online without blocking writes, and fail fast instead of queuing traffic behind a lock.", he: "מוסיפים index online בלי לחסום כתיבות, ונכשלים מהר במקום שה-traffic יעמוד בתור מאחורי lock." } },
    { cmd: "aws dynamodb query --table-name app --key-condition-expression 'PK = :pk AND begins_with(SK, :o)' --expression-attribute-values '{\":pk\":{\"S\":\"CUST#42\"},\":o\":{\"S\":\"ORDER#\"}}' --no-scan-index-forward", what: { en: "Run the single-table 'customer's orders, newest first' pattern as one Query, no joins.", he: "מריצים את ה-pattern של 'ההזמנות של לקוח, מהחדשה לישנה' ב-single-table כ-Query אחד, בלי joins." } },
    { cmd: "gh-ost --table=customers --alter='ADD COLUMN full_name VARCHAR(255)' --execute", what: { en: "Online schema change on a big MySQL table with a shadow table and binlog replay.", he: "שינוי schema online על טבלת MySQL גדולה עם shadow table ו-replay מה-binlog." } }
  ],
  mnemonic: {
    en: "QUESTIONS first, FACTS once, COPIES on purpose, HISTORY explicit, CHANGES in two steps (expand, then contract).",
    he: "קודם השאלות, כל עובדה פעם אחת, עותקים רק בכוונה, היסטוריה במפורש, ושינויים בשני צעדים (expand ואז contract)."
  },
  pitfalls: [
    { en: "Designing tables from a whiteboard of entities and discovering the hot query needs a 5-way join and a sort on a non-indexed column. List access patterns with frequencies first.", he: "לתכנן טבלאות מלוח של ישויות ולגלות שה-query החם דורש join של 5 טבלאות ו-sort על עמודה בלי index. קודם רושמים את ה-access patterns עם התדירויות." },
    { en: "Choosing DynamoDB single-table design while product requirements are still changing weekly. Every new query becomes a GSI or a migration; relational is the better default when patterns are unknown.", he: "לבחור single-table design ב-DynamoDB כשדרישות המוצר עוד משתנות כל שבוע. כל query חדש הופך ל-GSI או למיגרציה; רלציוני הוא ברירת מחדל טובה יותר כשה-patterns לא ידועים." },
    { en: "Renaming or dropping a column in the same deploy that changes the code. Old pods still running the previous version crash; always expand first and contract in a later release.", he: "לשנות שם או למחוק עמודה באותו deploy שמשנה את הקוד. Pods ישנים שעדיין מריצים את הגרסה הקודמת קורסים; תמיד קודם expand, ו-contract ב-release מאוחר יותר." }
  ],
  interview: [
    {
      q: { en: "Model a multi-tenant subscription billing system. Walk me through your schema decisions.", he: "תמדל מערכת billing של מנויים מרובת tenants. תעבור איתי על ההחלטות שלך ב-schema." },
      a: { en: "Access patterns first: current plan per customer (hot), invoices per customer by date, usage per period, revenue reports (OLAP, streamed out). Tables: tenants, customers (tenant_id, surrogate PK, UNIQUE(tenant_id, email)), plans, subscriptions with SCD2 validity (valid_from/valid_to) so I can price any past date, invoices and invoice_lines copying unit prices at billing time, usage_events partitioned by month. tenant_id leads every index and RLS enforces it. Money as integer cents with a currency column. Changes via expand/contract with lock_timeout; reporting via CDC to a warehouse.", he: "קודם access patterns: התוכנית הנוכחית של כל לקוח (חם), חשבוניות לכל לקוח לפי תאריך, שימוש לכל תקופה, דוחות הכנסות (OLAP, מוזרם החוצה). טבלאות: tenants, customers (tenant_id, surrogate PK, UNIQUE(tenant_id, email)), plans, subscriptions עם תוקף SCD2 (valid_from/valid_to) כדי לתמחר כל תאריך בעבר, invoices ו-invoice_lines שמעתיקות את מחיר היחידה ברגע החיוב, ו-usage_events עם partition לפי חודש. tenant_id מוביל כל index ו-RLS אוכף אותו. כסף כ-integer cents עם עמודת מטבע. שינויים דרך expand/contract עם lock_timeout; דוחות דרך CDC ל-warehouse." }
    },
    {
      q: { en: "When would you choose JSONB columns over a normalized design?", he: "מתי תבחר בעמודות JSONB על פני תכנון מנורמל?" },
      a: { en: "For sparse, variable, schema-light data that's mostly read and written as a whole: per-tenant custom fields, raw integration payloads, feature-specific settings. Not for data you filter, join, aggregate or must constrain. I keep core business fields as real typed columns with constraints, index specific JSON keys only when proven hot, and promote a JSON key to a column once it becomes part of the core model.", he: "למידע דליל, משתנה ובלי schema קשיח שבעיקר נקרא ונכתב כשלם: שדות מותאמים לכל tenant, payloads גולמיים של אינטגרציות, הגדרות של פיצ'ר ספציפי. לא למידע שמסננים, עושים join או aggregate עליו, או שחייב constraints. שדות הליבה של הביזנס נשארים עמודות אמיתיות עם טיפוסים ו-constraints, עושים index ל-keys ספציפיים ב-JSON רק כשהוכח שהם חמים, ומקדמים key לעמודה ברגע שהוא נהיה חלק ממודל הליבה." }
    }
  ],
  quiz: [
    {
      q: { en: "What should drive your indexes?", he: "מה צריך לקבוע את ה-indexes שלך?" },
      options: [
        { en: "Every foreign key and every column, just in case", he: "כל foreign key וכל עמודה, ליתר ביטחון" },
        { en: "The access patterns you listed, with their filters and sort order", he: "ה-access patterns שרשמת, עם הפילטרים וסדר המיון שלהם" },
        { en: "Only the primary key", he: "רק ה-primary key" },
        { en: "Whatever the ORM generates", he: "מה שה-ORM מייצר" }
      ],
      answer: 1,
      explain: { en: "Indexes cost writes and storage; build exactly the ones your real queries need, leading with equality filters (tenant_id) and ending with the sort column.", he: "Indexes עולים בכתיבות ובאחסון; בונים בדיוק את אלה שה-queries האמיתיים צריכים, מתחילים בפילטרי שוויון (tenant_id) ומסיימים בעמודת המיון." }
    },
    {
      q: { en: "You need to answer 'which plan was this customer on last March?'. Which pattern fits?", he: "צריך לענות על 'באיזו תוכנית היה הלקוח הזה במרץ שעבר?'. איזה pattern מתאים?" },
      options: [
        { en: "Overwrite the plan column on change", he: "לדרוס את עמודת התוכנית בכל שינוי" },
        { en: "SCD Type 2 with valid_from / valid_to", he: "SCD Type 2 עם valid_from / valid_to" },
        { en: "Soft delete the old row", he: "לעשות soft delete לשורה הישנה" },
        { en: "Store it in a JSONB blob", he: "לשמור את זה ב-blob של JSONB" }
      ],
      answer: 1,
      explain: { en: "SCD Type 2 keeps every version with a validity range, so point-in-time questions become a simple range query.", he: "SCD Type 2 שומר כל גרסה עם טווח תוקף, כך ששאלות על נקודת זמן הופכות ל-range query פשוט." }
    },
    {
      q: { en: "What's the safe order to rename a column without downtime?", he: "מה הסדר הבטוח לשנות שם של עמודה בלי downtime?" },
      options: [
        { en: "ALTER TABLE RENAME, then deploy the new code", he: "ALTER TABLE RENAME, ואז deploy של הקוד החדש" },
        { en: "Add new column, dual-write, backfill, read new, verify, then drop old", he: "להוסיף עמודה חדשה, dual-write, backfill, לקרוא מהחדשה, לוודא, ורק אז למחוק את הישנה" },
        { en: "Drop the old column and recreate it", he: "למחוק את העמודה הישנה וליצור אותה מחדש" },
        { en: "Take a maintenance window, there's no other way", he: "לקחת חלון תחזוקה, אין דרך אחרת" }
      ],
      answer: 1,
      explain: { en: "Expand/contract keeps every step compatible with both the old and the new code running during a rolling deploy.", he: "Expand/contract שומר שכל צעד תואם גם לקוד הישן וגם לחדש, שרצים יחד בזמן rolling deploy." }
    },
    {
      q: { en: "In MongoDB, comments on a post that can go viral should be…", he: "ב-MongoDB, תגובות על פוסט שיכול להפוך לויראלי צריכות להיות…" },
      options: [
        { en: "Embedded as an array inside the post document", he: "מוטמעות כמערך בתוך מסמך הפוסט" },
        { en: "Referenced from a separate comments collection", he: "ב-collection נפרד של תגובות, עם reference" },
        { en: "Stored as one big string", he: "שמורות כמחרוזת אחת גדולה" },
        { en: "Kept only in a cache", he: "שמורות רק ב-cache" }
      ],
      answer: 1,
      explain: { en: "Unbounded arrays hit the 16 MB document limit and make every post read heavy; reference data that grows without bound.", he: "מערכים בלי גבול נתקעים במגבלת 16 MB למסמך והופכים כל קריאה של פוסט לכבדה; עושים reference למידע שגדל בלי גבול." }
    }
  ],
  related: ["pr-db-landscape", "db-indexes", "db-sql-vs-nosql", "pr-ids-pagination", "pr-tenant-isolation-deep", "staff-postgres-at-scale", "staff-zero-downtime-migrations", "pr-ddd"]
});

INFRA.glossary.push(
  { term: "Embedding", track: "principal", def: { en: "A vector of numbers representing the meaning of a text, so similar texts are close in vector space; the basis of semantic search and RAG retrieval.", he: "וקטור של מספרים שמייצג את המשמעות של טקסט, כך שטקסטים דומים קרובים במרחב הווקטורי; הבסיס ל-semantic search ול-retrieval ב-RAG." }, lesson: "pr-ai-systems-design" },
  { term: "LLM-as-judge", track: "principal", def: { en: "Using a model with a strict rubric to grade another model's open-ended answers in evals; must be calibrated against human labels.", he: "שימוש במודל עם rubric קשיח כדי לתת ציון לתשובות פתוחות של מודל אחר ב-evals; חייבים לכייל אותו מול תיוג אנושי." }, lesson: "pr-ai-systems-design" },
  { term: "Semantic cache", track: "principal", def: { en: "A cache keyed by embedding similarity instead of exact text, returning a stored answer for questions that mean the same thing.", he: "Cache שהמפתח שלו הוא דמיון embedding ולא טקסט מדויק, ומחזיר תשובה שמורה לשאלות שמשמעותן זהה." }, lesson: "pr-ai-systems-design" },
  { term: "Model routing", track: "principal", def: { en: "Sending each LLM request to the cheapest model that can handle it (small for easy, large for hard), with fallbacks to other providers.", he: "שליחת כל בקשת LLM למודל הכי זול שיכול לטפל בה (קטן לקלות, גדול לקשות), עם fallbacks לספקים אחרים." }, lesson: "pr-ai-systems-design" },
  { term: "Single-table design", track: "principal", def: { en: "DynamoDB modeling where many entity types share one table and are pre-joined by partition and sort key design around known access patterns.", he: "מידול ב-DynamoDB שבו הרבה סוגי ישויות חולקים טבלה אחת ו'מצורפים' מראש דרך תכנון ה-partition וה-sort key סביב access patterns ידועים." }, lesson: "pr-data-modeling" },
  { term: "SCD Type 2", track: "principal", def: { en: "Slowly changing dimension pattern that keeps every version of a record with valid_from/valid_to, enabling point-in-time queries.", he: "Pattern של slowly changing dimension ששומר כל גרסה של רשומה עם valid_from/valid_to, ומאפשר queries לפי נקודת זמן." }, lesson: "pr-data-modeling" },
  { term: "Surrogate key", track: "principal", def: { en: "A meaningless, stable primary key (bigint, UUID) used instead of a business value like email or SKU, which can change.", he: "Primary key יציב וחסר משמעות (bigint, UUID) שמשמש במקום ערך עסקי כמו מייל או SKU, שיכול להשתנות." }, lesson: "pr-data-modeling" },
  { term: "Denormalization", track: "principal", def: { en: "Deliberately storing a copy of data in a second place to speed up a hot read path, with an explicit owner that keeps the copy in sync.", he: "שמירה מכוונת של עותק של מידע במקום נוסף כדי להאיץ נתיב קריאה חם, עם בעלים מוגדר ששומר על העותק מסונכרן." }, lesson: "pr-data-modeling" }
);
