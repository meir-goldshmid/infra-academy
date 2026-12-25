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
  intro: {
    en: `<p>Your team's new support bot works nicely in the demo. In the first week the bill is higher than planned, mostly from customers who write in Hebrew. Then somebody pastes a long log and the bot forgets its own instructions, and a day later it recommends a <code>kubectl</code> flag that doesn't exist. Three complaints, and it isn't clear that they have anything in common.</p>
<p>They do. All three follow from the way a language model works: it cuts text into pieces, sees a limited number of them at a time, and guesses the next one. In this lesson we'll follow a sentence through the model step by step. By the end you'll be able to explain each complaint, and know what to change.</p>`,
    he: `<p>בוט התמיכה החדש של הצוות עובד יפה בדמו. בשבוע הראשון החשבון גבוה מהמתוכנן, בעיקר בגלל לקוחות שכותבים בעברית. אחר כך מישהו מדביק לוג ארוך והבוט שוכח את ההוראות של עצמו, ויום אחרי זה הוא ממליץ על flag של <code>kubectl</code> שלא קיים. שלוש תלונות, ולא ברור שיש ביניהן קשר.</p>
<p>יש קשר. שלושתן נובעות מהדרך שבה מודל שפה עובד: הוא חותך טקסט לחתיכות, רואה מספר מוגבל של חתיכות בכל פעם, ומנחש את הבאה. בשיעור הזה נלווה משפט אחד דרך המודל, צעד אחרי צעד. בסוף תדע להסביר כל אחת מהתלונות, וגם מה לשנות.</p>`
  },
  analogy: {
    en: "Picture the world's most well-read autocomplete. It has read a huge library once, and instead of keeping the books it kept billions of tiny dials tuned by that reading. You hand it the start of a page; it looks at the page (never at the library) and guesses the next word piece, writes it down, and guesses again. It never looks anything up, so when the page asks about something it barely saw, it still writes something that sounds right.",
    he: "תדמיין את ה-autocomplete הכי קורא בעולם. הוא קרא פעם אחת ספרייה ענקית, ובמקום לשמור את הספרים הוא שמר מיליארדי כפתורי כיוון קטנים שכוונו מהקריאה הזאת. אתה נותן לו התחלה של עמוד; הוא מסתכל על העמוד (אף פעם לא על הספרייה), מנחש את חתיכת המילה הבאה, כותב אותה ומנחש שוב. הוא לא מחפש כלום, אז כשהעמוד שואל על משהו שהוא כמעט לא ראה, הוא עדיין כותב משהו שנשמע נכון."
  },
  sections: [
    {
      h: { en: "Tokens: how text becomes numbers", he: "Token-ים: איך טקסט הופך למספרים" },
      body: {
        en: `<p>The first surprise is that a model never sees letters. Before anything else, a <strong>tokenizer</strong> cuts the text into pieces from a fixed vocabulary (tens of thousands to a few hundred thousand entries) and replaces each piece with its id. Such a piece is called a <strong>token</strong>.</p>
<p>Most modern LLMs build that vocabulary with byte-level <strong>BPE</strong>: start from bytes, repeatedly merge the most frequent neighbouring pairs, and stop at the target size. So a common word becomes one token, and a rare word is split into several.</p>
<p>Here is real output from OpenAI's open-source <code>tiktoken</code> library with the encoding <code>o200k_base</code>. Count the pieces:</p>
<pre>"The server is down, please check the logs."   = 10 tokens
The | server | is | down | , | please | check | the | logs | .</pre>
<p>Almost every word is one token. Now the same sentence in Hebrew, <strong>"השרת למטה, תבדוק בבקשה את הלוגים"</strong>. It takes <strong>16 tokens</strong>: ה · שרת · למ · טה · , · ת · בד · וק · בב · ק · שה · את · הל · וג · ים, plus the final period.</p>
<p>That is <strong>1.6x</strong> the tokens for the same meaning. With the older <code>cl100k_base</code>, which splits many Hebrew letters into raw UTF-8 bytes, it's 31 tokens, or <strong>3.1x</strong>. Every tokenizer is different, so measure with the one your model uses.</p>
<p>This explains the first complaint, because <strong>billing and limits are counted in tokens</strong>: price per million input or output tokens, rate limits in TPM (tokens per minute), context size. In English, a rough rule is 4 characters or 0.75 words per token. Hebrew costs more, and so do code with odd identifiers and base64 blobs. A log dump full of UUIDs adds up fast.</p>
<p>It also explains a known weakness. Models are bad at character-level tasks, such as counting letters or reversing a string, because they see pieces and not letters. So the text is now a list of ids. What does the model do with them?</p>`,
        he: `<p>ההפתעה הראשונה: המודל אף פעם לא רואה אותיות. לפני הכול, <strong>tokenizer</strong> חותך את הטקסט לחתיכות מתוך אוצר מילים קבוע (מעשרות אלפים ועד כמה מאות אלפי ערכים) ומחליף כל חתיכה במזהה שלה. לחתיכה כזאת קוראים <strong>token</strong>.</p>
<p>רוב ה-LLMs המודרניים בונים את אוצר המילים הזה עם <strong>BPE</strong> ברמת byte: מתחילים מ-bytes, ממזגים שוב ושוב את הזוגות השכנים הנפוצים ביותר, ועוצרים בגודל שנקבע. לכן מילה נפוצה הופכת ל-token אחד, ומילה נדירה מתפרקת לכמה.</p>
<p>הנה פלט אמיתי מהספרייה הפתוחה <code>tiktoken</code> של OpenAI, עם ה-encoding שנקרא <code>o200k_base</code>. ספור את החתיכות:</p>
<pre>"The server is down, please check the logs."   = 10 tokens
The | server | is | down | , | please | check | the | logs | .</pre>
<p>כמעט כל מילה היא token אחד. עכשיו אותו משפט בעברית, <strong>"השרת למטה, תבדוק בבקשה את הלוגים"</strong>. הוא לוקח <strong>16 token-ים</strong>: ה · שרת · למ · טה · , · ת · בד · וק · בב · ק · שה · את · הל · וג · ים, ועוד הנקודה בסוף.</p>
<p>זה <strong>פי 1.6</strong> token-ים בשביל אותה משמעות. עם <code>cl100k_base</code> הישן יותר, שמפרק הרבה אותיות עבריות ל-bytes גולמיים של UTF-8, אלה כבר 31 token-ים, כלומר <strong>פי 3.1</strong>. כל tokenizer שונה, אז מדוד עם זה שהמודל שלך משתמש בו.</p>
<p>כאן נמצא ההסבר לתלונה הראשונה, כי <strong>חיוב ומגבלות נמדדים ב-token-ים</strong>: מחיר למיליון token-ים של input ושל output, מגבלת קצב ב-TPM (כמה token-ים בדקה), וגודל ה-context. באנגלית, כלל אצבע הוא 4 תווים או 0.75 מילה ל-token. עברית עולה יותר, וכך גם קוד עם שמות משונים ו-blobs של base64. לוג מלא ב-UUIDs מצטבר מהר.</p>
<p>זה מסביר גם חולשה מוכרת. מודלים גרועים במשימות ברמת התו, כמו לספור אותיות או להפוך מחרוזת, כי הם רואים חתיכות ולא אותיות. אז עכשיו הטקסט הוא רשימה של מזהים. מה המודל עושה איתם?</p>`
      }
    },
    {
      h: { en: "Next-token prediction: the only thing it does", he: "חיזוי ה-token הבא: הדבר היחיד שהוא עושה" },
      body: {
        en: `<p>It guesses which one comes next, and that is the only thing it does. Inside, an LLM is a <strong>transformer</strong>: a stack of identical layers (32 in a typical 8B model). Each token id becomes a vector, and the layers let every token "look at" the tokens before it. That mechanism is called attention.</p>
<p>At the end the model outputs one score for every entry in the vocabulary. These scores are the <strong>logits</strong>, and a function called softmax turns them into probabilities for the <em>next</em> token. For one unfinished sentence it could look like this:</p>
<pre>prompt:  "The deploy failed, so we rolled"
next-token probabilities (illustrative):
  " back"     86%
  " out"       7%
  " forward"   4%
  " over"      2%
  ...</pre>
<p>The model hasn't chosen anything yet. It only says how likely each continuation is. A <strong>sampler</strong> then picks one token (<a href="#/lesson/agents-sampling-temperature">sampling and temperature</a> shows how), the token is added to the input, and the whole thing runs again. A 500-token answer is 500 passes through the network.</p>
<p>This loop is why <strong>reading is fast and writing is slow</strong>. The prompt is processed in parallel, in one big pass (prefill). The answer is produced one token at a time (decode). So time-to-first-token and tokens-per-second are separate metrics, and output tokens cost several times more than input tokens.</p>
<p>It also means that <strong>the model has no plan beyond the next token</strong>, unless it writes one out. Reasoning models do exactly that: they write intermediate "thinking" tokens before the answer.</p>
<p>The path of a real request, with its gateway, queue, GPU and streaming, is in <a href="#/lesson/flow-llm-request">the LLM request flow</a>. Here we stay inside the model. Where do these probabilities come from?</p>`,
        he: `<p>הוא מנחש איזה מזהה בא אחר כך, וזה הדבר היחיד שהוא עושה. מבפנים, LLM הוא <strong>transformer</strong>: ערימה של שכבות זהות (32 במודל טיפוסי של 8B). כל מזהה של token הופך לווקטור, והשכבות מאפשרות לכל token "להסתכל" על ה-token-ים שלפניו. למנגנון הזה קוראים attention.</p>
<p>בסוף המודל מוציא ציון אחד לכל ערך באוצר המילים. הציונים האלה הם ה-<strong>logits</strong>, ופונקציה בשם softmax הופכת אותם להסתברויות של ה-token <em>הבא</em>. עבור משפט אחד שנקטע באמצע זה יכול להיראות כך:</p>
<pre>prompt:  "The deploy failed, so we rolled"
next-token probabilities (illustrative):
  " back"     86%
  " out"       7%
  " forward"   4%
  " over"      2%
  ...</pre>
<p>המודל עדיין לא בחר כלום. הוא רק אומר כמה סביר כל המשך. אחר כך <strong>sampler</strong> בוחר token אחד (איך בדיוק? על זה השיעור <a href="#/lesson/agents-sampling-temperature">sampling ו-temperature</a>), ה-token מתווסף ל-input, וכל התהליך רץ שוב. תשובה של 500 token-ים היא 500 מעברים ברשת.</p>
<p>בגלל הלולאה הזאת <strong>הקריאה מהירה והכתיבה איטית</strong>. ה-prompt מעובד במקביל, במעבר גדול אחד (prefill). התשובה נוצרת token אחרי token (decode). לכן הזמן עד ה-token הראשון ומספר ה-token-ים לשנייה הם מטריקות נפרדות, ולכן token של output עולה פי כמה מ-token של input.</p>
<p>מכאן גם ש<strong>למודל אין תוכנית מעבר ל-token הבא</strong>, אלא אם הוא כותב אותה. מודלי reasoning עושים בדיוק את זה: הם כותבים token-ים של "חשיבה" לפני התשובה.</p>
<p>המסלול של בקשה אמיתית, עם gateway, תור, GPU ו-streaming, נמצא בשיעור <a href="#/lesson/flow-llm-request">זרימת בקשת LLM</a>. כאן נישאר בתוך המודל. מאיפה מגיעות ההסתברויות האלה?</p>`
      }
    },
    {
      h: { en: "Weights: what is actually inside the model file", he: "משקולות: מה באמת יש בתוך קובץ המודל" },
      body: {
        en: `<p>From the <strong>weights</strong>, also called <strong>parameters</strong>. They are just numbers stored in big matrices: the token embedding table, the attention projections and the feed-forward layers of every block. When a model is called "8B", it has about 8 billion of them. Nobody writes these numbers; training finds them.</p>
<p>That makes the size of a model simple arithmetic: <code>parameters x bytes per parameter</code>. The table shows what happens to the same model when each number is stored in fewer bytes:</p>
<table>
<tr><th>Precision</th><th>Bytes / param</th><th>7B model</th><th>8B model (measured, llama.cpp)</th></tr>
<tr><td>FP32</td><td>4</td><td>~28 GB</td><td>32.1 GB</td></tr>
<tr><td>FP16 / BF16</td><td>2</td><td>~14 GB</td><td>~16 GB</td></tr>
<tr><td>8-bit (Q8_0)</td><td>~1.06</td><td>~7.5 GB</td><td>~8.5 GB</td></tr>
<tr><td>4-bit (Q4_K_M)</td><td>~0.6</td><td>~4 GB</td><td>~4.9 GB</td></tr>
</table>
<p>From the first row to the last, an 8B model shrinks from 32 GB to about 5 GB. That's the difference between a server GPU and a laptop. Storing weights in fewer bits is called quantization, and it costs some quality.</p>
<p>When you download weights you'll meet two file formats. <strong>safetensors</strong> is a JSON header plus raw tensor bytes, usually in full or half precision. A model is split into shards (<code>model-00001-of-00004.safetensors</code>) that sit next to <code>config.json</code> and <code>tokenizer.json</code>. It loads without executing code, unlike the old pickle <code>.bin</code> files, and it's what vLLM and Transformers load. <strong>GGUF</strong> is one file that holds the tensors <em>and</em> the metadata (architecture, tokenizer, chat template), usually quantized. llama.cpp, Ollama and LM Studio run it.</p>
<p>Not every vendor gives you these files. <strong>Open-weights</strong> models publish them, so you can <a href="#/lesson/agents-open-weights-local">run them yourself</a>. Closed models are reachable only through the vendor's API. And open weights is not the same as open source: the training data and code are usually not published, and the license may restrict use.</p>
<p>So a model is a file full of numbers that training found. Does it keep learning when you talk to it?</p>`,
        he: `<p>מה<strong>משקולות</strong> (weights, או <strong>parameters</strong>). אלה פשוט מספרים שמאוחסנים במטריצות גדולות: טבלת ה-embeddings של ה-token-ים, ההטלות של ה-attention ושכבות ה-feed-forward בכל בלוק. כשמודל נקרא "8B", יש בו בערך 8 מיליארד כאלה. אף אחד לא כותב את המספרים האלה; האימון מוצא אותם.</p>
<p>לכן גודל המודל הוא חשבון פשוט: <code>parameters x bytes per parameter</code>. הטבלה מראה מה קורה לאותו מודל כששומרים כל מספר בפחות bytes:</p>
<table>
<tr><th>דיוק</th><th>Bytes לפרמטר</th><th>מודל 7B</th><th>מודל 8B, נמדד ב-llama.cpp</th></tr>
<tr><td>FP32</td><td>4</td><td>~28 GB</td><td>~32 GB</td></tr>
<tr><td>FP16 / BF16</td><td>2</td><td>~14 GB</td><td>~16 GB</td></tr>
<tr><td>Q8_0, כלומר 8-bit</td><td>~1.06</td><td>~7.5 GB</td><td>~8.5 GB</td></tr>
<tr><td>Q4_K_M, כלומר 4-bit</td><td>~0.6</td><td>~4 GB</td><td>~4.9 GB</td></tr>
</table>
<p>מהשורה הראשונה ועד האחרונה, מודל 8B מתכווץ מ-32 GB לבערך 5 GB. זה ההבדל בין GPU של שרת לבין לפטופ. לשמירת משקולות בפחות bits קוראים quantization, והיא עולה קצת באיכות.</p>
<p>כשמורידים משקולות פוגשים שני פורמטים של קבצים. <strong>safetensors</strong> הוא header של JSON ואחריו bytes גולמיים של tensors, בדרך כלל בדיוק מלא או חצי. המודל מפוצל ל-shards (<code>model-00001-of-00004.safetensors</code>) שיושבים ליד <code>config.json</code> ו-<code>tokenizer.json</code>. הוא נטען בלי להריץ קוד, בניגוד לקבצי <code>.bin</code> הישנים של pickle, ואותו טוענים vLLM ו-Transformers. <strong>GGUF</strong> הוא קובץ אחד שמחזיק את ה-tensors <em>וגם</em> את ה-metadata (ארכיטקטורה, tokenizer, chat template), בדרך כלל אחרי quantization. אותו מריצים llama.cpp, Ollama ו-LM Studio.</p>
<p>לא כל ספק נותן לך את הקבצים האלה. מודלים עם <strong>open weights</strong> מפרסמים אותם, ולכן אפשר <a href="#/lesson/agents-open-weights-local">להריץ אותם בעצמך</a>. למודלים סגורים מגיעים רק דרך ה-API של הספק. וגם open weights זה עדיין לא open source: בדרך כלל לא מפרסמים את הדאטה ואת הקוד של האימון, והרישיון יכול להגביל שימוש.</p>
<p>אז מודל הוא קובץ מלא במספרים שהאימון מצא. האם הוא ממשיך ללמוד כשאתה מדבר איתו?</p>`
      }
    },
    {
      h: { en: "Training, fine-tuning, inference; base, instruct and reasoning models", he: "אימון, fine-tuning, inference; מודלי base, instruct ו-reasoning" },
      body: {
        en: `<p>No. Three very different jobs touch the same weights, and only two of them change anything. Look at the middle column:</p>
<table>
<tr><th>Phase</th><th>What changes</th><th>Cost</th></tr>
<tr><td>Pre-training</td><td>All weights, from random, on trillions of tokens of text</td><td>Thousands of GPUs for weeks or months</td></tr>
<tr><td>Fine-tuning / post-training</td><td>All weights or a small adapter (LoRA), on thousands to millions of curated examples</td><td>One GPU to a small cluster, hours to days</td></tr>
<tr><td>Inference</td><td>Nothing. Weights are read-only</td><td>Per request, per token</td></tr>
</table>
<p>The last row is where your application lives, and there the weights are read-only. In other words, <strong>using a model never teaches it anything.</strong> If the bot "remembers" a customer, an application put that text back into the prompt (see <a href="#/lesson/agents-context-memory">context and memory</a>).</p>
<p>The first two rows also explain the names on download pages. A <strong>base model</strong> went only through pre-training, so it continues text. Ask it a question and it may answer with three more questions, because that's how quiz pages look.</p>
<p>An <strong>instruct</strong> or <strong>chat model</strong> was then post-trained on conversations and human preferences, so it follows instructions. It expects a chat format, where system, user and assistant turns are wrapped in special tokens by a <em>chat template</em>. This is the one you want for bots.</p>
<p>A <strong>reasoning ("thinking") model</strong> was trained further to write a long chain of intermediate tokens before it answers. It's better at multi-step math, code and planning. It's also slower, and you pay for the thinking tokens.</p>
<p>Whether to fine-tune, add retrieval or just write a better prompt is a separate decision: <a href="#/lesson/ai-finetune-vs-rag">fine-tuning vs RAG</a>. For most bots the prompt is where the work happens, and the prompt has a size limit.</p>`,
        he: `<p>לא. שלוש עבודות שונות לגמרי נוגעות באותן משקולות, ורק שתיים מהן משנות משהו. הסתכל על העמודה האמצעית:</p>
<table>
<tr><th>שלב</th><th>מה משתנה</th><th>עלות</th></tr>
<tr><td>Pre-training</td><td>כל המשקולות, מאקראי, על טריליוני token-ים של טקסט</td><td>אלפי GPU-ים במשך שבועות או חודשים</td></tr>
<tr><td>Fine-tuning ו-post-training</td><td>כל המשקולות או adapter קטן כמו LoRA, על אלפים עד מיליוני דוגמאות שנבחרו בקפידה</td><td>מ-GPU אחד עד cluster קטן, שעות עד ימים</td></tr>
<tr><td>Inference</td><td>כלום. המשקולות לקריאה בלבד</td><td>לכל בקשה, לכל token</td></tr>
</table>
<p>האפליקציה שלך חיה בשורה האחרונה, ושם המשקולות הן לקריאה בלבד. במילים אחרות, <strong>שימוש במודל אף פעם לא מלמד אותו כלום.</strong> אם הבוט "זוכר" לקוח, זה כי אפליקציה החזירה את הטקסט הזה לתוך ה-prompt (ראה <a href="#/lesson/agents-context-memory">context וזיכרון</a>).</p>
<p>שתי השורות הראשונות מסבירות גם את השמות בדפי ההורדה. <strong>מודל base</strong> עבר רק pre-training, ולכן הוא ממשיך טקסט. שאל אותו שאלה והוא עלול לענות בעוד שלוש שאלות, כי ככה נראים דפי חידונים.</p>
<p><strong>מודל instruct</strong>, או <strong>chat</strong>, עבר אחרי זה post-training על שיחות ועל העדפות של בני אדם, ולכן הוא ממלא הוראות. הוא מצפה לפורמט של צ'אט, שבו תורות של system, user ו-assistant עטופים ב-token-ים מיוחדים לפי <em>chat template</em>. את זה אתה רוצה לבוטים.</p>
<p><strong>מודל reasoning</strong>, שנקרא גם thinking, אומן עוד כדי לכתוב שרשרת ארוכה של token-ים של חשיבה לפני התשובה. הוא טוב יותר במתמטיקה, בקוד ובתכנון של כמה שלבים. הוא גם איטי יותר, ומשלמים על ה-token-ים של החשיבה.</p>
<p>האם לעשות fine-tuning, להוסיף retrieval או פשוט לכתוב prompt טוב יותר? זו החלטה בפני עצמה: <a href="#/lesson/ai-finetune-vs-rag">fine-tuning מול RAG</a>. ברוב הבוטים העבודה נעשית ב-prompt, ול-prompt יש מגבלת גודל.</p>`
      }
    },
    {
      h: { en: "The context window, and what happens when it fills", he: "ה-context window, ומה קורה כשהוא מתמלא" },
      body: {
        en: `<p>That limit is the <strong>context window</strong>: the maximum number of tokens the model can look at in one pass. It has to hold the system prompt, the tool definitions, the whole conversation so far, the retrieved documents and the answer being written. Sizes range from a few thousand tokens on small local setups to hundreds of thousands or more on hosted models. Nothing outside the window exists for the model.</p>
<p>Here is how a 128K window can be spent. Notice which line is the largest, and what is left at the end:</p>
<pre>context window = 128K tokens
  system prompt + tool schemas      3K
  retrieved docs                   20K
  conversation history             90K
  space left for the answer        15K   &lt;- max_tokens must fit here</pre>
<p>The history takes most of the space, and it keeps growing. When the window fills, something has to give, and the software around the model decides what.</p>
<p><strong>Hosted APIs</strong> usually reject an input that is too long with a 400 error ("prompt is too long"), or stop the answer early and say so in the finish reason, for example <code>length</code> or <code>max_tokens</code>. That's annoying but visible.</p>
<p><strong>Local runners</strong> can be quieter. They may drop or shift out the oldest tokens with no error, and the instructions are usually the oldest. Ollama picks its default by GPU memory: only 4K tokens below 24 GiB of VRAM, unless you raise <code>num_ctx</code>. This is the second complaint from the opening: a long log pushed out the bot's own rules.</p>
<p><strong>Chat apps and agents</strong> summarize (compact) or trim old turns, so details from early in a long session fade.</p>
<p>Staying inside the limit doesn't make the rest free. Cost and latency grow with every token, and models use information in the middle of a very long context less reliably than at the start or the end. So treat the context as a budget. What it costs in memory (the KV cache) is covered in <a href="#/lesson/agents-open-weights-local">running models locally</a>.</p>
<p>One complaint is left, and it's the one that worries people most: the flag that doesn't exist.</p>`,
        he: `<p>המגבלה הזאת היא ה-<strong>context window</strong>: המספר המקסימלי של token-ים שהמודל יכול לראות במעבר אחד. צריכים להיכנס אליו ה-system prompt, הגדרות ה-tools, כל השיחה עד עכשיו, המסמכים שנשלפו, וגם התשובה שנכתבת. הגדלים נעים מכמה אלפי token-ים בהרצות מקומיות קטנות ועד מאות אלפים ויותר במודלים מנוהלים. מה שמחוץ לחלון לא קיים מבחינת המודל.</p>
<p>כך אפשר לנצל חלון של 128K. שים לב איזו שורה היא הגדולה ביותר, ומה נשאר בסוף:</p>
<pre>context window = 128K tokens
  system prompt + tool schemas      3K
  retrieved docs                   20K
  conversation history             90K
  space left for the answer        15K   &lt;- max_tokens must fit here</pre>
<p>ההיסטוריה לוקחת את רוב המקום, והיא ממשיכה לגדול. כשהחלון מתמלא משהו חייב לוותר, ומי שמחליט מה זה התוכנה שמסביב למודל.</p>
<p><strong>APIs מנוהלים</strong> בדרך כלל דוחים input ארוך מדי עם שגיאת 400 ("prompt is too long"), או עוצרים את התשובה מוקדם ומדווחים על זה ב-finish reason, למשל <code>length</code> או <code>max_tokens</code>. זה מעצבן, אבל גלוי.</p>
<p><strong>הרצות מקומיות</strong> עלולות להיות שקטות יותר. הן יכולות לזרוק את ה-token-ים הישנים ביותר בלי שום שגיאה, וההוראות הן בדרך כלל הישנות ביותר. Ollama בוחר את ברירת המחדל לפי זיכרון ה-GPU: רק 4K token-ים כשיש פחות מ-24 GiB של VRAM, אלא אם מעלים את <code>num_ctx</code>. זו התלונה השנייה מהפתיחה: לוג ארוך דחף החוצה את החוקים של הבוט עצמו.</p>
<p><strong>אפליקציות צ'אט ו-agent-ים</strong> מסכמים את התורות הישנים (compaction) או חותכים אותם, ולכן פרטים מתחילת session ארוך נמוגים.</p>
<p>גם כשנשארים בתוך המגבלה, שום דבר לא בחינם. העלות וה-latency גדלים עם כל token, ומודלים משתמשים במידע שבאמצע context ארוך מאוד בצורה פחות אמינה מאשר במידע שבהתחלה או בסוף. לכן התייחס ל-context כמו לתקציב. כמה זיכרון הוא עולה (ה-KV cache) מוסבר בשיעור <a href="#/lesson/agents-open-weights-local">הרצת מודלים מקומית</a>.</p>
<p>נשארה תלונה אחת, זו שמטרידה הכי הרבה: ה-flag שלא קיים.</p>`
      }
    },
    {
      h: { en: "Why models hallucinate", he: "למה מודלים ממציאים (hallucinations)" },
      body: {
        en: `<p>A <strong>hallucination</strong> is a fluent, confident answer that is false: a CLI flag that doesn't exist, a made-up RFC number, a package name nobody published. It isn't a bug in one model. It follows from everything we've seen so far.</p>
<p>The model was trained to write what is <strong>likely</strong>, not what is true. <code>kubectl rollout restart --graceful</code> looks exactly like a real flag, so it gets a high probability. Knowledge is also <strong>compressed, not stored</strong>: billions of facts are squeezed into billions of numbers, and rare ones, such as your internal service, are blurry or missing. Anything after the <strong>training cutoff</strong> is unknown unless you put it into the context. And models are <strong>rarely rewarded for saying "I don't know"</strong>, so a guess usually beats silence.</p>
<p>You can't switch this off, but you can leave less room for guessing. These are the measures that help in production:</p>
<ul>
<li><strong>Ground it.</strong> Put the real docs, logs or schema in the context (with RAG or tools) and instruct "answer only from the provided text; say if it isn't there". See <a href="#/lesson/ai-rag-deep">RAG in depth</a>.</li>
<li><strong>Let it check.</strong> Give an agent a tool that runs <code>--help</code>, queries the API or runs the tests, so it doesn't have to trust its memory.</li>
<li><strong>Verify outputs that matter.</strong> Validate against a schema, compile and test generated code, and check package names before installing. Attackers register names that LLMs tend to invent.</li>
<li><strong>Lower the temperature.</strong> It helps a little in factual tasks, but a confidently wrong top token is still wrong at temperature 0.</li>
</ul>
<blockquote>💡 Real world: treat an LLM answer like the answer of a smart new colleague who speaks from memory with no laptop. Often right, sometimes confidently wrong, and you check anything you're going to run in production.</blockquote>
<p>Now the three complaints have one explanation. The bill is high because Hebrew takes more tokens. The instructions disappeared because a log filled the window. The flag was invented because it looked likely. Remember it like this: tokens go in, one likely token comes out, and the context is all the model knows. Next, see how that one token is chosen in <a href="#/lesson/agents-sampling-temperature">sampling and temperature</a>, or go straight to <a href="#/lesson/agents-prompting-by-example">prompting by example</a>.</p>`,
        he: `<p><strong>Hallucination</strong> היא תשובה שוטפת ובטוחה בעצמה שפשוט לא נכונה: flag של CLI שלא קיים, מספר RFC מומצא, שם של package שאף אחד לא פרסם. זה לא באג של מודל אחד. זה נובע מכל מה שראינו עד עכשיו.</p>
<p>המודל אומן לכתוב מה ש<strong>סביר</strong>, לא מה שנכון. <code>kubectl rollout restart --graceful</code> נראה בדיוק כמו flag אמיתי, ולכן הוא מקבל הסתברות גבוהה. חוץ מזה, הידע <strong>נדחס ולא נשמר</strong>: מיליארדי עובדות נדחסות לתוך מיליארדי מספרים, והנדירות שבהן, כמו שירות פנימי שלכם, מטושטשות או חסרות. מה שקרה אחרי ה-<strong>training cutoff</strong> לא ידוע למודל, אלא אם שמת אותו ב-context. ומודלים <strong>כמעט לא מתוגמלים על "אני לא יודע"</strong>, אז ניחוש בדרך כלל מנצח שתיקה.</p>
<p>אי אפשר לכבות את זה, אבל אפשר להשאיר פחות מקום לניחושים. אלה הצעדים שעוזרים בפרודקשן:</p>
<ul>
<li><strong>לעגן במקור (grounding).</strong> שים ב-context את המסמכים, הלוגים או ה-schema האמיתיים (עם RAG או tools), והורה "ענה רק מהטקסט שסופק, ואמור אם התשובה לא שם". ראה <a href="#/lesson/ai-rag-deep">RAG לעומק</a>.</li>
<li><strong>לתת לו לבדוק.</strong> תן ל-agent כלי שמריץ <code>--help</code>, שואל את ה-API או מריץ את הטסטים, כדי שלא יצטרך לסמוך על הזיכרון.</li>
<li><strong>לאמת פלט שחשוב.</strong> בדוק מול schema, קמפל והרץ טסטים על קוד שנוצר, ובדוק שמות של packages לפני התקנה. תוקפים רושמים שמות ש-LLMs נוטים להמציא.</li>
<li><strong>להוריד temperature.</strong> זה עוזר קצת במשימות עובדתיות, אבל token מוביל ששגוי בביטחון מלא נשאר שגוי גם כש-temperature הוא 0.</li>
</ul>
<blockquote>💡 מהשטח: התייחס לתשובה של LLM כמו לתשובה של קולגה חדש וחכם שמדבר מהזיכרון, בלי לפטופ. לרוב הוא צודק, לפעמים הוא טועה בביטחון מלא, ואתה בודק כל דבר שאתה עומד להריץ בפרודקשן.</blockquote>
<p>עכשיו לשלוש התלונות יש הסבר אחד. החשבון גבוה כי עברית לוקחת יותר token-ים. ההוראות נעלמו כי לוג מילא את החלון. ה-flag הומצא כי הוא נראה סביר. כדאי לזכור את זה כך: token-ים נכנסים, token סביר אחד יוצא, וה-context הוא כל מה שהמודל יודע. איך נבחר ה-token האחד הזה? על זה השיעור <a href="#/lesson/agents-sampling-temperature">sampling ו-temperature</a>. ואם אתה רוצה כבר לכתוב, עבור אל <a href="#/lesson/agents-prompting-by-example">prompting בדוגמאות</a>.</p>`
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
  intro: {
    en: `<p>You ask a model to name your new monitoring service and get "Sentinel". A colleague sends the same prompt and gets "Watchtower". In a naming session that's nice. The next day your ticket classifier returns two different labels for the same ticket, and it isn't nice anymore. Somebody suggests "just set the temperature to 0", and the labels still change once in a while.</p>
<p>The model itself didn't change between the calls. What changed is a small step after it, the one that picks a word out of a list of candidates. We'll take that step apart with one example and real numbers. By the end you'll know what each setting does, which values suit which task, and why even temperature 0 isn't a promise.</p>`,
    he: `<p>אתה מבקש ממודל שם לשירות ה-monitoring החדש ומקבל "Sentinel". קולגה שולח את אותו prompt ומקבל "Watchtower". כשמחפשים שם זה נחמד. למחרת ה-classifier שלך מחזיר שתי תוויות שונות לאותו ticket, וזה כבר לא נחמד. מישהו מציע "פשוט תשים temperature 0", והתוויות עדיין משתנות מדי פעם.</p>
<p>המודל עצמו לא השתנה בין הקריאות. מה שהשתנה הוא צעד קטן שבא אחריו, זה שבוחר מילה מתוך רשימה של מועמדות. נפרק את הצעד הזה עם דוגמה אחת ומספרים אמיתיים. בסוף תדע מה עושה כל הגדרה, אילו ערכים מתאימים לכל משימה, ולמה גם temperature 0 הוא לא הבטחה.</p>`
  },
  analogy: {
    en: "The model is a crowd shouting suggestions for the next word, each voice as loud as its probability. Temperature is the volume knob on the quiet voices: at 0 you only hear the loudest one, turn it up and the back rows get heard too. Top-k, top-p and min-p are the bouncer: they decide how many people are even let into the room before you draw a name from the hat.",
    he: "המודל הוא קהל שצועק הצעות למילה הבאה, וכל קול חזק כמו ההסתברות שלו. Temperature הוא כפתור הווליום של הקולות השקטים: ב-0 שומעים רק את הכי חזק, מגבירים והשורות האחוריות נשמעות גם. Top-k, top-p ו-min-p הם המאבטח בכניסה: הם מחליטים כמה אנשים בכלל נכנסים לחדר לפני ששולפים שם מהכובע."
  },
  sections: [
    {
      h: { en: "From logits to probabilities", he: "מ-logits להסתברויות" },
      body: {
        en: `<p>At every step the model gives a score to every token in its vocabulary. The raw score is called a <strong>logit</strong>, and it can be any real number. To choose between tokens we need probabilities, so a function called <strong>softmax</strong> turns the scores into numbers that sum to 1:</p>
<pre>p_i = exp(z_i / T) / sum_j exp(z_j / T)        T = temperature (1.0 = unchanged)</pre>
<p>Ignore the T for a moment; at 1.0 it does nothing. Take the prompt <em>"A good name for our new monitoring service is"</em>, and look at six candidate tokens. The higher the logit, the larger the share:</p>
<table>
<tr><th>Token</th><th>Logit</th><th>Probability</th></tr>
<tr><td>Sentinel</td><td>3.0</td><td>36.6%</td></tr>
<tr><td>Watchtower</td><td>2.6</td><td>24.6%</td></tr>
<tr><td>Argus</td><td>2.2</td><td>16.5%</td></tr>
<tr><td>Beacon</td><td>2.0</td><td>13.5%</td></tr>
<tr><td>Pulse</td><td>1.5</td><td>8.2%</td></tr>
<tr><td>Banana</td><td>-1.0</td><td>0.7%</td></tr>
</table>
<p>The sampler now <strong>draws</strong> one token according to these probabilities, like a ticket out of a hat. "Sentinel" wins about a third of the time and "Watchtower" about a quarter. Same prompt, different draw, different answer: that's how you and your colleague got two names.</p>
<p>Look at the last row too. "Banana" has only 0.7%, but a real vocabulary has more than 100K entries. Thousands of junk tokens at 0.001% each can together reach several percent, and one of them will be drawn sooner or later. The sampling settings exist to control that long tail. The first of them is the T in the formula.</p>`,
        he: `<p>בכל צעד המודל נותן ציון לכל token באוצר המילים שלו. הציון הגולמי נקרא <strong>logit</strong>, והוא יכול להיות כל מספר ממשי. כדי לבחור בין token-ים צריך הסתברויות, ולכן פונקציה בשם <strong>softmax</strong> הופכת את הציונים למספרים שמסתכמים ל-1:</p>
<pre>p_i = exp(z_i / T) / sum_j exp(z_j / T)        T = temperature (1.0 = unchanged)</pre>
<p>התעלם רגע מה-T; כשהוא 1.0 הוא לא עושה כלום. קח את ה-prompt <em>"A good name for our new monitoring service is"</em>, והסתכל על שישה token-ים מועמדים. ככל שה-logit גבוה יותר, החלק גדול יותר:</p>
<table>
<tr><th>Token</th><th>Logit</th><th>הסתברות</th></tr>
<tr><td>Sentinel</td><td>3.0</td><td>36.6%</td></tr>
<tr><td>Watchtower</td><td>2.6</td><td>24.6%</td></tr>
<tr><td>Argus</td><td>2.2</td><td>16.5%</td></tr>
<tr><td>Beacon</td><td>2.0</td><td>13.5%</td></tr>
<tr><td>Pulse</td><td>1.5</td><td>8.2%</td></tr>
<tr><td>Banana</td><td>-1.0</td><td>0.7%</td></tr>
</table>
<p>עכשיו ה-sampler <strong>מגריל</strong> token אחד לפי ההסתברויות האלה, כמו פתק מתוך כובע. "Sentinel" זוכה בערך בשליש מהפעמים, ו-"Watchtower" בערך ברבע. אותו prompt, הגרלה אחרת, תשובה אחרת: ככה אתה והקולגה קיבלתם שני שמות.</p>
<p>שים לב גם לשורה האחרונה. ל-"Banana" יש רק 0.7%, אבל באוצר מילים אמיתי יש יותר מ-100K ערכים. אלפי token-ים של זבל עם 0.001% כל אחד יכולים להגיע ביחד לכמה אחוזים, ובמוקדם או במאוחר אחד מהם יעלה בגורל. הגדרות ה-sampling קיימות כדי לשלוט בזנב הארוך הזה. הראשונה שבהן היא ה-T שבנוסחה.</p>`
      }
    },
    {
      h: { en: "Temperature: sharpen or flatten", he: "Temperature: לחדד או להשטיח" },
      body: {
        en: `<p>T is the <strong>temperature</strong>, and it <strong>divides the logits before softmax</strong>. Dividing by a number below 1 makes the gaps between scores larger, so the leading token takes more of the total. Dividing by a number above 1 makes the gaps smaller, and the distribution flattens. Dividing by 0 isn't defined, so implementations treat 0 as <strong>greedy</strong>: always take the top token.</p>
<p>Here are the same six tokens at three temperatures. Follow the first row, and then the last:</p>
<table>
<tr><th>Token</th><th>T = 0.5</th><th>T = 1.0</th><th>T = 1.5</th></tr>
<tr><td>Sentinel</td><td>54.4%</td><td>36.6%</td><td>30.3%</td></tr>
<tr><td>Watchtower</td><td>24.5%</td><td>24.6%</td><td>23.2%</td></tr>
<tr><td>Argus</td><td>11.0%</td><td>16.5%</td><td>17.8%</td></tr>
<tr><td>Beacon</td><td>7.4%</td><td>13.5%</td><td>15.5%</td></tr>
<tr><td>Pulse</td><td>2.7%</td><td>8.2%</td><td>11.1%</td></tr>
<tr><td>Banana</td><td>0.0%</td><td>0.7%</td><td>2.1%</td></tr>
</table>
<p>At 0.5 "Sentinel" wins more than half of the draws. At 1.5 it's under a third, and "Banana" is three times as likely as it was at 1.0. On a real vocabulary that's how high temperature produces broken words, wrong languages and gibberish. At every step the junk tail gets a bit more likely, and one bad token derails everything after it.</p>
<p>When there's one right continuation, the picture is different. For <em>"The deploy failed, so we rolled"</em> the token " back" has 86% at T = 1.0 and 99% at T = 0.5. Lowering the temperature didn't make the model smarter. It only stopped it from picking the less likely options.</p>
<p>In practice, most APIs that expose the setting accept 0 to 1 or 0 to 2, and Ollama and llama.cpp both default to 0.8. But temperature never removes a candidate, it only changes the odds. What if we want "Banana" out completely?</p>`,
        he: `<p>ה-T הוא ה-<strong>temperature</strong>, והוא <strong>מחלק את ה-logits לפני ה-softmax</strong>. חלוקה במספר קטן מ-1 מגדילה את הפערים בין הציונים, ולכן ה-token המוביל לוקח חלק גדול יותר. חלוקה במספר גדול מ-1 מקטינה את הפערים, וההתפלגות משתטחת. חלוקה ב-0 לא מוגדרת, ולכן המימושים מתייחסים ל-0 בתור <strong>greedy</strong>: תמיד לוקחים את ה-token המוביל.</p>
<p>הנה אותם שישה token-ים בשלוש טמפרטורות. עקוב אחרי השורה הראשונה, ואז אחרי האחרונה:</p>
<table>
<tr><th>Token</th><th>T = 0.5</th><th>T = 1.0</th><th>T = 1.5</th></tr>
<tr><td>Sentinel</td><td>54.4%</td><td>36.6%</td><td>30.3%</td></tr>
<tr><td>Watchtower</td><td>24.5%</td><td>24.6%</td><td>23.2%</td></tr>
<tr><td>Argus</td><td>11.0%</td><td>16.5%</td><td>17.8%</td></tr>
<tr><td>Beacon</td><td>7.4%</td><td>13.5%</td><td>15.5%</td></tr>
<tr><td>Pulse</td><td>2.7%</td><td>8.2%</td><td>11.1%</td></tr>
<tr><td>Banana</td><td>0.0%</td><td>0.7%</td><td>2.1%</td></tr>
</table>
<p>ב-0.5 "Sentinel" זוכה ביותר מחצי מההגרלות. ב-1.5 הוא יורד מתחת לשליש, ו-"Banana" סביר פי שלושה ממה שהיה ב-1.0. על אוצר מילים אמיתי, ככה temperature גבוה מייצר מילים שבורות, שפות לא נכונות וג'יבריש. בכל צעד הזנב של הזבל נעשה קצת יותר סביר, ו-token גרוע אחד מקלקל את כל מה שאחריו.</p>
<p>כשיש המשך נכון אחד, התמונה שונה. עבור <em>"The deploy failed, so we rolled"</em> ל-token " back" יש 86% כש-temperature הוא 1.0, ו-99% כשהוא 0.5. ההורדה לא עשתה את המודל חכם יותר. היא רק מנעה ממנו לבחור באפשרויות הפחות סבירות.</p>
<p>בפועל, רוב ה-APIs שחושפים את ההגדרה מקבלים ערכים מ-0 עד 1 או מ-0 עד 2, וברירת המחדל של Ollama ושל llama.cpp היא 0.8. אבל temperature אף פעם לא מוחק מועמד, הוא רק משנה את הסיכויים. ומה אם אנחנו רוצים את "Banana" לגמרי בחוץ?</p>`
      }
    },
    {
      h: { en: "Cutting the tail: top-k, top-p, min-p", he: "לחתוך את הזנב: top-k, top-p, min-p" },
      body: {
        en: `<p>Then we cut. The next three settings <strong>truncate</strong> the list: they drop candidates, rescale the rest so they sum to 1 again, and only then draw. The table applies each one to our six tokens at T = 1.0. Compare what survives:</p>
<table>
<tr><th>Setting</th><th>Rule</th><th>Kept here</th></tr>
<tr><td><code>top_k = 3</code></td><td>Keep the K most likely tokens</td><td>Sentinel, Watchtower, Argus</td></tr>
<tr><td><code>top_p = 0.9</code></td><td>Keep the smallest set whose probabilities add up to at least P (nucleus sampling)</td><td>Sentinel, Watchtower, Argus, Beacon (91.2%)</td></tr>
<tr><td><code>min_p = 0.1</code></td><td>Keep tokens with at least P x the top token's probability</td><td>Everything above 3.66%: all but Banana</td></tr>
</table>
<p>All three cut the tail, but they decide where to cut in different ways. <strong>top-k</strong> keeps a fixed number of tokens, which is blunt. K = 40 is too many when only one token makes sense, and too few when many continuations are fine.</p>
<p><strong>top-p</strong> adapts. When the model is confident, one or two tokens already reach P; when it's unsure, the set widens. It's the most widely supported of the three in hosted APIs.</p>
<p><strong>min-p</strong> compares every token to the leader, so the cut moves with the model's confidence. That keeps the output coherent even at higher temperatures. You'll find it in local runners (llama.cpp defaults to 0.05) and in Hugging Face, and typical values are 0.01-0.2.</p>
<p>The order in which these are applied matters and differs by engine; llama.cpp, for example, runs a configurable chain of samplers. That's one reason for the usual advice: <strong>change temperature or top-p, not both at once</strong>, and leave the rest at the defaults until an eval tells you otherwise.</p>
<p>Now we control which token is chosen. We still haven't said when the model should stop, or how to get the same choice twice.</p>`,
        he: `<p>אז חותכים. שלוש ההגדרות הבאות <strong>מקצצות</strong> את הרשימה: הן זורקות מועמדים, מנרמלות את מה שנשאר כך שיסתכם שוב ל-1, ורק אז מגרילות. הטבלה מפעילה כל אחת מהן על ששת ה-token-ים שלנו עם temperature 1.0. השווה מה שורד:</p>
<table>
<tr><th>הגדרה</th><th>הכלל</th><th>מה נשאר כאן</th></tr>
<tr><td><code>top_k = 3</code></td><td>להשאיר את K ה-token-ים הכי סבירים</td><td>Sentinel, Watchtower, Argus</td></tr>
<tr><td><code>top_p = 0.9</code></td><td>להשאיר את הקבוצה הכי קטנה שההסתברויות שלה מסתכמות לפחות ל-P, וזה nucleus sampling</td><td>Sentinel, Watchtower, Argus, Beacon (91.2%)</td></tr>
<tr><td><code>min_p = 0.1</code></td><td>להשאיר token-ים עם הסתברות של לפחות P כפול ההסתברות של המוביל</td><td>כל מה שמעל 3.66%, כלומר הכול חוץ מ-Banana</td></tr>
</table>
<p>שלושתן חותכות את הזנב, אבל כל אחת מחליטה אחרת איפה לחתוך. <strong>top-k</strong> משאיר מספר קבוע של token-ים, וזה גס. ערך של 40 הוא יותר מדי כשרק token אחד הגיוני, ומעט מדי כשהרבה המשכים מתאימים.</p>
<p><strong>top-p</strong> מסתגל. כשהמודל בטוח, token אחד או שניים כבר מגיעים ל-P; כשהוא לא בטוח, הקבוצה מתרחבת. מבין השלוש, זו ההגדרה הנתמכת ביותר ב-APIs מנוהלים.</p>
<p><strong>min-p</strong> משווה כל token למוביל, כך שנקודת החיתוך זזה עם הביטחון של המודל. זה שומר על פלט קוהרנטי גם ב-temperature גבוה יותר. תמצא אותו בהרצות מקומיות (ב-llama.cpp ברירת המחדל היא 0.05) וב-Hugging Face, וערכים טיפוסיים הם מ-0.01 עד 0.2.</p>
<p>סדר ההפעלה חשוב ושונה בין מנועים; ב-llama.cpp, למשל, זו שרשרת של samplers שאפשר להגדיר. זאת אחת הסיבות לעצה המקובלת: <strong>שנה temperature או top-p, לא את שניהם ביחד</strong>, והשאר את השאר בברירת המחדל עד ש-eval אומר אחרת.</p>
<p>עכשיו אנחנו שולטים ב-token שנבחר. עוד לא אמרנו מתי המודל צריך לעצור, ואיך מקבלים את אותה בחירה פעמיים.</p>`
      }
    },
    {
      h: { en: "Length, stops, penalties, seed, and why T=0 still varies", he: "אורך, עצירות, penalties, seed, ולמה גם T=0 משתנה" },
      body: {
        en: `<p>Two settings decide where the answer ends. <strong>max tokens</strong> (<code>max_tokens</code>, <code>max_completion_tokens</code> or <code>num_predict</code>, depending on the API) is a hard cap on output length. When it's reached, the answer is cut in the middle of a sentence and the finish reason says something like <code>length</code>. Always check that field, or truncated JSON will reach your parser. For reasoning models the thinking tokens usually count too.</p>
<p><strong>Stop sequences</strong> are strings that end the generation when the model writes them, for example <code>"\\n\\n"</code>, <code>"&lt;/answer&gt;"</code> or <code>"User:"</code>. They're useful for raw completion, and for stopping a model after one item.</p>
<p>Another group fights repetition. The <strong>frequency</strong> and <strong>presence penalties</strong> (OpenAI-style, roughly -2 to 2) lower the logits of tokens that already appeared, by how many times or just once. Local runners have a similar <code>repeat_penalty</code> or <code>repetition_penalty</code>, where 1.0 means off. Small values help against loops. Large values break code, where repeating <code>}</code> and variable names is correct.</p>
<p>Finally, the <strong>seed</strong> fixes the random draw, so the same request on the same setup gives the same sample. It's great for tests and demos. It isn't a guarantee across versions or hardware.</p>
<p>That brings us back to the classifier. <strong>At temperature 0 there's no draw at all, so why did the label change?</strong> Greedy decoding repeats itself only if the logits are identical to the last bit, and on GPUs they often aren't. Floating-point addition isn't associative, and the order of operations depends on the batch size, on which other requests share the batch, on the kernels used and on parallelism. When two top tokens are nearly tied, a difference in the last bits flips the choice, and every token after it goes another way. Hosted APIs also change model versions and serving stacks under you.</p>
<blockquote>⚠️ Production tip: never build a test that expects exact LLM output. Assert on structure (valid JSON, schema, required fields) and on meaning (an eval with a grader), and pin the model version.</blockquote>
<p>With all the knobs explained, what should you actually set?</p>`,
        he: `<p>שתי הגדרות קובעות איפה התשובה נגמרת. <strong>max tokens</strong> (לפי ה-API: <code>max_tokens</code>, <code>max_completion_tokens</code> או <code>num_predict</code>) היא תקרה קשיחה לאורך הפלט. כשמגיעים אליה התשובה נחתכת באמצע משפט, וה-finish reason אומר משהו כמו <code>length</code>. בדוק את השדה הזה תמיד, אחרת JSON קטוע יגיע ל-parser שלך. במודלי reasoning בדרך כלל גם ה-token-ים של החשיבה נספרים.</p>
<p><strong>Stop sequences</strong> הן מחרוזות שעוצרות את הייצור כשהמודל כותב אותן, למשל <code>"\\n\\n"</code>, <code>"&lt;/answer&gt;"</code> או <code>"User:"</code>. הן שימושיות ב-completion גולמי, וגם כדי לעצור מודל אחרי פריט אחד.</p>
<p>קבוצה אחרת נלחמת בחזרות. ה-<strong>frequency penalty</strong> וה-<strong>presence penalty</strong> (בסגנון OpenAI, בטווח שבין מינוס 2 ל-2 בערך) מורידים את ה-logits של token-ים שכבר הופיעו, לפי מספר הפעמים או פעם אחת בלבד. בהרצות מקומיות יש הגדרה דומה, <code>repeat_penalty</code> או <code>repetition_penalty</code>, ושם 1.0 אומר כבוי. ערכים קטנים עוזרים נגד לולאות. ערכים גדולים שוברים קוד, שבו נכון לחזור על <code>}</code> ועל שמות של משתנים.</p>
<p>ולבסוף, ה-<strong>seed</strong> מקבע את ההגרלה, כך שאותה בקשה על אותה סביבה נותנת אותה דגימה. זה מצוין לטסטים ולדמו. זה לא מובטח בין גרסאות או בין חומרות.</p>
<p>וכאן חוזרים ל-classifier. <strong>ב-temperature 0 אין הגרלה בכלל, אז למה התווית השתנתה?</strong> Greedy decoding חוזר על עצמו רק אם ה-logits זהים עד הביט האחרון, וב-GPU-ים הם לעיתים קרובות לא זהים. חיבור של floating point הוא לא אסוציאטיבי, וסדר הפעולות תלוי בגודל ה-batch, בבקשות האחרות שחולקות אותו, ב-kernels ובמקביליות. כששני token-ים מובילים כמעט שווים, הבדל בביטים האחרונים הופך את הבחירה, וכל token אחריה הולך לכיוון אחר. בנוסף, APIs מנוהלים מחליפים גרסאות מודל ו-serving stacks בלי שתרגיש.</p>
<blockquote>⚠️ טיפ לפרודקשן: אף פעם אל תבנה טסט שמצפה לפלט מדויק של LLM. בדוק מבנה (JSON תקין, schema, שדות חובה) ומשמעות (eval עם grader), וקבע את גרסת המודל.</blockquote>
<p>אחרי שהסברנו את כל הכפתורים, מה בעצם כדאי להגדיר?</p>`
      }
    },
    {
      h: { en: "Settings by task, a real request, and models that won't let you", he: "הגדרות לפי משימה, בקשה אמיתית, ומודלים שלא נותנים לשנות" },
      body: {
        en: `<p>It depends on how many good answers the task has. Extraction has one, so you want no surprises. A naming session has many, so you want variety. These are reasonable starting points:</p>
<table>
<tr><th>Task</th><th>Temperature</th><th>Other</th></tr>
<tr><td>Extraction, classification, routing, SQL from text</td><td>0-0.2</td><td>Structured output / JSON schema, tight max tokens</td></tr>
<tr><td>Code generation and fixes</td><td>0-0.3</td><td>No repetition penalty; run the tests</td></tr>
<tr><td>Support answers grounded in docs</td><td>0.2-0.5</td><td>top_p 0.9 or defaults</td></tr>
<tr><td>Summaries, rewriting</td><td>0.3-0.7</td><td>Defaults</td></tr>
<tr><td>Brainstorming, names, creative text</td><td>0.8-1.2</td><td>top_p 0.95 or min_p 0.05; ask for several options in one call</td></tr>
</table>
<p>Here's the first row as a real request, for our ticket classifier. The format is OpenAI-compatible, so it works locally against Ollama, llama.cpp, vLLM and LM Studio, and with many hosted APIs. Notice how several settings push toward a single short label:</p>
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
<p>Temperature 0 takes the top token, <code>max_tokens</code> of 5 leaves no room for an essay, and the newline in <code>stop</code> ends the answer after the first line.</p>
<p><strong>Not every model lets you turn these knobs.</strong> Some providers fix the sampling on their newest models, and others restrict it on their reasoning models. Anthropic, for example, documents that Claude 4.7 and later return a 400 error for non-default <code>temperature</code>, <code>top_p</code> or <code>top_k</code>, and API version <code>2026-10-21</code> rejects these fields at any value. On such models you steer with the prompt, a reasoning-effort setting and structured outputs. Check the model's API page before you copy settings from an older example.</p>
<p>Now try it in the playground: pick a prompt, move temperature, top-k and top-p, and watch the distribution over the next word change.</p>
<p>So the two names came from a fair draw, and the two labels came from a near tie that flipped. For the names, keep the draw. For the classifier, use temperature 0 where the model allows it, restrict the output to the list of labels, and measure stability instead of assuming it. In one line: temperature shapes the odds, top-k, top-p and min-p cut the tail, and nothing here makes a wrong answer right. For that you need a better prompt and a way to test it, which is what <a href="#/lesson/agents-prompting-by-example">prompting by example</a> is about.</p>`,
        he: `<p>זה תלוי בכמה תשובות טובות יש למשימה. בחילוץ מידע יש אחת, ולכן לא רוצים הפתעות. כשמחפשים שם יש הרבה, ולכן רוצים גיוון. אלה נקודות התחלה סבירות:</p>
<table>
<tr><th>משימה</th><th>Temperature</th><th>עוד</th></tr>
<tr><td>חילוץ מידע, סיווג, ניתוב, SQL מטקסט</td><td>0-0.2</td><td>Structured output או JSON schema, ו-max tokens הדוק</td></tr>
<tr><td>כתיבת קוד ותיקונים</td><td>0-0.3</td><td>בלי repetition penalty; להריץ את הטסטים</td></tr>
<tr><td>תשובות תמיכה שמעוגנות במסמכים</td><td>0.2-0.5</td><td>top_p 0.9 או ברירות מחדל</td></tr>
<tr><td>סיכומים, ניסוח מחדש</td><td>0.3-0.7</td><td>ברירות מחדל</td></tr>
<tr><td>סיעור מוחות, שמות, טקסט יצירתי</td><td>0.8-1.2</td><td>top_p 0.95 או min_p 0.05; לבקש כמה אפשרויות בקריאה אחת</td></tr>
</table>
<p>הנה השורה הראשונה בתור בקשה אמיתית, עבור ה-classifier שלנו. הפורמט תואם OpenAI, ולכן הוא עובד מקומית מול Ollama, llama.cpp, vLLM ו-LM Studio, וגם מול הרבה APIs מנוהלים. שים לב איך כמה הגדרות דוחפות ביחד לתווית אחת קצרה:</p>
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
<p>ה-temperature של 0 לוקח את ה-token המוביל, <code>max_tokens</code> של 5 לא משאיר מקום לחיבור שלם, וירידת השורה ב-<code>stop</code> מסיימת את התשובה אחרי השורה הראשונה.</p>
<p><strong>לא כל מודל נותן לך לסובב את הכפתורים האלה.</strong> חלק מהספקים מקבעים את ה-sampling במודלים החדשים שלהם, ואחרים מגבילים אותו במודלי reasoning. Anthropic, למשל, מתעדים שמודלי Claude מגרסה 4.7 והלאה מחזירים שגיאת 400 על ערכים שאינם ברירת המחדל בשדות <code>temperature</code>, <code>top_p</code> או <code>top_k</code>, ושגרסת ה-API <code>2026-10-21</code> דוחה את השדות האלה בכל ערך. במודלים כאלה מכוונים דרך ה-prompt, דרך הגדרת reasoning effort ודרך structured outputs. בדוק את דף ה-API של המודל לפני שאתה מעתיק הגדרות מדוגמה ישנה.</p>
<p>עכשיו נסה ב-playground: בחר prompt, הזז את temperature, top-k ו-top-p, וראה איך ההתפלגות של המילה הבאה משתנה.</p>
<p>אז שני השמות הגיעו מהגרלה הוגנת, ושתי התוויות הגיעו מכמעט-תיקו שהתהפך. כשמחפשים שמות, השאר את ההגרלה. ב-classifier, השתמש ב-temperature 0 אם המודל מאפשר, הגבל את הפלט לרשימת התוויות, ומדוד יציבות במקום להניח אותה. בשורה אחת: temperature מעצב את הסיכויים, top-k, top-p ו-min-p חותכים את הזנב, ושום דבר מכל אלה לא הופך תשובה שגויה לנכונה. בשביל זה צריך prompt טוב יותר ודרך לבדוק אותו, ועל כך השיעור <a href="#/lesson/agents-prompting-by-example">prompting בדוגמאות</a>.</p>`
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
  intro: {
    en: `<p>The support lead wants an assistant that reads customer tickets and suggests an answer. The legal team has one condition: the tickets can't leave the company's network. So the hosted API is out, and somebody asks you, "Can't we just run one of those open models ourselves?"</p>
<p>You can, and the first answer on your laptop takes a few minutes to get. The harder questions come right after it: which tool, which file, how much memory, how many users, and are we allowed to do this at all? We'll go through them in that order. By the end you'll be able to run a model locally, calculate whether it fits, and say when a hosted API is still the better choice.</p>`,
    he: `<p>מנהל התמיכה רוצה עוזר שקורא tickets של לקוחות ומציע תשובה. למחלקה המשפטית יש תנאי אחד: ה-tickets לא יוצאים מהרשת של החברה. אז API מנוהל ירד מהפרק, ומישהו שואל אותך: "אי אפשר פשוט להריץ בעצמנו אחד מהמודלים הפתוחים האלה?"</p>
<p>אפשר, והתשובה הראשונה על הלפטופ שלך תגיע תוך כמה דקות. השאלות הקשות באות מיד אחריה: איזה כלי, איזה קובץ, כמה זיכרון, כמה משתמשים, והאם בכלל מותר לנו? נעבור עליהן לפי הסדר הזה. בסוף תדע להריץ מודל מקומית, לחשב אם הוא נכנס בזיכרון, ולהגיד מתי API מנוהל הוא עדיין הבחירה הטובה יותר.</p>`
  },
  analogy: {
    en: "A hosted API is eating at a restaurant: the best chefs, no dishes, but you pay per plate and your order leaves the house. Running locally is cooking at home: you buy the kitchen once (the GPU or a big-memory Mac), the ingredients never leave, and at volume it's cheap, but the food is only as good as the recipe you can fit on your stove, and you do the dishes.",
    he: "API מנוהל זה לאכול במסעדה: השפים הכי טובים, בלי כלים לשטוף, אבל משלמים לפי מנה וההזמנה שלך יוצאת מהבית. הרצה מקומית זה לבשל בבית: קונים את המטבח פעם אחת (GPU או Mac עם הרבה זיכרון), המצרכים לא יוצאים מהבית, ובכמויות זה זול, אבל האוכל טוב רק כמו המתכון שנכנס לך על הכיריים, ואת הכלים אתה שוטף."
  },
  sections: [
    {
      h: { en: "Ollama: the fastest path from zero to a local model", he: "Ollama: הדרך הכי מהירה מאפס למודל מקומי" },
      body: {
        en: `<p>The shortest path is <strong>Ollama</strong>. It wraps a local inference engine in a daemon that has a model registry, an API on <code>127.0.0.1:11434</code> and an OpenAI-compatible endpoint at <code>/v1</code>. Four commands are enough to download a model, talk to it and see where it runs. Look at the PROCESSOR column at the end:</p>
<pre>ollama pull llama3.2          # download (GGUF, already quantized)
ollama run llama3.2           # chat in the terminal
ollama ls                     # what's on disk
ollama ps                     # what's loaded, and where (example output)
NAME          SIZE     PROCESSOR          UNTIL
llama3.2      3.1 GB   100% GPU           4 minutes from now</pre>
<p>That column is your first health check. <code>100% GPU</code> is good. Something like <code>48%/52% CPU/GPU</code> means the model didn't fit in the GPU's memory (VRAM), so part of it runs on the CPU, several times slower. The last column says when the model will be unloaded: by default after 5 minutes without requests, and you can change it with <code>keep_alive</code> or <code>OLLAMA_KEEP_ALIVE</code>.</p>
<p>Next you'll want your own defaults. A <strong>Modelfile</strong> packages a model with settings and a system prompt, much like a Dockerfile:</p>
<pre>FROM llama3.2
PARAMETER temperature 0.2
PARAMETER num_ctx 8192
SYSTEM You are an SRE assistant. Answer in short bullet points. If you are not sure a flag exists, say so.</pre>
<pre>ollama create sre-helper -f ./Modelfile
ollama run sre-helper</pre>
<p>Now <code>sre-helper</code> is a model name that anyone on this machine can use, with a low temperature and an 8K context already set.</p>
<p>We set <code>num_ctx</code> for a reason. Ollama's default context depends on VRAM: 4K tokens below 24 GiB, 32K from 24 to 48 GiB, and 256K above that. On a laptop you probably get 4K, and a long ticket is cut without an error. Raise it with <code>num_ctx</code> or <code>OLLAMA_CONTEXT_LENGTH</code>.</p>
<p>The second default is the address. The server listens on localhost only. <code>OLLAMA_HOST=0.0.0.0:11434</code> opens it to your network, but the API has no authentication, so put a reverse proxy with auth in front.</p>
<p>This is enough for one developer. Is it the right tool for a whole support team?</p>`,
        he: `<p>הדרך הקצרה ביותר היא <strong>Ollama</strong>. הוא עוטף מנוע inference מקומי ב-daemon, ונותן registry של מודלים, API על <code>127.0.0.1:11434</code> ו-endpoint תואם OpenAI ב-<code>/v1</code>. ארבע פקודות מספיקות כדי להוריד מודל, לדבר איתו ולראות איפה הוא רץ. הסתכל על העמודה PROCESSOR בסוף:</p>
<pre>ollama pull llama3.2          # download (GGUF, already quantized)
ollama run llama3.2           # chat in the terminal
ollama ls                     # what's on disk
ollama ps                     # what's loaded, and where (example output)
NAME          SIZE     PROCESSOR          UNTIL
llama3.2      3.1 GB   100% GPU           4 minutes from now</pre>
<p>העמודה הזאת היא בדיקת הבריאות הראשונה שלך. <code>100% GPU</code> זה טוב. משהו כמו <code>48%/52% CPU/GPU</code> אומר שהמודל לא נכנס לזיכרון של ה-GPU (ה-VRAM), וחלק ממנו רץ על ה-CPU, לאט יותר פי כמה. העמודה האחרונה אומרת מתי המודל ירד מהזיכרון: כברירת מחדל אחרי 5 דקות בלי בקשות, ואפשר לשנות את זה עם <code>keep_alive</code> או <code>OLLAMA_KEEP_ALIVE</code>.</p>
<p>בשלב הבא תרצה ברירות מחדל משלך. <strong>Modelfile</strong> אורז מודל עם הגדרות ועם system prompt, בדומה ל-Dockerfile:</p>
<pre>FROM llama3.2
PARAMETER temperature 0.2
PARAMETER num_ctx 8192
SYSTEM You are an SRE assistant. Answer in short bullet points. If you are not sure a flag exists, say so.</pre>
<pre>ollama create sre-helper -f ./Modelfile
ollama run sre-helper</pre>
<p>עכשיו <code>sre-helper</code> הוא שם של מודל שכל מי שעובד על המכונה הזאת יכול להשתמש בו, עם temperature נמוך ו-context של 8K שכבר מוגדרים.</p>
<p>לא במקרה הגדרנו <code>num_ctx</code>. ב-Ollama, ה-context כברירת מחדל תלוי ב-VRAM: עד 24 GiB מקבלים 4K token-ים, בין 24 ל-48 GiB מקבלים 32K, ומעל זה 256K. בלפטופ סביר שתקבל 4K, ואז ticket ארוך נחתך בלי שום שגיאה. מעלים את הערך עם <code>num_ctx</code> או <code>OLLAMA_CONTEXT_LENGTH</code>.</p>
<p>ברירת המחדל השנייה היא הכתובת. השרת מאזין רק ל-localhost. ההגדרה <code>OLLAMA_HOST=0.0.0.0:11434</code> פותחת אותו לרשת שלך, אבל ל-API אין אימות, אז שים לפניו reverse proxy עם auth.</p>
<p>למפתח אחד זה מספיק. האם זה הכלי הנכון לצוות תמיכה שלם?</p>`
      }
    },
    {
      h: { en: "llama.cpp, LM Studio and vLLM: pick by job", he: "llama.cpp, LM Studio ו-vLLM: בוחרים לפי העבודה" },
      body: {
        en: `<p>Ollama is one of four tools you'll keep meeting, and each was built for a different job. <strong>llama.cpp</strong> is the C/C++ engine underneath much of the local ecosystem. Its <code>llama-server</code> takes a GGUF file and gives you a web UI, an OpenAI-compatible API (<code>/v1/chat/completions</code>), Prometheus metrics and fine control over sampling. In this command you decide things that Ollama decided for you:</p>
<pre># -c: context size in tokens;  -ngl: layers to put on the GPU (99 = all of them)
# set --port explicitly; the default port has changed between versions
llama-server -m ./model-Q4_K_M.gguf \\
  -c 8192 \\
  -ngl 99 \\
  --port 8080</pre>
<p>On a small GPU, <code>-ngl N</code> puts only N layers there and leaves the rest on the CPU. The server can also pull a model straight from Hugging Face with <code>-hf &lt;user&gt;/&lt;repo&gt;:Q4_K_M</code>.</p>
<p><strong>LM Studio</strong> does the same job as a desktop app: browse and download models, chat, and start a local server with OpenAI-compatible endpoints (its docs use <code>http://localhost:1234/v1</code>). It's a good way to try models without a terminal.</p>
<p><strong>vLLM</strong> is in a different class. It's a high-throughput server for GPUs that loads safetensors weights and serves many users at once, with continuous batching and a paged KV cache. <a href="#/lesson/ai-llm-serving">LLM serving</a> and <a href="#/lesson/k8s-gpu-inference">GPU inference on Kubernetes</a> explain how. Starting it looks just as simple:</p>
<pre>vllm serve &lt;org&gt;/&lt;model&gt; --dtype auto --api-key "$VLLM_KEY"
# OpenAI-compatible API on http://localhost:8000/v1</pre>
<p>Side by side, the choice depends mostly on who will use it:</p>
<table>
<tr><th>Tool</th><th>Best for</th><th>Weights</th></tr>
<tr><td>Ollama</td><td>Developers and small internal tools; one command</td><td>GGUF from its library or your own</td></tr>
<tr><td>llama.cpp</td><td>Full control, odd hardware, CPU and partial GPU offload</td><td>GGUF</td></tr>
<tr><td>LM Studio</td><td>Trying models with a GUI</td><td>GGUF, or MLX on Apple silicon</td></tr>
<tr><td>vLLM</td><td>Serving many concurrent users on data-center GPUs</td><td>safetensors, full or quantized</td></tr>
</table>
<p>For our support team that means trying models on a laptop with Ollama or LM Studio, and planning for vLLM if many agents will use the assistant at once. Several names here contain a strange suffix, Q4_K_M. It decides how much memory you need.</p>`,
        he: `<p>Ollama הוא אחד מארבעה כלים שתפגוש שוב ושוב, וכל אחד נבנה לעבודה אחרת. <strong>llama.cpp</strong> הוא מנוע שכתוב ב-C++ ונמצא מתחת לחלק גדול מהאקוסיסטם המקומי. ה-<code>llama-server</code> שלו מקבל קובץ GGUF ונותן web UI, API תואם OpenAI (<code>/v1/chat/completions</code>), מטריקות של Prometheus ושליטה מדויקת ב-sampling. בפקודה הזאת אתה מחליט על דברים ש-Ollama החליט במקומך:</p>
<pre># -c: context size in tokens;  -ngl: layers to put on the GPU (99 = all of them)
# set --port explicitly; the default port has changed between versions
llama-server -m ./model-Q4_K_M.gguf \\
  -c 8192 \\
  -ngl 99 \\
  --port 8080</pre>
<p>ב-GPU קטן, <code>-ngl N</code> שם עליו רק N שכבות ומשאיר את השאר על ה-CPU. השרת גם יודע למשוך מודל ישר מ-Hugging Face עם <code>-hf &lt;user&gt;/&lt;repo&gt;:Q4_K_M</code>.</p>
<p><strong>LM Studio</strong> עושה את אותה עבודה בתור אפליקציית desktop: מחפשים ומורידים מודלים, מדברים איתם, ומרימים שרת מקומי עם endpoints תואמי OpenAI (בתיעוד שלהם: <code>http://localhost:1234/v1</code>). זו דרך טובה לנסות מודלים בלי טרמינל.</p>
<p><strong>vLLM</strong> הוא סיפור אחר. זה שרת ל-GPU-ים עם throughput גבוה, שטוען משקולות ב-safetensors ומשרת הרבה משתמשים בו-זמנית, עם continuous batching ו-KV cache שמחולק לדפים. איך זה עובד מוסבר בשיעורים <a href="#/lesson/ai-llm-serving">LLM serving</a> ו-<a href="#/lesson/k8s-gpu-inference">GPU inference על Kubernetes</a>. להפעיל אותו נראה פשוט באותה מידה:</p>
<pre>vllm serve &lt;org&gt;/&lt;model&gt; --dtype auto --api-key "$VLLM_KEY"
# OpenAI-compatible API on http://localhost:8000/v1</pre>
<p>כשמשווים ביניהם, הבחירה תלויה בעיקר בשאלה מי ישתמש בזה:</p>
<table>
<tr><th>כלי</th><th>הכי מתאים ל</th><th>משקולות</th></tr>
<tr><td>Ollama</td><td>מפתחים וכלים פנימיים קטנים; פקודה אחת</td><td>GGUF מהספרייה שלו או משלך</td></tr>
<tr><td>llama.cpp</td><td>שליטה מלאה, חומרה לא שגרתית, CPU ו-offload חלקי ל-GPU</td><td>GGUF</td></tr>
<tr><td>LM Studio</td><td>לנסות מודלים עם ממשק גרפי</td><td>GGUF, וב-Apple silicon גם MLX</td></tr>
<tr><td>vLLM</td><td>לשרת הרבה משתמשים במקביל על GPU-ים של data center</td><td>safetensors, מלא או אחרי quantization</td></tr>
</table>
<p>בשביל צוות התמיכה שלנו זה אומר לנסות מודלים על לפטופ עם Ollama או LM Studio, ולתכנן vLLM אם הרבה נציגים ישתמשו בעוזר בו-זמנית. בכמה מהשמות כאן מופיעה סיומת מוזרה, Q4_K_M. היא קובעת כמה זיכרון תצטרך.</p>`
      }
    },
    {
      h: { en: "Quantization: trading bits for memory", he: "Quantization: להחליף bits בזיכרון" },
      body: {
        en: `<p>The suffix is the name of a <strong>quantization</strong>. Quantizing means storing every weight in fewer bits: a group of weights shares one scale, and each weight becomes a small integer. The model gets 2-4x smaller. It usually gets faster too, because the speed of writing tokens is mostly limited by how fast memory can be read. The price is some quality.</p>
<p>The llama.cpp project measured what this does to an 8B model. Follow the size column down, and see where the last column starts to warn you:</p>
<table>
<tr><th>Type</th><th>Bits / weight</th><th>Size (GiB)</th><th>Use it when</th></tr>
<tr><td>F16 / BF16</td><td>16</td><td>15</td><td>Reference quality, or vLLM on big GPUs</td></tr>
<tr><td>Q8_0</td><td>8.5</td><td>7.95</td><td>Practically lossless; you have the memory</td></tr>
<tr><td>Q6_K</td><td>6.6</td><td>6.14</td><td>Very close to Q8 and smaller</td></tr>
<tr><td>Q5_K_M</td><td>5.7</td><td>5.33</td><td>A safe step up from Q4</td></tr>
<tr><td>Q4_K_M</td><td>4.9</td><td>4.58</td><td>The common default; good balance</td></tr>
<tr><td>Q3_K_M / Q2_K</td><td>4.0 / 3.2</td><td>3.74 / 2.95</td><td>Only when nothing else fits; quality drops noticeably</td></tr>
</table>
<p>Down to Q4_K_M you save a lot and lose little. Below it, quality drops noticeably. That's why Q4_K_M is the default you'll see in most model repos, and what llama.cpp's <code>-hf</code> download picks when you don't name one.</p>
<p>Now the names are readable. The number is the main bit width. <strong>K</strong> means the "k-quant" block scheme. <strong>S</strong>, <strong>M</strong> and <strong>L</strong> are small, medium and large mixes, in which some sensitive tensors are kept at higher precision.</p>
<p>Two rules of thumb help you choose. For the same memory, a bigger model at Q4 usually beats a smaller model at Q8. And quality loss shows up first in long reasoning, in code and in text that isn't English, so test Hebrew specifically if your tickets are in Hebrew. Compare on <em>your</em> eval set, not on a feeling.</p>
<p>So the weights take about 5 GB. Does that mean an 8 GB GPU is enough?</p>`,
        he: `<p>הסיומת היא שם של <strong>quantization</strong>. המשמעות היא לשמור כל משקולת בפחות bits: קבוצה של משקולות חולקת scale אחד, וכל משקולת הופכת למספר שלם קטן. המודל נעשה קטן פי 2 עד 4. בדרך כלל הוא גם מהיר יותר, כי קצב הכתיבה של token-ים מוגבל בעיקר במהירות הקריאה מהזיכרון. המחיר הוא קצת מהאיכות.</p>
<p>פרויקט llama.cpp מדד מה זה עושה למודל 8B. רד לאורך עמודת הגודל, וראה איפה העמודה האחרונה מתחילה להזהיר:</p>
<table>
<tr><th>סוג</th><th>Bits למשקולת</th><th>גודל ב-GiB</th><th>מתי להשתמש</th></tr>
<tr><td>F16 / BF16</td><td>16</td><td>15</td><td>איכות ייחוס, או vLLM על GPU-ים גדולים</td></tr>
<tr><td>Q8_0</td><td>8.5</td><td>7.95</td><td>כמעט בלי אובדן איכות; כשיש לך את הזיכרון</td></tr>
<tr><td>Q6_K</td><td>6.6</td><td>6.14</td><td>קרוב מאוד ל-Q8 וקטן יותר</td></tr>
<tr><td>Q5_K_M</td><td>5.7</td><td>5.33</td><td>צעד בטוח מעל Q4</td></tr>
<tr><td>Q4_K_M</td><td>4.9</td><td>4.58</td><td>ברירת המחדל הנפוצה; איזון טוב</td></tr>
<tr><td>Q3_K_M / Q2_K</td><td>4.0 ו-3.2</td><td>3.74 ו-2.95</td><td>רק כששום דבר אחר לא נכנס; האיכות יורדת בצורה מורגשת</td></tr>
</table>
<p>עד Q4_K_M חוסכים הרבה ומאבדים מעט. מתחתיו האיכות יורדת בצורה מורגשת. לכן Q4_K_M היא ברירת המחדל שתראה ברוב ה-repos של מודלים, ואותה בוחרת ההורדה עם <code>-hf</code> ב-llama.cpp כשלא מציינים אחרת.</p>
<p>עכשיו אפשר לקרוא את השמות. המספר הוא רוחב ה-bits העיקרי. האות <strong>K</strong> מסמנת את שיטת הבלוקים שנקראת k-quant. האותיות <strong>S</strong>, <strong>M</strong> ו-<strong>L</strong> הן תמהיל קטן, בינוני וגדול, שבו חלק מה-tensors הרגישים נשארים בדיוק גבוה יותר.</p>
<p>שני כללי אצבע עוזרים לבחור. באותו זיכרון, מודל גדול יותר ב-Q4 בדרך כלל מנצח מודל קטן יותר ב-Q8. וירידת האיכות מופיעה קודם ב-reasoning ארוך, בקוד ובטקסט שאינו אנגלית, אז אם ה-tickets שלך בעברית, בדוק עברית במיוחד. השווה על ה-eval set <em>שלך</em>, לא לפי תחושה.</p>
<p>אז המשקולות תופסות בערך 5 GB. האם זה אומר ש-GPU של 8 GB מספיק?</p>`
      }
    },
    {
      h: { en: "Memory math: will it fit, and CPU vs GPU vs Apple silicon", he: "חשבון זיכרון: האם זה ייכנס, ו-CPU מול GPU מול Apple silicon" },
      body: {
        en: `<p>Only for a while, because the weights are one of three parts. While the model works it also keeps a <strong>KV cache</strong>, two vectors (a key and a value) that every layer stores for every token in the context. Here is the whole formula. See which line has the number of users in it:</p>
<pre>memory  ~  weights  +  KV cache  +  runtime overhead (~0.5-1 GB+)
weights  = params x bits_per_weight / 8
KV cache = 2 (K and V) x layers x kv_heads x head_dim x bytes x context_tokens x concurrent_requests</pre>
<p>The weights are paid once. The cache is paid for every token, for every request that runs at the same time. Let's put numbers in, for an 8B model at Q4_K_M with an FP16 cache. It uses grouped-query attention, with 32 layers and 8 KV heads of 128 dimensions:</p>
<pre>weights   = 8B x 4.9 / 8                    ~ 4.9 GB
KV / token = 2 x 32 x 8 x 128 x 2 bytes     = 128 KiB
KV @ 8K context  = 8,192 x 128 KiB          = 1 GiB
KV @ 32K context                            = 4 GiB
total @ 8K ~ 6.5 GB  -> fits an 8 GB GPU;  @ 32K ~ 9.5 GB -> it doesn't</pre>
<p>With an 8K context the model fits an 8 GB GPU. With 32K it doesn't, although the model file is the same. A long context can cost almost as much memory as the model itself, and every concurrent user needs a cache of their own. This is why servers like vLLM put so much work into managing the KV cache.</p>
<p>With the total in hand, choose where to run it:</p>
<ul>
<li><strong>NVIDIA GPU</strong>: the fastest per dollar for local inference. The limit is VRAM: 8-24 GB on consumer cards, 48-80 GB and more in the data center. Decode speed follows memory bandwidth.</li>
<li><strong>Apple silicon</strong>: the CPU and GPU share one pool of <em>unified memory</em>, so a 64 GB Mac can hold a 40 GB model that doesn't fit a 24 GB card. It's slower than a big NVIDIA card, but quiet and simple.</li>
<li><strong>CPU only</strong>: fine for small models (1-8B at Q4) and batch jobs. Expect a few tokens per second, limited by RAM bandwidth.</li>
<li><strong>Split</strong>: llama.cpp and Ollama can put some layers on the GPU and the rest on the CPU. It runs, but the CPU part sets the pace.</li>
</ul>
<p>We may start on a laptop and end on a GPU server. Do we have to rewrite the application on the way?</p>`,
        he: `<p>רק עד גבול מסוים, כי המשקולות הן חלק אחד מתוך שלושה. בזמן העבודה המודל מחזיק גם <strong>KV cache</strong>: שני וקטורים (key ו-value) שכל שכבה שומרת לכל token שב-context. הנה הנוסחה המלאה. חפש באיזו שורה מופיע מספר המשתמשים:</p>
<pre>memory  ~  weights  +  KV cache  +  runtime overhead (~0.5-1 GB+)
weights  = params x bits_per_weight / 8
KV cache = 2 (K and V) x layers x kv_heads x head_dim x bytes x context_tokens x concurrent_requests</pre>
<p>על המשקולות משלמים פעם אחת. על ה-cache משלמים לפי כל token, בכל בקשה שרצה באותו זמן. נציב מספרים עבור מודל 8B ב-Q4_K_M עם cache של FP16. הוא משתמש ב-grouped-query attention, עם 32 שכבות ו-8 KV heads של 128 ממדים:</p>
<pre>weights   = 8B x 4.9 / 8                    ~ 4.9 GB
KV / token = 2 x 32 x 8 x 128 x 2 bytes     = 128 KiB
KV @ 8K context  = 8,192 x 128 KiB          = 1 GiB
KV @ 32K context                            = 4 GiB
total @ 8K ~ 6.5 GB  -> fits an 8 GB GPU;  @ 32K ~ 9.5 GB -> it doesn't</pre>
<p>עם context של 8K המודל נכנס ל-GPU של 8 GB. עם 32K הוא לא נכנס, למרות שקובץ המודל הוא אותו קובץ. context ארוך יכול לעלות זיכרון כמעט כמו המודל עצמו, וכל משתמש במקביל צריך cache משלו. לכן שרתים כמו vLLM משקיעים כל כך הרבה בניהול ה-KV cache.</p>
<p>כשהסכום ביד, אפשר לבחור איפה להריץ:</p>
<ul>
<li><strong>GPU של NVIDIA</strong>: הכי מהיר לכל דולר ל-inference מקומי. המגבלה היא ה-VRAM: בין 8 ל-24 GB בכרטיסים ביתיים, ובין 48 ל-80 GB ומעלה ב-data center. מהירות ה-decode הולכת לפי ה-memory bandwidth.</li>
<li><strong>Apple silicon</strong>: ה-CPU וה-GPU חולקים מאגר אחד של <em>unified memory</em>, ולכן Mac עם 64 GB יכול להחזיק מודל של 40 GB שלא נכנס לכרטיס של 24 GB. הוא איטי יותר מכרטיס NVIDIA גדול, אבל שקט ופשוט.</li>
<li><strong>CPU בלבד</strong>: מתאים למודלים קטנים (עד 8B ב-Q4) ולעבודות batch. צפה לכמה token-ים בשנייה, במגבלת רוחב הפס של ה-RAM.</li>
<li><strong>פיצול</strong>: ב-llama.cpp וב-Ollama אפשר לשים חלק מהשכבות על ה-GPU ואת השאר על ה-CPU. זה רץ, אבל החלק של ה-CPU קובע את הקצב.</li>
</ul>
<p>אולי נתחיל על לפטופ ונסיים על שרת GPU. האם נצטרך לשכתב את האפליקציה בדרך?</p>`
      }
    },
    {
      h: { en: "One API for all of them: OpenAI-compatible endpoints", he: "API אחד לכולם: endpoints תואמי OpenAI" },
      body: {
        en: `<p>No, and that's the most useful thing these tools have in common. Ollama, llama.cpp, LM Studio and vLLM all expose <code>/v1/chat/completions</code> in the OpenAI request format. Here's a call to the model we packaged earlier:</p>
<pre>curl http://localhost:11434/v1/chat/completions \\
  -H "Content-Type: application/json" \\
  -d '{
    "model": "sre-helper",
    "messages": [{"role": "user", "content": "Why would a Pod be stuck in ContainerCreating?"}],
    "temperature": 0.2
  }'</pre>
<p>And the same thing from Python, with the regular OpenAI client. The interesting line is <code>base_url</code>:</p>
<pre>from openai import OpenAI
client = OpenAI(base_url="http://localhost:11434/v1", api_key="unused-locally")
r = client.chat.completions.create(
    model="sre-helper",
    messages=[{"role": "user", "content": "Summarize this alert: ..."}])
print(r.choices[0].message.content, r.usage)</pre>
<p>To move from the laptop to vLLM, or to a hosted API, you change the base URL, the model name and the key. The code around them stays. So you can develop against a local model for free, run your evals against both, and later route requests by sensitivity or cost through an AI gateway.</p>
<blockquote>⚠️ Production tip: "compatible" means the common subset. Tool calling, JSON-schema output, logprobs and newer endpoints differ by server and by model. A small model may support the tool-call format and still call tools badly. Test the exact features you use.</blockquote>
<p>Technically the plan works. One question remains, and it isn't technical: are we allowed to, and is it worth it?</p>`,
        he: `<p>לא, וזה הדבר השימושי ביותר שמשותף לכלים האלה. Ollama, llama.cpp, LM Studio ו-vLLM כולם חושפים <code>/v1/chat/completions</code> בפורמט הבקשה של OpenAI. הנה קריאה למודל שארזנו קודם:</p>
<pre>curl http://localhost:11434/v1/chat/completions \\
  -H "Content-Type: application/json" \\
  -d '{
    "model": "sre-helper",
    "messages": [{"role": "user", "content": "Why would a Pod be stuck in ContainerCreating?"}],
    "temperature": 0.2
  }'</pre>
<p>ואותו דבר מ-Python, עם הלקוח הרגיל של OpenAI. השורה המעניינת היא <code>base_url</code>:</p>
<pre>from openai import OpenAI
client = OpenAI(base_url="http://localhost:11434/v1", api_key="unused-locally")
r = client.chat.completions.create(
    model="sre-helper",
    messages=[{"role": "user", "content": "Summarize this alert: ..."}])
print(r.choices[0].message.content, r.usage)</pre>
<p>כדי לעבור מהלפטופ ל-vLLM, או ל-API מנוהל, משנים את ה-base URL, את שם המודל ואת המפתח. הקוד מסביב נשאר. לכן אפשר לפתח מול מודל מקומי בחינם, להריץ evals מול שניהם, ובהמשך לנתב בקשות לפי רגישות או עלות דרך AI gateway.</p>
<blockquote>⚠️ טיפ לפרודקשן: "תואם" אומר את התת-קבוצה המשותפת. Tool calling, פלט לפי JSON schema, logprobs ו-endpoints חדשים שונים בין שרתים ובין מודלים. מודל קטן יכול לתמוך בפורמט של tool calls ועדיין לקרוא ל-tools גרוע. בדוק בדיוק את היכולות שאתה משתמש בהן.</blockquote>
<p>מבחינה טכנית התוכנית עובדת. נשארה שאלה אחת, והיא לא טכנית: האם מותר לנו, והאם זה משתלם?</p>`
      }
    },
    {
      h: { en: "Licenses, and when local actually wins", he: "רישיונות, ומתי מקומי באמת מנצח" },
      body: {
        en: `<p>Start with permission. <strong>Open weights is not open source.</strong> The Open Source Initiative's Open Source AI Definition (v1.0) asks for the weights, the training and inference code, and enough information about the training data, all under OSI-approved terms. Most popular open-weights models publish only the weights, under a license of their own.</p>
<p>So before you ship, open the license on the model card and look for five things: commercial use, thresholds on users or revenue, an acceptable-use policy that you must pass on to your users, attribution and naming rules, and whether outputs may be used to train other models. Weights under Apache-2.0 or MIT are the easy case. A custom license needs a lawyer's look.</p>
<p>Then ask whether it's worth it. Each row here is an argument, and you probably have several on both sides:</p>
<table>
<tr><th>Local / self-hosted wins when</th><th>Hosted API wins when</th></tr>
<tr><td>Data must not leave your network (privacy, regulation, customer contracts)</td><td>You need the strongest available model for hard reasoning, code or long agent runs</td></tr>
<tr><td>Offline or air-gapped sites</td><td>Traffic is spiky or small, so paying per token beats idle GPUs</td></tr>
<tr><td>High, steady volume of simple tasks (classification, extraction, embeddings) where a small model is good enough</td><td>You don't want to run GPUs, upgrades, scaling and on-call for inference</td></tr>
<tr><td>You need a fixed, pinned model that never changes under you</td><td>You need features like huge context, built-in tools or multimodal at top quality</td></tr>
</table>
<p>Do the cost math honestly. A GPU server costs money 24/7, plus engineering time, while a small hosted model may cost cents per thousand requests. Many teams end up with both: small local models for private, high-volume or offline work, a hosted frontier model for the hard 10%, and one gateway in front (see <a href="#/lesson/ai-llmops">LLMOps</a>).</p>
<p>Our ticket assistant falls in the first row, so local it is. Pick an instruct model with a license that fits, start at Q4_K_M, calculate the weights plus a cache for every concurrent user, and test it on real tickets. The thing to remember is that the file size tells you only half of the memory story. To turn this model into something that support people can talk to, continue with <a href="#/lesson/agents-build-custom-bot">building your own bot</a>.</p>`,
        he: `<p>נתחיל מהרשות. <strong>Open weights זה לא open source.</strong> ה-Open Source AI Definition (גרסה 1.0) של ה-Open Source Initiative דורשת את המשקולות, את הקוד של האימון ושל ה-inference, ומספיק מידע על דאטת האימון, והכול בתנאים שאושרו על ידי OSI. רוב המודלים הפופולריים עם open weights מפרסמים רק את המשקולות, ברישיון משלהם.</p>
<p>לכן לפני שיוצאים לפרודקשן, פתח את הרישיון ב-model card וחפש חמישה דברים: שימוש מסחרי, ספים של משתמשים או הכנסות, מדיניות שימוש מקובל שאתה חייב להעביר למשתמשים שלך, כללי ייחוס ושמות, והאם מותר להשתמש בפלט כדי לאמן מודלים אחרים. משקולות תחת Apache-2.0 או MIT הן המקרה הקל. רישיון מותאם צריך מבט של עורך דין.</p>
<p>אחר כך שאל אם זה משתלם. כל שורה כאן היא טיעון, וסביר שיש לך כמה בכל צד:</p>
<table>
<tr><th>מקומי או self-hosted מנצח כש</th><th>API מנוהל מנצח כש</th></tr>
<tr><td>אסור שהדאטה ייצא מהרשת שלך: פרטיות, רגולציה, חוזים עם לקוחות</td><td>צריך את המודל הכי חזק שיש ל-reasoning קשה, לקוד או לריצות ארוכות של agent-ים</td></tr>
<tr><td>אתרים בלי אינטרנט או air-gapped</td><td>התנועה קטנה או קופצנית, אז תשלום לפי token זול יותר מ-GPU-ים שעומדים בטל</td></tr>
<tr><td>נפח גבוה וקבוע של משימות פשוטות (סיווג, חילוץ, embeddings) שמודל קטן מספיק להן</td><td>אתה לא רוצה לתפעל GPU-ים, שדרוגים, scaling ו-on-call בשביל inference</td></tr>
<tr><td>צריך מודל קבוע ונעול שלא משתנה מתחת לרגליים</td><td>צריך פיצ'רים כמו context ענק, tools מובנים או multimodal באיכות הכי גבוהה</td></tr>
</table>
<p>עשה את חשבון העלות ביושר. שרת GPU עולה כסף 24/7 ועוד זמן הנדסה, ומודל מנוהל קטן יכול לעלות סנטים לאלף בקשות. הרבה צוותים מגיעים לשילוב: מודלים מקומיים קטנים לעבודה פרטית, בנפח גבוה או בלי אינטרנט, מודל frontier מנוהל ל-10% הקשים, ו-gateway אחד לפני שניהם (ראה <a href="#/lesson/ai-llmops">LLMOps</a>).</p>
<p>העוזר שלנו ל-tickets נמצא בשורה הראשונה, אז הולכים על מקומי. בחר מודל instruct עם רישיון מתאים, התחל ב-Q4_K_M, חשב את המשקולות ועוד cache לכל משתמש במקביל, ובדוק אותו על tickets אמיתיים. מה שחשוב לזכור הוא שגודל הקובץ מספר רק חצי מסיפור הזיכרון. כדי להפוך את המודל הזה למשהו שאנשי התמיכה יכולים לדבר איתו, המשך אל <a href="#/lesson/agents-build-custom-bot">לבנות בוט משלך</a>.</p>`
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
