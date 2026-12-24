/* Dojo katas: Python. Run by CPython 3.14 with pytest; asyncio.run() uses virtual time. Format: CONTENT_SCHEMA.md, "Katas". */
window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };
INFRA.katas = INFRA.katas || [];
INFRA.katas.push(
{
  id: "py-log-summary", track: "python", level: 1, kind: "write", minutes: 12,
  title: { en: "Summarize an access log with Counter", he: "סיכום access log עם Counter" },
  why: { en: "During an incident you often have only a log file and two minutes. A short script that counts the right things beats scrolling.", he: "באמצע תקלה יש לך לפעמים רק קובץ לוג ושתי דקות. סקריפט קצר שסופר את הדברים הנכונים עדיף על גלילה." },
  learn: {
    en: `<p><code>collections.Counter</code> is a dict that counts. You give it anything you can loop over:</p>
<pre>from collections import Counter

pods = [{"node": "n1"}, {"node": "n2"}, {"node": "n1"}]
c = Counter(p["node"] for p in pods)
c["n1"]             # 2
c["n9"]             # 0, a missing key is not an error
c.most_common(1)    # [('n1', 2)], and equal counts keep the order they were first seen
dict(c)             # {'n1': 2, 'n2': 1}</pre>
<p>A <b>comprehension</b> builds a new collection in one line: <code>[x * 2 for x in nums if x > 0]</code>. With <code>( )</code> it is a <b>generator</b>: it gives one item at a time, and you can loop over it only once.</p>
<p><code>"a  b c".split()</code> gives <code>["a", "b", "c"]</code>, and <code>"404".isdigit()</code> is <code>True</code>.</p>`,
    he: `<p>המחלקה <code>collections.Counter</code> היא dict שסופר. נותנים לה כל דבר שאפשר לרוץ עליו בלולאה:</p>
<pre>from collections import Counter

pods = [{"node": "n1"}, {"node": "n2"}, {"node": "n1"}]
c = Counter(p["node"] for p in pods)
c["n1"]             # 2
c["n9"]             # 0, a missing key is not an error
c.most_common(1)    # [('n1', 2)], and equal counts keep the order they were first seen
dict(c)             # {'n1': 2, 'n2': 1}</pre>
<p>ביטוי <b>comprehension</b> בונה אוסף חדש בשורה אחת: <code>[x * 2 for x in nums if x > 0]</code>. עם סוגריים עגולים <code>( )</code> מקבלים <b>generator</b>: הוא נותן איבר אחד בכל פעם, ואפשר לרוץ עליו פעם אחת בלבד.</p>
<p>הביטוי <code>"a  b c".split()</code> מחזיר <code>["a", "b", "c"]</code>, והביטוי <code>"404".isdigit()</code> מחזיר <code>True</code>.</p>`
  },
  task: {
    en: `<p>Each log line has four fields: <code>time method path status</code>, for example <code>10:00:01 GET /cart 200</code>. Write <code>summarize(lines, top=3)</code>. It returns a dict with these keys:</p><ul><li><code>total</code>: the number of good lines. Skip a line that doesn't have exactly four fields, or whose status isn't a number.</li><li><code>by_status</code>: a dict from status (an <code>int</code>) to its count.</li><li><code>error_rate</code>: the percentage of good lines with status 500 or more, rounded to one decimal. It is <code>0.0</code> when there are no good lines.</li><li><code>top_errors</code>: a list of up to <code>top</code> pairs <code>(path, count)</code>, the paths with the most 5xx answers first. On a tie, the path that was seen first comes first.</li></ul><p><code>lines</code> can be an open file or a generator, so you can loop over it only once.</p>`,
    he: `<p>בכל שורת לוג יש ארבעה שדות: <code>time method path status</code>, למשל <code>10:00:01 GET /cart 200</code>. כתוב את <code>summarize(lines, top=3)</code>, שמחזירה dict עם המפתחות האלה:</p><ul><li>המפתח <code>total</code>: מספר השורות התקינות. דלג על שורה שאין בה בדיוק ארבעה שדות, או שה-status שלה הוא לא מספר.</li><li>המפתח <code>by_status</code>: מילון מ-status (מסוג <code>int</code>) אל כמות השורות שלו.</li><li>המפתח <code>error_rate</code>: אחוז השורות התקינות עם status של 500 ומעלה, מעוגל לספרה אחת אחרי הנקודה. כשאין שורות תקינות הערך הוא <code>0.0</code>.</li><li>המפתח <code>top_errors</code>: רשימה של עד <code>top</code> זוגות <code>(path, count)</code>, קודם ה-path-ים עם הכי הרבה תשובות 5xx. בתיקו, ה-path שהופיע ראשון בלוג בא קודם.</li></ul><p>הפרמטר <code>lines</code> יכול להיות קובץ פתוח או generator, ולכן אפשר לרוץ עליו פעם אחת בלבד.</p>`
  },
  files: { "summary.py": `from collections import Counter


def summarize(lines, top=3):
    """Count the requests and errors in access log lines: "time method path status"."""
    return {"total": 0, "by_status": {}, "error_rate": 0.0, "top_errors": []}
` },
  tests: { "test_summary.py": `from summary import summarize

LOG = """\\
10:00:01 GET /cart 200
10:00:01 GET /pay 502
10:00:02 POST /pay 503
10:00:02 GET /cart 500

10:00:03 GET /health 200
10:00:03 GET /login 500
10:00:04 GET /old 404
Traceback (most recent call last):
10:00:04 GET /cart -
"""


def test_total_skips_bad_lines():
    assert summarize(LOG.splitlines())["total"] == 7


def test_by_status_has_int_keys():
    assert summarize(LOG.splitlines())["by_status"] == {200: 2, 502: 1, 503: 1, 500: 2, 404: 1}


def test_error_rate_counts_5xx_only():
    assert summarize(LOG.splitlines())["error_rate"] == 57.1


def test_top_errors_most_first_then_first_seen():
    assert summarize(LOG.splitlines())["top_errors"] == [("/pay", 2), ("/cart", 1), ("/login", 1)]


def test_top_limits_the_list():
    assert summarize(LOG.splitlines(), top=1)["top_errors"] == [("/pay", 2)]


def test_a_generator_is_read_only_once():
    got = summarize(line for line in ["1 GET /a 500\\n", "2 GET /b 200\\n"])
    assert got == {"total": 2, "by_status": {500: 1, 200: 1}, "error_rate": 50.0, "top_errors": [("/a", 1)]}


def test_an_empty_log():
    assert summarize([]) == {"total": 0, "by_status": {}, "error_rate": 0.0, "top_errors": []}
` },
  solution: { "summary.py": `from collections import Counter


def summarize(lines, top=3):
    """Count the requests and errors in access log lines: "time method path status"."""
    rows = [line.split() for line in lines]
    good = [(path, int(status)) for _, _, path, status in (r for r in rows if len(r) == 4) if status.isdigit()]
    errors = Counter(path for path, status in good if status >= 500)
    return {
        "total": len(good),
        "by_status": dict(Counter(status for _, status in good)),
        "error_rate": round(100 * errors.total() / len(good), 1) if good else 0.0,
        "top_errors": errors.most_common(top),
    }
` },
  hints: [
    { en: `First build one list, <code>good</code>, with a pair <code>(path, status)</code> for every good line. Everything else is counted from that list.`, he: `קודם בנה רשימה אחת בשם <code>good</code>, עם זוג <code>(path, status)</code> לכל שורה תקינה. את כל השאר סופרים מהרשימה הזאת.` },
    { en: `Use two counters: one over the statuses, and one over the paths where <code>status &gt;= 500</code>. The sum of the second is <code>errors.total()</code>.`, he: `השתמש בשני Counter-ים: אחד על ה-status-ים, ואחד על ה-path-ים שבהם <code>status &gt;= 500</code>. הסכום של השני הוא <code>errors.total()</code>.` },
    { en: `<code>errors.most_common(top)</code> already returns the pairs in the right order. Check for an empty list before you divide.`, he: `הקריאה <code>errors.most_common(top)</code> כבר מחזירה את הזוגות בסדר הנכון. לפני החילוק בדוק שהרשימה לא ריקה.` }
  ],
  lessons: ["python-infra-toolbox"],
  after: {
    en: `<ul><li>An error rate without the number of requests misleads: 50% of 2 requests is not an incident. Always print both.</li><li>Put raw paths in a counter and <code>/orders/1</code>, <code>/orders/2</code> are different keys. Real tools replace ids first (<code>/orders/{id}</code>). The same mistake in a metric label blows up Prometheus.</li><li>This version keeps a pair per line in memory. For a log of many GB, update the counters inside one loop.</li><li>Counters add up: <code>Counter(a) + Counter(b)</code> merges the results of two files.</li></ul>`,
    he: `<ul><li>אחוז שגיאות בלי מספר הבקשות מטעה: 50% מתוך 2 בקשות זה לא אירוע. תמיד הדפס את שניהם.</li><li>אם סופרים path-ים כמו שהם, אז <code>/orders/1</code> ו-<code>/orders/2</code> הם מפתחות שונים. כלים אמיתיים מחליפים קודם את המזהים (<code>/orders/{id}</code>). אותה טעות ב-label של metric מפוצצת את Prometheus.</li><li>הגרסה הזאת מחזיקה בזיכרון זוג לכל שורה. בלוג של הרבה GB מעדכנים את ה-Counter-ים בתוך לולאה אחת.</li><li>אפשר לחבר Counter-ים: הביטוי <code>Counter(a) + Counter(b)</code> ממזג תוצאות של שני קבצים.</li></ul>`
  }
},
{
  id: "py-default-args", track: "python", level: 1, kind: "fix", minutes: 12,
  title: { en: "Shared by accident: mutable defaults and late binding", he: "שיתוף בטעות: ברירת מחדל mutable ו-late binding" },
  why: { en: "The first server is configured correctly, and the second one gets the tags of the first. Tests that call the function once never see it.", he: "השרת הראשון מוגדר נכון, והשני מקבל את ה-tags של הראשון. טסטים שקוראים לפונקציה פעם אחת לא תופסים את זה." },
  learn: {
    en: `<p>Three traps with the same root: one object is shared where you expected a new one.</p>
<p><b>1. A default value is created once</b>, when Python reads the <code>def</code>, and not on every call:</p>
<pre>def log(msg, seen=[]):     # one list for all the calls
    seen.append(msg)
    return seen
log("a"); log("b")         # ['a', 'b']

def log(msg, seen=None):   # the usual fix
    seen = [] if seen is None else seen</pre>
<p><b>2. A variable in a class body belongs to the class</b>, so all the instances share it. Create it in <code>__init__</code> with <code>self.</code></p>
<p><b>3. A function looks up a loop variable when it runs</b>, not when it is created. After the loop, all the functions see the last value:</p>
<pre>fs = [lambda: n for n in range(3)]
[f() for f in fs]          # [2, 2, 2]</pre>
<p>Bind the value early: with a default (<code>lambda n=n: n</code>), or with <code>functools.partial(fn, n)</code>, which stores the arguments for a later call.</p>`,
    he: `<p>שלוש מלכודות עם אותו שורש: אובייקט אחד משותף במקום שבו ציפית לחדש.</p>
<p><b>1. ערך ברירת מחדל נוצר פעם אחת</b>, כשפייתון קורא את ה-<code>def</code>, ולא בכל קריאה:</p>
<pre>def log(msg, seen=[]):     # one list for all the calls
    seen.append(msg)
    return seen
log("a"); log("b")         # ['a', 'b']

def log(msg, seen=None):   # the usual fix
    seen = [] if seen is None else seen</pre>
<p><b>2. משתנה בגוף המחלקה שייך למחלקה</b>, ולכן כל ה-instance-ים חולקים אותו. צור אותו ב-<code>__init__</code> עם <code>self.</code></p>
<p><b>3. פונקציה מחפשת את משתנה הלולאה כשהיא רצה</b>, ולא כשהיא נוצרת. אחרי הלולאה כל הפונקציות רואות את הערך האחרון:</p>
<pre>fs = [lambda: n for n in range(3)]
[f() for f in fs]          # [2, 2, 2]</pre>
<p>קבע את הערך מוקדם: עם ברירת מחדל (<code>lambda n=n: n</code>), או עם <code>functools.partial(fn, n)</code>, ששומרת את הארגומנטים לקריאה מאוחרת.</p>`
  },
  task: {
    en: `<p>Fix <code>servers.py</code>. Keep the names and the arguments:</p><ul><li><code>server(name, tags=None or a list)</code> returns <code>{"name": name, "tags": [...]}</code>, where the tags are the given ones and then <code>"managed"</code>. One call never affects another, and the caller's list doesn't change.</li><li>every <code>Inventory()</code> starts empty and has its own <code>hosts</code>;</li><li><code>make_checks(hosts, probe)</code> returns one function per host, and each one calls <code>probe</code> with its own host.</li></ul>`,
    he: `<p>תקן את <code>servers.py</code>. השאר את השמות ואת הארגומנטים:</p><ul><li>הפונקציה <code>server(name, tags)</code> מחזירה <code>{"name": name, "tags": [...]}</code>, כשה-tags הם אלה שהתקבלו ואחריהם <code>"managed"</code>. אפשר לקרוא לה גם בלי <code>tags</code>. קריאה אחת לא משפיעה על אחרת, והרשימה של הקורא לא משתנה.</li><li>כל <code>Inventory()</code> מתחיל ריק, ויש לו <code>hosts</code> משלו.</li><li>הפונקציה <code>make_checks(hosts, probe)</code> מחזירה פונקציה אחת לכל host, וכל אחת קוראת ל-<code>probe</code> עם ה-host שלה.</li></ul>`
  },
  files: { "servers.py": `def server(name, tags=[]):
    """Describe a server. Every server gets the tag "managed"."""
    tags.append("managed")
    return {"name": name, "tags": tags}


class Inventory:
    """The hosts of one environment."""

    hosts = []

    def add(self, host):
        self.hosts.append(host)


def make_checks(hosts, probe):
    """One function per host. The scheduler calls them later, without arguments."""
    checks = []
    for host in hosts:
        checks.append(lambda: probe(host))
    return checks
` },
  tests: { "test_servers.py": `from servers import Inventory, make_checks, server


def test_one_server():
    assert server("web-1", ["prod"]) == {"name": "web-1", "tags": ["prod", "managed"]}


def test_two_servers_without_tags():
    assert server("web-1")["tags"] == ["managed"]
    assert server("web-2")["tags"] == ["managed"], "the second server got the tags of the first"


def test_a_returned_list_is_not_shared():
    server("web-1")["tags"].append("canary")
    assert server("web-2")["tags"] == ["managed"]


def test_the_callers_list_does_not_change():
    common = ["prod"]
    server("web-1", common)
    server("web-2", common)
    assert common == ["prod"]


def test_inventories_are_separate():
    dev, prod = Inventory(), Inventory()
    dev.add("dev-1")
    assert dev.hosts == ["dev-1"]
    assert prod.hosts == [], "prod sees the hosts of dev"


def test_each_check_probes_its_own_host():
    probed = []
    for check in make_checks(["a", "b", "c"], probed.append):
        check()
    assert probed == ["a", "b", "c"]


def test_a_check_returns_the_answer_of_probe():
    assert [check() for check in make_checks(["a", "b"], str.upper)] == ["A", "B"]
` },
  solution: { "servers.py": `from functools import partial


def server(name, tags=()):
    """Describe a server. Every server gets the tag "managed"."""
    return {"name": name, "tags": [*tags, "managed"]}


class Inventory:
    """The hosts of one environment."""

    def __init__(self):
        self.hosts = []

    def add(self, host):
        self.hosts.append(host)


def make_checks(hosts, probe):
    """One function per host. The scheduler calls them later, without arguments."""
    return [partial(probe, host) for host in hosts]
` },
  hints: [
    { en: `In <code>server</code>, build a new list instead of calling <code>append</code> on the one you received.`, he: `בפונקציה <code>server</code>, בנה רשימה חדשה במקום לקרוא ל-<code>append</code> על זאת שקיבלת.` },
    { en: `<code>[*tags, "managed"]</code> copies and adds in one step. For the checks, use <code>partial(probe, host)</code> or <code>lambda host=host: probe(host)</code>.`, he: `הביטוי <code>[*tags, "managed"]</code> מעתיק ומוסיף בבת אחת. בשביל הבדיקות השתמש ב-<code>partial(probe, host)</code> או ב-<code>lambda host=host: probe(host)</code>.` }
  ],
  after: {
    en: `<ul><li>Linters catch all three. In <code>ruff</code> the rules are <code>B006</code> (mutable default), <code>B023</code> (function uses a loop variable) and <code>RUF012</code> (mutable class attribute). Turn them on once instead of looking for the bug by hand.</li><li>An empty tuple is a safe default because nobody can change it.</li><li><code>@dataclass</code> refuses <code>tags: list = []</code> with a <code>ValueError</code>. Use <code>field(default_factory=list)</code>.</li><li><code>now=time.time()</code> as a default is the same bug: every call gets the time at which the module was loaded.</li></ul>`,
    he: `<ul><li>כלי lint תופסים את שלושתן. ב-<code>ruff</code> אלה הכללים <code>B006</code> (ברירת מחדל mutable), <code>B023</code> (פונקציה שמשתמשת במשתנה לולאה) ו-<code>RUF012</code> (מאפיין מחלקה mutable). הפעל אותם פעם אחת במקום לחפש את הבאג בעיניים.</li><li>ערך ברירת מחדל של tuple ריק הוא בטוח, כי אי אפשר לשנות אותו.</li><li>הדקורטור <code>@dataclass</code> מסרב לקבל <code>tags: list = []</code> וזורק <code>ValueError</code>. השתמש ב-<code>field(default_factory=list)</code>.</li><li>ברירת מחדל כמו <code>now=time.time()</code> היא אותו באג: כל קריאה מקבלת את השעה שבה המודול נטען.</li></ul>`
  }
},
{
  id: "py-disk-report", track: "python", level: 1, kind: "write", minutes: 15,
  title: { en: "What fills the disk: dataclasses, sorting and pathlib", he: "מה ממלא את הדיסק: dataclass, מיון ו-pathlib" },
  why: { en: `"Disk is 95% full" is a classic page at 3 am. This is the small tool that tells you which files to look at first.`, he: `ההתראה "הדיסק מלא ב-95%" היא קלאסיקה של 3 בלילה. זה הכלי הקטן שאומר לך על אילו קבצים להסתכל קודם.` },
  learn: {
    en: `<p>A <b>dataclass</b> is a class made of fields. Python writes <code>__init__</code>, <code>__repr__</code> and <code>==</code> for you. <code>frozen=True</code> makes it read-only. A <code>@property</code> is a method that you read like a field:</p>
<pre>@dataclass(frozen=True)
class Disk:
    name: str
    used: int
    size: int

    @property
    def percent(self):
        return round(100 * self.used / self.size, 1)</pre>
<p><b>Sorting by two keys:</b> the key function returns a tuple. A minus sign turns a number around: <code>sorted(disks, key=lambda d: (-d.used, d.name))</code> puts the most used first, and sorts equal ones by name.</p>
<p><b>pathlib:</b> <code>root.rglob("*.txt")</code> finds paths in all the subfolders (folders too, if their name fits). A path has <code>.is_file()</code>, <code>.stat().st_size</code> (bytes), <code>.relative_to(root)</code>, <code>.as_posix()</code> (a string with <code>/</code>), <code>.parent</code>, <code>.mkdir(parents=True, exist_ok=True)</code> and <code>.write_text(s)</code>.</p>
<p>In an f-string, <code>f"{n:&gt;6}"</code> pads on the left to 6 characters.</p>`,
    he: `<p>מחלקת <b>dataclass</b> היא מחלקה שבנויה משדות. פייתון כותב בשבילך את <code>__init__</code>, <code>__repr__</code> ו-<code>==</code>. עם <code>frozen=True</code> היא לקריאה בלבד. הדקורטור <code>@property</code> יוצר מתודה שקוראים כמו שדה:</p>
<pre>@dataclass(frozen=True)
class Disk:
    name: str
    used: int
    size: int

    @property
    def percent(self):
        return round(100 * self.used / self.size, 1)</pre>
<p><b>מיון לפי שני מפתחות:</b> פונקציית ה-key מחזירה tuple. סימן מינוס הופך את הסדר של מספר: <code>sorted(disks, key=lambda d: (-d.used, d.name))</code> שם קודם את מי שתופס הכי הרבה, וממיין שווים לפי שם.</p>
<p><b>הספרייה pathlib:</b> הקריאה <code>root.rglob("*.txt")</code> מוצאת נתיבים בכל תתי-התיקיות (גם תיקיות, אם השם שלהן מתאים). לכל נתיב יש <code>.is_file()</code>, <code>.stat().st_size</code> (בבייטים), <code>.relative_to(root)</code>, <code>.as_posix()</code> (מחרוזת עם <code>/</code>), <code>.parent</code>, <code>.mkdir(parents=True, exist_ok=True)</code> ו-<code>.write_text(s)</code>.</p>
<p>בתוך f-string, הביטוי <code>f"{n:&gt;6}"</code> מרפד משמאל עד 6 תווים.</p>`
  },
  task: {
    en: `<p>Write three things in <code>disk.py</code>:</p><ul><li><code>LogFile</code>: a frozen dataclass with <code>path</code> (<code>str</code>) and <code>size</code> (<code>int</code>, bytes), and a property <code>mib</code>: the size in MiB (1024 * 1024 bytes), rounded to one decimal.</li><li><code>scan(root, pattern="*.log", min_size=0)</code>: a list of <code>LogFile</code> for every <b>file</b> under <code>root</code>, at any depth, that fits the pattern and has at least <code>min_size</code> bytes. <code>path</code> is relative to <code>root</code>, with <code>/</code>. Biggest first, and equal sizes by path.</li><li><code>write_report(files, out)</code>: writes one line per file to <code>out</code> (a <code>Path</code>), in the given order: the size padded on the left to 12 characters, a space, the path, and a newline. Create the missing folders of <code>out</code>.</li></ul>`,
    he: `<p>כתוב שלושה דברים ב-<code>disk.py</code>:</p><ul><li>המחלקה <code>LogFile</code>: dataclass קפוא (frozen) עם <code>path</code> (מסוג <code>str</code>) ו-<code>size</code> (מסוג <code>int</code>, בבייטים), ועם property בשם <code>mib</code>: הגודל ב-MiB (1024 * 1024 בייטים), מעוגל לספרה אחת אחרי הנקודה.</li><li>הפונקציה <code>scan(root, pattern="*.log", min_size=0)</code>: רשימה של <code>LogFile</code> לכל <b>קובץ</b> מתחת ל-<code>root</code>, בכל עומק, שמתאים ל-pattern ויש בו לפחות <code>min_size</code> בייטים. השדה <code>path</code> יחסי ל-<code>root</code>, עם <code>/</code>. הגדול קודם, וגדלים שווים לפי path.</li><li>הפונקציה <code>write_report(files, out)</code>: כותבת ל-<code>out</code> (מסוג <code>Path</code>) שורה לכל קובץ, לפי הסדר שהתקבל: הגודל מרופד משמאל ל-12 תווים, רווח, ה-path וירידת שורה. צור את התיקיות שחסרות ל-<code>out</code>.</li></ul>`
  },
  files: { "disk.py": `from dataclasses import dataclass
from pathlib import Path


class LogFile:
    pass


def scan(root: Path, pattern: str = "*.log", min_size: int = 0) -> list[LogFile]:
    return []


def write_report(files: list[LogFile], out: Path) -> None:
    pass
` },
  tests: { "test_disk.py": `import dataclasses

import pytest

from disk import LogFile, scan, write_report


@pytest.fixture
def root(tmp_path):
    for name, size in {"b.log": 50, "a.log": 50, "app/api/big.log": 900, "app/x.log": 0, "app/data.db": 5000}.items():
        f = tmp_path / name
        f.parent.mkdir(parents=True, exist_ok=True)
        f.write_bytes(b"x" * size)
    (tmp_path / "old.log").mkdir()  # a folder, not a file
    return tmp_path


def test_logfile_is_a_frozen_dataclass():
    f = LogFile("a.log", 10)
    assert f == LogFile(path="a.log", size=10)
    with pytest.raises(dataclasses.FrozenInstanceError):
        f.size = 11


def test_mib():
    assert LogFile("a.log", 1024 * 1024 * 3 // 2).mib == 1.5
    assert LogFile("a.log", 260 * 1024).mib == 0.3


def test_scan_sorts_by_size_then_path(root):
    assert [(f.path, f.size) for f in scan(root)] == [("app/api/big.log", 900), ("a.log", 50), ("b.log", 50), ("app/x.log", 0)]


def test_scan_min_size_is_inclusive(root):
    assert [f.path for f in scan(root, min_size=50)] == ["app/api/big.log", "a.log", "b.log"]


def test_scan_other_pattern(root):
    assert scan(root, "*.db") == [LogFile("app/data.db", 5000)]


def test_report_creates_folders(tmp_path):
    out = tmp_path / "reports" / "today" / "disk.txt"
    write_report([LogFile("b.log", 1234), LogFile("a.log", 5)], out)
    assert out.read_text() == "        1234 b.log\\n           5 a.log\\n"
` },
  solution: { "disk.py": `from dataclasses import dataclass
from pathlib import Path


@dataclass(frozen=True)
class LogFile:
    path: str
    size: int

    @property
    def mib(self) -> float:
        return round(self.size / 1024**2, 1)


def scan(root: Path, pattern: str = "*.log", min_size: int = 0) -> list[LogFile]:
    files = [LogFile(p.relative_to(root).as_posix(), p.stat().st_size) for p in root.rglob(pattern) if p.is_file()]
    return sorted((f for f in files if f.size >= min_size), key=lambda f: (-f.size, f.path))


def write_report(files: list[LogFile], out: Path) -> None:
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text("".join(f"{f.size:>12} {f.path}\\n" for f in files))
` },
  hints: [
    { en: `Do <code>scan</code> in two steps: build a <code>LogFile</code> for every path where <code>is_file()</code> is true, then filter and sort the list.`, he: `כתוב את <code>scan</code> בשני שלבים: בנה <code>LogFile</code> לכל נתיב ש-<code>is_file()</code> שלו נכון, ואז סנן ומיין את הרשימה.` },
    { en: `The sort key is <code>(-f.size, f.path)</code>. <code>reverse=True</code> would turn the paths around too.`, he: `מפתח המיון הוא <code>(-f.size, f.path)</code>. האפשרות <code>reverse=True</code> הייתה הופכת גם את סדר ה-path-ים.` },
    { en: `For the report, join <code>f"{f.size:&gt;12} {f.path}\\n"</code> over the files, after <code>out.parent.mkdir(parents=True, exist_ok=True)</code>.`, he: `בשביל הדוח, חבר את <code>f"{f.size:&gt;12} {f.path}\\n"</code> על כל הקבצים, אחרי <code>out.parent.mkdir(parents=True, exist_ok=True)</code>.` }
  ],
  lessons: ["python-infra-toolbox"],
  after: {
    en: `<ul><li>A log can be rotated between <code>rglob</code> and <code>stat</code>. A tool that runs on live servers catches <code>FileNotFoundError</code> per file and goes on.</li><li>The disk is full but the files don't add up? A process may still hold a deleted file open. <code>lsof +L1</code> lists them, and the space comes back when the process closes the file or restarts.</li><li><code>st_size</code> is the length, not the space on disk. For sparse files use <code>st_blocks * 512</code>, which is what <code>du</code> counts.</li><li>Also check inodes with <code>df -i</code>: millions of tiny files can fill a disk that still has free bytes.</li></ul>`,
    he: `<ul><li>קובץ לוג יכול לעבור rotation בין <code>rglob</code> ל-<code>stat</code>. כלי שרץ על שרתים חיים תופס <code>FileNotFoundError</code> לכל קובץ בנפרד וממשיך.</li><li>הדיסק מלא, אבל סכום הקבצים לא מסתדר? אולי תהליך עדיין מחזיק קובץ מחוק פתוח. הפקודה <code>lsof +L1</code> מראה אותם, והמקום מתפנה כשהתהליך סוגר את הקובץ או עולה מחדש.</li><li>השדה <code>st_size</code> הוא האורך, ולא המקום בדיסק. בקבצים דלילים (sparse) השתמש ב-<code>st_blocks * 512</code>, וזה גם מה ש-<code>du</code> סופר.</li><li>בדוק גם inodes עם <code>df -i</code>: מיליוני קבצים קטנים יכולים למלא דיסק שעוד יש בו מקום פנוי.</li></ul>`
  }
},
{
  id: "py-retry-backoff", track: "python", level: 2, kind: "write", minutes: 20,
  title: { en: "A retry decorator that doesn't make the outage worse", he: "דקורטור retry שלא מחמיר את התקלה" },
  why: { en: "Every client library needs one, and most home-made ones retry errors that can't succeed, or retry all clients at the same moment.", he: "כל ספריית client צריכה כזה, ורוב הגרסאות הביתיות מנסות שוב גם שגיאות שלא יכולות להצליח, או גורמות לכל הלקוחות לנסות שוב באותו רגע." },
  learn: {
    en: `<p>A decorator with arguments is three functions: one takes the arguments, one takes the function, one runs on every call.</p>
<pre>def retry(attempts=3):
    def deco(fn):
        @functools.wraps(fn)          # keeps __name__, the docstring and the signature
        def wrapper(*args, **kwargs):
            ...
        return wrapper
    return deco</pre>
<p><b>Exponential backoff with full jitter:</b> before retry number <code>n</code> (from 0), sleep a random time between 0 and <code>min(cap, base * 2**n)</code>. The random part spreads the clients out, so they don't come back together.</p>`,
    he: `<p>דקורטור עם ארגומנטים הוא שלוש פונקציות: אחת מקבלת את הארגומנטים, אחת מקבלת את הפונקציה, ואחת רצה בכל קריאה.</p>
<pre>def retry(attempts=3):
    def deco(fn):
        @functools.wraps(fn)          # keeps __name__, the docstring and the signature
        def wrapper(*args, **kwargs):
            ...
        return wrapper
    return deco</pre>
<p><b>Exponential backoff עם full jitter:</b> לפני ניסיון חוזר מספר <code>n</code> (מתחילים מ-0), ישנים זמן אקראי בין 0 ל-<code>min(cap, base * 2**n)</code>. החלק האקראי מפזר את הלקוחות, כך שהם לא חוזרים כולם יחד.</p>`
  },
  task: {
    en: `<p>Write <code>retry(attempts, base, cap, on, sleep, rand)</code>:</p><ul><li>at most <code>attempts</code> calls in total;</li><li>only exceptions in <code>on</code> are retried, everything else is raised at once;</li><li>the delay before retry <code>n</code> is <code>rand(0, min(cap, base * 2**n))</code>;</li><li>after the last attempt, raise the original exception, and don't sleep first;</li><li>the wrapped function keeps its name.</li></ul>`,
    he: `<p>כתוב את <code>retry(attempts, base, cap, on, sleep, rand)</code>:</p><ul><li>לכל היותר <code>attempts</code> קריאות בסך הכול.</li><li>רק חריגות שנמצאות ב-<code>on</code> מקבלות ניסיון חוזר. כל השאר נזרקות מיד.</li><li>ההשהיה לפני ניסיון חוזר <code>n</code> היא <code>rand(0, min(cap, base * 2**n))</code>.</li><li>אחרי הניסיון האחרון זורקים את החריגה המקורית, בלי לישון לפני כן.</li><li>הפונקציה העטופה שומרת על השם שלה.</li></ul>`
  },
  files: { "retry.py": `import random
import time


def retry(attempts=3, base=0.1, cap=5.0, on=(ConnectionError, TimeoutError), sleep=time.sleep, rand=random.uniform):
    """Retry the wrapped function on the exceptions in \`on\`, with exponential backoff and full jitter."""
    def deco(fn):
        return fn
    return deco
` },
  tests: { "test_retry.py": `import pytest

from retry import retry


class Flaky:
    """Fails \`times\` times, then returns "ok"."""

    def __init__(self, times, exc=ConnectionError):
        self.times, self.exc, self.calls = times, exc, 0

    def __call__(self, *args, **kwargs):
        self.calls += 1
        if self.calls <= self.times:
            raise self.exc(f"failure {self.calls}")
        return ("ok", args, kwargs)


def wrap(fn, slept, **kw):
    @retry(sleep=slept.append, rand=lambda a, b: b, **kw)  # no real sleeping, and the longest jitter
    def call_api(*a, **k):
        """Calls the API."""
        return fn(*a, **k)
    return call_api


def test_success_is_not_retried():
    f, slept = Flaky(0), []
    assert wrap(f, slept)(1, b=2) == ("ok", (1,), {"b": 2})
    assert f.calls == 1 and slept == []


def test_retries_until_success():
    f, slept = Flaky(2), []
    assert wrap(f, slept, attempts=5)()[0] == "ok"
    assert f.calls == 3


def test_backoff_doubles_up_to_the_cap():
    slept = []
    wrap(Flaky(5), slept, attempts=6, base=1, cap=5)()
    assert slept == [1, 2, 4, 5, 5]


def test_jitter_starts_at_zero():
    asked = []

    @retry(attempts=2, base=1, sleep=lambda s: None, rand=lambda a, b: asked.append((a, b)) or 0)
    def f():
        raise TimeoutError
    with pytest.raises(TimeoutError):
        f()
    assert asked == [(0, 1)]


def test_gives_up_with_the_original_error_and_no_last_sleep():
    f, slept = Flaky(99), []
    with pytest.raises(ConnectionError, match="failure 3"):
        wrap(f, slept, attempts=3)()
    assert f.calls == 3
    assert len(slept) == 2


def test_other_errors_are_raised_at_once():
    f, slept = Flaky(1, ValueError), []
    with pytest.raises(ValueError):
        wrap(f, slept)()
    assert f.calls == 1


def test_keeps_the_name_and_docstring():
    w = wrap(Flaky(0), [])
    assert (w.__name__, w.__doc__) == ("call_api", "Calls the API.")
` },
  solution: { "retry.py": `import functools
import random
import time


def retry(attempts=3, base=0.1, cap=5.0, on=(ConnectionError, TimeoutError), sleep=time.sleep, rand=random.uniform):
    """Retry the wrapped function on the exceptions in \`on\`, with exponential backoff and full jitter."""
    def deco(fn):
        @functools.wraps(fn)
        def wrapper(*args, **kwargs):
            for n in range(attempts):
                try:
                    return fn(*args, **kwargs)
                except on:
                    if n == attempts - 1:
                        raise
                    sleep(rand(0, min(cap, base * 2 ** n)))
        return wrapper
    return deco
` },
  hints: [
    { en: `Loop over <code>range(attempts)</code>, <code>return</code> from inside the <code>try</code>, and catch only <code>on</code> (a tuple works in <code>except</code>).`, he: `רוץ בלולאה על <code>range(attempts)</code>, עשה <code>return</code> מתוך ה-<code>try</code>, ותפוס רק את <code>on</code> (ב-<code>except</code> אפשר לתת tuple).` },
    { en: `On the last round use a bare <code>raise</code>: it keeps the original exception and traceback.`, he: `בסיבוב האחרון השתמש ב-<code>raise</code> בלי ארגומנט: הוא שומר על החריגה ועל ה-traceback המקוריים.` }
  ],
  after: {
    en: `<ul><li>Retry only operations that are safe to repeat. A timeout doesn't tell you whether the payment went through, so a POST needs an idempotency key first.</li><li>Three layers that each try 3 times make 27 calls. Retry in one layer.</li><li>Add a total deadline as well: five attempts of 30 seconds are useless to a caller that gives up after 10.</li><li>In production use <code>tenacity</code>. You wrote this one so that you can read its settings.</li></ul>`,
    he: `<ul><li>נסה שוב רק פעולות שבטוח לחזור עליהן. timeout לא אומר לך אם התשלום עבר, ולכן ל-POST צריך קודם idempotency key.</li><li>שלוש שכבות שכל אחת מנסה 3 פעמים יוצרות 27 קריאות. עשה retry בשכבה אחת.</li><li>הוסף גם deadline כולל: חמישה ניסיונות של 30 שניות לא עוזרים לקורא שמתייאש אחרי 10.</li><li>ב-production השתמש ב-<code>tenacity</code>. כתבת את זה בעצמך כדי שתבין את ההגדרות שלה.</li></ul>`
  }
},
{
  id: "py-stream-logs", track: "python", level: 2, kind: "refactor", minutes: 20,
  title: { en: "Read a 40 GB log in a few MB of memory", he: "לקרוא לוג של 40 GB בכמה MB של זיכרון" },
  why: { en: "The script worked on the sample file. In production the Pod got OOMKilled, because every step first builds a full list.", he: "הסקריפט עבד על קובץ הדוגמה. ב-production ה-Pod קיבל OOMKilled, כי כל שלב בונה קודם רשימה מלאה." },
  learn: {
    en: `<p>A function with <code>yield</code> is a <b>generator</b>. It runs only when somebody asks for the next item, and it stops at each <code>yield</code>. Chain a few and each item goes through the whole pipeline before the next one is read:</p>
<pre>def numbers(path):
    with open(path) as f:      # opened at the first next(), closed at the end
        for line in f:         # a file gives one line at a time
            yield int(line)

big = (n for n in numbers("n.txt") if n > 100)   # nothing was read yet
next(big)                                        # reads up to the first match</pre>
<p>These build a full list, so they break the chain: <code>readlines()</code>, <code>read_text()</code>, <code>list(...)</code>, <code>sorted(...)</code> and <code>[... for ...]</code>.</p>
<p>From the standard library: <code>itertools.batched(it, n)</code> gives tuples of up to <code>n</code> items. <code>heapq.nlargest(n, it, key=...)</code> keeps only <code>n</code> items in memory and returns them biggest first. <code>gzip.open(path, "rt")</code> reads a compressed file as text, line by line.</p>`,
    he: `<p>פונקציה עם <code>yield</code> היא <b>generator</b>. היא רצה רק כשמישהו מבקש את האיבר הבא, ועוצרת בכל <code>yield</code>. כשמשרשרים כמה כאלה, כל איבר עובר את כל ה-pipeline לפני שקוראים את הבא:</p>
<pre>def numbers(path):
    with open(path) as f:      # opened at the first next(), closed at the end
        for line in f:         # a file gives one line at a time
            yield int(line)

big = (n for n in numbers("n.txt") if n > 100)   # nothing was read yet
next(big)                                        # reads up to the first match</pre>
<p>אלה בונים רשימה מלאה, ולכן שוברים את השרשרת: <code>readlines()</code>, <code>read_text()</code>, <code>list(...)</code>, <code>sorted(...)</code> ו-<code>[... for ...]</code>.</p>
<p>מהספרייה הסטנדרטית: הפונקציה <code>itertools.batched(it, n)</code> נותנת tuple-ים של עד <code>n</code> איברים. הפונקציה <code>heapq.nlargest(n, it, key=...)</code> מחזיקה בזיכרון רק <code>n</code> איברים ומחזירה אותם מהגדול לקטן. הפונקציה <code>gzip.open(path, "rt")</code> קוראת קובץ דחוס כטקסט, שורה אחרי שורה.</p>`
  },
  task: {
    en: `<p>The four functions in <code>pipeline.py</code> give the right results, but keep everything in memory. Make them stream:</p><ul><li><code>read_lines(paths)</code>: the lines of all the files, in order, without the newline. A file is opened only when its first line is needed. New: a path that ends with <code>.gz</code> is decompressed on the way.</li><li><code>parse(lines)</code>: a dict for every line that is a JSON object. Skip anything else.</li><li><code>batches(records, size)</code>: lists of <code>size</code> records, and the last one may be shorter. Don't read more records than the batch needs.</li><li><code>slowest(records, n)</code>: a list of the <code>n</code> records with the biggest <code>ms</code>, biggest first. Don't keep many more than <code>n</code> records in memory.</li></ul><p>The inputs can be generators, even endless ones for <code>parse</code> and <code>batches</code>.</p>`,
    he: `<p>ארבע הפונקציות ב-<code>pipeline.py</code> מחזירות תוצאות נכונות, אבל מחזיקות הכול בזיכרון. הפוך אותן ל-streaming:</p><ul><li>הפונקציה <code>read_lines(paths)</code>: השורות של כל הקבצים, לפי הסדר, בלי תו ירידת השורה. קובץ נפתח רק כשצריך את השורה הראשונה שלו. חדש: נתיב שנגמר ב-<code>.gz</code> נפתח מהדחיסה תוך כדי קריאה.</li><li>הפונקציה <code>parse(lines)</code>: מחזירה dict לכל שורה שהיא JSON object. על כל השאר מדלגים.</li><li>הפונקציה <code>batches(records, size)</code>: רשימות של <code>size</code> רשומות, והאחרונה יכולה להיות קצרה יותר. אל תקרא יותר רשומות ממה שה-batch צריך.</li><li>הפונקציה <code>slowest(records, n)</code>: רשימה של <code>n</code> הרשומות עם ה-<code>ms</code> הגדול ביותר, מהגדול לקטן. אל תחזיק בזיכרון הרבה יותר מ-<code>n</code> רשומות.</li></ul><p>הקלט יכול להיות generator, ובשביל <code>parse</code> ו-<code>batches</code> אפילו אינסופי.</p>`
  },
  files: { "pipeline.py": `import json


def read_lines(paths):
    lines = []
    for path in paths:
        with open(path, encoding="utf-8") as f:
            lines += f.read().splitlines()
    return lines


def parse(lines):
    records = []
    for line in lines:
        try:
            record = json.loads(line)
        except ValueError:
            continue
        if isinstance(record, dict):
            records.append(record)
    return records


def batches(records, size):
    records = list(records)
    return [records[i:i + size] for i in range(0, len(records), size)]


def slowest(records, n):
    return sorted(records, key=lambda r: r["ms"], reverse=True)[:n]
` },
  tests: { "test_pipeline.py": `import gzip
import itertools

import pytest

from pipeline import batches, parse, read_lines, slowest


def endless(make, limit=1000):
    """An endless source. It fails the test when somebody reads far more than needed."""
    for i in itertools.count():
        assert i < limit, f"{limit} items were read, but only a few were needed"
        yield make(i)


def test_read_lines_in_order(tmp_path):
    (tmp_path / "1.log").write_text("a\\nb\\n")
    (tmp_path / "2.log").write_text("\\nc")
    assert list(read_lines([tmp_path / "1.log", str(tmp_path / "2.log")])) == ["a", "b", "", "c"]


def test_read_lines_opens_a_file_only_when_needed(tmp_path):
    (tmp_path / "1.log").write_text("a\\n")
    lines = iter(read_lines([tmp_path / "1.log", tmp_path / "missing.log"]))
    assert next(lines) == "a"
    with pytest.raises(FileNotFoundError):
        next(lines)


def test_read_lines_opens_gzip_files(tmp_path):
    with gzip.open(tmp_path / "old.log.gz", "wt") as f:
        f.write("x\\ny\\n")
    assert list(read_lines([tmp_path / "old.log.gz"])) == ["x", "y"]


def test_parse_skips_what_is_not_an_object():
    assert list(parse(['{"ms": 1}', "", "oops {", "[1, 2]", "7", '{"ms": 2}'])) == [{"ms": 1}, {"ms": 2}]


def test_parse_reads_one_line_at_a_time():
    records = iter(parse(endless(lambda i: '{"ms": %d}' % i)))
    assert [next(records), next(records)] == [{"ms": 0}, {"ms": 1}]


def test_batches():
    assert [list(b) for b in batches(iter("abcde"), 2)] == [["a", "b"], ["c", "d"], ["e"]]
    assert list(batches([], 2)) == []


def test_batches_are_lists():
    assert isinstance(next(iter(batches([1, 2, 3], 2))), list)


def test_batches_do_not_read_ahead():
    read = []
    first = next(iter(batches(endless(lambda i: read.append(i) or i), 3)))
    assert first == [0, 1, 2]
    assert len(read) == 3, f"{len(read)} records were read for a batch of 3"


def test_slowest():
    records = ({"id": i, "ms": ms} for i, ms in enumerate([5, 90, 7, 300, 12]))
    assert slowest(records, 2) == [{"id": 3, "ms": 300}, {"id": 1, "ms": 90}]
    assert slowest([], 2) == []


class Record(dict):
    live = peak = 0

    def __init__(self, **fields):
        super().__init__(**fields)
        Record.live += 1
        Record.peak = max(Record.peak, Record.live)

    def __del__(self):
        Record.live -= 1


def test_slowest_keeps_few_records_in_memory():
    got = slowest((Record(ms=i * 7919 % 5000) for i in range(5000)), 10)
    assert [r["ms"] for r in got] == list(range(4999, 4989, -1))
    assert Record.peak <= 50, f"{Record.peak} records were in memory at the same time, for n=10"
` },
  solution: { "pipeline.py": `import gzip
import heapq
import itertools
import json


def read_lines(paths):
    for path in paths:
        opener = gzip.open if str(path).endswith(".gz") else open
        with opener(path, "rt", encoding="utf-8") as f:
            for line in f:
                yield line.rstrip("\\n")


def parse(lines):
    for line in lines:
        try:
            record = json.loads(line)
        except ValueError:
            continue
        if isinstance(record, dict):
            yield record


def batches(records, size):
    return (list(batch) for batch in itertools.batched(records, size))


def slowest(records, n):
    return heapq.nlargest(n, records, key=lambda r: r["ms"])
` },
  hints: [
    { en: `In <code>read_lines</code> and <code>parse</code>, delete the list and replace <code>append</code> with <code>yield</code>. Loop over the file itself, not over <code>f.read()</code>.`, he: `בפונקציות <code>read_lines</code> ו-<code>parse</code>, מחק את הרשימה והחלף את <code>append</code> ב-<code>yield</code>. רוץ בלולאה על הקובץ עצמו ולא על <code>f.read()</code>.` },
    { en: `<code>gzip.open(path, "rt", encoding="utf-8")</code> takes the same arguments as <code>open</code>, so you can pick one of the two functions and share the loop.`, he: `הפונקציה <code>gzip.open(path, "rt", encoding="utf-8")</code> מקבלת אותם ארגומנטים כמו <code>open</code>, ולכן אפשר לבחור אחת מהשתיים ולהשתמש באותה לולאה.` },
    { en: `<code>slowest</code> is one line with <code>heapq.nlargest</code>, and <code>batches</code> is one line with <code>itertools.batched</code> (turn each tuple into a list).`, he: `הפונקציה <code>slowest</code> היא שורה אחת עם <code>heapq.nlargest</code>, ו-<code>batches</code> היא שורה אחת עם <code>itertools.batched</code> (הפוך כל tuple לרשימה).` }
  ],
  lessons: ["python-infra-toolbox"],
  after: {
    en: `<ul><li>Errors move too: a generator raises when it is consumed, not when it is created. A <code>try</code> around <code>read_lines(...)</code> catches nothing.</li><li>A generator that nobody finishes keeps its file open until it is closed or collected. If you stop early, wrap it with <code>contextlib.closing</code>.</li><li>A batch for an API needs a limit in bytes as well as in records, and a flush by time, or the last few records wait forever in a slow stream.</li><li>Don't stream into a percentile: p99 needs all the values or a sketch such as t-digest. The top <code>n</code>, counts, sums and the maximum stream well.</li></ul>`,
    he: `<ul><li>גם השגיאות זזות: generator זורק חריגה כשצורכים אותו, ולא כשיוצרים אותו. בלוק <code>try</code> סביב <code>read_lines(...)</code> לא תופס כלום.</li><li>אם לא מסיימים לרוץ על ה-generator, הקובץ נשאר פתוח עד שסוגרים אותו או שה-garbage collector אוסף אותו. אם עוצרים באמצע, עטוף אותו ב-<code>contextlib.closing</code>.</li><li>עבור API, ה-batch צריך גבול גם בבייטים ולא רק במספר הרשומות, וגם flush לפי זמן. אחרת הרשומות האחרונות ב-stream איטי מחכות לנצח.</li><li>אחוזונים לא מתאימים ל-streaming פשוט: בשביל p99 צריך את כל הערכים, או מבנה מקורב כמו t-digest. ספירה, סכום, מקסימום ו-<code>n</code> הגדולים ביותר מתאימים מצוין.</li></ul>`
  }
},
{
  id: "py-settings", track: "python", level: 2, kind: "write", minutes: 25,
  title: { en: "Settings that fail at startup, not at 3 am", he: "הגדרות שנופלות ב-startup, ולא ב-3 בלילה" },
  why: { en: "A typo in one environment variable should stop the deploy with a clear message. It should not show up hours later as a strange error, and it must not print the database password in the log.", he: "טעות הקלדה במשתנה סביבה צריכה לעצור את ה-deploy עם הודעה ברורה. היא לא אמורה לצוץ אחרי שעות כשגיאה מוזרה, ואסור שתדפיס ללוג את הסיסמה של ה-database." },
  learn: {
    en: `<p><b>pydantic</b> turns text into typed values and collects all the errors at once:</p>
<pre>class Mail(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)  # unknown keys fail, and it is read-only
    host: str                                               # required
    retries: int = Field(default=3, ge=0, le=10)            # "5" becomes 5, and 11 is refused
    key: SecretStr                                          # prints as **********
    to: list[str] = []

    @field_validator("to", mode="before")                   # runs before the type check
    @classmethod
    def split(cls, v):
        return v.split(";") if isinstance(v, str) else v

    @model_validator(mode="after")                          # sees all the fields together
    def check(self):
        if self.host == "localhost" and self.to:
            raise ValueError("no real mail from localhost")
        return self</pre>
<p><code>Mail.model_validate({...})</code> raises <code>ValidationError</code>. Its <code>errors()</code> is a list of dicts with <code>loc</code> (a tuple with the field name, empty for a model validator), <code>msg</code> and <code>input</code>. <b>The normal text of the exception contains the input values</b>, so don't print it when one of them can be a secret.</p>
<p><code>raise X(...) from None</code> hides the earlier exception from the traceback.</p>`,
    he: `<p>הספרייה <b>pydantic</b> הופכת טקסט לערכים עם טיפוס, ואוספת את כל השגיאות בבת אחת:</p>
<pre>class Mail(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)  # unknown keys fail, and it is read-only
    host: str                                               # required
    retries: int = Field(default=3, ge=0, le=10)            # "5" becomes 5, and 11 is refused
    key: SecretStr                                          # prints as **********
    to: list[str] = []

    @field_validator("to", mode="before")                   # runs before the type check
    @classmethod
    def split(cls, v):
        return v.split(";") if isinstance(v, str) else v

    @model_validator(mode="after")                          # sees all the fields together
    def check(self):
        if self.host == "localhost" and self.to:
            raise ValueError("no real mail from localhost")
        return self</pre>
<p>הקריאה <code>Mail.model_validate({...})</code> זורקת <code>ValidationError</code>. המתודה <code>errors()</code> שלה מחזירה רשימה של dict-ים עם <code>loc</code> (tuple עם שם השדה, ריק ב-model validator), עם <code>msg</code> ועם <code>input</code>. <b>הטקסט הרגיל של החריגה כולל את ערכי הקלט</b>, ולכן לא מדפיסים אותו כשאחד מהם יכול להיות סוד.</p>
<p>הביטוי <code>raise X(...) from None</code> מסתיר את החריגה הקודמת מה-traceback.</p>`
  },
  task: {
    en: `<p>Write <code>Settings</code> and <code>load_settings(env)</code>. <code>env</code> is a mapping of strings, such as <code>os.environ</code>. A field <code>port</code> is read from <code>APP_PORT</code>, and so on:</p><ul><li><code>database_url</code>: required, starts with <code>postgres://</code> or <code>postgresql://</code>;</li><li><code>db_password</code>: required, a <code>SecretStr</code>;</li><li><code>port</code>: 1 to 65535, default 8080;</li><li><code>log_level</code>: <code>DEBUG</code>, <code>INFO</code>, <code>WARNING</code> or <code>ERROR</code>, accepted in any case and stored in upper case, default <code>INFO</code>;</li><li><code>allowed_hosts</code>: a list from comma-separated text, without spaces around the names and without empty names, default <code>[]</code>;</li><li><code>tls_cert</code> and <code>tls_key</code>: optional strings, default <code>None</code>. Setting only one of them is an error.</li></ul><p>Settings are read-only. Variables without the <code>APP_</code> prefix are ignored, but an unknown <code>APP_</code> variable is an error, because it is probably a typo.</p><p>When something is wrong, raise <code>ConfigError</code> with one message that names <b>every</b> bad variable by its full name (<code>APP_PORT</code>). For the TLS pair, name both. No value of any variable may appear in the message or in the traceback.</p>`,
    he: `<p>כתוב את <code>Settings</code> ואת <code>load_settings(env)</code>. הפרמטר <code>env</code> הוא מיפוי של מחרוזות, כמו <code>os.environ</code>. השדה <code>port</code> נקרא מ-<code>APP_PORT</code>, וכן הלאה:</p><ul><li>השדה <code>database_url</code>: חובה, מתחיל ב-<code>postgres://</code> או ב-<code>postgresql://</code>.</li><li>השדה <code>db_password</code>: חובה, מסוג <code>SecretStr</code>.</li><li>השדה <code>port</code>: בין 1 ל-65535, ברירת מחדל 8080.</li><li>השדה <code>log_level</code>: אחד מ-<code>DEBUG</code>, <code>INFO</code>, <code>WARNING</code>, <code>ERROR</code>. מתקבל באותיות גדולות או קטנות, נשמר בגדולות, וברירת המחדל היא <code>INFO</code>.</li><li>השדה <code>allowed_hosts</code>: רשימה מטקסט שמופרד בפסיקים, בלי רווחים סביב השמות ובלי שמות ריקים, ברירת מחדל <code>[]</code>.</li><li>השדות <code>tls_cert</code> ו-<code>tls_key</code>: מחרוזות לא חובה, ברירת מחדל <code>None</code>. אם הוגדר רק אחד מהם, זאת שגיאה.</li></ul><p>ההגדרות הן לקריאה בלבד. מתעלמים ממשתנים בלי הקידומת <code>APP_</code>, אבל משתנה <code>APP_</code> לא מוכר הוא שגיאה, כי כנראה מישהו טעה בהקלדה.</p><p>כשמשהו לא תקין, זרוק <code>ConfigError</code> עם הודעה אחת שמזכירה את <b>כל</b> המשתנים הבעייתיים בשם המלא (<code>APP_PORT</code>). בזוג ה-TLS, הזכר את שניהם. אסור שערך של משתנה כלשהו יופיע בהודעה או ב-traceback.</p>`
  },
  files: { "settings.py": `from collections.abc import Mapping

from pydantic import BaseModel, SecretStr

PREFIX = "APP_"


class ConfigError(Exception):
    """The configuration is wrong. The message names every bad variable, and no values."""


class Settings(BaseModel):
    database_url: str
    db_password: SecretStr
    port: int = 8080


def load_settings(env: Mapping[str, str]) -> Settings:
    return Settings(**{k.removeprefix(PREFIX).lower(): v for k, v in env.items() if k.startswith(PREFIX)})
` },
  tests: { "test_settings.py": `import traceback

import pytest

from settings import ConfigError, load_settings

OK = {"APP_DATABASE_URL": "postgres://db/shop", "APP_DB_PASSWORD": "hunter2-secret"}


def problem(**env):
    """Load a bad configuration; return the message, and check that no value leaked."""
    env = {**OK, **{k: v for k, v in env.items() if v is not None}}
    env = {k: v for k, v in env.items() if v != "UNSET"}
    with pytest.raises(ConfigError) as e:
        load_settings(env)
    text = "".join(traceback.format_exception(e.value))
    leaked = [k for k, v in env.items() if len(v) > 3 and v in text]
    assert not leaked, f"the value of {leaked} is in the traceback"
    return str(e.value)


def test_defaults():
    s = load_settings(OK)
    assert (s.database_url, s.db_password.get_secret_value()) == ("postgres://db/shop", "hunter2-secret")
    assert (s.port, s.log_level, s.allowed_hosts, s.tls_cert, s.tls_key) == (8080, "INFO", [], None, None)


def test_values_are_converted():
    s = load_settings({**OK, "APP_PORT": "9000", "APP_LOG_LEVEL": "warning", "APP_ALLOWED_HOSTS": "a.example.com, b.example.com,,"})
    assert (s.port, s.log_level, s.allowed_hosts) == (9000, "WARNING", ["a.example.com", "b.example.com"])


def test_other_variables_are_ignored():
    assert load_settings({**OK, "PATH": "/usr/bin", "HOME": "/root"}).port == 8080


def test_the_password_is_not_printed():
    assert "hunter2" not in repr(load_settings(OK))


def test_settings_are_read_only():
    s = load_settings(OK)
    with pytest.raises(Exception):
        s.port = 1
    assert s.port == 8080


@pytest.mark.parametrize("name, value", [
    ("APP_PORT", "eighty"), ("APP_PORT", "70000"), ("APP_PORT", "0"), ("APP_LOG_LEVEL", "loud"),
    ("APP_DATABASE_URL", "mysql://db/shop"), ("APP_DATABASE_URL", "UNSET"), ("APP_DB_PASSWORD", "UNSET"),
])
def test_a_bad_variable_is_named(name, value):
    assert name in problem(**{name: value})


def test_a_typo_is_an_error():
    assert "APP_PROT" in problem(APP_PROT="9000")


def test_all_the_problems_in_one_message():
    msg = problem(APP_PORT="eighty", APP_LOG_LEVEL="loud", APP_DB_PASSWORD="UNSET")
    assert all(n in msg for n in ("APP_PORT", "APP_LOG_LEVEL", "APP_DB_PASSWORD")), msg


def test_tls_needs_both():
    both = load_settings({**OK, "APP_TLS_CERT": "/tls/crt.pem", "APP_TLS_KEY": "/tls/key.pem"})
    assert (both.tls_cert, both.tls_key) == ("/tls/crt.pem", "/tls/key.pem")
    for one in ("APP_TLS_CERT", "APP_TLS_KEY"):
        msg = problem(**{one: "/tls/one.pem"})
        assert "APP_TLS_CERT" in msg and "APP_TLS_KEY" in msg
` },
  solution: { "settings.py": `from collections.abc import Mapping
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, SecretStr, ValidationError, field_validator, model_validator

PREFIX = "APP_"


class ConfigError(Exception):
    """The configuration is wrong. The message names every bad variable, and no values."""


class Settings(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)

    database_url: str = Field(pattern=r"^postgres(ql)?://")
    db_password: SecretStr
    port: int = Field(default=8080, ge=1, le=65535)
    log_level: Literal["DEBUG", "INFO", "WARNING", "ERROR"] = "INFO"
    allowed_hosts: list[str] = []
    tls_cert: str | None = None
    tls_key: str | None = None

    @field_validator("log_level", mode="before")
    @classmethod
    def upper(cls, v):
        return v.upper() if isinstance(v, str) else v

    @field_validator("allowed_hosts", mode="before")
    @classmethod
    def split(cls, v):
        return [h.strip() for h in v.split(",") if h.strip()] if isinstance(v, str) else v

    @model_validator(mode="after")
    def tls_pair(self):
        if (self.tls_cert is None) != (self.tls_key is None):
            raise ValueError("set both APP_TLS_CERT and APP_TLS_KEY, or neither")
        return self


def load_settings(env: Mapping[str, str]) -> Settings:
    values = {k.removeprefix(PREFIX).lower(): v for k, v in env.items() if k.startswith(PREFIX)}
    try:
        return Settings.model_validate(values)
    except ValidationError as e:
        lines = [": ".join([*(PREFIX + str(x).upper() for x in err["loc"][:1]), err["msg"]]) for err in e.errors()]
    raise ConfigError("bad configuration:\\n" + "\\n".join(lines))
` },
  hints: [
    { en: `<code>extra="forbid"</code> finds the typos. A <code>Literal[...]</code> type with a <code>mode="before"</code> validator that calls <code>upper()</code> covers the log level.`, he: `ההגדרה <code>extra="forbid"</code> מוצאת את טעויות ההקלדה. טיפוס <code>Literal[...]</code> עם validator מסוג <code>mode="before"</code> שקורא ל-<code>upper()</code> מכסה את רמת הלוג.` },
    { en: `Build the message yourself from <code>e.errors()</code>, using only <code>loc</code> and <code>msg</code>. Never use <code>str(e)</code>.`, he: `בנה את ההודעה בעצמך מתוך <code>e.errors()</code>, ורק מ-<code>loc</code> ומ-<code>msg</code>. אל תשתמש ב-<code>str(e)</code>.` },
    { en: `The old exception is still attached to yours. Use <code>raise ConfigError(...) from None</code>, or raise after the <code>except</code> block has ended.`, he: `החריגה הישנה עדיין צמודה לחדשה. השתמש ב-<code>raise ConfigError(...) from None</code>, או זרוק אחרי שבלוק ה-<code>except</code> הסתיים.` }
  ],
  lessons: ["python-infra-toolbox"],
  after: {
    en: `<ul><li>In a real service use the <code>pydantic-settings</code> package: it reads the environment, <code>.env</code> files and secret files. The rules you wrote stay the same.</li><li><code>from None</code> only hides the old exception when it is printed. It stays in <code>__context__</code>, and an error tracker may still read it. Raising after the <code>except</code> block leaves nothing behind.</li><li>Kubernetes adds variables for every Service in the namespace. A Service called <code>app</code> gives you <code>APP_PORT=tcp://10.0.0.7:80</code>, which breaks this very setting. Set <code>enableServiceLinks: false</code> in the Pod.</li><li>Load the settings once in <code>main</code> and pass them on. If a module reads <code>os.environ</code> at import time, a test can't change it.</li></ul>`,
    he: `<ul><li>בשירות אמיתי השתמש בחבילה <code>pydantic-settings</code>: היא קוראת משתני סביבה, קבצי <code>.env</code> וקבצי סודות. הכללים שכתבת נשארים אותו דבר.</li><li>הביטוי <code>from None</code> רק מסתיר את החריגה הישנה בהדפסה. היא נשארת ב-<code>__context__</code>, וכלי מעקב שגיאות עדיין יכול לקרוא אותה. כשזורקים אחרי בלוק ה-<code>except</code> לא נשאר כלום.</li><li>ב-Kubernetes ה-Pod מקבל משתנים אוטומטיים לכל Service ב-namespace. ל-Service בשם <code>app</code> יהיה <code>APP_PORT=tcp://10.0.0.7:80</code>, וזה שובר בדיוק את ההגדרה הזאת. הגדר <code>enableServiceLinks: false</code> ב-Pod.</li><li>טען את ההגדרות פעם אחת ב-<code>main</code> והעבר אותן הלאה. אם מודול קורא את <code>os.environ</code> בזמן ה-import, טסט לא יכול לשנות את זה.</li></ul>`
  }
},
{
  id: "py-taskgroup-limit", track: "python", level: 3, kind: "write", minutes: 25,
  title: { en: "Ask 500 hosts, 20 at a time, and stop at the first failure", he: "לפנות ל-500 שרתים, 20 במקביל, ולעצור בכישלון הראשון" },
  why: { en: "A plain <code>gather</code> opens 500 connections at once, and when one call fails the other 499 keep running in the background.", he: "שימוש פשוט ב-<code>gather</code> פותח 500 חיבורים בבת אחת, וכשקריאה אחת נכשלת, 499 האחרות ממשיכות לרוץ ברקע." },
  learn: {
    en: `<p><code>asyncio.TaskGroup</code> is a block that owns its tasks. It ends only when all of them ended. If one fails, it cancels the others, waits for their cleanup, and raises an <code>ExceptionGroup</code> with the failures, in the order they happened:</p>
<pre>async with asyncio.TaskGroup() as tg:
    a = tg.create_task(ping("db"))
    b = tg.create_task(ping("cache"))
print(a.result(), b.result())        # both are done here</pre>
<p><code>asyncio.Semaphore(n)</code> lets <code>n</code> tasks into its block at the same time. <code>asyncio.timeout(s)</code> cancels what is inside its block after <code>s</code> seconds and raises <code>TimeoutError</code>:</p>
<pre>async with door:                     # wait for a free place
    ...
async with asyncio.timeout(2):       # the clock starts here
    ...</pre>
<p>The order of nested blocks matters: a clock that starts before the semaphore also counts the time in the queue.</p>
<p>In this lab the clock is virtual. A test that sleeps 30 seconds ends at once, and the times are exact.</p>`,
    he: `<p>המחלקה <code>asyncio.TaskGroup</code> היא בלוק שהמשימות שייכות לו. הוא מסתיים רק כשכולן הסתיימו. אם אחת נכשלת, הוא מבטל את האחרות, מחכה לניקוי שלהן, וזורק <code>ExceptionGroup</code> עם הכישלונות לפי הסדר שבו קרו:</p>
<pre>async with asyncio.TaskGroup() as tg:
    a = tg.create_task(ping("db"))
    b = tg.create_task(ping("cache"))
print(a.result(), b.result())        # both are done here</pre>
<p>האובייקט <code>asyncio.Semaphore(n)</code> מכניס לבלוק שלו עד <code>n</code> משימות במקביל. הבלוק <code>asyncio.timeout(s)</code> מבטל את מה שבתוכו אחרי <code>s</code> שניות וזורק <code>TimeoutError</code>:</p>
<pre>async with door:                     # wait for a free place
    ...
async with asyncio.timeout(2):       # the clock starts here
    ...</pre>
<p>הסדר של בלוקים מקוננים חשוב: שעון שמתחיל לפני ה-semaphore סופר גם את זמן ההמתנה בתור.</p>
<p>במעבדה הזאת השעון וירטואלי. טסט שישן 30 שניות נגמר מיד, והזמנים מדויקים.</p>`
  },
  task: {
    en: `<p>Write <code>run_all(items, fn, limit, timeout)</code>. It awaits <code>fn(item)</code> for every item:</p><ul><li>returns the results in the order of the items;</li><li>at most <code>limit</code> calls run at the same time, and a new one starts as soon as another ends (not in batches);</li><li>each call gets <code>timeout</code> seconds. Waiting for its turn doesn't count. A call that takes longer ends everything with <code>TimeoutError</code>;</li><li>when a call fails, all the others are cancelled, the running ones and the waiting ones. (One waiting call may still start at the moment of the failure, if it is cancelled at once.) After their cleanup, <code>run_all</code> raises the <b>first</b> failure itself (a <code>ValueError</code> stays a <code>ValueError</code>), not an <code>ExceptionGroup</code>;</li><li>if <code>run_all</code> is cancelled from outside, so are all its calls;</li><li>a <code>limit</code> below 1 raises <code>ValueError</code>, instead of waiting forever.</li></ul>`,
    he: `<p>כתוב את <code>run_all(items, fn, limit, timeout)</code>. היא עושה await ל-<code>fn(item)</code> לכל איבר:</p><ul><li>מחזירה את התוצאות לפי סדר האיברים.</li><li>לכל היותר <code>limit</code> קריאות רצות במקביל, וקריאה חדשה מתחילה ברגע שאחרת מסתיימת (לא בקבוצות).</li><li>כל קריאה מקבלת <code>timeout</code> שניות. ההמתנה לתור לא נספרת. קריאה ארוכה יותר מסיימת את הכול עם <code>TimeoutError</code>.</li><li>כשקריאה נכשלת, כל האחרות מתבטלות, אלה שרצות ואלה שמחכות. (מותר שקריאה אחת שחיכתה עוד תתחיל ברגע הכישלון, אם היא מתבטלת מיד.) אחרי הניקוי שלהן, <code>run_all</code> זורקת את הכישלון <b>הראשון</b> עצמו (<code>ValueError</code> נשאר <code>ValueError</code>), ולא <code>ExceptionGroup</code>.</li><li>אם מבטלים את <code>run_all</code> מבחוץ, גם כל הקריאות שלה מתבטלות.</li><li>ערך <code>limit</code> קטן מ-1 זורק <code>ValueError</code>, במקום לחכות לנצח.</li></ul>`
  },
  files: { "fanout.py": `import asyncio


async def run_all(items, fn, limit, timeout):
    """Await fn(item) for every item, at most \`limit\` at a time; return the results in order."""
    return [await fn(item) for item in items]
` },
  tests: { "test_fanout.py": `import asyncio

import pytest

from fanout import run_all


class Calls:
    """fn(item) sleeps \`item\` seconds. It records what started, ended and was cancelled."""

    def __init__(self, fail=None):
        self.fail = fail or {}
        self.started, self.cancelled, self.running, self.peak = [], [], 0, 0

    async def __call__(self, seconds):
        self.started.append(seconds)
        self.running += 1
        self.peak = max(self.peak, self.running)
        try:
            await asyncio.sleep(seconds)
            if seconds in self.fail:
                raise self.fail[seconds]
            return f"slept {seconds}"
        except asyncio.CancelledError:
            await asyncio.sleep(0.5)  # cleanup, for example closing a connection
            self.cancelled.append(seconds)
            raise
        finally:
            self.running -= 1


def run(items, calls, limit, timeout=100, error=None):
    """Returns (result or exception, seconds it took)."""
    async def main():
        loop = asyncio.get_running_loop()
        start = loop.time()
        try:
            got = await run_all(items, calls, limit, timeout)
        except BaseException as e:
            if error is None or type(e) is not error:
                raise
            got = e
        took = loop.time() - start
        assert calls.running == 0, f"{calls.running} calls still run after run_all ended"
        await asyncio.sleep(1000)  # a forgotten task would start more calls now
        return got, round(took, 3)
    return asyncio.run(main())


def test_results_are_in_order():
    assert run([3, 1, 2], Calls(), limit=3) == (["slept 3", "slept 1", "slept 2"], 3)


def test_no_items():
    assert run([], Calls(), limit=3) == ([], 0)


def test_a_new_call_starts_when_one_ends():
    calls = Calls()
    _, took = run([3, 1, 1, 1], calls, limit=2)
    assert calls.peak == 2, f"{calls.peak} calls ran at the same time, the limit is 2"
    assert took == 3


def test_waiting_in_the_queue_is_not_a_timeout():
    assert run([2, 2, 2, 2], Calls(), limit=1, timeout=3) == (["slept 2"] * 4, 8)


def test_a_slow_call_times_out():
    calls = Calls()
    error, took = run([50, 1, 7], calls, limit=2, timeout=5, error=TimeoutError)
    assert isinstance(error, TimeoutError)
    assert 5 <= took <= 6, f"run_all ended after {took} seconds"


def test_the_first_failure_stops_everything():
    calls = Calls(fail={2: ValueError("host 2 is down")})
    error, took = run([10, 2, 20, 30, 40, 50], calls, limit=3, error=ValueError)
    assert str(error) == "host 2 is down"
    assert {10, 20} <= set(calls.cancelled)
    assert 50 not in calls.started, "the waiting calls were not cancelled"
    assert took == 2.5


def test_the_first_of_two_failures_is_raised():
    calls = Calls(fail={3: ValueError("late"), 1: KeyError("early")})
    error, _ = run([3, 1], calls, limit=2, error=KeyError)
    assert error.args == ("early",)


def test_cancel_from_outside():
    calls = Calls()

    async def main():
        task = asyncio.create_task(run_all([10, 20, 30], calls, 2, 100))
        await asyncio.sleep(1)
        task.cancel()
        with pytest.raises(asyncio.CancelledError):
            await task
        return sorted(calls.cancelled), calls.started
    assert asyncio.run(main()) == ([10, 20], [10, 20])


def test_a_bad_limit():
    with pytest.raises(ValueError):
        asyncio.run(asyncio.wait_for(run_all([1], Calls(), 0, 5), 60))
` },
  solution: { "fanout.py": `import asyncio


async def run_all(items, fn, limit, timeout):
    """Await fn(item) for every item, at most \`limit\` at a time; return the results in order."""
    if limit < 1:
        raise ValueError(f"limit must be at least 1, got {limit}")
    slots = asyncio.Semaphore(limit)

    async def one(item):
        async with slots, asyncio.timeout(timeout):  # first the slot, then the clock
            return await fn(item)

    try:
        async with asyncio.TaskGroup() as tg:
            tasks = [tg.create_task(one(item)) for item in items]
    except ExceptionGroup as group:
        raise group.exceptions[0]
    return [t.result() for t in tasks]
` },
  hints: [
    { en: `Write a small inner function <code>one(item)</code> that takes a slot, starts the clock and awaits <code>fn(item)</code>. Create one task per item in the group.`, he: `כתוב פונקציה פנימית קטנה <code>one(item)</code> שתופסת מקום, מפעילה את השעון ועושה await ל-<code>fn(item)</code>. צור בתוך ה-group משימה לכל איבר.` },
    { en: `Keep the list of tasks. After the block, <code>[t.result() for t in tasks]</code> is already in the right order.`, he: `שמור את רשימת המשימות. אחרי הבלוק, הביטוי <code>[t.result() for t in tasks]</code> כבר נמצא בסדר הנכון.` },
    { en: `Wrap the group with <code>try: ... except ExceptionGroup as group: raise group.exceptions[0]</code>.`, he: `עטוף את ה-group ב-<code>try: ... except ExceptionGroup as group: raise group.exceptions[0]</code>.` }
  ],
  lessons: ["py-asyncio-deep"],
  after: {
    en: `<ul><li>When <code>gather</code> fails, it raises the first error and leaves the other tasks running. With <code>return_exceptions=True</code> it waits for all of them, and mixes errors into the results. <code>TaskGroup</code> (Python 3.11) is the safe default.</li><li>A semaphore limits the running calls, not the tasks. For a million items, start <code>limit</code> workers that read from one iterator, or a million task objects sit in memory.</li><li>With a semaphore, the failed call gives its slot back before the group hears about the failure, so one waiting call can start and get cancelled at once. If even that is too much, set a flag on failure and check it after you get the slot.</li><li>Raising only the first failure loses the rest. Log the group before you unwrap it, or let the caller use <code>except*</code>.</li></ul>`,
    he: `<ul><li>כש-<code>gather</code> נכשלת, היא זורקת את השגיאה הראשונה ומשאירה את שאר המשימות לרוץ. עם <code>return_exceptions=True</code> היא מחכה לכולן, ומערבבת שגיאות בתוך התוצאות. ברירת המחדל הבטוחה היא <code>TaskGroup</code> (מפייתון 3.11).</li><li>ה-semaphore מגביל את הקריאות שרצות, ולא את מספר המשימות. למיליון איברים הפעל <code>limit</code> עובדים שקוראים מ-iterator אחד. אחרת מיליון אובייקטים של Task יושבים בזיכרון.</li><li>עם semaphore, הקריאה שנכשלה מחזירה את המקום שלה לפני שה-group שומע על הכישלון, ולכן קריאה אחת שחיכתה יכולה להתחיל ולהתבטל מיד. אם גם זה יותר מדי, הדלק דגל בזמן הכישלון ובדוק אותו אחרי שקיבלת מקום.</li><li>כשזורקים רק את הכישלון הראשון מאבדים את השאר. כתוב את ה-group ללוג לפני שאתה מפרק אותו, או תן לקורא להשתמש ב-<code>except*</code>.</li></ul>`
  }
},
{
  id: "py-cancel-cleanup", track: "python", level: 3, kind: "fix", minutes: 25,
  title: { en: "The deploy was cancelled and the lock is still held", he: "ה-deploy בוטל וה-lock עדיין תפוס" },
  why: { en: `Someone pressed Cancel in the pipeline. The job ignored it, reported "failed", and the next deploys waited for a lock that nobody released.`, he: `מישהו לחץ Cancel ב-pipeline. ה-job התעלם, דיווח "failed", וה-deploy-ים הבאים חיכו ל-lock שאף אחד לא שחרר.` },
  learn: {
    en: `<p>Cancelling a task throws <code>asyncio.CancelledError</code> into it, at the <code>await</code> where it stands. It is a <code>BaseException</code>, so <code>except Exception</code> lets it pass. A bare <code>except:</code> catches it, and then the task is not cancelled at all. Catch it only to clean up, and always raise it again.</p>
<pre>try:
    await copy(src, dst)
finally:                      # runs on success, error and cancel
    await dst.close()         # awaiting in the cleanup is fine</pre>
<p>But a cleanup that hangs blocks the cancel forever, so give it its own time limit.</p>
<p><code>asyncio.timeout</code> works with the same mechanism: it cancels the block, and turns the cancel into <code>TimeoutError</code> on the way out. The code inside can also raise a <code>TimeoutError</code> of its own, for example from a socket. This is how you tell them apart:</p>
<pre>try:
    async with asyncio.timeout(5) as limit:
        await work()
except TimeoutError:
    if limit.expired():       # it was our clock, not an error from work()
        ...</pre>`,
    he: `<p>ביטול של משימה זורק לתוכה <code>asyncio.CancelledError</code>, ב-<code>await</code> שבו היא עומדת. זאת <code>BaseException</code>, ולכן <code>except Exception</code> לא תופס אותה. לעומת זאת <code>except:</code> בלי סוג כן תופס, ואז המשימה בכלל לא מתבטלת. תפוס אותה רק בשביל ניקוי, ותמיד זרוק אותה הלאה.</p>
<pre>try:
    await copy(src, dst)
finally:                      # runs on success, error and cancel
    await dst.close()         # awaiting in the cleanup is fine</pre>
<p>אבל ניקוי שנתקע חוסם את הביטול לנצח, ולכן תן לו מגבלת זמן משלו.</p>
<p>גם <code>asyncio.timeout</code> עובד על אותו מנגנון: הוא מבטל את הבלוק, וביציאה הופך את הביטול ל-<code>TimeoutError</code>. גם הקוד שבפנים יכול לזרוק <code>TimeoutError</code> משלו, למשל מ-socket. כך מבדילים ביניהם:</p>
<pre>try:
    async with asyncio.timeout(5) as limit:
        await work()
except TimeoutError:
    if limit.expired():       # it was our clock, not an error from work()
        ...</pre>`
  },
  task: {
    en: `<p>Fix <code>deploy(lock, apply, report, timeout=60, cleanup=5)</code>. <code>lock.acquire()</code>, <code>lock.release()</code>, <code>apply()</code> and <code>report(outcome)</code> are all async.</p><ul><li>Once the lock is acquired, it is released exactly once, whatever happens. If <code>acquire</code> fails or is cancelled, there is no report and no release.</li><li><code>report</code> is called once, before the release, with one of these outcomes:<ul><li><code>"ok"</code>: and <code>deploy</code> returns <code>"ok"</code>;</li><li><code>"timeout"</code>: <code>apply</code> ran longer than <code>timeout</code> seconds. Raise <code>TimeoutError</code>;</li><li><code>"cancelled"</code>: <code>deploy</code> was cancelled while <code>apply</code> was running. The <code>CancelledError</code> goes on to the caller;</li><li><code>"failed"</code>: <code>apply</code> raised an error, and that includes its own <code>TimeoutError</code>. Raise the same error.</li></ul></li><li><code>report</code> and <code>release</code> get at most <code>cleanup</code> seconds each. If one of them hangs or raises an error, log it and go on: the outcome of the deploy doesn't change.</li><li>If the cancel arrives during <code>report</code>, the lock is still released, and the cancel goes on.</li></ul>`,
    he: `<p>תקן את <code>deploy(lock, apply, report, timeout=60, cleanup=5)</code>. הפונקציות <code>lock.acquire()</code>, <code>lock.release()</code>, <code>apply()</code> ו-<code>report(outcome)</code> כולן async.</p><ul><li>מרגע שה-lock נתפס, הוא משוחרר בדיוק פעם אחת, מה שלא יקרה. אם <code>acquire</code> נכשלת או מתבטלת, אין report ואין release.</li><li>הפונקציה <code>report</code> נקראת פעם אחת, לפני השחרור, עם אחת התוצאות האלה:<ul><li>התוצאה <code>"ok"</code>: ואז <code>deploy</code> מחזירה <code>"ok"</code>.</li><li>התוצאה <code>"timeout"</code>: הפונקציה <code>apply</code> רצה יותר מ-<code>timeout</code> שניות. זרוק <code>TimeoutError</code>.</li><li>התוצאה <code>"cancelled"</code>: ביטלו את <code>deploy</code> בזמן ש-<code>apply</code> רצה. ה-<code>CancelledError</code> ממשיך אל הקורא.</li><li>התוצאה <code>"failed"</code>: הפונקציה <code>apply</code> זרקה שגיאה, כולל <code>TimeoutError</code> משלה. זרוק את אותה שגיאה.</li></ul></li><li>הפונקציות <code>report</code> ו-<code>release</code> מקבלות לכל היותר <code>cleanup</code> שניות כל אחת. אם אחת מהן נתקעת או זורקת שגיאה, כתוב ללוג והמשך: תוצאת ה-deploy לא משתנה.</li><li>אם הביטול מגיע בזמן <code>report</code>, ה-lock עדיין משוחרר והביטול ממשיך הלאה.</li></ul>`
  },
  files: { "deploy.py": `import asyncio
import logging

log = logging.getLogger("deploy")


async def deploy(lock, apply, report, timeout=60, cleanup=5):
    """Run apply() while holding the lock, and report the outcome."""
    await lock.acquire()
    try:
        await asyncio.wait_for(apply(), timeout)
        await report("ok")
    except:
        log.error("deploy failed")
        await report("failed")
    await lock.release()
    return "ok"
` },
  tests: { "test_deploy.py": `import asyncio

import pytest

from deploy import deploy


class World:
    """A fake lock, apply and report. The *_takes values are seconds; an exception is raised after them."""

    def __init__(self, acquire_takes=0, apply_takes=1, report_takes=0, release_takes=0, apply_error=None, report_error=None, release_error=None):
        self.times = {"acquire": acquire_takes, "apply": apply_takes, "report": report_takes, "release": release_takes}
        self.errors = {"apply": apply_error, "report": report_error, "release": release_error}
        self.events = []

    async def _do(self, name, event):
        self.events.append(event)
        await asyncio.sleep(self.times[name])
        if self.errors.get(name):
            raise self.errors[name]

    async def acquire(self):
        await self._do("acquire", "acquire")

    async def release(self):
        await self._do("release", "release")

    async def apply(self):
        await self._do("apply", "apply")

    async def report(self, outcome):
        await self._do("report", f"report {outcome}")

    def run(self, cancel_at=None, **kw):
        """Returns (result or exception, seconds it took)."""
        async def main():
            loop = asyncio.get_running_loop()
            start = loop.time()
            task = asyncio.create_task(deploy(self, self.apply, self.report, **kw))
            if cancel_at is not None:
                loop.call_later(cancel_at, task.cancel)
            await asyncio.wait([task], timeout=1000)
            assert task.done(), "deploy hangs"
            got = asyncio.CancelledError() if task.cancelled() else task.exception() or task.result()
            return got, round(loop.time() - start, 3)
        return asyncio.run(main())


def test_success():
    w = World()
    assert w.run() == ("ok", 1)
    assert w.events == ["acquire", "apply", "report ok", "release"]


def test_an_error_is_reported_and_raised():
    w = World(apply_error=RuntimeError("bad image"))
    got, _ = w.run()
    assert w.events == ["acquire", "apply", "report failed", "release"]
    assert got is w.errors["apply"], f"deploy must raise the error of apply, got {got!r}"


def test_timeout():
    w = World(apply_takes=500)
    got, took = w.run(timeout=10)
    assert w.events == ["acquire", "apply", "report timeout", "release"]
    assert isinstance(got, TimeoutError) and took == 10


def test_a_timeout_error_from_apply_is_a_failure():
    w = World(apply_error=TimeoutError("the database did not answer"))
    got, _ = w.run()
    assert w.events == ["acquire", "apply", "report failed", "release"]
    assert got is w.errors["apply"]


def test_cancel():
    w = World(apply_takes=30)
    got, took = w.run(cancel_at=3)
    assert w.events == ["acquire", "apply", "report cancelled", "release"]
    assert isinstance(got, asyncio.CancelledError), f"the cancel was swallowed: deploy ended with {got!r}"
    assert took == 3


def test_cancel_while_waiting_for_the_lock():
    w = World(acquire_takes=30)
    got, _ = w.run(cancel_at=3)
    assert w.events == ["acquire"]
    assert isinstance(got, asyncio.CancelledError)


def test_cancel_during_the_report():
    w = World(apply_takes=1, report_takes=4)
    got, _ = w.run(cancel_at=2)
    assert w.events == ["acquire", "apply", "report ok", "release"]
    assert isinstance(got, asyncio.CancelledError)


def test_a_report_that_hangs():
    w = World(apply_error=RuntimeError("bad image"), report_takes=9999)
    got, took = w.run(cleanup=5)
    assert w.events[-1] == "release", "a report that hangs must not keep the lock"
    assert got is w.errors["apply"]
    assert took == 6


def test_a_report_that_fails():
    w = World(report_error=ConnectionError("the chat is down"))
    assert w.run()[0] == "ok"
    assert w.events == ["acquire", "apply", "report ok", "release"]


def test_a_release_that_hangs_or_fails():
    assert World(release_takes=9999).run(cleanup=5) == ("ok", 6)
    w = World(apply_error=RuntimeError("bad image"), release_error=ConnectionError("no lock server"))
    assert w.run()[0] is w.errors["apply"]
` },
  solution: { "deploy.py": `import asyncio
import logging

log = logging.getLogger("deploy")


async def best_effort(what, call, seconds):
    """Await a cleanup step. It can't hang and it can't hide the outcome."""
    try:
        async with asyncio.timeout(seconds):
            await call
    except Exception:
        log.exception("%s failed", what)


async def deploy(lock, apply, report, timeout=60, cleanup=5):
    """Run apply() while holding the lock, and report the outcome."""
    await lock.acquire()
    try:
        outcome = "failed"
        try:
            async with asyncio.timeout(timeout) as limit:
                await apply()
            outcome = "ok"
        except TimeoutError:
            if limit.expired():
                outcome = "timeout"
            raise
        except asyncio.CancelledError:
            outcome = "cancelled"
            raise
        finally:
            await best_effort("report", report(outcome), cleanup)
    finally:
        await best_effort("release", lock.release(), cleanup)
    return outcome
` },
  hints: [
    { en: `Use two nested <code>try ... finally</code> blocks. The outer one releases the lock, and the inner one reports. <code>acquire</code> stays outside both.`, he: `השתמש בשני בלוקים מקוננים של <code>try ... finally</code>. החיצוני משחרר את ה-lock, והפנימי מדווח. הקריאה ל-<code>acquire</code> נשארת מחוץ לשניהם.` },
    { en: `Keep the outcome in a variable that starts as <code>"failed"</code>, and change it in <code>except TimeoutError</code> (only if <code>limit.expired()</code>) and in <code>except asyncio.CancelledError</code>. Both end with a bare <code>raise</code>.`, he: `שמור את התוצאה במשתנה שמתחיל כ-<code>"failed"</code>, ושנה אותו ב-<code>except TimeoutError</code> (רק אם <code>limit.expired()</code>) וב-<code>except asyncio.CancelledError</code>. שניהם נגמרים ב-<code>raise</code> בלי ארגומנט.` },
    { en: `Write one helper for both cleanup steps: <code>asyncio.timeout(cleanup)</code> around the await, and <code>except Exception</code> that only logs. A cancel is not an <code>Exception</code>, so it passes through.`, he: `כתוב פונקציית עזר אחת לשני שלבי הניקוי: <code>asyncio.timeout(cleanup)</code> סביב ה-await, ו-<code>except Exception</code> שרק כותב ללוג. ביטול הוא לא <code>Exception</code>, ולכן הוא עובר הלאה.` }
  ],
  lessons: ["py-asyncio-deep"],
  after: {
    en: `<ul><li>A process can die without running any <code>finally</code> (SIGKILL, OOM, a node that crashes). A distributed lock needs a TTL that the owner renews, and a fencing token for the writes.</li><li>Kubernetes sends SIGTERM and waits <code>terminationGracePeriodSeconds</code>, 30 by default. The sum of your cleanup limits must be smaller.</li><li>A second cancel can still interrupt the cleanup. When a step must finish, run it as a task with <code>asyncio.shield</code>, and keep a reference to the task and wait for it.</li><li>The linter rule <code>E722</code> (bare except) finds the bug in the starter. <code>except BaseException</code> without a <code>raise</code> is just as bad.</li></ul>`,
    he: `<ul><li>תהליך יכול למות בלי להריץ שום <code>finally</code> (SIGKILL, OOM, או node שקרס). ל-lock מבוזר צריך TTL שהבעלים מחדש, ו-fencing token לכתיבות.</li><li>ב-Kubernetes נשלח SIGTERM, ואז מחכים <code>terminationGracePeriodSeconds</code>, שהוא 30 שניות כברירת מחדל. סכום מגבלות הניקוי שלך חייב להיות קטן יותר.</li><li>ביטול שני עדיין יכול לקטוע את הניקוי. כשצעד חייב להסתיים, הרץ אותו כמשימה עם <code>asyncio.shield</code>, שמור הפניה למשימה וחכה לה.</li><li>כלל ה-lint <code>E722</code> (שימוש ב-except בלי סוג) מוצא את הבאג בקוד ההתחלתי. גם <code>except BaseException</code> בלי <code>raise</code> גרוע באותה מידה.</li></ul>`
  }
},
{
  id: "py-rollback", track: "python", level: 3, kind: "write", minutes: 25,
  title: { en: "All or nothing: a context manager that rolls back", he: "הכול או כלום: context manager שעושה rollback" },
  why: { en: "Step 3 of 5 failed. Now there is a DNS record and half a load balancer, and the next run fails because they already exist.", he: "שלב 3 מתוך 5 נכשל. עכשיו יש רשומת DNS וחצי load balancer, והריצה הבאה נכשלת כי הם כבר קיימים." },
  learn: {
    en: `<p><code>with</code> calls <code>__enter__</code> at the start and always calls <code>__exit__</code> at the end. The three arguments of <code>__exit__</code> describe the exception, or are <code>None</code> after a success. A true return value swallows the exception:</p>
<pre>class Span:
    def __enter__(self):
        self.start = time.monotonic()
        return self                       # what "as" gives you
    def __exit__(self, exc_type, exc, tb):
        print("failed" if exc else "ok", time.monotonic() - self.start)
        return False                      # the exception goes on</pre>
<p>For simple cases <code>@contextmanager</code> is shorter. The part before <code>yield</code> is the enter. The exception appears <b>at the yield</b>, so you need a <code>try</code> around it:</p>
<pre>@contextmanager
def folder(path):
    path.mkdir()
    try:
        yield path
    finally:
        shutil.rmtree(path)</pre>
<p><code>exc.add_note("text")</code> adds a line that the traceback prints under the error. <code>os.replace(a, b)</code> moves a file over another in one atomic step, when both are on the same file system.</p>`,
    he: `<p>המילה <code>with</code> קוראת ל-<code>__enter__</code> בהתחלה, ותמיד קוראת ל-<code>__exit__</code> בסוף. שלושת הארגומנטים של <code>__exit__</code> מתארים את החריגה, או שהם <code>None</code> אחרי הצלחה. ערך חזרה שנחשב אמת בולע את החריגה:</p>
<pre>class Span:
    def __enter__(self):
        self.start = time.monotonic()
        return self                       # what "as" gives you
    def __exit__(self, exc_type, exc, tb):
        print("failed" if exc else "ok", time.monotonic() - self.start)
        return False                      # the exception goes on</pre>
<p>במקרים פשוטים <code>@contextmanager</code> קצר יותר. החלק שלפני <code>yield</code> הוא הכניסה. החריגה מופיעה <b>בשורה של ה-yield</b>, ולכן צריך <code>try</code> סביבה:</p>
<pre>@contextmanager
def folder(path):
    path.mkdir()
    try:
        yield path
    finally:
        shutil.rmtree(path)</pre>
<p>הקריאה <code>exc.add_note("text")</code> מוסיפה שורה שה-traceback מדפיס מתחת לשגיאה. הקריאה <code>os.replace(a, b)</code> מעבירה קובץ על גבי אחר בצעד אטומי אחד, כששניהם באותה מערכת קבצים.</p>`
  },
  task: {
    en: `<p>Write two context managers in <code>rollback.py</code>.</p><p><b><code>with Rollback() as undo:</code></b></p><ul><li><code>undo.add(fn, *args, **kwargs)</code> registers an undo step;</li><li>when the block raises anything, even <code>KeyboardInterrupt</code>, the steps run, the last one first. Then the same exception goes on;</li><li>when the block succeeds, no step runs;</li><li>a step that raises an <code>Exception</code> doesn't stop the others and doesn't replace the original exception. Add a note with the text of its error to the original (<code>add_note</code>);</li><li><code>undo.commit()</code> forgets the steps so far (we passed the point of no return). Steps that are added later still count;</li><li>the same object can be used in another <code>with</code>, and starts empty there.</li></ul><p><b><code>with replace_file(path) as tmp:</code></b> gives a temporary <code>Path</code> in the same folder as <code>path</code>. The block writes the new content to it. After a success <code>tmp</code> replaces <code>path</code> in one step. After any exception <code>path</code> is as it was, <code>tmp</code> is gone, and the exception goes on.</p>`,
    he: `<p>כתוב שני context manager-ים ב-<code>rollback.py</code>.</p><p><b>הראשון: <code>with Rollback() as undo:</code></b></p><ul><li>הקריאה <code>undo.add(fn, *args, **kwargs)</code> רושמת צעד ביטול.</li><li>כשהבלוק זורק משהו, אפילו <code>KeyboardInterrupt</code>, הצעדים רצים, האחרון קודם. אחר כך אותה חריגה ממשיכה הלאה.</li><li>כשהבלוק מצליח, שום צעד לא רץ.</li><li>צעד שזורק <code>Exception</code> לא עוצר את האחרים ולא מחליף את החריגה המקורית. הוסף למקורית הערה עם הטקסט של השגיאה שלו (<code>add_note</code>).</li><li>הקריאה <code>undo.commit()</code> שוכחת את הצעדים שנרשמו עד עכשיו (עברנו את נקודת האל-חזור). צעדים שנוספים אחריה עדיין נחשבים.</li><li>אפשר להשתמש באותו אובייקט ב-<code>with</code> נוסף, ושם הוא מתחיל ריק.</li></ul><p><b>השני: <code>with replace_file(path) as tmp:</code></b> נותן <code>Path</code> זמני באותה תיקייה של <code>path</code>. הבלוק כותב אליו את התוכן החדש. אחרי הצלחה <code>tmp</code> מחליף את <code>path</code> בצעד אחד. אחרי חריגה כלשהי <code>path</code> נשאר כמו שהיה, <code>tmp</code> נעלם, והחריגה ממשיכה הלאה.</p>`
  },
  files: { "rollback.py": `import os
from contextlib import contextmanager
from pathlib import Path


class Rollback:
    """Runs the registered undo steps when the block fails."""

    def __enter__(self):
        return self

    def add(self, fn, *args, **kwargs):
        pass

    def commit(self):
        pass

    def __exit__(self, exc_type, exc, tb):
        return False


@contextmanager
def replace_file(path: Path):
    """Give a temporary path; on success it replaces \`path\` in one step."""
    yield path
` },
  tests: { "test_rollback.py": `import pytest

from rollback import Rollback, replace_file


def test_undo_runs_last_first_and_the_error_goes_on():
    done, error = [], RuntimeError("quota exceeded")
    with pytest.raises(RuntimeError) as e:
        with Rollback() as undo:
            undo.add(done.append, "delete dns")
            undo.add(done.append, "delete lb")
            raise error
    assert done == ["delete lb", "delete dns"]
    assert e.value is error


def test_success_undoes_nothing():
    done = []
    with Rollback() as undo:
        undo.add(done.append, "delete dns")
    assert done == []


def test_keyword_arguments():
    got = []
    with pytest.raises(ValueError):
        with Rollback() as undo:
            undo.add(lambda *a, **k: got.append((a, k)), "web-1", force=True)
            raise ValueError
    assert got == [(("web-1",), {"force": True})]


def test_ctrl_c_rolls_back_too():
    done = []
    with pytest.raises(KeyboardInterrupt):
        with Rollback() as undo:
            undo.add(done.append, "delete dns")
            raise KeyboardInterrupt
    assert done == ["delete dns"]


def test_a_failing_undo_does_not_stop_the_others():
    done = []

    def broken(name):
        raise ConnectionError(f"cannot delete {name}")

    with pytest.raises(RuntimeError, match="quota") as e:
        with Rollback() as undo:
            undo.add(done.append, "delete dns")
            undo.add(broken, "lb-7")
            undo.add(done.append, "delete vm")
            raise RuntimeError("quota exceeded")
    assert done == ["delete vm", "delete dns"]
    notes = "\\n".join(getattr(e.value, "__notes__", []))
    assert "cannot delete lb-7" in notes, f"the notes of the error are {notes!r}"


def test_commit():
    done = []
    with pytest.raises(RuntimeError):
        with Rollback() as undo:
            undo.add(done.append, "restore the old version")
            undo.commit()
            undo.add(done.append, "close the maintenance page")
            raise RuntimeError
    assert done == ["close the maintenance page"]


def test_reuse_starts_empty():
    done, undo = [], Rollback()
    with undo:
        undo.add(done.append, "first run")
    with pytest.raises(RuntimeError):
        with undo:
            undo.add(done.append, "second run")
            raise RuntimeError
    assert done == ["second run"]


@pytest.fixture
def conf(tmp_path):
    path = tmp_path / "nginx.conf"
    path.write_text("old")
    return path


def test_replace_file(conf):
    with replace_file(conf) as tmp:
        assert tmp != conf and tmp.parent == conf.parent
        tmp.write_text("new")
        assert conf.read_text() == "old", "readers must see the old file until the block ends"
    assert conf.read_text() == "new"
    assert [p.name for p in conf.parent.iterdir()] == ["nginx.conf"]


@pytest.mark.parametrize("error", [ValueError, KeyboardInterrupt])
def test_replace_file_keeps_the_old_one_on_failure(conf, error):
    with pytest.raises(error):
        with replace_file(conf) as tmp:
            tmp.write_text("half of the new fi")
            raise error
    assert conf.read_text() == "old"
    assert [p.name for p in conf.parent.iterdir()] == ["nginx.conf"], "the temporary file was left behind"


def test_replace_file_can_create_a_new_file(tmp_path):
    with replace_file(tmp_path / "new.conf") as tmp:
        tmp.write_text("x")
    assert (tmp_path / "new.conf").read_text() == "x"
` },
  solution: { "rollback.py": `import os
from contextlib import contextmanager
from pathlib import Path


class Rollback:
    """Runs the registered undo steps when the block fails."""

    def __enter__(self):
        self._steps = []
        return self

    def add(self, fn, *args, **kwargs):
        self._steps.append((fn, args, kwargs))

    def commit(self):
        self._steps.clear()

    def __exit__(self, exc_type, exc, tb):
        if exc is not None:
            for fn, args, kwargs in reversed(self._steps):
                try:
                    fn(*args, **kwargs)
                except Exception as e:
                    exc.add_note(f"rollback step {getattr(fn, '__name__', fn)} failed: {e!r}")
        return False


@contextmanager
def replace_file(path: Path):
    """Give a temporary path; on success it replaces \`path\` in one step."""
    tmp = path.with_name(f".{path.name}.{os.getpid()}.tmp")
    try:
        yield tmp
        os.replace(tmp, path)
    finally:
        tmp.unlink(missing_ok=True)
` },
  hints: [
    { en: `Keep a list of <code>(fn, args, kwargs)</code>. Create it in <code>__enter__</code>, so that every <code>with</code> starts empty.`, he: `שמור רשימה של <code>(fn, args, kwargs)</code>. צור אותה ב-<code>__enter__</code>, כך שכל <code>with</code> מתחיל ריק.` },
    { en: `In <code>__exit__</code>, go over the list with <code>reversed</code> when <code>exc</code> is not <code>None</code>. Put a <code>try</code> around each step, and not around the loop.`, he: `ב-<code>__exit__</code>, רוץ על הרשימה עם <code>reversed</code> כש-<code>exc</code> הוא לא <code>None</code>. שים <code>try</code> סביב כל צעד, ולא סביב הלולאה.` },
    { en: `In <code>replace_file</code>, call <code>os.replace(tmp, path)</code> right after the <code>yield</code>, inside a <code>try</code> whose <code>finally</code> does <code>tmp.unlink(missing_ok=True)</code>.`, he: `ב-<code>replace_file</code>, קרא ל-<code>os.replace(tmp, path)</code> מיד אחרי ה-<code>yield</code>, בתוך <code>try</code> שב-<code>finally</code> שלו יש <code>tmp.unlink(missing_ok=True)</code>.` }
  ],
  after: {
    en: `<ul><li>Register the undo <b>before</b> the step if the step can half succeed. A create call that timed out may still have created the thing, so the undo must also accept "it doesn't exist".</li><li>The standard library has <code>contextlib.ExitStack</code>: <code>stack.callback(fn, ...)</code> runs at the end in any case, and <code>stack.pop_all()</code> is the commit. There is also <code>AsyncExitStack</code>.</li><li>A rename is atomic, but it isn't on the disk yet. To survive a power cut, call <code>os.fsync</code> on the file before the rename, and on the folder after it.</li><li>A replaced file is a new inode. The old owner and mode are gone, and a bind mount of the single file still shows the old content.</li></ul>`,
    he: `<ul><li>רשום את הביטול <b>לפני</b> הצעד אם הצעד יכול להצליח בחצי. קריאת create שנגמרה ב-timeout אולי יצרה את המשאב בכל זאת, ולכן גם הביטול חייב לקבל מצב של "זה לא קיים".</li><li>בספרייה הסטנדרטית יש <code>contextlib.ExitStack</code>: הקריאה <code>stack.callback(fn, ...)</code> רצה בסוף בכל מקרה, ו-<code>stack.pop_all()</code> היא ה-commit. יש גם <code>AsyncExitStack</code>.</li><li>פעולת rename היא אטומית, אבל היא עוד לא בדיסק. כדי לשרוד הפסקת חשמל, קרא ל-<code>os.fsync</code> על הקובץ לפני ה-rename ועל התיקייה אחריו.</li><li>קובץ שהוחלף הוא inode חדש. הבעלים וההרשאות הישנים נעלמים, ו-bind mount של הקובץ הבודד עדיין מראה את התוכן הישן.</li></ul>`
  }
},
{
  id: "py-worker-queue", track: "python", level: 4, kind: "write", minutes: 40,
  title: { en: "A worker queue that survives a rolling deploy", he: "תור עבודה ששורד rolling deploy" },
  why: { en: "Every deploy sends SIGTERM to your workers. If the queue in memory just disappears, each deploy loses a few jobs, and nobody can say which ones.", he: "כל deploy שולח SIGTERM לעובדים שלך. אם התור שבזיכרון פשוט נעלם, כל deploy מאבד כמה עבודות, ואף אחד לא יודע להגיד אילו." },
  learn: {
    en: `<p>A graceful shutdown has four steps: stop accepting work, let the workers finish for a limited time, cancel what is left, and <b>say exactly what was not done</b>, so that it can go back to the source.</p>
<p>Tools that help:</p>
<pre>q = asyncio.Queue(maxsize=100)     # put() waits when it is full: this is backpressure
q.shutdown()                       # Python 3.13: put() raises QueueShutDown, also in a put() that is waiting;
                                   # get() still gives what is left, and then raises QueueShutDown
q.shutdown(immediate=True)         # also empties the queue

done, pending = await asyncio.wait(tasks, timeout=10)   # doesn't cancel and doesn't raise
task.cancel()                                           # only asks: the task ends later, after its cleanup
await asyncio.gather(*tasks, return_exceptions=True)    # wait until they really ended

return await asyncio.shield(job)   # if I am cancelled, job goes on</pre>
<p>Think about the moments in between: a <code>submit</code> that waits for a free place when the shutdown starts, a handler that needs a second to clean up after the cancel, and a second SIGTERM.</p>`,
    he: `<p>כיבוי מסודר בנוי מארבעה שלבים: מפסיקים לקבל עבודה, נותנים לעובדים לסיים בזמן מוגבל, מבטלים את מה שנשאר, <b>ואומרים בדיוק מה לא נעשה</b>, כדי שאפשר יהיה להחזיר את זה למקור.</p>
<p>כלים שעוזרים:</p>
<pre>q = asyncio.Queue(maxsize=100)     # put() waits when it is full: this is backpressure
q.shutdown()                       # Python 3.13: put() raises QueueShutDown, also in a put() that is waiting;
                                   # get() still gives what is left, and then raises QueueShutDown
q.shutdown(immediate=True)         # also empties the queue

done, pending = await asyncio.wait(tasks, timeout=10)   # doesn't cancel and doesn't raise
task.cancel()                                           # only asks: the task ends later, after its cleanup
await asyncio.gather(*tasks, return_exceptions=True)    # wait until they really ended

return await asyncio.shield(job)   # if I am cancelled, job goes on</pre>
<p>חשוב על רגעי הביניים: קריאה ל-<code>submit</code> שמחכה למקום פנוי בדיוק כשהכיבוי מתחיל, handler שצריך שנייה לניקוי אחרי הביטול, ו-SIGTERM שני.</p>`
  },
  task: {
    en: `<p>Write <code>WorkQueue(handler, workers, max_waiting)</code>. <code>handler(item)</code> is async.</p><ul><li><code>start()</code> (not async) starts <code>workers</code> workers. They handle items in the order they were submitted, one item per worker at a time.</li><li><code>await submit(item)</code> returns when the item is in the queue. Up to <code>max_waiting</code> items wait there (without those being handled), and when it is full <code>submit</code> waits for a place.</li><li>A handler that raises an <code>Exception</code> doesn't stop its worker. <code>(item, exception)</code> is added to the list <code>failures</code>.</li><li><code>await shutdown(grace)</code>:<ul><li>from now on <code>submit</code> raises <code>Closed</code>, and so does a <code>submit</code> that is already waiting for a place. Its item is not handled and not reported;</li><li>the workers go on with the queue for up to <code>grace</code> seconds. If everything ends earlier, <code>shutdown</code> returns right then;</li><li>then the running handlers are cancelled, and no new item starts, not even when a handler ignores the cancel and finishes. An item that finished anyway counts as done;</li><li>it returns after the handlers finished their cleanup, with the list of items that were not finished, in submission order: the cancelled ones and the ones that never started. Failed items are not in this list.</li></ul></li><li>Calling <code>shutdown</code> again, during the first call or after it, gives the same list.</li><li>No task is left running at the end.</li><li>Items can be anything: equal to each other, or not hashable, such as a dict.</li></ul>`,
    he: `<p>כתוב את <code>WorkQueue(handler, workers, max_waiting)</code>. הפונקציה <code>handler(item)</code> היא async.</p><ul><li>המתודה <code>start()</code> (לא async) מפעילה <code>workers</code> עובדים. הם מטפלים בפריטים לפי סדר ההגשה, וכל עובד בפריט אחד בכל רגע.</li><li>הקריאה <code>await submit(item)</code> חוזרת כשהפריט נמצא בתור. עד <code>max_waiting</code> פריטים מחכים שם (בלי אלה שכבר בטיפול), וכשהתור מלא <code>submit</code> מחכה למקום.</li><li>כשה-handler זורק <code>Exception</code>, העובד שלו לא נעצר. הזוג <code>(item, exception)</code> נוסף לרשימה <code>failures</code>.</li><li>הקריאה <code>await shutdown(grace)</code>:<ul><li>מעכשיו <code>submit</code> זורקת <code>Closed</code>, וגם קריאת <code>submit</code> שכבר מחכה למקום. הפריט שלה לא מטופל ולא מדווח.</li><li>העובדים ממשיכים עם התור עד <code>grace</code> שניות. אם הכול נגמר קודם, <code>shutdown</code> חוזרת באותו רגע.</li><li>אחר כך ה-handler-ים שרצים מתבטלים, ושום פריט חדש לא מתחיל, גם אם handler מתעלם מהביטול ומסיים. פריט שהסתיים בכל זאת נחשב גמור.</li><li>היא חוזרת אחרי שה-handler-ים סיימו את הניקוי, עם רשימת הפריטים שלא הסתיימו לפי סדר ההגשה: אלה שבוטלו ואלה שלא התחילו. פריטים שנכשלו לא נמצאים ברשימה הזאת.</li></ul></li><li>קריאה נוספת ל-<code>shutdown</code>, בזמן הראשונה או אחריה, מחזירה את אותה רשימה.</li><li>בסוף לא נשארת אף משימה שרצה.</li><li>פריט יכול להיות כל דבר: שווה לפריט אחר, או כזה שאי אפשר לעשות לו hash, כמו dict.</li></ul>`
  },
  files: { "workqueue.py": `import asyncio


class Closed(Exception):
    """The queue is shutting down and takes no more items."""


class WorkQueue:
    def __init__(self, handler, workers=4, max_waiting=100):
        self.failures = []

    def start(self):
        pass

    async def submit(self, item):
        pass

    async def shutdown(self, grace):
        """Stop taking items, finish what fits in \`grace\` seconds; return the items that were not finished."""
        return []
` },
  tests: { "test_workqueue.py": `import asyncio

import pytest

from workqueue import Closed, WorkQueue


class Handler:
    """Works 1 second per item, or item["s"] seconds. Needs 0.5 seconds to clean up after a cancel."""

    def __init__(self, stubborn=False):
        self.stubborn, self.started, self.done, self.running, self.peak = stubborn, [], [], 0, 0

    async def __call__(self, item):
        self.started.append(item)
        self.running += 1
        self.peak = max(self.peak, self.running)
        try:
            await asyncio.sleep(item["s"] if isinstance(item, dict) else 1)
            if item == "bad":
                raise ValueError("bad item")
        except asyncio.CancelledError:
            await asyncio.sleep(0.5)
            if not self.stubborn:
                raise
        finally:
            self.running -= 1
        self.done.append(item)


def lab(test):
    """Runs an async test and checks that it leaves no task behind."""
    def run():
        async def main():
            await asyncio.wait_for(test(), 1000)
            left = [t for t in asyncio.all_tasks() if t is not asyncio.current_task()]
            assert not left, f"{len(left)} tasks still run after shutdown"
        asyncio.run(main())
    return run


def now():
    return round(asyncio.get_running_loop().time() - 1000, 3)  # the clock of the lab starts at 1000


@lab
async def test_every_item_is_handled():
    h = Handler()
    q = WorkQueue(h, workers=2, max_waiting=10)
    q.start()
    for i in range(6):
        await q.submit(i)
    assert await q.shutdown(grace=60) == []
    assert h.started == [0, 1, 2, 3, 4, 5]
    assert (h.peak, now()) == (2, 3), f"{h.peak} handlers at a time, finished after {now()} seconds"


@lab
async def test_submit_waits_when_the_queue_is_full():
    q = WorkQueue(Handler(), workers=1, max_waiting=2)
    q.start()
    await q.submit("a")
    await asyncio.sleep(0)  # the worker takes "a"
    times = []
    for item in "bcde":
        await q.submit(item)
        times.append(now())
    assert times == [0, 0, 1, 2]
    await q.shutdown(grace=60)


@lab
async def test_a_failure_does_not_stop_the_worker():
    h = Handler()
    q = WorkQueue(h, workers=1, max_waiting=10)
    q.start()
    for item in ["bad", "good"]:
        await q.submit(item)
    assert await q.shutdown(grace=60) == []
    assert h.done == ["good"]
    assert [(item, str(e)) for item, e in q.failures] == [("bad", "bad item")]


@lab
async def test_after_the_grace_the_rest_is_returned_in_order():
    h = Handler()
    q = WorkQueue(h, workers=2, max_waiting=10)
    q.start()
    items = [{"s": 1}, {"s": 50}, {"s": 50}, {"s": 50}, {"s": 1}, {"s": 1}]
    for item in items:
        await q.submit(item)
    left = await q.shutdown(grace=10)
    assert left == [{"s": 50}, {"s": 50}, {"s": 50}, {"s": 1}, {"s": 1}]
    assert now() == 10.5, "shutdown must return after the cleanup of the cancelled handlers, and not later"
    assert h.running == 0
    assert len(h.started) == 3, "a new item started after the grace"


@lab
async def test_an_idle_queue_stops_at_once():
    q = WorkQueue(Handler(), workers=3, max_waiting=10)
    q.start()
    await asyncio.sleep(1)
    assert await q.shutdown(grace=60) == []
    assert now() == 1


@lab
async def test_submit_after_shutdown():
    q = WorkQueue(Handler(), workers=1, max_waiting=10)
    q.start()
    await q.shutdown(grace=1)
    with pytest.raises(Closed):
        await q.submit("late")


@lab
async def test_a_waiting_submit_is_closed():
    h = Handler()
    q = WorkQueue(h, workers=1, max_waiting=1)
    q.start()
    await q.submit("a")
    await asyncio.sleep(0)
    await q.submit("b")
    waiting = asyncio.create_task(q.submit("c"))
    await asyncio.sleep(0.5)
    assert not waiting.done()
    left = await q.shutdown(grace=60)
    assert isinstance(waiting.exception(), Closed)
    assert (left, h.done) == ([], ["a", "b"])


@lab
async def test_a_handler_that_ignores_the_cancel():
    h = Handler(stubborn=True)
    q = WorkQueue(h, workers=1, max_waiting=10)
    q.start()
    for item in [{"s": 50}, "b", "c"]:
        await q.submit(item)
    left = await q.shutdown(grace=2)
    assert h.done == [{"s": 50}], "no new item may start after the grace"
    assert left == ["b", "c"], "an item that finished anyway is done"


@lab
async def test_shutdown_twice():
    q = WorkQueue(Handler(), workers=1, max_waiting=10)
    q.start()
    for item in [{"s": 50}, "b"]:
        await q.submit(item)
    first = asyncio.create_task(q.shutdown(grace=5))
    await asyncio.sleep(1)
    second = await q.shutdown(grace=5)
    assert second == await first == await q.shutdown(grace=5) == [{"s": 50}, "b"]
` },
  solution: { "workqueue.py": `import asyncio
import itertools


class Closed(Exception):
    """The queue is shutting down and takes no more items."""


class WorkQueue:
    def __init__(self, handler, workers=4, max_waiting=100):
        self.failures = []
        self._handler = handler
        self._workers = workers
        self._queue = asyncio.Queue(max_waiting)
        self._tickets = itertools.count()
        self._unfinished = {}  # ticket -> item; a dict keeps the order
        self._tasks = []
        self._stopping = None

    def start(self):
        self._tasks = [asyncio.create_task(self._work()) for _ in range(self._workers)]

    async def submit(self, item):
        ticket = next(self._tickets)
        try:
            await self._queue.put(ticket)
        except asyncio.QueueShutDown:
            raise Closed("the queue is shutting down") from None
        self._unfinished[ticket] = item  # no await since put(): no worker has seen the ticket yet

    async def _work(self):
        while True:
            try:
                ticket = await self._queue.get()
            except asyncio.QueueShutDown:
                return
            item = self._unfinished[ticket]
            try:
                await self._handler(item)
            except Exception as e:
                self.failures.append((item, e))
            del self._unfinished[ticket]  # not reached after a cancel

    async def shutdown(self, grace):
        """Stop taking items, finish what fits in \`grace\` seconds; return the items that were not finished."""
        if self._stopping is None:
            self._stopping = asyncio.create_task(self._stop(grace))
        return list(await asyncio.shield(self._stopping))

    async def _stop(self, grace):
        self._queue.shutdown()
        if self._tasks:
            await asyncio.wait(self._tasks, timeout=grace)
        self._queue.shutdown(immediate=True)  # a worker that survives the cancel finds nothing more to do
        for task in self._tasks:
            task.cancel()
        await asyncio.gather(*self._tasks, return_exceptions=True)
        return self._unfinished.values()
` },
  hints: [
    { en: `Give every item a number and keep a dict <code>number → item</code> of what isn't finished. A worker removes the number when the handler returned or raised an <code>Exception</code>. At the end, the values of the dict are the answer, already in order.`, he: `תן לכל פריט מספר, ושמור dict ממספר לפריט עם כל מה שעוד לא הסתיים. העובד מוחק את המספר כשה-handler חזר או זרק <code>Exception</code>. בסוף, הערכים של ה-dict הם התשובה, וכבר בסדר הנכון.` },
    { en: `<code>asyncio.Queue.shutdown()</code> wakes the waiting <code>put</code> calls and lets the workers drain the queue. After the grace call <code>shutdown(immediate=True)</code> <b>before</b> you cancel the workers, so that nobody can take another item.`, he: `המתודה <code>asyncio.Queue.shutdown()</code> מעירה את קריאות ה-<code>put</code> שמחכות, ונותנת לעובדים לרוקן את התור. אחרי ה-grace קרא ל-<code>shutdown(immediate=True)</code> <b>לפני</b> שאתה מבטל את העובדים, כדי שאף אחד לא יוכל לקחת פריט נוסף.` },
    { en: `Put the shutdown steps in one task that is created once. Every call to <code>shutdown</code> returns <code>await asyncio.shield(that_task)</code>.`, he: `שים את שלבי הכיבוי במשימה אחת שנוצרת פעם אחת. כל קריאה ל-<code>shutdown</code> מחזירה <code>await asyncio.shield(that_task)</code>.` }
  ],
  lessons: ["py-asyncio-deep"],
  after: {
    en: `<ul><li>The grace must fit inside <code>terminationGracePeriodSeconds</code> (30 seconds by default), and a <code>preStop</code> hook uses up the same budget. After it comes SIGKILL, and then no list is returned at all.</li><li>So this queue is only safe when the source keeps the item until you confirm it. With SQS or RabbitMQ, acknowledge after the handler and not before it. Delivery is then at least once, so handlers must be idempotent.</li><li>Hook the signal with <code>loop.add_signal_handler(signal.SIGTERM, ...)</code>. As PID 1 in a container, a process without a handler ignores SIGTERM and waits for the SIGKILL.</li><li>An unbounded queue hides an overload until the memory ends. A bounded one shows it at once: watch how long <code>submit</code> waits.</li></ul>`,
    he: `<ul><li>זמן ה-grace חייב להיכנס בתוך <code>terminationGracePeriodSeconds</code> (ברירת המחדל היא 30 שניות), וגם hook מסוג <code>preStop</code> אוכל מאותו תקציב. אחריו מגיע SIGKILL, ואז לא חוזרת שום רשימה.</li><li>לכן התור הזה בטוח רק כשהמקור שומר את הפריט עד שאתה מאשר אותו. עם SQS או RabbitMQ, שלח ack אחרי ה-handler ולא לפניו. המסירה היא אז לפחות פעם אחת, ולכן ה-handler חייב להיות idempotent.</li><li>חבר את הסיגנל עם <code>loop.add_signal_handler(signal.SIGTERM, ...)</code>. תהליך שהוא PID 1 ב-container ואין לו handler מתעלם מ-SIGTERM ומחכה ל-SIGKILL.</li><li>תור בלי גבול מסתיר עומס עד שהזיכרון נגמר. תור עם גבול מראה אותו מיד: מדוד כמה זמן <code>submit</code> מחכה.</li></ul>`
  }
},
{
  id: "py-observe", track: "python", level: 4, kind: "fix", minutes: 35,
  title: { en: "The latency graph says 0 ms: one decorator for sync, async and streams", he: "הגרף מראה latency של 0 ms: דקורטור אחד ל-sync, ל-async ול-stream-ים" },
  why: { en: "The team added <code>@observe</code> to every handler. The async ones report 0 ms and never an error, so the dashboard was green during the whole outage.", he: "הצוות הוסיף <code>@observe</code> לכל ה-handler-ים. אלה שהם async מדווחים 0 ms ואף פעם לא שגיאה, ולכן ה-dashboard היה ירוק לאורך כל התקלה." },
  learn: {
    en: `<p>Calling an <code>async def</code> function doesn't run it. It returns a coroutine, and the body runs at the <code>await</code>. An async generator runs during the <code>async for</code>. So a wrapper that measures the call measures nothing.</p>
<table><tr><th>Function</th><th>How to detect it</th><th>When it is done</th></tr><tr><td><code>def</code></td><td>the default</td><td>when the call returns</td></tr><tr><td><code>async def</code></td><td><code>inspect.iscoroutinefunction(fn)</code></td><td>when the await returns</td></tr><tr><td><code>async def</code> with <code>yield</code></td><td><code>inspect.isasyncgenfunction(fn)</code></td><td>when the stream ends, fails or is closed</td></tr><tr><td><code>def</code> that returns a coroutine</td><td>only from the result: <code>inspect.isawaitable(result)</code></td><td>when the await returns</td></tr></table>
<p>Frameworks use the same functions to decide how to call a handler, so the wrapper must be of the same kind as the original.</p>
<p>When the consumer of a stream stops early and closes it, <code>GeneratorExit</code> is raised at the <code>yield</code>. A wrapper around a stream must close the inner stream too: <code>async with contextlib.aclosing(stream) as items:</code>.</p>
<p><b>Types:</b> <code>[**P, R]</code> captures the arguments and the result, so a decorated function keeps its signature in the editor and in mypy:</p>
<pre>def twice[**P, R](fn: Callable[P, R]) -&gt; Callable[P, R]: ...</pre>`,
    he: `<p>קריאה לפונקציית <code>async def</code> לא מריצה אותה. היא מחזירה coroutine, והגוף רץ ב-<code>await</code>. פונקציה מסוג async generator רצה בזמן ה-<code>async for</code>. לכן wrapper שמודד את הקריאה עצמה לא מודד כלום.</p>
<table><tr><th>הפונקציה</th><th>איך מזהים</th><th>מתי היא נגמרת</th></tr><tr><td><code>def</code></td><td>ברירת המחדל</td><td>כשהקריאה חוזרת</td></tr><tr><td><code>async def</code></td><td><code>inspect.iscoroutinefunction(fn)</code></td><td>כשה-await חוזר</td></tr><tr><td><code>async def</code> עם <code>yield</code></td><td><code>inspect.isasyncgenfunction(fn)</code></td><td>כשה-stream נגמר, נכשל או נסגר</td></tr><tr><td><code>def</code> שמחזירה coroutine</td><td>רק לפי התוצאה: <code>inspect.isawaitable(result)</code></td><td>כשה-await חוזר</td></tr></table>
<p>גם framework-ים משתמשים באותן פונקציות כדי להחליט איך לקרוא ל-handler, ולכן ה-wrapper חייב להיות מאותו סוג כמו המקור.</p>
<p>כשהצרכן של stream מפסיק באמצע וסוגר אותו, <code>GeneratorExit</code> נזרקת בשורה של ה-<code>yield</code>. מי שעוטף stream חייב לסגור גם את הפנימי: <code>async with contextlib.aclosing(stream) as items:</code>.</p>
<p><b>טיפוסים:</b> הביטוי <code>[**P, R]</code> תופס את הארגומנטים ואת התוצאה, ולכן פונקציה עטופה שומרת על החתימה שלה בעורך וב-mypy:</p>
<pre>def twice[**P, R](fn: Callable[P, R]) -&gt; Callable[P, R]: ...</pre>`
  },
  task: {
    en: `<p><code>@observe(sink, name=None, clock=time.monotonic)</code> calls <code>sink.record(name, outcome, seconds)</code> once per call, when the work is really done. It is right only for plain functions. Fix it for all four kinds in the table:</p><ul><li><code>name</code> is the given name, or the <code>__name__</code> of the function;</li><li><code>seconds</code> is <code>clock()</code> at the end minus <code>clock()</code> at the start. For a stream the start is the first item that is asked for. A stream that nobody starts records nothing;</li><li><code>outcome</code> is <code>"ok"</code>, <code>"cancelled"</code> (<code>CancelledError</code>), <code>"closed"</code> (the consumer closed the stream before its end) or <code>"error"</code> (any other exception). The exception always goes on to the caller;</li><li>when the consumer closes the stream, the inner stream is closed at once too, and its cleanup runs before the record;</li><li>the wrapped function is of the same kind as the original for <code>inspect</code>, keeps its name, and works as a method;</li><li>an <code>Exception</code> from <code>sink.record</code> never reaches the caller: a broken metrics server must not break the service.</li></ul><p>Keep the types right as well. The lab can't check them, but your editor can.</p>`,
    he: `<p>הדקורטור <code>@observe(sink, name=None, clock=time.monotonic)</code> קורא ל-<code>sink.record(name, outcome, seconds)</code> פעם אחת לכל קריאה, כשהעבודה באמת הסתיימה. כרגע הוא נכון רק לפונקציות רגילות. תקן אותו לכל ארבעת הסוגים שבטבלה:</p><ul><li>הערך <code>name</code> הוא השם שהתקבל, או ה-<code>__name__</code> של הפונקציה.</li><li>הערך <code>seconds</code> הוא <code>clock()</code> בסוף פחות <code>clock()</code> בהתחלה. ב-stream ההתחלה היא הבקשה לאיבר הראשון. אם אף אחד לא התחיל לקרוא את ה-stream, לא רושמים כלום.</li><li>הערך <code>outcome</code> הוא <code>"ok"</code>, <code>"cancelled"</code> (<code>CancelledError</code>), <code>"closed"</code> (הצרכן סגר את ה-stream לפני הסוף) או <code>"error"</code> (כל חריגה אחרת). החריגה תמיד ממשיכה אל הקורא.</li><li>כשהצרכן סוגר את ה-stream, גם הפנימי נסגר מיד, והניקוי שלו רץ לפני הרישום.</li><li>הפונקציה העטופה היא מאותו סוג כמו המקור מבחינת <code>inspect</code>, שומרת על השם שלה ועובדת גם כמתודה.</li><li>חריגה מסוג <code>Exception</code> מתוך <code>sink.record</code> לא מגיעה אף פעם לקורא: שרת metrics שבור לא אמור לשבור את השירות.</li></ul><p>שמור גם על הטיפוסים. המעבדה לא יכולה לבדוק אותם, אבל העורך שלך כן.</p>`
  },
  files: { "observe.py": `import functools
import time
from collections.abc import Callable
from typing import Protocol


class Sink(Protocol):
    """Where the numbers go: Prometheus, StatsD, or a list in a test."""

    def record(self, name: str, outcome: str, seconds: float) -> None: ...


def observe(sink: Sink, name=None, clock=time.monotonic):
    def deco(fn: Callable):
        @functools.wraps(fn)
        def wrapper(*args, **kwargs):
            start, outcome = clock(), "error"
            try:
                result = fn(*args, **kwargs)
                outcome = "ok"
                return result
            finally:
                sink.record(name or fn.__name__, outcome, clock() - start)
        return wrapper
    return deco
` },
  tests: { "test_observe.py": `import asyncio
import contextlib
import inspect

import pytest

from observe import observe


class Sink:
    def __init__(self, broken=False):
        self.seen, self.broken = [], broken

    def record(self, name, outcome, seconds):
        self.seen.append((name, outcome, round(seconds, 3)))
        if self.broken:
            raise ConnectionError("no metrics server")


def loop_time():
    return asyncio.get_running_loop().time()


def test_a_plain_function():
    sink, times = Sink(), iter([10, 12.5])

    @observe(sink, clock=lambda: next(times))
    def build(a, *, b):
        return a + b
    assert build(1, b=2) == 3
    assert sink.seen == [("build", "ok", 2.5)]


def test_a_plain_function_that_fails():
    sink = Sink()

    @observe(sink, name="builder", clock=lambda: 0)
    def build():
        raise ValueError("bad")
    with pytest.raises(ValueError, match="bad"):
        build()
    assert sink.seen == [("builder", "error", 0)]


def test_async_time_and_outcome():
    sink = Sink()

    @observe(sink, clock=loop_time)
    async def fetch(seconds, error=None):
        await asyncio.sleep(seconds)
        if error:
            raise error
        return "body"

    async def main():
        assert await fetch(2) == "body"
        with pytest.raises(KeyError):
            await fetch(1, KeyError("x"))
        with pytest.raises(TimeoutError):
            await asyncio.wait_for(fetch(60), 5)
    asyncio.run(main())
    assert sink.seen == [("fetch", "ok", 2), ("fetch", "error", 1), ("fetch", "cancelled", 5)]


def test_a_plain_function_that_returns_a_coroutine():
    sink = Sink()

    async def fetch(seconds):
        await asyncio.sleep(seconds)
        return "body"
    get = observe(sink, name="get", clock=loop_time)(lambda: fetch(3))

    async def main():
        assert await get() == "body"
        with pytest.raises(TimeoutError):
            await asyncio.wait_for(get(), 1)
    asyncio.run(main())
    assert sink.seen == [("get", "ok", 3), ("get", "cancelled", 1)]


def stream(sink, log, fail=False):
    @observe(sink, clock=loop_time)
    async def tail(n):
        try:
            for i in range(n):
                await asyncio.sleep(1)
                yield i
            if fail:
                raise ConnectionError("lost")
        finally:
            await asyncio.sleep(0.5)
            log.append(f"closed, {len(sink.seen)} records")
    return tail


def test_a_stream_that_ends():
    sink = Sink()

    async def main():
        tail = stream(sink, [])(3)
        await asyncio.sleep(10)  # not started yet, so this doesn't count
        assert [x async for x in tail] == [0, 1, 2]
    asyncio.run(main())
    assert sink.seen == [("tail", "ok", 3.5)]


def test_a_stream_that_fails():
    sink = Sink()

    async def main():
        with pytest.raises(ConnectionError):
            [x async for x in stream(sink, [], fail=True)(2)]
    asyncio.run(main())
    assert sink.seen == [("tail", "error", 2.5)]


def test_a_stream_that_is_closed_early():
    sink, log = Sink(), []

    async def main():
        async with contextlib.aclosing(stream(sink, log)(100)) as items:
            async for x in items:
                if x == 1:
                    break
        assert log == ["closed, 0 records"], "the inner stream must be closed, and before the record"
        assert sink.seen == [("tail", "closed", 2.5)]
    asyncio.run(main())


def test_a_stream_that_nobody_reads():
    sink = Sink()

    async def main():
        await stream(sink, [])(3).aclose()
    asyncio.run(main())
    assert sink.seen == []


def test_the_kind_and_the_name_stay():
    @observe(Sink())
    def plain(): ...

    @observe(Sink())
    async def coro(): ...

    @observe(Sink())
    async def gen():
        yield
    kinds = [(f.__name__, inspect.iscoroutinefunction(f), inspect.isasyncgenfunction(f)) for f in (plain, coro, gen)]
    assert kinds == [("plain", False, False), ("coro", True, False), ("gen", False, True)]


def test_methods():
    sink = Sink()

    class Api:
        host = "db-1"

        @observe(sink, clock=loop_time)
        async def ping(self):
            await asyncio.sleep(1)
            return self.host
    assert asyncio.run(Api().ping()) == "db-1"
    assert sink.seen == [("ping", "ok", 1)]


def test_a_broken_sink_does_not_break_the_service():
    sink = Sink(broken=True)

    @observe(sink)
    def plain():
        return 1

    @observe(sink)
    async def coro():
        raise KeyError("the real error")
    assert plain() == 1
    with pytest.raises(KeyError):
        asyncio.run(coro())
    assert len(sink.seen) == 2, f"every call is recorded once, got {sink.seen}"
` },
  solution: { "observe.py": `import asyncio
import contextlib
import functools
import inspect
import logging
import time
from collections.abc import Callable
from typing import Any, Protocol, cast

log = logging.getLogger("observe")


class Sink(Protocol):
    """Where the numbers go: Prometheus, StatsD, or a list in a test."""

    def record(self, name: str, outcome: str, seconds: float) -> None: ...


def outcome_of(error: BaseException | None) -> str:
    match error:
        case None:
            return "ok"
        case asyncio.CancelledError():
            return "cancelled"
        case GeneratorExit():
            return "closed"
        case _:
            return "error"


def observe[**P, R](sink: Sink, name: str | None = None, clock: Callable[[], float] = time.monotonic) -> Callable[[Callable[P, R]], Callable[P, R]]:
    def deco(fn: Callable[P, R]) -> Callable[P, R]:
        label = name or getattr(fn, "__name__", repr(fn))

        def record(start: float, error: BaseException | None) -> None:
            seconds = clock() - start
            try:
                sink.record(label, outcome_of(error), seconds)
            except Exception:
                log.exception("cannot record %s", label)

        @contextlib.contextmanager
        def measured(start: float):
            try:
                yield
            except BaseException as e:
                record(start, e)
                raise
            record(start, None)

        async def finish(result: Any, start: float):
            with measured(start):
                return await result

        if inspect.isasyncgenfunction(fn):
            @functools.wraps(fn)
            async def wrapper(*args: P.args, **kwargs: P.kwargs):
                with measured(clock()):
                    async with contextlib.aclosing(fn(*args, **kwargs)) as items:
                        async for item in items:
                            yield item
        elif inspect.iscoroutinefunction(fn):
            @functools.wraps(fn)
            async def wrapper(*args: P.args, **kwargs: P.kwargs):
                return await finish(fn(*args, **kwargs), clock())
        else:
            @functools.wraps(fn)
            def wrapper(*args: P.args, **kwargs: P.kwargs):
                start = clock()
                try:
                    result = fn(*args, **kwargs)
                except BaseException as e:
                    record(start, e)
                    raise
                if inspect.isawaitable(result):
                    return finish(result, start)
                record(start, None)
                return result
        return cast(Callable[P, R], wrapper)
    return deco
` },
  hints: [
    { en: `Write one helper that measures a block (a context manager or two small functions), and three wrappers that use it: async generator, <code>async def</code> and plain. Choose between them once, inside <code>deco</code>.`, he: `כתוב פונקציית עזר אחת שמודדת בלוק (context manager או שתי פונקציות קטנות), ושלושה wrapper-ים שמשתמשים בה: async generator, <code>async def</code> ורגיל. בחר ביניהם פעם אחת, בתוך <code>deco</code>.` },
    { en: `The outcome comes from the exception. Catch <code>BaseException</code>, because <code>CancelledError</code> and <code>GeneratorExit</code> are not <code>Exception</code>s, record, and <code>raise</code> again.`, he: `התוצאה נגזרת מהחריגה. תפוס <code>BaseException</code>, כי <code>CancelledError</code> ו-<code>GeneratorExit</code> הן לא <code>Exception</code>. רשום, ואז עשה <code>raise</code>.` },
    { en: `For a stream: measure around <code>async with aclosing(fn(*args, **kwargs)) as items: async for item in items: yield item</code>. In the plain wrapper, if <code>inspect.isawaitable(result)</code>, return a new coroutine that awaits it and records at the end.`, he: `בשביל stream: מדוד סביב <code>async with aclosing(fn(*args, **kwargs)) as items: async for item in items: yield item</code>. ב-wrapper הרגיל, אם <code>inspect.isawaitable(result)</code>, החזר coroutine חדש שעושה לו await ורושם בסוף.` }
  ],
  lessons: ["py-asyncio-deep"],
  after: {
    en: `<ul><li><code>break</code> in an <code>async for</code> doesn't close an async generator at once. Its cleanup can run much later, in another task. The consumer should use <code>aclosing</code>, exactly like your wrapper.</li><li>A cancelled request is often a client that gave up because you were slow. Count it apart from the errors, but don't hide it: a rise in <code>cancelled</code> is an early sign of an outage.</li><li>For a stream, the total time says little. Measure also the time to the first item.</li><li>Keep <code>name</code> a short fixed list. A user id or a URL in it creates a new time series for each value.</li><li>The <code>Sink</code> Protocol means that this file doesn't import a metrics library. The test passes a list, and production passes the real client.</li></ul>`,
    he: `<ul><li>יציאה עם <code>break</code> מתוך <code>async for</code> לא סוגרת מיד את ה-async generator. הניקוי שלו יכול לרוץ הרבה אחר כך, במשימה אחרת. הצרכן צריך להשתמש ב-<code>aclosing</code>, בדיוק כמו ה-wrapper שלך.</li><li>בקשה שבוטלה היא הרבה פעמים לקוח שהתייאש כי היית איטי. ספור אותה בנפרד מהשגיאות, אבל אל תסתיר אותה: עלייה ב-<code>cancelled</code> היא סימן מוקדם לתקלה.</li><li>ב-stream הזמן הכולל לא אומר הרבה. מדוד גם את הזמן עד האיבר הראשון.</li><li>השאר את <code>name</code> רשימה קצרה וקבועה. מזהה משתמש או URL בתוכו יוצרים time series חדש לכל ערך.</li><li>בזכות ה-Protocol בשם <code>Sink</code> הקובץ הזה לא מייבא ספריית metrics. הטסט מעביר רשימה, ו-production מעביר את ה-client האמיתי.</li></ul>`
  }
},
{
  id: "py-reconcile", track: "python", level: 4, kind: "fix", minutes: 40,
  title: { en: "A reconcile loop that is safe to run every minute", he: "לולאת reconcile שבטוח להריץ כל דקה" },
  why: { en: "This is the core of Kubernetes controllers, Terraform and every home-made operator. The naive version deletes things that belong to others, and one empty config file wipes the environment.", he: "זה הלב של controller-ים ב-Kubernetes, של Terraform ושל כל operator ביתי. הגרסה הנאיבית מוחקת דברים של אחרים, וקובץ הגדרות ריק אחד מוחק את כל הסביבה." },
  learn: {
    en: `<p>A reconcile loop compares what you <b>want</b> with what <b>exists</b>, and makes only the calls that close the gap. It keeps no memory between runs, so it can crash at any point and simply run again.</p>
<p>Order matters. A resource is created after the things it needs, and deleted before them. The standard library sorts a graph for you:</p>
<pre>from graphlib import TopologicalSorter, CycleError   # CycleError is a ValueError

graph = {"app": ["db", "cache"], "db": ["net"], "cache": ["net"], "net": []}   # name -&gt; what it needs
list(TopologicalSorter(graph).static_order())        # ['net', 'db', 'cache', 'app']</pre>
<p>Rules that separate a script from a controller:</p><ul><li><b>Ownership:</b> touch only what carries your mark.</li><li><b>Isolation:</b> one broken resource doesn't stop the ones that don't depend on it.</li><li><b>Add before you remove:</b> delete the old only after the new is in place.</li><li><b>A brake:</b> a plan that deletes a lot is more likely a bug than a wish.</li></ul>`,
    he: `<p>לולאת reconcile משווה בין מה שאתה <b>רוצה</b> לבין מה ש<b>קיים</b>, ועושה רק את הקריאות שסוגרות את הפער. היא לא זוכרת כלום בין הרצות, ולכן היא יכולה ליפול בכל נקודה ופשוט לרוץ שוב.</p>
<p>הסדר חשוב. משאב נוצר אחרי הדברים שהוא צריך, ונמחק לפניהם. הספרייה הסטנדרטית ממיינת בשבילך את הגרף:</p>
<pre>from graphlib import TopologicalSorter, CycleError   # CycleError is a ValueError

graph = {"app": ["db", "cache"], "db": ["net"], "cache": ["net"], "net": []}   # name -&gt; what it needs
list(TopologicalSorter(graph).static_order())        # ['net', 'db', 'cache', 'app']</pre>
<p>הכללים שמבדילים בין סקריפט ל-controller:</p><ul><li><b>בעלות:</b> גע רק במה שיש עליו את הסימון שלך.</li><li><b>בידוד:</b> משאב שבור אחד לא עוצר את אלה שלא תלויים בו.</li><li><b>מוסיפים לפני שמורידים:</b> מחק את הישן רק אחרי שהחדש במקום.</li><li><b>בלם:</b> תוכנית שמוחקת הרבה היא כנראה באג ולא משאלה.</li></ul>`
  },
  task: {
    en: `<p>Fix <code>reconcile(desired, api, owner, max_deletes=3)</code>. A <code>Resource</code> has a <code>name</code>, a <code>spec</code>, an <code>owner</code> and <code>needs</code> (names of other resources). The API refuses to create or update something whose needs are missing, and to delete something that is still needed.</p><ol><li><b>Changes:</b> create what is missing, and update what is different (<code>!=</code>). Go in dependency order. A resource that is already right gets no call, so a second run makes none.</li><li><b>Deletes</b> come after all the creates and updates: existing resources of <code>owner</code> that are not in <code>desired</code>, each one before the things it needs.</li><li><b>Ownership:</b> never update or delete a resource of another owner. If a desired name exists with another owner, it counts as a failure (rule 4).</li><li><b>Failures:</b> when a call raises an <code>Exception</code>, put <code>name: text of the error</code> in <code>result.failed</code> and go on. Whatever needs the failed resource, directly or through others, gets no call in this run. If it had a pending change, it is also in <code>failed</code>, with any text.</li><li>If anything failed in the creates and updates, delete nothing in this run.</li><li>When a delete fails, the things that the resource needs, directly or through others, are not deleted either, and are also in <code>failed</code>. The other deletes go on.</li><li><b>Before the first change:</b> raise <code>ValueError</code> if a desired resource needs a name that is not in <code>desired</code>, or if there is a cycle. Raise <code>TooManyDeletes</code> if there are more than <code>max_deletes</code> resources to delete.</li></ol><p><code>result.changes</code> lists the calls that succeeded, in order: <code>"create db"</code>, <code>"update api"</code>, <code>"delete old"</code>.</p>`,
    he: `<p>תקן את <code>reconcile(desired, api, owner, max_deletes=3)</code>. ל-<code>Resource</code> יש <code>name</code>, <code>spec</code>, <code>owner</code> ו-<code>needs</code> (שמות של משאבים אחרים). ה-API מסרב ליצור או לעדכן משאב שמשהו שהוא צריך חסר, ומסרב למחוק משאב שעדיין צריכים אותו.</p><ol><li><b>שינויים:</b> צור את מה שחסר, ועדכן את מה ששונה (<code>!=</code>), לפי סדר התלויות. משאב שכבר נכון לא מקבל קריאה, ולכן הרצה שנייה לא עושה אף קריאה.</li><li><b>מחיקות</b> באות אחרי כל היצירות והעדכונים: משאבים קיימים של <code>owner</code> שלא נמצאים ב-<code>desired</code>, וכל אחד לפני הדברים שהוא צריך.</li><li><b>בעלות:</b> אף פעם אל תעדכן ואל תמחק משאב של בעלים אחר. אם שם שנמצא ב-<code>desired</code> כבר קיים אצל בעלים אחר, זה נחשב כישלון (כלל 4).</li><li><b>כישלונות:</b> כשקריאה זורקת <code>Exception</code>, רשום ב-<code>result.failed</code> את השם ואת הטקסט של השגיאה, והמשך. כל מי שצריך את המשאב שנכשל, ישירות או דרך אחרים, לא מקבל קריאה בהרצה הזאת. אם היה לו שינוי שמחכה, גם הוא נמצא ב-<code>failed</code>, עם טקסט כלשהו.</li><li>אם משהו נכשל ביצירות ובעדכונים, אל תמחק כלום בהרצה הזאת.</li><li>כשמחיקה נכשלת, גם הדברים שהמשאב הזה צריך, ישירות או דרך אחרים, לא נמחקים, וגם הם ב-<code>failed</code>. שאר המחיקות ממשיכות.</li><li><b>לפני השינוי הראשון:</b> זרוק <code>ValueError</code> אם משאב רצוי צריך שם שלא נמצא ב-<code>desired</code>, או אם יש מעגל. זרוק <code>TooManyDeletes</code> אם יש יותר מ-<code>max_deletes</code> משאבים למחיקה.</li></ol><p>הרשימה <code>result.changes</code> מכילה את הקריאות שהצליחו, לפי הסדר: <code>"create db"</code>, <code>"update api"</code>, <code>"delete old"</code>.</p>`
  },
  files: { "reconcile.py": `from dataclasses import dataclass, field
from typing import Protocol


class TooManyDeletes(Exception):
    """The run would delete more than max_deletes resources. Nothing was changed."""


@dataclass(frozen=True)
class Resource:
    name: str
    spec: dict = field(default_factory=dict)
    needs: tuple[str, ...] = ()
    owner: str = "shop"


@dataclass
class Result:
    changes: list[str] = field(default_factory=list)      # "create db", in the order of the calls
    failed: dict[str, str] = field(default_factory=dict)  # name -> why


class Api(Protocol):
    def list(self) -> list[Resource]: ...
    def create(self, r: Resource) -> None: ...
    def update(self, r: Resource) -> None: ...
    def delete(self, name: str) -> None: ...


def reconcile(desired: list[Resource], api: Api, owner: str, max_deletes: int = 3) -> Result:
    """Make the resources of \`owner\` look like \`desired\`."""
    actual = {r.name: r for r in api.list()}
    wanted = {r.name: r for r in desired}
    result = Result()
    for name in actual:
        if name not in wanted:
            api.delete(name)
            result.changes.append(f"delete {name}")
    for name, r in wanted.items():
        if name in actual:
            api.update(r)
            result.changes.append(f"update {name}")
        else:
            api.create(r)
            result.changes.append(f"create {name}")
    return result
` },
  tests: { "test_reconcile.py": `import pytest

from reconcile import Resource as R
from reconcile import TooManyDeletes, reconcile


class Cloud:
    """An in-memory API that checks the dependencies, like a real one."""

    def __init__(self, *resources, broken=()):
        self.objects, self.broken, self.calls = {r.name: r for r in resources}, set(broken), []

    def list(self):
        return list(self.objects.values())

    def _call(self, verb, name):
        self.calls.append(f"{verb} {name}")
        if name in self.broken:
            raise ConnectionError(f"{verb} {name}: internal error")

    def _put(self, verb, r):
        self._call(verb, r.name)
        missing = [n for n in r.needs if n not in self.objects]
        if missing:
            raise ValueError(f"{verb} {r.name}: {missing} does not exist")
        self.objects[r.name] = r

    def create(self, r):
        assert r.name not in self.objects, f"{r.name} already exists"
        self._put("create", r)

    def update(self, r):
        assert r.name in self.objects, f"{r.name} does not exist"
        self._put("update", r)

    def delete(self, name):
        self._call("delete", name)
        users = [r.name for r in self.objects.values() if name in r.needs]
        if users:
            raise ValueError(f"delete {name}: {users} still need it")
        del self.objects[name]


NET, DB = R("net"), R("db", {"size": 20}, needs=("net",))
API, WEB = R("api", {"image": "api:1"}, needs=("db",)), R("web", needs=("api",))


def test_creates_in_dependency_order():
    cloud = Cloud()
    result = reconcile([WEB, API, DB, NET], cloud, "shop")
    assert result.changes == cloud.calls == ["create net", "create db", "create api", "create web"]
    assert result.failed == {}


def test_a_second_run_makes_no_calls():
    cloud = Cloud(NET, DB, API, WEB)
    assert reconcile([WEB, API, DB, NET], cloud, "shop").changes == cloud.calls == []


def test_only_what_changed_is_updated():
    cloud = Cloud(NET, DB, API, WEB)
    new = R("api", {"image": "api:2"}, needs=("db",))
    assert reconcile([NET, DB, new, WEB], cloud, "shop").changes == ["update api"]
    assert cloud.objects["api"] == new


def test_deletes_users_first():
    cloud = Cloud(NET, DB, API, WEB)
    result = reconcile([NET], cloud, "shop")
    assert result.changes == cloud.calls == ["delete web", "delete api", "delete db"]
    assert result.failed == {}


def test_moves_to_the_new_one_before_deleting_the_old():
    cloud = Cloud(NET, DB, API)
    db2 = R("db2", {"size": 50}, needs=("net",))
    result = reconcile([NET, R("api", {"image": "api:1"}, needs=("db2",)), db2], cloud, "shop")
    assert result.changes == ["create db2", "update api", "delete db"]


def test_other_owners_are_not_touched():
    theirs = R("billing", owner="finance")
    cloud = Cloud(NET, theirs)
    assert reconcile([NET], cloud, "shop").changes == cloud.calls == []


def test_a_name_that_belongs_to_somebody_else():
    cloud = Cloud(R("db", {"size": 1}, owner="finance"), R("old"))
    result = reconcile([NET, DB, API], cloud, "shop")
    assert result.changes == cloud.calls == ["create net"]
    assert set(result.failed) == {"db", "api"}


def test_a_failure_skips_only_what_needs_it():
    cloud = Cloud(broken={"db"})
    result = reconcile([WEB, API, DB, NET, R("cache", needs=("net",))], cloud, "shop")
    assert sorted(result.changes) == ["create cache", "create net"]
    assert "internal error" in result.failed["db"]
    assert set(result.failed) == {"db", "api", "web"}
    assert "create api" not in cloud.calls, "api needs db, so it must not be tried"


def test_a_resource_without_a_change_is_not_failed():
    cloud = Cloud(NET, R("db", {"size": 10}, needs=("net",)), API, broken={"db"})
    result = reconcile([NET, DB, API, WEB], cloud, "shop")
    assert set(result.failed) == {"db", "web"}, "web is blocked through api; api itself had nothing to do"
    assert cloud.calls == ["update db"]


def test_nothing_is_deleted_after_a_failure():
    cloud = Cloud(NET, R("old"), broken={"db"})
    result = reconcile([NET, DB], cloud, "shop")
    assert "old" in cloud.objects
    assert set(result.failed) == {"db"}


def test_the_next_run_repairs_the_rest():
    cloud = Cloud(NET, R("old"), broken={"db"})
    reconcile([NET, DB, API], cloud, "shop")
    cloud.broken.clear()
    assert reconcile([NET, DB, API], cloud, "shop").changes == ["create db", "create api", "delete old"]


def test_a_failed_delete_keeps_what_it_needs():
    cloud = Cloud(NET, DB, API, R("cache"), broken={"api"})
    result = reconcile([], cloud, "shop", max_deletes=10)
    assert result.changes == ["delete cache"]
    assert set(result.failed) == {"api", "db", "net"}
    assert "delete db" not in cloud.calls and "delete net" not in cloud.calls


@pytest.mark.parametrize("desired", [
    [R("api", needs=("db",)), R("new")],
    [R("new"), R("a", needs=("b",)), R("b", needs=("c",)), R("c", needs=("a",))],
], ids=["missing", "cycle"])
def test_a_bad_graph_changes_nothing(desired):
    cloud = Cloud(R("db", owner="finance"), R("old"))
    with pytest.raises(ValueError):
        reconcile(desired, cloud, "shop")
    assert cloud.calls == []


def test_the_brake():
    cloud = Cloud(NET, DB, API, WEB)
    with pytest.raises(TooManyDeletes):
        reconcile([], cloud, "shop")
    with pytest.raises(TooManyDeletes):
        reconcile([R("new")], cloud, "shop")
    assert cloud.calls == [], "nothing may change when the run is refused"
    assert len(reconcile([], cloud, "shop", max_deletes=4).changes) == 4
` },
  solution: { "reconcile.py": `from collections.abc import Callable, Iterable
from dataclasses import dataclass, field
from graphlib import TopologicalSorter
from typing import Protocol


class TooManyDeletes(Exception):
    """The run would delete more than max_deletes resources. Nothing was changed."""


@dataclass(frozen=True)
class Resource:
    name: str
    spec: dict = field(default_factory=dict)
    needs: tuple[str, ...] = ()
    owner: str = "shop"


@dataclass
class Result:
    changes: list[str] = field(default_factory=list)      # "create db", in the order of the calls
    failed: dict[str, str] = field(default_factory=dict)  # name -> why


class Api(Protocol):
    def list(self) -> list[Resource]: ...
    def create(self, r: Resource) -> None: ...
    def update(self, r: Resource) -> None: ...
    def delete(self, name: str) -> None: ...


def walk(waits_for: dict[str, Iterable[str]], step: Callable[[str, str | None], str | None], result: Result) -> None:
    """Call step(name, cause) in dependency order; cause is a failed resource that name waits for, or None.

    step returns the change it made, or None when there was nothing to do. It raises to report a failure.
    """
    blocked: set[str] = set()
    for name in TopologicalSorter(waits_for).static_order():
        cause = next((n for n in waits_for[name] if n in blocked), None)
        try:
            if change := step(name, cause):
                result.changes.append(change)
        except Exception as e:
            result.failed[name] = str(e)
            blocked.add(name)
        if cause:
            blocked.add(name)


def reconcile(desired: list[Resource], api: Api, owner: str, max_deletes: int = 3) -> Result:
    """Make the resources of \`owner\` look like \`desired\`."""
    actual = {r.name: r for r in api.list()}
    wanted = {r.name: r for r in desired}

    needs = {name: r.needs for name, r in wanted.items()}
    if unknown := {n for ns in needs.values() for n in ns} - wanted.keys():
        raise ValueError(f"not in desired: {sorted(unknown)}")
    TopologicalSorter(needs).prepare()  # raises CycleError, a ValueError

    extra = {name: r for name, r in actual.items() if r.owner == owner and name not in wanted}
    if len(extra) > max_deletes:
        raise TooManyDeletes(f"{len(extra)} deletes, the limit is {max_deletes}: {sorted(extra)}")
    # for deletes the arrows turn around: a resource waits for its users
    users = {name: [u for u, r in extra.items() if name in r.needs] for name in extra}

    def put(name: str, cause: str | None) -> str | None:
        want, have = wanted[name], actual.get(name)
        if have == want:
            return None
        if cause:
            raise RuntimeError(f"skipped: {cause} failed")
        if have is None:
            api.create(want)
            return f"create {name}"
        if have.owner != owner:
            raise RuntimeError(f"belongs to {have.owner}")
        api.update(want)
        return f"update {name}"

    def delete(name: str, cause: str | None) -> str | None:
        if cause:
            raise RuntimeError(f"skipped: {cause} still needs it")
        api.delete(name)
        return f"delete {name}"

    result = Result()
    walk(needs, put, result)
    if not result.failed:
        walk(users, delete, result)
    return result
` },
  hints: [
    { en: `Do everything that can refuse the run first: build the graph, check for missing names and cycles, count the deletes. Only then make calls.`, he: `עשה קודם את כל מה שיכול לסרב להרצה: בנה את הגרף, בדוק שמות חסרים ומעגלים, וספור את המחיקות. רק אחר כך התחל בקריאות.` },
    { en: `Keep a set <code>blocked</code>. While you go in dependency order, a resource is blocked if it failed, or if one of its needs is blocked. That covers "through others" without a recursive search.`, he: `שמור קבוצה בשם <code>blocked</code>. כשאתה מתקדם לפי סדר התלויות, משאב חסום אם הוא נכשל, או אם אחד מהדברים שהוא צריך חסום. זה מכסה גם את "דרך אחרים" בלי חיפוש רקורסיבי.` },
    { en: `Deletes are the same walk on the reversed graph: for each resource to delete, the things that must go first are the ones that need it.`, he: `המחיקות הן אותו מעבר על הגרף ההפוך: לכל משאב שצריך למחוק, מה שחייב להימחק לפניו הם המשאבים שצריכים אותו.` }
  ],
  lessons: ["k8s-operator-build"],
  after: {
    en: `<ul><li>In real APIs <code>have != want</code> is the hard part. The server adds defaults, so a naive compare finds a change forever and updates every minute. Compare only the fields you set. This is the problem that server-side apply solves with field ownership.</li><li>Between the list and the update someone may change the object. Send the version you read (<code>resourceVersion</code> or an ETag), and on a conflict just wait for the next run.</li><li>Run it on events <b>and</b> on a timer. Events get lost, and the timer repairs that. Kubernetes calls this level-triggered.</li><li>A brake must be loud. A run that refuses to delete and tells nobody is a loop that quietly stopped working.</li></ul>`,
    he: `<ul><li>ב-API אמיתי ההשוואה <code>have != want</code> היא החלק הקשה. השרת מוסיף ערכי ברירת מחדל, ולכן השוואה נאיבית מוצאת הבדל לנצח ומעדכנת כל דקה. השווה רק את השדות שאתה מגדיר. זאת הבעיה ש-server-side apply פותר עם בעלות על שדות.</li><li>בין הקריאה של הרשימה לעדכון, מישהו יכול לשנות את האובייקט. שלח את הגרסה שקראת (<code>resourceVersion</code> או ETag), ואם יש conflict פשוט חכה להרצה הבאה.</li><li>הרץ את הלולאה גם לפי אירועים <b>וגם</b> לפי טיימר. אירועים הולכים לאיבוד, והטיימר מתקן את זה. ב-Kubernetes קוראים לזה level-triggered.</li><li>בלם חייב להרעיש. הרצה שמסרבת למחוק ולא מספרת לאף אחד היא לולאה שהפסיקה לעבוד בשקט.</li></ul>`
  }
}
);
