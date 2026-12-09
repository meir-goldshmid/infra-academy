window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };

// ---------------------------------------------------------------------------
// Track "agents": AI Agents & Assistants, part 1: how LLMs work
// ---------------------------------------------------------------------------

INFRA.lessons.push({
  id: "agents-how-llms-work",
  track: "agents",
  order: 1,
  icon: "🧠",
  level: 1,
  minutes: 14,
  title: { en: "How LLMs Really Work: Tokens, Weights, Context and Hallucinations", he: "איך LLM באמת עובד: token-ים, משקולות, context ו-hallucinations" },
  tldr: {
    en: "An LLM turns your text into tokens, runs them through billions of learned numbers (the weights), and predicts one next token at a time. Everything else follows from that: you pay per token, Hebrew costs more tokens, the context window is a hard size limit, and a fluent wrong answer is just a likely-sounding continuation.",
    he: "LLM הופך את הטקסט שלך ל-token-ים, מעביר אותם דרך מיליארדי מספרים שנלמדו באימון (המשקולות), וחוזה token אחד הבא בכל פעם. כל השאר נובע מזה: משלמים לפי token, עברית עולה יותר token-ים, ה-context window הוא מגבלת גודל קשיחה, ותשובה שגויה ושוטפת היא פשוט המשך שנשמע סביר."
  },
  analogy: {
    en: "Picture the world's most well-read autocomplete. It has read a huge library once, and instead of keeping the books it kept billions of tiny dials tuned by that reading. You hand it the start of a page; it looks at the page (never at the library) and guesses the next word piece, writes it down, and guesses again. It never looks anything up, so when the page asks about something it barely saw, it still writes something that sounds right.",
    he: "תדמיין את ה-autocomplete הכי קורא בעולם. הוא קרא פעם אחת ספרייה ענקית, ובמקום לשמור את הספרים הוא שמר מיליארדי כפתורי כיוון קטנים שכוונו מהקריאה הזאת. אתה נותן לו התחלה של עמוד; הוא מסתכל על העמוד (אף פעם לא על הספרייה), מנחש את חתיכת המילה הבאה, כותב אותה ומנחש שוב. הוא לא מחפש כלום, אז כשהעמוד שואל על משהו שהוא כמעט לא ראה, הוא עדיין כותב משהו שנשמע נכון."
  },
  sections: [
    {
      h: { en: "Tokens: how text becomes numbers", he: "Token-ים: איך טקסט הופך למספרים" },
      body: {
        en: `<p>A model never sees letters. A <strong>tokenizer</strong> cuts text into pieces from a fixed vocabulary (tens of thousands to a few hundred thousand entries) and replaces each piece with its id. Most modern LLMs use byte-level <strong>BPE</strong>: start from bytes, repeatedly merge the most frequent neighbouring pairs, stop at the target vocabulary size. Common words become one token; rare words split into pieces.</p>
<p>Real output from OpenAI's open-source <code>tiktoken</code> library, encoding <code>o200k_base</code>:</p>
<pre>"The server is down, please check the logs."   = 10 tokens
The | server | is | down | , | please | check | the | logs | .</pre>
<p>The same sentence in Hebrew, <strong>"השרת למטה, תבדוק בבקשה את הלוגים"</strong>, takes <strong>16 tokens</strong>: ה · שרת · למ · טה · , · ת · בד · וק · בב · ק · שה · את · הל · וג · ים, plus the final period.</p>
<p>The same sentence costs <strong>1.6x</strong> the tokens in Hebrew with this tokenizer, and <strong>3.1x</strong> (31 tokens) with the older <code>cl100k_base</code>, which splits many Hebrew letters into raw UTF-8 bytes. Every tokenizer is different, so measure with the one your model uses.</p>
<p>Why you care as an engineer:</p>
<ul>
<li><strong>Billing and limits are in tokens</strong>: price per million input/output tokens, rate limits in TPM, context size in tokens. A rough rule for English is ~4 characters or ~0.75 words per token.</li>
<li><strong>Hebrew, code with odd identifiers, and base64 blobs are expensive.</strong> A log dump full of UUIDs eats context fast.</li>
<li><strong>Models are weak at character-level tasks</strong> (count the letters, reverse a string) because they see pieces, not letters.</li>
</ul>`,
        he: `<p>המודל אף פעם לא רואה אותיות. <strong>Tokenizer</strong> חותך את הטקסט לחתיכות מתוך אוצר מילים קבוע (עשרות אלפים עד כמה מאות אלפים ערכים) ומחליף כל חתיכה במזהה שלה. רוב ה-LLMs המודרניים משתמשים ב-<strong>BPE</strong> ברמת byte: מתחילים מ-bytes, ממזגים שוב ושוב את הזוגות השכנים הכי נפוצים, ועוצרים בגודל אוצר המילים שנקבע. מילה נפוצה הופכת ל-token אחד; מילה נדירה מתפרקת לחתיכות.</p>
<p>פלט אמיתי מהספרייה הפתוחה <code>tiktoken</code> של OpenAI, עם ה-encoding שנקרא <code>o200k_base</code>:</p>
<pre>"The server is down, please check the logs."   = 10 tokens
The | server | is | down | , | please | check | the | logs | .</pre>
<p>אותו משפט בעברית, <strong>"השרת למטה, תבדוק בבקשה את הלוגים"</strong>, לוקח <strong>16 token-ים</strong>: ה · שרת · למ · טה · , · ת · בד · וק · בב · ק · שה · את · הל · וג · ים, ועוד הנקודה בסוף.</p>
<p>אותו משפט עולה בעברית <strong>פי 1.6</strong> token-ים עם ה-tokenizer הזה, ו<strong>פי 3.1</strong> (31 token-ים) עם <code>cl100k_base</code> הישן יותר, שמפרק הרבה אותיות עבריות ל-bytes גולמיים של UTF-8. כל tokenizer שונה, אז תמדוד עם זה שהמודל שלך משתמש בו.</p>
<p>למה זה חשוב לך כמהנדס:</p>
<ul>
<li><strong>חיוב ומגבלות נמדדים ב-token-ים</strong>: מחיר למיליון token-ים של input ושל output, rate limits ב-TPM, וגודל ה-context ב-token-ים. כלל אצבע לאנגלית: בערך 4 תווים, או 0.75 מילה, ל-token.</li>
<li><strong>עברית, קוד עם שמות משונים ו-blobs של base64 יקרים.</strong> dump של לוגים מלא ב-UUIDs אוכל context מהר.</li>
<li><strong>מודלים חלשים במשימות ברמת תו</strong> (לספור אותיות, להפוך מחרוזת), כי הם רואים חתיכות ולא אותיות.</li>
</ul>`
      }
    },
    {
      h: { en: "Next-token prediction: the only thing it does", he: "חיזוי ה-token הבא: הדבר היחיד שהוא עושה" },
      body: {
        en: `<p>Inside, an LLM is a <strong>transformer</strong>: a stack of identical layers (32 in a typical 8B model). Each token id becomes a vector, the layers let every token "look at" the tokens before it (attention), and at the end the model outputs one score per vocabulary entry: the <strong>logits</strong>. Softmax turns them into probabilities for the <em>next</em> token.</p>
<pre>prompt:  "The deploy failed, so we rolled"
next-token probabilities (illustrative):
  " back"     86%
  " out"       7%
  " forward"   4%
  " over"      2%
  ...</pre>
<p>Then a <strong>sampler</strong> picks one token (see <a href="#/lesson/agents-sampling-temperature">sampling and temperature</a>), it is appended to the input, and the whole thing runs again. A 500-token answer is 500 passes through the network. That loop explains two production facts:</p>
<ul>
<li><strong>Reading is fast, writing is slow.</strong> The prompt is processed in parallel in one big pass (prefill); the answer is produced one token at a time (decode). That's why time-to-first-token and tokens-per-second are separate metrics, and why output tokens cost several times more than input tokens.</li>
<li><strong>The model has no plan beyond the next token</strong> unless it writes one out. Reasoning models do exactly that: they write intermediate "thinking" tokens before the answer.</li>
</ul>
<p>The hop-by-hop path of a real request (gateway, queue, GPU, streaming) is in <a href="#/lesson/flow-llm-request">the LLM request flow</a>.</p>`,
        he: `<p>מבפנים, LLM הוא <strong>transformer</strong>: ערימה של שכבות זהות (32 במודל טיפוסי של 8B). כל מזהה של token הופך לווקטור, השכבות מאפשרות לכל token "להסתכל" על ה-token-ים שלפניו (attention), ובסוף המודל מוציא ציון אחד לכל ערך באוצר המילים: ה-<strong>logits</strong>. Softmax הופך אותם להסתברויות ל-token ה<em>בא</em>.</p>
<pre>prompt:  "The deploy failed, so we rolled"
next-token probabilities (illustrative):
  " back"     86%
  " out"       7%
  " forward"   4%
  " over"      2%
  ...</pre>
<p>אחר כך <strong>sampler</strong> בוחר token אחד (ראה <a href="#/lesson/agents-sampling-temperature">sampling ו-temperature</a>), הוא מתווסף ל-input, וכל התהליך רץ שוב. תשובה של 500 token-ים היא 500 מעברים ברשת. הלולאה הזאת מסבירה שתי עובדות של פרודקשן:</p>
<ul>
<li><strong>קריאה מהירה, כתיבה איטית.</strong> ה-prompt מעובד במקביל במעבר גדול אחד (prefill); התשובה נוצרת token אחרי token (decode). לכן time-to-first-token ו-tokens לשנייה הם מטריקות נפרדות, ולכן token של output עולה פי כמה מ-token של input.</li>
<li><strong>למודל אין תוכנית מעבר ל-token הבא</strong>, אלא אם הוא כותב אותה. מודלי reasoning עושים בדיוק את זה: הם כותבים token-ים של "חשיבה" לפני התשובה.</li>
</ul>
<p>המסלול המלא של בקשה אמיתית, תחנה אחרי תחנה (gateway, תור, GPU, streaming), נמצא בשיעור <a href="#/lesson/flow-llm-request">זרימת בקשת LLM</a>.</p>`
      }
    },
    {
      h: { en: "Weights: what is actually inside the model file", he: "משקולות: מה באמת יש בתוך קובץ המודל" },
      body: {
        en: `<p>The <strong>weights</strong> (or <strong>parameters</strong>) are just numbers stored in big matrices: the token embedding table, the attention projections and the feed-forward layers of every block. "8B" means about 8 billion of them. Nobody writes them; training finds them.</p>
<p>Size on disk and in memory is simple arithmetic: <code>parameters x bytes per parameter</code>.</p>
<table>
<tr><th>Precision</th><th>Bytes / param</th><th>7B model</th><th>8B model (measured, llama.cpp)</th></tr>
<tr><td>FP32</td><td>4</td><td>~28 GB</td><td>32.1 GB</td></tr>
<tr><td>FP16 / BF16</td><td>2</td><td>~14 GB</td><td>~16 GB</td></tr>
<tr><td>8-bit (Q8_0)</td><td>~1.06</td><td>~7.5 GB</td><td>~8.5 GB</td></tr>
<tr><td>4-bit (Q4_K_M)</td><td>~0.6</td><td>~4 GB</td><td>~4.9 GB</td></tr>
</table>
<p>Two file formats you'll meet:</p>
<ul>
<li><strong>safetensors</strong>: a JSON header plus raw tensor bytes, usually full or half precision, split into shards (<code>model-00001-of-00004.safetensors</code>) next to <code>config.json</code> and <code>tokenizer.json</code>. Loads without executing code, unlike old pickle <code>.bin</code> files. This is what vLLM and Transformers load.</li>
<li><strong>GGUF</strong>: one file holding tensors <em>and</em> metadata (architecture, tokenizer, chat template), usually quantized. This is what llama.cpp, Ollama and LM Studio run.</li>
</ul>
<p><strong>Open weights vs closed.</strong> Open-weights models publish these files; you can download and run them yourself (<a href="#/lesson/agents-open-weights-local">running models locally</a>). Closed models are only reachable through the vendor's API. Open weights is not the same as open source: the training data and code are usually not published, and the license may restrict use.</p>`,
        he: `<p>ה-<strong>משקולות</strong> (weights, או <strong>parameters</strong>) הן פשוט מספרים שמאוחסנים במטריצות גדולות: טבלת ה-embeddings של ה-token-ים, ההטלות של ה-attention ושכבות ה-feed-forward בכל בלוק. "8B" אומר בערך 8 מיליארד כאלה. אף אחד לא כותב אותם; האימון מוצא אותם.</p>
<p>הגודל בדיסק ובזיכרון הוא חשבון פשוט: <code>parameters x bytes per parameter</code>.</p>
<table>
<tr><th>דיוק</th><th>Bytes לפרמטר</th><th>מודל 7B</th><th>מודל 8B, נמדד ב-llama.cpp</th></tr>
<tr><td>FP32</td><td>4</td><td>~28 GB</td><td>~32 GB</td></tr>
<tr><td>FP16 / BF16</td><td>2</td><td>~14 GB</td><td>~16 GB</td></tr>
<tr><td>Q8_0, כלומר 8-bit</td><td>~1.06</td><td>~7.5 GB</td><td>~8.5 GB</td></tr>
<tr><td>Q4_K_M, כלומר 4-bit</td><td>~0.6</td><td>~4 GB</td><td>~4.9 GB</td></tr>
</table>
<p>שני פורמטים של קבצים שתפגוש:</p>
<ul>
<li><strong>safetensors</strong>: header של JSON ועוד bytes גולמיים של tensors, בדרך כלל בדיוק מלא או חצי, מפוצל ל-shards (<code>model-00001-of-00004.safetensors</code>) ליד <code>config.json</code> ו-<code>tokenizer.json</code>. נטען בלי להריץ קוד, בניגוד לקבצי <code>.bin</code> הישנים של pickle. את זה vLLM ו-Transformers טוענים.</li>
<li><strong>GGUF</strong>: קובץ אחד שמחזיק tensors <em>וגם</em> metadata (ארכיטקטורה, tokenizer, chat template), בדרך כלל אחרי quantization. את זה llama.cpp, Ollama ו-LM Studio מריצים.</li>
</ul>
<p><strong>Open weights מול מודל סגור.</strong> מודלים עם open weights מפרסמים את הקבצים האלה; אפשר להוריד ולהריץ אותם בעצמך (<a href="#/lesson/agents-open-weights-local">הרצת מודלים מקומית</a>). למודלים סגורים מגיעים רק דרך ה-API של הספק. Open weights זה לא open source: בדרך כלל לא מפרסמים את דאטת האימון והקוד, והרישיון יכול להגביל שימוש.</p>`
      }
    },
    {
      h: { en: "Training, fine-tuning, inference; base, instruct and reasoning models", he: "אימון, fine-tuning, inference; מודלי base, instruct ו-reasoning" },
      body: {
        en: `<p>Three very different jobs touch the same weights:</p>
<table>
<tr><th>Phase</th><th>What changes</th><th>Cost</th></tr>
<tr><td>Pre-training</td><td>All weights, from random, on trillions of tokens of text</td><td>Thousands of GPUs for weeks or months</td></tr>
<tr><td>Fine-tuning / post-training</td><td>All weights or a small adapter (LoRA), on thousands to millions of curated examples</td><td>One GPU to a small cluster, hours to days</td></tr>
<tr><td>Inference</td><td>Nothing. Weights are read-only</td><td>Per request, per token</td></tr>
</table>
<p>The key consequence: <strong>using a model never teaches it anything.</strong> Your chat does not update the weights. Anything the model "remembers" about you is text that an application put back into the prompt (see <a href="#/lesson/agents-context-memory">context and memory</a>).</p>
<p>Model flavours you'll see on download pages:</p>
<ul>
<li><strong>Base model</strong>: only pre-trained. It continues text; ask it a question and it may answer with three more questions, because that's how quiz pages look.</li>
<li><strong>Instruct / chat model</strong>: post-trained on conversations and human preferences to follow instructions in a chat format (system, user, assistant turns wrapped in special tokens by a <em>chat template</em>). This is what you want for bots.</li>
<li><strong>Reasoning ("thinking") model</strong>: further trained to write a long chain of intermediate reasoning tokens before answering. Better at multi-step math, code and planning; slower, and you pay for the thinking tokens.</li>
</ul>
<p>When to fine-tune vs add retrieval vs just prompt better is its own decision: <a href="#/lesson/ai-finetune-vs-rag">fine-tuning vs RAG</a>.</p>`,
        he: `<p>שלוש עבודות שונות לגמרי נוגעות באותן משקולות:</p>
<table>
<tr><th>שלב</th><th>מה משתנה</th><th>עלות</th></tr>
<tr><td>Pre-training</td><td>כל המשקולות, מאקראי, על טריליוני token-ים של טקסט</td><td>אלפי GPU-ים במשך שבועות או חודשים</td></tr>
<tr><td>Fine-tuning ו-post-training</td><td>כל המשקולות או adapter קטן כמו LoRA, על אלפים עד מיליוני דוגמאות שנבחרו בקפידה</td><td>מ-GPU אחד עד cluster קטן, שעות עד ימים</td></tr>
<tr><td>Inference</td><td>כלום. המשקולות לקריאה בלבד</td><td>לכל בקשה, לכל token</td></tr>
</table>
<p>המסקנה החשובה: <strong>שימוש במודל אף פעם לא מלמד אותו כלום.</strong> השיחה שלך לא מעדכנת את המשקולות. כל מה שהמודל "זוכר" עליך הוא טקסט שאפליקציה החזירה לתוך ה-prompt (ראה <a href="#/lesson/agents-context-memory">context וזיכרון</a>).</p>
<p>סוגי מודלים שתראה בדפי ההורדה:</p>
<ul>
<li><strong>מודל base</strong>: עבר רק pre-training. הוא ממשיך טקסט; תשאל אותו שאלה והוא עלול לענות בעוד שלוש שאלות, כי ככה נראים דפי חידונים.</li>
<li><strong>מודל instruct או chat</strong>: עבר post-training על שיחות ועל העדפות של בני אדם, כדי למלא הוראות בפורמט של צ'אט (תורות של system, user ו-assistant שעטופים ב-token-ים מיוחדים לפי <em>chat template</em>). את זה אתה רוצה לבוטים.</li>
<li><strong>מודל reasoning ("thinking")</strong>: אומן עוד כדי לכתוב שרשרת ארוכה של token-ים של חשיבת ביניים לפני התשובה. טוב יותר במתמטיקה, קוד ותכנון של כמה שלבים; איטי יותר, ומשלמים גם על token-ים של החשיבה.</li>
</ul>
<p>מתי לעשות fine-tuning, מתי להוסיף retrieval ומתי פשוט לכתוב prompt טוב יותר זו החלטה בפני עצמה: <a href="#/lesson/ai-finetune-vs-rag">fine-tuning מול RAG</a>.</p>`
      }
    },
    {
      h: { en: "The context window, and what happens when it fills", he: "ה-context window, ומה קורה כשהוא מתמלא" },
      body: {
        en: `<p>The <strong>context window</strong> is the maximum number of tokens the model can look at in one pass: system prompt + tool definitions + the whole conversation so far + retrieved documents + the answer it is writing. Sizes range from a few thousand tokens on small local setups to hundreds of thousands or more on hosted models. It is the model's entire working memory; nothing outside it exists for the model.</p>
<pre>context window = 128K tokens
  system prompt + tool schemas      3K
  retrieved docs                   20K
  conversation history             90K
  space left for the answer        15K   &lt;- max_tokens must fit here</pre>
<p>When it fills, something has to give, and which thing depends on the software around the model:</p>
<ul>
<li><strong>Hosted APIs</strong> usually reject the request with a 400 error ("prompt is too long"), or stop the answer early with a finish reason like <code>length</code> / <code>max_tokens</code>.</li>
<li><strong>Local runners</strong> may silently drop or shift out the oldest tokens. Ollama's default context is 4096 tokens unless you raise <code>num_ctx</code>; a long document can be cut without any error, and the model then "forgets" your instructions from the start.</li>
<li><strong>Chat apps and agents</strong> summarize (compact) or trim old turns, so details from early in a long session fade.</li>
</ul>
<p>Even inside the limit, more is not free: cost and latency grow with every token, and models use information in the middle of a very long context less reliably than at the start or end. Context is a budget, not a dump. Memory (KV cache) cost per token is covered in <a href="#/lesson/agents-open-weights-local">running models locally</a>.</p>`,
        he: `<p>ה-<strong>context window</strong> הוא המספר המקסימלי של token-ים שהמודל יכול להסתכל עליהם במעבר אחד: system prompt, הגדרות ה-tools, כל השיחה עד עכשיו, מסמכים שנשלפו, והתשובה שהוא כותב. הגדלים נעים מכמה אלפי token-ים בהרצות מקומיות קטנות ועד מאות אלפים ויותר במודלים מנוהלים. זה כל זיכרון העבודה של המודל; מה שמחוץ לו לא קיים מבחינתו.</p>
<pre>context window = 128K tokens
  system prompt + tool schemas      3K
  retrieved docs                   20K
  conversation history             90K
  space left for the answer        15K   &lt;- max_tokens must fit here</pre>
<p>כשהוא מתמלא, משהו צריך לוותר, ומה בדיוק תלוי בתוכנה שמסביב למודל:</p>
<ul>
<li><strong>APIs מנוהלים</strong> בדרך כלל דוחים את הבקשה עם שגיאת 400 ("prompt is too long"), או עוצרים את התשובה מוקדם עם finish reason כמו <code>length</code> או <code>max_tokens</code>.</li>
<li><strong>הרצות מקומיות</strong> עלולות לזרוק או להזיז החוצה בשקט את ה-token-ים הכי ישנים. ב-Ollama ה-context כברירת מחדל הוא 4096 token-ים, אלא אם מעלים את <code>num_ctx</code>; מסמך ארוך יכול להיחתך בלי שום שגיאה, ואז המודל "שוכח" את ההוראות מההתחלה.</li>
<li><strong>אפליקציות צ'אט ו-agent-ים</strong> מסכמים (compaction) או חותכים תורות ישנים, אז פרטים מתחילת session ארוך נמוגים.</li>
</ul>
<p>גם בתוך המגבלה, יותר זה לא בחינם: העלות וה-latency גדלים עם כל token, ומודלים משתמשים במידע שנמצא באמצע context ארוך מאוד בצורה פחות אמינה מאשר במידע שבהתחלה או בסוף. Context הוא תקציב, לא פח. עלות הזיכרון (KV cache) לכל token מוסברת בשיעור <a href="#/lesson/agents-open-weights-local">הרצת מודלים מקומית</a>.</p>`
      }
    },
    {
      h: { en: "Why models hallucinate", he: "למה מודלים ממציאים (hallucinations)" },
      body: {
        en: `<p>A <strong>hallucination</strong> is a fluent, confident answer that is false: a CLI flag that doesn't exist, a made-up RFC number, a package name nobody published. It is not a bug in one model; it falls out of how all of them work:</p>
<ul>
<li><strong>The objective is "likely", not "true".</strong> Training rewards text that looks like the training data. <code>kubectl rollout restart --graceful</code> looks exactly like a real flag.</li>
<li><strong>Knowledge is compressed, not stored.</strong> Billions of facts squeezed into billions of numbers; rare facts (your internal service, a library released last month) are blurry or absent.</li>
<li><strong>There is a training cutoff.</strong> Anything after it is unknown unless you put it into the context.</li>
<li><strong>Models are rarely rewarded for saying "I don't know"</strong>, so a guess usually beats silence.</li>
</ul>
<p>What actually reduces it in production:</p>
<ul>
<li><strong>Ground it</strong>: put the real docs, logs or schema in the context (RAG, tools) and instruct "answer only from the provided text; say if it isn't there". See <a href="#/lesson/ai-rag-deep">RAG in depth</a>.</li>
<li><strong>Let it check</strong>: give an agent a tool to run <code>--help</code>, query the API, or run the tests, instead of trusting memory.</li>
<li><strong>Verify outputs that matter</strong>: schema validation, compile and test generated code, check package names before installing (attackers register names that LLMs tend to invent).</li>
<li><strong>Lower temperature</strong> helps a little for factual tasks, but a confidently wrong top token is still wrong at temperature 0.</li>
</ul>
<blockquote>💡 Real world: treat an LLM answer like a smart new colleague's answer given from memory with no laptop. Often right, sometimes confidently wrong, and you check anything you're going to run in production.</blockquote>`,
        he: `<p><strong>Hallucination</strong> היא תשובה שוטפת ובטוחה בעצמה שהיא פשוט לא נכונה: flag של CLI שלא קיים, מספר RFC מומצא, שם של package שאף אחד לא פרסם. זה לא באג של מודל אחד; זה נובע מהאופן שבו כולם עובדים:</p>
<ul>
<li><strong>המטרה היא "סביר", לא "נכון".</strong> האימון מתגמל טקסט שנראה כמו דאטת האימון. <code>kubectl rollout restart --graceful</code> נראה בדיוק כמו flag אמיתי.</li>
<li><strong>ידע נדחס, לא נשמר.</strong> מיליארדי עובדות נדחסות לתוך מיליארדי מספרים; עובדות נדירות (שירות פנימי שלכם, ספרייה שיצאה בחודש שעבר) מטושטשות או חסרות.</li>
<li><strong>יש training cutoff.</strong> כל מה שקרה אחריו לא ידוע, אלא אם שמת אותו ב-context.</li>
<li><strong>מודלים כמעט לא מתוגמלים על "אני לא יודע"</strong>, אז ניחוש בדרך כלל מנצח שתיקה.</li>
</ul>
<p>מה באמת מוריד את זה בפרודקשן:</p>
<ul>
<li><strong>לעגן (grounding)</strong>: לשים ב-context את המסמכים, הלוגים או ה-schema האמיתיים (RAG, tools) ולהורות "תענה רק מהטקסט שסופק; תגיד אם זה לא שם". ראה <a href="#/lesson/ai-rag-deep">RAG לעומק</a>.</li>
<li><strong>לתת לו לבדוק</strong>: לתת ל-agent כלי שמריץ <code>--help</code>, שואל את ה-API או מריץ את הטסטים, במקום לסמוך על הזיכרון.</li>
<li><strong>לאמת פלט שחשוב</strong>: ולידציה מול schema, לקמפל ולבדוק קוד שנוצר, לבדוק שמות packages לפני התקנה (תוקפים רושמים שמות ש-LLMs נוטים להמציא).</li>
<li><strong>Temperature נמוך</strong> עוזר קצת במשימות עובדתיות, אבל token מוביל שגוי ובטוח בעצמו נשאר שגוי גם כש-temperature הוא 0.</li>
</ul>
<blockquote>💡 מהשטח: תתייחס לתשובה של LLM כמו לתשובה של קולגה חדש וחכם שעונה מהזיכרון בלי לפטופ. לרוב צודק, לפעמים טועה בביטחון מלא, ואתה בודק כל דבר שאתה עומד להריץ בפרודקשן.</blockquote>`
      }
    }
  ],
  diagram: `"The deploy failed, so we rolled"
        |
   [tokenizer]  -> [791, 10739, 4745, 11, 779, 584, 23255]   (ids, illustrative)
        |
   [embeddings] -> one vector per token
        |
   [layer 1 .. layer 32]   attention + feed-forward, weights read-only
        |
   [logits] -> softmax -> P(" back")=0.86, P(" out")=0.07, ...
        |
   [sampler: temperature, top-p]  -> " back"
        |
   append to input, run again ... until stop token / max_tokens / context full`,
  handsOn: [
    { cmd: "pip install tiktoken && python -c \"import tiktoken; e=tiktoken.get_encoding('o200k_base'); s='The server is down'; print(len(e.encode(s)), [e.decode([t]) for t in e.encode(s)])\"", what: { en: "Tokenize a sentence and see the pieces. Then try the same sentence in Hebrew and compare the count.", he: "לעשות tokenize למשפט ולראות את החתיכות. אחר כך לנסות את אותו משפט בעברית ולהשוות את הספירה." } },
    { cmd: "curl -s http://localhost:8080/tokenize -d '{\"content\": \"kubectl rollout restart\", \"with_pieces\": true}'", what: { en: "With a local llama-server running on port 8080, see how that model's own tokenizer splits a command (ids + pieces).", he: "כש-llama-server רץ מקומית על פורט 8080, לראות איך ה-tokenizer של המודל עצמו מפרק פקודה (מזהים וחתיכות)." } },
    { cmd: "ollama show --modelfile llama3.2", what: { en: "Look at what a packaged local model really is: the weights file it points to, the chat template and the default parameters.", he: "לראות מה זה בעצם מודל מקומי ארוז: קובץ המשקולות שהוא מצביע עליו, ה-chat template ופרמטרי ברירת המחדל." } },
    { cmd: "ls -lh ~/.ollama/models/blobs/ | sort -k5 -h | tail -3", what: { en: "Find the biggest blob: that's the GGUF weights. Check its size against parameters x bytes per parameter.", he: "למצוא את ה-blob הכי גדול: זה קובץ המשקולות ב-GGUF. לבדוק את הגודל שלו מול parameters כפול bytes לפרמטר." } }
  ],
  mnemonic: {
    en: "Tokens in, one token out, repeat. Weights are frozen, the context is all it knows, and likely isn't the same as true.",
    he: "Token-ים נכנסים, token אחד יוצא, וחוזר חלילה. המשקולות קפואות, ה-context הוא כל מה שהוא יודע, וסביר זה לא אותו דבר כמו נכון."
  },
  pitfalls: [
    { en: "Estimating cost or context from English word counts when users write Hebrew: the same text can take 1.5-3x the tokens depending on the tokenizer. Measure with the model's own tokenizer.", he: "להעריך עלות או context לפי ספירת מילים באנגלית כשהמשתמשים כותבים בעברית: אותו טקסט יכול לקחת פי 1.5 עד 3 token-ים, תלוי ב-tokenizer. תמדוד עם ה-tokenizer של המודל עצמו." },
    { en: "Believing the model learns from your conversations: weights are read-only at inference. 'Memory' is the app re-sending text, so it can be wrong, stale or missing.", he: "להאמין שהמודל לומד מהשיחות שלך: המשקולות לקריאה בלבד ב-inference. 'זיכרון' זה האפליקציה ששולחת טקסט מחדש, ולכן הוא יכול להיות שגוי, ישן או חסר." },
    { en: "Running a base model for a chatbot: it continues text instead of following instructions. Download the instruct/chat variant and use its chat template.", he: "להריץ מודל base בשביל צ'אטבוט: הוא ממשיך טקסט במקום למלא הוראות. תוריד את גרסת ה-instruct או ה-chat ותשתמש ב-chat template שלה." },
    { en: "Pasting a huge log into a local model with the default context: the start (including your instructions) is silently cut, and the answer looks confident anyway.", he: "להדביק לוג ענק למודל מקומי עם ה-context של ברירת המחדל: ההתחלה, כולל ההוראות שלך, נחתכת בשקט, והתשובה עדיין נראית בטוחה בעצמה." }
  ],
  interview: [
    {
      q: { en: "Why does an LLM API charge more for output tokens than for input tokens?", he: "למה API של LLM גובה יותר על token-ים של output מאשר על token-ים של input?" },
      a: { en: "Input tokens are processed in parallel in one prefill pass that uses the GPU's compute efficiently. Output tokens are generated one at a time: each needs a full forward pass that is limited by memory bandwidth (reading all the weights and the KV cache) and keeps a slot of GPU memory busy for the whole answer. So an output token costs far more GPU time than an input token, and pricing reflects that.", he: "token-ים של input מעובדים במקביל במעבר prefill אחד, שמנצל טוב את כוח החישוב של ה-GPU. token-ים של output נוצרים אחד אחד: כל אחד צריך מעבר מלא ברשת שמוגבל ב-memory bandwidth (לקרוא את כל המשקולות ואת ה-KV cache), ותופס מקום בזיכרון ה-GPU לאורך כל התשובה. לכן token של output עולה הרבה יותר זמן GPU מ-token של input, והמחיר משקף את זה." }
    },
    {
      q: { en: "A support bot confidently invents a refund policy. Explain why, and what you change.", he: "בוט תמיכה ממציא בביטחון מלא מדיניות החזרים. תסביר למה, ומה תשנה." },
      a: { en: "The model predicts likely text; refund policies it saw in training look plausible, and it was never given ours. Fix: retrieve the real policy into the context and instruct it to answer only from that text and to say when it isn't covered; add a tool for order-specific facts; validate answers in an eval set of tricky questions; and route money-related actions to a human or a deterministic API instead of free text.", he: "המודל חוזה טקסט סביר; מדיניות החזרים שהוא ראה באימון נראית הגיונית, ואף אחד לא נתן לו את שלנו. התיקון: לשלוף את המדיניות האמיתית ל-context ולהורות לו לענות רק מהטקסט הזה ולהגיד כשמשהו לא מכוסה; להוסיף tool לעובדות ספציפיות של הזמנה; לבדוק תשובות ב-eval set של שאלות מכשילות; ולהעביר פעולות שקשורות לכסף לבן אדם או ל-API דטרמיניסטי במקום לטקסט חופשי." }
    },
    {
      q: { en: "How much memory do you need just for the weights of a 70B model at 16-bit and at 4-bit?", he: "כמה זיכרון צריך רק בשביל המשקולות של מודל 70B ב-16-bit וב-4-bit?" },
      a: { en: "16-bit is 2 bytes per parameter: 70B x 2 = 140 GB, so at least two 80 GB GPUs. A 4-bit GGUF (Q4_K_M, about 4.9 bits per weight) is about 43 GB, which fits on one 48 GB card or a 64 GB Mac, before adding the KV cache for the context and runtime overhead.", he: "16-bit זה 2 bytes לפרמטר: 70B כפול 2 זה 140 GB, כלומר לפחות שני GPU-ים של 80 GB. GGUF של 4-bit (Q4_K_M, בערך 4.9 bits למשקולת) הוא בערך 43 GB, שנכנס בכרטיס אחד של 48 GB או ב-Mac של 64 GB, עוד לפני ה-KV cache של ה-context וה-overhead של ה-runtime." }
    }
  ],
  quiz: [
    {
      q: { en: "Why does the same message often cost more tokens in Hebrew than in English?", he: "למה אותה הודעה עולה לעתים קרובות יותר token-ים בעברית מאשר באנגלית?" },
      options: [
        { en: "Hebrew is right-to-left, which doubles the tokens", he: "עברית נכתבת מימין לשמאל, וזה מכפיל את ה-token-ים" },
        { en: "Tokenizer vocabularies are learned mostly from English-heavy text, so Hebrew words split into more, smaller pieces", he: "אוצר המילים של ה-tokenizer נלמד בעיקר מטקסט שרובו אנגלית, אז מילים בעברית מתפרקות ליותר חתיכות קטנות" },
        { en: "APIs add a surcharge for non-Latin scripts", he: "ה-APIs מוסיפים תוספת מחיר לכתב שאינו לטיני" },
        { en: "Hebrew has more words per sentence", he: "בעברית יש יותר מילים במשפט" }
      ],
      answer: 1,
      explain: { en: "BPE merges the most frequent byte pairs in its training data. With less Hebrew in that data, fewer Hebrew merges exist, so words split into more tokens (and older tokenizers even fall back to raw UTF-8 bytes).", he: "BPE ממזג את זוגות ה-bytes הכי נפוצים בדאטה שלו. כשיש פחות עברית בדאטה, יש פחות מיזוגים של עברית, אז מילים מתפרקות ליותר token-ים (ו-tokenizers ישנים אפילו נופלים ל-bytes גולמיים של UTF-8)." }
    },
    {
      q: { en: "Roughly how big are the weights of a 7B model at 16-bit precision?", he: "בערך כמה גדולות המשקולות של מודל 7B בדיוק של 16-bit?" },
      options: [
        { en: "~1.75 GB", he: "~1.75 GB" },
        { en: "~4 GB", he: "~4 GB" },
        { en: "~14 GB", he: "~14 GB" },
        { en: "~56 GB", he: "~56 GB" }
      ],
      answer: 2,
      explain: { en: "7 billion parameters x 2 bytes = 14 GB. At 4-bit it drops to about 4 GB; at 32-bit it would be 28 GB.", he: "7 מיליארד פרמטרים כפול 2 bytes זה 14 GB. ב-4-bit זה יורד לבערך 4 GB; ב-32-bit זה היה 28 GB." }
    },
    {
      q: { en: "A user says 'I told the bot my name yesterday and it remembered today, so the model learned it.' What really happened?", he: "משתמש אומר: 'אמרתי לבוט את השם שלי אתמול והוא זכר היום, אז המודל למד את זה'. מה באמת קרה?" },
      options: [
        { en: "The weights were updated overnight by online training", he: "המשקולות עודכנו בלילה באימון online" },
        { en: "The application stored the fact and put it back into the prompt", he: "האפליקציה שמרה את העובדה והחזירה אותה לתוך ה-prompt" },
        { en: "The KV cache keeps conversations for 24 hours", he: "ה-KV cache שומר שיחות ל-24 שעות" },
        { en: "The tokenizer added the name to its vocabulary", he: "ה-tokenizer הוסיף את השם לאוצר המילים שלו" }
      ],
      answer: 1,
      explain: { en: "Inference never changes weights. Memory features save text (profile facts, summaries) and inject it into the context of later requests.", he: "Inference אף פעם לא משנה משקולות. פיצ'רים של זיכרון שומרים טקסט (עובדות פרופיל, סיכומים) ומזריקים אותו ל-context של בקשות מאוחרות יותר." }
    },
    {
      q: { en: "You paste a 20,000-token log into a local model running with a 4096-token context and get a confident but irrelevant answer. Most likely cause?", he: "הדבקת לוג של 20,000 token-ים למודל מקומי שרץ עם context של 4096 token-ים, וקיבלת תשובה בטוחה בעצמה אבל לא רלוונטית. מה הסיבה הסבירה?" },
      options: [
        { en: "The temperature was too high", he: "ה-temperature היה גבוה מדי" },
        { en: "Most of the input, including your instructions, never fit in the context window", he: "רוב ה-input, כולל ההוראות שלך, בכלל לא נכנס ל-context window" },
        { en: "The model is a reasoning model", he: "המודל הוא מודל reasoning" },
        { en: "GGUF files can't read logs", he: "קבצי GGUF לא יודעים לקרוא לוגים" }
      ],
      answer: 1,
      explain: { en: "Only ~4K tokens can be seen at once; the runner truncated or shifted the input. Raise the context size (num_ctx), filter the log first, or summarize it in chunks.", he: "רק כ-4K token-ים נראים בבת אחת; ה-runner חתך או הזיז את ה-input. תגדיל את גודל ה-context (num_ctx), תסנן קודם את הלוג, או תסכם אותו בחלקים." }
    }
  ],
  related: ["agents-sampling-temperature", "agents-open-weights-local", "flow-llm-request", "ai-finetune-vs-rag", "ml-llm-library-map", "ai-rag-deep"]
});

