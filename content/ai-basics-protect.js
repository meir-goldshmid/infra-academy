/* The map of AI, NLP, LLM and vector databases; prompt vs training; protecting a model and its weights. */
window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };
INFRA.visuals = INFRA.visuals || {};
(function () {
const b = (en, he) => ({ en, he });
const pre = (s) => "<pre>" + s.trim().replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;") + "</pre>";
const sec = (hEn, hHe, en, he) => ({ h: b(hEn, hHe), body: b(en, he) });
const V = (id, ...list) => { INFRA.visuals[id] = (INFRA.visuals[id] || []).concat(list); };
const G = (term, track, lesson, en, he, aliases) => INFRA.glossary.push({ term, track, lesson, def: b(en, he), ...(aliases ? { aliases } : {}) });

// ------------------------------------------------------------------ 1. the map: AI, ML, NLP, LLM, vector DB
const NLP_PY = pre(`
from math import sqrt

def words(text):                                  # classic NLP: count words
    vocabulary = ["server", "down", "host", "unreachable", "pizza", "recipe"]
    return [text.split().count(w) for w in vocabulary]

def cosine(a, b):                                 # 1 = same direction, 0 = nothing in common
    dot = sum(x * y for x, y in zip(a, b))
    return dot / (sqrt(sum(x * x for x in a)) * sqrt(sum(y * y for y in b)))

# what an embedding model might return (3 made-up numbers instead of about 1,000)
embedding = {
    "server down":      [0.90, 0.80, 0.05],
    "host unreachable": [0.85, 0.90, 0.10],
    "pizza recipe":     [0.05, 0.10, 0.95],
}
for other in ["host unreachable", "pizza recipe"]:
    print(other, "| words:", round(cosine(words("server down"), words(other)), 2),
          "| embeddings:", round(cosine(embedding["server down"], embedding[other]), 2))
`);
const NLP_OUT = pre(`
host unreachable | words: 0.0 | embeddings: 1.0
pizza recipe | words: 0.0 | embeddings: 0.15
`);
INFRA.lessons.push({
  id: "ai-nlp-llm-map", track: "agents", order: 0.2, icon: "🗺️", level: 1, minutes: 12,
  title: b("AI, ML, NLP, LLM and Vector DB: the Map That Puts the Words in Order", "AI, ML, NLP, LLM ו-Vector DB: המפה שעושה סדר במילים"),
  tldr: b("NLP is the field: making computers work with human language. An LLM is one tool in that field, the strongest one today. Embeddings turn meaning into numbers, a vector DB finds the nearest ones quickly, and the LLM writes the answer. They are different parts of one system, not competitors.",
          "NLP הוא התחום: לגרום למחשב לעבוד עם שפה אנושית. LLM הוא כלי אחד בתחום הזה, החזק ביותר היום. Embedding הופך משמעות למספרים, Vector DB מוצא מהר את הקרובים ביותר, וה-LLM כותב את התשובה. אלה חלקים שונים של מערכת אחת, לא מתחרים."),
  intro: b(`<p>A planning meeting. One person says "we need NLP", the second says "just use an LLM", and the third has already opened a tab with prices of vector databases. Everybody nods, and nobody is talking about the same thing.</p>
<p>In this lesson we put the words on one map. By the end you'll be able to say what each one does, which problem it solves, and which of them your project really needs.</p>`,
    `<p>ישיבת תכנון. אחד אומר "אנחנו צריכים NLP", השני אומר "פשוט ניקח LLM", והשלישי כבר פתח טאב עם מחירים של Vector DB. כולם מהנהנים, ואף אחד לא מדבר על אותו דבר.</p>
<p>בשיעור הזה נשים את המילים על מפה אחת. בסוף תדע להגיד מה כל אחת עושה, איזו בעיה היא פותרת, ואילו מהן הפרויקט שלך באמת צריך.</p>`),
  analogy: b("A library. NLP is the whole profession of working with texts. The embedding model is the librarian who decides on which shelf a book belongs, so that similar books stand together. The vector DB is the shelves and the quick way to the right one. The LLM is the well-read person at the desk who takes the three books you were handed and explains them to you. Without books on the desk, they answer from memory, and sometimes invent.",
             "ספרייה. NLP הוא כל המקצוע של עבודה עם טקסטים. מודל ה-embedding הוא הספרן שמחליט על איזה מדף יעמוד כל ספר, כך שספרים דומים עומדים זה ליד זה. ה-Vector DB הוא המדפים והדרך המהירה למדף הנכון. ה-LLM הוא האדם הקרוא שיושב בדלפק, לוקח את שלושת הספרים שהגישו לו ומסביר לך אותם. בלי ספרים על הדלפק הוא עונה מהזיכרון, ולפעמים ממציא."),
  sections: [
    sec("Circles inside circles", "עיגולים בתוך עיגולים",
      `<p>Most of these words aren't alternatives. Each one sits inside, or next to, another. Read the table from the widest to the narrowest:</p>
<table><tr><th>Word</th><th>What it is</th><th>Example</th></tr>
<tr><td>AI</td><td>Any system that does something we'd call clever, also with hand-written rules</td><td>A chess engine, a chatbot</td></tr>
<tr><td>ML (machine learning)</td><td>AI that learns from examples instead of from rules</td><td>A fraud score</td></tr>
<tr><td>Deep learning</td><td>ML with neural networks of many layers</td><td>Face recognition, speech to text</td></tr>
<tr><td>LLM</td><td>A huge neural network that was trained to predict the next piece of text</td><td>Claude, GPT, Gemini, Llama</td></tr>
<tr><td>Generative AI</td><td>Models that produce something new: text, an image, sound</td><td>LLMs and image generators</td></tr></table>
<p>NLP (natural language processing) isn't in that list, because it's a <strong>field of problems</strong> and not a technique. It cuts across the circles: you can solve a language problem with a regular expression, with a small ML model or with an LLM. So "NLP or LLM?" is like asking "transport or a truck?".</p>
<p>What did people do with language before there were LLMs?</p>`,
      `<p>רוב המילים האלה הן לא חלופות. כל אחת יושבת בתוך אחרת, או לידה. קרא את הטבלה מהרחב אל הצר:</p>
<table><tr><th>מילה</th><th>מה זה</th><th>דוגמה</th></tr>
<tr><td>AI</td><td>כל מערכת שעושה משהו שהיינו קוראים לו חכם, גם עם כללים שנכתבו ביד</td><td>תוכנת שחמט, צ'אטבוט</td></tr>
<tr><td>ML (machine learning)</td><td>AI שלומד מדוגמאות במקום מכללים</td><td>ציון סיכון להונאה</td></tr>
<tr><td>Deep learning</td><td>ML עם רשתות נוירונים של הרבה שכבות</td><td>זיהוי פנים, תמלול דיבור</td></tr>
<tr><td>LLM</td><td>רשת נוירונים ענקית שאומנה לחזות את קטע הטקסט הבא</td><td>Claude, GPT, Gemini, Llama</td></tr>
<tr><td>Generative AI</td><td>מודלים שמייצרים משהו חדש: טקסט, תמונה, קול</td><td>מודלי LLM ומחוללי תמונות</td></tr></table>
<p>המילה NLP (עיבוד שפה טבעית) לא ברשימה, כי היא <strong>תחום של בעיות</strong> ולא טכניקה. היא חוצה את העיגולים: אפשר לפתור בעיית שפה עם regex, עם מודל ML קטן או עם LLM. לכן השאלה "NLP או LLM?" דומה לשאלה "תחבורה או משאית?".</p>
<p>ומה עשו עם שפה לפני שהיו LLMs?</p>`),
    sec("NLP is a list of jobs", "NLP הוא רשימה של עבודות",
      `<p>For decades every language task had its own model, its own data and its own team. Most of these tasks still run in products today:</p>
<table><tr><th>Task</th><th>Question it answers</th><th>In an infra team</th></tr>
<tr><td>Classification</td><td>Which box does this text go into?</td><td>Route a ticket to the right team</td></tr>
<tr><td>Sentiment</td><td>Is the writer angry or pleased?</td><td>Raise the priority of an angry customer</td></tr>
<tr><td>NER (named entity recognition)</td><td>Which names, dates, IPs appear here?</td><td>Pull hostnames out of an incident report, hide personal data</td></tr>
<tr><td>Search and similarity</td><td>Which texts talk about the same thing?</td><td>Find a similar past incident</td></tr>
<tr><td>Translation, summary, answers</td><td>Write a new text from this one</td><td>Summarise a 300-message channel</td></tr></table>
<p>One LLM can do all five from a sentence of instructions, and this is what changed. It doesn't mean it should. A small classifier answers in milliseconds on a CPU, always gives the same answer and costs almost nothing. The usual choice: an LLM to start quickly and for the variety, a small model for one fixed task with millions of texts a day.</p>
<p>Both of them have the same basic problem. A computer calculates with numbers, and "server down" is not a number.</p>`,
      `<p>במשך עשרות שנים לכל משימת שפה היו מודל משלה, נתונים משלה וצוות משלה. רוב המשימות האלה עדיין רצות במוצרים:</p>
<table><tr><th>משימה</th><th>על איזו שאלה היא עונה</th><th>בצוות תשתיות</th></tr>
<tr><td>Classification</td><td>לאיזו קטגוריה הטקסט שייך?</td><td>לנתב ticket לצוות הנכון</td></tr>
<tr><td>Sentiment</td><td>הכותב כועס או מרוצה?</td><td>להעלות עדיפות ללקוח כועס</td></tr>
<tr><td>NER (זיהוי ישויות)</td><td>אילו שמות, תאריכים וכתובות IP מופיעים כאן?</td><td>לחלץ hostnames מדוח תקלה, להסתיר מידע אישי</td></tr>
<tr><td>חיפוש ודמיון</td><td>אילו טקסטים מדברים על אותו דבר?</td><td>למצוא תקלה דומה מהעבר</td></tr>
<tr><td>תרגום, סיכום, תשובות</td><td>לכתוב טקסט חדש מתוך זה</td><td>לסכם ערוץ עם 300 הודעות</td></tr></table>
<p>LLM אחד יודע לעשות את כל החמש לפי משפט של הוראות, וזה מה שהשתנה. זה לא אומר שתמיד כדאי. מסווג קטן עונה תוך מילישניות על CPU, נותן תמיד את אותה תשובה ועולה כמעט כלום. הבחירה המקובלת: LLM כדי להתחיל מהר ובשביל הגיוון, ומודל קטן למשימה קבועה אחת עם מיליוני טקסטים ביום.</p>
<p>לשניהם יש אותה בעיה בסיסית. מחשב עושה חשבון עם מספרים, ו-"server down" הוא לא מספר.</p>`),
    sec("How does meaning become numbers?", "איך משמעות הופכת למספרים?",
      `<p>The old way was to count words. The newer way is an <strong>embedding</strong>: a model reads the text and returns a list of about a thousand numbers, so that texts with a similar meaning get similar lists. Compare the two ways on three short texts, and watch the first line of the output:</p>
${NLP_PY}
${NLP_OUT}
<p>"Server down" and "host unreachable" share no word, so counting gives 0: nothing in common, exactly like the pizza recipe. The embeddings are almost identical, because in the texts the model learned from, the two appear in the same surroundings. That is why semantic search finds a runbook even when you didn't guess the words of its title.</p>
<p>The vectors here are invented, to keep the example short. The weakness is real: an embedding is about general meaning, so <code>ERR-4012</code> and <code>ERR-4013</code> look nearly the same to it. For ids and exact names keep ordinary word search too. Combining the two is called hybrid search.</p>
<p>Comparing two lists is easy. What about ten million?</p>`,
      `<p>הדרך הישנה הייתה לספור מילים. הדרך החדשה היא <strong>embedding</strong>: מודל קורא את הטקסט ומחזיר רשימה של בערך אלף מספרים, כך שטקסטים עם משמעות דומה מקבלים רשימות דומות. השווה בין שתי הדרכים על שלושה טקסטים קצרים, ושים לב לשורה הראשונה בפלט:</p>
${NLP_PY}
${NLP_OUT}
<p>לביטויים <code>server down</code> ו-<code>host unreachable</code> אין אף מילה משותפת, ולכן הספירה נותנת 0: שום דבר במשותף, בדיוק כמו עם המתכון לפיצה. ה-embeddings כמעט זהים, כי בטקסטים שמהם המודל למד השניים מופיעים באותה סביבה. לכן חיפוש סמנטי מוצא runbook גם כשלא ניחשת את המילים שבכותרת שלו.</p>
<p>הווקטורים כאן מומצאים, כדי שהדוגמה תהיה קצרה. החולשה אמיתית: embedding מתאר משמעות כללית, ולכן <code>ERR-4012</code> ו-<code>ERR-4013</code> נראים לו כמעט אותו דבר. בשביל מזהים ושמות מדויקים השאר גם חיפוש מילים רגיל. לשילוב של השניים קוראים hybrid search.</p>
<p>להשוות שתי רשימות זה קל. ומה עם עשרה מיליון?</p>`),
    sec("Where the vector DB comes in, and where it doesn't", "איפה נכנס ה-Vector DB, ואיפה לא",
      `<p>A <strong>vector DB</strong> stores embeddings and answers one question fast: which stored vectors are nearest to this one? It uses an index that gives almost the right answer without comparing against everything. It doesn't understand text, doesn't write answers and isn't "the memory of the model". It returns ids and distances.</p>
<p>Together, the parts make <strong>RAG</strong>: embed the question, fetch the nearest paragraphs, put them in the prompt, and let the LLM answer from them. Now you can match a need to a part:</p>
<table><tr><th>You need</th><th>Take</th></tr>
<tr><td>Rewrite, summarise, or answer from a text that fits in the prompt</td><td>Only an LLM</td></tr>
<tr><td>Find similar texts, without a written answer</td><td>Embeddings and vector search, no LLM</td></tr>
<tr><td>Answers from thousands of your own documents</td><td>RAG: both of them</td></tr>
<tr><td>Totals, joins, "how many orders yesterday"</td><td>SQL. Not a vector DB</td></tr>
<tr><td>A fixed label for millions of texts</td><td>A small classifier</td></tr></table>
<blockquote>⚠️ Production tip: you may not need a new database. If you already run Postgres, the <code>pgvector</code> extension covers many projects, and the documents, permissions and vectors stay in one place. Remember that the vectors are derived from your documents: protect them like the documents themselves.</blockquote>
<p>Back to the meeting. "We need NLP" names the problem, "take an LLM" names a tool, and a vector DB is needed only if the answers sit in documents that are too many for one prompt. Ask first: what goes in, what should come out, and how many times a day? Next: <a href="#/lesson/agents-how-llms-work">how an LLM really works</a>, and in depth <a href="#/lesson/db-vector">vector databases</a> and <a href="#/lesson/ai-rag-deep">RAG</a>.</p>`,
      `<p><strong>Vector DB</strong> שומר embeddings ועונה מהר על שאלה אחת: אילו וקטורים שמורים הכי קרובים לזה? הוא משתמש באינדקס שנותן תשובה כמעט מדויקת בלי להשוות מול הכול. הוא לא מבין טקסט, לא כותב תשובות, והוא לא "הזיכרון של המודל". הוא מחזיר מזהים ומרחקים.</p>
<p>כל החלקים יחד הם <strong>RAG</strong>: עושים embedding לשאלה, מביאים את הפסקאות הקרובות ביותר, שמים אותן ב-prompt ונותנים ל-LLM לענות מתוכן. עכשיו אפשר להתאים חלק לצורך:</p>
<table><tr><th>מה צריך</th><th>מה לוקחים</th></tr>
<tr><td>לנסח מחדש, לסכם, או לענות מתוך טקסט שנכנס ב-prompt</td><td>רק LLM</td></tr>
<tr><td>למצוא טקסטים דומים, בלי תשובה כתובה</td><td>embeddings וחיפוש וקטורי, בלי LLM</td></tr>
<tr><td>תשובות מתוך אלפי מסמכים שלך</td><td>RAG: שניהם</td></tr>
<tr><td>סיכומים, joins, "כמה הזמנות היו אתמול"</td><td>SQL. לא Vector DB</td></tr>
<tr><td>תווית קבועה למיליוני טקסטים</td><td>מסווג קטן</td></tr></table>
<blockquote>⚠️ טיפ לפרודקשן: אולי לא צריך database חדש. אם כבר רץ אצלך Postgres, התוסף <code>pgvector</code> מספיק להרבה פרויקטים, והמסמכים, ההרשאות והווקטורים נשארים במקום אחד. זכור שהווקטורים נוצרו מהמסמכים שלך: הגן עליהם כמו על המסמכים עצמם.</blockquote>
<p>בחזרה לישיבה. "אנחנו צריכים NLP" זה שם של הבעיה, "ניקח LLM" זה שם של כלי, ו-Vector DB צריך רק אם התשובות נמצאות במסמכים שלא נכנסים כולם ב-prompt אחד. שאל קודם: מה נכנס, מה צריך לצאת, וכמה פעמים ביום? השלב הבא: <a href="#/lesson/agents-how-llms-work">איך LLM באמת עובד</a>, ולעומק <a href="#/lesson/db-vector">Vector databases</a> ו-<a href="#/lesson/ai-rag-deep">RAG</a>.</p>`)
  ],
  handsOn: [
    { cmd: "pip install sentence-transformers && python -c \"from sentence_transformers import SentenceTransformer as S; m=S('all-MiniLM-L6-v2'); e=m.encode(['server down','host unreachable','pizza recipe']); print(e.shape); print(m.similarity(e,e))\"", what: b("Real embeddings on your laptop: 384 numbers per text. Compare the similarities with the ones in the lesson.", "embeddings אמיתיים על המחשב שלך: 384 מספרים לכל טקסט. השווה את הדמיון למספרים שבשיעור.") },
    { cmd: "docker run --rm -d --name pgv -e POSTGRES_PASSWORD=dev pgvector/pgvector:pg17 && sleep 8 && docker exec pgv psql -U postgres -c \"CREATE EXTENSION vector\" -c \"SELECT '[0.9,0.8]'::vector <=> '[0.85,0.9]'::vector AS distance\"", what: b("Vector search in plain Postgres. The operator is cosine distance: 0 means the same direction.", "חיפוש וקטורי ב-Postgres רגיל. האופרטור מחשב cosine distance: 0 אומר אותו כיוון.") }
  ],
  mnemonic: b("NLP is the job, the embedding is the address, the vector DB is the map, the LLM is the speaker.", "NLP הוא העבודה, embedding הוא הכתובת, Vector DB הוא המפה, ו-LLM הוא הדובר."),
  pitfalls: [
    b("<strong>Buying a vector DB before there is a search problem.</strong> If all the text fits in the prompt, put it in the prompt.", "<strong>לקנות Vector DB לפני שיש בעיית חיפוש.</strong> אם כל הטקסט נכנס ב-prompt, שים אותו ב-prompt."),
    b("<strong>Mixing embeddings from two models.</strong> Their numbers don't live in the same space. A new model means calculating all the vectors again.", "<strong>לערבב embeddings משני מודלים.</strong> המספרים שלהם לא נמצאים באותו מרחב. מודל חדש אומר לחשב מחדש את כל הווקטורים."),
    b("<strong>Vector search for counting.</strong> \"How many incidents last month?\" is a query for SQL. Nearest neighbours don't count.", "<strong>חיפוש וקטורי בשביל ספירה.</strong> \"כמה תקלות היו בחודש שעבר?\" זו שאילתת SQL. חיפוש שכנים קרובים לא סופר.")
  ],
  interview: [
    { q: b("What is the difference between NLP and an LLM?", "מה ההבדל בין NLP ל-LLM?"), a: b("NLP is the field of making computers work with human language: classification, entity extraction, search, translation. An LLM is one kind of model that can do many of these tasks from instructions. For a fixed task at high volume I'd still compare it with a small dedicated model, because of cost, latency and stable output.", "NLP הוא התחום של עבודה עם שפה אנושית במחשב: סיווג, חילוץ ישויות, חיפוש, תרגום. LLM הוא סוג אחד של מודל שיודע לעשות הרבה מהמשימות האלה לפי הוראות. למשימה קבועה בנפח גבוה עדיין כדאי להשוות אותו למודל קטן וייעודי, בגלל עלות, latency ופלט יציב.") },
    { q: b("Does an LLM need a vector DB?", "האם LLM צריך Vector DB?"), a: b("No. A vector DB is needed when the relevant text has to be found among more documents than fit in the prompt, and the search is by meaning. The LLM never talks to it: the application searches, then puts the results in the prompt. For a small set of documents, or for exact lookups, it only adds something to operate.", "לא. צריך Vector DB כשהטקסט הרלוונטי נמצא בין יותר מסמכים ממה שנכנס ב-prompt, והחיפוש הוא לפי משמעות. ה-LLM לא מדבר איתו בכלל: האפליקציה מחפשת, ואז שמה את התוצאות ב-prompt. כשיש מעט מסמכים, או כשמחפשים ערך מדויק, הוא רק עוד רכיב לתפעל.") }
  ],
  quiz: [
    { q: b("Which sentence is right?", "איזה משפט נכון?"), options: [b("An LLM replaces the field of NLP", "LLM מחליף את התחום של NLP"), b("An LLM is one tool for solving NLP tasks", "LLM הוא כלי אחד לפתרון משימות NLP"), b("NLP is a kind of LLM", "NLP הוא סוג של LLM"), b("NLP works only with neural networks", "NLP עובד רק עם רשתות נוירונים")], answer: 1, explain: b("NLP is the field of problems. You can also solve some of them with rules or a small model.", "NLP הוא תחום הבעיות. חלק מהן אפשר לפתור גם עם כללים או עם מודל קטן.") },
    { q: b("What does a vector DB return for a question?", "מה Vector DB מחזיר לשאלה?"), options: [b("A written answer", "תשובה כתובה"), b("The model's weights", "את המשקולות של המודל"), b("The nearest stored items and their distances", "את הפריטים השמורים הקרובים ביותר ואת המרחקים שלהם"), b("The number of matching rows", "את מספר השורות המתאימות")], answer: 2, explain: b("Writing the answer is the LLM's part.", "ניסוח התשובה הוא החלק של ה-LLM.") },
    { q: b("Users search for the exact error code <code>ERR-4012</code> and get <code>ERR-4013</code>. What helps?", "משתמשים מחפשים את קוד השגיאה המדויק <code>ERR-4012</code> ומקבלים את <code>ERR-4013</code>. מה עוזר?"), options: [b("A bigger LLM", "LLM גדול יותר"), b("Higher temperature", "temperature גבוה יותר"), b("More vectors", "עוד וקטורים"), b("Adding ordinary word search next to the vectors", "להוסיף חיפוש מילים רגיל ליד הווקטורים")], answer: 3, explain: b("Embeddings describe general meaning. Exact names need exact matching: hybrid search.", "embeddings מתארים משמעות כללית. שמות מדויקים צריכים התאמה מדויקת: hybrid search.") }
  ],
  related: ["agents-how-llms-work", "ai-how-models-learn", "db-vector", "ai-rag-deep", "ai-prompt-vs-training"]
});
V("ai-nlp-llm-map", {
  kind: "scene", h: 330, after: 4,
  t: b("One question passes through all the words", "שאלה אחת עוברת דרך כל המילים"),
  intro: b("The application runs the show. Notice that the LLM never touches the database.", "האפליקציה מנהלת את הכול. שים לב שה-LLM לא נוגע ב-database בכלל."),
  nodes: { u: [90, 165, b("User", "משתמש"), "", { w: 110 }], a: [300, 165, b("Application", "אפליקציה"), b("runs the steps", "מריצה את השלבים"), { w: 160, h: 54 }], e: [300, 45, "Embedding model", b("text to numbers", "מטקסט למספרים"), { w: 180, h: 54 }], v: [590, 100, "Vector DB", b("finds the nearest", "מוצא את הקרובים"), { w: 180, h: 54 }], l: [590, 265, "LLM", b("writes the answer", "כותב את התשובה"), { w: 180, h: 54 }] },
  links: [["u", "a"], ["a", "e"], ["a", "v"], ["a", "l"]],
  steps: [
    { go: "u>a", say: b("A question in plain language. This is an NLP problem.", "שאלה בשפה רגילה. זו בעיה של NLP."), pkt: "\"the host is unreachable, what now?\"" },
    { go: "a>e>a", say: b("The embedding model turns the question into a vector.", "מודל ה-embedding הופך את השאלה לווקטור."), pkt: "[0.85, 0.90, 0.10, ...]" },
    { go: "a>v>a", say: b("The vector DB returns the nearest paragraphs. One of them is titled \"server down\", with no shared word.", "ה-Vector DB מחזיר את הפסקאות הקרובות. הכותרת של אחת מהן היא \"server down\", בלי אף מילה משותפת."), pkt: "runbook-17  distance 0.08" },
    { go: "a>l>a", say: b("The application puts the paragraphs and the question in the prompt, and the LLM writes an answer from them.", "האפליקציה שמה את הפסקאות ואת השאלה ב-prompt, וה-LLM כותב מתוכן תשובה.") },
    { go: "a>u", say: b("The user gets an answer with a link to the source. The weights of the models didn't change at any step.", "המשתמש מקבל תשובה עם קישור למקור. המשקולות של המודלים לא השתנו באף שלב.") }
  ]
});
G("NLP", "agents", "ai-nlp-llm-map", "Natural language processing: the field of making computers work with human language, from ticket routing to translation. An LLM is one tool for it.", "עיבוד שפה טבעית: התחום שעוסק בעבודה של מחשב עם שפה אנושית, מניתוב tickets ועד תרגום. LLM הוא כלי אחד שלו.", ["natural language processing"]);
G("NER", "agents", "ai-nlp-llm-map", "Named entity recognition: finding names, dates, addresses and similar items inside free text.", "זיהוי ישויות: מציאת שמות, תאריכים, כתובות ופריטים דומים בתוך טקסט חופשי.", ["named entity recognition"]);

// ------------------------------------------------------------------ 2. prompt vs training
const TP_PY = pre(`
import hashlib

weights = {"broken": 0.1, "refund": 0.2, "thanks": 0.3}       # a "model" with three weights

def model(w, text):                    # is this message a complaint? 1 = yes, 0 = no
    return round(sum(w.get(word, 0) for word in text.split()), 2)

def fingerprint(w):                    # like the checksum of a model file
    return hashlib.sha256(repr(sorted(w.items())).encode()).hexdigest()[:8]

print("start    ", fingerprint(weights), model(weights, "broken"))

# 1. a better prompt: other input, same weights
print("prompt   ", fingerprint(weights), model(weights, "broken refund"))

# 2. training: same input, other weights
examples = [("broken", 1), ("refund", 1), ("thanks", 0)]
for _ in range(20):
    for text, right in examples:
        error = right - model(weights, text)
        for word in text.split():
            weights[word] += 0.3 * error        # a small step that reduces the error
print("training ", fingerprint(weights), model(weights, "broken"))
`);
const TP_OUT = pre(`
start     42722613 0.1
prompt    42722613 0.3
training  5c578c46 1.0
`);
INFRA.lessons.push({
  id: "ai-prompt-vs-training", track: "agents", order: 1.2, icon: "🏋️", level: 1, minutes: 13,
  title: b("Training a Model or Improving the Prompt: What Really Changes?", "לאמן מודל או לשפר prompt: מה באמת משתנה?"),
  tldr: b("A model is a file of weights. A better prompt changes what goes in and leaves the file as it was. Training changes the file. That one difference decides the price, the time, who can do it, how you roll back and where your data ends up. Start with the prompt, add RAG for knowledge, and train only when an eval proves you must.",
          "מודל הוא קובץ של משקולות. prompt טוב יותר משנה את מה שנכנס ומשאיר את הקובץ כמו שהוא. אימון משנה את הקובץ. ההבדל הזה לבדו קובע את המחיר, את הזמן, מי יכול לעשות את זה, איך חוזרים אחורה ולאן מגיע המידע שלך. התחל מה-prompt, הוסף RAG בשביל ידע, ואמן רק כש-eval מוכיח שאין ברירה."),
  intro: b(`<p>Your team's assistant answers in English when the customer writes in Hebrew. In the corridor you hear: "we trained it yesterday, it's fine now". You look, and what changed is one line in a text file. An hour later somebody else asks for a budget of GPUs, "to train it on our style".</p>
<p>Both said "train", and only one of them meant it. By the end of this lesson you'll know what weights are, what changes them and what doesn't, and how to choose the cheapest step that solves the problem.</p>`,
    `<p>העוזר של הצוות עונה באנגלית כשהלקוח כותב בעברית. במסדרון אתה שומע: "אימנו אותו אתמול, עכשיו זה בסדר". אתה בודק, ומה שהשתנה הוא שורה אחת בקובץ טקסט. שעה אחר כך מישהו אחר מבקש תקציב ל-GPUs, "כדי לאמן אותו על הסגנון שלנו".</p>
<p>שניהם אמרו "לאמן", ורק אחד מהם התכוון לזה. בסוף השיעור תדע מה הן משקולות, מה משנה אותן ומה לא, ואיך לבחור את הצעד הזול ביותר שפותר את הבעיה.</p>`),
  analogy: b("An actor. The prompt is the director's note before a scene: \"speak slowly, you're tired\". It works at once and is forgotten after the scene. RAG is the script in their hand. Training is a year in drama school: slow and expensive, and it changes how they play every role from now on, including roles you didn't mean to change.",
             "שחקן תיאטרון. prompt הוא הערה של הבמאי לפני סצנה: \"דבר לאט, אתה עייף\". היא עובדת מיד ונשכחת אחרי הסצנה. RAG הוא הטקסט שהוא מחזיק ביד. אימון הוא שנה בבית ספר למשחק: איטי ויקר, והוא משנה איך השחקן משחק כל תפקיד מעכשיו, גם תפקידים שלא התכוונת לשנות."),
  sections: [
    sec("Weights: the numbers that are the model", "משקולות: המספרים שהם המודל",
      `<p>Download an open model and you get, almost entirely, one thing: a long list of numbers. These are the <strong>weights</strong> (also called parameters). "A 70B model" has 70 billion of them. No rules are written there, no sentences and no database. Every answer is a calculation: your text goes in as numbers, is multiplied by the weights layer after layer, and comes out as a probability for the next token.</p>
<p>So a question to a model is like a read-only query. This tiny model has three weights instead of billions. We'll change the prompt and then train, and print a checksum of the weights each time. Look at the middle column of the output:</p>
${TP_PY}
${TP_OUT}
<p>After the better prompt the score went up and the checksum stayed the same: same model, better input. After training the checksum is different: with exactly the same input, a different model answers. Everything that follows comes from this one difference.</p>
<p>In a real model, what is this training, and who does it?</p>`,
      `<p>אם תוריד מודל פתוח, תקבל כמעט רק דבר אחד: רשימה ארוכה של מספרים. אלה ה<strong>משקולות</strong> (weights, או parameters). ב"מודל של 70B" יש 70 מיליארד כאלה. לא כתובים שם כללים, לא משפטים ולא database. כל תשובה היא חישוב: הטקסט שלך נכנס כמספרים, מוכפל במשקולות שכבה אחרי שכבה, ויוצא כהסתברות ל-token הבא.</p>
<p>לכן שאלה למודל דומה לשאילתה לקריאה בלבד. למודל הקטנטן הזה יש שלוש משקולות במקום מיליארדים. נשנה את ה-prompt, אחר כך נאמן, ובכל פעם נדפיס checksum של המשקולות. הסתכל על העמודה האמצעית בפלט:</p>
${TP_PY}
${TP_OUT}
<p>אחרי ה-prompt הטוב יותר הציון עלה וה-checksum נשאר זהה: אותו מודל, קלט טוב יותר. אחרי האימון ה-checksum שונה: על אותו קלט בדיוק עונה מודל אחר. כל מה שבא בהמשך נובע מההבדל הזה.</p>
<p>ובמודל אמיתי, מהו האימון הזה ומי עושה אותו?</p>`),
    sec("The four trainings behind a chat model", "ארבעת האימונים שמאחורי מודל צ'אט",
      `<p>A chat model isn't trained once. It goes through stages, and each one changes the same weights with other data. Notice how the amount of data shrinks from row to row:</p>
<table><tr><th>Stage</th><th>What it sees</th><th>What it learns</th><th>Who does it</th></tr>
<tr><td>Pre-training</td><td>Trillions of tokens of text and code, "guess the next token"</td><td>Language, facts, patterns</td><td>A few labs: thousands of GPUs, weeks to months</td></tr>
<tr><td>Instruction tuning (SFT)</td><td>Thousands and more of good example answers</td><td>To answer a request and not just continue the text</td><td>Labs, and you on a small scale</td></tr>
<tr><td>Preferences and rewards (RLHF, DPO, RL)</td><td>Pairs of better and worse answers, or tasks that can be checked</td><td>To be useful, careful, and to reason</td><td>Mostly labs</td></tr>
<tr><td>Your fine-tuning</td><td>Hundreds to thousands of examples of your task</td><td>A format, a style, one narrow skill</td><td>You: hours on one GPU with LoRA, or a hosted service</td></tr></table>
<p>The loop is the same in every row: guess, measure the error, move the weights a little (<a href="#/lesson/ai-how-models-learn">here it is with one weight</a>). When people in a company say "train a model", they almost always mean the last row.</p>
<p>And after all this, the finished model doesn't learn from your chats while it answers. A chat that "remembers" you gets the old messages sent again in the prompt. A provider may use conversations to train a <em>later</em> version, depending on the contract and settings, so check yours.</p>
<p>Now compare all the ways to change an answer.</p>`,
      `<p>מודל צ'אט לא מתאמן פעם אחת. הוא עובר שלבים, וכל שלב משנה את אותן משקולות עם נתונים אחרים. שים לב איך כמות הנתונים קטנה משורה לשורה:</p>
<table><tr><th>שלב</th><th>מה הוא רואה</th><th>מה הוא לומד</th><th>מי עושה את זה</th></tr>
<tr><td>Pre-training</td><td>טריליוני tokens של טקסט וקוד, "נחש את ה-token הבא"</td><td>שפה, עובדות, דפוסים</td><td>מעט מעבדות: אלפי GPUs, שבועות עד חודשים</td></tr>
<tr><td>Instruction tuning (SFT)</td><td>אלפי דוגמאות ויותר של תשובות טובות</td><td>לענות על בקשה ולא רק להמשיך את הטקסט</td><td>מעבדות, וגם אתה בקנה מידה קטן</td></tr>
<tr><td>העדפות ותגמולים (RLHF, DPO, RL)</td><td>זוגות של תשובה טובה ופחות טובה, או משימות שאפשר לבדוק</td><td>להיות מועיל, זהיר, ולחשוב בשלבים</td><td>בעיקר מעבדות</td></tr>
<tr><td>ה-fine-tuning שלך</td><td>מאות עד אלפי דוגמאות של המשימה שלך</td><td>פורמט, סגנון, מיומנות צרה אחת</td><td>אתה: שעות על GPU אחד עם LoRA, או שירות מנוהל</td></tr></table>
<p>הלולאה זהה בכל השורות: לנחש, למדוד את הטעות, להזיז קצת את המשקולות (<a href="#/lesson/ai-how-models-learn">כאן רואים אותה עם משקולת אחת</a>). כשבחברה אומרים "לאמן מודל", מתכוונים כמעט תמיד לשורה האחרונה.</p>
<p>ואחרי כל זה, המודל המוכן לא לומד מהשיחות שלך בזמן שהוא עונה. צ'אט ש"זוכר" אותך מקבל את ההודעות הקודמות שוב בתוך ה-prompt. ספק יכול להשתמש בשיחות כדי לאמן גרסה <em>מאוחרת</em> יותר, תלוי בחוזה ובהגדרות, אז בדוק מה כתוב אצלך.</p>
<p>עכשיו נשווה את כל הדרכים לשנות תשובה.</p>`),
    sec("Prompt, RAG, prompt tuning, fine-tuning: side by side", "ארבע הדרכים זו מול זו, ומלכודת אחת במילה tuning",
      `<p>Before the table, one trap. "Prompt tuning" is used for two different things. In conversation it means rewriting the text until it works, also called prompt engineering. In research papers it's a <strong>training</strong> method: the model stays frozen, and training learns a few extra vectors, a "soft prompt", that are placed before your text. No person can read them. If somebody tells you "we did prompt tuning", ask which one.</p>
<table><tr><th></th><th>Better prompt</th><th>RAG</th><th>Soft prompt, LoRA</th><th>Full fine-tuning</th></tr>
<tr><td>What changes</td><td>Text</td><td>Text that a search brings</td><td>A small file next to the model</td><td>All the weights</td></tr>
<tr><td>Weights of the base model</td><td>Same</td><td>Same</td><td>Same</td><td>New file</td></tr>
<tr><td>Time to try</td><td>Minutes</td><td>Days</td><td>Hours, after weeks of preparing data</td><td>Days, after weeks of data</td></tr>
<tr><td>Good for</td><td>Clear instructions, format, tone</td><td>Facts that change, sources, permissions</td><td>A stable style, a narrow task, a cheaper small model</td><td>Big changes in behaviour or language</td></tr>
<tr><td>Rollback</td><td><code>git revert</code></td><td>Fix or remove the document</td><td>Load the previous adapter</td><td>Load the previous model</td></tr>
<tr><td>Can you delete one fact?</td><td>Yes</td><td>Yes</td><td>No, train again</td><td>No, train again</td></tr></table>
<p>The last row is the one that people discover too late. What was learned is spread over the weights, and there is no <code>DELETE</code>. So secrets, customers' personal data and anything with permissions don't belong in training data.</p>
<blockquote>💡 Real world: "train it on our documents so it knows them" usually disappoints. The model learns how your documents sound, and then invents details in the same tone. Facts belong in the prompt, through RAG. The full comparison, with LoRA and DPO, is in <a href="#/lesson/ai-finetune-vs-rag">when to change the weights</a>.</blockquote>
<p>So where do you start on Sunday morning?</p>`,
      `<p>לפני הטבלה, מלכודת אחת. בביטוי prompt tuning משתמשים לשני דברים שונים. בשיחה הוא אומר לשכתב את הטקסט עד שזה עובד, מה שנקרא גם prompt engineering. במאמרים זו שיטת <strong>אימון</strong>: המודל נשאר קפוא, והאימון לומד כמה וקטורים נוספים, "soft prompt", ששמים לפני הטקסט שלך. אף אדם לא יכול לקרוא אותם. אם מישהו אומר לך "עשינו prompt tuning", שאל אותו איזה מהשניים.</p>
<table><tr><th></th><th>prompt טוב יותר</th><th>RAG</th><th>soft prompt, LoRA</th><th>fine-tuning מלא</th></tr>
<tr><td>מה משתנה</td><td>טקסט</td><td>טקסט שחיפוש מביא</td><td>קובץ קטן ליד המודל</td><td>כל המשקולות</td></tr>
<tr><td>המשקולות של מודל הבסיס</td><td>אותו דבר</td><td>אותו דבר</td><td>אותו דבר</td><td>קובץ חדש</td></tr>
<tr><td>זמן לניסיון</td><td>דקות</td><td>ימים</td><td>שעות, אחרי שבועות של הכנת נתונים</td><td>ימים, אחרי שבועות של הכנת נתונים</td></tr>
<tr><td>למה זה מתאים</td><td>הוראות ברורות, פורמט, טון</td><td>עובדות שמשתנות, מקורות, הרשאות</td><td>סגנון יציב, משימה צרה, מודל קטן וזול יותר</td><td>שינוי גדול בהתנהגות או בשפה</td></tr>
<tr><td>Rollback</td><td><code>git revert</code></td><td>לתקן או להסיר את המסמך</td><td>לטעון את ה-adapter הקודם</td><td>לטעון את המודל הקודם</td></tr>
<tr><td>אפשר למחוק עובדה אחת?</td><td>כן</td><td>כן</td><td>לא, מאמנים מחדש</td><td>לא, מאמנים מחדש</td></tr></table>
<p>את השורה האחרונה מגלים מאוחר מדי. מה שנלמד מפוזר על פני המשקולות, ואין <code>DELETE</code>. לכן סודות, מידע אישי של לקוחות וכל דבר עם הרשאות לא שייכים לנתוני אימון.</p>
<blockquote>💡 מהשטח: "נאמן אותו על המסמכים שלנו כדי שיכיר אותם" בדרך כלל מאכזב. המודל לומד איך המסמכים שלך נשמעים, ואז ממציא פרטים באותו טון. עובדות שייכות ל-prompt, דרך RAG. ההשוואה המלאה, עם LoRA ו-DPO, נמצאת בשיעור <a href="#/lesson/ai-finetune-vs-rag">מתי באמת משנים את המשקולות</a>.</blockquote>
<p>אז במה מתחילים ביום ראשון בבוקר?</p>`),
    sec("Climb one step at a time, and measure", "עולים מדרגה אחת בכל פעם, ומודדים",
      `<p>Not with the solution. Begin with 20 to 50 real cases and the answer you expect for each: the <strong>eval set</strong>. Without it, every change "feels better". Then climb, and stop at the first step that passes:</p>
<ol><li><strong>Prompt.</strong> Say the role, the task, the format, and add two or three examples. Run the eval set.</li>
<li><strong>Another model.</strong> It's one line in the configuration, and often enough.</li>
<li><strong>RAG or a tool call</strong>, if the failures are missing facts.</li>
<li><strong>Fine-tuning</strong>, if the facts are right and the behaviour still isn't, or if a big model succeeds and is too expensive at your volume.</li></ol>
<p>Whichever step you stop at, treat the result as code. The prompt lives in git. A tuned model has a version, the dataset it came from, an eval report and the previous version ready to load.</p>
<p>Back to the corridor. The answer in the wrong language was fixed with one line, "answer in the language of the customer", so it was a prompt and nobody trained anything. The style request deserves the same treatment: three examples in the prompt first, then the eval set, and only then a conversation about GPUs. Continue with <a href="#/lesson/agents-prompting-by-example">prompting by example</a>, or with <a href="#/lesson/aisec-protect-the-model">how to protect a model</a> once you have one worth stealing.</p>`,
      `<p>לא בפתרון. מתחילים מ-20 עד 50 מקרים אמיתיים, ולכל אחד התשובה שאתה מצפה לה: זה ה-<strong>eval set</strong>. בלעדיו כל שינוי "מרגיש טוב יותר". אחר כך עולים, ועוצרים במדרגה הראשונה שעוברת:</p>
<ol><li><strong>Prompt.</strong> כתוב את התפקיד, המשימה והפורמט, והוסף שתיים או שלוש דוגמאות. הרץ את ה-eval set.</li>
<li><strong>מודל אחר.</strong> זו שורה אחת בקונפיגורציה, והרבה פעמים היא מספיקה.</li>
<li><strong>RAG או tool call</strong>, אם הכישלונות הם עובדות חסרות.</li>
<li><strong>Fine-tuning</strong>, אם העובדות נכונות וההתנהגות עדיין לא, או אם מודל גדול מצליח אבל יקר מדי בנפח שלך.</li></ol>
<p>בכל מדרגה שעצרת בה, התייחס לתוצאה כמו לקוד. ה-prompt נמצא ב-git. למודל מכוונן יש גרסה, ה-dataset שממנו נוצר, דוח eval והגרסה הקודמת מוכנה לטעינה.</p>
<p>בחזרה למסדרון. התשובה בשפה הלא נכונה תוקנה בשורה אחת, "ענה בשפה של הלקוח", כלומר זה היה prompt ואף אחד לא אימן כלום. הבקשה לגבי הסגנון ראויה לאותו טיפול: קודם שלוש דוגמאות ב-prompt, אחר כך ה-eval set, ורק אז שיחה על GPUs. המשך אל <a href="#/lesson/agents-prompting-by-example">prompting עם דוגמאות</a>, או אל <a href="#/lesson/aisec-protect-the-model">איך מגנים על מודל</a> כשכבר יש לך אחד ששווה לגנוב.</p>`)
  ],
  handsOn: [
    { cmd: "ollama pull llama3.2:3b && ollama show llama3.2:3b", what: b("See a real model file: how many parameters, which quantization, how much context.", "קובץ מודל אמיתי: כמה parameters, איזו quantization, כמה context.") },
    { cmd: "printf 'FROM llama3.2:3b\\nSYSTEM \"Answer in one short sentence, like a tired sysadmin.\"\\n' > Modelfile && ollama create tired -f Modelfile && ollama run tired \"Why is my disk full?\"", what: b("A \"new model\" that isn't one: only a prompt was added. Run <code>ollama show tired --modelfile</code> and see that both point to the same weights blob.", "\"מודל חדש\" שהוא לא חדש: נוסף רק prompt. הרץ <code>ollama show tired --modelfile</code> וראה ששניהם מצביעים על אותו קובץ משקולות.") }
  ],
  mnemonic: b("The prompt changes the question. Training changes who answers.", "prompt משנה את השאלה. אימון משנה את מי שעונה."),
  pitfalls: [
    b("<strong>Fine-tuning to add facts.</strong> You get confident answers with no source, and they're out of date at the next change.", "<strong>fine-tuning כדי להוסיף עובדות.</strong> מקבלים תשובות בטוחות בעצמן בלי מקור, והן מתיישנות בשינוי הבא."),
    b("<strong>Secrets in training data.</strong> A model can repeat rare strings it saw, to any user, and there's no way to delete one of them.", "<strong>סודות בנתוני אימון.</strong> מודל יכול לחזור על מחרוזות נדירות שראה, מול כל משתמש, ואין דרך למחוק אחת מהן."),
    b("<strong>Changing without an eval set.</strong> One example got better, five got worse, and nobody noticed.", "<strong>לשנות בלי eval set.</strong> דוגמה אחת השתפרה, חמש נהיו גרועות יותר, ואף אחד לא שם לב.")
  ],
  interview: [
    { q: b("What is the difference between training a model and improving a prompt?", "מה ההבדל בין אימון מודל לשיפור prompt?"), a: b("Training changes the weights, so the same input gives another answer from now on. A prompt changes only the input, and the model stays the same file. In practice: a prompt takes minutes, is versioned in git and can be undone at once. Training needs a dataset, compute, an eval and a deployment, and you can't delete one fact from it. I start with the prompt, use RAG for facts, and tune for behaviour or cost.", "אימון משנה את המשקולות, ולכן מעכשיו אותו קלט נותן תשובה אחרת. prompt משנה רק את הקלט, והמודל נשאר אותו קובץ. בפועל: prompt לוקח דקות, נשמר ב-git ואפשר לבטל אותו מיד. אימון צריך dataset, חומרה, eval ו-deploy, ואי אפשר למחוק ממנו עובדה אחת. מתחילים מה-prompt, משתמשים ב-RAG לעובדות, ועושים fine-tuning בשביל התנהגות או עלות.") },
    { q: b("Does the model learn from the chats of our users?", "האם המודל לומד מהשיחות של המשתמשים שלנו?"), a: b("Not while answering: inference only reads the weights. What looks like memory is earlier text that the application sends again. Whether the provider keeps conversations and trains later versions on them is a question of contract and settings, so I check retention and training terms per product.", "לא בזמן שהוא עונה: inference רק קורא את המשקולות. מה שנראה כמו זיכרון הוא טקסט קודם שהאפליקציה שולחת שוב. האם הספק שומר שיחות ומאמן עליהן גרסאות מאוחרות זו שאלה של חוזה והגדרות, ולכן בודקים את תנאי השמירה והאימון בכל מוצר.") }
  ],
  quiz: [
    { q: b("You added three examples to the system prompt, and the answers improved. What happened to the weights?", "הוספת שלוש דוגמאות ל-system prompt והתשובות השתפרו. מה קרה למשקולות?"), options: [b("They were updated a little", "הן התעדכנו קצת"), b("They were updated for this user only", "הן התעדכנו רק למשתמש הזה"), b("Nothing", "כלום"), b("A new adapter was created", "נוצר adapter חדש")], answer: 2, explain: b("Examples in the prompt are input. The model file is the same.", "דוגמאות ב-prompt הן קלט. קובץ המודל לא השתנה.") },
    { q: b("The return policy changes every month, and the bot gives an old one. What's the right step?", "מדיניות ההחזרות משתנה כל חודש, והבוט נותן גרסה ישנה. מה הצעד הנכון?"), options: [b("RAG over the current policy", "RAG על המדיניות העדכנית"), b("Fine-tuning every month", "fine-tuning כל חודש"), b("Pre-training a model", "pre-training של מודל"), b("A lower temperature", "temperature נמוך יותר")], answer: 0, explain: b("Changing facts belong in the prompt, brought by a search.", "עובדות שמשתנות שייכות ל-prompt, וחיפוש מביא אותן.") },
    { q: b("What is a soft prompt?", "מה זה soft prompt?"), options: [b("A polite prompt", "prompt מנומס"), b("A few trained vectors placed before the text, while the model is frozen", "כמה וקטורים מאומנים ששמים לפני הטקסט, כשהמודל קפוא"), b("A prompt written by an LLM", "prompt ש-LLM כתב"), b("A system prompt with examples", "system prompt עם דוגמאות")], answer: 1, explain: b("It's a training method that changes a small file next to the model.", "זו שיטת אימון שמשנה קובץ קטן ליד המודל.") }
  ],
  related: ["agents-how-llms-work", "ai-how-models-learn", "ai-finetune-vs-rag", "agents-prompting-by-example", "ai-nlp-llm-map"]
});
V("ai-prompt-vs-training", {
  kind: "scene", h: 340, after: 1,
  t: b("Follow the weights file", "עקוב אחרי קובץ המשקולות"),
  nodes: { q: [100, 70, "Prompt", b("text", "טקסט"), { w: 130 }], m: [360, 70, b("Model", "מודל"), b("weights v1", "משקולות v1"), { w: 170, h: 56 }], o: [620, 70, b("Answer", "תשובה"), "", { w: 130 }], d: [100, 265, b("Examples", "דוגמאות"), b("input + right answer", "קלט + תשובה נכונה"), { w: 170, h: 54 }], s: [360, 265, "Loss", b("how wrong?", "כמה טעינו?"), { w: 150, h: 54 }] },
  links: [["q", "m"], ["m", "o"], ["d", "s"], ["s", "m"]],
  steps: [
    { go: "q>m>o", say: b("An ordinary question. The weights are only read.", "שאלה רגילה. את המשקולות רק קוראים."), pkt: "weights 42722613" },
    { go: "q>m>o", hot: ["q"], say: b("A better prompt gives a better answer. The file didn't change by one bit.", "prompt טוב יותר נותן תשובה טובה יותר. הקובץ לא השתנה אפילו בביט אחד."), set: { q: b("better text", "טקסט טוב יותר") }, pkt: "weights 42722613" },
    { go: "d>s", say: b("Training starts somewhere else: with examples whose right answer is known, and a measure of the error.", "אימון מתחיל במקום אחר: בדוגמאות שהתשובה הנכונה שלהן ידועה, ובמדידה של הטעות.") },
    { go: "s>m", hot: ["m"], say: b("The error moves every weight a little, thousands of times. Now it's a new file, which needs a version, an eval and a deploy.", "הטעות מזיזה קצת כל משקולת, אלפי פעמים. עכשיו זה קובץ חדש, שצריך גרסה, eval ו-deploy."), set: { m: b("weights v2", "משקולות v2") }, pkt: "weights 5c578c46" },
    { go: "q>m>o", say: b("The same prompt, another model, another answer. For everyone who uses it.", "אותו prompt, מודל אחר, תשובה אחרת. אצל כל מי שמשתמש בו.") }
  ]
});
G("Soft prompt", "agents", "ai-prompt-vs-training", "A few vectors learned by training and placed before the text, while the model itself stays frozen. In papers, this is what \"prompt tuning\" means.", "כמה וקטורים שנלמדים באימון וששמים לפני הטקסט, כשהמודל עצמו נשאר קפוא. במאמרים זו המשמעות של prompt tuning.", ["prompt tuning", "soft prompts"]);
G("Pre-training", "agents", "ai-prompt-vs-training", "The first and most expensive training of an LLM: predicting the next token over trillions of tokens. It gives language and general knowledge.", "האימון הראשון והיקר ביותר של LLM: לחזות את ה-token הבא על פני טריליוני tokens. הוא נותן שפה וידע כללי.", ["pretraining"]);

// ------------------------------------------------------------------ 3. protecting the model
const PM_PY = pre(`
size_gb = 70 * 2                       # 70 billion weights, 2 bytes each (16-bit)
for name, gb_per_second in [("10 Gbit/s", 10 / 8), ("1 Gbit/s", 1 / 8)]:
    print(f"{name:12} {size_gb / gb_per_second / 60:6.1f} minutes")
print(f"5 GB a day   {size_gb / 5:6.1f} days")
`);
const PM_OUT = pre(`
10 Gbit/s       1.9 minutes
1 Gbit/s       18.7 minutes
5 GB a day     28.0 days
`);
const PM_POL = pre(`
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata: { name: model-server, namespace: inference }
spec:
  podSelector: { matchLabels: { app: model-server } }
  policyTypes: [Ingress, Egress]
  ingress:
    - from: [{ podSelector: { matchLabels: { app: ai-gateway } } }]
      ports: [{ port: 8000 }]
  egress: []                    # it answers requests, and starts no connection of its own
`);
INFRA.lessons.push({
  id: "aisec-protect-the-model", track: "security", order: 10.8, icon: "🏦", level: 3, minutes: 17,
  title: b("Protecting the Model Itself: Stolen Weights, Extraction, Evasion and Leaked Training Data", "להגן על המודל עצמו: גניבת משקולות, extraction, evasion ודליפת נתוני אימון"),
  tldr: b("A model can be attacked in every stage of its life: poisoned data during training, a stolen file in storage, copying through the API, inputs built to fool it, and questions that pull out training data. Weights are a file, so protect them like a signing key: few copies, few people, no egress. Behaviour can't be locked away, so limit it, watch it and test it.",
          "מודל אפשר לתקוף בכל שלב בחייו: נתונים מורעלים באימון, קובץ שנגנב מהאחסון, העתקה דרך ה-API, קלט שנבנה כדי להטעות אותו, ושאלות ששולפות נתוני אימון. משקולות הן קובץ, אז הגן עליהן כמו על מפתח חתימה: מעט עותקים, מעט אנשים, בלי egress. התנהגות אי אפשר לנעול, ולכן מגבילים אותה, מנטרים אותה ובודקים אותה."),
  intro: b(`<p>Your company spent four months tuning a model that detects fraud. In the security review somebody asks: "where are the weights?" The answers come slowly. In the registry. Also in a bucket that the whole data team can read. And on the laptop of someone who left, "for a demo".</p>
<p>Most talk about AI security is about prompt injection, which attacks the application around the model (<a href="#/lesson/aisec-threat-model">that has its own lesson</a>). Here we protect the model: what an attacker wants from it, how each attack looks from the outside, and which control stops it. At the end you'll have a list you can take to that review.</p>`,
    `<p>החברה שלך השקיעה ארבעה חודשים בכוונון מודל שמזהה הונאות. ב-security review מישהו שואל: "איפה נמצאות המשקולות?" התשובות מגיעות לאט. ב-registry. גם ב-bucket שכל צוות הדאטה יכול לקרוא. ועל הלפטופ של מישהו שעזב, "בשביל דמו".</p>
<p>רוב הדיבור על אבטחת AI עוסק ב-prompt injection, שתוקף את האפליקציה שמסביב למודל (<a href="#/lesson/aisec-threat-model">יש על זה שיעור נפרד</a>). כאן נגן על המודל עצמו: מה תוקף רוצה ממנו, איך כל מתקפה נראית מבחוץ, ואיזו בקרה עוצרת אותה. בסוף תהיה לך רשימה שאפשר להביא ל-review הזה.</p>`),
  analogy: b("A restaurant with a famous sauce. Someone can break in and take the recipe (stolen weights). Someone can order the dish 10,000 times and work the recipe out from the taste (extraction). Someone can bribe the supplier to spoil an ingredient (poisoning). Someone can learn exactly what gets past the taster (evasion). A lock on the safe helps against the first one only.",
             "מסעדה עם רוטב מפורסם. אפשר לפרוץ ולקחת את המתכון (גניבת משקולות). אפשר להזמין את המנה 10,000 פעמים ולפענח את המתכון לפי הטעם (extraction). אפשר לשחד את הספק שיקלקל מרכיב (poisoning). ואפשר ללמוד בדיוק מה עובר את הטועם (evasion). מנעול על הכספת עוזר רק נגד הראשון."),
  sections: [
    sec("Five attacks along the life of a model", "חמש מתקפות לאורך החיים של מודל",
      `<p>NIST sorts the attacks on machine learning by the stage and by what the attacker wants. For a working engineer it comes down to this table. Read the third column as "what would I see in the logs?":</p>
<table><tr><th>Attack</th><th>What the attacker gets</th><th>What you see</th><th>Main control</th></tr>
<tr><td>Poisoning (training)</td><td>A model that behaves badly on a secret trigger</td><td>Often nothing: ordinary evals pass</td><td>Trusted, versioned data; review of what enters; tests for triggers</td></tr>
<tr><td>Weight theft (storage)</td><td>The model itself, forever, without your limits</td><td>A big read from storage, a big transfer out</td><td>Few copies, narrow access, no egress</td></tr>
<tr><td>Extraction (API)</td><td>A copy that behaves like yours</td><td>Many accounts, repetitive prompts, a huge volume in one topic</td><td>Quotas per customer, detection, less detail in answers</td></tr>
<tr><td>Evasion (use)</td><td>One bad input that is accepted as good</td><td>Many small variations until one passes</td><td>Several detectors, limits on retries, retraining</td></tr>
<tr><td>Privacy (use)</td><td>Personal data or secrets from the training set</td><td>Questions that ask to repeat or complete text</td><td>Not training on it; removing duplicates; output filters</td></tr></table>
<p>Poisoning and unsafe model files are covered in <a href="#/lesson/aisec-model-supply-chain">the AI supply chain</a>. The other rows split in two: a file you can lock up, and behaviour that has to stay open to customers. The file comes first.</p>`,
      `<p>ב-NIST ממיינים את המתקפות על machine learning לפי השלב ולפי מה שהתוקף רוצה. בשביל מהנדס זה מסתכם בטבלה הזאת. קרא את העמודה השלישית כ"מה אני אראה ב-logs?":</p>
<table><tr><th>מתקפה</th><th>מה התוקף מקבל</th><th>מה רואים</th><th>הבקרה העיקרית</th></tr>
<tr><td>Poisoning (באימון)</td><td>מודל שמתנהג רע כשמופיע trigger סודי</td><td>לרוב כלום: evals רגילים עוברים</td><td>נתונים אמינים עם גרסאות, review למה שנכנס, בדיקות ל-triggers</td></tr>
<tr><td>גניבת משקולות (באחסון)</td><td>המודל עצמו, לתמיד, בלי המגבלות שלך</td><td>קריאה גדולה מהאחסון, העברה גדולה החוצה</td><td>מעט עותקים, גישה צרה, בלי egress</td></tr>
<tr><td>Extraction (דרך ה-API)</td><td>עותק שמתנהג כמו שלך</td><td>הרבה חשבונות, prompts שחוזרים על עצמם, נפח ענק בנושא אחד</td><td>מכסה לכל לקוח, זיהוי, פחות פירוט בתשובות</td></tr>
<tr><td>Evasion (בשימוש)</td><td>קלט רע אחד שמתקבל כטוב</td><td>הרבה וריאציות קטנות עד שאחת עוברת</td><td>כמה גלאים, הגבלת ניסיונות, אימון מחדש</td></tr>
<tr><td>פרטיות (בשימוש)</td><td>מידע אישי או סודות מנתוני האימון</td><td>שאלות שמבקשות לחזור על טקסט או להשלים אותו</td><td>לא לאמן על זה, להסיר כפילויות, סינון פלט</td></tr></table>
<p>על poisoning ועל קובצי מודל מסוכנים יש שיעור נפרד: <a href="#/lesson/aisec-model-supply-chain">שרשרת האספקה של AI</a>. שאר השורות מתחלקות לשתיים: קובץ שאפשר לנעול, והתנהגות שחייבת להישאר פתוחה ללקוחות. מתחילים בקובץ.</p>`),
    sec("Weights are a file, and files get copied", "משקולות הן קובץ, וקבצים מעתיקים",
      `<p>The good news is that this file is big. Calculate how long it takes to carry a 70B model out of the building. Look at the last line, where the exit is limited:</p>
${PM_PY}
${PM_OUT}
<p>With an open network the theft is over before anyone reads the alert. With a cap of 5 GB a day it takes four weeks, and every day of it stands out on a graph. This is called an <strong>egress bandwidth control</strong>, and AI labs use it for exactly this reason. It's weaker for a small model: a 4 GB file passes under the same cap in a day, and a LoRA adapter in seconds. For those you depend on access control alone.</p>
<p>In Kubernetes, start by taking away the exit altogether. A model server receives requests and answers them, so it has no reason to open a connection. The line to notice is <code>egress: []</code>:</p>
${PM_POL}
<p>Replies to incoming requests still work, because the connection was opened from the other side. Everything else is blocked, DNS included, so load the model from a volume or from an init step with its own identity. The rest of the list is familiar from handling keys:</p>
<ul><li><strong>One home</strong>: a registry or bucket with versions, a private endpoint and your own KMS key. Copies on laptops are forbidden, and you search for them.</li>
<li><strong>Few readers</strong>: the identity of the serving workload, and people only through temporary, approved access. A data scientist needs to <em>query</em> the model far more often than to download it.</li>
<li><strong>A record</strong>: log object reads (they're off by default in S3 and in other clouds) and alert when an identity that isn't the serving workload reads the weights.</li>
<li><strong>Integrity</strong>: hash and signature are checked before loading, because an attacker who can write is worse than one who can read.</li></ul>
<p>The strongest version adds confidential computing, where the weights are decrypted only inside a protected GPU environment. RAND's report on securing weights orders all of this into five levels, from amateur attackers to states, so you can pick a level that fits you. And if the weights are safe, can the model still be stolen?</p>`,
      `<p>החדשות הטובות הן שהקובץ הזה גדול. נחשב כמה זמן לוקח להוציא מהבניין מודל של 70B. הסתכל על השורה האחרונה, שבה היציאה מוגבלת:</p>
${PM_PY}
${PM_OUT}
<p>ברשת פתוחה הגניבה נגמרת לפני שמישהו קורא את ההתראה. עם מכסה של 5 GB ביום היא לוקחת ארבעה שבועות, וכל יום כזה בולט בגרף. לזה קוראים <strong>egress bandwidth control</strong>, ומעבדות AI משתמשות בו בדיוק מהסיבה הזאת. במודל קטן זה חלש יותר: קובץ של 4 GB עובר תחת אותה מכסה ביום אחד, ו-LoRA adapter תוך שניות. שם אתה נשען רק על הרשאות.</p>
<p>ב-Kubernetes מתחילים בלסגור את היציאה לגמרי. שרת מודל מקבל בקשות ועונה עליהן, ואין לו סיבה לפתוח חיבור בעצמו. השורה שצריך לשים לב אליה היא <code>egress: []</code>:</p>
${PM_POL}
<p>תשובות לבקשות נכנסות ממשיכות לעבוד, כי החיבור נפתח מהצד השני. כל השאר חסום, כולל DNS, ולכן טוענים את המודל מ-volume או בשלב init עם זהות משלו. שאר הרשימה מוכרת מטיפול במפתחות:</p>
<ul><li><strong>בית אחד</strong>: registry או bucket עם גרסאות, private endpoint ומפתח KMS שלך. עותקים על לפטופים אסורים, וגם מחפשים אותם.</li>
<li><strong>מעט קוראים</strong>: הזהות של ה-workload שמגיש את המודל, ואנשים רק בגישה זמנית שאושרה. data scientist צריך <em>לשאול</em> את המודל הרבה יותר מאשר להוריד אותו.</li>
<li><strong>תיעוד</strong>: log לקריאת אובייקטים (כבוי כברירת מחדל ב-S3 וגם בעננים אחרים), והתראה כשזהות שהיא לא ה-workload קוראת את המשקולות.</li>
<li><strong>שלמות</strong>: בודקים hash וחתימה לפני הטעינה, כי תוקף שיכול לכתוב גרוע מתוקף שיכול לקרוא.</li></ul>
<p>הגרסה החזקה ביותר מוסיפה confidential computing, שבו המשקולות מפוענחות רק בתוך סביבת GPU מוגנת. הדוח של RAND על אבטחת משקולות מסדר את כל זה בחמש רמות, מתוקף חובב ועד מדינה, וכך אפשר לבחור רמה שמתאימה לך. ואם המשקולות מוגנות, אפשר עדיין לגנוב את המודל?</p>`),
    sec("Copying a model by asking it questions", "להעתיק מודל בעזרת שאלות",
      `<p>Yes. <strong>Extraction</strong> means sending many inputs, keeping the outputs, and training another model on the pairs. The technique itself is ordinary: it's <strong>distillation</strong>, which you may use on your own big model to get a small one. Doing it to somebody else's model against their terms is the attack.</p>
<p>It happens at scale. In February 2026 Anthropic described three campaigns with more than 16 million exchanges through about 24,000 fraudulent accounts. In 2024 researchers recovered a whole layer of two production OpenAI models for under $20, using details that the API returned with each answer. (The providers changed the APIs afterwards.) What helps:</p>
<table><tr><th>Control</th><th>What it does</th><th>What it costs you</th></tr>
<tr><td>Real identity and a quota per customer</td><td>Makes 24,000 accounts expensive</td><td>Friction at sign-up</td></tr>
<tr><td>Return less: a label and not all the probabilities</td><td>Each answer teaches the copier less</td><td>Some customers use the scores</td></tr>
<tr><td>Detection across accounts</td><td>Finds the same template with changing details, a narrow topic, steady 24-hour volume</td><td>Someone must maintain it</td></tr>
<tr><td>Contract terms and a way to block quickly</td><td>Something to act on</td><td>Little</td></tr></table>
<p>None of these prevents copying. They raise its price and shorten the time until you notice, as with scraping (<a href="#/lesson/sec-bot-management">the same tools work here</a>). An internal model needs less: if only one service calls it, let only that service reach it.</p>
<p>The fourth attack doesn't want your model at all. It wants a "yes".</p>`,
      `<p>כן. <strong>Extraction</strong> פירושו לשלוח הרבה קלטים, לשמור את הפלטים, ולאמן מודל אחר על הזוגות. הטכניקה עצמה רגילה: זו <strong>distillation</strong>, ואתה יכול להשתמש בה על המודל הגדול שלך כדי לקבל מודל קטן. המתקפה היא לעשות את זה למודל של מישהו אחר, בניגוד לתנאים שלו.</p>
<p>זה קורה בקנה מידה גדול. בפברואר 2026 חברת Anthropic תיארה שלושה קמפיינים עם יותר מ-16 מיליון חילופי הודעות, דרך בערך 24,000 חשבונות מזויפים. ב-2024 חוקרים שחזרו שכבה שלמה משני מודלים של OpenAI שהיו בייצור, בפחות מ-$20, מתוך פרטים שה-API החזיר עם כל תשובה. (הספקים שינו אחר כך את ה-APIs.) מה עוזר:</p>
<table><tr><th>בקרה</th><th>מה היא עושה</th><th>מה היא עולה לך</th></tr>
<tr><td>זהות אמיתית ומכסה לכל לקוח</td><td>מייקרת 24,000 חשבונות</td><td>חיכוך בהרשמה</td></tr>
<tr><td>להחזיר פחות: תווית ולא את כל ההסתברויות</td><td>כל תשובה מלמדת את המעתיק פחות</td><td>יש לקוחות שמשתמשים בציונים</td></tr>
<tr><td>זיהוי לרוחב חשבונות</td><td>מוצא אותה תבנית עם פרטים מתחלפים, נושא צר, נפח קבוע 24 שעות ביממה</td><td>מישהו צריך לתחזק אותו</td></tr>
<tr><td>תנאים בחוזה ודרך לחסום מהר</td><td>נותנת בסיס לפעולה</td><td>מעט</td></tr></table>
<p>אף אחת מהן לא מונעת העתקה. הן מייקרות אותה ומקצרות את הזמן עד שתשים לב, כמו עם scraping (<a href="#/lesson/sec-bot-management">אותם כלים עובדים גם כאן</a>). מודל פנימי צריך פחות: אם רק שירות אחד קורא לו, תן רק לשירות הזה להגיע אליו.</p>
<p>המתקפה הרביעית בכלל לא רוצה את המודל שלך. היא רוצה לקבל "כן".</p>`),
    sec("Fooled, or made to talk", "להטעות אותו, או לגרום לו לדבר",
      `<p><strong>Evasion</strong> is as old as spam filters. The attacker changes the input a little, sees what the model says, and tries again until it passes. A fraud model learns that small amounts are fine, so the fraud arrives in small amounts. Three habits make it hard:</p>
<ul><li><strong>Don't give a free oracle.</strong> Limit retries, and don't return an exact score to someone who may be testing you.</li>
<li><strong>Don't stand on one model.</strong> Put rules, limits and another model that sees different signals beside it. What fools one rarely fools all.</li>
<li><strong>Prefer signals that are expensive to fake.</strong> The age of an account costs more to change than the wording of a message.</li></ul>
<p>The last attack makes the model talk. Models remember some of their training data word for word, mostly text that appeared many times. A related attack, <strong>membership inference</strong>, only asks "was this person's record in the training set?", which is already a leak if the set was of patients. An output filter helps a little. What works is earlier: don't train on what may not come out, remove duplicates, replace personal details, and use differential privacy (noise added in training, for some loss of quality) when the data is truly sensitive.</p>
<blockquote>⚠️ Production tip: a system prompt is not a vault. Assume a user can get it out, and keep no keys, internal addresses or business secrets in it. Decisions about permission belong in code that the model can't talk its way around.</blockquote>
<p>Now the review again. For each model, one line: where the only copy lives, who can read it, what can leave the server, how much one customer may ask, what else decides besides the model, and what it was trained on. For the fraud model that means deleting two copies, closing a bucket, and adding one alert. That's an afternoon, against four months of work. Next: <a href="#/lesson/aisec-red-teaming">test the protection by attacking it yourself</a>.</p>`,
      `<p><strong>Evasion</strong> עתיקה כמו מסנני spam. התוקף משנה קצת את הקלט, רואה מה המודל אומר, ומנסה שוב עד שזה עובר. מודל הונאות לומד שסכומים קטנים הם בסדר, אז ההונאה מגיעה בסכומים קטנים. שלושה הרגלים מקשים עליה:</p>
<ul><li><strong>אל תיתן לתוקף לבדוק את עצמו בחינם.</strong> הגבל ניסיונות, ואל תחזיר ציון מדויק למי שאולי בוחן אותך.</li>
<li><strong>אל תישען על מודל אחד.</strong> שים לידו כללים, מגבלות ומודל נוסף שרואה סימנים אחרים. מה שמטעה אחד מהם כמעט אף פעם לא מטעה את כולם.</li>
<li><strong>העדף סימנים שיקר לזייף.</strong> לשנות את הוותק של חשבון יקר יותר מלשנות ניסוח של הודעה.</li></ul>
<p>המתקפה האחרונה גורמת למודל לדבר. מודלים זוכרים מילה במילה חלק מנתוני האימון, בעיקר טקסט שהופיע הרבה פעמים. מתקפה קרובה, <strong>membership inference</strong>, רק שואלת "האם הרשומה של האדם הזה הייתה בנתוני האימון?", וזו כבר דליפה אם אלה נתונים של מטופלים. סינון פלט עוזר קצת. מה שעובד קורה מוקדם יותר: לא מאמנים על מה שאסור שייצא, מסירים כפילויות, מחליפים פרטים אישיים, ומשתמשים ב-differential privacy (רעש שמוסיפים באימון, במחיר של קצת איכות) כשהנתונים באמת רגישים.</p>
<blockquote>⚠️ טיפ לפרודקשן: system prompt הוא לא כספת. הנח שמשתמש יכול להוציא אותו, ואל תשמור בו מפתחות, כתובות פנימיות או סודות עסקיים. החלטות על הרשאות שייכות לקוד שהמודל לא יכול לשכנע.</blockquote>
<p>ועכשיו שוב ה-review. שורה אחת לכל מודל: איפה נמצא העותק היחיד, מי יכול לקרוא אותו, מה יכול לצאת מהשרת, כמה לקוח אחד יכול לשאול, מה עוד מחליט חוץ מהמודל, ועל מה הוא אומן. במודל ההונאות זה אומר למחוק שני עותקים, לסגור bucket ולהוסיף התראה אחת. זה אחר צהריים אחד, מול ארבעה חודשי עבודה. השלב הבא: <a href="#/lesson/aisec-red-teaming">לבדוק את ההגנה בכך שתוקפים אותה בעצמך</a>.</p>`)
  ],
  handsOn: [
    { cmd: "find / -xdev \\( -name '*.safetensors' -o -name '*.gguf' -o -name '*.pt' -o -name '*.onnx' \\) -size +50M 2>/dev/null", what: b("Look for forgotten model files on a machine. Try it first on your own laptop.", "לחפש קובצי מודל שנשכחו על מכונה. נסה קודם על הלפטופ שלך.") },
    { cmd: "aws cloudtrail get-event-selectors --trail-name main --query 'AdvancedEventSelectors || EventSelectors'", what: b("Are reads of objects in S3 logged at all? If you see no data events for the weights bucket, nobody will know about a download.", "האם בכלל נרשמות קריאות של אובייקטים ב-S3? אם אין data events ל-bucket של המשקולות, אף אחד לא יידע על הורדה.") },
    { cmd: "kubectl -n inference exec deploy/model-server -- python -c \"import urllib.request as u; u.urlopen('https://example.com', timeout=5)\"", what: b("After the policy, this must fail with a timeout or a DNS error. If it prints nothing and exits normally, the exit is open (check that your CNI enforces NetworkPolicy).", "אחרי ה-policy זה חייב להיכשל ב-timeout או בשגיאת DNS. אם הפקודה מסתיימת בלי שגיאה, היציאה פתוחה (בדוק שה-CNI שלך אוכף NetworkPolicy).") }
  ],
  mnemonic: b("Lock the file, meter the API, doubt the input, clean the data.", "נעל את הקובץ, מדוד את ה-API, חשוד בקלט, נקה את הנתונים."),
  pitfalls: [
    b("<strong>Guarding the prompt and forgetting the bucket.</strong> The easiest way to steal most models is a storage permission that is too wide.", "<strong>לשמור על ה-prompt ולשכוח את ה-bucket.</strong> הדרך הקלה לגנוב את רוב המודלים היא הרשאת אחסון רחבה מדי."),
    b("<strong>Treating an adapter as harmless.</strong> A LoRA file of 100 MB holds what you added in training, and it fits in an email.", "<strong>להתייחס ל-adapter כאל קובץ תמים.</strong> קובץ LoRA של 100 MB מכיל את מה שהוספת באימון, והוא נכנס במייל."),
    b("<strong>Rate limits per IP only.</strong> Extraction uses thousands of accounts and addresses. Look at the pattern across accounts.", "<strong>rate limit רק לפי IP.</strong> ב-extraction משתמשים באלפי חשבונות וכתובות. הסתכל על הדפוס לרוחב החשבונות.")
  ],
  interview: [
    { q: b("How would you protect model weights?", "איך היית מגן על משקולות של מודל?"), a: b("Like a signing key that happens to be 140 GB. One versioned store with its own KMS key and a private endpoint. Read access for the serving identity only, with temporary approval for people. No egress from the inference namespace, and a bandwidth cap at the boundary, because the size works for the defender. Data-access logs with an alert on any other reader, and a hash check before loading. Then I'd look for old copies, since that's usually the real hole.", "כמו על מפתח חתימה שבמקרה שוקל 140 GB. מאגר אחד עם גרסאות, מפתח KMS משלו ו-private endpoint. קריאה רק לזהות שמגישה את המודל, ולאנשים רק באישור זמני. בלי egress מה-namespace של ה-inference, ועם מכסת רוחב פס בגבול הרשת, כי הגודל עובד לטובת המגן. logs של גישה לנתונים עם התראה על כל קורא אחר, ובדיקת hash לפני טעינה. ואז מחפשים עותקים ישנים, כי שם בדרך כלל נמצא החור האמיתי.") },
    { q: b("What is the difference between evasion and prompt injection?", "מה ההבדל בין evasion ל-prompt injection?"), a: b("Evasion makes a model give the wrong verdict about an input, such as malware that is scored as clean. Prompt injection makes an LLM follow instructions that arrived inside the data. The defences differ: against evasion I combine detectors and signals that are hard to fake. Against injection I limit what the model is able to do, because I can't rely on it to refuse.", "evasion גורמת למודל לתת הכרעה שגויה על קלט, למשל malware שמקבל ציון נקי. prompt injection גורמת ל-LLM לציית להוראות שהגיעו בתוך הנתונים. ההגנות שונות: מול evasion משלבים כמה גלאים וסימנים שקשה לזייף. מול injection מגבילים את מה שהמודל מסוגל לעשות, כי אי אפשר לסמוך על כך שיסרב.") }
  ],
  quiz: [
    { q: b("Why does an egress bandwidth cap protect a 140 GB model better than a 4 GB one?", "למה מכסת egress מגינה על מודל של 140 GB טוב יותר מאשר על מודל של 4 GB?"), options: [b("Big files are encrypted", "קבצים גדולים מוצפנים"), b("The theft takes weeks, so there's time to notice", "הגניבה לוקחת שבועות, ויש זמן לשים לב"), b("Small models have no weights", "למודלים קטנים אין משקולות"), b("The cap applies only to big files", "המכסה חלה רק על קבצים גדולים")], answer: 1, explain: b("At 5 GB a day, 140 GB takes 28 days. 4 GB leaves in one.", "ב-5 GB ביום, 140 GB לוקחים 28 ימים. 4 GB יוצאים ביום אחד.") },
    { q: b("8,000 new accounts send prompts from the same template, all about one skill, day and night. What is it probably?", "8,000 חשבונות חדשים שולחים prompts מאותה תבנית, כולם על מיומנות אחת, יום ולילה. מה זה כנראה?"), options: [b("Poisoning", "Poisoning"), b("A marketing success", "הצלחה שיווקית"), b("Extraction by distillation", "extraction בעזרת distillation"), b("Membership inference", "Membership inference")], answer: 2, explain: b("Volume, repetition and a narrow topic: someone is collecting training pairs.", "נפח, חזרתיות ונושא צר: מישהו אוסף זוגות לאימון.") },
    { q: b("What is the most reliable way to stop a model from revealing customers' ID numbers?", "מה הדרך האמינה ביותר למנוע ממודל לחשוף מספרי זהות של לקוחות?"), options: [b("Ask it in the system prompt not to", "לבקש ממנו ב-system prompt לא לעשות את זה"), b("Remove them before training, and don't put them in the prompt", "להסיר אותם לפני האימון, ולא לשים אותם ב-prompt"), b("Temperature 0", "temperature 0"), b("A larger model", "מודל גדול יותר")], answer: 1, explain: b("A model can't leak what it never saw. Everything after that is only a filter.", "מודל לא יכול להדליף מה שלא ראה. כל מה שבא אחרי זה הוא רק מסנן.") }
  ],
  related: ["aisec-threat-model", "aisec-model-supply-chain", "aisec-red-teaming", "ai-security-practice", "ai-prompt-vs-training"]
});
V("aisec-protect-the-model", {
  kind: "line", after: 2,
  t: b("How long does it take to carry the weights out?", "כמה זמן לוקח להוציא את המשקולות?"),
  intro: b("Change the size of the model and see what a daily cap on outgoing traffic gives you.", "שנה את גודל המודל וראה מה נותנת לך מכסה יומית על תעבורה יוצאת."),
  params: [{ id: "s", label: b("Model size, GB", "גודל המודל, GB"), min: 1, max: 1000, step: 1, val: 140 }],
  x: { label: b("Outgoing cap (GB a day)", "מכסת יציאה (GB ביום)"), min: 1, max: 1000, ticks: [1, 10, 100, 1000], log: true, fmt: (x) => String(Math.round(x)) },
  y: { label: b("Days until it's out", "ימים עד שהוא בחוץ"), min: 0.001, max: 1000, ticks: [0.001, 0.01, 0.1, 1, 10, 100, 1000], log: true, fmt: (y) => String(+y.toPrecision(2)) },
  series: [{ n: b("Days", "ימים"), f: (x, p) => p.s / x }], refs: [{ y: 1, label: b("one day", "יום אחד") }], table: [1, 5, 20, 100, 1000],
  note: b("Days = size divided by the cap. It assumes that the attacker uses all of the cap, and that no copy leaves another way (a laptop, a public bucket).", "ימים = גודל חלקי המכסה. ההנחה היא שהתוקף מנצל את כל המכסה, ושאף עותק לא יוצא בדרך אחרת (לפטופ, bucket ציבורי).")
});
G("Model extraction", "security", "aisec-protect-the-model", "Copying a model through its API: many questions, and another model trained on the answers. Also called a distillation attack.", "העתקה של מודל דרך ה-API שלו: הרבה שאלות, ומודל אחר שמתאמן על התשובות. נקרא גם distillation attack.", ["distillation attack", "model stealing"]);
G("Evasion attack", "security", "aisec-protect-the-model", "Changing an input a little until a model gives the wrong verdict, for example malware that is scored as clean.", "שינוי קטן בקלט עד שהמודל נותן הכרעה שגויה, למשל malware שמקבל ציון נקי.", ["evasion", "adversarial example", "adversarial examples"]);
G("Membership inference", "security", "aisec-protect-the-model", "Finding out whether a specific record was in a model's training data.", "לגלות אם רשומה מסוימת הייתה בנתוני האימון של מודל.");
G("Egress bandwidth control", "security", "aisec-protect-the-model", "A limit on how much data may leave an environment. Large model weights then take days or weeks to steal, and the attempt is visible.", "הגבלה על כמות הנתונים שיכולה לצאת מסביבה. כך גניבה של משקולות גדולות לוקחת ימים או שבועות, והניסיון נראה לעין.");
})();
