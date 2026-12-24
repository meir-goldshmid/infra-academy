/* Dojo katas: PostgreSQL. Run by the real PostgreSQL 19 compiled to WebAssembly (PGlite), on one connection. Format: CONTENT_SCHEMA.md, "Katas". */
window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };
INFRA.katas = INFRA.katas || [];
{
// ---- helpers for the checks ----
const val = (v) => typeof v === "string" && /^-?\d+(\.\d+)?$/.test(v) ? Number(v) : v === undefined ? null : v;
const line = (cols, r) => cols.map((c, i) => `${c}=${r[i] === null ? "NULL" : r[i]}`).join(", ");
// compares rows with the wanted ones, in order, and shows the first difference. Extra columns are fine.
const same = (T, rows, names, want, what) => {
  const cols = names.split(" "), miss = rows.length ? cols.filter(c => !(c in rows[0])) : [];
  if (miss.length) T.fail(`${what}: no column ${miss.join(", ")} in the result (found: ${Object.keys(rows[0]).join(", ")})`);
  const got = rows.map(r => cols.map(c => val(r[c])));
  for (let i = 0; i < Math.max(got.length, want.length); i++) {
    if (!got[i]) T.fail(`${what}: ${got.length} rows, wanted ${want.length}. Missing: ${line(cols, want[i])}`);
    if (!want[i]) T.fail(`${what}: ${got.length} rows, wanted ${want.length}. Not wanted: ${line(cols, got[i])}`);
    if (JSON.stringify(got[i]) !== JSON.stringify(want[i])) T.fail(`${what}, row ${i + 1}:\nwanted ${line(cols, want[i])}\ngot    ${line(cols, got[i])}`);
  }
};

const DEPLOYS = `CREATE TABLE services (id int PRIMARY KEY, name text NOT NULL UNIQUE);
CREATE TABLE deploys (
  id         int PRIMARY KEY,
  service_id int NOT NULL REFERENCES services (id),
  status     text NOT NULL,   -- ok, failed or running
  seconds    int              -- NULL while the deploy is running
);
`;
const VOLUMES = `CREATE TABLE volumes (id int PRIMARY KEY, name text NOT NULL, size_gb int NOT NULL);
-- volume_id is NULL when the host uses its local disk
CREATE TABLE attachments (id int PRIMARY KEY, host text NOT NULL, volume_id int REFERENCES volumes (id));
CREATE TABLE hosts (id int PRIMARY KEY, name text NOT NULL UNIQUE);
CREATE TABLE alerts (
  id        int PRIMARY KEY,
  host_id   int NOT NULL REFERENCES hosts (id),
  severity  text NOT NULL,    -- critical or warning
  closed_at timestamptz       -- NULL while the alert is open
);
`;
const COSTS = `CREATE TABLE resources (
  id   int PRIMARY KEY,
  team text,                  -- NULL: nobody put a tag on it
  name text NOT NULL,
  cost numeric(10,2) NOT NULL -- USD, this month
);
`;
const USAGE = `-- every event that was counted. Rows older than 7 days are deleted.
CREATE TABLE events (event_id text PRIMARY KEY, customer text NOT NULL, units int NOT NULL, at timestamptz NOT NULL);
-- the bill is made from this table
CREATE TABLE usage_daily (
  customer   text NOT NULL,
  day        date NOT NULL,   -- the UTC day
  units      bigint NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (customer, day)
);
-- the batch that came from the queue. The loader fills it before every run and empties it after.
CREATE TABLE incoming (event_id text NOT NULL, customer text NOT NULL, units int NOT NULL, at timestamptz NOT NULL);
`;
const JOBS = `CREATE TABLE jobs (
  id           int PRIMARY KEY,
  priority     int NOT NULL,          -- a higher number goes first
  status       text NOT NULL,         -- queued, running, done or dead
  run_at       timestamptz NOT NULL,  -- not before this time
  attempts     int NOT NULL DEFAULT 0,
  max_attempts int NOT NULL DEFAULT 3,
  worker       text,
  lease_until  timestamptz            -- a running job after this time: its worker died
);
`;
const PINGS = `CREATE TABLE pings (
  host text NOT NULL,
  at   timestamptz NOT NULL,
  ok   boolean,               -- NULL: the probe itself had a problem
  PRIMARY KEY (host, at)
);
`;
// the cheapest way to read a plan: all its nodes in one list
const nodes = (p) => [p, ...(p.Plans || []).flatMap(nodes)];
const FEED = "SELECT created_at, cost_cents FROM jobs WHERE tenant_id = 42 AND created_at >= '2026-05-01' ORDER BY created_at DESC LIMIT 50";
const NEXT = "SELECT id FROM jobs WHERE status = 'queued' ORDER BY priority, created_at LIMIT 10";
const planOf = async (T, q) => {
  const r = await T.rows(["EXPLAIN (ANALYZE, BUFFERS, TIMING OFF, FORMAT JSON) " + q, "EXPLAIN (COSTS OFF) " + q]);
  let p = Object.values(r[0][0])[0]; if (typeof p === "string") p = JSON.parse(p);
  const root = p[0].Plan, all = nodes(root);
  return { all, pages: root["Shared Hit Blocks"] + root["Shared Read Blocks"], text: r[1].map(x => Object.values(x)[0]).join("\n") };
};

// ---- pg-constraints ----
const inst = (id, o) => { const v = Object.assign({ id, cluster_id: 1, name: `'n${id}'`, role: "'replica'", disk_gb: 100 }, o); return `INSERT INTO instances (${Object.keys(v).join(", ")}) VALUES (${Object.values(v).join(", ")})`; };
const GOOD = [
  inst(1, { name: "'a'", role: "'primary'", used_gb: 40 }), inst(2, { name: "'b'" }), inst(3, { name: "'a'", role: "'primary'", cluster_id: 2 }),
  inst(4, { name: "'gone'", removed_at: "now()" }), inst(5, { name: "'gone-2'", removed_at: "now()" }),
  "INSERT INTO snapshots (id, instance_id) VALUES (1, 1), (2, 1), (3, 2)", "INSERT INTO tickets (id, instance_id, title) VALUES (1, 1, 'slow'), (2, NULL, 'question')"
];
const accepts = async (T, list) => { const r = await T.sql(list); if (!r.ok) T.fail(r.error); const i = r.results.findIndex(x => !x.ok); if (i >= 0) T.fail(`a good statement was refused:\n${list[i]}\n${r.results[i].error}`); };
const refuses = async (T, sql, what) => {
  const r = await T.sql([...GOOD, sql]); if (!r.ok) T.fail(r.error); const i = r.results.findIndex(x => !x.ok), x = r.results.at(-1);
  if (i >= 0 && i < GOOD.length) T.fail(`a good statement was refused:\n${GOOD[i]}\n${r.results[i].error}`);
  if (x.ok) T.fail(`the table accepted ${what}. It must be refused:\n${sql}`); if (!/^(23|22P02)/.test(x.code || "")) T.fail(`${what} failed, but not because of a constraint:\n${x.error}`);
};
// ---- pg-usage-upsert ----
const USAGE_DATA = `INSERT INTO usage_daily VALUES ('acme', '2026-04-20', 499, '2026-04-21'), ('acme', '2026-05-01', 100, '2026-05-01'), ('shop', '2026-05-01', 7, '2026-05-01');
INSERT INTO events VALUES ('e1', 'acme', 10, '2026-05-01 08:00+00'), ('e2', 'shop', 7, '2026-05-01 09:00+00');
INSERT INTO incoming VALUES
  ('e2', 'shop', 7, '2026-05-01 09:00+00'),   -- counted before
  ('e3', 'acme', 5, '2026-05-01 23:30+00'),
  ('e4', 'acme', 3, '2026-05-02 01:30+00'),
  ('e4', 'acme', 3, '2026-05-02 01:30+00'),   -- twice in this batch
  ('e5', 'dev',  2, '2026-05-02 10:00+00'),
  ('e6', 'acme', 1, '2026-04-20 12:00+00');   -- late
`;
const DAILY = "SELECT customer, day::text AS day, units FROM usage_daily ORDER BY customer, day";
const USAGE_WANT = [["acme", "2026-04-20", 500], ["acme", "2026-05-01", 105], ["acme", "2026-05-02", 3], ["dev", "2026-05-02", 2], ["shop", "2026-05-01", 7]];
// ---- pg-outage-windows: "03-" is a failed ping at 10:03, + is good, ? is NULL ----
const pings = (hosts) => "INSERT INTO pings VALUES\n" + Object.entries(hosts).map(([h, l]) => "  " + l.split(" ").map(p => `('${h}', '2026-05-01 10:${p.slice(0, 2)}+00', ${{ "+": "true", "-": "false", "?": "NULL" }[p[2]]})`).join(", ")).join(",\n") + ";";
const times = (rows) => rows.map(r => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, /_at$/.test(k) && v ? String(v).slice(11, 16) : v])));

