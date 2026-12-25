/* How models learn, what is inside a transformer, choosing a model, and images, voice and diffusion. */
window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };
INFRA.visuals = INFRA.visuals || {};
(function () {
const b = (en, he) => ({ en, he });
const pre = (s) => "<pre>" + s.trim().replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;") + "</pre>";
const sec = (hEn, hHe, en, he) => ({ h: b(hEn, hHe), body: b(en, he) });
const V = (id, ...list) => { INFRA.visuals[id] = (INFRA.visuals[id] || []).concat(list); };
const G = (term, lesson, en, he, aliases) => INFRA.glossary.push({ term, track: "agents", lesson, def: b(en, he), ...(aliases ? { aliases } : {}) });
const pc = (x) => Math.round(x * 100) + "%";

// ------------------------------------------------------------------ 1. how models learn
const ML_GD = pre(`
# Learn "price = w * size" from three examples. Nothing here is hidden in a library
data = [(50, 100), (80, 160), (100, 200)]     # size, price. The true w is 2
w, lr = 0.0, 0.0001
for step in range(20):
    grad = sum(2 * (w * x - y) * x for x, y in data) / len(data)   # how the error changes with w
    w -= lr * grad                                                 # a small step downhill
print(round(w, 3))                            # 2.0
`);
const ML_CM = pre(`
10,000 logins, 100 of them are bots. The model flags 150, and 80 of those really are bots.

                 flagged    not flagged
bot                 80           20        recall    = 80 / 100 = 80%   of the bots were caught
human               70        9,830        precision = 80 / 150 = 53%   of the alarms were right

accuracy = (80 + 9,830) / 10,000 = 99.1%
a "model" that always answers "human"     = 99.0%   and catches nothing
`);
const ML_SK = pre(`
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.metrics import classification_report
from sklearn.model_selection import train_test_split

X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, stratify=y, random_state=0)
model = HistGradientBoostingClassifier().fit(X_train, y_train)
print(classification_report(y_test, model.predict(X_test)))     # precision and recall per class
`);
INFRA.lessons.push({
  id: "ai-how-models-learn", track: "agents", order: 0.5, icon: "🌱", level: 1, minutes: 15,
  title: b("How Machines Learn: Training, Loss, Overfitting and Reading the Metrics", "איך מכונות לומדות: אימון, loss, overfitting ואיך קוראים את המדדים"),
  tldr: b("A model is a function with adjustable numbers. Training shows it examples, measures the error (loss), and moves each number a little in the direction that lowers it, many times. The real test is data it hasn't seen. For rare events ignore accuracy: look at precision and recall. And for most tables of business data, a small classic model beats an LLM.",
          "מודל הוא פונקציה עם מספרים שאפשר לכוון. האימון מראה לו דוגמאות, מודד את הטעות (loss), ומזיז כל מספר קצת בכיוון שמקטין אותה, הרבה פעמים. המבחן האמיתי הוא נתונים שהוא לא ראה. באירועים נדירים תתעלם מ-accuracy ותסתכל על precision ו-recall. ובשביל רוב הטבלאות העסקיות, מודל קלאסי קטן טוב יותר מ-LLM."),
  intro: b(`<p>A colleague shows a slide: a new model that spots bots at login, "99.1% accurate". Somebody asks you when it can go to production. What should you ask first?</p>
<p>We'll train the smallest model possible and use it to understand loss, overfitting, precision and recall. By the end you'll be able to read that slide, and to say when a problem doesn't need an LLM at all.</p>`,
    `<p>עמית מציג שקופית: מודל חדש שמזהה bots בכניסה למערכת, עם "דיוק של 99.1%". מישהו שואל אותך מתי אפשר להעלות אותו לייצור. מה צריך לשאול קודם?</p>
<p>נאמן את המודל הקטן ביותר שאפשר, ודרכו נבין מה זה loss ומה זה overfitting, ומה ההבדל בין precision ל-recall. בסוף תדע לקרוא את השקופית הזאת, וגם להגיד מתי בעיה בכלל לא צריכה LLM.</p>`),
  analogy: b("Tuning a guitar by ear. You pluck a string, hear how far off it is (loss), and turn the peg a little in the right direction (gradient). Turn too much and you overshoot, too little and it takes all night (learning rate). And someone who tunes only to play one song, on one guitar, in one room, has memorised it, not learned (overfitting).",
             "כיוון גיטרה לפי שמיעה. פורטים על מיתר, שומעים כמה הוא רחוק (loss), ומסובבים קצת את המפתח בכיוון הנכון (gradient). מסובבים יותר מדי ועוברים את הצליל, מעט מדי וזה לוקח כל הלילה (learning rate). ומי שמכוון רק לשיר אחד, בגיטרה אחת, בחדר אחד, שינן ולא למד (overfitting)."),
  sections: [
    sec("The whole idea in eight lines", "כל הרעיון בשמונה שורות",
      `<p>We want to predict the price of a flat from its size. <code>w</code> is the number to learn. Watch it inside the loop:</p>
${ML_GD}
<p>It starts at 0, so every guess is wrong. Each round measures how the error changes with <code>w</code> (this slope is the <strong>gradient</strong>) and moves <code>w</code> a small step downhill. After 20 rounds it has found 2.</p>
<p>An LLM is trained the same way, with billions of numbers instead of one, and "guess the next word" instead of price. <strong>Backpropagation</strong> calculates the slope for all of them at once: go from the error backwards, layer by layer, and ask each number how much it was to blame. The words you'll hear about that loop:</p>
<table><tr><th>Word</th><th>Meaning</th></tr><tr><td>Parameters, weights</td><td>The numbers that training changes</td></tr><tr><td>Loss</td><td>One number for "how wrong"</td></tr><tr><td>Batch</td><td>The examples used for one step</td></tr><tr><td>Epoch</td><td>One pass over all the data</td></tr><tr><td>Hyperparameter</td><td>What <em>you</em> choose: learning rate, batch size, depth</td></tr></table>
<p>Here the right prices were given. That's only one way to learn.</p>`,
      `<p>רוצים לחזות מחיר של דירה לפי הגודל שלה. המספר שצריך ללמוד הוא <code>w</code>. עקוב אחריו בתוך הלולאה:</p>
${ML_GD}
<p>הוא מתחיל מ-0, ולכן כל ניחוש שגוי. כל סיבוב מודד איך הטעות משתנה עם <code>w</code> (השיפוע הזה הוא ה-<strong>gradient</strong>), ומזיז את <code>w</code> צעד קטן במורד. אחרי 20 סיבובים הוא הגיע ל-2.</p>
<p>LLM מאמנים באותה דרך, עם מיליארדי מספרים במקום אחד, ועם "נחש את המילה הבאה" במקום מחיר. את השיפוע של כולם בבת אחת מחשב <strong>backpropagation</strong>: הולכים מהטעות אחורה, שכבה אחרי שכבה, ושואלים כל מספר כמה הוא אשם. אלה המילים שתשמע על הלולאה הזאת:</p>
<table><tr><th>מילה</th><th>משמעות</th></tr><tr><td>Parameters, weights</td><td>המספרים שהאימון משנה</td></tr><tr><td>Loss</td><td>מספר אחד שאומר "כמה טעינו"</td></tr><tr><td>Batch</td><td>הדוגמאות של צעד אחד</td></tr><tr><td>Epoch</td><td>מעבר אחד על כל הנתונים</td></tr><tr><td>Hyperparameter</td><td>מה ש<em>אתה</em> בוחר: learning rate, גודל batch, עומק</td></tr></table>
<p>כאן המחירים הנכונים היו נתונים מראש. זו רק אחת הדרכים ללמוד.</p>`),
    sec("Where do the right answers come from?", "מאיפה מגיעות התשובות הנכונות?",
      `<p>Often nobody has written down the right answers. The ways to learn differ in what the model gets along with the examples:</p>
<table><tr><th>Kind</th><th>It gets</th><th>Example</th></tr><tr><td>Supervised</td><td>Examples with the right answer</td><td>Is this login a bot? How many orders tomorrow?</td></tr><tr><td>Unsupervised</td><td>Examples without answers</td><td>Group customers, find unusual servers</td></tr><tr><td>Self-supervised</td><td>Text that hides its own answer: the next word</td><td>Pre-training an LLM</td></tr><tr><td>Reinforcement</td><td>Rewards for results</td><td>Preference training of chat models, reasoning, robots</td></tr></table>
<p>A chat model uses three of these in order: self-supervised on a huge amount of text, supervised on good conversations, then reinforcement on what people preferred or what was verifiably correct. In all of them the error on the training examples goes down. Has the model learned?</p>`,
      `<p>הרבה פעמים אף אחד לא רשם את התשובות הנכונות. דרכי הלימוד נבדלות במה שהמודל מקבל יחד עם הדוגמאות:</p>
<table><tr><th>סוג</th><th>מה הוא מקבל</th><th>דוגמה</th></tr><tr><td>Supervised</td><td>דוגמאות עם התשובה הנכונה</td><td>האם הכניסה הזאת היא bot? כמה הזמנות יהיו מחר?</td></tr><tr><td>Unsupervised</td><td>דוגמאות בלי תשובות</td><td>לחלק לקוחות לקבוצות, למצוא שרתים חריגים</td></tr><tr><td>Self-supervised</td><td>טקסט שמסתיר את התשובה של עצמו: המילה הבאה</td><td>pre-training של LLM</td></tr><tr><td>Reinforcement</td><td>תגמול על תוצאות</td><td>אימון מודלי צ'אט לפי העדפות, reasoning, רובוטים</td></tr></table>
<p>מודל צ'אט משתמש בשלוש מהדרכים לפי הסדר: self-supervised על כמות ענקית של טקסט, supervised על שיחות טובות, ואז reinforcement על מה שאנשים העדיפו או על מה שאפשר לבדוק שהוא נכון. בכולן הטעות על דוגמאות האימון יורדת. האם המודל למד?</p>`),
    sec("Memorising is not learning", "לשנן זה לא ללמוד",
      `<p>Only data it hasn't seen can tell, so split the data into three parts. <strong>Train</strong> teaches. <strong>Validation</strong> helps you choose settings. <strong>Test</strong> is opened once, at the end. Comparing the first two already gives a diagnosis:</p>
<table><tr><th>Train error</th><th>Validation error</th><th>Diagnosis</th><th>Try</th></tr><tr><td>High</td><td>High</td><td>Underfitting: too simple</td><td>Better features, a bigger model, more training</td></tr><tr><td>Low</td><td>High</td><td>Overfitting: it memorised</td><td>More data, a simpler model, regularisation, stop earlier</td></tr><tr><td>Low</td><td>Low</td><td>Good. Or <em>leakage</em></td><td>Check that the answer isn't hiding in the input</td></tr></table>
<p>Suspect the last row. <strong>Leakage</strong> means that the answer got into the input: a column such as <code>refund_date</code> helps to "predict" fraud wonderfully, and doesn't exist yet when you have to decide. For anything with time, train on the past and test on the future, because a random split lets the model peek.</p>
<p>Suppose all this was done right, as on our slide. Is the model useful?</p>`,
      `<p>רק נתונים שהוא לא ראה יכולים לענות, ולכן מחלקים את הנתונים לשלושה. <strong>Train</strong> מלמד. <strong>Validation</strong> עוזר לבחור הגדרות. <strong>Test</strong> נפתח פעם אחת, בסוף. כבר מההשוואה בין שני הראשונים מקבלים אבחנה:</p>
<table><tr><th>טעות ב-train</th><th>טעות ב-validation</th><th>אבחנה</th><th>מה לנסות</th></tr><tr><td>גבוהה</td><td>גבוהה</td><td>Underfitting: פשוט מדי</td><td>features טובים יותר, מודל גדול יותר, עוד אימון</td></tr><tr><td>נמוכה</td><td>גבוהה</td><td>Overfitting: הוא שינן</td><td>עוד נתונים, מודל פשוט יותר, regularization, לעצור מוקדם יותר</td></tr><tr><td>נמוכה</td><td>נמוכה</td><td>טוב. או <em>leakage</em></td><td>לבדוק שהתשובה לא מסתתרת בקלט</td></tr></table>
<p>בשורה האחרונה כדאי לחשוד. <strong>Leakage</strong> פירושו שהתשובה נכנסה לקלט: עמודה כמו <code>refund_date</code> עוזרת "לחזות" הונאה בצורה נפלאה, אבל היא עוד לא קיימת ברגע שצריך להחליט. בכל דבר עם זמן, אמן על העבר ובדוק על העתיד, כי חלוקה אקראית נותנת למודל להציץ.</p>
<p>נניח שכל זה נעשה נכון, כמו בשקופית שלנו. האם המודל שימושי?</p>`),
    sec("Why 99% accurate can be useless", "למה דיוק של 99% יכול להיות חסר ערך",
      `<p>These are the numbers behind such a slide. Compare the last two lines:</p>
${ML_CM}
<p>Only 1% of the logins are bots, so a "model" that never flags anyone is almost as accurate. For rare events look at <strong>recall</strong> and <strong>precision</strong>. The threshold for flagging moves you between the two, so ask which error is more expensive:</p>
<ul><li><strong>Missing is expensive</strong> (fraud, illness, a disk that's about to fail): prefer recall, and accept false alarms.</li><li><strong>False alarms are expensive</strong> (blocking customers, waking someone at 03:00): prefer precision.</li></ul>
<p><strong>F1</strong> combines the two into one number. It's handy for comparing models, but it hides the trade-off, so show both to the business. The last question should really come first: which kind of model do you need?</p>`,
      `<p>אלה המספרים שמאחורי שקופית כזאת. השווה בין שתי השורות האחרונות:</p>
${ML_CM}
<p>רק 1% מהכניסות הן של bots, ולכן "מודל" שאף פעם לא מסמן אף אחד מדויק כמעט באותה מידה. באירועים נדירים מסתכלים על <strong>recall</strong> ועל <strong>precision</strong>. ה-threshold לסימון מזיז אותך בין השניים, אז שאל איזו טעות יקרה יותר:</p>
<ul><li><strong>לפספס זה יקר</strong> (הונאה, מחלה, דיסק שעומד להתקלקל): העדף recall, וקבל אזעקות שווא.</li><li><strong>אזעקת שווא היא יקרה</strong> (חסימת לקוחות, להעיר מישהו ב-03:00): העדף precision.</li></ul>
<p><strong>F1</strong> משלב את שניהם למספר אחד. הוא נוח להשוואת מודלים, אבל הוא מסתיר את הפשרה, אז הצג לעסק את שניהם. השאלה האחרונה צריכה בעצם לבוא ראשונה: איזה סוג של מודל צריך?</p>`),
    sec("Do you need deep learning, or an LLM, at all?", "האם בכלל צריך deep learning, או LLM?",
      `<p>Often you don't. Start from the problem:</p>
<table><tr><th>Problem</th><th>Start with</th></tr><tr><td>A clear rule exists</td><td>Code. Seriously</td></tr><tr><td>A table: churn, fraud, demand</td><td>Logistic regression, then gradient boosted trees (XGBoost, LightGBM)</td></tr><tr><td>Unusual values in metrics</td><td>Percentiles and seasonal baselines</td></tr><tr><td>Images, sound</td><td>A pre-trained neural network</td></tr><tr><td>Free text, no training data</td><td>An LLM with a good prompt</td></tr><tr><td>Free text, millions per day, fixed labels</td><td>Label a few thousand with an LLM, check them, then train a small classifier</td></tr></table>
<p>For the second row the code is short. Look at the report in the last line:</p>
${ML_SK}
<p>It prints precision and recall per class, exactly what was missing from the slide. A tree model like this answers in under a millisecond on a CPU, costs almost nothing and gives the same answer every time.</p>
<p>So in the meeting ask for precision and recall, whether the test data is newer than the training data, and how a simple rule does. If the answers are good, continue to <a href="#/lesson/mlops-lifecycle">taking a model to production</a>.</p>`,
      `<p>הרבה פעמים לא. צורת הבעיה אומרת במה להתחיל:</p>
<table><tr><th>הבעיה</th><th>במה מתחילים</th></tr><tr><td>יש כלל ברור</td><td>קוד. ברצינות</td></tr><tr><td>טבלה: נטישה, הונאה, ביקוש</td><td>Logistic regression, ואז gradient boosted trees (XGBoost, LightGBM)</td></tr><tr><td>ערכים חריגים במטריקות</td><td>אחוזונים ו-baseline עונתי</td></tr><tr><td>תמונות, קול</td><td>רשת נוירונים שכבר אומנה</td></tr><tr><td>טקסט חופשי, בלי נתוני אימון</td><td>LLM עם prompt טוב</td></tr><tr><td>טקסט חופשי, מיליונים ביום, תוויות קבועות</td><td>לתייג כמה אלפים עם LLM, לבדוק אותם, ואז לאמן מסווג קטן</td></tr></table>
<p>בשביל השורה השנייה הקוד קצר. הסתכל על הדוח בשורה האחרונה:</p>
${ML_SK}
<p>הוא מדפיס precision ו-recall לכל מחלקה, בדיוק מה שהיה חסר בשקופית. מודל עצים כזה עונה תוך פחות ממילישנייה על CPU, עולה כמעט כלום ונותן את אותה תשובה בכל פעם.</p>
<p>אז בישיבה בקש precision ו-recall, שאל אם נתוני הבדיקה מאוחרים מנתוני האימון, ושאל מה התוצאה של כלל פשוט. אם התשובות טובות, המשך אל השיעור <a href="#/lesson/mlops-lifecycle">איך מביאים מודל לייצור</a>.</p>`)
  ],
  handsOn: [
    { cmd: "python -c \"w=0.0\nfor i in range(6): w-=0.3*2*(w-2); print(i,round(w,3))\"", what: b("Gradient descent on (w-2)². Change 0.3 to 1.1 and watch it explode.", "gradient descent על (w-2)². שנה את 0.3 ל-1.1 וראה איך הוא מתפוצץ.") },
    { cmd: "pip install scikit-learn && python -c \"from sklearn.datasets import load_breast_cancer as d; from sklearn.ensemble import HistGradientBoostingClassifier as M; from sklearn.model_selection import cross_val_score as c; X,y=d(return_X_y=True); print(c(M(),X,y,cv=5,scoring='recall').round(3))\"", what: b("A real model with five different splits. The spread between the numbers tells you how far to trust them.", "מודל אמיתי עם חמש חלוקות שונות. הפיזור בין המספרים אומר כמה אפשר לסמוך עליהם.") }
  ],
  mnemonic: b("Guess, measure, nudge, repeat. Then test on what it never saw.", "נחש, מדוד, הזז קצת, חזור. ואז בדוק על מה שהוא לא ראה."),
  pitfalls: [
    b("<strong>Choosing by the test set.</strong> After twenty tries \"the best on test\" is luck. Choose on validation.", "<strong>לבחור לפי ה-test set.</strong> אחרי עשרים ניסיונות \"הכי טוב ב-test\" הוא מזל. בחר לפי validation."),
    b("<strong>No simple baseline.</strong> If \"same as last week\" is nearly as good, you don't need the model.", "<strong>בלי baseline פשוט.</strong> אם \"כמו בשבוע שעבר\" כמעט טוב באותה מידה, לא צריך את המודל."),
    b("<strong>Training data from another world.</strong> A model that learned in summer is surprised by Black Friday. Monitor for drift.", "<strong>נתוני אימון מעולם אחר.</strong> מודל שלמד בקיץ מופתע מ-Black Friday. נטר drift.")
  ],
  interview: [
    { q: b("Precision or recall: which matters more?", "precision או recall: מה חשוב יותר?"), a: b("It depends on the price of each error. For blocking logins, a false alarm locks out a paying customer, so I want high precision for the block, and send the uncertain middle to MFA. For detecting leaked keys, a miss is a breach, so I prefer recall. I'd ask the business for the cost of both, then choose the threshold on validation data.", "תלוי במחיר של כל טעות. בחסימת כניסות, אזעקת שווא נועלת לקוח משלם, אז רוצים precision גבוה לחסימה, ואת האמצע הלא בטוח שולחים ל-MFA. בזיהוי מפתחות שדלפו, פספוס הוא פריצה, אז מעדיפים recall. שואלים את העסק מה המחיר של שתיהן, ואז בוחרים threshold על נתוני validation.") },
    { q: b("Great results offline, poor in production. Why?", "תוצאות מעולות בבדיקה, גרועות בייצור. למה?"), a: b("The usual causes: leakage, so it knew something that isn't available at decision time. A random split on data with time. Features calculated differently in training and in serving. Or the world changed. I compare the features of the same event in both places first, because that's the fastest to check.", "הסיבות הרגילות: leakage, כלומר הוא ידע משהו שלא זמין ברגע ההחלטה. חלוקה אקראית של נתונים עם זמן. features שמחושבים אחרת באימון וב-serving. או שהעולם השתנה. קודם משווים את ה-features של אותו אירוע בשני המקומות, כי זה הכי מהיר לבדיקה.") }
  ],
  quiz: [
    { q: b("Training error is 1%, validation error is 18%. What is it?", "הטעות ב-train היא 1%, וב-validation היא 18%. מה זה?"), options: [b("Underfitting", "Underfitting"), b("Overfitting", "Overfitting"), b("A good model", "מודל טוב"), b("A learning rate of zero", "learning rate אפס")], answer: 1, explain: b("It remembers the training examples and doesn't generalise.", "הוא זוכר את דוגמאות האימון ולא מכליל.") },
    { q: b("The loss jumps up and down and then goes to infinity. First thing to try?", "ה-loss קופץ למעלה ולמטה ואז הולך לאינסוף. מה מנסים קודם?"), options: [b("A lower learning rate", "learning rate נמוך יותר"), b("More epochs", "עוד epochs"), b("A bigger test set", "test set גדול יותר"), b("More recall", "יותר recall")], answer: 0, explain: b("The steps are too big, so each one lands further from the bottom.", "הצעדים גדולים מדי, וכל אחד נוחת רחוק יותר מהתחתית.") },
    { q: b("1 in 1,000 events is fraud. A model has 99.9% accuracy. What do you know?", "1 מתוך 1,000 אירועים הוא הונאה. למודל יש accuracy של 99.9%. מה אתה יודע?"), options: [b("It's excellent", "הוא מצוין"), b("Nothing yet: saying \"no fraud\" always gives the same", "עדיין כלום: גם \"אין הונאה\" תמיד נותן אותו דבר"), b("It overfits", "הוא ב-overfitting"), b("Recall is 99.9%", "ה-recall הוא 99.9%")], answer: 1, explain: b("Ask for precision and recall of the rare class.", "בקש precision ו-recall של המחלקה הנדירה.") }
  ],
  related: ["agents-how-llms-work", "ai-transformer-inside", "mlops-lifecycle", "ml-llm-library-map"]
});
V("ai-how-models-learn", {
  kind: "line", after: 1,
  t: b("The learning rate: crawl, learn or explode", "ה-learning rate: לזחול, ללמוד או להתפוצץ"),
  intro: b("Error after each training step, for the simplest possible problem. Move the slider past 1.", "הטעות אחרי כל צעד אימון, בבעיה הפשוטה ביותר. הזז את הסליידר מעבר ל-1."),
  params: [{ id: "lr", label: "Learning rate", min: .01, max: 1.05, step: .01, val: .05 }],
  x: { label: b("Training step", "צעד אימון"), min: 0, max: 40, ticks: [0, 10, 20, 30, 40], fmt: (x) => String(Math.round(x)) },
  y: { label: b("Loss (start = 100%)", "Loss (בהתחלה = 100%)"), min: 0, max: 1.5, ticks: [0, .25, .5, .75, 1, 1.25, 1.5], fmt: pc },
  series: [{ n: "Loss", f: (n, p) => Math.pow(Math.abs(1 - 2 * p.lr), 2 * n) }], table: [1, 5, 10, 20, 40],
  note: b("Exact for gradient descent on loss = w²: each step multiplies w by (1 - 2 × learning rate). At 0.5 it lands in one step. Above 1 every step overshoots further.", "מדויק ל-gradient descent על loss = w²: כל צעד מכפיל את w ב-(1 - 2 × learning rate). ב-0.5 הוא מגיע בצעד אחד. מעל 1 כל צעד מפספס רחוק יותר.")
});

// ------------------------------------------------------------------ 2. transformer
const TR_ATT = pre(`
"The Pod restarted because it ..."      what should "it" look at?

token        score   softmax
Pod           4.0      72%   <- mostly this one
it            2.5      16%
restarted     2.0      10%
because       0.5       2%

new vector of "it" = 72% of Pod's value + 16% of its own + 10% ... (illustrative numbers)
`);
const TR_PY = pre(`
import numpy as np
def attention(Q, K, V):                          # one head, a whole sentence at once
    scores = Q @ K.T / np.sqrt(K.shape[-1])      # how well does each query match each key
    scores += np.triu(np.full(scores.shape, -np.inf), 1)      # no looking at future tokens
    w = np.exp(scores - scores.max(-1, keepdims=True))
    w /= w.sum(-1, keepdims=True)                # softmax: every row sums to 1
    return w @ V                                 # mix the values
`);
const TR_CNT = pre(`
An 8B model: vectors of 4,096, 32 layers, a vocabulary of 128,256

embedding table      128,256 x 4,096                     =  0.53 B
per layer: attention 4,096 x (4,096 + 1,024 + 1,024 + 4,096) =  42 M
           FFN       3 x 4,096 x 14,336                  = 176 M
32 layers            32 x 218 M                          =  6.98 B
output layer         4,096 x 128,256                     =  0.53 B
                                                   total  =  8.03 B
`);
INFRA.lessons.push({
  id: "ai-transformer-inside", track: "agents", order: 1, icon: "🔬", level: 2, minutes: 16,
  title: b("Inside a Transformer: Embeddings, Attention, Layers and Mixture of Experts", "בתוך transformer: embeddings, attention, שכבות ו-Mixture of Experts"),
  tldr: b("Each token becomes a long list of numbers. In every layer, attention lets a token collect information from earlier tokens, and a feed-forward network processes it. After dozens of layers, the last vector gives a probability for each possible next token. Attention explains why long context is expensive, and Mixture of Experts explains how a huge model can be fast.",
          "כל token הופך לרשימה ארוכה של מספרים. בכל שכבה, attention מאפשר ל-token לאסוף מידע מה-tokens שלפניו, ורשת feed-forward מעבדת אותו. אחרי עשרות שכבות, הווקטור האחרון נותן הסתברות לכל token אפשרי הבא. ה-attention מסביר למה context ארוך יקר, ו-Mixture of Experts מסביר איך מודל ענק יכול להיות מהיר."),
  intro: b(`<p>You paste a long log into a chat model and ask why the Pod restarted. It answers "because it ran out of memory", and "it" is clearly the Pod. How did the program know? And why does the same question cost so much more when the log is long?</p>
<p>Both answers are in the <strong>transformer</strong>, the network inside today's LLMs. We'll follow one sentence through it. By the end you'll be able to read a model card and know what will fill your GPU's memory.</p>`,
    `<p>אתה מדביק לוג ארוך במודל צ'אט ושואל למה ה-Pod עשה restart. הוא עונה "because it ran out of memory", וברור שהמילה "it" היא ה-Pod. איך התוכנה ידעה? ולמה אותה שאלה עולה הרבה יותר כשהלוג ארוך?</p>
<p>שתי התשובות נמצאות ב-<strong>transformer</strong>, הרשת שבתוך ה-LLM-ים של היום. נלווה משפט אחד לאורך הדרך. בסוף תדע לקרוא model card ולהבין מה ימלא את הזיכרון של ה-GPU שלך.</p>`),
  analogy: b("A meeting with several rounds. Everyone holds a card with what they know. In each round they first listen: each asks a question (query), others show a label of what they have (key), and they take notes from the ones that match (value). Then each thinks alone and rewrites their card (feed-forward). After 32 rounds, the last person's card knows enough to guess the next word.",
             "ישיבה עם כמה סבבים. כל אחד מחזיק כרטיס עם מה שהוא יודע. בכל סבב קודם מקשיבים: כל אחד שואל שאלה (query), האחרים מראים תווית של מה שיש להם (key), והוא רושם לעצמו ממי שמתאים (value). אחר כך כל אחד חושב לבד וכותב מחדש את הכרטיס (feed-forward). אחרי 32 סבבים, הכרטיס של האחרון יודע מספיק כדי לנחש את המילה הבאה."),
  sections: [
    sec("From a word to a list of numbers", "ממילה לרשימה של מספרים",
      `<p>A network can only calculate, so the text is cut into tokens (words or parts of words), and each token's id picks a row from a big table. That row is its <strong>embedding</strong>, for example 4,096 numbers. Training puts words used in similar ways near each other, so "restart" ends up close to "reboot" without anyone telling it.</p>
<p>The row is the same for <code>bank</code> in "river bank" and in "bank account". Only the layers that follow give it meaning from context.</p>
<p>The order is missing too. Attention, which we'll meet next, sees a bag of words, so "dog bites man" equals "man bites dog". Most current models fix this by rotating two of its vectors, the query and the key, by an angle that depends on position (<strong>RoPE</strong>), so what counts is the distance between two tokens. Now, how does "it" find the Pod?</p>`,
      `<p>רשת יודעת רק לחשב, ולכן חותכים את הטקסט ל-tokens (מילים או חלקי מילים), והמזהה של כל token בוחר שורה מתוך טבלה גדולה. השורה היא ה-<strong>embedding</strong> שלו, למשל 4,096 מספרים. האימון מקרב זו לזו מילים שמשתמשים בהן בצורה דומה, כך ש-"restart" מגיעה קרוב ל-"reboot" בלי שמישהו אמר לה.</p>
<p>המילה <code>bank</code> מקבלת אותה שורה גם כשהיא גדת נהר וגם כשהיא בנק. רק השכבות שאחריה נותנות לה משמעות לפי ההקשר.</p>
<p>חסר גם הסדר. ה-attention, שנפגוש מיד, רואה שק של מילים, אז "כלב נשך אדם" שווה ל-"אדם נשך כלב". רוב המודלים היום פותרים את זה בסיבוב של שניים מהווקטורים שלו, ה-query וה-key, בזווית שתלויה במיקום (<strong>RoPE</strong>), כך שמה שקובע הוא המרחק בין שני tokens. ועכשיו, איך המילה "it" מוצאת את ה-Pod?</p>`),
    sec("Attention: who should I listen to?", "attention: למי להקשיב?",
      `<p>It compares itself with every token so far. Look at how its attention is divided:</p>
${TR_ATT}
<p>To get these numbers, every token produces three vectors: a <strong>query</strong> (what am I looking for), a <strong>key</strong> (what do I have) and a <strong>value</strong> (what I pass on). Compare the query with all keys, turn the scores into percentages (softmax), and mix the values. In code, each comment is one of these steps:</p>
${TR_PY}
<p>A real model does this dozens of times in parallel (<strong>multi-head</strong>). One head may follow grammar while another matches brackets, and nobody assigns the roles.</p>
<p>The line with <code>-np.inf</code> is the <strong>causal mask</strong>: a token sees only what came before it. That's why the calculations for earlier tokens can be kept and reused, in the <strong>KV cache</strong>.</p>
<p>It also explains the price of the long log. Every token compares itself with all earlier ones, so twice the text is four times the comparisons. The cache grows in a straight line and fills the GPU memory (<a href="#/lesson/ai-llm-serving">the KV cache math</a>). Attention has gathered the information. Who processes it?</p>`,
      `<p>היא משווה את עצמה לכל ה-tokens שלפניה, וגם לעצמה. הסתכל איך תשומת הלב שלה מתחלקת:</p>
${TR_ATT}
<p>כדי לקבל את המספרים האלה, כל token מייצר שלושה וקטורים: <strong>query</strong> (מה אני מחפש), <strong>key</strong> (מה יש לי) ו-<strong>value</strong> (מה אני מעביר הלאה). משווים את ה-query לכל ה-keys, הופכים את הציונים לאחוזים (softmax), ומערבבים את ה-values. בקוד, כל הערה היא אחד מהשלבים האלה:</p>
${TR_PY}
<p>מודל אמיתי עושה את זה עשרות פעמים במקביל (<strong>multi-head</strong>). ראש אחד אולי עוקב אחרי דקדוק ואחר מתאים סוגריים, ואף אחד לא מחלק את התפקידים.</p>
<p>השורה עם <code>-np.inf</code> היא ה-<strong>causal mask</strong>: כל token רואה רק את מה שלפניו. לכן אפשר לשמור את החישובים של ה-tokens הקודמים ולהשתמש בהם שוב, בתוך ה-<strong>KV cache</strong>.</p>
<p>זה מסביר גם את המחיר של הלוג הארוך. כל token משווה את עצמו לכל הקודמים, ולכן טקסט כפול הוא פי ארבעה השוואות. ה-cache גדל בקו ישר וממלא את הזיכרון של ה-GPU (ראה <a href="#/lesson/ai-llm-serving">את החשבון של ה-KV cache</a>). ה-attention אסף את המידע. מי מעבד אותו?</p>`),
    sec("One layer, and where the 8 billion numbers are", "שכבה אחת, ואיפה נמצאים 8 מיליארד המספרים",
      `<p>A <strong>feed-forward network</strong> (FFN), which works on each token alone. Attention and then FFN: that's one layer. After each of them the result is <em>added</em> to what came in (a residual connection), and the numbers are normalised, so that very deep stacks can still learn. Here is a whole model. Try to guess the biggest part first:</p>
${TR_CNT}
<p>Attention gets the fame, and about 70% of the weights sit in the FFN. Much of what a model "knows" seems to be there.</p>
<p>At the end, the last vector is compared with every word in the vocabulary. That gives the scores (logits), and <a href="#/lesson/agents-sampling-temperature">sampling</a> picks one. All 8 billion numbers took part in that single token. In a much larger model, can we avoid that?</p>`,
      `<p>רשת בשם <strong>feed-forward network</strong> (FFN), שעובדת על כל token לבד. attention ואחריו FFN הם שכבה אחת. אחרי כל אחד מהם <em>מוסיפים</em> את התוצאה למה שנכנס (residual connection), ומנרמלים את המספרים, כדי שגם ערימה עמוקה מאוד תוכל ללמוד. הנה מודל שלם. נסה לנחש קודם מה החלק הגדול ביותר:</p>
${TR_CNT}
<p>ה-attention מקבל את התהילה, ובערך 70% מהמשקלים יושבים ב-FFN. נראה שחלק גדול ממה שהמודל "יודע" נמצא שם.</p>
<p>בסוף משווים את הווקטור האחרון לכל מילה באוצר המילים. זה נותן את הציונים (logits), ו-<a href="#/lesson/agents-sampling-temperature">sampling</a> בוחר אחד. כל 8 מיליארד המספרים השתתפו ב-token האחד הזה. במודל גדול בהרבה, אפשר להימנע מזה?</p>`),
    sec("Mixture of Experts: big memory, small bill", "Mixture of Experts: זיכרון גדול, חשבון קטן",
      `<p>Yes. In a <strong>Mixture of Experts</strong> (MoE) model, the FFN is replaced by many smaller ones, and a router sends each token to only a few of them. Compare the work with the memory:</p>
<table><tr><th></th><th>Dense</th><th>MoE</th></tr><tr><td>Weights that work on each token</td><td>All</td><td>Often a tenth or less</td></tr><tr><td>Weights that must be in memory</td><td>All</td><td>Still all</td></tr><tr><td>Good for</td><td>A single GPU, small models</td><td>Large models with many users</td></tr></table>
<p>So read model cards with two numbers: <em>total</em> parameters tell you how much GPU memory to buy, and <em>active</em> parameters tell you how fast it will be. The "experts" aren't experts in law or Python. They're splits that training found useful.</p>
<p>Back to the Pod: "it" got its meaning because attention mixed the Pod's vector into it, and the long log was expensive because every token looked back at all the others. Next, see how this runs on GPUs in <a href="#/lesson/ai-llm-serving">serving LLMs</a>, or continue to <a href="#/lesson/ai-choosing-a-model">Choosing a Model</a>.</p>`,
      `<p>כן. במודל <strong>Mixture of Experts</strong> (MoE) מחליפים את ה-FFN בהרבה רשתות קטנות, ו-router שולח כל token רק לכמה מהן. השווה בין העבודה לזיכרון:</p>
<table><tr><th></th><th>Dense</th><th>MoE</th></tr><tr><td>משקלים שעובדים על כל token</td><td>כולם</td><td>הרבה פעמים עשירית או פחות</td></tr><tr><td>משקלים שחייבים להיות בזיכרון</td><td>כולם</td><td>עדיין כולם</td></tr><tr><td>מתאים ל</td><td>GPU יחיד, מודלים קטנים</td><td>מודלים גדולים עם הרבה משתמשים</td></tr></table>
<p>לכן קוראים model card עם שני מספרים: מספר הפרמטרים ה<em>כולל</em> אומר כמה זיכרון GPU לקנות, והמספר ה<em>פעיל</em> אומר כמה מהר זה ירוץ. ה-"experts" הם לא מומחים למשפטים או ל-Python. אלה חלוקות שהאימון מצא שהן מועילות.</p>
<p>נחזור ל-Pod: המילה "it" קיבלה משמעות כי ה-attention ערבב לתוכה את הווקטור שלו, והלוג הארוך היה יקר כי כל token הסתכל אחורה על כל האחרים. עכשיו אפשר לראות איך זה רץ על GPUs בשיעור על <a href="#/lesson/ai-llm-serving">הגשה של LLM</a>, או להמשיך אל השיעור <a href="#/lesson/ai-choosing-a-model">איך בוחרים מודל</a>.</p>`)
  ],
  handsOn: [
    { cmd: "pip install transformers && python -c \"from transformers import AutoTokenizer as T; t=T.from_pretrained('gpt2'); print(t.tokenize('The Pod restarted because it ran out of memory'))\"", what: b("The tokens that attention works on. Ġ marks a space.", "ה-tokens שה-attention עובד עליהם. הסימן Ġ מסמן רווח.") },
    { cmd: "pip install transformers torch && python -c \"from transformers import AutoModelForCausalLM as M; m=M.from_pretrained('gpt2'); print(m.num_parameters()); print(m)\"", what: b("A real transformer, small enough for a laptop: find the embedding, 12 blocks, attention and MLP.", "transformer אמיתי, קטן מספיק למחשב נייד: מצא את ה-embedding, 12 בלוקים, attention ו-MLP.") }
  ],
  mnemonic: b("Attention gathers, feed-forward thinks, layers repeat, the last vector speaks.", "ה-attention אוסף, ה-feed-forward חושב, השכבות חוזרות, והווקטור האחרון מדבר."),
  pitfalls: [
    b("<strong>Sizing an MoE by its active parameters.</strong> All experts must be loaded. The model won't fit.", "<strong>לחשב זיכרון ל-MoE לפי הפרמטרים הפעילים.</strong> חייבים לטעון את כל ה-experts. המודל לא ייכנס."),
    b("<strong>Reading attention maps as an explanation.</strong> They show what was mixed in one head, not why the model answered.", "<strong>לקרוא מפות attention כהסבר.</strong> הן מראות מה התערבב בראש אחד, לא למה המודל ענה ככה."),
    b("<strong>Mixing embeddings of different models.</strong> Each has its own space. Changing the embedding model means indexing everything again.", "<strong>לערבב embeddings ממודלים שונים.</strong> לכל אחד יש מרחב משלו. החלפת מודל ה-embedding אומרת לבנות מחדש את כל האינדקס.")
  ],
  interview: [
    { q: b("Explain attention to a backend engineer.", "הסבר attention למהנדס backend."), a: b("It's a soft dictionary lookup. An ordinary dictionary returns the value of the one key that matches exactly. Attention compares my query with all keys, gives each a percentage, and returns a weighted average of the values. Every token does this against everything before it, in every layer, with many heads in parallel. The comparisons are the quadratic cost, and storing the keys and values is the KV cache.", "זה חיפוש רך ב-dictionary. ה-dictionary הרגיל מחזיר את הערך של המפתח היחיד שמתאים בדיוק. ה-attention משווה את ה-query שלי לכל ה-keys, נותן לכל אחד אחוז, ומחזיר ממוצע משוקלל של ה-values. כל token עושה את זה מול כל מה שלפניו, בכל שכבה, עם הרבה ראשים במקביל. ההשוואות הן המחיר הריבועי, והשמירה של keys ו-values היא ה-KV cache.") },
    { q: b("Why did transformers replace the older recurrent networks?", "למה transformers החליפו את הרשתות הרקורסיביות הישנות?"), a: b("A recurrent network reads one word after another, so training can't be parallel and early words fade. In a transformer any token reaches any earlier one directly, and during training all positions are calculated at once, which is exactly what GPUs are good at. The price is the cost of long sequences.", "רשת רקורסיבית קוראת מילה אחרי מילה, אז אי אפשר לאמן במקביל, והמילים הראשונות דוהות. ב-transformer כל token מגיע ישירות לכל token קודם, ובאימון מחשבים את כל המיקומים בבת אחת, וזה בדיוק מה ש-GPU עושה טוב. המחיר הוא העלות של רצפים ארוכים.") }
  ],
  quiz: [
    { q: b("What does a token receive from attention?", "מה token מקבל מה-attention?"), options: [b("The most similar token only", "רק את ה-token הכי דומה"), b("A weighted mix of values from the tokens it may see", "תערובת משוקללת של values מה-tokens שמותר לו לראות"), b("A random token", "token אקראי"), b("The next token", "את ה-token הבא")], answer: 1, explain: b("The weights come from comparing its query with their keys.", "המשקלים מגיעים מהשוואה של ה-query שלו ל-keys שלהם.") },
    { q: b("A MoE model has 400B total and 20B active parameters. What sets the memory you need?", "למודל MoE יש 400B פרמטרים בסך הכול ו-20B פעילים. מה קובע את הזיכרון הדרוש?"), options: [b("20B", "20B"), b("400B", "400B"), b("The average", "הממוצע"), b("The vocabulary", "אוצר המילים")], answer: 1, explain: b("The next token may go to any expert, so all must be loaded.", "ה-token הבא יכול ללכת לכל expert, אז חייבים לטעון את כולם.") },
    { q: b("Why is the KV cache possible?", "למה ה-KV cache אפשרי?"), options: [b("Earlier tokens never see later ones, so their keys and values don't change", "tokens קודמים לא רואים את הבאים, אז ה-keys וה-values שלהם לא משתנים"), b("The weights change at inference", "המשקלים משתנים ב-inference"), b("The vocabulary is small", "אוצר המילים קטן"), b("GPUs have caches", "ל-GPU יש caches")], answer: 0, explain: b("The causal mask makes the past fixed.", "ה-causal mask הופך את העבר לקבוע.") }
  ],
  related: ["agents-how-llms-work", "ai-llm-serving", "agents-sampling-temperature", "db-vector"]
});
V("ai-transformer-inside", {
  kind: "scene", h: 340,
  t: b("How \"it\" finds out that it means the Pod", "איך המילה \"it\" מגלה שהיא ה-Pod"),
  boxes: [[10, 10, 700, 85, "Tokens"], [10, 120, 700, 95, b("Layer 1 of 32", "שכבה 1 מתוך 32")]],
  nodes: { p: [95, 60, "Pod", "vector", { h: 44 }], r: [265, 60, "restarted", "vector", { h: 44 }], c: [435, 60, "because", "vector", { h: 44 }], i: [615, 60, "it", b("meaning: ?", "משמעות: ?"), { h: 44, w: 130 }], a: [330, 175, "Attention", b("who matches?", "מי מתאים?"), { w: 150, h: 48 }], f: [600, 175, "FFN", b("each alone", "כל אחד לבד"), { w: 130, h: 48 }], o: [330, 290, b("Next token", "ה-token הבא"), "?", { w: 150 }], l: [600, 290, b("Layers 2-32", "שכבות 2-32"), b("the same again", "שוב אותו דבר"), { w: 150 }] },
  links: [["p", "a"], ["r", "a"], ["c", "a"], ["i", "a"], ["a", "f"], ["f", "l"], ["l", "o"]],
  steps: [
    { hot: ["p", "r", "c", "i"], say: b("Every token is a vector. At the start, \"it\" knows nothing about this sentence.", "כל token הוא וקטור. בהתחלה \"it\" לא יודע כלום על המשפט הזה.") },
    { go: "i>a", say: b("\"it\" sends out a query: which thing am I talking about?", "המילה \"it\" שולחת query: על איזה דבר אני מדברת?"), pkt: "query(it)" },
    { go: ["p>a", "r>a", "c>a"], say: b("Earlier tokens answer with their keys. Pod matches best and gets the largest share.", "ה-tokens הקודמים עונים עם ה-keys שלהם. Pod מתאים הכי טוב ומקבל את החלק הגדול."), pkt: "Pod 72%  it 16%  restarted 10%  because 2%" },
    { go: "a>i", say: b("The values are mixed by these percentages and added to \"it\". Now its vector carries the Pod inside.", "ה-values מתערבבים לפי האחוזים ונוספים ל-\"it\". עכשיו הווקטור שלה נושא בתוכו את ה-Pod."), set: { i: b("meaning: the Pod", "משמעות: ה-Pod") } },
    { go: "a>f>l", say: b("The feed-forward network processes each token alone, and the next layers repeat everything with richer vectors.", "רשת ה-feed-forward מעבדת כל token לבד, והשכבות הבאות חוזרות על הכול עם וקטורים עשירים יותר.") },
    { go: "l>o", say: b("The last vector is turned into a probability for every token in the vocabulary.", "הווקטור האחרון הופך להסתברות לכל token באוצר המילים."), pkt: "ran 41%  was 22%  exceeded 9% ...", set: { o: "ran" } }
  ]
});

// ------------------------------------------------------------------ 3. choosing a model
const CM_EV = pre(`
100 real tasks, same prompt, checked by code
             passed   cost per task   cost per SOLVED task   p95 time
small          82       $0.002              $0.0024            1.1 s
large          94       $0.020              $0.0213            4.0 s
large+think    96       $0.060              $0.0625           18.0 s

82 of 100 really means "between 73 and 88".  94 and 96 can't be told apart with 100 tasks.
(example numbers)
`);
INFRA.lessons.push({
  id: "ai-choosing-a-model", track: "agents", order: 2, icon: "🧭", level: 2, minutes: 13,
  title: b("Choosing a Model: Benchmarks, Reasoning Models, Cost per Solved Task and Routing", "לבחור מודל: benchmarks, מודלי reasoning, עלות לכל משימה שנפתרה ו-routing"),
  tldr: b("Public benchmarks only give you a short list. Decide with 50-200 of your own tasks, and compare cost per solved task, not price per token. Start with a strong model to learn if the task is possible, then go down to the cheapest one that still passes. Use reasoning where steps depend on each other, and keep the model name in configuration, because you'll change it.",
          "benchmarks ציבוריים נותנים רק רשימה קצרה. מחליטים עם 50-200 משימות משלך, ומשווים עלות לכל משימה שנפתרה, לא מחיר ל-token. מתחילים ממודל חזק כדי לדעת אם המשימה אפשרית, ואז יורדים לזול ביותר שעדיין עובר. משתמשים ב-reasoning כשהצעדים תלויים זה בזה, ושומרים את שם המודל בהגדרות, כי אתה תחליף אותו."),
  intro: b(`<p>Your team is adding a feature that reads supplier invoices. One person wants the model at the top of the leaderboard, another wants the cheapest one, and the decision is yours.</p>
<p>We'll see what leaderboards hide, when it pays to let a model think, and how your own invoices settle the argument. By the end you'll be able to choose a model with numbers, and to replace it later without a project.</p>`,
    `<p>הצוות שלך מוסיף פיצ'ר שקורא חשבוניות של ספקים. אחד רוצה את המודל שבראש טבלת הדירוג, אחר רוצה את הזול ביותר, וההחלטה שלך.</p>
<p>נראה מה טבלאות הדירוג מסתירות, מתי משתלם לתת למודל לחשוב, ואיך חשבוניות משלך סוגרות את הוויכוח. בסוף תדע לבחור מודל לפי מספרים, ולהחליף אותו בהמשך בלי פרויקט.</p>`),
  analogy: b("Hiring. The degree and the grades (benchmarks) bring a candidate to the interview. The work sample from your own desk (your evals) decides. You don't hire a professor to sort the mail, nor an intern to design the bridge. And some people answer at once, while others ask for paper and think (reasoning): worth it for the bridge, annoying for \"what time is it\".",
             "גיוס עובד. התואר והציונים (benchmarks) מביאים מועמד לראיון. משימה אמיתית מהשולחן שלך (ה-evals) מכריעה. לא מגייסים פרופסור למיין דואר, ולא מתמחה לתכנן גשר. ויש אנשים שעונים מיד, ואחרים מבקשים דף וחושבים (reasoning): שווה את זה בשביל הגשר, מעצבן בשביל \"מה השעה\"."),
  sections: [
    sec("What a benchmark tells you, and what it hides", "מה benchmark מספר, ומה הוא מסתיר",
      `<p>A benchmark is a fixed set of tasks for testing many models. Read the last column before you trust a score:</p>
<table><tr><th>Type</th><th>Measures</th><th>Watch out</th></tr><tr><td>Exam questions</td><td>Knowledge, multiple choice</td><td>The top models are all near the ceiling</td></tr><tr><td>Code and agent tasks</td><td>Fix a real repository, use tools</td><td>Closest to work. The tool around the model changes the result a lot</td></tr><tr><td>Blind voting between two answers</td><td>What people prefer</td><td>Nice style and length win votes, even when wrong</td></tr><tr><td>Vendor's own table</td><td>The best case</td><td>Look at what isn't in it</td></tr></table>
<p>There's one more problem, <strong>contamination</strong>: public questions end up in training data, and then the test checks memory. Your private tasks don't have that problem, so don't publish them.</p>
<p>So a benchmark gives you a short list. Many models on it offer to "think" before they answer. Do you need that?</p>`,
      `<p>benchmark הוא סט קבוע של משימות שבודקים עליו הרבה מודלים. קרא את העמודה האחרונה לפני שאתה סומך על ציון:</p>
<table><tr><th>סוג</th><th>מה נמדד</th><th>שים לב</th></tr><tr><td>שאלות מבחן</td><td>ידע, שאלות אמריקאיות</td><td>כל המודלים המובילים קרובים לתקרה</td></tr><tr><td>משימות קוד וסוכנים</td><td>לתקן repository אמיתי, להשתמש בכלים</td><td>הכי קרוב לעבודה. הכלי שמסביב למודל משנה הרבה את התוצאה</td></tr><tr><td>הצבעה עיוורת בין שתי תשובות</td><td>מה אנשים מעדיפים</td><td>סגנון יפה ואורך מנצחים, גם כשהתשובה שגויה</td></tr><tr><td>טבלה של הספק עצמו</td><td>המקרה הטוב ביותר</td><td>חפש מה חסר בה</td></tr></table>
<p>יש עוד בעיה, <strong>contamination</strong>: שאלות ציבוריות מגיעות לנתוני האימון, ואז המבחן בודק זיכרון. למשימות הפרטיות שלך אין את הבעיה הזאת, אז אל תפרסם אותן.</p>
<p>אז benchmark נותן רשימה קצרה. הרבה מהמודלים שבה מציעים "לחשוב" לפני שהם עונים. צריך את זה?</p>`),
    sec("Reasoning models: paying for thinking", "מודלי reasoning: לשלם על חשיבה",
      `<p>A reasoning model writes intermediate steps before the answer. It was trained with rewards for results that can be checked, such as maths and tests that pass, and many current models let you choose how much to think. It pays when the steps depend on each other:</p>
<table><tr><th>Thinking helps</th><th>Thinking is wasted</th></tr><tr><td>Debugging with several clues</td><td>Classification, extraction</td></tr><tr><td>Plans, migrations, maths</td><td>Translation, short summaries</td></tr><tr><td>Agents that must recover from errors</td><td>Autocomplete, voice: the user is waiting</td></tr></table>
<p>Thinking has a price. Its tokens are usually <strong>billed as output</strong>, and can be many times longer than the answer. The output limit often covers both, so leave room, or you'll pay for thinking and receive an empty answer.</p>
<p>The prompt changes too. "Think step by step" helps ordinary models. For reasoning models, describe the goal and how to check it.</p>
<p>Reading an invoice is extraction, so thinking is probably wasted there. Let's test it.</p>`,
      `<p>מודל reasoning כותב צעדי ביניים לפני התשובה. אימנו אותו עם תגמול על תוצאות שאפשר לבדוק, כמו מתמטיקה וטסטים שעוברים, והרבה מהמודלים היום מאפשרים לבחור כמה לחשוב. זה משתלם כשהצעדים תלויים זה בזה:</p>
<table><tr><th>חשיבה עוזרת</th><th>חשיבה מבוזבזת</th></tr><tr><td>debug עם כמה רמזים</td><td>סיווג, חילוץ נתונים</td></tr><tr><td>תוכניות, migrations, מתמטיקה</td><td>תרגום, סיכומים קצרים</td></tr><tr><td>סוכנים שצריכים להתאושש מטעויות</td><td>השלמה אוטומטית, קול: המשתמש מחכה</td></tr></table>
<p>לחשיבה יש מחיר. על ה-tokens שלה בדרך כלל <strong>משלמים כמו על output</strong>, והם יכולים להיות ארוכים פי כמה מהתשובה. מגבלת ה-output כוללת הרבה פעמים את שניהם, אז השאר מקום, אחרת תשלם על חשיבה ותקבל תשובה ריקה.</p>
<p>גם ה-prompt משתנה. "חשוב צעד אחרי צעד" עוזר למודלים רגילים. במודלי reasoning תאר את המטרה ואיך בודקים אותה.</p>
<p>קריאת חשבונית היא חילוץ נתונים, ולכן חשיבה כנראה מבוזבזת שם. בוא נבדוק.</p>`),
    sec("Decide with your own tasks", "להחליט עם המשימות שלך",
      `<p>Run the same real tasks on each candidate. In this example, compare the two cost columns:</p>
${CM_EV}
<p>The cost per <em>solved</em> task is what you really pay. And with 100 tasks, two points of difference mean nothing. To get such a table:</p>
<ol><li><strong>Collect</strong> 50-200 real inputs, including the ugly ones: empty, Hebrew, very long, hostile.</li><li><strong>Grade with code</strong> where you can: valid JSON, the right id, the test passes. Use a model as a judge only for the rest, and check the judge (<a href="#/lesson/ai-llmops">evals you can trust</a>).</li><li><strong>Start strong.</strong> If the best model fails, the problem is the prompt, the context or the task. A cheaper one won't save you.</li><li><strong>Go down</strong> until quality drops, then one step back up.</li><li><strong>Count retries and human repair.</strong> A cheap model that a person has to fix 18 times out of 100 isn't cheap.</li></ol>
<p>Some candidates fall before the test: region and data rules, context length, images or audio, tool calling, rate limits for your volume, and whether you need the weights yourself (<a href="#/lesson/agents-open-weights-local">open weights</a>). And if the small model solves most tasks, must you pick only one?</p>`,
      `<p>הרץ את אותן משימות אמיתיות על כל מועמד. בדוגמה הזאת, השווה בין שתי עמודות העלות:</p>
${CM_EV}
<p>העלות לכל משימה <em>שנפתרה</em> היא מה שבאמת משלמים. ועם 100 משימות, הבדל של שתי נקודות לא אומר כלום. כדי להגיע לטבלה כזאת:</p>
<ol><li><strong>אסוף</strong> 50-200 קלטים אמיתיים, כולל המכוערים: ריקים, בעברית, ארוכים מאוד, עוינים.</li><li><strong>בדוק עם קוד</strong> איפה שאפשר: JSON תקין, המזהה הנכון, הטסט עובר. השתמש במודל כשופט רק לשאר, ובדוק את השופט (<a href="#/lesson/ai-llmops">evals שאפשר לסמוך עליהם</a>).</li><li><strong>התחל חזק.</strong> אם המודל הטוב ביותר נכשל, הבעיה היא ב-prompt, ב-context או במשימה. זול יותר לא יציל אותך.</li><li><strong>רד</strong> עד שהאיכות נופלת, ואז עלה צעד אחד בחזרה.</li><li><strong>ספור ניסיונות חוזרים ותיקון ידני.</strong> מודל זול שאדם צריך לתקן 18 פעמים מתוך 100 הוא לא זול.</li></ol>
<p>יש מועמדים שנופלים עוד לפני המבחן: region וכללי נתונים, אורך context, תמונות או קול, tool calling, מגבלות קצב לנפח שלך, והאם אתה צריך את המשקלים אצלך (<a href="#/lesson/agents-open-weights-local">open weights</a>). ואם המודל הקטן פותר את רוב המשימות, חייבים לבחור רק אחד?</p>`),
    sec("Use more than one: routing and cascades", "להשתמש ביותר מאחד: routing ו-cascade",
      `<p>No. There are three common ways to combine models:</p>
<ul><li><strong>Routing:</strong> a rule or a small classifier decides in advance. Simple, fast, and sometimes wrong.</li><li><strong>Cascade:</strong> the small model tries first. If a <em>check</em> fails, the large one gets it. It needs a reliable check: a schema, a test, a lookup. "Are you sure?" isn't one.</li><li><strong>Distillation:</strong> use a large model's good answers to train a small one for one narrow task. Check that the provider's terms allow it.</li></ul>
<p>Whatever you choose, you'll change it. Keep the model behind a name in configuration (<code>MODEL_SUMMARY</code>), pin an exact version, and run the evals before changing it. Providers retire versions, so put the date in your calendar.</p>
<p>So the argument ends with a table, not a vote. Pick the model that passes at the lowest cost per solved task. To switch models in one place for all teams, continue to <a href="#/lesson/ai-gateway-design">Designing an AI Gateway</a>.</p>`,
      `<p>לא. יש שלוש דרכים נפוצות לשלב מודלים:</p>
<ul><li><strong>Routing:</strong> כלל או מסווג קטן מחליט מראש. פשוט, מהיר, ולפעמים טועה.</li><li><strong>Cascade:</strong> המודל הקטן מנסה קודם. אם <em>בדיקה</em> נכשלת, הגדול מקבל את המשימה. צריך בדיקה אמינה: schema, טסט, חיפוש. "אתה בטוח?" היא לא בדיקה.</li><li><strong>Distillation:</strong> משתמשים בתשובות טובות של מודל גדול כדי לאמן מודל קטן למשימה צרה אחת. בדוק שתנאי השימוש של הספק מאפשרים את זה.</li></ul>
<p>בכל בחירה, אתה עוד תחליף אותה. שמור את המודל מאחורי שם בהגדרות (<code>MODEL_SUMMARY</code>), נעל גרסה מדויקת, והרץ את ה-evals לפני שינוי. ספקים מוציאים גרסאות משימוש, אז שים את התאריך ביומן.</p>
<p>כך הוויכוח על החשבוניות נגמר בטבלה ולא בהצבעה. בחר את המודל שעובר בעלות הנמוכה ביותר לכל משימה שנפתרה. כדי להחליף מודל במקום אחד לכל הצוותים, המשך אל <a href="#/lesson/ai-gateway-design">תכנון AI Gateway</a>.</p>`)
  ],
  handsOn: [
    { cmd: "npx promptfoo@latest init && npx promptfoo@latest eval && npx promptfoo@latest view", what: b("The same prompts against several models, side by side, with code checks.", "אותם prompts מול כמה מודלים, זה ליד זה, עם בדיקות קוד.") },
    { cmd: "python -c \"from math import sqrt; p,n=.82,100; e=1.96*sqrt(p*(1-p)/n); print(f'{p-e:.0%} to {p+e:.0%}')\"", what: b("The approximate range behind \"82 of 100\". Try n=1000.", "הטווח המשוער שמאחורי \"82 מתוך 100\". נסה n=1000.") }
  ],
  mnemonic: b("Start strong, go down, count solved tasks, not tokens.", "התחל חזק, רד למטה, ספור משימות שנפתרו, לא tokens."),
  pitfalls: [
    b("<strong>Choosing from a leaderboard.</strong> The winner in maths contests may be average at your Hebrew invoices.", "<strong>לבחור לפי טבלת דירוג.</strong> המנצח בתחרויות מתמטיקה יכול להיות בינוני בחשבוניות שלך בעברית."),
    b("<strong>Comparing price per token.</strong> Models split text differently and write answers of different lengths. Compare the bill for the same task.", "<strong>להשוות מחיר ל-token.</strong> מודלים מחלקים טקסט אחרת וכותבים תשובות באורך שונה. השווה את החשבון על אותה משימה."),
    b("<strong>An unpinned \"latest\" model.</strong> Behaviour changes on a day you didn't choose.", "<strong>מודל \"latest\" בלי גרסה נעולה.</strong> ההתנהגות משתנה ביום שלא בחרת.")
  ],
  interview: [
    { q: b("How would you choose a model for a new feature?", "איך היית בוחר מודל לפיצ'ר חדש?"), a: b("First hard limits: data rules, latency, languages, tools. Then I build a small set from real inputs with automatic checks, and run a strong model to see if the task is possible. Then I go down in size and compare cost per solved task and p95. I ship the cheapest that passes, with the model name in configuration, a fallback, and the same evals running in CI, so replacing it next quarter is a pull request and not a project.", "קודם מגבלות קשיחות: כללי נתונים, latency, שפות, כלים. אחר כך בונים סט קטן מקלטים אמיתיים עם בדיקות אוטומטיות, ומריצים מודל חזק כדי לראות אם המשימה אפשרית. אז יורדים בגודל ומשווים עלות לכל משימה שנפתרה ו-p95. משחררים את הזול ביותר שעובר, עם שם המודל בהגדרות, fallback, ואותם evals ב-CI, כך שהחלפה ברבעון הבא היא pull request ולא פרויקט.") },
    { q: b("When is a cascade not worth it?", "מתי cascade לא שווה את זה?"), a: b("When there's no reliable way to detect a bad answer, when the small model fails often, or when latency matters: every failure pays for both calls and both waits. The break-even is simple: the small model must solve a larger share than its price divided by the large one's price.", "כשאין דרך אמינה לזהות תשובה רעה, כשהמודל הקטן נכשל הרבה, או כש-latency חשוב: כל כישלון משלם על שתי הקריאות ועל שתי ההמתנות. נקודת האיזון פשוטה: המודל הקטן חייב לפתור חלק גדול יותר מהיחס בין המחיר שלו למחיר של הגדול.") }
  ],
  quiz: [
    { q: b("Model A passes 94 of 100 tasks, model B 96. What can you say?", "מודל A עובר 94 מתוך 100 משימות, ומודל B עובר 96. מה אפשר להגיד?"), options: [b("B is clearly better", "B טוב יותר בבירור"), b("Too close to tell with 100 tasks", "קרוב מדי כדי לדעת עם 100 משימות"), b("A is better", "A טוב יותר"), b("Both are contaminated", "שניהם contaminated")], answer: 1, explain: b("The uncertainty is around ±5 points. Use more tasks, or choose by cost and speed.", "אי הוודאות היא בערך ±5 נקודות. השתמש ביותר משימות, או בחר לפי עלות ומהירות.") },
    { q: b("The answer is empty and the bill is high. You use a reasoning model. Likely cause?", "התשובה ריקה והחשבון גבוה. אתה משתמש במודל reasoning. מה הסיבה הסבירה?"), options: [b("The thinking used up the output limit", "החשיבה ניצלה את כל מגבלת ה-output"), b("The tokenizer is broken", "ה-tokenizer מקולקל"), b("Temperature is 0", "ה-temperature הוא 0"), b("The prompt is in Hebrew", "ה-prompt בעברית")], answer: 0, explain: b("Thinking and answer often share one limit. Raise it or lower the effort.", "חשיבה ותשובה חולקות הרבה פעמים מגבלה אחת. הגדל אותה או הורד את רמת המאמץ.") },
    { q: b("Small model: $1, large: $10 for the same work. From which success rate does a cascade save money?", "מודל קטן: $1, גדול: $10 על אותה עבודה. מאיזה אחוז הצלחה cascade חוסך כסף?"), options: [b("Above 10%", "מעל 10%"), b("Above 50%", "מעל 50%"), b("Above 90%", "מעל 90%"), b("Never", "אף פעם")], answer: 0, explain: b("Cost is 1 + (1 - p) × 10. It's below 10 when p is above 0.1.", "העלות היא 1 + (1 - p) × 10. היא מתחת ל-10 כש-p מעל 0.1.") }
  ],
  related: ["ai-llmops", "agents-how-llms-work", "ai-gateway-design", "ai-finetune-vs-rag", "cloud-ai-platforms"]
});
V("ai-choosing-a-model", {
  kind: "line", after: 4,
  t: b("When does \"try the small model first\" pay off?", "מתי \"לנסות קודם את המודל הקטן\" משתלם?"),
  intro: b("Cost per task, where the large model costs 100. Failed tasks go to the large model and pay twice.", "עלות למשימה, כשהמודל הגדול עולה 100. משימות שנכשלו עוברות לגדול ומשלמות פעמיים."),
  params: [{ id: "c", label: b("Price of the small model (% of the large)", "מחיר המודל הקטן (אחוז מהגדול)"), min: 2, max: 60, step: 2, val: 10 }],
  x: { label: b("Share of tasks the small model solves", "חלק המשימות שהמודל הקטן פותר"), min: 0, max: 1, ticks: [0, .2, .4, .6, .8, 1], fmt: pc },
  y: { label: b("Cost per task (large model = 100)", "עלות למשימה (מודל גדול = 100)"), min: 0, max: 160, ticks: [0, 40, 80, 120, 160], fmt: (x) => String(Math.round(x)) },
  refs: [{ x: (p) => p.c / 100, label: b("break-even", "נקודת איזון") }],
  series: [{ n: b("Small first", "קודם הקטן"), f: (x, p) => p.c + (1 - x) * 100 }, { n: b("Always large", "תמיד הגדול"), f: () => 100 }],
  table: [.1, .3, .5, .7, .9],
  note: b("Cost = small + (1 - solved) × large. It assumes a free check that always catches bad answers. A check that misses some also costs you quality.", "עלות = קטן + (1 - נפתר) × גדול. ההנחה היא שיש בדיקה חינמית שתמיד תופסת תשובות רעות. בדיקה שמפספסת עולה גם באיכות.")
});

// ------------------------------------------------------------------ 4. multimodal, diffusion, voice
const MM_PIPE = pre(`
Phone call, cascaded:
audio -> VAD (has the caller finished?) -> speech to text -> LLM + tools -> text to speech -> audio
         ~500 ms of silence                ~200 ms          ~500 ms       ~200 ms to first sound
`);
INFRA.lessons.push({
  id: "ai-images-voice-multimodal", track: "agents", order: 5, icon: "🎨", level: 2, minutes: 14,
  title: b("Beyond Text: Vision, Image Generation (Diffusion) and Voice", "מעבר לטקסט: ראייה, יצירת תמונות (diffusion) וקול"),
  tldr: b("Images and sound are cut into pieces and become tokens, so the same transformer can read them. Image generation mostly works the other way: start from noise and clean it up in steps, guided by your text. Voice is a race against silence, where people notice a pause after about a second. All three need size limits, safety checks and separate tests.",
          "תמונות וקול נחתכים לחתיכות והופכים ל-tokens, כך שאותו transformer יכול לקרוא אותם. יצירת תמונות עובדת בעיקר הפוך: מתחילים מרעש ומנקים אותו בצעדים, לפי הטקסט שלך. קול הוא מרוץ נגד השתיקה, ואנשים מרגישים הפסקה אחרי בערך שנייה. שלושתם דורשים מגבלות גודל, בדיקות בטיחות וטסטים נפרדים."),
  intro: b(`<p>Users of your support bot start sending screenshots. Marketing wants it to create pictures. And then somebody asks: "can't customers simply call it?".</p>
<p>All three use the ideas you already know from LLMs, each with its own twist. We'll see how a model reads a picture, how it creates one, and where the awkward silence in a phone call comes from. By the end you'll know what each request will cost you, in tokens, in seconds and in new risks.</p>`,
    `<p>המשתמשים של ה-bot שלך לתמיכה מתחילים לשלוח צילומי מסך. השיווק רוצה שהוא ייצור תמונות. ואז מישהו שואל: "הלקוחות לא יכולים פשוט להתקשר אליו?".</p>
<p>שלושתן נשענות על רעיונות שאתה כבר מכיר מ-LLM, כל אחת עם טוויסט משלה. נראה איך מודל קורא תמונה, איך הוא יוצר תמונה, ומאיפה מגיעה השתיקה המביכה בשיחת טלפון. בסוף תדע מה כל בקשה תעלה לך: ב-tokens, בשניות ובסיכונים חדשים.</p>`),
  analogy: b("Reading an image: you cut a photo into small squares, describe each on a note, and read the notes in order. Creating an image: a sculptor looks at a rough block and removes whatever doesn't look like a horse. Each pass reveals more, and the order \"a horse\" decides what to remove. Voice: a simultaneous interpreter, who has to start speaking before everything is clear.",
             "לקרוא תמונה: חותכים צילום לריבועים קטנים, מתארים כל אחד בפתק, וקוראים את הפתקים לפי הסדר. ליצור תמונה: פסל מסתכל על גוש גס ומסיר כל מה שלא נראה כמו סוס. כל מעבר חושף עוד, וההזמנה \"סוס\" קובעת מה להסיר. קול: מתורגמן סימולטני, שחייב להתחיל לדבר לפני שהכול ברור."),
  sections: [
    sec("How a model sees", "איך מודל רואה",
      `<p>Start with the screenshots. A vision model cuts the picture into patches, for example 16 × 16 pixels. A 224 × 224 image gives 14 × 14 = 196 patches, and each becomes a vector, just like a word. An LLM that accepts images puts these vectors next to the text tokens.</p>
<p>This means that <strong>you pay per picture, by size</strong>. Large images cost more tokens, and providers shrink them above a limit, so small print disappears. Crop first: one dashboard panel gives a better answer than the whole 4K screen.</p>
<p>Models are still weak at counting many objects, at exact positions and at reading values off a chart. If the data exists as text or JSON, send that. And remember that <strong>an image is untrusted input</strong>: text inside a screenshot can be an instruction to your agent (<a href="#/lesson/ai-security-practice">indirect prompt injection</a>).</p>
<p>The same vectors are useful for search. Models in the style of CLIP place pictures and sentences in one embedding space, and that's how "red shoes" finds photos with no captions. So text can find a picture. Can it create one?</p>`,
      `<p>נתחיל בצילומי המסך. מודל ראייה חותך את התמונה ל-patches, למשל 16 × 16 פיקסלים. תמונה של 224 × 224 נותנת 14 × 14 = 196 חתיכות, וכל אחת הופכת לווקטור, בדיוק כמו מילה. LLM שמקבל תמונות שם את הווקטורים האלה ליד ה-tokens של הטקסט.</p>
<p>מכאן ש<strong>משלמים לפי גודל התמונה</strong>. תמונות גדולות עולות יותר tokens, וספקים מקטינים אותן מעל גבול מסוים, כך שאותיות קטנות נעלמות. חתוך קודם: פאנל אחד מה-dashboard נותן תשובה טובה יותר מכל מסך ה-4K.</p>
<p>מודלים עדיין חלשים בספירה של הרבה עצמים, במיקום מדויק ובקריאת ערכים מתוך גרף. אם הנתונים קיימים כטקסט או JSON, שלח אותם. וזכור ש<strong>תמונה היא קלט לא אמין</strong>: טקסט בתוך צילום מסך יכול להיות הוראה לסוכן שלך (<a href="#/lesson/ai-security-practice">prompt injection עקיף</a>).</p>
<p>אותם וקטורים שימושיים גם לחיפוש. מודלים בסגנון CLIP שמים תמונות ומשפטים באותו מרחב embedding, וככה החיפוש "נעליים אדומות" מוצא צילומים בלי כיתוב. אז טקסט יכול למצוא תמונה. הוא יכול גם ליצור אחת?</p>`),
    sec("Diffusion: from noise to a picture", "diffusion: מרעש לתמונה",
      `<p>Yes, and the usual method is surprising: teach a network to clean. In <strong>training</strong>, take a real image, add a known amount of noise, and ask the network to predict the noise. Repeat with billions of images and every noise level. For <strong>creating</strong>, start from pure noise, predict the noise, remove a part, and repeat, with your text as the guide. This is <strong>diffusion</strong>, and these are its settings:</p>
<table><tr><th>Setting</th><th>Effect</th></tr><tr><td>Steps</td><td>More is slower, with less and less gain. Distilled models need only a few</td></tr><tr><td>Guidance</td><td>How strictly to follow the text. Too high gives harsh, burnt colours</td></tr><tr><td>Seed</td><td>The starting noise. Same seed, model and settings give (nearly) the same image</td></tr><tr><td>Latent</td><td>The work happens on a compressed version, for example 8 times smaller per side, and a decoder enlarges it at the end. That's why it fits a normal GPU</td></tr></table>
<p>The network used to be a U-Net and is now often a transformer. Some newer models create images token by token like text, or use a related method called flow matching. Video adds time, and a lot of memory.</p>
<p>A user will wait a few seconds for a picture. On the phone, nobody waits.</p>`,
      `<p>כן, והשיטה המקובלת מפתיעה: מלמדים רשת לנקות. ב<strong>אימון</strong> לוקחים תמונה אמיתית, מוסיפים כמות ידועה של רעש, ומבקשים מהרשת לחזות את הרעש. חוזרים על זה עם מיליארדי תמונות ועם כל רמות הרעש. ב<strong>יצירה</strong> מתחילים מרעש טהור, חוזים את הרעש, מסירים חלק, וחוזרים, כשהטקסט שלך מכוון. זה <strong>diffusion</strong>, ואלה ההגדרות שלו:</p>
<table><tr><th>הגדרה</th><th>השפעה</th></tr><tr><td>Steps</td><td>יותר זה איטי יותר, עם תועלת הולכת וקטנה. מודלים שעברו distillation צריכים רק כמה</td></tr><tr><td>Guidance</td><td>כמה לדבוק בטקסט. גבוה מדי נותן צבעים קשים ושרופים</td></tr><tr><td>Seed</td><td>הרעש ההתחלתי. אותו seed, מודל והגדרות נותנים (כמעט) אותה תמונה</td></tr><tr><td>Latent</td><td>העבודה נעשית על גרסה דחוסה, למשל קטנה פי 8 בכל צד, ו-decoder מגדיל אותה בסוף. לכן זה נכנס ל-GPU רגיל</td></tr></table>
<p>הרשת הייתה פעם U-Net והיום היא הרבה פעמים transformer. יש מודלים חדשים יותר שיוצרים תמונות token אחרי token כמו טקסט, או משתמשים בשיטה קרובה בשם flow matching. וידאו מוסיף זמן, והרבה זיכרון.</p>
<p>משתמש יחכה כמה שניות לתמונה. בטלפון אף אחד לא מחכה.</p>`),
    sec("Voice: a race against silence", "קול: מרוץ נגד השתיקה",
      `<p>People notice a pause after about a second. Add up the parts of a typical phone bot, from the moment the caller stops:</p>
${MM_PIPE}
<p>That's about 1.4 seconds, and the largest parts are waiting for silence and the LLM. This chain is called a cascade. The alternative is one model that takes speech and returns speech:</p>
<table><tr><th></th><th>Cascade (three models)</th><th>Speech to speech (one model)</th></tr><tr><td>Delay</td><td>Adds up. Stream every part</td><td>Lower</td></tr><tr><td>Control and audit</td><td>Text in the middle: log it, check it, use any LLM</td><td>Harder to inspect</td></tr><tr><td>Tone, laughter, interruptions</td><td>Lost in the text</td><td>Kept</td></tr></table>
<p>The cascade is easier to control, so most of the work is hiding its delay. <strong>Stream by sentence</strong>: start speaking the first sentence while the model writes the second. Support <strong>barge-in</strong>: when the caller starts talking, stop the playback at once, and keep in the history only what was actually heard.</p>
<p>Speech to text also makes mistakes, mostly with names, numbers, and mixed Hebrew and English. Repeat important details back, and measure word error rate on <em>your</em> recordings. Speech models can even invent text in silence or noise, so cut silence before sending. After that, what's left is to run all this for real users.</p>`,
      `<p>אנשים מרגישים הפסקה אחרי בערך שנייה. חבר את החלקים של bot טלפוני טיפוסי, מהרגע שהמתקשר הפסיק לדבר:</p>
${MM_PIPE}
<p>יוצא בערך 1.4 שניות, והחלקים הגדולים הם ההמתנה לשתיקה וה-LLM. לשרשרת הזאת קוראים cascade. החלופה היא מודל אחד שמקבל דיבור ומחזיר דיבור:</p>
<table><tr><th></th><th>Cascade (שלושה מודלים)</th><th>Speech to speech (מודל אחד)</th></tr><tr><td>השהיה</td><td>מצטברת. צריך streaming בכל חלק</td><td>נמוכה יותר</td></tr><tr><td>שליטה וביקורת</td><td>יש טקסט באמצע: אפשר לתעד, לבדוק ולהשתמש בכל LLM</td><td>קשה יותר לבדוק</td></tr><tr><td>טון, צחוק, התפרצויות</td><td>הולכים לאיבוד בטקסט</td><td>נשמרים</td></tr></table>
<p>ב-cascade קל יותר לשלוט, ולכן רוב העבודה היא להסתיר את ההשהיה שלו. <strong>Streaming לפי משפט</strong>: התחל להשמיע את המשפט הראשון בזמן שהמודל כותב את השני. <strong>Barge-in</strong>: כשהמתקשר מתחיל לדבר, עצור מיד את ההשמעה, ושמור בהיסטוריה רק מה שבאמת נשמע.</p>
<p>גם בזיהוי הדיבור יש טעויות, בעיקר בשמות, במספרים ובעברית מעורבת באנגלית. חזור בקול על פרטים חשובים, ומדוד word error rate על ההקלטות <em>שלך</em>. מודלי דיבור יכולים אפילו להמציא טקסט בשתיקה או ברעש, אז חתוך שתיקות לפני השליחה. אחרי כל זה נשאר להריץ את זה למשתמשים אמיתיים.</p>`),
    sec("Running it in production", "להריץ את זה בייצור",
      `<p>The first difference from text is time. An image takes seconds and a video minutes, so <strong>queue, don't wait</strong>: accept the job, return an id, and notify (<a href="#/lesson/arch-queues">queues</a>). Planning is easier than for an LLM, because diffusion work has a fixed number of steps, while LLM output length isn't known in advance.</p>
<p>The second is the input. <strong>Limit</strong> the file size, the dimensions and the length. A small file can hold an enormous picture, so decode it in a sandbox.</p>
<p>The third is people. <strong>Check both ends</strong>, the request and the result. Real people's faces and voices need consent. Voice cloning is used for fraud, so never accept a voice as a password. And <strong>mark the result</strong>: Content Credentials (C2PA) attach signed origin data to a file. It can be removed, so its absence proves nothing.</p>
<p>So, the three requests. Screenshots: yes, cropped and untrusted. Pictures: yes, through a queue. Phone calls: possible, after you measure the silence. Next, read <a href="#/lesson/ai-security-practice">Securing AI Features in Practice</a>, or <a href="#/lesson/ai-transformer-inside">Inside a Transformer</a> for the network behind all three.</p>`,
      `<p>ההבדל הראשון מטקסט הוא זמן. תמונה לוקחת שניות ווידאו לוקח דקות, ולכן עובדים עם <strong>תור, לא עם המתנה</strong>: קבל את העבודה, החזר מזהה, והודע בסיום (<a href="#/lesson/arch-queues">תורים</a>). התכנון קל יותר מאשר ב-LLM, כי ל-diffusion יש מספר צעדים קבוע, ואילו אורך ה-output של LLM לא ידוע מראש.</p>
<p>ההבדל השני הוא הקלט. <strong>הגבל</strong> את גודל הקובץ, את המידות ואת האורך. קובץ קטן יכול להכיל תמונה עצומה, אז פענח אותו ב-sandbox.</p>
<p>השלישי הוא אנשים. <strong>בדוק בשני הקצוות</strong>, את הבקשה ואת התוצאה. פנים וקולות של אנשים אמיתיים דורשים הסכמה. שיבוט קול משמש להונאה, אז אף פעם אל תקבל קול בתור סיסמה. ו<strong>סמן את התוצאה</strong>: Content Credentials (C2PA) מצרפים לקובץ נתוני מקור חתומים. אפשר להסיר אותם, אז ההיעדר שלהם לא מוכיח כלום.</p>
<p>עכשיו אפשר לענות לשלוש הבקשות. צילומי מסך: כן, חתוכים, ומטופלים כקלט לא אמין. תמונות: כן, דרך תור. שיחות טלפון: אפשרי, אחרי שמודדים את השתיקה. משם המשך אל <a href="#/lesson/ai-security-practice">אבטחת פיצ'רי AI בפועל</a>, או אל השיעור <a href="#/lesson/ai-transformer-inside">בתוך transformer</a>, הרשת שמאחורי שלושתן.</p>`)
  ],
  handsOn: [
    { cmd: "pip install openai-whisper && whisper meeting.mp3 --language he --model small", what: b("Speech to text on your own machine (needs ffmpeg). Compare small with medium on Hebrew.", "דיבור לטקסט על המחשב שלך (דורש ffmpeg). השווה בין small ל-medium בעברית.") },
    { cmd: "python -c \"w,h,p=1024,768,16; print((w//p)*(h//p),'patches')\"", what: b("How many pieces an image becomes with 16-pixel patches. Halve both sides and it's a quarter.", "לכמה חתיכות תמונה נחתכת עם patches של 16 פיקסלים. חצי מכל צד נותן רבע.") },
    { cmd: "ffmpeg -i call.wav -af silenceremove=stop_periods=-1:stop_duration=1:stop_threshold=-40dB trimmed.wav", what: b("Remove long silences before transcription.", "מסיר שתיקות ארוכות לפני התמלול.") }
  ],
  mnemonic: b("Seeing: cut into pieces. Creating: remove the noise. Speaking: beat the silence.", "לראות: לחתוך לחתיכות. ליצור: להסיר רעש. לדבר: לנצח את השתיקה."),
  pitfalls: [
    b("<strong>Sending a full screenshot of logs.</strong> Paste the text. It's cheaper, exact and searchable.", "<strong>לשלוח צילום מסך מלא של לוגים.</strong> הדבק את הטקסט. זה זול יותר, מדויק וניתן לחיפוש."),
    b("<strong>Testing voice only in a quiet room.</strong> Try a car, a speakerphone and two people talking.", "<strong>לבדוק קול רק בחדר שקט.</strong> נסה רכב, רמקול ושני אנשים שמדברים."),
    b("<strong>Counting on an \"AI image detector\".</strong> They miss a lot and accuse real photos. Check the source instead.", "<strong>לסמוך על \"גלאי תמונות AI\".</strong> הם מפספסים הרבה ומאשימים צילומים אמיתיים. בדוק את המקור במקום זה.")
  ],
  interview: [
    { q: b("A voice assistant feels slow. How do you investigate?", "עוזר קולי מרגיש איטי. איך חוקרים?"), a: b("I measure from the moment the caller stops to the first sound, and split it: end-of-speech detection, speech to text, time to first token, first audio, and network. Often the biggest part is the silence we wait for to be sure the person has finished. Then I stream between all parts, speak by sentence, choose a smaller model for the first reply, and play a short \"let me check\" while a tool runs.", "מודדים מהרגע שהמתקשר הפסיק ועד הצליל הראשון, ומחלקים: זיהוי סוף דיבור, דיבור לטקסט, זמן עד ה-token הראשון, אודיו ראשון ורשת. הרבה פעמים החלק הגדול הוא השתיקה שמחכים לה כדי לוודא שהאדם סיים. אחר כך עושים streaming בין כל החלקים, מדברים לפי משפט, בוחרים מודל קטן יותר לתשובה הראשונה, ומשמיעים \"אני בודק\" קצר בזמן שכלי רץ.") },
    { q: b("How does capacity planning for image generation differ from an LLM?", "במה תכנון קיבולת ליצירת תמונות שונה מ-LLM?"), a: b("It's more predictable. Time is about steps times time per step at a given resolution, and memory hardly changes during the job, so GPU count is jobs per second times seconds per job, plus spare. An LLM has an unknown output length and a KV cache that grows with every token. Images suit a queue with a deadline and autoscaling on queue age.", "הוא צפוי יותר. הזמן הוא בערך מספר הצעדים כפול הזמן לצעד ברזולוציה נתונה, והזיכרון כמעט לא משתנה במהלך העבודה, אז מספר ה-GPUs הוא עבודות בשנייה כפול שניות לעבודה, ועוד רזרבה. ל-LLM יש אורך output לא ידוע ו-KV cache שגדל עם כל token. לתמונות מתאים תור עם deadline ו-autoscaling לפי גיל התור.") }
  ],
  quiz: [
    { q: b("What does the network in a diffusion model predict?", "מה הרשת במודל diffusion חוזה?"), options: [b("The next word", "את המילה הבאה"), b("The noise to remove", "את הרעש שצריך להסיר"), b("The file size", "את גודל הקובץ"), b("The colour of one pixel", "את הצבע של פיקסל אחד")], answer: 1, explain: b("It removes a part of the predicted noise and repeats.", "הוא מסיר חלק מהרעש החזוי וחוזר.") },
    { q: b("You cut an image's width and height in half. About how many patches remain?", "חתכת את הרוחב ואת הגובה של תמונה בחצי. כמה patches נשארים בערך?"), options: [b("Half", "חצי"), b("A quarter", "רבע"), b("The same", "אותו מספר"), b("An eighth", "שמינית")], answer: 1, explain: b("The area is a quarter, so are the pieces.", "השטח הוא רבע, וגם מספר החתיכות.") },
    { q: b("What's the main advantage of a cascaded voice pipeline?", "מה היתרון המרכזי של צינור קולי ב-cascade?"), options: [b("The lowest delay", "ההשהיה הנמוכה ביותר"), b("There's text in the middle that you can log and check", "יש טקסט באמצע שאפשר לתעד ולבדוק"), b("It keeps laughter", "הוא שומר על צחוק"), b("It needs no models", "הוא לא צריך מודלים")], answer: 1, explain: b("It costs delay, and gives control.", "הוא עולה בהשהיה, ונותן שליטה.") }
  ],
  related: ["ai-transformer-inside", "agents-how-llms-work", "ai-security-practice", "ai-choosing-a-model"]
});
V("ai-images-voice-multimodal", {
  kind: "line", after: 2,
  t: b("How much picture is left at each noise level", "כמה תמונה נשארת בכל רמת רעש"),
  intro: b("Training adds noise from left to right. Creating an image goes from right to left.", "האימון מוסיף רעש משמאל לימין. יצירת תמונה הולכת מימין לשמאל."),
  x: { label: b("Noise level", "רמת הרעש"), min: 0, max: 1, ticks: [0, .25, .5, .75, 1], fmt: pc },
  y: { label: b("Share of the signal's power", "חלק מעוצמת האות"), min: 0, max: 1, ticks: [0, .25, .5, .75, 1], fmt: pc },
  series: [{ n: b("Picture", "תמונה"), f: (t) => Math.pow(Math.cos((t + .008) / 1.008 * Math.PI / 2), 2) / Math.pow(Math.cos(.008 / 1.008 * Math.PI / 2), 2) }, { n: b("Noise", "רעש"), f: (t) => 1 - Math.pow(Math.cos((t + .008) / 1.008 * Math.PI / 2), 2) / Math.pow(Math.cos(.008 / 1.008 * Math.PI / 2), 2) }],
  table: [.1, .25, .5, .75, .9],
  note: b("The cosine noise schedule, one of several in use. Near 100% noise the model decides the composition, near 0% the fine details.", "ה-cosine noise schedule, אחד מכמה שנמצאים בשימוש. קרוב ל-100% רעש המודל קובע את הקומפוזיציה, וקרוב ל-0% את הפרטים הקטנים.")
}, {
  kind: "lanes", after: 3, unit: " ms", ml: 130, max: 2400, ticks: [0, 600, 1200, 1800, 2400],
  t: b("Where a voice assistant's silence comes from", "מאיפה מגיעה השתיקה של עוזר קולי"),
  intro: b("From the moment the caller stops talking. The parts wait for each other.", "מהרגע שהמתקשר הפסיק לדבר. כל חלק מחכה לקודם."),
  params: [{ id: "v", label: b("Silence before we decide they're done (ms)", "שתיקה עד שמחליטים שהוא סיים (ms)"), min: 200, max: 1000, step: 100, val: 500 }, { id: "l", label: b("LLM: time to first sentence (ms)", "LLM: זמן עד המשפט הראשון (ms)"), min: 200, max: 1000, step: 100, val: 500 }],
  legend: [["wait", b("Waiting", "המתנה")], ["run", b("Working", "עובד")], ["alt", b("Speaking", "מדבר")]],
  data(p) {
    const a = p.v, c = a + 200, d = c + p.l, e = d + 200;
    return { rows: [{ n: "VAD", s: [[0, a, "wait"]] }, { n: "Speech to text", s: [[a, c, "run"]] }, { n: "LLM", s: [[c, d, "run"]] }, { n: "Text to speech", s: [[d, e, "run"], [e, 2400, "alt"]] }],
      say: b(`The caller hears an answer after <b>${e} ms</b>.${e > 1200 ? " That feels like a bad line." : " That feels natural enough."}`, `המתקשר שומע תשובה אחרי <b>${e} ms</b>.${e > 1200 ? " זה מרגיש כמו קו גרוע." : " זה מרגיש טבעי מספיק."}`) };
  }
});
G("Overfitting", "ai-how-models-learn", "The model memorised its training examples and does badly on new ones.", "המודל שינן את דוגמאות האימון ונכשל בחדשות.");
G("Precision and recall", "ai-how-models-learn", "Precision: how many alarms were right. Recall: how many real cases were caught.", "precision: כמה מהאזעקות היו נכונות. recall: כמה מהמקרים האמיתיים נתפסו.", ["precision", "recall"]);
G("Backpropagation", "ai-how-models-learn", "Calculating, from the error backwards, how much each weight contributed, so that training knows which way to move it.", "חישוב מהטעות אחורה של כמה כל משקל תרם לה, כדי שהאימון ידע לאיזה כיוון להזיז אותו.");
G("Attention", "ai-transformer-inside", "The step in a transformer in which each token collects information from others, weighted by how well they match.", "השלב ב-transformer שבו כל token אוסף מידע מאחרים, לפי מידת ההתאמה ביניהם.", ["self-attention"]);
G("Transformer", "ai-transformer-inside", "The neural network design behind modern LLMs: a stack of layers with attention and a feed-forward network.", "מבנה רשת הנוירונים שמאחורי LLM-ים מודרניים: ערימה של שכבות עם attention ורשת feed-forward.");
G("Mixture of Experts", "ai-transformer-inside", "A model in which each token uses only a few of many sub-networks. All must be in memory, but only some do the work.", "מודל שבו כל token משתמש רק בכמה מתוך הרבה תתי-רשתות. כולן חייבות להיות בזיכרון, אבל רק חלק עובדות.", ["MoE"]);
G("Reasoning model", "ai-choosing-a-model", "A model trained to write intermediate steps before its answer. Better at multi-step problems, slower, and the steps cost money.", "מודל שאומן לכתוב צעדי ביניים לפני התשובה. טוב יותר בבעיות מרובות צעדים, איטי יותר, והצעדים עולים כסף.");
G("Diffusion model", "ai-images-voice-multimodal", "A model that creates an image by starting from noise and removing it step by step.", "מודל שיוצר תמונה על ידי התחלה מרעש והסרה שלו צעד אחרי צעד.");
G("Multimodal", "ai-images-voice-multimodal", "A model that works with more than text: images, audio or video.", "מודל שעובד עם יותר מטקסט: תמונות, אודיו או וידאו.");
})();
