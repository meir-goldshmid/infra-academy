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
  intro: b(`<p>Your team built a chat assistant for the on-call engineers. It reads an alert, looks up recent deploys and suggests what to do. The demo took one afternoon and forty lines of Python. In production, on the first busy evening, answers hang, the provider returns 429, a Pod restarts in the middle of a run and a service gets restarted twice. The bill also includes long answers that nobody read.</p>
<p>None of this is about the model. It's about the service around it, and most of it is ordinary backend work: connections, timeouts, validation, retries, tests. In this lesson we'll build that service one layer at a time, starting from a single HTTP client. By the end you'll have the code for each layer, and you'll know which failure each one prevents.</p>`,
    `<p>הצוות שלך בנה עוזר chat למהנדסי ה-on-call. הוא קורא התראה, מחפש deploys אחרונים ומציע מה לעשות. הדמו לקח אחר צהריים אחד וארבעים שורות Python. בפרודקשן, בערב העמוס הראשון, תשובות נתקעות, הספק מחזיר 429, אחד ה-Pod-ים עולה מחדש באמצע ריצה, ושירות אחד מקבל restart פעמיים. בחשבון מופיעות גם תשובות ארוכות שאף אחד לא קרא.</p>
<p>כל זה לא קשור למודל. זה קשור לשירות שמסביבו, ורובו עבודת backend רגילה: חיבורים, timeouts, בדיקת קלט, retries, טסטים. בשיעור הזה נבנה את השירות הזה שכבה אחרי שכבה, ונתחיל מ-HTTP client אחד. בסוף יהיה לך הקוד של כל שכבה, ותדע איזו תקלה כל אחת מונעת.</p>`),
  analogy: b("Think of a busy restaurant that orders from one expensive supplier. You keep one delivery account instead of opening a new one per dish, you cancel an order the moment the diner walks out, you check every delivery against the order sheet before it reaches the kitchen, the head chef has a budget per table, and the whole restaurant chain, not each branch separately, has to respect the supplier's weekly quota.",
             "תחשוב על מסעדה עמוסה שמזמינה מספק אחד ויקר. יש לה חשבון משלוחים אחד ולא חשבון חדש לכל מנה, היא מבטלת הזמנה ברגע שהסועד קם והולך, היא בודקת כל משלוח מול דף ההזמנה לפני שהוא נכנס למטבח, לשף יש תקציב לכל שולחן, וכל רשת המסעדות יחד, לא כל סניף בנפרד, צריכה לעמוד במכסה השבועית של הספק."),
  sections: [
    sec("One shared client, with real timeouts", "לקוח HTTP משותף אחד, עם timeouts אמיתיים",
      `<p>A service that uses an LLM is, first of all, an HTTP client. The usual bug in a new one is <code>async with httpx.AsyncClient() as c:</code> <strong>inside the handler</strong>. Every request then pays for a new TCP and TLS handshake, tens to hundreds of ms. Nothing limits how many sockets you open, and under load the process runs out of file descriptors.</p>
<p>The fix is <strong>one</strong> client per process. It's created when the app starts, in a function called <code>lifespan</code>, and closed when the app stops. In the sample look at two places: the four timeouts at the top, and <code>asyncio.timeout(90)</code> at the bottom:</p>
${PY_CLIENT}
<p>Why so many timeouts? Because each one answers a different question:</p>
<ul><li><strong>connect</strong>: how long may the handshake take? Keep it short, 2-5 s. If it's slow the endpoint is in trouble, so fail fast and retry.</li><li><strong>read</strong>: how long may the other side be silent between two chunks? A model that "thinks" for 40 s before its first token needs a generous value.</li><li><strong>pool</strong>: how long to wait for a free connection? A <code>PoolTimeout</code> means that all 50 are busy. That's a sign of saturation (too much concurrency, or a slow provider), not a reason to retry blindly.</li><li><strong>total</strong>: how long may the whole call take? httpx doesn't have this one, so we wrap the call in <code>asyncio.timeout()</code>.</li></ul>
<p>It's easy to take <code>read</code> for the total. A stream that sends one token every 50 s never triggers a 60 s read timeout, and it can run for an hour. The total is the number that your users and your SLO care about. How a cancelled call unwinds is explained in <a href="#/lesson/py-asyncio-deep">asyncio in depth</a>.</p>
<p>The same rule holds for the provider's SDK: its client wraps an httpx client of its own, so create it once.</p>
<blockquote>💡 Point <code>base_url</code> at your AI gateway instead of the provider when you have one. Keys, quotas, fallbacks and caching then live in one place. See <a href="#/lesson/ai-gateway-design">AI gateway design</a>.</blockquote>
<p>Now we can call the model safely. But a user who waits 30 seconds in front of an empty screen doesn't know that.</p>`,
      `<p>שירות שמשתמש ב-LLM הוא קודם כול HTTP client. הבאג הרגיל בשירות חדש הוא <code>async with httpx.AsyncClient() as c:</code> <strong>בתוך ה-handler</strong>. כל בקשה משלמת אז על handshake חדש של TCP ושל TLS, עשרות עד מאות ms. שום דבר לא מגביל כמה sockets נפתחים, ותחת עומס נגמרים לתהליך ה-file descriptors.</p>
<p>התיקון הוא לקוח <strong>אחד</strong> לכל תהליך. הוא נוצר כשהאפליקציה עולה, בפונקציה שנקראת <code>lifespan</code>, ונסגר כשהיא יורדת. בדוגמה הסתכל על שני מקומות: ארבעת ה-timeouts למעלה, והשורה <code>asyncio.timeout(90)</code> למטה:</p>
${PY_CLIENT}
<p>למה כל כך הרבה timeouts? כי כל אחד עונה על שאלה אחרת:</p>
<ul><li><strong>זמן חיבור (connect):</strong> כמה זמן מותר ל-handshake לקחת? קצר, 2-5 שניות. אם הוא איטי ה-endpoint בבעיה, אז נכשלים מהר ומנסים שוב.</li><li><strong>זמן קריאה (read):</strong> כמה זמן הצד השני יכול לשתוק בין שני chunks? מודל ש"חושב" 40 שניות לפני ה-token הראשון צריך ערך נדיב.</li><li><strong>המתנה ל-pool:</strong> כמה זמן לחכות לחיבור פנוי? שגיאת <code>PoolTimeout</code> אומרת שכל 50 החיבורים תפוסים. זה סימן לרוויה (יותר מדי concurrency, או ספק איטי), ולא סיבה לנסות שוב בעיניים עצומות.</li><li><strong>זמן כולל (total):</strong> כמה זמן מותר לכל הקריאה לקחת? ל-httpx אין כזה, ולכן עוטפים את הקריאה ב-<code>asyncio.timeout()</code>.</li></ul>
<p>קל לחשוב ש-<code>read</code> הוא הזמן הכולל. אבל stream ששולח token אחד כל 50 שניות לא יפיל אף פעם read של 60 שניות, ויכול לרוץ שעה. הזמן הכולל הוא המספר שמעניין את המשתמשים ואת ה-SLO שלך. איך קריאה שבוטלה נסגרת מסודר מוסבר בשיעור על <a href="#/lesson/py-asyncio-deep">asyncio לעומק</a>.</p>
<p>אותו כלל תקף ל-SDK של הספק: הלקוח שלו עוטף לקוח httpx משלו, אז צור אותו פעם אחת.</p>
<blockquote>💡 אם יש לך AI gateway, כוון אליו את <code>base_url</code> במקום לספק. כך מפתחות, מכסות, fallbacks ו-caching יושבים במקום אחד. ראה <a href="#/lesson/ai-gateway-design">תכנון AI gateway</a>.</blockquote>
<p>עכשיו אפשר לקרוא למודל בבטחה. אבל משתמש שמחכה 30 שניות מול מסך ריק לא יודע את זה.</p>`),
    sec("Streaming tokens, and stopping when the user leaves", "הזרמת token-ים, ועצירה כשהמשתמש עוזב",
      `<p>People judge a chat by the <strong>time to first token</strong> more than by the total time. So we stream: the answer goes to the browser piece by piece, while the model is still writing. The usual format is Server-Sent Events (SSE), plain HTTP with <code>Content-Type: text/event-stream</code> and lines of <code>event:</code> and <code>data:</code>, with a blank line between events.</p>
<p>FastAPI supports it since version 0.135. You set <code>EventSourceResponse</code> as the response class and <code>yield</code> events. When there's silence it sends a keep-alive comment every 15 s, and it sets <code>Cache-Control: no-cache</code>. In the sample, follow the <code>async with</code> block, and notice every way out of it:</p>
${PY_SSE}
<p>We're in the middle of two connections here, one to the browser and one to the provider. <strong>If the browser's side closes, we have to close the other side as well</strong>, because the model is still writing and you're still paying. Leaving the <code>async with client.stream()</code> block is what closes it. Then the provider usually stops generating, and whether billing stops at the same moment depends on the provider.</p>
<p>How does the server find out that the user left? Either your generator is cancelled, or the next write fails. It depends on the server and on the Starlette version. The explicit <code>is_disconnected()</code> check catches it within one chunk. Without all this, a 4,000-token answer that nobody reads runs to its end and occupies a connection in the pool.</p>
<p>A few habits keep this path working:</p>
<ul><li><strong>Don't swallow <code>CancelledError</code>.</strong> <code>except Exception</code> is fine since Python 3.8. A bare <code>except:</code> or <code>except BaseException</code> isn't. Clean up in <code>finally</code> and let the error continue.</li><li><strong>Don't move the upstream call to <code>asyncio.create_task</code> with a queue</strong>, unless you cancel that task in <code>finally</code>. An orphan task keeps reading after the request is gone.</li><li><strong>Report late errors as events.</strong> After the first byte the status is already 200. Send an <code>event: error</code> and let the client show it.</li><li><strong>Check the proxies.</strong> They like to buffer. <code>EventSourceResponse</code> sends <code>X-Accel-Buffering: no</code> for nginx by itself; with a plain <code>StreamingResponse</code> add it yourself. Raise the proxy's read timeout above your longest silence.</li><li><strong>In the browser</strong>, <code>EventSource</code> can only do GET. For POST with a JSON body read the stream with <code>fetch()</code> and a <code>ReadableStream</code>.</li></ul>
<p>Free text is fine for a person. What if the reader of the answer is your own code?</p>`,
      `<p>אנשים שופטים chat לפי <strong>הזמן עד ה-token הראשון</strong> יותר מאשר לפי הזמן הכולל. לכן מזרימים: התשובה מגיעה לדפדפן חתיכה אחרי חתיכה, בזמן שהמודל עוד כותב. הפורמט המקובל הוא Server-Sent Events, או SSE. זה HTTP רגיל עם הכותרת <code>Content-Type: text/event-stream</code> ושורות של <code>event:</code> ושל <code>data:</code>, עם שורה ריקה בין אירועים.</p>
<p>ב-FastAPI זה מובנה מאז גרסה 0.135. מגדירים את <code>EventSourceResponse</code> בתור מחלקת התשובה ועושים <code>yield</code> לאירועים. כשיש שקט הוא שולח הערת keep-alive כל 15 שניות, והוא גם קובע <code>Cache-Control: no-cache</code>. בדוגמה עקוב אחרי הבלוק של <code>async with</code>, ושים לב לכל הדרכים לצאת ממנו:</p>
${PY_SSE}
<p>אנחנו נמצאים כאן באמצע, בין שני חיבורים: אחד לדפדפן ואחד לספק. <strong>אם הצד של הדפדפן נסגר, אנחנו חייבים לסגור גם את הצד השני</strong>, כי המודל עדיין כותב ואתה עדיין משלם. היציאה מהבלוק של <code>async with client.stream()</code> היא מה שסוגר אותו. אחרי זה הספק בדרך כלל מפסיק לייצר, ואם החיוב נעצר באותו רגע תלוי בספק.</p>
<p>איך השרת מגלה שהמשתמש עזב? או שה-generator שלך מבוטל, או שהכתיבה הבאה נכשלת. זה תלוי בשרת ובגרסת Starlette. הבדיקה המפורשת של <code>is_disconnected()</code> תופסת את זה תוך chunk אחד. בלי כל זה, תשובה של 4,000 token-ים שאף אחד לא קורא רצה עד הסוף ותופסת חיבור ב-pool.</p>
<p>כמה הרגלים שומרים על המסלול הזה:</p>
<ul><li><strong>אל תבלע <code>CancelledError</code>.</strong> הביטוי <code>except Exception</code> בסדר מאז Python 3.8, אבל <code>except:</code> ריק או <code>except BaseException</code> לא. נקה ב-<code>finally</code> ותן לשגיאה להמשיך הלאה.</li><li><strong>אל תעביר את הקריאה למודל ל-<code>asyncio.create_task</code> עם תור</strong>, אלא אם אתה מבטל את ה-task הזה ב-<code>finally</code>. task יתום ממשיך לקרוא גם אחרי שהבקשה נעלמה.</li><li><strong>דווח על שגיאות מאוחרות בתור אירועים.</strong> אחרי הבייט הראשון הסטטוס כבר 200. שלח <code>event: error</code> ותן ללקוח להציג אותה.</li><li><strong>בדוק את שרתי ה-proxy.</strong> הם אוהבים לעשות buffering. המחלקה <code>EventSourceResponse</code> שולחת בעצמה <code>X-Accel-Buffering: no</code> בשביל nginx, ועם <code>StreamingResponse</code> רגיל תוסיף אותה לבד. העלה את ה-read timeout של ה-proxy מעל השקט הארוך ביותר שלך.</li><li><strong>בדפדפן,</strong> האובייקט <code>EventSource</code> יודע לעשות רק GET. בשביל POST עם גוף JSON קרא את ה-stream עם <code>fetch()</code> ו-<code>ReadableStream</code>.</li></ul>
<p>טקסט חופשי מתאים לאדם. מה אם מי שקורא את התשובה הוא הקוד שלך?</p>`),
    sec("Structured output: a contract with the model", "פלט מובנה: חוזה עם המודל",
      `<p>Then the model's output is <strong>untrusted input</strong>, exactly like the body of a request. The rule from <a href="#/lesson/py-typing-validation">typing and validation</a> applies here too: check it once at the border, turn it into a typed object, and let the rest of the code see only that object. We'll do it with pydantic.</p>
<p>One class does three jobs. It produces the JSON Schema that you send to the model, it validates what comes back, and it tells the next engineer what to expect. In the sample, look at <code>Triage</code> at the top, and then at the loop in <code>triage()</code>, which handles an answer that isn't valid:</p>
${PY_STRUCT}
<p>If validation fails, the model gets its own output back together with the exact errors, and tries again. This is called repair, and one or two rounds fix most failures. After that we give up on purpose with <code>TriageFailed</code>, and somebody else decides: an alert, a default value or a person. Count the repairs in a metric. A jump after a model upgrade is your first sign of a regression.</p>
<p>Many providers have a constrained mode: "JSON mode", or strict output that follows your schema. Use it, it makes broken JSON rare. Validate anyway. It doesn't know your business rules, and an answer that was cut in the middle (<code>finish_reason: "length"</code>) is still invalid.</p>
<p>Keep the schemas small and flat. Deeply nested unions and huge enums cost tokens on every call and confuse the model. <code>Literal</code>, bounded strings and numeric ranges help the most.</p>
<p>The same sample has a second class, <code>LookupDeploys</code>. It describes a tool, a function that the model may ask you to run. Its <code>arguments</code> arrive as a JSON <em>string</em>, so they are the same problem: validate them, and if they're wrong, send the error back to the model as the tool's result.</p>
<p>With tools in hand, the model can do more than answer once. It can work in steps.</p>`,
      `<p>אז הפלט של המודל הוא <strong>קלט לא אמין</strong>, בדיוק כמו גוף של בקשה. הכלל מהשיעור על <a href="#/lesson/py-typing-validation">טיפוסים ו-validation</a> תקף גם כאן: בודקים אותו פעם אחת בגבול, הופכים אותו לאובייקט עם טיפוסים, ושאר הקוד רואה רק את האובייקט הזה. נעשה את זה עם pydantic.</p>
<p>מחלקה אחת עושה שלוש עבודות. היא מייצרת את ה-JSON Schema ששולחים למודל, היא בודקת את מה שחוזר, והיא אומרת למהנדס הבא למה לצפות. בדוגמה הסתכל על <code>Triage</code> למעלה, ואז על הלולאה בתוך <code>triage()</code>, שמטפלת בתשובה לא תקינה:</p>
${PY_STRUCT}
<p>אם הבדיקה נכשלת, המודל מקבל בחזרה את הפלט של עצמו יחד עם השגיאות המדויקות, ומנסה שוב. קוראים לזה repair, וסבב אחד או שניים פותרים את רוב הכשלים. אחרי זה מוותרים בכוונה עם <code>TriageFailed</code>, ומישהו אחר מחליט: התראה, ערך ברירת מחדל או אדם. ספור את התיקונים במטריקה. קפיצה אחרי שדרוג מודל היא הסימן הראשון לרגרסיה.</p>
<p>להרבה ספקים יש מצב מוגבל: מצב JSON, או פלט strict שצמוד לסכמה שלך. השתמש בו, הוא הופך JSON שבור לנדיר. ובדוק בכל זאת. הוא לא מכיר את חוקי העסק שלך, ותשובה שנקטעה באמצע (<code>finish_reason: "length"</code>) עדיין לא תקינה.</p>
<p>שמור על סכמות קטנות ושטוחות. unions שמקוננים עמוק ו-enums ענקיים עולים token-ים בכל קריאה ומבלבלים את המודל. הכי עוזרים <code>Literal</code>, מחרוזות עם אורך מוגבל וטווחים של מספרים.</p>
<p>באותה דוגמה יש מחלקה שנייה, <code>LookupDeploys</code>. היא מתארת tool, כלומר פונקציה שהמודל יכול לבקש ממך להריץ. השדה <code>arguments</code> שלה מגיע בתור <em>מחרוזת</em> JSON, ולכן זאת אותה בעיה: בודקים אותו, ואם הוא שגוי מחזירים את השגיאה למודל בתור תוצאת ה-tool.</p>
<p>כשיש לו tools, המודל יכול לעשות יותר מלענות פעם אחת. הוא יכול לעבוד בצעדים.</p>`),
    sec("The agent loop: budgets, tools, checkpoints", "לולאת ה-agent: תקציבים, tools ו-checkpoints",
      `<p>An agent is a loop. Call the model, run the tools it asked for, add the results to the messages, and repeat until it answers without asking for a tool. You don't need a framework for that, and writing the loop once by hand shows you where production breaks. The architecture behind it is in <a href="#/lesson/ai-agent-runtime">agent runtimes</a>.</p>
<p>This is the longest sample in the lesson, so read it in this order: the three limits at the top, the line that checks them, and the two lines marked CHECKPOINT:</p>
${PY_LOOP}
<p><strong>The budgets are in the code, not in the prompt.</strong> Steps, tokens and dollars are checked before each call to the model. When one of them runs out, the run stops with a reason and a partial answer. Alert when the rate of <code>budget_exceeded</code> rises.</p>
<p><strong>Each tool has a timeout of its own</strong>, so a slow internal API can't eat the whole run. The timeout returns to the model as a result, and the model can react, for example by asking for a smaller window.</p>
<p>Now the service that was restarted twice. The Pod died after the tool ran and before anything was saved. On resume the loop asked the model again, got a new decision, and restarted the service a second time. Two mechanisms prevent this together:</p>
<ul><li><strong>An idempotency key</strong>, a label that tells the downstream API "this is the same request, do it once". It's built from <code>run_id</code>, the step and <code>tool_call_id</code>, and sent as an <code>Idempotency-Key</code> header or enforced by a unique constraint. See <a href="#/lesson/pr-idempotency">idempotency</a>.</li><li><strong>A checkpoint before the tools.</strong> The model's reply is saved before any tool runs. After a crash we run the <em>same</em> calls, with the same ids and so with the same keys. If we saved only after the tools, the model would be asked again, and give <em>new</em> ids and new keys.</li></ul>
<p>The second checkpoint, after each tool result, lets a resumed run skip what is already done. The store can be simple: a Postgres row that holds the run as JSONB by <code>run_id</code>, plus a lease, so that another worker can take a run whose worker died.</p>
<blockquote>⚠️ This loop survives crashes but not much more. Waiting days for a human approval, timers and retries with history are what durable execution engines are for: see <a href="#/lesson/arch-durable-execution">durable execution</a>. Permissions and audit are in <a href="#/lesson/agents-prod-operations">running agents in production</a>.</blockquote>
<p>One run is safe now. But there are many runs, on many Pods, and all of them call the same provider.</p>`,
      `<p>סוכן (agent) הוא לולאה. קוראים למודל, מריצים את ה-tools שהוא ביקש, מוסיפים את התוצאות להודעות, וחוזרים עד שהוא עונה בלי לבקש tool. לא צריך framework בשביל זה, וכשכותבים את הלולאה פעם אחת ביד רואים איפה פרודקשן נשבר. הארכיטקטורה שמאחוריה נמצאת בשיעור על <a href="#/lesson/ai-agent-runtime">agent runtimes</a>.</p>
<p>זאת הדוגמה הארוכה ביותר בשיעור, אז קרא אותה בסדר הזה: שלוש המגבלות למעלה, השורה שבודקת אותן, ושתי השורות שמסומנות CHECKPOINT:</p>
${PY_LOOP}
<p><strong>התקציבים נמצאים בקוד, לא ב-prompt.</strong> צעדים, token-ים ודולרים נבדקים לפני כל קריאה למודל. כשאחד מהם נגמר, הריצה נעצרת עם סיבה ועם תשובה חלקית. הגדר התראה על עלייה בשיעור ה-<code>budget_exceeded</code>.</p>
<p><strong>לכל tool יש timeout משלו</strong>, כך ש-API פנימי איטי לא יכול לאכול את כל הריצה. ה-timeout חוזר למודל בתור תוצאה, והמודל יכול להגיב, למשל לבקש חלון זמן קטן יותר.</p>
<p>עכשיו לשירות שקיבל restart פעמיים. ה-Pod מת אחרי שה-tool רץ ולפני שמשהו נשמר. כשהריצה המשיכה, הלולאה שאלה את המודל שוב, קיבלה החלטה חדשה, ועשתה restart בפעם השנייה. שני מנגנונים מונעים את זה ביחד:</p>
<ul><li><strong>מפתח idempotency</strong>, תווית שאומרת ל-API שמבצע את הפעולה "זאת אותה בקשה, בצע אותה פעם אחת". הוא נבנה מ-<code>run_id</code>, מהצעד ומ-<code>tool_call_id</code>, ונשלח בכותרת <code>Idempotency-Key</code> או נאכף עם unique constraint. ראה את השיעור על <a href="#/lesson/pr-idempotency">אידמפוטנטיות</a>.</li><li><strong>checkpoint לפני ה-tools.</strong> התשובה של המודל נשמרת לפני שרץ tool כלשהו. אחרי קריסה מריצים את <em>אותן</em> קריאות, עם אותם מזהים ולכן עם אותם מפתחות. אם היינו שומרים רק אחרי ה-tools, היינו שואלים את המודל שוב ומקבלים מזהים <em>חדשים</em> ומפתחות חדשים.</li></ul>
<p>ה-checkpoint השני, אחרי כל תוצאת tool, מאפשר לריצה שממשיכה לדלג על מה שכבר נעשה. האחסון יכול להיות פשוט: שורה ב-Postgres שמחזיקה את הריצה כ-JSONB לפי <code>run_id</code>, ועוד lease, כדי ש-worker אחר יוכל לקחת ריצה שה-worker שלה מת.</p>
<blockquote>⚠️ הלולאה הזו שורדת קריסות, אבל לא הרבה מעבר לזה. המתנה של ימים לאישור של אדם, טיימרים ו-retries עם היסטוריה הם בדיוק התפקיד של מנועי durable execution: ראה <a href="#/lesson/arch-durable-execution">durable execution</a>. הרשאות ו-audit נמצאים בשיעור על <a href="#/lesson/agents-prod-operations">הפעלת agents בפרודקשן</a>.</blockquote>
<p>ריצה אחת כבר בטוחה. אבל יש הרבה ריצות, על הרבה Pod-ים, וכולן קוראות לאותו ספק.</p>`),
    sec("Sharing the provider's limits: 429, backoff, fallback", "לחלוק את מגבלות הספק: 429, backoff ומודל גיבוי",
      `<p>A provider limits you by <strong>requests per minute and by tokens per minute</strong>, often with separate numbers for input and output, for each key or for the whole organization. Go over either one and you get a <strong>429</strong>, usually with a <code>Retry-After</code> header that says how long to wait. When the provider itself is overloaded you'll see a 5xx, and at some providers 529.</p>
<p>A good retry is picky. In the sample look at three things: which statuses are in <code>RETRYABLE</code>, who decides how long to wait, and what happens when the attempts are over:</p>
${PY_RETRY}
<p>We retry only what can succeed the second time; a 400 will fail in the same way five times. If the server said how long to wait, we obey. Otherwise the wait grows with each attempt and has a random part, called jitter, so that a thousand clients don't come back in the same millisecond.</p>
<p>When the retries are spent, the call moves to a backup model. That's a product decision as much as a technical one. The backup may be weaker, slower or priced differently, so test your prompts and schemas on it too. Count the fallbacks and alert on them.</p>
<p>Better than handling a 429 well is not causing it. This limiter checks <em>before</em> the call, by requests and by estimated tokens, and also caps how many calls are in the air:</p>
${PY_LIMITER}
<p>It's correct, and it still isn't enough, because it lives <strong>in one process</strong>. Ten Pods with a limiter of 500 RPM each can send 5,000 RPM to a quota of 500. The HPA makes it worse exactly at the peak. Dividing the quota by the number of replicas breaks with every scale event. So move the bucket to a place that all the Pods share: <strong>Redis</strong>, with one atomic Lua script per key and model, or an <strong>AI gateway</strong> that all of them go through. The algorithms are in <a href="#/lesson/pr-rate-limiters">rate limiters</a>.</p>
<p>One more trap: retries multiply. Many provider SDKs retry by default. Add your tenacity loop on top, and a retry in whoever calls you, and one failure becomes dozens of calls. Choose one layer that retries.</p>
<p>We now have five layers of code. How do we know that they work, before and after the deploy?</p>`,
      `<p>ספק מגביל אותך לפי <strong>בקשות לדקה וגם לפי token-ים לדקה</strong>, הרבה פעמים עם מספרים נפרדים לקלט ולפלט, לכל מפתח או לכל הארגון. עוברים אחד מהם ומקבלים <strong>429</strong>, בדרך כלל עם הכותרת <code>Retry-After</code> שאומרת כמה לחכות. כשהספק עצמו עמוס תראה 5xx, ואצל חלק מהספקים 529.</p>
<p>retry טוב הוא בררן. בדוגמה הסתכל על שלושה דברים: אילו סטטוסים נמצאים ב-<code>RETRYABLE</code>, מי מחליט כמה לחכות, ומה קורה כשהניסיונות נגמרים:</p>
${PY_RETRY}
<p>מנסים שוב רק מה שיכול להצליח בפעם השנייה; שגיאת 400 תיכשל באותה צורה חמש פעמים. אם השרת אמר כמה לחכות, מקשיבים לו. אחרת ההמתנה גדלה בכל ניסיון, ויש בה חלק אקראי שנקרא jitter, כדי שאלף לקוחות לא יחזרו באותה מילישנייה.</p>
<p>כשה-retries נגמרים, הקריאה עוברת למודל גיבוי. זאת החלטה של מוצר לא פחות מהחלטה טכנית. מודל הגיבוי יכול להיות חלש יותר, איטי יותר או במחיר אחר, ולכן בדוק גם עליו את ה-prompts והסכמות שלך. ספור את המעברים אליו והגדר עליהם התראה.</p>
<p>יותר טוב מלטפל יפה ב-429 הוא לא לגרום לו. ה-limiter הזה בודק <em>לפני</em> הקריאה, לפי בקשות ולפי הערכת token-ים, וגם מגביל כמה קריאות נמצאות באוויר:</p>
${PY_LIMITER}
<p>הוא נכון, ועדיין לא מספיק, כי הוא חי <strong>בתוך תהליך אחד</strong>. עשרה Pod-ים עם limiter של 500 RPM כל אחד יכולים לשלוח 5,000 RPM למכסה של 500. ה-HPA מחמיר את זה בדיוק בשיא. חלוקת המכסה במספר ה-replicas נשברת בכל שינוי גודל. לכן מעבירים את ה-bucket למקום שמשותף לכל ה-Pod-ים: <strong>Redis</strong>, עם סקריפט Lua אטומי אחד לכל מפתח ומודל, או <strong>AI gateway</strong> שכולם עוברים דרכו. האלגוריתמים נמצאים בשיעור על <a href="#/lesson/pr-rate-limiters">rate limiters</a>.</p>
<p>עוד מלכודת אחת: retries מוכפלים זה בזה. הרבה SDK-ים של ספקים עושים retry כברירת מחדל. הוסף מעליהם את לולאת ה-tenacity שלך, ועוד retry אצל מי שקורא לך, וכשל אחד הופך לעשרות קריאות. בחר שכבה אחת שעושה retry.</p>
<p>יש לנו כבר חמש שכבות של קוד. איך יודעים שהן עובדות, לפני ה-deploy ואחריו?</p>`),
    sec("Testing it in CI, watching it in production", "לבדוק ב-CI, לעקוב בפרודקשן",
      `<p><strong>CI shouldn't call a live model.</strong> It's slow, it costs money, it needs a key in CI, and the same test can give two different answers. So we split the question in two. Does our code work? That's an ordinary test. Is the model good enough? That's an <strong>eval</strong>, a labelled set of cases with a threshold, which runs nightly or before you change a model or a prompt.</p>
<p>The sample has all three kinds of test, one after another. The first replays a real response that was recorded once to a file, called a cassette. The second fakes a 429 with <code>respx</code>, and you can fake timeouts and broken JSON in the same way. The third is the eval:</p>
${PY_TEST}
<p>Notice <code>filter_headers</code> at the top. Without it your API key is written to the cassette and committed to git. More about building the labelled set is in <a href="#/lesson/ai-agent-evals">agent evals</a>.</p>
<p>After the deploy, <strong>trace every model call and every tool call</strong>. A span is one timed step in a trace, and OpenTelemetry has agreed names for GenAI spans. They're still marked "development", so pin the version you follow. Look at the names of the two spans, and at the end at how a prompt is logged:</p>
${PY_OTEL}
<p>A few things in it are worth copying:</p>
<ul><li><strong>Record <code>gen_ai.response.model</code></strong>, not only the model you asked for. An alias like "latest" can move, and this shows which version answered.</li><li><strong>Measure latency as two numbers</strong>, the time to first chunk, which the user feels, and the total. Alert on the p95 of both. Keep tokens and cost as metrics too, so that dashboards don't depend on sampling. Cost isn't in the conventions, so it gets an attribute of your own.</li><li><strong>Treat prompts as user data.</strong> They contain names, emails and sometimes pasted secrets, and that's why the conventions make full content opt-in. Log a hash, a length and a short redacted preview. If you must keep full prompts, use a separate store with restricted access and short retention.</li><li><strong>Watch the side doors for secrets</strong>: cassettes with an <code>Authorization</code> header, HTTP logs at DEBUG level, and exceptions that print the request body.</li></ul>
<p>Go back to that busy evening. The hanging answers needed a total timeout. The 429s needed one shared limiter. The double restart needed a checkpoint before the tool and a key, and the unread answers needed a stream that closes with the browser. What to remember: the model is one slow, expensive and unreliable dependency, and your service has to treat it like one.</p>
<p>To continue, read <a href="#/lesson/agents-prod-operations">running agents in production</a> for permissions, audit and rollout, and <a href="#/lesson/py-production-services">Python services in production</a> for the process around this code.</p>`,
      `<p><strong>ב-CI לא קוראים למודל אמיתי.</strong> זה איטי, זה עולה כסף, זה דורש מפתח ב-CI, ואותו טסט יכול לתת שתי תשובות שונות. לכן מחלקים את השאלה לשתיים. האם הקוד שלנו עובד? זה טסט רגיל. האם המודל טוב מספיק? זה <strong>eval</strong>, סט מתויג של מקרים עם סף, שרץ כל לילה או לפני שמחליפים מודל או prompt.</p>
<p>בדוגמה יש שלושה סוגי טסטים, אחד אחרי השני. הראשון מנגן תשובה אמיתית שהוקלטה פעם אחת לקובץ, שנקרא cassette. השני מזייף 429 עם <code>respx</code>, ובאותה דרך אפשר לזייף timeouts ו-JSON שבור. השלישי הוא ה-eval:</p>
${PY_TEST}
<p>שים לב ל-<code>filter_headers</code> למעלה. בלעדיו מפתח ה-API שלך נכתב ל-cassette ונכנס ל-git. עוד על בניית הסט המתויג יש בשיעור על <a href="#/lesson/ai-agent-evals">evals ל-agents</a>.</p>
<p>אחרי ה-deploy, <strong>עשה trace לכל קריאה למודל ולכל קריאה ל-tool</strong>. span הוא צעד אחד עם זמן בתוך trace, ול-OpenTelemetry יש שמות מוסכמים ל-spans של GenAI. הם עדיין מסומנים development, אז נעל את הגרסה שאתה עוקב אחריה. הסתכל על השמות של שני ה-spans, ובסוף על הדרך שבה רושמים prompt ללוג:</p>
${PY_OTEL}
<p>כמה דברים שם שכדאי להעתיק:</p>
<ul><li><strong>רשום את <code>gen_ai.response.model</code></strong>, ולא רק את המודל שביקשת. כינוי כמו "latest" יכול לזוז, וכך רואים איזו גרסה ענתה.</li><li><strong>מדוד latency בשני מספרים</strong>, הזמן עד ה-chunk הראשון, שאותו המשתמש מרגיש, והזמן הכולל. הגדר התראה על ה-p95 של שניהם. שמור token-ים ועלות גם כמטריקות, כדי שהדשבורדים לא יהיו תלויים ב-sampling. עלות לא מופיעה ב-conventions, ולכן היא מקבלת attribute משלך.</li><li><strong>התייחס ל-prompts כמו למידע של משתמשים.</strong> יש בהם שמות, כתובות מייל ולפעמים סודות שמישהו הדביק, ולכן ה-conventions מגדירים תוכן מלא כ-opt-in. רשום hash, אורך ותצוגה קצרה אחרי השחרה. אם אתה חייב לשמור prompts מלאים, השתמש באחסון נפרד עם גישה מוגבלת ושמירה קצרה.</li><li><strong>שמור גם על הדלתות הצדדיות של הסודות</strong>: cassettes עם הכותרת <code>Authorization</code>, לוגים של HTTP ברמת DEBUG, וחריגות שמדפיסות את גוף הבקשה.</li></ul>
<p>נחזור לערב העמוס ההוא. התשובות שנתקעו היו צריכות timeout כולל. שגיאות ה-429 היו צריכות limiter אחד משותף. ה-restart הכפול היה צריך checkpoint לפני ה-tool ומפתח, והתשובות שלא נקראו היו צריכות stream שנסגר יחד עם הדפדפן. מה לזכור: המודל הוא תלות אחת, איטית, יקרה ולא אמינה, והשירות שלך צריך להתייחס אליו ככה.</p>
<p>כדי להמשיך, קרא את השיעור על <a href="#/lesson/agents-prod-operations">הפעלת agents בפרודקשן</a> להרשאות, audit ו-rollout, ואת השיעור על <a href="#/lesson/py-production-services">שירותי Python בפרודקשן</a> לתהליך שמסביב לקוד הזה.</p>`)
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