INFRA.katas.push(
{
  id: "pg-deploy-report", track: "postgres", level: 1, kind: "write", minutes: 12,
  title: { en: "A report that doesn't lose the quiet services", he: "דוח שלא מאבד את ה-service-ים השקטים" },
  why: { en: "A service that never deployed is often the most interesting row in the report. With the wrong join it just isn't there, and nobody notices.", he: "ה-service שאף פעם לא עשו לו deploy הוא הרבה פעמים השורה הכי מעניינת בדוח. עם ה-join הלא נכון הוא פשוט לא מופיע, ואף אחד לא שם לב." },
  learn: {
    en: `<p><code>JOIN</code> keeps only rows that have a match on both sides. <code>LEFT JOIN</code> keeps <b>every</b> row of the left table. Where there is no match, the right columns are <code>NULL</code>.</p>
<pre>SELECT t.name, count(m.id) AS members
FROM teams AS t
LEFT JOIN members AS m ON m.team_id = t.id
GROUP BY t.name
ORDER BY members DESC, t.name;

 name | members
------+---------
 core |       4
 data |       0     -- no members, but still in the list</pre>
<ul><li><code>count(*)</code> counts rows. For <code>data</code> there is one row (full of NULLs), so it would say 1. <code>count(m.id)</code> counts only the values that aren't NULL.</li>
<li><code>count(m.id) FILTER (WHERE m.role = 'admin')</code> counts only some of the rows.</li>
<li><code>sum</code>, <code>avg</code>, <code>min</code> and <code>max</code> skip NULLs. When there is nothing left, they return NULL.</li>
<li><code>round(x)</code> rounds to a whole number.</li></ul>`,
    he: `<p>פקודת <code>JOIN</code> משאירה רק שורות שיש להן התאמה בשני הצדדים. לעומתה, <code>LEFT JOIN</code> משאירה את <b>כל</b> השורות של הטבלה השמאלית. כשאין התאמה, העמודות מימין הן <code>NULL</code>.</p>
<pre>SELECT t.name, count(m.id) AS members
FROM teams AS t
LEFT JOIN members AS m ON m.team_id = t.id
GROUP BY t.name
ORDER BY members DESC, t.name;

 name | members
------+---------
 core |       4
 data |       0     -- no members, but still in the list</pre>
<ul><li>הפונקציה <code>count(*)</code> סופרת שורות. לצוות <code>data</code> יש שורה אחת (מלאה ב-NULL-ים), ולכן היא תחזיר 1. לעומתה, <code>count(m.id)</code> סופרת רק ערכים שאינם NULL.</li>
<li>הביטוי <code>count(m.id) FILTER (WHERE m.role = 'admin')</code> סופר רק חלק מהשורות.</li>
<li>הפונקציות <code>sum</code>, <code>avg</code>, <code>min</code> ו-<code>max</code> מדלגות על NULL-ים. כשלא נשאר כלום, הן מחזירות NULL.</li>
<li>הפונקציה <code>round(x)</code> מעגלת למספר שלם.</li></ul>`
  },
  task: {
    en: `<p>Write one <code>SELECT</code> in <code>query.sql</code>, with one row for <b>every</b> service, also one that never deployed. The columns:</p><ul><li><code>service</code>: its name;</li><li><code>deploys</code>: how many deploys it has, in any status;</li><li><code>failed</code>: how many of them have the status <code>failed</code>;</li><li><code>avg_seconds</code>: the average of <code>seconds</code>, rounded to a whole number. NULL when no deploy has a duration yet.</li></ul><p>Counts are 0 and not NULL. Order: the most failed deploys first, then by service name.</p>`,
    he: `<p>כתוב <code>SELECT</code> אחד בקובץ <code>query.sql</code>, עם שורה אחת ל-<b>כל</b> service, גם אם אף פעם לא היה לו deploy. העמודות:</p><ul><li>העמודה <code>service</code>: השם שלו.</li><li>העמודה <code>deploys</code>: כמה deploy-ים יש לו, בכל status.</li><li>העמודה <code>failed</code>: כמה מהם בסטטוס <code>failed</code>.</li><li>העמודה <code>avg_seconds</code>: הממוצע של <code>seconds</code>, מעוגל למספר שלם. הערך הוא NULL כשלאף deploy עוד אין משך זמן.</li></ul><p>ספירה ריקה היא 0 ולא NULL. הסדר: קודם מי שיש לו הכי הרבה כישלונות, ואחר כך לפי שם ה-service.</p>`
  },
  setup: DEPLOYS + `INSERT INTO services VALUES (1, 'web'), (2, 'search'), (3, 'cart'), (4, 'api'), (5, 'mail');
INSERT INTO deploys VALUES
  (1, 4, 'ok', 60), (2, 4, 'failed', 31), (3, 4, 'ok', 62), (4, 4, 'failed', 10),
  (5, 3, 'ok', 100), (6, 3, 'ok', 120), (7, 3, 'running', NULL),
  (8, 1, 'failed', 15), (9, 1, 'failed', 21), (10, 5, 'running', NULL);`,
  files: { "query.sql": `SELECT
  s.name    AS service,
  count(*)  AS deploys
FROM services AS s
JOIN deploys AS d ON d.service_id = s.id
GROUP BY s.name
ORDER BY s.name;
` },
  checks: [
    { t: { en: "every service is in the report", he: "כל service מופיע בדוח" }, run: async (T) => { const r = await T.rows(); same(T, r.map(x => ({ service: x.service })).sort((a, b) => a.service < b.service ? -1 : 1), "service", [["api"], ["cart"], ["mail"], ["search"], ["web"]], "services"); } },
    { t: { en: "deploys and failed are counted right, with 0 for none", he: "הספירות של deploys ו-failed נכונות, עם 0 כשאין" }, run: async (T) => { const r = await T.rows(); same(T, [...r].sort((a, b) => a.service < b.service ? -1 : 1), "service deploys failed", [["api", 4, 2], ["cart", 3, 0], ["mail", 1, 0], ["search", 0, 0], ["web", 2, 2]], "counts"); } },
    { t: { en: "avg_seconds is rounded, and NULL when there is no duration", he: "העמודה avg_seconds מעוגלת, והיא NULL כשאין משך זמן" }, run: async (T) => { const r = await T.rows(); same(T, [...r].sort((a, b) => a.service < b.service ? -1 : 1), "service avg_seconds", [["api", 41], ["cart", 110], ["mail", null], ["search", null], ["web", 18]], "averages"); } },
    { t: { en: "most failed first, then by name", he: "קודם הכי הרבה כישלונות, ואז לפי שם" }, run: async (T) => { const r = await T.rows(); same(T, r, "service failed", [["api", 2], ["web", 2], ["cart", 0], ["mail", 0], ["search", 0]], "order"); } },
    { t: { en: "right on another data set", he: "נכון גם על נתונים אחרים" }, run: async (T) => { const r = await T.rows(undefined, { before: DEPLOYS + "INSERT INTO services VALUES (7, 'b'), (8, 'a'), (9, 'c'); INSERT INTO deploys VALUES (1, 9, 'failed', 10), (2, 7, 'ok', 1), (3, 7, 'failed', 3), (4, 9, 'failed', NULL);" }); same(T, r, "service deploys failed avg_seconds", [["c", 2, 2, 10], ["b", 2, 1, 2], ["a", 0, 0, null]], "second data set"); } }
  ],
  solution: { "query.sql": `SELECT
  s.name                                        AS service,
  count(d.id)                                   AS deploys,
  count(d.id) FILTER (WHERE d.status = 'failed') AS failed,
  round(avg(d.seconds))                         AS avg_seconds
FROM services AS s
LEFT JOIN deploys AS d ON d.service_id = s.id
GROUP BY s.id, s.name
ORDER BY failed DESC, service;
` },
  hints: [
    { en: `<code>search</code> is missing because <code>JOIN</code> drops a service without deploys. After you fix that, look at its count: is it 0 or 1?`, he: `השורה של <code>search</code> חסרה כי <code>JOIN</code> זורק service בלי deploy-ים. אחרי שתתקן את זה, תסתכל על הספירה שלו: 0 או 1?` },
    { en: `Use <code>LEFT JOIN</code>, and count a column of <code>deploys</code> that is never NULL in a real row: <code>count(d.id)</code>. For the failed ones add <code>FILTER (WHERE ...)</code>.`, he: `השתמש ב-<code>LEFT JOIN</code>, וספור עמודה של <code>deploys</code> שאף פעם לא NULL בשורה אמיתית: <code>count(d.id)</code>. בשביל הכישלונות הוסף <code>FILTER (WHERE ...)</code>.` }
  ],
  lessons: ["sql-basics-joins"],
  after: {
    en: `<ul><li>Joining two "many" tables in one query (deploys <b>and</b> incidents) multiplies the rows: 4 deploys and 3 incidents make 12 rows, and every count is wrong. Aggregate each table in its own subquery, and then join.</li><li><code>GROUP BY s.id</code> is enough when <code>id</code> is the primary key: PostgreSQL knows the name depends on it. Grouping by name alone merges two services with the same name.</li><li><code>FILTER</code> is standard SQL. SQL Server and MySQL don't have it: there you write <code>count(CASE WHEN d.status = 'failed' THEN 1 END)</code>.</li><li>An average hides the slow deploy that people complain about. Add <code>percentile_cont(0.95) WITHIN GROUP (ORDER BY d.seconds)</code>.</li></ul>`,
    he: `<ul><li>אם עושים join לשתי טבלאות של "הרבה" באותה שאילתה (deploy-ים <b>וגם</b> תקלות), השורות מוכפלות: 4 deploy-ים ו-3 תקלות נותנים 12 שורות, וכל הספירות שגויות. סכם כל טבלה ב-subquery משלה, ורק אז חבר.</li><li>מספיק לכתוב <code>GROUP BY s.id</code> כשהעמודה <code>id</code> היא ה-primary key: ב-PostgreSQL ידוע שהשם תלוי בה. קיבוץ לפי שם בלבד מאחד שני service-ים עם אותו שם.</li><li>הביטוי <code>FILTER</code> הוא SQL תקני, אבל הוא לא קיים ב-SQL Server וב-MySQL. שם כותבים <code>count(CASE WHEN d.status = 'failed' THEN 1 END)</code>.</li><li>ממוצע מסתיר את ה-deploy האיטי שכולם מתלוננים עליו. הוסף <code>percentile_cont(0.95) WITHIN GROUP (ORDER BY d.seconds)</code>.</li></ul>`
  }
},
{
  id: "pg-null-traps", track: "postgres", level: 1, kind: "fix", minutes: 12,
  title: { en: "Two quiet lies: NOT IN with NULL, and a LEFT JOIN that isn't", he: "שני שקרים שקטים: NOT IN עם NULL, ו-LEFT JOIN שהוא לא באמת" },
  why: { en: "Both queries run without an error and return less than the truth. The cleanup finds nothing to delete, and the dashboard hides the healthy hosts.", he: "שתי השאילתות רצות בלי שגיאה ומחזירות פחות מהאמת. הניקיון לא מוצא מה למחוק, וה-dashboard מסתיר את השרתים התקינים." },
  learn: {
    en: `<p><code>NULL</code> means "unknown". Comparing with it gives neither true nor false but NULL, and <code>WHERE</code> keeps only rows that are <b>true</b>.</p>
<p><b>1. NOT IN.</b> <code>5 NOT IN (1, 2, NULL)</code> means <code>5 &lt;&gt; 1 AND 5 &lt;&gt; 2 AND 5 &lt;&gt; NULL</code>. The last part is NULL, so the result is never true. One NULL in the list, and the query returns nothing. <code>NOT EXISTS</code> asks another question, "is there a matching row?", and a NULL never matches:</p>
<pre>SELECT u.name
FROM users AS u
WHERE NOT EXISTS (SELECT 1 FROM logins AS l WHERE l.user_id = u.id);</pre>
<p><b>2. LEFT JOIN and then WHERE.</b> The join first adds a row of NULLs for a user without logins. A <code>WHERE</code> on the right table then throws that row away. A condition that decides <b>what matches</b> goes in <code>ON</code>:</p>
<pre>FROM users AS u
LEFT JOIN logins AS l ON l.user_id = u.id AND l.country = 'NZ'</pre>`,
    he: `<p>המשמעות של <code>NULL</code> היא "לא ידוע". השוואה אליו לא נותנת true וגם לא false אלא NULL, ותנאי <code>WHERE</code> משאיר רק שורות שהן <b>true</b>.</p>
<p><b>1. התנאי NOT IN.</b> הביטוי <code>5 NOT IN (1, 2, NULL)</code> אומר <code>5 &lt;&gt; 1 AND 5 &lt;&gt; 2 AND 5 &lt;&gt; NULL</code>. החלק האחרון הוא NULL, ולכן התוצאה אף פעם לא true. מספיק NULL אחד ברשימה, והשאילתה מחזירה כלום. התנאי <code>NOT EXISTS</code> שואל שאלה אחרת, "האם יש שורה מתאימה?", ו-NULL אף פעם לא מתאים:</p>
<pre>SELECT u.name
FROM users AS u
WHERE NOT EXISTS (SELECT 1 FROM logins AS l WHERE l.user_id = u.id);</pre>
<p><b>2. קודם LEFT JOIN ואחריו WHERE.</b> ה-join מוסיף שורה של NULL-ים למשתמש בלי כניסות. אחר כך תנאי <code>WHERE</code> על הטבלה הימנית זורק את השורה הזאת. תנאי שקובע <b>מה מתאים</b> צריך להיות ב-<code>ON</code>:</p>
<pre>FROM users AS u
LEFT JOIN logins AS l ON l.user_id = u.id AND l.country = 'NZ'</pre>`
  },
  task: {
    en: `<p>Fix the two views in <code>query.sql</code>. Keep their names and columns.</p><ul><li><code>unused_volumes</code> (<code>name</code>, <code>size_gb</code>): the volumes that no attachment points to. An attachment with <code>volume_id</code> NULL is a host with a local disk.</li><li><code>host_alerts</code> (<code>host</code>, <code>open_critical</code>): <b>every</b> host, with its number of critical alerts that are still open. A host with none gets 0.</li></ul><p>The order of the rows doesn't matter.</p>`,
    he: `<p>תקן את שני ה-view-ים בקובץ <code>query.sql</code>. השאר את השמות ואת העמודות.</p><ul><li>ה-view בשם <code>unused_volumes</code> (עמודות <code>name</code>, <code>size_gb</code>): ה-volume-ים שאף attachment לא מצביע עליהם. שורה ב-attachments שבה <code>volume_id</code> הוא NULL היא שרת עם דיסק מקומי.</li><li>ה-view בשם <code>host_alerts</code> (עמודות <code>host</code>, <code>open_critical</code>): <b>כל</b> השרתים, עם מספר ההתראות הקריטיות שעדיין פתוחות. שרת בלי התראות כאלה מקבל 0.</li></ul><p>סדר השורות לא משנה.</p>`
  },
  setup: VOLUMES + `INSERT INTO volumes VALUES (1, 'db-data', 500), (2, 'old-logs', 200), (3, 'cache', 50), (4, 'test-restore', 800);
INSERT INTO attachments VALUES (1, 'db-1', 1), (2, 'web-1', 3), (3, 'build-1', NULL);
INSERT INTO hosts VALUES (1, 'db-1'), (2, 'web-1'), (3, 'build-1'), (4, 'web-2');
INSERT INTO alerts VALUES
  (1, 1, 'critical', NULL), (2, 1, 'critical', NULL), (3, 1, 'warning', NULL),
  (4, 2, 'critical', '2026-05-01 10:00+00'), (5, 4, 'warning', NULL);`,
  files: { "query.sql": `CREATE VIEW unused_volumes AS
SELECT v.name, v.size_gb
FROM volumes AS v
WHERE v.id NOT IN (SELECT volume_id FROM attachments);

CREATE VIEW host_alerts AS
SELECT h.name AS host, count(*) AS open_critical
FROM hosts AS h
LEFT JOIN alerts AS a ON a.host_id = h.id
WHERE a.severity = 'critical' AND a.closed_at IS NULL
GROUP BY h.name;

SELECT * FROM unused_volumes ORDER BY name;
SELECT * FROM host_alerts ORDER BY host;
` },
  checks: [
    { t: { en: "unused_volumes finds the volumes nobody uses", he: "ה-view של unused_volumes מוצא את ה-volume-ים שאף אחד לא משתמש בהם" }, run: async (T) => same(T, await T.rows("SELECT * FROM unused_volumes ORDER BY name"), "name size_gb", [["old-logs", 200], ["test-restore", 800]], "unused_volumes") },
    { t: { en: "host_alerts shows every host, with 0 for the healthy ones", he: "ה-view של host_alerts מציג את כל השרתים, עם 0 לתקינים" }, run: async (T) => same(T, await T.rows("SELECT * FROM host_alerts ORDER BY host"), "host open_critical", [["build-1", 0], ["db-1", 2], ["web-1", 0], ["web-2", 0]], "host_alerts") },
    { t: { en: "right on another data set", he: "נכון גם על נתונים אחרים" }, run: async (T) => {
      const r = await T.rows(["SELECT * FROM unused_volumes ORDER BY name", "SELECT * FROM host_alerts ORDER BY host"], { before: VOLUMES + "INSERT INTO volumes VALUES (1, 'a', 1), (2, 'b', 2); INSERT INTO attachments VALUES (1, 'x', NULL), (2, 'y', NULL), (3, 'z', 2), (4, 'w', 2); INSERT INTO hosts VALUES (5, 'x'), (6, 'y'); INSERT INTO alerts VALUES (1, 6, 'critical', NULL), (2, 6, 'critical', now()), (3, 5, 'critical', now());" });
      same(T, r[0], "name size_gb", [["a", 1]], "unused_volumes"); same(T, r[1], "host open_critical", [["x", 0], ["y", 1]], "host_alerts");
    } },
    { t: { en: "with no attachments and no alerts at all", he: "גם כשאין בכלל attachments ואין התראות" }, run: async (T) => {
      const r = await T.rows(["SELECT * FROM unused_volumes ORDER BY name", "SELECT * FROM host_alerts ORDER BY host"], { before: VOLUMES + "INSERT INTO volumes VALUES (1, 'a', 1), (2, 'b', 2); INSERT INTO hosts VALUES (5, 'x');" });
      same(T, r[0], "name size_gb", [["a", 1], ["b", 2]], "unused_volumes"); same(T, r[1], "host open_critical", [["x", 0]], "host_alerts");
    } }
  ],
  solution: { "query.sql": `CREATE VIEW unused_volumes AS
SELECT v.name, v.size_gb
FROM volumes AS v
WHERE NOT EXISTS (SELECT 1 FROM attachments AS a WHERE a.volume_id = v.id);

CREATE VIEW host_alerts AS
SELECT h.name AS host, count(a.id) AS open_critical
FROM hosts AS h
LEFT JOIN alerts AS a
  ON a.host_id = h.id AND a.severity = 'critical' AND a.closed_at IS NULL
GROUP BY h.name;

SELECT * FROM unused_volumes ORDER BY name;
SELECT * FROM host_alerts ORDER BY host;
` },
  hints: [
    { en: `Run <code>SELECT 2 NOT IN (1, 3, NULL)</code> in your head. The attachment of <code>build-1</code> puts that NULL in the list.`, he: `חשוב מה מחזיר <code>SELECT 2 NOT IN (1, 3, NULL)</code>. ה-attachment של <code>build-1</code> הוא זה שמכניס את ה-NULL לרשימה.` },
    { en: `Rewrite the first view with <code>NOT EXISTS</code>. In the second, move both conditions from <code>WHERE</code> to <code>ON</code>, and then check what <code>count(*)</code> gives for a host without alerts.`, he: `כתוב את ה-view הראשון עם <code>NOT EXISTS</code>. בשני העבר את שני התנאים מ-<code>WHERE</code> ל-<code>ON</code>, ואז בדוק מה <code>count(*)</code> נותן לשרת בלי התראות.` }
  ],
  lessons: ["sql-basics-joins"],
  after: {
    en: `<ul><li>The other direction is worse. If somebody "fixes" the empty result by dropping the check, the cleanup deletes volumes that are in use. Run a delete list as a <code>SELECT</code> first, and compare the count with what you expect.</li><li>PostgreSQL can run <code>NOT EXISTS</code> as an anti join. For <code>NOT IN</code> it can do that only from version 19, and only when it can prove that there are no NULLs. Otherwise a long list means a very slow query.</li><li>The same trap with one column: <code>WHERE status &lt;&gt; 'done'</code> drops the rows where status is NULL. <code>IS DISTINCT FROM</code> treats NULL as a normal value.</li><li>The best fix is in the table. A column that must have a value should be <code>NOT NULL</code>.</li></ul>`,
    he: `<ul><li>הכיוון השני גרוע יותר. אם מישהו "מתקן" את התוצאה הריקה בכך שהוא מוריד את הבדיקה, הניקיון מוחק volume-ים שבשימוש. הרץ רשימת מחיקה קודם כ-<code>SELECT</code>, והשווה את הכמות למה שאתה מצפה.</li><li>ב-PostgreSQL אפשר להריץ <code>NOT EXISTS</code> כ-anti join. עם <code>NOT IN</code> זה אפשרי רק מגרסה 19, ורק כשאפשר להוכיח שאין NULL-ים. אחרת, רשימה ארוכה היא שאילתה איטית מאוד.</li><li>אותה מלכודת בעמודה אחת: התנאי <code>WHERE status &lt;&gt; 'done'</code> זורק שורות שבהן status הוא NULL. לעומתו, <code>IS DISTINCT FROM</code> מתייחס ל-NULL כמו לערך רגיל.</li><li>התיקון הכי טוב הוא בטבלה עצמה. עמודה שחייב להיות בה ערך צריכה להיות <code>NOT NULL</code>.</li></ul>`
  }
},
{
  id: "pg-constraints", track: "postgres", level: 2, kind: "write", minutes: 20,
  title: { en: "Constraints: make the bad rows impossible", he: "אילוצים: שורות שגויות פשוט לא נכנסות" },
  why: { en: "The application checks everything, until a second service, a migration script or a tired human writes to the same table. The database is the only place that sees every write.", he: "האפליקציה בודקת הכול, עד ש-service נוסף, סקריפט migration או אדם עייף כותבים לאותה טבלה. ה-database הוא המקום היחיד שרואה כל כתיבה." },
  learn: {
    en: `<p>A table for TLS certificates:</p>
<pre>CREATE TABLE certs (
  id         int PRIMARY KEY,
  domain_id  int NOT NULL REFERENCES domains (id),
  issuer     text NOT NULL CHECK (issuer IN ('acme', 'internal')),
  issued_at  timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz,
  CHECK (expires_at &gt; issued_at)
);</pre>
<ul><li>A <code>CHECK</code> fails only when the condition is <b>false</b>. When it is NULL, the row goes in. So <code>CHECK (issuer IN (...))</code> without <code>NOT NULL</code> accepts a certificate with no issuer.</li>
<li>A <b>partial unique index</b> is unique only among the rows that match its <code>WHERE</code>. One default certificate per domain:
<pre>CREATE UNIQUE INDEX one_default ON certs (domain_id) WHERE is_default;</pre></li>
<li>A foreign key says what happens when the parent row is deleted. By default the delete is refused. <code>ON DELETE CASCADE</code> deletes the children too. <code>ON DELETE SET NULL</code> keeps them, without the link.</li></ul>`,
    he: `<p>טבלה של תעודות TLS:</p>
<pre>CREATE TABLE certs (
  id         int PRIMARY KEY,
  domain_id  int NOT NULL REFERENCES domains (id),
  issuer     text NOT NULL CHECK (issuer IN ('acme', 'internal')),
  issued_at  timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz,
  CHECK (expires_at &gt; issued_at)
);</pre>
<ul><li>אילוץ <code>CHECK</code> נכשל רק כשהתנאי הוא <b>false</b>. כשהתנאי הוא NULL, השורה נכנסת. לכן <code>CHECK (issuer IN (...))</code> בלי <code>NOT NULL</code> מקבל תעודה בלי issuer.</li>
<li>אינדקס <b>partial unique</b> הוא ייחודי רק בין השורות שמתאימות ל-<code>WHERE</code> שלו. למשל, תעודת ברירת מחדל אחת לכל domain:
<pre>CREATE UNIQUE INDEX one_default ON certs (domain_id) WHERE is_default;</pre></li>
<li>המפתח הזר (foreign key) קובע מה קורה כשמוחקים את שורת האב. ברירת המחדל היא לסרב למחיקה. האפשרות <code>ON DELETE CASCADE</code> מוחקת גם את הילדים. האפשרות <code>ON DELETE SET NULL</code> משאירה אותם, בלי הקישור.</li></ul>`
  },
  task: {
    en: `<p>Add the rules to the tables in <code>schema.sql</code>. Keep the table and column names. In <code>instances</code>:</p><ul><li><code>cluster_id</code>, <code>name</code>, <code>role</code>, <code>disk_gb</code> and <code>created_at</code> are required. <code>created_at</code> is the current time when it isn't given.</li><li><code>role</code> is <code>primary</code> or <code>replica</code>. <code>disk_gb</code> is at least 10.</li><li><code>used_gb</code> is from 0 to <code>disk_gb</code>. It is NULL when it wasn't measured yet.</li><li><code>removed_at</code> is NULL for a living instance. It is never before <code>created_at</code>.</li><li>A cluster has at most <b>one living primary</b>, and any number of replicas and of removed primaries.</li><li>Two living instances of one cluster can't have the same name. The name of a removed one is free again.</li></ul><p>Between the tables:</p><ul><li>An instance belongs to a cluster that exists. A cluster that has instances can't be deleted.</li><li>A snapshot always has an instance that exists. Deleting the instance deletes its snapshots.</li><li>A ticket points to an existing instance or to none. Deleting the instance keeps the ticket, with <code>instance_id</code> NULL.</li></ul>`,
    he: `<p>הוסף את הכללים לטבלאות בקובץ <code>schema.sql</code>. השאר את שמות הטבלאות והעמודות. בטבלה <code>instances</code>:</p><ul><li>העמודות <code>cluster_id</code>, <code>name</code>, <code>role</code>, <code>disk_gb</code> ו-<code>created_at</code> הן חובה. כשלא נותנים <code>created_at</code>, הערך הוא הזמן הנוכחי.</li><li>הערך של <code>role</code> הוא <code>primary</code> או <code>replica</code>. הערך של <code>disk_gb</code> הוא לפחות 10.</li><li>הערך של <code>used_gb</code> הוא מ-0 ועד <code>disk_gb</code>. הוא NULL כשעוד לא מדדו אותו.</li><li>העמודה <code>removed_at</code> היא NULL אצל instance חי. היא אף פעם לא לפני <code>created_at</code>.</li><li>ב-cluster יש לכל היותר <b>primary חי אחד</b>, וכל מספר של replica-ים ושל primary-ים שהוסרו.</li><li>לשני instance-ים חיים באותו cluster אי אפשר לתת אותו שם. השם של instance שהוסר פנוי שוב.</li></ul><p>בין הטבלאות:</p><ul><li>כל instance שייך ל-cluster שקיים. אי אפשר למחוק cluster שיש לו instance-ים.</li><li>לכל snapshot יש תמיד instance שקיים. מחיקה של ה-instance מוחקת את ה-snapshot-ים שלו.</li><li>כל ticket מצביע על instance שקיים, או על כלום. מחיקה של ה-instance משאירה את ה-ticket, כש-<code>instance_id</code> הוא NULL.</li></ul>`
  },
  setup: `CREATE TABLE clusters (id int PRIMARY KEY, name text NOT NULL UNIQUE);
INSERT INTO clusters VALUES (1, 'orders'), (2, 'billing'), (3, 'empty');`,
  files: { "schema.sql": `CREATE TABLE instances (
  id         int PRIMARY KEY,
  cluster_id int,
  name       text,
  role       text,
  disk_gb    int,
  used_gb    int,
  created_at timestamptz,
  removed_at timestamptz
);

CREATE TABLE snapshots (
  id          int PRIMARY KEY,
  instance_id int,
  taken_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE tickets (
  id          int PRIMARY KEY,
  instance_id int,
  title       text NOT NULL
);
` },
  open: "schema.sql",
  preview: { cmd: "psql -f setup.sql -f schema.sql -c '\\d'", run: async (T) => { const r = await T.sql("SELECT rel.relname AS table_name, c.conname AS name, pg_get_constraintdef(c.oid) AS definition FROM pg_constraint AS c JOIN pg_class AS rel ON rel.oid = c.conrelid WHERE rel.relnamespace = 'public'::regnamespace AND c.contype <> 'n' UNION ALL SELECT tablename, indexname, indexdef FROM pg_indexes WHERE schemaname = 'public' AND indexdef LIKE '%WHERE%' ORDER BY 1, 2"); return r.ok ? r.results[0].error || r.results[0].out : r.error; } },
  checks: [
    { t: { en: "good rows go in, and created_at has a default", he: "שורות תקינות נכנסות, ול-created_at יש ברירת מחדל" }, run: async (T) => { await accepts(T, GOOD); const r = await T.rows([...GOOD, "SELECT count(*) AS n FROM instances WHERE created_at > now() - interval '1 hour'"]); T.eq(r.at(-1)[0].n, 5, "instances that got the current time in created_at"); } },
    { t: { en: "a missing value is refused", he: "ערך חסר נדחה" }, run: async (T) => {
      for (const c of ["cluster_id", "name", "role", "disk_gb", "created_at"]) await refuses(T, inst(20, { [c]: "NULL" }), `an instance with ${c} NULL`);
      await refuses(T, "INSERT INTO snapshots (id, instance_id) VALUES (9, NULL)", "a snapshot with instance_id NULL");
    } },
    { t: { en: "a wrong value is refused", he: "ערך שגוי נדחה" }, run: async (T) => {
      await refuses(T, inst(20, { role: "'leader'" }), "role 'leader'"); await refuses(T, inst(20, { disk_gb: 9 }), "disk_gb 9"); await refuses(T, inst(20, { used_gb: -1 }), "used_gb -1");
      await refuses(T, inst(20, { used_gb: 101 }), "used_gb 101 with disk_gb 100"); await refuses(T, inst(20, { created_at: "'2026-05-02'", removed_at: "'2026-05-01'" }), "removed_at before created_at");
      await accepts(T, [...GOOD, inst(21, { disk_gb: 10, used_gb: 0 }), inst(22, { name: "'full'", used_gb: 100, created_at: "'2026-05-02'", removed_at: "'2026-05-02'" })]);
    } },
    { t: { en: "one living primary per cluster", he: "רק primary חי אחד בכל cluster" }, run: async (T) => {
      await refuses(T, inst(20, { role: "'primary'" }), "a second living primary in cluster 1"); await refuses(T, "UPDATE instances SET role = 'primary' WHERE id = 2", "turning a replica into a second primary");
      await accepts(T, [...GOOD, inst(20, { role: "'primary'", removed_at: "now() + interval '1 day'" }), "UPDATE instances SET removed_at = now() + interval '1 hour' WHERE id = 1", "UPDATE instances SET role = 'primary' WHERE id = 2"]);
    } },
    { t: { en: "names are unique among the living instances of a cluster", he: "השמות ייחודיים בין ה-instance-ים החיים של cluster" }, run: async (T) => {
      await refuses(T, inst(20, { name: "'b'" }), "a second living 'b' in cluster 1"); await accepts(T, [...GOOD, inst(20, { name: "'gone'" }), inst(21, { name: "'b'", cluster_id: 3 }), inst(22, { name: "'gone'", removed_at: "now() + interval '1 day'" })]);
    } },
    { t: { en: "the links between the tables hold, and a delete does the right thing", he: "הקשרים בין הטבלאות נשמרים, ומחיקה עושה את הדבר הנכון" }, run: async (T) => {
      await refuses(T, inst(20, { cluster_id: 99 }), "an instance in a cluster that doesn't exist"); await refuses(T, "INSERT INTO snapshots (id, instance_id) VALUES (9, 99)", "a snapshot of an instance that doesn't exist");
      await refuses(T, "INSERT INTO tickets (id, instance_id, title) VALUES (9, 99, 'x')", "a ticket for an instance that doesn't exist"); await refuses(T, "DELETE FROM clusters WHERE id = 1", "deleting a cluster that has instances");
      await accepts(T, ["DELETE FROM clusters WHERE id = 3"]);
      const r = await T.rows([...GOOD, "DELETE FROM instances WHERE id = 1", "SELECT id FROM snapshots ORDER BY id", "SELECT id, instance_id FROM tickets ORDER BY id"]);
      T.eq(r.at(-2).map(x => x.id), [3], "snapshots left after deleting instance 1"); T.eq(r.at(-1).map(x => [x.id, x.instance_id]), [[1, null], [2, null]], "tickets [id, instance_id] after deleting instance 1");
    } }
  ],
  solution: { "schema.sql": `CREATE TABLE instances (
  id         int PRIMARY KEY,
  cluster_id int NOT NULL REFERENCES clusters (id),
  name       text NOT NULL,
  role       text NOT NULL CHECK (role IN ('primary', 'replica')),
  disk_gb    int NOT NULL CHECK (disk_gb >= 10),
  used_gb    int,
  created_at timestamptz NOT NULL DEFAULT now(),
  removed_at timestamptz,
  CONSTRAINT used_fits_disk CHECK (used_gb BETWEEN 0 AND disk_gb),
  CONSTRAINT removed_after_created CHECK (removed_at >= created_at)
);

CREATE UNIQUE INDEX one_living_primary ON instances (cluster_id)
  WHERE role = 'primary' AND removed_at IS NULL;

CREATE UNIQUE INDEX living_name ON instances (cluster_id, name)
  WHERE removed_at IS NULL;

CREATE TABLE snapshots (
  id          int PRIMARY KEY,
  instance_id int NOT NULL REFERENCES instances (id) ON DELETE CASCADE,
  taken_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE tickets (
  id          int PRIMARY KEY,
  instance_id int REFERENCES instances (id) ON DELETE SET NULL,
  title       text NOT NULL
);
` },
  hints: [
    { en: `Start with the easy ones: <code>NOT NULL</code>, <code>DEFAULT now()</code> and <code>CHECK</code>. A check that compares two columns is written after the columns, as its own line.`, he: `התחל מהקלים: <code>NOT NULL</code>, <code>DEFAULT now()</code> ו-<code>CHECK</code>. בדיקה שמשווה שתי עמודות נכתבת אחרי העמודות, בשורה משלה.` },
    { en: `"Unique, but only among the living" is a <code>CREATE UNIQUE INDEX ... WHERE removed_at IS NULL</code>. You need two: one for the name and one for the primary.`, he: `הכלל "ייחודי, אבל רק בין החיים" הוא <code>CREATE UNIQUE INDEX ... WHERE removed_at IS NULL</code>. צריך שניים: אחד לשם ואחד ל-primary.` },
    { en: `For the primary, the index is on <code>cluster_id</code> alone, and <code>role = 'primary'</code> goes into its <code>WHERE</code>. The three foreign keys differ only in <code>ON DELETE</code>.`, he: `בשביל ה-primary האינדקס הוא על <code>cluster_id</code> בלבד, והתנאי <code>role = 'primary'</code> נכנס ל-<code>WHERE</code> שלו. שלושת המפתחות הזרים שונים רק ב-<code>ON DELETE</code>.` }
  ],
  lessons: ["db-transactions"],
  after: {
    en: `<ul><li>PostgreSQL doesn't index the referencing side of a foreign key. Without an index on <code>snapshots.instance_id</code>, every deleted instance scans the whole snapshots table.</li><li>Adding a rule to a big, busy table: <code>ADD CONSTRAINT ... NOT VALID</code> takes a short lock and checks only new writes. <code>VALIDATE CONSTRAINT</code> then checks the old rows with a lock that allows reads and writes.</li><li>"No two bookings of one server overlap" isn't a unique index. That is an <code>EXCLUDE</code> constraint on a range type.</li><li>Give constraints names. The application gets the name in the error, and can say "this cluster already has a primary" instead of showing a 500.</li></ul>`,
    he: `<ul><li>ב-PostgreSQL לא נוצר אינדקס בצד המצביע של מפתח זר. בלי אינדקס על <code>snapshots.instance_id</code>, כל מחיקה של instance סורקת את כל טבלת ה-snapshots.</li><li>כשמוסיפים כלל לטבלה גדולה ועמוסה: הפקודה <code>ADD CONSTRAINT ... NOT VALID</code> לוקחת lock קצר ובודקת רק כתיבות חדשות. אחר כך <code>VALIDATE CONSTRAINT</code> בודקת את השורות הישנות עם lock שמאפשר קריאות וכתיבות.</li><li>הכלל "אין שתי הזמנות חופפות של אותו שרת" הוא לא אינדקס ייחודי. בשביל זה יש אילוץ <code>EXCLUDE</code> על טיפוס של טווח.</li><li>תן שמות לאילוצים. האפליקציה מקבלת את השם בשגיאה, ויכולה להגיד "ל-cluster הזה כבר יש primary" במקום להציג שגיאת 500.</li></ul>`
  }
},
{
  id: "pg-top-n-share", track: "postgres", level: 2, kind: "write", minutes: 18,
  title: { en: "Top two per team, and their share of the bill", he: "שני היקרים בכל צוות, והחלק שלהם בחשבון" },
  why: { en: "\"The biggest costs of every team\" is asked every month. GROUP BY gives one row per team and LIMIT gives one top list for everybody. Window functions give what was asked.", he: "כל חודש מישהו שואל \"מה העלויות הכי גדולות של כל צוות\". הפקודה GROUP BY נותנת שורה אחת לצוות, ו-LIMIT נותן רשימה אחת לכולם. פונקציות window נותנות בדיוק את מה שביקשו." },
  learn: {
    en: `<p>A window function calculates over a group of rows, but keeps every row:</p>
<pre>SELECT host, at, cpu,
       row_number() OVER (PARTITION BY host ORDER BY at DESC) AS rn,
       max(cpu)     OVER (PARTITION BY host)                  AS peak
FROM samples;</pre>
<ul><li><code>PARTITION BY</code> is the group. <code>ORDER BY</code> inside <code>OVER</code> decides who is number 1.</li>
<li><code>row_number()</code> gives 1, 2, 3 also when two rows are equal, so add a tie-breaker to the <code>ORDER BY</code>. <code>rank()</code> gives equal rows the same number.</li>
<li>Window functions run <b>after</b> <code>WHERE</code>. You can't write <code>WHERE row_number() ... = 1</code>. Calculate in a CTE and filter outside:
<pre>WITH numbered AS (SELECT ..., row_number() OVER (...) AS rn FROM samples)
SELECT ... FROM numbered WHERE rn = 1;</pre></li>
<li>It works the other way too. A <code>max</code> or <code>sum</code> that you calculate after filtering sees only the rows that are left.</li>
<li><code>nullif(x, 0)</code> is NULL when x is 0. Use it to divide safely. <code>coalesce(a, b)</code> is the first value that isn't NULL.</li></ul>`,
    he: `<p>פונקציית window מחשבת על קבוצה של שורות, אבל משאירה כל שורה:</p>
<pre>SELECT host, at, cpu,
       row_number() OVER (PARTITION BY host ORDER BY at DESC) AS rn,
       max(cpu)     OVER (PARTITION BY host)                  AS peak
FROM samples;</pre>
<ul><li>החלק <code>PARTITION BY</code> הוא הקבוצה. החלק <code>ORDER BY</code> שבתוך <code>OVER</code> קובע מי מספר 1.</li>
<li>הפונקציה <code>row_number()</code> נותנת 1, 2, 3 גם כששתי שורות שוות, ולכן הוסף שובר שוויון ל-<code>ORDER BY</code>. הפונקציה <code>rank()</code> נותנת לשורות שוות אותו מספר.</li>
<li>פונקציות window רצות <b>אחרי</b> <code>WHERE</code>. אי אפשר לכתוב <code>WHERE row_number() ... = 1</code>. מחשבים ב-CTE ומסננים בחוץ:
<pre>WITH numbered AS (SELECT ..., row_number() OVER (...) AS rn FROM samples)
SELECT ... FROM numbered WHERE rn = 1;</pre></li>
<li>זה עובד גם בכיוון השני. פונקציה כמו <code>max</code> או <code>sum</code> שמחשבים אחרי הסינון רואה רק את השורות שנשארו.</li>
<li>הביטוי <code>nullif(x, 0)</code> הוא NULL כש-x הוא 0, וככה מחלקים בבטחה. הביטוי <code>coalesce(a, b)</code> הוא הערך הראשון שאינו NULL.</li></ul>`
  },
  task: {
    en: `<p>In <code>query.sql</code>, show the two most expensive resources of each team. The columns:</p><ul><li><code>team</code>: resources with no team are one group of their own, named <code>untagged</code>;</li><li><code>pos</code>: 1 or 2. When two costs are equal, the name that comes first in the alphabet wins;</li><li><code>name</code> and <code>cost</code>;</li><li><code>share</code>: the percentage of the cost out of <b>everything</b> the team pays for (not only these two), rounded to one decimal. It is 0 for a team that pays nothing.</li></ul><p>A team with one resource has one row. Order by <code>team</code>, then <code>pos</code>.</p>`,
    he: `<p>בקובץ <code>query.sql</code>, הצג את שני המשאבים היקרים ביותר של כל צוות. העמודות:</p><ul><li>העמודה <code>team</code>: משאבים בלי צוות הם קבוצה בפני עצמה, בשם <code>untagged</code>.</li><li>העמודה <code>pos</code>: הערך 1 או 2. כששתי עלויות שוות, מנצח השם שבא קודם באלף-בית.</li><li>העמודות <code>name</code> ו-<code>cost</code>.</li><li>העמודה <code>share</code>: אחוז העלות מתוך <b>כל</b> מה שהצוות משלם (לא רק השניים האלה), מעוגל לספרה אחת אחרי הנקודה. הערך הוא 0 לצוות שלא משלם כלום.</li></ul><p>לצוות עם משאב אחד יש שורה אחת. הסדר: לפי <code>team</code>, ואז לפי <code>pos</code>.</p>`
  },
  setup: COSTS + `INSERT INTO resources VALUES
  (1, 'data', 'warehouse', 900), (2, 'data', 'etl', 300), (3, 'data', 'archive', 300), (4, 'data', 'notebook', 100),
  (5, 'web', 'cdn', 250), (6, NULL, 'vm-old', 40), (7, NULL, 'disk-7', 70), (8, NULL, 'ip-3', 3),
  (9, 'lab', 'free-tier', 0), (10, 'lab', 'credits', 0);`,
  files: { "query.sql": `SELECT team, name, cost
FROM resources
ORDER BY cost DESC
LIMIT 2;
` },
  checks: [
    { t: { en: "the two most expensive per team, ties by name", he: "שני היקרים בכל צוות, ותיקו נשבר לפי שם" }, run: async (T) => { const r = (await T.rows()).filter(x => x.team === "data" || x.team === "web"); same(T, r, "team pos name cost", [["data", 1, "warehouse", 900], ["data", 2, "archive", 300], ["web", 1, "cdn", 250]], "teams data and web"); } },
    { t: { en: "share is out of the whole team, not of the top two", he: "החלק מחושב מתוך כל הצוות, ולא מתוך שני היקרים" }, run: async (T) => { const r = (await T.rows()).filter(x => x.team === "data" || x.team === "web"); same(T, r, "name share", [["warehouse", 56.3], ["archive", 18.8], ["cdn", 100]], "share"); } },
    { t: { en: "the resources with no team are one group: untagged", he: "המשאבים בלי צוות הם קבוצה אחת: untagged" }, run: async (T) => { const r = (await T.rows()).filter(x => x.team === null || x.team === "untagged"); same(T, r, "team pos name share", [["untagged", 1, "disk-7", 61.9], ["untagged", 2, "vm-old", 35.4]], "untagged"); } },
    { t: { en: "a team that pays nothing has share 0", he: "לצוות שלא משלם כלום יש share של 0" }, run: async (T) => { const r = (await T.rows()).filter(x => x.team === "lab"); same(T, r, "team pos name share", [["lab", 1, "credits", 0], ["lab", 2, "free-tier", 0]], "team lab"); } },
    { t: { en: "all the rows in order, on another data set", he: "כל השורות בסדר הנכון, על נתונים אחרים" }, run: async (T) => { const r = await T.rows(undefined, { before: COSTS + "INSERT INTO resources VALUES (1, 'z', 'b', 5), (2, NULL, 'q', 1), (3, 'a', 'k', 2), (4, 'z', 'a', 5), (5, 'z', 'c', 5), (6, 'a', 'j', 6);" }); same(T, r, "team pos name cost share", [["a", 1, "j", 6, 75], ["a", 2, "k", 2, 25], ["untagged", 1, "q", 1, 100], ["z", 1, "a", 5, 33.3], ["z", 2, "b", 5, 33.3]], "second data set"); } }
  ],
  solution: { "query.sql": `WITH ranked AS (
  SELECT
    coalesce(team, 'untagged') AS team,
    name,
    cost,
    row_number() OVER (PARTITION BY team ORDER BY cost DESC, name) AS pos,
    sum(cost)    OVER (PARTITION BY team)                          AS team_cost
  FROM resources
)
SELECT
  team, pos, name, cost,
  coalesce(round(100 * cost / nullif(team_cost, 0), 1), 0) AS share
FROM ranked
WHERE pos <= 2
ORDER BY team, pos;
` },
  hints: [
    { en: `Two windows over the same partition: <code>row_number()</code> with an <code>ORDER BY</code>, and <code>sum(cost)</code> without one.`, he: `שני window-ים על אותה קבוצה: <code>row_number()</code> עם <code>ORDER BY</code>, ו-<code>sum(cost)</code> בלי.` },
    { en: `Calculate both in a CTE over all the rows, and only then filter with <code>WHERE pos &lt;= 2</code>. If the shares of a team with four resources add up to 100, you filtered too early.`, he: `חשב את שניהם ב-CTE על כל השורות, ורק אז סנן עם <code>WHERE pos &lt;= 2</code>. אם האחוזים של צוות עם ארבעה משאבים מסתכמים ל-100, סיננת מוקדם מדי.` },
    { en: `<code>PARTITION BY</code> puts all the NULLs in one group, so <code>coalesce</code> is only for the name. For the share: <code>coalesce(round(100 * cost / nullif(team_cost, 0), 1), 0)</code>.`, he: `החלק <code>PARTITION BY</code> שם את כל ה-NULL-ים בקבוצה אחת, ולכן <code>coalesce</code> נדרש רק בשביל השם. ובשביל האחוז: <code>coalesce(round(100 * cost / nullif(team_cost, 0), 1), 0)</code>.` }
  ],
  lessons: ["sql-window-functions"],
  after: {
    en: `<ul><li><code>sum(x) OVER (PARTITION BY t ORDER BY d)</code> is a running total and not the total. Adding an <code>ORDER BY</code> changes the frame to "from the start until this row".</li><li>For a few teams and millions of rows, <code>CROSS JOIN LATERAL (SELECT ... WHERE team = t.team ORDER BY cost DESC LIMIT 2)</code> with an index on <code>(team, cost DESC)</code> reads only the rows it returns. The window version reads the whole table.</li><li>A <code>WHERE</code> on the partition column is pushed into the subquery. A <code>WHERE</code> on another column isn't, because it would change the result. So a view with a window function may read everything.</li><li><code>rank() &lt;= 2</code> can return more than two rows, and <code>row_number()</code> hides that there was a tie. Ask which one the reader of the report wants.</li></ul>`,
    he: `<ul><li>הביטוי <code>sum(x) OVER (PARTITION BY t ORDER BY d)</code> הוא סכום מצטבר ולא הסכום הכולל. הוספת <code>ORDER BY</code> משנה את ה-frame ל"מההתחלה ועד השורה הזאת".</li><li>כשיש מעט צוותים ומיליוני שורות, הצורה <code>CROSS JOIN LATERAL (SELECT ... WHERE team = t.team ORDER BY cost DESC LIMIT 2)</code> עם אינדקס על <code>(team, cost DESC)</code> קוראת רק את השורות שהיא מחזירה. גרסת ה-window קוראת את כל הטבלה.</li><li>תנאי <code>WHERE</code> על עמודת ה-partition נדחף לתוך ה-subquery. תנאי על עמודה אחרת לא נדחף, כי הוא היה משנה את התוצאה. לכן view עם פונקציית window עלול לקרוא הכול.</li><li>התנאי <code>rank() &lt;= 2</code> יכול להחזיר יותר משתי שורות, ואילו <code>row_number()</code> מסתיר שהיה תיקו. שאל את מי שקורא את הדוח מה הוא רוצה.</li></ul>`
  }
},
{
  id: "pg-usage-upsert", track: "postgres", level: 3, kind: "fix", minutes: 25,
  title: { en: "Count every event once: an idempotent upsert", he: "לספור כל אירוע פעם אחת: upsert אידמפוטנטי" },
  why: { en: "Queues deliver at least once. The same batch arrives again after a timeout, and a loader that only adds numbers charges the customer twice.", he: "תורים מוסרים כל הודעה לפחות פעם אחת. אותה חבילה מגיעה שוב אחרי timeout, ותהליך טעינה שרק מחבר מספרים מחייב את הלקוח פעמיים." },
  learn: {
    en: `<p><code>INSERT ... ON CONFLICT</code> decides what happens when a row with that key already exists:</p>
<pre>INSERT INTO hits (page, n) VALUES ('/home', 3)
ON CONFLICT (page) DO UPDATE SET n = hits.n + EXCLUDED.n;</pre>
<ul><li><code>hits.n</code> is the row in the table. <code>EXCLUDED.n</code> is the value you tried to insert.</li>
<li><code>DO NOTHING</code> skips the row. Together with <code>RETURNING</code> you get back <b>only the rows that really went in</b>.</li>
<li>One statement can't update the same row twice. If two new rows have the same key, you get "ON CONFLICT DO UPDATE command cannot affect row a second time". Sum them first with <code>GROUP BY</code>.</li></ul>
<p>A write can live inside <code>WITH</code>, and the next step reads what it returned:</p>
<pre>WITH moved AS (
  DELETE FROM inbox WHERE done RETURNING id, body
)
INSERT INTO archive (id, body) SELECT id, body FROM moved;</pre>
<p>It is one statement, so either all of it happens or nothing does. When there are several statements, <code>BEGIN; ... COMMIT;</code> gives the same promise.</p>
<p><code>ts AT TIME ZONE 'Asia/Tokyo'</code> turns a <code>timestamptz</code> into the local time in that zone. A plain <code>ts::date</code> uses the time zone of the <b>session</b>.</p>`,
    he: `<p>הפקודה <code>INSERT ... ON CONFLICT</code> קובעת מה קורה כשכבר יש שורה עם אותו מפתח:</p>
<pre>INSERT INTO hits (page, n) VALUES ('/home', 3)
ON CONFLICT (page) DO UPDATE SET n = hits.n + EXCLUDED.n;</pre>
<ul><li>הערך <code>hits.n</code> הוא של השורה שבטבלה. הערך <code>EXCLUDED.n</code> הוא מה שניסית להכניס.</li>
<li>האפשרות <code>DO NOTHING</code> מדלגת על השורה. ביחד עם <code>RETURNING</code> מקבלים בחזרה <b>רק את השורות שבאמת נכנסו</b>.</li>
<li>פקודה אחת לא יכולה לעדכן את אותה שורה פעמיים. אם לשתי שורות חדשות יש אותו מפתח, מקבלים את השגיאה "ON CONFLICT DO UPDATE command cannot affect row a second time". סכם אותן קודם עם <code>GROUP BY</code>.</li></ul>
<p>אפשר לשים כתיבה בתוך <code>WITH</code>, והשלב הבא קורא את מה שהיא החזירה:</p>
<pre>WITH moved AS (
  DELETE FROM inbox WHERE done RETURNING id, body
)
INSERT INTO archive (id, body) SELECT id, body FROM moved;</pre>
<p>זאת פקודה אחת, ולכן או שהכול קורה או ששום דבר לא קורה. כשיש כמה פקודות, <code>BEGIN; ... COMMIT;</code> נותן אותה הבטחה.</p>
<p>הביטוי <code>ts AT TIME ZONE 'Asia/Tokyo'</code> הופך <code>timestamptz</code> לשעה המקומית באזור הזה. לעומתו, <code>ts::date</code> משתמש באזור הזמן של ה-<b>session</b>.</p>`
  },
  task: {
    en: `<p><code>load.sql</code> adds the batch in <code>incoming</code> to <code>usage_daily</code>. It charges too much. Fix it:</p><ul><li>Every <code>event_id</code> counts <b>once, ever</b>: when the batch is loaded again, when it mixes old and new events, and when the same event is in it twice (such copies are identical).</li><li>New events are kept in <code>events</code>. Their units are added to the row of their customer and <b>UTC day</b>, whatever the time zone of the session is.</li><li>The file is all or nothing. If any part fails, neither table changes.</li><li>A row of <code>usage_daily</code> changes only when a new event arrived for it. Then <code>updated_at</code> becomes the current time. A replay doesn't touch it.</li><li>Don't calculate the totals again from <code>events</code>: its old rows are already deleted.</li><li>Leave <code>incoming</code> as it is.</li></ul>`,
    he: `<p>הקובץ <code>load.sql</code> מוסיף את החבילה שב-<code>incoming</code> לטבלה <code>usage_daily</code>. הוא מחייב יותר מדי. תקן אותו:</p><ul><li>כל <code>event_id</code> נספר <b>פעם אחת בלבד, לתמיד</b>: כשטוענים את החבילה שוב, כשיש בה אירועים ישנים וחדשים יחד, וכשאותו אירוע מופיע בה פעמיים (עותקים כאלה זהים).</li><li>אירועים חדשים נשמרים ב-<code>events</code>. ה-units שלהם מתווספים לשורה של הלקוח ושל <b>היום לפי UTC</b>, בכל אזור זמן של ה-session.</li><li>הקובץ הוא הכול או כלום. אם חלק ממנו נכשל, שתי הטבלאות לא משתנות.</li><li>שורה ב-<code>usage_daily</code> משתנה רק כשהגיע אירוע חדש בשבילה. במקרה כזה <code>updated_at</code> הופך לזמן הנוכחי. טעינה חוזרת לא נוגעת בו.</li><li>אל תחשב את הסכומים מחדש מתוך <code>events</code>: השורות הישנות שם כבר נמחקו.</li><li>השאר את <code>incoming</code> כמו שהיא.</li></ul>`
  },
  setup: USAGE + USAGE_DATA,
  files: { "load.sql": `INSERT INTO events (event_id, customer, units, at)
SELECT event_id, customer, units, at
FROM incoming
ON CONFLICT (event_id) DO NOTHING;

INSERT INTO usage_daily (customer, day, units)
SELECT customer, at::date, sum(units)
FROM incoming
GROUP BY customer, at::date
ON CONFLICT (customer, day) DO UPDATE
SET units = usage_daily.units + EXCLUDED.units, updated_at = now();
` },
  open: "load.sql",
  preview: { cmd: "psql -f setup.sql -f load.sql -c 'SELECT * FROM usage_daily'", run: async (T) => { const r = await T.sql("SELECT * FROM usage_daily ORDER BY customer, day"); return r.out + "\n\n" + (r.results[0].error || r.results[0].out); } },
  checks: [
    { t: { en: "a batch with new, old and repeated events", he: "חבילה עם אירועים חדשים, ישנים וכפולים" }, run: async (T) => same(T, await T.rows(DAILY), "customer day units", USAGE_WANT, "usage_daily") },
    { t: { en: "loading the same batch three times changes nothing more", he: "טעינה של אותה חבילה שלוש פעמים לא משנה שום דבר נוסף" }, run: async (T) => { const f = T.src("load.sql"), r = await T.rows([DAILY, "SELECT count(*) AS n FROM events", "SELECT count(*) AS n FROM incoming"], { files: { "1.sql": f, "2.sql": f, "3.sql": f } }); same(T, r[0], "customer day units", USAGE_WANT, "usage_daily after three loads"); T.eq([r[1][0].n, r[2][0].n], [6, 6], "rows in [events, incoming]"); } },
    { t: { en: "the day is the UTC day in any session time zone", he: "היום הוא לפי UTC, בכל אזור זמן של ה-session" }, run: async (T) => { for (const z of ["America/New_York", "Asia/Tokyo"]) same(T, await T.rows(DAILY, { before: USAGE + USAGE_DATA + `SET TIME ZONE '${z}';` }), "customer day units", USAGE_WANT, `usage_daily with the session in ${z}`); } },
    { t: { en: "all or nothing", he: "הכול או כלום" }, run: async (T) => {
      const r = await T.sql([DAILY, "SELECT event_id FROM events ORDER BY event_id"], { before: USAGE + USAGE_DATA + "ALTER TABLE usage_daily ADD CONSTRAINT quota CHECK (units < 500);" });
      T.ok(!r.ok, "the load broke the CHECK constraint quota, so the file must end with an error"); same(T, r.results[0].objects, "customer day units", [["acme", "2026-04-20", 499], ["acme", "2026-05-01", 100], ["shop", "2026-05-01", 7]], "usage_daily after a failed load");
      T.eq(r.results[1].objects.map(x => x.event_id), ["e1", "e2"], "events after a failed load");
    } },
    { t: { en: "only rows with a new event get a new updated_at", he: "רק שורות עם אירוע חדש מקבלות updated_at חדש" }, run: async (T) => { const r = await T.rows("SELECT customer, day::text AS day, updated_at > now() - interval '1 hour' AS fresh FROM usage_daily ORDER BY customer, day"); same(T, r, "customer day fresh", [["acme", "2026-04-20", true], ["acme", "2026-05-01", true], ["acme", "2026-05-02", true], ["dev", "2026-05-02", true], ["shop", "2026-05-01", false]], "was updated_at changed (fresh)"); } },
    { t: { en: "an empty batch works", he: "חבילה ריקה עובדת" }, run: async (T) => { const r = await T.rows([DAILY], { before: USAGE + "INSERT INTO usage_daily VALUES ('a', '2026-05-01', 5, '2026-05-01');" }); same(T, r[0], "customer day units", [["a", "2026-05-01", 5]], "usage_daily"); } }
  ],
  solution: { "load.sql": `WITH fresh AS (
  INSERT INTO events (event_id, customer, units, at)
  SELECT event_id, customer, units, at
  FROM incoming
  ON CONFLICT (event_id) DO NOTHING
  RETURNING customer, (at AT TIME ZONE 'UTC')::date AS day, units
)
INSERT INTO usage_daily (customer, day, units)
SELECT customer, day, sum(units)
FROM fresh
GROUP BY customer, day
ON CONFLICT (customer, day) DO UPDATE
SET units = usage_daily.units + EXCLUDED.units, updated_at = now();
` },
  hints: [
    { en: `The second statement reads <code>incoming</code>, so it counts events that the first one skipped. It must read only the rows that really went into <code>events</code>.`, he: `הפקודה השנייה קוראת מ-<code>incoming</code>, ולכן היא סופרת אירועים שהראשונה דילגה עליהם. היא צריכה לקרוא רק את השורות שבאמת נכנסו ל-<code>events</code>.` },
    { en: `Put the first <code>INSERT</code> in a <code>WITH fresh AS (... RETURNING ...)</code>. The second one selects <code>FROM fresh</code>. Now it is one statement, and that also solves "all or nothing".`, he: `שים את ה-<code>INSERT</code> הראשון בתוך <code>WITH fresh AS (... RETURNING ...)</code>. השני קורא <code>FROM fresh</code>. עכשיו זאת פקודה אחת, וזה פותר גם את "הכול או כלום".` },
    { en: `The UTC day is <code>(at AT TIME ZONE 'UTC')::date</code>. Return it from the first step, and group by it in the second.`, he: `היום לפי UTC הוא <code>(at AT TIME ZONE 'UTC')::date</code>. החזר אותו מהשלב הראשון, וקבץ לפיו בשני.` }
  ],
  lessons: ["db-transactions"],
  after: {
    en: `<ul><li>The table of seen ids is what makes it idempotent, so it decides how late a replay may come. Here ids live 7 days. A batch that is replayed after 8 days is counted again. Refuse events that are older than the ids you keep.</li><li>Two loaders that update the same rows in a different order can deadlock. Add <code>ORDER BY customer, day</code> to the <code>SELECT</code> that feeds the upsert, and retry on error 40P01.</li><li><code>DO UPDATE</code> writes a new row version even when nothing changed. For a sync of mostly equal rows add <code>WHERE (t.a, t.b) IS DISTINCT FROM (EXCLUDED.a, EXCLUDED.b)</code>.</li><li><code>DO NOTHING</code> also uses up sequence numbers. Gaps in an identity column are normal and not lost rows.</li></ul>`,
    he: `<ul><li>טבלת המזהים שכבר נראו היא מה שהופך את הטעינה לאידמפוטנטית, ולכן היא קובעת כמה מאוחר מותר לחבילה לחזור. כאן המזהים נשמרים 7 ימים. חבילה שחוזרת אחרי 8 ימים תיספר שוב. סרב לאירועים שישנים יותר מהמזהים שאתה שומר.</li><li>שני תהליכי טעינה שמעדכנים את אותן שורות בסדר שונה יכולים להיכנס ל-deadlock. הוסף <code>ORDER BY customer, day</code> ל-<code>SELECT</code> שמזין את ה-upsert, ונסה שוב כשמתקבלת שגיאה 40P01.</li><li>האפשרות <code>DO UPDATE</code> כותבת גרסה חדשה של השורה גם כששום דבר לא השתנה. בסנכרון שרוב השורות בו זהות הוסף <code>WHERE (t.a, t.b) IS DISTINCT FROM (EXCLUDED.a, EXCLUDED.b)</code>.</li><li>גם <code>DO NOTHING</code> צורך מספרים מה-sequence. חורים בעמודת identity הם דבר רגיל, ולא שורות שאבדו.</li></ul>`
  }
},
{
  id: "pg-two-indexes", track: "postgres", level: 3, kind: "refactor", minutes: 25,
  title: { en: "Four indexes out, two good ones in", he: "ארבעה אינדקסים החוצה, שניים טובים פנימה" },
  why: { en: "One index per column looks thorough. The two queries that matter still sort and filter, and every write pays for four indexes.", he: "אינדקס לכל עמודה נראה יסודי. שתי השאילתות החשובות עדיין ממיינות ומסננות, וכל כתיבה משלמת על ארבעה אינדקסים." },
  learn: {
    en: `<p>A B-tree is a sorted list. An index on <code>(country, city)</code> is sorted by country, and inside every country by city. So it can jump to one country and read its cities <b>already in order</b>, with no sort. An index on <code>(city, country)</code> can't.</p>
<ul><li><b>Order of the columns:</b> first those you compare with <code>=</code>, then the one you sort by or compare with a range.</li>
<li><b>Covering:</b> <code>INCLUDE (population)</code> stores one more column in the leaves of the index. If the index has every column of the query, PostgreSQL doesn't visit the table. The plan says <code>Index Only Scan</code>.</li>
<li><b>Partial:</b> <code>CREATE INDEX ... WHERE archived = false</code> holds only these rows. It is small, and a query uses it when its <code>WHERE</code> includes the same condition.</li></ul>
<pre>EXPLAIN (ANALYZE) SELECT city FROM places WHERE country = 'NZ' ORDER BY city LIMIT 5;

 Limit (actual rows=5.00)
   -&gt;  Index Only Scan using places_country_city on places
         Index Cond: (country = 'NZ'::text)
         Heap Fetches: 0
         Buffers: shared hit=3</pre>
<p>Look for: a <code>Sort</code> (the index has the wrong order), <code>Rows Removed by Filter</code> (it reads rows for nothing), and many <code>Buffers</code> (pages of 8 kB).</p>`,
    he: `<p>אינדקס B-tree הוא רשימה ממוינת. אינדקס על <code>(country, city)</code> ממוין לפי מדינה, ובתוך כל מדינה לפי עיר. לכן אפשר לקפוץ למדינה אחת ולקרוא את הערים שלה <b>כבר ממוינות</b>, בלי מיון. עם אינדקס על <code>(city, country)</code> זה לא אפשרי.</p>
<ul><li><b>סדר העמודות:</b> קודם אלה שמשווים עם <code>=</code>, ואחריהן העמודה שממיינים לפיה או שיש עליה טווח.</li>
<li><b>אינדקס מכסה (covering):</b> האפשרות <code>INCLUDE (population)</code> שומרת עוד עמודה בעלים של האינדקס. אם כל העמודות של השאילתה נמצאות באינדקס, אין צורך לגשת לטבלה. ב-plan מופיע אז <code>Index Only Scan</code>.</li>
<li><b>אינדקס חלקי (partial):</b> הפקודה <code>CREATE INDEX ... WHERE archived = false</code> שומרת רק את השורות האלה. האינדקס קטן, ושאילתה משתמשת בו כשיש ב-<code>WHERE</code> שלה את אותו תנאי.</li></ul>
<pre>EXPLAIN (ANALYZE) SELECT city FROM places WHERE country = 'NZ' ORDER BY city LIMIT 5;

 Limit (actual rows=5.00)
   -&gt;  Index Only Scan using places_country_city on places
         Index Cond: (country = 'NZ'::text)
         Heap Fetches: 0
         Buffers: shared hit=3</pre>
<p>חפש ב-plan: שלב <code>Sort</code> (הסדר באינדקס לא נכון), שורה של <code>Rows Removed by Filter</code> (קוראים שורות לחינם), והרבה <code>Buffers</code> (דפים של 8 kB).</p>`
  },
  task: {
    en: `<p>The table <code>jobs</code> has 40,000 rows, and about 1% of them are <code>queued</code>. Two queries run all the time:</p><pre>-- feed: the last jobs of one tenant
${FEED.replace(" WHERE", "\nWHERE").replace(" ORDER", "\nORDER").replace(/</g, "&lt;").replace(/>/g, "&gt;")};

-- next: what the workers take
${NEXT.replace(" WHERE", "\nWHERE").replace(" ORDER", "\nORDER")};</pre><p>Rewrite <code>indexes.sql</code>, so that:</p><ul><li>the table has <b>at most two</b> indexes besides the primary key;</li><li><b>feed</b> is an index only scan, with no sort and no filtered rows, and it touches at most 10 pages;</li><li><b>next</b> uses an index that contains <b>only the queued rows</b>, with no sort, and it touches at most 15 pages.</li></ul><p>The preview shows both plans.</p>`,
    he: `<p>בטבלה <code>jobs</code> יש 40,000 שורות, ובערך 1% מהן בסטטוס <code>queued</code>. שתי שאילתות רצות כל הזמן:</p><pre>-- feed: the last jobs of one tenant
${FEED.replace(" WHERE", "\nWHERE").replace(" ORDER", "\nORDER").replace(/</g, "&lt;").replace(/>/g, "&gt;")};

-- next: what the workers take
${NEXT.replace(" WHERE", "\nWHERE").replace(" ORDER", "\nORDER")};</pre><p>כתוב מחדש את <code>indexes.sql</code>, כך ש:</p><ul><li>לטבלה יש <b>לכל היותר שני</b> אינדקסים חוץ מה-primary key.</li><li>השאילתה <b>feed</b> היא index only scan, בלי מיון ובלי שורות מסוננות, והיא נוגעת בלכל היותר 10 דפים.</li><li>השאילתה <b>next</b> משתמשת באינדקס שיש בו <b>רק את השורות שבתור</b>, בלי מיון, והיא נוגעת בלכל היותר 15 דפים.</li></ul><p>התצוגה המקדימה מראה את שני ה-plan-ים.</p>`
  },
  setup: `CREATE TABLE jobs (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tenant_id  int NOT NULL,
  status     text NOT NULL,       -- queued, done or failed
  priority   int NOT NULL,        -- 1 goes first
  created_at timestamptz NOT NULL,
  cost_cents int NOT NULL,
  payload    text NOT NULL
);
-- 200 tenants, one job every 6 minutes since January 1
INSERT INTO jobs (tenant_id, status, priority, created_at, cost_cents, payload)
SELECT i * 37 % 200,
       CASE WHEN i % 97 = 0 THEN 'queued' WHEN i % 13 = 0 THEN 'failed' ELSE 'done' END,
       1 + i * 7 % 5,
       timestamptz '2026-01-01 00:00+00' + i * interval '6 minutes',
       i * 31 % 1000,
       repeat('x', 120)
FROM generate_series(1, 40000) AS i;
VACUUM ANALYZE jobs;`,
  files: { "indexes.sql": `CREATE INDEX jobs_tenant   ON jobs (tenant_id);
CREATE INDEX jobs_status   ON jobs (status);
CREATE INDEX jobs_priority ON jobs (priority);
CREATE INDEX jobs_created  ON jobs (created_at);
` },
  open: "indexes.sql",
  preview: { cmd: "psql -f setup.sql -f indexes.sql -f explain.sql", run: async (T) => { const x = "EXPLAIN (ANALYZE, COSTS OFF, TIMING OFF, SUMMARY OFF) ", r = await T.sql([x + FEED, x + NEXT]); return r.ok ? r.results.map((q, i) => `-- ${["feed", "next"][i]}\n` + (q.error || q.out)).join("\n\n") : r.error; } },
  checks: [
    { t: { en: "at most two indexes besides the primary key", he: "לכל היותר שני אינדקסים חוץ מה-primary key" }, run: async (T) => { const r = await T.rows("SELECT indexrelid::regclass::text AS name FROM pg_index WHERE indrelid = 'jobs'::regclass AND NOT indisprimary ORDER BY 1"); T.ok(r.length <= 2, `${r.length} indexes besides the primary key: ${r.map(x => x.name).join(", ")}`); } },
    { t: { en: "feed is an index only scan, with no sort and no filter", he: "השאילתה feed היא index only scan, בלי מיון ובלי סינון" }, run: async (T) => { const p = await planOf(T, FEED); T.ok(p.all.some(n => n["Node Type"] === "Index Only Scan"), "feed: no Index Only Scan in the plan:\n" + p.text); T.ok(!p.all.some(n => /Sort/.test(n["Node Type"])), "feed: the plan still sorts:\n" + p.text); T.ok(!p.all.some(n => n["Rows Removed by Filter"]), "feed: the plan reads rows and throws them away:\n" + p.text); } },
    { t: { en: "feed touches at most 10 pages", he: "השאילתה feed נוגעת בלכל היותר 10 דפים" }, run: async (T) => { const p = await planOf(T, FEED); T.ok(p.pages <= 10, `feed touched ${p.pages} pages of 8 kB, the limit is 10:\n${p.text}`); } },
    { t: { en: "next uses an index of only the queued rows, with no sort", he: "השאילתה next משתמשת באינדקס של השורות שבתור בלבד, בלי מיון" }, run: async (T) => {
      const p = await planOf(T, NEXT), ix = p.all.map(n => n["Index Name"]).find(Boolean); T.ok(ix, "next: the plan uses no index:\n" + p.text); T.ok(!p.all.some(n => /Sort/.test(n["Node Type"])), "next: the plan still sorts:\n" + p.text);
      const [c, q] = await T.rows([`SELECT reltuples::int AS n FROM pg_class WHERE relname = '${ix.replace(/'/g, "''")}'`, "SELECT count(*) AS n FROM jobs WHERE status = 'queued'"]); T.ok(c[0].n <= q[0].n, `the index ${ix} has ${c[0].n} entries, but only ${q[0].n} jobs are queued`); T.ok(p.pages <= 15, `next touched ${p.pages} pages of 8 kB, the limit is 15:\n${p.text}`);
    } }
  ],
  solution: { "indexes.sql": `-- feed: the tenant first (=), then the time (range and order). cost_cents comes along for the index only scan.
CREATE INDEX jobs_tenant_feed ON jobs (tenant_id, created_at DESC) INCLUDE (cost_cents);

-- next: only the queued rows, in the order the workers take them
CREATE INDEX jobs_queued ON jobs (priority, created_at) WHERE status = 'queued';
` },
  hints: [
    { en: `One index per query. For <b>feed</b>: which column has <code>=</code>, and which one has a range and the order?`, he: `אינדקס אחד לכל שאילתה. בשביל <b>feed</b>: באיזו עמודה יש <code>=</code>, ובאיזו יש טווח ומיון?` },
    { en: `<b>feed</b> also returns <code>cost_cents</code>. Add it with <code>INCLUDE</code>, and PostgreSQL doesn't need the table.`, he: `השאילתה <b>feed</b> מחזירה גם את <code>cost_cents</code>. הוסף אותה עם <code>INCLUDE</code>, ואז אין צורך לגשת לטבלה.` },
    { en: `For <b>next</b>, the status isn't a column of the index. It is the condition: <code>ON jobs (...) WHERE status = 'queued'</code>. The columns are the ones in the <code>ORDER BY</code>.`, he: `בשביל <b>next</b>, ה-status הוא לא עמודה באינדקס. הוא התנאי: <code>ON jobs (...) WHERE status = 'queued'</code>. העמודות הן אלה שב-<code>ORDER BY</code>.` }
  ],
  lessons: ["db-indexes", "db-index-kinds"],
  after: {
    en: `<ul><li>In production write <code>CREATE INDEX CONCURRENTLY</code>. The plain form blocks writes to the table until it is done. The concurrent one can't run inside a transaction, and if it fails it leaves an <code>INVALID</code> index that you have to drop.</li><li>An index only scan depends on <code>VACUUM</code>. Pages that changed since the last one are checked in the table (<code>Heap Fetches</code>), so on a table that changes a lot the gain gets smaller.</li><li>A prepared statement with <code>status = $1</code> may stop using the partial index: a generic plan can't know that <code>$1</code> is <code>'queued'</code>. Write the constant in the query.</li><li>Before you drop an index, look at <code>idx_scan</code> in <code>pg_stat_user_indexes</code>, <b>on every replica too</b>: each server counts only its own reads.</li></ul>`,
    he: `<ul><li>ב-production כתוב <code>CREATE INDEX CONCURRENTLY</code>. הצורה הרגילה חוסמת כתיבות לטבלה עד שהיא מסיימת. הצורה הזאת לא יכולה לרוץ בתוך transaction, ואם היא נכשלת נשאר אינדקס במצב <code>INVALID</code> שצריך למחוק.</li><li>סריקה מסוג index only תלויה ב-<code>VACUUM</code>. דפים שהשתנו מאז הפעם האחרונה נבדקים בטבלה (<code>Heap Fetches</code>), ולכן בטבלה שמשתנה הרבה הרווח קטן יותר.</li><li>פקודה מוכנה (prepared) עם <code>status = $1</code> עלולה להפסיק להשתמש באינדקס החלקי: ב-generic plan אי אפשר לדעת ש-<code>$1</code> הוא <code>'queued'</code>. כתוב את הקבוע בתוך השאילתה.</li><li>לפני שאתה מוחק אינדקס, בדוק את <code>idx_scan</code> ב-<code>pg_stat_user_indexes</code>, <b>גם בכל replica</b>: כל שרת סופר רק את הקריאות של עצמו.</li></ul>`
  }
},
{
  id: "pg-outage-windows", track: "postgres", level: 4, kind: "write", minutes: 35,
  title: { en: "From pings to outages: gaps and islands", he: "מ-ping-ים לתקלות: gaps and islands" },
  why: { en: "The probe writes a row every minute. The SLA report needs \"down from 10:01 to 10:04\". A single lost ping isn't an outage, and a dead probe isn't a healthy host.", he: "ה-probe כותב שורה כל דקה. דוח ה-SLA צריך \"למטה מ-10:01 עד 10:04\". אובדן של ping אחד הוא לא תקלה, ו-probe מת הוא לא שרת תקין." },
  learn: {
    en: `<p>"Islands" are runs of rows that belong together. The general recipe has three steps. Here it splits page views into visits, where 30 quiet minutes start a new visit:</p>
<pre>WITH steps AS (
  SELECT user_id, at,
         lag(at) OVER (PARTITION BY user_id ORDER BY at) AS prev_at      -- 1. look at the neighbour
  FROM views
), marked AS (
  SELECT *,
         count(*) FILTER (WHERE prev_at IS NULL OR at - prev_at &gt; interval '30 minutes')
           OVER (PARTITION BY user_id ORDER BY at) AS visit               -- 2. count the starts so far
  FROM steps
)
SELECT user_id, visit, min(at), max(at), count(*)                         -- 3. group by that number
FROM marked
GROUP BY user_id, visit;</pre>
<p>The number of starts "so far" is the same for all the rows of one island, and grows by one when the next island starts.</p>
<ul><li><code>lag</code> is the previous row of the window and <code>lead</code> is the next one. Outside the window they are NULL.</li>
<li>A window sees only rows that passed the <code>WHERE</code> of the same <code>SELECT</code>. If you filter too early, the neighbours are gone.</li>
<li><code>x IS DISTINCT FROM y</code> is <code>&lt;&gt;</code> that treats NULL as a normal value.</li></ul>`,
    he: `<p>"איים" הם רצפים של שורות ששייכות יחד. המתכון הכללי הוא בשלושה שלבים. כאן הוא מחלק צפיות בדפים לביקורים, כש-30 דקות של שקט מתחילות ביקור חדש:</p>
<pre>WITH steps AS (
  SELECT user_id, at,
         lag(at) OVER (PARTITION BY user_id ORDER BY at) AS prev_at      -- 1. look at the neighbour
  FROM views
), marked AS (
  SELECT *,
         count(*) FILTER (WHERE prev_at IS NULL OR at - prev_at &gt; interval '30 minutes')
           OVER (PARTITION BY user_id ORDER BY at) AS visit               -- 2. count the starts so far
  FROM steps
)
SELECT user_id, visit, min(at), max(at), count(*)                         -- 3. group by that number
FROM marked
GROUP BY user_id, visit;</pre>
<p>מספר ההתחלות "עד עכשיו" זהה בכל השורות של אותו אי, וגדל באחד כשמתחיל האי הבא.</p>
<ul><li>הפונקציה <code>lag</code> היא השורה הקודמת ב-window, ו-<code>lead</code> היא הבאה. מחוץ ל-window הן NULL.</li>
<li>פונקציית window רואה רק שורות שעברו את ה-<code>WHERE</code> של אותו <code>SELECT</code>. אם מסננים מוקדם מדי, השכנים כבר לא שם.</li>
<li>הביטוי <code>x IS DISTINCT FROM y</code> הוא כמו <code>&lt;&gt;</code>, אבל מתייחס ל-NULL כמו לערך רגיל.</li></ul>`
  },
  task: {
    en: `<p>Write the outage report in <code>query.sql</code>. An <b>outage</b> is a run of <b>at least 3</b> failed pings of one host, one after the other. Three rules:</p><ul><li>A ping with <code>ok</code> NULL is ignored, as if the row weren't there.</li><li>A good ping ends the run.</li><li>Silence also ends the run: <b>more than</b> 5 minutes between two pings of the host. Exactly 5 minutes is not silence. If failed pings come after it, a new run starts.</li></ul><p>The columns:</p><ul><li><code>host</code>;</li><li><code>started_at</code>: the first failed ping;</li><li><code>last_failed_at</code>: the last failed ping;</li><li><code>failed</code>: how many pings failed;</li><li><code>ended_at</code>: the time of the good ping that ended the run. NULL when silence ended it, or when the data ends there, because then nobody knows.</li></ul><p>Order by <code>started_at</code>, then <code>host</code>.</p>`,
    he: `<p>כתוב את דוח התקלות בקובץ <code>query.sql</code>. <b>תקלה</b> היא רצף של <b>לפחות 3</b> ping-ים כושלים של אותו שרת, אחד אחרי השני. שלושה כללים:</p><ul><li>מתעלמים מ-ping שבו <code>ok</code> הוא NULL, כאילו השורה לא קיימת.</li><li>אם ה-ping הצליח, הרצף נגמר.</li><li>גם שקט מסיים את הרצף: <b>יותר</b> מ-5 דקות בין שני ping-ים של השרת. בדיוק 5 דקות זה לא שקט. אם אחרי השקט יש ping-ים כושלים, מתחיל רצף חדש.</li></ul><p>העמודות:</p><ul><li>העמודה <code>host</code>.</li><li>העמודה <code>started_at</code>: ה-ping הכושל הראשון.</li><li>העמודה <code>last_failed_at</code>: ה-ping הכושל האחרון.</li><li>העמודה <code>failed</code>: כמה ping-ים נכשלו.</li><li>העמודה <code>ended_at</code>: הזמן של ה-ping התקין שסיים את הרצף. הערך הוא NULL כששקט סיים אותו, או כשהנתונים נגמרים שם, כי אז אף אחד לא יודע.</li></ul><p>הסדר: לפי <code>started_at</code>, ואז לפי <code>host</code>.</p>`
  },
  setup: PINGS + pings({ "web-1": "00+ 01- 02- 03- 04+ 05- 06- 07+ 08- 09? 10- 11- 12+", "db-1": "00- 01- 11- 12- 13-", "api-1": "00- 01- 02- 20+ 21- 26- 31- 36+", "ok-1": "00+ 01+ 02?" }),
  files: { "query.sql": `SELECT
  host,
  min(at)  AS started_at,
  max(at)  AS last_failed_at,
  count(*) AS failed
FROM pings
WHERE NOT ok
GROUP BY host
HAVING count(*) >= 3
ORDER BY started_at, host;
` },
  checks: [
    { t: { en: "each run is its own outage, and two failures aren't one", he: "כל רצף הוא תקלה נפרדת, ושני כישלונות הם לא תקלה" }, run: async (T) => same(T, times((await T.rows()).filter(x => x.host === "web-1")), "started_at last_failed_at failed", [["10:01", "10:03", 3], ["10:08", "10:11", 3]], "outages of web-1") },
    { t: { en: "silence of more than 5 minutes splits a run, exactly 5 doesn't", he: "שקט של יותר מ-5 דקות מפצל רצף, ובדיוק 5 לא" }, run: async (T) => same(T, times((await T.rows()).filter(x => x.host !== "web-1")), "host started_at last_failed_at failed", [["api-1", "10:00", "10:02", 3], ["db-1", "10:11", "10:13", 3], ["api-1", "10:21", "10:31", 3]], "outages of api-1 and db-1") },
    { t: { en: "ended_at is the good ping, or NULL when nobody knows", he: "העמודה ended_at היא ה-ping התקין, או NULL כשלא יודעים" }, run: async (T) => same(T, times(await T.rows()), "host started_at ended_at", [["api-1", "10:00", null], ["web-1", "10:01", "10:04"], ["web-1", "10:08", "10:12"], ["db-1", "10:11", null], ["api-1", "10:21", "10:36"]], "ended_at") },
    { t: { en: "right on another data set", he: "נכון גם על נתונים אחרים" }, run: async (T) => same(T, times(await T.rows(undefined, { before: PINGS + pings({ b: "00? 01- 02- 03- 04- 05? 07? 09+ 10- 11- 12- 17? 18+", a: "01- 02? 03- 04? 08- 09+ 10- 11+ 12- 13-", c: "01- 02- 05? 08- 09- 10- 15+" }) })), "host started_at last_failed_at failed ended_at", [["a", "10:01", "10:08", 3, "10:09"], ["b", "10:01", "10:04", 4, "10:09"], ["c", "10:08", "10:10", 3, "10:15"], ["b", "10:10", "10:12", 3, null]], "second data set") }
  ],
  solution: { "query.sql": `WITH steps AS (
  -- the neighbours, before the good pings are filtered out
  SELECT
    host, at, ok,
    lag(ok)  OVER w AS prev_ok,
    lag(at)  OVER w AS prev_at,
    lead(ok) OVER w AS next_ok,
    lead(at) OVER w AS next_at
  FROM pings
  WHERE ok IS NOT NULL
  WINDOW w AS (PARTITION BY host ORDER BY at)
), failures AS (
  -- a run starts at a failure whose previous ping isn't a failure from the last 5 minutes
  SELECT *,
    count(*) FILTER (WHERE prev_ok IS DISTINCT FROM false OR at - prev_at > interval '5 minutes')
      OVER (PARTITION BY host ORDER BY at) AS run
  FROM steps
  WHERE NOT ok
)
SELECT
  host,
  min(at)  AS started_at,
  max(at)  AS last_failed_at,
  count(*) AS failed,
  max(next_at) FILTER (WHERE next_ok AND next_at - at <= interval '5 minutes') AS ended_at
FROM failures
GROUP BY host, run
HAVING count(*) >= 3
ORDER BY started_at, host;
` },
  hints: [
    { en: `First drop the NULL pings, and only those. On the rest calculate <code>lag</code> and <code>lead</code> of both <code>ok</code> and <code>at</code>. The good pings must still be there at this step.`, he: `קודם הורד את ה-ping-ים עם NULL, ורק אותם. על השאר חשב <code>lag</code> ו-<code>lead</code> גם של <code>ok</code> וגם של <code>at</code>. בשלב הזה ה-ping-ים התקינים עדיין חייבים להיות שם.` },
    { en: `Now keep the failures. One of them starts a run when the previous ping is missing, or was good, or is more than 5 minutes away. A running count of these starts is the number of the run.`, he: `עכשיו השאר רק את הכישלונות. כישלון מתחיל רצף כשאין ping קודם, כשהקודם היה תקין, או כשהוא רחוק יותר מ-5 דקות. ספירה מצטברת של ההתחלות האלה היא מספר הרצף.` },
    { en: `In one run only the last failure has a next ping that is good. So <code>max(next_at) FILTER (WHERE next_ok AND next_at - at &lt;= interval '5 minutes')</code> is <code>ended_at</code>.`, he: `בכל רצף, רק לכישלון האחרון יש ping הבא שהוא תקין. לכן <code>max(next_at) FILTER (WHERE next_ok AND next_at - at &lt;= interval '5 minutes')</code> הוא <code>ended_at</code>.` }
  ],
  lessons: ["sql-window-functions"],
  after: {
    en: `<ul><li>The famous trick <code>row_number() - row_number()</code> also finds islands, but only by value. As soon as time gaps matter, counting the starts is the version that still works, and it is easier to read.</li><li>The length of an outage has an error of up to one interval on each side. With a ping every minute, "3 minutes down" can be anything from 2 to 4. Say that in the report.</li><li>On a big table the window needs the rows sorted by <code>(host, at)</code>. The primary key already has that order. A filter on time must start earlier than the report, or it cuts the first outage in half.</li><li>Report silence as its own state. "No data" that looks like "up" is how a broken probe hides a broken host.</li></ul>`,
    he: `<ul><li>הטריק המפורסם <code>row_number() - row_number()</code> מוצא גם הוא איים, אבל רק לפי ערך. ברגע שגם פערי זמן חשובים, ספירת ההתחלות היא הגרסה שממשיכה לעבוד, והיא גם קלה יותר לקריאה.</li><li>באורך של תקלה יש טעות של עד מרווח אחד מכל צד. עם ping כל דקה, "3 דקות למטה" יכול להיות כל דבר בין 2 ל-4. כתוב את זה בדוח.</li><li>בטבלה גדולה ה-window צריך את השורות ממוינות לפי <code>(host, at)</code>. ל-primary key כבר יש את הסדר הזה. סינון לפי זמן חייב להתחיל לפני תחילת הדוח, אחרת הוא חותך את התקלה הראשונה באמצע.</li><li>דווח על שקט כמצב בפני עצמו. "אין נתונים" שנראה כמו "למעלה" הוא הדרך שבה probe שבור מסתיר שרת שבור.</li></ul>`
  }
},
{
  id: "pg-job-claim", track: "postgres", level: 4, kind: "fix", minutes: 35,
  title: { en: "A job queue in one statement: claim, retry, give up", he: "תור עבודות בפקודה אחת: לקחת, לנסות שוב, לוותר" },
  why: { en: "A table is a fine queue until two workers take the same job, or a worker dies and its job stays \"running\" forever.", he: "טבלה היא תור מצוין, עד ששני worker-ים לוקחים את אותה עבודה, או ש-worker מת והעבודה שלו נשארת \"running\" לנצח." },
  learn: {
    en: `<p>Two workers that run "select the first free row, then update it" at the same moment see the same row. The select has to lock what it picks:</p>
<pre>SELECT id FROM seats
WHERE taken_by IS NULL
ORDER BY id
LIMIT 1
FOR UPDATE SKIP LOCKED;</pre>
<ul><li><code>FOR UPDATE</code> locks the rows until the transaction ends. <code>SKIP LOCKED</code> doesn't wait for rows that another worker holds, but takes the next ones.</li>
<li>Put it in a CTE and join the <code>UPDATE</code> to it. With <code>WHERE id IN (SELECT ... LIMIT ...)</code> the planner may run the subquery more than once, and then lock and update more rows than the limit.
<pre>WITH free AS (SELECT ... FOR UPDATE SKIP LOCKED)
UPDATE seats AS s SET taken_by = 'dana' FROM free WHERE s.id = free.id RETURNING s.*;</pre></li>
<li>The order of <code>RETURNING</code> isn't promised. Put the <code>UPDATE</code> in a CTE too, and sort in the last <code>SELECT</code>.</li>
<li>One statement can have several CTEs that write. Each of them runs, also when nobody reads its result. They all see the table as it was <b>before</b> the statement, and two of them mustn't change the same row.</li></ul>
<p>A <b>lease</b> handles dead workers: the job is yours until a certain time. After that it is free again.</p>`,
    he: `<p>שני worker-ים שמריצים באותו רגע "בחר את השורה הפנויה הראשונה, ואז עדכן אותה" רואים את אותה שורה. ה-select חייב לנעול את מה שהוא בוחר:</p>
<pre>SELECT id FROM seats
WHERE taken_by IS NULL
ORDER BY id
LIMIT 1
FOR UPDATE SKIP LOCKED;</pre>
<ul><li>החלק <code>FOR UPDATE</code> נועל את השורות עד סוף ה-transaction. התוספת <code>SKIP LOCKED</code> לא מחכה לשורות ש-worker אחר מחזיק, אלא לוקחת את הבאות.</li>
<li>שים את זה ב-CTE, וחבר אליו את ה-<code>UPDATE</code>. עם <code>WHERE id IN (SELECT ... LIMIT ...)</code> ה-planner עלול להריץ את ה-subquery יותר מפעם אחת, ואז לנעול ולעדכן יותר שורות מהמגבלה.
<pre>WITH free AS (SELECT ... FOR UPDATE SKIP LOCKED)
UPDATE seats AS s SET taken_by = 'dana' FROM free WHERE s.id = free.id RETURNING s.*;</pre></li>
<li>הסדר של <code>RETURNING</code> לא מובטח. שים גם את ה-<code>UPDATE</code> ב-CTE, ומיין ב-<code>SELECT</code> האחרון.</li>
<li>בפקודה אחת יכולים להיות כמה CTE-ים שכותבים. כל אחד מהם רץ, גם כשאף אחד לא קורא את התוצאה שלו. כולם רואים את הטבלה כמו שהייתה <b>לפני</b> הפקודה, ואסור לשניים לשנות את אותה שורה.</li></ul>
<p>המנגנון של <b>lease</b> מטפל ב-worker-ים שמתו: העבודה שלך עד זמן מסוים, ואחריו היא שוב פנויה.</p>`
  },
  task: {
    en: `<p>Fix <code>claim_jobs(p_worker, p_limit)</code> in <code>claim.sql</code>. Keep the name, the arguments and <code>RETURNS SETOF jobs</code>. One call:</p><ul><li><b>Which jobs are ready:</b> <code>queued</code> with <code>run_at</code> not in the future, or <code>running</code> with a <code>lease_until</code> that passed. Only with <code>attempts &lt; max_attempts</code>.</li><li><b>Claims</b> up to <code>p_limit</code> ready jobs: the highest <code>priority</code> first, then the oldest <code>run_at</code>, then the lowest <code>id</code>.</li><li>A claimed job gets <code>status</code> <code>running</code>, the <code>worker</code>, <code>attempts</code> plus 1, and a <code>lease_until</code> 5 minutes from now.</li><li><b>Returns</b> the rows it claimed in this call, after the update, in that same order. No other rows.</li><li><b>Gives up:</b> every <code>running</code> job whose lease passed and has no attempts left becomes <code>dead</code>, with <code>worker</code> and <code>lease_until</code> NULL. It isn't returned and doesn't use up the limit.</li><li>It never waits for rows that another worker has locked, and skips them: <code>FOR UPDATE SKIP LOCKED</code>.</li></ul><p>There is only one connection here, so the locks can't be tested. The check only looks for <code>SKIP LOCKED</code> in the code.</p>`,
    he: `<p>תקן את <code>claim_jobs(p_worker, p_limit)</code> בקובץ <code>claim.sql</code>. השאר את השם, את הארגומנטים ואת <code>RETURNS SETOF jobs</code>. קריאה אחת:</p><ul><li><b>אילו עבודות מוכנות:</b> בסטטוס <code>queued</code> עם <code>run_at</code> שלא בעתיד, או בסטטוס <code>running</code> עם <code>lease_until</code> שעבר. רק אם <code>attempts &lt; max_attempts</code>.</li><li><b>לוקחת</b> עד <code>p_limit</code> עבודות מוכנות: קודם ה-<code>priority</code> הגבוה, אחר כך ה-<code>run_at</code> הישן, ואז ה-<code>id</code> הנמוך.</li><li>עבודה שנלקחה מקבלת <code>status</code> של <code>running</code>, את ה-<code>worker</code>, עוד 1 ב-<code>attempts</code>, ו-<code>lease_until</code> של 5 דקות מעכשיו.</li><li><b>מחזירה</b> את השורות שהיא לקחה בקריאה הזאת, אחרי העדכון, באותו סדר. לא שורות אחרות.</li><li><b>מוותרת:</b> כל עבודה בסטטוס <code>running</code> שה-lease שלה עבר ולא נשארו לה ניסיונות הופכת ל-<code>dead</code>, עם <code>worker</code> ו-<code>lease_until</code> שהם NULL. היא לא מוחזרת ולא נספרת במגבלה.</li><li>היא אף פעם לא מחכה לשורות ש-worker אחר נעל, אלא מדלגת עליהן: <code>FOR UPDATE SKIP LOCKED</code>.</li></ul><p>יש כאן רק חיבור אחד, ולכן אי אפשר לבדוק את הנעילות עצמן. הבדיקה רק מחפשת <code>SKIP LOCKED</code> בקוד.</p>`
  },
  setup: JOBS + `INSERT INTO jobs VALUES
  (1, 1, 'queued',  now() - interval '10 minutes', 0, 3, NULL, NULL),
  (2, 5, 'queued',  now() - interval '5 minutes',  0, 3, NULL, NULL),
  (3, 5, 'queued',  now() - interval '20 minutes', 1, 3, NULL, NULL),
  (4, 9, 'queued',  now() + interval '1 hour',     0, 3, NULL, NULL),
  (5, 9, 'running', now() - interval '1 hour',     1, 3, 'w1', now() + interval '2 minutes'),
  (6, 3, 'running', now() - interval '1 hour',     2, 3, 'w8', now() - interval '1 minute'),
  (7, 8, 'running', now() - interval '1 hour',     3, 3, 'w8', now() - interval '30 minutes'),
  (8, 9, 'done',    now() - interval '2 hours',    1, 3, 'w8', NULL);`,
  files: { "claim.sql": `CREATE FUNCTION claim_jobs(p_worker text, p_limit int) RETURNS SETOF jobs
LANGUAGE sql AS $$
  UPDATE jobs
  SET status = 'running', worker = p_worker, attempts = attempts + 1, lease_until = now() + interval '5 minutes'
  WHERE id IN (SELECT id FROM jobs WHERE status = 'queued' ORDER BY priority DESC, id LIMIT p_limit);

  SELECT * FROM jobs WHERE worker = p_worker AND status = 'running';
$$;
` },
  open: "claim.sql",
  preview: { cmd: "psql -f setup.sql -f claim.sql -c \"SELECT * FROM claim_jobs('w1', 2)\"", run: async (T) => { const r = await T.sql(["SELECT id, priority, status, attempts, worker FROM claim_jobs('w1', 2)", "SELECT id, priority, status, attempts, worker, lease_until FROM jobs ORDER BY id"]); return r.ok ? r.results.map((q, i) => ["-- the result of the call", "-- the table after it"][i] + "\n" + (q.error || q.out)).join("\n\n") : r.error; } },
  checks: [
    { t: { en: "claims the right jobs, and returns them in order", he: "לוקחת את העבודות הנכונות ומחזירה אותן לפי הסדר" }, run: async (T) => { const r = await T.rows("SELECT * FROM claim_jobs('w1', 2)"); same(T, r, "id status worker attempts", [[3, "running", "w1", 2], [2, "running", "w1", 1]], "claim_jobs('w1', 2)"); } },
    { t: { en: "the next call gets the next jobs, also those of a dead worker", he: "הקריאה הבאה מקבלת את העבודות הבאות, גם של worker שמת" }, run: async (T) => { const r = await T.rows(["SELECT * FROM claim_jobs('w1', 2)", "SELECT * FROM claim_jobs('w1', 5)", "SELECT * FROM claim_jobs('w2', 5)"]); same(T, r[1], "id status worker attempts", [[6, "running", "w1", 3], [1, "running", "w1", 1]], "the second call"); T.eq(r[2].map(x => x.id), [], "ids of a third call, when nothing is ready"); } },
    { t: { en: "the lease is 5 minutes, and other jobs don't change", he: "ה-lease הוא 5 דקות, ועבודות אחרות לא משתנות" }, run: async (T) => {
      const r = await T.rows(["SELECT * FROM claim_jobs('w1', 1)", "SELECT id, status, worker, attempts, round(extract(epoch FROM lease_until - now()) / 60)::int AS lease_min FROM jobs WHERE id <> 7 ORDER BY id"]);
      same(T, r[1], "id status worker attempts lease_min", [[1, "queued", null, 0, null], [2, "queued", null, 0, null], [3, "running", "w1", 2, 5], [4, "queued", null, 0, null], [5, "running", "w1", 1, 2], [6, "running", "w8", 2, -1], [8, "done", "w8", 1, null]], "the table after claim_jobs('w1', 1)");
    } },
    { t: { en: "a job with no attempts left becomes dead", he: "עבודה בלי ניסיונות שנשארו הופכת ל-dead" }, run: async (T) => { for (const n of [1, 0]) { const r = await T.rows([`SELECT * FROM claim_jobs('w1', ${n})`, "SELECT id, status, worker, attempts, lease_until FROM jobs WHERE id = 7"]); same(T, r[1], "id status worker attempts lease_until", [[7, "dead", null, 3, null]], `job 7 after claim_jobs('w1', ${n})`); T.eq(r[0].length, n, "jobs returned"); } } },
    { t: { en: "ties go by run_at and then by id", he: "תיקו נשבר לפי run_at ואז לפי id" }, run: async (T) => { const r = await T.rows("SELECT * FROM claim_jobs('x', 10)", { before: JOBS + "INSERT INTO jobs SELECT i, i % 2, 'queued', '2026-05-01 10:00+00'::timestamptz - (i % 3) * interval '1 hour', 0, 1 + i % 2 FROM generate_series(12, 1, -1) AS i; INSERT INTO jobs VALUES (20, 7, 'running', '2026-05-01', 1, 1, 'z', '2026-05-01');" }); T.eq(r.map(x => x.id), [5, 11, 1, 7, 3, 9, 2, 8, 4, 10], "ids of claim_jobs('x', 10)"); } },
    { t: { en: "skips rows that another worker has locked", he: "מדלגת על שורות ש-worker אחר נעל" }, run: async (T) => T.ok(/for\s+(no\s+key\s+)?update(\s+of\s+\w+)?\s+skip\s+locked/i.test(T.code("claim.sql")), "no FOR UPDATE SKIP LOCKED in claim.sql: two workers can take the same job, or wait for each other") }
  ],
  solution: { "claim.sql": `CREATE FUNCTION claim_jobs(p_worker text, p_limit int) RETURNS SETOF jobs
LANGUAGE sql AS $$
  WITH expired AS (
    SELECT id
    FROM jobs
    WHERE status = 'running' AND lease_until < now() AND attempts >= max_attempts
    FOR UPDATE SKIP LOCKED
  ), given_up AS (
    UPDATE jobs AS j
    SET status = 'dead', worker = NULL, lease_until = NULL
    FROM expired AS e
    WHERE j.id = e.id
  ), ready AS (
    SELECT id
    FROM jobs
    WHERE attempts < max_attempts
      AND ((status = 'queued' AND run_at <= now()) OR (status = 'running' AND lease_until < now()))
    ORDER BY priority DESC, run_at, id
    LIMIT p_limit
    FOR UPDATE SKIP LOCKED
  ), claimed AS (
    UPDATE jobs AS j
    SET status = 'running', worker = p_worker, attempts = j.attempts + 1, lease_until = now() + interval '5 minutes'
    FROM ready AS r
    WHERE j.id = r.id
    RETURNING j.*
  )
  SELECT * FROM claimed ORDER BY priority DESC, run_at, id;
$$;
` },
  hints: [
    { en: `Three steps in one <code>WITH</code>: pick and lock the ready ids, update them with <code>RETURNING j.*</code>, and sort the result in the last <code>SELECT</code>.`, he: `שלושה שלבים ב-<code>WITH</code> אחד: בחר ונעל את ה-id-ים המוכנים, עדכן אותם עם <code>RETURNING j.*</code>, ומיין את התוצאה ב-<code>SELECT</code> האחרון.` },
    { en: `"Ready" is <code>attempts &lt; max_attempts AND ((queued and due) OR (running and expired))</code>. Mind the brackets around the <code>OR</code>.`, he: `התנאי "מוכנה" הוא <code>attempts &lt; max_attempts AND ((queued and due) OR (running and expired))</code>. שים לב לסוגריים סביב ה-<code>OR</code>.` },
    { en: `The dead jobs are another writing CTE, next to the first. It touches only jobs with <code>attempts &gt;= max_attempts</code>, so the two never change the same row, and it doesn't care about the limit.`, he: `העבודות המתות הן עוד CTE שכותב, ליד הראשון. הוא נוגע רק בעבודות עם <code>attempts &gt;= max_attempts</code>, ולכן השניים אף פעם לא משנים את אותה שורה, והמגבלה לא משפיעה עליו.` }
  ],
  lessons: ["db-transactions", "sql-ctes-advanced"],
  after: {
    en: `<ul><li>A lease means a job can run <b>twice</b>: a slow worker may still be busy when the lease ends. The work must be idempotent, long jobs must extend their lease, and "done" must check <code>worker</code> and <code>attempts</code>, so a late worker can't finish somebody else's job.</li><li>Keep the claim in its own short transaction. A transaction that stays open during the work holds back <code>VACUUM</code> for the whole database, and the queue table fills with dead rows.</li><li>Index it with a partial index, for example <code>(priority DESC, run_at, id) WHERE status = 'queued'</code>. The <code>OR</code> in this query makes that harder. Many systems return expired jobs to <code>queued</code> in a separate job, and claim only from there.</li><li><code>SKIP LOCKED</code> gives an inconsistent view of the table on purpose. It is right for queues, and wrong for reports and balances.</li></ul>`,
    he: `<ul><li>המשמעות של lease היא שעבודה יכולה לרוץ <b>פעמיים</b>: worker איטי אולי עדיין עסוק כשה-lease נגמר. העבודה חייבת להיות אידמפוטנטית, עבודה ארוכה חייבת להאריך את ה-lease, והסימון כ-done חייב לבדוק את <code>worker</code> ואת <code>attempts</code>, כדי ש-worker שמאחר לא יסיים עבודה של מישהו אחר.</li><li>השאר את הלקיחה ב-transaction קצר משלה. אם ה-transaction נשאר פתוח בזמן העבודה, הוא מעכב את ה-<code>VACUUM</code> בכל ה-database, וטבלת התור מתמלאת בשורות מתות.</li><li>צור אינדקס חלקי, למשל <code>(priority DESC, run_at, id) WHERE status = 'queued'</code>. ה-<code>OR</code> שבשאילתה הזאת מקשה על כך. מערכות רבות מחזירות עבודות שפג להן ה-lease ל-<code>queued</code> בתהליך נפרד, ולוקחות רק משם.</li><li>התוספת <code>SKIP LOCKED</code> נותנת בכוונה תמונה לא עקבית של הטבלה. היא נכונה לתורים, ושגויה לדוחות וליתרות.</li></ul>`
  }
}
);
}
