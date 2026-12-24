/* Dojo katas: JavaScript and TypeScript. Type-checked by TypeScript 6 (strict), run by the browser with virtual time. Format: CONTENT_SCHEMA.md, "Katas". */
window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };
INFRA.katas = INFRA.katas || [];
INFRA.katas.push(
{
  id: "js-order-totals", track: "js", level: 1, kind: "write", minutes: 15,
  title: { en: "Order totals with array methods, without changing the input", he: "סיכום הזמנות עם array methods, בלי לשנות את הקלט" },
  why: { en: "Half of backend code is this: take a list, filter it, group it, add it up. The bugs come from code that quietly changes a list somebody else is still using.", he: "חצי מקוד ה-backend הוא בדיוק זה: לקחת רשימה, לסנן, לקבץ ולסכם. הבאגים מגיעים מקוד שמשנה בשקט רשימה שמישהו אחר עדיין משתמש בה." },
  learn: {
    en: `<p>Three methods return something new and leave the array alone:</p>
<pre>const pods = [
  { name: "api-1", node: "n1", mb: 300 },
  { name: "db-1", node: "n2", mb: 900 },
  { name: "api-2", node: "n1", mb: 200 }
];
pods.filter(p =&gt; p.mb &gt;= 300)            // api-1 and db-1
pods.map(p =&gt; p.name)                    // ["api-1", "db-1", "api-2"]
pods.reduce((sum, p) =&gt; sum + p.mb, 0)   // 1400, and 0 for an empty array</pre>
<p><b>Grouping.</b> <code>Map.groupBy</code> gives a <code>Map</code> from a key to the items with that key. Spread it to get pairs:</p>
<pre>const byNode = Map.groupBy(pods, p =&gt; p.node);
[...byNode].map(([node, list]) =&gt; node + ": " + list.length)   // ["n1: 2", "n2: 1"]</pre>
<p><b>Sorting.</b> The compare function returns a negative number when <code>a</code> comes first. Use <code>||</code> for the second rule: <code>(a, b) =&gt; a.mb - b.mb || (a.name &lt; b.name ? -1 : 1)</code>. Careful: <code>sort</code> changes the array itself. <code>toSorted</code> returns a new one.</p>
<p><b>Changing one field.</b> Spread copies the fields, and what comes after wins: <code>{ ...pod, node: "n3" }</code> is a new object, and <code>pod</code> stays as it was.</p>`,
    he: `<p>שלוש מתודות מחזירות משהו חדש ולא נוגעות במערך:</p>
<pre>const pods = [
  { name: "api-1", node: "n1", mb: 300 },
  { name: "db-1", node: "n2", mb: 900 },
  { name: "api-2", node: "n1", mb: 200 }
];
pods.filter(p =&gt; p.mb &gt;= 300)            // api-1 and db-1
pods.map(p =&gt; p.name)                    // ["api-1", "db-1", "api-2"]
pods.reduce((sum, p) =&gt; sum + p.mb, 0)   // 1400, and 0 for an empty array</pre>
<p><b>קיבוץ.</b> הפונקציה <code>Map.groupBy</code> מחזירה <code>Map</code> ממפתח אל האיברים עם המפתח הזה. עם spread מקבלים זוגות:</p>
<pre>const byNode = Map.groupBy(pods, p =&gt; p.node);
[...byNode].map(([node, list]) =&gt; node + ": " + list.length)   // ["n1: 2", "n2: 1"]</pre>
<p><b>מיון.</b> פונקציית ההשוואה מחזירה מספר שלילי כש-<code>a</code> בא קודם. לכלל השני משתמשים ב-<code>||</code>: <code>(a, b) =&gt; a.mb - b.mb || (a.name &lt; b.name ? -1 : 1)</code>. שים לב: המתודה <code>sort</code> משנה את המערך עצמו, ו-<code>toSorted</code> מחזירה מערך חדש.</p>
<p><b>שינוי של שדה אחד.</b> פעולת spread מעתיקה את השדות, ומה שבא אחריה מנצח: הביטוי <code>{ ...pod, node: "n3" }</code> הוא אובייקט חדש, ו-<code>pod</code> נשאר כמו שהיה.</p>`
  },
  task: {
    en: `<p>Write three functions in <code>orders.ts</code>. Prices are whole numbers, in cents.</p><ul><li><code>orderTotal(order)</code>: the sum of <code>qty * price</code> over the lines. An order without lines is <code>0</code>.</li><li><code>totalsByCustomer(orders)</code>: one object <code>{ customer, orders, total }</code> per customer, where <code>orders</code> is the number of orders. Skip cancelled orders. A customer who has only cancelled orders doesn't appear. The biggest total comes first, and equal totals go by customer name, A to Z (the names are lowercase English).</li><li><code>setStatus(orders, id, status)</code>: a new array in the same order, where the order with this <code>id</code> has the new status. The other orders are the same objects as before, not copies. An unknown <code>id</code> changes nothing.</li></ul><p>Never change the input. The tests freeze it, so a change throws an error.</p>`,
    he: `<p>כתוב שלוש פונקציות ב-<code>orders.ts</code>. המחירים הם מספרים שלמים, בסנטים.</p><ul><li>הפונקציה <code>orderTotal(order)</code>: הסכום של <code>qty * price</code> על כל השורות. הזמנה בלי שורות היא <code>0</code>.</li><li>הפונקציה <code>totalsByCustomer(orders)</code>: אובייקט אחד <code>{ customer, orders, total }</code> לכל לקוח, כש-<code>orders</code> הוא מספר ההזמנות. דלג על הזמנות שבוטלו (cancelled). לקוח שיש לו רק הזמנות שבוטלו לא מופיע. הסכום הגדול בא קודם, וסכומים שווים ממוינים לפי שם הלקוח, מ-A עד Z (השמות באותיות קטנות באנגלית).</li><li>הפונקציה <code>setStatus(orders, id, status)</code>: מערך חדש באותו סדר, שבו להזמנה עם ה-<code>id</code> הזה יש את ה-status החדש. שאר ההזמנות הן אותם אובייקטים כמו קודם, ולא העתקים. אם ה-<code>id</code> לא קיים, שום דבר לא משתנה.</li></ul><p>אף פעם אל תשנה את הקלט. הטסטים מקפיאים אותו (freeze), ולכן שינוי זורק שגיאה.</p>`
  },
  files: { "orders.ts": `export type Status = "open" | "paid" | "cancelled";
export interface Line { sku: string; qty: number; price: number }
export interface Order { id: number; customer: string; status: Status; lines: Line[] }
export interface CustomerTotal { customer: string; orders: number; total: number }

export function orderTotal(order: Order): number {
  return 0;
}

export function totalsByCustomer(orders: Order[]): CustomerTotal[] {
  return [];
}

export function setStatus(orders: Order[], id: number, status: Status): Order[] {
  return orders;
}
` },
  tests: { "orders.test.ts": `import { test } from "node:test";
import assert from "node:assert/strict";
import { orderTotal, setStatus, totalsByCustomer, type Order } from "./orders.ts";

function freeze<T>(value: T): T {
  if (value && typeof value === "object") {
    Object.values(value).forEach(freeze);
    Object.freeze(value);
  }
  return value;
}

const orders: Order[] = freeze([
  { id: 1, customer: "noa", status: "paid", lines: [{ sku: "ssd", qty: 2, price: 5000 }, { sku: "cable", qty: 3, price: 500 }] },
  { id: 2, customer: "dana", status: "open", lines: [{ sku: "fan", qty: 1, price: 2000 }] },
  { id: 3, customer: "avi", status: "paid", lines: [{ sku: "rack", qty: 1, price: 11500 }] },
  { id: 4, customer: "dana", status: "cancelled", lines: [{ sku: "rack", qty: 9, price: 11500 }] },
  { id: 5, customer: "dana", status: "paid", lines: [{ sku: "ssd", qty: 3, price: 5000 }] },
  { id: 6, customer: "gil", status: "cancelled", lines: [{ sku: "fan", qty: 1, price: 2000 }] },
  { id: 7, customer: "eli", status: "open", lines: [] }
]);

test("orderTotal adds qty * price", () => {
  assert.equal(orderTotal(orders[0]), 11500);
});

test("an order without lines is 0", () => {
  assert.equal(orderTotal(orders[6]), 0);
});

test("totalsByCustomer: biggest first, equal totals by name, no cancelled orders", () => {
  assert.deepEqual(totalsByCustomer(orders), [
    { customer: "dana", orders: 2, total: 17000 },
    { customer: "avi", orders: 1, total: 11500 },
    { customer: "noa", orders: 1, total: 11500 },
    { customer: "eli", orders: 1, total: 0 }
  ]);
});

test("totalsByCustomer of nothing is an empty list", () => {
  assert.deepEqual(totalsByCustomer([]), []);
});

test("setStatus changes one order and keeps the place", () => {
  const next = setStatus(orders, 2, "paid");
  assert.deepEqual(next.map(o => o.id), [1, 2, 3, 4, 5, 6, 7]);
  assert.deepEqual(next[1], { ...orders[1], status: "paid" });
  assert.equal(orders[1].status, "open", "the original order changed");
});

test("setStatus keeps the other orders as the same objects", () => {
  const next = setStatus(orders, 2, "paid");
  assert.notEqual(next[1], orders[1], "order 2 must be a new object");
  for (const i of [0, 2, 3, 4, 5, 6]) assert.ok(next[i] === orders[i], "order " + orders[i].id + " was copied");
});

test("setStatus with an unknown id changes nothing", () => {
  assert.deepEqual(setStatus(orders, 99, "paid"), orders);
});
` },
  solution: { "orders.ts": `export type Status = "open" | "paid" | "cancelled";
export interface Line { sku: string; qty: number; price: number }
export interface Order { id: number; customer: string; status: Status; lines: Line[] }
export interface CustomerTotal { customer: string; orders: number; total: number }

export function orderTotal(order: Order): number {
  return order.lines.reduce((sum, line) => sum + line.qty * line.price, 0);
}

export function totalsByCustomer(orders: Order[]): CustomerTotal[] {
  const active = orders.filter(order => order.status !== "cancelled");
  return [...Map.groupBy(active, order => order.customer)]
    .map(([customer, list]) => ({
      customer,
      orders: list.length,
      total: list.reduce((sum, order) => sum + orderTotal(order), 0)
    }))
    .sort((a, b) => b.total - a.total || (a.customer < b.customer ? -1 : 1));
}

export function setStatus(orders: Order[], id: number, status: Status): Order[] {
  return orders.map(order => (order.id === id ? { ...order, status } : order));
}
` },
  hints: [
    { en: `<code>orderTotal</code> is one <code>reduce</code> over <code>order.lines</code> that starts from <code>0</code>.`, he: `הפונקציה <code>orderTotal</code> היא <code>reduce</code> אחד על <code>order.lines</code> שמתחיל מ-<code>0</code>.` },
    { en: `For the totals: filter, then group by customer, then turn every pair into an object, then sort. In the last step, <code>b.total - a.total</code> puts the biggest first.`, he: `בשביל הסיכומים: סנן, אחר כך קבץ לפי לקוח, הפוך כל זוג לאובייקט, ובסוף מיין. בשלב האחרון <code>b.total - a.total</code> שם את הגדול קודם.` },
    { en: `<code>setStatus</code> is a <code>map</code> that returns <code>{ ...order, status }</code> for the right id, and <code>order</code> itself for all the others.`, he: `הפונקציה <code>setStatus</code> היא <code>map</code> שמחזיר <code>{ ...order, status }</code> ל-id הנכון, ואת <code>order</code> עצמו לכל האחרים.` }
  ],
  lessons: ["lang-js-ts-backend"],
  after: {
    en: `<ul><li>Spread is a shallow copy: <code>{ ...order }</code> still shares the same <code>lines</code> array. To change a line, copy every level on the way to it, or use <code>structuredClone</code> when you really need a full copy.</li><li>Keeping the untouched objects is not only about speed. React and memoized selectors compare with <code>===</code>, so a needless copy means a needless render.</li><li><code>sort()</code> without a compare function sorts by text: <code>[10, 9, 1].sort()</code> gives <code>[1, 10, 9]</code>.</li><li><code>Map.groupBy</code> and <code>toSorted</code> are quite new: Node.js has them from 21 and 20. A plain object as a map also has a trap: a key named <code>__proto__</code> doesn't behave like other keys. A <code>Map</code> is safe.</li></ul>`,
    he: `<ul><li>פעולת spread היא העתקה רדודה: גם ב-<code>{ ...order }</code> מערך ה-<code>lines</code> משותף. כדי לשנות שורה, העתק כל רמה בדרך אליה, או השתמש ב-<code>structuredClone</code> כשבאמת צריך העתק מלא.</li><li>השמירה על האובייקטים שלא השתנו היא לא רק עניין של מהירות. ספריות כמו React משוות עם <code>===</code>, ולכן העתק מיותר הוא render מיותר.</li><li>המתודה <code>sort()</code> בלי פונקציית השוואה ממיינת לפי טקסט: הביטוי <code>[10, 9, 1].sort()</code> מחזיר <code>[1, 10, 9]</code>.</li><li>הפונקציות <code>Map.groupBy</code> ו-<code>toSorted</code> די חדשות: הן קיימות ב-Node.js מגרסאות 21 ו-20. גם באובייקט רגיל בתור map יש מלכודת: מפתח בשם <code>__proto__</code> לא מתנהג כמו מפתחות אחרים. עם <code>Map</code> אין את הבעיה הזאת.</li></ul>`
  }
},
{
  id: "js-missing-await", track: "js", level: 1, kind: "fix", minutes: 15,
  title: { en: "The deploy script that always says OK: missing await", he: "סקריפט ה-deploy שתמיד אומר OK: חסר await" },
  why: { en: "The pipeline is green, the report is empty, and nothing was deployed. A promise that nobody waits for is the most common bug in JavaScript tools.", he: "ה-pipeline ירוק, הדוח ריק, ושום דבר לא עלה. promise שאף אחד לא מחכה לו הוא הבאג הנפוץ ביותר בכלים שכתובים ב-JavaScript." },
  learn: {
    en: `<p>An <code>async</code> function returns a promise at once. The value, or the error, comes later. <code>await</code> waits for it. Without <code>await</code> three things go wrong:</p>
<p><b>1. <code>try</code> doesn't catch.</b> The promise leaves the block before it fails:</p>
<pre>async function read() {
  try { return load(); }         // a failure of load() skips the catch
  catch { return "default"; }
}
async function read() {
  try { return await load(); }   // now the catch works</pre>
<p><b>2. <code>forEach</code> doesn't wait.</b> It ignores the promises that its callback returns. Use a loop, or start all of them and wait for all of them:</p>
<pre>for (const f of files) await upload(f);                       // one after the other
const sizes = await Promise.all(files.map(f =&gt; upload(f)));   // together; sizes are in the order of files</pre>
<p><code>Promise.all</code> fails on the first error. To collect the errors, catch inside the callback, or use <code>Promise.allSettled</code>.</p>
<p><b>3. A <code>catch</code> that only logs hides the failure.</b> The caller thinks that all is well. Add information and throw again:</p>
<pre>catch (err) { throw new Error("could not read the config", { cause: err }); }</pre>`,
    he: `<p>פונקציית <code>async</code> מחזירה promise מיד. הערך, או השגיאה, מגיעים אחר כך. המילה <code>await</code> מחכה להם. בלי <code>await</code> שלושה דברים משתבשים:</p>
<p><b>1. ה-<code>try</code> לא תופס.</b> ה-promise יוצא מהבלוק לפני שהוא נכשל:</p>
<pre>async function read() {
  try { return load(); }         // a failure of load() skips the catch
  catch { return "default"; }
}
async function read() {
  try { return await load(); }   // now the catch works</pre>
<p><b>2. המתודה <code>forEach</code> לא מחכה.</b> היא מתעלמת מה-promise-ים שה-callback מחזיר. השתמש בלולאה, או הפעל את כולם ביחד וחכה לכולם:</p>
<pre>for (const f of files) await upload(f);                       // one after the other
const sizes = await Promise.all(files.map(f =&gt; upload(f)));   // together; sizes are in the order of files</pre>
<p>הפונקציה <code>Promise.all</code> נכשלת בשגיאה הראשונה. כדי לאסוף את השגיאות, תפוס אותן בתוך ה-callback, או השתמש ב-<code>Promise.allSettled</code>.</p>
<p><b>3. בלוק <code>catch</code> שרק כותב ללוג מסתיר את הכישלון.</b> הקורא חושב שהכול בסדר. הוסף מידע וזרוק שוב:</p>
<pre>catch (err) { throw new Error("could not read the config", { cause: err }); }</pre>`
  },
  task: {
    en: `<p>Fix <code>deploy.ts</code>. Keep the names and the types:</p><ul><li><code>versionOf(api, name)</code> returns the current version, or <code>"unknown"</code> when the API fails.</li><li><code>deployAll(api, names)</code> deploys every service and returns only after all of them finished. One failure doesn't stop the others. <code>done</code> has <code>{ name, version }</code> and <code>failed</code> has <code>{ name, reason }</code>, where <code>reason</code> is the message of the error. Both lists are in the order of <code>names</code>, no matter who finished first. You may deploy one by one or all together.</li><li><code>publish(api, report)</code> saves the report. If that fails, it throws an <code>Error</code> with the message <code>could not save the report</code> and with the original error as its <code>cause</code>.</li></ul><p>The API always fails with an <code>Error</code>.</p>`,
    he: `<p>תקן את <code>deploy.ts</code>. השאר את השמות ואת הטיפוסים:</p><ul><li>הפונקציה <code>versionOf(api, name)</code> מחזירה את הגרסה הנוכחית, או <code>"unknown"</code> כשה-API נכשל.</li><li>הפונקציה <code>deployAll(api, names)</code> עושה deploy לכל השירותים, וחוזרת רק אחרי שכולם סיימו. כישלון של אחד לא עוצר את האחרים. ברשימה <code>done</code> יש <code>{ name, version }</code>, וברשימה <code>failed</code> יש <code>{ name, reason }</code>, כש-<code>reason</code> הוא ההודעה של השגיאה. שתי הרשימות לפי הסדר של <code>names</code>, בלי קשר למי סיים ראשון. מותר לעשות deploy אחד אחרי השני או לכולם ביחד.</li><li>הפונקציה <code>publish(api, report)</code> שומרת את הדוח. אם השמירה נכשלת, היא זורקת <code>Error</code> עם ההודעה <code>could not save the report</code>, ועם השגיאה המקורית בתור <code>cause</code>.</li></ul><p>ה-API תמיד נכשל עם <code>Error</code>.</p>`
  },
  files: { "deploy.ts": `export interface Report {
  done: { name: string; version: string }[];
  failed: { name: string; reason: string }[];
}

export interface Api {
  currentVersion(name: string): Promise<string>;
  deploy(name: string): Promise<string>; // gives the new version
  save(report: Report): Promise<void>;
}

export async function versionOf(api: Api, name: string): Promise<string> {
  try {
    return api.currentVersion(name);
  } catch {
    return "unknown";
  }
}

export async function deployAll(api: Api, names: string[]): Promise<Report> {
  const report: Report = { done: [], failed: [] };
  names.forEach(async name => {
    try {
      const version = await api.deploy(name);
      report.done.push({ name, version });
    } catch (err) {
      report.failed.push({ name, reason: (err as Error).message });
    }
  });
  return report;
}

export async function publish(api: Api, report: Report): Promise<void> {
  try {
    await api.save(report);
  } catch {
    console.log("could not save the report");
  }
}
` },
  tests: { "deploy.test.ts": `import { test } from "node:test";
import assert from "node:assert/strict";
import { setTimeout as sleep } from "node:timers/promises";
import { deployAll, publish, versionOf, type Api } from "./deploy.ts";

// every service takes a different time, and "pay" and "mail" fail
const ms: Record<string, number> = { web: 300, pay: 20, cart: 100, mail: 200, auth: 5 };
const api: Api = {
  async currentVersion(name) {
    await sleep(10);
    if (name === "pay") throw new Error("HTTP 503");
    return "v1";
  },
  async deploy(name) {
    await sleep(ms[name]);
    if (name === "pay") throw new Error("image not found");
    if (name === "mail") throw new Error("quota exceeded");
    return "v2-" + name;
  },
  async save() {
    await sleep(10);
    throw new Error("disk full");
  }
};

test("versionOf returns the version", async () => {
  assert.equal(await versionOf(api, "web"), "v1");
});

test("versionOf is unknown when the API fails", async () => {
  assert.equal(await versionOf(api, "pay"), "unknown");
});

test("deployAll waits for every service and keeps the order of the names", async () => {
  const report = await deployAll(api, ["web", "cart", "auth"]);
  assert.deepEqual(report, {
    done: [{ name: "web", version: "v2-web" }, { name: "cart", version: "v2-cart" }, { name: "auth", version: "v2-auth" }],
    failed: []
  });
});

test("one failure doesn't stop the others", async () => {
  const report = await deployAll(api, ["mail", "pay", "web"]);
  assert.deepEqual(report.done, [{ name: "web", version: "v2-web" }]);
  assert.deepEqual(report.failed, [
    { name: "mail", reason: "quota exceeded" },
    { name: "pay", reason: "image not found" }
  ]);
});

test("publish tells the caller about a failure, with the cause", async () => {
  await assert.rejects(publish(api, { done: [], failed: [] }), (err: Error) => {
    assert.equal(err.message, "could not save the report");
    assert.equal((err.cause as Error | undefined)?.message, "disk full", "err.cause must be the original error");
    return true;
  });
});

test("publish is quiet when the report was saved", async () => {
  await publish({ ...api, save: async () => {} }, { done: [], failed: [] });
});
` },
  solution: { "deploy.ts": `export interface Report {
  done: { name: string; version: string }[];
  failed: { name: string; reason: string }[];
}

export interface Api {
  currentVersion(name: string): Promise<string>;
  deploy(name: string): Promise<string>; // gives the new version
  save(report: Report): Promise<void>;
}

export async function versionOf(api: Api, name: string): Promise<string> {
  try {
    return await api.currentVersion(name);
  } catch {
    return "unknown";
  }
}

export async function deployAll(api: Api, names: string[]): Promise<Report> {
  const results = await Promise.allSettled(names.map(name => api.deploy(name)));
  const report: Report = { done: [], failed: [] };
  results.forEach((result, i) => {
    if (result.status === "fulfilled") report.done.push({ name: names[i], version: result.value });
    else report.failed.push({ name: names[i], reason: result.reason.message });
  });
  return report;
}

export async function publish(api: Api, report: Report): Promise<void> {
  try {
    await api.save(report);
  } catch (err) {
    throw new Error("could not save the report", { cause: err });
  }
}
` },
  hints: [
    { en: `In <code>versionOf</code> one word is missing. In <code>publish</code> the <code>catch</code> has to throw.`, he: `ב-<code>versionOf</code> חסרה מילה אחת. ב-<code>publish</code> ה-<code>catch</code> צריך לזרוק.` },
    { en: `In <code>deployAll</code>, replace <code>forEach</code>. The short way is a <code>for ... of</code> loop with <code>await</code> inside.`, he: `ב-<code>deployAll</code>, החלף את ה-<code>forEach</code>. הדרך הקצרה היא לולאת <code>for ... of</code> עם <code>await</code> בפנים.` },
    { en: `To deploy together: <code>await Promise.allSettled(names.map(name =&gt; api.deploy(name)))</code>. The results are in the order of <code>names</code>, so fill the two lists from them only at the end.`, he: `כדי לעשות deploy לכולם ביחד: <code>await Promise.allSettled(names.map(name =&gt; api.deploy(name)))</code>. התוצאות מגיעות לפי הסדר של <code>names</code>, ולכן מלא מהן את שתי הרשימות רק בסוף.` }
  ],
  lessons: ["pr-async-await", "lang-js-ts-backend"],
  after: {
    en: `<ul><li>Let the linter find these. The typescript-eslint rules are <code>no-floating-promises</code>, <code>no-misused-promises</code> (it catches <code>forEach(async ...)</code>) and <code>return-await</code>. They need type information, so check that your config turns it on.</li><li>Since Node.js 15 a rejected promise that nobody handles ends the process with exit code 1. A caught error that is only logged ends with exit code 0, and the pipeline stays green. That is worse.</li><li>"All together" means exactly that: 200 services give 200 calls at once. In real life put a limit on it.</li><li><code>cause</code> keeps the original error with its stack, and Node.js prints the whole chain. A message such as <code>"failed: " + err</code> loses the stack.</li></ul>`,
    he: `<ul><li>תן ל-linter למצוא אותם. הכללים של typescript-eslint הם <code>no-floating-promises</code>, <code>no-misused-promises</code> (שתופס <code>forEach(async ...)</code>) ו-<code>return-await</code>. הם צריכים מידע על טיפוסים, אז בדוק שההגדרות שלך מפעילות אותו.</li><li>מאז Node.js 15, כש-promise נכשל ואף אחד לא מטפל בו, התהליך נגמר עם exit code 1. שגיאה שתפסו ורק כתבו ללוג נגמרת עם exit code 0, וה-pipeline נשאר ירוק. זה גרוע יותר.</li><li>המשמעות של "כולם ביחד" היא בדיוק זאת: 200 שירותים הם 200 קריאות בבת אחת. בחיים האמיתיים שמים על זה מגבלה.</li><li>השדה <code>cause</code> שומר את השגיאה המקורית עם ה-stack שלה, ו-Node.js מדפיס את כל השרשרת. הודעה כמו <code>"failed: " + err</code> מאבדת את ה-stack.</li></ul>`
  }
},
{
  id: "js-deploy-union", track: "js", level: 2, kind: "write", minutes: 20,
  title: { en: "Deploy states that can't lie: unions and an exhaustive switch", he: "מצבי deploy שלא יכולים לשקר: union ו-switch שמכסה הכול" },
  why: { en: "A type with ten optional fields allows a deploy that is done, failed and still running. Model the real states, and the compiler finds the place you forgot when somebody adds one more.", he: "טיפוס עם עשרה שדות אופציונליים מרשה deploy שגם הסתיים, גם נכשל וגם עדיין רץ. אם ממדלים את המצבים האמיתיים, הקומפיילר מוצא את המקום ששכחת כשמישהו מוסיף עוד מצב." },
  learn: {
    en: `<p>A <b>discriminated union</b> is a list of shapes with one shared field that has a different literal in each. Checking that field tells TypeScript which shape you hold:</p>
<pre>type Probe =
  | { kind: "http"; path: string }
  | { kind: "tcp"; port: number };

function show(p: Probe): string {
  switch (p.kind) {
    case "http": return "GET " + p.path;    // here p.port is a compile error
    case "tcp": return "port " + p.port;
    default: return unreachable(p);
  }
}</pre>
<p><b>Exhaustive</b> means that every member has a case. After all the cases nothing is left, so in <code>default</code> the type of <code>p</code> is <code>never</code>. This function accepts only <code>never</code>:</p>
<pre>function unreachable(x: never): never {
  throw new Error("unexpected: " + JSON.stringify(x));
}</pre>
<p>If somebody adds <code>{ kind: "exec"; command: string }</code> to the union, <code>p</code> is no longer <code>never</code> there, and <code>show</code> stops compiling until it gets a new case. A <code>default</code> that returns some value would hide the problem.</p>
<p>A <b>reducer</b> is a function <code>(state, event) =&gt; new state</code>. It doesn't change the old state.</p>`,
    he: `<p>טיפוס <b>discriminated union</b> הוא רשימה של צורות עם שדה משותף אחד, שיש לו literal אחר בכל צורה. בדיקה של השדה הזה אומרת ל-TypeScript איזו צורה יש לך ביד:</p>
<pre>type Probe =
  | { kind: "http"; path: string }
  | { kind: "tcp"; port: number };

function show(p: Probe): string {
  switch (p.kind) {
    case "http": return "GET " + p.path;    // here p.port is a compile error
    case "tcp": return "port " + p.port;
    default: return unreachable(p);
  }
}</pre>
<p>המילה <b>exhaustive</b> אומרת שלכל צורה יש case. אחרי כל ה-case-ים לא נשאר כלום, ולכן בתוך <code>default</code> הטיפוס של <code>p</code> הוא <code>never</code>. הפונקציה הזאת מקבלת רק <code>never</code>:</p>
<pre>function unreachable(x: never): never {
  throw new Error("unexpected: " + JSON.stringify(x));
}</pre>
<p>אם מישהו מוסיף ל-union את <code>{ kind: "exec"; command: string }</code>, אז <code>p</code> כבר לא <code>never</code> שם, ו-<code>show</code> מפסיקה להתקמפל עד שיש לה case חדש. בלוק <code>default</code> שמחזיר ערך כלשהו היה מסתיר את הבעיה.</p>
<p>פונקציית <b>reducer</b> היא <code>(state, event) =&gt; new state</code>. היא לא משנה את המצב הישן.</p>`
  },
  task: {
    en: `<p><code>events.ts</code> is given. Work in <code>deploy.ts</code>:</p><ul><li>Turn <code>Deploy</code> into a union of exactly four shapes, by <code>status</code>: <code>"pending"</code> (nothing else), <code>"running"</code> (<code>startedAt</code>, <code>ready</code>, <code>total</code>), <code>"done"</code> (<code>startedAt</code>, <code>finishedAt</code>), <code>"failed"</code> (<code>startedAt</code>, <code>finishedAt</code>, <code>reason</code>). No optional fields. <code>reason</code> is a string and the rest are numbers.</li><li><code>step(deploy, event)</code> returns the next state. <code>start</code>: pending becomes running, with 0 of 0. <code>progress</code>: running gets the new <code>ready</code> and <code>total</code>. <code>succeed</code> and <code>fail</code>: running becomes done or failed, and <code>finishedAt</code> is the time of the event. An event that doesn't fit the status returns the same object, unchanged.</li><li><code>describe(deploy)</code> returns <code>waiting</code>, <code>3/5 ready</code>, <code>done in 42s</code> or <code>failed after 42s: no space</code>. Times are in milliseconds. Round the seconds with <code>Math.round</code>.</li><li><code>step</code> must be exhaustive over the events: if a new event type is added to <code>events.ts</code>, then <code>deploy.ts</code> must not compile.</li></ul>`,
    he: `<p>הקובץ <code>events.ts</code> נתון. עבוד ב-<code>deploy.ts</code>:</p><ul><li>הפוך את <code>Deploy</code> ל-union של ארבע צורות בדיוק, לפי <code>status</code>: <code>"pending"</code> (בלי שום דבר נוסף), <code>"running"</code> (עם <code>startedAt</code>, <code>ready</code>, <code>total</code>), <code>"done"</code> (עם <code>startedAt</code>, <code>finishedAt</code>), <code>"failed"</code> (עם <code>startedAt</code>, <code>finishedAt</code>, <code>reason</code>). בלי שדות אופציונליים. השדה <code>reason</code> הוא string וכל השאר מספרים.</li><li>הפונקציה <code>step(deploy, event)</code> מחזירה את המצב הבא. האירוע <code>start</code>: מצב pending הופך ל-running, עם 0 מתוך 0. האירוע <code>progress</code>: מצב running מקבל את <code>ready</code> ו-<code>total</code> החדשים. האירועים <code>succeed</code> ו-<code>fail</code>: מצב running הופך ל-done או ל-failed, והשדה <code>finishedAt</code> הוא הזמן של האירוע. אירוע שלא מתאים ל-status מחזיר את אותו אובייקט, בלי שינוי.</li><li>הפונקציה <code>describe(deploy)</code> מחזירה <code>waiting</code>, <code>3/5 ready</code>, <code>done in 42s</code> או <code>failed after 42s: no space</code>. הזמנים באלפיות שנייה. עגל את השניות עם <code>Math.round</code>.</li><li>הפונקציה <code>step</code> חייבת לכסות את כל האירועים: אם מוסיפים סוג אירוע חדש ל-<code>events.ts</code>, אסור ש-<code>deploy.ts</code> יתקמפל.</li></ul>`
  },
  open: "deploy.ts",
  given: { "events.ts": `// What the cluster tells us. "at" is a time in milliseconds.
export type DeployEvent =
  | { type: "start"; at: number }
  | { type: "progress"; ready: number; total: number }
  | { type: "succeed"; at: number }
  | { type: "fail"; at: number; reason: string };
` },
  files: { "deploy.ts": `import type { DeployEvent } from "./events.ts";

export type Deploy = {
  status: string;
  startedAt?: number;
  finishedAt?: number;
  ready?: number;
  total?: number;
  reason?: string;
};

export function step(deploy: Deploy, event: DeployEvent): Deploy {
  switch (event.type) {
    case "start":
      return { ...deploy, status: "running", startedAt: event.at };
    default:
      return deploy;
  }
}

export function describe(deploy: Deploy): string {
  return deploy.status;
}
` },
  tests: { "deploy.test.ts": `import { test } from "node:test";
import assert from "node:assert/strict";
import { describe, step, type Deploy } from "./deploy.ts";

const pending: Deploy = { status: "pending" };
const running: Deploy = { status: "running", startedAt: 1000, ready: 3, total: 5 };
const done: Deploy = { status: "done", startedAt: 1000, finishedAt: 43000 };
const failed: Deploy = { status: "failed", startedAt: 1000, finishedAt: 43400, reason: "no space" };

test("start: pending becomes running, 0 of 0", () => {
  assert.deepEqual(step(pending, { type: "start", at: 1000 }), { status: "running", startedAt: 1000, ready: 0, total: 0 });
});

test("progress updates the counts and keeps the start time", () => {
  assert.deepEqual(step(running, { type: "progress", ready: 4, total: 6 }), { status: "running", startedAt: 1000, ready: 4, total: 6 });
  assert.deepEqual(running, { status: "running", startedAt: 1000, ready: 3, total: 5 }, "the old state changed");
});

test("succeed: running becomes done, without the counts", () => {
  assert.deepEqual(step(running, { type: "succeed", at: 43000 }), done);
});

test("fail: running becomes failed, with the reason", () => {
  assert.deepEqual(step(running, { type: "fail", at: 43400, reason: "no space" }), failed);
});

test("an event that doesn't fit returns the same object", () => {
  assert.ok(step(pending, { type: "progress", ready: 1, total: 2 }) === pending, "progress on pending");
  assert.ok(step(pending, { type: "succeed", at: 1 }) === pending, "succeed on pending");
  assert.ok(step(running, { type: "start", at: 9 }) === running, "start on running");
  assert.ok(step(done, { type: "fail", at: 9, reason: "late" }) === done, "fail on done");
  assert.ok(step(failed, { type: "succeed", at: 9 }) === failed, "succeed on failed");
});

test("describe", () => {
  assert.equal(describe(pending), "waiting");
  assert.equal(describe(running), "3/5 ready");
  assert.equal(describe(done), "done in 42s");
  assert.equal(describe(failed), "failed after 42s: no space");
});
` },
  lib: {
    // compiles extra code next to the student's files. A line under @ts-expect-error that compiles is reported by its text.
    async compile(T, code, over) {
      const r = await T.run(Object.assign({ "types.test.ts": code + `\nimport { test } from "node:test";\ntest("types", () => {});\n` }, over));
      if (r.stage !== "build") return;
      const lines = code.split("\n");
      T.fail(r.diags.map(d => d.file === "types.test.ts" && d.id === "TS2578" ? `this must be a compile error, but it is accepted:\n    ${(lines[d.line] || "").trim()}` : d.file === "types.test.ts" ? `this must compile:\n    ${(lines[d.line - 1] || "").trim()}\n  ${d.message}` : `${d.file}(${d.line}): ${d.message}`).join("\n"));
    }
  },
  checks: [
    { t: { en: "Impossible states don't compile", he: "מצבים בלתי אפשריים לא מתקמפלים" }, run: (T) => INFRA.katas.find(k => k.id === "js-deploy-union").lib.compile(T, `import type { Deploy } from "./deploy.ts";
export const ok: Deploy[] = [{ status: "pending" }, { status: "running", startedAt: 1, ready: 0, total: 0 }, { status: "done", startedAt: 1, finishedAt: 2 }, { status: "failed", startedAt: 1, finishedAt: 2, reason: "x" }];
// @ts-expect-error
export const a: Deploy = { status: "paused" };
// @ts-expect-error
export const b: Deploy = { status: "running" };
// @ts-expect-error
export const c: Deploy = { status: "done", startedAt: 1 };
// @ts-expect-error
export const d: Deploy = { status: "failed", startedAt: 1, finishedAt: 2 };
// @ts-expect-error
export const e: Deploy = { status: "pending", startedAt: 1 };
// @ts-expect-error
export const f = (d: Deploy) => d.reason;
export const g = (d: Deploy): string => d.status === "failed" ? d.reason : "";`) },
    { t: { en: "A new event type in <code>events.ts</code> stops <code>deploy.ts</code> from compiling", he: "סוג אירוע חדש ב-<code>events.ts</code> עוצר את הקומפילציה של <code>deploy.ts</code>" }, run: async (T) => {
      const r = await T.run({ "events.ts": T.src("events.ts").replace("export type DeployEvent =", `export type DeployEvent =\n  | { type: "pause"; at: number }`), "x.test.ts": `import "./deploy.ts";\nimport { test } from "node:test";\ntest("x", () => {});\n` });
      if (r.stage !== "build") T.fail(`we added { type: "pause"; at: number } to DeployEvent, and deploy.ts still compiles. Nobody would notice that step() ignores it`);
      const other = await T.run({ "x.test.ts": `import "./deploy.ts";\nimport { test } from "node:test";\ntest("x", () => {});\n` });
      if (other.stage === "build") T.fail("deploy.ts must compile with the current events first:\n" + other.out);
    } }
  ],
  solution: { "deploy.ts": `import type { DeployEvent } from "./events.ts";

export type Deploy =
  | { status: "pending" }
  | { status: "running"; startedAt: number; ready: number; total: number }
  | { status: "done"; startedAt: number; finishedAt: number }
  | { status: "failed"; startedAt: number; finishedAt: number; reason: string };

function unreachable(x: never): never {
  throw new Error("unexpected: " + JSON.stringify(x));
}

export function step(deploy: Deploy, event: DeployEvent): Deploy {
  switch (event.type) {
    case "start":
      return deploy.status === "pending" ? { status: "running", startedAt: event.at, ready: 0, total: 0 } : deploy;
    case "progress":
      return deploy.status === "running" ? { ...deploy, ready: event.ready, total: event.total } : deploy;
    case "succeed":
      return deploy.status === "running" ? { status: "done", startedAt: deploy.startedAt, finishedAt: event.at } : deploy;
    case "fail":
      return deploy.status === "running"
        ? { status: "failed", startedAt: deploy.startedAt, finishedAt: event.at, reason: event.reason }
        : deploy;
    default:
      return unreachable(event);
  }
}

const seconds = (d: { startedAt: number; finishedAt: number }) => Math.round((d.finishedAt - d.startedAt) / 1000);

export function describe(deploy: Deploy): string {
  switch (deploy.status) {
    case "pending": return "waiting";
    case "running": return \`\${deploy.ready}/\${deploy.total} ready\`;
    case "done": return \`done in \${seconds(deploy)}s\`;
    case "failed": return \`failed after \${seconds(deploy)}s: \${deploy.reason}\`;
    default: return unreachable(deploy);
  }
}
` },
  hints: [
    { en: `Write the four shapes first, one per line, each with its own <code>status</code> literal. The compiler then shows you what to fix.`, he: `קודם כתוב את ארבע הצורות, אחת בשורה, כל אחת עם ה-literal שלה ב-<code>status</code>. אחרי זה הקומפיילר מראה לך מה לתקן.` },
    { en: `In every case of <code>step</code>, check the status and otherwise return <code>deploy</code>: <code>return deploy.status === "running" ? { ... } : deploy;</code>`, he: `בכל case של <code>step</code> בדוק את ה-status, ואחרת החזר את <code>deploy</code>: <code>return deploy.status === "running" ? { ... } : deploy;</code>` },
    { en: `Replace <code>default: return deploy;</code> with <code>default: return unreachable(event);</code>, where <code>unreachable</code> takes a <code>never</code>. Don't spread a running deploy into a done one, or the counts stay.`, he: `החלף את <code>default: return deploy;</code> ב-<code>default: return unreachable(event);</code>, כש-<code>unreachable</code> מקבלת <code>never</code>. אל תעשה spread של מצב running לתוך done, אחרת המונים נשארים.` }
  ],
  lessons: ["ts-platform-toolbox", "lang-js-ts-backend"],
  after: {
    en: `<ul><li>Types disappear at runtime. A webhook with a new event type reaches your code even if the compiler never saw it. Validate at the border (with a schema library such as zod). Then choose: ignore and count unknown events, or fail.</li><li>Throwing in <code>default</code> is right for your own state. For events from outside it can turn a harmless new type into an endless retry of the same message.</li><li>TypeScript checks for extra fields only on a fresh object literal. An object from a variable may carry more fields than its type shows, and <code>JSON.stringify</code> will send them.</li><li>The linter can do the same check without <code>never</code>: the typescript-eslint rule <code>switch-exhaustiveness-check</code>.</li></ul>`,
    he: `<ul><li>הטיפוסים נעלמים בזמן ריצה. webhook עם סוג אירוע חדש מגיע לקוד שלך גם אם הקומפיילר אף פעם לא ראה אותו. בדוק את הקלט בגבול (עם ספריית schema כמו zod). אחרי זה תחליט: להתעלם מאירועים לא מוכרים ולספור אותם, או להיכשל.</li><li>לזרוק שגיאה ב-<code>default</code> זה נכון למצב הפנימי שלך. באירועים מבחוץ, זה יכול להפוך סוג חדש ולא מזיק ל-retry אינסופי של אותה הודעה.</li><li>TypeScript בודק שדות מיותרים רק על object literal טרי. אובייקט שמגיע ממשתנה יכול להכיל יותר שדות ממה שהטיפוס מראה, ו-<code>JSON.stringify</code> ישלח אותם.</li><li>גם ה-linter יודע לעשות את הבדיקה הזאת, בלי <code>never</code>: הכלל <code>switch-exhaustiveness-check</code> של typescript-eslint.</li></ul>`
  }
},
{
  id: "js-inject-deps", track: "js", level: 2, kind: "refactor", minutes: 20,
  title: { en: "A backup job you can test: constructor injection", he: "job של גיבוי שאפשר לבדוק: constructor injection" },
  why: { en: "This class creates its own S3 and Slack clients, so the only way to test the cleanup is to run it against the real bucket. Nobody does, until it deletes the wrong files.", he: "המחלקה הזאת יוצרת לעצמה את הלקוחות של S3 ו-Slack, ולכן הדרך היחידה לבדוק את הניקוי היא להריץ אותו על ה-bucket האמיתי. אף אחד לא עושה את זה, עד שהיא מוחקת את הקבצים הלא נכונים." },
  learn: {
    en: `<p><b>Dependency inversion:</b> the business code says what it needs, with an interface. Somebody else decides which object does it. <b>Constructor injection</b> is the simple way: the objects come in through the constructor.</p>
<pre>// before: nobody can test this without a mail server
class Alerts {
  private mail = new SmtpClient("mail.example.com");
  send(text: string) { return this.mail.deliver("oncall@example.com", text); }
}

// after
export interface Mailer { deliver(to: string, text: string): Promise&lt;void&gt; }
class Alerts {
  constructor(private readonly deps: { mailer: Mailer }) {}
  send(text: string) { return this.deps.mailer.deliver("oncall@example.com", text); }
}</pre>
<p><b>Small interfaces:</b> <code>SmtpClient</code> may have 20 methods. <code>Mailer</code> lists only the one that <code>Alerts</code> calls. TypeScript compares shapes, so <code>SmtpClient</code> fits without <code>implements</code>, and a fake for a test is one line: <code>{ deliver: async () =&gt; {} }</code>.</p>
<p><b>Time is a dependency too.</b> Take <code>now: () =&gt; Date</code> and a test can choose the day.</p>
<p>One place creates the real objects and connects them. It is called the <b>composition root</b>, and it is usually <code>main.ts</code>.</p>`,
    he: `<p><b>העיקרון dependency inversion:</b> הקוד העסקי אומר מה הוא צריך, בעזרת interface. מישהו אחר מחליט איזה אובייקט עושה את זה. הדרך הפשוטה היא <b>constructor injection</b>: האובייקטים נכנסים דרך ה-constructor.</p>
<pre>// before: nobody can test this without a mail server
class Alerts {
  private mail = new SmtpClient("mail.example.com");
  send(text: string) { return this.mail.deliver("oncall@example.com", text); }
}

// after
export interface Mailer { deliver(to: string, text: string): Promise&lt;void&gt; }
class Alerts {
  constructor(private readonly deps: { mailer: Mailer }) {}
  send(text: string) { return this.deps.mailer.deliver("oncall@example.com", text); }
}</pre>
<p><b>ממשקים קטנים:</b> אולי יש ל-<code>SmtpClient</code> איזה 20 מתודות. ב-<code>Mailer</code> יש רק את זאת ש-<code>Alerts</code> קוראת לה. TypeScript משווה צורות, ולכן <code>SmtpClient</code> מתאים בלי <code>implements</code>, ו-fake לטסט הוא שורה אחת: <code>{ deliver: async () =&gt; {} }</code>.</p>
<p><b>גם הזמן הוא תלות.</b> קבל <code>now: () =&gt; Date</code>, והטסט יכול לבחור את היום.</p>
<p>מקום אחד יוצר את האובייקטים האמיתיים ומחבר ביניהם. קוראים לו <b>composition root</b>, ובדרך כלל זה <code>main.ts</code>.</p>`
  },
  task: {
    en: `<p>The behavior is right. Change the structure:</p><ul><li>In <code>backup.ts</code>, export two interfaces: <code>BackupStore</code> with only <code>put</code>, <code>list</code> and <code>remove</code>, and <code>Notifier</code> with only <code>post</code>. Same arguments and results as in <code>clients.ts</code>.</li><li><code>NightlyBackup</code> gets one object in its constructor: <code>new NightlyBackup({ store, notifier, now })</code>, where <code>now</code> is <code>() =&gt; Date</code>.</li><li><code>backup.ts</code> doesn't import <code>clients.ts</code> anymore, not even its types.</li><li>In <code>main.ts</code>, <code>createBackup()</code> connects the real clients: the bucket <code>acme-backups</code>, the channel <code>#ops</code> and the real clock.</li></ul><p>What <code>run(dump)</code> does stays the same: save under <code>db/&lt;date&gt;.sql</code>, keep the 7 newest files, post a message, and on a failure post it and throw the same error. The tests build the class through a cast, so they compile before you finish.</p>`,
    he: `<p>ההתנהגות נכונה. שנה את המבנה:</p><ul><li>ב-<code>backup.ts</code> ייצא שני ממשקים: <code>BackupStore</code> עם <code>put</code>, <code>list</code> ו-<code>remove</code> בלבד, ו-<code>Notifier</code> עם <code>post</code> בלבד. אותם ארגומנטים ואותן תוצאות כמו ב-<code>clients.ts</code>.</li><li>המחלקה <code>NightlyBackup</code> מקבלת אובייקט אחד ב-constructor: <code>new NightlyBackup({ store, notifier, now })</code>, כש-<code>now</code> הוא <code>() =&gt; Date</code>.</li><li>הקובץ <code>backup.ts</code> כבר לא מייבא את <code>clients.ts</code>, אפילו לא את הטיפוסים שלו.</li><li>ב-<code>main.ts</code>, הפונקציה <code>createBackup()</code> מחברת את הלקוחות האמיתיים: ה-bucket בשם <code>acme-backups</code>, הערוץ <code>#ops</code> והשעון האמיתי.</li></ul><p>מה ש-<code>run(dump)</code> עושה לא משתנה: שומרת בשם <code>db/&lt;date&gt;.sql</code>, משאירה את 7 הקבצים החדשים ביותר, שולחת הודעה, ובכישלון שולחת הודעה וזורקת את אותה שגיאה. הטסטים בונים את המחלקה דרך cast, ולכן הם מתקמפלים גם לפני שסיימת.</p>`
  },
  open: "backup.ts",
  given: { "clients.ts": `// The real clients. They need a network, so they fail in a test.
const offline = (what: string): never => {
  throw new Error("no network: " + what);
};

export class S3Store {
  constructor(readonly bucket: string) {}
  async put(key: string, body: string): Promise<void> { offline(\`PUT \${this.bucket}/\${key}\`); }
  async list(prefix: string): Promise<string[]> { return offline(\`LIST \${this.bucket}/\${prefix}\`); }
  async remove(key: string): Promise<void> { offline(\`DELETE \${this.bucket}/\${key}\`); }
  async makePublic(key: string): Promise<void> { offline(\`ACL \${this.bucket}/\${key}\`); }
  async emptyBucket(): Promise<void> { offline(\`DELETE \${this.bucket}/*\`); }
}

export class SlackClient {
  constructor(readonly channel: string) {}
  async post(text: string): Promise<void> { offline(\`POST \${this.channel}\`); }
  async createChannel(name: string): Promise<void> { offline(\`CREATE \${name}\`); }
  async inviteUser(user: string): Promise<void> { offline(\`INVITE \${user}\`); }
}
` },
  files: {
    "backup.ts": `import { S3Store, SlackClient } from "./clients.ts";

const KEEP = 7;

export class NightlyBackup {
  private store = new S3Store("acme-backups");
  private slack = new SlackClient("#ops");

  async run(dump: string): Promise<string> {
    const key = \`db/\${new Date().toISOString().slice(0, 10)}.sql\`;
    let removed = 0;
    try {
      await this.store.put(key, dump);
      const files = (await this.store.list("db/")).sort();
      for (const old of files.slice(0, -KEEP)) {
        await this.store.remove(old);
        removed++;
      }
    } catch (err) {
      await this.slack.post(\`backup failed: \${(err as Error).message}\`);
      throw err;
    }
    await this.slack.post(\`saved \${key}, removed \${removed} old\`);
    return key;
  }
}
`,
    "main.ts": `import { NightlyBackup } from "./backup.ts";

// the composition root: the only place that knows the real clients
export function createBackup(): NightlyBackup {
  return new NightlyBackup();
}
`
  },
  tests: { "backup.test.ts": `import { test } from "node:test";
import assert from "node:assert/strict";
import { NightlyBackup } from "./backup.ts";

// The cast lets this file compile before the constructor has its parameter.
type Job = { run(dump: string): Promise<string> };
const create = (deps: object): Job => new (NightlyBackup as unknown as new (deps: object) => Job)(deps);

function fakes(files: string[] = []) {
  const data = new Map(files.map(f => [f, "old"]));
  const posts: string[] = [];
  return {
    data, posts,
    deps: {
      store: {
        put: async (key: string, body: string) => { data.set(key, body); },
        list: async (prefix: string) => [...data.keys()].filter(k => k.startsWith(prefix)),
        remove: async (key: string) => { data.delete(key); }
      },
      notifier: { post: async (text: string) => { posts.push(text); } },
      now: () => new Date("2026-03-09T01:00:00Z")
    }
  };
}

test("saves the dump under the date of the injected clock", async () => {
  const f = fakes();
  assert.equal(await create(f.deps).run("CREATE TABLE t"), "db/2026-03-09.sql");
  assert.deepEqual([...f.data], [["db/2026-03-09.sql", "CREATE TABLE t"]]);
  assert.deepEqual(f.posts, ["saved db/2026-03-09.sql, removed 0 old"]);
});

test("keeps the 7 newest files, and touches only db/", async () => {
  const days = [8, 3, 1, 2, 5, 4, 7, 6].map(d => \`db/2026-03-0\${d}.sql\`);
  const f = fakes([...days, "wal/000001"]);
  await create(f.deps).run("x");
  assert.deepEqual([...f.data.keys()].sort(), ["db/2026-03-03.sql", "db/2026-03-04.sql", "db/2026-03-05.sql", "db/2026-03-06.sql", "db/2026-03-07.sql", "db/2026-03-08.sql", "db/2026-03-09.sql", "wal/000001"]);
  assert.deepEqual(f.posts, ["saved db/2026-03-09.sql, removed 2 old"]);
});

test("on a failure it posts the message and throws the same error", async () => {
  const f = fakes();
  const error = new Error("AccessDenied");
  f.deps.store.put = async () => { throw error; };
  await assert.rejects(create(f.deps).run("x"), (e: unknown) => e === error);
  assert.deepEqual(f.posts, ["backup failed: AccessDenied"]);
});
` },
  checks: [
    { t: { en: "<code>backup.ts</code> compiles without the real clients", he: "הקובץ <code>backup.ts</code> מתקמפל בלי הלקוחות האמיתיים" }, run: async (T) => { const r = await T.run({ "clients.ts": "export {};\n", "main.ts": "export {};\n", "x.test.ts": `import "./backup.ts";\nimport { test } from "node:test";\ntest("x", () => {});\n` }); if (!r.ok) T.fail("we emptied clients.ts, and backup.ts no longer works. It still depends on the real clients:\n" + r.out); } },
    { t: { en: "The interfaces ask only for the methods that are used", he: "הממשקים מבקשים רק את המתודות שבשימוש" }, run: (T) => INFRA.katas.find(k => k.id === "js-deploy-union").lib.compile(T, `import { NightlyBackup, type BackupStore, type Notifier } from "./backup.ts";
export const store: BackupStore = { put: async (key: string, body: string) => {}, list: async (prefix: string) => [], remove: async (key: string) => {} };
export const notifier: Notifier = { post: async (text: string) => {} };
export const job = () => new NightlyBackup({ store, notifier, now: () => new Date() });
export const noExtraInBackupStore: [Exclude<keyof BackupStore, "put" | "list" | "remove">] extends [never] ? true : false = true;
export const noExtraInNotifier: [Exclude<keyof Notifier, "post">] extends [never] ? true : false = true;
// @ts-expect-error
export const noNotifier = () => new NightlyBackup({ store, now: () => new Date() });
// @ts-expect-error
export const noRemove: BackupStore = { put: async () => {}, list: async () => [] };`) },
    { t: { en: "<code>createBackup()</code> connects the real clients", he: "הפונקציה <code>createBackup()</code> מחברת את הלקוחות האמיתיים" }, run: async (T) => {
      const r = await T.run({
        "clients.ts": `export const log: string[] = [];
export class S3Store { constructor(readonly bucket: string) {} async put(key: string, body: string): Promise<void> { log.push("put " + this.bucket + "/" + key); } async list(prefix: string): Promise<string[]> { return []; } async remove(key: string): Promise<void> {} async makePublic(key: string): Promise<void> {} async emptyBucket(): Promise<void> {} }
export class SlackClient { constructor(readonly channel: string) {} async post(text: string): Promise<void> { log.push("post " + this.channel); } async createChannel(name: string): Promise<void> {} async inviteUser(user: string): Promise<void> {} }\n`,
        "x.test.ts": `import { test } from "node:test";\nimport assert from "node:assert/strict";\nimport { log } from "./clients.ts";\nimport { createBackup } from "./main.ts";
test("x", async () => { await createBackup().run("x"); assert.deepEqual(log, ["put acme-backups/db/" + new Date().toISOString().slice(0, 10) + ".sql", "post #ops"]); });\n`
      });
      if (!r.ok) T.fail("createBackup().run() with recording clients:\n" + ((r.tests || []).map(t => t.error).join("\n") || r.out));
    } }
  ],
  solution: {
    "backup.ts": `const KEEP = 7;

export interface BackupStore {
  put(key: string, body: string): Promise<void>;
  list(prefix: string): Promise<string[]>;
  remove(key: string): Promise<void>;
}

export interface Notifier {
  post(text: string): Promise<void>;
}

export interface BackupDeps {
  store: BackupStore;
  notifier: Notifier;
  now: () => Date;
}

export class NightlyBackup {
  constructor(private readonly deps: BackupDeps) {}

  async run(dump: string): Promise<string> {
    const { store, notifier, now } = this.deps;
    const key = \`db/\${now().toISOString().slice(0, 10)}.sql\`;
    let removed = 0;
    try {
      await store.put(key, dump);
      const files = (await store.list("db/")).sort();
      for (const old of files.slice(0, -KEEP)) {
        await store.remove(old);
        removed++;
      }
    } catch (err) {
      await notifier.post(\`backup failed: \${(err as Error).message}\`);
      throw err;
    }
    await notifier.post(\`saved \${key}, removed \${removed} old\`);
    return key;
  }
}
`,
    "main.ts": `import { NightlyBackup } from "./backup.ts";
import { S3Store, SlackClient } from "./clients.ts";

// the composition root: the only place that knows the real clients
export function createBackup(): NightlyBackup {
  return new NightlyBackup({
    store: new S3Store("acme-backups"),
    notifier: new SlackClient("#ops"),
    now: () => new Date()
  });
}
`
  },
  hints: [
    { en: `List what <code>run</code> really calls: three methods of the store, one of Slack, and the clock. Those are your two interfaces and <code>now</code>.`, he: `רשום מה <code>run</code> באמת קוראת: שלוש מתודות של ה-store, אחת של Slack, והשעון. אלה שני הממשקים שלך ו-<code>now</code>.` },
    { en: `<code>constructor(private readonly deps: { store: BackupStore; notifier: Notifier; now: () =&gt; Date }) {}</code>, and in <code>run</code> use <code>this.deps</code>.`, he: `כתוב <code>constructor(private readonly deps: { store: BackupStore; notifier: Notifier; now: () =&gt; Date }) {}</code>, ובתוך <code>run</code> השתמש ב-<code>this.deps</code>.` },
    { en: `Move the import and the two <code>new</code> lines from <code>backup.ts</code> to <code>main.ts</code>. The real clock is <code>() =&gt; new Date()</code>.`, he: `העבר את ה-import ואת שתי השורות עם <code>new</code> מ-<code>backup.ts</code> אל <code>main.ts</code>. השעון האמיתי הוא <code>() =&gt; new Date()</code>.` }
  ],
  lessons: ["solid-dip-di", "solid-lsp-isp"],
  after: {
    en: `<ul><li>The small interface is also a safety net. <code>NightlyBackup</code> can't call <code>emptyBucket</code> by mistake. The IAM role should be just as small: put, list and delete on one bucket.</li><li>You don't need a DI container for this. Containers (NestJS has one) help when the graph is big. TypeScript interfaces don't exist at runtime, so there you need a token or an abstract class.</li><li>A fake proves your logic, not that S3 agrees with you. Keep one test against a real or emulated bucket. Example: <code>ListObjectsV2</code> returns at most 1,000 keys per page, and a fake never shows that.</li><li>Don't put an interface on everything. Inject what is slow, random or outside the process: network, disk, time. A pure function can stay a direct import.</li></ul>`,
    he: `<ul><li>הממשק הקטן הוא גם רשת ביטחון. המחלקה <code>NightlyBackup</code> לא יכולה לקרוא בטעות ל-<code>emptyBucket</code>. גם ה-IAM role צריך להיות קטן באותה מידה: put, list ו-delete על bucket אחד.</li><li>לא צריך DI container בשביל זה. container כזה (יש אחד ב-NestJS) עוזר כשגרף התלויות גדול. ממשקים של TypeScript לא קיימים בזמן ריצה, ולכן שם צריך token או abstract class.</li><li>ה-fake מוכיח את הלוגיקה שלך, ולא ש-S3 מסכים איתך. השאר טסט אחד מול bucket אמיתי או emulator. דוגמה: הקריאה <code>ListObjectsV2</code> מחזירה עד 1,000 מפתחות בעמוד, ו-fake אף פעם לא יראה לך את זה.</li><li>אל תשים interface על כל דבר. הזרק מה שאיטי, אקראי או מחוץ לתהליך: רשת, דיסק, זמן. פונקציה טהורה יכולה להישאר import ישיר.</li></ul>`
  }
},
{
  id: "js-map-limit", track: "js", level: 3, kind: "write", minutes: 30,
  title: { en: "mapLimit: many calls, a few at a time", he: "הפונקציה mapLimit: הרבה קריאות, כמה בכל רגע" },
  why: { en: "Promise.all over 5,000 objects opens 5,000 requests and the API answers 429. A limit fixes it, but only if a failure also stops the rest.", he: "הקריאה Promise.all על 5,000 אובייקטים פותחת 5,000 בקשות, וה-API עונה 429. מגבלה פותרת את זה, אבל רק אם כישלון גם עוצר את השאר." },
  learn: {
    en: `<p>JavaScript runs one piece of code at a time, but many calls can <b>wait</b> at the same time. To limit them, limit how many you start.</p>
<p><b>Batches are slow.</b> "Take 10, wait for all 10, take the next 10" leaves nine free places while the slowest call finishes.</p>
<p><b>Workers are better.</b> Start N loops that take their work from the same queue. A loop that finishes takes the next job at once:</p>
<pre>const queue = ["a", "b", "c", "d"];
async function worker() {
  while (queue.length) await handle(queue.shift()!);
}
await Promise.all([worker(), worker()]);   // two at a time</pre>
<p>No lock is needed: between two <code>await</code>s nobody else runs, so <code>shift</code> can't give the same job twice.</p>
<p><b>What happens on an error?</b> <code>Promise.all</code> rejects at once with the first error, and it also handles the later ones. But it doesn't stop anything: the other workers go on taking jobs. Stopping is your job.</p>
<p><b>Any iterable.</b> <code>const it = items[Symbol.iterator]()</code> works for arrays, sets and generators. Every <code>it.next()</code> gives <code>{ done, value }</code>, so you read an item only when you need it.</p>`,
    he: `<p>JavaScript מריץ קטע קוד אחד בכל רגע, אבל הרבה קריאות יכולות <b>לחכות</b> באותו זמן. כדי להגביל אותן, מגבילים כמה מתחילים.</p>
<p><b>עבודה במנות היא איטית.</b> אם לוקחים 10, מחכים לכל ה-10 ואז לוקחים את ה-10 הבאות, תשעה מקומות פנויים בזמן שהקריאה האיטית ביותר מסיימת.</p>
<p><b>עדיף workers.</b> מפעילים N לולאות שלוקחות עבודה מאותו תור. לולאה שסיימה לוקחת מיד את העבודה הבאה:</p>
<pre>const queue = ["a", "b", "c", "d"];
async function worker() {
  while (queue.length) await handle(queue.shift()!);
}
await Promise.all([worker(), worker()]);   // two at a time</pre>
<p>לא צריך lock: בין שני <code>await</code>-ים אף אחד אחר לא רץ, ולכן <code>shift</code> לא יכול לתת את אותה עבודה פעמיים.</p>
<p><b>מה קורה בשגיאה?</b> הפונקציה <code>Promise.all</code> נכשלת מיד עם השגיאה הראשונה, וגם מטפלת בשגיאות המאוחרות. אבל היא לא עוצרת כלום: שאר ה-workers ממשיכים לקחת עבודות. העצירה היא התפקיד שלך.</p>
<p><b>כל iterable.</b> הקריאה <code>const it = items[Symbol.iterator]()</code> עובדת על מערכים, על Set-ים ועל generator-ים. כל <code>it.next()</code> מחזיר <code>{ done, value }</code>, ולכן קוראים איבר רק כשצריך אותו.</p>`
  },
  task: {
    en: `<p>Write <code>mapLimit(items, limit, fn)</code> in <code>map-limit.ts</code>:</p><ul><li>It calls <code>fn(item, index)</code> for every item and returns the results in the order of the items.</li><li>At most <code>limit</code> calls run at the same time. When one ends, the next starts at once: no batches.</li><li>When a call fails, or when <code>fn</code> throws before it returns a promise, <code>mapLimit</code> rejects with that same error, and no new call starts after it. Calls that already run may finish. If one of them fails too, that must not become an unhandled rejection. You may reject at once, or after the running calls end.</li><li><code>items</code> is any iterable, also an endless generator. Read at most one item ahead of the calls that started.</li><li>A <code>limit</code> that isn't a whole number from 1 up rejects with a <code>RangeError</code>, before any call.</li></ul>`,
    he: `<p>כתוב את <code>mapLimit(items, limit, fn)</code> ב-<code>map-limit.ts</code>:</p><ul><li>היא קוראת ל-<code>fn(item, index)</code> על כל איבר, ומחזירה את התוצאות לפי הסדר של האיברים.</li><li>לכל היותר <code>limit</code> קריאות רצות באותו זמן. כשאחת מסתיימת, הבאה מתחילה מיד: בלי מנות.</li><li>כשקריאה נכשלת, או כש-<code>fn</code> זורקת לפני שהיא מחזירה promise, הפונקציה <code>mapLimit</code> נכשלת עם אותה שגיאה בדיוק, ושום קריאה חדשה לא מתחילה אחריה. קריאות שכבר רצות יכולות להסתיים. אם גם אחת מהן נכשלת, אסור שזה יהפוך ל-unhandled rejection. מותר להיכשל מיד, או אחרי שהקריאות שרצות מסתיימות.</li><li>הפרמטר <code>items</code> הוא כל iterable, גם generator אינסופי. קרא לכל היותר איבר אחד מעבר לקריאות שכבר התחילו.</li><li>ערך <code>limit</code> שהוא לא מספר שלם מ-1 ומעלה נכשל עם <code>RangeError</code>, לפני כל קריאה.</li></ul>`
  },
  files: { "map-limit.ts": `export async function mapLimit<T, R>(
  items: Iterable<T>,
  limit: number,
  fn: (item: T, index: number) => Promise<R>
): Promise<R[]> {
  // everything at once: the limit is ignored
  return Promise.all(Array.from(items, (item, index) => fn(item, index)));
}
` },
  tests: { "map-limit.test.ts": `import { test } from "node:test";
import assert from "node:assert/strict";
import { setTimeout as sleep } from "node:timers/promises";
import { mapLimit } from "./map-limit.ts";

// runs jobs that take the given time, and remembers the most that ran together
function meter() {
  const m = { running: 0, max: 0, started: [] as number[], job: async (ms: number) => {
    m.started.push(ms);
    m.max = Math.max(m.max, ++m.running);
    try { await sleep(ms); return ms * 2; } finally { m.running--; }
  } };
  return m;
}

test("results are in the order of the items", async () => {
  const seen: number[] = [];
  const got = await mapLimit([30, 10, 20], 2, async (ms, i) => { seen.push(i); await sleep(ms); return "r" + ms; });
  assert.deepEqual(got, ["r30", "r10", "r20"]);
  assert.deepEqual(seen, [0, 1, 2], "fn gets the index as the second argument");
});

test("never more than the limit, and never less when there is work", async () => {
  const m = meter();
  await mapLimit([5, 5, 5, 5, 5, 5, 5], 3, m.job);
  assert.equal(m.max, 3, "calls that ran together: " + m.max);
});

test("a free place is used at once, not after the whole batch", async () => {
  const t0 = Date.now();
  await mapLimit([100, 10, 10, 10, 10, 10], 2, meter().job);
  assert.equal(Date.now() - t0, 100, "the five short jobs fit next to the long one, so it takes 100 ms");
});

test("the first error stops new calls", async () => {
  const m = meter(), error = new Error("HTTP 500");
  await assert.rejects(mapLimit([50, 20, 30, 40, 60], 2, async ms => {
    await m.job(ms);
    if (ms === 20) throw error;
  }), (e: unknown) => e === error);
  await sleep(500);
  assert.deepEqual(m.started, [50, 20], "calls that started");
});

test("a second failure is not an unhandled rejection", async () => {
  await assert.rejects(mapLimit([10, 20, 30], 3, async ms => {
    await sleep(ms);
    throw new Error("failed " + ms);
  }), /failed 10/);
  await sleep(100);
});

test("a throw before the promise is an error like any other", async () => {
  let calls = 0;
  await assert.rejects(mapLimit([1, 2, 3], 1, () => { calls++; throw new Error("bad item"); }), /bad item/);
  await sleep(10);
  assert.equal(calls, 1);
});

test("an endless generator is read only as needed", async () => {
  let read = 0, started = 0, ahead = 0;
  function* ids() {
    while (read < 1000) yield ++read;
    throw new Error("mapLimit read 1000 items of an endless generator"); // saves the browser tab
  }
  await assert.rejects(mapLimit(ids(), 4, async id => {
    started++;
    ahead = Math.max(ahead, read - started);
    await sleep(5);
    if (id === 10) throw new Error("stop at 10");
  }), /stop at 10/);
  assert.ok(ahead <= 1, "items read ahead of the calls: " + ahead);
  assert.ok(started <= 13, "calls that started: " + started);
});

test("no items, more places than items, and undefined results", async () => {
  assert.deepEqual(await mapLimit([], 5, async x => x), []);
  assert.deepEqual(await mapLimit(new Set([1, 2]), 50, async x => x + 1), [2, 3]);
  assert.deepEqual(await mapLimit([1, 2], 1, async () => undefined), [undefined, undefined]);
});

test("a bad limit is a RangeError, before any call", async () => {
  for (const limit of [0, -1, 1.5, NaN]) {
    let calls = 0;
    await assert.rejects(mapLimit([1], limit, async () => { calls++; }), RangeError, "limit " + limit);
    assert.equal(calls, 0);
  }
});
` },
  solution: { "map-limit.ts": `export async function mapLimit<T, R>(
  items: Iterable<T>,
  limit: number,
  fn: (item: T, index: number) => Promise<R>
): Promise<R[]> {
  if (!Number.isInteger(limit) || limit < 1) throw new RangeError(\`limit must be a whole number from 1, got \${limit}\`);
  const results: R[] = [];
  const it = items[Symbol.iterator]();
  let index = 0;
  let stopped = false;

  async function worker(): Promise<void> {
    while (!stopped) {
      const next = it.next();
      if (next.done) return;
      const i = index++;
      try {
        results[i] = await fn(next.value, i);
      } catch (err) {
        stopped = true;
        throw err;
      }
    }
  }

  // Promise.all rejects with the first error, and it handles the later ones too
  await Promise.all(Array.from({ length: limit }, worker));
  return results;
}
` },
  hints: [
    { en: `Start <code>limit</code> workers that share one iterator and one index. Take the item and the index before the <code>await</code>.`, he: `הפעל <code>limit</code> workers שחולקים iterator אחד ואינדקס אחד. קח את האיבר ואת האינדקס לפני ה-<code>await</code>.` },
    { en: `Write <code>results[i] = await fn(...)</code> instead of <code>push</code>, and the order takes care of itself.`, he: `כתוב <code>results[i] = await fn(...)</code> במקום <code>push</code>, והסדר מסתדר לבד.` },
    { en: `Share a flag: in <code>catch</code> set <code>stopped = true</code> and throw again. Every worker checks it before it takes the next item. <code>await Promise.all(workers)</code> does the rest.`, he: `שתף דגל: ב-<code>catch</code> קבע <code>stopped = true</code> וזרוק שוב. כל worker בודק אותו לפני שהוא לוקח את האיבר הבא. הקריאה <code>await Promise.all(workers)</code> עושה את השאר.` }
  ],
  lessons: ["pr-concurrency-parallelism", "pr-event-loop"],
  after: {
    en: `<ul><li>A concurrency limit is not a rate limit. Ten at a time with 20 ms per call is 500 calls per second. If the API counts calls per second, you need a token bucket too.</li><li>Stopping new work doesn't cancel the running calls. For that, give <code>fn</code> an <code>AbortSignal</code> and abort it on the first error.</li><li>A <code>for ... of</code> loop closes a generator when it exits early, by calling <code>return()</code>. A manual <code>next()</code> doesn't. If the generator holds a file or a cursor, call <code>it.return?.()</code> on failure.</li><li>The limit is per process. 20 pods with a limit of 10 are 200 connections, which is how a small tool fills the connection pool of a database.</li></ul>`,
    he: `<ul><li>מגבלת concurrency היא לא rate limit. עשר קריאות בכל רגע, 20 ms לקריאה, הן 500 קריאות בשנייה. אם ה-API סופר קריאות לשנייה, צריך גם token bucket.</li><li>עצירה של עבודה חדשה לא מבטלת את הקריאות שכבר רצות. בשביל זה תן ל-<code>fn</code> אובייקט <code>AbortSignal</code> והפעל אותו בשגיאה הראשונה.</li><li>לולאת <code>for ... of</code> סוגרת generator כשיוצאים ממנה מוקדם, בקריאה ל-<code>return()</code>. קריאה ידנית ל-<code>next()</code> לא עושה את זה. אם ה-generator מחזיק קובץ או cursor, קרא ל-<code>it.return?.()</code> בכישלון.</li><li>המגבלה היא לכל תהליך. 20 Pod-ים עם מגבלה של 10 הם 200 חיבורים, וככה כלי קטן ממלא את ה-connection pool של מסד נתונים.</li></ul>`
  }
},
{
  id: "js-cost-registry", track: "js", level: 3, kind: "refactor", minutes: 30,
  title: { en: "From a growing switch to a typed registry", he: "מ-switch שרק גדל ל-registry עם טיפוסים" },
  why: { en: "Every new resource kind means editing the same three switches, and forgetting one of them. With a registry, a new kind is a new object, and the code that works isn't touched.", he: "כל סוג משאב חדש דורש לערוך את אותם שלושה switch-ים, ולשכוח אחד מהם. עם registry, סוג חדש הוא אובייקט חדש, ולא נוגעים בקוד שעובד." },
  learn: {
    en: `<p><b>Open/closed:</b> open for new kinds, closed for edits. Give every kind one object with everything it knows (a <b>strategy</b>), and let the general code look the object up by name.</p>
<p>The hard part in TypeScript is to keep the types. Say that every codec handles its own type of value:</p>
<pre>interface Codec&lt;V&gt; { encode(value: V): string }

function createEncoder&lt;M extends Record&lt;string, any&gt;&gt;(codecs: { [K in keyof M]: Codec&lt;M[K]&gt; }) {
  type Item = { [K in keyof M]: { type: K; value: M[K] } }[keyof M];
  return { encode: (item: Item) =&gt; codecs[item.type].encode(item.value) };
}

const enc = createEncoder({
  num: { encode: (v: number) =&gt; v.toFixed(2) },
  flag: { encode: (v: boolean) =&gt; (v ? "on" : "off") }
});
enc.encode({ type: "num", value: 3 });       // ok
enc.encode({ type: "flag", value: 3 });      // compile error</pre>
<ul><li>TypeScript reads <code>M</code> backwards from the argument: <code>{ num: number, flag: boolean }</code>.</li><li><code>{ [K in keyof M]: ... }[keyof M]</code> builds one shape per key and then takes the union of all of them.</li></ul>
<p>Data from JSON has no types, so the lookup must also survive a name that isn't there. Remember that every plain object already has inherited names, such as <code>toString</code>. <code>Object.hasOwn(obj, name)</code> checks only its own keys.</p>`,
    he: `<p><b>העיקרון open/closed:</b> פתוח לסוגים חדשים, סגור לעריכות. תן לכל סוג אובייקט אחד עם כל מה שהוא יודע (<b>strategy</b>), ותן לקוד הכללי למצוא את האובייקט לפי השם.</p>
<p>החלק הקשה ב-TypeScript הוא לשמור על הטיפוסים. נניח שכל codec מטפל בטיפוס ערך משלו:</p>
<pre>interface Codec&lt;V&gt; { encode(value: V): string }

function createEncoder&lt;M extends Record&lt;string, any&gt;&gt;(codecs: { [K in keyof M]: Codec&lt;M[K]&gt; }) {
  type Item = { [K in keyof M]: { type: K; value: M[K] } }[keyof M];
  return { encode: (item: Item) =&gt; codecs[item.type].encode(item.value) };
}

const enc = createEncoder({
  num: { encode: (v: number) =&gt; v.toFixed(2) },
  flag: { encode: (v: boolean) =&gt; (v ? "on" : "off") }
});
enc.encode({ type: "num", value: 3 });       // ok
enc.encode({ type: "flag", value: 3 });      // compile error</pre>
<ul><li>TypeScript מסיק את <code>M</code> לאחור מהארגומנט: <code>{ num: number, flag: boolean }</code>.</li><li>הביטוי <code>{ [K in keyof M]: ... }[keyof M]</code> בונה צורה אחת לכל מפתח, ואז לוקח את ה-union של כולן.</li></ul>
<p>לנתונים מ-JSON אין טיפוסים, ולכן החיפוש חייב לשרוד גם שם שלא קיים. זכור שלכל אובייקט רגיל כבר יש שמות שעברו בירושה, כמו <code>toString</code>. הקריאה <code>Object.hasOwn(obj, name)</code> בודקת רק מפתחות של האובייקט עצמו.</p>`
  },
  task: {
    en: `<p>Move everything about one kind out of the switches in <code>estimator.ts</code> and into one strategy per kind in <code>kinds.ts</code>.</p><ul><li><code>Strategy&lt;S&gt;</code> has <code>monthly(spec: S): number</code> (cents) and <code>describe(spec: S): string</code>. Export it from <code>estimator.ts</code>.</li><li><code>kinds.ts</code> exports <code>builtin</code>, an object with the strategies <code>vm</code>, <code>disk</code> and <code>lb</code>. Prices and texts stay as they are now.</li><li><code>createEstimator(strategies)</code> returns <code>{ monthly(r), describe(r), total(list) }</code>, where a resource is <code>{ kind, spec }</code> and <code>total</code> is the sum of <code>monthly</code>. It knows only the kinds that it was given. <code>createEstimator({ ...builtin, queue })</code> adds a kind without an edit, and a caller can replace a builtin kind.</li><li>A kind that isn't registered throws an <code>Error</code> such as <code>unknown kind "gpu" (known: disk, lb, vm)</code>, with the known kinds sorted. This is true for <code>toString</code> and <code>constructor</code> too.</li><li>The types hold: a wrong <code>spec</code> for the kind, an unknown kind, or a strategy without <code>describe</code> must not compile.</li></ul>`,
    he: `<p>הוצא את כל מה שקשור לסוג אחד מה-switch-ים שב-<code>estimator.ts</code>, והעבר אותו ל-strategy אחת לכל סוג ב-<code>kinds.ts</code>.</p><ul><li>הממשק <code>Strategy&lt;S&gt;</code> כולל <code>monthly(spec: S): number</code> (בסנטים) ו-<code>describe(spec: S): string</code>. ייצא אותו מ-<code>estimator.ts</code>.</li><li>הקובץ <code>kinds.ts</code> מייצא את <code>builtin</code>, אובייקט עם ה-strategies בשמות <code>vm</code>, <code>disk</code> ו-<code>lb</code>. המחירים והטקסטים נשארים כמו עכשיו.</li><li>הפונקציה <code>createEstimator(strategies)</code> מחזירה <code>{ monthly(r), describe(r), total(list) }</code>, כשמשאב הוא <code>{ kind, spec }</code>, ו-<code>total</code> הוא הסכום של <code>monthly</code>. היא מכירה רק את הסוגים שקיבלה. הקריאה <code>createEstimator({ ...builtin, queue })</code> מוסיפה סוג בלי לערוך קוד, ומי שקורא יכול גם להחליף סוג מובנה.</li><li>סוג שלא רשום זורק <code>Error</code> כמו <code>unknown kind "gpu" (known: disk, lb, vm)</code>, כשהסוגים המוכרים ממוינים. זה נכון גם ל-<code>toString</code> ול-<code>constructor</code>.</li><li>הטיפוסים מחזיקים: אסור שיתקמפלו <code>spec</code> שלא מתאים לסוג, סוג לא מוכר, או strategy בלי <code>describe</code>.</li></ul>`
  },
  open: "estimator.ts",
  files: {
    "estimator.ts": `// The refactoring has started: the function takes the strategies, but it still ignores them.
export function createEstimator(_strategies: Record<string, any>) {
  const estimator = {
    monthly(r: { kind: string; spec: any }): number {
      switch (r.kind) {
        case "vm": return r.spec.cores * 2500 + r.spec.gb * 300;
        case "disk": return r.spec.gb * (r.spec.ssd ? 17 : 4);
        case "lb": return 1800 + Math.max(0, r.spec.rules - 5) * 100;
        default: return 0;
      }
    },
    describe(r: { kind: string; spec: any }): string {
      switch (r.kind) {
        case "vm": return \`vm \${r.spec.cores} cores, \${r.spec.gb} GB\`;
        case "disk": return \`disk \${r.spec.gb} GB \${r.spec.ssd ? "ssd" : "hdd"}\`;
        default: return r.kind; // somebody forgot lb: it should be "lb with 7 rules"
      }
    },
    total(list: { kind: string; spec: any }[]): number {
      return list.reduce((sum, r) => sum + estimator.monthly(r), 0);
    }
  };
  return estimator;
}
`,
    "kinds.ts": `export interface VmSpec { cores: number; gb: number }
export interface DiskSpec { gb: number; ssd: boolean }
export interface LbSpec { rules: number }

export const builtin = {};
`
  },
  tests: { "estimator.test.ts": `import { test } from "node:test";
import assert from "node:assert/strict";
import { createEstimator } from "./estimator.ts";
import { builtin } from "./kinds.ts";

const est = createEstimator(builtin) as any; // the types have their own check
const vm = { kind: "vm", spec: { cores: 4, gb: 16 } };
const disk = { kind: "disk", spec: { gb: 100, ssd: true } };
const lb = { kind: "lb", spec: { rules: 7 } };

test("prices stay the same", () => {
  assert.equal(est.monthly(vm), 14800);
  assert.equal(est.monthly(disk), 1700);
  assert.equal(est.monthly({ kind: "disk", spec: { gb: 100, ssd: false } }), 400);
  assert.equal(est.monthly(lb), 2000);
  assert.equal(est.monthly({ kind: "lb", spec: { rules: 2 } }), 1800);
  assert.equal(est.total([vm, disk, lb]), 18500);
  assert.equal(est.total([]), 0);
});

test("every kind has a description, lb too", () => {
  assert.equal(est.describe(vm), "vm 4 cores, 16 GB");
  assert.equal(est.describe(disk), "disk 100 GB ssd");
  assert.equal(est.describe(lb), "lb with 7 rules");
});

test("a new kind needs no edit", () => {
  const queue = { monthly: (s: { topics: number }) => s.topics * 50, describe: (s: { topics: number }) => s.topics + " topics" };
  const more = createEstimator({ ...builtin, queue }) as any;
  assert.equal(more.monthly({ kind: "queue", spec: { topics: 3 } }), 150);
  assert.equal(more.describe({ kind: "queue", spec: { topics: 3 } }), "3 topics");
  assert.equal(more.total([vm, { kind: "queue", spec: { topics: 3 } }]), 14950);
});

test("a caller can replace a builtin kind", () => {
  const free = createEstimator({ ...builtin, vm: { monthly: () => 0, describe: () => "spot" } }) as any;
  assert.equal(free.total([vm, disk]), 1700);
  assert.equal(free.describe(vm), "spot");
  assert.equal(est.monthly(vm), 14800, "the first estimator changed");
});

test("the estimator knows only the kinds that it was given", () => {
  const only = createEstimator({ disk: { monthly: () => 1, describe: () => "d" } }) as any;
  assert.throws(() => only.monthly(vm), { message: 'unknown kind "vm" (known: disk)' });
});

test("unknown kinds throw in all three methods", () => {
  const gpu = { kind: "gpu", spec: {} }, message = 'unknown kind "gpu" (known: disk, lb, vm)';
  assert.throws(() => est.monthly(gpu), { message });
  assert.throws(() => est.describe(gpu), { message });
  assert.throws(() => est.total([vm, gpu]), { message });
});

test("inherited names are not kinds", () => {
  for (const kind of ["toString", "constructor", "__proto__"])
    assert.throws(() => est.monthly({ kind, spec: {} }), { message: \`unknown kind "\${kind}" (known: disk, lb, vm)\` });
});
` },
  checks: [
    { t: { en: "The types know which spec belongs to which kind", he: "הטיפוסים יודעים איזה spec שייך לאיזה סוג" }, run: (T) => INFRA.katas.find(k => k.id === "js-deploy-union").lib.compile(T, `import { createEstimator, type Strategy } from "./estimator.ts";
import { builtin } from "./kinds.ts";
export function never() {
  const queue: Strategy<{ topics: number }> = { monthly: s => s.topics, describe: s => "q" + s.topics };
  const est = createEstimator({ ...builtin, queue });
  const cents: number = est.monthly({ kind: "vm", spec: { cores: 1, gb: 2 } });
  const text: string = est.describe({ kind: "queue", spec: { topics: 2 } });
  est.total([{ kind: "vm", spec: { cores: 1, gb: 2 } }, { kind: "disk", spec: { gb: 1, ssd: true } }, { kind: "lb", spec: { rules: 1 } }, { kind: "queue", spec: { topics: 1 } }]);
  // @ts-expect-error
  est.monthly({ kind: "disk", spec: { cores: 1, gb: 2 } });
  // @ts-expect-error
  est.describe({ kind: "queue", spec: { topics: "many" } });
  // @ts-expect-error
  est.monthly({ kind: "gpu", spec: { cores: 1 } });
  // @ts-expect-error
  est.total([{ kind: "lb", spec: { rules: 1 } }, { kind: "vm", spec: { rules: 1 } }]);
  // @ts-expect-error
  createEstimator({ cache: { monthly: (s: { gb: number }) => s.gb } });
  return [cents, text];
}`) }
  ],
  solution: {
    "estimator.ts": `export interface Strategy<S> {
  monthly(spec: S): number; // cents
  describe(spec: S): string;
}

// { vm: VmSpec, disk: DiskSpec } becomes { kind: "vm"; spec: VmSpec } | { kind: "disk"; spec: DiskSpec }
export type Resource<M> = { [K in keyof M]: { kind: K; spec: M[K] } }[keyof M];

export function createEstimator<M extends Record<string, any>>(strategies: { [K in keyof M]: Strategy<M[K]> }) {
  function find(r: Resource<M>): Strategy<any> {
    if (!Object.hasOwn(strategies, r.kind))
      throw new Error(\`unknown kind "\${String(r.kind)}" (known: \${Object.keys(strategies).sort().join(", ")})\`);
    return strategies[r.kind];
  }
  const monthly = (r: Resource<M>): number => find(r).monthly(r.spec);
  return {
    monthly,
    describe: (r: Resource<M>): string => find(r).describe(r.spec),
    total: (list: Resource<M>[]): number => list.reduce((sum, r) => sum + monthly(r), 0)
  };
}
`,
    "kinds.ts": `import type { Strategy } from "./estimator.ts";

export interface VmSpec { cores: number; gb: number }
export interface DiskSpec { gb: number; ssd: boolean }
export interface LbSpec { rules: number }

const vm: Strategy<VmSpec> = {
  monthly: s => s.cores * 2500 + s.gb * 300,
  describe: s => \`vm \${s.cores} cores, \${s.gb} GB\`
};

const disk: Strategy<DiskSpec> = {
  monthly: s => s.gb * (s.ssd ? 17 : 4),
  describe: s => \`disk \${s.gb} GB \${s.ssd ? "ssd" : "hdd"}\`
};

const lb: Strategy<LbSpec> = {
  monthly: s => 1800 + Math.max(0, s.rules - 5) * 100,
  describe: s => \`lb with \${s.rules} rules\`
};

export const builtin = { vm, disk, lb };
`
  },
  hints: [
    { en: `Start with behavior: move the lines of the switches into three objects in <code>kinds.ts</code>, and let the estimator look up <code>strategies[r.kind]</code>. Add the types when the tests pass.`, he: `התחל מההתנהגות: העבר את השורות של ה-switch-ים לשלושה אובייקטים ב-<code>kinds.ts</code>, ותן ל-estimator לחפש את <code>strategies[r.kind]</code>. הוסף את הטיפוסים אחרי שהטסטים עוברים.` },
    { en: `Make one function that finds a strategy or throws, with <code>Object.hasOwn</code>, and use it in all the methods.`, he: `כתוב פונקציה אחת שמוצאת strategy או זורקת, עם <code>Object.hasOwn</code>, והשתמש בה בכל המתודות.` },
    { en: `The generic parameter is the map from kind to spec: <code>&lt;M extends Record&lt;string, any&gt;&gt;(strategies: { [K in keyof M]: Strategy&lt;M[K]&gt; })</code>. A resource is <code>{ [K in keyof M]: { kind: K; spec: M[K] } }[keyof M]</code>.`, he: `הפרמטר הגנרי הוא המיפוי מסוג ל-spec: <code>&lt;M extends Record&lt;string, any&gt;&gt;(strategies: { [K in keyof M]: Strategy&lt;M[K]&gt; })</code>. משאב הוא <code>{ [K in keyof M]: { kind: K; spec: M[K] } }[keyof M]</code>.` }
  ],
  lessons: ["solid-srp-ocp", "solid-tradeoffs"],
  after: {
    en: `<ul><li>A registry pays off when others add kinds, or when kinds change often. For a closed list that one team owns, a union with an exhaustive switch is simpler, and the compiler shows every place to update.</li><li>The two designs are open in different directions. With a registry a new kind is cheap, but a new method means editing every strategy. With a switch it is the other way around.</li><li>Returning 0 for an unknown kind was the worst line here: a report with a wrong total looks exactly like a right one.</li><li>Registering by side effect (<code>import "./queue"</code> adds itself to a global) is fragile: a bundler may drop the import, and the order of imports starts to matter. An explicit object in the composition root is easier to follow.</li></ul>`,
    he: `<ul><li>registry משתלם כשאחרים מוסיפים סוגים, או כשהסוגים משתנים הרבה. ברשימה סגורה שצוות אחד מחזיק, union עם switch שמכסה הכול פשוט יותר, והקומפיילר מראה כל מקום שצריך לעדכן.</li><li>שני העיצובים פתוחים לכיוונים שונים. ב-registry סוג חדש הוא זול, אבל מתודה חדשה דורשת עריכה של כל strategy. ב-switch זה הפוך.</li><li>החזרה של 0 על סוג לא מוכר הייתה השורה הגרועה ביותר כאן: דוח עם סכום שגוי נראה בדיוק כמו דוח נכון.</li><li>רישום דרך side effect (קובץ שמוסיף את עצמו ל-global ב-<code>import "./queue"</code>) הוא שביר: bundler יכול להשמיט את ה-import, וסדר ה-import-ים מתחיל לשנות. אובייקט מפורש ב-composition root קל יותר למעקב.</li></ul>`
  }
},
{
  id: "js-retry-abort", track: "js", level: 4, kind: "write", minutes: 45,
  title: { en: "Retry done right: backoff, jitter, timeout, abort, no leaks", he: "retry כמו שצריך: backoff, jitter, timeout, abort, בלי דליפות" },
  why: { en: "Everybody writes a retry loop in ten lines. Then a shutdown hangs for 30 seconds on a sleeping retry, and a busy service collects thousands of abort listeners.", he: "כולם כותבים לולאת retry בעשר שורות. ואז ה-shutdown נתקע ל-30 שניות על retry שישן, ושירות עמוס צובר אלפי listener-ים של abort." },
  learn: {
    en: `<p><b>Backoff and jitter.</b> The wait doubles after each failure, up to a maximum. With <b>full jitter</b> you wait a random part of it, so a thousand clients don't come back in the same millisecond.</p>
<p><b>AbortSignal.</b> The caller holds an <code>AbortController</code> and passes its <code>signal</code>:</p>
<pre>const c = new AbortController();
c.signal.addEventListener("abort", () =&gt; console.log(c.signal.reason));
c.abort(new Error("shutting down"));   // the listener runs now, once
c.signal.aborted;                      // true
c.signal.throwIfAborted();             // throws the reason</pre>
<p>Nothing is stopped by force. A function that ignores the signal goes on, and the caller has to stop waiting for it.</p>
<p><b>A promise that several things can settle.</b> The first one wins and the rest are ignored:</p>
<pre>const { promise, resolve, reject } = Promise.withResolvers&lt;string&gt;();
socket.once("message", resolve);
socket.once("close", () =&gt; reject(new Error("closed")));</pre>
<p><b>Leaks.</b> A race leaves losers behind. If the work wins, its timeout timer still runs and keeps the process alive. If the caller's signal lives as long as the server, every call leaves one more listener on it. Whatever you add, remove on <i>every</i> way out: <code>promise.finally(cleanup)</code>.</p>`,
    he: `<p><b>backoff ו-jitter.</b> ההמתנה מוכפלת אחרי כל כישלון, עד מקסימום. עם <b>full jitter</b> מחכים חלק אקראי ממנה, כדי שאלף לקוחות לא יחזרו באותה אלפית שנייה.</p>
<p><b>האובייקט AbortSignal.</b> הקורא מחזיק <code>AbortController</code> ומעביר את ה-<code>signal</code> שלו:</p>
<pre>const c = new AbortController();
c.signal.addEventListener("abort", () =&gt; console.log(c.signal.reason));
c.abort(new Error("shutting down"));   // the listener runs now, once
c.signal.aborted;                      // true
c.signal.throwIfAborted();             // throws the reason</pre>
<p>שום דבר לא נעצר בכוח. פונקציה שמתעלמת מה-signal ממשיכה לרוץ, והקורא הוא זה שצריך להפסיק לחכות לה.</p>
<p><b>promise שכמה דברים יכולים לסיים.</b> הראשון מנצח, ומהשאר מתעלמים:</p>
<pre>const { promise, resolve, reject } = Promise.withResolvers&lt;string&gt;();
socket.once("message", resolve);
socket.once("close", () =&gt; reject(new Error("closed")));</pre>
<p><b>דליפות.</b> מרוץ משאיר אחריו מפסידים. אם העבודה ניצחה, הטיימר של ה-timeout עדיין רץ ומחזיק את התהליך בחיים. אם ה-signal של הקורא חי כמו השרת, כל קריאה משאירה עליו עוד listener. מה שהוספת, הסר <i>בכל</i> דרך יציאה: <code>promise.finally(cleanup)</code>.</p>`
  },
  task: {
    en: `<p>Write <code>retry(fn, options)</code> in <code>retry.ts</code>. It calls <code>fn(signal, attempt)</code>, where <code>attempt</code> starts at 1, and returns its result.</p><ul><li><b>Tries:</b> at most <code>attempts</code> calls. After the last one, or when <code>shouldRetry(err)</code> is false, it rejects with the last error itself.</li><li><b>Wait:</b> after failed attempt <i>n</i>, <code>random() * min(maxMs, baseMs * 2^(n-1))</code> milliseconds. <code>random</code> is called once per wait, and its default is <code>Math.random</code>.</li><li><b>Timeout:</b> an attempt that takes longer than <code>timeoutMs</code> fails with an error whose <code>name</code> is <code>"TimeoutError"</code>. The signal of that attempt is aborted with the same error, and it is retried like any failure.</li><li><b>Abort:</b> when <code>options.signal</code> aborts, <code>retry</code> rejects <b>at once</b> with <code>signal.reason</code>: during a wait, and during an attempt even if <code>fn</code> ignores its signal. The signal of the running attempt is aborted with the same reason. No more calls, and <code>shouldRetry</code> isn't asked. If it was aborted before the start, <code>fn</code> isn't called.</li><li><b>Clean:</b> when <code>retry</code> settles, no timer of it is active and no listener of it is left on <code>options.signal</code>. A late failure of a timed-out attempt isn't an unhandled rejection. <code>fn</code> may also throw before it returns a promise.</li></ul><p>Use the global <code>setTimeout</code> and <code>clearTimeout</code>: the tests count them. Don't use <code>AbortSignal.timeout()</code>. Its timer can't be cancelled, and it doesn't follow the virtual clock of this editor.</p>`,
    he: `<p>כתוב את <code>retry(fn, options)</code> ב-<code>retry.ts</code>. היא קוראת ל-<code>fn(signal, attempt)</code>, כש-<code>attempt</code> מתחיל ב-1, ומחזירה את התוצאה.</p><ul><li><b>ניסיונות:</b> לכל היותר <code>attempts</code> קריאות. אחרי האחרונה, או כש-<code>shouldRetry(err)</code> מחזירה false, היא נכשלת עם השגיאה האחרונה עצמה.</li><li><b>המתנה:</b> אחרי ניסיון <i>n</i> שנכשל מחכים <code>random() * min(maxMs, baseMs * 2^(n-1))</code> אלפיות שנייה. הפונקציה <code>random</code> נקראת פעם אחת לכל המתנה, וברירת המחדל היא <code>Math.random</code>.</li><li><b>timeout:</b> ניסיון שלוקח יותר מ-<code>timeoutMs</code> נכשל עם שגיאה שה-<code>name</code> שלה הוא <code>"TimeoutError"</code>. ה-signal של הניסיון הזה מבוטל עם אותה שגיאה, ועושים retry כמו בכל כישלון.</li><li><b>abort:</b> כש-<code>options.signal</code> מבוטל, <code>retry</code> נכשלת <b>מיד</b> עם <code>signal.reason</code>: גם בזמן המתנה, וגם באמצע ניסיון, אפילו אם <code>fn</code> מתעלמת מה-signal שלה. ה-signal של הניסיון שרץ מבוטל עם אותה סיבה. אין עוד קריאות, ולא שואלים את <code>shouldRetry</code>. אם הוא בוטל עוד לפני ההתחלה, לא קוראים ל-<code>fn</code>.</li><li><b>ניקיון:</b> כש-<code>retry</code> מסתיימת, אין טיימר פעיל שלה ולא נשאר listener שלה על <code>options.signal</code>. כישלון מאוחר של ניסיון שעבר timeout הוא לא unhandled rejection. גם ייתכן ש-<code>fn</code> זורקת לפני שהיא מחזירה promise.</li></ul><p>השתמש ב-<code>setTimeout</code> וב-<code>clearTimeout</code> הגלובליים: הטסטים סופרים אותם. אל תשתמש ב-<code>AbortSignal.timeout()</code>. אי אפשר לבטל את הטיימר שלו, והוא לא עוקב אחרי השעון הווירטואלי של העורך הזה.</p>`
  },
  files: { "retry.ts": `export interface RetryOptions {
  attempts: number;
  baseMs: number;
  maxMs: number;
  timeoutMs: number;
  signal?: AbortSignal;
  random?: () => number;
  shouldRetry?: (err: unknown) => boolean;
}

export async function retry<T>(
  fn: (signal: AbortSignal, attempt: number) => Promise<T>,
  options: RetryOptions
): Promise<T> {
  // the ten-line version: no jitter, no timeout, and nobody can stop it
  for (let attempt = 1; ; attempt++) {
    try {
      return await fn(new AbortController().signal, attempt);
    } catch (err) {
      if (attempt >= options.attempts) throw err;
      await new Promise(done => setTimeout(done, options.baseMs * 2 ** (attempt - 1)));
    }
  }
}
` },
  tests: { "retry.test.ts": `import { afterEach, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { setTimeout as sleep } from "node:timers/promises"; // not counted below
import { retry } from "./retry.ts";

// counts the global timers that are still active
const real = { set: globalThis.setTimeout, clear: globalThis.clearTimeout }, active = new Set<unknown>();
beforeEach(() => {
  active.clear();
  globalThis.setTimeout = ((f: (...a: unknown[]) => void, ms?: number, ...args: unknown[]) => {
    const timer = real.set(() => { active.delete(timer); f(...args); }, ms);
    active.add(timer);
    return timer;
  }) as any;
  globalThis.clearTimeout = ((timer: any) => { active.delete(timer); real.clear(timer); }) as any;
});
afterEach(() => { globalThis.setTimeout = real.set; globalThis.clearTimeout = real.clear; });

// a signal that counts its listeners
function counted() {
  const c = new AbortController(), listeners = new Set<unknown>();
  const add = c.signal.addEventListener.bind(c.signal), remove = c.signal.removeEventListener.bind(c.signal);
  c.signal.addEventListener = ((type: string, f: any, o?: any) => { listeners.add(f); o?.signal?.addEventListener("abort", () => listeners.delete(f)); add(type as "abort", f, o); }) as any;
  c.signal.removeEventListener = ((type: string, f: any, o?: any) => { listeners.delete(f); remove(type as "abort", f, o); }) as any;
  return { signal: c.signal, abort: (reason: unknown) => c.abort(reason), listeners };
}

const base = { attempts: 4, baseMs: 100, maxMs: 300, timeoutMs: 1000, random: () => 1 };
const fails = (n: number) => { // fails n times, then "ok"; remembers when it was called
  const t0 = Date.now(), calls: number[] = [];
  return { calls, fn: async (_: AbortSignal, attempt: number) => { calls.push(Date.now() - t0); if (attempt <= n) throw new Error("failure " + attempt); return "ok"; } };
};

test("a first success needs no wait", async () => {
  const f = fails(0);
  assert.equal(await retry(f.fn, base), "ok");
  assert.deepEqual(f.calls, [0]);
});

test("the wait doubles up to maxMs", async () => {
  const f = fails(3);
  assert.equal(await retry(f.fn, base), "ok");
  assert.deepEqual(f.calls, [0, 100, 300, 600], "waits of 100, 200 and 300 ms");
});

test("jitter: a random part of the wait, one random number per wait", async () => {
  const f = fails(3), numbers = [0.5, 0.25, 0.1];
  await retry(f.fn, { ...base, random: () => numbers.shift() ?? NaN });
  assert.deepEqual(f.calls, [0, 50, 100, 130], "waits of 50, 50 and 30 ms");
});

test("the last error comes out as it is, after exactly \`attempts\` calls", async () => {
  const f = fails(9);
  await assert.rejects(retry(f.fn, { ...base, attempts: 3 }), { message: "failure 3" });
  assert.equal(f.calls.length, 3);
});

test("shouldRetry false stops at once", async () => {
  const f = fails(9), asked: string[] = [];
  await assert.rejects(retry(f.fn, { ...base, shouldRetry: e => { asked.push((e as Error).message); return asked.length < 2; } }), { message: "failure 2" });
  assert.deepEqual(asked, ["failure 1", "failure 2"]);
});

test("fn may throw before it returns a promise", async () => {
  let calls = 0;
  const got = await retry(() => { if (++calls < 3) throw new Error("sync"); return Promise.resolve(calls); }, base);
  assert.equal(got, 3);
});

test("a timeout aborts the attempt with a TimeoutError and tries again", async () => {
  const t0 = Date.now(), reasons: unknown[] = [], errors: unknown[] = [];
  const got = await retry(async (signal, attempt) => {
    if (attempt === 2) return Date.now() - t0;
    signal.addEventListener("abort", () => reasons.push(signal.reason));
    return new Promise<number>(() => {}); // hangs forever
  }, { ...base, shouldRetry: e => { errors.push(e); return true; } });
  assert.equal(got, 1100, "1000 ms timeout and 100 ms wait");
  assert.equal((errors[0] as Error).name, "TimeoutError");
  assert.ok(reasons[0] === errors[0], "signal.reason must be the same TimeoutError");
});

test("a late failure of a timed-out attempt is not an unhandled rejection", async () => {
  const got = await retry(async (_, attempt) => {
    if (attempt === 1) { await sleep(1500); throw new Error("too late"); }
    return "ok";
  }, base);
  await sleep(2000);
  assert.equal(got, "ok");
});

test("abort during a wait rejects at once with the reason", async () => {
  const c = counted(), f = fails(9), t0 = Date.now(), reason = new Error("shutting down");
  sleep(150).then(() => c.abort(reason)); // attempts at 0 and 100, then a wait until 300
  await assert.rejects(retry(f.fn, { ...base, signal: c.signal }), (e: unknown) => e === reason);
  assert.equal(Date.now() - t0, 150);
  assert.equal(active.size, 0, "active timers: " + active.size);
  await sleep(1000);
  assert.deepEqual(f.calls, [0, 100], "a call after the abort");
});

test("abort during an attempt that ignores its signal", async () => {
  const c = counted(), t0 = Date.now(), reason = new Error("shutting down");
  let inner: AbortSignal | undefined, asked = 0;
  sleep(40).then(() => c.abort(reason));
  await assert.rejects(retry(s => { inner = s; return new Promise(() => {}); }, { ...base, signal: c.signal, shouldRetry: () => { asked++; return true; } }), (e: unknown) => e === reason);
  assert.equal(Date.now() - t0, 40);
  assert.ok(inner?.aborted && inner.reason === reason, "the signal of the attempt must be aborted with the same reason");
  assert.equal(asked, 0, "shouldRetry was asked about an abort");
  assert.equal(active.size, 0, "active timers: " + active.size);
});

test("a listening fn can't replace the abort reason with its own error", async () => {
  const c = counted(), reason = new Error("shutting down");
  sleep(40).then(() => c.abort(reason));
  await assert.rejects(retry(s => new Promise((_, no) => s.addEventListener("abort", () => no(new Error("cancelled by fn")))), { ...base, signal: c.signal }), (e: unknown) => e === reason);
});

test("aborted before the start: fn is never called", async () => {
  const f = fails(0), reason = new Error("too late");
  await assert.rejects(retry(f.fn, { ...base, signal: AbortSignal.abort(reason) }), (e: unknown) => e === reason);
  assert.equal(f.calls.length, 0);
});

test("no timer and no listener is left, on success and on failure", async () => {
  const c = counted();
  await retry(fails(3).fn, { ...base, signal: c.signal });
  assert.equal(active.size, 0, "after a success, active timers: " + active.size);
  assert.equal(c.listeners.size, 0, "after a success, listeners: " + c.listeners.size);
  await retry(fails(9).fn, { ...base, signal: c.signal }).catch(() => {});
  assert.equal(active.size, 0, "after a failure, active timers: " + active.size);
  assert.equal(c.listeners.size, 0, "after a failure, listeners: " + c.listeners.size);
});
` },
  solution: { "retry.ts": `export interface RetryOptions {
  attempts: number;
  baseMs: number;
  maxMs: number;
  timeoutMs: number;
  signal?: AbortSignal;
  random?: () => number;
  shouldRetry?: (err: unknown) => boolean;
}

export async function retry<T>(
  fn: (signal: AbortSignal, attempt: number) => Promise<T>,
  options: RetryOptions
): Promise<T> {
  const { attempts, baseMs, maxMs, timeoutMs, signal, random = Math.random, shouldRetry = () => true } = options;
  for (let attempt = 1; ; attempt++) {
    signal?.throwIfAborted();
    try {
      return await runOnce(fn, attempt, timeoutMs, signal);
    } catch (err) {
      signal?.throwIfAborted();
      if (attempt >= attempts || !shouldRetry(err)) throw err;
    }
    await wait(random() * Math.min(maxMs, baseMs * 2 ** (attempt - 1)), signal);
  }
}

// one attempt: the work, the timeout and the caller's abort race, and the losers are cleaned up
function runOnce<T>(
  fn: (signal: AbortSignal, attempt: number) => Promise<T>,
  attempt: number,
  timeoutMs: number,
  outer?: AbortSignal
): Promise<T> {
  const inner = new AbortController();
  const { promise, resolve, reject } = Promise.withResolvers<T>();
  const stop = (reason: unknown) => {
    reject(reason); // first, so that an error from fn can't win
    inner.abort(reason);
  };
  const onAbort = () => stop(outer!.reason);
  const timer = setTimeout(() => stop(new DOMException(\`no result after \${timeoutMs} ms\`, "TimeoutError")), timeoutMs);
  outer?.addEventListener("abort", onAbort);
  // the async wrapper turns a synchronous throw into a rejection, and a late one is handled here
  (async () => fn(inner.signal, attempt))().then(resolve, reject);
  return promise.finally(() => {
    clearTimeout(timer);
    outer?.removeEventListener("abort", onAbort);
  });
}

function wait(ms: number, signal?: AbortSignal): Promise<void> {
  const { promise, resolve, reject } = Promise.withResolvers<void>();
  const onAbort = () => reject(signal!.reason);
  const timer = setTimeout(resolve, ms);
  signal?.addEventListener("abort", onAbort);
  return promise.finally(() => {
    clearTimeout(timer);
    signal?.removeEventListener("abort", onAbort);
  });
}
` },
  hints: [
    { en: `Split it: <code>wait(ms, signal)</code> is a sleep that can be aborted, and <code>runOnce</code> is one attempt with its timeout. The loop itself then stays about ten lines.`, he: `פצל את זה: הפונקציה <code>wait(ms, signal)</code> היא שינה שאפשר לבטל, ו-<code>runOnce</code> היא ניסיון אחד עם ה-timeout שלו. הלולאה עצמה נשארת בערך עשר שורות.` },
    { en: `In both helpers use <code>Promise.withResolvers()</code>. The timer and the abort listener settle the promise, and <code>.finally()</code> clears the timer and removes the listener, whoever won.`, he: `בשתי פונקציות העזר השתמש ב-<code>Promise.withResolvers()</code>. הטיימר וה-listener של ה-abort מסיימים את ה-promise, ו-<code>.finally()</code> מנקה את הטיימר ומסיר את ה-listener, לא משנה מי ניצח.` },
    { en: `On abort or timeout, call <code>reject(reason)</code> <b>before</b> <code>inner.abort(reason)</code>. In the <code>catch</code> of the loop, call <code>signal?.throwIfAborted()</code> before you ask <code>shouldRetry</code>.`, he: `ב-abort או ב-timeout קרא ל-<code>reject(reason)</code> <b>לפני</b> <code>inner.abort(reason)</code>. ב-<code>catch</code> של הלולאה קרא ל-<code>signal?.throwIfAborted()</code> לפני ששואלים את <code>shouldRetry</code>.` }
  ],
  lessons: ["math-retries-timeouts-limits", "arch-resilience"],
  after: {
    en: `<ul><li>Retry in one layer only. Three layers with 4 attempts each turn one failing request into up to 64, exactly when the service is weak. A <b>retry budget</b> (for example, retries may be 10% of the traffic) limits the damage.</li><li>A timeout means "I don't know", not "it failed". The server may have done the work. Retry a write only when it is idempotent, for example with an idempotency key.</li><li>Not every error deserves a retry. For HTTP: usually 408, 429, 502, 503 and 504, and respect <code>Retry-After</code>. A 400 or a 403 will fail again.</li><li>Give the whole operation a deadline too. With the numbers of the tests, 4 attempts can take 4.6 seconds, and the caller may have left long ago.</li></ul>`,
    he: `<ul><li>עשה retry בשכבה אחת בלבד. שלוש שכבות עם 4 ניסיונות כל אחת הופכות בקשה אחת שנכשלת לעד 64, בדיוק כשהשירות חלש. <b>retry budget</b> (למשל: retry-ים הם עד 10% מהתעבורה) מגביל את הנזק.</li><li>המשמעות של timeout היא "אני לא יודע", ולא "זה נכשל". אולי השרת כבר ביצע את העבודה. עשה retry לכתיבה רק כשהיא idempotent, למשל עם idempotency key.</li><li>לא כל שגיאה מצדיקה retry. ב-HTTP אלה בדרך כלל 408, 429, 502, 503 ו-504, וצריך לכבד את <code>Retry-After</code>. תשובת 400 או 403 תיכשל שוב.</li><li>תן deadline גם לפעולה כולה. עם המספרים של הטסטים, 4 ניסיונות יכולים לקחת 4.6 שניות, ואולי הקורא כבר עזב מזמן.</li></ul>`
  }
},
{
  id: "js-typed-bus", track: "js", level: 4, kind: "write", minutes: 45,
  title: { en: "An event bus where the wrong event doesn't compile", he: "event bus שבו אירוע לא נכון לא מתקמפל" },
  why: { en: "Events tie modules together with strings. A typo in a name fails silently: nothing throws, the handler just never runs. TypeScript can check the name, the payload and even a wildcard.", he: "אירועים מחברים בין מודולים בעזרת מחרוזות. שגיאת כתיב בשם נכשלת בשקט: שום דבר לא זורק, וה-handler פשוט לא רץ. TypeScript יכול לבדוק את השם, את ה-payload ואפילו wildcard." },
  learn: {
    en: `<p>The whole contract is one type that maps names to payloads. Three tools do the rest.</p>
<p><b>1. A tuple as rest arguments</b> makes an argument required for some keys and forbidden for others:</p>
<pre>interface Commands { stop: void; scale: { replicas: number } }
type Args&lt;V&gt; = [V] extends [void] ? [] : [value: V];
declare function run&lt;K extends keyof Commands&gt;(name: K, ...args: Args&lt;Commands[K]&gt;): void;
run("stop");
run("scale", { replicas: 3 });
run("scale");                    // compile error</pre>
<p>The brackets in <code>[V] extends [void]</code> stop TypeScript from splitting a union into its parts.</p>
<p><b>2. Template literal types with <code>infer</code></b> take a string type apart:</p>
<pre>type Host&lt;U&gt; = U extends \`\${infer H}:\${string}\` ? H : never;
type H = Host&lt;"db:5432" | "web:80"&gt;;      // "db" | "web"</pre>
<p><b>3. A mapped type with <code>never</code> as a filter.</b> A union drops every <code>never</code>, so only the wanted members stay:</p>
<pre>type Numeric&lt;T&gt; = { [K in keyof T]: T[K] extends number ? K : never }[keyof T];
type N = Numeric&lt;{ cpu: number; name: string; mem: number }&gt;;   // "cpu" | "mem"</pre>
<p><b>At runtime</b> the hard question is what happens when a handler subscribes or unsubscribes while an event is being delivered. Decide it, write it down, and test it.</p>`,
    he: `<p>כל החוזה הוא טיפוס אחד שממפה שמות ל-payload-ים. שלושה כלים עושים את השאר.</p>
<p><b>1. שימוש ב-tuple בתור rest arguments</b> הופך ארגומנט לחובה במפתחות מסוימים ולאסור באחרים:</p>
<pre>interface Commands { stop: void; scale: { replicas: number } }
type Args&lt;V&gt; = [V] extends [void] ? [] : [value: V];
declare function run&lt;K extends keyof Commands&gt;(name: K, ...args: Args&lt;Commands[K]&gt;): void;
run("stop");
run("scale", { replicas: 3 });
run("scale");                    // compile error</pre>
<p>הסוגריים ב-<code>[V] extends [void]</code> מונעים מ-TypeScript לפצל union לחלקים שלו.</p>
<p><b>2. טיפוסי template literal עם <code>infer</code></b> מפרקים טיפוס של מחרוזת:</p>
<pre>type Host&lt;U&gt; = U extends \`\${infer H}:\${string}\` ? H : never;
type H = Host&lt;"db:5432" | "web:80"&gt;;      // "db" | "web"</pre>
<p><b>3. טיפוס ממופה עם <code>never</code> בתור מסנן.</b> כל <code>never</code> נעלם מתוך union, ולכן נשארים רק החברים שרוצים:</p>
<pre>type Numeric&lt;T&gt; = { [K in keyof T]: T[K] extends number ? K : never }[keyof T];
type N = Numeric&lt;{ cpu: number; name: string; mem: number }&gt;;   // "cpu" | "mem"</pre>
<p><b>בזמן ריצה</b> השאלה הקשה היא מה קורה כש-handler נרשם או מבטל רישום בזמן שאירוע נמסר. תחליט, תכתוב את זה ותבדוק את זה.</p>`
  },
  task: {
    en: `<p>Write <code>createBus&lt;Events&gt;()</code> in <code>bus.ts</code>. <code>Events</code> is an <code>interface</code> or a type from names to payloads. Every name has two parts, such as <code>"order.paid"</code>.</p><ul><li><code>on(pattern, handler)</code> and <code>once(pattern, handler)</code>: the pattern is a full name, or an area with a star, such as <code>"order.*"</code>. The handler gets one object <code>{ name, payload }</code>. Both return a function that removes this subscription only, and calling it twice is fine.</li><li><code>emit(name, payload)</code> runs the matching handlers in the order they subscribed. For a payload of type <code>void</code> there is no second argument, and the handler sees <code>payload: undefined</code>.</li><li><b>Changes during a delivery:</b> a handler that was added by another handler doesn't get the current event. A handler that was removed before its turn doesn't run. A <code>once</code> handler runs one time, even if it emits the same event itself.</li><li><b>Errors:</b> if handlers throw, the others still run, and then <code>emit</code> throws an <code>AggregateError</code> whose <code>errors</code> are the thrown values in order, also when there is only one.</li><li><b>Types:</b> these must not compile: an unknown name or area, a missing, extra or wrong payload, and using a payload as if it belonged to another event. With <code>"order.*"</code>, checking <code>event.name</code> narrows <code>event.payload</code>.</li></ul>`,
    he: `<p>כתוב את <code>createBus&lt;Events&gt;()</code> ב-<code>bus.ts</code>. הטיפוס <code>Events</code> הוא <code>interface</code> או type שממפה שמות ל-payload-ים. בכל שם יש שני חלקים, כמו <code>"order.paid"</code>.</p><ul><li>המתודות <code>on(pattern, handler)</code> ו-<code>once(pattern, handler)</code>: ה-pattern הוא שם מלא, או אזור עם כוכבית כמו <code>"order.*"</code>. ה-handler מקבל אובייקט אחד <code>{ name, payload }</code>. שתיהן מחזירות פונקציה שמסירה רק את הרישום הזה, ומותר לקרוא לה פעמיים.</li><li>המתודה <code>emit(name, payload)</code> מריצה את ה-handler-ים המתאימים לפי סדר הרישום. כשה-payload הוא מטיפוס <code>void</code> אין ארגומנט שני, וה-handler רואה <code>payload: undefined</code>.</li><li><b>שינויים בזמן מסירה:</b> handler שנוסף על ידי handler אחר לא מקבל את האירוע הנוכחי. handler שהוסר לפני שהגיע תורו לא רץ. handler של <code>once</code> רץ פעם אחת, גם אם הוא עצמו שולח את אותו אירוע.</li><li><b>שגיאות:</b> אם handler-ים זורקים, השאר בכל זאת רצים, ואז <code>emit</code> זורקת <code>AggregateError</code> שה-<code>errors</code> שלה הם הערכים שנזרקו, לפי הסדר. כך גם כשיש רק אחד.</li><li><b>טיפוסים:</b> אסור שיתקמפלו: שם או אזור לא מוכר, payload חסר, מיותר או שגוי, ושימוש ב-payload כאילו הוא שייך לאירוע אחר. עם <code>"order.*"</code>, בדיקה של <code>event.name</code> מצמצמת את הטיפוס של <code>event.payload</code>.</li></ul>`
  },
  files: { "bus.ts": `// Works for the simple case, and accepts every mistake.
type Handler = (event: any) => void;

export function createBus<Events = any>() {
  const handlers = new Map<string, Handler[]>();
  const on = (pattern: string, handler: Handler) => {
    const list = handlers.get(pattern) ?? [];
    list.push(handler);
    handlers.set(pattern, list);
    return () => { list.splice(list.indexOf(handler), 1); };
  };
  return {
    on,
    once(pattern: string, handler: Handler) {
      const off = on(pattern, event => { handler(event); off(); });
      return off;
    },
    emit(name: string, payload?: any): void {
      handlers.get(name)?.forEach(handler => handler({ name, payload }));
    }
  };
}
` },
  tests: { "bus.test.ts": `import { test } from "node:test";
import assert from "node:assert/strict";
import { createBus } from "./bus.ts";

interface Events {
  "order.created": { id: number };
  "order.paid": { id: number; amount: number };
  "orders.archived": { count: number };
  "app.stopping": void;
}

test("a full name gets only its own event, as { name, payload }", () => {
  const bus = createBus<Events>(), got: unknown[] = [];
  bus.on("order.paid", e => { got.push(e); });
  bus.emit("order.created", { id: 1 });
  bus.emit("order.paid", { id: 1, amount: 900 });
  assert.deepEqual(got, [{ name: "order.paid", payload: { id: 1, amount: 900 } }]);
});

test("a star gets the whole area, and nothing from orders.*", () => {
  const bus = createBus<Events>(), got: string[] = [];
  bus.on("order.*", e => { got.push(e.name); });
  bus.emit("order.created", { id: 1 });
  bus.emit("orders.archived", { count: 5 });
  bus.emit("order.paid", { id: 1, amount: 900 });
  assert.deepEqual(got, ["order.created", "order.paid"]);
});

test("a void event has no payload", () => {
  const bus = createBus<Events>(), got: unknown[] = [];
  bus.on("app.*", e => { got.push(e.name, e.payload); });
  bus.emit("app.stopping");
  assert.deepEqual(got, ["app.stopping", undefined]);
});

test("handlers run in the order they subscribed, names and stars mixed", () => {
  const bus = createBus<Events>(), got: string[] = [];
  bus.on("order.*", () => { got.push("star 1"); });
  bus.on("order.paid", () => { got.push("name"); });
  bus.on("order.*", () => { got.push("star 2"); });
  bus.emit("order.paid", { id: 1, amount: 2 });
  assert.deepEqual(got, ["star 1", "name", "star 2"]);
});

test("the returned function removes one subscription, and twice is fine", () => {
  const bus = createBus<Events>();
  let n = 0;
  const count = () => { n++; };
  const off = bus.on("order.paid", count);
  bus.on("order.paid", count);
  bus.on("order.paid", count);
  off();
  off();
  bus.emit("order.paid", { id: 1, amount: 2 });
  assert.equal(n, 2, "calls of the two subscriptions that are left");
});

test("once runs one time, also when it emits the same event", () => {
  const bus = createBus<Events>();
  let n = 0;
  bus.once("order.*", () => { n++; if (n < 5) bus.emit("order.created", { id: 2 }); });
  bus.emit("order.created", { id: 1 });
  bus.emit("order.created", { id: 3 });
  assert.equal(n, 1);
});

test("once can be cancelled before it runs", () => {
  const bus = createBus<Events>();
  let n = 0;
  bus.once("order.paid", () => { n++; })();
  bus.emit("order.paid", { id: 1, amount: 2 });
  assert.equal(n, 0);
});

test("a handler that is added during a delivery waits for the next event", () => {
  const bus = createBus<Events>(), got: string[] = [];
  bus.once("order.paid", () => { bus.on("order.paid", () => { got.push("late"); }); });
  bus.emit("order.paid", { id: 1, amount: 2 });
  assert.deepEqual(got, []);
  bus.emit("order.paid", { id: 1, amount: 2 });
  assert.deepEqual(got, ["late"]);
});

test("a handler that is removed before its turn doesn't run, and nobody is skipped", () => {
  const bus = createBus<Events>(), got: string[] = [];
  const offA = bus.on("order.paid", () => { got.push("a"); offA(); offB(); });
  const offB = bus.on("order.paid", () => { got.push("b"); });
  bus.on("order.paid", () => { got.push("c"); });
  bus.emit("order.paid", { id: 1, amount: 2 });
  assert.deepEqual(got, ["a", "c"]);
});

test("one bad handler doesn't stop the others, and emit reports all the errors", () => {
  const bus = createBus<Events>(), got: string[] = [], first = new Error("first"), second = new Error("second");
  bus.on("order.paid", () => { throw first; });
  bus.on("order.*", () => { got.push("ran"); });
  bus.on("order.paid", () => { throw second; });
  assert.throws(() => bus.emit("order.paid", { id: 1, amount: 2 }), (e: any) => {
    assert.ok(e instanceof AggregateError, "expected an AggregateError, got " + e);
    assert.ok(e.errors.length === 2 && e.errors[0] === first && e.errors[1] === second, "errors must be [first, second]");
    return true;
  });
  assert.deepEqual(got, ["ran"]);
});
` },
  checks: [
    { t: { en: "Wrong names and payloads don't compile", he: "שמות ו-payload-ים שגויים לא מתקמפלים" }, run: (T) => INFRA.katas.find(k => k.id === "js-deploy-union").lib.compile(T, `import { createBus } from "./bus.ts";
interface Events { "order.created": { id: number }; "order.paid": { id: number; amount: number }; "user.renamed": string; "app.stopping": void }
export function never() {
  const bus = createBus<Events>();
  bus.emit("order.created", { id: 1 });
  bus.emit("user.renamed", "dana");
  bus.emit("app.stopping");
  const off: () => void = bus.once("app.*", () => {});
  off();
  // @ts-expect-error
  bus.emit("order.payed", { id: 1, amount: 2 });
  // @ts-expect-error
  bus.emit("order.paid", { id: 1 });
  // @ts-expect-error
  bus.emit("order.paid");
  // @ts-expect-error
  bus.emit("app.stopping", { now: true });
  // @ts-expect-error
  bus.emit("order.*", { id: 1 });
  // @ts-expect-error
  bus.on("order.payed", () => {});
  // @ts-expect-error
  bus.on("payment.*", () => {});
  // @ts-expect-error
  bus.once("orders.*", () => {});
}`) },
    { t: { en: "A handler knows its events, and <code>event.name</code> narrows the payload", he: "ה-handler מכיר את האירועים שלו, ו-<code>event.name</code> מצמצם את ה-payload" }, run: (T) => INFRA.katas.find(k => k.id === "js-deploy-union").lib.compile(T, `import { createBus } from "./bus.ts";
type Events = { "order.created": { id: number }; "order.paid": { id: number; amount: number }; "user.renamed": string; "app.stopping": void };
export function never() {
  const bus = createBus<Events>();
  bus.on("order.paid", e => { const n: number = e.payload.amount; const name: "order.paid" = e.name; return void [n, name]; });
  bus.on("user.*", e => { const s: string = e.payload.toUpperCase(); return void s; });
  bus.on("order.*", e => {
    const id: number = e.payload.id;
    const name: "order.created" | "order.paid" = e.name;
    if (e.name === "order.paid") { const amount: number = e.payload.amount; return void amount; }
    return void [id, name];
  });
  // @ts-expect-error
  bus.on("order.*", e => void e.payload.amount);
  // @ts-expect-error
  bus.on("order.created", e => void e.payload.amount);
  // @ts-expect-error
  bus.once("order.*", e => void (e.name === "user.renamed"));
  // @ts-expect-error
  bus.once("order.paid", e => void e.payload.nope);
}`) }
  ],
  solution: { "bus.ts": `type Name<E> = keyof E & string;
type Area<N> = N extends \`\${infer A}.\${string}\` ? A : never;

/** A full name, or an area with a star. */
export type Pattern<E> = Name<E> | \`\${Area<Name<E>>}.*\`;

/** The union of { name, payload } for every event that fits the pattern P. */
export type EventOf<E, P> = {
  [K in Name<E>]: P extends K | \`\${Area<K>}.*\` ? { name: K; payload: E[K] } : never;
}[Name<E>];

type Payload<V> = [V] extends [void] ? [] : [payload: V];

export interface Bus<E> {
  on<P extends Pattern<E>>(pattern: P, handler: (event: EventOf<E, P>) => void): () => void;
  once<P extends Pattern<E>>(pattern: P, handler: (event: EventOf<E, P>) => void): () => void;
  emit<K extends Name<E>>(name: K, ...payload: Payload<E[K]>): void;
}

interface Subscription { pattern: string; once: boolean; handler: (event: any) => void }

const matches = (pattern: string, name: string) =>
  pattern === name || (pattern.endsWith(".*") && name.startsWith(pattern.slice(0, -1)));

export function createBus<E>(): Bus<E> {
  const subs = new Set<Subscription>(); // a Set keeps the order, and one object per call keeps them apart
  const add = (sub: Subscription) => {
    subs.add(sub);
    return () => { subs.delete(sub); };
  };
  return {
    on: (pattern, handler) => add({ pattern, handler, once: false }),
    once: (pattern, handler) => add({ pattern, handler, once: true }),
    emit(name, ...[payload]) {
      const errors: unknown[] = [];
      for (const sub of [...subs]) { // a copy: subscriptions added from now on wait for the next event
        if (!matches(sub.pattern, name) || !subs.has(sub)) continue;
        if (sub.once) subs.delete(sub); // before the call, because the handler may emit again
        try {
          sub.handler({ name, payload });
        } catch (err) {
          errors.push(err);
        }
      }
      if (errors.length) throw new AggregateError(errors, \`\${errors.length} handler(s) of \${name} failed\`);
    }
  };
}
` },
  hints: [
    { en: `Runtime first: keep one ordered <code>Set</code> of objects <code>{ pattern, handler, once }</code>. In <code>emit</code>, loop over a copy, and check that the object is still in the <code>Set</code> before you call it.`, he: `קודם זמן הריצה: החזק <code>Set</code> אחד מסודר של אובייקטים <code>{ pattern, handler, once }</code>. ב-<code>emit</code> רוץ על עותק, ובדוק שהאובייקט עדיין ב-<code>Set</code> לפני שאתה קורא לו.` },
    { en: `For <code>emit</code>: <code>&lt;K extends keyof E &amp; string&gt;(name: K, ...payload: [E[K]] extends [void] ? [] : [E[K]])</code>. Don't write <code>E extends Record&lt;string, unknown&gt;</code>: an <code>interface</code> doesn't fit it.`, he: `בשביל <code>emit</code>: <code>&lt;K extends keyof E &amp; string&gt;(name: K, ...payload: [E[K]] extends [void] ? [] : [E[K]])</code>. אל תכתוב <code>E extends Record&lt;string, unknown&gt;</code>: טיפוס <code>interface</code> לא מתאים לזה.` },
    { en: `The event for a pattern <code>P</code> is a filtered union: <code>{ [K in keyof E &amp; string]: P extends K | \`\${Area&lt;K&gt;}.*\` ? { name: K; payload: E[K] } : never }[keyof E &amp; string]</code>.`, he: `האירוע של pattern בשם <code>P</code> הוא union מסונן: <code>{ [K in keyof E &amp; string]: P extends K | \`\${Area&lt;K&gt;}.*\` ? { name: K; payload: E[K] } : never }[keyof E &amp; string]</code>.` }
  ],
  lessons: ["ts-platform-toolbox", "arch-event-driven"],
  after: {
    en: `<ul><li>There is still a hole. If the name is a variable of type <code>"order.created" | "order.paid"</code>, then <code>K</code> is the whole union, and a payload of the wrong one compiles. One argument of type <code>{ name, payload }</code>, a real discriminated union, closes it.</li><li>The Node.js <code>EventEmitter</code> behaves differently: when a listener throws, the listeners after it don't run. It also copies the list first, so a listener that was removed during <code>emit</code> still runs that one time.</li><li>An <code>async</code> handler returns a promise that this bus drops, and its error becomes an unhandled rejection. For async handlers, make <code>emit</code> collect them with <code>Promise.allSettled</code>.</li><li>An event bus in memory loses everything on a crash and doesn't reach the other replicas. For "the order was paid, send the invoice", use a broker or an outbox table.</li></ul>`,
    he: `<ul><li>עדיין יש חור. אם השם הוא משתנה מטיפוס <code>"order.created" | "order.paid"</code>, אז <code>K</code> הוא כל ה-union, ו-payload של האירוע הלא נכון מתקמפל. ארגומנט אחד מטיפוס <code>{ name, payload }</code>, שהוא discriminated union אמיתי, סוגר אותו.</li><li>המחלקה <code>EventEmitter</code> של Node.js מתנהגת אחרת: כש-listener זורק, ה-listener-ים שאחריו לא רצים. היא גם מעתיקה קודם את הרשימה, ולכן listener שהוסר בזמן <code>emit</code> עדיין רץ בפעם הזאת.</li><li>כש-handler הוא <code>async</code>, הוא מחזיר promise שה-bus הזה זורק לפח, והשגיאה שלו הופכת ל-unhandled rejection. בשביל handler-ים כאלה, תן ל-<code>emit</code> לאסוף אותם עם <code>Promise.allSettled</code>.</li><li>כשה-event bus נמצא בזיכרון, הכול הולך לאיבוד בקריסה, והאירועים לא מגיעים ל-replicas האחרים. בשביל "ההזמנה שולמה, שלח חשבונית" השתמש ב-broker או בטבלת outbox.</li></ul>`
  }
}
);
