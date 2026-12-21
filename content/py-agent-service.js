/* Python track: a production Python service that calls LLMs and runs agent loops (shared async client, SSE streaming with cancellation, pydantic structured output, a plain-Python agent loop, provider rate limits, testing and OpenTelemetry). */
window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };
(function () {
const b = (en, he) => ({ en, he });
const pre = (s) => "<pre>" + s.trim().replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;") + "</pre>";
const sec = (hEn, hHe, en, he) => ({ h: b(hEn, hHe), body: b(en, he) });

const PY_CLIENT = pre(String.raw`
# llm.py: ONE client per process, opened at startup, closed at shutdown
import asyncio, os
from contextlib import asynccontextmanager
import httpx
from fastapi import FastAPI

TIMEOUT = httpx.Timeout(connect=5.0,   # TCP + TLS handshake
                        read=60.0,     # max silence between two chunks, NOT the whole call
                        write=10.0,    # sending the request body
                        pool=2.0)      # waiting for a free connection from the pool
LIMITS = httpx.Limits(max_connections=50, max_keepalive_connections=20, keepalive_expiry=30)

@asynccontextmanager
async def lifespan(app: FastAPI):
    app.state.llm = httpx.AsyncClient(
        base_url=os.environ["LLM_BASE_URL"],            # the provider, or your AI gateway
        headers={"Authorization": f"Bearer {os.environ['LLM_API_KEY']}"},
        timeout=TIMEOUT, limits=LIMITS,
    )
    yield
    await app.state.llm.aclose()                        # drain the pool on SIGTERM

app = FastAPI(lifespan=lifespan)

async def complete(client: httpx.AsyncClient, model: str, messages: list[dict], **extra) -> dict:
    # httpx has no "total" timeout: asyncio.timeout (Python 3.11+) is the end-to-end budget
    async with asyncio.timeout(90):
        r = await client.post("/v1/chat/completions",   # a generic chat-completions-shaped API
                              json={"model": model, "messages": messages, **extra})
        r.raise_for_status()
        return r.json()`);

const PY_SSE = pre(String.raw`
import json
from collections.abc import AsyncIterable
from fastapi import Request
from fastapi.sse import EventSourceResponse, ServerSentEvent   # FastAPI 0.135+
from pydantic import BaseModel

class ChatIn(BaseModel):
    messages: list[dict]

@app.post("/chat", response_class=EventSourceResponse)
async def chat(body: ChatIn, request: Request) -> AsyncIterable[ServerSentEvent]:
    client: httpx.AsyncClient = request.app.state.llm
    payload = {"model": "main-model", "messages": body.messages, "stream": True}
    # The async with is the whole point: leaving it for ANY reason
    # (return, exception, cancellation) closes the upstream connection.
    async with client.stream("POST", "/v1/chat/completions", json=payload) as r:
        r.raise_for_status()
        async for line in r.aiter_lines():               # upstream SSE lines: "data: {...}"
            if await request.is_disconnected():          # the user closed the tab
                log.info("client gone, closing upstream", extra={"path": "/chat"})
                return
            if not line.startswith("data: "):
                continue
            data = line.removeprefix("data: ")
            if data == "[DONE]":
                break
            for choice in json.loads(data).get("choices", []):
                if text := choice.get("delta", {}).get("content"):
                    yield ServerSentEvent(data=text, event="token")
    yield ServerSentEvent(raw_data="[DONE]", event="done")

# Older FastAPI: StreamingResponse(gen(), media_type="text/event-stream")
# and write "event: token\ndata: ...\n\n" yourself.`);

const PY_STRUCT = pre(String.raw`
import json
from typing import Literal
from pydantic import BaseModel, Field, ValidationError

class Triage(BaseModel):                        # the contract with the model
    severity: Literal["sev1", "sev2", "sev3"]
    service: str = Field(min_length=1, max_length=64)
    summary: str = Field(max_length=280)
    runbook_url: str | None = None

class LookupDeploys(BaseModel):
    """Recent deploys of one service."""        # becomes the description the model reads
    service: str
    hours: int = Field(default=6, ge=1, le=72)

def tool_spec(model: type[BaseModel]) -> dict:   # chat-completions "tools" entry
    return {"type": "function", "function": {
        "name": model.__name__,
        "description": model.__doc__ or "",
        "parameters": model.model_json_schema()}}

async def triage(client, alert_text: str, max_repairs: int = 2) -> Triage:
    messages = [
        {"role": "system", "content": "Return ONLY JSON that matches this JSON Schema:\n"
                                      + json.dumps(Triage.model_json_schema())},
        {"role": "user", "content": alert_text},
    ]
    for _ in range(max_repairs + 1):
        resp = await complete(client, "main-model", messages,
                              response_format={"type": "json_object"})  # JSON mode, if your API has one
        raw = resp["choices"][0]["message"]["content"]
        try:
            return Triage.model_validate_json(raw)
        except ValidationError as e:
            # Repair: show the model its own output and the exact errors, then ask again
            messages += [
                {"role": "assistant", "content": raw},
                {"role": "user", "content": "Fix these errors, return only JSON:\n"
                                            + e.json(include_url=False)},
            ]
    raise TriageFailed(raw)                     # alert, fall back to a default, or ask a human`);

const PY_LOOP = pre(String.raw`
import asyncio, hashlib, json
from dataclasses import dataclass

MAX_STEPS, MAX_TOKENS, MAX_USD = 12, 200_000, 1.50
PRICE_IN, PRICE_OUT = 3.00 / 1e6, 15.00 / 1e6      # example $ per token: load real prices from config

# tool name -> (pydantic args model, async function, timeout in seconds)
TOOLS = {"LookupDeploys":  (LookupDeploys, lookup_deploys, 10.0),
         "RestartService": (RestartService, restart_service, 30.0)}

@dataclass
class Run:
    run_id: str
    messages: list[dict]
    step: int = 0
    tokens: int = 0
    usd: float = 0.0

async def run_agent(client, store, run: Run) -> str:
    specs = [tool_spec(m) for m, _, _ in TOOLS.values()]
    while True:
        last = run.messages[-1]
        if last["role"] != "assistant":               # resume-safe: never re-ask a decided step
            if run.step >= MAX_STEPS or run.tokens > MAX_TOKENS or run.usd > MAX_USD:
                return await store.stop(run, "budget_exceeded")   # partial answer + reason
            resp = await complete(client, "main-model", run.messages, tools=specs)
            u = resp["usage"]
            run.step += 1
            run.tokens += u["prompt_tokens"] + u["completion_tokens"]
            run.usd += u["prompt_tokens"] * PRICE_IN + u["completion_tokens"] * PRICE_OUT
            last = resp["choices"][0]["message"]
            run.messages.append(last)                 # the assistant turn, tool_calls included
            await store.save(run)                     # CHECKPOINT 1: the decision is now fixed
        if not last.get("tool_calls"):
            return await store.finish(run, last["content"])   # the model answered: done
        done = {m["tool_call_id"] for m in run.messages if m["role"] == "tool"}
        for call in last["tool_calls"]:
            if call["id"] in done:
                continue                              # finished before the crash
            run.messages.append({"role": "tool", "tool_call_id": call["id"],
                                 "content": await run_tool(run, call)})
            await store.save(run)                     # CHECKPOINT 2: after every tool result

async def run_tool(run: Run, call: dict) -> str:
    name = call["function"]["name"]
    if name not in TOOLS:
        return f"error: unknown tool {name}"
    args_model, fn, timeout_s = TOOLS[name]
    try:
        args = args_model.model_validate_json(call["function"]["arguments"])
    except ValidationError as e:
        return "error: invalid arguments: " + e.json(include_url=False)  # the model can fix it
    # same run + step + call id => same key => the downstream API does it once
    key = hashlib.sha256(f"{run.run_id}:{run.step}:{call['id']}".encode()).hexdigest()
    try:
        async with asyncio.timeout(timeout_s):
            result = await fn(args, idempotency_key=key)
    except TimeoutError:
        return f"error: {name} timed out after {timeout_s}s"
    return json.dumps(result)[:8000]                  # cap what goes back into the context`);

const PY_RETRY = pre(String.raw`
import random
import httpx
from tenacity import (AsyncRetrying, retry_if_exception, stop_after_attempt,
                      stop_after_delay, wait_random_exponential)

RETRYABLE = {429, 500, 502, 503, 504, 529}     # 529 = "overloaded" at some providers

def retryable(e: BaseException) -> bool:
    if isinstance(e, httpx.HTTPStatusError):
        return e.response.status_code in RETRYABLE   # never retry 400/401/403/404: it's your bug
    return isinstance(e, (httpx.ConnectError, httpx.ConnectTimeout, httpx.RemoteProtocolError))

_backoff = wait_random_exponential(multiplier=1, max=30)   # full jitter: uniform(0, min(30, 2^n))

def wait_retry_after(state) -> float:
    e = state.outcome.exception()
    if isinstance(e, httpx.HTTPStatusError):
        ra = e.response.headers.get("retry-after")
        if ra and ra.isdigit():                      # the server knows best, plus a little jitter
            return min(float(ra), 60) + random.uniform(0, 1)
    return _backoff(state)

async def call_llm(client, messages, model="main-model", **extra) -> dict:
    async for attempt in AsyncRetrying(retry=retry_if_exception(retryable),
                                       wait=wait_retry_after,
                                       stop=stop_after_attempt(5) | stop_after_delay(120),
                                       reraise=True):
        with attempt:
            async with limiter.acquire(estimate_tokens(messages, extra)):
                return await complete(client, model, messages, **extra)

async def call_with_fallback(client, messages, **extra) -> dict:
    try:
        return await call_llm(client, messages, model="main-model", **extra)
    except httpx.HTTPStatusError as e:
        if e.response.status_code not in RETRYABLE:
            raise                                    # a bad request fails on the backup model too
    except httpx.TransportError:
        pass
    fallbacks.add(1, {"from": "main-model"})          # an OTel counter: alert when it climbs
    return await call_llm(client, messages, model="backup-model", **extra)`);

const PY_LIMITER = pre(String.raw`
import asyncio, time
from contextlib import asynccontextmanager

class Budget:
    """Requests AND tokens per minute, for ONE process (see below for many pods)."""
    def __init__(self, rpm: int, tpm: int, max_in_flight: int):
        self.rpm, self.tpm = rpm, tpm
        self.req, self.tok = float(rpm), float(tpm)      # two token buckets, start full
        self.t = time.monotonic()
        self.lock = asyncio.Lock()
        self.in_flight = asyncio.Semaphore(max_in_flight)

    def _refill(self):
        now = time.monotonic()
        dt, self.t = now - self.t, now
        self.req = min(self.rpm, self.req + dt * self.rpm / 60)
        self.tok = min(self.tpm, self.tok + dt * self.tpm / 60)

    @asynccontextmanager
    async def acquire(self, tokens: int):               # tokens = prompt estimate + max_tokens
        async with self.in_flight:
            while True:
                async with self.lock:
                    self._refill()
                    if self.req >= 1 and self.tok >= tokens:
                        self.req -= 1
                        self.tok -= tokens
                        break
                    wait = max((1 - self.req) * 60 / self.rpm, (tokens - self.tok) * 60 / self.tpm)
                await asyncio.sleep(wait)                # sleep OUTSIDE the lock
            yield

limiter = Budget(rpm=500, tpm=400_000, max_in_flight=32)`);

const PY_TEST = pre(String.raw`
# tests/test_triage.py  (pytest-recording = vcrpy for pytest; vcrpy records httpx too)
import pytest

@pytest.fixture(scope="module")
def vcr_config():
    return {"filter_headers": ["authorization", "x-api-key"],   # never commit a key
            "match_on": ["method", "path", "body"]}

@pytest.mark.vcr                     # cassette: tests/cassettes/test_triage/test_sev1.yaml
@pytest.mark.asyncio
async def test_sev1(llm_client):
    t = await triage(llm_client, "checkout: 5xx at 38% for 10 min, all zones")
    assert t.severity == "sev1" and t.service == "checkout"

# Error paths: fake the API with respx, no cassette needed
@pytest.mark.asyncio
async def test_retries_429_then_succeeds(llm_client, respx_mock):
    route = respx_mock.post("https://llm.test/v1/chat/completions").mock(side_effect=[
        httpx.Response(429, headers={"retry-after": "0"}),
        httpx.Response(200, json=FAKE_COMPLETION),
    ])
    await call_llm(llm_client, [{"role": "user", "content": "hi"}])
    assert route.call_count == 2

# An eval is a test with a threshold, run nightly against the live model
CASES = json.load(open("evals/triage_cases.json"))      # ~50 real alerts, labelled by on-call

@pytest.mark.eval
@pytest.mark.asyncio
async def test_triage_accuracy(live_client):
    hits = sum([(await triage(live_client, c["alert"])).severity == c["severity"] for c in CASES])
    assert hits / len(CASES) >= 0.90, f"severity accuracy {hits}/{len(CASES)}"`);

const PY_OTEL = pre(String.raw`
import os, re, time, hashlib
from opentelemetry import trace
tracer = trace.get_tracer("agent-service")
PROVIDER = os.environ.get("LLM_PROVIDER", "openai")      # a gen_ai.provider.name value

async def traced_stream(client, model: str, payload: dict):
    # GenAI semantic conventions (status: development): span name "{operation} {model}"
    with tracer.start_as_current_span(f"chat {model}") as span:
        span.set_attribute("gen_ai.operation.name", "chat")
        span.set_attribute("gen_ai.provider.name", PROVIDER)
        span.set_attribute("gen_ai.request.model", model)
        t0, first = time.monotonic(), True
        async for chunk in stream_chunks(client, model, payload):
            if first and chunk.text:
                span.set_attribute("gen_ai.response.time_to_first_chunk", time.monotonic() - t0)
                first = False
            if chunk.usage:                                   # usually on the last chunk
                span.set_attribute("gen_ai.response.model", chunk.model)   # the exact version that answered
                span.set_attribute("gen_ai.usage.input_tokens", chunk.usage.input)
                span.set_attribute("gen_ai.usage.output_tokens", chunk.usage.output)
                span.set_attribute("app.llm.cost_usd", price(model, chunk.usage))  # your own attribute
            yield chunk

async def traced_tool(name: str, call_id: str, fn, args):
    with tracer.start_as_current_span(f"execute_tool {name}") as span:
        span.set_attribute("gen_ai.operation.name", "execute_tool")
        span.set_attribute("gen_ai.tool.name", name)
        span.set_attribute("gen_ai.tool.call.id", call_id)
        return await fn(args)

# Logging prompts safely: hash + length + a short REDACTED preview, never the raw text
SECRET = re.compile(r"(sk-[A-Za-z0-9_-]{20,}|AKIA[0-9A-Z]{16}|eyJ[\w-]+\.[\w-]+\.[\w-]+)")
EMAIL = re.compile(r"[\w.+-]+@[\w-]+\.[\w.]+")

def redact(s: str) -> str:
    return EMAIL.sub("<email>", SECRET.sub("<secret>", s))

def log_prompt(run_id: str, prompt: str):
    log.info("llm_prompt", extra={"run_id": run_id,
                                  "prompt_sha": hashlib.sha256(prompt.encode()).hexdigest()[:12],
                                  "prompt_chars": len(prompt),
                                  "preview": redact(prompt[:200])})`);

INFRA.lessons.push({
  id: "py-llm-agent-service", track: "python", order: 12, icon: "🧠", level: 3, minutes: 18, tags: ["python", "ai-llm", "ai-agents", "concurrency", "testing", "tracing"],
  title: b("A Production Python LLM Service: Streaming, Structured Output, Agent Loops and Rate Limits",
           "שירות LLM ב-Python לפרודקשן: streaming, פלט מובנה, לולאת agent ומגבלות קצב"),
  tldr: b("A Python service that talks to LLMs is an async HTTP client with discipline: one shared pooled client with connect, read and total timeouts; SSE streaming whose upstream request dies when the user leaves; pydantic models as the contract for JSON and tool arguments, with repair on failure; an agent loop with step and cost budgets, idempotent tools and a checkpoint after every step; a rate limiter by requests AND tokens that is shared across pods; and cassettes, evals and an OpenTelemetry span per model and tool call.",
          "שירות Python שמדבר עם LLM הוא בעצם HTTP client אסינכרוני עם משמעת: לקוח משותף אחד עם pool ועם timeouts נפרדים לחיבור, לקריאה ולסך הכול; streaming ב-SSE שבו הבקשה למודל נסגרת ברגע שהמשתמש עוזב; מודלים של pydantic בתור החוזה ל-JSON ולארגומנטים של tools, עם תיקון כשהפלט לא תקין; לולאת agent עם תקציב צעדים ועלות, tools אידמפוטנטיים ו-checkpoint אחרי כל צעד; limiter לפי בקשות וגם לפי token-ים שמשותף לכל ה-Pod-ים; ובסוף הקלטות, evals ו-span של OpenTelemetry על כל קריאה למודל ועל כל tool שרץ."),
  analogy: b("Think of a busy restaurant that orders from one expensive supplier. You keep one delivery account instead of opening a new one per dish, you cancel an order the moment the diner walks out, you check every delivery against the order sheet before it reaches the kitchen, the head chef has a budget per table, and the whole restaurant chain, not each branch separately, has to respect the supplier's weekly quota.",
             "תחשוב על מסעדה עמוסה שמזמינה מספק אחד ויקר. יש לה חשבון משלוחים אחד ולא חשבון חדש לכל מנה, היא מבטלת הזמנה ברגע שהסועד קם והולך, היא בודקת כל משלוח מול דף ההזמנה לפני שהוא נכנס למטבח, לשף יש תקציב לכל שולחן, וכל רשת המסעדות יחד, לא כל סניף בנפרד, צריכה לעמוד במכסה השבועית של הספק."),
  sections: [
    sec("One shared client: pooling and real timeouts", "לקוח HTTP משותף אחד, עם pool ועם timeouts נכונים",
      `<p>The most common bug in a new LLM service is <code>async with httpx.AsyncClient() as c:</code> <strong>inside the handler</strong>. Every request pays a new TCP and TLS handshake (tens to hundreds of ms), nothing limits how many sockets you open, and under load you run out of file descriptors. Create <strong>one</strong> client per process in the app's <code>lifespan</code> and reuse it. The same rule holds for a provider's SDK client: it wraps an httpx client of its own.</p>${PY_CLIENT}<ul><li><strong>connect</strong>: short (2-5 s). A slow handshake means the endpoint is in trouble, so fail fast and retry.</li><li><strong>read</strong>: the longest silence between two chunks, not the duration of the call. A model that "thinks" for 40 s before the first token needs a generous read timeout; a stream that trickles one token every 50 s never trips a 60 s read timeout at all.</li><li><strong>total</strong>: httpx has none, so wrap the call in <code>asyncio.timeout()</code>. That is the number your users and your SLO care about. See <a href="#/lesson/py-asyncio-deep">asyncio in depth</a> for how cancellation unwinds.</li><li><strong>pool</strong>: a <code>PoolTimeout</code> means all 50 connections are busy. That is a saturation signal (too much concurrency, or the provider is slow), not a reason to retry blindly.</li></ul><blockquote>💡 Point <code>base_url</code> at your AI gateway instead of the provider when you have one. Keys, quotas, fallbacks and caching then live in one place. See <a href="#/lesson/ai-gateway-design">AI gateway design</a>.</blockquote>`,
      `<p>הבאג הכי נפוץ בשירות LLM חדש הוא <code>async with httpx.AsyncClient() as c:</code> <strong>בתוך ה-handler</strong>. כל בקשה משלמת על handshake חדש של TCP ושל TLS (עשרות עד מאות ms), אף אחד לא מגביל כמה sockets נפתחים, ותחת עומס נגמרים ה-file descriptors. יוצרים לקוח <strong>אחד</strong> לכל תהליך ב-<code>lifespan</code> של האפליקציה ומשתמשים בו שוב ושוב. אותו כלל תקף גם ללקוח של ה-SDK של הספק, כי גם הוא עוטף לקוח httpx משלו.</p>${PY_CLIENT}<ul><li><strong>זמן חיבור (connect):</strong> קצר, 2-5 שניות. כש-handshake איטי, זה אומר שה-endpoint בבעיה, אז נכשלים מהר ומנסים שוב.</li><li><strong>זמן קריאה (read):</strong> השקט הארוך ביותר בין שני chunks, לא משך הקריאה כולה. מודל ש"חושב" 40 שניות לפני ה-token הראשון צריך read נדיב, ו-stream שמטפטף token כל 50 שניות לא יפיל אף פעם read של 60 שניות.</li><li><strong>זמן כולל (total):</strong> ל-httpx אין כזה, אז עוטפים את הקריאה ב-<code>asyncio.timeout()</code>. זה המספר שמעניין את המשתמש ואת ה-SLO. איך הביטול מתגלגל אחורה מוסבר ב-<a href="#/lesson/py-asyncio-deep">asyncio לעומק</a>.</li><li><strong>המתנה ל-pool:</strong> שגיאת <code>PoolTimeout</code> אומרת שכל 50 החיבורים תפוסים. זה סימן לרוויה (יותר מדי concurrency, או ספק איטי), ולא סיבה לנסות שוב בעיניים עצומות.</li></ul><blockquote>💡 אם יש לך AI gateway, כוון אליו את <code>base_url</code> במקום לספק. כך מפתחות, מכסות, fallbacks ו-caching יושבים במקום אחד. ראה <a href="#/lesson/ai-gateway-design">תכנון AI gateway</a>.</blockquote>`),
    sec("Streaming tokens over SSE, and cancelling when the user leaves", "הזרמת token-ים ב-SSE, וביטול כשהמשתמש עוזב",
      `<p>Users judge an LLM product by <strong>time to first token</strong>, not total time, so you stream. Server-Sent Events is plain HTTP: <code>Content-Type: text/event-stream</code> and lines of <code>event:</code> / <code>data:</code> separated by a blank line. FastAPI 0.135+ has it built in: return <code>EventSourceResponse</code> and <code>yield</code> events. It also sends a keep-alive comment every 15 s and sets <code>Cache-Control: no-cache</code>.</p>${PY_SSE}<p><strong>Cancellation is about money.</strong> When the browser disconnects, the server notices either as a cancellation inside your generator or as a failed write on the next chunk (it depends on the server and the Starlette version), and the explicit <code>is_disconnected()</code> check catches it within one chunk. In every case your code must <strong>leave the <code>async with client.stream()</code> block</strong>, because that is what closes the upstream connection. Once the connection closes, the provider usually stops generating. Whether billing stops at the same moment depends on the provider. Without that, a 4,000-token answer nobody reads keeps running and keeps a pool connection busy.</p><ul><li><strong>Never swallow <code>CancelledError</code></strong> (<code>except Exception</code> is fine on Python 3.8+, a bare <code>except:</code> or <code>except BaseException</code> is not). Clean up in <code>finally</code> and let it propagate.</li><li><strong>Don't move the upstream call into <code>asyncio.create_task</code> with a queue</strong> unless you cancel that task in <code>finally</code>. An orphan task keeps reading after the request is gone.</li><li><strong>Errors after the first byte</strong> can't change the status, which is already 200. Send an <code>event: error</code> and let the client show it.</li><li><strong>Proxies</strong> buffer by default: add <code>X-Accel-Buffering: no</code> for nginx and raise its read timeout above your longest silence.</li><li>The browser's <code>EventSource</code> only does GET. For POST with a JSON body, read the stream with <code>fetch()</code> and a <code>ReadableStream</code>.</li></ul>`,
      `<p>משתמשים שופטים מוצר LLM לפי <strong>הזמן עד ה-token הראשון</strong>, לא לפי הזמן הכולל, ולכן מזרימים. הפרוטוקול Server-Sent Events הוא HTTP רגיל: הכותרת <code>Content-Type: text/event-stream</code> ושורות של <code>event:</code> ו-<code>data:</code> שמופרדות בשורה ריקה. בגרסה 0.135 ומעלה של FastAPI זה מובנה: מחזירים <code>EventSourceResponse</code> ועושים <code>yield</code> לאירועים. הוא גם שולח הערת keep-alive כל 15 שניות וקובע <code>Cache-Control: no-cache</code>.</p>${PY_SSE}<p><strong>ביטול הוא עניין של כסף.</strong> כשהדפדפן מתנתק, השרת מרגיש בזה או כביטול בתוך ה-generator או ככתיבה שנכשלת ב-chunk הבא (תלוי בשרת ובגרסת Starlette), והבדיקה המפורשת של <code>is_disconnected()</code> תופסת את זה תוך chunk אחד. בכל מקרה הקוד שלך חייב <strong>לצאת מהבלוק של <code>async with client.stream()</code></strong>, כי זה מה שסוגר את החיבור למודל. ברגע שהחיבור נסגר, הספק בדרך כלל מפסיק לייצר, ואם החיוב נעצר באותו רגע תלוי בספק. בלי זה, תשובה של 4,000 token-ים שאף אחד לא קורא ממשיכה לרוץ ומחזיקה חיבור תפוס ב-pool.</p><ul><li><strong>אסור לבלוע <code>CancelledError</code>.</strong> הביטוי <code>except Exception</code> בסדר מאז Python 3.8, אבל <code>except:</code> ריק או <code>except BaseException</code> לא. מנקים ב-<code>finally</code> ונותנים לחריגה לעבור הלאה.</li><li><strong>לא מעבירים את הקריאה למודל לתוך <code>asyncio.create_task</code> עם תור</strong>, אלא אם מבטלים את ה-task הזה ב-<code>finally</code>. task יתום ממשיך לקרוא גם אחרי שהבקשה נעלמה.</li><li><strong>שגיאה אחרי הבייט הראשון</strong> כבר לא יכולה לשנות את הסטטוס, שהוא כבר 200. שולחים <code>event: error</code> ונותנים ללקוח להציג אותה.</li><li><strong>שרתי proxy</strong> עושים buffering כברירת מחדל: מוסיפים <code>X-Accel-Buffering: no</code> בשביל nginx ומעלים את ה-read timeout שלו מעל השקט הארוך ביותר שלך.</li><li><strong>בדפדפן,</strong> האובייקט <code>EventSource</code> יודע לעשות רק GET. בשביל POST עם גוף JSON קוראים את ה-stream עם <code>fetch()</code> ו-<code>ReadableStream</code>.</li></ul>`),
    sec("Structured output: pydantic as the contract with the model", "פלט מובנה: pydantic בתור החוזה עם המודל",
      `<p>Model output is <strong>untrusted input</strong>, exactly like a request body. The rule from <a href="#/lesson/py-typing-validation">typing and validation</a> applies: parse it at the boundary into a pydantic model, and let the rest of the code see only typed objects. The same class does three jobs: it generates the JSON Schema you send, it validates what comes back, and it documents the contract for the next engineer.</p>${PY_STRUCT}<ul><li><strong>Constrained modes</strong> ("JSON mode", or strict schema-constrained output where the provider offers it) make broken JSON rare. Validate anyway: they can't enforce your business rules, and a truncated answer (<code>finish_reason: "length"</code>) is still invalid.</li><li><strong>Repair, then give up.</strong> One or two repair rounds fix most failures. Count them in a metric: a jump after a model upgrade is your first signal of a regression.</li><li><strong>Tool arguments are the same problem.</strong> <code>arguments</code> arrives as a JSON <em>string</em>. Validate it with the tool's pydantic model, and on failure return the error to the model as the tool result instead of crashing the run.</li><li><strong>Keep schemas small and flat.</strong> Deeply nested unions and huge enums cost tokens on every call and confuse models. <code>Literal</code>, bounded strings and numeric ranges help the most.</li></ul>`,
      `<p>הפלט של המודל הוא <strong>קלט לא אמין</strong>, בדיוק כמו גוף של בקשה. הכלל מהשיעור על <a href="#/lesson/py-typing-validation">טיפוסים ו-validation</a> תקף גם כאן: מפענחים אותו בגבול לתוך מודל של pydantic, ושאר הקוד רואה רק אובייקטים עם טיפוסים. אותה מחלקה עושה שלוש עבודות: היא מייצרת את ה-JSON Schema ששולחים, היא בודקת את מה שחוזר, והיא מתעדת את החוזה למהנדס הבא.</p>${PY_STRUCT}<ul><li><strong>מצבים מוגבלים</strong> (מצב JSON, או פלט שמוגבל לסכמה במצב strict כשהספק מציע אותו) הופכים JSON שבור לנדיר. בודקים בכל זאת: הם לא אוכפים את חוקי העסק שלך, ותשובה שנקטעה באמצע (<code>finish_reason: "length"</code>) עדיין לא תקינה.</li><li><strong>מתקנים, ואז מוותרים.</strong> סבב תיקון אחד או שניים פותר את רוב הכשלים. סופרים אותם במטריקה: קפיצה אחרי שדרוג מודל היא הסימן הראשון לרגרסיה.</li><li><strong>הארגומנטים של tools הם אותה בעיה.</strong> השדה <code>arguments</code> מגיע כ<em>מחרוזת</em> JSON. בודקים אותו עם מודל ה-pydantic של ה-tool, וכשהוא נכשל מחזירים את השגיאה למודל בתור תוצאת ה-tool במקום להפיל את הריצה.</li><li><strong>שומרים על סכמות קטנות ושטוחות.</strong> סכמות עם unions מקוננים עמוק ועם enums ענקיים עולות token-ים בכל קריאה ומבלבלות את המודל. הכי עוזרים <code>Literal</code>, מחרוזות עם אורך מוגבל וטווחים של מספרים.</li></ul>`),
    sec("A plain-Python agent loop: budgets, tools, checkpoints", "לולאת agent בקוד פשוט: תקציבים, כלים ו-checkpoint אחרי כל צעד",
      `<p>An agent is a loop: call the model, run the tools it asked for, append the results, repeat until it answers without tool calls. You don't need a framework to write one, and writing it once by hand shows you exactly where production breaks. The architecture behind it is in <a href="#/lesson/ai-agent-runtime">agent runtimes</a>; this is the Python.</p>${PY_LOOP}<ul><li><strong>Budgets live in code, not in the prompt.</strong> Steps, tokens and dollars are checked before every model call. When one runs out, stop with a reason and a partial answer, and alert if the rate of <code>budget_exceeded</code> rises.</li><li><strong>A timeout per tool.</strong> A slow internal API must not eat the whole run. A timeout becomes a tool result the model can react to ("try a smaller window").</li><li><strong>Idempotency keys.</strong> The key is built from <code>run_id</code>, step and <code>tool_call_id</code> and passed to the downstream API (an <code>Idempotency-Key</code> header or a unique constraint). See <a href="#/lesson/pr-idempotency">idempotency</a>.</li><li><strong>Where to checkpoint, and why twice.</strong> Save right after the model's reply, before running any tool. If you crash and resume, you run the <em>same</em> tool calls with the same ids, so the same keys, so no double restart. If you only saved after the tools, a resume would call the model again, get <em>new</em> call ids, new keys, and do the side effect twice. Then save after every tool result, so a resume skips what is done.</li><li><strong>The store</strong> can be a Postgres row with the run as JSONB, keyed by <code>run_id</code>, plus a lease so a second worker can pick up a run whose worker died.</li></ul><blockquote>⚠️ This loop survives crashes but not much more. Waiting days for a human approval, timers and retries with history are what durable execution engines are for: see <a href="#/lesson/arch-durable-execution">durable execution</a>. Permissions and audit are in <a href="#/lesson/agents-prod-operations">running agents in production</a>.</blockquote>`,
      `<p>סוכן (agent) הוא לולאה: קוראים למודל, מריצים את ה-tools שהוא ביקש, מוסיפים את התוצאות, וחוזרים עד שהוא עונה בלי tool calls. לא צריך framework כדי לכתוב אחת כזו, וכשכותבים אותה פעם אחת ביד רואים בדיוק איפה פרודקשן נשבר. הארכיטקטורה שמאחוריה מוסברת ב-<a href="#/lesson/ai-agent-runtime">agent runtimes</a>, וכאן רואים אותה בקוד Python.</p>${PY_LOOP}<ul><li><strong>התקציבים יושבים בקוד, לא ב-prompt.</strong> צעדים, token-ים ודולרים נבדקים לפני כל קריאה למודל. כשאחד מהם נגמר עוצרים עם סיבה ועם תשובה חלקית, ומתריעים אם שיעור ה-<code>budget_exceeded</code> עולה.</li><li><strong>לכל tool יש timeout משלו.</strong> API פנימי איטי לא יכול לאכול את כל הריצה. timeout הופך לתוצאת tool שהמודל יכול להגיב אליה (למשל לנסות חלון זמן קטן יותר).</li><li><strong>מפתחות idempotency.</strong> המפתח נבנה מ-<code>run_id</code>, מהצעד ומ-<code>tool_call_id</code>, ועובר ל-API שמבצע את הפעולה (כותרת <code>Idempotency-Key</code> או unique constraint). ראה <a href="#/lesson/pr-idempotency">אידמפוטנטיות</a>.</li><li><strong>איפה שומרים checkpoint, ולמה פעמיים.</strong> שומרים מיד אחרי התשובה של המודל, לפני שמריצים tool כלשהו. אם קורסים וממשיכים, מריצים את <em>אותן</em> קריאות עם אותם מזהים, ולכן אותם מפתחות, ואין restart כפול. אם היית שומר רק אחרי ה-tools, ההמשך היה קורא שוב למודל, מקבל מזהים <em>חדשים</em> ומפתחות חדשים, ומבצע את הפעולה פעמיים. אחר כך שומרים אחרי כל תוצאת tool, כדי שההמשך ידלג על מה שכבר נעשה.</li><li><strong>האחסון</strong> יכול להיות שורה ב-Postgres שמחזיקה את הריצה כ-JSONB לפי <code>run_id</code>, ועוד lease כדי ש-worker אחר יוכל לקחת ריצה שה-worker שלה מת.</li></ul><blockquote>⚠️ הלולאה הזו שורדת קריסות, אבל לא הרבה מעבר לזה. המתנה של ימים לאישור של אדם, טיימרים ו-retries עם היסטוריה הם בדיוק התפקיד של מנועי durable execution: ראה <a href="#/lesson/arch-durable-execution">durable execution</a>. הרשאות ו-audit נמצאים בשיעור על <a href="#/lesson/agents-prod-operations">הפעלת agents בפרודקשן</a>.</blockquote>`),
    sec("Provider limits are a shared resource: 429, backoff, fallback", "מגבלות הספק הן משאב משותף: 429, backoff ומודל גיבוי",
      `<p>Providers limit you by <strong>requests per minute AND tokens per minute</strong> (often input and output separately), per key or per organization. Exceed either and you get <strong>429</strong>, usually with <code>Retry-After</code>. Overload on their side shows up as 5xx (some providers use 529). Retry only what can succeed on a second try, respect <code>Retry-After</code>, and add jitter so a thousand clients don't retry in the same millisecond.</p>${PY_RETRY}<p>Better than retrying a 429 is not causing it. Limit yourself <em>before</em> the call, by requests and by estimated tokens, with a cap on in-flight calls:</p>${PY_LIMITER}<ul><li><strong>Why per-pod limits break.</strong> This limiter lives in one process. Ten pods with a 500 RPM limiter each send 5,000 RPM at a 500 RPM quota, and the HPA makes it worse exactly when traffic peaks. Dividing the quota by the replica count breaks on every scale event. Move the bucket to <strong>Redis</strong> (one atomic Lua script per key and model) or to an <strong>AI gateway</strong> that all pods go through. The algorithms are in <a href="#/lesson/pr-rate-limiters">rate limiters</a>.</li><li><strong>Retries multiply.</strong> Provider SDKs often retry by default. Your tenacity loop on top, plus a retry in the caller, turns one failure into dozens of calls. Pick one layer that retries.</li><li><strong>Fallback is a product decision.</strong> The backup model may be weaker, slower or cost differently, and your prompts and schemas must have been tested on it. Count fallbacks in a metric and alert on them.</li></ul>`,
      `<p>הספקים מגבילים אותך לפי <strong>בקשות לדקה וגם token-ים לדקה</strong> (הרבה פעמים קלט ופלט בנפרד), לכל מפתח או לכל ארגון. חורגים מאחד מהם ומקבלים <strong>429</strong>, בדרך כלל עם <code>Retry-After</code>. עומס בצד שלהם נראה כמו 5xx (יש ספקים שמשתמשים ב-529). מנסים שוב רק מה שיכול להצליח בניסיון השני, מכבדים את <code>Retry-After</code>, ומוסיפים jitter כדי שאלף לקוחות לא ינסו שוב באותה מילישנייה.</p>${PY_RETRY}<p>עדיף לא לגרום ל-429 מאשר לנסות שוב אחריו. מגבילים את עצמך <em>לפני</em> הקריאה, לפי בקשות ולפי הערכת token-ים, עם תקרה על מספר הקריאות שבאוויר:</p>${PY_LIMITER}<ul><li><strong>למה limiter לכל Pod נשבר.</strong> ה-limiter הזה חי בתוך תהליך אחד. עשרה Pod-ים עם limiter של 500 RPM כל אחד שולחים 5,000 RPM מול מכסה של 500, וה-HPA מחמיר את זה בדיוק בשיא התנועה. חלוקת המכסה במספר ה-replicas נשברת בכל scale. מעבירים את ה-bucket ל-<strong>Redis</strong> (סקריפט Lua אטומי אחד לכל מפתח ומודל) או ל-<strong>AI gateway</strong> שכל ה-Pod-ים עוברים דרכו. האלגוריתמים מוסברים ב-<a href="#/lesson/pr-rate-limiters">rate limiters</a>.</li><li><strong>ניסיונות חוזרים מתרבים.</strong> הרבה SDK-ים של ספקים עושים retry כברירת מחדל. לולאת tenacity שלך מעליהם, ועוד retry אצל מי שקורא לך, הופכות כשל אחד לעשרות קריאות. בוחרים שכבה אחת שעושה retry.</li><li><strong>מודל גיבוי הוא החלטה של מוצר.</strong> המודל השני יכול להיות חלש יותר, איטי יותר או במחיר אחר, וה-prompts והסכמות שלך צריכים להיבדק גם עליו. סופרים מעברים אליו במטריקה ומתריעים עליהם.</li></ul>`),
    sec("Testing and observability: cassettes, evals, a span per call", "בדיקות ו-observability: הקלטות, evals ו-span לכל קריאה",
      `<p><strong>CI must not call a live model.</strong> It is slow, it costs money, it needs a key in CI, and it is not deterministic. Record real responses once into cassettes and replay them; fake error paths (429, timeouts, broken JSON) with <code>respx</code>. Quality is a separate question, answered by <strong>evals</strong>: a labelled set and a threshold, run nightly or before a model or prompt change. More in <a href="#/lesson/ai-agent-evals">agent evals</a>.</p>${PY_TEST}<p><strong>Trace every model call and every tool call.</strong> OpenTelemetry has GenAI semantic conventions (still marked "development", so pin the version you follow): a span <code>chat {model}</code> with token counts, the response model and time to first chunk, and a span <code>execute_tool {name}</code> per tool. Cost is not in the conventions, so add your own attribute.</p>${PY_OTEL}<ul><li><strong>Record <code>gen_ai.response.model</code>,</strong> not only the requested one. An alias like "latest" moves under you, and this is how you see which version answered.</li><li><strong>Latency is two numbers:</strong> time to first chunk (what the user feels) and total. Alert on the p95 of both, and keep tokens and cost as metrics too, not only on spans, so dashboards don't depend on sampling.</li><li><strong>Prompts are user data.</strong> They contain names, emails, tickets and sometimes pasted secrets. The conventions make full message content opt-in for this reason. Log a hash, a length and a short redacted preview; if you must keep full prompts for debugging, store them in a separate place with restricted access and a short retention.</li><li><strong>Secrets leak through tooling,</strong> not only logs: cassettes with an <code>Authorization</code> header, DEBUG-level HTTP logging, and exception messages that echo the request body.</li></ul>`,
      `<p><strong>אסור ל-CI לקרוא למודל אמיתי.</strong> זה איטי, זה עולה כסף, זה דורש מפתח ב-CI, וזה לא דטרמיניסטי. מקליטים תשובות אמיתיות פעם אחת לתוך cassettes ומנגנים אותן שוב, ומזייפים את מסלולי השגיאה (429, timeouts, JSON שבור) עם <code>respx</code>. איכות היא שאלה נפרדת, ועליה עונים <strong>evals</strong>: סט מתויג וסף, שרצים כל לילה או לפני החלפת מודל או prompt. עוד בשיעור על <a href="#/lesson/ai-agent-evals">evals ל-agents</a>.</p>${PY_TEST}<p><strong>עושים trace לכל קריאה למודל ולכל קריאה ל-tool.</strong> ל-OpenTelemetry יש semantic conventions ל-GenAI (עדיין בסטטוס development, אז נועלים את הגרסה שאתה עוקב אחריה): span בשם <code>chat {model}</code> עם מספרי token-ים, המודל שענה והזמן עד ה-chunk הראשון, ו-span בשם <code>execute_tool {name}</code> לכל tool. עלות לא מופיעה ב-conventions, אז מוסיפים attribute משלך.</p>${PY_OTEL}<ul><li><strong>רושמים את <code>gen_ai.response.model</code>,</strong> לא רק את המודל שביקשת. כינוי כמו "latest" זז מתחתיך, וכך רואים איזו גרסה ענתה בפועל.</li><li><strong>ל-latency יש שני מספרים:</strong> הזמן עד ה-chunk הראשון (מה שהמשתמש מרגיש) והזמן הכולל. מתריעים על ה-p95 של שניהם, ושומרים token-ים ועלות גם כמטריקות ולא רק על spans, כדי שהדשבורדים לא יהיו תלויים ב-sampling.</li><li><strong>ה-prompts הם מידע של משתמשים.</strong> יש בהם שמות, כתובות מייל, טיקטים ולפעמים סודות שמישהו הדביק. בגלל זה ה-conventions מגדירים תוכן מלא של הודעות כ-opt-in. רושמים hash, אורך ותצוגה קצרה אחרי השחרה; ואם חייבים לשמור prompts מלאים לדיבאג, שומרים אותם במקום נפרד עם גישה מוגבלת ותקופת שמירה קצרה.</li><li><strong>סודות דולפים דרך הכלים,</strong> לא רק דרך הלוגים: cassettes עם כותרת <code>Authorization</code>, לוגים של HTTP ברמת DEBUG, והודעות חריגה שמדפיסות את גוף הבקשה.</li></ul>`)
  ],
  diagram: `browser --POST /chat--> FastAPI handler ---------------------------+
   ^  SSE tokens (event: token / done)                               |
   |                                                                v
   |                         agent loop: step / token / $ budget
   |                           |                          |
   |            limiter (RPM + TPM, Redis/gateway)   tool runner (timeout, idempotency key)
   |                           |                          |
   |              one shared httpx.AsyncClient        internal APIs
   |                           |
   +---- tokens ------  LLM API (main-model) --429/5xx, retries spent--> backup-model

checkpoint store (Postgres/Redis): after each model reply, after each tool result
OpenTelemetry: span "chat <model>" + span "execute_tool <name>" --> collector`,
  handsOn: [
    { cmd: "curl -N -X POST localhost:8000/chat -H 'content-type: application/json' -d '{\"messages\":[{\"role\":\"user\",\"content\":\"explain DNS in 5 lines\"}]}'",
      what: b("-N turns off curl's buffering, so you see each event: token line as it arrives. Press Ctrl+C in the middle and check the service log for \"client gone, closing upstream\": that is the cancellation path working.",
              "הדגל -N מכבה את ה-buffering של curl, כך שרואים כל שורת event: token ברגע שהיא מגיעה. לחץ Ctrl+C באמצע ובדוק שבלוג של השירות מופיעה השורה של client gone: זה מסלול הביטול שעובד.") },
    { cmd: "python -c \"import json; from app.tools import LookupDeploys; print(json.dumps(LookupDeploys.model_json_schema(), indent=2))\"",
      what: b("Print the JSON Schema the model actually receives for one tool. Check the description, the bounds (minimum/maximum) and the required list: this is the whole contract the model sees.",
              "מדפיס את ה-JSON Schema שהמודל באמת מקבל עבור tool אחד. בדוק את התיאור, את הגבולות (minimum ו-maximum) ואת רשימת השדות החובה: זה כל החוזה שהמודל רואה.") },
    { cmd: "pytest --record-mode=none -m 'not eval' -q",
      what: b("Run the suite the way CI should: replay cassettes only, and any request without a recording fails instead of reaching the network. Record or refresh with --record-mode=once on a dev machine, then review the cassette diff before committing.",
              "מריץ את הטסטים כמו שצריך ב-CI: רק ניגון של cassettes, וכל בקשה בלי הקלטה נכשלת במקום לצאת לרשת. מקליטים או מרעננים עם --record-mode=once במחשב פיתוח, ובודקים את ה-diff של ההקלטה לפני commit.") }
  ],
  mnemonic: b("One client, one stream that closes, one schema that's checked, one budget that's enforced, one limiter shared by all pods, one span per call.",
              "לקוח אחד, stream שנסגר, סכמה שנבדקת, תקציב שנאכף, limiter אחד לכל ה-Pod-ים ו-span לכל קריאה."),
  pitfalls: [
    b("Creating an AsyncClient per request: a TLS handshake on every call, no connection limit, and file descriptors that run out under load. One client per process, from lifespan.",
      "יצירת AsyncClient חדש בכל בקשה: handshake של TLS בכל קריאה, אין הגבלה על חיבורים, וה-file descriptors נגמרים תחת עומס. לקוח אחד לכל תהליך, מתוך lifespan."),
    b("Trusting the read timeout as a total timeout. A stream that sends a token every 30 seconds never trips read=60 and can run for an hour. Wrap the whole call in asyncio.timeout().",
      "להתייחס ל-read timeout כאילו הוא זמן כולל. כש-stream שולח token כל 30 שניות, הוא לא יפיל אף פעם read של 60 שניות ויכול לרוץ שעה. עוטפים את כל הקריאה ב-asyncio.timeout()."),
    b("Retrying everything: a 400 fails the same way five times, a side-effecting tool runs twice, and SDK retries times your retries times the caller's retries turn one outage into a retry storm.",
      "לעשות retry על הכול: שגיאת 400 תיכשל באותה צורה חמש פעמים, tool עם side effect ירוץ פעמיים, וה-retries של ה-SDK כפול שלך כפול של מי שקורא לך הופכים תקלה אחת לסערת retries."),
    b("Logging full prompts and responses at INFO. They hold customer data and pasted secrets, and logs are kept longer and read by more people than the database. Hash, measure and redact instead.",
      "לרשום prompts ותשובות מלאים ברמת INFO. יש בהם מידע של לקוחות וסודות שהודבקו, ולוגים נשמרים יותר זמן ונקראים על ידי יותר אנשים מאשר מסד הנתונים. במקום זה עושים hash, מודדים אורך ומשחירים.")
  ],
  interview: [
    { q: b("Design the retry and rate-limit policy for a service that calls an LLM API from 20 pods.",
           "תכנן את מדיניות ה-retry וה-rate limit לשירות שקורא ל-API של LLM מ-20 Pod-ים."),
      a: b("Limit before calling: a token bucket by requests and by estimated tokens, shared across pods in Redis or enforced by an AI gateway, because 20 local limiters each think they own the quota. Cap in-flight calls per pod with a semaphore for backpressure. Retry only 429, 5xx/overloaded and connection errors, never 4xx; honour Retry-After, otherwise exponential backoff with full jitter, max ~5 attempts and a total deadline. Retry in one layer only (turn off SDK retries if you have your own). When retries are spent or the circuit is open, fall back to a second model that the prompts were tested on, and alert on the fallback rate.",
           "מגבילים לפני הקריאה: token bucket לפי בקשות ולפי הערכת token-ים, משותף לכל ה-Pod-ים ב-Redis או נאכף ב-AI gateway, כי 20 limiters מקומיים חושבים כל אחד שהמכסה כולה שלו. בכל Pod מגבילים את מספר הקריאות שבאוויר עם semaphore, בשביל backpressure. עושים retry רק על 429, על 5xx או עומס, ועל שגיאות חיבור, אף פעם לא על 4xx אחר; מכבדים את Retry-After, ובלעדיו backoff אקספוננציאלי עם full jitter, עד 5 ניסיונות בערך ועם deadline כולל. retry רק בשכבה אחת (מכבים את ה-retries של ה-SDK אם יש לך משלך). כשה-retries נגמרו או שה-circuit פתוח, עוברים למודל גיבוי שה-prompts נבדקו עליו, ומתריעים על שיעור המעברים.") },
    { q: b("A user closes the tab while a long answer is streaming. Walk through what happens in your Python service, and how you make sure you stop paying.",
           "משתמש סוגר את הטאב באמצע תשובה ארוכה שמוזרמת. תאר מה קורה בשירות ה-Python שלך, ואיך אתה מוודא שאתה מפסיק לשלם."),
      a: b("The TCP connection closes. Depending on the server, the response generator is cancelled (CancelledError at its current await) or the next write fails; I also check request.is_disconnected() between chunks. The upstream call runs inside async with client.stream(...) in the same task, so leaving the generator exits that block and closes the upstream HTTP connection, and the provider stops generating. Things that break it: catching CancelledError and continuing, running the upstream read in a detached create_task, or buffering the whole answer before streaming. I verify it with curl -N plus Ctrl+C and a log line or a span event, and by comparing billed output tokens with tokens actually sent to clients.",
           "חיבור ה-TCP נסגר. תלוי בשרת, ה-generator של התשובה מבוטל (CancelledError ב-await הנוכחי) או שהכתיבה הבאה נכשלת; בנוסף אני בודק את request.is_disconnected() בין chunks. הקריאה למודל רצה בתוך async with client.stream(...) באותו task, כך שהיציאה מה-generator יוצאת גם מהבלוק וסוגרת את חיבור ה-HTTP למודל, והספק מפסיק לייצר. מה ששובר את זה: לתפוס CancelledError ולהמשיך, להריץ את הקריאה למודל ב-create_task מנותק, או לאסוף את כל התשובה לפני שמזרימים. אני מוודא את זה עם curl -N ו-Ctrl+C ושורת לוג או span event, ובהשוואה בין token-ים של פלט שחויבו לבין token-ים שבאמת נשלחו ללקוחות.") },
    { q: b("How do you test an agent in CI when the model is non-deterministic?",
           "איך בודקים agent ב-CI כשהמודל לא דטרמיניסטי?"),
      a: b("Split it. The code around the model is deterministic and tested like any code: replay recorded responses (cassettes) for the happy path, fake 429s, timeouts, malformed JSON and bad tool arguments with respx, and assert on the loop's behaviour: budgets stop it, repairs happen, tools get the same idempotency key on resume. No network in CI. Model quality is measured separately with evals: a labelled set of real cases, a scoring function and a threshold, run nightly and before any model or prompt change, with results tracked over time. A PR that changes a prompt runs the eval set as a gate.",
           "מפצלים. הקוד שמסביב למודל הוא דטרמיניסטי ונבדק כמו כל קוד: מנגנים תשובות מוקלטות (cassettes) למסלול התקין, מזייפים 429, timeouts, JSON שבור וארגומנטים לא תקינים ל-tools עם respx, ובודקים את ההתנהגות של הלולאה: התקציבים עוצרים אותה, התיקונים קורים, ו-tools מקבלים אותו מפתח idempotency כשממשיכים אחרי קריסה. אין רשת ב-CI. את איכות המודל מודדים בנפרד עם evals: סט מתויג של מקרים אמיתיים, פונקציית ניקוד וסף, שרצים כל לילה ולפני כל החלפת מודל או prompt, והתוצאות נשמרות לאורך זמן. כל PR שמשנה prompt מריץ את סט ה-evals כתנאי למיזוג.") }
  ],
  quiz: [
    { q: b("Your httpx client has <code>Timeout(connect=5, read=60)</code>. A stream sends one token every 30 seconds for 20 minutes. What stops it?",
           "ללקוח httpx שלך יש <code>Timeout(connect=5, read=60)</code>. יש stream ששולח token אחד כל 30 שניות במשך 20 דקות. מה עוצר אותו?"),
      options: [b("The read timeout after 60 s", "ה-read timeout אחרי 60 שניות"), b("httpx's default total timeout of 5 minutes", "ה-timeout הכולל של httpx, שהוא 5 דקות כברירת מחדל"), b("Nothing, unless you wrap the call in asyncio.timeout()", "שום דבר, אלא אם עוטפים את הקריאה ב-asyncio.timeout()"), b("The connection pool's keepalive expiry", "ה-keepalive expiry של ה-pool")], answer: 2,
      explain: b("read limits the gap between chunks, and 30 s is under 60 s. httpx has no total timeout, so the end-to-end budget has to come from asyncio.timeout() or a task deadline.",
                 "ה-read מגביל את הפער בין chunks, ו-30 שניות זה פחות מ-60. ל-httpx אין timeout כולל, אז התקציב מקצה לקצה חייב להגיע מ-asyncio.timeout() או מ-deadline על ה-task.") },
    { q: b("Your SSE generator wraps the upstream loop in <code>try: ... except BaseException: pass</code>. The user closes the tab. What happens?",
           "ה-generator של ה-SSE עוטף את הלולאה מול המודל ב-<code>try: ... except BaseException: pass</code>. המשתמש סוגר את הטאב. מה קורה?"),
      options: [b("FastAPI closes the upstream connection anyway", "FastAPI סוגר בכל מקרה את החיבור למודל"), b("The cancellation is swallowed, so the upstream stream may keep running and you keep paying for tokens nobody reads", "הביטול נבלע, כך שה-stream מול המודל עלול להמשיך לרוץ ואתה ממשיך לשלם על token-ים שאף אחד לא קורא"), b("The browser reconnects and gets the rest", "הדפדפן מתחבר מחדש ומקבל את ההמשך"), b("The provider returns 499", "הספק מחזיר 499")], answer: 1,
      explain: b("CancelledError is a BaseException. Catching it without re-raising stops the cancellation from unwinding through async with client.stream(), which is what closes the upstream connection.",
                 "החריגה CancelledError היא תת-מחלקה של BaseException ולא של Exception, ולכן except כזה תופס אותה. אם תופסים אותו בלי לזרוק שוב, הביטול לא מתגלגל דרך async with client.stream(), וזה בדיוק מה שסוגר את החיבור למודל.") },
    { q: b("Each of 10 pods runs a local limiter set to the provider's quota of 500 RPM. What happens at peak?",
           "כל אחד מ-10 Pod-ים מריץ limiter מקומי שמוגדר למכסה של הספק, 500 RPM. מה קורה בשיא?"),
      options: [b("The pods coordinate through the provider's headers", "ה-Pod-ים מתאמים ביניהם דרך הכותרות של הספק"), b("Up to 5,000 RPM hit a 500 RPM quota and you get a wave of 429s; the limiter must be shared (Redis or a gateway)", "עד 5,000 RPM פוגעים במכסה של 500 ומקבלים גל של 429; ה-limiter חייב להיות משותף, ב-Redis או ב-gateway"), b("Kubernetes divides the quota between replicas", "Kubernetes מחלק את המכסה בין ה-replicas"), b("Nothing, because each pod has its own API key", "שום דבר, כי לכל Pod יש מפתח API משלו")], answer: 1,
      explain: b("A local limiter only knows its own traffic. The quota is per key or organization, so the bucket has to live where all pods see it, and dividing by the replica count breaks every time the HPA scales.",
                 "ה-limiter המקומי מכיר רק את התנועה שלו. המכסה היא לכל מפתח או ארגון, אז ה-bucket צריך לשבת במקום שכל ה-Pod-ים רואים, וחלוקה במספר ה-replicas נשברת בכל פעם שה-HPA משנה את הגודל.") },
    { q: b("Why does the agent loop save a checkpoint right after the model's reply, before it runs the tools?",
           "למה לולאת ה-agent שומרת checkpoint מיד אחרי התשובה של המודל, לפני שהיא מריצה את ה-tools?"),
      options: [b("To make the next model call cheaper through caching", "כדי שהקריאה הבאה למודל תהיה זולה יותר בזכות caching"), b("So that after a crash the same tool calls, with the same ids and idempotency keys, are retried instead of asking the model again and getting new ones", "כדי שאחרי קריסה ינסו שוב את אותן קריאות tool, עם אותם מזהים ואותם מפתחות idempotency, במקום לשאול את המודל שוב ולקבל חדשים"), b("Because the provider deletes the reply after 60 seconds", "כי הספק מוחק את התשובה אחרי 60 שניות"), b("To count the step budget correctly", "כדי לספור נכון את תקציב הצעדים")], answer: 1,
      explain: b("The idempotency key comes from run_id, step and tool_call_id. A second model call produces new call ids, so new keys, and the downstream API would do the side effect twice.",
                 "מפתח ה-idempotency נבנה מ-run_id, מהצעד ומ-tool_call_id. קריאה שנייה למודל מייצרת מזהים חדשים, ולכן מפתחות חדשים, וה-API שמבצע את הפעולה יעשה אותה פעמיים.") }
  ],
  related: ["py-asyncio-deep", "py-production-services", "py-typing-validation", "ai-agent-runtime", "arch-durable-execution", "agents-prod-operations", "ai-gateway-design", "pr-rate-limiters", "pr-idempotency", "ai-agent-evals"]
});
})();

