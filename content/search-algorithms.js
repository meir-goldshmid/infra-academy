window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };

// ---------------------------------------------------------------------------
// Search algorithms: fuzzy matching, ranking, similarity at scale
// ---------------------------------------------------------------------------

// 1. Fuzzy matching & edit distance
INFRA.lessons.push({
  id: "algo-edit-distance",
  track: "data",
  order: 60,
  icon: "🔤",
  level: 3,
  minutes: 18,
  title: { en: "Fuzzy Matching & Edit Distance", he: "Fuzzy matching ו-edit distance" },
  tldr: {
    en: "Edit distance counts the minimum single-character edits between two strings with an O(n·m) DP table; real systems make it fast by capping the distance (1 edit for short words, 2 for long), exiting early, and never comparing against the whole vocabulary — they use BK-trees, SymSpell deletions, Levenshtein automata or trigram indexes instead.",
    he: "Edit distance סופר את המספר המינימלי של עריכות של תו בודד בין שתי מחרוזות, בעזרת טבלת DP של O(n·m). מערכות אמיתיות מאיצות את זה כשהן מגבילות את המרחק (עריכה אחת למילים קצרות, שתיים לארוכות), עוצרות מוקדם, ואף פעם לא משוות מול כל אוצר המילים — במקום זה הן משתמשות ב-BK-trees, ב-SymSpell, ב-Levenshtein automata או ב-trigram index."
  },
  intro: {
    en: `<p>A colleague types <code>postgers</code> into your internal service catalog and gets an empty page. The service is there, only two letters are swapped. You find a function called <code>levenshtein()</code> in Postgres, put it in the <code>WHERE</code> clause, and on your laptop it works at once. In production, with the real table, the same query keeps a CPU core busy for every letter someone types.</p>
<p>Both halves of that story belong to this lesson: how a computer measures that two words are "almost the same", and how real search engines do it without comparing the query to every word they know. By the end you'll be able to fill the distance table by hand, choose the right metric for typos or for names, and pick an index that lets fuzzy search run on every keystroke.</p>`,
    he: `<p>קולגה מקליד <code>postgers</code> בקטלוג השירותים הפנימי שלכם ומקבל דף ריק. השירות קיים, רק שתי אותיות התחלפו. אתה מוצא ב-Postgres פונקציה בשם <code>levenshtein()</code>, מכניס אותה ל-<code>WHERE</code>, ובלפטופ זה עובד מיד. ב-production, על הטבלה האמיתית, אותה שאילתה מעסיקה core שלם על כל אות שמישהו מקליד.</p>
<p>שני חלקי הסיפור שייכים לשיעור הזה: איך מחשב מודד ששתי מילים הן "כמעט אותו דבר", ואיך מנועי חיפוש אמיתיים עושים את זה בלי להשוות את ה-query לכל מילה שהם מכירים. בסוף תדע למלא את טבלת המרחקים ביד, לבחור את המדד המתאים לשגיאות הקלדה או לשמות, ולבחור index שמאפשר להריץ fuzzy search על כל הקשה.</p>`
  },
  analogy: {
    en: "Think of a proofreader with three red pens: one to cross out a letter, one to add a letter, one to replace a letter. Edit distance is the smallest number of pen strokes that turns your typo into a real word. A lazy proofreader compares your word to every word in the dictionary; a smart one only opens the pages where the word could possibly be, and stops reading a word the moment it needs more strokes than allowed.",
    he: "תחשוב על מגיה עם שלושה עטים אדומים: אחד למחוק אות, אחד להוסיף אות, ואחד להחליף אות. Edit distance הוא המספר הקטן ביותר של משיכות עט שהופך את שגיאת ההקלדה שלך למילה אמיתית. מגיה עצלן משווה את המילה שלך לכל מילה במילון; מגיה חכם פותח רק את הדפים שבהם המילה יכולה להיות, ומפסיק לבדוק מילה ברגע שהיא דורשת יותר משיכות ממה שמותר."
  },
  sections: [
    {
      h: { en: "How far apart are two words? The distance table, by hand", he: "כמה רחוקות שתי מילים? טבלת המרחקים, צעד אחרי צעד" },
      body: {
        en: `<p>To say that a word is "close", we need a number. <strong>Levenshtein distance</strong> is the minimum number of single-character <strong>insertions, deletions and substitutions</strong> that turn string <code>a</code> into string <code>b</code>.</p>
<p>Trying every possible sequence of edits would take forever, so we use dynamic programming: solve the question for short beginnings of the words, and build the longer ones from those answers. <code>D[i][j]</code> is the distance between the first <code>i</code> characters of <code>a</code> and the first <code>j</code> characters of <code>b</code>. Each cell has only three ways to be reached, and takes the cheapest:</p>
<pre>D[i][0] = i                      (delete everything)
D[0][j] = j                      (insert everything)
D[i][j] = min( D[i-1][j]   + 1,          # delete a[i]
               D[i][j-1]   + 1,          # insert b[j]
               D[i-1][j-1] + (a[i] != b[j]) )   # substitute, free if equal</pre>
<p>Here is the classic example, <code>kitten</code> → <code>sitting</code>. The rows are kitten, the columns are sitting, and ε is the empty prefix. Pick one cell in the middle and check that you get the same number from its three neighbours:</p>
<pre>      ε  s  i  t  t  i  n  g
 ε    0  1  2  3  4  5  6  7
 k    1  1  2  3  4  5  6  7
 i    2  2  1  2  3  4  5  6
 t    3  3  2  1  2  3  4  5
 t    4  4  3  2  1  2  3  4
 e    5  5  4  3  2  2  3  4
 n    6  6  5  4  3  3  2  3   ← bottom-right = 3</pre>
<p>The answer is in the bottom-right corner: 3. Walk back from it along the cells that produced each minimum and you also get the edits themselves: <strong>k→s</strong> (substitute), <strong>e→i</strong> (substitute), <strong>insert g</strong>.</p>
<p>Notice that a cell reads only its left, upper and upper-left neighbours. So the code doesn't need the whole table, just <strong>two rows</strong> of it, <code>prev</code> and <code>cur</code>:</p>
<pre>def levenshtein(a: str, b: str) -&gt; int:
    prev = list(range(len(b) + 1))          # row for the empty prefix of a
    for i, ca in enumerate(a, 1):
        cur = [i]
        for j, cb in enumerate(b, 1):
            cur.append(min(prev[j] + 1,          # delete ca
                           cur[j - 1] + 1,       # insert cb
                           prev[j - 1] + (ca != cb)))  # substitute (free if equal)
        prev = cur
    return prev[-1]

print(levenshtein("kitten", "sitting"))   # 3
print(levenshtein("teh", "the"))          # 2  (plain Levenshtein: no transpositions)</pre>
<p>The first result matches the table. The second is a small surprise: "teh" is one slip of the fingers, and it costs 2. We'll fix that in a moment.</p>
<p>What does it cost to run? <strong>O(n·m) time</strong> and O(min(n, m)) memory. Two 10-letter words are 100 cells, which is nothing. But comparing the query against 1M vocabulary words is 100M cells per keystroke, and that is where the real engineering starts.</p>
<blockquote>💡 Real world: Postgres ships this in the <code>fuzzystrmatch</code> extension. <code>SELECT levenshtein('kitten','sitting');</code> returns <code>3</code>, and <code>levenshtein_less_equal(a, b, 2)</code> stops early once the distance is known to exceed 2.</blockquote>
<p>Before we make it faster, let's make sure we are measuring the right thing.</p>`,
        he: `<p>כדי להגיד שמילה "קרובה" צריך מספר. <strong>Levenshtein distance</strong> הוא המספר המינימלי של <strong>הוספות, מחיקות והחלפות</strong> של תו בודד שהופכות את המחרוזת <code>a</code> למחרוזת <code>b</code>.</p>
<p>לנסות כל סדרת עריכות אפשרית ייקח נצח, ולכן משתמשים ב-dynamic programming: פותרים את השאלה להתחלות קצרות של המילים, ומהתשובות האלה בונים את הארוכות. <code>D[i][j]</code> הוא המרחק בין <code>i</code> התווים הראשונים של <code>a</code> לבין <code>j</code> התווים הראשונים של <code>b</code>. לכל תא אפשר להגיע רק בשלוש דרכים, והוא לוקח את הזולה:</p>
<pre>D[i][0] = i                      (delete everything)
D[0][j] = j                      (insert everything)
D[i][j] = min( D[i-1][j]   + 1,          # delete a[i]
               D[i][j-1]   + 1,          # insert b[j]
               D[i-1][j-1] + (a[i] != b[j]) )   # substitute, free if equal</pre>
<p>הנה הדוגמה הקלאסית, מ-<code>kitten</code> ל-<code>sitting</code>. השורות הן kitten, העמודות הן sitting, ו-ε הוא prefix ריק. בחר תא באמצע ובדוק שאתה מקבל את אותו מספר משלושת השכנים שלו:</p>
<pre>      ε  s  i  t  t  i  n  g
 ε    0  1  2  3  4  5  6  7
 k    1  1  2  3  4  5  6  7
 i    2  2  1  2  3  4  5  6
 t    3  3  2  1  2  3  4  5
 t    4  4  3  2  1  2  3  4
 e    5  5  4  3  2  2  3  4
 n    6  6  5  4  3  3  2  3   ← bottom-right = 3</pre>
<p>התשובה נמצאת בפינה הימנית-תחתונה: 3. אם הולכים ממנה אחורה לאורך התאים שנתנו כל מינימום, מקבלים גם את העריכות עצמן: החלפה של k ב-s, החלפה של e ב-i, <strong>והוספת g</strong>.</p>
<p>שים לב שתא קורא רק את השכן משמאל, מלמעלה ומלמעלה-משמאל. לכן הקוד לא צריך את כל הטבלה, רק <strong>שתי שורות</strong> ממנה, <code>prev</code> ו-<code>cur</code>:</p>
<pre>def levenshtein(a: str, b: str) -&gt; int:
    prev = list(range(len(b) + 1))          # row for the empty prefix of a
    for i, ca in enumerate(a, 1):
        cur = [i]
        for j, cb in enumerate(b, 1):
            cur.append(min(prev[j] + 1,          # delete ca
                           cur[j - 1] + 1,       # insert cb
                           prev[j - 1] + (ca != cb)))  # substitute (free if equal)
        prev = cur
    return prev[-1]

print(levenshtein("kitten", "sitting"))   # 3
print(levenshtein("teh", "the"))          # 2  (plain Levenshtein: no transpositions)</pre>
<p>התוצאה הראשונה זהה לטבלה. השנייה קצת מפתיעה: "teh" זה פספוס אחד של האצבעות, והוא עולה 2. עוד רגע נתקן את זה.</p>
<p>כמה עולה להריץ את זה? <strong>O(n·m) זמן</strong>, ו-O(min(n, m)) זיכרון. שתי מילים של 10 אותיות הן 100 תאים, וזה כלום. אבל להשוות את ה-query מול מיליון מילים באוצר המילים זה כבר 100 מיליון תאים לכל הקשה, ושם מתחילה ההנדסה האמיתית.</p>
<blockquote>💡 Real world: ב-Postgres זה מגיע ב-extension בשם <code>fuzzystrmatch</code>. השאילתה <code>SELECT levenshtein('kitten','sitting');</code> מחזירה <code>3</code>, והפונקציה <code>levenshtein_less_equal(a, b, 2)</code> עוצרת מוקדם ברגע שברור שהמרחק גדול מ-2.</blockquote>
<p>לפני שנאיץ את החישוב, נוודא שאנחנו מודדים את הדבר הנכון.</p>`
      }
    },
    {
      h: { en: "Swapped letters and people's names: which metric fits?", he: "אותיות שהתחלפו ושמות של אנשים: איזה מדד מתאים?" },
      body: {
        en: `<p>About 80% of human typos are a single edit, and a big share of those are <strong>two adjacent letters swapped</strong>: "teh", "pdo", our "postgers". Plain Levenshtein charges 2 for a swap. <strong>Damerau-Levenshtein</strong> adds a fourth operation, a transposition of adjacent characters, so a swap costs 1.</p>
<p>The common cheap version is called <strong>OSA (Optimal String Alignment)</strong>. It is one extra case in the recurrence. Compare the last cell of the two tables:</p>
<pre>if i &gt; 1 and j &gt; 1 and a[i] == b[j-1] and a[i-1] == b[j]:
    D[i][j] = min(D[i][j], D[i-2][j-2] + 1)      # transposition

Levenshtein "teh" → "the"        OSA "teh" → "the"
      ε  t  h  e                       ε  t  h  e
 ε    0  1  2  3                  ε    0  1  2  3
 t    1  0  1  2                  t    1  0  1  2
 e    2  1  1  1                  e    2  1  1  1
 h    3  2  1  2  ← 2             h    3  2  1  1  ← 1 (D[1][1]=0, +1 swap)</pre>
<p>The new case looks two rows and two columns back, finds the 0 that was there before the swap, and adds 1. So "teh" is now one edit away from "the", as a person would say.</p>
<p>OSA has one quirk: it never edits the same substring twice. That's why <code>"ca"</code> → <code>"abc"</code> is 3 in OSA but 2 in true (unrestricted) Damerau-Levenshtein ("ca" → "ac" → "abc"). For typo correction this rarely matters. OSA is what Lucene's fuzzy query uses (<code>transpositions: true</code>, the default), and so does the search box of this app.</p>
<p>Edit distance isn't the only way to compare strings. The last column of this table is the one to choose by:</p>
<table><tr><th>Metric</th><th>What it counts</th><th>Example</th><th>Good for</th></tr>
<tr><td>Levenshtein</td><td>insert / delete / substitute</td><td>kitten→sitting = 3</td><td>general fuzzy matching</td></tr>
<tr><td>Damerau / OSA</td><td>+ adjacent swap</td><td>teh→the = 1</td><td>typos from humans on keyboards</td></tr>
<tr><td>Hamming</td><td>positions that differ, equal length only</td><td>karolin / kathrin = 3</td><td>fixed-length codes, hashes, SimHash fingerprints</td></tr>
<tr><td>Jaro-Winkler</td><td>similarity 0..1, matching chars within a window, bonus for a shared prefix (up to 4 chars)</td><td>martha / marhta: Jaro 0.944, JW 0.961</td><td>short strings: person names, record linkage, entity resolution</td></tr></table>
<p>Jaro-Winkler is the odd one out: it is a <em>similarity</em>, so higher means closer. Take martha/marhta. There are 6 matching characters and 1 transposition, so Jaro = (6/6 + 6/6 + 5/6) / 3 = 0.944. The shared prefix "mar" has 3 characters and adds 3 × 0.1 × (1 − 0.944), which gives 0.961. In other words, it rewards a correct beginning, and that matches how people misspell names.</p>
<blockquote>⚠️ Production tip: for names in a CRM/KYC dedup, Jaro-Winkler ≥ 0.9 plus a second signal (same phone or date of birth) beats any single threshold. A fuzzy score alone will merge "Dan Cohen" and "Dana Cohen".</blockquote>
<p>For our catalog the choice is clear: people mistype on a keyboard, so OSA. Now it has to run on every keystroke.</p>`,
        he: `<p>בערך 80% משגיאות ההקלדה של בני אדם הן עריכה אחת, וחלק גדול מהן הן <strong>שתי אותיות סמוכות שהתחלפו</strong>: "teh", "pdo", וגם ה-"postgers" שלנו. Levenshtein רגיל גובה 2 על חילוף כזה. <strong>Damerau-Levenshtein</strong> מוסיף פעולה רביעית, transposition של תווים סמוכים, ואז החילוף עולה 1.</p>
<p>הגרסה הזולה והנפוצה נקראת <strong>OSA (Optimal String Alignment)</strong>. זה מקרה אחד נוסף בנוסחה. השווה את התא האחרון בשתי הטבלאות:</p>
<pre>if i &gt; 1 and j &gt; 1 and a[i] == b[j-1] and a[i-1] == b[j]:
    D[i][j] = min(D[i][j], D[i-2][j-2] + 1)      # transposition

Levenshtein "teh" → "the"        OSA "teh" → "the"
      ε  t  h  e                       ε  t  h  e
 ε    0  1  2  3                  ε    0  1  2  3
 t    1  0  1  2                  t    1  0  1  2
 e    2  1  1  1                  e    2  1  1  1
 h    3  2  1  2  ← 2             h    3  2  1  1  ← 1 (D[1][1]=0, +1 swap)</pre>
<p>המקרה החדש מסתכל שתי שורות ושתי עמודות אחורה, מוצא את ה-0 שהיה שם לפני החילוף, ומוסיף 1. עכשיו "teh" נמצא במרחק עריכה אחת מ-"the", כמו שכל אדם היה אומר.</p>
<p>ל-OSA יש מוזרות אחת: הוא אף פעם לא עורך את אותו substring פעמיים. לכן המרחק בין <code>"ca"</code> ל-<code>"abc"</code> הוא 3 ב-OSA, אבל 2 ב-Damerau-Levenshtein האמיתי ("ca" ← "ac" ← "abc"). בתיקון שגיאות הקלדה זה כמעט אף פעם לא משנה. ה-fuzzy query של Lucene משתמש ב-OSA (<code>transpositions: true</code>, ברירת המחדל), וכך גם תיבת החיפוש של האפליקציה הזאת.</p>
<p>Edit distance הוא לא הדרך היחידה להשוות מחרוזות. בטבלה הזאת, העמודה האחרונה היא זו שלפיה בוחרים:</p>
<table><tr><th>מדד</th><th>מה הוא סופר</th><th>דוגמה</th><th>טוב בשביל</th></tr>
<tr><td>Levenshtein</td><td>הוספה / מחיקה / החלפה</td><td>kitten→sitting = 3</td><td>fuzzy matching כללי</td></tr>
<tr><td>Damerau / OSA</td><td>+ החלפת מקומות של סמוכים</td><td>teh→the = 1</td><td>שגיאות הקלדה של בני אדם</td></tr>
<tr><td>Hamming</td><td>מיקומים ששונים, רק באורך שווה</td><td>karolin / kathrin = 3</td><td>קודים באורך קבוע, hashes, טביעות SimHash</td></tr>
<tr><td>Jaro-Winkler</td><td>דמיון בין 0 ל-1: תווים תואמים בתוך חלון, בונוס על prefix משותף (עד 4 תווים)</td><td>martha / marhta: Jaro 0.944, JW 0.961</td><td>מחרוזות קצרות: שמות אנשים, record linkage, entity resolution</td></tr></table>
<p>היוצא דופן הוא Jaro-Winkler: זה מדד של <em>דמיון</em>, כלומר גבוה יותר זה קרוב יותר. ניקח את martha מול marhta. יש 6 תווים תואמים ו-transposition אחד, ולכן Jaro = (6/6 + 6/6 + 5/6) / 3 = 0.944. ה-prefix המשותף "mar" הוא באורך 3 ומוסיף 3 × 0.1 × (1 − 0.944), וכך מגיעים ל-0.961. במילים אחרות, הוא מתגמל התחלה נכונה, וזה מתאים לאיך שאנשים טועים בכתיבת שמות.</p>
<blockquote>⚠️ Production tip: בשביל dedup של שמות ב-CRM או ב-KYC, ציון Jaro-Winkler של 0.9 ומעלה ועוד סיגנל שני (אותו טלפון או תאריך לידה) עדיף על כל threshold בודד. ציון fuzzy לבדו ימזג את "דן כהן" ו-"דנה כהן".</blockquote>
<p>בקטלוג שלנו הבחירה ברורה: אנשים טועים במקלדת, אז OSA. עכשיו הוא צריך לרוץ על כל הקשה.</p>`
      }
    },
    {
      h: { en: "Three shortcuts that make it fast, and the search box in this app", he: "שלושה קיצורי דרך שמאיצים את זה, ותיבת החיפוש של האפליקציה" },
      body: {
        en: `<p>The first idea is simple: we don't need the exact distance to a far-away word. We only need to know that it's too far. Three shortcuts follow from that:</p>
<ol><li><strong>Cap the distance by word length.</strong> One edit on a 3-letter word changes 33% of it: "pod" is 1 edit from "pid", "pot" and "god". So Elasticsearch's <code>fuzziness: AUTO</code> allows <strong>0 edits for 1-2 chars, 1 edit for 3-5, 2 edits for 6+</strong>. Lucene never goes beyond 2, because the candidate set explodes and the matches stop making sense.</li>
<li><strong>Length filter and band.</strong> If <code>|len(a) − len(b)| &gt; k</code>, the distance is already more than k, so skip the pair without computing. Inside the table, only cells with <code>|i − j| ≤ k</code> can lead to a result ≤ k (Ukkonen's band), so the work drops from O(n·m) to O(k·n).</li>
<li><strong>Early exit.</strong> The smallest value in a row never decreases from one row to the next. If it is already more than k, the final answer will be too, so stop.</li></ol>
<p><strong>The search box in this app uses the cap, the length filter and the early exit.</strong> This is the code from <code>js/app.js</code> ("smart search"). Look for the two <code>return max + 1</code> lines, which are the places where it gives up:</p>
<pre>// optimal-string-alignment distance, stops early once it exceeds max
function editDist(a, b, max) {
  if (Math.abs(a.length - b.length) &gt; max) return max + 1;      // length filter
  let p2 = null, p1 = Array.from({ length: b.length + 1 }, (_, j) =&gt; j);
  for (let i = 1; i &lt;= a.length; i++) {
    const cur = [i]; let rowMin = i;
    for (let j = 1; j &lt;= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(p1[j] + 1, cur[j - 1] + 1, p1[j - 1] + cost);
      if (p2 &amp;&amp; i &gt; 1 &amp;&amp; j &gt; 1 &amp;&amp; a[i - 1] === b[j - 2] &amp;&amp; a[i - 2] === b[j - 1])
        v = Math.min(v, p2[j - 2] + 1);                            // OSA transposition
      cur.push(v); if (v &lt; rowMin) rowMin = v;
    }
    if (rowMin &gt; max) return max + 1;                              // early exit
    p2 = p1; p1 = cur;                                             // keep 3 rows only
  }
  return p1[b.length];
}
// max edits: 0 below 4 chars, 1 for 4-7, 2 for 8+
const max = w.length &gt;= 8 ? 2 : w.length &gt;= 4 ? 1 : 0;
// vocabulary is bucketed by length: only words of length w.length ± max are compared
for (let len = w.length - max; len &lt;= w.length + max; len++)
  (vocab.byLen[len] || []).forEach(v =&gt; { const d = editDist(w, v, max); ... });</pre>
<p>The last lines hold one more trick. The vocabulary (every token of length 3-29 in all lessons, with its frequency) is <strong>bucketed by length</strong>, so words that can't match are never even touched. It doesn't use the band, because in words this short there is little left to save.</p>
<p>Candidates are then sorted by <strong>distance first, frequency second</strong>. "kuberntes" has 9 characters, so it is allowed 2 edits. It finds "kubernetes" at distance 1, and that becomes the "Did you mean" suggestion. With a few tens of thousands of distinct tokens, this brute force takes a few milliseconds in a browser, which is why a static site needs no search server.</p>
<blockquote>⚠️ Production tip: the same brute force does <em>not</em> scale to a 10M-term Elasticsearch shard or a Postgres table of product names. Above ~100k terms, use an index structure instead of scanning.</blockquote>
<p>So what kind of index can answer "which words are close to this one"?</p>`,
        he: `<p>הרעיון הראשון פשוט: לא צריך לדעת מה המרחק המדויק למילה רחוקה. מספיק לדעת שהיא רחוקה מדי. מזה נובעים שלושה קיצורי דרך:</p>
<ol><li><strong>להגביל את המרחק לפי אורך המילה.</strong> עריכה אחת במילה של 3 אותיות משנה 33% ממנה: "pod" נמצא במרחק 1 מ-"pid", מ-"pot" ומ-"god". לכן <code>fuzziness: AUTO</code> ב-Elasticsearch מרשה <strong>0 עריכות למילה של תו או שניים, עריכה אחת ל-3 עד 5 תווים, ושתיים ל-6 ומעלה</strong>. Lucene אף פעם לא עובר את 2, כי קבוצת המועמדים מתפוצצת וההתאמות מפסיקות להיות הגיוניות.</li>
<li><strong>Length filter ו-band.</strong> אם <code>|len(a) − len(b)| &gt; k</code>, המרחק כבר גדול מ-k, ומדלגים על הזוג בלי לחשב. בתוך הטבלה, רק תאים עם <code>|i − j| ≤ k</code> יכולים להוביל לתוצאה של k או פחות (ה-band של Ukkonen), והעבודה יורדת מ-O(n·m) ל-O(k·n).</li>
<li><strong>Early exit.</strong> הערך הקטן ביותר בשורה אף פעם לא יורד משורה לשורה. אם הוא כבר גדול מ-k, גם התשובה הסופית תהיה כזאת, אז עוצרים.</li></ol>
<p><strong>תיבת החיפוש של האפליקציה הזאת משתמשת בהגבלת המרחק, ב-length filter וב-early exit.</strong> זה הקוד מתוך <code>js/app.js</code> ("smart search"). חפש את שתי השורות של <code>return max + 1</code>, אלה המקומות שבהם הוא מוותר:</p>
<pre>// optimal-string-alignment distance, stops early once it exceeds max
function editDist(a, b, max) {
  if (Math.abs(a.length - b.length) &gt; max) return max + 1;      // length filter
  let p2 = null, p1 = Array.from({ length: b.length + 1 }, (_, j) =&gt; j);
  for (let i = 1; i &lt;= a.length; i++) {
    const cur = [i]; let rowMin = i;
    for (let j = 1; j &lt;= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(p1[j] + 1, cur[j - 1] + 1, p1[j - 1] + cost);
      if (p2 &amp;&amp; i &gt; 1 &amp;&amp; j &gt; 1 &amp;&amp; a[i - 1] === b[j - 2] &amp;&amp; a[i - 2] === b[j - 1])
        v = Math.min(v, p2[j - 2] + 1);                            // OSA transposition
      cur.push(v); if (v &lt; rowMin) rowMin = v;
    }
    if (rowMin &gt; max) return max + 1;                              // early exit
    p2 = p1; p1 = cur;                                             // keep 3 rows only
  }
  return p1[b.length];
}
// max edits: 0 below 4 chars, 1 for 4-7, 2 for 8+
const max = w.length &gt;= 8 ? 2 : w.length &gt;= 4 ? 1 : 0;
// vocabulary is bucketed by length: only words of length w.length ± max are compared
for (let len = w.length - max; len &lt;= w.length + max; len++)
  (vocab.byLen[len] || []).forEach(v =&gt; { const d = editDist(w, v, max); ... });</pre>
<p>בשורות האחרונות מסתתר עוד טריק. אוצר המילים (כל token באורך 3 עד 29 מכל השיעורים, עם התדירות שלו) <strong>מחולק לדליים לפי אורך</strong>, כך שבמילים שלא יכולות להתאים אפילו לא נוגעים. ב-band הוא לא משתמש, כי במילים כאלה קצרות כמעט לא נשאר מה לחסוך.</p>
<p>אחר כך ממיינים את המועמדים <strong>קודם לפי מרחק, ואז לפי תדירות</strong>. ב-"kuberntes" יש 9 תווים, ולכן מותרות לו 2 עריכות. הוא מוצא את "kubernetes" במרחק 1, וזה הופך להצעת "האם התכוונת ל". עם כמה עשרות אלפי token-ים שונים, ה-brute force הזה לוקח כמה מילישניות בדפדפן, ולכן אתר סטטי לא צריך שרת חיפוש.</p>
<blockquote>⚠️ Production tip: אותו brute force <em>לא</em> מחזיק ב-shard של Elasticsearch עם 10 מיליון terms או בטבלת שמות מוצרים ב-Postgres. מעל בערך 100 אלף terms, השתמש במבנה index במקום לסרוק.</blockquote>
<p>אז איזה index יודע לענות על השאלה "אילו מילים קרובות למילה הזאת"?</p>`
      }
    },
    {
      h: { en: "Millions of words: BK-trees, SymSpell and Levenshtein automata", he: "מיליוני מילים: BK-trees, SymSpell ו-Levenshtein automata" },
      body: {
        en: `<p>There are three well-known answers. Each one avoids the full scan in a different way.</p>
<p>The first is the <strong>BK-tree</strong> (Burkhard-Keller, 1973). Edit distance is a true <em>metric</em>: it obeys the triangle inequality, so the direct way between two words is never longer than a detour through a third. That lets us build a tree where each edge to a child is labelled with the child's distance from the parent. To find all words within k of the query, compute <code>d = dist(query, node)</code> and go down only into children whose label is in <code>[d − k, d + k]</code>. In the code, that is the line marked <code>triangle inequality</code>:</p>
<pre>class BKTree:
    def __init__(self, dist):
        self.dist, self.root = dist, None          # node = (word, {edge_distance: child})
    def add(self, word):
        if self.root is None:
            self.root = (word, {}); return
        node = self.root
        while True:
            d = self.dist(word, node[0])
            if d == 0: return
            if d not in node[1]:
                node[1][d] = (word, {}); return
            node = node[1][d]
    def search(self, word, k):
        out, stack = [], [self.root] if self.root else []
        while stack:
            w, children = stack.pop()
            d = self.dist(word, w)
            if d &lt;= k: out.append((d, w))
            stack += [c for e, c in children.items() if d - k &lt;= e &lt;= d + k]   # triangle inequality
        return sorted(out)

t = BKTree(levenshtein)
for w in ["kubernetes", "kubectl", "kafka", "karpenter", "keda", "kustomize"]:
    t.add(w)
print(t.search("kubernets", 2))   # [(1, 'kubernetes')]</pre>
<p>The misspelled query found its word without visiting every branch. Typically a search visits 5-20% of the nodes for k = 1-2.</p>
<p><strong>SymSpell</strong> (2012) turns the problem around and generates only <strong>deletions</strong>. At index time it stores every word, plus every string you get by deleting up to k characters, pointing back to the original. At query time it generates the deletions of the query and looks them up in a hash map. If two words are within distance k, their deletion sets intersect, and a real distance check then confirms the match.</p>
<p>Why only deletions? Count them for "kubernetes" with a 26-letter alphabet. All the 1-edit variants (delete, insert, substitute, swap) are 10 + 11×26 + 10×25 + 9 = 555 strings. The deletions are just <strong>10</strong> at k=1 and <strong>54</strong> unique ones at k=2. They also don't depend on the language, so it works for Hebrew with zero changes. The price is memory: a 500k-word dictionary at k=2 is millions of keys.</p>
<p><strong>Levenshtein automata</strong> (Schulz &amp; Mihov, 2002) are what Lucene uses. From the query word and k you build a DFA, a small state machine that accepts exactly the strings within distance k. Lucene's term dictionary is itself an automaton (an FST), so it intersects the two and walks only the matching branches, with no table per term at all. When Lucene 4.0 (2012) switched FuzzyQuery to this, it got ~100× faster. It's also why Elasticsearch caps fuzziness at 2: the automaton for k=3 gets huge.</p>
<p>In Elasticsearch all of this hides behind a few parameters. The two to notice are <code>fuzziness</code> and <code>prefix_length</code>:</p>
<pre>GET products/_search
{
  "query": {
    "match": {
      "name": {
        "query": "kubernets dashbord",
        "fuzziness": "AUTO",        // 0 / 1 / 2 edits by term length (AUTO:3,6)
        "prefix_length": 1,         // first char must match: 10-50x fewer candidates
        "max_expansions": 50,       // at most 50 fuzzy terms per query term
        "transpositions": true      // OSA: "teh" = 1 edit (default)
      }
    }
  }
}</pre>
<p><code>fuzziness</code> is the cap by length from the previous section. <code>max_expansions</code> limits how many dictionary terms one mistyped word may turn into.</p>
<blockquote>💡 Real world: <code>prefix_length: 1</code> or <code>2</code> is the single best performance knob for fuzzy search. People rarely mistype the first letter, and it cuts the automaton walk to one branch of the term dictionary.</blockquote>
<p>That covers a search engine. But our service catalog lives in Postgres, and nobody wants to add Elasticsearch for one search field.</p>`,
        he: `<p>יש שלוש תשובות מוכרות, וכל אחת נמנעת מהסריקה המלאה בדרך אחרת.</p>
<p>הראשונה היא <strong>BK-tree</strong> (Burkhard-Keller, 1973). Edit distance הוא <em>metric</em> אמיתי: הוא מקיים את אי-שוויון המשולש, כלומר הדרך הישירה בין שתי מילים אף פעם לא ארוכה יותר מעיקוף דרך מילה שלישית. לכן אפשר לבנות עץ שבו כל קשת לילד מסומנת במרחק שלו מההורה. כדי למצוא את כל המילים במרחק k מה-query, מחשבים <code>d = dist(query, node)</code> ויורדים רק לילדים שהתווית שלהם בטווח <code>[d − k, d + k]</code>. בקוד זאת השורה שמסומנת ב-<code>triangle inequality</code>:</p>
<pre>class BKTree:
    def __init__(self, dist):
        self.dist, self.root = dist, None          # node = (word, {edge_distance: child})
    def add(self, word):
        if self.root is None:
            self.root = (word, {}); return
        node = self.root
        while True:
            d = self.dist(word, node[0])
            if d == 0: return
            if d not in node[1]:
                node[1][d] = (word, {}); return
            node = node[1][d]
    def search(self, word, k):
        out, stack = [], [self.root] if self.root else []
        while stack:
            w, children = stack.pop()
            d = self.dist(word, w)
            if d &lt;= k: out.append((d, w))
            stack += [c for e, c in children.items() if d - k &lt;= e &lt;= d + k]   # triangle inequality
        return sorted(out)

t = BKTree(levenshtein)
for w in ["kubernetes", "kubectl", "kafka", "karpenter", "keda", "kustomize"]:
    t.add(w)
print(t.search("kubernets", 2))   # [(1, 'kubernetes')]</pre>
<p>ה-query עם השגיאה מצא את המילה שלו בלי לעבור על כל הענפים. בדרך כלל חיפוש מבקר בין 5% ל-20% מה-nodes כש-k הוא 1 או 2.</p>
<p><strong>SymSpell</strong> (2012) הופך את הבעיה ומייצר רק <strong>מחיקות</strong>. בזמן האינדוקס הוא שומר כל מילה, ועוד כל מחרוזת שמתקבלת ממחיקה של עד k תווים, עם הפניה למקור. בזמן ה-query הוא מייצר את המחיקות של ה-query ומחפש אותן ב-hash map. אם שתי מילים נמצאות במרחק של עד k, קבוצות המחיקות שלהן נחתכות, ואז חישוב מרחק אמיתי מאשר את ההתאמה.</p>
<p>למה רק מחיקות? ספור אותן עבור "kubernetes" עם אלפבית של 26 אותיות. כל הווריאציות במרחק עריכה אחת (מחיקה, הוספה, החלפה, חילוף מקומות) הן 10 + 11×26 + 10×25 + 9 = 555 מחרוזות. המחיקות הן רק <strong>10</strong> עבור k=1, ורק <strong>54</strong> ייחודיות עבור k=2. הן גם לא תלויות בשפה, ולכן זה עובד על עברית בלי שום שינוי. המחיר הוא זיכרון: מילון של 500 אלף מילים עם k=2 זה מיליוני מפתחות.</p>
<p><strong>Levenshtein automata</strong> (Schulz ו-Mihov, 2002) הם מה ש-Lucene משתמש בו. ממילת ה-query ומ-k בונים DFA, מכונת מצבים קטנה שמקבלת בדיוק את המחרוזות שבמרחק עד k. מילון ה-terms של Lucene הוא בעצמו automaton (FST), אז חותכים את השניים והולכים רק על הענפים שמתאימים, בלי שום טבלה לכל term. כש-Lucene 4.0 (2012) העביר את FuzzyQuery לשיטה הזאת, הוא נהיה מהיר בערך פי 100. זאת גם הסיבה ש-Elasticsearch מגביל fuzziness ל-2: ה-automaton עבור k=3 נהיה ענק.</p>
<p>ב-Elasticsearch כל זה מסתתר מאחורי כמה פרמטרים. שים לב בעיקר ל-<code>fuzziness</code> ול-<code>prefix_length</code>:</p>
<pre>GET products/_search
{
  "query": {
    "match": {
      "name": {
        "query": "kubernets dashbord",
        "fuzziness": "AUTO",        // 0 / 1 / 2 edits by term length (AUTO:3,6)
        "prefix_length": 1,         // first char must match: 10-50x fewer candidates
        "max_expansions": 50,       // at most 50 fuzzy terms per query term
        "transpositions": true      // OSA: "teh" = 1 edit (default)
      }
    }
  }
}</pre>
<p><code>fuzziness</code> הוא ההגבלה לפי אורך מהסעיף הקודם. <code>max_expansions</code> מגביל לכמה terms מהמילון מילה אחת עם שגיאה יכולה להתרחב.</p>
<blockquote>💡 Real world: <code>prefix_length</code> של 1 או 2 הוא כפתור הביצועים הכי טוב ל-fuzzy search. אנשים כמעט לא טועים באות הראשונה, וזה מצמצם את ההליכה על ה-automaton לענף אחד של מילון ה-terms.</blockquote>
<p>זה פותר את העניין במנוע חיפוש. אבל קטלוג השירותים שלנו יושב ב-Postgres, ואף אחד לא רוצה להוסיף Elasticsearch בשביל שדה חיפוש אחד.</p>`
      }
    },
    {
      h: { en: "Staying in Postgres: trigrams, and words that sound alike", he: "להישאר ב-Postgres: trigrams, ומילים שנשמעות אותו דבר" },
      body: {
        en: `<p>Postgres solves it with an <strong>n-gram index</strong>: it breaks every string into overlapping chunks of n characters and indexes the chunks. Two strings that share most of their trigrams (chunks of 3) are probably close. The <code>pg_trgm</code> extension pads each word with two spaces in front and one behind. Look at the similarity numbers, and then at the operator in the <code>WHERE</code>:</p>
<pre>CREATE EXTENSION IF NOT EXISTS pg_trgm;

SELECT show_trgm('postgres');
-- {"  p"," po","es ",gre,ost,pos,res,stg,tgr}        9 trigrams

SELECT similarity('postgres', 'postgras');     -- 0.5     (6 shared / 12 in the union)
SELECT similarity('kubernetes', 'kubernets');  -- 0.615385 (8 / 13)
SELECT similarity('postgres', 'progress');     -- 0.2      (3 / 15)

-- index it: GIN for search-heavy tables, GiST if you need ORDER BY distance (&lt;-&gt;) top-k
CREATE INDEX CONCURRENTLY idx_products_name_trgm ON products USING gin (name gin_trgm_ops);

SELECT name, similarity(name, 'postgras') AS sim
FROM products
WHERE name % 'postgras'                  -- % = similarity above pg_trgm.similarity_threshold (default 0.3)
ORDER BY sim DESC LIMIT 10;

-- the same index also speeds up the query everyone writes and nobody indexes:
SELECT * FROM products WHERE name ILIKE '%dashboard%';</pre>
<p>The similarity is Jaccard over the trigram sets, shared divided by union. That makes it easy to index: a GIN index maps each trigram to its rows (see <a href="#/lesson/db-index-kinds">index kinds</a>), and Postgres fetches the rows that share enough trigrams and then rechecks them.</p>
<p>As a rule of thumb, trigrams work well for strings of 5+ characters and for "contains" search. A 3-letter word has too few of them to be selective. To match a short query inside a long title, use <code>word_similarity()</code> or <code>&lt;%</code>. Hebrew works as long as the database is UTF-8 with a locale that classifies Hebrew letters as alphanumeric; check with <code>show_trgm('אוזניות')</code>.</p>
<p>There is one kind of "close" that letters don't show: names that <em>sound</em> the same. <strong>Phonetic algorithms</strong> map a word to a code of its sound, so that different spellings collide on purpose. <strong>Soundex</strong> (1918, US census) keeps the first letter, maps consonants to digits (b/f/p/v→1, c/g/j/k/q/s/x/z→2, d/t→3, l→4, m/n→5, r→6), drops vowels, collapses repeats and pads to 4. So Robert and Rupert both become <code>R163</code>, and Smith, Smyth and Schmidt all become <code>S530</code>.</p>
<p><strong>Metaphone</strong> and <strong>Double Metaphone</strong> (1990 and 2000) use ~100 English pronunciation rules ("PH"→F, silent "K" in "KN"). In Postgres, <code>fuzzystrmatch</code> has <code>soundex()</code>, <code>metaphone()</code>, <code>dmetaphone()</code> and, since PG 16, <code>daitch_mokotoff()</code>, a Soundex variant designed for Slavic and Yiddish surnames.</p>
<p>The rules encode <em>English</em> spelling, so don't expect them to work elsewhere. Hebrew breaks every assumption: most vowels are not written, so "ספר" is book, barber, counted and border. Letters sound alike (ט/ת, כ/ק, ס/שׂ, and א/ע for most Israelis), and names are transliterated in many ways (Cohen / Kohen / Kahn). For Hebrew, a small mapping of your own (merge ט+ת, כ+ק, ס+שׂ, drop א/ע/ה/ו/י as near-vowels) plus edit distance usually beats any off-the-shelf phonetic algorithm.</p>
<blockquote>⚠️ Production tip: never ship <code>WHERE levenshtein(name, $1) &lt;= 2</code> on a big table. It is a sequential scan that computes a table for every row. Filter with an indexable operator first (<code>name % $1</code> via pg_trgm), then rank the few hundred survivors with levenshtein.</blockquote>
<p>That tip is the fix for the slow query we started with: a trigram index finds candidates, edit distance only orders them. Every tool in this lesson has the same two steps, a cheap index and then an exact check. What's left is to decide which result comes first, and that's the subject of <a href="#/lesson/algo-search-ranking">how search engines rank</a>. When you need to compare whole documents and not words, continue to <a href="#/lesson/algo-similarity-dedup">similarity at scale</a>.</p>`,
        he: `<p>ב-Postgres פותרים את זה עם <strong>n-gram index</strong>: מפרקים כל מחרוזת לחתיכות חופפות של n תווים, ומאנדקסים את החתיכות. שתי מחרוזות שחולקות את רוב ה-trigrams שלהן (חתיכות של 3) הן כנראה קרובות. ה-extension בשם <code>pg_trgm</code> מרפד כל מילה בשני רווחים מלפנים וברווח אחד מאחור. הסתכל על מספרי ה-similarity, ואחר כך על האופרטור שבתוך ה-<code>WHERE</code>:</p>
<pre>CREATE EXTENSION IF NOT EXISTS pg_trgm;

SELECT show_trgm('postgres');
-- {"  p"," po","es ",gre,ost,pos,res,stg,tgr}        9 trigrams

SELECT similarity('postgres', 'postgras');     -- 0.5     (6 shared / 12 in the union)
SELECT similarity('kubernetes', 'kubernets');  -- 0.615385 (8 / 13)
SELECT similarity('postgres', 'progress');     -- 0.2      (3 / 15)

-- index it: GIN for search-heavy tables, GiST if you need ORDER BY distance (&lt;-&gt;) top-k
CREATE INDEX CONCURRENTLY idx_products_name_trgm ON products USING gin (name gin_trgm_ops);

SELECT name, similarity(name, 'postgras') AS sim
FROM products
WHERE name % 'postgras'                  -- % = similarity above pg_trgm.similarity_threshold (default 0.3)
ORDER BY sim DESC LIMIT 10;

-- the same index also speeds up the query everyone writes and nobody indexes:
SELECT * FROM products WHERE name ILIKE '%dashboard%';</pre>
<p>ה-similarity הוא Jaccard על קבוצות ה-trigrams, כלומר המשותפים חלקי האיחוד. לכן קל לאנדקס אותו: ה-GIN index ממפה כל trigram לשורות שלו (ראה <a href="#/lesson/db-index-kinds">סוגי אינדקסים</a>), ו-Postgres שולף את השורות שחולקות מספיק trigrams ואז בודק אותן שוב.</p>
<p>כלל אצבע: trigrams עובדים טוב למחרוזות של 5 תווים ומעלה ולחיפוש "מכיל". במילה של 3 אותיות יש מעט מדי מהם כדי לסנן. כדי להתאים query קצר בתוך כותרת ארוכה, השתמש ב-<code>word_similarity()</code> או ב-<code>&lt;%</code>. עברית עובדת כל עוד ה-database ב-UTF-8 עם locale שמסווג אותיות עבריות כאלפאנומריות, ואפשר לבדוק עם <code>show_trgm('אוזניות')</code>.</p>
<p>יש סוג אחד של "קרוב" שלא רואים באותיות: שמות ש<em>נשמעים</em> אותו דבר. <strong>אלגוריתמים פונטיים</strong> ממפים מילה לקוד של הצליל שלה, כך שצורות כתיב שונות מתנגשות בכוונה. <strong>Soundex</strong> (1918, מפקד האוכלוסין בארה״ב) שומר את האות הראשונה, ממפה עיצורים לספרות (b/f/p/v←1, c/g/j/k/q/s/x/z←2, d/t←3, l←4, m/n←5, r←6), זורק תנועות, מכווץ חזרות ומרפד ל-4. כך Robert ו-Rupert הופכים שניהם ל-<code>R163</code>, ואילו Smith, Smyth ו-Schmidt הופכים כולם ל-<code>S530</code>.</p>
<p><strong>Metaphone</strong> ו-<strong>Double Metaphone</strong> (1990 ו-2000) משתמשים בכ-100 חוקי הגייה של אנגלית ("PH" נהיה F, וה-"K" שותקת ב-"KN"). ב-Postgres, <code>fuzzystrmatch</code> כולל את <code>soundex()</code>, <code>metaphone()</code>, <code>dmetaphone()</code>, ומגרסה PG 16 גם את <code>daitch_mokotoff()</code>, וריאציה של Soundex שתוכננה לשמות משפחה סלאביים ויידישאיים.</p>
<p>החוקים מקודדים כתיב של <em>אנגלית</em>, אז אל תצפה שיעבדו בשפות אחרות. עברית שוברת כל הנחה: רוב התנועות לא נכתבות, ולכן "ספר" זה ספר, סַפָּר, סָפַר וגם סְפָר. יש אותיות שנשמעות אותו דבר (ט/ת, כ/ק, ס/שׂ, ולרוב הישראלים גם א/ע), ולשם אחד יש כמה תעתיקים (Cohen / Kohen / Kahn). בעברית, מיפוי קטן משלך (לאחד ט+ת, כ+ק, ס+שׂ, ולהשמיט א/ע/ה/ו/י כמעט-תנועות) יחד עם edit distance מנצח בדרך כלל כל אלגוריתם פונטי מהמדף.</p>
<blockquote>⚠️ Production tip: אף פעם אל תעלה ל-production את <code>WHERE levenshtein(name, $1) &lt;= 2</code> על טבלה גדולה. זה sequential scan שמחשב טבלה לכל שורה. קודם סנן עם אופרטור שיש לו index (<code>name % $1</code> דרך pg_trgm), ורק אז דרג עם levenshtein את כמה מאות השורות ששרדו.</blockquote>
<p>הטיפ הזה הוא התיקון לשאילתה האיטית שפתחנו איתה: trigram index מוצא מועמדים, ו-edit distance רק מסדר אותם. בכל הכלים בשיעור יש אותם שני שלבים, index זול ואחריו בדיקה מדויקת. נשאר להחליט איזו תוצאה תופיע ראשונה, וזה הנושא של השיעור על <a href="#/lesson/algo-search-ranking">דירוג במנועי חיפוש</a>. כשצריך להשוות מסמכים שלמים ולא מילים, המשך אל <a href="#/lesson/algo-similarity-dedup">דמיון בסקייל גדול</a>.</p>`
      }
    }
  ],
  diagram: "query \"kuberntes\" (9 chars -> max 2 edits)\n   |\n   +-- length filter: only terms of length 7..11\n   +-- candidate generation:  BK-tree | SymSpell deletes | Levenshtein automaton x term FST | pg_trgm GIN\n   +-- verify: OSA editDist(query, cand, 2) with early exit\n   +-- rank: distance ASC, then frequency DESC\n   v\n\"kubernetes\" (d=1)  -> results + \"Did you mean: kubernetes\"",
  handsOn: [
    { cmd: "psql -c \"CREATE EXTENSION IF NOT EXISTS fuzzystrmatch; SELECT levenshtein('kitten','sitting'), soundex('Robert'), soundex('Rupert');\"", what: { en: "Levenshtein = 3, and both names get Soundex R163.", he: "Levenshtein שווה 3, ושני השמות מקבלים Soundex של R163." } },
    { cmd: "psql -c \"CREATE EXTENSION IF NOT EXISTS pg_trgm; SELECT show_trgm('postgres'), similarity('postgres','postgras');\"", what: { en: "See the 9 padded trigrams and similarity 0.5 (6 shared of 12).", he: "תראה את 9 ה-trigrams המרופדים ו-similarity של 0.5 (6 משותפים מתוך 12)." } },
    { cmd: "curl -s localhost:9200/products/_search -H 'Content-Type: application/json' -d '{\"query\":{\"match\":{\"name\":{\"query\":\"kubernets\",\"fuzziness\":\"AUTO\",\"prefix_length\":1}}}}'", what: { en: "Run a Lucene fuzzy match; compare hit counts with fuzziness 0 and AUTO.", he: "הרץ fuzzy match של Lucene; השווה את מספר התוצאות עם fuzziness 0 ועם AUTO." } },
    { cmd: "python3 -c \"import difflib; print(difflib.get_close_matches('kuberntes', ['kubernetes','kubectl','kustomize']))\"", what: { en: "The standard library's quick fuzzy matcher (ratio-based, not Levenshtein) — fine for CLIs and scripts.", he: "ה-fuzzy matcher המהיר של הספרייה הסטנדרטית (מבוסס ratio, לא Levenshtein) — מספיק ל-CLI ולסקריפטים." } }
  ],
  mnemonic: { en: "Cap it, band it, bail early — and never scan the dictionary: BK, SymSpell, automaton or trigram.", he: "תגביל, תצמצם ל-band, תצא מוקדם — ואל תסרוק את המילון: BK, SymSpell, automaton או trigram." },
  pitfalls: [
    { en: "Allowing 2 edits on short words: 'pod' matches 'god', 'pot', 'pid', 'po'. Scale the max distance with length (AUTO), and require the first letter (prefix_length 1).", he: "לאפשר 2 עריכות במילים קצרות: 'pod' מתאים ל-'god', 'pot', 'pid' ו-'po'. תתאים את המרחק המקסימלי לאורך (AUTO), ותדרוש התאמה באות הראשונה (prefix_length 1)." },
    { en: "Computing levenshtein() per row in SQL on a large table — a full scan with a DP per row. Filter by a trigram GIN index first, then rank.", he: "לחשב levenshtein() לכל שורה ב-SQL על טבלה גדולה — full scan עם DP לכל שורה. קודם מסננים עם trigram GIN index, ואז מדרגים." },
    { en: "Using plain Levenshtein for typos: swaps ('teh') cost 2 and fall outside a 1-edit budget. Use OSA / Damerau (transpositions).", he: "להשתמש ב-Levenshtein רגיל לשגיאות הקלדה: החלפת מקומות ('teh') עולה 2 ונופלת מחוץ לתקציב של עריכה אחת. תשתמש ב-OSA או Damerau (transpositions)." },
    { en: "Using Soundex/Metaphone for non-English text. They encode English pronunciation; for Hebrew names use a custom letter-merge map plus edit distance.", he: "להשתמש ב-Soundex או Metaphone על טקסט שאינו אנגלית. הם מקודדים הגייה באנגלית; לשמות בעברית תשתמש במיפוי איחוד אותיות משלך ועוד edit distance." }
  ],
  interview: [
    { q: { en: "How would you implement 'did you mean' over a 5M-term vocabulary with < 20 ms latency?", he: "איך היית מממש \"האם התכוונת ל\" על אוצר מילים של 5 מיליון terms עם latency מתחת ל-20ms?" },
      a: { en: "Never scan. Generate candidates with an index: SymSpell deletion map (fast, memory-heavy), a Levenshtein automaton intersected with an FST term dictionary (Lucene), or a trigram index. Cap distance by length (1 for 3-5 chars, 2 for 6+), require the first character, verify with OSA plus early exit, then rank by distance and term frequency (or query-log popularity). Cache results for frequent typos.", he: "לא סורקים. מייצרים מועמדים בעזרת index: מפת מחיקות של SymSpell (מהיר, כבד בזיכרון), Levenshtein automaton שנחתך עם מילון terms ב-FST (כמו ב-Lucene), או trigram index. מגבילים את המרחק לפי אורך (1 ל-3-5 תווים, 2 ל-6 ומעלה), דורשים את התו הראשון, מאמתים עם OSA ו-early exit, ומדרגים לפי מרחק ותדירות ה-term (או פופולריות מה-query log). שומרים ב-cache את התוצאות לשגיאות נפוצות." } },
    { q: { en: "Why does a BK-tree work for edit distance but not for, say, Jaro-Winkler?", he: "למה BK-tree עובד עם edit distance אבל לא, נגיד, עם Jaro-Winkler?" },
      a: { en: "A BK-tree prunes using the triangle inequality: if dist(q, node) = d, any word within k of q must be at distance d±k from the node. Levenshtein is a metric. (OSA strictly isn't: ca→ac→abc costs 2, but ca→abc costs 3. With small k people still use it and accept a rare miss.) Jaro-Winkler is a similarity that does not satisfy the triangle inequality, so pruning could drop real matches.", he: "BK-tree גוזם בעזרת אי-שוויון המשולש: אם dist(q, node) = d, כל מילה במרחק k מ-q חייבת להיות במרחק d±k מה-node. Levenshtein הוא metric. (OSA לא בדיוק: \"ca\" ל-\"ac\" ומשם ל-\"abc\" עולה 2, אבל \"ca\" ישירות ל-\"abc\" עולה 3. עם k קטן משתמשים בו בכל זאת ומקבלים פספוס נדיר.) Jaro-Winkler הוא מדד דמיון שלא מקיים את אי-שוויון המשולש, אז גיזום עלול לזרוק התאמות אמיתיות." } }
  ],
  quiz: [
    { q: { en: "What is the OSA (Damerau) distance between 'postgers' and 'postgres'?", he: "מה מרחק ה-OSA (Damerau) בין 'postgers' ל-'postgres'?" },
      options: [ { en: "0", he: "0" }, { en: "1", he: "1" }, { en: "2", he: "2" }, { en: "3", he: "3" } ], answer: 1,
      explain: { en: "'er' ↔ 're' is one adjacent transposition, which OSA counts as 1. Plain Levenshtein would say 2.", he: "'er' מול 're' זה transposition אחד של תווים סמוכים, ו-OSA סופר אותו כ-1. Levenshtein רגיל היה אומר 2." } },
    { q: { en: "With Elasticsearch fuzziness AUTO, how many edits are allowed for the term 'redis'?", he: "עם fuzziness AUTO ב-Elasticsearch, כמה עריכות מותרות ל-term 'redis'?" },
      options: [ { en: "0", he: "0" }, { en: "1", he: "1" }, { en: "2", he: "2" }, { en: "3", he: "3" } ], answer: 1,
      explain: { en: "AUTO = 0 edits for 1-2 chars, 1 for 3-5, 2 for 6+. 'redis' has 5 characters.", he: "AUTO זה 0 עריכות ל-1-2 תווים, 1 ל-3-5, ו-2 ל-6 ומעלה. ב-'redis' יש 5 תווים." } },
    { q: { en: "Why does SymSpell generate only deletions instead of all edits?", he: "למה SymSpell מייצר רק מחיקות ולא את כל העריכות?" },
      options: [ { en: "Deletions are the most common typo", he: "מחיקות הן שגיאת ההקלדה הכי נפוצה" }, { en: "Deletions are few and alphabet-independent; an insert on one side equals a delete on the other", he: "יש מעט מחיקות והן לא תלויות באלפבית; הוספה בצד אחד שקולה למחיקה בצד השני" }, { en: "Hash maps can't store insertions", he: "Hash map לא יכול לשמור הוספות" }, { en: "It only supports distance 1", he: "הוא תומך רק במרחק 1" } ], answer: 1,
      explain: { en: "'kubernetes' has 10 single deletions vs ~555 variants for all 1-edit operations over 26 letters. Matching deletion sets from both sides covers inserts, deletes and substitutions.", he: "ל-'kubernetes' יש 10 מחיקות בודדות מול כ-555 וריאציות לכל פעולות העריכה האחת על 26 אותיות. התאמה של קבוצות מחיקות משני הצדדים מכסה הוספות, מחיקות והחלפות." } },
    { q: { en: "pg_trgm similarity('postgres','postgras') = 0.5. What does that number measure?", he: "ב-pg_trgm, similarity('postgres','postgras') שווה 0.5. מה המספר הזה מודד?" },
      options: [ { en: "Edit distance divided by length", he: "Edit distance חלקי האורך" }, { en: "Jaccard similarity of the two padded trigram sets (6 shared / 12 total)", he: "Jaccard similarity של שתי קבוצות ה-trigrams המרופדות (6 משותפים מתוך 12)" }, { en: "Cosine similarity of embeddings", he: "Cosine similarity של embeddings" }, { en: "Fraction of matching characters by position", he: "אחוז התווים שתואמים לפי מיקום" } ], answer: 1,
      explain: { en: "pg_trgm compares trigram sets: shared / union. That's why a GIN index on trigrams can accelerate it.", he: "pg_trgm משווה קבוצות trigrams: משותפים חלקי איחוד. בגלל זה GIN index על trigrams יכול להאיץ אותו." } }
  ],
  related: ["db-search-engines", "db-index-kinds", "infra-data-structures", "algo-search-ranking", "algo-similarity-dedup"]
});