INFRA.lessons.push({
  id: "agents-sampling-temperature",
  track: "agents",
  order: 2,
  icon: "🎲",
  level: 1,
  minutes: 12,
  title: { en: "Sampling: Temperature, Top-p, Top-k and Why Answers Change", he: "Sampling: temperature, top-p, top-k ולמה התשובות משתנות" },
  tldr: {
    en: "The model gives a probability for every possible next token; the sampler picks one. Temperature sharpens or flattens that distribution, top-k / top-p / min-p cut off the unlikely tail, and seed, max tokens and stop sequences control the rest. Low for code and extraction, higher for ideas, and check your provider: some newest models don't let you change these at all.",
    he: "המודל נותן הסתברות לכל token אפשרי הבא; ה-sampler בוחר אחד. Temperature מחדד או משטיח את ההתפלגות, top-k, top-p ו-min-p חותכים את הזנב הלא סביר, ו-seed, max tokens ו-stop sequences שולטים בשאר. נמוך לקוד ולחילוץ מידע, גבוה יותר לרעיונות, ותבדוק את הספק שלך: בחלק מהמודלים החדשים אי אפשר לשנות את זה בכלל."
  },
  analogy: {
    en: "The model is a crowd shouting suggestions for the next word, each voice as loud as its probability. Temperature is the volume knob on the quiet voices: at 0 you only hear the loudest one, turn it up and the back rows get heard too. Top-k, top-p and min-p are the bouncer: they decide how many people are even let into the room before you draw a name from the hat.",
    he: "המודל הוא קהל שצועק הצעות למילה הבאה, וכל קול חזק כמו ההסתברות שלו. Temperature הוא כפתור הווליום של הקולות השקטים: ב-0 שומעים רק את הכי חזק, מגבירים והשורות האחוריות נשמעות גם. Top-k, top-p ו-min-p הם המאבטח בכניסה: הם מחליטים כמה אנשים בכלל נכנסים לחדר לפני ששולפים שם מהכובע."
  },
  sections: [
    {
      h: { en: "From logits to probabilities", he: "מ-logits להסתברויות" },
      body: {
        en: `<p>At each step the model outputs a <strong>logit</strong> (a raw score, any real number) for every token in its vocabulary. <strong>Softmax</strong> turns scores into probabilities that sum to 1:</p>
<pre>p_i = exp(z_i / T) / sum_j exp(z_j / T)        T = temperature (1.0 = unchanged)</pre>
<p>Example prompt: <em>"A good name for our new monitoring service is"</em>. Six candidate tokens with their logits and the probabilities at T = 1.0:</p>
<table>
<tr><th>Token</th><th>Logit</th><th>Probability</th></tr>
<tr><td>Sentinel</td><td>3.0</td><td>36.6%</td></tr>
<tr><td>Watchtower</td><td>2.6</td><td>24.6%</td></tr>
<tr><td>Argus</td><td>2.2</td><td>16.5%</td></tr>
<tr><td>Beacon</td><td>2.0</td><td>13.5%</td></tr>
<tr><td>Pulse</td><td>1.5</td><td>8.2%</td></tr>
<tr><td>Banana</td><td>-1.0</td><td>0.7%</td></tr>
</table>
<p>A real vocabulary has 100K+ entries, and the long tail of tiny probabilities adds up. "Banana" is 0.7% here; thousands of junk tokens at 0.001% each can together be several percent. That tail is what the sampling settings exist to control.</p>
<p>The sampler then <strong>draws</strong> one token according to these probabilities (unless it's greedy and just takes the top one). Same prompt, different draw, different answer: that's why you can ask twice and get two names.</p>`,
        he: `<p>בכל צעד המודל מוציא <strong>logit</strong> (ציון גולמי, כל מספר ממשי) לכל token באוצר המילים. <strong>Softmax</strong> הופך את הציונים להסתברויות שמסתכמות ל-1:</p>
<pre>p_i = exp(z_i / T) / sum_j exp(z_j / T)        T = temperature (1.0 = unchanged)</pre>
<p>דוגמה ל-prompt: <em>"A good name for our new monitoring service is"</em>. שישה token-ים מועמדים עם ה-logits שלהם, וההסתברויות כש-temperature הוא 1.0:</p>
<table>
<tr><th>Token</th><th>Logit</th><th>הסתברות</th></tr>
<tr><td>Sentinel</td><td>3.0</td><td>36.6%</td></tr>
<tr><td>Watchtower</td><td>2.6</td><td>24.6%</td></tr>
<tr><td>Argus</td><td>2.2</td><td>16.5%</td></tr>
<tr><td>Beacon</td><td>2.0</td><td>13.5%</td></tr>
<tr><td>Pulse</td><td>1.5</td><td>8.2%</td></tr>
<tr><td>Banana</td><td>-1.0</td><td>0.7%</td></tr>
</table>
<p>לאוצר מילים אמיתי יש יותר מ-100K ערכים, והזנב הארוך של הסתברויות זעירות מצטבר. "Banana" כאן הוא 0.7%; אלפי token-ים של זבל עם 0.001% כל אחד יכולים ביחד להגיע לכמה אחוזים. בשביל לשלוט בזנב הזה קיימות הגדרות ה-sampling.</p>
<p>אחר כך ה-sampler <strong>מגריל</strong> token אחד לפי ההסתברויות האלה (אלא אם הוא greedy ופשוט לוקח את הראשון). אותו prompt, הגרלה אחרת, תשובה אחרת: לכן אפשר לשאול פעמיים ולקבל שני שמות.</p>`
      }
    },
    {
      h: { en: "Temperature: sharpen or flatten", he: "Temperature: לחדד או להשטיח" },
      body: {
        en: `<p><strong>Temperature divides the logits before softmax.</strong> Below 1 the gaps between scores grow, so the top token takes more of the mass; above 1 the gaps shrink and the distribution flattens. At 0 the division is undefined, so implementations treat it as <strong>greedy</strong>: always take the top token.</p>
<table>
<tr><th>Token</th><th>T = 0.5</th><th>T = 1.0</th><th>T = 1.5</th></tr>
<tr><td>Sentinel</td><td>54.4%</td><td>36.6%</td><td>30.3%</td></tr>
<tr><td>Watchtower</td><td>24.5%</td><td>24.6%</td><td>23.2%</td></tr>
<tr><td>Argus</td><td>11.0%</td><td>16.5%</td><td>17.8%</td></tr>
<tr><td>Beacon</td><td>7.4%</td><td>13.5%</td><td>15.5%</td></tr>
<tr><td>Pulse</td><td>2.7%</td><td>8.2%</td><td>11.1%</td></tr>
<tr><td>Banana</td><td>0.0%</td><td>0.7%</td><td>2.1%</td></tr>
</table>
<p>Notice "Banana" triples from T = 1.0 to 1.5. On a real 100K vocabulary that's how high temperature produces broken words, wrong languages and gibberish: each step the junk tail gets a bit more likely, and one bad token derails everything after it.</p>
<p>For a task with one right answer the picture is different: for <em>"The deploy failed, so we rolled"</em> the token " back" has 86% at T = 1.0 and 99% at T = 0.5. Low temperature doesn't make the model smarter; it just stops it from picking the less likely options.</p>
<p>Typical ranges: most APIs accept 0 to 1 or 0 to 2; local runners default around 0.8 (Ollama and llama.cpp both default to 0.8).</p>`,
        he: `<p><strong>Temperature מחלק את ה-logits לפני ה-softmax.</strong> מתחת ל-1 הפערים בין הציונים גדלים, אז ה-token המוביל לוקח יותר מהמסה; מעל 1 הפערים מצטמצמים וההתפלגות משתטחת. ב-0 החלוקה לא מוגדרת, אז המימושים מתייחסים לזה כ-<strong>greedy</strong>: תמיד לוקחים את ה-token המוביל.</p>
<table>
<tr><th>Token</th><th>T = 0.5</th><th>T = 1.0</th><th>T = 1.5</th></tr>
<tr><td>Sentinel</td><td>54.4%</td><td>36.6%</td><td>30.3%</td></tr>
<tr><td>Watchtower</td><td>24.5%</td><td>24.6%</td><td>23.2%</td></tr>
<tr><td>Argus</td><td>11.0%</td><td>16.5%</td><td>17.8%</td></tr>
<tr><td>Beacon</td><td>7.4%</td><td>13.5%</td><td>15.5%</td></tr>
<tr><td>Pulse</td><td>2.7%</td><td>8.2%</td><td>11.1%</td></tr>
<tr><td>Banana</td><td>0.0%</td><td>0.7%</td><td>2.1%</td></tr>
</table>
<p>שים לב ש-"Banana" משולש כש-temperature עולה מ-1.0 ל-1.5. על אוצר מילים אמיתי של 100K ככה temperature גבוה מייצר מילים שבורות, שפות לא נכונות וג'יבריש: בכל צעד הזנב של הזבל נעשה קצת יותר סביר, ו-token גרוע אחד מפיל את כל מה שאחריו.</p>
<p>במשימה עם תשובה נכונה אחת התמונה שונה: עבור <em>"The deploy failed, so we rolled"</em> ל-token " back" יש 86% כש-temperature הוא 1.0, ו-99% כשהוא 0.5. Temperature נמוך לא עושה את המודל חכם יותר; הוא רק מונע ממנו לבחור את האפשרויות הפחות סבירות.</p>
<p>טווחים טיפוסיים: רוב ה-APIs מקבלים 0 עד 1 או 0 עד 2; הרצות מקומיות עומדות כברירת מחדל סביב 0.8 (גם Ollama וגם llama.cpp).</p>`
      }
    },
    {
      h: { en: "Cutting the tail: top-k, top-p, min-p", he: "לחתוך את הזנב: top-k, top-p, min-p" },
      body: {
        en: `<p>Temperature reshapes; these <strong>truncate</strong>: drop candidates, renormalize the rest, then draw. Using the T = 1.0 numbers:</p>
<table>
<tr><th>Setting</th><th>Rule</th><th>Kept here</th></tr>
<tr><td><code>top_k = 3</code></td><td>Keep the K most likely tokens</td><td>Sentinel, Watchtower, Argus</td></tr>
<tr><td><code>top_p = 0.9</code></td><td>Keep the smallest set whose probabilities add up to at least P (nucleus sampling)</td><td>Sentinel, Watchtower, Argus, Beacon (91.2%)</td></tr>
<tr><td><code>min_p = 0.1</code></td><td>Keep tokens with at least P x the top token's probability</td><td>Everything above 3.66%: all but Banana</td></tr>
</table>
<p>Why three knobs:</p>
<ul>
<li><strong>top-k</strong> is blunt: K = 40 is too many when the model is sure (one obvious token) and too few when many continuations are fine.</li>
<li><strong>top-p</strong> adapts: when the model is confident, the nucleus is one or two tokens; when it's unsure, it widens. This is the most widely supported knob in hosted APIs.</li>
<li><strong>min-p</strong> scales with the top token's confidence, which keeps output coherent even at higher temperatures. Common in local runners (llama.cpp default 0.05) and Hugging Face; typical values are 0.01-0.2.</li>
</ul>
<p>Order matters and differs by engine (llama.cpp applies a configurable chain of samplers). The usual advice: <strong>change temperature or top-p, not both at once</strong>, and leave the rest at defaults until an eval tells you otherwise.</p>`,
        he: `<p>Temperature משנה את הצורה; ההגדרות האלה <strong>חותכות</strong>: זורקות מועמדים, מנרמלות מחדש את מה שנשאר, ואז מגרילות. עם המספרים של temperature 1.0 מהטבלה הקודמת:</p>
<table>
<tr><th>הגדרה</th><th>הכלל</th><th>מה נשאר כאן</th></tr>
<tr><td><code>top_k = 3</code></td><td>להשאיר את K ה-token-ים הכי סבירים</td><td>Sentinel, Watchtower, Argus</td></tr>
<tr><td><code>top_p = 0.9</code></td><td>להשאיר את הקבוצה הכי קטנה שההסתברויות שלה מסתכמות לפחות ל-P, וזה nucleus sampling</td><td>Sentinel, Watchtower, Argus, Beacon (91.2%)</td></tr>
<tr><td><code>min_p = 0.1</code></td><td>להשאיר token-ים עם הסתברות של לפחות P כפול ההסתברות של המוביל</td><td>כל מה שמעל 3.66%, כלומר הכול חוץ מ-Banana</td></tr>
</table>
<p>למה שלושה כפתורים:</p>
<ul>
<li><strong>top-k</strong> גס: ערך של 40 הוא יותר מדי כשהמודל בטוח (token אחד ברור), ומעט מדי כשהרבה המשכים מתאימים.</li>
<li><strong>top-p</strong> מסתגל: כשהמודל בטוח, ה-nucleus הוא token אחד או שניים; כשהוא לא בטוח, הוא מתרחב. זה הכפתור הכי נתמך ב-APIs מנוהלים.</li>
<li><strong>min-p</strong> נמדד ביחס לביטחון של ה-token המוביל, וזה שומר על פלט קוהרנטי גם ב-temperature גבוה יותר. נפוץ בהרצות מקומיות (ב-llama.cpp ברירת המחדל היא 0.05) וב-Hugging Face; ערכים טיפוסיים הם 0.01-0.2.</li>
</ul>
<p>הסדר חשוב ושונה בין מנועים (llama.cpp מפעיל שרשרת של samplers שאפשר להגדיר). העצה המקובלת: <strong>לשנות temperature או top-p, לא את שניהם ביחד</strong>, ולהשאיר את השאר בברירת מחדל עד ש-eval אומר אחרת.</p>`
      }
    },
    {
      h: { en: "Length, stops, penalties, seed, and why T=0 still varies", he: "אורך, עצירות, penalties, seed, ולמה גם T=0 משתנה" },
      body: {
        en: `<ul>
<li><strong>max tokens</strong> (<code>max_tokens</code>, <code>max_completion_tokens</code>, <code>num_predict</code>): a hard cap on output length. Hit it and the answer is cut mid-sentence with a finish reason like <code>length</code>. Always check it, or truncated JSON reaches your parser. For reasoning models the thinking tokens usually count too.</li>
<li><strong>stop sequences</strong>: strings that end generation when produced (<code>"\\n\\n"</code>, <code>"&lt;/answer&gt;"</code>, <code>"User:"</code>). Useful for raw completion and for cutting a model off after one item.</li>
<li><strong>frequency / presence penalty</strong> (OpenAI-style, roughly -2 to 2): lower the logits of tokens that already appeared, by count or just once. <strong>repeat_penalty / repetition_penalty</strong> is the local-runner equivalent (1.0 = off). Small values fight loops; large values break code, where repeating <code>}</code> and variable names is correct.</li>
<li><strong>seed</strong>: fixes the random draw so the same request on the same setup gives the same sample. Great for tests and demos; not a guarantee across versions or hardware.</li>
</ul>
<p><strong>Why temperature 0 is still not fully deterministic.</strong> Greedy decoding is deterministic only if the logits are bit-for-bit identical every time. On GPUs they often aren't: floating-point addition is not associative, and the order of operations depends on batch size and which other requests share the batch, kernel choice, and parallelism. When two top tokens are nearly tied, a difference in the last bits flips the choice, and every token after it diverges. Hosted APIs also change model versions and serving stacks under you.</p>
<blockquote>⚠️ Production tip: never build a test that expects exact LLM output. Assert on structure (valid JSON, schema, required fields) and on meaning (an eval with a grader), and pin the model version.</blockquote>`,
        he: `<ul>
<li><strong>max tokens</strong> (<code>max_tokens</code>, <code>max_completion_tokens</code>, <code>num_predict</code>): תקרה קשיחה לאורך הפלט. מגיעים אליה והתשובה נחתכת באמצע משפט עם finish reason כמו <code>length</code>. תמיד תבדוק את זה, אחרת JSON קטוע מגיע ל-parser שלך. במודלי reasoning בדרך כלל גם token-ים של החשיבה נספרים.</li>
<li><strong>stop sequences</strong>: מחרוזות שעוצרות את הייצור כשהן נוצרות (<code>"\\n\\n"</code>, <code>"&lt;/answer&gt;"</code>, <code>"User:"</code>). שימושי ב-completion גולמי וכדי לעצור את המודל אחרי פריט אחד.</li>
<li><strong>frequency / presence penalty</strong> (בסגנון OpenAI, בטווח של בערך מינוס 2 עד 2): מורידים את ה-logits של token-ים שכבר הופיעו, לפי כמה פעמים או רק פעם אחת. <strong>repeat_penalty / repetition_penalty</strong> זה המקביל בהרצות מקומיות (1.0 = כבוי). ערכים קטנים נלחמים בלולאות; ערכים גדולים שוברים קוד, שבו לחזור על <code>}</code> ועל שמות משתנים זה נכון.</li>
<li><strong>seed</strong>: מקבע את ההגרלה, כך שאותה בקשה על אותה סביבה נותנת אותה דגימה. מצוין לטסטים ולדמו; לא מובטח בין גרסאות או בין חומרות.</li>
</ul>
<p><strong>למה temperature 0 עדיין לא דטרמיניסטי לגמרי.</strong> Greedy decoding דטרמיניסטי רק אם ה-logits זהים עד הביט האחרון בכל פעם. ב-GPU-ים לעתים קרובות הם לא: חיבור של floating point הוא לא אסוציאטיבי, וסדר הפעולות תלוי בגודל ה-batch ובבקשות האחרות שחולקות אותו, בבחירת ה-kernel ובמקביליות. כששני token-ים מובילים כמעט שווים, הבדל בביטים האחרונים הופך את הבחירה, וכל token אחריו מתפצל. APIs מנוהלים גם מחליפים גרסאות מודל ו-serving stacks בלי שתרגיש.</p>
<blockquote>⚠️ טיפ לפרודקשן: אף פעם אל תבנה טסט שמצפה לפלט מדויק של LLM. תבדוק מבנה (JSON תקין, schema, שדות חובה) ומשמעות (eval עם grader), ותקבע את גרסת המודל.</blockquote>`
      }
    },
    {
      h: { en: "Settings by task, a real request, and models that won't let you", he: "הגדרות לפי משימה, בקשה אמיתית, ומודלים שלא נותנים לשנות" },
      body: {
        en: `<table>
<tr><th>Task</th><th>Temperature</th><th>Other</th></tr>
<tr><td>Extraction, classification, routing, SQL from text</td><td>0-0.2</td><td>Structured output / JSON schema, tight max tokens</td></tr>
<tr><td>Code generation and fixes</td><td>0-0.3</td><td>No repetition penalty; run the tests</td></tr>
<tr><td>Support answers grounded in docs</td><td>0.2-0.5</td><td>top_p 0.9 or defaults</td></tr>
<tr><td>Summaries, rewriting</td><td>0.3-0.7</td><td>Defaults</td></tr>
<tr><td>Brainstorming, names, creative text</td><td>0.8-1.2</td><td>top_p 0.95 or min_p 0.05; ask for several options in one call</td></tr>
</table>
<p>An OpenAI-compatible chat request (works against Ollama, llama.cpp, vLLM and LM Studio locally, and many hosted APIs):</p>
<pre>curl http://localhost:11434/v1/chat/completions \\
  -H "Content-Type: application/json" \\
  -d '{
    "model": "llama3.2",
    "messages": [
      {"role": "system", "content": "Classify the ticket as one of: billing, outage, how-to. Reply with the label only."},
      {"role": "user", "content": "Since 09:00 every request to /api/orders returns 503."}
    ],
    "temperature": 0,
    "top_p": 1,
    "max_tokens": 5,
    "seed": 42,
    "stop": ["\\n"]
  }'</pre>
<p><strong>Not every model lets you turn the knobs.</strong> Some providers fix sampling on their newest, reasoning-focused models. For example, Anthropic documents that recent Claude models return a 400 error for non-default <code>temperature</code>, <code>top_p</code> or <code>top_k</code>, and other vendors restrict sampling parameters on their reasoning models too. On those models you steer with the prompt, a reasoning-effort setting and structured outputs instead. Check the model's API page before copying settings from an older example.</p>
<p>Try it in the playground: pick a prompt, move temperature, top-k and top-p, and watch the distribution over the next word change.</p>`,
        he: `<table>
<tr><th>משימה</th><th>Temperature</th><th>עוד</th></tr>
<tr><td>חילוץ מידע, סיווג, ניתוב, SQL מטקסט</td><td>0-0.2</td><td>Structured output או JSON schema, ו-max tokens הדוק</td></tr>
<tr><td>כתיבת קוד ותיקונים</td><td>0-0.3</td><td>בלי repetition penalty; להריץ את הטסטים</td></tr>
<tr><td>תשובות תמיכה שמעוגנות במסמכים</td><td>0.2-0.5</td><td>top_p 0.9 או ברירות מחדל</td></tr>
<tr><td>סיכומים, ניסוח מחדש</td><td>0.3-0.7</td><td>ברירות מחדל</td></tr>
<tr><td>סיעור מוחות, שמות, טקסט יצירתי</td><td>0.8-1.2</td><td>top_p 0.95 או min_p 0.05; לבקש כמה אפשרויות בקריאה אחת</td></tr>
</table>
<p>בקשת chat תואמת OpenAI (עובדת מקומית מול Ollama, llama.cpp, vLLM ו-LM Studio, ומול הרבה APIs מנוהלים):</p>
<pre>curl http://localhost:11434/v1/chat/completions \\
  -H "Content-Type: application/json" \\
  -d '{
    "model": "llama3.2",
    "messages": [
      {"role": "system", "content": "Classify the ticket as one of: billing, outage, how-to. Reply with the label only."},
      {"role": "user", "content": "Since 09:00 every request to /api/orders returns 503."}
    ],
    "temperature": 0,
    "top_p": 1,
    "max_tokens": 5,
    "seed": 42,
    "stop": ["\\n"]
  }'</pre>
<p><strong>לא כל מודל נותן לך לסובב את הכפתורים.</strong> חלק מהספקים מקבעים את ה-sampling במודלים הכי חדשים שלהם, שמכוונים ל-reasoning. למשל, Anthropic מתעדים שמודלי Claude חדשים מחזירים שגיאת 400 על ערכים שאינם ברירת המחדל ב-<code>temperature</code>, <code>top_p</code> או <code>top_k</code>, וגם ספקים אחרים מגבילים פרמטרי sampling במודלי ה-reasoning שלהם. במודלים כאלה מכוונים דרך ה-prompt, הגדרת reasoning effort ו-structured outputs. תבדוק את דף ה-API של המודל לפני שאתה מעתיק הגדרות מדוגמה ישנה.</p>
<p>נסה ב-playground: בחר prompt, הזז את temperature, top-k ו-top-p, ותראה איך ההתפלגות על המילה הבאה משתנה.</p>`
      }
    }
  ],
  diagram: `logits  ->  / T (temperature)  ->  softmax  ->  top-k  ->  top-p / min-p  ->  renormalize  ->  draw (seed)
                                                                                         |
                                       stop sequence? max_tokens? end-of-turn token?  <--+-- append, repeat

T=0.5  Sentinel ##########  Watchtower #####  Argus ##  Beacon #  Pulse .
T=1.0  Sentinel #######  Watchtower #####  Argus ###  Beacon ###  Pulse ##
T=1.5  Sentinel ######  Watchtower #####  Argus ####  Beacon ###  Pulse ##  Banana .`,
  playground: "sampler",
  handsOn: [
    { cmd: "for i in 1 2 3; do curl -s http://localhost:11434/api/generate -d '{\"model\":\"llama3.2\",\"prompt\":\"One-word name for a monitoring tool:\",\"stream\":false,\"options\":{\"temperature\":1.2}}' | jq -r .response; done", what: { en: "Ask three times at high temperature and get different names. Repeat with temperature 0 and compare.", he: "לשאול שלוש פעמים ב-temperature גבוה ולקבל שמות שונים. לחזור עם temperature 0 ולהשוות." } },
    { cmd: "curl -s http://localhost:8080/completion -d '{\"prompt\":\"The deploy failed, so we rolled\",\"n_predict\":1,\"n_probs\":5}' | jq '.completion_probabilities[0].top_logprobs'", what: { en: "With llama-server on port 8080, see the real top-5 candidates and their log-probabilities for the next token.", he: "עם llama-server על פורט 8080, לראות את 5 המועמדים האמיתיים המובילים ואת ה-log-probabilities שלהם ל-token הבא." } },
    { cmd: "ollama run llama3.2 then type: /set parameter temperature 0.2 and /set parameter top_p 0.5", what: { en: "Change sampling live inside an interactive session and feel the difference on the same question.", he: "לשנות sampling תוך כדי session אינטראקטיבי ולהרגיש את ההבדל על אותה שאלה." } }
  ],
  mnemonic: {
    en: "Temperature shapes, top-k / top-p / min-p cut, seed repeats, max_tokens stops. Low for facts, high for ideas.",
    he: "Temperature מעצב, top-k, top-p ו-min-p חותכים, seed חוזר, max_tokens עוצר. נמוך לעובדות, גבוה לרעיונות."
  },
  pitfalls: [
    { en: "Expecting temperature 0 to give byte-identical output forever: batching, GPU math and model updates still change it. Test structure and meaning, not exact strings.", he: "לצפות ש-temperature 0 ייתן פלט זהה עד ה-byte לנצח: batching, החשבון ב-GPU ועדכוני מודל עדיין משנים אותו. תבדוק מבנה ומשמעות, לא מחרוזות מדויקות." },
    { en: "Cranking temperature to 1.5+ for 'creativity': the junk tail gets sampled and one bad token ruins the rest. Ask for 10 options at a moderate temperature instead.", he: "להעלות temperature ל-1.5 ומעלה בשביל 'יצירתיות': הזנב של הזבל נדגם ו-token גרוע אחד הורס את ההמשך. עדיף לבקש 10 אפשרויות ב-temperature מתון." },
    { en: "Copying sampling settings to a newer model that rejects them: some recent models return a 400 for non-default temperature or top_p. Read the model's API docs.", he: "להעתיק הגדרות sampling למודל חדש יותר שדוחה אותן: חלק מהמודלים החדשים מחזירים 400 על temperature או top_p שאינם ברירת מחדל. תקרא את תיעוד ה-API של המודל." },
    { en: "Not checking the finish reason: a max_tokens cut returns half a JSON object that fails later in a confusing place.", he: "לא לבדוק את ה-finish reason: חיתוך של max_tokens מחזיר חצי אובייקט JSON שנכשל אחר כך במקום מבלבל." }
  ],
  interview: [
    {
      q: { en: "Explain temperature and top-p to a backend engineer in two sentences each.", he: "תסביר temperature ו-top-p למהנדס backend, בשני משפטים לכל אחד." },
      a: { en: "Temperature divides the model's scores before they become probabilities: below 1 the favourite gets even more likely, above 1 the long shots catch up, and 0 means always take the favourite. Top-p keeps only the smallest set of top candidates whose probabilities add up to p and draws from those, so the cut-off adapts to how sure the model is.", he: "Temperature מחלק את הציונים של המודל לפני שהם הופכים להסתברויות: מתחת ל-1 המועדף נעשה עוד יותר סביר, מעל 1 האפשרויות הרחוקות מתקרבות, ו-0 אומר תמיד לקחת את המועדף. Top-p משאיר רק את הקבוצה הכי קטנה של מועמדים מובילים שההסתברויות שלהם מסתכמות ל-p ומגריל מתוכם, כך שנקודת החיתוך מסתגלת לכמה המודל בטוח." }
    },
    {
      q: { en: "Your classification endpoint returns a different label for the same input about 1% of the time, at temperature 0. Why, and what do you do?", he: "ה-endpoint של הסיווג שלך מחזיר תווית שונה לאותו input בערך ב-1% מהפעמים, ב-temperature 0. למה, ומה תעשה?" },
      a: { en: "Greedy decoding is only as deterministic as the logits; batched GPU inference changes the floating-point order, so near-ties flip. Those 1% are inputs the model is genuinely unsure about. Constrain output to the label set (enum in a JSON schema), log the token probabilities to detect low-confidence cases and route them to a fallback or a human, improve the prompt with examples for the confusing class, and measure stability in the eval set rather than assuming it.", he: "Greedy decoding דטרמיניסטי רק כמו ה-logits; inference ב-batch על GPU משנה את סדר פעולות ה-floating point, אז מקרים כמעט שקולים מתהפכים. ה-1% האלה הם inputs שהמודל באמת לא בטוח לגביהם. להגביל את הפלט לקבוצת התוויות (enum ב-JSON schema), לרשום את הסתברויות ה-token-ים כדי לזהות מקרים עם ביטחון נמוך ולנתב אותם ל-fallback או לבן אדם, לשפר את ה-prompt עם דוגמאות למחלקה המבלבלת, ולמדוד יציבות ב-eval set במקום להניח אותה." }
    }
  ],
  quiz: [
    {
      q: { en: "What does lowering temperature from 1.0 to 0.3 do to the next-token distribution?", he: "מה הורדת temperature מ-1.0 ל-0.3 עושה להתפלגות של ה-token הבא?" },
      options: [
        { en: "Flattens it, so rare tokens become more likely", he: "משטיחה אותה, כך ש-token-ים נדירים נעשים סבירים יותר" },
        { en: "Sharpens it, so the most likely tokens take even more of the probability", he: "מחדדת אותה, כך שה-token-ים הסבירים ביותר לוקחים עוד יותר מההסתברות" },
        { en: "Removes all but the top 3 tokens", he: "מוחקת את כל ה-token-ים חוץ משלושת המובילים" },
        { en: "Makes the model use more of its context window", he: "גורמת למודל להשתמש ביותר מה-context window" }
      ],
      answer: 1,
      explain: { en: "Dividing logits by a number below 1 widens the gaps between them, so softmax concentrates mass on the top tokens. Removing candidates is what top-k does.", he: "חלוקת ה-logits במספר קטן מ-1 מגדילה את הפערים ביניהם, אז ה-softmax מרכז את המסה ב-token-ים המובילים. מחיקת מועמדים זה מה ש-top-k עושה." }
    },
    {
      q: { en: "Probabilities are 0.50, 0.30, 0.15, 0.05. Which tokens does top_p = 0.9 keep?", he: "ההסתברויות הן 0.50, 0.30, 0.15, 0.05. אילו token-ים top_p = 0.9 משאיר?" },
      options: [
        { en: "Only the first", he: "רק את הראשון" },
        { en: "The first two (0.80)", he: "את שני הראשונים (0.80)" },
        { en: "The first three (0.95)", he: "את שלושת הראשונים (0.95)" },
        { en: "All four", he: "את כל הארבעה" }
      ],
      answer: 2,
      explain: { en: "Top-p keeps the smallest set whose cumulative probability reaches at least p. 0.50 + 0.30 = 0.80 is below 0.9, adding 0.15 gives 0.95, so three tokens stay.", he: "Top-p משאיר את הקבוצה הכי קטנה שההסתברות המצטברת שלה מגיעה לפחות ל-p. 0.50 ועוד 0.30 זה 0.80, מתחת ל-0.9; עם 0.15 מגיעים ל-0.95, אז נשארים שלושה token-ים." }
    },
    {
      q: { en: "Which setting fits a job that extracts invoice fields into JSON?", he: "איזו הגדרה מתאימה לעבודה שמחלצת שדות מחשבונית ל-JSON?" },
      options: [
        { en: "temperature 1.2, high presence penalty", he: "temperature 1.2, ו-presence penalty גבוה" },
        { en: "temperature 0-0.2 with a JSON schema / structured output", he: "temperature 0-0.2 עם JSON schema או structured output" },
        { en: "temperature 0.9 and top_k 1000", he: "temperature 0.9 ו-top_k 1000" },
        { en: "No max_tokens so nothing gets cut", he: "בלי max_tokens כדי ששום דבר לא ייחתך" }
      ],
      answer: 1,
      explain: { en: "Extraction has one right answer per field, so low temperature plus a schema that constrains the shape. Penalties would push the model away from repeating keys and values it should repeat.", he: "בחילוץ יש תשובה נכונה אחת לכל שדה, אז temperature נמוך ועוד schema שמגביל את המבנה. Penalties היו דוחפים את המודל להימנע מלחזור על מפתחות וערכים שהוא צריך לחזור עליהם." }
    },
    {
      q: { en: "Why can identical requests at temperature 0 occasionally return different text?", he: "למה בקשות זהות ב-temperature 0 יכולות מדי פעם להחזיר טקסט שונה?" },
      options: [
        { en: "Temperature 0 secretly means 0.7", he: "Temperature 0 זה בעצם 0.7 בסתר" },
        { en: "Floating-point results on GPUs depend on batching and kernel order, so near-tied tokens can flip, and providers update models", he: "תוצאות floating point ב-GPU תלויות ב-batching ובסדר ה-kernels, אז token-ים כמעט שקולים יכולים להתהפך, וספקים גם מעדכנים מודלים" },
        { en: "The tokenizer is random", he: "ה-tokenizer אקראי" },
        { en: "The seed is ignored at temperature 0 so it picks randomly", he: "ב-temperature 0 מתעלמים מה-seed אז הבחירה אקראית" }
      ],
      answer: 1,
      explain: { en: "Greedy picks the argmax, but the logits themselves can differ in the last bits between runs. One flipped token changes everything after it.", he: "Greedy בוחר את ה-argmax, אבל ה-logits עצמם יכולים להיות שונים בביטים האחרונים בין הרצות. token אחד שהתהפך משנה את כל מה שאחריו." }
    }
  ],
  related: ["agents-how-llms-work", "agents-open-weights-local", "agents-prompting-by-example", "ai-agent-evals", "ai-llm-serving"]
});

