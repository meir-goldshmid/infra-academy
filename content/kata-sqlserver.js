/* Dojo katas: SQL Server. Microsoft's own T-SQL parser, and a translator that runs the program on PostgreSQL. Format and limits: CONTENT_SCHEMA.md, "Katas". */
window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };
INFRA.katas = INFRA.katas || [];
{
// ---- helpers for the checks ----
const val = (v) => typeof v === "string" && /^-?\d+(\.\d+)?$/.test(v) ? Number(v) : v === undefined ? null : v;
const line = (cols, r) => cols.map((c, i) => `${c}=${r[i] === null ? "NULL" : r[i]}`).join(", ");
// column names are compared without case, as SQL Server does
const get = (r, c) => { const k = Object.keys(r).find(x => x.toLowerCase() === c.toLowerCase()); return k === undefined ? undefined : r[k]; };
// compares rows with the wanted ones, in order, and shows the first difference. Extra columns are fine.
const same = (T, rows, names, want, what) => {
  const cols = names.split(" "), miss = rows.length ? cols.filter(c => get(rows[0], c) === undefined) : [];
  if (miss.length) T.fail(`${what}: no column ${miss.join(", ")} in the result (found: ${Object.keys(rows[0]).map(x => x || "(No column name)").join(", ")})`);
  const got = rows.map(r => cols.map(c => val(get(r, c))));
  for (let i = 0; i < Math.max(got.length, want.length); i++) {
    if (!got[i]) T.fail(`${what}: ${got.length} rows, wanted ${want.length}. Missing: ${line(cols, want[i])}`);
    if (!want[i]) T.fail(`${what}: ${got.length} rows, wanted ${want.length}. Not wanted: ${line(cols, got[i])}`);
    if (JSON.stringify(got[i]) !== JSON.stringify(want[i])) T.fail(`${what}, row ${i + 1}:\nwanted ${line(cols, want[i])}\ngot    ${line(cols, got[i])}`);
  }
};
const objs = (set) => set.rows.map(r => Object.fromEntries(set.cols.map((c, i) => [c, r[i]])));
// a call that must end with this error number
const throws = async (T, sql, number, o) => { const r = await T.sql(sql, o); if (!r.ok) T.fail(r.error); const x = r.results[0]; if (x.ok) T.fail(`no error, wanted ${number}:\n${sql}`); if (x.number !== number) T.fail(`wanted error ${number}, got:\n${x.error}\nfrom: ${sql}`); };

const FLEET = `CREATE TABLE dbo.Teams (TeamId INT PRIMARY KEY, Name NVARCHAR(50) NOT NULL);
CREATE TABLE dbo.Servers (
  ServerId    INT PRIMARY KEY,
  Name        NVARCHAR(50) NOT NULL,
  TeamId      INT NULL REFERENCES dbo.Teams (TeamId),  -- NULL: nobody owns it
  MonthlyCost DECIMAL(10,2) NULL                       -- NULL: the bill didn't come yet
);
`;
const DISKS = `CREATE TABLE dbo.Disks (
  DiskId INT PRIMARY KEY,
  Name   NVARCHAR(50) NOT NULL,
  Region NVARCHAR(30) NOT NULL,
  SizeGb INT NOT NULL CHECK (SizeGb > 0),
  UsedGb INT NULL,          -- NULL: not measured yet
  Status VARCHAR(10) NULL   -- active, retired, or NULL for a new disk
);
`;
const DEPLOYS = `CREATE TABLE dbo.Deploys (
  DeployId  INT PRIMARY KEY,
  Service   NVARCHAR(50) NOT NULL,
  Status    VARCHAR(10) NOT NULL,
  StartedAt DATETIME2(0) NOT NULL
);
`;
const SPEND = `CREATE TABLE dbo.Budgets (Team NVARCHAR(20) PRIMARY KEY, Budget DECIMAL(10,2) NOT NULL);
CREATE TABLE dbo.Spend (
  SpendId INT PRIMARY KEY,
  Team    NVARCHAR(20) NOT NULL REFERENCES dbo.Budgets (Team),
  SpentOn DATE NOT NULL,
  Amount  DECIMAL(10,2) NOT NULL CHECK (Amount > 0)
);
`;
const CREDITS = `CREATE TABLE dbo.Accounts (
  AccountId INT PRIMARY KEY,
  Team      NVARCHAR(20) NOT NULL,
  Balance   DECIMAL(12,2) NOT NULL CONSTRAINT CK_Accounts_Balance CHECK (Balance >= 0)
);
CREATE TABLE dbo.Transfers (
  TransferId INT IDENTITY(1,1) PRIMARY KEY,
  FromId     INT NOT NULL,
  ToId       INT NOT NULL,
  Amount     DECIMAL(12,2) NOT NULL,
  At         DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
);
INSERT INTO dbo.Accounts VALUES (1, 'web', 100), (2, 'data', 50), (3, 'lab', 0);
`;
const HOSTS = `CREATE TABLE dbo.Hosts (
  HostId    INT IDENTITY(1,1) PRIMARY KEY,
  Name      NVARCHAR(50) NOT NULL UNIQUE,
  Cpu       INT NOT NULL,
  Owner     NVARCHAR(50) NULL,
  RetiredAt DATETIME2 NULL       -- NULL while the host is alive
);
-- what the scanner found right now
CREATE TABLE dbo.Scan (Name NVARCHAR(50) PRIMARY KEY, Cpu INT NOT NULL, Owner NVARCHAR(50) NULL);
CREATE TABLE dbo.HostAudit (
  AuditId  INT IDENTITY(1,1) PRIMARY KEY,
  Action   VARCHAR(10) NOT NULL, -- insert, update or retire
  Name     NVARCHAR(50) NOT NULL,
  OldCpu   INT NULL,
  NewCpu   INT NULL,
  OldOwner NVARCHAR(50) NULL,
  NewOwner NVARCHAR(50) NULL,
  At       DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
);
INSERT INTO dbo.Hosts (Name, Cpu, Owner, RetiredAt) VALUES
  ('api-1', 4, 'web', NULL), ('api-2', 4, NULL, NULL), ('db-1', 8, 'data', NULL),
  ('job-1', 2, 'data', NULL), ('job-2', 2, NULL, NULL), ('old-1', 1, 'lab', '2026-01-01'), ('old-2', 1, NULL, '2026-01-01');
INSERT INTO dbo.Scan VALUES
  ('api-1', 4, 'web'), ('api-2', 4, 'web'), ('db-1', 16, 'data'), ('job-1', 2, NULL), ('old-1', 1, 'lab'), ('new-1', 2, NULL);
`;
const PEOPLE = `CREATE TABLE dbo.Customers (
  CustomerId INT PRIMARY KEY,
  Email      VARCHAR(100) NULL,
  Verified   BIT NOT NULL,
  LastSeen   DATE NULL
);
CREATE TABLE dbo.Orders (OrderId INT IDENTITY(101,1) PRIMARY KEY, CustomerId INT NOT NULL CONSTRAINT FK_Orders_Customers REFERENCES dbo.Customers (CustomerId));
CREATE TABLE dbo.CustomerTags (
  CustomerId INT NOT NULL CONSTRAINT FK_CustomerTags_Customers REFERENCES dbo.Customers (CustomerId),
  Tag        VARCHAR(20) NOT NULL,
  PRIMARY KEY (CustomerId, Tag)
);
`;
const PEOPLE_DATA = `INSERT INTO dbo.Customers VALUES
  (1, 'ann@example.com', 0, '2026-05-01'), (2, 'Ann@Example.com', 1, '2026-01-01'), (3, 'ann@example.com', 1, '2026-02-01'),
  (4, 'bob@example.com', 0, NULL), (5, 'bob@example.com', 0, '2025-01-01'),
  (6, 'eve@example.com', 1, '2026-03-01'), (7, 'eve@example.com', 1, '2026-03-01'),
  (8, NULL, 0, '2026-01-01'), (9, NULL, 0, '2026-01-01'), (10, 'dan@example.com', 1, NULL);
INSERT INTO dbo.Orders (CustomerId) VALUES (1), (2), (3), (4), (7), (9), (1);
INSERT INTO dbo.CustomerTags VALUES (1, 'beta'), (1, 'vip'), (2, 'beta'), (2, 'eu'), (3, 'vip'), (4, 'eu'), (8, 'eu'), (10, 'vip');
`;
const METRICS = `CREATE TABLE dbo.Regions (Region NVARCHAR(20) PRIMARY KEY);
INSERT INTO dbo.Regions VALUES ('eu-1'), ('us-1');
CREATE TABLE dbo.[metrics-eu-1] (MetricId INT PRIMARY KEY, Host NVARCHAR(50) NOT NULL, Cpu INT NOT NULL, Memory INT NOT NULL);
CREATE TABLE dbo.[metrics-us-1] (MetricId INT PRIMARY KEY, Host NVARCHAR(50) NOT NULL, Cpu INT NOT NULL, Memory INT NOT NULL);
INSERT INTO dbo.[metrics-eu-1] VALUES (1, 'web_1', 50, 30), (3, 'db-1', 70, 90), (2, 'web-1', 70, 20), (4, 'dan''s-pc', 5, 10), (5, '100%-idle', 0, 5);
INSERT INTO dbo.[metrics-us-1] VALUES (1, 'us-web', 1, 1);
CREATE TABLE dbo.Secrets (Name NVARCHAR(50) NOT NULL, Value NVARCHAR(50) NOT NULL);
INSERT INTO dbo.Secrets VALUES ('api-key', 'do-not-show');
`;
// ---- ms-paging-proc: one call -> the ids of the page, and @Total ----
const page = async (T, args, o) => {
  const r = await T.sql(`DECLARE @t INT; EXEC dbo.GetDeploys ${args}${args ? ", " : ""}@Total = @t OUTPUT; SELECT @t AS Total;`, o); if (!r.ok) T.fail(r.error);
  const x = r.results[0]; if (!x.ok) T.fail(`${x.error}\nfrom: EXEC dbo.GetDeploys ${args}`); if (x.sets.length !== 2) T.fail(`dbo.GetDeploys returned ${x.sets.length - 1} result sets, wanted 1`);
  const cols = x.sets[0].cols.map(c => c.toLowerCase()), miss = ["DeployId", "Service", "Status", "StartedAt"].filter(c => !cols.includes(c.toLowerCase())); if (miss.length) T.fail(`no column ${miss.join(", ")} in the result`);
  return { ids: objs(x.sets[0]).map(r => get(r, "DeployId")), total: x.sets[1].rows[0][0] };
};
// ---- ms-transfer-proc: one call after the call in the student's file ----
const transfer = async (T, args, o) => {
  const r = await T.sql([`DECLARE @n INT = 0; BEGIN TRY EXEC dbo.TransferCredits ${args}; END TRY BEGIN CATCH SET @n = ERROR_NUMBER(); END CATCH; SELECT @n AS Number, @@TRANCOUNT AS OpenTran;`, "SELECT AccountId, Balance FROM dbo.Accounts ORDER BY AccountId", "SELECT FromId, ToId, Amount FROM dbo.Transfers ORDER BY TransferId"], o);
  if (!r.ok) T.fail(r.error); const x = r.results[0]; if (!x.ok) T.fail(x.error); return { number: x.rows[0][0], open: x.rows[0][1], accounts: r.results[1].objects, log: r.results[2].objects };
};
const refused = async (T, args, number, o) => {
  const r = await transfer(T, args, o), what = `EXEC dbo.TransferCredits ${args}`; if (r.number !== number) T.fail(`${what}: ${r.number ? "error " + r.number : "no error reached the caller"}, wanted ${number}`);
  T.eq(r.open, 0, `${what}: open transactions (@@TRANCOUNT)`); same(T, r.accounts, "AccountId Balance", [[1, 70], [2, 80], [3, 0]], `${what}: accounts after the error`); T.eq(r.log.length, 1, `${what}: rows in dbo.Transfers`);
};
// ---- ms-host-sync-audit ----
const HOST_ROWS = "SELECT Name, Cpu, Owner, CASE WHEN RetiredAt IS NULL THEN 0 ELSE 1 END AS Retired FROM dbo.Hosts ORDER BY Name";
const AUDIT_ROWS = "SELECT Name, Action, OldCpu, NewCpu, OldOwner, NewOwner FROM dbo.HostAudit ORDER BY Name, AuditId";
const HOSTS_BEFORE = [["api-1", 4, "web", 0], ["api-2", 4, null, 0], ["db-1", 8, "data", 0], ["job-1", 2, "data", 0], ["job-2", 2, null, 0], ["old-1", 1, "lab", 1], ["old-2", 1, null, 1]];
const HOSTS_WANT = [["api-1", 4, "web", 0], ["api-2", 4, "web", 0], ["db-1", 16, "data", 0], ["job-1", 2, null, 0], ["job-2", 2, null, 1], ["new-1", 2, null, 0], ["old-1", 1, "lab", 0], ["old-2", 1, null, 1]];
const AUDIT_WANT = [["api-2", "update", 4, 4, null, "web"], ["db-1", "update", 8, 16, "data", "data"], ["job-1", "update", 2, 2, "data", null], ["job-2", "retire", 2, 2, null, null], ["new-1", "insert", null, 2, null, null], ["old-1", "update", 1, 1, "lab", "lab"]];
// ---- ms-dedupe-customers ----
const CUST = "SELECT CustomerId, Email, Verified, LastSeen FROM dbo.Customers ORDER BY CustomerId", ORD = "SELECT OrderId, CustomerId FROM dbo.Orders ORDER BY OrderId", TAGS = "SELECT CustomerId, Tag FROM dbo.CustomerTags ORDER BY CustomerId, Tag";
// ---- ms-safe-dynamic-sql ----
const ids = async (T, args, o) => { const r = await T.rows("EXEC dbo.SearchMetrics " + args, o), miss = r.length ? ["MetricId", "Host", "Cpu", "Memory"].filter(c => get(r[0], c) === undefined) : []; if (miss.length) T.fail(`no column ${miss.join(", ")} in the result`); return r.map(x => get(x, "MetricId")); };

INFRA.katas.push(
{
  id: "ms-top-servers", track: "sqlserver", level: 1, kind: "write", minutes: 12,
  title: { en: "The three most expensive servers, with their team", he: "שלושת השרתים היקרים ביותר, עם הצוות שלהם" },
  why: { en: "\"What costs us the most, and who owns it?\" The dangerous answer is the one that leaves out the server that nobody owns.", he: "\"מה הכי יקר אצלנו, ושל מי זה?\" התשובה המסוכנת היא זאת שמשמיטה את השרת שאין לו בעלים." },
  learn: {
    en: `<p>In T-SQL the limit is at the beginning, and it is called <code>TOP</code>:</p>
<pre>SELECT TOP (5)
    e.Name                 AS Employee,
    ISNULL(o.City, 'home') AS Office
FROM dbo.Employees AS e
LEFT JOIN dbo.Offices AS o ON o.OfficeId = e.OfficeId
ORDER BY e.StartDate DESC, e.Name;</pre>
<ul><li><code>TOP</code> without <code>ORDER BY</code> returns <b>any</b> five rows. It can change from one run to the next.</li>
<li><code>LEFT JOIN</code> keeps employees that have no office. Their <code>o.City</code> is <code>NULL</code>.</li>
<li><code>ISNULL(a, b)</code> gives <code>b</code> when <code>a</code> is NULL. <code>COALESCE(a, b, c)</code> is the standard form, with as many values as you like.</li>
<li>A second column in the <code>ORDER BY</code> decides between equal rows, so the result is always the same.</li></ul>`,
    he: `<p>ב-T-SQL המגבלה נמצאת בהתחלה, והיא נקראת <code>TOP</code>:</p>
<pre>SELECT TOP (5)
    e.Name                 AS Employee,
    ISNULL(o.City, 'home') AS Office
FROM dbo.Employees AS e
LEFT JOIN dbo.Offices AS o ON o.OfficeId = e.OfficeId
ORDER BY e.StartDate DESC, e.Name;</pre>
<ul><li>בלי <code>ORDER BY</code>, הפקודה <code>TOP</code> מחזירה חמש שורות <b>כלשהן</b>. זה יכול להשתנות מהרצה להרצה.</li>
<li>פקודת <code>LEFT JOIN</code> משאירה עובדים שאין להם משרד. אצלם <code>o.City</code> הוא <code>NULL</code>.</li>
<li>הפונקציה <code>ISNULL(a, b)</code> מחזירה את <code>b</code> כש-<code>a</code> הוא NULL. הפונקציה <code>COALESCE(a, b, c)</code> היא הצורה התקנית, עם כמה ערכים שרוצים.</li>
<li>עמודה שנייה ב-<code>ORDER BY</code> מכריעה בין שורות שוות, וככה התוצאה תמיד זהה.</li></ul>`
  },
  task: {
    en: `<p>In <code>query.sql</code>, write one <code>SELECT</code> that shows the <b>three</b> servers with the highest monthly cost. The columns:</p><ul><li><code>Server</code>: the name of the server;</li><li><code>Team</code>: the name of its team, or <code>no owner</code> when it has none;</li><li><code>MonthlyCost</code>: the cost, or <code>0</code> when it isn't known.</li></ul><p>The highest cost first. When two costs are equal, the server name that comes first in the alphabet wins.</p>`,
    he: `<p>בקובץ <code>query.sql</code>, כתוב <code>SELECT</code> אחד שמציג את <b>שלושת</b> השרתים עם העלות החודשית הגבוהה ביותר. העמודות:</p><ul><li>העמודה <code>Server</code>: שם השרת.</li><li>העמודה <code>Team</code>: שם הצוות שלו, או <code>no owner</code> כשאין לו צוות.</li><li>העמודה <code>MonthlyCost</code>: העלות, או <code>0</code> כשהיא לא ידועה.</li></ul><p>העלות הגבוהה קודם. כששתי עלויות שוות, מנצח שם השרת שבא קודם באלף-בית.</p>`
  },
  setup: FLEET + `INSERT INTO dbo.Teams VALUES (1, 'web'), (2, 'data');
INSERT INTO dbo.Servers VALUES
  (1, 'web-1', 1, 120), (2, 'old-build', NULL, 900), (3, 'db-2', 2, 450), (4, 'db-1', 2, 450), (5, 'cache', 1, 450), (6, 'new-1', 1, NULL);`,
  files: { "query.sql": `SELECT s.Name AS Server, t.Name AS Team, s.MonthlyCost
FROM dbo.Servers AS s
JOIN dbo.Teams AS t ON t.TeamId = s.TeamId;
` },
  checks: [
    { t: { en: "three rows, the highest cost first", he: "שלוש שורות, העלות הגבוהה קודם" }, run: async (T) => same(T, await T.rows(), "MonthlyCost", [[900], [450], [450]], "costs") },
    { t: { en: "a tie goes by the server name", he: "תיקו נשבר לפי שם השרת" }, run: async (T) => same(T, (await T.rows()).filter(r => val(get(r, "MonthlyCost")) === 450), "Server MonthlyCost", [["cache", 450], ["db-1", 450]], "the servers that cost 450") },
    { t: { en: "a server with no team is in the list", he: "שרת בלי צוות נמצא ברשימה" }, run: async (T) => same(T, await T.rows(), "Server Team", [["old-build", "no owner"], ["cache", "web"], ["db-1", "data"]], "servers and teams") },
    { t: { en: "an unknown cost is 0, on another data set", he: "עלות לא ידועה היא 0, על נתונים אחרים" }, run: async (T) => same(T, await T.rows(undefined, { before: FLEET + "INSERT INTO dbo.Teams VALUES (7, 'ops'); INSERT INTO dbo.Servers VALUES (1, 'c', NULL, NULL), (2, 'b', 7, NULL), (3, 'a', 7, 3.5), (4, 'd', 7, 0);" }), "Server Team MonthlyCost", [["a", "ops", 3.5], ["b", "ops", 0], ["c", "no owner", 0]], "second data set") }
  ],
  solution: { "query.sql": `SELECT TOP (3)
    s.Name                    AS Server,
    ISNULL(t.Name, 'no owner') AS Team,
    ISNULL(s.MonthlyCost, 0)  AS MonthlyCost
FROM dbo.Servers AS s
LEFT JOIN dbo.Teams AS t ON t.TeamId = s.TeamId
ORDER BY ISNULL(s.MonthlyCost, 0) DESC, s.Name;
` },
  hints: [
    { en: `The most expensive server has no team. Which join keeps it?`, he: `לשרת היקר ביותר אין צוות. איזה join משאיר אותו?` },
    { en: `<code>SELECT TOP (3) ... LEFT JOIN ... ORDER BY</code> the cost <code>DESC</code>, and then the name. Wrap the two columns that can be NULL with <code>ISNULL</code>.`, he: `כתוב <code>SELECT TOP (3) ... LEFT JOIN ... ORDER BY</code> לפי העלות <code>DESC</code>, ואז לפי השם. עטוף ב-<code>ISNULL</code> את שתי העמודות שיכולות להיות NULL.` },
    { en: `A server with an unknown cost and a server that costs 0 are a tie. So order by the value after the <code>ISNULL</code>, and not by the raw column.`, he: `שרת שהעלות שלו לא ידועה ושרת שעולה 0 הם תיקו. לכן מיין לפי הערך שאחרי ה-<code>ISNULL</code>, ולא לפי העמודה המקורית.` }
  ],
  lessons: ["sql-basics-joins"],
  after: {
    en: `<ul><li><code>TOP (3) WITH TIES</code> also returns every row that is equal to the third one. Good for "everybody who shares the third place".</li><li><code>ISNULL</code> returns the type of its <b>first</b> argument, so on a <code>VARCHAR(4)</code> column <code>ISNULL(Code, 'no owner')</code> gives <code>no o</code>. <code>COALESCE</code> takes the type with the highest precedence of all of them, and doesn't cut.</li><li>SQL Server sorts NULL as the lowest value. PostgreSQL and Oracle sort it as the highest. The same report, moved to another database, starts with other rows.</li><li>A cost of 0 for "we don't know" can hide a problem. In a real report show the NULL, or count the servers without a bill.</li></ul>`,
    he: `<ul><li>הפקודה <code>TOP (3) WITH TIES</code> מחזירה גם כל שורה ששווה לשלישית. טוב בשביל "כל מי שחולק את המקום השלישי".</li><li>הפונקציה <code>ISNULL</code> מחזירה את הטיפוס של הארגומנט <b>הראשון</b>, ולכן על עמודה מסוג <code>VARCHAR(4)</code> הביטוי <code>ISNULL(Code, 'no owner')</code> נותן <code>no o</code>. לעומתה, <code>COALESCE</code> לוקחת את הטיפוס עם העדיפות הגבוהה מכולם, ולא חותכת.</li><li>ב-SQL Server הערך NULL ממוין כערך הנמוך ביותר. ב-PostgreSQL וב-Oracle הוא ממוין כגבוה ביותר. אותו דוח, אחרי מעבר ל-database אחר, מתחיל בשורות אחרות.</li><li>עלות 0 במקום "אנחנו לא יודעים" יכולה להסתיר בעיה. בדוח אמיתי הצג את ה-NULL, או ספור את השרתים שאין להם חשבון.</li></ul>`
  }
},
{
  id: "ms-silent-types", track: "sqlserver", level: 1, kind: "fix", minutes: 15,
  title: { en: "Four silent bugs: short strings, integer division and NULL", he: "ארבעה באגים שקטים: מחרוזת קצרה, חילוק שלמים ו-NULL" },
  why: { en: "The report runs without one error. It shows 0% on a full disk, forgets the new disks, and answers for the wrong region.", he: "הדוח רץ בלי אף שגיאה. הוא מציג 0% על דיסק מלא, שוכח את הדיסקים החדשים, ועונה על האזור הלא נכון." },
  learn: {
    en: `<p>T-SQL prefers to go on quietly. Three habits to know:</p>
<p><b>1. A variable or parameter that is too short cuts the value.</b> No error and no warning:</p>
<pre>DECLARE @City VARCHAR(5) = 'Jerusalem';
SELECT @City;                 -- Jerus</pre>
<p>Give a parameter the same type and length as the column it is compared with.</p>
<p><b>2. An integer divided by an integer is an integer.</b> <code>3 / 4</code> is <code>0</code>. Make one side a decimal <b>before</b> the division, and then choose the format:</p>
<pre>SELECT CAST(100.0 * 3 / 4 AS DECIMAL(5,1));   -- 75.0</pre>
<p><b>3. Nothing equals NULL, and nothing differs from it.</b> Both <code>x = NULL</code> and <code>x &lt;&gt; 'done'</code> are "unknown" when <code>x</code> is NULL, and the row isn't selected. Ask with <code>IS NULL</code>:</p>
<pre>WHERE (State &lt;&gt; 'done' OR State IS NULL)</pre>`,
    he: `<p>ב-T-SQL הנטייה היא להמשיך בשקט. שלושה הרגלים שצריך להכיר:</p>
<p><b>1. משתנה או פרמטר קצר מדי חותך את הערך.</b> בלי שגיאה ובלי אזהרה:</p>
<pre>DECLARE @City VARCHAR(5) = 'Jerusalem';
SELECT @City;                 -- Jerus</pre>
<p>תן לפרמטר את אותו טיפוס ואותו אורך כמו לעמודה שמשווים אותו אליה.</p>
<p><b>2. מספר שלם חלקי מספר שלם הוא מספר שלם.</b> הביטוי <code>3 / 4</code> הוא <code>0</code>. הפוך צד אחד ל-decimal <b>לפני</b> החילוק, ורק אז בחר את הפורמט:</p>
<pre>SELECT CAST(100.0 * 3 / 4 AS DECIMAL(5,1));   -- 75.0</pre>
<p><b>3. שום דבר לא שווה ל-NULL, ושום דבר לא שונה ממנו.</b> גם <code>x = NULL</code> וגם <code>x &lt;&gt; 'done'</code> הם "לא ידוע" כש-<code>x</code> הוא NULL, והשורה לא נבחרת. שואלים עם <code>IS NULL</code>:</p>
<pre>WHERE (State &lt;&gt; 'done' OR State IS NULL)</pre>`
  },
  task: {
    en: `<p>Fix the procedure <code>dbo.DiskReport</code> in <code>query.sql</code>. Keep its name, its parameter <code>@Region</code> and its columns. It returns the disks of <b>exactly</b> that region, ordered by name:</p><ul><li>It works for every region name that fits in the column <code>Region</code>.</li><li>Only disks with the status <code>retired</code> are left out. A new disk, with a NULL status, is in the report.</li><li><code>UsedPct</code>: the used percentage with one decimal, as <code>DECIMAL(5,1)</code>. NULL when <code>UsedGb</code> is NULL.</li><li><code>Note</code>: <code>not measured</code> when <code>UsedGb</code> is NULL, <code>almost full</code> from 90 percent, and <code>ok</code> for the others.</li></ul>`,
    he: `<p>תקן את הפרוצדורה <code>dbo.DiskReport</code> בקובץ <code>query.sql</code>. השאר את השם, את הפרמטר <code>@Region</code> ואת העמודות. היא מחזירה את הדיסקים של האזור הזה <b>בדיוק</b>, ממוינים לפי שם:</p><ul><li>היא עובדת לכל שם אזור שנכנס בעמודה <code>Region</code>.</li><li>רק דיסקים עם הסטטוס <code>retired</code> נשארים בחוץ. דיסק חדש, שהסטטוס שלו NULL, נמצא בדוח.</li><li>העמודה <code>UsedPct</code>: אחוז השימוש עם ספרה אחת אחרי הנקודה, כ-<code>DECIMAL(5,1)</code>. הערך הוא NULL כש-<code>UsedGb</code> הוא NULL.</li><li>העמודה <code>Note</code>: הטקסט <code>not measured</code> כש-<code>UsedGb</code> הוא NULL, הטקסט <code>almost full</code> החל מ-90 אחוז, ו-<code>ok</code> לכל השאר.</li></ul>`
  },
  setup: DISKS + `INSERT INTO dbo.Disks VALUES
  (1, 'db-data', 'westeurope', 300, 291, 'active'), (2, 'logs', 'westeurope', 300, 100, 'active'),
  (3, 'new-disk', 'westeurope', 100, NULL, NULL), (4, 'restore', 'westeurope', 50, 45, NULL),
  (5, 'tmp', 'westeurope', 100, 99, 'retired'), (6, 'other', 'west', 10, 1, 'active');`,
  files: { "query.sql": `CREATE OR ALTER PROCEDURE dbo.DiskReport
    @Region VARCHAR(4)
AS
BEGIN
    SET NOCOUNT ON;

    SELECT
        Name,
        UsedGb / SizeGb * 100 AS UsedPct,
        CASE
            WHEN UsedGb = NULL THEN 'not measured'
            WHEN UsedGb / SizeGb * 100 >= 90 THEN 'almost full'
            ELSE 'ok'
        END AS Note
    FROM dbo.Disks
    WHERE Region = @Region AND Status <> 'retired'
    ORDER BY Name;
END
GO

EXEC dbo.DiskReport @Region = 'westeurope';
` },
  checks: [
    { t: { en: "the disks of this region, new ones too, without the retired", he: "הדיסקים של האזור הזה, גם החדשים, בלי מה שהוצא משימוש" }, run: async (T) => same(T, await T.rows("EXEC dbo.DiskReport @Region = 'westeurope'"), "Name", [["db-data"], ["logs"], ["new-disk"], ["restore"]], "disks of westeurope") },
    { t: { en: "UsedPct is a real percentage", he: "העמודה UsedPct היא אחוז אמיתי" }, run: async (T) => { const r = await T.rows("EXEC dbo.DiskReport @Region = 'westeurope'"); same(T, r, "Name UsedPct", [["db-data", 97], ["logs", 33.3], ["new-disk", null], ["restore", 90]], "UsedPct"); } },
    { t: { en: "Note is right, also for a disk that wasn't measured", he: "העמודה Note נכונה, גם לדיסק שלא נמדד" }, run: async (T) => same(T, await T.rows("EXEC dbo.DiskReport @Region = 'westeurope'"), "Name Note", [["db-data", "almost full"], ["logs", "ok"], ["new-disk", "not measured"], ["restore", "almost full"]], "Note") },
    { t: { en: "a region name of 30 characters, on another data set", he: "שם אזור של 30 תווים, על נתונים אחרים" }, run: async (T) => { const a = "government-east-zone-3-private", b = a.slice(0, -1); same(T, await T.rows(`EXEC dbo.DiskReport '${a}'`, { before: DISKS + `INSERT INTO dbo.Disks VALUES (1, 'b', N'${a}', 1000, 899, 'new'), (2, 'a', N'${a}', 3, 2, NULL), (3, 'c', N'${b}', 1, 1, NULL), (4, 'd', N'${a}', 7, 0, 'active');` }), "Name UsedPct Note", [["a", 66.7, "ok"], ["b", 89.9, "ok"], ["d", 0, "ok"]], "disks of " + a); } }
  ],
  solution: { "query.sql": `CREATE OR ALTER PROCEDURE dbo.DiskReport
    @Region NVARCHAR(30)
AS
BEGIN
    SET NOCOUNT ON;

    SELECT
        Name,
        CAST(100.0 * UsedGb / SizeGb AS DECIMAL(5,1)) AS UsedPct,
        CASE
            WHEN UsedGb IS NULL THEN 'not measured'
            WHEN 100.0 * UsedGb / SizeGb >= 90 THEN 'almost full'
            ELSE 'ok'
        END AS Note
    FROM dbo.Disks
    WHERE Region = @Region AND (Status <> 'retired' OR Status IS NULL)
    ORDER BY Name;
END
GO

EXEC dbo.DiskReport @Region = 'westeurope';
` },
  hints: [
    { en: `Run it as it is. Which disk comes back, and from which region? Now count the letters in <code>VARCHAR(4)</code>.`, he: `הרץ אותה כמו שהיא. איזה דיסק חוזר, ומאיזה אזור? עכשיו ספור את האותיות ב-<code>VARCHAR(4)</code>.` },
    { en: `Two of the bugs are comparisons with NULL: <code>UsedGb = NULL</code> is never true, and <code>Status &lt;&gt; 'retired'</code> isn't true for a NULL status.`, he: `שניים מהבאגים הם השוואות עם NULL: התנאי <code>UsedGb = NULL</code> אף פעם לא true, וגם <code>Status &lt;&gt; 'retired'</code> לא true כשהסטטוס הוא NULL.` },
    { en: `For the percentage: multiply by <code>100.0</code> first and divide after. <code>CAST</code> goes around all of it.`, he: `בשביל האחוז: קודם הכפל ב-<code>100.0</code>, ורק אחר כך חלק. ה-<code>CAST</code> עוטף את הכול.` }
  ],
  lessons: ["dba-sql-server-essentials"],
  after: {
    en: `<ul><li>An <code>INSERT</code> into a column that is too short does fail (error 2628, or 8152 on old versions). Only variables, parameters and <code>CAST</code> cut in silence. That is why the bug hides in procedures.</li><li><code>VARCHAR</code> with no length means <b>1</b> in a <code>DECLARE</code> or a parameter, and <b>30</b> in a <code>CAST</code>. Always write the length.</li><li>Compare types that are the same. A <code>VARCHAR</code> column against an <code>NVARCHAR</code> parameter converts the <b>column</b>. With many collations that turns an index seek into a scan of the whole index. ORMs that send every string as <code>NVARCHAR</code> cause this often.</li><li>From SQL Server 2022 you can write <code>Status IS DISTINCT FROM 'retired'</code>. On older versions <code>ISNULL(Status, '') &lt;&gt; 'retired'</code> is right too, but a function on a column stops it from using an index seek.</li></ul>`,
    he: `<ul><li>פקודת <code>INSERT</code> לעמודה קצרה מדי דווקא נכשלת (שגיאה 2628, או 8152 בגרסאות ישנות). רק משתנים, פרמטרים ו-<code>CAST</code> חותכים בשקט. לכן הבאג הזה מתחבא בפרוצדורות.</li><li>הטיפוס <code>VARCHAR</code> בלי אורך הוא באורך <b>1</b> ב-<code>DECLARE</code> או בפרמטר, ובאורך <b>30</b> ב-<code>CAST</code>. תמיד כתוב את האורך.</li><li>השווה בין טיפוסים זהים. בהשוואה של עמודת <code>VARCHAR</code> לפרמטר <code>NVARCHAR</code>, מי שעוברת המרה היא <b>העמודה</b>. בהרבה collation-ים זה הופך index seek לסריקה של כל האינדקס. ORM-ים ששולחים כל מחרוזת כ-<code>NVARCHAR</code> גורמים לזה הרבה.</li><li>מגרסת SQL Server 2022 אפשר לכתוב <code>Status IS DISTINCT FROM 'retired'</code>. בגרסאות ישנות גם <code>ISNULL(Status, '') &lt;&gt; 'retired'</code> נכון, אבל פונקציה על עמודה מונעת שימוש ב-index seek.</li></ul>`
  }
},
{
  id: "ms-paging-proc", track: "sqlserver", level: 2, kind: "write", minutes: 20,
  title: { en: "A paging procedure that can't be misused", he: "פרוצדורת דפדוף שאי אפשר להשתמש בה לא נכון" },
  why: { en: "Page 2 shows a row that was already on page 1, and one client asks for a page of a million rows. Both are bugs in the procedure, not in the client.", he: "בעמוד 2 מופיעה שורה שכבר הייתה בעמוד 1, ולקוח אחד מבקש עמוד של מיליון שורות. שני אלה באגים בפרוצדורה, ולא אצל הלקוח." },
  learn: {
    en: `<p><code>OFFSET ... FETCH</code> is a part of the <code>ORDER BY</code>. Skip 40 rows and return the next 20:</p>
<pre>SELECT BookId, Title
FROM dbo.Books
ORDER BY Title, BookId
OFFSET (40) ROWS FETCH NEXT (20) ROWS ONLY;</pre>
<ul><li>The order must be <b>total</b>. If two books have the same title and nothing decides between them, they can change places from one query to the next. End with a unique column.</li>
<li>A procedure can have defaults, and can return a value through <code>OUTPUT</code>:
<pre>CREATE OR ALTER PROCEDURE dbo.CountBooks
    @Lang VARCHAR(5) = NULL,        -- NULL: all languages
    @Total INT OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    IF @Lang = 'xx' THROW 50100, 'Unknown language.', 1;
    SELECT @Total = COUNT(*) FROM dbo.Books WHERE @Lang IS NULL OR Lang = @Lang;
END
GO
DECLARE @n INT;
EXEC dbo.CountBooks @Lang = 'en', @Total = @n OUTPUT;</pre></li>
<li><code>THROW</code> needs a number of 50000 or more, and stops the procedure. A statement before it must end with a semicolon.</li>
<li><code>INT * INT</code> is an <code>INT</code>, and over 2,147,483,647 it is an error. Use <code>BIGINT</code> for the calculation.</li></ul>`,
    he: `<p>הביטוי <code>OFFSET ... FETCH</code> הוא חלק מה-<code>ORDER BY</code>. דלג על 40 שורות והחזר את 20 הבאות:</p>
<pre>SELECT BookId, Title
FROM dbo.Books
ORDER BY Title, BookId
OFFSET (40) ROWS FETCH NEXT (20) ROWS ONLY;</pre>
<ul><li>הסדר חייב להיות <b>מלא</b>. אם לשני ספרים יש אותו שם ושום דבר לא מכריע ביניהם, הם יכולים להתחלף משאילתה לשאילתה. סיים בעמודה ייחודית.</li>
<li>לפרוצדורה יכולות להיות ברירות מחדל, והיא יכולה להחזיר ערך דרך <code>OUTPUT</code>:
<pre>CREATE OR ALTER PROCEDURE dbo.CountBooks
    @Lang VARCHAR(5) = NULL,        -- NULL: all languages
    @Total INT OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    IF @Lang = 'xx' THROW 50100, 'Unknown language.', 1;
    SELECT @Total = COUNT(*) FROM dbo.Books WHERE @Lang IS NULL OR Lang = @Lang;
END
GO
DECLARE @n INT;
EXEC dbo.CountBooks @Lang = 'en', @Total = @n OUTPUT;</pre></li>
<li>הפקודה <code>THROW</code> צריכה מספר של 50000 ומעלה, והיא עוצרת את הפרוצדורה. הפקודה שלפניה חייבת להסתיים בנקודה-פסיק.</li>
<li>התוצאה של <code>INT * INT</code> היא <code>INT</code>, ומעל 2,147,483,647 זאת שגיאה. השתמש ב-<code>BIGINT</code> בשביל החישוב.</li></ul>`
  },
  task: {
    en: `<p>Write <code>dbo.GetDeploys</code> in <code>query.sql</code>. The parameters, by name:</p><ul><li><code>@Page INT = 1</code> and <code>@PageSize INT = 20</code>;</li><li><code>@Status VARCHAR(10) = NULL</code>: only deploys with this status. NULL means all of them;</li><li><code>@Total INT OUTPUT</code>: how many deploys match the filter, on all the pages together.</li></ul><p>It returns <b>one</b> result set with <code>DeployId</code>, <code>Service</code>, <code>Status</code> and <code>StartedAt</code>: the newest first, and for the same time the higher <code>DeployId</code> first.</p><ul><li><code>@Page</code> under 1 or NULL: error <code>50001</code>.</li><li><code>@PageSize</code> under 1, over 100 or NULL: error <code>50002</code>.</li><li>A page after the end is empty and not an error, also for <code>@Page = 2147483647</code>. <code>@Total</code> is right there too.</li></ul>`,
    he: `<p>כתוב את <code>dbo.GetDeploys</code> בקובץ <code>query.sql</code>. הפרמטרים, לפי שם:</p><ul><li>הפרמטרים <code>@Page INT = 1</code> ו-<code>@PageSize INT = 20</code>.</li><li>הפרמטר <code>@Status VARCHAR(10) = NULL</code>: רק deploy-ים עם הסטטוס הזה. הערך NULL אומר את כולם.</li><li>הפרמטר <code>@Total INT OUTPUT</code>: כמה deploy-ים מתאימים לסינון, בכל העמודים יחד.</li></ul><p>היא מחזירה תוצאה <b>אחת</b> עם <code>DeployId</code>, <code>Service</code>, <code>Status</code> ו-<code>StartedAt</code>: החדש ביותר קודם, ובאותו זמן ה-<code>DeployId</code> הגבוה קודם.</p><ul><li>כש-<code>@Page</code> קטן מ-1 או NULL: שגיאה <code>50001</code>.</li><li>כש-<code>@PageSize</code> קטן מ-1, גדול מ-100 או NULL: שגיאה <code>50002</code>.</li><li>עמוד שאחרי הסוף הוא ריק ולא שגיאה, גם עבור <code>@Page = 2147483647</code>. גם שם הערך של <code>@Total</code> נכון.</li></ul>`
  },
  setup: DEPLOYS + `INSERT INTO dbo.Deploys VALUES
  (1, 'web', 'ok', '2026-05-01 10:00'), (2, 'api', 'failed', '2026-05-02 09:00'), (3, 'api', 'ok', '2026-05-02 09:00'),
  (4, 'web', 'ok', '2026-05-02 09:00'), (5, 'cart', 'failed', '2026-05-03 08:00'), (6, 'cart', 'ok', '2026-04-30 08:00'), (7, 'mail', 'ok', '2026-05-02 09:00');`,
  files: { "query.sql": `CREATE OR ALTER PROCEDURE dbo.GetDeploys
    @Page     INT = 1,
    @PageSize INT = 20,
    @Status   VARCHAR(10) = NULL,
    @Total    INT OUTPUT
AS
BEGIN
    SET NOCOUNT ON;

    SELECT DeployId, Service, Status, StartedAt
    FROM dbo.Deploys
    ORDER BY StartedAt DESC;
END
GO

DECLARE @Total INT;
EXEC dbo.GetDeploys @Page = 1, @PageSize = 3, @Total = @Total OUTPUT;
SELECT @Total AS Total;
` },
  checks: [
    { t: { en: "the pages follow each other, with no repeated and no missing row", he: "העמודים ממשיכים אחד את השני, בלי שורה כפולה או חסרה" }, run: async (T) => { const got = []; for (const p of [1, 2, 3]) got.push((await page(T, `@Page = ${p}, @PageSize = 3`)).ids); T.eq(got, [[5, 7, 4], [3, 2, 1], [6]], "DeployId of pages 1, 2 and 3 (size 3)"); } },
    { t: { en: "Total counts all the pages", he: "הערך של Total סופר את כל העמודים" }, run: async (T) => { T.eq((await page(T, "@Page = 2, @PageSize = 3")).total, 7, "@Total"); } },
    { t: { en: "the filter works, for the rows and for Total", he: "הסינון עובד, גם לשורות וגם ל-Total" }, run: async (T) => { const r = await page(T, "@PageSize = 1, @Status = 'failed'"); T.eq([r.ids, r.total], [[5], 2], "[ids, @Total] for @Status = 'failed', @PageSize = 1"); } },
    { t: { en: "the defaults: page 1, 20 rows, every status", he: "ברירות המחדל: עמוד 1, 20 שורות, כל סטטוס" }, run: async (T) => { const r = await page(T, "", { before: DEPLOYS + "INSERT INTO dbo.Deploys SELECT value, 'web', 'ok', CAST('2026-05-01' AS DATETIME2(0)) FROM GENERATE_SERIES(1, 25);" }); T.eq([r.ids, r.total], [Array.from({ length: 20 }, (_, i) => 25 - i), 25], "[ids, @Total] with 25 deploys at the same time"); } },
    { t: { en: "a bad page is error 50001", he: "עמוד לא תקין הוא שגיאה 50001" }, run: async (T) => { for (const p of ["0", "-1", "NULL"]) await throws(T, `DECLARE @t INT; EXEC dbo.GetDeploys @Page = ${p}, @Total = @t OUTPUT;`, 50001); } },
    { t: { en: "a bad page size is error 50002, and 100 is still fine", he: "גודל עמוד לא תקין הוא שגיאה 50002, ו-100 עדיין תקין" }, run: async (T) => { for (const p of ["0", "101", "NULL"]) await throws(T, `DECLARE @t INT; EXEC dbo.GetDeploys @PageSize = ${p}, @Total = @t OUTPUT;`, 50002); T.eq((await page(T, "@PageSize = 100")).ids.length, 7, "rows with @PageSize = 100"); } },
    { t: { en: "a page after the end is empty", he: "עמוד שאחרי הסוף הוא ריק" }, run: async (T) => { for (const p of [4, 2147483647]) { const r = await page(T, `@Page = ${p}, @PageSize = 100`); T.eq([r.ids, r.total], [[], 7], `[ids, @Total] for @Page = ${p}, @PageSize = 100`); } } }
  ],
  solution: { "query.sql": `CREATE OR ALTER PROCEDURE dbo.GetDeploys
    @Page     INT = 1,
    @PageSize INT = 20,
    @Status   VARCHAR(10) = NULL,
    @Total    INT OUTPUT
AS
BEGIN
    SET NOCOUNT ON;

    IF @Page IS NULL OR @Page < 1
        THROW 50001, '@Page must be 1 or more.', 1;
    IF @PageSize IS NULL OR @PageSize NOT BETWEEN 1 AND 100
        THROW 50002, '@PageSize must be from 1 to 100.', 1;

    SELECT @Total = COUNT(*)
    FROM dbo.Deploys
    WHERE @Status IS NULL OR Status = @Status;

    DECLARE @Skip BIGINT = (CAST(@Page AS BIGINT) - 1) * @PageSize;

    SELECT DeployId, Service, Status, StartedAt
    FROM dbo.Deploys
    WHERE @Status IS NULL OR Status = @Status
    ORDER BY StartedAt DESC, DeployId DESC
    OFFSET (@Skip) ROWS FETCH NEXT (@PageSize) ROWS ONLY;
END
GO

DECLARE @Total INT;
EXEC dbo.GetDeploys @Page = 1, @PageSize = 3, @Total = @Total OUTPUT;
SELECT @Total AS Total;
` },
  hints: [
    { en: `Start with the two <code>IF ... THROW</code>. Remember that <code>NULL &lt; 1</code> isn't true, so NULL needs its own test.`, he: `התחל משני ה-<code>IF ... THROW</code>. זכור ש-<code>NULL &lt; 1</code> הוא לא true, ולכן NULL צריך בדיקה משלו.` },
    { en: `Rows to skip: <code>(page - 1) * size</code>. Calculate it into a <code>BIGINT</code> variable, and convert <code>@Page</code> <b>before</b> you multiply.`, he: `כמה שורות לדלג: <code>(page - 1) * size</code>. חשב את זה לתוך משתנה <code>BIGINT</code>, והמר את <code>@Page</code> <b>לפני</b> ההכפלה.` },
    { en: `The same <code>WHERE @Status IS NULL OR Status = @Status</code> goes into the count and into the page.`, he: `אותו תנאי <code>WHERE @Status IS NULL OR Status = @Status</code> נכנס גם לספירה וגם לעמוד עצמו.` }
  ],
  lessons: ["dba-sql-server-essentials"],
  after: {
    en: `<ul><li><code>OFFSET</code> still reads every row it skips. Page 5,000 of 20 rows reads 100,000 rows. For "load more", send the last row the client saw: <code>WHERE StartedAt &lt; @LastAt OR (StartedAt = @LastAt AND DeployId &lt; @LastId)</code>. That is keyset paging, and every page costs the same.</li><li><code>@Status IS NULL OR Status = @Status</code> gets one plan for both cases. If the plan was made for "all", the filtered call is slow, and the other way around. <code>OPTION (RECOMPILE)</code> makes a plan for each call and costs some CPU.</li><li>New deploys that arrive between two calls push rows to the next page, so the client sees a row twice. Keyset paging solves that too.</li><li>The exact total is often the most expensive part. Many screens need only "is there a next page?": fetch one row more than the page size.</li></ul>`,
    he: `<ul><li>הפקודה <code>OFFSET</code> עדיין קוראת כל שורה שהיא מדלגת עליה. עמוד 5,000 של 20 שורות קורא 100,000 שורות. בשביל "טען עוד", שלח את השורה האחרונה שהלקוח ראה: <code>WHERE StartedAt &lt; @LastAt OR (StartedAt = @LastAt AND DeployId &lt; @LastId)</code>. לזה קוראים keyset paging, וכל עמוד עולה אותו דבר.</li><li>התנאי <code>@Status IS NULL OR Status = @Status</code> מקבל plan אחד לשני המקרים. אם ה-plan נוצר בשביל "הכול", הקריאה המסוננת איטית, וגם להפך. האפשרות <code>OPTION (RECOMPILE)</code> יוצרת plan לכל קריאה, ועולה קצת CPU.</li><li>אם נכנסים deploy-ים חדשים בין שתי קריאות, הם דוחפים שורות לעמוד הבא, והלקוח רואה שורה פעמיים. גם את זה keyset paging פותר.</li><li>הסכום המדויק הוא הרבה פעמים החלק היקר ביותר. להרבה מסכים מספיק לדעת "האם יש עמוד הבא?": מביאים שורה אחת יותר מגודל העמוד.</li></ul>`
  }
},
{
  id: "ms-budget-burn", track: "sqlserver", level: 2, kind: "write", minutes: 20,
  title: { en: "Running total: the day the budget ran out", he: "סכום מצטבר: היום שבו נגמר התקציב" },
  why: { en: "The end of the month is too late to learn that the budget is gone. A running total shows on which row it happened.", he: "בסוף החודש כבר מאוחר לגלות שהתקציב נגמר. סכום מצטבר מראה באיזו שורה זה קרה." },
  learn: {
    en: `<p>With <code>OVER (... ORDER BY ...)</code>, an aggregate becomes a <b>running</b> aggregate:</p>
<pre>SELECT Player, PlayedAt, GameId, Points,
       SUM(Points) OVER (PARTITION BY Player ORDER BY PlayedAt, GameId
                         ROWS UNBOUNDED PRECEDING) AS PointsSoFar,
       LAG(Points) OVER (PARTITION BY Player ORDER BY PlayedAt, GameId) AS PrevPoints
FROM dbo.Games;</pre>
<ul><li>The <b>frame</b> says which rows to add. <code>ROWS UNBOUNDED PRECEDING</code> is from the first row of the partition until this row.</li>
<li>If you don't write a frame, you get <code>RANGE</code>, and it treats rows with an equal order value as <b>one</b>. Two games on the same day would both show the total of the whole day.</li>
<li><code>LAG(x)</code> is the value of the previous row, and NULL on the first one.</li>
<li><code>DATEDIFF(DAY, a, b)</code> is the number of days from <code>a</code> to <code>b</code>. It is NULL when one of them is NULL.</li>
<li>You can't use the name <code>PointsSoFar</code> in the same <code>SELECT</code>. Calculate it in a CTE, and use it in the query after.</li></ul>`,
    he: `<p>עם <code>OVER (... ORDER BY ...)</code>, פונקציית סיכום הופכת לסיכום <b>מצטבר</b>:</p>
<pre>SELECT Player, PlayedAt, GameId, Points,
       SUM(Points) OVER (PARTITION BY Player ORDER BY PlayedAt, GameId
                         ROWS UNBOUNDED PRECEDING) AS PointsSoFar,
       LAG(Points) OVER (PARTITION BY Player ORDER BY PlayedAt, GameId) AS PrevPoints
FROM dbo.Games;</pre>
<ul><li>ה-<b>frame</b> קובע אילו שורות מחברים. הביטוי <code>ROWS UNBOUNDED PRECEDING</code> הוא מהשורה הראשונה של הקבוצה ועד השורה הזאת.</li>
<li>בלי לכתוב frame מקבלים <code>RANGE</code>, שמתייחס לשורות עם ערך מיון זהה כמו לשורה <b>אחת</b>. שני משחקים באותו יום יציגו שניהם את הסכום של כל היום.</li>
<li>הפונקציה <code>LAG(x)</code> היא הערך של השורה הקודמת, ו-NULL בשורה הראשונה.</li>
<li>הפונקציה <code>DATEDIFF(DAY, a, b)</code> היא מספר הימים מ-<code>a</code> עד <code>b</code>. היא NULL כשאחד מהם הוא NULL.</li>
<li>אי אפשר להשתמש בשם <code>PointsSoFar</code> באותו <code>SELECT</code>. חשב אותו ב-CTE, והשתמש בו בשאילתה שאחריו.</li></ul>`
  },
  task: {
    en: `<p>In <code>query.sql</code>, write a <code>SELECT</code> with one row for every row of <code>dbo.Spend</code>. In each team the order is by <code>SpentOn</code>, and on the same day by <code>SpendId</code>. The columns:</p><ul><li><code>Team</code>, <code>SpentOn</code>, <code>SpendId</code>, <code>Amount</code>;</li><li><code>RunningTotal</code>: what the team spent until this row, with this row;</li><li><code>Remaining</code>: the budget of the team minus <code>RunningTotal</code>. It can be negative;</li><li><code>DaysSincePrev</code>: days since the previous row of the team. NULL on its first row;</li><li><code>Crossed</code>: 1 on the one row where the total goes <b>over</b> the budget for the first time, and 0 on all the others. A total equal to the budget isn't over.</li></ul><p>Order the result by <code>Team</code>, <code>SpentOn</code>, <code>SpendId</code>.</p>`,
    he: `<p>בקובץ <code>query.sql</code>, כתוב <code>SELECT</code> עם שורה אחת לכל שורה של <code>dbo.Spend</code>. בכל צוות הסדר הוא לפי <code>SpentOn</code>, ובאותו יום לפי <code>SpendId</code>. העמודות:</p><ul><li>העמודות <code>Team</code>, <code>SpentOn</code>, <code>SpendId</code>, <code>Amount</code>.</li><li>העמודה <code>RunningTotal</code>: כמה הצוות הוציא עד השורה הזאת, כולל אותה.</li><li>העמודה <code>Remaining</code>: התקציב של הצוות פחות <code>RunningTotal</code>. היא יכולה להיות שלילית.</li><li>העמודה <code>DaysSincePrev</code>: מספר הימים מאז השורה הקודמת של הצוות. הערך הוא NULL בשורה הראשונה שלו.</li><li>העמודה <code>Crossed</code>: הערך 1 בשורה האחת שבה הסכום עובר <b>מעל</b> התקציב בפעם הראשונה, ו-0 בכל השאר. סכום ששווה לתקציב עוד לא עבר אותו.</li></ul><p>מיין את התוצאה לפי <code>Team</code>, <code>SpentOn</code>, <code>SpendId</code>.</p>`
  },
  setup: SPEND + `INSERT INTO dbo.Budgets VALUES ('web', 100), ('data', 500), ('idle', 10);
INSERT INTO dbo.Spend VALUES
  (1, 'web', '2026-05-01', 40), (2, 'web', '2026-05-04', 35), (3, 'web', '2026-05-04', 25), (4, 'web', '2026-05-04', 5), (5, 'web', '2026-05-10', 20),
  (6, 'data', '2026-05-09', 200), (7, 'data', '2026-05-02', 300.5);`,
  files: { "query.sql": `SELECT
    s.Team,
    s.SpentOn,
    s.SpendId,
    s.Amount,
    SUM(s.Amount) OVER (PARTITION BY s.Team ORDER BY s.SpentOn) AS RunningTotal
FROM dbo.Spend AS s
ORDER BY s.Team, s.SpentOn, s.SpendId;
` },
  checks: [
    { t: { en: "RunningTotal grows row by row, also inside one day", he: "העמודה RunningTotal גדלה משורה לשורה, גם בתוך אותו יום" }, run: async (T) => same(T, await T.rows(), "Team SpendId RunningTotal", [["data", 7, 300.5], ["data", 6, 500.5], ["web", 1, 40], ["web", 2, 75], ["web", 3, 100], ["web", 4, 105], ["web", 5, 125]], "RunningTotal") },
    { t: { en: "Remaining is what is left of the budget", he: "העמודה Remaining היא מה שנשאר מהתקציב" }, run: async (T) => same(T, await T.rows(), "SpendId Remaining", [[7, 199.5], [6, -0.5], [1, 60], [2, 25], [3, 0], [4, -5], [5, -25]], "Remaining") },
    { t: { en: "DaysSincePrev looks at the previous row of the same team", he: "העמודה DaysSincePrev מסתכלת על השורה הקודמת של אותו צוות" }, run: async (T) => same(T, await T.rows(), "SpendId DaysSincePrev", [[7, null], [6, 7], [1, null], [2, 3], [3, 0], [4, 0], [5, 6]], "DaysSincePrev") },
    { t: { en: "Crossed marks one row per team, and not when the budget is just used up", he: "העמודה Crossed מסמנת שורה אחת בצוות, ולא כשהתקציב רק נוצל עד הסוף" }, run: async (T) => same(T, await T.rows(), "SpendId Crossed", [[7, 0], [6, 1], [1, 0], [2, 0], [3, 0], [4, 1], [5, 0]], "Crossed") },
    { t: { en: "right on another data set", he: "נכון גם על נתונים אחרים" }, run: async (T) => same(T, await T.rows(undefined, { before: SPEND + "INSERT INTO dbo.Budgets VALUES ('b', 5), ('a', 1); INSERT INTO dbo.Spend VALUES (9, 'b', '2026-03-01', 5), (8, 'b', '2026-02-27', 6), (3, 'a', '2026-01-01', 1), (2, 'a', '2026-01-01', 0.25);" }), "Team SpentOn SpendId Amount RunningTotal Remaining DaysSincePrev Crossed", [["a", "2026-01-01", 2, 0.25, 0.25, 0.75, null, 0], ["a", "2026-01-01", 3, 1, 1.25, -0.25, 0, 1], ["b", "2026-02-27", 8, 6, 6, -1, null, 1], ["b", "2026-03-01", 9, 5, 11, -6, 2, 0]], "second data set") }
  ],
  solution: { "query.sql": `WITH Running AS (
    SELECT
        s.Team, s.SpentOn, s.SpendId, s.Amount, b.Budget,
        SUM(s.Amount) OVER (PARTITION BY s.Team ORDER BY s.SpentOn, s.SpendId
                            ROWS UNBOUNDED PRECEDING) AS RunningTotal,
        LAG(s.SpentOn) OVER (PARTITION BY s.Team ORDER BY s.SpentOn, s.SpendId) AS PrevOn
    FROM dbo.Spend AS s
    JOIN dbo.Budgets AS b ON b.Team = s.Team
)
SELECT
    Team, SpentOn, SpendId, Amount, RunningTotal,
    Budget - RunningTotal            AS Remaining,
    DATEDIFF(DAY, PrevOn, SpentOn)   AS DaysSincePrev,
    CASE WHEN RunningTotal > Budget AND RunningTotal - Amount <= Budget THEN 1 ELSE 0 END AS Crossed
FROM Running
ORDER BY Team, SpentOn, SpendId;
` },
  hints: [
    { en: `Three rows of <code>web</code> are on May 4, and the starter shows 105 on all of them. Add <code>SpendId</code> to the order inside the <code>OVER</code>, and write the frame.`, he: `לצוות <code>web</code> יש שלוש שורות ב-4 במאי, והקוד ההתחלתי מציג 105 בכולן. הוסף את <code>SpendId</code> לסדר שבתוך ה-<code>OVER</code>, וכתוב את ה-frame.` },
    { en: `Put the running total, the <code>LAG</code> and the budget in a CTE. The other columns are simple calculations on top of it.`, he: `שים ב-CTE את הסכום המצטבר, את ה-<code>LAG</code> ואת התקציב. שאר העמודות הן חישוב פשוט מעליו.` },
    { en: `The total before this row is <code>RunningTotal - Amount</code>. The budget is crossed on the row where the total before was still inside the budget and the total now isn't.`, he: `הסכום לפני השורה הזאת הוא <code>RunningTotal - Amount</code>. התקציב נחצה בשורה שבה הסכום הקודם עוד היה בתוך התקציב, והסכום הנוכחי כבר לא.` }
  ],
  lessons: ["sql-window-functions"],
  after: {
    en: `<ul><li>Write <code>ROWS</code> even when the order is unique and the result is the same. The default <code>RANGE</code> frame uses a worktable in tempdb in row mode, and is clearly slower on big sets.</li><li>An index on <code>(Team, SpentOn, SpendId) INCLUDE (Amount)</code> gives the rows in the order of the window. The <code>Sort</code> disappears from the plan, and with it the memory grant.</li><li><code>DATEDIFF</code> counts borders and not full units. <code>DATEDIFF(YEAR, '2025-12-31', '2026-01-01')</code> is 1.</li><li>Refunds (negative amounts) break <code>Crossed</code>: the total can go over the budget more than once. Then you need <code>MIN(...) OVER</code> on the rows that are over, to find the first one.</li></ul>`,
    he: `<ul><li>כתוב <code>ROWS</code> גם כשהסדר ייחודי והתוצאה זהה. ברירת המחדל <code>RANGE</code> משתמשת ב-worktable ב-tempdb כשהשאילתה רצה ב-row mode, והיא איטית יותר באופן ברור על הרבה שורות.</li><li>אינדקס על <code>(Team, SpentOn, SpendId) INCLUDE (Amount)</code> נותן את השורות בסדר של ה-window. שלב ה-<code>Sort</code> נעלם מה-plan, ואיתו גם ה-memory grant.</li><li>הפונקציה <code>DATEDIFF</code> סופרת גבולות ולא יחידות שלמות. התוצאה של <code>DATEDIFF(YEAR, '2025-12-31', '2026-01-01')</code> היא 1.</li><li>זיכויים (סכומים שליליים) שוברים את <code>Crossed</code>: הסכום יכול לעבור את התקציב יותר מפעם אחת. במקרה כזה צריך <code>MIN(...) OVER</code> על השורות שמעל התקציב, כדי למצוא את הראשונה.</li></ul>`
  }
},
{
  id: "ms-transfer-proc", track: "sqlserver", level: 3, kind: "fix", minutes: 25,
  title: { en: "A transfer that is all or nothing", he: "העברה שהיא הכול או כלום" },
  why: { en: "The credits left one team and never reached the other. The procedure caught the error, printed it, and told the caller that everything is fine.", he: "הקרדיטים יצאו מצוות אחד ולא הגיעו לשני. הפרוצדורה תפסה את השגיאה, הדפיסה אותה, ואמרה לקורא שהכול בסדר." },
  learn: {
    en: `<p>The skeleton of a procedure that changes more than one thing:</p>
<pre>CREATE OR ALTER PROCEDURE dbo.MoveBook @BookId INT, @ShelfId INT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    BEGIN TRY
        BEGIN TRANSACTION;

        UPDATE dbo.Books SET ShelfId = @ShelfId WHERE BookId = @BookId;
        IF @@ROWCOUNT = 0
            THROW 50100, 'No such book.', 1;
        INSERT INTO dbo.Moves (BookId, ShelfId) VALUES (@BookId, @ShelfId);

        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT &gt; 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END</pre>
<ul><li>An error jumps to <code>CATCH</code>, but it does <b>not</b> close the transaction. <code>@@TRANCOUNT</code> says how many are open.</li>
<li><code>THROW;</code> with nothing after it sends the original error to the caller, with its number. <code>PRINT</code> only writes a message, and the caller goes on as if all went well.</li>
<li>A client timeout just stops the batch, and <code>CATCH</code> doesn't run. <code>SET XACT_ABORT ON</code> makes the server roll back in that case too.</li>
<li>An <code>UPDATE</code> that matches no row isn't an error. Check <code>@@ROWCOUNT</code> <b>right after</b> it: the next statement changes it.</li></ul>`,
    he: `<p>השלד של פרוצדורה שמשנה יותר מדבר אחד:</p>
<pre>CREATE OR ALTER PROCEDURE dbo.MoveBook @BookId INT, @ShelfId INT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    BEGIN TRY
        BEGIN TRANSACTION;

        UPDATE dbo.Books SET ShelfId = @ShelfId WHERE BookId = @BookId;
        IF @@ROWCOUNT = 0
            THROW 50100, 'No such book.', 1;
        INSERT INTO dbo.Moves (BookId, ShelfId) VALUES (@BookId, @ShelfId);

        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT &gt; 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END</pre>
<ul><li>שגיאה קופצת ל-<code>CATCH</code>, אבל היא <b>לא</b> סוגרת את ה-transaction. הערך <code>@@TRANCOUNT</code> אומר כמה פתוחים.</li>
<li>הפקודה <code>THROW;</code> בלי כלום אחריה שולחת לקורא את השגיאה המקורית, עם המספר שלה. לעומתה, <code>PRINT</code> רק כותבת הודעה, והקורא ממשיך כאילו הכול עבר טוב.</li>
<li>כשיש timeout אצל הלקוח, ה-batch פשוט נעצר, וה-<code>CATCH</code> לא רץ. ההגדרה <code>SET XACT_ABORT ON</code> גורמת לשרת לעשות rollback גם במקרה הזה.</li>
<li>פקודת <code>UPDATE</code> שלא מתאימה לאף שורה היא לא שגיאה. בדוק את <code>@@ROWCOUNT</code> <b>מיד אחריה</b>: הפקודה הבאה משנה אותו.</li></ul>`
  },
  task: {
    en: `<p>Fix <code>dbo.TransferCredits(@FromId, @ToId, @Amount)</code> in <code>query.sql</code>. It moves credits between two accounts and writes one row in <code>dbo.Transfers</code>. The rules, in this order:</p><ul><li><code>@Amount</code> is NULL, 0 or negative: error <code>50011</code>;</li><li>both accounts are the same: error <code>50012</code>;</li><li>one of them doesn't exist: error <code>50013</code>;</li><li>the balance of the sender is smaller than the amount: error <code>50014</code>. Taking everything, down to 0, is fine.</li></ul><p>After <b>any</b> error, also one that you didn't expect:</p><ul><li>no table changed, and no transaction is open;</li><li>the caller gets the error, with the original number.</li></ul><p>Set <code>XACT_ABORT</code> to <code>ON</code> in the procedure. A client timeout can't be tested here, so the check only looks for it in the code. Assume that the caller has no open transaction.</p>`,
    he: `<p>תקן את <code>dbo.TransferCredits(@FromId, @ToId, @Amount)</code> בקובץ <code>query.sql</code>. היא מעבירה קרדיטים בין שני חשבונות וכותבת שורה אחת ב-<code>dbo.Transfers</code>. הכללים, לפי הסדר:</p><ul><li>הערך של <code>@Amount</code> הוא NULL, 0 או שלילי: שגיאה <code>50011</code>.</li><li>שני החשבונות זהים: שגיאה <code>50012</code>.</li><li>אחד מהם לא קיים: שגיאה <code>50013</code>.</li><li>היתרה של השולח קטנה מהסכום: שגיאה <code>50014</code>. מותר לקחת הכול, עד 0.</li></ul><p>אחרי <b>כל</b> שגיאה, גם כזאת שלא ציפית לה:</p><ul><li>אף טבלה לא השתנתה, ואין transaction פתוח.</li><li>הקורא מקבל את השגיאה, עם המספר המקורי.</li></ul><p>הגדר בפרוצדורה <code>XACT_ABORT</code> כ-<code>ON</code>. אי אפשר לבדוק כאן timeout של לקוח, ולכן הבדיקה רק מחפשת את זה בקוד. הנח שלקורא אין transaction פתוח.</p>`
  },
  setup: CREDITS,
  files: { "query.sql": `CREATE OR ALTER PROCEDURE dbo.TransferCredits
    @FromId INT,
    @ToId   INT,
    @Amount DECIMAL(12,2)
AS
BEGIN
    SET NOCOUNT ON;

    BEGIN TRY
        BEGIN TRANSACTION;

        UPDATE dbo.Accounts SET Balance = Balance + @Amount WHERE AccountId = @ToId;
        UPDATE dbo.Accounts SET Balance = Balance - @Amount WHERE AccountId = @FromId;
        INSERT INTO dbo.Transfers (FromId, ToId, Amount) VALUES (@FromId, @ToId, @Amount);

        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        PRINT ERROR_MESSAGE();
    END CATCH
END
GO

EXEC dbo.TransferCredits @FromId = 1, @ToId = 2, @Amount = 30;
SELECT AccountId, Team, Balance FROM dbo.Accounts ORDER BY AccountId;
` },
  checks: [
    { t: { en: "a good transfer moves the credits and writes one row", he: "העברה תקינה מזיזה את הקרדיטים וכותבת שורה אחת" }, run: async (T) => { const r = await transfer(T, "2, 3, 50"); T.eq(r.number, 0, "the error number of a good transfer"); same(T, r.accounts, "AccountId Balance", [[1, 70], [2, 30], [3, 50]], "accounts"); same(T, r.log, "FromId ToId Amount", [[1, 2, 30], [2, 3, 50]], "dbo.Transfers"); T.eq(r.open, 0, "@@TRANCOUNT"); } },
    { t: { en: "a bad amount and the same account twice", he: "סכום לא תקין, ואותו חשבון פעמיים" }, run: async (T) => { for (const a of ["0", "-5", "NULL"]) await refused(T, `1, 2, ${a}`, 50011); await refused(T, "1, 1, 10", 50012); await refused(T, "1, 1, 0", 50011); } },
    { t: { en: "an account that doesn't exist, on each side", he: "חשבון שלא קיים, בכל אחד מהצדדים" }, run: async (T) => { await refused(T, "1, 99, 10", 50013); await refused(T, "99, 1, 10", 50013); await refused(T, "1, 99, 5000", 50013); } },
    { t: { en: "not enough credits", he: "אין מספיק קרדיטים" }, run: async (T) => { await refused(T, "1, 2, 70.01", 50014); await refused(T, "3, 1, 1", 50014); } },
    { t: { en: "an error that nobody expected reaches the caller, and leaves nothing behind", he: "שגיאה שאף אחד לא ציפה לה מגיעה לקורא, ולא משאירה כלום" }, run: async (T) => refused(T, "1, 2, 45", 547, { before: CREDITS + "ALTER TABLE dbo.Transfers ADD CONSTRAINT CK_Transfers_Max CHECK (Amount <= 40);" }) },
    { t: { en: "XACT_ABORT is on", he: "ההגדרה XACT_ABORT פעילה" }, run: async (T) => T.ok(/SET\s+(NOCOUNT\s*,\s*)?XACT_ABORT(\s*,\s*NOCOUNT)?\s+ON/i.test(T.code("query.sql")), "no SET XACT_ABORT ON in query.sql: after a client timeout the transaction would stay open and keep its locks") }
  ],
  solution: { "query.sql": `CREATE OR ALTER PROCEDURE dbo.TransferCredits
    @FromId INT,
    @ToId   INT,
    @Amount DECIMAL(12,2)
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    BEGIN TRY
        IF @Amount IS NULL OR @Amount <= 0
            THROW 50011, 'The amount must be more than 0.', 1;
        IF @FromId = @ToId
            THROW 50012, 'The two accounts are the same.', 1;
        IF (SELECT COUNT(*) FROM dbo.Accounts WHERE AccountId IN (@FromId, @ToId)) < 2
            THROW 50013, 'One of the accounts does not exist.', 1;

        BEGIN TRANSACTION;

        -- the test and the change are one statement, so nobody can spend the balance in between
        UPDATE dbo.Accounts
        SET Balance = Balance - @Amount
        WHERE AccountId = @FromId AND Balance >= @Amount;
        IF @@ROWCOUNT = 0
            THROW 50014, 'Not enough credits.', 1;

        UPDATE dbo.Accounts SET Balance = Balance + @Amount WHERE AccountId = @ToId;
        IF @@ROWCOUNT = 0
            THROW 50013, 'One of the accounts does not exist.', 1;
        INSERT INTO dbo.Transfers (FromId, ToId, Amount) VALUES (@FromId, @ToId, @Amount);

        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END
GO

EXEC dbo.TransferCredits @FromId = 1, @ToId = 2, @Amount = 30;
SELECT AccountId, Team, Balance FROM dbo.Accounts ORDER BY AccountId;
` },
  hints: [
    { en: `Fix the <code>CATCH</code> first: roll back when a transaction is open, and then <code>THROW;</code>. That alone solves "nothing changed" and "the caller knows".`, he: `תקן קודם את ה-<code>CATCH</code>: עשה rollback אם יש transaction פתוח, ואז <code>THROW;</code>. זה לבד פותר את "שום דבר לא השתנה" ואת "הקורא יודע".` },
    { en: `The rules on the input don't need a transaction. Check them before <code>BEGIN TRANSACTION</code>, in the order of the task.`, he: `הכללים על הקלט לא צריכים transaction. בדוק אותם לפני <code>BEGIN TRANSACTION</code>, לפי הסדר שבמשימה.` },
    { en: `For the balance: <code>UPDATE ... WHERE AccountId = @FromId AND Balance &gt;= @Amount</code>, and right after it <code>IF @@ROWCOUNT = 0 THROW 50014, ...</code>.`, he: `בשביל היתרה: <code>UPDATE ... WHERE AccountId = @FromId AND Balance &gt;= @Amount</code>, ומיד אחריו <code>IF @@ROWCOUNT = 0 THROW 50014, ...</code>.` }
  ],
  lessons: ["db-transactions", "dba-sql-server-essentials"],
  after: {
    en: `<ul><li>Reading the balance into a variable and updating after it is a race. Two calls both read 100 and both spend 80. Put the test in the <code>WHERE</code> of the <code>UPDATE</code>, and keep the <code>CHECK</code> as a second line of defence.</li><li>A transfer from 1 to 2 and one from 2 to 1 at the same moment can deadlock. Always update the lower id first, and let the caller retry on error 1205.</li><li><code>ROLLBACK</code> goes back to the <b>outermost</b> <code>BEGIN TRANSACTION</code>. If the caller had a transaction of its own, that work is gone too. "Nested" transactions in SQL Server only count.</li><li>A timeout tells the client nothing about the result. Send a request id, keep it in <code>dbo.Transfers</code> with a unique constraint, and a retry can't pay twice.</li></ul>`,
    he: `<ul><li>לקרוא את היתרה למשתנה ולעדכן אחר כך זה race. שתי קריאות קוראות 100, ושתיהן מוציאות 80. שים את הבדיקה ב-<code>WHERE</code> של ה-<code>UPDATE</code>, והשאר את ה-<code>CHECK</code> כקו הגנה שני.</li><li>העברה מ-1 ל-2 והעברה מ-2 ל-1 באותו רגע יכולות להיכנס ל-deadlock. עדכן תמיד קודם את ה-id הנמוך, ותן לקורא לנסות שוב כשמתקבלת שגיאה 1205.</li><li>הפקודה <code>ROLLBACK</code> חוזרת עד ל-<code>BEGIN TRANSACTION</code> <b>החיצוני ביותר</b>. אם לקורא היה transaction משלו, גם העבודה שלו נעלמת. ב-SQL Server, "קינון" של transaction-ים הוא רק מונה.</li><li>אחרי timeout הלקוח לא יודע מה הייתה התוצאה. שלח מזהה בקשה, שמור אותו ב-<code>dbo.Transfers</code> עם אילוץ ייחודי, וניסיון חוזר לא ישלם פעמיים.</li></ul>`
  }
},
{
  id: "ms-host-sync-audit", track: "sqlserver", level: 3, kind: "write", minutes: 30,
  title: { en: "Sync an inventory, and write down what changed", he: "לסנכרן מלאי, ולרשום מה השתנה" },
  why: { en: "A nightly scan updates the list of hosts. When somebody asks \"who changed the owner of db-1, and when?\", the answer must already be in a table.", he: "סריקה לילית מעדכנת את רשימת השרתים. כשמישהו שואל \"מי שינה את ה-owner של db-1, ומתי?\", התשובה כבר צריכה להיות בטבלה." },
  learn: {
    en: `<p><code>OUTPUT</code> gives back the rows that a statement changed, before (<code>deleted</code>) and after (<code>inserted</code>). With <code>INTO</code> they go to a table, in the same statement:</p>
<pre>UPDATE dbo.Prices
SET Price = Price * 1.1
OUTPUT deleted.ItemId, deleted.Price, inserted.Price
INTO dbo.PriceLog (ItemId, OldPrice, NewPrice)
WHERE Currency = 'EUR';</pre>
<p><code>MERGE</code> compares two tables and does the insert, the update and the delete in <b>one</b> statement:</p>
<pre>MERGE dbo.Prices WITH (HOLDLOCK) AS t
USING dbo.NewPrices AS s ON s.ItemId = t.ItemId
WHEN MATCHED AND t.Price &lt;&gt; s.Price THEN
    UPDATE SET Price = s.Price
WHEN NOT MATCHED BY TARGET THEN
    INSERT (ItemId, Price) VALUES (s.ItemId, s.Price)
WHEN NOT MATCHED BY SOURCE THEN
    DELETE
OUTPUT $action, inserted.ItemId, deleted.Price, inserted.Price;</pre>
<ul><li>Without the <code>AND</code> after <code>MATCHED</code>, every row is "changed" every night, and the log is full of nothing.</li>
<li><code>a &lt;&gt; b</code> isn't true when one of them is NULL. <code>a IS DISTINCT FROM b</code> (from SQL Server 2022) is.</li>
<li><code>$action</code> is the text INSERT, UPDATE or DELETE. You can use it in a <code>CASE</code>.</li>
<li><code>MERGE</code> must end with a semicolon.</li></ul>
<p>Separate <code>UPDATE</code> and <code>INSERT</code> statements are fine too. Then put them in one transaction, with <code>SET XACT_ABORT ON</code>.</p>`,
    he: `<p>הביטוי <code>OUTPUT</code> מחזיר את השורות שהפקודה שינתה, לפני (<code>deleted</code>) ואחרי (<code>inserted</code>). עם <code>INTO</code> הן נכנסות לטבלה, באותה פקודה:</p>
<pre>UPDATE dbo.Prices
SET Price = Price * 1.1
OUTPUT deleted.ItemId, deleted.Price, inserted.Price
INTO dbo.PriceLog (ItemId, OldPrice, NewPrice)
WHERE Currency = 'EUR';</pre>
<p>הפקודה <code>MERGE</code> משווה שתי טבלאות ועושה את ההוספה, העדכון והמחיקה בפקודה <b>אחת</b>:</p>
<pre>MERGE dbo.Prices WITH (HOLDLOCK) AS t
USING dbo.NewPrices AS s ON s.ItemId = t.ItemId
WHEN MATCHED AND t.Price &lt;&gt; s.Price THEN
    UPDATE SET Price = s.Price
WHEN NOT MATCHED BY TARGET THEN
    INSERT (ItemId, Price) VALUES (s.ItemId, s.Price)
WHEN NOT MATCHED BY SOURCE THEN
    DELETE
OUTPUT $action, inserted.ItemId, deleted.Price, inserted.Price;</pre>
<ul><li>בלי ה-<code>AND</code> שאחרי <code>MATCHED</code>, כל שורה "משתנה" בכל לילה, והיומן מלא בכלום.</li>
<li>התנאי <code>a &lt;&gt; b</code> הוא לא true כשאחד מהם NULL. התנאי <code>a IS DISTINCT FROM b</code> (מגרסת SQL Server 2022) כן.</li>
<li>הערך <code>$action</code> הוא הטקסט INSERT, UPDATE או DELETE. אפשר להשתמש בו בתוך <code>CASE</code>.</li>
<li>פקודת <code>MERGE</code> חייבת להסתיים בנקודה-פסיק.</li></ul>
<p>גם פקודות <code>UPDATE</code> ו-<code>INSERT</code> נפרדות הן בסדר. במקרה כזה שים אותן ב-transaction אחד, עם <code>SET XACT_ABORT ON</code>.</p>`
  },
  task: {
    en: `<p>In <code>sync.sql</code>, make <code>dbo.Hosts</code> match <code>dbo.Scan</code> (by <code>Name</code>), and write one row in <code>dbo.HostAudit</code> for every host that changed:</p><ul><li>A new name: insert the host. <code>Action</code> is <code>insert</code>, and the old values are NULL.</li><li><code>Cpu</code> or <code>Owner</code> is different, also from NULL or to NULL: update it. A retired host that is in the scan again is alive: <code>RetiredAt</code> becomes NULL, even if nothing else changed. In both cases <code>Action</code> is <code>update</code>.</li><li>A living host that isn't in the scan: set <code>RetiredAt</code> to the current time, and don't delete the row. <code>Action</code> is <code>retire</code>.</li><li>Every other host stays as it is, with no audit row. So a second run on the same scan writes nothing.</li></ul><p><code>OldCpu</code> and <code>OldOwner</code> are the values before the change, and <code>NewCpu</code> and <code>NewOwner</code> are the values after it (for <code>retire</code> they are equal).</p><p>The file is all or nothing: after an error both tables are as before, and no transaction is open.</p>`,
    he: `<p>בקובץ <code>sync.sql</code>, גרום ל-<code>dbo.Hosts</code> להתאים ל-<code>dbo.Scan</code> (לפי <code>Name</code>), וכתוב שורה אחת ב-<code>dbo.HostAudit</code> לכל שרת שהשתנה:</p><ul><li>שם חדש: הוסף את השרת. הערך של <code>Action</code> הוא <code>insert</code>, והערכים הישנים הם NULL.</li><li>הערך של <code>Cpu</code> או של <code>Owner</code> שונה, גם מ-NULL או אל NULL: עדכן אותו. שרת שיצא משימוש ומופיע שוב בסריקה הוא חי: <code>RetiredAt</code> הופך ל-NULL, גם אם שום דבר אחר לא השתנה. בשני המקרים <code>Action</code> הוא <code>update</code>.</li><li>שרת חי שלא נמצא בסריקה: רשום ב-<code>RetiredAt</code> את הזמן הנוכחי, ואל תמחק את השורה. הערך של <code>Action</code> הוא <code>retire</code>.</li><li>כל שרת אחר נשאר כמו שהוא, בלי שורה ביומן. לכן הרצה שנייה על אותה סריקה לא כותבת כלום.</li></ul><p>העמודות <code>OldCpu</code> ו-<code>OldOwner</code> הן הערכים לפני השינוי, והעמודות <code>NewCpu</code> ו-<code>NewOwner</code> הן הערכים אחריו (ב-<code>retire</code> הם שווים).</p><p>הקובץ הוא הכול או כלום: אחרי שגיאה שתי הטבלאות נשארות כמו שהיו, ואין transaction פתוח.</p>`
  },
  setup: HOSTS,
  files: { "sync.sql": `UPDATE h
SET Cpu = s.Cpu, Owner = s.Owner
FROM dbo.Hosts AS h
JOIN dbo.Scan AS s ON s.Name = h.Name;

INSERT INTO dbo.Hosts (Name, Cpu, Owner)
SELECT s.Name, s.Cpu, s.Owner
FROM dbo.Scan AS s
WHERE NOT EXISTS (SELECT 1 FROM dbo.Hosts AS h WHERE h.Name = s.Name);
` },
  open: "sync.sql",
  preview: { cmd: "sqlcmd -i setup.sql,sync.sql,show.sql", run: async (T) => { const r = await T.sql([HOST_ROWS, AUDIT_ROWS]); return [r.out, "-- dbo.Hosts", r.results[0].error || r.results[0].out, "-- dbo.HostAudit", r.results[1].error || r.results[1].out].join("\n"); } },
  checks: [
    { t: { en: "dbo.Hosts matches the scan, and missing hosts are retired", he: "הטבלה dbo.Hosts תואמת לסריקה, ושרתים שחסרים יצאו משימוש" }, run: async (T) => same(T, await T.rows(HOST_ROWS), "Name Cpu Owner Retired", HOSTS_WANT, "dbo.Hosts") },
    { t: { en: "the audit has one row for each real change, with old and new values", he: "ביומן יש שורה אחת לכל שינוי אמיתי, עם הערך הישן והחדש" }, run: async (T) => same(T, await T.rows(AUDIT_ROWS), "Name Action OldCpu NewCpu OldOwner NewOwner", AUDIT_WANT, "dbo.HostAudit") },
    { t: { en: "a second run changes nothing and writes nothing", he: "הרצה שנייה לא משנה כלום ולא כותבת כלום" }, run: async (T) => { const f = T.src("sync.sql"), r = await T.rows([HOST_ROWS, AUDIT_ROWS], { files: { "1.sql": f, "2.sql": f } }); same(T, r[0], "Name Cpu Owner Retired", HOSTS_WANT, "dbo.Hosts after two runs"); same(T, r[1], "Name Action", AUDIT_WANT.map(x => x.slice(0, 2)), "dbo.HostAudit after two runs"); } },
    { t: { en: "a host that was retired long ago keeps its date", he: "שרת שיצא משימוש מזמן שומר על התאריך שלו" }, run: async (T) => { const r = await T.rows("SELECT Name, CONVERT(VARCHAR(10), RetiredAt, 23) AS RetiredOn FROM dbo.Hosts WHERE Name = 'old-2'"); same(T, r, "Name RetiredOn", [["old-2", "2026-01-01"]], "RetiredAt of old-2"); const a = await T.rows(AUDIT_ROWS); T.ok(a.length > 0, "dbo.HostAudit is empty"); } },
    { t: { en: "all or nothing, whichever step fails", he: "הכול או כלום, לא משנה איזה שלב נכשל" }, run: async (T) => {
      for (const [c, what] of [["Name <> 'new-1'", "the insert"], ["Cpu < 16", "an update"], ["Name <> 'job-2' OR RetiredAt IS NULL", "a retire"]]) {
        const r = await T.sql([HOST_ROWS, AUDIT_ROWS], { before: HOSTS + `ALTER TABLE dbo.Hosts ADD CONSTRAINT CK_Test CHECK (${c});` });
        T.ok(!r.ok, `${what} broke a CHECK constraint, so the file must end with an error`); same(T, r.results[0].objects, "Name Cpu Owner Retired", HOSTS_BEFORE, `dbo.Hosts after ${what} failed`); T.eq(r.results[1].objects.length, 0, `rows in dbo.HostAudit after ${what} failed`); T.ok(!r.openTran, `a transaction is still open after ${what} failed`);
      }
    } }
  ],
  solution: { "sync.sql": `SET NOCOUNT ON;
SET XACT_ABORT ON;

MERGE dbo.Hosts WITH (HOLDLOCK) AS t
USING dbo.Scan AS s ON s.Name = t.Name
WHEN MATCHED AND (t.Cpu <> s.Cpu OR t.Owner IS DISTINCT FROM s.Owner OR t.RetiredAt IS NOT NULL) THEN
    UPDATE SET Cpu = s.Cpu, Owner = s.Owner, RetiredAt = NULL
WHEN NOT MATCHED BY TARGET THEN
    INSERT (Name, Cpu, Owner) VALUES (s.Name, s.Cpu, s.Owner)
WHEN NOT MATCHED BY SOURCE AND t.RetiredAt IS NULL THEN
    UPDATE SET RetiredAt = SYSUTCDATETIME()
OUTPUT
    CASE WHEN $action = 'INSERT' THEN 'insert' WHEN inserted.RetiredAt IS NOT NULL THEN 'retire' ELSE 'update' END,
    inserted.Name, deleted.Cpu, inserted.Cpu, deleted.Owner, inserted.Owner
INTO dbo.HostAudit (Action, Name, OldCpu, NewCpu, OldOwner, NewOwner);
` },
  hints: [
    { en: `Three branches: <code>MATCHED</code>, <code>NOT MATCHED BY TARGET</code> and <code>NOT MATCHED BY SOURCE</code>. The first and the last need an <code>AND</code>, so that they touch only hosts that really change.`, he: `שלושה ענפים: <code>MATCHED</code>, <code>NOT MATCHED BY TARGET</code> ו-<code>NOT MATCHED BY SOURCE</code>. הראשון והאחרון צריכים <code>AND</code>, כדי לגעת רק בשרתים שבאמת משתנים.` },
    { en: `"Really changed" has three parts: another <code>Cpu</code>, another <code>Owner</code> (with NULL), or <code>RetiredAt</code> isn't NULL. For the owner use <code>IS DISTINCT FROM</code>.`, he: `לתנאי "באמת השתנה" יש שלושה חלקים: <code>Cpu</code> אחר, <code>Owner</code> אחר (כולל NULL), או <code>RetiredAt</code> שאינו NULL. בשביל ה-owner השתמש ב-<code>IS DISTINCT FROM</code>.` },
    { en: `<code>$action</code> is UPDATE for a retire too. In the <code>OUTPUT</code>, tell them apart with a <code>CASE</code>: after a retire <code>inserted.RetiredAt</code> isn't NULL.`, he: `הערך <code>$action</code> הוא UPDATE גם כשהשרת יוצא משימוש. הבדל ביניהם ב-<code>OUTPUT</code> עם <code>CASE</code>: אחרי <code>retire</code> הערך של <code>inserted.RetiredAt</code> הוא לא NULL.` }
  ],
  lessons: ["dba-sql-server-essentials"],
  after: {
    en: `<ul><li><code>MERGE</code> isn't safe against a second session by itself. Without <code>HOLDLOCK</code>, two runs can both decide "not there" and one fails with error 2627. The editor accepts the hint but has no locks to show it.</li><li>A scan that failed halfway is an empty or short table, and then this statement retires the whole fleet. Count first, and stop when more hosts would be retired than is normal.</li><li>The table after <code>OUTPUT ... INTO</code> can't have triggers, foreign keys or <code>CHECK</code> constraints. If the audit table has them, output into a table variable first.</li><li>If all you need is history, a system-versioned temporal table keeps every old version by itself. An audit table is better when you need the reason, the user or the job that did it.</li></ul>`,
    he: `<ul><li>הפקודה <code>MERGE</code> לבדה לא מוגנת מפני session שני. בלי <code>HOLDLOCK</code>, שתי הרצות יכולות להחליט יחד "לא קיים", ואחת מהן נכשלת עם שגיאה 2627. העורך הזה מקבל את ה-hint, אבל אין בו נעילות שיראו את ההבדל.</li><li>סריקה שנכשלה באמצע היא טבלה ריקה או קצרה, ואז הפקודה הזאת מוציאה משימוש את כל השרתים. ספור קודם, ועצור כשעומדים לצאת משימוש יותר שרתים מהרגיל.</li><li>לטבלה שאחרי <code>OUTPUT ... INTO</code> אסור שיהיו trigger-ים, מפתחות זרים או אילוצי <code>CHECK</code>. אם יש אותם בטבלת ה-audit, כתוב קודם למשתנה מסוג טבלה.</li><li>אם צריך רק היסטוריה, טבלת temporal (עם system versioning) שומרת לבד כל גרסה ישנה. טבלת audit עדיפה כשצריך גם את הסיבה, את המשתמש או את התהליך שעשה את השינוי.</li></ul>`
  }
},
{
  id: "ms-dedupe-customers", track: "sqlserver", level: 4, kind: "write", minutes: 35,
  title: { en: "Merge duplicate customers without losing their orders", he: "לאחד לקוחות כפולים בלי לאבד את ההזמנות שלהם" },
  why: { en: "The unique index on the email can't be created: the same customer is there three times, and each copy has its own orders. Deleting \"all but the first\" keeps the wrong row or fails on the foreign key.", he: "אי אפשר ליצור אינדקס ייחודי על האימייל: אותו לקוח מופיע שלוש פעמים, ולכל עותק יש הזמנות משלו. מחיקה של \"הכול חוץ מהראשון\" משאירה את השורה הלא נכונה, או נכשלת על המפתח הזר." },
  learn: {
    en: `<p>Number the copies, and number 1 is the one to keep:</p>
<pre>WITH Ranked AS (
    SELECT DeviceId,
           ROW_NUMBER() OVER (PARTITION BY SerialNo ORDER BY InstalledOn DESC, DeviceId) AS rn,
           FIRST_VALUE(DeviceId) OVER (PARTITION BY SerialNo ORDER BY InstalledOn DESC, DeviceId) AS KeepId
    FROM dbo.Devices
)
SELECT DeviceId, KeepId
INTO #Map
FROM Ranked
WHERE rn &gt; 1;</pre>
<ul><li>Save the result in a temp table (<code>#Map</code>). After the first change, the numbers would come out different.</li>
<li>Change a table through a join:
<pre>UPDATE r SET DeviceId = m.KeepId
FROM dbo.Readings AS r JOIN #Map AS m ON m.DeviceId = r.DeviceId;</pre></li>
<li>The order of the work: first the children point to the row you keep, then the copies are deleted. The foreign key guards you all the way.</li>
<li>A child table with its own primary key can clash: both copies have the same child. Insert only what is missing, and then delete the old ones.</li>
<li><code>PARTITION BY</code> puts all the NULLs in <b>one</b> group, as if they were equal.</li>
<li>A <b>filtered</b> unique index, <code>CREATE UNIQUE INDEX ... WHERE SerialNo IS NOT NULL</code>, allows many NULLs. A plain unique index in SQL Server allows only one.</li></ul>`,
    he: `<p>ממספרים את העותקים, ומספר 1 הוא זה שנשאר:</p>
<pre>WITH Ranked AS (
    SELECT DeviceId,
           ROW_NUMBER() OVER (PARTITION BY SerialNo ORDER BY InstalledOn DESC, DeviceId) AS rn,
           FIRST_VALUE(DeviceId) OVER (PARTITION BY SerialNo ORDER BY InstalledOn DESC, DeviceId) AS KeepId
    FROM dbo.Devices
)
SELECT DeviceId, KeepId
INTO #Map
FROM Ranked
WHERE rn &gt; 1;</pre>
<ul><li>שמור את התוצאה בטבלה זמנית (<code>#Map</code>). אחרי השינוי הראשון המספרים כבר היו יוצאים אחרת.</li>
<li>שינוי של טבלה דרך join:
<pre>UPDATE r SET DeviceId = m.KeepId
FROM dbo.Readings AS r JOIN #Map AS m ON m.DeviceId = r.DeviceId;</pre></li>
<li>סדר העבודה: קודם הילדים עוברים להצביע על השורה שנשארת, ורק אז מוחקים את העותקים. המפתח הזר שומר עליך לאורך כל הדרך.</li>
<li>בטבלת ילדים עם primary key משלה יכולה להיות התנגשות: לשני העותקים יש אותו ילד. הוסף רק את מה שחסר, ואחר כך מחק את הישנים.</li>
<li>החלק <code>PARTITION BY</code> שם את כל ה-NULL-ים בקבוצה <b>אחת</b>, כאילו הם שווים.</li>
<li>אינדקס ייחודי <b>מסונן</b> (filtered), כלומר <code>CREATE UNIQUE INDEX ... WHERE SerialNo IS NOT NULL</code>, מאפשר הרבה NULL-ים. אינדקס ייחודי רגיל ב-SQL Server מאפשר רק אחד.</li></ul>`
  },
  task: {
    en: `<p>In <code>dedupe.sql</code>, merge the customers with the same <code>Email</code> (the comparison isn't case sensitive, which is the default in SQL Server):</p><ul><li><b>Which row stays:</b> a verified one before one that isn't. Then the latest <code>LastSeen</code>, where NULL is the oldest. Then the lowest <code>CustomerId</code>. Don't change the row itself.</li><li><b>Customers without an email</b> aren't duplicates of each other. Don't touch them.</li><li><b>Orders:</b> every order stays, and belongs to the customer who stays.</li><li><b>Tags:</b> the customer who stays has all the tags of all the copies, each tag once.</li><li>The other copies are deleted.</li><li>At the end, create the index <code>UX_Customers_Email</code>. It refuses a second customer with the same email, and allows many customers without one.</li></ul><p>All of it is one transaction. If any step fails, nothing changes and no transaction is open.</p>`,
    he: `<p>בקובץ <code>dedupe.sql</code>, אחד את הלקוחות עם אותו <code>Email</code> (ההשוואה לא רגישה לאותיות גדולות וקטנות, וזאת ברירת המחדל ב-SQL Server):</p><ul><li><b>איזו שורה נשארת:</b> קודם שורה מאומתת לפני שורה שאינה מאומתת. אחר כך ה-<code>LastSeen</code> המאוחר ביותר, כש-NULL הוא הישן ביותר. ואז ה-<code>CustomerId</code> הנמוך ביותר. אל תשנה את השורה עצמה.</li><li><b>לקוחות בלי אימייל</b> הם לא כפילויות אחד של השני. אל תיגע בהם.</li><li><b>הזמנות:</b> כל הזמנה נשארת, ושייכת ללקוח שנשאר.</li><li><b>תגיות:</b> ללקוח שנשאר יש את כל התגיות של כל העותקים, כל תגית פעם אחת.</li><li>שאר העותקים נמחקים.</li><li>בסוף, צור את האינדקס <code>UX_Customers_Email</code>. הוא מסרב ללקוח שני עם אותו אימייל, ומאפשר הרבה לקוחות בלי אימייל.</li></ul><p>הכול הוא transaction אחד. אם שלב כלשהו נכשל, שום דבר לא משתנה ואין transaction פתוח.</p>`
  },
  setup: PEOPLE + PEOPLE_DATA,
  files: { "dedupe.sql": `WITH Ranked AS (
    SELECT CustomerId, ROW_NUMBER() OVER (PARTITION BY Email ORDER BY CustomerId) AS rn
    FROM dbo.Customers
)
DELETE FROM Ranked WHERE rn > 1;

CREATE UNIQUE INDEX UX_Customers_Email ON dbo.Customers (Email);
` },
  open: "dedupe.sql",
  preview: { cmd: "sqlcmd -i setup.sql,dedupe.sql,show.sql", run: async (T) => { const r = await T.sql([CUST, ORD, TAGS]); return [r.out, ...r.results.flatMap((x, i) => ["-- " + ["dbo.Customers", "dbo.Orders", "dbo.CustomerTags"][i], x.error || x.out])].join("\n"); } },
  checks: [
    { t: { en: "the right copy of each customer stays", he: "העותק הנכון של כל לקוח נשאר" }, run: async (T) => T.eq((await T.rows(CUST)).map(r => get(r, "CustomerId")), [3, 5, 6, 8, 9, 10], "CustomerId of the customers who stay") },
    { t: { en: "every order is still there, with the customer who stays", he: "כל ההזמנות עדיין שם, אצל הלקוח שנשאר" }, run: async (T) => same(T, await T.rows(ORD), "OrderId CustomerId", [[101, 3], [102, 3], [103, 3], [104, 5], [105, 6], [106, 9], [107, 3]], "dbo.Orders") },
    { t: { en: "the tags of all the copies are merged", he: "התגיות של כל העותקים אוחדו" }, run: async (T) => same(T, await T.rows(TAGS), "CustomerId Tag", [[3, "beta"], [3, "eu"], [3, "vip"], [5, "eu"], [8, "eu"], [10, "vip"]], "dbo.CustomerTags") },
    { t: { en: "the index refuses a second email, and allows many NULLs", he: "האינדקס מסרב לאימייל שני, ומאפשר הרבה NULL-ים" }, run: async (T) => { const r = await T.sql(["INSERT INTO dbo.Customers VALUES (50, NULL, 0, NULL), (51, NULL, 0, NULL);", "INSERT INTO dbo.Customers VALUES (52, 'DAN@example.com', 0, NULL);", "DROP INDEX UX_Customers_Email ON dbo.Customers;"]); if (!r.ok) T.fail(r.error); T.ok(r.results[0].ok, "two more customers without an email were refused:\n" + r.results[0].error); T.ok(!r.results[1].ok, "a second DAN@example.com was accepted"); T.ok(r.results[2].ok, "no index named UX_Customers_Email:\n" + r.results[2].error); } },
    { t: { en: "right on another data set", he: "נכון גם על נתונים אחרים" }, run: async (T) => {
      const r = await T.rows([CUST, ORD, TAGS], { before: PEOPLE + "INSERT INTO dbo.Customers VALUES (20, 'x@example.com', 0, NULL), (21, 'X@example.com', 0, NULL), (22, 'x@example.com', 0, '2020-01-01'), (23, 'y@example.com', 0, '2026-01-01'), (24, 'y@example.com', 1, NULL); INSERT INTO dbo.Orders (CustomerId) VALUES (20), (21), (23); INSERT INTO dbo.CustomerTags VALUES (20, 'a'), (21, 'a'), (21, 'b'), (23, 'c'), (24, 'd');" });
      T.eq(r[0].map(x => [get(x, "CustomerId"), get(x, "Email")]), [[22, "x@example.com"], [24, "y@example.com"]], "customers who stay"); same(T, r[1], "OrderId CustomerId", [[101, 22], [102, 22], [103, 24]], "dbo.Orders"); same(T, r[2], "CustomerId Tag", [[22, "a"], [22, "b"], [24, "c"], [24, "d"]], "dbo.CustomerTags");
    } },
    { t: { en: "all or nothing: a late error undoes everything", he: "הכול או כלום: שגיאה מאוחרת מבטלת הכול" }, run: async (T) => {
      const r = await T.sql([CUST, ORD, TAGS, "INSERT INTO dbo.Customers VALUES (60, 'eve@example.com', 0, NULL);"], { before: PEOPLE + PEOPLE_DATA + "CREATE TABLE dbo.Invoices (InvoiceId INT PRIMARY KEY, CustomerId INT NOT NULL REFERENCES dbo.Customers (CustomerId)); INSERT INTO dbo.Invoices VALUES (1, 7);" });
      T.ok(!r.ok, "a new table dbo.Invoices still points to customer 7, so the file must end with an error"); T.eq(r.results.slice(0, 3).map(x => x.objects.length), [10, 7, 8], "rows in [Customers, Orders, CustomerTags] after the failed run");
      T.eq(r.results[1].objects.map(x => get(x, "CustomerId")), [1, 2, 3, 4, 7, 9, 1], "CustomerId of the orders after the failed run"); T.ok(!r.openTran, "a transaction is still open after the failed run"); T.ok(r.results[3].ok, "the index was created although the run failed");
    } }
  ],
  solution: { "dedupe.sql": `SET NOCOUNT ON;
SET XACT_ABORT ON;

BEGIN TRANSACTION;

-- the copies to remove, and the row that each of them becomes
WITH Ranked AS (
    SELECT
        CustomerId,
        ROW_NUMBER() OVER (PARTITION BY Email ORDER BY Verified DESC, LastSeen DESC, CustomerId) AS rn,
        FIRST_VALUE(CustomerId) OVER (PARTITION BY Email ORDER BY Verified DESC, LastSeen DESC, CustomerId) AS KeepId
    FROM dbo.Customers
    WHERE Email IS NOT NULL
)
SELECT CustomerId AS OldId, KeepId
INTO #Map
FROM Ranked
WHERE rn > 1;

UPDATE o
SET CustomerId = m.KeepId
FROM dbo.Orders AS o
JOIN #Map AS m ON m.OldId = o.CustomerId;

-- DISTINCT: two copies can bring the same new tag
INSERT INTO dbo.CustomerTags (CustomerId, Tag)
SELECT DISTINCT m.KeepId, t.Tag
FROM dbo.CustomerTags AS t
JOIN #Map AS m ON m.OldId = t.CustomerId
WHERE NOT EXISTS (SELECT 1 FROM dbo.CustomerTags AS k WHERE k.CustomerId = m.KeepId AND k.Tag = t.Tag);

DELETE FROM dbo.CustomerTags WHERE CustomerId IN (SELECT OldId FROM #Map);
DELETE FROM dbo.Customers WHERE CustomerId IN (SELECT OldId FROM #Map);

CREATE UNIQUE INDEX UX_Customers_Email ON dbo.Customers (Email) WHERE Email IS NOT NULL;

COMMIT TRANSACTION;
` },
  hints: [
    { en: `Build <code>#Map</code> first: the old id and the id to keep, only for rows with an email and only where <code>rn &gt; 1</code>. The three rules of "which row stays" are the <code>ORDER BY</code> of the window.`, he: `בנה קודם את <code>#Map</code>: ה-id הישן וה-id שנשאר, רק לשורות עם אימייל ורק כש-<code>rn &gt; 1</code>. שלושת הכללים של "איזו שורה נשארת" הם ה-<code>ORDER BY</code> של ה-window.` },
    { en: `Orders are a simple <code>UPDATE</code> with a join. Tags aren't: an <code>UPDATE</code> would break the primary key. Insert the missing ones with <code>SELECT DISTINCT ... WHERE NOT EXISTS</code>, and then delete the tags of the copies.`, he: `ההזמנות הן <code>UPDATE</code> פשוט עם join. התגיות לא: <code>UPDATE</code> היה שובר את ה-primary key. הוסף את החסרות עם <code>SELECT DISTINCT ... WHERE NOT EXISTS</code>, ואז מחק את התגיות של העותקים.` },
    { en: `Around it: <code>SET XACT_ABORT ON; BEGIN TRANSACTION; ... COMMIT TRANSACTION;</code>. Without <code>XACT_ABORT</code>, SQL Server goes on after a foreign key error and commits the half that worked.`, he: `מסביב לכול: <code>SET XACT_ABORT ON; BEGIN TRANSACTION; ... COMMIT TRANSACTION;</code>. בלי <code>XACT_ABORT</code>, השרת SQL Server ממשיך אחרי שגיאה של מפתח זר, ועושה commit לחצי שהצליח.` }
  ],
  lessons: ["sql-window-functions", "sql-ctes-advanced"],
  after: {
    en: `<ul><li>Between the cleanup and the index, a running application can insert a new duplicate. In production take a lock on the table inside the transaction (<code>WITH (TABLOCKX, HOLDLOCK)</code> on the first read), or run in a quiet hour.</li><li>One <code>DELETE</code> of millions of rows holds its locks and fills the transaction log. Do big cleanups in batches of a few thousand rows, driven by a <b>permanent</b> map table, so you can stop and go on.</li><li>Keep the map table. "Where did customer 1 go?" will be asked, and other systems still have the old id.</li><li>A filtered index needs the right session settings, for example <code>QUOTED_IDENTIFIER ON</code>. An old job that writes with it off gets error 1934 from the day the index exists.</li></ul>`,
    he: `<ul><li>בין הניקיון ליצירת האינדקס, אפליקציה שרצה יכולה להכניס כפילות חדשה. ב-production קח lock על הטבלה בתוך ה-transaction (עם <code>WITH (TABLOCKX, HOLDLOCK)</code> בקריאה הראשונה), או הרץ בשעה שקטה.</li><li>פקודת <code>DELETE</code> אחת של מיליוני שורות מחזיקה את הנעילות שלה וממלאת את ה-transaction log. ניקיון גדול עושים במנות של כמה אלפי שורות, לפי טבלת מיפוי <b>קבועה</b>, כדי שאפשר יהיה לעצור ולהמשיך.</li><li>שמור את טבלת המיפוי. מישהו עוד ישאל "לאן נעלם לקוח 1?", ולמערכות אחרות עדיין יש את ה-id הישן.</li><li>אינדקס מסונן דורש הגדרות session מתאימות, למשל <code>QUOTED_IDENTIFIER ON</code>. תהליך ישן שכותב כשההגדרה כבויה יקבל שגיאה 1934 מהיום שבו האינדקס קיים.</li></ul>`
  }
},
{
  id: "ms-safe-dynamic-sql", track: "sqlserver", level: 4, kind: "fix", minutes: 30,
  title: { en: "Dynamic SQL that can't be injected", he: "קוד SQL דינמי שאי אפשר להזריק אליו" },
  why: { en: "Every region has its own table and the user picks the sort column, so the query must be built as text. As it is now, the search box can delete a table.", he: "לכל אזור יש טבלה משלו והמשתמש בוחר את עמודת המיון, ולכן השאילתה חייבת להיבנות כטקסט. כמו שהיא עכשיו, תיבת החיפוש יכולה למחוק טבלה." },
  learn: {
    en: `<p>In dynamic SQL there are two kinds of input, and each has its own cure.</p>
<p><b>1. Values</b> (a name, a date, a number) never become part of the text. They are parameters of <code>sp_executesql</code>:</p>
<pre>DECLARE @sql NVARCHAR(MAX) =
    N'SELECT Title FROM dbo.Books WHERE Author = @Author AND Pages &lt; @Max';
EXEC sys.sp_executesql @sql,
    N'@Author NVARCHAR(50), @Max INT',     -- the declaration
    @Author = @Author, @Max = 300;         -- the values</pre>
<p><b>2. Names</b> (a table, a column) can't be parameters. Check them against a list, and put them in brackets with <code>QUOTENAME</code>, which also doubles a <code>]</code> inside the name:</p>
<pre>SELECT QUOTENAME(N'year-2026');        -- [year-2026]
SELECT QUOTENAME(N'a] DROP TABLE x');  -- [a]] DROP TABLE x]</pre>
<ul><li><code>QUOTENAME</code> stops an injection, but it doesn't say if the name is <b>allowed</b>. Without a list, the caller can sort by a secret column or read another table.</li>
<li><code>@x NOT IN (...)</code> isn't true when <code>@x</code> is NULL. Then <code>N'...' + NULL</code> makes the whole text NULL, and <code>sp_executesql</code> runs nothing, without an error.</li>
<li>In <code>LIKE</code> the characters <code>%</code>, <code>_</code> and <code>[</code> are wildcards. <code>CHARINDEX(@part, Title) &gt; 0</code> looks for plain text.</li></ul>`,
    he: `<p>ב-SQL דינמי יש שני סוגי קלט, ולכל אחד פתרון משלו.</p>
<p><b>1. ערכים</b> (שם, תאריך, מספר) אף פעם לא הופכים לחלק מהטקסט. הם פרמטרים של <code>sp_executesql</code>:</p>
<pre>DECLARE @sql NVARCHAR(MAX) =
    N'SELECT Title FROM dbo.Books WHERE Author = @Author AND Pages &lt; @Max';
EXEC sys.sp_executesql @sql,
    N'@Author NVARCHAR(50), @Max INT',     -- the declaration
    @Author = @Author, @Max = 300;         -- the values</pre>
<p><b>2. שמות</b> (של טבלה או עמודה) לא יכולים להיות פרמטרים. בודקים אותם מול רשימה, ושמים אותם בסוגריים מרובעים עם <code>QUOTENAME</code>, שגם מכפילה <code>]</code> שנמצא בתוך השם:</p>
<pre>SELECT QUOTENAME(N'year-2026');        -- [year-2026]
SELECT QUOTENAME(N'a] DROP TABLE x');  -- [a]] DROP TABLE x]</pre>
<ul><li>הפונקציה <code>QUOTENAME</code> עוצרת הזרקה, אבל היא לא אומרת אם השם <b>מותר</b>. בלי רשימה, הקורא יכול למיין לפי עמודה סודית או לקרוא טבלה אחרת.</li>
<li>התנאי <code>@x NOT IN (...)</code> הוא לא true כש-<code>@x</code> הוא NULL. ואז <code>N'...' + NULL</code> הופך את כל הטקסט ל-NULL, ו-<code>sp_executesql</code> לא מריצה כלום, בלי שגיאה.</li>
<li>ב-<code>LIKE</code> התווים <code>%</code>, <code>_</code> ו-<code>[</code> הם wildcard-ים. לעומת זאת, <code>CHARINDEX(@part, Title) &gt; 0</code> מחפש טקסט פשוט.</li></ul>`
  },
  task: {
    en: `<p>Fix <code>dbo.SearchMetrics</code> in <code>query.sql</code>. Keep the name, the parameters with their defaults, and the columns <code>MetricId</code>, <code>Host</code>, <code>Cpu</code>, <code>Memory</code>:</p><ul><li><code>@Region</code>: the rows come from the table <code>dbo.[metrics-&lt;region&gt;]</code>. The regions are the rows of <code>dbo.Regions</code>. Any other value, or NULL, is error <code>50020</code>. A new region (a table and a row) must work without a change in the procedure.</li><li><code>@Host</code>: only hosts whose name <b>contains</b> this text. All its characters are plain text, also <code>'</code>, <code>%</code>, <code>_</code> and <code>[</code>. NULL means every host.</li><li><code>@SortBy</code>: <code>Host</code>, <code>Cpu</code> or <code>Memory</code>. Any other value, or NULL, is error <code>50021</code>.</li><li><code>@Desc</code>: 1 is from high to low, 0 is from low to high. Equal rows are always in the order of <code>MetricId</code>, from low to high.</li><li><code>@Top</code>: at most so many rows.</li></ul><p>No input may ever run as SQL. Use <code>sp_executesql</code>, and send <code>@Host</code> and <code>@Top</code> as parameters.</p>`,
    he: `<p>תקן את <code>dbo.SearchMetrics</code> בקובץ <code>query.sql</code>. השאר את השם, את הפרמטרים עם ברירות המחדל, ואת העמודות <code>MetricId</code>, <code>Host</code>, <code>Cpu</code>, <code>Memory</code>:</p><ul><li>הפרמטר <code>@Region</code>: השורות באות מהטבלה <code>dbo.[metrics-&lt;region&gt;]</code>. האזורים הם השורות של <code>dbo.Regions</code>. כל ערך אחר, או NULL, הוא שגיאה <code>50020</code>. אזור חדש (טבלה ושורה) חייב לעבוד בלי לשנות את הפרוצדורה.</li><li>הפרמטר <code>@Host</code>: רק שרתים שהשם שלהם <b>מכיל</b> את הטקסט הזה. כל התווים שלו הם טקסט פשוט, גם <code>'</code>, <code>%</code>, <code>_</code> ו-<code>[</code>. הערך NULL אומר כל שרת.</li><li>הפרמטר <code>@SortBy</code>: הערכים <code>Host</code>, <code>Cpu</code> או <code>Memory</code>. כל ערך אחר, או NULL, הוא שגיאה <code>50021</code>.</li><li>הפרמטר <code>@Desc</code>: הערך 1 הוא מהגבוה לנמוך, ו-0 מהנמוך לגבוה. שורות שוות הן תמיד לפי <code>MetricId</code>, מהנמוך לגבוה.</li><li>הפרמטר <code>@Top</code>: לכל היותר כמות כזאת של שורות.</li></ul><p>אסור שקלט כלשהו ירוץ אי פעם כ-SQL. השתמש ב-<code>sp_executesql</code>, ושלח את <code>@Host</code> ואת <code>@Top</code> כפרמטרים.</p>`
  },
  setup: METRICS,
  files: { "query.sql": `CREATE OR ALTER PROCEDURE dbo.SearchMetrics
    @Region NVARCHAR(200),
    @Host   NVARCHAR(200) = NULL,
    @SortBy NVARCHAR(200) = N'Host',
    @Desc   BIT = 0,
    @Top    INT = 10
AS
BEGIN
    SET NOCOUNT ON;

    DECLARE @sql NVARCHAR(MAX) =
        N'SELECT TOP (' + CAST(@Top AS NVARCHAR(10)) + N') MetricId, Host, Cpu, Memory'
      + N' FROM dbo.[metrics-' + @Region + N']'
      + N' WHERE Host LIKE ''%' + ISNULL(@Host, N'') + N'%'''
      + N' ORDER BY ' + @SortBy + CASE WHEN @Desc = 1 THEN N' DESC' ELSE N'' END;

    EXEC (@sql);
END
GO

EXEC dbo.SearchMetrics @Region = N'eu-1', @SortBy = N'Cpu', @Desc = 1, @Top = 3;
` },
  checks: [
    { t: { en: "sorts by the chosen column, both ways, ties by MetricId", he: "ממיינת לפי העמודה שנבחרה, בשני הכיוונים, ותיקו לפי MetricId" }, run: async (T) => { T.eq(await ids(T, "@Region = N'eu-1', @SortBy = N'Cpu', @Desc = 1"), [2, 3, 1, 4, 5], "MetricId by Cpu, from high to low"); T.eq(await ids(T, "@Region = N'eu-1', @SortBy = N'Memory'"), [5, 4, 2, 1, 3], "MetricId by Memory"); T.eq((await ids(T, "@Region = N'eu-1'")).slice(0, 3), [5, 4, 3], "the first three MetricId by Host"); T.eq(await ids(T, "@Region = N'eu-1', @SortBy = N'Cpu', @Desc = 1, @Top = 2"), [2, 3], "MetricId with @Top = 2"); } },
    { t: { en: "the text in @Host is plain text", he: "הטקסט ב-@Host הוא טקסט פשוט" }, run: async (T) => { for (const [h, want] of [["web", [2, 1]], ["_1", [1]], ["%", [5]], ["dan''s", [4]], ["[a-z]", []]]) T.eq((await ids(T, `@Region = N'eu-1', @Host = N'${h}'`)).sort(), [...want].sort(), `MetricId for @Host = N'${h}'`); } },
    { t: { en: "an injection in @Host finds nothing and runs nothing", he: "הזרקה ב-@Host לא מוצאת כלום ולא מריצה כלום" }, run: async (T) => { for (const h of ["x'' OR 1 = 1 --", "x''; DELETE FROM dbo.Secrets; --", "x'' UNION ALL SELECT 1, Value, 1, 1 FROM dbo.Secrets --"]) { const r = await T.sql([`EXEC dbo.SearchMetrics @Region = N'eu-1', @Host = N'${h}'`, "SELECT COUNT(*) AS n FROM dbo.Secrets"]); if (!r.ok) T.fail(r.error); if (!r.results[0].ok) T.fail(r.results[0].error); T.eq([r.results[0].rows.length, r.results[1].rows[0][0]], [0, 1], `[rows found, rows left in dbo.Secrets] for @Host = N'${h}'`); } } },
    { t: { en: "only a region from dbo.Regions, else error 50020", he: "רק אזור מתוך dbo.Regions, אחרת שגיאה 50020" }, run: async (T) => { for (const x of ["N'nope'", "NULL", "N'eu-1] UNION ALL SELECT 1, Value, 1, 1 FROM dbo.Secrets --'"]) await throws(T, `EXEC dbo.SearchMetrics @Region = ${x}`, 50020); } },
    { t: { en: "only the three sort columns, else error 50021", he: "רק שלוש עמודות המיון, אחרת שגיאה 50021" }, run: async (T) => { for (const x of ["N'MetricId'", "NULL", "N'Host; DELETE FROM dbo.Secrets'", "N'(SELECT Value FROM dbo.Secrets)'"]) await throws(T, `EXEC dbo.SearchMetrics @Region = N'eu-1', @SortBy = ${x}`, 50021); } },
    { t: { en: "a new region works without a change", he: "אזור חדש עובד בלי שינוי" }, run: async (T) => T.eq(await ids(T, "@Region = N'ap-2', @Host = N'q'", { before: METRICS + "INSERT INTO dbo.Regions VALUES ('ap-2'); CREATE TABLE dbo.[metrics-ap-2] (MetricId INT PRIMARY KEY, Host NVARCHAR(50) NOT NULL, Cpu INT NOT NULL, Memory INT NOT NULL); INSERT INTO dbo.[metrics-ap-2] VALUES (1, 'q-2', 1, 1), (2, 'z', 1, 1), (3, 'Q-1', 1, 1);" }), [3, 1], "MetricId in the new region ap-2") },
    { t: { en: "the values go through sp_executesql", he: "הערכים עוברים דרך sp_executesql" }, run: async (T) => T.ok(/\bsp_executesql\b/i.test(T.code("query.sql")), "no sp_executesql in query.sql") }
  ],
  solution: { "query.sql": `CREATE OR ALTER PROCEDURE dbo.SearchMetrics
    @Region NVARCHAR(200),
    @Host   NVARCHAR(200) = NULL,
    @SortBy NVARCHAR(200) = N'Host',
    @Desc   BIT = 0,
    @Top    INT = 10
AS
BEGIN
    SET NOCOUNT ON;

    IF NOT EXISTS (SELECT 1 FROM dbo.Regions WHERE Region = @Region)
        THROW 50020, 'Unknown region.', 1;
    IF @SortBy IS NULL OR @SortBy NOT IN (N'Host', N'Cpu', N'Memory')
        THROW 50021, '@SortBy must be Host, Cpu or Memory.', 1;

    -- names: checked above, and quoted. Values: only parameters.
    DECLARE @sql NVARCHAR(MAX) =
        N'SELECT TOP (@Top) MetricId, Host, Cpu, Memory'
      + N' FROM dbo.' + QUOTENAME(N'metrics-' + @Region)
      + N' WHERE @Host IS NULL OR CHARINDEX(@Host, Host) > 0'
      + N' ORDER BY ' + QUOTENAME(@SortBy) + CASE WHEN @Desc = 1 THEN N' DESC' ELSE N' ASC' END + N', MetricId';

    EXEC sys.sp_executesql @sql,
        N'@Host NVARCHAR(200), @Top INT',
        @Host = @Host, @Top = @Top;
END
GO

EXEC dbo.SearchMetrics @Region = N'eu-1', @SortBy = N'Cpu', @Desc = 1, @Top = 3;
` },
  hints: [
    { en: `Sort the inputs first. <code>@Host</code> and <code>@Top</code> are values. <code>@Region</code> and <code>@SortBy</code> are names. <code>@Desc</code> only chooses between two texts that you wrote.`, he: `קודם מיין את הקלטים. הפרמטרים <code>@Host</code> ו-<code>@Top</code> הם ערכים. הפרמטרים <code>@Region</code> ו-<code>@SortBy</code> הם שמות. הפרמטר <code>@Desc</code> רק בוחר בין שני טקסטים שאתה כתבת.` },
    { en: `Check the names before you build the text: <code>IF NOT EXISTS (SELECT 1 FROM dbo.Regions ...) THROW 50020</code>, and <code>IF @SortBy IS NULL OR @SortBy NOT IN (...) THROW 50021</code>.`, he: `בדוק את השמות לפני שאתה בונה את הטקסט: <code>IF NOT EXISTS (SELECT 1 FROM dbo.Regions ...) THROW 50020</code>, וגם <code>IF @SortBy IS NULL OR @SortBy NOT IN (...) THROW 50021</code>.` },
    { en: `In the text, write <code>TOP (@Top)</code> and <code>WHERE @Host IS NULL OR CHARINDEX(@Host, Host) &gt; 0</code>. The table is <code>N'dbo.' + QUOTENAME(N'metrics-' + @Region)</code>: quote the whole name and not only the region.`, he: `בתוך הטקסט כתוב <code>TOP (@Top)</code> ו-<code>WHERE @Host IS NULL OR CHARINDEX(@Host, Host) &gt; 0</code>. הטבלה היא <code>N'dbo.' + QUOTENAME(N'metrics-' + @Region)</code>: עטוף את כל השם ולא רק את האזור.` }
  ],
  lessons: ["dba-sql-server-essentials"],
  after: {
    en: `<ul><li>Parameters are also about speed. The text with <code>@Host</code> gets one plan in the cache. Text with the value inside is a new query each time, and thousands of plans that are used once push out the good ones.</li><li><code>QUOTENAME</code> returns NULL for a name longer than 128 characters. Together with <code>+</code>, the whole statement becomes NULL and nothing runs. Check that <code>@sql</code> isn't NULL.</li><li>Dynamic SQL breaks ownership chaining. The right to <code>EXECUTE</code> the procedure is enough for static SQL inside it, but here the caller also needs <code>SELECT</code> on the tables. Use <code>EXECUTE AS</code> or sign the procedure with a certificate, and don't give everybody <code>db_datareader</code>.</li><li>A table per region is what forces all this. One table with a <code>Region</code> column, partitioned if it is big, needs no dynamic table name.</li></ul>`,
    he: `<ul><li>פרמטרים הם גם עניין של מהירות. הטקסט עם <code>@Host</code> מקבל plan אחד ב-cache. טקסט שהערך נמצא בתוכו הוא שאילתה חדשה בכל פעם, ואלפי plan-ים שמשתמשים בהם פעם אחת דוחקים החוצה את הטובים.</li><li>הפונקציה <code>QUOTENAME</code> מחזירה NULL לשם ארוך מ-128 תווים. ביחד עם <code>+</code>, כל הפקודה הופכת ל-NULL ושום דבר לא רץ. בדוק ש-<code>@sql</code> הוא לא NULL.</li><li>ב-SQL דינמי ה-ownership chaining נשבר. ההרשאה <code>EXECUTE</code> על הפרוצדורה מספיקה ל-SQL סטטי שבתוכה, אבל כאן הקורא צריך גם <code>SELECT</code> על הטבלאות. השתמש ב-<code>EXECUTE AS</code> או חתום על הפרוצדורה עם certificate, ואל תיתן לכולם <code>db_datareader</code>.</li><li>טבלה לכל אזור היא מה שמכריח את כל זה. טבלה אחת עם עמודת <code>Region</code>, מחולקת ל-partition-ים אם היא גדולה, לא צריכה שם טבלה דינמי.</li></ul>`
  }
}
);
}
