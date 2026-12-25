window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };

// Writing SQL: foundations & joins, window functions, CTEs & advanced SQL.
// Every query and result set below was executed (SQLite 3.45 for the portable parts),
// then shown in PostgreSQL shape (psql with \pset null NULL).
// Snippets shared by the English and Hebrew bodies live in P / W / C (scoped in an IIFE).
(function () {

/* ---------- Lesson 1: SQL foundations & joins ---------- */
const P = {
order: `written order:    SELECT → FROM → WHERE → GROUP BY → HAVING → ORDER BY → LIMIT
evaluation order: FROM / JOIN → WHERE → GROUP BY → HAVING → SELECT → DISTINCT → ORDER BY → LIMIT`,
alias: `SELECT id, amount * 1.17 AS gross FROM orders WHERE gross &gt; 100;
ERROR:  column "gross" does not exist

-- fix: repeat the expression in WHERE (ORDER BY runs after SELECT, so the alias works there)
SELECT id, amount * 1.17 AS gross
FROM orders
WHERE amount * 1.17 &gt; 100
ORDER BY gross DESC;

 id  | gross
-----+--------
 103 | 234.00
 101 | 140.40
(2 rows)`,
data: `customers                    orders
 id | name  | city            id  | customer_id | amount | status
----+-------+-------         -----+-------------+--------+----------
  1 | Dana  | TLV             101 |           1 |    120 | paid
  2 | Avi   | Haifa           102 |           1 |     80 | paid
  3 | Noa   | TLV             103 |           2 |    200 | refunded
  4 | Yossi | NULL            104 |           5 |     50 | paid      -- customer 5 doesn't exist (legacy import, no FK)
                              105 |        NULL |     30 | paid      -- guest checkout

order_items                   employees
 order_id | sku | qty          id | name | manager_id
----------+-----+-----        ----+------+------------
      101 | A   |   1            1 | Rina |       NULL
      101 | B   |   2            2 | Omer |          1
      102 | A   |   1            3 | Tal  |          1
      103 | C   |   1            4 | Gil  |          2`,
inner: `SELECT c.name, o.id AS order_id, o.amount
FROM customers c
JOIN orders o ON o.customer_id = c.id      -- JOIN = INNER JOIN
ORDER BY o.id;

 name | order_id | amount
------+----------+--------
 Dana |      101 |    120
 Dana |      102 |     80
 Avi  |      103 |    200
(3 rows)          -- Noa, Yossi (no orders) and orders 104, 105 (no customer) are gone`,
left: `SELECT c.name, o.id AS order_id, o.amount
FROM customers c
LEFT JOIN orders o ON o.customer_id = c.id
ORDER BY c.id, o.id;

  name | order_id | amount
-------+----------+--------
 Dana  |      101 |    120
 Dana  |      102 |     80
 Avi   |      103 |    200
 Noa   |     NULL |   NULL
 Yossi |     NULL |   NULL
(5 rows)`,
leftTrap: `-- ❌ filter on the right table in WHERE: the NULL rows fail the test → silently an INNER JOIN
SELECT c.name, o.id AS order_id
FROM customers c LEFT JOIN orders o ON o.customer_id = c.id
WHERE o.status = 'paid';

 name | order_id
------+----------
 Dana |      101
 Dana |      102
(2 rows)

-- ✅ move the condition into ON: it decides which orders match, every customer stays
SELECT c.name, o.id AS order_id
FROM customers c LEFT JOIN orders o ON o.customer_id = c.id AND o.status = 'paid'
ORDER BY c.id, o.id;

  name | order_id
-------+----------
 Dana  |      101
 Dana  |      102
 Avi   |     NULL
 Noa   |     NULL
 Yossi |     NULL
(5 rows)`,
full: `SELECT c.name, o.id AS order_id
FROM customers c
FULL JOIN orders o ON o.customer_id = c.id
ORDER BY c.id, o.id;

  name | order_id
-------+----------
 Dana  |      101
 Dana  |      102
 Avi   |      103
 Noa   |     NULL      -- customer without orders (left side only)
 Yossi |     NULL
 NULL  |      104      -- orders without a customer (right side only)
 NULL  |      105
(7 rows)`,
crossSelf: `SELECT s.size, k.color FROM sizes s CROSS JOIN colors k;   -- 2 sizes × 2 colors

 size | color
------+-------
 S    | black
 S    | white
 M    | black
 M    | white
(4 rows)

-- self join: the same table twice, with two aliases
SELECT e.name AS employee, m.name AS manager
FROM employees e
LEFT JOIN employees m ON m.id = e.manager_id
ORDER BY e.id;

 employee | manager
----------+---------
 Rina     | NULL
 Omer     | Rina
 Tal      | Rina
 Gil      | Omer
(4 rows)`,
anti: `-- customers who never ordered — three ways to write it
-- 1) LEFT JOIN … IS NULL
SELECT c.name FROM customers c
LEFT JOIN orders o ON o.customer_id = c.id
WHERE o.id IS NULL;

-- 2) NOT EXISTS (preferred)
SELECT c.name FROM customers c
WHERE NOT EXISTS (SELECT 1 FROM orders o WHERE o.customer_id = c.id);

  name
-------
 Noa
 Yossi
(2 rows)      -- both queries

-- 3) NOT IN — order 105 has customer_id NULL...
SELECT c.name FROM customers c
WHERE c.id NOT IN (SELECT customer_id FROM orders);

 name
------
(0 rows)      -- !!`,
notinWhy: `3 NOT IN (1, 2, 5, NULL)
= 3 &lt;&gt; 1 AND 3 &lt;&gt; 2 AND 3 &lt;&gt; 5 AND 3 &lt;&gt; NULL
= TRUE  AND TRUE  AND TRUE  AND NULL
= NULL   → not TRUE → row filtered out`,
semi: `-- ❌ JOIN to test existence: one row per matching order
SELECT c.name FROM customers c
JOIN orders o ON o.customer_id = c.id AND o.status = 'paid';

 name
------
 Dana
 Dana
(2 rows)

-- ✅ semi-join: "is there at least one?" — each customer at most once, stops at the first match
SELECT c.name FROM customers c
WHERE EXISTS (SELECT 1 FROM orders o
              WHERE o.customer_id = c.id AND o.status = 'paid');

 name
------
 Dana
(1 row)`,
counts: `SELECT COUNT(*)                    AS all_rows,
       COUNT(customer_id)          AS with_customer,      -- skips NULLs
       COUNT(DISTINCT customer_id) AS distinct_customers
FROM orders;

 all_rows | with_customer | distinct_customers
----------+---------------+--------------------
        5 |             4 |                  3
(1 row)

SELECT status, COUNT(*) AS orders, SUM(amount) AS total
FROM orders
WHERE amount &gt;= 50            -- row filter, before grouping (drops order 105)
GROUP BY status
HAVING SUM(amount) &gt; 100;     -- group filter, after aggregation

  status  | orders | total
----------+--------+-------
 paid     |      3 |   250
 refunded |      1 |   200
(2 rows)`,
fanout: `-- ❌ revenue per customer, plus "number of items" — a second one-to-many join
SELECT c.name, SUM(o.amount) AS revenue, COUNT(i.sku) AS items
FROM customers c
JOIN orders o      ON o.customer_id = c.id
JOIN order_items i ON i.order_id = o.id
GROUP BY c.name ORDER BY c.name;

 name | revenue | items
------+---------+-------
 Avi  |     200 |     1
 Dana |     320 |     3       -- Dana really paid 200!
(2 rows)

-- why: the rows before GROUP BY — order 101 has 2 items, so its 120 appears twice
  id  | amount | sku
------+--------+-----
  101 |    120 | A
  101 |    120 | B
  102 |     80 | A

-- ✅ pre-aggregate the "many" side to one row per order, THEN join
WITH items AS (
  SELECT order_id, COUNT(*) AS items FROM order_items GROUP BY order_id
)
SELECT c.name, SUM(o.amount) AS revenue, SUM(COALESCE(i.items, 0)) AS items
FROM customers c
JOIN orders o     ON o.customer_id = c.id
LEFT JOIN items i ON i.order_id = o.id
GROUP BY c.name ORDER BY c.name;

 name | revenue | items
------+---------+-------
 Avi  |     200 |     1
 Dana |     200 |     3
(2 rows)`,
nulls: `SELECT NULL = NULL AS eq, NULL IS NULL AS is_null,
       (NULL = 1) OR TRUE AS or_true, (NULL = 1) AND FALSE AS and_false;

  eq  | is_null | or_true | and_false
------+---------+---------+-----------
 NULL | t       | t       | f
(1 row)

SELECT name FROM customers WHERE city &lt;&gt; 'TLV';

 name
------
 Avi
(1 row)       -- Yossi (city NULL) vanished: NULL &lt;&gt; 'TLV' is NULL, not TRUE

SELECT name FROM customers WHERE city IS DISTINCT FROM 'TLV';   -- NULL-safe

  name
-------
 Avi
 Yossi
(2 rows)`,
caseCoalesce: `SELECT name,
       COALESCE(city, 'unknown') AS city,                -- first non-NULL argument
       CASE WHEN city = 'TLV'  THEN 'center'
            WHEN city IS NULL  THEN 'n/a'
            ELSE 'north' END   AS region
FROM customers ORDER BY id;

  name  |  city   | region
--------+---------+--------
 Dana   | TLV     | center
 Avi    | Haifa   | north
 Noa    | TLV     | center
 Yossi  | unknown | n/a
(4 rows)`,
union: `SELECT city FROM customers WHERE id &lt;= 2       -- TLV, Haifa
UNION ALL
SELECT city FROM customers WHERE id IN (1, 3);  -- TLV, TLV

 city
-------
 TLV
 Haifa
 TLV
 TLV
(4 rows)      -- UNION ALL: just appends

-- UNION (… ORDER BY city): removes duplicates = an extra sort/hash over everything
 city
-------
 Haifa
 TLV
(2 rows)`,
upsert: `CREATE TABLE inventory (sku text PRIMARY KEY, qty int NOT NULL);
INSERT INTO inventory VALUES ('A', 10);

INSERT INTO inventory (sku, qty) VALUES ('A', 5), ('B', 3)
ON CONFLICT (sku) DO UPDATE SET qty = inventory.qty + EXCLUDED.qty;
-- EXCLUDED = the row you tried to insert

SELECT * FROM inventory ORDER BY sku;
 sku | qty
-----+-----
 A   |  15
 B   |   3
(2 rows)`,
updFrom: `-- set qty from a staging table (Postgres / SQLite syntax)
UPDATE inventory AS inv
SET    qty = st.new_qty
FROM   stock_count st              -- rows: ('B', 7), ('Z', 1)
WHERE  st.sku = inv.sku;
UPDATE 1                           -- 'Z' has no inventory row → nothing happens

 sku | qty
-----+-----
 A   |  15
 B   |   7

-- MySQL:      UPDATE inventory inv JOIN stock_count st ON st.sku = inv.sku SET inv.qty = st.new_qty;
-- SQL Server: UPDATE inv SET qty = st.new_qty FROM inventory inv JOIN stock_count st ON st.sku = inv.sku;`,
del: `BEGIN;
DELETE FROM orders
WHERE customer_id IS NULL
   OR customer_id NOT IN (SELECT id FROM customers)   -- safe here: customers.id is a NOT NULL PK
RETURNING id, customer_id;

 id  | customer_id
-----+-------------
 104 |           5
 105 |        NULL
(2 rows)
DELETE 2

-- expected 2? → COMMIT;   expected 2 and got 2,000,000? → ROLLBACK;
ROLLBACK;`
};

INFRA.lessons.push({
  id: "sql-basics-joins",
  track: "data",
  order: 70,
  icon: "🧮",
  level: 1,
  minutes: 18,
  title: { en: "SQL Foundations & Joins", he: "יסודות SQL ו-joins" },
  tldr: {
    en: "SQL runs FROM → WHERE → GROUP BY → HAVING → SELECT → ORDER BY → LIMIT, so think in rows: a join multiplies rows, NULL is 'unknown' (not a value), and every write you can't undo goes inside BEGIN … RETURNING … COMMIT.",
    he: "SQL רץ בסדר FROM ← WHERE ← GROUP BY ← HAVING ← SELECT ← ORDER BY ← LIMIT, אז תחשוב ב-rows: join מכפיל rows, NULL הוא 'לא ידוע' (לא ערך), וכל כתיבה שאי אפשר לבטל נכנסת בתוך BEGIN … RETURNING … COMMIT."
  },
  intro: {
    en: `<p>It's your second week, and you're asked for a small report: revenue per customer, with the number of items each one bought. You know a little SQL, so you join three tables, add a <code>SUM</code>, and get a neat table. You send it. An hour later somebody from finance writes that Dana paid 200, and in your report she paid 320.</p>
<p>There was no error. The query did exactly what it says, and that's the difficulty with SQL: a wrong query usually returns an answer that looks right.</p>
<p>Most of these mistakes come from a few ideas that are rarely explained: the order in which a query really runs, what a join does to the number of rows, and what NULL means. We'll go through them on a few tiny tables, small enough to check each result by eye, and find out on the way where Dana's extra 120 came from.</p>`,
    he: `<p>זה השבוע השני שלך, ומבקשים ממך דוח קטן: הכנסות לכל לקוח, עם מספר הפריטים שכל אחד קנה. אתה יודע קצת SQL, אז אתה עושה join לשלוש טבלאות, מוסיף <code>SUM</code>, ומקבל טבלה מסודרת. אתה שולח אותה. אחרי שעה מישהו מהכספים כותב שדנה שילמה 200, ובדוח שלך היא שילמה 320.</p>
<p>לא הייתה שום שגיאה. השאילתה עשתה בדיוק מה שכתוב בה, וזה הקושי עם SQL: שאילתה שגויה מחזירה בדרך כלל תשובה שנראית נכונה.</p>
<p>רוב הטעויות האלה נובעות מכמה רעיונות שכמעט לא מסבירים: הסדר שבו שאילתה באמת רצה, מה join עושה למספר השורות, ומה המשמעות של NULL. נעבור עליהם על כמה טבלאות זעירות, קטנות מספיק כדי לבדוק כל תוצאה בעין, ובדרך נמצא מאיפה הגיעו 120 השקלים העודפים של דנה.</p>`
  },
  analogy: {
    en: "A join is a wedding seating chart. INNER JOIN seats only guests who RSVP'd and have a table; LEFT JOIN seats every guest even if their table number is missing (they get a folding chair called NULL). And if one guest appears on three family lists, they get three chairs — that's join fan-out, and your headcount (SUM) is now wrong.",
    he: "join זה סידור הושבה בחתונה. INNER JOIN מושיב רק אורחים שאישרו הגעה ויש להם שולחן; LEFT JOIN מושיב כל אורח, גם אם אין לו מספר שולחן (הוא מקבל כיסא מתקפל שקוראים לו NULL). ואם אורח אחד מופיע בשלוש רשימות משפחתיות, הוא מקבל שלושה כיסאות — זה join fan-out, וספירת המוזמנים (SUM) שלך כבר לא נכונה."
  },
  sections: [
    {
      h: { en: "The order SQL really runs in (and why your alias fails in WHERE)", he: "הסדר שבו SQL באמת רץ (ולמה ה-alias נכשל ב-WHERE)" },
      body: {
        en: `<p>You write <code>SELECT</code> first, but the database evaluates it almost last. Compare the two lines, and notice where <code>SELECT</code> stands in each:</p>
<pre>${P.order}</pre>
<p>This order explains several errors that you'll meet every week. A column alias that was defined in <code>SELECT</code> doesn't exist yet when <code>WHERE</code>, <code>HAVING</code> or (by the standard) <code>GROUP BY</code> run. It does exist in <code>ORDER BY</code>, which runs later. In the same way, an aggregate can't appear in <code>WHERE</code> (<code>ERROR: aggregate functions are not allowed in WHERE</code>), because rows are filtered before there are groups. Groups are filtered in <code>HAVING</code>.</p>
<p><code>LIMIT</code> runs last. So without an <code>ORDER BY</code>, "the first 10 rows" are whatever the plan happened to produce, and they may change after a VACUUM or a new index.</p>
<p>Here is the alias error, and the query that works. The difference is only in the <code>WHERE</code> line:</p>
<pre>${P.alias}</pre>
<p><code>WHERE</code> repeats the calculation, and <code>ORDER BY</code> can use the name. If the expression is long, calculate it once in a subquery or a CTE, which works in every database. The dialects do differ here: Postgres also allows an alias in <code>GROUP BY</code>, MySQL allows it in <code>GROUP BY</code> and <code>HAVING</code>, and SQLite even in <code>WHERE</code>. That's how a query that "works locally" fails in Postgres.</p>
<p>These are the tables for the rest of the lesson. Three traps were put in on purpose: Yossi has no city, order 104 points to a customer that doesn't exist, and order 105 has no customer at all.</p>
<pre>${P.data}</pre>
<p>We have customers in one table and their orders in another. What happens when we connect them?</p>`,
        he: `<p>אתה כותב את <code>SELECT</code> ראשון, אבל ה-database מחשב אותו כמעט אחרון. השווה את שתי השורות, ושים לב איפה <code>SELECT</code> נמצא בכל אחת:</p>
<pre>${P.order}</pre>
<p>הסדר הזה מסביר כמה שגיאות שתפגוש כל שבוע. alias של עמודה שהוגדר ב-<code>SELECT</code> עוד לא קיים כש-<code>WHERE</code>, <code>HAVING</code> או (לפי התקן) <code>GROUP BY</code> רצים. הוא כן קיים ב-<code>ORDER BY</code>, שרץ מאוחר יותר. מאותה סיבה אי אפשר לשים אגרגציה ב-<code>WHERE</code> (<code>ERROR: aggregate functions are not allowed in WHERE</code>), כי השורות מסוננות לפני שיש קבוצות. קבוצות מסננים ב-<code>HAVING</code>.</p>
<p><code>LIMIT</code> רץ אחרון. לכן בלי <code>ORDER BY</code>, "10 השורות הראשונות" הן מה שיצא במקרה מה-plan, והן יכולות להשתנות אחרי VACUUM או אחרי index חדש.</p>
<p>הנה השגיאה של ה-alias, והשאילתה שעובדת. ההבדל הוא רק בשורת ה-<code>WHERE</code>:</p>
<pre>${P.alias}</pre>
<p><code>WHERE</code> חוזר על החישוב, ו-<code>ORDER BY</code> יכול להשתמש בשם. אם הביטוי ארוך, חשב אותו פעם אחת ב-subquery או ב-CTE, וזה עובד בכל database. הדיאלקטים כן שונים כאן: Postgres מרשה alias גם ב-<code>GROUP BY</code>, ב-MySQL הוא מותר ב-<code>GROUP BY</code> וב-<code>HAVING</code>, ו-SQLite מרשה אותו אפילו ב-<code>WHERE</code>. ככה שאילתה ש"עובדת אצלי" נכשלת ב-Postgres.</p>
<p>אלה הטבלאות להמשך השיעור. יש בהן שלוש מלכודות בכוונה: ליוסי אין עיר, הזמנה 104 מצביעה על לקוח שלא קיים, ולהזמנה 105 אין לקוח בכלל.</p>
<pre>${P.data}</pre>
<p>יש לנו לקוחות בטבלה אחת וההזמנות שלהם בטבלה אחרת. מה קורה כשמחברים אותן?</p>`
      }
    },
    {
      h: { en: "Joins, row by row (no Venn diagrams)", he: "joins, שורה אחרי שורה (בלי דיאגרמות ון)" },
      body: {
        en: `<p>A join takes every row on the left and pairs it with every row on the right for which <code>ON</code> is true. That's the whole mechanism. A customer with two orders becomes two rows. The kinds of join differ in only one thing: what happens to rows that found <strong>no</strong> partner.</p>
<p>A plain <code>JOIN</code> (INNER) drops them. Before you look at the result, guess how many rows will come back:</p>
<pre>${P.inner}</pre>
<p>Dana appears twice, and four rows disappeared without a word: two customers and two orders. When you do want to see customers without orders, use a <strong>LEFT JOIN</strong>. It keeps every row on the left, and puts NULL where there is no partner:</p>
<pre>${P.left}</pre>
<p>Now comes the most common mistake with LEFT JOIN. You want only paid orders, so you add a <code>WHERE</code>, and the customers without orders are gone again. Compare where the condition stands in the two queries:</p>
<pre>${P.leftTrap}</pre>
<p>In the first query, Noa's status is NULL, <code>NULL = 'paid'</code> isn't true, and <code>WHERE</code> removes her. The LEFT JOIN has quietly become an INNER JOIN. In the second, the condition is part of <code>ON</code>: it decides which orders match, and every customer stays.</p>
<p>Two more kinds keep rows without a partner. A <strong>RIGHT JOIN</strong> is a LEFT JOIN with the tables swapped, and most teams write LEFT and change the order. A <strong>FULL JOIN</strong> keeps the lonely rows of both sides, which is perfect for comparing two systems: what's in A and not in B, and the opposite.</p>
<pre>${P.full}</pre>
<p>All our traps show up here, orders 104 and 105 included. MySQL has no FULL JOIN, so there you write a LEFT JOIN, then <code>UNION ALL</code>, then a RIGHT JOIN with <code>WHERE left.id IS NULL</code>.</p>
<p>The last two are a <strong>CROSS JOIN</strong>, which returns every combination and has no <code>ON</code>, and a <strong>self join</strong>, which is the same table twice under two aliases:</p>
<pre>${P.crossSelf}</pre>
<p>A cross join is useful for building grids, such as sizes × colours or days × products. It's dangerous when it happens by accident: forget the <code>ON</code> condition, and 10k × 10k rows become 100M. In the self join, note that Rina has no manager and still appears, thanks to the LEFT JOIN.</p>
<p>Often you don't want the other table's data at all. You only want to know whether there is a matching row.</p>`,
        he: `<p>join לוקח כל שורה משמאל ומצמיד אותה לכל שורה מימין שעבורה <code>ON</code> נכון. זה כל המנגנון. לקוח עם שתי הזמנות הופך לשתי שורות. סוגי ה-join נבדלים רק בדבר אחד: מה קורה לשורות ש<strong>לא</strong> מצאו בן זוג.</p>
<p><code>JOIN</code> רגיל (INNER) זורק אותן. לפני שאתה מסתכל בתוצאה, נחש כמה שורות יחזרו:</p>
<pre>${P.inner}</pre>
<p>דנה מופיעה פעמיים, וארבע שורות נעלמו בלי מילה: שני לקוחות ושתי הזמנות. כשאתה כן רוצה לראות לקוחות בלי הזמנות, השתמש ב-<strong>LEFT JOIN</strong>. הוא שומר כל שורה משמאל, ושם NULL איפה שאין בן זוג:</p>
<pre>${P.left}</pre>
<p>עכשיו מגיעה הטעות הנפוצה ביותר עם LEFT JOIN. אתה רוצה רק הזמנות ששולמו, אז אתה מוסיף <code>WHERE</code>, והלקוחות בלי הזמנות שוב נעלמים. השווה איפה התנאי נמצא בשתי השאילתות:</p>
<pre>${P.leftTrap}</pre>
<p>בשאילתה הראשונה ה-status של נועה הוא NULL, הביטוי <code>NULL = 'paid'</code> לא נכון, ו-<code>WHERE</code> מסיר אותה. ה-LEFT JOIN הפך בשקט ל-INNER JOIN. בשנייה התנאי הוא חלק מה-<code>ON</code>: הוא מחליט אילו הזמנות מתאימות, וכל לקוח נשאר.</p>
<p>יש עוד שני סוגים ששומרים שורות בלי בן זוג. <strong>RIGHT JOIN</strong> הוא LEFT JOIN עם טבלאות הפוכות, ורוב הצוותים כותבים LEFT ומחליפים את הסדר. <strong>FULL JOIN</strong> שומר את השורות הבודדות משני הצדדים, וזה מושלם להשוואה בין שתי מערכות: מה יש ב-A ואין ב-B, ולהפך.</p>
<pre>${P.full}</pre>
<p>כל המלכודות שלנו מופיעות כאן, כולל הזמנות 104 ו-105. ב-MySQL אין FULL JOIN, ולכן כותבים שם LEFT JOIN, אחריו <code>UNION ALL</code>, ואחריו RIGHT JOIN עם <code>WHERE left.id IS NULL</code>.</p>
<p>נשארו שניים: <strong>CROSS JOIN</strong>, שמחזיר כל צירוף אפשרי ואין לו <code>ON</code>, ו-<strong>self join</strong>, שהוא אותה טבלה פעמיים תחת שני aliases:</p>
<pre>${P.crossSelf}</pre>
<p>CROSS JOIN שימושי לבניית רשתות, כמו מידות × צבעים או ימים × מוצרים. הוא מסוכן כשהוא קורה בטעות: שוכחים את תנאי ה-<code>ON</code>, ו-10k × 10k שורות הופכות ל-100M. ב-self join, שים לב שלרינה אין מנהל והיא עדיין מופיעה, בזכות ה-LEFT JOIN.</p>
<p>הרבה פעמים אתה בכלל לא רוצה את הדאטה של הטבלה השנייה. אתה רק רוצה לדעת אם יש שם שורה מתאימה.</p>`
      }
    },
    {
      h: { en: "Anti-joins and semi-joins: \"has no …\" and \"has at least one …\"", he: "anti-join ו-semi-join: \"אין לו …\" ו\"יש לו לפחות …\"" },
      body: {
        en: `<p>Half of the questions in real life are like that: users who never logged in, orders without a shipment, customers who bought at least once. The first kind, "has none", is called an <strong>anti-join</strong>.</p>
<p>Here are three ways to find customers who never ordered. They look equivalent, so watch the result of the third:</p>
<pre>${P.anti}</pre>
<p>The first two found Noa and Yossi. The third returned nothing, with no error, because of one order without a customer. To see why, open <code>x NOT IN (list)</code> into what it means, a chain of <code>&lt;&gt;</code> joined by AND:</p>
<pre>${P.notinWhy}</pre>
<p>"Is 3 different from an unknown value?" has the answer "unknown", so the whole chain can never be TRUE. One NULL in the list is enough to remove every row of the result.</p>
<blockquote>⚠️ Production tip: don't use <code>NOT IN (subquery)</code> unless the column in the subquery is <code>NOT NULL</code>. Use <code>NOT EXISTS</code>. It's safe with NULL, and Postgres plans it as a real <em>Hash Anti Join</em>, while <code>NOT IN</code> over a large subquery may fall back to scanning a subplan for every row.</blockquote>
<p>The opposite question, "has at least one", is a <strong>semi-join</strong>. With a regular JOIN, a customer comes back once for each matching order, and then somebody "fixes" it with DISTINCT, which costs a sort or a hash. <code>EXISTS</code> returns each row at most once, and can stop at the first match:</p>
<pre>${P.semi}</pre>
<p>Two rows for Dana in the first, one in the second. If you don't need columns from the other table, don't join it.</p>
<blockquote>💡 Real world: <code>IN (subquery)</code> is also a semi-join, and it's fine. NULLs hurt only NOT IN. Modern planners turn <code>IN</code> and <code>EXISTS</code> into the same plan, so choose the one that reads better, and not a JOIN with DISTINCT.</blockquote>
<p>A duplicate row is easy to see in a list of names. Once you sum the rows, you can't see it anymore, and that's what happened to Dana.</p>`,
        he: `<p>חצי מהשאלות בחיים האמיתיים הן כאלה: משתמשים שלא התחברו אף פעם, הזמנות בלי משלוח, לקוחות שקנו לפחות פעם אחת. לסוג הראשון, "אין לו", קוראים <strong>anti-join</strong>.</p>
<p>הנה שלוש דרכים למצוא לקוחות שלא הזמינו אף פעם. הן נראות זהות, אז שים לב לתוצאה של השלישית:</p>
<pre>${P.anti}</pre>
<p>שתי הראשונות מצאו את נועה ואת יוסי. השלישית לא החזירה כלום, בלי שגיאה, בגלל הזמנה אחת בלי לקוח. כדי לראות למה, פתח את <code>x NOT IN (list)</code> למה שהוא אומר, שרשרת של <code>&lt;&gt;</code> שמחוברת ב-AND:</p>
<pre>${P.notinWhy}</pre>
<p>על השאלה "האם 3 שונה מערך לא ידוע?" התשובה היא "לא ידוע", ולכן כל השרשרת לא יכולה להיות TRUE. מספיק NULL אחד ברשימה כדי להסיר את כל השורות מהתוצאה.</p>
<blockquote>⚠️ טיפ מפרודקשן: אל תשתמש ב-<code>NOT IN (subquery)</code> אלא אם העמודה ב-subquery היא <code>NOT NULL</code>. השתמש ב-<code>NOT EXISTS</code>. הוא בטוח עם NULL, ו-Postgres מתכנן אותו כ-<em>Hash Anti Join</em> אמיתי, ואילו <code>NOT IN</code> על subquery גדול עלול ליפול לסריקה של subplan לכל שורה.</blockquote>
<p>השאלה ההפוכה, "יש לו לפחות אחד", היא <strong>semi-join</strong>. עם JOIN רגיל לקוח חוזר פעם אחת לכל הזמנה מתאימה, ואז מישהו "מתקן" את זה עם DISTINCT, שעולה sort או hash. <code>EXISTS</code> מחזיר כל שורה פעם אחת לכל היותר, ויכול לעצור בהתאמה הראשונה:</p>
<pre>${P.semi}</pre>
<p>שתי שורות לדנה בראשונה, אחת בשנייה. אם אתה לא צריך עמודות מהטבלה השנייה, אל תעשה לה join.</p>
<blockquote>💡 מהשטח: גם <code>IN (subquery)</code> הוא semi-join, והוא בסדר גמור. NULL פוגע רק ב-NOT IN. planners מודרניים הופכים את <code>IN</code> ואת <code>EXISTS</code> לאותו plan, אז בחר את מה שנקרא טוב יותר, ולא JOIN עם DISTINCT.</blockquote>
<p>שורה כפולה קל לראות ברשימה של שמות. אחרי שמסכמים את השורות כבר לא רואים אותה, וזה מה שקרה לדנה.</p>`
      }
    },
    {
      h: { en: "GROUP BY, and where Dana's extra 120 came from", he: "GROUP BY, ומאיפה הגיעו ה-120 העודפים של דנה" },
      body: {
        en: `<p>First, counting, because <code>COUNT</code> has three forms. <code>COUNT(*)</code> counts rows, <code>COUNT(col)</code> counts the values that aren't NULL, and <code>COUNT(DISTINCT col)</code> counts the different ones among them. Our five orders give a different number for each. The second query also shows both filters, one before the grouping and one after:</p>
<pre>${P.counts}</pre>
<p><code>WHERE</code> dropped order 105 before anything was grouped, and <code>HAVING</code> looked at the finished totals. <code>SUM</code> and <code>AVG</code> skip NULLs too, and <code>SUM</code> over zero rows is NULL and not 0, so wrap it: <code>COALESCE(SUM(x), 0)</code>.</p>
<p>There's also a rule about <code>SELECT</code>: each column has to be in <code>GROUP BY</code> or inside an aggregate. Postgres lets you add other columns of a table if you grouped by its primary key. Old MySQL, without <code>ONLY_FULL_GROUP_BY</code>, returned some arbitrary value in silence, and many wrong reports started there.</p>
<p>Now to Dana. The report joined orders to customers, and then items to orders, only to count them. Follow order 101 in the middle block:</p>
<pre>${P.fanout}</pre>
<p>Order 101 has two items, so after the join it's two rows, and its 120 is summed twice. This is called <strong>join fan-out</strong>, and it's the most expensive bug in analytics, because it doesn't fail. It returns a bigger number that looks reasonable. The fix brings the items to one row per order first, and only then joins.</p>
<p>The habit to keep is to <strong>know the grain</strong> of every table in the query, meaning what one row stands for. Bring each "many" side to the grain that you join on, before the join. There's a quick test too: run <code>SELECT COUNT(*), COUNT(DISTINCT o.id)</code> on the joined result. If the numbers differ, every SUM over a column of orders is inflated.</p>
<blockquote>⚠️ Production tip: <code>SUM(DISTINCT o.amount)</code> isn't a fix. Two different orders of ₪99.90 become one, and now the number is too low. Aggregate first.</blockquote>
<p>NULL has already surprised us three times here. It's time to look at it directly.</p>`,
        he: `<p>קודם ספירה, כי ל-<code>COUNT</code> יש שלוש צורות. <code>COUNT(*)</code> סופר שורות, <code>COUNT(col)</code> סופר את הערכים שאינם NULL, ו-<code>COUNT(DISTINCT col)</code> סופר את השונים מביניהם. חמש ההזמנות שלנו נותנות מספר אחר לכל צורה. השאילתה השנייה מראה גם את שני הסינונים, אחד לפני הקיבוץ ואחד אחריו:</p>
<pre>${P.counts}</pre>
<p><code>WHERE</code> הוריד את הזמנה 105 לפני שמשהו קובץ, ו-<code>HAVING</code> הסתכל על הסכומים המוכנים. גם <code>SUM</code> ו-<code>AVG</code> מדלגים על NULL, ו-<code>SUM</code> של אפס שורות הוא NULL ולא 0, אז עטוף אותו: <code>COALESCE(SUM(x), 0)</code>.</p>
<p>יש גם כלל על <code>SELECT</code>: כל עמודה חייבת להיות ב-<code>GROUP BY</code> או בתוך אגרגציה. Postgres מרשה להוסיף עמודות אחרות של טבלה אם קיבצת לפי ה-primary key שלה. MySQL ישן, בלי <code>ONLY_FULL_GROUP_BY</code>, החזיר בשקט ערך שרירותי, והרבה דוחות שגויים התחילו שם.</p>
<p>ועכשיו לדנה. הדוח חיבר הזמנות ללקוחות, ואז פריטים להזמנות, רק כדי לספור אותם. עקוב אחרי הזמנה 101 בבלוק האמצעי:</p>
<pre>${P.fanout}</pre>
<p>בהזמנה 101 יש שני פריטים, ולכן אחרי ה-join היא שתי שורות, וה-120 שלה נסכם פעמיים. לזה קוראים <strong>join fan-out</strong>, וזה הבאג היקר ביותר באנליטיקה, כי הוא לא נכשל. הוא מחזיר מספר גדול יותר שנראה הגיוני. התיקון מביא קודם את הפריטים לשורה אחת לכל הזמנה, ורק אז עושה join.</p>
<p>ההרגל לאמץ הוא <strong>להכיר את ה-grain</strong> של כל טבלה בשאילתה, כלומר מה שורה אחת מייצגת. הבא כל צד של "הרבה" ל-grain שלפיו אתה מחבר, לפני ה-join. יש גם בדיקה מהירה: הרץ <code>SELECT COUNT(*), COUNT(DISTINCT o.id)</code> על התוצאה המחוברת. אם המספרים שונים, כל SUM על עמודה של orders מנופח.</p>
<blockquote>⚠️ טיפ מפרודקשן: <code>SUM(DISTINCT o.amount)</code> הוא לא תיקון. שתי הזמנות שונות של ₪99.90 הופכות לאחת, ועכשיו המספר נמוך מדי. עשה קודם אגרגציה.</blockquote>
<p>NULL כבר הפתיע אותנו כאן שלוש פעמים. הגיע הזמן להסתכל עליו ישירות.</p>`
      }
    },
    {
      h: { en: "NULL means \"I don't know\"", he: "NULL אומר \"אני לא יודע\"" },
      body: {
        en: `<p>Read NULL as "unknown", and its behaviour stops being strange. Is one unknown thing equal to another? Unknown. That gives SQL three answers and not two (three-valued logic), and <code>WHERE</code> keeps a row only when the answer is <strong>TRUE</strong>. FALSE and NULL are both dropped. In the second query, look for the customer who's missing:</p>
<pre>${P.nulls}</pre>
<p>We asked who doesn't live in TLV, and Yossi vanished, because we don't know where he lives. <code>IS DISTINCT FROM</code> treats NULL as a regular value. It's standard SQL (Postgres, SQL Server 2022+), and MySQL writes it as <code>NOT (city &lt;=&gt; 'TLV')</code>.</p>
<p>The same idea explains other surprises. <code>NULL + 1</code> is NULL. <code>'a' || NULL</code> is NULL in Postgres, so use <code>concat()</code>, which skips NULLs. In Postgres and MySQL a <code>UNIQUE</code> column accepts many NULLs, since nobody can say that two unknown values are equal. From Postgres 15 you can ask for the opposite with <code>UNIQUE NULLS NOT DISTINCT</code>.</p>
<p>When you show the data to a person, you usually want something other than an empty cell. Two tools do that, and Yossi's row shows both:</p>
<pre>${P.caseCoalesce}</pre>
<p><code>COALESCE</code> returns the first argument that isn't NULL. <code>CASE</code> goes over the conditions from the top and stops at the first true one, and without an <code>ELSE</code> it returns NULL. Inside an aggregate it becomes a conditional sum, <code>SUM(CASE WHEN status = 'paid' THEN amount ELSE 0 END)</code>, which is also the portable way to write a pivot.</p>
<p>The last tool here puts results one under the other instead of side by side. Compare the number of rows in the two versions:</p>
<pre>${P.union}</pre>
<p><code>UNION ALL</code> just appends. <code>UNION</code> also removes duplicates, and for that it has to sort or hash everything.</p>
<blockquote>💡 Real world: make <code>UNION ALL</code> your default, and use <code>UNION</code> only when you really need the duplicates removed. On millions of rows that hidden sort can spill to disk. Both sides need the same number of columns with compatible types, and they're matched by <em>position</em> and not by name.</blockquote>
<p>Up to now a mistake gave a wrong answer, and you could run the query again. When you change data, you can't.</p>`,
        he: `<p>קרא את NULL בתור "לא ידוע", וההתנהגות שלו מפסיקה להיות מוזרה. האם דבר לא ידוע אחד שווה לאחר? לא ידוע. לכן ב-SQL יש שלוש תשובות ולא שתיים (three-valued logic), ו-<code>WHERE</code> משאיר שורה רק כשהתשובה היא <strong>TRUE</strong>. גם FALSE וגם NULL נזרקים. בשאילתה השנייה, חפש את הלקוח שחסר:</p>
<pre>${P.nulls}</pre>
<p>שאלנו מי לא גר ב-TLV, ויוסי נעלם, כי אנחנו לא יודעים איפה הוא גר. <code>IS DISTINCT FROM</code> מתייחס ל-NULL כמו לערך רגיל. זה SQL תקני (Postgres וגם SQL Server 2022 ומעלה), וב-MySQL כותבים אותו כך: <code>NOT (city &lt;=&gt; 'TLV')</code>.</p>
<p>אותו רעיון מסביר עוד הפתעות. <code>NULL + 1</code> הוא NULL. גם <code>'a' || NULL</code> הוא NULL ב-Postgres, אז השתמש ב-<code>concat()</code>, שמדלג על NULL. ב-Postgres וב-MySQL עמודה עם <code>UNIQUE</code> מקבלת הרבה NULLs, כי אף אחד לא יכול להגיד ששני ערכים לא ידועים שווים. החל מ-Postgres 15 אפשר לבקש את ההפך עם <code>UNIQUE NULLS NOT DISTINCT</code>.</p>
<p>כשמציגים את הדאטה לאדם, בדרך כלל רוצים משהו אחר מתא ריק. שני כלים עושים את זה, והשורה של יוסי מראה את שניהם:</p>
<pre>${P.caseCoalesce}</pre>
<p><code>COALESCE</code> מחזיר את הארגומנט הראשון שאינו NULL. <code>CASE</code> עובר על התנאים מלמעלה ועוצר בראשון שנכון, ובלי <code>ELSE</code> הוא מחזיר NULL. בתוך אגרגציה הוא הופך לסכום מותנה, <code>SUM(CASE WHEN status = 'paid' THEN amount ELSE 0 END)</code>, וזאת גם הדרך לכתוב pivot שעובד בכל database.</p>
<p>הכלי האחרון כאן שם תוצאות אחת מתחת לשנייה במקום זו לצד זו. השווה את מספר השורות בשתי הגרסאות:</p>
<pre>${P.union}</pre>
<p><code>UNION ALL</code> פשוט מוסיף. <code>UNION</code> גם מסיר כפילויות, ובשביל זה הוא צריך לעשות sort או hash להכול.</p>
<blockquote>💡 מהשטח: שיהיה <code>UNION ALL</code> ברירת המחדל שלך, והשתמש ב-<code>UNION</code> רק כשאתה באמת צריך להסיר כפילויות. על מיליוני שורות ה-sort החבוי הזה יכול לגלוש לדיסק. בשני הצדדים צריך להיות אותו מספר עמודות עם types תואמים, וההתאמה היא לפי <em>מיקום</em> ולא לפי שם.</blockquote>
<p>עד עכשיו טעות נתנה תשובה שגויה, ואפשר היה להריץ את השאילתה שוב. כשמשנים דאטה, אי אפשר.</p>`
      }
    },
    {
      h: { en: "Changing data without regret: upsert, UPDATE … FROM, DELETE", he: "לשנות דאטה בלי להתחרט: upsert, UPDATE … FROM, DELETE" },
      body: {
        en: `<p>Start with a very common need: add the row, or update it if it's already there. The natural way is to SELECT and then INSERT if nothing was found. Two requests at the same moment both see "not found", and both insert. An <strong>upsert</strong> does the check and the write as one atomic statement, and it needs a unique index or constraint on the column that may collide:</p>
<pre>${P.upsert}</pre>
<p>A existed, so its 10 became 15, and B was new. <code>EXCLUDED</code> is the row that you tried to insert. When there's nothing to update, <code>ON CONFLICT DO NOTHING</code> is the simple way to make an insert idempotent, for example to ignore an event that arrives twice.</p>
<p>In MySQL it's <code>INSERT … ON DUPLICATE KEY UPDATE qty = qty + VALUES(qty)</code> (in current versions <code>VALUES()</code> is deprecated there, in favour of a row alias). SQL Server and Postgres 15+ have <code>MERGE</code>.</p>
<p><strong>UPDATE … FROM</strong> changes rows according to another table. The dialects really differ here, so compare the three forms:</p>
<pre>${P.updFrom}</pre>
<p>The answer <code>UPDATE 1</code> is worth reading each time. Two rows were in the source and one was changed, because Z has no row in the inventory.</p>
<blockquote>⚠️ Production tip: if the source has two rows for the same key, Postgres uses one of them, arbitrarily, without a warning. Make sure that the source is unique on the join key (aggregate it first, or use <code>DISTINCT ON</code>).</blockquote>
<p>For a <strong>DELETE or UPDATE in production</strong>, rehearse. Open a transaction, let <code>RETURNING</code> show you what was hit, and only then decide:</p>
<pre>${P.del}</pre>
<p>Nothing is final until <code>COMMIT</code>. If you expected 2 rows and got 2,000,000, a <code>ROLLBACK</code> takes you back.</p>
<blockquote>💡 Real world: run the <code>WHERE</code> as a <code>SELECT COUNT(*)</code> first. Use <code>SET lock_timeout = '3s'</code>, so that you don't wait in line behind a long transaction. Delete millions of rows in batches (<code>… WHERE id IN (SELECT id … LIMIT 5000)</code> in a loop), to keep the locks short and let the replicas keep up. In psql, <code>\\set AUTOCOMMIT off</code> makes every statement wait for COMMIT.</blockquote>
<p>Now you can answer finance. Dana paid 200. The report joined a table of items that has several rows per order, and 120 was counted twice. You fix it by counting the items per order first, and you add the two-number check, so that it doesn't happen again.</p>
<p>Keep three sentences from this lesson: joins multiply rows, NULL means unknown, and a write goes inside a transaction. Next, <a href="#/lesson/sql-window-functions">window functions</a> let you compare a row with its neighbours without losing any rows, and <a href="#/lesson/db-query-debugging">debugging a slow query</a> is for the day when the answer is right and takes a minute.</p>`,
        he: `<p>נתחיל מצורך נפוץ מאוד: להוסיף שורה, או לעדכן אותה אם היא כבר שם. הדרך הטבעית היא SELECT, ואז INSERT אם לא נמצא כלום. שתי בקשות באותו רגע רואות שתיהן "לא נמצא", ושתיהן מוסיפות. <strong>Upsert</strong> עושה את הבדיקה ואת הכתיבה כפקודה אחת ואטומית, והוא צריך unique index או constraint על העמודה שעלולה להתנגש:</p>
<pre>${P.upsert}</pre>
<p>A היה קיים, ולכן ה-10 שלו הפך ל-15, ו-B היה חדש. <code>EXCLUDED</code> היא השורה שניסית להוסיף. כשאין מה לעדכן, <code>ON CONFLICT DO NOTHING</code> הוא הדרך הפשוטה להפוך insert ל-idempotent, למשל כדי להתעלם מ-event שמגיע פעמיים.</p>
<p>ב-MySQL כותבים <code>INSERT … ON DUPLICATE KEY UPDATE qty = qty + VALUES(qty)</code> (בגרסאות העדכניות הצורה <code>VALUES()</code> מוגדרת שם deprecated, ובמקומה משתמשים ב-alias לשורה). ל-SQL Server ול-Postgres 15 ומעלה יש <code>MERGE</code>.</p>
<p><strong>UPDATE … FROM</strong> משנה שורות לפי טבלה אחרת. כאן הדיאלקטים באמת שונים, אז השווה את שלוש הצורות:</p>
<pre>${P.updFrom}</pre>
<p>את התשובה <code>UPDATE 1</code> כדאי לקרוא בכל פעם. במקור היו שתי שורות ואחת השתנתה, כי ל-Z אין שורה במלאי.</p>
<blockquote>⚠️ טיפ מפרודקשן: אם במקור יש שתי שורות לאותו key, Postgres ישתמש באחת מהן, באופן שרירותי ובלי אזהרה. ודא שהמקור ייחודי לפי ה-key של ה-join (עשה קודם אגרגציה, או השתמש ב-<code>DISTINCT ON</code>).</blockquote>
<p>לפני <strong>DELETE או UPDATE בפרודקשן</strong>, עשה חזרה. פתח טרנזקציה, תן ל-<code>RETURNING</code> להראות לך במה פגעת, ורק אז תחליט:</p>
<pre>${P.del}</pre>
<p>שום דבר לא סופי עד <code>COMMIT</code>. אם ציפית ל-2 שורות וקיבלת 2,000,000, פקודת <code>ROLLBACK</code> מחזירה אותך אחורה.</p>
<blockquote>💡 מהשטח: הרץ קודם את ה-<code>WHERE</code> בתור <code>SELECT COUNT(*)</code>. הגדר <code>SET lock_timeout = '3s'</code>, כדי לא לחכות בתור מאחורי טרנזקציה ארוכה. מחק מיליוני שורות בקבוצות (<code>… WHERE id IN (SELECT id … LIMIT 5000)</code> בלולאה), כדי שה-locks יהיו קצרים וה-replicas יעמדו בקצב. ב-psql, <code>\\set AUTOCOMMIT off</code> גורם לכל פקודה לחכות ל-COMMIT.</blockquote>
<p>עכשיו אפשר לענות לכספים. דנה שילמה 200. הדוח חיבר טבלת פריטים שיש בה כמה שורות לכל הזמנה, וה-120 נספר פעמיים. מתקנים בספירה מוקדמת של הפריטים לכל הזמנה, ומוסיפים את הבדיקה של שני המספרים, כדי שזה לא יקרה שוב.</p>
<p>קח מהשיעור שלושה משפטים: join מכפיל שורות, NULL אומר לא ידוע, וכתיבה נעשית בתוך טרנזקציה. בשיעור הבא, <a href="#/lesson/sql-window-functions">window functions</a> נותנות להשוות שורה לשכנות שלה בלי לאבד שורות, והשיעור על <a href="#/lesson/db-query-debugging">debugging של שאילתה איטית</a> מיועד ליום שבו התשובה נכונה ולוקחת דקה.</p>`
      }
    }
  ],
  handsOn: [
    { cmd: "docker run -d --name pg -e POSTGRES_PASSWORD=pw -p 5432:5432 postgres:17 && docker exec -it pg psql -U postgres", what: { en: "Spin up a throwaway Postgres and open psql. Run \\pset null NULL so NULLs are visible.", he: "מרים Postgres זמני ופותח psql. תריץ \\pset null NULL כדי שה-NULL-ים יהיו גלויים." } },
    { cmd: "SELECT COUNT(*), COUNT(DISTINCT o.id) FROM orders o JOIN order_items i ON i.order_id = o.id;", what: { en: "The fan-out detector: if the two numbers differ, any SUM over order columns on this join is inflated.", he: "הגלאי של fan-out: אם שני המספרים שונים, כל SUM על עמודות של orders ב-join הזה מנופח." } },
    { cmd: "SELECT 3 NOT IN (1, 2, NULL), 3 IN (1, 2, NULL), NULL = NULL, NULL IS DISTINCT FROM NULL;", what: { en: "See three-valued logic with your own eyes: NULL, NULL, NULL, f.", he: "תראה לוגיקה תלת-ערכית בעיניים: NULL, NULL, NULL, f." } },
    { cmd: "BEGIN; DELETE FROM orders WHERE created_at < now() - interval '2 years' RETURNING id; ROLLBACK;", what: { en: "Rehearse a destructive statement: see exactly which rows it hits, then undo.", he: "חזרה גנרלית על פקודה הרסנית: רואים בדיוק אילו rows היא תופסת, ואז מבטלים." } }
  ],
  mnemonic: {
    en: "\"Fred Wears Green Hats, So Others Lie\": FROM, WHERE, GROUP BY, HAVING, SELECT, ORDER BY, LIMIT. And: joins multiply, NULL infects, NOT IN lies.",
    he: "FROM ← WHERE ← GROUP ← HAVING ← SELECT ← ORDER ← LIMIT: קודם בוחרים טבלאות, אחר כך rows, אחר כך קבוצות, ורק בסוף עמודות. וגם: join מכפיל, NULL מדביק, NOT IN משקר."
  },
  pitfalls: [
    { en: "Filtering the right-hand table of a LEFT JOIN in WHERE — it silently becomes an INNER JOIN. Put the condition in ON (or test IS NULL deliberately).", he: "סינון של הטבלה הימנית של LEFT JOIN ב-WHERE — הוא הופך בשקט ל-INNER JOIN. תשים את התנאי ב-ON (או תבדוק IS NULL בכוונה)." },
    { en: "NOT IN (subquery) when the subquery can return NULL: the query returns zero rows and nobody notices. Use NOT EXISTS.", he: "NOT IN (subquery) כשה-subquery יכול להחזיר NULL: ה-query מחזיר אפס rows ואף אחד לא שם לב. תשתמש ב-NOT EXISTS." },
    { en: "Summing a parent column after joining two child tables (fan-out). The total is plausible and wrong. Pre-aggregate children to the parent's grain first.", he: "SUM על עמודה של ההורה אחרי join לשתי טבלאות ילדים (fan-out). הסכום נראה סביר והוא שגוי. קודם תאגרג את הילדים ל-grain של ההורה." },
    { en: "Running UPDATE/DELETE on production in autocommit mode without first checking the row count. Wrap it in BEGIN … RETURNING … and COMMIT only when the count matches.", he: "להריץ UPDATE או DELETE על production ב-autocommit בלי לבדוק קודם את מספר ה-rows. עוטפים ב-BEGIN … RETURNING … ועושים COMMIT רק כשהמספר מתאים." }
  ],
  interview: [
    { q: { en: "What's the difference between WHERE and HAVING? Can you use a SELECT alias in each?", he: "מה ההבדל בין WHERE ל-HAVING? אפשר להשתמש ב-alias מה-SELECT בכל אחד מהם?" },
      a: { en: "WHERE filters rows before GROUP BY; HAVING filters groups after aggregation, so only HAVING can reference aggregates. SELECT is evaluated after both, so standard SQL (and Postgres) doesn't allow SELECT aliases in either; MySQL allows them in HAVING. ORDER BY runs after SELECT, so aliases work there. Prefer WHERE when possible — it shrinks the data before the expensive grouping.", he: "WHERE מסנן rows לפני GROUP BY; HAVING מסנן קבוצות אחרי האגרגציה, ולכן רק HAVING יכול להתייחס ל-aggregates. ה-SELECT מחושב אחרי שניהם, אז SQL תקני (ו-Postgres) לא מרשה aliases מה-SELECT באף אחד מהם; MySQL מרשה ב-HAVING. ORDER BY רץ אחרי SELECT, ולכן שם aliases עובדים. כשאפשר עדיף WHERE — הוא מקטין את הנתונים לפני ה-grouping היקר." } },
    { q: { en: "Find customers with no orders. Give two ways and explain which you'd ship.", he: "תמצא לקוחות בלי הזמנות. תן שתי דרכים ותסביר איזו היית מכניס ל-production." },
      a: { en: "LEFT JOIN orders … WHERE orders.id IS NULL, or WHERE NOT EXISTS (SELECT 1 FROM orders WHERE customer_id = c.id). I'd ship NOT EXISTS: it states intent, is NULL-safe and plans as a hash/merge anti-join. I would not use NOT IN because a single NULL customer_id in orders makes it return zero rows.", he: "LEFT JOIN orders … WHERE orders.id IS NULL, או WHERE NOT EXISTS (SELECT 1 FROM orders WHERE customer_id = c.id). הייתי מכניס NOT EXISTS: הוא מבטא את הכוונה, NULL-safe ומתוכנן כ-anti-join מסוג hash או merge. לא הייתי משתמש ב-NOT IN, כי customer_id אחד שהוא NULL ב-orders גורם לו להחזיר אפס rows." } },
    { q: { en: "A report's revenue doubled after someone added a join. What happened and how do you fix it?", he: "ההכנסות בדוח הוכפלו אחרי שמישהו הוסיף join. מה קרה ואיך מתקנים?" },
      a: { en: "Join fan-out: the new table is one-to-many to orders, so each order row is repeated per child and SUM(amount) counts it multiple times. Confirm with COUNT(*) vs COUNT(DISTINCT order_id). Fix by aggregating the child table to one row per order in a CTE/subquery before joining, not with SUM(DISTINCT), which merges equal amounts from different orders.", he: "Join fan-out: הטבלה החדשה היא one-to-many מול orders, אז כל row של הזמנה משוכפל לכל ילד ו-SUM(amount) סופר אותו כמה פעמים. מאמתים עם COUNT(*) מול COUNT(DISTINCT order_id). מתקנים באגרגציה של טבלת הילדים ל-row אחד לכל הזמנה ב-CTE או subquery לפני ה-join, ולא עם SUM(DISTINCT), שממזג סכומים שווים של הזמנות שונות." } }
  ],
  quiz: [
    { q: { en: "orders.customer_id contains one NULL. What does SELECT name FROM customers WHERE id NOT IN (SELECT customer_id FROM orders) return?", he: "ב-orders.customer_id יש NULL אחד. מה מחזיר SELECT name FROM customers WHERE id NOT IN (SELECT customer_id FROM orders)?" },
      options: [
        { en: "Customers without orders", he: "לקוחות בלי הזמנות" },
        { en: "Zero rows", he: "אפס rows" },
        { en: "All customers", he: "כל הלקוחות" },
        { en: "An error", he: "שגיאה" }
      ], answer: 1,
      explain: { en: "id NOT IN (…, NULL) contains id <> NULL, which is NULL, so the AND chain is never TRUE and every row is filtered out. Use NOT EXISTS.", he: "id NOT IN (…, NULL) כולל id <> NULL, שהוא NULL, אז שרשרת ה-AND אף פעם לא TRUE וכל row מסונן. תשתמש ב-NOT EXISTS." } },
    { q: { en: "You LEFT JOIN customers to orders and add WHERE orders.status = 'paid'. What happens to customers with no orders?", he: "עשית LEFT JOIN מ-customers ל-orders והוספת WHERE orders.status = 'paid'. מה קורה ללקוחות בלי הזמנות?" },
      options: [
        { en: "They appear with NULL status", he: "הם מופיעים עם status שהוא NULL" },
        { en: "They are dropped — the LEFT JOIN behaves like an INNER JOIN", he: "הם נזרקים — ה-LEFT JOIN מתנהג כמו INNER JOIN" },
        { en: "They appear once per paid order", he: "הם מופיעים פעם לכל הזמנה ששולמה" },
        { en: "Postgres raises an error", he: "Postgres זורק שגיאה" }
      ], answer: 1,
      explain: { en: "Their status is NULL, NULL = 'paid' is NULL, and WHERE drops it. Move the condition into the ON clause to keep them.", he: "ה-status שלהם הוא NULL, ו-NULL = 'paid' הוא NULL, אז WHERE זורק אותם. תעביר את התנאי ל-ON כדי לשמור אותם." } },
    { q: { en: "orders has 5 rows; customer_id is NULL in one and two rows share customer 1. What are COUNT(*), COUNT(customer_id), COUNT(DISTINCT customer_id)?", he: "ב-orders יש 5 rows; באחד מהם customer_id הוא NULL ושני rows שייכים ללקוח 1. מה COUNT(*), COUNT(customer_id), COUNT(DISTINCT customer_id)?" },
      options: [
        { en: "5, 5, 4", he: "5, 5, 4" },
        { en: "5, 4, 4", he: "5, 4, 4" },
        { en: "5, 4, 3", he: "5, 4, 3" },
        { en: "4, 4, 3", he: "4, 4, 3" }
      ], answer: 2,
      explain: { en: "COUNT(*) counts rows (5), COUNT(col) skips the NULL (4), DISTINCT also merges the two customer-1 rows (3).", he: "COUNT(*) סופר rows (5), COUNT(col) מדלג על ה-NULL (4), ו-DISTINCT גם ממזג את שני ה-rows של לקוח 1 (3)." } },
    { q: { en: "Which is the safest way to make 'insert this event unless we already have it' idempotent under concurrency in Postgres?", he: "מה הדרך הבטוחה ביותר לעשות 'תכניס את האירוע הזה אלא אם כבר יש לנו אותו' אידמפוטנטי תחת מקביליות ב-Postgres?" },
      options: [
        { en: "SELECT first, INSERT if not found", he: "קודם SELECT, ואם לא נמצא אז INSERT" },
        { en: "INSERT … ON CONFLICT (event_id) DO NOTHING with a unique index on event_id", he: "INSERT … ON CONFLICT (event_id) DO NOTHING עם unique index על event_id" },
        { en: "INSERT and then DELETE duplicates nightly with DISTINCT", he: "INSERT ואז מחיקת כפילויות כל לילה עם DISTINCT" },
        { en: "UNION the new row with the table", he: "UNION בין ה-row החדש לטבלה" }
      ], answer: 1,
      explain: { en: "The unique index makes the check and the insert one atomic operation. SELECT-then-INSERT races: two requests both see 'not found' and both insert.", he: "ה-unique index הופך את הבדיקה וההכנסה לפעולה אטומית אחת. SELECT ואז INSERT זה race: שתי בקשות רואות 'לא נמצא' ושתיהן מכניסות." } }
  ],
  related: ["sql-window-functions", "sql-ctes-advanced", "db-transactions", "db-indexes", "pr-data-modeling", "db-query-debugging"]
});

/* ---------- Lesson 2: window functions ---------- */
const W = {
data: `emp                              daily
 name | dept | salary            day     | revenue
------+------+--------       ------------+---------
 Dana | eng  |     30         2026-03-01 |     100
 Avi  | eng  |     25         2026-03-02 |     120
 Noa  | eng  |     25         2026-03-03 |      90
 Gil  | eng  |     20         2026-03-04 |     150
 Tal  | ops  |     22         2026-03-05 |     150
 Rina | ops  |     18`,
basic: `-- GROUP BY collapses rows; a window keeps every row and adds the group's value next to it
SELECT name, dept, salary,
       ROUND(AVG(salary) OVER (PARTITION BY dept), 1)          AS dept_avg,
       ROUND(salary - AVG(salary) OVER (PARTITION BY dept), 1) AS diff
FROM emp ORDER BY dept, salary DESC, name;

 name | dept | salary | dept_avg | diff
------+------+--------+----------+------
 Dana | eng  |     30 |     25.0 |  5.0
 Avi  | eng  |     25 |     25.0 |  0.0
 Noa  | eng  |     25 |     25.0 |  0.0
 Gil  | eng  |     20 |     25.0 | -5.0
 Tal  | ops  |     22 |     20.0 |  2.0
 Rina | ops  |     18 |     20.0 | -2.0
(6 rows)`,
ranks: `SELECT name, salary,
       ROW_NUMBER() OVER (ORDER BY salary DESC) AS row_number,
       RANK()       OVER (ORDER BY salary DESC) AS rank,
       DENSE_RANK() OVER (ORDER BY salary DESC) AS dense_rank
FROM emp WHERE dept = 'eng' ORDER BY salary DESC, name;

 name | salary | row_number | rank | dense_rank
------+--------+------------+------+------------
 Dana |     30 |          1 |    1 |          1
 Avi  |     25 |          2 |    2 |          2
 Noa  |     25 |          3 |    2 |          2      -- tie: who gets 2 vs 3 is arbitrary!
 Gil  |     20 |          4 |    4 |          3      -- RANK skips 3, DENSE_RANK doesn't
(4 rows)`,
topn: `-- top 2 earners per department
SELECT dept, name, salary
FROM (
  SELECT e.*,
         ROW_NUMBER() OVER (PARTITION BY dept ORDER BY salary DESC, name) AS rn
  FROM emp e
) t
WHERE rn &lt;= 2               -- can't filter a window in WHERE of the same level
ORDER BY dept, rn;

 dept | name | salary
------+------+--------
 eng  | Dana |     30
 eng  | Avi  |     25
 ops  | Tal  |     22
 ops  | Rina |     18
(4 rows)`,
lag: `SELECT day, revenue,
       LAG(revenue)  OVER (ORDER BY day)           AS prev,
       revenue - LAG(revenue) OVER (ORDER BY day)  AS delta,
       ROUND(100.0 * (revenue - LAG(revenue) OVER (ORDER BY day))
             / LAG(revenue) OVER (ORDER BY day), 1) AS pct,
       LEAD(revenue) OVER (ORDER BY day)           AS next
FROM daily ORDER BY day;

    day     | revenue | prev | delta |  pct  | next
------------+---------+------+-------+-------+------
 2026-03-01 |     100 | NULL |  NULL |  NULL |  120
 2026-03-02 |     120 |  100 |    20 |  20.0 |   90
 2026-03-03 |      90 |  120 |   -30 | -25.0 |  150
 2026-03-04 |     150 |   90 |    60 |  66.7 |  150
 2026-03-05 |     150 |  150 |     0 |   0.0 | NULL
(5 rows)`,
running: `SELECT day, revenue,
       SUM(revenue) OVER (ORDER BY day) AS running_total,
       ROUND(AVG(revenue) OVER (ORDER BY day
             ROWS BETWEEN 2 PRECEDING AND CURRENT ROW), 1) AS avg_3d
FROM daily ORDER BY day;

    day     | revenue | running_total | avg_3d
------------+---------+---------------+--------
 2026-03-01 |     100 |           100 |  100.0     -- only 1 row in the frame so far
 2026-03-02 |     120 |           220 |  110.0
 2026-03-03 |      90 |           310 |  103.3     -- (100+120+90)/3
 2026-03-04 |     150 |           460 |  120.0     -- (120+90+150)/3
 2026-03-05 |     150 |           610 |  130.0
(5 rows)`,
rangeRows: `-- ordering by a column with ties: default RANGE frame includes all peers
SELECT day, revenue,
       SUM(revenue) OVER (ORDER BY revenue)                    AS sum_range,
       SUM(revenue) OVER (ORDER BY revenue
            ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW)  AS sum_rows
FROM daily ORDER BY revenue, day;

    day     | revenue | sum_range | sum_rows
------------+---------+-----------+----------
 2026-03-03 |      90 |        90 |       90
 2026-03-01 |     100 |       190 |      190
 2026-03-02 |     120 |       310 |      310
 2026-03-04 |     150 |       610 |      460     -- RANGE jumped ahead: both 150s are "peers"
 2026-03-05 |     150 |       610 |      610
(5 rows)`,
lastValue: `SELECT name, salary,
       FIRST_VALUE(name) OVER (ORDER BY salary DESC) AS top_paid,
       LAST_VALUE(name)  OVER (ORDER BY salary DESC) AS last_wrong,
       LAST_VALUE(name)  OVER (ORDER BY salary DESC
            ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING) AS last_right
FROM emp WHERE dept = 'eng' ORDER BY salary DESC, name;

 name | salary | top_paid | last_wrong | last_right
------+--------+----------+------------+------------
 Dana |     30 | Dana     | Dana       | Gil
 Avi  |     25 | Dana     | Noa        | Gil
 Noa  |     25 | Dana     | Noa        | Gil
 Gil  |     20 | Dana     | Gil        | Gil
(4 rows)`,
ntile: `SELECT name, salary,
       NTILE(3) OVER (ORDER BY salary DESC) AS bucket,
       ROUND((PERCENT_RANK() OVER (ORDER BY salary))::numeric, 2) AS pct_rank
FROM emp ORDER BY salary DESC, name;

 name | salary | bucket | pct_rank
------+--------+--------+----------
 Dana |     30 |      1 |     1.00
 Avi  |     25 |      1 |     0.60
 Noa  |     25 |      2 |     0.60     -- NTILE splits ties across buckets
 Tal  |     22 |      2 |     0.40
 Gil  |     20 |      3 |     0.20
 Rina |     18 |      3 |     0.00
(6 rows)

-- percentiles are ordered-set aggregates
SELECT percentile_cont(0.5) WITHIN GROUP (ORDER BY salary) AS p50,
       percentile_cont(0.9) WITHIN GROUP (ORDER BY salary) AS p90,
       percentile_disc(0.5) WITHIN GROUP (ORDER BY salary) AS p50_disc
FROM emp;

 p50  | p90  | p50_disc
------+------+----------
 23.5 | 27.5 |       22      -- cont interpolates (22+25)/2; disc returns a real value
(1 row)`,
session: `-- clicks: user 1 at 10:00, 10:05, 10:20, 11:30, 11:40; user 2 at 09:00
-- a new session starts after 30 minutes of silence
WITH marked AS (
  SELECT user_id, ts,
         CASE WHEN ts - LAG(ts) OVER w &lt;= interval '30 minutes'
              THEN 0 ELSE 1 END AS new_session        -- first click: LAG is NULL → ELSE → 1
  FROM clicks
  WINDOW w AS (PARTITION BY user_id ORDER BY ts)
)
SELECT user_id, ts, new_session,
       SUM(new_session) OVER (PARTITION BY user_id ORDER BY ts) AS session_id
FROM marked ORDER BY user_id, ts;

 user_id |         ts          | new_session | session_id
---------+---------------------+-------------+------------
       1 | 2026-03-01 10:00:00 |           1 |          1
       1 | 2026-03-01 10:05:00 |           0 |          1
       1 | 2026-03-01 10:20:00 |           0 |          1
       1 | 2026-03-01 11:30:00 |           1 |          2     -- 70 min gap
       1 | 2026-03-01 11:40:00 |           0 |          2
       2 | 2026-03-01 09:00:00 |           1 |          1
(6 rows)`,
dedup: `-- user_profile has duplicates per user_id; keep the latest
 id | user_id | email  | updated_at
----+---------+--------+------------
  1 |       7 | a@x.io | 2026-01-01
  2 |       7 | b@x.io | 2026-02-10
  3 |       8 | c@x.io | 2026-01-05
  4 |       7 | b@x.io | 2026-02-01

SELECT id, user_id, email, updated_at FROM (
  SELECT p.*, ROW_NUMBER() OVER (PARTITION BY user_id
                                 ORDER BY updated_at DESC, id DESC) AS rn  -- id = tie-breaker
  FROM user_profile p
) t WHERE rn = 1 ORDER BY user_id;

 id | user_id | email  | updated_at
----+---------+--------+------------
  2 |       7 | b@x.io | 2026-02-10
  3 |       8 | c@x.io | 2026-01-05
(2 rows)

-- Postgres shortcut for the same thing
SELECT DISTINCT ON (user_id) * FROM user_profile ORDER BY user_id, updated_at DESC, id DESC;

-- actually delete the losers (in a transaction!)
DELETE FROM user_profile WHERE id IN (
  SELECT id FROM (
    SELECT id, ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY updated_at DESC, id DESC) AS rn
    FROM user_profile
  ) t WHERE rn &gt; 1
) RETURNING id;          -- returns 1 and 4
DELETE 2`,
perf: `EXPLAIN SELECT * FROM (
  SELECT o.*, ROW_NUMBER() OVER (PARTITION BY customer_id ORDER BY created_at DESC) rn
  FROM orders o) t WHERE rn = 1;

 Subquery Scan on t
   Filter: (t.rn = 1)
   -&gt;  WindowAgg
         Run Condition: (row_number() OVER (?) &lt;= 1)      -- Postgres 15+
         -&gt;  Sort                                    -- the expensive part on big tables
               Sort Key: o.customer_id, o.created_at DESC
               -&gt;  Seq Scan on orders o

CREATE INDEX ON orders (customer_id, created_at DESC);
-- now:   WindowAgg -&gt; Index Scan using orders_customer_id_created_at_idx  (no Sort)`
};

INFRA.lessons.push({
  id: "sql-window-functions",
  track: "data",
  order: 71,
  icon: "🪟",
  level: 2,
  minutes: 17,
  title: { en: "Window Functions", he: "Window Functions — חישובים על שכנים" },
  tldr: {
    en: "A window function computes over a set of related rows without collapsing them: OVER (PARTITION BY who ORDER BY when ROWS BETWEEN …) — the tool for rankings, top-N per group, day-over-day deltas, running totals, sessions and dedup.",
    he: "Window function מחשבת על קבוצת rows קשורים בלי לכווץ אותם: OVER (PARTITION BY מי ORDER BY מתי ROWS BETWEEN …) — הכלי ל-ranking, ל-top-N לכל קבוצה, לשינוי יום מול יום, לסכום מצטבר, ל-sessions ול-dedup."
  },
  intro: {
    en: `<p>Your manager wants a table of all the employees, and next to each salary the average of the department. You know how to get the average with <code>GROUP BY</code>, but then the employees disappear: there's one row per department. So you write a second query, join it back to the first, and wonder whether there's a shorter way.</p>
<p>There is, and it solves many questions that look unrelated: the last three orders of each customer, the change from yesterday, a running total, the sessions in a list of clicks, removing duplicates and keeping the newest. In all of them you want to look at <em>other rows</em> without losing the current one.</p>
<p>This is what window functions do. By the end you'll know how to say which rows to look at, in what order and how far, and you'll recognise the two traps that give a wrong answer with no error.</p>`,
    he: `<p>המנהל שלך רוצה טבלה של כל העובדים, וליד כל משכורת את הממוצע של המחלקה. אתה יודע לקבל ממוצע עם <code>GROUP BY</code>, אבל אז העובדים נעלמים: יש שורה אחת לכל מחלקה. אז אתה כותב שאילתה שנייה, מחבר אותה בחזרה לראשונה עם join, ותוהה אם יש דרך קצרה יותר.</p>
<p>יש, והיא פותרת הרבה שאלות שנראות לא קשורות: שלוש ההזמנות האחרונות של כל לקוח, השינוי לעומת אתמול, סכום מצטבר, ה-sessions מתוך רשימת קליקים, והסרת כפילויות תוך שמירה על החדשה ביותר. בכולן אתה רוצה להסתכל על <em>שורות אחרות</em> בלי לאבד את הנוכחית.</p>
<p>זה מה ש-window functions עושות. בסוף תדע להגיד על אילו שורות להסתכל, באיזה סדר ועד איפה, ותזהה את שתי המלכודות שנותנות תשובה שגויה בלי שגיאה.</p>`
  },
  analogy: {
    en: "GROUP BY is a class photo: everyone squeezed into one picture per class, individuals lost. A window function is a yearbook: every student keeps their own page, and on each page there's a little box saying 'class average: 87, your rank: 3rd, the kid before you scored 91'. PARTITION BY picks the class, ORDER BY lines students up, and the frame decides which classmates the little box looks at.",
    he: "GROUP BY זו תמונה מחזורית: כולם נדחסים לתמונה אחת לכל כיתה, והפרט הולך לאיבוד. Window function זה ספר מחזור: לכל תלמיד נשאר עמוד משלו, ובכל עמוד יש תיבה קטנה שאומרת 'ממוצע הכיתה: 87, המקום שלך: 3, מי שלפניך קיבל 91'. PARTITION BY בוחר את הכיתה, ORDER BY מסדר את התלמידים בשורה, וה-frame קובע על אילו חברים לכיתה התיבה מסתכלת."
  },
  sections: [
    {
      h: { en: "OVER and PARTITION BY: the average next to every row", he: "OVER ו-PARTITION BY: הממוצע ליד כל שורה" },
      body: {
        en: `<p>Every aggregate you know (<code>SUM</code>, <code>AVG</code>, <code>COUNT</code>, <code>MAX</code>…) becomes a window function when you add <code>OVER (…)</code> after it. The parentheses hold up to three things. <code>PARTITION BY</code> says which rows belong together, like GROUP BY but without collapsing them. <code>ORDER BY</code> says in what order they stand inside the partition. An optional <strong>frame</strong> says which part of the partition to look at. Empty parentheses, <code>OVER ()</code>, mean the whole result.</p>
<p>We'll use two small tables all the way. Note that Avi and Noa earn the same, and that the last two days have the same revenue:</p>
<pre>${W.data}</pre>
<p>Here is the manager's question, in one query with no join:</p>
<pre>${W.basic}</pre>
<p>Six employees went in and six came out, each with the average of their own department, and the difference is a simple subtraction.</p>
<p>It's important to know when the window is calculated: after <code>WHERE</code>, <code>GROUP BY</code> and <code>HAVING</code>, together with <code>SELECT</code>, and before <code>ORDER BY</code> and <code>LIMIT</code>. So a window sees only rows that passed <code>WHERE</code>. It also means that you can't filter by its result in the same <code>WHERE</code>, and have to wrap the query in a subquery or a CTE. Snowflake, BigQuery and DuckDB have <code>QUALIFY</code> for exactly this, and Postgres doesn't.</p>
<p>Two shortcuts will save you typing. If you use the same window several times, name it once: <code>… OVER w … WINDOW w AS (PARTITION BY dept ORDER BY salary DESC)</code>. You can also run a window over an aggregate, and <code>SUM(SUM(amount)) OVER ()</code> gives the grand total next to each group, which is what you need to calculate its share.</p>
<p>So far the order inside the department didn't matter. Who earns the most?</p>`,
        he: `<p>כל אגרגציה שאתה מכיר (<code>SUM</code>, <code>AVG</code>, <code>COUNT</code>, <code>MAX</code>…) הופכת ל-window function כשמוסיפים אחריה <code>OVER (…)</code>. בסוגריים יש עד שלושה דברים. <code>PARTITION BY</code> אומר אילו שורות שייכות יחד, כמו GROUP BY אבל בלי לכווץ אותן. <code>ORDER BY</code> אומר באיזה סדר הן עומדות בתוך ה-partition. ו-<strong>frame</strong>, שהוא אופציונלי, אומר על איזה חלק של ה-partition להסתכל. סוגריים ריקים, <code>OVER ()</code>, הם כל התוצאה.</p>
<p>נשתמש בשתי טבלאות קטנות לאורך כל הדרך. שים לב שאבי ונועה מרוויחים אותו דבר, ושבשני הימים האחרונים ההכנסה זהה:</p>
<pre>${W.data}</pre>
<p>הנה השאלה של המנהל, בשאילתה אחת ובלי join:</p>
<pre>${W.basic}</pre>
<p>שישה עובדים נכנסו ושישה יצאו, כל אחד עם הממוצע של המחלקה שלו, וההפרש הוא חיסור פשוט.</p>
<p>חשוב לדעת מתי ה-window מחושב: אחרי <code>WHERE</code>, <code>GROUP BY</code> ו-<code>HAVING</code>, יחד עם <code>SELECT</code>, ולפני <code>ORDER BY</code> ו-<code>LIMIT</code>. לכן window רואה רק שורות שעברו את ה-<code>WHERE</code>. זה גם אומר שאי אפשר לסנן לפי התוצאה שלו באותו <code>WHERE</code>, וצריך לעטוף את השאילתה ב-subquery או ב-CTE. ב-Snowflake, ב-BigQuery וב-DuckDB יש <code>QUALIFY</code> בדיוק בשביל זה, וב-Postgres אין.</p>
<p>שני קיצורים יחסכו לך הקלדה. אם אתה משתמש באותו window כמה פעמים, תן לו שם פעם אחת: <code>… OVER w … WINDOW w AS (PARTITION BY dept ORDER BY salary DESC)</code>. אפשר גם להריץ window על אגרגציה: <code>SUM(SUM(amount)) OVER ()</code> נותן את הסכום הכולל ליד כל קבוצה, וזה מה שצריך כדי לחשב את החלק שלה.</p>
<p>עד כאן הסדר בתוך המחלקה לא שינה. מי מרוויח הכי הרבה?</p>`
      }
    },
    {
      h: { en: "Ranking: ROW_NUMBER vs RANK vs DENSE_RANK, and top-N per group", he: "דירוג: ROW_NUMBER מול RANK מול DENSE_RANK, ו-top-N לכל קבוצה" },
      body: {
        en: `<p>There are three ranking functions, and they agree until there's a tie. Look at Avi and Noa, who both earn 25, and at Gil who comes after them:</p>
<pre>${W.ranks}</pre>
<p><strong>ROW_NUMBER</strong> always gives different numbers: 1, 2, 3, 4. When there's a tie, the database decides who comes first, and it may decide differently next time. So add a column that breaks the tie (<code>ORDER BY salary DESC, id</code>). Without it you get flaky tests and reports that "changed by themselves".</p>
<p><strong>RANK</strong> gives equal rows the same rank and then skips, 1, 2, 2, 4, as in sports. <strong>DENSE_RANK</strong> doesn't skip: 1, 2, 2, 3. That's why "the second-highest salary" is <code>DENSE_RANK = 2</code>.</p>
<p>The most common use, in interviews and in production, is <strong>top-N per group</strong>: the latest 3 orders of each customer, or the best product in each category. The pattern is to number the rows inside each group, and keep the first ones. Notice that the filter is one level outside:</p>
<pre>${W.topn}</pre>
<p>The numbering starts again from 1 in every department, because of <code>PARTITION BY dept</code>. The filter is outside since the window doesn't exist yet when the inner <code>WHERE</code> runs.</p>
<blockquote>💡 Real world: if you want "top 2 including ties", use <code>RANK() … &lt;= 2</code>. For one row per group in Postgres, <code>DISTINCT ON (dept) … ORDER BY dept, salary DESC</code> is shorter and often faster. When there are few groups in a huge table, a <code>LATERAL</code> join with <code>LIMIT N</code> that walks an index is the fastest (see <a href="#/lesson/sql-ctes-advanced">the CTE lesson</a>).</blockquote>
<p>A rank tells you where a row stands. Often you want to compare it to the row just before it.</p>`,
        he: `<p>יש שלוש פונקציות דירוג, והן מסכימות עד שיש תיקו. הסתכל על אבי ועל נועה, ששניהם מרוויחים 25, ועל גיל שבא אחריהם:</p>
<pre>${W.ranks}</pre>
<p><strong>ROW_NUMBER</strong> נותן תמיד מספרים שונים: <code>1, 2, 3, 4</code>. כשיש תיקו, ה-database מחליט מי קודם, ובפעם הבאה הוא יכול להחליט אחרת. לכן הוסף עמודה ששוברת את התיקו (<code>ORDER BY salary DESC, id</code>). בלעדיה מקבלים tests שנכשלים לסירוגין ודוחות ש"השתנו מעצמם".</p>
<p><strong>RANK</strong> נותן לשורות שוות אותו דירוג ואז מדלג, <code>1, 2, 2, 4</code>, כמו בספורט. <strong>DENSE_RANK</strong> לא מדלג: <code>1, 2, 2, 3</code>. לכן "המשכורת השנייה בגובהה" היא <code>DENSE_RANK = 2</code>.</p>
<p>השימוש הנפוץ ביותר, בראיונות ובפרודקשן, הוא <strong>top-N לכל קבוצה</strong>: 3 ההזמנות האחרונות של כל לקוח, או המוצר הטוב ביותר בכל קטגוריה. התבנית היא למספר את השורות בתוך כל קבוצה, ולהשאיר את הראשונות. שים לב שהסינון נמצא רמה אחת בחוץ:</p>
<pre>${W.topn}</pre>
<p>המספור מתחיל מחדש מ-1 בכל מחלקה, בגלל <code>PARTITION BY dept</code>. הסינון נמצא בחוץ כי ה-window עוד לא קיים כשה-<code>WHERE</code> הפנימי רץ.</p>
<blockquote>💡 מהשטח: אם אתה רוצה "top 2 כולל תיקו", השתמש ב-<code>RANK() … &lt;= 2</code>. לשורה אחת לכל קבוצה ב-Postgres, הצורה <code>DISTINCT ON (dept) … ORDER BY dept, salary DESC</code> קצרה יותר ולרוב מהירה יותר. כשיש מעט קבוצות בטבלה ענקית, הכי מהיר הוא <code>LATERAL</code> join עם <code>LIMIT N</code> שהולך על index (ראה בשיעור <a href="#/lesson/sql-ctes-advanced">על CTEs</a>).</blockquote>
<p>דירוג אומר איפה שורה עומדת. הרבה פעמים רוצים להשוות אותה לשורה שממש לפניה.</p>`
      }
    },
    {
      h: { en: "LAG, running totals, and how far the window looks", he: "LAG, סכום מצטבר, ועד איפה ה-window מסתכל" },
      body: {
        en: `<p><code>LAG(col, n, default)</code> reads a value from <em>n</em> rows back, and <code>LEAD</code> reads forward. That gives the change from day to day with no self join:</p>
<pre>${W.lag}</pre>
<p>The first day has no previous row, so it gets NULL. Two details are easy to miss. We wrote <code>100.0 *</code>, because in Postgres <code>int / int</code> is integer division and <code>-30/120</code> would be 0. And LAG goes to the previous <em>row</em>, not to the previous <em>day</em>. If a day is missing from the table, you're comparing to two days ago, so fill the calendar first (with <code>generate_series</code>, in the next lesson).</p>
<p>Now take an aggregate and put an <code>ORDER BY</code> in its window. It becomes a running one: each row sums everything up to itself. A <strong>frame</strong> then limits how far back it goes. Compare the last two columns:</p>
<pre>${W.running}</pre>
<p>The running total keeps growing, and the average looks at three rows only: this one and the two before it. On the first day there's just one row in the frame, so the "3-day average" is that day alone.</p>
<p>The general form is <code>ROWS BETWEEN &lt;start&gt; AND &lt;end&gt;</code>, and each end is one of <code>UNBOUNDED PRECEDING</code>, <code>n PRECEDING</code>, <code>CURRENT ROW</code>, <code>n FOLLOWING</code> or <code>UNBOUNDED FOLLOWING</code>. <code>ROWS</code> counts rows. <code>RANGE</code> works by value, so <code>RANGE BETWEEN interval '7 days' PRECEDING AND CURRENT ROW</code> is a true 7-day window even when days are missing (Postgres 11+).</p>
<p>Here is the first trap. If you wrote <code>ORDER BY</code> and no frame, you get <code>RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW</code>. RANGE goes by value, so it includes all the <strong>peers</strong>, meaning rows with the same value in the ORDER BY. Watch the two days with 150:</p>
<pre>${W.rangeRows}</pre>
<p>With RANGE, the first 150 already includes the second one, and the total jumps from 310 to 610. With ROWS it climbs one row at a time.</p>
<blockquote>⚠️ Production tip: a running total that's ordered by a column with repeated values, such as a date or an amount, jumps at every tie. Order by something unique (<code>ORDER BY day, id</code>), or write <code>ROWS</code> explicitly.</blockquote>
<p>The same default frame causes the second trap, and there the result looks even stranger.</p>`,
        he: `<p><code>LAG(col, n, default)</code> קורא ערך מ-<em>n</em> שורות אחורה, ו-<code>LEAD</code> קורא קדימה. כך מקבלים את השינוי מיום ליום בלי self join:</p>
<pre>${W.lag}</pre>
<p>ליום הראשון אין שורה קודמת, ולכן הוא מקבל NULL. שני פרטים קל לפספס. כתבנו <code>100.0 *</code>, כי ב-Postgres הביטוי <code>int / int</code> הוא חילוק שלמים, ו-<code>-30/120</code> היה יוצא 0. וגם, LAG הולך ל<em>שורה</em> הקודמת ולא ל<em>יום</em> הקודם. אם חסר יום בטבלה, אתה משווה ליומיים אחורה, ולכן קודם ממלאים את לוח השנה (עם <code>generate_series</code>, בשיעור הבא).</p>
<p>עכשיו קח אגרגציה ושים <code>ORDER BY</code> בתוך ה-window שלה. היא הופכת למצטברת: כל שורה מסכמת את כל מה שעד אליה. ה-<strong>frame</strong> מגביל כמה אחורה הולכים. השווה את שתי העמודות האחרונות:</p>
<pre>${W.running}</pre>
<p>הסכום המצטבר ממשיך לגדול, והממוצע מסתכל על שלוש שורות בלבד: הנוכחית ושתיים לפניה. ביום הראשון יש ב-frame רק שורה אחת, ולכן "ממוצע של 3 ימים" הוא היום הזה לבדו.</p>
<p>הצורה הכללית היא <code>ROWS BETWEEN &lt;start&gt; AND &lt;end&gt;</code>, וכל קצה הוא אחד מאלה: <code>UNBOUNDED PRECEDING</code>, <code>n PRECEDING</code>, <code>CURRENT ROW</code>, <code>n FOLLOWING</code> או <code>UNBOUNDED FOLLOWING</code>. <code>ROWS</code> סופר שורות. <code>RANGE</code> עובד לפי ערך, ולכן <code>RANGE BETWEEN interval '7 days' PRECEDING AND CURRENT ROW</code> הוא חלון אמיתי של 7 ימים גם כשחסרים ימים (מ-Postgres 11 והלאה).</p>
<p>הנה המלכודת הראשונה. אם כתבת <code>ORDER BY</code> בלי frame, אתה מקבל <code>RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW</code>. מכיוון ש-RANGE הולך לפי ערך, הוא כולל את כל ה-<strong>peers</strong>, כלומר שורות עם אותו ערך ב-ORDER BY. הסתכל על שני הימים עם 150:</p>
<pre>${W.rangeRows}</pre>
<p>עם RANGE, ה-150 הראשון כבר כולל את השני, והסכום קופץ מ-310 ל-610. עם ROWS הוא עולה שורה אחת בכל פעם.</p>
<blockquote>⚠️ טיפ מפרודקשן: סכום מצטבר שממוין לפי עמודה עם ערכים חוזרים, כמו תאריך או סכום, קופץ בכל תיקו. מיין לפי משהו ייחודי (<code>ORDER BY day, id</code>), או כתוב <code>ROWS</code> במפורש.</blockquote>
<p>אותו frame של ברירת המחדל גורם למלכודת השנייה, ושם התוצאה נראית מוזרה עוד יותר.</p>`
      }
    },
    {
      h: { en: "FIRST_VALUE / LAST_VALUE, NTILE and percentiles", he: "FIRST_VALUE / LAST_VALUE, NTILE ואחוזונים" },
      body: {
        en: `<p>Suppose that next to each engineer you want the name of the highest paid and of the lowest paid. <code>FIRST_VALUE</code> and <code>LAST_VALUE</code> sound right. Look at the column <code>last_wrong</code>:</p>
<pre>${W.lastValue}</pre>
<p>The lowest paid is Gil, and for Dana we got Dana. The frame ends at the current row and its peers, so "the last one" is always me, or somebody tied with me. The solution is to write a full frame, as in <code>last_right</code>, or to turn the order around and use <code>FIRST_VALUE(name) OVER (ORDER BY salary ASC)</code>. <code>NTH_VALUE</code> has the same trap. <code>FIRST_VALUE</code> is safe, because the default frame always starts at the beginning of the partition.</p>
<p>Other functions divide rows by position. <strong>NTILE(n)</strong> splits them into n buckets of nearly equal size, so quartiles are NTILE(4). <strong>PERCENT_RANK</strong> and <strong>CUME_DIST</strong> give a relative place between 0 and 1. For the percentile values themselves, such as p50, p90 or p99 latency, there are special aggregates with <code>WITHIN GROUP</code>. The block shows both kinds, and look at which buckets Avi and Noa got:</p>
<pre>${W.ntile}</pre>
<p>They earn the same, and NTILE put them in different buckets, since it only cares about the size. In the second result, <code>percentile_cont</code> calculates a value between two rows, (22+25)/2, while <code>percentile_disc</code> returns one that really exists.</p>
<blockquote>💡 Real world: <code>percentile_cont</code> sorts all the values. That's fine for a report, and too heavy for a dashboard over a billion requests. This is why observability systems keep histograms or sketches (t-digest, HDR, DDSketch) and calculate approximate percentiles. MySQL has no percentile_cont, so there you use ROW_NUMBER with COUNT, or the <code>APPROX_PERCENTILE</code> and <code>APPROX_QUANTILES</code> of your warehouse.</blockquote>
<p>These are all the parts. Now let's combine them for two jobs that you'll really be asked to do.</p>`,
        he: `<p>נניח שליד כל מהנדס אתה רוצה את השם של מי שמרוויח הכי הרבה ושל מי שמרוויח הכי מעט. <code>FIRST_VALUE</code> ו-<code>LAST_VALUE</code> נשמעות מתאימות. הסתכל על העמודה <code>last_wrong</code>:</p>
<pre>${W.lastValue}</pre>
<p>מי שמרוויח הכי מעט הוא גיל, ואצל דנה קיבלנו את דנה. ה-frame נגמר בשורה הנוכחית וב-peers שלה, ולכן "האחרון" הוא תמיד אני, או מישהו שבתיקו איתי. הפתרון הוא לכתוב frame מלא, כמו ב-<code>last_right</code>, או להפוך את הסדר ולהשתמש ב-<code>FIRST_VALUE(name) OVER (ORDER BY salary ASC)</code>. ל-<code>NTH_VALUE</code> יש אותה מלכודת. <code>FIRST_VALUE</code> בטוחה, כי ה-frame של ברירת המחדל תמיד מתחיל בתחילת ה-partition.</p>
<p>פונקציות אחרות מחלקות שורות לפי מיקום. <strong>NTILE(n)</strong> מחלקת אותן ל-n קבוצות בגודל כמעט שווה, כך שרבעונים הם NTILE(4). <strong>PERCENT_RANK</strong> ו-<strong>CUME_DIST</strong> נותנות מקום יחסי בין 0 ל-1. לערכי האחוזונים עצמם, כמו p50, p90 או p99 של latency, יש אגרגציות מיוחדות עם <code>WITHIN GROUP</code>. הבלוק מראה את שני הסוגים, ושים לב לאילו קבוצות הגיעו אבי ונועה:</p>
<pre>${W.ntile}</pre>
<p>הם מרוויחים אותו דבר, ו-NTILE שמה אותם בקבוצות שונות, כי אכפת לה רק מהגודל. בתוצאה השנייה, <code>percentile_cont</code> מחשבת ערך שבין שתי שורות, כלומר <code>(22+25)/2</code>, ואילו <code>percentile_disc</code> מחזירה ערך שבאמת קיים.</p>
<blockquote>💡 מהשטח: <code>percentile_cont</code> ממיינת את כל הערכים. לדוח זה בסדר, ול-dashboard על מיליארד בקשות זה כבד מדי. לכן מערכות observability שומרות histograms או sketches (t-digest, HDR, DDSketch) ומחשבות אחוזונים מקורבים. ב-MySQL אין percentile_cont, ולכן משתמשים שם ב-ROW_NUMBER עם COUNT, או בפונקציות <code>APPROX_PERCENTILE</code> ו-<code>APPROX_QUANTILES</code> של ה-warehouse.</blockquote>
<p>אלה כל החלקים. עכשיו נחבר אותם לשתי משימות שבאמת יבקשו ממך.</p>`
      }
    },
    {
      h: { en: "Two real jobs: finding sessions and removing duplicates", he: "שתי משימות אמיתיות: למצוא sessions ולהסיר כפילויות" },
      body: {
        en: `<p>The first is <strong>sessionization</strong>. You have a list of clicks, and want to know which belong to the same visit, when a new visit starts after 30 minutes of silence. Nothing in a single row says that. The trick has two steps: use LAG to mark each row that starts something new with 1, and then a running SUM of the marks gives every group its number:</p>
<pre>${W.session}</pre>
<p>The click at 11:30 came 70 minutes after the previous one, so it got a 1, and the sum went up to 2. The next click got 0 and stayed in session 2. The same trick finds streaks of deploys, how long a service was in the state DOWN, and the periods in which a price was valid.</p>
<p>The second job is <strong>removing duplicates and keeping the newest</strong>, which you'll write again and again when data is loaded from other systems. Number the rows of each user from the newest to the oldest, and row 1 is the one to keep:</p>
<pre>${W.dedup}</pre>
<p>The <code>id DESC</code> at the end is the tie-breaker from the second section. Without it, two rows with the same time could swap places between the SELECT that you checked and the DELETE that you ran. The delete keeps the rows with rn = 1 and removes the others, and <code>RETURNING</code> shows which ones were removed.</p>
<blockquote>⚠️ Production tip: after the cleanup add a <code>UNIQUE (user_id)</code> constraint, and change the writer to <code>INSERT … ON CONFLICT (user_id) DO UPDATE</code>. Otherwise the duplicates will be back next week. On a big table delete in batches at a quiet hour, since each deleted row is a dead tuple that VACUUM has to clean.</blockquote>
<p>On six rows everything is fast. What happens on a hundred million?</p>`,
        he: `<p>הראשונה היא <strong>sessionization</strong>. יש לך רשימת קליקים, ואתה רוצה לדעת אילו מהם שייכים לאותו ביקור, כשביקור חדש מתחיל אחרי 30 דקות של שקט. שום דבר בשורה בודדת לא אומר את זה. לטריק יש שני צעדים: עם LAG מסמנים ב-1 כל שורה שמתחילה משהו חדש, ואז SUM מצטבר של הסימונים נותן לכל קבוצה מספר:</p>
<pre>${W.session}</pre>
<p>הקליק של 11:30 הגיע 70 דקות אחרי הקודם, ולכן קיבל 1, והסכום עלה ל-2. הקליק הבא קיבל 0 ונשאר ב-session השני. אותו טריק מוצא רצפים של deploys, כמה זמן שירות היה במצב DOWN, ואת התקופות שבהן מחיר היה בתוקף.</p>
<p>המשימה השנייה היא <strong>להסיר כפילויות ולהשאיר את החדשה ביותר</strong>, ואת זה תכתוב שוב ושוב כשדאטה נטען ממערכות אחרות. ממספרים את השורות של כל משתמש מהחדשה לישנה, ושורה 1 היא זאת ששומרים:</p>
<pre>${W.dedup}</pre>
<p>ה-<code>id DESC</code> שבסוף הוא שובר השוויון מהחלק השני. בלעדיו, שתי שורות עם אותו זמן היו יכולות להתחלף בין ה-SELECT שבדקת לבין ה-DELETE שהרצת. המחיקה משאירה את השורות עם rn = 1 ומסירה את האחרות, ו-<code>RETURNING</code> מראה אילו הוסרו.</p>
<blockquote>⚠️ טיפ מפרודקשן: אחרי הניקוי הוסף constraint של <code>UNIQUE (user_id)</code>, ושנה את הקוד שכותב ל-<code>INSERT … ON CONFLICT (user_id) DO UPDATE</code>. אחרת הכפילויות יחזרו בשבוע הבא. בטבלה גדולה מחק בקבוצות בשעה שקטה, כי כל שורה שנמחקה היא dead tuple ש-VACUUM צריך לנקות.</blockquote>
<p>על שש שורות הכול מהיר. מה קורה על מאה מיליון?</p>`
      }
    },
    {
      h: { en: "Why it's slow: a window means a sort", he: "למה זה איטי: window אומר sort" },
      body: {
        en: `<p>To number the orders of each customer by date, the rows have to arrive sorted by customer and date. So each different combination of <code>(PARTITION BY, ORDER BY)</code> needs its own sort. In the plan it's a <code>Sort</code> under a <code>WindowAgg</code>, and on 100M rows it spills to disk (<code>Sort Method: external merge  Disk: 2400000kB</code>). Find the Sort in this plan, and then see what the index does to it:</p>
<pre>${W.perf}</pre>
<p>The index on <code>(partition columns, order columns)</code>, in the same direction, gives Postgres the rows already sorted, and the Sort disappears. Together with a selective <code>WHERE</code>, such as one customer or the last 30 days, windows are cheap. The line <code>Run Condition</code> appears from Postgres 15: it lets the window skip the work after the first row of each customer, but the rows below it are still read.</p>
<p>When you can't add an index, there are other ways to pay less. Several windows with the same definition share one sort, so reuse a named <code>WINDOW</code>. For one big report, raise the memory in your session (<code>SET work_mem = '256MB'</code>) to keep the sort off the disk. Don't do it for the whole server, since the limit applies to each sort in each connection. And if "the latest per key" is needed on every request, keep a separate table of the current state and update it on write.</p>
<p>Back to the manager's table: one <code>AVG(salary) OVER (PARTITION BY dept)</code>, and no join. When you write your next window, ask three questions in this order: who is in the group, in what order, and how far to look. If you wrote ORDER BY without a frame, remember that you got RANGE, with all the ties.</p>
<p>Continue with <a href="#/lesson/sql-ctes-advanced">CTEs and advanced SQL</a>, where the missing days get filled in. If the sort in your plan doesn't go away, read <a href="#/lesson/db-query-debugging">debugging slow queries</a>.</p>`,
        he: `<p>כדי למספר את ההזמנות של כל לקוח לפי תאריך, השורות צריכות להגיע ממוינות לפי לקוח ותאריך. לכן כל צירוף שונה של <code>(PARTITION BY, ORDER BY)</code> צריך sort משלו. ב-plan זה <code>Sort</code> מתחת ל-<code>WindowAgg</code>, ועל 100M שורות הוא גולש לדיסק (<code>Sort Method: external merge  Disk: 2400000kB</code>). מצא את ה-Sort ב-plan הזה, ואז ראה מה ה-index עושה לו:</p>
<pre>${W.perf}</pre>
<p>ה-index על <code>(partition columns, order columns)</code>, באותו כיוון, נותן ל-Postgres את השורות כבר ממוינות, וה-Sort נעלם. יחד עם <code>WHERE</code> סלקטיבי, כמו לקוח אחד או 30 הימים האחרונים, windows הם זולים. השורה <code>Run Condition</code> מופיעה החל מ-Postgres 15: היא נותנת ל-window לדלג על העבודה אחרי השורה הראשונה של כל לקוח, אבל השורות שמתחתיה עדיין נקראות.</p>
<p>כשאי אפשר להוסיף index, יש דרכים אחרות לשלם פחות. כמה windows עם אותה הגדרה חולקים sort אחד, אז השתמש שוב ב-<code>WINDOW</code> עם שם. לדוח גדול אחד, הגדל את הזיכרון ב-session שלך (<code>SET work_mem = '256MB'</code>) כדי שה-sort לא יגיע לדיסק. אל תעשה את זה לכל השרת, כי המגבלה חלה על כל sort בכל connection. ואם "האחרון לכל key" נדרש בכל בקשה, החזק טבלה נפרדת של המצב הנוכחי ועדכן אותה בכתיבה.</p>
<p>נחזור לטבלה של המנהל: <code>AVG(salary) OVER (PARTITION BY dept)</code> אחד, ובלי join. כשתכתוב את ה-window הבא, שאל שלוש שאלות לפי הסדר: מי בקבוצה, באיזה סדר, ועד איפה להסתכל. אם כתבת ORDER BY בלי frame, זכור שקיבלת RANGE, עם כל התיקו.</p>
<p>המשך לשיעור <a href="#/lesson/sql-ctes-advanced">על CTEs ו-SQL מתקדם</a>, שם ממלאים את הימים החסרים. אם ה-sort ב-plan שלך לא נעלם, קרא על <a href="#/lesson/db-query-debugging">דיבאג של queries איטיים</a>.</p>`
      }
    }
  ],
  handsOn: [
    { cmd: "SELECT name, salary, ROW_NUMBER() OVER w, RANK() OVER w, DENSE_RANK() OVER w FROM emp WINDOW w AS (ORDER BY salary DESC);", what: { en: "Put the three ranking functions side by side on data with ties.", he: "שלוש פונקציות הדירוג זו לצד זו, על נתונים עם שוויונות." } },
    { cmd: "SELECT day, revenue, SUM(revenue) OVER (ORDER BY revenue), SUM(revenue) OVER (ORDER BY revenue ROWS UNBOUNDED PRECEDING) FROM daily;", what: { en: "See the RANGE-vs-ROWS default-frame difference on tied values.", he: "תראה את ההבדל בין RANGE ל-ROWS ב-frame של ברירת המחדל, על ערכים שווים." } },
    { cmd: "EXPLAIN (ANALYZE, BUFFERS) SELECT DISTINCT ON (customer_id) * FROM orders ORDER BY customer_id, created_at DESC;", what: { en: "Check whether 'latest per customer' sorts or walks an index; then CREATE INDEX ON orders (customer_id, created_at DESC) and compare.", he: "תבדוק אם 'האחרון לכל לקוח' עושה sort או הולך על אינדקס; אחר כך CREATE INDEX ON orders (customer_id, created_at DESC) ותשווה." } }
  ],
  mnemonic: {
    en: "\"Who, in what order, how far\": PARTITION BY = who, ORDER BY = in what order, ROWS BETWEEN = how far. Ranks: ROW_NUMBER never ties, RANK skips, DENSE_RANK doesn't.",
    he: "\"מי, באיזה סדר, כמה רחוק\": PARTITION BY = מי, ORDER BY = באיזה סדר, ROWS BETWEEN = כמה רחוק. דירוג: ROW_NUMBER אף פעם לא בשוויון, RANK מדלג, DENSE_RANK לא."
  },
  pitfalls: [
    { en: "ROW_NUMBER without a unique tie-breaker: 'latest row per user' picks a random one among equal timestamps, and dedup deletes the wrong row.", he: "ROW_NUMBER בלי tie-breaker ייחודי: 'ה-row האחרון לכל משתמש' בוחר אחד אקראי מבין timestamps שווים, וה-dedup מוחק את ה-row הלא נכון." },
    { en: "LAST_VALUE with the default frame returns the current row. Specify ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING, or use FIRST_VALUE with the reverse order.", he: "LAST_VALUE עם ה-frame של ברירת המחדל מחזיר את ה-row הנוכחי. תכתוב ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING, או תשתמש ב-FIRST_VALUE עם סדר הפוך." },
    { en: "Trying WHERE rn = 1 in the same SELECT that defines rn — windows are computed after WHERE. Wrap in a subquery/CTE (or QUALIFY in Snowflake/BigQuery).", he: "לנסות WHERE rn = 1 באותו SELECT שמגדיר את rn — windows מחושבים אחרי WHERE. עוטפים ב-subquery או CTE (או QUALIFY ב-Snowflake וב-BigQuery)." },
    { en: "LAG over days with gaps: 'yesterday' is really 'the previous row'. Zero-fill the calendar before computing day-over-day.", he: "LAG על ימים עם חורים: 'אתמול' הוא בעצם 'ה-row הקודם'. ממלאים את לוח השנה באפסים לפני חישוב יום מול יום." }
  ],
  interview: [
    { q: { en: "Return the 3 most recent orders per customer. How would you write it, and how would you make it fast on 500M rows?", he: "תחזיר את 3 ההזמנות האחרונות לכל לקוח. איך היית כותב את זה, ואיך היית הופך את זה למהיר על 500M rows?" },
      a: { en: "ROW_NUMBER() OVER (PARTITION BY customer_id ORDER BY created_at DESC, id DESC) in a subquery, then WHERE rn &lt;= 3. For speed: an index on (customer_id, created_at DESC, id DESC) removes the sort; if you only need a subset of customers, a LATERAL subquery with ORDER BY created_at DESC LIMIT 3 per customer does 3 index lookups each instead of ranking all 500M rows.", he: "ROW_NUMBER() OVER (PARTITION BY customer_id ORDER BY created_at DESC, id DESC) בתוך subquery, ואז WHERE rn &lt;= 3. למהירות: אינדקס על (customer_id, created_at DESC, id DESC) מבטל את ה-sort; ואם צריך רק חלק מהלקוחות, subquery עם LATERAL ו-ORDER BY created_at DESC LIMIT 3 לכל לקוח עושה 3 קריאות אינדקס לכל אחד במקום לדרג את כל ה-500M rows." } },
    { q: { en: "What's the difference between ROWS and RANGE frames, and when does it matter?", he: "מה ההבדל בין frame של ROWS ל-frame של RANGE, ומתי זה משנה?" },
      a: { en: "ROWS counts physical rows relative to the current one; RANGE is based on the ORDER BY value, so all rows with the same value (peers) are inside together, and you can use offsets like interval '7 days'. It matters with ties: the default frame (RANGE … CURRENT ROW) makes a running total jump over all tied rows at once and makes LAST_VALUE return the last peer. Use ROWS for row-count windows and RANGE with intervals for true time windows over gappy data.", he: "ROWS סופר rows פיזיים ביחס ל-row הנוכחי; RANGE מבוסס על הערך של ה-ORDER BY, כך שכל ה-rows עם אותו ערך (peers) נכנסים יחד, ואפשר להשתמש ב-offsets כמו interval '7 days'. זה משנה כשיש שוויונות: ה-frame של ברירת המחדל (RANGE … CURRENT ROW) גורם לסכום מצטבר לקפוץ על כל ה-rows השווים בבת אחת ול-LAST_VALUE להחזיר את ה-peer האחרון. ROWS לחלונות לפי מספר rows, ו-RANGE עם intervals לחלונות זמן אמיתיים על נתונים עם חורים." } }
  ],
  quiz: [
    { q: { en: "Salaries 30, 25, 25, 20 ordered DESC. What does DENSE_RANK give the 20?", he: "משכורות 30, 25, 25, 20 בסדר יורד. איזה DENSE_RANK מקבל ה-20?" },
      options: [ { en: "4", he: "4" }, { en: "3", he: "3" }, { en: "2", he: "2" }, { en: "It depends on the tie-breaker", he: "תלוי ב-tie-breaker" } ], answer: 1,
      explain: { en: "DENSE_RANK gives 1, 2, 2, 3 — no gaps after ties. RANK would give 4; ROW_NUMBER would give 4.", he: "DENSE_RANK נותן 1, 2, 2, 3 — בלי חורים אחרי שוויון. RANK היה נותן 4, וגם ROW_NUMBER היה נותן 4." } },
    { q: { en: "Why does LAST_VALUE(name) OVER (ORDER BY salary DESC) seem to return the current row's name?", he: "למה נראה ש-LAST_VALUE(name) OVER (ORDER BY salary DESC) מחזיר את השם של ה-row הנוכחי?" },
      options: [
        { en: "LAST_VALUE ignores ORDER BY", he: "LAST_VALUE מתעלם מ-ORDER BY" },
        { en: "The default frame ends at the current row (and its peers)", he: "ה-frame של ברירת המחדל נגמר ב-row הנוכחי (וב-peers שלו)" },
        { en: "It needs PARTITION BY to work", he: "הוא צריך PARTITION BY כדי לעבוד" },
        { en: "It's a Postgres bug fixed in v16", he: "זה באג של Postgres שתוקן בגרסה 16" }
      ], answer: 1,
      explain: { en: "With ORDER BY the default frame is RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW. Extend it to UNBOUNDED FOLLOWING.", he: "עם ORDER BY, ה-frame של ברירת המחדל הוא RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW. צריך להרחיב אותו עד UNBOUNDED FOLLOWING." } },
    { q: { en: "Which expression computes a 7-row moving average of revenue?", he: "איזה ביטוי מחשב ממוצע נע של 7 rows על revenue?" },
      options: [
        { en: "AVG(revenue) OVER (ORDER BY day ROWS BETWEEN 6 PRECEDING AND CURRENT ROW)", he: "AVG(revenue) OVER (ORDER BY day ROWS BETWEEN 6 PRECEDING AND CURRENT ROW)" },
        { en: "AVG(revenue) OVER (ORDER BY day ROWS BETWEEN 7 PRECEDING AND CURRENT ROW)", he: "AVG(revenue) OVER (ORDER BY day ROWS BETWEEN 7 PRECEDING AND CURRENT ROW)" },
        { en: "AVG(revenue) OVER (PARTITION BY day)", he: "AVG(revenue) OVER (PARTITION BY day)" },
        { en: "AVG(revenue) … GROUP BY day LIMIT 7", he: "AVG(revenue) … GROUP BY day LIMIT 7" }
      ], answer: 0,
      explain: { en: "6 preceding rows + the current row = 7 rows. '7 PRECEDING' would be 8 rows. PARTITION BY day averages each day with itself.", he: "6 rows קודמים + ה-row הנוכחי = 7 rows. '7 PRECEDING' זה 8 rows. PARTITION BY day מחשב ממוצע של כל יום עם עצמו." } },
    { q: { en: "A ROW_NUMBER() OVER (PARTITION BY customer_id ORDER BY created_at DESC) query on a big table is slow and the plan shows a big Sort. Best first fix?", he: "query עם ROW_NUMBER() OVER (PARTITION BY customer_id ORDER BY created_at DESC) על טבלה גדולה הוא איטי, וב-plan יש Sort ענק. מה התיקון הראשון הכי טוב?" },
      options: [
        { en: "Replace it with GROUP BY customer_id", he: "להחליף ב-GROUP BY customer_id" },
        { en: "An index on (customer_id, created_at DESC)", he: "אינדקס על (customer_id, created_at DESC)" },
        { en: "An index on created_at only", he: "אינדקס רק על created_at" },
        { en: "Add DISTINCT", he: "להוסיף DISTINCT" }
      ], answer: 1,
      explain: { en: "The window needs rows ordered by partition then order columns; a matching composite index delivers them pre-sorted and the Sort node disappears.", he: "ה-window צריך rows ממוינים לפי עמודות ה-partition ואז עמודות הסדר; אינדקס מורכב תואם מספק אותם כבר ממוינים, וה-Sort נעלם מה-plan." } }
  ],
  related: ["sql-basics-joins", "sql-ctes-advanced", "db-query-debugging", "db-index-kinds", "db-time-series", "db-olap-columnar"]
});

/* ---------- Lesson 3: CTEs, recursion & advanced SQL ---------- */
const C = {
data: `orders
 id | customer_id | amount |  status  |     created_at
----+-------------+--------+----------+---------------------
  1 |           1 |    120 | paid     | 2026-03-01 09:10:00
  2 |           1 |     80 | refunded | 2026-03-01 17:45:00
  3 |           2 |    200 | paid     | 2026-03-03 12:00:00
  4 |           1 |     50 | paid     | 2026-03-04 08:30:00
  5 |           2 |     40 | pending  | 2026-03-04 22:15:00

customers: (1, Dana), (2, Avi), (3, Noa)`,
cte: `WITH paid AS (                       -- step 1: revenue per customer
  SELECT customer_id, SUM(amount) AS revenue
  FROM orders WHERE status = 'paid'
  GROUP BY customer_id
),
ranked AS (                          -- step 2: attach names, keep customers with 0
  SELECT c.name, COALESCE(p.revenue, 0) AS revenue
  FROM customers c LEFT JOIN paid p ON p.customer_id = c.id
)
SELECT * FROM ranked ORDER BY revenue DESC;

 name | revenue
------+---------
 Avi  |     200
 Dana |     170
 Noa  |       0
(3 rows)`,
org: `-- employees: Rina (CEO) ← Omer, Tal;  Omer ← Gil;  Gil ← Maya
WITH RECURSIVE chain AS (
  -- anchor: where to start
  SELECT id, name, manager_id, 0 AS depth, name::text AS path
  FROM employees WHERE manager_id IS NULL
  UNION ALL
  -- recursive step: everyone whose manager is already in "chain"
  SELECT e.id, e.name, e.manager_id, c.depth + 1, c.path || ' &gt; ' || e.name
  FROM employees e
  JOIN chain c ON e.manager_id = c.id
  WHERE c.depth &lt; 20                 -- safety net against bad data
)
SELECT depth, name, path FROM chain ORDER BY path;

 depth | name |           path
-------+------+--------------------------
     0 | Rina | Rina
     1 | Omer | Rina &gt; Omer
     2 | Gil  | Rina &gt; Omer &gt; Gil
     3 | Maya | Rina &gt; Omer &gt; Gil &gt; Maya
     1 | Tal  | Rina &gt; Tal
(5 rows)`,
deps: `-- deps(service, depends_on): web→api, api→auth, api→db, auth→db, worker→db
-- "what does web need, directly or transitively?"
WITH RECURSIVE need AS (
  SELECT depends_on AS svc, 1 AS hops FROM deps WHERE service = 'web'
  UNION
  SELECT d.depends_on, n.hops + 1
  FROM deps d JOIN need n ON d.service = n.svc
)
SELECT svc, MIN(hops) AS min_hops FROM need GROUP BY svc ORDER BY min_hops, svc;

 svc  | min_hops
------+----------
 api  |        1
 auth |        2
 db   |        2       -- reachable via api (2 hops) and via auth (3 hops)
(3 rows)

-- graphs can have cycles (a→b→a): Postgres 14+ detects them for you
WITH RECURSIVE need AS (…same…)
  CYCLE svc SET is_cycle USING visited
SELECT …;`,
series: `-- a calendar without generate_series (Postgres syntax)
-- the step in MySQL 8: day + INTERVAL 1 DAY     in SQLite: date(day, '+1 day')
WITH RECURSIVE days AS (
  SELECT DATE '2026-03-01' AS day
  UNION ALL
  SELECT day + 1 FROM days WHERE day &lt; DATE '2026-03-05'
)
SELECT day FROM days;           -- 2026-03-01 … 2026-03-05, 5 rows`,
islands: `-- logins: user 1 on Mar 1, 2, 3, 5, 6;  user 2 on Mar 2
-- trick: consecutive days minus a consecutive row number = the same constant
SELECT user_id, day,
       ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY day) AS rn,
       day - (ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY day))::int AS grp
FROM logins ORDER BY user_id, day;

 user_id |    day     | rn |    grp
---------+------------+----+------------
       1 | 2026-03-01 |  1 | 2026-02-28
       1 | 2026-03-02 |  2 | 2026-02-28
       1 | 2026-03-03 |  3 | 2026-02-28
       1 | 2026-03-05 |  4 | 2026-03-01     -- gap on Mar 4 → new constant
       1 | 2026-03-06 |  5 | 2026-03-01
       2 | 2026-03-02 |  1 | 2026-03-01
(6 rows)

-- group by that constant → one row per island (streak)
WITH g AS ( …the query above… )
SELECT user_id, MIN(day) AS streak_start, MAX(day) AS streak_end, COUNT(*) AS days
FROM g GROUP BY user_id, grp ORDER BY user_id, streak_start;

 user_id | streak_start | streak_end | days
---------+--------------+------------+------
       1 | 2026-03-01   | 2026-03-03 |    3
       1 | 2026-03-05   | 2026-03-06 |    2
       2 | 2026-03-02   | 2026-03-02 |    1
(3 rows)`,
pivot: `SELECT created_at::date AS day,
       COUNT(*)    FILTER (WHERE status = 'paid')     AS paid,
       COUNT(*)    FILTER (WHERE status = 'refunded') AS refunded,
       COUNT(*)    FILTER (WHERE status = 'pending')  AS pending,
       SUM(amount) FILTER (WHERE status = 'paid')     AS paid_amount
FROM orders
GROUP BY created_at::date ORDER BY day;

    day     | paid | refunded | pending | paid_amount
------------+------+----------+---------+-------------
 2026-03-01 |    1 |        1 |       0 |         120
 2026-03-03 |    1 |        0 |       0 |         200
 2026-03-04 |    1 |        0 |       1 |          50
(3 rows)

-- portable (MySQL, SQL Server, everything):
SUM(CASE WHEN status = 'paid' THEN 1 ELSE 0 END)      AS paid,
SUM(CASE WHEN status = 'paid' THEN amount END)        AS paid_amount`,
json: `CREATE TABLE events (id int PRIMARY KEY, payload jsonb NOT NULL);
-- 1: {"type":"checkout","user":{"id":7,"plan":"pro"},"items":[{"sku":"A","qty":2},{"sku":"B","qty":1}]}
-- 2: {"type":"login","user":{"id":8,"plan":"free"}}
-- 3: {"type":"checkout","user":{"id":8,"plan":"free"},"items":[{"sku":"A","qty":5}]}

SELECT id,
       payload -&gt;&gt; 'type'           AS type,       -- -&gt;&gt; returns text
       payload -&gt; 'user'            AS user_obj,   -- -&gt;  returns jsonb
       payload -&gt; 'user' -&gt;&gt; 'plan' AS plan
FROM events ORDER BY id;

 id |   type   |         user_obj          | plan
----+----------+---------------------------+------
  1 | checkout | {"id": 7, "plan": "pro"}  | pro
  2 | login    | {"id": 8, "plan": "free"} | free
  3 | checkout | {"id": 8, "plan": "free"} | free
(3 rows)

-- one row per array element
SELECT e.id, item -&gt;&gt; 'sku' AS sku, (item -&gt;&gt; 'qty')::int AS qty
FROM events e
CROSS JOIN LATERAL jsonb_array_elements(e.payload -&gt; 'items') AS item
ORDER BY e.id;

 id | sku | qty
----+-----+-----
  1 | A   |   2
  1 | B   |   1
  3 | A   |   5
(3 rows)            -- event 2 has no "items" → produces no rows

-- SQL/JSON path: skus with qty &gt; 1
SELECT id, jsonb_path_query(payload, '$.items[*] ? (@.qty &gt; 1).sku') AS sku FROM events;

 id | sku
----+-----
  1 | "A"
  3 | "A"
(2 rows)

-- filter + index: containment is GIN-indexable, -&gt;&gt; = 'x' is not (without an expression index)
CREATE INDEX ON events USING gin (payload jsonb_path_ops);
SELECT count(*) FROM events WHERE payload @&gt; '{"type": "checkout"}';    -- 2`,
lateral: `-- latest 2 orders per customer; LATERAL lets the subquery see c.id
SELECT c.name, o.id, o.amount
FROM customers c
LEFT JOIN LATERAL (
  SELECT id, amount FROM orders
  WHERE customer_id = c.id
  ORDER BY created_at DESC
  LIMIT 2
) o ON true
ORDER BY c.name, o.id DESC;

 name |  id  | amount
------+------+--------
 Avi  |    5 |     40
 Avi  |    3 |    200
 Dana |    4 |     50
 Dana |    2 |     80
 Noa  | NULL |   NULL       -- LEFT JOIN … ON true keeps customers with no orders
(5 rows)`,
buckets: `-- revenue per day, INCLUDING days with no orders (charts need the zeros)
SELECT d::date AS day,
       COUNT(o.id)                AS orders,
       COALESCE(SUM(o.amount), 0) AS revenue
FROM generate_series(DATE '2026-03-01', DATE '2026-03-05', interval '1 day') AS d
LEFT JOIN orders o
       ON o.created_at &gt;= d AND o.created_at &lt; d + interval '1 day'   -- range: index-friendly
GROUP BY d ORDER BY d;

    day     | orders | revenue
------------+--------+---------
 2026-03-01 |      2 |     200
 2026-03-02 |      0 |       0      -- without generate_series this row doesn't exist
 2026-03-03 |      1 |     200
 2026-03-04 |      2 |      90
 2026-03-05 |      0 |       0
(5 rows)

date_trunc('hour', ts)                         -- 2026-03-04 22:15:00 → 2026-03-04 22:00:00
date_trunc('week', ts)                         -- Monday 00:00 of that ISO week
date_bin('15 minutes', ts, TIMESTAMP '2000-01-01')   -- any bucket size (Postgres 14+)
date_trunc('day', ts, 'Asia/Jerusalem')        -- timestamptz: bucket in local time (Postgres 12+)`,
anti: `-- ❌ function on an indexed column: the index on created_at can't be used
EXPLAIN SELECT * FROM orders WHERE created_at::date = '2026-03-01';
 Seq Scan on orders  (cost=0.00..21846.00 rows=5000 width=52)
   Filter: ((created_at)::date = '2026-03-01'::date)

-- ✅ sargable: leave the column bare, move the math to the constant side
EXPLAIN SELECT * FROM orders
WHERE created_at &gt;= '2026-03-01' AND created_at &lt; '2026-03-02';
 Index Scan using orders_created_at_idx on orders  (cost=0.43..112.70 rows=2702 width=52)
   Index Cond: ((created_at &gt;= '2026-03-01 00:00:00') AND (created_at &lt; '2026-03-02 00:00:00'))

-- ❌ implicit cast: driver binds the parameter as numeric, column is bigint
EXPLAIN SELECT * FROM orders WHERE customer_id = 42::numeric;
 Seq Scan on orders
   Filter: ((customer_id)::numeric = '42'::numeric)    -- the COLUMN got cast

-- ❌ deep OFFSET: reads and throws away 100,000 rows to return 20
SELECT * FROM orders ORDER BY created_at DESC, id DESC LIMIT 20 OFFSET 100000;
-- ✅ keyset: continue from the last row of the previous page
SELECT * FROM orders
WHERE (created_at, id) &lt; ('2026-03-04 08:30:00', 4)
ORDER BY created_at DESC, id DESC LIMIT 20;`,
rewrite: `-- ❌ correlated subquery per row: runs once for every customer
SELECT c.name,
       (SELECT SUM(amount) FROM orders o WHERE o.customer_id = c.id) AS revenue
FROM customers c;

-- ✅ aggregate once, then join (one hash join instead of N lookups)
SELECT c.name, COALESCE(r.revenue, 0) AS revenue
FROM customers c
LEFT JOIN (SELECT customer_id, SUM(amount) AS revenue
           FROM orders GROUP BY customer_id) r ON r.customer_id = c.id;

-- CTE materialization (Postgres 12+): inlined by default if referenced once
WITH big AS MATERIALIZED (SELECT …)        -- compute once, reuse (old pre-12 behavior)
WITH big AS NOT MATERIALIZED (SELECT …)    -- let outer WHERE push down into it`
};

INFRA.lessons.push({
  id: "sql-ctes-advanced",
  track: "data",
  order: 72,
  icon: "🧬",
  level: 3,
  minutes: 20,
  title: { en: "CTEs, Recursion & Advanced SQL", he: "CTE, רקורסיה ו-SQL מתקדם" },
  tldr: {
    en: "Use WITH to write queries as named steps, WITH RECURSIVE to walk trees, graphs and calendars, and a few patterns (gaps & islands, FILTER pivots, LATERAL top-N, jsonb, generate_series zero-fill) that replace pages of app code — while keeping indexed columns bare so the planner can still use your indexes.",
    he: "משתמשים ב-WITH כדי לכתוב queries כשלבים עם שם, ב-WITH RECURSIVE כדי לטייל על עצים, גרפים ולוחות שנה, ובכמה דפוסים (gaps & islands, pivot עם FILTER, top-N עם LATERAL, jsonb, מילוי אפסים עם generate_series) שמחליפים עמודים של קוד באפליקציה — ושומרים על עמודות מאונדקסות 'נקיות' כדי שה-planner עדיין יוכל להשתמש באינדקסים."
  },
  intro: {
    en: `<p>The product manager opens the new dashboard and asks why there were no bad days in March. The revenue line goes smoothly from Sunday to Tuesday, although on Monday the payment page was down and nobody bought anything. The query is correct: it groups the orders by day. Monday has no orders, so there's no group, so there's no point on the chart.</p>
<p>This is the kind of thing that SQL can solve in a few lines, and that people often write a page of application code for. The same goes for "everyone who works under Rina, at any level", for "the longest login streak", and for the fields inside a JSON column.</p>
<p>This lesson starts with a way to write long queries that stay readable, and adds one pattern at a time. We'll fix the chart, and end with why some correct queries are slow and how to rewrite them.</p>`,
    he: `<p>מנהל המוצר פותח את ה-dashboard החדש ושואל איך זה שלא היו ימים רעים במרץ. קו ההכנסות עובר חלק מיום ראשון ליום שלישי, למרות שביום שני דף התשלום היה למטה ואף אחד לא קנה כלום. השאילתה נכונה: היא מקבצת את ההזמנות לפי יום. ביום שני אין הזמנות, ולכן אין קבוצה, ולכן אין נקודה בגרף.</p>
<p>זה סוג הדברים ש-SQL פותר בכמה שורות, והרבה פעמים כותבים בשבילו עמוד של קוד באפליקציה. כך גם "כל מי שעובד תחת רינה, בכל רמה", "רצף ה-logins הארוך ביותר", והשדות שבתוך עמודת JSON.</p>
<p>השיעור מתחיל בדרך לכתוב שאילתות ארוכות שנשארות קריאות, ומוסיף תבנית אחת בכל פעם. נתקן את הגרף, ונסיים בשאלה למה יש שאילתות נכונות שהן איטיות, ואיך משכתבים אותן.</p>`
  },
  analogy: {
    en: "A CTE is a recipe written as steps: 'make the dough, make the sauce, assemble' instead of one paragraph-long sentence. A recursive CTE is a family-tree hunt: start with grandma (the anchor), then repeatedly ask 'who are the children of the people I found last round?' until a round finds nobody new.",
    he: "CTE זה מתכון שכתוב בשלבים: 'מכינים בצק, מכינים רוטב, מרכיבים' במקום משפט אחד באורך פסקה. CTE רקורסיבי זה חיפוש בעץ משפחה: מתחילים מסבתא (ה-anchor), ושוב ושוב שואלים 'מי הילדים של האנשים שמצאתי בסיבוב הקודם?' עד שסיבוב לא מוצא אף אחד חדש."
  },
  sections: [
    {
      h: { en: "WITH: a long query as named steps", he: "WITH: שאילתה ארוכה כשלבים עם שם" },
      body: {
        en: `<p>A query with a subquery inside a subquery is read from the inside out. A <strong>CTE</strong> (Common Table Expression) takes each part out and gives it a name, so you read from top to bottom. You can use a step more than once, and check each step on its own by running <code>SELECT * FROM paid</code>. This is the data for most of the lesson. Notice that March 2 is missing:</p>
<pre>${C.data}</pre>
<p>Here is revenue per customer in two steps, first the sums and then the names. Read the names of the steps before the code inside them:</p>
<pre>${C.cte}</pre>
<p>Noa has no orders at all, and still appears with 0, thanks to the LEFT JOIN in the second step.</p>
<p>You may have heard that CTEs are slow. That was true: before Postgres 12 every CTE was calculated in full and stored (an <em>optimization fence</em>), and a filter from outside couldn't get in. Since version 12, a CTE that isn't recursive, has no side effects and is used once becomes part of the main query, and is optimized together with it. What really is slow is a different habit, the first query here:</p>
<pre>${C.rewrite}</pre>
<p>The first query runs a separate calculation for every customer, and the second calculates once and joins. At the bottom are the two words that let you decide for yourself: <code>MATERIALIZED</code> to calculate once and keep the result, and <code>NOT MATERIALIZED</code> to let filters in.</p>
<blockquote>💡 Real world: a CTE can also write. <code>WITH moved AS (DELETE FROM queue WHERE … RETURNING *) INSERT INTO archive SELECT * FROM moved;</code> moves rows in one atomic statement, and many jobs that archive old rows are built on it.</blockquote>
<p>Each step here used the steps before it. What if a step could use itself?</p>`,
        he: `<p>שאילתה עם subquery בתוך subquery קוראים מבפנים החוצה. <strong>CTE</strong> (קיצור של Common Table Expression) מוציא כל חלק החוצה ונותן לו שם, ואז קוראים מלמעלה למטה. אפשר להשתמש בשלב יותר מפעם אחת, ולבדוק כל שלב לבד בעזרת <code>SELECT * FROM paid</code>. זה הדאטה לרוב השיעור. שים לב שאין בו הזמנות ב-2 במרץ:</p>
<pre>${C.data}</pre>
<p>הנה הכנסות לכל לקוח בשני שלבים, קודם הסכומים ואז השמות. קרא את שמות השלבים לפני הקוד שבתוכם:</p>
<pre>${C.cte}</pre>
<p>לנועה אין הזמנות בכלל, ובכל זאת היא מופיעה עם 0, בזכות ה-LEFT JOIN בשלב השני.</p>
<p>אולי שמעת ש-CTEs הם איטיים. זה היה נכון: לפני Postgres 12 כל CTE חושב במלואו ונשמר (<em>optimization fence</em>), ותנאי מבחוץ לא יכול היה להיכנס פנימה. החל מגרסה 12, CTE שאינו רקורסיבי, שאין לו side effects ושמשתמשים בו פעם אחת, הופך לחלק מהשאילתה הראשית ועובר אופטימיזציה יחד איתה. מה שבאמת איטי הוא הרגל אחר, השאילתה הראשונה כאן:</p>
<pre>${C.rewrite}</pre>
<p>השאילתה הראשונה מריצה חישוב נפרד לכל לקוח, והשנייה מחשבת פעם אחת ועושה join. בתחתית יש שני ביטויים שנותנים לך להחליט בעצמך: <code>MATERIALIZED</code> כדי לחשב פעם אחת ולשמור את התוצאה, ו-<code>NOT MATERIALIZED</code> כדי לתת לתנאים להיכנס.</p>
<blockquote>💡 מהשטח: CTE יכול גם לכתוב. <code>WITH moved AS (DELETE FROM queue WHERE … RETURNING *) INSERT INTO archive SELECT * FROM moved;</code> מעביר שורות בפקודה אטומית אחת, והרבה jobs שמעבירים שורות ישנות לארכיון בנויים על זה.</blockquote>
<p>כל שלב כאן השתמש בשלבים שלפניו. מה אם שלב היה יכול להשתמש בעצמו?</p>`
      }
    },
    {
      h: { en: "Recursive CTEs: trees, graphs and calendars", he: "CTE רקורסיבי: עצים, גרפים ולוחות שנה" },
      body: {
        en: `<p>"Everyone under Rina, at any level" can't be answered with a fixed number of joins, because you don't know how many levels there are. A <strong>recursive CTE</strong> answers it in three parts: an <strong>anchor</strong> query that says where to start, <code>UNION ALL</code>, and a <strong>recursive</strong> query that joins the table to the CTE itself. The database runs the anchor, then runs the recursive part on the rows of the previous round, again and again, and stops when a round finds nothing.</p>
<p>Follow the <code>depth</code> column in the result, which shows in which round each person was found:</p>
<pre>${C.org}</pre>
<p>The <code>::text</code> in the anchor looks like decoration, but the query fails without it. The anchor sets the types of the columns, and a <code>name</code> of varchar(50) can't hold a path that keeps growing. Postgres says <em>"recursive query column 5 has type character varying(50) in non-recursive term but type character varying overall"</em>.</p>
<p>A tree has one path to each node. In a graph, such as service dependencies, inherited IAM roles or packages, you can reach the same node in several ways. Here look at <code>db</code>, which web needs both through api and through auth:</p>
<pre>${C.deps}</pre>
<p><code>UNION</code> instead of <code>UNION ALL</code> drops identical rows, and the <code>MIN</code> at the end keeps the shortest way. A graph may also contain a cycle, and then the hops keep growing and no two rows are identical. For that, Postgres 14 added the <code>CYCLE</code> clause at the bottom.</p>
<p>The same mechanism also counts. Without <code>generate_series</code>, as in MySQL or SQLite, a recursive CTE builds a calendar. Only the step of one day is written differently in each:</p>
<pre>${C.series}</pre>
<blockquote>⚠️ Production tip: on data with a cycle (an employee who is the manager of their own manager), a recursive CTE runs until it fills <code>work_mem</code> and then the temp disk. Always add a depth limit (<code>WHERE depth &lt; 20</code>) or the <code>CYCLE</code> clause of Postgres 14. MySQL stops at <code>cte_max_recursion_depth</code> (1000), and SQL Server at <code>MAXRECURSION</code> (100). MySQL writes <code>WITH RECURSIVE</code>, SQL Server just <code>WITH</code>.</blockquote>
<p>The next question also goes from row to row, and needs no recursion: how long was the longest streak?</p>`,
        he: `<p>על "כל מי שתחת רינה, בכל רמה" אי אפשר לענות עם מספר קבוע של joins, כי לא יודעים כמה רמות יש. <strong>CTE רקורסיבי</strong> עונה על זה בשלושה חלקים: שאילתת <strong>anchor</strong> שאומרת מאיפה מתחילים, <code>UNION ALL</code>, ושאילתה <strong>רקורסיבית</strong> שמחברת את הטבלה ל-CTE עצמו. ה-database מריץ את ה-anchor, ואז מריץ את החלק הרקורסיבי על השורות של הסיבוב הקודם, שוב ושוב, ועוצר כשסיבוב לא מוצא כלום.</p>
<p>עקוב אחרי העמודה <code>depth</code> בתוצאה, שמראה באיזה סיבוב נמצא כל אדם:</p>
<pre>${C.org}</pre>
<p>ה-<code>::text</code> שב-anchor נראה כמו קישוט, אבל בלעדיו השאילתה נכשלת. ה-anchor קובע את ה-types של העמודות, ו-<code>name</code> מסוג <code>varchar(50)</code> לא יכול להחזיק path שהולך וגדל. ההודעה של Postgres היא <em>"recursive query column 5 has type character varying(50) in non-recursive term but type character varying overall"</em>.</p>
<p>בעץ יש דרך אחת לכל node. בגרף, כמו תלויות בין שירותים, תורשה של IAM roles או חבילות, אפשר להגיע לאותו node בכמה דרכים. כאן הסתכל על <code>db</code>, ש-web צריך גם דרך api וגם דרך auth:</p>
<pre>${C.deps}</pre>
<p><code>UNION</code> במקום <code>UNION ALL</code> מוריד שורות זהות, וה-<code>MIN</code> שבסוף משאיר את הדרך הקצרה ביותר. בגרף יכול להיות גם מעגל, ואז מספר הקפיצות ממשיך לגדול ואין שתי שורות זהות. בשביל זה הוסיפו ב-Postgres 14 את ה-<code>CYCLE</code> שמופיע בתחתית.</p>
<p>אותו מנגנון יודע גם לספור. כשאין <code>generate_series</code>, כמו ב-MySQL או ב-SQLite, בונים לוח שנה עם CTE רקורסיבי. רק הצעד של יום אחד נכתב אחרת בכל אחד:</p>
<pre>${C.series}</pre>
<blockquote>⚠️ טיפ מפרודקשן: על דאטה עם מעגל (עובד שהוא המנהל של המנהל שלו), CTE רקורסיבי רץ עד שהוא ממלא את <code>work_mem</code> ואחריו את ה-temp disk. תמיד הוסף הגבלת עומק (<code>WHERE depth &lt; 20</code>) או את ה-<code>CYCLE</code> של Postgres 14. ב-MySQL העצירה היא ב-<code>cte_max_recursion_depth</code> (1000), וב-SQL Server היא ב-<code>MAXRECURSION</code> (100). ב-MySQL כותבים <code>WITH RECURSIVE</code>, וב-SQL Server רק <code>WITH</code>.</blockquote>
<p>גם השאלה הבאה הולכת משורה לשורה, ולא צריכה רקורסיה: כמה ארוך היה הרצף הארוך ביותר?</p>`
      }
    },
    {
      h: { en: "Streaks and pivots: gaps & islands, FILTER", he: "רצפים ו-pivots: gaps & islands, FILTER" },
      body: {
        en: `<p>Login streaks, periods of uptime, health checks that failed one after the other, ranges of free IDs: all of them look for runs of consecutive values. The name for this is <strong>gaps and islands</strong>, and it's solved with a small trick. Number the rows, and subtract the number from the value. Inside a run both grow by one, so the difference stays the same. After a gap it changes.</p>
<p>Watch the <code>grp</code> column, and what happens to it after March 3:</p>
<pre>${C.islands}</pre>
<p>The value of <code>grp</code> has no meaning as a date. It only says "the same island", and that's enough to group by. When the next value isn't exactly +1, for example timestamps with a tolerance of 30 minutes, use LAG with a running SUM, from <a href="#/lesson/sql-window-functions">the window functions lesson</a>.</p>
<p>The second pattern changes the shape of the result. A <strong>pivot</strong> turns values of rows into columns, so that each status gets its own. Postgres and SQLite have the standard <code>FILTER</code> clause, which gives each aggregate its own condition. The version at the bottom works everywhere:</p>
<pre>${C.pivot}</pre>
<p>One pass over the table gave four different counts and sums. If you look closely, March 2 is missing here too, and we'll take care of that soon.</p>
<blockquote>💡 Real world: SQL has to know the columns before it runs. So a "dynamic pivot", with a column for whatever statuses exist, needs generated SQL (or <code>crosstab()</code> from the tablefunc extension). It's usually better to return rows, and let the BI tool do the pivot.</blockquote>
<p>So far each value had its own column. What if half of the data is inside one JSON field?</p>`,
        he: `<p>רצפי logins, תקופות של uptime, health checks שנכשלו בזה אחר זה, טווחים של IDs פנויים: בכולם מחפשים רצפים של ערכים עוקבים. לזה קוראים <strong>gaps and islands</strong>, ופותרים את זה בטריק קטן. ממספרים את השורות, ומחסרים את המספר מהערך. בתוך רצף שניהם גדלים באחד, ולכן ההפרש נשאר זהה. אחרי פער הוא משתנה.</p>
<p>הסתכל על העמודה <code>grp</code>, ועל מה שקורה לה אחרי 3 במרץ:</p>
<pre>${C.islands}</pre>
<p>לערך של <code>grp</code> אין משמעות כתאריך. הוא רק אומר "אותו אי", וזה מספיק כדי לקבץ לפיו. כשהערך הבא הוא לא בדיוק +1, למשל timestamps עם סובלנות של 30 דקות, משתמשים ב-LAG עם SUM מצטבר, מהשיעור <a href="#/lesson/sql-window-functions">על window functions</a>.</p>
<p>התבנית השנייה משנה את צורת התוצאה. <strong>Pivot</strong> הופך ערכים של שורות לעמודות, כך שלכל status יש עמודה. ב-Postgres וב-SQLite יש את <code>FILTER</code> התקני, שנותן לכל אגרגציה תנאי משלה. הגרסה שבתחתית עובדת בכל מקום:</p>
<pre>${C.pivot}</pre>
<p>מעבר אחד על הטבלה נתן ארבע ספירות וסכומים שונים. אם תסתכל טוב, גם כאן חסר 2 במרץ, ועוד מעט נטפל בזה.</p>
<blockquote>💡 מהשטח: SQL חייב להכיר את העמודות לפני שהוא רץ. לכן "pivot דינמי", עם עמודה לכל status שקיים, דורש SQL שנוצר בקוד (או <code>crosstab()</code> מה-extension שנקרא tablefunc). בדרך כלל עדיף להחזיר שורות, ולתת לכלי ה-BI לעשות את ה-pivot.</blockquote>
<p>עד כאן לכל ערך הייתה עמודה. מה אם חצי מהדאטה נמצא בתוך שדה JSON אחד?</p>`
      }
    },
    {
      h: { en: "JSON in a column, and LATERAL: run this for each row", he: "JSON בעמודה, ו-LATERAL: תריץ את זה לכל שורה" },
      body: {
        en: `<p>Postgres has two JSON types. Use <code>jsonb</code>, which is binary and can be indexed, and not <code>json</code>, which keeps the text as it was, with its spaces and duplicate keys. Five operators cover daily work: <code>-&gt;</code> returns jsonb, <code>-&gt;&gt;</code> returns text, <code>#&gt;&gt; '{user,plan}'</code> follows a path, <code>@&gt;</code> checks whether the document contains another, and <code>?</code> checks whether a key exists.</p>
<p>The block below reads fields, turns an array into rows, searches with a path, and ends with an index. In the first result, compare the two middle columns:</p>
<pre>${C.json}</pre>
<p>The first arrow gave a piece of JSON, and the double arrow gave a simple string. A string is also a trap: <code>payload-&gt;&gt;'qty' &gt; 10</code> compares text, where '9' is greater than '10'. Convert first: <code>(payload-&gt;&gt;'qty')::int &gt; 10</code>. MySQL has the same arrows with a path (<code>payload-&gt;&gt;'$.type'</code>), and SQL Server uses <code>JSON_VALUE(payload, '$.type')</code> and <code>OPENJSON</code>.</p>
<p>One word in that block hasn't been explained: <strong>LATERAL</strong>. Normally a subquery in FROM can't see the other tables. With LATERAL it can use columns of the tables to its left, so it works as "for each row, run this". That's how we opened the array of each event. It's also the fastest way to get the top N per group, when there's a suitable index:</p>
<pre>${C.lateral}</pre>
<p>For each customer the database goes to the index, takes two rows and stops. It doesn't have to number all the orders first. The <code>LEFT JOIN … ON true</code> keeps Noa, who has none.</p>
<blockquote>⚠️ Production tip: jsonb is good for attributes that only some rows have and that you rarely filter by. If a JSON field appears in every query, make it a real column (<code>ALTER TABLE … ADD COLUMN plan text GENERATED ALWAYS AS (payload-&gt;'user'-&gt;&gt;'plan') STORED</code>). You get types, a B-tree index and statistics. The planner has no statistics about what's inside jsonb, so it guesses.</blockquote>
<p>LEFT JOIN has just saved a customer with no orders. The same idea will save a day with no orders.</p>`,
        he: `<p>ב-Postgres יש שני types ל-JSON. השתמש ב-<code>jsonb</code>, שהוא בינארי ואפשר לבנות עליו index, ולא ב-<code>json</code>, ששומר את הטקסט כמו שהיה, עם הרווחים ועם keys כפולים. חמישה אופרטורים מכסים את היום-יום: <code>-&gt;</code> מחזיר jsonb, <code>-&gt;&gt;</code> מחזיר טקסט, <code>#&gt;&gt; '{user,plan}'</code> הולך לפי path, <code>@&gt;</code> בודק אם המסמך מכיל מסמך אחר, ו-<code>?</code> בודק אם key קיים.</p>
<p>הבלוק הבא קורא שדות, הופך מערך לשורות, מחפש עם path, ומסתיים ב-index. בתוצאה הראשונה, השווה את שתי העמודות האמצעיות:</p>
<pre>${C.json}</pre>
<p>החץ הרגיל נתן חתיכת JSON, והחץ הכפול נתן מחרוזת פשוטה. מחרוזת היא גם מלכודת: <code>payload-&gt;&gt;'qty' &gt; 10</code> משווה טקסט, ושם '9' גדול מ-'10'. המר קודם: <code>(payload-&gt;&gt;'qty')::int &gt; 10</code>. ב-MySQL יש אותם חצים עם path (<code>payload-&gt;&gt;'$.type'</code>), וב-SQL Server משתמשים ב-<code>JSON_VALUE(payload, '$.type')</code> וב-<code>OPENJSON</code>.</p>
<p>מילה אחת בבלוק הזה עוד לא הוסברה: <strong>LATERAL</strong>. בדרך כלל subquery ב-FROM לא רואה את הטבלאות האחרות. עם LATERAL הוא יכול להשתמש בעמודות של הטבלאות שלפניו, ולכן הוא עובד כמו "לכל שורה, תריץ את זה". ככה פתחנו את המערך של כל event. זאת גם הדרך המהירה ביותר לקבל top-N לכל קבוצה, כשיש index מתאים:</p>
<pre>${C.lateral}</pre>
<p>לכל לקוח ה-database הולך ל-index, לוקח שתי שורות ועוצר. הוא לא צריך קודם למספר את כל ההזמנות. ה-<code>LEFT JOIN … ON true</code> שומר על נועה, שאין לה אף אחת.</p>
<blockquote>⚠️ טיפ מפרודקשן: jsonb טוב למאפיינים שקיימים רק בחלק מהשורות ושכמעט לא מסננים לפיהם. אם שדה JSON מופיע בכל שאילתה, הפוך אותו לעמודה אמיתית (<code>ALTER TABLE … ADD COLUMN plan text GENERATED ALWAYS AS (payload-&gt;'user'-&gt;&gt;'plan') STORED</code>). תקבל types, B-tree index וסטטיסטיקות. ל-planner אין סטטיסטיקות על מה שבתוך jsonb, ולכן הוא מנחש.</blockquote>
<p>LEFT JOIN הציל עכשיו לקוח בלי הזמנות. אותו רעיון יציל יום בלי הזמנות.</p>`
      }
    },
    {
      h: { en: "The chart that skipped a bad day", he: "הגרף שדילג על יום רע" },
      body: {
        en: `<p>Every dashboard asks "per hour", "per day" or "per week", and <code>GROUP BY date_trunc('day', created_at)</code> answers it, but only for days that have data. A day with no orders has no row. The chart draws a straight line over the hole, and LAG compares to the wrong day. The solution is to turn the question around: first create all the days, and then attach the orders to them with a LEFT JOIN.</p>
<p>Look at March 2, which has been missing since the beginning of the lesson:</p>
<pre>${C.buckets}</pre>
<p>It's here, with 0 orders and 0 revenue. <code>generate_series</code> made the days, the LEFT JOIN kept them, <code>COUNT(o.id)</code> gave 0 because it skips NULLs, and <code>COALESCE</code> turned an empty sum into 0. Below the result are functions for other bucket sizes.</p>
<p>Two details matter in production. The first is the condition: we joined on a half-open range (<code>&gt;= d AND &lt; d + 1 day</code>) and not on <code>created_at::date = d</code>, so that an index on <code>created_at</code> can be used. The second is the time zone. "Yesterday" for a business in Israel is in <code>Asia/Jerusalem</code>, and if you bucket a <code>timestamptz</code> by UTC, 2–3 hours of orders fall into the wrong day.</p>
<blockquote>💡 Real world: for very big time-series tables, summarize in advance by the hour, in a materialized view that's refreshed every few minutes or in TimescaleDB continuous aggregates, and let the dashboards read the summary and not the raw events.</blockquote>
<p>Why does it matter so much to an index how a condition is written?</p>`,
        he: `<p>כל dashboard שואל "לפי שעה", "לפי יום" או "לפי שבוע", ו-<code>GROUP BY date_trunc('day', created_at)</code> עונה על זה, אבל רק לימים שיש בהם דאטה. ליום בלי הזמנות אין שורה. הגרף מותח קו ישר מעל החור, ו-LAG משווה ליום הלא נכון. הפתרון הוא להפוך את השאלה: קודם יוצרים את כל הימים, ואז מצמידים אליהם את ההזמנות עם LEFT JOIN.</p>
<p>הסתכל על 2 במרץ, שחסר מתחילת השיעור:</p>
<pre>${C.buckets}</pre>
<p>הוא כאן, עם 0 הזמנות ו-0 הכנסות. <code>generate_series</code> יצר את הימים, ה-LEFT JOIN שמר אותם, <code>COUNT(o.id)</code> נתן 0 כי הוא מדלג על NULL, ו-<code>COALESCE</code> הפך סכום ריק ל-0. מתחת לתוצאה יש פונקציות לדליים בגדלים אחרים.</p>
<p>שני פרטים חשובים בפרודקשן. הראשון הוא התנאי: חיברנו לפי טווח חצי פתוח (<code>&gt;= d AND &lt; d + 1 day</code>) ולא לפי <code>created_at::date = d</code>, כדי שאפשר יהיה להשתמש ב-index על <code>created_at</code>. השני הוא אזור הזמן. "אתמול" של עסק בישראל הוא לפי <code>Asia/Jerusalem</code>, ואם מחלקים <code>timestamptz</code> לפי UTC, שעתיים עד שלוש של הזמנות נופלות ביום הלא נכון.</p>
<blockquote>💡 מהשטח: בטבלאות time-series גדולות מאוד, סכם מראש לפי שעה, ב-materialized view שמתרענן כל כמה דקות או ב-continuous aggregates של TimescaleDB, ותן ל-dashboards לקרוא את הסיכום ולא את ה-events הגולמיים.</blockquote>
<p>למה ל-index כל כך משנה איך כתוב התנאי?</p>`
      }
    },
    {
      h: { en: "Correct and slow: rewrites that let the index work", he: "נכון ואיטי: שכתובים שנותנים ל-index לעבוד" },
      body: {
        en: `<p>An index on <code>created_at</code> is a sorted list of the values of <code>created_at</code>. If you search by a function of the column, the list isn't sorted by that, and the database reads the whole table. A condition is called <strong>sargable</strong> (Search ARGument ABLE) when the column stands alone on one side of the comparison.</p>
<p>Below are three bad patterns, two of them with their good versions. Look for the word "Seq Scan", and for which side was changed:</p>
<pre>${C.anti}</pre>
<p>The first pair asks for the same day. Written as a range, it becomes an Index Scan. Besides a date cast, the same thing happens with <code>lower(email) = …</code> and <code>amount * 1.17 &gt; …</code>. Move the calculation to the constant, or build an index on the expression itself: <code>CREATE INDEX ON users (lower(email))</code>.</p>
<p>In the second case nobody wrote a function. A bigint column was compared to a numeric parameter, which is common with an ORM and BigDecimal, and the database converted the <em>column</em>. In MySQL it happens when a phone in a VARCHAR column is compared to a number (<code>WHERE phone = 0501234567</code>), and leading zeros are lost as well. Make the type of the parameter match the column.</p>
<p>The third is <strong>deep OFFSET</strong>. OFFSET doesn't skip rows, it reads them and throws them away: page 5,000 reads 100,000 rows to show 20. Keyset pagination remembers the last row of the previous page and continues from it, and needs a unique sort key.</p>
<p>Two more habits don't show in the plan at first. <code>SELECT *</code> brings large columns (TOAST) over the network, prevents an index-only scan, and breaks code when columns are added or change order (in Postgres, a view defined with * freezes the list at creation). Write the names. Also watch for a correlated subquery in SELECT, <code>NOT IN</code> with NULLs, <code>OR</code> between different columns (<code>UNION ALL</code> of two queries that use an index is often better), and a <code>DISTINCT</code> that hides a fan-out.</p>
<blockquote>⚠️ Production tip: check every rewrite with <code>EXPLAIN (ANALYZE, BUFFERS)</code> on data of production size. On a dev table with 1,000 rows every plan is a Seq Scan, and every query is fast.</blockquote>
<p>The dashboard can now go back to the product manager, with a drop to zero on the day the payment page was down. That's what a chart is for.</p>
<p>What to take with you: name your steps with WITH, create the calendar before you attach the data, and leave the indexed column alone in the condition. To learn how to read the plans that appeared here, continue with <a href="#/lesson/db-query-debugging">debugging slow queries</a>. To choose the right index for them, read <a href="#/lesson/db-index-kinds">the kinds of indexes</a>.</p>`,
        he: `<p>index על <code>created_at</code> הוא רשימה ממוינת של הערכים של <code>created_at</code>. אם מחפשים לפי פונקציה של העמודה, הרשימה לא ממוינת לפיה, וה-database קורא את כל הטבלה. תנאי נקרא <strong>sargable</strong> (קיצור של Search ARGument ABLE) כשהעמודה עומדת לבדה בצד אחד של ההשוואה.</p>
<p>לפניך שלוש תבניות גרועות, שתיים מהן עם הגרסה הטובה שלהן. חפש את המילים "Seq Scan", ובדוק איזה צד השתנה:</p>
<pre>${C.anti}</pre>
<p>הזוג הראשון מבקש את אותו יום. כשכותבים אותו כטווח, הוא הופך ל-Index Scan. חוץ מהמרה לתאריך, אותו דבר קורה עם <code>lower(email) = …</code> ועם <code>amount * 1.17 &gt; …</code>. העבר את החישוב לצד של הקבוע, או בנה index על הביטוי עצמו: <code>CREATE INDEX ON users (lower(email))</code>.</p>
<p>במקרה השני אף אחד לא כתב פונקציה. עמודת bigint הושוותה לפרמטר מסוג numeric, וזה נפוץ עם ORM ו-BigDecimal, וה-database המיר את ה<em>עמודה</em>. ב-MySQL זה קורה כשטלפון בעמודת VARCHAR מושווה למספר (<code>WHERE phone = 0501234567</code>), ואז גם האפסים המובילים נעלמים. התאם את ה-type של הפרמטר לעמודה.</p>
<p>השלישי הוא <strong>OFFSET עמוק</strong>. OFFSET לא מדלג על שורות, הוא קורא אותן וזורק: דף 5,000 קורא 100,000 שורות כדי להציג 20. עם keyset pagination זוכרים את השורה האחרונה של הדף הקודם וממשיכים ממנה, וצריך sort key ייחודי.</p>
<p>יש עוד שני הרגלים שלא רואים מיד ב-plan. <code>SELECT *</code> מביא עמודות גדולות (TOAST) דרך הרשת, מונע index-only scan, ושובר קוד כשעמודות נוספות או משנות סדר (ב-Postgres, view שמוגדר עם <code>*</code> מקפיא את הרשימה ברגע היצירה). כתוב את השמות. היזהר גם מ-correlated subquery ב-SELECT, מ-<code>NOT IN</code> עם NULL, מ-<code>OR</code> בין עמודות שונות (הרבה פעמים עדיף <code>UNION ALL</code> של שתי שאילתות שמשתמשות ב-index), ומ-<code>DISTINCT</code> שמסתיר fan-out.</p>
<blockquote>⚠️ טיפ מפרודקשן: בדוק כל שכתוב עם <code>EXPLAIN (ANALYZE, BUFFERS)</code> על דאטה בגודל של פרודקשן. בטבלת dev עם 1,000 שורות כל plan הוא Seq Scan, וכל שאילתה מהירה.</blockquote>
<p>ה-dashboard יכול לחזור למנהל המוצר, עם נפילה לאפס ביום שבו דף התשלום היה למטה. בשביל זה יש גרף.</p>
<p>מה לקחת איתך: תן שמות לשלבים עם WITH, צור את לוח השנה לפני שאתה מצמיד את הדאטה, והשאר את העמודה עם ה-index לבדה בתנאי. כדי ללמוד לקרוא את ה-plans שהופיעו כאן, המשך לשיעור על <a href="#/lesson/db-query-debugging">דיבאג של queries איטיים</a>. כדי לבחור להם את ה-index הנכון, קרא על <a href="#/lesson/db-index-kinds">סוגי indexes</a>.</p>`
      }
    }
  ],
  handsOn: [
    { cmd: "WITH RECURSIVE n AS (SELECT 1 AS i UNION ALL SELECT i + 1 FROM n WHERE i < 10) SELECT i, i * i AS square FROM n;", what: { en: "The smallest recursive CTE: a numbers table. Remove the WHERE and watch it never end (Ctrl+C).", he: "ה-CTE הרקורסיבי הכי קטן: טבלת מספרים. תוריד את ה-WHERE ותראה שהוא לא נגמר (Ctrl+C)." } },
    { cmd: "SELECT d::date, extract(isodow FROM d) AS dow FROM generate_series(now() - interval '6 days', now(), interval '1 day') d;", what: { en: "Generate the last 7 days — the skeleton for any zero-filled chart.", he: "מייצר את 7 הימים האחרונים — השלד לכל גרף עם אפסים." } },
    { cmd: "SELECT '{\"user\":{\"plan\":\"pro\"},\"items\":[{\"sku\":\"A\"}]}'::jsonb #>> '{user,plan}', jsonb_path_query('{\"items\":[{\"sku\":\"A\",\"qty\":2}]}', '$.items[*].sku');", what: { en: "Play with jsonb path access without creating a table.", he: "משחקים עם גישה ל-jsonb לפי path בלי ליצור טבלה." } },
    { cmd: "EXPLAIN SELECT * FROM orders WHERE created_at::date = current_date; EXPLAIN SELECT * FROM orders WHERE created_at >= current_date AND created_at < current_date + 1;", what: { en: "Compare a non-sargable and a sargable version of 'today's orders' (needs an index on created_at).", he: "משווה גרסה לא sargable וגרסה sargable של 'ההזמנות של היום' (צריך אינדקס על created_at)." } }
  ],
  mnemonic: {
    en: "\"Anchor, then repeat until empty\" for recursion; \"generate the calendar, then LEFT JOIN the facts\" for charts; \"leave the column naked\" for indexes.",
    he: "\"anchor, ואז לחזור עד שריק\" לרקורסיה; \"מייצרים לוח שנה ואז LEFT JOIN לנתונים\" לגרפים; \"משאירים את העמודה ערומה\" לאינדקסים."
  },
  pitfalls: [
    { en: "Recursive CTE without a depth guard or CYCLE clause on data that can contain a loop — it runs until it exhausts temp disk.", he: "CTE רקורסיבי בלי שמירה על עומק או CYCLE, על נתונים שיכולים להכיל לולאה — הוא רץ עד שנגמר דיסק ה-temp." },
    { en: "Comparing ->> results without a cast: they're text, so '9' > '10' and numeric filters silently return wrong rows.", he: "השוואה של תוצאות ->> בלי cast: הן text, אז '9' > '10' ופילטרים מספריים מחזירים בשקט rows לא נכונים." },
    { en: "GROUP BY date_trunc(...) for a chart without generating the buckets: empty days disappear and the chart lies.", he: "GROUP BY date_trunc(...) לגרף בלי לייצר את הדליים: ימים ריקים נעלמים והגרף משקר." },
    { en: "Wrapping an indexed column in a function or cast (created_at::date, lower(email)) and wondering why the index isn't used.", he: "לעטוף עמודה מאונדקסת בפונקציה או ב-cast (created_at::date, lower(email)) ולתהות למה האינדקס לא בשימוש." }
  ],
  interview: [
    { q: { en: "How would you find the longest login streak per user?", he: "איך היית מוצא את רצף ההתחברויות הארוך ביותר לכל משתמש?" },
      a: { en: "Gaps and islands. Dedup to one row per user per day, compute day minus ROW_NUMBER() OVER (PARTITION BY user ORDER BY day) — constant within a streak — then GROUP BY user, that constant to get each streak's start, end and length, and take the max per user (another window or DISTINCT ON).", he: "Gaps and islands. עושים dedup ל-row אחד לכל משתמש ליום, מחשבים day פחות ROW_NUMBER() OVER (PARTITION BY user ORDER BY day) — קבוע בתוך רצף — ואז GROUP BY לפי משתמש והקבוע הזה כדי לקבל התחלה, סוף ואורך של כל רצף, ולוקחים את המקסימום לכל משתמש (עוד window או DISTINCT ON)." } },
    { q: { en: "When is a CTE slower than a subquery in Postgres, and how do you control it?", he: "מתי CTE איטי יותר מ-subquery ב-Postgres, ואיך שולטים בזה?" },
      a: { en: "Before Postgres 12 every CTE was materialized — an optimization fence, so filters from the outer query couldn't be pushed in. Since 12, a non-recursive, side-effect-free CTE referenced once is inlined. If it's referenced twice it's materialized by default; add NOT MATERIALIZED to inline it anyway, or MATERIALIZED to force computing an expensive step once.", he: "לפני Postgres 12 כל CTE עבר materialization — optimization fence, כך שפילטרים מה-query החיצוני לא יכלו להיכנס פנימה. מאז 12, CTE לא רקורסיבי, בלי side effects, שמשתמשים בו פעם אחת — עובר inline. אם משתמשים בו פעמיים, ברירת המחדל היא materialization; מוסיפים NOT MATERIALIZED כדי לעשות inline בכל זאת, או MATERIALIZED כדי לחשב שלב יקר פעם אחת בלבד." } },
    { q: { en: "An API endpoint uses LIMIT 50 OFFSET n and gets slower the further users scroll. Why, and what do you change?", he: "endpoint ב-API משתמש ב-LIMIT 50 OFFSET n ונהיה איטי יותר ככל שהמשתמשים גוללים. למה, ומה משנים?" },
      a: { en: "OFFSET doesn't skip — the database produces and discards the first n rows, so cost grows linearly with depth (and rows shift between pages under concurrent inserts). Switch to keyset pagination: ORDER BY created_at DESC, id DESC and WHERE (created_at, id) &lt; (last_seen_created_at, last_seen_id), backed by an index on (created_at, id). Each page is then an index range scan of 50 rows.", he: "OFFSET לא מדלג — ה-DB מייצר וזורק את n ה-rows הראשונים, אז העלות גדלה לינארית עם העומק (ו-rows זזים בין עמודים כשיש inserts במקביל). עוברים ל-keyset pagination: ORDER BY created_at DESC, id DESC ו-WHERE (created_at, id) &lt; (last_seen_created_at, last_seen_id), עם אינדקס על (created_at, id). כל עמוד הוא אז index range scan של 50 rows." } }
  ],
  quiz: [
    { q: { en: "In a recursive CTE, when does the recursion stop?", he: "ב-CTE רקורסיבי, מתי הרקורסיה נעצרת?" },
      options: [
        { en: "After exactly 100 iterations", he: "אחרי 100 איטרציות בדיוק" },
        { en: "When an iteration of the recursive term returns no new rows", he: "כשאיטרציה של החלק הרקורסיבי לא מחזירה rows חדשים" },
        { en: "When the anchor returns NULL", he: "כשה-anchor מחזיר NULL" },
        { en: "It never stops without LIMIT", he: "הוא אף פעם לא נעצר בלי LIMIT" }
      ], answer: 1,
      explain: { en: "Each round runs the recursive term on the previous round's rows; an empty round ends it. (SQL Server additionally caps at MAXRECURSION 100 by default, MySQL at 1000.)", he: "כל סיבוב מריץ את החלק הרקורסיבי על ה-rows של הסיבוב הקודם; סיבוב ריק מסיים. (ב-SQL Server יש בנוסף תקרה של MAXRECURSION 100 כברירת מחדל, וב-MySQL של 1000.)" } },
    { q: { en: "Logins on Mar 1, 2, 3, 5, 6. With grp = day − ROW_NUMBER(), how many islands are there?", he: "התחברויות ב-1, 2, 3, 5, 6 במרץ. עם grp = day − ROW_NUMBER(), כמה islands יש?" },
      options: [ { en: "1", he: "1" }, { en: "2", he: "2" }, { en: "3", he: "3" }, { en: "5", he: "5" } ], answer: 1,
      explain: { en: "Mar 1–3 all give Feb 28; Mar 5–6 both give Mar 1. Two distinct constants = two streaks (3 days and 2 days).", he: "1–3 במרץ נותנים כולם 28 בפברואר; 5–6 במרץ נותנים 1 במרץ. שני קבועים שונים = שני רצפים (3 ימים ו-2 ימים)." } },
    { q: { en: "Which WHERE clause can use a B-tree index on orders(created_at)?", he: "איזה WHERE יכול להשתמש באינדקס B-tree על orders(created_at)?" },
      options: [
        { en: "WHERE created_at::date = '2026-03-01'", he: "WHERE created_at::date = '2026-03-01'" },
        { en: "WHERE date_trunc('day', created_at) = '2026-03-01'", he: "WHERE date_trunc('day', created_at) = '2026-03-01'" },
        { en: "WHERE created_at >= '2026-03-01' AND created_at < '2026-03-02'", he: "WHERE created_at >= '2026-03-01' AND created_at < '2026-03-02'" },
        { en: "WHERE extract(day FROM created_at) = 1", he: "WHERE extract(day FROM created_at) = 1" }
      ], answer: 2,
      explain: { en: "Only the range leaves the column bare (sargable). The others apply a function to every row's column, so a plain index on created_at can't be used.", he: "רק הטווח משאיר את העמודה 'ערומה' (sargable). האחרים מפעילים פונקציה על העמודה בכל row, אז אינדקס רגיל על created_at לא יכול לעזור." } },
    { q: { en: "payload->>'qty' > '10' returns rows where qty is 9. Why?", he: "payload->>'qty' > '10' מחזיר rows שבהם qty הוא 9. למה?" },
      options: [
        { en: "jsonb stores numbers as floats", he: "jsonb שומר מספרים כ-floats" },
        { en: "->> returns text, so it's a string comparison and '9' > '10'", he: "->> מחזיר text, אז זו השוואת מחרוזות ו-'9' > '10'" },
        { en: "The GIN index is stale", he: "ה-GIN index לא מעודכן" },
        { en: "-> should be used for comparisons", he: "צריך להשתמש ב--> להשוואות" }
      ], answer: 1,
      explain: { en: "Cast before comparing: (payload->>'qty')::int > 10.", he: "עושים cast לפני ההשוואה: (payload->>'qty')::int > 10." } }
  ],
  related: ["sql-basics-joins", "sql-window-functions", "db-query-debugging", "db-index-kinds", "db-indexes", "db-time-series", "pr-data-modeling"]
});

/* ---------- Glossary ---------- */
INFRA.glossary.push(
  { term: "Anti-join", track: "data", def: { en: "A query for rows that have NO match in another table (customers without orders). Write it with NOT EXISTS or LEFT JOIN … IS NULL — NOT IN breaks when the subquery returns a NULL.", he: "query שמחפש rows שאין להם התאמה בטבלה אחרת (לקוחות בלי הזמנות). כותבים עם NOT EXISTS או LEFT JOIN … IS NULL — NOT IN נשבר כשה-subquery מחזיר NULL." }, lesson: "sql-basics-joins" },
  { term: "Join fan-out", track: "data", def: { en: "Row multiplication caused by joining one-to-many relationships; aggregates over the 'one' side (SUM of order amounts) get counted once per child row. Fix by pre-aggregating to the join grain.", he: "הכפלת rows שנגרמת מ-join של קשרי one-to-many; aggregates על צד ה-'one' (SUM של סכומי הזמנות) נספרים פעם לכל row של ילד. מתקנים ב-pre-aggregation ל-grain של ה-join." }, lesson: "sql-basics-joins" },
  { term: "Upsert", track: "data", def: { en: "Insert a row, or update it if the key already exists, atomically: INSERT … ON CONFLICT DO UPDATE in Postgres, ON DUPLICATE KEY UPDATE in MySQL, MERGE in SQL Server. Requires a unique constraint.", he: "להכניס row, או לעדכן אותו אם המפתח כבר קיים, באופן אטומי: INSERT … ON CONFLICT DO UPDATE ב-Postgres, ON DUPLICATE KEY UPDATE ב-MySQL, MERGE ב-SQL Server. דורש unique constraint." }, lesson: "sql-basics-joins" },
  { term: "Window function", track: "data", def: { en: "A function computed over a set of rows related to the current row (OVER (PARTITION BY … ORDER BY …)) without collapsing them like GROUP BY: ROW_NUMBER, RANK, LAG, running SUM.", he: "פונקציה שמחושבת על קבוצת rows שקשורים ל-row הנוכחי (OVER (PARTITION BY … ORDER BY …)) בלי לכווץ אותם כמו GROUP BY: ROW_NUMBER, RANK, LAG, SUM מצטבר." }, lesson: "sql-window-functions" },
  { term: "Window frame", track: "data", def: { en: "The subset of the partition a window aggregate looks at, e.g. ROWS BETWEEN 6 PRECEDING AND CURRENT ROW. The default with ORDER BY is RANGE … CURRENT ROW, which includes tied peers — the cause of the LAST_VALUE gotcha.", he: "תת-הקבוצה של ה-partition ש-window aggregate מסתכל עליה, למשל ROWS BETWEEN 6 PRECEDING AND CURRENT ROW. ברירת המחדל עם ORDER BY היא RANGE … CURRENT ROW, שכוללת peers בשוויון — הסיבה למלכודת של LAST_VALUE." }, lesson: "sql-window-functions" },
  { term: "CTE (Common Table Expression)", track: "data", def: { en: "A named subquery defined with WITH at the top of a statement; WITH RECURSIVE lets it reference itself to walk trees and graphs. Inlined by Postgres 12+ unless MATERIALIZED.", he: "subquery עם שם שמוגדר עם WITH בראש ה-statement; WITH RECURSIVE מאפשר לו להתייחס לעצמו כדי לטייל על עצים וגרפים. מ-Postgres 12 הוא עובר inline אלא אם כתוב MATERIALIZED." }, lesson: "sql-ctes-advanced" },
  { term: "Gaps and islands", track: "data", def: { en: "The family of SQL problems about runs of consecutive values (streaks, uptime periods, free ID ranges); classic solution: value minus ROW_NUMBER() is constant within each run.", he: "משפחת בעיות SQL על רצפים של ערכים עוקבים (streaks, תקופות uptime, טווחי IDs פנויים); הפתרון הקלאסי: הערך פחות ROW_NUMBER() קבוע בתוך כל רצף." }, lesson: "sql-ctes-advanced" },
  { term: "Sargable", track: "data", def: { en: "A predicate that can use an index because the column stands alone (created_at >= X), as opposed to wrapped in a function or cast (created_at::date = X).", he: "predicate שיכול להשתמש באינדקס כי העמודה עומדת לבד (created_at >= X), בניגוד לעמודה עטופה בפונקציה או ב-cast (created_at::date = X)." }, lesson: "sql-ctes-advanced" }
);

/* ---------- On-call scenario ---------- */
INFRA.scenarios.push({
  id: "dashboard-double-counting",
  icon: "📊",
  title: { en: "Revenue dashboard shows double the money", he: "dashboard ההכנסות מראה כפול כסף" },
  start: "s1",
  steps: {
    s1: {
      text: { en: "09:05. The CFO posts in #data: \"Yesterday's revenue on the exec dashboard is ₪2.6M. We never cross ₪1.3M. Is this real? Board meeting at 14:00.\" Nothing changed in payments. Yesterday afternoon the analytics team shipped a dashboard update that adds a 'carrier' breakdown.", he: "09:05. ה-CFO כותב ב-#data: \"ההכנסות של אתמול ב-dashboard של ההנהלה הן ₪2.6M. אנחנו אף פעם לא עוברים ₪1.3M. זה אמיתי? ישיבת דירקטוריון ב-14:00.\" שום דבר לא השתנה במערכת התשלומים. אתמול אחר הצהריים צוות האנליטיקה העלה עדכון ל-dashboard שמוסיף פילוח לפי 'carrier'." },
      data: "dashboard: daily_revenue (last 4 days)\n day        | orders | revenue\n------------+--------+-----------\n 2026-11-11 | 11,902 | 1,203,410\n 2026-11-12 | 12,355 | 1,254,980\n 2026-11-13 | 12,140 | 1,231,775\n 2026-11-14 | 29,870 | 2,603,915   <- after the dashboard deploy\n\npayments service (source of truth), 2026-11-14:\n captured: 11,987 charges, ₪1,184,220",
      choices: [
        { label: { en: "Diff the dashboard query before/after yesterday's change", he: "לעשות diff לשאילתת ה-dashboard לפני ואחרי השינוי של אתמול" }, next: "s2", score: 10,
          feedback: { en: "Right instinct: the money didn't change, the query did. The payments total is the truth to reconcile against.", he: "אינסטינקט נכון: הכסף לא השתנה, ה-query השתנה. הסכום משירות התשלומים הוא האמת שמולה עושים reconciliation." } },
        { label: { en: "Tell the CFO it's probably a Black Friday preview spike", he: "להגיד ל-CFO שזה כנראה זינוק מוקדם של בלאק פריידי" }, next: "lose", score: -10,
          feedback: { en: "The payments service shows a normal day. Guessing in front of the CFO, with a board meeting today, is how wrong numbers end up in a deck.", he: "שירות התשלומים מראה יום רגיל. לנחש מול ה-CFO, כשיש ישיבת דירקטוריון היום, זו הדרך שבה מספרים שגויים נכנסים למצגת." } },
        { label: { en: "Clear the BI tool's cache and re-run", he: "לנקות את ה-cache של כלי ה-BI ולהריץ מחדש" }, next: "s2", score: 0,
          feedback: { en: "Same numbers after a fresh run — it's not stale cache. You lost 10 minutes; now look at what changed.", he: "אותם מספרים אחרי הרצה טרייה — זה לא cache ישן. הפסדת 10 דקות; עכשיו תסתכל מה השתנה." } }
      ]
    },
    s2: {
      text: { en: "The diff is one line: a new LEFT JOIN to shipments so the chart can show the carrier. Orders can be split into several shipments. What do you check first?", he: "ה-diff הוא שורה אחת: LEFT JOIN חדש ל-shipments כדי שהגרף יוכל להציג את ה-carrier. הזמנה יכולה להתפצל לכמה משלוחים. מה אתה בודק קודם?" },
      data: " SELECT o.created_at::date AS day,\n        COUNT(*)        AS orders,\n        SUM(o.amount)   AS revenue,\n+       MIN(s.carrier)  AS carrier\n FROM orders o\n+LEFT JOIN shipments s ON s.order_id = o.id\n WHERE o.status = 'paid'\n GROUP BY 1;",
      choices: [
        { label: { en: "Compare COUNT(*) with COUNT(DISTINCT o.id) on the joined rows", he: "להשוות COUNT(*) מול COUNT(DISTINCT o.id) על ה-rows אחרי ה-join" }, next: "s3", score: 10,
          feedback: { en: "The fan-out detector. If rows ≠ distinct orders, every SUM over order columns is inflated.", he: "הגלאי של fan-out. אם מספר ה-rows שונה ממספר ההזמנות השונות, כל SUM על עמודות של orders מנופח." } },
        { label: { en: "Change SUM(o.amount) to SUM(DISTINCT o.amount) and ship", he: "לשנות את SUM(o.amount) ל-SUM(DISTINCT o.amount) ולהעלות" }, next: "s3b", score: -5,
          feedback: { en: "That dedups amounts, not orders. Let's see what it does to the numbers.", he: "זה עושה dedup לסכומים, לא להזמנות. בוא נראה מה זה עושה למספרים." } }
      ]
    },
    s3: {
      text: { en: "Confirmed: the join multiplies each order by its number of shipments. On a 4-order sample the true revenue is ₪499.80 and the dashboard says ₪1,099.70. How do you fix the query?", he: "מאומת: ה-join מכפיל כל הזמנה במספר המשלוחים שלה. במדגם של 4 הזמנות, ההכנסה האמיתית היא ₪499.80 וה-dashboard מראה ₪1,099.70. איך מתקנים את ה-query?" },
      data: "-- sample of 4 orders\n rows | distinct_orders | revenue | sum_distinct\n------+-----------------+---------+--------------\n    7 |               4 | 1099.70 |       399.90\n\n id | amount | shipments\n----+--------+-----------\n  1 |  99.90 |         2\n  2 |  99.90 |         1\n  3 | 250.00 |         3\n  4 |  50.00 |         1\n\n-- full day: 29,870 rows vs 11,987 distinct orders",
      choices: [
        { label: { en: "Pre-aggregate shipments to one row per order in a CTE, then join", he: "לעשות pre-aggregation ל-shipments ל-row אחד לכל הזמנה ב-CTE, ואז join" }, next: "s4", score: 10,
          feedback: { en: "Correct: bring the 'many' side to the order grain first, then the join is one-to-one and SUM is safe.", he: "נכון: קודם מביאים את צד ה-'many' ל-grain של ההזמנה, ואז ה-join הוא one-to-one ו-SUM בטוח." } },
        { label: { en: "Use SUM(DISTINCT o.amount) — the sample shows it removes the duplicates", he: "להשתמש ב-SUM(DISTINCT o.amount) — המדגם מראה שזה מוריד את הכפילויות" }, next: "s3b", score: -5,
          feedback: { en: "Look at the sample again: sum_distinct is 399.90, not 499.80.", he: "תסתכל שוב על המדגם: sum_distinct הוא 399.90, לא 499.80." } }
      ]
    },
    s3b: {
      text: { en: "With SUM(DISTINCT) the number dropped too far: orders 1 and 2 both cost ₪99.90 and collapsed into one. Yesterday now shows ₪876K — under-counted by 26%, because many orders share price points.", he: "עם SUM(DISTINCT) המספר ירד יותר מדי: הזמנות 1 ו-2 עלו שתיהן ₪99.90 והתמזגו לאחת. אתמול מראה עכשיו ₪876K — ספירת חסר של 26%, כי להרבה הזמנות יש אותו מחיר." },
      data: " revenue (true) | SUM(o.amount) after join | SUM(DISTINCT o.amount)\n----------------+--------------------------+------------------------\n         499.80 |                  1099.70 |                 399.90",
      choices: [
        { label: { en: "Revert and pre-aggregate shipments per order instead", he: "לבטל ולעשות במקום זה pre-aggregation ל-shipments לכל הזמנה" }, next: "s4", score: 5,
          feedback: { en: "Good recovery. DISTINCT on a measure is never a fan-out fix.", he: "התאוששות טובה. DISTINCT על מדד הוא אף פעם לא תיקון ל-fan-out." } },
        { label: { en: "Ship it — lower is safer than higher before a board meeting", he: "להעלות — נמוך בטוח יותר מגבוה לפני ישיבת דירקטוריון" }, next: "lose", score: -10,
          feedback: { en: "Wrong in the other direction is still wrong, and the board sees a fake 26% drop.", he: "שגוי לכיוון השני עדיין שגוי, והדירקטוריון רואה ירידה מדומה של 26%." } }
      ]
    },
    s4: {
      text: { en: "The fixed query matches the payments service to the shekel. It's 11:30. What do you do before closing the incident?", he: "ה-query המתוקן מתאים לשירות התשלומים עד השקל. השעה 11:30. מה אתה עושה לפני שסוגרים את האירוע?" },
      data: "WITH ship AS (\n  SELECT order_id, COUNT(*) AS shipments, MIN(carrier) AS carrier\n  FROM shipments GROUP BY order_id\n)\nSELECT o.created_at::date AS day, COUNT(*) AS orders,\n       SUM(o.amount) AS revenue, SUM(s.shipments) AS shipments\nFROM orders o LEFT JOIN ship s ON s.order_id = o.id\nWHERE o.status = 'paid' GROUP BY 1;\n\n day        | orders | revenue   | shipments\n------------+--------+-----------+-----------\n 2026-11-14 | 11,987 | 1,184,220 |    29,870",
      choices: [
        { label: { en: "Deploy the fix, tell the CFO the correct number and the cause, and add a grain test (rows = distinct order ids) plus a daily reconciliation against payments", he: "להעלות את התיקון, למסור ל-CFO את המספר הנכון ואת הסיבה, ולהוסיף grain test (מספר rows = מספר order ids שונים) ו-reconciliation יומי מול התשלומים" }, next: "win", score: 10,
          feedback: { en: "Fix, communicate, prevent. The next fan-out fails a test in CI instead of reaching the board.", he: "מתקנים, מתקשרים, מונעים. ה-fan-out הבא ייכשל בטסט ב-CI במקום להגיע לדירקטוריון." } },
        { label: { en: "Deploy the fix quietly and close the ticket", he: "להעלות את התיקון בשקט ולסגור את הטיקט" }, next: "lose", score: -5,
          feedback: { en: "Finance already exported the ₪2.6M into the board deck at 10:00. Nobody told them it was wrong.", he: "צוות הכספים כבר ייצא את ה-₪2.6M למצגת הדירקטוריון ב-10:00. אף אחד לא אמר להם שזה שגוי." } }
      ]
    },
    win: { text: { en: "The board deck shows ₪1.18M with a footnote. The dbt test 'unique order_id in fct_daily_orders' now guards the model, and a nightly job alerts if dashboard revenue drifts more than 0.5% from captured payments. Postmortem title: 'Know your grain'.", he: "במצגת הדירקטוריון מופיע ₪1.18M עם הערת שוליים. טסט ה-dbt 'unique order_id in fct_daily_orders' שומר עכשיו על המודל, ו-job לילי מתריע אם ההכנסות ב-dashboard סוטות ביותר מ-0.5% מהתשלומים שנגבו. כותרת ה-postmortem: 'תדע מה ה-grain שלך'." }, end: "win" },
    lose: { text: { en: "The wrong revenue number reached the board. The fix is a 3-line CTE; the trust in the dashboard takes months to rebuild. Lesson: reconcile against the source of truth, find the fan-out with COUNT(*) vs COUNT(DISTINCT id), pre-aggregate, and communicate.", he: "מספר ההכנסות השגוי הגיע לדירקטוריון. התיקון הוא CTE של 3 שורות; האמון ב-dashboard ייבנה מחדש במשך חודשים. הלקח: עושים reconciliation מול מקור האמת, מוצאים fan-out עם COUNT(*) מול COUNT(DISTINCT id), עושים pre-aggregation, ומתקשרים." }, end: "lose" }
  },
  lessons: ["sql-basics-joins", "sql-ctes-advanced", "sql-window-functions"]
});

})();
