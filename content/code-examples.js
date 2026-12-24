/* Examples of the code editor page (#/code/<language>). list: [{t: {en, he}, code}]. setup: tables or collections that exist before the code runs.
   The ids are the languages of js/editor.js. Check them with: node tools/test-examples.js */
window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };
INFRA.codeExamples = {
  ts: { list: [
    { t: { en: "Start here", he: "התחלה" }, code: `type Service = { name: string; replicas: number; ready: number };

const services: Service[] = [
  { name: "cart", replicas: 3, ready: 3 },
  { name: "search", replicas: 5, ready: 2 },
];

// The types are checked. Try to add: services[0].nam
const broken = services.filter((s) => s.ready < s.replicas);
console.table(services);
console.log("not ready:", broken.map((s) => s.name));
` },
    { t: { en: "async in parallel", he: "קריאות async במקביל" }, code: `const sleep = (ms: number) => new Promise((ok) => setTimeout(ok, ms));

async function ping(host: string, ms: number) {
  await sleep(ms);
  if (host === "db") throw new Error("db: connection refused");
  return host + " ok";
}

// Time is virtual here: waiting costs nothing, but the clock moves.
const t0 = Date.now();
const res = await Promise.allSettled([ping("api", 300), ping("db", 500), ping("cache", 100)]);
for (const r of res) console.log(r.status === "fulfilled" ? r.value : "FAILED " + r.reason.message);
console.log("took about", Math.round((Date.now() - t0) / 10) * 10, "ms, not 900");
` },
    { t: { en: "Interfaces and DI", he: "ממשקים ו-DI" }, code: `interface Notifier { send(text: string): void }

class ConsoleNotifier implements Notifier {
  send(text: string) { console.log("[notify]", text); }
}

// OrderService knows only the interface, so a test can pass a fake one.
class OrderService {
  constructor(private readonly notifier: Notifier) {}
  place(id: number) { this.notifier.send("order " + id + " placed"); }
}

new OrderService(new ConsoleNotifier()).place(7);

const sent: string[] = [];
new OrderService({ send: (t) => sent.push(t) }).place(8);
console.log("the fake recorded:", sent);
` }
  ] },
  python: { list: [
    { t: { en: "Start here", he: "התחלה" }, code: `from collections import Counter

log = """GET /cart 200
GET /cart 500
POST /pay 200
GET /cart 200"""

rows = [line.split() for line in log.splitlines()]
print(Counter(status for _, _, status in rows))
print([path for _, path, status in rows if status >= "500"])
` },
    { t: { en: "asyncio", he: "מקבילות עם asyncio" }, code: `import asyncio, time

async def check(name, seconds):
    await asyncio.sleep(seconds)   # virtual time: free, but exact
    return f"{name} answered after {seconds}s"

async def main():
    loop = asyncio.get_running_loop()
    t0 = loop.time()
    async with asyncio.TaskGroup() as tg:
        tasks = [tg.create_task(check(n, s)) for n, s in [("api", 2), ("db", 3)]]
    for t in tasks:
        print(t.result())
    print("total", loop.time() - t0, "s")

asyncio.run(main())
` },
    { t: { en: "Dataclass and Protocol", he: "שימוש ב-dataclass וב-Protocol" }, code: `from dataclasses import dataclass
from typing import Protocol

class Discount(Protocol):
    def apply(self, total: float) -> float: ...

@dataclass(frozen=True)
class Percent:
    value: float
    def apply(self, total: float) -> float:
        return total * (1 - self.value / 100)

@dataclass(frozen=True)
class NoDiscount:
    def apply(self, total: float) -> float:
        return total

def checkout(total: float, discount: Discount) -> float:
    return round(discount.apply(total), 2)

print(checkout(200, Percent(15)), checkout(200, NoDiscount()))
` }
  ] },
  csharp: { list: [
    { t: { en: "Start here", he: "התחלה" }, code: `var orders = new List<Order> { new("Dana", 120m), new("Avi", 35m), new("Dana", 60m) };

foreach (var g in orders.GroupBy(o => o.Customer).OrderByDescending(g => g.Sum(o => o.Total)))
    Console.WriteLine($"{g.Key,-6} {g.Count()} orders, {g.Sum(o => o.Total)}");

record Order(string Customer, decimal Total);
` },
    { t: { en: "Pattern matching", he: "שימוש ב-pattern matching" }, code: `Shape[] shapes = [new Circle(2), new Rect(3, 4), new Rect(5, 5)];
foreach (var s in shapes) Console.WriteLine($"{Describe(s)}: {Area(s):F2}");

static double Area(Shape s) => s switch
{
    Circle c => Math.PI * c.R * c.R,
    Rect r => r.W * r.H,
    _ => throw new ArgumentOutOfRangeException(nameof(s))
};
static string Describe(Shape s) => s is Rect { W: var w, H: var h } && w == h ? "square" : s.GetType().Name.ToLower();

abstract record Shape;
record Circle(double R) : Shape;
record Rect(double W, double H) : Shape;
` },
    { t: { en: "async and cancellation", he: "קוד async וביטול" }, code: `using var cts = new CancellationTokenSource();

async Task<string> Work(string name, int steps, CancellationToken ct)
{
    for (var i = 1; i <= steps; i++) { ct.ThrowIfCancellationRequested(); await Task.Yield(); if (name == "b" && i == 2) cts.Cancel(); }
    return name + " finished";
}

try { foreach (var r in await Task.WhenAll(Work("a", 1, cts.Token), Work("b", 5, cts.Token))) Console.WriteLine(r); }
catch (OperationCanceledException) { Console.WriteLine("canceled: b asked everyone to stop"); }
` }
  ] },
  go: { list: [
    { t: { en: "Start here", he: "התחלה" }, code: `package main

import "fmt"

type Pod struct {
	Name     string
	Restarts int
}

func main() {
	pods := []Pod{{"cart-1", 0}, {"cart-2", 7}, {"pay-1", 2}}
	total := 0
	for _, p := range pods {
		total += p.Restarts
		if p.Restarts > 5 {
			fmt.Println("look at", p.Name)
		}
	}
	fmt.Println("restarts:", total)
}
` },
    { t: { en: "Goroutines and channels", he: "קוד עם goroutines ו-channels" }, code: `package main

import (
	"fmt"
	"sync"
)

func main() {
	jobs := make(chan int)
	results := make(chan int)
	var wg sync.WaitGroup
	for range 3 { // three workers
		wg.Go(func() {
			for n := range jobs {
				results <- n * n
			}
		})
	}
	go func() {
		for n := range 10 {
			jobs <- n
		}
		close(jobs) // no more work: the workers' loops end
		wg.Wait()
		close(results)
	}()
	sum := 0
	for r := range results {
		sum += r
	}
	fmt.Println("sum of squares:", sum)
}
` },
    { t: { en: "Wrapped errors", he: "עטיפת שגיאות" }, code: `package main

import (
	"errors"
	"fmt"
)

var ErrNotFound = errors.New("not found")

type QueryError struct{ Table string; Err error }

func (e *QueryError) Error() string { return "query " + e.Table + ": " + e.Err.Error() }
func (e *QueryError) Unwrap() error { return e.Err }

func load(id int) error {
	return fmt.Errorf("load user %d: %w", id, &QueryError{"users", ErrNotFound})
}

func main() {
	err := load(42)
	fmt.Println(err)
	fmt.Println("is ErrNotFound:", errors.Is(err, ErrNotFound))
	var qe *QueryError
	if errors.As(err, &qe) {
		fmt.Println("table:", qe.Table)
	}
}
` }
  ] },
  postgres: { setup: `CREATE TABLE customers (id int PRIMARY KEY, name text NOT NULL, city text);
CREATE TABLE orders (id int GENERATED ALWAYS AS IDENTITY PRIMARY KEY, customer_id int NOT NULL REFERENCES customers, total numeric(10,2) NOT NULL, status text NOT NULL, created_at date NOT NULL);
INSERT INTO customers VALUES (1, 'Dana', 'Haifa'), (2, 'Avi', 'Tel Aviv'), (3, 'Noa', NULL), (4, 'Omar', 'Haifa');
INSERT INTO orders (customer_id, total, status, created_at) VALUES
  (1, 120, 'paid', '2026-01-03'), (1, 35.5, 'paid', '2026-01-20'), (2, 60, 'new', '2026-02-01'),
  (4, 210, 'paid', '2026-02-02'), (1, 80, 'canceled', '2026-02-10'), (4, 15, 'paid', '2026-03-05');
`, list: [
    { t: { en: "Join and group", he: "שילוב join עם group by" }, code: `-- every customer, also the ones without orders
SELECT c.name, count(o.id) AS orders, coalesce(sum(o.total), 0) AS spent
FROM customers c
LEFT JOIN orders o ON o.customer_id = c.id AND o.status = 'paid'
GROUP BY c.id
ORDER BY spent DESC, c.name;
` },
    { t: { en: "Window functions", he: "שימוש ב-window functions" }, code: `SELECT c.name, o.created_at, o.total,
       sum(o.total) OVER (PARTITION BY c.id ORDER BY o.created_at) AS running,
       row_number() OVER (PARTITION BY c.id ORDER BY o.total DESC) AS rank
FROM orders o JOIN customers c ON c.id = o.customer_id
ORDER BY c.name, o.created_at;
` },
    { t: { en: "Read a plan", he: "קריאת plan" }, code: `CREATE TABLE events AS
SELECT i AS id, i % 1000 AS user_id, now() - i * interval '1 minute' AS at FROM generate_series(1, 50000) i;
ANALYZE events;

EXPLAIN (ANALYZE, COSTS OFF, TIMING OFF, BUFFERS OFF) SELECT * FROM events WHERE user_id = 7 ORDER BY at DESC LIMIT 5;

CREATE INDEX events_user_at ON events (user_id, at DESC);

-- the same query, now without reading the whole table and without a sort
EXPLAIN (ANALYZE, COSTS OFF, TIMING OFF, BUFFERS OFF) SELECT * FROM events WHERE user_id = 7 ORDER BY at DESC LIMIT 5;
` }
  ] },
  sqlserver: { setup: `CREATE TABLE dbo.Customers (CustomerId INT PRIMARY KEY, Name NVARCHAR(50) NOT NULL, City NVARCHAR(50) NULL);
CREATE TABLE dbo.Orders (OrderId INT IDENTITY(1,1) PRIMARY KEY, CustomerId INT NOT NULL CONSTRAINT FK_Orders_Customers REFERENCES dbo.Customers (CustomerId),
  Total DECIMAL(10,2) NOT NULL CONSTRAINT CK_Orders_Total CHECK (Total >= 0), Status VARCHAR(10) NOT NULL, CreatedAt DATE NOT NULL);
INSERT INTO dbo.Customers VALUES (1, N'Dana', N'Haifa'), (2, N'Avi', N'Tel Aviv'), (3, N'Noa', NULL), (4, N'Omar', N'Haifa');
INSERT INTO dbo.Orders (CustomerId, Total, Status, CreatedAt) VALUES
  (1, 120, 'paid', '2026-01-03'), (1, 35.5, 'paid', '2026-01-20'), (2, 60, 'new', '2026-02-01'),
  (4, 210, 'paid', '2026-02-02'), (1, 80, 'canceled', '2026-02-10'), (4, 15, 'paid', '2026-03-05');
`, list: [
    { t: { en: "Join and group", he: "שילוב join עם group by" }, code: `SELECT TOP (3) c.Name, COUNT(o.OrderId) AS Orders, ISNULL(SUM(o.Total), 0) AS Spent
FROM dbo.Customers AS c
LEFT JOIN dbo.Orders AS o ON o.CustomerId = c.CustomerId AND o.Status = 'paid'
GROUP BY c.Name
ORDER BY Spent DESC;
` },
    { t: { en: "TRY, CATCH and a transaction", he: "טרנזקציה עם TRY ו-CATCH" }, code: `CREATE OR ALTER PROCEDURE dbo.AddOrder @CustomerId INT, @Total DECIMAL(10,2)
AS
BEGIN
  SET NOCOUNT, XACT_ABORT ON;
  BEGIN TRY
    BEGIN TRANSACTION;
    INSERT INTO dbo.Orders (CustomerId, Total, Status, CreatedAt) VALUES (@CustomerId, @Total, 'new', '2026-04-01');
    COMMIT;
    PRINT CONCAT('order ', SCOPE_IDENTITY(), ' added');
  END TRY
  BEGIN CATCH
    IF @@TRANCOUNT > 0 ROLLBACK;
    PRINT CONCAT('error ', ERROR_NUMBER(), ': ', ERROR_MESSAGE());
  END CATCH
END
GO
EXEC dbo.AddOrder @CustomerId = 2, @Total = 99;
EXEC dbo.AddOrder @CustomerId = 77, @Total = 10;   -- no such customer
EXEC dbo.AddOrder @CustomerId = 2, @Total = -5;    -- the CHECK stops it
SELECT COUNT(*) AS OrdersNow, @@TRANCOUNT AS OpenTransactions FROM dbo.Orders;
` },
    { t: { en: "MERGE with OUTPUT", he: "פקודת MERGE עם OUTPUT" }, code: `MERGE dbo.Customers AS t
USING (VALUES (2, N'Avi', N'Eilat'), (5, N'Lior', N'Jerusalem')) AS s (CustomerId, Name, City)
  ON t.CustomerId = s.CustomerId
WHEN MATCHED THEN UPDATE SET City = s.City
WHEN NOT MATCHED THEN INSERT (CustomerId, Name, City) VALUES (s.CustomerId, s.Name, s.City)
OUTPUT $action, inserted.CustomerId, deleted.City AS OldCity, inserted.City AS NewCity;
` }
  ] },
  mongodb: { setup: `db.customers.insertMany([
  { _id: 1, name: "Dana", city: "Haifa" }, { _id: 2, name: "Avi", city: "Tel Aviv" }, { _id: 3, name: "Noa" }
])
db.orders.insertMany([
  { _id: 101, customerId: 1, status: "paid", at: ISODate("2026-01-03"), items: [{ sku: "mug", qty: 2, price: 30 }, { sku: "pen", qty: 5, price: 4 }] },
  { _id: 102, customerId: 1, status: "new", at: ISODate("2026-02-10"), items: [{ sku: "mug", qty: 1, price: 30 }] },
  { _id: 103, customerId: 2, status: "paid", at: ISODate("2026-02-11"), items: [{ sku: "bag", qty: 1, price: 120 }] }
])
`, list: [
    { t: { en: "Find and update", he: "חיפוש ועדכון" }, code: `db.orders.find({ status: "paid", "items.sku": "mug" }, { at: 1, customerId: 1 }).sort({ at: -1 })

db.orders.updateOne({ _id: 102, "items.sku": "mug" }, { $inc: { "items.$.qty": 1 }, $set: { status: "paid" } })

db.orders.findOne({ _id: 102 })
` },
    { t: { en: "Aggregation", he: "שאילתת aggregation" }, code: `db.orders.aggregate([
  { $match: { status: "paid" } },
  { $unwind: "$items" },
  { $group: { _id: "$items.sku", sold: { $sum: "$items.qty" }, revenue: { $sum: { $multiply: ["$items.qty", "$items.price"] } } } },
  { $sort: { revenue: -1 } }
])
` },
    { t: { en: "Indexes and explain", he: "אינדקסים ו-explain" }, code: `for (let i = 0; i < 2000; i++) db.events.insertOne({ _id: i, user: "u" + (i % 50), type: i % 3 ? "view" : "buy", at: i })

const q = { user: "u7", at: { $gt: 1000 } }
const show = (e) => ({ docs: e.executionStats.totalDocsExamined, keys: e.executionStats.totalKeysExamined, returned: e.executionStats.nReturned })

print("no index:  ", show(db.events.find(q).sort({ at: -1 }).explain("executionStats")))
db.events.createIndex({ user: 1, at: -1 })
print("with index:", show(db.events.find(q).sort({ at: -1 }).explain("executionStats")))
` }
  ] },
  terraform: { list: [
    { t: { en: "A private bucket", he: "דוגמת bucket פרטי" }, code: `variable "env" {
  type    = string
  default = "dev"
}

locals {
  name = "acme-logs-\${var.env}"
}

resource "aws_s3_bucket" "logs" {
  bucket = local.name
  tags   = { env = var.env }
}

resource "aws_s3_bucket_public_access_block" "logs" {
  bucket                  = aws_s3_bucket.logs.id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

output "bucket" {
  value = local.name
}
` }
  ] },
  bicep: { list: [
    { t: { en: "A storage account", he: "דוגמת storage account" }, code: `param location string = resourceGroup().location
@allowed(['dev', 'prod'])
param env string = 'dev'

resource sa 'Microsoft.Storage/storageAccounts@2026-09-01' = {
  name: 'stacme\${env}\${uniqueString(resourceGroup().id)}'
  location: location
  sku: { name: env == 'prod' ? 'Standard_ZRS' : 'Standard_LRS' }
  kind: 'StorageV2'
  properties: {
    minimumTlsVersion: 'TLS1_2'
    allowBlobPublicAccess: false
  }
}

output blobEndpoint string = sa.properties.primaryEndpoints.blob
` }
  ] },
  k8s: { list: [
    { t: { en: "Deployment and Service", he: "זוג Deployment ו-Service" }, code: `apiVersion: apps/v1
kind: Deployment
metadata:
  name: web
spec:
  replicas: 2
  selector:
    matchLabels: { app: web }
  template:
    metadata:
      labels: { app: web }
    spec:
      containers:
        - name: web
          image: nginx:1.29
          ports: [{ name: http, containerPort: 80 }]
          resources:
            requests: { cpu: 100m, memory: 64Mi }
            limits: { memory: 128Mi }
---
apiVersion: v1
kind: Service
metadata:
  name: web
spec:
  selector: { app: web }
  ports: [{ port: 80, targetPort: http }]
` }
  ] }
};