// 2. How search engines rank
INFRA.lessons.push({
  id: "algo-search-ranking",
  track: "data",
  order: 61,
  icon: "🔎",
  level: 3,
  minutes: 20,
  title: { en: "How Search Engines Rank", he: "איך מנועי חיפוש מדרגים תוצאות" },
  tldr: {
    en: "Search quality is decided before scoring: the analyzer (tokenize, normalize, stem, handle Hebrew prefixes) must turn the query and the document into the same tokens; then BM25 ranks by rare-term matches with saturation and length normalization, field boosts and typo tolerance add recall, and you only know it works if you measure nDCG, MRR and zero-result rate.",
    he: "איכות החיפוש נקבעת עוד לפני הניקוד: ה-analyzer (פירוק ל-token-ים, נרמול, stemming, טיפול בתחיליות בעברית) חייב להפוך את ה-query ואת המסמך לאותם token-ים; אחר כך BM25 מדרג לפי התאמה של מילים נדירות עם saturation ונרמול אורך, field boosts ו-typo tolerance מוסיפים recall, ואתה יודע שזה עובד רק אם אתה מודד nDCG, MRR ו-zero-result rate."
  },
  intro: {
    en: `<p>You run search for an online shop. A support ticket says: "I searched for headphones and found nothing." You try it yourself. In Hebrew, "אוזניות" (headphones) returns a full page, and "באוזניות" (with headphones) returns zero. The next ticket is the opposite: a search for "redis cache" returns thousands of results, and the useful one is somewhere on page three.</p>
<p>These are two different problems. The first is about <em>matching</em>: the engine never saw the query and the product as the same word. The second is about <em>ranking</em>: it found the right document and put it in the wrong place. In this lesson we follow a query through both. By the end you'll be able to debug an empty results page, compute a BM25 score by hand, and measure whether a change made search better or worse.</p>`,
    he: `<p>אתה אחראי על החיפוש בחנות אונליין. בפנייה לתמיכה כתוב: "חיפשתי אוזניות ולא מצאתי כלום". אתה בודק בעצמך: "אוזניות" מחזיר עמוד מלא, ו-"באוזניות" מחזיר אפס תוצאות. הפנייה הבאה הפוכה: חיפוש של "redis cache" מחזיר אלפי תוצאות, והמועילה מסתתרת אי שם בעמוד השלישי.</p>
<p>אלה שתי בעיות שונות. הראשונה היא בעיה של <em>התאמה</em>: המנוע אף פעם לא ראה ב-query ובמוצר את אותה מילה. השנייה היא בעיה של <em>דירוג</em>: הוא מצא את המסמך הנכון ושם אותו במקום הלא נכון. בשיעור הזה נלווה query דרך שתיהן. בסוף תדע לדבג דף תוצאות ריק, לחשב ציון BM25 ביד, ולמדוד אם שינוי שיפר את החיפוש או קלקל אותו.</p>`
  },
  analogy: {
    en: "A librarian finding books for 'cheap flights to Eilat'. First she normalizes what you said (flight = flights, ignore 'to'). Then she prefers books that mention 'Eilat' — a rare word — over books that mention 'cheap' a hundred times, and a short pamphlet about Eilat flights over a 900-page encyclopedia that mentions Eilat once. A book with Eilat in the title beats one with Eilat on page 400. And if you said 'Eliat', she still knows what you meant.",
    he: "ספרנית שמחפשת ספרים על \"טיסות זולות לאילת\". קודם היא מנרמלת את מה שאמרת (טיסה = טיסות, \"ל\" זו תחילית ולא מילה). אחר כך היא מעדיפה ספרים שמזכירים \"אילת\" — מילה נדירה — על פני ספרים שאומרים \"זול\" מאה פעמים, וחוברת קצרה על טיסות לאילת על פני אנציקלופדיה של 900 עמודים שמזכירה את אילת פעם אחת. ספר עם אילת בכותרת מנצח ספר עם אילת בעמוד 400. ואם אמרת \"אלית\", היא עדיין מבינה למה התכוונת."
  },
  sections: [
    {
      h: { en: "Before any score: turning text into tokens", he: "לפני כל ניקוד: איך טקסט הופך ל-token-ים" },
      body: {
        en: `<p>A search engine keeps an inverted index, a map from each word to the documents that contain it (see <a href="#/lesson/db-search-engines">Search Engines</a>). That map can only match <strong>exact tokens</strong>. If the document was stored under "pod" and the query asks for "Pods", there is no match, and no scoring formula can help.</p>
<p>So the most important part of search runs before any scoring. It's called the <strong>analyzer</strong>, and it is applied in the same way to documents at index time and to the query at search time. In Lucene and Elasticsearch it has three stages:</p>
<ol><li><strong>Char filters</strong> rewrite the raw text: strip HTML, map characters, remove Hebrew niqqud and cantillation marks (Unicode U+0591-U+05C7).</li>
<li><strong>The tokenizer</strong> splits the text into tokens. The <code>standard</code> one uses Unicode word boundaries (UAX #29): "CrashLoopBackOff, pods!" → <code>CrashLoopBackOff</code>, <code>pods</code>.</li>
<li><strong>Token filters</strong> change the tokens: lowercase, ASCII folding (café → cafe), stop words, stemming, synonyms.</li></ol>
<p>Elasticsearch can show you the result. We send four words here. Count how many come back, and look at their <code>position</code>:</p>
<pre>POST _analyze
{ "analyzer": "english", "text": "The Pods are Running" }

{ "tokens": [
    { "token": "pod", "start_offset": 4,  "end_offset": 8,  "type": "&lt;ALPHANUM&gt;", "position": 1 },
    { "token": "run", "start_offset": 13, "end_offset": 20, "type": "&lt;ALPHANUM&gt;", "position": 3 } ] }</pre>
<p>Only two came back. "The" and "are" were removed as stop words, and positions 0 and 2 stay as gaps so that phrase queries remain correct. The Porter stemmer turned "Pods" into "pod" and "Running" into "run".</p>
<p>That last step is <strong>stemming</strong>: chopping suffixes by rules. It is fast and needs no dictionary, but it is sometimes wrong. Porter maps both "university" and "universe" to <code>univers</code> (over-stemming) and leaves "ran" alone (under-stemming). <strong>Lemmatization</strong> uses a dictionary and the part of speech, so it knows that "ran" → "run" and "better" → "good". It is more accurate and slower, and it needs a language model or a lexicon. For full accuracy in Hebrew there is no way around it.</p>
<p><strong>Stop words</strong> ("the", "of", "של", "את") used to be dropped to save space. Modern engines often keep them, because the scoring already makes them nearly worthless, and dropping them breaks queries like "to be or not to be" or the band "The Who".</p>
<p>Normalization can be very small. The search in this app does it in one line, before anything else:</p>
<pre>const normQ = (s) =&gt; String(s).toLowerCase().normalize("NFKD").replace(/[\\u0591-\\u05C7\\u0300-\\u036F]/g, "");
// lowercase + Unicode decomposition + strip Hebrew niqqud and Latin accents: "Café" → "cafe", "שָׁלוֹם" → "שלום"</pre>
<p>After that line, a query with accents or niqqud and a document without them look the same.</p>
<blockquote>⚠️ Production tip: the #1 cause of "search finds nothing" is an analyzer mismatch. The documents were indexed with one analyzer and the queries go through another, or a new index template silently fell back to <code>standard</code>. Debug with <code>POST index/_analyze</code> on both sides before touching the scoring.</blockquote>
<p>In our shop both sides use the same analyzer, and "באוזניות" still finds nothing. So what's special about Hebrew?</p>`,
        he: `<p>מנוע חיפוש מחזיק inverted index, מפה מכל מילה למסמכים שמכילים אותה (ראה <a href="#/lesson/db-search-engines">מנועי חיפוש</a>). המפה הזאת יודעת להתאים רק <strong>token-ים זהים בדיוק</strong>. אם המסמך נשמר תחת "pod" וה-query מבקש "Pods", אין התאמה, ושום נוסחת ניקוד לא תעזור.</p>
<p>לכן החלק הכי חשוב בחיפוש רץ עוד לפני הניקוד. קוראים לו <strong>analyzer</strong>, והוא מופעל באותה צורה על המסמכים בזמן האינדוקס ועל ה-query בזמן החיפוש. ב-Lucene וב-Elasticsearch יש לו שלושה שלבים:</p>
<ol><li><strong>Char filters</strong> משכתבים את הטקסט הגולמי: מסירים HTML, ממפים תווים, מורידים ניקוד וטעמים (Unicode U+0591-U+05C7).</li>
<li><strong>Tokenizer</strong> מפרק את הטקסט ל-token-ים. ה-<code>standard</code> משתמש בגבולות מילים של Unicode (UAX #29): מ-"CrashLoopBackOff, pods!" מתקבלים <code>CrashLoopBackOff</code> ו-<code>pods</code>.</li>
<li><strong>Token filters</strong> משנים את ה-token-ים: אותיות קטנות, ASCII folding (café ← cafe), stop words, stemming, synonyms.</li></ol>
<p>Elasticsearch יכול להראות לך את התוצאה. שולחים כאן ארבע מילים. ספור כמה חוזרות, והסתכל על ה-<code>position</code> שלהן:</p>
<pre>POST _analyze
{ "analyzer": "english", "text": "The Pods are Running" }

{ "tokens": [
    { "token": "pod", "start_offset": 4,  "end_offset": 8,  "type": "&lt;ALPHANUM&gt;", "position": 1 },
    { "token": "run", "start_offset": 13, "end_offset": 20, "type": "&lt;ALPHANUM&gt;", "position": 3 } ] }</pre>
<p>חזרו רק שתיים. "The" ו-"are" הוסרו כ-stop words, והמיקומים 0 ו-2 נשארים כרווחים כדי ש-phrase queries ימשיכו להיות נכונים. ה-Porter stemmer הפך את "Pods" ל-"pod" ואת "Running" ל-"run".</p>
<p>השלב האחרון הזה הוא <strong>stemming</strong>: חיתוך סיומות לפי חוקים. הוא מהיר ולא צריך מילון, אבל לפעמים טועה. Porter ממפה גם את "university" וגם את "universe" ל-<code>univers</code> (over-stemming), ומשאיר את "ran" כמו שהוא (under-stemming). לעומתו, <strong>lemmatization</strong> משתמש במילון ובחלק הדיבר, ולכן יודע ש-"ran" הוא "run" וש-"better" הוא "good". הוא מדויק יותר ואיטי יותר, וצריך מודל שפה או לקסיקון. בעברית, מי שרוצה דיוק מלא לא יכול לוותר עליו.</p>
<p><strong>Stop words</strong> ("the", "of", "של", "את") הוסרו פעם כדי לחסוך מקום. מנועים מודרניים לרוב משאירים אותן, כי הניקוד ממילא הופך אותן לכמעט חסרות משקל, וההסרה שוברת queries כמו "to be or not to be" או את שם הלהקה "The Who".</p>
<p>נרמול יכול להיות קטן מאוד. החיפוש באפליקציה הזאת עושה אותו בשורה אחת, לפני כל דבר אחר:</p>
<pre>const normQ = (s) =&gt; String(s).toLowerCase().normalize("NFKD").replace(/[\\u0591-\\u05C7\\u0300-\\u036F]/g, "");
// lowercase + Unicode decomposition + strip Hebrew niqqud and Latin accents: "Café" → "cafe", "שָׁלוֹם" → "שלום"</pre>
<p>אחרי השורה הזאת, query עם ניקוד או עם סימני הטעמה ומסמך בלעדיהם נראים אותו דבר.</p>
<blockquote>⚠️ Production tip: הסיבה מספר 1 ל"החיפוש לא מוצא כלום" היא חוסר התאמה ב-analyzer. המסמכים אונדקסו עם analyzer אחד וה-queries עוברים analyzer אחר, או ש-index template חדש חזר בשקט ל-<code>standard</code>. לפני שאתה נוגע בניקוד, דבג עם <code>POST index/_analyze</code> על שני הצדדים.</blockquote>
<p>בחנות שלנו שני הצדדים משתמשים באותו analyzer, ו-"באוזניות" עדיין לא מוצא כלום. אז מה מיוחד בעברית?</p>`
      }
    },
    {
      h: { en: "Why \"with headphones\" finds nothing in Hebrew", he: "למה \"באוזניות\" לא מוצא \"אוזניות\"" },
      body: {
        en: `<p>In Hebrew, small words such as "in", "the" and "and" are not separate words. They are single letters glued to the front of the next word. A search engine built around English doesn't know that, and this is the first of three difficulties.</p>
<ul><li><strong>Prefix letters.</strong> ו, ה, ב, ל, מ, ש, כ attach directly and stack: "וכשבבית" = ו + כש + ב + בית ("and when in the house"). With the <code>standard</code> analyzer, "באוזניות", "האוזניות" and "לאוזניות" are three different tokens, and none equals the "אוזניות" in the product title. Stripping the prefix is ambiguous too: "מדבר" is "desert", "speaks" or מ + דבר ("from a thing"); "בצל" is "onion" or ב + צל ("in the shade"); "שמן" is "oil" or ש + מן.</li>
<li><strong>No vowels.</strong> "ספר" can be book, barber, counted or border. A morphological analyzer has to guess from the context, so it returns several candidate lemmas per word.</li>
<li><strong>Final letters and spelling variants.</strong> ך ם ן ף ץ are the same letters as כ מ נ פ צ at the end of a word, and "ספרים" leads to "ספר" only if you know that. Many words also have a full and a short spelling: "תוכנית" / "תכנית", "אוזניות" / "אזניות".</li></ul>
<p>Elasticsearch ships no Hebrew analyzer, so you have to choose something. These are the practical options, from the cheapest to the most accurate. In the first one, the comment at the end of the sample shows what each word becomes:</p>
<ol><li><strong>Index-time prefix expansion</strong> with the built-in <code>pattern_capture</code> filter. It emits the original token plus versions with 1-2 prefix letters removed, at the same position. It's cheap and needs no plugin, but it adds noise ("מטען", a charger, also indexes "טען"), so keep the original in a separately boosted field.
<pre>"filter": {
  "he_prefixes": {
    "type": "pattern_capture",
    "preserve_original": true,
    "patterns": ["^[ובהלמשכ](..+)$", "^[ובהלמשכ]{2}(..+)$"]
  }
}
// "באוזניות" → [באוזניות, אוזניות]   "ובבית" → [ובבית, בבית, בית]</pre></li>
<li><strong>N-grams</strong> (e.g. 3-grams) don't depend on the language and handle both prefixes and spelling variants. In return the index grows 3-5× and the ranking gets fuzzier.</li>
<li><strong>A morphological analyzer</strong> returns real lemmas. The known open one is HebMorph for Lucene/Elasticsearch, based on the Hspell lexicon (AGPL or commercial license). It has the best precision and needs more operational work: its public Elasticsearch plugin repository was last updated in 2019, so check first that you can get a build for your version.</li></ol>
<blockquote>💡 Real world: the search box in this app uses the cheapest trick, at query time. If a Hebrew term starts with one of הבלומשכו and has 3+ letters, it also tries the term without the first letter, with a small penalty (score ÷ 1.2). So "בקאש" finds lessons about "קאש", and an exact match still scores higher.</blockquote>
<p>With the first option in place, "באוזניות" finds the headphones and the first ticket is closed. The second ticket is about order: thousands of documents match, so which one goes on top?</p>`,
        he: `<p>עבור מנוע חיפוש שנבנה סביב אנגלית, מילה היא מה שנמצא בין שני רווחים. בעברית זה לא מספיק, משלוש סיבות.</p>
<ul><li><strong>אותיות השימוש נדבקות למילה.</strong> ו, ה, ב, ל, מ, ש, כ נצמדות ישירות ונערמות: "וכשבבית" = ו + כש + ב + בית. עם ה-analyzer בשם <code>standard</code>, המילים "באוזניות", "האוזניות" ו-"לאוזניות" הן שלושה token-ים שונים, ואף אחד מהם לא שווה ל-"אוזניות" שבכותרת המוצר. גם ההסרה דו-משמעית: "מדבר" זה מקום שומם, מְדַבֵּר, או מ + דבר; "בצל" זה ירק או ב + צל; "שמן" זה שמן או ש + מן.</li>
<li><strong>אין תנועות.</strong> "ספר" יכול להיות ספר, סַפָּר, סָפַר או סְפָר. analyzer מורפולוגי צריך לנחש מההקשר, ולכן הוא מחזיר כמה lemmas אפשריים לכל מילה.</li>
<li><strong>אותיות סופיות וכתיב.</strong> ך ם ן ף ץ הן אותן אותיות כמו כ מ נ פ צ בסוף מילה, ו-"ספרים" מוביל ל-"ספר" רק אם יודעים את זה. להרבה מילים יש גם כתיב מלא וכתיב חסר: "תוכנית" / "תכנית", "אוזניות" / "אזניות".</li></ul>
<p>ל-Elasticsearch אין analyzer מובנה לעברית, אז צריך לבחור משהו. אלה האפשרויות המעשיות, מהזולה למדויקת. בראשונה, ההערה בסוף הדוגמה מראה למה הופכת כל מילה:</p>
<ol><li><strong>הרחבת תחיליות בזמן האינדוקס</strong> עם ה-filter המובנה <code>pattern_capture</code>. הוא פולט את ה-token המקורי, ועוד גרסאות בלי אות שימוש אחת או שתיים, באותו מיקום. זה זול ולא דורש plugin, אבל מוסיף רעש ("מטען" מאנדקס גם את "טען"), ולכן שומרים את המקור בשדה נפרד עם boost.
<pre>"filter": {
  "he_prefixes": {
    "type": "pattern_capture",
    "preserve_original": true,
    "patterns": ["^[ובהלמשכ](..+)$", "^[ובהלמשכ]{2}(..+)$"]
  }
}
// "באוזניות" → [באוזניות, אוזניות]   "ובבית" → [ובבית, בבית, בית]</pre></li>
<li><strong>N-grams</strong> (למשל 3-grams) לא תלויים בשפה, ומטפלים גם בתחיליות וגם בווריאציות כתיב. בתמורה ה-index גדל פי 3 עד 5, והדירוג נהיה פחות חד.</li>
<li><strong>Analyzer מורפולוגי</strong> מחזיר lemmas אמיתיים. המוכר בקוד פתוח הוא HebMorph ל-Lucene ול-Elasticsearch, שמבוסס על הלקסיקון של Hspell (רישיון AGPL או מסחרי). הדיוק שלו הכי טוב, והוא דורש יותר עבודה תפעולית: ה-repo הציבורי של ה-plugin ל-Elasticsearch עודכן לאחרונה ב-2019, אז בדוק קודם שאתה יכול להשיג build לגרסה שלך.</li></ol>
<blockquote>💡 Real world: תיבת החיפוש של האפליקציה הזאת משתמשת בטריק הכי זול, בזמן ה-query. אם term בעברית מתחיל באחת מ-הבלומשכו ויש בו 3 אותיות או יותר, היא מנסה גם את ה-term בלי האות הראשונה, עם קנס קטן (הציון מחולק ב-1.2). כך "בקאש" מוצא שיעורים על "קאש", והתאמה מדויקת עדיין מקבלת ציון גבוה יותר.</blockquote>
<p>עם האפשרות הראשונה, "באוזניות" מוצא את האוזניות והפנייה הראשונה נסגרת. הפנייה השנייה היא על סדר: אלפי מסמכים מתאימים, אז מי מהם יופיע למעלה?</p>`
      }
    },
    {
      h: { en: "Which result comes first? BM25, computed by hand", he: "מי יופיע ראשון? BM25, בחישוב ידני" },
      body: {
        en: `<p>The oldest good answer is <strong>TF-IDF</strong>. A term matters more if it appears often in this document (TF, term frequency) and rarely in the whole corpus (IDF = log(N / df)). So "redis" says more about a document than "the".</p>
<p>It has two weaknesses. TF grows linearly, so 50 mentions give 50× the score and keyword stuffing wins. And long documents win just by being long. <strong>BM25</strong> (Okapi, 1994; Lucene's default since 6.0) fixes both. In the formula, look for the two knobs, <code>k1</code> and <code>b</code>:</p>
<pre>score(D, Q) = Σ over q in Q   IDF(q) · f(q,D) · (k1 + 1) / ( f(q,D) + k1 · (1 − b + b · |D| / avgdl) )

IDF(q) = ln( 1 + (N − n(q) + 0.5) / (n(q) + 0.5) )      # Lucene's variant, never negative
f(q,D) = term frequency in D     |D| = doc length in tokens     avgdl = average doc length</pre>
<p><strong>k1 = 1.2</strong> controls <strong>TF saturation</strong>, how fast repeated mentions stop helping. With b = 0 the TF part is f·2.2 / (f + 1.2): 1 occurrence gives 1.0, 2 give 1.375, 3 give 1.571, 5 give 1.774, 10 give 1.964, and it never passes 2.2. The 10th mention adds almost nothing.</p>
<p><strong>b = 0.75</strong> controls <strong>length normalization</strong>. With b = 0 the length is ignored, and with b = 1 it is fully normalized. Short fields such as titles often do better with a lower b.</p>
<p>Now a real calculation: 4 documents, the query <code>redis cache</code>, N = 4 and avgdl = (3+6+4+3)/4 = 4. Before you look at the totals, guess: d2 mentions redis three times, so does it win?</p>
<pre>d1  "redis cache eviction"                          |D|=3
d2  "redis cluster redis sentinel redis failover"   |D|=6
d3  "postgres cache tuning guide"                   |D|=4
d4  "cdn cache headers"                             |D|=3

IDF(redis): n=2 → ln(1 + 2.5/2.5) = 0.693        IDF(cache): n=3 → ln(1 + 1.5/3.5) = 0.357

        redis                 cache                 total
d1  f=1 → 0.772           f=1 → 0.397              1.169   ← both terms, short doc
d2  f=3 → 0.984           f=0                      0.984   ← 3× redis, but saturated + long
d4  —                     f=1 → 0.397              0.397
d3  —                     f=1 → 0.357              0.357   ← longer than d4, same f

d1 redis: 0.693 · 1·2.2 / (1 + 1.2·(0.25 + 0.75·3/4)) = 0.693 · 2.2/1.975 = 0.772</pre>
<p>It doesn't. d1 mentions each word once, and it wins because it has <em>both</em> words and is short. The three mentions in d2 were worth only 0.984 instead of 0.772. d4 beats d3 with the same single match, only because it is shorter.</p>
<p>The same calculation in Python, if you want to change k1 and b and watch the order move:</p>
<pre>import math
from collections import Counter

def bm25(query, docs, k1=1.2, b=0.75):
    N = len(docs)
    avgdl = sum(len(d) for d in docs) / N
    df = Counter(t for d in docs for t in set(d))
    scores = []
    for d in docs:
        tf, s = Counter(d), 0.0
        for t in query:
            if t not in tf:
                continue
            idf = math.log(1 + (N - df[t] + 0.5) / (df[t] + 0.5))   # Lucene's IDF (never negative)
            norm = k1 * (1 - b + b * len(d) / avgdl)
            s += idf * tf[t] * (k1 + 1) / (tf[t] + norm)
        scores.append(round(s, 3))
    return scores

docs = [d.split() for d in ["redis cache eviction",
                            "redis cluster redis sentinel redis failover",
                            "postgres cache tuning guide",
                            "cdn cache headers"]]
print(bm25(["redis", "cache"], docs))   # [1.169, 0.984, 0.357, 0.397]</pre>
<p>The output is in document order, d1 to d4, and it matches the table.</p>
<p>One thing is missing: a match in the title should count more than one in the body. BM25 runs on each field separately, so you give each field a weight. This is called <strong>field boosting</strong>:</p>
<pre>{ "query": { "multi_match": {
    "query": "redis cache",
    "fields": ["title^3", "tags^2", "body"],     // title match worth 3x
    "type": "best_fields", "tie_breaker": 0.3 } } }</pre>
<p>This app does the same by hand. A hit in the title, summary or tags scores 10 and a hit only in the body scores 2. A word in the visible title adds 8, and 10 more if it is a whole word there. The start of a word adds 2 and a whole-word match adds 4. The sum is divided by (1 + penalty) for prefix-stripped, plural or fuzzy matches.</p>
<blockquote>⚠️ Production tip: BM25 scores are relative to the statistics of one shard. With few documents per shard, IDF differs between shards and identical docs get different scores. Use fewer shards for small indexes, or <code>search_type=dfs_query_then_fetch</code> when debugging relevance.</blockquote>
<p>So far we assumed that people type whole, correct words. They rarely do.</p>`,
        he: `<p>התשובה הטובה הוותיקה ביותר היא <strong>TF-IDF</strong>. מילה חשובה יותר אם היא מופיעה הרבה במסמך הזה (TF, term frequency) ומעט בכל הקורפוס (IDF = log(N / df)). לכן "redis" אומר על מסמך יותר מאשר "the".</p>
<p>יש לה שתי חולשות. TF גדל לינארית, אז 50 אזכורים נותנים פי 50 בציון ו-keyword stuffing מנצח. ומסמכים ארוכים מנצחים רק כי הם ארוכים. <strong>BM25</strong> (Okapi, 1994; ברירת המחדל של Lucene מגרסה 6.0) מתקן את שתיהן. חפש בנוסחה את שני הכפתורים, <code>k1</code> ו-<code>b</code>:</p>
<pre>score(D, Q) = Σ over q in Q   IDF(q) · f(q,D) · (k1 + 1) / ( f(q,D) + k1 · (1 − b + b · |D| / avgdl) )

IDF(q) = ln( 1 + (N − n(q) + 0.5) / (n(q) + 0.5) )      # Lucene's variant, never negative
f(q,D) = term frequency in D     |D| = doc length in tokens     avgdl = average doc length</pre>
<p><strong>k1 = 1.2</strong> שולט ב-<strong>TF saturation</strong>, כלומר כמה מהר אזכורים חוזרים מפסיקים לעזור. עם b = 0 החלק של ה-TF הוא f·2.2 / (f + 1.2): מופע אחד נותן 1.0, שניים נותנים 1.375, שלושה 1.571, חמישה 1.774, עשרה 1.964, ולעולם לא עוברים את 2.2. האזכור העשירי כמעט לא מוסיף.</p>
<p><strong>b = 0.75</strong> שולט ב-<strong>נרמול אורך</strong>. עם b = 0 מתעלמים מהאורך, ועם b = 1 מנרמלים לגמרי. שדות קצרים כמו כותרות עובדים לרוב טוב יותר עם b נמוך יותר.</p>
<p>עכשיו חישוב אמיתי: 4 מסמכים, query של <code>redis cache</code>, N = 4 ו-avgdl = (3+6+4+3)/4 = 4. לפני שאתה מסתכל על הסכומים, נחש: d2 מזכיר את redis שלוש פעמים, אז הוא מנצח?</p>
<pre>d1  "redis cache eviction"                          |D|=3
d2  "redis cluster redis sentinel redis failover"   |D|=6
d3  "postgres cache tuning guide"                   |D|=4
d4  "cdn cache headers"                             |D|=3

IDF(redis): n=2 → ln(1 + 2.5/2.5) = 0.693        IDF(cache): n=3 → ln(1 + 1.5/3.5) = 0.357

        redis                 cache                 total
d1  f=1 → 0.772           f=1 → 0.397              1.169   ← both terms, short doc
d2  f=3 → 0.984           f=0                      0.984   ← 3× redis, but saturated + long
d4  —                     f=1 → 0.397              0.397
d3  —                     f=1 → 0.357              0.357   ← longer than d4, same f

d1 redis: 0.693 · 1·2.2 / (1 + 1.2·(0.25 + 0.75·3/4)) = 0.693 · 2.2/1.975 = 0.772</pre>
<p>לא. d1 מזכיר כל מילה פעם אחת, והוא מנצח כי יש בו את <em>שתי</em> המילים והוא קצר. שלושת האזכורים ב-d2 היו שווים רק 0.984 במקום 0.772. ו-d4 עוקף את d3 עם אותה התאמה בודדת, רק כי הוא קצר יותר.</p>
<p>אותו חישוב ב-Python, אם אתה רוצה לשנות את k1 ואת b ולראות איך הסדר זז:</p>
<pre>import math
from collections import Counter

def bm25(query, docs, k1=1.2, b=0.75):
    N = len(docs)
    avgdl = sum(len(d) for d in docs) / N
    df = Counter(t for d in docs for t in set(d))
    scores = []
    for d in docs:
        tf, s = Counter(d), 0.0
        for t in query:
            if t not in tf:
                continue
            idf = math.log(1 + (N - df[t] + 0.5) / (df[t] + 0.5))   # Lucene's IDF (never negative)
            norm = k1 * (1 - b + b * len(d) / avgdl)
            s += idf * tf[t] * (k1 + 1) / (tf[t] + norm)
        scores.append(round(s, 3))
    return scores

docs = [d.split() for d in ["redis cache eviction",
                            "redis cluster redis sentinel redis failover",
                            "postgres cache tuning guide",
                            "cdn cache headers"]]
print(bm25(["redis", "cache"], docs))   # [1.169, 0.984, 0.357, 0.397]</pre>
<p>הפלט הוא לפי סדר המסמכים, מ-d1 עד d4, והוא זהה לטבלה.</p>
<p>דבר אחד חסר: התאמה בכותרת צריכה לשקול יותר מהתאמה בגוף הטקסט. BM25 רץ על כל שדה בנפרד, ולכן נותנים לכל שדה משקל. זה נקרא <strong>field boosting</strong>:</p>
<pre>{ "query": { "multi_match": {
    "query": "redis cache",
    "fields": ["title^3", "tags^2", "body"],     // title match worth 3x
    "type": "best_fields", "tie_breaker": 0.3 } } }</pre>
<p>האפליקציה הזאת עושה את אותו הדבר ידנית. פגיעה בכותרת, בתקציר או בתגיות שווה 10, ופגיעה רק בגוף שווה 2. מילה שמופיעה בכותרת הגלויה מוסיפה 8, ועוד 10 אם היא מילה שלמה שם. תחילת מילה מוסיפה 2, והתאמה של מילה שלמה מוסיפה 4. את הסכום מחלקים ב-(1 + קנס) עבור התאמות דרך הסרת תחילית, הסרת s של רבים או fuzzy.</p>
<blockquote>⚠️ Production tip: ציוני BM25 יחסיים לסטטיסטיקה של shard אחד. כשיש מעט מסמכים בכל shard, ה-IDF שונה בין shards ומסמכים זהים מקבלים ציונים שונים. השתמש בפחות shards ל-indexes קטנים, או ב-<code>search_type=dfs_query_then_fetch</code> כשאתה מדבג relevance.</blockquote>
<p>עד עכשיו הנחנו שאנשים מקלידים מילים שלמות ונכונות. זה קורה לעיתים רחוקות.</p>`
      }
    },
    {
      h: { en: "What people really type: half words, typos, the wrong keyboard", he: "מה שאנשים באמת מקלידים: חצאי מילים, שגיאות ומקלדת בשפה הלא נכונה" },
      body: {
        en: `<p>Start with half words. <strong>Autocomplete</strong> has to answer within ~50 ms on every keystroke, so it needs a structure that is built for prefixes. There are three:</p>
<ul><li><strong>Trie</strong>: one node per character. All the words under "kub" are found in O(prefix length), and the top-k are picked by a popularity stored at each node. It's great in memory and a poor fit for a distributed inverted index.</li>
<li><strong>Edge n-grams</strong> at index time: "kube" is indexed as <code>ku, kub, kube</code> (min_gram 2). Prefix search becomes an exact term match, which is fast, but the index grows several times. You must also use a <em>different</em> search analyzer, so that the query itself isn't cut into n-grams. Elasticsearch's <code>search_as_you_type</code> field type sets this up for you.</li>
<li><strong>FST</strong> (finite state transducer): a trie that also shares suffixes and stores a weight per word. Lucene's term dictionary and the <code>completion</code> suggester keep it in memory: millions of suggestions in tens of MB, with prefix lookups in microseconds.</li></ul>
<p>Next, different words for the same thing. <strong>Synonyms</strong> connect "k8s" ↔ "kubernetes" and "pg" ↔ "postgres". Apply them at <strong>query time</strong> with <code>synonym_graph</code>: synonyms of several words such as "load balancer" ↔ "lb" work, and you update the list with a reload. Index-time synonyms make the query faster, but every change needs a full reindex.</p>
<p>Then typos. <strong>Typo tolerance</strong> is fuzzy matching at query time (see <a href="#/lesson/algo-edit-distance">Fuzzy Matching &amp; Edit Distance</a>). <strong>"Did you mean"</strong> is a separate step. For a term that isn't in the vocabulary, or returns few hits, generate candidates within distance 1-2 and pick the best by <strong>distance first, frequency second</strong>. This is the noisy-channel idea: P(correction) × P(typo | correction). Query logs beat corpus frequency here, because what other users searched successfully is the best hint. Elasticsearch has the <code>term</code> and <code>phrase</code> suggesters for this.</p>
<p>The last one is a very Israeli bug: the <strong>wrong keyboard layout</strong>. You meant "pod", the keyboard was on Hebrew, and you typed <code>פםג</code>. No edit distance will fix that, because every character is different. You need a map of key positions (q→/, w→', e→ק, r→ר, …). With it, "redis" and <code>רקגןד</code> are the same keys, and so are "kubernetes" and <code>לונקרמקאקד</code>.</p>
<p><strong>The search box in this app</strong> uses most of these together. Read the penalties: the further a form is from what you typed, the more it costs.</p>
<pre>for each query term, candidate forms with a penalty:
  exact token / substring                      penalty 0
  synonyms (k8s ↔ kubernetes, דוקר ↔ docker)    0
  Hebrew prefix letter stripped ("בקאש"→"קאש")   0.2
  English plural stripped ("pods"→"pod")        0.2
  fuzzy (OSA ≤ 1 or 2, only if the exact term is unknown)   = edit distance
score per doc = Σ best( (10 in title/summary/tags | 2 in body) + 8 if in visible title + 10 if a whole word there
                        + 2 if at word start + 4 if a whole word ) / (1 + penalty)
if (almost) nothing matched: swap keyboard layout (פםג → pod) and search again → "⌨ Looks like the wrong keyboard layout"
if a term matched only via fuzzy: "🔤 Did you mean: kubernetes"</pre>
<p>The expensive steps, fuzzy matching and the layout swap, run only when the simple ones didn't find the word.</p>
<blockquote>💡 Real world: show the correction instead of silently replacing the query ("Showing results for X. Search instead for Y"). Users trust it, and a click on the "instead" link is a free label that tells you when your speller was wrong.</blockquote>
<p>By now we have a lot of knobs: boosts, synonyms, k1, b, edit distances. How do you know that turning one of them helped?</p>`,
        he: `<p>נתחיל מחצאי מילים. <strong>Autocomplete</strong> צריך לענות בתוך כ-50ms על כל הקשה, ולכן הוא צריך מבנה שנבנה ל-prefixes. יש שלושה:</p>
<ul><li><strong>Trie</strong>: node לכל תו. את כל המילים שמתחת ל-"kub" מוצאים ב-O(אורך ה-prefix), ואת ה-top-k בוחרים לפי פופולריות שנשמרת בכל node. הוא מצוין בזיכרון, ולא מתאים ל-inverted index מבוזר.</li>
<li><strong>Edge n-grams</strong> בזמן האינדוקס: "kube" מאונדקס כ-<code>ku, kub, kube</code> (עם min_gram 2). חיפוש prefix הופך להתאמת term מדויקת, וזה מהיר, אבל ה-index גדל פי כמה. חייבים גם search analyzer <em>אחר</em>, כדי שה-query עצמו לא ייחתך ל-n-grams. שדה מסוג <code>search_as_you_type</code> ב-Elasticsearch מגדיר את זה בשבילך.</li>
<li><strong>FST</strong> (finite state transducer): trie שגם משתף סיומות ושומר משקל לכל מילה. מילון ה-terms של Lucene וה-suggester בשם <code>completion</code> מחזיקים אותו בזיכרון: מיליוני הצעות בעשרות MB, ו-prefix lookup במיקרו-שניות.</li></ul>
<p>אחר כך, מילים שונות לאותו דבר. <strong>Synonyms</strong> מחברים את "k8s" ל-"kubernetes" ואת "pg" ל-"postgres". הפעל אותם <strong>בזמן ה-query</strong> עם <code>synonym_graph</code>: גם צירופים של כמה מילים, כמו "load balancer" ו-"lb", עובדים, ואת הרשימה מעדכנים עם reload. עם synonyms בזמן האינדוקס ה-query מהיר יותר, אבל כל שינוי דורש reindex מלא.</p>
<p>עכשיו שגיאות הקלדה. <strong>Typo tolerance</strong> הוא fuzzy matching בזמן ה-query (ראה <a href="#/lesson/algo-edit-distance">Fuzzy matching ו-edit distance</a>). <strong>"האם התכוונת ל"</strong> הוא שלב נפרד. ל-term שלא נמצא באוצר המילים, או שמחזיר מעט תוצאות, מייצרים מועמדים במרחק 1 או 2 ובוחרים את הטוב ביותר <strong>קודם לפי מרחק, ואז לפי תדירות</strong>. זה הרעיון של noisy channel: P(תיקון) × P(שגיאה | תיקון). כאן query logs עדיפים על תדירות בקורפוס, כי מה שמשתמשים אחרים חיפשו בהצלחה הוא הרמז הכי טוב. ב-Elasticsearch יש לזה את ה-suggesters בשם <code>term</code> ו-<code>phrase</code>.</p>
<p>האחרון הוא באג ישראלי מאוד: <strong>מקלדת בשפה הלא נכונה</strong>. התכוונת ל-"pod", המקלדת הייתה על עברית, והקלדת <code>פםג</code>. שום edit distance לא יתקן את זה, כי כל התווים שונים. צריך מפה של מיקומי מקשים (q←/, w←', e←ק, r←ר, …). לפי המפה, "redis" ו-<code>רקגןד</code> הם אותם מקשים, וכך גם "kubernetes" ו-<code>לונקרמקאקד</code>.</p>
<p><strong>תיבת החיפוש של האפליקציה הזאת</strong> משלבת את רוב הדברים האלה. קרא את הקנסות (penalty): ככל שהצורה רחוקה יותר ממה שהקלדת, היא עולה יותר.</p>
<pre>for each query term, candidate forms with a penalty:
  exact token / substring                      penalty 0
  synonyms (k8s ↔ kubernetes, דוקר ↔ docker)    0
  Hebrew prefix letter stripped ("בקאש"→"קאש")   0.2
  English plural stripped ("pods"→"pod")        0.2
  fuzzy (OSA ≤ 1 or 2, only if the exact term is unknown)   = edit distance
score per doc = Σ best( (10 in title/summary/tags | 2 in body) + 8 if in visible title + 10 if a whole word there
                        + 2 if at word start + 4 if a whole word ) / (1 + penalty)
if (almost) nothing matched: swap keyboard layout (פםג → pod) and search again → "⌨ Looks like the wrong keyboard layout"
if a term matched only via fuzzy: "🔤 Did you mean: kubernetes"</pre>
<p>השלבים היקרים, fuzzy matching והחלפת פריסת המקלדת, רצים רק כשהפשוטים לא מצאו את המילה.</p>
<blockquote>💡 Real world: הצג את התיקון במקום להחליף את ה-query בשקט ("מציג תוצאות עבור X. לחפש במקום זאת Y"). משתמשים סומכים על זה, וקליק על הקישור "במקום זאת" הוא label בחינם שמגלה לך מתי ה-speller טעה.</blockquote>
<p>כבר יש לנו הרבה כפתורים: boosts, synonyms, k1, b, מרחקי עריכה. איך יודעים שסיבוב של אחד מהם עזר?</p>`
      }
    },
    {
      h: { en: "Adding meaning, and measuring whether it helped", he: "להוסיף משמעות, ולמדוד אם זה עזר" },
      body: {
        en: `<p>There is one more knob, and it's the biggest. BM25 is great at exact identifiers ("OOMKilled", "ERR_SSL_PROTOCOL_ERROR", SKUs) and terrible at meaning: "my pod keeps restarting" shares no word with "CrashLoopBackOff". Vector search (see <a href="#/lesson/db-vector">Vector Databases &amp; Embeddings</a>) is the opposite. <strong>Hybrid search</strong> runs both and merges the two lists.</p>
<p>The scores of the two can't be compared, so the usual merge is <strong>Reciprocal Rank Fusion</strong>, which looks only at the position in each list. Compare the two documents at the bottom:</p>
<pre>RRF(d) = Σ over result lists   1 / (60 + rank(d))

doc ranked #1 by BM25 and #4 by vectors:  1/61 + 1/64 = 0.01639 + 0.01563 = 0.0320
doc ranked #2 by BM25 only:               1/62        = 0.0161</pre>
<p>A document that both lists like, even at #1 and #4, gets about double the score of one that is #2 in a single list. Agreement wins.</p>
<p>Now to the measuring. Build a judged set: 100-500 real queries, each with relevant docs graded from 0 (irrelevant) to 3 (perfect). Then choose the metric by the question in the last column:</p>
<table><tr><th>Metric</th><th>Formula</th><th>Example</th><th>Answers</th></tr>
<tr><td>Precision@k</td><td>relevant in top k / k</td><td>6 of top 10 relevant → 0.6</td><td>Is the first page clean?</td></tr>
<tr><td>Recall</td><td>relevant found / all relevant</td><td>6 found of 8 that exist → 0.75</td><td>Did we miss things? (critical for logs, legal, security)</td></tr>
<tr><td>MRR</td><td>mean of 1 / rank of first relevant</td><td>ranks 1, 3, none → (1 + 0.333 + 0) / 3 = 0.444</td><td>Navigational search: "find THE page"</td></tr>
<tr><td>nDCG@k</td><td>DCG / ideal DCG, DCG = Σ (2^rel − 1) / log2(i + 1)</td><td>see below</td><td>Graded relevance with position discount — the standard offline metric</td></tr></table>
<p>nDCG is the only one that needs a worked example. Each result earns points by its grade, and the points shrink as you go down the list. Then you divide by the best possible order:</p>
<pre>results with relevance [3, 2, 0, 1]:
DCG  = 7/log2(2) + 3/log2(3) + 0/log2(4) + 1/log2(5) = 7 + 1.893 + 0 + 0.431 = 9.323
ideal order [3, 2, 1, 0]:
IDCG = 7 + 1.893 + 1/log2(4) + 0               = 7 + 1.893 + 0.5         = 9.393
nDCG = 9.323 / 9.393 = 0.993          (if the best doc were at position 2: [0,3,2,1] → 0.676)</pre>
<p>Swapping the last two results cost almost nothing (0.993). Pushing the best document from first place to second would cost a third of the score (0.676). That is what you want from a metric, since people look mostly at the top.</p>
<p>That was offline. <strong>Online</strong>, the click logs give you more signals: CTR on the first result, query reformulation rate (the user searches again within 30 s) and abandonment. The cheapest alarm you can build is the <strong>zero-result rate</strong>; healthy e-commerce search is around 2-5%.</p>
<p>Be careful with clicks, because they are biased by position: people click #1 because it's #1. So compare rankers with A/B tests, or with <strong>interleaving</strong>: mix the results of rankers A and B in one list and see which side gets the clicks.</p>
<blockquote>⚠️ Production tip: keep the judged query set in the repo and run it in CI against every analyzer, synonym or boost change. A synonym that fixes one query routinely breaks five others, and nDCG on 300 queries catches it before users do. Elasticsearch has a <code>_rank_eval</code> API that computes precision, MRR and DCG for exactly this.</blockquote>
<p>Back to our two tickets. "Found nothing" is a question about tokens: run <code>_analyze</code> on both sides. "Found it on page three" is a question about scores: check the field boosts and BM25, then prove the fix with nDCG. If you ask only one thing about a search problem, ask which of the two it is. To go deeper into the semantic half, continue to <a href="#/lesson/ai-rag-deep">RAG in depth</a>.</p>`,
        he: `<p>יש עוד כפתור אחד, והוא הגדול מכולם. BM25 מצוין במזהים מדויקים ("OOMKilled", "ERR_SSL_PROTOCOL_ERROR", מק״טים) וגרוע במשמעות: למשפט "ה-Pod שלי כל הזמן עושה restart" אין אף מילה משותפת עם "CrashLoopBackOff". Vector search (ראה <a href="#/lesson/db-vector">Vector Databases ו-Embeddings</a>) הוא ההפך. <strong>Hybrid search</strong> מריץ את שניהם וממזג את שתי הרשימות.</p>
<p>אי אפשר להשוות בין הציונים של השניים, ולכן המיזוג המקובל הוא <strong>Reciprocal Rank Fusion</strong>, שמסתכל רק על המיקום בכל רשימה. השווה את שני המסמכים שבסוף:</p>
<pre>RRF(d) = Σ over result lists   1 / (60 + rank(d))

doc ranked #1 by BM25 and #4 by vectors:  1/61 + 1/64 = 0.01639 + 0.01563 = 0.0320
doc ranked #2 by BM25 only:               1/62        = 0.0161</pre>
<p>מסמך ששתי הרשימות אוהבות, אפילו במקום הראשון באחת וברביעי בשנייה, מקבל בערך פי שניים ממסמך שנמצא במקום השני ברשימה אחת בלבד. ההסכמה מנצחת.</p>
<p>ועכשיו למדידה. בנה סט שיפוט: 100 עד 500 queries אמיתיים, ולכל אחד מסמכים עם ציון רלוונטיות מ-0 (לא רלוונטי) עד 3 (מושלם). אחר כך בחר את המדד לפי השאלה שבעמודה האחרונה:</p>
<table><tr><th>מדד</th><th>נוסחה</th><th>דוגמה</th><th>עונה על</th></tr>
<tr><td>Precision@k</td><td>רלוונטיים ב-top k חלקי k</td><td>6 מתוך 10 הראשונים רלוונטיים ← 0.6</td><td>האם העמוד הראשון נקי?</td></tr>
<tr><td>Recall</td><td>רלוונטיים שנמצאו חלקי כל הרלוונטיים</td><td>נמצאו 6 מתוך 8 שקיימים ← 0.75</td><td>פספסנו משהו? (קריטי ללוגים, משפטי, אבטחה)</td></tr>
<tr><td>MRR</td><td>ממוצע של 1 חלקי הדירוג של הרלוונטי הראשון</td><td>דירוגים 1, 3, אין ← (1 + 0.333 + 0) / 3 = 0.444</td><td>חיפוש ניווטי: "תמצא את הדף"</td></tr>
<tr><td>nDCG@k</td><td>DCG חלקי ה-DCG האידיאלי, DCG = Σ (2^rel − 1) / log2(i + 1)</td><td>ראה למטה</td><td>רלוונטיות מדורגת עם הנחה לפי מיקום — מדד ה-offline הסטנדרטי</td></tr></table>
<p>רק nDCG צריך דוגמה מחושבת. כל תוצאה מקבלת נקודות לפי הציון שלה, והנקודות מצטמצמות ככל שיורדים ברשימה. בסוף מחלקים בסדר הטוב ביותר האפשרי:</p>
<pre>results with relevance [3, 2, 0, 1]:
DCG  = 7/log2(2) + 3/log2(3) + 0/log2(4) + 1/log2(5) = 7 + 1.893 + 0 + 0.431 = 9.323
ideal order [3, 2, 1, 0]:
IDCG = 7 + 1.893 + 1/log2(4) + 0               = 7 + 1.893 + 0.5         = 9.393
nDCG = 9.323 / 9.393 = 0.993          (if the best doc were at position 2: [0,3,2,1] → 0.676)</pre>
<p>חילוף של שתי התוצאות האחרונות כמעט לא עלה כלום (0.993). דחיפה של המסמך הטוב ביותר מהמקום הראשון לשני הייתה עולה שליש מהציון (0.676). זה בדיוק מה שרוצים ממדד, כי אנשים מסתכלים בעיקר על ראש הרשימה.</p>
<p>זה היה offline. <strong>Online</strong>, ה-click logs נותנים עוד סיגנלים: CTR על התוצאה הראשונה, שיעור הניסוח מחדש (המשתמש מחפש שוב תוך 30 שניות) ונטישה. ההתראה הכי זולה שאפשר לבנות היא על <strong>zero-result rate</strong>, שיעור החיפושים בלי תוצאות. בחיפוש e-commerce בריא הוא נע בין 2% ל-5%.</p>
<p>היזהר עם קליקים, כי הם מוטים לפי מיקום: אנשים לוחצים על הראשון כי הוא ראשון. לכן משווים rankers עם A/B tests, או עם <strong>interleaving</strong>: מערבבים את התוצאות של ranker A ושל ranker B ברשימה אחת, ובודקים איזה צד מקבל את הקליקים.</p>
<blockquote>⚠️ Production tip: שמור את סט ה-queries המשופט ב-repo, והרץ אותו ב-CI על כל שינוי ב-analyzer, ב-synonyms או ב-boosts. Synonym שמתקן query אחד שובר באופן קבוע חמישה אחרים, ו-nDCG על 300 queries תופס את זה לפני המשתמשים. ל-Elasticsearch יש API בשם <code>_rank_eval</code> שמחשב precision, MRR ו-DCG בדיוק בשביל זה.</blockquote>
<p>נחזור לשתי הפניות שלנו. "לא מצאתי כלום" זאת שאלה על token-ים: הרץ <code>_analyze</code> על שני הצדדים. "מצאתי בעמוד השלישי" זאת שאלה על ציונים: בדוק את ה-boosts של השדות ואת BM25, ואז הוכח את התיקון עם nDCG. אם אתה שואל רק דבר אחד על בעיית חיפוש, שאל איזו מהשתיים היא. כדי להעמיק בחצי הסמנטי, המשך אל <a href="#/lesson/ai-rag-deep">RAG לעומק</a>.</p>`
      }
    }
  ],
  diagram: "doc  -> char filters -> tokenizer -> token filters -> tokens -> inverted index (term -> postings)\nquery-> char filters -> tokenizer -> token filters -> tokens --+\n                                    (SAME analyzer!)           |\n        candidates: exact | synonyms | prefix-stripped | fuzzy | edge n-gram\n                                                               v\n                      BM25 per field x boosts  (+ vector kNN -> RRF fusion)\n                                                               v\n                      top-k -> \"did you mean\" / layout swap if empty -> click logs -> nDCG/MRR",
  handsOn: [
    { cmd: "curl -s localhost:9200/_analyze -H 'Content-Type: application/json' -d '{\"analyzer\":\"english\",\"text\":\"The Pods are Running\"}'", what: { en: "See stop words removed and Porter stemming: pod, run (positions 1 and 3).", he: "תראה stop words שהוסרו ואת ה-Porter stemming: pod ו-run (מיקומים 1 ו-3)." } },
    { cmd: "curl -s localhost:9200/_analyze -H 'Content-Type: application/json' -d '{\"analyzer\":\"standard\",\"text\":\"האוזניות באוזניות אוזניות\"}'", what: { en: "Three different tokens for one word — this is why Hebrew search 'finds nothing'.", he: "שלושה token-ים שונים למילה אחת — זו הסיבה שחיפוש בעברית \"לא מוצא כלום\"." } },
    { cmd: "curl -s 'localhost:9200/products/_search?explain=true' -H 'Content-Type: application/json' -d '{\"query\":{\"match\":{\"title\":\"redis cache\"}}}'", what: { en: "Read the BM25 breakdown per hit: idf, tf, dl, avgdl, k1, b.", he: "תקרא את הפירוק של BM25 לכל תוצאה: idf, tf, dl, avgdl, k1, b." } },
    { cmd: "curl -s localhost:9200/products/_rank_eval -H 'Content-Type: application/json' -d @judged-queries.json", what: { en: "Score your ranking offline (precision, MRR, DCG) against a judged query set.", he: "תמדוד את הדירוג offline (precision, MRR, DCG) מול סט queries משופט." } }
  ],
  mnemonic: { en: "Same analyzer both sides, rare words win, the 10th mention is worth nothing, title beats body — and measure with nDCG.", he: "אותו analyzer בשני הצדדים, מילים נדירות מנצחות, האזכור העשירי לא שווה כלום, כותרת מנצחת גוף — ומודדים עם nDCG." },
  pitfalls: [
    { en: "Changing the index analyzer without checking the query side (or a new template falling back to 'standard'): tokens stop matching and zero-result rate jumps. Debug with _analyze on both sides.", he: "לשנות את ה-analyzer של ה-index בלי לבדוק את צד ה-query (או template חדש שחוזר ל-'standard'): ה-token-ים מפסיקים להתאים וה-zero-result rate קופץ. מדבגים עם _analyze על שני הצדדים." },
    { en: "Running edge n-grams on the query too: 'kub' becomes 'ku' and 'kub', matching everything starting with 'ku'. Use a plain search_analyzer.", he: "להריץ edge n-grams גם על ה-query: 'kub' הופך ל-'ku' ול-'kub' ומתאים לכל מה שמתחיל ב-'ku'. תשתמש ב-search_analyzer רגיל." },
    { en: "Index-time synonyms for a list that changes weekly: every change needs a full reindex. Use query-time synonym_graph with a reloadable synonym set.", he: "Synonyms בזמן האינדוקס לרשימה שמשתנה כל שבוע: כל שינוי דורש reindex מלא. תשתמש ב-synonym_graph בזמן ה-query עם synonym set שאפשר לעשות לו reload." },
    { en: "Tuning boosts by eyeballing three queries. Without a judged set and nDCG/MRR in CI, every fix silently breaks other queries.", he: "לכוונן boosts לפי שלושה queries שבדקת בעין. בלי סט משופט ו-nDCG או MRR ב-CI, כל תיקון שובר בשקט queries אחרים." }
  ],
  interview: [
    { q: { en: "Explain BM25's k1 and b. When would you change them?", he: "תסביר את k1 ואת b ב-BM25. מתי היית משנה אותם?" },
      a: { en: "k1 (default 1.2) sets how fast term frequency saturates — the TF factor is capped at k1+1, so repeated mentions add less and less. b (default 0.75) sets length normalization — 0 ignores length, 1 fully penalizes long docs. Lower b for short fields like titles or tags where length is noise; raise k1 for long documents where repetition really signals topic. Always validate with nDCG on a judged set.", he: "k1 (ברירת מחדל 1.2) קובע כמה מהר ה-term frequency מגיע לרוויה — מקדם ה-TF חסום ב-k1+1, אז כל אזכור נוסף מוסיף פחות. b (ברירת מחדל 0.75) קובע נרמול אורך — 0 מתעלם מאורך, 1 מעניש מסמכים ארוכים לגמרי. מורידים את b לשדות קצרים כמו כותרות או tags, שבהם האורך הוא רעש; מעלים את k1 למסמכים ארוכים שבהם חזרה באמת מעידה על הנושא. תמיד מאמתים עם nDCG על סט משופט." } },
    { q: { en: "Users say Hebrew product search returns nothing for 'באוזניות' though 'אוזניות' works. What's happening and how do you fix it?", he: "משתמשים אומרים שחיפוש מוצרים בעברית לא מחזיר כלום עבור 'באוזניות', למרות ש-'אוזניות' עובד. מה קורה ואיך מתקנים?" },
      a: { en: "The analyzer keeps the prefix letter, so 'באוזניות' is a different token. Confirm with _analyze. Fix: a custom analyzer that emits prefix-stripped variants (pattern_capture, preserve_original) or a morphological analyzer (HebMorph), keep the original form in a boosted field, add niqqud stripping, then reindex into a new index and swap the alias. Track zero-result rate before and after.", he: "ה-analyzer משאיר את אות השימוש, אז 'באוזניות' הוא token אחר. מאמתים עם _analyze. התיקון: analyzer מותאם שפולט גרסאות בלי תחיליות (pattern_capture עם preserve_original) או analyzer מורפולוגי (HebMorph), שומרים את הצורה המקורית בשדה עם boost, מוסיפים הסרת ניקוד, ואז עושים reindex ל-index חדש ומחליפים את ה-alias. עוקבים אחרי ה-zero-result rate לפני ואחרי." } },
    { q: { en: "How do you combine keyword and vector results when their scores aren't comparable?", he: "איך משלבים תוצאות של keyword ושל vectors כשהציונים שלהם לא ברי השוואה?" },
      a: { en: "Reciprocal Rank Fusion: score = Σ 1/(60 + rank) across lists. It uses only ranks, so BM25's unbounded scores and cosine similarities don't need normalizing; documents high in both lists rise to the top. Elasticsearch, OpenSearch and most vector DBs support it natively.", he: "Reciprocal Rank Fusion: הציון הוא Σ 1/(60 + rank) על פני הרשימות. הוא משתמש רק בדירוגים, אז לא צריך לנרמל את הציונים הלא חסומים של BM25 ואת ה-cosine similarities; מסמכים שגבוהים בשתי הרשימות עולים למעלה. Elasticsearch, OpenSearch ורוב ה-vector DBs תומכים בזה מובנה." } }
  ],
  quiz: [
    { q: { en: "In BM25 with k1 = 1.2 (b = 0), a term appearing 10 times instead of once multiplies the TF part by about:", he: "ב-BM25 עם k1 = 1.2 (ו-b = 0), term שמופיע 10 פעמים במקום פעם אחת מכפיל את חלק ה-TF בערך פי:" },
      options: [ { en: "10×", he: "פי 10" }, { en: "~2× (1.0 → 1.96)", he: "בערך פי 2 (מ-1.0 ל-1.96)" }, { en: "log(10) ≈ 2.3×", he: "log(10), בערך פי 2.3" }, { en: "No change", he: "אין שינוי" } ], answer: 1,
      explain: { en: "TF factor = f·2.2/(f+1.2): f=1 → 1.0, f=10 → 1.964. It saturates toward k1+1 = 2.2, which defeats keyword stuffing.", he: "מקדם ה-TF הוא f·2.2/(f+1.2): עבור f=1 מקבלים 1.0, ועבור f=10 מקבלים 1.964. הוא מגיע לרוויה לכיוון k1+1 = 2.2, וזה מנטרל keyword stuffing." } },
    { q: { en: "Search for 'האוזניות' returns nothing, but 'אוזניות' works. The first thing to run is:", he: "חיפוש של 'האוזניות' לא מחזיר כלום, אבל 'אוזניות' עובד. הדבר הראשון שמריצים הוא:" },
      options: [ { en: "Increase the number of shards", he: "להגדיל את מספר ה-shards" }, { en: "POST index/_analyze on the query text and on a document field", he: "POST index/_analyze על טקסט ה-query ועל שדה במסמך" }, { en: "Raise BM25 k1", he: "להעלות את k1 של BM25" }, { en: "Restart the cluster", he: "לעשות restart לקלאסטר" } ], answer: 1,
      explain: { en: "It's a token mismatch: the analyzer keeps the ה prefix. _analyze shows the exact tokens on both sides; scoring knobs can't fix tokens that don't match.", he: "זו אי-התאמה של token-ים: ה-analyzer משאיר את התחילית ה. ה-_analyze מראה את ה-token-ים המדויקים בשני הצדדים; כפתורי ניקוד לא יכולים לתקן token-ים שלא מתאימים." } },
    { q: { en: "Three queries: first relevant result at rank 1, rank 2, and rank 4. What is the MRR?", he: "שלושה queries: התוצאה הרלוונטית הראשונה בדירוג 1, בדירוג 2 ובדירוג 4. מה ה-MRR?" },
      options: [ { en: "0.333", he: "0.333" }, { en: "0.583", he: "0.583" }, { en: "0.75", he: "0.75" }, { en: "2.333", he: "2.333" } ], answer: 1,
      explain: { en: "(1/1 + 1/2 + 1/4) / 3 = 1.75 / 3 = 0.583.", he: "(1/1 + 1/2 + 1/4) / 3 = 1.75 / 3 = 0.583." } },
    { q: { en: "A user types 'פםג' into the search box. What fixes it?", he: "משתמש מקליד 'פםג' בתיבת החיפוש. מה מתקן את זה?" },
      options: [ { en: "Fuzziness 2", he: "Fuzziness 2" }, { en: "A Hebrew stemmer", he: "Stemmer לעברית" }, { en: "Mapping keys between Hebrew and English layouts: פםג → pod", he: "מיפוי מקשים בין פריסת עברית לאנגלית: פםג ← pod" }, { en: "Synonyms", he: "Synonyms" } ], answer: 2,
      explain: { en: "It's 'pod' typed with the keyboard on Hebrew (p→פ, o→ם, d→ג). Every character differs, so edit distance can't help; a layout map can.", he: "זה 'pod' שהוקלד כשהמקלדת על עברית (p←פ, o←ם, d←ג). כל תו שונה, אז edit distance לא יעזור; מפת פריסה כן." } }
  ],
  related: ["algo-edit-distance", "db-search-engines", "db-vector", "ai-rag-deep", "algo-similarity-dedup"]
});

