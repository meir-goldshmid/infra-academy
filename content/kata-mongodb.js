/* Dojo katas: MongoDB. Run by a mongosh look-alike in the browser (not the real server). Format: CONTENT_SCHEMA.md, "Katas". */
window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };
INFRA.katas = INFRA.katas || [];
INFRA.katas.push(
{
  id: "mg-find-servers", track: "mongodb", level: 1, kind: "write", minutes: 12,
  title: { en: "Find the servers: filter, projection, sort, limit", he: "למצוא את השרתים: סינון, projection, מיון ו-limit" },
  why: { en: "Most of your work with MongoDB is one line in the shell while somebody waits. Ask for exactly the right documents and only the fields you need.", he: "רוב העבודה שלך עם MongoDB היא שורה אחת ב-shell בזמן שמישהו מחכה. בקש בדיוק את המסמכים הנכונים, ורק את השדות שאתה צריך." },
  learn: {
    en: `<p><code>find(filter, projection)</code> takes two objects. All the conditions in the filter must hold:</p>
<pre>db.pods.find(
  { node: "n1", phase: { $in: ["Pending", "Failed"] }, restarts: { $gt: 3 } },
  { name: 1, restarts: 1, _id: 0 }
).sort({ restarts: -1, name: 1 }).limit(5)</pre>
<ul><li>Comparison: <code>$gt</code>, <code>$gte</code>, <code>$lt</code>, <code>$lte</code>, <code>$ne</code>, <code>$in</code>.</li><li>Projection: <code>1</code> keeps a field. <code>_id</code> comes along unless you write <code>_id: 0</code>.</li><li>Sort: <code>1</code> is up, <code>-1</code> is down. The second field decides between equal values.</li><li>An inner field is written with a dot and in quotes: <code>"limits.cpu"</code>. It works in the filter, in the projection and in the sort.</li><li>If a field is an array, <code>{ labels: "web" }</code> matches when the array contains <code>"web"</code>.</li><li><code>{ field: null }</code> matches both a field that is <code>null</code> and a field that doesn't exist.</li></ul>`,
    he: `<p>המתודה <code>find(filter, projection)</code> מקבלת שני אובייקטים. כל התנאים בסינון חייבים להתקיים:</p>
<pre>db.pods.find(
  { node: "n1", phase: { $in: ["Pending", "Failed"] }, restarts: { $gt: 3 } },
  { name: 1, restarts: 1, _id: 0 }
).sort({ restarts: -1, name: 1 }).limit(5)</pre>
<ul><li>השוואה: <code>$gt</code>, <code>$gte</code>, <code>$lt</code>, <code>$lte</code>, <code>$ne</code>, <code>$in</code>.</li><li>ב-projection הערך <code>1</code> משאיר שדה. השדה <code>_id</code> מצטרף תמיד, אלא אם כותבים <code>_id: 0</code>.</li><li>במיון <code>1</code> הוא מהקטן לגדול ו-<code>-1</code> מהגדול לקטן. השדה השני מכריע בין ערכים שווים.</li><li>שדה פנימי כותבים עם נקודה ובמירכאות: <code>"limits.cpu"</code>. זה עובד בסינון, ב-projection ובמיון.</li><li>אם השדה הוא מערך, הסינון <code>{ labels: "web" }</code> מתאים כשהמערך מכיל את <code>"web"</code>.</li><li>הסינון <code>{ field: null }</code> מתאים גם לשדה שערכו <code>null</code> וגם לשדה שלא קיים.</li></ul>`
  },
  task: {
    en: `<p>Look at the documents in the setup tab. Write one query in each file. The last expression of the file must be the query itself.</p><ul><li><code>busy.js</code>: servers with <code>env</code> <code>prod</code> or <code>staging</code>, state <code>running</code> and <code>cpu</code> of 80 or more. Return only <code>name</code>, <code>env</code> and <code>cpu</code>. The highest <code>cpu</code> first, and equal values by <code>name</code>.</li><li><code>orphans.js</code>: servers that have the tag <code>public</code> and have no owner (the field is <code>null</code> or missing). Return only <code>name</code> and <code>agent.version</code>, with the version still inside <code>agent</code>. The three that were seen longest ago, by <code>lastSeen</code>, oldest first.</li></ul>`,
    he: `<p>הסתכל על המסמכים בלשונית ה-setup. כתוב שאילתה אחת בכל קובץ. הביטוי האחרון בקובץ חייב להיות השאילתה עצמה.</p><ul><li>הקובץ <code>busy.js</code>: שרתים שה-<code>env</code> שלהם הוא <code>prod</code> או <code>staging</code>, במצב <code>running</code> ועם <code>cpu</code> של 80 ומעלה. החזר רק את <code>name</code>, <code>env</code> ו-<code>cpu</code>. ה-<code>cpu</code> הגבוה ביותר קודם, וערכים שווים לפי <code>name</code>.</li><li>הקובץ <code>orphans.js</code>: שרתים עם התגית <code>public</code> ובלי בעלים (השדה <code>owner</code> הוא <code>null</code> או חסר). החזר רק את <code>name</code> ואת <code>agent.version</code>, כשהגרסה נשארת בתוך <code>agent</code>. השלושה שלא נראו הכי הרבה זמן, לפי <code>lastSeen</code>, הישן ביותר קודם.</li></ul>`
  },
  setup: `db.servers.insertMany([
  { name: "web-1", env: "prod", state: "running", cpu: 91, tags: ["web", "public"], owner: "dana", agent: { version: "2.4", os: "linux" }, lastSeen: ISODate("2026-01-10") },
  { name: "web-2", env: "prod", state: "running", cpu: 80, tags: ["web", "public"], agent: { version: "2.1", os: "linux" }, lastSeen: ISODate("2026-01-04") },
  { name: "api-1", env: "staging", state: "running", cpu: 91, tags: ["api"], owner: null, agent: { version: "2.4", os: "linux" }, lastSeen: ISODate("2026-01-02") },
  { name: "api-2", env: "staging", state: "stopped", cpu: 95, tags: ["api", "public"], owner: null, agent: { version: "1.9", os: "linux" }, lastSeen: ISODate("2025-11-20") },
  { name: "db-1", env: "prod", state: "running", cpu: 79, tags: ["db"], owner: "avi", agent: { version: "2.4", os: "linux" }, lastSeen: ISODate("2026-01-10") },
  { name: "ci-1", env: "dev", state: "running", cpu: 99, tags: ["ci", "public"], agent: { version: "2.0", os: "windows" }, lastSeen: ISODate("2025-12-30") },
  { name: "old-1", env: "dev", state: "running", cpu: 3, tags: ["public"], owner: null, agent: { version: "1.2", os: "windows" }, lastSeen: ISODate("2026-01-08") }
])
`,
  files: {
    "busy.js": `db.servers.find({ env: "prod" })
`,
    "orphans.js": `db.servers.find({ tags: "public" })
`
  },
  // helpers for the checks of all the katas in this file
  lib: {
    // the documents that the last expression of a file gives
    async last(T, file, o) {
      const v = await T.value(`const v = eval(files[${JSON.stringify(file)}]); return v && v.toArray ? v.toArray() : v === undefined ? null : v;`, o);
      if (!Array.isArray(v)) T.fail(`the last expression of ${file} must be a query that gives documents, but it gives ${JSON.stringify(v)}`);
      return v;
    },
    // a script that calls the functions that a file declares, as M.name
    async call(T, file, names, body, o) {
      return T.value(`const M = eval(${JSON.stringify(T.src(file) + `\n;({ ${names} })`)});\n${body}`, Object.assign({ files: {} }, o));
    },
    servers: `db.servers.insertMany([
      { name: "b", env: "staging", state: "running", cpu: 85, tags: [], owner: "x", agent: { version: "3" }, lastSeen: ISODate("2026-02-01") },
      { name: "a", env: "staging", state: "running", cpu: 85, tags: ["public"], agent: { version: "4" }, lastSeen: ISODate("2026-02-03") },
      { name: "c", env: "prod", state: "failed", cpu: 100, tags: ["public"], owner: "", agent: { version: "5" }, lastSeen: ISODate("2026-01-01") },
      { name: "d", env: "test", state: "running", cpu: 100, tags: ["not-public"], agent: { version: "6" }, lastSeen: ISODate("2026-01-01") },
      { name: "e", env: "prod", state: "running", cpu: 86, tags: ["x", "public"], owner: null, agent: { version: "7" }, lastSeen: ISODate("2026-02-02") }])`
  },
  checks: [
    { t: { en: "<code>busy.js</code> finds the right servers, in order", he: "הקובץ <code>busy.js</code> מוצא את השרתים הנכונים, לפי הסדר" }, run: async (T) => { const L = INFRA.katas.find(k => k.id === "mg-find-servers").lib; T.eq((await L.last(T, "busy.js")).map(d => d.name), ["api-1", "web-1", "web-2"], "names"); T.eq((await L.last(T, "busy.js", { before: L.servers })).map(d => d.name), ["e", "a", "b"], "names, with other data"); } },
    { t: { en: "<code>busy.js</code> returns only three fields", he: "הקובץ <code>busy.js</code> מחזיר רק שלושה שדות" }, run: async (T) => { const L = INFRA.katas.find(k => k.id === "mg-find-servers").lib; T.eq((await L.last(T, "busy.js"))[0], { name: "api-1", env: "staging", cpu: 91 }, "the first document"); } },
    { t: { en: "<code>orphans.js</code> finds the three oldest without an owner", he: "הקובץ <code>orphans.js</code> מוצא את שלושת הישנים ביותר בלי בעלים" }, run: async (T) => { const L = INFRA.katas.find(k => k.id === "mg-find-servers").lib; T.eq((await L.last(T, "orphans.js")).map(d => d.name), ["api-2", "ci-1", "web-2"], "names"); T.eq((await L.last(T, "orphans.js", { before: L.servers })).map(d => d.name), ["e", "a"], 'names, with other data (an owner that is an empty string "" is not null)'); } },
    { t: { en: "<code>orphans.js</code> returns only the name and the agent version", he: "הקובץ <code>orphans.js</code> מחזיר רק את השם ואת גרסת ה-agent" }, run: async (T) => { const L = INFRA.katas.find(k => k.id === "mg-find-servers").lib; T.eq((await L.last(T, "orphans.js"))[0], { name: "api-2", agent: { version: "1.9" } }, "the first document"); } }
  ],
  solution: {
    "busy.js": `db.servers.find(
  { env: { $in: ["prod", "staging"] }, state: "running", cpu: { $gte: 80 } },
  { name: 1, env: 1, cpu: 1, _id: 0 }
).sort({ cpu: -1, name: 1 })
`,
    "orphans.js": `db.servers.find(
  { tags: "public", owner: null },
  { name: 1, "agent.version": 1, _id: 0 }
).sort({ lastSeen: 1 }).limit(3)
`
  },
  hints: [
    { en: `For two possible values of one field use <code>$in</code>. For "80 or more" use <code>$gte</code>.`, he: `לשני ערכים אפשריים של אותו שדה השתמש ב-<code>$in</code>. בשביל "80 ומעלה" השתמש ב-<code>$gte</code>.` },
    { en: `<code>{ owner: null }</code> already covers a missing field. In the projection, write the inner field in quotes: <code>"agent.version": 1</code>.`, he: `הסינון <code>{ owner: null }</code> כבר מכסה שדה חסר. ב-projection כתוב את השדה הפנימי במירכאות: <code>"agent.version": 1</code>.` },
    { en: `End with <code>.sort({ cpu: -1, name: 1 })</code> in the first file, and with <code>.sort({ lastSeen: 1 }).limit(3)</code> in the second.`, he: `סיים עם <code>.sort({ cpu: -1, name: 1 })</code> בקובץ הראשון, ועם <code>.sort({ lastSeen: 1 }).limit(3)</code> בשני.` }
  ],
  lessons: ["db-mongodb"],
  after: {
    en: `<ul><li>Without <code>sort</code> the order isn't promised. It often looks like the insert order, until an index or a shard changes it.</li><li><code>limit</code> without a sort on a unique field can give other documents each time when values are equal. For paging, add <code>_id</code> as the last sort field.</li><li>A server that runs a big sort without an index holds the documents in memory. The limit for one stage is 100 MB. After that it writes to disk or fails, depending on <code>allowDiskUse</code>.</li><li>To tell a missing field from <code>null</code>, use <code>{ owner: { $exists: false } }</code> or <code>{ owner: { $type: "null" } }</code>.</li></ul>`,
    he: `<ul><li>בלי <code>sort</code> אין הבטחה לגבי הסדר. הרבה פעמים זה נראה כמו סדר ההכנסה, עד שאינדקס או shard משנים אותו.</li><li>המתודה <code>limit</code> בלי מיון על שדה ייחודי יכולה להחזיר בכל פעם מסמכים אחרים כשיש ערכים שווים. בשביל paging הוסף את <code>_id</code> בתור שדה המיון האחרון.</li><li>שרת שממיין הרבה מסמכים בלי אינדקס מחזיק אותם בזיכרון. המגבלה לשלב אחד היא 100 MB. מעבר לזה הוא כותב לדיסק או נכשל, לפי <code>allowDiskUse</code>.</li><li>כדי להבדיל בין שדה חסר לבין <code>null</code>, השתמש ב-<code>{ owner: { $exists: false } }</code> או ב-<code>{ owner: { $type: "null" } }</code>.</li></ul>`
  }
},
{
  id: "mg-update-operators", track: "mongodb", level: 1, kind: "refactor", minutes: 15,
  title: { en: "Stop losing updates: operators instead of read and replace", he: "להפסיק לאבד עדכונים: אופרטורים במקום לקרוא ולהחליף" },
  why: { en: "Read a document, change it in code, write it back. It works on your laptop. With two web servers, one of them erases what the other just wrote.", he: "לקרוא מסמך, לשנות אותו בקוד ולכתוב בחזרה. על הלפטופ שלך זה עובד. עם שני שרתי web, אחד מהם מוחק את מה שהשני בדיוק כתב." },
  learn: {
    en: `<p>An update with operators is sent to the server as an instruction. The server changes one document <b>atomically</b>, so two updates never mix:</p>
<pre>db.jobs.updateOne(
  { _id: "backup" },
  {
    $inc: { runs: 1 },                         // add to a number; a missing field starts from 0
    $set: { lastRun: new Date() },             // write a value
    $addToSet: { hosts: "n1" },                // add to an array, only if it isn't there
    $push: { log: { $each: ["ok"], $slice: -100 } }   // add, and keep only the last 100
  }
)</pre>
<p><b>Upsert.</b> With <code>{ upsert: true }</code> as the third argument, a document that doesn't exist is created from the filter and the operators. <code>$setOnInsert</code> writes its fields only in that case.</p>
<p><b>The answer</b> tells you what happened: <code>matchedCount</code> is how many documents fit the filter, and <code>modifiedCount</code> is how many really changed.</p>`,
    he: `<p>עדכון עם אופרטורים נשלח לשרת בתור הוראה. השרת משנה מסמך אחד באופן <b>אטומי</b>, ולכן שני עדכונים אף פעם לא מתערבבים:</p>
<pre>db.jobs.updateOne(
  { _id: "backup" },
  {
    $inc: { runs: 1 },                         // add to a number; a missing field starts from 0
    $set: { lastRun: new Date() },             // write a value
    $addToSet: { hosts: "n1" },                // add to an array, only if it isn't there
    $push: { log: { $each: ["ok"], $slice: -100 } }   // add, and keep only the last 100
  }
)</pre>
<p><b>האפשרות upsert.</b> עם <code>{ upsert: true }</code> בארגומנט השלישי, מסמך שלא קיים נוצר מהסינון ומהאופרטורים. האופרטור <code>$setOnInsert</code> כותב את השדות שלו רק במקרה הזה.</p>
<p><b>התשובה</b> אומרת לך מה קרה: השדה <code>matchedCount</code> הוא כמה מסמכים התאימו לסינון, והשדה <code>modifiedCount</code> הוא כמה מהם באמת השתנו.</p>`
  },
  task: {
    en: `<p>Rewrite the two functions in <code>pages.js</code>, so that each one sends a single update and doesn't read first. A page looks like this: <code>{ _id: slug, views, lastView, createdAt, visitors, notes }</code>.</p><ul><li><code>recordView(slug, user, at)</code>: adds 1 to <code>views</code>, sets <code>lastView</code> to <code>at</code>, and adds the user to <code>visitors</code> once. If the page doesn't exist, it is created, with <code>createdAt</code> set to <code>at</code>. An existing page keeps its <code>createdAt</code>.</li><li><code>addNote(slug, text, at)</code>: adds <code>{ text, at }</code> to the end of <code>notes</code>, and keeps only the last 3 notes. It returns <code>true</code>, or <code>false</code> when there is no such page. It never creates a page.</li></ul><p>In the checks, another web server writes to the page right after any read that you make.</p>`,
    he: `<p>כתוב מחדש את שתי הפונקציות ב-<code>pages.js</code>, כך שכל אחת שולחת עדכון אחד ולא קוראת לפני כן. דף נראה כך: <code>{ _id: slug, views, lastView, createdAt, visitors, notes }</code>.</p><ul><li>הפונקציה <code>recordView(slug, user, at)</code>: מוסיפה 1 ל-<code>views</code>, קובעת את <code>lastView</code> ל-<code>at</code>, ומוסיפה את המשתמש ל-<code>visitors</code> פעם אחת בלבד. אם הדף לא קיים היא יוצרת אותו, עם <code>createdAt</code> שערכו <code>at</code>. דף קיים שומר על ה-<code>createdAt</code> שלו.</li><li>הפונקציה <code>addNote(slug, text, at)</code>: מוסיפה את <code>{ text, at }</code> לסוף של <code>notes</code>, ומשאירה רק את 3 ההערות האחרונות. היא מחזירה <code>true</code>, או <code>false</code> כשאין דף כזה. היא אף פעם לא יוצרת דף.</li></ul><p>בבדיקות, שרת web אחר כותב לדף מיד אחרי כל קריאה שאתה עושה.</p>`
  },
  setup: `db.pages.insertOne({ _id: "home", views: 10, lastView: ISODate("2026-01-01"), createdAt: ISODate("2025-06-01"), visitors: ["avi"], notes: [] })
`,
  files: { "pages.js": `function recordView(slug, user, at) {
  const page = db.pages.findOne({ _id: slug }) || { _id: slug, views: 0, createdAt: at, visitors: [] };
  page.views++;
  page.lastView = at;
  if (!page.visitors.includes(user)) page.visitors.push(user);
  db.pages.replaceOne({ _id: slug }, page, { upsert: true });
}

function addNote(slug, text, at) {
  const page = db.pages.findOne({ _id: slug });
  if (!page) return false;
  page.notes = [...(page.notes || []), { text, at }].slice(-3);
  db.pages.replaceOne({ _id: slug }, page);
  return true;
}

// try it
recordView("home", "dana", ISODate("2026-01-05"));
recordView("pricing", "dana", ISODate("2026-01-05"));
addNote("home", "new banner", ISODate("2026-01-06"));
db.pages.find()
` },
  lib: {
    // another server adds a view, a visitor and a note right after every read
    race: `db.pages.deleteMany({});
const D = (d) => ISODate("2026-02-0" + d), write = db.pages.updateOne.bind(db.pages); let reads = 0;
for (const m of ["findOne", "find", "aggregate", "countDocuments", "distinct"]) { const f = db.pages[m].bind(db.pages); db.pages[m] = (...a) => { const r = f(...a); if (r && r.toArray) r.toArray(); reads++; write({ _id: "p" }, { $inc: { views: 1 }, $addToSet: { visitors: "other" }, $push: { notes: { text: "other", at: D(9) } } }); return r; }; }
const all = () => db.pages.docs.slice();\n`
  },
  checks: [
    { t: { en: "<code>recordView</code> updates a page", he: "הפונקציה <code>recordView</code> מעדכנת דף" }, run: async (T) => { const L = (i) => INFRA.katas.find(k => k.id === i).lib; const v = await L("mg-find-servers").call(T, "pages.js", "recordView", `db.pages.deleteMany({}); db.pages.insertOne({ _id: "p", views: 4, lastView: ISODate("2026-01-01"), createdAt: ISODate("2025-01-01"), visitors: ["a"] }); M.recordView("p", "b", ISODate("2026-02-01")); M.recordView("p", "a", ISODate("2026-02-02")); return db.pages.find().toArray();`); T.eq(v, [{ _id: "p", views: 6, lastView: "2026-02-02T00:00:00.000Z", createdAt: "2025-01-01T00:00:00.000Z", visitors: ["a", "b"] }], "the page after two views"); } },
    { t: { en: "<code>recordView</code> creates a missing page once", he: "הפונקציה <code>recordView</code> יוצרת דף חסר פעם אחת" }, run: async (T) => { const L = (i) => INFRA.katas.find(k => k.id === i).lib; const v = await L("mg-find-servers").call(T, "pages.js", "recordView", `db.pages.deleteMany({}); M.recordView("new", "a", ISODate("2026-02-01")); M.recordView("new", "b", ISODate("2026-02-02")); return db.pages.find().toArray();`); T.eq(v, [{ _id: "new", views: 2, lastView: "2026-02-02T00:00:00.000Z", createdAt: "2026-02-01T00:00:00.000Z", visitors: ["a", "b"] }], "the new page after two views"); } },
    { t: { en: "<code>recordView</code> doesn't lose what another server writes", he: "הפונקציה <code>recordView</code> לא מאבדת את מה ששרת אחר כותב" }, run: async (T) => { const L = (i) => INFRA.katas.find(k => k.id === i).lib; const v = await L("mg-find-servers").call(T, "pages.js", "recordView", L("mg-update-operators").race + `db.pages.insertOne({ _id: "p", views: 100, createdAt: D(1), visitors: [], notes: [] }); reads = 0; M.recordView("p", "me", D(2)); return { reads, views: all()[0].views };`); T.eq(v.views, 101 + v.reads, `views, after your view and ${v.reads} view(s) that another server wrote between your read and your write`); } },
    { t: { en: "<code>addNote</code> keeps the last 3 notes", he: "הפונקציה <code>addNote</code> משאירה את 3 ההערות האחרונות" }, run: async (T) => { const L = (i) => INFRA.katas.find(k => k.id === i).lib; const v = await L("mg-find-servers").call(T, "pages.js", "addNote", `db.pages.deleteMany({}); db.pages.insertOne({ _id: "p", views: 1 }); const r = ["a", "b", "c", "d"].map((t, i) => M.addNote("p", t, ISODate("2026-02-0" + (i + 1)))); return { r, doc: db.pages.findOne() };`); T.eq(v.r, [true, true, true, true], "the return values"); T.eq(v.doc, { _id: "p", views: 1, notes: [{ text: "b", at: "2026-02-02T00:00:00.000Z" }, { text: "c", at: "2026-02-03T00:00:00.000Z" }, { text: "d", at: "2026-02-04T00:00:00.000Z" }] }, "the page after four notes"); } },
    { t: { en: "<code>addNote</code> returns false for a missing page and creates nothing", he: "הפונקציה <code>addNote</code> מחזירה false על דף חסר ולא יוצרת כלום" }, run: async (T) => { const L = (i) => INFRA.katas.find(k => k.id === i).lib; const v = await L("mg-find-servers").call(T, "pages.js", "addNote", `db.pages.deleteMany({}); return [M.addNote("ghost", "x", ISODate("2026-02-01")), db.pages.countDocuments()];`); T.eq(v, [false, 0], "[return value, number of pages]"); } },
    { t: { en: "<code>addNote</code> doesn't lose what another server writes", he: "הפונקציה <code>addNote</code> לא מאבדת את מה ששרת אחר כותב" }, run: async (T) => { const L = (i) => INFRA.katas.find(k => k.id === i).lib; const v = await L("mg-find-servers").call(T, "pages.js", "addNote", L("mg-update-operators").race + `db.pages.insertOne({ _id: "p", views: 100, visitors: [], notes: [] }); reads = 0; M.addNote("p", "mine", D(2)); return { reads, page: all()[0] };`); T.eq(v.page.views, 100 + v.reads, "views, that another server changed while addNote ran"); T.ok(v.page.notes.some(n => n.text === "mine"), "the new note is missing: " + JSON.stringify(v.page.notes)); T.ok(!v.reads || v.page.notes.some(n => n.text === "other"), "the note that another server added is lost"); } }
  ],
  solution: { "pages.js": `function recordView(slug, user, at) {
  db.pages.updateOne(
    { _id: slug },
    {
      $inc: { views: 1 },
      $set: { lastView: at },
      $addToSet: { visitors: user },
      $setOnInsert: { createdAt: at }
    },
    { upsert: true }
  );
}

function addNote(slug, text, at) {
  const result = db.pages.updateOne(
    { _id: slug },
    { $push: { notes: { $each: [{ text, at }], $slice: -3 } } }
  );
  return result.matchedCount === 1;
}

// try it
recordView("home", "dana", ISODate("2026-01-05"));
recordView("pricing", "dana", ISODate("2026-01-05"));
addNote("home", "new banner", ISODate("2026-01-06"));
db.pages.find()
` },
  hints: [
    { en: `Every line of the old code has an operator: <code>views++</code> is <code>$inc</code>, <code>lastView =</code> is <code>$set</code>, and "push if it isn't there" is <code>$addToSet</code>.`, he: `לכל שורה בקוד הישן יש אופרטור: <code>views++</code> הוא <code>$inc</code>, ההשמה <code>lastView =</code> היא <code>$set</code>, ו"הוסף אם לא קיים" הוא <code>$addToSet</code>.` },
    { en: `The page that doesn't exist: <code>{ upsert: true }</code> as the third argument, and <code>$setOnInsert: { createdAt: at }</code>.`, he: `בשביל דף שלא קיים: <code>{ upsert: true }</code> בארגומנט השלישי, ו-<code>$setOnInsert: { createdAt: at }</code>.` },
    { en: `For the notes: <code>$push: { notes: { $each: [{ text, at }], $slice: -3 } }</code>. Return <code>result.matchedCount === 1</code>.`, he: `בשביל ההערות: <code>$push: { notes: { $each: [{ text, at }], $slice: -3 } }</code>. החזר את <code>result.matchedCount === 1</code>.` }
  ],
  lessons: ["db-mongodb", "atomics-optimistic-concurrency"],
  after: {
    en: `<ul><li>If you really must compute in code, use optimistic locking: keep a <code>version</code> field, put the version you read in the filter, <code>$inc</code> it, and try again when <code>matchedCount</code> is 0.</li><li>An array that only grows is a time bomb. A document can't be bigger than 16 MB, and every update of a big document gets slower. <code>visitors</code> here has no limit, so a real system would keep it in its own collection.</li><li>Upsert on a field without a unique index can create two documents when two calls run together. Here the filter is <code>_id</code>, which is always unique.</li><li>Drivers retry a write once after a network error (<code>retryWrites</code>, on by default). For single-document writes on a replica set the server recognizes the retry, so <code>$inc</code> doesn't count twice. A retry loop in your own code has no such protection.</li></ul>`,
    he: `<ul><li>אם אתה באמת חייב לחשב בקוד, השתמש ב-optimistic locking: החזק שדה <code>version</code>, שים בסינון את הגרסה שקראת, הגדל אותה עם <code>$inc</code>, ונסה שוב כש-<code>matchedCount</code> הוא 0.</li><li>מערך שרק גדל הוא פצצת זמן. מסמך לא יכול לעבור 16 MB, וכל עדכון של מסמך גדול נעשה איטי יותר. ל-<code>visitors</code> כאן אין מגבלה, ולכן מערכת אמיתית הייתה שומרת אותו ב-collection נפרד.</li><li>פעולת upsert על שדה בלי unique index יכולה ליצור שני מסמכים כששתי קריאות רצות ביחד. כאן הסינון הוא לפי <code>_id</code>, שתמיד ייחודי.</li><li>ה-driver-ים מנסים שוב כתיבה פעם אחת אחרי שגיאת רשת (<code>retryWrites</code>, פעיל כברירת מחדל). בכתיבה למסמך אחד ב-replica set השרת מזהה את הניסיון החוזר, ולכן <code>$inc</code> לא נספר פעמיים. ללולאת retry בקוד שלך אין הגנה כזאת.</li></ul>`
  }
},
{
  id: "mg-sales-report", track: "mongodb", level: 2, kind: "write", minutes: 20,
  title: { en: "A monthly report with an aggregation pipeline", he: "דוח חודשי עם aggregation pipeline" },
  why: { en: "The report job loads every order into memory and adds them up in code. The database can do it next to the data and send back four lines.", he: "ה-job של הדוח טוען את כל ההזמנות לזיכרון ומסכם אותן בקוד. מסד הנתונים יכול לעשות את זה ליד הנתונים ולהחזיר ארבע שורות." },
  learn: {
    en: `<p>A pipeline is a list of stages. Each stage gets the documents of the one before it:</p>
<pre>db.deploys.aggregate([
  { $match: { env: "prod" } },                        // filter, like find
  { $unwind: "$services" },                           // one document per item of the array
  { $group: {
      _id: "$services.team",                          // the key of the group
      deploys: { $sum: 1 },                           // count
      minutes: { $sum: { $multiply: ["$services.steps", 2] } },
      versions: { $addToSet: "$version" }             // the different values
  } },
  { $project: { _id: 0, team: "$_id", minutes: 1, versions: { $size: "$versions" } } },
  { $sort: { minutes: -1, team: 1 } }
])</pre>
<ul><li>A field is read with <code>$</code> in a string: <code>"$services.team"</code>.</li><li><code>$unwind</code> drops a document whose array is empty or missing. After it, one deploy with three services is <b>three</b> documents, so <code>{ $sum: 1 }</code> counts services and not deploys.</li><li><code>$ifNull: ["$team", "none"]</code> replaces a value that is <code>null</code> or missing.</li><li>For a month, use a half-open range: from the first day, up to and not including the first day of the next month.</li></ul>`,
    he: `<p>pipeline הוא רשימה של שלבים. כל שלב מקבל את המסמכים של השלב שלפניו:</p>
<pre>db.deploys.aggregate([
  { $match: { env: "prod" } },                        // filter, like find
  { $unwind: "$services" },                           // one document per item of the array
  { $group: {
      _id: "$services.team",                          // the key of the group
      deploys: { $sum: 1 },                           // count
      minutes: { $sum: { $multiply: ["$services.steps", 2] } },
      versions: { $addToSet: "$version" }             // the different values
  } },
  { $project: { _id: 0, team: "$_id", minutes: 1, versions: { $size: "$versions" } } },
  { $sort: { minutes: -1, team: 1 } }
])</pre>
<ul><li>קוראים שדה עם <code>$</code> בתוך מחרוזת: <code>"$services.team"</code>.</li><li>השלב <code>$unwind</code> משמיט מסמך שהמערך שלו ריק או חסר. אחריו, deploy אחד עם שלושה שירותים הוא <b>שלושה</b> מסמכים, ולכן <code>{ $sum: 1 }</code> סופר שירותים ולא deploy-ים.</li><li>הביטוי <code>$ifNull: ["$team", "none"]</code> מחליף ערך שהוא <code>null</code> או חסר.</li><li>בשביל חודש השתמש בטווח חצי פתוח: מהיום הראשון, ועד היום הראשון של החודש הבא, לא כולל.</li></ul>`
  },
  task: {
    en: `<p>In <code>query.js</code>, write one aggregation on <code>orders</code>. It reports the sales of January 2026 (UTC) per category:</p><ul><li>Only orders with <code>status: "paid"</code> whose <code>paidAt</code> is in January.</li><li>One document per category: <code>{ category, units, revenue, orders }</code>, without <code>_id</code>. <code>units</code> is the sum of <code>qty</code>, <code>revenue</code> is the sum of <code>qty * price</code> (in cents), and <code>orders</code> is the number of <b>different</b> orders that have an item of this category.</li><li>An item whose category is <code>null</code> or missing belongs to <code>"other"</code>.</li><li>The highest revenue first, and equal revenues by category.</li></ul><p>The aggregation must be the last expression of the file.</p>`,
    he: `<p>כתוב ב-<code>query.js</code> aggregation אחד על <code>orders</code>. הוא מדווח על המכירות של ינואר 2026 (לפי UTC) לכל קטגוריה:</p><ul><li>רק הזמנות עם <code>status: "paid"</code> שה-<code>paidAt</code> שלהן בינואר.</li><li>מסמך אחד לכל קטגוריה: <code>{ category, units, revenue, orders }</code>, בלי <code>_id</code>. השדה <code>units</code> הוא הסכום של <code>qty</code>, השדה <code>revenue</code> הוא הסכום של <code>qty * price</code> (בסנטים), והשדה <code>orders</code> הוא מספר ההזמנות ה<b>שונות</b> שיש בהן פריט מהקטגוריה הזאת.</li><li>פריט שהקטגוריה שלו היא <code>null</code> או חסרה שייך ל-<code>"other"</code>.</li><li>ההכנסה הגבוהה ביותר קודם, והכנסות שוות לפי הקטגוריה.</li></ul><p>ה-aggregation חייב להיות הביטוי האחרון בקובץ.</p>`
  },
  setup: `db.orders.insertMany([
  { _id: 1, status: "paid", paidAt: ISODate("2026-01-01T00:00:00Z"), items: [{ sku: "ssd", category: "storage", qty: 2, price: 5000 }, { sku: "hdd", category: "storage", qty: 1, price: 3000 }, { sku: "cat6", category: "cables", qty: 10, price: 200 }] },
  { _id: 2, status: "paid", paidAt: ISODate("2026-01-31T23:59:59.500Z"), items: [{ sku: "ssd", category: "storage", qty: 1, price: 5000 }, { sku: "sticker", qty: 4, price: 50 }] },
  { _id: 3, status: "paid", paidAt: ISODate("2026-02-01T00:00:00Z"), items: [{ sku: "ssd", category: "storage", qty: 9, price: 5000 }] },
  { _id: 4, status: "open", items: [{ sku: "nas", category: "storage", qty: 1, price: 90000 }] },
  { _id: 5, status: "paid", paidAt: ISODate("2026-01-15T10:00:00Z"), items: [] },
  { _id: 6, status: "paid", paidAt: ISODate("2026-01-20T10:00:00Z"), items: [{ sku: "fan", category: "cooling", qty: 1, price: 2000 }, { sku: "gift", category: null, qty: 1, price: 0 }] },
  { _id: 7, status: "refunded", paidAt: ISODate("2026-01-21T10:00:00Z"), items: [{ sku: "fan", category: "cooling", qty: 5, price: 2000 }] },
  { _id: 8, status: "paid", paidAt: ISODate("2025-01-10T10:00:00Z"), items: [{ sku: "fan", category: "cooling", qty: 7, price: 2000 }] }
])
`,
  files: { "query.js": `db.orders.aggregate([
  { $match: { status: "paid" } },
  { $unwind: "$items" },
  { $group: { _id: "$items.category", units: { $sum: "$items.qty" }, orders: { $sum: 1 } } }
])
` },
  lib: { other: `db.orders.insertMany([
    { _id: "a", status: "paid", paidAt: ISODate("2026-01-02"), items: [{ category: "x", qty: 1, price: 5 }, { category: "x", qty: 1, price: 5 }, { category: "other", qty: 1, price: 1 }] },
    { _id: "b", status: "paid", paidAt: ISODate("2026-01-03"), items: [{ category: "x", qty: 3, price: 10 }, { qty: 2, price: 2 }] },
    { _id: "c", status: "paid", paidAt: ISODate("2025-12-31T23:59:59.999Z"), items: [{ category: "y", qty: 3, price: 10 }] }])` },
  checks: [
    { t: { en: "Units and revenue of paid January orders", he: "יחידות והכנסות של הזמנות ינואר ששולמו" }, run: async (T) => { const r = await INFRA.katas.find(k => k.id === "mg-find-servers").lib.last(T, "query.js"); T.eq(Object.fromEntries(r.map(d => [d.category, [d.units, d.revenue]])), { storage: [4, 18000], cables: [10, 2000], cooling: [1, 2000], other: [5, 200] }, "[units, revenue] per category"); } },
    { t: { en: "<code>orders</code> counts an order once per category", he: "השדה <code>orders</code> סופר הזמנה פעם אחת לכל קטגוריה" }, run: async (T) => { const r = await INFRA.katas.find(k => k.id === "mg-find-servers").lib.last(T, "query.js"); T.eq(Object.fromEntries(r.map(d => [d.category, d.orders])), { storage: 2, cables: 1, cooling: 1, other: 2 }, "orders per category (order 1 has two storage items)"); } },
    { t: { en: "Sorted, and with exactly four fields", he: "ממוין, ובדיוק עם ארבעה שדות" }, run: async (T) => { const r = await INFRA.katas.find(k => k.id === "mg-find-servers").lib.last(T, "query.js"); T.eq(r.map(d => d.category), ["storage", "cables", "cooling", "other"], "the order of the categories"); T.eq(Object.keys(r[0]).sort(), ["category", "orders", "revenue", "units"], "the fields"); } },
    { t: { en: "The same query is right for other data", he: "אותה שאילתה נכונה גם על נתונים אחרים" }, run: async (T) => { const r = await INFRA.katas.find(k => k.id === "mg-find-servers").lib.last(T, "query.js", { before: INFRA.katas.find(k => k.id === "mg-sales-report").lib.other }); T.eq(r, [{ category: "x", units: 5, revenue: 40, orders: 2 }, { category: "other", units: 3, revenue: 5, orders: 2 }], 'the report (a real category "other" and items without a category are one group)'); } }
  ],
  solution: { "query.js": `db.orders.aggregate([
  { $match: { status: "paid", paidAt: { $gte: ISODate("2026-01-01"), $lt: ISODate("2026-02-01") } } },
  { $unwind: "$items" },
  { $group: {
      _id: { $ifNull: ["$items.category", "other"] },
      units: { $sum: "$items.qty" },
      revenue: { $sum: { $multiply: ["$items.qty", "$items.price"] } },
      orders: { $addToSet: "$_id" }
  } },
  { $project: { _id: 0, category: "$_id", units: 1, revenue: 1, orders: { $size: "$orders" } } },
  { $sort: { revenue: -1, category: 1 } }
])
` },
  hints: [
    { en: `Put the status and the dates in the first <code>$match</code>: <code>$gte</code> the first of January and <code>$lt</code> the first of February.`, he: `שים את ה-status ואת התאריכים ב-<code>$match</code> הראשון: <code>$gte</code> לראשון בינואר ו-<code>$lt</code> לראשון בפברואר.` },
    { en: `Group by <code>{ $ifNull: ["$items.category", "other"] }</code>. The revenue is a <code>$sum</code> of a <code>$multiply</code>.`, he: `קבץ לפי <code>{ $ifNull: ["$items.category", "other"] }</code>. ההכנסה היא <code>$sum</code> של <code>$multiply</code>.` },
    { en: `Collect the order ids with <code>$addToSet: "$_id"</code>, and in <code>$project</code> replace the array by its <code>$size</code>.`, he: `אסוף את מזהי ההזמנות עם <code>$addToSet: "$_id"</code>, וב-<code>$project</code> החלף את המערך ב-<code>$size</code> שלו.` }
  ],
  lessons: ["db-mongodb"],
  after: {
    en: `<ul><li>Only a <code>$match</code> or <code>$sort</code> at the start can use an index. Here an index on <code>{ status: 1, paidAt: 1 }</code> means that the server reads only January.</li><li><code>$addToSet</code> keeps every id in memory. For big groups, group twice: first by <code>{ category, order }</code>, then by category with <code>$sum: 1</code>.</li><li>Keep money in whole cents or in <code>Decimal128</code>. Adding prices such as 0.1 as doubles gives small errors that somebody in finance will find.</li><li>If a dashboard runs this every minute, save the result with <code>$merge</code> into a small collection and update only the current month.</li></ul>`,
    he: `<ul><li>רק <code>$match</code> או <code>$sort</code> שנמצאים בהתחלה יכולים להשתמש באינדקס. כאן, עם אינדקס על <code>{ status: 1, paidAt: 1 }</code>, השרת קורא רק את ינואר.</li><li>האופרטור <code>$addToSet</code> מחזיק כל מזהה בזיכרון. בקבוצות גדולות קבץ פעמיים: קודם לפי <code>{ category, order }</code>, ואז לפי הקטגוריה עם <code>$sum: 1</code>.</li><li>שמור כסף בסנטים שלמים או ב-<code>Decimal128</code>. חיבור של מחירים כמו 0.1 בתור double נותן שגיאות קטנות, שמישהו בכספים ימצא.</li><li>אם dashboard מריץ את זה כל דקה, שמור את התוצאה עם <code>$merge</code> ב-collection קטן ועדכן רק את החודש הנוכחי.</li></ul>`
  }
},
{
  id: "mg-array-conditions", track: "mongodb", level: 2, kind: "fix", minutes: 20,
  title: { en: "Conditions on arrays: $elemMatch and arrayFilters", he: "תנאים על מערכים: $elemMatch ו-arrayFilters" },
  why: { en: "The alert says that host h2 has a full SSD. It doesn't: it has a full HDD and an empty SSD. The query mixed two disks. And on h1, which really has two full SSDs, the update marked only one.", he: "ההתראה אומרת שב-host בשם h2 יש SSD מלא. זה לא נכון: יש בו HDD מלא ו-SSD ריק. השאילתה ערבבה שני דיסקים. וב-h1, שבו באמת יש שני SSD מלאים, העדכון סימן רק אחד." },
  learn: {
    en: `<p>Two conditions on the same array are checked <b>separately</b>. Different elements may satisfy them:</p>
<pre>// { ports: [{ proto: "tcp", num: 80 }, { proto: "udp", num: 53 }] }
db.svc.find({ "ports.proto": "tcp", "ports.num": 53 })                 // matches! tcp from one, 53 from the other
db.svc.find({ ports: { $elemMatch: { proto: "tcp", num: 53 } } })      // no match: one element must have both</pre>
<p>It is the same for an array of numbers. For <code>{ temps: [10, 99] }</code> the filter <code>{ temps: { $gt: 20, $lt: 50 } }</code> matches, because 99 is above 20 and 10 is below 50. With <code>{ temps: { $elemMatch: { $gt: 20, $lt: 50 } } }</code> one number must be between them.</p>
<p><b>Updates.</b> The position <code>$</code> means "the first element that matched". To change <b>all</b> the right elements, give them a name and describe them in <code>arrayFilters</code>:</p>
<pre>db.svc.updateMany(
  { "ports.num": 80 },
  { $set: { "ports.$[p].open": false } },
  { arrayFilters: [{ "p.proto": "tcp", "p.num": 80 }] }
)</pre>
<p>All the conditions on one name go into <b>one</b> object of the list. <code>$[]</code> without a name means every element.</p>`,
    he: `<p>שני תנאים על אותו מערך נבדקים <b>בנפרד</b>. איברים שונים יכולים לקיים אותם:</p>
<pre>// { ports: [{ proto: "tcp", num: 80 }, { proto: "udp", num: 53 }] }
db.svc.find({ "ports.proto": "tcp", "ports.num": 53 })                 // matches! tcp from one, 53 from the other
db.svc.find({ ports: { $elemMatch: { proto: "tcp", num: 53 } } })      // no match: one element must have both</pre>
<p>כך זה גם במערך של מספרים. על המסמך <code>{ temps: [10, 99] }</code> הסינון <code>{ temps: { $gt: 20, $lt: 50 } }</code> מתאים, כי 99 גדול מ-20 ו-10 קטן מ-50. עם <code>{ temps: { $elemMatch: { $gt: 20, $lt: 50 } } }</code> מספר אחד חייב להיות ביניהם.</p>
<p><b>עדכונים.</b> המיקום <code>$</code> אומר "האיבר הראשון שהתאים". כדי לשנות את <b>כל</b> האיברים הנכונים, תן להם שם ותאר אותם ב-<code>arrayFilters</code>:</p>
<pre>db.svc.updateMany(
  { "ports.num": 80 },
  { $set: { "ports.$[p].open": false } },
  { arrayFilters: [{ "p.proto": "tcp", "p.num": 80 }] }
)</pre>
<p>כל התנאים על אותו שם נכנסים לאובייקט <b>אחד</b> ברשימה. הסימון <code>$[]</code> בלי שם אומר כל איבר.</p>`
  },
  task: {
    en: `<p>Fix the three files:</p><ul><li><code>full.js</code>: the hosts that have an SSD (<code>type: "ssd"</code>) which itself is at least 90 percent <code>used</code>. Return only <code>_id</code>, sorted by <code>_id</code>.</li><li><code>slow.js</code>: the hosts that have at least one latency sample from 200 up to, but not including, 500. Return only <code>_id</code>, sorted by <code>_id</code>.</li><li><code>mark.js</code>: in all the hosts, set <code>state</code> to <code>"alert"</code> on <b>every</b> SSD that is at least 90 percent used, except an SSD whose state is <code>"muted"</code>. No other disk changes, and no other field.</li></ul><p>In the first two files the query must be the last expression.</p>`,
    he: `<p>תקן את שלושת הקבצים:</p><ul><li>הקובץ <code>full.js</code>: ה-host-ים שיש להם SSD (כלומר <code>type: "ssd"</code>) שהוא עצמו מלא לפחות ב-90 אחוז (השדה <code>used</code>). החזר רק את <code>_id</code>, ממוין לפי <code>_id</code>.</li><li>הקובץ <code>slow.js</code>: ה-host-ים שיש להם לפחות דגימת latency אחת מ-200 ועד 500, לא כולל 500. החזר רק את <code>_id</code>, ממוין לפי <code>_id</code>.</li><li>הקובץ <code>mark.js</code>: בכל ה-host-ים, קבע <code>state</code> ל-<code>"alert"</code> ב<b>כל</b> SSD שמלא לפחות ב-90 אחוז, חוץ מ-SSD שה-state שלו הוא <code>"muted"</code>. שום דיסק אחר לא משתנה, וגם שום שדה אחר.</li></ul><p>בשני הקבצים הראשונים השאילתה חייבת להיות הביטוי האחרון.</p>`
  },
  setup: `db.hosts.insertMany([
  { _id: "h1", latency: [120, 340], disks: [{ dev: "sda", type: "ssd", used: 95, state: "ok" }, { dev: "sdb", type: "ssd", used: 90, state: "ok" }, { dev: "sdc", type: "hdd", used: 97, state: "ok" }] },
  { _id: "h2", latency: [100, 900], disks: [{ dev: "sda", type: "hdd", used: 99, state: "ok" }, { dev: "sdb", type: "ssd", used: 10, state: "ok" }] },
  { _id: "h3", latency: [500], disks: [{ dev: "sda", type: "ssd", used: 40, state: "ok" }, { dev: "sdb", type: "ssd", used: 93, state: "muted" }, { dev: "sdc", type: "ssd", used: 91, state: "ok" }] },
  { _id: "h4", latency: [], disks: [] },
  { _id: "h5", latency: [200, 700], disks: [{ dev: "sda", type: "ssd", used: 89, state: "ok" }] }
])
`,
  files: {
    "full.js": `db.hosts.find(
  { "disks.type": "ssd", "disks.used": { $gte: 90 } },
  { _id: 1 }
).sort({ _id: 1 })
`,
    "slow.js": `db.hosts.find(
  { latency: { $gte: 200, $lt: 500 } },
  { _id: 1 }
).sort({ _id: 1 })
`,
    "mark.js": `db.hosts.updateMany(
  { disks: { $elemMatch: { type: "ssd", used: { $gte: 90 } } } },
  { $set: { "disks.$.state": "alert" } }
)
`
  },
  lib: { other: `db.hosts.insertMany([
    { _id: "z", latency: [199, 500], disks: [{ dev: "a", type: "nvme", used: 100, state: "ok" }, { dev: "b", type: "ssd", used: 89, state: "alert" }] },
    { _id: "y", latency: [499], disks: [{ dev: "a", type: "ssd", used: 1, state: "ok" }, { dev: "b", type: "ssd", used: 100, state: "ok" }, { dev: "c", type: "ssd", used: 90, state: "ok" }] },
    { _id: "x", latency: [1000, 250, 1], disks: [{ dev: "a", type: "ssd", used: 100, state: "muted" }] }])` },
  checks: [
    { t: { en: "<code>full.js</code>: the same disk is an SSD and full", he: "הקובץ <code>full.js</code>: אותו דיסק הוא גם SSD וגם מלא" }, run: async (T) => { const L = (i) => INFRA.katas.find(k => k.id === i).lib; T.eq(await L("mg-find-servers").last(T, "full.js"), [{ _id: "h1" }, { _id: "h3" }], "the hosts (h2 has a full HDD and an empty SSD)"); T.eq(await L("mg-find-servers").last(T, "full.js", { before: L("mg-array-conditions").other }), [{ _id: "x" }, { _id: "y" }], "the hosts, with other data"); } },
    { t: { en: "<code>slow.js</code>: one sample is in the range", he: "הקובץ <code>slow.js</code>: דגימה אחת נמצאת בטווח" }, run: async (T) => { const L = (i) => INFRA.katas.find(k => k.id === i).lib; T.eq(await L("mg-find-servers").last(T, "slow.js"), [{ _id: "h1" }, { _id: "h5" }], "the hosts (h2 has 100 and 900, so nothing between 200 and 500)"); T.eq(await L("mg-find-servers").last(T, "slow.js", { before: L("mg-array-conditions").other }), [{ _id: "x" }, { _id: "y" }], "the hosts, with other data"); } },
    { t: { en: "<code>mark.js</code> marks every full SSD, and only those", he: "הקובץ <code>mark.js</code> מסמן כל SSD מלא, ורק אותם" }, run: async (T) => { const L = INFRA.katas.find(k => k.id === "mg-array-conditions").lib, q = `return Object.fromEntries(db.hosts.find().toArray().map(h => [h._id, h.disks.map(d => d.dev + ":" + d.state).join(" ")]))`; T.eq(await T.value(q), { h1: "sda:alert sdb:alert sdc:ok", h2: "sda:ok sdb:ok", h3: "sda:ok sdb:muted sdc:alert", h4: "", h5: "sda:ok" }, "the state of the disks"); T.eq(await T.value(q, { before: L.other }), { z: "a:ok b:alert", y: "a:ok b:alert c:alert", x: "a:muted" }, "the state of the disks, with other data");
      const f = await T.value(`const seen = []; for (const m of ["updateMany", "updateOne"]) { const f = db.hosts[m].bind(db.hosts); db.hosts[m] = (q, u, o) => { seen.push(((o || {}).arrayFilters || []).flatMap(x => [...new Set(Object.keys(x).map(k => k.split(".")[0]))])); return f(q, u, o); }; } eval(${JSON.stringify(T.src("mark.js"))}); return seen;`, { files: {} });
      const twice = f.flatMap(l => l.filter((n, i) => l.indexOf(n) !== i)); if (twice.length) T.fail(`arrayFilters has two objects for the name ${twice[0]}. A real server refuses that: put all its conditions into one object`);
    } },
    { t: { en: "Nothing else in the documents changes", he: "שום דבר אחר במסמכים לא משתנה" }, run: async (T) => { const q = `return db.hosts.find().toArray().map(h => [h._id, Object.keys(h).join(), h.latency, h.disks.map(d => Object.keys(d).join() + d.type + d.used)])`; T.eq(await T.value(q), await T.value(q, { files: {} }), "the documents without the states"); } }
  ],
  solution: {
    "full.js": `db.hosts.find(
  { disks: { $elemMatch: { type: "ssd", used: { $gte: 90 } } } },
  { _id: 1 }
).sort({ _id: 1 })
`,
    "slow.js": `db.hosts.find(
  { latency: { $elemMatch: { $gte: 200, $lt: 500 } } },
  { _id: 1 }
).sort({ _id: 1 })
`,
    "mark.js": `db.hosts.updateMany(
  { disks: { $elemMatch: { type: "ssd", used: { $gte: 90 }, state: { $ne: "muted" } } } },
  { $set: { "disks.$[d].state": "alert" } },
  { arrayFilters: [{ "d.type": "ssd", "d.used": { $gte: 90 }, "d.state": { $ne: "muted" } }] }
)
`
  },
  hints: [
    { en: `Whenever one element must satisfy two conditions, both go inside one <code>$elemMatch</code>. That is true for numbers too.`, he: `בכל פעם שאיבר אחד חייב לקיים שני תנאים, שניהם נכנסים לתוך <code>$elemMatch</code> אחד. זה נכון גם למספרים.` },
    { en: `In <code>mark.js</code>, replace <code>disks.$.state</code> with <code>disks.$[d].state</code>, and add a third argument with <code>arrayFilters</code>.`, he: `ב-<code>mark.js</code> החלף את <code>disks.$.state</code> ב-<code>disks.$[d].state</code>, והוסף ארגומנט שלישי עם <code>arrayFilters</code>.` },
    { en: `One object describes <code>d</code>: <code>{ "d.type": "ssd", "d.used": { $gte: 90 }, "d.state": { $ne: "muted" } }</code>.`, he: `אובייקט אחד מתאר את <code>d</code>: <code>{ "d.type": "ssd", "d.used": { $gte: 90 }, "d.state": { $ne: "muted" } }</code>.` }
  ],
  lessons: ["db-mongodb"],
  after: {
    en: `<ul><li><code>$ne</code> on an array is the opposite trap: <code>{ "disks.state": { $ne: "ok" } }</code> means that <b>no</b> disk is ok. For "at least one disk that isn't ok", use <code>$elemMatch</code> with <code>$ne</code> inside.</li><li>The filter picks the documents, and <code>arrayFilters</code> picks the elements. Without a good filter the result is still right, but the server visits every document.</li><li>An index on <code>{ "disks.type": 1, "disks.used": 1 }</code> is a multikey index. The server can combine the bounds of both fields only when the query uses <code>$elemMatch</code>, so the right query is also the fast one.</li><li>Before an <code>updateMany</code> in production, run <code>countDocuments</code> with the same filter and compare it with <code>matchedCount</code>.</li></ul>`,
    he: `<ul><li>האופרטור <code>$ne</code> על מערך הוא המלכודת ההפוכה: הסינון <code>{ "disks.state": { $ne: "ok" } }</code> אומר ש<b>אף</b> דיסק לא ok. בשביל "לפחות דיסק אחד שהוא לא ok" השתמש ב-<code>$elemMatch</code> עם <code>$ne</code> בפנים.</li><li>הסינון בוחר את המסמכים, ו-<code>arrayFilters</code> בוחר את האיברים. בלי סינון טוב התוצאה עדיין נכונה, אבל השרת עובר על כל מסמך.</li><li>אינדקס על <code>{ "disks.type": 1, "disks.used": 1 }</code> הוא multikey index. השרת יכול לשלב את הגבולות של שני השדות רק כשהשאילתה משתמשת ב-<code>$elemMatch</code>, ולכן השאילתה הנכונה היא גם המהירה.</li><li>לפני <code>updateMany</code> ב-production הרץ <code>countDocuments</code> עם אותו סינון, והשווה את התוצאה ל-<code>matchedCount</code>.</li></ul>`
  }
},
{
  id: "mg-esr-index", track: "mongodb", level: 3, kind: "write", minutes: 25,
  title: { en: "One index for two queries: equality, sort, range", he: "אינדקס אחד לשתי שאילתות: equality, sort, range" },
  why: { en: "Somebody added an index for every slow query, and now writes are slow and the page still sorts in memory. The order of the fields matters more than the number of indexes.", he: "מישהו הוסיף אינדקס לכל שאילתה איטית, ועכשיו הכתיבות איטיות והדף עדיין ממוין בזיכרון. הסדר של השדות חשוב יותר ממספר האינדקסים." },
  learn: {
    en: `<p>A compound index is a sorted list, like a phone book by city, then by name. You can jump to one city and read its names in order. You can't jump to a name without a city.</p>
<p><b>The ESR rule</b> gives the order of the fields:</p>
<ol><li><b>E</b>quality: fields that are compared to one value. They select one block of the list.</li><li><b>S</b>ort: inside that block the entries are already in this order, so nothing has to be sorted.</li><li><b>R</b>ange: <code>$gt</code>, <code>$lt</code> and the like. They filter the entries while the server walks over them.</li></ol>
<p>With the range before the sort, the server gets many small sorted pieces, and it must collect all of them and sort before it can return the first document.</p>
<pre>db.logs.createIndex({ app: 1, at: -1, ms: 1 })
const r = db.logs.find({ app: "api", ms: { $gt: 100 } }).sort({ at: -1 }).limit(10).explain("executionStats");
r.queryPlanner.winningPlan               // want IXSCAN, and no COLLSCAN or SORT
r.executionStats.totalKeysExamined       // entries that were read in the index
r.executionStats.totalDocsExamined       // documents that were fetched: best when it equals nReturned</pre>
<ul><li>An index is also read backwards, so <code>{ app: 1, at: -1 }</code> serves both directions of <code>at</code>.</li><li>An index on <code>{ app: 1, at: -1 }</code> does the work of an index on <code>{ app: 1 }</code> too. The short one is a <b>prefix</b>, and it only costs writes and memory.</li><li><code>getIndexes()</code> shows them, and <code>dropIndex("name")</code> removes one.</li></ul>`,
    he: `<p>אינדקס מורכב (compound) הוא רשימה ממוינת, כמו ספר טלפונים לפי עיר ואז לפי שם. אפשר לקפוץ לעיר אחת ולקרוא את השמות שלה לפי הסדר. אי אפשר לקפוץ לשם בלי עיר.</p>
<p><b>כלל ESR</b> קובע את סדר השדות:</p>
<ol><li><b>E</b>quality: שדות שמשווים לערך אחד. הם בוחרים קטע אחד מהרשימה.</li><li><b>S</b>ort: בתוך הקטע הזה הרשומות כבר מסודרות, ולכן אין מה למיין.</li><li><b>R</b>ange: תנאים כמו <code>$gt</code> ו-<code>$lt</code>. הם מסננים את הרשומות בזמן שהשרת עובר עליהן.</li></ol>
<p>כשה-range בא לפני ה-sort, השרת מקבל הרבה חתיכות קטנות ממוינות, והוא חייב לאסוף את כולן ולמיין לפני שהוא יכול להחזיר את המסמך הראשון.</p>
<pre>db.logs.createIndex({ app: 1, at: -1, ms: 1 })
const r = db.logs.find({ app: "api", ms: { $gt: 100 } }).sort({ at: -1 }).limit(10).explain("executionStats");
r.queryPlanner.winningPlan               // want IXSCAN, and no COLLSCAN or SORT
r.executionStats.totalKeysExamined       // entries that were read in the index
r.executionStats.totalDocsExamined       // documents that were fetched: best when it equals nReturned</pre>
<ul><li>אינדקס נקרא גם מהסוף להתחלה, ולכן <code>{ app: 1, at: -1 }</code> משרת את שני הכיוונים של <code>at</code>.</li><li>אינדקס על <code>{ app: 1, at: -1 }</code> עושה גם את העבודה של אינדקס על <code>{ app: 1 }</code>. הקצר הוא <b>prefix</b>, והוא רק עולה בכתיבות ובזיכרון.</li><li>המתודה <code>getIndexes()</code> מראה אותם, ו-<code>dropIndex("name")</code> מוחקת אחד.</li></ul>`
  },
  task: {
    en: `<p><code>queries.js</code> holds the two queries of the orders page. You can't change them. In <code>indexes.js</code>, change the indexes of <code>orders</code> so that:</p><ul><li>In the end there is exactly <b>one</b> index besides <code>_id_</code>. The setup already made two, <code>tenant_1</code> and <code>status_1</code>.</li><li>Both queries use an index and have no <code>SORT</code> stage in the plan.</li><li>Both fetch only what they return: <code>totalDocsExamined</code> equals <code>nReturned</code>.</li><li><code>big</code> reads at most 60 index keys and <code>oldest</code> at most 25.</li></ul><p>"Preview output" shows the plan and the numbers of both queries. They come from a small planner in this editor. The rules are those of MongoDB, but the exact counts on a real server can be a little different.</p>`,
    he: `<p>בקובץ <code>queries.js</code> נמצאות שתי השאילתות של דף ההזמנות. אי אפשר לשנות אותן. ב-<code>indexes.js</code> שנה את האינדקסים של <code>orders</code> כך ש:</p><ul><li>בסוף יש בדיוק אינדקס <b>אחד</b> חוץ מ-<code>_id_</code>. ה-setup כבר יצר שניים, <code>tenant_1</code> ו-<code>status_1</code>.</li><li>שתי השאילתות משתמשות באינדקס, ואין שלב <code>SORT</code> בתוכנית שלהן.</li><li>שתיהן מביאות רק את מה שהן מחזירות: <code>totalDocsExamined</code> שווה ל-<code>nReturned</code>.</li><li>השאילתה <code>big</code> קוראת לכל היותר 60 מפתחות באינדקס, ו-<code>oldest</code> לכל היותר 25.</li></ul><p>הכפתור "Preview output" מראה את התוכנית ואת המספרים של שתי השאילתות. הם מגיעים מ-planner קטן שרץ בעורך הזה. הכללים הם של MongoDB, אבל בשרת אמיתי המספרים המדויקים יכולים להיות קצת שונים.</p>`
  },
  open: "indexes.js",
  setup: `// 600 orders of three tenants, one per hour
const orders = [];
for (let i = 0; i < 600; i++) orders.push({
  _id: i,
  tenant: ["acme", "shop", "dev"][i % 3],
  status: i % 4 === 0 ? "done" : "open",
  total: (i * 37) % 1000,
  createdAt: new Date(Date.UTC(2026, 0, 1, i))
});
db.orders.insertMany(orders);
db.orders.createIndex({ tenant: 1 });
db.orders.createIndex({ status: 1 });
`,
  given: { "queries.js": `// 1. the big open orders of one tenant, newest first
const big = db.orders.find({ tenant: "acme", status: "open", total: { $gte: 500 } }).sort({ createdAt: -1 }).limit(20);

// 2. the open orders of one tenant that wait the longest
const oldest = db.orders.find({ tenant: "acme", status: "open" }).sort({ createdAt: 1 }).limit(20);
` },
  files: { "indexes.js": `// the range is before the sort, and nobody removed the old indexes
db.orders.createIndex({ tenant: 1, status: 1, total: 1, createdAt: -1 });

db.orders.getIndexes()
` },
  lib: {
    async stats(T) {
      const v = await T.value(`const Q = eval(files["queries.js"] + "\\n;({ big, oldest })");
const stages = (s) => s ? [s.stage, ...stages(s.inputStage)] : [];
return { indexes: db.orders.getIndexes().map(i => i.name), q: Object.fromEntries(Object.entries(Q).map(([k, c]) => { const e = c.explain("executionStats"), s = e.executionStats; return [k, { plan: stages(e.queryPlanner.winningPlan), keys: s.totalKeysExamined, docs: s.totalDocsExamined, n: s.nReturned }]; })) };`);
      return v;
    }
  },
  preview: { cmd: "mongosh shop indexes.js explain.js", run: async (T) => { const v = await INFRA.katas.find(k => k.id === "mg-esr-index").lib.stats(T); return "indexes: " + v.indexes.join(", ") + "\n\n" + Object.entries(v.q).map(([k, s]) => `${k}\n  plan:              ${s.plan.join(" <- ")}\n  totalKeysExamined: ${s.keys}\n  totalDocsExamined: ${s.docs}\n  nReturned:         ${s.n}`).join("\n\n"); } },
  checks: [
    { t: { en: "One index besides <code>_id_</code>", he: "אינדקס אחד חוץ מ-<code>_id_</code>" }, run: async (T) => { const v = await INFRA.katas.find(k => k.id === "mg-esr-index").lib.stats(T); T.ok(v.indexes.length === 2, `the collection has ${v.indexes.length} indexes: ${v.indexes.join(", ")}. We want _id_ and one more`); } },
    { t: { en: "Both queries use the index and don't sort in memory", he: "שתי השאילתות משתמשות באינדקס ולא ממיינות בזיכרון" }, run: async (T) => { const v = await INFRA.katas.find(k => k.id === "mg-esr-index").lib.stats(T); for (const [k, s] of Object.entries(v.q)) T.ok(s.plan.includes("IXSCAN") && !s.plan.includes("SORT"), `${k}: the plan is ${s.plan.join(" <- ")}. We want an IXSCAN and no SORT`); } },
    { t: { en: "Only the returned documents are fetched", he: "רק המסמכים שמוחזרים נקראים" }, run: async (T) => { const v = await INFRA.katas.find(k => k.id === "mg-esr-index").lib.stats(T); for (const [k, s] of Object.entries(v.q)) T.ok(s.docs === s.n, `${k}: totalDocsExamined is ${s.docs} and nReturned is ${s.n}. The filter must be checked in the index`); } },
    { t: { en: "Few index keys are read", he: "מעט מפתחות נקראים באינדקס" }, run: async (T) => { const v = await INFRA.katas.find(k => k.id === "mg-esr-index").lib.stats(T); for (const [k, max] of [["big", 60], ["oldest", 25]]) T.ok(v.q[k].keys > 0 && v.q[k].keys <= max, `${k}: totalKeysExamined is ${v.q[k].keys}. We want an index scan of at most ${max} keys`); } }
  ],
  solution: { "indexes.js": `// equality (tenant, status), sort (createdAt), range (total)
db.orders.createIndex({ tenant: 1, status: 1, createdAt: -1, total: 1 });

// tenant_1 is a prefix of the new index, and no query filters by status alone
db.orders.dropIndex("tenant_1");
db.orders.dropIndex("status_1");

db.orders.getIndexes()
` },
  hints: [
    { en: `Mark every field of <code>big</code> as E, S or R. The starter has the right four fields in the wrong order.`, he: `סמן כל שדה של <code>big</code> בתור E, S או R. בקוד ההתחלתי יש את ארבעת השדות הנכונים בסדר הלא נכון.` },
    { en: `The sort field comes third and the range field last. <code>oldest</code> reads the same index backwards.`, he: `שדה המיון בא שלישי, ושדה ה-range אחרון. השאילתה <code>oldest</code> קוראת את אותו אינדקס מהסוף להתחלה.` },
    { en: `<code>{ tenant: 1, status: 1, createdAt: -1, total: 1 }</code>, and then <code>dropIndex</code> for <code>tenant_1</code> and <code>status_1</code>.`, he: `האינדקס הוא <code>{ tenant: 1, status: 1, createdAt: -1, total: 1 }</code>, ואחריו <code>dropIndex</code> ל-<code>tenant_1</code> ול-<code>status_1</code>.` }
  ],
  lessons: ["db-indexes", "db-mongodb"],
  after: {
    en: `<ul><li>ESR is a rule of thumb. If the range is very selective, say 3 documents out of a million, then range before sort wins: sorting 3 documents costs nothing. Check with <code>explain</code> on data of a real size.</li><li><code>$in</code> is between equality and range. With a few values and a sort, the server can merge several ordered scans (the stage is <code>SORT_MERGE</code>). With many values, treat it as a range.</li><li>Don't drop an index on a feeling. <code>$indexStats</code> shows how often each one was used, on each member separately, since the last restart. Then use <code>hideIndex()</code>: the planner ignores the index, and you can bring it back at once.</li><li>The order between <code>tenant</code> and <code>status</code> makes no difference to these two queries. It matters for the next one: the first field decides which other queries the index can serve.</li></ul>`,
    he: `<ul><li>כלל ESR הוא כלל אצבע. אם ה-range מאוד סלקטיבי, נניח 3 מסמכים מתוך מיליון, עדיף range לפני sort: מיון של 3 מסמכים לא עולה כלום. בדוק עם <code>explain</code> על נתונים בגודל אמיתי.</li><li>האופרטור <code>$in</code> נמצא בין equality ל-range. עם כמה ערכים בודדים ומיון, השרת יכול למזג כמה סריקות מסודרות (השלב נקרא <code>SORT_MERGE</code>). עם הרבה ערכים, התייחס אליו כמו ל-range.</li><li>אל תמחק אינדקס לפי תחושה. השלב <code>$indexStats</code> מראה כמה פעמים השתמשו בכל אחד, בנפרד לכל member, מאז ה-restart האחרון. אחרי זה השתמש ב-<code>hideIndex()</code>: ה-planner מתעלם מהאינדקס, ואפשר להחזיר אותו מיד.</li><li>הסדר בין <code>tenant</code> ל-<code>status</code> לא משנה לשתי השאילתות האלה. הוא חשוב לשאילתה הבאה: השדה הראשון קובע אילו שאילתות נוספות האינדקס יכול לשרת.</li></ul>`
  }
},
{
  id: "mg-schema-guard", track: "mongodb", level: 3, kind: "write", minutes: 30,
  title: { en: "Bad data can't get in: a validator and a partial unique index", he: "נתונים פגומים לא נכנסים: validator ו-partial unique index" },
  why: { en: "\"MongoDB has no schema\" means that the schema is in five services and two scripts, and one of them writes seats as text. The database can refuse it.", he: "המשפט \"ל-MongoDB אין schema\" אומר שה-schema נמצא בחמישה שירותים ובשני סקריפטים, ואחד מהם כותב את seats בתור טקסט. מסד הנתונים יכול לסרב לזה." },
  learn: {
    en: `<p><b>A validator</b> is checked on every insert and update. <code>collMod</code> adds one to a collection that exists:</p>
<pre>db.runCommand({
  collMod: "disks",
  validator: { $jsonSchema: {
    bsonType: "object",
    required: ["host", "gb"],
    additionalProperties: false,             // then you must list _id too
    properties: {
      _id: {},
      host: { bsonType: "string", minLength: 1 },
      gb: { bsonType: "int", minimum: 1 },
      type: { enum: ["ssd", "hdd"] },
      dev: { bsonType: "string", pattern: "^sd[a-z]$" },
      brokenAt: { bsonType: "date" }
    },
    oneOf: [                                 // exactly one of these must hold
      { required: ["dev"] },
      { required: ["brokenAt"], not: { required: ["dev"] } }
    ]
  } }
})</pre>
<p>A document that doesn't fit is refused with error 121. Inside <code>oneOf</code>, a rule for a value looks like this: <code>{ properties: { type: { enum: ["ssd"] } } }</code>.</p>
<p><b>A partial index</b> holds only the documents that fit a filter. If it is also unique, only those must be different:</p>
<pre>db.leases.createIndex({ ip: 1 }, { unique: true, partialFilterExpression: { live: true } })</pre>
<p>Many old leases may have the same <code>ip</code>, but only one live lease. A second one is refused with error 11000. The filter may use equality, <code>$exists: true</code>, <code>$gt</code>, <code>$gte</code>, <code>$lt</code>, <code>$lte</code>, <code>$type</code>, <code>$and</code>, <code>$or</code> and <code>$in</code>. It can't use <code>$ne</code> or <code>$exists: false</code>.</p>`,
    he: `<p><b>validator</b> נבדק בכל insert ובכל update. הפקודה <code>collMod</code> מוסיפה אותו ל-collection קיים:</p>
<pre>db.runCommand({
  collMod: "disks",
  validator: { $jsonSchema: {
    bsonType: "object",
    required: ["host", "gb"],
    additionalProperties: false,             // then you must list _id too
    properties: {
      _id: {},
      host: { bsonType: "string", minLength: 1 },
      gb: { bsonType: "int", minimum: 1 },
      type: { enum: ["ssd", "hdd"] },
      dev: { bsonType: "string", pattern: "^sd[a-z]$" },
      brokenAt: { bsonType: "date" }
    },
    oneOf: [                                 // exactly one of these must hold
      { required: ["dev"] },
      { required: ["brokenAt"], not: { required: ["dev"] } }
    ]
  } }
})</pre>
<p>מסמך שלא מתאים נדחה עם שגיאה 121. בתוך <code>oneOf</code>, כלל על ערך נראה כך: <code>{ properties: { type: { enum: ["ssd"] } } }</code>.</p>
<p><b>partial index</b> מחזיק רק את המסמכים שמתאימים לסינון. אם הוא גם unique, רק הם חייבים להיות שונים:</p>
<pre>db.leases.createIndex({ ip: 1 }, { unique: true, partialFilterExpression: { live: true } })</pre>
<p>להרבה lease-ים ישנים יכול להיות אותו <code>ip</code>, אבל רק ל-lease חי אחד. השני נדחה עם שגיאה 11000. בסינון מותר להשתמש בשוויון, ב-<code>$exists: true</code>, <code>$gt</code>, <code>$gte</code>, <code>$lt</code>, <code>$lte</code>, <code>$type</code>, <code>$and</code>, <code>$or</code> וגם <code>$in</code>. אסור להשתמש ב-<code>$ne</code> או ב-<code>$exists: false</code>.</p>`
  },
  task: {
    en: `<p>In <code>schema.js</code>, protect the collection <code>accounts</code>. It has data already, and that data must stay.</p><p><b>Validator.</b> A document has exactly these fields, and <code>_id</code>:</p><ul><li><code>tenant</code>: a string that isn't empty. Required.</li><li><code>email</code>: a string with exactly one <code>@</code>, at least one character on each side of it, no spaces and no capital letters (A to Z). Required.</li><li><code>seats</code>: a whole number from 1 to 500. Required.</li><li><code>state</code>: <code>"active"</code> or <code>"closed"</code>. Required.</li><li><code>closedAt</code>: a date. A closed account must have it, and an active account must not.</li><li>Any other field is refused.</li></ul><p><b>Unique.</b> A tenant can't have two <b>active</b> accounts with the same email. Closed accounts may repeat it, also next to an active one. The same email in another tenant is fine.</p>`,
    he: `<p>ב-<code>schema.js</code> הגן על ה-collection בשם <code>accounts</code>. כבר יש בו נתונים, והם חייבים להישאר.</p><p><b>validator.</b> במסמך יש בדיוק את השדות האלה, ו-<code>_id</code>:</p><ul><li>השדה <code>tenant</code>: מחרוזת לא ריקה. חובה.</li><li>השדה <code>email</code>: מחרוזת עם <code>@</code> אחד בדיוק, לפחות תו אחד בכל צד שלו, בלי רווחים ובלי אותיות גדולות (A עד Z). חובה.</li><li>השדה <code>seats</code>: מספר שלם מ-1 עד 500. חובה.</li><li>השדה <code>state</code>: הערך <code>"active"</code> או <code>"closed"</code>. חובה.</li><li>השדה <code>closedAt</code>: תאריך. בחשבון סגור הוא חובה, ובחשבון פעיל הוא אסור.</li><li>כל שדה אחר נדחה.</li></ul><p><b>ייחודיות.</b> ל-tenant לא יכולים להיות שני חשבונות <b>פעילים</b> עם אותו email. חשבונות סגורים יכולים לחזור עליו, גם ליד חשבון פעיל. אותו email ב-tenant אחר הוא בסדר.</p>`
  },
  setup: `db.createCollection("accounts");
db.accounts.insertMany([
  { _id: 1, tenant: "acme", email: "dana@example.com", seats: 5, state: "active" },
  { _id: 2, tenant: "acme", email: "avi@example.com", seats: 1, state: "closed", closedAt: ISODate("2025-03-01") },
  { _id: 3, tenant: "acme", email: "avi@example.com", seats: 2, state: "closed", closedAt: ISODate("2025-09-01") },
  { _id: 4, tenant: "shop", email: "dana@example.com", seats: 20, state: "active" }
]);
`,
  files: { "schema.js": `db.runCommand({
  collMod: "accounts",
  validator: { $jsonSchema: {
    bsonType: "object",
    required: ["tenant", "email"]
  } }
});

// refuses every second account, also the closed ones
// db.accounts.createIndex({ tenant: 1, email: 1 }, { unique: true });
` },
  lib: {
    // inserts every document into a clean copy of the collection; "ok" or the error code of each
    async insert(T, docs) {
      return T.value(`db.accounts.deleteMany({}); const d = ISODate("2026-01-01"); const base = { tenant: "t", email: "a@b", seats: 1, state: "active" };
return [${docs.join(",\n")}].map(x => { try { db.accounts.insertOne(x); return "ok"; } catch (e) { return e.code || String(e); } finally { db.accounts.deleteMany({}); } });`);
    },
    async refuse(T, cases) {
      const r = await INFRA.katas.find(k => k.id === "mg-schema-guard").lib.insert(T, cases.map(c => c[1]));
      const bad = cases.filter((c, i) => r[i] !== 121).map((c, i) => c[0]);
      if (bad.length) T.fail(`accepted, but must be refused with error 121:\n  ${bad.join("\n  ")}`);
    },
    async accept(T, cases) {
      const r = await INFRA.katas.find(k => k.id === "mg-schema-guard").lib.insert(T, cases.map(c => c[1]));
      const bad = cases.map((c, i) => [c[0], r[i]]).filter(x => x[1] !== "ok").map(x => `${x[0]} (error ${x[1]})`);
      if (bad.length) T.fail(`refused, but must be accepted:\n  ${bad.join("\n  ")}`);
    }
  },
  checks: [
    { t: { en: "Good documents are accepted, and the old data stays", he: "מסמכים תקינים מתקבלים, והנתונים הישנים נשארים" }, run: async (T) => { T.eq(await T.value(`return db.accounts.find().sort({ _id: 1 }).toArray().map(d => [d._id, d.seats, d.state])`), [[1, 5, "active"], [2, 1, "closed"], [3, 2, "closed"], [4, 20, "active"]], "the old documents"); await INFRA.katas.find(k => k.id === "mg-schema-guard").lib.accept(T, [["an active account", "base"], ["a closed account with closedAt", `{ ...base, state: "closed", closedAt: d }`], ["500 seats", "{ ...base, seats: 500 }"], ["the email first.last+x@mail.example.com", `{ ...base, email: "first.last+x@mail.example.com" }`]]); } },
    { t: { en: "Missing, extra and wrong fields are refused", he: "שדות חסרים, מיותרים ושגויים נדחים" }, run: async (T) => { await INFRA.katas.find(k => k.id === "mg-schema-guard").lib.refuse(T, [["no tenant", `{ email: "a@b", seats: 1, state: "active" }`], ["no email", `{ tenant: "t", seats: 1, state: "active" }`], ["no seats", `{ tenant: "t", email: "a@b", state: "active" }`], ["no state", `{ tenant: "t", email: "a@b", seats: 1 }`], ['tenant: ""', `{ ...base, tenant: "" }`], ["tenant: 7", "{ ...base, tenant: 7 }"], ['seats: "5"', `{ ...base, seats: "5" }`], ["seats: 0", "{ ...base, seats: 0 }"], ["seats: 501", "{ ...base, seats: 501 }"], ["seats: 2.5", "{ ...base, seats: 2.5 }"], ['state: "paused"', `{ ...base, state: "paused" }`], ["an extra field: plan", `{ ...base, plan: "pro" }`]]); } },
    { t: { en: "Bad emails are refused", he: "כתובות email לא תקינות נדחות" }, run: async (T) => { await INFRA.katas.find(k => k.id === "mg-schema-guard").lib.refuse(T, ["Dana@example.com", "dana@Example.com", "dana", "dana@", "@example.com", "a@b@c", "da na@example.com", "dana@example.com "].map(e => [JSON.stringify(e), `{ ...base, email: ${JSON.stringify(e)} }`]).concat([["email: 5", "{ ...base, email: 5 }"]])); } },
    { t: { en: "<code>closedAt</code> goes with the state", he: "השדה <code>closedAt</code> תואם ל-state" }, run: async (T) => { await INFRA.katas.find(k => k.id === "mg-schema-guard").lib.refuse(T, [["closed without closedAt", `{ ...base, state: "closed" }`], ["active with closedAt", "{ ...base, closedAt: d }"], ["active with closedAt: null", "{ ...base, closedAt: null }"], ["closed with closedAt as text", `{ ...base, state: "closed", closedAt: "2026-01-01" }`]]); } },
    { t: { en: "Updates are checked too", he: "גם עדכונים נבדקים" }, run: async (T) => { T.eq(await T.value(`const t = (f) => { try { f(); return "ok"; } catch (e) { return e.code || String(e); } };
return [t(() => db.accounts.updateOne({ _id: 1 }, { $set: { seats: 0 } })), t(() => db.accounts.updateOne({ _id: 1 }, { $set: { state: "closed" } })), t(() => db.accounts.updateOne({ _id: 1 }, { $set: { state: "closed", closedAt: ISODate("2026-01-01") } }))]`), [121, 121, "ok"], "[seats: 0, closed without a date, closed with a date]"); } },
    { t: { en: "One active account per tenant and email", he: "חשבון פעיל אחד לכל tenant ו-email" }, run: async (T) => {
      const v = await T.value(`const t = (f) => { try { f(); return "ok"; } catch (e) { return e.code || String(e); } }, d = ISODate("2026-01-01");
const add = (tenant, email, closed) => t(() => db.accounts.insertOne({ tenant, email, seats: 1, ...(closed ? { state: "closed", closedAt: d } : { state: "active" }) }));
return { r: [add("acme", "dana@example.com"), add("acme", "dana@example.com", true), add("acme", "avi@example.com"), add("acme", "avi@example.com"), add("dev", "dana@example.com"), t(() => db.accounts.updateOne({ _id: 2 }, { $set: { state: "active" }, $unset: { closedAt: 1 } }))], ix: db.accounts.getIndexes().map(i => i.partialFilterExpression).filter(Boolean) };`);
      T.eq(v.r, [11000, "ok", "ok", 11000, "ok", 11000], "[second active dana in acme, closed dana, first active avi, second active avi, dana in another tenant, reopening a closed avi]");
      const no = JSON.stringify(v.ix).match(/"\$(ne|nin|not|nor|regex)"|"\$exists":false/); if (no) T.fail(`a real server refuses ${no[0]} in a partialFilterExpression`);
    } }
  ],
  solution: { "schema.js": `db.runCommand({
  collMod: "accounts",
  validator: { $jsonSchema: {
    bsonType: "object",
    required: ["tenant", "email", "seats", "state"],
    additionalProperties: false,
    properties: {
      _id: {},
      tenant: { bsonType: "string", minLength: 1 },
      email: { bsonType: "string", pattern: "^[^@\\\\sA-Z]+@[^@\\\\sA-Z]+$" },
      seats: { bsonType: "int", minimum: 1, maximum: 500 },
      state: { enum: ["active", "closed"] },
      closedAt: { bsonType: "date" }
    },
    oneOf: [
      { properties: { state: { enum: ["active"] } }, not: { required: ["closedAt"] } },
      { properties: { state: { enum: ["closed"] } }, required: ["closedAt"] }
    ]
  } }
});

db.accounts.createIndex(
  { tenant: 1, email: 1 },
  { unique: true, partialFilterExpression: { state: "active" } }
);
` },
  hints: [
    { en: `Start with <code>required</code>, <code>properties</code> and <code>additionalProperties: false</code>. If every insert fails, you forgot to list <code>_id</code>.`, he: `התחל מ-<code>required</code>, <code>properties</code> ו-<code>additionalProperties: false</code>. אם כל insert נכשל, שכחת לרשום את <code>_id</code>.` },
    { en: `The email pattern is "one or more allowed characters, @, one or more allowed characters". Allowed is <code>[^@\\sA-Z]</code>. In a JS string write the backslash twice, and don't forget <code>^</code> and <code>$</code>.`, he: `ה-pattern של email הוא "תו מותר אחד או יותר, @, תו מותר אחד או יותר". תו מותר הוא <code>[^@\\sA-Z]</code>. במחרוזת JS כותבים את ה-backslash פעמיים, ואל תשכח את <code>^</code> ואת <code>$</code>.` },
    { en: `For <code>closedAt</code> use <code>oneOf</code> with two rules: state active and <code>not: { required: ["closedAt"] }</code>, or state closed and <code>required: ["closedAt"]</code>. The index filter is <code>{ state: "active" }</code>.`, he: `בשביל <code>closedAt</code> השתמש ב-<code>oneOf</code> עם שני כללים: מצב active עם <code>not: { required: ["closedAt"] }</code>, או מצב closed עם <code>required: ["closedAt"]</code>. הסינון של האינדקס הוא <code>{ state: "active" }</code>.` }
  ],
  lessons: ["db-mongodb", "pr-data-modeling"],
  after: {
    en: `<ul><li><code>collMod</code> doesn't look at the documents that are already there. Find the bad ones first: <code>db.accounts.find({ $nor: [{ $jsonSchema: schema }] })</code>.</li><li>Roll it out in steps. <code>validationAction: "warn"</code> only writes to the server log. <code>validationLevel: "moderate"</code> doesn't check updates of old documents that were already invalid. Then move to <code>"error"</code>.</li><li>The planner uses a partial index only when the query guarantees the filter. <code>find({ tenant, email })</code> can't use this one, and <code>find({ tenant, email, state: "active" })</code> can.</li><li>A strict schema also blocks a deploy: with <code>additionalProperties: false</code>, change the validator <b>before</b> the version that writes the new field goes out.</li></ul>`,
    he: `<ul><li>הפקודה <code>collMod</code> לא מסתכלת על המסמכים שכבר קיימים. קודם מצא את הפגומים: <code>db.accounts.find({ $nor: [{ $jsonSchema: schema }] })</code>.</li><li>הפעל את זה בשלבים. ההגדרה <code>validationAction: "warn"</code> רק כותבת ללוג של השרת. ההגדרה <code>validationLevel: "moderate"</code> לא בודקת עדכונים של מסמכים ישנים שכבר היו לא תקינים. אחר כך עבור ל-<code>"error"</code>.</li><li>ה-planner משתמש ב-partial index רק כשהשאילתה מבטיחה את הסינון. השאילתה <code>find({ tenant, email })</code> לא יכולה להשתמש באינדקס הזה, ו-<code>find({ tenant, email, state: "active" })</code> יכולה.</li><li>schema קשוח חוסם גם deploy: עם <code>additionalProperties: false</code>, שנה את ה-validator <b>לפני</b> שיוצאת הגרסה שכותבת את השדה החדש.</li></ul>`
  }
},
{
  id: "mg-extended-reference", track: "mongodb", level: 4, kind: "refactor", minutes: 45,
  title: { en: "Remove the $lookup: extended reference, migration and rename", he: "להוריד את ה-$lookup: extended reference, מיגרציה ושינוי שם" },
  why: { en: "The orders page joins customers on every request, just to show a name. Copy the name into the order and the page reads one collection. The price is that somebody has to keep the copies right.", he: "דף ההזמנות עושה join ללקוחות בכל בקשה, רק כדי להציג שם. העתק את השם לתוך ההזמנה, והדף קורא collection אחד. המחיר: מישהו צריך לשמור שההעתקים נכונים." },
  learn: {
    en: `<p><b>Extended reference:</b> keep the id of the other document, and next to it the one or two fields that you show every time:</p>
<pre>// before
{ _id: 7, hostId: "h1", level: "warn" }
// after
{ _id: 7, host: { _id: "h1", region: "eu" }, level: "warn" }</pre>
<p>Copy fields that are read often and change rarely. Every copy is one of two kinds:</p><ul><li>A <b>live copy</b> follows the original. When the original changes, all the copies must change.</li><li>A <b>snapshot</b> tells what was true then, for example the address on an invoice. It must never follow.</li></ul>
<p><b>A migration must be safe to run again.</b> It stops in the middle, or new code already writes the new shape. So select only the documents in the old shape, and change a document in <b>one</b> update: add the new field and remove the old one together.</p>
<pre>db.hosts.find().forEach(h =&gt; {
  db.alerts.updateMany({ hostId: h._id }, { $set: { host: { _id: h._id, region: h.region } }, $unset: { hostId: "" } });
});
// alerts whose host was deleted are still in the old shape: decide what to do with them</pre>
<p>An update with a list, <code>updateMany(filter, [ { $set: { host: { _id: "$hostId" } } }, { $unset: "hostId" } ])</code>, can read other fields of the same document.</p>
<p><b>A transaction</b> makes writes to several documents happen together or not at all. In mongosh, only what goes through the database of the session is inside it. In this editor, pass <code>withTransaction</code> a plain function and not an <code>async</code> one:</p>
<pre>const session = db.getMongo().startSession();
try {
  session.withTransaction(() =&gt; {
    const tx = session.getDatabase("shop");
    tx.hosts.updateOne({ _id: "h1" }, { $set: { region: "us" } });
    tx.audit.insertOne({ what: "moved h1" });
  });
} finally {
  session.endSession();
}</pre>`,
    he: `<p><b>התבנית extended reference:</b> שומרים את ה-id של המסמך האחר, ולידו את השדה או השניים שמציגים בכל פעם:</p>
<pre>// before
{ _id: 7, hostId: "h1", level: "warn" }
// after
{ _id: 7, host: { _id: "h1", region: "eu" }, level: "warn" }</pre>
<p>מעתיקים שדות שקוראים הרבה ומשתנים מעט. כל העתק הוא אחד משני סוגים:</p><ul><li><b>העתק חי</b> עוקב אחרי המקור. כשהמקור משתנה, כל ההעתקים חייבים להשתנות.</li><li><b>snapshot</b> אומר מה היה נכון אז, למשל הכתובת על חשבונית. אסור לו לעקוב.</li></ul>
<p><b>מיגרציה חייבת להיות בטוחה להרצה חוזרת.</b> היא נעצרת באמצע, או שקוד חדש כבר כותב את הצורה החדשה. לכן בחר רק מסמכים בצורה הישנה, ושנה כל מסמך בעדכון <b>אחד</b>: הוסף את השדה החדש והסר את הישן ביחד.</p>
<pre>db.hosts.find().forEach(h =&gt; {
  db.alerts.updateMany({ hostId: h._id }, { $set: { host: { _id: h._id, region: h.region } }, $unset: { hostId: "" } });
});
// alerts whose host was deleted are still in the old shape: decide what to do with them</pre>
<p>עדכון עם רשימה, <code>updateMany(filter, [ { $set: { host: { _id: "$hostId" } } }, { $unset: "hostId" } ])</code>, יכול לקרוא שדות אחרים של אותו מסמך.</p>
<p><b>טרנזקציה</b> גורמת לכתיבות לכמה מסמכים לקרות ביחד או לא לקרות בכלל. ב-mongosh, רק מה שעובר דרך ה-database של ה-session נמצא בתוכה. בעורך הזה תן ל-<code>withTransaction</code> פונקציה רגילה ולא <code>async</code>:</p>
<pre>const session = db.getMongo().startSession();
try {
  session.withTransaction(() =&gt; {
    const tx = session.getDatabase("shop");
    tx.hosts.updateOne({ _id: "h1" }, { $set: { region: "us" } });
    tx.audit.insertOne({ what: "moved h1" });
  });
} finally {
  session.endSession();
}</pre>`
  },
  task: {
    en: `<p>Move <code>orders</code> from <code>customerId</code> to <code>customer: { _id, name }</code>. The files run in this order:</p><ul><li><code>migrate.js</code>: every order gets <code>customer</code> with the id and the current name of its customer, and loses <code>customerId</code>. If the customer doesn't exist anymore, the name is <code>"(deleted)"</code>. The migration already ran halfway once: orders that have <code>customer</code> don't change at all, even if their customer is gone. A second run changes nothing. No other field changes.</li><li><code>list.js</code>: the newest 3 open orders as <code>{ _id, total, name }</code>, like today, but without reading <code>customers</code>. Orders of deleted customers appear too. The query is the last expression.</li><li><code>rename.js</code>: <code>renameCustomer(id, name)</code> changes the name in <code>customers</code> and in <code>customer.name</code> of all the orders of that customer. All of it happens in one transaction, through the session's database <code>shop</code>. If any write fails, the error comes out and nothing has changed. <code>shipTo</code> is a snapshot of the label on the box, so it never changes.</li></ul>`,
    he: `<p>העבר את <code>orders</code> מ-<code>customerId</code> ל-<code>customer: { _id, name }</code>. הקבצים רצים בסדר הזה:</p><ul><li>הקובץ <code>migrate.js</code>: כל הזמנה מקבלת <code>customer</code> עם ה-id והשם הנוכחי של הלקוח שלה, ומאבדת את <code>customerId</code>. אם הלקוח כבר לא קיים, השם הוא <code>"(deleted)"</code>. המיגרציה כבר רצה פעם אחת עד האמצע: הזמנות שיש להן <code>customer</code> לא משתנות בכלל, גם אם הלקוח שלהן נמחק. הרצה שנייה לא משנה כלום. שום שדה אחר לא משתנה.</li><li>הקובץ <code>list.js</code>: שלוש ההזמנות הפתוחות החדשות ביותר בצורה <code>{ _id, total, name }</code>, כמו היום, אבל בלי לקרוא את <code>customers</code>. גם הזמנות של לקוחות שנמחקו מופיעות. השאילתה היא הביטוי האחרון.</li><li>הקובץ <code>rename.js</code>: הפונקציה <code>renameCustomer(id, name)</code> משנה את השם ב-<code>customers</code> וב-<code>customer.name</code> של כל ההזמנות של הלקוח הזה. הכול קורה בטרנזקציה אחת, דרך ה-database <code>shop</code> של ה-session. אם כתיבה כלשהי נכשלת, השגיאה יוצאת החוצה ושום דבר לא השתנה. השדה <code>shipTo</code> הוא snapshot של המדבקה על הקופסה, ולכן הוא אף פעם לא משתנה.</li></ul>`
  },
  setup: `db.customers.insertMany([
  { _id: "c1", name: "Dana", tier: "gold" },
  { _id: "c2", name: "Avi", tier: "free" },
  { _id: "c3", name: "Noa", tier: "free" }
]);
db.orders.insertMany([
  { _id: 1, customerId: "c1", status: "open", total: 100, createdAt: ISODate("2026-01-01"), shipTo: { name: "Dana", city: "Haifa" } },
  { _id: 2, customerId: "c2", status: "open", total: 200, createdAt: ISODate("2026-01-02"), shipTo: { name: "Avi", city: "Eilat" } },
  { _id: 3, customerId: "c1", status: "done", total: 300, createdAt: ISODate("2026-01-06"), shipTo: { name: "Dana", city: "Haifa" } },
  { _id: 4, customerId: "c9", status: "open", total: 400, createdAt: ISODate("2026-01-05"), shipTo: { name: "Gil", city: "Yafo" } },
  { _id: 5, customer: { _id: "c1", name: "Dana" }, status: "open", total: 500, createdAt: ISODate("2026-01-04"), shipTo: { name: "Dana", city: "Haifa" } },
  { _id: 6, customer: { _id: "c8", name: "Eli" }, status: "open", total: 600, createdAt: ISODate("2026-01-03"), shipTo: { name: "Eli", city: "Lod" } }
]);
`,
  open: "migrate.js",
  files: {
    "migrate.js": `// forgets the orders of deleted customers, and adds the new field without removing the old one
db.customers.find().forEach(c => {
  db.orders.updateMany({ customerId: c._id }, { $set: { customer: { _id: c._id, name: c.name } } });
});
`,
    "list.js": `db.orders.aggregate([
  { $match: { status: "open" } },
  { $sort: { createdAt: -1 } },
  { $lookup: { from: "customers", localField: "customerId", foreignField: "_id", as: "c" } },
  { $unwind: "$c" },
  { $limit: 3 },
  { $project: { total: 1, name: "$c.name" } }
])
`,
    "rename.js": `function renameCustomer(id, name) {
  db.customers.updateOne({ _id: id }, { $set: { name } });
}
`
  },
  lib: {
    // renameCustomer against clean data. Every write is recorded with "tx" when it goes through a session; o.fail makes that collection refuse writes
    rename: (body, fail) => `db.customers.deleteMany({}); db.orders.deleteMany({});
db.customers.insertMany([{ _id: "k1", name: "Old", tier: "gold" }, { _id: "k2", name: "Two" }]);
db.orders.insertMany([{ _id: 1, customer: { _id: "k1", name: "Old" }, total: 1, shipTo: { name: "Old" } }, { _id: 2, customer: { _id: "k2", name: "Two" }, total: 2, shipTo: { name: "Two" } }, { _id: 3, customer: { _id: "k1", name: "Old" }, total: 3, shipTo: { name: "Old" } }]);
const writes = [], FAIL = ${JSON.stringify(fail || "")}; let inTx = false;
for (const c of ["customers", "orders"]) for (const m of ["updateOne", "updateMany", "replaceOne", "bulkWrite", "findOneAndUpdate", "findAndModify", "insertOne", "insertMany", "deleteOne", "deleteMany"]) { const f = db[c][m]; if (typeof f !== "function") continue; const g = f.bind(db[c]); let deep = false;
  db[c][m] = (...a) => { if (deep) return g(...a); writes.push((inTx ? "tx " : "outside ") + c); if (FAIL === c) throw Object.assign(new Error("write refused: " + c), { code: 112 }); deep = true; try { return g(...a); } finally { deep = false; } }; }
const mongo = db.getMongo.bind(db);
db.getMongo = () => ({ startSession: (...o) => { const s = mongo().startSession(...o), orig = s.getDatabase;
  const via = (f) => (...a) => { const was = inTx; inTx = true; try { return f(...a); } finally { inTx = was; } };
  const wrap = (coll) => new Proxy(coll, { get: (t, k) => typeof t[k] === "function" ? via(t[k].bind(t)) : t[k] });
  s.getDatabase = (n) => { if (n !== "shop") throw new Error('getDatabase("' + n + '"): the database is called "shop"'); const real = orig(n); return new Proxy({}, { get: (_, k) => k === "getCollection" ? (c) => wrap(real.getCollection(c)) : wrap(real.getCollection(k)) }); };
  return s; } });
let error = null; try { ${body} } catch (e) { error = e.message; }
return { error, writes, customers: db.customers.docs, orders: db.orders.docs };`
  },
  checks: [
    { t: { en: "Every order has the new shape", he: "לכל הזמנה יש את הצורה החדשה" }, run: async (T) => { const v = await T.value(`return db.orders.find().sort({ _id: 1 }).toArray()`); T.eq(v.map(o => [o._id, o.customer || null, "customerId" in o]), [[1, { _id: "c1", name: "Dana" }, false], [2, { _id: "c2", name: "Avi" }, false], [3, { _id: "c1", name: "Dana" }, false], [4, { _id: "c9", name: "(deleted)" }, false], [5, { _id: "c1", name: "Dana" }, false], [6, { _id: "c8", name: "Eli" }, false]], "[_id, customer, still has customerId]"); } },
    { t: { en: "No other field changed, and no order is lost", he: "שום שדה אחר לא השתנה, ושום הזמנה לא אבדה" }, run: async (T) => { const q = `return db.orders.find().sort({ _id: 1 }).toArray().map(({ customer, customerId, ...rest }) => rest)`; T.eq(await T.value(q), await T.value(q, { files: {} }), "the other fields"); } },
    { t: { en: "The migration can run again, also after a rename and a delete", he: "אפשר להריץ שוב את המיגרציה, גם אחרי שינוי שם ומחיקה" }, run: async (T) => { const v = await T.value(`db.customers.updateOne({ _id: "c1" }, { $set: { name: "Changed" } }); db.customers.deleteOne({ _id: "c2" }); const show = () => JSON.stringify(db.orders.find().sort({ _id: 1 }).toArray()), a = show(); eval(${JSON.stringify(T.src("migrate.js"))}); return [a, show()];`); T.eq(JSON.parse(v[1]), JSON.parse(v[0]), "the orders after a second run"); } },
    { t: { en: "<code>list.js</code> works without <code>customers</code>", he: "הקובץ <code>list.js</code> עובד בלי <code>customers</code>" }, run: async (T) => { const v = await T.value(`db.customers.deleteMany({}); db.orders.deleteMany({}); const at = (d) => ISODate("2026-03-0" + d); db.orders.insertMany([{ _id: 1, status: "open", total: 1, createdAt: at(1), customer: { _id: "a", name: "A" }, shipTo: { name: "x" } }, { _id: 2, status: "open", total: 2, createdAt: at(4), customer: { _id: "b", name: "(deleted)" }, shipTo: { name: "x" } }, { _id: 3, status: "done", total: 3, createdAt: at(5), customer: { _id: "a", name: "A" }, shipTo: { name: "x" } }, { _id: 4, status: "open", total: 4, createdAt: at(2), customer: { _id: "c", name: "C" }, shipTo: { name: "x" } }, { _id: 5, status: "open", total: 5, createdAt: at(3), customer: { _id: "a", name: "A" }, shipTo: { name: "x" } }]); const v = eval(${JSON.stringify(T.src("list.js"))}); return v && v.toArray ? v.toArray() : v;`); T.eq(v, [{ _id: 2, total: 2, name: "(deleted)" }, { _id: 5, total: 5, name: "A" }, { _id: 4, total: 4, name: "C" }], "the list, on migrated orders and an empty customers collection"); } },
    { t: { en: "<code>renameCustomer</code> updates the live copies and not the snapshots", he: "הפונקציה <code>renameCustomer</code> מעדכנת את ההעתקים החיים ולא את ה-snapshot-ים" }, run: async (T) => { const L = (i) => INFRA.katas.find(k => k.id === i).lib; const v = await L("mg-find-servers").call(T, "rename.js", "renameCustomer", L("mg-extended-reference").rename(`M.renameCustomer("k1", "New");`)); if (v.error) T.fail("renameCustomer failed: " + v.error); T.eq(v.customers, [{ _id: "k1", name: "New", tier: "gold" }, { _id: "k2", name: "Two" }], "customers"); T.eq(v.orders, [{ _id: 1, customer: { _id: "k1", name: "New" }, total: 1, shipTo: { name: "Old" } }, { _id: 2, customer: { _id: "k2", name: "Two" }, total: 2, shipTo: { name: "Two" } }, { _id: 3, customer: { _id: "k1", name: "New" }, total: 3, shipTo: { name: "Old" } }], "orders"); } },
    { t: { en: "The rename is one transaction: all or nothing", he: "שינוי השם הוא טרנזקציה אחת: הכול או כלום" }, run: async (T) => {
      const L = (i) => INFRA.katas.find(k => k.id === i).lib, go = (fail) => L("mg-find-servers").call(T, "rename.js", "renameCustomer", L("mg-extended-reference").rename(`M.renameCustomer("k1", "New");`, fail));
      const out = (await go()).writes.filter(w => w.startsWith("outside")); if (out.length) T.fail(`a write to ${out[0].slice(8)} doesn't go through session.getDatabase("shop"), so a real server runs it outside the transaction`);
      for (const c of ["orders", "customers"]) { const v = await go(c); T.ok(v.writes.some(w => w.endsWith(c)), `renameCustomer never writes to ${c}`); T.ok(v.error, `the write to ${c} failed, and renameCustomer hid the error`); T.eq([v.customers[0].name, v.orders.map(o => o.customer.name)], ["Old", ["Old", "Two", "Old"]], `the names after the write to ${c} failed`); }
    } }
  ],
  solution: {
    "migrate.js": `// Only documents in the old shape are touched, each in one update, so the script can stop and start again.
db.customers.find().forEach(c => {
  db.orders.updateMany(
    { customerId: c._id, customer: { $exists: false } },
    { $set: { customer: { _id: c._id, name: c.name } }, $unset: { customerId: "" } }
  );
});

// what is left belongs to customers that were deleted
db.orders.updateMany(
  { customerId: { $exists: true }, customer: { $exists: false } },
  [{ $set: { customer: { _id: "$customerId", name: "(deleted)" } } }, { $unset: "customerId" }]
);
`,
    "list.js": `db.orders.aggregate([
  { $match: { status: "open" } },
  { $sort: { createdAt: -1 } },
  { $limit: 3 },
  { $project: { total: 1, name: "$customer.name" } }
])
`,
    "rename.js": `function renameCustomer(id, name) {
  const session = db.getMongo().startSession();
  try {
    session.withTransaction(() => {
      const tx = session.getDatabase("shop");
      tx.customers.updateOne({ _id: id }, { $set: { name } });
      tx.orders.updateMany({ "customer._id": id }, { $set: { "customer.name": name } });
    });
  } finally {
    session.endSession();
  }
}
`
  },
  hints: [
    { en: `The migration has two steps: the orders of every customer that exists, and then what is left in the old shape. In both, <code>$set</code> and <code>$unset</code> go into the same update.`, he: `במיגרציה יש שני שלבים: ההזמנות של כל לקוח שקיים, ואז מה שנשאר בצורה הישנה. בשניהם <code>$set</code> ו-<code>$unset</code> נכנסים לאותו עדכון.` },
    { en: `For the rest, use an update with a list: <code>[{ $set: { customer: { _id: "$customerId", name: "(deleted)" } } }, { $unset: "customerId" }]</code>, with the filter <code>{ customerId: { $exists: true } }</code>.`, he: `לשארית השתמש בעדכון עם רשימה: <code>[{ $set: { customer: { _id: "$customerId", name: "(deleted)" } } }, { $unset: "customerId" }]</code>, עם הסינון <code>{ customerId: { $exists: true } }</code>.` },
    { en: `In <code>rename.js</code>, call both updates on <code>session.getDatabase("shop")</code> inside <code>withTransaction</code>. The second is <code>updateMany({ "customer._id": id }, { $set: { "customer.name": name } })</code>.`, he: `ב-<code>rename.js</code> הפעל את שני העדכונים על <code>session.getDatabase("shop")</code> בתוך <code>withTransaction</code>. השני הוא <code>updateMany({ "customer._id": id }, { $set: { "customer.name": name } })</code>.` }
  ],
  lessons: ["pr-data-modeling", "db-migrations-zero-downtime"],
  after: {
    en: `<ul><li>In production this is not one release. First deploy code that reads both shapes and writes the new one, then migrate in small batches with a pause between them, and only then remove the old code.</li><li>Transactions need a replica set or a sharded cluster. By default a transaction is aborted after 60 seconds (<code>transactionLifetimeLimitSeconds</code>). A customer with a million orders needs another way: change <code>customers</code> first, and update the copies in the background from a change stream or an outbox.</li><li>The rename needs an index on <code>customer._id</code>. Without it the transaction scans all the orders.</li><li>The callback of <code>withTransaction</code> may run more than once, after a write conflict for example. Don't send an email from inside it.</li></ul>`,
    he: `<ul><li>ב-production זה לא release אחד. קודם מעלים קוד שקורא את שתי הצורות וכותב את החדשה, אחר כך עושים מיגרציה במנות קטנות עם הפסקה ביניהן, ורק אז מורידים את הקוד הישן.</li><li>טרנזקציות דורשות replica set או sharded cluster. כברירת מחדל טרנזקציה מבוטלת אחרי 60 שניות (<code>transactionLifetimeLimitSeconds</code>). ללקוח עם מיליון הזמנות צריך דרך אחרת: שנה קודם את <code>customers</code>, ועדכן את ההעתקים ברקע מתוך change stream או outbox.</li><li>שינוי השם צריך אינדקס על <code>customer._id</code>. בלעדיו הטרנזקציה סורקת את כל ההזמנות.</li><li>ה-callback של <code>withTransaction</code> יכול לרוץ יותר מפעם אחת, למשל אחרי write conflict. אל תשלח email מתוכו.</li></ul>`
  }
},
{
  id: "mg-stock-reserve", track: "mongodb", level: 4, kind: "write", minutes: 45,
  title: { en: "Reserve stock: atomic, idempotent, never below zero", he: "לשריין מלאי: אטומי, idempotent, אף פעם לא מתחת לאפס" },
  why: { en: "Two buyers and one last SSD. The timeout and retry of the first buyer makes it three requests. Exactly one unit may leave the shelf.", he: "שני קונים ו-SSD אחד אחרון. ה-timeout וה-retry של הקונה הראשון הופכים את זה לשלוש בקשות. בדיוק יחידה אחת יכולה לרדת מהמדף." },
  learn: {
    en: `<p><b>Check and act in one step.</b> If you read, decide and then write, somebody can change the document between the read and the write. Put the decision into the filter of the update. The server locks one document while it checks the filter and changes it:</p>
<pre>// a coupon that can be used 100 times, once per user
const after = db.coupons.findOneAndUpdate(
  { _id: "SALE", left: { $gt: 0 }, users: { $ne: "dana" } },     // the rules
  { $inc: { left: -1 }, $push: { users: "dana" } },              // the change
  { returnDocument: "after" }
);
// after is the changed document, or null when a rule didn't hold</pre>
<p><b>Idempotent:</b> doing it twice has the same result as doing it once. Here the array remembers who used the coupon, and it changes in the <b>same</b> update as the number. The filter <code>users: { $ne: "dana" }</code> means that no element of the array is <code>"dana"</code>.</p>
<p><b>What does <code>null</code> mean?</b> One of the rules failed, but not which one. Read the document <b>after</b> the failed update to explain the answer. That read decides only what you say, never what you write.</p>
<p>To undo something you need to know how much. Read it, and then repeat what you read in the filter of the update, with <code>$elemMatch</code>. If it changed in between, the update does nothing.</p>`,
    he: `<p><b>בדיקה ופעולה בצעד אחד.</b> אם אתה קורא, מחליט ואז כותב, מישהו יכול לשנות את המסמך בין הקריאה לכתיבה. שים את ההחלטה בתוך הסינון של העדכון. השרת נועל מסמך אחד בזמן שהוא בודק את הסינון ומשנה אותו:</p>
<pre>// a coupon that can be used 100 times, once per user
const after = db.coupons.findOneAndUpdate(
  { _id: "SALE", left: { $gt: 0 }, users: { $ne: "dana" } },     // the rules
  { $inc: { left: -1 }, $push: { users: "dana" } },              // the change
  { returnDocument: "after" }
);
// after is the changed document, or null when a rule didn't hold</pre>
<p><b>המשמעות של idempotent:</b> לעשות את זה פעמיים נותן אותה תוצאה כמו לעשות את זה פעם אחת. כאן המערך זוכר מי השתמש בקופון, והוא משתנה ב<b>אותו</b> עדכון כמו המספר. הסינון <code>users: { $ne: "dana" }</code> אומר שאף איבר במערך הוא לא <code>"dana"</code>.</p>
<p><b>מה אומר <code>null</code>?</b> אחד הכללים לא התקיים, אבל לא ידוע איזה. קרא את המסמך <b>אחרי</b> העדכון שנכשל כדי להסביר את התשובה. הקריאה הזאת קובעת רק מה אתה אומר, ואף פעם לא מה אתה כותב.</p>
<p>כדי לבטל משהו צריך לדעת כמה. קרא את זה, ואז חזור על מה שקראת בתוך הסינון של העדכון, עם <code>$elemMatch</code>. אם זה השתנה בינתיים, העדכון לא עושה כלום.</p>`
  },
  task: {
    en: `<p>A product looks like this: <code>{ _id: sku, stock, reservations: [{ order, qty }] }</code>. Write two functions in <code>stock.js</code>:</p><ul><li><code>reserve(sku, order, qty)</code> takes <code>qty</code> from <code>stock</code> and adds <code>{ order, qty }</code> to <code>reservations</code>. It returns <code>{ ok: true, left }</code>, where <code>left</code> is the stock that is left.</li><li>If this order already has a reservation of this product, nothing changes, and it returns <code>{ ok: true, left }</code> with the current stock. The first quantity stays, even if <code>qty</code> is different now, and even if the stock is 0.</li><li>Otherwise it returns <code>{ ok: false, reason }</code> and changes nothing. The reason is <code>"bad quantity"</code> when <code>qty</code> isn't a whole number from 1 up (this is checked first), <code>"unknown product"</code>, or <code>"out of stock"</code>.</li><li><code>release(sku, order)</code> removes the reservation and gives its quantity back to <code>stock</code>. It returns <code>true</code>, or <code>false</code> when there is nothing to release. A second call changes nothing.</li></ul><p>In the checks, another server buys, reserves or releases right after any read that you make. The stock must never go below 0, and no unit may be lost or counted twice.</p>`,
    he: `<p>מוצר נראה כך: <code>{ _id: sku, stock, reservations: [{ order, qty }] }</code>. כתוב שתי פונקציות ב-<code>stock.js</code>:</p><ul><li>הפונקציה <code>reserve(sku, order, qty)</code> מורידה <code>qty</code> מ-<code>stock</code> ומוסיפה <code>{ order, qty }</code> ל-<code>reservations</code>. היא מחזירה <code>{ ok: true, left }</code>, כש-<code>left</code> הוא המלאי שנשאר.</li><li>אם כבר יש להזמנה הזאת שריון של המוצר הזה, שום דבר לא משתנה, והיא מחזירה <code>{ ok: true, left }</code> עם המלאי הנוכחי. הכמות הראשונה נשארת, גם אם <code>qty</code> שונה עכשיו, וגם אם המלאי הוא 0.</li><li>אחרת היא מחזירה <code>{ ok: false, reason }</code> ולא משנה כלום. הסיבה היא <code>"bad quantity"</code> כש-<code>qty</code> הוא לא מספר שלם מ-1 ומעלה (זה נבדק ראשון), <code>"unknown product"</code>, או <code>"out of stock"</code>.</li><li>הפונקציה <code>release(sku, order)</code> מסירה את השריון ומחזירה את הכמות שלו ל-<code>stock</code>. היא מחזירה <code>true</code>, או <code>false</code> כשאין מה לשחרר. קריאה שנייה לא משנה כלום.</li></ul><p>בבדיקות, שרת אחר קונה, משריין או משחרר מיד אחרי כל קריאה שאתה עושה. אסור שהמלאי ירד מתחת ל-0, ואסור שיחידה תלך לאיבוד או תיספר פעמיים.</p>`
  },
  setup: `db.products.insertMany([
  { _id: "ssd", stock: 3, reservations: [] },
  { _id: "fan", stock: 0, reservations: [{ order: "o-7", qty: 2 }] }
])
`,
  files: { "stock.js": `function reserve(sku, order, qty) {
  const product = db.products.findOne({ _id: sku });
  if (!product) return { ok: false, reason: "unknown product" };
  if (product.stock < qty) return { ok: false, reason: "out of stock" };
  db.products.updateOne({ _id: sku }, { $inc: { stock: -qty }, $push: { reservations: { order, qty } } });
  return { ok: true, left: product.stock - qty };
}

function release(sku, order) {
  const product = db.products.findOne({ _id: sku });
  const found = product && product.reservations.find(r => r.order === order);
  if (!found) return false;
  db.products.updateOne({ _id: sku }, { $inc: { stock: found.qty }, $pull: { reservations: { order } } });
  return true;
}

// try it
print(reserve("ssd", "o-1", 2));
print(reserve("ssd", "o-1", 2)); // the retry of the same order
print(reserve("ssd", "o-2", 2));
print(release("ssd", "o-1"));
db.products.find()
` },
  lib: {
    // a product p with this stock and these reservations; `after` runs once, right after the first read
    world: (stock, res, after) => `db.products.deleteMany({}); db.products.insertOne({ _id: "p", stock: ${stock}, reservations: ${JSON.stringify(res)} });
const raw = db.products.updateOne.bind(db.products); let hit = 0;
for (const m of ["findOne", "find", "aggregate", "countDocuments", "distinct"]) { const f = db.products[m].bind(db.products); db.products[m] = (...a) => { const r = f(...a); if (r && r.toArray) r.toArray(); if (!hit++) { ${after || ""} } return r; }; }
const now = () => ({ stock: db.products.docs[0].stock, res: db.products.docs[0].reservations });\n`,
    run: async (T, stock, res, after, body) => { const L = (i) => INFRA.katas.find(k => k.id === i).lib; return L("mg-find-servers").call(T, "stock.js", "reserve, release", L("mg-stock-reserve").world(stock, res, after) + body); }
  },
  checks: [
    { t: { en: "<code>reserve</code> takes the units and says how many are left", he: "הפונקציה <code>reserve</code> מורידה את היחידות ואומרת כמה נשאר" }, run: async (T) => { const v = await INFRA.katas.find(k => k.id === "mg-stock-reserve").lib.run(T, 5, [], "", `return [M.reserve("p", "a", 2), M.reserve("p", "b", 3), now()];`); T.eq(v, [{ ok: true, left: 3 }, { ok: true, left: 0 }, { stock: 0, res: [{ order: "a", qty: 2 }, { order: "b", qty: 3 }] }], "[first, second, the product]"); } },
    { t: { en: "A failure says why and changes nothing", he: "כישלון אומר למה ולא משנה כלום" }, run: async (T) => { const v = await INFRA.katas.find(k => k.id === "mg-stock-reserve").lib.run(T, 2, [], "", `return [M.reserve("p", "a", 3), M.reserve("nope", "a", 1), ...[0, -5, 1.5, "2"].map(q => M.reserve("p", "a", q)), M.reserve("nope", "a", 0), now(), db.products.docs.length];`); const no = (reason) => ({ ok: false, reason }); T.eq(v, [no("out of stock"), no("unknown product"), ...Array(5).fill(no("bad quantity")), { stock: 2, res: [] }, 1], '[3 of 2, unknown product, 0, -5, 1.5, "2", unknown product with 0, the product, number of products]'); } },
    { t: { en: "The same order twice is one reservation", he: "אותה הזמנה פעמיים היא שריון אחד" }, run: async (T) => { const v = await INFRA.katas.find(k => k.id === "mg-stock-reserve").lib.run(T, 3, [], "", `return [M.reserve("p", "a", 2), M.reserve("p", "a", 2), M.reserve("p", "a", 1), M.reserve("p", "b", 1), M.reserve("p", "a", 2), now()];`); T.eq(v, [{ ok: true, left: 1 }, { ok: true, left: 1 }, { ok: true, left: 1 }, { ok: true, left: 0 }, { ok: true, left: 0 }, { stock: 0, res: [{ order: "a", qty: 2 }, { order: "b", qty: 1 }] }], "[a, a again, a with another quantity, b, a again with stock 0, the product]"); } },
    { t: { en: "Another buyer takes the last unit: never below zero", he: "קונה אחר לוקח את היחידה האחרונה: אף פעם לא מתחת לאפס" }, run: async (T) => { const v = await INFRA.katas.find(k => k.id === "mg-stock-reserve").lib.run(T, 1, [], `if (db.products.docs[0].stock > 0) raw({ _id: "p" }, { $inc: { stock: -1 }, $push: { reservations: { order: "other", qty: 1 } } });`, `return { r: M.reserve("p", "me", 1), p: now() };`); const sum = v.p.stock + v.p.res.reduce((s, r) => s + r.qty, 0); T.ok(v.p.stock >= 0, `the stock is ${v.p.stock}: another server took the last unit between your read and your write`); T.eq(sum, 1, "stock and reserved units together"); T.eq(v.r.ok, v.p.res.some(r => r.order === "me"), "ok, compared with the reservation that is really there"); } },
    { t: { en: "The retry of the same order runs at the same time: one reservation, and ok", he: "ה-retry של אותה הזמנה רץ באותו זמן: שריון אחד, ו-ok" }, run: async (T) => { const v = await INFRA.katas.find(k => k.id === "mg-stock-reserve").lib.run(T, 5, [], `if (!db.products.docs[0].reservations.length) raw({ _id: "p" }, { $inc: { stock: -2 }, $push: { reservations: { order: "me", qty: 2 } } });`, `return { r: M.reserve("p", "me", 2), p: now() };`); T.eq(v.p, { stock: 3, res: [{ order: "me", qty: 2 }] }, "the product"); T.eq(v.r, { ok: true, left: 3 }, "the answer"); } },
    { t: { en: "<code>release</code> gives the units back once", he: "הפונקציה <code>release</code> מחזירה את היחידות פעם אחת" }, run: async (T) => { const v = await INFRA.katas.find(k => k.id === "mg-stock-reserve").lib.run(T, 1, [{ order: "a", qty: 2 }, { order: "b", qty: 4 }], "", `return [M.release("p", "a"), M.release("p", "a"), M.release("p", "ghost"), M.release("nope", "b"), now(), M.reserve("p", "a", 3), now()];`); T.eq(v, [true, false, false, false, { stock: 3, res: [{ order: "b", qty: 4 }] }, { ok: true, left: 0 }, { stock: 0, res: [{ order: "b", qty: 4 }, { order: "a", qty: 3 }] }], "[release a, again, unknown order, unknown product, the product, reserve a again, the product]"); } },
    { t: { en: "Two releases at the same time give the units back once", he: "שני שחרורים באותו זמן מחזירים את היחידות פעם אחת" }, run: async (T) => { const v = await INFRA.katas.find(k => k.id === "mg-stock-reserve").lib.run(T, 1, [{ order: "a", qty: 2 }], `raw({ _id: "p" }, { $inc: { stock: 2 }, $pull: { reservations: { order: "a" } } });`, `const r = M.release("p", "a"); return { r, reads: hit, p: now() };`); T.eq(v.p, { stock: 3, res: [] }, "the product, after 2 reserved units were released twice"); T.eq(v.r, v.reads === 0, "the answer of the release that came second"); } }
  ],
  solution: { "stock.js": `function reserve(sku, order, qty) {
  if (!Number.isInteger(qty) || qty < 1) return { ok: false, reason: "bad quantity" };
  // all the rules are in the filter, so the check and the change are one atomic step
  const after = db.products.findOneAndUpdate(
    { _id: sku, stock: { $gte: qty }, "reservations.order": { $ne: order } },
    { $inc: { stock: -qty }, $push: { reservations: { order, qty } } },
    { returnDocument: "after" }
  );
  if (after) return { ok: true, left: after.stock };

  // nothing was written: this read only explains why
  const product = db.products.findOne({ _id: sku });
  if (!product) return { ok: false, reason: "unknown product" };
  if (product.reservations.some(r => r.order === order)) return { ok: true, left: product.stock };
  return { ok: false, reason: "out of stock" };
}

function release(sku, order) {
  const product = db.products.findOne({ _id: sku });
  const found = product && product.reservations.find(r => r.order === order);
  if (!found) return false;
  // the filter repeats what we read: a release that came first makes this one do nothing
  const result = db.products.updateOne(
    { _id: sku, reservations: { $elemMatch: { order, qty: found.qty } } },
    { $inc: { stock: found.qty }, $pull: { reservations: { order } } }
  );
  return result.modifiedCount === 1;
}

// try it
print(reserve("ssd", "o-1", 2));
print(reserve("ssd", "o-1", 2)); // the retry of the same order
print(reserve("ssd", "o-2", 2));
print(release("ssd", "o-1"));
db.products.find()
` },
  hints: [
    { en: `Don't read first in <code>reserve</code>. Write the update with all its rules in the filter, and read only when it returned <code>null</code>.`, he: `אל תקרא לפני הכתיבה ב-<code>reserve</code>. כתוב את העדכון עם כל הכללים בסינון, וקרא רק כשהוא החזיר <code>null</code>.` },
    { en: `The filter has three parts: <code>_id</code>, <code>stock: { $gte: qty }</code> and <code>"reservations.order": { $ne: order }</code>. After <code>null</code>, look for the reservation of this order before you say "out of stock".`, he: `בסינון יש שלושה חלקים: <code>_id</code>, <code>stock: { $gte: qty }</code> ו-<code>"reservations.order": { $ne: order }</code>. אחרי <code>null</code>, חפש את השריון של ההזמנה הזאת לפני שאתה אומר "out of stock".` },
    { en: `In <code>release</code>, read the quantity, and then update with the filter <code>reservations: { $elemMatch: { order, qty: found.qty } }</code>. Return <code>modifiedCount === 1</code>.`, he: `ב-<code>release</code> קרא את הכמות, ואז עדכן עם הסינון <code>reservations: { $elemMatch: { order, qty: found.qty } }</code>. החזר את <code>modifiedCount === 1</code>.` }
  ],
  lessons: ["pr-idempotency", "pr-race-deadlock"],
  after: {
    en: `<ul><li>A unique index on <code>reservations.order</code> would not help here. A unique index compares different documents, and doesn't stop the same value twice inside one array.</li><li>The array grows with every order. In a real shop, move finished reservations out, or keep them in their own collection with a unique index on <code>{ sku, order }</code> and change both in a transaction. Once a reservation is gone, a very late retry looks like a new order, so remember finished orders somewhere.</li><li>A buyer may never come back. Add <code>expiresAt</code> and a job that releases old reservations. A TTL index deletes whole documents, and it won't give the stock back.</li><li>One hot product is one document, and the writes to it wait for each other. For a big sale, split the stock over several documents (<code>ssd#1</code> to <code>ssd#10</code>) and pick one at random.</li></ul>`,
    he: `<ul><li>unique index על <code>reservations.order</code> לא היה עוזר כאן. הוא משווה בין מסמכים שונים, ולא מונע את אותו ערך פעמיים בתוך מערך אחד.</li><li>המערך גדל עם כל הזמנה. בחנות אמיתית הוצא משם שריונים שהסתיימו, או שמור אותם ב-collection נפרד עם unique index על <code>{ sku, order }</code> ושנה את שניהם בטרנזקציה. אחרי ששריון נמחק, retry מאוד מאוחר נראה כמו הזמנה חדשה, אז זכור איפשהו גם הזמנות שהסתיימו.</li><li>יש קונים שלא חוזרים. הוסף <code>expiresAt</code> ו-job שמשחרר שריונים ישנים. אינדקס TTL מוחק מסמכים שלמים, והוא לא יחזיר את המלאי.</li><li>מוצר חם אחד הוא מסמך אחד, והכתיבות אליו מחכות זו לזו. במבצע גדול פצל את המלאי לכמה מסמכים (<code>ssd#1</code> עד <code>ssd#10</code>) ובחר אחד באקראי.</li></ul>`
  }
}
);