INFRA.lessons.push({
  id: "agents-open-weights-local",
  track: "agents",
  order: 3,
  icon: "🖥️",
  level: 2,
  minutes: 15,
  title: { en: "Open-Weights Models on Your Own Machine: Ollama, llama.cpp, vLLM", he: "מודלי open weights על המכונה שלך: Ollama, llama.cpp, vLLM" },
  tldr: {
    en: "Download a quantized open-weights model and run it with Ollama or llama.cpp on a laptop, or vLLM on a GPU server, all behind an OpenAI-compatible endpoint. Memory is the constraint: weights (params x bits / 8) plus KV cache for the context. Local wins on privacy, offline use and cost at steady high volume; hosted APIs win on top quality and zero ops. Read the license: open weights is not open source.",
    he: "מורידים מודל open weights אחרי quantization ומריצים אותו עם Ollama או llama.cpp על לפטופ, או עם vLLM על שרת GPU, והכול מאחורי endpoint תואם OpenAI. הזיכרון הוא המגבלה: משקולות (parameters כפול bits חלקי 8) ועוד KV cache בשביל ה-context. מקומי מנצח בפרטיות, בעבודה בלי אינטרנט ובעלות בנפח גבוה וקבוע; APIs מנוהלים מנצחים באיכות העליונה ובאפס תפעול. תקרא את הרישיון: open weights זה לא open source."
  },
  analogy: {
    en: "A hosted API is eating at a restaurant: the best chefs, no dishes, but you pay per plate and your order leaves the house. Running locally is cooking at home: you buy the kitchen once (the GPU or a big-memory Mac), the ingredients never leave, and at volume it's cheap, but the food is only as good as the recipe you can fit on your stove, and you do the dishes.",
    he: "API מנוהל זה לאכול במסעדה: השפים הכי טובים, בלי כלים לשטוף, אבל משלמים לפי מנה וההזמנה שלך יוצאת מהבית. הרצה מקומית זה לבשל בבית: קונים את המטבח פעם אחת (GPU או Mac עם הרבה זיכרון), המצרכים לא יוצאים מהבית, ובכמויות זה זול, אבל האוכל טוב רק כמו המתכון שנכנס לך על הכיריים, ואת הכלים אתה שוטף."
  },
  sections: [
    {
      h: { en: "Ollama: the fastest path from zero to a local model", he: "Ollama: הדרך הכי מהירה מאפס למודל מקומי" },
      body: {
        en: `<p><strong>Ollama</strong> wraps a local inference engine in a daemon with a model registry, an API on <code>127.0.0.1:11434</code>, and an OpenAI-compatible endpoint at <code>/v1</code>.</p>
<pre>ollama pull llama3.2          # download (GGUF, already quantized)
ollama run llama3.2           # chat in the terminal
ollama ls                     # what's on disk
ollama ps                     # what's loaded, and where (example output)
NAME          SIZE     PROCESSOR          UNTIL
llama3.2      3.1 GB   100% GPU           4 minutes from now</pre>
<p>The PROCESSOR column is your first health check: <code>100% GPU</code> is good; something like <code>48%/52% CPU/GPU</code> means the model didn't fit in VRAM and part of it runs on the CPU, several times slower. Models unload after 5 minutes idle by default (<code>keep_alive</code> / <code>OLLAMA_KEEP_ALIVE</code>).</p>
<p>A <strong>Modelfile</strong> packages a model with your own defaults, like a Dockerfile for prompts:</p>
<pre>FROM llama3.2
PARAMETER temperature 0.2
PARAMETER num_ctx 8192
SYSTEM You are an SRE assistant. Answer in short bullet points. If you are not sure a flag exists, say so.</pre>
<pre>ollama create sre-helper -f ./Modelfile
ollama run sre-helper</pre>
<p>Two defaults that bite: the context window is 4096 tokens unless you set <code>num_ctx</code> or <code>OLLAMA_CONTEXT_LENGTH</code>, and the server binds to localhost only; exposing it with <code>OLLAMA_HOST=0.0.0.0:11434</code> puts an unauthenticated API on your network, so put a reverse proxy with auth in front.</p>`,
        he: `<p><strong>Ollama</strong> עוטף מנוע inference מקומי ב-daemon עם registry של מודלים, API על <code>127.0.0.1:11434</code>, ו-endpoint תואם OpenAI ב-<code>/v1</code>.</p>
<pre>ollama pull llama3.2          # download (GGUF, already quantized)
ollama run llama3.2           # chat in the terminal
ollama ls                     # what's on disk
ollama ps                     # what's loaded, and where (example output)
NAME          SIZE     PROCESSOR          UNTIL
llama3.2      3.1 GB   100% GPU           4 minutes from now</pre>
<p>עמודת PROCESSOR היא בדיקת הבריאות הראשונה שלך: <code>100% GPU</code> זה טוב; משהו כמו <code>48%/52% CPU/GPU</code> אומר שהמודל לא נכנס ל-VRAM וחלק ממנו רץ על ה-CPU, פי כמה יותר לאט. מודלים יורדים מהזיכרון אחרי 5 דקות בלי שימוש כברירת מחדל (<code>keep_alive</code> או <code>OLLAMA_KEEP_ALIVE</code>).</p>
<p><strong>Modelfile</strong> אורז מודל עם ברירות מחדל משלך, כמו Dockerfile בשביל prompts:</p>
<pre>FROM llama3.2
PARAMETER temperature 0.2
PARAMETER num_ctx 8192
SYSTEM You are an SRE assistant. Answer in short bullet points. If you are not sure a flag exists, say so.</pre>
<pre>ollama create sre-helper -f ./Modelfile
ollama run sre-helper</pre>
<p>שתי ברירות מחדל שנושכות: ה-context window הוא 4096 token-ים אם לא מגדירים <code>num_ctx</code> או <code>OLLAMA_CONTEXT_LENGTH</code>, והשרת מאזין רק ל-localhost. חשיפה עם <code>OLLAMA_HOST=0.0.0.0:11434</code> שמה API בלי אימות על הרשת שלך, אז תשים לפניו reverse proxy עם auth.</p>`
      }
    },
    {
      h: { en: "llama.cpp, LM Studio and vLLM: pick by job", he: "llama.cpp, LM Studio ו-vLLM: בוחרים לפי העבודה" },
      body: {
        en: `<p><strong>llama.cpp</strong> is the C/C++ engine underneath much of the local ecosystem. <code>llama-server</code> serves a GGUF file with a web UI, an OpenAI-compatible API (<code>/v1/chat/completions</code>), Prometheus metrics and fine-grained sampling control:</p>
<pre>llama-server -m ./model-Q4_K_M.gguf \\
  -c 8192 \\            # context size in tokens
  -ngl 99 \\            # offload all layers to the GPU
  --port 8080          # set it explicitly; the default port has changed between versions</pre>
<p>It can also pull straight from Hugging Face with <code>-hf &lt;user&gt;/&lt;repo&gt;:Q4_K_M</code>, and <code>-ngl N</code> lets you put only N layers on a small GPU and the rest on the CPU.</p>
<p><strong>LM Studio</strong> is a desktop app for the same job: browse and download GGUF models, chat, and start a local server with OpenAI-compatible endpoints (its docs use <code>http://localhost:1234/v1</code>). Good for trying models without a terminal.</p>
<p><strong>vLLM</strong> is a different class: a high-throughput server for GPUs that loads safetensors weights and serves many users at once with continuous batching and paged KV cache (details in <a href="#/lesson/ai-llm-serving">LLM serving</a> and <a href="#/lesson/k8s-gpu-inference">GPU inference on Kubernetes</a>).</p>
<pre>vllm serve &lt;org&gt;/&lt;model&gt; --dtype auto --api-key "$VLLM_KEY"
# OpenAI-compatible API on http://localhost:8000/v1</pre>
<table>
<tr><th>Tool</th><th>Best for</th><th>Weights</th></tr>
<tr><td>Ollama</td><td>Developers and small internal tools; one command</td><td>GGUF from its library or your own</td></tr>
<tr><td>llama.cpp</td><td>Full control, odd hardware, CPU and partial GPU offload</td><td>GGUF</td></tr>
<tr><td>LM Studio</td><td>Trying models with a GUI</td><td>GGUF</td></tr>
<tr><td>vLLM</td><td>Serving many concurrent users on data-center GPUs</td><td>safetensors, full or quantized</td></tr>
</table>`,
        he: `<p><strong>llama.cpp</strong> הוא המנוע ב-C/C++ שנמצא מתחת לחלק גדול מהאקוסיסטם המקומי. <code>llama-server</code> מגיש קובץ GGUF עם web UI, API תואם OpenAI (<code>/v1/chat/completions</code>), מטריקות של Prometheus ושליטה מדויקת ב-sampling:</p>
<pre>llama-server -m ./model-Q4_K_M.gguf \\
  -c 8192 \\            # context size in tokens
  -ngl 99 \\            # offload all layers to the GPU
  --port 8080          # set it explicitly; the default port has changed between versions</pre>
<p>הוא גם יודע למשוך ישר מ-Hugging Face עם <code>-hf &lt;user&gt;/&lt;repo&gt;:Q4_K_M</code>, ו-<code>-ngl N</code> מאפשר לשים רק N שכבות על GPU קטן ואת השאר על ה-CPU.</p>
<p><strong>LM Studio</strong> היא אפליקציית desktop לאותה עבודה: לחפש ולהוריד מודלים ב-GGUF, לדבר איתם, ולהרים שרת מקומי עם endpoints תואמי OpenAI (בתיעוד שלהם: <code>http://localhost:1234/v1</code>). טוב לנסות מודלים בלי טרמינל.</p>
<p><strong>vLLM</strong> זה סוג אחר: שרת עם throughput גבוה ל-GPU-ים, שטוען משקולות ב-safetensors ומשרת הרבה משתמשים במקביל עם continuous batching ו-KV cache מחולק לדפים (פרטים בשיעורים <a href="#/lesson/ai-llm-serving">LLM serving</a> ו-<a href="#/lesson/k8s-gpu-inference">GPU inference על Kubernetes</a>).</p>
<pre>vllm serve &lt;org&gt;/&lt;model&gt; --dtype auto --api-key "$VLLM_KEY"
# OpenAI-compatible API on http://localhost:8000/v1</pre>
<table>
<tr><th>כלי</th><th>הכי מתאים ל</th><th>משקולות</th></tr>
<tr><td>Ollama</td><td>מפתחים וכלים פנימיים קטנים; פקודה אחת</td><td>GGUF מהספרייה שלו או משלך</td></tr>
<tr><td>llama.cpp</td><td>שליטה מלאה, חומרה לא שגרתית, CPU ו-offload חלקי ל-GPU</td><td>GGUF</td></tr>
<tr><td>LM Studio</td><td>לנסות מודלים עם ממשק גרפי</td><td>GGUF</td></tr>
<tr><td>vLLM</td><td>לשרת הרבה משתמשים במקביל על GPU-ים של data center</td><td>safetensors, מלא או אחרי quantization</td></tr>
</table>`
      }
    },
    {
      h: { en: "Quantization: trading bits for memory", he: "Quantization: להחליף bits בזיכרון" },
      body: {
        en: `<p><strong>Quantization</strong> stores each weight in fewer bits: groups of weights share a scale, and each weight becomes a small integer. The model gets 2-4x smaller and faster (decode speed is mostly memory-bandwidth bound), at some quality cost.</p>
<p>Measured by the llama.cpp project on an 8B model:</p>
<table>
<tr><th>Type</th><th>Bits / weight</th><th>Size (GiB)</th><th>Use it when</th></tr>
<tr><td>F16 / BF16</td><td>16</td><td>15</td><td>Reference quality, or vLLM on big GPUs</td></tr>
<tr><td>Q8_0</td><td>8.5</td><td>7.95</td><td>Practically lossless; you have the memory</td></tr>
<tr><td>Q6_K</td><td>6.6</td><td>6.14</td><td>Very close to Q8 and smaller</td></tr>
<tr><td>Q5_K_M</td><td>5.7</td><td>5.33</td><td>A safe step up from Q4</td></tr>
<tr><td>Q4_K_M</td><td>4.9</td><td>4.58</td><td>The common default; good balance</td></tr>
<tr><td>Q3_K_M / Q2_K</td><td>4.0 / 3.2</td><td>3.74 / 2.95</td><td>Only when nothing else fits; quality drops noticeably</td></tr>
</table>
<p>Reading the names: the number is the main bit width, <strong>K</strong> means the "k-quant" block scheme, and <strong>S / M / L</strong> are small/medium/large mixes (some sensitive tensors kept at higher precision). llama.cpp's <code>-hf</code> download picks Q4_K_M when you don't name a quant, and it's the most common default you'll see in model repos.</p>
<p>Rules of thumb: a bigger model at Q4 usually beats a smaller model at Q8 for the same memory; quality loss shows up first in long reasoning, code and non-English text (test Hebrew specifically); and always compare on <em>your</em> eval set, not on vibes.</p>`,
        he: `<p><strong>Quantization</strong> שומר כל משקולת בפחות bits: קבוצות של משקולות חולקות scale, וכל משקולת הופכת למספר שלם קטן. המודל נעשה קטן ומהיר פי 2 עד 4 (מהירות ה-decode מוגבלת בעיקר ב-memory bandwidth), במחיר מסוים באיכות.</p>
<p>מדידות של פרויקט llama.cpp על מודל 8B:</p>
<table>
<tr><th>סוג</th><th>Bits למשקולת</th><th>גודל ב-GiB</th><th>מתי להשתמש</th></tr>
<tr><td>F16 / BF16</td><td>16</td><td>15</td><td>איכות ייחוס, או vLLM על GPU-ים גדולים</td></tr>
<tr><td>Q8_0</td><td>8.5</td><td>7.95</td><td>כמעט בלי אובדן איכות; כשיש לך את הזיכרון</td></tr>
<tr><td>Q6_K</td><td>6.6</td><td>6.14</td><td>קרוב מאוד ל-Q8 וקטן יותר</td></tr>
<tr><td>Q5_K_M</td><td>5.7</td><td>5.33</td><td>צעד בטוח מעל Q4</td></tr>
<tr><td>Q4_K_M</td><td>4.9</td><td>4.58</td><td>ברירת המחדל הנפוצה; איזון טוב</td></tr>
<tr><td>Q3_K_M / Q2_K</td><td>4.0 ו-3.2</td><td>3.74 ו-2.95</td><td>רק כששום דבר אחר לא נכנס; האיכות יורדת בצורה מורגשת</td></tr>
</table>
<p>איך לקרוא את השמות: המספר הוא רוחב ה-bits העיקרי, <strong>K</strong> מסמן את שיטת הבלוקים שנקראת k-quant, ו-<strong>S / M / L</strong> הם תמהילים קטן, בינוני וגדול (חלק מה-tensors הרגישים נשארים בדיוק גבוה יותר). ההורדה עם <code>-hf</code> ב-llama.cpp בוחרת Q4_K_M כשלא מציינים quant, וזו ברירת המחדל הכי נפוצה שתראה ב-repos של מודלים.</p>
<p>כללי אצבע: מודל גדול יותר ב-Q4 בדרך כלל מנצח מודל קטן יותר ב-Q8 באותו זיכרון; ירידת האיכות מופיעה קודם ב-reasoning ארוך, בקוד ובטקסט שאינו אנגלית (תבדוק עברית במיוחד); ותמיד תשווה על ה-eval set <em>שלך</em>, לא לפי תחושה.</p>`
      }
    },
    {
      h: { en: "Memory math: will it fit, and CPU vs GPU vs Apple silicon", he: "חשבון זיכרון: האם זה ייכנס, ו-CPU מול GPU מול Apple silicon" },
      body: {
        en: `<p>Total memory is three parts:</p>
<pre>memory  ~  weights  +  KV cache  +  runtime overhead (~0.5-1 GB+)
weights  = params x bits_per_weight / 8
KV cache = 2 (K and V) x layers x kv_heads x head_dim x bytes x context_tokens x concurrent_requests</pre>
<p>Worked example: an 8B model with grouped-query attention (32 layers, 8 KV heads of 128 dims) at Q4_K_M with an FP16 cache:</p>
<pre>weights   = 8B x 4.9 / 8                    ~ 4.9 GB
KV / token = 2 x 32 x 8 x 128 x 2 bytes     = 128 KiB
KV @ 8K context  = 8,192 x 128 KiB          = 1 GiB
KV @ 32K context                            = 4 GiB
total @ 8K ~ 6.5 GB  -> fits an 8 GB GPU;  @ 32K ~ 9.5 GB -> it doesn't</pre>
<p>So a long context can cost as much memory as the model itself, and each concurrent user needs their own cache. That's why servers like vLLM are about managing KV cache, not just weights.</p>
<p>Where it runs:</p>
<ul>
<li><strong>NVIDIA GPU</strong>: fastest per dollar for local inference; the limit is VRAM (8-24 GB on consumer cards, 48-80 GB+ in data-center cards). Decode speed tracks memory bandwidth.</li>
<li><strong>Apple silicon</strong>: CPU and GPU share one pool of <em>unified memory</em>, so a 64 GB Mac can hold a ~40 GB model that no consumer GPU can. Slower than a big NVIDIA card, but quiet and simple.</li>
<li><strong>CPU only</strong>: works for small models (1-8B at Q4) and batch jobs; expect a few tokens per second, bounded by RAM bandwidth.</li>
<li><strong>Split</strong>: llama.cpp / Ollama can put some layers on the GPU and the rest on the CPU; it runs, but the CPU part sets the pace.</li>
</ul>`,
        he: `<p>הזיכרון הכולל בנוי משלושה חלקים:</p>
<pre>memory  ~  weights  +  KV cache  +  runtime overhead (~0.5-1 GB+)
weights  = params x bits_per_weight / 8
KV cache = 2 (K and V) x layers x kv_heads x head_dim x bytes x context_tokens x concurrent_requests</pre>
<p>דוגמה מחושבת: מודל 8B עם grouped-query attention (32 שכבות, 8 KV heads של 128 ממדים) ב-Q4_K_M עם cache של FP16:</p>
<pre>weights   = 8B x 4.9 / 8                    ~ 4.9 GB
KV / token = 2 x 32 x 8 x 128 x 2 bytes     = 128 KiB
KV @ 8K context  = 8,192 x 128 KiB          = 1 GiB
KV @ 32K context                            = 4 GiB
total @ 8K ~ 6.5 GB  -> fits an 8 GB GPU;  @ 32K ~ 9.5 GB -> it doesn't</pre>
<p>כלומר context ארוך יכול לעלות זיכרון כמו המודל עצמו, ולכל משתמש במקביל צריך cache משלו. לכן שרתים כמו vLLM עוסקים בעיקר בניהול KV cache, לא רק במשקולות.</p>
<p>איפה זה רץ:</p>
<ul>
<li><strong>GPU של NVIDIA</strong>: הכי מהיר לכל דולר ל-inference מקומי; המגבלה היא VRAM (בין 8 ל-24 GB בכרטיסים ביתיים, 48-80 GB ומעלה בכרטיסי data center). מהירות ה-decode הולכת לפי ה-memory bandwidth.</li>
<li><strong>Apple silicon</strong>: ה-CPU וה-GPU חולקים מאגר אחד של <em>unified memory</em>, אז Mac עם 64 GB יכול להחזיק מודל של כ-40 GB שאף GPU ביתי לא מחזיק. איטי יותר מכרטיס NVIDIA גדול, אבל שקט ופשוט.</li>
<li><strong>CPU בלבד</strong>: עובד למודלים קטנים (1-8B ב-Q4) ולעבודות batch; תצפה לכמה token-ים לשנייה, מוגבל ברוחב הפס של ה-RAM.</li>
<li><strong>פיצול</strong>: llama.cpp ו-Ollama יכולים לשים חלק מהשכבות על ה-GPU ואת השאר על ה-CPU; זה רץ, אבל החלק של ה-CPU קובע את הקצב.</li>
</ul>`
      }
    },
    {
      h: { en: "One API for all of them: OpenAI-compatible endpoints", he: "API אחד לכולם: endpoints תואמי OpenAI" },
      body: {
        en: `<p>Ollama, llama.cpp, LM Studio and vLLM all expose <code>/v1/chat/completions</code> in the OpenAI request format. Your app changes only the base URL and model name:</p>
<pre>curl http://localhost:11434/v1/chat/completions \\
  -H "Content-Type: application/json" \\
  -d '{
    "model": "sre-helper",
    "messages": [{"role": "user", "content": "Why would a Pod be stuck in ContainerCreating?"}],
    "temperature": 0.2
  }'</pre>
<pre>from openai import OpenAI
client = OpenAI(base_url="http://localhost:11434/v1", api_key="unused-locally")
r = client.chat.completions.create(
    model="sre-helper",
    messages=[{"role": "user", "content": "Summarize this alert: ..."}])
print(r.choices[0].message.content, r.usage)</pre>
<p>That makes local-vs-hosted a config switch, which is exactly what you want: develop against a local model for free, run evals against both, and route by sensitivity or cost through an AI gateway.</p>
<blockquote>⚠️ Production tip: "compatible" means the common subset. Tool calling, JSON-schema output, logprobs and newer endpoints differ by server and by model (a small model may support the tool-call format and still call tools badly). Test the exact features you use.</blockquote>`,
        he: `<p>Ollama, llama.cpp, LM Studio ו-vLLM כולם חושפים <code>/v1/chat/completions</code> בפורמט הבקשה של OpenAI. האפליקציה שלך משנה רק את ה-base URL ואת שם המודל:</p>
<pre>curl http://localhost:11434/v1/chat/completions \\
  -H "Content-Type: application/json" \\
  -d '{
    "model": "sre-helper",
    "messages": [{"role": "user", "content": "Why would a Pod be stuck in ContainerCreating?"}],
    "temperature": 0.2
  }'</pre>
<pre>from openai import OpenAI
client = OpenAI(base_url="http://localhost:11434/v1", api_key="unused-locally")
r = client.chat.completions.create(
    model="sre-helper",
    messages=[{"role": "user", "content": "Summarize this alert: ..."}])
print(r.choices[0].message.content, r.usage)</pre>
<p>ככה ההחלטה בין מקומי למנוהל הופכת לשינוי config, וזה בדיוק מה שאתה רוצה: לפתח מול מודל מקומי בחינם, להריץ evals מול שניהם, ולנתב לפי רגישות או עלות דרך AI gateway.</p>
<blockquote>⚠️ טיפ לפרודקשן: "תואם" אומר את התת-קבוצה המשותפת. Tool calling, פלט לפי JSON schema, logprobs ו-endpoints חדשים שונים בין שרתים ובין מודלים (מודל קטן יכול לתמוך בפורמט של tool calls ועדיין לקרוא ל-tools גרוע). תבדוק בדיוק את הפיצ'רים שאתה משתמש בהם.</blockquote>`
      }
    },
    {
      h: { en: "Licenses, and when local actually wins", he: "רישיונות, ומתי מקומי באמת מנצח" },
      body: {
        en: `<p><strong>Open weights is not open source.</strong> The Open Source Initiative's Open Source AI Definition (v1.0) asks for the weights, the training and inference code, and enough information about the training data, all under OSI-approved terms. Most popular open-weights models publish only the weights under their own license. Before shipping, read the model card's license for: commercial use, user-count or revenue thresholds, an acceptable-use policy you must pass on to your users, attribution and naming rules, and whether outputs may be used to train other models. Apache-2.0 or MIT weights are the easy case; custom licenses need a lawyer's look.</p>
<table>
<tr><th>Local / self-hosted wins when</th><th>Hosted API wins when</th></tr>
<tr><td>Data must not leave your network (privacy, regulation, customer contracts)</td><td>You need the strongest available model for hard reasoning, code or long agent runs</td></tr>
<tr><td>Offline or air-gapped sites</td><td>Traffic is spiky or small, so paying per token beats idle GPUs</td></tr>
<tr><td>High, steady volume of simple tasks (classification, extraction, embeddings) where a small model is good enough</td><td>You don't want to run GPUs, upgrades, scaling and on-call for inference</td></tr>
<tr><td>You need a fixed, pinned model that never changes under you</td><td>You need features like huge context, built-in tools or multimodal at top quality</td></tr>
</table>
<p>Do the cost math honestly: a GPU server costs money 24/7 plus engineering time, while a small hosted model may cost cents per thousand requests. Many teams end up hybrid: local small models for private, high-volume or offline work, a hosted frontier model for the hard 10%, both behind one gateway (see <a href="#/lesson/ai-llmops">LLMOps</a>).</p>`,
        he: `<p><strong>Open weights זה לא open source.</strong> ה-Open Source AI Definition (גרסה 1.0) של ה-Open Source Initiative דורשת את המשקולות, את הקוד של האימון וה-inference, ומספיק מידע על דאטת האימון, והכול בתנאים שאושרו על ידי OSI. רוב מודלי ה-open weights הפופולריים מפרסמים רק את המשקולות, ברישיון משלהם. לפני שמוציאים לפרודקשן, תקרא ב-model card את הרישיון ותחפש: שימוש מסחרי, ספי משתמשים או הכנסות, מדיניות שימוש מקובל שאתה חייב להעביר למשתמשים שלך, כללי ייחוס ושמות, והאם מותר להשתמש בפלט כדי לאמן מודלים אחרים. משקולות תחת Apache-2.0 או MIT הן המקרה הקל; רישיונות מותאמים צריכים מבט של עורך דין.</p>
<table>
<tr><th>מקומי או self-hosted מנצח כש</th><th>API מנוהל מנצח כש</th></tr>
<tr><td>אסור שהדאטה ייצא מהרשת שלך: פרטיות, רגולציה, חוזים עם לקוחות</td><td>צריך את המודל הכי חזק שיש ל-reasoning קשה, לקוד או לריצות ארוכות של agent-ים</td></tr>
<tr><td>אתרים בלי אינטרנט או air-gapped</td><td>התנועה קטנה או קופצנית, אז תשלום לפי token זול יותר מ-GPU-ים שעומדים בטל</td></tr>
<tr><td>נפח גבוה וקבוע של משימות פשוטות (סיווג, חילוץ, embeddings) שמודל קטן מספיק להן</td><td>אתה לא רוצה לתפעל GPU-ים, שדרוגים, scaling ו-on-call בשביל inference</td></tr>
<tr><td>צריך מודל קבוע ונעול שלא משתנה מתחת לרגליים</td><td>צריך פיצ'רים כמו context ענק, tools מובנים או multimodal באיכות הכי גבוהה</td></tr>
</table>
<p>תעשה את חשבון העלות ביושר: שרת GPU עולה כסף 24/7 ועוד זמן הנדסה, בזמן שמודל מנוהל קטן יכול לעלות סנטים לאלף בקשות. הרבה צוותים מגיעים להיברידי: מודלים קטנים מקומיים לעבודה פרטית, בנפח גבוה או בלי אינטרנט, ומודל frontier מנוהל ל-10% הקשים, ושניהם מאחורי gateway אחד (ראה <a href="#/lesson/ai-llmops">LLMOps</a>).</p>`
      }
    }
  ],
  diagram: `your app / agent  --(OpenAI-format HTTP)-->  base_url
                                              |
     +----------------------+-----------------+-------------------+
     |                      |                 |                   |
 Ollama :11434/v1   llama-server :8080/v1  LM Studio :1234/v1  vLLM :8000/v1
 GGUF, laptop        GGUF, CPU/GPU split    GGUF, desktop       safetensors, GPU server
     |                      |                 |                   |
     +------ memory = weights (params x bits/8) + KV cache (per token, per user) ------+`,
  handsOn: [
    { cmd: "ollama pull llama3.2 && ollama run llama3.2 \"Explain a Kubernetes liveness probe in 3 bullets\" && ollama ps", what: { en: "Run your first local model and check the PROCESSOR column: 100% GPU or a CPU/GPU split?", he: "להריץ את המודל המקומי הראשון שלך ולבדוק את עמודת PROCESSOR: 100% GPU או פיצול CPU/GPU?" } },
    { cmd: "printf 'FROM llama3.2\\nPARAMETER temperature 0.2\\nPARAMETER num_ctx 8192\\nSYSTEM You are an SRE assistant. Be brief.\\n' > Modelfile && ollama create sre-helper -f Modelfile", what: { en: "Package your own assistant with a system prompt, low temperature and a bigger context.", he: "לארוז עוזר משלך עם system prompt, temperature נמוך ו-context גדול יותר." } },
    { cmd: "curl -s http://localhost:11434/v1/chat/completions -H 'Content-Type: application/json' -d '{\"model\":\"sre-helper\",\"messages\":[{\"role\":\"user\",\"content\":\"What does OOMKilled mean?\"}]}' | jq '.choices[0].message.content, .usage'", what: { en: "Call it through the OpenAI-compatible endpoint, the same way your code would, and read the token usage.", he: "לקרוא לו דרך ה-endpoint התואם OpenAI, בדיוק כמו שהקוד שלך יקרא, ולקרוא את צריכת ה-token-ים." } },
    { cmd: "llama-server -hf <user>/<repo>-GGUF:Q4_K_M -c 8192 -ngl 99 --port 8080 --metrics   # then, in another shell: curl -s localhost:8080/metrics | grep -i tokens", what: { en: "Serve a GGUF model from Hugging Face with llama.cpp and look at its Prometheus metrics (the endpoint is off unless you pass --metrics).", he: "להגיש מודל GGUF מ-Hugging Face עם llama.cpp ולהסתכל על המטריקות שלו ל-Prometheus (ה-endpoint כבוי אם לא מעבירים --metrics)." } }
  ],
  mnemonic: {
    en: "Params x bits / 8, plus cache per token. Q4_K_M to start, test before you trust, read the license before you ship.",
    he: "Parameters כפול bits חלקי 8, ועוד cache לכל token. מתחילים ב-Q4_K_M, בודקים לפני שסומכים, וקוראים את הרישיון לפני שמוציאים לפרודקשן."
  },
  pitfalls: [
    { en: "Sizing only for the weights: a 32K context and a few concurrent users can add more memory than the model itself, and the runner silently spills to the CPU or crashes.", he: "לתכנן זיכרון רק לפי המשקולות: context של 32K וכמה משתמשים במקביל יכולים להוסיף יותר זיכרון מהמודל עצמו, וה-runner גולש בשקט ל-CPU או קורס." },
    { en: "Exposing Ollama with OLLAMA_HOST=0.0.0.0 on a shared or cloud network: there is no auth, so anyone can use your GPU or pull and delete models. Bind to localhost and put an authenticating proxy in front.", he: "לחשוף את Ollama עם OLLAMA_HOST=0.0.0.0 ברשת משותפת או בענן: אין auth, אז כל אחד יכול להשתמש ב-GPU שלך או למשוך ולמחוק מודלים. תאזין ל-localhost ותשים לפניו proxy עם אימות." },
    { en: "Picking a quant by file size alone and skipping evals: Q2/Q3 models look fine on 'hello' and fall apart on your real Hebrew or code tasks.", he: "לבחור quant רק לפי גודל הקובץ ולדלג על evals: מודלים ב-Q2 או Q3 נראים בסדר על 'שלום' ומתפרקים על המשימות האמיתיות שלך בעברית או בקוד." },
    { en: "Assuming 'open' means free for any use: open-weights licenses can limit commercial use, scale or use of outputs. Check the license on the model card before shipping.", he: "להניח ש'פתוח' אומר חופשי לכל שימוש: רישיונות של open weights יכולים להגביל שימוש מסחרי, היקף או שימוש בפלט. תבדוק את הרישיון ב-model card לפני שמוציאים לפרודקשן." }
  ],
  interview: [
    {
      q: { en: "Your team wants an internal assistant that reads customer tickets, and legal says the data can't leave your VPC. Design it.", he: "הצוות רוצה עוזר פנימי שקורא tickets של לקוחות, והמחלקה המשפטית אומרת שהדאטה לא יוצא מה-VPC. תתכנן את זה." },
      a: { en: "Self-host an open-weights instruct model whose license allows commercial use. For a few users, Ollama or llama-server on one GPU VM; for many concurrent users, vLLM on a GPU node pool with autoscaling on queue depth. Size memory as weights plus KV cache for the target context and concurrency, starting at Q4_K_M or FP8 and validating quality on an eval set of real tickets (including Hebrew). Expose only an internal OpenAI-compatible endpoint behind auth and a gateway with rate limits and logging, keep prompts and outputs inside the VPC, and pin model versions so behavior doesn't drift.", he: "לעשות self-host למודל instruct עם open weights שהרישיון שלו מתיר שימוש מסחרי. לכמה משתמשים: Ollama או llama-server על VM אחד עם GPU; להרבה משתמשים במקביל: vLLM על node pool של GPU-ים עם autoscaling לפי עומק התור. לתכנן זיכרון כמשקולות ועוד KV cache ל-context ול-concurrency שמכוונים אליהם, להתחיל ב-Q4_K_M או FP8 ולאמת איכות על eval set של tickets אמיתיים (כולל עברית). לחשוף רק endpoint פנימי תואם OpenAI מאחורי auth ו-gateway עם rate limits ו-logging, להשאיר prompts ופלטים בתוך ה-VPC, ולנעול גרסאות מודל כדי שההתנהגות לא תזוז." }
    },
    {
      q: { en: "Will an 8B model at Q4_K_M with a 32K context fit on an 8 GB GPU?", he: "האם מודל 8B ב-Q4_K_M עם context של 32K ייכנס ב-GPU של 8 GB?" },
      a: { en: "No. Weights are about 4.9 GB; with grouped-query attention (32 layers, 8 KV heads, 128 dims, FP16) the KV cache is 128 KiB per token, so 32K tokens is 4 GiB. With runtime overhead that's ~9.5 GB. Options: cut the context to 8K (~6.5 GB total), quantize the KV cache to 8-bit, use a smaller model, or accept partial CPU offload and slower decode.", he: "לא. המשקולות הן בערך 4.9 GB; עם grouped-query attention (32 שכבות, 8 KV heads, 128 ממדים, FP16) ה-KV cache הוא 128 KiB לכל token, כלומר 32K token-ים זה 4 GiB. עם ה-overhead של ה-runtime זה בערך 9.5 GB. אפשרויות: להוריד את ה-context ל-8K (בערך 6.5 GB בסך הכול), לעשות quantization ל-KV cache ל-8-bit, להשתמש במודל קטן יותר, או לקבל offload חלקי ל-CPU ו-decode איטי יותר." }
    }
  ],
  quiz: [
    {
      q: { en: "`ollama ps` shows 35%/65% CPU/GPU for your model. What does it mean?", he: "הפקודה ollama ps מראה 35%/65% CPU/GPU למודל שלך. מה זה אומר?" },
      options: [
        { en: "The GPU is 65% busy", he: "ה-GPU עסוק ב-65%" },
        { en: "The model didn't fully fit in VRAM, so part of it runs from system memory on the CPU, which slows generation", he: "המודל לא נכנס כולו ל-VRAM, אז חלק ממנו רץ מזיכרון המערכת על ה-CPU, וזה מאט את הייצור" },
        { en: "65% of requests go to the GPU", he: "65% מהבקשות הולכות ל-GPU" },
        { en: "The model is 65% quantized", he: "המודל עבר quantization ב-65%" }
      ],
      answer: 1,
      explain: { en: "The PROCESSOR column shows where the model's layers are loaded. Anything other than 100% GPU means partial offload; reduce context, pick a smaller quant or model, or add VRAM.", he: "עמודת PROCESSOR מראה איפה השכבות של המודל טעונות. כל דבר שאינו 100% GPU אומר offload חלקי; תקטין context, תבחר quant או מודל קטן יותר, או תוסיף VRAM." }
    },
    {
      q: { en: "Approximately how big is a 70B model at Q4_K_M (about 4.9 bits per weight)?", he: "בערך כמה גדול מודל 70B ב-Q4_K_M (בערך 4.9 bits למשקולת)?" },
      options: [
        { en: "~9 GB", he: "~9 GB" },
        { en: "~43 GB", he: "~43 GB" },
        { en: "~140 GB", he: "~140 GB" },
        { en: "~280 GB", he: "~280 GB" }
      ],
      answer: 1,
      explain: { en: "70B x 4.9 / 8 is about 43 GB (llama.cpp measured 43.1 GB). 140 GB is FP16; 280 GB is FP32.", he: "70B כפול 4.9 חלקי 8 זה בערך 43 GB (llama.cpp מדדו 43.1 GB). 140 GB זה FP16; 280 GB זה FP32." }
    },
    {
      q: { en: "Why can you swap Ollama, llama.cpp, LM Studio and vLLM behind the same application code?", he: "למה אפשר להחליף בין Ollama, llama.cpp, LM Studio ו-vLLM מאחורי אותו קוד אפליקציה?" },
      options: [
        { en: "They all load the same file format", he: "כולם טוענים את אותו פורמט קובץ" },
        { en: "They all expose an OpenAI-compatible /v1/chat/completions endpoint, so only the base URL and model name change", he: "כולם חושפים endpoint של /v1/chat/completions שתואם OpenAI, אז משתנים רק ה-base URL ושם המודל" },
        { en: "They all use the same default port", he: "כולם משתמשים באותו פורט ברירת מחדל" },
        { en: "They are all made by the same company", he: "כולם מאותה חברה" }
      ],
      answer: 1,
      explain: { en: "Formats differ (GGUF vs safetensors) and ports differ (11434, 1234, 8000...), but the request/response shape is shared. Advanced features like tool calling still need testing per server.", he: "הפורמטים שונים (GGUF מול safetensors) וגם הפורטים (11434, 1234, 8000...), אבל המבנה של הבקשה והתשובה משותף. פיצ'רים מתקדמים כמו tool calling עדיין צריכים בדיקה בכל שרת." }
    },
    {
      q: { en: "A model is published as 'open weights' under a custom license. What is true?", he: "מודל מתפרסם כ-'open weights' תחת רישיון מותאם. מה נכון?" },
      options: [
        { en: "It is open source, so any use is allowed", he: "הוא open source, אז כל שימוש מותר" },
        { en: "You can download the weights, but the license may restrict commercial use, scale or use of outputs, and the training data is usually not published", he: "אפשר להוריד את המשקולות, אבל הרישיון יכול להגביל שימוש מסחרי, היקף או שימוש בפלט, ודאטת האימון בדרך כלל לא מתפרסמת" },
        { en: "You may only run it through the vendor's API", he: "מותר להריץ אותו רק דרך ה-API של הספק" },
        { en: "Licenses don't apply to model weights", he: "רישיונות לא חלים על משקולות של מודל" }
      ],
      answer: 1,
      explain: { en: "Open weights means the parameters are downloadable. Open source (per the OSI definition) also requires code, data information and OSI-approved terms. Always read the model card's license.", he: "Open weights אומר שאפשר להוריד את הפרמטרים. Open source, לפי ההגדרה של OSI, דורש גם קוד, מידע על הדאטה ותנאים שאושרו על ידי OSI. תמיד תקרא את הרישיון ב-model card." }
    }
  ],
  related: ["agents-how-llms-work", "agents-sampling-temperature", "ai-llm-serving", "k8s-gpu-inference", "ml-llm-library-map", "ai-llmops"]
});

