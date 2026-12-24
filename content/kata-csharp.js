/* Dojo katas: C#. Compiled by Roslyn on .NET 10; tests use an xunit look-alike. Format: CONTENT_SCHEMA.md, "Katas". */
window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };
INFRA.katas = INFRA.katas || [];
INFRA.katas.push(
{
  id: "cs-records-switch", track: "csharp", level: 1, kind: "write", minutes: 12, lessons: ["lang-csharp-essentials"],
  title: { en: "Sort alerts with records and switch patterns", he: "למיין התראות עם records ו-switch patterns" },
  why: { en: "Deploys, crashes and scaling events all land in one channel. A long chain of if and cast decides who gets a phone call at night, and nobody dares to touch it.", he: "אירועי deploy, קריסות ושינויי scale מגיעים כולם לערוץ אחד. שרשרת ארוכה של if ו-cast מחליטה למי מצלצלים בלילה, ואף אחד לא מעז לגעת בה." },
  learn: {
    en: `<p>A <code>record</code> is a small class for data. You get the constructor, properties, equality by value and a readable <code>ToString</code> from one line. <code>with</code> makes a changed copy and leaves the original alone.</p>
<pre>public abstract record Shape;
public record Circle(double Radius) : Shape;
public record Box(double W, double H) : Shape;

var a = new Box(2, 3);
var b = a with { H = 5 };                        // a is still 2 x 3
bool same = a == new Box(2, 3);                  // true</pre>
<p>A switch <b>expression</b> gives a value. Every arm is a pattern: a type, a condition on properties, or both. The first arm that fits wins, so put the special cases first.</p>
<pre>string Name(Shape s) =&gt; s switch
{
    Box { W: 0 } or Box { H: 0 } =&gt; "empty",
    Box { W: &gt;= 100 } b          =&gt; $"wide, {b.H} high",
    Box(var w, var h) when w == h =&gt; "square",
    Box                          =&gt; "box",
    Circle c                     =&gt; $"circle of {c.Radius}",
    _ =&gt; throw new ArgumentOutOfRangeException(nameof(s), s, "unknown shape")
};</pre>`,
    he: `<p>הסוג <code>record</code> הוא class קטן לנתונים. משורה אחת מקבלים constructor, מאפיינים, השוואה לפי ערך ו-<code>ToString</code> קריא. המילה <code>with</code> יוצרת עותק עם שינוי, ולא נוגעת במקור.</p>
<pre>public abstract record Shape;
public record Circle(double Radius) : Shape;
public record Box(double W, double H) : Shape;

var a = new Box(2, 3);
var b = a with { H = 5 };                        // a is still 2 x 3
bool same = a == new Box(2, 3);                  // true</pre>
<p>ה-switch <b>expression</b> מחזיר ערך. כל שורה בו היא pattern: סוג, תנאי על מאפיינים, או שניהם. השורה הראשונה שמתאימה מנצחת, ולכן שים את המקרים המיוחדים קודם.</p>
<pre>string Name(Shape s) =&gt; s switch
{
    Box { W: 0 } or Box { H: 0 } =&gt; "empty",
    Box { W: &gt;= 100 } b          =&gt; $"wide, {b.H} high",
    Box(var w, var h) when w == h =&gt; "square",
    Box                          =&gt; "box",
    Circle c                     =&gt; $"circle of {c.Radius}",
    _ =&gt; throw new ArgumentOutOfRangeException(nameof(s), s, "unknown shape")
};</pre>`
  },
  task: {
    en: `<p>Write the three methods. The records are given.</p><p><code>Rate</code>:</p><ul><li><code>Crashed</code>: with 5 or more restarts <code>Page</code>. Otherwise exit code 0 gives <code>Info</code>, and any other code <code>Warning</code>.</li><li><code>Scaled</code> to 0: <code>Page</code>. Any other <code>Scaled</code>, and <code>Deployed</code>: <code>Info</code>.</li></ul><p><code>Describe</code> gives exactly these texts:</p><pre>shop: v1.8.2 is live
shop: killed (restart 3)              exit code 137
shop: exit code 1 (restart 3)         any other exit code
shop: scaled up from 2 to 5
shop: scaled down from 5 to 2
shop: still at 3                      From and To are equal</pre><p>Both throw <code>ArgumentOutOfRangeException</code> for an unknown type of event.</p><p><code>Rollback</code> returns a copy of the release with the given image and <code>Paused</code> = false. All the rest stays, and the original doesn't change.</p>`,
    he: `<p>כתוב את שלוש המתודות. ה-records נתונים.</p><p>המתודה <code>Rate</code>:</p><ul><li>אירוע <code>Crashed</code>: עם 5 הפעלות מחדש או יותר, <code>Page</code>. אחרת exit code 0 נותן <code>Info</code>, וכל קוד אחר נותן <code>Warning</code>.</li><li>אירוע <code>Scaled</code> ל-0: <code>Page</code>. כל <code>Scaled</code> אחר, וגם <code>Deployed</code>: <code>Info</code>.</li></ul><p>המתודה <code>Describe</code> מחזירה בדיוק את הטקסטים האלה:</p><pre>shop: v1.8.2 is live
shop: killed (restart 3)              exit code 137
shop: exit code 1 (restart 3)         any other exit code
shop: scaled up from 2 to 5
shop: scaled down from 5 to 2
shop: still at 3                      From and To are equal</pre><p>שתיהן זורקות <code>ArgumentOutOfRangeException</code> על סוג אירוע לא מוכר.</p><p>המתודה <code>Rollback</code> מחזירה עותק של ה-release עם ה-image הנתון ועם <code>Paused = false</code>. כל השאר נשאר, והמקור לא משתנה.</p>`
  },
  files: { "Triage.cs": `namespace Kata;

public abstract record Event(string Service);
public record Deployed(string Service, string Version) : Event(Service);
public record Crashed(string Service, int ExitCode, int Restarts) : Event(Service);
public record Scaled(string Service, int From, int To) : Event(Service);

public enum Severity { Info, Warning, Page }

public record Release(string Service, string Image, int Replicas, bool Paused);

public static class Triage
{
    public static Severity Rate(Event e)
    {
        if (e is Crashed) return Severity.Page;
        return Severity.Info;
    }

    public static string Describe(Event e) => e.ToString();

    public static Release Rollback(Release current, string image) => current;
}
` },
  tests: { "TriageTests.cs": `using Kata;

public class TriageTests
{
    record Renamed(string Service) : Event(Service);

    [Theory]
    [InlineData(137, 5, "Page")]
    [InlineData(0, 9, "Page")]
    [InlineData(0, 4, "Info")]
    [InlineData(1, 4, "Warning")]
    [InlineData(137, 0, "Warning")]
    public void Rate_crashes(int exitCode, int restarts, string expected) =>
        Assert.Equal(expected, Triage.Rate(new Crashed("shop", exitCode, restarts)).ToString());

    [Fact]
    public void Rate_scaling_and_deploys()
    {
        Assert.Equal(Severity.Page, Triage.Rate(new Scaled("shop", 3, 0)));
        Assert.Equal(Severity.Info, Triage.Rate(new Scaled("shop", 3, 1)));
        Assert.Equal(Severity.Info, Triage.Rate(new Scaled("shop", 0, 3)));
        Assert.Equal(Severity.Info, Triage.Rate(new Deployed("shop", "v1.8.2")));
    }

    [Fact]
    public void Describe_deploys_and_crashes()
    {
        Assert.Equal("shop: v1.8.2 is live", Triage.Describe(new Deployed("shop", "v1.8.2")));
        Assert.Equal("shop: killed (restart 3)", Triage.Describe(new Crashed("shop", 137, 3)));
        Assert.Equal("billing: exit code 1 (restart 12)", Triage.Describe(new Crashed("billing", 1, 12)));
        Assert.Equal("shop: exit code 0 (restart 1)", Triage.Describe(new Crashed("shop", 0, 1)));
    }

    [Fact]
    public void Describe_scaling()
    {
        Assert.Equal("shop: scaled up from 2 to 5", Triage.Describe(new Scaled("shop", 2, 5)));
        Assert.Equal("shop: scaled down from 5 to 2", Triage.Describe(new Scaled("shop", 5, 2)));
        Assert.Equal("shop: still at 3", Triage.Describe(new Scaled("shop", 3, 3)));
    }

    [Fact]
    public void An_unknown_event_is_an_error()
    {
        Assert.Throws<ArgumentOutOfRangeException>(() => { Triage.Rate(new Renamed("shop")); });
        Assert.Throws<ArgumentOutOfRangeException>(() => { Triage.Describe(new Renamed("shop")); });
    }

    [Fact]
    public void Rollback_changes_a_copy()
    {
        var current = new Release("shop", "shop:v2", 4, true);
        Assert.Equal(new Release("shop", "shop:v1", 4, false), Triage.Rollback(current, "shop:v1"));
        Assert.Equal(new Release("shop", "shop:v2", 4, true), current);
    }
}
` },
  solution: { "Triage.cs": `namespace Kata;

public abstract record Event(string Service);
public record Deployed(string Service, string Version) : Event(Service);
public record Crashed(string Service, int ExitCode, int Restarts) : Event(Service);
public record Scaled(string Service, int From, int To) : Event(Service);

public enum Severity { Info, Warning, Page }

public record Release(string Service, string Image, int Replicas, bool Paused);

public static class Triage
{
    public static Severity Rate(Event e) => e switch
    {
        Crashed { Restarts: >= 5 } or Scaled { To: 0 } => Severity.Page,
        Crashed { ExitCode: not 0 } => Severity.Warning,
        Crashed or Scaled or Deployed => Severity.Info,
        _ => throw new ArgumentOutOfRangeException(nameof(e), e, "unknown event")
    };

    public static string Describe(Event e) => e.Service + ": " + e switch
    {
        Deployed d => $"{d.Version} is live",
        Crashed { ExitCode: 137 } c => $"killed (restart {c.Restarts})",
        Crashed c => $"exit code {c.ExitCode} (restart {c.Restarts})",
        Scaled s when s.To > s.From => $"scaled up from {s.From} to {s.To}",
        Scaled s when s.To < s.From => $"scaled down from {s.From} to {s.To}",
        Scaled s => $"still at {s.To}",
        _ => throw new ArgumentOutOfRangeException(nameof(e), e, "unknown event")
    };

    public static Release Rollback(Release current, string image) => current with { Image = image, Paused = false };
}
` },
  hints: [
    { en: `Write the most special arm first: <code>Crashed { Restarts: &gt;= 5 }</code> before <code>Crashed { ExitCode: 0 }</code>. The compiler reports an arm that can never be reached.`, he: `כתוב קודם את השורה המיוחדת ביותר: <code>Crashed { Restarts: &gt;= 5 }</code> לפני <code>Crashed { ExitCode: 0 }</code>. הקומפיילר מתריע על שורה שאי אפשר להגיע אליה.` },
    { en: `To compare two properties use <code>when</code>: <code>Scaled s when s.To &gt; s.From =&gt; ...</code>.`, he: `כדי להשוות שני מאפיינים השתמש ב-<code>when</code>: <code>Scaled s when s.To &gt; s.From =&gt; ...</code>.` },
    { en: `End both switches with <code>_ =&gt; throw new ArgumentOutOfRangeException(nameof(e))</code>. <code>Rollback</code> is one line with <code>with { ... }</code>.`, he: `סיים את שני ה-switch-ים עם <code>_ =&gt; throw new ArgumentOutOfRangeException(nameof(e))</code>. המתודה <code>Rollback</code> היא שורה אחת עם <code>with { ... }</code>.` }
  ],
  after: {
    en: `<ul><li>137 is 128 + 9: the process got SIGKILL. In Kubernetes that is often the OOM killer, but it is also what you see when a container ignores SIGTERM until the grace period ends. Look at <code>reason: OOMKilled</code> before you raise the memory limit.</li><li><code>with</code> copies one level. A <code>List</code> inside a record is shared by both copies, and record equality compares the list by reference.</li><li>The compiler can't know that you covered all the subtypes of an abstract record, so <code>_</code> is needed. Make it throw. A silent default hides the new event that somebody adds next year.</li><li>Use <code>readonly record struct</code> for tiny values that are created in large numbers. It needs no heap allocation of its own.</li></ul>`,
    he: `<ul><li>המספר 137 הוא 128 + 9: התהליך קיבל SIGKILL. ב-Kubernetes זה הרבה פעמים ה-OOM killer, אבל זה גם מה שרואים כש-container מתעלם מ-SIGTERM עד סוף ה-grace period. בדוק אם כתוב <code>reason: OOMKilled</code> לפני שאתה מגדיל את הגבלת הזיכרון.</li><li>המילה <code>with</code> מעתיקה רמה אחת. רשימת <code>List</code> בתוך record משותפת לשני העותקים, וההשוואה בין records משווה את הרשימה לפי הפניה.</li><li>הקומפיילר לא יכול לדעת שכיסית את כל הסוגים שיורשים מ-record אבסטרקטי, ולכן צריך <code>_</code>. תן לו לזרוק חריגה. ברירת מחדל שקטה מסתירה את האירוע החדש שמישהו יוסיף בשנה הבאה.</li><li>השתמש ב-<code>readonly record struct</code> לערכים קטנים שנוצרים בכמויות. הוא לא צריך הקצאה משלו ב-heap.</li></ul>`
  }
},
{
  id: "cs-linq-report", track: "csharp", level: 1, kind: "write", minutes: 12, lessons: ["lang-csharp-essentials"],
  title: { en: "Which service is failing? A report with LINQ", he: "איזה שירות נכשל? דוח עם LINQ" },
  why: { en: "The error rate is up. You have a stream of access log records, and you want one small table: which services return errors, how many, and how slow they are.", he: "אחוז השגיאות עלה. יש לך זרם של רשומות access log, ואתה רוצה טבלה קטנה אחת: אילו שירותים מחזירים שגיאות, כמה, וכמה הם איטיים." },
  learn: {
    en: `<p>LINQ builds a report from small steps. Every step takes a sequence and gives a new one:</p>
<pre>var perOwner = disks
    .Where(d =&gt; !d.IsTemporary)
    .GroupBy(d =&gt; d.Owner)                          // g.Key, and g is the sequence of its disks
    .Select(g =&gt; new { Owner = g.Key, Disks = g.Count(), Gb = g.Sum(d =&gt; d.SizeGb) })
    .Where(x =&gt; x.Gb &gt; 100)
    .OrderByDescending(x =&gt; x.Gb).ThenBy(x =&gt; x.Owner)   // ThenBy breaks a tie
    .Take(3)
    .ToList();</pre>
<p>Nothing runs until somebody reads the result: a query is a recipe. Reading it twice runs all of it twice, and for a file or a database that means twice the I/O. <code>ToList()</code> runs it now, once, and keeps the answer.</p>
<p>Inside a group, <code>g.Count(d =&gt; ...)</code> counts with a condition and <code>g.Max(d =&gt; ...)</code> gives the largest value.</p>`,
    he: `<p>ב-LINQ בונים דוח מצעדים קטנים. כל צעד מקבל רצף ומחזיר רצף חדש:</p>
<pre>var perOwner = disks
    .Where(d =&gt; !d.IsTemporary)
    .GroupBy(d =&gt; d.Owner)                          // g.Key, and g is the sequence of its disks
    .Select(g =&gt; new { Owner = g.Key, Disks = g.Count(), Gb = g.Sum(d =&gt; d.SizeGb) })
    .Where(x =&gt; x.Gb &gt; 100)
    .OrderByDescending(x =&gt; x.Gb).ThenBy(x =&gt; x.Owner)   // ThenBy breaks a tie
    .Take(3)
    .ToList();</pre>
<p>כלום לא רץ עד שמישהו קורא את התוצאה: שאילתה היא מתכון. מי שקורא אותה פעמיים מריץ את הכול פעמיים, ועבור קובץ או database זה כפול I/O. המתודה <code>ToList()</code> מריצה אותה עכשיו, פעם אחת, ושומרת את התשובה.</p>
<p>בתוך קבוצה, <code>g.Count(d =&gt; ...)</code> סופר לפי תנאי ו-<code>g.Max(d =&gt; ...)</code> נותן את הערך הגדול ביותר.</p>`
  },
  task: {
    en: `<p>Write <code>Report.Build</code>:</p><ul><li>Requests to the path <code>/healthz</code> are ignored completely.</li><li>One row per service: the number of requests, the number of errors (status 500 and above), and the longest time in milliseconds over all its requests.</li><li>Services without errors are left out.</li><li>Most errors first. Services with the same number of errors are sorted by name.</li><li>At most <code>top</code> rows.</li><li>The input is a stream: read it <b>once</b>, and return a finished list.</li></ul>`,
    he: `<p>כתוב את <code>Report.Build</code>:</p><ul><li>מתעלמים לגמרי מבקשות לנתיב <code>/healthz</code>.</li><li>שורה אחת לכל שירות: מספר הבקשות, מספר השגיאות (סטטוס 500 ומעלה), והזמן הארוך ביותר באלפיות שנייה מתוך כל הבקשות שלו.</li><li>שירותים בלי שגיאות לא מופיעים.</li><li>מי שיש לו הכי הרבה שגיאות מופיע ראשון. שירותים עם אותו מספר שגיאות ממוינים לפי שם.</li><li>לכל היותר <code>top</code> שורות.</li><li>הקלט הוא זרם: קרא אותו <b>פעם אחת</b>, והחזר רשימה מוכנה.</li></ul>`
  },
  files: { "Report.cs": `namespace Kata;

public record Request(string Service, string Path, int Status, int Ms);

public record Row(string Service, int Requests, int Errors, int SlowestMs);

public static class Report
{
    public static IReadOnlyList<Row> Build(IEnumerable<Request> requests, int top)
    {
        return requests
            .GroupBy(r => r.Service)
            .Select(g => new Row(g.Key, g.Count(), 0, 0))
            .ToList();
    }
}
` },
  tests: { "ReportTests.cs": `using Kata;

public class ReportTests
{
    static readonly Request[] Log =
    [
        new("shop", "/cart", 200, 40), new("shop", "/cart", 500, 35), new("shop", "/healthz", 503, 9000),
        new("search", "/q", 502, 210), new("billing", "/pay", 503, 1200), new("search", "/q", 200, 950),
        new("billing", "/pay", 500, 80), new("docs", "/", 200, 12), new("docs", "/old", 404, 5),
        new("search", "/healthz", 200, 1), new("auth", "/login", 499, 30), new("cron", "/healthz", 500, 7),
    ];

    [Fact]
    public void One_row_per_failing_service_worst_first() =>
        Assert.Equal<IEnumerable<Row>>(
            [new("billing", 2, 2, 1200), new("search", 2, 1, 950), new("shop", 2, 1, 40)],
            Report.Build(Log, 10));

    [Fact]
    public void Ties_are_sorted_by_name() =>
        Assert.Equal<IEnumerable<string>>(["a", "b", "c", "d"],
            Report.Build(new[] { "c", "a", "d", "b" }.Select(s => new Request(s, "/", 500, 1)), 10).Select(r => r.Service));

    [Fact]
    public void Only_the_top_rows()
    {
        Assert.Equal<IEnumerable<string>>(["billing"], Report.Build(Log, 1).Select(r => r.Service));
        Assert.Empty(Report.Build([], 5));
    }

    [Fact]
    public void The_stream_is_read_once()
    {
        int reads = 0;
        IEnumerable<Request> Stream()
        {
            reads++;
            foreach (var r in Log) yield return r;
        }
        var rows = Report.Build(Stream(), 10);
        _ = rows.Count + rows.Count(r => r.Errors > 0);
        Assert.True(reads == 1, $"the input was read {reads} times, want 1");
    }
}
` },
  solution: { "Report.cs": `namespace Kata;

public record Request(string Service, string Path, int Status, int Ms);

public record Row(string Service, int Requests, int Errors, int SlowestMs);

public static class Report
{
    public static IReadOnlyList<Row> Build(IEnumerable<Request> requests, int top) =>
        requests
            .Where(r => r.Path != "/healthz")
            .GroupBy(r => r.Service)
            .Select(g => new Row(g.Key, g.Count(), g.Count(r => r.Status >= 500), g.Max(r => r.Ms)))
            .Where(row => row.Errors > 0)
            .OrderByDescending(row => row.Errors)
            .ThenBy(row => row.Service, StringComparer.Ordinal)
            .Take(top)
            .ToList();
}
` },
  hints: [
    { en: `Throw the health checks out <b>before</b> the grouping. A service that only has health checks must not appear.`, he: `סנן את בדיקות הבריאות <b>לפני</b> הקיבוץ. שירות שיש לו רק בדיקות בריאות לא צריך להופיע.` },
    { en: `The numbers of a row are <code>g.Count()</code>, <code>g.Count(r =&gt; r.Status &gt;= 500)</code> and <code>g.Max(r =&gt; r.Ms)</code>.`, he: `המספרים של כל שורה הם <code>g.Count()</code>, <code>g.Count(r =&gt; r.Status &gt;= 500)</code> ו-<code>g.Max(r =&gt; r.Ms)</code>.` },
    { en: `Order: <code>Where</code>, <code>GroupBy</code>, <code>Select</code>, <code>Where</code>, <code>OrderByDescending</code>, <code>ThenBy</code>, <code>Take</code>, <code>ToList</code>. A second <code>OrderBy</code> instead of <code>ThenBy</code> would replace the first sort.`, he: `הסדר: <code>Where</code>, <code>GroupBy</code>, <code>Select</code>, <code>Where</code>, <code>OrderByDescending</code>, <code>ThenBy</code>, <code>Take</code>, <code>ToList</code>. אם תכתוב <code>OrderBy</code> שני במקום <code>ThenBy</code>, הוא יחליף את המיון הראשון.` }
  ],
  after: {
    en: `<ul><li>On an EF Core <code>IQueryable</code> the same operators become SQL and run in the database. A <code>ToList()</code> in the middle moves the rest into your process, together with all the rows.</li><li><code>GroupBy</code> keeps every item of every group in memory until the end. For a log of gigabytes, <code>AggregateBy</code> (.NET 9) or a dictionary of counters keeps only the totals.</li><li><code>Max</code>, <code>Min</code> and <code>Average</code> throw on an empty sequence of numbers. Inside a group it can't happen: a group always has an item.</li><li>The default string sort depends on the culture of the machine. Pass <code>StringComparer.Ordinal</code> when a machine reads the report, or CI and your laptop may disagree.</li></ul>`,
    he: `<ul><li>על <code>IQueryable</code> של EF Core אותם אופרטורים הופכים ל-SQL ורצים ב-database. קריאה ל-<code>ToList()</code> באמצע מעבירה את ההמשך לתהליך שלך, יחד עם כל השורות.</li><li>המתודה <code>GroupBy</code> מחזיקה בזיכרון את כל הפריטים של כל הקבוצות עד הסוף. עבור לוג של ג'יגה-בתים, <code>AggregateBy</code> (מ-.NET 9) או dictionary של מונים שומרים רק את הסיכומים.</li><li>המתודות <code>Max</code>, <code>Min</code> ו-<code>Average</code> זורקות חריגה על רצף ריק של מספרים. בתוך קבוצה זה לא יכול לקרות: תמיד יש בה פריט.</li><li>מיון ברירת המחדל של מחרוזות תלוי ב-culture של המכונה. העבר <code>StringComparer.Ordinal</code> כשמכונה קוראת את הדוח, אחרת ה-CI והמחשב שלך עלולים לא להסכים.</li></ul>`
  }
},
{
  id: "cs-nullable-input", track: "csharp", level: 1, kind: "fix", minutes: 12, lessons: ["lang-csharp-essentials"],
  title: { en: "Input that may be null, without the ! operator", he: "קלט שיכול להיות null, בלי האופרטור !" },
  why: { en: "A deploy API gets a JSON body with a missing field and answers 500 with a NullReferenceException. The compiler warned about it, and somebody silenced the warning with an exclamation mark.", he: "API של deploy מקבל JSON עם שדה חסר ועונה 500 עם NullReferenceException. הקומפיילר הזהיר, ומישהו השתיק את האזהרה עם סימן קריאה." },
  learn: {
    en: `<p>With nullable on, <code>string</code> means "never null" and <code>string?</code> means "maybe". The compiler follows your checks: after a test, it knows that the value is there.</p>
<pre>static string Greeting(User? u)
{
    if (u is null) return "nobody";
    string city = u.City ?? "unknown";          // a default for null
    int? age = u.Age;                           // a number that may be missing
    if (age is null or &lt; 0) return "bad age";   // null and range in one pattern
    return $"{u.Name?.Trim()} from {city}, {age.Value}";
}</pre>
<p><code>u.City!</code> checks <b>nothing</b>. It only tells the compiler to be quiet, and the crash moves to run time. <code>string.IsNullOrWhiteSpace(s)</code> tests for null, empty and spaces together, and the compiler understands it too.</p>
<p>At the border of the program, turn the loose input into a strict type once. The code behind it then needs no more checks.</p>`,
    he: `<p>כש-nullable פעיל, <code>string</code> אומר "אף פעם לא null" ו-<code>string?</code> אומר "אולי". הקומפיילר עוקב אחרי הבדיקות שלך: אחרי בדיקה הוא יודע שהערך קיים.</p>
<pre>static string Greeting(User? u)
{
    if (u is null) return "nobody";
    string city = u.City ?? "unknown";          // a default for null
    int? age = u.Age;                           // a number that may be missing
    if (age is null or &lt; 0) return "bad age";   // null and range in one pattern
    return $"{u.Name?.Trim()} from {city}, {age.Value}";
}</pre>
<p>הביטוי <code>u.City!</code> לא בודק <b>כלום</b>. הוא רק אומר לקומפיילר לשתוק, והקריסה עוברת לזמן הריצה. המתודה <code>string.IsNullOrWhiteSpace(s)</code> בודקת יחד null, מחרוזת ריקה ורווחים, וגם הקומפיילר מבין אותה.</p>
<p>בגבול של התוכנית, הפוך את הקלט הרופף לסוג קפדני פעם אחת. הקוד שמאחוריו כבר לא צריך עוד בדיקות.</p>`
  },
  task: {
    en: `<p>Fix <code>Deploys.Validate</code>. It returns either a <code>Deploy</code> and no errors, or null and <b>all</b> the errors, in this order and with these texts:</p><table><tr><th>Input</th><th>Rule</th><th>Error</th></tr><tr><td>the body</td><td>not null</td><td><code>body is required</code> (and nothing else)</td></tr><tr><td><code>Service</code></td><td>not null, empty or spaces</td><td><code>service is required</code></td></tr><tr><td><code>Image</code></td><td>not null, empty or spaces</td><td><code>image is required</code></td></tr><tr><td><code>Image</code></td><td>has a tag: a <code>:</code> after the last <code>/</code></td><td><code>image needs a tag</code></td></tr><tr><td><code>Replicas</code></td><td>1 to 50, missing means 1</td><td><code>replicas must be 1 to 50</code></td></tr><tr><td><code>Namespace</code></td><td>missing or blank means <code>default</code></td><td>none</td></tr></table><p>The strings in the result have no spaces around them.</p>`,
    he: `<p>תקן את <code>Deploys.Validate</code>. היא מחזירה או <code>Deploy</code> בלי שגיאות, או null יחד עם <b>כל</b> השגיאות, בסדר הזה ועם הטקסטים האלה:</p><table><tr><th>קלט</th><th>כלל</th><th>שגיאה</th></tr><tr><td>כל ה-body</td><td>לא null</td><td><code>body is required</code> (ושום דבר אחר)</td></tr><tr><td><code>Service</code></td><td>לא null, לא ריק ולא רווחים</td><td><code>service is required</code></td></tr><tr><td><code>Image</code></td><td>לא null, לא ריק ולא רווחים</td><td><code>image is required</code></td></tr><tr><td><code>Image</code></td><td>יש tag: התו <code>:</code> אחרי ה-<code>/</code> האחרון</td><td><code>image needs a tag</code></td></tr><tr><td><code>Replicas</code></td><td>בין 1 ל-50, חסר פירושו 1</td><td><code>replicas must be 1 to 50</code></td></tr><tr><td><code>Namespace</code></td><td>חסר או ריק פירושו <code>default</code></td><td>אין</td></tr></table><p>למחרוזות בתוצאה אין רווחים בהתחלה או בסוף.</p>`
  },
  files: { "Deploys.cs": `namespace Kata;

/// <summary>What the client sent. Every field may be missing.</summary>
public record DeployRequest(string? Service, string? Image, int? Replicas, string? Namespace);

/// <summary>A checked request: nothing here is ever null.</summary>
public record Deploy(string Service, string Image, int Replicas, string Namespace);

public record Validation(Deploy? Deploy, IReadOnlyList<string> Errors);

public static class Deploys
{
    public static Validation Validate(DeployRequest? request)
    {
        var service = request!.Service!.Trim();
        var image = request.Image!.Trim();
        if (service == "") return new(null, ["service is required"]);
        if (!image.Contains(':')) return new(null, ["image needs a tag"]);
        return new(new Deploy(service, image, request.Replicas!.Value, request.Namespace!), []);
    }
}
` },
  tests: { "DeploysTests.cs": `using Kata;

public class DeploysTests
{
    static void Rejected(DeployRequest? request, params string[] errors)
    {
        var v = Deploys.Validate(request);
        Assert.Equal<IEnumerable<string>>(errors, v.Errors);
        Assert.Null(v.Deploy);
    }

    static void Accepted(DeployRequest request, Deploy expected)
    {
        var v = Deploys.Validate(request);
        Assert.Empty(v.Errors);
        Assert.Equal(expected, v.Deploy);
    }

    [Fact]
    public void A_full_request() =>
        Accepted(new(" shop ", " acme/shop:1.8.2 ", 3, " prod "), new("shop", "acme/shop:1.8.2", 3, "prod"));

    [Fact]
    public void Missing_fields_get_defaults()
    {
        Accepted(new("shop", "shop:1", null, null), new("shop", "shop:1", 1, "default"));
        Accepted(new("shop", "shop:1", 50, "  "), new("shop", "shop:1", 50, "default"));
    }

    [Fact]
    public void No_body() => Rejected(null, "body is required");

    [Fact]
    public void All_errors_at_once()
    {
        Rejected(new(null, null, 0, null), "service is required", "image is required", "replicas must be 1 to 50");
        Rejected(new("  ", "shop", 51, "prod"), "service is required", "image needs a tag", "replicas must be 1 to 50");
        Rejected(new("shop", " ", -1, "prod"), "image is required", "replicas must be 1 to 50");
    }

    [Fact]
    public void The_port_of_a_registry_is_not_a_tag()
    {
        Rejected(new("shop", "registry.dev:5000/shop", 1, null), "image needs a tag");
        Accepted(new("shop", "registry.dev:5000/shop:2", 1, null), new("shop", "registry.dev:5000/shop:2", 1, "default"));
    }
}
` },
  solution: { "Deploys.cs": `namespace Kata;

/// <summary>What the client sent. Every field may be missing.</summary>
public record DeployRequest(string? Service, string? Image, int? Replicas, string? Namespace);

/// <summary>A checked request: nothing here is ever null.</summary>
public record Deploy(string Service, string Image, int Replicas, string Namespace);

public record Validation(Deploy? Deploy, IReadOnlyList<string> Errors);

public static class Deploys
{
    public static Validation Validate(DeployRequest? request)
    {
        if (request is null) return new(null, ["body is required"]);

        var errors = new List<string>();
        var service = request.Service?.Trim() ?? "";
        var image = request.Image?.Trim() ?? "";
        var replicas = request.Replicas ?? 1;
        var ns = string.IsNullOrWhiteSpace(request.Namespace) ? "default" : request.Namespace.Trim();

        if (service == "") errors.Add("service is required");
        if (image == "") errors.Add("image is required");
        else if (image.LastIndexOf(':') <= image.LastIndexOf('/')) errors.Add("image needs a tag");
        if (replicas is < 1 or > 50) errors.Add("replicas must be 1 to 50");

        return errors.Count > 0 ? new(null, errors) : new(new Deploy(service, image, replicas, ns), []);
    }
}
` },
  hints: [
    { en: `Delete every <code>!</code> and read the warnings. Each one is a question: what should happen when this is null?`, he: `מחק כל <code>!</code> וקרא את האזהרות. כל אחת היא שאלה: מה צריך לקרות כשזה null?` },
    { en: `<code>request.Service?.Trim() ?? ""</code> turns null into an empty string, so one check covers null, empty and spaces.`, he: `הביטוי <code>request.Service?.Trim() ?? ""</code> הופך null למחרוזת ריקה, ולכן בדיקה אחת מכסה null, ריק ורווחים.` },
    { en: `Collect the errors in a <code>List&lt;string&gt;</code> and return at the end. The tag test compares two positions: <code>image.LastIndexOf(':') &lt;= image.LastIndexOf('/')</code> means that there is no tag (both are -1 when nothing is found).`, he: `אסוף את השגיאות ב-<code>List&lt;string&gt;</code> והחזר בסוף. בדיקת ה-tag משווה שני מיקומים: <code>image.LastIndexOf(':') &lt;= image.LastIndexOf('/')</code> פירושו שאין tag (שניהם -1 כשלא נמצא כלום).` }
  ],
  after: {
    en: `<ul><li>Nullable types are checked only by the compiler. JSON can still put null into a <code>string</code>, unless you set <code>RespectNullableAnnotations</code> (.NET 9) in <code>JsonSerializerOptions</code> or mark the property <code>required</code> for a missing field.</li><li>Put <code>&lt;WarningsAsErrors&gt;nullable&lt;/WarningsAsErrors&gt;</code> in <code>Directory.Build.props</code>. Then a new null warning breaks the build instead of waiting in the log.</li><li>Answer bad input with 400 and all the errors (<code>ValidationProblemDetails</code> in ASP.NET Core), so the client fixes everything in one round.</li><li>An image without a tag means <code>latest</code>, and then nobody knows what runs. A digest (<code>shop@sha256:...</code>) is the only name that can't move.</li></ul>`,
    he: `<ul><li>רק הקומפיילר בודק סוגים של nullable. קלט JSON עדיין יכול להכניס null לתוך <code>string</code>, אלא אם הגדרת <code>RespectNullableAnnotations</code> (מ-.NET 9) ב-<code>JsonSerializerOptions</code>, ועבור שדה חסר סימנת את המאפיין כ-<code>required</code>.</li><li>הוסף <code>&lt;WarningsAsErrors&gt;nullable&lt;/WarningsAsErrors&gt;</code> ל-<code>Directory.Build.props</code>. אז אזהרת null חדשה שוברת את ה-build במקום לחכות בלוג.</li><li>ענה על קלט שגוי עם 400 וכל השגיאות (ב-ASP.NET Core זה <code>ValidationProblemDetails</code>), כדי שהלקוח יתקן הכול בסיבוב אחד.</li><li>כל image בלי tag פירושו <code>latest</code>, ואז אף אחד לא יודע מה רץ. רק digest (כמו <code>shop@sha256:...</code>) הוא שם שלא יכול לזוז.</li></ul>`
  }
},
{
  id: "cs-async-parallel", track: "csharp", level: 2, kind: "fix", minutes: 15,
  title: { en: "Async that isn't parallel, and a catch that hides failures", he: "קוד async שלא רץ במקביל, ו-catch שמסתיר כישלונות" },
  why: { en: "The dashboard endpoint makes three calls of 200 ms and takes 600 ms. And when billing fails, the page shows zero instead of an error.", he: "ה-endpoint של ה-dashboard עושה שלוש קריאות של 200 ms ולוקח 600 ms. וכש-billing נכשל, הדף מציג אפס במקום שגיאה." },
  learn: {
    en: `<p>An <code>async</code> method starts running when you <b>call</b> it and gives back a <code>Task</code>. <code>await</code> only waits for it. So three awaited calls in a row are sequential, and three calls followed by <code>Task.WhenAll</code> overlap:</p>
<pre>Task&lt;int&gt; a = GetA(ct), b = GetB(ct);   // both are running now
await Task.WhenAll(a, b);
return (await a) + (await b);           // already complete: no waiting</pre>
<p>Pass the <code>CancellationToken</code> to every call, or the work goes on after the client has left. Catch only what you can handle: an <code>OperationCanceledException</code> swallowed by <code>catch (Exception)</code> turns a cancelled request into a wrong answer.</p>`,
    he: `<p>מתודה עם <code>async</code> מתחילה לרוץ ברגע ש<b>קוראים</b> לה ומחזירה <code>Task</code>. המילה <code>await</code> רק מחכה לו. לכן שלוש קריאות עם await בזו אחר זו רצות בטור, ושלוש קריאות שאחריהן <code>Task.WhenAll</code> רצות יחד:</p>
<pre>Task&lt;int&gt; a = GetA(ct), b = GetB(ct);   // both are running now
await Task.WhenAll(a, b);
return (await a) + (await b);           // already complete: no waiting</pre>
<p>העבר את ה-<code>CancellationToken</code> לכל קריאה, אחרת העבודה ממשיכה גם אחרי שהלקוח עזב. תפוס רק מה שאתה יודע לטפל בו: <code>OperationCanceledException</code> שנבלע בתוך <code>catch (Exception)</code> הופך בקשה שבוטלה לתשובה שגויה.</p>`
  },
  task: {
    en: `<p>Fix <code>Dashboard.LoadAsync</code> so that the three calls overlap, the token reaches all of them, and a failure or a cancellation reaches the caller. Keep the signature.</p>`,
    he: `<p>תקן את <code>Dashboard.LoadAsync</code> כך ששלוש הקריאות ירוצו יחד, ה-token יגיע לכולן, וכישלון או ביטול יגיעו לקורא. אל תשנה את החתימה.</p>`
  },
  files: { "Dashboard.cs": `namespace Kata;

public interface IBackend
{
    Task<int> OrdersAsync(CancellationToken ct);
    Task<decimal> RevenueAsync(CancellationToken ct);
    Task<int> AlertsAsync(CancellationToken ct);
}

public record Summary(int Orders, decimal Revenue, int Alerts);

public class Dashboard(IBackend backend)
{
    public async Task<Summary> LoadAsync(CancellationToken ct)
    {
        var orders = await backend.OrdersAsync(CancellationToken.None);
        var alerts = await backend.AlertsAsync(CancellationToken.None);
        decimal revenue = 0;
        try
        {
            revenue = await backend.RevenueAsync(CancellationToken.None);
        }
        catch (Exception)
        {
            // ignore
        }
        return new Summary(orders, revenue, alerts);
    }
}
` },
  tests: { "DashboardTests.cs": `using Kata;

public class DashboardTests
{
    // Each call waits on its own gate, so the tests see who started without measuring time.
    class Fake : IBackend
    {
        public int Started;
        public List<CancellationToken> Tokens = [];
        public TaskCompletionSource Gate = new(TaskCreationOptions.RunContinuationsAsynchronously);
        public Exception? BillingError;

        async Task Enter(CancellationToken ct) { Started++; Tokens.Add(ct); await Gate.Task.WaitAsync(ct); }
        public async Task<int> OrdersAsync(CancellationToken ct) { await Enter(ct); return 7; }
        public async Task<int> AlertsAsync(CancellationToken ct) { await Enter(ct); return 2; }
        public async Task<decimal> RevenueAsync(CancellationToken ct) { await Enter(ct); return BillingError is null ? 99.5m : throw BillingError; }
    }

    [Fact]
    public async Task All_three_calls_start_before_the_first_one_ends()
    {
        var f = new Fake();
        var load = new Dashboard(f).LoadAsync(default);
        Assert.Equal(3, f.Started);
        f.Gate.SetResult();
        Assert.Equal(new Summary(7, 99.5m, 2), await load);
    }

    [Fact]
    public async Task A_billing_failure_reaches_the_caller()
    {
        var f = new Fake { BillingError = new HttpRequestException("billing: 503") };
        f.Gate.SetResult();
        var e = await Assert.ThrowsAsync<HttpRequestException>(() => new Dashboard(f).LoadAsync(default));
        Assert.Equal("billing: 503", e.Message);
    }

    [Fact]
    public async Task Cancellation_stops_every_call()
    {
        var f = new Fake();
        using var cts = new CancellationTokenSource();
        var load = new Dashboard(f).LoadAsync(cts.Token);
        cts.Cancel();
        await Assert.ThrowsAnyAsync<OperationCanceledException>(() => load.WaitAsync(TimeSpan.FromSeconds(1)));
        Assert.True(f.Tokens.All(t => t == cts.Token), "every call must get the caller's token");
    }
}
` },
  solution: { "Dashboard.cs": `namespace Kata;

public interface IBackend
{
    Task<int> OrdersAsync(CancellationToken ct);
    Task<decimal> RevenueAsync(CancellationToken ct);
    Task<int> AlertsAsync(CancellationToken ct);
}

public record Summary(int Orders, decimal Revenue, int Alerts);

public class Dashboard(IBackend backend)
{
    public async Task<Summary> LoadAsync(CancellationToken ct)
    {
        var orders = backend.OrdersAsync(ct);
        var revenue = backend.RevenueAsync(ct);
        var alerts = backend.AlertsAsync(ct);
        await Task.WhenAll(orders, revenue, alerts);
        return new Summary(await orders, await revenue, await alerts);
    }
}
` },
  hints: [
    { en: `Call the three methods first and keep the tasks. Await afterwards.`, he: `קרא קודם לשלוש המתודות ושמור את ה-Task-ים. רק אחר כך עשה await.` },
    { en: `Delete the try/catch: <code>await</code> on a failed task throws the original exception.`, he: `מחק את ה-try/catch: כשעושים <code>await</code> ל-Task שנכשל, נזרקת החריגה המקורית.` }
  ],
  after: {
    en: `<ul><li><code>await Task.WhenAll(...)</code> throws only the <b>first</b> exception. To log all of them, keep the combined task and read <code>.Exception.InnerExceptions</code>.</li><li>Don't replace it with <code>await orders; await revenue;</code> on running tasks: if the first throws, nobody observes the second one's failure.</li><li>A shared <code>DbContext</code> can't do this: it allows one operation at a time. Use a context per call from <code>IDbContextFactory</code>.</li><li>Never use <code>.Result</code> or <code>.Wait()</code> here. They hold a thread pool thread, and under load that becomes starvation.</li></ul>`,
    he: `<ul><li>הביטוי <code>await Task.WhenAll(...)</code> זורק רק את החריגה ה<b>ראשונה</b>. כדי לרשום ללוג את כולן, שמור את ה-Task המאוחד וקרא את <code>.Exception.InnerExceptions</code>.</li><li>אל תחליף אותו ב-<code>await orders; await revenue;</code> על Task-ים שכבר רצים: אם הראשון זורק, אף אחד לא רואה את הכישלון של השני.</li><li>עם <code>DbContext</code> משותף זה לא עובד, כי הוא מרשה פעולה אחת בכל רגע. קח context נפרד לכל קריאה מ-<code>IDbContextFactory</code>.</li><li>אל תשתמש כאן ב-<code>.Result</code> או ב-<code>.Wait()</code>. הם תופסים thread מה-thread pool, ותחת עומס זה נגמר ב-starvation.</li></ul>`
  }
},
{
  id: "cs-await-using", track: "csharp", level: 2, kind: "fix", minutes: 20, lessons: ["lang-csharp-hands-on"],
  title: { en: "Release the lock, whatever happens", he: "לשחרר את המנעול, לא משנה מה קורה" },
  why: { en: "A migration failed on its second step. The next deploy stops with \"migrations are locked\", because the code that unlocks sits after the line that threw. Somebody has to connect to production and delete the lock by hand.", he: "migration נכשל בצעד השני. ה-deploy הבא נעצר עם \"migrations are locked\", כי הקוד שמשחרר נמצא אחרי השורה שזרקה. מישהו צריך להתחבר ל-production ולמחוק את המנעול ביד." },
  learn: {
    en: `<p><code>await using</code> calls <code>DisposeAsync</code> when the block ends: after the last line, after a <code>return</code>, and after an exception. Several of them are released in the <b>opposite</b> order, so what was opened last is closed first.</p>
<pre>await using var folder = await TempFolder.CreateAsync(ct);      // released second
await using var file = File.Create(folder.Path + "/dump");       // released first
await WriteAsync(file, ct);                                      // may throw</pre>
<p>Anything can take part, if you wrap it in a small class:</p>
<pre>public sealed class TempFolder : IAsyncDisposable
{
    public static async Task&lt;TempFolder&gt; CreateAsync(CancellationToken ct) { ... }
    public ValueTask DisposeAsync() { ... }      // may be called twice: the second call does nothing
}</pre>
<p>Cleanup runs exactly when things went wrong, often because the <code>CancellationToken</code> was cancelled. If you pass that token to the cleanup, the cleanup is cancelled too. This is one of the few places where <code>CancellationToken.None</code> is right.</p>`,
    he: `<p>המילים <code>await using</code> קוראות ל-<code>DisposeAsync</code> כשהבלוק נגמר: אחרי השורה האחרונה, אחרי <code>return</code>, וגם אחרי חריגה. כשיש כמה כאלה הם משתחררים בסדר ה<b>הפוך</b>, כך שמה שנפתח אחרון נסגר ראשון.</p>
<pre>await using var folder = await TempFolder.CreateAsync(ct);      // released second
await using var file = File.Create(folder.Path + "/dump");       // released first
await WriteAsync(file, ct);                                      // may throw</pre>
<p>כל דבר יכול להשתתף, אם עוטפים אותו ב-class קטן:</p>
<pre>public sealed class TempFolder : IAsyncDisposable
{
    public static async Task&lt;TempFolder&gt; CreateAsync(CancellationToken ct) { ... }
    public ValueTask DisposeAsync() { ... }      // may be called twice: the second call does nothing
}</pre>
<p>הניקוי רץ בדיוק כשמשהו השתבש, והרבה פעמים בגלל שה-<code>CancellationToken</code> בוטל. אם תעביר את אותו token לניקוי, גם הניקוי יתבטל. זה אחד המקומות הבודדים שבהם נכון להעביר <code>CancellationToken.None</code>.</p>`
  },
  task: {
    en: `<p>Fix <code>Lease</code> and <code>Migration.RunAsync</code>. Keep the signatures.</p><ul><li><code>Lease.TakeAsync</code> takes the lock. If <code>TryLockAsync</code> gives false, somebody else has it: throw an <code>InvalidOperationException</code> with the lock name in the message, and don't unlock.</li><li>Disposing a <code>Lease</code> unlocks <b>once</b>, also if it is disposed twice, and also if the caller's token was cancelled meanwhile.</li><li><code>RunAsync</code> takes the lock <code>migrations</code>, begins a transaction, executes the steps in order, and commits.</li><li>On any failure or cancellation the exception reaches the caller, without a commit. Everything that was opened is released: first the transaction, then the lock. The same order holds after success.</li></ul>`,
    he: `<p>תקן את <code>Lease</code> ואת <code>Migration.RunAsync</code>. אל תשנה את החתימות.</p><ul><li>המתודה <code>Lease.TakeAsync</code> לוקחת את המנעול. אם <code>TryLockAsync</code> מחזירה false, מישהו אחר מחזיק בו: זרוק <code>InvalidOperationException</code> עם שם המנעול בהודעה, ואל תשחרר אותו.</li><li>כשעושים dispose ל-<code>Lease</code>, המנעול משתחרר <b>פעם אחת</b>, גם אם עושים dispose פעמיים, וגם אם ה-token של הקורא בוטל בינתיים.</li><li>המתודה <code>RunAsync</code> לוקחת את המנעול <code>migrations</code>, פותחת transaction, מריצה את הצעדים לפי הסדר ועושה commit.</li><li>בכל כישלון או ביטול החריגה מגיעה לקורא, בלי commit. כל מה שנפתח משתחרר: קודם ה-transaction ואחר כך המנעול. אותו סדר נשמר גם אחרי הצלחה.</li></ul>`
  },
  files: { "Migration.cs": `namespace Kata;

public interface IDatabase
{
    Task<bool> TryLockAsync(string name, CancellationToken ct);
    Task UnlockAsync(string name, CancellationToken ct);
    Task<ITransaction> BeginAsync(CancellationToken ct);
}

/// <summary>Disposing a transaction that was not committed rolls it back.</summary>
public interface ITransaction : IAsyncDisposable
{
    Task ExecuteAsync(string sql, CancellationToken ct);
    Task CommitAsync(CancellationToken ct);
}

/// <summary>Holds a lock until it is disposed.</summary>
public sealed class Lease(IDatabase db, string name, CancellationToken ct) : IAsyncDisposable
{
    public static async Task<Lease> TakeAsync(IDatabase db, string name, CancellationToken ct)
    {
        await db.TryLockAsync(name, ct);
        return new Lease(db, name, ct);
    }

    public async ValueTask DisposeAsync() => await db.UnlockAsync(name, ct);
}

public static class Migration
{
    public static async Task RunAsync(IDatabase db, IReadOnlyList<string> steps, CancellationToken ct)
    {
        var lease = await Lease.TakeAsync(db, "migrations", ct);
        var tx = await db.BeginAsync(ct);
        foreach (var sql in steps) await tx.ExecuteAsync(sql, ct);
        await tx.CommitAsync(ct);
        await lease.DisposeAsync();
        await tx.DisposeAsync();
    }
}
` },
  tests: { "MigrationTests.cs": `using Kata;

public class MigrationTests
{
    // Writes down every call. Like a real driver, each call fails when its token is already cancelled.
    class FakeDb : IDatabase, ITransaction
    {
        public List<string> Log = [];
        public bool LockedByAnother;
        public string? FailOn;
        public Action<string> OnCall = _ => { };

        async Task Call(string what, CancellationToken ct)
        {
            ct.ThrowIfCancellationRequested();
            await Task.Yield();
            Log.Add(what);
            OnCall(what);
            if (what == FailOn) throw new IOException(what + " failed");
        }
        public async Task<bool> TryLockAsync(string name, CancellationToken ct) { await Call("lock " + name, ct); return !LockedByAnother; }
        public Task UnlockAsync(string name, CancellationToken ct) => Call("unlock " + name, ct);
        public async Task<ITransaction> BeginAsync(CancellationToken ct) { await Call("begin", ct); return this; }
        public Task ExecuteAsync(string sql, CancellationToken ct) => Call(sql, ct);
        public Task CommitAsync(CancellationToken ct) => Call("commit", ct);
        public async ValueTask DisposeAsync() { await Task.Yield(); Log.Add("close transaction"); }
    }

    static readonly string[] Steps = ["add column", "copy data", "drop column"];
    static void Same(FakeDb db, params string[] expected) => Assert.Equal<IEnumerable<string>>(expected, db.Log);

    [Fact]
    public async Task Success()
    {
        var db = new FakeDb();
        await Migration.RunAsync(db, Steps, default);
        Same(db, "lock migrations", "begin", "add column", "copy data", "drop column", "commit", "close transaction", "unlock migrations");
    }

    [Fact]
    public async Task A_failed_step_releases_everything()
    {
        var db = new FakeDb { FailOn = "copy data" };
        var e = await Assert.ThrowsAsync<IOException>(() => Migration.RunAsync(db, Steps, default));
        Assert.Equal("copy data failed", e.Message);
        Same(db, "lock migrations", "begin", "add column", "copy data", "close transaction", "unlock migrations");
    }

    [Fact]
    public async Task No_transaction_still_unlocks()
    {
        var db = new FakeDb { FailOn = "begin" };
        await Assert.ThrowsAsync<IOException>(() => Migration.RunAsync(db, Steps, default));
        Same(db, "lock migrations", "begin", "unlock migrations");
    }

    [Fact]
    public async Task A_lock_of_somebody_else_is_left_alone()
    {
        var db = new FakeDb { LockedByAnother = true };
        var e = await Assert.ThrowsAsync<InvalidOperationException>(() => Migration.RunAsync(db, Steps, default));
        Assert.Contains("migrations", e.Message);
        Same(db, "lock migrations");
    }

    [Fact]
    public async Task Cancellation_also_unlocks()
    {
        using var cts = new CancellationTokenSource();
        var db = new FakeDb { OnCall = what => { if (what == "add column") cts.Cancel(); } };
        await Assert.ThrowsAnyAsync<OperationCanceledException>(() => Migration.RunAsync(db, Steps, cts.Token));
        Same(db, "lock migrations", "begin", "add column", "close transaction", "unlock migrations");
    }

    [Fact]
    public async Task A_lease_unlocks_once()
    {
        var db = new FakeDb();
        var lease = await Lease.TakeAsync(db, "reports", default);
        Same(db, "lock reports");
        await lease.DisposeAsync();
        await lease.DisposeAsync();
        Same(db, "lock reports", "unlock reports");
    }
}
` },
  solution: { "Migration.cs": `namespace Kata;

public interface IDatabase
{
    Task<bool> TryLockAsync(string name, CancellationToken ct);
    Task UnlockAsync(string name, CancellationToken ct);
    Task<ITransaction> BeginAsync(CancellationToken ct);
}

/// <summary>Disposing a transaction that was not committed rolls it back.</summary>
public interface ITransaction : IAsyncDisposable
{
    Task ExecuteAsync(string sql, CancellationToken ct);
    Task CommitAsync(CancellationToken ct);
}

/// <summary>Holds a lock until it is disposed.</summary>
public sealed class Lease : IAsyncDisposable
{
    readonly IDatabase db;
    readonly string name;
    int released;

    Lease(IDatabase db, string name) => (this.db, this.name) = (db, name);

    public static async Task<Lease> TakeAsync(IDatabase db, string name, CancellationToken ct)
    {
        if (!await db.TryLockAsync(name, ct)) throw new InvalidOperationException($"the lock {name} is held by somebody else");
        return new Lease(db, name);
    }

    public async ValueTask DisposeAsync()
    {
        if (Interlocked.Exchange(ref released, 1) == 1) return;
        await db.UnlockAsync(name, CancellationToken.None);
    }
}

public static class Migration
{
    public static async Task RunAsync(IDatabase db, IReadOnlyList<string> steps, CancellationToken ct)
    {
        await using var lease = await Lease.TakeAsync(db, "migrations", ct);
        await using var tx = await db.BeginAsync(ct);
        foreach (var sql in steps) await tx.ExecuteAsync(sql, ct);
        await tx.CommitAsync(ct);
    }
}
` },
  hints: [
    { en: `In <code>RunAsync</code> two words before each <code>var</code> are enough, and the last two lines go away. The order of release follows from the order of declaration.`, he: `בתוך <code>RunAsync</code> מספיק להוסיף שתי מילים לפני כל <code>var</code>, ושתי השורות האחרונות נעלמות. סדר השחרור נובע מסדר ההגדרה.` },
    { en: `The <code>Lease</code> must exist only when the lock was really taken, so check the result of <code>TryLockAsync</code> before you create it.`, he: `ה-<code>Lease</code> צריך להיווצר רק אם המנעול באמת נלקח, ולכן בדוק את התשובה של <code>TryLockAsync</code> לפני שאתה יוצר אותו.` },
    { en: `Keep a field that says "already released", and call <code>UnlockAsync(name, CancellationToken.None)</code>.`, he: `שמור שדה שאומר "כבר שוחרר", וקרא ל-<code>UnlockAsync(name, CancellationToken.None)</code>.` }
  ],
  after: {
    en: `<ul><li>An exception from <code>DisposeAsync</code> <b>replaces</b> the one that was on its way, and the real cause is lost. Inside cleanup, catch and log.</li><li><code>CancellationToken.None</code> can wait for ever on a dead network. In production give the cleanup its own short limit: <code>new CancellationTokenSource(TimeSpan.FromSeconds(5))</code>.</li><li>No code runs after SIGKILL or a power failure. A lock in a table needs an expiry time. A PostgreSQL advisory lock of the session goes away by itself when the connection dies.</li><li>With several replicas, don't run migrations when the app starts. A separate job in the pipeline runs once and fails where you can see it.</li></ul>`,
    he: `<ul><li>חריגה מתוך <code>DisposeAsync</code> <b>מחליפה</b> את החריגה שכבר הייתה בדרך, והסיבה האמיתית נעלמת. בתוך קוד ניקוי, תפוס ורשום ללוג.</li><li>עם <code>CancellationToken.None</code> אפשר לחכות לנצח לרשת מתה. ב-production תן לניקוי הגבלה קצרה משלו: <code>new CancellationTokenSource(TimeSpan.FromSeconds(5))</code>.</li><li>שום קוד לא רץ אחרי SIGKILL או הפסקת חשמל. מנעול בטבלה צריך זמן תפוגה. לעומת זאת, advisory lock של session ב-PostgreSQL נעלם מעצמו כשהחיבור מת.</li><li>כשיש כמה replicas, אל תריץ migrations בעליית האפליקציה. עדיף job נפרד ב-pipeline: הוא רץ פעם אחת, ונכשל במקום שבו רואים אותו.</li></ul>`
  }
},
{
  id: "cs-auth-handler", track: "csharp", level: 2, kind: "write", minutes: 20, lessons: ["lang-csharp-hands-on"],
  title: { en: "A DelegatingHandler that renews an expired token", he: "DelegatingHandler שמחדש token שפג" },
  why: { en: "Twenty places in the code add the Authorization header, and three of them forgot what to do when the token expires. Every hour some requests fail with 401 and work again after a refresh of the page.", he: "עשרים מקומות בקוד מוסיפים את ה-header של Authorization, ושלושה מהם שכחו מה עושים כשה-token פג. פעם בשעה חלק מהבקשות נכשלות עם 401, ועובדות שוב אחרי רענון של הדף." },
  learn: {
    en: `<p><code>HttpClient</code> sends a request through a chain of handlers. The last one talks to the network, and a <code>DelegatingHandler</code> can work before and after it. All callers get the behaviour, and none of them knows about it:</p>
<pre>public class TimingHandler(ILog log) : DelegatingHandler
{
    protected override async Task&lt;HttpResponseMessage&gt; SendAsync(HttpRequestMessage request, CancellationToken ct)
    {
        var start = Stopwatch.GetTimestamp();
        request.Headers.TryAddWithoutValidation("X-Client", "backoffice");   // before
        var response = await base.SendAsync(request, ct);                    // the rest of the chain
        log.Write(request.RequestUri, Stopwatch.GetElapsedTime(start));      // after
        return response;
    }
}
var client = new HttpClient(new TimingHandler(log) { InnerHandler = new SocketsHttpHandler() });</pre>
<p>For a test, put a fake handler at the end of the chain. No server and no mock library is needed.</p>
<p>A response holds a connection until it is read to the end or disposed. If you throw one away, <b>dispose it</b>.</p>`,
    he: `<p>ה-<code>HttpClient</code> שולח בקשה דרך שרשרת של handlers. האחרון מדבר עם הרשת, ו-<code>DelegatingHandler</code> יכול לעבוד לפניו ואחריו. כל הקוראים מקבלים את ההתנהגות, ואף אחד מהם לא יודע עליה:</p>
<pre>public class TimingHandler(ILog log) : DelegatingHandler
{
    protected override async Task&lt;HttpResponseMessage&gt; SendAsync(HttpRequestMessage request, CancellationToken ct)
    {
        var start = Stopwatch.GetTimestamp();
        request.Headers.TryAddWithoutValidation("X-Client", "backoffice");   // before
        var response = await base.SendAsync(request, ct);                    // the rest of the chain
        log.Write(request.RequestUri, Stopwatch.GetElapsedTime(start));      // after
        return response;
    }
}
var client = new HttpClient(new TimingHandler(log) { InnerHandler = new SocketsHttpHandler() });</pre>
<p>בבדיקה שמים handler מזויף בסוף השרשרת. לא צריך שרת ולא ספריית mock.</p>
<p>תשובה מחזיקה חיבור עד שקוראים אותה עד הסוף או עושים לה dispose. אם אתה זורק תשובה, <b>עשה לה dispose</b>.</p>`
  },
  task: {
    en: `<p>Write <code>AuthHandler.SendAsync</code>:</p><ul><li>Sends <code>Authorization: Bearer &lt;token&gt;</code> with the token from <code>GetAsync(false, ...)</code>.</li><li>On a 401: asks for a new token with <code>GetAsync(true, ...)</code> and sends the same request again, <b>once</b>, with the same method, URL and body. The second answer goes to the caller, also if it is a 401 again.</li><li>The first response is disposed when a second request is sent.</li><li>Any other status goes straight to the caller, after one request.</li><li>Every request has an <code>X-Request-Id</code> header. If the caller didn't set one, the handler makes one. The second attempt has the same id.</li><li>The <code>CancellationToken</code> reaches the token source and the inner handler.</li></ul>`,
    he: `<p>כתוב את <code>AuthHandler.SendAsync</code>:</p><ul><li>שולחת <code>Authorization: Bearer &lt;token&gt;</code> עם ה-token מ-<code>GetAsync(false, ...)</code>.</li><li>כשחוזר 401: מבקשת token חדש עם <code>GetAsync(true, ...)</code> ושולחת שוב את אותה בקשה, <b>פעם אחת</b>, עם אותם method, URL ו-body. התשובה השנייה עוברת לקורא, גם אם היא שוב 401.</li><li>עושים dispose לתשובה הראשונה כששולחים בקשה שנייה.</li><li>כל סטטוס אחר עובר ישר לקורא, אחרי בקשה אחת.</li><li>לכל בקשה יש header בשם <code>X-Request-Id</code>. אם הקורא לא קבע אותו, ה-handler יוצר אחד. לניסיון השני יש אותו מזהה.</li><li>ה-<code>CancellationToken</code> מגיע גם למקור ה-tokens וגם ל-handler הפנימי.</li></ul>`
  },
  files: { "AuthHandler.cs": `namespace Kata;

public interface ITokenSource
{
    /// <summary>Returns the cached token, or gets a new one from the identity provider.</summary>
    ValueTask<string> GetAsync(bool forceRefresh, CancellationToken ct);
}

public class AuthHandler(ITokenSource tokens) : DelegatingHandler
{
    protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken ct)
    {
        await tokens.GetAsync(true, ct);
        return await base.SendAsync(request, ct);
    }
}
` },
  tests: { "AuthHandlerTests.cs": `using System.Net;
using Kata;

public class AuthHandlerTests
{
    class Tokens : ITokenSource
    {
        int version = 1;
        public List<bool> Calls = [];
        public async ValueTask<string> GetAsync(bool forceRefresh, CancellationToken ct)
        {
            Calls.Add(forceRefresh);
            await Task.Yield();
            ct.ThrowIfCancellationRequested();
            if (forceRefresh) version++;
            return "token-" + version;
        }
    }

    class TrackedContent(string text) : StringContent(text)
    {
        public bool Disposed;
        protected override void Dispose(bool disposing) { Disposed = true; base.Dispose(disposing); }
    }

    // The end of the chain: remembers what arrives and gives the prepared answers.
    class Server(params HttpStatusCode[] answers) : HttpMessageHandler
    {
        public List<string> Seen = [];
        public List<string> Ids = [];
        public List<TrackedContent> Bodies = [];
        public bool Hang;
        protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage r, CancellationToken ct)
        {
            if (Hang) await Task.Delay(Timeout.Infinite, ct);
            var body = r.Content is null ? "" : " " + await r.Content.ReadAsStringAsync(ct);
            Seen.Add($"{r.Method} {r.RequestUri!.PathAndQuery} {r.Headers.Authorization}{body}");
            Ids.Add(r.Headers.TryGetValues("X-Request-Id", out var v) ? string.Join("|", v) : "(none)");
            Bodies.Add(new TrackedContent("answer " + Seen.Count));
            return new(answers[Math.Min(Seen.Count, answers.Length) - 1]) { Content = Bodies[^1] };
        }
    }

    static HttpClient Client(Tokens tokens, Server server) =>
        new(new AuthHandler(tokens) { InnerHandler = server }) { BaseAddress = new("https://api.example.com") };

    [Fact]
    public async Task A_good_token_needs_one_request()
    {
        var (tokens, server) = (new Tokens(), new Server(HttpStatusCode.OK));
        var r = await Client(tokens, server).GetAsync("/orders?page=2");
        Assert.Equal<IEnumerable<string>>(["GET /orders?page=2 Bearer token-1"], server.Seen);
        Assert.Equal<IEnumerable<bool>>([false], tokens.Calls);
        Assert.Equal("answer 1", await r.Content.ReadAsStringAsync());
    }

    [Fact]
    public async Task A_401_is_repeated_with_a_new_token_and_the_same_body()
    {
        var (tokens, server) = (new Tokens(), new Server(HttpStatusCode.Unauthorized, HttpStatusCode.Created));
        var r = await Client(tokens, server).PostAsync("/orders", new StringContent("two apples"));
        Assert.Equal<IEnumerable<string>>(["POST /orders Bearer token-1 two apples", "POST /orders Bearer token-2 two apples"], server.Seen);
        Assert.Equal(HttpStatusCode.Created, r.StatusCode);
        Assert.Equal("answer 2", await r.Content.ReadAsStringAsync());
        Assert.True(server.Bodies[0].Disposed, "the first response was not disposed: its connection stays busy");
    }

    [Fact]
    public async Task A_second_401_goes_to_the_caller()
    {
        var (tokens, server) = (new Tokens(), new Server(HttpStatusCode.Unauthorized));
        var r = await Client(tokens, server).GetAsync("/admin");
        Assert.Equal(HttpStatusCode.Unauthorized, r.StatusCode);
        Assert.Equal(2, server.Seen.Count);
        Assert.Equal("answer 2", await r.Content.ReadAsStringAsync());
    }

    [Fact]
    public async Task Other_errors_are_not_repeated()
    {
        foreach (var status in new[] { HttpStatusCode.Forbidden, HttpStatusCode.InternalServerError })
        {
            var (tokens, server) = (new Tokens(), new Server(status));
            Assert.Equal(status, (await Client(tokens, server).GetAsync("/orders")).StatusCode);
            Assert.Equal(1, server.Seen.Count);
        }
    }

    [Fact]
    public async Task Both_attempts_have_one_request_id()
    {
        var server = new Server(HttpStatusCode.Unauthorized, HttpStatusCode.OK);
        var client = Client(new Tokens(), server);
        await client.GetAsync("/orders");
        Assert.True(server.Ids[0] is not ("(none)" or ""), "the first request has no X-Request-Id");
        Assert.Equal(server.Ids[0], server.Ids[1]);

        await client.GetAsync("/orders");
        Assert.NotEqual(server.Ids[0], server.Ids[2]);

        var own = new HttpRequestMessage(HttpMethod.Get, "/orders");
        own.Headers.Add("X-Request-Id", "from-the-caller");
        await client.SendAsync(own);
        Assert.Equal("from-the-caller", server.Ids[^1]);
    }

    [Fact]
    public async Task Cancellation_reaches_the_inner_handler()
    {
        using var cts = new CancellationTokenSource(20);
        var call = Client(new Tokens(), new Server(HttpStatusCode.OK) { Hang = true }).GetAsync("/slow", cts.Token);
        await Assert.ThrowsAnyAsync<OperationCanceledException>(() => call.WaitAsync(TimeSpan.FromSeconds(1)));
    }
}
` },
  solution: { "AuthHandler.cs": `using System.Net;
using System.Net.Http.Headers;

namespace Kata;

public interface ITokenSource
{
    /// <summary>Returns the cached token, or gets a new one from the identity provider.</summary>
    ValueTask<string> GetAsync(bool forceRefresh, CancellationToken ct);
}

public class AuthHandler(ITokenSource tokens) : DelegatingHandler
{
    protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken ct)
    {
        if (!request.Headers.Contains("X-Request-Id")) request.Headers.Add("X-Request-Id", Guid.NewGuid().ToString("N"));

        var response = await SendWithTokenAsync(request, forceRefresh: false, ct);
        if (response.StatusCode != HttpStatusCode.Unauthorized) return response;

        response.Dispose();
        return await SendWithTokenAsync(request, forceRefresh: true, ct);
    }

    async Task<HttpResponseMessage> SendWithTokenAsync(HttpRequestMessage request, bool forceRefresh, CancellationToken ct)
    {
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", await tokens.GetAsync(forceRefresh, ct));
        return await base.SendAsync(request, ct);
    }
}
` },
  hints: [
    { en: `Set the header with <code>request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token)</code>. An assignment replaces the old value, so it also works for the second attempt.`, he: `קבע את ה-header עם <code>request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token)</code>. השמה מחליפה את הערך הישן, ולכן היא עובדת גם בניסיון השני.` },
    { en: `A small private method "get a token, set the header, call <code>base.SendAsync</code>" is used twice. Inside a handler the same request object may be sent again.`, he: `מתודה פרטית קטנה "קבל token, קבע את ה-header, קרא ל-<code>base.SendAsync</code>" משמשת פעמיים. בתוך handler מותר לשלוח שוב את אותו אובייקט בקשה.` },
    { en: `Add the id <b>before</b> the first attempt, and only if <code>request.Headers.Contains("X-Request-Id")</code> is false.`, he: `הוסף את המזהה <b>לפני</b> הניסיון הראשון, ורק אם <code>request.Headers.Contains("X-Request-Id")</code> מחזירה false.` }
  ],
  after: {
    en: `<ul><li>Sending the body again works for content in memory. A <code>StreamContent</code> over a stream that can't seek was used up by the first attempt. Buffer small bodies, and don't repeat big uploads.</li><li>A 401 says that the server refused the request before doing it, so repeating a POST is safe. After a timeout or a 500 you don't know that: there you need an idempotency key.</li><li>When a token expires, all running requests get a 401 together. The token source should join them into one refresh. The kata "cs-async-cache" builds that.</li><li>With <code>IHttpClientFactory</code> register the handler as transient and add it with <code>AddHttpMessageHandler</code>. The factory keeps a chain for about 2 minutes, so don't store data of one user in it.</li></ul>`,
    he: `<ul><li>שליחה חוזרת של ה-body עובדת כשהתוכן בזיכרון. תוכן מסוג <code>StreamContent</code> מעל stream שאי אפשר לחזור בו להתחלה כבר נגמר בניסיון הראשון. החזק גופים קטנים בזיכרון, ואל תשלח שוב העלאות גדולות.</li><li>תשובת 401 אומרת שהשרת דחה את הבקשה לפני שביצע אותה, ולכן בטוח לחזור על POST. אחרי timeout או 500 אתה לא יודע את זה: שם צריך idempotency key.</li><li>כש-token פג, כל הבקשות שרצות מקבלות 401 יחד. מקור ה-tokens צריך לאחד אותן לרענון אחד. ה-kata בשם cs-async-cache בונה בדיוק את זה.</li><li>עם <code>IHttpClientFactory</code> רשום את ה-handler כ-transient והוסף אותו עם <code>AddHttpMessageHandler</code>. ה-factory מחזיק שרשרת בערך 2 דקות, ולכן אל תשמור בה נתונים של משתמש אחד.</li></ul>`
  }
},
{
  id: "cs-async-paging", track: "csharp", level: 3, kind: "write", minutes: 25, lessons: ["lang-csharp-hands-on"],
  title: { en: "Page through an API, one page ahead", he: "לעבור על דפים של API, דף אחד קדימה" },
  why: { en: "A cleanup job lists 200,000 objects through a paged API. It loads all of them into one list before it deletes the first, and it needs half an hour because it waits for every page and then for every batch of work.", he: "job של ניקוי עובר על 200,000 אובייקטים דרך API עם דפים. הוא טוען את כולם לרשימה אחת לפני שהוא מוחק את הראשון, ולוקח לו חצי שעה, כי הוא מחכה לכל דף ואז לכל מנה של עבודה." },
  learn: {
    en: `<p>A method that returns <code>IAsyncEnumerable&lt;T&gt;</code> may use both <code>await</code> and <code>yield return</code>. It runs only while somebody asks for the next item, and its <code>finally</code> runs also when the reader leaves early with <code>break</code>.</p>
<pre>static async IAsyncEnumerable&lt;string&gt; TailAsync(string path, [EnumeratorCancellation] CancellationToken ct = default)
{
    using var reader = File.OpenText(path);
    try
    {
        while (await reader.ReadLineAsync(ct) is { } line) yield return line;
    }
    finally { Console.WriteLine("closed"); }     // end, exception or break
}
await foreach (var l in TailAsync("app.log").WithCancellation(ct)) ...</pre>
<p><code>[EnumeratorCancellation]</code> connects the parameter to <code>WithCancellation</code>. Without it that token is silently ignored.</p>
<p>A call that you start and don't await yet is a running task. When you leave, you still own it: cancel it and await it, or it goes on without anybody who sees its error. C# doesn't allow <code>yield return</code> inside a <code>try</code> that has a <code>catch</code>. With only a <code>finally</code> it is fine.</p>`,
    he: `<p>מתודה שמחזירה <code>IAsyncEnumerable&lt;T&gt;</code> יכולה להשתמש גם ב-<code>await</code> וגם ב-<code>yield return</code>. היא רצה רק כשמישהו מבקש את הפריט הבא, וה-<code>finally</code> שלה רץ גם כשהקורא עוזב באמצע עם <code>break</code>.</p>
<pre>static async IAsyncEnumerable&lt;string&gt; TailAsync(string path, [EnumeratorCancellation] CancellationToken ct = default)
{
    using var reader = File.OpenText(path);
    try
    {
        while (await reader.ReadLineAsync(ct) is { } line) yield return line;
    }
    finally { Console.WriteLine("closed"); }     // end, exception or break
}
await foreach (var l in TailAsync("app.log").WithCancellation(ct)) ...</pre>
<p>ה-attribute <code>[EnumeratorCancellation]</code> מחבר את הפרמטר ל-<code>WithCancellation</code>. בלעדיו מתעלמים מה-token הזה בשקט.</p>
<p>קריאה שהתחלת ועוד לא עשית לה await היא Task שרץ. כשאתה עוזב, הוא עדיין שלך: בטל אותו ועשה לו await, אחרת הוא ממשיך בלי שמישהו רואה את השגיאה שלו. ב-C# אסור <code>yield return</code> בתוך <code>try</code> שיש לו <code>catch</code>. עם <code>finally</code> בלבד זה מותר.</p>`
  },
  task: {
    en: `<p>Write <code>Paging.ListAsync</code>. <code>fetch</code> takes the token of a page (null for the first) and returns the items and the token of the next page (null after the last).</p><ul><li>It yields all the items of all the pages in order. A page without items is not the end.</li><li>Nothing is fetched before the enumeration starts.</li><li><b>One page ahead</b>: when a page has arrived, the next one is requested before the items of this page are handed out. Never more than one <code>fetch</code> runs at a time, and never more than one page is ahead.</li><li>If <code>fetch</code> fails, the caller first gets all the items of the pages before it, and then the exception.</li><li>The token of <code>WithCancellation</code> reaches <code>fetch</code>. After it is cancelled, the next step of the enumeration throws <code>OperationCanceledException</code>, also in the middle of a page.</li><li>If the caller stops early, the <code>fetch</code> that is still running is cancelled and awaited before the <code>await foreach</code> ends. An error of that <code>fetch</code> is ignored.</li></ul>`,
    he: `<p>כתוב את <code>Paging.ListAsync</code>. הפונקציה <code>fetch</code> מקבלת token של דף (null לדף הראשון) ומחזירה את הפריטים ואת ה-token של הדף הבא (null אחרי האחרון).</p><ul><li>היא מחזירה את כל הפריטים של כל הדפים לפי הסדר. דף בלי פריטים הוא לא הסוף.</li><li>כלום לא נטען לפני שהמעבר מתחיל.</li><li><b>דף אחד קדימה</b>: כשדף הגיע, מבקשים את הבא עוד לפני שמחלקים את הפריטים של הדף הזה. אף פעם לא רצה יותר מ-<code>fetch</code> אחת בכל רגע, ואף פעם לא מקדימים ביותר מדף אחד.</li><li>אם <code>fetch</code> נכשלת, הקורא מקבל קודם את כל הפריטים של הדפים שלפניה, ורק אז את החריגה.</li><li>ה-token של <code>WithCancellation</code> מגיע ל-<code>fetch</code>. אחרי שהוא בוטל, הצעד הבא במעבר זורק <code>OperationCanceledException</code>, גם באמצע דף.</li><li>אם הקורא עוצר מוקדם, ה-<code>fetch</code> שעוד רצה מתבטלת, ומחכים לה לפני שה-<code>await foreach</code> מסתיים. מתעלמים משגיאה של אותה <code>fetch</code>.</li></ul>`
  },
  files: { "Paging.cs": `namespace Kata;

public record Page<T>(IReadOnlyList<T> Items, string? Next);

public static class Paging
{
    public static async IAsyncEnumerable<T> ListAsync<T>(Func<string?, CancellationToken, Task<Page<T>>> fetch)
    {
        var all = new List<T>();
        string? token = null;
        do
        {
            var page = await fetch(token, CancellationToken.None);
            all.AddRange(page.Items);
            token = page.Next;
        } while (token != null);
        foreach (var item in all) yield return item;
    }
}
` },
  tests: { "PagingTests.cs": `using Kata;

public class PagingTests
{
    // Pages "0", "1", ... Each fetch hangs until the test releases that page. The log shows the order of events.
    class Api(params int[][] pages)
    {
        public List<string> Log = [];
        public int Running, Peak;
        public int? FailOn;
        readonly TaskCompletionSource[] gates = [.. pages.Select(_ => new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously))];

        public Api Release(params int[] which) { foreach (var i in which) gates[i].TrySetResult(); return this; }
        public Api ReleaseAll() => Release([.. Enumerable.Range(0, pages.Length)]);

        public async Task<Page<int>> Fetch(string? token, CancellationToken ct)
        {
            int i = token is null ? 0 : int.Parse(token);
            Log.Add("fetch " + i);
            Peak = Math.Max(Peak, ++Running);
            try
            {
                await gates[i].Task.WaitAsync(ct);
                if (FailOn == i) throw new HttpRequestException("page " + i + ": 502");
                return new(pages[i], i + 1 < pages.Length ? (i + 1).ToString() : null);
            }
            catch (OperationCanceledException)
            {
                await Task.Delay(20, CancellationToken.None); // it takes a moment to end
                Log.Add("cancelled " + i);
                throw;
            }
            finally { Running--; }
        }
    }

    static Task Settle() => Task.Delay(10);

    [Fact]
    public async Task All_items_in_order()
    {
        var api = new Api([1, 2], [], [3], [4, 5]).ReleaseAll();
        var got = new List<int>();
        await foreach (var x in Paging.ListAsync<int>(api.Fetch)) got.Add(x);
        Assert.Equal<IEnumerable<int>>([1, 2, 3, 4, 5], got);
        Assert.Equal<IEnumerable<string>>(["fetch 0", "fetch 1", "fetch 2", "fetch 3"], api.Log);
        Assert.Equal(1, api.Peak);
    }

    [Fact]
    public async Task Exactly_one_page_ahead()
    {
        var api = new Api([1, 2], [3, 4], [5], [6]).ReleaseAll();
        var list = Paging.ListAsync<int>(api.Fetch);
        await Settle();
        Assert.Empty(api.Log);
        var fetchedWhenSeen = new List<string>();
        await foreach (var x in list)
        {
            await Settle(); // slow work with the item
            fetchedWhenSeen.Add($"{x}:{api.Log.Count}");
        }
        Assert.Equal<IEnumerable<string>>(["1:2", "2:2", "3:3", "4:3", "5:4", "6:4"], fetchedWhenSeen);
    }

    [Fact]
    public async Task An_error_comes_after_the_items_before_it()
    {
        var api = new Api([1, 2], [3], [4]) { FailOn = 2 }.ReleaseAll();
        var got = new List<int>();
        var e = await Assert.ThrowsAsync<HttpRequestException>(async () =>
        {
            await foreach (var x in Paging.ListAsync<int>(api.Fetch)) { got.Add(x); await Settle(); }
        });
        Assert.Equal("page 2: 502", e.Message);
        Assert.Equal<IEnumerable<int>>([1, 2, 3], got);
    }

    [Fact]
    public async Task Leaving_early_ends_the_running_fetch()
    {
        var api = new Api([1, 2], [3]).Release(0);
        async Task ReadOne() { await foreach (var x in Paging.ListAsync<int>(api.Fetch)) break; }
        await ReadOne().WaitAsync(TimeSpan.FromSeconds(1));
        Assert.Equal<IEnumerable<string>>(["fetch 0", "fetch 1", "cancelled 1"], api.Log);
        Assert.Equal(0, api.Running);
    }

    [Fact]
    public async Task Leaving_early_ignores_a_failed_page()
    {
        var api = new Api([1, 2], [3]) { FailOn = 1 }.ReleaseAll();
        await foreach (var x in Paging.ListAsync<int>(api.Fetch)) { await Settle(); break; }
        Assert.Equal(2, api.Log.Count);
    }

    [Fact]
    public async Task Cancellation_reaches_fetch()
    {
        using var cts = new CancellationTokenSource(10);
        var api = new Api([1], [2]).Release(0);
        async Task ReadAll() { await foreach (var x in Paging.ListAsync<int>(api.Fetch).WithCancellation(cts.Token)) { } }
        await Assert.ThrowsAnyAsync<OperationCanceledException>(() => ReadAll().WaitAsync(TimeSpan.FromSeconds(1)));
        Assert.Equal("cancelled 1", api.Log[^1]);
    }

    [Fact]
    public async Task Cancellation_works_in_the_middle_of_a_page()
    {
        using var cts = new CancellationTokenSource();
        var api = new Api([1, 2, 3]).ReleaseAll();
        var got = new List<int>();
        await Assert.ThrowsAnyAsync<OperationCanceledException>(async () =>
        {
            await foreach (var x in Paging.ListAsync<int>(api.Fetch).WithCancellation(cts.Token)) { got.Add(x); if (x == 2) cts.Cancel(); }
        });
        Assert.Equal<IEnumerable<int>>([1, 2], got);
    }
}
` },
  solution: { "Paging.cs": `using System.Runtime.CompilerServices;

namespace Kata;

public record Page<T>(IReadOnlyList<T> Items, string? Next);

public static class Paging
{
    public static async IAsyncEnumerable<T> ListAsync<T>(Func<string?, CancellationToken, Task<Page<T>>> fetch, [EnumeratorCancellation] CancellationToken ct = default)
    {
        using var stop = CancellationTokenSource.CreateLinkedTokenSource(ct);
        Task<Page<T>>? next = fetch(null, stop.Token);
        try
        {
            while (next is not null)
            {
                var page = await next;
                next = page.Next is null ? null : fetch(page.Next, stop.Token);
                foreach (var item in page.Items)
                {
                    ct.ThrowIfCancellationRequested();
                    yield return item;
                }
            }
        }
        finally
        {
            if (next is not null) // the caller left, or something failed
            {
                stop.Cancel();
                await next.ContinueWith(_ => { }, CancellationToken.None, TaskContinuationOptions.ExecuteSynchronously, TaskScheduler.Default);
            }
        }
    }
}
` },
  hints: [
    { en: `Keep one variable: the <code>Task</code> of the next page. Await it, start the following one right away, and only then hand out the items.`, he: `החזק משתנה אחד: ה-<code>Task</code> של הדף הבא. עשה לו await, התחל מיד את הדף שאחריו, ורק אז חלק את הפריטים.` },
    { en: `Add the parameter <code>[EnumeratorCancellation] CancellationToken ct = default</code>, and make a linked source from it. <code>fetch</code> gets the linked token, so you can stop it when either side wants to.`, he: `הוסף את הפרמטר <code>[EnumeratorCancellation] CancellationToken ct = default</code>, וצור ממנו מקור מקושר עם <code>CreateLinkedTokenSource</code>. הפונקציה <code>fetch</code> מקבלת את ה-token המקושר, וכך אפשר לעצור אותה משני הצדדים.` },
    { en: `In <code>finally</code>: if a task is still there, cancel the linked source and await the task in its own <code>try { await next; } catch { }</code>. That try has no <code>yield</code> in it, so the catch is allowed.`, he: `בתוך <code>finally</code>: אם נשאר Task, בטל את המקור המקושר ועשה לו await בתוך <code>try { await next; } catch { }</code> משלו. אין <code>yield</code> בתוך ה-try הזה, ולכן ה-catch מותר.` }
  ],
  after: {
    en: `<ul><li>The total time falls from "fetch + work" to roughly the larger of the two. Two or more pages ahead need a bounded <code>Channel</code>, and only help when the speed changes a lot from page to page.</li><li>Page tokens expire at some providers. If your work on one page takes many minutes, the next request can fail, so keep the work per item short or put the items into a queue.</li><li>Offset paging (<code>?page=7</code>) skips rows when others are deleted meanwhile, and a cleanup job deletes. Page by a cursor or by the last key.</li><li><code>ConfigureAwait(false)</code> works on streams too: <code>await foreach (var x in list.ConfigureAwait(false))</code>. Add it in libraries, it isn't needed in ASP.NET Core.</li></ul>`,
    he: `<ul><li>הזמן הכולל יורד מ"טעינה + עבודה" לערך הגדול מבין השניים, בערך. הקדמה של שני דפים ויותר דורשת <code>Channel</code> מוגבל, ועוזרת רק כשהמהירות משתנה הרבה מדף לדף.</li><li>אצל חלק מהספקים tokens של דפים פגים. אם העבודה על דף אחד לוקחת הרבה דקות, הבקשה הבאה יכולה להיכשל. לכן שמור על עבודה קצרה לכל פריט, או הכנס את הפריטים לתור.</li><li>מעבר לפי מספר דף (<code>?page=7</code>) מדלג על שורות כשאחרות נמחקות בינתיים, ו-job של ניקוי מוחק. עבור לפי cursor או לפי המפתח האחרון.</li><li>המתודה <code>ConfigureAwait(false)</code> עובדת גם על זרמים: <code>await foreach (var x in list.ConfigureAwait(false))</code>. הוסף אותה בספריות. ב-ASP.NET Core לא צריך אותה.</li></ul>`
  }
},
{
  id: "cs-channel-shipper", track: "csharp", level: 3, kind: "write", minutes: 30, lessons: ["lang-csharp-hands-on"],
  title: { en: "A log shipper with a bounded Channel and a clean stop", he: "שליחת לוגים עם Channel מוגבל ועצירה נקייה" },
  why: { en: "Every log line makes one HTTP call, so logging slows the requests down. The first fix, an endless list in memory, kills the pod when the log server is slow. And the most interesting lines, the ones just before the shutdown, never arrive.", he: "כל שורת לוג עושה קריאת HTTP אחת, ולכן הלוגים מאטים את הבקשות. התיקון הראשון, רשימה בלי גבול בזיכרון, מפיל את ה-Pod כששרת הלוגים איטי. והשורות הכי מעניינות, אלה שרגע לפני הסגירה, אף פעם לא מגיעות." },
  learn: {
    en: `<p>A <code>Channel&lt;T&gt;</code> is an async queue between producers and a consumer. A bounded one makes a fast producer wait, and that is the point: the pressure goes back to the source and not into the memory.</p>
<pre>var ch = Channel.CreateBounded&lt;Photo&gt;(100);

await ch.Writer.WriteAsync(photo, ct);          // waits while 100 are inside
ch.Writer.Complete();                           // no more writes, also for writers that wait now:
                                                // they get a ChannelClosedException
while (await ch.Reader.WaitToReadAsync())       // false = completed AND empty
    while (ch.Reader.TryRead(out var p))        // takes what is there, never waits
        Resize(p);</pre>
<p>Complete, then wait for the consumer: that is a drain. The channel keeps what it holds until somebody reads it.</p>
<p>The consumer is a task that you start and <b>keep</b>. If nobody awaits it, an exception in it stops the work silently. <code>task.WaitAsync(ct)</code> stops <i>your waiting</i> when <code>ct</code> ends. The task itself goes on.</p>`,
    he: `<p>הסוג <code>Channel&lt;T&gt;</code> הוא תור async בין יצרנים לצרכן. כשהוא מוגבל, יצרן מהיר מחכה, וזה כל הרעיון: הלחץ חוזר למקור ולא מצטבר בזיכרון.</p>
<pre>var ch = Channel.CreateBounded&lt;Photo&gt;(100);

await ch.Writer.WriteAsync(photo, ct);          // waits while 100 are inside
ch.Writer.Complete();                           // no more writes, also for writers that wait now:
                                                // they get a ChannelClosedException
while (await ch.Reader.WaitToReadAsync())       // false = completed AND empty
    while (ch.Reader.TryRead(out var p))        // takes what is there, never waits
        Resize(p);</pre>
<p>קודם Complete ואז לחכות לצרכן: זה drain. ה-Channel שומר את מה שיש בו עד שמישהו קורא אותו.</p>
<p>הצרכן הוא Task שאתה מפעיל ו<b>שומר</b>. אם אף אחד לא עושה לו await, חריגה בתוכו עוצרת את העבודה בשקט. הקריאה <code>task.WaitAsync(ct)</code> מפסיקה את <i>ההמתנה שלך</i> כש-<code>ct</code> מסתיים. ה-Task עצמו ממשיך.</p>`
  },
  task: {
    en: `<p>Write <code>LogShipper</code>. One background loop calls <code>send</code>, one call at a time, with the lines in the order they came.</p><ul><li>A batch has the lines that are waiting right now, 1 to <code>batchSize</code>. It never waits to fill up. Every call gets its own list.</li><li>At most <code>capacity</code> lines wait in memory, besides the batch that is being sent. When they are full, <code>EnqueueAsync</code> waits. It throws <code>OperationCanceledException</code> if its token ends first.</li><li>If <code>send</code> throws, that batch is lost: add its size to <code>Dropped</code> and go on with the next one.</li><li><code>StopAsync</code> stops accepting: <code>EnqueueAsync</code> throws <code>InvalidOperationException</code> (or a subclass, such as <code>ChannelClosedException</code>), also for callers that were already waiting. Then it sends everything that is left, and completes.</li><li>If the token of <code>StopAsync</code> ends first: the token that the running <code>send</code> got is cancelled, no further batch is sent, all the lines that were not sent count in <code>Dropped</code>, and <code>StopAsync</code> throws <code>OperationCanceledException</code> after the loop has ended.</li><li><code>DisposeAsync</code> is a stop without a limit. Stopping twice is fine.</li></ul>`,
    he: `<p>כתוב את <code>LogShipper</code>. לולאה אחת ברקע קוראת ל-<code>send</code>, קריאה אחת בכל פעם, עם השורות לפי סדר ההגעה.</p><ul><li>ב-batch יש את השורות שמחכות עכשיו, בין 1 ל-<code>batchSize</code>. הוא אף פעם לא מחכה להתמלא. כל קריאה מקבלת רשימה משלה.</li><li>לכל היותר <code>capacity</code> שורות מחכות בזיכרון, מלבד ה-batch שנשלח כרגע. כשהמקום מלא, <code>EnqueueAsync</code> מחכה. היא זורקת <code>OperationCanceledException</code> אם ה-token שלה מסתיים קודם.</li><li>אם <code>send</code> זורקת חריגה, ה-batch הזה אבד: הוסף את הגודל שלו ל-<code>Dropped</code> והמשך לבא אחריו.</li><li>המתודה <code>StopAsync</code> מפסיקה לקבל: <code>EnqueueAsync</code> זורקת <code>InvalidOperationException</code> (או סוג שיורש ממנו, כמו <code>ChannelClosedException</code>), גם לקוראים שכבר חיכו. אחר כך היא שולחת את כל מה שנשאר, ומסתיימת.</li><li>אם ה-token של <code>StopAsync</code> מסתיים קודם: ה-token שקיבלה ה-<code>send</code> הפעילה מתבטל, לא נשלח עוד batch, כל השורות שלא נשלחו נספרות ב-<code>Dropped</code>, ו-<code>StopAsync</code> זורקת <code>OperationCanceledException</code> אחרי שהלולאה הסתיימה.</li><li>המתודה <code>DisposeAsync</code> היא עצירה בלי הגבלה. מותר לעצור פעמיים.</li></ul>`
  },
  files: { "LogShipper.cs": `using System.Threading.Channels;

namespace Kata;

/// <summary>Sends log lines in the background. send must end soon after its token is cancelled.</summary>
public sealed class LogShipper : IAsyncDisposable
{
    readonly Channel<string> lines = Channel.CreateUnbounded<string>();

    public LogShipper(Func<IReadOnlyList<string>, CancellationToken, Task> send, int capacity, int batchSize)
    {
        _ = Task.Run(async () =>
        {
            await foreach (var line in lines.Reader.ReadAllAsync()) await send([line], CancellationToken.None);
        });
    }

    /// <summary>The number of lines that were accepted but never delivered.</summary>
    public int Dropped => 0;

    public ValueTask EnqueueAsync(string line, CancellationToken ct = default) => lines.Writer.WriteAsync(line, ct);

    public Task StopAsync(CancellationToken ct)
    {
        lines.Writer.Complete();
        return Task.CompletedTask;
    }

    public ValueTask DisposeAsync() => new(StopAsync(CancellationToken.None));
}
` },
  tests: { "LogShipperTests.cs": `using Kata;

public class LogShipperTests
{
    // The log server. While the gate is closed, a call hangs until it opens or the token ends.
    class Server
    {
        TaskCompletionSource gate = new();
        public List<IReadOnlyList<string>> Batches = [];
        public int Running, Peak;
        public Func<IReadOnlyList<string>, bool> Fail = _ => false;

        public async Task Send(IReadOnlyList<string> batch, CancellationToken ct)
        {
            Peak = Math.Max(Peak, ++Running);
            try
            {
                await Task.Yield();
                await gate.Task.WaitAsync(ct);
                if (Fail(batch)) throw new HttpRequestException("503");
                Batches.Add(batch);
            }
            catch (OperationCanceledException)
            {
                await Task.Delay(20, CancellationToken.None); // it takes a moment to end
                throw;
            }
            finally { Running--; }
        }
        public void Open() => gate.TrySetResult();
        public string Got => string.Join(" ", Batches.Select(b => string.Join("+", b)));
    }

    static Task Settle() => Task.Delay(20);

    // Waits a bounded time, so that a task that never ends fails with a clear message.
    static async Task Ends(Task t, string what)
    {
        Assert.True(await Task.WhenAny(t, Task.Delay(1000)) == t, what + " did not complete");
        await t;
    }

    [Fact]
    public async Task Batches_take_what_is_there()
    {
        var s = new Server();
        var shipper = new LogShipper(s.Send, capacity: 10, batchSize: 3);
        await shipper.EnqueueAsync("a");
        await Settle(); // a is on its way, alone
        foreach (var l in new[] { "b", "c", "d", "e", "f" }) await shipper.EnqueueAsync(l);
        s.Open();
        await Settle();
        Assert.Equal("a b+c+d e+f", s.Got);
        await shipper.EnqueueAsync("g");
        await Settle();
        Assert.Equal("a b+c+d e+f g", s.Got);
        Assert.Equal(1, s.Peak);
        await Ends(shipper.StopAsync(default), "StopAsync");
    }

    [Fact]
    public async Task A_full_queue_makes_the_producer_wait()
    {
        var s = new Server();
        var shipper = new LogShipper(s.Send, capacity: 4, batchSize: 2);
        await shipper.EnqueueAsync("first");
        await Settle();
        var writes = Enumerable.Range(1, 6).Select(i => shipper.EnqueueAsync("l" + i).AsTask()).ToList();
        await Settle();
        Assert.Equal(4, writes.Count(w => w.IsCompletedSuccessfully));

        using var cts = new CancellationTokenSource(10);
        await Assert.ThrowsAnyAsync<OperationCanceledException>(() => shipper.EnqueueAsync("impatient", cts.Token).AsTask().WaitAsync(TimeSpan.FromSeconds(1)));

        s.Open();
        await Ends(Task.WhenAll(writes), "the waiting EnqueueAsync calls");
        await Ends(shipper.StopAsync(default), "StopAsync");
        Assert.Equal("first l1 l2 l3 l4 l5 l6", s.Got.Replace('+', ' '));
    }

    [Fact]
    public async Task Stop_sends_what_is_left()
    {
        var s = new Server();
        var shipper = new LogShipper(s.Send, capacity: 4, batchSize: 2);
        await shipper.EnqueueAsync("a");
        await Settle();
        foreach (var l in new[] { "b", "c", "d", "e" }) await shipper.EnqueueAsync(l);
        var waiting = shipper.EnqueueAsync("late").AsTask();
        var stop = shipper.StopAsync(default);
        await Settle();
        Assert.False(stop.IsCompleted, "StopAsync completed while a batch was still being sent");
        await Assert.ThrowsAnyAsync<InvalidOperationException>(() => waiting.WaitAsync(TimeSpan.FromSeconds(1)));
        await Assert.ThrowsAnyAsync<InvalidOperationException>(async () => await shipper.EnqueueAsync("later"));
        s.Open();
        await Ends(stop, "StopAsync");
        Assert.Equal("a b+c d+e", s.Got);
        Assert.Equal(0, shipper.Dropped);
        await Ends(shipper.StopAsync(default), "a second StopAsync");
        await Ends(shipper.DisposeAsync().AsTask(), "DisposeAsync after StopAsync");
    }

    [Fact]
    public async Task A_failed_batch_does_not_stop_the_loop()
    {
        var s = new Server { Fail = b => b.Contains("c") };
        var shipper = new LogShipper(s.Send, capacity: 10, batchSize: 2);
        await shipper.EnqueueAsync("a");
        await Settle();
        foreach (var l in new[] { "b", "c", "d", "e" }) await shipper.EnqueueAsync(l);
        s.Open();
        await Ends(shipper.DisposeAsync().AsTask(), "DisposeAsync");
        Assert.Equal("a d+e", s.Got);
        Assert.Equal(2, shipper.Dropped);
    }

    [Fact]
    public async Task Stop_with_a_deadline_gives_up()
    {
        var s = new Server();
        var shipper = new LogShipper(s.Send, capacity: 10, batchSize: 2);
        await shipper.EnqueueAsync("a");
        await Settle();
        foreach (var l in new[] { "b", "c", "d" }) await shipper.EnqueueAsync(l);
        using var cts = new CancellationTokenSource(30);
        await Assert.ThrowsAnyAsync<OperationCanceledException>(() => shipper.StopAsync(cts.Token).WaitAsync(TimeSpan.FromSeconds(1)));
        Assert.Equal(0, s.Running);
        Assert.Equal(4, shipper.Dropped);
        s.Open();
        await Settle();
        Assert.Equal("", s.Got);
        await Ends(shipper.StopAsync(default), "a second StopAsync");
    }
}
` },
  solution: { "LogShipper.cs": `using System.Threading.Channels;

namespace Kata;

/// <summary>Sends log lines in the background. send must end soon after its token is cancelled.</summary>
public sealed class LogShipper : IAsyncDisposable
{
    readonly Channel<string> lines;
    readonly CancellationTokenSource giveUp = new();
    readonly Task loop;
    int dropped;

    public LogShipper(Func<IReadOnlyList<string>, CancellationToken, Task> send, int capacity, int batchSize)
    {
        lines = Channel.CreateBounded<string>(new BoundedChannelOptions(capacity) { SingleReader = true });
        loop = Task.Run(() => RunAsync(send, batchSize));
    }

    /// <summary>The number of lines that were accepted but never delivered.</summary>
    public int Dropped => Volatile.Read(ref dropped);

    public ValueTask EnqueueAsync(string line, CancellationToken ct = default) => lines.Writer.WriteAsync(line, ct);

    async Task RunAsync(Func<IReadOnlyList<string>, CancellationToken, Task> send, int batchSize)
    {
        while (await lines.Reader.WaitToReadAsync())
        {
            var batch = new List<string>(batchSize);
            while (batch.Count < batchSize && lines.Reader.TryRead(out var line)) batch.Add(line);
            try
            {
                giveUp.Token.ThrowIfCancellationRequested();
                await send(batch, giveUp.Token);
            }
            catch (Exception)
            {
                Interlocked.Add(ref dropped, batch.Count);
            }
        }
    }

    public async Task StopAsync(CancellationToken ct)
    {
        lines.Writer.TryComplete();
        try
        {
            await loop.WaitAsync(ct);
        }
        catch (OperationCanceledException)
        {
            giveUp.Cancel();
            await loop; // ends quickly: the rest is only counted
            throw;
        }
    }

    public ValueTask DisposeAsync() => new(StopAsync(CancellationToken.None));
}
` },
  hints: [
    { en: `Outer loop: <code>await WaitToReadAsync()</code>. Inner loop: <code>TryRead</code> until the batch is full or nothing is there. Then send, with a try/catch around this one batch.`, he: `לולאה חיצונית: <code>await WaitToReadAsync()</code>. לולאה פנימית: <code>TryRead</code> עד שה-batch מלא או שאין יותר. אחר כך שלח, עם try/catch סביב ה-batch הזה בלבד.` },
    { en: `Stop = <code>Writer.TryComplete()</code> and then <code>await loop.WaitAsync(ct)</code>. <code>TryComplete</code> doesn't throw the second time, <code>Complete</code> does.`, he: `עצירה = <code>Writer.TryComplete()</code> ואז <code>await loop.WaitAsync(ct)</code>. בפעם השנייה <code>TryComplete</code> לא זורקת חריגה, ו-<code>Complete</code> כן.` },
    { en: `Give up with a second <code>CancellationTokenSource</code> whose token goes to <code>send</code>. After it is cancelled, let the loop run on: it reads the rest, skips <code>send</code> and only counts. Await the loop, then rethrow.`, he: `לוויתור השתמש ב-<code>CancellationTokenSource</code> שני, שה-token שלו עובר ל-<code>send</code>. אחרי הביטול תן ללולאה להמשיך: היא קוראת את השאר, מדלגת על <code>send</code> ורק סופרת. עשה await ללולאה, ואז זרוק שוב.` }
  ],
  after: {
    en: `<ul><li>For logs, waiting may be the wrong choice: a slow log server then slows your requests. <code>BoundedChannelFullMode.DropOldest</code> keeps the service fast, and the callback <code>itemDropped</code> lets you count the loss.</li><li>In ASP.NET Core put the loop into a <code>BackgroundService</code>. The host gives all of them <code>ShutdownTimeout</code> together (30 seconds by default), and Kubernetes sends SIGKILL after its own 30. Make the first one shorter.</li><li>The default bounded channel counts items, not bytes. A thousand lines of 1 MB are still 1 GB.</li><li>Export two numbers: the lines that wait and the lines dropped. A queue that is always full means that the consumer is too slow. More capacity only delays the same problem.</li></ul>`,
    he: `<ul><li>ללוגים, המתנה יכולה להיות הבחירה הלא נכונה: שרת לוגים איטי מאט אז את הבקשות שלך. האפשרות <code>BoundedChannelFullMode.DropOldest</code> שומרת על שירות מהיר, וה-callback בשם <code>itemDropped</code> מאפשר לספור את מה שאבד.</li><li>ב-ASP.NET Core שים את הלולאה בתוך <code>BackgroundService</code>. ה-host נותן לכולם יחד <code>ShutdownTimeout</code> (ברירת המחדל 30 שניות), ו-Kubernetes שולח SIGKILL אחרי 30 שניות משלו. קצר את הראשון.</li><li>ההגבלה של Channel סופרת פריטים, לא בתים. אלף שורות של 1 MB הן עדיין 1 GB.</li><li>פרסם שני מספרים: כמה שורות מחכות וכמה אבדו. תור שתמיד מלא אומר שהצרכן איטי מדי. הגדלת ה-capacity רק דוחה את אותה בעיה.</li></ul>`
  }
},
{
  id: "cs-retry-time", track: "csharp", level: 3, kind: "write", minutes: 30, lessons: ["math-retries-timeouts-limits","arch-resilience"],
  title: { en: "Retries that help, tested without waiting", he: "retry שעוזר, ובדיקות בלי לחכות" },
  why: { en: "The payment service had a short failure. Then 40 pods retried in the same second, again and again, and kept it down for an hour. The tests of the retry code take 30 seconds, so somebody switched them off.", he: "בשירות התשלומים הייתה תקלה קצרה. אז 40 Pod-ים ניסו שוב באותה שנייה, שוב ושוב, והחזיקו אותו למטה שעה. הבדיקות של קוד ה-retry לוקחות 30 שניות, ולכן מישהו כיבה אותן." },
  learn: {
    en: `<p><code>TimeProvider</code> is the clock as a parameter. Production passes <code>TimeProvider.System</code>, a test passes a clock that it moves by hand. The framework accepts it in the places where time matters:</p>
<pre>await Task.Delay(delay, time, ct);                              // waits on that clock
using var limit = new CancellationTokenSource(timeout, time);   // cancels itself on that clock
using var both = CancellationTokenSource.CreateLinkedTokenSource(ct, limit.Token);
await call(both.Token);                                          // ends with either of the two</pre>
<p>An <code>OperationCanceledException</code> doesn't say <b>who</b> cancelled. Ask the sources in an exception filter:</p>
<pre>catch (OperationCanceledException) when (!ct.IsCancellationRequested) { /* it was our limit */ }</pre>
<p>Exponential backoff doubles the wait. <b>Full jitter</b> takes a random part of it, from zero to the whole, so that clients which failed together don't come back together.</p>`,
    he: `<p>הסוג <code>TimeProvider</code> הוא השעון בתור פרמטר. ב-production מעבירים <code>TimeProvider.System</code>, ובבדיקה מעבירים שעון שמזיזים ביד. ה-framework מקבל אותו במקומות שבהם הזמן חשוב:</p>
<pre>await Task.Delay(delay, time, ct);                              // waits on that clock
using var limit = new CancellationTokenSource(timeout, time);   // cancels itself on that clock
using var both = CancellationTokenSource.CreateLinkedTokenSource(ct, limit.Token);
await call(both.Token);                                          // ends with either of the two</pre>
<p>החריגה <code>OperationCanceledException</code> לא אומרת <b>מי</b> ביטל. שאל את המקורות בתוך exception filter:</p>
<pre>catch (OperationCanceledException) when (!ct.IsCancellationRequested) { /* it was our limit */ }</pre>
<p>המתנה מעריכית מכפילה את הזמן בכל פעם. <b>Full jitter</b> לוקח ממנה חלק אקראי, מאפס ועד הכול, כדי שלקוחות שנכשלו יחד לא יחזרו יחד.</p>`
  },
  task: {
    en: `<p>Write <code>Retrier.RunAsync</code>. All waiting uses <code>time</code>.</p><ul><li>These are worth another attempt: <code>HttpRequestException</code>, <code>RetryLaterException</code>, and an attempt that ran out of its time. Any other exception goes to the caller at once.</li><li>There are at most <code>MaxAttempts</code> attempts. After the last one its exception goes to the caller, without another wait.</li><li>The wait after failure number n (1, 2, 3...) is <code>random()</code> times the smaller of <code>MaxDelay</code> and <code>BaseDelay * 2^(n-1)</code>. <code>random</code> returns 0 to 1. <code>MaxAttempts</code> can be a hundred.</li><li>After a <code>RetryLaterException</code> the wait is at least its <code>RetryAfter</code>, even if that is more than <code>MaxDelay</code>.</li><li>Each attempt gets a token that ends after <code>AttemptTimeout</code>. If an attempt ends because of that, it counts as a <code>TimeoutException</code>.</li><li>When <code>ct</code> is cancelled, in an attempt or in a wait, <code>RunAsync</code> throws <code>OperationCanceledException</code> at once and doesn't try again.</li></ul>`,
    he: `<p>כתוב את <code>Retrier.RunAsync</code>. כל ההמתנות משתמשות ב-<code>time</code>.</p><ul><li>אלה שווים ניסיון נוסף: <code>HttpRequestException</code>, <code>RetryLaterException</code>, וניסיון שנגמר לו הזמן. כל חריגה אחרת עוברת לקורא מיד.</li><li>יש לכל היותר <code>MaxAttempts</code> ניסיונות. אחרי האחרון, החריגה שלו עוברת לקורא, בלי עוד המתנה.</li><li>ההמתנה אחרי כישלון מספר n (1, 2, 3...) היא <code>random()</code> כפול הקטן מבין <code>MaxDelay</code> ו-<code>BaseDelay * 2^(n-1)</code>. הפונקציה <code>random</code> מחזירה 0 עד 1. הערך של <code>MaxAttempts</code> יכול להיות מאה.</li><li>אחרי <code>RetryLaterException</code> ההמתנה היא לפחות <code>RetryAfter</code> שלה, גם אם הוא גדול מ-<code>MaxDelay</code>.</li><li>כל ניסיון מקבל token שמסתיים אחרי <code>AttemptTimeout</code>. אם ניסיון הסתיים בגלל זה, הוא נחשב <code>TimeoutException</code>.</li><li>כש-<code>ct</code> מתבטל, באמצע ניסיון או באמצע המתנה, <code>RunAsync</code> זורקת מיד <code>OperationCanceledException</code> ולא מנסה שוב.</li></ul>`
  },
  files: { "Retrier.cs": `namespace Kata;

public record RetryOptions(int MaxAttempts, TimeSpan BaseDelay, TimeSpan MaxDelay, TimeSpan AttemptTimeout);

/// <summary>The server said when to come back: a 429 or 503 with a Retry-After header.</summary>
public class RetryLaterException(TimeSpan retryAfter) : Exception($"retry after {retryAfter}")
{
    public TimeSpan RetryAfter { get; } = retryAfter;
}

public class Retrier(RetryOptions options, TimeProvider time, Func<double> random)
{
    public async Task<T> RunAsync<T>(Func<CancellationToken, Task<T>> action, CancellationToken ct)
    {
        for (int attempt = 1; ; attempt++)
        {
            try
            {
                return await action(ct);
            }
            catch (Exception) when (attempt < options.MaxAttempts)
            {
                await Task.Delay(options.BaseDelay * random(), time);
            }
        }
    }
}
` },
  tests: { "RetrierTests.cs": `using Kata;

public class RetrierTests
{
    static TimeSpan S(double seconds) => TimeSpan.FromSeconds(seconds);
    static readonly RetryOptions Options = new(MaxAttempts: 6, BaseDelay: S(1), MaxDelay: S(5), AttemptTimeout: S(30));

    // Remembers at which second each attempt started. what(n) is attempt number n.
    class Calls(FakeTime time, Func<int, CancellationToken, Task<string>> what)
    {
        readonly DateTimeOffset start = time.GetUtcNow();
        public List<double> StartedAt = [];
        public Task<string> Run(CancellationToken ct)
        {
            StartedAt.Add((time.GetUtcNow() - start).TotalSeconds);
            return what(StartedAt.Count, ct);
        }
    }

    [Fact]
    public async Task Backoff_doubles_up_to_the_maximum()
    {
        var time = new FakeTime();
        var calls = new Calls(time, async (n, _) => { await Task.Yield(); throw new HttpRequestException("503 number " + n); });
        var run = new Retrier(Options, time, () => 1).RunAsync(calls.Run, default);
        var took = await time.Finish(run);
        Assert.Equal<IEnumerable<double>>([0, 1, 3, 7, 12, 17], calls.StartedAt);
        Assert.Equal("503 number 6", (await Assert.ThrowsAsync<HttpRequestException>(() => run)).Message);
        Assert.True(took == S(17), $"the last failure came at 17s, but it reached the caller after {took}");
    }

    [Fact]
    public async Task Jitter_takes_a_part_of_the_wait()
    {
        var time = new FakeTime();
        var parts = new Queue<double>([0.5, 0, 0.25]);
        var calls = new Calls(time, (n, _) => n < 4 ? throw new HttpRequestException("503") : Task.FromResult("paid"));
        var run = new Retrier(Options, time, parts.Dequeue).RunAsync(calls.Run, default);
        await time.Finish(run);
        Assert.Equal("paid", await run);
        Assert.Equal<IEnumerable<double>>([0, 0.5, 0.5, 1.5], calls.StartedAt);
    }

    [Fact]
    public async Task Other_errors_are_final()
    {
        var time = new FakeTime();
        var calls = new Calls(time, (_, _) => throw new InvalidOperationException("card declined"));
        var run = new Retrier(Options, time, () => 1).RunAsync(calls.Run, default);
        await time.Finish(run);
        await Assert.ThrowsAsync<InvalidOperationException>(() => run);
        Assert.Equal(1, calls.StartedAt.Count);
    }

    [Fact]
    public async Task The_server_may_ask_for_a_longer_wait()
    {
        var time = new FakeTime();
        var calls = new Calls(time, (n, _) => n switch
        {
            1 => throw new RetryLaterException(S(60)),
            2 => throw new HttpRequestException("503"),
            3 => throw new RetryLaterException(S(0.1)), // shorter than the backoff: the backoff counts
            _ => Task.FromResult("paid")
        });
        var run = new Retrier(Options, time, () => 1).RunAsync(calls.Run, default);
        await time.Finish(run);
        Assert.Equal("paid", await run);
        Assert.Equal<IEnumerable<double>>([0, 60, 62, 66], calls.StartedAt);
    }

    [Fact]
    public async Task A_hanging_attempt_is_cut()
    {
        var time = new FakeTime();
        var calls = new Calls(time, async (n, ct) =>
        {
            if (n == 1) await Task.Delay(Timeout.InfiniteTimeSpan, time, ct);
            return "paid";
        });
        var run = new Retrier(Options, time, () => 1).RunAsync(calls.Run, default);
        await time.Finish(run);
        Assert.Equal("paid", await run);
        Assert.Equal<IEnumerable<double>>([0, 31], calls.StartedAt);

        var always = new Retrier(Options with { MaxAttempts = 2 }, time, () => 1)
            .RunAsync<string>(async ct => { await Task.Delay(Timeout.InfiniteTimeSpan, time, ct); return ""; }, default);
        await time.Finish(always);
        await Assert.ThrowsAsync<TimeoutException>(() => always);
    }

    [Fact]
    public async Task The_caller_cancels_a_wait()
    {
        var time = new FakeTime();
        using var cts = new CancellationTokenSource();
        var calls = new Calls(time, (_, _) => throw new RetryLaterException(S(3600)));
        var run = new Retrier(Options, time, () => 1).RunAsync(calls.Run, cts.Token);
        await time.Advance(S(10));
        cts.Cancel();
        await FakeTime.Settle();
        Assert.True(run.IsCompleted, "the call goes on waiting after the caller has cancelled");
        await Assert.ThrowsAnyAsync<OperationCanceledException>(() => run);
        Assert.Equal(1, calls.StartedAt.Count);
    }

    [Fact]
    public async Task The_caller_cancels_an_attempt()
    {
        foreach (var options in new[] { Options, Options with { MaxAttempts = 1 } })
        {
            var time = new FakeTime();
            using var cts = new CancellationTokenSource();
            var calls = new Calls(time, async (_, ct) => { await Task.Delay(S(20), time, ct); return "paid"; });
            var run = new Retrier(options, time, () => 1).RunAsync(calls.Run, cts.Token);
            await time.Advance(S(10));
            cts.Cancel();
            await FakeTime.Settle();
            Assert.True(run.IsCompleted, "the attempt goes on after the caller has cancelled");
            await Assert.ThrowsAnyAsync<OperationCanceledException>(() => run);
            Assert.Equal(1, calls.StartedAt.Count);
        }
    }

    [Fact]
    public async Task A_hundred_attempts()
    {
        var time = new FakeTime();
        var calls = new Calls(time, (n, _) => n < 100 ? throw new HttpRequestException("503") : Task.FromResult("paid"));
        var run = new Retrier(Options with { MaxAttempts = 100 }, time, () => 1).RunAsync(calls.Run, default);
        var took = await time.Finish(run);
        Assert.Equal("paid", await run);
        Assert.Equal(S(1 + 2 + 4 + 96 * 5), took);
    }
}
`, "FakeTime.cs": `/// <summary>A clock that moves only when a test moves it. Task.Delay, WaitAsync and CancellationTokenSource accept it.</summary>
public class FakeTime : TimeProvider
{
    DateTimeOffset now = new(2030, 1, 1, 0, 0, 0, TimeSpan.Zero);
    readonly List<Timer> timers = [];

    public override DateTimeOffset GetUtcNow() => now;
    public override long GetTimestamp() => now.Ticks;
    public override long TimestampFrequency => TimeSpan.TicksPerSecond;
    public override ITimer CreateTimer(TimerCallback callback, object? state, TimeSpan dueTime, TimeSpan period)
    {
        var t = new Timer(this, () => callback(state));
        t.Change(dueTime, period);
        timers.Add(t);
        return t;
    }

    /// <summary>Lets all the work that is ready run, without moving the clock.</summary>
    public static async Task Settle() { for (int i = 0; i < 30; i++) await Task.Yield(); }

    public async Task Advance(TimeSpan by)
    {
        var end = now + by;
        await Settle();
        while (Next() is { } t && t.Due <= end) await Fire(t);
        now = end;
        await Settle();
    }

    /// <summary>Moves the clock from timer to timer until the task ends. Returns how long it took on this clock.</summary>
    public async Task<TimeSpan> Finish(Task task)
    {
        var start = now;
        await Settle();
        for (int i = 0; i < 1000 && !task.IsCompleted && Next() is { } t; i++) await Fire(t);
        Assert.True(task.IsCompleted, $"the task is still not complete after {now - start}, and no timer is set that could end it");
        return now - start;
    }

    Timer? Next() => timers.Where(t => t.Due != null).MinBy(t => t.Due);
    async Task Fire(Timer t)
    {
        if (t.Due > now) now = t.Due!.Value;
        t.Due = null;
        t.Run();
        await Settle();
    }

    class Timer(FakeTime clock, Action run) : ITimer
    {
        public DateTimeOffset? Due;
        public readonly Action Run = run;
        public bool Change(TimeSpan dueTime, TimeSpan period) { Due = dueTime == Timeout.InfiniteTimeSpan ? null : clock.now + dueTime; return true; }
        public void Dispose() { Due = null; clock.timers.Remove(this); }
        public ValueTask DisposeAsync() { Dispose(); return default; }
    }
}
` },
  solution: { "Retrier.cs": `namespace Kata;

public record RetryOptions(int MaxAttempts, TimeSpan BaseDelay, TimeSpan MaxDelay, TimeSpan AttemptTimeout);

/// <summary>The server said when to come back: a 429 or 503 with a Retry-After header.</summary>
public class RetryLaterException(TimeSpan retryAfter) : Exception($"retry after {retryAfter}")
{
    public TimeSpan RetryAfter { get; } = retryAfter;
}

public class Retrier(RetryOptions options, TimeProvider time, Func<double> random)
{
    public async Task<T> RunAsync<T>(Func<CancellationToken, Task<T>> action, CancellationToken ct)
    {
        for (int attempt = 1; ; attempt++)
        {
            TimeSpan delay;
            try
            {
                return await AttemptAsync(action, ct);
            }
            catch (Exception e) when (attempt < options.MaxAttempts && e is HttpRequestException or RetryLaterException or TimeoutException)
            {
                delay = Backoff(attempt);
                if (e is RetryLaterException later && later.RetryAfter > delay) delay = later.RetryAfter;
            }
            await Task.Delay(delay, time, ct);
        }
    }

    async Task<T> AttemptAsync<T>(Func<CancellationToken, Task<T>> action, CancellationToken ct)
    {
        using var limit = new CancellationTokenSource(options.AttemptTimeout, time);
        using var both = CancellationTokenSource.CreateLinkedTokenSource(ct, limit.Token);
        try
        {
            return await action(both.Token);
        }
        catch (OperationCanceledException e) when (limit.IsCancellationRequested && !ct.IsCancellationRequested)
        {
            throw new TimeoutException($"no answer in {options.AttemptTimeout}", e);
        }
    }

    TimeSpan Backoff(int failures)
    {
        // double: 2^99 seconds would not fit in a TimeSpan
        double seconds = Math.Min(options.MaxDelay.TotalSeconds, options.BaseDelay.TotalSeconds * Math.Pow(2, failures - 1));
        return TimeSpan.FromSeconds(seconds * random());
    }
}
` },
  hints: [
    { en: `Split it: one method for a single attempt with its time limit, one for the length of the wait, and the loop.`, he: `חלק את זה: מתודה אחת לניסיון בודד עם הגבלת הזמן שלו, אחת לחישוב ההמתנה, והלולאה.` },
    { en: `In the attempt: a source with the timeout on <code>time</code>, linked with <code>ct</code>. Turn the cancellation into a <code>TimeoutException</code> only <code>when (!ct.IsCancellationRequested)</code>.`, he: `בתוך הניסיון: מקור עם ה-timeout על <code>time</code>, מקושר ל-<code>ct</code>. הפוך את הביטול ל-<code>TimeoutException</code> רק <code>when (!ct.IsCancellationRequested)</code>.` },
    { en: `Compute the wait in <code>double</code>: <code>Math.Min(max, base * Math.Pow(2, n - 1))</code>. A <code>TimeSpan</code> multiplied by 2^99 throws <code>OverflowException</code>. And pass both <code>time</code> and <code>ct</code> to <code>Task.Delay</code>.`, he: `חשב את ההמתנה ב-<code>double</code>: <code>Math.Min(max, base * Math.Pow(2, n - 1))</code>. הכפלה של <code>TimeSpan</code> ב-2^99 זורקת <code>OverflowException</code>. והעבר ל-<code>Task.Delay</code> גם את <code>time</code> וגם את <code>ct</code>.` }
  ],
  after: {
    en: `<ul><li>In real projects use <code>Microsoft.Extensions.Http.Resilience</code> (Polly 8), and for tests the ready <code>FakeTimeProvider</code> from <code>Microsoft.Extensions.TimeProvider.Testing</code>. Now you know what they do.</li><li>Retry in <b>one</b> layer. Three layers with three attempts each turn one click into 27 calls to a service that is already in trouble.</li><li>Repeat only what is safe to do twice. A payment that timed out may have succeeded: send an idempotency key that stays the same in all attempts.</li><li>Limit the retries of the whole process too, for example to 10% of the normal requests. In a real outage, backoff alone only spreads the load. A budget removes it.</li></ul>`,
    he: `<ul><li>בפרויקט אמיתי השתמש ב-<code>Microsoft.Extensions.Http.Resilience</code> (מבוסס Polly 8), ובבדיקות ב-<code>FakeTimeProvider</code> המוכן מתוך <code>Microsoft.Extensions.TimeProvider.Testing</code>. עכשיו אתה יודע מה הם עושים.</li><li>עשה retry בשכבה <b>אחת</b>. שלוש שכבות עם שלושה ניסיונות כל אחת הופכות לחיצה אחת ל-27 קריאות לשירות שכבר נמצא בצרות.</li><li>חזור רק על מה שבטוח לעשות פעמיים. תשלום שנפל על timeout אולי הצליח: שלח idempotency key שנשאר זהה בכל הניסיונות.</li><li>הגבל גם את ה-retries של כל התהליך, למשל ל-10% מהבקשות הרגילות. בתקלה אמיתית, המתנה לבדה רק מפזרת את העומס. תקציב מוריד אותו.</li></ul>`
  }
},
{
  id: "cs-span-parser", track: "csharp", level: 4, kind: "refactor", minutes: 40, lessons: ["pr-garbage-collection","lang-csharp-hands-on"],
  title: { en: "Parse a million log lines without garbage", he: "לפענח מיליון שורות לוג בלי garbage" },
  why: { en: "A log agent runs on every node. It uses a whole core, and a third of that is the garbage collector: each line is cut into five strings, and all of them die a microsecond later. One strange line from a port scanner also stops the whole agent.", he: "סוכן לוגים רץ על כל node. הוא תופס core שלם, ושליש מזה הוא ה-garbage collector: כל שורה נחתכת לחמש מחרוזות, וכולן מתות אחרי מיקרו-שנייה. וגם שורה מוזרה אחת מסורק פורטים עוצרת את כל הסוכן." },
  learn: {
    en: `<p><code>ReadOnlySpan&lt;char&gt;</code> is a window over characters that exist already: a pointer and a length on the stack. Cutting it costs nothing, while <code>Substring</code> and <code>string.Split</code> create new strings.</p>
<pre>ReadOnlySpan&lt;char&gt; pair = "cpu=85%";
int eq = pair.IndexOf('=');
ReadOnlySpan&lt;char&gt; name = pair[..eq], value = pair[(eq + 1)..].TrimEnd('%');
bool ok = int.TryParse(value, NumberStyles.None, CultureInfo.InvariantCulture, out int cpu);  // digits only

foreach (var line in text.EnumerateLines()) { ... }     // spans, one per line
Span&lt;Range&gt; parts = stackalloc Range[4];
int n = pair.Split(parts, '=');                          // positions, no strings; the last part takes all the rest</pre>
<p>A dictionary with string keys seems to need a string for every lookup. Since .NET 9 it doesn't:</p>
<pre>Dictionary&lt;string, int&gt; ages = ...;
var bySpan = ages.GetAlternateLookup&lt;ReadOnlySpan&lt;char&gt;&gt;();
if (bySpan.TryGetValue(name, out var age)) ...           // no allocation
bySpan[name] = 7;                                        // makes the string only when the key is new</pre>`,
    he: `<p>הסוג <code>ReadOnlySpan&lt;char&gt;</code> הוא חלון על תווים שכבר קיימים: מצביע ואורך על ה-stack. לחתוך אותו לא עולה כלום, ולעומת זאת <code>Substring</code> ו-<code>string.Split</code> יוצרים מחרוזות חדשות.</p>
<pre>ReadOnlySpan&lt;char&gt; pair = "cpu=85%";
int eq = pair.IndexOf('=');
ReadOnlySpan&lt;char&gt; name = pair[..eq], value = pair[(eq + 1)..].TrimEnd('%');
bool ok = int.TryParse(value, NumberStyles.None, CultureInfo.InvariantCulture, out int cpu);  // digits only

foreach (var line in text.EnumerateLines()) { ... }     // spans, one per line
Span&lt;Range&gt; parts = stackalloc Range[4];
int n = pair.Split(parts, '=');                          // positions, no strings; the last part takes all the rest</pre>
<p>נראה ש-dictionary עם מפתחות מסוג string צריך מחרוזת לכל חיפוש. מאז .NET 9 כבר לא:</p>
<pre>Dictionary&lt;string, int&gt; ages = ...;
var bySpan = ages.GetAlternateLookup&lt;ReadOnlySpan&lt;char&gt;&gt;();
if (bySpan.TryGetValue(name, out var age)) ...           // no allocation
bySpan[name] = 7;                                        // makes the string only when the key is new</pre>`
  },
  task: {
    en: `<p>Rewrite <code>TrafficStats.Add</code>. It gets a piece of an access log: whole lines that end with <code>\\n</code> or <code>\\r\\n</code> (the last one may have no line end). Empty lines are skipped. A good line has exactly five fields with one space between them:</p><pre>10.0.3.7 GET /api/orders?page=2 200 1532
client   method target          status bytes</pre><ul><li><b>client</b> and <b>method</b>: not empty.</li><li><b>target</b>: starts with <code>/</code>. The path is the part before the first <code>?</code>.</li><li><b>status</b>: exactly three digits, 100 to 599. 500 and above is an error.</li><li><b>bytes</b>: digits only, in the range of <code>long</code>, or a single <code>-</code> that means 0.</li><li>Any other line adds 1 to <code>Rejected</code> and changes nothing else. <code>Add</code> never throws.</li><li>When all the paths in the text are already known, <code>Add</code> allocates <b>0 bytes</b>, with bad lines too.</li></ul><p>One quirk of this lab: in the browser's runtime <code>StartsWith('/')</code>, <code>EndsWith('/')</code> (with a <b>char</b>) and <code>IndexOfAnyExceptInRange</code> allocate a few bytes. On a normal server they don't. Use <code>StartsWith("/")</code> or an index here.</p>`,
    he: `<p>כתוב מחדש את <code>TrafficStats.Add</code>. היא מקבלת חתיכה של access log: שורות שלמות שמסתיימות ב-<code>\\n</code> או ב-<code>\\r\\n</code> (לאחרונה מותר להיות בלי סוף שורה). על שורות ריקות מדלגים. בשורה תקינה יש בדיוק חמישה שדות עם רווח אחד ביניהם:</p><pre>10.0.3.7 GET /api/orders?page=2 200 1532
client   method target          status bytes</pre><ul><li>השדות <b>client</b> ו-<b>method</b>: לא ריקים.</li><li>השדה <b>target</b>: מתחיל ב-<code>/</code>. הנתיב הוא החלק שלפני ה-<code>?</code> הראשון.</li><li>השדה <b>status</b>: בדיוק שלוש ספרות, בין 100 ל-599. מ-500 ומעלה זו שגיאה.</li><li>השדה <b>bytes</b>: ספרות בלבד, בטווח של <code>long</code>, או <code>-</code> יחיד שפירושו 0.</li><li>כל שורה אחרת מוסיפה 1 ל-<code>Rejected</code> ולא משנה שום דבר אחר. המתודה <code>Add</code> אף פעם לא זורקת חריגה.</li><li>כשכל הנתיבים בטקסט כבר מוכרים, <code>Add</code> מקצה <b>0 בתים</b>, גם כשיש שורות שגויות.</li></ul><p>מוזרות אחת של המעבדה הזאת: ב-runtime של הדפדפן הקריאות <code>StartsWith('/')</code> ו-<code>EndsWith('/')</code> (עם <b>char</b>) וגם <code>IndexOfAnyExceptInRange</code> מקצות כמה בתים. על שרת רגיל הן לא מקצות. כאן השתמש ב-<code>StartsWith("/")</code> או באינדקס.</p>`
  },
  files: { "TrafficStats.cs": `namespace Kata;

public sealed class PathStats
{
    public int Requests { get; set; }
    public int Errors { get; set; }
    public long Bytes { get; set; }
}

public sealed class TrafficStats
{
    readonly Dictionary<string, PathStats> paths = [];

    public IReadOnlyDictionary<string, PathStats> Paths => paths;

    /// <summary>The number of lines that could not be parsed.</summary>
    public int Rejected { get; private set; }

    public void Add(ReadOnlySpan<char> text)
    {
        foreach (var line in text.ToString().Split('\\n'))
        {
            if (line == "") continue;
            var fields = line.Split(' ');
            var path = fields[2].Split('?')[0];
            if (!paths.TryGetValue(path, out var stats)) paths[path] = stats = new PathStats();
            stats.Requests++;
            if (int.Parse(fields[3]) >= 500) stats.Errors++;
            stats.Bytes += long.Parse(fields[4]);
        }
    }
}
` },
  tests: { "TrafficStatsTests.cs": `using System.Text;
using Kata;

public class TrafficStatsTests
{
    static string Show(TrafficStats s) => string.Join(", ", s.Paths.OrderBy(p => p.Key, StringComparer.Ordinal).Select(p => $"{p.Key} {p.Value.Requests}/{p.Value.Errors}/{p.Value.Bytes}")) + $" rejected {s.Rejected}";

    [Fact]
    public void Counts_per_path()
    {
        var s = new TrafficStats();
        s.Add("10.0.3.7 GET /api/orders?page=2 200 1532\\n10.0.3.8 POST /api/orders 503 20\\n::1 GET / 200 7\\n");
        s.Add("10.0.3.7 GET /api/orders?q=a?b 499 8");
        Assert.Equal("/ 1/0/7, /api/orders 3/1/1560 rejected 0", Show(s));
    }

    [Fact]
    public void Windows_line_ends_empty_lines_and_dashes()
    {
        var s = new TrafficStats();
        s.Add("");
        s.Add("\\n\\r\\n10.0.3.7 HEAD /a 304 -\\r\\n\\r\\n10.0.3.7 GET /a 599 9223372036854775807\\r\\n");
        Assert.Equal("/a 2/1/9223372036854775807 rejected 0", Show(s));
    }

    [Theory]
    [InlineData("GET")]
    [InlineData(" ")]
    [InlineData("10.0.3.7 GET /a 200")]
    [InlineData("10.0.3.7 GET /a 200 1 extra")]
    [InlineData("10.0.3.7 GET /a 200 1 ")]
    [InlineData("10.0.3.7  GET /a 200 1")]
    [InlineData(" GET /a 200 1")]
    [InlineData("10.0.3.7  /a 200 1")]
    [InlineData("10.0.3.7 GET a 200 1")]
    [InlineData("10.0.3.7 GET ?a 200 1")]
    [InlineData("10.0.3.7 GET  200 1")]
    [InlineData("10.0.3.7 GET /a +20 1")]
    [InlineData("10.0.3.7 GET /a 0200 1")]
    [InlineData("10.0.3.7 GET /a 099 1")]
    [InlineData("10.0.3.7 GET /a 600 1")]
    [InlineData("10.0.3.7 GET /a 2x0 1")]
    [InlineData("10.0.3.7 GET /a 200 -1")]
    [InlineData("10.0.3.7 GET /a 200 --")]
    [InlineData("10.0.3.7 GET /a 200 1,000")]
    [InlineData("10.0.3.7 GET /a 200 ")]
    [InlineData("10.0.3.7 GET /a 200 9223372036854775808")]
    public void A_bad_line_is_only_counted(string line)
    {
        var s = new TrafficStats();
        s.Add(line + "\\n10.0.3.7 GET /good 200 5\\n" + line);
        Assert.Equal("/good 1/0/5 rejected 2", Show(s));
    }

    // Runs the text three times. Only the last run is measured: by then every path is known.
    static void NoGarbage(string text)
    {
        var s = new TrafficStats();
        s.Add(text);
        s.Add(text);
        long before = GC.GetAllocatedBytesForCurrentThread();
        s.Add(text);
        long bytes = GC.GetAllocatedBytesForCurrentThread() - before;
        int lines = text.Count(c => c == '\\n');
        var hint = bytes <= 32 * lines ? " (so few bytes per line: maybe StartsWith or EndsWith with a char, see the task)" : "";
        Assert.True(bytes == 0, $"Add allocated {bytes} bytes for {lines} lines, want 0{hint}");
    }

    [Fact]
    public void Good_lines_allocate_nothing()
    {
        var text = new StringBuilder();
        for (int i = 0; i < 300; i++) text.Append($"10.0.3.{i % 250} GET /api/item{i % 9}?id={i} {(i % 7 == 0 ? 500 : 200)} {i * 100}\\n");
        NoGarbage(text.ToString());
    }

    [Fact]
    public void Bad_lines_allocate_nothing() =>
        NoGarbage("GET\\n10.0.3.7 GET /a 200 1\\n10.0.3.7 GET /a 200 x\\n10.0.3.7 GET /unknown/path 999 1\\n10.0.3.7 GET /b 20 1 1 1 1 1 1 1 1 1 1\\n10.0.3.7 GET /new 200 99999999999999999999\\n");
}
` },
  solution: { "TrafficStats.cs": `using System.Globalization;

namespace Kata;

public sealed class PathStats
{
    public int Requests { get; set; }
    public int Errors { get; set; }
    public long Bytes { get; set; }
}

public sealed class TrafficStats
{
    readonly Dictionary<string, PathStats> paths = [];

    public IReadOnlyDictionary<string, PathStats> Paths => paths;

    /// <summary>The number of lines that could not be parsed.</summary>
    public int Rejected { get; private set; }

    public void Add(ReadOnlySpan<char> text)
    {
        var known = paths.GetAlternateLookup<ReadOnlySpan<char>>();
        foreach (var line in text.EnumerateLines())
        {
            if (line.IsEmpty) continue;
            if (!TryParse(line, out var path, out int status, out long bytes))
            {
                Rejected++;
                continue;
            }
            if (!known.TryGetValue(path, out var stats)) known[path] = stats = new PathStats();
            stats.Requests++;
            if (status >= 500) stats.Errors++;
            stats.Bytes += bytes;
        }
    }

    static bool TryParse(ReadOnlySpan<char> line, out ReadOnlySpan<char> path, out int status, out long bytes)
    {
        path = default;
        status = 0;
        bytes = 0;

        Span<Range> f = stackalloc Range[6]; // one more than allowed, to notice a sixth field
        if (line.Split(f, ' ') != 5) return false;
        ReadOnlySpan<char> client = line[f[0]], method = line[f[1]], target = line[f[2]], code = line[f[3]], size = line[f[4]];
        if (client.IsEmpty || method.IsEmpty || !target.StartsWith("/")) return false;

        int query = target.IndexOf('?');
        path = query < 0 ? target : target[..query];
        return code.Length == 3
            && int.TryParse(code, NumberStyles.None, CultureInfo.InvariantCulture, out status) && status is >= 100 and <= 599
            && (size is "-" || long.TryParse(size, NumberStyles.None, CultureInfo.InvariantCulture, out bytes));
    }
}
` },
  hints: [
    { en: `Split the work: <code>TryParse(line, out path, out status, out bytes)</code> that only looks, and <code>Add</code> that changes the state after everything was valid.`, he: `חלק את העבודה: <code>TryParse(line, out path, out status, out bytes)</code> שרק מסתכלת, ו-<code>Add</code> שמשנה את המצב אחרי שהכול תקין.` },
    { en: `<code>line.Split(ranges, ' ')</code> puts everything that is left into the last range. With room for <b>six</b> ranges, the result 5 means exactly five fields. Two spaces in a row give an empty field.`, he: `הקריאה <code>line.Split(ranges, ' ')</code> שמה את כל מה שנשאר בטווח האחרון. עם מקום ל-<b>שישה</b> טווחים, התוצאה 5 פירושה בדיוק חמישה שדות. שני רווחים ברצף נותנים שדה ריק.` },
    { en: `<code>NumberStyles.None</code> refuses signs, spaces and separators. For the dictionary: <code>paths.GetAlternateLookup&lt;ReadOnlySpan&lt;char&gt;&gt;()</code>, first <code>TryGetValue(path, ...)</code>, and <code>known[path] = new PathStats()</code> only for a new path.`, he: `הערך <code>NumberStyles.None</code> דוחה סימנים, רווחים ומפרידים. בשביל ה-dictionary: <code>paths.GetAlternateLookup&lt;ReadOnlySpan&lt;char&gt;&gt;()</code>, קודם <code>TryGetValue(path, ...)</code>, ורק לנתיב חדש <code>known[path] = new PathStats()</code>.` }
  ],
  after: {
    en: `<ul><li>Logs arrive as bytes. The next step is <code>ReadOnlySpan&lt;byte&gt;</code> with <code>PipeReader</code>: no decoding to UTF-16 at all. <code>int.TryParse</code> accepts UTF-8 bytes since .NET 8.</li><li>A <code>/orders/12345</code> with an id in the path makes a new key for every order. Memory grows, and so does the number of series in Prometheus. Replace ids by a template such as <code>/orders/{id}</code>.</li><li>A span can't be a field of a class and can't live across an <code>await</code>, because it may point to the stack. For async code pass <code>ReadOnlyMemory&lt;char&gt;</code> and take <code>.Span</code> inside.</li><li>Do this only on a hot path, and measure before and after: <code>[MemoryDiagnoser]</code> of BenchmarkDotNet shows the bytes per call, and <code>dotnet-counters</code> shows the allocation rate of a live process.</li></ul>`,
    he: `<ul><li>לוגים מגיעים כבתים. הצעד הבא הוא <code>ReadOnlySpan&lt;byte&gt;</code> עם <code>PipeReader</code>: בלי להמיר ל-UTF-16 בכלל. המתודה <code>int.TryParse</code> מקבלת בתים של UTF-8 מאז .NET 8.</li><li>נתיב כמו <code>/orders/12345</code> עם מזהה בתוכו יוצר מפתח חדש לכל הזמנה. הזיכרון גדל, וגם מספר ה-series ב-Prometheus. החלף מזהים בתבנית כמו <code>/orders/{id}</code>.</li><li>משתנה מסוג span לא יכול להיות שדה של class ולא יכול לעבור <code>await</code>, כי אולי הוא מצביע ל-stack. בקוד async העבר <code>ReadOnlyMemory&lt;char&gt;</code> וקח <code>.Span</code> בפנים.</li><li>עשה את זה רק ב-hot path, ומדוד לפני ואחרי: <code>[MemoryDiagnoser]</code> של BenchmarkDotNet מראה כמה בתים מוקצים בכל קריאה, ו-<code>dotnet-counters</code> מראה את קצב ההקצאות של תהליך חי.</li></ul>`
  }
},
{
  id: "cs-circuit-breaker", track: "csharp", level: 4, kind: "write", minutes: 45, lessons: ["arch-resilience"],
  title: { en: "A circuit breaker that is right about late answers", he: "circuit breaker שמתנהג נכון גם עם תשובות שמאחרות" },
  why: { en: "The recommendations service hangs, and with it every page of the shop, because each request waits 30 seconds for it. A home-made breaker helped, until slow answers from before the outage closed it again in the middle of the outage.", he: "שירות ההמלצות נתקע, ואיתו כל דף בחנות, כי כל בקשה מחכה לו 30 שניות. מנגנון circuit breaker ביתי עזר, עד שתשובות איטיות מלפני התקלה סגרו אותו שוב באמצע התקלה." },
  learn: {
    en: `<p>A breaker is a small state machine around a call:</p>
<pre>            N failures in a row              the open time is over
  Closed ----------------------&gt; Open ------------------------------&gt; HalfOpen
    ^                             ^                                     |   |
    |                             +------- the probe fails -------------+   |
    +------------------------------------- the probe succeeds --------------+</pre>
<p>The states are easy. The hard part is that calls take time, and the state changes while they run. Every call has two moments: <b>enter</b> (may I go?) and <b>leave</b> (what happened?). Take a lock only for these two, never during the call.</p>
<p>At <b>leave</b>, the answer may belong to a state that is long gone. Give each period a number, a <i>generation</i>. A call remembers the number it entered with:</p>
<pre>int mine; lock (gate) mine = generation;
var result = await work();
lock (gate) { if (mine == generation) Record(result); }     // else: old news</pre>
<p><code>time.GetTimestamp()</code> and <code>time.GetElapsedTime(start)</code> measure durations. They don't jump when somebody corrects the clock of the machine.</p>`,
    he: `<p>המנגנון circuit breaker הוא מכונת מצבים קטנה סביב קריאה:</p>
<pre>            N failures in a row              the open time is over
  Closed ----------------------&gt; Open ------------------------------&gt; HalfOpen
    ^                             ^                                     |   |
    |                             +------- the probe fails -------------+   |
    +------------------------------------- the probe succeeds --------------+</pre>
<p>המצבים קלים. הקושי הוא שקריאות לוקחות זמן, והמצב משתנה בזמן שהן רצות. לכל קריאה יש שני רגעים: <b>כניסה</b> (מותר לי?) ו<b>יציאה</b> (מה קרה?). קח מנעול רק לשני הרגעים האלה, ואף פעם לא בזמן הקריאה עצמה.</p>
<p>ברגע ה<b>יציאה</b>, אולי התשובה שייכת למצב שכבר מזמן נגמר. תן לכל תקופה מספר, <i>generation</i>. כל קריאה זוכרת את המספר שאיתו היא נכנסה:</p>
<pre>int mine; lock (gate) mine = generation;
var result = await work();
lock (gate) { if (mine == generation) Record(result); }     // else: old news</pre>
<p>המתודות <code>time.GetTimestamp()</code> ו-<code>time.GetElapsedTime(start)</code> מודדות משכי זמן. הן לא קופצות כשמישהו מתקן את השעון של המכונה.</p>`
  },
  task: {
    en: `<p>Write <code>CircuitBreaker</code>. It is used by many calls at once.</p><ul><li><b>Closed</b>: all calls go through, also in parallel. After <code>Failures</code> failed calls in a row the breaker opens. A success starts the count again from zero.</li><li><b>Open</b>, for <code>OpenFor</code>: every call gets a <code>CircuitOpenException</code> at once, without running <code>action</code>. <code>RetryAfter</code> is the time that is left.</li><li><b>HalfOpen</b>: starts by itself when the open time is over, and <code>State</code> shows it without any call. One call goes through as a probe. While it runs, others get a <code>CircuitOpenException</code> with <code>RetryAfter</code> zero.</li><li>The probe succeeds: closed, and the count and the open time start fresh. It fails: open again, twice as long as the last time, but never longer than <code>MaxOpenFor</code>.</li><li>A failure is any exception, a timeout too, with one exception: when the caller's <code>ct</code> is cancelled, an <code>OperationCanceledException</code> is neither a success nor a failure. If it was the probe, the next call is the new probe.</li><li>The result of a call that started before the last change of state is ignored. That covers a call from an earlier closed period as well.</li><li>The caller always gets the result or the original exception of <code>action</code>.</li></ul>`,
    he: `<p>כתוב את <code>CircuitBreaker</code>. הרבה קריאות משתמשות בו במקביל.</p><ul><li>במצב <b>Closed</b>: כל הקריאות עוברות, גם במקביל. אחרי <code>Failures</code> קריאות ברצף שנכשלו, הוא נפתח. הצלחה מתחילה את הספירה מאפס.</li><li>במצב <b>Open</b>, במשך <code>OpenFor</code>: כל קריאה מקבלת מיד <code>CircuitOpenException</code>, בלי להריץ את <code>action</code>. הערך <code>RetryAfter</code> הוא הזמן שנשאר.</li><li>המצב <b>HalfOpen</b> מתחיל מעצמו כשזמן הפתיחה נגמר, ו-<code>State</code> מראה אותו גם בלי שום קריאה. קריאה אחת עוברת בתור בדיקה. בזמן שהיא רצה, האחרות מקבלות <code>CircuitOpenException</code> עם <code>RetryAfter</code> אפס.</li><li>הבדיקה הצליחה: Closed, והספירה וזמן הפתיחה מתחילים מחדש. היא נכשלה: שוב Open, למשך זמן כפול מהפעם הקודמת, אבל אף פעם לא יותר מ-<code>MaxOpenFor</code>.</li><li>כישלון הוא כל חריגה, גם timeout, חוץ ממקרה אחד: כשה-<code>ct</code> של הקורא בוטל, <code>OperationCanceledException</code> היא לא הצלחה ולא כישלון. אם זו הייתה הבדיקה, הקריאה הבאה היא הבדיקה החדשה.</li><li>מתעלמים מתוצאה של קריאה שהתחילה לפני שינוי המצב האחרון. זה כולל גם קריאה מתקופת Closed קודמת.</li><li>הקורא תמיד מקבל את התוצאה או את החריגה המקורית של <code>action</code>.</li></ul>`
  },
  files: { "CircuitBreaker.cs": `namespace Kata;

public enum CircuitState { Closed, Open, HalfOpen }

public record BreakerOptions(int Failures, TimeSpan OpenFor, TimeSpan MaxOpenFor);

public class CircuitOpenException(TimeSpan retryAfter) : Exception($"the circuit is open, retry after {retryAfter}")
{
    public TimeSpan RetryAfter { get; } = retryAfter;
}

public class CircuitBreaker(BreakerOptions options, TimeProvider time)
{
    int failures;
    long openedAt;

    public CircuitState State => failures >= options.Failures ? CircuitState.Open : CircuitState.Closed;

    public async Task<T> ExecuteAsync<T>(Func<CancellationToken, Task<T>> action, CancellationToken ct)
    {
        if (State == CircuitState.Open && time.GetElapsedTime(openedAt) < options.OpenFor)
            throw new CircuitOpenException(options.OpenFor);
        try
        {
            var result = await action(ct);
            failures = 0;
            return result;
        }
        catch
        {
            failures++;
            openedAt = time.GetTimestamp();
            throw;
        }
    }
}
` },
  tests: { "CircuitBreakerTests.cs": `using Kata;

public class CircuitBreakerTests
{
    static TimeSpan S(double seconds) => TimeSpan.FromSeconds(seconds);

    readonly FakeTime time = new();
    readonly CircuitBreaker breaker;
    int ran;

    public CircuitBreakerTests() => breaker = new(new BreakerOptions(Failures: 3, OpenFor: S(10), MaxOpenFor: S(35)), time);

    // A call that runs until the test ends it.
    (TaskCompletionSource<string> End, Task<string> Call) Slow(CancellationToken ct = default)
    {
        var end = new TaskCompletionSource<string>(TaskCreationOptions.RunContinuationsAsynchronously);
        return (end, breaker.ExecuteAsync(token => { ran++; return end.Task.WaitAsync(token); }, ct));
    }

    async Task Succeed() => Assert.Equal("ok", await breaker.ExecuteAsync(async _ => { ran++; await Task.Yield(); return "ok"; }, default));

    async Task Fail(int times = 1)
    {
        for (int i = 0; i < times; i++)
            await Assert.ThrowsAsync<HttpRequestException>(() => breaker.ExecuteAsync<string>(async _ => { ran++; await Task.Yield(); throw new HttpRequestException("503"); }, default));
    }

    async Task Rejected(double retryAfter)
    {
        int before = ran;
        var e = await Assert.ThrowsAsync<CircuitOpenException>(() => breaker.ExecuteAsync(_ => { ran++; return Task.FromResult("ok"); }, default));
        Assert.Equal(S(retryAfter), e.RetryAfter);
        Assert.True(ran == before, "action ran although the call was rejected");
    }

    void Is(CircuitState state) => Assert.Equal(state, breaker.State);

    [Fact]
    public async Task Opens_after_failures_in_a_row()
    {
        await Fail(2);
        await Succeed();
        await Fail(2);
        Is(CircuitState.Closed);
        await Fail();
        Is(CircuitState.Open);
        await Rejected(10);
        await time.Advance(S(4));
        await Rejected(6);
    }

    [Fact]
    public async Task Parallel_calls_go_through_while_closed()
    {
        var calls = Enumerable.Range(0, 5).Select(_ => Slow()).ToList();
        Assert.Equal(5, ran);
        foreach (var (end, call) in calls) { end.SetResult("ok"); Assert.Equal("ok", await call); }
        Is(CircuitState.Closed);
    }

    [Fact]
    public async Task One_probe_closes_it_again()
    {
        await Fail(3);
        await time.Advance(S(9.9));
        Is(CircuitState.Open);
        await time.Advance(S(0.1));
        Is(CircuitState.HalfOpen);
        var (end, probe) = Slow();
        await Rejected(0);
        await time.Advance(S(60));
        await Rejected(0); // a slow probe is still the only one
        end.SetResult("ok");
        Assert.Equal("ok", await probe);
        Is(CircuitState.Closed);
        await Fail(2); // the count starts from zero
        Is(CircuitState.Closed);
        await Fail();
        Is(CircuitState.Open);
    }

    [Fact]
    public async Task A_failed_probe_doubles_the_open_time()
    {
        await Fail(3);
        foreach (var wait in new[] { 10, 20, 35, 35 })
        {
            await Rejected(wait);
            await time.Advance(S(wait));
            Is(CircuitState.HalfOpen);
            await Fail(); // one is enough
            Is(CircuitState.Open);
        }
        await time.Advance(S(35));
        await Succeed();
        await Fail(3);
        await Rejected(10); // after a success the open time starts from the beginning
    }

    [Fact]
    public async Task A_cancelled_call_counts_as_nothing()
    {
        await Fail(2);
        using var cts = new CancellationTokenSource();
        var (_, call) = Slow(cts.Token);
        cts.Cancel();
        await Assert.ThrowsAnyAsync<OperationCanceledException>(() => call);
        Is(CircuitState.Closed);
        await Fail(); // the third in a row: the cancelled one did not reset the count
        Is(CircuitState.Open);
    }

    [Fact]
    public async Task A_cancelled_probe_makes_room_for_another()
    {
        await Fail(3);
        await time.Advance(S(10));
        using var cts = new CancellationTokenSource();
        var (_, probe) = Slow(cts.Token);
        cts.Cancel();
        await Assert.ThrowsAnyAsync<OperationCanceledException>(() => probe);
        Is(CircuitState.HalfOpen);
        await Succeed();
        Is(CircuitState.Closed);
    }

    [Fact]
    public async Task A_timeout_is_a_failure()
    {
        for (int i = 0; i < 3; i++)
            await Assert.ThrowsAsync<TaskCanceledException>(() => breaker.ExecuteAsync<string>(_ => throw new TaskCanceledException("HttpClient.Timeout"), default));
        Is(CircuitState.Open);
    }

    [Fact]
    public async Task Late_answers_do_not_change_an_open_circuit()
    {
        var (goodEnd, good) = Slow();
        var (badEnd, bad) = Slow();
        await Fail(3);
        await time.Advance(S(5));
        goodEnd.SetResult("late");
        Assert.Equal("late", await good);
        Is(CircuitState.Open);
        badEnd.SetException(new HttpRequestException("late"));
        await Assert.ThrowsAsync<HttpRequestException>(() => bad);
        await Rejected(5);
    }

    [Fact]
    public async Task Late_answers_do_not_decide_for_the_probe()
    {
        var (goodEnd, good) = Slow();
        var (badEnd, bad) = Slow();
        await Fail(3);
        await time.Advance(S(10));
        var (end, probe) = Slow();
        goodEnd.SetResult("late");
        await good;
        await Rejected(0);
        badEnd.SetException(new HttpRequestException("late"));
        await Assert.ThrowsAsync<HttpRequestException>(() => bad);
        await Rejected(0);
        end.SetResult("ok");
        await probe;
        Is(CircuitState.Closed);
    }

    [Fact]
    public async Task Late_failures_do_not_count_in_the_next_closed_period()
    {
        var old = new[] { Slow(), Slow(), Slow() };
        await Fail(3);
        await time.Advance(S(10));
        await Succeed();
        foreach (var (end, call) in old)
        {
            end.SetException(new HttpRequestException("late"));
            await Assert.ThrowsAsync<HttpRequestException>(() => call);
        }
        Is(CircuitState.Closed);
    }
}
`, "FakeTime.cs": `/// <summary>A clock that moves only when a test moves it. Task.Delay, WaitAsync and CancellationTokenSource accept it.</summary>
public class FakeTime : TimeProvider
{
    DateTimeOffset now = new(2030, 1, 1, 0, 0, 0, TimeSpan.Zero);
    readonly List<Timer> timers = [];

    public override DateTimeOffset GetUtcNow() => now;
    public override long GetTimestamp() => now.Ticks;
    public override long TimestampFrequency => TimeSpan.TicksPerSecond;
    public override ITimer CreateTimer(TimerCallback callback, object? state, TimeSpan dueTime, TimeSpan period)
    {
        var t = new Timer(this, () => callback(state));
        t.Change(dueTime, period);
        timers.Add(t);
        return t;
    }

    /// <summary>Lets all the work that is ready run, without moving the clock.</summary>
    public static async Task Settle() { for (int i = 0; i < 30; i++) await Task.Yield(); }

    public async Task Advance(TimeSpan by)
    {
        var end = now + by;
        await Settle();
        while (Next() is { } t && t.Due <= end) await Fire(t);
        now = end;
        await Settle();
    }

    /// <summary>Moves the clock from timer to timer until the task ends. Returns how long it took on this clock.</summary>
    public async Task<TimeSpan> Finish(Task task)
    {
        var start = now;
        await Settle();
        for (int i = 0; i < 1000 && !task.IsCompleted && Next() is { } t; i++) await Fire(t);
        Assert.True(task.IsCompleted, $"the task is still not complete after {now - start}, and no timer is set that could end it");
        return now - start;
    }

    Timer? Next() => timers.Where(t => t.Due != null).MinBy(t => t.Due);
    async Task Fire(Timer t)
    {
        if (t.Due > now) now = t.Due!.Value;
        t.Due = null;
        t.Run();
        await Settle();
    }

    class Timer(FakeTime clock, Action run) : ITimer
    {
        public DateTimeOffset? Due;
        public readonly Action Run = run;
        public bool Change(TimeSpan dueTime, TimeSpan period) { Due = dueTime == Timeout.InfiniteTimeSpan ? null : clock.now + dueTime; return true; }
        public void Dispose() { Due = null; clock.timers.Remove(this); }
        public ValueTask DisposeAsync() { Dispose(); return default; }
    }
}
` },
  solution: { "CircuitBreaker.cs": `namespace Kata;

public enum CircuitState { Closed, Open, HalfOpen }

public record BreakerOptions(int Failures, TimeSpan OpenFor, TimeSpan MaxOpenFor);

public class CircuitOpenException(TimeSpan retryAfter) : Exception($"the circuit is open, retry after {retryAfter}")
{
    public TimeSpan RetryAfter { get; } = retryAfter;
}

public class CircuitBreaker(BreakerOptions options, TimeProvider time)
{
    enum Outcome { Success, Failure, Cancelled }

    readonly Lock gate = new();
    bool closed = true, probing;
    int failures;
    int generation; // grows every time the circuit opens or closes
    long openedAt;
    TimeSpan openFor = options.OpenFor;

    public CircuitState State
    {
        get { lock (gate) return closed ? CircuitState.Closed : TimeLeft() > TimeSpan.Zero ? CircuitState.Open : CircuitState.HalfOpen; }
    }

    public async Task<T> ExecuteAsync<T>(Func<CancellationToken, Task<T>> action, CancellationToken ct)
    {
        int mine = Enter();
        var outcome = Outcome.Failure;
        try
        {
            var result = await action(ct);
            outcome = Outcome.Success;
            return result;
        }
        catch (OperationCanceledException) when (ct.IsCancellationRequested)
        {
            outcome = Outcome.Cancelled;
            throw;
        }
        finally
        {
            Leave(mine, outcome);
        }
    }

    int Enter()
    {
        lock (gate)
        {
            if (closed) return generation;
            var left = TimeLeft();
            if (left > TimeSpan.Zero || probing) throw new CircuitOpenException(left);
            probing = true;
            return generation;
        }
    }

    void Leave(int mine, Outcome outcome)
    {
        lock (gate)
        {
            if (mine != generation) return; // from an earlier period
            switch (outcome)
            {
                case Outcome.Success when probing:
                    closed = true;
                    probing = false;
                    failures = 0;
                    openFor = options.OpenFor;
                    generation++;
                    break;
                case Outcome.Success:
                    failures = 0;
                    break;
                case Outcome.Failure when probing:
                    var twice = openFor * 2;
                    Open(twice < options.MaxOpenFor ? twice : options.MaxOpenFor);
                    break;
                case Outcome.Failure when ++failures >= options.Failures:
                    Open(options.OpenFor);
                    break;
                case Outcome.Cancelled:
                    probing = false;
                    break;
            }
        }
    }

    void Open(TimeSpan duration)
    {
        closed = probing = false;
        openFor = duration;
        openedAt = time.GetTimestamp();
        generation++;
    }

    TimeSpan TimeLeft()
    {
        var left = openFor - time.GetElapsedTime(openedAt);
        return left > TimeSpan.Zero ? left : TimeSpan.Zero;
    }
}
` },
  hints: [
    { en: `Write two methods with a lock, <code>Enter()</code> that returns a number or throws, and <code>Leave(number, outcome)</code>. <code>ExecuteAsync</code> only connects them with try, catch and finally.`, he: `כתוב שתי מתודות עם מנעול: <code>Enter()</code> שמחזירה מספר או זורקת, ו-<code>Leave(number, outcome)</code>. המתודה <code>ExecuteAsync</code> רק מחברת ביניהן עם try, catch ו-finally.` },
    { en: `Don't store "HalfOpen". Compute it: not closed, and the open time has passed. Store only <code>closed</code>, <code>probing</code>, <code>openedAt</code> and the current open time.`, he: `אל תשמור HalfOpen כמצב. חשב אותו: לא Closed, וזמן הפתיחה עבר. שמור רק את <code>closed</code>, <code>probing</code>, <code>openedAt</code> ואת זמן הפתיחה הנוכחי.` },
    { en: `Increase <code>generation</code> when it opens and when it closes. <code>Leave</code> returns at once if the number is not the current one. There are three outcomes, and "cancelled" only sets <code>probing = false</code>.`, he: `הגדל את <code>generation</code> כשהוא נפתח וכשהוא נסגר. המתודה <code>Leave</code> חוזרת מיד אם המספר הוא לא הנוכחי. יש שלוש תוצאות אפשריות, ו"בוטל" רק קובע <code>probing = false</code>.` }
  ],
  after: {
    en: `<ul><li>"N in a row" is good for low traffic. With many calls, one success in the middle keeps the count at zero during a 90% outage. Polly 8 therefore uses a failure <b>ratio</b> over a time window, with a minimum number of calls.</li><li>Count only what says that the service is ill: 5xx, timeouts, connection errors. A 404 or a 400 is an answer, and must not open the circuit.</li><li>Order with retries: the retry goes outside and the breaker inside, so each attempt is counted and an open circuit ends the loop. The attempt timeout is the innermost.</li><li>Every pod has its own breaker, and that is usually right. Decide what the page shows while it is open: without a fallback, a breaker only fails faster. Export <code>State</code> as a metric.</li></ul>`,
    he: `<ul><li>"N ברצף" טוב לתעבורה נמוכה. כשיש הרבה קריאות, הצלחה אחת באמצע מאפסת את הספירה גם בתקלה של 90%. לכן Polly 8 משתמש ב<b>יחס</b> כישלונות בתוך חלון זמן, עם מינימום של קריאות.</li><li>ספור רק מה שאומר שהשירות חולה: 5xx, timeouts, שגיאות חיבור. תשובת 404 או 400 היא תשובה, ואסור לה לפתוח את המעגל.</li><li>הסדר עם retry: ה-retry בחוץ וה-breaker בפנים, כך שכל ניסיון נספר, ומעגל פתוח מסיים את הלולאה. ה-timeout של ניסיון בודד נמצא הכי בפנים.</li><li>לכל Pod יש circuit breaker משלו, ובדרך כלל זה נכון. החלט מה הדף מציג כשהוא פתוח: בלי fallback הוא רק נכשל מהר יותר. פרסם את <code>State</code> כמטריקה.</li></ul>`
  }
},
{
  id: "cs-async-cache", track: "csharp", level: 4, kind: "fix", minutes: 45, lessons: ["pr-async-await","lang-csharp-hands-on"],
  title: { en: "The GetOrAdd cache that remembers failures", he: "cache של GetOrAdd שזוכר כישלונות" },
  why: { en: "A cache in one line, <code>GetOrAdd(key, load)</code>, went to production. One user closed the browser while the value was loading, and from then on everybody got \"A task was canceled\", for that key, until the pod was restarted.", he: "cache בשורה אחת, <code>GetOrAdd(key, load)</code>, עלה ל-production. משתמש אחד סגר את הדפדפן בזמן שהערך נטען, ומאז כולם קיבלו A task was canceled על המפתח הזה, עד שהפעילו את ה-Pod מחדש." },
  learn: {
    en: `<p>To stop a stampede, store the <b>task</b> and not the value: everybody who asks during the load gets the same task. This brings three new questions.</p>
<p><b>Who owns the work?</b> Not the first caller. Give the shared task its own <code>CancellationTokenSource</code>, and let every caller wait with its own token:</p>
<pre>Task&lt;Report&gt; shared = Task.Run(() =&gt; BuildAsync(own.Token));
return await shared.WaitAsync(ct);      // ct ends this wait, not the work</pre>
<p><b>When does the work stop?</b> When nobody waits any more. Count the callers, down in a <code>finally</code>, and the last one who leaves cancels the source.</p>
<p><b>Is this entry still mine?</b> After an <code>await</code> the world has changed: the entry may have been removed, or replaced by a newer one. Compare before you touch it:</p>
<pre>lock (gate)
{
    if (map.TryGetValue(key, out var now) &amp;&amp; ReferenceEquals(now, mine)) map.Remove(key);
}</pre>
<p>You can't <code>await</code> inside a <code>lock</code>, and you should not call foreign code there. Take the lock, change the state, leave, and then do the slow thing.</p>`,
    he: `<p>כדי לעצור הסתערות על ה-backend, שומרים את ה-<b>Task</b> ולא את הערך: כל מי ששואל בזמן הטעינה מקבל את אותו Task. מכאן עולות שלוש שאלות חדשות.</p>
<p><b>של מי העבודה?</b> לא של הקורא הראשון. תן ל-Task המשותף <code>CancellationTokenSource</code> משלו, ותן לכל קורא לחכות עם ה-token שלו:</p>
<pre>Task&lt;Report&gt; shared = Task.Run(() =&gt; BuildAsync(own.Token));
return await shared.WaitAsync(ct);      // ct ends this wait, not the work</pre>
<p><b>מתי העבודה נעצרת?</b> כשאף אחד כבר לא מחכה. ספור את הקוראים, הורד את המונה בתוך <code>finally</code>, והאחרון שעוזב מבטל את המקור.</p>
<p><b>האם הרשומה הזאת עדיין שלי?</b> אחרי <code>await</code> העולם השתנה: אולי הסירו את הרשומה, או החליפו אותה בחדשה. השווה לפני שאתה נוגע בה:</p>
<pre>lock (gate)
{
    if (map.TryGetValue(key, out var now) &amp;&amp; ReferenceEquals(now, mine)) map.Remove(key);
}</pre>
<p>אי אפשר לעשות <code>await</code> בתוך <code>lock</code>, ולא כדאי לקרוא משם לקוד זר. קח את המנעול, שנה את המצב, צא, ורק אז עשה את הדבר האיטי.</p>`
  },
  task: {
    en: `<p>Fix <code>AsyncCache</code>. Keep the public signatures.</p><ul><li>A loaded value is served for <code>ttl</code>, counted from the end of its load on <code>time</code>. At exactly <code>ttl</code> it has expired.</li><li>Calls for the same key share one running load. Different keys don't wait for each other.</li><li>A failed load, also one that throws before its first <code>await</code>, gives its exception to everyone who waits for it. It is not kept: the next call loads again.</li><li>When the <code>ct</code> of a caller is cancelled, only that caller stops at once with an <code>OperationCanceledException</code>. The load goes on for the others.</li><li>When <b>all</b> callers of a running load have been cancelled, the token that <code>load</code> got is cancelled. A call that comes after that starts a new load, also if the old one has not ended yet.</li><li><code>Invalidate(key)</code> drops the value. A load that is running still answers the callers it already has, but a later call never gets its result: it starts a new load.</li><li>A load that was given up or invalidated never overwrites a newer value, no matter when it ends.</li></ul>`,
    he: `<p>תקן את <code>AsyncCache</code>. אל תשנה את החתימות הציבוריות.</p><ul><li>ערך שנטען מוגש במשך <code>ttl</code>, שנמדד מסוף הטעינה לפי <code>time</code>. בדיוק ב-<code>ttl</code> הוא כבר פג.</li><li>קריאות לאותו מפתח חולקות טעינה אחת. מפתחות שונים לא מחכים זה לזה.</li><li>טעינה שנכשלה, גם אם זרקה לפני ה-<code>await</code> הראשון, נותנת את החריגה לכל מי שמחכה לה. היא לא נשמרת: הקריאה הבאה טוענת שוב.</li><li>כשה-<code>ct</code> של קורא מתבטל, רק הוא נעצר מיד עם <code>OperationCanceledException</code>. הטעינה ממשיכה בשביל האחרים.</li><li>כש<b>כל</b> הקוראים של טעינה פעילה בוטלו, ה-token ש-<code>load</code> קיבלה מתבטל. קריאה שמגיעה אחרי זה מתחילה טעינה חדשה, גם אם הישנה עוד לא הסתיימה.</li><li>המתודה <code>Invalidate(key)</code> מוחקת את הערך. טעינה שרצה עדיין עונה לקוראים שכבר יש לה, אבל קריאה מאוחרת יותר אף פעם לא מקבלת את התוצאה שלה: היא מתחילה טעינה חדשה.</li><li>טעינה שוויתרו עליה או שביטלו את תוקפה אף פעם לא דורסת ערך חדש יותר, לא משנה מתי היא מסתיימת.</li></ul>`
  },
  files: { "AsyncCache.cs": `using System.Collections.Concurrent;

namespace Kata;

public class AsyncCache<TValue>(Func<string, CancellationToken, Task<TValue>> load, TimeSpan ttl, TimeProvider time)
{
    readonly ConcurrentDictionary<string, Task<TValue>> tasks = new();

    public Task<TValue> GetAsync(string key, CancellationToken ct = default) =>
        tasks.GetOrAdd(key, k => load(k, ct));

    public void Invalidate(string key) => tasks.TryRemove(key, out _);
}
` },
  tests: { "AsyncCacheTests.cs": `using Kata;

public class AsyncCacheTests
{
    // Every load waits until the test completes it by hand. It doesn't end by itself when its token is cancelled.
    class Load(string key, CancellationToken token)
    {
        public readonly string Key = key;
        public readonly CancellationToken Token = token;
        public readonly TaskCompletionSource<string> End = new(TaskCreationOptions.RunContinuationsAsynchronously);
    }

    readonly FakeTime time = new();
    readonly List<Load> loads = [];
    readonly AsyncCache<string> cache;

    public AsyncCacheTests() => cache = new(async (key, ct) =>
    {
        var l = new Load(key, ct);
        loads.Add(l);
        return await l.End.Task;
    }, TimeSpan.FromMinutes(1), time);

    void WantLoads(int n, string when) => Assert.True(loads.Count == n, $"{loads.Count} loads {when}, want {n}");

    static async Task<string> Now(Task<string> call)
    {
        await FakeTime.Settle();
        Assert.True(call.IsCompleted, "the call is still waiting, but it should have ended by now");
        return await call;
    }

    [Fact]
    public async Task One_load_for_many_callers()
    {
        var shop = Enumerable.Range(0, 50).Select(_ => cache.GetAsync("shop")).ToList();
        var cart = cache.GetAsync("cart");
        await FakeTime.Settle();
        WantLoads(2, "for 51 calls with 2 keys");
        loads.Single(l => l.Key == "cart").End.SetResult("c1");
        Assert.Equal("c1", await Now(cart));
        loads.Single(l => l.Key == "shop").End.SetResult("s1");
        foreach (var call in shop) Assert.Equal("s1", await Now(call));
        Assert.Equal("s1", await Now(cache.GetAsync("shop")));
        WantLoads(2, "after a call for a value that is there");
    }

    [Fact]
    public async Task The_ttl_starts_when_the_load_ends()
    {
        var first = cache.GetAsync("shop");
        await time.Advance(TimeSpan.FromSeconds(50));
        loads[0].End.SetResult("v1");
        await Now(first);
        await time.Advance(TimeSpan.FromSeconds(59));
        Assert.Equal("v1", await Now(cache.GetAsync("shop")));
        await time.Advance(TimeSpan.FromSeconds(1));
        var second = cache.GetAsync("shop");
        await FakeTime.Settle();
        WantLoads(2, "after exactly one ttl");
        loads[1].End.SetResult("v2");
        Assert.Equal("v2", await Now(second));
    }

    [Fact]
    public async Task A_failure_is_shared_but_not_kept()
    {
        var calls = new[] { cache.GetAsync("shop"), cache.GetAsync("shop") };
        await FakeTime.Settle();
        loads[0].End.SetException(new HttpRequestException("503"));
        foreach (var call in calls) await Assert.ThrowsAsync<HttpRequestException>(() => Now(call));
        var again = cache.GetAsync("shop");
        await FakeTime.Settle();
        WantLoads(2, "after a failure and a new call");
        loads[1].End.SetResult("v2");
        Assert.Equal("v2", await Now(again));
    }

    [Fact]
    public async Task A_load_that_throws_at_once()
    {
        int n = 0;
        var c = new AsyncCache<string>((_, _) => ++n == 1 ? throw new FormatException("bad key") : Task.FromResult("v2"), TimeSpan.FromMinutes(1), time);
        await Assert.ThrowsAsync<FormatException>(() => Now(c.GetAsync("shop")));
        Assert.Equal("v2", await Now(c.GetAsync("shop")));
    }

    [Fact]
    public async Task One_caller_leaves()
    {
        using var cts = new CancellationTokenSource();
        var leaves = cache.GetAsync("shop", cts.Token);
        var stays = cache.GetAsync("shop");
        await FakeTime.Settle();
        cts.Cancel();
        await Assert.ThrowsAnyAsync<OperationCanceledException>(() => Now(leaves));
        Assert.False(loads[0].Token.IsCancellationRequested, "the load was cancelled, but another caller still waits for it");
        loads[0].End.SetResult("v1");
        Assert.Equal("v1", await Now(stays));
        Assert.Equal("v1", await Now(cache.GetAsync("shop")));
        WantLoads(1, "in total");
    }

    [Fact]
    public async Task All_callers_leave()
    {
        using var a = new CancellationTokenSource();
        using var b = new CancellationTokenSource();
        var calls = new[] { cache.GetAsync("shop", a.Token), cache.GetAsync("shop", b.Token) };
        await FakeTime.Settle();
        a.Cancel();
        b.Cancel();
        foreach (var call in calls) await Assert.ThrowsAnyAsync<OperationCanceledException>(() => Now(call));
        Assert.True(loads[0].Token.IsCancellationRequested, "nobody waits for the load any more, but its token is not cancelled");

        var fresh = cache.GetAsync("shop");
        await FakeTime.Settle();
        WantLoads(2, "after a new call");
        loads[1].End.SetResult("new");
        Assert.Equal("new", await Now(fresh));
        loads[0].End.SetResult("old"); // it ignored its token and ends late
        await FakeTime.Settle();
        Assert.Equal("new", await Now(cache.GetAsync("shop")));
    }

    [Fact]
    public async Task Invalidate_drops_a_value()
    {
        cache.Invalidate("never seen");
        var first = cache.GetAsync("shop");
        await FakeTime.Settle();
        loads[0].End.SetResult("v1");
        await Now(first);
        cache.Invalidate("shop");
        _ = cache.GetAsync("shop");
        await FakeTime.Settle();
        WantLoads(2, "after Invalidate and a new call");
    }

    [Fact]
    public async Task Invalidate_during_a_load()
    {
        var before = cache.GetAsync("shop");
        await FakeTime.Settle();
        cache.Invalidate("shop");
        Assert.False(loads[0].Token.IsCancellationRequested, "the load was cancelled, but a caller still waits for it");
        var after = cache.GetAsync("shop");
        await FakeTime.Settle();
        WantLoads(2, "after Invalidate during a load");
        loads[1].End.SetResult("new");
        Assert.Equal("new", await Now(after));
        loads[0].End.SetResult("old");
        Assert.Equal("old", await Now(before));
        Assert.Equal("new", await Now(cache.GetAsync("shop")));
        WantLoads(2, "in total");
    }

    [Fact]
    public async Task An_old_failure_does_not_remove_the_new_value()
    {
        var before = cache.GetAsync("shop");
        await FakeTime.Settle();
        cache.Invalidate("shop");
        var after = cache.GetAsync("shop");
        await FakeTime.Settle();
        loads[^1].End.SetResult("new");
        await Now(after);
        loads[0].End.TrySetException(new HttpRequestException("503"));
        await Assert.ThrowsAsync<HttpRequestException>(() => Now(before));
        Assert.Equal("new", await Now(cache.GetAsync("shop")));
        WantLoads(2, "in total");
    }
}
`, "FakeTime.cs": `/// <summary>A clock that moves only when a test moves it. Task.Delay, WaitAsync and CancellationTokenSource accept it.</summary>
public class FakeTime : TimeProvider
{
    DateTimeOffset now = new(2030, 1, 1, 0, 0, 0, TimeSpan.Zero);
    readonly List<Timer> timers = [];

    public override DateTimeOffset GetUtcNow() => now;
    public override long GetTimestamp() => now.Ticks;
    public override long TimestampFrequency => TimeSpan.TicksPerSecond;
    public override ITimer CreateTimer(TimerCallback callback, object? state, TimeSpan dueTime, TimeSpan period)
    {
        var t = new Timer(this, () => callback(state));
        t.Change(dueTime, period);
        timers.Add(t);
        return t;
    }

    /// <summary>Lets all the work that is ready run, without moving the clock.</summary>
    public static async Task Settle() { for (int i = 0; i < 30; i++) await Task.Yield(); }

    public async Task Advance(TimeSpan by)
    {
        var end = now + by;
        await Settle();
        while (Next() is { } t && t.Due <= end) await Fire(t);
        now = end;
        await Settle();
    }

    /// <summary>Moves the clock from timer to timer until the task ends. Returns how long it took on this clock.</summary>
    public async Task<TimeSpan> Finish(Task task)
    {
        var start = now;
        await Settle();
        for (int i = 0; i < 1000 && !task.IsCompleted && Next() is { } t; i++) await Fire(t);
        Assert.True(task.IsCompleted, $"the task is still not complete after {now - start}, and no timer is set that could end it");
        return now - start;
    }

    Timer? Next() => timers.Where(t => t.Due != null).MinBy(t => t.Due);
    async Task Fire(Timer t)
    {
        if (t.Due > now) now = t.Due!.Value;
        t.Due = null;
        t.Run();
        await Settle();
    }

    class Timer(FakeTime clock, Action run) : ITimer
    {
        public DateTimeOffset? Due;
        public readonly Action Run = run;
        public bool Change(TimeSpan dueTime, TimeSpan period) { Due = dueTime == Timeout.InfiniteTimeSpan ? null : clock.now + dueTime; return true; }
        public void Dispose() { Due = null; clock.timers.Remove(this); }
        public ValueTask DisposeAsync() { Dispose(); return default; }
    }
}
` },
  solution: { "AsyncCache.cs": `namespace Kata;

public class AsyncCache<TValue>(Func<string, CancellationToken, Task<TValue>> load, TimeSpan ttl, TimeProvider time)
{
    class Entry
    {
        public required Task<TValue> Task;
        public readonly CancellationTokenSource Stop = new();
        public int Waiting;
        public long? LoadedAt; // null while the load is running
    }

    readonly Lock gate = new();
    readonly Dictionary<string, Entry> entries = [];

    public async Task<TValue> GetAsync(string key, CancellationToken ct = default)
    {
        Entry? e;
        lock (gate)
        {
            if (!entries.TryGetValue(key, out e) || e.LoadedAt is { } at && time.GetElapsedTime(at) >= ttl)
                entries[key] = e = Start(key);
            e.Waiting++;
        }
        try
        {
            return await e.Task.WaitAsync(ct);
        }
        finally
        {
            bool giveUp;
            lock (gate)
            {
                giveUp = --e.Waiting == 0 && !e.Task.IsCompleted;
                if (giveUp) RemoveIfCurrent(key, e);
            }
            if (giveUp) e.Stop.Cancel(); // outside the lock: it runs foreign callbacks
        }
    }

    public void Invalidate(string key)
    {
        lock (gate) entries.Remove(key);
    }

    // Runs with the lock held. Task.Run makes sure that load itself doesn't.
    Entry Start(string key)
    {
        var started = new TaskCompletionSource<Entry>(TaskCreationOptions.RunContinuationsAsynchronously);
        var e = new Entry { Task = Task.Run(async () => await LoadAsync(key, await started.Task)) };
        started.SetResult(e);
        return e;
    }

    async Task<TValue> LoadAsync(string key, Entry e)
    {
        try
        {
            var value = await load(key, e.Stop.Token);
            lock (gate) e.LoadedAt = time.GetTimestamp();
            return value;
        }
        catch
        {
            lock (gate) RemoveIfCurrent(key, e);
            throw;
        }
    }

    void RemoveIfCurrent(string key, Entry e)
    {
        if (entries.TryGetValue(key, out var now) && ReferenceEquals(now, e)) entries.Remove(key);
    }
}
` },
  hints: [
    { en: `Make an <code>Entry</code> class: the task, its own <code>CancellationTokenSource</code>, the number of callers that wait, and the time when the load ended. One lock protects the dictionary and the fields.`, he: `כתוב class בשם <code>Entry</code>: ה-Task, ה-<code>CancellationTokenSource</code> שלו, מספר הקוראים שמחכים, והזמן שבו הטעינה הסתיימה. מנעול אחד מגן על ה-dictionary ועל השדות.` },
    { en: `Never write a value "into the key". The value lives in its own <code>Entry</code>, so an old load can only change its own entry, and that one is no longer in the dictionary.`, he: `אף פעם אל תכתוב ערך "לתוך המפתח". הערך חי בתוך ה-<code>Entry</code> שלו, ולכן טעינה ישנה יכולה לשנות רק את הרשומה של עצמה, וזו כבר לא נמצאת ב-dictionary.` },
    { en: `In <code>GetAsync</code>: under the lock find or start an entry and do <code>Waiting++</code>. Outside, <code>try { return await e.Task.WaitAsync(ct); }</code>. In <code>finally</code>, under the lock: when <code>--Waiting</code> is 0 and the task is not complete, remove the entry if it is still the current one. Then cancel its source.`, he: `בתוך <code>GetAsync</code>: תחת המנעול מצא או התחל רשומה ועשה <code>Waiting++</code>. מחוץ לו, <code>try { return await e.Task.WaitAsync(ct); }</code>. בתוך <code>finally</code>, תחת המנעול: אם <code>--Waiting</code> הוא 0 וה-Task לא הסתיים, הסר את הרשומה אם היא עדיין הנוכחית. אחר כך בטל את המקור שלה.` }
  ],
  after: {
    en: `<ul><li><code>ConcurrentDictionary.GetOrAdd</code> is atomic for the entry, not for the factory: two threads can both run it, and one result is thrown away. A <code>Lazy&lt;Task&lt;T&gt;&gt;</code> fixes that, but it also keeps a failed task for ever.</li><li><code>IMemoryCache.GetOrCreateAsync</code> doesn't protect against a stampede. <code>HybridCache</code> (package <code>Microsoft.Extensions.Caching.Hybrid</code>) does, with a second level in Redis.</li><li><code>HybridCache</code> joins the callers inside one process only. For work that is really expensive across many pods you need a distributed lock, or a refresh by one background job.</li><li>This cache never removes keys that nobody asks for again. In production add a size limit, or build it on <code>MemoryCache</code> with <code>SizeLimit</code>.</li></ul>`,
    he: `<ul><li>המתודה <code>ConcurrentDictionary.GetOrAdd</code> אטומית עבור הרשומה, לא עבור ה-factory: שני threads יכולים להריץ אותו, ותוצאה אחת נזרקת. עטיפה ב-<code>Lazy&lt;Task&lt;T&gt;&gt;</code> פותרת את זה, אבל גם היא שומרת Task שנכשל לנצח.</li><li>המתודה <code>IMemoryCache.GetOrCreateAsync</code> לא מגינה מפני הסתערות. לעומתה <code>HybridCache</code> (מהחבילה <code>Microsoft.Extensions.Caching.Hybrid</code>) כן, ויש לו גם רמה שנייה ב-Redis.</li><li>ה-<code>HybridCache</code> מאחד קוראים רק בתוך תהליך אחד. לעבודה יקרה באמת על פני הרבה Pod-ים צריך מנעול מבוזר, או רענון על ידי job אחד ברקע.</li><li>ה-cache הזה אף פעם לא מסיר מפתחות שאף אחד כבר לא מבקש. ב-production הוסף הגבלת גודל, או בנה אותו מעל <code>MemoryCache</code> עם <code>SizeLimit</code>.</li></ul>`
  }
}
);