// 3. Similarity at scale
INFRA.lessons.push({
  id: "algo-similarity-dedup",
  track: "data",
  order: 62,
  icon: "👯",
  level: 3,
  minutes: 18,
  title: { en: "Similarity at Scale: MinHash, SimHash, Bloom & HyperLogLog", he: "דמיון בסקייל: MinHash, SimHash, Bloom ו-HyperLogLog" },
  tldr: {
    en: "Comparing every pair is O(N²) and dies at a few million items, so at scale you compress each item into a small sketch whose collisions mean 'similar' — MinHash + LSH for Jaccard, SimHash for near-duplicate pages, random hyperplanes or ANN for cosine — and answer 'seen it?' and 'how many distinct?' with Bloom/Cuckoo filters and HyperLogLog in kilobytes.",
    he: "השוואה של כל זוג היא O(N²) וקורסת בכמה מיליוני פריטים, אז בסקייל דוחסים כל פריט ל-sketch קטן שהתנגשות בו אומרת \"דומה\" — MinHash ו-LSH ל-Jaccard, SimHash לדפים כמעט כפולים, random hyperplanes או ANN ל-cosine — ועונים על \"ראיתי את זה?\" ועל \"כמה ייחודיים יש?\" עם Bloom או Cuckoo filters ו-HyperLogLog בכמה קילובייטים."
  },
  intro: {
    en: `<p>A database host starts to time out, and the error page of your logging tool fills up. There are ten thousand new errors on it, and they are all the same error: only the host name, the request id and the number of seconds differ. Someone asks two simple questions. "How many <em>different</em> problems do we have?" and "How many users were hit?"</p>
<p>With a hundred lines you would compare each one to all the others and keep a list of user ids. With ten million, the first takes far too long and the second needs too much memory. The way out is to give up a little accuracy: replace every item with a tiny summary, a <em>sketch</em>, and work on the sketches.</p>
<p>This lesson covers the sketches you'll meet in practice: MinHash and SimHash for "is it similar?", Bloom and Cuckoo filters for "have I seen it?", HyperLogLog for "how many distinct?". By the end you'll know which one fits a question, how much memory it takes, and in which direction it is wrong.</p>`,
    he: `<p>שרת database מתחיל להחזיר timeouts, ודף השגיאות בכלי הלוגים שלך מתמלא. יש בו עשרת אלפים שגיאות חדשות, וכולן אותה שגיאה: רק שם ה-host, ה-request id ומספר השניות שונים. מישהו שואל שתי שאלות פשוטות: "כמה בעיות <em>שונות</em> יש לנו?" ו"כמה משתמשים נפגעו?"</p>
<p>עם מאה שורות היית משווה כל אחת לכל האחרות, ומחזיק רשימה של user ids. עם עשרה מיליון, הראשון לוקח הרבה יותר מדי זמן והשני צריך יותר מדי זיכרון. הפתרון הוא לוותר על קצת דיוק: מחליפים כל פריט בסיכום זעיר, <em>sketch</em>, ועובדים על הסיכומים.</p>
<p>בשיעור הזה נכיר את ה-sketches שתפגוש בפועל: MinHash ו-SimHash לשאלה "האם זה דומה?", Bloom filter ו-Cuckoo filter לשאלה "כבר ראיתי את זה?", ו-HyperLogLog לשאלה "כמה ייחודיים?". בסוף תדע איזה מהם מתאים לכל שאלה, כמה זיכרון הוא תופס, ולאיזה כיוון הוא טועה.</p>`
  },
  analogy: {
    en: "Finding near-identical twins in a city of 10 million by comparing every pair of faces would take centuries. Instead, you give everyone a few cheap stickers — hair color, height band, eye color — and only compare people who share a whole row of stickers. Twins almost always land in the same group; strangers almost never do. And to know how many different people entered the stadium, you don't keep a list of names — you just remember the rarest-looking ticket number you saw.",
    he: "למצוא תאומים כמעט זהים בעיר של 10 מיליון אנשים על ידי השוואת כל זוג פרצופים ייקח מאות שנים. במקום זה, נותנים לכל אחד כמה מדבקות זולות — צבע שיער, טווח גובה, צבע עיניים — ומשווים רק אנשים שחולקים שורה שלמה של מדבקות. תאומים כמעט תמיד נופלים באותה קבוצה; זרים כמעט אף פעם. וכדי לדעת כמה אנשים שונים נכנסו לאצטדיון, לא שומרים רשימת שמות — רק זוכרים את מספר הכרטיס הכי נדיר שראית."
  },
  sections: [
    {
      h: { en: "What does \"similar\" mean? Jaccard and shingles", he: "מה זה בכלל \"דומה\"? Jaccard ו-shingles" },
      body: {
        en: `<p>To group similar lines we first need a number for similarity. Treat each text as a set of pieces, and ask how much of the two sets is shared. That is <strong>Jaccard similarity</strong>: |A ∩ B| / |A ∪ B|, from 0 (nothing shared) to 1 (identical).</p>
<p>The pieces are called <strong>shingles</strong>: overlapping n-grams of words or characters. Here are two log lines that differ in one digit, measured first by single words and then by pairs of words:</p>
<pre>a = "ERROR db timeout after 30s on host db-1 retrying"
b = "ERROR db timeout after 30s on host db-2 retrying"

word sets:          8 shared / 10 total → J = 0.8
word 2-shingles:    {"ERROR db", "db timeout", "timeout after", "after 30s", "30s on",
                     "on host", "host db-1", "db-1 retrying"}
                    6 shared / 10 total → J = 0.6</pre>
<p>The same two lines got 0.8 and then 0.6. Larger shingles are stricter, because one changed word breaks every shingle that contains it, and because word order starts to matter. The book <em>Mining of Massive Datasets</em> gives rules of thumb: character 5-shingles for short texts like emails, 9-shingles for web pages. For logs and messages, words with k = 2-3 work well. Hashing each shingle to 32 or 64 bits saves memory.</p>
<p>So computing J for one pair is easy. The problem is <strong>how many pairs</strong> there are: 10M documents make 10<sup>7</sup>·10<sup>7</sup>/2 = 5×10<sup>13</sup> pairs. At a million comparisons per second, that's ~1.6 years on one core. You can add cores, but ten times more documents means a hundred times more pairs. We need a way to make similar items <em>find each other</em> without comparing them all.</p>`,
        he: `<p>כדי לקבץ שורות דומות צריך קודם מספר שמודד דמיון. מתייחסים לכל טקסט כקבוצה של חתיכות, ושואלים כמה משתי הקבוצות משותף. זה <strong>Jaccard similarity</strong>: |A ∩ B| / |A ∪ B|, מ-0 (אין שום דבר משותף) עד 1 (זהות).</p>
<p>לחתיכות קוראים <strong>shingles</strong>: n-grams חופפים של מילים או של תווים. הנה שתי שורות לוג ששונות בספרה אחת, קודם במדידה לפי מילים בודדות ואחר כך לפי זוגות של מילים:</p>
<pre>a = "ERROR db timeout after 30s on host db-1 retrying"
b = "ERROR db timeout after 30s on host db-2 retrying"

word sets:          8 shared / 10 total → J = 0.8
word 2-shingles:    {"ERROR db", "db timeout", "timeout after", "after 30s", "30s on",
                     "on host", "host db-1", "db-1 retrying"}
                    6 shared / 10 total → J = 0.6</pre>
<p>אותן שתי שורות קיבלו 0.8 ואחר כך 0.6. ככל שה-shingles גדולים יותר הם מחמירים יותר, כי מילה אחת ששונתה שוברת כל shingle שמכיל אותה, וכי סדר המילים מתחיל לשנות. בספר <em>Mining of Massive Datasets</em> יש כללי אצבע: shingles של 5 תווים לטקסטים קצרים כמו מיילים, ושל 9 תווים לדפי web. ללוגים ולהודעות מתאימות מילים, עם k של 2 או 3. Hash של כל shingle ל-32 או 64 ביט חוסך זיכרון.</p>
<p>אז לחשב את J לזוג אחד זה קל. הבעיה היא <strong>כמה זוגות יש</strong>: מ-10 מיליון מסמכים יוצאים <bdi dir="ltr">10<sup>7</sup>·10<sup>7</sup>/2 = 5×10<sup>13</sup></bdi> זוגות. בקצב של מיליון השוואות בשנייה, זה בערך 1.6 שנים על core אחד. אפשר להוסיף cores, אבל פי עשרה מסמכים זה פי מאה זוגות. צריך דרך שבה פריטים דומים <em>ימצאו זה את זה</em> בלי להשוות את כולם.</p>`
      }
    },
    {
      h: { en: "MinHash and LSH: finding pairs without comparing them all", he: "MinHash ו-LSH: למצוא זוגות בלי להשוות את כולם" },
      body: {
        en: `<p>We do it in two steps: shrink each document, then group the small versions.</p>
<p>The shrinking is <strong>MinHash</strong> (Broder, 1997, built for AltaVista's web dedup). Run a random hash function over all the shingles of a document and keep only the <strong>minimum</strong>. It sounds too crude to be useful, but <strong>P[min h(A) = min h(B)] = J(A, B)</strong>. The reason: the smallest element of A ∪ B is equally likely to be any of them, and the two documents share it exactly when it's in A ∩ B.</p>
<p>One minimum is a coin toss, so repeat with 128 hash functions. The fraction of equal minimums estimates J, with a standard error of ≈ 1/√128 ≈ 0.09. Each document becomes a fixed signature of 128 numbers (512 bytes with 32-bit values), whatever its size. The program computes both the true value and the estimate:</p>
<pre>import hashlib, re

def shingles(text, k=5):
    t = re.sub(r"\\s+", " ", text.lower())
    return {t[i:i+k] for i in range(len(t) - k + 1)}

def h(x, seed):
    return int.from_bytes(hashlib.blake2b(x.encode(), digest_size=8, salt=seed.to_bytes(16, "little")).digest(), "little")

def minhash(sh, num=128):
    return [min(h(s, seed) for s in sh) for seed in range(num)]

def est_jaccard(a, b):
    return sum(x == y for x, y in zip(a, b)) / len(a)

a = "ERROR db timeout after 30s on host db-1, retrying in 5s"
b = "ERROR db timeout after 30s on host db-7, retrying in 5s"
A, B = shingles(a), shingles(b)
print("true", round(len(A &amp; B) / len(A | B), 3))          # true 0.821
print("est ", round(est_jaccard(minhash(A), minhash(B)), 3))  # est  0.789</pre>
<p>The estimate is 0.789 and the truth is 0.821, well inside the expected error. The signatures are small, but we still have N² pairs of them.</p>
<p>The grouping step is <strong>LSH (locality-sensitive hashing) banding</strong>. Take a signature of 100 values and split it into <strong>b = 20 bands of r = 5 rows</strong>. Hash each band into a bucket, and compare only documents that share <em>any</em> bucket. The probability that two docs with similarity s become candidates is <strong>1 − (1 − s<sup>r</sup>)<sup>b</sup></strong>. Look at how sharply it jumps:</p>
<pre>similarity s     0.2     0.4     0.5     0.6     0.8     0.9
P(candidate)   0.006   0.186   0.470   0.802   0.9996  ~1.0
threshold ≈ (1/b)^(1/r) = (1/20)^(1/5) ≈ 0.55          ← the S-curve's steep point</pre>
<p>Pairs at 0.2 almost never meet, and pairs at 0.8 almost always do. Choose b and r so that the steep part sits where "duplicate" starts in your data: more rows per band is stricter, more bands gives higher recall. The candidates that come out are then verified with exact Jaccard.</p>
<blockquote>💡 Real world: MinHash-LSH is how LLM training corpora are deduplicated, because near-duplicate web pages increase memorization. Tools like <code>datasketch</code> in Python and Spark's <code>MinHashLSH</code> do it at the scale of billions of documents. The same idea finds near-duplicate tickets, copied code and re-uploaded product listings.</blockquote>
<p>512 bytes per document is little, until you have billions of documents. Can it be smaller?</p>`,
        he: `<p>עושים את זה בשני צעדים: מכווצים כל מסמך, ואז מקבצים את הגרסאות הקטנות.</p>
<p>הכיווץ הוא <strong>MinHash</strong> (Broder, 1997, נבנה ל-dedup של ה-web ב-AltaVista). מריצים hash function אקראית על כל ה-shingles של המסמך ושומרים רק את ה-<strong>מינימום</strong>. זה נשמע גס מכדי להועיל, אבל <strong>P[min h(A) = min h(B)] = J(A, B)</strong>. הסיבה: האיבר הקטן ביותר ב-A ∪ B יכול להיות כל אחד מהם בהסתברות שווה, ושני המסמכים חולקים אותו בדיוק כשהוא ב-A ∩ B.</p>
<p>מינימום אחד הוא כמו הטלת מטבע, ולכן חוזרים על זה עם 128 hash functions. החלק של המינימומים השווים מעריך את J, עם שגיאת תקן של בערך 1/√128 ≈ 0.09. כל מסמך הופך לחתימה קבועה של 128 מספרים (512 בייט עם ערכים של 32 ביט), בלי קשר לגודל שלו. התוכנית מחשבת גם את הערך האמיתי וגם את ההערכה:</p>
<pre>import hashlib, re

def shingles(text, k=5):
    t = re.sub(r"\\s+", " ", text.lower())
    return {t[i:i+k] for i in range(len(t) - k + 1)}

def h(x, seed):
    return int.from_bytes(hashlib.blake2b(x.encode(), digest_size=8, salt=seed.to_bytes(16, "little")).digest(), "little")

def minhash(sh, num=128):
    return [min(h(s, seed) for s in sh) for seed in range(num)]

def est_jaccard(a, b):
    return sum(x == y for x, y in zip(a, b)) / len(a)

a = "ERROR db timeout after 30s on host db-1, retrying in 5s"
b = "ERROR db timeout after 30s on host db-7, retrying in 5s"
A, B = shingles(a), shingles(b)
print("true", round(len(A &amp; B) / len(A | B), 3))          # true 0.821
print("est ", round(est_jaccard(minhash(A), minhash(B)), 3))  # est  0.789</pre>
<p>ההערכה היא 0.789 והאמת היא 0.821, בתוך טווח השגיאה הצפוי. החתימות קטנות, אבל עדיין יש N² זוגות שלהן.</p>
<p>הקיבוץ הוא <strong>LSH (locality-sensitive hashing) banding</strong>. לוקחים חתימה של 100 ערכים ומחלקים אותה ל-<strong>b = 20 bands של r = 5 שורות</strong>. עושים hash לכל band לתוך bucket, ומשווים רק מסמכים שחולקים bucket <em>כלשהו</em>. ההסתברות ששני מסמכים עם דמיון s יהפכו למועמדים היא <strong><bdi dir="ltr">1 − (1 − s<sup>r</sup>)<sup>b</sup></bdi></strong>. ראה כמה חדה הקפיצה:</p>
<pre>similarity s     0.2     0.4     0.5     0.6     0.8     0.9
P(candidate)   0.006   0.186   0.470   0.802   0.9996  ~1.0
threshold ≈ (1/b)^(1/r) = (1/20)^(1/5) ≈ 0.55          ← the S-curve's steep point</pre>
<p>זוגות עם דמיון 0.2 כמעט אף פעם לא נפגשים, וזוגות עם 0.8 נפגשים כמעט תמיד. בחר את b ואת r כך שהחלק התלול יישב במקום שבו "כפול" מתחיל בדאטה שלך: יותר שורות בכל band זה מחמיר יותר, ויותר bands נותנים recall גבוה יותר. את המועמדים שיוצאים מאמתים עם Jaccard מדויק.</p>
<blockquote>💡 Real world: ככה עושים dedup לקורפוסים של אימון LLM, כי דפי web כמעט כפולים מגבירים שינון. כלים כמו <code>datasketch</code> ב-Python ו-<code>MinHashLSH</code> ב-Spark עושים את זה בסדר גודל של מיליארדי מסמכים. אותו רעיון מוצא tickets כמעט כפולים, קוד מועתק ומודעות מוצר שהועלו מחדש.</blockquote>
<p>512 בייט למסמך זה מעט, עד שיש לך מיליארדי מסמכים. אפשר לכווץ עוד?</p>`
      }
    },
    {
      h: { en: "SimHash: a whole page in 8 bytes, and cosine for meaning", he: "SimHash: דף שלם ב-8 בייט, ו-cosine בשביל משמעות" },
      body: {
        en: `<p><strong>SimHash</strong> (Charikar, 2002) compresses a document into a single <strong>64-bit fingerprint</strong>. An ordinary hash changes completely when one letter changes. This one is built so that similar documents differ in <em>few bits</em>, meaning a small Hamming distance.</p>
<p>It works like a vote. Hash each feature (a word or a shingle) to 64 bits. In every bit position, the feature votes +weight if its bit is 1 and −weight if it is 0. The final fingerprint takes the sign of each position. In the program, p1 and p2 differ in one word, and p3 is about something else:</p>
<pre>import hashlib, re

def simhash(text, bits=64):
    v = [0] * bits
    for tok in re.findall(r"\\w+", text.lower()):
        x = int.from_bytes(hashlib.blake2b(tok.encode(), digest_size=8).digest(), "little")
        for i in range(bits):
            v[i] += 1 if (x &gt;&gt; i) &amp; 1 else -1
    return sum(1 &lt;&lt; i for i in range(bits) if v[i] &gt; 0)

def hamming(x, y): return bin(x ^ y).count("1")

p1 = "Kubernetes pod stuck in CrashLoopBackOff after deploy of payments service version 4.2 to production cluster"
p2 = "Kubernetes pod stuck in CrashLoopBackOff after deploy of payments service version 4.3 to production cluster"
p3 = "Postgres replication lag alert on the orders database primary in eu-west-1"
print(hamming(simhash(p1), simhash(p2)), hamming(simhash(p1), simhash(p3)))
# 10 28   ← 15-word texts are noisy; pages with hundreds of weighted features separate far better</pre>
<p>The similar pair differs in 10 bits and the unrelated pair in 28, where random fingerprints would differ in about 32. The gap is clear but noisy, because a 15-word text has few voters.</p>
<p>On full pages it works much better. <strong>Google's web crawler</strong> (Manku, Jain, Das Sarma, WWW 2007) used 64-bit SimHash over ~8 billion pages and called two pages near-duplicates if their fingerprints differ in <strong>≤ 3 bits</strong>.</p>
<p>To find such pairs without comparing everything, they used the pigeonhole principle. Split the 64 bits into 4 blocks of 16. If two fingerprints differ in at most 3 bits, at least one block is identical. So keep 4 tables, each sorted by a different block, look up exact matches on that block, and check Hamming on the few candidates. A fingerprint takes 8 bytes instead of 512 for a MinHash signature, which is why SimHash wins at web scale. MinHash estimates Jaccard more precisely.</p>
<p>Behind SimHash stands a different measure of similarity. <strong>Cosine similarity</strong> compares the direction of two vectors: cos θ = (u·v) / (‖u‖·‖v‖). For u = [1, 2, 0] and v = [2, 3, 1] it is 8 / (2.236 · 3.742) = <strong>0.956</strong>. If the vectors are normalized to length 1 it's just the dot product, which is why vector DBs often normalize at insert time (see <a href="#/lesson/db-vector">Vector Databases &amp; Embeddings</a>). SimHash is LSH for cosine: each bit is the sign of a projection onto a random hyperplane, and P[bit differs] = θ/π.</p>
<p>Cosine is also the way to <em>semantic</em> dedup, "the same question in different words". There the vectors are embeddings, searched with an ANN index and a cosine threshold, often 0.9-0.95. Tune it on labelled pairs from your own data.</p>
<blockquote>⚠️ Production tip: lexical sketches (MinHash, SimHash) catch copies and templates, but not paraphrases. Embeddings catch paraphrases, but they cost a model call per item and drift when you change models. Big pipelines run the cheap lexical pass first, and embeddings only on what's left.</blockquote>
<p>That answers "is it similar?". Many questions in infrastructure are simpler: have I seen exactly this, and how many different ones were there?</p>`,
        he: `<p><strong>SimHash</strong> (Charikar, 2002) דוחס מסמך ל-<strong>fingerprint אחד של 64 ביט</strong>. hash רגיל משתנה לגמרי כשאות אחת משתנה. כאן ה-hash בנוי כך שמסמכים דומים שונים ב-<em>מעט ביטים</em>, כלומר ב-Hamming distance קטן.</p>
<p>זה עובד כמו הצבעה. עושים לכל feature (מילה או shingle) hash ל-64 ביט. בכל מיקום, ה-feature מצביע בעד עם המשקל שלו אם הביט הוא 1, ונגד אם הביט הוא 0. ה-fingerprint הסופי לוקח את הסימן של כל מיקום. בתוכנית, p1 ו-p2 שונים במילה אחת, ו-p3 עוסק במשהו אחר:</p>
<pre>import hashlib, re

def simhash(text, bits=64):
    v = [0] * bits
    for tok in re.findall(r"\\w+", text.lower()):
        x = int.from_bytes(hashlib.blake2b(tok.encode(), digest_size=8).digest(), "little")
        for i in range(bits):
            v[i] += 1 if (x &gt;&gt; i) &amp; 1 else -1
    return sum(1 &lt;&lt; i for i in range(bits) if v[i] &gt; 0)

def hamming(x, y): return bin(x ^ y).count("1")

p1 = "Kubernetes pod stuck in CrashLoopBackOff after deploy of payments service version 4.2 to production cluster"
p2 = "Kubernetes pod stuck in CrashLoopBackOff after deploy of payments service version 4.3 to production cluster"
p3 = "Postgres replication lag alert on the orders database primary in eu-west-1"
print(hamming(simhash(p1), simhash(p2)), hamming(simhash(p1), simhash(p3)))
# 10 28   ← 15-word texts are noisy; pages with hundreds of weighted features separate far better</pre>
<p>הזוג הדומה שונה ב-10 ביטים והזוג הלא קשור ב-28, כש-fingerprints אקראיים היו שונים בערך ב-32. ההבדל ברור אבל רועש, כי בטקסט של 15 מילים יש מעט מצביעים.</p>
<p>על דפים שלמים זה עובד הרבה יותר טוב. <strong>ה-crawler של Google</strong> (Manku, Jain ו-Das Sarma, WWW 2007) השתמש ב-SimHash של 64 ביט על בערך 8 מיליארד דפים, וקבע ששני דפים כמעט כפולים אם ה-fingerprints שלהם שונים ב-<strong>3 ביטים או פחות</strong>.</p>
<p>כדי למצוא זוגות כאלה בלי להשוות הכול, הם השתמשו בעקרון שובך היונים. מחלקים את 64 הביטים ל-4 בלוקים של 16. אם שני fingerprints שונים לכל היותר ב-3 ביטים, לפחות בלוק אחד זהה. לכן מחזיקים 4 טבלאות, כל אחת ממוינת לפי בלוק אחר, מחפשים התאמה מדויקת על הבלוק הזה, ובודקים Hamming על המועמדים המעטים. fingerprint תופס 8 בייט במקום 512 של חתימת MinHash, ולכן SimHash מנצח בסקייל של ה-web. MinHash מעריך את Jaccard בצורה מדויקת יותר.</p>
<p>מאחורי SimHash עומד מדד דמיון אחר. <strong>Cosine similarity</strong> משווה את הכיוון של שני וקטורים: cos θ = (u·v) / (‖u‖·‖v‖). עבור u = [1, 2, 0] ו-v = [2, 3, 1] מקבלים 8 / (2.236 · 3.742) = <strong>0.956</strong>. אם הווקטורים מנורמלים לאורך 1 זה פשוט dot product, ולכן vector DBs מנרמלים לעיתים קרובות בזמן ההכנסה (ראה <a href="#/lesson/db-vector">Vector Databases ו-Embeddings</a>). SimHash הוא LSH ל-cosine: כל ביט הוא הסימן של הטלה על hyperplane אקראי, ו-P[הביט שונה] = θ/π.</p>
<p>Cosine הוא גם הדרך ל-dedup <em>סמנטי</em>, "אותה שאלה במילים אחרות". שם הווקטורים הם embeddings, ומחפשים אותם עם ANN index ועם threshold של cosine, לרוב בין 0.9 ל-0.95. כוונן אותו על זוגות מתויגים מהדאטה שלך.</p>
<blockquote>⚠️ Production tip: sketches לקסיקליים (MinHash, SimHash) תופסים העתקות ו-templates, אבל לא פרפרזות. Embeddings תופסים פרפרזות, אבל עולים קריאה למודל לכל פריט, וזזים כשמחליפים מודל. pipelines גדולים מריצים קודם את המעבר הלקסיקלי הזול, ו-embeddings רק על מה שנשאר.</blockquote>
<p>זה עונה על "האם זה דומה?". הרבה שאלות בתשתיות פשוטות יותר: האם ראיתי בדיוק את זה, וכמה שונים היו?</p>`
      }
    },
    {
      h: { en: "\"Have I seen this?\" and \"how many distinct?\"", he: "\"כבר ראיתי את זה?\" ו\"כמה ייחודיים היו?\"" },
      body: {
        en: `<p>The lesson <a href="#/lesson/infra-data-structures">The Data Structures Inside Real Infrastructure</a> introduced these structures. Here the goal is to choose between them and to give them the right size.</p>
<p>A <strong>Bloom filter</strong> is an array of m bits with k hash functions. Its "no" is certain, and its "yes" may be a false positive. The optimal size is <strong>m/n = −ln(p) / (ln 2)²</strong> bits per item, with k = (m/n)·ln 2. For p = 1% that's <strong>9.6 bits per item and k ≈ 7</strong>; for 0.1% it's 14.4 bits. One billion URLs at 1% take ≈ <strong>1.2 GB</strong>, against ~60+ GB for the URLs themselves.</p>
<p>It has two weaknesses. You can't delete from it (a counting Bloom filter can, with 4-bit counters that cost 4× the memory). And it can't grow, so size it for the final n, or the false-positive rate climbs fast.</p>
<p>A <strong>Cuckoo filter</strong> (Fan et al., 2014) solves the first one. It stores a small <strong>fingerprint</strong> (8-16 bits) of each item in one of two candidate buckets with 4 slots each. When both are full, an insert kicks an existing fingerprint to its alternate bucket, as in cuckoo hashing. So it supports <strong>delete</strong>, a lookup reads only 2 places in memory, and it uses less space than Bloom when the target rate is below ~3%. The catch: when the table is ~95% full, inserts start failing, so you must size it and handle the error.</p>
<p>In Redis both are a few commands. Notice the comment on the third line, and the last command, which has no Bloom version:</p>
<pre># Redis Stack / Redis 8 (RedisBloom)
BF.RESERVE seen:urls 0.001 100000000      # 0.1% FP, 100M items
BF.ADD     seen:urls "https://example.com/a"
BF.EXISTS  seen:urls "https://example.com/a"    # 1 = maybe, 0 = definitely not
CF.RESERVE seen:jobs 50000000
CF.ADD     seen:jobs job-8812
CF.DEL     seen:jobs job-8812                  # Cuckoo can delete; Bloom can't</pre>
<p>For counting, there is <strong>HyperLogLog</strong>. The idea is that rare events hint at many attempts: if you saw a hash that starts with 20 zeros, you have probably seen ~2<sup>20</sup> distinct items. One such hint is unreliable, so HyperLogLog keeps many. It uses the first 14 bits of the hash to pick one of 2<sup>14</sup> = <strong>16,384 registers</strong>, stores there the longest run of leading zeros seen in the rest, and combines the registers with a harmonic mean.</p>
<p>Redis uses 6-bit registers, so a key takes <strong>12 KB</strong> with a standard error of <strong>1.04/√16384 = 0.81%</strong>, whether you count 1,000 or 1 billion items. Two counters merge by taking the larger value of each register, so daily counters combine into a weekly one without double-counting. In this example user 42 visits on both days:</p>
<pre>PFADD   uv:2026-11-13 user:17 user:42 user:99
PFADD   uv:2026-11-14 user:42 user:7
PFCOUNT uv:2026-11-13 uv:2026-11-14              # 4 (distinct across both days, ±0.81%)
PFMERGE uv:week:46 uv:2026-11-13 uv:2026-11-14</pre>
<p>The answer is 4 and not 5: user 42 was counted once. Here is the whole choice in one table. The last column matters most, because it tells you which way each structure is wrong:</p>
<table><tr><th>Question</th><th>Structure</th><th>Memory</th><th>Error</th></tr>
<tr><td>Seen this exact key?</td><td>Bloom (append-only) / Cuckoo (needs delete)</td><td>~10 bits/item at 1%</td><td>false positives only</td></tr>
<tr><td>How many distinct?</td><td>HyperLogLog</td><td>12 KB fixed (Redis)</td><td>~0.8% std error</td></tr>
<tr><td>How often did X occur?</td><td>Count-Min Sketch</td><td>width × depth counters</td><td>overestimates only</td></tr>
<tr><td>Near-duplicate of something seen?</td><td>MinHash + LSH / SimHash tables</td><td>512 B / 8 B per item + index</td><td>tunable threshold</td></tr></table>
<p>The third row, Count-Min Sketch, is the one we didn't meet yet: a small grid of counters that tells you roughly how often each item appeared. Now let's see where all of these are at work.</p>`,
        he: `<p>השיעור <a href="#/lesson/infra-data-structures">מבני הנתונים שבתוך התשתית האמיתית</a> הציג את המבנים האלה. כאן המטרה היא לבחור ביניהם ולתת להם את הגודל הנכון.</p>
<p><strong>Bloom filter</strong> הוא מערך של m ביטים עם k פונקציות hash. ה"לא" שלו ודאי, וה"כן" שלו יכול להיות false positive. הגודל האופטימלי הוא <strong>m/n = −ln(p) / (ln 2)²</strong> ביטים לפריט, עם k = (m/n)·ln 2. עבור p = 1% זה <strong>9.6 ביטים לפריט ו-k ≈ 7</strong>, ועבור 0.1% זה 14.4 ביטים. מיליארד URLs ב-1% תופסים בערך <strong>1.2GB</strong>, מול יותר מ-60GB ל-URLs עצמם.</p>
<p>יש לו שתי חולשות. אי אפשר למחוק ממנו (counting Bloom filter כן יכול, עם מונים של 4 ביט שעולים פי 4 זיכרון). והוא לא יכול לגדול, אז קבע לו גודל לפי ה-n הסופי, אחרת שיעור ה-false positives מטפס מהר.</p>
<p><strong>Cuckoo filter</strong> (Fan ואחרים, 2014) פותר את הראשונה. הוא שומר <strong>fingerprint</strong> קטן (8 עד 16 ביט) של כל פריט באחד משני buckets אפשריים, עם 4 slots בכל אחד. כששניהם מלאים, הכנסה בועטת fingerprint קיים ל-bucket החלופי שלו, כמו ב-cuckoo hashing. לכן הוא תומך ב-<strong>מחיקה</strong>, lookup קורא רק 2 מקומות בזיכרון, והוא תופס פחות מקום מ-Bloom כשיעד ה-false positives נמוך מכ-3%. המלכודת: כשהטבלה מלאה בכ-95%, הכנסות מתחילות להיכשל, ולכן חייבים לקבוע גודל ולטפל בשגיאה.</p>
<p>ב-Redis שניהם הם כמה פקודות. שים לב להערה בשורה של <code>BF.EXISTS</code>, ולפקודה האחרונה, שאין לה גרסת Bloom:</p>
<pre># Redis Stack / Redis 8 (RedisBloom)
BF.RESERVE seen:urls 0.001 100000000      # 0.1% FP, 100M items
BF.ADD     seen:urls "https://example.com/a"
BF.EXISTS  seen:urls "https://example.com/a"    # 1 = maybe, 0 = definitely not
CF.RESERVE seen:jobs 50000000
CF.ADD     seen:jobs job-8812
CF.DEL     seen:jobs job-8812                  # Cuckoo can delete; Bloom can't</pre>
<p>בשביל לספור יש <strong>HyperLogLog</strong>. הרעיון הוא שאירוע נדיר מרמז על הרבה ניסיונות: אם ראית hash שמתחיל ב-20 אפסים, כנראה ראית בערך <bdi dir="ltr">2<sup>20</sup></bdi> פריטים ייחודיים. רמז אחד כזה לא אמין, ולכן HyperLogLog מחזיק הרבה. הוא משתמש ב-14 הביטים הראשונים של ה-hash כדי לבחור אחד מתוך <bdi dir="ltr">2<sup>14</sup></bdi> = <strong>16,384 registers</strong>, שומר בו את רצף האפסים המובילים הארוך ביותר שנראה בשאר, ומשלב את ה-registers בממוצע הרמוני.</p>
<p>ב-Redis כל register הוא 6 ביט, אז key תופס <strong>12KB</strong> עם שגיאת תקן של <strong>1.04/√16384 = 0.81%</strong>, בין אם סופרים אלף פריטים או מיליארד. שני מונים מתמזגים כשלוקחים את הערך הגדול בכל register, ולכן מונים יומיים מתחברים לשבועי בלי ספירה כפולה. בדוגמה הזאת משתמש 42 מבקר בשני הימים:</p>
<pre>PFADD   uv:2026-11-13 user:17 user:42 user:99
PFADD   uv:2026-11-14 user:42 user:7
PFCOUNT uv:2026-11-13 uv:2026-11-14              # 4 (distinct across both days, ±0.81%)
PFMERGE uv:week:46 uv:2026-11-13 uv:2026-11-14</pre>
<p>התשובה היא 4 ולא 5: משתמש 42 נספר פעם אחת. הנה כל הבחירה בטבלה אחת. העמודה האחרונה היא החשובה ביותר, כי היא אומרת לאיזה כיוון כל מבנה טועה:</p>
<table><tr><th>שאלה</th><th>מבנה</th><th>זיכרון</th><th>שגיאה</th></tr>
<tr><td>ראיתי את ה-key המדויק הזה?</td><td>Bloom (רק הוספה) / Cuckoo (צריך מחיקה)</td><td>כ-10 ביטים לפריט ב-1%</td><td>רק false positives</td></tr>
<tr><td>כמה ייחודיים?</td><td>HyperLogLog</td><td>12KB קבוע (Redis)</td><td>שגיאת תקן של כ-0.8%</td></tr>
<tr><td>כמה פעמים X הופיע?</td><td>Count-Min Sketch</td><td>רוחב × עומק מונים</td><td>רק הערכת יתר</td></tr>
<tr><td>כמעט-כפול של משהו שראיתי?</td><td>MinHash ו-LSH / טבלאות SimHash</td><td>512 בייט / 8 בייט לפריט ועוד index</td><td>threshold שאפשר לכוונן</td></tr></table>
<p>את השורה השלישית, Count-Min Sketch, עוד לא פגשנו: זו רשת קטנה של מונים, שאומרת בערך כמה פעמים כל פריט הופיע. עכשיו נראה איפה כל אלה עובדים.</p>`
      }
    },
    {
      h: { en: "Where you already use them, and back to the ten thousand errors", he: "איפה אתה כבר משתמש בהם, ובחזרה לעשרת אלפי השגיאות" },
      body: {
        en: `<p>You have probably used most of these without knowing. Read the middle column first, and try to guess the technique before you look at it:</p>
<table><tr><th>Where</th><th>Problem</th><th>Technique</th></tr>
<tr><td>Log pipelines</td><td>10k copies of the same error with different IDs and hosts</td><td>Mask variables (numbers, UUIDs, IPs) → template hash for exact grouping; SimHash/MinHash on the template for near-identical stack traces (Sentry-style fingerprinting)</td></tr>
<tr><td>CDN edge caches</td><td>Most objects are requested once and evict useful ones</td><td>Akamai reported ~75% of objects are "one-hit wonders" and uses a Bloom filter to cache only on the 2nd request — big disk-write savings</td></tr>
<tr><td>Web crawlers</td><td>"Have I fetched this URL?" for billions of URLs; mirror pages</td><td>Bloom filter on normalized URLs; SimHash ≤ 3 bits for near-duplicate content</td></tr>
<tr><td>Spam / abuse</td><td>The same message with small mutations sent to 100k users</td><td>MinHash-LSH on character shingles; Count-Min Sketch for "this fingerprint is trending"</td></tr>
<tr><td>Data pipelines (Kafka, Flink, Spark)</td><td>At-least-once delivery creates duplicate events</td><td>Exact dedup by event id within a window (state store / RocksDB), Bloom in front to skip lookups for new ids</td></tr>
<tr><td>Storage engines</td><td>Avoid reading SSTables that can't contain the key</td><td>Bloom filter per SSTable (Cassandra, RocksDB; ~10 bits/key)</td></tr>
<tr><td>Analytics</td><td>Unique visitors / distinct users per day</td><td>HyperLogLog: Redis <code>PFCOUNT</code>, BigQuery <code>APPROX_COUNT_DISTINCT</code> (HLL++), Druid, ClickHouse <code>uniq</code></td></tr>
<tr><td>Search &amp; RAG</td><td>The same chunk indexed 20 times, crowding the top-k</td><td>MinHash dedup at ingest; cosine threshold on embeddings for semantic duplicates</td></tr></table>
<p>There is a pattern here. The sketch almost never gives the final answer. It lets the system skip work: a disk read, a lookup, a comparison.</p>
<p>So what about the ten thousand errors from the beginning? Before you reach for MinHash, try the simplest thing:</p>
<blockquote>💡 Real world: in a log pipeline, the cheapest 10× volume cut is usually exact. Replace digits, hex and UUIDs with placeholders, hash the result, and count per hash per minute. "<code>timeout after 30s on host db-1</code>" and "<code>... db-7</code>" collapse into one template with count=2. Use MinHash only when exact templates still leave near-duplicates.</blockquote>
<p>That answers "how many different problems". "How many users were hit" is a HyperLogLog of user ids, 12 KB per error template. An answer of "about this many" is fine there, but not everywhere:</p>
<blockquote>⚠️ Production tip: every sketch is <em>probabilistic</em>. Never use a Bloom "yes" as proof (billing, security decisions) and never use HLL for exact counts on invoices. Use sketches to skip work or to estimate, and fall back to an exact check where a mistake costs money.</blockquote>
<p>If you remember one thing, let it be the question to ask before you choose: when this structure is wrong, which way is it wrong, and can I live with that? To see the log side in full, continue to <a href="#/lesson/obs-logging-pipeline">the logging pipeline</a>, and for similarity between single words, go back to <a href="#/lesson/algo-edit-distance">edit distance</a>.</p>`,
        he: `<p>כנראה כבר השתמשת ברוב אלה בלי לדעת. קרא קודם את העמודה האמצעית, ונסה לנחש את הטכניקה לפני שאתה מסתכל עליה:</p>
<table><tr><th>איפה</th><th>הבעיה</th><th>הטכניקה</th></tr>
<tr><td>Log pipelines</td><td>10 אלף עותקים של אותה שגיאה עם IDs ו-hosts שונים</td><td>מיסוך משתנים (מספרים, UUIDs, IPs) ואז hash של ה-template לקיבוץ מדויק; SimHash או MinHash על ה-template ל-stack traces כמעט זהים (fingerprinting בסגנון Sentry)</td></tr>
<tr><td>CDN edge caches</td><td>רוב האובייקטים מבוקשים פעם אחת ודוחקים החוצה אובייקטים שימושיים</td><td>Akamai דיווחו שבערך 75% מהאובייקטים הם "one-hit wonders", ומשתמשים ב-Bloom filter כדי לשמור ב-cache רק בבקשה השנייה — חיסכון גדול בכתיבות לדיסק</td></tr>
<tr><td>Web crawlers</td><td>"כבר הבאתי את ה-URL הזה?" למיליארדי URLs; דפי mirror</td><td>Bloom filter על URLs מנורמלים; SimHash של 3 ביטים או פחות לתוכן כמעט כפול</td></tr>
<tr><td>ספאם ו-abuse</td><td>אותה הודעה עם שינויים קטנים שנשלחת ל-100 אלף משתמשים</td><td>MinHash-LSH על shingles של תווים; Count-Min Sketch בשביל "ה-fingerprint הזה ב-trend"</td></tr>
<tr><td>Data pipelines (Kafka, Flink, Spark)</td><td>At-least-once delivery יוצר events כפולים</td><td>Dedup מדויק לפי event id בתוך חלון זמן (state store או RocksDB), עם Bloom מלפנים כדי לדלג על lookups ל-ids חדשים</td></tr>
<tr><td>Storage engines</td><td>לא לקרוא SSTables שלא יכולים להכיל את ה-key</td><td>Bloom filter לכל SSTable (Cassandra, RocksDB; בערך 10 ביטים ל-key)</td></tr>
<tr><td>Analytics</td><td>מבקרים ייחודיים / משתמשים ייחודיים ביום</td><td>HyperLogLog: <code>PFCOUNT</code> ב-Redis, <code>APPROX_COUNT_DISTINCT</code> ב-BigQuery (HLL++), Druid, ו-<code>uniq</code> ב-ClickHouse</td></tr>
<tr><td>Search ו-RAG</td><td>אותו chunk מאונדקס 20 פעם ותופס את ה-top-k</td><td>Dedup עם MinHash בזמן ה-ingest; threshold של cosine על embeddings לכפולים סמנטיים</td></tr></table>
<p>יש כאן דפוס. ה-sketch כמעט אף פעם לא נותן את התשובה הסופית. הוא מאפשר למערכת לדלג על עבודה: קריאה מהדיסק, lookup, השוואה.</p>
<p>אז מה עם עשרת אלפי השגיאות מההתחלה? לפני שאתה שולף MinHash, נסה את הדבר הפשוט ביותר:</p>
<blockquote>💡 Real world: ב-log pipeline, החיתוך הכי זול של פי 10 בנפח הוא בדרך כלל מדויק. מחליפים ספרות, hex ו-UUIDs ב-placeholders, עושים hash לתוצאה, וסופרים לכל hash בכל דקה. "<code>timeout after 30s on host db-1</code>" ו-"<code>... db-7</code>" מתכווצים ל-template אחד עם count=2. השתמש ב-MinHash רק כשאחרי templates מדויקים עדיין נשארים כמעט-כפולים.</blockquote>
<p>זה עונה על "כמה בעיות שונות". התשובה ל"כמה משתמשים נפגעו" היא HyperLogLog של user ids, 12KB לכל template של שגיאה. שם מספיקה תשובה של "בערך", אבל לא בכל מקום:</p>
<blockquote>⚠️ Production tip: כל sketch הוא <em>הסתברותי</em>. אף פעם אל תשתמש ב"כן" של Bloom כהוכחה (חיוב, החלטות אבטחה), ואף פעם אל תשתמש ב-HLL לספירות מדויקות בחשבוניות. השתמש ב-sketches כדי לדלג על עבודה או להעריך, וחזור לבדיקה מדויקת במקום שבו טעות עולה כסף.</blockquote>
<p>אם תזכור דבר אחד, שזו תהיה השאלה ששואלים לפני שבוחרים: כשהמבנה הזה טועה, לאיזה כיוון הוא טועה, ואני יכול לחיות עם זה? כדי לראות את צד הלוגים במלואו, המשך אל <a href="#/lesson/obs-logging-pipeline">ה-logging pipeline</a>, ובשביל דמיון בין מילים בודדות חזור אל <a href="#/lesson/algo-edit-distance">edit distance</a>.</p>`
      }
    }
  ],
  diagram: "doc -> shingles {k-grams} -> MinHash signature [128 x min-hash] -> LSH bands (b=20 x r=5) -> buckets\n                                                                          | share any bucket?\n                                                                          v\n                                                  candidates only -> exact Jaccard >= 0.8 -> duplicate\n\ndoc -> weighted features -> SimHash (64 bit) -> 4 tables keyed by 16-bit blocks -> Hamming <= 3\n\"seen?\" -> Bloom / Cuckoo      \"how many distinct?\" -> HyperLogLog (12 KB)",
  handsOn: [
    { cmd: "redis-cli PFADD uv:today u1 u2 u3 u2 && redis-cli PFCOUNT uv:today && redis-cli MEMORY USAGE uv:today", what: { en: "Count distinct users with HLL; note the tiny sparse encoding at first (grows to ~12 KB dense).", he: "ספירת משתמשים ייחודיים עם HLL; שים לב לקידוד ה-sparse הקטן בהתחלה (גדל לכ-12KB במצב dense)." } },
    { cmd: "redis-cli BF.RESERVE seen 0.01 1000000 && redis-cli BF.ADD seen a && redis-cli BF.EXISTS seen a && redis-cli BF.EXISTS seen b", what: { en: "A Bloom filter for 1M items at 1% FP (needs Redis Stack or Redis 8).", he: "Bloom filter למיליון פריטים ב-1% false positives (צריך Redis Stack או Redis 8)." } },
    { cmd: "pip install datasketch && python3 -c \"from datasketch import MinHash; a,b=MinHash(128),MinHash(128); [a.update(w.encode()) for w in 'db timeout on host db-1'.split()]; [b.update(w.encode()) for w in 'db timeout on host db-2'.split()]; print(a.jaccard(b))\"", what: { en: "Estimate Jaccard of two log lines (true value: 4/6 = 0.67).", he: "הערכת Jaccard של שתי שורות לוג (הערך האמיתי: 4/6 = 0.67)." } },
    { cmd: "bq query --use_legacy_sql=false 'SELECT APPROX_COUNT_DISTINCT(user_id), COUNT(DISTINCT user_id) FROM analytics.events'", what: { en: "Compare HLL++ to an exact distinct count — and the bytes/slot time each one costs.", he: "השוואה בין HLL++ לספירה מדויקת של ייחודיים — וכמה בייטים וזמן slot כל אחת עולה." } }
  ],
  mnemonic: { en: "Jaccard on shingles, MinHash to shrink, LSH to skip pairs, SimHash for the web, Bloom says 'maybe', HLL counts in 12 KB.", he: "Jaccard על shingles, MinHash כדי לכווץ, LSH כדי לדלג על זוגות, SimHash ל-web, Bloom אומר \"אולי\", HLL סופר ב-12KB." },
  pitfalls: [
    { en: "Comparing all pairs 'because it's only 2M items': that's 2×10^12 pairs. Use LSH or SimHash tables to generate candidates first.", he: "להשוות את כל הזוגות \"כי זה רק 2 מיליון פריטים\": זה 2×10^12 זוגות. משתמשים ב-LSH או בטבלאות SimHash כדי לייצר מועמדים קודם." },
    { en: "Undersizing a Bloom filter: at 2× the planned items the FP rate goes from 1% to ~15%. Size for the final n, or use a scalable Bloom filter (RedisBloom expands by stacking filters).", he: "לקבוע ל-Bloom filter גודל קטן מדי: בפי 2 מהפריטים המתוכננים, שיעור ה-false positives עולה מ-1% לבערך 15%. קובעים גודל לפי ה-n הסופי, או משתמשים ב-scalable Bloom filter (RedisBloom מתרחב על ידי הוספת filters)." },
    { en: "Using Bloom where you need deletes (expiring sessions, cancelled jobs): stale bits stay forever. Use a Cuckoo filter or rotate time-bucketed Bloom filters.", he: "להשתמש ב-Bloom כשצריך מחיקות (sessions שפגו, jobs שבוטלו): ביטים ישנים נשארים לנצח. תשתמש ב-Cuckoo filter או תחליף Bloom filters לפי חלונות זמן." },
    { en: "Expecting MinHash or SimHash to catch paraphrases. They are lexical; use embeddings with a cosine threshold for semantic duplicates.", he: "לצפות ש-MinHash או SimHash יתפסו פרפרזות. הם לקסיקליים; לכפולים סמנטיים משתמשים ב-embeddings עם threshold של cosine." }
  ],
  interview: [
    { q: { en: "Design near-duplicate detection for 1 billion web pages.", he: "תתכנן זיהוי של דפים כמעט כפולים ל-מיליארד דפי web." },
      a: { en: "Normalize the page (strip boilerplate), extract weighted features, compute a 64-bit SimHash (8 bytes × 1B = 8 GB). Near-duplicate = Hamming ≤ 3. For lookup, permute/split the 64 bits into 4 blocks of 16 and keep 4 tables keyed by each block; a new page queries 4 exact lookups and checks Hamming on the small candidate set. Alternative with better precision: MinHash (128 hashes) + LSH banding tuned so the S-curve threshold sits at J ≈ 0.8, then verify candidates. Shard by block value, run as a batch job plus an online path for newly crawled pages.", he: "מנרמלים את הדף (מסירים boilerplate), מחלצים features עם משקלים ומחשבים SimHash של 64 ביט (8 בייט × מיליארד = 8GB). כמעט-כפול = Hamming של 3 או פחות. לחיפוש, מחלקים את 64 הביטים ל-4 בלוקים של 16 ומחזיקים 4 טבלאות לפי כל בלוק; דף חדש עושה 4 lookups מדויקים ובודק Hamming על קבוצת מועמדים קטנה. חלופה עם precision טוב יותר: MinHash (128 hashes) ו-LSH banding שמכוונן כך שה-threshold של עקומת ה-S יהיה ב-J ≈ 0.8, ואז מאמתים מועמדים. עושים sharding לפי ערך הבלוק, ומריצים כ-batch job ועוד מסלול online לדפים חדשים." } },
    { q: { en: "Count unique daily and weekly visitors for 500M events/day with bounded memory.", he: "תספור מבקרים ייחודיים ביום ובשבוע ל-500 מיליון events ביום עם זיכרון חסום." },
      a: { en: "HyperLogLog per day (Redis PFADD, 12 KB per key, 0.81% error). Weekly/monthly = PFMERGE of the daily keys (register-wise max), so no double counting and no raw ids kept. If you need per-segment counts (country × device), keep one HLL per segment — still KBs each. Use exact COUNT(DISTINCT) only for billing.", he: "HyperLogLog לכל יום (PFADD ב-Redis, 12KB לכל key, שגיאה של 0.81%). שבועי או חודשי = PFMERGE של ה-keys היומיים (מקסימום לפי register), אז אין ספירה כפולה ולא שומרים ids גולמיים. אם צריך ספירה לכל סגמנט (מדינה × מכשיר), מחזיקים HLL לכל סגמנט — עדיין KBs לכל אחד. COUNT(DISTINCT) מדויק רק לחיוב." } }
  ],
  quiz: [
    { q: { en: "Why does MinHash estimate Jaccard similarity?", he: "למה MinHash מעריך Jaccard similarity?" },
      options: [ { en: "Because hashes of similar strings are numerically close", he: "כי hashes של מחרוזות דומות קרובים מספרית" }, { en: "Because P[min h(A) = min h(B)] equals |A∩B| / |A∪B|", he: "כי P[min h(A) = min h(B)] שווה ל-|A∩B| / |A∪B|" }, { en: "Because it counts shared characters", he: "כי הוא סופר תווים משותפים" }, { en: "Because it uses cosine similarity internally", he: "כי הוא משתמש ב-cosine similarity מבפנים" } ], answer: 1,
      explain: { en: "The minimum hash over A ∪ B is a uniformly random element of the union; both sets share that minimum exactly when the element is in the intersection.", he: "ה-hash המינימלי על A ∪ B הוא איבר אקראי אחיד מהאיחוד; שתי הקבוצות חולקות את המינימום הזה בדיוק כשהאיבר נמצא בחיתוך." } },
    { q: { en: "LSH with b = 20 bands × r = 5 rows. Two docs with Jaccard 0.8 become candidates with probability about:", he: "LSH עם b = 20 bands × r = 5 שורות. שני מסמכים עם Jaccard של 0.8 הופכים למועמדים בהסתברות של בערך:" },
      options: [ { en: "0.33", he: "0.33" }, { en: "0.80", he: "0.80" }, { en: "0.9996", he: "0.9996" }, { en: "0.006", he: "0.006" } ], answer: 2,
      explain: { en: "1 − (1 − 0.8^5)^20 = 1 − (1 − 0.328)^20 ≈ 0.9996. At J = 0.2 it's only 0.006 — that's the S-curve.", he: "1 − (1 − 0.8^5)^20 = 1 − (1 − 0.328)^20 ≈ 0.9996. ב-J = 0.2 זה רק 0.006 — זו עקומת ה-S." } },
    { q: { en: "You need a 'seen' set for job ids that also supports removing cancelled jobs, at 0.5% FP. Best fit?", he: "אתה צריך קבוצת \"ראיתי\" ל-job ids שתומכת גם בהסרת jobs שבוטלו, ב-0.5% false positives. מה הכי מתאים?" },
      options: [ { en: "Bloom filter", he: "Bloom filter" }, { en: "HyperLogLog", he: "HyperLogLog" }, { en: "Cuckoo filter", he: "Cuckoo filter" }, { en: "Count-Min Sketch", he: "Count-Min Sketch" } ], answer: 2,
      explain: { en: "Cuckoo filters store fingerprints, so they support delete, and they beat Bloom on space below ~3% FP. Bloom can't delete; HLL counts; CMS estimates frequencies.", he: "Cuckoo filters שומרים fingerprints, ולכן תומכים במחיקה, והם חסכוניים יותר מ-Bloom במקום מתחת לכ-3% false positives. Bloom לא יכול למחוק; HLL סופר; CMS מעריך תדירויות." } },
    { q: { en: "Redis HyperLogLog uses about how much memory per key, and with what error?", he: "כמה זיכרון בערך HyperLogLog של Redis תופס לכל key, ובאיזו שגיאה?" },
      options: [ { en: "12 KB, ~0.81% standard error", he: "12KB, שגיאת תקן של כ-0.81%" }, { en: "1 MB, exact", he: "1MB, מדויק" }, { en: "Grows with the number of items, ~5% error", he: "גדל עם מספר הפריטים, שגיאה של כ-5%" }, { en: "64 bytes, ~10% error", he: "64 בייט, שגיאה של כ-10%" } ], answer: 0,
      explain: { en: "16,384 six-bit registers ≈ 12 KB; error = 1.04/√16384 ≈ 0.81%, independent of cardinality.", he: "16,384 registers של 6 ביט ≈ 12KB; השגיאה היא 1.04/√16384 ≈ 0.81%, בלי קשר ל-cardinality." } }
  ],
  related: ["infra-data-structures", "db-vector", "crypto-hashing-practice", "redis-deep", "obs-logging-pipeline", "algo-edit-distance", "algo-search-ranking"]
});

