window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };

(function () {
/* Shared code blocks (identical in both languages; code is always LTR). */

const PY_SKLEARN = `<pre>import joblib, numpy as np, pandas as pd
from sklearn.linear_model import LogisticRegression

df = pd.read_parquet("s3://ml-data/churn/2026-11.parquet")      # needs s3fs + pyarrow
X = df[["age", "tenure_days", "tickets_90d"]].to_numpy(dtype=np.float32)
y = df["churned"].to_numpy()
clf = LogisticRegression(max_iter=1000).fit(X, y)

joblib.dump(clf, "model.joblib")   # pickle under the hood: joblib.load() can run ANY code

# Portable, pickle-free alternative: export to ONNX, serve with onnxruntime only
from skl2onnx import to_onnx
open("model.onnx", "wb").write(to_onnx(clf, X[:1]).SerializeToString())

import onnxruntime as ort          # ~50 MB, no scikit-learn / pandas at runtime
sess = ort.InferenceSession("model.onnx", providers=["CPUExecutionProvider"])
print(sess.run(None, {sess.get_inputs()[0].name: X[:2]}))</pre>`;

const PY_PICKLE = `<pre># Why "never unpickle untrusted files": this is a complete exploit
import pickle, os
class Payload:
    def __reduce__(self):
        return (os.system, ("id &gt; /tmp/pwned",))   # runs at LOAD time
open("model.pkl", "wb").write(pickle.dumps(Payload()))
pickle.load(open("model.pkl", "rb"))                # -&gt; executes the command</pre>`;

const PY_TORCH = `<pre>import torch
print(torch.__version__, torch.version.cuda, torch.cuda.is_available(),
      torch.cuda.get_device_capability())
# 2.9.1+cu128  12.8  True  (9, 0)      &lt;- H100 = sm_90

x = torch.randn(4096, 4096, device="cuda", dtype=torch.bfloat16)  # 32 MB on the GPU
y = x @ x                                                          # runs a cuBLAS kernel

model = torch.compile(model)          # first call JIT-compiles kernels: seconds to minutes
state = torch.load("w.pt", weights_only=True)   # default since 2.6; never set it to False
                                                # for a file you didn't produce
print(torch.cuda.max_memory_allocated() / 2**30, "GiB peak")</pre>`;

const PY_HF = `<pre>import torch
from transformers import AutoTokenizer, AutoModelForCausalLM

REPO, REV = "org/model-8b-instruct", "3f1c9a7e..."     # pin a commit SHA, not "main"
tok = AutoTokenizer.from_pretrained(REPO, revision=REV)
model = AutoModelForCausalLM.from_pretrained(
    REPO, revision=REV, dtype=torch.bfloat16, device_map="auto",
    use_safetensors=True,            # refuse pickle .bin weights
    trust_remote_code=False)         # True = run Python from the repo

inputs = tok.apply_chat_template([{"role": "user", "content": "ping"}], add_generation_prompt=True,
                                 return_dict=True, return_tensors="pt").to(model.device)
print(len(inputs["input_ids"][0]), "prompt tokens")</pre>
<pre># Pre-fetch weights in CI or an init container, then run offline
hf download org/model-8b-instruct --revision 3f1c9a7e... \\
   --include "*.safetensors" "*.json" --local-dir /models/m8b
export HF_HUB_OFFLINE=1 HF_HOME=/cache/hf      # no surprise downloads at startup</pre>`;

const SERVE_CMDS = `<pre># vLLM: OpenAI-compatible server on :8000, Prometheus metrics on /metrics
vllm serve /models/m8b --served-model-name chat \\
  --max-model-len 32768 --gpu-memory-utilization 0.90

# SGLang: same idea, port 30000 by default
python -m sglang.launch_server --model-path /models/m8b --port 30000

# Local / laptop / edge: llama.cpp with a quantized GGUF file, or Ollama on :11434
llama-server -m model-8b-Q4_K_M.gguf --port 8080 -c 8192
ollama run some-model:8b

# Any of them answers the same request shape
curl -s localhost:8000/v1/chat/completions -H 'content-type: application/json' \\
  -d '{"model":"chat","messages":[{"role":"user","content":"ping"}],"max_tokens":16}'</pre>`;

const PY_APP = `<pre>import os
from openai import OpenAI
import anthropic

# The openai SDK is also the client for vLLM, SGLang, Ollama and most gateways
local = OpenAI(base_url="http://vllm.ai.svc:8000/v1", api_key="unused",
               timeout=30, max_retries=2)        # SDK default timeout is 10 minutes
r = local.chat.completions.create(model="chat",
        messages=[{"role": "user", "content": "ping"}])
print(r.usage.prompt_tokens, r.usage.completion_tokens)

hosted = anthropic.Anthropic(timeout=60, max_retries=3)   # reads ANTHROPIC_API_KEY
msg = hosted.messages.create(model=os.environ["CHAT_MODEL"], max_tokens=512,
        messages=[{"role": "user", "content": "ping"}])
print(msg.usage.input_tokens, msg.usage.output_tokens)</pre>`;

const OTEL_GENAI = `<pre>span: "chat chat"                        kind: CLIENT
  gen_ai.operation.name      = "chat"
  gen_ai.provider.name       = "openai"          # older instrumentations: gen_ai.system
  gen_ai.request.model       = "chat"
  gen_ai.request.max_tokens  = 512
  gen_ai.response.model      = "model-8b-instruct"
  gen_ai.usage.input_tokens  = 1834
  gen_ai.usage.output_tokens = 212
  server.address             = "vllm.ai.svc"
metric: gen_ai.client.inference.usage.input_tokens, gen_ai.client.inference.duration</pre>`;

const DOCKERFILE = `<pre># syntax=docker/dockerfile:1
# ---- build: resolve wheels into a venv (pinned + hashed) ----
FROM nvidia/cuda:12.8.1-base-ubuntu24.04 AS build
RUN apt-get update &amp;&amp; apt-get install -y --no-install-recommends python3.12 python3.12-venv \\
 &amp;&amp; rm -rf /var/lib/apt/lists/*
COPY --from=ghcr.io/astral-sh/uv:0.9 /uv /usr/local/bin/uv
WORKDIR /app
COPY requirements.lock .        # torch==2.9.1+cu128 etc., generated with --generate-hashes
RUN --mount=type=cache,target=/root/.cache/uv \\
    uv venv /opt/venv --python /usr/bin/python3.12 \\
 &amp;&amp; VIRTUAL_ENV=/opt/venv uv pip install --require-hashes --no-deps \\
      --extra-index-url https://download.pytorch.org/whl/cu128 -r requirements.lock

# ---- runtime: CUDA "base" (~100 MB), no compilers, no -devel layers ----
FROM nvidia/cuda:12.8.1-base-ubuntu24.04
RUN apt-get update &amp;&amp; apt-get install -y --no-install-recommends python3.12 \\
 &amp;&amp; rm -rf /var/lib/apt/lists/* &amp;&amp; useradd -u 10001 -m app
COPY --from=build /opt/venv /opt/venv
COPY --chown=app src/ /app/src/
ENV PATH=/opt/venv/bin:$PATH PYTHONUNBUFFERED=1 \\
    HF_HUB_OFFLINE=1 HF_HOME=/cache/hf TORCHINDUCTOR_CACHE_DIR=/cache/inductor
USER 10001
WORKDIR /app
# weights are NOT baked in: mounted from a PVC / pulled by an init container
CMD ["python", "-m", "src.server"]</pre>`;

const TS_AWS = `<pre>import { S3Client, paginateListObjectsV2, GetObjectCommand } from "@aws-sdk/client-s3";
import { fromTemporaryCredentials } from "@aws-sdk/credential-providers";

// One client per process (it owns the connection pool). Import ONLY the client you use.
const s3 = new S3Client({
  region: "eu-west-1",
  maxAttempts: 4,                 // default 3 = 1 try + 2 retries
  retryMode: "adaptive",          // "standard" + client-side rate limiting on throttles
  requestHandler: { requestTimeout: 5_000, throwOnRequestTimeout: true,       // else it only warns
                    httpsAgent: { maxSockets: 100 } },                        // default 50
  // Default chain: env -&gt; SSO/ini -&gt; web identity (IRSA) -&gt; container (ECS, EKS Pod Identity) -&gt; IMDS.
  // Cross-account: assume a role on top of whatever the chain found.
  credentials: fromTemporaryCredentials({ params: { RoleArn: process.env.REPORTS_ROLE_ARN! } }),
});

// Paginators: async iterators that follow ContinuationToken for you
for await (const page of paginateListObjectsV2({ client: s3, pageSize: 1000 }, { Bucket: "invoices" })) {
  for (const obj of page.Contents ?? []) console.log(obj.Key, obj.Size);
}

// Middleware: every request passes through a stack you can hook into
s3.middlewareStack.add(
  (next, ctx) =&gt; async (args) =&gt; {
    const t0 = performance.now();
    try { return await next(args); }
    finally { console.log(ctx.commandName, Math.round(performance.now() - t0), "ms"); }
  },
  { step: "initialize", name: "timingMiddleware" },
);

const res = await s3.send(new GetObjectCommand({ Bucket: "invoices", Key: "2026/11/a.pdf" }),
                          { abortSignal: AbortSignal.timeout(10_000) });
const bytes = await res.Body!.transformToByteArray();   // ALWAYS consume or destroy the stream</pre>`;

const TS_ZOD = `<pre>import { z } from "zod";      // zod 4

// 1) Env vars: crash at boot, not at 3 a.m. on the first request that reads them
const Env = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  DATABASE_URL: z.url(),
  FEATURE_X: z.stringbool().default(false),        // "true"/"1"/"yes"/"on" -&gt; true
});
export const env = Env.parse(process.env);

// 2) API input: one schema = validation + TypeScript type
export const CreateOrder = z.object({
  customerId: z.uuid(),
  items: z.array(z.object({ sku: z.string().min(1), qty: z.number().int().positive() })).min(1).max(100),
  coupon: z.string().max(32).optional(),
}).strict();                                       // reject unknown fields
export type CreateOrder = z.infer&lt;typeof CreateOrder&gt;;

const parsed = CreateOrder.safeParse(req.body);
if (!parsed.success) return reply.code(400).send({ error: z.prettifyError(parsed.error) });

// 3) LLM tool arguments: the model is an untrusted client
const RefundArgs = z.object({ orderId: z.string().regex(/^ord_[a-z0-9]{12}$/),
                              amountCents: z.number().int().positive().max(50_000) });
const tool = { name: "refund_order", description: "Refund part of an order",
               input_schema: z.toJSONSchema(RefundArgs) };       // JSON Schema for the LLM API
const args = RefundArgs.parse(toolCall.input);   // validate what came BACK before acting</pre>`;

const TS_HTTP = `<pre>import { Agent, fetch, interceptors } from "undici";

// Node's global fetch IS undici. A dedicated Agent gives you pool + keep-alive control.
const upstream = new Agent({
  connections: 64,              // max sockets per origin
  keepAliveTimeout: 4_000,      // must be SHORTER than the server's idle timeout
  connect: { timeout: 2_000 },
}).compose(interceptors.retry({ maxRetries: 2, minTimeout: 200, maxTimeout: 2_000,
  methods: ["GET", "HEAD", "PUT", "DELETE"],          // idempotent only
  statusCodes: [429, 502, 503, 504] }));

const res = await fetch("https://pricing.internal/v1/quote", {
  method: "POST",
  headers: { "content-type": "application/json", "idempotency-key": key },
  body: JSON.stringify(input),
  dispatcher: upstream,
  signal: AbortSignal.timeout(3_000),    // whole request deadline; fetch has none by default
});
if (!res.ok) { await res.body?.cancel(); throw new Error("pricing " + res.status); }
const quote = Quote.parse(await res.json());          // zod again: responses are input too</pre>`;

const TS_PINO = `<pre>import pino from "pino";

export const log = pino({
  level: process.env.LOG_LEVEL ?? "info",
  base: { svc: "orders-api" },
  redact: { paths: ["req.headers.authorization", "req.headers.cookie", "*.password", "*.apiKey"],
            censor: "[REDACTED]" },
});
const reqLog = log.child({ requestId, tenantId });   // every line below carries both fields
reqLog.info({ orderId }, "order created");
// {"level":30,"time":1763380000000,"svc":"orders-api","requestId":"r-91","tenantId":"t-7","orderId":"o-1","msg":"order created"}</pre>`;

const TS_OTEL = `<pre>// otel.ts -- loaded BEFORE the app. The start command for an ESM build:
//   node --experimental-loader=@opentelemetry/instrumentation/hook.mjs --import ./dist/otel.js dist/main.js
import { NodeSDK } from "@opentelemetry/sdk-node";
import { getNodeAutoInstrumentations } from "@opentelemetry/auto-instrumentations-node";
import { OTLPTraceExporter } from "@opentelemetry/exporter-trace-otlp-http";

new NodeSDK({
  serviceName: "orders-api",
  traceExporter: new OTLPTraceExporter(),          // OTEL_EXPORTER_OTLP_ENDPOINT
  instrumentations: [getNodeAutoInstrumentations({
    "@opentelemetry/instrumentation-fs": { enabled: false },   // very noisy
  })],
}).start();</pre>
<pre>// Manual span around business logic the auto-instrumentation can't see
import { trace, SpanStatusCode } from "@opentelemetry/api";
const tracer = trace.getTracer("orders");

export async function priceCart(cart: Cart): Promise&lt;number&gt; {
  return tracer.startActiveSpan("price-cart", async (span) =&gt; {
    span.setAttribute("cart.items", cart.items.length);
    try { return await computeTotal(cart); }
    catch (e) { span.recordException(e as Error); span.setStatus({ code: SpanStatusCode.ERROR }); throw e; }
    finally { span.end(); }                        // forget this = span never exported
  });
}</pre>`;

const TS_DATA = `<pre>// Drizzle: SQL-shaped, schema in TS, no codegen step
const rows = await db.select({ id: orders.id, total: orders.totalCents })
  .from(orders).where(and(eq(orders.tenantId, t), gt(orders.createdAt, since))).limit(50);

// Kysely: a typed query builder, nothing more (types from kysely-codegen or by hand)
const rows2 = await kdb.selectFrom("orders").select(["id", "total_cents"])
  .where("tenant_id", "=", t).orderBy("created_at", "desc").limit(50).execute();

// Prisma 6/7: schema.prisma + generated client, the nicest DX for CRUD
const rows3 = await prisma.order.findMany({ where: { tenantId: t }, take: 50,
  include: { items: true } });                     // watch the SQL this generates</pre>
<pre>// Integration test against a real Postgres (vitest + testcontainers)
import { PostgreSqlContainer, type StartedPostgreSqlContainer } from "@testcontainers/postgresql";
import { beforeAll, afterAll, it, expect } from "vitest";

let pg: StartedPostgreSqlContainer;
beforeAll(async () =&gt; { pg = await new PostgreSqlContainer("postgres:17-alpine").start();
                        await migrate(pg.getConnectionUri()); }, 60_000);
afterAll(async () =&gt; { await pg.stop(); });

it("is idempotent on duplicate events", async () =&gt; {
  await handleEvent(evt); await handleEvent(evt);
  expect(await countInvoices(pg.getConnectionUri(), evt.orderId)).toBe(1);
});</pre>`;

const TS_BULL = `<pre>import { Queue, Worker } from "bullmq";
const connection = { host: "redis", port: 6379, maxRetriesPerRequest: null };  // required by Worker

const emails = new Queue("emails", { connection });
await emails.add("welcome", { userId }, {
  jobId: "welcome-" + userId,                       // de-dupe: same id = not added twice
  attempts: 5, backoff: { type: "exponential", delay: 1_000 },
  removeOnComplete: 1_000, removeOnFail: 5_000 });  // or Redis fills up forever

new Worker("emails", async (job) =&gt; sendWelcome(job.data.userId), { connection, concurrency: 20 });
// Redis for BullMQ MUST run with maxmemory-policy noeviction</pre>`;

const TS_SQS = `<pre>import { SQSClient, ReceiveMessageCommand, DeleteMessageCommand,
         type Message, type MessageAttributeValue } from "@aws-sdk/client-sqs";
import { context, propagation, trace, SpanKind, SpanStatusCode,
         type TextMapGetter } from "@opentelemetry/api";
import { z } from "zod";
import pino from "pino";
import { Pool } from "pg";

// ---- config: validated once at boot ----
const env = z.object({
  QUEUE_URL: z.url(),
  AWS_REGION: z.string().min(1),
  DATABASE_URL: z.string().min(1),
  VISIBILITY_SECONDS: z.coerce.number().int().min(10).max(43_200).default(60),
}).parse(process.env);

// ---- the contract: what a message MUST look like ----
const OrderPlaced = z.object({
  eventId: z.uuid(),                    // idempotency key, set by the PRODUCER
  type: z.literal("order.placed"),
  orderId: z.string().min(1),
  amountCents: z.number().int().nonnegative(),
  currency: z.enum(["USD", "EUR", "ILS"]),
});
type OrderPlaced = z.infer&lt;typeof OrderPlaced&gt;;

const log = pino({ base: { svc: "invoice-consumer" } });
const tracer = trace.getTracer("invoice-consumer");
const sqs = new SQSClient({ region: env.AWS_REGION, maxAttempts: 5 });
const db = new Pool({ connectionString: env.DATABASE_URL, max: 10 });

// W3C traceparent travels in SQS message attributes (max 10 attributes per message)
type Attrs = Record&lt;string, MessageAttributeValue&gt;;
const getter: TextMapGetter&lt;Attrs&gt; = {
  keys: (c) =&gt; Object.keys(c),
  get: (c, k) =&gt; c[k]?.StringValue,
};

class PoisonMessage extends Error {}

function parse(msg: Message): OrderPlaced {
  let raw: unknown;
  try { raw = JSON.parse(msg.Body ?? ""); } catch { throw new PoisonMessage("body is not JSON"); }
  const r = OrderPlaced.safeParse(raw);
  if (!r.success) throw new PoisonMessage(z.prettifyError(r.error));
  return r.data;
}

// Exactly-once EFFECT on top of at-least-once delivery:
// dedupe row + business write in ONE transaction.
async function apply(evt: OrderPlaced): Promise&lt;"done" | "duplicate"&gt; {
  const c = await db.connect();
  try {
    await c.query("BEGIN");
    const ins = await c.query(
      "INSERT INTO processed_events (event_id, processed_at) VALUES ($1, now()) ON CONFLICT DO NOTHING",
      [evt.eventId]);
    if (ins.rowCount === 0) { await c.query("ROLLBACK"); return "duplicate"; }
    await c.query("INSERT INTO invoices (order_id, amount_cents, currency) VALUES ($1, $2, $3)",
      [evt.orderId, evt.amountCents, evt.currency]);
    await c.query("COMMIT");
    return "done";
  } catch (e) { await c.query("ROLLBACK"); throw e; }
  finally { c.release(); }
}

async function handle(msg: Message): Promise&lt;void&gt; {
  const parent = propagation.extract(context.active(), (msg.MessageAttributes ?? {}) as Attrs, getter);
  await tracer.startActiveSpan("invoice-queue process", {
    kind: SpanKind.CONSUMER,
    attributes: { "messaging.system": "aws_sqs", "messaging.message.id": msg.MessageId ?? "",
                  "messaging.operation.type": "process" },
  }, parent, async (span) =&gt; {
    const mlog = log.child({ messageId: msg.MessageId, traceId: span.spanContext().traceId,
                             receiveCount: msg.Attributes?.ApproximateReceiveCount });
    try {
      const evt = parse(msg);
      const outcome = await apply(evt);
      span.setAttribute("app.outcome", outcome);
      mlog.info({ eventId: evt.eventId, outcome }, "processed");
      // delete ONLY after the commit; a crash before this line = redelivery = dedupe row catches it
      await sqs.send(new DeleteMessageCommand({ QueueUrl: env.QUEUE_URL, ReceiptHandle: msg.ReceiptHandle! }));
    } catch (e) {
      span.recordException(e as Error);
      span.setStatus({ code: SpanStatusCode.ERROR });
      // Not deleted: becomes visible again after the timeout; after maxReceiveCount the
      // queue's redrive policy moves it to the DLQ. Poison messages get there the same way.
      mlog.error({ err: e, poison: e instanceof PoisonMessage }, "processing failed");
    } finally { span.end(); }
  });
}

let stopping = false;
process.on("SIGTERM", () =&gt; { stopping = true; log.info("draining"); });

while (!stopping) {
  const { Messages = [] } = await sqs.send(new ReceiveMessageCommand({
    QueueUrl: env.QUEUE_URL,
    MaxNumberOfMessages: 10,             // batch: fewer API calls, lower cost
    WaitTimeSeconds: 20,                 // long polling: no busy loop of empty receives
    VisibilityTimeout: env.VISIBILITY_SECONDS,   // &gt; worst-case processing time
    MessageAttributeNames: ["All"],
    MessageSystemAttributeNames: ["ApproximateReceiveCount"],
  }));
  await Promise.allSettled(Messages.map(handle));   // finish the in-flight batch, then re-check
}
await db.end();                          // terminationGracePeriodSeconds must be &gt; 20s poll + batch</pre>`;

/* ================================================================== */
INFRA.lessons.push({
  id: "ml-llm-library-map",
  track: "ai",
  order: 15,
  icon: "🧱",
  level: 2,
  minutes: 18,
  title: { en: "The ML and LLM Library Map for Infra Engineers", he: "מפת ספריות ה-ML וה-LLM למהנדסי תשתיות" },
  tldr: {
    en: "AI services are a stack of Python (and some TS) libraries: NumPy and pandas at the bottom, scikit-learn and PyTorch for models, Hugging Face for weights and tokenizers, vLLM or SGLang to serve, SDKs and frameworks to call them, OpenTelemetry to watch them. You don't need to train models to run them well; you need to know which layer pulls in CUDA, which file format executes code on load, and what to pin.",
    he: "שירות AI הוא ערימה של ספריות Python (וקצת TS): NumPy ו-pandas בתחתית, scikit-learn ו-PyTorch למודלים, Hugging Face למשקולות ול-tokenizers, vLLM או SGLang להגשה, SDKs ו-frameworks כדי לקרוא להם, ו-OpenTelemetry כדי לראות מה קורה. לא צריך לאמן מודלים כדי להריץ אותם טוב. צריך לדעת איזו שכבה מושכת CUDA, איזה פורמט קובץ מריץ קוד כשטוענים אותו, ומה לנעול גרסה."
  },
  intro: {
    en: `<p>A data scientist hands you a repository and says: "It works on my machine, please put it in the cluster." The requirements file lists 40 packages, the image is 9 GB, and the Pod crashes with <code>CUDA driver version is insufficient for CUDA runtime version</code>. You don't know what half of the packages do.</p>
<p>You don't need to train models to fix this. You need a map: which library sits on which, which layer brings in the GPU, and which file can hurt you. We'll go up the stack from the bottom, one layer at a time. By the end you'll be able to read such a requirements file, explain why the Pod crashed, and build an image that is small, pinned and scanned.</p>`,
    he: `<p>data scientist נותן לך repository ואומר: "אצלי זה עובד, תעלה את זה ל-cluster." בקובץ ה-requirements יש 40 חבילות, ה-image שוקל 9 GB, וה-Pod קורס עם <code>CUDA driver version is insufficient for CUDA runtime version</code>. אתה לא יודע מה חצי מהחבילות עושות.</p>
<p>כדי לתקן את זה לא צריך לדעת לאמן מודלים. צריך מפה: איזו ספרייה יושבת על איזו, איזו שכבה מביאה את ה-GPU, ואיזה קובץ יכול להזיק לך. נעלה בערימה מלמטה, שכבה אחרי שכבה. בסוף תוכל לקרוא קובץ requirements כזה, להסביר למה ה-Pod קרס, ולבנות image קטן, נעול וסרוק.</p>`
  },
  analogy: {
    en: "Think of a restaurant kitchen. NumPy is the knife set, pandas the prep station, PyTorch the industrial oven that only runs on a specific gas pressure (the CUDA driver). Hugging Face is the supplier who delivers ingredients, sometimes sealed (safetensors), sometimes in an unlabeled box that might contain a live animal (pickle). vLLM is the line cook plating 200 dishes at once, and the SDKs are the waiters. Your job is not to cook. It is to make sure the gas pressure matches the oven, nothing enters the kitchen unsealed, and you know which station is slow.",
    he: "תחשוב על מטבח של מסעדה. NumPy זה סט הסכינים, pandas עמדת ההכנה, ו-PyTorch הוא התנור התעשייתי שעובד רק בלחץ גז מסוים (ה-driver של CUDA). Hugging Face הוא הספק שמביא את חומרי הגלם: לפעמים באריזה אטומה (safetensors), לפעמים בקופסה בלי תווית שאולי יש בה חיה (pickle). vLLM הוא הטבח בפס שמוציא 200 מנות במקביל, וה-SDKs הם המלצרים. התפקיד שלך הוא לא לבשל. התפקיד שלך הוא לוודא שלחץ הגז מתאים לתנור, ששום דבר לא נכנס למטבח בלי אריזה אטומה, ושאתה יודע איזו עמדה איטית."
  },
  sections: [
    {
      h: { en: "Layer 1: NumPy, pandas, scikit-learn (classic ML)", he: "שכבה 1: NumPy, pandas, scikit-learn (ML קלאסי)" },
      body: {
        en: `<p>At the bottom there's no GPU at all. <strong>NumPy</strong> is the n-dimensional array that everything else is built on: one contiguous block of memory, plus fast C and Fortran routines (BLAS) that work on it. <strong>pandas</strong> adds a table, the DataFrame, on top of NumPy or Arrow. <strong>scikit-learn</strong> is classic machine learning, such as regression, trees and clustering. It still powers most fraud, churn and ranking models, and it runs fine on CPU.</p>
<p>These libraries are stable and well documented, and each one still has its own way to surprise the person who runs it:</p>
<table>
<tr><th>Library</th><th>What infra cares about</th></tr>
<tr><td>NumPy</td><td>Ships its own OpenBLAS, which by default starts one thread per core. Ten workers on a 64-core node = 640 threads fighting. Set <code>OMP_NUM_THREADS</code> / <code>OPENBLAS_NUM_THREADS</code> to the CPU limit.</td></tr>
<tr><td>pandas</td><td>Loads the whole table into RAM, often 2-5x the file size. A 4 GB Parquet file can OOMKill a 8 Gi pod. Pin the major: pandas 2 to 3 changed defaults (copy-on-write, string dtype).</td></tr>
<tr><td>scikit-learn</td><td>Models are saved with pickle/joblib. A model trained on 1.5 may refuse to load, or load and behave differently, on 1.7. Pin training and serving to the same version.</td></tr>
</table>
<p>In short: threads, memory, versions. The next sample shows all three libraries in one small program that trains a churn model. Look at how it saves the model, because it does so twice, in two very different formats:</p>
${PY_SKLEARN}
<p>The first file, <code>model.joblib</code>, needs Python and a matching version of scikit-learn. The second one, <code>model.onnx</code>, describes the model as a graph of operations. The last three lines run it with <code>onnxruntime</code> alone, without scikit-learn or pandas in the image.</p>
<p>Size isn't the main reason to prefer the second format. <code>pickle</code>, <code>joblib</code> and old PyTorch <code>.bin</code>/<code>.pt</code> files are not data. They are a small program that Python runs to rebuild the object, so loading one from an untrusted source is remote code execution. This is the whole attack:</p>
${PY_PICKLE}
<p>Nobody called a method on the object. <code>pickle.load</code> itself ran the shell command, before your code had a chance to check anything.</p>
<p>There are safer formats. <strong>ONNX</strong> is only a graph, and it runs even from Node or Go. <code>skops</code> stores scikit-learn models with an allow-list of types, and <code>safetensors</code> holds neural network weights. If you must accept pickles, scan them (<code>modelscan</code>, <code>picklescan</code>), and load only artifacts that your own pipeline signed.</p>
<p>So far everything ran on a CPU. The crash from our story lives one layer up.</p>`,
        he: `<p>בתחתית אין GPU בכלל. <strong>NumPy</strong> הוא המערך ה-n-ממדי שכל השאר בנוי עליו: בלוק זיכרון אחד רציף, ועוד רוטינות מהירות ב-C וב-Fortran (שנקראות BLAS) שעובדות עליו. <strong>pandas</strong> מוסיף טבלה, ה-DataFrame, מעל NumPy או Arrow. <strong>scikit-learn</strong> הוא ML קלאסי: רגרסיה, עצים, clustering. הוא עדיין מריץ את רוב המודלים של fraud, churn ו-ranking, והוא רץ טוב על CPU.</p>
<p>הספריות האלה יציבות ומתועדות היטב, ועדיין לכל אחת יש דרך משלה להפתיע את מי שמריץ אותה:</p>
<table>
<tr><th>ספרייה</th><th>מה מעניין את התשתיות</th></tr>
<tr><td>NumPy</td><td>מגיעה עם OpenBLAS משלה, שכברירת מחדל פותח thread לכל core. עשרה workers על node עם 64 cores זה 640 threads שנלחמים זה בזה. תגדיר <code>OMP_NUM_THREADS</code> ו-<code>OPENBLAS_NUM_THREADS</code> לפי ה-CPU limit.</td></tr>
<tr><td>pandas</td><td>טוען את כל הטבלה ל-RAM, הרבה פעמים פי 2-5 מגודל הקובץ. קובץ Parquet של 4 GB יכול לגרום ל-OOMKill ב-Pod עם 8 Gi. תנעל את ה-major: המעבר מ-pandas 2 ל-3 שינה defaults (copy-on-write, string dtype).</td></tr>
<tr><td>scikit-learn</td><td>מודלים נשמרים עם pickle/joblib. מודל שאומן ב-1.5 יכול לסרב להיטען ב-1.7, או להיטען ולהתנהג אחרת. תנעל את אותה גרסה ב-training וב-serving.</td></tr>
</table>
<p>בקיצור: threads, זיכרון, גרסאות. הדוגמה הבאה מראה את שלוש הספריות בתוכנית קטנה אחת שמאמנת מודל churn. שים לב איך היא שומרת את המודל, כי היא עושה את זה פעמיים, בשני פורמטים שונים מאוד:</p>
${PY_SKLEARN}
<p>הקובץ הראשון, <code>model.joblib</code>, דורש Python ו-scikit-learn בגרסה מתאימה. השני, <code>model.onnx</code>, מתאר את המודל כגרף של פעולות. שלוש השורות האחרונות מריצות אותו עם <code>onnxruntime</code> בלבד, בלי scikit-learn ובלי pandas בתוך ה-image.</p>
<p>הגודל הוא לא הסיבה העיקרית להעדיף את הפורמט השני. קבצי <code>pickle</code>, <code>joblib</code> וקבצי <code>.bin</code>/<code>.pt</code> ישנים של PyTorch הם לא data. הם תוכנית קטנה ש-Python מריץ כדי לבנות מחדש את האובייקט, ולכן לטעון קובץ כזה ממקור לא מהימן זה remote code execution. הנה כל המתקפה:</p>
${PY_PICKLE}
<p>אף אחד לא קרא למתודה של האובייקט. הפונקציה <code>pickle.load</code> עצמה הריצה את פקודת ה-shell, לפני שלקוד שלך הייתה הזדמנות לבדוק משהו.</p>
<p>יש פורמטים בטוחים יותר. <strong>ONNX</strong> הוא רק גרף, ואפשר להריץ אותו אפילו מ-Node או מ-Go. <code>skops</code> שומר מודלים של scikit-learn עם allow-list של טיפוסים, ו-<code>safetensors</code> מחזיק משקולות של רשתות נוירונים. אם אין ברירה וצריך לקבל pickles, סרוק אותם (עם <code>modelscan</code> או <code>picklescan</code>), וטען רק artifacts שה-pipeline שלך חתם עליהם.</p>
<p>עד כאן הכול רץ על CPU. הקריסה מהסיפור שלנו גרה שכבה אחת למעלה.</p>`
      }
    },
    {
      h: { en: "Layer 2: PyTorch and the CUDA version matrix", he: "שכבה 2: PyTorch ומטריצת הגרסאות של CUDA" },
      body: {
        en: `<p><strong>PyTorch</strong> gives you three things: tensors (NumPy-like arrays that can live on a GPU), autograd (it computes the gradients for training), and a huge library of GPU kernels, the small programs that run on the card. CUDA is NVIDIA's platform for running them.</p>
<p>There's also <code>torch.compile</code>. It traces your model and generates fused kernels, often 1.3-2x faster, at the price of a slow first call. (It uses Triton the compiler, which has nothing to do with Triton the server that we'll meet later.) In the sample, look at the comment under the first <code>print</code>:</p>
${PY_TORCH}
<p>That one line of output tells you the PyTorch build, the CUDA runtime it brings, whether it sees a GPU, and the architecture of that GPU. It's the first thing to run in any GPU image. Notice <code>weights_only=True</code> as well: it's PyTorch's protection against the pickle problem from the previous section.</p>
<p>Why do you need all four values? Because <strong>four versions have to line up</strong>, and they live in different places with different owners:</p>
<table>
<tr><th>Piece</th><th>Where it lives</th><th>Rule</th></tr>
<tr><td>NVIDIA driver</td><td>The node (host), injected by the container toolkit</td><td>Must be new enough for the CUDA runtime: CUDA 12.x needs driver 525+ (with minor-version compatibility), CUDA 13 needs 580+</td></tr>
<tr><td>CUDA runtime + cuDNN, NCCL</td><td>Inside the PyTorch wheel (the <code>nvidia-*</code> pip packages) or the base image</td><td>Chosen by the wheel tag: <code>+cu126</code>, <code>+cu128</code>, <code>+cu130</code></td></tr>
<tr><td>PyTorch build</td><td>Your image</td><td>Compiled for a list of GPU architectures (sm_80, sm_90, sm_100...)</td></tr>
<tr><td>GPU</td><td>The node</td><td>Newer GPUs need a build that includes their architecture: Blackwell needs CUDA 12.8+ builds</td></tr>
</table>
<p>Now the errors make sense. <code>CUDA driver version is insufficient for CUDA runtime version</code> means that the image is newer than the driver on the node. That's our crash: the image was built for a newer CUDA than the node pool supports. <code>no kernel image is available for execution on the device</code> means that the wheel was compiled without the architecture of your GPU. And if <code>torch.cuda.is_available()</code> returns <code>False</code>, someone may have run <code>pip install torch</code> without the CUDA index and got a different build.</p>
<p>One trap when you check: the "CUDA Version" that <code>nvidia-smi</code> prints is the <em>maximum</em> the driver supports, not what is installed.</p>
<p>This layer also explains the 9 GB. PyTorch with CUDA and its NVIDIA dependencies takes about 3-4 GB installed. Start from a <code>-devel</code> CUDA image, add transformers, a serving engine and a few "just in case" tools, and you land at 5-10 GB. Every new GPU node then spends minutes pulling the image, and that kills autoscaling. We'll build a smaller one at the end, and <a href="#/lesson/container-slim-images">slim images</a> covers the general technique.</p>
<p>PyTorch can run a model. Where does the model itself come from?</p>`,
        he: `<p><strong>PyTorch</strong> נותן שלושה דברים: tensors (מערכים בסגנון NumPy שיכולים לשבת על GPU), autograd (שמחשב את הגרדיאנטים בשביל האימון), וספרייה ענקית של GPU kernels, התוכניות הקטנות שרצות על הכרטיס. CUDA היא הפלטפורמה של NVIDIA שמריצה אותן.</p>
<p>יש גם את <code>torch.compile</code>. הוא עוקב אחרי המודל ומייצר kernels מאוחדים, הרבה פעמים מהירים פי 1.3-2, והמחיר הוא קריאה ראשונה איטית. (הוא משתמש ב-Triton הקומפיילר, שאין לו שום קשר ל-Triton השרת שנפגוש בהמשך.) בדוגמה, הסתכל על ההערה מתחת ל-<code>print</code> הראשון:</p>
${PY_TORCH}
<p>שורת הפלט הזאת מספרת איזה build של PyTorch יש, איזה CUDA runtime הוא מביא, האם הוא רואה GPU, ומה הארכיטקטורה של אותו GPU. זה הדבר הראשון להריץ בכל image של GPU. שים לב גם ל-<code>weights_only=True</code>: זאת ההגנה של PyTorch מפני בעיית ה-pickle מהחלק הקודם.</p>
<p>למה צריך את כל ארבעת הערכים? כי <strong>ארבע גרסאות חייבות להתאים</strong>, והן יושבות במקומות שונים אצל בעלים שונים:</p>
<table>
<tr><th>רכיב</th><th>איפה הוא יושב</th><th>הכלל</th></tr>
<tr><td>NVIDIA driver</td><td>על ה-node (ה-host), מוזרק ע"י ה-container toolkit</td><td>חייב להיות חדש מספיק ל-CUDA runtime: CUDA 12.x צריך driver 525+ (עם minor-version compatibility), CUDA 13 צריך 580+</td></tr>
<tr><td>CUDA runtime, cuDNN, NCCL</td><td>בתוך ה-wheel של PyTorch (חבילות ה-pip של <code>nvidia-*</code>) או ב-base image</td><td>נקבע לפי ה-tag של ה-wheel: <code>+cu126</code>, <code>+cu128</code>, <code>+cu130</code></td></tr>
<tr><td>ה-build של PyTorch</td><td>ה-image שלך</td><td>מקומפל לרשימה של ארכיטקטורות GPU (sm_80, sm_90, sm_100...)</td></tr>
<tr><td>GPU</td><td>ה-node</td><td>GPU חדש צריך build שכולל את הארכיטקטורה שלו: Blackwell צריך builds של CUDA 12.8 ומעלה</td></tr>
</table>
<p>עכשיו השגיאות מובנות. <code>CUDA driver version is insufficient for CUDA runtime version</code> אומר שה-image חדש יותר מה-driver שעל ה-node. זאת הקריסה שלנו: ה-image נבנה ל-CUDA חדש יותר ממה שה-node pool תומך בו. <code>no kernel image is available for execution on the device</code> אומר שה-wheel קומפל בלי הארכיטקטורה של ה-GPU שלך. ואם <code>torch.cuda.is_available()</code> מחזיר <code>False</code>, אולי מישהו הריץ <code>pip install torch</code> בלי ה-index של CUDA וקיבל build אחר.</p>
<p>מלכודת אחת כשבודקים: ה-"CUDA Version" שמופיע ב-<code>nvidia-smi</code> הוא ה<em>מקסימום</em> שה-driver תומך בו, לא מה שמותקן.</p>
<p>השכבה הזאת מסבירה גם את ה-9 GB. PyTorch עם CUDA ועם התלויות של NVIDIA תופס בערך 3-4 GB אחרי התקנה. התחל מ-image של CUDA מסוג <code>-devel</code>, הוסף transformers, מנוע serving וכמה כלים "ליתר ביטחון", והגעת ל-5-10 GB. כל GPU node חדש מבזבז אז דקות על משיכת ה-image, וזה הורג את ה-autoscaling. בסוף השיעור נבנה image קטן יותר, והטכניקה הכללית נמצאת בשיעור על <a href="#/lesson/container-slim-images">images רזים</a>.</p>
<p>PyTorch יודע להריץ מודל. מאיפה מגיע המודל עצמו?</p>`
      }
    },
    {
      h: { en: "Layer 3: Hugging Face (transformers, tokenizers, datasets, the Hub, safetensors)", he: "שכבה 3: Hugging Face (transformers, tokenizers, datasets, ה-Hub, safetensors)" },
      body: {
        en: `<p>Usually from Hugging Face. The name covers several separate things, and each one touches infrastructure in a different way:</p>
<ul>
<li><strong>transformers</strong> holds the Python definitions of hundreds of model architectures, with loaders such as <code>AutoModel</code> and <code>AutoTokenizer</code>. Version 5 went PyTorch-only, and it positions itself as the reference definition that engines like vLLM and SGLang build on.</li>
<li><strong>tokenizers</strong> splits text into tokens, and it's written in Rust. Token counts drive cost, context limits and rate limits, so this is the library that your gateway uses to count before sending.</li>
<li><strong>datasets</strong> gives Arrow-backed datasets with memory-mapping and streaming. Its cache silently fills node disks (<code>~/.cache/huggingface</code>).</li>
<li><strong>The Hub</strong> stores weights, configs and tokenizers in git-like repos, each with commit SHAs. Treat it like a public package registry: pin, mirror, scan.</li>
<li><strong>safetensors</strong> is a weights format: a JSON header plus raw tensor bytes. Loading it can't run code, and it can be memory-mapped (fast, zero-copy). Prefer it over <code>.bin</code> (pickle) every time.</li>
</ul>
<p>The next two samples load a model in a way you can defend. The first is the Python side, and the second downloads the weights ahead of time. Look for the three arguments that protect you: <code>revision</code>, <code>use_safetensors</code> and <code>trust_remote_code</code>.</p>
${PY_HF}
<p>With a commit SHA you get the same files tomorrow. With <code>HF_HUB_OFFLINE=1</code> the Pod never downloads at startup, so an outage of the Hub, or a change in it, can't reach production.</p>
<blockquote>⚠️ Production tip: <code>trust_remote_code=True</code> downloads and runs Python from the model repo at load time. Treat it like <code>curl | bash</code>, and allow it only for repos that you mirrored, reviewed and pinned to a SHA. Tokenizers and chat templates deserve the same care: when one changes under a moving <code>main</code>, the model "gets worse" overnight and nobody deployed anything.</blockquote>
<p>We can load a model now. But this program answers one prompt at a time, and you have thousands of users.</p>`,
        he: `<p>בדרך כלל מ-Hugging Face. השם הזה מכסה כמה דברים נפרדים, וכל אחד מהם נוגע בתשתית אחרת:</p>
<ul>
<li><strong>transformers</strong> מחזיק את ההגדרות ב-Python של מאות ארכיטקטורות מודל, עם loaders כמו <code>AutoModel</code> ו-<code>AutoTokenizer</code>. גרסה 5 עברה ל-PyTorch בלבד, והיא מציגה את עצמה כהגדרת הייחוס שמנועים כמו vLLM ו-SGLang נבנים עליה.</li>
<li><strong>tokenizers</strong> מפרק טקסט ל-tokens, והוא כתוב ב-Rust. מספר ה-tokens קובע את העלות, את גבולות ה-context ואת ה-rate limits, ולכן זאת הספרייה שה-gateway שלך סופר איתה לפני שליחה.</li>
<li><strong>datasets</strong> נותן datasets מבוססי Arrow עם memory-mapping ו-streaming. ה-cache שלו ממלא בשקט את הדיסקים של ה-nodes (בתיקייה <code>~/.cache/huggingface</code>).</li>
<li><strong>ה-Hub</strong> מאחסן משקולות, configs ו-tokenizers ב-repos בסגנון git, ולכל אחד יש commit SHA. התייחס אליו כמו ל-registry ציבורי של חבילות: נעל גרסה, עשה mirror, סרוק.</li>
<li><strong>safetensors</strong> הוא פורמט של משקולות: header של JSON ואחריו bytes גולמיים של tensors. הטעינה שלו לא יכולה להריץ קוד, ואפשר לעשות לו memory-map (מהיר, zero-copy). העדף אותו תמיד על פני <code>.bin</code> (שהוא pickle).</li>
</ul>
<p>שתי הדוגמאות הבאות טוענות מודל בדרך שאפשר להגן עליה. הראשונה היא הצד של Python, והשנייה מורידה את המשקולות מראש. חפש את שלושת הארגומנטים שמגינים עליך: <code>revision</code>, <code>use_safetensors</code> ו-<code>trust_remote_code</code>.</p>
${PY_HF}
<p>עם commit SHA תקבל גם מחר את אותם קבצים. עם <code>HF_HUB_OFFLINE=1</code> ה-Pod אף פעם לא מוריד כלום בעלייה, ולכן תקלה ב-Hub, או שינוי בו, לא מגיעים ל-production.</p>
<blockquote>⚠️ טיפ מ-production: עם <code>trust_remote_code=True</code> יורד Python מה-repo של המודל ורץ בזמן הטעינה. התייחס לזה כמו ל-<code>curl | bash</code>, ואשר את זה רק ל-repos שעשית להם mirror, בדקת ונעלת ל-SHA. גם tokenizers ו-chat templates דורשים את אותה זהירות: כשאחד מהם משתנה מתחת ל-<code>main</code> שזז, המודל "נהיה גרוע" בלילה, ואף אחד לא עשה deploy.</blockquote>
<p>עכשיו אנחנו יודעים לטעון מודל. אבל התוכנית הזאת עונה על prompt אחד בכל פעם, ולך יש אלפי משתמשים.</p>`
      }
    },
    {
      h: { en: "Layer 4: serving engines", he: "שכבה 4: מנועי serving" },
      body: {
        en: `<p>A serving engine is the server around the model. It keeps the weights on the GPU, runs many requests together in a batch, and manages the KV cache, the GPU memory that remembers the tokens of every running request. The names below come up in every discussion, and they don't compete for the same job:</p>
<table>
<tr><th>Engine</th><th>Use it for</th><th>Infra notes</th></tr>
<tr><td><strong>vLLM</strong></td><td>The default open-source LLM server</td><td>OpenAI-compatible API, Prometheus <code>/metrics</code>, takes over 90% of the GPU memory at start by default and uses what is left after the weights for the KV cache (so the GPU always "looks full"). Large image, frequent releases: pin and test upgrades.</td></tr>
<tr><td><strong>SGLang</strong></td><td>Shared-prefix, agentic and structured-output heavy traffic</td><td>Same API shape; strong prefix reuse. Swap-in alternative to vLLM, benchmark both on your traffic.</td></tr>
<tr><td><strong>TGI</strong> (Hugging Face)</td><td>Existing deployments only</td><td>In maintenance mode since late 2025, and its repository is now archived (read-only). Hugging Face itself recommends vLLM or SGLang. Plan a migration.</td></tr>
<tr><td><strong>Triton Inference Server</strong> (NVIDIA)</td><td>Many model types in one server: ONNX, TensorRT, PyTorch, Python backends</td><td>Model repository on disk or S3, dynamic batching, gRPC/HTTP. Common for classic ML and vision. NVIDIA now calls it Dynamo-Triton.</td></tr>
<tr><td><strong>llama.cpp / Ollama</strong></td><td>Laptops, CI, edge, CPU or Apple silicon</td><td>Quantized GGUF files, tiny footprint. Not built for multi-tenant high throughput; fine for dev and on-device.</td></tr>
</table>
<p>For a new LLM service, the real choice is between the first two rows. The last row is for your laptop. Look at how alike the commands are, and at the single <code>curl</code> at the end:</p>
${SERVE_CMDS}
<p>One request works against all of them, because they all speak the OpenAI API shape. So the application can switch engines by changing a base URL, and that's the seam where an <a href="#/lesson/ai-gateway-design">AI gateway</a> sits. GPU sizing, KV cache and batching have their own lessons: <a href="#/lesson/ai-llm-serving">serving LLMs</a> and <a href="#/lesson/k8s-gpu-inference">GPU inference on Kubernetes</a>.</p>
<p>From here up there's no GPU anymore. There's only code that sends HTTP requests, and it fails in more familiar ways.</p>`,
        he: `<p>מנוע serving הוא השרת שמסביב למודל. הוא מחזיק את המשקולות על ה-GPU, מריץ הרבה בקשות ביחד ב-batch, ומנהל את ה-KV cache, הזיכרון ב-GPU שזוכר את ה-tokens של כל בקשה שרצה. השמות שבטבלה עולים בכל דיון, והם לא מתחרים על אותו תפקיד:</p>
<table>
<tr><th>מנוע</th><th>מתי משתמשים</th><th>הערות תשתית</th></tr>
<tr><td><strong>vLLM</strong></td><td>ברירת המחדל לשרת LLM בקוד פתוח</td><td>API תואם OpenAI, <code>/metrics</code> של Prometheus, כברירת מחדל תופס בעלייה יותר מ-90% מזיכרון ה-GPU, ומה שנשאר אחרי המשקולות הולך ל-KV cache (לכן ה-GPU תמיד "נראה מלא"). image גדול, releases תכופים: לנעול גרסה ולבדוק upgrades.</td></tr>
<tr><td><strong>SGLang</strong></td><td>תעבורה עם prefixes משותפים, agents ו-structured output</td><td>אותו API; שימוש חוזר חזק ב-prefix. חלופה ל-vLLM שאפשר להחליף, תעשה benchmark לשניהם על התעבורה שלך.</td></tr>
<tr><td><strong>TGI</strong> (Hugging Face)</td><td>רק ל-deployments קיימים</td><td>ב-maintenance mode מסוף 2025, וה-repository כבר בארכיון (לקריאה בלבד). ב-Hugging Face עצמם ממליצים על vLLM או SGLang. תכנן מיגרציה.</td></tr>
<tr><td><strong>Triton Inference Server</strong> (NVIDIA)</td><td>הרבה סוגי מודלים בשרת אחד: ONNX, TensorRT, PyTorch, backends של Python</td><td>Model repository על דיסק או S3, dynamic batching, gRPC/HTTP. נפוץ ל-ML קלאסי ול-vision. היום NVIDIA קוראת לו Dynamo-Triton.</td></tr>
<tr><td><strong>llama.cpp / Ollama</strong></td><td>לפטופים, CI, edge, CPU או Apple silicon</td><td>קבצי GGUF מכווצים (quantized), footprint קטן. לא בנוי ל-throughput גבוה עם הרבה tenants; מצוין ל-dev ול-on-device.</td></tr>
</table>
<p>לשירות LLM חדש, הבחירה האמיתית היא בין שתי השורות הראשונות. השורה האחרונה היא בשביל הלפטופ שלך. שים לב כמה הפקודות דומות, ול-<code>curl</code> היחיד שבסוף:</p>
${SERVE_CMDS}
<p>בקשה אחת עובדת מול כולם, כי כולם מדברים בצורה של ה-API של OpenAI. לכן האפליקציה יכולה להחליף מנוע בשינוי של base URL, וזה בדיוק התפר שעליו יושב <a href="#/lesson/ai-gateway-design">AI gateway</a>. לגודל ה-GPU, ל-KV cache ול-batching יש שיעורים משלהם: <a href="#/lesson/ai-llm-serving">הגשת LLMs</a> ו-<a href="#/lesson/k8s-gpu-inference">inference עם GPU על Kubernetes</a>.</p>
<p>מכאן ולמעלה אין יותר GPU. יש רק קוד ששולח בקשות HTTP, והוא נכשל בדרכים מוכרות יותר.</p>`
      }
    },
    {
      h: { en: "Layers 5-6: the app layer and observability", he: "שכבות 5-6: שכבת האפליקציה ו-observability" },
      body: {
        en: `<p>These are the packages the application developers import. In the last column, notice that most of the risks are ordinary ones: timeouts, dependencies, state and secrets:</p>
<table>
<tr><th>Library</th><th>What it is</th><th>What infra cares about</th></tr>
<tr><td><code>openai</code>, <code>anthropic</code> SDKs (Python and TS)</td><td>Thin typed clients for the provider APIs</td><td>Built-in retries (default 2) with backoff, a default timeout of 10 minutes (set your own), streaming over SSE. The <code>openai</code> client also talks to vLLM, SGLang, Ollama and most gateways via <code>base_url</code>.</td></tr>
<tr><td>LangChain / LangGraph (1.x)</td><td>LangChain: integrations and a standard agent loop. LangGraph: agents as durable state graphs with checkpoints</td><td>Dependency sprawl (pin each <code>langchain-*</code> integration package). LangGraph checkpointers need a real store (Postgres), not memory, in production.</td></tr>
<tr><td>LlamaIndex</td><td>Data and RAG framework: loaders, indexes, query engines, workflows</td><td>Loaders pull many parsers (PDF, Office); ingestion jobs are memory-hungry batch workloads.</td></tr>
<tr><td>MCP SDKs (<code>@modelcontextprotocol/sdk</code>, Python <code>mcp</code>)</td><td>Build MCP servers and clients that expose tools to agents</td><td>Each server is a service with auth, egress and secrets; see <code>ai-mcp-servers</code>.</td></tr>
</table>
<p>The timeout matters most. A default of 10 minutes means that one stuck provider can hold your workers for 10 minutes each. In the sample, both clients set their own values, and the first one talks to our vLLM server and not to OpenAI:</p>
${PY_APP}
<p>Both calls return a <code>usage</code> object with token counts. That's the number you pay for, so it should reach your monitoring. OpenTelemetry has <strong>GenAI semantic conventions</strong>, agreed names for spans and metrics of model calls. They are still marked "development", so names can still move. Instrumentations exist for the openai SDK, for vLLM and for the frameworks, and a span looks like this:</p>
${OTEL_GENAI}
<p>Now you can ask which service used how many tokens, on which model, and how long it took, with the same tools you use for any other call.</p>
<p>If you also want to see prompts, evals and cost per user, there's <strong>Langfuse</strong>, an open-source LLM observability product whose current SDKs are built on OpenTelemetry. Self-hosted, it needs Postgres, ClickHouse, Redis and object storage, so it's a real stateful service to run. Prompts and completions are sensitive data: decide on redaction and retention before you turn it on.</p>
<p>That's the whole map. What's left is to stop it from moving under your feet.</p>`,
        he: `<p>אלה החבילות שמפתחי האפליקציה עושים להן import. שים לב בעמודה האחרונה שרוב הסיכונים רגילים לגמרי: timeouts, תלויות, state ו-secrets:</p>
<table>
<tr><th>ספרייה</th><th>מה זה</th><th>מה מעניין את התשתיות</th></tr>
<tr><td>ה-SDKs של <code>openai</code> ו-<code>anthropic</code> (Python ו-TS)</td><td>clients דקים ו-typed ל-APIs של הספקים</td><td>retries מובנים (2 כברירת מחדל) עם backoff, timeout ברירת מחדל של 10 דקות (תגדיר משלך), streaming על SSE. ה-client של <code>openai</code> מדבר גם עם vLLM, SGLang, Ollama ורוב ה-gateways דרך <code>base_url</code>.</td></tr>
<tr><td>LangChain / LangGraph (1.x)</td><td>LangChain: אינטגרציות ולולאת agent סטנדרטית. LangGraph: agents כגרף state עמיד עם checkpoints</td><td>התפשטות תלויות (תנעל כל חבילת אינטגרציה של <code>langchain-*</code>). ל-checkpointers של LangGraph צריך store אמיתי (Postgres) ב-production, לא זיכרון.</td></tr>
<tr><td>LlamaIndex</td><td>framework ל-data ו-RAG: loaders, indexes, query engines, workflows</td><td>ה-loaders מושכים הרבה parsers (PDF, Office); jobs של ingestion הם batch שאוכל הרבה זיכרון.</td></tr>
<tr><td>ה-SDKs של MCP (<code>@modelcontextprotocol/sdk</code>, ו-<code>mcp</code> של Python)</td><td>בניית MCP servers ו-clients שחושפים tools ל-agents</td><td>כל server הוא שירות עם auth, egress ו-secrets; ראה <code>ai-mcp-servers</code>.</td></tr>
</table>
<p>ה-timeout הוא החשוב ביותר. ברירת מחדל של 10 דקות אומרת שספק תקוע אחד יכול להחזיק כל worker שלך 10 דקות. בדוגמה שני ה-clients מגדירים ערכים משלהם, והראשון מדבר עם שרת ה-vLLM שלנו ולא עם OpenAI:</p>
${PY_APP}
<p>שתי הקריאות מחזירות אובייקט <code>usage</code> עם מספר ה-tokens. זה המספר שאתה משלם עליו, אז הוא צריך להגיע לניטור שלך. ל-OpenTelemetry יש <strong>GenAI semantic conventions</strong>, שמות מוסכמים ל-spans ול-metrics של קריאות למודל. הן עדיין מסומנות "development", ולכן השמות עוד יכולים לזוז. יש instrumentations ל-SDK של openai, ל-vLLM ול-frameworks, ו-span נראה ככה:</p>
${OTEL_GENAI}
<p>עכשיו אפשר לשאול איזה שירות השתמש בכמה tokens, על איזה מודל, וכמה זמן זה לקח, עם אותם כלים שמשמשים אותך לכל קריאה אחרת.</p>
<p>אם אתה רוצה לראות גם prompts, evals ועלות לכל משתמש, יש את <strong>Langfuse</strong>, מוצר observability ל-LLM בקוד פתוח שה-SDKs הנוכחיים שלו בנויים על OpenTelemetry. ב-self-host הוא צריך Postgres, ClickHouse, Redis ו-object storage, כלומר זה שירות stateful אמיתי שצריך להריץ. prompts ו-completions הם מידע רגיש: החלט על redaction ועל retention לפני שאתה מדליק אותו.</p>
<p>זאת כל המפה. נשאר לדאוג שהיא לא תזוז לך מתחת לרגליים.</p>`
      }
    },
    {
      h: { en: "What to pin and scan, and a slim CUDA image", he: "מה לנעול ומה לסרוק, ו-image רזה של CUDA" },
      body: {
        en: `<p>Every layer we passed has a version, and any of them can change between two builds of the same code. Pin all of them, not only the Python packages:</p>
<table>
<tr><th>Pin</th><th>How</th></tr>
<tr><td>Python packages, including transitive ones</td><td>A lock file with hashes (<code>uv pip compile --generate-hashes</code>, <code>uv.lock</code>); install with <code>--require-hashes</code></td></tr>
<tr><td>The PyTorch build variant</td><td>Exact <code>torch==2.9.1+cu128</code> from the PyTorch index, not "latest torch"</td></tr>
<tr><td>Base image</td><td>Tag plus digest (<code>nvidia/cuda:12.8.1-base-ubuntu24.04@sha256:...</code>)</td></tr>
<tr><td>Node GPU driver</td><td>Node image / GPU operator version per node pool; record the minimum driver your images need</td></tr>
<tr><td>Model weights, tokenizer, chat template</td><td>Hub commit SHA, mirrored to your own bucket or registry with a checksum</td></tr>
<tr><td>Serving engine</td><td>Exact vLLM/SGLang version; upgrade with a benchmark and an eval run</td></tr>
</table>
<p>The versions in the table are examples. What matters is that they're exact, and that each upgrade is a decision with a test behind it.</p>
<p>Pinning keeps things the same, and scanning tells you if "the same" is dangerous. Scan the image for CVEs (<code>trivy image</code>, <code>grype</code>) and the Python dependencies with <code>pip-audit</code>. Scan model files with <code>modelscan</code>, and reject weights that aren't safetensors by policy. A private index or an allow-list protects you from typosquatted packages. Finally, attach an SBOM and a signature (<code>syft</code>, <code>cosign</code>) to images and model artifacts, as explained in <a href="#/lesson/staff-supply-chain">supply chain security</a>.</p>
<p>The Dockerfile below puts it together. Follow what gets copied from the first stage to the second, and what never does:</p>
${DOCKERFILE}
<p>Only the virtual environment and your source cross over. The <code>base</code> CUDA image just prepares the environment for the NVIDIA container toolkit, and the CUDA libraries come from the pinned PyTorch wheel, so they exist once. There are no compilers and no <code>-devel</code> headers, and the weights stay outside. A typical result is ~4 GB instead of 9 GB, and a node can start serving as soon as the model volume is ready.</p>
<p>Back to the repository you were handed. Now you can sort the 40 packages into layers, and the crash has a name: compare <code>torch.version.cuda</code> in the image with the driver on the node, then upgrade the node pool or choose an older wheel. Check for pickles, pin a SHA for the model, set timeouts, and move the weights out of the image.</p>
<p>The sentence to remember: driver on the host, CUDA in the wheel, weights in safetensors, versions in the lock. Continue with <a href="#/lesson/ai-llm-serving">serving LLMs</a> for the GPU math, or with <a href="#/lesson/ai-mcp-servers">MCP servers</a> for the tools your agents will call.</p>`,
        he: `<p>לכל שכבה שעברנו יש גרסה, וכל אחת מהן יכולה להשתנות בין שני builds של אותו קוד. נעל את כולן, לא רק את חבילות ה-Python:</p>
<table>
<tr><th>מה לנעול</th><th>איך</th></tr>
<tr><td>חבילות Python, כולל טרנזיטיביות</td><td>lock file עם hashes (<code>uv pip compile --generate-hashes</code>, <code>uv.lock</code>); התקנה עם <code>--require-hashes</code></td></tr>
<tr><td>ה-variant של ה-build של PyTorch</td><td><code>torch==2.9.1+cu128</code> מדויק מה-index של PyTorch, לא "ה-torch האחרון"</td></tr>
<tr><td>Base image</td><td>tag ועוד digest (<code>nvidia/cuda:12.8.1-base-ubuntu24.04@sha256:...</code>)</td></tr>
<tr><td>ה-GPU driver של ה-node</td><td>גרסת node image או GPU operator לכל node pool; לתעד את ה-driver המינימלי שה-images שלך צריכים</td></tr>
<tr><td>משקולות, tokenizer, chat template</td><td>commit SHA ב-Hub, עם mirror ל-bucket או ל-registry שלך ו-checksum</td></tr>
<tr><td>מנוע ה-serving</td><td>גרסה מדויקת של vLLM/SGLang; upgrade רק עם benchmark והרצת evals</td></tr>
</table>
<p>הגרסאות בטבלה הן דוגמאות. מה שחשוב הוא שהן מדויקות, ושכל upgrade הוא החלטה שיש מאחוריה בדיקה.</p>
<p>נעילה שומרת שהכול יישאר אותו דבר, וסריקה אומרת אם "אותו דבר" מסוכן. סרוק את ה-image ל-CVEs (עם <code>trivy image</code> או <code>grype</code>) ואת תלויות ה-Python עם <code>pip-audit</code>. סרוק קבצי מודל עם <code>modelscan</code>, ודחה במדיניות משקולות שהן לא safetensors. index פרטי או allow-list מגינים עליך מחבילות typosquatting. לבסוף, צרף SBOM וחתימה (עם <code>syft</code> ו-<code>cosign</code>) ל-images ול-artifacts של מודלים, כמו שמוסבר בשיעור על <a href="#/lesson/staff-supply-chain">אבטחת supply chain</a>.</p>
<p>ה-Dockerfile הבא מחבר את הכול. עקוב אחרי מה שמועתק מהשלב הראשון לשני, ואחרי מה שאף פעם לא עובר:</p>
${DOCKERFILE}
<p>רק ה-virtual environment וקוד המקור שלך עוברים. ה-image של CUDA מסוג <code>base</code> רק מכין את הסביבה בשביל ה-NVIDIA container toolkit, וספריות ה-CUDA מגיעות מה-wheel הנעול של PyTorch, ולכן הן קיימות פעם אחת. אין קומפיילרים, אין headers של <code>-devel</code>, והמשקולות נשארות בחוץ. התוצאה הטיפוסית היא בערך 4 GB במקום 9 GB, ו-node יכול להתחיל לשרת ברגע שה-volume של המודל מוכן.</p>
<p>בחזרה ל-repository שקיבלת. עכשיו אתה יודע לחלק את 40 החבילות לשכבות, ולקריסה יש שם: השווה את <code>torch.version.cuda</code> שב-image ל-driver שעל ה-node, ואז שדרג את ה-node pool או בחר wheel ישן יותר. חפש pickles, נעל את המודל ל-SHA, הגדר timeouts, והוצא את המשקולות מה-image.</p>
<p>המשפט לזכור: ה-driver על ה-host, ה-CUDA ב-wheel, המשקולות ב-safetensors, הגרסאות ב-lock. המשך אל <a href="#/lesson/ai-llm-serving">הגשת LLMs</a> בשביל החישובים של ה-GPU, או אל <a href="#/lesson/ai-mcp-servers">MCP servers</a> בשביל ה-tools שה-agents שלך יקראו להם.</p>`
      }
    }
  ],
  diagram: `obs:      OpenTelemetry GenAI spans/metrics  ->  Langfuse / your APM
app:      openai / anthropic SDKs | LangChain, LangGraph | LlamaIndex | MCP SDKs
             | HTTP (OpenAI-compatible API)
serve:    vLLM | SGLang | Triton | llama.cpp / Ollama      (TGI: archived)
models:   Hugging Face hub -> transformers + tokenizers + safetensors weights
compute:  PyTorch (torch.compile)  ->  CUDA runtime, cuDNN, NCCL (in the wheel)
host:     NVIDIA driver on the node  ->  GPU (sm_80 / sm_90 / sm_100)
classic:  NumPy -> pandas -> scikit-learn -> joblib (pickle!) | ONNX -> onnxruntime`,
  handsOn: [
    { cmd: "python -c \"import torch; print(torch.__version__, torch.version.cuda, torch.cuda.is_available(), torch.cuda.get_device_capability())\"",
      what: { en: "The first command in any GPU image: which PyTorch build, which CUDA runtime it bundles, whether it sees a GPU, and the GPU architecture.", he: "הפקודה הראשונה בכל image של GPU: איזה build של PyTorch, איזה CUDA runtime הוא אורז, האם הוא רואה GPU, ומה הארכיטקטורה של ה-GPU." } },
    { cmd: "nvidia-smi --query-gpu=name,driver_version,memory.used,memory.total --format=csv",
      what: { en: "Driver version on the node and GPU memory use. Compare the driver with the minimum your image's CUDA runtime needs.", he: "גרסת ה-driver על ה-node ושימוש בזיכרון ה-GPU. תשווה את ה-driver למינימום שה-CUDA runtime ב-image שלך צריך." } },
    { cmd: "hf download org/model-8b-instruct --revision <commit-sha> --include \"*.safetensors\" \"*.json\" --local-dir /models/m8b",
      what: { en: "Download pinned weights and configs only (no pickle .bin files) to a local dir, for a PVC or an init container.", he: "מוריד משקולות ו-configs נעולים בלבד (בלי קבצי .bin של pickle) לתיקייה מקומית, בשביל PVC או init container." } },
    { cmd: "docker history --format \"{{.Size}}\\t{{.CreatedBy}}\" ai-svc:1.4 | head -15",
      what: { en: "See which layers make the image huge: usually the torch install, a -devel base, or weights someone baked in.", he: "רואים אילו layers מנפחים את ה-image: בדרך כלל התקנת ה-torch, base מסוג -devel, או משקולות שמישהו אפה לתוכו." } },
    { cmd: "pip-audit -r requirements.lock && modelscan -p ./models/",
      what: { en: "Scan Python dependencies for known CVEs and model files for unsafe pickle operations before they reach a cluster.", he: "סורק את תלויות ה-Python ל-CVEs ידועים ואת קבצי המודל לפעולות pickle מסוכנות, לפני שהם מגיעים ל-cluster." } }
  ],
  mnemonic: {
    en: "\"Driver on the host, CUDA in the wheel, weights in safetensors, versions in the lock.\" If any of the four floats, the 3 a.m. page is yours.",
    he: "\"ה-driver על ה-host, ה-CUDA ב-wheel, המשקולות ב-safetensors, הגרסאות ב-lock.\" אם אחד מהארבעה זז, ה-page של שלוש בלילה שלך."
  },
  pitfalls: [
    { en: "Loading a pickle/joblib/.bin model from the internet or a shared bucket. It is code execution, not data loading. Require safetensors or ONNX, scan anything else, and only load artifacts your own pipeline produced and signed.",
      he: "לטעון מודל pickle/joblib/.bin מהאינטרנט או מ-bucket משותף. זו הרצת קוד, לא טעינת data. תדרוש safetensors או ONNX, תסרוק כל דבר אחר, ותטען רק artifacts שה-pipeline שלך יצר וחתם." },
    { en: "Upgrading the GPU node image or driver separately from the app images. A new image built on CUDA 13 meets an old 570 driver and every pod fails with \"driver version is insufficient\". Track the minimum driver per image and roll node pools first.",
      he: "לשדרג את ה-node image או את ה-driver של ה-GPU בנפרד מה-images של האפליקציה. image חדש שבנוי על CUDA 13 פוגש driver ישן מסדרה 570, וכל Pod נופל עם \"driver version is insufficient\". תעקוב אחרי ה-driver המינימלי לכל image ותגלגל קודם את ה-node pools." },
    { en: "Baking 16-140 GB of weights into the container image. Every deploy re-pushes them, every new node pulls them, and registries choke. Keep weights in object storage or a model registry and mount or pre-fetch them.",
      he: "לאפות 16-140 GB של משקולות לתוך ה-image. כל deploy דוחף אותן שוב, כל node חדש מושך אותן, וה-registry נחנק. תשאיר משקולות ב-object storage או ב-model registry ותעשה mount או pre-fetch." },
    { en: "Letting the LLM SDKs keep their defaults: a 10-minute timeout plus automatic retries, behind your own retry layer, turns one slow provider into a retry storm and hung workers. Set explicit timeouts and one retry owner.",
      he: "להשאיר את ה-SDKs של ה-LLM עם ה-defaults: timeout של 10 דקות ועוד retries אוטומטיים, מאחורי שכבת retry משלך, הופכים ספק איטי אחד ל-retry storm ול-workers תקועים. תגדיר timeouts מפורשים ובעלים אחד ל-retries." }
  ],
  interview: [
    { q: { en: "A GPU pod crashes on start with \"no kernel image is available for execution on the device\". The same image works on other nodes. What is going on?", he: "Pod של GPU קורס בעלייה עם \"no kernel image is available for execution on the device\". אותו image עובד על nodes אחרים. מה קורה?" },
      a: { en: "The PyTorch (or engine) build in the image was not compiled for that GPU's architecture. The new node pool probably has a newer GPU (for example Blackwell, sm_100/sm_120) and the wheel is a cu126 build without those kernels. Check torch.cuda.get_device_capability() and torch.cuda.get_arch_list(). Fix: rebuild on a CUDA 12.8+ wheel that includes the arch, and make the minimum driver and supported archs part of the image metadata so the scheduler (node selectors or affinity on GPU type) never puts it on a mismatched node.", he: "ה-build של PyTorch (או של המנוע) ב-image לא קומפל לארכיטקטורה של ה-GPU הזה. כנראה ב-node pool החדש יש GPU חדש יותר (למשל Blackwell, sm_100/sm_120) וה-wheel הוא build של cu126 בלי ה-kernels האלה. בודקים עם torch.cuda.get_device_capability() ו-torch.cuda.get_arch_list(). הפתרון: לבנות מחדש על wheel של CUDA 12.8 ומעלה שכולל את הארכיטקטורה, ולהפוך את ה-driver המינימלי ואת הארכיטקטורות הנתמכות לחלק מה-metadata של ה-image, כדי שה-scheduler (node selectors או affinity לפי סוג GPU) לא ישים אותו על node שלא מתאים." } },
    { q: { en: "Why is safetensors safer than a PyTorch .bin file, and what else would you put in a model supply-chain policy?", he: "למה safetensors בטוח יותר מקובץ .bin של PyTorch, ומה עוד היית שם במדיניות supply chain למודלים?" },
      a: { en: ".bin/.pt files are pickles: loading them executes whatever the pickle program says. safetensors is a JSON header plus raw bytes, so loading can only produce tensors, and it can be memory-mapped. Policy: only safetensors or ONNX from outside; trust_remote_code off by default; pin every model, tokenizer and template to a commit SHA; mirror to an internal bucket with checksums and signatures; scan any remaining pickles with modelscan; SBOM and signatures for images; and evals as the gate for a model version change, like tests for code.", he: "קבצי .bin/.pt הם pickles: הטעינה מריצה כל מה שתוכנית ה-pickle אומרת. safetensors הוא header של JSON ועוד bytes גולמיים, אז טעינה יכולה לייצר רק tensors, ואפשר לעשות לו memory-map. המדיניות: מבחוץ רק safetensors או ONNX; trust_remote_code כבוי כברירת מחדל; לנעול כל מודל, tokenizer ו-template ל-commit SHA; mirror ל-bucket פנימי עם checksums וחתימות; לסרוק pickles שנשארו עם modelscan; SBOM וחתימות ל-images; ו-evals כ-gate לכל החלפת גרסת מודל, כמו בדיקות לקוד." } },
    { q: { en: "A team asks for a 9 GB inference image and complains that scale-out takes six minutes. What do you change?", he: "צוות מבקש image של inference בגודל 9 GB ומתלונן ש-scale-out לוקח שש דקות. מה אתה משנה?" },
      a: { en: "Look at docker history: usually a -devel CUDA base, duplicated CUDA libs (base image plus the torch wheel), build tools, and baked-in weights. Move to a multi-stage build on the CUDA base image with only the pinned wheel set, take weights out (PVC, pre-fetch init container, or a node-local cache), and enable image streaming or pre-pulling (GKE image streaming, a DaemonSet that pre-pulls, or a pre-baked node image) on GPU node pools. Then measure separately: image pull, weight load, and torch.compile/CUDA graph warmup, and cache the compile artifacts.", he: "מסתכלים ב-docker history: בדרך כלל base של CUDA מסוג -devel, ספריות CUDA כפולות (גם ב-base image וגם ב-wheel של torch), כלי build, ומשקולות אפויות. עוברים ל-multi-stage build על ה-base image של CUDA עם סט ה-wheels הנעול בלבד, מוציאים את המשקולות (PVC, init container שעושה pre-fetch, או cache מקומי על ה-node), ומפעילים image streaming או pre-pull ב-GPU node pools (image streaming של GKE, DaemonSet שמושך מראש, או node image אפוי). אחר כך מודדים בנפרד: image pull, טעינת משקולות, ו-warmup של torch.compile ו-CUDA graphs, ושומרים את תוצרי הקומפילציה ב-cache." } }
  ],
  quiz: [
    { q: { en: "nvidia-smi on a node shows \"CUDA Version: 12.8\". What does that number mean?", he: "nvidia-smi על node מראה \"CUDA Version: 12.8\". מה המספר הזה אומר?" },
      options: [
        { en: "CUDA 12.8 toolkit is installed on the node", he: "ה-toolkit של CUDA 12.8 מותקן על ה-node" },
        { en: "The highest CUDA runtime the installed driver supports", he: "ה-CUDA runtime הכי גבוה שה-driver המותקן תומך בו" },
        { en: "The CUDA version PyTorch in your container uses", he: "גרסת ה-CUDA ש-PyTorch בקונטיינר שלך משתמש בה" },
        { en: "The GPU's compute capability", he: "ה-compute capability של ה-GPU" }
      ],
      answer: 1,
      explain: { en: "It is the driver's maximum supported CUDA version. The runtime actually used comes from your image (usually the PyTorch wheel); check torch.version.cuda.", he: "זו הגרסה המקסימלית של CUDA שה-driver תומך בה. ה-runtime שבאמת רץ מגיע מה-image שלך (בדרך כלל מה-wheel של PyTorch); בודקים עם torch.version.cuda." } },
    { q: { en: "Which model file can execute arbitrary code when loaded?", he: "איזה קובץ מודל יכול להריץ קוד שרירותי כשטוענים אותו?" },
      options: [
        { en: "model.safetensors", he: "model.safetensors" },
        { en: "model.onnx", he: "model.onnx" },
        { en: "model.joblib", he: "model.joblib" },
        { en: "config.json", he: "config.json" }
      ],
      answer: 2,
      explain: { en: "joblib uses pickle, and unpickling runs the reconstruction program inside the file. safetensors and ONNX are data formats; config.json is plain JSON (though trust_remote_code can still pull code from the repo).", he: "joblib משתמש ב-pickle, ו-unpickling מריץ את תוכנית השחזור שבתוך הקובץ. safetensors ו-ONNX הם פורמטים של data; config.json הוא JSON רגיל (אבל trust_remote_code עדיין יכול למשוך קוד מה-repo)." } },
    { q: { en: "You need to serve a new open-weights LLM to many internal users with high throughput. Which choice fits best in late 2026?", he: "צריך להגיש LLM חדש עם משקולות פתוחות להרבה משתמשים פנימיים ב-throughput גבוה. איזו בחירה מתאימה הכי טוב בסוף 2026?" },
      options: [
        { en: "Ollama on a single GPU node", he: "Ollama על GPU node אחד" },
        { en: "A Flask app calling transformers' generate()", he: "אפליקציית Flask שקוראת ל-generate() של transformers" },
        { en: "A new TGI deployment", he: "deployment חדש של TGI" },
        { en: "vLLM or SGLang behind a gateway, benchmarked on your traffic", he: "vLLM או SGLang מאחורי gateway, עם benchmark על התעבורה שלך" }
      ],
      answer: 3,
      explain: { en: "vLLM and SGLang provide continuous batching, KV cache management and OpenAI-compatible APIs. TGI is no longer developed, Ollama targets local use, and raw generate() has no batching across requests.", he: "vLLM ו-SGLang נותנים continuous batching, ניהול KV cache ו-API תואם OpenAI. TGI כבר לא מפותח, Ollama מכוון לשימוש מקומי, ו-generate() גולמי לא עושה batching בין בקשות." } },
    { q: { en: "A scikit-learn churn model must be called from a Node.js service with a small image. What's the cleanest path?", he: "מודל churn של scikit-learn צריך להיקרא משירות Node.js עם image קטן. מה הדרך הכי נקייה?" },
      options: [
        { en: "Export to ONNX and run it with onnxruntime", he: "לייצא ל-ONNX ולהריץ עם onnxruntime" },
        { en: "Ship the joblib file and unpickle it from Node", he: "לשלוח את קובץ ה-joblib ולעשות לו unpickle מ-Node" },
        { en: "Rewrite the model in TensorFlow.js", he: "לכתוב את המודל מחדש ב-TensorFlow.js" },
        { en: "Run a full PyTorch CUDA image as a sidecar", he: "להריץ image מלא של PyTorch עם CUDA כ-sidecar" }
      ],
      answer: 0,
      explain: { en: "ONNX is a portable graph format with runtimes for many languages (onnxruntime-node for Node), needs no scikit-learn at runtime, and loading it does not execute code.", he: "ONNX הוא פורמט גרף נייד עם runtimes להרבה שפות (onnxruntime-node ל-Node), לא צריך scikit-learn בזמן ריצה, והטעינה שלו לא מריצה קוד." } }
  ],
  related: ["ai-llm-serving", "k8s-gpu-inference", "ai-gpu-clusters", "mlops-lifecycle", "mlops-serving-monitoring", "ai-gateway-design", "ai-mcp-servers", "container-slim-images", "staff-supply-chain", "ai-security-practice"]
});

/* ================================================================== */
INFRA.lessons.push({
  id: "ts-platform-toolbox",
  track: "architecture",
  order: 62,
  icon: "🧰",
  level: 2,
  minutes: 20,
  title: { en: "The TypeScript Platform Toolbox", he: "ארגז הכלים של פלטפורמת TypeScript" },
  tldr: {
    en: "A production TypeScript backend is a handful of libraries used well: AWS SDK v3 clients configured once, zod at every edge where data enters, undici/fetch with keep-alive and deadlines, pino with redaction, OpenTelemetry loaded first, a deliberately chosen ORM or query builder behind a connection pooler, a queue (BullMQ or SQS) with idempotent consumers, and tests that run against real containers.",
    he: "backend של TypeScript ב-production זה קומץ ספריות שמשתמשים בהן נכון: clients של AWS SDK v3 שמוגדרים פעם אחת, zod בכל קצה שבו data נכנס, undici/fetch עם keep-alive ו-deadlines, pino עם redaction, OpenTelemetry שנטען ראשון, ORM או query builder שנבחר בכוונה מאחורי connection pooler, תור (BullMQ או SQS) עם consumers אידמפוטנטיים, ובדיקות שרצות מול containers אמיתיים."
  },
  intro: {
    en: `<p>You join a team that runs an orders service in TypeScript. It works, mostly. Last week it charged a customer twice, once a month it hangs until someone restarts it, and the traces show that a request came in and nothing about what happened next. Your first task is to make it boring.</p>
<p>None of these problems comes from the business code. They come from the libraries around it, used with their default settings. We'll go through them one by one: AWS SDK, zod, undici, pino, OpenTelemetry, the database layer and queues. By the end you'll be able to say which setting caused each problem, and write a queue consumer that handles the same message twice without harm.</p>`,
    he: `<p>אתה מצטרף לצוות שמריץ שירות הזמנות ב-TypeScript. הוא עובד, בערך. בשבוע שעבר הוא חייב לקוח פעמיים, פעם בחודש הוא נתקע עד שמישהו עושה לו restart, וה-traces מראים שבקשה נכנסה ושום דבר על מה שקרה אחר כך. המשימה הראשונה שלך היא להפוך אותו למשעמם.</p>
<p>אף אחת מהבעיות האלה לא מגיעה מהקוד העסקי. הן מגיעות מהספריות שמסביבו, כשמשתמשים בהן עם הגדרות ברירת המחדל. נעבור עליהן אחת אחת: ה-AWS SDK, אחריו zod, undici, pino ו-OpenTelemetry, ובסוף שכבת ה-database והתורים. בסוף תוכל להגיד איזו הגדרה גרמה לכל בעיה, ולכתוב consumer של תור שמקבל את אותה הודעה פעמיים בלי לגרום נזק.</p>`
  },
  analogy: {
    en: "TypeScript types are the building's blueprint; they vanish when the building opens (compile time). zod is the security guard at every entrance who checks what actually walks in. pino is the CCTV log with faces blurred, OpenTelemetry the visitor badge that follows a guest through every floor, and the queue's idempotency table is the stamp that says \"this delivery was already signed for\" so the second courier is sent away.",
    he: "ה-types של TypeScript הם התוכנית האדריכלית של הבניין; הם נעלמים ברגע שהבניין נפתח (compile time). zod הוא המאבטח בכל כניסה שבודק מה באמת נכנס. pino הוא יומן מצלמות האבטחה עם פנים מטושטשות, OpenTelemetry הוא תג המבקר שעוקב אחרי האורח בכל קומה, וטבלת ה-idempotency של התור היא החותמת \"המשלוח הזה כבר נחתם\", כדי שהשליח השני יישלח הביתה."
  },
  sections: [
    {
      h: { en: "AWS SDK for JavaScript v3: one client, set up once", he: "AWS SDK for JavaScript v3: client אחד, שמוגדר פעם אחת" },
      body: {
        en: `<p>Start with the library that talks to everything else in AWS. Version 3 is modular. Each service has its own npm package (<code>@aws-sdk/client-s3</code>, <code>@aws-sdk/client-sqs</code>), and each operation is a class that you pass to <code>send()</code>.</p>
<p>That matters for size. A Lambda with the old v2 bundled several MB of SDK. With v3 and tree-shaking (a bundler such as esbuild drops the code you don't use) it's often tens of KB, and you feel the difference in the cold start. v2 reached end of support in September 2025, so any remaining <code>aws-sdk</code> import is tech debt.</p>
<p>The sample is long because it shows the settings people usually leave out. Look at the comments inside the <code>S3Client</code> constructor, and at the very last line:</p>
${TS_AWS}
<p>The client is created once, at the top of the file, because it owns the connection pool and the cached credentials. The paginator follows the continuation tokens for you, so the loop sees every object in the bucket and not only the first 1,000. The middleware times every call in one place. Notice also <code>throwOnRequestTimeout</code>: without it, a request that passes <code>requestTimeout</code> only logs a warning and keeps waiting.</p>
<p>Three details in this sample cause most of the trouble in production:</p>
<ul>
<li><strong>Retries</strong>: <code>standard</code> mode retries throttling, 5xx and transient network errors, with exponential backoff and a retry quota. <code>adaptive</code> adds client-side rate limiting. Count your layers, because SDK retries multiply with your own retries and with those of your caller.</li>
<li><strong>Credentials</strong>: in a cluster, never put keys in env vars. The default chain finds EKS Pod Identity or IRSA by itself, and it caches and refreshes what it gets.</li>
<li><strong>Streams</strong>: <code>GetObject</code> returns a stream. If you don't read or destroy it, its socket stays checked out. With the default pool of 50, call number 51 waits for a free socket that never comes.</li>
</ul>
<p>The last one is a good suspect for the monthly hang: one code path that returns early without reading the body, 50 times. The next suspect is data that nobody checked.</p>`,
        he: `<p>נתחיל מהספרייה שמדברת עם כל השאר ב-AWS. גרסה 3 מודולרית. לכל שירות יש חבילת npm משלו (<code>@aws-sdk/client-s3</code>, <code>@aws-sdk/client-sqs</code>), וכל פעולה היא class שמעבירים ל-<code>send()</code>.</p>
<p>זה משנה את הגודל. Lambda עם v2 הישנה ארזה כמה MB של SDK. עם v3 ועם tree-shaking (כלומר bundler כמו esbuild שזורק קוד שלא השתמשת בו) זה הרבה פעמים עשרות KB, ומרגישים את ההבדל ב-cold start. התמיכה ב-v2 נגמרה בספטמבר 2025, ולכן כל import של <code>aws-sdk</code> שנשאר הוא חוב טכני.</p>
<p>הדוגמה ארוכה כי היא מראה את ההגדרות שבדרך כלל משמיטים. הסתכל על ההערות בתוך ה-constructor של <code>S3Client</code>, ועל השורה האחרונה:</p>
${TS_AWS}
<p>ה-client נוצר פעם אחת, בראש הקובץ, כי הוא מחזיק את ה-connection pool ואת ה-credentials שב-cache. ה-paginator עוקב אחרי ה-continuation tokens בשבילך, ולכן הלולאה רואה את כל האובייקטים ב-bucket ולא רק את 1,000 הראשונים. ה-middleware מודד כל קריאה במקום אחד. שים לב גם ל-<code>throwOnRequestTimeout</code>: בלעדיו, בקשה שעוברת את ה-<code>requestTimeout</code> רק כותבת אזהרה ללוג וממשיכה לחכות.</p>
<p>שלושה פרטים בדוגמה הזאת גורמים לרוב הצרות ב-production:</p>
<ul>
<li><strong>Retries</strong>: מצב <code>standard</code> עושה retry ל-throttling, ל-5xx ולשגיאות רשת חולפות, עם exponential backoff ו-retry quota. מצב <code>adaptive</code> מוסיף rate limiting בצד ה-client. ספור את השכבות, כי ה-retries של ה-SDK מוכפלים ב-retries שלך וב-retries של מי שקורא לך.</li>
<li><strong>Credentials</strong>: בתוך cluster, אף פעם אל תשים מפתחות במשתני סביבה. ה-chain של ברירת המחדל מוצא לבד EKS Pod Identity או IRSA, ושומר ב-cache ומחדש את מה שקיבל.</li>
<li><strong>Streams</strong>: הפעולה <code>GetObject</code> מחזירה stream. אם לא קוראים אותו עד הסוף ולא סוגרים אותו, ה-socket שלו נשאר תפוס. עם pool ברירת מחדל של 50, קריאה מספר 51 מחכה ל-socket פנוי שלא יגיע.</li>
</ul>
<p>האחרון הוא חשוד טוב בתקיעה החודשית: מסלול אחד בקוד שיוצא מוקדם בלי לקרוא את ה-body, 50 פעם. החשוד הבא הוא נתונים שאף אחד לא בדק.</p>`
      }
    },
    {
      h: { en: "zod at the edges: env, API input, LLM tool arguments", he: "zod בקצוות: env, קלט API, ארגומנטים של tools ל-LLM" },
      body: {
        en: `<p>TypeScript types disappear when the code is compiled. At runtime nothing checks that a request body really looks like your <code>CreateOrder</code> type. So everything that crosses a boundary (env vars, HTTP bodies, queue messages, third-party responses, LLM output) is <code>unknown</code> until you validate it.</p>
<p><strong>zod</strong> lets you write one schema and get both the runtime check and the static type from it. Version 4 is faster and smaller, and it adds top-level formats (<code>z.email()</code>, <code>z.url()</code>, <code>z.uuid()</code>), <code>z.stringbool()</code>, <code>z.prettifyError()</code> and a native <code>z.toJSONSchema()</code>. The sample validates three boundaries. In each one, ask yourself what happens when the data is wrong:</p>
${TS_ZOD}
<p>A missing env var stops the process at boot, where the deploy can still roll back, and not at 3 a.m. on the first request that reads it. A bad request body gets a 400 with a readable message. And a wrong tool argument throws before any money moves.</p>
<p>The third case matters most. A model produces arguments that are well formed and still wrong, such as an order id of another tenant or a refund of 10x the amount. The JSON Schema only guides the model. What protects you is the <code>parse</code> on the way back, followed by an authorization check. More on this in <a href="#/lesson/ai-agent-runtime">agent runtimes</a> and in <a href="#/lesson/pr-input-validation">input validation at every boundary</a>.</p>
<p>What comes in is now checked. Next, look at what goes out.</p>`,
        he: `<p>ה-types של TypeScript נעלמים בזמן הקומפילציה. בזמן ריצה שום דבר לא בודק ש-body של בקשה באמת נראה כמו ה-type שלך, <code>CreateOrder</code>. לכן כל מה שחוצה גבול (משתני סביבה, HTTP bodies, הודעות בתור, תשובות של צד שלישי, פלט של LLM) הוא <code>unknown</code> עד שבדקת אותו.</p>
<p>עם <strong>zod</strong> כותבים schema אחד, ומקבלים ממנו גם את הבדיקה בזמן ריצה וגם את ה-type הסטטי. גרסה 4 מהירה וקטנה יותר, והיא מוסיפה formats ברמה העליונה (<code>z.email()</code>, <code>z.url()</code>, <code>z.uuid()</code>), את <code>z.stringbool()</code>, את <code>z.prettifyError()</code> וגם <code>z.toJSONSchema()</code> מובנה. הדוגמה בודקת שלושה גבולות. בכל אחד מהם שאל את עצמך מה קורה כשהנתונים שגויים:</p>
${TS_ZOD}
<p>משתנה סביבה חסר עוצר את התהליך בעלייה, כשה-deploy עוד יכול לחזור אחורה, ולא בשלוש בלילה בבקשה הראשונה שקוראת אותו. body שגוי מקבל 400 עם הודעה קריאה. וארגומנט שגוי של tool זורק שגיאה לפני שכסף זז.</p>
<p>המקרה השלישי הוא החשוב ביותר. מודל מייצר ארגומנטים שנראים תקינים ועדיין שגויים, למשל order id של tenant אחר, או refund של פי 10 מהסכום. ה-JSON Schema רק מכוון את המודל. מה שמגן עליך הוא ה-<code>parse</code> בדרך חזרה, ואחריו בדיקת הרשאות. עוד על זה בשיעור על <a href="#/lesson/ai-agent-runtime">agent runtimes</a> ובשיעור על <a href="#/lesson/pr-input-validation">ולידציה בכל גבול</a>.</p>
<p>מה שנכנס כבר נבדק. עכשיו נסתכל על מה שיוצא.</p>`
      }
    },
    {
      h: { en: "HTTP clients and logging: undici, fetch, pino", he: "HTTP clients ולוגים: undici, fetch, pino" },
      body: {
        en: `<p>Node's built-in <code>fetch</code> is implemented by a library called <strong>undici</strong>. It keeps connections alive by default, which is good. But it has <em>no overall timeout</em>, and everything in the process shares one global pool. So one upstream that hangs can hold your requests for a very long time.</p>
<p>For each important upstream, create an <code>Agent</code> of its own, with an explicit pool size and keep-alive. Put a deadline on every call with <code>AbortSignal.timeout()</code>. And retry only requests that are safe to repeat: idempotent methods, or requests that carry an idempotency key. Here are all three:</p>
${TS_HTTP}
<p>This call is a <code>POST</code>, so the interceptor doesn't retry it. The idempotency key is there so that you, or your caller, can. When the answer isn't OK the code cancels the body, for the same reason as with S3: an unread body holds a socket. And the response goes through zod too, because it's also input.</p>
<p>One number needs care. <strong>keepAliveTimeout</strong> has to be shorter than the server's idle timeout. Otherwise you send a request on a socket that the server has just closed, and get <code>ECONNRESET</code> or <code>UND_ERR_SOCKET</code>. The mirror problem, on the server side behind an ALB, is an on-call scenario you can play: <a href="#/oncall/node-keepalive-502s">the keep-alive 502s</a>.</p>
<p>When a call does fail, you want a log line you can search. <strong>pino</strong> writes JSON, and it's fast because it does almost nothing on the main thread. Formatting and shipping happen in transports (worker threads) or in the log agent. Look at <code>redact</code>, and at what the child logger adds to the output:</p>
${TS_PINO}
<p>Every line of this request carries <code>requestId</code> and <code>tenantId</code>, so you can follow one customer through the log. The authorization header, cookies, passwords and API keys never reach it. Even so, don't log raw request bodies or LLM prompts by default.</p>
<p>A log tells you what happened inside one service. To see the whole path of a request, you need traces.</p>`,
        he: `<p>ה-<code>fetch</code> המובנה של Node ממומש בעזרת ספרייה בשם <strong>undici</strong>. כברירת מחדל הוא שומר חיבורים ב-keep-alive, וזה טוב. אבל <em>אין לו timeout כולל</em>, וכל מה שרץ בתהליך חולק pool גלובלי אחד. לכן upstream אחד שנתקע יכול להחזיק את הבקשות שלך הרבה מאוד זמן.</p>
<p>לכל upstream חשוב צור <code>Agent</code> משלו, עם גודל pool ו-keep-alive מפורשים. שים deadline על כל קריאה עם <code>AbortSignal.timeout()</code>. ועשה retry רק לבקשות שבטוח לחזור עליהן: מתודות אידמפוטנטיות, או בקשות שנושאות idempotency key. הנה שלושתם:</p>
${TS_HTTP}
<p>הקריאה הזאת היא <code>POST</code>, ולכן ה-interceptor לא עושה לה retry. ה-idempotency key נמצא שם כדי שאתה, או מי שקורא לך, תוכלו לעשות. כשהתשובה לא תקינה הקוד מבטל את ה-body, מאותה סיבה כמו ב-S3: גוף שלא נקרא מחזיק socket. וגם התשובה עוברת ב-zod, כי גם היא קלט.</p>
<p>מספר אחד דורש תשומת לב. ה-<strong>keepAliveTimeout</strong> חייב להיות קצר מה-idle timeout של השרת. אחרת אתה שולח בקשה על socket שהשרת בדיוק סגר, ומקבל <code>ECONNRESET</code> או <code>UND_ERR_SOCKET</code>. הבעיה ההפוכה, בצד השרת מאחורי ALB, היא תרחיש on-call שאפשר לשחק: <a href="#/oncall/node-keepalive-502s">שגיאות 502 בגלל keep-alive</a>.</p>
<p>כשקריאה בכל זאת נכשלת, אתה רוצה שורת לוג שאפשר לחפש. <strong>pino</strong> כותב JSON, והוא מהיר כי הוא כמעט לא עושה כלום על ה-main thread. הפירמוט והשליחה קורים ב-transports (שהם worker threads) או ב-log agent. הסתכל על <code>redact</code>, ועל מה שה-child logger מוסיף לפלט:</p>
${TS_PINO}
<p>כל שורה של הבקשה הזאת נושאת <code>requestId</code> ו-<code>tenantId</code>, ולכן אפשר לעקוב אחרי לקוח אחד לאורך הלוג. ה-header של ההרשאה, cookies, סיסמאות ו-API keys אף פעם לא מגיעים אליו. ובכל זאת, אל תכתוב ללוג request bodies גולמיים או prompts של LLM כברירת מחדל.</p>
<p>לוג מספר מה קרה בתוך שירות אחד. כדי לראות את כל המסלול של בקשה צריך traces.</p>`
      }
    },
    {
      h: { en: "OpenTelemetry JS: auto-instrumentation and manual spans", he: "OpenTelemetry JS: auto-instrumentation ו-spans ידניים" },
      body: {
        en: `<p>Our service has traces, but they end at the first span. To see why, you need to know how auto-instrumentation works. It patches modules (<code>http</code>, <code>undici</code>, <code>pg</code>, <code>ioredis</code>, the AWS SDK, Express, Fastify, NestJS) at the moment they are loaded. A module that was loaded earlier stays unpatched, and nobody warns you.</p>
<p>So the SDK has to start <em>before</em> your app imports anything. For CommonJS, <code>--require ./otel.js</code> is enough. ESM loads modules in another way, so it needs two flags: <code>--import ./otel.js</code> and the loader hook <code>--experimental-loader=@opentelemetry/instrumentation/hook.mjs</code>. If traces show only the inbound HTTP span and nothing below it, check these flags first. The first sample is the setup file, and the second adds a span by hand:</p>
${TS_OTEL}
<p>The setup covers the libraries, and it turns off the <code>fs</code> instrumentation, which is very noisy. Your own logic is invisible to it, and that's what the manual span is for. Its <code>finally</code> matters: a span that never ends is never exported.</p>
<p>The spans of different services join into one trace through <strong>context propagation</strong>. Over HTTP it's automatic, with the W3C <code>traceparent</code> header, and inside the process it follows <code>async/await</code> (AsyncLocalStorage). Across a queue there's no header, so the context travels in message attributes for SQS, or in the job data for BullMQ. The AWS SDK instrumentation adds it when you send to SQS, and our consumer at the end will extract it explicitly. For the collector and sampling, see <a href="#/lesson/obs-otel-collector">the OpenTelemetry Collector</a>.</p>
<p>With working traces, the slowest span is usually a query. That's the next layer.</p>`,
        he: `<p>לשירות שלנו יש traces, אבל הם נגמרים ב-span הראשון. כדי להבין למה, צריך לדעת איך עובד auto-instrumentation. הוא עושה patching למודולים (<code>http</code>, <code>undici</code>, <code>pg</code>, <code>ioredis</code>, ה-AWS SDK, וגם Express, Fastify ו-NestJS) ברגע שהם נטענים. מודול שנטען לפני כן נשאר בלי patch, ואף אחד לא מזהיר אותך.</p>
<p>לכן ה-SDK חייב לעלות <em>לפני</em> שהאפליקציה עושה import למשהו. ב-CommonJS מספיק <code>--require ./otel.js</code>. ב-ESM הטעינה עובדת אחרת, וצריך שני flags: גם <code>--import ./otel.js</code> וגם את ה-loader hook, <code>--experimental-loader=@opentelemetry/instrumentation/hook.mjs</code>. אם ב-traces רואים רק את ה-span של ה-HTTP הנכנס ושום דבר מתחתיו, בדוק קודם את ה-flags האלה. הדוגמה הראשונה היא קובץ ההגדרה, והשנייה מוסיפה span ידני:</p>
${TS_OTEL}
<p>קובץ ההגדרה מכסה את הספריות, ומכבה את ה-instrumentation של <code>fs</code>, שהוא רועש מאוד. את הלוגיקה שלך הוא לא רואה, ובשביל זה קיים ה-span הידני. ה-<code>finally</code> שלו חשוב: span שלא נסגר לא נשלח אף פעם.</p>
<p>ה-spans של שירותים שונים מתחברים ל-trace אחד בעזרת <strong>context propagation</strong>. ב-HTTP זה אוטומטי, עם ה-header <code>traceparent</code> של W3C, ובתוך התהליך זה עוקב אחרי <code>async/await</code> (בעזרת AsyncLocalStorage). בתור אין header, ולכן ה-context נוסע ב-message attributes של SQS, או ב-data של ה-job ב-BullMQ. ה-instrumentation של ה-AWS SDK מוסיף אותו כששולחים ל-SQS, וה-consumer שלנו בסוף יחלץ אותו במפורש. על ה-collector ועל sampling קרא בשיעור על <a href="#/lesson/obs-otel-collector">ה-OpenTelemetry Collector</a>.</p>
<p>כשה-traces עובדים, ה-span הכי איטי הוא בדרך כלל query. זאת השכבה הבאה.</p>`
      }
    },
    {
      h: { en: "Data access and tests: ORMs, query builders, pooling, testcontainers", he: "גישה ל-data ובדיקות: ORMs, query builders, pooling, testcontainers" },
      body: {
        en: `<p>Four libraries come up in every discussion about databases in TypeScript. What separates them is how far they stand from SQL. Prisma and TypeORM hide most of it, Drizzle looks like it, and Kysely is SQL with types:</p>
<table>
<tr><th></th><th>Prisma</th><th>TypeORM</th><th>Drizzle</th><th>Kysely</th></tr>
<tr><td>Style</td><td>Schema file + generated client</td><td>Decorated entity classes, active record or data mapper</td><td>Schema in TS, SQL-like API</td><td>Typed query builder only</td></tr>
<tr><td>Strength</td><td>Best DX for CRUD, migrations, relations</td><td>Familiar to Java/.NET folks; NestJS integration</td><td>Thin, close to SQL, serverless friendly</td><td>You write SQL in TS; full control</td></tr>
<tr><td>Watch out</td><td>Codegen step; check generated SQL for N+1 and over-fetching; version 7 dropped the Rust engine binary, and version 8 changed the query API</td><td>Decorator magic, weaker type safety on queries, lazy-relation surprises</td><td>Younger; relations API still evolving</td><td>No migrations or relations built in</td></tr>
</table>
<p>Here are three of them running the same kind of query, the latest orders of one tenant. Before you read the comments, try to imagine the SQL behind each one:</p>
${TS_DATA}
<p>With Drizzle and Kysely you can almost read the SQL from the code. With Prisma the code is the shortest, and you have to look at the log to know which queries it ran. Neither is wrong, as long as you know which one you chose. The sample uses the client API of Prisma 6 and 7. Prisma 8 has a new query API, and it replaced <code>prisma generate</code> with a generated contract file, so check the version before you copy from a tutorial.</p>
<p>The library matters less than the number of connections. Each Node process holds its own <strong>pool</strong>, often of 10. With 40 pods that's 400 connections, and Postgres degrades well before <code>max_connections</code>, because every connection is a process. Put PgBouncer (in transaction mode) or RDS Proxy in front, and keep the app pools small.</p>
<p>Transaction pooling has a price. It breaks session state such as <code>SET</code>, advisory locks and <code>LISTEN</code>. Prepared statements need PgBouncer 1.21+ with <code>max_prepared_statements</code>, or the pgbouncer mode of your ORM. See <a href="#/lesson/db-operations">running databases in production</a> and <a href="#/lesson/db-managed-cloud">managed databases</a>.</p>
<p>For <strong>tests</strong>, use vitest (fast, native ESM and TS) or jest for the units. For everything that touches storage, use testcontainers, which starts a real Postgres, Redis or LocalStack in Docker. The last test in the sample calls the handler twice with the same event and expects one invoice. A mock would happily pass it, because a mock has no unique constraint. That's exactly the bug that charged our customer twice, so let's fix it.</p>`,
        he: `<p>ארבע ספריות עולות בכל דיון על databases ב-TypeScript. מה שמבדיל ביניהן הוא המרחק שלהן מ-SQL. Prisma ו-TypeORM מסתירות את רובו, Drizzle נראית כמוהו, ו-Kysely היא SQL עם types:</p>
<table>
<tr><th></th><th>Prisma</th><th>TypeORM</th><th>Drizzle</th><th>Kysely</th></tr>
<tr><td>סגנון</td><td>קובץ schema ו-client שנוצר בקוד</td><td>classes של entities עם decorators, active record או data mapper</td><td>schema ב-TS, API שדומה ל-SQL</td><td>query builder עם types בלבד</td></tr>
<tr><td>חוזקה</td><td>ה-DX הכי טוב ל-CRUD, migrations ו-relations</td><td>מוכר לאנשי Java/.NET; אינטגרציה עם NestJS</td><td>דק, קרוב ל-SQL, מתאים ל-serverless</td><td>כותבים SQL בתוך TS; שליטה מלאה</td></tr>
<tr><td>לשים לב</td><td>שלב codegen; לבדוק את ה-SQL שנוצר בשביל N+1 ו-over-fetching; גרסה 7 ויתרה על ה-binary של ה-engine ב-Rust, וגרסה 8 שינתה את ה-query API</td><td>קסם של decorators, type safety חלש יותר ב-queries, הפתעות עם lazy relations</td><td>צעיר יותר; ה-API של relations עוד מתפתח</td><td>אין migrations או relations מובנים</td></tr>
</table>
<p>הנה שלוש מהן עם אותו סוג של query, ההזמנות האחרונות של tenant אחד. לפני שאתה קורא את ההערות, נסה לדמיין את ה-SQL שמאחורי כל אחת:</p>
${TS_DATA}
<p>עם Drizzle ו-Kysely אפשר כמעט לקרוא את ה-SQL מתוך הקוד. עם Prisma הקוד הכי קצר, וצריך להסתכל בלוג כדי לדעת אילו queries רצו. אף גישה לא שגויה, כל עוד אתה יודע במה בחרת. הדוגמה משתמשת ב-API של ה-client מגרסאות 6 ו-7 של Prisma. בגרסה 8 יש query API חדש, ובמקום <code>prisma generate</code> יש קובץ contract שנוצר, אז בדוק את הגרסה לפני שאתה מעתיק ממדריך.</p>
<p>הספרייה פחות חשובה ממספר החיבורים. לכל תהליך Node יש <strong>pool</strong> משלו, הרבה פעמים של 10. עם 40 Pods אלה 400 חיבורים, ו-Postgres מתדרדר הרבה לפני <code>max_connections</code>, כי כל חיבור הוא תהליך. שים PgBouncer (ב-transaction mode) או RDS Proxy מלפנים, והשאר את ה-pools באפליקציה קטנים.</p>
<p>ל-transaction pooling יש מחיר. הוא שובר state של session, כמו <code>SET</code>, advisory locks ו-<code>LISTEN</code>. ל-prepared statements צריך PgBouncer מגרסה 1.21 ומעלה עם <code>max_prepared_statements</code>, או את מצב ה-pgbouncer של ה-ORM. ראה <a href="#/lesson/db-operations">להריץ databases בפרודקשן</a> ו-<a href="#/lesson/db-managed-cloud">databases מנוהלים</a>.</p>
<p>ל<strong>בדיקות</strong>, השתמש ב-vitest (מהיר, עם ESM ו-TS מובנים) או ב-jest בשביל unit tests. לכל מה שנוגע באחסון השתמש ב-testcontainers, שמרים ב-Docker שרת Postgres, Redis או LocalStack אמיתי. הבדיקה האחרונה בדוגמה קוראת ל-handler פעמיים עם אותו event ומצפה לחשבונית אחת. עם mock היא הייתה עוברת בקלות, כי ל-mock אין unique constraint. זה בדיוק הבאג שחייב את הלקוח שלנו פעמיים, אז בוא נתקן אותו.</p>`
      }
    },
    {
      h: { en: "Job queues: BullMQ vs SQS, and a production SQS consumer", he: "תורי jobs: BullMQ מול SQS, ו-consumer של SQS ל-production" },
      body: {
        en: `<p>The double charge came from a queue. There are two common choices in this world, and the third row of the table is the one that matters for our bug:</p>
<table>
<tr><th></th><th>BullMQ (Redis)</th><th>SQS consumer</th></tr>
<tr><td>Ops</td><td>You run Redis (or ElastiCache) with <code>noeviction</code> and persistence</td><td>Fully managed, effectively unlimited throughput (standard queues)</td></tr>
<tr><td>Features</td><td>Delays, cron repeats, priorities, rate limits, parent/child flows, a UI (Bull Board)</td><td>Visibility timeout, DLQ via redrive, FIFO with groups and 5-minute dedupe, delays up to 15 min</td></tr>
<tr><td>Delivery</td><td>At-least-once (stalled jobs are retried)</td><td>At-least-once (standard); FIFO dedupes only within 5 minutes</td></tr>
<tr><td>Best for</td><td>App-level background jobs inside one service</td><td>Cross-service events, Lambda triggers, buffering spikes</td></tr>
</table>
<p>If the work stays inside one service, BullMQ is pleasant to use. Look at the <code>jobId</code> and at the last comment:</p>
${TS_BULL}
<p>The <code>jobId</code> stops the same welcome email from being added twice while the first job is still in Redis. Don't use a colon in it, because BullMQ rejects it as a custom id. <code>noeviction</code> isn't optional: any other policy lets Redis throw away jobs when memory runs out.</p>
<p>Still, both systems deliver <strong>at least once</strong>. A worker can finish the job and crash before it says so, and then the job comes back. So the consumer has to be idempotent: doing the same message twice must have the effect of doing it once. It needs a key that identifies the event. That key comes from the <em>producer</em> (an event id), not from the SQS <code>MessageId</code>, because a producer that retries creates a new MessageId for the same event.</p>
<p>Here is a complete consumer that uses everything in this lesson. It's long, so read it in this order: <code>apply</code>, then <code>handle</code>, then the loop at the bottom.</p>
${TS_SQS}
<p>In <code>apply</code>, the dedupe row and the invoice are written in one transaction. A second delivery finds the row, inserts nothing and returns <code>duplicate</code>. In <code>handle</code>, the message is deleted only after the commit, so a crash in between means a redelivery and not a lost order. A message that can't be parsed isn't deleted either, and after enough attempts SQS moves it to the DLQ.</p>
<p>The loop asks for up to 10 messages with long polling, and on SIGTERM it finishes the current batch and stops. Zod checks the config and the message, the trace context comes out of the attributes, and every log line carries the trace id.</p>
<blockquote>⚠️ Production tip: set the queue's redrive policy (<code>maxReceiveCount</code> of 5 or so), and alarm on the DLQ depth and on <code>ApproximateAgeOfOldestMessage</code>, not just on queue length. For work longer than the visibility timeout, extend it with <code>ChangeMessageVisibility</code> as a heartbeat. You can practise the failure in the on-call scenario about <a href="#/oncall/sqs-poison-message">a poison message</a>.</blockquote>
<p>So the three problems have three answers. The double charge needed a producer key and one transaction. The monthly hang needed deadlines, and bodies that are always read or cancelled. The empty traces needed the SDK to load first. All of them are a few lines, once you know where they belong.</p>
<p>To remember it: types at compile, zod at the door, a deadline on every call, a key on every message. Continue with <a href="#/lesson/pr-idempotency">idempotency</a>, or with <a href="#/lesson/arch-queues">queues, acks and DLQs</a>.</p>`,
        he: `<p>החיוב הכפול הגיע מתור. יש שתי בחירות נפוצות בעולם הזה, והשורה השלישית בטבלה היא זאת שחשובה לבאג שלנו:</p>
<table>
<tr><th></th><th>BullMQ (Redis)</th><th>SQS consumer</th></tr>
<tr><td>תפעול</td><td>אתה מריץ Redis (או ElastiCache) עם <code>noeviction</code> ו-persistence</td><td>מנוהל לגמרי, throughput כמעט בלתי מוגבל (ב-standard queues)</td></tr>
<tr><td>יכולות</td><td>delays, חזרות cron, priorities, rate limits, flows של parent/child, ממשק (Bull Board)</td><td>visibility timeout, DLQ דרך redrive, FIFO עם groups ו-dedupe של 5 דקות, delays עד 15 דקות</td></tr>
<tr><td>Delivery</td><td>At-least-once (jobs תקועים חוזרים)</td><td>At-least-once (ב-standard); FIFO עושה dedupe רק בתוך 5 דקות</td></tr>
<tr><td>הכי מתאים ל</td><td>background jobs ברמת האפליקציה בתוך שירות אחד</td><td>events בין שירותים, triggers ל-Lambda, ספיגת קפיצות</td></tr>
</table>
<p>אם העבודה נשארת בתוך שירות אחד, נעים לעבוד עם BullMQ. הסתכל על ה-<code>jobId</code> ועל ההערה האחרונה:</p>
${TS_BULL}
<p>ה-<code>jobId</code> מונע מאותו מייל welcome להיכנס פעמיים כל עוד ה-job הראשון נמצא ב-Redis. אל תשים בו נקודתיים, כי BullMQ דוחה custom id כזה. ההגדרה <code>noeviction</code> היא חובה: כל מדיניות אחרת מרשה ל-Redis לזרוק jobs כשהזיכרון נגמר.</p>
<p>ועדיין, שתי המערכות מוסרות <strong>at least once</strong>. worker יכול לסיים את ה-job ולקרוס לפני שהוא מודיע על זה, ואז ה-job חוזר. לכן ה-consumer חייב להיות אידמפוטנטי: לטפל פעמיים באותה הודעה צריך להשפיע כמו לטפל בה פעם אחת. בשביל זה הוא צריך מפתח שמזהה את ה-event. המפתח מגיע מה-<em>producer</em> (כלומר event id), ולא מה-<code>MessageId</code> של SQS, כי producer שעושה retry יוצר MessageId חדש לאותו event.</p>
<p>הנה consumer שלם שמשתמש בכל מה שהיה בשיעור. הוא ארוך, אז קרא אותו בסדר הזה: קודם <code>apply</code>, אחר כך <code>handle</code>, ובסוף הלולאה שבתחתית.</p>
${TS_SQS}
<p>בתוך <code>apply</code>, שורת ה-dedupe והחשבונית נכתבות ב-transaction אחת. מסירה שנייה מוצאת את השורה, לא מכניסה כלום ומחזירה <code>duplicate</code>. בתוך <code>handle</code>, ההודעה נמחקת רק אחרי ה-commit, ולכן קריסה באמצע פירושה מסירה חוזרת ולא הזמנה שאבדה. גם הודעה שאי אפשר לפענח לא נמחקת, ואחרי מספיק ניסיונות SQS מעביר אותה ל-DLQ.</p>
<p>הלולאה מבקשת עד 10 הודעות עם long polling, וכשמגיע SIGTERM היא מסיימת את ה-batch הנוכחי ועוצרת. zod בודק את ה-config ואת ההודעה, ה-trace context יוצא מה-attributes, וכל שורת לוג נושאת את ה-trace id.</p>
<blockquote>⚠️ טיפ מ-production: הגדר redrive policy לתור (עם <code>maxReceiveCount</code> של בערך 5), ושים alarm על העומק של ה-DLQ ועל <code>ApproximateAgeOfOldestMessage</code>, לא רק על אורך התור. לעבודה שארוכה מה-visibility timeout, הארך אותו עם <code>ChangeMessageVisibility</code> בתור heartbeat. אפשר לתרגל את הכשל בתרחיש ה-on-call על <a href="#/oncall/sqs-poison-message">הודעה מורעלת</a>.</blockquote>
<p>אז לשלוש הבעיות יש שלוש תשובות. החיוב הכפול היה צריך מפתח מה-producer ו-transaction אחת. התקיעה החודשית הייתה צריכה deadlines, ו-bodies שתמיד נקראים או מתבטלים. ה-traces הריקים היו צריכים SDK שנטען ראשון. כל אחת מהן היא כמה שורות, ברגע שיודעים איפה לשים אותן.</p>
<p>כדי לזכור: types בקומפילציה, zod בכניסה, deadline על כל קריאה, מפתח על כל הודעה. המשך אל <a href="#/lesson/pr-idempotency">אידמפוטנטיות</a>, או אל <a href="#/lesson/arch-queues">תורים, acks ו-DLQs</a>.</p>`
      }
    }
  ],
  diagram: `HTTP in --> [zod parse] --> handler --(undici Agent, timeout, retry)--> upstream
                 |             |  \\--(Prisma/Drizzle/Kysely)--> PgBouncer / RDS Proxy --> Postgres
                 |             \\--(AWS SDK v3 client, Pod Identity creds)--> SQS send (+traceparent attr)
  pino child logger + OTel span wrap every step
SQS --> consumer: receive(10, wait 20s) -> extract trace -> zod -> BEGIN; dedupe row; write; COMMIT -> delete
                                                         \\-- fail: no delete -> retry -> DLQ after maxReceiveCount`,
  handsOn: [
    { cmd: "npx esbuild src/handler.ts --bundle --platform=node --minify --analyze --outfile=dist/h.js",
      what: { en: "Bundle a Lambda handler and check its size. With v3 modular clients, a handler that only uses SQS should be tens to low hundreds of KB, not MB.", he: "אורז handler של Lambda ובודק את הגודל. עם clients מודולריים של v3, handler שמשתמש רק ב-SQS אמור להיות עשרות עד כמה מאות KB, לא MB." } },
    { cmd: "NODE_DEBUG=undici node dist/main.js 2>&1 | grep -iE 'connect|socket' | head",
      what: { en: "Watch undici open and reuse connections. Many new connects per second toward one host means keep-alive isn't working or the pool is too small.", he: "רואים את undici פותח ומשתמש שוב בחיבורים. הרבה connects חדשים בשנייה לאותו host אומר ש-keep-alive לא עובד או שה-pool קטן מדי." } },
    { cmd: "aws sqs get-queue-attributes --queue-url \"$QUEUE_URL\" --attribute-names ApproximateNumberOfMessages ApproximateNumberOfMessagesNotVisible RedrivePolicy VisibilityTimeout",
      what: { en: "Check backlog, in-flight messages, the DLQ redrive policy and the visibility timeout your consumer must stay under.", he: "בודק backlog, הודעות in-flight, את ה-redrive policy ל-DLQ ואת ה-visibility timeout שה-consumer שלך חייב להישאר מתחתיו." } },
    { cmd: "psql \"$DATABASE_URL\" -c \"select application_name, state, count(*) from pg_stat_activity group by 1,2 order by 3 desc\"",
      what: { en: "Count connections per app and state. Hundreds of idle connections from Node pods is the signal to shrink pools or add PgBouncer/RDS Proxy.", he: "סופר חיבורים לפי אפליקציה ו-state. מאות חיבורים idle מ-Pods של Node זה הסימן להקטין pools או להוסיף PgBouncer או RDS Proxy." } },
    { cmd: "npx vitest run --project integration",
      what: { en: "Run integration tests that start real Postgres/Redis via testcontainers (needs a Docker socket in CI).", he: "מריץ בדיקות אינטגרציה שמרימות Postgres ו-Redis אמיתיים דרך testcontainers (צריך Docker socket ב-CI)." } }
  ],
  mnemonic: {
    en: "\"Types at compile, zod at the door, deadline on every call, key on every message.\"",
    he: "\"Types בקומפילציה, zod בכניסה, deadline על כל קריאה, מפתח על כל הודעה.\""
  },
  pitfalls: [
    { en: "Creating an AWS SDK client (or an undici Agent, or a pg Pool) per request. You lose connection reuse, re-resolve credentials, and leak sockets. Create them once at module scope and close them on shutdown.",
      he: "ליצור client של AWS SDK (או Agent של undici, או Pool של pg) לכל בקשה. מאבדים reuse של חיבורים, פותרים credentials מחדש ודולפים sockets. תיצור אותם פעם אחת ב-scope של המודול ותסגור אותם ב-shutdown." },
    { en: "Using the SQS MessageId (or a random UUID generated in the consumer) as the idempotency key. A producer retry sends the same event with a new MessageId, and you charge twice. The key must come from the producer and be stored in the same transaction as the side effect.",
      he: "להשתמש ב-MessageId של SQS (או ב-UUID רנדומלי שנוצר ב-consumer) בתור idempotency key. retry של ה-producer שולח את אותו event עם MessageId חדש, ואתה מחייב פעמיים. המפתח חייב להגיע מה-producer ולהישמר באותה transaction כמו ה-side effect." },
    { en: "Calling fetch with no AbortSignal. Node's fetch has no total timeout, so a hung upstream holds the request, the socket and the memory until the client gives up, and your pods pile up open handlers.",
      he: "לקרוא ל-fetch בלי AbortSignal. ל-fetch של Node אין timeout כולל, אז upstream תקוע מחזיק את הבקשה, את ה-socket ואת הזיכרון עד שה-client מוותר, וה-Pods שלך צוברים handlers פתוחים." },
    { en: "Loading the OpenTelemetry SDK after the app imports http, pg or the AWS SDK. Patching misses those modules and traces are mostly empty. Load it first: --require for CJS, --import plus the OpenTelemetry loader hook for ESM.",
      he: "לטעון את ה-SDK של OpenTelemetry אחרי שהאפליקציה כבר עשתה import ל-http, ל-pg או ל-AWS SDK. ה-patching מפספס את המודולים האלה וה-traces כמעט ריקים. טען אותו ראשון: --require ב-CJS, או --import ביחד עם ה-loader hook של OpenTelemetry ב-ESM." }
  ],
  interview: [
    { q: { en: "How do you make an SQS consumer safe against duplicate deliveries?", he: "איך הופכים consumer של SQS לבטוח מול הודעות כפולות?" },
      a: { en: "Assume at-least-once. Have the producer put a stable event id in the message. In the consumer, insert that id into a processed_events table with a unique constraint in the same database transaction as the business write; if the insert conflicts, skip. Delete the message only after commit. Keep visibility timeout above worst-case processing (or heartbeat with ChangeMessageVisibility), use a redrive policy to a DLQ, and alarm on DLQ depth and oldest-message age. FIFO's 5-minute dedupe helps but does not replace this.", he: "מניחים at-least-once. ה-producer שם event id יציב בהודעה. ב-consumer מכניסים את ה-id לטבלת processed_events עם unique constraint, באותה transaction של ה-DB כמו הכתיבה העסקית; אם ה-insert מתנגש, מדלגים. מוחקים את ההודעה רק אחרי commit. שומרים visibility timeout מעל זמן העיבוד הגרוע ביותר (או heartbeat עם ChangeMessageVisibility), מגדירים redrive policy ל-DLQ, ושמים alarm על העומק של ה-DLQ ועל הגיל של ההודעה הכי ישנה. ה-dedupe של 5 דקות ב-FIFO עוזר אבל לא מחליף את זה." } },
    { q: { en: "Prisma, TypeORM, Drizzle or Kysely for a new service on a platform team? Defend the choice.", he: "Prisma, TypeORM, Drizzle או Kysely לשירות חדש בצוות פלטפורמה? תגן על הבחירה." },
      a: { en: "It depends on who maintains it and what the queries look like. For CRUD-heavy services written by many teams, Prisma's schema, migrations and DX reduce mistakes, provided you review generated SQL and handle pooling. For SQL-literate teams with reporting queries, Kysely or Drizzle keep you close to SQL with full types and less magic, and work well in serverless. TypeORM mostly when the codebase already uses it (common with NestJS). Whatever the choice: one pattern per org, migrations in CI, small pools behind PgBouncer or RDS Proxy, and slow-query visibility via OTel spans.", he: "תלוי מי מתחזק ואיך ה-queries נראים. לשירותים כבדי CRUD שהרבה צוותים כותבים, ה-schema, ה-migrations וה-DX של Prisma מורידים טעויות, בתנאי שבודקים את ה-SQL שנוצר ומטפלים ב-pooling. לצוותים שיודעים SQL ויש להם queries של reporting, Kysely או Drizzle משאירים אותך קרוב ל-SQL עם types מלאים ופחות קסם, ועובדים טוב ב-serverless. TypeORM בעיקר כשה-codebase כבר משתמש בו (נפוץ עם NestJS). מה שלא תבחר: דפוס אחד לארגון, migrations ב-CI, pools קטנים מאחורי PgBouncer או RDS Proxy, ונראות ל-queries איטיים דרך spans של OTel." } },
    { q: { en: "Why validate LLM tool-call arguments with zod if you already gave the model a JSON Schema?", he: "למה לבדוק עם zod את הארגומנטים של tool call אם כבר נתת למודל JSON Schema?" },
      a: { en: "The schema is a hint to the model, not enforcement. Even with strict or constrained decoding you can get values that are well-formed but out of range, belong to another tenant, or come from a prompt injection. Treat tool arguments like any untrusted API input: parse with the same zod schema you generated the JSON Schema from, then authorize against the user's real permissions, enforce limits, and log the decision.", he: "ה-schema הוא רמז למודל, לא אכיפה. גם עם strict mode או constrained decoding אפשר לקבל ערכים תקינים בפורמט אבל מחוץ לטווח, של tenant אחר, או כאלה שהגיעו מ-prompt injection. תתייחס לארגומנטים של tool כמו לכל קלט API לא מהימן: parse עם אותו schema של zod שממנו יצרת את ה-JSON Schema, ואז בדיקת הרשאות מול ההרשאות האמיתיות של המשתמש, אכיפת גבולות, ולוג של ההחלטה." } }
  ],
  quiz: [
    { q: { en: "Your Node service calls an internal API with fetch(). One upstream instance hangs. What happens without extra configuration?", he: "השירות שלך ב-Node קורא ל-API פנימי עם fetch(). instance אחד של ה-upstream נתקע. מה קורה בלי הגדרות נוספות?" },
      options: [
        { en: "fetch times out after 30 seconds by default", he: "fetch עושה timeout אחרי 30 שניות כברירת מחדל" },
        { en: "fetch retries on another instance automatically", he: "fetch עושה retry אוטומטית ל-instance אחר" },
        { en: "The request can wait a very long time; you need AbortSignal.timeout() or similar", he: "הבקשה יכולה לחכות הרבה מאוד זמן; צריך AbortSignal.timeout() או משהו דומה" },
        { en: "Node kills the socket after keepAliveTimeout", he: "Node הורג את ה-socket אחרי keepAliveTimeout" }
      ],
      answer: 2,
      explain: { en: "fetch has no overall deadline and no retries. undici has internal header/body timeouts measured in minutes, far too long for a request path. keepAliveTimeout applies to idle sockets, not in-flight requests.", he: "ל-fetch אין deadline כולל ואין retries. ל-undici יש timeouts פנימיים ל-headers ול-body שנמדדים בדקות, הרבה יותר מדי ל-request path. keepAliveTimeout חל על sockets במנוחה, לא על בקשות באמצע." } },
    { q: { en: "What is the main reason AWS SDK v3 shrinks Lambda bundles compared to v2?", he: "מה הסיבה העיקרית ש-AWS SDK v3 מקטין bundles של Lambda לעומת v2?" },
      options: [
        { en: "Per-service packages and command classes that bundlers can tree-shake", he: "חבילה לכל שירות ו-classes של commands שה-bundler יכול לעשות להם tree-shaking" },
        { en: "It is written in Rust and compiled to WebAssembly", he: "הוא כתוב ב-Rust ומקומפל ל-WebAssembly" },
        { en: "It downloads service code lazily at runtime", he: "הוא מוריד את הקוד של השירות בזמן ריצה לפי הצורך" },
        { en: "It removes retries and credential providers", he: "הוא מוריד את ה-retries ואת ה-credential providers" }
      ],
      answer: 0,
      explain: { en: "v3 splits the SDK into @aws-sdk/client-* packages with modular commands, so you ship only what you import. Retries and credential providers are still there.", he: "v3 מפצל את ה-SDK לחבילות @aws-sdk/client-* עם commands מודולריים, אז נארז רק מה שעשית לו import. ה-retries וה-credential providers עדיין שם." } },
    { q: { en: "Which value should an SQS consumer use as the idempotency key?", he: "באיזה ערך consumer של SQS צריך להשתמש כ-idempotency key?" },
      options: [
        { en: "The SQS MessageId", he: "ה-MessageId של SQS" },
        { en: "The ReceiptHandle", he: "ה-ReceiptHandle" },
        { en: "A UUID generated when the consumer receives the message", he: "UUID שנוצר כשה-consumer מקבל את ההודעה" },
        { en: "A stable event id set by the producer and stored in the same transaction as the side effect", he: "event id יציב שה-producer קובע, שנשמר באותה transaction כמו ה-side effect" }
      ],
      answer: 3,
      explain: { en: "MessageId changes when the producer retries, the ReceiptHandle changes on every receive, and a consumer-side UUID is new every time. Only a producer-assigned id identifies the business event.", he: "ה-MessageId משתנה כשה-producer עושה retry, ה-ReceiptHandle משתנה בכל receive, ו-UUID מצד ה-consumer חדש בכל פעם. רק id שה-producer קבע מזהה את ה-event העסקי." } },
    { q: { en: "Traces from your Node service show the inbound HTTP span but no database or outbound HTTP spans. Most likely cause?", he: "ה-traces מהשירות שלך ב-Node מראים את ה-span של ה-HTTP הנכנס אבל בלי spans של ה-DB או של HTTP יוצא. מה הסיבה הסבירה?" },
      options: [
        { en: "The collector drops child spans by default", he: "ה-collector זורק child spans כברירת מחדל" },
        { en: "The OTel SDK was started after pg and http were imported, so they were never patched", he: "ה-SDK של OTel עלה אחרי ש-pg ו-http כבר יובאו, אז הם לא עברו patching" },
        { en: "Sampling is set to 100%", he: "ה-sampling מוגדר ל-100%" },
        { en: "pino redaction removed the trace ids", he: "ה-redaction של pino הוריד את ה-trace ids" }
      ],
      answer: 1,
      explain: { en: "Auto-instrumentation patches modules at load time. Start the SDK first: --require for CJS, --import plus the loader hook for ESM.", he: "ה-auto-instrumentation עושה patching למודולים בזמן הטעינה. העלה את ה-SDK ראשון: --require ב-CJS, או --import ביחד עם ה-loader hook ב-ESM." } }
  ],
  related: ["node-web-frameworks", "web-service-production-checklist", "nestjs-in-depth", "nestjs-ddd-event-driven", "arch-queues", "pr-queue-kinds", "pr-idempotency", "pr-input-validation", "obs-otel-collector", "db-operations", "db-managed-cloud", "pr-integration-testing", "ai-agent-runtime"]
});

/* ================================================================== */
INFRA.glossary.push(
  { term: "safetensors", track: "ai", def: { en: "A model-weights file format (JSON header + raw tensor bytes) that cannot execute code on load and can be memory-mapped; the safe replacement for pickle-based .bin/.pt files.", he: "פורמט קובץ למשקולות של מודל (header של JSON ועוד bytes גולמיים של tensors) שלא יכול להריץ קוד בטעינה ואפשר לעשות לו memory-map; התחליף הבטוח לקבצי .bin/.pt שמבוססים על pickle." }, lesson: "ml-llm-library-map" },
  { term: "CUDA", track: "ai", def: { en: "NVIDIA's GPU programming platform. In containers the CUDA runtime ships in the image (often inside the PyTorch wheel) while the driver lives on the node, and the driver must be new enough for the runtime.", he: "פלטפורמת התכנות של NVIDIA ל-GPU. בקונטיינרים ה-CUDA runtime מגיע בתוך ה-image (הרבה פעמים בתוך ה-wheel של PyTorch) וה-driver יושב על ה-node, וה-driver חייב להיות חדש מספיק בשביל ה-runtime." }, lesson: "ml-llm-library-map" },
  { term: "GGUF", track: "ai", def: { en: "The single-file, usually quantized model format used by llama.cpp and Ollama for running LLMs locally on CPU, Apple silicon or small GPUs.", he: "פורמט מודל בקובץ יחיד, בדרך כלל quantized, ש-llama.cpp ו-Ollama משתמשים בו כדי להריץ LLMs מקומית על CPU, Apple silicon או GPUs קטנים." }, lesson: "ml-llm-library-map" },
  { term: "zod", track: "architecture", def: { en: "A TypeScript schema library that validates untrusted data at runtime and infers the static type from the same schema; zod 4 can also emit JSON Schema (for LLM tools and OpenAPI).", he: "ספריית schemas ל-TypeScript שבודקת data לא מהימן בזמן ריצה ומסיקה את ה-type הסטטי מאותו schema; zod 4 יודע גם לייצר JSON Schema (ל-tools של LLM ול-OpenAPI)." }, lesson: "ts-platform-toolbox" },
  { term: "BullMQ", track: "architecture", def: { en: "A Node.js job queue on Redis with retries, backoff, delays, repeatable jobs, priorities and rate limits; requires Redis with maxmemory-policy noeviction.", he: "תור jobs ל-Node.js מעל Redis עם retries, backoff, delays, jobs חוזרים, priorities ו-rate limits; דורש Redis עם maxmemory-policy noeviction." }, lesson: "ts-platform-toolbox" }
);
})();