// ---------------------------------------------------------------------------
// Glossary
// ---------------------------------------------------------------------------

INFRA.glossary.push(
  { term: "Tokenizer", track: "agents", aliases: ["tokenizers", "BPE"], lesson: "agents-how-llms-work",
    def: { en: "The component that splits text into tokens from a fixed vocabulary (usually byte-level BPE) and maps them to ids; it decides how many tokens, and so how much money and context, a text costs.", he: "הרכיב שמפרק טקסט ל-token-ים מתוך אוצר מילים קבוע (בדרך כלל BPE ברמת byte) וממפה אותם למזהים; הוא קובע כמה token-ים, ולכן כמה כסף ו-context, עולה טקסט." } },
  { term: "Context window", track: "agents", aliases: ["context length", "context size"], lesson: "agents-how-llms-work",
    def: { en: "The maximum number of tokens a model can attend to in one request: system prompt, tools, history, retrieved text and the answer together. Overflow is rejected, truncated or compacted.", he: "המספר המקסימלי של token-ים שמודל יכול להתייחס אליהם בבקשה אחת: system prompt, tools, היסטוריה, טקסט שנשלף והתשובה ביחד. מה שחורג נדחה, נחתך או מכווץ." } },
  { term: "Hallucination", track: "agents", aliases: ["hallucinations", "hallucinate"], lesson: "agents-how-llms-work",
    def: { en: "A fluent, confident model output that is false (a fake flag, API or fact), caused by predicting likely text rather than checked facts. Reduced by grounding, tools and verification, not by temperature alone.", he: "פלט שוטף ובטוח בעצמו של מודל שהוא שגוי (flag, API או עובדה מומצאים), שנובע מחיזוי טקסט סביר במקום עובדות שנבדקו. מצמצמים אותו עם grounding, tools ואימות, לא רק עם temperature." } },
  { term: "Logits", track: "agents", aliases: ["logit"], lesson: "agents-sampling-temperature",
    def: { en: "The raw scores a model outputs for every vocabulary token at each step; softmax (after dividing by temperature) turns them into next-token probabilities.", he: "הציונים הגולמיים שמודל מוציא לכל token באוצר המילים בכל צעד; softmax, אחרי חלוקה ב-temperature, הופך אותם להסתברויות ל-token הבא." } },
  { term: "Sampling temperature", track: "agents", lesson: "agents-sampling-temperature",
    def: { en: "A divisor applied to logits before softmax: below 1 sharpens the distribution toward the top token, above 1 flattens it, 0 means greedy decoding.", he: "מחלק שמופעל על ה-logits לפני softmax: מתחת ל-1 מחדד את ההתפלגות לכיוון ה-token המוביל, מעל 1 משטיח אותה, ו-0 אומר greedy decoding." } },
  { term: "Top-p (nucleus sampling)", track: "agents", aliases: ["top_p", "nucleus sampling", "top-p"], lesson: "agents-sampling-temperature",
    def: { en: "Sampling only from the smallest set of most likely tokens whose probabilities add up to at least p, so the candidate set shrinks when the model is confident and widens when it isn't.", he: "דגימה רק מתוך הקבוצה הכי קטנה של ה-token-ים הסבירים ביותר שההסתברויות שלהם מסתכמות לפחות ל-p, כך שקבוצת המועמדים מצטמצמת כשהמודל בטוח ומתרחבת כשהוא לא." } },
  { term: "Quantization", track: "agents", aliases: ["quantized", "Q4_K_M", "Q8_0"], lesson: "agents-open-weights-local",
    def: { en: "Storing model weights in fewer bits (8, 6, 5, 4...) with shared per-block scales, making models 2-4x smaller and faster at some quality cost; Q4_K_M (~4.9 bits/weight) is a common GGUF default.", he: "שמירת משקולות של מודל בפחות bits (8, 6, 5, 4...) עם scale משותף לכל בלוק, כך שהמודל קטן ומהיר פי 2 עד 4 במחיר מסוים באיכות; Q4_K_M (בערך 4.9 bits למשקולת) הוא ברירת מחדל נפוצה ב-GGUF." } },
  { term: "Ollama", track: "agents", lesson: "agents-open-weights-local",
    def: { en: "A local LLM runner: pulls quantized GGUF models, runs them on CPU/GPU/Apple silicon, and serves a native API plus an OpenAI-compatible one on localhost:11434; Modelfiles package a model with a system prompt and parameters.", he: "Runner מקומי ל-LLMs: מושך מודלי GGUF אחרי quantization, מריץ אותם על CPU, GPU או Apple silicon, ומגיש API משלו ועוד API תואם OpenAI על localhost:11434; Modelfile אורז מודל עם system prompt ופרמטרים." } }
);