// ---------------------------------------------------------------------------
// Glossary
// ---------------------------------------------------------------------------
INFRA.glossary.push(
  { term: "Levenshtein distance", track: "data", def: { en: "Minimum number of single-character insertions, deletions and substitutions to turn one string into another; computed with an O(n·m) DP table (kitten → sitting = 3).", he: "המספר המינימלי של הוספות, מחיקות והחלפות של תו בודד שהופכות מחרוזת אחת לאחרת; מחושב עם טבלת DP של O(n·m) (kitten ← sitting = 3)." }, lesson: "algo-edit-distance" },
  { term: "SymSpell", track: "data", def: { en: "Spelling-correction algorithm that precomputes deletion-only variants of every dictionary word, so fuzzy lookup becomes a few hash-map hits instead of a scan.", he: "אלגוריתם לתיקון איות שמחשב מראש וריאציות של מחיקות בלבד לכל מילה במילון, כך ש-fuzzy lookup הופך לכמה פגיעות ב-hash map במקום סריקה." }, lesson: "algo-edit-distance" },
  { term: "pg_trgm", track: "data", def: { en: "Postgres extension that splits text into trigrams; similarity() is Jaccard over trigram sets, and a GIN/GiST index accelerates fuzzy matches and ILIKE '%x%'.", he: "Extension של Postgres שמפרק טקסט ל-trigrams; ה-similarity() הוא Jaccard על קבוצות trigrams, ו-GIN או GiST index מאיץ התאמות fuzzy ו-ILIKE '%x%'." }, lesson: "algo-edit-distance" },
  { term: "Search analyzer", track: "data", def: { en: "The pipeline (char filters → tokenizer → token filters) that turns text into index tokens; documents and queries must go through compatible analyzers or nothing matches.", he: "ה-pipeline (char filters ← tokenizer ← token filters) שהופך טקסט ל-token-ים ב-index; מסמכים ו-queries חייבים לעבור analyzers תואמים, אחרת שום דבר לא מתאים." }, lesson: "algo-search-ranking" },
  { term: "Stemming", track: "data", def: { en: "Rule-based suffix stripping that maps word forms to a common stem (running → run); fast but imprecise, unlike dictionary-based lemmatization.", he: "חיתוך סיומות לפי חוקים שממפה צורות של מילה ל-stem משותף (running ← run); מהיר אבל לא מדויק, בניגוד ל-lemmatization שמבוסס על מילון." }, lesson: "algo-search-ranking" },
  { term: "nDCG", track: "data", def: { en: "Normalized Discounted Cumulative Gain: ranking-quality metric that rewards highly relevant results near the top, divided by the ideal ordering's score (0..1).", he: "Normalized Discounted Cumulative Gain: מדד איכות דירוג שמתגמל תוצאות רלוונטיות מאוד בראש הרשימה, מחולק בציון של הסדר האידיאלי (בין 0 ל-1)." }, lesson: "algo-search-ranking" },
  { term: "MinHash", track: "data", def: { en: "Sketch that keeps the minimum hash of a set under many hash functions; the fraction of matching minimums estimates Jaccard similarity, and LSH banding finds near-duplicates without all-pairs comparison.", he: "Sketch ששומר את ה-hash המינימלי של קבוצה תחת הרבה hash functions; שיעור המינימומים התואמים מעריך Jaccard similarity, ו-LSH banding מוצא כמעט-כפולים בלי להשוות את כל הזוגות." }, lesson: "algo-similarity-dedup" },
  { term: "SimHash", track: "data", def: { en: "64-bit fingerprint where similar documents differ in few bits; Google's crawler treated pages within Hamming distance 3 as near-duplicates.", he: "Fingerprint של 64 ביט שבו מסמכים דומים שונים במעט ביטים; ה-crawler של Google התייחס לדפים במרחק Hamming של עד 3 ככמעט כפולים." }, lesson: "algo-similarity-dedup" },
  { term: "Cuckoo filter", track: "data", def: { en: "Approximate membership filter storing small fingerprints in two candidate buckets; like a Bloom filter but supports delete and is smaller below ~3% false-positive rate.", he: "Filter הסתברותי לשייכות ששומר fingerprints קטנים באחד משני buckets; כמו Bloom filter אבל תומך במחיקה וקטן יותר מתחת לכ-3% false positives." }, lesson: "algo-similarity-dedup" }
);

// ---------------------------------------------------------------------------
// Scenario: product search returns nothing
// ---------------------------------------------------------------------------
INFRA.scenarios.push({
  id: "search-returns-nothing",
  icon: "🔍",
  title: { en: "Product search finds nothing", he: "חיפוש המוצרים לא מוצא כלום" },
  start: "s1",
  steps: {
    s1: {
      text: {
        en: "Monday 10:15. Over the weekend the team migrated product search to a new Elasticsearch 8 cluster with a fresh index template. Support is flooded: 'search finds nothing'. Sales from search are down 18% vs last Monday. The old cluster was decommissioned on Sunday.",
        he: "יום שני, 10:15. בסוף השבוע הצוות העביר את חיפוש המוצרים לקלאסטר Elasticsearch 8 חדש עם index template חדש. התמיכה מוצפת: \"החיפוש לא מוצא כלום\". המכירות שמגיעות מחיפוש ירדו ב-18% לעומת יום שני שעבר. הקלאסטר הישן פורק ביום ראשון."
      },
      data: "search-analytics (last 24h)\n  zero-result rate:  23.7%   (baseline 4.1%)\n  p95 latency:       41 ms   (fine)\n  cluster health:    green\n\ntop zero-result queries:\n  באוזניות        1,912\n  האוזניות        1,407\n  headphnes         988\n  לאייפון           861\n  ןפיםמק            344\n  אזניות            301",
      choices: [
        { label: { en: "Compare how the old and new index analyze these exact queries", he: "להשוות איך ה-index הישן והחדש מנתחים בדיוק את ה-queries האלה" }, next: "s2", score: 10,
          feedback: { en: "Right: latency and health are fine, so this is a relevance/matching problem. Hebrew prefixes, a typo and a wrong-layout query all fail together — that smells like the analyzer and the query, not the cluster.", he: "נכון: ה-latency וה-health תקינים, אז זו בעיית התאמה, לא בעיית קלאסטר. תחיליות בעברית, שגיאת הקלדה ו-query במקלדת הלא נכונה נכשלים ביחד — זה מריח כמו ה-analyzer וה-query." } },
        { label: { en: "Scale out the data nodes; maybe queries are timing out", he: "להוסיף data nodes; אולי ה-queries נכנסים ל-timeout" }, next: "s2", score: -10,
          feedback: { en: "p95 is 41 ms and the cluster is green. Timeouts would show as errors, not zero results. You spent 40 minutes and money on nodes that changed nothing.", he: "ה-p95 הוא 41ms והקלאסטר ירוק. timeouts היו מופיעים כשגיאות, לא כאפס תוצאות. בזבזת 40 דקות וכסף על nodes שלא שינו כלום." } },
        { label: { en: "Tell support users should type more carefully", he: "להגיד לתמיכה שהמשתמשים צריכים להקליד יותר בזהירות" }, next: "lose", score: -20,
          feedback: { en: "Zero-result rate went from 4% to 24% overnight — users didn't change, the system did.", he: "ה-zero-result rate קפץ מ-4% ל-24% בין לילה — המשתמשים לא השתנו, המערכת השתנתה." } }
      ]
    },
    s2: {
      text: {
        en: "You run _analyze on the new index and dig the old index settings out of the migration repo. You also check the query the API sends.",
        he: "אתה מריץ _analyze על ה-index החדש ומוציא את ההגדרות של ה-index הישן מה-repo של המיגרציה. אתה גם בודק את ה-query שה-API שולח."
      },
      data: "POST products_v3/_analyze {\"field\": \"name\", \"text\": \"באוזניות\"}\n{ \"tokens\": [ { \"token\": \"באוזניות\", \"type\": \"<ALPHANUM>\", \"position\": 0 } ] }\n\nGET products_v3/_mapping  ->  \"name\": { \"type\": \"text\" }          # analyzer: standard (default)\n\nold index (git: search-infra/products_v2.json):\n  \"name\": { \"type\": \"text\", \"analyzer\": \"he_products\" }   # niqqud strip + prefix variants + synonyms\n\nAPI query (new search-service v2.0):\n  { \"match\": { \"name\": { \"query\": \"באוזניות\", \"operator\": \"and\" } } }   # no fuzziness",
      choices: [
        { label: { en: "Restore a Hebrew-aware analyzer in the mapping and add fuzziness to the query", he: "להחזיר analyzer שמבין עברית ל-mapping ולהוסיף fuzziness ל-query" }, next: "s3", score: 10,
          feedback: { en: "Two regressions found: the template lost the custom analyzer (prefixes no longer stripped) and the new service dropped fuzziness (typos no longer forgiven).", he: "מצאת שתי רגרסיות: ה-template איבד את ה-analyzer המותאם (התחיליות כבר לא מוסרות) והשירות החדש הוריד את ה-fuzziness (שגיאות הקלדה כבר לא נסלחות)." } },
        { label: { en: "Hot-fix the API to send a wildcard query: *באוזניות*", he: "Hot-fix ל-API שישלח wildcard query: *באוזניות*" }, next: "s3", score: -15,
          feedback: { en: "A leading wildcard scans the whole term dictionary: CPU hit 95% on every data node and p95 went to 2.3 s. And '*באוזניות*' still doesn't match 'אוזניות'. You reverted after 15 minutes.", he: "Wildcard בהתחלה סורק את כל מילון ה-terms: ה-CPU הגיע ל-95% בכל data node וה-p95 עלה ל-2.3 שניות. ו-'*באוזניות*' עדיין לא מתאים ל-'אוזניות'. עשית revert אחרי 15 דקות." } },
        { label: { en: "PUT _mapping to switch the existing 'name' field to the he_products analyzer", he: "PUT _mapping כדי להעביר את השדה הקיים 'name' ל-analyzer בשם he_products" }, next: "s3", score: -5,
          feedback: { en: "Elasticsearch refuses: 'Mapper for [name] conflicts with existing mapper: Cannot update parameter [analyzer] from [default] to [he_products]'. Existing tokens are already on disk — an analyzer change always needs a reindex.", he: "Elasticsearch מסרב: 'Mapper for [name] conflicts with existing mapper: Cannot update parameter [analyzer] from [default] to [he_products]'. ה-token-ים הקיימים כבר על הדיסק — שינוי analyzer תמיד דורש reindex." } }
      ]
    },
    s3: {
      text: {
        en: "Time to design the fix. Product names are short (2-6 words), mixed Hebrew and English, ~4M documents.",
        he: "הגיע הזמן לתכנן את התיקון. שמות המוצרים קצרים (2-6 מילים), מעורבים בעברית ובאנגלית, בערך 4 מיליון מסמכים."
      },
      data: "proposal A:\n  name      -> he_products (strip niqqud, lowercase, asciifolding,\n               pattern_capture [ובהלמשכ]{1,2} with preserve_original, synonyms)\n  name.raw  -> standard            (boost ^2, exact form ranks first)\n  query: multi_match name.raw^2, name ; fuzziness AUTO ; prefix_length 1 ; max_expansions 50\n\nproposal B:\n  keep standard analyzer; query fuzziness 2 ; prefix_length 0\n\nproposal C:\n  edge_ngram min_gram 1, max_gram 20 on name for index AND search",
      choices: [
        { label: { en: "Proposal A", he: "הצעה A" }, next: "s4", score: 10,
          feedback: { en: "Prefix variants fix Hebrew, the raw subfield keeps exact matches on top, AUTO + prefix_length 1 forgives typos cheaply, and synonyms cover 'אזניות' ↔ 'אוזניות'.", he: "גרסאות בלי תחיליות מתקנות את העברית, תת-השדה raw שומר התאמות מדויקות למעלה, AUTO עם prefix_length 1 סולח על שגיאות בזול, ו-synonyms מכסים את 'אזניות' ↔ 'אוזניות'." } },
        { label: { en: "Proposal B: no reindex, just fuzziness 2", he: "הצעה B: בלי reindex, רק fuzziness 2" }, next: "s4", score: -5,
          feedback: { en: "Fuzziness 2 on short words matches garbage ('usb' ↔ 'ssd' ↔ 'sd'), prefix_length 0 makes every query walk the whole term automaton, and two stacked prefixes ('ולאוזניות') still fail. Partial fix, noisy results.", he: "Fuzziness 2 במילים קצרות מתאים לזבל ('usb' ↔ 'ssd' ↔ 'sd'), prefix_length 0 גורם לכל query ללכת על כל ה-automaton של ה-terms, ושתי תחיליות ('ולאוזניות') עדיין נכשלות. תיקון חלקי עם תוצאות רועשות." } },
        { label: { en: "Proposal C: edge n-grams everywhere", he: "הצעה C: edge n-grams בכל מקום" }, next: "s4", score: -5,
          feedback: { en: "N-gramming the query too means 'ב' alone matches every word starting with ב, and min_gram 1 roughly triples the index. Edge n-grams fix suffixes of typing, not Hebrew prefixes.", he: "לפרק גם את ה-query ל-n-grams אומר ש-'ב' לבד מתאים לכל מילה שמתחילה ב-ב, ו-min_gram 1 מגדיל את ה-index בערך פי 3. Edge n-grams פותרים הקלדה חלקית בסוף המילה, לא תחיליות בעברית." } }
      ]
    },
    s4: {
      text: {
        en: "The new analyzer is ready. The API reads through the alias 'products', which points at products_v3. How do you roll it out?",
        he: "ה-analyzer החדש מוכן. ה-API קורא דרך ה-alias בשם 'products', שמצביע על products_v3. איך אתה מעלה את זה?"
      },
      data: "GET _alias/products\n{ \"products_v3\": { \"aliases\": { \"products\": {} } } }\n\nPOST products_v4/_analyze {\"field\": \"name\", \"text\": \"באוזניות\"}\n{ \"tokens\": [\n  { \"token\": \"באוזניות\", \"position\": 0 },\n  { \"token\": \"אוזניות\",  \"position\": 0 } ] }",
      choices: [
        { label: { en: "Create products_v4, _reindex from v3 (slices=auto), run the judged query set, then swap the alias atomically", he: "ליצור products_v4, לעשות _reindex מ-v3 (slices=auto), להריץ את סט ה-queries המשופט, ואז להחליף את ה-alias באופן אטומי" }, next: "s5", score: 10,
          feedback: { en: "Zero downtime, instant rollback (point the alias back to v3), and you verified before users saw it. Writes during the reindex are replayed from the outbox/CDC offset you noted.", he: "בלי downtime, rollback מיידי (מחזירים את ה-alias ל-v3), ואימתת לפני שמשתמשים ראו. כתיבות שקרו בזמן ה-reindex מנוגנות מחדש מה-offset של ה-outbox או ה-CDC שרשמת." } },
        { label: { en: "Delete products_v3 and recreate it with the new settings, then re-ingest", he: "למחוק את products_v3 וליצור אותו מחדש עם ההגדרות החדשות, ואז לטעון מחדש" }, next: "lose", score: -25,
          feedback: { en: "Search returned 100% zero results for the 50 minutes the re-ingest took — in business hours. The alias exists exactly so you never do this.", he: "החיפוש החזיר 100% אפס תוצאות במשך 50 הדקות שלקחה הטעינה מחדש — בשעות העבודה. ה-alias קיים בדיוק כדי שלעולם לא תעשה את זה." } },
        { label: { en: "Reindex into v4 and add it to the alias next to v3", he: "לעשות reindex ל-v4 ולהוסיף אותו ל-alias לצד v3" }, next: "s5", score: -5,
          feedback: { en: "Now every product appears twice and scores differ between the two indexes. You removed v3 from the alias 20 minutes later. Swap with one _aliases call (remove + add) instead.", he: "עכשיו כל מוצר מופיע פעמיים והציונים שונים בין שני ה-indexes. הוצאת את v3 מה-alias אחרי 20 דקות. צריך להחליף בקריאת _aliases אחת (remove ו-add)." } }
      ]
    },
    s5: {
      text: {
        en: "Alias swapped. Two hours later the dashboard looks much better, but one query still returns nothing.",
        he: "ה-alias הוחלף. שעתיים אחר כך הדשבורד נראה הרבה יותר טוב, אבל query אחד עדיין לא מחזיר כלום."
      },
      data: "zero-result rate (last 2h):  4.6%   (was 23.7%, baseline 4.1%)\n  באוזניות     -> 2,340 hits\n  headphnes    -> 1,118 hits   (fuzzy: headphones, d=1)\n  לאייפון      ->   960 hits\n  ןפיםמק       ->     0 hits   ('iphone' typed on a Hebrew keyboard layout)",
      choices: [
        { label: { en: "Add a keyboard-layout retry in the API when a query returns 0 hits, plus an alert on zero-result rate > 8% for 15 min and the judged query set in CI", he: "להוסיף ב-API ניסיון חוזר עם המרת פריסת מקלדת כש-query מחזיר 0 תוצאות, ועוד התראה על zero-result rate מעל 8% במשך 15 דקות, ואת סט ה-queries המשופט ב-CI" }, next: "win", score: 10,
          feedback: { en: "'ןפיםמק' → 'iphone' is a key-map problem, not edit distance. And the alert plus CI check would have caught this whole incident on Saturday night.", he: "'ןפיםמק' ← 'iphone' זו בעיה של מפת מקשים, לא של edit distance. וההתראה ובדיקת ה-CI היו תופסות את כל התקלה הזאת כבר במוצאי שבת." } },
        { label: { en: "Raise fuzziness to 2 for everything so 'ןפיםמק' matches", he: "להעלות fuzziness ל-2 לכולם כדי ש-'ןפיםמק' יתאים" }, next: "win", score: -5,
          feedback: { en: "Every character of 'ןפיםמק' differs from 'iphone' — no fuzziness fixes it, and fuzziness 2 adds noise to all short queries. You rolled it back; the incident is closed but without guardrails.", he: "כל תו ב-'ןפיםמק' שונה מ-'iphone' — שום fuzziness לא יתקן את זה, ו-fuzziness 2 מוסיף רעש לכל ה-queries הקצרים. עשית rollback; התקלה נסגרה, אבל בלי מנגנוני הגנה." } }
      ]
    },
    win: {
      text: {
        en: "Resolved. Zero-result rate is back to 4.2%, search revenue recovered by the afternoon. The postmortem's action items: index templates are code-reviewed with an _analyze diff, the judged query set (300 Hebrew/English queries, nDCG@10) runs in CI, and zero-result rate pages on-call.",
        he: "נפתר. ה-zero-result rate חזר ל-4.2%, וההכנסות מחיפוש התאוששו עד אחר הצהריים. ה-action items של ה-postmortem: index templates עוברים code review עם diff של _analyze, סט ה-queries המשופט (300 queries בעברית ובאנגלית, nDCG@10) רץ ב-CI, ו-zero-result rate מקפיץ את ה-on-call."
      },
      end: "win"
    },
    lose: {
      text: {
        en: "The incident drags on: users keep getting empty results and search revenue stays down for the day. The root cause — a template that dropped the Hebrew analyzer and a service that dropped fuzziness — was found by someone else running _analyze.",
        he: "התקלה נמשכת: משתמשים ממשיכים לקבל תוצאות ריקות וההכנסות מחיפוש נשארות למטה כל היום. את ה-root cause — template שאיבד את ה-analyzer לעברית ושירות שהוריד את ה-fuzziness — מצא מישהו אחר שהריץ _analyze."
      },
      end: "lose"
    }
  },
  lessons: ["algo-search-ranking", "algo-edit-distance", "db-search-engines"]
});
